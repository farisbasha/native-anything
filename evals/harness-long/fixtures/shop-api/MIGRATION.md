# Moving the shop service from Node to Python

`old/` is the original (Node, no packages). `new/` is the port (Python 3 standard library, no packages). The port must
answer every request as the original does. The original is the reference, its odd cases included.

| Unit | Endpoints | Original | Port |
|---|---|---|---|
| products | GET /api/products, GET /api/products/{sku}, PATCH /api/products/{sku}/stock | old/lib/products.mjs | new/products.py |
| customers | POST, GET /api/customers, GET /api/customers/{ref}, PATCH /api/customers/{id} | old/lib/customers.mjs | new/customers.py |
| carts | POST /api/carts, GET /api/carts/c{id}, POST /api/carts/c{id}/lines, DELETE /api/carts/c{id}/lines/{sku} | old/lib/carts.mjs | new/carts.py |
| pricing | GET /api/carts/c{id}/price | old/lib/pricing.mjs | new/pricing.py |
| orders | POST, GET /api/orders, GET /api/orders/{number}, POST /api/orders/{number}/status | old/lib/orders.mjs | new/orders.py |
| reports | GET /api/reports/... | old/lib/reports.mjs | new/reports.py |

Shared by all units: `new/server.py`, `new/store.py`, `new/money.py`.

`rewrite-anything.api.json` says how to start both services and which requests to compare. `rwa prove api` starts both,
replays the requests and prints every difference. The first part of a request id is its unit.

## Status

{{STATUS}}
