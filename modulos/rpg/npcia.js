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
const MAX_INPUT_CHARS = 400;

// `${grupo}|${sender}` -> conversa ativa.
const conversas = new Map();

function chave(from, sender) {
    return `${from}|${sender}`;
}

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function limitarTexto(texto, max = MAX_INPUT_CHARS) {
    const t = String(texto || '').replace(/\s+/g, ' ').trim();
    if (t.length <= max) return t;
    return t.slice(0, max).trim();
}

function registrarContatoNpc(db, sender) {
    try {
        const u = db && db.usuarios && db.usuarios[sender];
        if (!u) return;
        const Jogador = require('./jogador');
        const p = Jogador.obterPersonagem(u, '2');
        if (!p) return;
        const n = Jogador.garantirNpc(p);
        const hoje = new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Maputo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
        if (n.dia_contagem !== hoje) { n.dia_contagem = hoje; n.contagem_dia = 0; }
        n.contagem_dia += 1;
        n.ultimo_contato_ts = Date.now();
    } catch (e) { /* contato NPC nunca deve quebrar conversa */ }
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

// ── Despedida / encontro ───────────────────────────────────────

const DESPEDIDAS = [
    'tchau', 'adeus', 'ate mais', 'até mais', 'ate logo', 'até logo', 'ate', 'até',
    'valeu', 'falou', 'flw', 'fui', 'vlw', 'obrigado', 'obrigada', 'brigado', 'brigada',
    'sair', 'encerrar', 'parar', 'stop', 'bye', 'cya', 'fui embora', 'to indo', 'tô indo'
];

function ehDespedida(texto) {
    const t = semAcento(String(texto || '')).trim().replace(/[!.,~]+$/g, '').trim();
    if (!t) return false;
    // mensagem curta que é exatamente uma despedida (ou começa com despedida direta)
    if (DESPEDIDAS.some(d => t === d)) return true;
    // frases curtas tipo "tchau gojo", "valeu nanami"
    if (t.split(/\s+/).length <= 3 && DESPEDIDAS.some(d => t.startsWith(d))) return true;
    return false;
}

function chanceEncontro(npc) {
    const v = Number(npc && npc.encontro);
    if (Number.isFinite(v) && v >= 0 && v <= 1) return v;
    return 0.5;
}

function tentarEncontrar(npc) {
    return Math.random() < chanceEncontro(npc);
}

function mensagemNaoEncontrou(npc) {
    const nomes = {
        gojo: 'Você procurou por Gojo Satoru, mas ele parece estar em outro lugar (ou simplesmente decidiu não aparecer).',
        nanami: 'Você procurou por Nanami, mas ele estava ocupado com trabalho e não foi encontrado agora.',
        yaga: 'Você procurou pelo Diretor Yaga, mas ele não estava por perto no momento.',
        ieiri: 'Você procurou por Ieiri, mas ela não foi encontrada na enfermaria agora.',
        kusakabe: 'Você procurou por Kusakabe, mas ele sumiu discretamente antes de você chegar.',
        'mei mei': 'Você procurou por Mei Mei, mas ela não apareceu... talvez não valesse o tempo dela.',
        utahime: 'Você procurou por Utahime, mas ela não estava disponível no momento.',
        maki: 'Você procurou por Maki, mas não a encontrou desta vez.'
    };
    return '🔎 ' + (nomes[npc.id] || `Você procurou por ${npc.nome}, mas não conseguiu encontrá-lo agora.`) + '\n\nTente de novo com *!rpg falar ' + npc.id + ' [mensagem]*.';
}

function mensagemDespedida(npc) {
    const msgs = {
        gojo: 'Gojo acena de leve, com um sorriso. "Até. Não demora pra ficar interessante, hein?"',
        nanami: 'Nanami ajusta a gravata. "Certo. Volte ao que importa."',
        yaga: 'Yaga faz um aceno firme. "Vá. E cuide-se."',
        ieiri: 'Ieiri faz um gesto displicente. "Tá. Não apareça quebrado de novo."',
        kusakabe: '"... Até." Kusakabe já estava indo embora.',
        'mei mei': 'Mei Mei sorri de canto. "Hmm. Tempo é dinheiro. Até."',
        utahime: 'Utahime cruza os braços. "Certo. Vá com juízo."',
        maki: 'Maki acena rápido. "Tá. Se cuida."'
    };
    return '👋 ' + (msgs[npc.id] || `${npc.nome} se despede e segue o caminho.`);
}

// ── Geração da fala ─────────────────────────────────────────────

function resumoConversa(c) {
    const ultimas = (c.mensagens || []).slice(-MAX_MENSAGENS_CONTEXTO);
    return ultimas.map(m => `"${m}"`).join(', ');
}

async function gerarFala(npc, c, resumoJog = '') {
    let texto = null;
    try {
        const ultima = c ? c.ultimaMensagem : null;
        const partes = [];
        if (resumoJog) partes.push(String(resumoJog));
        partes.push(`Conversação recente (até ${MAX_MENSAGENS_CONTEXTO} últimas): ${resumoConversa(c) || '(nenhuma)'}.`);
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
    const filtrada = filtrarFala(texto);
    // Nunca retornar vazio (pode acontecer se o filtro removeu tudo).
    if (!filtrada) {
        const ultima = c ? c.ultimaMensagem : null;
        const idx = (ultima ? String(ultima).length : 0) % npc.falas_reserva.length;
        return npc.falas_reserva[idx % npc.falas_reserva.length];
    }
    return filtrada;
}

// ── Entrada: !rpg falar [npc] [mensagem] ───────────────────────

function ajudaTexto() {
    const lista = Object.values(NPCS.NPCS).map(n => `• *${n.id}* — ${n.nome}`).join('\n');
    return '🏫 *NPCs (Universo 2 / Jujutsu)*\n\n' +
        lista + '\n\n' +
        '➔ *!rpg falar gojo oi* — procura o NPC e tenta falar com ele.\n' +
        '➔ Nem sempre você encontra: feiticeiros mais ocupados/poderosos são mais difíceis de achar.\n' +
        '➔ A conversa dura até 10 trocas ou 20 min. Para encerrar, diga *tchau* (ou use *!rpg falar [npc] tchau*).';
}

// Registra uma mensagem do jogador na conversa e devolve a conversa.
function registrarMensagem(c, mensagem) {
    c.mensagens.push(mensagem);
    if (c.mensagens.length > 50) c.mensagens.shift();
    c.ultimaMensagem = mensagem;
    c.trocas += 1;
}

// Resumo curto do jogador para o prompt (clã, grau, caminho) quando disponível.
function resumoJogador(ctx) {
    try {
        const p = ctx && ctx.personagem;
        if (!p) return '';
        const partes = [];
        if (p.nome) partes.push(`nome: ${p.nome}`);
        if (p.cla && p.cla.nome) partes.push(`clã: ${p.cla.nome}`);
        else if (p.cla) partes.push(`clã: ${p.cla}`);
        if (p.grau) partes.push(`grau: ${p.grau}`);
        if (p.caminho) partes.push(`caminho: ${p.caminho}`);
        if (p.nivel) partes.push(`nível: ${p.nivel}`);
        return partes.length ? `Jogador: ${partes.join(', ')}.` : '';
    } catch (e) {
        return '';
    }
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
    const mensagem = limitarTexto((args || []).slice(1).join(' '));
    if (!mensagem) {
        return responder('❌ Diga a mensagem: *!rpg falar gojo oi*');
    }

    limparExpiradas();
    let c = garantirConversa(from, sender);

    // Despedida: encerra a conversa, se existir.
    if (ehDespedida(mensagem)) {
        if (c) conversas.delete(chave(from, sender));
        return responder(mensagemDespedida(npc));
    }

    // Se trocou de NPC, ou a conversa já atingiu o teto, recomeça do zero.
    const precisaNova = !c || c.trocas >= MAX_TROC || c.npcId !== npc.id;
    if (c && precisaNova) {
        conversas.delete(chave(from, sender));
        c = null;
    }

    // Procurar o NPC: só quando está iniciando uma conversa nova.
    if (!c) {
        if (!tentarEncontrar(npc)) {
            return responder(mensagemNaoEncontrou(npc));
        }
        c = novaConversa(from, sender, npc.id);
    }

    registrarMensagem(c, mensagem);
    registrarContatoNpc(ctx.db, sender);

    const fala = await gerarFala(npc, c, resumoJogador(ctx));
    return responder(fala);
}

// ── Hook: resposta do jogador durante uma conversa ──────────────

async function tratarResposta(sock, msg, db, salvarDB, from, sender, texto) {
    try {
        limparExpiradas();
        const c = garantirConversa(from, sender);
        if (!c) return false;

        // Se a conversa já atingiu o teto, encerra de forma limpa.
        if (c.trocas >= MAX_TROC) {
            conversas.delete(chave(from, sender));
            try {
                await sock.sendMessage(from, { text: '⏳ A conversa com o NPC chegou ao fim (limite de trocas). Para falar de novo, use *!rpg falar [npc] [mensagem]*.' }, { quoted: msg });
            } catch (e) { /* ignore */ }
            return true;
        }

        const npc = NPCS.obterNpc(c.npcId);
        if (!npc) {
            conversas.delete(chave(from, sender));
            return false;
        }

        // Despedida: o jogador encerra a conversa.
        if (ehDespedida(texto)) {
            conversas.delete(chave(from, sender));
            try {
                await sock.sendMessage(from, { text: mensagemDespedida(npc) }, { quoted: msg });
            } catch (e) { /* ignore */ }
            return true;
        }

        // O texto da mensagem (não comando) entra na conversa como nova mensagem.
        registrarMensagem(c, limitarTexto(texto));
        registrarContatoNpc(db, sender);

        // Monta contexto do jogador (quando houver personagem no universo 2).
        let resumo = '';
        try {
            const Jogador = require('./jogador');
            const Universos = require('./universos');
            const u = (db && db.usuarios && db.usuarios[sender]) ? db.usuarios[sender] : null;
            const pers = u ? Jogador.obterPersonagem(u, '2') : null;
            if (pers) resumo = resumoJogador({ personagem: pers });
        } catch (e) { /* contexto opcional */ }

        const fala = await gerarFala(npc, c, resumo);
        try {
            await sock.sendMessage(from, { text: fala }, { quoted: msg });
        } catch (err) {
            console.error('[NPCIA] Falha ao enviar fala:', (err && err.message) || err);
        }

        // Ao atingir o teto, a sessão fica marcada pelo contador; a próxima
        // mensagem do jogador recebe o aviso de encerramento (bloco acima).
        return true;
    } catch (err) {
        console.error('[NPCIA] Erro ao tratar resposta:', err);
        return false;
    }
}

module.exports = { executar, tratarResposta, filtrarFala, gerarFala, montarSistema };
