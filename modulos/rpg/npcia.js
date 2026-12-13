// modulos/rpg/npcia.js
// Entrega 7H — IA dos NPCs (infra).
//
// Dois pontos de entrada:
//   executar(ctx, sub, args)  → !rpg falar [npc] [mensagem]
//   tratarResposta(...)       → chamado pelo comandos.js em toda mensagem de
//                                 texto de grupo que não é comando (via index.tratarRespostaNpc)
//
// A conversa (até 10 trocas ou 20 min) fica em memória, chave `${from}|${sender}`.
// A fala vem da IA (Groq) ou, sem chave/erro/timeout, da fala de reserva da ficha.

const NPCS = require('./dados/jjk_npcs');
const GROQ = require('../groqIA');

const PRAZO_MS = 20 * 60 * 1000;
const MAX_TROC = 10;
const MAX_MENSAGENS_CONTEXTO = 6;

// `${grupo}|${sender}` -> conversa ativa.
const conversas = new Map();

function chave(from, sender) {
    return `${from}|${sender}`;
}

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// Zera conversas vencidas (mesmo padrão de cadastro/distribuir).
function limparExpiradas() {
    const agora = Date.now();
    for (const [k, c] of conversas) {
        if (agora > c.limite) conversas.delete(k);
    }
}

// Conversa ativa do jogador neste grupo, ou null.
function garantirConversa(from, sender) {
    limparExpiradas();
    const k = chave(from, sender);
    let c = conversas.get(k);
    if (c && Date.now() > c.limite) {
        conversas.delete(k);
        c = null;
    }
    return c || null;
}

function novaConversa(from, sender, npcId) {
    const agora = Date.now();
    const c = { npcId, inicio: agora, limite: agora + PRAZO_MS, trocas: 0, mensagens: [], encerrada: false };
    conversas.set(chave(from, sender), c);
    return c;
}

// ── Filtro de saída de IA ──────────────────────────────────────

const REGEX_LINK = /https?:\/\/|www\.|chat\.whatsapp\.com|wa\.me\//i;

// Máximo de 5 linhas; remove links, comandos (começam com "!") e menções (@...).
function filtrarFala(texto) {
    if (!texto) return null;
    const linhas = String(texto).split('\n').map(l => l.trim()).filter(Boolean);
    const mantidas = [];
    for (const l of linhas) {
        if (REGEX_LINK.test(l)) continue;
        if (l.startsWith('!')) continue;
        if (l.includes('@')) continue;
        mantidas.push(l);
    }
    if (mantidas.length > 5) mantidas.length = 5;
    return mantidas.join('\n');
}

// ── Prompt da ficha ─────────────────────────────────────────────

function montarSistema(npc) {
    let t = `Você é ${npc.nome}, ${npc.tom}.\n`;
    if (npc.tiques && npc.tiques.length) t += `Tiques de linguagem: ${npc.tiques.join(' ')}.\n`;
    t += `Você sabe: ${npc.sabe}.\n`;
    if (npc.nunca_diz && npc.nunca_diz.length) t += `NUNCA diga: ${npc.nunca_diz.join(' ')}.\n`;
    return t;
}

// ── Geração da fala ─────────────────────────────────────────────

function resumoConversa(c) {
    const ultimas = (c.mensagens || []).slice(-MAX_MENSAGENS_CONTEXTO);
    return ultimas.map(m => `"${m}"`).join(', ');
}

async function gerarFala(npc, c) {
    let texto = null;
    try {
        const ultima = c ? c.ultimaMensagem : null;
        const partes = [`Conversação recente (até ${MAX_MENSAGENS_CONTEXTO} últimas): ${resumoConversa(c) || '(nenhuma)'}.`];
        if (ultima) partes.push(`O jogador acabou de dizer: "${ultima}".`);
        const usuario = partes.join('\n');
        texto = await GROQ.chamarIA({
            sistema: montarSistema(npc),
            usuario
        });
    } catch (err) {
        texto = null;
    }
    if (!texto) {
        // Reserva determinística (índice baseado no tamanho da última mensagem).
        const ultima = c ? c.ultimaMensagem : null;
        const idx = (ultima ? String(ultima).length : 0) % npc.falas_reserva.length;
        texto = npc.falas_reserva[idx % npc.falas_reserva.length];
    }
    return filtrarFala(texto);
}

// ── Entrada: !rpg falar [npc] [mensagem] ───────────────────────

function ajudaTexto() {
    return '🏫 Conversa com um NPC do universo 2.\n\n' +
        '➔ *!rpg falar gojo oi* — fala com Gojo (o NPC responde com uma fala).\n' +
        '➔ A conversa dura até 10 trocas ou 20 min; responda com *!rpg falar gojo <mensagem>* ou com reply.';
}

// Registra uma mensagem do jogador na conversa e devolve a conversa.
function registrarMensagem(c, mensagem) {
    c.mensagens.push(mensagem);
    if (c.mensagens.length > 50) c.mensagens.shift();
    c.ultimaMensagem = mensagem;
    c.trocas += 1;
}

async function executar(ctx, sub, args = []) {
    const { from, sender, responder } = ctx;
    if (!(args || []).length) {
        return responder(ajudaTexto());
    }
    const npc = NPCS.obterNpc(args[0]);
    if (!npc) {
        return responder('❌ NPC desconhecido. Use um dos: ' + Object.values(NPCS.NPCS).map(n => n.id).join(', '));
    }
    const mensagem = (args || []).slice(1).join(' ').trim();
    if (!mensagem) {
        return responder('❌ Diga a mensagem: *!rpg falar gojo oi*');
    }

    limparExpiradas();
    let c = garantirConversa(from, sender);
    // Se a conversa já atingiu o teto, recomeça do zero.
    if (c && c.trocas >= MAX_TROC) {
        conversas.delete(chave(from, sender));
        c = null;
    }
    if (!c) c = novaConversa(from, sender, npc.id);
    registrarMensagem(c, mensagem);

    const fala = await gerarFala(npc, c);
    return responder(fala);
}

// ── Hook: resposta do jogador durante uma conversa ──────────────

async function tratarResposta(sock, msg, db, salvarDB, from, sender, texto) {
    try {
        limparExpiradas();
        const c = garantirConversa(from, sender);
        if (!c) return false;
        // O texto da mensagem (não comando) entra na conversa como nova mensagem.
        registrarMensagem(c, texto);
        if (c.trocas > MAX_TROC) c.encerrada = true;

        const npc = NPCS.obterNpc(c.npcId);
        if (!npc) return false;
        const fala = await gerarFala(npc, c);
        try {
            await sock.sendMessage(from, { text: fala }, { quoted: msg });
        } catch (err) {
            console.error('[NPCIA] Falha ao enviar fala:', (err && err.message) || err);
        }
        return true;
    } catch (err) {
        console.error('[NPCIA] Erro ao tratar resposta:', err);
        return false;
    }
}

module.exports = { executar, tratarResposta, filtrarFala, gerarFala, montarSistema };
