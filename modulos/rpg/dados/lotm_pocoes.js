// modulos/rpg/dados/lotm_pocoes.js
// Universo 1 — poções: ingredientes, fórmulas de avanço, dedicação mínima e "papéis".
//
// Quem lê este arquivo:
//   progressao.js  → formulas, ded_min, max_patamar, papeis, ingredientes (!rpg avancar / treinar atuacao)
//   exploracao.js  → ingredientes (auxiliares `aux_t{tier}_{1..3}` e principais `{caminho}_t{tier}`)
//   missoes.js     → ingredientes e papeis (recompensas e texto da opção "papel")
//   inventario.js  → ingredientes (nomes e tiers na mochila)
//
// INGREDIENTES (ids fixos — o resto do RPG monta estes ids por fórmula):
//   aux_t{1..5}_{1..3}  → 3 auxiliares por tier, comuns a todos os caminhos        (tipo 'auxiliar')
//   {caminho}_t{1..5}   → 1 principal por tier e por caminho, o "ingrediente raro"  (tipo 'principal')
//   tier = raridade (1..5) e coincide com o tier das regiões de lotm_mundo.js.
//
// FÓRMULAS: formulas[caminho][patamar_atual] = o que custa subir para o patamar seguinte
//   (patamar 0 = Sequência 9 → 1 = Sequência 8; ... patamar 8 = Sequência 1 → 9 = Sequência 0).
//   O tier da poção acompanha as regiões liberadas pelo patamar: 0-1 → tier 1, 2-3 → tier 2 ... 8 → tier 5.
//   Cada poção leva 1 principal do caminho + 2 auxiliares do tier. Os caminhos usam combinações de
//   auxiliares diferentes (rodízio por caminho), para cada um ter uma "receita" própria.
//
// DEDICAÇÃO MÍNIMA: ded_min[patamar_de_destino] = dedicação ACUMULADA total exigida (não é por degrau).
//   O teto diário de dedicação é 100, então 3200 equivale a pelo menos ~32 dias de jogo no limite.
//
// Para balancear, mexa só nas tabelas QTD_PRINCIPAL, QTD_AUX e DED_MIN logo abaixo.

const CAMINHOS = ['tolo', 'porta', 'erro', 'visionario', 'sol', 'tirano'];
const MAX_TIER = 5;

// ── Ingredientes ────────────────────────────────────────────────

const AUXILIARES = {
    1: ['Cinza de Vela Negra',    'Pó de Giz Antigo',       'Fio de Teia Cinzenta'],
    2: ['Raiz de Lápide',         'Orvalho de Cemitério',   'Pétala de Lírio Pálido'],
    3: ['Cera de Vitral',         'Pó de Relicário',        'Pena de Corvo Sineiro'],
    4: ['Seiva Sussurrante',      'Casca de Árvore Falante', 'Musgo de Olhos Abertos'],
    5: ['Escama de Maré Morta',   'Coral Afogado',          'Pérola Turva']
};

const PRINCIPAIS = {
    tolo:       ['Baralho Gasto de Adivinha',  'Moeda da Sorte Rachada',     'Máscara de Arlequim Rubra',   'Fio de Marionete Prateado',   'Lágrima do Bobo Antigo'],
    porta:      ['Chave de Latão Sem Fechadura', 'Dobradiça de Ferro Estelar', 'Mapa de Corredores Perdidos', 'Batente de Madeira Viajante', 'Fragmento de Portal Antigo'],
    erro:       ['Relógio de Bolso Defeituoso', 'Selo Falsificado de Cera',   'Espelho de Reflexo Torto',    'Moeda de Face Trocada',       'Engrenagem do Tempo Errante'],
    visionario: ['Lente de Vidro Fumê',        'Pó de Sonho Cristalizado',   'Pena de Coruja Insone',       'Pérola de Pensamento',        'Cristal da Mente Aberta'],
    sol:        ['Vela de Cera Dourada',       'Grão de Incenso Solar',      'Sino de Latão Bento',         'Pena de Ave Radiante',        'Fragmento de Luz Sólida'],
    tirano:     ['Dente de Tubarão do Cais',   'Corda de Navio Salgada',     'Concha Trovejante',           'Âncora de Tempestade Miniatura', 'Raio Aprisionado em Vidro']
};

const ingredientes = {};
Object.keys(AUXILIARES).forEach(tier => {
    AUXILIARES[tier].forEach((nome, i) => {
        ingredientes[`aux_t${tier}_${i + 1}`] = { nome, tier: Number(tier), tipo: 'auxiliar' };
    });
});
CAMINHOS.forEach(caminho => {
    PRINCIPAIS[caminho].forEach((nome, i) => {
        ingredientes[`${caminho}_t${i + 1}`] = { nome, tier: i + 1, tipo: 'principal' };
    });
});

// ── Balanceamento (índice = patamar atual, 0..8) ────────────────

//                    Seq 9→8  8→7  7→6  6→5  5→4  4→3  3→2  2→1  1→0
const QTD_PRINCIPAL = [1,       1,   1,   1,   2,   2,   2,   2,   3];
const QTD_AUX       = [4,       5,   5,   6,   6,   7,   7,   8,   10];   // de CADA um dos 2 auxiliares

// Dedicação acumulada exigida para chegar ao patamar (1 = Sequência 8 ... 9 = Sequência 0).
const DED_MIN = { 1: 100, 2: 250, 3: 450, 4: 700, 5: 1000, 6: 1400, 7: 1900, 8: 2500, 9: 3200 };

// ── Fórmulas (geradas das tabelas acima) ────────────────────────

function formulaDe(indiceCaminho, caminho, patamar) {
    const tier = Math.min(MAX_TIER, Math.floor(patamar / 2) + 1);
    const segundoDegrau = patamar % 2;                       // 0 = 1º degrau do tier, 1 = 2º
    const a = ((indiceCaminho + segundoDegrau) % 3) + 1;     // rodízio dos auxiliares por caminho
    const b = ((indiceCaminho + segundoDegrau + 1) % 3) + 1;
    return {
        ingredientes: [
            { id: `${caminho}_t${tier}`, qtd: QTD_PRINCIPAL[patamar] },
            { id: `aux_t${tier}_${a}`,   qtd: QTD_AUX[patamar] },
            { id: `aux_t${tier}_${b}`,   qtd: QTD_AUX[patamar] }
        ]
    };
}

const formulas = {};
CAMINHOS.forEach((caminho, indice) => {
    formulas[caminho] = [];
    for (let patamar = 0; patamar < QTD_PRINCIPAL.length; patamar++) {
        formulas[caminho].push(formulaDe(indice, caminho, patamar));
    }
});

// ── Papéis (o que "viver o papel" significa em cada caminho) ────
// Aparecem depois de "Agir conforme o seu papel:" nas missões e na atuação.

const papeis = {
    tolo:       'enganar com elegância, ler as pessoas e transformar a farsa em arte — sem nunca revelar quem você é de verdade.',
    porta:      'abrir caminhos onde não existem, explorar o que está fechado e nunca ficar preso num lugar só.',
    erro:       'tomar o que não é seu com sutileza, quebrar regras com inteligência e provar que todo sistema tem uma falha.',
    visionario: 'observar sem ser notado, ouvir o que ninguém diz e guiar mentes alheias com delicadeza.',
    sol:        'levar luz e ordem aos outros, cumprir a palavra dada e proteger quem precisa.',
    tirano:     'enfrentar tempestades de frente, impor respeito pela força e nunca recuar diante de uma ameaça.'
};

module.exports = {
    max_patamar: QTD_PRINCIPAL.length,   // 9 degraus: Sequência 9 → Sequência 0
    ded_min: DED_MIN,
    ingredientes,
    formulas,
    papeis
};
