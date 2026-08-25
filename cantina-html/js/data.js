/* =========================================================
   DATA.JS — Dados estáticos e estado global da aplicação
   ========================================================= */

"use strict";

// Itens do cardápio
const MENU_ITEMS = [
  {
    id: 1,
    name: "Salgados",
    description: "Salgados assados e fritos preparados diariamente na cantina.",
    price: 8.00,
    category: "Salgados",
    image: "assets/img/salgados.jpeg",
    objectPosition: "center",
    rating: 4.9,
    tag: "Popular",
  },
  {
    id: 2,
    name: "Bolo",
    description: "Fatia generosa de bolo caseiro com sabor do dia.",
    price: 10.00,
    category: "Sobremesas",
    image: "assets/img/bolo.jpeg",
    objectPosition: "center",
    rating: 4.8,
    tag: "Popular",
  },
  {
    id: 3,
    name: "Sequilho",
    description: "Biscoito leve e crocante, tradicional e muito saboroso.",
    price: 4.00,
    category: "Industrializados",
    image: "assets/img/sequilho.png",
    objectPosition: "center",
    rating: 4.7,
    tag: null,
  },
  {
    id: 4,
    name: "Polvilho 40g",
    description: "Salgadinho de polvilho crocante em embalagem de 40g.",
    price: 4.00,
    category: "Industrializados",
    image: "assets/img/polvilho.jpeg",
    objectPosition: "center top",
    rating: 4.6,
    tag: null,
  },
  {
    id: 5,
    name: "Polvilho 80g",
    description: "Salgadinho de polvilho crocante em embalagem de 80g.",
    price: 6.00,
    category: "Industrializados",
    image: "assets/img/polvilho.jpeg",
    objectPosition: "center bottom",
    rating: 4.6,
    tag: null,
  },
  {
    id: 6,
    name: "Suco",
    description: "Suco natural gelado disponível em diversos sabores.",
    price: 8.00,
    category: "Bebidas",
    image: "assets/img/suco.jpeg",
    objectPosition: "center",
    rating: 4.8,
    tag: "Popular",
  },
];

const ADMIN_PASSWORD = "CantinaLindaura26";
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 60_000;

// Estado global da aplicação (substitui useState do React)
const AppState = {
  activeSection: "home",
  cart: [],              // [{id, name, price, qty}]
  reservations: [],      // [{id, name, phone, date, guests, notes, cart, createdAt}] — carregado do SQLite
  reservationsLoaded: false,
  accounts: [],          // [{id, name, turma, email, verified, createdAt}] — todas as pessoas cadastradas
  accountsLoaded: false,
  isAdminAuthenticated: sessionStorage.getItem("cantina_auth") === "true",
  customer: (() => {
    try {
      const saved = sessionStorage.getItem("cantina_customer");
      return saved ? JSON.parse(saved) : null;
    } catch (err) {
      console.error("Sessão de cliente corrompida, ignorando:", err);
      sessionStorage.removeItem("cantina_customer");
      return null;
    }
  })(),
  activeCategory: "Todos",
  adminFailedAttempts: 0,
  adminLockedUntil: 0,
};

// Helpers de formatação
function formatBRL(value) {
  return "R$ " + value.toFixed(2).replace(".", ",");
}

function getCartTotal(cart) {
  return cart.reduce((sum, item) => sum + item.price * item.qty, 0);
}

function getCartTotalItems(cart) {
  return cart.reduce((sum, item) => sum + item.qty, 0);
}

// Contas de clientes — agora persistidas em um banco SQL real (SQLite via sql.js)
// Veja js/db.js para o schema (CREATE TABLE) e os comandos SQL (INSERT/SELECT/UPDATE).
// As senhas nunca são armazenadas em texto puro: dbSaveAccount converte
// `account.password` em hash SHA-256 + salt antes de gravar no banco.
async function getAccounts() {
  return dbGetAccounts();
}

async function saveAccount(account) {
  return dbSaveAccount(account);
}

// Reservas — persistidas nas tabelas "reservations" / "reservation_items".
async function getReservations() {
  return dbGetReservations();
}

async function saveReservation(reservation) {
  return dbSaveReservation(reservation);
}

async function deleteReservation(id) {
  return dbDeleteReservation(id);
}

// UUID simples (fallback para crypto.randomUUID)
function generateId() {
  if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  return "id-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}
