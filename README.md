# SmartStock — Inventory & Billing Management System

## A. Project Title and Description

**SmartStock – Inventory & Billing Management System** is a full-stack business operations platform designed for small and medium-sized retail and distribution enterprises. Built on Express.js, MongoDB/Mongoose, React, Tailwind CSS, and Chart.js, SmartStock unifies catalog management, real-time stock tracking, supplier procurement, GST-compliant point-of-sale billing, printable tax invoicing, and financial analytics under strict server-enforced Role-Based Access Control (RBAC).

---

## B. Problem Statement

Small and medium-sized businesses often rely on fragmented spreadsheets, manual paper bills, and disconnected accounting tools to manage daily operations. This creates several recurring operational bottlenecks:

1. **Inventory Drift & Overselling**: Manual stock updates lead to inaccurate counts, stockouts on fast-moving SKUs, and accidental billing of unavailable stock.
2. **Error-Prone GST Billing**: Calculating item-wise tax rates (0%, 5%, 12%, 18%, 28% GST) manually during checkout slows down counter operations and produces inconsistent invoices.
3. **Lack of Role Accountability**: Shared logins or frontend-only restrictions expose sensitive financial reports, supplier margins, and user management controls to unauthorized staff.
4. **Delayed Financial Visibility**: Without automated stock ledger history and purchase-vs-sales aggregation, business owners struggle to estimate gross profit margins or identify reorder thresholds in time.

---

## C. Proposed Solution

SmartStock solves these operational challenges through a centralized, database-backed web application featuring:

- **Atomic Inventory Synchronization**: Sales deduct inventory using conditional MongoDB `$gte` atomic updates with automatic multi-item rollback and idempotency keys (`clientRequestId`) to prevent duplicate stock deductions or negative stock states. Purchases and manual adjustments record immutable entries in the `StockTransaction` audit ledger.
- **Integrated GST Point-of-Sale & Invoicing**: Cashiers add multiple items via SKU/barcode search, apply optional discounts, choose Cash or UPI payment, and generate unique GST tax invoices with automatic CGST/SGST breakdowns and print/CSV export support.
- **Four-Tier Backend RBAC**: Express middleware verifies signed JWT Bearer tokens and enforces role authorization (`admin`, `manager`, `staff`, `customer`) at every API endpoint and data query scope.
- **Interactive Business Analytics**: Chart.js visualizations present 14-day/30-day revenue trajectories, monthly sales vs. purchases comparisons, payment method splits, best-selling products, and low-stock reorder reports.

---

## D. Features and Functionalities

### Role-Based Capabilities
- **Admin**: Full dashboard access, User Management (create/edit/deactivate/delete users across all roles), Product/Category/Supplier/Customer CRUD, Inventory adjustments & ledger, Purchases, POS Billing, Sales & Invoices, and Financial Analytics.
- **Manager**: Product/Category/Supplier/Customer CRUD, Inventory & low-stock alerts, Stock adjustments & ledger, Purchase Orders, POS Billing, Sales & Invoices, and Financial Analytics.
- **Staff**: View active product catalog, manage/create customers, process POS bills (Cash/UPI with GST), and view/print invoices for their own processed sales.
- **Customer**: Self-registration or Admin-created account, personal profile management, personal purchase history, and printable/downloadable GST invoices.

### Core Modules
1. **Authentication & First-Run Setup** (`bcryptjs` password hashing, JWT Bearer tokens, profile & password updates)
2. **Role-Tailored Executive Dashboard** (KPI summaries, Chart.js trends, low-stock alerts, recent orders)
3. **POS Billing & Automatic GST Calculation** (multi-item cart, stock cap validation, Cash/UPI, idempotent checkout)
4. **Printable Tax Invoice Generator** (CGST/SGST breakdown, immutable business & customer snapshots, CSV download)
5. **Product, Category, Supplier & Customer CRUD** (pagination, search, filtering, reference integrity)
6. **Inventory & Stock Ledger** (cost/retail valuation, low-stock thresholds, manual restock/deduction audit trail)
7. **Purchase Management** (multi-item supplier purchase orders with automatic stock replenishment)
8. **Reports & Analytics** (daily/monthly sales, revenue, purchases, profit margin estimates, best-sellers, CSV export)
9. **User Management** (Admin CRUD with self-lockout protection)

---

## E. Database Models (MongoDB / Mongoose)

- `User`: Account credentials (`bcryptjs` hashed password), role (`admin | manager | staff | customer`), contact metadata, active status.
- `Category`: Product category name, description, active state.
- `Supplier`: Vendor name, contact person, phone, email, GSTIN, address, notes.
- `Customer`: Client name, phone, email, address, optional GSTIN, optional `userId` link to `User`.
- `Product`: Name, unique uppercase `sku`, optional `barcode`, `category` ref, `supplier` ref, `purchasePrice`, `sellingPrice`, `gstPercentage`, `quantity`, `minStockLevel`, `unit`.
- `Purchase`: Unique `purchaseNumber`, `supplier` ref, itemized unit costs & GST, totals, `purchasedBy` ref.
- `Sale`: Unique `invoiceNumber`, optional `customer` ref, itemized prices & `purchasePriceAtSale` for profit estimation, GST totals, `paymentMethod` (`cash | upi`), `soldBy` ref, `clientRequestId` idempotency key.
- `Invoice`: Unique `invoiceNumber`, `sale` ref, immutable `customerSnapshot` and `businessSnapshot`, itemized tax breakdown, payment status.
- `StockTransaction`: Audit ledger linking `product` ref, movement `type` (`purchase | sale | adjustment_in | adjustment_out | initial`), `quantityChange`, `previousStock`, `newStock`, `referenceNumber`, `reason`, `performedBy` ref.

---

## F. API Documentation (Organized by User Role)

All protected endpoints require the HTTP header:
```http
Authorization: Bearer <jwt_token>
```

---

### 1. Authentication APIs

#### 1.1 Check Workspace Initialization Status
- **Method**: `GET`
- **Endpoint**: `/api/auth/status`
- **Purpose**: Checks whether an initial Administrator account exists and retrieves the configured store name.
- **Authentication**: Public (None)
- **Required Role**: None
- **Request Parameters/Body**: None
- **Example JSON Request**: N/A
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "initialized": true,
  "businessName": "SmartStock Retail Enterprise"
}
```
- **Possible Error Responses**:
  - `500 Internal Server Error`: Unexpected server error.

#### 1.2 Initial Workspace Setup (First-Run Admin Claim)
- **Method**: `POST`
- **Endpoint**: `/api/auth/setup`
- **Purpose**: Creates the first Administrator account and optionally seeds initial demonstration catalog/transactions. Automatically locks once an Admin exists.
- **Authentication**: Public (One-time bootstrap)
- **Required Role**: None
- **Request Body**: `name`, `email`, `password` (min 6 chars), `phone` (optional), `businessName` (optional), `seedDemoData` (boolean, default `true`).
- **Example JSON Request**:
```json
{
  "name": "Aarav Sharma",
  "email": "admin@smartstock.in",
  "password": "StrongPassword123",
  "phone": "+91 98450 12345",
  "businessName": "SmartStock Retail Enterprise",
  "seedDemoData": true
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "_id": "6748a1...",
    "name": "Aarav Sharma",
    "email": "admin@smartstock.in",
    "role": "admin",
    "phone": "+91 98450 12345",
    "address": "",
    "isActive": true
  }
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Missing or invalid name, email, or password under 6 characters.
  - `409 Conflict`: Workspace is already initialized.

#### 1.3 Customer Self-Registration
- **Method**: `POST`
- **Endpoint**: `/api/auth/register`
- **Purpose**: Registers a new `customer` account and creates/links a corresponding `Customer` profile.
- **Authentication**: Public
- **Required Role**: None
- **Request Body**: `name`, `email`, `password` (min 6 chars), `phone`, `address` (optional).
- **Example JSON Request**:
```json
{
  "name": "Rohan Mehta",
  "email": "rohan@example.com",
  "password": "CustomerPass99",
  "phone": "+91 97400 11223",
  "address": "45 Koramangala, Bengaluru"
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "_id": "6748b2...",
    "name": "Rohan Mehta",
    "email": "rohan@example.com",
    "role": "customer",
    "phone": "+91 97400 11223",
    "address": "45 Koramangala, Bengaluru",
    "isActive": true
  }
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Validation failure.
  - `409 Conflict`: Account with this email already exists.

#### 1.4 Sign In
- **Method**: `POST`
- **Endpoint**: `/api/auth/login`
- **Purpose**: Authenticates any active user (`admin`, `manager`, `staff`, `customer`) and returns a signed JWT.
- **Authentication**: Public
- **Required Role**: None
- **Request Body**: `email`, `password`.
- **Example JSON Request**:
```json
{
  "email": "admin@smartstock.in",
  "password": "StrongPassword123"
}
```
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "_id": "6748a1...",
    "name": "Aarav Sharma",
    "email": "admin@smartstock.in",
    "role": "admin",
    "isActive": true
  }
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Missing email or password.
  - `401 Unauthorized`: Invalid email or password.
  - `403 Forbidden`: Account is deactivated.

#### 1.5 Get Current Profile / Update Profile / Change Password
- **Method**: `GET` `/api/auth/profile` | `PUT` `/api/auth/profile` | `PUT` `/api/auth/password`
- **Purpose**: Retrieve or update authenticated user details and password.
- **Authentication**: Required (JWT Bearer)
- **Required Role**: `admin`, `manager`, `staff`, `customer`
- **Example JSON Request (`PUT /api/auth/profile`)**:
```json
{
  "name": "Aarav Sharma",
  "phone": "+91 98450 99999",
  "address": "Indiranagar, Bengaluru"
}
```
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "user": {
    "_id": "6748a1...",
    "name": "Aarav Sharma",
    "email": "admin@smartstock.in",
    "role": "admin",
    "phone": "+91 98450 99999",
    "address": "Indiranagar, Bengaluru",
    "isActive": true
  }
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Incorrect current password or new password under 6 characters.
  - `401 Unauthorized`: Missing or expired JWT token.

---

### 2. Admin APIs

#### 2.1 List All Users
- **Method**: `GET`
- **Endpoint**: `/api/users`
- **Purpose**: Lists user accounts with pagination, text search, and role filter.
- **Authentication**: Required
- **Required Role**: `admin`
- **Query Parameters**: `page`, `limit`, `search`, `role` (`admin|manager|staff|customer`)
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "_id": "6748c3...",
      "name": "Priya Menon",
      "email": "priya.manager@smartstock.in",
      "role": "manager",
      "phone": "+91 98100 22334",
      "isActive": true
    }
  ],
  "pagination": { "page": 1, "limit": 15, "total": 1, "pages": 1 }
}
```
- **Possible Error Responses**: `401 Unauthorized`, `403 Forbidden` (non-admin role).

#### 2.2 Create User
- **Method**: `POST`
- **Endpoint**: `/api/users`
- **Purpose**: Creates a new Admin, Manager, Staff, or Customer account.
- **Authentication**: Required
- **Required Role**: `admin`
- **Example JSON Request**:
```json
{
  "name": "Karthik Rao",
  "email": "karthik.staff@smartstock.in",
  "password": "StaffPassword123",
  "role": "staff",
  "phone": "+91 98451 00112",
  "address": "Bengaluru"
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "data": {
    "_id": "6748d4...",
    "name": "Karthik Rao",
    "email": "karthik.staff@smartstock.in",
    "role": "staff",
    "isActive": true
  }
}
```
- **Possible Error Responses**: `400 Bad Request`, `403 Forbidden`, `409 Conflict` (duplicate email).

#### 2.3 Update User
- **Method**: `PUT`
- **Endpoint**: `/api/users/:id`
- **Purpose**: Updates user profile, role, active status, or resets password. Prevents self-demotion/self-deactivation.
- **Authentication**: Required
- **Required Role**: `admin`
- **Example JSON Request**:
```json
{
  "name": "Karthik Rao",
  "role": "manager",
  "phone": "+91 98451 00112",
  "isActive": true
}
```
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "data": { "_id": "6748d4...", "name": "Karthik Rao", "role": "manager", "isActive": true }
}
```
- **Possible Error Responses**: `400 Bad Request`, `403 Forbidden`, `404 Not Found`.

#### 2.4 Delete User
- **Method**: `DELETE`
- **Endpoint**: `/api/users/:id`
- **Purpose**: Deletes a user account (prevents self-deletion).
- **Authentication**: Required
- **Required Role**: `admin`
- **Expected JSON Response (`200 OK`)**:
```json
{ "success": true, "message": "User deleted successfully." }
```
- **Possible Error Responses**: `400 Bad Request` (attempting self-deletion), `403 Forbidden`, `404 Not Found`.

---

### 3. Manager & Admin Operations APIs

*(Note: All endpoints in this section authorize both `admin` and `manager` roles on the backend.)*

#### 3.1 Categories CRUD
- **Methods & Endpoints**:
  - `GET /api/categories` (`admin`, `manager`, `staff`) — List categories with product counts.
  - `POST /api/categories` (`admin`, `manager`) — Create category.
  - `PUT /api/categories/:id` (`admin`, `manager`) — Update category.
  - `DELETE /api/categories/:id` (`admin`, `manager`) — Delete category (blocked if products are linked).
- **Example JSON Request (`POST /api/categories`)**:
```json
{ "name": "Audio & Conferencing", "description": "Headsets, webcams, and speakerphones" }
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "data": { "_id": "6748e1...", "name": "Audio & Conferencing", "description": "Headsets, webcams, and speakerphones", "isActive": true }
}
```
- **Possible Error Responses**: `400 Bad Request` (linked products on delete), `403 Forbidden`, `404 Not Found`, `409 Conflict` (duplicate name).

#### 3.2 Suppliers CRUD
- **Methods & Endpoints**:
  - `GET /api/suppliers` (`admin`, `manager`) — Paginated & searchable supplier list.
  - `POST /api/suppliers` (`admin`, `manager`) — Create supplier.
  - `PUT /api/suppliers/:id` (`admin`, `manager`) — Update supplier.
  - `DELETE /api/suppliers/:id` (`admin`, `manager`) — Delete supplier (blocked if linked to products).
- **Example JSON Request (`POST /api/suppliers`)**:
```json
{
  "name": "Horizon Electronics",
  "contactPerson": "Meera Iyer",
  "phone": "+91 98452 33445",
  "email": "orders@horizonelec.in",
  "gstin": "29AABCH1234F1Z5",
  "address": "Bengaluru"
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "data": { "_id": "6748f2...", "name": "Horizon Electronics", "phone": "+91 98452 33445" }
}
```
- **Possible Error Responses**: `400 Bad Request`, `403 Forbidden`, `404 Not Found`.

#### 3.3 Products Write Operations
- **Methods & Endpoints**:
  - `POST /api/products` (`admin`, `manager`) — Create product & log initial `StockTransaction`.
  - `PUT /api/products/:id` (`admin`, `manager`) — Update product details, pricing, GST, or reorder threshold.
  - `DELETE /api/products/:id` (`admin`, `manager`) — Delete product.
- **Example JSON Request (`POST /api/products`)**:
```json
{
  "name": "Logitech C920 HD Pro Webcam",
  "sku": "CAM-LOG-C920",
  "barcode": "890100100501",
  "category": "6748e1...",
  "supplier": "6748f2...",
  "purchasePrice": 5200,
  "sellingPrice": 6990,
  "gstPercentage": 18,
  "quantity": 15,
  "minStockLevel": 5,
  "unit": "pcs"
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "data": { "_id": "674901...", "name": "Logitech C920 HD Pro Webcam", "sku": "CAM-LOG-C920", "quantity": 15 }
}
```
- **Possible Error Responses**: `400 Bad Request`, `403 Forbidden`, `404 Not Found`, `409 Conflict` (duplicate SKU).

#### 3.4 Inventory Overview, Manual Adjustments & Stock Ledger
- **Methods & Endpoints**:
  - `GET /api/inventory/overview` (`admin`, `manager`) — Stock valuation summary, low-stock products, and full product levels.
  - `GET /api/inventory/transactions` (`admin`, `manager`) — Paginated stock movement audit trail (`purchase`, `sale`, `adjustment_in`, `adjustment_out`, `initial`).
  - `POST /api/inventory/adjust` (`admin`, `manager`) — Atomically add or deduct stock with mandatory reason.
- **Example JSON Request (`POST /api/inventory/adjust`)**:
```json
{
  "productId": "674901...",
  "direction": "out",
  "quantity": 2,
  "reason": "Damaged during warehouse inspection"
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "data": {
    "product": { "_id": "674901...", "quantity": 13 },
    "transaction": { "type": "adjustment_out", "quantityChange": -2, "previousStock": 15, "newStock": 13 }
  }
}
```
- **Possible Error Responses**: `400 Bad Request` (insufficient stock for `out` adjustment), `403 Forbidden`, `404 Not Found`.

#### 3.5 Purchases Management
- **Methods & Endpoints**:
  - `GET /api/purchases` (`admin`, `manager`) — List supplier purchase orders with pagination and search.
  - `POST /api/purchases` (`admin`, `manager`) — Record supplier purchase order, automatically increment product stock, and log `StockTransaction` entries.
- **Example JSON Request (`POST /api/purchases`)**:
```json
{
  "supplier": "6748f2...",
  "notes": "Q4 replenishment",
  "items": [
    { "product": "674901...", "quantity": 10, "unitCost": 5100 }
  ]
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "data": {
    "_id": "674911...",
    "purchaseNumber": "PO-2026-A1B2C3",
    "subtotal": 51000,
    "gstTotal": 9180,
    "totalAmount": 60180,
    "status": "received"
  }
}
```
- **Possible Error Responses**: `400 Bad Request`, `403 Forbidden`, `404 Not Found`.

#### 3.6 Financial & Sales Analytics Reports
- **Method**: `GET`
- **Endpoint**: `/api/reports/analytics`
- **Purpose**: Returns daily sales, monthly sales, total revenue, total purchases, estimated gross profit, 30-day & 6-month series, best-selling products, low-stock reorder list, and Cash/UPI split.
- **Authentication**: Required
- **Required Role**: `admin`, `manager`
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "summary": {
    "dailySales": 12450,
    "dailyOrders": 2,
    "monthlySales": 148900,
    "monthlyOrders": 14,
    "totalRevenue": 148900,
    "totalGstCollected": 22713.56,
    "totalPurchases": 195400,
    "estimatedProfit": 31200,
    "profitMarginPercent": 24.7
  },
  "bestSellingProducts": [],
  "lowStockProducts": []
}
```
- **Possible Error Responses**: `401 Unauthorized`, `403 Forbidden`.

---

### 4. Staff, Manager & Admin POS APIs

#### 4.1 List Available Products
- **Method**: `GET`
- **Endpoint**: `/api/products`
- **Purpose**: Searches and filters products by name, SKU, barcode, category, and stock status (`all|in|low|out`).
- **Authentication**: Required
- **Required Role**: `admin`, `manager`, `staff`
- **Query Parameters**: `search`, `category`, `stockStatus`, `page`, `limit`
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    { "_id": "674901...", "name": "Logitech C920 HD Pro Webcam", "sku": "CAM-LOG-C920", "sellingPrice": 6990, "gstPercentage": 18, "quantity": 13 }
  ],
  "pagination": { "page": 1, "limit": 15, "total": 1, "pages": 1 }
}
```

#### 4.2 List / Create Customers
- **Methods & Endpoints**:
  - `GET /api/customers` (`admin`, `manager`, `staff`) — Searchable customer list.
  - `POST /api/customers` (`admin`, `manager`, `staff`) — Create customer for billing.
  - `PUT /api/customers/:id` & `DELETE /api/customers/:id` (`admin`, `manager` only).
- **Example JSON Request (`POST /api/customers`)**:
```json
{
  "name": "Apex Studio",
  "phone": "+91 99001 44320",
  "email": "accounts@apexstudio.in",
  "gstin": "29AABCA1122K1Z1",
  "address": "Indiranagar, Bengaluru"
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{ "success": true, "data": { "_id": "674922...", "name": "Apex Studio", "phone": "+91 99001 44320" } }
```

#### 4.3 Create POS Sale & Generate GST Invoice
- **Method**: `POST`
- **Endpoint**: `/api/sales`
- **Purpose**: Validates cart items, atomically deducts inventory with rollback protection, computes subtotal and GST server-side, generates a unique `invoiceNumber`, creates `Sale`, `Invoice`, and `StockTransaction` records.
- **Authentication**: Required
- **Required Role**: `admin`, `manager`, `staff`
- **Example JSON Request**:
```json
{
  "customerId": "674922...",
  "items": [
    { "product": "674901...", "quantity": 2 }
  ],
  "discount": 0,
  "paymentMethod": "upi",
  "paymentReference": "UPI-4095819204",
  "clientRequestId": "pos-1764342000-x81a"
}
```
- **Expected JSON Response (`201 Created`)**:
```json
{
  "success": true,
  "data": {
    "sale": { "_id": "674931...", "invoiceNumber": "INV-2026-F1E2D3", "subtotal": 13980, "gstTotal": 2516.4, "totalAmount": 16496.4 },
    "invoice": { "_id": "674932...", "invoiceNumber": "INV-2026-F1E2D3", "paymentStatus": "paid" }
  }
}
```
- **Possible Error Responses**:
  - `400 Bad Request`: Empty cart, invalid payment method, or insufficient stock (returns exact available stock and rolls back partial deductions).
  - `403 Forbidden`: Customer role attempting to create a sale.
  - `404 Not Found`: Product or customer ID does not exist.

#### 4.4 View Sales History (Role-Scoped)
- **Method**: `GET` `/api/sales` | `GET` `/api/sales/:id`
- **Purpose**: Retrieves sales records. `admin` and `manager` see all sales; `staff` see only sales they processed (`soldBy`); `customer` see only their own purchases.
- **Authentication**: Required
- **Required Role**: `admin`, `manager`, `staff`, `customer`

---

### 5. Customer & Shared Invoice / Dashboard APIs

#### 5.1 View Role-Tailored Dashboard
- **Method**: `GET`
- **Endpoint**: `/api/reports/dashboard`
- **Purpose**: Returns metrics tailored to the caller's role (`admin`/`manager` full KPIs + charts, `staff` personal sales + low stock alerts, `customer` personal order count, total spent, and recent invoices).
- **Authentication**: Required
- **Required Role**: `admin`, `manager`, `staff`, `customer`

#### 5.2 List Invoices (Role-Scoped)
- **Method**: `GET`
- **Endpoint**: `/api/invoices`
- **Purpose**: Lists GST invoices. Customers receive only invoices linked to their customer profile; Staff receive invoices they issued; Admin/Manager receive all invoices.
- **Authentication**: Required
- **Required Role**: `admin`, `manager`, `staff`, `customer`
- **Query Parameters**: `search`, `page`, `limit`
- **Expected JSON Response (`200 OK`)**:
```json
{
  "success": true,
  "data": [
    {
      "_id": "674932...",
      "invoiceNumber": "INV-2026-F1E2D3",
      "subtotal": 13980,
      "gstTotal": 2516.4,
      "totalAmount": 16496.4,
      "paymentMethod": "upi",
      "paymentStatus": "paid"
    }
  ],
  "pagination": { "page": 1, "limit": 15, "total": 1, "pages": 1 }
}
```

#### 5.3 Get Single Invoice
- **Method**: `GET`
- **Endpoint**: `/api/invoices/:id`
- **Purpose**: Retrieves full invoice data including `businessSnapshot`, `customerSnapshot`, and itemized GST breakdown for printing/downloading.
- **Authentication**: Required
- **Required Role**: `admin`, `manager`, `staff` (own issued invoices), `customer` (own purchase invoices)
- **Possible Error Responses**: `403 Forbidden` (attempting to access another customer's or staff member's invoice), `404 Not Found`.

---

## G. Environment Variables

Configure optional environment variables in `.env` (see `.env.example`):

- `MONGODB_URI`: MongoDB connection string (when omitted, SmartStock automatically launches an in-process MongoDB instance via `mongodb-memory-server`).
- `JWT_SECRET`: Secret key used to sign JWT tokens (falls back to a cryptographically secure random secret in memory when omitted).
- `PORT`: Server port (defaults to `3000`).

---

## H. Running Locally

```bash
npm install
npm run dev
```

For production builds:

```bash
npm run build
npm start
```
