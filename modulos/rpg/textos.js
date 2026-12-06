// modulos/rpg/textos.js
// Formatação de textos do RPG: ficha do personagem, cartão de universo e barras.
// Também é o módulo do subcomando !rpg perfil (contrato: executar(ctx, sub, args)).

const { obterAlvo } = require('../jidUtils');
const Universos = require('./universos');
const Jogador = require('./jogador');
const Progressao = require('./progressao');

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

module.exports = { executar, barra, cartaoUniverso, formatarFicha, nomeDoCaminho, tituloDoPatamar };
