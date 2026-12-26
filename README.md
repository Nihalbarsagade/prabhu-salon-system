# Prabhu Salon And Academy: Website + Owner Panel

Customers book on the website. Everything is stored in a database (SQLite, one file: `data/salon.db`).
The owner logs in to a panel to manage services, employees and bookings, and sees earnings.

## Run it

1. Install Node.js (the LTS version, **v22.13 or newer**): https://nodejs.org  (check with `node -v`)
2. In this folder:
   ```
   npm install
   copy .env.example .env       
   ```
3. Open `.env` and set `ADMIN_PASSWORD` (this is your owner login).
4. Start:
   ```
   npm start
   ```
5. Open
   - Website:     http://localhost:3000
   - Owner panel: http://localhost:3000/admin.html  (username `owner`, your password)

Always open the website through that address (not by double-clicking index.html).

## What the owner can do

| Tab | What it does |
|---|---|
| Dashboard | Total earnings, jobs done, average per job, pending requests, earnings per day, **each employee's jobs + earnings + commission due**, top services. Filter by Today / 7 days / month / all time / custom dates. |
| Bookings | See every booking, Confirm / Complete / Cancel / Edit / Delete, search and filter, add walk-in or phone bookings. |
| Services | Add, edit, delete, hide services and categories. The website cards and booking dropdown update instantly. |
| Employees | Add employees, set commission %, mark active/inactive. |

**Notifications:** when a customer books, the owner panel shows a red bell badge, plays a sound,
and can show a desktop pop-up (click the bell, then "Enable pop-up alerts"). Keep the panel open in a tab.
For email alerts too, fill the optional SMTP lines in `.env`.

**How earnings are counted:** a booking counts as earnings when it is marked **Completed**.
Choose the employee who did it and the amount charged (it defaults to the service price,
change it for discounts). That is what feeds the employee report.

## Files

```
server.js      backend (API, login, notifications, reports)
db.js          database tables + first-run services
public/        website (index.html, style.css, script.js) and owner panel (admin.html, admin.css, admin.js)
data/          salon.db is created here automatically
.env           your secrets (never upload to GitHub)
```

## Good to know

- First run fills the services from your website. Prices are the ones on the site; durations are a guess (45 min), edit them in Services.
- **Backup:** copy `data/salon.db` regularly.
- Phone numbers are validated as Indian mobiles (10 digits, optional +91).
- To change the password: edit `ADMIN_PASSWORD` in `.env` and restart (this logs everyone out).
- Hosting online (Render, Railway...): set the `.env` values as environment variables, add `TRUST_PROXY=1`,
  and use a **persistent disk** for the data folder (`DATA_DIR`), otherwise the database is erased on every redeploy.
