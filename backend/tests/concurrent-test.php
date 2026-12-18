
<?php

$url = 'http://localhost/vivasoft-order-system/backend/api/create-order.php';

// Generate a valid UUID v4.
function generateUUID(): string
{
    $bytes = random_bytes(16);

    // Set UUID version to 4.
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);

    // Set UUID variant.
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);

    $hex = bin2hex($bytes);

    return sprintf(
        '%s-%s-%s-%s-%s',
        substr($hex, 0, 8),
        substr($hex, 8, 4),
        substr($hex, 12, 4),
        substr($hex, 16, 4),
        substr($hex, 20, 12)
    );
}

$idempotencyKey = generateUUID();

// Same order data for both requests.
$payload = [
    'customer_name' => 'Concurrent Test Customer',
    'phone' => '01712345678',
    'email' => 'concurrent@example.com',
    'delivery_address' => 'Test Address, House 10',
    'city' => 'Dhaka',
    'shoe_size' => '42',
    'quantity' => 1
];

$jsonPayload = json_encode($payload);

function createRequest($url, $key, $payload)
{
    $handle = curl_init($url);

    curl_setopt_array($handle, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $payload,
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'Idempotency-Key: ' . $key
        ],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 30
    ]);

    return $handle;
}

$multiHandle = curl_multi_init();

$requests = [
    createRequest($url, $idempotencyKey, $jsonPayload),
    createRequest($url, $idempotencyKey, $jsonPayload)
];

// Add both requests before executing either.
foreach ($requests as $request) {
    curl_multi_add_handle($multiHandle, $request);
}

$running = null;

do {
    $status = curl_multi_exec($multiHandle, $running);

    if ($status !== CURLM_OK) {
        break;
    }

    if ($running) {
        $selected = curl_multi_select($multiHandle);

        if ($selected === -1) {
            usleep(1000);
        }
    }

} while ($running);

echo "Idempotency Key: $idempotencyKey\n";
echo "Key Length: " . strlen($idempotencyKey) . "\n\n";

foreach ($requests as $index => $request) {

    $response = curl_multi_getcontent($request);
    $httpCode = curl_getinfo($request, CURLINFO_HTTP_CODE);
    $curlError = curl_error($request);

    echo "Request " . ($index + 1) . "\n";
    echo "HTTP Status: $httpCode\n";

    if ($curlError !== '') {
        echo "cURL Error: $curlError\n";
    }

    echo "Response: $response\n\n";

    curl_multi_remove_handle($multiHandle, $request);
    curl_close($request);
}

curl_multi_close($multiHandle);
