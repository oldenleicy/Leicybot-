// modulos/rpg/dados/lotm_duelo.js
// Universo 1 — o que muda nos duelos: vantagens entre caminhos e habilidades.
// O motor (combate.js) é o mesmo para todos os universos; este arquivo só
// fornece os dados que o universo acrescenta às ações básicas.
//
// VANTAGENS  vantagens[caminho] = caminhos contra os quais ele leva vantagem.
//   Atacante com vantagem causa ×1,2; atacante em desvantagem causa ×0,85.
//   Cada caminho vence 4, perde para 4 e fica neutro contra os outros 13 (anel de 22, ver ANEL abaixo).
//
// HABILIDADES  (liberadas por patamar; aparecem como ações extras no duelo)
//   tipo       'fisico' | 'agil' | 'espiritual' → quais reações funcionam melhor
//              'util' → não causa dano: o oponente não reage e o turno passa
//   atributo   atributo que alimenta o poder da habilidade
//   mult       multiplicador do poder (0 em habilidades 'util')
//   custo      energia gasta
//   efeitos    escudo (absorve dano), cura (HP), drenar (tira energia do alvo),
//              marcar (alvo sofre +25% nos próximos N golpes),
//              enfraquecer (alvo causa -30% nos próximos N ataques)
//              — valores de escudo/cura crescem 15% por patamar

// ── Vantagens entre caminhos ────────────────────────────────────
// Os 22 caminhos formam um ANEL (ordem abaixo). Cada caminho leva vantagem sobre os
// ALCANCE caminhos que vêm logo depois dele no anel e sofre contra os ALCANCE que vêm
// antes; contra todos os outros é neutro. Sem pares que se vencem mutuamente.
// Para mudar o equilíbrio: reordene o anel ou mude o ALCANCE (máx. 10).
const ANEL = [
    'tolo', 'erro', 'porta',                                   // Senhor dos Mistérios
    'visionario', 'sol', 'tirano', 'enforcado', 'torre_branca', // Deus Todo-Poderoso
    'trevas', 'morte', 'gigante',                              // Escuridão Eterna
    'demonessa', 'sacerdote_vermelho',                         // Calamidade da Destruição
    'eremita', 'paragono',                                     // Demônio do Conhecimento
    'roda',                                                    // Chave da Luz
    'lua', 'mae',                                              // Deusa da Origem
    'acorrentado', 'abismo',                                   // Pai dos Demônios
    'imperador_negro', 'justiceiro'                            // A Anarquia
];
const ALCANCE = 4;

const vantagens = {};
ANEL.forEach((id, i) => {
    vantagens[id] = Array.from({ length: ALCANCE }, (_, k) => ANEL[(i + 1 + k) % ANEL.length]);
});

module.exports = {
    vantagens,

    habilidades: {
        tolo: [
            { id: 'adivinhacao', nome: 'Adivinhação', emoji: '🔮', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { marcar: 2 }, desc: 'Lê as falhas do alvo: os próximos 2 golpes que ele sofrer causam +25%.' },
            { id: 'truque_palhaco', nome: 'Truque de Palhaço', emoji: '🤡', min_patamar: 3, custo: 14, tipo: 'agil', atributo: 'mente', mult: 1.4,
              efeitos: { enfraquecer: 1 }, desc: 'Golpe enganoso que ainda enfraquece o próximo ataque do alvo.' }
        ],
        porta: [
            { id: 'abrir_passagem', nome: 'Abrir Passagem', emoji: '🚪', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { escudo: 22 }, desc: 'Abre uma porta entre você e o golpe: ganha um escudo que absorve dano.' },
            { id: 'porta_dupla', nome: 'Porta Dupla', emoji: '🌀', min_patamar: 3, custo: 14, tipo: 'agil', atributo: 'agilidade', mult: 1.5,
              efeitos: { drenar: 8 }, desc: 'Ataca por duas passagens ao mesmo tempo e ainda drena energia do alvo.' }
        ],
        erro: [
            { id: 'furto', nome: 'Furto', emoji: '🪙', min_patamar: 0, custo: 6, tipo: 'agil', atributo: 'agilidade', mult: 0.6,
              efeitos: { drenar: 12 }, desc: 'Um toque leve que rouba 12 de energia do alvo.' },
            { id: 'brecha', nome: 'Brecha na Realidade', emoji: '🕳️', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.6,
              efeitos: { marcar: 1 }, desc: 'Abre uma falha na defesa do alvo: o próximo golpe contra ele causa +25%.' }
        ],
        visionario: [
            { id: 'pressao_mental', nome: 'Pressão Mental', emoji: '🧠', min_patamar: 0, custo: 10, tipo: 'espiritual', atributo: 'espirito', mult: 1.3,
              desc: 'Uma pancada direto na mente do alvo.' },
            { id: 'sugestao', nome: 'Sugestão Hipnótica', emoji: '💤', min_patamar: 3, custo: 14, tipo: 'espiritual', atributo: 'mente', mult: 0.8,
              efeitos: { enfraquecer: 2 }, desc: 'Planta dúvida no alvo: os próximos 2 ataques dele causam -30%.' }
        ],
        sol: [
            { id: 'canto_luz', nome: 'Cântico de Luz', emoji: '☀️', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { cura: 24 }, desc: 'Um canto sagrado que recupera vida.' },
            { id: 'lanca_luz', nome: 'Lança de Luz', emoji: '🔆', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'espirito', mult: 1.8,
              desc: 'Uma lança de luz pura: dano espiritual elevado.' }
        ],
        tirano: [
            { id: 'onda_choque', nome: 'Onda de Choque', emoji: '🌊', min_patamar: 0, custo: 10, tipo: 'fisico', atributo: 'forca', mult: 1.4,
              desc: 'Uma onda de força bruta que varre o oponente.' },
            { id: 'relampago', nome: 'Relâmpago', emoji: '⚡', min_patamar: 3, custo: 18, tipo: 'espiritual', atributo: 'espirito', mult: 1.9,
              desc: 'Um raio que cai do nada: o maior dano espiritual do caminho.' }
        ],

        // ── Caminhos 7 a 22 ──────────────────────────────────────
        enforcado: [
            { id: 'sussurro_secreto', nome: 'Sussurro Secreto', emoji: '🤫', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { enfraquecer: 2 }, desc: 'Murmura uma maldição ao alvo: os próximos 2 ataques dele causam -30%.' },
            { id: 'espinhos_rosa', nome: 'Espinhos de Rosa', emoji: '🥀', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'espirito', mult: 1.6,
              efeitos: { drenar: 8 }, desc: 'Espinhos que perfuram a alma e drenam energia do alvo.' }
        ],
        torre_branca: [
            { id: 'analise_fria', nome: 'Análise Fria', emoji: '📖', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { foco: 1, enfraquecer: 1 }, desc: 'Estuda o adversário: seu próximo ataque causa +20% e o próximo ataque dele causa -30%.' },
            { id: 'deducao_letal', nome: 'Dedução Letal', emoji: '🔎', min_patamar: 3, custo: 14, tipo: 'agil', atributo: 'mente', mult: 1.5,
              efeitos: { marcar: 1 }, desc: 'Um golpe no ponto exato que a análise revelou; o alvo fica exposto.' }
        ],
        trevas: [
            { id: 'manto_noite', nome: 'Manto da Noite', emoji: '🌑', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { escudo: 20 }, desc: 'A escuridão envolve você e absorve parte do dano.' },
            { id: 'pesadelo', nome: 'Pesadelo', emoji: '😱', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'espirito', mult: 1.7,
              efeitos: { enfraquecer: 1 }, desc: 'Lança o alvo num pesadelo: dano espiritual e o próximo ataque dele enfraquece.' }
        ],
        morte: [
            { id: 'toque_gelido', nome: 'Toque Gélido', emoji: '💀', min_patamar: 0, custo: 10, tipo: 'espiritual', atributo: 'espirito', mult: 1.3,
              desc: 'Um toque frio que gela a alma do alvo.' },
            { id: 'chamado_mortos', nome: 'Chamado dos Mortos', emoji: '☠️', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'espirito', mult: 1.5,
              efeitos: { drenar: 10 }, desc: 'Espíritos agarram o alvo e sugam a energia dele.' }
        ],
        gigante: [
            { id: 'postura_guarda', nome: 'Postura de Guarda', emoji: '🛡️', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { escudo: 24 }, desc: 'Firma os pés e ergue a guarda: ganha um escudo que absorve dano.' },
            { id: 'golpe_aurora', nome: 'Golpe da Aurora', emoji: '🌅', min_patamar: 3, custo: 16, tipo: 'fisico', atributo: 'forca', mult: 1.7,
              desc: 'Um golpe cheio de luz e peso, no melhor estilo de um paladino.' }
        ],
        demonessa: [
            { id: 'golpe_furtivo', nome: 'Golpe Furtivo', emoji: '🗡️', min_patamar: 0, custo: 9, tipo: 'agil', atributo: 'agilidade', mult: 1.5,
              desc: 'Surge fora do ponto cego e acerta antes que o alvo reaja.' },
            { id: 'maldicao_bruxa', nome: 'Maldição da Bruxa', emoji: '🧿', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.5,
              efeitos: { enfraquecer: 2 }, desc: 'Uma maldição que deixa os próximos 2 ataques do alvo -30%.' }
        ],
        sacerdote_vermelho: [
            { id: 'flecha_certeira', nome: 'Flecha Certeira', emoji: '🏹', min_patamar: 0, custo: 9, tipo: 'agil', atributo: 'agilidade', mult: 1.4,
              desc: 'Um disparo preciso de caçador, difícil de esquivar.' },
            { id: 'chama_vermelha', nome: 'Chama Vermelha', emoji: '🔥', min_patamar: 3, custo: 16, tipo: 'fisico', atributo: 'forca', mult: 1.8,
              desc: 'Uma onda de fogo que queima tudo à frente.' }
        ],
        eremita: [
            { id: 'espreitar', nome: 'Espreitar Segredos', emoji: '🔍', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { marcar: 1, enfraquecer: 1 }, desc: 'Descobre a falha do alvo: o próximo golpe contra ele causa +25% e o ataque seguinte dele -30%.' },
            { id: 'pergaminho_feitico', nome: 'Pergaminho de Feitiço', emoji: '📜', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.7,
              desc: 'Rasga um pergaminho carregado e libera um feitiço pronto.' }
        ],
        paragono: [
            { id: 'engenhoca', nome: 'Engenhoca Improvisada', emoji: '⚙️', min_patamar: 0, custo: 8, tipo: 'util',
              efeitos: { escudo: 14, energia: 8 }, desc: 'Monta um mecanismo no calor do momento: ganha um escudo e recupera um pouco de energia.' },
            { id: 'disparo_mecanico', nome: 'Disparo Mecânico', emoji: '🔩', min_patamar: 3, custo: 15, tipo: 'agil', atributo: 'mente', mult: 1.6,
              desc: 'Dispara um projétil calculado ao milímetro.' }
        ],
        roda: [
            { id: 'intuicao_perigo', nome: 'Intuição de Perigo', emoji: '🎲', min_patamar: 0, custo: 9, tipo: 'util',
              efeitos: { escudo: 18, foco: 1 }, desc: 'Pressente o golpe antes dele vir: ganha um escudo e +20% no próximo ataque.' },
            { id: 'golpe_acaso', nome: 'Golpe do Acaso', emoji: '🎰', min_patamar: 3, custo: 14, tipo: 'agil', atributo: 'agilidade', mult: 1.6,
              efeitos: { marcar: 1 }, desc: 'Um ataque imprevisível que deixa o alvo exposto ao golpe seguinte.' }
        ],
        lua: [
            { id: 'pocao_curativa', nome: 'Poção Curativa', emoji: '🧪', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { cura: 22 }, desc: 'Bebe uma poção preparada com cuidado e recupera vida.' },
            { id: 'pocao_corrosiva', nome: 'Poção Corrosiva', emoji: '🧫', min_patamar: 3, custo: 15, tipo: 'espiritual', atributo: 'espirito', mult: 1.6,
              efeitos: { enfraquecer: 1 }, desc: 'Arremessa uma mistura corrosiva que queima e enfraquece o alvo.' }
        ],
        mae: [
            { id: 'broto_protetor', nome: 'Broto Protetor', emoji: '🌱', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { escudo: 16, cura: 10 }, desc: 'Faz brotar uma muralha viva que protege e regenera um pouco.' },
            { id: 'vinhas', nome: 'Vinhas Estranguladoras', emoji: '🌿', min_patamar: 3, custo: 15, tipo: 'fisico', atributo: 'forca', mult: 1.5,
              efeitos: { enfraquecer: 1 }, desc: 'Vinhas prendem o alvo e tiram a força do próximo ataque dele.' }
        ],
        acorrentado: [
            { id: 'corrente_pesada', nome: 'Corrente Pesada', emoji: '⛓️', min_patamar: 0, custo: 8, tipo: 'fisico', atributo: 'forca', mult: 1.3,
              desc: 'Gira uma corrente pesada contra o alvo.' },
            { id: 'garra_lupina', nome: 'Garra Lupina', emoji: '🐺', min_patamar: 3, custo: 16, tipo: 'fisico', atributo: 'forca', mult: 1.8,
              desc: 'Uma garra de lobisomem rasga o oponente.' }
        ],
        abismo: [
            { id: 'golpe_sujo', nome: 'Golpe Sujo', emoji: '🔪', min_patamar: 0, custo: 8, tipo: 'fisico', atributo: 'forca', mult: 1.3,
              desc: 'Um golpe sem regras, direto onde mais dói.' },
            { id: 'presenca_diabolica', nome: 'Presença Diabólica', emoji: '😈', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'espirito', mult: 1.7,
              efeitos: { marcar: 1 }, desc: 'Uma aura de corrupção esmaga o alvo e o deixa vulnerável.' }
        ],
        imperador_negro: [
            { id: 'brecha_lei', nome: 'Brecha na Lei', emoji: '📜', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { marcar: 1, drenar: 8 }, desc: 'Explora uma falha nas regras: o alvo perde 8 de energia e fica exposto ao próximo golpe.' },
            { id: 'decreto_corrupto', nome: 'Decreto Corrupto', emoji: '👑', min_patamar: 3, custo: 15, tipo: 'espiritual', atributo: 'mente', mult: 1.6,
              efeitos: { drenar: 8 }, desc: 'Impõe um decreto que o alvo não consegue ignorar e ainda drena a energia dele.' }
        ],
        justiceiro: [
            { id: 'voz_comando', nome: 'Voz de Comando', emoji: '📢', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { enfraquecer: 1, escudo: 12 }, desc: 'Uma ordem firme intimida o alvo (próximo ataque -30%) e firma a sua guarda.' },
            { id: 'sentenca_juiz', nome: 'Sentença do Juiz', emoji: '⚖️', min_patamar: 3, custo: 16, tipo: 'fisico', atributo: 'forca', mult: 1.7,
              desc: 'Executa a sentença com um golpe seco e inevitável.' }
        ]
    }
};
