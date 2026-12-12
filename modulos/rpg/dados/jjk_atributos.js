// modulos/rpg/dados/jjk_atributos.js
// Universo 2 — Jujutsu Kaisen: os 13 ATRIBUTOS (escala 0–300), como eles viram os 4 atributos
// básicos do motor, e as regras de teto e custo de treino.
//
// Como o motor enxerga isso:
//   • personagem.atributos guarda os 13 valores BRUTOS (chaves abaixo).
//   • combate, exploração e ranking usam os 4 BÁSICOS derivados (forca, agilidade, mente, espirito),
//     calculados aqui em `derivados` e divididos por `divisor`.
//   • requisitos de missão usam o atributo BRUTO quando a chave existe (ex.: forca, velocidade) e o
//     derivado quando não existe (mente, espirito).
//
// Para balancear mexa só nos números deste arquivo.

const Clas = require('./jjk_clas');

module.exports = {
    // ── Escala ──────────────────────────────────────────────────
    divisor: 5,               // básico = (média ponderada dos brutos) ÷ 5
    soma_divisor: 4.5,        // exploração e ranking: soma dos 13 brutos ÷ 4,5 (equivale à soma dos 4 atributos do universo 1)
    base_inicial: 5,          // valor provisório de cada atributo; na entrega 7B o CLÃ passa a definir a base (no máximo 11)

    // ── Tetos ───────────────────────────────────────────────────
    // O teto efetivo de um atributo = o MENOR entre o teto do grau e o teto do nível do atributo no clã.
    teto_por_grau: [40, 70, 100, 130, 150],              // índice = patamar (Grau 4 ... Grau Especial)
    teto_nivel: { dom: 150, padrao: 100, limitado: 80 }, // Dom / Padrão / Limitado (o clã marca cada atributo)

    // O nível e os tetos especiais vêm do clã; personagens antigos/sem clã
    // continuam no padrão até a migração de cadastro da entrega 7C.
    nivelDoAtributo(personagem, chave) {
        return Clas.nivelDoAtributo(personagem && personagem.cla, chave);
    },
    tetoEspecial(personagem, chave) {
        return Clas.tetoEspecial(personagem && personagem.cla, chave);
    },

    // ── Treino ──────────────────────────────────────────────────
    // XP necessário para subir 1 ponto, partindo do valor n: arredonda_para_cima(base + por_ponto × n)
    custo: { base: 8, por_ponto: 0.35 },

    // ── Grupos (só para exibição) ───────────────────────────────
    grupos: [
        { id: 'fisico',     nome: 'Físicos',     emoji: '💪' },
        { id: 'espiritual', nome: 'Espirituais', emoji: '🌀' },
        { id: 'mental',     nome: 'Mentais',     emoji: '🧠' }
    ],

    // ── Os 13 atributos ─────────────────────────────────────────
    // curto: nome reduzido para a ficha (opcional). alias: nomes curtos aceitos em !rpg treinar (já sem acento,
    // sem espaços). Não existe "controle" sozinho, porque seria ambíguo (corporal ou de energia).
    atributos: [
        { chave: 'forca',             nome: 'Força',                emoji: '💪', grupo: 'fisico',
          alias: [], desc: 'Dano corporal, carga e golpes pesados.' },
        { chave: 'velocidade',        nome: 'Velocidade',           emoji: '💨', grupo: 'fisico',
          alias: [], desc: 'Deslocamento e quem age primeiro.' },
        { chave: 'agilidade',         nome: 'Agilidade',            emoji: '⚡', grupo: 'fisico',
          alias: [], desc: 'Esquiva, reação e golpes ágeis.' },
        { chave: 'vigor',             nome: 'Vigor',                emoji: '🫀', grupo: 'fisico',
          alias: ['resistencia'], desc: 'Vida e resistência a dano.' },
        { chave: 'controle_corporal', nome: 'Controle Corporal',    emoji: '🥋', grupo: 'fisico',
          alias: ['controlefisico', 'corpo'], desc: 'Técnica marcial, equilíbrio e reforço do corpo com a energia.' },
        { chave: 'armas',             nome: 'Habilidade com Armas', curto: 'Armas', emoji: '🗡️', grupo: 'fisico',
          alias: ['arma', 'armas'], desc: 'Dano e variedade das armas amaldiçoadas.' },
        { chave: 'energia',           nome: 'Energia Amaldiçoada',  curto: 'Energia', emoji: '🌀', grupo: 'espiritual',
          alias: ['ea'], desc: 'Tamanho da reserva e potência bruta.' },
        { chave: 'controle_energia',  nome: 'Controle de Energia',  emoji: '🎚️', grupo: 'espiritual',
          alias: ['controleenergia'], desc: 'Eficiência: gasta menos e vaza menos.' },
        { chave: 'encantamento',      nome: 'Encantamento',         emoji: '✨', grupo: 'espiritual',
          alias: [], desc: 'Infundir energia em objetos e criações (pregos, selos, balas, bonecos) e fazê-la durar e agir ali.' },
        { chave: 'percepcao',         nome: 'Percepção',            emoji: '👁️', grupo: 'espiritual',
          alias: [], desc: 'Enxergar maldições e ler a energia dos outros.' },
        { chave: 'sensacao',          nome: 'Sensação',             emoji: '🎯', grupo: 'espiritual',
          alias: ['instinto'], desc: 'Instinto de combate: antecipar golpes e perigos.' },
        { chave: 'intelecto',         nome: 'Intelecto',            emoji: '📚', grupo: 'mental',
          alias: [], desc: 'Estratégia, estudo, barreiras e selos.' },
        { chave: 'vontade',           nome: 'Vontade',              emoji: '🔥', grupo: 'mental',
          alias: [], desc: 'Resistir a medo, dor e controle mental; vale para os Votos.' }
    ],

    // ── Derivados: como os 13 viram os 4 básicos do motor ───────
    // básico = Σ(peso × valor) ÷ Σ(pesos) ÷ divisor (arredondado)
    derivados: {
        forca:     { forca: 2, vigor: 1 },
        agilidade: { velocidade: 1, agilidade: 1, controle_corporal: 1 },
        mente:     { intelecto: 1, vontade: 1, percepcao: 1 },
        espirito:  { energia: 1, controle_energia: 1, encantamento: 1 }
    },

    // Quando algo dá bônus no "atributo principal" de uma linha de técnica (um dos 4 básicos),
    // o bônus cai neste atributo bruto.
    principal_para_bruto: { forca: 'forca', agilidade: 'agilidade', mente: 'intelecto', espirito: 'energia' }
};
