// modulos/rpg/textos.js
// Formatação de textos do RPG: ficha do personagem, cartão de universo e barras.
// Também é o módulo do subcomando !rpg perfil (contrato: executar(ctx, sub, args)).

const { obterAlvo } = require('../jidUtils');
const Universos = require('./universos');
const Jogador = require('./jogador');
const Progressao = require('./progressao');
const Combate = require('./combate');
const DadosClas = require('./dados/jjk_clas');
const Estilo = require('../../estilo');
const Restricoes = require('./dados/jjk_restricoes');
const EscolaDados = require('./dados/jjk_escola');
const Personalidade = require('./personalidade');

// Barra de progresso em texto: ▰▰▰▱▱▱▱▱▱▱
function barra(valor, maximo, tamanho = 10) {
    const max = Math.max(1, Number(maximo) || 1);
    const cheios = Math.max(0, Math.min(tamanho, Math.round((Number(valor) || 0) / max * tamanho)));
    return '▰'.repeat(cheios) + '▱'.repeat(tamanho - cheios);
}

function arredondar(n) {
    return Math.floor(Number(n) || 0);
}

// Cartão curto do universo (nome, resumo, moeda, energias). ligadoNoGrupo: true/false/null (null = sem info).
function cartaoUniverso(uni, ligadoNoGrupo = null) {
    let t = `${uni.emoji} *${uni.nome.toUpperCase()}* (Universo ${uni.id})\n\n${uni.resumo}\n\n`;
    t += `➔ *Progressão:* ${uni.progressao}\n`;
    t += `➔ *Moeda:* ${uni.moeda.emoji} ${uni.moeda.nome}\n`;
    t += `➔ *Energias:* ${uni.energias.map(e => `${e.emoji} ${e.nome}`).join(' · ')}\n`;
    if (ligadoNoGrupo !== null) t += `➔ *Neste grupo:* ${ligadoNoGrupo ? '🟢 ligado' : '⚪ desligado'}\n`;
    return t;
}

// Nome do caminho escolhido (lê da lore do universo; sem lore, mostra o id).
function nomeDoCaminho(personagem) {
    if (!personagem.caminho) return null;
    const lore = Universos.carregarDados(personagem.universo, 'lore');
    const achado = lore && Array.isArray(lore.caminhos) && lore.caminhos.find(c => c.id === personagem.caminho);
    return achado ? achado.nome : personagem.caminho;
}

// Título do patamar vindo da lore (ex.: "Vidente" na Sequência 9 do Caminho do Tolo), se existir.
function tituloDoPatamar(personagem) {
    if (!personagem.caminho) return null;
    const lore = Universos.carregarDados(personagem.universo, 'lore');
    const caminho = lore && Array.isArray(lore.caminhos) && lore.caminhos.find(c => c.id === personagem.caminho);
    if (!caminho || !Array.isArray(caminho.sequencias)) return null;
    return caminho.sequencias[Math.min(personagem.patamar || 0, caminho.sequencias.length - 1)] || null;
}

// Ficha completa do personagem.
function formatarFicha(personagem, uni) {
    const rotulo = Universos.rotuloPatamar(uni.id, personagem);
    const titulo = tituloDoPatamar(personagem);
    const caminho = nomeDoCaminho(personagem);
    const stats = personagem.stats || {};
    const ded = personagem.dedicacao || {};
    const restricao = Restricoes.ativa(personagem);

    let t = `🎭 *${personagem.nome.toUpperCase()}*\n${uni.emoji} ${uni.nome}\n\n`;
    t += `👤 ${personagem.idade !== null && personagem.idade !== undefined ? personagem.idade + ' anos' : 'Idade desconhecida'}${personagem.sexo ? ' · ' + personagem.sexo : ''}\n`;
    t += `🧬 *Caminho:* ${caminho || 'ainda não escolhido'}\n`;
    if (uni.id === 2 && personagem.cla) {
        const cla = DadosClas.obterCla(personagem.cla);
        if (cla) {
            const tecnica = personagem.tecnica_herdada || cla.tecnica_herdada;
            const bloqueio = Restricoes.tecnicaBloqueada(restricao) ? ' 🚫 _(bloqueada pela restrição)_' : '';
            t += `🏯 *Clã:* ${cla.nome}\n🧿 *Técnica herdada:* ${tecnica}${bloqueio}\n`;
        }
    }
    if (restricao) t += `⛓️ *Restrição Celestial:* ${restricao.curto}\n`;
    if (uni.id === 2) {
        const pilares = Personalidade.formatarPilares(personagem.pilares);
        if (pilares && pilares !== '—') t += `🎭 *Pilares:* ${pilares}\n`;
    }
    t += `🪜 *${uni.nome_patamar}:* ${rotulo}${titulo ? ' — ' + titulo : ''}\n`;
    if (uni.id === 1 && personagem.caminho) {
        const dig = personagem.maestria || 0;
        t += `🧪 *Digestão:* ${barra(dig, 100)} ${dig}%\n`;
    }
    t += `⚔️ *Poder:* ${Jogador.calcularPoder(personagem)} · 🏅 *Rating:* ${personagem.rating}\n\n`;

    uni.energias.forEach(def => {
        const max = Jogador.maximoEnergia(personagem, def.chave);
        const atual = (personagem.energias && personagem.energias[def.chave]) || 0;
        t += `${def.emoji} ${def.nome}: ${barra(atual, max)} ${arredondar(atual)}/${max}\n`;
    });

    t += '\n';
    t += linhaAtributos(personagem) + '\n\n';
    t += `${uni.moeda.emoji} *${uni.moeda.nome}:* ${personagem.moeda || 0}\n`;
    t += `🔥 *Dedicação:* ${ded.pontos || 0} pts · ${Progressao.streakAtual(personagem)} dia(s) seguidos\n`;
    const instab = Math.round(Progressao.instabilidadeAtual(personagem));
    if (instab > 0) t += `🌀 *Instabilidade:* ${instab}/${Progressao.CONFIG.instabilidade.limite}\n`;
    const semCtrl = Progressao.semControle(personagem);
    if (semCtrl > 0) t += `🚫 *Sem controle* por mais ${Math.ceil(semCtrl / 60000)} min\n`;
    t += `📊 Duelos ${stats.duelos_v || 0}V/${stats.duelos_d || 0}D · Missões ${stats.missoes || 0} · Descobertas ${stats.descobertas || 0}`;
    return t;
}

function linhaAtributos(personagem) {
    const a = personagem.atributos || {};
    const dados = Jogador.dadosAtributos(personagem.universo);
    const restricao = Restricoes.ativa(personagem);
    if (!dados) {
        return Universos.ATRIBUTOS
            .map(x => `${x.emoji} ${x.nome} ${a[x.chave] || 0}`)
            .join('  ');
    }
    // Universo 2: 13 atributos em 3 grupos + os 4 básicos derivados que o motor usa
    const linhas = dados.grupos.map(g => {
        const itens = dados.atributos.filter(x => x.grupo === g.id).map(x => {
            const trava = Restricoes.estadoAtributo(restricao, x.chave) === 'zerado' ? ' 🔒' : '';
            return `${x.curto || x.nome} ${a[x.chave] || 0}${trava}`;
        });
        return `${g.emoji} *${g.nome}:* ${itens.join(' · ')}`;
    });
    const b = Jogador.atributosBasicos(personagem);
    linhas.push(`📐 _Derivados: Força ${b.forca} · Agilidade ${b.agilidade} · Mente ${b.mente} · Espírito ${b.espirito}_`);
    return linhas.join('\n');
}

// ── !rpg atributos [nome] ───────────────────────────────────────

function tetoDe(personagem, chave) {
    const teto = Jogador.tetoAtributo(personagem, chave);
    return teto !== null ? teto : Progressao.tetoAtributo(personagem);
}

function custoDe(personagem, valor) {
    const custo = Jogador.custoAtributo(personagem, valor);
    return custo !== null ? custo : Progressao.custoAtributo(valor);
}

function textoAtributos(personagem, uni, args) {
    const lista = Universos.listaAtributos(uni.id);
    const dados = Jogador.dadosAtributos(uni.id);
    const a = personagem.atributos || {};
    const busca = (args || []).join(' ').trim();
    const restricao = Restricoes.ativa(personagem);

    // Detalhe de um atributo
    if (busca) {
        const chave = Universos.acharAtributo(uni.id, busca);
        if (!chave) return `❓ Não achei o atributo *${busca}*. Veja a lista com *!rpg atributos*.`;
        const def = lista.find(x => x.chave === chave);
        const valor = Number(a[chave]) || 0;
        const teto = tetoDe(personagem, chave);
        const xp = (personagem.treino && personagem.treino.xp && personagem.treino.xp[chave]) || 0;
        const estado = Restricoes.estadoAtributo(restricao, chave);
        let t = `${def.emoji} *${def.nome.toUpperCase()}*\n`;
        if (def.desc) t += `_${def.desc}_\n`;
        t += `\n➔ Valor: *${valor}* / ${teto}  ${barra(valor, teto)}\n`;
        if (estado === 'zerado') {
            t += '➔ 🚫 *Zerado e travado pela Restrição Celestial* — não pode ser treinado.\n';
        } else {
            t += `➔ Treino: ${xp}/${custoDe(personagem, valor)} XP para o próximo ponto\n`;
            if (estado === 'aberto') t += `➔ ⛓️ *Aberto pela Restrição Celestial* — teto ${Restricoes.TETO_ABERTO}.\n`;
            if (estado === 'blindado') t += '➔ 🛡️ *Blindado pela Restrição* — permanece no teto do clã.\n';
            t += `\n🏋️ Treine com *!rpg treinar ${def.nome.toLowerCase()}*.`;
        }
        return t;
    }

    // Lista completa
    let t = `🧬 *ATRIBUTOS — ${personagem.nome.toUpperCase()}*\n${uni.emoji} ${uni.nome} · ${Universos.rotuloPatamar(uni.id, personagem)}\n`;
    if (restricao) t += `⛓️ *${restricao.curto}:* atributos selados marcados com 🔒 · abertos até ${Restricoes.TETO_ABERTO}.\n`;
    const grupos = dados ? dados.grupos : [{ id: null, nome: null, emoji: '' }];
    grupos.forEach(g => {
        const itens = lista.filter(x => g.id === null || x.grupo === g.id);
        if (g.nome) t += `\n${g.emoji} *${g.nome}*\n`; else t += '\n';
        itens.forEach(x => {
            const valor = Number(a[x.chave]) || 0;
            const trava = Restricoes.estadoAtributo(restricao, x.chave) === 'zerado' ? ' 🔒' : '';
            t += `${x.emoji} ${x.nome}: *${valor}*/${tetoDe(personagem, x.chave)}${trava}\n`;
        });
    });
    if (dados) {
        const b = Jogador.atributosBasicos(personagem);
        t += `\n📐 *Derivados* (duelos, exploração e missões): Força ${b.forca} · Agilidade ${b.agilidade} · Mente ${b.mente} · Espírito ${b.espirito}\n`;
    }
    t += `\nDetalhe de um atributo: *!rpg atributos [nome]*`;
    return t;
}

// !rpg perfil [@alvo | responder alguém] — ficha de quem pediu ou do alvo marcado.
async function executar(ctx, sub, args) {
    const { msg, db, sender, universoId, universo, responder } = ctx;
    if (sub === 'atributos') return responder(textoAtributos(ctx.personagem, universo, args));
    if (sub !== 'perfil') return;

    const alvoMarcado = obterAlvo(msg);
    let alvoJid = sender;
    let personagem = ctx.personagem;
    const ehOutro = !!(alvoMarcado && alvoMarcado !== sender);

    if (ehOutro) {
        alvoJid = alvoMarcado;
        const usuarioAlvo = db.usuarios && db.usuarios[alvoJid];
        personagem = usuarioAlvo ? Jogador.obterPersonagem(usuarioAlvo, universoId) : null;
        if (personagem) Jogador.regenerarEnergias(personagem);
    }

    if (!personagem) {
        if (ehOutro) {
            return responder(`🎭 @${alvoJid.split('@')[0]} ainda não tem personagem em ${universo.emoji} *${universo.nome}*.`, { mentions: [alvoJid] });
        }
        return responder(`🎭 Você ainda não tem personagem em ${universo.emoji} *${universo.nome}*.\n\nUse *!rpg cadastrar* para começar!`);
    }

    return responder(formatarFicha(personagem, universo), { mentions: [alvoJid] });
}

// ── Resumo para o !perfil geral (outros.js) ─────────────────────
// Só LÊ: nunca cria o campo rpg num usuário que não joga. Devolve '' se não há personagem.
function resumoRpg(u) {
    const lista = u && u.rpg && u.rpg.personagens;
    if (!lista || typeof lista !== 'object') return '';
    const linhas = [];
    Universos.listarUniversos().forEach(uni => {
        const p = lista[String(uni.id)];
        if (!p || typeof p !== 'object') return;
        linhas.push(`   ${uni.emoji} *${p.nome}* — ${Universos.rotuloPatamar(uni.id, p)} · ⚔️ ${Jogador.calcularPoder(p)}`);
    });
    return linhas.length ? `🐉 *RPG:*\n${linhas.join('\n')}` : '';
}

// ── Guias do !ajuda (rpg, universo, duelorpg) ───────────────────
function semAcentoSimples(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

// Converte os small caps unicode de volta para ASCII (para o card conseguir
// espaçar o título sem duplicar glifos estilizados).
const MAPA_SMALL_CAPS_INVERSO = {};
for (let i = 0; i < 26; i++) {
    MAPA_SMALL_CAPS_INVERSO[String.fromCodePoint(0x1D5D4 + i)] = String.fromCharCode(65 + i);
}
function banner(emoji, titulo) {
    const limpo = [...String(titulo || '')]
        .map(ch => MAPA_SMALL_CAPS_INVERSO[ch] || ch)
        .join('')
        .replace(/[!]/g, '')
        .trim();
    return Estilo.cartao(limpo, emoji) + '\n' + Estilo.divisor('onda') + '\n';
}

function maxRankedPorDia() {
    try { return require('./duelos').MAX_RANKED_POR_OPONENTE_DIA || 3; } catch (e) { return 3; }
}

function ajudaRpg() {
    const P = Progressao.CONFIG;
    return banner('🐉', '𝗠𝗢𝗗𝗢 𝗥𝗣𝗚') +
`💧 *O que é?* Um RPG dentro do grupo com 3 universos: 🔮 Lord of the Mysteries, 🌀 Jujutsu Kaisen e 🗡️ Demon Slayer. Cada jogador pode ter até 3 personagens (um por universo) e a moeda de cada universo é própria — não mexe nos seus Golds.
🌊 *Primeiros passos:*
1️⃣ Um adm liga o universo: \`!universo 1 on\`
2️⃣ \`!rpg cadastrar\` — o bot pergunta nome, idade e sexo (3 min, \`!rpg cancelar\` desiste)
3️⃣ \`!rpg caminho\` — escolher o caminho (só depois do cadastro, e é definitivo)
📈 *Evoluir:*
➔ \`!rpg treinar [forca|agilidade|mente|espirito|atuacao]\` — ganha dedicação (intervalo de ${P.treino.cooldown_min} min, gasta energia)
➔ \`!rpg atributos [nome]\` — seus atributos, limites e o que falta para o próximo ponto (no 🌀 Jujutsu Kaisen são 13, ex.: \`!rpg treinar velocidade\`)
➔ \`!rpg habilidades [especialização]\` — catálogo de golpes, nível de cada um e como evoluir
➔ Teto de ${P.teto_diario} pontos de dedicação por dia; dias seguidos dão bônus de +${Math.round(P.streak.bonus_dia * 100)}% por dia (até ${P.streak.max_dias} dias)
➔ \`!rpg avancar\` — tenta subir de patamar (\`!rpg avancar forcar\` sobe sem estar pronto, mas cobra instabilidade)
➔ \`!rpg restricao\` — Restrições Celestiais *permanentes* do 🌀 Jujutsu Kaisen: requisitos, efeitos e ativação
🏫 \`!escola\` — aulas da Escola Jujutsu (a partir do Grau 3), presença e defasagem
🧭 *Mundo:* \`!rpg explorar\` e \`!rpg coletar\` · \`!rpg missoes\` e \`!rpg missao aceitar|escolher|abandonar\`
🎒 *Itens:* \`!rpg inventario\` · \`!rpg loja\` · \`!rpg comprar [item] [qtd]\` · \`!rpg usar [item]\`
⚔️ *Duelos:* veja \`!ajuda duelorpg\`
🏆 *Rankings:* \`!rpg rank [poder|duelos|missoes|dedicacao|descobertas] [global]\`
🎭 *Ficha:* \`!rpg perfil\` (responda alguém pra ver a dele)
ℹ️ Tudo é por tempo e desempenho: não há sorte nem nível por mensagem. O menu completo está em \`!menurpg\`.`;
}

function ajudaUniverso() {
    return banner('🌌', '!𝗨𝗡𝗜𝗩𝗘𝗥𝗦𝗢') +
`💧 *O que é?* O comando que mostra os universos do RPG e deixa os admins ligá-los ou desligá-los em cada grupo.
🌊 *Como usar:*
➔ \`!universo lista\` — os 3 universos e quais estão ligados neste grupo
➔ \`!universo info [n]\` — apresentação narrada do universo (1, 2 ou 3)
➔ \`!universo [n] on\` / \`!universo [n] off\` — *(adm)* liga ou desliga no grupo
➔ \`!rpg universo [n]\` — escolhe em qual universo você joga, quando o grupo tem vários ligados
🔌 *Importante:* desligar um universo não apaga nada — os personagens ficam salvos e voltam a funcionar quando ele for ligado de novo. O universo 1 é o mais completo; os conteúdos dos universos 2 e 3 chegam nas próximas atualizações.`;
}

function ajudaDuelo() {
    const C = Combate.CONFIG;
    return banner('⚔️', '𝗗𝗨𝗘𝗟𝗢𝗦 𝗗𝗢 𝗥𝗣𝗚') +
`💧 *O que é?* Combate por turnos *no grupo*, com tudo à vista e *sem sorte*: nada de crítico nem erro. Ganha quem gere melhor a energia e leia melhor o adversário.
🌊 *Comandos:*
➔ \`!rpg desafiar @alvo\` — convida (o convite vale 60 s) · \`!rpg aceitar\` / \`!rpg recusar\`
➔ \`!rpg acao [número]\` — escolhe a sua jogada · \`!rpg desistir\` — abandona o duelo
📋 *Regras:*
➔ Os dois precisam de personagem no *mesmo universo*, ligado no grupo. Um duelo por vez por grupo.
➔ Turnos alternados: quem ataca declara a ação; quem defende escolhe a reação *já sabendo o ataque*. Depois os papéis invertem. Começa quem tem mais Agilidade (empate: maior rating).
➔ Ataques: 🗡️ Golpe, 💨 Investida, ✨ Técnica e 🧘 Concentrar (recupera energia). Reações: Bloquear, Esquivar, Resistir, Contra-atacar ou Receber. Cada ação gasta energia — a estratégia está em geri-la.
➔ ${C.prazo_s} s por jogada. Sem jogada, o bot usa uma ação padrão; ${C.timeouts_para_derrota} prazos perdidos seguidos = derrota por abandono.
➔ Máximo de ${C.rodadas_max} rodadas: vence quem tiver mais % de vida (empate: decide o rating).
🏅 *Rating:* muda no fim do duelo, conforme a diferença entre os dois. Vale até ${maxRankedPorDia()} duelos por dia contra o mesmo oponente; depois disso é amistoso.
🛡️ O duelo usa uma cópia dos seus atributos: a vida do duelo não gasta a sua Vitalidade. Se o bot reiniciar, o duelo é cancelado sem prejuízo.
🏆 Veja quem lidera em \`!rpg rank duelos\`.`;
}

function ajudaEscola() {
    const E = EscolaDados;
    return banner('🏫', '𝗘𝗦𝗖𝗢𝗟𝗔 𝗝𝗨𝗝𝗨𝗧𝗦𝗨') +
`💧 *O que é?* A Escola Jujutsu é o jeito mais eficiente de evoluir no 🌀 Jujutsu Kaisen — mas cobra presença. Só existe no universo 2 e dentro de grupos com ele ligado.
🌊 *Como usar:*
➔ \`!escola\` — aula do dia, turnos e sua situação (presenças, defasagem e semana)
➔ \`!escola matricular\` — abre a matrícula a partir do *Grau 3*
➔ \`!escola entrar [atributo]\` — assistir dentro da janela de um turno
➔ \`!escola responder 1|2|3\` — responder à pergunta do professor e receber o treino
➔ \`!escola repor\` — remove ${E.CONFIG.reposicao_qtd} pontos de defasagem por ${E.CONFIG.reposicao_custo} 💴
🕐 *Horários (Maputo):* dois turnos por dia útil, *13h* e *19h*, a mesma aula nos dois, com janela de ${E.CONFIG.janela_min} min. Basta assistir a um; os dois no mesmo dia não rendem mais. Sábado tem aula opcional de Energia Reversa.
📚 *Aulas:* ${E.aulasDaSemana().map(x => `${x.dia.slice(0, 3)} ${x.aula.emoji} ${x.aula.nome}`).join(' · ')}
🎯 *Nota:* a resposta vale *A*, *B* ou *C* — a melhor opção rende mais XP e dedicação. A aula treina os atributos do dia (e, na sexta, mais um à sua escolha).
📉 *Defasagem:* cada dia útil sem presença soma 1 ponto (até ${E.CONFIG.defasagem_max}); cada ponto corta ${Math.round(E.CONFIG.perda_por_ponto * 100)}% do treino (até −${E.CONFIG.defasagem_max * E.CONFIG.perda_por_ponto * 100}%). Assistir a uma aula remove 1 ponto.
🎁 *Bônus semanal:* assistir a 4 dos 5 dias úteis dá +${E.CONFIG.bonus_semanal} de dedicação.
⛓️ *Restrição Celestial:* atributos travados pela restrição não recebem treino da aula.`;
}

function ajudaJujutsu() {
    return `🌀 *JUJUTSU KAISEN (Universo 2)* — guia rápido

*Começo*
➔ ` + "`!universo ligar 2`" + ` (ADM do grupo) — liga o universo no grupo
➔ ` + "`!rpg cadastrar 2`" + ` — cria sua ficha (questionário → clã → 20 pontos livres)
➔ ` + "`!rpg perfil`" + ` — sua ficha (atributos, clã, grau, pilares, mentor)

*Atributos e evolução*
➔ ` + "`!rpg treinar [atributo]`" + ` — ganha dedicação/maestria (respeita teto do grau/clã)
➔ ` + "`!rpg atributos`" + ` — ver os 13 atributos e limites
➔ ` + "`!rpg cla [nome]`" + ` — ver clãs, técnica herdada e afinidades
➔ ` + "`!rpg avancar`" + ` — subir de grau (exige requisitos do grau atual)

*Missões e mundo*
➔ ` + "`!rpg missao`" + ` / ` + "`!rpg explorar`" + ` — exorcismos e exploração no mundo JJK
➔ ` + "`!rpg exame`" + ` — exame de promoção quando elegível

*Escola*
➔ ` + "`!escola`" + ` — turnos 13h/19h (Maputo), presença, defasagem e reposição
➔ ` + "`!ajuda escola`" + ` — detalhes da escola

*Combate e votos*
➔ ` + "`!rpg desafiar @alvo`" + ` — duelo (sistema do universo 2)
➔ ` + "`!rpg habilidades`" + ` — catálogo de golpes, nível de cada um e como evoluir
➔ ` + "`!rpg voto`" + ` — Votos Vinculantes (bônus com contrapartida)

*Restrições Celestiais*
➔ ` + "`!rpg restricao`" + ` — ver/reivindicar Selo Físico ou Selo Espiritual (permanente)

*NPCs e mentoria*
➔ ` + "`!rpg falar [npc] [mensagem]`" + ` — procura e conversa com um NPC (pode não encontrar; despedida encerra)
➔ ` + "`!rpg mentor [npc]`" + ` — pedir mentoria; ` + "`!rpg mentor aceitar/recusar`" + ` para convites

*Outros*
➔ ` + "`!rpg rank [poder|duelos|missoes|dedicacao|descobertas] [global]`" + `
➔ ` + "`!rpg inv`" + ` / ` + "`!rpg loja`" + ` / ` + "`!rpg diario`" + `

⚠️ NPCs respondem por IA (Groq) quando a chave GROQ_API_KEY está configurada; sem ela, usam falas de reserva.`;
}

function ajudaHabilidadesRpg() {
    return banner('⚡', '𝗛𝗔𝗕𝗜𝗟𝗜𝗗𝗔𝗗𝗘𝗦') +
`💧 *O que é?* O catálogo dos golpes que entram no \`!rpg desafiar\`, com o *nível* de cada um e o caminho para evoluir.
🌊 *Como usar:*
➔ \`!rpg habilidades\` — sua especialização: status, golpes liberados e o próximo nível
➔ \`!rpg habilidades [nome ou número]\` — prévia de outra especialização
➔ \`!rpg habilidades todas\` — distribuição completa (no Universo 1, lista os 22 caminhos)
📊 *Como ler:*
➔ ✅ liberada · 🔒 falta grau · ⛔ bloqueada por Restrição Celestial
➔ *Nv X/Y* = patamares desde o desbloqueio (os *graus* do Jujutsu). Cada um soma +10 de poder e +15% nos efeitos.
➔ O dano cresce com o atributo do golpe: ex. \`!rpg treinar forca\`.
⬆️ *Como evolui:* treine o atributo do golpe e suba de grau com \`!rpg avancar\` (domínio, exame, dedicação e materiais). Cada grau novo libera o próximo golpe e aumenta o nível dos que você já tem.
🤝 *Afinidade:* sua especialização vence uma linha (+20% de dano) e perde para outra (−15%) — o comando mostra as duas.`;
}

// Devolve o guia pedido ('rpg' | 'universo' | 'duelorpg' | 'escola' | 'jujutsu') ou null se não for do RPG.
function textoAjuda(chave) {
    switch (semAcentoSimples(chave)) {
        case 'rpg': case 'menurpg': return ajudaRpg();
        case 'universo': case 'universos': return ajudaUniverso();
        case 'duelorpg': case 'duelosrpg': return ajudaDuelo();
        case 'escola': case 'escolajujutsu': return ajudaEscola();
        case 'habilidadesrpg': case 'tecnicas': case 'golpes': case 'poderes': return ajudaHabilidadesRpg();
        case 'jujutsu': case 'jjk': case 'jujutsukaisen': case 'universo2': return ajudaJujutsu();
        case 'mentor': case 'mentoria': return `🎓 *MENTORIA (JJK)*

➔ \`!rpg mentor\` — ver mentor atual, convite pendente e cooldowns
➔ \`!rpg mentor [npc]\` — pedir mentoria (ex: \`!rpg mentor nanami\`)
➔ \`!rpg mentor aceitar\` / \`!rpg mentor recusar\`

Mentores dão bônus de treino nos atributos da especialidade. Recrutamento pode chegar por convite quando você estiver ativo no RPG.`;
        default: return null;
    }
}

module.exports = { executar, barra, cartaoUniverso, formatarFicha, nomeDoCaminho, tituloDoPatamar, resumoRpg, textoAjuda };
