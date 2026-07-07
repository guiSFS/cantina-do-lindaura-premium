/* =========================================================
   DB.JS — Banco de dados SQL real (SQLite no navegador via sql.js)
   ---------------------------------------------------------
   Usa o sql.js (SQLite compilado para WebAssembly) para criar um
   banco de dados SQL de verdade, com tabelas e comandos SQL
   (CREATE TABLE, INSERT, SELECT, UPDATE, DELETE...). O arquivo
   binário do banco é persistido no localStorage em Base64, então
   os dados continuam salvos mesmo depois de fechar o navegador.

   Tabelas:
     - accounts           -> contas de clientes (senha com hash + salt)
     - reservations        -> reservas feitas pelos clientes
     - reservation_items   -> itens do carrinho vinculados a cada reserva
   ========================================================= */

"use strict";

const SQL_DB_STORAGE_KEY = "cantina_sql_db_v2";
const SQL_DB_LEGACY_KEY = "cantina_sql_db_v1"; // versão anterior (sem tabela de reservas)

let SQLEngine = null;        // instância do módulo sql.js (SQL)
let dbInstance = null;       // instância do banco de dados (SQL.Database)
let dbReadyPromise = null;   // promessa resolvida quando o banco estiver pronto

/* ---------- Conversões Base64 <-> Uint8Array (para salvar o .db) ---------- */
function uint8ToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/* ---------- Cria/atualiza as tabelas do banco (schema SQL) ---------- */
function createSchema(db) {
  db.run(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      turma TEXT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      date TEXT NOT NULL,
      guests TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS reservation_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reservation_id TEXT NOT NULL,
      item_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      qty INTEGER NOT NULL,
      FOREIGN KEY (reservation_id) REFERENCES reservations(id) ON DELETE CASCADE
    );
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_reservation_items_res ON reservation_items(reservation_id);`);
}

/* ---------- Salva o estado atual do banco no localStorage ---------- */
function persistDatabase() {
  if (!dbInstance) return;
  const data = dbInstance.export(); // Uint8Array com o arquivo SQLite completo
  try {
    localStorage.setItem(SQL_DB_STORAGE_KEY, uint8ToBase64(data));
  } catch (err) {
    console.error("Não foi possível salvar o banco de dados:", err);
    if (typeof showToast === "function") showToast("Não foi possível salvar os dados localmente.", "error");
  }
}

/* ---------- Migração: schema antigo (accounts.password em texto puro) ---------- */
async function migrateLegacyAccountsIfNeeded(db) {
  let hasOldColumn = false;
  try {
    const cols = db.exec("PRAGMA table_info(accounts);");
    if (cols.length > 0) {
      const names = cols[0].values.map((row) => row[1]);
      hasOldColumn = names.includes("password") && !names.includes("password_hash");
    }
  } catch (err) {
    hasOldColumn = false;
  }

  if (!hasOldColumn) return;

  const stmt = db.prepare("SELECT * FROM accounts;");
  const legacyRows = [];
  while (stmt.step()) legacyRows.push(stmt.getAsObject());
  stmt.free();

  db.run("ALTER TABLE accounts RENAME TO accounts_legacy;");
  db.run(`
    CREATE TABLE accounts (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      turma TEXT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  for (const row of legacyRows) {
    const salt = generateSalt();
    const hash = await hashPassword(row.password, salt);
    db.run(
      `INSERT INTO accounts (id, name, turma, email, password_hash, password_salt, verified, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [row.id, row.name, row.turma || "", row.email, hash, salt, row.verified ? 1 : 0, row.created_at]
    );
  }

  db.run("DROP TABLE accounts_legacy;");
}

/* ---------- Inicializa o sql.js e abre/cria o banco ---------- */
function initDatabase() {
  if (dbReadyPromise) return dbReadyPromise;

  dbReadyPromise = initSqlJs({
    locateFile: (file) => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.3/${file}`,
  }).then(async (SQL) => {
    SQLEngine = SQL;
    const saved = localStorage.getItem(SQL_DB_STORAGE_KEY) || localStorage.getItem(SQL_DB_LEGACY_KEY);

    if (saved) {
      try {
        dbInstance = new SQL.Database(base64ToUint8(saved));
      } catch (err) {
        console.error("Banco salvo corrompido, criando um novo:", err);
        dbInstance = new SQL.Database();
      }
    } else {
      dbInstance = new SQL.Database();
    }

    createSchema(dbInstance);
    await migrateLegacyAccountsIfNeeded(dbInstance);
    localStorage.removeItem(SQL_DB_LEGACY_KEY);
    persistDatabase();
    return dbInstance;
  });

  return dbReadyPromise;
}

/* ---------- Helper genérico para rodar SELECTs e obter objetos JS ---------- */
function sqlSelect(query, params = []) {
  const stmt = dbInstance.prepare(query);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

/* ================= API: contas de clientes (tabela "accounts") ================= */
async function dbGetAccounts() {
  await initDatabase();
  const rows = sqlSelect("SELECT * FROM accounts ORDER BY created_at ASC;");
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    turma: r.turma,
    email: r.email,
    passwordHash: r.password_hash,
    passwordSalt: r.password_salt,
    verified: Boolean(r.verified),
    createdAt: r.created_at,
  }));
}

/**
 * Cria ou atualiza uma conta. Se `account.password` (texto puro) for
 * fornecido, ele é convertido em hash+salt antes de ser persistido —
 * o texto puro nunca chega ao banco de dados.
 */
async function dbSaveAccount(account) {
  await initDatabase();

  const existing = sqlSelect("SELECT id, password_hash, password_salt FROM accounts WHERE email = ?;", [account.email]);

  let passwordHash = account.passwordHash;
  let passwordSalt = account.passwordSalt;
  if (account.password) {
    passwordSalt = existing.length > 0 ? existing[0].password_salt : generateSalt();
    passwordHash = await hashPassword(account.password, passwordSalt);
  } else if (existing.length > 0) {
    passwordHash = passwordHash || existing[0].password_hash;
    passwordSalt = passwordSalt || existing[0].password_salt;
  }

  if (existing.length > 0) {
    dbInstance.run(
      `UPDATE accounts SET name = ?, turma = ?, password_hash = ?, password_salt = ?, verified = ? WHERE email = ?;`,
      [account.name, account.turma || "", passwordHash, passwordSalt, account.verified ? 1 : 0, account.email]
    );
  } else {
    dbInstance.run(
      `INSERT INTO accounts (id, name, turma, email, password_hash, password_salt, verified, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        generateId(),
        account.name,
        account.turma || "",
        account.email,
        passwordHash,
        passwordSalt,
        account.verified ? 1 : 0,
        new Date().toISOString(),
      ]
    );
  }

  persistDatabase();
}

/* ================= API: reservas (tabelas "reservations" + "reservation_items") ================= */
async function dbGetReservations() {
  await initDatabase();
  const reservations = sqlSelect("SELECT * FROM reservations ORDER BY created_at DESC;");
  const items = sqlSelect("SELECT * FROM reservation_items ORDER BY id ASC;");

  return reservations.map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone,
    date: r.date,
    guests: r.guests,
    notes: r.notes,
    createdAt: r.created_at,
    cart: items
      .filter((i) => i.reservation_id === r.id)
      .map((i) => ({ id: i.item_id, name: i.name, price: i.price, qty: i.qty })),
  }));
}

async function dbSaveReservation(reservation) {
  await initDatabase();

  dbInstance.run(
    `INSERT INTO reservations (id, name, phone, date, guests, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [
      reservation.id,
      reservation.name,
      reservation.phone,
      reservation.date,
      reservation.guests || "",
      reservation.notes || "",
      new Date(reservation.createdAt || Date.now()).toISOString(),
    ]
  );

  for (const item of reservation.cart || []) {
    dbInstance.run(
      `INSERT INTO reservation_items (reservation_id, item_id, name, price, qty) VALUES (?, ?, ?, ?, ?);`,
      [reservation.id, item.id, item.name, item.price, item.qty]
    );
  }

  persistDatabase();
}

async function dbDeleteReservation(id) {
  await initDatabase();
  dbInstance.run(`DELETE FROM reservation_items WHERE reservation_id = ?;`, [id]);
  dbInstance.run(`DELETE FROM reservations WHERE id = ?;`, [id]);
  persistDatabase();
}

/* ---------- Utilitário opcional: roda SQL livre (debug no console) ---------- */
async function runRawSQL(query, params = []) {
  await initDatabase();
  const result = sqlSelect(query, params);
  persistDatabase();
  return result;
}
