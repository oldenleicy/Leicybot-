// modulos/rpg/progressao.js
// Motor de progressão do RPG: dedicação, digestão, instabilidade, e os
// subcomandos !rpg caminho / treinar / avancar.
//
// Tudo é DETERMINÍSTICO (sem sorte) e lazy (calculado por timestamps, sem cron).
//
//  • Dedicação  — pontos ganhos ao agir, com teto diário e bônus por dias seguidos.
//                 Cada patamar exige uma dedicação acumulada mínima.
//  • Digestão/domínio — (personagem.maestria, 0-100) sobe ao atuar o papel da linha.
//                 No U1 é digestão de poção; no JJK é domínio da especialização.
//  • Instabilidade — consequência de avançar sem digerir (avancar forcar). Passa
//                 com o tempo; ao estourar 100 o personagem perde o controle por 12 h.
//
// Contrato com o index.js: executar(ctx, sub, args). Funções exportadas no fim
// (registrarDedicacao, adicionarDigestao, rendimento, semControle...) são para as
// próximas entregas (missões, exploração, duelos) usarem os mesmos limites.
//
// O universo 1 usa poções (dados/lotm_*.js); o 2 usa graus e materiais de avanço
// (dados/jjk_*.js). Os dois reutilizam o motor de treino e dedicação.

const Universos = require('./universos');
const Jogador = require('./jogador');
const Restricoes = require('./dados/jjk_restricoes');
const EscolaDados = require('./dados/jjk_escola');

const CONFIG = {
    treino: { cooldown_min: 15, custo: { vit: 10, esp: 10 }, ded_base: 10, xp: 10 },
    atuacao: { custo: { esp: 15, san: 8 }, digestao: 6 },
    teto_diario: 100,            // dedicação máxima por dia
    rendimento_pos_teto: 0.25,   // depois do teto o ganho de xp/digestão cai para 25%
    streak: { max_dias: 7, bonus_dia: 0.05 },   // +5% de dedicação por dia seguido (até +30%)
    atributo: { custo_base: 30, custo_por_ponto: 10, teto_base: 15, teto_por_patamar: 5 },
    instabilidade: {
        decai_por_min: 1 / 30,   // 1 ponto a cada 30 min
        max_reducao: 0.5,        // no máximo -50% de rendimento
        fator_forcar: 1.2,       // penalidade = (100 - digestão) × 1,2
        digestao_minima_forcar: 50,
        limite: 100,
        bloqueio_horas: 12,
        residual: 50             // instabilidade que sobra depois de perder o controle
    }
};

// ── Utilidades ──────────────────────────────────────────────────

function diaMaputo(ts) {
    return new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Maputo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts));
}

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function fmtTempo(ms) {
    const s = Math.ceil(ms / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.ceil(s / 60);
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const resto = m % 60;
    return resto ? `${h}h ${resto}min` : `${h}h`;
}

function barra(valor, maximo, tamanho = 10) {
    const cheios = Math.max(0, Math.min(tamanho, Math.round((Number(valor) || 0) / Math.max(1, maximo) * tamanho)));
    return '▰'.repeat(cheios) + '▱'.repeat(tamanho - cheios);
}

const arred1 = (n) => Math.round(n * 10) / 10;
const arred2 = (n) => Math.round(n * 100) / 100;

// Regras do universo (lore + poções). null = universo sem caminhos/poções ainda.
function regrasDoUniverso(universoId) {
    const lore = Universos.carregarDados(universoId, 'lore');
    const pocoes = Universos.carregarDados(universoId, 'pocoes');
    if (!lore || !Array.isArray(lore.caminhos) || !pocoes || !pocoes.formulas) return null;
    return { lore, pocoes };
}

// ── Campos de progressão (criados na hora, compatível com personagens da Entrega 2) ──

function garantirProgressao(p) {
    if (!p.dedicacao || typeof p.dedicacao !== 'object') p.dedicacao = { pontos: 0, hoje: 0, dia: '', streak: 0 };
    if (!p.treino || typeof p.treino !== 'object') p.treino = { proximo: 0, xp: {} };
    if (!p.treino.xp || typeof p.treino.xp !== 'object') p.treino.xp = {};
    if (!p.instabilidade || typeof p.instabilidade !== 'object') p.instabilidade = { valor: 0, atualizado_em: Date.now() };
    if (typeof p.controle_perdido_ate !== 'number') p.controle_perdido_ate = 0;
    return p;
}

// ── Dedicação ───────────────────────────────────────────────────

// Vira o dia: zera a dedicação "de hoje" e atualiza a sequência de dias seguidos.
function atualizarDia(p, agora = Date.now()) {
    garantirProgressao(p);
    const ded = p.dedicacao;
    const hoje = diaMaputo(agora);
    if (ded.dia !== hoje) {
        const ontem = diaMaputo(agora - 24 * 60 * 60 * 1000);
        ded.streak = ded.dia === ontem ? (ded.streak || 0) + 1 : 1;
        ded.hoje = 0;
        ded.dia = hoje;
    }
    return ded;
}

// Sequência de dias seguidos para EXIBIR (0 se a pessoa deixou de agir há mais de um dia).
function streakAtual(p, agora = Date.now()) {
    const ded = p && p.dedicacao;
    if (!ded || !ded.dia) return 0;
    if (ded.dia === diaMaputo(agora) || ded.dia === diaMaputo(agora - 24 * 60 * 60 * 1000)) return ded.streak || 0;
    return 0;
}

function multiplicadorStreak(streak) {
    const dias = Math.max(1, Math.min(CONFIG.streak.max_dias, streak || 1));
    return 1 + CONFIG.streak.bonus_dia * (dias - 1);
}

// Concede dedicação respeitando o teto diário. Devolve quanto foi concedido de fato.
function registrarDedicacao(p, pontos, agora = Date.now()) {
    const ded = atualizarDia(p, agora);
    const restante = Math.max(0, CONFIG.teto_diario - (ded.hoje || 0));
    const ganho = Math.min(restante, Math.max(0, Math.round(pontos)));
    ded.hoje = (ded.hoje || 0) + ganho;
    ded.pontos = (ded.pontos || 0) + ganho;
    return ganho;
}

// Rendimento do dia: 100% até o teto de dedicação, depois 25%.
function rendimentoDiario(p, agora = Date.now()) {
    const ded = atualizarDia(p, agora);
    return (ded.hoje || 0) >= CONFIG.teto_diario ? CONFIG.rendimento_pos_teto : 1;
}

// ── Digestão ────────────────────────────────────────────────────

// Soma digestão (0-100). Devolve quanto realmente subiu.
function adicionarDigestao(p, valor) {
    const antes = p.maestria || 0;
    p.maestria = Math.min(100, arred1(antes + Math.max(0, valor)));
    return arred1(p.maestria - antes);
}

// ── Instabilidade e perda de controle ───────────────────────────

// Valor atual (com o decaimento do tempo), sem alterar o personagem.
function instabilidadeAtual(p, agora = Date.now()) {
    if (!p || !p.instabilidade) return 0;
    const minutos = Math.max(0, (agora - (p.instabilidade.atualizado_em || agora)) / 60000);
    return Math.max(0, arred2((p.instabilidade.valor || 0) - minutos * CONFIG.instabilidade.decai_por_min));
}

// Grava o decaimento no personagem.
function sincronizarInstabilidade(p, agora = Date.now()) {
    garantirProgressao(p);
    p.instabilidade.valor = instabilidadeAtual(p, agora);
    p.instabilidade.atualizado_em = agora;
    return p.instabilidade.valor;
}

// Milissegundos que ainda faltam para recuperar o controle (0 = tudo certo).
function semControle(p, agora = Date.now()) {
    return Math.max(0, ((p && p.controle_perdido_ate) || 0) - agora);
}

// Fator de rendimento causado pela instabilidade (1 = sem efeito, 0,5 = pior caso).
function rendimentoInstabilidade(p, agora = Date.now()) {
    return 1 - Math.min(CONFIG.instabilidade.max_reducao, instabilidadeAtual(p, agora) / 200);
}

// Rendimento total de uma sessão de treino/atuação (dia × instabilidade).
function rendimento(p, agora = Date.now()) {
    return rendimentoDiario(p, agora) * rendimentoInstabilidade(p, agora);
}

// ── Atributos ───────────────────────────────────────────────────

const custoAtributo = (valor) => CONFIG.atributo.custo_base + valor * CONFIG.atributo.custo_por_ponto;
const tetoAtributo = (p) => CONFIG.atributo.teto_base + (p.patamar || 0) * CONFIG.atributo.teto_por_patamar;

// ── Energia ─────────────────────────────────────────────────────

function energiasFaltando(p, universo, custo) {
    const faltas = [];
    Object.keys(custo).forEach(chave => {
        const def = universo.energias.find(e => e.chave === chave);
        const atual = (p.energias && p.energias[chave]) || 0;
        if (atual < custo[chave]) faltas.push(`${def.emoji} ${def.nome}: ${Math.floor(atual)}/${custo[chave]}`);
    });
    return faltas;
}

function gastarEnergia(p, custo) {
    Object.keys(custo).forEach(chave => {
        p.energias[chave] = Math.max(0, arred2((p.energias[chave] || 0) - custo[chave]));
    });
}

function linhaEnergias(p, universo) {
    return universo.energias
        .map(def => `${def.emoji} ${Math.floor((p.energias && p.energias[def.chave]) || 0)}/${Jogador.maximoEnergia(p, def.chave)}`)
        .join(' · ');
}

function avisoSemControle(p, agora) {
    return `🌀 Você perdeu o controle e precisa de tempo para se recompor.\n⏳ Volta ao normal em *${fmtTempo(semControle(p, agora))}*.`;
}

// ── !rpg caminho ────────────────────────────────────────────────

function acharCaminho(texto, caminhos) {
    const t = semAcento(texto).replace(/^caminho\s+(do|da|de)\s+/, '').replace(/^(o|a)\s+/, '');
    if (!t) return null;
    if (/^\d+$/.test(t)) return caminhos[parseInt(t, 10) - 1] || null;
    return caminhos.find(c => c.id === t || semAcento(c.nome).replace(/^caminho\s+(do|da|de)\s+/, '') === t) || null;
}

function nomeAtributo(chave) {
    const a = Universos.ATRIBUTOS.find(x => x.chave === chave);
    return a ? `${a.emoji} ${a.nome}` : chave;
}

function rotuloAtributoCaminho(universoId, chave) {
    return Number(universoId) === 2 ? Jogador.rotuloAtributo(universoId, chave) : nomeAtributo(chave);
}

// Teto e custo de treino de UM atributo: universos com atributos ampliados (Jujutsu Kaisen)
// têm regra própria por atributo; os demais usam a regra antiga (por patamar).
function tetoDoFoco(p, foco) {
    const teto = Jogador.tetoAtributo(p, foco);
    return teto !== null ? teto : tetoAtributo(p);
}

function custoDoFoco(p, valor) {
    const custo = Jogador.custoAtributo(p, valor);
    return custo !== null ? custo : custoAtributo(valor);
}

// Aviso quando a restrição ativa do personagem deixa uma especialização sem
// nenhuma habilidade de duelo. Não proíbe a escolha, mas o jogador é avisado.
function avisoRestricaoCaminho(p, universoId, caminho) {
    if (Number(universoId) !== 2) return '';
    const restricao = Restricoes.ativa(p);
    if (!restricao) return '';
    const dadosDuelo = Universos.carregarDados(universoId, 'duelo');
    if (!Restricoes.caminhoSemHabilidades(restricao, caminho.id, dadosDuelo)) return '';
    return `\n\n🚫 *Atenção:* a *${restricao.nome}* bloqueia todas as habilidades desta especialização.`;
}

async function cmdCaminho(ctx, args, regras) {
    const { personagem: p, universo, universoId, db, salvarDB, responder } = ctx;
    const caminhos = regras.lore.caminhos;
    const ehJjk = Number(universoId) === 2;

    if (p.caminho) {
        const atual = caminhos.find(c => c.id === p.caminho);
        const titulo = atual && atual.sequencias[Math.min(p.patamar || 0, atual.sequencias.length - 1)];
        return responder(`🧬 Você segue ${ehJjk ? 'a especialização' : 'o caminho'} *${atual ? atual.nome : p.caminho}*${titulo ? ` — ${Universos.rotuloPatamar(universo.id, p)}: *${titulo}*` : ''}.\n\nA escolha é definitiva. Continue sua jornada com *!rpg treinar* e *!rpg avancar*.`);
    }

    const escolhaTxt = args.filter(a => semAcento(a) !== 'confirmar').join(' ');
    const confirmou = args.some(a => semAcento(a) === 'confirmar');

    if (!escolhaTxt) {
        let t = ehJjk
            ? '🧬 *ESCOLHA A SUA ESPECIALIZAÇÃO*\n\nA especialização orienta seu treino de domínio. Você começa no *Grau 4*.\n'
            : '🧬 *ESCOLHA O SEU CAMINHO*\n\nCada caminho é uma escada de dez degraus. Você começa na *Sequência 9*.\n';
        if (caminhos.length > 8) {
            // Muitos caminhos: lista compacta (os detalhes aparecem ao pedir um caminho específico).
            caminhos.forEach((c, i) => {
                const bloqueio = avisoRestricaoCaminho(p, universoId, c) ? ' ⛔' : '';
                t += `\n*${i + 1}.* ${c.emoji ? c.emoji + ' ' : ''}${c.nome} · ${rotuloAtributoCaminho(universoId, c.atributo_principal)}${bloqueio}`;
            });
            t += '\n\nPara ver os detalhes de um caminho: *!rpg caminho [número ou nome]*\n⚠️ A escolha é *definitiva*.';
            return responder(t);
        }
        caminhos.forEach((c, i) => {
            t += `\n*${i + 1}. ${c.emoji ? c.emoji + ' ' : ''}${c.nome}*\n_${c.estilo}_\n➔ ${ehJjk ? 'Grau 4' : 'Sequência 9'}: *${c.sequencias[0]}* · Foco: ${rotuloAtributoCaminho(universoId, c.atributo_principal)}\n`;
        });
        t += `\nPara escolher: *!rpg caminho [número ou nome]*\n⚠️ A escolha é *definitiva*.${ehJjk ? ' Cada personagem também conserva a técnica herdada do seu clã.' : ''}`;
        return responder(t);
    }

    const caminho = acharCaminho(escolhaTxt, caminhos);
    if (!caminho) return responder('❓ Não encontrei esse caminho. Veja a lista com *!rpg caminho* e escolha pelo número ou pelo nome.');

    if (!confirmou) {
        const comeco = ehJjk ? `*${Universos.rotuloPatamar(universoId, p)} — ${caminho.sequencias[0]}*` : `*${caminho.sequencias[0]}* (Sequência 9)`;
        const foco = ehJjk
            ? `${rotuloAtributoCaminho(universoId, caminho.atributo_principal)} · o domínio cresce ao treinar atuação`
            : `${nomeAtributo(caminho.atributo_principal)} (+2 de bônus)`;
        const escada = ehJjk
            ? `Grau 4 → Grau 3 → Grau 2 → Grau 1 → Grau Especial`
            : caminho.sequencias.join(' → ');
        return responder(`🧬 *${caminho.nome}*\n\n_${caminho.estilo}_\n\n➔ Você começa como ${comeco}\n➔ Foco: ${foco}\n➔ Progressão: ${escada}${avisoRestricaoCaminho(p, universoId, caminho)}\n\n⚠️ A escolha é *definitiva*. Para confirmar:\n*!rpg caminho ${caminho.id} confirmar*`);
    }

    p.caminho = caminho.id;
    p.patamar = 0;
    p.maestria = 0;
    garantirProgressao(p);
    if (!ehJjk) {
        const chaveBonus2 = Jogador.chaveBonus(p, caminho.atributo_principal);
        p.atributos[chaveBonus2] = (p.atributos[chaveBonus2] || 0) + 2;
    }
    salvarDB(db);

    if (ehJjk) {
        return responder(`🌀 *Especialização escolhida: ${caminho.nome}!*\n\nVocê permanece no *Grau 4*. O foco desta linha é ${rotuloAtributoCaminho(universoId, caminho.atributo_principal)}.\n➔ Desenvolva o domínio com *!rpg treinar atuacao*.\n➔ Missões e exorcismos fornecem materiais e contam para o exame de promoção.\n➔ A técnica herdada do seu clã continua registrada separadamente.`);
    }
    return responder(`🧪 Você bebe a poção da *Sequência 9* — *${caminho.sequencias[0]}* — e a névoa responde.\n\n🧬 *${caminho.nome}* escolhido!\n${nomeAtributo(caminho.atributo_principal)} +2\n\nA poção ainda precisa ser *digerida*: viva o papel com *!rpg treinar atuacao*. Outros focos: *forca*, *agilidade*, *mente*, *espirito*.`);
}

// ── !rpg treinar ────────────────────────────────────────────────

// Foco do treino: um atributo do universo (id, nome completo ou apelido) ou a atuação.
function resolverFoco(universoId, args) {
    const texto = semAcento((args || []).join(' ')).replace(/[^a-z0-9]/g, '');
    if (!texto) return null;
    if (texto === 'atuacao' || texto === 'atuar') return 'atuacao';
    return Universos.acharAtributo(universoId, texto);
}

function textoFocoInvalido(universoId) {
    if (Universos.universoAmpliado(universoId)) {
        return '❓ Foco inválido. Use *!rpg treinar [atributo]*, por exemplo *!rpg treinar velocidade* ou *!rpg treinar controle de energia*. Veja os nomes em *!rpg atributos*.';
    }
    return '❓ Foco inválido. Use *!rpg treinar [forca|agilidade|mente|espirito|atuacao]*.';
}

async function cmdTreinar(ctx, args, regras) {
    const { personagem: p, universo, universoId, db, salvarDB, responder } = ctx;
    const agora = Date.now();
    garantirProgressao(p);
    sincronizarInstabilidade(p, agora);

    if (semControle(p, agora) > 0) return responder(avisoSemControle(p, agora));

    if (p.treino.proximo > agora) {
        return responder(`⏳ Você acabou de treinar. Descanse *${fmtTempo(p.treino.proximo - agora)}* antes da próxima sessão.`);
    }

    // foco do treino (padrão: atributo principal do caminho, ou força sem caminho)
    let foco;
    if (args[0]) {
        foco = resolverFoco(universoId, args);
        if (!foco) return responder(textoFocoInvalido(universoId));
    } else {
        const caminho = regras && p.caminho && regras.lore.caminhos.find(c => c.id === p.caminho);
        foco = caminho ? Jogador.chaveBonus(p, caminho.atributo_principal) : 'forca';
    }

    const ehAtuacao = foco === 'atuacao';
    let caminho = null;
    if (ehAtuacao) {
        if (!regras) return responder('🎭 A atuação ainda não está disponível neste universo. Treine um atributo: *!rpg treinar forca*.');
        if (!p.caminho) return responder(`🎭 Para treinar atuação você precisa escolher ${Number(universoId) === 2 ? 'uma especialização' : 'um caminho'}. Veja *!rpg caminho*.`);
        caminho = regras.lore.caminhos.find(c => c.id === p.caminho);
        if ((p.maestria || 0) >= 100) {
            return responder(Number(universoId) === 2
                ? '🎭 Você já completou o *domínio da técnica* desta etapa. Reúna materiais, conclua exorcismos, passe no exame e use *!rpg avancar*.'
                : '🎭 Você já *digeriu* completamente esta poção. Reúna os ingredientes e use *!rpg avancar*.');
        }
    } else if (Jogador.atributoBloqueado(p, foco)) {
        const restricao = Restricoes.ativa(p);
        return responder(`🚫 Seu atributo *${Jogador.rotuloAtributo(universoId, foco)}* foi *zerado e travado* pela ${restricao ? `*${restricao.nome}*` : 'Restrição Celestial'}.\n\nEle não pode mais ser treinado. Use os atributos que a restrição abriu.`);
    } else if ((p.atributos[foco] || 0) >= tetoDoFoco(p, foco)) {
        if (Universos.universoAmpliado(universoId)) {
            return responder(`💪 Seu atributo *${Jogador.rotuloAtributo(universoId, foco)}* já está no limite atual (${tetoDoFoco(p, foco)}). O limite sobe quando você avança de ${universo.nome_patamar.toLowerCase()}.`);
        }
        return responder(`💪 Seu atributo *${nomeAtributo(foco)}* já está no limite do seu patamar (${tetoAtributo(p)}). Avance de patamar para ir além.`);
    }

    const custo = ehAtuacao ? CONFIG.atuacao.custo : CONFIG.treino.custo;
    const faltas = energiasFaltando(p, universo, custo);
    if (faltas.length) {
        return responder(`😮‍💨 Você não tem energia para isso agora.\n${faltas.join('\n')}\n\nDescanse um pouco — as energias voltam com o tempo.`);
    }

    // ── aplica a sessão ──
    gastarEnergia(p, custo);
    const rendDia = rendimentoDiario(p, agora);                // 1 até o teto de dedicação, 0,25 depois
    const rendInst = rendimentoInstabilidade(p, agora);        // 1 sem instabilidade, até 0,5
    const rendEscola = EscolaDados.fatorDefasagem(p);          // 1 sem matrícula/defasagem, até 0,6
    const rend = rendDia * rendInst * rendEscola;
    const ded = atualizarDia(p, agora);
    const mult = multiplicadorStreak(ded.streak);
    // Bônus de mentor (7I/PR2): +15% de dedicação/XP em atributo da especialidade.
    let bonusMentor = null;
    try {
        const Mentor = require('./mentor');
        if (Mentor && typeof Mentor.bonusTreinoMentor === 'function') {
            bonusMentor = ehAtuacao ? null : Mentor.bonusTreinoMentor(p, foco);
        }
    } catch (e) { bonusMentor = null; }
    const multMentor = bonusMentor ? (1 + (Number(bonusMentor.bonus) || 0)) : 1;
    const ganhoDed = registrarDedicacao(p, CONFIG.treino.ded_base * mult * multMentor, agora);
    p.treino.proximo = agora + CONFIG.treino.cooldown_min * 60 * 1000;

    let corpo;
    if (ehAtuacao) {
        const subiu = adicionarDigestao(p, CONFIG.atuacao.digestao * rend);
        let papel = regras.pocoes.papeis && regras.pocoes.papeis[p.caminho];
        if (Number(universoId) === 1) {
            const infoSeq = infoSequenciaLotm(p.caminho, p.patamar);
            if (infoSeq && infoSeq.papel) papel = infoSeq.papel;
        }
        const titulo = caminho.sequencias[Math.min(p.patamar || 0, caminho.sequencias.length - 1)];
        if (Number(universoId) === 2) {
            corpo = `🎭 *DOMÍNIO — ${caminho.nome} · ${titulo}*\n${papel ? `_${papel}_\n` : ''}\n➔ 🧿 Maestria: ${barra(p.maestria, 100)} *${p.maestria}%* (+${subiu})`;
            if (p.maestria >= 100) corpo += '\n✨ *Domínio completo!* Reúna os materiais, conclua os exorcismos e faça a prova com *!rpg avancar exame*.';
        } else {
            corpo = `🎭 *ATUAÇÃO — ${titulo}*\n${papel ? `_${papel}_\n` : ''}\n➔ 🧪 Digestão: ${barra(p.maestria, 100)} *${p.maestria}%* (+${subiu})`;
            if (p.maestria >= 100) corpo += '\n✨ *Digestão completa!* Agora é só reunir os ingredientes: *!rpg avancar*.';
        }
    } else {
        const xpGanho = Math.round(CONFIG.treino.xp * rend * multMentor);
        p.treino.xp[foco] = (p.treino.xp[foco] || 0) + xpGanho;
        const subidas = [];
        const tetoFoco = tetoDoFoco(p, foco);
        while (p.atributos[foco] < tetoFoco && p.treino.xp[foco] >= custoDoFoco(p, p.atributos[foco])) {
            p.treino.xp[foco] -= custoDoFoco(p, p.atributos[foco]);
            p.atributos[foco] += 1;
            subidas.push(p.atributos[foco]);
        }
        const at = Jogador.defAtributo(universoId, foco) || { emoji: '', nome: foco };
        corpo = `🏋️ *TREINO — ${at.emoji} ${at.nome}*\n\n`;
        if (subidas.length) {
            corpo += `⬆️ *${at.nome} subiu para ${p.atributos[foco]}!*`;
        } else {
            corpo += `➔ ${at.nome}: ${p.treino.xp[foco]}/${custoDoFoco(p, p.atributos[foco])} XP (+${xpGanho})`;
        }
        if (bonusMentor) {
            corpo += `\n🎓 *Bônus de mentor (${bonusMentor.nome}):* +${Math.round((Number(bonusMentor.bonus) || 0) * 100)}%`;
        }
    }

    corpo += `\n➔ 🔥 Dedicação: +${ganhoDed} (*${ded.hoje}/${CONFIG.teto_diario}* hoje)${ded.streak > 1 ? ` · ${ded.streak} dias seguidos` : ''}`;
    if (rend < 1) {
        const motivos = [];
        if (rendDia < 1) motivos.push('limite diário de dedicação');
        if (rendInst < 1) motivos.push('instabilidade');
        if (rendEscola < 1) motivos.push('defasagem da escola');
        corpo += `\n😮‍💨 Rendimento reduzido (${Math.round(rend * 100)}%)${motivos.length ? ': ' + motivos.join(' e ') : ''}.`;
    }
    corpo += `\n\n${linhaEnergias(p, universo)}\n⏳ Próxima sessão em ${CONFIG.treino.cooldown_min} min.`;

    salvarDB(db);
    return responder(corpo);
}

// ── !rpg avancar ────────────────────────────────────────────────

function nomeIngrediente(regras, id) {
    const ing = regras.pocoes.ingredientes[id];
    return ing ? ing.nome : id;
}

function consumirIngredientes(p, formula) {
    formula.ingredientes.forEach(i => {
        p.inventario[i.id] = (p.inventario[i.id] || 0) - i.qtd;
        if (p.inventario[i.id] <= 0) delete p.inventario[i.id];
    });
}

// Sobe um degrau: gasta a poção, zera a digestão e aplica ganhos da sequência (LotM) ou +1 atributo principal (fallback).
function formatarGanhos(ganhos) {
    if (!ganhos || typeof ganhos !== 'object') return '';
    const ordem = ['forca','agilidade','mente','espirito'];
    const partes = [];
    for (const k of ordem) {
        const n = Number(ganhos[k] || 0);
        if (n) partes.push(`${nomeAtributo(k)} +${n}`);
    }
    for (const [k,n] of Object.entries(ganhos)) {
        if (ordem.includes(k)) continue;
        const v = Number(n||0);
        if (v) partes.push(`${nomeAtributo(k)} +${v}`);
    }
    return partes.join(', ');
}

function infoSequenciaLotm(caminhoId, patamar) {
    try {
        const Seq = require('./dados/lotm_sequencias');
        const lista = Seq && Seq[caminhoId];
        return Array.isArray(lista) ? (lista[patamar] || null) : null;
    } catch (e) { return null; }
}

function aplicarAvanco(p, formula, caminho, universoId = null) {
    consumirIngredientes(p, formula);
    const novoPatamar = (p.patamar || 0) + 1;
    p.patamar = novoPatamar;
    p.maestria = 0;

    let ganhosAplicados = null;
    try {
        if (Number(universoId || p.universo) === 1) {
            const info = infoSequenciaLotm(caminho.id, novoPatamar);
            if (info && info.ganhos && typeof info.ganhos === 'object') {
                ganhosAplicados = {};
                for (const [attr, qtd] of Object.entries(info.ganhos)) {
                    const n = Math.max(0, Math.floor(Number(qtd) || 0));
                    if (!n) continue;
                    const chave = Jogador.chaveBonus(p, attr);
                    p.atributos[chave] = (p.atributos[chave] || 0) + n;
                    ganhosAplicados[attr] = n;
                }
            }
        }
    } catch (e) { ganhosAplicados = null; }

    if (!ganhosAplicados || Object.keys(ganhosAplicados).length === 0) {
        const chaveBonus1 = Jogador.chaveBonus(p, caminho.atributo_principal);
        p.atributos[chaveBonus1] = (p.atributos[chaveBonus1] || 0) + 1;
        ganhosAplicados = { [caminho.atributo_principal]: 1 };
    }

    p._ultimo_avanco_ganhos = ganhosAplicados;
    return ganhosAplicados;
}

function requisitosDaProvaJjk(personagem, prova) {
    return Object.entries(prova || {}).map(([chave, minimo]) => ({
        chave,
        efetiva: Jogador.chaveRequisito(personagem, chave),
        minimo,
        atual: Jogador.valorAtributoParaRequisito(personagem, chave)
    }));
}

async function cmdAvancarJjk(ctx, args, regras) {
    const { personagem: p, universoId, db, salvarDB, responder } = ctx;
    const agora = Date.now();
    garantirProgressao(p);
    sincronizarInstabilidade(p, agora);
    if (semControle(p, agora) > 0) return responder(avisoSemControle(p, agora));
    const dadosGraus = regras.pocoes;
    const lore = regras.lore;
    const maximo = Number(dadosGraus.max_patamar) || 4;
    const atual = Number(p.patamar) || 0;
    if (!Number.isInteger(atual) || atual < 0 || atual > maximo) {
        return responder('⚠️ Seu grau atual não é válido para promoção. Nenhum dado foi alterado.');
    }
    if (!p.caminho || !lore.caminhos.some(c => c.id === p.caminho)) {
        return responder('🌀 Você ainda não escolheu uma especialização. Veja as opções com *!rpg caminho*.');
    }
    if (atual >= maximo) return responder('👑 Você alcançou o *Grau Especial*, o topo atual da progressão JJK.');

    const alvo = atual + 1;
    const caminho = lore.caminhos.find(c => c.id === p.caminho);
    const formula = dadosGraus.formulas[p.caminho] && dadosGraus.formulas[p.caminho][atual];
    if (!formula || !Array.isArray(formula.ingredientes) || formula.ingredientes.length === 0) {
        return responder('⚠️ Não encontrei os materiais dessa promoção. O cadastro não foi alterado.');
    }
    if (!p.inventario || typeof p.inventario !== 'object') p.inventario = {};
    if (!p.exames_aprovados || typeof p.exames_aprovados !== 'object') p.exames_aprovados = {};
    const prova = dadosGraus.provas && dadosGraus.provas[alvo];
    const atributosProva = ['forca', 'agilidade', 'mente', 'espirito'];
    if (!prova || atributosProva.some(chave => !Object.prototype.hasOwnProperty.call(prova, chave))) {
        return responder('⚠️ A prova deste grau não está configurada com os quatro atributos derivados. Nenhum dado foi alterado.');
    }
    const requisitosProva = requisitosDaProvaJjk(p, prova);
    const provaAprovada = requisitosProva.every(r => r.atual >= r.minimo);
    const exameFeito = p.exames_aprovados[String(alvo)] === true;
    const pedirExame = ['exame', 'prova', 'provas'].includes(semAcento((args || [])[0]));

    const linhasProva = requisitosProva.map(r => {
        const def = Universos.ATRIBUTOS.find(a => a.chave === r.efetiva) || { emoji: '', nome: r.efetiva };
        const nota = r.efetiva !== r.chave ? ' _(pela restrição)_' : '';
        return `${r.atual >= r.minimo ? '✅' : '❌'} ${def.emoji} ${def.nome}${nota}: ${r.atual}/${r.minimo}`;
    });
    if (pedirExame) {
        if (exameFeito) return responder(`📋 Você já passou no exame para *${Universos.rotuloPatamar(universoId, { patamar: alvo, caminho: p.caminho })}*. Use *!rpg avancar* quando os outros requisitos estiverem completos.`);
        if (!provaAprovada) {
            return responder(`📝 *EXAME DE PROMOÇÃO — ${Universos.rotuloPatamar(universoId, { patamar: alvo, caminho: p.caminho })}*\n\nVocê ainda não atingiu as marcas do exame, que consulta os quatro atributos derivados:\n${linhasProva.join('\n')}\n\nTreine e tente novamente com *!rpg avancar exame*.`);
        }
        p.exames_aprovados[String(alvo)] = true;
        salvarDB(db);
        return responder(`✅ *EXAME APROVADO!*\n\nVocê passou nas provas de atributo para *${Universos.rotuloPatamar(universoId, { patamar: alvo, caminho: p.caminho })}*. A aprovação foi registrada; conclua os outros requisitos e use *!rpg avancar*.`);
    }

    if (semAcento((args || [])[0]) === 'forcar') {
        return responder('🛑 A promoção JJK não pode ser forçada: domínio, dedicação, exorcismos, exame e materiais são todos obrigatórios.');
    }

    const dedicacao = (p.dedicacao && p.dedicacao.pontos) || 0;
    const exorcismos = p.exorcismos_concluidos || 0;
    const dedicacaoMin = dadosGraus.ded_min[alvo] || 0;
    const exorcismosMin = dadosGraus.exorcismos_min[alvo] || 0;
    const materiais = formula.ingredientes.map(item => ({
        ...item,
        nome: nomeIngrediente(regras, item.id),
        tem: p.inventario[item.id] || 0
    }));
    const dominioOk = (p.maestria || 0) >= 100;
    const dedicacaoOk = dedicacao >= dedicacaoMin;
    const exorcismosOk = exorcismos >= exorcismosMin;
    const materiaisOk = materiais.every(item => item.tem >= item.qtd);
    const destino = Universos.rotuloPatamar(universoId, { patamar: alvo, caminho: p.caminho });

    let texto = `🪜 *PROMOÇÃO JJK — ${Universos.rotuloPatamar(universoId, p)} → ${destino}*\n`;
    texto += `🧬 Especialização: *${caminho.nome}*\n\n`;
    texto += `${dominioOk ? '✅' : '❌'} Domínio da técnica: ${barra(p.maestria || 0, 100)} ${p.maestria || 0}/100\n`;
    texto += `${dedicacaoOk ? '✅' : '❌'} Dedicação acumulada: ${dedicacao}/${dedicacaoMin}\n`;
    texto += `${exorcismosOk ? '✅' : '❌'} Exorcismos concluídos: ${exorcismos}/${exorcismosMin}\n`;
    texto += `${exameFeito ? '✅' : '❌'} Exame de atributos: ${exameFeito ? 'aprovado' : 'pendente'}\n`;
    texto += '\n*Materiais de avanço:*\n';
    materiais.forEach(item => { texto += `${item.tem >= item.qtd ? '✅' : '❌'} ${item.nome} ×${item.qtd} (${item.tem}/${item.qtd})\n`; });

    if (!(dominioOk && dedicacaoOk && exorcismosOk && exameFeito && materiaisOk)) {
        texto += `\nProva de atributos para o próximo grau:\n${linhasProva.join('\n')}`;
        if (!exameFeito) texto += '\nQuando atingir as marcas, faça *!rpg avancar exame*.';
        return responder(texto);
    }

    materiais.forEach(item => {
        p.inventario[item.id] -= item.qtd;
        if (p.inventario[item.id] <= 0) delete p.inventario[item.id];
    });
    p.patamar = alvo;
    p.maestria = 0;
    delete p.exames_aprovados[String(alvo)];
    salvarDB(db);
    return responder(`🎉 *PROMOÇÃO CONCLUÍDA!*\n\nVocê avançou para *${destino}* como especialista em *${caminho.nome}*.\n➔ Os materiais da prova foram consumidos.\n➔ O domínio da técnica volta a 0% para a próxima etapa.\n➔ O novo teto por grau já está ativo.\n\nContinue com *!rpg treinar*, missões e exorcismos.`);
}

async function cmdAvancar(ctx, args, regras) {
    const { personagem: p, universo, universoId, db, salvarDB, responder } = ctx;
    if (Number(universoId) === 2) return cmdAvancarJjk(ctx, args, regras);
    const agora = Date.now();
    garantirProgressao(p);
    sincronizarInstabilidade(p, agora);

    if (!p.caminho) return responder('🧬 Você ainda não escolheu um caminho. Veja *!rpg caminho*.');
    if (semControle(p, agora) > 0) return responder(avisoSemControle(p, agora));

    const caminho = regras.lore.caminhos.find(c => c.id === p.caminho);
    const maxP = regras.pocoes.max_patamar;
    if ((p.patamar || 0) >= maxP) return responder('👑 Você chegou ao ápice do seu caminho. Não há mais degraus a subir.');

    const proximo = p.patamar + 1;
    const formula = regras.pocoes.formulas[p.caminho][p.patamar];
    const dedMin = regras.pocoes.ded_min[proximo];
    const tituloAtual = caminho.sequencias[p.patamar];
    const tituloProx = caminho.sequencias[proximo];
    const rotuloProx = Universos.rotuloPatamar(universoId, { ...p, patamar: proximo });

    const digestao = p.maestria || 0;
    const dedicacao = (p.dedicacao && p.dedicacao.pontos) || 0;
    const itens = formula.ingredientes.map(i => ({ ...i, nome: nomeIngrediente(regras, i.id), tem: p.inventario[i.id] || 0 }));
    const okDed = dedicacao >= dedMin;
    const okIng = itens.every(i => i.tem >= i.qtd);
    const okDig = digestao >= 100;

    const sub = semAcento(args[0]);
    const forcar = sub === 'forcar';
    const confirmarForcar = forcar && semAcento(args[1]) === 'confirmar';

    const checklist = () => {
        let t = `🪜 *AVANÇO — ${Universos.rotuloPatamar(universoId, p)} (${tituloAtual}) → ${rotuloProx} (${tituloProx})*\n\n`;
        t += `${okDig ? '✅' : '❌'} Digestão: ${barra(digestao, 100)} ${digestao}%${okDig ? '' : ' (precisa de 100%)'}\n`;
        t += `${okDed ? '✅' : '❌'} Dedicação: ${dedicacao}/${dedMin}\n`;
        t += `${okIng ? '✅' : '❌'} Poção:\n`;
        itens.forEach(i => { t += `   ${i.tem >= i.qtd ? '▫️' : '▪️'} ${i.nome} ×${i.qtd} (${i.tem}/${i.qtd})\n`; });
        const proxInfo = (Number(universoId) === 1) ? infoSequenciaLotm(caminho.id, proximo) : null;
        if (proxInfo) {
            const g = formatarGanhos(proxInfo.ganhos);
            if (g) t += `\n🔓 *Ao avançar:* ${g}`;
            if (proxInfo.resumo) t += `\n🧬 ${proxInfo.resumo}`;
            if (proxInfo.papel) t += `\n🎭 Atuação: ${proxInfo.papel}`;
        } else {
            t += `\n🔓 *Ao avançar:* ${nomeAtributo(caminho.atributo_principal)} +1`;
        }
        return t;
    };

    // ── avanço normal ──
    if (!forcar) {
        if (!(okDig && okDed && okIng)) {
            let t = checklist();
            const podeArriscar = okDed && okIng && digestao >= CONFIG.instabilidade.digestao_minima_forcar;
            if (podeArriscar) t += `\n⚠️ Está com pressa? *!rpg avancar forcar* sobe agora, mas cobra instabilidade.`;
            else if (!okDig) t += '\n🎭 Digira a poção atuando: *!rpg treinar atuacao*.';
            return responder(t);
        }
        const ganhos = aplicarAvanco(p, formula, caminho, universoId);
        salvarDB(db);
        const infoSeq = infoSequenciaLotm(caminho.id, p.patamar);
        let msgAv = `🌟 *AVANÇO CONCLUÍDO!*\n\nVocê digeriu a poção por completo e subiu para *${Universos.rotuloPatamar(universoId, p)} — ${tituloProx}*.\n\n➔ ${formatarGanhos(ganhos) || (nomeAtributo(caminho.atributo_principal) + ' +1')}`;
        if (infoSeq && infoSeq.resumo) msgAv += `\n➔ Identidade: ${infoSeq.resumo}`;
        if (infoSeq && infoSeq.papel) msgAv += `\n🎭 Atuação: ${infoSeq.papel}`;
        msgAv += `\n➔ Seus limites de energia aumentaram.\n➔ A digestão recomeça do zero para a nova poção.`;
        return responder(msgAv);
    }

    // ── avanço forçado (sem digerir) ──
    if (okDig) return responder('✅ Sua digestão já está completa — não precisa forçar. Use *!rpg avancar*.');
    if (!(okDed && okIng)) return responder(`${checklist()}\n❌ Mesmo forçando, você precisa de dedicação e ingredientes.`);
    if (digestao < CONFIG.instabilidade.digestao_minima_forcar) {
        return responder(`${checklist()}\n❌ Para forçar o avanço a digestão precisa estar em pelo menos *${CONFIG.instabilidade.digestao_minima_forcar}%*.`);
    }

    const penalidade = Math.round((100 - digestao) * CONFIG.instabilidade.fator_forcar);
    const atual = instabilidadeAtual(p, agora);
    const total = atual + penalidade;
    const I = CONFIG.instabilidade;

    if (!confirmarForcar) {
        return responder(`⚠️ *AVANÇO FORÇADO*\n\nDigestão atual: *${digestao}%*. Forçar agora gera *+${penalidade}* de instabilidade (você está com ${Math.round(atual)}/${I.limite}).\n\n${total >= I.limite ? `🚨 Isso ultrapassa o limite: você *perderá o controle por ${I.bloqueio_horas}h* e sua ${universo.energias.find(e => e.chave === 'san').nome} vai a zero.\n\n` : ''}A instabilidade reduz seu rendimento e só passa com o tempo.\n\nPara confirmar: *!rpg avancar forcar confirmar*`);
    }

    const ganhosF = aplicarAvanco(p, formula, caminho, universoId);
    const infoSeqF = infoSequenciaLotm(caminho.id, p.patamar);
    let msg = `🌟 Você forçou o avanço para *${Universos.rotuloPatamar(universoId, p)} — ${tituloProx}*.\n\n`;
    msg += `➔ ${formatarGanhos(ganhosF) || (nomeAtributo(caminho.atributo_principal) + ' +1')}\n`;
    if (infoSeqF && infoSeqF.resumo) msg += `➔ Identidade: ${infoSeqF.resumo}\n`;
    if (infoSeqF && infoSeqF.papel) msg += `🎭 Atuação: ${infoSeqF.papel}\n`;
    msg += `\n`;
    if (total >= I.limite) {
        p.instabilidade.valor = I.residual;
        p.instabilidade.atualizado_em = agora;
        p.controle_perdido_ate = agora + I.bloqueio_horas * 60 * 60 * 1000;
        p.energias.san = 0;
        msg += `🌀 *PERDA DE CONTROLE!* A poção mal digerida se rebela. Você fica fora de si por *${I.bloqueio_horas}h* e sua ${universo.energias.find(e => e.chave === 'san').nome} zera.`;
    } else {
        p.instabilidade.valor = total;
        p.instabilidade.atualizado_em = agora;
        msg += `🌀 Instabilidade: *${Math.round(total)}/${I.limite}* (+${penalidade}). Ela diminui com o tempo — se chegar a ${I.limite}, você perde o controle.`;
    }
    msg += '\n\n➔ A digestão recomeça do zero para a nova poção.';
    salvarDB(db);
    return responder(msg);
}

// ── Ponto de entrada (contrato do index.js) ─────────────────────

async function executar(ctx, sub, args) {
    const regras = regrasDoUniverso(ctx.universoId);

    if (sub === 'treinar') return cmdTreinar(ctx, args, regras);

    if (!regras) {
        return ctx.responder(`🚧 Os caminhos e avanços de ${ctx.universo.emoji} *${ctx.universo.nome}* ainda estão sendo preparados. Por enquanto você pode usar *!rpg treinar* para evoluir seus atributos.`);
    }
    if (sub === 'caminho') return cmdCaminho(ctx, args, regras);
    if (sub === 'avancar') return cmdAvancar(ctx, args, regras);
}

module.exports = {
    executar, CONFIG,
    garantirProgressao, regrasDoUniverso,
    registrarDedicacao, adicionarDigestao, rendimento, streakAtual,
    instabilidadeAtual, sincronizarInstabilidade, semControle, avisoSemControle,
    tetoAtributo, custoAtributo,
    fmtTempo, diaMaputo, barra
};
