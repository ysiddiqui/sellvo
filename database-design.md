# Sellvo: database and offline sync design

A starting design. Tables are created in the module that first needs them.

## Tables

| Table | Main columns | Module |
|---|---|---|
| businesses | id, name, country, currency | 3 |
| stores | id, business_id, name, tax settings, receipt format | 3 |
| profiles | id (same as the auth user id), name | 3 |
| store_members | id, business_id, store_id, user_id, active | 3 |
| roles | id, business_id, name | 4 |
| role_permissions | role_id, module, action | 4 |
| member_permissions | member_id, module, action | 4 |
| store_modules | store_id, module, enabled | 5 |
| products | id, business_id, name, barcode, price_minor | 6 |
| store_products | store_id, product_id, price_minor, active | 6 |
| stock_movements | id, business_id, store_id, product_id, type, quantity, sale_id | 8 |
| sales | id, business_id, store_id, user_id, device_id, total_minor, sold_at | 9 |
| sale_items | id, business_id, sale_id, product_id, quantity, price_minor, tax_minor | 9 |
| payments | id, business_id, sale_id, method, amount_minor | 9 |
| audit_log | id, business_id, store_id, user_id, action, details, created_at | 3 onwards |

Roles are templates: choosing one fills member_permissions, which can then be adjusted per user and store.

## Rules for every table

- Ids are UUIDs, generated on the phone for anything created offline.
- Business data carries business_id. Row Level Security is turned on when each table is created.
- Money is a whole number of minor units (bigint).
- Times are stored as timestamptz (UTC).
- Sales, payments, stock movements and the audit log are add-only. Corrections are new rows.
- Stock on hand is the sum of stock movements.

## Offline sync (built in module 10)

1. The phone keeps a SQLite copy of only the stores the user belongs to.
2. A sale, its items, payment and stock movements are saved together in one local transaction.
3. A sync tool such as PowerSync queues these changes and uploads them when online.
4. The upload uses the phone's ids, so sending the same sale twice creates one record.
5. If stock goes below zero because two phones sold the last item, the sale is kept and flagged for the manager.
6. Uploading needs a valid Supabase session. After an offline sign-in without one, the app asks for the password again once online.
7. Signing out never deletes sales that have not been uploaded.

## To check before module 10

- Whether the chosen sync tool needs an Expo development build.
- How long a phone may stay offline before it must reconnect.
