# Vivasoft Order System

A simple full-stack e-commerce order placement system built with React, PHP, and MySQL. This project focuses on preventing duplicate orders caused by rapid clicks, slow network connections, request retries, and page refreshes.

## Demo Video

Watch the project demonstration:

[Watch Vivasoft Order System Demo](https://drive.google.com/file/d/1rvfVTmy_JQ4X_PyJw8Qu-SiTyi70_i1b/view?usp=sharing)

## Features

- Product display and order placement.
- Customer information and delivery form.
- Order calculation with product price and shipping fee.
- Cash on Delivery payment option.
- Duplicate order prevention using idempotency keys.
- Frontend protection against rapid repeated clicks.
- Pending order recovery after page refresh.
- Backend request validation.
- Database transaction handling.
- Order information stored in MySQL.

## Technology Stack

**Frontend**
- React.js
- JavaScript
- HTML5
- CSS3
- Vite

**Backend**
- PHP
- MySQL / MariaDB
- PDO
- REST API

**Development Tools**
- Visual Studio Code
- XAMPP
- phpMyAdmin
- Git and GitHub

## How Duplicate Orders Are Prevented

This project uses multiple layers of protection:

1. **Frontend Click Protection:** Prevents users from submitting the same order repeatedly by clicking the order button rapidly.
2. **Idempotency Key:** Each order attempt receives a unique UUID-based idempotency key.
3. **Session Storage:** Stores pending order information so the same attempt can be recovered after a page refresh.
4. **Backend Validation:** Validates incoming requests before processing an order.
5. **Request Hash:** Checks whether the same idempotency key is being reused with different order information.
6. **Database Unique Constraint:** Ensures that an idempotency key cannot create multiple order records.
7. **Database Transaction:** Helps maintain data consistency during order creation.

## Installation and Setup

### Requirements

- XAMPP
- PHP
- MySQL or MariaDB
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Saharia120/vivasoft-order-system.git
```

### 2. Move the Project into XAMPP

Place the project folder inside:

```text
/Applications/XAMPP/xamppfiles/htdocs/
```

### 3. Start XAMPP

Start Apache and MySQL from the XAMPP Control Panel.

### 4. Create the Database

Open phpMyAdmin:

```text
http://localhost/phpmyadmin/
```

Create a database named:

```text
viva_order_system
```

Import the SQL schema file:

```text
backend/database/viva_order_system.sql
```

### 5. Configure the Database

Open:

```text
backend/config/database.php
```

Update the database host, name, username, and password if your local environment uses different settings.

### 6. Install Frontend Dependencies

Open a terminal and navigate to the frontend folder:

```bash
cd frontend
npm install
```

### 7. Run the Frontend

```bash
npm run dev
```

Open the application:

```text
http://localhost:5173/
```

The PHP backend API is available at:

```text
http://localhost/vivasoft-order-system/backend/api/create-order.php
```

## Testing

The project was tested for:

- Simultaneous requests using the same idempotency key and payload.
- Repeated requests returning the existing order instead of creating another one.
- Reusing the same key with a different payload.
- Frontend rapid double-click protection.
- Database record verification.
- PHP syntax validation.
- Frontend production build.

The concurrent request test returned HTTP 201 for the initial order and HTTP 200 for the repeated request, with the same order ID. Only one database record was created.

## Project Structure

```text
vivasoft-order-system/
│
├── backend/
│   ├── api/
│   │   └── create-order.php
│   │
│   ├── config/
│   │   └── database.php
│   │
│   ├── database/
│   │   └── viva_order_system.sql
│   │
│   └── tests/
│
├── frontend/
│   └── src/
│       ├── App.jsx
│       ├── App.css
│       └── index.css
│
├── .gitignore
└── README.md
```

## Author

**Saharia Sarder**

- GitHub: [Saharia120](https://github.com/Saharia120)
- LinkedIn: [Saharia Sarder](https://www.linkedin.com/in/saharia-sarder/)

---

This project was developed as part of a full-stack development challenge, with a focus on reliable order processing and duplicate order prevention.