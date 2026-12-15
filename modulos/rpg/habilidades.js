// modulos/rpg/habilidades.js
// !rpg habilidades [especialização|todas]
//
// Mostra o catálogo de golpes de duelo do universo (dados/<universo>_duelo.js),
// com o nível de cada habilidade, o grau em que ela desbloqueia e um exemplo
// concreto de como evoluir. Não altera o personagem: é só leitura.
//
// "Nível" aqui é derivado: 1 no grau de desbloqueio, +1 a cada grau acima.
// O motor (combate.js) já escala dano com o patamar e os efeitos com
// efeito_por_patamar — então o nível é uma forma legível de mostrar isso.

const Universos = require('./universos');
const Jogador = require('./jogador');
const Restricoes = require('./dados/jjk_restricoes');
const Estilo = require('../../estilo');

const ROTULO_TIPO = { fisico: 'físico', agil: 'ágil', espiritual: 'espiritual', util: 'util' };
const ROTULO_CATEGORIA = { fisico: 'habilidades físicas', arma: 'habilidades de arma', energia: 'habilidades de energia' };

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function acharCaminho(texto, caminhos) {
    const t = semAcento(texto)
        .replace(/^caminho\s+(do|da|de)\s+/, '')
        .replace(/^(o|a)\s+/, '')
        .trim();
    if (!t) return null;
    if (/^\d+$/.test(t)) return caminhos[Number(t) - 1] || null;
    return caminhos.find(c => {
        const nome = semAcento(c.nome);
        return semAcento(c.id) === t || nome === t || nome.replace(/^caminho\s+(do|da|de)\s+/, '') === t;
    }) || null;
}

// Nível da habilidade: 1 no grau de desbloqueio, +1 por grau acima.
function nivelDaHabilidade(h, patamar, maxPatamar) {
    const min = Number(h.min_patamar) || 0;
    const maxNivel = Math.max(1, maxPatamar - min + 1);
    const atual = Number(patamar) || 0;
    if (atual < min) return { liberada: false, nivel: 0, maxNivel, min };
    return { liberada: true, nivel: Math.min(maxNivel, atual - min + 1), maxNivel, min };
}

function textoEfeitos(h) {
    const e = h.efeitos || {};
    const partes = [];
    if (e.escudo) partes.push(`🛡️ escudo ${e.escudo}`);
    if (e.cura) partes.push(`💚 cura ${e.cura}`);
    if (e.marcar) partes.push(`🎯 marca ${e.marcar}`);
    if (e.enfraquecer) partes.push(`📉 enfraquece ${e.enfraquecer}`);
    if (e.drenar) partes.push(`🌀 drena ${e.drenar}`);
    if (e.energia) partes.push(`⚡ +${e.energia}`);
    if (e.foco) partes.push('🧘 foco');
    return partes.join(' · ');
}

function chaveDeTreino(universoId, chave) {
    const dados = Jogador.dadosAtributos(universoId);
    if (dados && dados.principal_para_bruto && dados.principal_para_bruto[chave]) {
        return dados.principal_para_bruto[chave];
    }
    return chave;
}

function comandoTreino(universoId, chave) {
    const def = Jogador.defAtributo(universoId, chave);
    const nome = def ? String(def.nome).toLowerCase() : String(chave).replace(/_/g, ' ');
    return `*!rpg treinar ${nome}*`;
}

function rotuloAtributo(universoId, chave) {
    return Jogador.rotuloAtributo(universoId, chave);
}

// Como evoluir ESTA habilidade (2ª linha de cada uma).
function dicaEvolucao(h, estado, uni, caminho, maxPatamar, restricao) {
    if (restricao && Restricoes.habilidadeBloqueada(restricao, h)) {
        return `➔ ⛔ *${restricao.nome}* remove ${ROTULO_CATEGORIA[h.categoria] || h.categoria}.`;
    }
    if (!estado.liberada) {
        const faltam = estado.min - (Number(uni.patamarAtual) || 0);
        const alvo = Universos.rotuloPatamar(uni.id, { patamar: estado.min, caminho: caminho.id });
        const como = Number(uni.id) === 2
            ? 'domine a técnica (*!rpg treinar atuacao*) e use *!rpg avancar*'
            : 'complete a digestão (*!rpg treinar atuacao*), a dedicação e os ingredientes, depois *!rpg avancar*';
        const faltaTxt = faltam === 1 ? 'Falta 1 grau' : `Faltam ${faltam} graus`;
        return `➔ 🔒 ${faltaTxt} para ${alvo} — ${como}.`;
    }

    const efeito = textoEfeitos(h);
    const partes = [];
    if (h.mult && h.atributo) {
        const bruto = chaveDeTreino(uni.id, h.atributo);
        const alvo = rotuloAtributo(uni.id, h.atributo);
        const detalhe = bruto !== h.atributo ? ` (${rotuloAtributo(uni.id, bruto)})` : '';
        const extra = efeito ? ` · ${efeito}` : '';
        partes.push(`➔ Dano ×${h.mult} com ${alvo}${detalhe}${extra} · treine ${comandoTreino(uni.id, bruto)}`);
    } else {
        partes.push(`➔ ${efeito || 'Efeito de apoio'} · +15% por grau (suba com *!rpg avancar*)`);
    }
    if (estado.nivel < estado.maxNivel) {
        const proximo = Universos.rotuloPatamar(uni.id, { patamar: estado.min + estado.nivel, caminho: caminho.id });
        partes.push(`   próximo nível: ${proximo}`);
    } else {
        partes.push('   nível máximo desta etapa');
    }
    return partes.join('\n');
}

function linhaHabilidade(h, uni, caminho, patamar, maxPatamar, restricao, detalhe) {
    const estado = nivelDaHabilidade(h, patamar, maxPatamar);
    const bloqueada = restricao && Restricoes.habilidadeBloqueada(restricao, h);
    const icone = bloqueada ? '⛔' : (estado.liberada ? '✅' : '🔒');
    const tipo = ROTULO_TIPO[h.tipo] || h.tipo || '—';
    const nivelTxt = estado.liberada ? `Nv ${estado.nivel}/${estado.maxNivel}` : `Nv 0/${estado.maxNivel}`;
    const custo = h.custo ? ` · ⚡${h.custo}` : '';

    const linhas = [
        `${icone} ${h.emoji || '•'} *${h.nome}* · ${nivelTxt} · ${tipo}${custo}`
    ];
    if (detalhe && h.desc) linhas.push(`➔ _${h.desc}_`);
    dicaEvolucao(h, estado, { ...uni, patamarAtual: patamar }, caminho, maxPatamar, restricao)
        .split('\n')
        .forEach(l => linhas.push(l));
    return linhas;
}

function secaoCaminho(caminho, habilidades, uni, patamar, maxPatamar, restricao, detalhe) {
    const itens = [];
    habilidades.forEach(h => {
        linhaHabilidade(h, uni, caminho, patamar, maxPatamar, restricao, detalhe)
            .forEach(l => itens.push(l));
    });
    return { emoji: caminho.emoji || '🧬', nome: caminho.nome, itens };
}

function textoStatus(uni, personagem, caminho, habilidades, restricao, dadosDuelo, maxPatamar, previa) {
    const patamar = (personagem && personagem.patamar) || 0;
    const itens = [];
    if (personagem) {
        itens.push(`📈 *${Universos.rotuloPatamar(uni.id, personagem)}* · domínio ${personagem.maestria || 0}% · dedicação ${(personagem.dedicacao && personagem.dedicacao.pontos) || 0} pts`);
    }
    if (caminho) {
        const liberadas = habilidades.filter(h => (Number(h.min_patamar) || 0) <= patamar && !(restricao && Restricoes.habilidadeBloqueada(restricao, h))).length;
        itens.push(`${previa ? '🔎 *Prévia:*' : '🧬 *Especialização:*'} ${caminho.nome} · ${liberadas}/${habilidades.length} golpes liberados`);
    }
    if (restricao) itens.push(`⛓️ *Restrição:* ${restricao.curto || restricao.nome}`);
    if (personagem && personagem.voto) {
        const voto = dadosDuelo.votos && dadosDuelo.votos[personagem.voto];
        itens.push(`🤝 *Voto Vinculante:* ${voto ? voto.nome : personagem.voto}`);
    }
    return { emoji: '🎯', nome: 'STATUS', itens };
}

function secoesAfinidade(caminho, caminhos, dadosDuelo) {
    const nome = (id) => {
        const c = caminhos.find(x => x.id === id);
        return c ? `${c.emoji || '🧬'} ${c.nome}` : id;
    };
    const vence = (dadosDuelo.vantagens && dadosDuelo.vantagens[caminho.id] || []).map(nome);
    const perde = Object.entries(dadosDuelo.vantagens || {})
        .filter(([, lista]) => lista.includes(caminho.id))
        .map(([id]) => nome(id));
    const itens = [];
    if (vence.length) itens.push(`✅ *Vence:* ${vence.join(' · ')} (+20% de dano)`);
    if (perde.length) itens.push(`⚠️ *Perde para:* ${perde.join(' · ')} (−15% de dano)`);
    return itens.length ? { emoji: '🤝', nome: 'AFINIDADE', itens } : null;
}

function secoesEvolucao(uni, caminho) {
    const nomePat = Number(uni.id) === 1 ? 'patamar' : uni.nome_patamar.toLowerCase();
    const pluralPat = Number(uni.id) === 1 ? 'patamares' : (nomePat.endsWith('s') ? nomePat : `${nomePat}s`);
    const foco = caminho && caminho.atributo_principal ? caminho.atributo_principal : 'forca';
    const exemplo = comandoTreino(uni.id, chaveDeTreino(uni.id, foco));
    const itens = [
        `➔ *Nível* = ${pluralPat} desde o desbloqueio. Cada ${nomePat} soma +10 de poder e +15% nos efeitos.`,
        `➔ *Dano* cresce treinando o atributo do golpe: ex. ${exemplo}.`
    ];
    if (Number(uni.id) === 2) {
        itens.push('➔ *Subir de grau:* domínio 100% (*!rpg treinar atuacao*) → *!rpg avancar exame* → materiais → *!rpg avancar*.');
    } else {
        itens.push('➔ *Subir de sequência:* digestão 100% (*!rpg treinar atuacao*) + dedicação + ingredientes → *!rpg avancar*.');
    }
    itens.push('➔ *Afinidade:* acertar uma linha que você vence dá +20% de dano; sofrer a dela, −15%.');
    itens.push('➔ *Exemplo:* treine o atributo do golpe → *!rpg avancar* → o golpe sobe de nível e o próximo desbloqueia.');
    return { emoji: '📚', nome: 'COMO EVOLUIR', itens };
}

function listaCaminhos(caminhos, habilidades, uni, restricao) {
    return caminhos.map((c, i) => {
        const lista = habilidades[c.id] || [];
        const foco = rotuloAtributo(uni.id, c.atributo_principal);
        const bloqueio = restricao && lista.length && lista.every(h => Restricoes.habilidadeBloqueada(restricao, h)) ? ' ⛔' : '';
        return `${i + 1}. ${c.emoji || '🧬'} *${c.nome}* — ${lista.length} golpes · foco ${foco}${bloqueio}`;
    });
}

async function executar(ctx, sub, args) {
    const { universoId, universo, personagem, responder } = ctx;
    if (Number(universoId) !== 1 && Number(universoId) !== 2) {
        return responder(`⚡ O catálogo de habilidades de duelo ainda não existe em ${universo.emoji} *${universo.nome}*.`);
    }

    const lore = Universos.carregarDados(universoId, 'lore');
    const dadosDuelo = Universos.carregarDados(universoId, 'duelo');
    const dadosGraus = Universos.carregarDados(universoId, 'pocoes');
    if (!lore || !Array.isArray(lore.caminhos) || !dadosDuelo || !dadosDuelo.habilidades) {
        return responder('🚧 As habilidades de duelo deste universo ainda estão sendo preparadas.');
    }

    const caminhos = lore.caminhos;
    const habilidades = dadosDuelo.habilidades;
    const maxPatamar = Number(dadosGraus && dadosGraus.max_patamar) || (Number(universoId) === 2 ? 4 : 9);
    const restricao = personagem && Number(universoId) === 2 ? Restricoes.ativa(personagem) : null;
    const patamar = (personagem && personagem.patamar) || 0;

    const pedido = (args || []).join(' ').trim();
    const pedidoNorm = semAcento(pedido);
    const querTodas = ['todas', 'todos', 'tudo', 'catalogo'].includes(pedidoNorm);
    const caminhoPedido = pedido && !querTodas ? acharCaminho(pedido, caminhos) : null;
    const caminhoAtual = personagem && personagem.caminho
        ? caminhos.find(c => c.id === personagem.caminho) || null
        : null;

    if (pedido && !querTodas && !caminhoPedido) {
        return responder(`❓ Não encontrei a especialização *${pedido}*. Veja a lista em *!rpg habilidades* ou use o número dela.`);
    }

    const secoes = [];

    // ── Uma linha específica (a sua, ou uma pedida para consulta) ──
    if (caminhoPedido || (caminhoAtual && !querTodas)) {
        const caminho = caminhoPedido || caminhoAtual;
        const lista = habilidades[caminho.id] || [];
        const ehPrevia = !caminhoAtual || caminho.id !== caminhoAtual.id;

        secoes.push(textoStatus(universo, personagem, caminho, lista, restricao, dadosDuelo, maxPatamar, ehPrevia));
        secoes.push(secaoCaminho(caminho, lista, universo, patamar, maxPatamar, restricao, true));
        const afinidade = secoesAfinidade(caminho, caminhos, dadosDuelo);
        if (afinidade) secoes.push(afinidade);
        secoes.push(secoesEvolucao(universo, caminho));

        const rodapeTexto = ehPrevia
            ? `prévia de outra especialização — níveis pelo seu ${universo.nome_patamar.toLowerCase()} atual (${Universos.rotuloPatamar(universoId, { patamar, caminho: caminho.id })})`
            : `*!rpg habilidades todas* para comparar as outras especializações`;

        return responder(Estilo.menu({
            emoji: '⚡',
            titulo: 'Habilidades',
            subtitulo: caminho.nome,
            secoes,
            rodapeTexto
        }));
    }

    // ── Catálogo: todas as linhas do universo ──
    if (Number(universoId) === 2 || querTodas) {
        if (Number(universoId) === 1 && querTodas) {
            // U1 tem 22 caminhos: lista compacta em vez de despejar 150 golpes.
            secoes.push({ emoji: '🧬', nome: 'LINHAS', itens: listaCaminhos(caminhos, habilidades, universo, restricao) });
            return responder(Estilo.menu({
                emoji: '⚡',
                titulo: 'Habilidades',
                subtitulo: 'caminhos e golpes de duelo',
                secoes,
                rodapeTexto: 'veja uma linha: *!rpg habilidades [nome ou número]*'
            }));
        }

        caminhos.forEach(caminho => {
            const lista = habilidades[caminho.id] || [];
            if (lista.length) secoes.push(secaoCaminho(caminho, lista, universo, patamar, maxPatamar, restricao, false));
        });
        secoes.push(secoesEvolucao(universo, caminhoAtual));

        const dica = caminhoAtual
            ? `*!rpg habilidades* para focar em ${caminhoAtual.nome}`
            : 'escolha sua especialização com *!rpg caminho* e volte para ver os níveis';
        return responder(Estilo.menu({
            emoji: '⚡',
            titulo: 'Habilidades',
            subtitulo: 'distribuição completa por especialização',
            secoes,
            rodapeTexto: dica
        }));
    }

    // ── U1 sem caminho escolhido: lista compacta ──
    secoes.push({ emoji: '🧬', nome: 'LINHAS', itens: listaCaminhos(caminhos, habilidades, universo, restricao) });
    return responder(Estilo.menu({
        emoji: '⚡',
        titulo: 'Habilidades',
        subtitulo: 'caminhos e golpes de duelo',
        secoes,
        rodapeTexto: 'veja uma linha: *!rpg habilidades [nome ou número]*'
    }));
}

module.exports = { executar };
