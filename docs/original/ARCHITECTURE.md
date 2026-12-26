# Technical design
```mermaid
flowchart LR
 O[Owner using browser] --> UI[React + TypeScript dashboard]
 UI -->|HTTP JSON same origin| A[FastAPI request validation]
 A --> L[Ledger rules: reference, balance, status]
 L -->|SQLite transaction| DB[(SQLite)]
 A -->|CSV / draft message| UI
 UI -->|Manual review and optional WhatsApp link| O
```
```mermaid
erDiagram
 TENANTS ||--o{ RENTS : has
 RENTS ||--o{ PAYMENTS : receives
 RECEIPTS o|--o| PAYMENTS : allocates
 TENANTS { 
 integer id PK
 text name
 text room
 text phone
 integer rent_paise
 }
 RENTS {
 integer id PK
 integer tenant_id FK
 text month
 text due_date
 integer amount_paise
 }
 PAYMENTS {
 integer id PK
 integer rent_id FK
 integer amount_paise
 text method
 text reference UK
 text paid_on
 }
 RECEIPTS {
 integer id PK
 text payer
 integer amount_paise
 text method
 text reference UK
 text paid_on
 integer payment_id FK
 }
```
Unique tenant/month; references case-insensitive within each table and checked across tables inside BEGIN IMMEDIATE. An allocated receipt deliberately has its corresponding payment reference in both tables. Money in paise; paid = sum of payment amounts; balance = rent - paid; paid status if balance zero, else overdue if due date before today's IST date, otherwise pending. Receipt remains unallocated until an operator confirms. Schema defined in backend/app.py. A meta table records initialization.

|Method/path|Purpose|
|---|---|
|GET /api/dashboard|All-period totals, record counts|
|GET /api/tenants|Tenant list|
|POST /api/tenants|name, room, optional phone, rent_paise|
|GET /api/rents|search, status, month optional|
|POST /api/rents|tenant_id, month YYYY-MM, due_date ISO, amount_paise|
|GET /api/receipts|All inbox receipts, payment_id null if unmatched|
|POST /api/receipts|payer, amount_paise, method UPI/Cash, reference, paid_on ISO|
|POST /api/receipts/{id}/allocate|rent_id; creates payment atomically|
|POST /api/payments|rent_id, amount_paise, method, reference, paid_on|
|GET /api/payments|Optional rent_id|
|GET /api/rents/{id}/reminder|Draft message and optional phone|
|GET /api/export|Rent ledger CSV|

API contracts available via /docs, /openapi.json. 201 creates, 200 allocation/list, 404 missing, 409 duplicate or already allocated, 422 invalid data/balance. No auto bank authentication.
