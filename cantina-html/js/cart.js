/* =========================================================
   CART.JS — Carrinho de compras (drawer + botão flutuante)
   ========================================================= */

"use strict";

let releaseCartFocusTrap = null;

function addToCart(item) {
  const existing = AppState.cart.find((c) => c.id === item.id);
  if (existing) {
    existing.qty += 1;
  } else {
    AppState.cart.push({ ...item, qty: 1 });
  }
  renderMenu();
  renderCartDrawer();
  updateCartBadge();
}

function updateCartQty(id, qty) {
  if (qty <= 0) {
    AppState.cart = AppState.cart.filter((c) => c.id !== id);
  } else {
    const item = AppState.cart.find((c) => c.id === id);
    if (item) item.qty = qty;
  }
  renderMenu();
  renderCartDrawer();
  updateCartBadge();
}

function removeFromCart(id) {
  AppState.cart = AppState.cart.filter((c) => c.id !== id);
  renderMenu();
  renderCartDrawer();
  updateCartBadge();
}

function updateCartBadge() {
  const totalItems = getCartTotalItems(AppState.cart);
  const badge = document.getElementById("cart-badge");
  badge.textContent = totalItems;
  badge.classList.toggle("hidden", totalItems === 0);
}

function renderCartDrawer() {
  const itemsWrap = document.getElementById("drawer-items");
  const footer = document.getElementById("drawer-footer");
  const totalEl = document.getElementById("drawer-total");

  if (AppState.cart.length === 0) {
    itemsWrap.innerHTML = `
      <div class="cart-empty">
        <i class="fa-solid fa-bag-shopping"></i>
        <p class="muted">Seu carrinho está vazio</p>
      </div>
    `;
    footer.classList.add("hidden");
    return;
  }

  itemsWrap.innerHTML = "";
  AppState.cart.forEach((item) => {
    const row = document.createElement("div");
    row.className = "cart-item-row";
    row.innerHTML = `
      <div class="cart-item-info">
        <p class="cart-item-name">${escapeHtml(item.name)}</p>
        <p class="cart-item-price">${formatBRL(item.price * item.qty)}</p>
      </div>
      <div class="qty-controls">
        <button class="qty-btn" data-qty-action="dec" data-id="${item.id}" aria-label="Diminuir quantidade de ${escapeHtml(item.name)}"><i class="fa-solid fa-minus" aria-hidden="true"></i></button>
        <span class="qty-value">${item.qty}</span>
        <button class="qty-btn" data-qty-action="inc" data-id="${item.id}" aria-label="Aumentar quantidade de ${escapeHtml(item.name)}"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>
        <button class="remove-btn" data-remove-id="${item.id}" aria-label="Remover ${escapeHtml(item.name)} do carrinho"><i class="fa-solid fa-trash" aria-hidden="true"></i></button>
      </div>
    `;
    itemsWrap.appendChild(row);
  });

  itemsWrap.querySelectorAll("[data-qty-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.getAttribute("data-id"));
      const action = btn.getAttribute("data-qty-action");
      const item = AppState.cart.find((c) => c.id === id);
      if (!item) return;
      updateCartQty(id, action === "inc" ? item.qty + 1 : item.qty - 1);
    });
  });

  itemsWrap.querySelectorAll("[data-remove-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      removeFromCart(Number(btn.getAttribute("data-remove-id")));
    });
  });

  totalEl.textContent = formatBRL(getCartTotal(AppState.cart));
  footer.classList.remove("hidden");
}

function openCartDrawer() {
  const drawer = document.getElementById("cart-drawer");
  drawer.classList.add("open");
  document.getElementById("drawer-overlay").classList.remove("hidden");
  drawer.setAttribute("aria-hidden", "false");
  releaseCartFocusTrap = trapFocus(drawer, closeCartDrawer);
  const closeBtn = document.getElementById("close-drawer");
  if (closeBtn) closeBtn.focus();
}

function closeCartDrawer() {
  const drawer = document.getElementById("cart-drawer");
  drawer.classList.remove("open");
  document.getElementById("drawer-overlay").classList.add("hidden");
  drawer.setAttribute("aria-hidden", "true");
  if (releaseCartFocusTrap) { releaseCartFocusTrap(); releaseCartFocusTrap = null; }
  document.getElementById("cart-fab").focus();
}

function initCart() {
  document.getElementById("cart-fab").addEventListener("click", openCartDrawer);
  document.getElementById("close-drawer").addEventListener("click", closeCartDrawer);
  document.getElementById("drawer-overlay").addEventListener("click", closeCartDrawer);
  document.getElementById("drawer-checkout").addEventListener("click", () => {
    closeCartDrawer();
    navigateTo("reservation");
  });

  renderCartDrawer();
  updateCartBadge();
}
