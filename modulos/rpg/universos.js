// modulos/rpg/universos.js
// Registro dos universos do modo RPG + liga/desliga por grupo.
//
// Aqui vive só o que é LEVE e compartilhado (nome, moeda, energias, rótulos).
// O conteúdo pesado de cada universo (lore, caminhos, missões...) fica em
// ./dados/*.js e é carregado sob demanda por carregarDados().
//
// Estado por grupo: db.grupos[grupoId].rpg = { universos_on: [1, 3] }
// Padrão: tudo DESLIGADO — o adm liga com !universo 1 on.

// Atributos comuns aos três universos (o motor de duelo e a progressão usam estas chaves).
const ATRIBUTOS = [
    { chave: 'forca',     nome: 'Força',     emoji: '💪' },
    { chave: 'agilidade', nome: 'Agilidade', emoji: '⚡' },
    { chave: 'mente',     nome: 'Mente',     emoji: '📚' },
    { chave: 'espirito',  nome: 'Espírito',  emoji: '🌟' }
];

// Chaves de energia são iguais nos três universos (vit / esp / san); só o nome
// e o significado mudam. regen_min = pontos recuperados por minuto (lazy, sem cron).
// max_por_patamar = quanto o máximo cresce a cada patamar conquistado.
const UNIVERSOS = {
    1: {
        id: 1,
        chave: 'lotm',
        nome: 'Lord of the Mysteries',
        emoji: '🔮',
        resumo: 'Um mundo de segredos, poções e Caminhos Beyonder, onde cada passo de poder cobra um preço da sanidade.',
        nome_patamar: 'Sequência',
        progressao: 'Sequência 9 → 0',
        moeda: { nome: 'Soli', emoji: '🥈', inicial: 50 },
        energias: [
            { chave: 'vit', nome: 'Vitalidade',      emoji: '❤️', max: 100, regen_min: 0.5,  max_por_patamar: 10 },
            { chave: 'esp', nome: 'Espiritualidade', emoji: '✨', max: 100, regen_min: 1,    max_por_patamar: 15 },
            { chave: 'san', nome: 'Sanidade',        emoji: '🧠', max: 100, regen_min: 0.25, max_por_patamar: 5 }
        ],
        arquivo_lore: 'lotm_lore',
        arquivo_mundo: 'lotm_mundo',
        arquivo_pocoes: 'lotm_pocoes',   // fórmulas e requisitos de avanço do universo 1
        arquivo_duelo: 'lotm_duelo',     // habilidades e vantagens entre caminhos nos duelos
        // patamar 0 = Sequência 9 (a mais fraca) ... patamar 9 = Sequência 0
        rotuloPatamar: (p) => `Sequência ${Math.max(0, 9 - (p.patamar || 0))}`
    },
    2: {
        id: 2,
        chave: 'jjk',
        nome: 'Jujutsu Kaisen',
        emoji: '🌀',
        resumo: 'Maldições nascem do medo humano. Feiticeiros as exorcizam com energia amaldiçoada, técnicas inatas e votos vinculantes.',
        nome_patamar: 'Grau',
        progressao: 'Grau 4 → Grau Especial',
        moeda: { nome: 'Iene', emoji: '💴', inicial: 50 },
        energias: [
            { chave: 'vit', nome: 'Vitalidade',          emoji: '❤️', max: 100, regen_min: 0.5,  max_por_patamar: 10 },
            { chave: 'esp', nome: 'Energia Amaldiçoada', emoji: '🌀', max: 100, regen_min: 1,    max_por_patamar: 15 },
            { chave: 'san', nome: 'Foco',                emoji: '🎯', max: 100, regen_min: 0.25, max_por_patamar: 5 }
        ],
        arquivo_lore: 'jjk_lore',
        arquivo_mundo: 'jjk_mundo',
        arquivo_duelo: 'jjk_duelo',
        arquivo_pocoes: 'jjk_graus',      // materiais e fórmulas de promoção, reaproveitando o contrato do inventário
        atributos_ampliados: true,        // 13 atributos (escala 0–300); os 4 básicos do motor viram derivados
        arquivo_atributos: 'jjk_atributos',
        rotuloPatamar: (p) => ['Grau 4', 'Grau 3', 'Grau 2', 'Grau 1', 'Grau Especial'][Math.min(p.patamar || 0, 4)]
    },
    3: {
        id: 3,
        chave: 'ds',
        nome: 'Demon Slayer',
        emoji: '🗡️',
        resumo: 'Humanos contra oni numa era de noites perigosas. Caçadores dominam respirações; oni se escondem do sol.',
        nome_patamar: 'Patente',
        progressao: 'Humano → Caçador (até Hashira) ou Oni (até as Luas)',
        moeda: { nome: 'Sen', emoji: '🏮', inicial: 50 },
        energias: [
            { chave: 'vit', nome: 'Vitalidade',   emoji: '❤️', max: 100, regen_min: 0.5,  max_por_patamar: 10 },
            { chave: 'esp', nome: 'Fôlego',       emoji: '🌬️', max: 100, regen_min: 1,    max_por_patamar: 15 },
            { chave: 'san', nome: 'Determinação', emoji: '🔥', max: 100, regen_min: 0.25, max_por_patamar: 5 }
        ],
        arquivo_lore: 'ds_lore',
        arquivo_mundo: 'ds_mundo',
        // Todos começam Humanos (sem caminho). Depois do treino inicial o jogador
        // escolhe 'cacador' ou 'oni' (ids de caminho). A Entrega 8 pode refinar estes rótulos.
        rotuloPatamar: (p) => {
            const n = p.patamar || 0;
            if (!p.caminho) return 'Humano';
            if (p.caminho === 'cacador') {
                const patentes = ['Mizunoto', 'Mizunoe', 'Kanoto', 'Kanoe', 'Tsuchinoto', 'Tsuchinoe', 'Hinoto', 'Hinoe', 'Kinoto', 'Kinoe', 'Hashira'];
                return patentes[Math.min(n, patentes.length - 1)];
            }
            if (p.caminho === 'oni') {
                const estagios = ['Oni Desperto', 'Oni', 'Oni Veterano', 'Lua Inferior', 'Lua Superior'];
                return estagios[Math.min(n, estagios.length - 1)];
            }
            return `Patente ${n}`;
        }
    }
};

// ── Consulta ────────────────────────────────────────────────────

// Aceita 1, "1", "u1"... e devolve o id numérico (1..3) ou null.
function normalizarId(valor) {
    if (valor === undefined || valor === null) return null;
    const texto = String(valor).trim().replace(/^u/i, '');
    if (!/^\d+$/.test(texto)) return null;
    const n = parseInt(texto, 10);
    return UNIVERSOS[n] ? n : null;
}

function obterUniverso(id) {
    const n = normalizarId(id);
    return n ? UNIVERSOS[n] : null;
}

function listarUniversos() {
    return Object.keys(UNIVERSOS).map(k => UNIVERSOS[k]);
}

function rotuloPatamar(universoId, personagem) {
    const uni = obterUniverso(universoId);
    if (!uni || !personagem) return '—';
    return uni.rotuloPatamar(personagem);
}

// ── Liga/desliga por grupo ──────────────────────────────────────

// Devolve o sub-objeto rpg do grupo (criando o campo se preciso) ou null se o
// grupo ainda não existe no db. Quem cria db.grupos[x] com os campos padrão é o
// comandos.js (roda antes de qualquer módulo) — aqui nunca criamos o grupo, pra
// não gerar um registro incompleto que impediria o comandos.js de preencher os padrões.
function configRpgGrupo(db, grupoId) {
    const g = db && db.grupos && db.grupos[grupoId];
    if (!g) return null;
    if (!g.rpg || typeof g.rpg !== 'object') g.rpg = {};
    if (!Array.isArray(g.rpg.universos_on)) g.rpg.universos_on = [];
    return g.rpg;
}

// Ids dos universos ligados no grupo, em ordem crescente.
function universosLigados(db, grupoId) {
    const cfg = configRpgGrupo(db, grupoId);
    if (!cfg) return [];
    return cfg.universos_on
        .map(normalizarId)
        .filter(n => n !== null)
        .filter((n, i, arr) => arr.indexOf(n) === i)
        .sort((a, b) => a - b);
}

function universoLigado(db, grupoId, id) {
    const n = normalizarId(id);
    return n !== null && universosLigados(db, grupoId).includes(n);
}

// Liga ou desliga um universo no grupo.
// Retorna { ok, mudou } — mudou=false se já estava no estado pedido.
function definirUniverso(db, grupoId, id, ligado) {
    const n = normalizarId(id);
    const cfg = configRpgGrupo(db, grupoId);
    if (n === null || !cfg) return { ok: false, mudou: false };
    const estavaLigado = universosLigados(db, grupoId).includes(n);
    if (estavaLigado === !!ligado) return { ok: true, mudou: false };
    const outros = universosLigados(db, grupoId).filter(x => x !== n);
    cfg.universos_on = ligado ? [...outros, n].sort((a, b) => a - b) : outros;
    return { ok: true, mudou: true };
}

// ── Conteúdo pesado (lore, mundo) — carregado sob demanda ───────

const cacheDados = new Map();

// Carrega ./dados/<arquivo> do universo. tipo = 'lore' | 'mundo' | 'pocoes' | 'duelo'
// (lê o campo arquivo_<tipo> do universo). Devolve null se o universo não tem
// esse tipo de dado ou se o arquivo ainda não existe (as entregas vão criando um a um).
function carregarDados(id, tipo = 'lore') {
    const uni = obterUniverso(id);
    if (!uni) return null;
    const nome = uni[`arquivo_${tipo}`];
    if (!nome) return null;
    const chaveCache = `${uni.id}:${tipo}`;
    if (cacheDados.has(chaveCache)) return cacheDados.get(chaveCache);

    let dados = null;
    try {
        dados = require(`./dados/${nome}`);
    } catch (e) {
        const primeiraLinha = String((e && e.message) || '').split('\n')[0];
        const arquivoAusente = e && e.code === 'MODULE_NOT_FOUND' && primeiraLinha.includes(`./dados/${nome}`);
        if (!arquivoAusente) console.error(`[RPG] Erro ao carregar dados/${nome}:`, (e && e.message) || e);
    }
    cacheDados.set(chaveCache, dados);
    return dados;
}

// ── Atributos do universo ───────────────────────────────────────
// Universos clássicos: os 4 atributos de ATRIBUTOS. Universos com `atributos_ampliados`
// (Jujutsu Kaisen): a lista completa de dados/<universo>_atributos.js.

function universoAmpliado(id) {
    const uni = obterUniverso(id);
    return !!(uni && uni.atributos_ampliados);
}

function listaAtributos(id) {
    if (universoAmpliado(id)) {
        const dados = carregarDados(id, 'atributos');
        if (dados && Array.isArray(dados.atributos) && dados.atributos.length) return dados.atributos;
    }
    return ATRIBUTOS;
}

function normalizarTextoAtributo(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Acha o atributo pelo id, pelo nome completo ou por um apelido (ex.: "controle de energia",
// "controle_corporal", "ea"). Devolve a chave ou null. Texto ambíguo (ex.: "controle") devolve null.
function acharAtributo(id, texto) {
    const t = normalizarTextoAtributo(texto);
    if (!t) return null;
    const achado = listaAtributos(id).find(a => {
        const nomes = [a.chave, a.nome].concat(a.alias || []).map(normalizarTextoAtributo);
        return nomes.includes(t);
    });
    return achado ? achado.chave : null;
}

module.exports = {
    ATRIBUTOS, UNIVERSOS,
    universoAmpliado, listaAtributos, acharAtributo,
    normalizarId, obterUniverso, listarUniversos, rotuloPatamar,
    configRpgGrupo, universosLigados, universoLigado, definirUniverso,
    carregarDados
};
