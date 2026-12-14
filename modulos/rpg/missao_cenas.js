// modulos/rpg/missao_cenas.js
// Missões imersivas por cenas (Universo 1 LotM / Universo 2 JJK).
// O código decide estado/recompensa; a IA entra na Fase 3 para interpretar ação livre.

const Jogador = require('./jogador');

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function clip(texto, n = 500) {
    const t = String(texto || '').trim();
    return t.length > n ? t.slice(0, n) + '...' : t;
}

function nomeCaminho(p, dados) {
    const lore = dados && dados.lore;
    if (!lore || !Array.isArray(lore.caminhos)) return null;
    const c = lore.caminhos.find(x => x.id === p.caminho);
    return c ? c.nome : null;
}

function papelAtual(p, dados) {
    try {
        if (Number(p.universo) === 1 && p.caminho) {
            const Seq = require('./dados/lotm_sequencias');
            const lista = Seq[p.caminho];
            const info = Array.isArray(lista) ? lista[p.patamar || 0] : null;
            if (info && info.papel) return info.papel;
        }
    } catch (e) {}
    return (dados && dados.pocoes && dados.pocoes.papeis && p.caminho && dados.pocoes.papeis[p.caminho]) || null;
}

function chanceBase(p, opcao) {
    // determinística baseada em atributos/req; usada para sabor e para finais
    if (!opcao) return 50;
    if (opcao.tipo === 'papel') return p.caminho ? 75 : 30;
    if (opcao.req) {
        const atual = Jogador.valorAtributoParaRequisito(p, opcao.req.atributo);
        const min = opcao.req.min || 1;
        return Math.max(25, Math.min(95, Math.round((atual / min) * 60)));
    }
    return 70;
}

function melhorOpcaoPorAtributo(missao, p) {
    // retorna índice (0-based) da opção "mais segura" por atributo/papel
    let melhor = 0; let melhorScore = -1;
    (missao.opcoes || []).forEach((op, i) => {
        const s = chanceBase(p, op);
        if (s > melhorScore) { melhorScore = s; melhor = i; }
    });
    return melhor;
}

function gerarCenas(missao, p, dados, universoId = null) {
    const papel = papelAtual(p, dados);
    const caminho = nomeCaminho(p, dados);
    const categoria = semAcento(missao.categoria || 'trabalho');
    const jjk = Number(universoId || p.universo) === 2;
    const nomeLocal = jjk ? 'o local' : 'o ambiente';

    // Cena 1: chegada
    const cena1 = {
        id: 'chegada',
        texto: jjk
            ? `📍 *Cena 1 — Chegada*\n\n${missao.cena}\n\nVocê sente o resíduo de energia amaldiçoada no ar. O que você faz primeiro?`
            : `📍 *Cena 1 — Chegada*\n\n${missao.cena}\n\nVocê observa ${nomeLocal} por um instante. O que você faz?`,
        opcoes: jjk ? [
            { id: 'observar', texto: 'Ler o resíduo amaldiçoado e observar o terreno antes de agir', efeito: { cautela: 1, pista: 1 } },
            { id: 'avancar', texto: 'Entrar de frente e pressionar a maldição', efeito: { pressa: 1, risco: 1 } },
            { id: 'discreto', texto: 'Avançar em silêncio, mascarando sua presença', efeito: { cautela: 1, furtivo: 1 } }
        ] : [
            { id: 'observar', texto: 'Observar o entorno e procurar pistas antes de agir', efeito: { cautela: 1, pista: 1 } },
            { id: 'avancar', texto: 'Avançar direto para o objetivo', efeito: { pressa: 1 } },
            { id: 'discreto', texto: 'Se aproximar com discrição, evitando chamar atenção', efeito: { cautela: 1, furtivo: 1 } }
        ]
    };

    // Cena 2: complicação contextual
    let texto2 = '👁️ *Cena 2 — Complicação*\n\n';
    let opcoes2 = [];
    if (jjk && (categoria.includes('exorc') || missao.exorcismo || categoria.includes('combate'))) {
        texto2 += 'A maldição reage à sua presença. O ambiente distorce e surge uma abertura perigosa. Como você reage?';
        opcoes2 = [
            { id: 'preparar', texto: 'Canalizar energia amaldiçoada e atacar no momento certo', efeito: { preparo: 1, risco: 1 } },
            { id: 'isca', texto: 'Usar o terreno/barreira para criar uma abertura segura', efeito: { cautela: 1, pista: 1 } },
            { id: 'recuar', texto: 'Recuar, reposicionar e procurar o ponto fraco da maldição', efeito: { cautela: 1, atraso: 1 } }
        ];
    } else if (jjk && (categoria.includes('investig') || categoria.includes('social') || categoria.includes('inform'))) {
        texto2 += 'Você encontra um civil assustado/assistente no local. Ele viu algo sobre a maldição, mas está nervoso. O que você faz?';
        opcoes2 = [
            { id: 'conversar', texto: 'Acalmar e perguntar com cuidado o que ele viu', efeito: { social: 1, pista: 1 } },
            { id: 'blefar', texto: 'Mentir/pressionar para arrancar informação rápido', efeito: { blefe: 1, risco: 1 } },
            { id: 'observar2', texto: 'Observar o comportamento e os rastros sem se expor', efeito: { cautela: 1, pista: 1 } }
        ];
    } else if (categoria.includes('combate') || categoria.includes('cac') || categoria.includes('monstro')) {
        texto2 += 'Você percebe sinais de perigo real adiante. Algo se move — não parece amigável. Como você reage?';
        opcoes2 = [
            { id: 'preparar', texto: 'Preparar-se e atacar no momento certo', efeito: { preparo: 1, risco: 1 } },
            { id: 'isca', texto: 'Criar uma distração/armadilha antes de enfrentar', efeito: { cautela: 1, pista: 1 } },
            { id: 'recuar', texto: 'Recuar um pouco e procurar outra abertura', efeito: { cautela: 1, atraso: 1 } }
        ];
    } else if (categoria.includes('social') || categoria.includes('investig') || categoria.includes('inform')) {
        texto2 += 'Há pessoas por perto e uma informação importante pode escapar. Um NPC parece saber algo, mas está desconfiado. O que você faz?';
        opcoes2 = [
            { id: 'conversar', texto: 'Conversar e tentar extrair informação com cuidado', efeito: { social: 1, pista: 1 } },
            { id: 'blefar', texto: 'Blefar/enganar para conseguir o que quer', efeito: { blefe: 1, risco: 1 } },
            { id: 'observar2', texto: 'Ficar quieto e observar o comportamento deles', efeito: { cautela: 1, pista: 1 } }
        ];
    } else {
        texto2 += jjk
            ? 'A situação complica: o resíduo amaldiçoado muda e cria um obstáculo inesperado. O que você faz?'
            : 'A situação complica: há um obstáculo inesperado entre você e o objetivo. O que você faz?';
        opcoes2 = [
            { id: 'forcar', texto: jjk ? 'Forçar passagem com energia amaldiçoada' : 'Forçar passagem com esforço', efeito: { risco: 1, pressa: 1 } },
            { id: 'contornar', texto: 'Contornar o obstáculo com calma', efeito: { cautela: 1 } },
            { id: 'improvisar', texto: 'Improvisar usando o que tem ao redor', efeito: { pista: 1, preparo: 1 } }
        ];
    }
    const cena2 = { id: 'complicacao', texto: texto2, opcoes: opcoes2 };

    // Cena 3: resolução (mapeia para opções reais da missão)
    let texto3 = jjk
        ? '🎯 *Cena 3 — Decisão final*\n\nÉ hora de concluir a missão. Como você exorciza/resolve a situação?'
        : '🎯 *Cena 3 — Decisão final*\n\nChegou a hora de concluir a missão. Como você resolve isso?';
    if (papel) texto3 += `\n\n🎭 _Seu papel (${caminho || 'seu caminho'}): ${papel}_`;
    texto3 += '\n\n_Escolha sua abordagem final:_';
    const cena3 = {
        id: 'resolucao',
        texto: texto3,
        opcoes: (missao.opcoes || []).map((op, i) => ({
            id: `op_${i}`,
            texto: textoOpcaoMissao(op, p, dados),
            mapOpcao: i,
            bloqueio: bloqueioOpcao(op, p)
        }))
    };

    return [cena1, cena2, cena3];
}

function textoOpcaoMissao(opcao, p, dados) {
    if (opcao.tipo === 'papel') {
        const papel = dados.pocoes && dados.pocoes.papeis && p.caminho && dados.pocoes.papeis[p.caminho];
        return `Agir conforme o seu papel${papel ? ` (${papel})` : ''}`;
    }
    return opcao.texto || 'Agir';
}

function bloqueioOpcao(opcao, p) {
    if (opcao.tipo === 'papel') {
        return p.caminho ? null : 'exige um caminho';
    }
    if (opcao.req) {
        const atual = Jogador.valorAtributoParaRequisito(p, opcao.req.atributo);
        if (atual < opcao.req.min) return `exige ${opcao.req.atributo} ${opcao.req.min} (você: ${atual})`;
    }
    return null;
}

function iniciar(missao, p, dados) {
    return {
        id: missao.id,
        aceita_em: Date.now(),
        modo: 'cenas',
        cena: 0,
        passo: 0,
        flags: { cautela: 0, pressa: 0, furtivo: 0, risco: 0, pista: 0, preparo: 0, social: 0, blefe: 0, atraso: 0 },
        historico: [],
        acoesLivres: 0
    };
}

function obterCenas(missao, p, dados, universoId = null) {
    return gerarCenas(missao, p, dados, universoId || (p && p.universo));
}

function renderizarCena(missao, estado, p, dados, universoId = null) {
    const cenas = obterCenas(missao, p, dados, universoId);
    const cena = cenas[Math.max(0, Math.min(estado.cena || 0, cenas.length - 1))];
    let t = `📜 *${missao.titulo}* (missão imersiva)\n\n${cena.texto}\n`;
    cena.opcoes.forEach((op, i) => {
        const bloqueado = op.bloqueio;
        t += `\n*${i + 1}.* ${op.texto}${bloqueado ? `\n   🔒 ${bloqueado}` : ''}`;
    });
    t += `\n\n➔ Responda com *!rpg missao escolher [n]*`;
    t += `\n➔ Ação livre: *!acao [o que você faz]*`;
    t += `\n➔ Desistir: *!rpg missao abandonar*`;
    return t;
}

function aplicarFlag(estado, efeito) {
    if (!estado.flags || typeof estado.flags !== 'object') estado.flags = {};
    if (!efeito || typeof efeito !== 'object') return;
    for (const [k, v] of Object.entries(efeito)) {
        estado.flags[k] = (Number(estado.flags[k]) || 0) + (Number(v) || 0);
    }
}

function calcularModificadorFinal(estado, opcaoOriginal, p) {
    // Código decide o desfecho base; flags ajustam
    const flags = (estado && estado.flags) || {};
    let mod = 1.0;
    let desfecho = 'sucesso';

    const cautela = (flags.cautela || 0) + (flags.preparo || 0) + (flags.pista || 0);
    const risco = (flags.risco || 0) + (flags.pressa || 0);
    const atraso = (flags.atraso || 0);

    if (risco >= 2 && cautela === 0) { mod -= 0.20; desfecho = 'complicado'; }
    if (cautela >= 2) { mod += 0.10; desfecho = 'bom'; }
    if (atraso >= 2 && risco >= 1) { mod -= 0.10; desfecho = 'complicado'; }
    if (opcaoOriginal && opcaoOriginal.tipo === 'papel' && cautela >= 1) { mod += 0.05; desfecho = 'bom'; }
    if (flags.blefe >= 1 && cautela === 0) { mod -= 0.10; }

    // chance por requisito
    if (opcaoOriginal && opcaoOriginal.req) {
        const atual = Jogador.valorAtributoParaRequisito(p, opcaoOriginal.req.atributo);
        const min = opcaoOriginal.req.min || 1;
        if (atual < min + 2) { mod -= 0.05; }
        else if (atual >= min + 5) { mod += 0.05; desfecho = 'bom'; }
    }

    mod = Math.max(0.60, Math.min(1.20, Math.round(mod * 100) / 100));
    let nota = '';
    if (mod >= 1.10) nota = 'Sua abordagem foi excelente e o resultado veio acima do esperado.';
    else if (mod >= 1.0) nota = 'Você concluiu a missão com sucesso.';
    else if (mod >= 0.85) nota = 'Você conseguiu concluir, mas houve complicações no caminho.';
    else nota = 'Você completou o objetivo por pouco; as consequências reduziram o resultado.';

    return { mod, desfecho, nota };
}

function resumoDesfecho(estado) {
    const flags = (estado && estado.flags) || {};
    const partes = [];
    if ((flags.cautela||0) > 0) partes.push('agiu com cautela');
    if ((flags.pista||0) > 0) partes.push('buscou pistas');
    if ((flags.risco||0) > 0) partes.push('assumiu riscos');
    if ((flags.blefe||0) > 0) partes.push('tentou blefar');
    if ((flags.social||0) > 0) partes.push('usou diálogo');
    if ((flags.preparo||0) > 0) partes.push('se preparou');
    if ((flags.pressa||0) > 0) partes.push('agiu com pressa');
    if (!partes.length) partes.push('agiu de forma direta');
    return partes.join(', ');
}

module.exports = {
    iniciar,
    obterCenas,
    renderizarCena,
    aplicarFlag,
    calcularModificadorFinal,
    resumoDesfecho,
    textoOpcaoMissao,
    bloqueioOpcao
};
