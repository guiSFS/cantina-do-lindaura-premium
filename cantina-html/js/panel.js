/* =========================================================
   PANEL.JS — Painel administrativo (reservas + clientes cadastrados)
   ---------------------------------------------------------
   Duas abas:
     - Reservas: tudo que já existia (lista de reservas do SQLite)
     - Clientes cadastrados: TODAS as contas já criadas no site,
       lidas em tempo real da tabela "accounts" do banco SQLite.
   Também oferece exportação em CSV e backup do arquivo .sqlite.
   ========================================================= */

"use strict";

let panelActiveTab = "reservations";
let reservationsSearchTerm = "";
let clientsSearchTerm = "";

/* ---------- Carrega todas as contas cadastradas do banco SQLite ---------- */
async function loadAccountsFromDb() {
  try {
    AppState.accounts = await getAccounts();
  } catch (err) {
    console.error("Erro ao carregar clientes cadastrados:", err);
    AppState.accounts = [];
  } finally {
    AppState.accountsLoaded = true;
    renderPanel();
  }
}

/* ---------- Atualiza os cartões de estatística do topo do painel ---------- */
function renderPanelStats() {
  const totalReservations = AppState.reservations.length;
  const totalAccounts = AppState.accounts.length;
  const totalVerified = AppState.accounts.filter((a) => a.verified).length;

  document.getElementById("stat-reservations").textContent = totalReservations;
  document.getElementById("stat-accounts").textContent = totalAccounts;
  document.getElementById("stat-verified").textContent = totalVerified;
  document.getElementById("tab-count-reservations").textContent = totalReservations;
  document.getElementById("tab-count-clients").textContent = totalAccounts;
}

/* ---------- Alterna entre as abas "Reservas" e "Clientes cadastrados" ---------- */
function setPanelTab(tab) {
  panelActiveTab = tab;
  document.querySelectorAll(".panel-tab-btn").forEach((btn) => {
    const isActive = btn.getAttribute("data-panel-tab") === tab;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", isActive ? "true" : "false");
  });
  document.getElementById("panel-tab-reservations").classList.toggle("hidden", tab !== "reservations");
  document.getElementById("panel-tab-clients").classList.toggle("hidden", tab !== "clients");
}

/* ---------- Renderiza a lista de reservas (aba 1) ---------- */
function renderReservationsList() {
  const emptyBox = document.getElementById("panel-empty");
  const listBox = document.getElementById("panel-list");

  if (!AppState.reservationsLoaded) {
    emptyBox.classList.remove("hidden");
    emptyBox.querySelector("p").textContent = "Carregando reservas...";
    listBox.classList.add("hidden");
    return;
  }

  const term = reservationsSearchTerm.trim().toLowerCase();
  const filtered = AppState.reservations.filter((r) => {
    if (!term) return true;
    return (
      (r.name || "").toLowerCase().includes(term) ||
      (r.guests || "").toLowerCase().includes(term) ||
      (r.phone || "").toLowerCase().includes(term)
    );
  });

  if (AppState.reservations.length === 0) {
    emptyBox.classList.remove("hidden");
    emptyBox.querySelector("p").textContent = "Quando clientes fizerem reservas, elas aparecerão aqui.";
    listBox.classList.add("hidden");
    listBox.innerHTML = "";
    return;
  }

  if (filtered.length === 0) {
    emptyBox.classList.remove("hidden");
    emptyBox.querySelector("p").textContent = "Nenhuma reserva encontrada para essa busca.";
    listBox.classList.add("hidden");
    listBox.innerHTML = "";
    return;
  }

  emptyBox.classList.add("hidden");
  listBox.classList.remove("hidden");
  listBox.innerHTML = "";

  filtered.forEach((r, index) => {
    const total = getCartTotal(r.cart);
    const formattedDate = new Date(r.date + "T12:00").toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    const formattedCreatedAt = new Date(r.createdAt).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const card = document.createElement("div");
    card.className = "reservation-card";

    let cartHtml = `<div class="reservation-order-empty">Sem itens pré-selecionados</div>`;
    if (r.cart.length > 0) {
      const lines = r.cart.map((item) => `
        <div class="cart-line">
          <span><span class="qty-prefix">${item.qty}×</span>${escapeHtml(item.name)}</span>
          <span class="line-price">${formatBRL(item.price * item.qty)}</span>
        </div>
      `).join("");
      cartHtml = `
        <div class="success-cart-head"><i class="fa-solid fa-bag-shopping"></i><span>Pedido</span></div>
        <div class="success-cart-list">
          ${lines}
          <div class="cart-line total-line">
            <span>Total</span>
            <span class="line-price">${formatBRL(total)}</span>
          </div>
        </div>
      `;
    }

    const notesHtml = r.notes ? `
      <div class="reservation-info-row">
        <i class="fa-regular fa-user"></i>
        <div><span class="info-key">Observações</span><span class="info-val">${escapeHtml(r.notes)}</span></div>
      </div>
    ` : "";

    card.innerHTML = `
      <div class="reservation-card-header">
        <div class="reservation-card-header-left">
          <span class="reservation-num">${index + 1}</span>
          <div>
            <p class="reservation-customer-name">${escapeHtml(r.name)}</p>
            <p class="reservation-created-at">Solicitado em ${escapeHtml(formattedCreatedAt)}</p>
          </div>
        </div>
        <button class="delete-reservation-btn" data-delete-id="${escapeHtml(r.id)}" title="Remover reserva" aria-label="Remover reserva de ${escapeHtml(r.name)}">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
      <div class="reservation-card-body">
        <div class="reservation-info-list">
          <div class="reservation-info-row">
            <i class="fa-regular fa-calendar"></i>
            <div><span class="info-key">Data</span><span class="info-val capitalize">${escapeHtml(formattedDate)}</span></div>
          </div>
          <div class="reservation-info-row">
            <i class="fa-solid fa-users"></i>
            <div><span class="info-key">Turma</span><span class="info-val">${escapeHtml(r.guests) || "—"}</span></div>
          </div>
          <div class="reservation-info-row">
            <i class="fa-solid fa-phone"></i>
            <div><span class="info-key">Telefone</span><span class="info-val">${escapeHtml(r.phone)}</span></div>
          </div>
          ${notesHtml}
        </div>
        <div>${cartHtml}</div>
      </div>
    `;

    listBox.appendChild(card);
  });

  listBox.querySelectorAll("[data-delete-id]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-delete-id");
      if (!confirm("Tem certeza que deseja remover esta reserva?")) return;

      btn.disabled = true;
      try {
        await deleteReservation(id);
        AppState.reservations = AppState.reservations.filter((r) => r.id !== id);
        renderPanel();
        showToast("Reserva removida.", "info");
      } catch (err) {
        console.error("Erro ao remover reserva:", err);
        showToast("Não foi possível remover a reserva.", "error");
        btn.disabled = false;
      }
    });
  });
}

/* ---------- Renderiza a lista de clientes cadastrados (aba 2) ---------- */
function renderClientsList() {
  const emptyBox = document.getElementById("clients-empty");
  const gridBox = document.getElementById("client-grid");

  if (!AppState.accountsLoaded) {
    emptyBox.classList.remove("hidden");
    emptyBox.querySelector("p").textContent = "Carregando clientes cadastrados...";
    gridBox.classList.add("hidden");
    return;
  }

  const term = clientsSearchTerm.trim().toLowerCase();
  const filtered = AppState.accounts.filter((a) => {
    if (!term) return true;
    return (
      (a.name || "").toLowerCase().includes(term) ||
      (a.turma || "").toLowerCase().includes(term) ||
      (a.email || "").toLowerCase().includes(term)
    );
  });

  if (AppState.accounts.length === 0) {
    emptyBox.classList.remove("hidden");
    emptyBox.querySelector("p").textContent = "Assim que alguém criar uma conta no site, ela aparecerá aqui.";
    gridBox.classList.add("hidden");
    gridBox.innerHTML = "";
    return;
  }

  if (filtered.length === 0) {
    emptyBox.classList.remove("hidden");
    emptyBox.querySelector("p").textContent = "Nenhum cliente encontrado para essa busca.";
    gridBox.classList.add("hidden");
    gridBox.innerHTML = "";
    return;
  }

  emptyBox.classList.add("hidden");
  gridBox.classList.remove("hidden");
  gridBox.innerHTML = "";

  const sorted = [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  sorted.forEach((account) => {
    const initials = (account.name || "?")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");

    const formattedCreatedAt = new Date(account.createdAt).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const card = document.createElement("div");
    card.className = "client-card";
    card.innerHTML = `
      <div class="client-card-top">
        <div class="client-avatar">${escapeHtml(initials || "?")}</div>
        <div>
          <p class="client-name">${escapeHtml(account.name)}</p>
          <span class="client-verified-badge ${account.verified ? "verified" : "pending"}">
            <i class="fa-solid ${account.verified ? "fa-circle-check" : "fa-clock"}"></i>
            ${account.verified ? "E-mail verificado" : "Verificação pendente"}
          </span>
        </div>
      </div>
      <div class="client-info-row"><i class="fa-regular fa-envelope"></i><span>${escapeHtml(account.email)}</span></div>
      <div class="client-info-row"><i class="fa-solid fa-users"></i><span>${escapeHtml(account.turma) || "Turma não informada"}</span></div>
      <div class="client-card-footer">
        <span>Cadastrado em</span>
        <span>${escapeHtml(formattedCreatedAt)}</span>
      </div>
    `;
    gridBox.appendChild(card);
  });
}

/* ---------- Exportação CSV (abre no Excel/Sheets) ---------- */
function csvEscape(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",;\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

function downloadCsv(filename, rows) {
  const csvContent = rows.map((row) => row.map(csvEscape).join(";")).join("\r\n");
  const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function exportReservationsCsv() {
  if (AppState.reservations.length === 0) {
    showToast("Não há reservas para exportar.", "info");
    return;
  }
  const rows = [["Nome", "Telefone", "Data", "Turma", "Observações", "Itens", "Total (R$)", "Criado em"]];
  AppState.reservations.forEach((r) => {
    const items = r.cart.map((i) => `${i.qty}x ${i.name}`).join(", ");
    rows.push([
      r.name, r.phone, r.date, r.guests || "", r.notes || "",
      items, getCartTotal(r.cart).toFixed(2), new Date(r.createdAt).toLocaleString("pt-BR"),
    ]);
  });
  downloadCsv(`reservas-cantina-lindaura-${Date.now()}.csv`, rows);
  showToast("CSV de reservas exportado.", "success");
}

function exportClientsCsv() {
  if (AppState.accounts.length === 0) {
    showToast("Não há clientes cadastrados para exportar.", "info");
    return;
  }
  const rows = [["Nome", "Turma", "E-mail", "Verificado", "Cadastrado em"]];
  AppState.accounts.forEach((a) => {
    rows.push([a.name, a.turma || "", a.email, a.verified ? "Sim" : "Não", new Date(a.createdAt).toLocaleString("pt-BR")]);
  });
  downloadCsv(`clientes-cadastrados-cantina-lindaura-${Date.now()}.csv`, rows);
  showToast("CSV de clientes exportado.", "success");
}

/* ---------- Backup do banco de dados SQLite (arquivo .sqlite real) ---------- */
async function downloadDatabaseBackup() {
  try {
    await initDatabase();
    const data = dbInstance.export();
    const blob = new Blob([data], { type: "application/x-sqlite3" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cantina-lindaura-backup-${new Date().toISOString().slice(0, 10)}.sqlite`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Backup do banco de dados baixado.", "success");
  } catch (err) {
    console.error("Erro ao gerar backup do banco:", err);
    showToast("Não foi possível gerar o backup.", "error");
  }
}

/* ---------- Renderização geral do painel ---------- */
function renderPanel() {
  renderPanelStats();
  renderReservationsList();
  renderClientsList();
}

function togglePanelVisibility() {
  const panelSection = document.getElementById("section-panel");
  panelSection.classList.toggle("hidden", !AppState.isAdminAuthenticated);
}

function initPanel() {
  document.getElementById("panel-logout-btn").addEventListener("click", adminLogout);
  document.getElementById("panel-backup-btn").addEventListener("click", downloadDatabaseBackup);
  document.getElementById("export-reservations-csv").addEventListener("click", exportReservationsCsv);
  document.getElementById("export-clients-csv").addEventListener("click", exportClientsCsv);

  document.querySelectorAll(".panel-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => setPanelTab(btn.getAttribute("data-panel-tab")));
  });

  document.getElementById("reservations-search").addEventListener("input", debounce((e) => {
    reservationsSearchTerm = e.target.value;
    renderReservationsList();
  }, 150));

  document.getElementById("clients-search").addEventListener("input", debounce((e) => {
    clientsSearchTerm = e.target.value;
    renderClientsList();
  }, 150));

  togglePanelVisibility();
  loadAccountsFromDb();
  renderPanel();
}
