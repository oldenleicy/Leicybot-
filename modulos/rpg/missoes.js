// modulos/rpg/missoes.js
// !rpg missoes                    → lista as missões disponíveis
// !rpg missao                     → mostra a missão em andamento
// !rpg missao aceitar [n]         → aceita a missão n da lista (gasta energia)
// !rpg missao escolher [n]        → decide como agir e recebe a recompensa
// !rpg missao abandonar           → desiste da missão em andamento (a energia não volta)
//
// Sem sorte: cada missão tem 3 opções (cautela / habilidade / papel). Opções
// com requisito ficam trancadas até o personagem cumprir — o jogador vê o que
// precisa treinar. Recompensa = base × multiplicador da opção.
//
//  • Diárias:  3 por dia, escolhidas por uma "semente" (dia + jogador), sempre as mesmas no dia.
//  • Semanais: cada uma pode ser feita 1× por semana (semana começa na segunda).
//  • História: em cadeia — a próxima só abre depois de concluir a anterior.
//
// Dados: dados/<universo>_mundo.js (missões) e o módulo de avanço do universo (materiais/papéis).

const Universos = require('./universos');
const Progressao = require('./progressao');
const Jogador = require('./jogador');

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function dadosDoMundo(universoId) {
    const mundo = Universos.carregarDados(universoId, 'mundo');
    const pocoes = Universos.carregarDados(universoId, 'pocoes');
    const lore = Universos.carregarDados(universoId, 'lore');
    if (!mundo || !Array.isArray(mundo.missoes) || !pocoes || !pocoes.ingredientes) return null;
    return { mundo, pocoes, lore };
}

// ── Períodos (dia / semana) ─────────────────────────────────────

// Semana que começa na segunda-feira, calculada pelo dia local de Maputo.
function chaveSemana(ts) {
    const [dd, mm, aaaa] = Progressao.diaMaputo(ts).split('/').map(Number);
    const dias = Math.floor(Date.UTC(aaaa, mm - 1, dd) / 86400000); // 01/01/1970 foi quinta-feira
    return Math.floor((dias + 3) / 7);
}

function garantirMissoes(p) {
    if (!p.missoes || typeof p.missoes !== 'object') p.missoes = {};
    const m = p.missoes;
    if (!Array.isArray(m.feitas_dia)) m.feitas_dia = [];
    if (!Array.isArray(m.feitas_semana)) m.feitas_semana = [];
    if (!Array.isArray(m.historia)) m.historia = [];
    if (typeof m.dia !== 'string') m.dia = '';
    if (typeof m.semana !== 'number') m.semana = -1;
    return m;
}

function atualizarPeriodos(p, agora = Date.now()) {
    const m = garantirMissoes(p);
    const hoje = Progressao.diaMaputo(agora);
    if (m.dia !== hoje) { m.dia = hoje; m.feitas_dia = []; }
    const semana = chaveSemana(agora);
    if (m.semana !== semana) { m.semana = semana; m.feitas_semana = []; }
    return m;
}

// Hash simples e estável (djb2) para a escolha das diárias.
function hash(texto) {
    let h = 5381;
    for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) >>> 0;
    return h;
}

// ── Lista de missões do jogador ─────────────────────────────────

// Devolve [{ numero, missao, estado: 'disponivel' | 'feita' | 'bloqueada' }, ...]
// na ordem: diárias → semanais → história (a próxima da cadeia).
function montarLista(p, sender, mundo, agora = Date.now()) {
    const m = atualizarPeriodos(p, agora);
    const patamar = p.patamar || 0;
    const lista = [];

    const diarias = mundo.missoes
        .filter(x => x.tipo === 'diaria' && x.min_patamar <= patamar)
        .map(x => ({ x, h: hash(`${m.dia}|${sender}|${x.id}`) }))
        .sort((a, b) => a.h - b.h)
        .slice(0, 3)
        .map(o => o.x);
    diarias.forEach(x => lista.push({ missao: x, estado: m.feitas_dia.includes(x.id) ? 'feita' : 'disponivel' }));

    mundo.missoes.filter(x => x.tipo === 'semanal' && x.min_patamar <= patamar)
        .forEach(x => lista.push({ missao: x, estado: m.feitas_semana.includes(x.id) ? 'feita' : 'disponivel' }));

    const cadeia = mundo.missoes.filter(x => x.tipo === 'historia').sort((a, b) => a.ordem - b.ordem);
    const proxima = cadeia.find(x => !m.historia.includes(x.id));
    if (proxima) lista.push({ missao: proxima, estado: patamar >= proxima.min_patamar ? 'disponivel' : 'bloqueada' });

    lista.forEach((item, i) => { item.numero = i + 1; });
    return lista;
}

const ROTULO_TIPO = { diaria: 'diária', semanal: 'semanal', historia: 'história' };

function textoLista(p, lista, universoId, universo) {
    const m = p.missoes;
    let t = '📜 *MISSÕES*\n';
    let secao = '';
    lista.forEach(item => {
        const x = item.missao;
        if (x.tipo !== secao) {
            secao = x.tipo;
            const titulo = { diaria: '☀️ *Diárias* (renovam todo dia)', semanal: '📅 *Semanais* (renovam na segunda)', historia: '📖 *História*' }[x.tipo];
            t += `\n${titulo}\n`;
        }
        let marca = `*${item.numero}.*`;
        let nota = '';
        if (item.estado === 'feita') { marca = '✅'; nota = ' — concluída'; }
        if (item.estado === 'bloqueada') {
            marca = '🔒';
            nota = ` — exige ${Universos.rotuloPatamar(universoId, { patamar: x.min_patamar, caminho: p.caminho })}`;
        }
        t += `${marca} ${x.titulo}${x.tipo === 'historia' ? '' : ` _(${x.categoria})_`}${nota}\n`;
    });
    t += `\n📖 História concluída: ${m.historia.length} capítulo(s)`;
    t += '\n\nPara aceitar: *!rpg missao aceitar [número]*';
    return t;
}

// ── Opções de uma missão ────────────────────────────────────────

// No JJK, os quatro requisitos antigos do motor mostram valores derivados, não os brutos.
// Quando uma Restrição Celestial substitui o atributo exigido, o rótulo avisa.
const rotuloAtributo = (p, chave) => {
    if (Number(p.universo) === 2) {
        const efetiva = Jogador.chaveRequisito(p, chave);
        const derivado = Universos.ATRIBUTOS.find(a => a.chave === efetiva);
        if (derivado) {
            const base = `${derivado.emoji} ${derivado.nome}`;
            return efetiva !== chave ? `${base} (pela restrição)` : base;
        }
    }
    return Jogador.rotuloAtributo(p.universo, chave);
};

// Estado de cada opção para ESTE personagem: { liberada, motivo? }.
function avaliarOpcao(opcao, p) {
    if (opcao.tipo === 'papel') {
        return p.caminho ? { liberada: true } : { liberada: false, motivo: 'exige um caminho (*!rpg caminho*)' };
    }
    if (opcao.req) {
        const atual = Jogador.valorAtributoParaRequisito(p, opcao.req.atributo);
        if (atual < opcao.req.min) {
            return { liberada: false, motivo: `exige ${rotuloAtributo(p, opcao.req.atributo)} ${opcao.req.min} (você: ${atual})` };
        }
    }
    return { liberada: true };
}

function textoOpcao(opcao, p, dados) {
    if (opcao.tipo === 'papel') {
        const papel = dados.pocoes.papeis && p.caminho && dados.pocoes.papeis[p.caminho];
        return `🎭 Agir conforme o seu papel${papel ? `: _${papel}_` : ''}`;
    }
    return opcao.texto;
}

function textoRecompensaOpcao(opcao, universoId) {
    const partes = [`${Math.round(opcao.mult * 100)}% da recompensa`];
    if (opcao.itens) partes.push('itens');
    if (opcao.digestao) partes.push(Number(universoId) === 2 ? `domínio +${opcao.digestao}%` : `digestão +${opcao.digestao}`);
    return partes.join(' · ');
}

function textoDecisao(missao, p, dados) {
    const rotuloTipo = ROTULO_TIPO[missao.tipo];
    const cat = semAcento(missao.categoria) === semAcento(rotuloTipo) ? rotuloTipo : `${rotuloTipo} · ${missao.categoria}`;
    let t = `📜 *${missao.titulo}* _(${cat})_\n\n${missao.cena}\n\n*Como você age?*\n`;
    missao.opcoes.forEach((op, i) => {
        const av = avaliarOpcao(op, p);
        t += `\n*${i + 1}.* ${textoOpcao(op, p, dados)}\n`;
        t += av.liberada ? `   ✅ ${textoRecompensaOpcao(op, p.universo)}\n` : `   🔒 ${av.motivo}\n`;
    });
    t += '\nEscolha com *!rpg missao escolher [número]* · Desistir: *!rpg missao abandonar*';
    return t;
}

// ── Energia ─────────────────────────────────────────────────────

function energiaFaltando(p, universo, custo) {
    const faltas = [];
    Object.keys(custo).forEach(chave => {
        const def = universo.energias.find(e => e.chave === chave);
        const atual = (p.energias && p.energias[chave]) || 0;
        if (atual < custo[chave]) faltas.push(`${def.emoji} ${def.nome}: ${Math.floor(atual)}/${custo[chave]}`);
    });
    return faltas;
}

function custoTexto(universo, custo) {
    return Object.keys(custo).map(chave => {
        const def = universo.energias.find(e => e.chave === chave);
        return `${def.emoji}${custo[chave]}`;
    }).join(' ');
}

// ── Subcomandos ─────────────────────────────────────────────────

async function cmdListar(ctx, dados) {
    const { personagem: p, sender, universo, universoId, responder } = ctx;
    const lista = montarLista(p, sender, dados.mundo);
    return responder(textoLista(p, lista, universoId, universo));
}

async function cmdAceitar(ctx, args, dados) {
    const { personagem: p, sender, universo, db, salvarDB, responder } = ctx;
    const agora = Date.now();

    if (Progressao.semControle(p, agora) > 0) return responder(Progressao.avisoSemControle(p, agora));

    if (p.missao_ativa) {
        const ativa = dados.mundo.missoes.find(x => x.id === p.missao_ativa.id);
        if (ativa) return responder(`📜 Você já está numa missão: *${ativa.titulo}*.\n\nDecida com *!rpg missao escolher [número]* ou desista com *!rpg missao abandonar*.`);
        p.missao_ativa = null; // missão removida dos dados
    }

    const numero = parseInt(args[0], 10);
    if (!numero) return responder('❓ Diga o número da missão: *!rpg missao aceitar [número]*. Veja a lista em *!rpg missoes*.');

    const lista = montarLista(p, sender, dados.mundo, agora);
    const item = lista.find(i => i.numero === numero);
    if (!item) return responder('❓ Não existe missão com esse número. Veja a lista em *!rpg missoes*.');
    if (item.estado === 'feita') return responder('✅ Você já concluiu essa missão neste período.');
    if (item.estado === 'bloqueada') {
        return responder(`🔒 Essa missão exige *${Universos.rotuloPatamar(ctx.universoId, { patamar: item.missao.min_patamar, caminho: p.caminho })}*.`);
    }

    const x = item.missao;
    const faltas = energiaFaltando(p, universo, x.custo);
    if (faltas.length) {
        return responder(`😮‍💨 Você não tem energia para essa missão (custo ${custoTexto(universo, x.custo)}).\n${faltas.join('\n')}\n\nDescanse um pouco — as energias voltam com o tempo.`);
    }

    Object.keys(x.custo).forEach(chave => {
        p.energias[chave] = Math.max(0, Math.round(((p.energias[chave] || 0) - x.custo[chave]) * 100) / 100);
    });
    p.missao_ativa = { id: x.id, aceita_em: agora };
    salvarDB(db);
    return responder(`${textoDecisao(x, p, dados)}\n\n_Custo pago: ${custoTexto(universo, x.custo)}_`);
}

async function cmdMostrar(ctx, dados) {
    const { personagem: p, responder } = ctx;
    if (!p.missao_ativa) return responder('📜 Você não tem nenhuma missão em andamento. Veja as disponíveis em *!rpg missoes*.');
    const x = dados.mundo.missoes.find(m => m.id === p.missao_ativa.id);
    if (!x) { p.missao_ativa = null; ctx.salvarDB(ctx.db); return responder('🌫️ Essa missão não existe mais e foi cancelada.'); }
    return responder(textoDecisao(x, p, dados));
}

async function cmdAbandonar(ctx, dados) {
    const { personagem: p, db, salvarDB, responder } = ctx;
    if (!p.missao_ativa) return responder('📜 Você não tem nenhuma missão em andamento.');
    const x = dados.mundo.missoes.find(m => m.id === p.missao_ativa.id);
    p.missao_ativa = null;
    salvarDB(db);
    return responder(`🚪 Você desistiu${x ? ` de *${x.titulo}*` : ' da missão'}. A energia gasta não volta, mas a missão continua disponível.`);
}

async function cmdEscolher(ctx, args, dados) {
    const { personagem: p, universo, db, salvarDB, responder } = ctx;
    const agora = Date.now();

    if (!p.missao_ativa) return responder('📜 Você não tem nenhuma missão em andamento. Aceite uma com *!rpg missao aceitar [número]*.');
    const x = dados.mundo.missoes.find(m => m.id === p.missao_ativa.id);
    if (!x) { p.missao_ativa = null; salvarDB(db); return responder('🌫️ Essa missão não existe mais e foi cancelada.'); }

    const n = parseInt(args[0], 10);
    const opcao = n ? x.opcoes[n - 1] : null;
    if (!opcao) return responder(`❓ Escolha uma opção de 1 a ${x.opcoes.length}: *!rpg missao escolher [número]*.`);

    const av = avaliarOpcao(opcao, p);
    if (!av.liberada) return responder(`🔒 Essa opção está trancada: ${av.motivo}.\nEscolha outra ou treine e volte depois.`);

    // ── recompensas ──
    const m = atualizarPeriodos(p, agora);
    const moeda = Math.round(x.base.moeda * opcao.mult);
    const dedPedida = Math.round(x.base.ded * opcao.mult);
    const ganhos = {};
    const exorcismoConcluido = !!x.exorcismo && opcao.exorcismo !== false;
    if (opcao.itens && x.base.itens) Object.keys(x.base.itens).forEach(id => { ganhos[id] = (ganhos[id] || 0) + x.base.itens[id]; });
    let principalId = null;
    if (x.base.principal && opcao.principal !== false && opcao.itens && p.caminho) {
        const id = `${p.caminho}_t${x.tier}`;
        if (dados.pocoes.ingredientes[id]) { principalId = id; ganhos[id] = (ganhos[id] || 0) + 1; }
    }

    p.moeda = (p.moeda || 0) + moeda;
    const ded = Progressao.registrarDedicacao(p, dedPedida, agora);
    Object.keys(ganhos).forEach(id => { p.inventario[id] = (p.inventario[id] || 0) + ganhos[id]; });
    let digestaoSubiu = 0;
    if (opcao.digestao && p.caminho) digestaoSubiu = Progressao.adicionarDigestao(p, opcao.digestao);

    if (exorcismoConcluido) {
        p.exorcismos_concluidos = (p.exorcismos_concluidos || 0) + 1;
        if (!p.stats || typeof p.stats !== 'object') p.stats = {};
        p.stats.exorcismos = (p.stats.exorcismos || 0) + 1;
    }

    if (x.tipo === 'diaria') m.feitas_dia.push(x.id);
    else if (x.tipo === 'semanal') m.feitas_semana.push(x.id);
    else if (!m.historia.includes(x.id)) m.historia.push(x.id);
    p.missao_ativa = null;
    p.stats.missoes = (p.stats.missoes || 0) + 1;
    ctx._eventoPresenca = 'missao_concluida';
    salvarDB(db);

    const linhasItens = Object.keys(ganhos).map(id => {
        const ing = dados.pocoes.ingredientes[id];
        return `${ing && ing.tipo === 'principal' ? '🌟' : '▫️'} ${ing ? ing.nome : id} ×${ganhos[id]}`;
    });

    let t = `✅ *MISSÃO CONCLUÍDA — ${x.titulo}*\n\n`;
    if (opcao.tipo === 'papel') {
        const papel = dados.pocoes.papeis && dados.pocoes.papeis[p.caminho];
        t += `🎭 Você agiu conforme o seu papel${papel ? `:\n_${papel}_` : '.'}\n\n`;
    }
    t += `➔ ${universo.moeda.emoji} +${moeda} ${universo.moeda.nome} · 🔥 Dedicação +${ded}\n`;
    if (exorcismoConcluido) t += `➔ 👻 Exorcismos concluídos: ${p.exorcismos_concluidos}\n`;
    if (digestaoSubiu > 0) t += Number(ctx.universoId) === 2
        ? `➔ 🧿 Domínio da técnica +${digestaoSubiu}% (agora ${p.maestria}%)\n`
        : `➔ 🧪 Digestão +${digestaoSubiu}% (agora ${p.maestria}%)\n`;
    if (linhasItens.length) t += `\n${linhasItens.join('\n')}\n`;
    if (principalId) t += Number(ctx.universoId) === 2
        ? '\n✨ Um material da sua especialização foi a recompensa!'
        : '\n✨ O ingrediente principal do seu caminho foi a recompensa!';
    if (ded < dedPedida) t += '\n😮‍💨 Limite diário de dedicação atingido: parte da dedicação foi perdida.';
    return responder(t.trim());
}

// ── Ponto de entrada (contrato do index.js) ─────────────────────

async function executar(ctx, sub, args) {
    const dados = dadosDoMundo(ctx.universoId);
    if (!dados) {
        return ctx.responder(`🚧 As missões de ${ctx.universo.emoji} *${ctx.universo.nome}* ainda estão sendo preparadas.`);
    }
    garantirMissoes(ctx.personagem);

    if (sub === 'missoes') return cmdListar(ctx, dados);

    // sub === 'missao'
    const acao = semAcento(args[0]);
    const resto = args.slice(1);
    if (!acao) return cmdMostrar(ctx, dados);
    if (acao === 'aceitar') return cmdAceitar(ctx, resto, dados);
    if (acao === 'escolher') return cmdEscolher(ctx, resto, dados);
    if (acao === 'abandonar' || acao === 'desistir') return cmdAbandonar(ctx, dados);
    if (acao === 'lista' || acao === 'listar') return cmdListar(ctx, dados);
    return ctx.responder('❓ Use *!rpg missoes* para ver a lista, *!rpg missao aceitar [n]*, *!rpg missao escolher [n]* ou *!rpg missao abandonar*.');
}

module.exports = { executar, montarLista, chaveSemana };
