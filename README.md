# Vivasoft Order System

A full-stack order management application built with **React.js, PHP, and MySQL**. The system is designed to prevent duplicate orders caused by rapid clicks, network retries, and page refreshes using backend idempotency protection.

## Features

- Product display and order placement
- Customer information and delivery form
- Server-side product price calculation
- Unique order number generation
- Idempotency key-based duplicate order prevention
- Request payload hash validation
- Database-level unique constraints
- Transaction-based order processing
- Frontend protection against repeated submissions
- Pending order recovery using session storage

## Technologies Used

**Frontend**
- React.js
- Vite
- JavaScript
- HTML5
- CSS3

**Backend**
- PHP
- MySQL / MariaDB
- PDO
- REST API

**Development Tools**
- XAMPP
- phpMyAdmin
- Git and GitHub

## How Duplicate Orders Are Prevented

The application uses multiple layers of protection:

1. The frontend prevents repeated submissions while an order is processing.
2. A unique idempotency key identifies each order attempt.
3. The frontend stores pending order information in session storage to reuse the same key after a refresh or retry.
4. The backend generates a SHA-256 hash of the normalized order data.
5. The database enforces a unique constraint on the idempotency key.
6. Database transactions help ensure consistent order creation.

If the same request is received again with the same key and payload, the existing order is returned instead of creating another one. If the same key is reused with different order data, the API rejects the request.

## Local Installation

### Requirements

- XAMPP
- PHP 8+
- MySQL or MariaDB
- Node.js and npm

### 1. Clone the repository

```bash
git clone https://github.com/Saharia120/vivasoft-order-system.git
```

### 2. Configure the backend

Place the project inside the XAMPP `htdocs` directory.

Configure the database connection in:

`backend/config/database.php`

Create a MySQL database named:

`viva_order_system`

Import backend/database/viva_order_system.sql into the viva_order_system database using phpMyAdmin.

### 3. Start XAMPP

Start Apache and MySQL from the XAMPP Control Panel.

### 4. Install frontend dependencies

```bash
cd frontend
npm install
```

### 5. Run the frontend

```bash
npm run dev
```

Open:

`http://localhost:5173`

## API Endpoint

`POST /vivasoft-order-system/backend/api/create-order.php`

The API processes order requests and handles idempotent retries.

## Testing

The project includes backend tests for database connectivity, order creation, and concurrent order requests.

Verified development results include:

- PHP syntax validation passed.
- Frontend production build completed successfully.
- Concurrent requests using the same idempotency key returned the same order.
- Only one database record was created for the tested concurrent requests.
- Reusing an idempotency key with different order data was rejected.

## Project Structure

```text
vivasoft-order-system/
├── backend/
│   ├── api/
│   ├── config/
│   └── tests/
│
├── frontend/
│   ├── public/
│   └── src/
│
├── .gitignore
└── README.md
```

## Author

**Saharia Sarder**

- GitHub: https://github.com/Saharia120
- LinkedIn: https://linkedin.com/in/saharia-sarder/
