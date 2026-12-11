/* ==========================================================================
   CareerTrack — Student Dashboard Frontend Script (Stage 2 Live MySQL Integration)
   Connects every dashboard component to Flask APIs with CSRF protection.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
    if (window.lucide && typeof window.lucide.createIcons === "function") {
        window.lucide.createIcons();
    }

    initCurrentDateAndAvatar();
    initSidebarNavigation();
    initDropdowns();
    initSearchShortcut();
    initCareerTips();
    initCalendarControls();
    initFiltersAndSearch();
    initModalsAndForms();
    loadDashboardData();
});

/* --------------------------------------------------------------------------
   1. APPLICATION STATE & HELPERS
   -------------------------------------------------------------------------- */
const DashboardState = {
    applications: [],
    applicationOptions: [],
    interviews: [],
    upcomingInterviews: [],
    notifications: [],
    profile: null,
    stats: {
        total_applications: 0,
        interviews_scheduled: 0,
        offers_received: 0,
        rejections: 0
    },
    analytics: null,
    filters: {
        search: "",
        status: "All",
        job_type: "All"
    },
    activeSection: "dashboard",
    calendar: {
        year: new Date().getFullYear(),
        month: new Date().getMonth(),
        selectedDate: toLocalIsoDate(new Date())
    },
    pendingDelete: null,
    tipIndex: 0,
    autoFilteredInternship: false,
    isLoading: true
};

const CAREER_TIPS = [
    {
        category: "Resume Optimization",
        quote: "Quantify your academic and internship projects with measurable outcomes—such as latency reduced, users served, or test coverage improved."
    },
    {
        category: "Interview Preparation",
        quote: "Structure behavioral answers using the STAR method (Situation, Task, Action, Result) and keep 3 crisp project stories ready."
    },
    {
        category: "Follow-Up Etiquette",
        quote: "Send a concise thank-you note within 24 hours of every interview, referencing one specific technical topic you discussed."
    },
    {
        category: "Portfolio Strategy",
        quote: "Pin your top 3 repositories with live demos and clear READMEs before applying to summer internship cohorts."
    }
];

function toLocalIsoDate(d) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function getCsrfToken() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute("content") || "" : "";
}

function escapeHtml(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function getCompanyInitials(name) {
    const words = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return (words[0] || "CT").slice(0, 2).toUpperCase();
}

function getCompanyGradient(name) {
    const palette = [
        "linear-gradient(135deg, #8b5cf6, #3b82f6)",
        "linear-gradient(135deg, #6366f1, #38bdf8)",
        "linear-gradient(135deg, #10b981, #06b6d4)",
        "linear-gradient(135deg, #a855f7, #ec4899)",
        "linear-gradient(135deg, #f59e0b, #ef4444)"
    ];
    let hash = 0;
    const text = String(name || "");
    for (let i = 0; i < text.length; i++) {
        hash = (hash * 31 + text.charCodeAt(i)) % palette.length;
    }
    return palette[Math.abs(hash) % palette.length];
}

function showToast(message, variant = "success") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast-item ${variant === "error" ? "is-error" : "is-success"}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3600);
}

function setButtonLoading(button, isLoading, loadingLabel = "Saving...") {
    if (!button) return;
    if (isLoading) {
        button.dataset.originalText = button.textContent;
        button.textContent = loadingLabel;
        button.disabled = true;
    } else {
        if (button.dataset.originalText) {
            button.textContent = button.dataset.originalText;
            delete button.dataset.originalText;
        }
        button.disabled = false;
    }
}

function setInitialLoadingUI(loading) {
    DashboardState.isLoading = loading;
    const emptyTitle = document.getElementById("applicationsEmptyTitle");
    const emptyDesc = document.getElementById("applicationsEmptyDesc");
    if (loading && emptyTitle && emptyDesc) {
        emptyTitle.textContent = "Loading workspace...";
        emptyDesc.textContent = "Fetching your applications, interviews, and analytics from MySQL.";
    }
}

async function apiFetch(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = { ...(options.headers || {}) };

    if (method !== "GET" && method !== "HEAD") {
        headers["X-CSRF-Token"] = getCsrfToken();
        if (options.body && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
        }
    }

    const response = await fetch(url, {
        credentials: "same-origin",
        ...options,
        method,
        headers
    });

    if (response.status === 401) {
        window.location.href = "/login";
        throw new Error("Session expired.");
    }

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(payload.error || "Request failed.");
    }
    return payload;
}

/* --------------------------------------------------------------------------
   2. INITIAL DATE & AVATAR
   -------------------------------------------------------------------------- */
function initCurrentDateAndAvatar() {
    const dateEl = document.getElementById("currentDateText");
    if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "short",
            day: "numeric",
            year: "numeric"
        });
    }
    updateAvatarInitials();
}

function updateAvatarInitials() {
    const avatarEl = document.getElementById("profileAvatar");
    const nameEl = document.getElementById("studentNameValue");
    if (!avatarEl || !nameEl) return;

    const parts = nameEl.textContent.trim().split(/\s+/).filter(Boolean);
    const initials =
        parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`
            : (nameEl.textContent.trim().slice(0, 2) || "CT");
    avatarEl.textContent = initials.toUpperCase();
}

/* --------------------------------------------------------------------------
   3. SIDEBAR, DRAWER & VIEW NAVIGATION
   -------------------------------------------------------------------------- */
function initSidebarNavigation() {
    const shell = document.getElementById("dashShell");
    const collapseBtn = document.getElementById("sidebarCollapseBtn");
    const mobileMenuBtn = document.getElementById("mobileMenuBtn");
    const backdrop = document.getElementById("sidebarBackdrop");
    const navItems = document.querySelectorAll("[data-nav-section]");
    const segmentedBtns = document.querySelectorAll("[data-segment-target]");

    if (collapseBtn && shell) {
        collapseBtn.addEventListener("click", () => {
            shell.classList.toggle("is-sidebar-collapsed");
            const collapsed = shell.classList.contains("is-sidebar-collapsed");
            collapseBtn.setAttribute("aria-expanded", String(!collapsed));
        });
    }

    function closeMobileDrawer() {
        if (shell) shell.classList.remove("is-mobile-open");
    }

    if (mobileMenuBtn && shell) {
        mobileMenuBtn.addEventListener("click", () => {
            shell.classList.toggle("is-mobile-open");
        });
    }

    if (backdrop) {
        backdrop.addEventListener("click", closeMobileDrawer);
    }

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            closeMobileDrawer();
            closeAllDropdowns();
            closeAllModals();
        }
    });

    function activateSection(sectionKey) {
        DashboardState.activeSection = sectionKey;

        navItems.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.navSection === sectionKey);
        });
        segmentedBtns.forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.segmentTarget === sectionKey);
        });

        const blocks = document.querySelectorAll("[data-section-block]");
        blocks.forEach((block) => {
            const groups = (block.dataset.sectionBlock || "").split(",");
            if (sectionKey === "dashboard") {
                block.hidden = groups.includes("standalone-only");
            } else {
                block.hidden = !groups.includes(sectionKey);
            }
        });

        const jobTypeSelect = document.getElementById("jobTypeFilterSelect");
        if (sectionKey === "internships") {
            if (DashboardState.filters.job_type !== "Internship") {
                DashboardState.autoFilteredInternship = true;
                DashboardState.filters.job_type = "Internship";
                if (jobTypeSelect) jobTypeSelect.value = "Internship";
                loadDashboardData();
            }
        } else if (
            DashboardState.autoFilteredInternship &&
            (sectionKey === "dashboard" || sectionKey === "applications")
        ) {
            DashboardState.autoFilteredInternship = false;
            DashboardState.filters.job_type = "All";
            if (jobTypeSelect) jobTypeSelect.value = "All";
            loadDashboardData();
        }

        renderInterviews();
        closeMobileDrawer();
        closeAllDropdowns();
    }

    navItems.forEach((btn) => {
        btn.addEventListener("click", () => activateSection(btn.dataset.navSection));
    });

    segmentedBtns.forEach((btn) => {
        btn.addEventListener("click", () => activateSection(btn.dataset.segmentTarget));
    });
}

/* --------------------------------------------------------------------------
   4. DROPDOWNS & SEARCH SHORTCUT
   -------------------------------------------------------------------------- */
function closeAllDropdowns() {
    document.querySelectorAll(".dropdown-menu.is-open").forEach((menu) => {
        menu.classList.remove("is-open");
    });
    document.querySelectorAll("[data-dropdown-toggle]").forEach((btn) => {
        btn.setAttribute("aria-expanded", "false");
    });
}

function initDropdowns() {
    document.querySelectorAll("[data-dropdown-toggle]").forEach((trigger) => {
        trigger.addEventListener("click", (event) => {
            event.stopPropagation();
            const targetId = trigger.getAttribute("data-dropdown-toggle");
            const menu = document.getElementById(targetId);
            if (!menu) return;

            const willOpen = !menu.classList.contains("is-open");
            closeAllDropdowns();
            if (willOpen) {
                menu.classList.add("is-open");
                trigger.setAttribute("aria-expanded", "true");
            }
        });
    });

    document.addEventListener("click", (event) => {
        if (!event.target.closest(".dropdown-wrap")) {
            closeAllDropdowns();
        }
    });
}

function initSearchShortcut() {
    const searchInput = document.getElementById("dashboardSearchInput");
    if (!searchInput) return;

    document.addEventListener("keydown", (event) => {
        const tag = document.activeElement?.tagName;
        if (event.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
            event.preventDefault();
            searchInput.focus();
        }
    });
}

/* --------------------------------------------------------------------------
   5. SEARCH, STATUS & JOB TYPE FILTERS + LIVE DATA FETCH
   -------------------------------------------------------------------------- */
function initFiltersAndSearch() {
    const searchInput = document.getElementById("dashboardSearchInput");
    const statusChips = document.querySelectorAll("[data-status-filter]");
    const jobTypeSelect = document.getElementById("jobTypeFilterSelect");

    let searchTimer = null;
    if (searchInput) {
        searchInput.addEventListener("input", () => {
            DashboardState.filters.search = searchInput.value.trim();
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                loadApplicationsOnly();
            }, 220);
        });
    }

    statusChips.forEach((chip) => {
        chip.addEventListener("click", () => {
            DashboardState.filters.status = chip.dataset.statusFilter;
            statusChips.forEach((c) => c.classList.toggle("is-active", c === chip));
            loadApplicationsOnly();
        });
    });

    if (jobTypeSelect) {
        jobTypeSelect.addEventListener("change", () => {
            DashboardState.autoFilteredInternship = false;
            DashboardState.filters.job_type = jobTypeSelect.value;
            loadApplicationsOnly();
        });
    }
}

function buildFilterQuery() {
    const params = new URLSearchParams();
    if (DashboardState.filters.search) params.set("search", DashboardState.filters.search);
    if (DashboardState.filters.status !== "All") params.set("status", DashboardState.filters.status);
    if (DashboardState.filters.job_type !== "All") params.set("job_type", DashboardState.filters.job_type);
    const qs = params.toString();
    return qs ? `?${qs}` : "";
}

async function loadApplicationsOnly() {
    try {
        const data = await apiFetch(`/api/applications${buildFilterQuery()}`);
        DashboardState.applications = data.applications || [];
        renderApplicationsTable();
    } catch (err) {
        showToast(err.message || "Failed to filter applications.", "error");
    }
}

async function loadDashboardData() {
    if (DashboardState.profile === null) {
        setInitialLoadingUI(true);
    }
    try {
        const data = await apiFetch(`/api/dashboard-data${buildFilterQuery()}`);
        DashboardState.isLoading = false;
        DashboardState.profile = data.profile || null;
        DashboardState.stats = data.stats || DashboardState.stats;
        DashboardState.analytics = data.analytics || null;
        DashboardState.applications = data.applications || [];
        DashboardState.applicationOptions = data.application_options || [];
        DashboardState.interviews = data.interviews || [];
        DashboardState.upcomingInterviews = data.upcoming_interviews || [];
        DashboardState.notifications = data.notifications || [];

        renderProfile();
        renderStats();
        renderAnalytics();
        renderApplicationsTable();
        renderInterviews();
        renderCalendar();
        renderNotifications();
        renderCompaniesPanel();
        populateInterviewApplicationDropdown();
    } catch (err) {
        DashboardState.isLoading = false;
        renderApplicationsTable();
        showToast(err.message || "Unable to load dashboard data.", "error");
    }
}

/* --------------------------------------------------------------------------
   6. RENDERING FUNCTIONS (ALL DRIVEN BY MYSQL DATA)
   -------------------------------------------------------------------------- */
function renderProfile() {
    const p = DashboardState.profile;
    if (!p) return;

    const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };

    setText("studentNameValue", p.full_name || "Student");
    setText("heroStudentName", p.full_name || "Student");
    setText("studentRoleSub", p.department || "Student Workspace");
    setText("sidebarCollegeText", p.college_name || "Student Workspace");
    setText("sidebarDeptText", p.department || "CareerTrack Account");
    setText("profileViewName", p.full_name || "Not specified");
    setText("profileViewEmail", p.email || "Not specified");
    setText("profileViewCollege", p.college_name || "Not specified");
    setText("profileViewDepartment", p.department || "Not specified");

    updateAvatarInitials();
}

function renderStats() {
    const s = DashboardState.stats;
    const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = String(val ?? 0);
    };

    setText("statTotalApps", s.total_applications);
    setText("statInterviews", s.interviews_scheduled);
    setText("statOffers", s.offers_received);
    setText("statRejections", s.rejections);
    setText("navAppCount", s.total_applications);

    const nextIv = DashboardState.upcomingInterviews[0];
    setText(
        "statInterviewsSub",
        nextIv ? `Next: ${nextIv.interview_date}` : "None scheduled"
    );
}

function renderApplicationsTable() {
    const tbody = document.getElementById("applicationsTableBody");
    const tableWrap = document.getElementById("applicationsTableWrap");
    const emptyState = document.getElementById("applicationsEmptyState");
    const emptyTitle = document.getElementById("applicationsEmptyTitle");
    const emptyDesc = document.getElementById("applicationsEmptyDesc");

    if (!tbody || !tableWrap || !emptyState) return;

    const apps = DashboardState.applications;
    if (apps.length === 0) {
        tbody.innerHTML = "";
        tableWrap.hidden = true;
        emptyState.hidden = false;
        const hasFilters =
            DashboardState.filters.search ||
            DashboardState.filters.status !== "All" ||
            DashboardState.filters.job_type !== "All";
        if (emptyTitle && emptyDesc) {
            emptyTitle.textContent = hasFilters
                ? "No matching applications"
                : "No applications tracked yet";
            emptyDesc.textContent = hasFilters
                ? "Try clearing or adjusting your search query, status chip, or job type filter."
                : "Start logging your job and internship applications to track statuses, links, and offers in one place.";
        }
        return;
    }

    tableWrap.hidden = false;
    emptyState.hidden = true;

    const statusClassMap = {
        Applied: "status-applied",
        Interview: "status-interview",
        Offer: "status-offer",
        Rejected: "status-rejected"
    };

    tbody.innerHTML = apps
        .map((item) => {
            const safeCompany = escapeHtml(item.company_name);
            const safeRole = escapeHtml(item.job_role);
            const safeDate = escapeHtml(item.application_date);
            const safeType = escapeHtml(item.job_type);
            const safeStatus = escapeHtml(item.application_status);
            const initials = escapeHtml(getCompanyInitials(item.company_name));
            const grad = getCompanyGradient(item.company_name);

            return `
                <tr>
                    <td>
                        <div class="company-cell">
                            <span class="company-logo" style="background: ${grad}">${initials}</span>
                            <div>
                                <span class="company-name">${safeCompany}</span>
                                <span class="company-location">${item.job_link ? "Posting linked" : "No link attached"}</span>
                            </div>
                        </div>
                    </td>
                    <td class="role-cell">${safeRole}</td>
                    <td class="date-cell">${safeDate}</td>
                    <td><span class="type-pill">${safeType}</span></td>
                    <td><span class="status-pill ${statusClassMap[item.application_status] || "status-applied"}">${safeStatus}</span></td>
                    <td>
                        <div class="table-actions">
                            <button type="button" class="action-icon-btn" data-tooltip="View Details" data-view-app="${item.id}" aria-label="View ${safeCompany}">
                                <i data-lucide="eye"></i>
                            </button>
                            <button type="button" class="action-icon-btn" data-tooltip="Edit Application" data-edit-app="${item.id}" aria-label="Edit ${safeCompany}">
                                <i data-lucide="pencil"></i>
                            </button>
                            <button type="button" class="action-icon-btn danger" data-tooltip="Delete Application" data-delete-app="${item.id}" aria-label="Delete ${safeCompany}">
                                <i data-lucide="trash-2"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        })
        .join("");

    if (window.lucide && typeof window.lucide.createIcons === "function") {
        window.lucide.createIcons();
    }
}

function renderInterviews() {
    const listEl = document.getElementById("upcomingInterviewsList");
    const emptyEl = document.getElementById("interviewsEmptyState");
    if (!listEl || !emptyEl) return;

    const items =
        DashboardState.activeSection === "interviews"
            ? DashboardState.interviews
            : DashboardState.upcomingInterviews;

    if (items.length === 0) {
        listEl.innerHTML = "";
        listEl.hidden = true;
        emptyEl.hidden = false;
        return;
    }

    listEl.hidden = false;
    emptyEl.hidden = true;

    listEl.innerHTML = items
        .map((iv) => {
            const parts = String(iv.interview_date || "").split("-");
            const monthIdx = parts.length === 3 ? parseInt(parts[1], 10) - 1 : 0;
            const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
            const monthLabel = monthNames[monthIdx] || "---";
            const dayLabel = parts[2] || "--";

            return `
                <article class="interview-card">
                    <div class="interview-left">
                        <div class="interview-date-box">
                            <span class="interview-month">${monthLabel}</span>
                            <span class="interview-day">${escapeHtml(dayLabel)}</span>
                        </div>
                        <div class="interview-info">
                            <h4 class="interview-role">${escapeHtml(iv.job_role)}</h4>
                            <p class="interview-company">${escapeHtml(iv.company_name)} · ${escapeHtml(iv.interview_status)}</p>
                            <div class="interview-meta-row">
                                <span class="interview-meta-item">
                                    <i data-lucide="clock"></i>
                                    ${escapeHtml(iv.interview_time)}
                                </span>
                                <span class="interview-meta-item">
                                    <i data-lucide="calendar"></i>
                                    ${escapeHtml(iv.interview_date)}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="interview-right">
                        <span class="interview-round-badge">${escapeHtml(iv.interview_type)}</span>
                        <div class="interview-actions">
                            <button type="button" class="action-icon-btn" data-tooltip="Edit Interview" data-edit-interview="${iv.id}" aria-label="Edit interview">
                                <i data-lucide="pencil"></i>
                            </button>
                            <button type="button" class="action-icon-btn danger" data-tooltip="Delete Interview" data-delete-interview="${iv.id}" aria-label="Delete interview">
                                <i data-lucide="trash-2"></i>
                            </button>
                        </div>
                    </div>
                </article>
            `;
        })
        .join("");

    if (window.lucide && typeof window.lucide.createIcons === "function") {
        window.lucide.createIcons();
    }
}

function renderNotifications() {
    const listEl = document.getElementById("notificationsList");
    const countTag = document.getElementById("notifCountTag");
    const unreadDot = document.getElementById("notifUnreadDot");
    if (!listEl) return;

    const items = DashboardState.notifications;
    if (countTag) countTag.textContent = `${items.length} active`;
    if (unreadDot) unreadDot.hidden = items.length === 0;

    if (items.length === 0) {
        listEl.innerHTML = `<p class="notif-empty-text">No upcoming interview or pipeline alerts.</p>`;
        return;
    }

    listEl.innerHTML = items
        .map((n) => {
            const dotClass =
                n.type === "offer" ? "emerald" : n.type === "action" ? "cyan" : "purple";
            return `
                <div class="notif-item">
                    <span class="notif-dot-badge ${dotClass}"></span>
                    <div>
                        <p class="notif-title">${escapeHtml(n.title)}</p>
                        <p class="notif-time">${escapeHtml(n.meta)}</p>
                    </div>
                </div>
            `;
        })
        .join("");
}

function renderCompaniesPanel() {
    const grid = document.getElementById("companiesPanelGrid");
    const emptyEl = document.getElementById("companiesEmptyState");
    if (!grid || !emptyEl) return;

    const byCompany = new Map();
    DashboardState.applicationOptions.forEach((app) => {
        if (!byCompany.has(app.company_name)) {
            byCompany.set(app.company_name, []);
        }
        byCompany.get(app.company_name).push(app);
    });

    if (byCompany.size === 0) {
        grid.innerHTML = "";
        emptyEl.hidden = false;
        return;
    }

    emptyEl.hidden = true;
    grid.innerHTML = Array.from(byCompany.entries())
        .map(([company, roles]) => {
            const latest = roles[0];
            return `
                <div class="info-tile">
                    <p class="info-tile-label">${escapeHtml(company)} · ${roles.length} application${roles.length > 1 ? "s" : ""}</p>
                    <p class="info-tile-value">${escapeHtml(latest.job_role)} (${escapeHtml(latest.application_status)})</p>
                </div>
            `;
        })
        .join("");
}

/* --------------------------------------------------------------------------
   7. REAL ANALYTICS CHARTS (COMPUTED FROM MYSQL DATA)
   -------------------------------------------------------------------------- */
function renderAnalytics() {
    const analytics = DashboardState.analytics;
    if (!analytics) return;

    renderLineTrendChart(analytics.applications_over_time || []);
    renderStatusArcGauge(analytics.status_distribution || {});
    renderJobTypeBreakdown(analytics.by_job_type || {});
}

function renderLineTrendChart(series) {
    const svg = document.getElementById("applicationsTrendSvg");
    const totalEl = document.getElementById("trendTotalValue");
    if (!svg || series.length === 0) return;

    const total = series.reduce((acc, p) => acc + p.count, 0);
    if (totalEl) totalEl.textContent = String(total);

    const width = 560;
    const height = 190;
    const padLeft = 34;
    const padRight = 24;
    const padTop = 20;
    const padBottom = 30;
    const innerW = width - padLeft - padRight;
    const innerH = height - padTop - padBottom;
    const maxData = Math.max(0, ...series.map((d) => d.count));
    const maxVal = Math.max(4, Math.ceil(maxData / 4) * 4);

    const pts = series.map((d, i) => {
        const x = padLeft + (series.length > 1 ? (innerW / (series.length - 1)) * i : innerW / 2);
        const y = padTop + innerH - (d.count / maxVal) * innerH;
        return { x, y, ...d };
    });

    const linePath = pts.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
    const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${padTop + innerH} L ${pts[0].x} ${padTop + innerH} Z`;

    let peakIdx = 0;
    pts.forEach((p, idx) => {
        if (p.count > pts[peakIdx].count) peakIdx = idx;
    });
    const hp = pts[peakIdx];

    const ticks = [0, Math.round(maxVal / 3), Math.round((2 * maxVal) / 3), maxVal];

    svg.innerHTML = `
        <defs>
            <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#8b5cf6" stop-opacity="0.34" />
                <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.0" />
            </linearGradient>
            <linearGradient id="trendLineGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#a855f7" />
                <stop offset="55%" stop-color="#818cf8" />
                <stop offset="100%" stop-color="#38bdf8" />
            </linearGradient>
            <linearGradient id="highlightBarGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#a855f7" stop-opacity="0.55" />
                <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0.05" />
            </linearGradient>
        </defs>
        ${ticks
            .map((tick) => {
                const y = padTop + innerH - (tick / maxVal) * innerH;
                return `
                    <line class="chart-grid-line" x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}" />
                    <text class="chart-axis-text" x="4" y="${y + 4}">${tick}</text>
                `;
            })
            .join("")}
        ${
            hp && hp.count > 0
                ? `<rect x="${hp.x - 16}" y="${hp.y - 10}" width="32" height="${padTop + innerH - hp.y + 10}" rx="8" fill="url(#highlightBarGrad)" />`
                : ""
        }
        <path d="${areaPath}" fill="url(#trendAreaGrad)" />
        <path d="${linePath}" fill="none" stroke="url(#trendLineGrad)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        ${pts
            .map(
                (p) => `
            <circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#0b0d1a" stroke="#c4b5fd" stroke-width="2.2">
                <title>${escapeHtml(p.label)}: ${p.count}</title>
            </circle>
            <text class="chart-axis-text" x="${p.x}" y="${height - 6}" text-anchor="middle">${escapeHtml(p.label)}</text>
        `
            )
            .join("")}
    `;
}

function renderStatusArcGauge(dist) {
    const svg = document.getElementById("statusArcGaugeSvg");
    const scoreEl = document.getElementById("gaugeScoreValue");
    const counts = dist.counts || { Applied: 0, Interview: 0, Offer: 0, Rejected: 0 };
    const pcts = dist.percentages || { Applied: 0, Interview: 0, Offer: 0, Rejected: 0 };

    const setPct = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = `${val || 0}%`;
    };
    setPct("pctApplied", pcts.Applied);
    setPct("pctInterview", pcts.Interview);
    setPct("pctOffer", pcts.Offer);
    setPct("pctRejected", pcts.Rejected);

    if (scoreEl) {
        scoreEl.textContent = `${dist.active_pipeline_pct || 0}%`;
    }
    if (!svg) return;

    const total = counts.Applied + counts.Interview + counts.Offer + counts.Rejected;
    const totalTicks = 28;
    const cx = 124;
    const cy = 124;
    const r = 92;

    const tApplied = total > 0 ? Math.round((counts.Applied / total) * totalTicks) : 0;
    const tInterview = total > 0 ? Math.round((counts.Interview / total) * totalTicks) : 0;
    const tOffer = total > 0 ? Math.round((counts.Offer / total) * totalTicks) : 0;

    const segments = [];
    for (let i = 0; i < totalTicks; i++) {
        const t = i / (totalTicks - 1);
        const angle = Math.PI + t * Math.PI;
        const x1 = cx + Math.cos(angle) * (r - 12);
        const y1 = cy + Math.sin(angle) * (r - 12);
        const x2 = cx + Math.cos(angle) * r;
        const y2 = cy + Math.sin(angle) * r;

        let color = "rgba(255,255,255,0.1)";
        if (total > 0) {
            if (i < tApplied) color = "#3b82f6";
            else if (i < tApplied + tInterview) color = "#8b5cf6";
            else if (i < tApplied + tInterview + tOffer) color = "#10b981";
            else color = "#f43f5e";
        }

        segments.push(
            `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="5.5" stroke-linecap="round" />`
        );
    }

    svg.innerHTML = segments.join("");
}

function renderJobTypeBreakdown(byType) {
    const map = [
        { key: "Internship", countId: "typeInternCount", barId: "typeInternBar" },
        { key: "Full-Time", countId: "typeFullCount", barId: "typeFullBar" },
        { key: "Co-op", countId: "typeCoopCount", barId: "typeCoopBar" },
        { key: "Part-Time", countId: "typePartCount", barId: "typePartBar" }
    ];

    map.forEach((entry) => {
        const data = byType[entry.key] || { count: 0, percentage: 0 };
        const countEl = document.getElementById(entry.countId);
        const barEl = document.getElementById(entry.barId);
        if (countEl) countEl.textContent = String(data.count || 0);
        if (barEl) barEl.style.width = `${data.percentage || 0}%`;
    });
}

/* --------------------------------------------------------------------------
   8. INTERACTIVE CALENDAR (BOUND TO REAL INTERVIEWS & APPLICATION DATES)
   -------------------------------------------------------------------------- */
function initCalendarControls() {
    const prevBtn = document.getElementById("calPrevMonthBtn");
    const nextBtn = document.getElementById("calNextMonthBtn");

    if (prevBtn) {
        prevBtn.addEventListener("click", () => {
            DashboardState.calendar.month -= 1;
            if (DashboardState.calendar.month < 0) {
                DashboardState.calendar.month = 11;
                DashboardState.calendar.year -= 1;
            }
            renderCalendar();
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            DashboardState.calendar.month += 1;
            if (DashboardState.calendar.month > 11) {
                DashboardState.calendar.month = 0;
                DashboardState.calendar.year += 1;
            }
            renderCalendar();
        });
    }
}

function renderCalendar() {
    const monthLabel = document.getElementById("calendarMonthLabel");
    const daysGrid = document.getElementById("calendarDaysGrid");
    const selectedNote = document.getElementById("calendarSelectedNote");
    if (!monthLabel || !daysGrid) return;

    const { year, month, selectedDate } = DashboardState.calendar;
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const todayKey = toLocalIsoDate(new Date());

    monthLabel.textContent = firstDay.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric"
    });

    // Group real interviews and applications by YYYY-MM-DD
    const eventsByDate = {};
    DashboardState.interviews.forEach((iv) => {
        const key = iv.interview_date;
        if (!eventsByDate[key]) eventsByDate[key] = [];
        eventsByDate[key].push({
            type: "interview",
            text: `${iv.company_name} (${iv.interview_type} at ${iv.interview_time})`
        });
    });

    const calendarApps =
        DashboardState.applicationOptions.length > 0 && DashboardState.applicationOptions[0].application_date
            ? DashboardState.applicationOptions
            : DashboardState.applications;

    calendarApps.forEach((app) => {
        const key = app.application_date;
        if (!key) return;
        if (!eventsByDate[key]) eventsByDate[key] = [];
        eventsByDate[key].push({
            type: "applied",
            text: `Applied: ${app.company_name} — ${app.job_role}`
        });
    });

    const cells = [];
    for (let i = startWeekday - 1; i >= 0; i--) {
        cells.push(`<button type="button" class="cal-day is-outside" disabled>${daysInPrevMonth - i}</button>`);
    }

    for (let d = 1; d <= daysInMonth; d++) {
        const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        const isToday = key === todayKey;
        const isSelected = key === selectedDate;
        const dayEvents = eventsByDate[key] || [];
        const hasInterview = dayEvents.some((e) => e.type === "interview");
        const hasApplied = dayEvents.some((e) => e.type === "applied");

        let dots = "";
        if (hasInterview) dots += `<span class="cal-dot cal-dot-interview"></span>`;
        if (hasApplied) dots += `<span class="cal-dot cal-dot-deadline"></span>`;

        cells.push(`
            <button type="button" class="cal-day ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}" data-cal-date="${key}">
                <span>${d}</span>
                ${dots ? `<span class="cal-indicators">${dots}</span>` : ""}
            </button>
        `);
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let n = 1; n <= remaining; n++) {
        cells.push(`<button type="button" class="cal-day is-outside" disabled>${n}</button>`);
    }

    daysGrid.innerHTML = cells.join("");

    daysGrid.querySelectorAll("[data-cal-date]").forEach((btn) => {
        btn.addEventListener("click", () => {
            DashboardState.calendar.selectedDate = btn.dataset.calDate;
            renderCalendar();
        });
    });

    if (selectedNote) {
        const selectedEvents = eventsByDate[selectedDate] || [];
        if (selectedEvents.length > 0) {
            selectedNote.innerHTML = `<strong>${escapeHtml(selectedDate)}:</strong> ${selectedEvents
                .map((e) => escapeHtml(e.text))
                .join(" · ")}`;
        } else {
            selectedNote.innerHTML = `<strong>${escapeHtml(selectedDate)}:</strong> No interviews or application logs on this date.`;
        }
    }
}

/* --------------------------------------------------------------------------
   9. CAREER TIPS ROTATOR
   -------------------------------------------------------------------------- */
function initCareerTips() {
    const quoteEl = document.getElementById("careerTipQuote");
    const catEl = document.getElementById("careerTipCategory");
    const nextBtn = document.getElementById("nextCareerTipBtn");
    if (!quoteEl || !catEl) return;

    function showTip(idx) {
        const tip = CAREER_TIPS[idx % CAREER_TIPS.length];
        quoteEl.textContent = `"${tip.quote}"`;
        catEl.textContent = tip.category;
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            DashboardState.tipIndex = (DashboardState.tipIndex + 1) % CAREER_TIPS.length;
            showTip(DashboardState.tipIndex);
        });
    }
    showTip(0);
}

/* --------------------------------------------------------------------------
   10. MODALS & CRUD FORM SUBMISSIONS (APPLICATIONS, INTERVIEWS, PROFILE)
   -------------------------------------------------------------------------- */
function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add("is-open");
    el.setAttribute("aria-hidden", "false");
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("is-open");
    el.setAttribute("aria-hidden", "true");
}

function closeAllModals() {
    document.querySelectorAll(".ui-modal-backdrop.is-open").forEach((el) => {
        el.classList.remove("is-open");
        el.setAttribute("aria-hidden", "true");
    });
}

function setBannerError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!msg) {
        el.hidden = true;
        el.textContent = "";
    } else {
        el.hidden = false;
        el.textContent = msg;
    }
}

function populateInterviewApplicationDropdown(selectedId = "") {
    const select = document.getElementById("intAppSelect");
    if (!select) return;

    const options = DashboardState.applicationOptions || [];
    select.innerHTML =
        `<option value="">Standalone / Enter Company &amp; Role Manually</option>` +
        options
            .map(
                (opt) =>
                    `<option value="${opt.id}">${escapeHtml(opt.company_name)} — ${escapeHtml(opt.job_role)}</option>`
            )
            .join("");

    select.value = selectedId ? String(selectedId) : "";
    toggleInterviewManualFields();
}

function toggleInterviewManualFields() {
    const select = document.getElementById("intAppSelect");
    const manualFields = document.getElementById("intManualFields");
    if (!select || !manualFields) return;
    manualFields.style.display = select.value ? "none" : "grid";
}

function openApplicationModal(mode, appData = null) {
    setBannerError("appModalError", "");
    const title = document.getElementById("appModalTitle");
    const idInput = document.getElementById("appFormId");
    const companyInput = document.getElementById("appCompanyInput");
    const roleInput = document.getElementById("appRoleInput");
    const typeInput = document.getElementById("appTypeInput");
    const dateInput = document.getElementById("appDateInput");
    const statusInput = document.getElementById("appStatusInput");
    const linkInput = document.getElementById("appLinkInput");
    const descInput = document.getElementById("appDescInput");

    if (appData) {
        title.textContent = "Edit Application";
        idInput.value = appData.id;
        companyInput.value = appData.company_name || "";
        roleInput.value = appData.job_role || "";
        typeInput.value = appData.job_type || "Internship";
        dateInput.value = appData.application_date || toLocalIsoDate(new Date());
        statusInput.value = appData.application_status || "Applied";
        linkInput.value = appData.job_link || "";
        descInput.value = appData.job_description || "";
    } else {
        title.textContent = mode === "internship" ? "Add Internship" : "Add Application";
        idInput.value = "";
        companyInput.value = "";
        roleInput.value = "";
        typeInput.value = mode === "internship" ? "Internship" : "Internship";
        dateInput.value = toLocalIsoDate(new Date());
        statusInput.value = "Applied";
        linkInput.value = "";
        descInput.value = "";
    }

    openModal("applicationModal");
}

function openApplicationDetails(appData) {
    const body = document.getElementById("applicationDetailBody");
    const editBtn = document.getElementById("detailEditBtn");
    if (!body || !appData) return;

    const safeLink = appData.job_link ? escapeHtml(appData.job_link) : "";
    body.innerHTML = `
        <div class="detail-row">
            <div class="detail-item">
                <span class="detail-label">Company</span>
                <span class="detail-val">${escapeHtml(appData.company_name)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Role</span>
                <span class="detail-val">${escapeHtml(appData.job_role)}</span>
            </div>
        </div>
        <div class="detail-row">
            <div class="detail-item">
                <span class="detail-label">Job Type</span>
                <span class="detail-val">${escapeHtml(appData.job_type)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Status</span>
                <span class="detail-val">${escapeHtml(appData.application_status)}</span>
            </div>
        </div>
        <div class="detail-row">
            <div class="detail-item">
                <span class="detail-label">Application Date</span>
                <span class="detail-val">${escapeHtml(appData.application_date)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Job Posting Link</span>
                <span class="detail-val">${
                    safeLink
                        ? `<a class="detail-link" href="${safeLink}" target="_blank" rel="noopener noreferrer">Open Posting</a>`
                        : "Not provided"
                }</span>
            </div>
        </div>
        <div class="detail-item">
            <span class="detail-label">Description &amp; Notes</span>
            <p class="detail-desc">${escapeHtml(appData.job_description || "No additional notes added.")}</p>
        </div>
    `;

    if (editBtn) {
        editBtn.onclick = () => {
            closeModal("applicationDetailModal");
            openApplicationModal("edit", appData);
        };
    }

    openModal("applicationDetailModal");
}

function openInterviewModal(ivData = null) {
    setBannerError("intModalError", "");
    const title = document.getElementById("intModalTitle");
    const idInput = document.getElementById("intFormId");
    const companyInput = document.getElementById("intCompanyInput");
    const roleInput = document.getElementById("intRoleInput");
    const dateInput = document.getElementById("intDateInput");
    const timeInput = document.getElementById("intTimeInput");
    const typeInput = document.getElementById("intTypeInput");
    const statusInput = document.getElementById("intStatusInput");
    const notesInput = document.getElementById("intNotesInput");

    if (ivData) {
        title.textContent = "Edit Interview";
        idInput.value = ivData.id;
        populateInterviewApplicationDropdown(ivData.application_id || "");
        companyInput.value = ivData.company_name || "";
        roleInput.value = ivData.job_role || "";
        dateInput.value = ivData.interview_date || toLocalIsoDate(new Date());
        timeInput.value = ivData.interview_time || "10:00";
        typeInput.value = ivData.interview_type || "Technical Round";
        statusInput.value = ivData.interview_status || "Scheduled";
        notesInput.value = ivData.notes || "";
    } else {
        title.textContent = "Schedule Interview";
        idInput.value = "";
        populateInterviewApplicationDropdown("");
        companyInput.value = "";
        roleInput.value = "";
        dateInput.value = toLocalIsoDate(new Date());
        timeInput.value = "10:30";
        typeInput.value = "Technical Round";
        statusInput.value = "Scheduled";
        notesInput.value = "";
    }

    openModal("interviewModal");
}

function openProfileModal() {
    setBannerError("profileModalError", "");
    const p = DashboardState.profile;
    if (p) {
        document.getElementById("profileEmailInput").value = p.email || "";
        document.getElementById("profileNameInput").value = p.full_name || "";
        document.getElementById("profileCollegeInput").value = p.college_name || "";
        document.getElementById("profileDeptInput").value = p.department || "";
    }
    closeAllDropdowns();
    openModal("profileModal");
}

function initModalsAndForms() {
    // Backdrop & Close buttons
    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close-modal")));
    });

    document.querySelectorAll(".ui-modal-backdrop").forEach((backdrop) => {
        backdrop.addEventListener("click", (event) => {
            if (event.target === backdrop) closeModal(backdrop.id);
        });
    });

    // Global delegated triggers
    document.addEventListener("click", (event) => {
        const appModalBtn = event.target.closest("[data-open-app-modal]");
        if (appModalBtn) {
            openApplicationModal(appModalBtn.getAttribute("data-open-app-modal"));
            return;
        }

        const intModalBtn = event.target.closest("[data-open-interview-modal]");
        if (intModalBtn) {
            openInterviewModal();
            return;
        }

        const profileModalBtn = event.target.closest('[data-open-modal="update-profile"]');
        if (profileModalBtn) {
            openProfileModal();
            return;
        }

        const viewAppBtn = event.target.closest("[data-view-app]");
        if (viewAppBtn) {
            const id = Number(viewAppBtn.getAttribute("data-view-app"));
            const app = DashboardState.applications.find((a) => a.id === id);
            if (app) openApplicationDetails(app);
            return;
        }

        const editAppBtn = event.target.closest("[data-edit-app]");
        if (editAppBtn) {
            const id = Number(editAppBtn.getAttribute("data-edit-app"));
            const app = DashboardState.applications.find((a) => a.id === id);
            if (app) openApplicationModal("edit", app);
            return;
        }

        const deleteAppBtn = event.target.closest("[data-delete-app]");
        if (deleteAppBtn) {
            const id = Number(deleteAppBtn.getAttribute("data-delete-app"));
            const app = DashboardState.applications.find((a) => a.id === id);
            DashboardState.pendingDelete = { type: "application", id };
            document.getElementById("deleteModalMessage").textContent = app
                ? `Delete your application to ${app.company_name} (${app.job_role})? Linked interviews will also be removed.`
                : "Delete this application?";
            openModal("deleteConfirmModal");
            return;
        }

        const editIntBtn = event.target.closest("[data-edit-interview]");
        if (editIntBtn) {
            const id = Number(editIntBtn.getAttribute("data-edit-interview"));
            const iv = DashboardState.interviews.find((i) => i.id === id);
            if (iv) openInterviewModal(iv);
            return;
        }

        const deleteIntBtn = event.target.closest("[data-delete-interview]");
        if (deleteIntBtn) {
            const id = Number(deleteIntBtn.getAttribute("data-delete-interview"));
            const iv = DashboardState.interviews.find((i) => i.id === id);
            DashboardState.pendingDelete = { type: "interview", id };
            document.getElementById("deleteModalMessage").textContent = iv
                ? `Delete your scheduled ${iv.interview_type} with ${iv.company_name}?`
                : "Delete this interview?";
            openModal("deleteConfirmModal");
        }
    });

    const intAppSelect = document.getElementById("intAppSelect");
    if (intAppSelect) {
        intAppSelect.addEventListener("change", toggleInterviewManualFields);
    }

    // Application Create / Update submit
    const appForm = document.getElementById("applicationForm");
    if (appForm) {
        appForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            setBannerError("appModalError", "");
            const submitBtn = document.getElementById("appSubmitBtn");
            const id = document.getElementById("appFormId").value;
            const body = {
                company_name: document.getElementById("appCompanyInput").value.trim(),
                job_role: document.getElementById("appRoleInput").value.trim(),
                job_type: document.getElementById("appTypeInput").value,
                application_date: document.getElementById("appDateInput").value,
                application_status: document.getElementById("appStatusInput").value,
                job_link: document.getElementById("appLinkInput").value.trim(),
                job_description: document.getElementById("appDescInput").value.trim()
            };

            setButtonLoading(submitBtn, true, "Saving...");
            try {
                if (id) {
                    await apiFetch(`/api/applications/${id}`, {
                        method: "PUT",
                        body: JSON.stringify(body)
                    });
                    showToast("Application updated.");
                } else {
                    await apiFetch("/api/applications", {
                        method: "POST",
                        body: JSON.stringify(body)
                    });
                    showToast("Application added.");
                }
                closeModal("applicationModal");
                await loadDashboardData();
            } catch (err) {
                setBannerError("appModalError", err.message);
            } finally {
                setButtonLoading(submitBtn, false);
            }
        });
    }

    // Interview Create / Update submit
    const intForm = document.getElementById("interviewForm");
    if (intForm) {
        intForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            setBannerError("intModalError", "");
            const submitBtn = document.getElementById("intSubmitBtn");
            const id = document.getElementById("intFormId").value;
            const appIdVal = document.getElementById("intAppSelect").value;

            const body = {
                application_id: appIdVal ? Number(appIdVal) : null,
                company_name: document.getElementById("intCompanyInput").value.trim(),
                job_role: document.getElementById("intRoleInput").value.trim(),
                interview_date: document.getElementById("intDateInput").value,
                interview_time: document.getElementById("intTimeInput").value,
                interview_type: document.getElementById("intTypeInput").value.trim(),
                interview_status: document.getElementById("intStatusInput").value,
                notes: document.getElementById("intNotesInput").value.trim()
            };

            setButtonLoading(submitBtn, true, "Saving...");
            try {
                if (id) {
                    await apiFetch(`/api/interviews/${id}`, {
                        method: "PUT",
                        body: JSON.stringify(body)
                    });
                    showToast("Interview updated.");
                } else {
                    await apiFetch("/api/interviews", {
                        method: "POST",
                        body: JSON.stringify(body)
                    });
                    showToast("Interview scheduled.");
                }
                closeModal("interviewModal");
                await loadDashboardData();
            } catch (err) {
                setBannerError("intModalError", err.message);
            } finally {
                setButtonLoading(submitBtn, false);
            }
        });
    }

    // Profile Update submit
    const profileForm = document.getElementById("profileForm");
    if (profileForm) {
        profileForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            setBannerError("profileModalError", "");
            const submitBtn = profileForm.querySelector('button[type="submit"]');
            const body = {
                full_name: document.getElementById("profileNameInput").value.trim(),
                college_name: document.getElementById("profileCollegeInput").value.trim(),
                department: document.getElementById("profileDeptInput").value.trim()
            };

            setButtonLoading(submitBtn, true, "Saving...");
            try {
                const res = await apiFetch("/api/profile", {
                    method: "PUT",
                    body: JSON.stringify(body)
                });
                DashboardState.profile = res.profile;
                renderProfile();
                closeModal("profileModal");
                showToast("Profile updated.");
            } catch (err) {
                setBannerError("profileModalError", err.message);
            } finally {
                setButtonLoading(submitBtn, false);
            }
        });
    }

    // Confirm Delete
    const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
    if (confirmDeleteBtn) {
        confirmDeleteBtn.addEventListener("click", async () => {
            const pending = DashboardState.pendingDelete;
            if (!pending) return;

            setButtonLoading(confirmDeleteBtn, true, "Deleting...");
            try {
                const endpoint =
                    pending.type === "application"
                        ? `/api/applications/${pending.id}`
                        : `/api/interviews/${pending.id}`;
                await apiFetch(endpoint, { method: "DELETE" });
                DashboardState.pendingDelete = null;
                closeModal("deleteConfirmModal");
                showToast(
                    pending.type === "application" ? "Application deleted." : "Interview deleted."
                );
                await loadDashboardData();
            } catch (err) {
                showToast(err.message || "Delete failed.", "error");
                closeModal("deleteConfirmModal");
            } finally {
                setButtonLoading(confirmDeleteBtn, false);
            }
        });
    }
}
