// modulos/rpg/jogador.js
// Dados do personagem (um por universo), regeneração lazy das energias e
// cálculo de poder. Nada aqui envia mensagem — é só a camada de dados.
//
// Estrutura: db.usuarios[jid].rpg = {
//     universo_atual: null | 1 | 2 | 3,
//     personagens: { "1": {...}, "2": {...}, "3": {...} }
// }
// Usuários criados antes do RPG não têm o campo — garantirRpg() cria na hora (lazy).

const { obterUniverso, normalizarId, ATRIBUTOS } = require('./universos');

// Dia (string) no fuso de Moçambique — mesmo helper do comandos.js, duplicado
// aqui pro módulo ficar independente. Usado pelo teto diário de dedicação.
function obterDataMaputo() {
    return new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Maputo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// Garante o campo rpg do usuário (compatível com usuários antigos).
function garantirRpg(u) {
    if (!u.rpg || typeof u.rpg !== 'object') u.rpg = {};
    if (!u.rpg.personagens || typeof u.rpg.personagens !== 'object') u.rpg.personagens = {};
    if (u.rpg.universo_atual === undefined) u.rpg.universo_atual = null;
    return u.rpg;
}

function obterPersonagem(u, universoId) {
    const id = normalizarId(universoId);
    if (id === null) return null;
    return garantirRpg(u).personagens[String(id)] || null;
}

function temPersonagem(u, universoId) {
    return obterPersonagem(u, universoId) !== null;
}

// Monta um personagem novo (sem gravar em lugar nenhum).
// dados = { nome, idade, sexo } — a validação desses campos é do cadastro.js.
function criarPersonagem(universoId, dados = {}) {
    const uni = obterUniverso(universoId);
    if (!uni) throw new Error(`Universo inválido: ${universoId}`);
    const agora = Date.now();

    const energias = { atualizado_em: agora };
    uni.energias.forEach(e => { energias[e.chave] = e.max; });

    const atributos = {};
    ATRIBUTOS.forEach(a => { atributos[a.chave] = 5; });

    return {
        universo: uni.id,
        nome: dados.nome || 'Sem nome',
        idade: dados.idade !== undefined ? dados.idade : null,
        sexo: dados.sexo || null,
        criado_em: agora,

        caminho: null,          // escolhido DEPOIS do cadastro
        patamar: 0,             // índice crescente (maior = mais forte); o rótulo vem de universos.rotuloPatamar
        maestria: 0,            // digestão (U1), progresso do grau (U2), treino (U3)
        dedicacao: { pontos: 0, hoje: 0, dia: '', streak: 0 },

        energias,
        atributos,
        inventario: {},
        moeda: uni.moeda.inicial || 0,
        rating: 1000,           // rating dos duelos

        missao_ativa: null,
        exploracao_ativa: null,
        pity: {},               // contadores de garantia de drop raro
        stats: { duelos_v: 0, duelos_d: 0, missoes: 0, descobertas: 0 }
    };
}

// Cria e GRAVA o personagem do usuário no universo. Devolve o personagem, ou
// null se ele já tinha um nesse universo (cadastro é único por universo).
// Não chama salvarDB — quem chama decide quando salvar.
function registrarPersonagem(u, universoId, dados) {
    const id = normalizarId(universoId);
    if (id === null) return null;
    const rpg = garantirRpg(u);
    if (rpg.personagens[String(id)]) return null;
    const personagem = criarPersonagem(id, dados);
    rpg.personagens[String(id)] = personagem;
    rpg.universo_atual = id;
    return personagem;
}

// Máximo atual de uma energia (cresce com o patamar).
function maximoEnergia(personagem, chave) {
    const uni = obterUniverso(personagem.universo);
    const def = uni && uni.energias.find(e => e.chave === chave);
    if (!def) return 0;
    return def.max + (personagem.patamar || 0) * (def.max_por_patamar || 0);
}

// Regeneração lazy: calcula quanto recuperou desde a última checagem.
// Chame antes de ler/gastar energia — não existe cron nem setInterval.
function regenerarEnergias(personagem, agora = Date.now()) {
    const uni = obterUniverso(personagem.universo);
    if (!uni) return personagem.energias;

    if (!personagem.energias || typeof personagem.energias !== 'object') {
        personagem.energias = { atualizado_em: agora };
    }
    const en = personagem.energias;
    const minutos = Math.max(0, (agora - (en.atualizado_em || agora)) / 60000);

    uni.energias.forEach(def => {
        const max = maximoEnergia(personagem, def.chave);
        const atual = typeof en[def.chave] === 'number' ? en[def.chave] : max;
        en[def.chave] = Math.min(max, Math.round((atual + minutos * def.regen_min) * 100) / 100);
    });
    en.atualizado_em = agora;
    return en;
}

// Poder = patamar × peso + atributos + maestria + dedicação (base do ranking de Poder).
function calcularPoder(personagem) {
    if (!personagem) return 0;
    const somaAtributos = Object.values(personagem.atributos || {}).reduce((soma, v) => soma + (Number(v) || 0), 0);
    const dedicacao = (personagem.dedicacao && personagem.dedicacao.pontos) || 0;
    return Math.round((personagem.patamar || 0) * 1000 + somaAtributos * 10 + (personagem.maestria || 0) + Math.floor(dedicacao / 10));
}

module.exports = {
    obterDataMaputo, garantirRpg,
    obterPersonagem, temPersonagem, criarPersonagem, registrarPersonagem,
    maximoEnergia, regenerarEnergias, calcularPoder
};
