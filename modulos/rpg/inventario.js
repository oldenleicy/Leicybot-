// modulos/rpg/inventario.js
// !rpg inventario              → moeda, ingredientes e consumíveis do personagem
// !rpg usar [item] [qtd]       → usa um consumível (número da lista, id ou nome)
// !rpg loja                    → itens à venda
// !rpg comprar [item] [qtd]    → compra um item da loja
//
// Itens ficam em personagem.inventario ({ [id]: quantidade }). Os ingredientes
// de avanço vêm do módulo de progressão de cada universo; consumíveis, dos dados do mundo.
// A loja NÃO vende esses materiais: eles vêm de exploração e missões, para a evolução
// depender de desempenho e dedicação.

const Universos = require('./universos');
const Jogador = require('./jogador');
const Progressao = require('./progressao');

const MAX_COMPRA = 20;

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function dadosDoMundo(universoId) {
    const mundo = Universos.carregarDados(universoId, 'mundo');
    const pocoes = Universos.carregarDados(universoId, 'pocoes');
    if (!mundo || !mundo.itens || !pocoes || !pocoes.ingredientes) return null;
    return { mundo, pocoes };
}

// Procura um item numa lista [{ id, nome }] por número, id, nome (inteiro ou parte) ou palavras soltas do nome.
function acharItem(texto, lista) {
    const t = semAcento(texto);
    if (!t) return null;
    if (/^\d+$/.test(t)) return lista[parseInt(t, 10) - 1] || null;
    const palavras = t.split(/\s+/);
    return lista.find(i => i.id === t)
        || lista.find(i => semAcento(i.nome) === t)
        || lista.find(i => semAcento(i.nome).includes(t))
        || lista.find(i => palavras.every(w => semAcento(i.nome).includes(w)))   // "selo purificacao" acha "Selo de Purificação"
        || null;
}

// Separa o último argumento numérico (quantidade) do resto, que é o nome do item.
function separarQuantidade(args) {
    const copia = [...args];
    let qtd = 1;
    if (copia.length > 1 && /^\d+$/.test(copia[copia.length - 1])) qtd = parseInt(copia.pop(), 10);
    return { nome: copia.join(' '), qtd: Math.max(1, qtd) };
}

function itensDoJogador(p, dados) {
    return Object.keys(dados.mundo.itens)
        .filter(id => (p.inventario[id] || 0) > 0)
        .map(id => ({ id, ...dados.mundo.itens[id], qtd: p.inventario[id] }));
}

function consumiveisDoJogador(p, dados) {
    return itensDoJogador(p, dados).filter(i => i.tipo !== 'arma' && i.tipo !== 'equipamento');
}

function lojaDoUniverso(dados) {
    return Object.keys(dados.mundo.itens).map(id => ({ id, ...dados.mundo.itens[id] }));
}

// ── !rpg inventario ─────────────────────────────────────────────

async function cmdInventario(ctx, dados) {
    const { personagem: p, universo, responder } = ctx;
    const tituloMateriais = universo.id === 2 ? 'Materiais de avanço' : 'Ingredientes';
    let t = `🎒 *INVENTÁRIO — ${p.nome}*\n${universo.moeda.emoji} *${universo.moeda.nome}:* ${p.moeda || 0}\n`;

    const ingredientes = Object.keys(p.inventario)
        .filter(id => dados.pocoes.ingredientes[id] && p.inventario[id] > 0)
        .map(id => ({ id, ...dados.pocoes.ingredientes[id], qtd: p.inventario[id] }))
        .sort((a, b) => a.tier - b.tier || (a.tipo === 'principal' ? -1 : 1) - (b.tipo === 'principal' ? -1 : 1) || a.nome.localeCompare(b.nome));

    t += `\n🌿 *${tituloMateriais}*\n`;
    if (!ingredientes.length) t += `_nenhum ainda — explore (*!rpg explorar*) ou faça missões_\n`;
    ingredientes.forEach(i => { t += `${i.tipo === 'principal' ? '🌟' : '▫️'} ${i.nome} ×${i.qtd} _(tier ${i.tier})_\n`; });

    const todosItens = itensDoJogador(p, dados);
    const armas = todosItens.filter(i => i.tipo === 'arma' || i.tipo === 'equipamento');
    const consumiveis = todosItens.filter(i => i.tipo !== 'arma' && i.tipo !== 'equipamento');

    t += '\n🧪 *Consumíveis*\n';
    if (!consumiveis.length) t += '_nenhum — veja a loja em *!rpg loja*_\n';
    consumiveis.forEach((c, i) => { t += `*${i + 1}.* ${c.emoji} ${c.nome} ×${c.qtd} — ${c.desc}\n`; });
    if (consumiveis.length) t += '\nPara usar: *!rpg usar [número ou nome]*\n';

    if (armas.length) {
        t += '\n⚔️ *Armas / Equipamentos*\n';
        armas.forEach((a) => { t += `${a.emoji} ${a.nome} ×${a.qtd} — ${a.desc}\n`; });
    }
    return responder(t.trim());
}

// ── !rpg usar ───────────────────────────────────────────────────

// Aplica UMA unidade do item. Devolve { ok, texto } — ok=false se não teria efeito (nada é gasto).
function aplicarEfeito(p, item, universo) {
    const ef = item.efeito || {};
    if (ef.energia) {
        const chave = Object.keys(ef.energia)[0];
        const def = universo.energias.find(e => e.chave === chave);
        const max = Jogador.maximoEnergia(p, chave);
        const atual = p.energias[chave] || 0;
        if (atual >= max) return { ok: false, texto: `${def.emoji} Sua ${def.nome} já está cheia.` };
        p.energias[chave] = Math.min(max, Math.round((atual + ef.energia[chave]) * 100) / 100);
        return { ok: true, texto: `${def.emoji} ${def.nome}: ${Math.floor(p.energias[chave])}/${max}` };
    }
    if (typeof ef.instabilidade === 'number') {
        const atual = Progressao.sincronizarInstabilidade(p);
        if (atual <= 0) return { ok: false, texto: '🌀 Você não tem instabilidade para limpar.' };
        p.instabilidade.valor = Math.max(0, Math.round((atual + ef.instabilidade) * 100) / 100);
        return { ok: true, texto: `🌀 Instabilidade: ${Math.round(p.instabilidade.valor)}/${Progressao.CONFIG.instabilidade.limite}` };
    }
    return { ok: false, texto: 'Este item não tem efeito conhecido.' };
}

async function cmdUsar(ctx, args, dados) {
    const { personagem: p, universo, db, salvarDB, responder } = ctx;
    Progressao.garantirProgressao(p);
    const consumiveis = consumiveisDoJogador(p, dados);

    if (!args.length) {
        if (!consumiveis.length) return responder('🧪 Você não tem nenhum consumível. Veja a loja em *!rpg loja*.');
        return cmdInventario(ctx, dados);
    }

    const { nome, qtd } = separarQuantidade(args);
    const item = acharItem(nome, consumiveis);
    if (!item) return responder('❓ Não encontrei esse item entre os seus consumíveis. Veja *!rpg inventario*.');

    let usados = 0;
    let ultimo = null;
    for (let i = 0; i < qtd && (p.inventario[item.id] || 0) > 0; i++) {
        const r = aplicarEfeito(p, item, universo);
        ultimo = r;
        if (!r.ok) break;
        p.inventario[item.id] -= 1;
        if (p.inventario[item.id] <= 0) delete p.inventario[item.id];
        usados += 1;
    }

    if (usados === 0) return responder(`${item.emoji} ${ultimo ? ultimo.texto : 'Nada aconteceu.'}\nO item não foi gasto.`);
    salvarDB(db);
    return responder(`${item.emoji} Você usou *${item.nome}* ×${usados}.\n➔ ${ultimo.texto}${usados < qtd ? '\n(parou porque não haveria mais efeito)' : ''}`);
}

// ── !rpg loja / comprar ─────────────────────────────────────────

async function cmdLoja(ctx, dados) {
    const { personagem: p, universo, responder } = ctx;
    let t = `🏪 *LOJA*\nSeu saldo: ${universo.moeda.emoji} *${p.moeda || 0} ${universo.moeda.nome}*\n`;
    lojaDoUniverso(dados).forEach((i, n) => {
        const tag = i.tipo === 'arma' ? '⚔️ ' : (i.tipo === 'equipamento' ? '🛡️ ' : '');
        t += `\n*${n + 1}.* ${i.emoji} ${tag}*${i.nome}* — ${universo.moeda.emoji} ${i.preco}\n   ${i.desc}\n`;
    });
    t += '\nPara comprar: *!rpg comprar [número ou nome] [quantidade]*';
    return responder(t);
}

async function cmdComprar(ctx, args, dados) {
    const { personagem: p, universo, db, salvarDB, responder } = ctx;
    if (!args.length) return responder('❓ Diga o que comprar: *!rpg comprar [número ou nome] [quantidade]*. Veja a loja em *!rpg loja*.');

    const { nome, qtd } = separarQuantidade(args);
    const item = acharItem(nome, lojaDoUniverso(dados));
    if (!item) return responder('❓ Não encontrei esse item na loja. Veja *!rpg loja*.');
    if (qtd > MAX_COMPRA) return responder(`❌ Você pode comprar no máximo ${MAX_COMPRA} unidades por vez.`);

    const total = item.preco * qtd;
    if ((p.moeda || 0) < total) {
        return responder(`💸 Saldo insuficiente: ${qtd}× ${item.nome} custa ${universo.moeda.emoji} ${total} e você tem ${universo.moeda.emoji} ${p.moeda || 0}.`);
    }

    p.moeda -= total;
    p.inventario[item.id] = (p.inventario[item.id] || 0) + qtd;
    salvarDB(db);
    return responder(`🛒 Você comprou ${item.emoji} *${item.nome}* ×${qtd} por ${universo.moeda.emoji} ${total}.\nSaldo: ${universo.moeda.emoji} ${p.moeda}`);
}

// ── Ponto de entrada (contrato do index.js) ─────────────────────

async function executar(ctx, sub, args) {
    const dados = dadosDoMundo(ctx.universoId);
    if (!dados) {
        return ctx.responder(`🚧 O inventário e a loja de ${ctx.universo.emoji} *${ctx.universo.nome}* ainda estão sendo preparados.`);
    }
    if (!ctx.personagem.inventario || typeof ctx.personagem.inventario !== 'object') ctx.personagem.inventario = {};

    if (sub === 'inventario') return cmdInventario(ctx, dados);
    if (sub === 'usar') return cmdUsar(ctx, args, dados);
    if (sub === 'loja') return cmdLoja(ctx, dados);
    if (sub === 'comprar') return cmdComprar(ctx, args, dados);
}

module.exports = { executar };
