# CareerTrack — Job and Internship Management Platform

A full-stack student career workspace built with **Python Flask, MySQL, HTML, CSS, and JavaScript**. CareerTrack helps students organize job and internship applications, schedule interviews, and track career progress through an interactive dashboard.

---

## Table of Contents

1. Project Overview
2. Problem Statement
3. Project Objectives
4. Key Features
5. Technology Stack
6. Project Structure
7. System Architecture
8. Database Structure
9. Installation Instructions
10. Environment Configuration
11. Running the Application
12. API Overview
13. Project Screenshots
14. Security Considerations
15. Production Deployment
16. Future Enhancements

---

## 1. Project Overview

**CareerTrack** is a full-stack web application designed for college students and fresh graduates managing internship opportunities, campus placements, and off-campus job applications.

It provides an authenticated workspace backed by a MySQL database, allowing students to manage applications, track interview schedules, monitor progress, and view career analytics.

## 2. Problem Statement

Students applying for multiple internships and full-time positions often rely on spreadsheets, browser bookmarks, and emails to manage their applications.

This can result in:
- Missing important interview dates.
- Forgetting application details.
- Losing track of application statuses.
- Difficulty monitoring overall application progress.

CareerTrack addresses these challenges through a centralized application management platform.

## 3. Project Objectives

- Provide a centralized platform for managing job and internship applications.
- Allow students to schedule and manage interviews.
- Track application statuses and career progress.
- Display application statistics and analytics.
- Provide secure user authentication.
- Store student information and application records in MySQL.

## 4. Key Features

### Student Authentication
- Student registration and login.
- Secure password hashing.
- Session-based authentication.
- Profile management.
- Logout functionality.

### Application Management
- Add new job and internship applications.
- View application details.
- Edit existing applications.
- Delete applications.
- Track application statuses.

### Search and Filtering
- Search applications using keywords.
- Filter applications by status.
- Filter applications by job type.

### Interview Management
- Schedule interviews.
- Link interviews to existing applications.
- Add standalone interviews.
- Edit and delete interview records.
- Track interview statuses.

### Dashboard Analytics
- Total applications.
- Scheduled interviews.
- Offers received.
- Rejections.
- Monthly application trends.
- Application status distribution.
- Job-type breakdown.

### Interactive Career Calendar
- View application dates.
- Track scheduled interviews.
- Inspect events by date.

### Notifications and Career Tips
- Upcoming interview notifications.
- Application-related alerts.
- Career tips for students.

### Responsive Interface
- Modern glassmorphism design.
- Responsive dashboard.
- Collapsible sidebar.
- Interactive modals.
- Toast notifications.

## 5. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python, Flask |
| Database | MySQL |
| Database Connector | MySQL Connector |
| Authentication | Flask Sessions |
| Password Security | Werkzeug |
| Environment Configuration | Python Dotenv |
| Icons | Lucide Icons |
| Fonts | Google Fonts |
| Production Server | Gunicorn, Waitress |

## 6. Project Structure

```text
CareerTrack/
│
├── app.py
├── wsgi.py
├── Procfile
├── requirements.txt
├── .env.example
├── .gitignore
├── README.md
│
├── database/
│   └── schema.sql
│
├── templates/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   └── dashboard.html
│
├── static/
│   ├── css/
│   │   ├── style.css
│   │   ├── auth.css
│   │   └── dashboard.css
│   │
│   └── js/
│       ├── auth.js
│       └── dashboard.js
│
└── screenshots/
    ├── dashboard.png
    ├── landing.png
    ├── login.png
    └── module.png
```

## 7. System Architecture

CareerTrack follows a client-server architecture.

1. The user interacts with the frontend through a web browser.
2. Flask handles incoming requests and application logic.
3. Authentication and security checks are performed.
4. Flask communicates with MySQL using MySQL Connector.
5. Database results are returned to the frontend.
6. JavaScript updates the dashboard dynamically.

### Application Workflow

1. A student visits the landing page.
2. The student registers an account.
3. The student logs in.
4. The dashboard loads the student's information.
5. The student manages applications and interviews.
6. Dashboard analytics update using database information.

## 8. Database Structure

CareerTrack uses a MySQL database named `careertrack`.

It contains three main tables:

### Users

Stores student account information.

- id
- full_name
- email
- college_name
- department
- password_hash
- created_at

### Applications

Stores job and internship application details.

- id
- user_id
- company_name
- job_role
- job_type
- application_date
- application_status
- job_description
- job_link
- created_at
- updated_at

### Interviews

Stores interview scheduling information.

- id
- user_id
- application_id
- company_name
- job_role
- interview_date
- interview_time
- interview_type
- interview_status
- notes
- created_at

The database uses foreign keys to maintain relationships between users, applications, and interviews.

## 9. Installation Instructions

### Step 1: Clone the repository

```bash
git clone https://github.com/SharanaSree/CareerTrack.git
cd CareerTrack
```

### Step 2: Create a virtual environment

```bash
python -m venv venv
```

Activate it on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

For macOS/Linux:

```bash
source venv/bin/activate
```

### Step 3: Install dependencies

```bash
pip install -r requirements.txt
```

### Step 4: Configure environment variables

Create a `.env` file using `.env.example` as a reference.

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

macOS/Linux:

```bash
cp .env.example .env
```

Update your local MySQL credentials and Flask secret key in `.env`.

### Step 5: Set up the MySQL database

1. Open MySQL Workbench.
2. Connect to your MySQL server.
3. Execute the SQL commands in `database/schema.sql`.
4. Verify that the `careertrack` database and required tables exist.

### Step 6: Run the application

```bash
python app.py
```

Open your browser and visit:

```text
http://127.0.0.1:5000
```

**Note:** Ensure that your MySQL server is running before starting the Flask application.

## 10. Environment Configuration

CareerTrack uses environment variables to manage application settings and database credentials.

Important variables:

| Variable | Purpose |
|---|---|
| SECRET_KEY | Flask session security |
| FLASK_ENV | Application environment |
| APP_ENV | Alternative application environment setting |
| FLASK_DEBUG | Enables or disables debug mode |
| FLASK_HOST | Flask host address |
| PORT | Application port |
| FLASK_PORT | Alternative port setting |
| SESSION_COOKIE_SECURE | Secure session cookie setting |
| SESSION_COOKIE_SAMESITE | SameSite cookie policy |
| SESSION_LIFETIME_DAYS | Session lifetime |
| TRUST_PROXY | Reverse proxy configuration |
| DB_HOST | MySQL server address |
| DB_PORT | MySQL server port |
| DB_NAME | Database name |
| DB_USER | MySQL username |
| DB_PASSWORD | MySQL password |
| DB_CONNECT_TIMEOUT | Database connection timeout |
| DB_SSL_CA | Optional database SSL certificate |

**Security:** Never upload your actual `.env` file or database credentials to GitHub. Only `.env.example` should be shared.

## 11. Running the Application

### Development Mode

```bash
python app.py
```

### Production Mode

Linux/Cloud:

```bash
gunicorn wsgi:app --bind 0.0.0.0:5000 --workers 2 --threads 4
```

Windows:

```bash
waitress-serve --host=127.0.0.1 --port=5000 wsgi:app
```

## 12. API Overview

### Page and Utility Routes

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Landing page |
| GET | `/health` | Health check |
| GET, POST | `/register` | Student registration |
| GET, POST | `/login` | Student login |
| GET | `/logout` | Logout |
| GET | `/dashboard` | Student dashboard |
| GET | `/test-db` | Database connectivity check |

### Application APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/applications` | Retrieve applications |
| POST | `/api/applications` | Create application |
| PUT | `/api/applications/<app_id>` | Update application |
| DELETE | `/api/applications/<app_id>` | Delete application |

### Interview APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/interviews` | Retrieve interviews |
| POST | `/api/interviews` | Create interview |
| PUT | `/api/interviews/<interview_id>` | Update interview |
| DELETE | `/api/interviews/<interview_id>` | Delete interview |

### Dashboard and Profile APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/dashboard-data` | Retrieve dashboard information |
| GET | `/api/profile` | Retrieve student profile |
| PUT | `/api/profile` | Update student profile |

Mutating API requests require a valid CSRF token.

## 13. Project Screenshots

### 1. Student Dashboard

![CareerTrack Dashboard](screenshots/dashboard.png)

### 2. Landing Page

![CareerTrack Landing Page](screenshots/landing.png)

### 3. Login Page

![CareerTrack Login Page](screenshots/login.png)

### 4. Module

![CareerTrack Module](screenshots/module.png)

## 14. Security Considerations

CareerTrack implements several security measures:

- Password hashing using Werkzeug.
- Session-based authentication.
- CSRF protection.
- Parameterized SQL queries.
- User-specific data access.
- Server-side input validation.
- HTML escaping to reduce XSS risks.
- Environment-based secret management.
- Secure session cookie configuration.

## 15. Production Deployment

CareerTrack can be deployed using a production WSGI server such as Gunicorn or Waitress.

For cloud deployment:

1. Push the project to GitHub.
2. Provision a cloud-accessible MySQL database.
3. Execute `database/schema.sql` on the cloud database.
4. Configure production environment variables.
5. Install dependencies using `requirements.txt`.
6. Start the application using the production WSGI server.
7. Configure HTTPS and secure session cookies.

**Important:** A cloud-hosted application cannot directly access a MySQL database running on your personal computer through `localhost`. Use a managed cloud database for production deployment.

## 16. Future Enhancements

- Password reset through email verification.
- Application and interview calendar exports.
- Automated interview reminders.
- Resume attachment tracking.
- Additional career analytics.
- Further dashboard improvements.

---

## Project Information

**Project Name:** CareerTrack

**Project Type:** Full-Stack Web Application

**Primary Technologies:** Python, Flask, MySQL, HTML, CSS, JavaScript

**GitHub Repository:** https://github.com/SharanaSree/CareerTrack