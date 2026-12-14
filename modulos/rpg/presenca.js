// modulos/rpg/presenca.js
// Entrega 7I — Presença, recrutamento e gatilhos espontâneos de NPC.
//
// O NPC só fala primeiro se o jogador está ativo agora (ação recente de RPG).
// Anti-spam: no máximo 1 mensagem espontânea a cada 4 horas e 3 por dia por jogador.
// Nunca no meio de duelo. Mensagem vai para o grupo da última interação.

const Jogador = require('./jogador');
const NPCS = require('./dados/jjk_npcs');

const QUATRO_HORAS = 4 * 60 * 60 * 1000;
const MAX_DIA = 3;
const ATIVO_MS = 15 * 60 * 1000; // "ativo agora" = ação nos últimos 15 min

function agora() { return Date.now(); }

function hojeStr() {
    return new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Maputo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function garantirEstadoNpc(p) {
    return Jogador.garantirNpc(p) ? p.npc : null;
}

function registrarAcao(ctx, evento = 'acao') {
    try {
        const p = ctx && ctx.personagem;
        if (!p) return;
        const n = garantirEstadoNpc(p);
        if (!n) return;
        const agoraTs = agora();
        // "dias sem aparecer" (lazy): se ficou 3+ dias fora e tinha vínculo, marca pendência
        if (n.ultimo_acao_ts && (agoraTs - n.ultimo_acao_ts) >= 3 * 24 * 60 * 60 * 1000) {
            n._ausente_dias = Math.floor((agoraTs - n.ultimo_acao_ts) / (24 * 60 * 60 * 1000));
        } else {
            n._ausente_dias = 0;
        }
        n.ultimo_acao_ts = agoraTs;
        n.ultimo_acao_grupo = ctx.from || n.ultimo_acao_grupo;
        n.ultimo_evento = String(evento || 'acao');
        // marca gatilho de treino (para "meio do treino pessoal")
        if (evento === 'treino') {
            n.treino_janela = Array.isArray(n.treino_janela) ? n.treino_janela : [];
            n.treino_janela.push(agoraTs);
            // mantém só últimos 40 min
            const corte = agoraTs - 40 * 60 * 1000;
            n.treino_janela = n.treino_janela.filter(t => t >= corte);
        }
    } catch (e) { /* presença nunca deve quebrar comando */ }
}

function emDueloAtivo(jid) {
    try {
        const Duelos = require('./duelos');
        if (Duelos && typeof Duelos.sessaoDoJogador === 'function') {
            return !!Duelos.sessaoDoJogador(jid);
        }
    } catch (e) { /* ignore */ }
    return false;
}

function jogadorAtivo(p) {
    const n = p && p.npc;
    return !!(n && n.ultimo_acao_ts && (agora() - n.ultimo_acao_ts) <= ATIVO_MS);
}

function podeFalarEspontaneo(p) {
    const n = garantirEstadoNpc(p);
    if (!n) return false;
    const hoje = hojeStr();
    if (n.dia_contagem !== hoje) {
        n.dia_contagem = hoje;
        n.contagem_dia = 0;
    }
    if (n.contagem_dia >= MAX_DIA) return false;
    if (n.ultimo_contato_ts && (agora() - n.ultimo_contato_ts) < QUATRO_HORAS) return false;
    return true;
}

function marcarContato(p) {
    const n = garantirEstadoNpc(p);
    if (!n) return;
    const hoje = hojeStr();
    if (n.dia_contagem !== hoje) { n.dia_contagem = hoje; n.contagem_dia = 0; }
    n.contagem_dia += 1;
    n.ultimo_contato_ts = agora();
}

// ── Recrutamento (regras de motivo) ─────────────────────────────

function claGrande(p) {
    if (!p || !p.cla) return false;
    const clã = String(p.cla).toLowerCase();
    // Clãs grandes/lendários do cadastro (heurística simples)
    return ['gojo', 'zenin', 'kamo', 'inumaki', 'otsutsuki'].includes(clã) || /gojo|zenin|kamo/.test(clã);
}

function somaFisicos(p) {
    const a = (p && p.atributos) || {};
    return (Number(a.forca) || 0) + (Number(a.resistencia) || 0) + (Number(a.velocidade) || 0);
}

function detectarMotivo(p) {
    if (!p) return null;
    const a = p.atributos || {};
    const energia = Number(a.energia) || 0;
    const controle = Number(a.controle_energia) || 0;
    const dom = Number(a.dom) || 0;
    // Indicação explícita (gancho futuro / manual)
    if (p.indicacao_mentor && typeof p.indicacao_mentor === 'object' && p.indicacao_mentor.npc) {
        return { motivo: 'indicacao', npc: String(p.indicacao_mentor.npc) };
    }
    // Energia perigosa (Yuta-like): energia pelo menos o dobro do controle
    if (controle > 0 && energia >= controle * 2 && energia >= 20) return { motivo: 'energia_perigosa', npc: 'gojo' };
    // Herdeiro: clã grande e Dom alto, ainda sem mentor
    if (claGrande(p) && dom >= 15 && !p.mentor) return { motivo: 'herdeiro', npc: 'gojo' };
    // Anomalia: já venceu duelo/missão difícil? aproximamos por maestria/patamar acima da média
    if ((p.patamar || 0) >= 1 && (p.stats && (p.stats.missoes || 0) >= 3) && (p.maestria || 0) >= 10) return { motivo: 'anomalia', npc: 'gojo' };
    // Talento bruto (Maki-like): físicos muito acima da média para o grau
    if (somaFisicos(p) >= 45 && (p.patamar || 0) <= 2) return { motivo: 'talento_bruto', npc: 'maki' };
    return null;
}

function cooldownAtivo(p, npcId, tipo) {
    const n = garantirEstadoNpc(p);
    if (!n) return false;
    const cd = n.cooldowns && n.cooldowns[npcId];
    if (!cd) return false;
    const ate = Number(cd[tipo]) || 0;
    return ate > agora();
}

function setCooldown(p, npcId, tipo, ms) {
    const n = garantirEstadoNpc(p);
    if (!n) return;
    if (!n.cooldowns[npcId]) n.cooldowns[npcId] = {};
    n.cooldowns[npcId][tipo] = agora() + ms;
}

function compatibilidade(p, npcId) {
    // 0-100 simples e determinístico (ponto de partida, como diz o plano)
    let score = 40;
    const a = (p && p.atributos) || {};
    if (p && p.grau) {
        const g = String(p.grau);
        if (g === '4' || g === '3') score += 10;
        if (g === '2' || g === '1' || g === 'especial') score += 15;
    }
    // provas verificáveis (convencer por fatos)
    const missoes = (p && p.stats && Number(p.stats.missoes)) || 0;
    const vitorias = (p && p.stats && Number(p.stats.duelos_v)) || 0;
    score += Math.min(10, missoes * 2);
    score += Math.min(6, vitorias);
    if (p && p.escola && p.escola.matriculado) score += 5;
    if (p && p.escola && typeof p.escola.defasagem === 'number' && p.escola.defasagem <= 1) score += 3;

    if (npcId === 'gojo') {
        score += Math.min(20, Math.floor(((Number(a.energia)||0) + (Number(a.controle_energia)||0)) / 4));
        if (detectaMotivoGojo(p)) score += 15;
    } else if (npcId === 'maki') {
        score += Math.min(20, Math.floor(somaFisicos(p) / 4));
        if (p && p.restricao) score += 10;
    } else if (npcId === 'nanami') {
        score += Math.min(15, Math.floor(((Number(a.controle_energia)||0) + (Number(a.intelecto)||0)) / 4));
    } else if (npcId === 'yaga') {
        score += 10;
        if (p && p.escola && p.escola.matriculado) score += 5;
    } else {
        score += Math.min(10, Math.floor(((Number(a.energia)||0) + (Number(a.forca)||0)) / 6));
    }
    // presença recente
    const n = p && p.npc;
    if (n && n.ultimo_acao_ts && (agora() - n.ultimo_acao_ts) < 2 * 24 * 60 * 60 * 1000) score += 5;
    if (p && p.mentor) score -= 10; // já tem mentor
    return Math.max(0, Math.min(100, score));
}

function detectaMotivoGojo(p) {
    const m = detectarMotivo(p);
    return !!(m && m.npc === 'gojo');
}

function criarConvite(p, npcId, motivo) {
    const n = garantirEstadoNpc(p);
    if (!n) return null;
    const comp = compatibilidade(p, npcId);
    n.convite = { npcId, motivo: motivo || 'observacao', criado_em: agora(), expira_em: agora() + 30 * 60 * 1000, compat: comp };
    return n.convite;
}

function conviteAtivo(p) {
    const n = p && p.npc;
    if (!n || !n.convite) return null;
    if (n.convite.expira_em && n.convite.expira_em < agora()) { n.convite = null; return null; }
    return n.convite;
}

function limparConvite(p) {
    const n = garantirEstadoNpc(p);
    if (n) n.convite = null;
}

function motivoTexto(motivo) {
    const map = {
        anomalia: 'você mostrou potencial acima do normal em missões/exorcismos',
        energia_perigosa: 'sua energia amaldiçoada é grande demais para seu controle atual',
        herdeiro: 'seu clã e seu domínio chamam atenção',
        talento_bruto: 'seu físico está muito acima da média para o seu grau',
        indicacao: 'alguém indicou você para treinamento',
        observacao: 'vi você em ação e gostei do que vi'
    };
    return map[motivo] || map.observacao;
}

function nomeNpc(npcId) {
    const n = NPCS.obterNpc(npcId);
    return n ? n.nome : npcId;
}

// ── Gatilho espontâneo (para ser chamado pelo dispatcher) ──────

function pickNpcPorEvento(evento, p) {
    // Retorno após ausência longa (aluno/mentor)
    const aus = p && p.npc && Number(p.npc._ausente_dias || 0);
    const matriculado = !!(p && p.escola && p.escola.matriculado);
    if (aus >= 3 && (matriculado || p.mentor)) {
        const npcRetorno = p.mentor || 'yaga';
        return { npcId: npcRetorno, tipo: 'comentario', eventoForcado: 'retorno' };
    }
    // Recrutamento tem prioridade se houver motivo
    const rec = detectarMotivo(p);
    if (rec && !p.mentor && !cooldownAtivo(p, rec.npc, 'negativa_ate') && !cooldownAtivo(p, rec.npc, 'recusa_ate')) {
        return { npcId: rec.npc, tipo: 'recrutamento', motivo: rec.motivo };
    }
    // Gatilhos de presença por evento (mensagem curta, sem convite)
    const mapa = {
        missao: { npcId: 'nanami', tipo: 'comentario' },
        missao_concluida: { npcId: 'nanami', tipo: 'comentario' },
        exorcismo: { npcId: 'nanami', tipo: 'comentario' },
        exorcismo_concluido: { npcId: 'nanami', tipo: 'comentario' },
        exploracao: { npcId: 'yaga', tipo: 'comentario' },
        exploracao_concluida: { npcId: 'yaga', tipo: 'comentario' },
        duelo: { npcId: 'maki', tipo: 'comentario' },
        duelo_fim: { npcId: 'maki', tipo: 'comentario' },
        treino: { npcId: 'maki', tipo: 'comentario' },
        exame: { npcId: 'yaga', tipo: 'comentario' },
        exame_passou: { npcId: 'yaga', tipo: 'comentario' },
        avancar: { npcId: 'yaga', tipo: 'comentario' },
        avancou: { npcId: 'yaga', tipo: 'comentario' },
        escola: { npcId: 'yaga', tipo: 'comentario' }
    };
    return mapa[evento] || null;
}

function mensagemComentario(npcId, evento, p) {
    const nome = (p && p.nome) || 'você';
    const msgs = {
        nanami: {
            missao: `Nanami te observa de longe. "Bom trabalho, ${nome}. Mas não relaxa — o próximo serviço não espera."`,
            missao_concluida: `Nanami: "Missão concluída, ${nome}. Registre o que aprendeu e siga em frente."`,
            exorcismo: `Nanami comenta: "Você terminou o exorcismo. Eficiente. Isso é o mínimo."`,
            exorcismo_concluido: `Nanami comenta: "Exorcismo concluído. Eficiente. Isso é o mínimo."`,
            retorno: `Nanami: "Você sumiu por uns dias, ${nome}. Trabalho de feiticeiro não espera rotina."`,
            default: `Nanami: "Continue trabalhando com consistência, ${nome}."`
        },
        yaga: {
            exploracao: `Yaga aparece por perto. "Voltou inteiro da exploração, ${nome}? Bom. Relate o que viu."`,
            exploracao_concluida: `Yaga aparece por perto. "Voltou inteiro da exploração, ${nome}? Bom. Relate o que viu."`,
            exame: `Yaga: "Exame concluído. O resultado importa, mas o que você aprendeu importa mais."`,
            exame_passou: `Yaga: "Você passou no exame, ${nome}. Continue com disciplina."`,
            avancar: `Yaga: "Um avanço importante, ${nome}. Não deixe o grau subir mais rápido que sua cabeça."`,
            avancou: `Yaga: "Um avanço importante, ${nome}. Não deixe o grau subir mais rápido que sua cabeça."`,
            escola: `Yaga: "Vi que você esteve na escola. Isso é o básico para crescer."`,
            retorno: `Yaga: "Você ficou dias sem aparecer, ${nome}. Na escola, ausência também é aprendizado perdido."`,
            default: `Yaga: "Continue firme, ${nome}."`
        },
        maki: {
            duelo: `Maki cruza os braços. "Vi seu duelo, ${nome}. Dá pra melhorar — mas não foi ruim."`,
            duelo_fim: `Maki cruza os braços. "Duelo encerrado, ${nome}. Dá pra melhorar — mas não foi ruim."`,
            treino: `Maki: "Treinando de novo? Bom. Força sem disciplina não serve pra nada."`,
            retorno: `Maki: "Sumiu, ${nome}? Se quer ficar forte, não desaparece assim."`,
            default: `Maki: "Não para, ${nome}."`
        },
        gojo: {
            retorno: `Gojo sorri. "Olha só, ${nome} voltou. Achei que tinha desistido."`,
            default: `Gojo sorri. "Ei, ${nome}. Você está ficando interessante."`
        }
    };
    const m = msgs[npcId] || msgs.yaga || {};
    return m[evento] || m.default || `${nomeNpc(npcId)} te nota de passagem.`;
}

async function tentarGatilho(ctx, evento = 'acao') {
    try {
        const p = ctx && ctx.personagem;
        const from = ctx && ctx.from;
        const sender = ctx && ctx.sender;
        if (!p || !from) return null;
        if (typeof from === 'string' && !from.endsWith('@g.us')) return null;
        if (Number(ctx.universoId) !== 2) return null;
        // nunca no meio de duelo
        if (sender && emDueloAtivo(sender)) return null;
        if (!jogadorAtivo(p)) return null;
        if (!podeFalarEspontaneo(p)) return null;

        const pick = pickNpcPorEvento(evento, p);
        if (!pick) return null;

        // chance pequena para não spammar (40% quando elegível)
        if (Math.random() > 0.40) return null;

        // Recrutamento: cria convite (se compatível)
        if (pick.tipo === 'recrutamento') {
            if (conviteAtivo(p)) return null;
            if (p.mentor) return null;
            const comp = compatibilidade(p, pick.npcId);
            if (comp < 35) return null;
            criarConvite(p, pick.npcId, pick.motivo);
            marcarContato(p);
            p.npc.ultimo_gatilho = evento;
            const npc = NPCS.obterNpc(pick.npcId);
            const nome = npc ? npc.nome : pick.npcId;
            return `👀 *${nome}* notou você.\n\n"${nome}": "${motivoTexto(pick.motivo).charAt(0).toUpperCase() + motivoTexto(pick.motivo).slice(1)}. Quero falar com você."\n\n📩 *Convite de recrutamento/mentoria*\n➔ *!rpg mentor aceitar* — aceitar\n➔ *!rpg mentor recusar* — recusar\n➔ *!rpg falar ${pick.npcId} [mensagem]* — conversar antes de decidir\n_(convite expira em 30 min)_`;
        }

        // Comentário espontâneo
        marcarContato(p);
        const eventoMsg = pick.eventoForcado || evento;
        p.npc.ultimo_gatilho = eventoMsg;
        if (p.npc._ausente_dias) p.npc._ausente_dias = 0;
        return `💬 ${mensagemComentario(pick.npcId, eventoMsg, p)}`;
    } catch (e) {
        return null;
    }
}

async function notificar(ctx, evento = 'acao') {
    try {
        registrarAcao(ctx, evento);
        if (!ctx || !ctx.personagem || Number(ctx.universoId) !== 2) return null;
        if (ctx.pularPresenca) return null;
        return await tentarGatilho(ctx, evento);
    } catch (e) {
        return null;
    }
}

module.exports = {
    registrarAcao,
    notificar,
    tentarGatilho,
    jogadorAtivo,
    podeFalarEspontaneo,
    compatibilidade,
    detectarMotivo,
    cooldownAtivo,
    setCooldown,
    criarConvite,
    conviteAtivo,
    limparConvite,
    motivoTexto,
    nomeNpc,
    hojeStr
};
