// modulos/rpg/dados/lotm_duelo.js
// Universo 1 — o que muda nos duelos: vantagens entre caminhos e habilidades.
// O motor (combate.js) é o mesmo para todos os universos; este arquivo só
// fornece os dados que o universo acrescenta às ações básicas.
//
// VANTAGENS  vantagens[caminho] = caminhos contra os quais ele leva vantagem.
//   Atacante com vantagem causa ×1,2; atacante em desvantagem causa ×0,85.
//   Cada caminho vence 2, perde para 2 e fica neutro contra 1 (ciclo de seis).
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

module.exports = {
    vantagens: {
        tolo:       ['visionario', 'erro'],
        visionario: ['erro', 'porta'],
        erro:       ['porta', 'sol'],
        porta:      ['sol', 'tirano'],
        sol:        ['tirano', 'tolo'],
        tirano:     ['tolo', 'visionario']
    },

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
        ]
    }
};
