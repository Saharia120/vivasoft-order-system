
#!/bin/bash

API="http://localhost/vivasoft-order-system/backend/api/create-order.php"

# Both requests will use the exact same key and payload.
KEY=$(uuidgen | tr '[:upper:]' '[:lower:]')

PAYLOAD='{
  "customer_name": "Concurrent Test",
  "phone": "01712345678",
  "email": "concurrent@example.com",
  "delivery_address": "House 10, Road 5, Dhanmondi",
  "city": "Dhaka",
  "shoe_size": "42",
  "quantity": 1
}'

echo "Testing concurrent duplicate requests..."
echo "Idempotency key: $KEY"
echo ""

curl -s -X POST "$API" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $KEY" \
  -d "$PAYLOAD" > /tmp/stride-response-1.json &

PID1=$!

curl -s -X POST "$API" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $KEY" \
  -d "$PAYLOAD" > /tmp/stride-response-2.json &

PID2=$!

wait "$PID1"
wait "$PID2"

echo "Response 1:"
cat /tmp/stride-response-1.json
echo ""
echo ""

echo "Response 2:"
cat /tmp/stride-response-2.json
echo ""
echo ""

echo "Both requests completed."
echo "Check the database: only one row should exist for this key."
