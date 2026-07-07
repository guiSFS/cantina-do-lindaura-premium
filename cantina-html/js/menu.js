/* =========================================================
   MENU.JS — Renderização do cardápio + filtro por categoria
   ========================================================= */

"use strict";

const MENU_TAG_LABELS = {
  Popular: "Mais Pedido",
  Chef: "Sugestão do Chef",
};

function renderMenu() {
  const grid = document.getElementById("menu-grid");
  const filtered = AppState.activeCategory === "Todos"
    ? MENU_ITEMS
    : MENU_ITEMS.filter((item) => item.category === AppState.activeCategory);

  grid.innerHTML = "";

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="menu-empty">
        <i class="fa-solid fa-utensils"></i>
        <p class="muted">Nenhum item encontrado nesta categoria.</p>
      </div>
    `;
    return;
  }

  const fragment = document.createDocumentFragment();

  filtered.forEach((item) => {
    const cartItem = AppState.cart.find((c) => c.id === item.id);
    const tagLabel = MENU_TAG_LABELS[item.tag] || item.tag;

    const card = document.createElement("div");
    card.className = "menu-card";

    card.innerHTML = `
      <div class="menu-card-img-wrap">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" style="object-position: ${escapeHtml(item.objectPosition)};" loading="lazy" width="400" height="300" />
        ${item.tag ? `<span class="menu-tag">${escapeHtml(tagLabel)}</span>` : ""}
      </div>
      <div class="menu-card-body">
        <div class="menu-card-top">
          <h3>${escapeHtml(item.name)}</h3>
          <div class="menu-rating" aria-label="Avaliação ${item.rating.toFixed(1)} de 5">
            <i class="fa-solid fa-star" aria-hidden="true"></i>
            <span>${item.rating.toFixed(1)}</span>
          </div>
        </div>
        <p class="menu-card-desc">${escapeHtml(item.description)}</p>
        <div class="menu-card-bottom">
          <span class="menu-price">${formatBRL(item.price)}</span>
          <button class="add-btn ${cartItem ? "added" : ""}" data-add-id="${item.id}" aria-label="Adicionar ${escapeHtml(item.name)} ao pedido">
            <i class="fa-solid fa-cart-shopping" aria-hidden="true"></i>
            ${cartItem ? `(${cartItem.qty}) Adicionado` : "Pedir"}
          </button>
        </div>
      </div>
    `;

    fragment.appendChild(card);
  });

  grid.appendChild(fragment);

  // Bind dos botões "Pedir"
  grid.querySelectorAll("[data-add-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = Number(btn.getAttribute("data-add-id"));
      const menuItem = MENU_ITEMS.find((i) => i.id === id);
      if (!menuItem) return;
      addToCart({ id: menuItem.id, name: menuItem.name, price: menuItem.price });
      showToast(`${menuItem.name} adicionado ao pedido`, "success");
    });
  });
}

function setupCategoryFilters() {
  const filtersWrap = document.getElementById("category-filters");
  filtersWrap.querySelectorAll(".cat-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.classList.contains("active") ? "true" : "false");
    btn.addEventListener("click", () => {
      AppState.activeCategory = btn.getAttribute("data-cat");
      filtersWrap.querySelectorAll(".cat-btn").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      renderMenu();
    });
  });
}

function initMenu() {
  setupCategoryFilters();
  renderMenu();
}
