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
//   {caminho}_t{1..5}   → 1 principal por tier e por caminho (22 caminhos), o "ingrediente raro"  (tipo 'principal')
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

// Os 22 caminhos (mesmos ids de lotm_lore.js). Os 6 primeiros são os antigos — não renomear.
const CAMINHOS = [
    'tolo', 'porta', 'erro', 'visionario', 'sol', 'tirano',
    'enforcado', 'torre_branca', 'trevas', 'morte', 'gigante', 'demonessa', 'sacerdote_vermelho',
    'eremita', 'paragono', 'roda', 'lua', 'mae', 'acorrentado', 'abismo', 'imperador_negro', 'justiceiro'
];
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
    tirano:     ['Dente de Tubarão do Cais',   'Corda de Navio Salgada',     'Concha Trovejante',           'Âncora de Tempestade Miniatura', 'Raio Aprisionado em Vidro'],
    enforcado:          ['Fio de Terço Roído',          'Sino de Confessionário Mudo', 'Rosa de Espinhos Negros',     'Corda de Forca Benzida',      'Coroa de Espinhos Sussurrante'],
    torre_branca:       ['Marcador de Livro Antigo',    'Lente de Leitura Rachada',    'Tinta de Biblioteca Selada',  'Pena de Catalogador Cego',    'Página da Torre Branca'],
    trevas:             ['Vela de Vigília Apagada',     'Lampião de Ronda Noturna',    'Pluma de Morcego-Fantasma',   'Sino de Meia-Noite Quebrado', 'Fragmento de Noite Eterna'],
    morte:              ['Pá de Coveiro Enferrujada',   'Moeda de Cobre de Defunto',   'Lanterna de Cemitério',       'Remo de Barqueiro Pálido',    'Coroa de Ossos Pálida'],
    gigante:            ['Luva de Pugilista Rasgada',   'Lâmina de Ferro Forjado',     'Elmo da Aurora Amassado',     'Escudo de Prata Velha',       'Coração de Gigante Crepuscular'],
    demonessa:          ['Adaga de Cabo Fino',          'Frasco de Veneno Doce',       'Mecha de Cabelo de Bruxa',    'Espelho de Mão Rachado',      'Véu da Demônia Primordial'],
    sacerdote_vermelho: ['Ponta de Flecha de Caçador',  'Isca de Raposa Chamuscada',   'Pavio de Chama Vermelha',     'Estandarte de Guerra Rasgado', 'Brasa do Sacerdote Vermelho'],
    eremita:            ['Chave de Gaveta Secreta',     'Grimório de Folhas Soltas',   'Pergaminho de Constelações',  'Astrolábio de Latão',         'Olho de Cristal do Eremita'],
    paragono:           ['Bússola de Arqueólogo',       'Lupa de Avaliador',           'Engrenagem de Relojoeiro',    'Esfera Armilar em Miniatura', 'Pedra Filosofal Rachada'],
    roda:               ['Dado de Osso Viciado',        'Engrenagem de Autômato',      'Trevo de Quatro Folhas Seco', 'Ficha de Cassino Dourada',    'Fragmento da Roda da Fortuna'],
    lua:                ['Frasco de Ervas Lunares',     'Presa de Fera Domada',        'Cálice de Sangue Antigo',     'Orvalho de Lua Cheia',        'Lágrima da Lua Carmesim'],
    mae:                ['Semente de Trigo Dourado',    'Bisturi de Ervas',            'Folha de Carvalho Anciã',     'Broto da Árvore-Mãe',         'Raiz da Matriarca Desolada'],
    acorrentado:        ['Grilhão de Ferro Frio',       'Presa de Lobo Acorrentado',   'Mortalha de Cela Isolada',    'Fio de Marionete Maldita',    'Elo da Corrente Primordial'],
    abismo:             ['Algema de Ferro Sujo',        'Faca de Cabo Escarlate',      'Sangue Coagulado de Diabo',   'Chifre de Demônio Menor',     'Coração Negro do Abismo'],
    imperador_negro:    ['Selo de Tribunal Corrompido', 'Bolsa de Suborno Pesada',     'Coroa de Barão Enferrujada',  'Cetro da Desordem Quebrado',  'Trono Negro em Miniatura'],
    justiceiro:         ['Distintivo de Xerife',        'Martelo de Juiz Desgastado',  'Balança de Latão Calibrada',  'Pilar de Bronze em Miniatura', 'Selo da Ordem Absoluta']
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
    tirano:     'enfrentar tempestades de frente, impor respeito pela força e nunca recuar diante de uma ameaça.',
    enforcado:          'ouvir as preces e os segredos dos outros, guardar o que ouviu e agir nas sombras sem exigir nada em troca.',
    torre_branca:       'observar, ler e deduzir: resolver enigmas com lógica e nunca agir sem reunir informação suficiente.',
    trevas:             'vigiar a noite, proteger quem dorme e enfrentar o que se esconde no escuro sem recuar.',
    morte:              'tratar os mortos com respeito, guiar almas e manter a calma diante do que os outros temem.',
    gigante:            'treinar o corpo sem descanso, proteger os fracos e enfrentar o combate de peito aberto, com honra.',
    demonessa:          'agir com precisão e frieza, escolher o momento certo e nunca deixar rastros do que fez.',
    sacerdote_vermelho: 'caçar com paciência, provocar o adversário até ele errar e vencer pela estratégia e pela coragem.',
    eremita:            'espreitar o que está escondido, estudar o oculto com cautela e guardar o que descobre para si.',
    paragono:           'estudar, medir e construir: entender como as coisas funcionam e criar algo novo com as próprias mãos.',
    roda:               'confiar na intuição, aceitar o acaso e transformar o azar dos outros em oportunidade sem perder a calma.',
    lua:                'preparar remédios e misturas, cuidar de criaturas e tratar o que está ferido com paciência.',
    mae:                'cultivar, curar e cuidar: fazer crescer o que está frágil e proteger a vida onde ela brota.',
    acorrentado:        'suportar a dor e o confinamento, domar a fúria interior e ainda assim manter a lucidez.',
    abismo:             'enfrentar o perigo com frieza, ignorar a culpa e aceitar o preço dos próprios atos.',
    imperador_negro:    'achar brechas nas regras, negociar vantagens e fazer a lei se dobrar a seu favor.',
    justiceiro:         'impor ordem e disciplina, cumprir as regras que estabelece e julgar sem deixar a emoção decidir.'
};

module.exports = {
    max_patamar: QTD_PRINCIPAL.length,   // 9 degraus: Sequência 9 → Sequência 0
    ded_min: DED_MIN,
    ingredientes,
    formulas,
    papeis
};
