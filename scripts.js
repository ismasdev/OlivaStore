const WHATSAPP_NUMBER = "543532678378";
const SHEET_SELLADOS_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF0S2ASXEt7f6WbDVftwSRW4y4u4sWbgOT5B630lXHMa93W2BjiVivGN71tH4t-dzKPZP2ly37UrAa/pub?gid=82875072&single=true&output=csv";
const SHEET_DECANTS_URL  = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF0S2ASXEt7f6WbDVftwSRW4y4u4sWbgOT5B630lXHMa93W2BjiVivGN71tH4t-dzKPZP2ly37UrAa/pub?gid=153844837&single=true&output=csv";

// Pestañas adicionales (CSV publicado)
const SHEET_VS_URL      = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF0S2ASXEt7f6WbDVftwSRW4y4u4sWbgOT5B630lXHMa93W2BjiVivGN71tH4t-dzKPZP2ly37UrAa/pub?gid=2138858415&single=true&output=csv";
const SHEET_CAPILAR_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF0S2ASXEt7f6WbDVftwSRW4y4u4sWbgOT5B630lXHMa93W2BjiVivGN71tH4t-dzKPZP2ly37UrAa/pub?gid=1308539680&single=true&output=csv";
const SHEET_PODS_URL    = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF0S2ASXEt7f6WbDVftwSRW4y4u4sWbgOT5B630lXHMa93W2BjiVivGN71tH4t-dzKPZP2ly37UrAa/pub?gid=1372753957&single=true&output=csv";
const SHEET_COMBOS_URL  = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQF0S2ASXEt7f6WbDVftwSRW4y4u4sWbgOT5B630lXHMa93W2BjiVivGN71tH4t-dzKPZP2ly37UrAa/pub?gid=1772595703&single=true&output=csv";

const PROMO_DECANT_4X3_CODES = ["PROMO4X3"];

let SELLADOS = [];
let DECANTS = [];
let VS_ITEMS = [];
let CAPILAR_ITEMS = [];
let PODS_ITEMS = [];
let COMBOS_ITEMS = [];

let cart = [];
let appliedPromoCode = "";
let selectedPaymentMethod = "efectivo";
let navOpen = false;
let toastTimer = null;
let lastActiveTab = "home";
let globalSearchQuery = "";

function parsePrice(val) {
    if (val === null || val === undefined) return 0;

    let str = String(val).trim();
    if (!str) return 0;

    str = str.replace(/[^0-9.,-]/g, "");

    if (str.includes(",")) {
        const parts = str.split(",");
        const intPart = parts[0].replace(/\./g, "");
        const decPart = (parts[1] || "").replace(/\./g, "");

        const intNum = intPart ? parseInt(intPart, 10) : 0;
        const decNum = decPart ? Number(`0.${decPart}`) : 0;

        return Math.round(intNum + decNum);
    }

    const cleanInt = str.replace(/\./g, "");
    const parsed = parseInt(cleanInt, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function formatARS(num) {
    return "$" + Number(num || 0).toLocaleString("es-AR");
}

function escapeAttr(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function renderThumbHTML(fotoUrl, altText, fallbackIcon) {
    const cleanUrl = (fotoUrl || "").trim();
    if (!cleanUrl) {
        return `
            <div class="w-14 h-14 rounded-xl bg-baseGray/90 border border-borderGray/80 flex items-center justify-center text-accentBlue/70 shrink-0">
                <i class="fa-solid ${fallbackIcon} text-base"></i>
            </div>
        `;
    }

    return `
        <div class="w-14 h-14 rounded-xl bg-white/95 border border-borderGray/80 overflow-hidden flex items-center justify-center p-1 shrink-0">
            <img src="${escapeAttr(cleanUrl)}"
                 alt="${escapeAttr(altText)}"
                 loading="lazy"
                 decoding="async"
                 referrerpolicy="no-referrer"
                 onerror="this.parentElement.className='w-14 h-14 rounded-xl bg-baseGray/90 border border-borderGray/80 flex items-center justify-center text-accentBlue/70 shrink-0'; this.parentElement.innerHTML='<i class=\\'fa-solid ${fallbackIcon} text-base\\'></i>';"
                 class="w-full h-full object-contain" />
        </div>
    `;
}

function parseCSV(text) {
    const rows = [];
    let row = [];
    let cell = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = text[i + 1];

        if (ch === '"' && inQuotes && next === '"') {
            cell += '"';
            i++;
        } else if (ch === '"') {
            inQuotes = !inQuotes;
        } else if (ch === "," && !inQuotes) {
            row.push(cell.trim());
            cell = "";
        } else if ((ch === "\n" || (ch === "\r" && next === "\n")) && !inQuotes) {
            if (ch === "\r") i++;
            row.push(cell.trim());
            rows.push(row);
            row = [];
            cell = "";
        } else {
            cell += ch;
        }
    }
    if (cell.length > 0 || row.length > 0) {
        row.push(cell.trim());
        rows.push(row);
    }
    return rows;
}

// Lee hojas simples desde fila 6 (índice 5):
// Col A (0): Marca / Tipo | Col B (1): Producto / Fragancia | Col C (2): ML / Unidades / Puffs | Col E (4): Precio | Col F (5): IMG URL | Col G (6): Descripción
function parseSimpleCatalogRows(csvText, defaultTag) {
    const rows = parseCSV(csvText);
    const list = [];
    for (let i = 5; i < rows.length; i++) {
        const r = rows[i];
        const marca = (r[0] || "").trim() || defaultTag;
        const producto = (r[1] || "").trim();
        const presentacion = (r[2] || "").trim();
        const precio = parsePrice(r[4]);
        const foto = (r[5] || "").trim();
        const descripcion = (r[6] || "").trim();

        if (producto && precio > 0) {
            const yaIncluido = presentacion && producto.toLowerCase().includes(presentacion.toLowerCase());
            const nombreCompleto = presentacion && !yaIncluido
                ? `${producto} (${presentacion})`
                : producto;

            list.push({
                idx: list.length,
                marca,
                modelo: nombreCompleto,
                precio,
                foto,
                descripcion,
                qty: 1
            });
        }
    }
    return list;
}

// Lee hoja de Combos desde fila 6 (índice 5):
// Col A (0): Marca / Título | Col B (1): Perfumes | Col C (2): Contenido | Col D (3): Precio 5ML | Col E (4): Precio 10ML | Col F (5): IMG URL | Col G (6): Descripción
function parseCombosRows(csvText) {
    const rows = parseCSV(csvText);
    const list = [];

    for (let i = 5; i < rows.length; i++) {
        const r = rows[i];
        const marca = (r[0] || "").trim() || "Combo";
        const perfumes = (r[1] || "").trim();
        const contenido = (r[2] || "").trim();
        const price5 = parsePrice(r[3]);
        const price10 = parsePrice(r[4]);
        const foto = (r[5] || "").trim();
        const descripcion = (r[6] || "").trim();

        if (perfumes && (price5 > 0 || price10 > 0)) {
            list.push({
                idx: list.length,
                marca,
                modelo: perfumes,
                contenido,
                price5,
                price10,
                foto,
                descripcion: descripcion || (contenido ? `Incluye ${contenido}: ${perfumes}` : perfumes),
                selectedSize: price5 > 0 ? "5ml" : "10ml",
                qty: 1
            });
        }
    }

    return list;
}

async function fetchCsvIfConfigured(url) {
    if (!url || !url.trim()) return null;
    const sep = url.includes("?") ? "&" : "?";
    const res = await fetch(`${url.trim()}${sep}t=${Date.now()}`);
    if (!res.ok) throw new Error("Error HTTP al consultar Google Sheets");
    return await res.text();
}

function setTextSafe(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

async function loadSheetsData() {
    const dot = document.getElementById("sheetStatusDot");
    const txt = document.getElementById("sheetStatusText");
    if (dot) dot.className = "w-2 h-2 rounded-full bg-amber-400 animate-pulse";
    if (txt) txt.textContent = "Sincronizando...";

    const hora = new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
    let hasError = false;

    try {
        const [csvSellados, csvDecants] = await Promise.all([
            fetchCsvIfConfigured(SHEET_SELLADOS_URL),
            fetchCsvIfConfigured(SHEET_DECANTS_URL)
        ]);

        const rowsS = parseCSV(csvSellados || "");
        const parsedSellados = [];
        for (let i = 5; i < rowsS.length; i++) {
            const r = rowsS[i];
            const marca = (r[0] || "").trim();
            const modelo = (r[1] || "").trim();
            const ml = (r[2] || "").trim();
            const precio = parsePrice(r[4]);
            const foto = (r[5] || "").trim();
            const descripcion = (r[6] || "").trim();
            if (marca && modelo && precio > 0) {
                const nombreCompleto = ml && !modelo.toLowerCase().includes("ml") ? `${modelo} (${ml})` : modelo;
                parsedSellados.push({
                    idx: parsedSellados.length,
                    marca,
                    modelo: nombreCompleto,
                    precio,
                    foto,
                    descripcion,
                    qty: 1
                });
            }
        }

        const rowsD = parseCSV(csvDecants || "");
        const parsedDecants = [];
        for (let i = 5; i < rowsD.length; i++) {
            const r = rowsD[i];
            const marca = (r[0] || "").trim();
            const modelo = (r[1] || "").trim();
            const p5 = parsePrice(r[5]);
            const p10 = parsePrice(r[6]);
            const foto = (r[7] || "").trim();
            const descripcion = (r[8] || "").trim();
            if (marca && modelo && (p5 > 0 || p10 > 0)) {
                parsedDecants.push({
                    idx: parsedDecants.length,
                    marca,
                    modelo,
                    price5: p5,
                    price10: p10,
                    foto,
                    descripcion,
                    selectedSize: p5 > 0 ? "5ml" : "10ml",
                    qty: 1
                });
            }
        }

        SELLADOS = parsedSellados;
        DECANTS = parsedDecants;

        setTextSafe("pillCountSellados", `(${SELLADOS.length})`);
        setTextSafe("pillCountDecants", `(${DECANTS.length})`);
        setTextSafe("statusSelladosInfo", `✓ Conectado (${hora} hs) — ${SELLADOS.length} perfumes cargados`);
        setTextSafe("statusDecantsInfo", `✓ Conectado (${hora} hs) — ${DECANTS.length} decants cargados`);
    } catch (err) {
        console.error(err);
        hasError = true;
        setTextSafe("statusSelladosInfo", "✕ No se pudo leer la hoja");
        setTextSafe("statusDecantsInfo", "✕ No se pudo leer la hoja");
    }

    // Cargar Combos (con 5ml / 10ml)
    if (SHEET_COMBOS_URL && SHEET_COMBOS_URL.trim()) {
        try {
            const csvCombos = await fetchCsvIfConfigured(SHEET_COMBOS_URL);
            COMBOS_ITEMS = parseCombosRows(csvCombos || "");
            setTextSafe("pillCountCombos", `(${COMBOS_ITEMS.length})`);
            setTextSafe("statusCombosInfo", `✓ Conectado (${hora} hs) — ${COMBOS_ITEMS.length} combos cargados`);
        } catch (e) {
            console.error(e);
            hasError = true;
            setTextSafe("statusCombosInfo", "✕ Error al leer la hoja");
        }
    }

    // Cargar pestañas simples (VS, Capilar, PODS)
    const extraSections = [
        { key: "vs", url: SHEET_VS_URL, label: "Victoria's Secret", pillEl: "pillCountVS", infoEl: "statusVSInfo", setter: v => { VS_ITEMS = v; } },
        { key: "capilar", url: SHEET_CAPILAR_URL, label: "Cuidado Capilar", pillEl: "pillCountCapilar", infoEl: "statusCapilarInfo", setter: v => { CAPILAR_ITEMS = v; } },
        { key: "pods", url: SHEET_PODS_URL, label: "PODS", pillEl: "pillCountPods", infoEl: "statusPodsInfo", setter: v => { PODS_ITEMS = v; } }
    ];

    for (const sec of extraSections) {
        if (!sec.url || !sec.url.trim()) {
            setTextSafe(sec.infoEl, "Pendiente: agregá el link CSV en scripts.js");
            continue;
        }
        try {
            const csv = await fetchCsvIfConfigured(sec.url);
            const items = parseSimpleCatalogRows(csv || "", sec.label);
            sec.setter(items);
            setTextSafe(sec.pillEl, `(${items.length})`);
            setTextSafe(sec.infoEl, `✓ Conectado (${hora} hs) — ${items.length} cargados`);
        } catch (e) {
            console.error(e);
            hasError = true;
            setTextSafe(sec.infoEl, "✕ Error al leer la hoja");
        }
    }

    if (hasError) {
        if (dot) dot.className = "w-2 h-2 rounded-full bg-rose-500";
        if (txt) txt.textContent = "Error parcial";
    } else {
        if (dot) dot.className = "w-2 h-2 rounded-full bg-emerald-400";
        if (txt) txt.textContent = "Sheet Activo";
    }

    renderSellados();
    renderDecants();
    renderCombos();
    renderSimpleSection("vs");
    renderSimpleSection("capilar");
    renderSimpleSection("pods");

    if (globalSearchQuery.trim()) {
        renderGlobalSearchResults(globalSearchQuery.toLowerCase().trim());
    }
}

function getSimpleArrayByKey(key) {
    if (key === "vs") return VS_ITEMS;
    if (key === "capilar") return CAPILAR_ITEMS;
    if (key === "pods") return PODS_ITEMS;
    if (key === "combos") return COMBOS_ITEMS;
    return [];
}

function quickFilter(inputId, term, renderFn) {
    const input = document.getElementById(inputId);
    if (input) input.value = term;
    if (typeof renderFn === "function") renderFn();
}

function handleHeroLogoMove(e) {
    const stage = document.getElementById("heroLogoStage");
    const tiltEl = document.getElementById("heroLogoTilt");
    if (!stage || !tiltEl) return;

    const rect = stage.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;

    const rotateY = x * 18;
    const rotateX = -y * 18;

    tiltEl.style.animation = "none";
    tiltEl.style.transform = `rotateX(${rotateX.toFixed(1)}deg) rotateY(${rotateY.toFixed(1)}deg) scale(1.04)`;
}

function handleHeroLogoLeave() {
    const tiltEl = document.getElementById("heroLogoTilt");
    if (!tiltEl) return;

    tiltEl.style.transform = "rotateX(0deg) rotateY(0deg) scale(1)";
    setTimeout(() => {
        if (tiltEl) {
            tiltEl.style.transform = "";
            tiltEl.style.animation = "";
        }
    }, 220);
}

function updateCategoryHeadbar(activeTab) {
    const pills = document.querySelectorAll("#categoryHeadbar .cat-pill");
    const activeCls = "cat-pill shrink-0 px-3 py-1.5 rounded-full text-[11px] font-display font-semibold uppercase tracking-wider transition-all border border-accentBlue bg-accentBlue text-baseGray shadow-sm shadow-accentBlue/20 inline-flex items-center gap-1";
    const inactiveCls = "cat-pill shrink-0 px-3 py-1.5 rounded-full text-[11px] font-display font-semibold uppercase tracking-wider transition-all border border-transparent text-slate-300 hover:text-white hover:bg-surfaceGray/80 inline-flex items-center gap-1";

    pills.forEach(btn => {
        const isCurrent = btn.getAttribute("data-tab") === activeTab;
        btn.className = isCurrent ? activeCls : inactiveCls;
    });
}

function switchTab(tab, keepScroll) {
    toggleNavDrawer(false);
    const views = ["viewHome", "viewSellados", "viewDecants", "viewVS", "viewCapilar", "viewPods", "viewCombos", "viewGlobalSearch"];
    views.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    });

    const targetMap = {
        home: "viewHome",
        sellados: "viewSellados",
        decants: "viewDecants",
        vs: "viewVS",
        capilar: "viewCapilar",
        pods: "viewPods",
        combos: "viewCombos"
    };

    const resolvedTab = targetMap[tab] ? tab : "home";
    lastActiveTab = resolvedTab;
    const targetId = targetMap[resolvedTab];
    const targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.classList.remove("hidden");

    updateCategoryHeadbar(resolvedTab);

    if (resolvedTab === "sellados") renderSellados();
    else if (resolvedTab === "decants") renderDecants();
    else if (resolvedTab === "combos") renderCombos();
    else if (resolvedTab === "vs" || resolvedTab === "capilar" || resolvedTab === "pods") renderSimpleSection(resolvedTab);

    if (!keepScroll) {
        window.scrollTo({ top: 0, behavior: "smooth" });
    }
}

/* ==========================================
   BUSCADOR GLOBAL EN HEADER
   ========================================== */
function handleGlobalSearch(rawValue) {
    globalSearchQuery = String(rawValue || "");

    const deskInput = document.getElementById("globalSearchDesktop");
    const mobInput = document.getElementById("globalSearchMobile");
    const clearDesk = document.getElementById("clearGlobalBtnDesktop");
    const clearMob = document.getElementById("clearGlobalBtnMobile");

    if (deskInput && deskInput.value !== globalSearchQuery) deskInput.value = globalSearchQuery;
    if (mobInput && mobInput.value !== globalSearchQuery) mobInput.value = globalSearchQuery;

    const hasText = globalSearchQuery.trim().length > 0;
    if (clearDesk) clearDesk.classList.toggle("hidden", !hasText);
    if (clearMob) clearMob.classList.toggle("hidden", !hasText);

    const q = globalSearchQuery.toLowerCase().trim();
    if (!q) {
        switchTab(lastActiveTab, true);
        return;
    }

    const views = ["viewHome", "viewSellados", "viewDecants", "viewVS", "viewCapilar", "viewPods", "viewCombos"];
    views.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add("hidden");
    });

    const searchView = document.getElementById("viewGlobalSearch");
    if (searchView) searchView.classList.remove("hidden");

    renderGlobalSearchResults(q);
}

function clearGlobalSearch() {
    globalSearchQuery = "";
    const deskInput = document.getElementById("globalSearchDesktop");
    const mobInput = document.getElementById("globalSearchMobile");
    const clearDesk = document.getElementById("clearGlobalBtnDesktop");
    const clearMob = document.getElementById("clearGlobalBtnMobile");

    if (deskInput) deskInput.value = "";
    if (mobInput) mobInput.value = "";
    if (clearDesk) clearDesk.classList.add("hidden");
    if (clearMob) clearMob.classList.add("hidden");

    const searchView = document.getElementById("viewGlobalSearch");
    if (searchView && !searchView.classList.contains("hidden")) {
        switchTab(lastActiveTab, true);
    }
}

function renderGlobalSearchResults(q) {
    const container = document.getElementById("globalSearchContainer");
    if (!container) return;

    setTextSafe("globalSearchHeading", `Resultados para "${globalSearchQuery.trim()}"`);

    const matchItem = item =>
        item.marca.toLowerCase().includes(q) ||
        item.modelo.toLowerCase().includes(q) ||
        (item.contenido && item.contenido.toLowerCase().includes(q)) ||
        (item.descripcion && item.descripcion.toLowerCase().includes(q));

    const groups = [
        { key: "decants", title: "Decants 5ml y 10ml", icon: "fa-vial", hasSizes: true, items: DECANTS.filter(matchItem) },
        { key: "sellados", title: "Perfumes Sellados", icon: "fa-spray-can-sparkles", hasSizes: false, items: SELLADOS.filter(matchItem) },
        { key: "combos", title: "Combos", icon: "fa-boxes-stacked", hasSizes: true, items: COMBOS_ITEMS.filter(matchItem) },
        { key: "vs", title: "Victoria's Secret", icon: "fa-sparkles", hasSizes: false, items: VS_ITEMS.filter(matchItem) },
        { key: "capilar", title: "Cuidado Capilar", icon: "fa-pump-soap", hasSizes: false, items: CAPILAR_ITEMS.filter(matchItem) },
        { key: "pods", title: "PODS", icon: "fa-wind", hasSizes: false, items: PODS_ITEMS.filter(matchItem) }
    ].filter(g => g.items.length > 0);

    const totalMatches = groups.reduce((acc, g) => acc + g.items.length, 0);
    setTextSafe("globalSearchCount", `${totalMatches} ${totalMatches === 1 ? "coincidencia" : "coincidencias"}`);

    if (totalMatches === 0) {
        container.innerHTML = `<div class="p-8 rounded-xl panel-surface border border-borderGray text-center text-xs text-slate-400 font-mono">No encontramos productos que coincidan con "${escapeAttr(globalSearchQuery.trim())}".</div>`;
        return;
    }

    container.innerHTML = groups.map(group => {
        const cardsHTML = group.items.map(item => {
            if (group.hasSizes) {
                const hasBoth = item.price5 > 0 && item.price10 > 0;
                const is5 = item.selectedSize === "5ml";
                const currentPrice = is5 ? item.price5 : item.price10;
                const sizeFn = group.key === "decants" ? "setDecantSize" : "setComboSize";

                const extraLabel = group.key === "combos" && item.contenido
                    ? `<span class="text-white font-semibold ml-1">(${escapeAttr(item.contenido)})</span>`
                    : "";

                const sizeSelector = hasBoth ? `
                    <div class="inline-flex rounded-lg bg-baseGray/90 p-0.5 border border-borderGray">
                        <button type="button" onclick="${sizeFn}(${item.idx}, '5ml')"
                            class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-all ${is5 ? "bg-accentBlue text-baseGray shadow" : "text-slate-400 hover:text-white"}">
                            5ml
                        </button>
                        <button type="button" onclick="${sizeFn}(${item.idx}, '10ml')"
                            class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-all ${!is5 ? "bg-accentBlue text-baseGray shadow" : "text-slate-400 hover:text-white"}">
                            10ml
                        </button>
                    </div>
                ` : (item.price5 > 0 || item.price10 > 0 ? `
                    <span class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-baseGray/90 border border-borderGray text-accentBlue">
                        ${item.price5 > 0 ? "5ml" : "10ml"}
                    </span>
                ` : "");

                return `
                    <div class="p-4 rounded-xl panel-surface border border-borderGray hover:border-accentBlue/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div onclick="openProductModal('${group.key}', ${item.idx})" class="flex items-center gap-3.5 min-w-0 cursor-pointer group">
                            ${renderThumbHTML(item.foto, item.modelo, group.icon)}
                            <div class="min-w-0">
                                <div class="text-[10px] font-mono uppercase tracking-widest text-accentBlue font-semibold flex flex-wrap items-center">
                                    <span>${escapeAttr(item.marca)}</span>
                                    ${extraLabel}
                                </div>
                                <h3 class="font-display font-semibold text-base text-white group-hover:text-accentBlue transition-colors leading-snug">${escapeAttr(item.modelo)}</h3>
                            </div>
                        </div>

                        <div class="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-borderGray/60 shrink-0">
                            ${sizeSelector}
                            <span class="font-mono font-bold text-base text-white tabular-nums min-w-[85px] text-right">${formatARS(currentPrice)}</span>
                            <div class="flex items-center bg-baseGray/90 border border-borderGray rounded-lg">
                                <button type="button" onclick="changeQty('${group.key}', ${item.idx}, -1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">-</button>
                                <span class="px-2 text-xs font-mono text-white tabular-nums">${item.qty}</span>
                                <button type="button" onclick="changeQty('${group.key}', ${item.idx}, 1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">+</button>
                            </div>
                            <button type="button" onclick="addToCart('${group.key}', ${item.idx})" class="px-3.5 py-2 rounded-lg bg-accentBlue hover:bg-sky-400 text-baseGray font-bold text-[11px] uppercase tracking-wider transition-all">
                                Agregar
                            </button>
                        </div>
                    </div>
                `;
            }

            return `
                <div class="p-4 rounded-xl panel-surface border border-borderGray hover:border-accentBlue/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div onclick="openProductModal('${group.key}', ${item.idx})" class="flex items-center gap-3.5 min-w-0 cursor-pointer group">
                        ${renderThumbHTML(item.foto, item.modelo, group.icon)}
                        <div class="min-w-0">
                            <span class="text-[10px] font-mono uppercase tracking-widest text-accentBlue font-semibold block">${escapeAttr(item.marca)}</span>
                            <h3 class="font-display font-semibold text-base text-white group-hover:text-accentBlue transition-colors leading-snug">${escapeAttr(item.modelo)}</h3>
                        </div>
                    </div>

                    <div class="flex items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-borderGray/60 shrink-0">
                        <span class="font-mono font-bold text-base text-white tabular-nums">${formatARS(item.precio)}</span>
                        <div class="flex items-center bg-baseGray/90 border border-borderGray rounded-lg">
                            <button type="button" onclick="changeQty('${group.key}', ${item.idx}, -1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">-</button>
                            <span class="px-2 text-xs font-mono text-white tabular-nums">${item.qty}</span>
                            <button type="button" onclick="changeQty('${group.key}', ${item.idx}, 1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">+</button>
                        </div>
                        <button type="button" onclick="addToCart('${group.key}', ${item.idx})" class="px-3.5 py-2 rounded-lg bg-accentBlue hover:bg-sky-400 text-baseGray font-bold text-[11px] uppercase tracking-wider transition-all">
                            Agregar
                        </button>
                    </div>
                </div>
            `;
        }).join("");

        return `
            <div class="space-y-2.5">
                <div class="flex items-center justify-between px-1">
                    <span class="text-xs font-display font-bold uppercase tracking-wider text-accentBlue">${group.title}</span>
                    <span class="text-[11px] font-mono text-slate-400">${group.items.length}</span>
                </div>
                <div class="space-y-2.5">${cardsHTML}</div>
            </div>
        `;
    }).join("");
}

function toggleNavDrawer(force) {
    navOpen = typeof force === "boolean" ? force : !navOpen;
    const drawer = document.getElementById("navDrawer");
    const panel = document.getElementById("navPanel");
    if (!drawer || !panel) return;

    if (navOpen) {
        drawer.classList.remove("pointer-events-none", "opacity-0");
        panel.classList.remove("translate-x-full");
    } else {
        drawer.classList.add("pointer-events-none", "opacity-0");
        panel.classList.add("translate-x-full");
    }
}

function toggleCartDrawer(open) {
    const drawer = document.getElementById("cartDrawer");
    const panel = document.getElementById("cartPanel");
    if (!drawer || !panel) return;

    if (open) {
        drawer.classList.remove("pointer-events-none", "opacity-0");
        panel.classList.remove("translate-x-full");
    } else {
        drawer.classList.add("pointer-events-none", "opacity-0");
        panel.classList.add("translate-x-full");
    }
}

function openProductModal(type, idx) {
    const list = type === "sellados"
        ? SELLADOS
        : type === "decants"
        ? DECANTS
        : type === "combos"
        ? COMBOS_ITEMS
        : getSimpleArrayByKey(type);

    const item = list[idx];
    if (!item) return;

    const modal = document.getElementById("productModal");
    const imgBox = document.getElementById("productModalImgBox");
    if (!modal || !imgBox) return;

    const iconMap = {
        sellados: "fa-spray-can-sparkles",
        decants: "fa-vial",
        vs: "fa-sparkles",
        capilar: "fa-pump-soap",
        pods: "fa-wind",
        combos: "fa-boxes-stacked"
    };
    const fallbackIcon = iconMap[type] || "fa-box-open";

    const brandLabel = type === "combos" && item.contenido
        ? `${item.marca} (${item.contenido})`
        : item.marca;

    setTextSafe("productModalBrand", brandLabel);
    setTextSafe("productModalTitle", item.modelo);
    setTextSafe(
        "productModalDesc",
        item.descripcion || "Producto original importado. Consultanos por disponibilidad, notas o detalles adicionales."
    );

    const cleanUrl = (item.foto || "").trim();
    if (cleanUrl) {
        imgBox.className = "w-full h-56 bg-white/95 border-b border-borderGray flex items-center justify-center p-4";
        imgBox.innerHTML = `<img src="${escapeAttr(cleanUrl)}" alt="${escapeAttr(item.modelo)}" referrerpolicy="no-referrer" class="w-full h-full object-contain" />`;
    } else {
        imgBox.className = "w-full h-44 bg-baseGray/90 border-b border-borderGray flex items-center justify-center text-accentBlue/70";
        imgBox.innerHTML = `<i class="fa-solid ${fallbackIcon} text-3xl"></i>`;
    }

    const addBtn = document.getElementById("productModalAddBtn");
    if (addBtn) {
        addBtn.onclick = () => {
            addToCart(type, idx);
            closeProductModal();
        };
    }

    modal.classList.remove("pointer-events-none", "opacity-0");
}

function closeProductModal() {
    const modal = document.getElementById("productModal");
    if (modal) modal.classList.add("pointer-events-none", "opacity-0");
}

function setInputValueSafe(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val;
}

function openSheetModal() {
    setInputValueSafe("urlSelladosInput", SHEET_SELLADOS_URL);
    setInputValueSafe("urlDecantsInput", SHEET_DECANTS_URL);
    setInputValueSafe("urlVSInput", SHEET_VS_URL || "(No configurado todavía)");
    setInputValueSafe("urlCapilarInput", SHEET_CAPILAR_URL || "(No configurado todavía)");
    setInputValueSafe("urlPodsInput", SHEET_PODS_URL || "(No configurado todavía)");
    setInputValueSafe("urlCombosInput", SHEET_COMBOS_URL || "(No configurado todavía)");
    const modal = document.getElementById("sheetModal");
    if (modal) modal.classList.remove("pointer-events-none", "opacity-0");
}

function closeSheetModal() {
    const modal = document.getElementById("sheetModal");
    if (modal) modal.classList.add("pointer-events-none", "opacity-0");
}

function showToast(message) {
    const toast = document.getElementById("toastNotification");
    setTextSafe("toastMsg", message);
    if (!toast) return;
    toast.classList.remove("translate-y-16", "opacity-0");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.add("translate-y-16", "opacity-0");
    }, 2600);
}

function setDecantSize(idx, size) {
    if (!DECANTS[idx]) return;
    DECANTS[idx].selectedSize = size;
    renderDecants();
    if (globalSearchQuery.trim()) renderGlobalSearchResults(globalSearchQuery.toLowerCase().trim());
}

function setComboSize(idx, size) {
    if (!COMBOS_ITEMS[idx]) return;
    COMBOS_ITEMS[idx].selectedSize = size;
    renderCombos();
    if (globalSearchQuery.trim()) renderGlobalSearchResults(globalSearchQuery.toLowerCase().trim());
}

function changeQty(type, idx, delta) {
    const list = type === "sellados"
        ? SELLADOS
        : type === "decants"
        ? DECANTS
        : type === "combos"
        ? COMBOS_ITEMS
        : getSimpleArrayByKey(type);

    if (!list[idx]) return;
    list[idx].qty = Math.max(1, list[idx].qty + delta);

    if (type === "sellados") renderSellados();
    else if (type === "decants") renderDecants();
    else if (type === "combos") renderCombos();
    else renderSimpleSection(type);

    if (globalSearchQuery.trim()) renderGlobalSearchResults(globalSearchQuery.toLowerCase().trim());
}

function renderSellados() {
    const container = document.getElementById("listSelladosContainer");
    if (!container) return;
    const q = (document.getElementById("searchSellados")?.value || "").toLowerCase().trim();

    const filtered = SELLADOS.filter(item =>
        !q || item.marca.toLowerCase().includes(q) || item.modelo.toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
        container.innerHTML = `<div class="p-8 rounded-xl panel-surface border border-borderGray text-center text-xs text-slate-400 font-mono">No se encontraron perfumes sellados.</div>`;
        return;
    }

    container.innerHTML = filtered.map(item => `
        <div class="p-4 rounded-xl panel-surface border border-borderGray hover:border-accentBlue/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div onclick="openProductModal('sellados', ${item.idx})" class="flex items-center gap-3.5 min-w-0 cursor-pointer group">
                ${renderThumbHTML(item.foto, item.modelo, "fa-spray-can-sparkles")}
                <div class="min-w-0">
                    <span class="text-[10px] font-mono uppercase tracking-widest text-accentBlue font-semibold block">${item.marca}</span>
                    <h3 class="font-display font-semibold text-base text-white group-hover:text-accentBlue transition-colors leading-snug">${item.modelo}</h3>
                </div>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-borderGray/60 shrink-0">
                <span class="font-mono font-bold text-base text-white tabular-nums">${formatARS(item.precio)}</span>

                <div class="flex items-center bg-baseGray/90 border border-borderGray rounded-lg">
                    <button type="button" onclick="changeQty('sellados', ${item.idx}, -1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">-</button>
                    <span class="px-2 text-xs font-mono text-white tabular-nums">${item.qty}</span>
                    <button type="button" onclick="changeQty('sellados', ${item.idx}, 1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">+</button>
                </div>

                <button type="button" onclick="addToCart('sellados', ${item.idx})" class="px-3.5 py-2 rounded-lg bg-accentBlue hover:bg-sky-400 text-baseGray font-bold text-[11px] uppercase tracking-wider transition-all">
                    Agregar
                </button>
            </div>
        </div>
    `).join("");
}

function renderDecants() {
    const container = document.getElementById("listDecantsContainer");
    if (!container) return;
    const q = (document.getElementById("searchDecants")?.value || "").toLowerCase().trim();

    const filtered = DECANTS.filter(item =>
        !q || item.marca.toLowerCase().includes(q) || item.modelo.toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
        container.innerHTML = `<div class="p-8 rounded-xl panel-surface border border-borderGray text-center text-xs text-slate-400 font-mono">No se encontraron decants.</div>`;
        return;
    }

    container.innerHTML = filtered.map(item => {
        const is5 = item.selectedSize === "5ml";
        const currentPrice = is5 ? item.price5 : item.price10;

        return `
            <div class="p-4 rounded-xl panel-surface border border-borderGray hover:border-accentBlue/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div onclick="openProductModal('decants', ${item.idx})" class="flex items-center gap-3.5 min-w-0 cursor-pointer group">
                    ${renderThumbHTML(item.foto, item.modelo, "fa-vial")}
                    <div class="min-w-0">
                        <span class="text-[10px] font-mono uppercase tracking-widest text-accentBlue font-semibold block">${item.marca}</span>
                        <h3 class="font-display font-semibold text-base text-white group-hover:text-accentBlue transition-colors leading-snug">${item.modelo}</h3>
                    </div>
                </div>

                <div class="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-borderGray/60 shrink-0">
                    <div class="inline-flex rounded-lg bg-baseGray/90 p-0.5 border border-borderGray">
                        <button type="button" onclick="setDecantSize(${item.idx}, '5ml')" ${item.price5 <= 0 ? "disabled" : ""}
                            class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-all ${is5 ? "bg-accentBlue text-baseGray shadow" : "text-slate-400 hover:text-white"}">
                            5ml
                        </button>
                        <button type="button" onclick="setDecantSize(${item.idx}, '10ml')" ${item.price10 <= 0 ? "disabled" : ""}
                            class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-all ${!is5 ? "bg-accentBlue text-baseGray shadow" : "text-slate-400 hover:text-white"}">
                            10ml
                        </button>
                    </div>

                    <span class="font-mono font-bold text-base text-white tabular-nums min-w-[85px] text-right">${formatARS(currentPrice)}</span>

                    <div class="flex items-center bg-baseGray/90 border border-borderGray rounded-lg">
                        <button type="button" onclick="changeQty('decants', ${item.idx}, -1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">-</button>
                        <span class="px-2 text-xs font-mono text-white tabular-nums">${item.qty}</span>
                        <button type="button" onclick="changeQty('decants', ${item.idx}, 1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">+</button>
                    </div>

                    <button type="button" onclick="addToCart('decants', ${item.idx})" class="px-3.5 py-2 rounded-lg bg-accentBlue hover:bg-sky-400 text-baseGray font-bold text-[11px] uppercase tracking-wider transition-all">
                        Agregar
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

function renderCombos() {
    const container = document.getElementById("listCombosContainer");
    if (!container) return;
    const q = (document.getElementById("searchCombos")?.value || "").toLowerCase().trim();

    const filtered = COMBOS_ITEMS.filter(item =>
        !q ||
        item.marca.toLowerCase().includes(q) ||
        item.modelo.toLowerCase().includes(q) ||
        (item.contenido && item.contenido.toLowerCase().includes(q))
    );

    if (filtered.length === 0) {
        container.innerHTML = `<div class="p-8 rounded-xl panel-surface border border-borderGray text-center text-xs text-slate-400 font-mono">No hay combos cargados todavía.</div>`;
        return;
    }

    container.innerHTML = filtered.map(item => {
        const hasBothSizes = item.price5 > 0 && item.price10 > 0;
        const is5 = item.selectedSize === "5ml";
        const currentPrice = is5 ? item.price5 : item.price10;

        const contenidoBadgeHTML = item.contenido
            ? `<span class="text-white font-semibold ml-1">(${escapeAttr(item.contenido)})</span>`
            : "";

        const sizeSelectorHTML = hasBothSizes ? `
            <div class="inline-flex rounded-lg bg-baseGray/90 p-0.5 border border-borderGray">
                <button type="button" onclick="setComboSize(${item.idx}, '5ml')"
                    class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-all ${is5 ? "bg-accentBlue text-baseGray shadow" : "text-slate-400 hover:text-white"}">
                    5ml
                </button>
                <button type="button" onclick="setComboSize(${item.idx}, '10ml')"
                    class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-all ${!is5 ? "bg-accentBlue text-baseGray shadow" : "text-slate-400 hover:text-white"}">
                    10ml
                </button>
            </div>
        ` : (item.price5 > 0 || item.price10 > 0 ? `
            <span class="px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold bg-baseGray/90 border border-borderGray text-accentBlue">
                ${item.price5 > 0 ? "5ml" : "10ml"}
            </span>
        ` : "");

        return `
            <div class="p-4 rounded-xl panel-surface border border-borderGray hover:border-accentBlue/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div onclick="openProductModal('combos', ${item.idx})" class="flex items-center gap-3.5 min-w-0 cursor-pointer group">
                    ${renderThumbHTML(item.foto, item.modelo, "fa-boxes-stacked")}
                    <div class="min-w-0">
                        <div class="text-[10px] font-mono uppercase tracking-widest text-accentBlue font-semibold flex flex-wrap items-center">
                            <span>${escapeAttr(item.marca)}</span>
                            ${contenidoBadgeHTML}
                        </div>
                        <h3 class="font-display font-semibold text-base text-white group-hover:text-accentBlue transition-colors leading-snug">${escapeAttr(item.modelo)}</h3>
                    </div>
                </div>

                <div class="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-borderGray/60 shrink-0">
                    ${sizeSelectorHTML}

                    <span class="font-mono font-bold text-base text-white tabular-nums min-w-[85px] text-right">${formatARS(currentPrice)}</span>

                    <div class="flex items-center bg-baseGray/90 border border-borderGray rounded-lg">
                        <button type="button" onclick="changeQty('combos', ${item.idx}, -1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">-</button>
                        <span class="px-2 text-xs font-mono text-white tabular-nums">${item.qty}</span>
                        <button type="button" onclick="changeQty('combos', ${item.idx}, 1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">+</button>
                    </div>

                    <button type="button" onclick="addToCart('combos', ${item.idx})" class="px-3.5 py-2 rounded-lg bg-accentBlue hover:bg-sky-400 text-baseGray font-bold text-[11px] uppercase tracking-wider transition-all">
                        Agregar
                    </button>
                </div>
            </div>
        `;
    }).join("");
}

function renderSimpleSection(key) {
    if (key === "combos") {
        renderCombos();
        return;
    }

    const configMap = {
        vs: { containerId: "listVSContainer", searchId: "searchVS", icon: "fa-sparkles", emptyMsg: "No hay productos cargados en Victoria's Secret todavía." },
        capilar: { containerId: "listCapilarContainer", searchId: "searchCapilar", icon: "fa-pump-soap", emptyMsg: "No hay productos cargados en Cuidado Capilar todavía." },
        pods: { containerId: "listPodsContainer", searchId: "searchPods", icon: "fa-wind", emptyMsg: "No hay PODS cargados todavía." }
    };

    const cfg = configMap[key];
    if (!cfg) return;

    const container = document.getElementById(cfg.containerId);
    if (!container) return;

    const list = getSimpleArrayByKey(key);
    const q = (document.getElementById(cfg.searchId)?.value || "").toLowerCase().trim();

    const filtered = list.filter(item =>
        !q || item.marca.toLowerCase().includes(q) || item.modelo.toLowerCase().includes(q)
    );

    if (filtered.length === 0) {
        container.innerHTML = `<div class="p-8 rounded-xl panel-surface border border-borderGray text-center text-xs text-slate-400 font-mono">${cfg.emptyMsg}</div>`;
        return;
    }

    container.innerHTML = filtered.map(item => `
        <div class="p-4 rounded-xl panel-surface border border-borderGray hover:border-accentBlue/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div onclick="openProductModal('${key}', ${item.idx})" class="flex items-center gap-3.5 min-w-0 cursor-pointer group">
                ${renderThumbHTML(item.foto, item.modelo, cfg.icon)}
                <div class="min-w-0">
                    <span class="text-[10px] font-mono uppercase tracking-widest text-accentBlue font-semibold block">${item.marca}</span>
                    <h3 class="font-display font-semibold text-base text-white group-hover:text-accentBlue transition-colors leading-snug">${item.modelo}</h3>
                </div>
            </div>

            <div class="flex items-center justify-between sm:justify-end gap-3 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-borderGray/60 shrink-0">
                <span class="font-mono font-bold text-base text-white tabular-nums">${formatARS(item.precio)}</span>

                <div class="flex items-center bg-baseGray/90 border border-borderGray rounded-lg">
                    <button type="button" onclick="changeQty('${key}', ${item.idx}, -1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">-</button>
                    <span class="px-2 text-xs font-mono text-white tabular-nums">${item.qty}</span>
                    <button type="button" onclick="changeQty('${key}', ${item.idx}, 1)" class="px-2.5 py-1 text-slate-400 hover:text-white font-mono text-xs">+</button>
                </div>

                <button type="button" onclick="addToCart('${key}', ${item.idx})" class="px-3.5 py-2 rounded-lg bg-accentBlue hover:bg-sky-400 text-baseGray font-bold text-[11px] uppercase tracking-wider transition-all">
                    Agregar
                </button>
            </div>
        </div>
    `).join("");
}

function addToCart(type, idx) {
    if (type === "sellados") {
        const item = SELLADOS[idx];
        if (!item) return;
        const key = `sellado-${idx}`;
        const found = cart.find(c => c.key === key);
        if (found) found.qty += item.qty;
        else cart.push({ key, marca: item.marca, modelo: item.modelo, detalle: "Sellado", precio: item.precio, qty: item.qty });
        showToast(`${item.modelo} agregado al carrito`);
        item.qty = 1;
        renderSellados();
    } else if (type === "decants") {
        const item = DECANTS[idx];
        if (!item) return;
        const size = item.selectedSize;
        const price = size === "5ml" ? item.price5 : item.price10;
        if (price <= 0) return;
        const key = `decant-${idx}-${size}`;
        const found = cart.find(c => c.key === key);
        if (found) found.qty += item.qty;
        else cart.push({ key, marca: item.marca, modelo: item.modelo, detalle: `Decant ${size}`, precio: price, qty: item.qty });
        showToast(`${item.modelo} (${size}) agregado`);
        item.qty = 1;
        renderDecants();
    } else if (type === "combos") {
        const item = COMBOS_ITEMS[idx];
        if (!item) return;
        const size = item.selectedSize;
        const price = size === "5ml" ? item.price5 : item.price10;
        if (price <= 0) return;
        const key = `combo-${idx}-${size}`;
        const found = cart.find(c => c.key === key);
        if (found) found.qty += item.qty;
        else cart.push({ key, marca: item.marca, modelo: item.modelo, detalle: `Combo ${size}`, precio: price, qty: item.qty });
        showToast(`${item.marca} (${size}) agregado`);
        item.qty = 1;
        renderCombos();
    } else {
        const list = getSimpleArrayByKey(type);
        const item = list[idx];
        if (!item) return;
        const detailMap = { vs: "Victoria's Secret", capilar: "Cuidado Capilar", pods: "PODS" };
        const key = `${type}-${idx}`;
        const found = cart.find(c => c.key === key);
        if (found) found.qty += item.qty;
        else cart.push({ key, marca: item.marca, modelo: item.modelo, detalle: detailMap[type] || type, precio: item.precio, qty: item.qty });
        showToast(`${item.modelo} agregado al carrito`);
        item.qty = 1;
        renderSimpleSection(type);
    }

    if (globalSearchQuery.trim()) {
        renderGlobalSearchResults(globalSearchQuery.toLowerCase().trim());
    }
    updateCartUI();
}

function removeCartItem(index) {
    cart.splice(index, 1);
    updateCartUI();
}

function clearCart() {
    cart = [];
    appliedPromoCode = "";
    const promoInput = document.getElementById("promoCodeInput");
    const feedback = document.getElementById("promoCodeFeedback");
    if (promoInput) promoInput.value = "";
    if (feedback) {
        feedback.textContent = "";
        feedback.classList.add("hidden");
    }
    updateCartUI();
    showToast("Carrito vaciado");
}

function isDecantCartItem(item) {
    const det = String(item.detalle || "").toLowerCase();
    return det.includes("decant") && !det.includes("combo");
}

function calculateDecant4x3Discount() {
    if (!appliedPromoCode) {
        return { discount: 0, freeUnits: 0, totalDecants: 0 };
    }

    const unitPrices = [];
    cart.forEach(item => {
        if (isDecantCartItem(item)) {
            for (let i = 0; i < item.qty; i++) {
                unitPrices.push(item.precio);
            }
        }
    });

    const totalDecants = unitPrices.length;
    const freeUnits = Math.floor(totalDecants / 4);

    if (freeUnits <= 0) {
        return { discount: 0, freeUnits: 0, totalDecants };
    }

    unitPrices.sort((a, b) => a - b);
    let discount = 0;
    for (let i = 0; i < freeUnits; i++) {
        discount += unitPrices[i];
    }

    return { discount, freeUnits, totalDecants };
}

function applyPromoCode() {
    const input = document.getElementById("promoCodeInput");
    const feedback = document.getElementById("promoCodeFeedback");
    const rawCode = (input?.value || "").trim().toUpperCase();

    if (!rawCode) {
        appliedPromoCode = "";
        if (feedback) {
            feedback.textContent = "Ingresá un código para aplicar.";
            feedback.className = "text-[11px] font-mono text-amber-400";
            feedback.classList.remove("hidden");
        }
        updateCartUI();
        return;
    }

    if (!PROMO_DECANT_4X3_CODES.includes(rawCode)) {
        appliedPromoCode = "";
        if (feedback) {
            feedback.textContent = "✕ Código no válido.";
            feedback.className = "text-[11px] font-mono text-rose-400";
            feedback.classList.remove("hidden");
        }
        updateCartUI();
        return;
    }

    appliedPromoCode = rawCode;
    showToast(`Código ${rawCode} aplicado`);
    updateCartUI();
}

function selectPaymentMethod(method) {
    selectedPaymentMethod = method === "transferencia" ? "transferencia" : "efectivo";

    const btnEf = document.getElementById("btnPayEfectivo");
    const btnTr = document.getElementById("btnPayTransferencia");
    const infoEf = document.getElementById("infoPayEfectivo");
    const infoTr = document.getElementById("infoPayTransferencia");

    const activeCls = "py-2.5 px-3 rounded-lg border text-xs font-mono font-semibold flex items-center justify-center gap-2 transition-all bg-accentBlue text-baseGray border-accentBlue";
    const inactiveCls = "py-2.5 px-3 rounded-lg border text-xs font-mono font-semibold flex items-center justify-center gap-2 transition-all bg-baseGray text-slate-300 border-borderGray hover:border-accentBlue/50";

    if (selectedPaymentMethod === "efectivo") {
        if (btnEf) btnEf.className = activeCls;
        if (btnTr) btnTr.className = inactiveCls;
        if (infoEf) infoEf.classList.remove("hidden");
        if (infoTr) infoTr.classList.add("hidden");
    } else {
        if (btnEf) btnEf.className = inactiveCls;
        if (btnTr) btnTr.className = activeCls;
        if (infoEf) infoEf.classList.add("hidden");
        if (infoTr) infoTr.classList.remove("hidden");
    }
}

function copyBankAlias() {
    const alias = "Olivastore1";
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(alias)
            .then(() => showToast("Alias Olivastore1 copiado"))
            .catch(() => showToast("Alias: Olivastore1"));
    } else {
        showToast("Alias: Olivastore1");
    }
}

function updateCartUI() {
    const badge = document.getElementById("cartBadge");
    const emptyState = document.getElementById("cartEmptyState");
    const listEl = document.getElementById("cartItemsList");
    const formSec = document.getElementById("checkoutFormSection");
    const footerSec = document.getElementById("cartFooter");
    const clearBtn = document.getElementById("btnClearCart");

    const totalItems = cart.reduce((acc, i) => acc + i.qty, 0);
    const subtotalPrice = cart.reduce((acc, i) => acc + i.precio * i.qty, 0);
    const promo = calculateDecant4x3Discount();
    const finalPrice = Math.max(0, subtotalPrice - promo.discount);

    setTextSafe("cartItemCount", `${totalItems} ${totalItems === 1 ? "ítem" : "ítems"}`);

    if (totalItems > 0) {
        if (badge) {
            badge.textContent = totalItems;
            badge.classList.remove("hidden");
        }
        if (clearBtn) clearBtn.classList.remove("hidden");
        if (emptyState) emptyState.classList.add("hidden");
        if (formSec) formSec.classList.remove("hidden");
        if (footerSec) footerSec.classList.remove("hidden");
    } else {
        if (badge) badge.classList.add("hidden");
        if (clearBtn) clearBtn.classList.add("hidden");
        if (emptyState) emptyState.classList.remove("hidden");
        if (formSec) formSec.classList.add("hidden");
        if (footerSec) footerSec.classList.add("hidden");
    }

    const discountRow = document.getElementById("cartDiscountRow");
    const discountLabel = document.getElementById("cartDiscountLabel");
    const discountAmount = document.getElementById("cartDiscountAmount");
    const feedback = document.getElementById("promoCodeFeedback");

    if (discountRow) {
        if (appliedPromoCode && promo.discount > 0) {
            discountRow.classList.remove("hidden");
            if (discountLabel) {
                discountLabel.textContent = `4x3 Decants (${promo.freeUnits} gratis)`;
            }
            if (discountAmount) {
                discountAmount.textContent = `-${formatARS(promo.discount)}`;
            }
        } else {
            discountRow.classList.add("hidden");
        }
    }

    if (feedback && appliedPromoCode) {
        if (promo.freeUnits > 0) {
            feedback.textContent = `✓ ${appliedPromoCode} activo: ${promo.freeUnits} decant(s) bonificado(s) (${formatARS(promo.discount)} OFF).`;
            feedback.className = "text-[11px] font-mono text-emerald-400";
        } else {
            const faltan = Math.max(1, 4 - (promo.totalDecants % 4));
            feedback.textContent = `✓ Código ${appliedPromoCode} aplicado. Sumá ${faltan} decant(s) más para activar el 4x3.`;
            feedback.className = "text-[11px] font-mono text-amber-400";
        }
        feedback.classList.remove("hidden");
    }

    setTextSafe("cartSubtotal", formatARS(subtotalPrice));
    setTextSafe("cartTotal", formatARS(finalPrice));

    if (listEl) {
        listEl.innerHTML = cart.map((item, idx) => `
            <div class="p-3.5 rounded-xl bg-baseGray/80 border border-borderGray flex items-center justify-between gap-3">
                <div>
                    <span class="text-[10px] font-mono text-accentBlue uppercase font-semibold block">${item.marca} • ${item.detalle}</span>
                    <h4 class="text-xs font-semibold text-white">${item.modelo}</h4>
                    <p class="text-[11px] font-mono text-slate-400 mt-0.5">
                        ${item.qty} x ${formatARS(item.precio)} = <span class="text-white font-bold">${formatARS(item.precio * item.qty)}</span>
                    </p>
                </div>
                <button type="button" onclick="removeCartItem(${idx})" title="Quitar" class="text-slate-400 hover:text-rose-400 p-1.5 transition-colors">
                    <i class="fa-solid fa-trash-can text-xs"></i>
                </button>
            </div>
        `).join("");
    }
}

function sendOrderToWhatsApp() {
    if (cart.length === 0) return;

    const nombre = (document.getElementById("custNombre")?.value || "").trim();
    const apellido = (document.getElementById("custApellido")?.value || "").trim();
    const telefono = (document.getElementById("custTelefono")?.value || "").trim();
    const notas = (document.getElementById("custNotas")?.value || "").trim();

    if (!nombre || !apellido || !telefono) {
        alert("Por favor completá Nombre, Apellido y Teléfono para enviar el pedido.");
        return;
    }

    const metodoTexto = selectedPaymentMethod === "transferencia"
        ? "Transferencia (Alias: Olivastore1 — Banco Naranja X — Titular: Sanchez German Ismael. Adjunto comprobante)"
        : "Efectivo (se abona al momento de entregar el pedido)";

    let msg = `*NUEVO PEDIDO — OLIVA STORE*\n\n`;
    msg += `*Cliente:* ${nombre} ${apellido}\n`;
    msg += `*Teléfono:* ${telefono}\n`;
    msg += `*Método de pago:* ${metodoTexto}\n`;
    if (notas) msg += `*Notas:* ${notas}\n`;
    msg += `\n*Detalle del pedido:*\n`;

    let total = 0;
    cart.forEach(item => {
        const sub = item.precio * item.qty;
        total += sub;
        msg += `• ${item.qty}x ${item.marca} - ${item.modelo} (${item.detalle}) — ${formatARS(sub)}\n`;
    });

    const promo = calculateDecant4x3Discount();
    const finalTotal = Math.max(0, total - promo.discount);

    if (appliedPromoCode && promo.discount > 0) {
        msg += `*Promo (${appliedPromoCode} — 4x3 Decants):* -${formatARS(promo.discount)} (${promo.freeUnits} gratis)\n`;
    }

    msg += `\n*TOTAL FINAL:* ${formatARS(finalTotal)}`;

    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`, "_blank");
}

window.addEventListener("DOMContentLoaded", () => {
    try {
        selectPaymentMethod(selectedPaymentMethod);
        updateCartUI();
        loadSheetsData();
    } catch (err) {
        console.error("Error al iniciar Oliva Store:", err);
        const dot = document.getElementById("sheetStatusDot");
        const txt = document.getElementById("sheetStatusText");
        if (dot) dot.className = "w-2 h-2 rounded-full bg-rose-500";
        if (txt) txt.textContent = "Error de script";
    }
});