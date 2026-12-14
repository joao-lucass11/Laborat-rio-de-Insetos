// =========================================================
// ESTADO GLOBAL DO PAINEL OPERACIONAL
// =========================================================

let dadosColetas = [];
let dadosInsetos = [];
let dadosPesquisas = [];
let dadosPesquisaInsetos = [];
let usuarioAtual = null;

function escaparHTML(texto) {
    if (texto === null || texto === undefined) return "";
    return String(texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function mostrarToast(mensagem) {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = mensagem;
    toast.hidden = false;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
        toast.hidden = true;
    }, 3200);
}

function formatarData(dataISO) {
    if (!dataISO) return "—";
    const partes = String(dataISO).split("T")[0].split("-");
    if (partes.length !== 3) return dataISO;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function classeBadgeConservacao(estado) {
    if (estado === "Montado" || estado === "Montado a seco") return "badge-ouro";
    return "badge-verde";
}

function preencherPadroesFormularios() {
    const hoje = new Date().toISOString().split("T")[0];
    const meta = usuarioAtual?.user_metadata || {};

    const inputColData = document.getElementById("col-data");
    const inputPesData = document.getElementById("pes-data");
    const inputPesquisador = document.getElementById("pes-pesquisador");
    const inputColEquipe = document.getElementById("col-equipe");

    if (inputColData) inputColData.value = hoje;
    if (inputPesData) inputPesData.value = hoje;
    if (inputPesquisador && meta.nome) inputPesquisador.value = meta.nome;
    if (inputColEquipe && meta.vinculo && meta.perfil === "coletor") {
        inputColEquipe.value = meta.vinculo;
    }
}

// =========================================================
// 1. PROTEÇÃO DE ROTA (getSession) & PERFIL DO INTEGRANTE
// =========================================================

async function verificarSessao() {
    if (typeof supabaseClient === "undefined") {
        alert("Erro: supabase.js não foi carregado.");
        return;
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (error || !data.session) {
        window.location.href = "login.html";
        return;
    }

    usuarioAtual = data.session.user;
    const meta = usuarioAtual.user_metadata || {};
    const nome = meta.nome || usuarioAtual.email.split("@")[0];
    const perfil = meta.perfil === "pesquisador" ? "Pesquisador(a)" : "Coletor(a) de Campo";
    const vinculo = meta.vinculo ? ` · ${meta.vinculo}` : "";

    document.getElementById("usuario-nome").textContent = nome;
    document.getElementById("usuario-cargo").textContent = `${perfil}${vinculo}`;

    const iniciais = nome
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join("");
    document.getElementById("usuario-avatar").textContent = iniciais || "EL";

    preencherPadroesFormularios();
    await carregarTodosDados();
}

document.getElementById("btn-sair").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "index.html";
});

// =========================================================
// 2. NAVEGAÇÃO ENTRE AS 6 ABAS & MODAIS
// =========================================================

function ativarAba(nomeView) {
    document.querySelectorAll(".side-item").forEach((btn) => {
        btn.classList.toggle("ativo", btn.dataset.view === nomeView);
    });

    document.querySelectorAll(".view-secao").forEach((secao) => {
        const ativa = secao.id === `view-${nomeView}`;
        secao.hidden = !ativa;
        secao.classList.toggle("ativa", ativa);
    });

    document.getElementById("sidebar").classList.remove("aberto");
}

document.querySelectorAll(".side-item").forEach((btn) => {
    btn.addEventListener("click", () => ativarAba(btn.dataset.view));
});

document.querySelectorAll("[data-goto-view]").forEach((btn) => {
    btn.addEventListener("click", () => ativarAba(btn.dataset.gotoView));
});

document.getElementById("btn-mobile-menu").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("aberto");
});

document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
        const modal = document.getElementById(btn.dataset.openModal);
        if (modal) modal.hidden = false;
    });
});

document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
        const modal = document.getElementById(btn.dataset.closeModal);
        if (modal) modal.hidden = true;
    });
});

// =========================================================
// 3. SINCRONIZAÇÃO COM O SUPABASE
// =========================================================

async function carregarTodosDados() {
    const statusEl = document.getElementById("status-banco");

    const [resColetas, resInsetos, resPesquisas, resVinculos] = await Promise.all([
        supabaseClient.from("coletas").select("*").order("id", { ascending: false }),
        supabaseClient.from("insetos").select("*").order("id", { ascending: false }),
        supabaseClient.from("pesquisas").select("*").order("id", { ascending: false }),
        supabaseClient.from("pesquisa_insetos").select("*").order("id", { ascending: true })
    ]);

    if (resColetas.error || resInsetos.error || resPesquisas.error) {
        statusEl.textContent = "● Erro de Conexão";
        statusEl.style.color = "#FCA5A5";
        return;
    }

    statusEl.textContent = "● Banco Ativo";
    statusEl.style.color = "#34D399";

    dadosColetas = resColetas.data || [];
    dadosInsetos = resInsetos.data || [];
    dadosPesquisas = resPesquisas.data || [];
    dadosPesquisaInsetos = resVinculos.data || [];

    atualizarSelects();
    renderizarDashboard();
    renderizarColetas();
    renderizarInsetos();
    renderizarTaxonomia();
    renderizarPesquisas();
    renderizarLocalizacoes();
}

function atualizarSelects() {
    const selectColeta = document.getElementById("ins-coleta");
    if (selectColeta) {
        selectColeta.innerHTML =
            `<option value="">Sem vínculo específico</option>` +
            dadosColetas
                .map(
                    (c) =>
                        `<option value="${c.id}">#COL-${String(c.id).padStart(3, "0")} · ${escaparHTML(c.bioma)} (${escaparHTML(c.area)})</option>`
                )
                .join("");
    }

    const selectInsetoVinculo = document.getElementById("vinc-inseto-id");
    if (selectInsetoVinculo) {
        if (!dadosInsetos.length) {
            selectInsetoVinculo.innerHTML = `<option value="">Cadastre um inseto primeiro</option>`;
        } else {
            selectInsetoVinculo.innerHTML = dadosInsetos
                .map(
                    (ins) =>
                        `<option value="${ins.id}">${escaparHTML(ins.nome_popular)} (${escaparHTML(ins.nome_cientifico)})</option>`
                )
                .join("");
        }
    }
}

// =========================================================
// 4. ABA 1: DASHBOARD (VISÃO GERAL)
// =========================================================

function renderizarDashboard() {
    document.getElementById("kpi-coletas").textContent = dadosColetas.length;
    const hoje = new Date();
    const seteDiasAtras = new Date(hoje.getTime() - 7 * 24 * 60 * 60 * 1000);
    const recentes = dadosColetas.filter((c) => c.created_at && new Date(c.created_at) >= seteDiasAtras).length;
    document.getElementById("kpi-coletas-sub").textContent =
        recentes > 0 ? `+${recentes} esta semana` : `${dadosColetas.length} registrada(s)`;

    document.getElementById("kpi-insetos").textContent = dadosInsetos.length;
    const especiesUnicas = new Set(dadosInsetos.map((i) => i.nome_cientifico)).size;
    document.getElementById("kpi-insetos-sub").textContent = `${especiesUnicas} espécie(s) catalogada(s)`;

    const ordensUnicas = [...new Set(dadosInsetos.map((i) => i.ordem).filter(Boolean))];
    document.getElementById("kpi-ordens").textContent = ordensUnicas.length;
    document.getElementById("kpi-ordens-sub").textContent = ordensUnicas.length
        ? ordensUnicas.slice(0, 2).join(", ") + (ordensUnicas.length > 2 ? "..." : "")
        : "Nenhuma ordem";

    document.getElementById("kpi-pesquisas").textContent = dadosPesquisas.length;
    const emAndamento = dadosPesquisas.filter((p) => p.status === "Em andamento").length;
    document.getElementById("kpi-pesquisas-sub").textContent = `${emAndamento} em andamento`;

    const containerEspecimes = document.getElementById("lista-ultimos-especimes");
    if (!dadosInsetos.length) {
        containerEspecimes.innerHTML = `<p class="estado-vazio">Nenhum espécime catalogado ainda.</p>`;
    } else {
        containerEspecimes.innerHTML = dadosInsetos
            .slice(0, 4)
            .map((ins) => {
                const badgeClass = classeBadgeConservacao(ins.estado_conservacao);
                return `
                    <div class="especime-row">
                        <div>
                            <strong>${escaparHTML(ins.nome_popular)}</strong>
                            <span><em>${escaparHTML(ins.nome_cientifico)}</em> · ${escaparHTML(ins.ordem)}</span>
                        </div>
                        <span class="badge-estado ${badgeClass}">${escaparHTML(ins.estado_conservacao)}</span>
                    </div>
                `;
            })
            .join("");
    }

    const containerBiomas = document.getElementById("lista-biomas");
    if (!dadosColetas.length) {
        containerBiomas.innerHTML = `<p class="estado-vazio">Registre coletas para visualizar a distribuição por bioma.</p>`;
    } else {
        const contagem = {};
        dadosColetas.forEach((c) => {
            contagem[c.bioma] = (contagem[c.bioma] || 0) + 1;
        });

        const total = dadosColetas.length;
        const ordenados = Object.entries(contagem).sort((a, b) => b[1] - a[1]);

        containerBiomas.innerHTML = ordenados
            .map(([bioma, qtd]) => {
                const pct = Math.round((qtd / total) * 100);
                return `
                    <div class="bioma-item">
                        <div class="bioma-item-topo">
                            <span>${escaparHTML(bioma)}</span>
                            <strong>${pct}%</strong>
                        </div>
                        <div class="barra-trilha">
                            <div class="barra-preenchimento" style="width: ${pct}%"></div>
                        </div>
                    </div>
                `;
            })
            .join("");
    }
}

// =========================================================
// 5. ABA 2: COLETAS EM CAMPO
// =========================================================

function renderizarColetas() {
    const termo = (document.getElementById("busca-coletas")?.value || "").toLowerCase();
    const tbody = document.getElementById("tbody-coletas");

    const filtradas = dadosColetas.filter((c) =>
        [c.bioma, c.area, c.municipio, c.equipe, c.metodo_captura, c.observacoes].some((campo) =>
            (campo || "").toLowerCase().includes(termo)
        )
    );

    if (!filtradas.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="estado-vazio">Nenhuma coleta encontrada.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtradas
        .map(
            (c) => `
            <tr>
                <td style="font-family:var(--font-mono); color:var(--gold-light);"><strong>#COL-${String(c.id).padStart(3, "0")}</strong></td>
                <td>
                    <strong>${escaparHTML(c.bioma)}</strong> · ${escaparHTML(c.area)}
                    ${c.observacoes ? `<span class="obs-sub">${escaparHTML(c.observacoes)}</span>` : ""}
                </td>
                <td>${escaparHTML(c.municipio)}</td>
                <td style="font-family:var(--font-mono); font-size:12.5px;">${escaparHTML(c.coordenadas || "—")} ${c.altitude ? `· ${escaparHTML(c.altitude)}` : ""}</td>
                <td>${escaparHTML(c.metodo_captura)}</td>
                <td>${escaparHTML(c.equipe)}</td>
                <td style="font-family:var(--font-mono); font-size:12.5px;">${formatarData(c.data_coleta)}${c.horario_coleta ? ` · ${escaparHTML(c.horario_coleta.slice(0, 5))}` : ""}</td>
                <td>
                    <button type="button" class="btn-excluir" title="Excluir coleta" onclick="excluirRegistro('coletas', ${c.id})">
                        <span class="material-symbols-outlined">delete</span>
                    </button>
                </td>
            </tr>
        `
        )
        .join("");
}

document.getElementById("busca-coletas")?.addEventListener("input", renderizarColetas);

// =========================================================
// 6. ABA 3: INSETOS & CURADORIA
// =========================================================

function renderizarInsetos() {
    const termo = (document.getElementById("busca-insetos")?.value || "").toLowerCase();
    const estadoFiltro = document.getElementById("filtro-conservacao")?.value || "";
    const tbody = document.getElementById("tbody-insetos");

    const filtrados = dadosInsetos.filter((ins) => {
        const bateTexto = [ins.nome_popular, ins.nome_cientifico, ins.ordem, ins.familia, ins.genero, ins.observacoes].some(
            (campo) => (campo || "").toLowerCase().includes(termo)
        );
        const bateEstado = !estadoFiltro || ins.estado_conservacao === estadoFiltro;
        return bateTexto && bateEstado;
    });

    if (!filtrados.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="estado-vazio">Nenhum espécime encontrado.</td></tr>`;
        return;
    }

    const opcoesEstado = ["Vivo", "Preservado", "Montado", "Fixado em álcool", "Montado a seco"];

    tbody.innerHTML = filtrados
        .map((ins) => {
            const coletaRef = ins.coleta_id ? `#COL-${String(ins.coleta_id).padStart(3, "0")}` : "—";
            return `
                <tr>
                    <td>
                        <strong>${escaparHTML(ins.nome_popular)}</strong><br>
                        <small><em>${escaparHTML(ins.nome_cientifico)}</em></small>
                        ${ins.observacoes ? `<span class="obs-sub">${escaparHTML(ins.observacoes)}</span>` : ""}
                    </td>
                    <td><strong>${escaparHTML(ins.ordem)}</strong><br><small>${escaparHTML(ins.familia)}</small></td>
                    <td>${escaparHTML(ins.genero || "—")} ${escaparHTML(ins.especie || "")}</td>
                    <td style="font-family:var(--font-mono); color:var(--gold-light);"><strong>${coletaRef}</strong></td>
                    <td>
                        <select class="select-inline" aria-label="Alterar conservação" onchange="atualizarConservacao(${ins.id}, this.value)">
                            ${opcoesEstado
                                .map(
                                    (est) =>
                                        `<option value="${est}" ${ins.estado_conservacao === est ? "selected" : ""}>${est}</option>`
                                )
                                .join("")}
                        </select>
                    </td>
                    <td>
                        <button type="button" class="btn-excluir" title="Excluir espécime" onclick="excluirRegistro('insetos', ${ins.id})">
                            <span class="material-symbols-outlined">delete</span>
                        </button>
                    </td>
                </tr>
            `;
        })
        .join("");
}

document.getElementById("busca-insetos")?.addEventListener("input", renderizarInsetos);
document.getElementById("filtro-conservacao")?.addEventListener("change", renderizarInsetos);

window.atualizarConservacao = async function (id, novoEstado) {
    const { error } = await supabaseClient
        .from("insetos")
        .update({ estado_conservacao: novoEstado })
        .eq("id", id);

    if (error) {
        mostrarToast("Erro ao atualizar estado: " + error.message);
        return;
    }

    mostrarToast(`Conservação atualizada para "${novoEstado}".`);
    await carregarTodosDados();
};

// =========================================================
// 7. ABA 4: CATALOGAÇÃO TAXONÔMICA
// =========================================================

function renderizarTaxonomia() {
    const grid = document.getElementById("grid-taxonomia");
    const termo = (document.getElementById("busca-taxonomia")?.value || "").toLowerCase();

    const filtrados = dadosInsetos.filter((ins) =>
        [ins.ordem, ins.familia, ins.genero, ins.especie, ins.nome_popular, ins.nome_cientifico].some((c) =>
            (c || "").toLowerCase().includes(termo)
        )
    );

    if (!filtrados.length) {
        grid.innerHTML = `<p class="estado-vazio">Nenhum táxon encontrado para o filtro informado.</p>`;
        return;
    }

    const porOrdem = {};
    filtrados.forEach((ins) => {
        const ordem = ins.ordem || "Sem Ordem";
        if (!porOrdem[ordem]) porOrdem[ordem] = [];
        porOrdem[ordem].push(ins);
    });

    grid.innerHTML = Object.entries(porOrdem)
        .map(
            ([ordem, lista]) => `
            <article class="card-modulo">
                <div class="card-modulo-topo">
                    <div>
                        <small style="font-weight:700; color:#E5B94C; font-size:10.5px; letter-spacing:0.08em;">ORDEM TAXONÔMICA</small>
                        <h3>${escaparHTML(ordem)}</h3>
                    </div>
                    <span class="badge-estado badge-ouro">${lista.length} exemplar(es)</span>
                </div>
                <ul class="taxon-lista">
                    ${lista
                        .map(
                            (ins) => `
                        <li>
                            <strong>${escaparHTML(ins.familia)}</strong> ·
                            <em>${escaparHTML(ins.nome_cientifico)}</em> (${escaparHTML(ins.nome_popular)})
                        </li>
                    `
                        )
                        .join("")}
                </ul>
            </article>
        `
        )
        .join("");
}

document.getElementById("busca-taxonomia")?.addEventListener("input", renderizarTaxonomia);

// =========================================================
// 8. ABA 5: PESQUISAS & ESPÉCIMES VINCULADOS
// =========================================================

function renderizarPesquisas() {
    const grid = document.getElementById("grid-pesquisas");
    if (!dadosPesquisas.length) {
        grid.innerHTML = `<p class="estado-vazio">Nenhuma pesquisa registrada ainda.</p>`;
        return;
    }

    grid.innerHTML = dadosPesquisas
        .map((pes) => {
            const concluido = pes.status === "Concluído";
            const proximoStatus = concluido ? "Em andamento" : "Concluído";
            const tags = (pes.tags || "")
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean);

            const vinculos = dadosPesquisaInsetos.filter((v) => v.pesquisa_id === pes.id);

            return `
                <article class="card-modulo dourado">
                    <div class="card-modulo-topo">
                        <div>
                            <small style="font-family:var(--font-mono); font-weight:600; color:#E5B94C; font-size:11px;">
                                FICHA DE PESQUISA · #PES-${String(pes.id).padStart(3, "0")}
                            </small>
                            <h3>${escaparHTML(pes.titulo)}</h3>
                            <small style="color:#A1A6B5;">${escaparHTML(pes.area_tematica || "Entomologia")}</small>
                        </div>
                        <span class="badge-estado ${concluido ? "badge-ouro" : "badge-verde"}">
                            ${escaparHTML(pes.status)}
                        </span>
                    </div>

                    <div class="pesquisa-meta">
                        <div>
                            <span>Pesquisador(a)</span>
                            <strong>${escaparHTML(pes.pesquisador)}</strong>
                        </div>
                        <div>
                            <span>Data da Análise</span>
                            <strong style="font-family:var(--font-mono);">${formatarData(pes.data_analise)}</strong>
                        </div>
                    </div>

                    <p class="pesquisa-texto"><strong>Objetivo:</strong> ${escaparHTML(pes.objetivo)}</p>
                    ${pes.resultado ? `<p class="pesquisa-texto"><strong>Resultado:</strong> ${escaparHTML(pes.resultado)}</p>` : ""}

                    <div class="vinculos-box">
                        <div class="vinculos-topo">
                            <span>Espécimes Analisados (${vinculos.length})</span>
                            <button type="button" class="btn-mini-gold" onclick="abrirModalVinculo(${pes.id}, '${escaparHTML(pes.titulo)}')">
                                + Vincular Espécime
                            </button>
                        </div>
                        ${
                            vinculos.length
                                ? vinculos
                                      .map((v) => {
                                          const ins = dadosInsetos.find((i) => i.id === v.inseto_id);
                                          const nomeIns = ins
                                              ? `${ins.nome_popular} (${ins.nome_cientifico})`
                                              : `Espécime #${v.inseto_id}`;
                                          return `
                                              <div class="vinculo-item">
                                                  <div>
                                                      <strong>${escaparHTML(nomeIns)}</strong>
                                                      <p>${escaparHTML(v.nota_analise || "Sem nota específica.")}</p>
                                                  </div>
                                                  <button type="button" class="btn-excluir" title="Remover vínculo" onclick="excluirRegistro('pesquisa_insetos', ${v.id})">
                                                      <span class="material-symbols-outlined">close</span>
                                                  </button>
                                              </div>
                                          `;
                                      })
                                      .join("")
                                : `<small style="color:#A1A6B5;">Nenhum espécime vinculado a este estudo ainda.</small>`
                        }
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:auto; padding-top:12px; border-top:1px solid rgba(255,255,255,0.07); flex-wrap:wrap;">
                        <div class="tags-wrap">
                            ${tags.map((t) => `<span class="tag-pill">${escaparHTML(t)}</span>`).join("")}
                        </div>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <button type="button" class="btn-status-toggle" onclick="alternarStatusPesquisa(${pes.id}, '${proximoStatus}')">
                                Marcar como ${proximoStatus}
                            </button>
                            <button type="button" class="btn-excluir" title="Excluir pesquisa" onclick="excluirRegistro('pesquisas', ${pes.id})">
                                <span class="material-symbols-outlined">delete</span>
                            </button>
                        </div>
                    </div>
                </article>
            `;
        })
        .join("");
}

window.abrirModalVinculo = function (pesquisaId, tituloPesquisa) {
    if (!dadosInsetos.length) {
        mostrarToast("Cadastre ao menos um inseto antes de vincular à pesquisa.");
        return;
    }
    document.getElementById("vinc-pesquisa-id").value = pesquisaId;
    document.getElementById("titulo-modal-vinculo").textContent = `Vincular Espécime · ${tituloPesquisa}`;
    document.getElementById("modal-vincular-inseto").hidden = false;
};

window.alternarStatusPesquisa = async function (id, novoStatus) {
    const { error } = await supabaseClient.from("pesquisas").update({ status: novoStatus }).eq("id", id);
    if (error) {
        mostrarToast("Erro ao atualizar pesquisa: " + error.message);
        return;
    }
    mostrarToast(`Pesquisa marcada como "${novoStatus}".`);
    await carregarTodosDados();
};

// =========================================================
// 9. ABA 6: LOCALIZAÇÕES & BIOMAS
// =========================================================

function renderizarLocalizacoes() {
    const grid = document.getElementById("grid-localizacoes");
    if (!dadosColetas.length) {
        grid.innerHTML = `<p class="estado-vazio">Nenhuma localização mapeada ainda.</p>`;
        return;
    }

    const locaisMap = {};
    dadosColetas.forEach((c) => {
        const chave = `${c.bioma}|${c.area}|${c.municipio}`;
        if (!locaisMap[chave]) {
            locaisMap[chave] = {
                bioma: c.bioma,
                area: c.area,
                municipio: c.municipio,
                coordenadas: c.coordenadas,
                altitude: c.altitude,
                coletasIds: [],
                total: 0
            };
        }
        locaisMap[chave].total += 1;
        locaisMap[chave].coletasIds.push(c.id);
    });

    grid.innerHTML = Object.values(locaisMap)
        .map((loc) => {
            const qtdInsetosLocal = dadosInsetos.filter((i) => loc.coletasIds.includes(i.coleta_id)).length;
            return `
                <article class="card-modulo">
                    <div class="card-modulo-topo">
                        <div>
                            <small style="font-weight:700; color:#E5B94C; font-size:10.5px; letter-spacing:0.08em;">${escaparHTML(loc.bioma.toUpperCase())}</small>
                            <h3>${escaparHTML(loc.area)}</h3>
                        </div>
                        <span class="badge-estado badge-ouro">${loc.total} coleta(s)</span>
                    </div>
                    <p style="font-size:13.5px; color:#A1A6B5; line-height:1.7;">
                        <strong style="color:#F8F8FA;">Município:</strong> ${escaparHTML(loc.municipio)}<br>
                        <strong style="color:#F8F8FA;">Coordenadas:</strong> <span style="font-family:var(--font-mono);">${escaparHTML(loc.coordenadas || "Não informadas")}</span><br>
                        <strong style="color:#F8F8FA;">Altitude:</strong> <span style="font-family:var(--font-mono);">${escaparHTML(loc.altitude || "—")}</span><br>
                        <strong style="color:#F8F8FA;">Espécimes coletados no ponto:</strong> ${qtdInsetosLocal}
                    </p>
                </article>
            `;
        })
        .join("");
}

// =========================================================
// 10. FORMULÁRIOS DE INSERÇÃO E EXCLUSÃO NO SUPABASE
// =========================================================

document.getElementById("form-coleta").addEventListener("submit", async (e) => {
    e.preventDefault();
    const novaColeta = {
        bioma: document.getElementById("col-bioma").value,
        area: document.getElementById("col-area").value.trim(),
        municipio: document.getElementById("col-municipio").value.trim(),
        equipe: document.getElementById("col-equipe").value.trim(),
        coordenadas: document.getElementById("col-coordenadas").value.trim() || null,
        altitude: document.getElementById("col-altitude").value.trim() || null,
        metodo_captura: document.getElementById("col-metodo").value.trim(),
        data_coleta: document.getElementById("col-data").value,
        horario_coleta: document.getElementById("col-horario").value || null,
        observacoes: document.getElementById("col-obs").value.trim() || null
    };

    const { error } = await supabaseClient.from("coletas").insert([novaColeta]);
    if (error) {
        mostrarToast("Erro ao salvar coleta: " + error.message);
        return;
    }

    e.target.reset();
    preencherPadroesFormularios();
    document.getElementById("modal-coleta").hidden = true;
    mostrarToast("Coleta registrada com sucesso!");
    await carregarTodosDados();
});

document.getElementById("form-inseto").addEventListener("submit", async (e) => {
    e.preventDefault();
    const coletaVal = document.getElementById("ins-coleta").value;
    const novoInseto = {
        nome_popular: document.getElementById("ins-popular").value.trim(),
        nome_cientifico: document.getElementById("ins-cientifico").value.trim(),
        ordem: document.getElementById("ins-ordem").value.trim(),
        familia: document.getElementById("ins-familia").value.trim(),
        genero: document.getElementById("ins-genero").value.trim() || null,
        especie: document.getElementById("ins-especie").value.trim() || null,
        estado_conservacao: document.getElementById("ins-conservacao").value,
        coleta_id: coletaVal ? Number(coletaVal) : null,
        observacoes: document.getElementById("ins-obs").value.trim() || null
    };

    const { error } = await supabaseClient.from("insetos").insert([novoInseto]);
    if (error) {
        mostrarToast("Erro ao catalogar espécime: " + error.message);
        return;
    }

    e.target.reset();
    document.getElementById("modal-inseto").hidden = true;
    mostrarToast("Espécime catalogado no acervo!");
    await carregarTodosDados();
});

document.getElementById("form-pesquisa").addEventListener("submit", async (e) => {
    e.preventDefault();
    const novaPesquisa = {
        titulo: document.getElementById("pes-titulo").value.trim(),
        pesquisador: document.getElementById("pes-pesquisador").value.trim(),
        area_tematica: document.getElementById("pes-area").value.trim() || null,
        data_analise: document.getElementById("pes-data").value,
        status: document.getElementById("pes-status").value,
        objetivo: document.getElementById("pes-objetivo").value.trim(),
        resultado: document.getElementById("pes-resultado").value.trim() || null,
        tags: document.getElementById("pes-tags").value.trim() || null
    };

    const { error } = await supabaseClient.from("pesquisas").insert([novaPesquisa]);
    if (error) {
        mostrarToast("Erro ao salvar pesquisa: " + error.message);
        return;
    }

    e.target.reset();
    preencherPadroesFormularios();
    document.getElementById("modal-pesquisa").hidden = true;
    mostrarToast("Pesquisa científica registrada!");
    await carregarTodosDados();
});

document.getElementById("form-vincular-inseto").addEventListener("submit", async (e) => {
    e.preventDefault();
    const novoVinculo = {
        pesquisa_id: Number(document.getElementById("vinc-pesquisa-id").value),
        inseto_id: Number(document.getElementById("vinc-inseto-id").value),
        nota_analise: document.getElementById("vinc-nota").value.trim()
    };

    const { error } = await supabaseClient.from("pesquisa_insetos").insert([novoVinculo]);
    if (error) {
        mostrarToast("Erro ao vincular espécime: " + error.message);
        return;
    }

    e.target.reset();
    document.getElementById("modal-vincular-inseto").hidden = true;
    mostrarToast("Espécime associado à pesquisa!");
    await carregarTodosDados();
});

window.excluirRegistro = async function (tabela, id) {
    if (!confirm("Deseja realmente excluir este registro do laboratório?")) return;

    const { error } = await supabaseClient.from(tabela).delete().eq("id", id);
    if (error) {
        mostrarToast("Erro ao excluir: " + error.message);
        return;
    }

    mostrarToast("Registro removido com sucesso.");
    await carregarTodosDados();
};

verificarSessao();