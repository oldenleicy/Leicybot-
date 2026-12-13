// modulos/rpg/combate.js
// Motor do duelo — PURO: não envia mensagens, não grava no db, não usa relógio
// nem sorte. Mesma entrada → mesma saída. Quem cuida de turnos, prazos e
// mensagens é o duelos.js.
//
// MODELO
//   • Cada lutador é uma CÓPIA temporária do personagem (HP e energia do duelo
//     não mexem na Vitalidade/energias reais).
//   • Turno = o atacante declara uma ação; se ela causa dano, o defensor escolhe
//     uma reação JÁ SABENDO o ataque (informação aberta). Depois os papéis invertem.
//   • Dano = poder × multiplicador da ação × afinidade × status × reação − mitigação.
//     Sem crítico, sem erro, sem aleatoriedade.
//   • Energia é o recurso estratégico: ataques fortes e boas reações custam energia.
//
// Habilidades e vantagens entre caminhos vêm de dados/<universo>_duelo.js.

const Jogador = require('./jogador');
const Restricoes = require('./dados/jjk_restricoes');

const CONFIG = {
    rodadas_max: 12,
    prazo_s: 60,
    timeouts_para_derrota: 2,
    regen_turno: { base: 4, por_espirito: 0.5 },          // no início do seu turno de ataque
    hp: { base: 100, por_forca: 6, por_espirito: 3, por_patamar: 30 },
    energia: { base: 40, por_espirito: 4, por_patamar: 8 },
    poder: { base: 6, por_ponto: 2.4, por_patamar: 10 },
    mitigacao: { por_ponto: 0.6, por_patamar: 2 },
    afinidade: { vantagem: 1.2, desvantagem: 0.85 },
    status: { marcado: 1.25, enfraquecido: 0.7, foco: 1.2 },
    efeito_por_patamar: 0.15,                              // escudo/cura crescem 15% por patamar
    jjk: { sensacao_por_ponto: 0.001, sensacao_reacao_max: 0.15 },
    rating: { k: 24, minimo: 100 }
};

// ── Ações do atacante ───────────────────────────────────────────

const ACOES_BASE = [
    { id: 'golpe',      nome: 'Golpe',      emoji: '🗡️', tipo: 'fisico',     atributo: 'forca',     mult: 1.0,  custo: 0,  efeitos: {}, desc: 'Ataque direto, sem custo.' },
    { id: 'investida',  nome: 'Investida',  emoji: '💨', tipo: 'agil',       atributo: 'agilidade', mult: 1.35, custo: 8,  efeitos: {}, desc: 'Ataque veloz, mais forte que o golpe.' },
    { id: 'tecnica',    nome: 'Técnica',    emoji: '✨', tipo: 'espiritual', atributo: 'espirito',  mult: 1.8,  custo: 15, efeitos: {}, desc: 'Ataque espiritual poderoso.' },
    { id: 'concentrar', nome: 'Concentrar', emoji: '🧘', tipo: 'util',       mult: 0, custo: 0, efeitos: { energia: 18, foco: 1 }, desc: 'Recupera 18 de energia e dá +20% ao seu próximo ataque.' }
];

// ── Reações do defensor (multiplicador de dano por tipo de ataque) ──

const REACOES = [
    { id: 'bloquear', nome: 'Bloquear',      emoji: '🛡️', custo: 5,  mults: { fisico: 0.5, agil: 0.6, espiritual: 0.8 } },
    { id: 'esquivar', nome: 'Esquivar',      emoji: '💨', custo: 10, mults: { fisico: 0.4, agil: 0.7, espiritual: 1.0 } },
    { id: 'resistir', nome: 'Resistir',      emoji: '🔰', custo: 10, mults: { fisico: 0.8, agil: 0.8, espiritual: 0.4 } },
    { id: 'contra',   nome: 'Contra-atacar', emoji: '⚔️', custo: 12, mults: { fisico: 0.8, agil: 0.8, espiritual: 1.0 }, contra: { tipos: ['fisico', 'agil'], devolve: 0.7 } },
    { id: 'receber',  nome: 'Receber',       emoji: '😮‍💨', custo: 0,  mults: { fisico: 1, agil: 1, espiritual: 1 }, energia: 10 }
];

const arred = (n) => Math.round(n);

// ── Montagem do lutador ─────────────────────────────────────────

// dadosDuelo = conteúdo de dados/<universo>_duelo.js (ou null: só ações básicas)
function montarCombatente(personagem, dadosDuelo) {
    // Universos com atributos ampliados: usa os 4 básicos derivados (ver jogador.atributosBasicos)
    const a = Jogador.atributosBasicos(personagem);
    const pat = personagem.patamar || 0;
    const hpMax = arred(CONFIG.hp.base + CONFIG.hp.por_forca * (a.forca || 0) + CONFIG.hp.por_espirito * (a.espirito || 0) + CONFIG.hp.por_patamar * pat);
    const restricao = Restricoes.ativa(personagem);
    const votoBruto = dadosDuelo && dadosDuelo.votos && personagem.voto ? (dadosDuelo.votos[personagem.voto] || null) : null;
    // Votos de energia ficam suspensos por uma restrição que fecha a energia.
    const voto = Restricoes.votoBloqueado(restricao, votoBruto) ? null : votoBruto;
    const limitesVoto = voto && voto.limites ? voto.limites : {};
    const enMaxBase = arred(CONFIG.energia.base + CONFIG.energia.por_espirito * (a.espirito || 0) + CONFIG.energia.por_patamar * pat);
    const enMax = Math.max(5, arred(enMaxBase * (limitesVoto.energia_max_mult || 1)));
    const attrs = { forca: a.forca || 0, agilidade: a.agilidade || 0, mente: a.mente || 0, espirito: a.espirito || 0 };
    if (Number(personagem.universo) === 2) {
        const brutos = personagem.atributos || {};
        const divisorAtributos = (Jogador.dadosAtributos(personagem.universo) || {}).divisor || 1;
        attrs.velocidade = Number(brutos.velocidade) || 0;
        attrs.armas = (Number(brutos.armas) || 0) / divisorAtributos;
        attrs.sensacao = Number(brutos.sensacao) || 0;
    }
    const habilidades = (dadosDuelo && dadosDuelo.habilidades && personagem.caminho
        ? (dadosDuelo.habilidades[personagem.caminho] || []) : [])
        .filter(h => (h.min_patamar || 0) <= pat)
        // Restrição Celestial: o Selo Físico perde habilidades de energia; o
        // Selo Espiritual perde as habilidades físicas e de arma.
        .filter(h => !Restricoes.habilidadeBloqueada(restricao, h));

    return {
        nome: personagem.nome,
        caminho: personagem.caminho || null,
        patamar: pat,
        attrs,
        rating: personagem.rating || 1000,
        hpMax, hp: hpMax,
        enMax, en: enMax,
        habilidades,
        voto,
        restricao,
        status: { marcado: 0, enfraquecido: 0, escudo: 0, foco: 0 }
    };
}

// Ações disponíveis (base + habilidades do caminho já liberadas), na ordem em que são numeradas.
function acoesDe(c) {
    const habs = c.habilidades.map(h => ({
        id: `hab_${h.id}`, nome: h.nome, emoji: h.emoji, tipo: h.tipo,
        atributo: h.atributo, mult: h.mult || 0, custo: h.custo, efeitos: h.efeitos || {}, desc: h.desc
    }));
    const limites = c.voto && c.voto.limites ? c.voto.limites : {};
    const tiposProibidos = limites.tipos_acao_proibidos || [];
    const idsProibidos = limites.acoes_proibidas || [];
    return [...ACOES_BASE, ...habs]
        .filter(a => !Restricoes.acaoBaseBloqueada(c.restricao, a))
        .filter(a => !tiposProibidos.includes(a.tipo) && !idsProibidos.includes(a.id))
        .map(a => {
            if (a.id.startsWith('hab_') && limites.custo_habilidade_mult) {
                return { ...a, custo: arred(a.custo * limites.custo_habilidade_mult) };
            }
            return a;
        });
}

// ── Fórmulas de dano ────────────────────────────────────────────

function poder(c, atributo) {
    return CONFIG.poder.base + CONFIG.poder.por_ponto * (c.attrs[atributo] || 0) + CONFIG.poder.por_patamar * c.patamar;
}

function mitigacao(defensor, tipo) {
    const stat = tipo === 'espiritual' ? defensor.attrs.espirito : defensor.attrs.forca;
    const base = Math.floor(CONFIG.mitigacao.por_ponto * stat) + CONFIG.mitigacao.por_patamar * defensor.patamar;
    const mult = defensor.voto && defensor.voto.efeitos ? (defensor.voto.efeitos.mitigacao_mult || 1) : 1;
    return Math.floor(base * mult);
}

// ×1,2 / ×0,85 / ×1 conforme a tabela de vantagens do universo (sem caminho = neutro).
function afinidade(atacante, defensor, vantagens) {
    if (!vantagens || !atacante.caminho || !defensor.caminho) return 1;
    if ((vantagens[atacante.caminho] || []).includes(defensor.caminho)) return CONFIG.afinidade.vantagem;
    if ((vantagens[defensor.caminho] || []).includes(atacante.caminho)) return CONFIG.afinidade.desvantagem;
    return 1;
}

// Poder bruto da ação (com foco/enfraquecimento do atacante), antes de afinidade/reação.
function danoBase(atacante, acao) {
    if (!acao.mult || acao.mult <= 0) return 0;
    let v = poder(atacante, acao.atributo) * acao.mult;
    if (atacante.status.foco > 0) v *= CONFIG.status.foco;
    if (atacante.status.enfraquecido > 0) v *= CONFIG.status.enfraquecido;
    const efeitos = atacante.voto && atacante.voto.efeitos ? atacante.voto.efeitos : {};
    v *= efeitos.dano_saida_mult || 1;
    if (efeitos.dano_tipo === acao.tipo) v *= efeitos.dano_tipo_mult || 1;
    if (acao.id.startsWith('hab_')) v *= efeitos.dano_habilidade_mult || 1;
    return v;
}

// Dano final que o defensor SOFRERIA com uma reação de multiplicador `multReacao`.
function calcularDano(atacante, defensor, acao, multReacao, vantagens) {
    const bruto = danoBase(atacante, acao);
    if (bruto <= 0) return 0;
    const marcado = defensor.status.marcado > 0 ? CONFIG.status.marcado : 1;
    const sensacao = Math.min(CONFIG.jjk.sensacao_reacao_max, Math.max(0, defensor.attrs.sensacao || 0) * CONFIG.jjk.sensacao_por_ponto);
    const valor = arred(bruto * afinidade(atacante, defensor, vantagens) * marcado * multReacao * (1 - sensacao)) - mitigacao(defensor, acao.tipo);
    return Math.max(1, valor);
}

// Contra-ataque: golpe do defensor × devolve, sem status, contra a mitigação física do alvo.
function danoContra(defensor, atacante, reacao, vantagens) {
    const multVoto = defensor.voto && defensor.voto.efeitos ? (defensor.voto.efeitos.contraataque_mult || 1) : 1;
    const bruto = poder(defensor, 'forca') * reacao.contra.devolve * afinidade(defensor, atacante, vantagens) * multVoto;
    return Math.max(1, arred(bruto) - mitigacao(atacante, 'fisico'));
}

function valorEfeito(base, c) {
    return arred(base * (1 + CONFIG.efeito_por_patamar * c.patamar));
}

// ── Disponibilidade e prévias ───────────────────────────────────

function podeAgir(c, acao) {
    return c.en >= acao.custo;
}

// Reações que o defensor pode pagar agora.
function reacoesDisponiveis(defensor) {
    return REACOES.filter(r => podeUsarReacao(defensor, r));
}

function podeUsarReacao(defensor, reacao) {
    const proibidas = defensor.voto && defensor.voto.limites ? (defensor.voto.limites.reacoes_proibidas || []) : [];
    return defensor.en >= reacao.custo && !proibidas.includes(reacao.id);
}

// Prévia para o prompt do defensor: o que cada reação resultaria contra ESTE ataque.
function previaReacoes(atacante, defensor, acao, vantagens) {
    return REACOES.map(r => {
        const sofre = calcularDano(atacante, defensor, acao, r.mults[acao.tipo], vantagens);
        const contraFunciona = !!(r.contra && r.contra.tipos.includes(acao.tipo));
        return {
            reacao: r,
            usavel: podeUsarReacao(defensor, r),
            proibida: !!(defensor.voto && defensor.voto.limites && (defensor.voto.limites.reacoes_proibidas || []).includes(r.id)),
            sofre,
            devolve: contraFunciona ? danoContra(defensor, atacante, r, vantagens) : 0,
            contraFalha: !!(r.contra && !contraFunciona),
            energia: r.energia || 0
        };
    });
}

// Prévia para o prompt do atacante: dano contra o oponente SEM reação.
function previaAcoes(atacante, defensor, vantagens) {
    return acoesDe(atacante).map(a => ({
        acao: a,
        usavel: podeAgir(atacante, a),
        dano: a.mult > 0 ? calcularDano(atacante, defensor, a, 1, vantagens) : 0
    }));
}

// ── Aplicação de dano / efeitos ─────────────────────────────────

// Dano passa primeiro pelo escudo. Devolve { absorvido, hpPerdido }.
function receberDano(c, dano) {
    const absorvido = Math.min(c.status.escudo, dano);
    c.status.escudo -= absorvido;
    const hpPerdido = dano - absorvido;
    c.hp = Math.max(0, c.hp - hpPerdido);
    return { absorvido, hpPerdido };
}

// Aplica os efeitos de uma ação. self = quem usou; alvo = o oponente. Devolve textos curtos.
function aplicarEfeitos(efeitos, self, alvo) {
    const linhas = [];
    if (!efeitos) return linhas;
    if (efeitos.energia) {
        const antes = self.en;
        self.en = Math.min(self.enMax, self.en + efeitos.energia);
        linhas.push(`🔋 ${self.nome} recupera ${self.en - antes} de energia`);
    }
    if (efeitos.foco) { self.status.foco = 1; linhas.push(`🎯 ${self.nome} fica focado (+20% no próximo ataque)`); }
    if (efeitos.escudo) {
        const v = valorEfeito(efeitos.escudo, self);
        self.status.escudo += v;
        linhas.push(`🛡️ ${self.nome} ganha escudo de ${v}`);
    }
    if (efeitos.cura) {
        const v = valorEfeito(efeitos.cura, self);
        const antes = self.hp;
        self.hp = Math.min(self.hpMax, self.hp + v);
        linhas.push(`💚 ${self.nome} recupera ${self.hp - antes} de vida`);
    }
    if (efeitos.drenar) {
        const perdido = Math.min(alvo.en, efeitos.drenar);
        alvo.en -= perdido;
        linhas.push(`🕳️ ${alvo.nome} perde ${perdido} de energia`);
    }
    if (efeitos.marcar) {
        alvo.status.marcado = Math.max(alvo.status.marcado, efeitos.marcar);
        linhas.push(`🎯 ${alvo.nome} fica marcado (+25% nos próximos ${efeitos.marcar} golpe(s))`);
    }
    if (efeitos.enfraquecer) {
        alvo.status.enfraquecido = Math.max(alvo.status.enfraquecido, efeitos.enfraquecer);
        linhas.push(`📉 ${alvo.nome} fica enfraquecido (-30% nos próximos ${efeitos.enfraquecer} ataque(s))`);
    }
    return linhas;
}

// ── Resolução de um turno ───────────────────────────────────────

// Regeneração no início do turno de ataque de `c`.
function regenerarTurno(c) {
    const ganho = CONFIG.regen_turno.base + Math.floor(CONFIG.regen_turno.por_espirito * c.attrs.espirito);
    const antes = c.en;
    c.en = Math.min(c.enMax, c.en + ganho);
    return c.en - antes;
}

// Ação que não causa dano: resolve na hora, sem reação.
function resolverAcaoUtil(atacante, defensor, acao) {
    atacante.en -= acao.custo;
    const linhas = [`${acao.emoji} *${atacante.nome}* usa *${acao.nome}*`];
    return { linhas: linhas.concat(aplicarEfeitos(acao.efeitos, atacante, defensor)), dano: 0, danoContra: 0, ko: null };
}

// Ação ofensiva: atacante paga, defensor reage (já validado por quem chama).
// reacaoId padrão = 'receber'. Devolve { linhas, dano, danoContra, ko: 'atacante' | 'defensor' | null }.
function resolverAtaque(atacante, defensor, acao, reacaoId, vantagens) {
    const reacao = REACOES.find(r => r.id === (reacaoId || 'receber')) || REACOES[REACOES.length - 1];
    atacante.en -= acao.custo;
    defensor.en = Math.max(0, defensor.en - reacao.custo);
    const linhas = [`${acao.emoji} *${atacante.nome}* usa *${acao.nome}*`];

    if (reacao.energia) {
        const antes = defensor.en;
        defensor.en = Math.min(defensor.enMax, defensor.en + reacao.energia);
        linhas.push(`${reacao.emoji} *${defensor.nome}* encara o golpe e recupera ${defensor.en - antes} de energia`);
    } else {
        linhas.push(`${reacao.emoji} *${defensor.nome}* reage com *${reacao.nome}*`);
    }

    const dano = calcularDano(atacante, defensor, acao, reacao.mults[acao.tipo], vantagens);
    const r = receberDano(defensor, dano);
    linhas.push(`💥 ${defensor.nome} sofre *${dano}*${r.absorvido ? ` (${r.absorvido} absorvido pelo escudo)` : ''} → ❤️ ${defensor.hp}/${defensor.hpMax}`);

    // consome status do atacante e do defensor
    if (atacante.status.foco > 0) atacante.status.foco = 0;
    if (atacante.status.enfraquecido > 0) atacante.status.enfraquecido -= 1;
    if (defensor.status.marcado > 0) defensor.status.marcado -= 1;

    linhas.push(...aplicarEfeitos(acao.efeitos, atacante, defensor));

    let dContra = 0;
    if (reacao.contra && reacao.contra.tipos.includes(acao.tipo) && defensor.hp > 0) {
        dContra = danoContra(defensor, atacante, reacao, vantagens);
        const rc = receberDano(atacante, dContra);
        linhas.push(`↩️ Contra-ataque! ${atacante.nome} sofre *${dContra}*${rc.absorvido ? ` (${rc.absorvido} absorvido)` : ''} → ❤️ ${atacante.hp}/${atacante.hpMax}`);
    }

    let ko = null;
    if (defensor.hp <= 0) ko = 'defensor';
    else if (atacante.hp <= 0) ko = 'atacante';
    return { linhas, dano, danoContra: dContra, ko };
}

// ── Fim de duelo ────────────────────────────────────────────────

// Fim por limite de rodadas: mais % de vida vence; empate → maior rating; igual → null (empate).
function vencedorPorLimite(a, b) {
    const pa = a.hp / a.hpMax;
    const pb = b.hp / b.hpMax;
    if (Math.abs(pa - pb) > 1e-9) return pa > pb ? 'a' : 'b';
    if (a.rating !== b.rating) return a.rating > b.rating ? 'a' : 'b';
    return null;
}

// Rating tipo Elo (variação fixa pela diferença). resultadoA: 1 vitória, 0 derrota, 0,5 empate.
// Soma zero: o que um ganha o outro perde. Quem vence ganha ao menos +1.
function calcularRating(ratingA, ratingB, resultadoA) {
    const esperado = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
    let delta = arred(CONFIG.rating.k * (resultadoA - esperado));
    if (resultadoA === 1 && delta < 1) delta = 1;
    if (resultadoA === 0 && delta > -1) delta = -1;
    return { deltaA: delta, deltaB: -delta };
}

module.exports = {
    CONFIG, ACOES_BASE, REACOES,
    montarCombatente, acoesDe, poder, mitigacao, afinidade, danoBase, calcularDano, danoContra,
    podeAgir, reacoesDisponiveis, podeUsarReacao, previaReacoes, previaAcoes,
    regenerarTurno, resolverAcaoUtil, resolverAtaque,
    vencedorPorLimite, calcularRating
};
