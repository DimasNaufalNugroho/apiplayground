<?php

declare(strict_types=1);

namespace App\Support;

use App\Core\Http\HttpException;

/**
 * SSRF protection for the CORS proxy.
 *
 * SsrfGuard::guard($url, $allowedHosts) is the single gate an upstream URL has
 * to pass before the proxy opens a connection. It enforces, in order:
 *
 *  1. An http/https URL with a host and without embedded credentials (user:pass@host).
 *  2. Only port 80 or 443 (explicit or implied by the scheme).
 *  3. The host (lowercased, trailing dot removed) is on the exact-match allowlist.
 *  4. The host resolves, and every resolved address (A and AAAA) is public:
 *     loopback, private, link-local, CGNAT, multicast, reserved and documentation
 *     ranges are rejected, including IPv4-mapped / NAT64 / 6to4 forms that embed
 *     a private IPv4 address.
 *
 * The returned structure contains the normalized URL and the validated IP. The
 * cURL transport pins the connection to that IP (CURLOPT_RESOLVE), which closes
 * the DNS-rebinding window between this check and the actual connection.
 *
 * Every failure is a 403 "Host not allowed or resolves to a private address".
 */
final class SsrfGuard
{
    private const DENIED_MESSAGE = 'Host not allowed or resolves to a private address';

    /** IPv4 CIDR ranges that must never be reached through the proxy. */
    private const IPV4_RANGES = [
        '0.0.0.0/8',          // "this" network / unspecified
        '10.0.0.0/8',         // private
        '100.64.0.0/10',      // carrier-grade NAT
        '127.0.0.0/8',        // loopback
        '169.254.0.0/16',     // link-local (cloud metadata services such as 169.254.169.254)
        '172.16.0.0/12',      // private
        '192.0.0.0/24',       // IETF protocol assignments
        '192.0.2.0/24',       // documentation (TEST-NET-1)
        '192.168.0.0/16',     // private
        '198.18.0.0/15',      // benchmarking
        '198.51.100.0/24',    // documentation (TEST-NET-2)
        '203.0.113.0/24',     // documentation (TEST-NET-3)
        '224.0.0.0/4',        // multicast
        '240.0.0.0/4',        // reserved (includes 255.255.255.255)
    ];

    /** IPv6 CIDR ranges that must never be reached (IPv4-embedding forms are unwrapped in isPublicIp()). */
    private const IPV6_RANGES = [
        '::1/128',            // loopback (handled via the IPv4-compatible path too; kept for clarity)
        '::/128',             // unspecified
        '100::/64',           // discard-only
        '2001::/32',          // Teredo
        '2001:2::/48',        // benchmarking
        '2001:10::/28',       // ORCHID
        '2001:db8::/32',      // documentation
        'fc00::/7',           // unique local (private)
        'fe80::/10',          // link-local
        'fec0::/10',          // deprecated site-local
        'ff00::/8',           // multicast
    ];

    /**
     * Validates an upstream URL for the proxy.
     *
     * @param list<string> $allowedHosts Exact host names the proxy may contact.
     * @return array{url: string, scheme: string, host: string, port: int, ip: string} Normalized target.
     * @throws HttpException 403 when the URL is not allowed.
     */
    public static function guard(string $url, array $allowedHosts): array
    {
        $parts = parse_url($url);

        if (!is_array($parts)) {
            throw self::denied();
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = self::normalizeHost((string) ($parts['host'] ?? ''));

        // Embedded credentials (user:pass@host) are a classic allowlist-bypass trick: reject them outright.
        if (isset($parts['user']) || isset($parts['pass'])) {
            throw new HttpException(403, 'URLs with embedded credentials (user:pass@host) are not allowed through the proxy.');
        }

        if (!in_array($scheme, ['http', 'https'], true) || $host === '') {
            throw self::denied();
        }

        $port = isset($parts['port']) ? (int) $parts['port'] : ($scheme === 'https' ? 443 : 80);

        if (!in_array($port, [80, 443], true)) {
            throw new HttpException(403, 'Only ports 80 and 443 are allowed through the proxy.');
        }

        $allowed = [];

        foreach ($allowedHosts as $allowedHost) {
            if (is_string($allowedHost)) {
                $allowed[] = self::normalizeHost($allowedHost);
            }
        }

        if (!in_array($host, $allowed, true)) {
            throw self::denied();
        }

        return [
            'url' => self::rebuild($scheme, $host, $port, $parts),
            'scheme' => $scheme,
            'host' => $host,
            'port' => $port,
            'ip' => self::resolvePublicIp($host),
        ];
    }

    /**
     * Whether an IP address is publicly routable (not private, loopback, link-local,
     * reserved, multicast, unspecified, CGNAT, documentation, ...).
     */
    public static function isPublicIp(string $ip): bool
    {
        $binary = @inet_pton($ip);

        if ($binary === false) {
            return false;
        }

        if (strlen($binary) === 4) {
            return !self::inAnyRange($binary, self::IPV4_RANGES);
        }

        $embedded = null;

        // IPv4-mapped (::ffff:a.b.c.d) and IPv4-compatible (::a.b.c.d): IPv4 in the last 4 bytes.
        if (str_starts_with($binary, "\0\0\0\0\0\0\0\0\0\0\xff\xff") || str_starts_with($binary, str_repeat("\0", 12))) {
            $embedded = substr($binary, 12);
        } elseif (str_starts_with($binary, "\x00\x64\xff\x9b" . str_repeat("\0", 8))) {
            // NAT64 well-known prefix 64:ff9b::/96: IPv4 in the last 4 bytes.
            $embedded = substr($binary, 12);
        } elseif (str_starts_with($binary, "\x20\x02")) {
            // 6to4 2002:a.b.c.d::/48: IPv4 in bytes 2-5.
            $embedded = substr($binary, 2, 4);
        }

        if ($embedded !== null) {
            return self::isPublicIp(self::ipv4ToString($embedded));
        }

        return !self::inAnyRange($binary, self::IPV6_RANGES);
    }

    /** @param list<string> $ranges CIDR blocks. */
    private static function inAnyRange(string $binary, array $ranges): bool
    {
        foreach ($ranges as $cidr) {
            if (self::inCidr($binary, $cidr)) {
                return true;
            }
        }

        return false;
    }

    private static function inCidr(string $binary, string $cidr): bool
    {
        [$subnet, $bits] = explode('/', $cidr, 2);
        $subnetBinary = inet_pton($subnet);

        if ($subnetBinary === false || strlen($subnetBinary) !== strlen($binary)) {
            return false;
        }

        $mask = self::mask((int) $bits, strlen($binary));

        return ($binary & $mask) === ($subnetBinary & $mask);
    }

    /** Prefix mask of $bits ones followed by zeros, as a byte string of $length bytes. */
    private static function mask(int $bits, int $length): string
    {
        $mask = '';

        for ($i = 0; $i < $length; $i++) {
            $remaining = $bits - $i * 8;
            $mask .= chr($remaining >= 8 ? 0xff : ($remaining <= 0 ? 0x00 : (0xff << (8 - $remaining)) & 0xff));
        }

        return $mask;
    }

    /**
     * Resolves the host and verifies every address. Returns the address the
     * connection should be pinned to (IPv4 preferred when both families exist).
     */
    private static function resolvePublicIp(string $host): string
    {
        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            if (self::isPublicIp($host)) {
                return $host;
            }

            throw self::denied();
        }

        $addresses = [];
        $ipv4 = gethostbynamel($host);

        if (is_array($ipv4)) {
            $addresses = $ipv4;
        }

        if (function_exists('dns_get_record')) {
            $aaaa = @dns_get_record($host, DNS_AAAA);

            if (is_array($aaaa)) {
                foreach ($aaaa as $record) {
                    if (isset($record['ipv6']) && is_string($record['ipv6'])) {
                        $addresses[] = strtolower($record['ipv6']);
                    }
                }
            }
        }

        if ($addresses === []) {
            throw self::denied();
        }

        foreach ($addresses as $address) {
            if (!self::isPublicIp($address)) {
                throw self::denied();
            }
        }

        foreach ($addresses as $address) {
            if (filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false) {
                return $address;
            }
        }

        return $addresses[0];
    }

    /** @param array<string, mixed> $parts Output of parse_url(). */
    private static function rebuild(string $scheme, string $host, int $port, array $parts): string
    {
        $authority = str_contains($host, ':') ? '[' . $host . ']' : $host;
        $defaultPort = $scheme === 'https' ? 443 : 80;

        if ($port !== $defaultPort) {
            $authority .= ':' . $port;
        }

        $path = (string) ($parts['path'] ?? '');

        if ($path === '') {
            $path = '/';
        }

        $query = isset($parts['query']) && (string) $parts['query'] !== '' ? '?' . $parts['query'] : '';

        return $scheme . '://' . $authority . $path . $query;
    }

    private static function normalizeHost(string $host): string
    {
        $host = strtolower(trim($host));

        if (strlen($host) >= 2 && $host[0] === '[' && str_ends_with($host, ']')) {
            $host = substr($host, 1, -1);
        }

        return rtrim($host, '.');
    }

    /** @param string $binary 4 raw bytes. */
    private static function ipv4ToString(string $binary): string
    {
        $octets = unpack('C*', $binary);

        return implode('.', array_map('strval', is_array($octets) ? $octets : [0, 0, 0, 0]));
    }

    private static function denied(): HttpException
    {
        return new HttpException(403, self::DENIED_MESSAGE);
    }
}
