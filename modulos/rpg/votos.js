// modulos/rpg/votos.js
// !rpg voto                 → consulta estado e opções
// !rpg voto [número|id]     → escolhe uma promessa e mostra os termos
// !rpg voto aceitar         → assume o voto definitivamente
// !rpg voto cancelar        → cancela uma escolha ainda pendente

const Universos = require('./universos');
const Restricoes = require('./dados/jjk_restricoes');

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function acharVoto(texto, lista) {
    const t = semAcento(texto);
    if (!t) return null;
    if (/^\d+$/.test(t)) return lista[parseInt(t, 10) - 1] || null;
    return lista.find(v => v.id === t)
        || lista.find(v => semAcento(v.nome) === t)
        || lista.find(v => semAcento(v.nome).includes(t))
        || null;
}

function textoVoto(voto) {
    return `🧷 *${voto.nome}*\n✅ Benefício: ${voto.beneficio}\n⚠️ Restrição: ${voto.restricao}`;
}

async function executar(ctx, sub, args) {
    const { personagem: p, universoId, db, salvarDB, responder } = ctx;
    if (Number(universoId) !== 2) return responder('🧷 Os Votos Vinculantes estão disponíveis no universo Jujutsu Kaisen.');

    const dados = Universos.carregarDados(universoId, 'duelo');
    const lista = dados && dados.votos ? Object.values(dados.votos) : [];
    if (!lista.length) return responder('🚧 Os Votos Vinculantes ainda não estão configurados.');

    const restricao = Restricoes.ativa(p);

    if (p.voto) {
        const ativo = dados.votos[p.voto];
        if (!ativo) return responder('⚠️ Seu voto ativo não está nos dados atuais. A ficha foi preservada; peça revisão antes de escolher outro.');
        const suspenso = Restricoes.votoBloqueado(restricao, ativo);
        return responder(`🧷 *Voto Vinculante ativo*\n${textoVoto(ativo)}\n\nO compromisso é permanente e seus efeitos valem nos duelos JJK.${suspenso ? `\n\n🚫 *Suspenso pela ${restricao.nome}:* este voto depende de energia e não vale enquanto a restrição estiver ativa.` : ''}`);
    }

    const acao = semAcento((args || [])[0]);
    if (acao === 'cancelar' || acao === 'cancel') {
        if (!p.voto_pendente) return responder('🧷 Você não tem um voto pendente para cancelar.');
        delete p.voto_pendente;
        salvarDB(db);
        return responder('🧷 A escolha pendente foi cancelada. Nenhum voto foi assumido.');
    }
    if (acao === 'aceitar' || acao === 'aceito') {
        const voto = p.voto_pendente && dados.votos[p.voto_pendente];
        if (!voto) return responder('🧷 Você ainda não escolheu um voto. Veja as opções com *!rpg voto* e selecione uma para ler seus termos.');
        if (Restricoes.votoBloqueado(restricao, voto)) {
            return responder(`🚫 O voto *${voto.nome}* depende de energia e está bloqueado pela *${restricao.nome}*.\n\nEscolha outro voto com *!rpg voto* ou cancele a escolha pendente com *!rpg voto cancelar*.`);
        }
        p.voto = voto.id;
        delete p.voto_pendente;
        salvarDB(db);
        return responder(`🧷 *VOTO ASSUMIDO — ${voto.nome}*\n\n${textoVoto(voto)}\n\nO compromisso agora é permanente. O benefício e a restrição serão aplicados nos seus duelos JJK.`);
    }

    const escolha = (args || []).join(' ');
    if (!escolha) {
        if (p.voto_pendente && dados.votos[p.voto_pendente]) {
            return responder(`${textoVoto(dados.votos[p.voto_pendente])}\n\nPara assumir este compromisso: *!rpg voto aceitar* · Para cancelar: *!rpg voto cancelar*`);
        }
        let texto = '🧷 *VOTOS VINCULANTES*\n\nEscolha um compromisso pessoal. Cada voto oferece um benefício e impõe uma restrição permanente, aplicados somente nos duelos JJK.\n';
        lista.forEach((v, i) => {
            const suspenso = Restricoes.votoBloqueado(restricao, v);
            texto += `\n*${i + 1}. ${v.nome}*${suspenso ? ' 🚫 _(bloqueado pela restrição)_' : ''}\n✅ ${v.beneficio}\n⚠️ ${v.restricao}\n`;
        });
        texto += '\nPara ler/selecionar: *!rpg voto [número ou id]*. A escolha só é assumida após *!rpg voto aceitar*.';
        return responder(texto);
    }

    if (p.voto_pendente) return responder(`🧷 Você já tem um voto pendente. Aceite com *!rpg voto aceitar* ou cancele com *!rpg voto cancelar* antes de escolher outro.`);
    const voto = acharVoto(escolha, lista);
    if (!voto) return responder('❓ Não encontrei esse voto. Consulte a lista com *!rpg voto*.');
    p.voto_pendente = voto.id;
    salvarDB(db);
    return responder(`${textoVoto(voto)}\n\nLeia os termos antes de decidir. Para assumir: *!rpg voto aceitar* · Para cancelar: *!rpg voto cancelar*`);
}

module.exports = { executar, acharVoto, textoVoto };
