
<?php

$url = 'http://localhost/vivasoft-order-system/backend/api/create-order.php';

// A NEW key represents a new intentional checkout.
$idempotencyKey = '223e4567-e89b-12d3-a456-426614174000';

$orderData = [
    'customer_name' => 'Test Customer',
    'phone' => '01712345678',
    'email' => 'test@example.com',
    'delivery_address' => 'House 10, Road 5, Dhanmondi',
    'city' => 'Dhaka',
    'shoe_size' => '42',
    'quantity' => 1
];

$curl = curl_init($url);

curl_setopt_array($curl, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode($orderData),
    CURLOPT_HTTPHEADER => [
        'Content-Type: application/json',
        'Idempotency-Key: ' . $idempotencyKey
    ]
]);

$response = curl_exec($curl);
$statusCode = curl_getinfo($curl, CURLINFO_HTTP_CODE);

if ($response === false) {
    echo 'Request failed: ' . curl_error($curl);
} else {
    echo "HTTP Status: " . $statusCode . "\n\n";
    echo $response;
}

curl_close($curl);
