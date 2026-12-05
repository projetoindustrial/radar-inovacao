/* Vitrine de oportunidades — camada editorial independente do grafo. */
(() => {
  const opportunities = [
    {
      id: "petrobras-embrapii-economia-circular",
      kind: "funding",
      status: "open",
      tag: "Financiamento • chamada em andamento",
      amount: "R$ 14,4 milhões",
      amountNote: "R$ 12 mi Petrobras + R$ 2,4 mi Embrapii",
      title: "Economia circular em ativos de petróleo e gás",
      summary: "Desenvolvimento de soluções para reaproveitar materiais, equipamentos e estruturas industriais.",
      deadline: "08/01/2027",
      deadlineNote: "Pré-propostas submetidas por Unidades Embrapii",
      eligibility: "Exige aliança com pelo menos duas Unidades Embrapii e participação de empresa ou startup. Não é inscrição individual.",
      relation: "Desafio relacionado: P-074",
      challenge: "#P-074",
      source: "https://embrapii.org.br/chamadas-publicas/chamada-publica-n02-2026-para-projetos-de-alto-impacto-em-economia-circular/",
      sourceLabel: "Ver chamada oficial",
      sourceName: "Embrapii"
    },
    {
      id: "embrapii-giz-descarbonizacao",
      kind: "funding",
      status: "open",
      tag: "Financiamento • chamada em andamento",
      amount: "Até R$ 81 milhões",
      amountNote: "Recursos não reembolsáveis + contrapartidas",
      title: "Descarbonização de aço e cimento",
      summary: "Apoio a projetos de inovação para reduzir emissões e validar tecnologias em escala industrial.",
      deadline: "29/01/2027",
      deadlineNote: "Submissão pela Unidade Embrapii coordenadora",
      eligibility: "Voltada a siderúrgicas e cimenteiras com unidade industrial no Brasil, em parceria com Unidade Embrapii. Não é uma chamada geral para qualquer setor.",
      relation: "Conexão industrial adjacente ao Radar",
      challenge: "",
      source: "https://www.gov.br/mdic/pt-br/assuntos/noticias/2026/novembro/chamada-publica-destina-ate-r-81-mi-a-projetos-de-descarbonizacao-dos-setores-de-aco-e-cimento",
      sourceLabel: "Ver notícia oficial",
      sourceName: "MDIC"
    },
    {
      id: "gp-senai-2026",
      kind: "prize",
      status: "closed",
      tag: "Competição • edição encerrada",
      amount: "Troféus, medalhas e prêmio surpresa",
      amountNote: "Sem valor em dinheiro informado na página oficial",
      title: "Grand Prix SENAI de Inovação 2026",
      summary: "Competição estudantil com desafios reais de empresas, incluindo descarbonização e eficiência energética.",
      deadline: "Edição realizada em abril/maio de 2026",
      deadlineNote: "Inscrições encerradas",
      eligibility: "Estudantes a partir de 15 anos, matriculados em instituições elegíveis; equipes de 4 a 5 alunos.",
      relation: "Desafio relacionado: P-075",
      challenge: "#P-075",
      source: "https://senai.portaldaindustria.com.br/gp-senai-de-inovacao",
      sourceLabel: "Ver página oficial",
      sourceName: "SENAI"
    }
  ];

  const esc = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);

  function card(item) {
    const statusClass = item.status === "open" ? "is-open" : "is-closed";
    const challenge = item.challenge
      ? '<a class="opportunity-challenge" href="' + esc(item.challenge) + '">' + esc(item.relation) + '</a>'
      : '<span class="opportunity-challenge">' + esc(item.relation) + '</span>';
    return '<article class="opportunity-card ' + statusClass + '" data-kind="' + esc(item.kind) + '" data-status="' + esc(item.status) + '">' +
      '<div class="opportunity-card-top"><span class="opportunity-tag">' + esc(item.tag) + '</span><span class="opportunity-source">' + esc(item.sourceName) + '</span></div>' +
      '<div class="opportunity-amount">' + esc(item.amount) + '</div>' +
      '<div class="opportunity-amount-note">' + esc(item.amountNote) + '</div>' +
      '<h3>' + esc(item.title) + '</h3>' +
      '<p class="opportunity-summary">' + esc(item.summary) + '</p>' +
      '<div class="opportunity-deadline"><strong>' + esc(item.deadline) + '</strong><span>' + esc(item.deadlineNote) + '</span></div>' +
      '<p class="opportunity-eligibility">' + esc(item.eligibility) + '</p>' +
      challenge +
      '<a class="opportunity-link" href="' + esc(item.source) + '" target="_blank" rel="noopener noreferrer">' + esc(item.sourceLabel) + ' ↗</a>' +
      '</article>';
  }

  function mount() {
    const header = document.querySelector("header");
    if (!header || document.querySelector("#opportunities")) return;
    const section = document.createElement("section");
    section.id = "opportunities";
    section.className = "opportunities";
    section.setAttribute("aria-labelledby", "opportunities-title");
    section.innerHTML =
      '<div class="opportunities-heading">' +
        '<div><p class="eyebrow">NOVA CAMADA DO RADAR</p><h2 id="opportunities-title">Oportunidades que podem acelerar uma solução</h2>' +
        '<p>Financiamentos, chamadas e competições conectados a desafios reais da indústria.</p></div>' +
        '<div class="opportunity-filters" role="group" aria-label="Filtrar oportunidades">' +
          '<button type="button" class="active" data-filter="all" aria-pressed="true">Todas</button>' +
          '<button type="button" data-filter="funding" aria-pressed="false">Financiamento</button>' +
          '<button type="button" data-filter="prize" aria-pressed="false">Prêmios e competições</button>' +
        '</div>' +
      '</div>' +
      '<div class="opportunity-grid">' + opportunities.map(card).join("") + '</div>' +
      '<p class="opportunities-note">Valores representam o orçamento total anunciado para cada chamada, não prêmios individuais nem recursos garantidos. Confira elegibilidade, regras e situação diretamente na fonte oficial. Última conferência editorial: 05/12/2026.</p>';
    header.insertAdjacentElement("afterend", section);

    section.querySelectorAll("[data-filter]").forEach(button => {
      button.addEventListener("click", () => {
        const filter = button.dataset.filter;
        section.querySelectorAll("[data-filter]").forEach(other => {
          const active = other === button;
          other.classList.toggle("active", active);
          other.setAttribute("aria-pressed", String(active));
        });
        section.querySelectorAll(".opportunity-card").forEach(article => {
          article.hidden = filter !== "all" && article.dataset.kind !== filter;
        });
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
})();
