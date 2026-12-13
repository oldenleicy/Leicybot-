// modulos/rpg/dados/jjk_restricoes.js
// Universo 2 — Restrições Celestiais (Selo Físico e Selo Espiritual).
//
// São escolhas PERMANENTES: o personagem troca uma parte da ficha por outra.
// A entrega 7F centraliza aqui as regras para que progressão, combate e textos
// leiam a mesma fonte.
//
// Regras gerais:
//   • A ativação pede dois passos (ver restricoes.js) e grava personagem.restricao.
//   • Atributos "zerados" ficam em 0 e não podem mais ser treinados.
//   • Atributos "abertos" sobem na hora até o teto normal do clã +25% e passam a
//     ter teto 300 (a restrição rompe o limite normal).
//   • Atributos "blindados" (Controle de Energia, Percepção, Intelecto e Vontade)
//     não são abertos por nenhuma restrição: continuam no teto do clã.
//   • Os demais atributos continuam com o teto normal (grau + clã).
//
// Para balancear mexa só nos números/listas deste arquivo.

const Clas = require('./jjk_clas');
const Atributos = require('./jjk_atributos');

const TETO_ABERTO = 300;
const BONUS_ATIVACAO = 0.25;

// Não são abertos por NENHUMA restrição — é o que mantém o custo do jujutsu:
// corpo de monstro não dá leitura/controle de energia, e reserva imensa não dá
// controle refinado.
const BLINDADOS = Object.freeze(['controle_energia', 'percepcao', 'intelecto', 'vontade']);

const restricoes = {
    selo_fisico: {
        id: 'selo_fisico',
        nome: 'Restrição Celestial do Selo Físico',
        curto: 'Selo Físico',
        emoji: '⛓️',
        aliases: [
            'fisico', 'fisica', 'selo fisico', 'selo físico',
            'restricao fisica', 'restrição física', 'restricao do selo fisico',
            'restrição do selo físico', 'corpo'
        ],
        resumo: 'O corpo rompe os limites humanos; toda a energia amaldiçoada é selada.',
        requisitos: [
            { chave: 'energia', operador: '<', valor: 11, texto: 'Energia abaixo de 11' },
            { chave: 'forca', operador: '>=', valor: 50, texto: 'Força 50+' },
            { chave: 'velocidade', operador: '>=', valor: 50, texto: 'Velocidade 50+' }
        ],
        zera: ['energia', 'encantamento'],
        abre: ['forca', 'velocidade', 'agilidade', 'vigor', 'controle_corporal', 'armas', 'sensacao'],
        // Requisitos de missão/prova que ficariam impossíveis são lidos no atributo
        // que a restrição preserva. O Selo Físico não tem Espírito derivado (energia
        // zerada), então o exame usa a Força física como referência.
        substituicoes: { espirito: 'forca' },
        perde: {
            tecnica_herdada: true,
            habilidades: ['energia'],
            votos: ['energia'],
            acoes_base: ['tecnica']
        },
        mantem: 'Ferramentas amaldiçoadas prontas continuam funcionando.'
    },
    selo_espiritual: {
        id: 'selo_espiritual',
        nome: 'Restrição Celestial do Selo Espiritual',
        curto: 'Selo Espiritual',
        emoji: '⛓️',
        aliases: [
            'espiritual', 'selo espiritual', 'restricao espiritual',
            'restrição espiritual', 'restricao do selo espiritual',
            'restrição do selo espiritual', 'energia'
        ],
        resumo: 'A reserva de energia explode; o corpo físico é selado.',
        requisitos: [
            { chave: 'energia', operador: '>=', valor: 60, texto: 'Energia 60+' },
            { chave: 'encantamento', operador: '>=', valor: 50, texto: 'Encantamento 50+' }
        ],
        zera: ['velocidade', 'forca', 'agilidade'],
        abre: ['energia', 'encantamento'],
        // Força e Agilidade derivadas ainda recebem Vigor/Controle Corporal, mas o
        // corpo selado não sustenta os mesmos números. Para as provas e missões,
        // o que a restrição preserva (Espírito) passa a ser a referência.
        substituicoes: { forca: 'espirito', agilidade: 'espirito', velocidade: 'espirito' },
        perde: {
            tecnica_herdada: false,
            habilidades: ['fisico', 'arma'],
            votos: [],
            acoes_base: []
        },
        mantem: 'Habilidades de energia e de selo continuam disponíveis.'
    }
};

function normalizar(valor) {
    return String(valor || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt')
        .replace(/[’'`]/g, ' ')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim().replace(/\s+/g, ' ');
}

// Aceita id, nome completo, apelido curto ("fisico") ou "restricao fisica".
function obter(valor) {
    const alvo = normalizar(valor).replace(/^restricao\s+(celestial\s+)?(do\s+)?/, '');
    if (!alvo) return null;

    const lista = Object.values(restricoes);
    const exato = lista.find(r => [r.id, r.nome, r.curto, ...(r.aliases || [])]
        .some(n => normalizar(n) === alvo));
    if (exato) return exato;

    // Correspondência parcial só quando não é ambígua.
    const parciais = lista.filter(r => [r.nome, r.curto, ...(r.aliases || [])]
        .some(n => normalizar(n).includes(alvo)));
    return parciais.length === 1 ? parciais[0] : null;
}

// Restrição ativa do personagem (ou null).
function ativa(personagem) {
    return personagem && personagem.restricao ? obter(personagem.restricao) : null;
}

// Como a restrição trata um atributo: 'zerado' | 'aberto' | 'blindado' | 'normal'.
function estadoAtributo(restricao, chave) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    if (!r) return 'normal';
    if ((r.zera || []).includes(chave)) return 'zerado';
    if ((r.abre || []).includes(chave)) return 'aberto';
    if (BLINDADOS.includes(chave)) return 'blindado';
    return 'normal';
}

// Teto efetivo depois da restrição. `tetoNormal` = teto de grau + clã (o que o
// personagem teria sem restrição).
function tetoEfetivo(restricao, chave, tetoNormal) {
    const estado = estadoAtributo(restricao, chave);
    if (estado === 'zerado') return 0;
    if (estado === 'aberto') return TETO_ABERTO;
    return tetoNormal;
}

// Teto do clã sozinho (Dom 150 / Padrão 100 / Limitado 80), com tetos especiais
// (ex.: Zen'in sem energia, Energia 10). É a base do salto de ativação.
function tetoDoCla(personagem, chave) {
    const nivel = Clas.nivelDoAtributo(personagem && personagem.cla, chave);
    const tetos = Atributos.teto_nivel || { dom: 150, padrao: 100, limitado: 80 };
    let teto = tetos[nivel] !== undefined ? tetos[nivel] : tetos.padrao;
    const especial = Clas.tetoEspecial(personagem && personagem.cla, chave);
    if (Number.isFinite(especial)) teto = Math.min(teto, especial);
    return teto;
}

// Valor para o qual um atributo ABERTO salta na ativação: teto do clã +25%,
// arredondado para baixo (150 → 187; 100 → 125; 80 → 100), limitado a 300.
function valorDeAtivacao(personagem, chave) {
    return Math.min(TETO_ABERTO, Math.floor(tetoDoCla(personagem, chave) * (1 + BONUS_ATIVACAO)));
}

// Confere os requisitos atuais. Devolve [{ chave, operador, valor, texto, atual, ok }].
function avaliarRequisitos(personagem, restricao) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    const atributos = (personagem && personagem.atributos) || {};
    if (!r) return [];
    return (r.requisitos || []).map(req => {
        const atual = Number(atributos[req.chave]) || 0;
        const ok = req.operador === '<' ? atual < req.valor : atual >= req.valor;
        return { ...req, atual, ok };
    });
}

function podeAtivar(personagem, restricao) {
    const requisitos = avaliarRequisitos(personagem, restricao);
    return { ok: requisitos.length > 0 && requisitos.every(r => r.ok), requisitos };
}

// Aplica a restrição (mutação). Quem chama deve salvar o banco.
// Devolve { restricao, zerados: [{chave, de, para}], saltos: [{chave, de, para}] }.
function aplicar(personagem, restricao) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    if (!r) throw new Error('Restrição Celestial inválida.');
    if (!personagem.atributos || typeof personagem.atributos !== 'object') personagem.atributos = {};

    const zerados = [];
    (r.zera || []).forEach(chave => {
        const antes = Number(personagem.atributos[chave]) || 0;
        personagem.atributos[chave] = 0;
        if (personagem.treino && personagem.treino.xp) delete personagem.treino.xp[chave];
        zerados.push({ chave, de: antes, para: 0 });
    });

    const saltos = [];
    (r.abre || []).forEach(chave => {
        if (BLINDADOS.includes(chave)) return;
        const antes = Number(personagem.atributos[chave]) || 0;
        const alvo = Math.max(antes, valorDeAtivacao(personagem, chave));
        personagem.atributos[chave] = Math.min(TETO_ABERTO, alvo);
        saltos.push({ chave, de: antes, para: personagem.atributos[chave] });
    });

    personagem.restricao = r.id;
    return { restricao: r, zerados, saltos };
}

// Habilidade de duelo bloqueada? As habilidades têm `categoria` em jjk_duelo.js.
function habilidadeBloqueada(restricao, habilidade) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    const categorias = (r && r.perde && r.perde.habilidades) || [];
    return !!habilidade && categorias.includes(habilidade.categoria);
}

// Voto bloqueado? Os votos têm `categoria` em jjk_duelo.js.
function votoBloqueado(restricao, voto) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    const categorias = (r && r.perde && r.perde.votos) || [];
    return !!voto && categorias.includes(voto.categoria);
}

// Ação básica bloqueada (ex.: o Selo Físico não usa o ataque ✨ Técnica).
function acaoBaseBloqueada(restricao, acao) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    const ids = (r && r.perde && r.perde.acoes_base) || [];
    return !!acao && ids.includes(acao.id);
}

function tecnicaBloqueada(restricao) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    return !!(r && r.perde && r.perde.tecnica_herdada);
}

// Uma especialização inteira fica sem habilidades para este personagem?
function caminhoSemHabilidades(restricao, caminho, dadosDuelo) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    if (!r || !dadosDuelo || !dadosDuelo.habilidades) return false;
    const habilidades = dadosDuelo.habilidades[caminho] || [];
    return habilidades.length > 0 && habilidades.every(h => habilidadeBloqueada(r, h));
}

// Atributo que substitui outro em requisitos de missão/prova (ou null).
function substituicao(restricao, chave) {
    const r = typeof restricao === 'string' ? obter(restricao) : restricao;
    return r && r.substituicoes ? (r.substituicoes[chave] || null) : null;
}

module.exports = {
    TETO_ABERTO,
    BONUS_ATIVACAO,
    BLINDADOS,
    restricoes,
    obter,
    ativa,
    estadoAtributo,
    tetoEfetivo,
    tetoDoCla,
    valorDeAtivacao,
    avaliarRequisitos,
    podeAtivar,
    aplicar,
    habilidadeBloqueada,
    votoBloqueado,
    acaoBaseBloqueada,
    tecnicaBloqueada,
    caminhoSemHabilidades,
    substituicao
};
