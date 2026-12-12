// modulos/rpg/dados/jjk_cadastro.js
// Universo 2 — perguntas de perfil e seleção determinística do clã.

const { clas } = require('./jjk_clas');

const PONTUACAO_MINIMA_LENDARIO = 15;

const questoes = [
    {
        id: 'estilo',
        texto: 'Qual é o seu estilo de luta?',
        opcoes: [
            { texto: 'Corpo a corpo', pontos: { corpo: 2, instinto: 1 } },
            { texto: 'À distância, usando uma técnica', pontos: { energia: 2, estrategia: 1 } },
            { texto: 'Com armas', pontos: { armas: 3 } },
            { texto: 'Apoio com invocações e selos', pontos: { estrategia: 2, equipe: 1 } }
        ]
    },
    {
        id: 'sigilo',
        texto: 'Feiticeiros devem esconder as maldições dos civis, mesmo quando isso custa vidas. Concorda?',
        opcoes: [
            { texto: 'Concordo', pontos: { tradicao: 2, equipe: 1 } },
            { texto: 'Discordo', pontos: { rebeldia: 2, sacrificio: 1 } },
            { texto: 'Depende do caso', pontos: { estrategia: 2, equipe: 1 } }
        ]
    },
    {
        id: 'pena',
        texto: 'Quem mata civis deve ser executado, sem exceção. Qual é a sua posição?',
        opcoes: [
            { texto: 'Concordo, sem exceções', pontos: { tradicao: 2, instinto: 1 } },
            { texto: 'Discordo', pontos: { rebeldia: 2, equipe: 1 } },
            { texto: 'Só se não houver outra saída', pontos: { estrategia: 2, sacrificio: 1 } }
        ]
    },
    {
        id: 'tradicao',
        texto: 'Como o poder deve ser obtido?',
        opcoes: [
            { texto: 'Herdado e protegido', pontos: { tradicao: 3 } },
            { texto: 'Conquistado por quem o merece', pontos: { rebeldia: 2, corpo: 1 } }
        ]
    },
    {
        id: 'sacrificio',
        texto: 'Você abriria mão de algo seu para ficar muito mais forte?',
        opcoes: [
            { texto: 'Sim', pontos: { sacrificio: 3, instinto: 1 } },
            { texto: 'Só se valer muito a pena', pontos: { sacrificio: 2, estrategia: 1 } },
            { texto: 'Nunca', pontos: { corpo: 1, equipe: 1 } }
        ]
    },
    {
        id: 'equipe',
        texto: 'Como prefere agir?',
        opcoes: [
            { texto: 'Sozinho', pontos: { instinto: 2, corpo: 1 } },
            { texto: 'Em dupla', pontos: { equipe: 2, estrategia: 1 } },
            { texto: 'Num grupo grande', pontos: { equipe: 3 } }
        ]
    },
    {
        id: 'perigo',
        texto: 'Diante de uma maldição mais forte do que você, o que faria?',
        opcoes: [
            { texto: 'Enfrentaria mesmo assim', pontos: { instinto: 2, corpo: 1 } },
            { texto: 'Recuaria para planejar', pontos: { estrategia: 3 } },
            { texto: 'Protegeria os outros primeiro', pontos: { equipe: 2, sacrificio: 1 } }
        ]
    },
    {
        id: 'raiva',
        texto: 'O que a raiva significa para você?',
        opcoes: [
            { texto: 'É combustível', pontos: { rebeldia: 2, corpo: 1 } },
            { texto: 'É uma inimiga que preciso controlar', pontos: { estrategia: 2, instinto: 1 } },
            { texto: 'Só aparece quando preciso proteger alguém', pontos: { equipe: 2, sacrificio: 1 } }
        ]
    }
];

const ATRIBUTOS_POR_TRACO = Object.freeze({
    corpo: ['forca', 'vigor', 'controle_corporal', 'agilidade', 'velocidade'],
    energia: ['energia', 'controle_energia', 'encantamento'],
    armas: ['armas', 'agilidade'],
    estrategia: ['intelecto', 'percepcao', 'controle_energia'],
    tradicao: ['vontade', 'intelecto', 'controle_energia'],
    rebeldia: ['forca', 'velocidade', 'vontade'],
    sacrificio: ['vontade', 'vigor', 'energia'],
    equipe: ['percepcao', 'controle_energia', 'vigor'],
    instinto: ['sensacao', 'agilidade', 'percepcao']
});

function normalizarResposta(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function validarResposta(questao, texto) {
    const resposta = normalizarResposta(texto);
    const numero = Number(resposta);
    if (Number.isInteger(numero) && numero >= 1 && numero <= questao.opcoes.length) return numero - 1;
    const correspondencias = questao.opcoes
        .map((opcao, indice) => ({ indice, texto: normalizarResposta(opcao.texto) }))
        .filter(opcao => opcao.texto === resposta);
    return correspondencias.length === 1 ? correspondencias[0].indice : -1;
}

function pontuarRespostas(respostas) {
    const pontos = {};
    questoes.forEach((questao, i) => {
        const indice = respostas && respostas[i];
        const escolha = Number.isInteger(indice) ? questao.opcoes[indice] : null;
        if (!escolha) return;
        Object.entries(escolha.pontos).forEach(([traco, valor]) => {
            pontos[traco] = (pontos[traco] || 0) + valor;
        });
    });
    return pontos;
}

function pontuarClas(tracos, lista = clas) {
    return lista.map((cla, indice) => ({
        cla,
        indice,
        pontos: Object.entries(cla.perfil || {}).reduce((soma, [traco, peso]) => soma + (Number(tracos && tracos[traco]) || 0) * peso, 0)
    }));
}

function classificarCla(tracos, lista = clas) {
    const ranking = pontuarClas(tracos, lista)
        .filter(item => !item.cla.lendario || item.pontos >= PONTUACAO_MINIMA_LENDARIO)
        .sort((a, b) => b.pontos - a.pontos || (b.cla.ordem_fama || 0) - (a.cla.ordem_fama || 0) || a.indice - b.indice);
    return { primeiro: ranking[0] || null, segundo: ranking[1] || null, ranking };
}

module.exports = {
    questoes,
    ATRIBUTOS_POR_TRACO,
    PONTUACAO_MINIMA_LENDARIO,
    normalizarResposta,
    validarResposta,
    pontuarRespostas,
    pontuarClas,
    classificarCla
};
