// modulos/rpg/escola.js
// Entrega 7G — Escola Jujutsu.
//
// !escola                          → aula do dia, turnos, situação e semana
// !escola matricular               → matrícula manual (a partir do Grau 3)
// !escola entrar [atributo]        → abre a aula dentro de um turno e faz a pergunta
// !escola responder 1|2|3          → responde à pergunta e recebe o treino
// !escola repor                    → remove 2 pontos de defasagem por Iene
//
// Sem cron: presença, faltas e bônus são calculados pelo relógio de Maputo no
// momento em que o jogador consulta. As regras e o banco de perguntas ficam em
// dados/jjk_escola.js.

const Universos = require('./universos');
const Jogador = require('./jogador');
const Progressao = require('./progressao');
const Escola = require('./dados/jjk_escola');

const MAX_DEFASAGEM = Escola.CONFIG.defasagem_max;

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function dois(n) {
    return String(n).padStart(2, '0');
}

function agoraDe(ctx) {
    return Number.isFinite(ctx && ctx.agora) ? ctx.agora : Date.now();
}

function dataBR(chave) {
    if (!chave) return '—';
    const [ano, mes, dia] = String(chave).split('-');
    return `${dia}/${mes}/${ano}`;
}

function fmtFalta(minutos) {
    const m = Math.max(0, Math.round(minutos || 0));
    if (m < 60) return `${m} min`;
    const h = Math.floor(m / 60);
    const resto = m % 60;
    return resto ? `${h}h ${resto}min` : `${h}h`;
}

function rotuloAtributo(chave) {
    return Jogador.rotuloAtributo(2, chave);
}

function listaAtributos(p, chaves) {
    return (chaves || []).map(ch => {
        const rot = rotuloAtributo(ch);
        return Jogador.atributoBloqueado(p, ch) ? `${rot} 🔒` : rot;
    }).join(' · ');
}

// ── Estado do personagem ────────────────────────────────────────

function garantirEscola(p) {
    if (!p.escola || typeof p.escola !== 'object') p.escola = {};
    const e = p.escola;
    if (typeof e.matriculado !== 'boolean') e.matriculado = false;
    if (!Array.isArray(e.presencas)) e.presencas = [];
    if (typeof e.defasagem !== 'number' || !Number.isFinite(e.defasagem)) e.defasagem = 0;
    if (typeof e.ultima_falta_em !== 'string' || !e.ultima_falta_em) e.ultima_falta_em = e.matriculado_em || null;
    if (!e.nota_semana || typeof e.nota_semana !== 'object') e.nota_semana = null;
    if (!e.pendente || typeof e.pendente !== 'object') e.pendente = null;
    return e;
}

// Matrícula usada por !escola matricular e, na entrega 7J, pelo recrutamento.
// Não grava no banco: quem chama decide quando salvar.
function matricular(p, origem = 'manual', agora = Date.now()) {
    const e = garantirEscola(p);
    if (e.matriculado) return { ok: false, motivo: 'ja_matriculado' };
    const info = Escola.infoMaputo(agora);
    e.matriculado = true;
    e.matriculado_em = info.dia;
    e.origem = origem;
    e.ultima_falta_em = info.dia;   // o dia da matrícula não conta como falta
    e.defasagem = 0;
    e.presencas = [];
    e.nota_semana = null;
    e.pendente = null;
    return { ok: true };
}

// ── Faltas e defasagem (contadas na consulta) ───────────────────

function sincronizarFaltas(p, agora = Date.now()) {
    const e = garantirEscola(p);
    if (!e.matriculado) return { faltas: 0, defasagem: e.defasagem || 0 };

    const info = Escola.infoMaputo(agora);
    if (!e.ultima_falta_em) e.ultima_falta_em = info.dia;

    // Uma pergunta aberta de hoje mantém a aula de hoje "em andamento".
    const pendenteHoje = e.pendente && e.pendente.dia === info.dia && agora <= (e.pendente.expira_em || 0);
    const aulaHoje = Escola.aulaDoDia(info.diaSemana);
    const ultimoFim = Math.max(...Escola.TURNOS.map(t => t.hora * 60 + Escola.CONFIG.janela_min));

    let limite = Escola.somarDia(info.dia, -1);
    if (aulaHoje && !aulaHoje.opcional && info.minutos >= ultimoFim && !pendenteHoje) limite = info.dia;
    if (limite < e.ultima_falta_em) return { faltas: 0, defasagem: e.defasagem || 0 };

    let dia = Escola.somarDia(e.ultima_falta_em, 1);
    let faltas = 0;
    while (dia <= limite) {
        const aula = Escola.aulaDaData(dia);
        if (aula && !aula.opcional && !e.presencas.includes(dia)) faltas += 1;
        dia = Escola.somarDia(dia, 1);
    }

    if (faltas) e.defasagem = Math.min(MAX_DEFASAGEM, (e.defasagem || 0) + faltas);
    e.ultima_falta_em = limite;
    return { faltas, defasagem: e.defasagem || 0 };
}

// ── Semana e bônus ──────────────────────────────────────────────

function semanaDe(chave) {
    const ds = Escola.diaSemanaDe(chave);
    const offset = ds === 0 ? -6 : 1 - ds; // segunda-feira da semana
    return Escola.somarDia(chave, offset);
}

function contarPresencasSemana(e, segunda) {
    let dias = 0;
    for (let i = 0; i < 5; i++) {
        if (e.presencas.includes(Escola.somarDia(segunda, i))) dias += 1;
    }
    return dias;
}

function atualizarNotaSemana(p, agora = Date.now()) {
    const e = garantirEscola(p);
    const info = Escola.infoMaputo(agora);
    const segunda = semanaDe(info.dia);
    if (!e.nota_semana || e.nota_semana.semana !== segunda) {
        e.nota_semana = { semana: segunda, dias: contarPresencasSemana(e, segunda), bonus: false };
    } else {
        e.nota_semana.dias = contarPresencasSemana(e, segunda);
    }
    return e.nota_semana;
}

function registrarPresenca(p, dia, agora = Date.now()) {
    const e = garantirEscola(p);
    let nova = false;
    if (!e.presencas.includes(dia)) {
        e.presencas.push(dia);
        e.presencas.sort();
        if (e.presencas.length > Escola.CONFIG.presencas_max) {
            e.presencas = e.presencas.slice(-Escola.CONFIG.presencas_max);
        }
        nova = true;
    }
    if (nova && e.defasagem > 0) e.defasagem -= 1;

    const nota = atualizarNotaSemana(p, agora);
    let bonus = 0;
    if (nota.dias >= 4 && !nota.bonus) {
        nota.bonus = true;
        bonus = Escola.CONFIG.bonus_semanal;
        const ganho = Progressao.registrarDedicacao(p, bonus, agora);
        // O bônus semanal é garantido mesmo se o teto diário já tiver sido atingido.
        if (ganho < bonus) {
            Progressao.garantirProgressao(p);
            p.dedicacao.pontos += bonus - ganho;
        }
    }
    return { bonus, nota };
}

// ── Treino ──────────────────────────────────────────────────────

function concederXp(p, chave, xp) {
    if (Jogador.atributoBloqueado(p, chave)) {
        return { chave, bloqueado: true, ganho: 0, subidas: [] };
    }
    Progressao.garantirProgressao(p);
    const teto = Jogador.tetoAtributo(p, chave);
    const antes = Number(p.atributos[chave]) || 0;
    if (antes >= teto) {
        return { chave, bloqueado: false, ganho: 0, teto: true, antes, depois: antes, subidas: [] };
    }

    p.treino.xp[chave] = (p.treino.xp[chave] || 0) + xp;
    const subidas = [];
    while (p.atributos[chave] < teto) {
        const custo = Jogador.custoAtributo(p, p.atributos[chave]) || Infinity;
        if (p.treino.xp[chave] < custo) break;
        p.treino.xp[chave] -= custo;
        p.atributos[chave] += 1;
        subidas.push(p.atributos[chave]);
    }
    return {
        chave, bloqueado: false, ganho: xp, antes,
        depois: p.atributos[chave], subidas,
        xpRestante: p.treino.xp[chave], teto
    };
}

function curarEnergias(p) {
    const uni = Universos.obterUniverso(2);
    const partes = [];
    uni.energias.forEach(def => {
        const max = Jogador.maximoEnergia(p, def.chave);
        const antes = Number(p.energias && p.energias[def.chave]) || 0;
        const alvo = Math.min(max, Math.round((antes + max * Escola.CONFIG.cura_fracao) * 100) / 100);
        p.energias[def.chave] = alvo;
        if (alvo > antes) partes.push(`${def.emoji} +${Math.round((alvo - antes) * 10) / 10}`);
    });
    return partes.length ? partes.join(' · ') : 'as energias já estavam cheias.';
}

// ── Textos ──────────────────────────────────────────────────────

function listaSemana() {
    return Escola.aulasDaSemana().map(({ dia, aula }) =>
        `${dia.slice(0, 3)} · ${aula.emoji} ${aula.nome} — ${aula.professor}${aula.opcional ? ' _(opcional)_' : ''}`
    ).join('\n');
}

function textoAula(p, aula) {
    let t = `${aula.emoji} *${aula.nome}* — prof. *${aula.professor}*\n`;
    t += `➔ Treina: ${listaAtributos(p, aula.atributos)}`;
    if (aula.extra) t += ' · _e mais um à sua escolha_';
    return t;
}

function textoHorarios(info) {
    return Escola.statusTurnos(info).map(({ turno, estado, faltam }) => {
        if (estado === 'aberto') return `🟢 ${turno.id} — aberto agora`;
        if (estado === 'passou') return `⚪ ${turno.id} — encerrado`;
        return `⏳ ${turno.id} — em ${fmtFalta(faltam)}`;
    }).join('\n');
}

function defasagemTexto(e) {
    const pontos = e.defasagem || 0;
    if (!pontos) return '✅ *Sem defasagem.*';
    const pct = Math.round(pontos * Escola.CONFIG.perda_por_ponto * 100);
    return `📉 *Defasagem:* ${pontos}/${MAX_DEFASAGEM} — treino rende *${100 - pct}%* (−${pct}%).`;
}

function textoInfo(p, e, info, faltas) {
    let t = `🏫 *ESCOLA JUJUTSU* — 🌀 Jujutsu Kaisen\n👤 *${p.nome}* · ${Universos.rotuloPatamar(2, p)}\n\n`;

    if (!e.matriculado) {
        t += '📌 *Matrícula:* a partir do *Grau 3*.\n';
        if ((p.patamar || 0) >= 1) {
            t += '✅ Você já cumpre o requisito. Use *!escola matricular*.\n';
        } else {
            t += `🔒 Você está no *${Universos.rotuloPatamar(2, p)}*. Suba de grau com *!rpg avancar*.\n`;
        }
        t += `\n🗓️ *Aulas da semana*\n${listaSemana()}`;
        return t;
    }

    t += `📌 *Matrícula:* ativa desde ${dataBR(e.matriculado_em)}${e.origem === 'recrutamento' ? ' (recrutamento)' : ''}.\n`;
    t += `${defasagemTexto(e)}\n`;
    if (e.nota_semana) {
        t += `🗓️ *Semana:* ${e.nota_semana.dias}/5 dias assistidos${e.nota_semana.bonus ? ' · 🎁 bônus semanal recebido' : ' · bônus em 4 dias'}.\n`;
    }
    if (faltas > 0) {
        t += `📉 *${faltas} falta(s) registrada(s) agora* — a defasagem foi aplicada ao treino.\n`;
    }

    t += '\n';
    const aula = Escola.aulaDoDia(info.diaSemana);
    if (!aula) {
        t += `📅 *Hoje (${Escola.NOME_DIA[info.diaSemana]}):* sem aula.\n`;
        const prox = Escola.proximoTurno(info);
        if (prox) {
            t += `⏳ Próxima: *${prox.aula.nome}* — ${Escola.NOME_DIA[prox.diaSemana]} às ${prox.turno.id} (em ${fmtFalta(prox.faltam)}).\n`;
        }
    } else {
        t += `📅 *Hoje (${Escola.NOME_DIA[info.diaSemana]})*\n${textoAula(p, aula)}\n\n`;
        t += `⏰ ${textoHorarios(info)}\n`;
        if (e.presencas.includes(info.dia)) {
            t += '✅ Você já assistiu à aula de hoje. Os dois turnos não rendem mais.\n';
        } else if (e.pendente && e.pendente.dia === info.dia) {
            t += '📝 *Pergunta em aberto* — responda com *!escola responder 1|2|3*.\n';
        } else if (Escola.turnoAberto(info.minutos)) {
            t += '✅ A janela está aberta — entre com *!escola entrar*.\n';
        } else {
            const prox = Escola.proximoTurno(info);
            if (prox) {
                t += `⏳ Próximo turno: ${prox.hoje ? 'hoje' : Escola.NOME_DIA[prox.diaSemana]} às ${prox.turno.id} (em ${fmtFalta(prox.faltam)}).\n`;
            }
        }
    }

    t += `\n🗓️ *Aulas da semana*\n${listaSemana()}`;
    t += `\n\n➔ *!escola entrar* — assistir dentro do turno.\n`;
    t += `➔ *!escola responder 1|2|3* — responder à pergunta.\n`;
    t += `➔ *!escola repor* — tirar ${Escola.CONFIG.reposicao_qtd} pontos de defasagem por ${Escola.CONFIG.reposicao_custo} 💴.`;
    return t;
}

function horarioLimite(turno) {
    const total = turno.hora * 60 + Escola.CONFIG.janela_min + Escola.CONFIG.resposta_extra_min;
    return `${dois(Math.floor(total / 60))}:${dois(total % 60)}`;
}

function textoPergunta(p, aula, pergunta, turno, extra) {
    let t = `🏫 *AULA ABERTA — ${aula.nome}*\n`;
    t += `👨‍🏫 *${aula.professor}:* "${aula.fala}"\n\n`;
    t += `📝 *Pergunta:* ${pergunta.pergunta}\n`;
    pergunta.opcoes.forEach((op, i) => { t += `*${i + 1})* ${op.texto}\n`; });
    if (extra) {
        t += `\n🧪 *Atributo extra de hoje:* ${rotuloAtributo(extra)}${Jogador.atributoBloqueado(p, extra) ? ' 🔒 _(travado pela restrição)_' : ''}.\n`;
    }
    t += `\n➔ Responda com *!escola responder 1*, *2* ou *3*.\n`;
    t += `⏳ Você tem até *${horarioLimite(turno)}* (fim da janela + ${Escola.CONFIG.resposta_extra_min} min).`;
    return t;
}

// ── !escola entrar / responder / repor / matricular ─────────────

function atributoPadrao(p) {
    if (p.caminho) {
        const lore = Universos.carregarDados(2, 'lore');
        const caminho = lore && Array.isArray(lore.caminhos) ? lore.caminhos.find(c => c.id === p.caminho) : null;
        if (caminho) return Jogador.chaveBonus(p, caminho.atributo_principal);
    }
    return 'forca';
}

function resolverExtra(p, aula, args) {
    if (!aula.extra) return { ok: true, extra: null };
    const bruto = (args || [])[1];
    if (bruto) {
        const chave = Universos.acharAtributo(2, bruto);
        if (!chave) return { ok: false };
        return { ok: true, extra: chave };
    }
    return { ok: true, extra: atributoPadrao(p) };
}

function cmdEntrar(ctx, p, e, info, args, agora, salvarDB, responder) {
    if (!e.matriculado) {
        return responder('🏫 Você ainda não está matriculado.\n\nA matrícula abre a partir do *Grau 3* com *!escola matricular*.');
    }
    const aula = Escola.aulaDoDia(info.diaSemana);
    if (!aula) {
        return responder(`📅 Hoje (${Escola.NOME_DIA[info.diaSemana]}) não há aula na Escola Jujutsu.\n\nUse *!escola* para ver a próxima.`);
    }

    const turno = Escola.turnoAberto(info.minutos);
    if (!turno) {
        const prox = Escola.proximoTurno(info);
        let t = '⏰ Você está fora da janela de aula.\n\n';
        if (prox) t += `➔ Próximo turno: ${prox.hoje ? 'hoje' : Escola.NOME_DIA[prox.diaSemana]} às ${prox.turno.id} (em ${fmtFalta(prox.faltam)}).\n`;
        t += '➔ As janelas são de 30 min: *13h* e *19h* (horário de Maputo).';
        return responder(t);
    }

    if (e.presencas.includes(info.dia)) {
        return responder('✅ Você já assistiu à aula de hoje.\n\nOs dois turnos não rendem mais — volte no próximo dia de aula.');
    }

    // Pergunta já aberta: reaproveita a mesma pergunta e permite trocar o extra.
    if (e.pendente && e.pendente.dia === info.dia && agora <= (e.pendente.expira_em || 0)) {
        const aulaPend = Object.values(Escola.AULAS).find(a => a.id === e.pendente.aula) || aula;
        const perguntaPend = aulaPend.perguntas[e.pendente.pergunta] || Escola.escolherPergunta(aulaPend, info.dia, ctx.sender).pergunta;
        if (aula.extra) {
            const extra = resolverExtra(p, aula, args);
            if (!extra.ok) return responder('❓ Atributo inválido. Ex.: *!escola entrar forca*.');
            e.pendente.atributo = extra.extra;
            salvarDB(ctx.db);
        }
        return responder(`📝 Você já tem uma pergunta em aberto.\n\n${textoPergunta(p, aulaPend, perguntaPend, turno, e.pendente.atributo)}`);
    }
    if (e.pendente) e.pendente = null;

    const extra = resolverExtra(p, aula, args);
    if (!extra.ok) return responder('❓ Atributo inválido. Ex.: *!escola entrar forca*.');

    const escolha = Escola.escolherPergunta(aula, info.dia, ctx.sender);
    const fimMin = turno.hora * 60 + Escola.CONFIG.janela_min;
    const restante = Math.max(0, fimMin - info.minutos);
    e.pendente = {
        dia: info.dia,
        turno: turno.id,
        aula: aula.id,
        pergunta: escolha.indice,
        aberto_em: agora,
        expira_em: agora + (restante + Escola.CONFIG.resposta_extra_min) * 60000,
        atributo: extra.extra
    };
    salvarDB(ctx.db);
    return responder(textoPergunta(p, aula, escolha.pergunta, turno, extra.extra));
}

function parsearOpcao(texto, total) {
    const t = semAcento(texto);
    if (/^[1-9]$/.test(t)) {
        const i = Number(t) - 1;
        return i < total ? i : null;
    }
    if (/^[a-z]$/.test(t)) {
        const i = 'abcdefghij'.indexOf(t);
        return i >= 0 && i < total ? i : null;
    }
    return null;
}

function textoResultado(p, e, info, aula, pergunta, indice, nota, fator, xp, resultados, dedPedido, dedGanha, presenca, defAntes, cura) {
    let t = `🎓 *AULA CONCLUÍDA — ${aula.nome}*\n`;
    t += `✅ Resposta *${indice + 1}*: ${pergunta.opcoes[indice].texto}\n`;
    t += `🎯 *Nota: ${nota}*${nota === 'A' ? ' — excelente!' : nota === 'B' ? ' — boa resposta.' : ' — precisa rever.'}\n`;
    const melhor = pergunta.opcoes.find(o => o.peso >= 3) || pergunta.opcoes[0];
    t += `📖 Melhor resposta: "${melhor.texto}"\n\n`;

    t += '📈 *Treino recebido:*\n';
    if (!resultados.length) t += '➔ (nenhum atributo)\n';
    resultados.forEach(r => {
        const rot = rotuloAtributo(r.chave);
        if (r.bloqueado) {
            t += `➔ ${rot}: 🚫 travado pela restrição, não rendeu.\n`;
        } else if (r.teto) {
            t += `➔ ${rot}: já está no teto (${r.antes}).\n`;
        } else if (r.subidas && r.subidas.length) {
            t += `➔ ${rot}: +${r.ganho} XP → subiu para *${r.depois}*!\n`;
        } else {
            const custo = Jogador.custoAtributo(p, r.depois) || '—';
            t += `➔ ${rot}: +${r.ganho} XP (${r.xpRestante}/${custo} para o próximo ponto).\n`;
        }
    });
    if (resultados.length && resultados.every(r => r.bloqueado)) {
        t += '\n⚠️ *Todos os atributos desta aula estão travados pela sua Restrição Celestial.* A presença e a dedicação contam, mas o treino não rende.\n';
    }

    t += `\n🔥 *Dedicação:* +${dedGanha}${dedGanha < dedPedido ? ` (pedido ${dedPedido}; limite diário)` : ''}\n`;
    if (fator < 1) t += `😮‍💨 A defasagem cortou *${Math.round((1 - fator) * 100)}%* do treino.\n`;
    if (defAntes > 0 || e.defasagem < defAntes) {
        t += `📉 *Defasagem:* ${defAntes} → ${e.defasagem} (aula assistida remove 1).\n`;
    } else {
        t += `📉 *Defasagem:* ${e.defasagem}.\n`;
    }
    if (presenca.nota) {
        t += `🗓️ *Semana:* ${presenca.nota.dias}/5 dias assistidos${presenca.nota.bonus ? ' · 🎁 bônus semanal recebido' : ` · bônus em ${Math.max(0, 4 - presenca.nota.dias)} dia(s)`}.\n`;
    }
    if (presenca.bonus) {
        t += `🎁 *Bônus semanal:* +${presenca.bonus} de dedicação por 4 de 5 dias!\n`;
    }
    if (cura) t += `\n💚 *Cura da aula:* ${cura}\n`;
    return t;
}

function cmdResponder(ctx, p, e, info, args, agora, salvarDB, responder) {
    if (!e.matriculado) {
        return responder('🏫 Você ainda não está matriculado.\n\nA matrícula abre a partir do *Grau 3* com *!escola matricular*.');
    }
    const pend = e.pendente;
    if (!pend) {
        return responder('📝 Você não tem pergunta em aberto.\n\nUse *!escola entrar* dentro de um turno (13h ou 19h).');
    }
    if (pend.dia !== info.dia) {
        e.pendente = null;
        salvarDB(ctx.db);
        return responder('⌛ A pergunta era de outro dia e expirou. Use *!escola entrar* no próximo turno.');
    }
    if (agora > (pend.expira_em || 0)) {
        e.pendente = null;
        salvarDB(ctx.db);
        return responder('⌛ O tempo para responder acabou. Use *!escola entrar* no próximo turno.');
    }

    const aula = Object.values(Escola.AULAS).find(a => a.id === pend.aula);
    const pergunta = aula && aula.perguntas[pend.pergunta];
    if (!aula || !pergunta) {
        e.pendente = null;
        salvarDB(ctx.db);
        return responder('⚠️ A pergunta desta aula não está mais nos dados. Tente *!escola entrar* de novo.');
    }

    const indice = parsearOpcao((args || [])[1], pergunta.opcoes.length);
    if (indice === null) {
        return responder('❓ Responda com *!escola responder 1*, *2* ou *3*.');
    }

    const opcao = pergunta.opcoes[indice];
    const nota = Escola.notaDaOpcao(opcao);
    const mult = Escola.CONFIG.multiplicador_nota[nota] || 1;
    const fator = Escola.fatorDefasagem(p);
    const xp = Math.max(1, Math.round(Escola.CONFIG.xp_base * mult * fator));

    const atributos = aula.atributos.slice();
    if (pend.atributo && !atributos.includes(pend.atributo)) atributos.push(pend.atributo);

    const defAntes = e.defasagem || 0;
    const resultados = atributos.map(ch => concederXp(p, ch, xp));
    const dedPedido = Math.round(Escola.CONFIG.ded_base * mult);
    const dedGanha = Progressao.registrarDedicacao(p, dedPedido, agora);
    const presenca = registrarPresenca(p, info.dia, agora);
    const cura = aula.cura ? curarEnergias(p) : null;

    e.pendente = null;
    salvarDB(ctx.db);

    return responder(textoResultado(p, e, info, aula, pergunta, indice, nota, fator, xp,
        resultados, dedPedido, dedGanha, presenca, defAntes, cura));
}

function cmdRepor(ctx, p, e, agora, salvarDB, responder) {
    if (!e.matriculado) {
        return responder('🏫 Só alunos matriculados podem repor aulas.\n\nA matrícula abre a partir do *Grau 3* com *!escola matricular*.');
    }
    const antes = e.defasagem || 0;
    if (antes <= 0) {
        return responder('✅ Você não tem defasagem para repor. Continue assistindo às aulas!');
    }
    const custo = Escola.CONFIG.reposicao_custo;
    const saldo = Number(p.moeda) || 0;
    if (saldo < custo) {
        return responder(`💴 A reposição custa *${custo}* Iene e você tem *${saldo}*.\n\nJunte a moeda fazendo missões e exorcismos.`);
    }
    p.moeda = saldo - custo;
    e.defasagem = Math.max(0, antes - Escola.CONFIG.reposicao_qtd);
    salvarDB(ctx.db);
    let t = `🛠️ *REPOSIÇÃO DE AULA*\n\n`;
    t += `➔ Defasagem: ${antes} → *${e.defasagem}*\n`;
    t += `➔ Custo: 💴 ${custo} (saldo: ${p.moeda})\n`;
    t += e.defasagem > 0
        ? `${defasagemTexto(e)}\n➔ Se precisar, repita com *!escola repor*.`
        : '✅ *Defasagem zerada!* Seu treino voltou ao rendimento total.';
    return responder(t);
}

function cmdMatricular(ctx, p, e, agora, salvarDB, responder) {
    if (e.matriculado) {
        return responder(`🏫 Você já está matriculado desde ${dataBR(e.matriculado_em)}.\n\nUse *!escola* para ver a aula do dia.`);
    }
    if ((p.patamar || 0) < 1) {
        return responder(`🔒 A matrícula na Escola Jujutsu exige *Grau 3* ou superior.\n\nVocê está no *${Universos.rotuloPatamar(2, p)}*. Suba de grau com *!rpg avancar*.`);
    }
    matricular(p, 'manual', agora);
    salvarDB(ctx.db);
    const info = Escola.infoMaputo(agora);
    const aula = Escola.aulaDoDia(info.diaSemana);
    let t = `🏫 *MATRÍCULA CONFIRMADA!*\n\nVocê agora é aluno da Escola Jujutsu.\n`;
    t += `📌 Faltas e presenças passam a contar a partir de hoje.\n`;
    t += `🗓️ *Semana:* as aulas são de segunda a sexta (13h e 19h) e a de sábado é opcional.\n`;
    if (aula) {
        t += `\n📅 *Hoje (${Escola.NOME_DIA[info.diaSemana]}):* ${aula.emoji} ${aula.nome} com ${aula.professor}.\n`;
        if (Escola.turnoAberto(info.minutos)) t += '✅ A janela está aberta — use *!escola entrar*.\n';
    }
    t += '\n➔ Veja tudo com *!escola*.';
    return responder(t);
}

// ── Entrada do módulo ───────────────────────────────────────────

async function executar(ctx, sub, args = []) {
    const { personagem: p, universoId, responder } = ctx;
    if (!ctx.isGroup) {
        return responder('❌ A Escola Jujutsu existe dentro dos grupos! Entre num grupo com o universo 🌀 Jujutsu Kaisen ligado. 🌊');
    }
    if (ctx.db && ctx.from && !Universos.universoLigado(ctx.db, ctx.from, 2)) {
        return responder('🔒 O universo 🌀 *Jujutsu Kaisen* não está ligado neste grupo.\n\nPeça a um administrador para usar *!universo 2 on*.');
    }
    if (Number(universoId) !== 2) {
        return responder('🏫 A Escola Jujutsu existe apenas no universo 🌀 Jujutsu Kaisen.');
    }

    const agora = agoraDe(ctx);
    Jogador.regenerarEnergias(p, agora);
    const e = garantirEscola(p);
    const acao = semAcento((args || [])[0] || '');
    const info = Escola.infoMaputo(agora);

    // Pergunta vencida não deve segurar a falta do dia nem aparecer como aberta.
    let limpouPendente = false;
    if (e.pendente && agora > (e.pendente.expira_em || 0)) {
        e.pendente = null;
        limpouPendente = true;
    }

    if (acao === 'matricular' || acao === 'matricula') {
        return cmdMatricular(ctx, p, e, agora, ctx.salvarDB, responder);
    }

    const faltasInfo = sincronizarFaltas(p, agora);
    atualizarNotaSemana(p, agora);

    if (!acao || acao === 'info' || acao === 'status' || acao === 'hoje') {
        if (faltasInfo.faltas > 0 || limpouPendente) ctx.salvarDB(ctx.db);
        return responder(textoInfo(p, e, info, faltasInfo.faltas));
    }
    if (acao === 'entrar' || acao === 'assistir' || acao === 'aula') {
        return cmdEntrar(ctx, p, e, info, args, agora, ctx.salvarDB, responder);
    }
    if (acao === 'responder' || acao === 'resposta' || acao === 'resp') {
        return cmdResponder(ctx, p, e, info, args, agora, ctx.salvarDB, responder);
    }
    if (acao === 'repor' || acao === 'reposicao' || acao === 'recuperar') {
        return cmdRepor(ctx, p, e, agora, ctx.salvarDB, responder);
    }

    return responder(
        '🏫 *ESCOLA JUJUTSU*\n\n' +
        '➔ *!escola* — aula do dia, turnos e situação.\n' +
        '➔ *!escola matricular* — a partir do Grau 3.\n' +
        '➔ *!escola entrar [atributo]* — assistir dentro do turno.\n' +
        '➔ *!escola responder 1|2|3* — responder à pergunta.\n' +
        '➔ *!escola repor* — reduzir a defasagem.'
    );
}

// ── Aviso de turno (sem cron) ───────────────────────────────────
// Chamado pelo index.js depois de uma ação do RPG no grupo. Usa o estado do
// próprio jogador ativo e grava o aviso no grupo para não repetir o turno.
// Busca, no db do grupo, algum aluno matriculado no universo 2.
function acharAlunoMatriculado(db) {
    if (!db || !db.usuarios) return null;
    for (const u of Object.values(db.usuarios)) {
        const r = (u && u.rpg) || {};
        const lista = r.personagens ? Object.values(r.personagens) : [];
        for (const p of lista) {
            if (p && p.universo === 2 && p.escola && p.escola.matriculado) return p;
        }
    }
    return null;
}

async function avisarTurno(ctx, p, agora = Date.now()) {
    if (!ctx || !ctx.isGroup) return false;

    // O aviso vale para o grupo: se quem agiu não é aluno matriculado,
    // usa o primeiro aluno matriculado no universo 2.
    let e;
    if (!p || !p.escola || !p.escola.matriculado) {
        p = acharAlunoMatriculado(ctx.db) || null;
        if (!p) return false;
    }
    e = garantirEscola(p);
    if (!e.matriculado) return false;

    const info = Escola.infoMaputo(agora);
    if (e.presencas.includes(info.dia)) return false;
    if (e.pendente && e.pendente.dia === info.dia && agora <= (e.pendente.expira_em || 0)) return false;

    const aula = Escola.aulaDoDia(info.diaSemana);
    if (!aula) return false;
    const turno = Escola.turnoEmAviso(info.minutos);
    if (!turno) return false;

    // Mantém a defasagem exibida no aviso em dia (o aviso já vai salvar o grupo).
    sincronizarFaltas(p, agora);

    const cfg = Universos.configRpgGrupo(ctx.db, ctx.from);
    if (!cfg) return false;
    if (!cfg.escola_avisos || cfg.escola_avisos.dia !== info.dia) {
        cfg.escola_avisos = { dia: info.dia, turnos: [] };
    }
    if (cfg.escola_avisos.turnos.includes(turno.id)) return false;
    cfg.escola_avisos.turnos.push(turno.id);
    try { ctx.salvarDB(ctx.db); } catch (err) { /* o fluxo principal também salva */ }

    const aberto = Escola.turnoAberto(info.minutos);
    const quando = aberto
        ? '✅ A janela está aberta agora.'
        : `⏰ Começa em ${fmtFalta(turno.hora * 60 - info.minutos)}.`;
    const texto = `🏫 *ESCOLA JUJUTSU — ${turno.nome}*\n` +
        `${aula.emoji} Aula de hoje: *${aula.nome}* com *${aula.professor}*.\n` +
        `➔ Treina: ${listaAtributos(p, aula.atributos)}\n` +
        `${quando}\n` +
        `➔ Entre com *!escola entrar*. · 📉 Defasagem: ${e.defasagem || 0}/${MAX_DEFASAGEM}`;

    try {
        await ctx.sock.sendMessage(ctx.from, { text: texto }, { quoted: ctx.msg });
    } catch (err) {
        console.error('[RPG] Falha ao avisar turno da escola:', (err && err.message) || err);
        return false;
    }
    return true;
}

module.exports = {
    executar,
    matricular,
    garantirEscola,
    sincronizarFaltas,
    atualizarNotaSemana,
    registrarPresenca,
    concederXp,
    avisarTurno
};
