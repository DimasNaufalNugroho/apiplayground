<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Config\Config;
use App\Core\Http\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Support\JsonStore;
use App\Support\Paginator;
use App\Support\Seeds;
use App\Support\Validator;

/**
 * Simulated payment gateway.
 *
 * GET  /api/payments/methods           supported payment methods
 * GET  /api/payments?page=1&limit=10   stored payments, newest first
 * POST /api/payments                    201 {id, amount, currency, method, status, reason, created_at}
 * GET  /api/payments/{id}               404 when missing
 *
 * POST body: amount (> 0), currency (IDR|USD|EUR|GBP), method (card|bank_transfer|ewallet),
 * optional reference (string). Amounts above 10,000,000 are declined with reason
 * "amount_exceeds_limit"; everything else is approved.
 */
final class PaymentController
{
    private const COLLECTION = 'payments';

    private const LIMIT = 10000000.0;

    private const RULES = [
        'amount' => 'required|numeric|min:0.01|max:999999999',
        'currency' => 'required|in:IDR,USD,EUR,GBP',
        'method' => 'required|in:card,bank_transfer,ewallet',
        'reference' => 'nullable|string|max:100',
    ];

    private const METHODS = [
        ['code' => 'card', 'name' => 'Credit / debit card', 'fee_percent' => 2.9, 'currencies' => ['IDR', 'USD', 'EUR', 'GBP']],
        ['code' => 'bank_transfer', 'name' => 'Bank transfer / virtual account', 'fee_percent' => 0.5, 'currencies' => ['IDR']],
        ['code' => 'ewallet', 'name' => 'E-wallet', 'fee_percent' => 1.5, 'currencies' => ['IDR', 'USD']],
    ];

    private JsonStore $storage;

    public function __construct(?JsonStore $storage = null)
    {
        $this->storage = $storage ?? new JsonStore((string) Config::get('storage.data_path'), Seeds::all());
    }

    public function methods(Request $request): Response
    {
        return Response::json(self::METHODS);
    }

    public function index(Request $request): Response
    {
        return Paginator::respond($request, array_reverse($this->storage->all(self::COLLECTION)));
    }

    public function show(Request $request, string $id): Response
    {
        $payment = $this->storage->find(self::COLLECTION, $id);

        if ($payment === null) {
            throw HttpException::notFound('Payment not found');
        }

        return Response::json($payment);
    }

    public function store(Request $request): Response
    {
        $data = Validator::make($request->body(), self::RULES)->validate();

        $amount = round((float) $data['amount'], 2);
        $declined = $amount > self::LIMIT;
        $reference = $data['reference'] ?? null;

        $payment = [
            'id' => 'pay_' . bin2hex(random_bytes(8)),
            'amount' => $amount,
            'currency' => $data['currency'],
            'method' => $data['method'],
            'reference' => is_string($reference) && trim($reference) !== '' ? trim($reference) : null,
            'status' => $declined ? 'declined' : 'approved',
            'reason' => $declined ? 'amount_exceeds_limit' : null,
            'created_at' => gmdate('Y-m-d\TH:i:s\Z'),
        ];

        $this->storage->create(self::COLLECTION, $payment);

        return Response::json($payment, 201);
    }
}
