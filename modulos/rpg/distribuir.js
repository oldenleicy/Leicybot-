// modulos/rpg/distribuir.js
// Entrega 7C — distribuição dos 20 pontos livres depois da revelação do clã.

const Universos = require('./universos');
const Jogador = require('./jogador');
const Narrador = require('./narrador');
const DadosClas = require('./dados/jjk_clas');
const CadastroJjk = require('./dados/jjk_cadastro');
const Personalidade = require('./personalidade');

const TOTAL_PONTOS = 20;
const MAXIMO_FINAL = 25;
const PRAZO_MS = 10 * 60 * 1000;
const sessoes = new Map();

function chave(from, sender) {
    return `${from}|${sender}`;
}

function somar(pontos) {
    return Object.values(pontos).reduce((total, valor) => total + valor, 0);
}

function nomesAtributos() {
    return Universos.listaAtributos(2);
}

function basesDoCla(clanId) {
    return DadosClas.atributosIniciais(clanId, nomesAtributos().map(a => a.chave));
}

function tetoFinal(sessao, atributo) {
    return Math.min(MAXIMO_FINAL, DadosClas.tetoEspecial(sessao.cla.id, atributo) || MAXIMO_FINAL);
}

function mostrar(sessao) {
    const defs = nomesAtributos();
    const total = somar(sessao.pontos);
    const linhas = defs.map(def => {
        const base = sessao.bases[def.chave];
        const extra = sessao.pontos[def.chave] || 0;
        return `${def.emoji} ${def.nome}: ${base} + ${extra} = *${base + extra}*/${tetoFinal(sessao, def.chave)}`;
    });
    return `🎭 *DISTRIBUIÇÃO DOS PONTOS — ${sessao.cla.nome.toUpperCase()}*\n` +
        `Pontos usados: *${total}/${TOTAL_PONTOS}* · restantes: *${TOTAL_PONTOS - total}*\n\n` +
        `${linhas.join('\n')}\n\n` +
        `Use *!rpg distribuir [atributo] [pontos]* para definir o total livre daquele atributo (uma nova escolha substitui a anterior).\n` +
        `Use *!rpg distribuir zerar* para recomeçar ou *!rpg distribuir confirmar* quando os 20 pontos estiverem alocados. Cada atributo termina no máximo em ${MAXIMO_FINAL}.\n` +
        `Se não confirmar em 10 minutos, o sistema completa os pontos que faltarem segundo o perfil do clã e conclui o cadastro.`;
}

function limpar(sessao) {
    if (!sessao || sessao.encerrada) return;
    sessao.encerrada = true;
    if (sessao.timer) clearTimeout(sessao.timer);
    sessoes.delete(sessao.chave);
    if (typeof sessao.aoConcluir === 'function') sessao.aoConcluir();
}

function iniciar(ctx, dados, tracos, sessaoCadastro, { validarNome = null, aoConcluir = null } = {}) {
    const cla = DadosClas.obterCla(dados && dados.cla);
    if (!cla) throw new Error('Não foi possível iniciar a distribuição: clã inválido.');
    const k = chave(ctx.from, ctx.sender);
    const anterior = sessoes.get(k);
    if (anterior) limpar(anterior);

    const bases = basesDoCla(cla.id);
    const pontos = Object.fromEntries(nomesAtributos().map(a => [a.chave, 0]));
    const sessao = {
        chave: k,
        ctx,
        dados: { nome: dados.nome, idade: dados.idade, sexo: dados.sexo, cla: cla.id },
        cla,
        tracos: { ...(tracos || {}) },
        bases,
        pontos,
        inicio: Date.now(),
        validarNome,
        timer: null,
        encerrada: false,
        sessaoCadastro,
        aoConcluir
    };
    sessoes.set(k, sessao);
    if (sessaoCadastro) {
        sessaoCadastro.etapa = 'distribuir';
        sessaoCadastro.expira = Date.now() + PRAZO_MS + 60000;
    }
    sessao.timer = setTimeout(() => {
        concluir(sessao.ctx, sessao, true).catch(e => console.error('[RPG] Falha ao concluir distribuição automática:', e));
    }, PRAZO_MS);
    if (sessao.timer && typeof sessao.timer.unref === 'function') sessao.timer.unref();
    return mostrar(sessao);
}

function alocacaoAutomatica(sessao) {
    const pesos = {};
    Object.entries(sessao.cla.perfil || {}).forEach(([traco, peso]) => {
        (CadastroJjk.ATRIBUTOS_POR_TRACO[traco] || []).forEach(chaveAtributo => {
            pesos[chaveAtributo] = (pesos[chaveAtributo] || 0) + peso;
        });
    });
    const defs = nomesAtributos();
    for (let i = somar(sessao.pontos); i < TOTAL_PONTOS; i++) {
        let escolhido = null;
        let melhor = -1;
        defs.forEach((def, ordem) => {
            const atual = sessao.pontos[def.chave] || 0;
            if (sessao.bases[def.chave] + atual >= tetoFinal(sessao, def.chave)) return;
            const peso = pesos[def.chave] || 0;
            const prioridade = peso / (atual + 1);
            if (prioridade > melhor) {
                melhor = prioridade;
                escolhido = { chave: def.chave, ordem };
            }
        });
        if (!escolhido) break;
        sessao.pontos[escolhido.chave]++;
    }
    return somar(sessao.pontos);
}

async function concluir(ctx, sessao, automatica = false) {
    if (!sessao || sessao.encerrada || sessoes.get(sessao.chave) !== sessao) return false;
    if (!Universos.universoLigado(sessao.ctx.db, sessao.ctx.from, 2)) {
        limpar(sessao);
        if (ctx && typeof ctx.responder === 'function') {
            await ctx.responder('🔌 O universo foi desligado neste grupo; a distribuição foi cancelada sem gravar o personagem.');
        }
        return false;
    }
    const faltavamPontos = somar(sessao.pontos) < TOTAL_PONTOS;
    if (automatica && faltavamPontos) alocacaoAutomatica(sessao);
    if (somar(sessao.pontos) !== TOTAL_PONTOS) {
        if (ctx && typeof ctx.responder === 'function') {
            await ctx.responder(`⚠️ A distribuição precisa somar exatamente ${TOTAL_PONTOS} pontos; há ${somar(sessao.pontos)} alocados.`);
        }
        return false;
    }

    const nomeValido = sessao.validarNome
        ? sessao.validarNome(sessao.dados.nome, sessao.ctx.db, 2)
        : { valor: sessao.dados.nome };
    if (nomeValido.erro) {
        limpar(sessao);
        await ctx.responder(`${nomeValido.erro}\nO cadastro não foi gravado. Recomece com *!rpg cadastrar 2*.`);
        return false;
    }

    const dadosPersonagem = { ...sessao.dados, nome: nomeValido.valor || sessao.dados.nome };
    const personagem = Jogador.registrarPersonagem(sessao.ctx.u, 2, dadosPersonagem);
    if (!personagem) {
        limpar(sessao);
        await ctx.responder('🎭 Já existe um personagem seu neste universo; o cadastro pendente foi descartado sem gravar alterações.');
        return false;
    }
    Object.keys(sessao.pontos).forEach(chaveAtributo => {
        personagem.atributos[chaveAtributo] += sessao.pontos[chaveAtributo] || 0;
    });
    personagem.pontos_livres = 0;
    // Pilares de personalidade (7J)
    if (!Array.isArray(personagem.pilares) || personagem.pilares.length === 0) {
        personagem.pilares = Personalidade.rolarPilares(2);
    }
    sessao.ctx.salvarDB(sessao.ctx.db);
    limpar(sessao);

    const totalTexto = nomesAtributos()
        .filter(def => sessao.pontos[def.chave] > 0)
        .map(def => `${def.nome} +${sessao.pontos[def.chave]}`)
        .join(' · ');
    const linhasPilares = Personalidade.linhasPilares(personagem.pilares);
    const blocoPilares = linhasPilares.length ? `\n🎭 *Pilares de personalidade:*\n${linhasPilares.map(l => '• ' + l).join('\n')}\n` : '';
    const fechamento = `🎉 *${personagem.nome}* está pronto(a) em 🌀 *Jujutsu Kaisen*!\n` +
        `🧬 Clã: *${sessao.cla.nome}* · Técnica herdada: ${sessao.cla.tecnica_herdada}\n` +
        blocoPilares +
        `${automatica ? (faltavamPontos ? '⏱️ Os pontos que faltavam foram completados automaticamente pelo perfil do clã.' : '⏱️ A distribuição foi gravada automaticamente ao fim do prazo.') : '✅ Os 20 pontos livres foram confirmados.'}\n` +
        `📈 ${totalTexto}\n\n` +
        `Veja a ficha com *!rpg perfil* · confira os clãs com *!rpg cla*.`;
    const contextoNarracao = {
        ...sessao.ctx,
        ...ctx,
        u: sessao.ctx.u,
        db: sessao.ctx.db,
        responder: ctx.responder
    };
    await Narrador.apresentarAberturaJjk(contextoNarracao, personagem, sessao.cla, fechamento);
    return true;
}

async function executar(ctx, sub, args = []) {
    const sessao = sessoes.get(chave(ctx.from, ctx.sender));
    if (!sessao) return ctx.responder('ℹ️ Não há distribuição de pontos pendente. Para começar, use *!rpg cadastrar* no Universo 2.');

    if (sessao.encerrada) return ctx.responder('ℹ️ A distribuição já foi concluída. Veja sua ficha com *!rpg perfil*.');
    if (!Universos.universoLigado(sessao.ctx.db, sessao.ctx.from, 2)) {
        limpar(sessao);
        return ctx.responder('🔌 O universo foi desligado neste grupo; a distribuição foi cancelada sem gravar o personagem.');
    }
    if (Date.now() >= sessao.inicio + PRAZO_MS) {
        await concluir(ctx, sessao, true);
        return;
    }

    const acao = String((args || [])[0] || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (!acao) return ctx.responder(mostrar(sessao));
    if (acao === 'confirmar') {
        const total = somar(sessao.pontos);
        if (total !== TOTAL_PONTOS) return ctx.responder(`⚠️ Você distribuiu ${total}/${TOTAL_PONTOS}. Ainda faltam ${TOTAL_PONTOS - total} pontos. Veja a ficha com *!rpg distribuir*.`);
        return concluir(ctx, sessao, false);
    }
    if (['zerar', 'limpar', 'resetar'].includes(acao)) {
        Object.keys(sessao.pontos).forEach(k => { sessao.pontos[k] = 0; });
        return ctx.responder(mostrar(sessao));
    }

    const todosArgs = (args || []).map(String);
    const quantidadeTexto = todosArgs[todosArgs.length - 1];
    if (!/^\d+$/.test(quantidadeTexto || '') || todosArgs.length < 2) {
        return ctx.responder('❓ Uso: *!rpg distribuir [atributo] [pontos]* · ex.: *!rpg distribuir velocidade 4*. A quantidade substitui a escolha anterior desse atributo.');
    }
    const quantidade = Number(quantidadeTexto);
    const nomeAtributo = todosArgs.slice(0, -1).join(' ');
    const chaveAtributo = Universos.acharAtributo(2, nomeAtributo);
    if (!chaveAtributo) return ctx.responder(`❓ Não reconheci o atributo *${nomeAtributo}*. Use um nome da ficha ou *!rpg distribuir* para ver todos.`);
    const maximoLivre = Math.min(TOTAL_PONTOS, tetoFinal(sessao, chaveAtributo) - sessao.bases[chaveAtributo]);
    if (quantidade > maximoLivre) {
        return ctx.responder(`⚠️ *${Universos.listaAtributos(2).find(a => a.chave === chaveAtributo).nome}* pode receber no máximo ${maximoLivre} pontos livres para não passar de ${MAXIMO_FINAL}.`);
    }
    const totalSemEste = somar(sessao.pontos) - (sessao.pontos[chaveAtributo] || 0);
    if (totalSemEste + quantidade > TOTAL_PONTOS) {
        return ctx.responder(`⚠️ Isso passaria de ${TOTAL_PONTOS} pontos. Há ${TOTAL_PONTOS - totalSemEste} ponto(s) disponível(is) para esse atributo.`);
    }
    sessao.pontos[chaveAtributo] = quantidade;
    return ctx.responder(mostrar(sessao));
}

function cancelar(from, sender) {
    const sessao = sessoes.get(chave(from, sender));
    if (!sessao) return false;
    limpar(sessao);
    return true;
}

function temSessao(from, sender) {
    return sessoes.has(chave(from, sender));
}

module.exports = {
    executar,
    iniciar,
    cancelar,
    temSessao,
    alocacaoAutomatica,
    mostrar,
    TOTAL_PONTOS,
    MAXIMO_FINAL,
    PRAZO_MS
};
