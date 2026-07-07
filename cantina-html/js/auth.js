/* =========================================================
   AUTH.JS — Login/Cadastro de clientes + Login do administrador
   ========================================================= */

"use strict";

let pendingVerifyEmail = "";
let pendingLoginAccount = null;
let pendingLoginCode = "";

/* ---------- Helpers de UI ---------- */
function showAuthView(viewId) {
  document.querySelectorAll("#screen-customer-login .auth-view").forEach((el) => el.classList.add("hidden"));
  document.getElementById(viewId).classList.remove("hidden");
}

function setFieldError(inputId, errorId, message) {
  const errEl = document.getElementById(errorId);
  const inputEl = document.getElementById(inputId);
  if (errEl) errEl.textContent = message || "";
  if (inputEl) inputEl.classList.toggle("input-error", Boolean(message));
}

function clearFieldError(inputId, errorId) {
  setFieldError(inputId, errorId, "");
}

function shakeInput(inputId) {
  const el = document.getElementById(inputId);
  el.classList.add("shake");
  setTimeout(() => el.classList.remove("shake"), 450);
}

/* ---------- Toggle de exibir/ocultar senha ---------- */
function setupPasswordToggles() {
  document.querySelectorAll(".toggle-eye").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetId = btn.getAttribute("data-target");
      const input = document.getElementById(targetId);
      const icon = btn.querySelector("i");
      if (input.type === "password") {
        input.type = "text";
        icon.className = "fa-regular fa-eye-slash";
        btn.setAttribute("aria-label", "Ocultar senha");
      } else {
        input.type = "password";
        icon.className = "fa-regular fa-eye";
        btn.setAttribute("aria-label", "Mostrar senha");
      }
    });
  });
}

/* ---------- Navegação entre login / cadastro / verificação ---------- */
function setupAuthNavigation() {
  document.getElementById("go-register").addEventListener("click", () => showAuthView("view-register"));
  document.getElementById("go-login").addEventListener("click", () => showAuthView("view-login"));
  document.getElementById("back-to-login-1").addEventListener("click", () => showAuthView("view-login"));
  document.getElementById("back-to-login-2").addEventListener("click", () => showAuthView("view-login"));
  document.getElementById("back-to-login-3").addEventListener("click", () => showAuthView("view-login"));
  document.getElementById("try-other-email").addEventListener("click", () => showAuthView("view-register"));
}

/* ---------- LOGIN do cliente ---------- */
function setupCustomerLoginForm() {
  const form = document.getElementById("form-login");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    clearFieldError("login-email", "err-login-email");
    clearFieldError("login-password", "err-login-password");

    let hasError = false;
    if (!email) { setFieldError("login-email", "err-login-email", "Informe seu e-mail"); hasError = true; }
    if (!password) { setFieldError("login-password", "err-login-password", "Informe sua senha"); hasError = true; }
    if (hasError) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    setButtonLoading(submitBtn, true, "Entrando...");

    try {
      const accounts = await getAccounts();
      const account = accounts.find((a) => a.email.toLowerCase() === email.toLowerCase());

      if (!account) {
        setFieldError("login-email", "err-login-email", "E-mail não cadastrado");
        return;
      }

      const passwordOk = await verifyPassword(password, account.passwordSalt, account.passwordHash);
      if (!passwordOk) {
        setFieldError("login-password", "err-login-password", "Senha incorreta");
        document.getElementById("login-password").value = "";
        shakeInput("login-password");
        return;
      }
      if (!account.verified) {
        pendingVerifyEmail = account.email;
        document.getElementById("pending-email-text").textContent = pendingVerifyEmail;
        showAuthView("view-verify");
        return;
      }

      startLoginCodeVerification(account);
    } catch (err) {
      console.error("Erro ao autenticar:", err);
      showToast("Não foi possível entrar agora. Tente novamente.", "error");
    } finally {
      setButtonLoading(submitBtn, false, "Entrar");
    }
  });
}

/* ---------- CADASTRO do cliente ---------- */
function setupCustomerRegisterForm() {
  const form = document.getElementById("form-register");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("reg-name").value.trim();
    const turma = document.getElementById("reg-turma").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;

    ["reg-name", "reg-turma", "reg-email", "reg-password", "reg-confirm"].forEach((id) =>
      clearFieldError(id, "err-" + id)
    );

    let hasError = false;
    if (!name) { setFieldError("reg-name", "err-reg-name", "Informe seu nome"); hasError = true; }
    if (!turma) { setFieldError("reg-turma", "err-reg-turma", "Informe sua turma"); hasError = true; }
    if (!email) {
      setFieldError("reg-email", "err-reg-email", "Informe seu e-mail");
      hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFieldError("reg-email", "err-reg-email", "E-mail inválido");
      hasError = true;
    }
    if (!password) {
      setFieldError("reg-password", "err-reg-password", "Crie uma senha");
      hasError = true;
    } else if (password.length < 6) {
      setFieldError("reg-password", "err-reg-password", "Mínimo 6 caracteres");
      hasError = true;
    } else if (!/[A-Z]/.test(password)) {
      setFieldError("reg-password", "err-reg-password", "A senha precisa de uma letra maiúscula");
      hasError = true;
    } else if (!/[!@#$%^&*(),.?":{}|<>_\-+=~`[\]\\/;']/.test(password)) {
      setFieldError("reg-password", "err-reg-password", "A senha precisa de um caractere especial");
      hasError = true;
    }
    if (!confirm) {
      setFieldError("reg-confirm", "err-reg-confirm", "Confirme a senha");
      hasError = true;
    } else if (confirm !== password) {
      setFieldError("reg-confirm", "err-reg-confirm", "As senhas não coincidem");
      hasError = true;
    }
    if (hasError) return;

    const submitBtn = form.querySelector('button[type="submit"]');
    setButtonLoading(submitBtn, true, "Criando conta...");

    try {
      const existingAccounts = await getAccounts();
      const existing = existingAccounts.find((a) => a.email.toLowerCase() === email.toLowerCase());
      if (existing) {
        setFieldError("reg-email", "err-reg-email", "E-mail já cadastrado");
        return;
      }

      await saveAccount({
        name,
        turma,
        email: email.toLowerCase(),
        password,
        verified: false,
      });
      if (typeof loadAccountsFromDb === "function") loadAccountsFromDb();

      pendingVerifyEmail = email.toLowerCase();
      document.getElementById("pending-email-text").textContent = pendingVerifyEmail;
      showAuthView("view-verify");
    } catch (err) {
      console.error("Erro ao cadastrar:", err);
      showToast("Não foi possível concluir o cadastro. Tente novamente.", "error");
    } finally {
      setButtonLoading(submitBtn, false, "Criar conta");
    }
  });
}

/* ---------- Verificação de e-mail (simulada) ---------- */
function setupEmailVerify() {
  document.getElementById("btn-verify-confirm").addEventListener("click", async () => {
    const accounts = await getAccounts();
    const account = accounts.find((a) => a.email === pendingVerifyEmail);
    if (account) {
      account.verified = true;
      await saveAccount(account);
      if (typeof loadAccountsFromDb === "function") loadAccountsFromDb();
      startLoginCodeVerification(account);
    }
  });
}

/* ---------- Código de verificação pós-login (2FA simulado) ---------- */
function generateLoginCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function getOtpInputs() {
  return Array.from(document.querySelectorAll("#otp-inputs .otp-box"));
}

function clearOtpInputs() {
  getOtpInputs().forEach((input) => {
    input.value = "";
    input.classList.remove("input-error");
  });
}

function setupOtpInputsNavigation() {
  const inputs = getOtpInputs();
  inputs.forEach((input, index) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/[^0-9]/g, "").slice(0, 1);
      clearFieldError("otp-inputs", "err-login-code");
      input.classList.remove("input-error");
      if (input.value && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !input.value && index > 0) {
        inputs[index - 1].focus();
      }
    });

    input.addEventListener("paste", (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData.getData("text") || "").replace(/[^0-9]/g, "").slice(0, inputs.length);
      pasted.split("").forEach((char, i) => {
        if (inputs[i]) inputs[i].value = char;
      });
      const next = inputs[Math.min(pasted.length, inputs.length - 1)];
      if (next) next.focus();
    });
  });
}

function startLoginCodeVerification(account) {
  pendingLoginAccount = account;
  pendingLoginCode = generateLoginCode();

  document.getElementById("login-code-email-text").textContent = account.email;
  document.getElementById("demo-code-note").textContent = "Código de demonstração: " + pendingLoginCode;
  clearFieldError("otp-inputs", "err-login-code");
  clearOtpInputs();
  showAuthView("view-login-code");

  const firstInput = getOtpInputs()[0];
  if (firstInput) firstInput.focus();
}

function setupLoginCodeVerification() {
  document.getElementById("btn-login-code-confirm").addEventListener("click", () => {
    const inputs = getOtpInputs();
    const enteredCode = inputs.map((input) => input.value).join("");

    if (enteredCode.length < 6) {
      setFieldError("otp-inputs", "err-login-code", "Digite os 6 dígitos do código");
      inputs.forEach((input) => { if (!input.value) input.classList.add("input-error"); });
      return;
    }

    if (enteredCode !== pendingLoginCode) {
      setFieldError("otp-inputs", "err-login-code", "Código incorreto. Tente novamente.");
      inputs.forEach((input) => input.classList.add("input-error"));
      clearOtpInputs();
      inputs[0].focus();
      return;
    }

    const account = pendingLoginAccount;
    pendingLoginAccount = null;
    pendingLoginCode = "";
    completeCustomerLogin({ name: account.name, turma: account.turma, email: account.email });
  });

  document.getElementById("btn-resend-login-code").addEventListener("click", () => {
    if (!pendingLoginAccount) return;
    pendingLoginCode = generateLoginCode();
    document.getElementById("demo-code-note").textContent = "Código de demonstração: " + pendingLoginCode;
    clearFieldError("otp-inputs", "err-login-code");
    clearOtpInputs();
    getOtpInputs()[0].focus();
  });

  setupOtpInputsNavigation();
}

/* ---------- Conclui login do cliente e entra no app ---------- */
function completeCustomerLogin(customerData) {
  sessionStorage.setItem("cantina_customer", JSON.stringify(customerData));
  AppState.customer = customerData;
  enterApp();
}

function customerLogout() {
  sessionStorage.removeItem("cantina_customer");
  AppState.customer = null;
  AppState.cart = [];
  showScreen("screen-customer-login");
  document.getElementById("form-login").reset();
  showAuthView("view-login");
}

/* ---------- LOGIN do admin (painel) ---------- */
function setupAdminLoginForm() {
  document.getElementById("form-admin-login").addEventListener("submit", (e) => {
    e.preventDefault();
    const passwordInput = document.getElementById("admin-password");
    const errorLine = document.getElementById("admin-error-line");
    const errorText = errorLine.querySelector("span");
    const value = passwordInput.value;

    const now = Date.now();
    if (AppState.adminLockedUntil > now) {
      const secondsLeft = Math.ceil((AppState.adminLockedUntil - now) / 1000);
      errorText.textContent = `Muitas tentativas. Tente novamente em ${secondsLeft}s.`;
      errorLine.classList.remove("hidden");
      passwordInput.value = "";
      shakeInput("admin-password");
      return;
    }

    if (value === ADMIN_PASSWORD) {
      errorLine.classList.add("hidden");
      passwordInput.classList.remove("input-error");
      AppState.adminFailedAttempts = 0;
      sessionStorage.setItem("cantina_auth", "true");
      AppState.isAdminAuthenticated = true;
      enterApp();
      navigateTo("panel");
    } else {
      AppState.adminFailedAttempts += 1;
      if (AppState.adminFailedAttempts >= MAX_LOGIN_ATTEMPTS) {
        AppState.adminLockedUntil = now + LOGIN_LOCKOUT_MS;
        AppState.adminFailedAttempts = 0;
        errorText.textContent = "Muitas tentativas. Tente novamente em 60s.";
      } else {
        errorText.textContent = "Senha incorreta. Tente novamente.";
      }
      errorLine.classList.remove("hidden");
      passwordInput.classList.add("input-error");
      passwordInput.value = "";
      shakeInput("admin-password");
    }
  });
}

function adminLogout() {
  sessionStorage.removeItem("cantina_auth");
  AppState.isAdminAuthenticated = false;
  navigateTo("home");
  togglePanelVisibility();
}

/* ---------- Inicialização do módulo ---------- */
function initAuth() {
  setupPasswordToggles();
  setupAuthNavigation();
  setupCustomerLoginForm();
  setupCustomerRegisterForm();
  setupEmailVerify();
  setupLoginCodeVerification();
  setupAdminLoginForm();
}
