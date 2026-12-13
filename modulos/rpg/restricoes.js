// modulos/rpg/restricoes.js
// !rpg restricao                         → lista as Restrições Celestiais e o estado atual
// !rpg restricao fisico                  → mostra requisitos e efeitos (passo 1)
// !rpg restricao fisico confirmar        → ativa em definitivo (passo 2)
// !rpg restricao espiritual [confirmar]  → o mesmo para o Selo Espiritual
//
// As regras completas ficam em dados/jjk_restricoes.js. Aqui só há a conversa,
// a checagem dos requisitos e a gravação no personagem.

const Universos = require('./universos');
const Restricoes = require('./dados/jjk_restricoes');

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function definicoes() {
    return Universos.listaAtributos(2);
}

function rotulo(chave) {
    const def = definicoes().find(a => a.chave === chave);
    return def ? `${def.emoji} ${def.curto || def.nome}` : chave;
}

function nomes(chaves) {
    return (chaves || []).map(rotulo).join(' · ');
}

const ROTULO_CATEGORIA_HABILIDADE = {
    fisico: 'habilidades físicas',
    arma: 'habilidades de arma',
    energia: 'habilidades de energia'
};

const ROTULO_CATEGORIA_VOTO = {
    fisico: 'Votos físicos',
    energia: 'Votos de energia'
};

function comandosConfirmar(restricao) {
    const curto = restricao.id.replace(/^selo_/, '');
    return `*!rpg restricao ${curto} confirmar*`;
}

// Lista do que a restrição tira (usada nos dois textos de regras).
function listaPerdas(restricao) {
    const perde = [];
    if (restricao.perde && restricao.perde.tecnica_heredada) perde.push('técnica herdada');
    (restricao.perde && restricao.perde.habilidades || []).forEach(cat => {
        perde.push(ROTULO_CATEGORIA_HABILIDADE[cat] || cat);
    });
    (restricao.perde && restricao.perde.votos || []).forEach(cat => {
        perde.push(ROTULO_CATEGORIA_VOTO[cat] || cat);
    });
    if ((restricao.perde && restricao.perde.acoes_base || []).includes('tecnica')) {
        perde.push('o ataque básico ✨ Técnica');
    }
    return perde;
}

function textoCorpo(restricao, perde) {
    let t = `🚫 *Zera e trava:* ${nomes(restricao.zera)}\n`;
    t += `⛓️ *Abre (novo teto ${Restricoes.TETO_ABERTO}):* ${nomes(restricao.abre)}\n`;
    t += `🛡️ *Blindados (continuam no teto do clã):* ${nomes(Restricoes.BLINDADOS)}\n`;
    t += `⚡ *Salto na ativação:* até o teto normal do clã +25% nos atributos abertos _(ex.: Dom 150→187 · Padrão 100→125 · Limitado 80→100)_.\n`;
    t += `💥 *Perde:* ${perde.length ? perde.join(' · ') : 'nada'}\n`;
    t += `✅ *Mantém:* ${restricao.mantem}\n`;
    t += '♾️ *Permanente:* depois de confirmada, não pode ser desfeita.\n';
    return t;
}

// Regras completas da restrição (sem os requisitos atuais).
function textoRegras(restricao) {
    let t = `⛓️ *${restricao.nome.toUpperCase()}*\n_${restricao.resumo}_\n\n`;
    t += textoCorpo(restricao, listaPerdas(restricao));
    return t;
}

function textoRequisitos(personagem, restricao) {
    const avaliados = Restricoes.avaliarRequisitos(personagem, restricao);
    let t = '📋 *Requisitos atuais*\n';
    avaliados.forEach(req => {
        const alvo = req.operador === '<' ? `abaixo de ${req.valor}` : `${req.valor}+`;
        t += `${req.ok ? '✅' : '❌'} ${rotulo(req.chave)}: *${req.atual}* (precisa ${alvo})\n`;
    });
    return t;
}

function textoAtiva(personagem, restricao) {
    let t = `⛓️ *${restricao.nome.toUpperCase()} — ATIVA*\n_${restricao.resumo}_\n\n`;
    t += textoCorpo(restricao, listaPerdas(restricao));
    if (Restricoes.tecnicaBloqueada(restricao)) t += '🚫 Sua técnica herdada está bloqueada.\n';
    return t;
}

function listaRestricoes(personagem) {
    const ativa = Restricoes.ativa(personagem);
    if (ativa) return textoAtiva(personagem, ativa);

    let t = '⛓️ *RESTRIÇÕES CELESTIAIS* — 🌀 Jujutsu Kaisen\n';
    t += '\nSão escolhas *permanentes*: trocam uma parte da ficha por outra. A ativação pede dois passos.\n';
    Object.values(Restricoes.restricoes).forEach((r, i) => {
        t += `\n*${i + 1}. ${r.nome}*\n_${r.resumo}_\n`;
        t += `📋 ${(r.requisitos || []).map(q => q.texto).join(' · ')}\n`;
        t += `➔ Zera: ${nomes(r.zera)} · abre até ${Restricoes.TETO_ABERTO}: ${nomes(r.abre)}\n`;
    });
    t += '\nPara ver todos os efeitos e conferir seus requisitos:\n';
    t += '➔ *!rpg restricao fisico* · *!rpg restricao espiritual*\n';
    t += '\n⚠️ A escolha é *definitiva*. Só é aplicada com *confirmar* no segundo passo.';
    return t;
}

function resumoAtivacao(personagem, restricao, resultado) {
    let t = `⛓️ *RESTRIÇÃO CELESTIAL ATIVADA — ${restricao.curto.toUpperCase()}*\n\n`;
    t += `_${restricao.resumo}_\n\n`;

    if (resultado.saltos.length) {
        t += '⚡ *Salto de ativação:*\n';
        resultado.saltos.forEach(s => {
            t += `   ${rotulo(s.chave)}: ${s.de} → *${s.para}*${s.para === s.de ? ' (já estava no limite)' : ''}\n`;
        });
        t += '\n';
    }
    if (resultado.zerados.length) {
        t += '🚫 *Zerados e travados:*\n';
        resultado.zerados.forEach(z => {
            t += `   ${rotulo(z.chave)}: ${z.de} → *0*\n`;
        });
        t += '\n';
    }
    t += `🛡️ *Blindados:* ${nomes(Restricoes.BLINDADOS)} (seguem no teto do clã).\n`;
    t += `⛓️ *Atributos abertos:* agora têm teto ${Restricoes.TETO_ABERTO}.\n`;
    if (Restricoes.tecnicaBloqueada(restricao)) t += '🚫 *Técnica herdada bloqueada.*\n';
    if ((restricao.perde && restricao.perde.habilidades || []).length) {
        const perde = restricao.perde.habilidades.map(c => ROTULO_CATEGORIA_HABILIDADE[c] || c);
        t += `💥 *Perde em duelo:* ${perde.join(' · ')}.\n`;
    }
    if ((restricao.perde && restricao.perde.votos || []).includes('energia')) {
        const dadosDuelo = Universos.carregarDados(2, 'duelo');
        const votoAtivo = personagem.voto && dadosDuelo && dadosDuelo.votos ? dadosDuelo.votos[personagem.voto] : null;
        if (Restricoes.votoBloqueado(restricao, votoAtivo)) t += '🧷 *Seu Voto Vinculante de energia fica suspenso.*\n';
        else t += '🧷 *Votos de energia ficam bloqueados.*\n';
    }
    t += '\n♾️ *Escolha permanente.* A ficha já foi atualizada.\n';
    t += 'Veja o resultado com *!rpg perfil* e *!rpg atributos*.';
    return t;
}

async function executar(ctx, sub, args) {
    const { personagem: p, universoId, db, salvarDB, responder } = ctx;
    if (Number(universoId) !== 2) {
        return responder('⛓️ As Restrições Celestiais existem apenas no universo Jujutsu Kaisen.');
    }
    if (!p) return responder('🎭 Você ainda não tem personagem em Jujutsu Kaisen. Use *!rpg cadastrar*.');

    const confirmou = (args || []).some(a => semAcento(a) === 'confirmar');
    const pedido = (args || []).map(semAcento).filter(a => a !== 'confirmar').join(' ').trim();
    const ativa = Restricoes.ativa(p);

    if (!pedido) {
        if (ativa) return responder(listaRestricoes(p));
        if (confirmou) {
            return responder('⛓️ Diga qual restrição você quer ativar: *!rpg restricao fisico confirmar* ou *!rpg restricao espiritual confirmar*.');
        }
        return responder(listaRestricoes(p));
    }

    const restricao = Restricoes.obter(pedido);
    if (!restricao) {
        return responder('❓ Não encontrei essa Restrição Celestial. Use *!rpg restricao* para ver as duas opções.');
    }

    if (ativa) {
        if (ativa.id === restricao.id) return responder(textoAtiva(p, ativa));
        return responder(`⛓️ Você já possui a *${ativa.nome}*, que é permanente.\n\nNão é possível trocar ou acumular restrições.`);
    }

    // Passo 1: mostrar regras e requisitos.
    if (!confirmou) {
        const avaliacao = Restricoes.podeAtivar(p, restricao);
        let t = textoRegras(restricao) + '\n' + textoRequisitos(p, restricao);
        if (!avaliacao.ok) {
            t += '\n❌ Você ainda não cumpre todos os requisitos. Treine e volte quando estiver pronto.';
        } else {
            t += `\n⚠️ *Confirmação final:* ${comandosConfirmar(restricao)}\nA escolha é *permanente* e não pode ser desfeita.`;
        }
        return responder(t);
    }

    // Passo 2: revalidar tudo e aplicar.
    const avaliacao = Restricoes.podeAtivar(p, restricao);
    if (!avaliacao.ok) {
        return responder(`${textoRequisitos(p, restricao)}\n❌ A restrição *não foi ativada*: falta cumprir os requisitos acima.`);
    }

    const resultado = Restricoes.aplicar(p, restricao);
    salvarDB(db);
    return responder(resumoAtivacao(p, restricao, resultado));
}

module.exports = { executar, textoRegras, textoRequisitos };
