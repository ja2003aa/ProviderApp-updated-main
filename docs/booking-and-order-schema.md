# Booking & order schema (Firestore)

> **Canonical schema (customer app):** `../my-app/docs/schemas/orders-and-bookings.md`  
> This file documents **TypeScript types** as used in the provider app. Production data may include legacy fields.

This document reflects the **TypeScript interfaces** used in the provider app (`lib/calendar/firebase.ts`, `lib/sales/firebase.ts`, `types/calendar.ts`, `lib/sales/types.ts`). Legacy and optional fields are common in production data.

---

## Collections

| Collection   | Document ID | Purpose |
|-------------|-------------|---------|
| `bookings`  | Auto or assigned | One appointment / service slot (calendar). |
| `orders`    | Auto or assigned | Commercial order: lines, totals, payment, pricing rollup. |

**Relationship**

- A **booking** usually references an **order** via `orderId` (Firestore id of `orders/{id}`).
- An **order** can reference one or more bookings via `bookingId`, `bookingIds[]`, and per-line `items[].bookingId`.

---

## `bookings/{bookingId}` — `BookingDocument`

Calendar-facing document. Times are stored as strings with the **local** calendar `date`.

### Core

| Field | Type | Notes |
|-------|------|--------|
| `id` | `string` | Document id (in-memory; Firestore adds it when reading). |
| `date` | `string` | `YYYY-MM-DD` (e.g. `"2026-04-13"`). |
| `time` | `string` | Start time, e.g. `"10:00 AM"`. |
| `endTime` | `string` | End time. |
| `duration` | `string` | Minutes as string, e.g. `"60"`. |
| `createdAt` | `Timestamp` | |
| `updatedAt` | `Timestamp` | |

### Who & what

| Field | Type | Notes |
|-------|------|--------|
| `userId` | `string` | Client user id. |
| `stylistId` | `string` | **Preferred** — stylist / provider account (camelCase). |
| `stylistID` | `string` | Legacy PascalCase; may be missing. |
| `providerId` | `string` | Salon / team id. |
| `providerName` | `string` | |
| `teamMemberId` | `string` | Column assignment on calendar (team member). |
| `serviceID` | `string` | |
| `serviceName` | `string` | Legacy display name. |
| `serviceNameSnapshot` | `string` | **Preferred** snapshot for display. |
| `quantity` | `number` | |
| `specs` | `any` | |
| `specExtraFeeTotal` | `number` | |

### Order link

| Field | Type | Notes |
|-------|------|--------|
| `orderId` | `string` | Firestore id of linked `orders` document. |

### Location & service type

| Field | Type | Notes |
|-------|------|--------|
| `serviceType` | `'home' \| 'location' \| 'both' \| null` | |
| `address` | `string \| null` | Home service. |
| `district` | `string \| null` | |

### Money & range pricing (booking-level)

| Field | Type | Notes |
|-------|------|--------|
| `basePrice` | `number` | |
| `baseTotal` | `number` | |
| `priceTypeSnapshot` | `'fixed' \| 'range' \| string` | |
| `baseUnitPriceSnapshot` | `number` | |
| `finalPrice` | `number \| null` | Agreed/final amount when set. |
| `finalPriceStatus` | `string \| null` | Workflow state (see app constants). |
| `finalPriceUpdatedAt` | `Timestamp \| null` | |
| `finalPriceUpdatedBy` | `string \| null` | |

### Status & rescheduling

| Field | Type | Notes |
|-------|------|--------|
| `bookingStatus` | `BookingStatus` | See enum below. |
| `RescheduleCount` | `number` | |
| `LastRescheduledAt` | `Timestamp \| null` | |

### `BookingStatus` (app enum)

```
'confirmed' | 'in_progress' | 'completed' | 'no_show'
| 'cancelled_by_user' | 'cancelled_by_provider'
```

---

## `orders/{orderId}` — `OrderDocument`

Checkout / billing document. Totals may be duplicated under several field names for legacy clients.

### Identity & client

| Field | Type | Notes |
|-------|------|--------|
| `id` | `string` | Document id. |
| `orderId` | `string` | Optional business id. |
| `userId` | `string` | |
| `clientId` | `string` | |
| `clientName` | `string` | |
| `userSnapshot` | `any` | |

### Booking links

| Field | Type | Notes |
|-------|------|--------|
| `appointmentId` | `string` | |
| `bookingId` | `string` | Primary linked booking id. |
| `bookingIds` | `string[]` | Multiple bookings. |
| `bookingCount` | `number` | |

### Lines (`items[]`)

Each element is a flexible **order line** (service or product). Billable amounts are primarily **`unitPrice`** and **`total`**; readers merge legacy `price` / `baseUnitPriceSnapshot` when needed.

| Field | Type | Notes |
|-------|------|--------|
| `id` | `string` | Line id. |
| `type` | `'service' \| 'product'` | |
| `name` | `string` | |
| `serviceId` | `string` | |
| `serviceNameSnapshot` | `string` | |
| `unitPrice` | `number` | Billable unit. |
| `price` | `number` | Legacy. |
| `discount` | `number` | |
| `total` | `number` | Billable line total. |
| `pricingType` | `'fixed' \| 'range'` | |
| `needsFinalPrice` | `boolean` | Range line still provisional. |
| `finalPrice` | `number \| null` | Optional locked final column. |
| `finalPriceStatus` | `string \| null` | Per-line pricing workflow. |
| `finalPriceUpdatedAt` | `Timestamp \| ...` | |
| `finalPriceUpdatedBy` | `string \| null` | |
| `bookingId` | `string \| null` | Ties line to a booking for sync. |
| `minPriceSnapshot` | `number` | Range quote (display/audit). |
| `maxPriceSnapshot` | `number` | |
| `priceDisplaySnapshot` | `string` | |
| `baseUnitPriceSnapshot` | `number` | Quote or post-sync agreed snapshot. |
| `priceTypeSnapshot` | `string` | |

Alternate root keys **`services`**, **`products`** may appear (legacy).

### Order-level pricing rollup

| Field | Type | Notes |
|-------|------|--------|
| `orderPriceRollupStatus` | `string` | Aggregated from lines; see enum below. |

**`OrderPriceRollupStatus` (normalized app values)**

```
'all_items_finalized' | 'pending_final_prices' | 'awaiting_admin' | 'mixed'
```

### Totals & fees

| Field | Type | Notes |
|-------|------|--------|
| `subtotal` | `number` | |
| `total` | `number` | Main total. |
| `grandTotal` | `number` | Alternative name in some writes. |
| `subtotalServices` | `number` | |
| `subtotalExtras` | `number` | |
| `discount` / `discountTotal` | `number` | |
| `tax` / `taxTotal` | `number` | |
| `extraFee` / `homeServiceFee` | `number` | |
| `specExtraFeeTotal` | `number` | |
| `platformFee` | `number` | |
| `fees` | `any` | |

### Payment

| Field | Type | Notes |
|-------|------|--------|
| `outstandingTotal` | `number` | **Remaining balance** (المتبقي). |
| `amountOutstanding` | `number` | Alternate name. |
| `amountPaidTotal` | `number` | |
| `paidAt` | `Timestamp \| ...` | |
| `lastPaymentAt` | `Timestamp \| ...` | |
| `paymentStatus` | `string` | e.g. `"pending"`, `"paid"`. |
| `status` | `string` | Legacy; also mapped to app `SaleStatus`. |
| `orderStatus` | `string` | e.g. `"pending_payment"`. |
| `paymentMethod` | `string` | |
| `paymentIds` | `string[] \| null` | |
| `paymentPlanType` | `string` | |
| `amountRefundedTotal` | `number` | |
| `depositAmountRequired` | `number` | |
| `remainingAmountRequired` | `number` | |
| `depositDueAt` / `remainingDueAt` | `Timestamp \| ...` | |

**Important:** `status` / `paymentStatus` can be out of sync with **`outstandingTotal`**. The provider app reconciles display using **amounts** when `outstandingTotal > 0`.

### Staff & provider

| Field | Type | Notes |
|-------|------|--------|
| `stylistId` | `string` | Performing stylist (Auth uid semantics). |
| `employeeId` | `string` | |
| `employeeName` | `string` | |
| `providerId` | `string` | Team / salon id. |
| `providerName` | `string` | |
| `providerSnapshot` | `any` | |

### Dates & meta

| Field | Type | Notes |
|-------|------|--------|
| `date` | `string` | `YYYY-MM-DD` (order day). |
| `createdAt` | `Timestamp \| ...` | |
| `updatedAt` | `Timestamp \| ...` | |
| `notes` / `customerNotes` | `string \| null` | |
| `currency` | `string` | |
| `source` | `string` | |
| `promoCode` | `string \| null` | |

### Deprecated / root-level final price (legacy)

| Field | Type | Notes |
|-------|------|--------|
| `finalPrice` | `number \| null` | Prefer **per-line** `items[].finalPrice*`. |
| `finalPriceStatus` | `string \| null` | Merged onto lines when lines omit fields. |

---

## App-level `Sale` / `CalendarEvent` (not stored as-is)

These are **derived** shapes for UI:

- **`Sale`** (`lib/sales/types.ts`): normalized order for the sales screen (`status`, `paidAmount`, `items[]` as `SaleItem`, `orderPriceRollupStatus`, etc.).
- **`CalendarEvent`** (`types/calendar.ts`): normalized booking for the calendar (`start`/`end` as `Date`, `orderFirestoreId`, client fields, etc.).

---

## Quick relationship diagram

```mermaid
flowchart LR
  subgraph orders["orders/{orderId}"]
    O[totals + payment + items]
  end
  subgraph bookings["bookings/{bookingId}"]
    B[schedule + service + finalPrice]
  end
  B -->|"orderId"| O
  O -->|"bookingId / bookingIds / items[].bookingId"| B
```

---

*Generated from the provider app codebase. If your Firestore rules or client apps add fields, extend this document alongside code changes.*
