# PharmaHub scope (release 1)

> **Status:** Draft for sign-off by Sadia (PM). Anything not listed under "In scope" needs a scope
> change agreed with Sadia before work starts.

PharmaHub is an online pharmacy that sells medicines and health products directly to consumers
(B2C) and in bulk to approved businesses such as clinics, hospitals and pharmacies (B2B).
**PharmaHub itself is the only seller.**

## In scope

| Area                    | Included                                                                                                                                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Accounts & auth**     | Customer registration, login, refresh tokens, logout, password reset by email. Roles: customer, wholesale buyer, pharmacist, admin.                                                                      |
| **Catalog**             | Categories, products (brand name, generic name, strength, dosage form, manufacturer, prescription flag), browse, search, filters, pagination.                                                            |
| **Inventory**           | Stock tracked by batch number and expiry date, first-expiry-first-out allocation, near-expiry stock excluded from sale, low-stock report, stock reservation during checkout.                             |
| **Retail (B2C) orders** | Cart, checkout with delivery address, online payment in a provider's sandbox, prescription upload and pharmacist verification for prescription-only items, order tracking, cancellation before dispatch. |
| **Wholesale (B2B)**     | Wholesale account application with trade licence, admin approval, tiered (volume) pricing, minimum order quantities, bulk orders, PDF invoices.                                                          |
| **Admin**               | Product and category management, batch entry, user and role management, order management with status changes.                                                                                            |
| **Notifications**       | Transactional emails: password reset, order placed, prescription approved or rejected, order dispatched.                                                                                                 |
| **Platform**            | REST API (`pharmahub-api`) and a responsive web app (`pharmahub-web`, works on phone browsers), Docker for local and production, CI on every PR, a staging environment.                                  |

## Out of scope

| Item                                                                               | Why it's out                                                                                                                     |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Native mobile app** (iOS / Android)                                              | The responsive web app covers phone users for release 1. The API is designed so a mobile app can be added later without changes. |
| **Shops selling to customers on the platform** (marketplace / third-party sellers) | PharmaHub is the only seller. No seller accounts, seller storefronts, commission or payouts.                                     |
| Doctor consultations / telemedicine, e-prescriptions issued by PharmaHub           | Customers upload prescriptions their own doctor wrote.                                                                           |
| Insurance claims and reimbursements                                                | Customers and businesses pay the full price.                                                                                     |
| Our own delivery fleet and live courier tracking                                   | Orders are handed to a courier. We store the tracking number only.                                                               |
| International shipping, multiple currencies, multiple languages                    | One country, one currency, English UI at launch.                                                                                 |
| Loyalty points, coupons and promotions                                             | Could be added in a later release.                                                                                               |
| Sales analytics dashboard with charts                                              | Admins can list and filter orders instead (see backlog "Won't have").                                                            |
| Real payments in production                                                        | Release 1 uses the payment provider's sandbox until a merchant account is approved.                                              |

## Assumptions

These need confirming with Sadia. If one turns out to be wrong, scope and estimates change.

1. **One country and one currency** at launch (assumed Bangladesh and BDT), with prices stored in the smallest currency unit to avoid rounding errors.
2. **Prescriptions are uploaded as images or PDFs** and checked by a PharmaHub pharmacist. PharmaHub holds the licence needed to sell prescription-only medicine online.
3. **One payment provider** with a sandbox (for example SSLCommerz or Stripe) is enough for release 1.
4. **Wholesale buyers are verified manually** by an admin checking the trade licence. There is no automatic licence lookup.
5. **One warehouse.** Stock is not split across multiple locations.
6. **Email is the only notification channel.** No SMS or push notifications in release 1.
7. Product data (names, generic names, manufacturers) is **entered by admins**. No import from an external drug database.
8. Prescription files and licence documents are **personal data**: stored privately, never public, and only visible to the owner, pharmacists and admins.
9. **The team:** Rakibul (backend), Nadia (senior backend, reviews the API), Sadia (PM). The frontend repo `pharmahub-web` is created in PHARM-118.

## Glossary

- **B2C:** business to consumer. PharmaHub selling to individual customers.
- **B2B:** business to business. PharmaHub selling in bulk to clinics, hospitals and pharmacies.
- **Prescription-only (Rx) medicine:** medicine that can only be sold against a valid prescription.
- **Batch:** a group of units made together, sharing a batch number and an expiry date.
- **FEFO:** first expiry, first out. Always sell the batch that expires soonest.
