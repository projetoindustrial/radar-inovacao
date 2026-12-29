"use strict";

/* Radar de inovação — grafo de problemas + lista.
 *
 * Fluxo: carrega data.json -> normaliza os itens -> monta os núcleos (um por macroárea)
 * -> posiciona cada problema em espiral ao redor do seu núcleo -> desenha no canvas.
 * Filtros, lista, detalhe e link direto (#P-093) usam o mesmo estado (selectedId e filters).
 *
 * Formato de cada item em data.json (versao 2; nomes curtos para o arquivo ficar pequeno):
 *   id, t=título, o=quem colocou, situacao (Aberto, Em andamento, Encerrada, Resolvido),
 *   origem (Demanda, Solução de estudante, Ideia nossa, Pesquisa ou método, Sem status),
 *   m=macroárea, g=tema, a=aderência, l=link da fonte, d=data da fonte (texto livre),
 *   prazo e verificado_em (AAAA-MM-DD, opcionais), p=ids relacionados,
 *   pt=tipo das relações que não são "similar" ({id: "depende" | "complementa"}), ds=fichas DS.
 *   Cada item tem situacao OU origem; sem situacao o app mostra "Sem situação" (ponto apagado).
 */

// ---------- Constantes ----------

// 12 cores distintas para as macroáreas; "Outros setores" usa sempre o cinza (FALLBACK_COLOR).
const PALETTE = ["#6fa8dc", "#e0a96d", "#7fc8a9", "#c58fd0", "#e07f7f", "#d9c36b",
                 "#79c2c9", "#a3c46d", "#e59db8", "#8e8fe0", "#c7926b", "#a0b4d6"];
const FALLBACK_COLOR = "#8c99a6";
const CLOSED_STATUSES = new Set(["Encerrada", "Resolvido"]); // desenhados como anel vazado
const OPEN_STATUSES = new Set(["Aberto", "Em andamento"]);   // desenhados como ponto cheio
const NO_STATUS = "Sem situação";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DEADLINE_WINDOW_DAYS = 30;   // KPI "prazo próximo"
// Item sem situacao (só origem: Demanda, Solução de estudante...) é desenhado apagado,
// para não parecer "aberto".
const statusRank = item => OPEN_STATUSES.has(item.status) ? 0 : CLOSED_STATUSES.has(item.status) ? 2 : 1;

// Nomes curtos dos núcleos para telas estreitas.
const SHORT_NAMES = {
  "Resíduos e circularidade": "Resíduos", "Outros setores (fora do tema)": "Outros",
  "Química, catálise e processos": "Química", "Emissões e descarbonização": "Emissões",
  "Água e efluentes": "Água", "Segurança de processo": "Segurança", "Offshore e submarino": "Offshore",
  "Polímeros e materiais": "Polímeros", "Integridade, corrosão e manutenção": "Integridade",
  "Digital, dados e automação": "Digital", "Hidrogênio, biomassa e combustíveis": "Hidrogênio",
  "Energia e utilidades": "Energia", "Mercado, política e educação": "Mercado"
};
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
  indicators: $("#indicators"),
  tabIndicators: $("#tab-indicators"),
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
    status: OPEN_STATUSES.has(raw.situacao) || CLOSED_STATUSES.has(raw.situacao) ? raw.situacao : NO_STATUS,
    origin: raw.origem || "",   // tipo de origem
    deadline: ISO_DATE.test(raw.prazo || "") ? raw.prazo : "",
    verifiedAt: ISO_DATE.test(raw.verificado_em || "") ? raw.verificado_em : "",
    macro: raw.m || "Sem macroárea",
    theme: raw.g || "",
    adherence: raw.a || "",
    link: /^https?:\/\//i.test(raw.l || "") ? raw.l : null,   // só http(s)
    date: raw.d || "",
    related: raw.p || [],
    relationTypes: raw.pt || {},   // só os tipos diferentes de "similar"
    ds: raw.ds || [],
    needsCheck: raw.confirmar === true,   // sem fonte pública para checar
  };
}

fetch("data.json")
  .then(response => { if (!response.ok) throw new Error(response.status); return response.json(); })
  .then(data => {
    items = (data.itens || []).filter(raw => raw && raw.id && raw.t).map(normalize);
    items.forEach(item => { itemsById[item.id] = item; });
    items.forEach(item => {   // descarta relações com ids que não existem
      item.related = item.related.filter(id => itemsById[id] && id !== item.id);
      Object.keys(item.relationTypes).forEach(id => { if (!item.related.includes(id)) delete item.relationTypes[id]; });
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
  fillStatusSelect();
  layoutGraph();
  bindControls();
  fitView();

  const hashId = decodeURIComponent(location.hash.slice(1));   // link direto: #P-093
  if (itemsById[hashId]) selectedId = hashId;

  showTab(isMobile() ? "indicators" : "graph");   // no celular o resumo vem primeiro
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

/* Um único seletor: situação (de verdade) e tipo de origem, em grupos separados. */
function fillStatusSelect() {
  const group = (label, values) => values.length
    ? `<optgroup label="${label}">${values.map(value => `<option>${escapeHtml(value)}</option>`).join("")}</optgroup>` : "";
  el.status.innerHTML = '<option value="">Toda situação</option>'
    + group("Situação", valuesByFrequency("status"))
    + group("Tipo de origem", valuesByFrequency("origin").filter(Boolean));
}

// ---------- Núcleos e posicionamento ----------

const clusterRadius = count => 22 + 8.5 * Math.sqrt(count);

function buildHubs() {
  const names = valuesByFrequency("macro");
  names.sort((a, b) => /Outros/.test(a) - /Outros/.test(b));   // "Outros setores" por último
  let nextColor = 0;
  hubs = names.map(name => ({
    name,
    count: items.filter(item => item.macro === name).length,
    color: /Outros/.test(name) ? FALLBACK_COLOR : PALETTE[nextColor++ % PALETTE.length],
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
  const openFirst = (a, b) => (statusRank(a) - statusRank(b)) || a.id.localeCompare(b.id);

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

function matchesFilters(item, ignore = "") {   // ignore="macro": usado pelas barras por macroárea
  const text = filters.text.toLowerCase();
  return (ignore === "macro" || !filters.macro || item.macro === filters.macro)
    && (!filters.adherence || item.adherence === filters.adherence)
    && (!filters.status || item.status === filters.status || item.origin === filters.status)
    && (!text || [item.title, item.org, item.id, item.theme, item.needsCheck ? "a confirmar" : ""].join(" ").toLowerCase().includes(text));
}

function applyFilters() {
  if (selectedId && !matchesFilters(itemsById[selectedId])) selectedId = null;
  renderPanel();
  renderIndicators();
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
  if (canvasWidth > NARROW_CANVAS) {   // no celular as linhas só aparecem para o ponto selecionado
    edges.forEach(([a, b]) => { if (matchesFilters(a.item) && matchesFilters(b.item)) strokeEdge(a, b); });
  }

  if (!selectedId) return;   // relações do problema selecionado ficam em destaque
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(228,235,243,.85)";
  edges.forEach(([a, b]) => { if (a.item.id === selectedId || b.item.id === selectedId) strokeEdge(a, b); });
  ctx.lineWidth = 1;
}

function drawNodes() {
  const radius = nodeRadius();
  nodes.forEach(node => {
    const rank = statusRank(node.item);
    ctx.globalAlpha = matchesFilters(node.item) ? (rank === 1 ? 0.4 : 1) : 0.13;
    ctx.beginPath();
    ctx.arc(toScreenX(node.x), toScreenY(node.y), radius, 0, 7);
    if (CLOSED_STATUSES.has(node.item.status)) {   // encerrado ou resolvido: anel vazado
      ctx.strokeStyle = node.color;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.lineWidth = 1;
    } else {                                       // aberto (ou sem situação, mais apagado): ponto cheio
      ctx.fillStyle = node.color;
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

function drawHubs() {
  const radius = hubRadius();
  const showLabels = true;   // no celular usa nomes curtos (ver drawHubLabel)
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
  const narrow = canvasWidth <= NARROW_CANVAS;
  const distance = hub.clusterRadius + 10;
  const label = narrow && SHORT_NAMES[hub.name] ? SHORT_NAMES[hub.name]
    : hub.name.replace(/ \(fora do tema\)/, "").replace("Integridade, corrosão e manutenção", "Integridade e corrosão");
  ctx.fillStyle = "#e4ebf3";
  ctx.font = `500 ${narrow ? 10 : Math.max(10, 12 * view.scale)}px "IBM Plex Sans", sans-serif`;
  ctx.textAlign = hub.dirX > 0.35 ? "left" : hub.dirX < -0.35 ? "right" : "center";
  ctx.textBaseline = hub.dirY > 0.35 ? "top" : hub.dirY < -0.35 ? "bottom" : "middle";
  let x = toScreenX(hub.x + hub.dirX * distance);
  const y = toScreenY(hub.y + hub.dirY * distance);
  if (narrow) {   // mantém o rótulo dentro da tela
    const width = ctx.measureText(label).width;
    const left = ctx.textAlign === "left" ? x : ctx.textAlign === "right" ? x - width : x - width / 2;
    if (left < 4) x += 4 - left;
    else if (left + width > canvasWidth - 4) x -= left + width - (canvasWidth - 4);
  }
  ctx.fillText(label, x, y);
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
  renderIndicators();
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
    <span>${escapeHtml(item.origin || item.status)}</span>${item.needsCheck ? '<span class="tag-check">a confirmar</span>' : ""}<span>${escapeHtml(item.id)}</span></div></button>`;
}

// Relações do item, agrupadas pelo rótulo que descreve o vínculo. "similar" e "complementa" valem nos
// dois sentidos; "depende" tem sentido: A depende de B aparece em A como "Depende de" e em B como "É requisito de".
const RELATION_LABELS = {
  out: { similar: "Parecido com", complementa: "Complementa", depende: "Depende de" },
  in:  { similar: "Parecido com", complementa: "Complementa", depende: "É requisito de" },
};
const RELATION_ORDER = ["Depende de", "É requisito de", "Complementa", "Parecido com"];
function relatedByType(item) {
  const groups = new Map(), seen = new Set();
  const add = (label, id) => { seen.add(id); groups.set(label, [...(groups.get(label) || []), id]); };
  item.related.forEach(id => add(RELATION_LABELS.out[item.relationTypes[id] || "similar"], id));
  items.forEach(other => {
    if (!seen.has(other.id) && other.related.includes(item.id)) {
      add(RELATION_LABELS.in[other.relationTypes[item.id] || "similar"], other.id);
    }
  });
  return groups;
}
function relatedHtml(groups) {
  if (!groups.size) return "";
  const onlySimilar = groups.size === 1 && groups.has("Parecido com");   // caso comum: mantém o título antigo
  const section = label => `<div class="meta">${onlySimilar ? "Problemas relacionados" : label}</div>`
    + groups.get(label).map(id => rowHtml(itemsById[id])).join("");
  return `<div class="related">${RELATION_ORDER.filter(label => groups.has(label)).map(section).join("")}</div>`;
}

/* Jornada Radar -> Playbooks (ligações aprovadas em 28/12/2026). */
const PLAYBOOKS = {"P-001":[["29_playbook_emissoes_fugitivas","Emissões fugitivas"]],"P-003":[["14_playbook_bateria","Bateria de íon-lítio"]],"P-011":[["08_playbook_tubulacao","Tubulação"],["03_playbook_trocador","Trocador de calor"]],"P-014":[["16_playbook_corrosao","Corrosão"]],"P-019":[["27_playbook_eolica","Turbinas eólicas"]],"P-022":[["14_playbook_bateria","Bateria de íon-lítio"]],"P-043":[["16_playbook_corrosao","Corrosão"]],"P-049":[["08_playbook_tubulacao","Tubulação"],["03_playbook_trocador","Trocador de calor"]],"P-050":[["16_playbook_corrosao","Corrosão"]],"P-056":[["29_playbook_emissoes_fugitivas","Emissões fugitivas"]],"P-080":[["18_playbook_ciberseguranca_ot","Cibersegurança OT"]],"P-081":[["31_playbook_forno_aquecedor","Forno e aquecedor"]],"P-082":[["31_playbook_forno_aquecedor","Forno e aquecedor"]],"P-085":[["12_playbook_pirolise","Pirólise de plástico"],["31_playbook_forno_aquecedor","Forno e aquecedor"]],"P-086":[["16_playbook_corrosao","Corrosão"],["09_playbook_destilacao","Coluna de destilação"]],"P-090":[["29_playbook_emissoes_fugitivas","Emissões fugitivas"],["10_playbook_tanque","Tanque de armazenamento"]],"P-091":[["29_playbook_emissoes_fugitivas","Emissões fugitivas"]],"P-094":[["12_playbook_pirolise","Pirólise de plástico"]],"P-095":[["13_playbook_torre_resfriamento","Torre de resfriamento"]],"P-099":[["04_playbook_valvula","Válvula de controle e PSV"]],"P-103":[["19_playbook_gemeo_digital_aas","Gêmeo digital"]],"P-118":[["29_playbook_emissoes_fugitivas","Emissões fugitivas"]],"P-120":[["18_playbook_ciberseguranca_ot","Cibersegurança OT"]],"P-225":[["12_playbook_pirolise","Pirólise de plástico"]],"P-231":[["12_playbook_pirolise","Pirólise de plástico"]],"P-232":[["10_playbook_tanque","Tanque de armazenamento"]],"P-242":[["29_playbook_emissoes_fugitivas","Emissões fugitivas"],["04_playbook_valvula","Válvula de controle e PSV"]],"P-244":[["08_playbook_tubulacao","Tubulação"]],"P-245":[["10_playbook_tanque","Tanque de armazenamento"]],"P-246":[["16_playbook_corrosao","Corrosão"]],"P-251":[["12_playbook_pirolise","Pirólise de plástico"]],"P-257":[["12_playbook_pirolise","Pirólise de plástico"]],"P-261":[["12_playbook_pirolise","Pirólise de plástico"]],"P-277":[["27_playbook_eolica","Turbinas eólicas"]]};

function detailHtml(item) {
  const relatedGroups = relatedByType(item);
  const field = (label, value) => `<dt>${label}</dt><dd>${escapeHtml(value || "—")}</dd>`;
  return `<div class="detail"><button id="back">← Voltar à lista</button>
    <h2>${escapeHtml(item.title)}</h2>
    <dl>${field("Código", item.id)}${field("Quem colocou", item.org)}${field("Situação", item.status)}${item.origin ? field("Tipo de origem", item.origin) : ""}${item.needsCheck ? field("Verificação", "A confirmar: ideia dos documentos-base próprios, sem fonte pública para verificar") : ""}
    ${field("Data da fonte", item.date)}${item.deadline ? field("Prazo", deadlineText(item)) : ""}${item.verifiedAt ? field("Verificado em", formatDate(item.verifiedAt)) : ""}${field("Macroárea", item.macro)}${field("Tema", item.theme)}
    ${field("Aderência", item.adherence)}${item.ds.length ? field("Fichas DS", item.ds.join(", ")) : ""}</dl>
    ${item.link
      ? `<p><a href="${escapeHtml(item.link)}" target="_blank" rel="noopener noreferrer">Abrir a fonte original</a></p>`
      : '<p class="meta">Sem link de origem verificado.</p>'}
    ${PLAYBOOKS[item.id] ? `<p>Playbook do equipamento ou tema: ${PLAYBOOKS[item.id].map(([id, nome]) => `<a href="/playbooks-de-ativo/#${id}">${nome}</a>`).join(" · ")}</p>` : ""}
    ${relatedHtml(relatedGroups)}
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

// ---------- Indicadores ----------

const DAY_MS = 86400000;
function daysUntil(isoDate) {   // dias inteiros entre hoje e a data (negativo = já passou)
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((Date.parse(isoDate + "T00:00:00") - today) / DAY_MS);
}
const formatDate = iso => iso.split("-").reverse().join("/");
function deadlineText(item) {
  const text = formatDate(item.deadline);
  return !CLOSED_STATUSES.has(item.status) && daysUntil(item.deadline) < 0 ? text + " (vencido)" : text;
}

const SITUATION_SEGMENTS = [
  { css: "open", label: "Aberto ou em andamento", test: item => OPEN_STATUSES.has(item.status) },
  { css: "closed", label: "Encerrado ou resolvido", test: item => CLOSED_STATUSES.has(item.status) },
  { css: "none", label: NO_STATUS, test: item => item.status === NO_STATUS },
];
const ADHERENCE_SEGMENTS = [
  { css: "alta", label: "Alta", test: item => item.adherence === "Alta" },
  { css: "media", label: "Média", test: item => item.adherence === "Média" },
  { css: "baixa", label: "Baixa", test: item => item.adherence === "Baixa" },
  { css: "fora", label: "Fora do setor", test: item => item.adherence === "Fora do setor" },
];

function barChartHtml(title, segments, base, maxTotal) {
  const legend = segments.map(seg => `<span><i class="seg ${seg.css}"></i>${seg.label}</span>`).join("");
  const rows = hubs.map(hub => {
    const inHub = base.filter(item => item.macro === hub.name);
    const counts = segments.map(seg => inHub.filter(seg.test).length);
    const description = `${hub.name}: ${inHub.length} problemas. `
      + segments.map((seg, index) => `${seg.label}: ${counts[index]}`).join("; ");
    const active = filters.macro === hub.name;
    const bars = segments.map((seg, index) =>
      `<span class="seg ${seg.css}" style="width:${maxTotal ? counts[index] / maxTotal * 100 : 0}%"></span>`).join("");
    return `<button class="bar-row${active ? " active" : ""}" data-macro="${escapeHtml(hub.name)}" aria-pressed="${active}" aria-label="${escapeHtml(description)}">
      <span class="bar-name" title="${escapeHtml(hub.name)}">${escapeHtml(hub.name)}</span>
      <span class="bar-track">${bars}</span><span class="bar-total">${inHub.length}</span></button>`;
  }).join("");
  return `<section class="chart"><h3>${title}</h3><div class="legend">${legend}</div>${rows}</section>`;
}

function renderIndicators() {
  if (!el.indicators || !hubs.length) return;
  const scoped = items.filter(item => matchesFilters(item));
  const base = items.filter(item => matchesFilters(item, "macro"));   // barras mostram todas as macroáreas
  const maxTotal = Math.max(0, ...hubs.map(hub => base.filter(item => item.macro === hub.name).length));
  const open = scoped.filter(item => OPEN_STATUSES.has(item.status)).length;
  const high = scoped.filter(item => item.adherence === "Alta").length;
  const soon = scoped.filter(item => item.deadline && !CLOSED_STATUSES.has(item.status)
    && daysUntil(item.deadline) >= 0 && daysUntil(item.deadline) <= DEADLINE_WINDOW_DAYS).length;
  const kpi = (value, label) => `<div class="kpi"><b>${value}</b><span>${label}</span></div>`;
  el.indicators.innerHTML = `
    <div class="kpis" aria-live="polite">${kpi(open, "abertos ou em andamento")}${kpi(high, "de alta aderência")}${kpi(soon, `com prazo em ${DEADLINE_WINDOW_DAYS} dias`)}</div>
    <p class="scope">${scoped.length} de ${items.length} problemas nos filtros atuais. <button id="see-list" class="link">Ver a lista</button></p>
    ${barChartHtml("Situação por macroárea", SITUATION_SEGMENTS, base, maxTotal)}
    ${barChartHtml("Aderência à petroquímica por macroárea", ADHERENCE_SEGMENTS, base, maxTotal)}
    <p class="note">Toque numa macroárea para filtrar; toque de novo para limpar. "Sem situação" são itens de demanda, ideia, solução de estudante ou pesquisa, que não têm chamada aberta ou encerrada.</p>`;
  el.indicators.querySelectorAll(".bar-row").forEach(row => { row.onclick = () => toggleMacroFilter(row.dataset.macro); });
  $("#see-list").onclick = () => el.tabList.click();
}

// ---------- Controles e abas ----------

function showTab(name) {   // só tem efeito visual no celular (ver style.css)
  document.body.dataset.view = name;
  el.tabIndicators.setAttribute("aria-selected", name === "indicators");
  el.tabGraph.setAttribute("aria-selected", name === "graph");
  el.tabList.setAttribute("aria-selected", name === "list");
  [["indicators", el.tabIndicators], ["graph", el.tabGraph], ["list", el.tabList]]
    .forEach(([nome, tab]) => { tab.tabIndex = nome === name ? 0 : -1; });   // só a aba ativa entra na ordem do Tab; as setas movem entre as abas
  if (name === "indicators") renderIndicators();
  if (name === "graph") { fitView(); drawGraph(); }
}

// Padrão WAI-ARIA de abas: setas esquerda/direita, Home e End movem e ativam a aba.
function bindTabKeys() {
  const tabs = [el.tabIndicators, el.tabGraph, el.tabList];
  const names = ["indicators", "graph", "list"];
  tabs.forEach((tab, i) => {
    tab.onkeydown = event => {
      const last = tabs.length - 1;
      let next = null;
      if (event.key === "ArrowRight") next = i === last ? 0 : i + 1;
      else if (event.key === "ArrowLeft") next = i === 0 ? last : i - 1;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = last;
      if (next === null) return;
      event.preventDefault();
      showTab(names[next]);
      tabs[next].focus();
    };
  });
}

function bindControls() {
  el.search.oninput = event => { filters.text = event.target.value; applyFilters(); };
  el.macro.onchange = event => { filters.macro = event.target.value; applyFilters(); };
  el.adherence.onchange = event => { filters.adherence = event.target.value; applyFilters(); };
  el.status.onchange = event => { filters.status = event.target.value; applyFilters(); };
  el.tabIndicators.onclick = () => showTab("indicators");
  el.tabGraph.onclick = () => showTab("graph");
  el.tabList.onclick = () => showTab("list");
  bindTabKeys();
  bindGraphEvents();

  new ResizeObserver(() => {
    if (canvasWidth && el.graphBox.clientWidth) { fitView(); drawGraph(); }
  }).observe(el.graphBox);
}
