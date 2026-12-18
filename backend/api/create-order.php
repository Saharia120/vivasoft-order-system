
<?php

require_once __DIR__ . '/../config/database.php';

header('Content-Type: application/json; charset=utf-8');

$allowedOrigin = 'http://localhost:5173';
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';

if ($origin === $allowedOrigin) {
    header("Access-Control-Allow-Origin: $allowedOrigin");
    header('Vary: Origin');
}

header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Idempotency-Key');

const MAX_REQUEST_SIZE = 16384;

// Standard JSON response.
function respond(int $status, array $data): void
{
    http_response_code($status);

    echo json_encode(
        $data,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE
    );

    exit;
}

// Read request headers.
function getRequestHeader(string $headerName): string
{
    $serverKey = 'HTTP_' . strtoupper(
        str_replace('-', '_', $headerName)
    );

    if (!empty($_SERVER[$serverKey])) {
        return trim((string) $_SERVER[$serverKey]);
    }

    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $name => $value) {
            if (strcasecmp($name, $headerName) === 0) {
                return trim((string) $value);
            }
        }
    }

    return '';
}

// Safe string length.
function textLength(string $value): int
{
    return function_exists('mb_strlen')
        ? mb_strlen($value, 'UTF-8')
        : strlen($value);
}

// Return a consistent order response.
function formatOrder(array $order): array
{
    return [
        'id' => (int) $order['id'],
        'order_number' => $order['order_number'],
        'product_name' => $order['product_name'],
        'quantity' => (int) $order['quantity'],
        'shoe_size' => $order['shoe_size'],
        'subtotal' => (float) $order['subtotal'],
        'shipping_fee' => (float) $order['shipping_fee'],
        'total_amount' => (float) $order['total_amount'],
        'status' => $order['status']
    ];
}

// Handle CORS preflight.
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Only POST is accepted.
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST, OPTIONS');

    respond(405, [
        'success' => false,
        'message' => 'Only POST requests are allowed.'
    ]);
}

// Require JSON content.
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';

if (stripos($contentType, 'application/json') !== 0) {
    respond(415, [
        'success' => false,
        'message' => 'Content-Type must be application/json.'
    ]);
}

// Check request size before decoding.
$rawInput = file_get_contents('php://input');

if ($rawInput === false || strlen($rawInput) > MAX_REQUEST_SIZE) {
    respond(413, [
        'success' => false,
        'message' => 'Request body is too large.'
    ]);
}

if (trim($rawInput) === '') {
    respond(400, [
        'success' => false,
        'message' => 'Request body cannot be empty.'
    ]);
}

// Validate strict UUID v4.
$idempotencyKey = getRequestHeader('Idempotency-Key');

$uuidV4Pattern =
    '/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i';

if (!preg_match($uuidV4Pattern, $idempotencyKey)) {
    respond(400, [
        'success' => false,
        'message' => 'A valid UUID v4 Idempotency-Key is required.'
    ]);
}

// Decode JSON.
try {
    $input = json_decode(
        $rawInput,
        true,
        512,
        JSON_THROW_ON_ERROR
    );
} catch (JsonException $exception) {
    respond(400, [
        'success' => false,
        'message' => 'Invalid JSON request.'
    ]);
}

if (!is_array($input)) {
    respond(400, [
        'success' => false,
        'message' => 'Invalid JSON request.'
    ]);
}

// Validate string fields without unsafe type casting.
$stringFields = [
    'customer_name',
    'phone',
    'email',
    'delivery_address',
    'city',
    'shoe_size'
];

foreach ($stringFields as $field) {
    if (
        !array_key_exists($field, $input) ||
        !is_string($input[$field])
    ) {
        respond(422, [
            'success' => false,
            'message' => "Invalid or missing field: {$field}."
        ]);
    }
}

// Normalize customer information.
$name = trim($input['customer_name']);
$phone = trim($input['phone']);
$email = trim($input['email']);
$address = trim($input['delivery_address']);
$city = trim($input['city']);
$size = trim($input['shoe_size']);

// Validate customer name.
if ($name === '' || textLength($name) > 150) {
    respond(422, [
        'success' => false,
        'message' => 'Please enter a valid customer name.'
    ]);
}

// Validate Bangladesh phone number.
if (!preg_match('/^01[3-9][0-9]{8}$/', $phone)) {
    respond(422, [
        'success' => false,
        'message' => 'Please enter a valid Bangladesh phone number.'
    ]);
}

// Validate optional email.
if (
    $email !== '' &&
    (
        textLength($email) > 190 ||
        !filter_var($email, FILTER_VALIDATE_EMAIL)
    )
) {
    respond(422, [
        'success' => false,
        'message' => 'Please enter a valid email address.'
    ]);
}

// Validate address.
if ($address === '' || textLength($address) > 2000) {
    respond(422, [
        'success' => false,
        'message' => 'Please enter a valid delivery address.'
    ]);
}

// Validate city.
if ($city === '' || textLength($city) > 80) {
    respond(422, [
        'success' => false,
        'message' => 'Please enter a valid city.'
    ]);
}

// Validate shoe size.
if (!in_array($size, ['39', '40', '41', '42', '43'], true)) {
    respond(422, [
        'success' => false,
        'message' => 'Please select a valid shoe size.'
    ]);
}

// Quantity must be a JSON integer.
$quantity = $input['quantity'] ?? null;

if (
    !is_int($quantity) ||
    $quantity < 1 ||
    $quantity > 10
) {
    respond(422, [
        'success' => false,
        'message' => 'Quantity must be an integer between 1 and 10.'
    ]);
}

// Product pricing is controlled by the server.
$productName = 'Urban Runner Sneakers';
$productPrice = 2490.00;
$shippingFee = 80.00;

$subtotal = $productPrice * $quantity;
$totalAmount = $subtotal + $shippingFee;

// Normalize request before hashing.
$normalizedRequest = [
    'customer_name' => $name,
    'phone' => $phone,
    'email' => $email,
    'delivery_address' => $address,
    'city' => $city,
    'product_name' => $productName,
    'shoe_size' => $size,
    'quantity' => $quantity,
    'product_price' => $productPrice,
    'shipping_fee' => $shippingFee
];

try {
    $encodedRequest = json_encode(
        $normalizedRequest,
        JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
    );

    $requestHash = hash('sha256', $encodedRequest);

} catch (Throwable $exception) {
    respond(400, [
        'success' => false,
        'message' => 'Unable to process request data.'
    ]);
}

$connection = null;

try {
    $database = new Database();
    $connection = $database->getConnection();

    if (!$connection) {
        throw new RuntimeException('Database connection unavailable.');
    }

    // Begin transaction.
    $connection->beginTransaction();

    $orderNumber = 'STR-' . date('Ymd') . '-' .
        strtoupper(bin2hex(random_bytes(4)));

    $sql = "INSERT INTO orders (
        order_number,
        idempotency_key,
        request_hash,
        customer_name,
        phone,
        email,
        delivery_address,
        city,
        product_name,
        shoe_size,
        quantity,
        product_price,
        subtotal,
        shipping_fee,
        total_amount,
        payment_method,
        status
    ) VALUES (
        :order_number,
        :idempotency_key,
        :request_hash,
        :customer_name,
        :phone,
        :email,
        :delivery_address,
        :city,
        :product_name,
        :shoe_size,
        :quantity,
        :product_price,
        :subtotal,
        :shipping_fee,
        :total_amount,
        'Cash on Delivery',
        'pending'
    )";

    $statement = $connection->prepare($sql);

    $statement->execute([
        ':order_number' => $orderNumber,
        ':idempotency_key' => $idempotencyKey,
        ':request_hash' => $requestHash,
        ':customer_name' => $name,
        ':phone' => $phone,
        ':email' => $email !== '' ? $email : null,
        ':delivery_address' => $address,
        ':city' => $city,
        ':product_name' => $productName,
        ':shoe_size' => $size,
        ':quantity' => $quantity,
        ':product_price' => $productPrice,
        ':subtotal' => $subtotal,
        ':shipping_fee' => $shippingFee,
        ':total_amount' => $totalAmount
    ]);

    $orderId = (int) $connection->lastInsertId();

    $connection->commit();

    respond(201, [
        'success' => true,
        'message' => 'Order placed successfully.',
        'idempotent_replay' => false,
        'order' => [
            'id' => $orderId,
            'order_number' => $orderNumber,
            'product_name' => $productName,
            'quantity' => $quantity,
            'shoe_size' => $size,
            'subtotal' => $subtotal,
            'shipping_fee' => $shippingFee,
            'total_amount' => $totalAmount,
            'status' => 'pending'
        ]
    ]);

} catch (PDOException $exception) {

    // Roll back failed transaction.
    if ($connection && $connection->inTransaction()) {
        $connection->rollBack();
    }

    $mysqlErrorCode = (int) ($exception->errorInfo[1] ?? 0);
    $mysqlErrorMessage = strtolower(
        (string) ($exception->errorInfo[2] ?? '')
    );

    // Only handle duplicate idempotency-key errors as replays.
    $isIdempotencyDuplicate =
        $mysqlErrorCode === 1062 &&
        str_contains($mysqlErrorMessage, 'idempotency_key');

    if ($isIdempotencyDuplicate && $connection) {

        try {
            $lookup = $connection->prepare(
                "SELECT * FROM orders
                 WHERE idempotency_key = :key
                 LIMIT 1"
            );

            $lookup->execute([
                ':key' => $idempotencyKey
            ]);

            $existingOrder = $lookup->fetch(PDO::FETCH_ASSOC);

            if ($existingOrder) {

                // Same key, different payload.
                if (!hash_equals(
                    $existingOrder['request_hash'],
                    $requestHash
                )) {
                    respond(409, [
                        'success' => false,
                        'message' =>
                            'This idempotency key was already used with different order details.'
                    ]);
                }

                // Same key, same payload: return original order.
                respond(200, [
                    'success' => true,
                    'message' => 'This order was already processed.',
                    'idempotent_replay' => true,
                    'order' => formatOrder($existingOrder)
                ]);
            }

        } catch (Throwable $lookupException) {
            error_log(
                'Duplicate order lookup failed: ' .
                $lookupException->getMessage()
            );
        }
    }

    error_log(
        'Order creation database error: ' .
        $exception->getMessage()
    );

    respond(500, [
        'success' => false,
        'message' => 'Unable to process the order. Please try again.'
    ]);

} catch (Throwable $exception) {

    if ($connection && $connection->inTransaction()) {
        $connection->rollBack();
    }

    error_log(
        'Order creation error: ' .
        $exception->getMessage()
    );

    respond(500, [
        'success' => false,
        'message' => 'Something went wrong while processing the order.'
    ]);
}
