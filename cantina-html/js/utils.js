/* =========================================================
   UTILS.JS — Funções utilitárias compartilhadas
   ---------------------------------------------------------
   Centraliza helpers usados por múltiplos módulos: sanitização
   de HTML (proteção contra XSS), hashing de senha, notificações
   toast, debounce e máscara de telefone.
   ========================================================= */

"use strict";

/**
 * Escapa caracteres especiais de HTML para evitar XSS ao inserir
 * dados fornecidos pelo usuário (nome, turma, observações...)
 * dentro de innerHTML.
 * @param {unknown} value
 * @returns {string}
 */
function escapeHtml(value) {
  const str = value === null || value === undefined ? "" : String(value);
  return str.replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

/**
 * Limita a frequência de execução de uma função (usado no scroll-spy).
 * @param {Function} fn
 * @param {number} wait
 */
function debounce(fn, wait = 100) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/**
 * Formata progressivamente um número de telefone brasileiro
 * enquanto o usuário digita: (11) 99999-9999
 * @param {string} value
 */
function formatPhoneBR(value) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

/**
 * Gera um salt aleatório em hexadecimal.
 */
function generateSalt(bytes = 16) {
  const arr = new Uint8Array(bytes);
  (window.crypto || window.msCrypto).getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Deriva um hash SHA-256 (salt + senha) usando a Web Crypto API.
 * Observação: como esta aplicação roda inteiramente no navegador
 * (sem backend), isto não substitui uma autenticação server-side
 * real — mas evita manter a senha em texto puro no banco local,
 * que é a prática mínima recomendada mesmo em protótipos.
 * @param {string} password
 * @param {string} salt
 * @returns {Promise<string>} hash em hexadecimal
 */
async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(salt + ":" + password);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Verifica uma senha em texto puro contra um hash + salt armazenados.
 */
async function verifyPassword(password, salt, hash) {
  const computed = await hashPassword(password, salt);
  return computed === hash;
}

/* ---------- Sistema de notificações (toast) ---------- */
function ensureToastContainer() {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-atomic", "true");
    document.body.appendChild(container);
  }
  return container;
}

/**
 * Exibe uma notificação toast temporária.
 * @param {string} message
 * @param {"success"|"error"|"info"} type
 */
function showToast(message, type = "success") {
  const container = ensureToastContainer();
  const icons = {
    success: "fa-solid fa-circle-check",
    error: "fa-solid fa-circle-exclamation",
    info: "fa-solid fa-circle-info",
  };

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<i class="${icons[type] || icons.info}"></i><span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    toast.addEventListener("transitionend", () => toast.remove(), { once: true });
    setTimeout(() => toast.remove(), 500);
  }, 3200);
}

/**
 * Alterna o estado de "carregando" de um botão de submit, desabilitando-o
 * e trocando seu texto — evita duplo envio de formulários assíncronos.
 * @param {HTMLButtonElement} button
 * @param {boolean} isLoading
 * @param {string} label
 */
function setButtonLoading(button, isLoading, label) {
  if (!button) return;
  if (isLoading) {
    button.dataset.originalText = button.dataset.originalText || button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>&nbsp; ${escapeHtml(label || "Carregando...")}`;
  } else {
    button.disabled = false;
    button.innerHTML = button.dataset.originalText || label || button.innerHTML;
  }
}

/* ---------- Focus trap simples para drawers/menus ---------- */
function trapFocus(container, onEscape) {
  const focusable = container.querySelectorAll(
    'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])'
  );
  if (focusable.length === 0) return () => {};
  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  function handleKeydown(e) {
    if (e.key === "Escape" && onEscape) {
      onEscape();
      return;
    }
    if (e.key !== "Tab") return;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  container.addEventListener("keydown", handleKeydown);
  return () => container.removeEventListener("keydown", handleKeydown);
}
