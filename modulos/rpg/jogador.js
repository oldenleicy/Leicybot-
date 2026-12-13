// modulos/rpg/jogador.js
// Dados do personagem (um por universo), regeneração lazy das energias e
// cálculo de poder. Nada aqui envia mensagem — é só a camada de dados.
//
// Estrutura: db.usuarios[jid].rpg = {
//     universo_atual: null | 1 | 2 | 3,
//     personagens: { "1": {...}, "2": {...}, "3": {...} }
// }
// Usuários criados antes do RPG não têm o campo — garantirRpg() cria na hora (lazy).

const { obterUniverso, normalizarId, ATRIBUTOS, carregarDados, listaAtributos } = require('./universos');
const DadosClas = require('./dados/jjk_clas');
const Restricoes = require('./dados/jjk_restricoes');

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

function garantirNpc(p) {
    if (!p || typeof p !== 'object') return p;
    if (!p.npc || typeof p.npc !== 'object') {
        p.npc = { ultimo_acao_ts: 0, ultimo_acao_grupo: null, ultimo_contato_ts: 0, contagem_dia: 0, dia_contagem: '', ultimo_gatilho: null, cooldowns: {}, convite: null };
    }
    const n = p.npc;
    if (typeof n.ultimo_acao_ts !== 'number') n.ultimo_acao_ts = 0;
    if (n.ultimo_acao_grupo === undefined) n.ultimo_acao_grupo = null;
    if (typeof n.ultimo_contato_ts !== 'number') n.ultimo_contato_ts = 0;
    if (typeof n.contagem_dia !== 'number') n.contagem_dia = 0;
    if (typeof n.dia_contagem !== 'string') n.dia_contagem = '';
    if (n.ultimo_gatilho === undefined) n.ultimo_gatilho = null;
    if (!n.cooldowns || typeof n.cooldowns !== 'object') n.cooldowns = {};
    if (n.convite === undefined) n.convite = null;
    if (p.mentor === undefined) p.mentor = null;
    return p;
}

function obterPersonagem(u, universoId) {
    const id = normalizarId(universoId);
    if (id === null) return null;
    const p = garantirRpg(u).personagens[String(id)] || null;
    if (p) garantirNpc(p);
    return p;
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

    // Universos clássicos: 4 atributos (5 cada). No Universo 2, o clã define
    // a base dos 13 atributos; cadastro antigo/sem clã mantém a base provisória.
    const dadosAtributos = uni.atributos_ampliados ? carregarDados(uni.id, 'atributos') : null;
    const baseInicial = dadosAtributos && typeof dadosAtributos.base_inicial === 'number' ? dadosAtributos.base_inicial : 5;
    const atributos = {};
    const cla = uni.id === 2 && dados.cla ? DadosClas.obterCla(dados.cla) : null;
    if (uni.id === 2 && dados.cla && !cla) throw new Error(`Clã inválido: ${dados.cla}`);
    if (cla) {
        Object.assign(atributos, DadosClas.atributosIniciais(cla.id, listaAtributos(uni.id).map(a => a.chave)));
    } else {
        listaAtributos(uni.id).forEach(a => { atributos[a.chave] = baseInicial; });
    }

    return {
        universo: uni.id,
        nome: dados.nome || 'Sem nome',
        idade: dados.idade !== undefined ? dados.idade : null,
        sexo: dados.sexo || null,
        ...(cla ? { cla: cla.id, tecnica_herdada: cla.tecnica_herdada } : {}),
        criado_em: agora,

        caminho: null,          // escolhido DEPOIS do cadastro
        patamar: 0,             // índice crescente (maior = mais forte); o rótulo vem de universos.rotuloPatamar
        maestria: 0,            // digestão (U1), progresso do grau (U2), treino (U3)
        voto: null,             // id do Voto Vinculante assumido (universo 2)
        restricao: null,        // 'selo_fisico' | 'selo_espiritual' (universo 2, permanente)
        dedicacao: { pontos: 0, hoje: 0, dia: '', streak: 0 },

        energias,
        atributos,
        inventario: {},
        moeda: uni.moeda.inicial || 0,
        rating: 1000,           // rating dos duelos

        missao_ativa: null,
        exploracao_ativa: null,
        pity: {},               // contadores de garantia de drop raro
        stats: { duelos_v: 0, duelos_d: 0, missoes: 0, descobertas: 0 },

        mentor: null,           // id do NPC mentor (ou null)
        npc: {                  // estado NPC (compacto; sem texto de conversa longo)
            ultimo_acao_ts: 0,
            ultimo_acao_grupo: null,
            ultimo_contato_ts: 0,
            contagem_dia: 0,
            dia_contagem: '',
            ultimo_gatilho: null,
            cooldowns: {},      // { [npcId]: { recusa_ate, negativa_ate } }
            convite: null       // { npcId, motivo, criado_em, expira_em, compat } | null
        }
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

// ── Atributos ampliados (universo 2) ────────────────────────────
// Universos clássicos devolvem os 4 atributos como estão. No universo 2 o motor continua
// enxergando 4 atributos "básicos", calculados a partir dos 13 (ver dados/jjk_atributos.js).

// Conteúdo de dados/<universo>_atributos.js, ou null se o universo não usa atributos ampliados.
function dadosAtributos(universoId) {
    const uni = obterUniverso(universoId);
    return uni && uni.atributos_ampliados ? carregarDados(uni.id, 'atributos') : null;
}

const numero = (v) => Number(v) || 0;

// Os 4 básicos (forca, agilidade, mente, espirito) que combate e exploração usam.
function atributosBasicos(personagem) {
    const a = (personagem && personagem.atributos) || {};
    const dados = personagem ? dadosAtributos(personagem.universo) : null;
    if (!dados) {
        return { forca: numero(a.forca), agilidade: numero(a.agilidade), mente: numero(a.mente), espirito: numero(a.espirito) };
    }
    const basicos = {};
    Object.keys(dados.derivados).forEach(chave => {
        const pesos = dados.derivados[chave];
        const total = Object.keys(pesos).reduce((s, k) => s + pesos[k] * numero(a[k]), 0);
        const somaPesos = Object.keys(pesos).reduce((s, k) => s + pesos[k], 0);
        basicos[chave] = Math.round(total / somaPesos / (dados.divisor || 1));
    });
    return basicos;
}

// Valor de um atributo para requisitos: o bruto, quando a chave existe no personagem
// (ex.: forca, velocidade), senão o básico derivado (ex.: mente, espirito no universo 2).
function valorAtributo(personagem, chave) {
    const a = (personagem && personagem.atributos) || {};
    if (Object.prototype.hasOwnProperty.call(a, chave)) return numero(a[chave]);
    return numero(atributosBasicos(personagem)[chave]);
}

// Requisitos legados de missões/provas usam os 4 derivados no JJK; os demais
// atributos continuam consultando o valor bruto. Os universos clássicos não mudam.
//
// Restrições Celestiais: quando um atributo zerado seria exigido, a restrição
// define um substituto (ex.: Selo Físico lê o Espírito pela Força). Assim missões
// e exames continuam possíveis sem ignorar o custo da escolha.
function chaveRequisito(personagem, chave) {
    if (!personagem || Number(personagem.universo) !== 2) return chave;
    const restricao = Restricoes.ativa(personagem);
    return Restricoes.substituicao(restricao, chave) || chave;
}

function valorAtributoParaRequisito(personagem, chave) {
    if (personagem && Number(personagem.universo) === 2) {
        const derivados = atributosBasicos(personagem);
        const efetiva = chaveRequisito(personagem, chave);
        if (Object.prototype.hasOwnProperty.call(derivados, efetiva)) return numero(derivados[efetiva]);
    }
    return valorAtributo(personagem, chave);
}

// Definição do atributo no universo: { chave, nome, emoji, ... } ou null.
function defAtributo(universoId, chave) {
    return listaAtributos(universoId).find(a => a.chave === chave)
        || ATRIBUTOS.find(a => a.chave === chave)
        || null;
}

function rotuloAtributo(universoId, chave) {
    const def = defAtributo(universoId, chave);
    return def ? `${def.emoji} ${def.nome}` : String(chave);
}

// Soma usada na eficiência de exploração e no Poder. Universos clássicos: soma dos 4 atributos.
// Universo 2: soma dos 13 brutos ÷ soma_divisor (mantém a mesma ordem de grandeza).
function somaAtributos(personagem) {
    const soma = Object.values((personagem && personagem.atributos) || {}).reduce((s, v) => s + numero(v), 0);
    const dados = personagem ? dadosAtributos(personagem.universo) : null;
    return dados ? soma / (dados.soma_divisor || 1) : soma;
}

// Teto atual de um atributo bruto (universo 2): o menor entre o teto do grau e o do nível no clã.
// Devolve null nos universos clássicos (quem chama usa a regra antiga).
// Com Restrição Celestial ativa, atributos zerados vão a 0, abertos vão a 300 e
// os blindados continuam no teto normal.
function tetoAtributo(personagem, chave) {
    const dados = personagem ? dadosAtributos(personagem.universo) : null;
    if (!dados) return null;
    const tetosGrau = dados.teto_por_grau;
    const doGrau = tetosGrau[Math.min(personagem.patamar || 0, tetosGrau.length - 1)];
    const nivel = typeof dados.nivelDoAtributo === 'function' ? dados.nivelDoAtributo(personagem, chave) : 'padrao';
    const doNivel = dados.teto_nivel[nivel] !== undefined ? dados.teto_nivel[nivel] : dados.teto_nivel.padrao;
    const especial = typeof dados.tetoEspecial === 'function' ? dados.tetoEspecial(personagem, chave) : null;
    const normal = Math.min(doGrau, doNivel, Number.isFinite(especial) ? especial : Infinity);
    return Restricoes.tetoEfetivo(Restricoes.ativa(personagem), chave, normal);
}

// A restrição ativa, se houver (universo 2).
function restricaoAtiva(personagem) {
    return Restricoes.ativa(personagem);
}

// Atributo zerado e travado pela restrição?
function atributoBloqueado(personagem, chave) {
    return Restricoes.estadoAtributo(Restricoes.ativa(personagem), chave) === 'zerado';
}

// XP de treino para subir 1 ponto, partindo do valor atual (universo 2). null nos clássicos.
function custoAtributo(personagem, valor) {
    const dados = personagem ? dadosAtributos(personagem.universo) : null;
    if (!dados) return null;
    return Math.ceil(dados.custo.base + dados.custo.por_ponto * numero(valor));
}

// Chave BRUTA que recebe um bônus dado a um atributo básico (ex.: "mente" → "intelecto" no universo 2).
function chaveBonus(personagem, chaveBasica) {
    const dados = personagem ? dadosAtributos(personagem.universo) : null;
    return dados && dados.principal_para_bruto && dados.principal_para_bruto[chaveBasica]
        ? dados.principal_para_bruto[chaveBasica] : chaveBasica;
}

// Poder = patamar × peso + atributos + maestria + dedicação (base do ranking de Poder).
function calcularPoder(personagem) {
    if (!personagem) return 0;
    const somaAtributosPoder = somaAtributos(personagem);
    const dedicacao = (personagem.dedicacao && personagem.dedicacao.pontos) || 0;
    return Math.round((personagem.patamar || 0) * 1000 + somaAtributosPoder * 10 + (personagem.maestria || 0) + Math.floor(dedicacao / 10));
}

module.exports = {
    obterDataMaputo, garantirRpg, garantirNpc,
    obterPersonagem, temPersonagem, criarPersonagem, registrarPersonagem,
    maximoEnergia, regenerarEnergias, calcularPoder,
    dadosAtributos, atributosBasicos, valorAtributo, valorAtributoParaRequisito, chaveRequisito,
    defAtributo, rotuloAtributo,
    somaAtributos, tetoAtributo, custoAtributo, chaveBonus,
    restricaoAtiva, atributoBloqueado
};
