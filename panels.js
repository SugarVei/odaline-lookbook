(() => {
  "use strict";

  const catalog = () => window.ODALINE_LOOKS || [];
  const pieces = () => catalog().flatMap(look => look.products);
  const pieceById = id => pieces().find(piece => String(piece.id) === String(id));
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const money = value => new Intl.NumberFormat("en-IE", {
    style: "currency", currency: "EUR", maximumFractionDigits: 0
  }).format(value);
  const number = look => String(look.number).padStart(2, "0");

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem("odaline." + key)) ?? fallback; }
    catch { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem("odaline." + key, JSON.stringify(value)); } catch {}
    window.dispatchEvent(new CustomEvent("odaline:update"));
  }

  let bag = read("bag", []);
  let saved = read("favorites", []);
  let profile = read("profile", "");
  bag = Array.isArray(bag) ? bag.filter(row => row && pieceById(row.id) && Number.isInteger(row.qty) && row.qty > 0) : [];
  saved = Array.isArray(saved) ? saved.filter(id => pieceById(id)) : [];
  let dialog;
  let action;
  let currentPiece;
  let searchTerm = "";
  const bagCount = () => bag.reduce((sum, row) => sum + row.qty, 0);
  const isFavorite = piece => saved.includes(String(piece?.id ?? piece));

  function toggleFavorite(piece) {
    const id = String(piece?.id ?? piece);
    saved = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id];
    write("favorites", saved);
    return saved.includes(id);
  }

  function pieceRow(piece, trailing = "") {
    return `<div class="od-piece-row"><button class="od-piece-link" type="button" data-piece="${esc(piece.id)}">
      <img src="${esc(piece.thumbnail)}" alt="" loading="lazy"><span><strong>${esc(piece.name)}</strong>
      <small>${esc(money(piece.price))}</small></span></button>${trailing}</div>`;
  }
  const empty = message => `<p class="od-panel-message">${esc(message)}</p>`;
  const button = (event, caption) =>
    `<button type="button" class="od-panel-button" data-panel="${event}">${esc(caption)}</button>`;
  function searchResults(query) {
    const term = query.trim().toLowerCase();
    const results = pieces().filter(piece => piece.name.toLowerCase().includes(term));
    return results.map(piece => pieceRow(piece)).join("") || empty("No pieces found.");
  }
  function activeLook() {
    const active = window.OdalineRunway?.activeLook;
    return typeof active === "number" ? catalog()[active] : active || catalog()[0];
  }
  function render() {
    dialog.classList.toggle("od-detail-view", action === "photo");
    let title = "", content = "", label = "Autumn Winter 2026";
    switch (action) {
      case "product": {
        const p = currentPiece;
        if (!p) return;
        title = p.name;
        content = `<button class="od-photo-link" type="button" data-panel="photo" aria-label="View 4K image of ${esc(p.name)}"><img class="od-product-photo" src="${esc(p.image)}" alt=""><span>View 4K image</span></button>
          <p class="od-finish">${esc(p.color)} · ${esc(p.material)}</p>
          <p class="od-price">${money(p.price)}</p>${button("add", "Add to bag")}
          <button type="button" class="od-text-button" data-panel="favorite" aria-pressed="${isFavorite(p)}">${isFavorite(p) ? "Remove from saved pieces" : "Save piece"}</button>`;
        break;
      }
      case "photo":
        title = currentPiece.name;
        label = "Product detail · 4K";
        content = `<div class="od-detail-scroll"><button type="button" class="od-detail-scale" data-panel="zoom" aria-label="Zoom image" aria-pressed="false"><img src="${esc(currentPiece.detailImage)}" alt="${esc(title)}"></button></div>
          <button class="od-text-button" type="button" data-panel="back-product">Back to product</button>`;
        break;
      case "search":
        title = "Search";
        content = `<label class="od-panel-label" for="od-query">Find a piece</label>
          <input class="od-input" type="search" id="od-query" placeholder="Search the collection" value="${esc(searchTerm)}" autocomplete="off">
          <div id="od-results">${searchResults(searchTerm)}</div>`;
        break;
      case "bag": {
        title = "Bag (" + bagCount() + ")";
        let subtotal = 0;
        content = bag.map(row => {
          const piece = pieceById(row.id);
          if (!piece) return "";
          subtotal += piece.price * row.qty;
          return pieceRow(piece, `<div class="od-quantity"><button type="button" data-change="-1" data-id="${esc(row.id)}" aria-label="Decrease quantity of ${esc(piece.name)}">−</button><span>${row.qty}</span><button type="button" data-change="1" data-id="${esc(row.id)}" aria-label="Increase quantity of ${esc(piece.name)}">+</button></div>`);
        }).join("");
        content += bag.length ? `<p class="od-total"><span>Subtotal</span><strong>${money(subtotal)}</strong></p>` : empty("Your bag is empty.");
        content += button("close", "Continue browsing");
        break;
      }
      case "signin":
        label = "Odaline";
        title = profile ? "My account" : "Sign in";
        content = profile ? `${empty(profile)}${button("signout", "Clear local profile")}` :
          `<p class="od-panel-message">Keep a profile on this device.</p><form id="od-profile"><label class="od-panel-label" for="od-email">Email address</label><input class="od-input" id="od-email" name="email" type="email" required autocomplete="email"><button class="od-panel-button" type="submit">Save local profile</button></form>`;
        content += `<h3 class="od-panel-subtitle">Saved pieces (${saved.length})</h3>${saved.map(pieceById).filter(Boolean).map(p => pieceRow(p)).join("") || empty("Your saved pieces will appear here.")}`;
        break;
      case "atelier":
        title = "Atelier";
        content = `<p class="od-section-intro">Salt Line</p>` + catalog().map((look, i) =>
          `<button type="button" class="od-look-row" data-look="${i}"><span>Look ${esc(number(look))}</span><em>${esc(look.name)}</em><span aria-hidden="true">↗</span></button>`).join("");
        break;
      case "journal":
        title = "Journal";
        content = `<p class="od-section-intro">Salt Line</p><p class="od-journal-copy">Wool and suede weathered by sea air, cut long and loose for the walk home along the harbour wall.</p>${button("close", "View runway")}`;
        break;
      default: {
        const look = activeLook();
        if (!look) return;
        title = look.name;
        label = "Shop the look · Look " + number(look);
        content = look.products.map(p => pieceRow(p)).join("");
      }
    }
    dialog.innerHTML = `<div class="od-panel-head"><span class="od-panel-label">${esc(label)}</span><button type="button" class="od-panel-close" data-panel="close" aria-label="Close"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" stroke="currentColor" stroke-width="1.15"/></svg></button></div><h2 id="od-panel-title">${esc(title)}</h2><div class="od-panel-body">${content}</div>`;
    dialog.scrollTop = 0;
  }

  function handleClick(event) {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientY < rect.top || event.clientX >= rect.right || event.clientY >= rect.bottom) dialog.close();
      return;
    }
    const target = event.target.closest("button");
    if (!target) return;
    if (target.hasAttribute("data-piece")) return open("product", pieceById(target.dataset.piece));
    if (target.hasAttribute("data-look")) {
      dialog.close();
      window.OdalineRunway?.go(Number(target.dataset.look));
      return;
    }
    if (target.hasAttribute("data-change")) {
      const row = bag.find(item => String(item.id) === target.dataset.id);
      if (row) row.qty += Number(target.dataset.change);
      bag = bag.filter(item => item.qty > 0);
      write("bag", bag);
      render();
      return;
    }
    switch (target.dataset.panel) {
      case "photo": open("photo"); break;
      case "back-product": open("product", currentPiece); break;
      case "zoom": {
        const scroller = target.parentElement;
        const box = target.getBoundingClientRect();
        const img = target.querySelector("img");
        const scale = Math.min(box.width / 3840, box.height / 3200);
        const fraction = (point, start, available, drawn) => Math.max(0, Math.min(1, (point - start - (available - drawn) / 2) / drawn));
        const x = event.detail ? fraction(event.clientX, box.left, box.width, 3840 * scale) : .5;
        const y = event.detail ? fraction(event.clientY, box.top, box.height, 3200 * scale) : .5;
        const zoomed = target.classList.toggle("at-pixel-size");
        scroller.scrollLeft = zoomed ? img.clientWidth * x - scroller.clientWidth / 2 : 0;
        scroller.scrollTop = zoomed ? img.clientHeight * y - scroller.clientHeight / 2 : 0;
        target.setAttribute("aria-pressed", String(zoomed));
        target.setAttribute("aria-label", zoomed ? "Fit image" : "Zoom image");
        break;
      }
      case "add": {
        const row = bag.find(item => item.id === String(currentPiece.id));
        if (row) row.qty++;
        else bag.push({ id: String(currentPiece.id), qty: 1 });
        write("bag", bag);
        open("bag");
        break;
      }
      case "favorite":
        toggleFavorite(currentPiece);
        target.setAttribute("aria-pressed", isFavorite(currentPiece));
        target.textContent = isFavorite(currentPiece) ? "Remove from saved pieces" : "Save piece";
        break;
      case "signout":
        profile = "";
        write("profile", profile);
        render();
        break;
      case "close": dialog.close(); break;
    }
  }
  function ensureDialog() {
    if (dialog) return;
    dialog = document.createElement("dialog");
    dialog.className = "od-panel";
    dialog.setAttribute("aria-labelledby", "od-panel-title");
    document.body.append(dialog);
    dialog.addEventListener("click", handleClick);
    dialog.addEventListener("input", event => {
      if (event.target.id !== "od-query") return;
      searchTerm = event.target.value;
      dialog.querySelector("#od-results").innerHTML = searchResults(searchTerm);
    });
    dialog.addEventListener("submit", event => {
      if (event.target.id !== "od-profile") return;
      event.preventDefault();
      profile = new FormData(event.target).get("email").trim();
      write("profile", profile);
      render();
    });
  }
  function open(next, piece) {
    ensureDialog();
    if (next === "runway") {
      if (dialog.open) dialog.close();
      return;
    }
    action = next;
    if (next === "search") searchTerm = "";
    if (next === "product") {
      currentPiece = typeof piece === "object" ? piece : pieceById(piece);
      if (!currentPiece) return;
    }
    render();
    if (!dialog.open) dialog.showModal();
    if (action === "search") dialog.querySelector("#od-query").focus();
  }
  window.OdalinePanels = { open, toggleFavorite, isFavorite, bagCount };
})();
