"use strict";

/* Radar de inovação — grafo de problemas + lista.
 *
 * Fluxo: carrega data.json -> normaliza os itens -> monta os núcleos (um por macroárea)
 * -> posiciona cada problema em espiral ao redor do seu núcleo -> desenha no canvas.
 * Filtros, lista, detalhe e link direto (#P-093) usam o mesmo estado (selectedId e filters).
 *
 * Formato de cada item em data.json (nomes curtos para o arquivo ficar pequeno):
 *   id, t=título, o=quem colocou, s=situação, m=macroárea, g=tema, a=aderência,
 *   l=link da fonte, d=data da fonte, p=ids relacionados, ds=fichas DS.
 */

// ---------- Constantes ----------

const PALETTE = ["#6fa8dc", "#e0a96d", "#7fc8a9", "#c58fd0", "#e07f7f", "#8fb7e8",
                 "#d9c36b", "#79c2c9", "#b39ddb", "#a3c46d", "#e59db8", "#8c99a6"];
const FALLBACK_COLOR = "#8c99a6";
const CLOSED_STATUSES = new Set(["Encerrada", "Resolvido"]); // desenhados como anel vazado
const ADHERENCE_LEVELS = ["Alta", "Média", "Baixa", "Fora do setor"];

const RING_RADIUS = 360;      // distância dos núcleos ao centro do mapa (unidades do mapa)
const WORLD_SIZE = 980;       // tamanho do mapa que deve caber na tela
const GOLDEN_ANGLE = 2.399;   // espiral de girassol: pontos sem sobreposição
const MOBILE_MAX_WIDTH = 820; // mesma largura do CSS
const NARROW_CANVAS = 600;    // abaixo disso, rótulos só aparecem com zoom

// ---------- Estado ----------

let items = [];               // todos os problemas, normalizados
let itemsById = {};
let hubs = [];                // núcleos: { name, count, color, x, y, dirX, dirY, clusterRadius }
let nodes = [];               // pontos: { item, hub, color, x, y }
let edges = [];               // pares [nodeA, nodeB] de problemas relacionados
let selectedId = null;

const filters = { text: "", macro: "", adherence: "", status: "" };
const view = { scale: 1, x: 0, y: 0 };  // zoom e deslocamento do mapa na tela
let canvasWidth = 0;
let canvasHeight = 0;

// ---------- Elementos da página ----------

const $ = selector => document.querySelector(selector);
const el = {
  canvas: $("#graph"),
  graphBox: $(".graph-box"),
  panel: $("#panel"),
  search: $("#search"),
  macro: $("#filter-macro"),
  adherence: $("#filter-adherence"),
  status: $("#filter-status"),
  tabGraph: $("#tab-graph"),
  tabList: $("#tab-list"),
};
const ctx = el.canvas.getContext("2d");

const escapeHtml = text => String(text ?? "").replace(/[&<>"']/g, ch =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

// ---------- Carregamento e validação dos dados ----------

function normalize(raw) {
  return {
    id: raw.id,
    title: raw.t,
    org: raw.o || "",
    status: raw.s || "Sem status",
    macro: raw.m || "Sem macroárea",
    theme: raw.g || "",
    adherence: raw.a || "",
    link: /^https?:\/\//i.test(raw.l || "") ? raw.l : null,   // só http(s)
    date: raw.d || "",
    related: raw.p || [],
    ds: raw.ds || [],
  };
}

fetch("data.json")
  .then(response => { if (!response.ok) throw new Error(response.status); return response.json(); })
  .then(data => {
    items = (data.itens || []).filter(raw => raw && raw.id && raw.t).map(normalize);
    items.forEach(item => { itemsById[item.id] = item; });
    items.forEach(item => {   // descarta relações com ids que não existem
      item.related = item.related.filter(id => itemsById[id] && id !== item.id);
    });
    start();
  })
  .catch(() => {
    el.panel.innerHTML = '<p class="empty">Não foi possível carregar os dados. Recarregue a página.</p>';
  });

function start() {
  buildHubs();
  fillSelect(el.macro, "Todas as macroáreas", hubs.map(hub => hub.name));
  fillSelect(el.adherence, "Toda aderência", ADHERENCE_LEVELS);
  fillSelect(el.status, "Toda situação", valuesByFrequency("status"));
  layoutGraph();
  bindControls();
  fitView();

  const hashId = decodeURIComponent(location.hash.slice(1));   // link direto: #P-093
  if (itemsById[hashId]) selectedId = hashId;

  drawGraph();
  renderPanel();
  if (selectedId && isMobile()) el.tabList.click();
}

function valuesByFrequency(key) {
  const counts = {};
  items.forEach(item => { counts[item[key]] = (counts[item[key]] || 0) + 1; });
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
}

function fillSelect(select, placeholder, values) {
  select.innerHTML = `<option value="">${placeholder}</option>` +
    values.map(value => `<option>${escapeHtml(value)}</option>`).join("");
}

// ---------- Núcleos e posicionamento ----------

const clusterRadius = count => 22 + 8.5 * Math.sqrt(count);

function buildHubs() {
  const names = valuesByFrequency("macro");
  names.sort((a, b) => /Outros/.test(a) - /Outros/.test(b));   // "Outros setores" por último
  hubs = names.map((name, index) => ({
    name,
    count: items.filter(item => item.macro === name).length,
    color: PALETTE[index % PALETTE.length],
  }));
}

/* Núcleos em círculo; cada problema em espiral ao redor do seu núcleo.
   Dentro do núcleo, os abertos ficam no centro e os encerrados na borda. */
function layoutGraph() {
  const hubsByName = {};
  hubs.forEach((hub, index) => {
    const angle = index / hubs.length * Math.PI * 2 - Math.PI / 2;
    hub.dirX = Math.cos(angle);
    hub.dirY = Math.sin(angle);
    hub.x = hub.dirX * RING_RADIUS;
    hub.y = hub.dirY * RING_RADIUS;
    hub.clusterRadius = clusterRadius(hub.count);
    hubsByName[hub.name] = hub;
  });

  const placedPerHub = {};
  const nodesById = {};
  const openFirst = (a, b) => (CLOSED_STATUSES.has(a.status) - CLOSED_STATUSES.has(b.status)) || a.id.localeCompare(b.id);

  nodes = [...items].sort(openFirst).map(item => {
    const hub = hubsByName[item.macro];
    const position = placedPerHub[hub.name] = (placedPerHub[hub.name] || 0) + 1;
    const radius = clusterRadius(position);
    const angle = position * GOLDEN_ANGLE;
    const node = { item, hub, color: hub.color,
                   x: hub.x + Math.cos(angle) * radius, y: hub.y + Math.sin(angle) * radius };
    nodesById[item.id] = node;
    return node;
  });

  edges = [];
  nodes.forEach(node => node.item.related.forEach(id => {
    if (nodesById[id]) edges.push([node, nodesById[id]]);
  }));
}

// ---------- Filtros ----------

function matchesFilters(item) {
  const text = filters.text.toLowerCase();
  return (!filters.macro || item.macro === filters.macro)
    && (!filters.adherence || item.adherence === filters.adherence)
    && (!filters.status || item.status === filters.status)
    && (!text || [item.title, item.org, item.id, item.theme].join(" ").toLowerCase().includes(text));
}

function applyFilters() {
  if (selectedId && !matchesFilters(itemsById[selectedId])) selectedId = null;
  renderPanel();
  drawGraph();
}

// ---------- Desenho do grafo ----------

const toScreenX = worldX => worldX * view.scale + view.x;
const toScreenY = worldY => worldY * view.scale + view.y;
const hubRadius = () => Math.max(10, 14 * view.scale);
const nodeRadius = () => Math.max(2.4, 3.2 * view.scale);

function fitView() {
  const box = el.graphBox.getBoundingClientRect();
  const pixelRatio = devicePixelRatio || 1;
  canvasWidth = box.width;
  canvasHeight = box.height;
  el.canvas.width = canvasWidth * pixelRatio;
  el.canvas.height = canvasHeight * pixelRatio;
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  view.scale = Math.min(canvasWidth, canvasHeight) / WORLD_SIZE;
  view.x = canvasWidth / 2;
  view.y = canvasHeight / 2;
}

function drawGraph() {
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  drawEdges();
  drawNodes();
  drawHubs();
  drawSelectionRing();
}

function strokeEdge(a, b) {
  ctx.beginPath();
  ctx.moveTo(toScreenX(a.x), toScreenY(a.y));
  ctx.lineTo(toScreenX(b.x), toScreenY(b.y));
  ctx.stroke();
}

function drawEdges() {
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(143,163,184,.16)";
  edges.forEach(([a, b]) => { if (matchesFilters(a.item) && matchesFilters(b.item)) strokeEdge(a, b); });

  if (!selectedId) return;   // relações do problema selecionado ficam em destaque
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(228,235,243,.85)";
  edges.forEach(([a, b]) => { if (a.item.id === selectedId || b.item.id === selectedId) strokeEdge(a, b); });
  ctx.lineWidth = 1;
}

function drawNodes() {
  const radius = nodeRadius();
  nodes.forEach(node => {
    ctx.globalAlpha = matchesFilters(node.item) ? 1 : 0.13;
    ctx.beginPath();
    ctx.arc(toScreenX(node.x), toScreenY(node.y), radius, 0, 7);
    if (CLOSED_STATUSES.has(node.item.status)) {   // encerrado ou resolvido: anel vazado
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.lineWidth = 1;
    } else {                                       // em aberto: ponto cheio
      ctx.fillStyle = node.color;
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

function drawHubs() {
  const radius = hubRadius();
  const showLabels = canvasWidth > NARROW_CANVAS || view.scale > 0.6;
  hubs.forEach(hub => {
    const x = toScreenX(hub.x);
    const y = toScreenY(hub.y);
    ctx.globalAlpha = !filters.macro || filters.macro === hub.name ? 1 : 0.3;

    ctx.fillStyle = hub.color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 7);
    ctx.fill();

    ctx.fillStyle = "#0e1722";
    ctx.font = `600 ${Math.max(9, 11 * view.scale)}px "IBM Plex Sans", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hub.count, x, y);

    if (showLabels) drawHubLabel(hub);
  });
  ctx.globalAlpha = 1;
}

/* O rótulo fica fora do núcleo, na direção radial, para não cobrir os pontos. */
function drawHubLabel(hub) {
  const distance = hub.clusterRadius + 10;
  const label = hub.name.replace(/ \(fora do tema\)/, "").replace("Integridade, corrosão e manutenção", "Integridade e corrosão");
  ctx.fillStyle = "#e4ebf3";
  ctx.font = `500 ${Math.max(10, 12 * view.scale)}px "IBM Plex Sans", sans-serif`;
  ctx.textAlign = hub.dirX > 0.35 ? "left" : hub.dirX < -0.35 ? "right" : "center";
  ctx.textBaseline = hub.dirY > 0.35 ? "top" : hub.dirY < -0.35 ? "bottom" : "middle";
  ctx.fillText(label, toScreenX(hub.x + hub.dirX * distance), toScreenY(hub.y + hub.dirY * distance));
}

function drawSelectionRing() {
  const node = nodes.find(candidate => candidate.item.id === selectedId);
  if (!node) return;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(toScreenX(node.x), toScreenY(node.y), Math.max(6, 8 * view.scale), 0, 7);
  ctx.stroke();
  ctx.lineWidth = 1;
}

// ---------- Interação com o grafo ----------

/* Devolve { hub } ou { node } sob o toque/clique, ou null. Núcleos têm prioridade. */
function hitTest(px, py) {
  let best = null;
  let bestDistance = Infinity;
  const hubReach = Math.max(14, 14 * view.scale);
  hubs.forEach(hub => {
    const distance = Math.hypot(toScreenX(hub.x) - px, toScreenY(hub.y) - py);
    if (distance < hubReach && distance < bestDistance) { bestDistance = distance; best = { hub }; }
  });
  if (best) return best;

  bestDistance = Math.max(12, 8 * view.scale);
  nodes.forEach(node => {
    if (!matchesFilters(node.item)) return;
    const distance = Math.hypot(toScreenX(node.x) - px, toScreenY(node.y) - py);
    if (distance < bestDistance) { bestDistance = distance; best = { node }; }
  });
  return best;
}

function toggleMacroFilter(name) {
  filters.macro = filters.macro === name ? "" : name;
  el.macro.value = filters.macro;
  selectedId = null;
  renderPanel();
  drawGraph();
}

function zoomAt(factor, anchorX = canvasWidth / 2, anchorY = canvasHeight / 2) {
  view.x = anchorX - (anchorX - view.x) * factor;
  view.y = anchorY - (anchorY - view.y) * factor;
  view.scale *= factor;
  drawGraph();
}

let drag = null;   // { startX, startY, viewX, viewY, moved }

function bindGraphEvents() {
  const canvas = el.canvas;

  canvas.addEventListener("pointerdown", event => {
    drag = { startX: event.clientX, startY: event.clientY, viewX: view.x, viewY: view.y, moved: false };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = "grabbing";
  });

  canvas.addEventListener("pointermove", event => {
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;   // arrastar não conta como toque
    if (drag.moved) { view.x = drag.viewX + dx; view.y = drag.viewY + dy; drawGraph(); }
  });

  canvas.addEventListener("pointerup", event => {
    canvas.style.cursor = "grab";
    if (drag && !drag.moved) {
      const box = canvas.getBoundingClientRect();
      const target = hitTest(event.clientX - box.left, event.clientY - box.top);
      if (target && target.hub) toggleMacroFilter(target.hub.name);
      else if (target) selectItem(target.node.item.id);
    }
    drag = null;
  });

  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const box = canvas.getBoundingClientRect();
    zoomAt(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX - box.left, event.clientY - box.top);
  }, { passive: false });

  $("#zoom-in").onclick = () => zoomAt(1.3);
  $("#zoom-out").onclick = () => zoomAt(1 / 1.3);
  $("#zoom-reset").onclick = () => { fitView(); drawGraph(); };
}

// ---------- Painel: lista e detalhe ----------

const isMobile = () => innerWidth <= MOBILE_MAX_WIDTH;

function selectItem(id) {
  selectedId = id;
  renderPanel();
  drawGraph();
  const selectedRow = el.panel.querySelector(".selected");
  if (selectedRow) selectedRow.scrollIntoView({ block: "nearest" });
  if (isMobile()) el.tabList.click();   // no celular o detalhe fica na aba Lista
}

function rowHtml(item) {
  const hub = hubs.find(candidate => candidate.name === item.macro);
  const color = hub ? hub.color : FALLBACK_COLOR;
  return `<button class="row${item.id === selectedId ? " selected" : ""}" data-id="${escapeHtml(item.id)}">
    <b>${escapeHtml(item.title)}</b>
    <div class="meta"><span><i class="dot" style="background:${color}"></i>${escapeHtml(item.macro)}</span>
    <span>${escapeHtml(item.status)}</span><span>${escapeHtml(item.id)}</span></div></button>`;
}

function detailHtml(item) {
  const relatedIds = new Set([...item.related, ...items.filter(other => other.related.includes(item.id)).map(other => other.id)]);
  const field = (label, value) => `<dt>${label}</dt><dd>${escapeHtml(value || "—")}</dd>`;
  return `<div class="detail"><button id="back">← Voltar à lista</button>
    <h2>${escapeHtml(item.title)}</h2>
    <dl>${field("Código", item.id)}${field("Quem colocou", item.org)}${field("Situação", item.status)}
    ${field("Data da fonte", item.date)}${field("Macroárea", item.macro)}${field("Tema", item.theme)}
    ${field("Aderência", item.adherence)}${item.ds.length ? field("Fichas DS", item.ds.join(", ")) : ""}</dl>
    ${item.link
      ? `<p><a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer">Abrir a fonte original</a></p>`
      : '<p class="meta">Sem link de origem verificado.</p>'}
    ${relatedIds.size ? `<div class="related"><div class="meta">Problemas relacionados</div>${[...relatedIds].map(id => rowHtml(itemsById[id])).join("")}</div>` : ""}
  </div>`;
}

function listHtml() {
  const visible = items.filter(matchesFilters);
  const counter = `<div class="counter">${visible.length} de ${items.length} problemas</div>`;
  if (!visible.length) {
    return counter + '<p class="empty">Nenhum problema com esses filtros. Limpe a busca ou escolha outra macroárea.</p>';
  }
  return counter + visible.map(rowHtml).join("");
}

function syncHash() {   // mantém o endereço igual ao item aberto (link compartilhável)
  history.replaceState(null, "", selectedId ? "#" + selectedId : location.pathname + location.search);
}

function renderPanel() {
  syncHash();
  el.panel.innerHTML = selectedId ? detailHtml(itemsById[selectedId]) : listHtml();
  el.panel.querySelectorAll(".row").forEach(row => { row.onclick = () => selectItem(row.dataset.id); });
  const back = $("#back");
  if (back) back.onclick = () => { selectedId = null; renderPanel(); drawGraph(); };
}

// ---------- Controles e abas ----------

function showTab(name) {   // só tem efeito visual no celular (ver style.css)
  document.body.dataset.view = name;
  el.tabGraph.setAttribute("aria-selected", name === "graph");
  el.tabList.setAttribute("aria-selected", name === "list");
  if (name === "graph") { fitView(); drawGraph(); }
}

function bindControls() {
  el.search.oninput = event => { filters.text = event.target.value; applyFilters(); };
  el.macro.onchange = event => { filters.macro = event.target.value; applyFilters(); };
  el.adherence.onchange = event => { filters.adherence = event.target.value; applyFilters(); };
  el.status.onchange = event => { filters.status = event.target.value; applyFilters(); };
  el.tabGraph.onclick = () => showTab("graph");
  el.tabList.onclick = () => showTab("list");
  bindGraphEvents();

  new ResizeObserver(() => {
    if (canvasWidth && el.graphBox.clientWidth) { fitView(); drawGraph(); }
  }).observe(el.graphBox);
}
