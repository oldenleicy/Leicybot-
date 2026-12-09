// modulos/rpg/ranking.js
// Rankings do RPG: !rpg rank [poder|duelos|missoes|dedicacao|descobertas] [global]
//
// Regras:
//  • Sempre POR UNIVERSO (o universo do contexto: o ligado no grupo, ou o escolhido com !rpg universo).
//  • Escopo padrão = membros do grupo; "global" mostra todos os jogadores daquele universo.
//  • Calculado na hora a partir de db.usuarios (sem cache) e SÓ LÊ — nunca grava nada no db.
//  • Contrato do roteador: executar(ctx, sub, args), com args já sem o "rank".

const Universos = require('./universos');
const Jogador = require('./jogador');

const ID_EXEMPLO = 'exemplo_modelo_usuario@s.whatsapp.net';
const TOP = 10;
const MEDALHAS = ['🥇', '🥈', '🥉'];

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

const stat = (p, chave) => Number((p.stats && p.stats[chave]) || 0);

// Cada tipo define: como medir (valor), se o jogador entra na lista (entra), desempate
// (desempate) e como mostrar o valor (mostrar). Poder é o último desempate de todos.
const TIPOS = {
    poder: {
        titulo: 'PODER', emoji: '⚔️',
        explicacao: 'patamar, atributos, maestria e dedicação somados',
        valor: (p) => Jogador.calcularPoder(p),
        entra: () => true,
        desempate: () => 0,
        mostrar: (p, v, uni) => `⚔️ ${v} · ${Universos.rotuloPatamar(uni.id, p)}`
    },
    duelos: {
        titulo: 'DUELOS', emoji: '🏅',
        explicacao: 'rating dos duelos (só entra quem já duelou)',
        valor: (p) => Number(p.rating) || 1000,
        entra: (p) => stat(p, 'duelos_v') + stat(p, 'duelos_d') > 0,
        desempate: (p) => stat(p, 'duelos_v'),
        mostrar: (p, v) => `🏅 ${v} · ${stat(p, 'duelos_v')}V/${stat(p, 'duelos_d')}D`
    },
    missoes: {
        titulo: 'MISSÕES', emoji: '📜',
        explicacao: 'missões concluídas',
        valor: (p) => stat(p, 'missoes'),
        entra: (p) => stat(p, 'missoes') > 0,
        desempate: () => 0,
        mostrar: (p, v) => `📜 ${v} missão(ões)`
    },
    dedicacao: {
        titulo: 'DEDICAÇÃO', emoji: '🔥',
        explicacao: 'pontos de dedicação acumulados',
        valor: (p) => Number((p.dedicacao && p.dedicacao.pontos) || 0),
        entra: (p) => Number((p.dedicacao && p.dedicacao.pontos) || 0) > 0,
        desempate: () => 0,
        mostrar: (p, v) => `🔥 ${Math.floor(v)} pts`
    },
    descobertas: {
        titulo: 'DESCOBERTAS', emoji: '🧭',
        explicacao: 'explorações concluídas',
        valor: (p) => stat(p, 'descobertas'),
        entra: (p) => stat(p, 'descobertas') > 0,
        desempate: () => 0,
        mostrar: (p, v) => `🧭 ${v} descoberta(s)`
    }
};

// Apelidos (já sem acento e minúsculos).
const ALIASES = {
    duelo: 'duelos', rating: 'duelos', pvp: 'duelos',
    missao: 'missoes', missoes: 'missoes',
    ded: 'dedicacao', dedicacoes: 'dedicacao',
    descoberta: 'descobertas', exploracao: 'descobertas', exploracoes: 'descobertas'
};
const PALAVRAS_GLOBAL = new Set(['global', 'geral', 'todos', 'mundial']);

function resolverTipo(token) {
    const t = semAcento(token);
    if (TIPOS[t]) return t;
    if (ALIASES[t]) return ALIASES[t];
    return null;
}

// Lê o personagem sem criar nada no usuário (garantirRpg gravaria um campo vazio em todo mundo).
function personagemSomenteLeitura(usuario, universoId) {
    const rpg = usuario && usuario.rpg;
    const lista = rpg && rpg.personagens;
    const p = lista && lista[String(universoId)];
    return p && typeof p === 'object' ? p : null;
}

// Monta a classificação completa (já ordenada). idsPermitidos = Set de jids, ou null = todos.
function montarRanking(db, universoId, tipo, idsPermitidos = null) {
    const def = TIPOS[tipo];
    if (!def || !db || !db.usuarios) return [];

    const lista = [];
    Object.keys(db.usuarios).forEach(jid => {
        if (jid === ID_EXEMPLO) return;
        if (idsPermitidos && !idsPermitidos.has(jid)) return;
        const p = personagemSomenteLeitura(db.usuarios[jid], universoId);
        if (!p || !def.entra(p)) return;
        lista.push({ jid, p, valor: def.valor(p), extra: def.desempate(p), poder: Jogador.calcularPoder(p) });
    });

    lista.sort((a, b) =>
        (b.valor - a.valor) ||
        (b.extra - a.extra) ||
        (b.poder - a.poder) ||
        ((a.p.criado_em || 0) - (b.p.criado_em || 0)) ||
        (a.jid < b.jid ? -1 : 1));
    return lista;
}

// Membros do grupo (com os identificadores alternativos, por causa do @lid) — mesmo método do !rankgold.
// Devolve null se não foi possível consultar o grupo.
async function idsDoGrupo(sock, grupoId, sender) {
    try {
        const meta = await sock.groupMetadata(grupoId);
        const ids = new Set([sender]);
        (meta.participants || []).forEach(part => {
            ids.add(part.id);
            const alt = part.phoneNumber || part.pn || part.jid;
            if (alt) ids.add(alt);
        });
        return ids;
    } catch (e) {
        console.error('[RPG] Erro ao listar os membros do grupo para o ranking:', (e && e.message) || e);
        return null;
    }
}

function textoTipos() {
    return Object.keys(TIPOS).map(k => `${TIPOS[k].emoji} *${k}* — ${TIPOS[k].explicacao}`).join('\n');
}

async function executar(ctx, sub, args) {
    const { sock, msg, from, sender, db, universoId, universo, responder } = ctx;

    let tipo = null;
    let global = false;
    const desconhecidos = [];
    (args || []).forEach(token => {
        const t = semAcento(token);
        if (!t) return;
        if (PALAVRAS_GLOBAL.has(t)) { global = true; return; }
        const r = resolverTipo(t);
        if (r && !tipo) { tipo = r; return; }
        desconhecidos.push(token);
    });
    if (desconhecidos.length) {
        return responder(`❓ Não entendi *${desconhecidos[0]}*.\n\nTipos de ranking:\n${textoTipos()}\n\nExemplo: *!rpg rank duelos* ou *!rpg rank poder global*`);
    }
    tipo = tipo || 'poder';
    const def = TIPOS[tipo];

    let nota = '';
    let ids = null;
    if (!global) {
        ids = await idsDoGrupo(sock, from, sender);
        if (!ids) nota = '\n⚠️ Não consegui listar os membros do grupo agora — mostrando o ranking global.';
    }
    const escopoGlobal = global || !ids;

    const completo = montarRanking(db, universoId, tipo, ids);
    const top = completo.slice(0, TOP);

    let t = `🏆 *RANKING DE ${def.titulo}*\n${universo.emoji} ${universo.nome} · ${escopoGlobal ? '🌍 Global' : '👥 Neste grupo'}\n_${def.explicacao}_${nota}\n\n`;

    if (!top.length) {
        t += tipo === 'poder'
            ? 'Ninguém criou personagem aqui ainda. Use *!rpg cadastrar* para ser o primeiro!'
            : 'Ninguém pontuou nesta categoria ainda. Seja o primeiro!';
    } else {
        top.forEach((e, i) => {
            const marca = MEDALHAS[i] || `*${i + 1}º*`;
            const quem = escopoGlobal ? `*${e.p.nome}*` : `*${e.p.nome}* (@${e.jid.split('@')[0]})`;
            t += `${marca} ${quem}\n      ${def.mostrar(e.p, e.valor, universo)}\n`;
        });
    }

    // Se quem pediu não está no top, mostra a posição dele no fim.
    const mencoes = escopoGlobal ? [] : top.map(e => e.jid);
    const pos = completo.findIndex(e => e.jid === sender);
    if (pos >= TOP) {
        const eu = completo[pos];
        t += `\n…\n📍 *Você:* ${pos + 1}º de ${completo.length} — ${def.mostrar(eu.p, eu.valor, universo)}`;
    } else if (pos === -1 && completo.length && ctx.personagem) {
        t += `\n📍 Você ainda não pontuou neste ranking.`;
    }

    t += `\n\nOutros: ${Object.keys(TIPOS).join(' · ')}\n${escopoGlobal ? 'Só do grupo: *!rpg rank ' + tipo + '*' : 'Todos os grupos: *!rpg rank ' + tipo + ' global*'}`;

    return responder(t, mencoes.length ? { mentions: mencoes } : {});
}

module.exports = { executar, montarRanking, resolverTipo, TIPOS, TOP };
