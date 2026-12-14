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
const MissaoCenas = require('./missao_cenas');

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
    if (Number(universoId) === 1 || Number(universoId) === 2) t += '\n🎬 Missões imersivas: use *!acao [o que você faz]* durante a missão.';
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

    // Missão imersiva por cenas (Universo 1 e 2)
    if (Number(ctx.universoId) === 1 || Number(ctx.universoId) === 2) {
        p.missao_ativa = MissaoCenas.iniciar(x, p, dados);
        salvarDB(db);
        return responder(`${MissaoCenas.renderizarCena(x, p.missao_ativa, p, dados, ctx.universoId)}\n\n_Custo pago: ${custoTexto(universo, x.custo)}_`);
    }

    p.missao_ativa = { id: x.id, aceita_em: agora };
    salvarDB(db);
    return responder(`${textoDecisao(x, p, dados)}\n\n_Custo pago: ${custoTexto(universo, x.custo)}_`);
}

async function cmdMostrar(ctx, dados) {
    const { personagem: p, responder } = ctx;
    if (!p.missao_ativa) return responder('📜 Você não tem nenhuma missão em andamento. Veja as disponíveis em *!rpg missoes*.');
    const x = dados.mundo.missoes.find(m => m.id === p.missao_ativa.id);
    if (!x) { p.missao_ativa = null; ctx.salvarDB(ctx.db); return responder('🌫️ Essa missão não existe mais e foi cancelada.'); }
    if (p.missao_ativa.modo === 'cenas') {
        return responder(MissaoCenas.renderizarCena(x, p.missao_ativa, p, dados, ctx.universoId));
    }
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

    // ── Modo imersivo por cenas (Universo 1 e 2) ──
    if (p.missao_ativa.modo === 'cenas') {
        const cenas = MissaoCenas.obterCenas(x, p, dados, ctx.universoId);
        const idxCena = Math.max(0, Math.min(p.missao_ativa.cena || 0, cenas.length - 1));
        const cena = cenas[idxCena];
        const n = parseInt(args[0], 10);
        const escolha = n ? cena.opcoes[n - 1] : null;
        if (!escolha) {
            const textoLivre = (args || []).join(' ').trim();
            if (textoLivre && !/^\d+$/.test(textoLivre)) {
                // delega para ação livre (IA/heurística)
                return acaoLivre(ctx, textoLivre);
            }
            return responder(`❓ Escolha uma opção de 1 a ${cena.opcoes.length}.\n\n${MissaoCenas.renderizarCena(x, p.missao_ativa, p, dados, ctx.universoId)}`);
        }
        if (escolha.bloqueio) {
            return responder(`🔒 Essa opção está trancada: ${escolha.bloqueio}.\n\nEscolha outra opção.`);
        }

        // cena final? (tem mapOpcao) -> resolve
        if (typeof escolha.mapOpcao === 'number') {
            const opcao = x.opcoes[escolha.mapOpcao];
            if (!opcao) {
                p.missao_ativa = null; salvarDB(db);
                return responder('🌫️ Opção inválida. Missão cancelada por segurança.');
            }
            const av = avaliarOpcao(opcao, p);
            if (!av.liberada) {
                return responder(`🔒 Essa opção está trancada: ${av.motivo}.\nEscolha outra.`);
            }

            // registra histórico (só quando válido)
            if (!Array.isArray(p.missao_ativa.historico)) p.missao_ativa.historico = [];
            p.missao_ativa.historico.push({ cena: cena.id, escolha: escolha.id, texto: String(escolha.texto || '').slice(0, 120) });
            MissaoCenas.aplicarFlag(p.missao_ativa, escolha.efeito);
            p.missao_ativa.passo = (p.missao_ativa.passo || 0) + 1;

            const { mod, desfecho, nota } = MissaoCenas.calcularModificadorFinal(p.missao_ativa, opcao, p);
            const resumo = MissaoCenas.resumoDesfecho(p.missao_ativa);

            // Avaliação de atuação por IA (Fase 5) - bônus pequeno de digestão
            let avaliacaoAtuacao = null;
            try {
                const infoAv = resumoPersonagemMissao(p, dados);
                const historico = Array.isArray(p.missao_ativa.historico) ? p.missao_ativa.historico.slice(-8) : [];
                avaliacaoAtuacao = await avaliarAtuacaoComIA(ctx, {
                    universoId: Number(ctx.universoId),
                    missao: { titulo: x.titulo, categoria: x.categoria, cena: String(x.cena || '').slice(0, 200) },
                    personagem: { nome: p.nome, caminho: infoAv.nomeCaminho, sequencia: infoAv.titulo, papel: String(infoAv.papel || '').slice(0, 180) },
                    historico,
                    flags: p.missao_ativa.flags || {},
                    desfecho: { mod, tipo: desfecho }
                });
            } catch (e) { avaliacaoAtuacao = null; }

            // ── recompensas (com modificador de desfecho) ──
            const m = atualizarPeriodos(p, agora);
            const moeda = Math.max(0, Math.round(x.base.moeda * opcao.mult * mod));
            const dedPedida = Math.max(0, Math.round(x.base.ded * opcao.mult * mod));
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
            let digestaoAtuacao = 0;
            if (avaliacaoAtuacao && avaliacaoAtuacao.digestao_extra > 0 && p.caminho) {
                digestaoAtuacao = Progressao.adicionarDigestao(p, avaliacaoAtuacao.digestao_extra);
            }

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
            t += `📖 *Como foi:* ${nota}\n`;
            t += `🧭 _Suas ações: ${resumo}._\n`;
            if (avaliacaoAtuacao) {
                t += `🎭 *Atuação (IA):* ${avaliacaoAtuacao.nota}/100`;
                if (avaliacaoAtuacao.motivo) t += ` — ${avaliacaoAtuacao.motivo}`;
                t += `\n`;
            }
            t += `\n`;
            if (opcao.tipo === 'papel') {
                const papel = dados.pocoes.papeis && dados.pocoes.papeis[p.caminho];
                t += `🎭 Você agiu conforme o seu papel${papel ? `:\n_${papel}_` : '.'}\n\n`;
            }
            t += `➔ ${universo.moeda.emoji} +${moeda} ${universo.moeda.nome} · 🔥 Dedicação +${ded}\n`;
            if (exorcismoConcluido) t += `➔ 👻 Exorcismos concluídos: ${p.exorcismos_concluidos}\n`;
            if (digestaoSubiu > 0) t += Number(ctx.universoId) === 2
                ? `➔ 🧿 Domínio da técnica +${digestaoSubiu}% (agora ${p.maestria}%)\n`
                : `➔ 🧪 Digestão +${digestaoSubiu}% (agora ${p.maestria}%)\n`;
            if (digestaoAtuacao > 0) t += `➔ 🎭 Bônus de atuação (IA) +${digestaoAtuacao}% digestão (agora ${p.maestria}%)\n`;
            if (linhasItens.length) t += `\n${linhasItens.join('\n')}\n`;
            if (principalId) t += '\n✨ O ingrediente principal do seu caminho foi a recompensa!';
            if (mod !== 1) t += `\n\n📊 Desfecho: *${desfecho}* (rendimento ${Math.round(mod * 100)}%).`;
            if (ded < dedPedida) t += '\n😮‍💨 Limite diário de dedicação atingido: parte da dedicação foi perdida.';
            return responder(t.trim());
        }

        // avança para próxima cena (não final)
        if (!Array.isArray(p.missao_ativa.historico)) p.missao_ativa.historico = [];
        p.missao_ativa.historico.push({ cena: cena.id, escolha: escolha.id, texto: String(escolha.texto || '').slice(0, 120) });
        MissaoCenas.aplicarFlag(p.missao_ativa, escolha.efeito);
        p.missao_ativa.passo = (p.missao_ativa.passo || 0) + 1;
        p.missao_ativa.cena = idxCena + 1;
        if (p.missao_ativa.cena >= cenas.length) p.missao_ativa.cena = cenas.length - 1;
        salvarDB(db);
        const feedback = `✅ *Ação registrada:* ${escolha.texto}`;
        return responder(`${feedback}\n\n${MissaoCenas.renderizarCena(x, p.missao_ativa, p, dados, ctx.universoId)}`);
    }

    // ── Modo legado (linear) ──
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

const MAX_ACOES_LIVRES_IA = 6;

function extrairJson(texto) {
    if (!texto) return null;
    const raw = String(texto).trim();
    try { return JSON.parse(raw); } catch (e) {}
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try { return JSON.parse(m[0]); } catch (e) { return null; }
}

function resumoPersonagemMissao(p, dados) {
    const caminho = (dados && dados.lore && Array.isArray(dados.lore.caminhos) ? (dados.lore.caminhos.find(c => c.id === p.caminho) || null) : null);
    const nomeCaminho = caminho ? caminho.nome : (p.caminho || 'sem caminho');
    const titulo = caminho && Array.isArray(caminho.sequencias) ? caminho.sequencias[Math.min(p.patamar || 0, caminho.sequencias.length - 1)] : null;
    let papel = '';
    try {
        const Seq = require('./dados/lotm_sequencias');
        const info = Seq && Seq[p.caminho] ? Seq[p.caminho][p.patamar || 0] : null;
        papel = info && info.papel ? info.papel : '';
    } catch (e) {}
    return { nomeCaminho, titulo, papel };
}

function mapearAcaoPorHeuristica(texto, cena) {
    const t = semAcento(texto);
    const opcoes = cena.opcoes || [];
    // número direto
    const n = parseInt(t, 10);
    if (n >= 1 && n <= opcoes.length) return { indice: n - 1, tipo: 'escolha', tag: 'nenhum', sucesso: 'parcial', narracao: null };

    const regras = [
        { palavras: ['observar', 'olhar', 'analisar', 'procurar', 'investigar', 'pista'], prefer: ['observar', 'observar2', 'isca', 'contornar'] },
        { palavras: ['esconder', 'discreto', 'furtivo', 'silencio', 'sorrateiro', 'sneak'], prefer: ['discreto', 'recuar', 'observar2'] },
        { palavras: ['conversar', 'falar', 'perguntar', 'negociar', 'convencer', 'dialogar'], prefer: ['conversar', 'observar2'] },
        { palavras: ['enganar', 'blefar', 'mentir', 'disfarce', 'fingir', 'ludibriar'], prefer: ['blefar', 'conversar', 'discreto'] },
        { palavras: ['atacar', 'bater', 'soco', 'lutar', 'matar', 'golpear', 'tiro', 'disparar'], prefer: ['preparar', 'forcar', 'avancar'] },
        { palavras: ['correr', 'fugir', 'recuar', 'escapar'], prefer: ['recuar', 'discreto', 'contornar'] },
        { palavras: ['avancar', 'entrar', 'seguir', 'ir', 'continuar'], prefer: ['avancar', 'forcar', 'preparar'] },
        { palavras: ['armadilha', 'distracao', 'isca', 'preparar'], prefer: ['isca', 'preparar', 'improvisar'] },
        { palavras: ['improvisar', 'usar', 'objeto', 'ferramenta'], prefer: ['improvisar', 'contornar'] }
    ];

    for (const r of regras) {
        if (r.palavras.some(pal => t.includes(pal))) {
            for (const pref of r.prefer) {
                const idx = opcoes.findIndex(o => o.id === pref);
                if (idx >= 0) {
                    const tag = r.palavras.some(pal => ['enganar','blefar','mentir','fingir'].includes(pal)) ? 'blefe'
                        : r.palavras.some(pal => ['observar','procurar','investigar','pista'].includes(pal)) ? 'pista'
                        : r.palavras.some(pal => ['esconder','discreto','furtivo'].includes(pal)) ? 'furtivo'
                        : r.palavras.some(pal => ['correr','fugir','recuar'].includes(pal)) ? 'cautela'
                        : r.palavras.some(pal => ['atacar','bater','soco','lutar'].includes(pal)) ? 'risco'
                        : r.palavras.some(pal => ['conversar','perguntar','negociar'].includes(pal)) ? 'social'
                        : 'nenhum';
                    return { indice: idx, tipo: 'heuristica', tag, sucesso: 'parcial', narracao: null };
                }
            }
        }
    }

    // fallback: melhor opção segura
    return { indice: 0, tipo: 'fallback', tag: 'nenhum', sucesso: 'parcial', narracao: null };
}

async function interpretarAcaoComIA(ctx, payload) {
    const apiKey = (process.env.GROQ_API_KEY || '').trim();
    if (!apiKey) return null;
    try {
        const groq = require('../groqIA');
        if (!groq || typeof groq.chamarIA !== 'function') return null;
        const nomeUniverso = Number(payload.universoId) === 2 ? 'Jujutsu Kaisen (anime)' : 'Lord of the Mysteries';
        const contextoUniverso = Number(payload.universoId) === 2
            ? 'Universo: Jujutsu Kaisen. Use termos fiéis ao anime: energia amaldiçoada, maldições, exorcizar, barreira, feiticeiro jujutsu, shikigami, domínio simples quando fizer sentido. Não invente poderes novos.'
            : 'Universo: Lord of the Mysteries. Use atmosfera vitoriana/oculta, Beyonders, rituais, investigação.';
        const system = `Você é o mestre de uma missão de RPG (${nomeUniverso}). ${contextoUniverso}
Interprete a ação do jogador e responda SOMENTE JSON válido, sem markdown.
Regras:
- Não conceda recompensa, item, vitória automática, dano numérico ou controle fora da cena.
- A ação pode dar certo, parcialmente ou mal, dependendo do contexto.
- Escolha o índice de opção existente que melhor representa a ação.
- Se a ação for falar com um NPC, inclua a reação do NPC em "npc_fala" (1 frase curta).
- Se houver combate/risco, narre consequência narrativa (sem números).
- "narracao": 1 a 2 frases curtas, em português, 2a pessoa ("você...").
- "npc_fala": string curta opcional (fala/reação do NPC), ou "".
- "indice": número (1-based) da opção mais próxima.
- "tipo": observacao|social|furtivo|combate|blefe|fuga|objeto|outro.
- "sucesso": bom|parcial|ruim.
- "tag": cautela|risco|pista|blefe|social|preparo|pressa|furtivo|nenhum.`;
        const user = JSON.stringify(payload);
        const raw = await groq.chamarIA(user, system, ctx.sender || 'missao');
        return extrairJson(raw);
    } catch (e) {
        return null;
    }
}

async function avaliarAtuacaoComIA(ctx, payload) {
    const apiKey = (process.env.GROQ_API_KEY || '').trim();
    if (!apiKey) return null;
    try {
        const groq = require('../groqIA');
        if (!groq || typeof groq.chamarIA !== 'function') return null;
        const nomeUniverso = Number(payload.universoId) === 2 ? 'Jujutsu Kaisen' : 'Lord of the Mysteries';
        const criterio = Number(payload.universoId) === 2
            ? 'Avalie o quanto as ações combinaram com o papel de feiticeiro jujutsu, o contexto da missão e a coerência (cautela, exorcizar, proteger civis, trabalho em equipe quando fizer sentido).'
            : 'Avalie o quanto as ações do jogador combinaram com o PAPEL/ATUAÇÃO da sequência.';
        const system = `Você avalia atuação de RPG (${nomeUniverso}). Responda SOMENTE JSON válido.
${criterio}
- Não dê recompensas. Só avalie.
- "nota": inteiro 0-100.
- "motivo": 1 frase curta em português.
- "digestao_extra": inteiro 0-6 (0 se ruim, 2-4 se ok, 5-6 se excelente e bem no papel).`;
        const raw = await groq.chamarIA(JSON.stringify(payload), system, ctx.sender || 'missao-av');
        const obj = extrairJson(raw);
        if (!obj) return null;
        const nota = Math.max(0, Math.min(100, parseInt(obj.nota, 10) || 0));
        const digestao_extra = Math.max(0, Math.min(6, parseInt(obj.digestao_extra, 10) || 0));
        const motivo = typeof obj.motivo === 'string' ? String(obj.motivo).trim().slice(0, 180) : '';
        return { nota, digestao_extra, motivo };
    } catch (e) {
        return null;
    }
}

async function acaoLivre(ctx, textoAcao) {
    const { personagem: p, universo, universoId, db, salvarDB, responder } = ctx;
    const dados = dadosDoMundo(universoId);
    if (!dados) return responder('🚧 Missões indisponíveis.');
    garantirMissoes(p);

    if (!p.missao_ativa || p.missao_ativa.modo !== 'cenas') {
        return responder('📜 Você não está em uma missão imersiva. Use *!rpg missao escolher [n]* ou aceite uma missão.');
    }
    const x = dados.mundo.missoes.find(m => m.id === p.missao_ativa.id);
    if (!x) { p.missao_ativa = null; salvarDB(db); return responder('🌫️ Missão não encontrada.'); }

    const cenas = MissaoCenas.obterCenas(x, p, dados, universoId);
    const idxCena = Math.max(0, Math.min(p.missao_ativa.cena || 0, cenas.length - 1));
    const cena = cenas[idxCena];

    // limite de ações livres com IA por missão
    const usadas = Number(p.missao_ativa.acoesLivres || 0);
    const podeIA = usadas < MAX_ACOES_LIVRES_IA;

    // se for só número, trata como escolha
    const num = parseInt(semAcento(textoAcao), 10);
    if (num >= 1 && num <= cena.opcoes.length && String(textoAcao).trim().match(/^\d+$/)) {
        return cmdEscolher(ctx, [String(num)], dados);
    }

    const info = resumoPersonagemMissao(p, dados);
    const historico = Array.isArray(p.missao_ativa.historico) ? p.missao_ativa.historico.slice(-6) : [];
    const payload = {
        universoId: Number(universoId),
        missao: { titulo: x.titulo, categoria: x.categoria, objetivo: String(x.cena || '').slice(0, 220) },
        cena: { id: cena.id, texto: String(cena.texto || '').slice(0, 500), opcoes: cena.opcoes.map((o, i) => ({ n: i + 1, texto: String(o.texto || '').slice(0, 120), bloqueada: !!o.bloqueio })) },
        personagem: { nome: p.nome, caminho: info.nomeCaminho, sequencia: info.titulo, papel: String(info.papel || '').slice(0, 180) },
        flags: p.missao_ativa.flags || {},
        historico,
        acao_jogador: String(textoAcao).slice(0, 300)
    };

    let interpretacao = null;
    if (podeIA) {
        interpretacao = await interpretarAcaoComIA(ctx, payload);
        p.missao_ativa.acoesLivres = usadas + 1;
    }

    // fallback heurístico
    const heur = mapearAcaoPorHeuristica(textoAcao, cena);
    let indice = heur.indice;
    let narracao = heur.narracao;
    let tag = heur.tag || 'nenhum';
    let sucesso = heur.sucesso || 'parcial';
    let npcFala = '';

    if (interpretacao && typeof interpretacao === 'object') {
        const idxIA = parseInt(interpretacao.indice, 10);
        if (idxIA >= 1 && idxIA <= cena.opcoes.length) indice = idxIA - 1;
        if (typeof interpretacao.narracao === 'string' && interpretacao.narracao.trim()) narracao = String(interpretacao.narracao).trim().slice(0, 280);
        if (typeof interpretacao.npc_fala === 'string' && interpretacao.npc_fala.trim()) npcFala = String(interpretacao.npc_fala).trim().slice(0, 220);
        if (typeof interpretacao.tag === 'string') tag = semAcento(interpretacao.tag).replace(/[^a-z_]/g, '') || tag;
        if (typeof interpretacao.sucesso === 'string') sucesso = semAcento(interpretacao.sucesso);
    }

    // segurança: opção bloqueada -> cai para primeira não bloqueada
    if (cena.opcoes[indice] && cena.opcoes[indice].bloqueio) {
        const livre = cena.opcoes.findIndex(o => !o.bloqueio);
        if (livre >= 0) indice = livre;
    }

    const escolhida = cena.opcoes[indice];
    if (!escolhida) return responder('❓ Não consegui interpretar essa ação. Tente de novo ou use *!rpg missao escolher [n]*.');

    // aplica tag extra (IA influencia flags, mas não recompensa direta)
    const efeitoExtra = {};
    if (['cautela','risco','pista','blefe','social','preparo','pressa','furtivo'].includes(tag)) efeitoExtra[tag] = 1;
    if (sucesso === 'ruim') efeitoExtra.risco = (efeitoExtra.risco || 0) + 1;
    if (sucesso === 'bom') efeitoExtra.preparo = (efeitoExtra.preparo || 0) + 1;
    if (Object.keys(efeitoExtra).length) MissaoCenas.aplicarFlag(p.missao_ativa, efeitoExtra);

    // registra ação livre no histórico
    if (!Array.isArray(p.missao_ativa.historico)) p.missao_ativa.historico = [];
    p.missao_ativa.historico.push({ cena: cena.id, acao_livre: String(textoAcao).slice(0, 120), mapeou: escolhida.id, tipo: interpretacao ? 'ia' : 'heuristica' });

    // feedback + executa a escolha mapeada
    salvarDB(db);
    const prefixo = narracao ? `🎬 ${narracao}\n` : '';
    const falaNpcTxt = npcFala ? `💬 *NPC:* "${npcFala}"\n` : '';
    const infoIA = !podeIA ? '\n_(limite de interpretação IA desta missão atingido; use as opções numeradas)_ ' : '';
    // chama o fluxo normal de escolha
    const resultado = await cmdEscolher({ ...ctx, personagem: p, db, salvarDB, responder: async (t) => t }, [String(indice + 1)], dados);
    return responder(`${prefixo}${falaNpcTxt}\n↪️ Ação interpretada como: *${escolhida.texto}*${infoIA}\n\n${resultado}`);
}

module.exports = { executar, montarLista, chaveSemana, acaoLivre };
