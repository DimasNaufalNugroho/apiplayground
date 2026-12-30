<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Seed data for the sample API. Collections are written to storage/data/*.json
 * on first use (see JsonStore) and can then be modified freely through the API;
 * deleting the JSON files restores the seeds.
 *
 * Demo accounts (POST /api/auth/login):
 *   admin@api-playground.dev  / password123
 *   tester@api-playground.dev / password123
 */
final class Seeds
{
    /**
     * Collection name => records (or a closure returning records).
     *
     * @return array<string, list<array<string, mixed>>|\Closure>
     */
    public static function all(): array
    {
        return [
            'users' => self::users(),
            'products' => self::products(),
            'payments' => self::payments(),
            // Hashing happens at seed time (first request), not on every request.
            'accounts' => static fn (): array => [
                self::account(1, 'Admin', 'admin@api-playground.dev', 'admin', 'admin', '2024-01-05T08:00:00Z'),
                self::account(2, 'Tester', 'tester@api-playground.dev', 'tester', 'user', '2024-01-06T08:00:00Z'),
            ],
        ];
    }

    /** @return list<array<string, mixed>> */
    private static function users(): array
    {
        return [
            [
                'id' => 1,
                'name' => 'Leanne Graham',
                'email' => 'leanne.graham@api-playground.dev',
                'username' => 'leanne',
                'phone' => '1-770-736-8031 x56442',
                'website' => 'https://leanne.example',
                'address' => [
                    'street' => 'Kulas Light',
                    'suite' => 'Apt. 556',
                    'city' => 'Gwenborough',
                    'zipcode' => '92998-3874',
                    'geo' => ['lat' => '-37.3159', 'lng' => '81.1496'],
                ],
                'company' => [
                    'name' => 'Romaguera-Crona',
                    'catchPhrase' => 'Multi-layered client-server neural-net',
                    'bs' => 'harness real-time e-markets',
                ],
                'createdAt' => '2024-02-01T09:00:00Z',
                'updatedAt' => '2024-02-01T09:00:00Z',
            ],
            [
                'id' => 2,
                'name' => 'Ervin Howell',
                'email' => 'ervin.howell@api-playground.dev',
                'username' => 'ervin',
                'phone' => '010-692-6593 x09125',
                'website' => 'https://ervin.example',
                'address' => [
                    'street' => 'Victor Plains',
                    'suite' => 'Suite 879',
                    'city' => 'Wisokyburgh',
                    'zipcode' => '90566-7771',
                    'geo' => ['lat' => '-43.9509', 'lng' => '-34.4618'],
                ],
                'company' => [
                    'name' => 'Deckow-Crist',
                    'catchPhrase' => 'Proactive didactic contingency',
                    'bs' => 'synergize scalable supply-chains',
                ],
                'createdAt' => '2024-02-03T09:00:00Z',
                'updatedAt' => '2024-02-03T09:00:00Z',
            ],
            [
                'id' => 3,
                'name' => 'Clementine Bauch',
                'email' => 'clementine.bauch@api-playground.dev',
                'username' => 'clementine',
                'phone' => '1-463-123-4447',
                'website' => 'https://clementine.example',
                'address' => [
                    'street' => 'Douglas Extension',
                    'suite' => 'Suite 847',
                    'city' => 'McKenziehaven',
                    'zipcode' => '59590-4157',
                    'geo' => ['lat' => '-68.6102', 'lng' => '-47.0653'],
                ],
                'company' => [
                    'name' => 'Romaguera-Jacobson',
                    'catchPhrase' => 'Face to face bifurcated interface',
                    'bs' => 'e-enable strategic applications',
                ],
                'createdAt' => '2024-02-05T09:00:00Z',
                'updatedAt' => '2024-02-05T09:00:00Z',
            ],
            [
                'id' => 4,
                'name' => 'Patricia Lebsack',
                'email' => 'patricia.lebsack@api-playground.dev',
                'username' => 'patricia',
                'phone' => '493-170-9623 x156',
                'website' => 'https://patricia.example',
                'address' => [
                    'street' => 'Hoeger Mall',
                    'suite' => 'Apt. 692',
                    'city' => 'South Elvis',
                    'zipcode' => '53919-4257',
                    'geo' => ['lat' => '29.4572', 'lng' => '-164.2990'],
                ],
                'company' => [
                    'name' => 'Robel-Corkery',
                    'catchPhrase' => 'Multi-tiered zero tolerance productivity',
                    'bs' => 'transition cutting-edge web services',
                ],
                'createdAt' => '2024-02-07T09:00:00Z',
                'updatedAt' => '2024-02-07T09:00:00Z',
            ],
            [
                'id' => 5,
                'name' => 'Chelsey Dietrich',
                'email' => 'chelsey.dietrich@api-playground.dev',
                'username' => 'chelsey',
                'phone' => '(254)954-1289',
                'website' => 'https://chelsey.example',
                'address' => [
                    'street' => 'Skiles Walks',
                    'suite' => 'Suite 351',
                    'city' => 'Roscoeview',
                    'zipcode' => '33263',
                    'geo' => ['lat' => '-31.8129', 'lng' => '62.5342'],
                ],
                'company' => [
                    'name' => 'Keebler LLC',
                    'catchPhrase' => 'User-centric fault-tolerant solution',
                    'bs' => 'revolutionize end-to-end paradigms',
                ],
                'createdAt' => '2024-02-09T09:00:00Z',
                'updatedAt' => '2024-02-09T09:00:00Z',
            ],
            [
                'id' => 6,
                'name' => 'Dennis Schulist',
                'email' => 'dennis.schulist@api-playground.dev',
                'username' => 'dennis',
                'phone' => '1-477-935-8478 x6430',
                'website' => 'https://dennis.example',
                'address' => [
                    'street' => 'Norberto Crossing',
                    'suite' => 'Apt. 950',
                    'city' => 'South Christy',
                    'zipcode' => '23505-1337',
                    'geo' => ['lat' => '-71.4197', 'lng' => '71.7478'],
                ],
                'company' => [
                    'name' => 'Considine-Lockman',
                    'catchPhrase' => 'Synchronised bottom-line interface',
                    'bs' => 'e-enable innovative applications',
                ],
                'createdAt' => '2024-02-11T09:00:00Z',
                'updatedAt' => '2024-02-11T09:00:00Z',
            ],
            [
                'id' => 7,
                'name' => 'Kurtis Weissnat',
                'email' => 'kurtis.weissnat@api-playground.dev',
                'username' => 'kurtis',
                'phone' => '210.087.2232 x1293',
                'website' => 'https://kurtis.example',
                'address' => [
                    'street' => 'Rex Trail',
                    'suite' => 'Suite 280',
                    'city' => 'Howemouth',
                    'zipcode' => '58804-1099',
                    'geo' => ['lat' => '24.8918', 'lng' => '21.8984'],
                ],
                'company' => [
                    'name' => 'Yost and Sons',
                    'catchPhrase' => 'Switchable contextually-based project',
                    'bs' => 'aggregate real-time technologies',
                ],
                'createdAt' => '2024-02-13T09:00:00Z',
                'updatedAt' => '2024-02-13T09:00:00Z',
            ],
            [
                'id' => 8,
                'name' => 'Nicholas Runolfsdottir V',
                'email' => 'nicholas.runolfsdottir@api-playground.dev',
                'username' => 'nicholas',
                'phone' => '586.493.6943 x140',
                'website' => 'https://nicholas.example',
                'address' => [
                    'street' => 'Ellsworth Summit',
                    'suite' => 'Suite 729',
                    'city' => 'Aliyaview',
                    'zipcode' => '45169',
                    'geo' => ['lat' => '-14.3990', 'lng' => '-120.7677'],
                ],
                'company' => [
                    'name' => 'Johns Group',
                    'catchPhrase' => 'Configurable multimedia task-force',
                    'bs' => 'generate enterprise e-tailers',
                ],
                'createdAt' => '2024-02-15T09:00:00Z',
                'updatedAt' => '2024-02-15T09:00:00Z',
            ],
        ];
    }

    /** @return list<array<string, mixed>> */
    private static function products(): array
    {
        return [
            self::product(1, 'Wireless Mechanical Keyboard', 129.99, 'Low-profile 75% layout keyboard with hot-swappable switches and Bluetooth 5.1.', 'electronics', 42, 4.7),
            self::product(2, 'Ergonomic Office Chair', 449.0, 'Mesh-back chair with adjustable lumbar support, headrest and 4D armrests.', 'furniture', 12, 4.5),
            self::product(3, '27" 4K IPS Monitor', 379.5, '27-inch UHD panel, 99% sRGB, USB-C with 65 W power delivery.', 'electronics', 8, 4.8),
            self::product(4, 'USB-C Docking Station', 159.0, '11-in-1 dock: dual HDMI, Ethernet, SD card reader, 100 W passthrough.', 'electronics', 0, 4.3),
            self::product(5, 'Electric Standing Desk Frame', 599.0, 'Dual-motor frame with memory presets; fits tops from 120 to 180 cm.', 'furniture', 5, 4.6),
            self::product(6, 'Noise-Cancelling Headphones', 249.0, 'Over-ear wireless headphones with hybrid ANC and 40-hour battery life.', 'audio', 27, 4.9),
            self::product(7, 'Portable SSD 1TB', 119.99, 'NVMe solid-state drive, 1050 MB/s read, USB-C and USB-A cables included.', 'electronics', 64, 4.7),
            self::product(8, 'Smart LED Bulb (2-pack)', 34.9, 'Dimmable 800-lumen bulbs with 16 million colours, works over Wi-Fi and Bluetooth.', 'smart-home', 150, 4.2),
            self::product(9, '1080p Webcam with Privacy Cover', 59.95, 'Autofocus webcam with dual microphones and a magnetic lens cover.', 'electronics', 33, 4.1),
            self::product(10, 'Mechanical Pencil Set', 12.5, 'Set of three 0.5 mm and 0.7 mm pencils with spare leads and erasers.', 'stationery', 210, 4.4),
        ];
    }

    /** @return list<array<string, mixed>> */
    private static function payments(): array
    {
        return [
            [
                'id' => 'pay_5f1c9a2e7b3d4c68',
                'amount' => 149900.0,
                'currency' => 'IDR',
                'method' => 'card',
                'reference' => 'INV-2024-0101',
                'status' => 'approved',
                'reason' => null,
                'created_at' => '2024-03-01T10:15:00Z',
            ],
            [
                'id' => 'pay_8d2e4f6a1b0c9d75',
                'amount' => 49.0,
                'currency' => 'USD',
                'method' => 'bank_transfer',
                'reference' => 'INV-2024-0102',
                'status' => 'approved',
                'reason' => null,
                'created_at' => '2024-03-02T14:40:00Z',
            ],
            [
                'id' => 'pay_c4a7e1b3d9f2c6a0',
                'amount' => 25000000.0,
                'currency' => 'IDR',
                'method' => 'ewallet',
                'reference' => 'INV-2024-0103',
                'status' => 'declined',
                'reason' => 'amount_exceeds_limit',
                'created_at' => '2024-03-03T09:05:00Z',
            ],
        ];
    }

    /** @return array<string, mixed> */
    private static function product(int $id, string $title, float $price, string $description, string $category, int $stock, float $rating): array
    {
        return [
            'id' => $id,
            'title' => $title,
            'price' => $price,
            'description' => $description,
            'category' => $category,
            'stock' => $stock,
            'rating' => $rating,
            'createdAt' => '2024-02-20T08:00:00Z',
            'updatedAt' => '2024-02-20T08:00:00Z',
        ];
    }

    /** @return array<string, mixed> */
    private static function account(int $id, string $name, string $email, string $username, string $role, string $createdAt): array
    {
        return [
            'id' => $id,
            'name' => $name,
            'email' => $email,
            'username' => $username,
            'password' => password_hash('password123', PASSWORD_DEFAULT),
            'role' => $role,
            'createdAt' => $createdAt,
        ];
    }
}
