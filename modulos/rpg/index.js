// modulos/rpg/index.js
// Roteador do modo RPG: !universo, !menurpg e os subcomandos de !rpg.
//
// COMO AS PRÓXIMAS ENTREGAS ENCAIXAM:
// cada subcomando abaixo aponta para um módulo (arquivo) que ainda pode não
// existir. Quando o arquivo é adicionado à pasta, o subcomando passa a funcionar
// e aparece sozinho no !menurpg. Contrato de cada módulo:
//
//     module.exports.executar = async (ctx, sub, args) => { ... }
//
// onde ctx = { sock, msg, from, sender, isGroup, db, salvarDB, u, universoId,
//              universo, personagem, responder(texto, extra) }
//
// O cadastro (Entrega 2) também pode exportar tratarResposta(...) — ver
// tratarRespostaCadastro() no fim deste arquivo.

const fs = require('fs');
const path = require('path');
const criarUsuarioPadrao = require('../usuarioPadrao');
const { resolverIdentidade } = require('../jidUtils');
const Universos = require('./universos');
const Jogador = require('./jogador');
const Permissoes = require('./permissoes');
const Estilo = require('../../estilo');

// ── Tabela de subcomandos de !rpg ───────────────────────────────
// personagem:false = funciona mesmo sem personagem criado no universo.
// universo:false   = nem precisa resolver o universo (ex.: cancelar um cadastro já aberto,
//                     aceitar/recusar/agir num duelo — o próprio duelo já sabe o universo).
const SUBCOMANDOS = {
    cadastrar:  { arquivo: 'cadastro',   personagem: false, uso: 'cadastrar [n]',      desc: 'Criar seu personagem (n = universo, se houver vários ligados).' },
    cancelar:   { arquivo: 'cadastro',   personagem: false, universo: false, uso: 'cancelar',           desc: 'Cancelar o cadastro em andamento.' },
    perfil:     { arquivo: 'textos',     personagem: false, uso: 'perfil',             desc: 'Ficha do personagem (responda alguém pra ver a dele).' },
    caminho:    { arquivo: 'progressao', personagem: true,  uso: 'caminho',            desc: 'Escolher o seu caminho no universo.' },
    treinar:    { arquivo: 'progressao', personagem: true,  uso: 'treinar',            desc: 'Treinar para ganhar dedicação.' },
    atributos:  { arquivo: 'textos',     personagem: true,  uso: 'atributos [nome]',   desc: 'Seus atributos, limites e o que falta para subir.' },
    habilidades:{ arquivo: 'habilidades', personagem: false, uso: 'habilidades [especialização|todas]', desc: 'Golpes de duelo, nível de cada um e como evoluir.' },
    avancar:    { arquivo: 'progressao', personagem: true,  uso: 'avancar',            desc: 'Tentar subir de patamar.' },
    explorar:   { arquivo: 'exploracao', personagem: true,  uso: 'explorar [região]',  desc: 'Explorar atrás de ingredientes e recursos.' },
    coletar:    { arquivo: 'exploracao', personagem: true,  uso: 'coletar',            desc: 'Recolher o que a exploração rendeu.' },
    missoes:    { arquivo: 'missoes',    personagem: true,  uso: 'missoes',            desc: 'Ver as missões disponíveis.' },
    missao:     { arquivo: 'missoes',    personagem: true,  uso: 'missao ...',         desc: 'Aceitar, escolher e concluir missões.' },
    inventario: { arquivo: 'inventario', personagem: true,  uso: 'inventario',         desc: 'Itens e moeda do seu personagem.' },
    usar:       { arquivo: 'inventario', personagem: true,  uso: 'usar [item]',        desc: 'Usar um item consumível do inventário.' },
    loja:       { arquivo: 'inventario', personagem: true,  uso: 'loja',               desc: 'Ver os itens à venda.' },
    comprar:    { arquivo: 'inventario', personagem: true,  uso: 'comprar [item] [qtd]', desc: 'Comprar um item da loja.' },
    desafiar:   { arquivo: 'duelos',     personagem: true,  uso: 'desafiar @alvo',     desc: 'Desafiar alguém para um duelo no grupo.' },
    aceitar:    { arquivo: 'duelos',     personagem: false, universo: false, uso: 'aceitar',            desc: 'Aceitar um desafio de duelo.' },
    recusar:    { arquivo: 'duelos',     personagem: false, universo: false, uso: 'recusar',            desc: 'Recusar um desafio de duelo.' },
    acao:       { arquivo: 'duelos',     personagem: false, universo: false, uso: 'acao [n]',           desc: 'Escolher sua ação no duelo.' },
    desistir:   { arquivo: 'duelos',     personagem: false, universo: false, uso: 'desistir',           desc: 'Desistir do duelo em andamento.' },
    voto:       { arquivo: 'votos',      personagem: true,  uso: 'voto [id|aceitar]', desc: 'Assumir um Voto Vinculante em Jujutsu Kaisen.' },
    restricao:  { arquivo: 'restricoes', personagem: true,  uso: 'restricao [fisico|espiritual] [confirmar]', desc: 'Restrições Celestiais permanentes de Jujutsu Kaisen.' },
    escola:     { arquivo: 'escola',     personagem: true,  uso: 'escola [entrar|responder|repor]', desc: 'Escola Jujutsu: aulas, presença e defasagem.' },
    falar:     { arquivo: 'npcia',     personagem: false, universo: false, uso: 'falar [npc] [mensagem]', desc: 'Conversa com um NPC (Gojo, Yaga, ...).' },
    mentor:    { arquivo: 'mentor',    personagem: true,  uso: 'mentor [npc|aceitar|recusar]', desc: 'Mentoria: ver/aceitar convite ou pedir mentor.' },
    rank:       { arquivo: 'ranking',    personagem: false, uso: 'rank [tipo] [global]', desc: 'Rankings do universo (poder, duelos, missões...).' },
    cla:        { arquivo: 'cla',        personagem: false, uso: 'cla [lista|nome]',    desc: 'Listar e consultar os clãs de Jujutsu Kaisen.' },
    distribuir: { arquivo: 'distribuir', personagem: false, universo: false, uso: 'distribuir [atributo] [pontos]', desc: 'Distribuir os 20 pontos livres depois de escolher o clã.' }
};

// Apelidos aceitos (já sem acento, minúsculos).
const ALIASES = { ficha: 'perfil', ranking: 'rank', mochila: 'inventario', inv: 'inventario', a: 'acao', treino: 'treinar', atributo: 'atributos', attr: 'atributos', habilidade: 'habilidades', tecnicas: 'habilidades', golpes: 'habilidades', poderes: 'habilidades' };

// ── Utilidades ──────────────────────────────────────────────────

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

// Há arquivo do módulo na pasta? (checagem barata, usada pelo menu)
function moduloDisponivel(nome) {
    return fs.existsSync(path.join(__dirname, `${nome}.js`));
}

// Carrega um módulo opcional (cacheado). Devolve null se o arquivo ainda não existe.
// Erro DENTRO de um módulo existente é registrado no console (não é engolido em silêncio).
const cacheModulos = new Map();
function carregarOpcional(nome) {
    if (cacheModulos.has(nome)) return cacheModulos.get(nome);
    let mod = null;
    try {
        mod = require(`./${nome}`);
    } catch (e) {
        const primeiraLinha = String((e && e.message) || '').split('\n')[0];
        const arquivoAusente = e && e.code === 'MODULE_NOT_FOUND' && primeiraLinha.includes(`'./${nome}'`);
        if (!arquivoAusente) console.error(`[RPG] Erro ao carregar o módulo ${nome}:`, (e && e.message) || e);
    }
    cacheModulos.set(nome, mod);
    return mod;
}

function nomesDosUniversosLigados(db, grupoId) {
    return Universos.universosLigados(db, grupoId)
        .map(id => `${Universos.obterUniverso(id).emoji} ${id}`)
        .join(' · ');
}

// Descobre em qual universo o comando vale, neste grupo.
// Retorna { id } ou { erro: 'texto pronto pro usuário' }.
function resolverUniversoContexto(db, grupoId, u, explicitoId) {
    const ligados = Universos.universosLigados(db, grupoId);
    if (!ligados.length) {
        return { erro: '🔒 Nenhum universo do RPG está ligado neste grupo.\n\nPeça a um administrador para usar *!universo 1 on*.' };
    }
    if (explicitoId) {
        if (!ligados.includes(explicitoId)) {
            return { erro: `🔒 O universo *${explicitoId}* não está ligado neste grupo. Ligados: ${nomesDosUniversosLigados(db, grupoId)}` };
        }
        return { id: explicitoId };
    }
    if (ligados.length === 1) return { id: ligados[0] };

    const rpg = Jogador.garantirRpg(u);
    const atual = Universos.normalizarId(rpg.universo_atual);
    if (atual && ligados.includes(atual)) return { id: atual };

    const comPersonagem = ligados.filter(id => Jogador.temPersonagem(u, id));
    if (comPersonagem.length === 1) return { id: comPersonagem[0] };

    return { erro: `🌌 Este grupo tem vários universos ligados (${nomesDosUniversosLigados(db, grupoId)}).\n\nEscolha onde jogar com *!rpg universo [n]*.` };
}

// ── Textos ──────────────────────────────────────────────────────

function textoMenu() {
    const jaMostrados = new Set();
    const linhasSub = [];
    Object.keys(SUBCOMANDOS).forEach(nome => {
        const sc = SUBCOMANDOS[nome];
        if (!moduloDisponivel(sc.arquivo) || jaMostrados.has(nome)) return;
        jaMostrados.add(nome);
        linhasSub.push(`*!rpg ${sc.uso}* — ${sc.desc}`);
    });

    const secoes = [
        { emoji: '🌌', nome: 'MUNDO', itens: [
            '*!universo lista* — universos do RPG e quais estão ligados aqui',
            '*!universo info [n]* — apresentação de um universo',
            '*!universo [n] on/off* — (adm) liga ou desliga um universo no grupo',
            '*!rpg universo [n]* — escolher onde jogar quando há vários ligados',
            '*!acao [texto]* — ação livre na missão imersiva (Universos 1 e 2)'
        ]}
    ];
    if (linhasSub.length) secoes.push({ emoji: '🎮', nome: 'COMANDOS', itens: linhasSub });
    secoes.push({ emoji: '📖', nome: 'GUIAS', itens: [
        '*!ajuda rpg* · *!ajuda universo* · *!ajuda duelorpg* · *!ajuda tecnicas*'
    ]});

    return Estilo.menu({
        emoji: '🐉',
        titulo: 'RPG',
        subtitulo: 'universos, personagens e duelos',
        secoes
    });
}

function textoLista(db, grupoId, isGroup) {
    const ligados = isGroup ? Universos.universosLigados(db, grupoId) : [];
    let t = '🌌 *UNIVERSOS DO RPG*\n';
    Universos.listarUniversos().forEach(uni => {
        const estado = isGroup ? (ligados.includes(uni.id) ? '🟢 ligado' : '⚪ desligado') : '';
        t += `\n${uni.emoji} *${uni.id} · ${uni.nome}* ${estado ? '— ' + estado : ''}\n`;
        t += `   Progressão: ${uni.progressao}\n   Moeda: ${uni.moeda.emoji} ${uni.moeda.nome}\n`;
    });
    t += '\n📜 Detalhes: *!universo info [n]*';
    if (isGroup) t += '\n🛡️ Adm: *!universo [n] on/off*';
    return t;
}

function textoCartaoUniverso(uni, ligadoNoGrupo) {
    let t = `${uni.emoji} *${uni.nome.toUpperCase()}* (Universo ${uni.id})\n\n${uni.resumo}\n\n`;
    t += `➔ *Progressão:* ${uni.progressao}\n`;
    t += `➔ *Moeda:* ${uni.moeda.emoji} ${uni.moeda.nome}\n`;
    t += `➔ *Energias:* ${uni.energias.map(e => `${e.emoji} ${e.nome}`).join(' · ')}\n`;
    if (ligadoNoGrupo !== null) t += `➔ *Neste grupo:* ${ligadoNoGrupo ? '🟢 ligado' : '⚪ desligado'}\n`;
    return t;
}

// ── !universo ───────────────────────────────────────────────────

async function cmdUniverso(ctx, possuiPermissaoComando) {
    const { args, db, from, isGroup, sender, sock, msg, salvarDB, responder } = ctx;
    const a0 = semAcento(args[0]);
    const a1 = semAcento(args[1]);

    if (!a0 || a0 === 'lista' || a0 === 'listar') {
        return responder(textoLista(db, from, isGroup));
    }

    // !universo info [n]   |   !universo 2  (atalho para info)
    if (a0 === 'info' || Universos.normalizarId(a0)) {
        let id = a0 === 'info' ? Universos.normalizarId(a1) : Universos.normalizarId(a0);
        const pediuToggle = a0 !== 'info' && (a1 === 'on' || a1 === 'off');
        if (!pediuToggle) {
            if (a0 === 'info' && a1 && !id) return responder('❌ Universo inválido! Use *!universo info 1*, *2* ou *3*.');
            if (!id) {
                // sem número: usa o único universo ligado do grupo, se houver
                const ligados = isGroup ? Universos.universosLigados(db, from) : [];
                if (ligados.length === 1) id = ligados[0];
                else return responder('📜 Diga qual universo: *!universo info 1*, *2* ou *3*. (Veja todos em *!universo lista*)');
            }
            return enviarInfoUniverso(ctx, id);
        }
    }

    // !universo 1 on  |  !universo on 1
    let idAlvo = null;
    let ligar = null;
    if (Universos.normalizarId(a0) && (a1 === 'on' || a1 === 'off')) { idAlvo = Universos.normalizarId(a0); ligar = a1 === 'on'; }
    else if ((a0 === 'on' || a0 === 'off') && Universos.normalizarId(a1)) { idAlvo = Universos.normalizarId(a1); ligar = a0 === 'on'; }

    if (idAlvo === null) {
        return responder('❌ Uso: *!universo lista*, *!universo info [n]* ou (adm) *!universo [n] on/off*.');
    }
    if (!isGroup) return responder('❌ Ligar e desligar universos só funciona dentro de grupos! 🌊');

    const autorizado = await Permissoes.podeGerenciar(sock, msg, from, sender, possuiPermissaoComando);
    if (!autorizado) {
        return responder('❌ *ACESSO NEGADO:* Só os administradores do grupo podem ligar ou desligar universos! 🛡️');
    }

    const uni = Universos.obterUniverso(idAlvo);
    const r = Universos.definirUniverso(db, from, idAlvo, ligar);
    if (!r.ok) return responder('⚠️ Não consegui alterar o universo neste grupo. Tente de novo em instantes.');
    if (!r.mudou) {
        return responder(`ℹ️ O universo *${uni.nome}* já estava ${ligar ? 'ligado' : 'desligado'} neste grupo.`);
    }
    salvarDB(db);
    if (ligar) {
        return responder(`✅ Universo ${uni.emoji} *${uni.nome}* *ligado* neste grupo!\n\nQuem quiser jogar já pode usar *!rpg cadastrar*. Para conhecer o mundo: *!universo info ${uni.id}*.`);
    }
    return responder(`🔌 Universo ${uni.emoji} *${uni.nome}* *desligado* neste grupo.\n\nOs personagens continuam salvos — voltam a funcionar quando o universo for ligado de novo.`);
}

async function enviarInfoUniverso(ctx, id) {
    const uni = Universos.obterUniverso(id);
    if (!uni) return ctx.responder('❌ Universo inválido!');

    // Entrega 2: se existirem narrador.js + lore do universo, a apresentação
    // narrada (em sequência, com pausas) assume daqui.
    const narrador = carregarOpcional('narrador');
    const lore = Universos.carregarDados(id, 'lore');
    if (narrador && lore && typeof narrador.apresentarUniverso === 'function') {
        return narrador.apresentarUniverso(ctx, uni, lore);
    }

    const ligado = ctx.isGroup ? Universos.universoLigado(ctx.db, ctx.from, id) : null;
    let texto = textoCartaoUniverso(uni, ligado);
    texto += '\n📜 A apresentação narrada deste universo ainda está sendo escrita.';
    return ctx.responder(texto);
}

// ── !rpg ────────────────────────────────────────────────────────

async function cmdRpg(ctx) {
    const { args, db, from, isGroup, u, responder } = ctx;
    let sub = semAcento(args[0]) || 'menu';
    if (ALIASES[sub]) sub = ALIASES[sub];

    if (sub === 'menu' || sub === 'ajuda' || sub === 'help') return responder(textoMenu());

    // !rpg universo [n] — escolher em qual universo jogar (quando há vários ligados)
    if (sub === 'universo') {
        if (!isGroup) return responder('❌ O RPG acontece dentro dos grupos! 🌊');
        const ligados = Universos.universosLigados(db, from);
        if (!ligados.length) return responder('🔒 Nenhum universo do RPG está ligado neste grupo. Peça a um administrador para usar *!universo 1 on*.');
        const escolhido = Universos.normalizarId(args[1]);
        if (!args[1]) {
            const rpg = Jogador.garantirRpg(u);
            const atual = Universos.normalizarId(rpg.universo_atual);
            const atualTxt = atual ? `${Universos.obterUniverso(atual).emoji} ${Universos.obterUniverso(atual).nome}` : 'nenhum escolhido';
            return responder(`🧭 *Universos ligados aqui:* ${nomesDosUniversosLigados(db, from)}\n➔ *Seu universo atual:* ${atualTxt}\n\nPara trocar: *!rpg universo [n]*`);
        }
        if (!escolhido) return responder('❌ Universo inválido! Use *!rpg universo 1*, *2* ou *3*.');
        if (!ligados.includes(escolhido)) return responder(`🔒 O universo *${escolhido}* não está ligado neste grupo. Ligados: ${nomesDosUniversosLigados(db, from)}`);
        Jogador.garantirRpg(u).universo_atual = escolhido;
        ctx.salvarDB(db);
        const uni = Universos.obterUniverso(escolhido);
        const temPers = Jogador.temPersonagem(u, escolhido);
        return responder(`🧭 Agora você joga em ${uni.emoji} *${uni.nome}*.${temPers ? '' : '\n\nVocê ainda não tem personagem aqui — use *!rpg cadastrar*.'}`);
    }

    const entrada = SUBCOMANDOS[sub];
    if (!entrada) return responder(`❓ Subcomando *${sub}* não existe. Veja os disponíveis em *!menurpg*.`);

    if (!isGroup) return responder('❌ O RPG acontece dentro dos grupos! Entre num grupo com um universo ligado. 🌊');

    if (!moduloDisponivel(entrada.arquivo)) {
        return responder('🚧 Este recurso do RPG ainda não está disponível. Fique de olho nas próximas atualizações!');
    }

    if (entrada.universo !== false) {
        // Universo do contexto (o cadastro aceita número explícito: !rpg cadastrar 2;
        // Escola/Mentoria NPC são sempre do universo 2).
        const explicito = sub === 'cadastrar'
            ? Universos.normalizarId(args[1])
            : ((sub === 'escola' || sub === 'mentor') ? 2 : null);
        const res = resolverUniversoContexto(db, from, u, explicito);
        if (res.erro) return responder(res.erro);

        ctx.universoId = res.id;
        ctx.universo = Universos.obterUniverso(res.id);
        ctx.personagem = Jogador.obterPersonagem(u, res.id);

        if (entrada.personagem && !ctx.personagem) {
            return responder(`🎭 Você ainda não tem personagem em ${ctx.universo.emoji} *${ctx.universo.nome}*.\n\nUse *!rpg cadastrar* para começar!`);
        }
        if (ctx.personagem) Jogador.regenerarEnergias(ctx.personagem);
    }

    const modulo = carregarOpcional(entrada.arquivo);
    if (!modulo || typeof modulo.executar !== 'function') {
        return responder('🚧 Este recurso do RPG ainda não está disponível. Fique de olho nas próximas atualizações!');
    }
    // O próprio !escola já mostra o estado dos turnos; evita um segundo aviso no grupo.
    if (entrada.arquivo === 'escola') ctx.pularAvisoEscola = true;
    return modulo.executar(ctx, sub, args.slice(1));
}

// ── !acao (top-level) — ação livre em missão imersiva (Universo 1) ──

async function cmdAcaoLivre(ctx) {
    const { args, db, from, isGroup, u, responder } = ctx;
    if (!isGroup) return responder('❌ O RPG acontece dentro dos grupos! 🌊');
    const texto = (args || []).join(' ').trim();
    if (!texto) {
        return responder('🎬 *!acao* — ação livre na missão imersiva\n\nUse durante uma missão imersiva para descrever o que você faz.\nExemplos:\n➔ *!acao observo o local e procuro pistas*\n➔ *!acao converso com o NPC e tento convencer*\n➔ *!acao avanço e exorcizo a maldição com cuidado*\n➔ *!acao dou um soco e corro*\n\nVocê também pode usar *!rpg missao escolher [n]* para escolher uma opção.');
    }

    // resolve universo (prefere universo atual; se tiver missão ativa em 1/2, usa ele)
    const rpg = Jogador.garantirRpg(u);
    const atual = Universos.normalizarId(rpg.universo_atual);
    const pref = (atual && (atual === 1 || atual === 2)) ? atual : (Universos.universoLigado(db, from, 1) ? 1 : null);
    const res = resolverUniversoContexto(db, from, u, pref);
    if (res.erro) return responder(res.erro);
    ctx.universoId = res.id;
    ctx.universo = Universos.obterUniverso(res.id);
    ctx.personagem = Jogador.obterPersonagem(u, res.id);
    if (!ctx.personagem) {
        return responder(`🎭 Você ainda não tem personagem em ${ctx.universo.emoji} *${ctx.universo.nome}*.\n\nUse *!rpg cadastrar* para começar!`);
    }
    Jogador.regenerarEnergias(ctx.personagem);

    // precisa estar em missão imersiva
    const p = ctx.personagem;
    if (!p.missao_ativa || p.missao_ativa.modo !== 'cenas') {
        // tenta achar universo com missão ativa
        for (const uid of [1,2,3]) {
            const p2 = Jogador.obterPersonagem(u, uid);
            if (p2 && p2.missao_ativa && p2.missao_ativa.modo === 'cenas') {
                ctx.universoId = uid; ctx.universo = Universos.obterUniverso(uid); ctx.personagem = p2;
                return cmdAcaoLivreContinue(ctx, texto);
            }
        }
        if (p.missao_ativa) {
            return responder('📜 Sua missão atual ainda é no formato antigo. Use *!rpg missao escolher [n]*.');
        }
        return responder('📜 Você não está em uma missão imersiva agora. Aceite uma com *!rpg missoes* e *!rpg missao aceitar [n]*.');
    }
    if (Number(ctx.universoId) !== 1 && Number(ctx.universoId) !== 2) {
        return responder('🎬 A ação livre por texto (!acao) está disponível por enquanto nos Universos 1 e 2.');
    }
    return cmdAcaoLivreContinue(ctx, texto);
}

async function cmdAcaoLivreContinue(ctx, texto) {
    const p = ctx.personagem;

    const missoesMod = carregarOpcional('missoes');
    if (!missoesMod || typeof missoesMod.acaoLivre !== 'function') {
        // fallback: se for número, tenta escolher
        const n = parseInt(texto, 10);
        if (n) {
            ctx.args = ['missao', 'escolher', String(n)];
            return cmdRpg(ctx);
        }
        return responder('🚧 Ação livre ainda não está pronta neste momento. Use *!rpg missao escolher [n]*.');
    }

    return missoesMod.acaoLivre(ctx, texto);
}

// ── !escola (comando de topo, universo 2) ───────────────────────

async function cmdEscola(ctx) {
    const { db, from, isGroup, u, responder } = ctx;

    if (!isGroup) {
        return responder('❌ A Escola Jujutsu existe dentro dos grupos! Entre num grupo com o universo 🌀 Jujutsu Kaisen ligado. 🌊');
    }
    if (!Universos.universoLigado(db, from, 2)) {
        return responder('🔒 O universo 🌀 *Jujutsu Kaisen* não está ligado neste grupo.\n\nPeça a um administrador para usar *!universo 2 on*.');
    }

    const personagem = Jogador.obterPersonagem(u, 2);
    if (!personagem) {
        return responder('🎭 Você ainda não tem personagem em 🌀 *Jujutsu Kaisen*.\n\nUse *!rpg cadastrar 2* para começar.');
    }

    ctx.universoId = 2;
    ctx.universo = Universos.obterUniverso(2);
    ctx.personagem = personagem;
    ctx.pularAvisoEscola = true;
    Jogador.regenerarEnergias(personagem);

    const modulo = carregarOpcional('escola');
    if (!modulo || typeof modulo.executar !== 'function') {
        return responder('🚧 A Escola Jujutsu ainda não está disponível. Fique de olho nas próximas atualizações!');
    }
    return modulo.executar(ctx, 'escola', ctx.args);
}

// ── Ponto de entrada (chamado pelo comandos.js) ─────────────────

const rpgModulo = async (sock, msg, comando, args, db, salvarDB, possuiPermissaoComando = false) => {
    const from = msg.key.remoteJid;
    const sender = resolverIdentidade(msg.key);
    const isGroup = from.endsWith('@g.us');

    if (!db.usuarios) db.usuarios = {};
    if (!db.usuarios[sender]) db.usuarios[sender] = criarUsuarioPadrao();
    const u = db.usuarios[sender];
    Jogador.garantirRpg(u);

    const ctx = {
        sock, msg, from, sender, isGroup, db, salvarDB, u, args, comando,
        universoId: null, universo: null, personagem: null,
        responder: (texto, extra = {}) => sock.sendMessage(from, { text: texto, ...extra }, { quoted: msg })
    };

    try {
        let resultado;
        switch (comando) {
            case 'menurpg': resultado = await ctx.responder(textoMenu()); break;
            case 'universo': resultado = await cmdUniverso(ctx, possuiPermissaoComando); break;
            case 'rpg': resultado = await cmdRpg(ctx); break;
            case 'escola': resultado = await cmdEscola(ctx); break;
            case 'acao': resultado = await cmdAcaoLivre(ctx); break;
        }

        // Presença/gatilhos NPC (7I): registra ação e tenta fala espontânea.
        if (ctx.personagem && Number(ctx.universoId) === 2 && !ctx.pularPresenca) {
            const presencaMod = carregarOpcional('presenca');
            if (presencaMod) {
                try {
                    const evento = ctx._eventoPresenca || ((ctx.args && ctx.args[0]) ? String(ctx.args[0]).toLowerCase() : (typeof comando === 'string' ? comando : 'acao'));
                    if (typeof presencaMod.registrarAcao === 'function') presencaMod.registrarAcao(ctx, evento);
                    // Não dispara gatilho durante duelos ativos nem quando o próprio subcomando é falar/mentor (evita spam)
                    const sub = (ctx.args && ctx.args[0]) ? String(ctx.args[0]).toLowerCase() : '';
                    const pulaGatilho = sub === 'falar' || sub === 'mentor' || sub === 'desafiar' || sub === 'aceitar' || sub === 'recusar' || sub === 'agir';
                    if (!pulaGatilho && typeof presencaMod.tentarGatilho === 'function') {
                        const msgNpc = await presencaMod.tentarGatilho(ctx, evento);
                        if (msgNpc) {
                            salvarDB(db);
                            await sock.sendMessage(from, { text: msgNpc }, { quoted: msg }).catch(() => {});
                        }
                    } else {
                        salvarDB(db);
                    }
                } catch (e) { /* presença nunca deve quebrar comando */ }
            }
        }

        // Aviso de turno da Escola Jujutsu: sem cron, dispara depois de uma ação
        // do RPG no grupo (o próprio !escola já mostra o estado, então fica de fora).
        if (!ctx.pularAvisoEscola && ctx.personagem && Number(ctx.universoId) === 2) {
            const escolaMod = carregarOpcional('escola');
            if (escolaMod && typeof escolaMod.avisarTurno === 'function') {
                escolaMod.avisarTurno(ctx, ctx.personagem).catch(() => {});
            }
        }
        return resultado;
    } catch (e) {
        console.error(`[RPG] Erro no comando !${comando}:`, e);
        await ctx.responder('⚠️ Algo deu errado no RPG. Tente de novo em instantes.').catch(() => {});
    }
};

// ── Gancho do cadastro (Entrega 2) ──────────────────────────────
// Chamado pelo comandos.js em TODA mensagem de texto de grupo que não é comando.
// Enquanto cadastro.js não existir, devolve false na hora (custo ≈ zero).
// Quando existir, ele só "consome" a mensagem de quem está no meio do cadastro.
async function tratarRespostaCadastro(sock, msg, db, salvarDB, from, sender, texto) {
    try {
        const cadastro = carregarOpcional('cadastro');
        if (!cadastro || typeof cadastro.tratarResposta !== 'function') return false;
        return !!(await cadastro.tratarResposta(sock, msg, db, salvarDB, from, sender, texto));
    } catch (e) {
        console.error('[RPG] Erro ao tratar resposta do cadastro:', (e && e.message) || e);
        return false;
    }
}

async function tratarRespostaNpc(sock, msg, db, salvarDB, from, sender, texto) {
    try {
        const npcia = carregarOpcional('npcia');
        if (!npcia || typeof npcia.tratarResposta !== 'function') return false;
        return !!(await npcia.tratarResposta(sock, msg, db, salvarDB, from, sender, texto));
    } catch (e) {
        console.error('[RPG] Erro ao tratar resposta do NPC:', e);
        return false;
    }
}

module.exports = rpgModulo;
module.exports.rpgModulo = rpgModulo;
module.exports.default = rpgModulo;
module.exports.tratarRespostaCadastro = tratarRespostaCadastro;
module.exports.tratarRespostaNpc = tratarRespostaNpc;
