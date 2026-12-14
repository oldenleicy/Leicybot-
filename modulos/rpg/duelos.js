// modulos/rpg/duelos.js
// Duelos entre jogadores NO GRUPO (nada de mensagem privada), por turnos e sem sorte.
//
//   !rpg desafiar @alvo   → convida (vale 60 s)
//   !rpg aceitar / recusar → resposta do desafiado
//   !rpg acao [n]         → escolhe a ação (atacante) ou a reação (defensor) — alias: !rpg a [n]
//   !rpg desistir         → cancela o convite ou entrega o duelo
//
// Regras (o cálculo está em combate.js):
//   • um duelo por vez por grupo e um por jogador;
//   • turnos alternados: o atacante declara, o defensor reage sabendo o ataque;
//   • 60 s por jogada — sem jogada vale a ação padrão (atacante: Concentrar,
//     defensor: Receber); 2 jogadas perdidas seguidas = derrota por abandono;
//   • no máximo 12 rodadas; no limite vence quem tem mais % de vida (empate: rating);
//   • valendo rating (variação tipo Elo). Depois de 3 duelos no dia contra o mesmo
//     oponente o duelo continua possível, mas vira AMISTOSO (rating não muda).
//
// Estado só em memória: se o bot reiniciar, os duelos em andamento somem sem
// prejuízo — personagem e rating só mudam no fim do duelo.

const Universos = require('./universos');
const Jogador = require('./jogador');
const Progressao = require('./progressao');
const Combate = require('./combate');
const { obterAlvo } = require('../jidUtils');

const CONVITE_MS = 60 * 1000;
const MAX_RANKED_POR_OPONENTE_DIA = 3;

const sessoesPorGrupo = new Map();     // grupoId -> sessão
const sessoesPorJogador = new Map();   // jid -> sessão

const ROTULO_TIPO = { fisico: 'físico', agil: 'ágil', espiritual: 'espiritual' };

// ── Utilidades ──────────────────────────────────────────────────

const mencao = (jid) => `@${jid.split('@')[0]}`;
const outro = (lado) => (lado === 'a' ? 'b' : 'a');

function limpar(s) {
    if (s.timer) clearTimeout(s.timer);
    s.timer = null;
    s.fase = 'fim';
    if (sessoesPorGrupo.get(s.grupo) === s) sessoesPorGrupo.delete(s.grupo);
    ['a', 'b'].forEach(l => { if (sessoesPorJogador.get(s.jogadores[l].jid) === s) sessoesPorJogador.delete(s.jogadores[l].jid); });
}

async function enviar(s, texto, mentions = []) {
    try {
        await s.sock.sendMessage(s.grupo, { text: texto, mentions });
    } catch (e) {
        console.error('[RPG] Falha ao enviar mensagem de duelo:', (e && e.message) || e);
    }
}

// Agenda o prazo da fase atual; o faseId evita que um timer antigo aja numa fase nova.
function agendar(s, ms, aoVencer) {
    if (s.timer) clearTimeout(s.timer);
    s.faseId += 1;
    const id = s.faseId;
    s.timer = setTimeout(() => {
        if (s.fase === 'fim' || s.faseId !== id) return;
        Promise.resolve(aoVencer()).catch(e => console.error('[RPG] Erro no prazo do duelo:', (e && e.message) || e));
    }, ms);
    if (s.timer && typeof s.timer.unref === 'function') s.timer.unref();
}

function personagemDe(s, lado) {
    const u = s.db.usuarios && s.db.usuarios[s.jogadores[lado].jid];
    return u ? Jogador.obterPersonagem(u, s.universoId) : null;
}

// Duelos de hoje contra um oponente (para o limite de rating).
function duelosHoje(p, jidOponente, agora = Date.now()) {
    const hoje = Progressao.diaMaputo(agora);
    if (!p.duelos_hoje || p.duelos_hoje.dia !== hoje) p.duelos_hoje = { dia: hoje, contra: {} };
    return p.duelos_hoje.contra[jidOponente] || 0;
}

// ── Textos ──────────────────────────────────────────────────────

function textoStatus(c) {
    const partes = [];
    if (c.status.escudo > 0) partes.push(`🛡️${c.status.escudo}`);
    if (c.status.marcado > 0) partes.push(`🎯marcado×${c.status.marcado}`);
    if (c.status.enfraquecido > 0) partes.push(`📉fraco×${c.status.enfraquecido}`);
    if (c.status.foco > 0) partes.push('🧘foco');
    return partes.length ? ` [${partes.join(' ')}]` : '';
}

function linhaPlacar(s) {
    const a = s.jogadores.a.c;
    const b = s.jogadores.b.c;
    return `❤️ *${a.nome}* ${a.hp}/${a.hpMax} ⚡${a.en}${textoStatus(a)}\n❤️ *${b.nome}* ${b.hp}/${b.hpMax} ⚡${b.en}${textoStatus(b)}`;
}

function promptAtaque(s) {
    const lado = s.atacante;
    const j = s.jogadores[lado];
    const adversario = s.jogadores[outro(lado)];
    const previa = Combate.previaAcoes(j.c, adversario.c, s.vantagens);

    let t = `🎯 *Rodada ${s.rodada}/${Combate.CONFIG.rodadas_max} — vez de ${j.c.nome}* ${mencao(j.jid)} (⏱️ ${Combate.CONFIG.prazo_s}s)\n${linhaPlacar(s)}\n\n*Ações:*\n`;
    previa.forEach((p, i) => {
        const a = p.acao;
        let linha = `*${i + 1}.* ${a.emoji} ${a.nome}`;
        if (a.mult > 0) linha += ` — dano ~${p.dano} (${ROTULO_TIPO[a.tipo]})`;
        else if (a.desc) linha += ` — ${a.desc}`;
        if (a.custo > 0) linha += ` (⚡${a.custo})`;
        if (!p.usavel) linha += ' 🔒 sem energia';
        t += `${linha}\n`;
        if (a.mult > 0 && a.desc && a.id.startsWith('hab_')) t += `    _${a.desc}_\n`;
    });
    t += '\nUse *!rpg acao [número]*';
    return t;
}

function promptReacao(s) {
    const ladoAtk = s.atacante;
    const atk = s.jogadores[ladoAtk];
    const def = s.jogadores[outro(ladoAtk)];
    const acao = s.acaoDeclarada;
    const previa = Combate.previaReacoes(atk.c, def.c, acao, s.vantagens);
    const sofreSemReacao = previa.find(p => p.reacao.id === 'receber').sofre;

    let t = `⚔️ *${atk.c.nome}* usa ${acao.emoji} *${acao.nome}* _(${ROTULO_TIPO[acao.tipo]})_ — sofreria ~${sofreSemReacao}\n`;
    t += `*${def.c.nome}* ${mencao(def.jid)}, como reage? (⏱️ ${Combate.CONFIG.prazo_s}s)\n${linhaPlacar(s)}\n\n`;
    previa.forEach((p, i) => {
        const r = p.reacao;
        let linha = `*${i + 1}.* ${r.emoji} ${r.nome}`;
        linha += r.energia ? ` (+${r.energia}⚡)` : ` (⚡${r.custo})`;
        linha += ` → sofre ${p.sofre}`;
        if (p.devolve) linha += ` e devolve ${p.devolve}`;
        if (p.contraFalha) linha += ' _(só contra ataque físico ou ágil)_';
        if (p.proibida) linha += ' 🔒 proibida pelo Voto Vinculante';
        else if (!p.usavel) linha += ' 🔒 sem energia';
        t += `${linha}\n`;
    });
    t += '\nUse *!rpg acao [número]*';
    return t;
}

// ── Ciclo do duelo ──────────────────────────────────────────────

async function iniciarTurno(s, prefixo = '') {
    const lado = s.atacante;
    s.fase = 'acao';
    s.acaoDeclarada = null;
    Combate.regenerarTurno(s.jogadores[lado].c);
    const texto = (prefixo ? `${prefixo}\n\n` : '') + promptAtaque(s);
    agendar(s, Combate.CONFIG.prazo_s * 1000, () => aoVencerAcao(s));
    await enviar(s, texto, [s.jogadores[lado].jid]);
}

// Depois de resolver um turno: fim por KO / limite de rodadas, ou próximo turno.
async function encerrarTurno(s, linhas, ko) {
    const a = s.jogadores.a;
    const b = s.jogadores.b;
    const resumo = linhas.join('\n');

    if (ko) {
        const vencedor = ko === 'defensor' ? s.atacante : outro(s.atacante);
        return finalizar(s, { vencedor, motivo: `KO na rodada ${s.rodada}`, resumo });
    }
    if (s.rodada >= Combate.CONFIG.rodadas_max) {
        const vencedor = Combate.vencedorPorLimite(a.c, b.c);
        const pct = (c) => Math.round(c.hp / c.hpMax * 100);
        return finalizar(s, {
            vencedor,
            motivo: `Fim das ${Combate.CONFIG.rodadas_max} rodadas — ${a.c.nome} ${pct(a.c)}% × ${pct(b.c)}% ${b.c.nome}${vencedor === null ? ' (empate)' : ''}`,
            resumo
        });
    }
    s.rodada += 1;
    s.atacante = outro(s.atacante);
    return iniciarTurno(s, resumo);
}

// O atacante declarou uma ação (já validada).
async function declararAcao(s, acao, prefixoTimeout = '') {
    const atk = s.jogadores[s.atacante];
    const def = s.jogadores[outro(s.atacante)];

    if (acao.mult <= 0) {   // ação de apoio: resolve na hora, sem reação
        const r = Combate.resolverAcaoUtil(atk.c, def.c, acao);
        const linhas = prefixoTimeout ? [prefixoTimeout, ...r.linhas] : r.linhas;
        return encerrarTurno(s, linhas, r.ko);
    }

    s.fase = 'reacao';
    s.acaoDeclarada = acao;
    s.linhasPrefixo = prefixoTimeout;
    agendar(s, Combate.CONFIG.prazo_s * 1000, () => aoVencerReacao(s));
    await enviar(s, (prefixoTimeout ? `${prefixoTimeout}\n\n` : '') + promptReacao(s), [def.jid]);
}

// O defensor reagiu (já validado) ou o prazo acabou.
async function reagir(s, reacaoId, prefixoTimeout = '') {
    const atk = s.jogadores[s.atacante];
    const def = s.jogadores[outro(s.atacante)];
    const r = Combate.resolverAtaque(atk.c, def.c, s.acaoDeclarada, reacaoId, s.vantagens);
    const linhas = (prefixoTimeout ? [prefixoTimeout] : []).concat(r.linhas);
    return encerrarTurno(s, linhas, r.ko);
}

// ── Prazos ──────────────────────────────────────────────────────

async function aoVencerAcao(s) {
    const j = s.jogadores[s.atacante];
    j.timeouts += 1;
    if (j.timeouts >= Combate.CONFIG.timeouts_para_derrota) {
        return finalizar(s, { vencedor: outro(s.atacante), motivo: `${j.c.nome} abandonou (duas jogadas perdidas seguidas)`, resumo: '' });
    }
    const padrao = Combate.acoesDe(j.c).find(a => a.id === 'concentrar');
    return declararAcao(s, padrao, `⌛ *${j.c.nome}* demorou demais e acabou *concentrando* (jogada perdida ${j.timeouts}/${Combate.CONFIG.timeouts_para_derrota}).`);
}

async function aoVencerReacao(s) {
    const lado = outro(s.atacante);
    const j = s.jogadores[lado];
    j.timeouts += 1;
    if (j.timeouts >= Combate.CONFIG.timeouts_para_derrota) {
        return finalizar(s, { vencedor: s.atacante, motivo: `${j.c.nome} abandonou (duas jogadas perdidas seguidas)`, resumo: '' });
    }
    return reagir(s, 'receber', `⌛ *${j.c.nome}* demorou demais e levou o golpe sem reagir (jogada perdida ${j.timeouts}/${Combate.CONFIG.timeouts_para_derrota}).`);
}

// ── Fim do duelo ────────────────────────────────────────────────

async function finalizar(s, { vencedor, motivo, resumo }) {
    const a = s.jogadores.a;
    const b = s.jogadores.b;
    const pa = personagemDe(s, 'a');
    const pb = personagemDe(s, 'b');
    const agora = Date.now();

    let ratingTexto = '';
    if (pa && pb) {
        duelosHoje(pa, b.jid, agora); duelosHoje(pb, a.jid, agora);
        pa.duelos_hoje.contra[b.jid] = (pa.duelos_hoje.contra[b.jid] || 0) + 1;
        pb.duelos_hoje.contra[a.jid] = (pb.duelos_hoje.contra[a.jid] || 0) + 1;

        if (s.ranked) {
            const resA = vencedor === 'a' ? 1 : vencedor === 'b' ? 0 : 0.5;
            const { deltaA, deltaB } = Combate.calcularRating(a.ratingInicial, b.ratingInicial, resA);
            const antesA = pa.rating, antesB = pb.rating;
            pa.rating = Math.max(Combate.CONFIG.rating.minimo, antesA + deltaA);
            pb.rating = Math.max(Combate.CONFIG.rating.minimo, antesB + deltaB);
            const sinal = (n) => (n >= 0 ? `+${n}` : `${n}`);
            ratingTexto = `\n📈 Rating: *${a.c.nome}* ${antesA} → ${pa.rating} (${sinal(pa.rating - antesA)}) · *${b.c.nome}* ${antesB} → ${pb.rating} (${sinal(pb.rating - antesB)})`;
        } else {
            ratingTexto = `\n🎗️ Duelo *amistoso*: o rating não mudou (limite de ${MAX_RANKED_POR_OPONENTE_DIA} duelos valendo por dia contra o mesmo oponente).`;
        }
        if (vencedor) {
            const ganhador = vencedor === 'a' ? pa : pb;
            const perdedor = vencedor === 'a' ? pb : pa;
            ganhador.stats.duelos_v = (ganhador.stats.duelos_v || 0) + 1;
            perdedor.stats.duelos_d = (perdedor.stats.duelos_d || 0) + 1;
            try { if (s.ctx) s.ctx._eventoPresenca = 'duelo_fim'; } catch (e) {}
        }
        try { s.salvarDB(s.db); } catch (e) { console.error('[RPG] Erro ao salvar o duelo:', (e && e.message) || e); }
    }

    limpar(s);

    // Gatilho NPC pós-duelo (melhor esforço)
    try {
        const Presenca = require('./presenca');
        const Jogador = require('./jogador');
        const ganhJid = vencedor ? s.jogadores[vencedor].jid : null;
        if (ganhJid && s.db && s.db.usuarios && s.db.usuarios[ganhJid]) {
            const p = Jogador.obterPersonagem(s.db.usuarios[ganhJid], s.universoId);
            if (p) {
                const ctxP = { personagem: p, universoId: s.universoId, from: s.grupo, sender: ganhJid, db: s.db };
                Presenca.registrarAcao(ctxP, 'duelo_fim');
                const msgNpc = await Presenca.tentarGatilho(ctxP, 'duelo_fim');
                if (msgNpc) {
                    try { await s.sock.sendMessage(s.grupo, { text: msgNpc }); } catch (e) {}
                }
            }
        }
    } catch (e) { /* gatilho não deve quebrar duelo */ }

    const cabecalho = vencedor
        ? `🏆 *${s.jogadores[vencedor].c.nome} vence o duelo!*\n_${motivo}_`
        : `🤝 *Empate!*\n_${motivo}_`;
    const texto = (resumo ? `${resumo}\n\n` : '') + `${cabecalho}\n\n❤️ *${a.c.nome}* ${a.c.hp}/${a.c.hpMax} · ❤️ *${b.c.nome}* ${b.c.hp}/${b.c.hpMax}${ratingTexto}`;
    await enviar(s, texto, [a.jid, b.jid]);
}

// ── Início ──────────────────────────────────────────────────────

async function iniciarDuelo(s) {
    const dados = s.dadosDuelo;
    ['a', 'b'].forEach(l => {
        const p = personagemDe(s, l);
        s.jogadores[l].c = Combate.montarCombatente(p, dados);
        s.jogadores[l].ratingInicial = p.rating || 1000;
    });
    const a = s.jogadores.a.c;
    const b = s.jogadores.b.c;
    // JJK usa Velocidade bruta; os outros universos preservam a regra de Agilidade.
    // Empate → maior rating; empate total → o desafiado (o desafiante cede a vez).
    let motivoOrdem;
    const atributoIniciativa = Number(s.universoId) === 2 ? 'velocidade' : 'agilidade';
    const valorIniciativaA = a.attrs[atributoIniciativa] || 0;
    const valorIniciativaB = b.attrs[atributoIniciativa] || 0;
    if (valorIniciativaA !== valorIniciativaB) { s.atacante = valorIniciativaA > valorIniciativaB ? 'a' : 'b'; motivoOrdem = atributoIniciativa === 'velocidade' ? 'maior Velocidade' : 'maior Agilidade'; }
    else if (a.rating !== b.rating) { s.atacante = a.rating > b.rating ? 'a' : 'b'; motivoOrdem = 'maior rating'; }
    else { s.atacante = 'b'; motivoOrdem = 'foi desafiado'; }
    s.rodada = 1;

    const primeiro = s.jogadores[s.atacante].c.nome;
    const textoVoto = c => c.voto
        ? `\n🧷 *${c.nome} — ${c.voto.nome}*\n✅ ${c.voto.beneficio}\n⚠️ ${c.voto.restricao}`
        : '';
    const cab = `⚔️ *DUELO INICIADO!* ${s.universo.emoji}\n*${a.nome}* 🆚 *${b.nome}*\n` +
        `${s.ranked ? '🏅 Valendo rating' : '🎗️ Amistoso (sem rating)'} · ${Combate.CONFIG.rodadas_max} rodadas · ${Combate.CONFIG.prazo_s}s por jogada\n` +
        `Tudo à vista e sem sorte: vence quem gerencia melhor energia e escolhas.${textoVoto(a)}${textoVoto(b)}\n\n*${primeiro}* age primeiro (${motivoOrdem}).`;
    return iniciarTurno(s, cab);
}

// ── Subcomandos ─────────────────────────────────────────────────

function atualizarReferencias(s, ctx) {
    s.sock = ctx.sock;
    s.db = ctx.db;
    s.salvarDB = ctx.salvarDB;
}

async function cmdDesafiar(ctx) {
    const { sock, msg, db, salvarDB, from, sender, personagem, universoId, universo, responder } = ctx;
    const alvoJid = obterAlvo(msg);
    if (!alvoJid) return responder('⚔️ Marque ou responda quem você quer desafiar: *!rpg desafiar @alvo*.');
    if (alvoJid === sender) return responder('🤨 Você não pode desafiar a si mesmo.');

    const agora = Date.now();
    if (Progressao.semControle(personagem, agora) > 0) return responder(Progressao.avisoSemControle(personagem, agora));

    if (sessoesPorJogador.has(sender)) return responder('⚔️ Você já está em um duelo ou convite. Termine ou use *!rpg desistir*.');
    if (sessoesPorGrupo.has(from)) return responder('⚔️ Já existe um duelo em andamento neste grupo. Espere ele terminar!');
    if (sessoesPorJogador.has(alvoJid)) {
        return sock.sendMessage(from, { text: `⚔️ ${mencao(alvoJid)} já está em outro duelo.`, mentions: [alvoJid] }, { quoted: msg });
    }

    const usuarioAlvo = db.usuarios && db.usuarios[alvoJid];
    const personagemAlvo = usuarioAlvo ? Jogador.obterPersonagem(usuarioAlvo, universoId) : null;
    if (!personagemAlvo) {
        return sock.sendMessage(from, { text: `🎭 ${mencao(alvoJid)} não tem personagem em ${universo.emoji} *${universo.nome}*.`, mentions: [alvoJid] }, { quoted: msg });
    }
    if (Progressao.semControle(personagemAlvo, agora) > 0) {
        return sock.sendMessage(from, { text: `🌀 ${mencao(alvoJid)} perdeu o controle e não pode duelar agora.`, mentions: [alvoJid] }, { quoted: msg });
    }

    const ranked = duelosHoje(personagem, alvoJid, agora) < MAX_RANKED_POR_OPONENTE_DIA;
    const dadosDuelo = Universos.carregarDados(universoId, 'duelo');
    const s = {
        grupo: from, universoId, universo,
        dadosDuelo, vantagens: dadosDuelo && dadosDuelo.vantagens ? dadosDuelo.vantagens : null,
        fase: 'convite', faseId: 0, timer: null,
        jogadores: {
            a: { jid: sender, c: null, timeouts: 0, ratingInicial: 0, nome: personagem.nome },
            b: { jid: alvoJid, c: null, timeouts: 0, ratingInicial: 0, nome: personagemAlvo.nome }
        },
        atacante: 'a', rodada: 1, acaoDeclarada: null, ranked,
        sock, db, salvarDB
    };
    sessoesPorGrupo.set(from, s);
    sessoesPorJogador.set(sender, s);
    sessoesPorJogador.set(alvoJid, s);

    agendar(s, CONVITE_MS, async () => {
        limpar(s);
        await enviar(s, `⌛ O desafio de *${s.jogadores.a.nome}* para *${s.jogadores.b.nome}* expirou sem resposta.`);
    });

    const poderA = Jogador.calcularPoder(personagem);
    const poderB = Jogador.calcularPoder(personagemAlvo);
    return sock.sendMessage(from, {
        text: `⚔️ *DESAFIO!* ${universo.emoji}\n*${personagem.nome}* (poder ${poderA}) desafia *${personagemAlvo.nome}* (poder ${poderB}) para um duelo no grupo!\n` +
            `${ranked ? '🏅 Valendo rating.' : '🎗️ Amistoso: vocês já duelaram demais hoje, o rating não muda.'}\n\n` +
            `${mencao(alvoJid)}, aceite com *!rpg aceitar* ou recuse com *!rpg recusar* (${CONVITE_MS / 1000}s).`,
        mentions: [sender, alvoJid]
    }, { quoted: msg });
}

async function cmdAceitar(ctx) {
    const { sender, responder } = ctx;
    const s = sessoesPorJogador.get(sender);
    if (!s || s.fase !== 'convite' || s.jogadores.b.jid !== sender) {
        return responder('⚔️ Você não tem nenhum desafio para aceitar.');
    }
    atualizarReferencias(s, ctx);
    const p = personagemDe(s, 'b');
    const agora = Date.now();
    if (p && Progressao.semControle(p, agora) > 0) return responder(Progressao.avisoSemControle(p, agora));
    if (!personagemDe(s, 'a') || !p) {
        limpar(s);
        return responder('⚠️ Um dos personagens não foi encontrado. O desafio foi cancelado.');
    }
    return iniciarDuelo(s);
}

async function cmdRecusar(ctx) {
    const { sender, responder } = ctx;
    const s = sessoesPorJogador.get(sender);
    if (!s || s.fase !== 'convite' || s.jogadores.b.jid !== sender) {
        return responder('⚔️ Você não tem nenhum desafio para recusar.');
    }
    atualizarReferencias(s, ctx);
    limpar(s);
    return enviar(s, `🚫 *${s.jogadores.b.nome}* recusou o desafio de *${s.jogadores.a.nome}*.`);
}

async function cmdAcao(ctx, args) {
    const { sender, responder } = ctx;
    const s = sessoesPorJogador.get(sender);
    if (!s) return responder('⚔️ Você não está em nenhum duelo. Desafie alguém com *!rpg desafiar @alvo*.');
    if (s.fase === 'convite') return responder('⏳ O duelo ainda não começou — aguarde a resposta ao desafio.');
    atualizarReferencias(s, ctx);

    const ladoAtor = s.fase === 'acao' ? s.atacante : outro(s.atacante);
    const ator = s.jogadores[ladoAtor];
    if (ator.jid !== sender) {
        return responder(`⏳ Não é a sua vez. Aguarde *${ator.c.nome}* jogar.`);
    }

    const n = parseInt(args[0], 10);

    if (s.fase === 'acao') {
        const acoes = Combate.acoesDe(ator.c);
        if (!n || n < 1 || n > acoes.length) return responder(`❓ Escolha um número de 1 a ${acoes.length}: *!rpg acao [número]*.`);
        const acao = acoes[n - 1];
        if (!Combate.podeAgir(ator.c, acao)) {
            return responder(`😮‍💨 Energia insuficiente para ${acao.nome}: custa ⚡${acao.custo} e você tem ⚡${ator.c.en}. Escolha outra ação.`);
        }
        ator.timeouts = 0;
        return declararAcao(s, acao);
    }

    // fase === 'reacao'
    const reacoes = Combate.REACOES;
    if (!n || n < 1 || n > reacoes.length) return responder(`❓ Escolha um número de 1 a ${reacoes.length}: *!rpg acao [número]*.`);
    const reacao = reacoes[n - 1];
    if (!Combate.podeUsarReacao(ator.c, reacao)) {
        const proibida = ator.c.voto && ator.c.voto.limites && (ator.c.voto.limites.reacoes_proibidas || []).includes(reacao.id);
        if (proibida) return responder(`🧷 Seu Voto Vinculante impede a reação ${reacao.nome}. Escolha outra reação.`);
        return responder(`😮‍💨 Energia insuficiente para ${reacao.nome}: custa ⚡${reacao.custo} e você tem ⚡${ator.c.en}. Escolha outra reação.`);
    }
    ator.timeouts = 0;
    return reagir(s, reacao.id);
}

async function cmdDesistir(ctx) {
    const { sender, responder } = ctx;
    const s = sessoesPorJogador.get(sender);
    if (!s) return responder('⚔️ Você não está em nenhum duelo.');
    atualizarReferencias(s, ctx);

    if (s.fase === 'convite') {
        limpar(s);
        return enviar(s, `🚪 O desafio de *${s.jogadores.a.nome}* para *${s.jogadores.b.nome}* foi cancelado.`);
    }
    const lado = s.jogadores.a.jid === sender ? 'a' : 'b';
    return finalizar(s, { vencedor: outro(lado), motivo: `${s.jogadores[lado].c.nome} desistiu do duelo`, resumo: '' });
}

// ── Ponto de entrada (contrato do index.js) ─────────────────────

async function executar(ctx, sub, args) {
    if (sub === 'desafiar') return cmdDesafiar(ctx);
    if (sub === 'aceitar') return cmdAceitar(ctx);
    if (sub === 'recusar') return cmdRecusar(ctx);
    if (sub === 'acao') return cmdAcao(ctx, args);
    if (sub === 'desistir') return cmdDesistir(ctx);
}

// Para outros módulos/testes: sessão de um jogador (ou undefined) e limpeza geral.
function sessaoDoJogador(jid) { return sessoesPorJogador.get(jid); }
function cancelarTodos() {
    new Set([...sessoesPorGrupo.values(), ...sessoesPorJogador.values()]).forEach(limpar);
}

module.exports = { executar, sessaoDoJogador, cancelarTodos, MAX_RANKED_POR_OPONENTE_DIA };
