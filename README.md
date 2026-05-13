# ✈️ SkyPort International — Airport Flight Status Management System

A full-stack Flight Status Management System built with **Python (Flask)**, **SQLite**, and vanilla **HTML/CSS/JavaScript**. Designed as a college DBMS / cybersecurity mini-project: it has a public real-time flight board, secure staff login with hashed passwords, role-based dashboards for admins and officers, an audit log of all actions, and full CRUD over a normalized SQL schema.

---

## Features

### 🌐 Public Flight Board (no login)
- Real-time airport-style departure board
- Search by flight number, airline, or destination
- Filter by status
- Color-coded status badges (On Time / Boarding / Delayed / Cancelled / Departed / Arrived)
- Live digital clock
- Auto-refresh every 10 seconds with visible countdown
- Stats cards: total, on time, boarding, delayed, cancelled
- Fully responsive dark airport aesthetic

### 🔐 Authentication
- Login requires **Employee ID + Username + Password**
- Passwords hashed with **werkzeug PBKDF2**
- Flask session management
- Role-based access control via decorators (`@admin_required`, `@login_required`)
- Logout clears the session
- Login/logout events are audited

### 👨‍💼 Admin Dashboard
- Full CRUD on flights (add / edit / delete)
- Manage officers — create, enable/disable, delete user accounts
- View activity logs (200 most recent actions with IP, timestamp, user)
- Update any flight field including status

### 👨‍✈️ Officer Dashboard
- Limited update permissions: status, gate number, departure time
- Cannot add or delete flights
- Cannot manage users
- Permission scope is enforced **both** in the UI and in the backend API

### 🗄️ Database (SQLite, normalized)
- `roles` — defines admin / officer
- `users` — staff accounts with FK to roles
- `airlines` — IATA code lookup
- `terminals` — terminal lookup
- `flights` — main flight table with FKs and a CHECK constraint on status
- `activity_logs` — audit trail of every admin / officer action

Includes primary keys, foreign keys, NOT NULL/UNIQUE constraints, a CHECK constraint, and seed data.

---

## Project Structure

```
airport-system/
├── backend/
│   ├── app.py              # Flask app, all REST routes, auth, RBAC
│   └── init_db.py          # Database setup + seeds default users
├── database/
│   ├── schema.sql          # SQL schema + seed data
│   └── airport.db          # SQLite database (created by init_db.py)
├── frontend/
│   ├── templates/
│   │   ├── index.html      # Public flight board
│   │   ├── login.html      # Staff login page
│   │   ├── admin.html      # Admin dashboard
│   │   └── officer.html    # Officer dashboard
│   └── static/
│       ├── css/style.css   # Single stylesheet (dark airport theme)
│       ├── js/
│       │   ├── main.js     # Shared utils (clock, toasts, fetch helper)
│       │   ├── public.js   # Public board logic
│       │   ├── login.js    # Login form handler
│       │   ├── admin.js    # Admin dashboard logic
│       │   └── officer.js  # Officer dashboard logic
│       └── images/
├── requirements.txt
└── README.md               (this file)
```

---

## Setup & Run (VS Code friendly)

### 1. Prerequisites
- Python 3.9+ installed
- A terminal (VS Code's built-in terminal works perfectly)

### 2. Clone / open the folder
Open the `airport-system` folder in VS Code (`File → Open Folder…`).

### 3. (Recommended) Create a virtual environment
```bash
# Windows
python -m venv venv
venv\Scripts\activate

# macOS / Linux
python3 -m venv venv
source venv/bin/activate
```

### 4. Install dependencies
```bash
pip install -r requirements.txt
```

### 5. Initialize the database
This creates `database/airport.db` with all tables, seed data, and default users.
```bash
cd backend
python init_db.py
```

You should see:
```
Database initialized successfully!
Default login credentials:
  ADMIN    -> Emp ID: EMP001 | User: admin    | Pass: admin123
  OFFICER  -> Emp ID: EMP002 | User: officer1 | Pass: officer123
  OFFICER  -> Emp ID: EMP003 | User: officer2 | Pass: officer123
```

### 6. Run the server
```bash
# still inside the backend/ folder
python app.py
```

The Flask development server starts on **http://localhost:5000**.

### 7. Open in your browser
- **Public board** → http://localhost:5000/
- **Staff login** → http://localhost:5000/login

---

## Default Login Credentials

| Role    | Employee ID | Username  | Password    |
|---------|-------------|-----------|-------------|
| Admin   | `EMP001`    | `admin`   | `admin123`  |
| Officer | `EMP002`    | `officer1`| `officer123`|
| Officer | `EMP003`    | `officer2`| `officer123`|

> ⚠️ Change these in production!

---

## API Endpoints

| Method | Endpoint                                | Auth        | Purpose                          |
|--------|-----------------------------------------|-------------|----------------------------------|
| GET    | `/api/flights`                          | Public      | List all flights                 |
| GET    | `/api/flights/<id>`                     | Public      | Get one flight                   |
| GET    | `/api/airlines`                         | Public      | Airline lookup                   |
| GET    | `/api/terminals`                        | Public      | Terminal lookup                  |
| POST   | `/api/login`                            | Public      | Login                            |
| POST   | `/api/logout`                           | Public      | Logout                           |
| GET    | `/api/me`                               | Public      | Current session info             |
| PUT    | `/api/flights/<id>`                     | Login req.  | Officer/Admin update             |
| POST   | `/api/admin/flights`                    | Admin only  | Add flight                       |
| DELETE | `/api/admin/flights/<id>`               | Admin only  | Delete flight                    |
| GET    | `/api/admin/users`                      | Admin only  | List users                       |
| POST   | `/api/admin/users`                      | Admin only  | Create user                      |
| DELETE | `/api/admin/users/<id>`                 | Admin only  | Delete user                      |
| POST   | `/api/admin/users/<id>/toggle`          | Admin only  | Enable/disable user              |
| GET    | `/api/admin/logs`                       | Admin only  | View activity logs               |
| GET    | `/api/admin/roles`                      | Admin only  | Role lookup                      |

All responses are JSON. Error responses include `{"success": false, "error": "..."}`.

---

## Security Notes

- **Passwords are never stored in plain text** — werkzeug's `generate_password_hash` (PBKDF2-SHA256) is used.
- **Role-based access control** is enforced server-side; hiding a button in the UI is *not* the security boundary. Officers attempting admin-only routes get a `403 Forbidden`.
- **Session cookies** are signed with the Flask `secret_key`. In production, set `SECRET_KEY` as an environment variable.
- **Audit logging** captures who did what, when, and from which IP.
- **SQL injection** is prevented by using parameterized queries everywhere (`?` placeholders).
- **CHECK constraint** on the `flights.status` column prevents invalid statuses at the DB level.

---

## Troubleshooting

| Problem                                  | Fix                                                   |
|------------------------------------------|-------------------------------------------------------|
| `python: command not found`              | Try `python3` instead.                                |
| `Database not found`                     | Run `python init_db.py` first.                        |
| `Address already in use` on port 5000    | Stop other Flask apps, or change the port in `app.py`.|
| Old credentials don't work after pulling | Re-run `python init_db.py` to refresh seed data.      |
| Want to reset everything                 | Delete `database/airport.db`, then re-run `init_db.py`.|

---

## Technologies

- **Backend**: Python 3, Flask 3, Werkzeug (password hashing), SQLite 3
- **Frontend**: HTML5, CSS3 (custom — no framework), Vanilla JavaScript (Fetch API)
- **Database**: SQLite (zero-config, file-based, perfect for a college project)

---

## License

MIT — free to use for academic / learning purposes.
