// modulos/rpg/dados/jjk_duelo.js
// Universo 2 — habilidades de especialização, afinidades e Votos Vinculantes.
// Multiplicadores iniciais sujeitos ao balanceamento final da entrega 7K.

const vantagens = {
    reforco: ['ferramentas'],
    ferramentas: ['selos_barreiras'],
    selos_barreiras: ['shikigami'],
    shikigami: ['energia_reversa'],
    energia_reversa: ['reforco']
};

const habilidades = {
    reforco: [
        {
            id: 'impacto_calibrado', nome: 'Impacto Calibrado', emoji: '🥋', min_patamar: 0,
            categoria: 'fisico', custo: 10, tipo: 'fisico', atributo: 'forca', mult: 1.4,
            desc: 'Concentra energia no instante do contato para ampliar um golpe físico.'
        },
        {
            id: 'postura_firme', nome: 'Postura Firme', emoji: '🛡️', min_patamar: 2,
            categoria: 'fisico', custo: 14, tipo: 'util', efeitos: { escudo: 24 },
            desc: 'Estabiliza o corpo e prepara uma guarda reforçada.'
        }
    ],
    ferramentas: [
        {
            id: 'corte_contido', nome: 'Corte Contido', emoji: '🗡️', min_patamar: 0,
            categoria: 'arma', custo: 10, tipo: 'agil', atributo: 'armas', mult: 1.35,
            desc: 'Usa uma ferramenta amaldiçoada com alcance e trajetória precisos.'
        },
        {
            id: 'lancar_ferramenta', nome: 'Lançamento Vinculado', emoji: '🎯', min_patamar: 2,
            categoria: 'arma', custo: 14, tipo: 'espiritual', atributo: 'armas', mult: 1.55,
            efeitos: { marcar: 1 }, desc: 'Arremessa uma ferramenta carregada e expõe uma abertura.'
        }
    ],
    shikigami: [
        {
            id: 'investida_shikigami', nome: 'Investida do Shikigami', emoji: '🐾', min_patamar: 0,
            categoria: 'energia', custo: 11, tipo: 'espiritual', atributo: 'espirito', mult: 1.3,
            efeitos: { marcar: 1 }, desc: 'Coordena uma investida curta que deixa o alvo marcado.'
        },
        {
            id: 'guarda_invocada', nome: 'Guarda Invocada', emoji: '🛡️', min_patamar: 2,
            categoria: 'energia', custo: 15, tipo: 'util', efeitos: { escudo: 26 },
            desc: 'Um shikigami intercepta parte do próximo golpe.'
        }
    ],
    selos_barreiras: [
        {
            id: 'selo_de_pressao', nome: 'Selo de Pressão', emoji: '🪬', min_patamar: 0,
            categoria: 'energia', custo: 11, tipo: 'espiritual', atributo: 'mente', mult: 1.2,
            efeitos: { enfraquecer: 1 }, desc: 'Uma marca limita o ritmo do próximo ataque do oponente.'
        },
        {
            id: 'barreira_de_desvio', nome: 'Barreira de Desvio', emoji: '🔰', min_patamar: 2,
            categoria: 'energia', custo: 15, tipo: 'util', efeitos: { escudo: 28 },
            desc: 'Redireciona a pressão do combate para uma barreira preparada.'
        }
    ],
    energia_reversa: [
        {
            id: 'palma_reversa', nome: 'Palma Reversa', emoji: '✨', min_patamar: 0,
            categoria: 'energia', custo: 14, tipo: 'util', efeitos: { cura: 20 },
            desc: 'Converte energia para recuperar parte da própria vitalidade.'
        },
        {
            id: 'pulso_reverso', nome: 'Pulso Reverso', emoji: '🌟', min_patamar: 2,
            categoria: 'energia', custo: 17, tipo: 'espiritual', atributo: 'espirito', mult: 1.45,
            desc: 'Libera uma descarga controlada de energia convertida.'
        }
    ]
};

const votos = {
    punho_vinculante: {
        id: 'punho_vinculante', nome: 'Punho Vinculante', categoria: 'fisico',
        beneficio: 'Seus ataques do tipo físico causam 20% a mais de dano.',
        restricao: 'Você não pode usar ataques espirituais durante o duelo.',
        efeitos: { dano_tipo: 'fisico', dano_tipo_mult: 1.2 },
        limites: { tipos_acao_proibidos: ['espiritual'] }
    },
    energia_revelada: {
        id: 'energia_revelada', nome: 'Energia Revelada', categoria: 'energia',
        beneficio: 'Seus ataques espirituais causam 20% a mais de dano.',
        restricao: 'Sua energia máxima no duelo é reduzida em 20%.',
        efeitos: { dano_tipo: 'espiritual', dano_tipo_mult: 1.2 },
        limites: { energia_max_mult: 0.8 }
    },
    guarda_inabalavel: {
        id: 'guarda_inabalavel', nome: 'Guarda Inabalável', categoria: 'neutro',
        beneficio: 'Sua mitigação de dano aumenta em 25%.',
        restricao: 'Seus ataques causam 15% a menos de dano.',
        efeitos: { mitigacao_mult: 1.25, dano_saida_mult: 0.85 },
        limites: {}
    },
    contraataque_declarado: {
        id: 'contraataque_declarado', nome: 'Contra-ataque Declarado', categoria: 'fisico',
        beneficio: 'Seus contra-ataques devolvem 30% a mais de dano.',
        restricao: 'Você não pode escolher Esquivar como reação.',
        efeitos: { contraataque_mult: 1.3 },
        limites: { reacoes_proibidas: ['esquivar'] }
    },
    dominio_metodico: {
        id: 'dominio_metodico', nome: 'Domínio Metódico', categoria: 'energia',
        beneficio: 'Suas habilidades de especialização causam 15% a mais de dano.',
        restricao: 'Habilidades de especialização custam 25% mais energia.',
        efeitos: { dano_habilidade_mult: 1.15 },
        limites: { custo_habilidade_mult: 1.25 }
    }
};

module.exports = { vantagens, habilidades, votos };
