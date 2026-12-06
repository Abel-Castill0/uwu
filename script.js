(function () {
  "use strict";
  /* ══════════════════════════════════════════════════════════════
     DATA — PRODUCTOS
  ══════════════════════════════════════════════════════════════ */

  /* ══════════════════════════════════════════════════════════════
     DATA — productos y packs viven en productos.js
     (edita ese archivo para agregar/quitar perfumes, no este)
  ══════════════════════════════════════════════════════════════ */
  if (!window.FO_PRODUCTS) { console.error("FO_PRODUCTS not loaded"); }
  // Conserva los datos históricos de productos retirados del inventario público.
  const products = (window.FO_PRODUCTS || []).filter((p) => p.public !== false);
  // Única fuente de verdad para rutas de la SPA. Las vistas auxiliares se
  // conservan porque los modales informativos las usan internamente.
  const VALID_PAGES = new Set([
    "home", "catalogo", "promos", "checkout", "cart", "modal", "packmodal",
    "faq", "envios", "devoluciones", "terminos", "nosotros",
  ]);
  /* ══════════════════════════════════════════════════════════════
     CONSTANTES
  ══════════════════════════════════════════════════════════════ */
  const PLACEHOLDER_IMG = "img/perfumes_optimized/placeholder.webp";
  /* Imagen por defecto elegante: monograma dorado sobre marrón profundo.
     Se genera en SVG (data URI) cuando el perfume no tiene foto propia. */
  function cardImg(p) {
    const name = (p && (p.name || p.brand)) || "Fragrance Obsession";
    const label = name.replace(/[^\w\s-]/g, "");
    const initials = label.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "FO";
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">' +
      '<defs>' +
      '<linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1">' +
      '<stop offset="0" stop-color="#1C130C"/><stop offset="0.5" stop-color="#140E08"/><stop offset="1" stop-color="#0D0A06"/>' +
      '</linearGradient>' +
      '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#E5C896"/><stop offset="0.5" stop-color="#C99B5F"/><stop offset="1" stop-color="#A67C3D"/>' +
      '</linearGradient>' +
      '<radialGradient id="glow" cx="0.5" cy="0.42" r="0.55">' +
      '<stop offset="0" stop-color="#C99B5F" stop-opacity="0.08"/><stop offset="1" stop-color="#C99B5F" stop-opacity="0"/>' +
      '</radialGradient>' +
      '</defs>' +
      '<rect width="600" height="600" fill="url(#bg)"/>' +
      '<rect width="600" height="600" fill="url(#glow)"/>' +
      '<rect x="32" y="32" width="536" height="536" rx="8" fill="none" stroke="url(#gold)" stroke-opacity="0.2" stroke-width="1.5"/>' +
      '<rect x="44" y="44" width="512" height="512" rx="4" fill="none" stroke="url(#gold)" stroke-opacity="0.08" stroke-width="0.5"/>' +
      '<text x="300" y="278" text-anchor="middle" dominant-baseline="central" font-family="Georgia, \'Times New Roman\', serif" font-size="160" font-weight="300" fill="url(#gold)" fill-opacity="0.85">' + initials + '</text>' +
      '<line x1="220" y1="340" x2="380" y2="340" stroke="url(#gold)" stroke-opacity="0.25" stroke-width="1"/>' +
      '<text x="300" y="490" text-anchor="middle" font-family="Georgia, \'Times New Roman\', serif" font-size="18" letter-spacing="8" fill="#C99B5F" fill-opacity="0.4">FRAGRANCE OBSESSION</text>' +
      '</svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }
  /* Imagen específica por tamaño de decant (vial "5ml" / "10 ml").
     Si no hay variante para ese tamaño, cae a la imagen base del producto. */
  function sizeImage(p, size) {
    if (!p || !p.sizeImages) return p && p.cardImage || "";
    return p.sizeImages[size] || p.sizeImages[size + "ml"] || p.sizeImages[size + " ml"] || p.cardImage || "";
  }
  /* ── Decants premium ──────────────────────────────────────────
     Las variantes "5ml_premium" / "10ml_premium" se generan en el modal
     (getDisplayDecantSizes) con precio = normal + PREMIUM_UPLIFT. */
  function isPremiumSize(size) {
    return typeof size === "string" && size.endsWith("_premium");
  }
  /* ── "Próximamente" ─────────────────────────────────────────
     Productos aún sin stock: sus ids van en config.js
     (FO_CONFIG.PROXIMAMENTE). Se muestran con badge, botón
     deshabilitado en la card y aviso en el modal. */
  function isComingSoon(id) {
    const list = FO.PROXIMAMENTE;
    return Array.isArray(list) && list.some((x) => String(x) === String(id));
  }
  /* ── "NO DISPONIBLE" ─────────────────────────────────────────
     A diferencia de public:false (que BORRA el producto del inventario
     y lo desaparece del catálogo), esta marca lo mantiene visible con
     su propio badge y lo bloquea para compra: no se agrega al carrito,
     no entra a combos y no genera precio de compra. Ids en config.js
     (FO_CONFIG.NO_DISPONIBLE). */
  function isUnavailable(id) {
    const list = FO.NO_DISPONIBLE;
    return Array.isArray(list) && list.some((x) => String(x) === String(id));
  }
  /* El agotamiento del frasco es independiente del decant del mismo perfume.
     Solo un producto sin decants propios queda fuera de venta en la card. */
  function isFullBottleSoldOut(product) {
    return !!product && product.fullSoldOut === true &&
      Object.keys(product.decantSizes || {}).length === 0;
  }
  function catalogStockRank(product) {
    return isComingSoon(product.id) || isUnavailable(product.id) || isFullBottleSoldOut(product) ? 1 : 0;
  }
  function baseSizeOf(size) {
    return isPremiumSize(size) ? size.replace("_premium", "") : size;
  }
  /* "5" → "5ml" · "5ml" → "5ml" · "5_premium" → "5ml premium" */
  function sizeLabel(size) {
    const base = isPremiumSize(size) ? baseSizeOf(size) : size;
    const baseLabel = /^\d+$/.test(base) ? base + "ml" : base;
    return isPremiumSize(size) ? baseLabel + " decant premium" : baseLabel;
  }
  /* Etiqueta de talla para un pack en carrito/checkout/WhatsApp.
     Los combos ya no llevan "una talla global": cada perfume dentro del
     pack tiene SU talla (item.includedProducts[].size). Si todas son
     iguales se muestra esa; si difieren, las tallas únicas ordenadas.
     Los packs estáticos (promos) conservan su size normal. */
  function packSizesLabel(item) {
    if (!item.isPack || item.size !== "mixto") return sizeLabel(item.size);
    const sizes = Array.from(new Set((item.includedProducts || []).map((p) => p.size).filter(Boolean)));
    if (sizes.length === 0) return "presentaciones mixtas";
    return sizes
      .map((s) => parseInt(String(s), 10))
      .filter((n) => !isNaN(n))
      .sort((a, b) => a - b)
      .map((n) => n + "ml")
      .join(" / ");
  }
  /* Precio real de UN producto dentro de un pack (carrito, checkout y
     mensaje de WhatsApp): usa el precio congelado al confirmar el combo
     y, si el item vino de un localStorage antiguo sin ese campo, lo
     recalcula contra el catalogo con la talla individual del perfume. */
  function includedProductPrice(p) {
    if (p && typeof p.price === "number") return p.price;
    const prod = p && p.id != null ? getProductById(p.id) : null;
    const size = p && p.size != null ? String(p.size).replace(/ml$/i, "") : "";
    if (!prod || !prod.decantSizes || prod.decantSizes[size] == null) return null;
    return prod.decantSizes[size];
  }
  function getPremiumUplift(basePrice) {
    if (typeof basePrice !== "number") return 0;
    const lastDigit = basePrice % 10;
    if (lastDigit === 5) return 4;
    if (lastDigit === 9) return 6;
    return 0;
  }
  function getDisplayDecantSizes(product) {
    const sizes = Object.assign({}, product.decantSizes || {});
    if (FO.PREMIUM_DECANTS === false) return sizes;
    // Solo 5ml y 10ml pueden tener variante premium; el resto de tamaños
    // (1, 2, 3, 20, 30...) se mantienen solo en su versión base. getPremiumUplift
    // sigue usando basePrice % 10 (termina en 5 → +4, en 9 → +6, otro → 0).
    if (sizes["5"] && !sizes["5_premium"]) {
      sizes["5_premium"] = sizes["5"] + getPremiumUplift(sizes["5"]);
    }
    if (sizes["10"] && !sizes["10_premium"]) {
      sizes["10_premium"] = sizes["10"] + getPremiumUplift(sizes["10"]);
    }
    return sizes;
  }
  /* ⚠️ Valores del negocio centralizados en config.js (window.FO_CONFIG).
     Edita SOLO config.js. Los fallbacks evitan romper si falta el archivo. */
  const FO = window.FO_CONFIG || {};
  const WHATSAPP_NUMBER = FO.WHATSAPP_NUMBER || "51994467586";
  const MERCADOPAGO_LINK = ""; /* ej. "https://mpago.la/XXXXX" — link de pago cuando exista */
  const SITE_URL = FO.SITE_URL || "https://www.fraganceobession.com/";
  // Modo desarrollo (solo localhost): habilita logs de diagnóstico.
  const IS_DEV = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  /* ── Google Analytics: envío seguro de eventos (no falla sin ID) ── */
  function track(name, params) {
    try {
      if (typeof window.gtag === "function") window.gtag("event", name, params || {});
    } catch (e) { /* noop */ }
  }

  /* ── SEO dinámico por producto (meta tags al compartir ?producto=ID) ── */
  const META = {};
  function metaEl(sel) { return document.querySelector(sel); }
  function snapshotMeta() {
    META.title = document.title;
    META.desc = metaEl('meta[name="description"]')?.content || "";
    META.ogTitle = metaEl('meta[property="og:title"]')?.content || "";
    META.ogDesc = metaEl('meta[property="og:description"]')?.content || "";
    META.ogImage = metaEl('meta[property="og:image"]')?.content || "";
    META.ogUrl = metaEl('meta[property="og:url"]')?.content || "";
    META.canonical = metaEl('link[rel="canonical"]')?.href || SITE_URL;
  }
  function setMeta(map) {
    if (map.title != null) document.title = map.title;
    const set = (sel, attr, val) => { const el = metaEl(sel); if (el && val != null) el.setAttribute(attr, val); };
    set('meta[name="description"]', "content", map.desc);
    set('meta[property="og:title"]', "content", map.ogTitle);
    set('meta[property="og:description"]', "content", map.ogDesc);
    set('meta[property="og:image"]', "content", map.ogImage);
    set('meta[name="twitter:image"]', "content", map.ogImage);
    set('meta[property="og:url"]', "content", map.ogUrl);
    set('link[rel="canonical"]', "href", map.canonical);
  }
  function setProductMeta(product) {
    const decantVals = Object.values(product.decantSizes || {});
    const hasDecants = decantVals.length > 0;
    const min = hasDecants ? Math.min(...decantVals) : (Object.values(product.fullSizes || {})[0] || null);
    const desde = hasDecants && min ? `Desde ${formatPrice(min)}. ` : min ? `${formatPrice(min)}. ` : "";
    const img = product.cardImage ? (/^https?:\/\//i.test(product.cardImage) ? product.cardImage : SITE_URL + product.cardImage) : META.ogImage;
    const url = SITE_URL + "?producto=" + product.id;
    setMeta({
      title: `${product.name} · FRAGRANCE OBSESSION`,
      desc: `Compra ${product.name} de ${product.brand} en decant. ${desde}Envíos a todo el Perú.`,
      ogTitle: `${product.name} · ${product.brand}`,
      ogDesc: `${product.name} de ${product.brand} en decant. ${desde}FRAGRANCE OBSESSION.`,
      ogImage: img,
      ogUrl: url,
      canonical: url,
    });
  }
  function restoreMeta() {
    setMeta({
      title: META.title, desc: META.desc, ogTitle: META.ogTitle, ogDesc: META.ogDesc,
      ogImage: META.ogImage, ogUrl: META.ogUrl, canonical: META.canonical,
    });
  }

  /* Imágenes de producto: productos.js ya apunta directamente a
     img/perfumes_optimized/*.webp (generadas con `node tools/optimize-images.js`,
     1000px · q82). No hace falta srcset: una sola capa optimizada sirve
     tanto el grid como el modal sin peso extra. */

  /* ══════════════════════════════════════════════════════════════
     STATE
  ══════════════════════════════════════════════════════════════ */
  let cart = [];
  let activeFilters = { category: null, gender: null, brand: null };
  let searchTerm = "";
  let quickFilter = "todos";
  // Los packs (type: "group") viven en el mismo array pero NO son perfumes:
  // no deben aparecer en catálogo, búsqueda ni filtros rápidos.
  const isProduct = (p) => !p.type || p.type === "product";
  const QUICK_FILTERS = {
    todos: (p) => !p.tester && isProduct(p),
    hombre: (p) => !p.tester && isProduct(p) && p.gender === "masculino",
    mujer: (p) => !p.tester && isProduct(p) && p.gender === "femenino",
    unisex: (p) => !p.tester && isProduct(p) && p.gender === "unisex",
    nicho: (p) => !p.tester && isProduct(p) && p.category === "nicho",
    disenador: (p) => !p.tester && isProduct(p) && p.category === "disenador",
  };
  let currentModalProduct = null;
  let currentModalView = "full";
  let currentModalSize = null;
  let currentPage = "home";
  let catalogVisibleCount = 24;
  let catalogPrevVisibleCount = 0;
  /* ── Brand explorer state ── */
  let _catalogBrandsCache = null;
  let _brandExplorerSearch = "";
  let _brandExplorerTrigger = null;
  let _brandExplorerSource = "catalog";
  let _catalogBrandLetter = "";
  function getCatalogBrands() {
    if (_catalogBrandsCache) return _catalogBrandsCache;
    const brandSet = new Set();
    products.forEach(function (p) {
      if (isProduct(p) && p.brand) brandSet.add(p.brand.trim());
    });
    _catalogBrandsCache = [...brandSet].sort(function (a, b) {
      return a.localeCompare(b, "es", { sensitivity: "base" });
    });
    return _catalogBrandsCache;
  }
  function getBrandGroups(brands) {
    const groups = {};
    brands.forEach(function (b) {
      const first = stripAccents(b.charAt(0)).toUpperCase();
      const key = /[A-Z]/.test(first) ? first : "#";
      if (!groups[key]) groups[key] = [];
      groups[key].push(b);
    });
    return groups;
  }
  function stripAccents(s) {
    return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  /* ── Pack Builder state ─────────────────────────────────────────
     NO existe un "tamano global del combo". El estado es un mapa
     id -> tallaIndividual: un perfume esta seleccionado SI está en el
     mapa, y SU talla es el valor guardado para ese id (null = seleccionado
     todavia sin talla, caso que bloquea confirmar pero nunca elimina la
     seleccion). Cambiar la talla de un perfume solo reescribe SU entrada.
     Ejemplo valido: { 12: "2", 34: "3", 56: "5", 78: "10" }. */
  let comboSelections = new Map();
  let comboSearchQuery = "";
  const COMBO_MIN = 3;
  /* Universo comercial de tallas de combo (mismo que ofrecia el antiguo
     selector global). Cada fila muestra SOLO las que existen en
     decantSizes de ese producto. */
  const COMBO_SIZES = ["1", "2", "3", "5", "10"];
  /* Talla por defecto al marcar un perfume: 3ml si existe, si no la
     primera disponible del universo. Solo es un punto de partida — la
     talla final siempre la decide el usuario por perfume. */
  const COMBO_SIZE_PREFERENCE = ["3", "2", "5", "1", "10"];
  /* currentSearchTerm eliminado — búsqueda removida */

  try {
    const saved = localStorage.getItem("fo_cart_v4");
    if (saved) cart = JSON.parse(saved);
  } catch (e) {
    cart = [];
  }
  /* Carrito persistido + catálogo que cambia con el tiempo (ej. un producto
     pasa a "Próximamente", se retira del catálogo, cambia de precio, o el
     tamaño guardado ya no existe) pueden desincronizarse: un pedido con un
     ítem inválido no debe poder confirmarse por WhatsApp/Mercado Pago.
     Única fuente de verdad (sanitizeCartAvailability, definida más abajo,
     disponible aquí por hoisting): se usa tanto al cargar el carrito como
     justo antes de generar el pedido en confirmarCompra() — así un producto
     que cambia de estado SIN que el usuario recargue la página también
     queda bloqueado. Los packs (isPack) no se tocan: validan su propia
     elegibilidad al seleccionarse (getEligibleProducts). */
  let removedFromCartCount = 0;
  {
    const result = sanitizeCartAvailability(cart);
    if (result.removed > 0) {
      cart = result.items;
      removedFromCartCount = result.removed;
      try { localStorage.setItem("fo_cart_v4", JSON.stringify(cart)); } catch (e) { /* noop */ }
    }
  }

  /* ══════════════════════════════════════════════════════════════
     UTILITIES
  ══════════════════════════════════════════════════════════════ */
  const $ = (id) => document.getElementById(id);

  function saveCart() {
    try { localStorage.setItem("fo_cart_v4", JSON.stringify(cart)); } catch (e) { /* almacenamiento no disponible */ }
  }
  function getCartTotal() {
    return calcularDescuentos(cart).subtotalFinal;
  }
  function cartBenefitCopy(state) {
    if (state.appliedRule === "brand") {
      return state.appliedPct + "% aplicado · " + state.appliedDetail.cant + " decants de " + state.appliedDetail.marca;
    }
    if (state.appliedPct >= 15) return "15% aplicado · mejor beneficio por cantidad";
    if (state.appliedPct > 0) return state.appliedPct + "% aplicado";
    // Carrito solo con packs: el combo ya trae su propio precio promocional
    // (no recibe 5/10/15% adicional) y sus fragancias internas no cuentan
    // como decants individuales elegibles — no sugerir lo contrario.
    if (state.packOnly) return "Tu combo ya incluye su beneficio.";
    if (state.nextTier) return "Agrega " + state.itemsToNextTier + " decant" + (state.itemsToNextTier === 1 ? "" : "s") + " más para obtener " + state.nextTier.pct + "%";
    return "Tus descuentos se aplican automáticamente";
  }
  function nextTierCopy(state) {
    if (state.packOnly) {
      return state.nextTier
        ? "Agrega " + state.itemsToNextTier + " decant" + (state.itemsToNextTier === 1 ? "" : "s") + " individual" + (state.itemsToNextTier === 1 ? "" : "es") + " para activar " + state.nextTier.pct + "% en presentaciones elegibles."
        : "";
    }
    if (!state.nextTier || state.appliedPct === 0) return "";
    return "Agrega " + state.itemsToNextTier + " más para llegar al " + state.nextTier.pct + "%";
  }
  function thresholdHTML(state) {
    if (!state.thresholdAmount) return "";
    if (state.freeShippingUnlocked) {
      return '<div class="cart-threshold cart-threshold--unlocked"><span>✓ Envío gratis desbloqueado</span><span>✓ Vial nicho incluido</span></div>';
    }
    var current = Math.max(0, state.thresholdAmount - state.thresholdRemaining);
    var progress = Math.min(100, Math.max(0, current / state.thresholdAmount * 100));
    return '<div class="cart-threshold"><p>Te faltan <strong>' + formatPrice(state.thresholdRemaining) + '</strong> para desbloquear envío gratis + vial nicho.</p>' +
      '<div class="cart-threshold__track" role="progressbar" aria-label="' + esc(formatPrice(current)) + ' de ' + esc(formatPrice(state.thresholdAmount)) + ' para envío gratis" aria-valuemin="0" aria-valuemax="' + esc(state.thresholdAmount) + '" aria-valuenow="' + esc(current) + '"><span style="width:' + progress.toFixed(2) + '%"></span></div></div>';
  }
  /* Desglose contextual: el carrito orienta; el checkout solo confirma. */
  function breakdownHTML(state, context) {
    var d = state.discounts;
    var rows = [];
    if (context === "cart") {
      rows.push('<div class="cart-benefit"><span class="cart-benefit__eyebrow">Beneficio automático</span><strong>' + esc(cartBenefitCopy(state)) + '</strong>' + (nextTierCopy(state) ? '<span>' + esc(nextTierCopy(state)) + '</span>' : '') + '</div>');
    }
    rows.push(
      '<div class="bd-row"><span>Subtotal</span><span>' + formatPrice(d.subtotalOriginal) + "</span></div>",
    );
    if (d.descuentoTotal > 0) {
      rows.push(
        '<div class="bd-row bd-disc"><span>Descuento automático ' + esc(state.appliedPct) + "%</span><span>−" + formatPrice(d.descuentoTotal) + "</span></div>",
      );
    }
    rows.push('<div class="bd-row' + (d.aplicaEnvioGratis ? ' bd-good' : '') + '"><span>Envío</span><span>' + (d.aplicaEnvioGratis ? 'GRATIS' : 'A coordinar') + '</span></div>');
    rows.push('<div class="bd-row' + (d.vialGratisAgregado ? ' bd-good' : '') + '"><span>Vial nicho</span><span>' + (d.vialGratisAgregado ? 'INCLUIDO' : 'No incluido') + '</span></div>');
    if (d.descuentoTotal > 0) rows.push('<div class="promo-savings"><span>Ahorras</span><strong>' + formatPrice(d.descuentoTotal) + '</strong></div>');
    if (context === "cart") rows.push(thresholdHTML(state));
    return rows.join("");
  }
  function renderBreakdown(containerId, context) {
    var el = $(containerId);
    if (!el) return;
    el.innerHTML = cart.length ? breakdownHTML(getCartPromoUXState(cart), context) : "";
  }
  function getCartCount() {
    return cart.reduce((sum, i) => sum + i.qty, 0);
  }
  function getProductById(id) {
    return products.find((p) => p.id === id);
  }
  /* ── Contrato de negocio ──────────────────────────────────────────
      El carrito es una representación TEMPORAL del catálogo. El catálogo
      actual (products + FO_CONFIG.PROXIMAMENTE + FO_CONFIG.NO_DISPONIBLE)
      siempre tiene autoridad
     sobre disponibilidad, presentación y precio — nunca un valor viejo
     persistido en localStorage. sanitizeCartAvailability() es la única
     fuente de verdad que aplica ese contrato; se llama al cargar el
     carrito y otra vez justo antes de confirmarCompra() (un producto
     puede cambiar de estado mientras la pestaña sigue abierta, sin
     recarga de por medio). Coordina helpers pequeños en vez de hacerlo
     todo ella misma. Los packs (isPack) no se tocan: validan su propia
     elegibilidad en getEligibleProducts(). */
  function isProductStillAvailable(id) {
    const prod = getProductById(id);
    return prod && !isComingSoon(id) && !isUnavailable(id) ? prod : null;
  }
  // Precio vigente para (producto, tipo, talla) según el catálogo actual,
  // o undefined si esa talla ya no existe (ítem inválido).
  function resolveCurrentPrice(prod, type, size) {
    const sizes = type === "full" ? prod.fullSizes : prod.decantSizes;
    const basePrice = sizes ? sizes[baseSizeOf(size)] : undefined;
    if (typeof basePrice !== "number") return undefined;
    return isPremiumSize(size) ? basePrice + getPremiumUplift(basePrice) : basePrice;
  }
  // Cantidad válida = entero finito ≥ 1 (localStorage manipulado a mano
  // puede traer 0, negativos, NaN, Infinity o strings). No inventa un
  // tope máximo: no hay política comercial existente de límite por ítem.
  function normalizeQty(qty) {
    const n = Math.floor(Number(qty));
    return Number.isFinite(n) && n >= 1 ? n : null;
  }
  function sanitizeCartAvailability(items) {
    const cleaned = [];
    let removed = 0;
    (Array.isArray(items) ? items : []).forEach((it) => {
      if (!it || typeof it !== "object") { removed++; return; }
      if (it.isPack) { cleaned.push(it); return; }
      const prod = isProductStillAvailable(it.productId);
      if (!prod) { removed++; return; }
      if (it.type === "full" && prod.fullSoldOut === true) { removed++; return; }
      const price = resolveCurrentPrice(prod, it.type, it.size);
      if (price === undefined) { removed++; return; }
      const qty = normalizeQty(it.qty);
      if (qty === null) { removed++; return; }
      it.price = price;
      it.qty = qty;
      cleaned.push(it);
    });
    return { items: cleaned, removed };
  }
  function formatPrice(p) {
    return "S/ " + p.toFixed(2);
  }

  // Escapa texto que se inyecta en HTML para prevenir roturas de markup
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  // Detecta el tipo de toast a partir del emoji inicial del mensaje (retrocompatible).
  function detectToastType(msg) {
    if (/^[⚠️❌🚫]/u.test(msg) || msg.startsWith("⚠")) return "error";
    if (/^[🛒🛍️📲ℹ️]/u.test(msg) || msg.startsWith("🛒") || msg.startsWith("🛍")) return "info";
    return "success";
  }
  const TOAST_ICONS = { success: "✓", error: "✗", info: "ℹ" };
  function showToast(msg, type) {
    const t = $("toast");
    if (!t) return;
    const kind = type || detectToastType(String(msg));
    t.className = "toast toast-" + kind;
    t.innerHTML =
      `<span class="toast-icon" aria-hidden="true">${TOAST_ICONS[kind] || "✓"}</span>` +
      `<span class="toast-msg">${esc(msg)}</span>`;
    // reinicia la animación de entrada
    void t.offsetWidth;
    t.classList.add("show");
    clearTimeout(t._timeout);
    t._timeout = setTimeout(() => t.classList.remove("show"), 2600);
  }
  function pulseCartCount() {
    const el = $("cartCount");
    if (!el) return;
    el.classList.remove("pulse");
    void el.offsetWidth;
    el.classList.add("pulse");
  }
  // Animación: una miniatura "vuela" desde el origen hasta el ícono del carrito.
  function flyToCart(imgSrc, originEl) {
    if (!imgSrc || !originEl) return;
    const cartBtn = $("btnCart");
    if (!cartBtn) return;
    const reduce =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const o = originEl.getBoundingClientRect();
    const c = cartBtn.getBoundingClientRect();
    const startX = o.left + o.width / 2;
    const startY = o.top + o.height / 2;
    const endX = c.left + c.width / 2;
    const endY = c.top + c.height / 2;
    const fly = document.createElement("img");
    fly.src = imgSrc;
    fly.className = "fly-to-cart";
    fly.alt = "";
    fly.setAttribute("aria-hidden", "true");
    fly.style.left = startX - 28 + "px";
    fly.style.top = startY - 28 + "px";
    fly.onerror = () => fly.remove();
    document.body.appendChild(fly);
    requestAnimationFrame(() => {
      fly.style.transform =
        `translate(${endX - startX}px, ${endY - startY}px) scale(.18)`;
      fly.style.opacity = "0.25";
    });
    setTimeout(() => fly.remove(), 650);
  }
  function getCategoryIcon() {
    return `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.5h4M11 2.5v4.6c0 .9.4 1.7 1 2.3l.7.7c.9.9 1.4 2.1 1.4 3.3V19a2.5 2.5 0 0 1-2.5 2.5h-1.2A2.5 2.5 0 0 1 9.9 19v-5.6c0-1.2.5-2.4 1.4-3.3l.7-.7c.6-.6 1-1.4 1-2.3V2.5"/></svg>`;
  }

  /* ══════════════════════════════════════════════════════════════
     CART — CORE LOGIC
  ══════════════════════════════════════════════════════════════ */
  function addToCart(productId, type, size, qty = 1) {
    const product = getProductById(productId);
    if (!product) return;
    // Producto "NO DISPONIBLE": visible en catálogo, pero sin venta.
    if (isComingSoon(productId) || isUnavailable(productId) || (type === "full" && product.fullSoldOut === true)) {
      showToast("⚠️ " + product.name + " no está disponible por el momento");
      return;
    }
    const sizes = type === "full" ? product.fullSizes : product.decantSizes;
    if (!sizes || Object.keys(sizes).length === 0) {
      showToast("⚠️ Este producto solo está disponible en presentación completa");
      return;
    }
    const baseSize = baseSizeOf(size);
    const basePrice = sizes[baseSize];
    if (typeof basePrice !== "number") return;
    const price = isPremiumSize(size) ? basePrice + getPremiumUplift(basePrice) : basePrice;
    const existing = cart.find(
      (item) =>
        item.productId === productId &&
        item.size === size &&
        item.type === type,
    );
    if (existing) {
      existing.qty += qty;
    } else {
      cart.push({
        productId,
        type,
        name: product.name,
        brand: product.brand,
        image: type === "full" ? product.fullImage : sizeImage(product, size),
        size,
        price,
        qty,
      });
    }
    saveCart();
    updateCartUI();
    showToast("✅ ¡Añadido al carrito!");
    pulseCartCount();
    track("add_to_cart", { currency: "PEN", value: price * qty, items: [{ item_id: productId, item_name: product.name, item_brand: product.brand, price: price, quantity: qty }] });
  }
  function removeFromCart(index) {
    cart.splice(index, 1);
    saveCart();
    updateCartUI();
  }
  function updateCartQty(index, delta) {
    cart[index].qty += delta;
    if (cart[index].qty <= 0) cart.splice(index, 1);
    saveCart();
    updateCartUI();
  }
  function updateCartUI() {
    const countEl = $("cartCount");
    if (countEl) countEl.textContent = getCartCount();
    const headerCount = $("cartHeaderCount");
    if (headerCount) {
      const c = getCartCount();
      headerCount.textContent = c;
      headerCount.style.display = c > 0 ? "inline-flex" : "none";
    }
    renderCartItems();
    updateCartFooter();
    renderUpsell();
    if (currentPage === "checkout") renderCheckoutPage();
  }

  /* ══════════════════════════════════════════════════════════════
     CART — RENDER
  ══════════════════════════════════════════════════════════════ */
  function renderCartItems() {
    const container = $("cartItems");
    if (!container) return;
    if (cart.length === 0) {
      container.innerHTML = `
        <div class="cart-empty">
          <div class="cart-empty-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 8.5h13l1.2 12a1.8 1.8 0 0 1-1.8 2H6.1a1.8 1.8 0 0 1-1.8-2l1.2-12z"/><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/></svg></div>
          <p>Tu carrito está vacío.</p>
          <span>¡Explora nuestra colección y encuentra tu próxima fragancia!</span>
          <button type="button" class="btn-empty-action" data-action="keep-shopping">
            <i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Seguir comprando
          </button>
        </div>`;
      return;
    }
    container.innerHTML = cart
      .map((item, i) => {
        const hasGift = item.isPack && item.gift;
        const isMultiPack =
          item.isPack &&
          item.includedProducts &&
          item.includedProducts.length > 0 &&
          !hasGift;
        let imageHtml = "";
        if (!isMultiPack) {
          imageHtml = `<img src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" decoding="async" onerror="if(this.src!=='${PLACEHOLDER_IMG}'){this.src='${PLACEHOLDER_IMG}';}else{this.style.display='none';}" />`;
          if (hasGift) {
            imageHtml = `
              <div class="cart-gift-wrap">
                ${imageHtml}
                <img src="${esc(item.gift.image)}" alt="${esc(item.gift.name)}" loading="lazy" decoding="async"
                     class="cart-gift-thumb" onerror="this.style.display='none'" />
              </div>`;
          }
        }
        let nameHtml = `<div class="cart-item-name">${esc(item.name)}</div>`;
        const typeTxt = item.type === "full" ? "Caja Sellada" : item.type === "decant" ? "Decant" : "Pack";
        const metaSize = item.type === "decant" && isPremiumSize(item.size) ? sizeLabel(item.size) : typeTxt + " " + packSizesLabel(item);
        let metaHtml = `<div class="cart-item-meta">${esc(item.brand)} · ${esc(metaSize)}</div>`;
        if (hasGift) {
          metaHtml += `<div class="cart-gift-note"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="7.5" width="17" height="13" rx="2"/><path d="M12 7.5V20.5M3.5 12.5h17M12 7.5c-2.8 0-4.6-1-4.6-2.7S9.2 2 12 2s4.6 1 4.6 2.8-1.8 2.7-4.6 2.7z"/></svg> Incluye: ${esc(item.gift.name)} (${esc(item.gift.size)})</div>`;
        }
        let extraProductsHtml = "";
        if (isMultiPack) {
          extraProductsHtml = `
            <div class="cart-pack-strip">
              ${item.includedProducts
              .map((p) => {
                const pPrice = includedProductPrice(p);
                const pMeta = [p.size ? sizeLabel(p.size) : "", pPrice != null ? formatPrice(pPrice) : ""]
                  .filter(Boolean).join(" · ");
                return `
                <div class="cart-pack-item">
                  <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" decoding="async"
                       class="cart-pack-thumb" onerror="this.src='${PLACEHOLDER_IMG}'" />
                  <div class="cart-pack-info">
                    <div class="cart-pack-name">${esc(p.name)}</div>
                    ${pMeta ? `<div class="cart-pack-meta">${esc(pMeta)}</div>` : ""}
                  </div>
                </div>`;
              })
              .join("")}
            </div>`;
        }
        return `
          <div class="cart-item">
            ${imageHtml}
            <div class="cart-item-info">
              ${nameHtml}
              ${metaHtml}
              ${extraProductsHtml}
              <div class="cart-item-price">${formatPrice(item.price * item.qty)}</div>
            </div>
            <div class="cart-item-qty">
              <button data-action="qty" data-index="${i}" data-delta="-1" aria-label="Restar">−</button>
              <span>${item.qty}</span>
              <button data-action="qty" data-index="${i}" data-delta="1" aria-label="Sumar">+</button>
            </div>
            <button class="cart-item-remove" data-action="remove" data-index="${i}" title="Eliminar" aria-label="Eliminar"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 10.5v5.5M14 10.5v5.5"/></svg></button>
          </div>`;
      })
      .join("");
  }
  function updateCartFooter() {
    const footer = $("cartFooter");
    const total = $("cartTotal");
    if (!footer || !total) return;
    // Trust badges viven ahora en .cart-scroll (siempre visible), no dentro
    // de .cart-footer: con carrito vacío deben ocultarse explícitamente,
    // igual que antes cuando el footer entero quedaba en display:none.
    const trustCart = $("trustBadgesCart");
    if (cart.length === 0) {
      footer.style.display = "none";
      if (trustCart) trustCart.style.display = "none";
      renderBreakdown("cartBreakdown", "cart");
    } else {
      footer.style.display = "block";
      if (trustCart) trustCart.style.display = "";
      total.textContent = formatPrice(getCartTotal());
      renderBreakdown("cartBreakdown", "cart");
    }
    updateStickyCart();
  }

  /* Upselling: 3 muestras 2ml aleatorias que no estén en el carrito.
     Se re-renderiza en cada actualización para que las ya agregadas
     desaparezcan de las sugerencias. */
  function getUpsellCandidates(items) {
    const cartItems = items || cart;
    const inCart = new Set(cartItems.filter((i) => i.type === "decant").map((i) => i.productId));
    return products.filter(
      (p) => !p.tester && !isComingSoon(p.id) && !isUnavailable(p.id) && resolveCurrentPrice(p, "decant", "2") !== undefined && !inCart.has(p.id),
    );
  }
  function renderUpsell() {
    const strip = $("upsellStrip");
    const wrap = $("upsellItems");
    if (!strip || !wrap) return;
    if (cart.length === 0) {
      strip.style.display = "none";
      wrap.innerHTML = "";
      return;
    }
    const candidates = getUpsellCandidates(cart);
    if (candidates.length === 0) {
      strip.style.display = "none";
      wrap.innerHTML = "";
      return;
    }
    const picks = [];
    const pool = [...candidates];
    // Máximo 2 sugerencias visibles inicialmente: el upsell vive dentro del
    // área de scroll del carrito y no debe competir con los productos.
    const want = Math.min(2, pool.length);
    for (let i = 0; i < want; i++) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }
    const currentPromo = getCartPromoUXState(cart);
    const unlock = picks.map(function (p) {
      const candidate = cart.concat([{ productId: p.id, type: "decant", brand: p.brand, size: "2", price: resolveCurrentPrice(p, "decant", "2"), qty: 1 }]);
      return getCartPromoUXState(candidate);
    }).find(function (state) { return state.appliedPct > currentPromo.appliedPct; });
    const title = strip.querySelector(".upsell-strip__title");
    if (title) title.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M12 2c1 3.8-1.8 5.4-3 7.2C7.4 11.4 6.5 13.6 6.5 16a5.5 5.5 0 0 0 11 0c0-2.2-.8-4-2-5.5-.4 1.2-1 2-2 2.6.6-3.4.7-8-1.5-11z"/></svg> ' + (unlock ? 'Agrega una muestra 2 ml y activa tu ' + esc(unlock.appliedPct) + '%' : 'Agrega una muestra y descubre tu próximo favorito');
    strip.style.display = "block";
    wrap.innerHTML = picks
      .map((p) => {
        const price = resolveCurrentPrice(p, "decant", "2");
        return `
          <div class="upsell-item">
            <img src="${esc(p.cardImage || p.decantImage || cardImg(p))}" alt="${esc(p.name)}" loading="lazy" decoding="async" onerror="if(this.src!=='${PLACEHOLDER_IMG}'){this.src='${PLACEHOLDER_IMG}';}else{this.style.display='none';}" />
            <div class="upsell-item__info">
              <div class="upsell-item__name">${esc(p.name)}</div>
              <div class="upsell-item__meta">2ml · ${esc(p.brand)}</div>
            </div>
            <button type="button" class="upsell-item__add" data-upsell-id="${p.id}">+ S/${Number(price).toFixed(2)}</button>
          </div>`;
      })
      .join("");
  }

  /* Sticky bottom cart (móvil): se muestra al hacer scroll cuando el
     carrito tiene productos. Un solo botón gigante hacia el checkout. */
  function updateStickyCart() {
    const bar = $("stickyCart");
    if (!bar) return;
    const countEl = $("stickyCartCount");
    const totalEl = $("stickyCartTotal");
    const savingsEl = $("stickyCartSavings");
    const count = getCartCount();
    const state = getCartPromoUXState(cart);
    if (countEl) countEl.textContent = count;
    if (totalEl) totalEl.textContent = formatPrice(state.discounts.subtotalFinal);
    if (savingsEl) {
      savingsEl.textContent = state.savings > 0 ? "Ahorras " + formatPrice(state.savings) : "";
      savingsEl.hidden = state.savings <= 0;
    }
    renderStickyCartVisibility();
  }
  function renderStickyCartVisibility() {
    const bar = $("stickyCart");
    if (!bar) return;
    const onMobile = window.matchMedia("(max-width: 768px)").matches;
    const hasItems = cart.length > 0;
    /* Regla "una sola capa fija inferior": en Combos manda el dock del
       combo (#comboSummary), nunca deben coexistir los dos. */
    const onExcludedPage = currentPage === "checkout" || currentPage === "promos";
    const scrolled = window.scrollY > 260;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = onMobile && hasItems && !onExcludedPage && scrolled;
    bar.classList.toggle("visible", show);
    if (reduce) bar.classList.toggle("visible", onMobile && hasItems && !onExcludedPage);
  }
  window.addEventListener("scroll", renderStickyCartVisibility, { passive: true });
  const cartItemsEl = $("cartItems");
  if (cartItemsEl) {
    cartItemsEl.addEventListener("click", function (e) {
      const btn = e.target.closest("button");
      if (!btn) return;
      const action = btn.dataset.action;
      const index = parseInt(btn.dataset.index, 10);
      if (action === "qty") updateCartQty(index, parseInt(btn.dataset.delta, 10));
      else if (action === "remove") {
        const row = btn.closest(".cart-item");
        if (row && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
          row.classList.add("removing");
          setTimeout(() => removeFromCart(index), 240);
        } else {
          removeFromCart(index);
        }
      } else if (action === "keep-shopping") closeCart();
    });

    // Upselling: agregar muestra 2ml directamente desde las sugerencias
    const upsellWrap = $("upsellItems");
    if (upsellWrap) {
      upsellWrap.addEventListener("click", function (e) {
        const btn = e.target.closest(".upsell-item__add");
        if (!btn) return;
        const productId = parseInt(btn.dataset.upsellId, 10);
        if (!productId) return;
        addToCart(productId, "decant", "2", 1);
      });
    }

    // Swipe-to-delete en móvil: deslizar el item a la izquierda lo elimina.
    let swipeRow = null, startX = 0, startY = 0, dx = 0, locked = null;
    cartItemsEl.addEventListener("touchstart", function (e) {
      const row = e.target.closest(".cart-item");
      if (!row || e.touches.length !== 1) return;
      swipeRow = row; startX = e.touches[0].clientX; startY = e.touches[0].clientY;
      dx = 0; locked = null;
      row.classList.add("swiping");
    }, { passive: true });
    cartItemsEl.addEventListener("touchmove", function (e) {
      if (!swipeRow) return;
      dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (locked === null) locked = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (locked !== "x") return;
      const t = Math.min(0, dx); // solo hacia la izquierda
      swipeRow.style.transform = `translateX(${t}px)`;
      swipeRow.style.background = t < -40 ? "rgba(210,75,75,.12)" : "";
    }, { passive: true });
    cartItemsEl.addEventListener("touchend", function () {
      if (!swipeRow) return;
      const row = swipeRow; swipeRow = null;
      row.classList.remove("swiping");
      row.style.background = "";
      if (locked === "x" && dx < -80) {
        const btn = row.querySelector('[data-action="remove"]');
        const idx = btn ? parseInt(btn.dataset.index, 10) : -1;
        row.classList.add("removing");
        setTimeout(() => { if (idx >= 0) removeFromCart(idx); }, 240);
      } else {
        row.classList.add("swipe-reset");
        row.style.transform = "";
        setTimeout(() => row.classList.remove("swipe-reset"), 260);
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════
     CART — OPEN / CLOSE
  ══════════════════════════════════════════════════════════════ */
  function openCart() {
    const cartSidebar = $("cartSidebar");
    $("cartOverlay").classList.add("active");
    cartSidebar.classList.add("mounted");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) cartSidebar.classList.add("active");
    else requestAnimationFrame(() => cartSidebar.classList.add("active"));
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    document.documentElement.classList.add("modal-open");
    if (window.__modalScrollY === undefined) window.__modalScrollY = window.scrollY;
    updateCartUI();
    focusModal(cartSidebar);
  }
  function closeCart() {
    const cartSidebar = $("cartSidebar");
    $("cartOverlay").classList.remove("active");
    cartSidebar.classList.remove("active");
    window.setTimeout(() => {
      if (!cartSidebar.classList.contains("active")) cartSidebar.classList.remove("mounted");
    }, 350);
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
    document.documentElement.classList.remove("modal-open");
    if (window.__modalScrollY !== undefined) {
      window.scrollTo(0, window.__modalScrollY);
      window.__modalScrollY = undefined;
    }
    restoreFocus();
  }
  function goToCheckout() {
    if (cart.length === 0) {
      showToast("🛒 Tu carrito está vacío");
      return;
    }
    track("begin_checkout", { currency: "PEN", value: getCartTotal() });
    closeCart();
    navigateTo("checkout");
  }

  /* ══════════════════════════════════════════════════════════════
     MODAL — PRODUCT
  ══════════════════════════════════════════════════════════════ */
  function openModal(productId, skipHistory) {
    const product = getProductById(productId);
    if (!product) return;
    currentModalProduct = product;
    currentModalView =
      product.fullSizes && Object.keys(product.fullSizes).length > 0 ? "full" : "decant";
    currentModalSize =
      (product.fullSizes && Object.keys(product.fullSizes)[0]) ||
      (product.decantSizes && Object.keys(product.decantSizes)[0]) || null;
    updateModalContent();
    $("modalOverlay").classList.add("active");
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    document.documentElement.classList.add("modal-open");
    if (window.__modalScrollY === undefined) window.__modalScrollY = window.scrollY;
    // Accesibilidad: captura el foco y lo mueve dentro del modal
    focusModal($("modal"));
    // SEO dinámico + analítica
    setProductMeta(product);
    track("view_item", { item_id: product.id, item_name: product.name, item_brand: product.brand, item_category: product.category });
    // URL compartible: ?producto=ID
    if (!skipHistory) {
      try { history.pushState({ producto: productId }, "", "?producto=" + productId); } catch (e) { /* noop */ }
    }
  }
  function closeModal(skipHistory) {
    $("modalOverlay").classList.remove("active");
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
    document.documentElement.classList.remove("modal-open");
    if (window.__modalScrollY !== undefined) {
      window.scrollTo(0, window.__modalScrollY);
      window.__modalScrollY = undefined;
    }
    currentModalProduct = null;
    restoreMeta();
    restoreFocus();
    if (!skipHistory && /[?&]producto=/.test(location.search)) {
      try { history.pushState({}, "", location.pathname); } catch (e) { /* noop */ }
    }
  }
  function updateModalContent() {
    const product = currentModalProduct;
    if (!product) return;
    // Los testers (y productos sin decants) solo se venden en frasco completo:
    // se oculta la pestaña "Decant" y se fuerza la vista de frasco.
    const hasDecants =
      !product.tester &&
      product.decantSizes &&
      Object.keys(product.decantSizes).length > 0;
    const hasFull =
      product.fullSizes && Object.keys(product.fullSizes).length > 0;
    if (!hasDecants && (hasFull || product.sealed)) currentModalView = "full";
    const tabSwitch = $("tabSwitch");
    if (tabSwitch) tabSwitch.style.display = hasDecants || hasFull ? "" : "none";
    const tabFull = $("tabFull");
    const tabDecant = $("tabDecant");
    if (tabFull) tabFull.style.display = hasFull ? "" : "none";
    if (tabDecant) tabDecant.style.display = hasDecants ? "" : "none";
    // Los registros de consulta y próximos pueden existir sin precios: el
    // modal debe mostrar su ficha, nunca ofrecer una talla/importe ficticio.
    // Producto "NO DISPONIBLE" (visible, pero sin venta): se muestra su
    // ficha completa sin selector de tallas ni precio de compra.
    const unavailable = isUnavailable(product.id);
    const isFull = currentModalView === "full";
    const sizes = unavailable ? {} : isFull ? product.fullSizes : getDisplayDecantSizes(product);
    if (!sizes || Object.keys(sizes).length === 0) {
      currentModalSize = null;
    } else if (!sizes[currentModalSize]) {
      currentModalSize = Object.keys(sizes)[0];
    }
    // La imagen del modal cambia según el tamaño seleccionado (5ml/10ml)
    const modalImgContainer = $("modalImage");
    if (modalImgContainer) {
      const modalImg = modalImgContainer.querySelector("img");
      if (modalImg) {
        const imgSrc = (isFull ? product.fullImage : sizeImage(product, currentModalSize)) || cardImg(product);
        modalImg.src = imgSrc;
        modalImg.alt = product.name;
        modalImg.onerror = function() {
          if (this.src !== PLACEHOLDER_IMG) { this.src = PLACEHOLDER_IMG; }
          else { this.style.display = 'none'; }
        };
      }
    }
    $("modalName").textContent = product.name;
    $("modalBrand").textContent = product.brand;
    // Condición real (Tester / Parcial): visible junto a nombre/marca, no
    // escondida dentro del párrafo de descripción (pedido explícito).
    const modalConditionEl = $("modalCondition");
    if (modalConditionEl) {
      const condition = isFull ? fullPresentationLabel(product) : sealedConditionLabel(product);
      modalConditionEl.textContent = condition;
      modalConditionEl.style.display = condition ? "block" : "none";
    }
    $("modalNotes").textContent =
      "✨ " + product.description + (product.notes ? "\n\nNotas: " + product.notes : "");
    $("tabFull").classList.toggle("active", isFull);
    $("tabDecant").classList.toggle("active", !isFull);
    const sizeContainer = $("modalSizes");
    // Orden lógico de tamaños: menor a mayor (premium va justo tras su base)
    const sizeKeys = Object.keys(sizes).sort((a, b) => {
      const va = parseFloat(baseSizeOf(a)) + (isPremiumSize(a) ? 0.5 : 0);
      const vb = parseFloat(baseSizeOf(b)) + (isPremiumSize(b) ? 0.5 : 0);
      return va - vb;
    });
    // Etiqueta "Tamaño" sobre el selector (accesible, idempotente)
    let sizeLabelEl = document.getElementById("modalSizeLabel");
    if (!sizeLabelEl) {
      sizeLabelEl = document.createElement("div");
      sizeLabelEl.className = "size-label";
      sizeLabelEl.id = "modalSizeLabel";
      sizeLabelEl.textContent = "Tamaño";
      sizeContainer.parentNode.insertBefore(sizeLabelEl, sizeContainer);
    }
    // Sin venta → sin selector de tallas ni etiqueta (nada que elegir).
    sizeLabelEl.style.display = unavailable || !sizeKeys.length ? "none" : "";
    sizeContainer.style.display = unavailable || !sizeKeys.length ? "none" : "";
    sizeContainer.innerHTML = sizeKeys
      .map((size) => {
        const price = sizes[size];
        const premium = isPremiumSize(size);
        return `<button class="size-option${size === currentModalSize ? " selected" : ""}${premium ? " size-option--premium" : ""}" data-size="${esc(size)}" type="button">
            <span class="size-option__label">${esc(sizeLabel(size))}</span>
            <span class="size-option__price">${typeof price === "number" ? esc(formatPrice(price)) : ""}</span>
          </button>`;
      })
      .join("");
    const price = currentModalSize ? sizes[currentModalSize] : null;
    const soldOutFull = isFull && product.fullSoldOut === true;
    const modalPromo = isFull && !isComingSoon(product.id) && !soldOutFull ? productPromoInfo(product) : null;
    const specialPrice = isFull && price && !isComingSoon(product.id) && !soldOutFull;
    $("modalPrice").innerHTML = soldOutFull ? "No disponible" : product.quoteOnly ? "Consultar precio por WhatsApp" : modalPromo
      ? `<span class="price-reference-label">Precio referencial</span><span class="price-regular">${esc(formatPrice(modalPromo.regularPrice))}</span><span class="price-pct">−${esc(modalPromo.pct)}%</span><span class="price-special-label">Precio especial</span><span class="price-final">${esc(formatPrice(modalPromo.price))}</span><span class="price-product-savings">Ahorras ${esc(formatPrice(modalPromo.ahorro))}</span> <span class="price-size-badge">${esc(sizeLabel(currentModalSize))}</span>`
      : specialPrice
      ? `<span class="price-special-label">Precio especial</span><span class="price-final">${esc(formatPrice(price))}</span> <span class="price-size-badge">${esc(sizeLabel(currentModalSize))}</span>`
      : price
      ? `${esc(formatPrice(price))} <span class="price-size-badge">${esc(sizeLabel(currentModalSize))}</span>`
      : unavailable ? "No disponible" : isComingSoon(product.id) ? "Próximamente" : "Selecciona tamaño";
    // Botón principal: cotizar por WhatsApp (frasco) o añadir al carrito (decant)
    const addBtn = $("modalAddBtn");
    const isQuote = (product.quoteOnly === true || (isFull && FO.FRASCO_COMPLETO_WHATSAPP !== false)) && !unavailable && !soldOutFull;
    addBtn.classList.toggle("btn-add-wa", isQuote);
    addBtn.innerHTML = isQuote
      ? `<i class="fab fa-whatsapp" aria-hidden="true"></i><span>${product.quoteOnly && !product.sealed ? "Consultar decants por WhatsApp" : "Cotizar Frasco por WhatsApp"}</span>`
      : `<i class="fa-solid fa-bag-shopping" aria-hidden="true"></i><span>${price ? `Añadir ${esc(sizeLabel(currentModalSize))} — ${esc(formatPrice(price))}` : "Añadir al Carrito"}</span>`;
    // Producto "Próximamente": sin stock, no agregable (solo aviso + reserva)
    const soon = isComingSoon(currentModalProduct.id);
    let soonNote = document.getElementById("modalSoonNote");
    if (soon) {
      addBtn.disabled = true;
      addBtn.classList.add("btn-soon");
      addBtn.classList.remove("btn-add-wa");
      addBtn.innerHTML = `<i class="fa-regular fa-clock" aria-hidden="true"></i><span>Próximamente</span>`;
      if (!soonNote) {
        soonNote = document.createElement("p");
        soonNote.id = "modalSoonNote";
        const priceEl = $("modalPrice");
        if (priceEl) priceEl.after(soonNote);
      }
      if (soonNote) {
        soonNote.textContent = "Producto disponible próximamente. ¿Quieres reservarlo? Escríbenos por WhatsApp.";
      }
    } else {
      addBtn.disabled = false;
      addBtn.classList.remove("btn-soon");
      if (soonNote) soonNote.remove();
    }
    /* Frasco completo agotado: solo bloquea la vista de frasco, los
       decants siguen vendiéndose normalmente. */
    let soldOutNote = document.getElementById("modalSoldOutNote");
    if (soldOutFull) {
      addBtn.disabled = true;
      addBtn.classList.add("btn-soldout");
      addBtn.classList.remove("btn-add-wa");
      addBtn.innerHTML = `<i class="fa-solid fa-ban" aria-hidden="true"></i><span>NO DISPONIBLE</span>`;
      if (!soldOutNote) {
        soldOutNote = document.createElement("p");
        soldOutNote.id = "modalSoldOutNote";
        const priceEl = $("modalPrice");
        if (priceEl) priceEl.after(soldOutNote);
      }
      if (soldOutNote) soldOutNote.textContent = "Este frasco completo está agotado. Consulta los decants por separado.";
    } else {
      addBtn.classList.remove("btn-soldout");
      if (soldOutNote) soldOutNote.remove();
    }

    /* Producto "NO DISPONIBLE": la ficha sigue visible, pero el CTA queda
       bloqueado y no existe precio de compra ni forma de agregarlo. */
    let unavailNote = document.getElementById("modalUnavailableNote");
    if (unavailable) {
      addBtn.disabled = true;
      addBtn.classList.add("btn-unavailable");
      addBtn.classList.remove("btn-add-wa");
      addBtn.innerHTML = `<i class="fa-solid fa-ban" aria-hidden="true"></i><span>NO DISPONIBLE</span>`;
      if (soonNote) soonNote.remove();
      if (!unavailNote) {
        unavailNote = document.createElement("p");
        unavailNote.id = "modalUnavailableNote";
        const priceEl = $("modalPrice");
        if (priceEl) priceEl.after(unavailNote);
      }
      if (unavailNote) {
        unavailNote.textContent = "Este producto no está disponible por el momento.";
      }
    } else {
      addBtn.classList.remove("btn-unavailable");
      if (unavailNote) unavailNote.remove();
    }
    // Educación promocional sensible a la presentación seleccionada.
    let promoNote = document.getElementById("modalPromoNote");
    if (!promoNote) {
      promoNote = document.createElement("div");
      promoNote.id = "modalPromoNote";
      promoNote.className = "modal-promo-note";
      var priceEl2 = $("modalPrice");
      if (priceEl2) priceEl2.parentNode.insertBefore(promoNote, priceEl2.nextSibling);
    }
    if (hasDecantPromoEligible(product) && !isFull && !soon && !unavailable && isDiscountEligibleSize(currentModalSize)) {
      var pc2 = FO_CONFIG.DESCUENTOS && FO_CONFIG.DESCUENTOS.POR_CANTIDAD;
      var pctMax = (pc2 && pc2.activo === true && pc2.min10) || 15;
      promoNote.classList.remove("modal-promo-note--excluded");
      promoNote.innerHTML = '<div class="modal-promo-note__head"><span class="price-promo-badge">HASTA -' + esc(pctMax) + '%</span><strong>Descuento automático por cantidad</strong></div>' +
        '<div class="modal-promo-tiers"><span>2–5 <strong>' + esc(pc2.min2) + '%</strong></span><span>6–9 <strong>' + esc(pc2.min6) + '%</strong></span><span>10+ <strong>' + esc(pc2.min10) + '%</strong></span></div>' +
        '<p>3+ misma marca → ' + esc(FO_CONFIG.DESCUENTOS.POR_MARCA.porcentaje) + '%<br>Se aplica automáticamente el mejor beneficio.</p>';
      promoNote.style.display = "";
    } else if (!isFull && !soon && currentModalSize && !isDiscountEligibleSize(currentModalSize)) {
      promoNote.classList.add("modal-promo-note--excluded");
      promoNote.textContent = "Esta presentación no participa en descuentos por cantidad.";
      promoNote.style.display = "";
    } else {
      promoNote.style.display = "none";
    }
    // Enlace de cotización: visible cuando el producto NO tiene frasco completo
    const quoteLink = $("modalQuoteLink");
    if (quoteLink) quoteLink.style.display = !hasFull && !product.quoteOnly && !soon && FO.FRASCO_COMPLETO_WHATSAPP !== false ? "" : "none";
  }
  /* Cotización de frasco completo por WhatsApp (botón del modal y enlace). */
  function openWhatsAppQuote(product) {
    if (!product) return;
    if (isComingSoon(product.id) || isUnavailable(product.id) || product.fullSoldOut === true) {
      showToast("⚠️ " + product.name + " no está disponible por el momento");
      return;
    }
    // La condición (Tester/Parcial) y el precio no deben perderse al pasar
    // a WhatsApp -- pedido explícito del cliente, el mensaje ya no puede
    // ser solo "nombre + marca".
    const condition = sealedConditionLabel(product);
    const sizeForPrice = currentModalSize && product.fullSizes && product.fullSizes[currentModalSize] !== undefined
      ? currentModalSize
      : Object.keys(product.fullSizes || {})[0];
    const price = sizeForPrice ? product.fullSizes[sizeForPrice] : null;
    const priceText = typeof price === "number" ? formatPrice(price) : "";
    const msg = product.quoteOnly && !product.sealed
      ? `Hola, quiero consultar tamaños, precios y disponibilidad de los decants de ${product.name} (${product.brand}).`
      : typeof FO.WHATSAPP_COTIZAR_MSG === "function"
      ? FO.WHATSAPP_COTIZAR_MSG(product.name, product.brand, condition, priceText)
      : `Hola, quiero cotizar el frasco completo de ${product.name} (${product.brand}). ¿Me pueden dar más información?`;
    const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
    const win = window.open(url, "_blank");
    if (!win) location.href = url;
    track("quote_full_bottle", { item_id: product.id, item_name: product.name, item_brand: product.brand });
    showToast("📲 Abriendo WhatsApp para cotizar tu frasco...");
  }
  window.cotizarFrascoWhatsApp = function () { openWhatsAppQuote(currentModalProduct); };
  const quoteLinkEl = $("modalQuoteLink");
  if (quoteLinkEl) {
    quoteLinkEl.addEventListener("click", function (e) {
      e.preventDefault();
      openWhatsAppQuote(currentModalProduct);
    });
  }
  $("tabFull").addEventListener("click", function () {
    currentModalView = "full";
    updateModalContent();
  });
  $("tabDecant").addEventListener("click", function () {
    currentModalView = "decant";
    updateModalContent();
  });
  $("modalSizes").addEventListener("click", function (e) {
    const btn = e.target.closest(".size-option");
    if (!btn) return;
    currentModalSize = btn.dataset.size;
    updateModalContent();
  });
  $("modalAddBtn").addEventListener("click", function () {
    if (currentModalProduct && currentModalProduct.quoteOnly === true) {
      openWhatsAppQuote(currentModalProduct);
      return;
    }
    if (!currentModalProduct || !currentModalSize) {
      showToast("⚠️ Selecciona un tamaño");
      return;
    }
    if (isComingSoon(currentModalProduct.id) || isUnavailable(currentModalProduct.id) ||
        (currentModalView === "full" && currentModalProduct.fullSoldOut === true)) {
      showToast("⚠️ " + currentModalProduct.name + " no está disponible por el momento");
      return;
    }
    // Frasco completo → cotización por WhatsApp (nunca se agrega al carrito)
    if (currentModalView === "full" && FO.FRASCO_COMPLETO_WHATSAPP !== false) {
      openWhatsAppQuote(currentModalProduct);
      return;
    }
    const flyImg =
      currentModalView === "full"
        ? currentModalProduct.fullImage
        : sizeImage(currentModalProduct, currentModalSize);
    flyToCart(flyImg, this);
    addToCart(currentModalProduct.id, currentModalView, currentModalSize);
    // micro-check ✓ antes de cerrar
    const btn = this;
    btn.classList.add("added");
    setTimeout(() => {
      btn.classList.remove("added");
      closeModal();
      openCart();
    }, 550);
  });
  $("modalOverlay").addEventListener("click", function (e) {
    if (e.target === this) closeModal();
  });

  /* ── Accesibilidad: trampa de Tab + foco inicial/restaurado en modales ──
     El Esc ya se maneja globalmente (document keydown). */
  let lastFocusedEl = null;
  function trapTabFocus(container, e) {
    if (e.key !== "Tab") return;
    const items = Array.from(
      container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  const modalEl = $("modal");
  if (modalEl) {
    modalEl.addEventListener("keydown", (e) => trapTabFocus(modalEl, e));
  }
  const packModalEl = $("packModal");
  if (packModalEl) {
    packModalEl.addEventListener("keydown", (e) => trapTabFocus(packModalEl, e));
  }
  const cartSidebarEl = $("cartSidebar");
  if (cartSidebarEl) {
    cartSidebarEl.addEventListener("keydown", (e) => trapTabFocus(cartSidebarEl, e));
  }
  const infoModalEl = $("infoModal");
  if (infoModalEl) {
    infoModalEl.addEventListener("keydown", (e) => trapTabFocus(infoModalEl, e));
  }
  function focusModal(container, returnTo) {
    if (!container) return;
    lastFocusedEl = returnTo || document.activeElement;
    requestAnimationFrame(() => { try { container.focus(); } catch (e) { /* noop */ } });
  }
  function restoreFocus() {
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      try { lastFocusedEl.focus(); } catch (e) { /* noop */ }
    }
    lastFocusedEl = null;
  }

  /* ══════════════════════════════════════════════════════════════
     ARMA TU COMBO — constructor de dos paneles en la pagina de packs.
     El mínimo comercial es 3 y no existe máximo: se pueden elegir todas
     las fragancias distintas disponibles. Los tramos se leen de la misma
     configuración que el carrito; 3+ de la misma marca compite con el
     beneficio por cantidad y gana el porcentaje mayor, sin acumular.
     El pedido YA NO se manda directo por WhatsApp (cambio explicito de
     una ronda posterior a Prompt 35): confirmCombo() lo agrega al
     carrito como 1 item type:"pack" con el precio ya descontado, y
     navega a Checkout -- mismo final de compra unico que el resto del
     sitio (WhatsApp solo se dispara ahi, no antes).
  ══════════════════════════════════════════════════════════════ */
  function getComboEligibleProducts() {
    return products.filter((p) =>
      !p.tester && !isComingSoon(p.id) && !isUnavailable(p.id) && comboProductSizes(p).length > 0
    );
  }
  /* Tallas de combo que EXISTEN para este producto (productos.js). Cada
     fila del combo solo puede ofrecer las suyas: nunca las de otro. */
  function comboProductSizes(prod) {
    if (!prod || !prod.decantSizes) return [];
    return COMBO_SIZES.filter((s) => prod.decantSizes[s] !== undefined);
  }
  function comboProductHasSize(prod, size) {
    return !!(prod && prod.decantSizes && size && prod.decantSizes[size] !== undefined);
  }
  /* Talla con la que entra un perfume recién marcado (solo un punto de
     partida: la talla final siempre es por perfume). */
  function comboDefaultSize(prod) {
    const sizes = comboProductSizes(prod);
    return COMBO_SIZE_PREFERENCE.find((s) => sizes.indexOf(s) > -1) || sizes[0] || null;
  }
  /* Selección actual como objeto plano { id: "2" | null } (solo lectura). */
  function getComboSelections() {
    const out = {};
    comboSelections.forEach((size, id) => { out[id] = size; });
    return out;
  }
  function getComboDiscountInfo() {
    const entries = Array.from(comboSelections.entries());
    const count = entries.length;
    const unavailableSelectedIds = [];
    const items = [];
    const selections = {};
    entries.forEach(([pid, size]) => {
      selections[pid] = size;
      const prod = getProductById(pid);
      // Cada perfume se valora con SU talla individual; si no tiene talla
      // elegida/válida, queda como "falta talla" sin eliminarlo del combo.
      if (prod && comboProductHasSize(prod, size)) {
        items.push({ brand: prod.brand, price: prod.decantSizes[size], id: prod.id, size: size });
      } else {
        unavailableSelectedIds.push(pid);
      }
    });
    const allSelectedHaveSize = unavailableSelectedIds.length === 0;
    const subtotal = items.reduce((s, it) => s + it.price, 0);
    const tiers = window.getQuantityDiscountTiers ? window.getQuantityDiscountTiers(COMBO_MIN) : [];
    const qtyTier = tiers.filter((tier) => count >= tier.count).pop();
    const qtyPct = qtyTier ? qtyTier.pct : 0;
    const brandCounts = {};
    items.forEach((it) => { brandCounts[it.brand] = (brandCounts[it.brand] || 0) + 1; });
    const marcaCfg = (FO.DESCUENTOS && FO.DESCUENTOS.POR_MARCA) || { minItems: 3, porcentaje: 10 };
    let brandPct = 0, brandName = "";
    Object.keys(brandCounts).forEach((b) => {
      if (brandCounts[b] >= marcaCfg.minItems && marcaCfg.porcentaje > brandPct) { brandPct = marcaCfg.porcentaje; brandName = b; }
    });
    const discountPct = Math.max(qtyPct, brandPct);
    const isValid = count >= COMBO_MIN && allSelectedHaveSize;
    const discountAmount = isValid ? Math.round(subtotal * discountPct) / 100 : 0;
    const total = Math.round((subtotal - discountAmount) * 100) / 100;
    const brandWins = brandPct > qtyPct;
    const ruleLabel = brandWins ? `${brandPct}% en ${brandName}` : (qtyPct > 0 ? `${qtyPct}% por cantidad` : "");
    const nextTier = tiers.find((tier) => tier.count > count && tier.pct > discountPct) || null;
    return { count, discountPct, subtotal, discountAmount, total, isValid, ruleLabel, brandWins, brandName, nextTier, unavailableSelectedIds, allSelectedHaveSize, selections };
  }
  /* Marcar/desmarcar un perfume. Al marcarlo entra con una talla inicial
     (solo un punto de partida); al desmarcarlo se borra SU entrada — las
     demás selecciones no se tocan. */
  function comboToggleProduct(productId) {
    if (comboSelections.has(productId)) {
      comboSelections.delete(productId);
    } else {
      const prod = getProductById(productId);
      if (!prod || comboProductSizes(prod).length === 0) return;
      comboSelections.set(productId, comboDefaultSize(prod));
    }
    renderComboList();
    renderComboSummary();
  }
  window.comboToggleProduct = comboToggleProduct;
  /* Cambia la talla de UN perfume (y solo ese). Si aún no estaba marcado,
     se marca. Una talla vacía deja el perfume seleccionado SIN talla: no
     se elimina, solo bloquea la confirmación hasta completarlo. Una talla
     que ese producto no tiene se ignora (no arruina la fila). */
  function comboSetProductSize(productId, size) {
    const prod = getProductById(productId);
    if (!prod) return false;
    const sizes = comboProductSizes(prod);
    if (sizes.length === 0) return false;
    const raw = size === null || size === undefined ? "" : String(size);
    let validSize;
    if (raw === "") {
      validSize = null; // "Elegir talla" → seleccionado, pendiente de talla
    } else if (sizes.indexOf(raw) > -1) {
      validSize = raw;
    } else {
      return false; // esa talla no existe para ESTE producto: nada que tocar
    }
    if (!comboSelections.has(productId)) comboSelections.set(productId, comboDefaultSize(prod));
    comboSelections.set(productId, validSize);
    renderComboList();
    renderComboSummary();
    return true;
  }
  window.comboSetProductSize = comboSetProductSize;
  /* Diagnóstico (QA/E2E): la selección como { id: talla }, de solo lectura.
     No existe ningún "tamaño global" al que redirigir estas tallas. */
  window.getComboSelections = getComboSelections;
  Object.defineProperty(window, "comboSelectedIds", {
    get: function () { return Array.from(comboSelections.keys()); },
    configurable: true,
  });
  function renderComboList() {
    const list = $("comboList");
    if (!list) return;
    let eligible = getComboEligibleProducts();
    if (comboSearchQuery) {
      const q = comboSearchQuery.toLowerCase();
      eligible = eligible.filter((p) => p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q));
    }
    const countEl = $("comboResults");
    if (countEl) countEl.textContent = `${eligible.length} perfumes disponibles`;
    if (eligible.length === 0) {
      list.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:2rem 1rem;">No hay perfumes que coincidan con la búsqueda.</p>';
      return;
    }
    /* Fotografia por perfume: mismo criterio de fallback que el resto del
       sitio (cardImage real, o el monograma SVG de marca si no hay foto
       -- nunca un icono roto). loading="lazy" es obligatorio aqui: son
       hasta ~140 filas, sin lazy el navegador pediria todas las imagenes
       de golpe.
       Cada fila lleva SU selector de tallas con las tallas que existen
       para ESE producto (no hay selector global) y muestra el precio de
       la talla elegida. */
    list.innerHTML = eligible.map((prod) => {
      const isSelected = comboSelections.has(prod.id);
      const chosenSize = isSelected ? comboSelections.get(prod.id) : null;
      const sizes = comboProductSizes(prod);
      const hasChosenSize = isSelected && comboProductHasSize(prod, chosenSize);
      const pending = isSelected && !hasChosenSize;
      const realPrice = hasChosenSize ? prod.decantSizes[chosenSize] : null;
      const priceHtml = realPrice ? formatPrice(realPrice) : isSelected ? "Sin presentación" : "—";
      const imgSrc = prod.cardImage || cardImg(prod);
      const options = [`<option value=""${chosenSize ? "" : " selected"}>Elegir presentación</option>`]
        .concat(sizes.map((s) => `<option value="${s}"${chosenSize === s ? " selected" : ""}>${s} ml</option>`))
        .join("");
      return `<label class="combo-item${isSelected ? " selected" : ""}${pending ? " pending" : ""}">
        <input type="checkbox" data-product-id="${prod.id}"${isSelected ? " checked" : ""} />
        <span class="combo-item__check" aria-hidden="true"></span>
        <img class="combo-item__img" src="${esc(imgSrc)}" alt="" loading="lazy" decoding="async"
             onerror="this.src='${PLACEHOLDER_IMG}';" />
        <span class="combo-item__text">
          <span class="combo-item__brand">${esc(prod.brand)}</span>
          <span class="combo-item__name">${esc(prod.name)}</span>
        </span>
        <span class="combo-item__config">
          <select class="combo-item__size" data-product-id="${prod.id}" aria-label="Presentación de ${esc(prod.name)}">${options}</select>
          <span class="combo-item__price${hasChosenSize ? "" : " combo-item__price--pending"}">${priceHtml}</span>
        </span>
      </label>`;
    }).join("");
  }
  function renderComboSummary() {
    const countEl = $("comboSummaryCount");
    const chipsEl = $("comboSummaryChips");
    const hintEl = $("comboSummaryHint");
    const totalWrap = $("comboSummaryTotal");
    const discountLabelEl = $("comboDiscountLabel");
    const totalAmountEl = $("comboTotalAmount");
    const confirmBtn = $("comboConfirmBtn");
    const summaryEl = $("comboSummary");
    const dockText = $("comboDockText");
    const dockAmount = $("comboDockAmount");
    if (!countEl) return;
    /* En movil el panel es un dock flotante (position:fixed) y solo se
       muestra si hay algo que resumir -- mismo patron que .sticky-cart.
       Sin esto, tapaba el footer de forma permanente incluso con el combo
       vacio. En desktop es sticky dentro del grid, la clase no tiene
       efecto visual ahi. */
    const selectedIds = Array.from(comboSelections.keys());
    const selectedCount = selectedIds.length;
    if (summaryEl) summaryEl.classList.toggle("visible", selectedCount > 0);
    /* Si el combo se vacia (ultimo item quitado), colapsa el sheet: no
       tiene sentido dejarlo "abierto" mostrando un panel vacio. */
    if (summaryEl && selectedCount === 0) comboSetSheetExpanded(false);
    countEl.textContent = `${selectedCount} seleccionada${selectedCount === 1 ? "" : "s"}`;
    const info = getComboDiscountInfo();
    const pendingCount = info.unavailableSelectedIds.length;
    if (dockText) {
      if (selectedCount === 0) dockText.textContent = "0 seleccionadas";
      else if (pendingCount > 0) {
        dockText.textContent = `${selectedCount} seleccionada${selectedCount === 1 ? "" : "s"} · ${pendingCount} sin presentación elegida`;
      }
      else if (selectedCount >= COMBO_MIN) dockText.textContent = `${info.count} seleccionadas · ${formatPrice(info.total)}`;
      else {
        const falta = COMBO_MIN - selectedCount;
        dockText.textContent = `${selectedCount} seleccionada${selectedCount === 1 ? "" : "s"} · Te falta${falta === 1 ? "" : "n"} ${falta} para continuar`;
      }
    }
    chipsEl.innerHTML = selectedIds.map((pid) => {
      const prod = getProductById(pid);
      if (!prod) return "";
      const size = comboSelections.get(pid);
      const hasSize = comboProductHasSize(prod, size);
      const unavailClass = hasSize ? "" : " combo-chip--unavail";
      const label = hasSize ? `${esc(prod.name)} <span class="combo-chip__size">${esc(size)} ml</span>` : `${esc(prod.name)} (sin presentación)`;
      return `<span class="combo-chip${unavailClass}">${label} <button type="button" class="combo-chip-x" onclick="comboToggleProduct(${pid})" aria-label="Quitar ${esc(prod.name)}">&times;</button></span>`;
    }).join("");
    if (info.isValid) {
      hintEl.style.display = "block";
      if (info.brandWins) {
        hintEl.textContent = `${info.discountPct}% aplicado por 3+ fragancias de ${info.brandName}.`;
      } else if (info.nextTier && info.nextTier.count - info.count === 1) {
        hintEl.textContent = `${info.discountPct}% aplicado. Agrega 1 más para llegar al ${info.nextTier.pct}%.`;
      } else {
        hintEl.textContent = `${info.discountPct}% aplicado.`;
      }
      totalWrap.style.display = "flex";
      discountLabelEl.textContent = info.discountPct > 0 ? `${info.discountPct}% dto (${info.ruleLabel})` : "Sin descuento aún";
      totalAmountEl.textContent = info.discountPct > 0 ? `${formatPrice(info.subtotal)} → ${formatPrice(info.total)}` : formatPrice(info.subtotal);
      confirmBtn.disabled = false;
      if (dockAmount) dockAmount.textContent = formatPrice(info.total);
    } else {
      totalWrap.style.display = "none";
      hintEl.style.display = "block";
      if (info.count >= COMBO_MIN && !info.allSelectedHaveSize) {
        hintEl.textContent = `Elige la presentación de ${pendingCount === 1 ? "la fragancia pendiente" : `las ${pendingCount} fragancias pendientes`} para continuar. Tienes ${info.count} seleccionadas y cada una se valora con su propia presentación.`;
      } else {
        const falta = COMBO_MIN - info.count;
        hintEl.textContent = info.count === 0
          ? `Elige ${COMBO_MIN} o más fragancias.`
          : `Te falta${falta === 1 ? "" : "n"} ${falta} para continuar`;
      }
      confirmBtn.disabled = true;
      if (dockAmount) dockAmount.textContent = (!info.allSelectedHaveSize || info.count === 0) ? "" : formatPrice(info.subtotal);
    }
  }
  /* Dock compacto <-> bottom sheet (solo tiene efecto visual en movil,
     ver CSS -- en desktop .combo-dock-trigger esta oculto). */
  function comboSetSheetExpanded(expanded) {
    const summaryEl = $("comboSummary");
    const trigger = $("comboDockTrigger");
    if (!summaryEl || !trigger) return;
    summaryEl.classList.toggle("expanded", expanded);
    trigger.setAttribute("aria-expanded", String(expanded));
  }
  function comboToggleSheet() {
    const summaryEl = $("comboSummary");
    comboSetSheetExpanded(!(summaryEl && summaryEl.classList.contains("expanded")));
  }
  window.comboToggleSheet = comboToggleSheet;
  function initComboBuilder() {
    /* Estado por-perfume: se vacía por completo (no existe un tamaño
       global que heredar de la visita anterior). */
    comboSelections = new Map();
    comboSearchQuery = "";
    const searchEl = $("comboSearchInput");
    if (searchEl) searchEl.value = "";
    renderComboList();
    renderComboBenefits();
    renderComboSummary();
  }

  function renderComboBenefits() {
    const tiersEl = $("comboBenefitsTiers");
    const thresholdEl = $("comboBenefitsThreshold");
    const tiers = window.getQuantityDiscountTiers ? window.getQuantityDiscountTiers(COMBO_MIN) : [];
    const brandCfg = (FO.DESCUENTOS && FO.DESCUENTOS.POR_MARCA) || {};
    const threshold = (FO.DESCUENTOS && FO.DESCUENTOS.UMBRAL) || {};
    if (tiersEl) {
      tiersEl.innerHTML = tiers.map((tier, index) => {
        const next = tiers[index + 1];
        const range = next ? `${tier.count}–${next.count - 1} fragancias` : `${tier.count}+ fragancias`;
        return `<span><strong>${esc(range)}</strong><b>${esc(tier.pct)}%</b></span>`;
      }).join("") + (brandCfg.activo ? `<span><strong>${esc(brandCfg.minItems)}+ misma marca</strong><b>${esc(brandCfg.porcentaje)}%</b></span>` : "");
    }
    if (thresholdEl && threshold.activo) {
      thresholdEl.innerHTML = `<strong>S/ ${esc(threshold.monto)}+</strong> · ENVÍO GRATIS${threshold.vialGratis ? " + vial de nicho de regalo" : ""}`;
    }
  }
  /* El combo usa el mismo final de compra que el resto del sitio. */
  function confirmCombo() {
    const info = getComboDiscountInfo();
    if (!info.isValid) {
      if (info.count >= COMBO_MIN && !info.allSelectedHaveSize) {
        showToast(`⚠️ ${info.unavailableSelectedIds.length} fragancia${info.unavailableSelectedIds.length === 1 ? " necesita" : "s necesitan"} su presentación. Elige la presentación de ${info.unavailableSelectedIds.length === 1 ? "la fragancia pendiente" : "las fragancias pendientes"} para continuar.`);
      } else {
        showToast(`⚠️ Elige al menos ${COMBO_MIN} fragancias para tu combo`);
      }
      return;
    }
    const includedProducts = [];
    const sizeSet = {};
    comboSelections.forEach((size, pid) => {
      const prod = getProductById(pid);
      if (!prod) return;
      sizeSet[size] = true;
      includedProducts.push({ id: prod.id, name: prod.name, brand: prod.brand, size: size + "ml", price: prod.decantSizes[size], image: prod.cardImage || cardImg(prod) });
    });
    /* Etiqueta de talla del pack en el carrito/checkout: "mixto" cuando
       las tallas individuales no coinciden, o la talla única si todas son
       iguales. Así se refleja el tamaño independiente de cada perfume. */
    const distinctSizes = Object.keys(sizeSet);
    const packSizeLabel = distinctSizes.length === 1 ? distinctSizes[0] + "ml" : "mixto";
    const mainImage = includedProducts.length > 0 ? includedProducts[0].image : "fondo_promos.webp";
    cart.push({
      productId: "combo-" + Date.now(), type: "pack", isPack: true,
      name: `Combo curado · ${info.count} fragancias`, brand: "FRAGRANCE OBSESSION",
      image: mainImage, size: packSizeLabel, price: info.total, qty: 1,
      subtotal: info.subtotal, discount: info.discountAmount, discountPct: info.discountPct,
      discountLabel: info.ruleLabel, includedProducts,
    });
    saveCart();
    updateCartUI();
    track("combo_confirmed", { value: info.total, items: info.count, discount_pct: info.discountPct });
    comboSetSheetExpanded(false);
    navigateTo("checkout");
  }
  window.confirmCombo = confirmCombo;

  /* ══════════════════════════════════════════════════════════════
     NAVIGATION
  ══════════════════════════════════════════════════════════════ */
  function navigateTo(page, options) {
    if (!VALID_PAGES.has(page)) return;
    const opts = options || {};
    const previousPage = currentPage;
    // La navegación es el único punto común de los links del sitio. Cierra el
    // drawer antes de cambiar la vista para que backdrop, scroll y ARIA no
    // queden desincronizados con el panel visual.
    closeNav({ restoreFocus: false, restoreScroll: false });
    currentPage = page;
    document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
    const target = $("page-" + page);
    if (target) target.classList.add("active");
    document.querySelectorAll(".nav a").forEach((a) => a.classList.remove("active"));
    const navPage = page === "catalogo" && opts.category === "completos" ? "completos" : page;
    const navLink = document.querySelector(`.nav a[data-page="${navPage}"]`);
    if (navLink) navLink.classList.add("active");
    renderStickyCartVisibility();
    if (page === "catalogo") {
      activeFilters = { category: opts.category === "completos" ? "completos" : null, gender: null, brand: null };
      searchTerm = "";
      quickFilter = "todos";
      const searchEl = $("catalogSearch");
      if (searchEl) searchEl.value = "";
      const searchClear = $("searchClear");
      if (searchClear) searchClear.style.display = "none";
      updateCatalogFilterButtons();
      renderCatalog();
    }
    if (page === "promos" && previousPage !== "promos") {
      initComboBuilder();
    }
    if (page === "checkout") renderCheckoutPage();
    if (page === "home") renderFeatured();
    track("page_view", { page_title: "FRAGRANCE OBSESSION · " + page, page_path: "/" + (page === "home" ? "" : page) });
    if (opts.scroll !== false) window.scrollTo({ top: 0, behavior: "smooth" });
  }
  window.navigateTo = navigateTo;

  function navigateToOpinions() {
    navigateTo("home", { scroll: false });
    var page = $("page-home");
    var scroll = function (forceInstant) {
      var section = $("opiniones");
      if (section) section.scrollIntoView({
        behavior: forceInstant || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    };
    requestAnimationFrame(function () { requestAnimationFrame(scroll); });
    if (page) {
      var afterPageAnimation = function (e) {
        if (e.target !== page) return;
        page.removeEventListener("animationend", afterPageAnimation);
        // La altura de Home se estabiliza al terminar pageIn; esta corrección
        // instantánea evita que imágenes/animaciones cargadas durante el
        // smooth-scroll dejen la sección a mitad del viewport en Chromium.
        scroll(true);
      };
      page.addEventListener("animationend", afterPageAnimation);
    }
  }

  /* Condición real de un frasco completo (sellado/tester/parcial): dato
     de negocio en productos.js (product.sealedStatus + contentPercent),
     NUNCA inventado aquí. "sellado" no lleva chip propio -- es el estado
     por defecto esperado, ya cubierto por "Caja Sellada". Un tester o un
     parcial NO pueden presentarse como si fueran un sellado nuevo (pedido
     explícito del cliente): esta etiqueta se reutiliza en card, modal y
     mensaje de WhatsApp para que la condición nunca se pierda en el flujo. */
  function sealedConditionLabel(product) {
    if (!product || product.sealedStatus === "sellado" || !product.sealedStatus) return "";
    if (product.sealedStatus === "tester") return "Tester";
    if (product.sealedStatus === "parcial") {
      return product.contentPercent ? `Parcial · ${product.contentPercent}% de contenido` : "Parcial";
    }
    return "";
  }

  function fullPresentationLabel(product) {
    return sealedConditionLabel(product) || "Frasco completo";
  }

  /* Una card comunica una sola señal comercial, en orden de prioridad.
     Los datos son la fuente de verdad: `featured` nunca altera el precio. */
  function merchandisingBadge(product, soon, hasFull, hasDecants, unavail) {
    // "NO DISPONIBLE" manda sobre cualquier otra señal comercial: el
    // producto queda visible pero nunca se lee como comprable.
    if (unavail || isFullBottleSoldOut(product)) return { className: "unavailable", label: "NO DISPONIBLE" };
    if (soon) return { className: "soon", label: "Próximamente" };
    if (product.quoteOnly && product.sealed) return { className: "condition", label: "Frasco sellado" };
    if (product.quoteOnly) return { className: "condition", label: "Consultar" };
    if (hasFull && !hasDecants) return { className: "condition", label: fullPresentationLabel(product) };
    if (product.bestseller === true) return { className: "bestseller", label: product.bestsellerLabel || "Más vendido" };
    if (product.featured && product.highlightLabel) return { className: "highlight", label: product.highlightLabel };
    if (product.badge && product.badgeText) return { className: product.badge, label: product.badgeText };
    return null;
  }

  /* Precio promocional de un frasco completo (1 sola talla): envoltorio
     de window.calcularPrecioPromo (descuentos.js) para que la card/modal
     nunca calculen el % a mano. Sin regularPrice en productos.js -> null,
     no se muestra nada (nunca se fabrica un "antes" para aparentar %). */
  function productPromoInfo(product) {
    if (!product || !product.fullSizes) return null;
    const sizes = Object.keys(product.fullSizes);
    if (sizes.length !== 1) return null; // solo aplica a talla unica (frasco completo)
    // Comparación con precio referencial: solo sellado/tester. Un "parcial"
    // (contenido usado, ej. 99%) NO recibe la comparación automáticamente
    // -- mostrar un precio tachado ahí insinuaría una rebaja que no está
    // confirmada para ese producto específico (pedido explícito del cliente).
    if (product.sealedStatus && product.sealedStatus !== "sellado" && product.sealedStatus !== "tester") return null;
    const price = product.fullSizes[sizes[0]];
    return window.calcularPrecioPromo ? window.calcularPrecioPromo(product.regularPrice, price) : null;
  }

  /* Determina si un producto tiene decants elegibles para el badge de
     descuento por cantidad (1ml a 10ml). Solo decants participan,
     no sellados/testers/parciales, ni productos próximamente. */
  function hasDecantPromoEligible(product) {
    if (!product || !FO_CONFIG.DESCUENTOS || !FO_CONFIG.DESCUENTOS.ACTIVOS) return false;
    var pc = FO_CONFIG.DESCUENTOS.POR_CANTIDAD;
    if (!pc || pc.activo !== true) return false;
    if (!product.decantSizes) return false;
    var keys = Object.keys(product.decantSizes);
    return keys.some(function (k) {
      return isDiscountEligibleSize(k);
    });
  }

  /* Badge compacto: informa disponibilidad, no un descuento ya aplicado. */
  function decantPromoBadgeHTML(product) {
    if (!hasDecantPromoEligible(product)) return "";
    var cfg = FO_CONFIG.DESCUENTOS || {};
    var pc = cfg.POR_CANTIDAD;
    if (!pc || pc.activo !== true) return "";
    var pctMax = pc.min10 || 15;
    return '<span class="price-promo-wrap"><span class="price-promo-badge">HASTA -' + pctMax + '%</span><span class="price-promo-note">por cantidad</span></span>';
  }

  /* ══════════════════════════════════════════════════════════════
     RENDER — PRODUCT CARD
  ══════════════════════════════════════════════════════════════ */
  function createProductCard(product) {
    const decantSizes = Object.keys(product.decantSizes || {});
    const fullSizes = Object.keys(product.fullSizes || {});
    const hasDecants = !product.tester && decantSizes.length > 0;
    const hasFull = fullSizes.length > 0;
    const minPrice = hasDecants
      ? Math.min(...Object.values(product.decantSizes))
      : hasFull ? Math.min(...Object.values(product.fullSizes)) : null;
    const soon = isComingSoon(product.id);
    const unavail = isUnavailable(product.id) || isFullBottleSoldOut(product);
    const quoteOnly = product.quoteOnly === true;
    const badge = merchandisingBadge(product, soon, hasFull, hasDecants, unavail);
    const badgeHTML = badge
      ? `<span class="product-badge ${esc(badge.className)}">${esc(badge.label)}</span>`
      : "";
    const specialPrice = hasFull && !hasDecants && !soon && !unavail;
    // Precio: promo real o precio normal (sin venta → sin precio de compra)
    const promo = soon || unavail ? null : productPromoInfo(product);
    const priceText = quoteOnly ? "Consultar precio" : promo
      ? `<span class="price-reference-label">Precio referencial</span><span class="price-regular">${esc(formatPrice(promo.regularPrice))}</span><span class="price-pct">−${promo.pct}%</span><span class="price-special-label">Precio especial</span><span class="price-final">${esc(formatPrice(promo.price))}</span>`
      : specialPrice && minPrice
      ? `<span class="price-special-label">Precio especial</span><span class="price-final">${esc(formatPrice(minPrice))}</span>`
      : unavail ? "No disponible"
      : soon ? "Próximamente"
      : minPrice ? `Desde ${formatPrice(minPrice)}` : "Consultar";
    const catLabel =
      product.category === "nicho" ? "Nicho"
      : product.category === "deluxe" ? "Deluxe"
      : "Diseñador";
    const stockText = !unavail && Number.isFinite(product.stock) && product.stock > 0 ? `Stock: ${product.stock}` : "";
    const btnLabel = unavail ? "NO DISPONIBLE" : soon ? "Próximamente" : quoteOnly ? "Consultar por WhatsApp" : hasDecants ? "Ver y Comprar" : fullPresentationLabel(product) === "Frasco completo" ? "Comprar Sellado" : `Comprar ${fullPresentationLabel(product)}`;
    return `
      <div class="product-card reveal-item${unavail ? " product-card--unavailable" : ""}" data-product-id="${product.id}">
        <div class="img-wrapper">
          ${badgeHTML}
          <img src="${esc(product.cardImage || cardImg(product))}" alt="${esc(product.name)} - ${esc(product.brand)}" loading="lazy" decoding="async" onload="this.classList.add('img-loaded'); this.closest('.img-wrapper').classList.add('skeleton-done');" onerror="if(this.src!=='${PLACEHOLDER_IMG}'){this.src='${PLACEHOLDER_IMG}';}else{this.style.display='none'; this.closest('.img-wrapper').classList.add('skeleton-done');}" />
        </div>
        <div class="product-info">
          <div class="product-category">${catLabel} · ${esc(product.gender)}</div>
          <div class="product-name">${esc(product.name)}</div>
          <div class="product-brand">${esc(product.brand)}</div>
          <div class="product-price-block">
            <span class="product-price">${priceText}</span>
            ${hasDecants && !soon && !unavail ? decantPromoBadgeHTML(product) : ""}
            ${stockText ? `<span class="product-stock">${esc(stockText)}</span>` : ""}
          </div>
          <button class="btn-add${soon ? " btn-soon" : ""}${unavail ? " btn-unavailable" : ""}" data-add-id="${product.id}"${soon || unavail ? " disabled" : ""}>${esc(btnLabel)}</button>
        </div>
      </div>`;
  }
  /* ══════════════════════════════════════════════════════════════
     RENDER — FEATURED
  ══════════════════════════════════════════════════════════════ */
  function getFeaturedProducts() {
    const ids = Array.isArray(FO.FEATURED_PRODUCT_IDS) ? FO.FEATURED_PRODUCT_IDS : [];
    const seen = new Set();
    return ids
      .map((id) => getProductById(id))
      .filter((p) => {
        if (!p || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
  }

  function renderFeatured() {
    const grid = $("featuredGrid");
    if (!grid) return;
    // Orden y set exactos confirmados por el cliente: viven en
    // FO_CONFIG.FEATURED_PRODUCT_IDS (config.js), no en el flag .featured
    // de cada producto (ese flag sigue usándose solo para el pill
    // "Destacado" dentro del catálogo). "Destacado" no implica disponible:
    // un producto en PROXIMAMENTE conserva su badge normalmente.
    const featured = getFeaturedProducts();
    grid.innerHTML = featured.map(createProductCard).join("");
    observeRevealElements();
    window.FraganceAnimations?.refresh?.();
  }



  /* ══════════════════════════════════════════════════════════════
     RENDER — CATALOG
  ══════════════════════════════════════════════════════════════ */
  function getFilteredCatalogProducts(options) {
    const opts = options || {};
    const query = searchTerm.trim().toLowerCase();
    const cat = activeFilters.category === "todos" ? null : activeFilters.category;
    let filtered = products.filter(isProduct);

    if (activeFilters.category === "tester") {
      filtered = filtered.filter((p) => p.tester === true);
    } else if (activeFilters.category === "completos") {
      filtered = filtered.filter((p) => p.sealed === true);
    } else {
      filtered = filtered.filter((p) => !p.tester && !p.sealed);
      if (cat) filtered = filtered.filter((p) => p.category === cat);
    }
    if (activeFilters.gender) filtered = filtered.filter((p) => p.gender === activeFilters.gender);
    if (!opts.ignoreBrand && activeFilters.brand) {
      filtered = filtered.filter((p) => p.brand && p.brand.trim() === activeFilters.brand);
    }
    if (quickFilter !== "todos") filtered = filtered.filter(QUICK_FILTERS[quickFilter] || (() => true));
    if (query) {
      filtered = filtered.filter((p) =>
        `${p.name} ${p.brand} ${p.notes || ""} ${p.category}`.toLowerCase().includes(query),
      );
    }
    // Orden estable: disponibles primero, próximos/agotados/no disponibles al final.
    // Conserva el orden original dentro de cada grupo en cualquier filtro o búsqueda.
    return filtered.sort((a, b) => catalogStockRank(a) - catalogStockRank(b));
  }

  function renderCatalogBrandIndex() {
    const lettersEl = $("catalogBrandLetters");
    const trayEl = $("catalogBrandTray");
    if (!lettersEl || !trayEl) return;
    const counts = new Map();
    getFilteredCatalogProducts({ ignoreBrand: true }).forEach((product) => {
      const brand = (product.brand || "").trim();
      if (brand) counts.set(brand, (counts.get(brand) || 0) + 1);
    });
    const groups = getBrandGroups([...counts.keys()].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" })));
    if (_catalogBrandLetter && !groups[_catalogBrandLetter]) _catalogBrandLetter = "";
    lettersEl.innerHTML = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((letter) => {
      const enabled = !!groups[letter];
      const selected = _catalogBrandLetter === letter;
      return `<button type="button" class="catalog-brand-letter${selected ? " selected" : ""}" data-catalog-letter="${letter}" aria-label="Ver marcas con ${letter}" aria-pressed="${selected}"${enabled ? "" : " disabled aria-disabled=\"true\""}>${letter}</button>`;
    }).join("");
    if (!_catalogBrandLetter) {
      trayEl.hidden = true;
      trayEl.innerHTML = "";
      return;
    }
    const brands = groups[_catalogBrandLetter] || [];
    trayEl.hidden = false;
    trayEl.innerHTML = `<div class="catalog-brand-index__tray-letter" aria-hidden="true">${_catalogBrandLetter}</div><div class="catalog-brand-index__options">${brands.map((brand) => `<button type="button" data-catalog-brand="${esc(brand)}"${activeFilters.brand === brand ? ' aria-pressed="true" class="selected"' : ' aria-pressed="false"'}><span>${esc(brand)}</span><b>${counts.get(brand)}</b></button>`).join("")}</div>`;
  }

  function renderCatalog(isLoadMore = false) {
    const grid = $("catalogGrid");
    if (!grid) return;

    // Solo reinicia el contador si NO es carga incremental
    if (!isLoadMore) {
      catalogVisibleCount = 24;
    }

    // Cancela renders pendientes para evitar que pinten resultados viejos
    clearTimeout(window.__catalogRenderTimer);

    const query = searchTerm.trim().toLowerCase();
    // Con búsqueda activa el producto debe aparecer lo antes posible: la
    // franja de beneficios se compacta aún más (ver .is-compact en CSS).
    const discountSummaryEl = $("discountSummary");
    if (discountSummaryEl) discountSummaryEl.classList.toggle("is-compact", query !== "");
    const filtered = getFilteredCatalogProducts();
    renderCatalogBrandIndex();

    // Aplica conteo progresivo: solo muestra los primeros N productos
    // para evitar crash en Safari móvil por exceso de nodos DOM
    catalogVisibleCount = Math.min(Math.max((catalogVisibleCount || 24), 12), filtered.length);
    const visible = filtered.slice(0, catalogVisibleCount);

    // Transición fade suave al actualizar resultados en tiempo real
    grid.classList.add("switching");
    clearTimeout(window.__catalogRenderTimer);
    window.__catalogRenderTimer = setTimeout(() => {
      const countEl = $("catalogResultsCount");
      if (countEl) {
        const label = query ? ` para “${searchTerm.trim()}”` : "";
        const total = `${filtered.length} resultado${filtered.length === 1 ? "" : "s"}`;
        countEl.textContent = `${total}${label}`;
        countEl.style.display = "block";
      }
      if (filtered.length) {
        if (FO.GROUP_BY_BRAND !== false) {
          // Agrupación por marca: en carga incremental no se soporta bien, hacer render completo
          if (!isLoadMore) {
            const groups = [];
            const byBrand = new Map();
            filtered.forEach((p) => {
              const b = (p.brand || "Otros").trim();
              if (!byBrand.has(b)) {
                byBrand.set(b, []);
                groups.push(b);
              }
              byBrand.get(b).push(p);
            });
            grid.innerHTML = groups
              .map(
                (b) =>
                  `<section class="brand-group" aria-label="Marca ${esc(b)}">` +
                  `<h3 class="brand-heading">${esc(b)}</h3>` +
                  `<div class="brand-grid">${byBrand.get(b).map(createProductCard).join("")}</div>` +
                  `</section>`,
              )
              .join("");
          }
        } else {
          if (isLoadMore) {
            // Añadir solo las nuevas tarjetas (incremental).
            // catalogPrevVisibleCount se captura ANTES de incrementar el
            // límite (ver click handler de #loadMoreCatalog); clamparlo a
            // filtered.length evita duplicar tarjetas cuando el chunk
            // anterior ya cubría el total filtrado (p.ej. 96 -> 116).
            const previousVisibleCount = Math.min(catalogPrevVisibleCount, filtered.length);
            const newCards = visible.slice(previousVisibleCount);
            if (newCards.length > 0) {
              grid.insertAdjacentHTML("beforeend", newCards.map(createProductCard).join(""));
            }
          } else {
            // Render inicial completo
            grid.innerHTML = visible.map(createProductCard).join("");
          }
        }
        // Botón "Cargar más" si hay productos adicionales ocultos
        // Eliminar botón existente si existe
        const existingBtn = document.getElementById("loadMoreCatalog");
        if (existingBtn) existingBtn.remove();
        if (filtered.length > catalogVisibleCount) {
          grid.insertAdjacentHTML(
            "afterend",
            `<button id="loadMoreCatalog" class="btn-load-more">Mostrar más</button>`,
          );
        }
      } else {
        const emptyTitle = query ? `No encontramos “${esc(searchTerm.trim())}”` : "No encontramos productos";
        const clearBtn = query ? `<button type="button" class="btn-empty-action" id="emptyStateClearSearch">Limpiar búsqueda</button>` : "";
        grid.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20.5 20.5L16.2 16.2"/></svg></div>
            <h3 class="empty-state-title">${emptyTitle}</h3>
            <p class="empty-state-text">Prueba con otra fragancia o marca.</p>
            ${clearBtn}
          </div>`;
        const clearAction = $("emptyStateClearSearch");
        if (clearAction) {
          clearAction.addEventListener("click", () => {
            searchTerm = "";
            const searchInput = $("catalogSearch");
            if (searchInput) searchInput.value = "";
            const clearIcon = $("searchClear");
            if (clearIcon) clearIcon.style.display = "none";
            renderCatalog();
          });
        }
      }
      grid.classList.remove("switching");
      observeRevealElements();
      window.FraganceAnimations?.refresh?.();
    }, 160);
  }

   /* ══════════════════════════════════════════════════════════════
     RENDER — PROMOS (packs dinámicos: 2-5: 5% · 6+: 10% · marca: 10%)
  ══════════════════════════════════════════════════════════════ */
  /* ══════════════════════════════════════════════════════════════
     PACK BUILDER — event handlers
  ══════════════════════════════════════════════════════════════ */
  /* Lista de productos: checkboxes nativos (label+input) + selector de
     talla POR FILA, delegados al contenedor estable de la lista. Cambiar
     la talla de una fila solo reescribe el tamaño de ESE perfume: no
     existe un tamaño global del combo ni se tocan las demás filas. */
  const comboListEl = $("comboList");
  if (comboListEl) {
    comboListEl.addEventListener("change", function (e) {
      const select = e.target.closest ? e.target.closest("select.combo-item__size") : null;
      if (select) {
        comboSetProductSize(Number(select.dataset.productId), select.value);
        return;
      }
      const input = e.target.closest('input[type="checkbox"][data-product-id]');
      if (!input) return;
      const id = parseInt(input.dataset.productId, 10);
      if (id) comboToggleProduct(id);
    });
  }

  /* Busqueda */
  const comboSearchInputEl = $("comboSearchInput");
  if (comboSearchInputEl) {
    let comboSearchTimeout;
    comboSearchInputEl.addEventListener("input", function () {
      clearTimeout(comboSearchTimeout);
      const val = this.value;
      comboSearchTimeout = setTimeout(() => {
        comboSearchQuery = val.trim();
        renderComboList();
      }, 200);
    });
  }

  /* ══════════════════════════════════════════════════════════════
     RENDER — CHECKOUT
  ══════════════════════════════════════════════════════════════ */
  function renderCheckoutPage() {
    const emptyMsg = $("checkout-empty-cart");
    const formWrapper = $("checkout-form-wrapper");
    const summaryItems = $("checkoutSummaryItems");
    const totalEl = $("checkoutTotal");

    if (!emptyMsg || !formWrapper) return;

    if (cart.length === 0) {
      emptyMsg.style.display = "block";
      formWrapper.style.display = "none";
      return;
    }

    emptyMsg.style.display = "none";
    formWrapper.style.display = "block";

    if (summaryItems) {
      summaryItems.innerHTML = cart
        .map((item) => {
          const isMultiPack = item.isPack && item.includedProducts && item.includedProducts.length > 0 && !item.gift;
          const hasGift = item.isPack && item.gift;
          let infoHtml = "";

          if (isMultiPack) {
            const miniImgs = item.includedProducts
              .map(
                (p) =>
                  `<img src="${esc(p.image)}" alt="${esc(p.name)}"
                  style="width:32px;height:32px;border-radius:6px;object-fit:cover;margin-right:4px;"
                  loading="lazy" decoding="async" onerror="this.src='${PLACEHOLDER_IMG}'" />`,
              )
              .join("");
            const perLine = item.includedProducts.map((p) => {
              const pPrice = includedProductPrice(p);
              const parts = [p.size ? sizeLabel(p.size) : "", pPrice != null ? formatPrice(pPrice) : ""].filter(Boolean);
              return `<div style="font-size:.72rem;color:var(--text-muted);">• ${esc(p.name)}${parts.length ? " · " + esc(parts.join(" · ")) : ""}</div>`;
            }).join("");
            infoHtml = `
            <div style="display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;">
              <div style="display:flex;">${miniImgs}</div>
              <div>
                <div style="font-weight:600;font-size:.85rem;">${esc(item.name)}</div>
                <div style="font-size:.75rem;color:var(--text-secondary);">${item.includedProducts.length} fragancias · ${esc(packSizesLabel(item))}</div>
                ${perLine}
              </div>
            </div>`;
          } else if (hasGift) {
            infoHtml = `
            <div style="display:flex;align-items:center;gap:.5rem;">
              <div style="position:relative;">
                <img src="${esc(item.image)}" alt="${esc(item.name)}" style="width:32px;height:32px;border-radius:6px;object-fit:cover;" loading="lazy" decoding="async" />
                <img src="${esc(item.gift.image)}" alt="${esc(item.gift.name)}"
                     style="position:absolute;bottom:-4px;right:-4px;width:20px;height:20px;border-radius:50%;border:2px solid white;object-fit:cover;" loading="lazy" decoding="async" />
              </div>
              <div>
                <div style="font-weight:600;font-size:.85rem;">${esc(item.name)}</div>
                <div style="font-size:.75rem;color:var(--text-secondary);">${esc(sizeLabel(item.size))} (incluye ${esc(item.gift.name)})</div>
              </div>
            </div>`;
          } else {
            const typeLabel = item.type === "full" ? "Caja Sellada" : "Decant";
            infoHtml = `
            <div style="display:flex;align-items:center;gap:.5rem;">
              <img src="${esc(item.image)}" alt="${esc(item.name)}" style="width:32px;height:32px;border-radius:6px;object-fit:cover;" loading="lazy" decoding="async" />
              <div>
                <div style="font-weight:600;font-size:.85rem;">${esc(item.name)}</div>
                <div style="font-size:.75rem;color:var(--text-secondary);">${typeLabel} ${esc(sizeLabel(item.size))} × ${item.qty}</div>
              </div>
            </div>`;
          }

          return `
          <div class="checkout-summary-item" style="display:flex;justify-content:space-between;align-items:center;padding:.5rem 0;border-bottom:1px solid var(--border-light);">
            ${infoHtml}
            <span style="font-weight:700;color:var(--gold-deep);white-space:nowrap;margin-left:1rem;">${formatPrice(item.price * item.qty)}</span>
          </div>`;
        })
        .join("");
    }

    if (totalEl) {
      totalEl.textContent = formatPrice(getCartTotal());
      renderBreakdown("checkoutBreakdown", "checkout");
    }
  }

  /* ══════════════════════════════════════════════════════════════
     FILTERS — CATALOG
  ══════════════════════════════════════════════════════════════ */
  function updateCatalogFilterButtons() {
    const cat = activeFilters.category || "todos";
    if (currentPage === "catalogo") {
      document.querySelectorAll('.nav a[data-page="catalogo"], .nav a[data-page="completos"]').forEach((link) => {
        link.classList.toggle("active", link.dataset.page === (cat === "completos" ? "completos" : "catalogo"));
      });
    }
    document.querySelectorAll("#filtersCategory .cat-pill--cat[data-filter]").forEach((btn) => {
      const active = cat === btn.dataset.filter;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    const genderVal = activeFilters.gender || null;
    document.querySelectorAll("#filtersGender .filter-btn").forEach((btn) => {
      const active = genderVal === btn.dataset.filter;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("#filtersOffcanvas [data-oc-gender]").forEach((btn) => {
      const active = genderVal === btn.dataset.ocGender;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    const searchEl = $("catalogSearch");
    if (searchEl) {
      const clearBtn = $("searchClear");
      if (clearBtn) clearBtn.style.display = searchEl.value ? "inline-flex" : "none";
    }
    updateBrandButton();
  }

  function updateBrandButton() {
    const brandBtn = $("brandFilterBtn");
    const brandLabel = $("brandFilterLabel");
    const brandClear = $("brandClearBtn");
    if (brandBtn && activeFilters.brand) {
      brandLabel.textContent = activeFilters.brand;
      brandBtn.classList.add("active");
      brandBtn.setAttribute("aria-pressed", "true");
      if (brandClear) {
        brandClear.style.display = "inline-flex";
        brandClear.setAttribute("aria-label", "Quitar filtro de marca " + activeFilters.brand);
      }
    } else if (brandBtn) {
      brandLabel.textContent = "Marcas";
      brandBtn.classList.remove("active");
      brandBtn.setAttribute("aria-pressed", "false");
      if (brandClear) brandClear.style.display = "none";
    }
    const activeChip = $("activeBrandChip");
    const activeLabel = $("activeBrandLabel");
    if (activeChip && activeLabel) {
      activeChip.hidden = !activeFilters.brand;
      activeLabel.textContent = activeFilters.brand ? `Marca: ${activeFilters.brand}` : "";
    }
    const ocBrandLabel = $("ocBrandLabel");
    const ocBrandClear = $("ocBrandClear");
    if (ocBrandLabel) {
      ocBrandLabel.textContent = activeFilters.brand || "Todas las marcas";
    }
    if (ocBrandClear) {
      ocBrandClear.style.display = activeFilters.brand ? "" : "none";
    }
  }

  const filtersCat = $("filtersCategory");
  if (filtersCat) {
    filtersCat.addEventListener("click", function (e) {
      const btn = e.target.closest(".cat-pill--cat[data-filter]");
      if (!btn) return;
      activeFilters.category = btn.dataset.filter;
      activeFilters.gender = null;
      updateCatalogFilterButtons();
      renderCatalog();
    });
  }

  const filtersGender = $("filtersGender");
  if (filtersGender) {
    filtersGender.addEventListener("click", function (e) {
      const btn = e.target.closest(".filter-btn");
      if (!btn) return;
      const val = btn.dataset.filter;
      activeFilters.gender = activeFilters.gender === val ? null : val;
      updateCatalogFilterButtons();
      renderCatalog();
    });
  }

  /* Panel offcanvas de filtros (móvil): abrir, aplicar y cerrar */
  const btnFiltersMobile = $("btnFiltersMobile");
  const filtersOffcanvas = $("filtersOffcanvas");
  const filtersBackdrop = $("filtersBackdrop");
  /* Reubicar a <body> igual que el nav drawer (ver openNav): al vivir
     dentro de #page-catalogo, un ancestro con transform/filter (la
     animacion de transicion entre paginas, .page.active) crea un nuevo
     containing block para este position:fixed -- deja de posicionarse
     contra el viewport y pasa a contar como overflow real del documento
     mientras esa animacion esta en curso (bug real de overflow
     horizontal, mismo motivo por el que el drawer ya se saco de ahi). */
  if (filtersOffcanvas && filtersOffcanvas.parentElement !== document.body) document.body.appendChild(filtersOffcanvas);
  if (filtersBackdrop && filtersBackdrop.parentElement !== document.body) document.body.appendChild(filtersBackdrop);
  function openFiltersPanel() {
    if (!filtersOffcanvas) return;
    filtersOffcanvas.classList.add("open");
    filtersBackdrop.classList.add("show");
    document.body.classList.add("no-scroll");
    if (btnFiltersMobile) btnFiltersMobile.setAttribute("aria-expanded", "true");
  }
  function closeFiltersPanel() {
    if (!filtersOffcanvas) return;
    filtersOffcanvas.classList.remove("open");
    filtersBackdrop.classList.remove("show");
    syncBodyScrollLock();
    if (btnFiltersMobile) btnFiltersMobile.setAttribute("aria-expanded", "false");
  }
  if (btnFiltersMobile) btnFiltersMobile.addEventListener("click", openFiltersPanel);
  const filtersCloseBtn = $("filtersCloseBtn");
  if (filtersCloseBtn) filtersCloseBtn.addEventListener("click", closeFiltersPanel);
  const filtersApplyBtn = $("filtersApplyBtn");
  if (filtersApplyBtn) filtersApplyBtn.addEventListener("click", closeFiltersPanel);
  if (filtersBackdrop) filtersBackdrop.addEventListener("click", closeFiltersPanel);
  if (filtersOffcanvas) {
    filtersOffcanvas.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      activeFilters.category = btn.dataset.cat;
      activeFilters.gender = null;
      updateCatalogFilterButtons();
      renderCatalog();
    });
    filtersOffcanvas.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-oc-gender]");
      if (!btn) return;
      const val = btn.dataset.ocGender;
      activeFilters.gender = activeFilters.gender === val ? null : val;
      updateCatalogFilterButtons();
      renderCatalog();
    });
  }

  // Desktop filter pills (cat-pill--cat) click handler
  const catalogGenderGroup = $("catalogGenderGroup");
  if (catalogGenderGroup) {
    catalogGenderGroup.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      activeFilters.category = btn.dataset.cat;
      activeFilters.gender = null;
      updateCatalogFilterButtons();
      renderCatalog();
    });
  }

  /* Búsqueda en tiempo real (debounce 200ms) */
  const searchEl = $("catalogSearch");
  if (searchEl) {
    searchEl.addEventListener("input", function () {
      clearTimeout(window.__searchTimer);
      searchTerm = this.value;
      updateCatalogFilterButtons();
      window.__searchTimer = setTimeout(renderCatalog, 200);
    });
    searchEl.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        this.value = "";
        searchTerm = "";
        updateCatalogFilterButtons();
        renderCatalog();
        this.blur();
      }
    });
    const clearBtn = $("searchClear");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        searchEl.value = "";
        searchTerm = "";
        updateCatalogFilterButtons();
        renderCatalog();
        searchEl.focus();
      });
    }
  }

  /* (Los chips de filtro rápido se eliminaron en el rediseño:
     la barra de píldoras de #filtersCategory los reemplaza.) */

  /* ══════════════════════════════════════════════════════════════
     BRAND EXPLORER
  ══════════════════════════════════════════════════════════════ */
  function renderBrandExplorer() {
    var allBrands = getCatalogBrands();
    var q = _brandExplorerSearch.trim().toLowerCase();
    var qNorm = stripAccents(q);
    var filtered = q
      ? allBrands.filter(function (b) { return stripAccents(b.toLowerCase()).indexOf(qNorm) !== -1; })
      : allBrands;
    var groups = getBrandGroups(filtered);
    var letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#".split("");

    var indexHTML = letters.map(function (l) {
      var has = !!groups[l];
      return '<button class="brand-az-btn' + (has ? "" : " disabled") + '" data-letter="' + l + '"' + (has ? "" : ' tabindex="-1" aria-disabled="true"') + '>' + l + '</button>';
    }).join("");

    var groupsHTML = letters.filter(function (l) { return !!groups[l]; }).map(function (l) {
      var items = groups[l].map(function (b) {
        var selected = activeFilters.brand === b;
        return '<button class="brand-item' + (selected ? " selected" : "") + '" data-brand="' + esc(b) + '"' + (selected ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + esc(b) + '</button>';
      }).join("");
      return '<div class="brand-group" data-letter-group="' + l + '"><div class="brand-group__letter">' + l + '</div><div class="brand-group__list">' + items + '</div></div>';
    }).join("");

    var noResults = filtered.length === 0
      ? '<p class="brand-no-results">No encontramos esa marca.<button class="brand-no-results__clear" id="brandSearchClear">Limpiar búsqueda</button></p>'
      : "";

    var explorer = $("brandExplorer");
    if (!explorer) return;
    var searchInput = $("brandSearchInput");

    $("brandAzIndex").innerHTML = indexHTML;
    $("brandGroupsList").innerHTML = groupsHTML + noResults;
    if (searchInput) searchInput.value = _brandExplorerSearch;
  }

  /* ── Sync body scroll lock: mantiene no-scroll si cualquier
     superficie modal sigue abierta (filters offcanvas, brand explorer,
     nav drawer, etc.). ── */
  function syncBodyScrollLock() {
    var filtersOpen = filtersOffcanvas && filtersOffcanvas.classList.contains("open");
    var brandOpen = $("brandExplorerOverlay") && $("brandExplorerOverlay").classList.contains("active");
    // BUG REAL: "mounted" es solo el estado de lifecycle/animación (queda
    // activo ~350ms después de cerrar, mientras el drawer termina su
    // transición de salida) — no es sinónimo de "nav abierto". Usarlo aquí
    // mantenía no-scroll en el body incluso después de cerrar el drawer
    // (p.ej. hamburguesa → Catálogo dejaba el body sin scroll). El estado
    // lógico real es "open" (o el backdrop activo).
    var navOpen = navEl && navEl.classList.contains("open");
    if (filtersOpen || brandOpen || navOpen) {
      document.body.classList.add("no-scroll");
    } else {
      document.body.classList.remove("no-scroll");
    }
  }

  function openBrandExplorer(source, returnFocusTo) {
    var overlay = $("brandExplorerOverlay");
    if (!overlay) return;
    _brandExplorerSource = source || "catalog";
    _brandExplorerTrigger = returnFocusTo || document.activeElement;
    _brandExplorerSearch = "";
    renderBrandExplorer();
    overlay.classList.add("active");
    var navBrands = $("navBrandsBtn");
    if (navBrands) navBrands.setAttribute("aria-expanded", "true");
    document.body.classList.add("no-scroll");
    var searchInput = $("brandSearchInput");
    if (searchInput) setTimeout(function () { searchInput.focus(); }, 100);
    document.addEventListener("keydown", brandExplorerKeydown);
  }

  function closeBrandExplorer() {
    var overlay = $("brandExplorerOverlay");
    if (!overlay) return;
    overlay.classList.remove("active");
    var navBrands = $("navBrandsBtn");
    if (navBrands) navBrands.setAttribute("aria-expanded", "false");
    syncBodyScrollLock();
    document.removeEventListener("keydown", brandExplorerKeydown);
    var trigger = _brandExplorerTrigger;
    if (trigger && trigger.isConnected && trigger.offsetParent !== null) {
      trigger.focus();
    }
    _brandExplorerTrigger = null;
  }

  function brandExplorerKeydown(e) {
    if (e.key === "Escape") { closeBrandExplorer(); return; }
    if (e.key !== "Tab") return;
    var focusable = $("brandExplorer").querySelectorAll('button:not([tabindex="-1"]), input, [tabindex]:not([tabindex="-1"])');
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function selectBrand(brand) {
    var fromNav = _brandExplorerSource === "nav";
    closeBrandExplorer();
    if (fromNav) {
      navigateTo("catalogo", { scroll: false });
      activeFilters = { category: null, gender: null, brand: brand };
      searchTerm = "";
      quickFilter = "todos";
      catalogVisibleCount = 24;
      var search = $("catalogSearch");
      if (search) search.value = "";
      updateCatalogFilterButtons();
      renderCatalog();
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          var finder = $("filtersCategory") || $("catalogSearch");
          if (finder) finder.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        });
      });
      return;
    }
    activeFilters.brand = activeFilters.brand === brand ? null : brand;
    updateCatalogFilterButtons();
    renderCatalog();
  }

  var brandFilterBtn = $("brandFilterBtn");
  var brandClearBtn = $("brandClearBtn");
  if (brandFilterBtn) {
    brandFilterBtn.addEventListener("click", function () {
      openBrandExplorer();
    });
  }
  if (brandClearBtn) {
    brandClearBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      activeFilters.brand = null;
      updateCatalogFilterButtons();
      renderCatalog();
      if (brandFilterBtn) brandFilterBtn.focus();
    });
  }
  var activeBrandClear = $("activeBrandClear");
  if (activeBrandClear) {
    activeBrandClear.addEventListener("click", function () {
      activeFilters.brand = null;
      updateCatalogFilterButtons();
      renderCatalog();
    });
  }

  var catalogBrandIndex = $("catalogBrandIndex");
  if (catalogBrandIndex) {
    catalogBrandIndex.addEventListener("click", function (e) {
      var letterBtn = e.target.closest("[data-catalog-letter]");
      if (letterBtn && !letterBtn.disabled) {
        _catalogBrandLetter = _catalogBrandLetter === letterBtn.dataset.catalogLetter ? "" : letterBtn.dataset.catalogLetter;
        renderCatalogBrandIndex();
        return;
      }
      var brandBtn = e.target.closest("[data-catalog-brand]");
      if (brandBtn) {
        activeFilters.brand = brandBtn.dataset.catalogBrand;
        updateCatalogFilterButtons();
        renderCatalog();
      }
    });
  }

  var brandExplorerOverlay = $("brandExplorerOverlay");
  if (brandExplorerOverlay) {
    brandExplorerOverlay.addEventListener("click", function (e) {
      if (e.target === brandExplorerOverlay) { closeBrandExplorer(); return; }
      var brandItem = e.target.closest(".brand-item");
      if (brandItem) { selectBrand(brandItem.dataset.brand); return; }
      var azBtn = e.target.closest(".brand-az-btn:not(.disabled)");
      if (azBtn) {
        var letter = azBtn.dataset.letter;
        var group = $("brandExplorer").querySelector('[data-letter-group="' + letter + '"]');
        if (group) group.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        return;
      }
      var clearBtn = e.target.closest("#brandSearchClear");
      if (clearBtn) {
        _brandExplorerSearch = "";
        renderBrandExplorer();
        var si = $("brandSearchInput");
        if (si) si.focus();
        return;
      }
    });
  }

  var brandSearchInput = $("brandSearchInput");
  if (brandSearchInput) {
    brandSearchInput.addEventListener("input", function () {
      _brandExplorerSearch = this.value;
      renderBrandExplorer();
    });
  }

  var brandExplorerClose = $("brandExplorerClose");
  if (brandExplorerClose) brandExplorerClose.addEventListener("click", closeBrandExplorer);

  var navBrandsBtn = $("navBrandsBtn");
  if (navBrandsBtn) {
    navBrandsBtn.addEventListener("click", function () {
      var returnTo = window.matchMedia("(max-width: 900px)").matches ? $("hamburger") : navBrandsBtn;
      closeNav({ restoreFocus: false, restoreScroll: false });
      openBrandExplorer("nav", returnTo);
    });
  }

  var ocBrandBtn = $("ocBrandBtn");
  if (ocBrandBtn) {
    ocBrandBtn.addEventListener("click", function () {
      openBrandExplorer("catalog");
    });
  }

  var ocBrandClear = $("ocBrandClear");
  if (ocBrandClear) {
    ocBrandClear.addEventListener("click", function () {
      activeFilters.brand = null;
      updateCatalogFilterButtons();
      renderCatalog();
    });
  }

  /* ══════════════════════════════════════════════════════════════
     FILTERS — PROMOS
  ══════════════════════════════════════════════════════════════ */
  /* ══════════════════════════════════════════════════════════════
     GLOBAL CLICK DELEGATION (cards, add buttons)
  ══════════════════════════════════════════════════════════════ */
  document.addEventListener("click", function (e) {
    /* Product card body (not a button) — opens product modal */
    const card = e.target.closest(".product-card");
    if (card && !e.target.closest("button")) {
      const id = parseInt(card.dataset.productId, 10);
      if (id) openModal(id);
      return;
    }

    /* "Ver y Comprar" button on product card */
    const addBtn = e.target.closest(".btn-add[data-add-id]");
    if (addBtn) {
      e.stopPropagation();
      const id = parseInt(addBtn.dataset.addId, 10);
      if (id) openModal(id);
      return;
    }
  });

  /* ══════════════════════════════════════════════════════════════
     WHATSAPP CHECKOUT
  ══════════════════════════════════════════════════════════════ */
  /* Método de pago seleccionado en checkout: "whatsapp" o "card" */
  let selectedPayMethod = "whatsapp";

  /* Forma de envío (checkout) — catálogo CERRADO de modalidades.
     Es LOGÍSTICA (sección "Datos de entrega"), no método de pago. Solo se
     aceptan estos tres valores: lo que venga del DOM sin coincidir con la
     lista se trata como "sin elegir" (nunca se lee texto libre). Esta
     captura NO define precios: el costo del envío sigue saliendo de
     calcularDescuentos() (gratis desde S/199 / a coordinar). */
  const SHIP_METHODS = Object.freeze({
    motorizado: "Motorizado",
    olva: "Olva",
    shalom: "Shalom",
  });
  /* Devuelve la clave válida ("motorizado" | "olva" | "shalom") o null. */
  function getSelectedShipMethod() {
    const checked = document.querySelector('input[name="chEnvio"]:checked');
    const value = checked ? String(checked.value || "").trim().toLowerCase() : "";
    return Object.prototype.hasOwnProperty.call(SHIP_METHODS, value) ? value : null;
  }
  /* Marca/desmarca el estado inválido del grupo (misma señal visual que
     usan los .form-group, aquí sobre el fieldset). */
  function setShipMethodInvalid(invalid) {
    const group = $("shipGroup");
    if (group) group.classList.toggle("is-invalid", !!invalid);
  }

  function buildOrderMessage() {
    const nombre = $("chNombre")?.value.trim() ?? "";
    const apellido = $("chApellido")?.value.trim() ?? "";
    const telefono = $("chTelefono")?.value.trim() ?? "";
    const dni = $("chDNI")?.value.trim() ?? "";
    const departamento = $("chDepartamento")?.value.trim() ?? "";
    const provincia = $("chProvincia")?.value.trim() ?? "";
    const direccion = $("chDireccion")?.value.trim() ?? "";
    const distrito = $("chDistrito")?.value.trim() ?? "";
    const referencia = $("chReferencia")?.value.trim() ?? "";

    let mensaje = `🛍️ *NUEVO PEDIDO – FRAGRANCE OBSESSION* 🛍️\n\n`;
    // Cabecera según el método de pago elegido
    if (selectedPayMethod === "card") {
      mensaje += `💳 *PAGO CON TARJETA (Mercado Pago)*\n`;
      mensaje += `➡️ Envíame el link de pago para completar mi compra\n\n`;
    } else {
      mensaje += `📲 *PAGO POR YAPE / PLIN*\n\n`;
    }
    mensaje += `👤 *Cliente:* ${nombre} ${apellido}\n`;
    mensaje += `📞 *Teléfono:* ${telefono}\n`;
    if (dni) mensaje += `🪪 *DNI:* ${dni}\n`;
    mensaje += `📍 *Dirección:* ${direccion}\n🏙️ *Distrito:* ${distrito}\n🗺️ *Provincia:* ${provincia}\n🌎 *Departamento:* ${departamento}\n`;
    if (referencia) mensaje += `📝 *Referencia:* ${referencia}\n`;
    mensaje += `\n📦 *PRODUCTOS:*\n`;

    cart.forEach((item) => {
      const szTxt = isPremiumSize(item.size)
        ? sizeLabel(item.size)
        : (item.type === "full" ? "Frasco" : item.type === "decant" ? "Decant" : "Pack") + " " + packSizesLabel(item);
      mensaje += `\n  ✦ ${item.name} (${szTxt})\n`;
      if (item.isPack && item.includedProducts && item.includedProducts.length > 0) {
        // Cada perfume del pack con SU talla individual y SU precio.
        const lista = item.includedProducts
          .map((p) => {
            const pPrice = includedProductPrice(p);
            const priceTxt = pPrice != null ? " · " + formatPrice(pPrice) : "";
            return `      • ${p.name}${p.size ? " (" + sizeLabel(p.size) + ")" : ""}${priceTxt}`;
          })
          .join("\n");
        mensaje += `${lista}\n`;
        if (item.gift) {
          mensaje += `      🎁 *Regalo:* ${item.gift.name} (${item.gift.size})\n`;
        }
      } else if (item.gift) {
        mensaje += `      🎁 *Regalo:* ${item.gift.name}\n`;
      }
      mensaje += `  Cantidad: ${item.qty} | Precio: ${formatPrice(item.price * item.qty)}\n`;
    });

    const d = calcularDescuentos(cart);
    if (d.descuentoTotal > 0) {
      mensaje += `\n🏷️ *DESCUENTOS APLICADOS:*\n`;
      if (d.detalleCantidad) {
        mensaje += `  ✦ ${d.detalleCantidad.pct}% por ${d.detalleCantidad.cant} decants: −${formatPrice(d.detalleCantidad.monto)}\n`;
      }
      d.detalleMarcas.forEach((m) => {
        mensaje += `  ✦ ${m.pct}% · ${m.cant} decants de ${m.marca}: −${formatPrice(m.monto)}\n`;
      });
    }
    // Modalidad elegida (logística) + costo, en ese orden. La modalidad
    // viene del formulario; el COSTO sigue calculándose con las reglas
    // comerciales vigentes (gratis desde S/199 / a coordinar) — este
    // campo no cambia ningún precio.
    const shipKey = getSelectedShipMethod();
    mensaje += `\n`;
    if (shipKey) mensaje += `🚚 *Forma de envío:* ${SHIP_METHODS[shipKey]}\n`;
    mensaje += `💸 *Costo de envío:* ${d.aplicaEnvioGratis ? "GRATIS" : "A coordinar (Lima Metropolitana)"}\n`;
    if (d.vialGratisAgregado) {
      mensaje += `🎁 *Vial de regalo incluido (S/ 0.00)*\n`;
    }
    mensaje += `\n💰 *TOTAL: ${formatPrice(d.subtotalFinal)}*\n`;
    mensaje += `✅ ¡Gracias por tu pedido! Quedo atento para coordinar el envío. 🙌`;
    return mensaje;
  }

  // Punto único de confirmación: arma el mensaje según el método elegido
  // y lo envía al WhatsApp del vendedor.
  function confirmarCompra() {
    const nombre = $("chNombre")?.value.trim() ?? "";
    const apellido = $("chApellido")?.value.trim() ?? "";
    const telefono = $("chTelefono")?.value.trim() ?? "";
    const departamento = $("chDepartamento")?.value.trim() ?? "";
    const provincia = $("chProvincia")?.value.trim() ?? "";
    const direccion = $("chDireccion")?.value.trim() ?? "";
    const distrito = $("chDistrito")?.value.trim() ?? "";

    if (!nombre || !apellido || !telefono || !departamento || !provincia || !direccion || !distrito) {
      showToast("⚠️ Completa todos los campos obligatorios");
      return;
    }
    if (!/^9\d{8}$/.test(telefono)) {
      showToast("⚠️ Ingresa un teléfono válido (9 dígitos, ej. 999999999)");
      return;
    }
    /* DNI: sigue siendo OPCIONAL (vacío = correcto), pero si trae valor
       debe cumplir la MISMA regla que ya valida setupCheckoutValidation():
       solo 8 dígitos. No se guarda en localStorage ni se envía a
       analytics: solo viaja en este mensaje de WhatsApp. */
    const dni = $("chDNI")?.value.trim() ?? "";
    if (dni && !/^\d{8}$/.test(dni)) {
      showToast("⚠️ Revisa el DNI: 8 dígitos, o déjalo vacío");
      const dniEl = $("chDNI");
      if (dniEl) dniEl.focus();
      return;
    }
    if (cart.length === 0) {
      showToast("⚠️ El carrito está vacío");
      return;
    }

    // Segunda defensa (la primera es al cargar la página): si un producto
    // pasó a "Próximamente" o cambió de precio MIENTRAS la pestaña seguía
    // abierta (sin recarga de por medio), no debe poder confirmarse el
    // pedido con ese ítem. Misma fuente de verdad que al cargar el carrito.
    const sanitized = sanitizeCartAvailability(cart);
    if (sanitized.removed > 0) {
      cart = sanitized.items;
      saveCart();
      updateCartUI();
      showToast(
        sanitized.removed === 1
          ? "⚠️ Un producto de tu pedido ya no está disponible y fue retirado. Revisa tu carrito."
          : `⚠️ ${sanitized.removed} productos de tu pedido ya no están disponibles y fueron retirados. Revisa tu carrito.`,
      );
      return;
    }

    /* Forma de envío: obligatoria para confirmar (logística). Se valida
       contra el catálogo cerrado SHIP_METHODS — un valor desconocido del
       DOM cuenta como "sin elegir". Corta ANTES de abrir WhatsApp y
       ANTES de iniciar cualquier pago. */
    const shipMethod = getSelectedShipMethod();
    if (!shipMethod) {
      setShipMethodInvalid(true);
      showToast("⚠️ Selecciona la forma de envío");
      const firstShip = document.querySelector('input[name="chEnvio"]');
      if (firstShip) firstShip.focus();
      return;
    }
    setShipMethodInvalid(false);

    const mensaje = buildOrderMessage();
    // No se registra "purchase": abrir WhatsApp no confirma que el cliente
    // haya enviado el mensaje. Se registra solo la intención (pedido armado
    // y listo para enviar), sin guardar datos personales del cliente.
    const guardarPedido = () => {
      track("whatsapp_order_ready", {
        currency: "PEN",
        value: getCartTotal(),
        items: cart.map((it) => ({ item_id: it.productId, item_name: it.name, price: it.price, quantity: it.qty })),
      });
    };

    // Método Tarjeta: abre SOLO Mercado Pago (una ventana). Si no hay link
    // real configurado, no se abre nada: se informa al cliente y se corta.
    if (selectedPayMethod === "card") {
      if (!MERCADOPAGO_LINK) {
        showToast("⚠️ Método de pago no disponible");
        return;
      }
      const link = MERCADOPAGO_LINK + (MERCADOPAGO_LINK.includes("?") ? "&" : "?") + "description=" + encodeURIComponent("Pedido FRAGRANCE OBSESSION");
      guardarPedido();
      showToast("🔒 Redirigiendo a pasarela segura...");
      const winMp = window.open(link, "_blank");
      if (!winMp) location.href = link; // popup bloqueado → navegación directa
      else setTimeout(() => { if (currentPage === "checkout") location.href = "gracias.html"; }, 1600);
      return;
    }

    // Método WhatsApp: abre SOLO WhatsApp (una ventana), nunca dos.
    guardarPedido();
    notifyOrderSent();
    showToast("📲 Redirigiendo a WhatsApp...");
    const urlWa = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(mensaje)}`;
    const winWa = window.open(urlWa, "_blank");
    if (!winWa) location.href = urlWa; // popup bloqueado → navegación directa
    else setTimeout(() => { if (currentPage === "checkout") location.href = "gracias.html"; }, 1600);
  }
  window.confirmarCompra = confirmarCompra;
  // Retrocompatibilidad
  window.confirmarWhatsApp = confirmarCompra;

  // Selector visual del método de pago (Yape/Plin por WhatsApp vs Tarjeta)
  function setupPayMethods() {
    const grid = $("payMethods");
    if (!grid) return;

    // Sin link real de Mercado Pago configurado, la opción por tarjeta no
    // solo se deshabilita: se OCULTA por completo (junto con los logos
    // Visa/Mastercard/Amex y el mpNote) para no anunciar un medio de pago
    // que hoy no está activo. Yape/Plin queda como único método visible.
    // Si en el futuro MERCADOPAGO_LINK tiene valor, vuelve a mostrarse.
    const cardBtn = grid.querySelector('[data-pay="card"]');
    const mpNote = $("mpNote");
    const mpAvailable = !!MERCADOPAGO_LINK;
    if (cardBtn) {
      cardBtn.hidden = !mpAvailable;
      // ".pay-method { display:flex }" en styles.css tiene la misma
      // especificidad que la regla UA "[hidden]{display:none}" y gana por
      // orden de cascada, así que el atributo `hidden` por sí solo NO
      // oculta visualmente el botón: hay que forzar el display inline.
      cardBtn.style.display = mpAvailable ? "" : "none";
      cardBtn.setAttribute("aria-disabled", String(!mpAvailable));
      if (!mpAvailable && selectedPayMethod === "card") {
        selectedPayMethod = "whatsapp";
        cardBtn.setAttribute("aria-checked", "false");
        const waBtn = grid.querySelector('[data-pay="whatsapp"]');
        if (waBtn) {
          waBtn.classList.add("active");
          waBtn.setAttribute("aria-checked", "true");
        }
        const confirmBtn = $("payConfirmBtn");
        if (confirmBtn) {
          confirmBtn.innerHTML = `<i class="fab fa-whatsapp" aria-hidden="true"></i><span>Confirmar Pedido</span>`;
        }
      }
    }
    if (mpNote && !mpAvailable) mpNote.style.display = "none";

    grid.addEventListener("click", function (e) {
      const btn = e.target.closest(".pay-method");
      if (!btn) return;
      if (btn.hidden || btn.getAttribute("aria-disabled") === "true") return;
      selectedPayMethod = btn.dataset.pay;
      grid.querySelectorAll(".pay-method").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-checked", String(active));
      });
      const confirmBtn = $("payConfirmBtn");
      if (confirmBtn) {
        confirmBtn.innerHTML = selectedPayMethod === "card"
          ? `<i class="fa-solid fa-credit-card" aria-hidden="true"></i><span>Pagar con Tarjeta</span>`
          : `<i class="fab fa-whatsapp" aria-hidden="true"></i><span>Confirmar Pedido</span>`;
      }
      const mpNote = $("mpNote");
      if (mpNote) mpNote.style.display = selectedPayMethod === "card" ? "flex" : "none";
    });
  }
  setupPayMethods();

  // No hay backend de pedidos ni panel admin productivo: no se persisten
  // datos personales del cliente (nombre, teléfono, DNI, dirección...) en
  // localStorage. El mensaje de WhatsApp se arma en memoria y solo el
  // carrito (productos/cantidades) se guarda localmente.

  // Notificación del navegador cuando el pedido queda listo para enviar por
  // WhatsApp. Abrir wa.me NO significa que el cliente haya enviado el
  // mensaje, así que el texto no afirma un envío ni una compra confirmada.
  function notifyOrderSent() {
    if (!("Notification" in window)) return;
    const show = () => {
      try {
        new Notification("FRAGRANCE OBSESSION", {
          body: "Tu pedido está listo. Envía el mensaje en WhatsApp para confirmarlo.",
          icon: "logo.webp",
          badge: "logo.webp",
        });
      } catch (e) { /* algunos navegadores requieren SW para notificar */ }
    };
    if (Notification.permission === "granted") {
      show();
    } else if (Notification.permission === "default") {
      Notification.requestPermission().then((p) => { if (p === "granted") show(); });
    }
  }

  /* ══════════════════════════════════════════════════════════════
     SCROLL REVEAL
  ══════════════════════════════════════════════════════════════ */
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: "0px 0px -30px 0px" },
  );

  function observeRevealElements() {
    document.querySelectorAll(".reveal-item:not(.visible)").forEach((el) => {
      revealObserver.observe(el);
    });
    hydrateLoadedImages();
    hydrateLoadedImagesDelayed();
  }
  // Red de seguridad para skeletons: marca como cargadas las imágenes que ya
  // estaban completas en caché antes de adjuntar el handler onload inline.
  function hydrateLoadedImages() {
    document.querySelectorAll(".img-wrapper img:not(.img-loaded), .promo-img:not(.img-loaded), .pill-bg img:not(.img-loaded)").forEach((img) => {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add("img-loaded");
        const wrap = img.closest(".img-wrapper");
        if (wrap) wrap.classList.add("skeleton-done");
      }
    });
  }
  // Segunda pasada: imágenes que se completaron entre el primer check y ahora.
  // Resuelve el race condition con loading="lazy" + caché del navegador.
  function hydrateLoadedImagesDelayed() {
    requestAnimationFrame(() => {
      document.querySelectorAll(".img-wrapper img:not(.img-loaded), .promo-img:not(.img-loaded), .pill-bg img:not(.img-loaded)").forEach((img) => {
        if (img.complete && img.naturalWidth > 0) {
          img.classList.add("img-loaded");
          const wrap = img.closest(".img-wrapper");
          if (wrap) wrap.classList.add("skeleton-done");
        }
      });
    });
  }

  /* ── Fix definitivo scroll de rueda en modales (ciclo 2026) ──
     Intercepta wheel en fase capture: la rueda sobre el modal NUNCA
     llega al fondo. Hace el scroll manual sobre el contenedor interno
     scrolleable (.modal-body / .pack-product-grid / .info-modal__content)
     o sobre el propio .modal (desktop) cuando desborda. */
  document.addEventListener(
    "wheel",
    function (e) {
      if (!document.body.classList.contains("modal-open")) return;
      const modal = e.target.closest ? e.target.closest(".modal") : null;
      if (!modal) return;
      if (e.cancelable) e.preventDefault();
      const under = e.target.closest ? e.target.closest(".modal-body, .pack-product-grid, .info-modal__content") : null;
      let scroller = null;
      if (under && under.scrollHeight > under.clientHeight + 1) scroller = under;
      else if (modal.scrollHeight > modal.clientHeight + 1) scroller = modal;
      if (!scroller) return;
      const step = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * scroller.clientHeight : e.deltaY;
      scroller.scrollTop += step;
    },
    { passive: false, capture: true }
  );

  /* ══════════════════════════════════════════════════════════════
     GLOBAL EXPOSE (for HTML onclick attributes)
  ══════════════════════════════════════════════════════════════ */
  window.closeCart = closeCart;
  window.closeModal = closeModal;
  window.closeInfoModal = closeInfoModal;
  window.goToCheckout = goToCheckout;
  window.openModal = openModal;
  // Hook de pruebas (QA/E2E): no altera la lógica de la app.
  window.__FO_TEST = {
    addToCart: addToCart,
    clearCart: function () { cart = []; saveCart(); updateCartUI(); },
    setCart: function (items) { cart = items || []; saveCart(); updateCartUI(); },
    sanitizeCartAvailability: sanitizeCartAvailability,
    getCartPromoUXState: getCartPromoUXState,
    isDiscountEligibleSize: isDiscountEligibleSize,
    getUpsellCandidates: getUpsellCandidates,
    buildOrderMessage: buildOrderMessage,
    productPromoInfo: productPromoInfo,
    getComboDiscountInfo: getComboDiscountInfo,
    /* Combo: estado POR PERFUME (id -> talla). No existe tamaño global:
       no hay getter "getComboSize" al que redirigir estas tallas. */
    getComboSelections: getComboSelections,
    comboSetProductSize: comboSetProductSize,
    resetCombo: function () { comboSelections = new Map(); comboSearchQuery = ""; renderComboList(); renderComboSummary(); },
    isUnavailable: isUnavailable,
  };

  /* ══════════════════════════════════════════════════════════════
     EVENT LISTENERS — UI
  ══════════════════════════════════════════════════════════════ */
  const btnCart = $("btnCart");
  if (btnCart) btnCart.addEventListener("click", openCart);

  const cartOverlay = $("cartOverlay");
  if (cartOverlay) cartOverlay.addEventListener("click", closeCart);

  const cartClose = document.querySelector(".cart-close");
  if (cartClose) cartClose.addEventListener("click", closeCart);

  /* ══════════════════════════════════════════════════════════════
     MENÚ MÓVIL — drawer lateral (antes: dropdown simple sin backdrop,
     sin focus trap, sin scroll lock). Mismo patrón que openCart/openModal:
     modal-open + overflow:hidden + focusModal/restoreFocus/trapTabFocus.
  ══════════════════════════════════════════════════════════════ */
  const hamburger = $("hamburger");
  const navEl = $("nav");
  const navMount = $("navMount");
  const navBackdrop = $("navBackdrop");
  const navClose = $("navClose");

  // `backdrop-filter` vuelve al header un containing block para descendientes
  // fixed en algunos navegadores móviles. El drawer debe vivir junto al
  // backdrop, directamente bajo body, mientras se usa como overlay.
  const navMediaQuery = window.matchMedia("(max-width: 900px)");
  function placeNavForViewport() {
    if (!navEl || !navMount) return;
    if (navMediaQuery.matches) {
      if (navEl.parentElement !== document.body) document.body.appendChild(navEl);
      return;
    }
    closeNav();
    if (navEl.parentElement === document.body) navMount.after(navEl);
  }
  placeNavForViewport();
  if (navMediaQuery.addEventListener) navMediaQuery.addEventListener("change", placeNavForViewport);
  else navMediaQuery.addListener(placeNavForViewport);

  function openNav() {
    if (!navEl) return;
    navEl.classList.add("mounted");
    if (navBackdrop) navBackdrop.classList.add("active");
    if (hamburger) hamburger.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    document.body.classList.add("no-scroll");
    document.body.classList.add("modal-open");
    document.documentElement.classList.add("modal-open");
    if (window.__modalScrollY === undefined) window.__modalScrollY = window.scrollY;
    requestAnimationFrame(() => {
      if (hamburger && hamburger.getAttribute("aria-expanded") !== "true") return;
      navEl.classList.add("open");
      focusModal(navEl, hamburger);
    });
  }
  function closeNav({ restoreFocus: shouldRestoreFocus = true, restoreScroll = true } = {}) {
    if (!navEl) return;
    // No usar solo .open como guardia: navigateTo() era capaz de retirar esa
    // clase mientras el backdrop y el scroll lock seguían activos.
    const wasOpen = navEl.classList.contains("open")
      || (navBackdrop && navBackdrop.classList.contains("active"))
      || (hamburger && hamburger.getAttribute("aria-expanded") === "true");
    if (!wasOpen) return;
    navEl.classList.remove("open");
    if (navBackdrop) navBackdrop.classList.remove("active");
    if (hamburger) hamburger.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    syncBodyScrollLock();
    document.body.classList.remove("modal-open");
    document.documentElement.classList.remove("modal-open");
    if (restoreScroll && window.__modalScrollY !== undefined) {
      window.scrollTo(0, window.__modalScrollY);
    }
    window.__modalScrollY = undefined;
    if (shouldRestoreFocus) restoreFocus();
    window.setTimeout(() => {
      if (!navEl.classList.contains("open")) navEl.classList.remove("mounted");
    }, 350);
  }
  if (hamburger) {
    hamburger.addEventListener("click", () => {
      if (hamburger.getAttribute("aria-expanded") === "true") closeNav(); else openNav();
    });
  }
  if (navClose) navClose.addEventListener("click", closeNav);
  if (navBackdrop) navBackdrop.addEventListener("click", closeNav);
  if (navEl) {
    navEl.addEventListener("keydown", (e) => trapTabFocus(navEl, e));
    // El catálogo se abre una sola vez y conserva el historial del navegador.
    // Los demás enlaces mantienen su navegación existente y cierran el drawer.
    navEl.querySelectorAll(".nav-links a").forEach((a) => a.addEventListener("click", (event) => {
      if (a.dataset.page === "catalogo" || a.dataset.page === "completos") {
        // Un solo render: hashchange no debe borrar una búsqueda recién escrita.
        event.preventDefault();
        if (location.hash !== a.hash) history.pushState(null, "", a.hash);
        navigateTo("catalogo", { category: a.dataset.page === "completos" ? "completos" : null });
      } else closeNav();
    }));
  }
  window.closeNav = closeNav;

  const commentsNavLink = $("commentsNavLink");
  if (commentsNavLink) {
    commentsNavLink.addEventListener("click", function (e) {
      e.preventDefault();
      if (location.hash !== "#opiniones") history.pushState(null, "", "#opiniones");
      navigateToOpinions();
    });
  }

  window.addEventListener("scroll", () => {
    const header = $("header");
    if (header) header.classList.toggle("scrolled", window.scrollY > 50);
    const btt = $("backToTop");
    if (btt) btt.classList.toggle("visible", window.scrollY > 500);
  }, { passive: true });

  /* ══════════════════════════════════════════════════════════════
     BOTÓN "VOLVER ARRIBA"
  ══════════════════════════════════════════════════════════════ */
  function setupBackToTop() {
    const btt = $("backToTop");
    if (!btt) return;
    btt.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    // estado inicial correcto (p. ej. si se recarga con scroll)
    btt.classList.toggle("visible", window.scrollY > 500);
  }

  /* ══════════════════════════════════════════════════════════════
     TOGGLE DE TEMA (claro / oscuro) — persistente en localStorage
  ══════════════════════════════════════════════════════════════ */
  function updateThemeColor() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#1A120B" : "#FBF7F0");
  }
  function setupThemeToggle() {
    const btn = $("themeToggle");
    const lightOpt = $("navThemeLight");
    const darkOpt = $("navThemeDark");
    if (!btn && !lightOpt && !darkOpt) return;
    let usedOnce = false;

    // El tema es una sola fuente de verdad (document.documentElement
    // data-theme); el icono de desktop y el segmented control del drawer
    // móvil son dos vistas del mismo estado, no dos controles separados.
    function syncUI() {
      const dark = document.documentElement.getAttribute("data-theme") === "dark";
      if (btn) {
        btn.setAttribute("aria-pressed", String(dark));
        btn.setAttribute("data-tooltip", dark ? "Modo claro" : "Modo oscuro");
      }
      if (lightOpt) lightOpt.setAttribute("aria-checked", String(!dark));
      if (darkOpt) darkOpt.setAttribute("aria-checked", String(dark));
      updateThemeColor();
    }
    function setTheme(next) {
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("fo_theme", next); } catch (e) { /* storage no disponible */ }
      if (btn) {
        btn.classList.remove("rotating");
        void btn.offsetWidth;
        btn.classList.add("rotating");
        if (!usedOnce) {
          usedOnce = true;
          btn.classList.add("pulse");
          setTimeout(() => btn.classList.remove("pulse"), 650);
        }
      }
      syncUI();
    }
    syncUI();

    if (btn) {
      btn.addEventListener("click", () => {
        const dark = document.documentElement.getAttribute("data-theme") === "dark";
        setTheme(dark ? "light" : "dark");
      });
    }
    if (lightOpt) lightOpt.addEventListener("click", () => setTheme("light"));
    if (darkOpt) darkOpt.addEventListener("click", () => setTheme("dark"));
  }

  /* ══════════════════════════════════════════════════════════════
     PARALLAX SUTIL DEL HERO (solo desktop, respeta reduced-motion)
  ══════════════════════════════════════════════════════════════ */
  function setupHeroParallax() {
    const video = document.querySelector(".hero-video");
    if (!video) return;
    const desktop = window.matchMedia("(min-width: 768px)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let ticking = false;
    function update() {
      ticking = false;
      if (!desktop.matches || reduce.matches) {
        video.style.removeProperty("--hero-parallax");
        return;
      }
      const y = Math.min(window.scrollY * 0.1, 45); // cap 45px (gap-free con scale)
      video.style.setProperty("--hero-parallax", -y + "px");
    }
    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true },
    );
    update();
  }

  /* ══════════════════════════════════════════════════════════════
     RUTEO POR HASH (deep-links: #catalogo, #promos)
  ══════════════════════════════════════════════════════════════ */
  function applyHashRoute() {
    const hash = (window.location.hash || "").replace("#", "");
    if (hash === "completos") navigateTo("catalogo", { category: "completos" });
    else if (hash === "opiniones") navigateToOpinions();
    else if (VALID_PAGES.has(hash)) navigateTo(hash);
  }

  /* ══════════════════════════════════════════════════════════════
     VALIDACIÓN EN TIEMPO REAL — CHECKOUT
     (capa visual aditiva; NO altera confirmarWhatsApp)
  ══════════════════════════════════════════════════════════════ */
  function setupCheckoutValidation() {
    const rules = {
      chNombre: (v) => v.trim().length >= 3,
      chApellido: (v) => v.trim().length >= 3,
      chTelefono: (v) => /^9\d{8}$/.test(v.trim()),
      chDNI: (v) => !v.trim() || /^\d{8}$/.test(v.trim()),
      chDepartamento: (v) => v.trim().length >= 3,
      chProvincia: (v) => v.trim().length >= 3,
      chDireccion: (v) => v.trim().length >= 3,
      chDistrito: (v) => v.trim().length >= 3,
    };
    const ids = Object.keys(rules);
    const fields = ids.map((id) => $(id)).filter(Boolean);
    if (fields.length === 0) return;
    const confirmBtn = document.querySelector(".btn-whatsapp");

    function validateField(input, showState) {
      const valid = rules[input.id](input.value);
      const group = input.closest(".form-group");
      if (group && showState) {
        group.classList.toggle("field-valid", valid);
        group.classList.toggle("field-invalid", !valid);
      }
      return valid;
    }
    function othersValid() {
      return ids.every((id) => {
        const el = $(id);
        return el && rules[id](el.value);
      });
    }
    function allValid() {
      // + Forma de envío: obligatoria, pero su estado se pinta sobre el
      // propio fieldset (no es un input con .form-group).
      return othersValid() && !!getSelectedShipMethod();
    }
    function refreshButton() {
      if (!confirmBtn) return;
      const ok = allValid();
      confirmBtn.classList.toggle("is-disabled", !ok);
      confirmBtn.setAttribute("aria-disabled", String(!ok));
      /* El botón es inerte mientras esté inválido (pointer-events:none),
         así que el grupo de envío muestra su aviso en cuanto el resto del
         formulario queda listo: sin eso el usuario no sabría qué falta. */
      setShipMethodInvalid(!getSelectedShipMethod() && othersValid());
    }

    fields.forEach((input) => {
      // Asegura contenedor de ícono de estado
      const group = input.closest(".form-group");
      if (group && !group.querySelector(".field-status")) {
        const span = document.createElement("span");
        span.className = "field-status";
        span.setAttribute("aria-hidden", "true");
        group.appendChild(span);
      }
      input.addEventListener("input", () => {
        // mientras escribe: solo marca verde si ya es válido (evita rojo prematuro)
        const valid = rules[input.id](input.value);
        const g = input.closest(".form-group");
        if (g) {
          if (valid) {
            g.classList.add("field-valid");
            g.classList.remove("field-invalid");
          } else {
            g.classList.remove("field-valid");
          }
        }
        refreshButton();
      });
      input.addEventListener("blur", () => {
        if (input.value.trim() !== "") validateField(input, true);
        refreshButton();
      });
    });
    /* Forma de envío: mismo ciclo de validación que los inputs. */
    Array.prototype.forEach.call(document.querySelectorAll('input[name="chEnvio"]'), (radio) => {
      radio.addEventListener("change", () => {
        setShipMethodInvalid(false);
        refreshButton();
      });
    });
    refreshButton();
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal();
      closeCart();
      closeFiltersPanel();
      closeNav();
    }
  });

  /* ══════════════════════════════════════════════════════════════
     EFECTOS 3D / MICROINTERACCIONES
  ══════════════════════════════════════════════════════════════ */
  /* Recomendador inteligente: clasifica por las notas reales del perfume */
  const NOTE_KEYWORDS = {
    fresco: ["limón", "limon", "bergamota", "menta", "acuátic", "acuatic", "marin", "pomelo", "mandarina", "cítric", "citric", "neroli", "verde", "hoja"],
    dulce: ["vainilla", "caramelo", "miel", "pralin", "chocolate", "toffee", "coco", "dátil", "datil", "azúcar", "frutas", "fruto", "cereza", "mango"],
    amaderado: ["cedro", "sándalo", "sandalo", "oud", "pachulí", "pachuli", "cuero", "canela", "pimienta", "tabaco", "ámbar", "ambar", "incienso", "vetiver", "haba tonka"],
    floral: ["rosa", "jazmín", "jazmin", "lavanda", "iris", "violeta", "azahar", "flor", "tuberosa", "ylang"],
  };
  function classifyFamilies(p) {
    const notes = ((p.notes || "") + " " + (p.description || "")).toLowerCase();
    const fams = new Set();
    for (const fam in NOTE_KEYWORDS) {
      if (NOTE_KEYWORDS[fam].some((k) => notes.includes(k))) fams.add(fam);
    }
    return fams;
  }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  /* Cuestionario interactivo de 4 pasos */
  const QUIZ_STEPS = [
    { key: "genero", q: "¿Para quién es?", opts: [{ v: "masculino", l: "Hombre" }, { v: "femenino", l: "Mujer" }, { v: "unisex", l: "Unisex" }] },
    { key: "ocasion", q: "¿Para qué ocasión?", opts: [{ v: "diario", l: "Uso diario" }, { v: "trabajo", l: "Trabajo / Oficina" }, { v: "noche", l: "Noche / Fiestas" }, { v: "cita", l: "Citas románticas" }] },
    { key: "tipo", q: "¿Qué tipo de fragancia prefieres?", opts: [{ v: "fresco", l: "Fresca / Cítrica" }, { v: "dulce", l: "Dulce / Golosa" }, { v: "amaderado", l: "Amaderada / Especiada" }, { v: "floral", l: "Floral" }] },
    { key: "intensidad", q: "¿Qué intensidad buscas?", opts: [{ v: "ligera", l: "Ligera / Discreta" }, { v: "moderada", l: "Moderada / Versátil" }, { v: "intensa", l: "Intensa / Duradera" }] },
  ];
  const OCA_FAM = { diario: ["fresco", "floral"], trabajo: ["fresco", "amaderado"], noche: ["amaderado", "dulce"], cita: ["dulce", "floral", "amaderado"] };
  const INT_FAM = { ligera: ["fresco", "floral"], moderada: ["fresco", "floral", "dulce", "amaderado"], intensa: ["amaderado", "dulce"] };
  let quizIndex = 0;
  const quizAnswers = {};

  function renderQuizProgress() {
    const p = $("quizProgress");
    if (!p) return;
    const done = quizAnswers.__done;
    p.innerHTML = QUIZ_STEPS.map((_, i) =>
      `<span class="quiz-dot${(done || i <= quizIndex) ? " filled" : ""}${(!done && i === quizIndex) ? " current" : ""}"></span>`,
    ).join("");
  }
  function renderQuizStep() {
    const stepEl = $("quizStep");
    const grid = $("recoGrid");
    const restart = $("quizRestart");
    if (!stepEl) return;
    quizAnswers.__done = false;
    if (grid) grid.innerHTML = "";
    if (restart) restart.style.display = "none";
    renderQuizProgress();
    const step = QUIZ_STEPS[quizIndex];
    stepEl.classList.remove("quiz-in"); void stepEl.offsetWidth; stepEl.classList.add("quiz-in");
    stepEl.innerHTML =
      `<h3 class="quiz-q">${esc(step.q)}</h3>` +
      `<div class="quiz-opts">` +
      step.opts.map((o) => `<button class="quiz-opt" data-v="${esc(o.v)}" type="button">${esc(o.l)}</button>`).join("") +
      `</div>`;
  }
  function answerQuiz(v) {
    const step = QUIZ_STEPS[quizIndex];
    quizAnswers[step.key] = v;
    const btn = $("quizStep").querySelector('.quiz-opt[data-v="' + v + '"]');
    if (btn) btn.classList.add("selected");
    setTimeout(() => {
      if (quizIndex < QUIZ_STEPS.length - 1) { quizIndex++; renderQuizStep(); }
      else showQuizResults();
    }, 340);
  }
  function scoreProduct(p, a) {
    const fams = classifyFamilies(p);
    let s = 0;
    if (a.tipo && fams.has(a.tipo)) s += 2;
    if (a.ocasion && (OCA_FAM[a.ocasion] || []).some((f) => fams.has(f))) s += 1;
    if (a.intensidad && (INT_FAM[a.intensidad] || []).some((f) => fams.has(f))) s += 1;
    if (p.featured) s += 1;
    return s;
  }
  function showQuizResults() {
    quizAnswers.__done = true;
    renderQuizProgress();
    const stepEl = $("quizStep");
    const grid = $("recoGrid");
    const restart = $("quizRestart");
    const a = quizAnswers;
    const genderMap = { masculino: ["masculino", "unisex"], femenino: ["femenino", "unisex"], unisex: ["unisex"] };
    const allow = genderMap[a.genero] || ["masculino", "femenino", "unisex"];
    let pool = products.filter((p) => !p.tester && Object.keys(p.decantSizes || {}).length && allow.includes(p.gender));
    if (pool.length < 6) pool = products.filter((p) => !p.tester && Object.keys(p.decantSizes || {}).length);
    const ranked = shuffle(pool).map((p) => ({ p, s: scoreProduct(p, a) })).sort((x, y) => y.s - x.s);
    const items = ranked.slice(0, 6).map((r) => r.p);
    if (stepEl) stepEl.innerHTML = `<h3 class="quiz-q quiz-result-title">Tus fragancias ideales</h3>`;
    grid.classList.remove("reco-fade-in"); void grid.offsetWidth;
    grid.innerHTML = items.map((p, i) => {
      const dSizes = Object.values(p.decantSizes || {});
      const fSizes = Object.values(p.fullSizes || {});
      const hasDecants = dSizes.length > 0;
      const minD = hasDecants ? Math.min(...dSizes) : null;
      const minF = !hasDecants && fSizes.length ? Math.min(...fSizes) : null;
      const price = minD ? `Desde ${formatPrice(minD)}` : minF ? formatPrice(minF) : "Consultar";
      return `
        <div class="reco-card" data-product-id="${p.id}" role="button" tabindex="0" aria-label="Ver ${esc(p.name)}" style="animation-delay:${(i * 0.05).toFixed(2)}s">
          <div class="reco-img"><img src="${esc(p.cardImage)}" alt="${esc(p.name)}" loading="lazy" decoding="async" onerror="if(this.src!=='${PLACEHOLDER_IMG}'){this.src='${PLACEHOLDER_IMG}';}else{this.style.display='none';}" /></div>
          <div class="reco-info">
            <div class="reco-name">${esc(p.name)}</div>
            <div class="reco-brand">${esc(p.brand)}</div>
            <div class="reco-price">${price}</div>
          </div>
        </div>`;
    }).join("");
    grid.classList.add("reco-fade-in");
    if (restart) restart.style.display = "block";
  }
  function setupRecommender() {
    const stepEl = $("quizStep");
    if (!stepEl) return;
    stepEl.addEventListener("click", (e) => {
      const b = e.target.closest(".quiz-opt");
      if (b) answerQuiz(b.dataset.v);
    });
    const grid = $("recoGrid");
    const open = (el) => { const id = parseInt(el.dataset.productId, 10); if (id) openModal(id); };
    grid.addEventListener("click", (e) => { const c = e.target.closest(".reco-card"); if (c) open(c); });
    grid.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const c = e.target.closest(".reco-card"); if (c) { e.preventDefault(); open(c); }
    });
    const rb = $("quizRestartBtn");
    if (rb) rb.addEventListener("click", () => { quizIndex = 0; Object.keys(quizAnswers).forEach((k) => delete quizAnswers[k]); renderQuizStep(); });
    renderQuizStep();
  }

  /* ══════════════════════════════════════════════════════════════
     RESEÑAS — Senja (formulario + widget públicos, sin API/backend)
  ══════════════════════════════════════════════════════════════ */

  /* Si el widget de testimonios aprobados no logra pintar contenido
     (todavía no hay reseñas aprobadas, o Senja no llegó a cargar),
     mostramos el estado honesto en vez de dejar un hueco vacío. */
  function setupSenjaWidgetEmptyState() {
    const wrap = $("senjaWidget");
    const empty = $("reviewsEmptyState");
    if (!wrap || !empty) return;
    let fallbackReady = false;
    const syncState = () => {
      const root = wrap.shadowRoot || wrap;
      const rendered = !!root.querySelector(".sj-card");
      if (rendered) {
        wrap.style.display = "block";
        empty.hidden = true;
      } else if (fallbackReady) {
        wrap.style.display = "none";
        empty.hidden = false;
      }
      return rendered;
    };
    const platformSrc = (FO.SENJA && FO.SENJA.WIDGET_PLATFORM_SRC) || "";
    const script = platformSrc
      ? document.querySelector(`script[src="${platformSrc}"]`)
      : null;
    let observer = null;
    let observedRoot = null;
    const observeCards = () => {
      const root = wrap.shadowRoot || wrap;
      if (observer && observedRoot === root) return;
      if (observer) observer.disconnect();
      observer = new MutationObserver(syncState);
      observedRoot = root;
      observer.observe(root, { childList: true, subtree: true });
      syncState();
    };
    observeCards();
    const rootTimer = setInterval(observeCards, 100);
    if (script) script.addEventListener("error", () => { fallbackReady = true; syncState(); }, { once: true });
    setTimeout(() => { fallbackReady = true; syncState(); }, 3000);
    setTimeout(() => {
      clearInterval(rootTimer);
      observeCards();
      if (observer) observer.disconnect();
    }, 15000);
  }

  /* Modal "Dejar una Opinión": inyecta el iframe del formulario de Senja
     recién al abrir (no bloquea el first paint) y muestra un loading state
     mientras carga; si falla, cae a un link directo al formulario público. */
  let reviewIframeMounted = false;
  function mountReviewIframe() {
    if (reviewIframeMounted) return;
    reviewIframeMounted = true;
    const wrap = $("reviewModalFrameWrap");
    const loading = $("reviewModalLoading");
    const fallback = $("reviewModalFallback");
    const cfg = FO.SENJA || {};
    if (!wrap || !cfg.FORM_EMBED_SRC) { if (fallback) fallback.hidden = false; return; }
    const iframe = document.createElement("iframe");
    iframe.id = "senja-collector-iframe";
    iframe.src = cfg.FORM_EMBED_SRC;
    iframe.title = "Formulario de opinión";
    iframe.width = "100%";
    iframe.height = "700";
    iframe.setAttribute("scrolling", "auto");
    iframe.setAttribute("frameborder", "0");
    iframe.allow = "camera;microphone";
    let settled = false;
    const onReady = () => {
      if (settled) return;
      settled = true;
      if (loading) loading.hidden = true;
      try {
        if (typeof window.iFrameResize === "function") {
          window.iFrameResize({ log: false, checkOrigin: false }, "#senja-collector-iframe");
        }
      } catch (e) { /* noop: el formulario sigue siendo usable sin auto-resize */ }
    };
    const onFail = () => {
      if (settled) return;
      settled = true;
      if (loading) loading.hidden = true;
      if (fallback) fallback.hidden = false;
      iframe.remove();
    };
    iframe.addEventListener("load", onReady, { once: true });
    iframe.addEventListener("error", onFail, { once: true });
    setTimeout(() => { if (!settled) onFail(); }, 8000);
    wrap.insertBefore(iframe, fallback);
  }
  // Foco propio para este modal: no reutiliza lastFocusedEl/restoreFocus()
  // porque ese estado es compartido con el modal de producto/carrito, y los
  // cuatro "closeX()" genéricos corren en cada Escape sin comprobar si su
  // propio overlay estaba realmente abierto — pueden consumir/pisar el
  // resultado antes de que closeReviewModal() tenga oportunidad de usarlo.
  let reviewModalReturnFocusEl = null;
  let reviewModalOpenFocusTimer = null;
  function openReviewModal() {
    const overlay = $("reviewModalOverlay");
    if (!overlay) return;
    mountReviewIframe();
    overlay.classList.add("active");
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    document.documentElement.classList.add("modal-open");
    if (window.__modalScrollY === undefined) window.__modalScrollY = window.scrollY;
    reviewModalReturnFocusEl = $("leaveReviewBtn");
    const modalEl = $("reviewModal");
    if (reviewModalOpenFocusTimer) cancelAnimationFrame(reviewModalOpenFocusTimer);
    reviewModalOpenFocusTimer = requestAnimationFrame(() => {
      reviewModalOpenFocusTimer = null;
      try { if (overlay.classList.contains("active") && modalEl) modalEl.focus(); } catch (e) { /* noop */ }
    });
    track("open_review_form", {});
  }
  function closeReviewModal() {
    const overlay = $("reviewModalOverlay");
    if (!overlay) return;
    if (reviewModalOpenFocusTimer) { cancelAnimationFrame(reviewModalOpenFocusTimer); reviewModalOpenFocusTimer = null; }
    overlay.classList.remove("active");
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
    document.documentElement.classList.remove("modal-open");
    if (window.__modalScrollY !== undefined) {
      window.scrollTo(0, window.__modalScrollY);
      window.__modalScrollY = undefined;
    }
    const returnTo = reviewModalReturnFocusEl;
    reviewModalReturnFocusEl = null;
    if (returnTo && typeof returnTo.focus === "function") {
      try { returnTo.focus(); } catch (e) { /* noop */ }
    }
  }
  function setupReviewModal() {
    const btn = $("leaveReviewBtn");
    const overlay = $("reviewModalOverlay");
    const closeBtn = $("reviewModalClose");
    if (!btn || !overlay) return;
    const formUrl = FO.SENJA && FO.SENJA.FORM_URL;
    if (formUrl) btn.href = formUrl;
    btn.addEventListener("click", (e) => { e.preventDefault(); openReviewModal(); });
    if (closeBtn) closeBtn.addEventListener("click", () => closeReviewModal());
    overlay.addEventListener("click", (e) => { if (e.target === overlay) closeReviewModal(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && overlay.classList.contains("active")) closeReviewModal();
    });
    const modal = $("reviewModal");
    if (modal) modal.addEventListener("keydown", (e) => trapTabFocus(modal, e));
    setupSenjaWidgetEmptyState();
  }

  /* Deep-link de producto: ?producto=ID abre el modal */
  function applyProductRoute(skipHistory) {
    const id = new URLSearchParams(location.search).get("producto");
    if (id) {
      const pid = parseInt(id, 10);
      if (getProductById(pid)) openModal(pid, skipHistory !== false);
    }
  }

  /* Recordatorio de carrito abandonado (una vez por sesión) */
  function showCartReminder() {
    const t = $("toast");
    if (!t || cart.length === 0) return;
    const count = getCartCount();
    t.className = "toast toast-info toast-cart";
    t.innerHTML =
      `<span class="toast-emoji" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 8.5h13l1.2 12a1.8 1.8 0 0 1-1.8 2H6.1a1.8 1.8 0 0 1-1.8-2l1.2-12z"/><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/></svg></span>` +
      `<span class="toast-msg">Tienes ${count} producto${count > 1 ? "s" : ""} en tu carrito. ¿Finalizar tu pedido?</span>` +
      `<button class="toast-action" type="button">Ir al carrito</button>`;
    void t.offsetWidth;
    t.classList.add("show");
    const btn = t.querySelector(".toast-action");
    if (btn) btn.addEventListener("click", () => { t.classList.remove("show"); openCart(); });
    clearTimeout(t._timeout);
    t._timeout = setTimeout(() => t.classList.remove("show"), 6500);
  }
  function maybeRemindCart() {
    try {
      if (cart.length > 0 && !sessionStorage.getItem("fo_cart_reminded")) {
        sessionStorage.setItem("fo_cart_reminded", "1");
        setTimeout(showCartReminder, 1600);
      }
    } catch (e) { /* sessionStorage no disponible */ }
  }

  /* En móvil no se descarga el video del hero: solo se muestra el poster */
  function setupHeroMobile() {
    const video = document.querySelector(".hero-video");
    if (!video) return;
    if (window.matchMedia("(max-width: 768px)").matches) {
      try {
        video.pause();
        video.removeAttribute("autoplay");
        // quita las fuentes para evitar la descarga del .mp4 en móvil
        video.querySelectorAll("source").forEach((s) => s.remove());
        video.removeAttribute("src");
        video.load();
      } catch (e) { /* noop */ }
    }
  }

  /* Botón flotante de WhatsApp (fade-in tras 1.5s) */
  /* Enlaces de redes desde config.js: elementos marcados con data-wa-link */
  function applyConfigLinks() {
    const wa = "https://wa.me/" + WHATSAPP_NUMBER;
    document.querySelectorAll("[data-wa-link]").forEach((a) => {
      if (a.hasAttribute("data-wa-text")) {
        a.href = wa + "?text=" + encodeURIComponent(a.dataset.waText);
      } else {
        a.href = wa;
      }
    });
  }

  /* Insignias de confianza (carrito y checkout) desde config.js */
  function renderTrustBadges() {
    const badges = Array.isArray(FO.TRUST_BADGES) ? FO.TRUST_BADGES : [];
    if (!badges.length) return;
    const html = badges
      .map((b) => `<span class="trust-badge"><i class="fa-solid ${b.icon || "fa-shield-halved"}" aria-hidden="true"></i>${b.label}</span>`)
      .join("");
    const checkout = $("trustBadgesCheckout");
    if (checkout) checkout.innerHTML = html;
    const cart = $("trustBadgesCart");
    if (cart) cart.innerHTML = html;
  }

  /* Contenido de los modales informativos del footer */
  const INFO_PAGES = {
    faq: {
      title: "Preguntas Frecuentes",
      html: `<h3>¿Cómo se extraen los decants?</h3>
        <p>Utilizamos <strong>extracción con jeringa</strong> desde el frasco original (no spray), lo que garantiza la pureza del perfume y evita la evaporación.</p>
        <h3>¿Cuánto dura un decant?</h3>
        <p>Depende del uso: un decant de 5 ml rinde aproximadamente 50-60 aplicaciones. Guarda tu vial en un lugar fresco y oscuro para conservarlo mejor.</p>
        <h3>¿Qué hago si mi perfume llega dañado?</h3>
        <p>Escríbenos por WhatsApp con fotos del paquete y lo reponemos sin costo. Queremos que tu experiencia sea impecable.</p>
        <h3>¿Puedo cambiar mi pedido después de confirmarlo?</h3>
        <p>Puedes modificarlo mientras no haya sido despachado (generalmente dentro de las primeras horas de confirmado).</p>`,
    },
    envios: {
      title: "Envíos y Despacho",
      html: `<h3>¿A dónde envían?</h3>
        <p>Realizamos <strong>envíos a todo el Perú</strong> con despacho en 1-2 días hábiles (Lima Metropolitana) y 2-4 días hábiles para provincia, según la cobertura del courier.</p>
        <h3>¿Cuánto cuesta el envío?</h3>
        <p>El costo se coordina por WhatsApp según tu distrito. <strong>Los pedidos desde S/ 199 tienen envío gratis.</strong></p>
        <h3>¿Cómo se empaquetan los pedidos?</h3>
        <p>Cada vial va sellado y protegido en empaque seguro, con tracking disponible para envíos a provincia.</p>`,
    },
    devoluciones: {
      title: "Devoluciones y Reembolsos",
      html: `<h3>Política de devolución</h3>
        <p>Si tu pedido llega dañado, incorrecto o con faltantes, contáctanos por WhatsApp dentro de las <strong>48 horas</strong> de recibido y lo resolveremos de inmediato: reemplazo o reembolso.</p>
        <h3>¿Puedo devolver un perfume abierto?</h3>
        <p>Por razones de higiene, los productos abiertos o usados no tienen cambio. Asegúrate de elegir bien: ¡para eso existen los decants de 2 ml!</p>
        <h3>¿Cuándo recibo mi reembolso?</h3>
        <p>Los reembolsos se procesan en un máximo de 7 días hábiles por el mismo medio de pago.</p>`,
    },
    terminos: {
      title: "Términos y Condiciones",
      html: `<h3>Uso del sitio</h3>
        <p>Al realizar un pedido confirmas que la información proporcionada es correcta y que aceptas la coordinación del pago y envío por WhatsApp.</p>
        <h3>Precios y disponibilidad</h3>
        <p>Los precios están en soles (S/) e incluyen IGV. Las promociones de descuento se aplican automáticamente en el carrito según las reglas publicadas.</p>
        <h3>Propiedad intelectual</h3>
        <p>Las marcas de perfumes mencionadas pertenecen a sus respectivos dueños. Vendemos decants (muestras) de fragancias originales.</p>`,
    },
    nosotros: {
      title: "Nosotros",
      html: `<p><strong>FRAGRANCE OBSESSION</strong> nació con una idea simple: que puedas disfrutar de las mejores fragancias del mundo sin tener que comprar un frasco completo.</p>
        <p>Seleccionamos cuidadosamente fragancias de diseñador y nicho, y las ofrecemos en decants premium con <strong>extracción con jeringa</strong> desde el frasco original.</p>
        <p>Somos una tienda peruana, con despacho en Lima Metropolitana y envíos a todo el país.</p>`,
    },
  };

  /* Abre un modal informativo del footer (faq, envios, devoluciones, terminos, nosotros) */
  function openInfoModal(key) {
    const page = INFO_PAGES[key] || INFO_PAGES.faq;
    const overlay = $("infoModalOverlay");
    if (!overlay) return;
    const title = $("infoModalTitle");
    const body = $("infoModalBody");
    if (title) title.textContent = page.title;
    if (body) body.innerHTML = page.html;
    overlay.classList.add("active");
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    document.documentElement.classList.add("modal-open");
    if (window.__modalScrollY === undefined) window.__modalScrollY = window.scrollY;
    const modal = $("infoModal");
    if (modal) { lastFocusedEl = document.activeElement; modal.focus(); }
  }
  function closeInfoModal() {
    const overlay = $("infoModalOverlay");
    if (!overlay) return;
    overlay.classList.remove("active");
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
    document.documentElement.classList.remove("modal-open");
    if (window.__modalScrollY !== undefined) {
      window.scrollTo(0, window.__modalScrollY);
      window.__modalScrollY = undefined;
    }
    restoreFocus();
  }

  /* Links del footer (modales informativos) */
  function setupFooterInfoLinks() {
    const wrap = $("footerInfoLinks");
    const links = FO.FOOTER_LINKS || {};
    if (!wrap) return;
    wrap.innerHTML = Object.keys(links)
      .map((label) => `<a role="button" tabindex="0" data-info-modal="${links[label]}">${label}</a>`)
      .join("");
    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-info-modal]");
      if (trigger) openInfoModal(trigger.dataset.infoModal);
    });
    const overlay = $("infoModalOverlay");
    if (overlay) {
      overlay.addEventListener("click", (e) => { if (e.target === overlay) closeInfoModal(); });
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && overlay.classList.contains("active")) closeInfoModal();
      });
    }
  }

  function setupWhatsAppFab() {
    const fab = $("waFab");
    if (!fab) return;
    setTimeout(() => fab.classList.add("visible"), 1500);
  }

  /* Avisos de conexión (online / offline) */
  function setupConnectivityToasts() {
    window.addEventListener("offline", () =>
      showToast("📡 Sin conexión. Los productos ya visitados siguen disponibles.", "info"));
    window.addEventListener("online", () =>
      showToast("✅ Conexión restablecida.", "success"));
  }

  // Ripple dorado desde el punto de clic
  function setupRipple() {
    const SEL = ".btn, .btn-add, .btn-add-large, .btn-checkout, .btn-whatsapp, .btn-empty-action, .btn-outline-dark";
    document.addEventListener("click", (e) => {
      const btn = e.target.closest(SEL);
      if (!btn) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const r = btn.getBoundingClientRect();
      const size = Math.max(r.width, r.height);
      const ink = document.createElement("span");
      ink.className = "ripple-ink";
      ink.style.width = ink.style.height = size + "px";
      ink.style.left = e.clientX - r.left - size / 2 + "px";
      ink.style.top = e.clientY - r.top - size / 2 + "px";
      btn.appendChild(ink);
      setTimeout(() => ink.remove(), 600);
    });
  }

  // Datos estructurados ItemList de los destacados (SEO)
  function injectItemList() {
    const featured = getFeaturedProducts();
    if (!featured.length) return;
    const data = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Fragancias Destacadas · FRAGRANCE OBSESSION",
      itemListElement: featured.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.name,
        item: { "@type": "Product", name: p.name, brand: p.brand, image: p.cardImage },
      })),
    };
    const s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  // Registro del Service Worker (PWA)
  function registerSW() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") return;
    window.addEventListener("load", () => {
      // Ruta y alcance relativos: funcionan tanto en subcarpeta (GitHub Pages)
      // como en localhost.
      navigator.serviceWorker.register("./sw.js", { scope: "./", updateViaCache: "none" }).catch((e) => { if (IS_DEV) console.warn("SW:", e); });
    });
  }

  /* ══════════════════════════════════════════════════════════════
     TIKTOK — reproducción inline con el embed oficial (player/v1).
     NOTA HISTÓRICA: una versión anterior con iframe/facade+embed.js se
     abandonó porque en producción (Safari/iPhone real) el cliente
     reportó que el video no reproducía y la página se sentía lenta — de
     ahí se pasó a una galería 100% estática (enlace directo, cero red a
     tiktok.com). El pedido actual es explícito: reproducir DENTRO de la
     sección, no abrir la app. Para no repetir el problema anterior:
       · el iframe NO se crea hasta que el usuario hace clic en play
         (poster local + botón decorativo hasta ese momento → cero
         requests a tiktok.com al cargar o hacer scroll);
       · solo el player oficial (tiktok.com/player/v1/<postId>), nunca el
         facade/embed.js completo;
       · controles nativos del player (controls=1), sin autoplay con
         sonido — el usuario decide cuándo reproducir.
     Si el video real no carga en producción, revisar primero si es el
     mismo problema de Safari/iPhone ya reportado antes de asumir que el
     postId es incorrecto. Videos en config.js → TIKTOK_VIDEOS.
  ══════════════════════════════════════════════════════════════ */
  const TIKTOK_ICON_PATH =
    "M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z";
  const TIKTOK_PLAYER_PARAMS = "music_info=0&description=0&rel=0&closed_caption=0";

  function tiktokPlayerSrc(postId) {
    return `https://www.tiktok.com/player/v1/${encodeURIComponent(postId)}?${TIKTOK_PLAYER_PARAMS}`;
  }

  function renderTikTokGallery() {
    const grid = document.getElementById("tiktokGrid");
    if (!grid || !FO.TIKTOK_VIDEOS) return;
    grid.innerHTML = FO.TIKTOK_VIDEOS.map((v, i) => `
      <div class="tiktok-card" id="tiktokCard${i}" data-post-id="${esc(v.postId || "")}" data-profile-url="${esc(v.url)}">
        ${v.postId ? `
        <button type="button" class="tiktok-card__poster" aria-label="Reproducir video: ${esc(v.title)}">
          <img class="tiktok-card__img" src="${esc(v.thumbnail)}" alt="" loading="lazy" decoding="async" />
          <span class="tiktok-card__scrim" aria-hidden="true"></span>
          <span class="tiktok-card__play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg></span>
          <span class="tiktok-card__meta">
            <strong class="tiktok-card__title">${esc(v.title)}</strong>
          </span>
        </button>` : `
        <div class="tiktok-card__unavailable">
          <i class="fab fa-tiktok" aria-hidden="true"></i>
          <strong class="tiktok-card__title">${esc(v.title)}</strong>
          <p>Video no disponible</p>
          <a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer" class="tiktok-card__cta">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="${TIKTOK_ICON_PATH}"/></svg>Ver perfil en TikTok
          </a>
        </div>`}
      </div>`).join("");
    grid.querySelectorAll(".tiktok-card__poster").forEach((btn) => {
      btn.addEventListener("click", function () {
        const card = btn.closest(".tiktok-card");
        const postId = card && card.dataset.postId;
        if (!postId) return;
        const iframe = document.createElement("iframe");
        iframe.src = tiktokPlayerSrc(postId);
        iframe.loading = "lazy";
        iframe.allow = "fullscreen; autoplay";
        iframe.allowFullscreen = true;
        iframe.title = btn.getAttribute("aria-label") || "Video de TikTok";
        iframe.className = "tiktok-card__iframe";
        iframe.setAttribute("frameborder", "0");
        btn.replaceWith(iframe);
      }, { once: true });
    });
  }

  /* ══════════════════════════════════════════════════════════════
     INIT
  ══════════════════════════════════════════════════════════════ */



  function init() {
    snapshotMeta();
    setupHeroMobile();
    renderFeatured();
    updateCartUI();
    if (removedFromCartCount > 0) {
      showToast(
        removedFromCartCount === 1
          ? "⚠️ Quitamos 1 producto de tu carrito: ya no está disponible."
          : `⚠️ Quitamos ${removedFromCartCount} productos de tu carrito: ya no están disponibles.`,
      );
    }
    setupBackToTop();
    setupCheckoutValidation();
    setupHeroParallax();
    setupThemeToggle();
    setupRipple();
    setupRecommender();
    setupReviewModal();
    renderTrustBadges();
    setupFooterInfoLinks();
    setupConnectivityToasts();
    applyConfigLinks();
    setupWhatsAppFab();
    maybeRemindCart();
    injectItemList();
    registerSW();
    navigateTo("home");
    applyHashRoute();
    window.addEventListener("hashchange", applyHashRoute);
    // Deep-link de producto al cargar + navegación con back/forward
    applyProductRoute(false);
    window.addEventListener("popstate", () => {
      const id = new URLSearchParams(location.search).get("producto");
      if (id && getProductById(parseInt(id, 10))) {
        openModal(parseInt(id, 10), true);
      } else if ($("modalOverlay").classList.contains("active")) {
        closeModal(true);
      }
    });
    // Dismiss loading screen
    var ls = document.getElementById("loadingScreen");
    if (ls) {
      setTimeout(function() { ls.classList.add("hidden"); }, 800);
      setTimeout(function() { ls.remove(); }, 1500);
    }

    // Trust cards reveal (they're static, not rendered dynamically)
    setTimeout(() => observeRevealElements(), 100);
    // Safety net: re-hydrate images after short delays to catch race conditions
    // with loading="lazy" + browser cache. Also fires on window load for slow connections.
    setTimeout(hydrateLoadedImages, 300);
    setTimeout(hydrateLoadedImages, 800);
    window.addEventListener("load", () => {
      hydrateLoadedImages();
      setTimeout(hydrateLoadedImages, 200);
    });
    renderTikTokGallery();
    setupFAQ();

    // Load More catálogo (delegado para contenido dinámico)
    document.addEventListener("click", e => {
      if (e.target.id === "loadMoreCatalog") {
        catalogPrevVisibleCount = catalogVisibleCount;
        catalogVisibleCount += 24;
        if (catalogVisibleCount > products.length) catalogVisibleCount = products.length;
        renderCatalog(true); // carga incremental
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════
     FAQ ACCORDION
  ══════════════════════════════════════════════════════════════ */
  function setupFAQ() {
    var faqList = $("faqList");
    if (!faqList) return;
    faqList.addEventListener("click", function(e) {
      var trigger = e.target.closest(".faq-trigger");
      if (!trigger) return;
      var item = trigger.closest(".faq-item");
      var isOpen = item.classList.contains("open");
      // Close all others
      faqList.querySelectorAll(".faq-item.open").forEach(function(el) {
        el.classList.remove("open");
        el.querySelector(".faq-trigger").setAttribute("aria-expanded", "false");
      });
      // Toggle current
      if (!isOpen) {
        item.classList.add("open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  }

  init();
})();
