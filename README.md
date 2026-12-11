# CareerTrack — Job and Internship Management Platform

A full-stack student career workspace built with **Flask**, **MySQL**, and a dark futuristic glassmorphism UI to organize job and internship applications, schedule interviews, and track career analytics in one place.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Project Objectives](#3-project-objectives)
4. [Key Features](#4-key-features)
5. [Technology Stack](#5-technology-stack)
6. [Frontend Architecture](#6-frontend-architecture)
7. [Backend Architecture](#7-backend-architecture)
8. [System Architecture & Application Workflow](#8-system-architecture--application-workflow)
9. [Database Structure & ER Diagram](#9-database-structure--er-diagram)
10. [Installation Instructions](#10-installation-instructions)
11. [Environment Configuration](#11-environment-configuration)
12. [MySQL Database Setup](#12-mysql-database-setup)
13. [Running the Application](#13-running-the-application)
14. [API Overview](#14-api-overview)
15. [Screenshots](#15-screenshots)
16. [Security Considerations](#16-security-considerations)
17. [Production Deployment Guide](#17-production-deployment-guide)
18. [Future Enhancements](#18-future-enhancements)

---

## 1. Project Overview

**CareerTrack** is a full-stack web application designed specifically for college students and fresh graduates managing internship cohorts, campus placements, and off-campus job applications. Each student has an isolated, authenticated workspace backed by a relational MySQL database, real-time search and filtering, interactive calendar tracking, and SVG-based career analytics.

---

## 2. Problem Statement

Students applying across multiple internship drives and full-time roles typically rely on scattered spreadsheets, browser bookmarks, and email threads. This leads to missed interview rounds, forgotten job posting links, outdated application statuses, and zero visibility into overall pipeline conversion.

---

## 3. Project Objectives

- Provide a centralized, user-isolated web workspace to log and manage job and internship applications.
- Connect scheduled interviews directly to saved applications (or track standalone interview rounds).
- Compute real-time pipeline KPIs, monthly submission trends, status distributions, and job-type breakdowns directly from MySQL.
- Surface upcoming interviews, pending interview scheduling reminders, and calendar events automatically.
- Enforce secure authentication, CSRF protection, parameterized SQL queries, and strict per-user data isolation.

---

## 4. Key Features

- **Student Authentication & Profile Management**: Registration with college/department metadata, secure password hashing, session-based login with optional "Remember me" persistence, logout, and profile editing.
- **Application Management (Full CRUD)**: Create, view details, edit, and delete job/internship applications (`Internship`, `Full-Time`, `Co-op`, `Part-Time`) with status tracking (`Applied`, `Interview`, `Offer`, `Rejected`), posting URLs, and notes.
- **Search & Multi-Criteria Filtering**: Debounced keyword search across company, role, type, and status, combined with status filter chips and job-type dropdowns.
- **Interview Management (Full CRUD)**: Schedule interviews linked to an existing application or entered manually, edit round details/status (`Scheduled`, `Completed`, `Cancelled`), and view upcoming vs. all interviews.
- **Real-Time Analytics & KPIs**:
  - KPI cards for Total Applications, Interviews Scheduled, Offers Received, and Rejections.
  - 6-month Applications Over Time SVG trend chart.
  - Status Distribution semi-circular SVG arc gauge and active pipeline percentage.
  - Applications by Job Type progress breakdown.
- **Interactive Career Calendar**: Monthly calendar highlighting scheduled interviews and logged application dates with per-day event inspection.
- **Pipeline Notifications & Career Tips**: Automatic alerts for upcoming interviews, applications in the `Interview` stage without a scheduled round, and received offers, plus curated student career tips.
- **Responsive Glassmorphism UI**: Collapsible sidebar, mobile slide-out drawer, keyboard shortcut (`/`) for search, accessible modals, toast feedback, and empty/loading states.

---

## 5. Technology Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Python, Flask `3.1.3`, Werkzeug `3.1.9`, Jinja2 `3.1.6` |
| **Database** | MySQL (`mysql-connector-python 26.10.0`) |
| **Configuration** | `python-dotenv 1.2.4` |
| **Frontend** | HTML5, CSS3 (Custom Glassmorphism & Responsive Grid/Flex), Vanilla JavaScript (ES6+) |
| **Icons & Fonts** | Lucide Icons, Google Fonts (`Inter`, `Plus Jakarta Sans`) |
| **Production WSGI** | Gunicorn (Linux/Cloud), Waitress (Windows) |

---

## 6. Frontend Architecture

```text
templates/
├── index.html          # Public landing page (Hero, About, Features, How It Works, CTA, Footer)
├── login.html          # Student sign-in page with CSRF token & flash feedback
├── register.html       # Student registration page with CSRF token, flash feedback & strength meter
└── dashboard.html      # Authenticated student workspace shell, modals, charts & calendar

static/
├── css/
│   ├── style.css       # Shared theme tokens, typography, buttons, and landing page styles
│   ├── auth.css        # Glassmorphism authentication card, validation states & flash alerts
│   └── dashboard.css   # Collapsible sidebar, KPI cards, SVG charts, calendar, tables & modals
└── js/
    ├── auth.js         # Client-side form validation, password visibility toggle & strength meter
    └── dashboard.js    # State management, CSRF-authenticated fetch wrapper, CRUD modals & SVG rendering
```

- **State & Rendering**: `static/js/dashboard.js` maintains `DashboardState` and syncs all KPIs, SVG charts, calendar markers, notifications, company summaries, and tables via `/api/dashboard-data` and `/api/applications`.
- **XSS Prevention**: Dynamic HTML rendering escapes user-supplied fields through `escapeHtml()` before DOM insertion.

---

## 7. Backend Architecture

```text
careerTraker/
├── app.py              # Flask application, security config, DB helper, page routes & JSON REST APIs
├── wsgi.py             # WSGI entry point exposing `app` for Gunicorn / Waitress
├── Procfile            # Process command for PaaS deployment (Render / Railway / Heroku)
├── requirements.txt    # Pinned Python dependencies + WSGI servers
├── .env.example        # Environment variable template (no real secrets)
├── .gitignore          # Excludes .env, venv/, __pycache__/, IDE files & logs
└── database/
    └── schema.sql      # Non-destructive MySQL database & table creation script
```

- **Request Lifecycle**:
  - `login_required` protects `/test-db`, `/dashboard`, and all `/api/*` endpoints (redirecting page requests to `/login` and returning `401` JSON for API calls).
  - `verify_csrf_token()` and `@csrf_protected` validate per-session CSRF tokens using constant-time comparison (`hmac.compare_digest`).
  - `get_db_connection()` opens scoped MySQL connections from environment variables with connection timeouts and optional TLS CA support (`DB_SSL_CA`), closing cursors and connections in `finally` blocks and rolling back failed transactions.

---

## 8. System Architecture & Application Workflow

### System Architecture Diagram

```mermaid
flowchart TB
    Browser["Student Browser (HTML5 / CSS3 / Vanilla JS)"]
    Proxy["Reverse Proxy / HTTPS Load Balancer (Production)"]
    WSGI["WSGI Server (Gunicorn / Waitress)"]
    Flask["Flask Application (app.py)"]
    Auth["Session & Security Layer (CSRF, HttpOnly Cookies, ProxyFix)"]
    API["REST API & Aggregation (/api/dashboard-data, /api/applications, /api/interviews, /api/profile)"]
    MySQL[("MySQL Database (careertrack)")]

    Browser -->|"HTTPS / HTTP Requests + X-CSRF-Token"| Proxy
    Proxy -->|"Forwarded Headers"| WSGI
    WSGI --> Flask
    Flask --> Auth
    Auth --> API
    API -->|"Parameterized SQL (mysql-connector-python)"| MySQL
```

### Application Workflow

1. **Public Entry & Registration**:
   - Visitor lands on `/` (`index.html`), navigates to `/register` (`register.html`), and submits registration details with a session CSRF token.
   - `auth.js` validates fields and password strength client-side; `app.py` validates lengths, email format, password match/length, hashes the password via `werkzeug.security.generate_password_hash`, checks for duplicate email, and inserts into `users`.
2. **Authentication & Session Establishment**:
   - Student submits `/login` (`login.html`) with CSRF token and optional `remember_me`.
   - `app.py` verifies `password_hash` via `check_password_hash`, clears any prior session to prevent session fixation, sets `user_id`, `user_name`, `session.permanent`, and rotates `csrf_token`.
3. **Dashboard Synchronization**:
   - `/dashboard` renders `dashboard.html` with the student profile and CSRF meta tag.
   - `dashboard.js` calls `GET /api/dashboard-data`, which fetches user-scoped `applications`, `interviews`, computed KPIs, 6-month analytics, status distribution, job-type breakdown, and derived notifications.
4. **CRUD & Filtering**:
   - Creating, editing, or deleting applications/interviews or updating profile sends JSON with `X-CSRF-Token` to `/api/applications`, `/api/interviews`, or `/api/profile`.
   - Every query scopes `WHERE user_id = %s` and verifies record ownership before updating or deleting.
   - Searching or filtering calls `GET /api/applications?search=...&status=...&job_type=...` using parameterized SQL `LIKE` and enum filters.
5. **Logout**:
   - `/logout` clears the server session cookie and redirects to `/login`.

---

## 9. Database Structure & ER Diagram

### Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ APPLICATIONS : "owns (ON DELETE CASCADE)"
    USERS ||--o{ INTERVIEWS : "owns (ON DELETE CASCADE)"
    APPLICATIONS ||--o{ INTERVIEWS : "linked_to (ON DELETE CASCADE)"

    USERS {
        int id PK
        varchar(100) full_name
        varchar(100) email UK
        varchar(150) college_name
        varchar(100) department
        varchar(255) password_hash
        timestamp created_at
    }

    APPLICATIONS {
        int id PK
        int user_id FK
        varchar(150) company_name
        varchar(150) job_role
        enum job_type
        date application_date
        enum application_status
        text job_description
        varchar(500) job_link
        timestamp created_at
        timestamp updated_at
    }

    INTERVIEWS {
        int id PK
        int user_id FK
        int application_id FK
        varchar(150) company_name
        varchar(150) job_role
        date interview_date
        time interview_time
        varchar(80) interview_type
        enum interview_status
        text notes
        timestamp created_at
    }
```

### Table Details

- **`users`**: Stores student accounts (`email` has a `UNIQUE` index; `password_hash` stores salted Werkzeug hashes).
- **`applications`**: Stores job/internship applications scoped by `user_id` (`FK -> users.id`, `ON DELETE CASCADE`). Indexed on `(user_id, application_date)`, `(user_id, application_status)`, and `(user_id, job_type)`.
- **`interviews`**: Stores scheduled, completed, or cancelled interviews scoped by `user_id` (`FK -> users.id`, `ON DELETE CASCADE`) with optional `application_id` (`FK -> applications.id`, `ON DELETE CASCADE`). Indexed on `(user_id, interview_date, interview_time)` and `(application_id)`.

---

## 10. Installation Instructions

### Step 1: Clone the repository

```bash
git clone https://github.com/SharanaSree/CareerTrack.git
cd CareerTrack
```

### Step 2: Create and activate a virtual environment

```bash
python -m venv venv
```

**Windows (PowerShell):**
```powershell
.\venv\Scripts\Activate.ps1
```

**macOS / Linux:**
```bash
source venv/bin/activate
```

### Step 3: Install dependencies

```bash
pip install -r requirements.txt
```

### Step 4: Configure environment variables

Create a `.env` file in the project's root directory using `.env.example` as a reference.

Update the configuration with your local MySQL credentials and a secure Flask secret key.

### Step 5: Set up the MySQL database

1. Open MySQL Workbench.
2. Create a database named `careertrack`.
3. Execute the SQL commands from `database/schema.sql`.
4. Verify that the required tables have been created.

### Step 6: Run the application

```bash
python app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000
```

**Note:** Make sure MySQL Server is running before starting the Flask application.

## 11. Environment Configuration

Copy `.env.example` to `.env` and fill in your local or production values (never commit `.env`):

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Generate a strong `SECRET_KEY`:

```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

| Variable | Purpose | Local Default / Example |
| --- | --- | --- |
| `SECRET_KEY` | Flask session signing key (**required**) | 64-char hex string |
| `FLASK_ENV` | `development` or `production` | `development` |
| `FLASK_DEBUG` | Enable Flask debugger in dev only | `false` |
| `FLASK_HOST` | Host interface for `python app.py` | `127.0.0.1` |
| `PORT` | Server listening port | `5000` |
| `SESSION_COOKIE_SECURE` | Send session cookie over HTTPS only | `false` (dev) / `true` (prod) |
| `SESSION_COOKIE_SAMESITE` | SameSite cookie policy | `Lax` |
| `SESSION_LIFETIME_DAYS` | Persistent session duration when Remember Me is checked | `7` |
| `TRUST_PROXY` | Enable Werkzeug `ProxyFix` behind reverse proxies | `false` (dev) / `true` (prod) |
| `DB_HOST` | MySQL server hostname | `localhost` |
| `DB_PORT` | MySQL server port | `3306` |
| `DB_NAME` | MySQL database name | `careertrack` |
| `DB_USER` | MySQL username (**required**) | `your_mysql_user` |
| `DB_PASSWORD` | MySQL password (**required**) | `your_mysql_password` |
| `DB_CONNECT_TIMEOUT` | Connection timeout in seconds | `10` |
| `DB_SSL_CA` | Optional path to MySQL SSL CA certificate | *(empty locally)* |

---

## 12. MySQL Database Setup

Ensure MySQL 8+ is running, then execute the provided schema file:

```bash
mysql -u root -p < database/schema.sql
```

This creates the `careertrack` database (if missing) and the `users`, `applications`, and `interviews` tables with all indexes and foreign keys without dropping existing data.

---

## 13. Running the Application

### Development Mode

```bash
python app.py
```

Visit `http://127.0.0.1:5000` in your browser.

### Production WSGI Mode

- **Linux / Cloud**:
  ```bash
  gunicorn wsgi:app --bind 0.0.0.0:5000 --workers 2 --threads 4
  ```
- **Windows**:
  ```bash
  waitress-serve --host=127.0.0.1 --port=5000 wsgi:app
  ```

---

## 14. API Overview

### Page & Utility Routes

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Landing page |
| `GET` | `/health` | Public | Health check (`{"status": "ok"}`) |
| `GET`, `POST` | `/register` | Public | Student registration (CSRF-protected) |
| `GET`, `POST` | `/login` | Public | Student login (CSRF-protected) |
| `GET` | `/logout` | Session | Clears session and redirects to `/login` |
| `GET` | `/dashboard` | Required | Renders student dashboard |
| `GET` | `/test-db` | Required | Verifies MySQL connectivity |

### Authenticated JSON APIs

All mutating API requests (`POST`, `PUT`, `DELETE`) require the `X-CSRF-Token` header matching the session token.

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/dashboard-data` | Aggregated profile, KPIs, analytics, filtered applications, interviews, upcoming interviews, and notifications |
| `GET` | `/api/applications` | List applications with optional `search`, `status`, and `job_type` query parameters |
| `POST` | `/api/applications` | Create a new application |
| `PUT` | `/api/applications/<app_id>` | Update an owned application |
| `DELETE` | `/api/applications/<app_id>` | Delete an owned application (cascades linked interviews) |
| `GET` | `/api/interviews` | List all user interviews |
| `POST` | `/api/interviews` | Schedule a new interview (linked or standalone) |
| `PUT` | `/api/interviews/<interview_id>` | Update an owned interview |
| `DELETE` | `/api/interviews/<interview_id>` | Delete an owned interview |
| `GET` | `/api/profile` | Fetch current student profile |
| `PUT` | `/api/profile` | Update `full_name`, `college_name`, and `department` |

---

## 15. Screenshots

> Replace these placeholders with actual captured screenshots before publishing your portfolio or repository showcase.

| View | Placeholder |
| --- | --- |
| **Landing Page** | `[Screenshot Placeholder — Hero & Feature Overview (templates/index.html)]` |
| **Login & Registration** | `[Screenshot Placeholder — Glassmorphism Auth Cards (templates/login.html, register.html)]` |
| **Student Dashboard** | `[Screenshot Placeholder — KPIs, SVG Analytics, Applications Table & Calendar (templates/dashboard.html)]` |
| **Add / Edit Modals** | `[Screenshot Placeholder — Application & Interview CRUD Modals]` |

---

## 16. Security Considerations

- **Password Hashing**: Uses Werkzeug's salted `generate_password_hash` and constant-time `check_password_hash`.
- **CSRF Protection**: Per-session cryptographic tokens (`secrets.token_hex(32)`) verified via `hmac.compare_digest` on `/login`, `/register`, and all mutating `/api/*` endpoints.
- **Session Hardening**: Clears session and rotates CSRF token on login to prevent session fixation; configures `HttpOnly`, `SameSite=Lax`, and environment-controlled `Secure` cookies.
- **SQL Injection Prevention**: All queries use parameterized placeholders (`%s`) with `mysql-connector-python`.
- **User Data Isolation**: Every `SELECT`, `UPDATE`, and `DELETE` on `applications`, `interviews`, and `users` is scoped to `session["user_id"]`.
- **Input Validation & XSS Mitigation**: Server-side enum, date, time, URL scheme (`http://` / `https://`), and length checks; frontend `escapeHtml()` sanitization.
- **HTTP Security Headers**: Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, and `Strict-Transport-Security` when HTTPS cookies are enabled.
- **Secret Management**: Zero hardcoded credentials; all secrets loaded via environment variables (`.env` excluded by `.gitignore`).

---

## 17. Production Deployment Guide

> **Important Database Note**: A cloud-hosted Flask deployment (such as Render, Railway, or Fly.io) **cannot connect directly to `localhost` MySQL** running on your personal computer. You must provision a cloud-accessible MySQL database (e.g., **Aiven for MySQL**, **Railway MySQL**, **Amazon RDS**, or **Azure Database for MySQL**) and run `database/schema.sql` against it.

### Recommended Platform: Render (or Railway) + Managed MySQL

1. **Provision a Managed MySQL Database**:
   - Create a MySQL 8 database on Aiven, Railway, or RDS.
   - Run `database/schema.sql` against the managed database to create `users`, `applications`, and `interviews`.
   - Note the host, port, database name, username, password, and SSL CA certificate (if required).
2. **Deploy the Flask Web Service (Render example)**:
   - Push your repository to GitHub (verifying `.env` is ignored and not committed).
   - Create a new **Web Service** on Render connected to the repository.
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn wsgi:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 60` (also defined in `Procfile`).
   - **Health Check Path**: `/health`
3. **Configure Production Environment Variables** in your hosting dashboard:
   - `SECRET_KEY` = strong random 64-char hex string
   - `FLASK_ENV` = `production`
   - `FLASK_DEBUG` = `false`
   - `SESSION_COOKIE_SECURE` = `true`
   - `TRUST_PROXY` = `true`
   - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` = managed MySQL credentials
   - `DB_SSL_CA` = path to CA cert if required by your MySQL provider

---

## 18. Future Enhancements

- Password reset via email verification tokens.
- Export applications and interview schedules to CSV / ICS calendar files.
- Automated email or browser reminder notifications before scheduled interviews.
- Resume version attachment tracking per application.


## 📸 Project Screenshots

### 1. Student Dashboard
![CareerTrack Dashboard](screenshots/dashboard.png)

### 2. Landing Page
![CareerTrack Landing Page](screenshots/landing.png)

### 3. Login Page
![CareerTrack Login Page](screenshots/login.png)

### 4. Module
![CareerTrack Module](screenshots/module.png)
