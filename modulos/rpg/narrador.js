// modulos/rpg/narrador.js
// Narração em sequência: várias mensagens com pausa de "digitando" entre elas,
// no estilo de uma abertura narrada. Usado pela apresentação dos universos
// (!universo info) e logo depois do cadastro do personagem.
//
// Trava anti-spam:
//  • só uma narração por chat ao mesmo tempo;
//  • cooldown de 45 s por pessoa no !universo info (o cadastro ignora o cooldown).
//
// Para testes: RPG_SEM_PAUSAS=1 no ambiente pula todas as esperas.

const Universos = require('./universos');
const Textos = require('./textos');
const Jogador = require('./jogador');

const esperar = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const emNarracao = new Set();            // chats com narração rodando
const ultimaPorPessoa = new Map();       // sender -> timestamp da última narração pedida
const COOLDOWN_MS = 45 * 1000;

function semPausas() {
    return process.env.RPG_SEM_PAUSAS === '1';
}

// Tempo de "digitação" proporcional ao tamanho do texto (entre 1,8 s e 4,5 s).
function tempoDigitando(texto) {
    return Math.min(4500, Math.max(1800, String(texto).length * 22));
}

// Envia uma lista de blocos em sequência.
// Cada bloco é uma string ou { texto, pausa } (pausa em ms, opcional).
// citar: mensagem a ser citada na PRIMEIRA mensagem (as demais saem sem citação).
async function enviarSequencia(sock, jid, blocos, { citar = null } = {}) {
    for (let i = 0; i < blocos.length; i++) {
        const bloco = typeof blocos[i] === 'string' ? { texto: blocos[i] } : blocos[i];
        const texto = bloco.texto;
        if (!texto) continue;

        if (!semPausas()) {
            try { await sock.sendPresenceUpdate('composing', jid); } catch (e) { /* presença é só efeito visual */ }
            await esperar(bloco.pausa !== undefined ? bloco.pausa : tempoDigitando(texto));
            try { await sock.sendPresenceUpdate('paused', jid); } catch (e) { /* idem */ }
        }

        await sock.sendMessage(jid, { text: texto }, i === 0 && citar ? { quoted: citar } : undefined);
    }
}

// Apresentação narrada de um universo.
// opts.fechamento       → texto final no lugar do padrão (o cadastro usa isso)
// opts.ignorarCooldown  → true no cadastro
async function apresentarUniverso(ctx, uni, lore, opts = {}) {
    const { sock, msg, from, sender, isGroup, db, u } = ctx;

    if (!lore || !Array.isArray(lore.intro) || !lore.intro.length) {
        return ctx.responder(`${Textos.cartaoUniverso(uni)}\n📜 A apresentação narrada deste universo ainda está sendo escrita.`);
    }

    if (emNarracao.has(from)) {
        return ctx.responder('📜 Já estou narrando um universo neste chat. Aguarde o fim da história! 🌫️');
    }
    if (!opts.ignorarCooldown) {
        const ultima = ultimaPorPessoa.get(sender) || 0;
        const restante = COOLDOWN_MS - (Date.now() - ultima);
        if (restante > 0) {
            return ctx.responder(`⏳ Calma! Você poderá ouvir a narração de novo em ${Math.ceil(restante / 1000)}s.`);
        }
    }

    emNarracao.add(from);
    ultimaPorPessoa.set(sender, Date.now());
    try {
        const blocos = [];
        blocos.push({ texto: `${uni.emoji} *${uni.nome.toUpperCase()}*\n_Universo ${uni.id}_`, pausa: 800 });
        lore.intro.forEach(t => blocos.push(t));
        blocos.push(opts.fechamento || textoFechamento(ctx, uni, isGroup, db, from, u));
        await enviarSequencia(sock, from, blocos, { citar: msg });
    } finally {
        emNarracao.delete(from);
    }
}

// Fechamento padrão: diz o que a pessoa pode fazer a seguir, conforme a situação.
function textoFechamento(ctx, uni, isGroup, db, from, u) {
    if (!isGroup) {
        return '🧭 Entre em um grupo onde este universo esteja ligado para jogar.';
    }
    if (!Universos.universoLigado(db, from, uni.id)) {
        return `⚪ Este universo está *desligado* neste grupo. Peça a um administrador: *!universo ${uni.id} on*.`;
    }
    if (u && Jogador.temPersonagem(u, uni.id)) {
        return '🧭 Você já faz parte deste mundo. Veja sua ficha com *!rpg perfil*.';
    }
    return '🧭 Para entrar neste mundo, crie seu personagem com *!rpg cadastrar*.';
}

// Abertura original do cadastro JJK: não depende do lore completo da entrega 7D.
async function apresentarAberturaJjk(ctx, personagem, cla, fechamento) {
    const { sock, msg, from, sender } = ctx;
    if (emNarracao.has(from)) {
        return ctx.responder('📜 Já estou narrando neste chat. Aguarde o fim da história! 🌫️');
    }

    emNarracao.add(from);
    ultimaPorPessoa.set(sender, Date.now());
    try {
        const blocos = [
            { texto: `🌀 *JUJUTSU KAISEN — O DESPERTAR*\n${personagem.nome} · Clã ${cla.nome}`, pausa: 800 },
            `Há perigos que os olhos comuns não alcançam. Medos acumulados deixam marcas no mundo — e algumas delas aprendem a caçar.`,
            `${personagem.nome}, sua história começa sob o legado de ${cla.nome}. A técnica associada ao seu clã é *${cla.tecnica_herdada}*; o que você fará com essa herança ainda depende das suas escolhas.`,
            fechamento
        ];
        await enviarSequencia(sock, from, blocos, { citar: msg });
    } finally {
        emNarracao.delete(from);
    }
}

module.exports = { enviarSequencia, apresentarUniverso, apresentarAberturaJjk };
