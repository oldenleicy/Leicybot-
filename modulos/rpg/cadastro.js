// modulos/rpg/cadastro.js
// Cadastro do personagem em formato de conversa no grupo:
//   nome → idade → sexo → (questionário e distribuição em JJK) → personagem + narração.
//
// Dois pontos de entrada:
//   executar(ctx, sub, args)  → !rpg cadastrar [n]  e  !rpg cancelar
//   tratarResposta(...)       → chamado pelo comandos.js em toda mensagem de texto
//                               de grupo que não é comando (via index.tratarRespostaCadastro)
//
// As sessões ficam só em memória (3 min por etapa de cadastro; 10 min na distribuição).
// Se o bot reiniciar, a pessoa recomeça — nada é gravado antes da conclusão.
// A escolha do CAMINHO não é feita aqui: vem depois do cadastro.

const fs = require('fs');
const path = require('path');
const Universos = require('./universos');
const Jogador = require('./jogador');
const Narrador = require('./narrador');
const CadastroJjk = require('./dados/jjk_cadastro');
const Distribuir = require('./distribuir');

const PRAZO_MS = 3 * 60 * 1000;
const NOME_MIN = 2;
const NOME_MAX = 20;
const IDADE_MIN = 12;
const IDADE_MAX = 80;

// `${grupo}|${sender}` -> sessão efêmera até o cadastro terminar.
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
        if (s.etapa !== 'distribuir' && agora > s.expira) sessoes.delete(k);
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
        case 'pergunta':
            return promptQuestao(sessao, sender);
        case 'distribuir':
            return `🧬 Seu clã já foi revelado. Use *!rpg distribuir* para ver seus 20 pontos livres; você também pode cancelar com *!rpg cancelar*.`;
        default:
            return '';
    }
}

function promptQuestao(sessao, sender) {
    const indice = sessao.indiceQuestao || 0;
    const questao = CadastroJjk.questoes[indice];
    if (!questao) return '';
    const opcoes = questao.opcoes.map((opcao, i) => `*${i + 1}.* ${opcao.texto}`).join('\n');
    return `🧭 ${mencao(sender)} · *PERGUNTA ${indice + 1}/${CadastroJjk.questoes.length}*\n${questao.texto}\n\n${opcoes}\n\nResponda com o número da opção.`;
}

function textoResultadoCla(resultado, tracos) {
    const primeiro = resultado && resultado.primeiro;
    const segundo = resultado && resultado.segundo;
    if (!primeiro) return '⚠️ Não consegui determinar um clã a partir das respostas. Use *!rpg cancelar* e tente novamente.';
    const rotulos = {
        corpo: 'Corpo', energia: 'Energia', armas: 'Armas', estrategia: 'Estratégia',
        tradicao: 'Tradição', rebeldia: 'Rebeldia', sacrificio: 'Sacrifício', equipe: 'Equipe', instinto: 'Instinto'
    };
    const destaques = Object.entries(tracos || {}).sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([traco, pontos]) => `${rotulos[traco] || traco} ${pontos}`).join(' · ');
    return `🧬 *SEU CLÃ: ${primeiro.cla.nome.toUpperCase()}*\n` +
        `Técnica herdada: ${primeiro.cla.tecnica_herdada}\n` +
        `Segundo colocado: *${segundo ? segundo.cla.nome : '—'}*\n` +
        `Traços que mais apareceram nas respostas: ${destaques || 'perfil equilibrado'}.`;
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
        const cancelouDistribuicao = Distribuir.cancelar(from, sender);
        if (!sessoes.has(k) && !cancelouDistribuicao) return responder('ℹ️ Você não tem nenhum cadastro em andamento neste grupo.');
        sessoes.delete(k);
        return responder('🛑 Cadastro cancelado. Quando quiser recomeçar: *!rpg cadastrar*.');
    }

    if (sub !== 'cadastrar') return;

    if (personagem) {
        return responder(`🎭 Você já tem um personagem em ${universo.emoji} *${universo.nome}*: *${personagem.nome}*.\n\nVeja a ficha com *!rpg perfil*.`);
    }

    if (Distribuir.temSessao(from, sender)) {
        return responder('📝 Você ainda tem uma distribuição de pontos pendente. Use *!rpg distribuir* para continuar ou *!rpg cancelar* para desistir.');
    }

    const existente = sessoes.get(k);
    if (existente && existente.universoId === universoId) {
        if (existente.etapa === 'distribuir') {
            return responder(`📝 Seu clã já foi revelado; conclua ou cancele a distribuição atual com *!rpg distribuir confirmar* ou *!rpg cancelar*.`);
        }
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

    if (sessao.etapa === 'distribuir') {
        if (!Universos.universoLigado(db, from, sessao.universoId)) {
            Distribuir.cancelar(from, sender);
            sessoes.delete(k);
            await enviar('🔌 Este universo foi desligado no grupo, então a distribuição foi cancelada sem gravar o personagem.');
            return true;
        }
        await enviar('🧮 Para alocar os pontos, use comandos como *!rpg distribuir velocidade 4*. Veja o estado com *!rpg distribuir*; para desistir, *!rpg cancelar*.');
        return true;
    }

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
        sessao.dados.sexo = r.valor;
        if (Number(sessao.universoId) === 2) {
            sessao.etapa = 'pergunta';
            sessao.indiceQuestao = 0;
            sessao.respostas = [];
            sessao.tracos = {};
            renovar();
            await pedir(promptQuestao(sessao, sender));
            return true;
        }
        sessao.etapa = 'confirmar'; renovar();
        await pedir(promptEtapa(sessao, sender));
        return true;
    }

    if (sessao.etapa === 'pergunta') {
        const indice = sessao.indiceQuestao || 0;
        const questao = CadastroJjk.questoes[indice];
        const escolha = CadastroJjk.validarResposta(questao, t);
        if (escolha < 0) {
            await pedir(`❓ Resposta inválida. Escolha um número de 1 a ${questao.opcoes.length}.\n\n${promptQuestao(sessao, sender)}`);
            return true;
        }
        sessao.respostas[indice] = escolha;
        sessao.tracos = CadastroJjk.pontuarRespostas(sessao.respostas);
        if (indice + 1 < CadastroJjk.questoes.length) {
            sessao.indiceQuestao = indice + 1;
            renovar();
            await pedir(promptQuestao(sessao, sender));
            return true;
        }

        const resultado = CadastroJjk.classificarCla(sessao.tracos);
        if (!resultado.primeiro) {
            sessoes.delete(k);
            await pedir('⚠️ Não consegui determinar seu clã. O cadastro foi cancelado sem gravar o personagem; use *!rpg cadastrar* para tentar novamente.');
            return true;
        }
        sessao.dados.cla = resultado.primeiro.cla.id;
        sessao.etapa = 'distribuir';
        sessao.expira = Date.now() + 10 * 60 * 1000 + 60000;
        const uni = Universos.obterUniverso(sessao.universoId);
        const ctxDistribuicao = {
            sock, msg, from, sender, isGroup: true, db, salvarDB,
            u: db.usuarios[sender], universoId: sessao.universoId, universo: uni, personagem: null,
            responder: (txt, extra = {}) => sock.sendMessage(from, { text: txt, ...extra }, { quoted: msg })
        };
        const textoDistribuicao = Distribuir.iniciar(
            ctxDistribuicao,
            sessao.dados,
            sessao.tracos,
            sessao,
            { validarNome, aoConcluir: () => sessoes.delete(k) }
        );
        await pedir(`${textoResultadoCla(resultado, sessao.tracos)}\n\n${textoDistribuicao}`);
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
