/* =========================================================
   APP.JS — Orquestração geral: telas, navegação, navbar
   ========================================================= */

"use strict";

const SECTION_IDS = {
  home: "section-home",
  menu: "section-menu",
  reservation: "section-reservation",
  contact: "section-contact",
  panel: "section-panel",
};

/* ---------- Controle de telas (login cliente / login admin / app) ---------- */
function showScreen(screenId) {
  document.querySelectorAll(".screen").forEach((el) => el.classList.add("hidden"));
  document.getElementById(screenId).classList.remove("hidden");
  window.scrollTo({ top: 0 });
}

function enterApp() {
  showScreen("screen-app");
  updateCustomerUI();
  togglePanelVisibility();
}

/* ---------- Atualiza nome/turma do cliente na navbar ---------- */
function updateCustomerUI() {
  const customer = AppState.customer;
  if (!customer) return;

  document.getElementById("customer-name-desktop").textContent = customer.name;
  document.getElementById("customer-name-mobile").textContent = customer.name;

  const turmaDesktop = document.getElementById("customer-turma-desktop");
  const turmaMobile = document.getElementById("customer-turma-mobile");
  if (customer.turma) {
    turmaDesktop.textContent = customer.turma;
    turmaMobile.textContent = customer.turma;
    turmaDesktop.classList.remove("hidden");
    turmaMobile.classList.remove("hidden");
  } else {
    turmaDesktop.classList.add("hidden");
    turmaMobile.classList.add("hidden");
  }
}

/* ---------- Navegação entre seções ---------- */
function navigateTo(section) {
  if (section === "panel" && !AppState.isAdminAuthenticated) {
    showScreen("screen-admin-login");
    return;
  }

  AppState.activeSection = section;
  setActiveNavLink(section);
  closeMobileMenu();

  const sectionEl = document.getElementById(SECTION_IDS[section]);
  if (sectionEl) {
    sectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function setActiveNavLink(section) {
  document.querySelectorAll(".nav-link").forEach((link) => {
    const isActive = link.getAttribute("data-nav") === section;
    link.classList.toggle("active", isActive);
    link.setAttribute("aria-current", isActive ? "page" : "false");
  });
}

/* ---------- Navbar: links e menu mobile ---------- */
function setupNavbar() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", () => navigateTo(el.getAttribute("data-nav")));
  });

  const hamburgerBtn = document.getElementById("hamburger-btn");
  hamburgerBtn.addEventListener("click", () => {
    const menu = document.getElementById("mobile-menu");
    const icon = document.querySelector("#hamburger-btn i");
    const isOpen = !menu.classList.contains("hidden");
    if (isOpen) {
      menu.classList.add("hidden");
      icon.className = "fa-solid fa-bars";
      hamburgerBtn.setAttribute("aria-expanded", "false");
    } else {
      menu.classList.remove("hidden");
      icon.className = "fa-solid fa-xmark";
      hamburgerBtn.setAttribute("aria-expanded", "true");
    }
  });

  document.getElementById("customer-logout-desktop").addEventListener("click", customerLogout);
  document.getElementById("customer-logout-mobile").addEventListener("click", customerLogout);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMobileMenu();
  });
}

function closeMobileMenu() {
  document.getElementById("mobile-menu").classList.add("hidden");
  const hamburgerBtn = document.getElementById("hamburger-btn");
  const icon = hamburgerBtn?.querySelector("i");
  if (icon) icon.className = "fa-solid fa-bars";
  if (hamburgerBtn) hamburgerBtn.setAttribute("aria-expanded", "false");
}

/* ---------- Scroll-spy: marca o link ativo conforme a rolagem (com debounce) ---------- */
function setupScrollSpy() {
  const handleScroll = debounce(() => {
    if (document.getElementById("screen-app").classList.contains("hidden")) return;

    const scrollY = window.scrollY + 80;
    const order = ["home", "menu", "reservation", "contact", "panel"];
    let current = "home";

    for (let i = order.length - 1; i >= 0; i--) {
      const el = document.getElementById(SECTION_IDS[order[i]]);
      if (el && !el.classList.contains("hidden") && el.offsetTop <= scrollY) {
        current = order[i];
        break;
      }
    }
    AppState.activeSection = current;
    setActiveNavLink(current);
  }, 60);

  window.addEventListener("scroll", handleScroll, { passive: true });
}

/* ---------- Reveal suave de seções ao rolar a página ---------- */
function setupScrollReveal() {
  const targets = document.querySelectorAll(".reveal");
  if (!targets.length) return;

  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("in-view"));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );

  targets.forEach((el) => observer.observe(el));
}

/* ---------- Inicialização geral ---------- */
async function init() {
  const loadingOverlay = document.getElementById("db-loading-overlay");
  try {
    await initDatabase(); // garante que o banco SQL (SQLite/sql.js) está pronto antes de tudo
  } catch (err) {
    console.error("Erro ao iniciar o banco de dados:", err);
    if (loadingOverlay) {
      loadingOverlay.querySelector("p").textContent = "Erro ao iniciar o banco de dados. Recarregue a página.";
    }
    return;
  }
  if (loadingOverlay) loadingOverlay.classList.add("hidden");

  initAuth();
  setupNavbar();
  setupScrollSpy();
  setupScrollReveal();
  initMenu();
  initCart();
  initReservation();
  initPanel();

  // Decide a tela inicial conforme sessão salva
  if (!AppState.customer) {
    showScreen("screen-customer-login");
  } else {
    enterApp();
  }
}

document.addEventListener("DOMContentLoaded", init);

// Rede de segurança: erros não tratados não devem travar a aplicação silenciosamente.
window.addEventListener("error", (e) => {
  console.error("Erro não tratado:", e.error || e.message);
});
window.addEventListener("unhandledrejection", (e) => {
  console.error("Promise rejeitada sem tratamento:", e.reason);
});
