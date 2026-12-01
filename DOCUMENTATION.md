# FizzDrop — Comprehensive Project Documentation

> **Note:** The root `README.md` describes an earlier Next.js/Express prototype, whereas the active codebase in this repository is a full-stack **Spring Boot 3.5.16 (Java 25)** + **React 19 / TypeScript / Vite** enterprise beverage e-commerce and multi-echelon B2B distribution platform.

---

## 1. Project Overview

**FizzDrop** is a multi-tier beverage e-commerce, wholesale distribution, and B2B logistics platform built for managing carbonated beverages and official merchandise across a hierarchical supply chain (modeled around Bangladesh's 8 divisions and 64 districts).

It connects:
- **End Consumers** (online storefront & branch-scoped beverage shopping)
- **Retail Outlets** (franchise/branch POS, local shelf inventory, restock requisitions, and delivery confirmation)
- **Pre-Sales Officers (PSRs)** (field reps assigned to sub-routes collecting outlet orders, disclosing trade offers, and logging visits/refunds)
- **Sales Officers (SOs)** (territory managers overseeing PSRs, holding SO inventory, distributing to outlets, and requesting stock from suppliers)
- **Area Sales Managers (ASMs)** & **Regional Sales Managers (RSMs)** (divisional/district sales oversight, PSR allocation approvals, and reporting)
- **Regional Suppliers / Depots** (district-level wholesalers with Commercial Wallets, vehicle delivery fleets, and outlet requisition fulfillment)
- **Delivery Teams** (vehicle dispatch trips, boarding, live GPS ride tracking, spot stock offers, and outlet delivery confirmation)
- **Superadmin** (central warehouse/HQ control, master product & merchandise catalogs, 64-district pricing studio, trade schemes & free stock subsidy ledger, access rights, commercial logs, and live database/SQL administration)

---

## 2. Technology Stack & Architecture

### 2.1 Backend (`backend-spring-boot/`)
- **Framework:** Spring Boot `3.5.16` (Java `25`, Maven wrapper `./mvnw.cmd`)
- **Web & Persistence:** `spring-boot-starter-web`, `spring-boot-starter-data-jpa`, `spring-boot-starter-validation`, HikariCP (`FizzDropHikariPool`, max pool size 35)
- **Multi-Database Support (`DatabaseConfig.java`):**
  - **Primary:** Oracle Database 23ai Free (`jdbc:oracle:thin:@localhost:1521/FREEPDB1`, driver `oracle.jdbc.OracleDriver`)
  - **Fallbacks:** Cloud MySQL (Aiven `mysql://` URI auto-parsing with SSL) / Local MySQL (`mysql-connector-j`) / In-memory H2 (`h2-console` enabled at `/h2-console`)
  - **Oracle Compatibility:** `OracleCompatibleJdbcTemplate.java` adapts SQL/schema operations across Oracle and MySQL dialects.
- **Authentication:** Custom token-based / JWT (`jjwt` `0.11.5`) via `AuthController` (`/api/auth/*`)
- **Payments:** Stripe Java SDK `26.0.0` (`StripePaymentService` + `StripePaymentController`) configured for `bdt` (Bangladeshi Taka, `৳`).

### 2.2 Frontend (`fizzdrop-client/`)
- **Framework:** React `19.3.1`, TypeScript `~6.0.3`, Vite `8.3.4`
- **Routing:** `react-router-dom` `7.18.4`
- **UI & Visualization:** `lucide-react` icons, `leaflet` (`@types/leaflet`) for live delivery fleet GPS maps, role-specific CSS themes (`src/styles/*-theme.css`)
- **Payments:** `@stripe/stripe-js` & `@stripe/react-stripe-js` (`StripePaymentModal.tsx`)
- **Real-Time Sync:** `useNotifications` hook polling `/api/v1/notifications` + browser `BroadcastChannel('fizzdrop_realtime_events')` (`src/utils/broadcast.ts`) with notification chimes (`src/utils/sound.ts`).

---

## 3. Core Concepts Introduced in This Project

### 3.1 Multi-Echelon Supply Chain & Inventory Tiers
Stock flows downward through distinct, tracked inventory pools:
1. **Central Inventory (`CentralInventory`)**: Superadmin/HQ master warehouse stock per product, seeded by category defaults (`getFixedCategoryStock`).
2. **District Inventory (`DistrictInventory`)**: Regional depot stock held by Suppliers per `(districtId, productId)`.
3. **Sales Officer Inventory (`sales_officer_inventory`)**: Stock purchased/allocated to a Sales Officer for direct distribution to outlets (`sales_officer_distributions`).
4. **Shop / Outlet Inventory (`ShopInventory`, composite key `ShopInventoryId`)**: Shelf stock at a specific retail outlet (`branchId` + `productId`), depleted by consumer POS/online sales.

### 3.2 Free Stock & Trade Offer Subsidy Pool (`FreeStock` & `FreeStockTransaction`)
- **Concept:** Promotional "Buy X Cases, Get Y Free" schemes (`TradeOffer`) are **never** deducted from Central Commercial Inventory (`CentralInventory`).
- Instead, Superadmin allocates dedicated **Free Stock** pools (`free_stocks`) per district and product.
- Every promotional grant is recorded in `free_stock_transactions` with an `echelonStage` (e.g., `SUPERADMIN_TO_SUPPLIER`), allowing end-to-end **multi-echelon traceability** (`/api/v1/free-stocks/multi-echelon-trace`) separate from commercial sales.

### 3.3 District-Level Dynamic Pricing (`DistrictProductPricing`)
- All **64 districts across 8 divisions** of Bangladesh (Dhaka, Chittagong, Rajshahi, Khulna, Barisal, Sylhet, Rangpur, Mymensingh) are seeded on startup (`RequisitionProcessingService.initDatabaseData`).
- `DistrictPricingController` ensures each district has isolated pricing rows (`supplierPrice`, etc.) with 60-second in-memory caching and cross-district copy support (`/api/v1/pricing/copy`).

### 3.4 Supplier Commercial Wallet & 5% Wholesale VAT
- Suppliers maintain a **Commercial Wallet** (`SupplierProfile.walletBalance`) used to pre-authorize and settle central stock requisitions.
- All wholesale requisitions and returns automatically calculate **5% wholesale distribution VAT** (`totalAmount * 1.05`).

### 3.5 Sales Hierarchy & Sub-Route Field Operations
- **Division → District → Sub-Route → Outlet** hierarchy:
  - **RSM (`RegionalSalesManager`)**: Oversees a Division and its ASMs.
  - **ASM (`AreaSalesManager`)**: Oversees districts/Sales Officers, reviews PSR allocation requests (`PsrAllocationRequest`), and submits `SalesManagerReport`s.
  - **SO (`SalesOfficer`)**: Manages assigned suppliers, monthly targets (`monthly_target`), SO inventory, and vacant sub-routes.
  - **PSR (`PreSalesOfficer`)**: Assigned to a specific `sub_route` and `assigned_area`, visits outlets, collects `psr_orders`, discloses trade offers to outlets, and logs refunds/visits.

### 3.6 Vehicle Delivery Trips & Spot Stock Offers (`DeliveryController`)
- Suppliers dispatch vehicle trips (`dispatches`) covering sub-routes with lifecycle states: **Board → Start Ride → Stop Ride / Resume Ride → Confirm Outlet Delivery / Outlet Receipt**.
- Vehicles carrying extra stock can make **spot stock offers** (`/api/v1/delivery/dispatches/{id}/offer-stock`) to outlets along the route, which outlets can `accept` or `deny`.

---

## 4. Roles, Portals & Frontend Routes (`App.tsx`)

| Role | Frontend Routes | Key Portal Components |
|---|---|---|
| **Customer** | `/`, `/shop`, `/beverages` | `HomePage`, `ProductListPage`, `Navigation` (branch selector, cart, wishlist) |
| **Superadmin** | `/superadmin`, `/superadmin/*` | `SuperadminDashboard` (16 tabs: Products, Merchandise, Trade Schemes, Free Stocks, Requisitions, Access Rights, Suppliers, Sales Officers, PSRs, Deliveries, Fleet Map, Commercial Logs, Distribution Matrix, DB Explorer, SQL Console, Outlets) |
| **Supplier / Admin** | `/admin`, `/admin/*`, `/supplier`, `/supplier/*` | `AdminDashboard`, `SupplierOutletRequisitions`, `SupplierRequestStock`, `SupplierDeliveryManagement`, `SupplierPriceBoard`, `SupplierOffersView`, `SupplierWalletModal`, `SupplierTransactionsView` |
| **Outlet** | `/outlet`, `/outlet/login`, `/outlet/*` | `OutletAuth`, `OutletDashboard`, `OutletSaleModal`, `OutletRequisitionModal`, `OutletAdjustStockModal`, `OutletOffersView`, `SaleReceiptModal` |
| **Sales Officer (SO)** | `/sales-officer`, `/sales-officer/*` | `SalesOfficerDashboard`, `SalesOfficerPsrFleetSection`, `SalesOfficerSidebarNav` |
| **Pre-Sales Officer (PSR)** | `/psr`, `/psr/*` | `PsrDashboard` |
| **Delivery Team** | `/delivery-team`, `/delivery-team/*` | `DeliveryTeamPortal` |
| **ASM / RSM** | `/asm`, `/rsm`, `/sales-management/asm`, `/sales-management/rsm` | `AsmDashboard`, `RsmDashboard` |

---

## 5. Implementation & Backend API Modules

| Controller | Base Path | Responsibilities |
|---|---|---|
| `AuthController` | `/api/auth` | Unified login (`/login`), role-specific logins (`/sales-officer/login`, `/psr/login`, `/outlet/login`), outlet registration (`/outlet/register`), session check (`/me`) |
| `ProductController` | `/api/products` | Beverage CRUD, filtering by `branchId`, `brand`, `category`, `search`, new arrivals, price updates |
| `MerchandiseProductController` | `/api/merchandise` | Official FizzDrop lifestyle merchandise CRUD |
| `OutletController` | `/api/outlets` | Retail outlet registration, sub-route/PSR assignment, status management |
| `InventoryController` | `/api/inventory` | Central-to-outlet supply, outlet POS sales (`/outlet/{id}/sell`), stock adjustments, outlet requisitions & supplier dispatch, sold-vs-dispatched analytics |
| `RequisitionController` | `/api/v1` | Districts, Supplier profiles, Central Stock Requisitions, Due settlement, Stock Returns, Commercial Wallet & Stripe wallet top-ups |
| `DistrictPricingController` | `/api/v1/pricing`, `/api/pricing` | 64-district pricing matrix, bulk updates, copy pricing across districts, supplier/all price boards |
| `TradeOfferController` | `/api/v1/trade-offers` | District trade schemes CRUD, disclosure to outlets, SO/PSR offer visibility, offer-based ordering |
| `FreeStockController` | `/api/v1/free-stocks` | Free stock subsidy pools, metrics, transaction ledger, multi-echelon trace |
| `SalesOfficerController` | `/api/v1/sales-officers`, `/api/v1/sales-officer` | SO CRUD, SO dashboard, SO-to-outlet distribution, SO stock requests, vacant routes, PSR allocation requests |
| `PsrController` | `/api/v1/psr` | PSR CRUD, SO/Supplier assignment, PSR dashboard, batch/single `psr_orders`, SO-to-supplier escalation, refunds, visit logs |
| `SalesManagementController` | `/api/v1/sales-management` | Divisions summary, RSM & ASM dashboards, ASM report submission, PSR allocation request approval/rejection |
| `DeliveryController` | `/api/v1/delivery` | Delivery teams CRUD, sub-route mapping, vehicle dispatch lifecycle, GPS ride state, outlet delivery/receipt confirmation, spot stock offers |
| `StripePaymentController` | `/api/v1/payments/stripe` | Stripe publishable config, `PaymentIntent` creation, payment confirmation/fulfillment, webhook handler |
| `AccessRightsController` | `/api/v1/access-rights` | Role/status toggles, SO-Supplier & SO-PSR assignments, assignment confirmation, data reset/purge utilities |
| `AdminController` | `/api/admin` | Aggregated platform stats (`/stats`) and commercial logs (`/commercial-logs`) |
| `NotificationController` | `/api/v1/notifications` | Role/user-scoped notification feed, mark read, mark all read, delete |
| `DatabaseController` | `/api/db` | Live DB engine status (`/status`), table list (`/tables`), raw SQL execution (`/query`) |

---

## 6. Transaction & Financial Processes

### 6.1 Supplier Central Stock Requisition Flow (`RequisitionProcessingService`)
1. **Creation (`createRequisition`):**
   - Supplier submits `CreateRequisitionDTO` with items, target district, urgency, and payment method.
   - Generates unique token `REQ-YYYY-XXXX` and invoice `INV-YYYY-XXXX`.
   - Resolves per-district supplier price (`DistrictProductPricing` → fallback to `Product.supplierPrice` / `basePrice`), sums line items, and applies **5% VAT** (`totalWithVat = subtotal * 1.05`).
   - **Wallet Pre-Check & Debit:** Verifies `SupplierProfile.walletBalance >= totalWithVat`. If insufficient, rolls back/deletes the requisition and throws an error. Otherwise, deducts `totalWithVat` from `walletBalance`, sets `paymentStatus = "AUTHORIZED"`, records a `DEBIT` `SupplierTransaction` (`STOCK_PURCHASE`), and notifies `SUPERADMIN`.
2. **Superadmin Review (`processRequisitionAction`):**
   - Superadmin can `APPROVE_FULL`, `APPROVE_PARTIAL` (per-item `approvedQuantity`), or `REJECT`.
   - **Inventory Delta:** For approved quantities, `CentralInventory` is deducted and `DistrictInventory` is incremented.
   - **Free Stock Grant (Optional):** If `freeCases` and `freeProductId` are included on approval, stock is deducted **strictly from `FreeStock`** (never `CentralInventory`), logged in `FreeStockTransaction` (`SUPERADMIN_TO_SUPPLIER`), and added to `DistrictInventory`.
   - **Financial Settlement:**
     - *Exact fulfillment:* `paymentStatus = "PAID_SETTLED"`.
     - *Partial approval / Rejection:* Computes `leftoverRefund` (or full refund on `REJECT`) and sets `PARTIALLY_SETTLED_REFUNDED` / `REFUNDED_FULL`, crediting the supplier's wallet.
     - *Over-approval (approved > requested):* Computes `dueAmount` and sets `ADDITIONAL_PAYMENT_DUE`.
3. **Due Settlement (`settleDuePayment`):**
   - Supplier pays remaining `dueAmount`, updating `paymentStatus = "PAID_SETTLED"`, logging a `DUE_SETTLEMENT` `DEBIT` in `SupplierTransaction`, and notifying both Supplier and Superadmin.

### 6.2 Stock Return & Exchange Flow (`createReturnRequest` → `processReturnDecision`)
1. **Request:** Supplier submits returned vs. kept quantities per item (`REFUND_CASH` or `EXCHANGE_PRODUCT`) with reason category/details; refund value includes **5% VAT**.
2. **Decision (`APPROVE`):**
   - Reduces `DistrictInventory` and restores `CentralInventory` for returned quantities.
   - If `REFUND_CASH`, credits `SupplierProfile.walletBalance` and records a `CREDIT` `SupplierTransaction`.

### 6.3 Stripe Payment Fulfillment Scopes (`StripePaymentService`)
Stripe `PaymentIntent`s are created in `bdt` (amount × 100 subunits) via `/api/v1/payments/stripe/create-payment-intent` and fulfilled either via `/confirm` or `/webhook` (`payment_intent.succeeded`) across **4 scopes**:
1. **`WALLET_TOPUP`**: Credits the Supplier's Commercial Wallet via `requisitionService.topupSupplierWallet` with `payment_method = "STRIPE_CARD"`.
2. **`CONSUMER_ORDER`**: Deducts `ShopInventory` shelf stock at the target `outletId` and inserts a `SL-STRIPE-*` receipt record into `outlet_sales`.
3. **`STOCK_REQUISITION`**: Marks `stock_requisitions` as `PAID` (`balance_due = 0`, `payment_method = 'STRIPE_CARD'`) and records a `COMPLETED` `SupplierTransaction`.
4. **`OUTLET_REQUISITION`**: Marks `outlet_requisitions` as `DISPATCHED` and appends the Stripe intent ID to `admin_supplier_notes`.

### 6.4 Downstream B2B & Retail Transactions
- **Outlet POS Sale (`/api/inventory/outlet/{outletId}/sell`):** Deducts `ShopInventory`, records sale in `outlet_sales`, and generates receipt (`SaleReceiptModal`).
- **SO Distribution (`/api/v1/sales-officer/distribute`):** Transfers stock from `sales_officer_inventory` to outlet, recording `cost_price`, `sale_price`, `total_cost`, `total_revenue`, and `profit_earned` in `sales_officer_distributions`.
- **PSR Order Flow (`/api/v1/psr/orders*`):** PSR creates/batches `psr_orders` → submits to SO → SO escalates to Supplier (`so-request-supplier`) → Supplier dispatches (`supplier-dispatch`).
- **Delivery Confirmation (`/api/v1/delivery/confirm-outlet-receipt`):** Confirms physical delivery to the outlet and updates outlet inventory/requisition state.

---

## 7. Running the Project Locally

### Prerequisites
- **Java 25+** & Maven (or `backend-spring-boot/mvnw.cmd`)
- **Oracle Database 23ai Free** (or MySQL / H2 fallback)
- **Node.js & npm**

### Helper Scripts
Root scripts are provided:
- `run-backend.ps1` / `run-backend.cmd` — starts the Spring Boot API on port `8080`.
- `run-frontend.ps1` — starts the Vite dev server on `http://localhost:5173`.

### Default Seeded Credentials (`DataInitializer` & `AuthController`)
- **Superadmin:** `superadmin@fizzdrop.com` (passwords: `admin123`, `Password123!`, or `superadmin123`)
- **Central Supplier:** `central.supplier@fizzdrop.com` / `supplier@fizzdrop.com` (passwords: `Password123!`, `supplier123`, `admin123`)
- **Sales Officer / PSR / Outlet:** Stored in `sales_officers`, `pre_sales_officers`, and `outlets` tables (default dev passwords include `Officer123!`, `Psr123!`, `Password123!`).
