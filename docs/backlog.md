# PharmaHub product backlog

> **Status:** Draft for backlog refinement with Sadia (PM). Priorities and points are proposals
> until Sadia signs them off. Record changes from refinement here, not in chat.

- **Priority (MoSCoW):** Must = launch blocker · Should = important, not blocking · Could = nice to have · Won't = not this release
- **Points:** Fibonacci (1, 2, 3, 5, 8, 13). Relative size, not hours.
- **Ticket:** the board issue that delivers the story. One ticket can deliver several stories.
- Every story has at least two Given / When / Then criteria that QA can test.

## Summary

| Epic             | Stories        | Points |
| ---------------- | -------------- | ------ |
| E1 Auth          | US-01 – US-05  | 14     |
| E2 Catalog       | US-06 – US-09  | 13     |
| E3 Inventory     | US-10 – US-13  | 15     |
| E4 Retail orders | US-14 – US-19  | 24     |
| E5 Wholesale     | US-20 – US-24  | 18     |
| E6 Admin         | US-25 – US-26  | 11     |
| **Total**        | **26 stories** | **95** |

Roles used below: **customer** (B2C buyer), **wholesale buyer** (approved business, e.g. a clinic or
pharmacy buying in bulk), **pharmacist** (verifies prescriptions), **admin** (PharmaHub staff).

---

## E1 Auth

### US-01 Register a customer account

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-105

As a customer, I want to register with my email and a password, so that I can place and track orders.

1. **Given** no account exists for `a@example.com`
   **When** I register with that email and a valid password (at least 8 characters, one letter, one number)
   **Then** I get `201 Created` with my user id and role `customer`, and the password is never returned
2. **Given** an account already exists for `a@example.com`
   **When** I register again with `A@Example.com`
   **Then** I get `409 Conflict` and no second account is created (emails are compared case-insensitively)
3. **Given** a password of `short`
   **When** I register
   **Then** I get `400 Bad Request` with a message naming the password rule that failed

### US-02 Log in

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-105

As a registered user, I want to log in with my email and password, so that I can use my account.

1. **Given** a registered user with correct credentials
   **When** they log in
   **Then** they get `200 OK` with a short-lived access token (15 minutes) and a refresh token
2. **Given** a wrong password, or an email that isn't registered
   **When** someone logs in
   **Then** both cases return the same `401 Unauthorized` message, so attackers can't tell which emails exist
3. **Given** 5 failed logins for one email within 15 minutes
   **When** a 6th attempt is made
   **Then** it gets `429 Too Many Requests` even if the password is correct

### US-03 Stay logged in with refresh tokens

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-105

As a logged-in user, I want my session renewed without re-entering my password, so that I'm not logged out every 15 minutes.

1. **Given** a valid, unused refresh token
   **When** I call the refresh endpoint
   **Then** I get a new access token and a new refresh token, and the old refresh token stops working
2. **Given** a refresh token that was already used once
   **When** it is used again
   **Then** I get `401` and every refresh token for that user is revoked (possible token theft)
3. **Given** a refresh token older than 7 days
   **When** I call the refresh endpoint
   **Then** I get `401` and must log in again

### US-04 Log out

**Priority:** Should · **Points:** 2 · **Ticket:** PHARM-105

As a user on a shared computer, I want to log out, so that the next person can't use my account.

1. **Given** I am logged in
   **When** I log out
   **Then** I get `204 No Content` and my refresh token no longer works
2. **Given** I already logged out
   **When** I log out again with the same token
   **Then** I still get `204` (logging out twice is not an error)

### US-05 Reset a forgotten password

**Priority:** Should · **Points:** 3 · **Ticket:** PHARM-117

As a user who forgot my password, I want a reset link by email, so that I can get back into my account.

1. **Given** a registered email
   **When** I request a password reset
   **Then** an email with a single-use link valid for 30 minutes is sent, and the API responds `202 Accepted`
2. **Given** an email that isn't registered
   **When** I request a reset
   **Then** the API still responds `202 Accepted` and no email is sent (no account enumeration)
3. **Given** a reset link that was already used or is older than 30 minutes
   **When** I submit a new password with it
   **Then** I get `400` and the password does not change

---

## E2 Catalog

### US-06 Browse products by category

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-107

As a customer, I want to browse products by category, so that I can find what I need without knowing its name.

1. **Given** the category "Pain relief" has 30 active products
   **When** I list that category with page size 20
   **Then** I get 20 products, the total count of 30, and a way to fetch the next page
2. **Given** a product is marked inactive by an admin
   **When** I browse its category
   **Then** that product does not appear
3. **Given** a category id that doesn't exist
   **When** I list it
   **Then** I get `404 Not Found`

### US-07 Search and filter products

**Priority:** Must · **Points:** 5 · **Ticket:** PHARM-108

As a customer, I want to search by medicine name or generic name and filter the results, so that I can quickly find the right product.

1. **Given** products "Napa 500mg" and "Ace 500mg", both with generic name "Paracetamol"
   **When** I search for `paracetamol`
   **Then** both products are returned (search is case-insensitive and matches brand or generic name)
2. **Given** search results that include prescription-only and over-the-counter products
   **When** I filter by `requiresPrescription=false`
   **Then** only over-the-counter products are returned
3. **Given** a search that matches nothing
   **When** I search for `zzzz`
   **Then** I get `200 OK` with an empty list, not an error

### US-08 View product details

**Priority:** Must · **Points:** 2 · **Ticket:** PHARM-107

As a customer, I want to see a product's full details, so that I can be sure it's the right medicine before buying.

1. **Given** an active product
   **When** I open its detail page
   **Then** I see name, generic name, strength, dosage form, manufacturer, price, whether it needs a prescription, and whether it is in stock
2. **Given** a product whose sellable stock is 0
   **When** I open its detail page
   **Then** it shows "Out of stock" and the API reports it cannot be added to a cart
3. **Given** an inactive product
   **When** a customer requests its details
   **Then** they get `404 Not Found`

### US-09 Manage products and categories

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-107

As an admin, I want to create, edit and deactivate products and categories, so that the catalog stays accurate.

1. **Given** I am an admin
   **When** I create a product with all required fields
   **Then** I get `201 Created` and the product appears in its category
2. **Given** I am a customer, or not logged in
   **When** I try to create or edit a product
   **Then** I get `403 Forbidden` or `401 Unauthorized` and nothing changes
3. **Given** a product that appears in past orders
   **When** an admin deactivates it
   **Then** it disappears from browse and search, but past orders still show its name and price

---

## E3 Inventory

### US-10 Record stock by batch and expiry date

**Priority:** Must · **Points:** 5 · **Ticket:** PHARM-109

As an admin, I want to record incoming stock as batches with a batch number and expiry date, so that we can trace every unit and avoid selling expired medicine.

1. **Given** a product
   **When** I add a batch with batch number, quantity 100, cost price and expiry date
   **Then** the batch is saved and the product's available stock increases by 100
2. **Given** an expiry date in the past
   **When** I add the batch
   **Then** I get `400` and the batch is not saved
3. **Given** a batch number that already exists for the same product
   **When** I add it again
   **Then** I get `409 Conflict`

### US-11 Never sell expired or nearly expired stock

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-109

As a pharmacist, I want orders to use the batch that expires first and skip expired stock, so that customers never receive expired medicine.

1. **Given** two batches of a product expiring in March and June
   **When** an order is placed
   **Then** units are taken from the March batch first (first expiry, first out)
2. **Given** a batch that expires within 30 days
   **When** available stock is calculated
   **Then** that batch is not counted as sellable
3. **Given** all of a product's batches are expired
   **When** a customer views it
   **Then** it shows "Out of stock"

### US-12 Low-stock alert

**Priority:** Should · **Points:** 2 · **Ticket:** PHARM-109

As an admin, I want to see which products are running low, so that I can reorder before they run out.

1. **Given** a product with a reorder level of 20 and 15 sellable units
   **When** I open the low-stock report
   **Then** that product is listed with its current quantity
2. **Given** a product with 50 sellable units and a reorder level of 20
   **When** I open the low-stock report
   **Then** that product is not listed

### US-13 Reserve stock during checkout

**Priority:** Must · **Points:** 5 · **Ticket:** PHARM-111

As a customer, I want the items I'm paying for to be held for me, so that they don't sell out while I pay.

1. **Given** 1 unit in stock and two customers checking out at the same moment
   **When** both submit their order
   **Then** exactly one order succeeds and the other gets `409 Conflict` "Out of stock" (stock never goes negative)
2. **Given** a reservation that isn't paid within 15 minutes
   **When** the timeout passes
   **Then** the reserved units return to available stock
3. **Given** an order that is cancelled before dispatch
   **When** the cancellation completes
   **Then** its units return to the batches they came from

---

## E4 Retail orders

### US-14 Add products to a cart

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-111

As a customer, I want to add products to a cart and change quantities, so that I can buy several items in one order.

1. **Given** an in-stock product
   **When** I add 2 units to my cart
   **Then** the cart shows the product, quantity 2, and the correct line total and cart total
2. **Given** a product with 3 sellable units
   **When** I set its quantity to 5
   **Then** I get `409` with the maximum available quantity, and the cart keeps the previous quantity
3. **Given** a product's price changes while it's in my cart
   **When** I view my cart
   **Then** I see the new price and a notice that it changed

### US-15 Check out and pay

**Priority:** Must · **Points:** 8 · **Ticket:** PHARM-111, PHARM-112

As a customer, I want to enter a delivery address and pay online, so that my order is placed.

1. **Given** a cart with over-the-counter items and a valid delivery address
   **When** I pay successfully in the payment sandbox
   **Then** an order is created with status `paid`, the cart is emptied, and I get the order number
2. **Given** the payment is declined
   **When** checkout finishes
   **Then** no paid order exists, the reserved stock is released, and my cart is unchanged
3. **Given** the payment provider calls our webhook twice for the same payment
   **When** both calls are processed
   **Then** only one order is marked paid (the webhook is idempotent)

### US-16 Upload a prescription for prescription-only items

**Priority:** Must · **Points:** 5 · **Ticket:** PHARM-110

As a customer, I want to upload a photo of my prescription, so that I can order prescription-only medicine legally.

1. **Given** a cart with a prescription-only product
   **When** I try to check out without a prescription
   **Then** checkout is blocked with a message asking for a prescription
2. **Given** a JPG, PNG or PDF under 5 MB
   **When** I upload it
   **Then** it is stored privately and linked to my order, and the order waits at `awaiting_prescription_review`
3. **Given** a file that is over 5 MB or another type (for example `.exe`)
   **When** I upload it
   **Then** I get `400` and nothing is stored

### US-17 Verify prescriptions

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-110

As a pharmacist, I want to review uploaded prescriptions and approve or reject them, so that prescription-only medicine is only sold against a valid prescription.

1. **Given** an order waiting for prescription review
   **When** I approve the prescription
   **Then** the order moves to `ready_for_payment` and the customer is notified
2. **Given** an order waiting for prescription review
   **When** I reject it with a reason
   **Then** the order is cancelled, reserved stock is released, and the customer sees the reason
3. **Given** I am a customer, not a pharmacist
   **When** I try to view another customer's prescription file
   **Then** I get `403 Forbidden`

### US-18 Track my order

**Priority:** Should · **Points:** 3 · **Ticket:** PHARM-113

As a customer, I want to see my order's status and history, so that I know when it will arrive.

1. **Given** I have 3 orders
   **When** I list my orders
   **Then** I see all 3, newest first, each with its current status
2. **Given** an order that belongs to another customer
   **When** I request it by id
   **Then** I get `404 Not Found` (other customers' orders are never revealed)
3. **Given** an admin changes my order from `paid` to `dispatched`
   **When** I view the order
   **Then** I see the new status and the time it changed

### US-19 Cancel an order before dispatch

**Priority:** Could · **Points:** 2 · **Ticket:** PHARM-113

As a customer, I want to cancel an order that hasn't been sent yet, so that I'm not charged for something I no longer need.

1. **Given** my order is `paid` and not yet dispatched
   **When** I cancel it
   **Then** it becomes `cancelled`, a refund is requested, and the stock is released
2. **Given** my order is already `dispatched`
   **When** I try to cancel it
   **Then** I get `409 Conflict` with a message that dispatched orders can't be cancelled

---

## E5 Wholesale

### US-20 Apply for a wholesale account

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-114

As a business buyer (clinic, hospital or pharmacy), I want to apply for a wholesale account with my trade licence, so that I can buy in bulk at trade prices.

1. **Given** I have a customer account
   **When** I submit a wholesale application with business name, trade licence number and a licence document
   **Then** the application is saved as `pending` and I can't see wholesale prices yet
2. **Given** I already have a pending application
   **When** I submit another
   **Then** I get `409 Conflict`
3. **Given** the trade licence field is empty
   **When** I submit the application
   **Then** I get `400` naming the missing field

### US-21 Approve or reject wholesale accounts

**Priority:** Must · **Points:** 2 · **Ticket:** PHARM-114

As an admin, I want to approve or reject wholesale applications, so that only verified businesses get trade prices.

1. **Given** a pending application
   **When** I approve it
   **Then** the user gets the `wholesale_buyer` role and can see wholesale prices on their next request
2. **Given** a pending application
   **When** I reject it with a reason
   **Then** the user keeps the `customer` role and can see the reason
3. **Given** I am not an admin
   **When** I try to approve an application
   **Then** I get `403 Forbidden`

### US-22 See tiered wholesale prices

**Priority:** Must · **Points:** 5 · **Ticket:** PHARM-115

As a wholesale buyer, I want prices that drop as I order more, so that bulk buying is worth it.

1. **Given** a product priced 10.00 for 1–99 units and 8.50 for 100+ units
   **When** a wholesale buyer adds 100 units
   **Then** the line is priced at 8.50 per unit
2. **Given** the same product
   **When** a retail customer views it
   **Then** they see only the retail price, and the wholesale tiers are not in the API response
3. **Given** a wholesale buyer adds 99 units
   **When** the price is calculated
   **Then** the 1–99 tier price of 10.00 applies (tier boundaries are inclusive)

### US-23 Place a bulk order

**Priority:** Must · **Points:** 5 · **Ticket:** PHARM-115

As a wholesale buyer, I want to place large orders with minimum quantities, so that I can restock my business.

1. **Given** a product with a wholesale minimum order quantity of 50
   **When** I try to order 20 units
   **Then** I get `400` stating the minimum quantity
2. **Given** a valid bulk order
   **When** I submit it
   **Then** it is created as a wholesale order with tier prices locked in at order time
3. **Given** a bulk order larger than the available stock
   **When** I submit it
   **Then** I get `409` with the quantity available, and no partial order is created

### US-24 Download an invoice

**Priority:** Could · **Points:** 3 · **Ticket:** PHARM-115

As a wholesale buyer, I want a PDF invoice for each order, so that I can do my accounts.

1. **Given** a paid wholesale order
   **When** I download its invoice
   **Then** I get a PDF with the invoice number, business name, line items, tier prices, tax and total
2. **Given** an order that isn't paid yet
   **When** I request its invoice
   **Then** I get `409 Conflict`

---

## E6 Admin

### US-25 Manage users and roles

**Priority:** Must · **Points:** 3 · **Ticket:** PHARM-116

As an admin, I want to view users and change their roles or disable them, so that I can control who can do what.

1. **Given** I am an admin
   **When** I give a user the `pharmacist` role
   **Then** they can review prescriptions on their next request
2. **Given** a disabled user
   **When** they try to log in or refresh their token
   **Then** they get `401` and their existing sessions stop working
3. **Given** I am the only admin
   **When** I try to remove my own admin role
   **Then** I get `409` (the platform always keeps at least one admin)

### US-26 Manage orders

**Priority:** Must · **Points:** 8 · **Ticket:** PHARM-116

As an admin, I want to see all orders and move them through their statuses, so that orders get packed and delivered.

1. **Given** orders in several statuses
   **When** I filter by `paid`
   **Then** I see only paid orders, newest first, with pagination
2. **Given** an order in `paid`
   **When** I set it to `dispatched` with a courier tracking number
   **Then** the status and tracking number are saved, with who changed it and when
3. **Given** an order in `delivered`
   **When** I try to set it back to `paid`
   **Then** I get `409` (status can only move forward along allowed transitions)

---

## Not this release (Won't have)

- **Sales dashboard with charts** (Could become Should in release 2). Admins can export order lists instead.
- See `docs/scope.md` for everything that is out of scope.

## Changes from refinement

<!-- Record what Sadia changed and why, with the date. -->

| Date | Change | Reason |
| ---- | ------ | ------ |
|      |        |        |
