<?php

declare(strict_types=1);

namespace App\Support;

/**
 * File-based JSON storage with flock() locking and atomic writes.
 *
 * Each collection lives in <directory>/<name>.json as a JSON list of records.
 * Collections are seeded lazily the first time they are read (a seed may be an
 * array of records or a closure returning them).
 *
 * Concurrency: every operation takes an exclusive lock on a dedicated
 * <name>.lock file (which is never renamed) for its whole read-modify-write
 * cycle. Writes go to a temporary file in the same directory that is then
 * renamed over the target, so readers never observe a half-written file and a
 * crash can never leave a collection truncated.
 */
final class JsonStore
{
    /** @var array<string, array<array-key, mixed>|(\Closure(): array<array-key, mixed>)> */
    private array $seeds;

    /**
     * @param string $directory Directory holding the collection files (created on demand).
     * @param array<string, array<array-key, mixed>|\Closure> $seeds Collection name => seed records or closure returning them.
     */
    public function __construct(
        private readonly string $directory,
        array $seeds = [],
    ) {
        $this->seeds = $seeds;
    }

    /**
     * Every record of a collection.
     *
     * @return list<array<string, mixed>>
     */
    public function all(string $name): array
    {
        return $this->withLock($name, fn (): array => $this->read($name));
    }

    /** The record with the given id, or null. */
    public function find(string $name, int|string $id): ?array
    {
        return $this->withLock($name, function () use ($name, $id): ?array {
            foreach ($this->read($name) as $record) {
                if ($this->matchesId($record, $id)) {
                    return $record;
                }
            }

            return null;
        });
    }

    /**
     * Records satisfying a predicate.
     *
     * @param callable(array<string, mixed>): bool $predicate
     * @return list<array<string, mixed>>
     */
    public function where(string $name, callable $predicate): array
    {
        return $this->withLock($name, fn (): array => array_values(array_filter($this->read($name), $predicate)));
    }

    public function count(string $name): int
    {
        return $this->withLock($name, fn (): int => count($this->read($name)));
    }

    /**
     * Inserts a record and returns it. The next integer id is assigned when the
     * record has no id (or a null one).
     */
    public function create(string $name, array $record): array
    {
        return $this->withLock($name, function () use ($name, $record): array {
            $records = $this->read($name);

            if (!isset($record['id'])) {
                $record['id'] = $this->nextId($records);
            }

            $records[] = $record;
            $this->write($name, $records);

            return $record;
        });
    }

    /** Replaces a record entirely (its id is preserved). Returns null when the id does not exist. */
    public function replace(string $name, int|string $id, array $record): ?array
    {
        return $this->withLock($name, function () use ($name, $id, $record): ?array {
            $records = $this->read($name);

            foreach ($records as $index => $existing) {
                if ($this->matchesId($existing, $id)) {
                    $record['id'] = $existing['id'];
                    $records[$index] = $record;
                    $this->write($name, $records);

                    return $record;
                }
            }

            return null;
        });
    }

    /** Merges changes (shallow) into an existing record. Returns null when the id does not exist. */
    public function update(string $name, int|string $id, array $changes): ?array
    {
        return $this->withLock($name, function () use ($name, $id, $changes): ?array {
            $records = $this->read($name);

            foreach ($records as $index => $existing) {
                if ($this->matchesId($existing, $id)) {
                    $records[$index] = array_replace($existing, $changes);
                    $this->write($name, $records);

                    return $records[$index];
                }
            }

            return null;
        });
    }

    /** Deletes a record. Returns false when the id does not exist. */
    public function delete(string $name, int|string $id): bool
    {
        return $this->withLock($name, function () use ($name, $id): bool {
            $records = $this->read($name);
            $kept = [];
            $deleted = false;

            foreach ($records as $record) {
                if (!$deleted && $this->matchesId($record, $id)) {
                    $deleted = true;

                    continue;
                }

                $kept[] = $record;
            }

            if ($deleted) {
                $this->write($name, $kept);
            }

            return $deleted;
        });
    }

    /** Runs $callback while holding the collection's exclusive lock. */
    private function withLock(string $name, callable $callback): mixed
    {
        if (preg_match('/^[a-z0-9_]+$/', $name) !== 1) {
            throw new \InvalidArgumentException("Invalid collection name [$name].");
        }

        $this->ensureDirectory();

        $handle = fopen($this->lockPath($name), 'c');

        if ($handle === false) {
            throw new \RuntimeException("Unable to open the lock file of collection [$name].");
        }

        try {
            if (!flock($handle, LOCK_EX)) {
                throw new \RuntimeException("Unable to lock collection [$name].");
            }

            return $callback();
        } finally {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }

    /** @return list<array<string, mixed>> */
    private function read(string $name): array
    {
        $path = $this->path($name);

        if (!is_file($path)) {
            return $this->seed($name);
        }

        $raw = file_get_contents($path);

        if ($raw === false) {
            throw new \RuntimeException("Unable to read storage file [$path].");
        }

        if (trim($raw) === '') {
            return $this->seed($name);
        }

        $records = json_decode($raw, true);

        if (!is_array($records)) {
            // Never overwrite data we do not understand; surface the problem instead of resetting the collection.
            throw new \RuntimeException("Corrupted JSON in storage file [$path].");
        }

        return array_values($records);
    }

    /** @return list<array<string, mixed>> */
    private function seed(string $name): array
    {
        $seed = $this->seeds[$name] ?? null;

        if ($seed === null) {
            return [];
        }

        $records = $seed instanceof \Closure ? $seed() : $seed;

        if (!is_array($records)) {
            return [];
        }

        $records = array_values($records);
        $this->write($name, $records);

        return $records;
    }

    /** @param list<array<string, mixed>> $records */
    private function write(string $name, array $records): void
    {
        $path = $this->path($name);
        $json = json_encode($records, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);

        if ($json === false) {
            throw new \RuntimeException("Unable to encode collection [$name] as JSON.");
        }

        $temporary = $path . '.' . bin2hex(random_bytes(6)) . '.tmp';
        $handle = fopen($temporary, 'wb');

        if ($handle === false) {
            throw new \RuntimeException("Unable to create the temporary file for [$path]. Is the storage directory writable?");
        }

        try {
            $written = fwrite($handle, $json);

            if ($written === false || $written !== strlen($json)) {
                throw new \RuntimeException("Unable to write storage file [$path].");
            }

            fflush($handle);

            if (function_exists('fsync')) {
                fsync($handle);
            }
        } finally {
            fclose($handle);
        }

        if (!rename($temporary, $path)) {
            @unlink($temporary);

            throw new \RuntimeException("Unable to replace storage file [$path].");
        }

        @chmod($path, 0664);
    }

    /** @param list<array<string, mixed>> $records */
    private function nextId(array $records): int
    {
        $max = 0;

        foreach ($records as $record) {
            if (isset($record['id']) && is_numeric($record['id'])) {
                $max = max($max, (int) $record['id']);
            }
        }

        return $max + 1;
    }

    /** @param array<string, mixed> $record */
    private function matchesId(array $record, int|string $id): bool
    {
        return isset($record['id']) && is_scalar($record['id']) && (string) $record['id'] === (string) $id;
    }

    private function ensureDirectory(): void
    {
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0775, true) && !is_dir($this->directory)) {
            throw new \RuntimeException("Unable to create the storage directory [{$this->directory}].");
        }
    }

    private function path(string $name): string
    {
        return rtrim($this->directory, '/\\') . '/' . $name . '.json';
    }

    private function lockPath(string $name): string
    {
        return rtrim($this->directory, '/\\') . '/' . $name . '.lock';
    }
}
