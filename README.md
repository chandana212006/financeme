# financeme — student finance dashboard

A full-stack personal finance app for college students: allowance, expenses, budgets, savings goals,
recurring bills and analytics. **PHP 8.1+ · MySQL 8 · vanilla JS · Chart.js · Lucide icons.**

## Run it

1. Set your MySQL credentials — either edit `config/config.php` or create `config/config.local.php`:

   ```php
   <?php return ['db_user' => 'root', 'db_pass' => 'your-password'];
   ```

   or use environment variables `FM_DB_HOST`, `FM_DB_PORT`, `FM_DB_NAME`, `FM_DB_USER`, `FM_DB_PASS`.

2. Start a server from this folder:

   ```
   php -S localhost:8000 router.php
   ```

   (or point Apache/XAMPP at the folder — `.htaccess` files protect the private directories).

3. Open http://localhost:8000. The database `financeme` and all tables are created automatically on first
   request (the schema is in `database/schema.sql` if you prefer to import it yourself).

4. Click **Try the demo account** for a temporary account full of sample data, or create an account
   (keep **Add sample data** ticked to get a populated dashboard).

**On Windows, double-click `start.bat`: it finds PHP, loads the SQLite driver, starts the server on
http://127.0.0.1:8000 and opens your browser. Keep its window open while you use the app.

No MySQL handy?** `FM_DB_DRIVER=sqlite php -S localhost:8000 router.php` runs the same app on SQLite
(`storage/financeme.sqlite`, needs the `pdo_sqlite` extension).

## Structure

```
api/            JSON endpoints (auth, data, transactions, budgets, goals, recurring, profile)
includes/       bootstrap (session, CSRF, helpers), db, validator, repo (read models), seed (sample data)
includes/components/  head, sidebar, navbar partials
database/       schema.sql (MySQL) + schema.sqlite.sql
assets/css/     app.css (design system + pages), auth.css
assets/js/core/        utils, api client, store (all derived figures)
assets/js/components/  ui (toast, modal, confirm, dropdown, segmented control, empty states), charts, widgets, forms
assets/js/pages/       overview, transactions, budgets, goals, recurring, analytics, profile, settings
```

## How the numbers are derived

Nothing on the dashboard is hard-coded — every figure is computed in `assets/js/core/store.js` from your records:

| Figure | Formula |
|---|---|
| Total balance | opening balance + all income − all expenses − money moved into savings goals (to end of selected month) |
| Monthly income / expenses | sums of that month's transactions; expenses compared with the same day-count of last month |
| Available to spend | this month's income − this month's expenses − recurring payments still due this month (incl. overdue) |
| Safe daily spend | available ÷ days left in the month |
| Savings rate | (income − expenses) ÷ income |
| Budget status | spent ÷ limit: ≥ 80 % shows "₹X left" as a warning, ≥ 100 % shows "₹X over"; below 80 % shows "On pace to go over" when the projection passes the limit, else "On track"; projection = spend-per-day × days in month |
| Goal pace | remaining ÷ months to deadline, compared with your last-90-days contribution rate |

## Security

- Passwords hashed with `password_hash`; session id regenerated on login; HttpOnly + SameSite cookies.
- Every state-changing request needs the per-session CSRF token (`X-CSRF-Token` header).
- All SQL uses PDO prepared statements; every query is scoped by `user_id`, and updates/deletes first check
  ownership (`fm_owned()`), so students can only ever see or change their own records.
- Input is validated in the browser and again on the server (`includes/validator.php`).
- Avatar uploads are type-checked with `getimagesize`, size-limited, renamed, and PHP execution is blocked in `uploads/`.
- CSV export neutralises spreadsheet formula injection.

## Sample data

Sample rows carry `is_demo = 1`, show a **Sample** tag, and a banner explains it. Settings → *Clear
sample data* deletes only those rows. Demo accounts (from **Try the demo account**) are deleted on logout and
purged after two days.
