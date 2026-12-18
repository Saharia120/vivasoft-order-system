
<?php

require_once __DIR__ . '/config/database.php';

header('Content-Type: text/plain; charset=utf-8');

try {
    $database = new Database();
    $connection = $database->getConnection();

    echo "SUCCESS: Database connection established!";
} catch (Throwable $exception) {
    http_response_code(500);
    echo "ERROR: " . $exception->getMessage();
}
