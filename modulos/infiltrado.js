// modulos/infiltrado.js
// ─────────────────────────────────────────────────────────────
// INFILTRADO — jogo social de dedução em grupo, inspirado em Among Us.
//
// A nave é comandada por Leicy, a IA de bordo. No início, 3 a 5
// jogadores são sorteados como IMPOSTORES (em segredo, avisados no PV).
// O resto da tripulação recebe cargos individuais com poderes próprios.
// A partida dura de 1 a 3 dias reais e mistura:
//
//  • tarefas de manutenção (a tripulação precisa cumprir);
//  • sabotagens secretas dos impostores (com reparo público);
//  • mortes e armadilhas secretas;
//  • assembleias, acusações e votações;
//  • uma janela obrigatória em que TODO MUNDO precisa acusar alguém;
//  • 3 acusações erradas = expulsão de quem acusou.
//
// Regra de ouro: as AÇÕES acontecem no grupo (para os impostores
// precisarem manter o disfarce). O PV só entrega a ficha secreta e
// relatórios privados de investigação.
//
// Estado persistido em db.grupos[<jid>].infiltrado (JSON puro, sem Set
// nem função), então sobrevive a reinício do bot. A checagem de tempo é
// "lazy" (toda mensagem do grupo) + um intervalo leve de 60s com unref.
// ─────────────────────────────────────────────────────────────

const Estilo = require('../estilo');
const criarUsuarioPadrao = require('./usuarioPadrao');
const { resolverIdentidade, participanteBruto, obterAlvo } = require('./jidUtils');
const { chamarIA } = require('./groqIA');

const DIA_MS = 24 * 60 * 60 * 1000;
const MIN_JOGADORES = 7;
const MAX_JOGADORES = 15;
const MIN_IMPOSTORES = 3;
const MAX_IMPOSTORES = 5;
const DURACAO_LOBBY_MS = 30 * 60 * 1000;
const DURACAO_VOTACAO_MS = 10 * 60 * 1000;
const DURACAO_JANELA_ACUSACAO_MS = 8 * 60 * 60 * 1000;
const INTERVALO_DANO_SABOTAGEM_MS = 30 * 60 * 1000;
const INTERVALO_KILL_MS = 4 * 60 * 60 * 1000;
const INTERVALO_SABOTAGEM_MS = 2 * 60 * 60 * 1000;
const INTERVALO_ARMADILHA_MS = 3 * 60 * 60 * 1000;
const INTERVALO_TAREFA_MS = 45 * 60 * 1000;
const INTERVALO_REPARO_MS = 5 * 60 * 1000;
const INTERVALO_INVESTIGACAO_MS = 30 * 60 * 1000;
const INTERVALO_PROTECAO_MS = 20 * 60 * 1000;
const INTERVALO_ANALISE_MS = 30 * 60 * 1000;
const INTERVALO_MANOBRA_MS = 60 * 60 * 1000;
const INTERVALO_TRANSMISSAO_MS = 20 * 60 * 1000;
const INTERVALO_AUTOPSIA_MS = 20 * 60 * 1000;
const INTERVALO_ACUSACAO_MS = 20 * 60 * 1000;
const MAX_KILLS = 3;
const MAX_SABOTAGENS = 4;
const MAX_ARMADILHAS = 4;
const MAX_REUNIOES = 4;
const MAX_MARCAS = 3;
const EXPIRACAO_RESULTADO_MS = 60 * 60 * 1000;

// ── Sistemas sabotáveis ────────────────────────────────────────
// dano = integridade perdida a cada 30 min enquanto o sistema seguir
// quebrado. reparos = quantos "pontos" de reparo até restaurar.
const SISTEMAS = {
    oxigenio:    { nome: 'Oxigênio',    emoji: '💨', dano: 4, reparos: 2 },
    reator:      { nome: 'Reator',      emoji: '⚛️', dano: 6, reparos: 2 },
    comunicacao: { nome: 'Comunicação', emoji: '📡', dano: 2, reparos: 1 },
    luzes:       { nome: 'Luzes',       emoji: '💡', dano: 2, reparos: 1 },
    portas:      { nome: 'Portas',      emoji: '🚪', dano: 3, reparos: 2 },
    gravidade:   { nome: 'Gravidade',   emoji: '🌀', dano: 3, reparos: 1 }
};
const LISTA_SISTEMAS = Object.keys(SISTEMAS);

// ── Cargos da tripulação ──────────────────────────────────────
// Cada tripulante recebe um cargo. Os cargos são distribuídos sem
// repetição enquanto houver cargos suficientes; o resto vira
// "Tripulante" (sem poder, mas com uma tarefa extra).
const CARGOS = {
    engenheiro: {
        nome: 'Engenheiro', emoji: '🔧',
        desc: 'Seus reparos valem por 2 e nunca falham. É o cargo que mais rápido apaga uma sabotagem.'
    },
    medico: {
        nome: 'Médico', emoji: '🩺',
        desc: 'Pode aplicar 1 protocolo de proteção em alguém (8h) e fazer até 2 autópsias em corpos.'
    },
    detetive: {
        nome: 'Detetive', emoji: '🕵️',
        desc: 'Pode investigar alguém a cada 30 min. O relatório vem no seu PV e pode ser inconclusivo.'
    },
    guarda: {
        nome: 'Guarda', emoji: '🛡️',
        desc: 'Pode proteger alguém por 6h, 2 vezes. Uma morte tentada contra o alvo é bloqueada.'
    },
    cientista: {
        nome: 'Cientista', emoji: '🔬',
        desc: 'Analisa a assinatura energética de uma sabotagem ativa e recebe uma pista privada (2 usos).'
    },
    piloto: {
        nome: 'Piloto', emoji: '🚀',
        desc: 'Uma manobra evasiva por partida: estabiliza a nave e recupera integridade.'
    },
    comunicador: {
        nome: 'Comunicador', emoji: '📻',
        desc: 'Tem 3 transmissões anônimas pelo canal da Leicy (os demais têm 1). O grupo ouve a mensagem, mas não quem falou.'
    },
    mecanico: {
        nome: 'Mecânico', emoji: '⚙️',
        desc: 'Reparos sempre dão certo (mas, diferente do engenheiro, só valem 1 ponto).'
    },
    tripulante: {
        nome: 'Tripulante', emoji: '🧑‍🚀',
        desc: 'Sem poder especial, mas com 4 tarefas. Sua arma é observar, falar e votar bem.'
    }
};
const ORDEM_CARGOS = ['engenheiro', 'medico', 'detetive', 'guarda', 'cientista', 'piloto', 'comunicador', 'mecanico'];

// ── Personalidade da Leicy ────────────────────────────────────
const PERSONA_LEICY = `Você é Leicy, a inteligência artificial da nave do jogo "INFILTRADO", um jogo social de dedução entre tripulantes e impostores num grupo de WhatsApp.

Fale em português do Brasil, com no máximo 2 frases curtas, tom de computador de bordo levemente sarcástico, carinhoso e dramático. Pode usar 1 ou 2 emojis.

REGRAS ABSOLUTAS:
- NUNCA revele quem são os impostores, nem cargos secretos, nem informações privadas.
- NUNCA invente jogadores, votos, sabotagens ou mortes que não estejam no contexto.
- Não peça dados pessoais. Não escreva listas, títulos ou markdown.
- Responda apenas com a fala da Leicy, sem aspas e sem "Leicy:".`;

// ── Helpers gerais ────────────────────────────────────────────
function agora() { return Date.now(); }

function normalizar(txt) {
    return String(txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function embaralhar(lista) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function sortear(lista) { return lista[Math.floor(Math.random() * lista.length)]; }

function nome(jid) { return `@${String(jid || '').split('@')[0]}`; }

function formatarTempo(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return 'agora';
    const min = Math.floor(ms / 60000);
    const h = Math.floor(min / 60);
    const d = Math.floor(h / 24);
    if (d > 0) return `${d}d ${h % 24}h`;
    if (h > 0) return `${h}h ${min % 60}min`;
    return `${Math.max(1, min)}min`;
}

function barraIntegridade(v) {
    const n = Math.max(0, Math.min(10, Math.round(Number(v || 0) / 10)));
    return '█'.repeat(n) + '░'.repeat(10 - n);
}

function cooldownRestante(p, campo, intervalo) {
    const ultimo = Number(p && p[campo]) || 0;
    return Math.max(0, (ultimo + intervalo) - agora());
}

function garantirUsuario(db, jid) {
    if (!db.usuarios) db.usuarios = {};
    if (!db.usuarios[jid]) db.usuarios[jid] = criarUsuarioPadrao();
    return db.usuarios[jid];
}

function premiar(db, jid, valor) {
    const u = garantirUsuario(db, jid);
    u.golds = (u.golds || 0) + valor;
    return u;
}

function garantirGrupo(db, from) {
    if (!db.grupos) db.grupos = {};
    if (!db.grupos[from]) db.grupos[from] = {};
    return db.grupos[from];
}

function obterJogo(db, from) {
    const g = garantirGrupo(db, from);
    return g.infiltrado || null;
}

function gravarJogo(db, from, jogo, salvarDB) {
    const g = garantirGrupo(db, from);
    g.infiltrado = jogo;
    if (typeof salvarDB === 'function') salvarDB(db);
}

async function enviarPV(sock, jid, texto) {
    try {
        await sock.sendMessage(jid, { text: texto });
        return true;
    } catch (e) {
        console.error('[INFILTRADO] Falha ao enviar PV para', jid, '-', e.message || e);
        return false;
    }
}

async function falaLeicy(contexto, fallback) {
    if (process.env.INFILTRADO_SEM_IA === '1') return fallback;
    try {
        const resposta = await chamarIA({ sistema: PERSONA_LEICY, usuario: String(contexto || '') });
        if (!resposta) return fallback;
        const limpo = String(resposta).replace(/^["“”']+|["“”']+$/g, '').replace(/\s+/g, ' ').trim();
        if (limpo.length < 8 || limpo.length > 360) return fallback;
        return limpo;
    } catch (_) {
        return fallback;
    }
}

function jogadoresVivos(jogo) {
    return Object.values(jogo.jogadores || {}).filter(p => p && p.vivo);
}

function jogadoresMortos(jogo) {
    return Object.values(jogo.jogadores || {}).filter(p => p && !p.vivo);
}

function impostoresVivos(jogo) {
    return jogadoresVivos(jogo).filter(p => p.papel === 'impostor');
}

function tripulantesVivos(jogo) {
    return jogadoresVivos(jogo).filter(p => p.papel === 'crew');
}

function obterJogador(jogo, jid) {
    if (!jogo || !jogo.jogadores) return null;
    if (jogo.jogadores[jid]) return jogo.jogadores[jid];
    // tolerância para JIDs @lid / variações de dispositivo: guardamos o
    // participante bruto no lobby como alias (ex.: @lid que mapeia para o
    // mesmo número já resolvido em `jid`).
    const alvo = String(jid || '').split('@')[0].split(':')[0];
    if (!alvo) return null;
    return Object.values(jogo.jogadores).find(p => {
        if (String(p.jid).split('@')[0].split(':')[0] === alvo) return true;
        return Array.isArray(p.aliases) && p.aliases.some(a => String(a).split('@')[0].split(':')[0] === alvo);
    }) || null;
}

function mencaoVivos(jogo) {
    const vivos = jogadoresVivos(jogo);
    return { text: vivos.map(p => nome(p.jid)).join(', '), mentions: vivos.map(p => p.jid) };
}

function cargoInfo(cargo) { return CARGOS[cargo] || CARGOS.tripulante; }

function sistemasAtivos(jogo) {
    return (jogo.sabotagens || []).filter(s => s && !s.resolvida);
}

function sistemaAtivo(jogo, sistema) {
    return sistemasAtivos(jogo).find(s => s.sistema === sistema) || null;
}

function estaProtegido(p) {
    return !!(p && p.protegidoAte && agora() < p.protegidoAte);
}

function consumirArmadilha(p) {
    if (!p || !p.armadilha) return false;
    if (agora() >= Number(p.armadilha.expiraEm || 0)) {
        p.armadilha = null;
        return false;
    }
    p.armadilha = null;
    return true;
}

async function ehAdmin(sock, from, sender, senderBruto) {
    try {
        const meta = await sock.groupMetadata(from);
        const adms = [];
        (meta.participants || []).forEach(p => {
            if (p.admin !== null && p.admin !== undefined) {
                adms.push(p.id);
                const alt = p.phoneNumber || p.pn || p.jid;
                if (alt && alt !== p.id) adms.push(alt);
            }
        });
        return adms.includes(sender) || adms.includes(senderBruto);
    } catch (_) {
        return false;
    }
}

function criarJogadorBase(jid, alias = null) {
    return {
        jid,
        aliases: alias && alias !== jid ? [alias] : [],
        papel: null,
        cargo: null,
        vivo: true,
        entrouEm: agora(),
        tarefas: 0,
        tarefasTotais: 3,
        acusacoes: 0,          // marcas por acusações erradas / silêncio obrigatório
        acusouJanela: false,
        reunioes: 0,
        kills: 0,
        sabotagens: 0,
        armadilhas: 0,
        protegidoAte: 0,
        armadilha: null,
        causaMorte: null,
        ultimaTarefaEm: 0,
        ultimoReparoEm: 0,
        ultimaInvestigacaoEm: 0,
        ultimaProtecaoEm: 0,
        ultimaAnaliseEm: 0,
        ultimaManobraEm: 0,
        ultimaTransmissaoEm: 0,
        ultimaAutopsiaEm: 0,
        ultimoKillEm: 0,
        ultimaSabotagemEm: 0,
        ultimoArmarEm: 0,
        ultimaAcusacaoEm: 0,
        usos: { medico: 1, guarda: 2, cientista: 2, piloto: 1, transmitir: 1, autopsia: 2 }
    };
}

function montarFicha(jogo, p) {
    const prazo = formatarTempo(Math.max(0, jogo.fimEm - agora()));
    if (p.papel === 'impostor') {
        const aliados = (jogo.impostores || []).filter(j => j !== p.jid).map(nome).join(', ') || 'nenhum (você é o único)';
        return `🛰️ 𝗜𝗡𝗙𝗜𝗟𝗧𝗥𝗔𝗗𝗢 · 𝗙𝗜𝗖𝗛𝗔 𝗦𝗘𝗖𝗥𝗘𝗧𝗔

Você é um(a) *IMPOSTOR(A)* a bordo. Ninguém pode saber.

🤝 *Seus aliados:* ${aliados}
🎯 *Objetivo:* eliminar a tripulação, sabotar a nave e sobreviver às votações. Vocês vencem se os impostores superarem a tripulação em número, se a integridade zerar ou se o tempo acabar.

🗡️ *Ações secretas (sempre no grupo, para manter o disfarce):*
• \`!infiltrado sabotar <sistema>\` — cooldown 2h, até ${MAX_SABOTAGENS} por partida.
• \`!infiltrado matar @alvo\` — cooldown 4h, até ${MAX_KILLS} por partida.
• \`!infiltrado armar @alvo\` — armadilha secreta: a próxima ação do alvo falha.
• \`!infiltrado tarefa\` — finja uma tarefa e confunda a tripulação.
• \`!infiltrado transmitir <texto>\` — 1 transmissão anônima para plantar dúvida.
• \`!infiltrado acusar @alvo [motivo]\` — acuse um tripulante antes que acusem você.

⚙️ *Sistemas:* ${LISTA_SISTEMAS.map(s => `${SISTEMAS[s].emoji} ${s}`).join(' · ')}

⚠️ *Regras de ouro:*
• Não revele esta ficha, nem seus aliados, nem prints.
• A tripulação vence se expulsar TODOS os impostores.
• Acusar um inocente 3 vezes expulsa quem acusou.
• Todos precisam acusar alguém na janela obrigatória — inclusive vocês.

⏳ *Tempo de viagem:* ${prazo} restantes.
Boa caçada, infiltrado(a). Leicy está de olho. 🛰️`;
    }

    const c = cargoInfo(p.cargo);
    const extras = [];
    if (p.cargo === 'medico') extras.push('• `!infiltrado curar @alvo` — 1 proteção de 8h.\n• `!infiltrado autopsia @morto` — 2 usos, relatório no PV.');
    if (p.cargo === 'detetive') extras.push('• `!infiltrado investigar @alvo` — relatório privado, pode ser inconclusivo.');
    if (p.cargo === 'guarda') extras.push('• `!infiltrado proteger @alvo` — 2 proteções de 6h.');
    if (p.cargo === 'cientista') extras.push('• `!infiltrado analisar` — 2 pistas privadas sobre sabotagens ativas.');
    if (p.cargo === 'piloto') extras.push('• `!infiltrado manobrar` — 1 manobra evasiva, recupera integridade.');
    if (p.cargo === 'comunicador') extras.push('• `!infiltrado transmitir <texto>` — 3 mensagens anônimas ao grupo.');
    if (p.cargo === 'engenheiro') extras.push('• Seus reparos valem 2 pontos e nunca falham.');
    if (p.cargo === 'mecanico') extras.push('• Seus reparos nunca falham.');
    if (!extras.length) extras.push('• Sem poder especial: observe, converse e vote bem.');
    if (p.cargo !== 'comunicador') extras.push('• `!infiltrado transmitir <texto>` — 1 mensagem anônima ao grupo (Comunicador tem 3).');

    return `🛰️ 𝗜𝗡𝗙𝗜𝗟𝗧𝗥𝗔𝗗𝗢 · 𝗙𝗜𝗖𝗛𝗔 𝗦𝗘𝗖𝗥𝗘𝗧𝗔

Você é *TRIPULANTE* — cargo *${c.emoji} ${c.nome.toUpperCase()}*.

${c.desc}

🧰 *Sua função:*
${extras.join('\n')}
• \`!infiltrado tarefa\` — conclui uma tarefa de manutenção (${p.tarefasTotais} no total).

🎯 *Objetivo:* descobrir e expulsar os impostores antes que a nave caia.
• \`!infiltrado acusar @alvo [motivo]\` — abre uma assembleia.
• \`!infiltrado votar @alvo\` ou \`!infiltrado votar pular\` — vota na assembleia.
• \`!infiltrado reparar <sistema>\` — conserta sabotagens.
• \`!infiltrado status\` — vê a situação pública da nave.

⚠️ *Cuidado:* acusar um inocente 3 vezes faz VOCÊ ser expulso(a). Na janela obrigatória, todos precisam acusar alguém — inclusive os impostores.

⏳ *Tempo de viagem:* ${prazo} restantes.
Confie com moderação. Leicy está de olho. 🛰️`;
}

function comandosDoMenu(jogo) {
    if (!jogo) {
        return [
            '*!infiltrado criar* — abre o lobby da nave',
            '*!infiltrado entrar* — embarca no lobby',
            '*!infiltrado sair* — desiste antes do início',
            `*!infiltrado iniciar [1-3]* — começa a viagem (mín. ${MIN_JOGADORES} jogadores)`,
            '*!infiltrado status* — regras e situação'
        ];
    }
    if (jogo.fase === 'lobby') {
        return [
            '*!infiltrado entrar* — entra na tripulação',
            '*!infiltrado sair* — sai do lobby',
            '*!infiltrado iniciar [1-3]* — inicia (só quem criou ou admin)',
            '*!infiltrado status* — vê quem já embarcou'
        ];
    }
    return [
        '*!infiltrado status* — painel público da nave',
        '*!infiltrado tarefa* — cumpre (ou finge) uma tarefa',
        '*!infiltrado reparar <sistema>* — conserta uma sabotagem',
        '*!infiltrado acusar @alvo [motivo]* — abre assembleia',
        '*!infiltrado votar @alvo* / *!infiltrado votar pular* — vota',
        '*!infiltrado sabotar <sistema>* — (impostores)',
        '*!infiltrado matar @alvo* — (impostores)',
        '*!infiltrado armar @alvo* — (impostores)',
        '*!infiltrado papel* — reenvia sua ficha no PV',
        '*!infiltrado encerrar* — encerra à força (criador/admin)'
    ];
}

function montarMenu(jogo) {
    if (!jogo) {
        return Estilo.menu({
            emoji: '🛰️',
            titulo: 'Infiltrado',
            subtitulo: 'a nave está aceitando tripulantes',
            secoes: [
                { emoji: '🚀', nome: 'COMECE AQUI', itens: [
                    '*!infiltrado criar* — abre o lobby (30 min)',
                    '*!infiltrado entrar* — embarca',
                    `*!infiltrado iniciar [1-3]* — parte (mín. ${MIN_JOGADORES}, máx. ${MAX_JOGADORES})`
                ] },
                { emoji: '🕵️', nome: 'COMO FUNCIONA', itens: [
                    '3 a 5 impostores são sorteados em segredo e avisados no PV.',
                    'Cada tripulante recebe um cargo com poder próprio.',
                    'Impostores sabotam sistemas, matam e armam armadilhas sem se revelar.',
                    'A tripulação cumpre tarefas, repara a nave e acusa suspeitos.',
                    'Acusar um inocente 3 vezes expulsa quem acusou.',
                    'Em algum momento, TODO MUNDO precisa acusar alguém.',
                    'A partida dura de 1 a 3 dias reais.'
                ] },
                { emoji: '⚙️', nome: 'SISTEMAS', itens: [
                    LISTA_SISTEMAS.map(s => `${SISTEMAS[s].emoji} *${SISTEMAS[s].nome}*`).join(' · ')
                ] }
            ],
            rodapeTexto: '*!ajuda infiltrado* para o guia completo'
        });
    }

    if (jogo.fase === 'lobby') {
        const vivos = Object.values(jogo.jogadores || {});
        return Estilo.menu({
            emoji: '🛰️',
            titulo: 'Infiltrado · Lobby',
            subtitulo: 'a nave aguarda a tripulação',
            secoes: [
                { emoji: '🧑‍🚀', nome: `A BORDO (${vivos.length}/${MAX_JOGADORES})`, itens: [
                    vivos.length ? vivos.map(p => `• ${nome(p.jid)}`).join('\n') : '• ninguém ainda...'
                ] },
                { emoji: '⏳', nome: 'STATUS', itens: [
                    `Mínimo para partir: *${MIN_JOGADORES}* jogadores.`,
                    `Lobby expira em: *${formatarTempo(jogo.expiraEm - agora())}*.`,
                    `Criado por: ${nome(jogo.host)}.`
                ] },
                { emoji: '🎮', nome: 'COMANDOS', itens: comandosDoMenu(jogo) }
            ],
            rodapeTexto: '*!infiltrado iniciar 2* para uma viagem de 2 dias'
        });
    }

    return montarStatus(jogo, true);
}

function montarStatus(jogo, incluirComandos = false) {
    const vivos = jogadoresVivos(jogo);
    const mortos = jogadoresMortos(jogo);
    const impVivos = impostoresVivos(jogo).length;
    const tripVivos = tripulantesVivos(jogo).length;
    const ativos = sistemasAtivos(jogo);
    const restante = Math.max(0, jogo.fimEm - agora());
    const linhas = [];

    if (jogo.fase === 'encerrado') {
        const venceuTrip = jogo.vencedor === 'tripulacao';
        linhas.push(jogo.vencedor === 'cancelada' ? '🛑 *PARTIDA ENCERRADA PELA ADMINISTRAÇÃO*' : (venceuTrip ? '🏆 *A TRIPULAÇÃO VENCEU!*' : '☠️ *OS IMPOSTORES VENCERAM!*'));
        linhas.push(`📜 ${jogo.motivoFim || 'A viagem chegou ao fim.'}`);
        linhas.push('');
        linhas.push(`🧑‍🚀 Tripulantes vivos: *${tripVivos}* · 🕵️ Impostores vivos: *${impVivos}*`);
        linhas.push(`⚙️ Integridade final: *${Math.max(0, Math.round(jogo.integridade))}%*`);
        linhas.push(`📋 Tarefas: *${jogo.tarefasConcluidas}/${jogo.tarefasTotais}*`);
        linhas.push('');
        linhas.push('🔎 *Elenco revelado:*');
        Object.values(jogo.jogadores || {}).forEach(p => {
            const c = p.papel === 'impostor' ? '🕵️ IMPOSTOR' : `🧑‍🚀 ${cargoInfo(p.cargo).emoji} ${cargoInfo(p.cargo).nome}`;
            linhas.push(`• ${nome(p.jid)} — ${c}${p.vivo ? '' : ' 💀'}`);
        });
        return linhas.join('\n');
    }

    const faseTxt = jogo.reuniao ? '🗳️ ASSEMBLEIA' : (jogo.fase === 'ativo' ? '🚀 EM VIAGEM' : jogo.fase.toUpperCase());
    linhas.push(`🛰️ *INFILTRADO · ${faseTxt}*`);
    linhas.push('');
    linhas.push(`⚙️ Integridade: *${Math.max(0, Math.round(jogo.integridade))}%* ${barraIntegridade(jogo.integridade)}`);
    linhas.push(`⏳ Tempo restante: *${formatarTempo(restante)}*`);
    linhas.push(`🧑‍🚀 Tripulação viva: *${tripVivos}* · 🕵️ Impostores vivos: *${impVivos}*`);
    linhas.push(`📋 Tarefas: *${jogo.tarefasConcluidas}/${jogo.tarefasTotais}*`);
    linhas.push('');

    if (jogo.reuniao) {
        const r = jogo.reuniao;
        const votos = Object.values(r.votos || {});
        const sim = votos.filter(v => v === r.acusado).length;
        const pular = votos.filter(v => v === 'pular').length;
        linhas.push('🗳️ *ASSEMBLEIA EM CURSO*');
        linhas.push(`Acusação de ${nome(r.acusador)} contra ${nome(r.acusado)}.`);
        if (r.motivo) linhas.push(`📝 Motivo: _${r.motivo}_`);
        linhas.push(`Votos: *${sim}* a favor · *${pular}* pular · *${Math.max(0, vivos.length - votos.length)}* faltando.`);
        linhas.push(`Encerra em *${formatarTempo(r.prazo - agora())}*.`);
        linhas.push(`Vote: \`!infiltrado votar ${nome(r.acusado)}\` ou \`!infiltrado votar pular\`.`);
        linhas.push('');
    }

    if (jogo.janelaAcusacao) {
        const faltam = vivos.filter(p => !p.acusouJanela).length;
        linhas.push('⚖️ *JANELA DE ACUSAÇÃO OBRIGATÓRIA*');
        linhas.push(`Cada jogador vivo precisa acusar alguém. Faltam *${faltam}*.`);
        linhas.push(`Fecha em *${formatarTempo(jogo.janelaAcusacao.prazo - agora())}*. Quem não acusar leva 1 marca (3 marcas = expulsão).`);
        linhas.push('');
    }

    if (ativos.length) {
        linhas.push('🚨 *SABOTAGENS ATIVAS*');
        ativos.forEach(s => {
            const sis = SISTEMAS[s.sistema] || { nome: s.sistema, emoji: '⚠️' };
            linhas.push(`${sis.emoji} *${sis.nome}* — reparos restantes: *${s.reparosRestantes}* (\`!infiltrado reparar ${s.sistema}\`)`);
        });
        linhas.push('');
    }

    linhas.push('🧑‍🚀 *A BORDO*');
    vivos.forEach(p => {
        const marca = p.acusacoes > 0 ? ` · ⚠️ ${p.acusacoes}/${MAX_MARCAS}` : '';
        linhas.push(`• ${nome(p.jid)}${marca}`);
    });
    if (mortos.length) {
        linhas.push('');
        linhas.push('💀 *CORPOS/CADASTROS ENCERRADOS*');
        mortos.forEach(p => linhas.push(`• ${nome(p.jid)} — ${p.causaMorte || 'fim da linha'}`));
    }

    if (incluirComandos) {
        linhas.push('');
        linhas.push('🎮 *COMANDOS*');
        linhas.push(comandosDoMenu(jogo).join('\n'));
    }

    return linhas.join('\n');
}

async function iniciarPartida(sock, from, jogo, dias, db, salvarDB) {
    const jids = Object.keys(jogo.jogadores || {});
    const n = jids.length;
    const numImp = Math.max(MIN_IMPOSTORES, Math.min(MAX_IMPOSTORES, Math.ceil(n / 3), n - 3));
    const ordem = embaralhar(jids);
    const impostores = ordem.slice(0, numImp);
    const tripulacao = ordem.slice(numImp);

    const cargos = embaralhar(ORDEM_CARGOS);
    let totalTarefas = 0;

    Object.values(jogo.jogadores).forEach(p => {
        p.vivo = true;
        p.papel = impostores.includes(p.jid) ? 'impostor' : 'crew';
        p.cargo = p.papel === 'impostor' ? null : (cargos.shift() || 'tripulante');
        p.tarefas = 0;
        p.tarefasTotais = p.papel === 'crew' ? (p.cargo === 'tripulante' ? 4 : 3) : 0;
        p.acusacoes = 0;
        p.acusouJanela = false;
        p.reunioes = 0;
        p.kills = 0;
        p.sabotagens = 0;
        p.armadilhas = 0;
        p.protegidoAte = 0;
        p.armadilha = null;
        p.causaMorte = null;
        p.usos = { medico: 1, guarda: 2, cientista: 2, piloto: 1, transmitir: p.cargo === 'comunicador' ? 3 : 1, autopsia: 2 };
        if (p.papel === 'crew') totalTarefas += p.tarefasTotais;
    });

    const duracaoMs = dias * DIA_MS;
    jogo.fase = 'ativo';
    jogo.iniciadoEm = agora();
    jogo.duracaoMs = duracaoMs;
    jogo.fimEm = jogo.iniciadoEm + duracaoMs;
    jogo.inicioJanelaEm = jogo.iniciadoEm + Math.floor(duracaoMs / 2);
    jogo.janelaAcusacao = null;
    jogo.janelaConcluida = false;
    jogo.impostores = impostores;
    jogo.integridade = 100;
    jogo.tarefasTotais = totalTarefas;
    jogo.tarefasConcluidas = 0;
    jogo.sabotagens = [];
    jogo.mortes = [];
    jogo.reuniao = null;
    jogo.vencedor = null;
    jogo.motivoFim = null;
    jogo.expiraEm = null;
    jogo.ultimoCicloEm = jogo.iniciadoEm;
    gravarJogo(db, from, jogo, salvarDB);

    // Fichas secretas no privado. Nunca anunciar quem falhou no grupo —
    // isso entregaria justamente os impostores.
    let falhasPV = 0;
    for (const jid of jids) {
        const p = obterJogador(jogo, jid);
        if (!p) continue;
        const ok = await enviarPV(sock, p.jid, montarFicha(jogo, p));
        if (!ok) falhasPV++;
    }

    const fala = await falaLeicy(
        `A nave acabou de partir com ${n} jogadores, ${numImp} impostores secretos, viagem de ${dias} dia(s). Dê as boas-vindas dramáticas e lembre que todos precisam acusar alguém em algum momento.`,
        `Tripulação de ${n} almas a bordo. ${numImp} impostores respiram entre vocês e eu já sei quem são — mas não vou contar. Boa sorte. 🛰️`
    );

    await sock.sendMessage(from, {
        text: `🚀 *INFILTRADO — A NAVE PARTIU!*

${fala}

🧑‍🚀 *Tripulação:* ${n} jogadores
🕵️ *Impostores:* ${numImp} (sorteados em segredo)
⏳ *Duração:* ${dias} dia(s) — termina em *${formatarTempo(jogo.fimEm - agora())}*

📩 Enviei a ficha secreta de cada um no *privado*. Quem não recebeu, mande *!infiltrado papel* aqui no grupo (eu reenvio sem revelar nada).
${falhasPV ? `⚠️ ${falhasPV} ficha(s) não puderam ser entregues no PV. Mandem um "oi" no meu privado e usem *!infiltrado papel*.` : ''}

🎯 *Tripulação:* cumpram tarefas, reparem sabotagens e descubram os impostores.
🕵️ *Impostores:* sabotem, matem, armem armadilhas e acusem inocentes para manter o disfarce.

⚖️ Em algum momento abre a *janela de acusação obrigatória*: TODO MUNDO precisa acusar alguém. Quem não acusar leva marca — e 3 marcas expulsam.
📊 Painel: *!infiltrado status*`
    });
}

function ajustarTarefasPorMorte(jogo, p) {
    if (!p || p.papel !== 'crew') return;
    const restantes = Math.max(0, (p.tarefasTotais || 0) - (p.tarefas || 0));
    jogo.tarefasTotais = Math.max(jogo.tarefasConcluidas || 0, (jogo.tarefasTotais || 0) - restantes);
}

function verificarFim(jogo) {
    const vivos = jogadoresVivos(jogo);
    const imp = vivos.filter(p => p.papel === 'impostor').length;
    const crew = vivos.length - imp;

    if (imp === 0) {
        return { vencedor: 'tripulacao', motivo: 'Todos os impostores foram expulsos da nave.' };
    }
    if (crew === 0 || imp > crew) {
        return { vencedor: 'impostores', motivo: 'Os impostores superaram a tripulação em número.' };
    }
    if ((jogo.integridade || 0) <= 0) {
        return { vencedor: 'impostores', motivo: 'A integridade da nave chegou a zero.' };
    }
    if (agora() >= jogo.fimEm) {
        return { vencedor: 'impostores', motivo: 'O tempo de viagem acabou com impostores ainda a bordo.' };
    }
    if ((jogo.tarefasTotais || 0) > 0 && (jogo.tarefasConcluidas || 0) >= jogo.tarefasTotais) {
        return { vencedor: 'tripulacao', motivo: 'Todas as tarefas de manutenção foram concluídas.' };
    }
    return null;
}

async function finalizarJogo(sock, from, jogo, db, salvarDB, resultado) {
    if (!jogo || jogo.fase === 'encerrado') return;
    jogo.fase = 'encerrado';
    jogo.vencedor = resultado.vencedor;
    jogo.motivoFim = resultado.motivo;
    jogo.encerradoEm = agora();
    jogo.expiraEm = agora() + EXPIRACAO_RESULTADO_MS;
    jogo.reuniao = null;
    jogo.janelaAcusacao = null;

    const venceuTrip = resultado.vencedor === 'tripulacao';
    const cancelada = resultado.vencedor === 'cancelada';
    Object.values(jogo.jogadores || {}).forEach(p => {
        const venceu = !cancelada && ((venceuTrip && p.papel === 'crew') || (!venceuTrip && p.papel === 'impostor'));
        const bonus = cancelada ? 10 : (venceu ? (p.papel === 'impostor' ? 80 : 50) : 10);
        const u = premiar(db, p.jid, bonus);
        u.infiltrado_partidas = (u.infiltrado_partidas || 0) + 1;
        if (venceu) u.infiltrado_vitorias = (u.infiltrado_vitorias || 0) + 1;
        p.recompensaFinal = bonus;
    });

    gravarJogo(db, from, jogo, salvarDB);

    const revelacao = Object.values(jogo.jogadores || {}).map(p => {
        const papel = p.papel === 'impostor' ? '🕵️ IMPOSTOR' : `🧑‍🚀 ${cargoInfo(p.cargo).emoji} ${cargoInfo(p.cargo).nome}`;
        return `• ${nome(p.jid)} — ${papel}${p.vivo ? '' : ' 💀'}`;
    }).join('\n');

    const fala = await falaLeicy(
        `A partida de INFILTRADO terminou. Vencedor: ${venceuTrip ? 'tripulação' : 'impostores'}. Motivo: ${resultado.motivo}. Faça um encerramento dramático, sem revelar nada além disso.`,
        venceuTrip
            ? 'Sistemas limpos. A tripulação sobreviveu — desta vez. Não baixem a guarda.'
            : 'A nave está silenciosa demais. Os impostores venceram. Eu avisei que alguém estava mentindo.'
    );

    await sock.sendMessage(from, {
        text: `🏁 *INFILTRADO — FIM DE VIAGEM*

${cancelada ? '🛑 *PARTIDA ENCERRADA PELA ADMINISTRAÇÃO*' : (venceuTrip ? '🏆 *A TRIPULAÇÃO VENCEU!*' : '☠️ *OS IMPOSTORES VENCERAM!*')}
📜 ${resultado.motivo}

🛰️ *Leicy:* ${fala}

🔎 *Elenco revelado:*
${revelacao}

💰 *Recompensas:* vencedores +${venceuTrip ? '50' : '80'} 🪙 (tripulação) / +80 🪙 (impostores); os demais +10 🪙.
📊 Use *!infiltrado status* para rever o resultado por 1h.`,
        mentions: Object.values(jogo.jogadores || {}).map(p => p.jid)
    });
}

async function checarFim(sock, from, jogo, db, salvarDB) {
    const resultado = verificarFim(jogo);
    if (!resultado) return false;
    await finalizarJogo(sock, from, jogo, db, salvarDB, resultado);
    return true;
}

async function marcarJogador(sock, from, jogo, p, motivo, db, salvarDB) {
    p.acusacoes = (p.acusacoes || 0) + 1;
    if (p.acusacoes >= MAX_MARCAS) {
        p.vivo = false;
        p.causaMorte = 'expulso(a) por 3 acusações erradas';
        ajustarTarefasPorMorte(jogo, p);
        await sock.sendMessage(from, {
            text: `⚖️ *SENTENÇA DA LEICY:* ${nome(p.jid)} acumulou *${MAX_MARCAS} marcas* (${motivo}) e foi expulso(a) da nave.\n\n🔎 Papel revelado: *${p.papel === 'impostor' ? 'IMPOSTOR' : `TRIPULANTE (${cargoInfo(p.cargo).nome})`}*.`,
            mentions: [p.jid]
        });
        return { ejetado: true, total: p.acusacoes };
    }
    await sock.sendMessage(from, {
        text: `⚠️ *MARCA REGISTRADA:* ${nome(p.jid)} — ${motivo}. Total: *${p.acusacoes}/${MAX_MARCAS}*.`,
        mentions: [p.jid]
    });
    return { ejetado: false, total: p.acusacoes };
}

// ── Tarefas e reparos ─────────────────────────────────────────
async function acaoTarefa(sock, from, jogo, p, msg, db, salvarDB) {
    const espera = cooldownRestante(p, 'ultimaTarefaEm', INTERVALO_TAREFA_MS);
    if (espera > 0) {
        return sock.sendMessage(from, { text: `⏳ Você já mexeu nos painéis há pouco. Espere *${formatarTempo(espera)}* para outra tarefa.` }, { quoted: msg });
    }
    if (sistemaAtivo(jogo, 'portas')) {
        return sock.sendMessage(from, { text: '🚪 As portas estão travadas por uma sabotagem. Repare as *portas* antes de circular pela nave.' }, { quoted: msg });
    }

    p.ultimaTarefaEm = agora();

    if (consumirArmadilha(p)) {
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, {
            text: `⚠️ ${nome(p.jid)} tentou cumprir uma tarefa, mas os controles travaram e faíscas tomaram o corredor. *Alguém armou uma armadilha.*`,
            mentions: [p.jid]
        });
    }

    if (p.papel === 'impostor') {
        // Tarefa falsa: a mensagem pública é idêntica à de um tripulante.
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, { text: `🛠️ ${nome(p.jid)} concluiu uma tarefa de manutenção. A nave respira um pouco melhor.`, mentions: [p.jid] });
    }

    if (p.tarefas >= p.tarefasTotais) {
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, { text: `✅ ${nome(p.jid)}, suas tarefas já estão todas concluídas. Agora é observar e votar.`, mentions: [p.jid] });
    }

    p.tarefas += 1;
    jogo.tarefasConcluidas = (jogo.tarefasConcluidas || 0) + 1;
    jogo.integridade = Math.min(100, (jogo.integridade || 0) + 2);
    gravarJogo(db, from, jogo, salvarDB);

    await sock.sendMessage(from, {
        text: `🛠️ ${nome(p.jid)} concluiu uma tarefa de manutenção. A nave respira um pouco melhor.\n📋 Progresso: *${jogo.tarefasConcluidas}/${jogo.tarefasTotais}*.`,
        mentions: [p.jid]
    });
    return checarFim(sock, from, jogo, db, salvarDB);
}

async function acaoReparar(sock, from, jogo, p, args, msg, db, salvarDB) {
    const sistema = normalizar(args[0] || '');
    if (!sistema || !SISTEMAS[sistema]) {
        return sock.sendMessage(from, {
            text: `❌ Qual sistema? Use: ${LISTA_SISTEMAS.map(s => `\`!infiltrado reparar ${s}\``).join(', ')}`
        }, { quoted: msg });
    }
    const sab = sistemaAtivo(jogo, sistema);
    if (!sab) {
        return sock.sendMessage(from, { text: `✅ O sistema *${SISTEMAS[sistema].nome}* não está sabotado no momento.` }, { quoted: msg });
    }
    const espera = cooldownRestante(p, 'ultimoReparoEm', INTERVALO_REPARO_MS);
    if (espera > 0) {
        return sock.sendMessage(from, { text: `⏳ Suas mãos ainda estão ocupadas. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });
    }

    p.ultimoReparoEm = agora();

    if (consumirArmadilha(p)) {
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, {
            text: `⚠️ ${nome(p.jid)} foi reparar *${SISTEMAS[sistema].nome}* e caiu numa armadilha. O reparo falhou.`,
            mentions: [p.jid]
        });
    }

    const sempreFunciona = p.cargo === 'engenheiro' || p.cargo === 'mecanico';
    const pontos = p.cargo === 'engenheiro' ? 2 : 1;
    const sucesso = sempreFunciona || Math.random() < 0.75;

    if (!sucesso) {
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, {
            text: `🔧 ${nome(p.jid)} tentou reparar *${SISTEMAS[sistema].nome}*, mas os controles não responderam. Tentem de novo.`,
            mentions: [p.jid]
        });
    }

    sab.reparosRestantes = Math.max(0, (sab.reparosRestantes || 1) - pontos);
    if (sab.reparosRestantes <= 0) {
        sab.resolvida = true;
        sab.resolvidaEm = agora();
        jogo.integridade = Math.min(100, (jogo.integridade || 0) + 1);
        gravarJogo(db, from, jogo, salvarDB);
        await sock.sendMessage(from, {
            text: `✅ *SISTEMA RESTAURADO!* ${nome(p.jid)} consertou *${SISTEMAS[sistema].nome}*.\n⚙️ Integridade: *${Math.round(jogo.integridade)}%*.`,
            mentions: [p.jid]
        });
    } else {
        gravarJogo(db, from, jogo, salvarDB);
        await sock.sendMessage(from, {
            text: `🔧 ${nome(p.jid)} avançou no reparo de *${SISTEMAS[sistema].nome}*. Ainda faltam *${sab.reparosRestantes}* ponto(s).`,
            mentions: [p.jid]
        });
    }
    return checarFim(sock, from, jogo, db, salvarDB);
}

// ── Poderes da tripulação ─────────────────────────────────────
async function acaoInvestigar(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.cargo !== 'detetive') return sock.sendMessage(from, { text: '🕵️ Só o *Detetive* pode investigar.' }, { quoted: msg });
    const alvo = obterJogador(jogo, obterAlvo(msg));
    if (!alvo || !alvo.vivo || alvo.jid === p.jid) return sock.sendMessage(from, { text: '❌ Marque ou responda um jogador vivo (não você mesmo).' }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaInvestigacaoEm', INTERVALO_INVESTIGACAO_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Lupa descansando. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });

    p.ultimaInvestigacaoEm = agora();
    if (consumirArmadilha(p)) {
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, { text: `⚠️ A investigação de ${nome(p.jid)} foi interrompida por uma armadilha nos dutos.`, mentions: [p.jid] });
    }

    const luzesQuebradas = !!sistemaAtivo(jogo, 'luzes');
    const certeza = luzesQuebradas ? 0.45 : 0.78;
    let relatorio;
    if (Math.random() > certeza) {
        relatorio = `🔎 *RELATÓRIO CONFIDENCIAL — ${nome(alvo.jid)}*\n\nVestígios inconclusivos. A assinatura está fraca demais${luzesQuebradas ? ' (as luzes sabotadas atrapalharam)' : ''}. Não dá para afirmar nada.`;
    } else if (alvo.papel === 'impostor') {
        relatorio = `🔎 *RELATÓRIO CONFIDENCIAL — ${nome(alvo.jid)}*\n\nEncontrei microfraturas nos dutos, resíduos de sabotagem e um padrão de mentira nas respostas. *Muito suspeito.*`;
    } else {
        relatorio = `🔎 *RELATÓRIO CONFIDENCIAL — ${nome(alvo.jid)}*\n\nNada além de suor, café requentado e tarefas atrasadas. *Sem vestígios de sabotagem.*`;
    }
    const entregue = await enviarPV(sock, p.jid, relatorio);
    gravarJogo(db, from, jogo, salvarDB);
    return sock.sendMessage(from, {
        text: entregue
            ? `📩 ${nome(p.jid)} concluiu uma investigação. O relatório foi enviado no privado.`
            : `📩 ${nome(p.jid)} concluiu uma investigação, mas não consegui entregar o relatório no PV. Mande um "oi" no meu privado e tente de novo.`,
        mentions: [p.jid]
    }, { quoted: msg });
}

async function acaoCurar(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.cargo !== 'medico') return sock.sendMessage(from, { text: '🩺 Só o *Médico* pode aplicar proteção médica.' }, { quoted: msg });
    if ((p.usos.medico || 0) <= 0) return sock.sendMessage(from, { text: '🩺 Seu kit médico está vazio.' }, { quoted: msg });
    const alvo = obterJogador(jogo, obterAlvo(msg));
    if (!alvo || !alvo.vivo) return sock.sendMessage(from, { text: '❌ Marque ou responda um jogador vivo.' }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaProtecaoEm', INTERVALO_PROTECAO_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Espere *${formatarTempo(espera)}* para outro protocolo.` }, { quoted: msg });

    p.ultimaProtecaoEm = agora();
    if (consumirArmadilha(p)) {
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, { text: `⚠️ ${nome(p.jid)} tentou aplicar um protocolo médico, mas a seringa foi sabotada.`, mentions: [p.jid] });
    }
    p.usos.medico -= 1;
    alvo.protegidoAte = Math.max(alvo.protegidoAte || 0, agora() + 8 * 60 * 60 * 1000);
    gravarJogo(db, from, jogo, salvarDB);
    return sock.sendMessage(from, {
        text: `🩺 ${nome(p.jid)} aplicou um protocolo de proteção em ${nome(alvo.jid)} por 8h.`,
        mentions: [p.jid, alvo.jid]
    }, { quoted: msg });
}

async function acaoAutopsia(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.cargo !== 'medico') return sock.sendMessage(from, { text: '🩺 Só o *Médico* pode fazer autópsia.' }, { quoted: msg });
    if ((p.usos.autopsia || 0) <= 0) return sock.sendMessage(from, { text: '🩺 Você já esgotou as autópsias desta viagem.' }, { quoted: msg });
    const alvo = obterJogador(jogo, obterAlvo(msg));
    if (!alvo || alvo.vivo) return sock.sendMessage(from, { text: '❌ Marque ou responda um jogador já morto.' }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaAutopsiaEm', INTERVALO_AUTOPSIA_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Espere *${formatarTempo(espera)}* para outra autópsia.` }, { quoted: msg });

    p.ultimaAutopsiaEm = agora();
    p.usos.autopsia -= 1;
    const causa = alvo.causaMorte || 'causa desconhecida';
    const relatorio = `🩺 *AUTÓPSIA — ${nome(alvo.jid)}*\n\nCausa registrada: *${causa}*.\nPapel: *${alvo.papel === 'impostor' ? 'IMPOSTOR' : `TRIPULANTE (${cargoInfo(alvo.cargo).nome})`}*.\n\nUse essa informação com cuidado: revelar demais pode entregar você.`;
    const entregue = await enviarPV(sock, p.jid, relatorio);
    gravarJogo(db, from, jogo, salvarDB);
    return sock.sendMessage(from, {
        text: entregue
            ? `📩 ${nome(p.jid)} fez uma autópsia. O laudo foi enviado no privado.`
            : `📩 ${nome(p.jid)} fez uma autópsia, mas o laudo não pôde ser entregue no PV. Mande um "oi" no meu privado.`,
        mentions: [p.jid]
    }, { quoted: msg });
}

async function acaoProteger(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.cargo !== 'guarda') return sock.sendMessage(from, { text: '🛡️ Só o *Guarda* pode proteger alguém.' }, { quoted: msg });
    if ((p.usos.guarda || 0) <= 0) return sock.sendMessage(from, { text: '🛡️ Seu escudo já foi usado todas as vezes.' }, { quoted: msg });
    const alvo = obterJogador(jogo, obterAlvo(msg));
    if (!alvo || !alvo.vivo) return sock.sendMessage(from, { text: '❌ Marque ou responda um jogador vivo.' }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaProtecaoEm', INTERVALO_PROTECAO_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Espere *${formatarTempo(espera)}* para outra proteção.` }, { quoted: msg });

    p.ultimaProtecaoEm = agora();
    if (consumirArmadilha(p)) {
        gravarJogo(db, from, jogo, salvarDB);
        return sock.sendMessage(from, { text: `⚠️ ${nome(p.jid)} tentou armar um escudo, mas o equipamento estava sabotado.`, mentions: [p.jid] });
    }
    p.usos.guarda -= 1;
    alvo.protegidoAte = Math.max(alvo.protegidoAte || 0, agora() + 6 * 60 * 60 * 1000);
    gravarJogo(db, from, jogo, salvarDB);
    return sock.sendMessage(from, {
        text: `🛡️ ${nome(p.jid)} posicionou um escudo ao redor de ${nome(alvo.jid)} por 6h.`,
        mentions: [p.jid, alvo.jid]
    }, { quoted: msg });
}

async function acaoAnalisar(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.cargo !== 'cientista') return sock.sendMessage(from, { text: '🔬 Só o *Cientista* pode analisar assinaturas.' }, { quoted: msg });
    if ((p.usos.cientista || 0) <= 0) return sock.sendMessage(from, { text: '🔬 Seus sensores já foram usados todas as vezes.' }, { quoted: msg });
    const ativos = sistemasAtivos(jogo);
    if (!ativos.length) return sock.sendMessage(from, { text: '✅ Não há sabotagem ativa para analisar agora.' }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaAnaliseEm', INTERVALO_ANALISE_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Sensores recarregando. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });

    p.ultimaAnaliseEm = agora();
    p.usos.cientista -= 1;
    const sab = sortear(ativos);
    const sis = SISTEMAS[sab.sistema] || { nome: sab.sistema };
    const vivos = jogadoresVivos(jogo);
    const saboteur = obterJogador(jogo, sab.por);
    let suspeito;
    if (saboteur && saboteur.vivo && Math.random() < 0.65) suspeito = saboteur;
    else if (vivos.length) suspeito = sortear(vivos);
    else return sock.sendMessage(from, { text: '✅ Não há mais ninguém vivo para correlacionar à assinatura.' }, { quoted: msg });

    const relatorio = `🔬 *ANÁLISE DE ASSINATURA — ${sis.nome}*\n\nA sabotagem carrega um rastro de acesso de ${nome(suspeito.jid)}. A leitura tem margem de erro — pode ser isca, pode ser o culpado.`;
    const entregue = await enviarPV(sock, p.jid, relatorio);
    gravarJogo(db, from, jogo, salvarDB);
    return sock.sendMessage(from, {
        text: entregue
            ? `📩 ${nome(p.jid)} analisou a sabotagem de *${sis.nome}*. Resultado no privado.`
            : `📩 ${nome(p.jid)} analisou a sabotagem, mas não consegui entregar o resultado no PV. Mande um "oi" no meu privado.`,
        mentions: [p.jid]
    }, { quoted: msg });
}

async function acaoManobrar(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.cargo !== 'piloto') return sock.sendMessage(from, { text: '🚀 Só o *Piloto* pode manobrar a nave.' }, { quoted: msg });
    if ((p.usos.piloto || 0) <= 0) return sock.sendMessage(from, { text: '🚀 Sua única manobra evasiva já foi usada.' }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaManobraEm', INTERVALO_MANOBRA_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Motores recarregando. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });

    p.ultimaManobraEm = agora();
    p.usos.piloto -= 1;
    jogo.integridade = Math.min(100, (jogo.integridade || 0) + 8);
    gravarJogo(db, from, jogo, salvarDB);
    await sock.sendMessage(from, {
        text: `🚀 ${nome(p.jid)} executou uma manobra evasiva e estabilizou a nave. Integridade: *${Math.round(jogo.integridade)}%*.`,
        mentions: [p.jid]
    }, { quoted: msg });
    return checarFim(sock, from, jogo, db, salvarDB);
}

async function acaoTransmitir(sock, from, jogo, p, args, msg, db, salvarDB) {
    if ((p.usos.transmitir || 0) <= 0) return sock.sendMessage(from, { text: '📻 Seu canal anônimo já foi usado todas as vezes.' }, { quoted: msg });
    if (sistemaAtivo(jogo, 'comunicacao')) return sock.sendMessage(from, { text: '📡 A comunicação está sabotada. Repare o sistema antes de transmitir.' }, { quoted: msg });
    const texto = String(args.join(' ') || '').trim();
    if (!texto) return sock.sendMessage(from, { text: '❌ Escreva a mensagem. Ex: `!infiltrado transmitir Desconfiem do silêncio do @fulano`.' }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaTransmissaoEm', INTERVALO_TRANSMISSAO_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Canal ocupado. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });

    p.ultimaTransmissaoEm = agora();
    p.usos.transmitir -= 1;
    const seguro = texto.slice(0, 220).replace(/@/g, '＠');
    gravarJogo(db, from, jogo, salvarDB);
    return sock.sendMessage(from, { text: `📻 *TRANSMISSÃO ANÔNIMA INTERCEPTADA:*\n\n_"${seguro}"_\n\n— fonte não identificada` });
}

// ── Ações dos impostores ──────────────────────────────────────
async function acaoSabotar(sock, from, jogo, p, args, msg, db, salvarDB) {
    if (p.papel !== 'impostor') return sock.sendMessage(from, { text: '❌ Comando não reconhecido. Use *!infiltrado status* para ver suas opções.' }, { quoted: msg });
    if ((p.sabotagens || 0) >= MAX_SABOTAGENS) return sock.sendMessage(from, { text: `🛠️ Você já usou suas ${MAX_SABOTAGENS} sabotagens desta viagem.` }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimaSabotagemEm', INTERVALO_SABOTAGEM_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Seus códigos precisam esfriar. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });

    let sistema = normalizar(args[0] || '');
    if (!sistema || sistema === 'aleatorio' || sistema === 'random') sistema = sortear(LISTA_SISTEMAS);
    if (!SISTEMAS[sistema]) return sock.sendMessage(from, { text: `❌ Sistema inválido. Use: ${LISTA_SISTEMAS.join(', ')}.` }, { quoted: msg });
    if (sistemaAtivo(jogo, sistema)) return sock.sendMessage(from, { text: `❌ *${SISTEMAS[sistema].nome}* já está sabotado. Escolha outro sistema.` }, { quoted: msg });

    p.ultimaSabotagemEm = agora();
    p.sabotagens = (p.sabotagens || 0) + 1;
    jogo.sabotagens.push({
        sistema,
        por: p.jid,
        em: agora(),
        proximoDanoEm: agora() + INTERVALO_DANO_SABOTAGEM_MS,
        reparosRestantes: SISTEMAS[sistema].reparos,
        resolvida: false
    });
    gravarJogo(db, from, jogo, salvarDB);

    await enviarPV(sock, p.jid, `✅ Sabotagem em *${SISTEMAS[sistema].nome}* ativada. Dano a cada 30 min. Não deixe rastro.`);
    return sock.sendMessage(from, {
        text: `🚨 *SABOTAGEM DETECTADA!*\n\n${SISTEMAS[sistema].emoji} O sistema de *${SISTEMAS[sistema].nome}* está fora de controle. A nave perde integridade a cada 30 min.\n\n🔧 Reparos necessários: *${SISTEMAS[sistema].reparos}*. Use \`!infiltrado reparar ${sistema}\`.`
    });
}

async function acaoMatar(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.papel !== 'impostor') return sock.sendMessage(from, { text: '❌ Comando não reconhecido. Use *!infiltrado status* para ver suas opções.' }, { quoted: msg });
    if ((p.kills || 0) >= MAX_KILLS) return sock.sendMessage(from, { text: `🗡️ Você já eliminou ${MAX_KILLS} pessoas nesta viagem. Chega de sangue.` }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimoKillEm', INTERVALO_KILL_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Sua faca ainda está esfriando. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });
    const alvo = obterJogador(jogo, obterAlvo(msg));
    if (!alvo || !alvo.vivo || alvo.jid === p.jid) return sock.sendMessage(from, { text: '❌ Marque ou responda um jogador vivo (não você mesmo).' }, { quoted: msg });
    if (alvo.papel === 'impostor') return sock.sendMessage(from, { text: '🤝 Esse é um aliado. Não desperdice sua lâmina com quem está do seu lado.' }, { quoted: msg });

    p.ultimoKillEm = agora();
    p.kills = (p.kills || 0) + 1;

    if (estaProtegido(alvo)) {
        alvo.protegidoAte = 0;
        gravarJogo(db, from, jogo, salvarDB);
        await enviarPV(sock, p.jid, `⚠️ Sua tentativa contra ${nome(alvo.jid)} foi bloqueada por uma proteção. O alvo sobreviveu.`);
        return sock.sendMessage(from, {
            text: `🛡️ *TENTATIVA DE HOMICÍDIO BLOQUEADA!* Alguém tentou matar ${nome(alvo.jid)}, mas uma proteção impediu. O alvo está vivo.`,
            mentions: [alvo.jid]
        });
    }

    alvo.vivo = false;
    alvo.causaMorte = 'encontrado(a) sem vida nos corredores';
    ajustarTarefasPorMorte(jogo, alvo);
    jogo.integridade = Math.max(0, (jogo.integridade || 0) - 6);
    jogo.mortes.push({ jid: alvo.jid, causa: alvo.causaMorte, em: agora() });
    gravarJogo(db, from, jogo, salvarDB);

    await enviarPV(sock, p.jid, `✅ Você eliminou ${nome(alvo.jid)}. A tripulação encontrou o corpo. Integridade -6.`);
    await sock.sendMessage(from, {
        text: `💀 *CORPO ENCONTRADO!*\n\n${nome(alvo.jid)} foi encontrado(a) sem vida nos corredores da nave. Ninguém viu o assassino.\n⚙️ Integridade: *${Math.round(jogo.integridade)}%*.`,
        mentions: [alvo.jid]
    });
    return checarFim(sock, from, jogo, db, salvarDB);
}

async function acaoArmar(sock, from, jogo, p, msg, db, salvarDB) {
    if (p.papel !== 'impostor') return sock.sendMessage(from, { text: '❌ Comando não reconhecido. Use *!infiltrado status* para ver suas opções.' }, { quoted: msg });
    if ((p.armadilhas || 0) >= MAX_ARMADILHAS) return sock.sendMessage(from, { text: `🪤 Você já armou ${MAX_ARMADILHAS} armadilhas nesta viagem.` }, { quoted: msg });
    const espera = cooldownRestante(p, 'ultimoArmarEm', INTERVALO_ARMADILHA_MS);
    if (espera > 0) return sock.sendMessage(from, { text: `⏳ Seu kit de armadilhas está em recarga. Espere *${formatarTempo(espera)}*.` }, { quoted: msg });
    const alvo = obterJogador(jogo, obterAlvo(msg));
    if (!alvo || !alvo.vivo || alvo.jid === p.jid) return sock.sendMessage(from, { text: '❌ Marque ou responda um jogador vivo (não você mesmo).' }, { quoted: msg });
    if (alvo.papel === 'impostor') return sock.sendMessage(from, { text: '🤝 Aliados não entram na sua lista de armadilhas.' }, { quoted: msg });
    if (alvo.armadilha && agora() < alvo.armadilha.expiraEm) return sock.sendMessage(from, { text: '❌ Esse alvo já está com uma armadilha ativa.' }, { quoted: msg });

    p.ultimoArmarEm = agora();
    p.armadilhas = (p.armadilhas || 0) + 1;
    alvo.armadilha = { por: p.jid, em: agora(), expiraEm: agora() + 12 * 60 * 60 * 1000 };
    gravarJogo(db, from, jogo, salvarDB);

    await enviarPV(sock, p.jid, `🪤 Armadilha plantada em ${nome(alvo.jid)}. A próxima tarefa, reparo ou poder do alvo vai falhar.`);
    return sock.sendMessage(from, {
        text: `🌫️ *Leicy:* sensores detectaram uma presença estranha nos corredores. Nada foi encontrado.`
    });
}

// ── Assembleias, acusações e votos ────────────────────────────
function limparMotivo(args) {
    return (args || [])
        .filter(a => !/^@/.test(a) && !/^\d{10,}$/.test(a))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 140);
}

async function abrirReuniao(sock, from, jogo, p, args, msg, db, salvarDB) {
    if (jogo.reuniao) return sock.sendMessage(from, { text: '🗳️ Já existe uma assembleia em curso. Vote na atual antes de acusar outra pessoa.' }, { quoted: msg });
    if (sistemaAtivo(jogo, 'comunicacao')) {
        return sock.sendMessage(from, { text: '📡 A comunicação está sabotada. Ninguém consegue convocar assembleia até o sistema ser reparado.' }, { quoted: msg });
    }
    if ((p.reunioes || 0) >= MAX_REUNIOES) {
        return sock.sendMessage(from, { text: `🗳️ Você já convocou ${MAX_REUNIOES} assembleias nesta viagem. Agora só pode votar.` }, { quoted: msg });
    }
    const espera = cooldownRestante(p, 'ultimaAcusacaoEm', INTERVALO_ACUSACAO_MS);
    if (espera > 0) {
        return sock.sendMessage(from, { text: `⏳ Espere *${formatarTempo(espera)}* para convocar outra assembleia.` }, { quoted: msg });
    }
    const alvo = obterJogador(jogo, obterAlvo(msg));
    if (!alvo) return sock.sendMessage(from, { text: '❌ Marque ou responda quem você está acusando. Ex: `!infiltrado acusar @membro motivo`.' }, { quoted: msg });
    if (alvo.jid === p.jid) return sock.sendMessage(from, { text: '🪞 Acusar a si mesmo não vai convencer ninguém. Escolha outra pessoa.' }, { quoted: msg });
    if (!alvo.vivo) return sock.sendMessage(from, { text: '💀 Esse jogador já está morto. Acuse alguém vivo.' }, { quoted: msg });

    const motivo = limparMotivo(args);
    p.reunioes = (p.reunioes || 0) + 1;
    p.ultimaAcusacaoEm = agora();
    if (jogo.janelaAcusacao) p.acusouJanela = true;

    jogo.reuniao = {
        acusador: p.jid,
        acusado: alvo.jid,
        motivo,
        votos: {},
        abertaEm: agora(),
        prazo: agora() + DURACAO_VOTACAO_MS
    };
    jogo.fase = 'reuniao';
    gravarJogo(db, from, jogo, salvarDB);

    const vivos = mencaoVivos(jogo);
    await sock.sendMessage(from, {
        text: `🚨 *ASSEMBLEIA CONVOCADA!*\n\n${nome(p.jid)} acusa ${nome(alvo.jid)} de ser um impostor.${motivo ? `\n📝 *Motivo:* _${motivo}_` : ''}\n\n🗳️ Todos os vivos devem votar:\n• \`!infiltrado votar ${nome(alvo.jid)}\` — expulsar\n• \`!infiltrado votar pular\` — não expulsar\n\n⏳ A votação fecha em *${formatarTempo(DURACAO_VOTACAO_MS)}*. Maioria simples dos vivos decide.`,
        mentions: vivos.mentions
    }, { quoted: msg });

    // Se a janela obrigatória já foi cumprida por todos, fecha sem esperar.
    if (jogo.janelaAcusacao && jogadoresVivos(jogo).every(j => j.acusouJanela)) {
        await fecharJanelaAcusacao(sock, from, jogo, db, salvarDB);
    }
}

async function registrarVoto(sock, from, jogo, p, args, msg, db, salvarDB) {
    const r = jogo.reuniao;
    if (!r) return sock.sendMessage(from, { text: '🗳️ Não há assembleia em curso. Use `!infiltrado acusar @alvo` para convocar uma.' }, { quoted: msg });

    const bruto = normalizar(args[0] || '');
    let voto;
    if (['pular', 'skip', 'abster', 'abstencao'].includes(bruto)) {
        voto = 'pular';
    } else {
        const alvo = obterJogador(jogo, obterAlvo(msg));
        if (!alvo) return sock.sendMessage(from, { text: `❌ Vote marcando/respondendo o acusado (${nome(r.acusado)}) ou use \`!infiltrado votar pular\`.` }, { quoted: msg });
        if (alvo.jid !== r.acusado) return sock.sendMessage(from, { text: `❌ Nesta assembleia, o único alvo possível é ${nome(r.acusado)}. Para não expulsar ninguém, use \`!infiltrado votar pular\`.` }, { quoted: msg });
        voto = alvo.jid;
    }

    r.votos[p.jid] = voto;
    gravarJogo(db, from, jogo, salvarDB);

    const vivos = jogadoresVivos(jogo);
    const votaram = Object.keys(r.votos).length;
    await sock.sendMessage(from, {
        text: `🗳️ Voto de ${nome(p.jid)} registrado: *${voto === 'pular' ? 'pular' : nome(voto)}*. (${votaram}/${vivos.length} votaram)`,
        mentions: [p.jid]
    }, { quoted: msg });

    if (votaram >= vivos.length) {
        await resolverVotacao(sock, from, jogo, db, salvarDB);
    }
}

async function resolverVotacao(sock, from, jogo, db, salvarDB) {
    if (!jogo.reuniao) return;
    const r = jogo.reuniao;
    const vivos = jogadoresVivos(jogo);
    const votos = Object.values(r.votos || {});
    const sim = votos.filter(v => v === r.acusado).length;
    const pular = votos.filter(v => v === 'pular').length;
    const maioria = Math.ceil(vivos.length / 2);
    const acusado = obterJogador(jogo, r.acusado);
    const acusador = obterJogador(jogo, r.acusador);

    jogo.reuniao = null;
    jogo.fase = 'ativo';

    let texto;
    let alvoEjetado = false;

    if (acusado && acusado.vivo && sim > pular && sim >= maioria) {
        acusado.vivo = false;
        acusado.causaMorte = 'ejetado(a) pela assembleia';
        ajustarTarefasPorMorte(jogo, acusado);
        alvoEjetado = true;

        if (acusado.papel === 'impostor') {
            const simJids = Object.entries(r.votos || {}).filter(([, v]) => v === r.acusado).map(([jid]) => jid);
            if (acusador && acusador.vivo) premiar(db, acusador.jid, 30);
            simJids.forEach(jid => premiar(db, jid, 10));
            texto = `🗳️ *VOTAÇÃO ENCERRADA:* ${sim} a favor · ${pular} pular.\n\n${nome(acusado.jid)} foi *ejetado(a) da nave*.\n\n🔎 Leicy confirma: era *IMPOSTOR*! A tripulação acertou.\n💰 ${nome(r.acusador)} +30 🪙 · quem votou a favor +10 🪙.`;
        } else {
            texto = `🗳️ *VOTAÇÃO ENCERRADA:* ${sim} a favor · ${pular} pular.\n\n${nome(acusado.jid)} foi *ejetado(a) da nave*.\n\n🔎 Leicy confirma: era *TRIPULANTE* (${cargoInfo(acusado.cargo).emoji} ${cargoInfo(acusado.cargo).nome}). A acusação estava errada.`;
        }
    } else {
        texto = `🗳️ *VOTAÇÃO ENCERRADA:* ${sim} a favor · ${pular} pular · ${Math.max(0, vivos.length - votos.length)} não votaram.\n\nNinguém foi ejetado. A nave segue com a mesma tripulação — e as mesmas suspeitas.`;
    }

    gravarJogo(db, from, jogo, salvarDB);
    await sock.sendMessage(from, { text: texto, mentions: Object.values(jogo.jogadores || {}).map(p => p.jid) });

    // Acusação contra inocente sempre deixa marca, mesmo que a votação
    // não tenha conseguido expulsar. Se o alvo era impostor, a tentativa
    // correta não pune o acusador.
    if (acusado && acusado.papel === 'crew' && acusador && acusador.vivo) {
        await marcarJogador(sock, from, jogo, acusador, `acusou ${nome(acusado.jid)}, que era inocente`, db, salvarDB);
        gravarJogo(db, from, jogo, salvarDB);
    }

    if (alvoEjetado && acusado.papel === 'impostor') {
        gravarJogo(db, from, jogo, salvarDB);
    }

    await checarFim(sock, from, jogo, db, salvarDB);
}

async function fecharJanelaAcusacao(sock, from, jogo, db, salvarDB) {
    if (!jogo.janelaAcusacao) return;
    const vivos = jogadoresVivos(jogo);
    const faltantes = vivos.filter(p => !p.acusouJanela);
    const linhas = [];
    const ejetados = [];

    faltantes.forEach(p => {
        p.acusacoes = (p.acusacoes || 0) + 1;
        if (p.acusacoes >= MAX_MARCAS) {
            p.vivo = false;
            p.causaMorte = 'expulso(a) por silêncio na janela obrigatória';
            ajustarTarefasPorMorte(jogo, p);
            ejetados.push(p);
        }
        linhas.push(`• ${nome(p.jid)} — ${p.acusacoes}/${MAX_MARCAS}${p.vivo ? '' : ' 💀'}`);
    });

    jogo.janelaAcusacao = null;
    jogo.janelaConcluida = true;
    gravarJogo(db, from, jogo, salvarDB);

    if (!faltantes.length) {
        await sock.sendMessage(from, { text: '⚖️ *JANELA DE ACUSAÇÃO ENCERRADA:* todos os vivos cumpriram o protocolo e acusaram alguém. Leicy registra a cooperação — por enquanto.' });
    } else {
        const revelacao = ejetados.length
            ? `\n\n🔎 *Expulsos por 3 marcas:*\n${ejetados.map(p => `• ${nome(p.jid)} — ${p.papel === 'impostor' ? 'IMPOSTOR' : `TRIPULANTE (${cargoInfo(p.cargo).nome})`}`).join('\n')}`
            : '';
        await sock.sendMessage(from, {
            text: `⚖️ *JANELA DE ACUSAÇÃO ENCERRADA:* ${faltantes.length} jogador(es) não acusaram ninguém e receberam 1 marca por silêncio suspeito.\n\n${linhas.join('\n')}${revelacao}`,
            mentions: faltantes.map(p => p.jid)
        });
    }

    await checarFim(sock, from, jogo, db, salvarDB);
}

// ── Relógio do jogo (lazy + intervalo leve) ───────────────────
const processandoGrupos = new Set();
let _sock = null;
let _db = null;
let _salvar = null;

async function processarTempo(sock, from, db, salvarDB) {
    if (processandoGrupos.has(from)) return;
    processandoGrupos.add(from);
    try {
        const g = garantirGrupo(db, from);
        const jogo = g.infiltrado;
        if (!jogo) return;
        if (jogo.fase === 'reuniao' && !jogo.reuniao) jogo.fase = 'ativo';
        if (jogo.reuniao && jogo.fase === 'ativo') jogo.fase = 'reuniao';

        // Resultado já anunciado: some depois de 1h.
        if (jogo.fase === 'encerrado') {
            if (jogo.expiraEm && agora() >= jogo.expiraEm) {
                g.infiltrado = null;
                if (typeof salvarDB === 'function') salvarDB(db);
            }
            return;
        }

        // Lobby abandonado.
        if (jogo.fase === 'lobby') {
            if (jogo.expiraEm && agora() >= jogo.expiraEm) {
                g.infiltrado = null;
                if (typeof salvarDB === 'function') salvarDB(db);
                await sock.sendMessage(from, { text: '🧊 *Leicy:* o sinal do lobby de INFILTRADO expirou. Ninguém embarcou a tempo. Use *!infiltrado criar* para abrir outro.' }).catch(() => {});
            }
            return;
        }

        let mudou = false;

        // Assembleia vencida sem todos votarem: resolve com os votos dados.
        if (jogo.reuniao && agora() >= Number(jogo.reuniao.prazo || 0)) {
            await resolverVotacao(sock, from, jogo, db, salvarDB);
            return;
        }

        // Dano contínuo das sabotagens.
        const ativos = sistemasAtivos(jogo);
        const danos = [];
        ativos.forEach(s => {
            if (agora() >= Number(s.proximoDanoEm || 0)) {
                const sis = SISTEMAS[s.sistema] || { nome: s.sistema, emoji: '⚠️', dano: 2 };
                jogo.integridade = Math.max(0, (jogo.integridade || 0) - sis.dano);
                s.proximoDanoEm = agora() + INTERVALO_DANO_SABOTAGEM_MS;
                danos.push(`${sis.emoji} ${sis.nome} (-${sis.dano}%)`);
                mudou = true;
            }
        });
        if (danos.length) {
            gravarJogo(db, from, jogo, salvarDB);
            await sock.sendMessage(from, {
                text: `⚠️ *Leicy:* sabotagem ainda ativa! ${danos.join(' · ')}.\n⚙️ Integridade da nave: *${Math.round(jogo.integridade)}%*.`
            }).catch(() => {});
            if (await checarFim(sock, from, jogo, db, salvarDB)) return;
        }

        // Expirações silenciosas.
        Object.values(jogo.jogadores || {}).forEach(p => {
            if (p.protegidoAte && agora() >= p.protegidoAte) { p.protegidoAte = 0; mudou = true; }
            if (p.armadilha && agora() >= Number(p.armadilha.expiraEm || 0)) { p.armadilha = null; mudou = true; }
        });

        // Abre a janela de acusação obrigatória na metade da viagem.
        if (!jogo.janelaConcluida && !jogo.janelaAcusacao && jogo.inicioJanelaEm && agora() >= jogo.inicioJanelaEm) {
            jogo.janelaAcusacao = {
                abertaEm: agora(),
                prazo: Math.min(agora() + DURACAO_JANELA_ACUSACAO_MS, jogo.fimEm)
            };
            Object.values(jogo.jogadores || {}).forEach(p => { if (p.vivo) p.acusouJanela = false; });
            mudou = true;
            gravarJogo(db, from, jogo, salvarDB);
            const vivos = mencaoVivos(jogo);
            const fala = await falaLeicy(
                'A janela de acusação obrigatória abriu no meio da viagem. Avise que todo jogador vivo precisa acusar alguém e que quem ficar em silêncio leva marca.',
                'Protocolo de transparência ativado. Todo mundo vivo precisa acusar alguém — inclusive quem tem algo a esconder. O silêncio também deixa marcas.'
            );
            await sock.sendMessage(from, {
                text: `⚖️ *JANELA DE ACUSAÇÃO OBRIGATÓRIA ABERTA!*\n\n🛰️ *Leicy:* ${fala}\n\nCada jogador vivo precisa usar \`!infiltrado acusar @alvo [motivo]\` pelo menos uma vez. Quem não acusar até o prazo leva *1 marca* — e 3 marcas expulsam.\n⏳ Fecha em *${formatarTempo(jogo.janelaAcusacao.prazo - agora())}*.`,
                mentions: vivos.mentions
            }).catch(() => {});
        }

        // Fecha a janela no prazo.
        if (jogo.janelaAcusacao && agora() >= Number(jogo.janelaAcusacao.prazo || 0)) {
            await fecharJanelaAcusacao(sock, from, jogo, db, salvarDB);
            return;
        }

        if (mudou) gravarJogo(db, from, jogo, salvarDB);
        await checarFim(sock, from, jogo, db, salvarDB);
    } catch (e) {
        console.error('[INFILTRADO] Erro no relógio do jogo:', e.message || e);
    } finally {
        processandoGrupos.delete(from);
    }
}

async function tickInfiltrado() {
    if (!_sock || !_db) return;
    const grupos = Object.keys(_db.grupos || {});
    for (const from of grupos) {
        if (!_db.grupos[from] || !_db.grupos[from].infiltrado) continue;
        try {
            await processarTempo(_sock, from, _db, _salvar);
        } catch (e) {
            console.error('[INFILTRADO] Tick falhou em', from, '-', e.message || e);
        }
    }
}

if (process.env.INFILTRADO_SEM_TIMER !== '1') {
    const timer = setInterval(tickInfiltrado, 60 * 1000);
    if (timer.unref) timer.unref();
}

async function verificarInfiltrado(sock, msg, db, salvarDB, from) {
    _sock = sock; _db = db; _salvar = salvarDB;
    if (!from) return false;
    await processarTempo(sock, from, db, salvarDB);
    return false; // nunca intercepta a mensagem; só mantém o relógio vivo
}

// ── Roteador ──────────────────────────────────────────────────
const ALIASES = {
    entrarinfiltrado: 'entrar',
    sairinfiltrado: 'sair',
    iniciarinfiltrado: 'iniciar',
    sabotar: 'sabotar',
    matarinfiltrado: 'matar',
    armarinfiltrado: 'armar',
    acusar: 'acusar',
    reuniao: 'acusar',
    votar: 'votar',
    encerrarinfiltrado: 'encerrar',
    infiltradostatus: 'status'
};

const COMANDOS = ['infiltrado', ...Object.keys(ALIASES)];

const GUIA_RAPIDO = `🛰️ *INFILTRADO — GUIA RÁPIDO*

🎮 *Lobby:* \`!infiltrado criar\` → \`!infiltrado entrar\` → \`!infiltrado iniciar [1-3]\` (mín. ${MIN_JOGADORES}).
🕵️ *Impostores (3 a 5, secretos):* \`sabotar <sistema>\`, \`matar @alvo\`, \`armar @alvo\`, \`tarefa\` (falsa), \`acusar @alvo\`.
🧑‍🚀 *Tripulação:* \`tarefa\`, \`reparar <sistema>\`, \`acusar @alvo\`, \`votar @alvo\` / \`votar pular\`, além do poder do seu cargo.
⚖️ *Acusações:* acusar um inocente deixa marca. 3 marcas = expulsão de quem acusou. Na janela obrigatória, todo mundo precisa acusar alguém.
⚙️ *Sistemas:* ${LISTA_SISTEMAS.join(', ')}.
🏁 *Vitória:* tripulação expulsa todos os impostores ou conclui as tarefas; impostores superam a tripulação em número, zeram a integridade ou sobrevivem até o fim do tempo.
📊 \`!infiltrado status\` mostra o painel público.`;

const infiltradoModulo = async (sock, msg, comando, args, db, salvarDB) => {
    try {
        const from = msg.key.remoteJid;
        const sender = resolverIdentidade(msg.key);
        const senderBruto = participanteBruto(msg.key);
        const isGroup = String(from).endsWith('@g.us');
        _sock = sock; _db = db; _salvar = salvarDB;

        if (!isGroup) {
            return sock.sendMessage(from, { text: '❌ O INFILTRADO é um jogo de grupo. Chame o bot num grupo para jogar! 🛰️' }, { quoted: msg });
        }

        let sub;
        let resto;
        if (comando === 'infiltrado') {
            sub = String(args[0] || 'menu').toLowerCase();
            resto = args.slice(1);
        } else {
            sub = ALIASES[comando] || 'menu';
            resto = args;
        }

        let jogo = obterJogo(db, from);

        if (sub === 'ajuda') {
            return sock.sendMessage(from, { text: GUIA_RAPIDO }, { quoted: msg });
        }

        if (sub === 'criar') {
            if (jogo && ['lobby', 'ativo', 'reuniao'].includes(jogo.fase)) {
                return sock.sendMessage(from, { text: '🚀 Já existe uma partida ou lobby de INFILTRADO neste grupo. Termine a atual antes de abrir outra.' }, { quoted: msg });
            }
            jogo = {
                fase: 'lobby',
                host: sender,
                criadoEm: agora(),
                expiraEm: agora() + DURACAO_LOBBY_MS,
                jogadores: {},
                impostores: [],
                integridade: 100,
                tarefasTotais: 0,
                tarefasConcluidas: 0,
                sabotagens: [],
                mortes: [],
                reuniao: null,
                janelaAcusacao: null,
                janelaConcluida: false,
                vencedor: null,
                motivoFim: null,
            };
            jogo.jogadores[sender] = criarJogadorBase(sender, senderBruto);
            gravarJogo(db, from, jogo, salvarDB);
            return sock.sendMessage(from, {
                text: `🛰️ *LOBBY DO INFILTRADO ABERTO!*\n\n${nome(sender)} assumiu o comando da nave.\n\n👥 Mínimo: *${MIN_JOGADORES}* · Máximo: *${MAX_JOGADORES}*\n⏳ O lobby expira em *${formatarTempo(DURACAO_LOBBY_MS)}*.\n\nEntre com *!infiltrado entrar*. Quando o grupo estiver completo, quem criou (ou um admin) usa *!infiltrado iniciar 2* para escolher 1 a 3 dias de viagem.`,
                mentions: [sender]
            }, { quoted: msg });
        }

        if (!jogo) {
            if (['menu', 'status'].includes(sub)) {
                return sock.sendMessage(from, { text: montarMenu(null) }, { quoted: msg });
            }
            return sock.sendMessage(from, { text: '🌌 Não há nenhuma nave de INFILTRADO ativa. Use *!infiltrado criar* para abrir o lobby.' }, { quoted: msg });
        }

        if (jogo.fase === 'encerrado') {
            if (['menu', 'status'].includes(sub)) {
                return sock.sendMessage(from, { text: montarStatus(jogo) }, { quoted: msg });
            }
            if (sub === 'criar') {
                // já tratado acima (fase encerrado não bloqueia), mas por segurança
                return sock.sendMessage(from, { text: '🛰️ Use *!infiltrado criar* para abrir uma nova nave.' }, { quoted: msg });
            }
            return sock.sendMessage(from, { text: '🏁 A partida já terminou. Use *!infiltrado status* para ver o resultado ou *!infiltrado criar* para começar outra.' }, { quoted: msg });
        }

        if (['menu', 'status'].includes(sub)) {
            const texto = jogo.fase === 'lobby' ? montarMenu(jogo) : montarStatus(jogo, true);
            const mentions = Object.values(jogo.jogadores || {}).map(p => p.jid);
            return sock.sendMessage(from, { text: texto, mentions }, { quoted: msg });
        }

        if (sub === 'entrar') {
            if (jogo.fase !== 'lobby') return sock.sendMessage(from, { text: '🚀 A nave já partiu. Espere a próxima partida para embarcar.' }, { quoted: msg });
            if (jogo.jogadores[sender]) return sock.sendMessage(from, { text: '✅ Você já está no lobby.' }, { quoted: msg });
            if (Object.keys(jogo.jogadores).length >= MAX_JOGADORES) return sock.sendMessage(from, { text: `❌ A nave já está cheia (${MAX_JOGADORES} jogadores).` }, { quoted: msg });
            jogo.jogadores[sender] = criarJogadorBase(sender, senderBruto);
            gravarJogo(db, from, jogo, salvarDB);
            const total = Object.keys(jogo.jogadores).length;
            return sock.sendMessage(from, {
                text: `🧑‍🚀 ${nome(sender)} embarcou! *${total}/${MAX_JOGADORES}* a bordo.${total >= MIN_JOGADORES ? `\n\n✅ Já há jogadores suficientes. Quem criou o lobby pode usar *!infiltrado iniciar [1-3]*.` : `\n\nFaltam *${MIN_JOGADORES - total}* para o mínimo.`}`,
                mentions: [sender]
            }, { quoted: msg });
        }

        if (sub === 'sair') {
            if (jogo.fase !== 'lobby') return sock.sendMessage(from, { text: '🚀 A nave já partiu. Não dá para desembarcar no meio da viagem.' }, { quoted: msg });
            if (!jogo.jogadores[sender]) return sock.sendMessage(from, { text: '❌ Você nem está no lobby.' }, { quoted: msg });
            delete jogo.jogadores[sender];
            const restantes = Object.keys(jogo.jogadores);
            if (!restantes.length) {
                garantirGrupo(db, from).infiltrado = null;
                if (typeof salvarDB === 'function') salvarDB(db);
                return sock.sendMessage(from, { text: '🧊 O lobby ficou vazio e foi fechado.' }, { quoted: msg });
            }
            let novoComandante = false;
            if (jogo.host === sender) {
                jogo.host = restantes[0];
                novoComandante = true;
            }
            gravarJogo(db, from, jogo, salvarDB);
            return sock.sendMessage(from, {
                text: `👋 ${nome(sender)} saiu do lobby. Agora são *${restantes.length}* a bordo.${novoComandante ? `\n👑 Novo comandante do lobby: ${nome(jogo.host)}.` : ''}`,
                mentions: [sender, jogo.host]
            }, { quoted: msg });
        }

        if (sub === 'iniciar') {
            if (jogo.fase !== 'lobby') return sock.sendMessage(from, { text: '🚀 A partida já está em andamento.' }, { quoted: msg });
            const total = Object.keys(jogo.jogadores).length;
            if (total < MIN_JOGADORES) return sock.sendMessage(from, { text: `👥 Faltam jogadores. Mínimo: *${MIN_JOGADORES}* (atualmente ${total}).` }, { quoted: msg });
            const ehComandante = sender === jogo.host || await ehAdmin(sock, from, sender, senderBruto);
            if (!ehComandante) return sock.sendMessage(from, { text: '❌ Só quem criou o lobby (ou um admin do grupo) pode iniciar a viagem.' }, { quoted: msg });

            const pedido = parseInt(resto[0], 10);
            const dias = Number.isFinite(pedido) ? Math.max(1, Math.min(3, pedido)) : 2;
            return iniciarPartida(sock, from, jogo, dias, db, salvarDB);
        }

        if (sub === 'papel') {
            const p = obterJogador(jogo, sender);
            if (!p) return sock.sendMessage(from, { text: '❌ Você não está nesta partida.' }, { quoted: msg });
            if (jogo.fase === 'lobby') return sock.sendMessage(from, { text: '🕐 A partida ainda não começou. Sua ficha secreta chega quando a nave partir.' }, { quoted: msg });
            const ok = await enviarPV(sock, p.jid, montarFicha(jogo, p));
            return sock.sendMessage(from, {
                text: ok ? '📩 Reenviei sua ficha secreta no privado.' : '⚠️ Não consegui te chamar no privado. Mande um "oi" para o bot no PV e use *!infiltrado papel* de novo.',
                mentions: [p.jid]
            }, { quoted: msg });
        }

        if (sub === 'encerrar') {
            const ehComandante = sender === jogo.host || await ehAdmin(sock, from, sender, senderBruto);
            if (!ehComandante) return sock.sendMessage(from, { text: '❌ Só quem criou a partida (ou um admin) pode encerrar à força.' }, { quoted: msg });
            return finalizarJogo(sock, from, jogo, db, salvarDB, { vencedor: 'cancelada', motivo: 'A partida foi encerrada manualmente pela administração.' });
        }

        // A partir daqui, só partida ativa.
        if (jogo.fase === 'lobby') {
            return sock.sendMessage(from, { text: '🛰️ A nave ainda está no lobby. Use *!infiltrado entrar*, *!infiltrado sair* ou *!infiltrado iniciar [1-3]*.' }, { quoted: msg });
        }

        if (jogo.fase === 'reuniao' && !jogo.reuniao) jogo.fase = 'ativo';
        if (jogo.reuniao && jogo.fase !== 'reuniao') jogo.fase = 'reuniao';
        const p = obterJogador(jogo, sender);
        if (!p) return sock.sendMessage(from, { text: '👀 Você está assistindo esta partida, mas não faz parte da tripulação.' }, { quoted: msg });
        if (!p.vivo) return sock.sendMessage(from, { text: '💀 Você está morto(a). Pode acompanhar e torcer, mas não pode agir, acusar ou votar.' }, { quoted: msg });

        const bloqueadoNaAssembleia = jogo.reuniao && !['votar', 'status', 'menu', 'papel', 'ajuda', 'encerrar'].includes(sub);
        if (bloqueadoNaAssembleia) {
            return sock.sendMessage(from, { text: '🗳️ A nave está em assembleia. Só é possível votar agora — ações ficam suspensas até a votação terminar.' }, { quoted: msg });
        }

        switch (sub) {
            case 'tarefa':
                return acaoTarefa(sock, from, jogo, p, msg, db, salvarDB);
            case 'reparar':
                return acaoReparar(sock, from, jogo, p, resto, msg, db, salvarDB);
            case 'investigar':
                return acaoInvestigar(sock, from, jogo, p, msg, db, salvarDB);
            case 'curar':
                return acaoCurar(sock, from, jogo, p, msg, db, salvarDB);
            case 'autopsia':
                return acaoAutopsia(sock, from, jogo, p, msg, db, salvarDB);
            case 'proteger':
                return acaoProteger(sock, from, jogo, p, msg, db, salvarDB);
            case 'analisar':
                return acaoAnalisar(sock, from, jogo, p, msg, db, salvarDB);
            case 'manobrar':
                return acaoManobrar(sock, from, jogo, p, msg, db, salvarDB);
            case 'transmitir':
                return acaoTransmitir(sock, from, jogo, p, resto, msg, db, salvarDB);
            case 'sabotar':
                return acaoSabotar(sock, from, jogo, p, resto, msg, db, salvarDB);
            case 'matar':
                return acaoMatar(sock, from, jogo, p, msg, db, salvarDB);
            case 'armar':
                return acaoArmar(sock, from, jogo, p, msg, db, salvarDB);
            case 'acusar':
                return abrirReuniao(sock, from, jogo, p, resto, msg, db, salvarDB);
            case 'votar':
                return registrarVoto(sock, from, jogo, p, resto, msg, db, salvarDB);
            default:
                return sock.sendMessage(from, { text: montarStatus(jogo, true), mentions: Object.values(jogo.jogadores || {}).map(x => x.jid) }, { quoted: msg });
        }
    } catch (e) {
        console.error('[INFILTRADO] Erro no comando:', e);
        try {
            return sock.sendMessage(msg.key.remoteJid, { text: '⚠️ Leicy teve uma pane interna processando esse comando. Tente de novo em instantes.' }, { quoted: msg });
        } catch (_) { /* sem resposta */ }
    }
};

module.exports = infiltradoModulo;
module.exports.infiltradoModulo = infiltradoModulo;
module.exports.default = infiltradoModulo;
module.exports.verificarInfiltrado = verificarInfiltrado;
module.exports.COMANDOS = COMANDOS;
module.exports.processarTempoInfiltrado = processarTempo;



