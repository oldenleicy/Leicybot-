// modulos/rpg/mentor.js
// Entrega 7I — Recrutamento e mentoria (aceitar/recusar/pedir).
//
// Comandos:
//   !rpg mentor                 -> status (mentor atual / convite pendente)
//   !rpg mentor aceitar         -> aceita convite pendente
//   !rpg mentor recusar         -> recusa convite pendente (NPC só volta em 7 dias)
//   !rpg mentor [npc]           -> pede mentoria ao NPC (aceita/recusa por regras)

const Jogador = require('./jogador');
const NPCS = require('./dados/jjk_npcs');
const Presenca = require('./presenca');

const SETE_DIAS = 7 * 24 * 60 * 60 * 1000;
const TRES_DIAS = 3 * 24 * 60 * 60 * 1000;

// Especialidades (atributos que recebem bônus de treino com o mentor)
const ESPECIALIDADES = {
    gojo:     { nome: 'Energia e percepção', attrs: ['energia', 'controle_energia', 'percepcao', 'encantamento'] },
    nanami:   { nome: 'Técnica e controle',  attrs: ['controle_energia', 'intelecto', 'vontade', 'controle_corporal'] },
    yaga:     { nome: 'Fundamentos',          attrs: ['energia', 'controle_energia', 'intelecto'] },
    maki:     { nome: 'Corpo e armas',       attrs: ['forca', 'velocidade', 'agilidade', 'vigor', 'armas', 'controle_corporal'] },
    kusakabe: { nome: 'Armas e agilidade',   attrs: ['armas', 'agilidade', 'velocidade', 'controle_corporal'] },
    ieiri:    { nome: 'Energia reversa',     attrs: ['encantamento', 'controle_energia', 'vontade'] },
    mei:      { nome: 'Percepção e tática',  attrs: ['percepcao', 'sensacao', 'intelecto', 'controle_energia'] },
    'mei mei':{ nome: 'Percepção e tática',  attrs: ['percepcao', 'sensacao', 'intelecto', 'controle_energia'] },
    utahime:  { nome: 'Suporte e energia',    attrs: ['energia', 'controle_energia', 'encantamento', 'vontade'] }
};

function semAcento(texto) {
    return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function nomeNpc(npcId) {
    const n = NPCS.obterNpc(npcId);
    return n ? n.nome : npcId;
}

function especialidadeDoMentor(npcId) {
    const k = String(npcId || '').toLowerCase().trim();
    return ESPECIALIDADES[k] || null;
}

function bonusTreinoMentor(personagem, atributo) {
    try {
        if (!personagem || !personagem.mentor) return null;
        const esp = especialidadeDoMentor(personagem.mentor);
        if (!esp || !Array.isArray(esp.attrs)) return null;
        if (!esp.attrs.includes(atributo)) return null;
        return { mentor: personagem.mentor, nome: nomeNpc(personagem.mentor), bonus: 0.15, especialidade: esp.nome };
    } catch (e) { return null; }
}

function garantir(p) {
    Jogador.garantirNpc(p);
    if (p.mentor === undefined) p.mentor = null;
    return p;
}

function fmtCooldown(ms) {
    if (!ms || ms <= 0) return 'agora';
    const h = Math.ceil(ms / (60 * 60 * 1000));
    if (h < 24) return `${h}h`;
    const d = Math.ceil(h / 24);
    return `${d}d`;
}

function statusMentor(ctx) {
    const { personagem: p, responder } = ctx;
    garantir(p);
    const convite = Presenca.conviteAtivo(p);
    const mentorNome = p.mentor ? nomeNpc(p.mentor) : 'nenhum';
    let t = `🎓 *Mentoria (Jujutsu)*\n\n`;
    t += `• Mentor atual: *${mentorNome}*`;
    if (p.mentor) {
        const esp = especialidadeDoMentor(p.mentor);
        if (esp) t += ` (${esp.nome})`;
    }
    t += `\n`;
    if (p.mentor) {
        const cd = p.npc && p.npc.cooldowns && Number(p.npc.cooldowns._troca_mentor || 0);
        if (cd > Date.now()) t += `• Troca de mentor liberada em: ${fmtCooldown(cd - Date.now())}\n`;
    }
    if (convite) {
        t += `• Convite pendente: *${nomeNpc(convite.npcId)}* (${Presenca.motivoTexto(convite.motivo)})\n`;
        t += `  Compatibilidade: ${convite.compat}/100\n`;
        t += `  Use *!rpg mentor aceitar* ou *!rpg mentor recusar*.\n`;
        t += `  Ou converse: *!rpg falar ${convite.npcId} [mensagem]*\n`;
    } else {
        t += `• Convite pendente: nenhum\n`;
    }
    t += `\n*Mentores disponíveis:*\n`;
    const ids = ['gojo','nanami','yaga','maki','kusakabe','ieiri','mei mei','utahime'];
    ids.forEach(id => {
        const esp = especialidadeDoMentor(id);
        if (!esp) return;
        const cdNeg = Presenca.cooldownAtivo(p, id, 'negativa_ate');
        const cdRec = Presenca.cooldownAtivo(p, id, 'recusa_ate');
        const marca = p.mentor === id ? ' ✅' : '';
        const bloqueio = cdNeg ? ' (negativa: cooldown)' : (cdRec ? ' (recusou: cooldown)' : '');
        t += `• ${nomeNpc(id)} — ${esp.nome}${marca}${bloqueio}\n`;
    });
    t += `\n➔ *!rpg mentor [npc]* — pedir mentoria (ex: *!rpg mentor nanami*)`;
    return responder(t);
}

async function aceitar(ctx) {
    const { personagem: p, responder, db, salvarDB } = ctx;
    garantir(p);
    const convite = Presenca.conviteAtivo(p);
    if (!convite) return responder('❌ Você não tem convite pendente.');
    if (p.mentor && p.mentor === convite.npcId) {
        Presenca.limparConvite(p);
        salvarDB(db);
        return responder(`ℹ️ ${nomeNpc(convite.npcId)} já é seu mentor.`);
    }
    // troca de mentor tem intervalo de 7 dias (simples: se já tem mentor, exige cooldown)
    const n = p.npc;
    if (p.mentor && n && n.cooldowns && n.cooldowns._troca_mentor && Number(n.cooldowns._troca_mentor) > Date.now()) {
        return responder('⏳ Você trocou de mentor recentemente. Aguarde 7 dias para trocar de novo.');
    }
    if (p.mentor) {
        if (!n.cooldowns._troca_mentor) n.cooldowns._troca_mentor = 0;
        n.cooldowns._troca_mentor = Date.now() + SETE_DIAS;
    }
    p.mentor = convite.npcId;
    Presenca.limparConvite(p);
    salvarDB(db);
    return responder(`✅ Você aceitou o convite. *${nomeNpc(p.mentor)}* agora é seu mentor!\n\nEle dá bônus de treino nos atributos da especialidade dele.`);
}

async function recusar(ctx) {
    const { personagem: p, responder, db, salvarDB } = ctx;
    garantir(p);
    const convite = Presenca.conviteAtivo(p);
    if (!convite) return responder('❌ Você não tem convite pendente.');
    const npcId = convite.npcId;
    Presenca.setCooldown(p, npcId, 'recusa_ate', SETE_DIAS);
    Presenca.limparConvite(p);
    salvarDB(db);
    return responder(`🫴 Você recusou o convite de *${nomeNpc(npcId)}*. Ele só voltará a convidar depois de 7 dias.`);
}

async function pedirMentoria(ctx, npcIdRaw) {
    const { personagem: p, responder, db, salvarDB } = ctx;
    garantir(p);
    const npc = NPCS.obterNpc(npcIdRaw);
    if (!npc) {
        return responder('❌ NPC desconhecido. Use: gojo, yaga, nanami, ieiri, kusakabe, mei mei, utahime, maki.');
    }
    const npcId = npc.id;

    if (p.mentor === npcId) return responder(`ℹ️ *${npc.nome}* já é seu mentor.`);

    // cooldown por negativa final
    if (Presenca.cooldownAtivo(p, npcId, 'negativa_ate')) {
        return responder(`⏳ *${npc.nome}* já recusou você recentemente. Tente de novo em alguns dias (cooldown de 3 dias após negativa).`);
    }
    // cooldown por recusa do jogador (não faz sentido pedir logo, mas permitimos — o NPC decide)

    const comp = Presenca.compatibilidade(p, npcId);
    // regras especiais simples
    const motivo = Presenca.detectarMotivo(p);

    if (comp >= 60) {
        // aceita direto
        if (p.mentor) {
            const n = p.npc;
            if (n.cooldowns && n.cooldowns._troca_mentor && Number(n.cooldowns._troca_mentor) > Date.now()) {
                return responder('⏳ Você trocou de mentor recentemente. Aguarde 7 dias para trocar de novo.');
            }
            n.cooldowns._troca_mentor = Date.now() + SETE_DIAS;
        }
        p.mentor = npcId;
        Presenca.limparConvite(p);
        salvarDB(db);
        return responder(`✅ *${npc.nome}* aceitou ser seu mentor.\nCompatibilidade: ${comp}/100.\n\n"Boa. Vamos trabalhar."`);
    }

    if (comp >= 35) {
        // hesita: cria convite/conversa pendente
        Presenca.criarConvite(p, npcId, (motivo && motivo.npc === npcId) ? motivo.motivo : 'observacao');
        salvarDB(db);
        return responder(`🤔 *${npc.nome}* ficou em dúvida (compatibilidade ${comp}/100).\n\n"Mostre que vale a pena. Fale comigo e me convença." \n\n➔ *!rpg falar ${npcId} [mensagem]* — conversar\n➔ *!rpg mentor aceitar* — aceitar convite\n➔ *!rpg mentor recusar* — recusar`);
    }

    // recusa com cooldown
    Presenca.setCooldown(p, npcId, 'negativa_ate', TRES_DIAS);
    salvarDB(db);
    // sugestão simples
    let sugestao = '';
    const alt = Presenca.detectarMotivo(p);
    if (alt && alt.npc !== npcId) sugestao = `\n\nSugestão: tente *!rpg mentor ${alt.npc}* (mais compatível com seu perfil).`;
    return responder(`❌ *${npc.nome}* recusou por enquanto (compatibilidade ${comp}/100).\n\n"Não é o momento. Treine mais e volte depois."${sugestao}`);
}

async function executar(ctx, sub, args = []) {
    const { personagem: p, responder } = ctx;
    if (!p) return responder('❌ Você precisa de um personagem no universo 2.');
    garantir(p);
    const acao = semAcento((args || [])[0] || '');

    if (!acao) return statusMentor(ctx);
    if (acao === 'aceitar') return aceitar(ctx);
    if (acao === 'recusar') return recusar(ctx);
    // pedir mentoria a um NPC
    return pedirMentoria(ctx, args[0]);
}

module.exports = { executar, bonusTreinoMentor, especialidadeDoMentor, ESPECIALIDADES };
