// modulos/rpg/exploracao.js
// !rpg explorar [região]  → parte numa expedição (gasta energia, leva tempo)
// !rpg coletar            → recolhe o que a expedição rendeu
//
// Sem sorte. O rendimento é calculado por fórmula:
//   eficiência = soma dos atributos ÷ perigo da região (limitada a 0,5–1,5)
//   auxiliares = 4 × eficiência × rendimento do dia, repartidos entre os 3 do tier
//   garantia   = a cada 4 expedições "completas" na mesma região cai 1 ingrediente
//                PRINCIPAL do seu caminho (expedição com eficiência < 1 conta meia;
//                o rendimento reduzido do dia/instabilidade também reduz o progresso)
//
// Dados da região: dados/<universo>_mundo.js. Materiais: módulo de avanço do universo.

const Universos = require('./universos');
const Progressao = require('./progressao');
const Jogador = require('./jogador');

const CFG = {
    aux_base: 4,           // auxiliares por expedição com eficiência 1 e rendimento 1
    pity_limite: 4,        // expedições completas para garantir o ingrediente principal
    moeda_base: 5,         // × tier × eficiência × rendimento
    ded_base: 4            // + tier
};

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function dadosDoMundo(universoId) {
    const mundo = Universos.carregarDados(universoId, 'mundo');
    const pocoes = Universos.carregarDados(universoId, 'pocoes');
    if (!mundo || !Array.isArray(mundo.regioes) || !pocoes || !pocoes.ingredientes) return null;
    return { mundo, pocoes };
}

function somaAtributos(p) {
    return Jogador.somaAtributos(p);
}

function eficienciaNa(p, regiao) {
    return Math.min(1.5, Math.max(0.5, somaAtributos(p) / regiao.perigo));
}

function acharRegiao(texto, regioes) {
    const t = semAcento(texto);
    if (!t) return null;
    if (/^\d+$/.test(t)) return regioes[parseInt(t, 10) - 1] || null;
    const palavras = t.split(/\s+/);
    return regioes.find(r => r.id === t || semAcento(r.nome).includes(t))
        || regioes.find(r => palavras.every(w => semAcento(r.nome).includes(w)))
        || null;
}

function custoTexto(universo, custo) {
    return Object.keys(custo).map(chave => {
        const def = universo.energias.find(e => e.chave === chave);
        return `${def.emoji}${custo[chave]}`;
    }).join(' ');
}

function energiaFaltando(p, universo, custo) {
    const faltas = [];
    Object.keys(custo).forEach(chave => {
        const def = universo.energias.find(e => e.chave === chave);
        const atual = (p.energias && p.energias[chave]) || 0;
        if (atual < custo[chave]) faltas.push(`${def.emoji} ${def.nome}: ${Math.floor(atual)}/${custo[chave]}`);
    });
    return faltas;
}

// ── Listagem ────────────────────────────────────────────────────

function listarRegioes(ctx, dados) {
    const { personagem: p, universo, universoId } = ctx;
    let t = '🗺️ *REGIÕES PARA EXPLORAR*\n';
    dados.mundo.regioes.forEach((r, i) => {
        const liberada = (p.patamar || 0) >= r.min_patamar;
        t += `\n*${i + 1}. ${r.emoji} ${r.nome}*\n`;
        if (!liberada) {
            t += `   🔒 exige ${Universos.rotuloPatamar(universoId, { patamar: r.min_patamar, caminho: p.caminho })}\n`;
            return;
        }
        t += `   _${r.cena}_\n`;
        t += `   ⏱️ ${r.duracao_min} min · custo ${custoTexto(universo, r.custo)} · ${Number(universoId) === 2 ? 'materiais' : 'ingredientes'} tier ${r.tier}\n`;
        t += `   📈 Eficiência: *${Math.round(eficienciaNa(p, r) * 100)}%* (perigo ${r.perigo})\n`;
    });
    t += '\nPara partir: *!rpg explorar [número]* · Ao voltar: *!rpg coletar*';
    return t;
}

// ── !rpg explorar ───────────────────────────────────────────────

async function cmdExplorar(ctx, args, dados) {
    const { personagem: p, universo, universoId, db, salvarDB, responder } = ctx;
    const agora = Date.now();
    Progressao.garantirProgressao(p);

    if (Progressao.semControle(p, agora) > 0) return responder(Progressao.avisoSemControle(p, agora));

    // expedição em andamento
    if (p.exploracao_ativa) {
        const regiaoAtiva = dados.mundo.regioes.find(r => r.id === p.exploracao_ativa.regiao);
        const nome = regiaoAtiva ? `${regiaoAtiva.emoji} ${regiaoAtiva.nome}` : 'uma região distante';
        const falta = p.exploracao_ativa.fim - agora;
        if (falta > 0) return responder(`🧭 Você está explorando *${nome}*.\n⏳ Faltam *${Progressao.fmtTempo(falta)}* para poder coletar.`);
        return responder(`🧭 Sua expedição a *${nome}* terminou! Use *!rpg coletar* para recolher o que encontrou.`);
    }

    if (!args[0]) return responder(listarRegioes(ctx, dados));

    const regiao = acharRegiao(args.join(' '), dados.mundo.regioes);
    if (!regiao) return responder('❓ Não encontrei essa região. Veja a lista com *!rpg explorar*.');

    if ((p.patamar || 0) < regiao.min_patamar) {
        return responder(`🔒 *${regiao.nome}* é perigosa demais para você. Exige *${Universos.rotuloPatamar(universoId, { patamar: regiao.min_patamar, caminho: p.caminho })}*.`);
    }

    const faltas = energiaFaltando(p, universo, regiao.custo);
    if (faltas.length) {
        return responder(`😮‍💨 Você não tem energia para essa expedição.\n${faltas.join('\n')}\n\nDescanse um pouco — as energias voltam com o tempo.`);
    }

    Object.keys(regiao.custo).forEach(chave => {
        p.energias[chave] = Math.max(0, Math.round(((p.energias[chave] || 0) - regiao.custo[chave]) * 100) / 100);
    });
    const eficiencia = eficienciaNa(p, regiao);
    p.exploracao_ativa = { regiao: regiao.id, inicio: agora, fim: agora + regiao.duracao_min * 60 * 1000, eficiencia };
    salvarDB(db);

    return responder(`${regiao.emoji} Você parte rumo a *${regiao.nome}*.\n_${regiao.cena}_\n\n📈 Eficiência: *${Math.round(eficiencia * 100)}%*\n⏳ Volte em *${regiao.duracao_min} min* e use *!rpg coletar*.`);
}

// ── !rpg coletar ────────────────────────────────────────────────

// Reparte `total` auxiliares entre os 3 do tier, girando o início para não favorecer sempre o primeiro.
function repartirAuxiliares(p, tier, total) {
    const ids = [1, 2, 3].map(n => `aux_t${tier}_${n}`);
    const base = Math.floor(total / 3);
    const resto = total % 3;
    const inicio = (p.pity && p.pity.aux_idx) || 0;
    const ganhos = {};
    ids.forEach(id => { ganhos[id] = base; });
    for (let i = 0; i < resto; i++) ganhos[ids[(inicio + i) % 3]] += 1;
    p.pity.aux_idx = (inicio + resto) % 3;
    return ganhos;
}

async function cmdColetar(ctx, dados) {
    const { personagem: p, universo, db, salvarDB, responder } = ctx;
    const agora = Date.now();
    Progressao.garantirProgressao(p);

    if (!p.exploracao_ativa) return responder('🧭 Você não está em nenhuma expedição. Veja as regiões com *!rpg explorar*.');

    const exp = p.exploracao_ativa;
    const regiao = dados.mundo.regioes.find(r => r.id === exp.regiao);
    if (!regiao) { p.exploracao_ativa = null; salvarDB(db); return responder('🌫️ A região dessa expedição não existe mais. A expedição foi cancelada.'); }

    if (agora < exp.fim) {
        return responder(`⏳ Sua expedição ainda não voltou. Faltam *${Progressao.fmtTempo(exp.fim - agora)}*.`);
    }

    if (!p.pity || typeof p.pity !== 'object') p.pity = {};
    const rend = Progressao.rendimento(p, agora);
    const eficiencia = exp.eficiencia || eficienciaNa(p, regiao);

    // auxiliares
    const totalAux = Math.max(1, Math.round(CFG.aux_base * eficiencia * rend));
    const ganhos = repartirAuxiliares(p, regiao.tier, totalAux);

    // garantia do ingrediente principal (precisa de caminho)
    let principalId = null;
    const passo = (eficiencia >= 1 ? 1 : 0.5) * rend;
    p.pity[regiao.id] = Math.round(((p.pity[regiao.id] || 0) + passo) * 100) / 100;
    if (p.caminho && p.pity[regiao.id] >= CFG.pity_limite) {
        principalId = `${p.caminho}_t${regiao.tier}`;
        if (dados.pocoes.ingredientes[principalId]) {
            ganhos[principalId] = (ganhos[principalId] || 0) + 1;
            p.pity[regiao.id] = Math.round((p.pity[regiao.id] - CFG.pity_limite) * 100) / 100;
        } else {
            principalId = null;
        }
    }
    if (!p.caminho) p.pity[regiao.id] = Math.min(p.pity[regiao.id], CFG.pity_limite);

    // entrega
    Object.keys(ganhos).forEach(id => {
        if (ganhos[id] > 0) p.inventario[id] = (p.inventario[id] || 0) + ganhos[id];
    });
    const moeda = Math.max(1, Math.round(CFG.moeda_base * regiao.tier * eficiencia * rend));
    p.moeda = (p.moeda || 0) + moeda;
    const ded = Progressao.registrarDedicacao(p, CFG.ded_base + regiao.tier, agora);
    p.stats.descobertas = (p.stats.descobertas || 0) + 1;
    p.exploracao_ativa = null;
    ctx._eventoPresenca = 'exploracao_concluida';
    salvarDB(db);

    const linhas = Object.keys(ganhos).filter(id => ganhos[id] > 0).map(id => {
        const ing = dados.pocoes.ingredientes[id];
        return `${ing.tipo === 'principal' ? '🌟' : '▫️'} ${ing.nome} ×${ganhos[id]}`;
    });

    let t = `${regiao.emoji} *EXPEDIÇÃO CONCLUÍDA — ${regiao.nome}*\n\n${linhas.join('\n')}\n\n`;
    t += `➔ ${universo.moeda.emoji} +${moeda} ${universo.moeda.nome} · 🔥 Dedicação +${ded}\n`;
    if (principalId) {
        t += universo.id === 2
            ? '✨ *Achado raro!* Um material de especialização respondeu ao chamado.\n'
            : '✨ *Achado raro!* O ingrediente principal do seu caminho respondeu ao chamado.\n';
    } else if (p.caminho) {
        t += `➔ ${universo.id === 2 ? 'Material raro da sua especialização' : 'Ingrediente raro do seu caminho'}: ${Math.min(CFG.pity_limite, Math.floor(p.pity[regiao.id]))}/${CFG.pity_limite} expedições aqui\n`;
    } else {
        t += `➔ Escolha ${universo.id === 2 ? 'uma especialização' : 'um caminho'} (*!rpg caminho*) para o material raro começar a aparecer.\n`;
    }
    if (rend < 1) t += `😮‍💨 Rendimento reduzido (${Math.round(rend * 100)}%) pelo limite diário ou pela instabilidade.\n`;
    return responder(t.trim());
}

// ── Ponto de entrada (contrato do index.js) ─────────────────────

async function executar(ctx, sub, args) {
    const dados = dadosDoMundo(ctx.universoId);
    if (!dados) {
        return ctx.responder(`🚧 A exploração de ${ctx.universo.emoji} *${ctx.universo.nome}* ainda está sendo preparada.`);
    }
    if (sub === 'explorar') return cmdExplorar(ctx, args, dados);
    if (sub === 'coletar') return cmdColetar(ctx, dados);
}

module.exports = { executar, CFG, eficienciaNa };
