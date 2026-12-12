from flask import Flask, render_template, request, redirect, url_for, flash, session, jsonify
import mysql.connector
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.middleware.proxy_fix import ProxyFix
from functools import wraps
from datetime import datetime, date, timedelta
import secrets
import hmac
import re
import os
from dotenv import load_dotenv

# Load private environment variables from the project's .env file.
load_dotenv(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"), override=False)

app = Flask(__name__)

IS_PRODUCTION = (
    os.getenv("FLASK_ENV", "").strip().lower() == "production"
    or os.getenv("APP_ENV", "").strip().lower() == "production"
)

app.secret_key = os.getenv("SECRET_KEY")
if not app.secret_key:
    raise RuntimeError("SECRET_KEY is missing from environment variables.")

app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = os.getenv("SESSION_COOKIE_SAMESITE", "Lax")
app.config["SESSION_COOKIE_SECURE"] = (
    os.getenv("SESSION_COOKIE_SECURE", "true" if IS_PRODUCTION else "false").strip().lower() == "true"
)
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(
    days=int(os.getenv("SESSION_LIFETIME_DAYS", "7"))
)
app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024

if IS_PRODUCTION or os.getenv("TRUST_PROXY", "false").strip().lower() == "true":
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)


# ==========================================
# MYSQL DATABASE CONNECTION
# ==========================================

def get_db_connection():
    db_user = os.getenv("DB_USER")
    db_password = os.getenv("DB_PASSWORD")

    if not db_user or db_password is None:
        raise RuntimeError("DB_USER or DB_PASSWORD is missing from environment variables.")

    connect_kwargs = {
        "host": os.getenv("DB_HOST", "localhost"),
        "user": db_user,
        "password": db_password,
        "database": os.getenv("DB_NAME", "careertrack"),
        "port": int(os.getenv("DB_PORT", "3306")),
        "connection_timeout": int(os.getenv("DB_CONNECT_TIMEOUT", "10")),
    }
    ssl_ca = os.getenv("DB_SSL_CA", "").strip()
    if ssl_ca:
        connect_kwargs["ssl_ca"] = ssl_ca

    return mysql.connector.connect(**connect_kwargs)


# ==========================================
# LOGIN REQUIRED DECORATOR
# ==========================================

def login_required(route_function):

    @wraps(route_function)
    def wrapper(*args, **kwargs):

        if "user_id" not in session:
            if request.path.startswith("/api/"):
                return jsonify({"error": "Authentication required."}), 401
            flash("Please login first.", "error")
            return redirect(url_for("login"))

        return route_function(*args, **kwargs)

    return wrapper


# ==========================================
# CSRF PROTECTION & VALIDATION HELPERS
# ==========================================

ALLOWED_JOB_TYPES = {"Internship", "Full-Time", "Co-op", "Part-Time"}
ALLOWED_APP_STATUSES = {"Applied", "Interview", "Offer", "Rejected"}
ALLOWED_INTERVIEW_STATUSES = {"Scheduled", "Completed", "Cancelled"}
EMAIL_REGEX = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


def get_csrf_token():
    if "csrf_token" not in session:
        session["csrf_token"] = secrets.token_hex(32)
    return session["csrf_token"]


@app.context_processor
def inject_csrf_token():
    return {"csrf_token": get_csrf_token()}


def verify_csrf_token():
    session_token = session.get("csrf_token", "")
    request_token = (
        request.headers.get("X-CSRF-Token")
        or request.form.get("csrf_token")
        or ""
    )
    return bool(session_token and request_token and hmac.compare_digest(session_token, request_token))


def csrf_protected(route_function):

    @wraps(route_function)
    def wrapper(*args, **kwargs):
        if not verify_csrf_token():
            return jsonify({"error": "Invalid or missing CSRF token."}), 403
        return route_function(*args, **kwargs)

    return wrapper


@app.after_request
def add_security_headers(response):
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if app.config.get("SESSION_COOKIE_SECURE"):
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    return response


@app.errorhandler(404)
def handle_not_found(error):
    if request.path.startswith("/api/"):
        return jsonify({"error": "Resource not found."}), 404
    return "Page not found.", 404


@app.errorhandler(500)
def handle_internal_error(error):
    app.logger.exception("Unhandled server error: %s", error)
    if request.path.startswith("/api/"):
        return jsonify({"error": "An unexpected server error occurred."}), 500
    return "An unexpected server error occurred.", 500


def validate_date_str(value):
    if not value or not isinstance(value, str):
        return None
    try:
        return datetime.strptime(value.strip(), "%Y-%m-%d").date()
    except ValueError:
        return None


def validate_time_str(value):
    if not value or not isinstance(value, str):
        return None
    cleaned = value.strip()
    for fmt in ("%H:%M", "%H:%M:%S"):
        try:
            return datetime.strptime(cleaned, fmt).time()
        except ValueError:
            continue
    return None


def validate_optional_url(url_value):
    if not url_value:
        return ""
    cleaned = url_value.strip()
    if len(cleaned) > 500:
        return None
    if not re.match(r"^https?://[^\s/$.?#].[^\s]*$", cleaned, re.IGNORECASE):
        return None
    return cleaned


def serialize_application_row(row):
    app_date = row["application_date"]
    return {
        "id": row["id"],
        "company_name": row["company_name"],
        "job_role": row["job_role"],
        "job_type": row["job_type"],
        "application_date": app_date.isoformat() if isinstance(app_date, date) else str(app_date),
        "application_status": row["application_status"],
        "job_description": row.get("job_description") or "",
        "job_link": row.get("job_link") or "",
        "created_at": row["created_at"].isoformat() if row.get("created_at") else None,
        "updated_at": row["updated_at"].isoformat() if row.get("updated_at") else None
    }


def serialize_interview_row(row):
    int_date = row["interview_date"]
    int_time = row["interview_time"]
    if hasattr(int_time, "total_seconds"):
        total_secs = int(int_time.total_seconds())
        hours, remainder = divmod(total_secs, 3600)
        minutes, _ = divmod(remainder, 60)
        time_str = f"{hours:02d}:{minutes:02d}"
    elif hasattr(int_time, "strftime"):
        time_str = int_time.strftime("%H:%M")
    else:
        time_str = str(int_time)[:5]

    company = row.get("linked_company") or row.get("company_name") or "General Interview"
    role = row.get("linked_role") or row.get("job_role") or row.get("interview_type")

    return {
        "id": row["id"],
        "application_id": row["application_id"],
        "company_name": company,
        "job_role": role,
        "interview_date": int_date.isoformat() if isinstance(int_date, date) else str(int_date),
        "interview_time": time_str,
        "interview_type": row["interview_type"],
        "interview_status": row["interview_status"],
        "notes": row.get("notes") or "",
        "created_at": row["created_at"].isoformat() if row.get("created_at") else None
    }


def get_student_profile(cursor, user_id):
    cursor.execute(
        """
        SELECT id, full_name, email, college_name, department, created_at
        FROM users
        WHERE id = %s
        """,
        (user_id,)
    )
    row = cursor.fetchone()
    if not row:
        return None
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "college_name": row.get("college_name") or "",
        "department": row.get("department") or "",
        "created_at": row["created_at"].isoformat() if row.get("created_at") else None
    }


def build_last_six_months():
    today = date.today()
    months = []
    year = today.year
    month = today.month
    for offset in range(5, -1, -1):
        m = month - offset
        y = year
        while m <= 0:
            m += 12
            y -= 1
        d = date(y, m, 1)
        months.append((d.strftime("%Y-%m"), d.strftime("%b")))
    return months


# ==========================================
# HOME PAGE
# ==========================================

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/health", methods=["GET"])
def health_check():
    return jsonify({"status": "ok"}), 200


# ==========================================
# TEST DATABASE CONNECTION
# ==========================================

@app.route("/test-db")
@login_required
def test_db():
    connection = None
    try:
        connection = get_db_connection()
        return "Database connected successfully!"
    except mysql.connector.Error:
        app.logger.exception("Database connection test failed.")
        return "Database connection failed. Please contact the administrator.", 500
    finally:
        if connection and connection.is_connected():
            connection.close()


# ==========================================
# REGISTRATION PAGE
# ==========================================

@app.route("/register", methods=["GET", "POST"])
def register():

    if request.method == "POST":
        if not verify_csrf_token():
            flash("Invalid or expired form session. Please try again.", "error")
            return redirect(url_for("register"))

        full_name = (request.form.get("full_name") or "").strip()
        email = (request.form.get("email") or "").strip().lower()
        college_name = (request.form.get("college_name") or "").strip()
        department = (request.form.get("department") or "").strip()
        password = request.form.get("password") or ""
        confirm_password = request.form.get("confirm_password") or ""

        if not all([
            full_name,
            email,
            college_name,
            department,
            password,
            confirm_password
        ]):
            flash("Please fill in all fields.", "error")
            return redirect(url_for("register"))

        if len(full_name) < 2 or len(full_name) > 100:
            flash("Full name must be between 2 and 100 characters.", "error")
            return redirect(url_for("register"))

        if len(email) > 100 or not EMAIL_REGEX.match(email):
            flash("Please enter a valid email address.", "error")
            return redirect(url_for("register"))

        if len(college_name) < 2 or len(college_name) > 150:
            flash("College name must be between 2 and 150 characters.", "error")
            return redirect(url_for("register"))

        if len(department) < 2 or len(department) > 100:
            flash("Department must be between 2 and 100 characters.", "error")
            return redirect(url_for("register"))

        if len(password) < 8 or len(password) > 128:
            flash("Password must be between 8 and 128 characters.", "error")
            return redirect(url_for("register"))

        if password != confirm_password:
            flash("Passwords do not match!", "error")
            return redirect(url_for("register"))

        hashed_password = generate_password_hash(password)

        connection = None
        cursor = None

        try:

            connection = get_db_connection()
            cursor = connection.cursor()

            cursor.execute(
                "SELECT id FROM users WHERE email = %s",
                (email,)
            )

            existing_user = cursor.fetchone()

            if existing_user:
                flash("Email already registered. Please login.", "error")
                return redirect(url_for("register"))

            query = """
                INSERT INTO users
                (full_name, email, college_name, department, password_hash)
                VALUES (%s, %s, %s, %s, %s)
            """

            values = (
                full_name,
                email,
                college_name,
                department,
                hashed_password
            )

            cursor.execute(query, values)

            connection.commit()

            flash("Registration successful! Please login.", "success")

            return redirect(url_for("login"))

        except mysql.connector.Error:

            if connection:
                connection.rollback()

            app.logger.exception("Registration database error.")

            flash("Registration failed. Please try again.", "error")

            return redirect(url_for("register"))

        finally:

            if cursor:
                cursor.close()

            if connection and connection.is_connected():
                connection.close()

    return render_template("register.html")


# ==========================================
# LOGIN PAGE
# ==========================================

@app.route("/login", methods=["GET", "POST"])
def login():

    if request.method == "POST":
        if not verify_csrf_token():
            flash("Invalid or expired form session. Please try again.", "error")
            return redirect(url_for("login"))

        email = (request.form.get("email") or "").strip().lower()
        password = request.form.get("password") or ""
        remember_me = bool(request.form.get("remember_me"))

        if not email or not password:
            flash("Please enter email and password.", "error")
            return redirect(url_for("login"))

        connection = None
        cursor = None

        try:

            connection = get_db_connection()
            cursor = connection.cursor()

            cursor.execute(
                """
                SELECT id, full_name, password_hash
                FROM users
                WHERE email = %s
                """,
                (email,)
            )

            user = cursor.fetchone()

            if user and check_password_hash(user[2], password):
                session.clear()
                session.permanent = remember_me
                session["user_id"] = user[0]
                session["user_name"] = user[1]
                session["csrf_token"] = secrets.token_hex(32)

                flash("Login successful!", "success")

                return redirect(url_for("dashboard"))

            else:

                flash("Invalid email or password.", "error")

                return redirect(url_for("login"))

        except mysql.connector.Error:

            app.logger.exception("Login database error.")

            flash("Something went wrong. Please try again.", "error")

            return redirect(url_for("login"))

        finally:

            if cursor:
                cursor.close()

            if connection and connection.is_connected():
                connection.close()

    return render_template("login.html")


# ==========================================
# STUDENT DASHBOARD
# ==========================================

@app.route("/dashboard")
@login_required
def dashboard():
    connection = None
    cursor = None
    profile = {
        "full_name": session.get("user_name", "Student"),
        "email": "",
        "college_name": "",
        "department": ""
    }

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        fetched = get_student_profile(cursor, session["user_id"])
        if not fetched:
            session.clear()
            flash("Session expired. Please login again.", "error")
            return redirect(url_for("login"))
        profile = fetched
        session["user_name"] = profile["full_name"]
    except mysql.connector.Error:
        app.logger.exception("Dashboard profile error.")
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()

    return render_template(
        "dashboard.html",
        full_name=profile["full_name"],
        profile=profile,
        csrf_token=get_csrf_token()
    )


# ==========================================
# DASHBOARD DATA AGGREGATION API (STAGE 2)
# ==========================================

@app.route("/api/dashboard-data", methods=["GET"])
@login_required
def api_dashboard_data():
    user_id = session["user_id"]
    search_q = (request.args.get("search") or "").strip()
    status_filter = (request.args.get("status") or "All").strip()
    job_type_filter = (request.args.get("job_type") or "All").strip()

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        profile = get_student_profile(cursor, user_id)
        if not profile:
            return jsonify({"error": "Student profile not found."}), 404

        # All applications for dropdowns, stats, and analytics
        cursor.execute(
            """
            SELECT id, company_name, job_role, job_type, application_date,
                   application_status, job_description, job_link, created_at, updated_at
            FROM applications
            WHERE user_id = %s
            ORDER BY application_date DESC, id DESC
            """,
            (user_id,)
        )
        all_app_rows = cursor.fetchall()

        # Filtered applications query (parameterized)
        filter_sql = """
            SELECT id, company_name, job_role, job_type, application_date,
                   application_status, job_description, job_link, created_at, updated_at
            FROM applications
            WHERE user_id = %s
        """
        filter_params = [user_id]

        if status_filter != "All" and status_filter in ALLOWED_APP_STATUSES:
            filter_sql += " AND application_status = %s"
            filter_params.append(status_filter)

        if job_type_filter != "All" and job_type_filter in ALLOWED_JOB_TYPES:
            filter_sql += " AND job_type = %s"
            filter_params.append(job_type_filter)

        if search_q:
            like_pattern = f"%{search_q}%"
            filter_sql += " AND (company_name LIKE %s OR job_role LIKE %s OR job_type LIKE %s OR application_status LIKE %s)"
            filter_params.extend([like_pattern, like_pattern, like_pattern, like_pattern])

        filter_sql += " ORDER BY application_date DESC, id DESC"
        cursor.execute(filter_sql, tuple(filter_params))
        filtered_app_rows = cursor.fetchall()

        # Interviews (joined with applications for linked company/role)
        cursor.execute(
            """
            SELECT i.id, i.application_id, i.company_name, i.job_role,
                   i.interview_date, i.interview_time, i.interview_type,
                   i.interview_status, i.notes, i.created_at,
                   a.company_name AS linked_company, a.job_role AS linked_role
            FROM interviews i
            LEFT JOIN applications a
                ON i.application_id = a.id AND a.user_id = i.user_id
            WHERE i.user_id = %s
            ORDER BY i.interview_date ASC, i.interview_time ASC, i.id DESC
            """,
            (user_id,)
        )
        interview_rows = cursor.fetchall()
        interviews = [serialize_interview_row(r) for r in interview_rows]

        today_iso = date.today().isoformat()
        upcoming_interviews = [
            iv for iv in interviews
            if iv["interview_status"] == "Scheduled" and iv["interview_date"] >= today_iso
        ]

        # Real statistics from DB
        total_apps = len(all_app_rows)
        status_counts = {"Applied": 0, "Interview": 0, "Offer": 0, "Rejected": 0}
        type_counts = {"Internship": 0, "Full-Time": 0, "Co-op": 0, "Part-Time": 0}
        monthly_counts = {}

        for row in all_app_rows:
            st = row["application_status"]
            if st in status_counts:
                status_counts[st] += 1
            jt = row["job_type"]
            if jt in type_counts:
                type_counts[jt] += 1
            app_d = row["application_date"]
            if isinstance(app_d, date):
                ym = app_d.strftime("%Y-%m")
                monthly_counts[ym] = monthly_counts.get(ym, 0) + 1

        scheduled_interview_count = sum(
            1 for iv in interviews if iv["interview_status"] == "Scheduled"
        )

        stats = {
            "total_applications": total_apps,
            "interviews_scheduled": scheduled_interview_count,
            "offers_received": status_counts["Offer"],
            "rejections": status_counts["Rejected"]
        }

        def pct(part, whole):
            return round((part / whole) * 100) if whole > 0 else 0

        active_count = status_counts["Applied"] + status_counts["Interview"] + status_counts["Offer"]
        months_template = build_last_six_months()
        applications_over_time = [
            {"month": ym, "label": lbl, "count": monthly_counts.get(ym, 0)}
            for ym, lbl in months_template
        ]

        analytics = {
            "status_distribution": {
                "counts": status_counts,
                "percentages": {k: pct(v, total_apps) for k, v in status_counts.items()},
                "active_pipeline_pct": pct(active_count, total_apps)
            },
            "applications_over_time": applications_over_time,
            "by_job_type": {
                jt: {"count": cnt, "percentage": pct(cnt, total_apps)}
                for jt, cnt in type_counts.items()
            }
        }

        # Real notifications derived from DB rows
        notifications = []
        for iv in upcoming_interviews[:5]:
            notifications.append({
                "type": "interview",
                "title": f"{iv['company_name']} · {iv['interview_type']}",
                "meta": f"{iv['interview_date']} at {iv['interview_time']}"
            })

        scheduled_app_ids = {
            iv["application_id"] for iv in interviews
            if iv["application_id"] and iv["interview_status"] == "Scheduled"
        }
        for row in all_app_rows:
            if row["application_status"] == "Interview" and row["id"] not in scheduled_app_ids:
                notifications.append({
                    "type": "action",
                    "title": f"Schedule interview for {row['company_name']}",
                    "meta": f"{row['job_role']} · In Interview stage"
                })
            elif row["application_status"] == "Offer":
                notifications.append({
                    "type": "offer",
                    "title": f"Offer received from {row['company_name']}",
                    "meta": f"{row['job_role']} · Applied {row['application_date']}"
                })

        return jsonify({
            "profile": profile,
            "stats": stats,
            "analytics": analytics,
            "applications": [serialize_application_row(r) for r in filtered_app_rows],
            "application_options": [
                {
                    "id": r["id"],
                    "company_name": r["company_name"],
                    "job_role": r["job_role"],
                    "job_type": r["job_type"],
                    "application_status": r["application_status"],
                    "application_date": r["application_date"].isoformat() if isinstance(r["application_date"], date) else str(r["application_date"])
                }
                for r in all_app_rows
            ],
            "interviews": interviews,
            "upcoming_interviews": upcoming_interviews,
            "notifications": notifications[:8]
        })

    except mysql.connector.Error:
        app.logger.exception("Dashboard data fetch error.")
        return jsonify({"error": "Unable to load dashboard data from database."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()


# ==========================================
# APPLICATION MANAGEMENT ROUTES (CRUD)
# ==========================================

@app.route("/api/applications", methods=["GET", "POST"])
@login_required
def api_applications():
    user_id = session["user_id"]

    if request.method == "GET":
        search_q = (request.args.get("search") or "").strip()
        status_filter = (request.args.get("status") or "All").strip()
        job_type_filter = (request.args.get("job_type") or "All").strip()

        connection = None
        cursor = None
        try:
            connection = get_db_connection()
            cursor = connection.cursor(dictionary=True)

            sql = """
                SELECT id, company_name, job_role, job_type, application_date,
                       application_status, job_description, job_link, created_at, updated_at
                FROM applications
                WHERE user_id = %s
            """
            params = [user_id]

            if status_filter != "All" and status_filter in ALLOWED_APP_STATUSES:
                sql += " AND application_status = %s"
                params.append(status_filter)

            if job_type_filter != "All" and job_type_filter in ALLOWED_JOB_TYPES:
                sql += " AND job_type = %s"
                params.append(job_type_filter)

            if search_q:
                like_q = f"%{search_q}%"
                sql += " AND (company_name LIKE %s OR job_role LIKE %s OR job_type LIKE %s OR application_status LIKE %s)"
                params.extend([like_q, like_q, like_q, like_q])

            sql += " ORDER BY application_date DESC, id DESC"
            cursor.execute(sql, tuple(params))
            rows = cursor.fetchall()
            return jsonify({"applications": [serialize_application_row(r) for r in rows]})
        except mysql.connector.Error:
            app.logger.exception("Fetch applications error.")
            return jsonify({"error": "Failed to fetch applications."}), 500
        finally:
            if cursor:
                cursor.close()
            if connection and connection.is_connected():
                connection.close()

    return create_application_handler(user_id)


@csrf_protected
def create_application_handler(user_id):
    data = request.get_json(silent=True) or {}
    company_name = (data.get("company_name") or "").strip()
    job_role = (data.get("job_role") or "").strip()
    job_type = (data.get("job_type") or "Internship").strip()
    app_date = validate_date_str(data.get("application_date"))
    app_status = (data.get("application_status") or "Applied").strip()
    job_description = (data.get("job_description") or "").strip()
    job_link = validate_optional_url(data.get("job_link") or "")

    if not company_name or len(company_name) > 150:
        return jsonify({"error": "Company name is required (max 150 characters)."}), 400
    if not job_role or len(job_role) > 150:
        return jsonify({"error": "Job role is required (max 150 characters)."}), 400
    if job_type not in ALLOWED_JOB_TYPES:
        return jsonify({"error": "Invalid job type selected."}), 400
    if app_date is None:
        return jsonify({"error": "Valid application date (YYYY-MM-DD) is required."}), 400
    if app_status not in ALLOWED_APP_STATUSES:
        return jsonify({"error": "Invalid application status selected."}), 400
    if len(job_description) > 5000:
        return jsonify({"error": "Job description must be 5000 characters or fewer."}), 400
    if job_link is None:
        return jsonify({"error": "Job link must start with http:// or https:// (max 500 chars)."}), 400

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            INSERT INTO applications
            (user_id, company_name, job_role, job_type, application_date, application_status, job_description, job_link)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (user_id, company_name, job_role, job_type, app_date, app_status, job_description or None, job_link or None)
        )
        connection.commit()
        new_id = cursor.lastrowid
        cursor.execute(
            """
            SELECT id, company_name, job_role, job_type, application_date,
                   application_status, job_description, job_link, created_at, updated_at
            FROM applications
            WHERE id = %s AND user_id = %s
            """,
            (new_id, user_id)
        )
        created = cursor.fetchone()
        return jsonify({"message": "Application added successfully.", "application": serialize_application_row(created)}), 201
    except mysql.connector.Error:
        if connection:
            connection.rollback()
        app.logger.exception("Create application error.")
        return jsonify({"error": "Database error while creating application."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()


@app.route("/api/applications/<int:app_id>", methods=["PUT", "DELETE"])
@login_required
@csrf_protected
def api_application_detail(app_id):
    user_id = session["user_id"]
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # Verify ownership before modifying or deleting
        cursor.execute(
            "SELECT id FROM applications WHERE id = %s AND user_id = %s",
            (app_id, user_id)
        )
        existing = cursor.fetchone()
        if not existing:
            return jsonify({"error": "Application not found or access denied."}), 404

        if request.method == "DELETE":
            cursor.execute(
                "DELETE FROM applications WHERE id = %s AND user_id = %s",
                (app_id, user_id)
            )
            connection.commit()
            return jsonify({"message": "Application deleted successfully."})

        data = request.get_json(silent=True) or {}
        company_name = (data.get("company_name") or "").strip()
        job_role = (data.get("job_role") or "").strip()
        job_type = (data.get("job_type") or "").strip()
        app_date = validate_date_str(data.get("application_date"))
        app_status = (data.get("application_status") or "").strip()
        job_description = (data.get("job_description") or "").strip()
        job_link = validate_optional_url(data.get("job_link") or "")

        if not company_name or len(company_name) > 150:
            return jsonify({"error": "Company name is required (max 150 characters)."}), 400
        if not job_role or len(job_role) > 150:
            return jsonify({"error": "Job role is required (max 150 characters)."}), 400
        if job_type not in ALLOWED_JOB_TYPES:
            return jsonify({"error": "Invalid job type selected."}), 400
        if app_date is None:
            return jsonify({"error": "Valid application date (YYYY-MM-DD) is required."}), 400
        if app_status not in ALLOWED_APP_STATUSES:
            return jsonify({"error": "Invalid application status selected."}), 400
        if len(job_description) > 5000:
            return jsonify({"error": "Job description must be 5000 characters or fewer."}), 400
        if job_link is None:
            return jsonify({"error": "Job link must start with http:// or https:// (max 500 chars)."}), 400

        cursor.execute(
            """
            UPDATE applications
            SET company_name = %s,
                job_role = %s,
                job_type = %s,
                application_date = %s,
                application_status = %s,
                job_description = %s,
                job_link = %s
            WHERE id = %s AND user_id = %s
            """,
            (company_name, job_role, job_type, app_date, app_status, job_description or None, job_link or None, app_id, user_id)
        )
        connection.commit()
        cursor.execute(
            """
            SELECT id, company_name, job_role, job_type, application_date,
                   application_status, job_description, job_link, created_at, updated_at
            FROM applications
            WHERE id = %s AND user_id = %s
            """,
            (app_id, user_id)
        )
        updated = cursor.fetchone()
        return jsonify({"message": "Application updated successfully.", "application": serialize_application_row(updated)})

    except mysql.connector.Error:
        if connection:
            connection.rollback()
        app.logger.exception("Application detail update/delete error.")
        return jsonify({"error": "Database error while updating application."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()


# ==========================================
# INTERVIEW MANAGEMENT ROUTES (CRUD)
# ==========================================

@app.route("/api/interviews", methods=["GET", "POST"])
@login_required
def api_interviews():
    user_id = session["user_id"]

    if request.method == "GET":
        connection = None
        cursor = None
        try:
            connection = get_db_connection()
            cursor = connection.cursor(dictionary=True)
            cursor.execute(
                """
                SELECT i.id, i.application_id, i.company_name, i.job_role,
                       i.interview_date, i.interview_time, i.interview_type,
                       i.interview_status, i.notes, i.created_at,
                       a.company_name AS linked_company, a.job_role AS linked_role
                FROM interviews i
                LEFT JOIN applications a
                    ON i.application_id = a.id AND a.user_id = i.user_id
                WHERE i.user_id = %s
                ORDER BY i.interview_date ASC, i.interview_time ASC
                """,
                (user_id,)
            )
            rows = cursor.fetchall()
            return jsonify({"interviews": [serialize_interview_row(r) for r in rows]})
        except mysql.connector.Error:
            app.logger.exception("Fetch interviews error.")
            return jsonify({"error": "Failed to fetch interviews."}), 500
        finally:
            if cursor:
                cursor.close()
            if connection and connection.is_connected():
                connection.close()

    return create_interview_handler(user_id)


@csrf_protected
def create_interview_handler(user_id):
    data = request.get_json(silent=True) or {}
    raw_app_id = data.get("application_id")
    company_name = (data.get("company_name") or "").strip()
    job_role = (data.get("job_role") or "").strip()
    int_date = validate_date_str(data.get("interview_date"))
    int_time = validate_time_str(data.get("interview_time"))
    int_type = (data.get("interview_type") or "Technical Round").strip()
    int_status = (data.get("interview_status") or "Scheduled").strip()
    notes = (data.get("notes") or "").strip()

    if int_date is None:
        return jsonify({"error": "Valid interview date (YYYY-MM-DD) is required."}), 400
    if int_time is None:
        return jsonify({"error": "Valid interview time (HH:MM) is required."}), 400
    if not int_type or len(int_type) > 80:
        return jsonify({"error": "Interview type is required (max 80 characters)."}), 400
    if int_status not in ALLOWED_INTERVIEW_STATUSES:
        return jsonify({"error": "Invalid interview status selected."}), 400
    if len(notes) > 2000:
        return jsonify({"error": "Notes must be 2000 characters or fewer."}), 400

    app_id = None
    if raw_app_id not in (None, "", 0, "0"):
        try:
            app_id = int(raw_app_id)
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid application reference."}), 400

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        if app_id is not None:
            cursor.execute(
                "SELECT id, company_name, job_role FROM applications WHERE id = %s AND user_id = %s",
                (app_id, user_id)
            )
            linked = cursor.fetchone()
            if not linked:
                return jsonify({"error": "Linked application not found or access denied."}), 404
            company_name = linked["company_name"]
            job_role = linked["job_role"]
        else:
            if not company_name or len(company_name) > 150:
                return jsonify({"error": "Select an application or enter a company name."}), 400
            if not job_role or len(job_role) > 150:
                return jsonify({"error": "Select an application or enter a job role."}), 400

        cursor.execute(
            """
            INSERT INTO interviews
            (user_id, application_id, company_name, job_role, interview_date, interview_time, interview_type, interview_status, notes)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (user_id, app_id, company_name, job_role, int_date, int_time, int_type, int_status, notes or None)
        )
        connection.commit()
        new_id = cursor.lastrowid
        cursor.execute(
            """
            SELECT i.id, i.application_id, i.company_name, i.job_role,
                   i.interview_date, i.interview_time, i.interview_type,
                   i.interview_status, i.notes, i.created_at,
                   a.company_name AS linked_company, a.job_role AS linked_role
            FROM interviews i
            LEFT JOIN applications a
                ON i.application_id = a.id AND a.user_id = i.user_id
            WHERE i.id = %s AND i.user_id = %s
            """,
            (new_id, user_id)
        )
        created = cursor.fetchone()
        return jsonify({"message": "Interview scheduled successfully.", "interview": serialize_interview_row(created)}), 201

    except mysql.connector.Error:
        if connection:
            connection.rollback()
        app.logger.exception("Create interview error.")
        return jsonify({"error": "Database error while scheduling interview."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()


@app.route("/api/interviews/<int:interview_id>", methods=["PUT", "DELETE"])
@login_required
@csrf_protected
def api_interview_detail(interview_id):
    user_id = session["user_id"]
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            "SELECT id FROM interviews WHERE id = %s AND user_id = %s",
            (interview_id, user_id)
        )
        existing = cursor.fetchone()
        if not existing:
            return jsonify({"error": "Interview not found or access denied."}), 404

        if request.method == "DELETE":
            cursor.execute(
                "DELETE FROM interviews WHERE id = %s AND user_id = %s",
                (interview_id, user_id)
            )
            connection.commit()
            return jsonify({"message": "Interview deleted successfully."})

        data = request.get_json(silent=True) or {}
        raw_app_id = data.get("application_id")
        company_name = (data.get("company_name") or "").strip()
        job_role = (data.get("job_role") or "").strip()
        int_date = validate_date_str(data.get("interview_date"))
        int_time = validate_time_str(data.get("interview_time"))
        int_type = (data.get("interview_type") or "").strip()
        int_status = (data.get("interview_status") or "").strip()
        notes = (data.get("notes") or "").strip()

        if int_date is None:
            return jsonify({"error": "Valid interview date (YYYY-MM-DD) is required."}), 400
        if int_time is None:
            return jsonify({"error": "Valid interview time (HH:MM) is required."}), 400
        if not int_type or len(int_type) > 80:
            return jsonify({"error": "Interview type is required (max 80 characters)."}), 400
        if int_status not in ALLOWED_INTERVIEW_STATUSES:
            return jsonify({"error": "Invalid interview status selected."}), 400
        if len(notes) > 2000:
            return jsonify({"error": "Notes must be 2000 characters or fewer."}), 400

        app_id = None
        if raw_app_id not in (None, "", 0, "0"):
            try:
                app_id = int(raw_app_id)
            except (TypeError, ValueError):
                return jsonify({"error": "Invalid application reference."}), 400

        if app_id is not None:
            cursor.execute(
                "SELECT id, company_name, job_role FROM applications WHERE id = %s AND user_id = %s",
                (app_id, user_id)
            )
            linked = cursor.fetchone()
            if not linked:
                return jsonify({"error": "Linked application not found or access denied."}), 404
            company_name = linked["company_name"]
            job_role = linked["job_role"]
        else:
            if not company_name or len(company_name) > 150:
                return jsonify({"error": "Select an application or enter a company name."}), 400
            if not job_role or len(job_role) > 150:
                return jsonify({"error": "Select an application or enter a job role."}), 400

        cursor.execute(
            """
            UPDATE interviews
            SET application_id = %s,
                company_name = %s,
                job_role = %s,
                interview_date = %s,
                interview_time = %s,
                interview_type = %s,
                interview_status = %s,
                notes = %s
            WHERE id = %s AND user_id = %s
            """,
            (app_id, company_name, job_role, int_date, int_time, int_type, int_status, notes or None, interview_id, user_id)
        )
        connection.commit()
        cursor.execute(
            """
            SELECT i.id, i.application_id, i.company_name, i.job_role,
                   i.interview_date, i.interview_time, i.interview_type,
                   i.interview_status, i.notes, i.created_at,
                   a.company_name AS linked_company, a.job_role AS linked_role
            FROM interviews i
            LEFT JOIN applications a
                ON i.application_id = a.id AND a.user_id = i.user_id
            WHERE i.id = %s AND i.user_id = %s
            """,
            (interview_id, user_id)
        )
        updated = cursor.fetchone()
        return jsonify({"message": "Interview updated successfully.", "interview": serialize_interview_row(updated)})

    except mysql.connector.Error:
        if connection:
            connection.rollback()
        app.logger.exception("Interview detail update/delete error.")
        return jsonify({"error": "Database error while updating interview."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()


# ==========================================
# STUDENT PROFILE ROUTES
# ==========================================

@app.route("/api/profile", methods=["GET", "PUT"])
@login_required
def api_profile():
    user_id = session["user_id"]

    if request.method == "GET":
        connection = None
        cursor = None
        try:
            connection = get_db_connection()
            cursor = connection.cursor(dictionary=True)
            profile = get_student_profile(cursor, user_id)
            if not profile:
                return jsonify({"error": "Profile not found."}), 404
            return jsonify({"profile": profile})
        except mysql.connector.Error:
            app.logger.exception("Profile fetch error.")
            return jsonify({"error": "Failed to fetch profile."}), 500
        finally:
            if cursor:
                cursor.close()
            if connection and connection.is_connected():
                connection.close()

    return update_profile_handler(user_id)


@csrf_protected
def update_profile_handler(user_id):
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    college_name = (data.get("college_name") or "").strip()
    department = (data.get("department") or "").strip()

    if not full_name or len(full_name) < 2 or len(full_name) > 100:
        return jsonify({"error": "Full name must be between 2 and 100 characters."}), 400
    if len(college_name) > 150:
        return jsonify({"error": "College name must be 150 characters or fewer."}), 400
    if len(department) > 100:
        return jsonify({"error": "Department must be 100 characters or fewer."}), 400

    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute(
            """
            UPDATE users
            SET full_name = %s,
                college_name = %s,
                department = %s
            WHERE id = %s
            """,
            (full_name, college_name or None, department or None, user_id)
        )
        connection.commit()
        session["user_name"] = full_name
        profile = get_student_profile(cursor, user_id)
        return jsonify({"message": "Profile updated successfully.", "profile": profile})
    except mysql.connector.Error:
        if connection:
            connection.rollback()
        app.logger.exception("Profile update error.")
        return jsonify({"error": "Failed to update profile."}), 500
    finally:
        if cursor:
            cursor.close()
        if connection and connection.is_connected():
            connection.close()


# ==========================================
# LOGOUT
# ==========================================

@app.route("/logout")
def logout():

    session.clear()

    flash("You have been logged out successfully.", "success")

    return redirect(url_for("login"))


# ==========================================
# RUN APPLICATION
# ==========================================

if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("PORT", os.getenv("FLASK_PORT", "5000")))
    debug_mode = not IS_PRODUCTION and os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(host=host, port=port, debug=debug_mode)