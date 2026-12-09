// modulos/rpg/textos.js
// Formatação de textos do RPG: ficha do personagem, cartão de universo e barras.
// Também é o módulo do subcomando !rpg perfil (contrato: executar(ctx, sub, args)).

const { obterAlvo } = require('../jidUtils');
const Universos = require('./universos');
const Jogador = require('./jogador');
const Progressao = require('./progressao');
const Combate = require('./combate');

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

    let t = `🎭 *${personagem.nome.toUpperCase()}*\n${uni.emoji} ${uni.nome}\n\n`;
    t += `👤 ${personagem.idade !== null && personagem.idade !== undefined ? personagem.idade + ' anos' : 'Idade desconhecida'}${personagem.sexo ? ' · ' + personagem.sexo : ''}\n`;
    t += `🧬 *Caminho:* ${caminho || 'ainda não escolhido'}\n`;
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
    return Universos.ATRIBUTOS
        .map(a => `${a.emoji} ${a.nome} ${(personagem.atributos && personagem.atributos[a.chave]) || 0}`)
        .join('  ');
}

// !rpg perfil [@alvo | responder alguém] — ficha de quem pediu ou do alvo marcado.
async function executar(ctx, sub, args) {
    const { msg, db, sender, universoId, universo, responder } = ctx;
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

function banner(emoji, titulo) {
    return `╔═══════════════════════════════════════╗\n        ${emoji}  𝗚𝗨𝗜𝗔: ${titulo}  ${emoji}\n╚═══════════════════════════════════════╝\n`;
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
➔ Teto de ${P.teto_diario} pontos de dedicação por dia; dias seguidos dão bônus de +${Math.round(P.streak.bonus_dia * 100)}% por dia (até ${P.streak.max_dias} dias)
➔ \`!rpg avancar\` — tenta subir de patamar (\`!rpg avancar forcar\` sobe sem estar pronto, mas cobra instabilidade)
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

// Devolve o guia pedido ('rpg' | 'universo' | 'duelorpg') ou null se não for do RPG.
function textoAjuda(chave) {
    switch (semAcentoSimples(chave)) {
        case 'rpg': case 'menurpg': return ajudaRpg();
        case 'universo': case 'universos': return ajudaUniverso();
        case 'duelorpg': case 'duelosrpg': return ajudaDuelo();
        default: return null;
    }
}

module.exports = { executar, barra, cartaoUniverso, formatarFicha, nomeDoCaminho, tituloDoPatamar, resumoRpg, textoAjuda };
