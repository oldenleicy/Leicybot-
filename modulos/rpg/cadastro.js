// modulos/rpg/cadastro.js
// Cadastro do personagem em formato de conversa no grupo:
//   nome → idade → sexo → confirmação → personagem criado + narração do mundo.
//
// Dois pontos de entrada:
//   executar(ctx, sub, args)  → !rpg cadastrar [n]  e  !rpg cancelar
//   tratarResposta(...)       → chamado pelo comandos.js em toda mensagem de texto
//                               de grupo que não é comando (via index.tratarRespostaCadastro)
//
// As sessões ficam só em memória (3 min por etapa). Se o bot reiniciar no meio,
// a pessoa simplesmente recomeça — nada foi gravado no db antes da confirmação.
// A escolha do CAMINHO não é feita aqui: vem depois do cadastro.

const fs = require('fs');
const path = require('path');
const Universos = require('./universos');
const Jogador = require('./jogador');
const Narrador = require('./narrador');

const PRAZO_MS = 3 * 60 * 1000;
const NOME_MIN = 2;
const NOME_MAX = 20;
const IDADE_MIN = 12;
const IDADE_MAX = 80;

// `${grupo}|${sender}` -> { universoId, etapa: 'nome'|'idade'|'sexo'|'confirmar', dados, expira }
const sessoes = new Map();

function chave(from, sender) {
    return `${from}|${sender}`;
}

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function limparExpiradas() {
    const agora = Date.now();
    for (const [k, s] of sessoes) {
        if (agora > s.expira) sessoes.delete(k);
    }
}

function moduloExiste(nome) {
    return fs.existsSync(path.join(__dirname, `${nome}.js`));
}

function mencao(sender) {
    return `@${sender.split('@')[0]}`;
}

// ── Validações ──────────────────────────────────────────────────

function validarNome(bruto, db, universoId) {
    const nome = String(bruto || '').replace(/\s+/g, ' ').trim();
    if (nome.length < NOME_MIN || nome.length > NOME_MAX) {
        return { erro: `❌ O nome precisa ter entre ${NOME_MIN} e ${NOME_MAX} caracteres. Tente outro:` };
    }
    if (!/^[\p{L}\p{M}0-9 '.\-]+$/u.test(nome) || (nome.match(/\p{L}/gu) || []).length < 2) {
        return { erro: '❌ Use só letras, números, espaço, apóstrofo, ponto ou hífen (com pelo menos 2 letras). Tente outro:' };
    }
    // nome único por universo (sem diferenciar maiúsculas/acentos) — evita se passar por outro jogador
    const alvo = semAcento(nome);
    const usuarios = db.usuarios || {};
    for (const jid of Object.keys(usuarios)) {
        const p = Jogador.obterPersonagem(usuarios[jid], universoId);
        if (p && semAcento(p.nome) === alvo) {
            return { erro: '❌ Já existe um personagem com esse nome neste universo. Escolha outro:' };
        }
    }
    return { valor: nome };
}

function validarIdade(bruto) {
    const t = semAcento(bruto).replace(/\s*anos?$/, '');
    if (!/^\d{1,3}$/.test(t)) return { erro: `❌ Diga só o número, entre ${IDADE_MIN} e ${IDADE_MAX}. Ex: *22*` };
    const n = parseInt(t, 10);
    if (n < IDADE_MIN || n > IDADE_MAX) return { erro: `❌ A idade precisa estar entre ${IDADE_MIN} e ${IDADE_MAX}. Tente de novo:` };
    return { valor: n };
}

function validarSexo(bruto) {
    const t = semAcento(bruto).replace(/[^a-z0-9]/g, '');
    if (['1', 'm', 'masc', 'masculino', 'homem', 'h'].includes(t)) return { valor: 'Masculino' };
    if (['2', 'f', 'fem', 'feminino', 'mulher'].includes(t)) return { valor: 'Feminino' };
    if (['3', 'o', 'outro', 'nb', 'naobinario'].includes(t)) return { valor: 'Outro' };
    return { erro: '❌ Responda *1* (Masculino), *2* (Feminino) ou *3* (Outro):' };
}

// ── Textos ──────────────────────────────────────────────────────

function promptEtapa(sessao, sender) {
    const uni = Universos.obterUniverso(sessao.universoId);
    const m = mencao(sender);
    switch (sessao.etapa) {
        case 'nome':
            return `1️⃣ ${m}, *qual é o nome do seu personagem?*\n(${NOME_MIN} a ${NOME_MAX} caracteres)`;
        case 'idade':
            return `2️⃣ ${m}, *quantos anos ele(a) tem?*\n(de ${IDADE_MIN} a ${IDADE_MAX})`;
        case 'sexo':
            return `3️⃣ ${m}, *qual o sexo do personagem?*\nResponda: *1* Masculino · *2* Feminino · *3* Outro`;
        case 'confirmar':
            return `✅ ${m}, *confirme o seu personagem:*\n\n` +
                `➔ *Nome:* ${sessao.dados.nome}\n➔ *Idade:* ${sessao.dados.idade} anos\n➔ *Sexo:* ${sessao.dados.sexo}\n` +
                `➔ *Universo:* ${uni.emoji} ${uni.nome}\n\n` +
                `Responda *sim* para criar ou *não* para recomeçar.\n⚠️ O nome não poderá ser trocado depois.`;
        default:
            return '';
    }
}

function textoInicio(sessao, sender) {
    const uni = Universos.obterUniverso(sessao.universoId);
    return `🎭 *CADASTRO — ${uni.emoji} ${uni.nome}*\n\n` +
        `Vamos criar o seu personagem! Responda aqui no grupo, uma mensagem por vez (você tem 3 minutos por etapa).\n` +
        `Para desistir: *!rpg cancelar*\n\n${promptEtapa(sessao, sender)}`;
}

// ── !rpg cadastrar / !rpg cancelar ──────────────────────────────

async function executar(ctx, sub, args) {
    const { from, sender, personagem, universoId, universo, responder } = ctx;
    const k = chave(from, sender);
    limparExpiradas();

    if (sub === 'cancelar') {
        if (!sessoes.has(k)) return responder('ℹ️ Você não tem nenhum cadastro em andamento neste grupo.');
        sessoes.delete(k);
        return responder('🛑 Cadastro cancelado. Quando quiser recomeçar: *!rpg cadastrar*.');
    }

    if (sub !== 'cadastrar') return;

    if (personagem) {
        return responder(`🎭 Você já tem um personagem em ${universo.emoji} *${universo.nome}*: *${personagem.nome}*.\n\nVeja a ficha com *!rpg perfil*.`);
    }

    const existente = sessoes.get(k);
    if (existente && existente.universoId === universoId) {
        existente.expira = Date.now() + PRAZO_MS;
        return responder(`📝 Seu cadastro já está em andamento!\n\n${promptEtapa(existente, sender)}`, { mentions: [sender] });
    }

    const sessao = { universoId, etapa: 'nome', dados: {}, expira: Date.now() + PRAZO_MS };
    sessoes.set(k, sessao);
    return responder(textoInicio(sessao, sender), { mentions: [sender] });
}

// ── Respostas do cadastro (mensagens sem "!") ───────────────────

async function tratarResposta(sock, msg, db, salvarDB, from, sender, texto) {
    const k = chave(from, sender);
    const sessao = sessoes.get(k);
    if (!sessao) return false;

    const t = String(texto || '').trim();
    if (!t) return false; // figurinha, áudio etc. — deixa o fluxo normal seguir

    const enviar = (txt, extra = {}) => sock.sendMessage(from, { text: txt, ...extra }, { quoted: msg });

    if (Date.now() > sessao.expira) {
        sessoes.delete(k);
        await enviar('⌛ Seu cadastro expirou por inatividade. Para recomeçar: *!rpg cadastrar*.').catch(() => {});
        return false; // esta mensagem é conversa normal
    }

    if (!Universos.universoLigado(db, from, sessao.universoId)) {
        sessoes.delete(k);
        await enviar('🔌 Este universo foi desligado no grupo, então o cadastro foi cancelado.').catch(() => {});
        return true;
    }

    const palavra = semAcento(t);
    if (palavra === 'cancelar' || palavra === 'sair') {
        sessoes.delete(k);
        await enviar('🛑 Cadastro cancelado. Quando quiser recomeçar: *!rpg cadastrar*.');
        return true;
    }

    const renovar = () => { sessao.expira = Date.now() + PRAZO_MS; };
    const pedir = (txt) => enviar(txt, { mentions: [sender] });

    if (sessao.etapa === 'nome') {
        const r = validarNome(t, db, sessao.universoId);
        if (r.erro) { await pedir(r.erro); return true; }
        sessao.dados.nome = r.valor; sessao.etapa = 'idade'; renovar();
        await pedir(promptEtapa(sessao, sender));
        return true;
    }

    if (sessao.etapa === 'idade') {
        const r = validarIdade(t);
        if (r.erro) { await pedir(r.erro); return true; }
        sessao.dados.idade = r.valor; sessao.etapa = 'sexo'; renovar();
        await pedir(promptEtapa(sessao, sender));
        return true;
    }

    if (sessao.etapa === 'sexo') {
        const r = validarSexo(t);
        if (r.erro) { await pedir(r.erro); return true; }
        sessao.dados.sexo = r.valor; sessao.etapa = 'confirmar'; renovar();
        await pedir(promptEtapa(sessao, sender));
        return true;
    }

    if (sessao.etapa === 'confirmar') {
        if (['nao', 'n', 'recomecar', 'refazer'].includes(palavra)) {
            sessao.etapa = 'nome'; sessao.dados = {}; renovar();
            await pedir(`🔄 Tudo bem, vamos recomeçar!\n\n${promptEtapa(sessao, sender)}`);
            return true;
        }
        if (!['sim', 's', 'confirmar', 'confirmo'].includes(palavra)) {
            await pedir('Responda *sim* para criar o personagem ou *não* para recomeçar.');
            return true;
        }
        await finalizar(sock, msg, db, salvarDB, from, sender, sessao, k);
        return true;
    }

    return false;
}

async function finalizar(sock, msg, db, salvarDB, from, sender, sessao, k) {
    const uni = Universos.obterUniverso(sessao.universoId);
    if (!db.usuarios[sender]) return;
    const u = db.usuarios[sender];

    // Confere de novo na hora de gravar: o nome pode ter sido tomado enquanto a pessoa respondia.
    const recheck = validarNome(sessao.dados.nome, db, sessao.universoId);
    if (recheck.erro) {
        sessao.etapa = 'nome'; sessao.dados = {}; sessao.expira = Date.now() + PRAZO_MS;
        await sock.sendMessage(from, { text: `⚠️ Esse nome acabou de ser escolhido por outro jogador.\n\n${promptEtapa(sessao, sender)}`, mentions: [sender] }, { quoted: msg });
        return;
    }

    const personagem = Jogador.registrarPersonagem(u, sessao.universoId, sessao.dados);
    sessoes.delete(k);
    if (!personagem) {
        await sock.sendMessage(from, { text: `🎭 Você já tem um personagem em ${uni.emoji} *${uni.nome}*. Veja com *!rpg perfil*.` }, { quoted: msg });
        return;
    }
    salvarDB(db);

    await sock.sendMessage(from, {
        text: `🎉 *${personagem.nome}* acaba de nascer em ${uni.emoji} *${uni.nome}*!\n\nVocê começa com ${uni.moeda.emoji} *${personagem.moeda} ${uni.moeda.nome}*.\nAgora, ouça a história do mundo que você escolheu...`
    }, { quoted: msg });

    let fechamento = '🧭 Seu personagem está pronto! Veja a ficha com *!rpg perfil*.';
    if (moduloExiste('progressao')) fechamento += '\n\nA escolha do seu *caminho* vem a seguir: *!rpg caminho*.';

    const ctxNarracao = {
        sock, msg, from, sender, isGroup: true, db, salvarDB, u,
        responder: (txt, extra = {}) => sock.sendMessage(from, { text: txt, ...extra }, { quoted: msg })
    };
    const lore = Universos.carregarDados(sessao.universoId, 'lore');
    if (lore) {
        await Narrador.apresentarUniverso(ctxNarracao, uni, lore, { fechamento, ignorarCooldown: true });
    } else {
        await sock.sendMessage(from, { text: fechamento });
    }
}

module.exports = { executar, tratarResposta };
