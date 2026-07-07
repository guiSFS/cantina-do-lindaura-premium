/* =========================================================
   RESERVATION.JS — Formulário de reserva + tela de confirmação
   ========================================================= */

"use strict";

function setupPhoneMask() {
  const input = document.getElementById("res-phone");
  input.addEventListener("input", () => {
    const cursorWasAtEnd = input.selectionStart === input.value.length;
    input.value = formatPhoneBR(input.value);
    if (cursorWasAtEnd) input.setSelectionRange(input.value.length, input.value.length);
  });
}

function setupReservationForm() {
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("res-date").setAttribute("min", today);
  setupPhoneMask();

  // Pré-preenche nome/turma do cliente logado
  if (AppState.customer) {
    document.getElementById("res-name").value = AppState.customer.name || "";
    document.getElementById("res-guests").value = AppState.customer.turma || "";
  }

  const form = document.getElementById("form-reservation");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("res-name").value.trim();
    const phone = document.getElementById("res-phone").value.trim();
    const date = document.getElementById("res-date").value;
    const guests = document.getElementById("res-guests").value.trim();
    const notes = document.getElementById("res-notes").value.trim();

    clearFieldError("res-name", "err-res-name");
    clearFieldError("res-phone", "err-res-phone");
    clearFieldError("res-date", "err-res-date");

    let hasError = false;
    if (!name) { setFieldError("res-name", "err-res-name", "Nome é obrigatório"); hasError = true; }
    if (!phone) {
      setFieldError("res-phone", "err-res-phone", "Telefone é obrigatório"); hasError = true;
    } else if (phone.replace(/\D/g, "").length < 10) {
      setFieldError("res-phone", "err-res-phone", "Telefone incompleto"); hasError = true;
    }
    if (!date) { setFieldError("res-date", "err-res-date", "Data é obrigatória"); hasError = true; }
    else if (date < today) { setFieldError("res-date", "err-res-date", "Escolha uma data futura"); hasError = true; }
    if (hasError) return;

    const reservation = {
      id: generateId(),
      name,
      phone,
      date,
      guests,
      notes,
      cart: [...AppState.cart],
      createdAt: new Date().toISOString(),
    };

    const submitBtn = form.querySelector('button[type="submit"]');
    setButtonLoading(submitBtn, true, "Confirmando...");

    try {
      await saveReservation(reservation);
      AppState.reservations.unshift(reservation);
      AppState.cart = [];
      renderMenu();
      renderCartDrawer();
      updateCartBadge();
      renderPanel();
      showReservationSuccess(reservation);
      showToast("Reserva confirmada com sucesso!", "success");
    } catch (err) {
      console.error("Erro ao salvar reserva:", err);
      showToast("Não foi possível confirmar a reserva. Tente novamente.", "error");
    } finally {
      setButtonLoading(submitBtn, false, "Confirmar Reserva");
    }
  });

  document.getElementById("btn-new-reservation").addEventListener("click", () => {
    form.reset();
    if (AppState.customer) {
      document.getElementById("res-name").value = AppState.customer.name || "";
      document.getElementById("res-guests").value = AppState.customer.turma || "";
    }
    document.getElementById("res-date").setAttribute("min", new Date().toISOString().split("T")[0]);
    showReservationForm();
  });
}

function showReservationForm() {
  document.getElementById("reservation-form-view").classList.remove("hidden");
  document.getElementById("reservation-success-view").classList.add("hidden");
}

function showReservationSuccess(reservation) {
  document.getElementById("reservation-form-view").classList.add("hidden");
  document.getElementById("reservation-success-view").classList.remove("hidden");

  document.getElementById("success-name").textContent = reservation.name;

  const formattedDate = new Date(reservation.date + "T12:00").toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  document.getElementById("success-date").textContent = formattedDate;

  const guestsLabel = `${reservation.guests} ${Number(reservation.guests) > 1 ? "pessoas" : "pessoa"}`;
  document.getElementById("success-guests").textContent = reservation.guests ? guestsLabel : "—";

  document.getElementById("success-phone").textContent = reservation.phone;

  const cartBox = document.getElementById("success-cart-box");
  const cartList = document.getElementById("success-cart-list");

  if (reservation.cart.length > 0) {
    cartBox.classList.remove("hidden");
    cartList.innerHTML = "";
    reservation.cart.forEach((item) => {
      const line = document.createElement("div");
      line.className = "cart-line";
      line.innerHTML = `
        <span><span class="qty-prefix">${item.qty}×</span>${escapeHtml(item.name)}</span>
        <span class="line-price">${formatBRL(item.price * item.qty)}</span>
      `;
      cartList.appendChild(line);
    });
    const totalLine = document.createElement("div");
    totalLine.className = "cart-line total-line";
    totalLine.innerHTML = `
      <span>Total</span>
      <span class="line-price">${formatBRL(getCartTotal(reservation.cart))}</span>
    `;
    cartList.appendChild(totalLine);
  } else {
    cartBox.classList.add("hidden");
  }

  // Rola até a seção de reserva para mostrar a confirmação
  document.getElementById("section-reservation").scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Carrega as reservas persistidas no SQLite assim que o banco estiver pronto. */
async function loadReservationsFromDb() {
  try {
    AppState.reservations = await getReservations();
  } catch (err) {
    console.error("Erro ao carregar reservas:", err);
    AppState.reservations = [];
  } finally {
    AppState.reservationsLoaded = true;
    renderPanel();
  }
}

function initReservation() {
  setupReservationForm();
  loadReservationsFromDb();
}
