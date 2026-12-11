/* ==========================================================================
   CareerTrack — Authentication Frontend Script (login.html & register.html)
   Handles:
   1. Show / Hide password toggles
   2. Required field & email format validation
   3. Password strength indicator (Registration page)
   4. Confirm password matching (Registration page)
   5. Clear, accessible inline error messages
   Note: Performs client-side validation only. Actual authentication and
   account creation happen on the Flask + MySQL backend when POST routes
   are connected.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
    initPasswordToggles();
    initForgotPasswordNotice();
    initLoginForm();
    initRegisterForm();
});

/* --------------------------------------------------------------------------
   1. SHARED VALIDATION & UI HELPERS
   -------------------------------------------------------------------------- */

/**
 * Displays an error message for a given input or checkbox and marks it invalid.
 */
function setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    inputEl.classList.remove("is-valid");
    inputEl.classList.add("is-invalid");
    inputEl.setAttribute("aria-invalid", "true");
    errorEl.textContent = message;
}

/**
 * Clears the error message for an input and optionally marks it as valid.
 */
function clearFieldError(inputEl, errorEl, markValid = false) {
    if (!inputEl || !errorEl) return;
    inputEl.classList.remove("is-invalid");
    inputEl.removeAttribute("aria-invalid");
    errorEl.textContent = "";

    if (markValid && inputEl.value.trim() !== "") {
        inputEl.classList.add("is-valid");
    } else {
        inputEl.classList.remove("is-valid");
    }
}

/**
 * Validates an email address format using a standard pattern.
 * Returns an error string if invalid, or an empty string if valid.
 */
function validateEmailValue(emailValue) {
    const trimmed = emailValue.trim();
    if (trimmed === "") {
        return "Please enter your email address.";
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(trimmed)) {
        return "Please enter a valid email address (for example, name@college.edu).";
    }

    return "";
}

/**
 * Validates a required text field with an optional minimum character length.
 */
function validateRequiredText(value, fieldLabel, minLength = 1) {
    const trimmed = value.trim();
    if (trimmed === "") {
        return `Please enter your ${fieldLabel.toLowerCase()}.`;
    }
    if (trimmed.length < minLength) {
        return `${fieldLabel} must be at least ${minLength} characters long.`;
    }
    return "";
}

/* --------------------------------------------------------------------------
   2. SHOW / HIDE PASSWORD TOGGLE
   -------------------------------------------------------------------------- */
function initPasswordToggles() {
    const toggleButtons = document.querySelectorAll("[data-toggle-password]");

    toggleButtons.forEach((button) => {
        button.addEventListener("click", () => {
            const targetId = button.getAttribute("data-toggle-password");
            const passwordInput = document.getElementById(targetId);
            if (!passwordInput) return;

            const isHidden = passwordInput.type === "password";
            passwordInput.type = isHidden ? "text" : "password";

            button.setAttribute("aria-pressed", String(isHidden));
            button.setAttribute(
                "aria-label",
                isHidden ? "Hide password" : "Show password"
            );
        });
    });
}

/* --------------------------------------------------------------------------
   3. FORGOT PASSWORD NOTICE (HONEST FRONTEND PLACEHOLDER)
   -------------------------------------------------------------------------- */
function initForgotPasswordNotice() {
    const forgotLink = document.getElementById("forgotPasswordLink");
    const noticeBox = document.getElementById("forgotPasswordNotice");
    if (!forgotLink || !noticeBox) return;

    forgotLink.addEventListener("click", (event) => {
        event.preventDefault();
        noticeBox.hidden = !noticeBox.hidden;
    });
}

/* --------------------------------------------------------------------------
   4. LOGIN FORM VALIDATION
   -------------------------------------------------------------------------- */
function initLoginForm() {
    const loginForm = document.getElementById("loginForm");
    if (!loginForm) return;

    const emailInput = document.getElementById("login-email");
    const emailError = document.getElementById("login-email-error");
    const passwordInput = document.getElementById("login-password");
    const passwordError = document.getElementById("login-password-error");

    function validateLoginEmail() {
        const message = validateEmailValue(emailInput.value);
        if (message) {
            setFieldError(emailInput, emailError, message);
            return false;
        }
        clearFieldError(emailInput, emailError, true);
        return true;
    }

    function validateLoginPassword() {
        if (passwordInput.value === "") {
            setFieldError(passwordInput, passwordError, "Please enter your password.");
            return false;
        }
        clearFieldError(passwordInput, passwordError, true);
        return true;
    }

    // Clear errors dynamically as the user fixes each field
    emailInput.addEventListener("blur", validateLoginEmail);
    emailInput.addEventListener("input", () => {
        if (emailInput.classList.contains("is-invalid")) {
            validateLoginEmail();
        }
    });

    passwordInput.addEventListener("input", () => {
        if (passwordInput.classList.contains("is-invalid")) {
            validateLoginPassword();
        }
    });

    loginForm.addEventListener("submit", (event) => {
        const isEmailValid = validateLoginEmail();
        const isPasswordValid = validateLoginPassword();

        if (!isEmailValid || !isPasswordValid) {
            event.preventDefault();
            const firstInvalid = !isEmailValid ? emailInput : passwordInput;
            firstInvalid.focus();
        }
        // When valid, the form submits normally via POST to Flask's /login route.
    });
}

/* --------------------------------------------------------------------------
   5. REGISTRATION FORM VALIDATION & PASSWORD STRENGTH METER
   -------------------------------------------------------------------------- */
function evaluatePasswordStrength(password) {
    if (!password) {
        return { score: 0, label: "Enter a password" };
    }

    let checksPassed = 0;
    if (password.length >= 8) checksPassed += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) checksPassed += 1;
    if (/\d/.test(password)) checksPassed += 1;
    if (/[^A-Za-z0-9]/.test(password)) checksPassed += 1;

    // Keep short passwords capped at Weak regardless of character variety
    if (password.length < 6) {
        return { score: 1, label: "Weak" };
    }

    if (checksPassed <= 1) return { score: 1, label: "Weak" };
    if (checksPassed === 2) return { score: 2, label: "Fair" };
    if (checksPassed === 3) return { score: 3, label: "Good" };
    return { score: 4, label: "Strong" };
}

function initRegisterForm() {
    const registerForm = document.getElementById("registerForm");
    if (!registerForm) return;

    const fullNameInput = document.getElementById("reg-fullname");
    const fullNameError = document.getElementById("reg-fullname-error");

    const emailInput = document.getElementById("reg-email");
    const emailError = document.getElementById("reg-email-error");

    const collegeInput = document.getElementById("reg-college");
    const collegeError = document.getElementById("reg-college-error");

    const departmentInput = document.getElementById("reg-department");
    const departmentError = document.getElementById("reg-department-error");

    const passwordInput = document.getElementById("reg-password");
    const passwordError = document.getElementById("reg-password-error");

    const confirmInput = document.getElementById("reg-confirm-password");
    const confirmError = document.getElementById("reg-confirm-password-error");
    const confirmMatchText = document.getElementById("reg-confirm-password-match");

    const strengthMeter = document.getElementById("passwordStrengthMeter");
    const strengthText = document.getElementById("password-strength-text");

    const termsCheckbox = document.getElementById("terms-checkbox");
    const termsError = document.getElementById("terms-error");

    function validateFullName() {
        const message = validateRequiredText(fullNameInput.value, "Full name", 2);
        if (message) {
            setFieldError(fullNameInput, fullNameError, message);
            return false;
        }
        clearFieldError(fullNameInput, fullNameError, true);
        return true;
    }

    function validateRegEmail() {
        const message = validateEmailValue(emailInput.value);
        if (message) {
            setFieldError(emailInput, emailError, message);
            return false;
        }
        clearFieldError(emailInput, emailError, true);
        return true;
    }

    function validateCollege() {
        const message = validateRequiredText(collegeInput.value, "College name", 2);
        if (message) {
            setFieldError(collegeInput, collegeError, message);
            return false;
        }
        clearFieldError(collegeInput, collegeError, true);
        return true;
    }

    function validateDepartment() {
        const message = validateRequiredText(departmentInput.value, "Department", 2);
        if (message) {
            setFieldError(departmentInput, departmentError, message);
            return false;
        }
        clearFieldError(departmentInput, departmentError, true);
        return true;
    }

    function updateStrengthDisplay() {
        const result = evaluatePasswordStrength(passwordInput.value);
        strengthMeter.setAttribute("data-strength", String(result.score));
        strengthText.textContent = `Password strength: ${result.label}`;
    }

    function validateRegPassword() {
        const password = passwordInput.value;
        if (password === "") {
            setFieldError(passwordInput, passwordError, "Please create a password.");
            return false;
        }
        if (password.length < 8) {
            setFieldError(
                passwordInput,
                passwordError,
                "Password must be at least 8 characters long."
            );
            return false;
        }
        clearFieldError(passwordInput, passwordError, true);
        return true;
    }

    function validateConfirmPassword() {
        const password = passwordInput.value;
        const confirmValue = confirmInput.value;

        if (confirmValue === "") {
            confirmMatchText.textContent = "";
            setFieldError(
                confirmInput,
                confirmError,
                "Please confirm your password."
            );
            return false;
        }

        if (confirmValue !== password) {
            confirmMatchText.textContent = "";
            setFieldError(confirmInput, confirmError, "Passwords do not match.");
            return false;
        }

        clearFieldError(confirmInput, confirmError, true);
        confirmMatchText.textContent = "Passwords match.";
        return true;
    }

    function validateTerms() {
        if (!termsCheckbox.checked) {
            setFieldError(
                termsCheckbox,
                termsError,
                "Please agree to the Terms & Conditions to continue."
            );
            return false;
        }
        clearFieldError(termsCheckbox, termsError, false);
        return true;
    }

    // Live field validation listeners
    fullNameInput.addEventListener("blur", validateFullName);
    fullNameInput.addEventListener("input", () => {
        if (fullNameInput.classList.contains("is-invalid")) validateFullName();
    });

    emailInput.addEventListener("blur", validateRegEmail);
    emailInput.addEventListener("input", () => {
        if (emailInput.classList.contains("is-invalid")) validateRegEmail();
    });

    collegeInput.addEventListener("blur", validateCollege);
    collegeInput.addEventListener("input", () => {
        if (collegeInput.classList.contains("is-invalid")) validateCollege();
    });

    departmentInput.addEventListener("blur", validateDepartment);
    departmentInput.addEventListener("input", () => {
        if (departmentInput.classList.contains("is-invalid")) validateDepartment();
    });

    passwordInput.addEventListener("input", () => {
        updateStrengthDisplay();
        if (passwordInput.classList.contains("is-invalid")) {
            validateRegPassword();
        }
        // Re-check confirmation field live if the user already typed in it
        if (confirmInput.value !== "") {
            validateConfirmPassword();
        }
    });
    passwordInput.addEventListener("blur", validateRegPassword);

    confirmInput.addEventListener("input", () => {
        if (confirmInput.value === "" && !confirmInput.classList.contains("is-invalid")) {
            confirmMatchText.textContent = "";
            return;
        }
        validateConfirmPassword();
    });

    termsCheckbox.addEventListener("change", () => {
        if (termsCheckbox.checked) {
            clearFieldError(termsCheckbox, termsError, false);
        }
    });

    registerForm.addEventListener("submit", (event) => {
        const checks = [
            { valid: validateFullName(), element: fullNameInput },
            { valid: validateRegEmail(), element: emailInput },
            { valid: validateCollege(), element: collegeInput },
            { valid: validateDepartment(), element: departmentInput },
            { valid: validateRegPassword(), element: passwordInput },
            { valid: validateConfirmPassword(), element: confirmInput },
            { valid: validateTerms(), element: termsCheckbox }
        ];

        const firstFailure = checks.find((check) => !check.valid);
        if (firstFailure) {
            event.preventDefault();
            firstFailure.element.focus();
        }
        // When valid, the form submits normally via POST to Flask's /register route.
    });
}
