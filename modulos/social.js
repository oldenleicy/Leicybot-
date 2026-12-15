// modulos/social.js
// Comandos sociais/diversão extras (offline). Expansão do catálogo.
const Estilo = require('../estilo');
const criarUsuarioPadrao = require('./usuarioPadrao');
const { resolverIdentidade, obterAlvo } = require('./jidUtils');

function garantir(db, jid) {
    if (!db.usuarios[jid]) db.usuarios[jid] = criarUsuarioPadrao();
    return db.usuarios[jid];
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

const PIADAS = [
    'Por que o livro de matemática se suicidou? Porque tinha muitos problemas.',
    'O que o pato disse para a pata? Vem quá!',
    'Por que o computador foi ao médico? Porque estava com vírus.',
    'Qual é o cúmulo da força? Dobrar a esquina.',
    'Por que o esqueleto não brigou com ninguém? Porque não tinha estômago pra isso.',
    'O que a impressora disse para a outra? Essa folha é sua ou é impressão minha?',
    'Por que o peixe não gosta de jogar futebol? Porque tem medo da rede.',
    'Qual é o contrário de volátil? Vem cá sobrinho.'
];
const FATOS = [
    'O mel nunca estraga. Potes com milhares de anos ainda são comestíveis.',
    'Polvos têm três corações e sangue azul.',
    'Bananas são berries, mas morangos não.',
    'O coração de um camarão fica na cabeça.',
    'Um dia em Vênus é maior que um ano em Vênus.',
    'As formigas não têm pulmões.',
    'A água quente congela mais rápido que a fria em alguns casos (efeito Mpemba).',
    'Tubarões existem há mais tempo que árvores.'
];
const CONSELHOS = [
    'Beba água e descanse um pouco — seu futuro eu agradece.',
    'Não compare seu capítulo 1 com o capítulo 20 de alguém.',
    'Faça o básico bem feito todos os dias.',
    'Guarde um pouco do que ganha antes de gastar.',
    'Se errar, aprenda rápido e siga em frente.',
    'Durma bem: é produtividade disfarçada.',
    'Seja gentil — todo mundo está lutando uma batalha que você não vê.'
];
const CANTADAS = [
    'Você é Wi-Fi? Porque estou sentindo uma conexão.',
    'Seu nome é Google? Porque você tem tudo que eu procurei.',
    'Você não é GPS, mas me fez encontrar o caminho certo.',
    'Se beleza fosse tempo, você seria eternidade.',
    'Você é um empréstimo? Porque tem meu interesse todo.'
];
const ELOGIOS = [
    'você tem uma energia muito boa!',
    'seu jeito ilumina o grupo.',
    'você manda bem demais nisso.',
    'dá pra ver o quanto você é gente boa.',
    'você é mais incrível do que imagina.'
];
const BOLA8 = [
    'Com certeza.', 'Sim, definitivamente.', 'Sem dúvida.', 'Pelo que vejo, sim.',
    'Provavelmente.', 'Os sinais apontam que sim.', 'Resposta nebulosa, tente de novo.',
    'Pergunte depois.', 'Melhor não te dizer agora.', 'Não conte com isso.',
    'Minha resposta é não.', 'Fontes dizem que não.', 'Muito duvidoso.'
];
const EUNUNCA = [
    'Eu nunca fingi estar doente para não ir a um compromisso.',
    'Eu nunca stalkeei alguém por horas.',
    'Eu nunca mandei mensagem para a pessoa errada.',
    'Eu nunca ri numa situação séria.',
    'Eu nunca comi a comida de alguém sem pedir.',
    'Eu nunca passei o dia todo de pijama.',
    'Eu nunca cantei no chuveiro como se fosse um show.'
];
const VERDADES = [
    'Qual foi a última mentira que você contou?',
    'Qual é seu maior medo?',
    'Quem aqui você chamaria para uma aventura?',
    'Qual hábito você quer largar?',
    'Qual foi seu momento mais vergonhoso?'
];
const DESAFIOS = [
    'Mande um elogio para a última pessoa que falou no chat.',
    'Escreva seu nome ao contrário.',
    'Mande um emoji que descreva seu dia.',
    'Fale uma verdade sobre você em uma frase.',
    'Fique 1 minuto sem mandar mensagem (se conseguir 😄).'
];
const SIGNOS_TXT = {
    aries:'energia e coragem em alta.', touro:'paciência e foco no que importa.',
    gemeos:'comunicação afiada hoje.', cancer:'sensibilidade e cuidado com os seus.',
    leao:'confiança brilhando.', virgem:'organização vai te salvar.',
    libra:'equilíbrio nas decisões.', escorpiao:'intensidade e mistério.',
    sagitario:'vontade de explorar o novo.', capricornio:'disciplina trazendo resultado.',
    aquario:'ideias fora da caixa.', peixes:'intuição forte.'
};

const socialModulo = async (sock, msg, comando, args, db, salvarDB) => {
    try {
        const from = msg.key.remoteJid;
        const sender = resolverIdentidade(msg.key);
        if (!db.usuarios) db.usuarios = {};
        if (!db.usuarios[sender]) db.usuarios[sender] = criarUsuarioPadrao();
        const u = db.usuarios[sender];
        const texto = args.join(' ').trim();

        switch (comando) {
            case 'piada': return sock.sendMessage(from, { text: `😂 ${pick(PIADAS)}` }, { quoted: msg });
            case 'fato': return sock.sendMessage(from, { text: `🧠 *Fato:* ${pick(FATOS)}` }, { quoted: msg });
            case 'conselho': return sock.sendMessage(from, { text: `💡 ${pick(CONSELHOS)}` }, { quoted: msg });
            case 'cantada': return sock.sendMessage(from, { text: `😏 ${pick(CANTADAS)}` }, { quoted: msg });
            case 'elogio': {
                const alvo = obterAlvo(msg);
                if (alvo) {
                    if (!db.usuarios[alvo]) db.usuarios[alvo] = criarUsuarioPadrao();
                    return sock.sendMessage(from, { text: `✨ @${alvo.split('@')[0]}, ${pick(ELOGIOS)}`, mentions: [alvo] }, { quoted: msg });
                }
                return sock.sendMessage(from, { text: `✨ @${sender.split('@')[0]}, ${pick(ELOGIOS)}`, mentions: [sender] }, { quoted: msg });
            }
            case 'ship': {
                const ctx = msg.message?.extendedTextMessage?.contextInfo;
                const menc = ctx?.mentionedJid || [];
                let a = sender;
                let b = menc[0] || null;
                if (menc.length >= 2) { a = menc[0]; b = menc[1]; }
                if (!b) {
                    // ship com autor citado
                    if (ctx?.participant) b = ctx.participant;
                }
                if (!b || b === a) return sock.sendMessage(from, { text: '❌ Marque duas pessoas. Ex: *!ship @a @b* (ou marque 1 pra shippar com você)' }, { quoted: msg });
                const pct = Math.floor(Math.random() * 101);
                const barraTam = 10;
                const cheios = Math.round((pct/100)*barraTam);
                const barra = '█'.repeat(cheios) + '░'.repeat(barraTam-cheios);
                let msgShip = 'Tem futuro! 💞';
                if (pct < 25) msgShip = 'Ih... melhor serem amigos. 😅';
                else if (pct < 50) msgShip = 'Talvez com conversa role. 🤔';
                else if (pct < 80) msgShip = 'Combinação boa! 💘';
                else msgShip = 'ALMA GÊMEA! 🔥';
                return sock.sendMessage(from, { text: `💘 *SHIP*\n\n@${a.split('@')[0]} + @${b.split('@')[0]}\n\n${barra} *${pct}%*\n${msgShip}`, mentions: [a,b] }, { quoted: msg });
            }
            case 'chance': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!chance [algo]* — ex: `!chance eu ficar rico`' }, { quoted: msg });
                const pct = Math.floor(Math.random() * 101);
                return sock.sendMessage(from, { text: `📊 Chance de *${texto}*: *${pct}%*` }, { quoted: msg });
            }
            case 'bola8': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Faça uma pergunta. Ex: `!bola8 vou ganhar hoje?`' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🎱 *Pergunta:* ${texto}\n*Resposta:* ${pick(BOLA8)}` }, { quoted: msg });
            }
            case 'eununca':
                return sock.sendMessage(from, { text: `🙈 *Eu nunca...*\n${pick(EUNUNCA)}` }, { quoted: msg });
            case 'verdade':
                return sock.sendMessage(from, { text: `😇 *Verdade:*\n${pick(VERDADES)}` }, { quoted: msg });
            case 'desafio':
                return sock.sendMessage(from, { text: `😈 *Desafio:*\n${pick(DESAFIOS)}` }, { quoted: msg });
            case 'quem': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!quem [pergunta]* — ex: `!quem é o mais bonito?`' }, { quoted: msg });
                // escolhe um participante aleatório do grupo se possível
                let escolhido = sender;
                try {
                    if (from.endsWith('@g.us')) {
                        const meta = await sock.groupMetadata(from);
                        const parts = meta.participants.map(p => p.id).filter(Boolean);
                        if (parts.length) escolhido = pick(parts);
                    }
                } catch (_) {}
                return sock.sendMessage(from, { text: `🤔 *Quem ${texto.replace(/^\s*é\s*/i,'')}?*\n\n👉 @${escolhido.split('@')[0]}!`, mentions: [escolhido] }, { quoted: msg });
            }
            case 'top5': {
                const tema = texto || 'mais gente boa do grupo';
                if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: '❌ Use este comando em um grupo.' }, { quoted: msg });
                try {
                    const meta = await sock.groupMetadata(from);
                    let parts = meta.participants.map(p => p.id).filter(id => id && id !== sock.user?.id);
                    parts = parts.sort(() => Math.random() - 0.5).slice(0, 5);
                    const linhas = parts.map((id, i) => `${['🥇','🥈','🥉','4️⃣','5️⃣'][i]} @${id.split('@')[0]}`).join('\n');
                    return sock.sendMessage(from, { text: `🏆 *TOP 5 — ${tema}*\n\n${linhas}`, mentions: parts }, { quoted: msg });
                } catch (e) {
                    return sock.sendMessage(from, { text: '❌ Não consegui montar o top 5 agora.' }, { quoted: msg });
                }
            }
            case 'par': {
                if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: '❌ Use em um grupo.' }, { quoted: msg });
                try {
                    const meta = await sock.groupMetadata(from);
                    const parts = meta.participants.map(p => p.id).filter(Boolean).sort(() => Math.random() - 0.5);
                    if (parts.length < 2) return sock.sendMessage(from, { text: '❌ Precisa de mais gente no grupo.' }, { quoted: msg });
                    const [a,b] = parts;
                    return sock.sendMessage(from, { text: `💞 *Par do dia:*\n@${a.split('@')[0]} + @${b.split('@')[0]}`, mentions: [a,b] }, { quoted: msg });
                } catch (e) {
                    return sock.sendMessage(from, { text: '❌ Erro ao escolher o par.' }, { quoted: msg });
                }
            }

            case 'tapa': {
                const alvo = obterAlvo(msg);
                if (!alvo) return sock.sendMessage(from, { text: '❌ Marque ou responda alguém. Ex: *!tapa @membro*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🖐️ @${sender.split('@')[0]} deu um tapa em @${alvo.split('@')[0]}!`, mentions: [sender, alvo] }, { quoted: msg });
            }
            case 'cafune': {
                const alvo = obterAlvo(msg);
                if (!alvo) return sock.sendMessage(from, { text: '❌ Marque ou responda alguém. Ex: *!cafune @membro*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🥰 @${sender.split('@')[0]} fez cafuné em @${alvo.split('@')[0]}!`, mentions: [sender, alvo] }, { quoted: msg });
            }
            case 'cutucar': {
                const alvo = obterAlvo(msg);
                if (!alvo) return sock.sendMessage(from, { text: '❌ Marque ou responda alguém. Ex: *!cutucar @membro*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `👉 @${sender.split('@')[0]} cutucou @${alvo.split('@')[0]}!`, mentions: [sender, alvo] }, { quoted: msg });
            }
            case 'dancar': {
                const alvo = obterAlvo(msg);
                if (alvo) return sock.sendMessage(from, { text: `💃 @${sender.split('@')[0]} dançou com @${alvo.split('@')[0]}!`, mentions: [sender, alvo] }, { quoted: msg });
                return sock.sendMessage(from, { text: `💃 @${sender.split('@')[0]} está dançando sozinho(a)!`, mentions: [sender] }, { quoted: msg });
            }
            case 'morder': {
                const alvo = obterAlvo(msg);
                if (!alvo) return sock.sendMessage(from, { text: '❌ Marque ou responda alguém. Ex: *!morder @membro*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `😼 @${sender.split('@')[0]} mordeu @${alvo.split('@')[0]}!`, mentions: [sender, alvo] }, { quoted: msg });
            }
            case 'lamber': {
                const alvo = obterAlvo(msg);
                if (!alvo) return sock.sendMessage(from, { text: '❌ Marque ou responda alguém. Ex: *!lamber @membro*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `👅 @${sender.split('@')[0]} lambeu @${alvo.split('@')[0]}! Que situação...`, mentions: [sender, alvo] }, { quoted: msg });
            }
            case 'socar': {
                const alvo = obterAlvo(msg);
                if (!alvo) return sock.sendMessage(from, { text: '❌ Marque ou responda alguém. Ex: *!socar @membro*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🥊 @${sender.split('@')[0]} deu um soco em @${alvo.split('@')[0]}!`, mentions: [sender, alvo] }, { quoted: msg });
            }

            case 'sortehoje': {
                const coisas = ['dinheiro inesperado','uma boa notícia','um elogio sincero','uma ideia genial','paz de espírito','sorte no jogo','um lanche perfeito'];
                const pct = Math.floor(Math.random()*101);
                return sock.sendMessage(from, { text: `🍀 *Sorte de hoje de @${sender.split('@')[0]}*\n\n✨ Sorte: *${pct}%*\n🔮 Hoje você atrai: *${pick(coisas)}*`, mentions: [sender] }, { quoted: msg });
            }

            case 'signo': {
                const s = normalizarSigno(texto);
                if (!s) return sock.sendMessage(from, { text: '❌ Uso: *!signo [signo]* — ex: `!signo aries` ou `!signo 21/03`' }, { quoted: msg });
                const key = normalizarSignoKey(s);
                const msgSigno = SIGNOS_TXT[key] || 'dia interessante pela frente.';
                return sock.sendMessage(from, { text: `♈ *${s}*\n${msgSigno}\n\n_Dica: para definir seu signo no perfil use *!setsigno [signo]*._` }, { quoted: msg });
            }

            case 'personalidade': {
                const alvo = obterAlvo(msg) || sender;
                const tracos = ['criativo(a)','leal','caótico(a) do bem','estratégico(a)','carismático(a)','misterioso(a)','guerreiro(a)','calmo(a)','engraçado(a)','determinado(a)'];
                const a = pick(tracos), b = pick(tracos.filter(x=>x!==a)), c = pick(tracos.filter(x=>x!==a&&x!==b));
                return sock.sendMessage(from, { text: `🧬 *Personalidade de @${alvo.split('@')[0]}*\n\n• ${a}\n• ${b}\n• ${c}`, mentions: [alvo] }, { quoted: msg });
            }

            case 'nivel': {
                const alvo = obterAlvo(msg) || sender;
                const uu = garantir(db, alvo);
                const msgsCount = uu.mensagens_contadas || 0;
                const nivel = Math.floor(msgsCount / 50) + 1;
                const prox = nivel * 50;
                const falta = Math.max(0, prox - msgsCount);
                return sock.sendMessage(from, { text: `📈 *Nível de @${alvo.split('@')[0]}*\n\n⭐ Nível: *${nivel}*\n💬 Mensagens: *${msgsCount}*\n🎯 Faltam *${falta}* mensagens para o nível ${nivel+1}`, mentions: [alvo] }, { quoted: msg });
            }

            default:
                break;
        }
    } catch (err) {
        console.error('[SOCIAL] Erro:', err.message || err);
    }
};

function normalizarSignoKey(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,'');
}
function normalizarSigno(texto) {
    const t = String(texto || '').trim();
    if (!t) return null;
    // aceita data DD/MM
    const m = t.match(/(\d{1,2})[\/\-.](\d{1,2})/);
    if (m) {
        const dia = +m[1], mes = +m[2];
        const signos = [
            { nome:'Capricórnio', de:[12,22], ate:[1,19] },{ nome:'Aquário', de:[1,20], ate:[2,18] },{ nome:'Peixes', de:[2,19], ate:[3,20] },
            { nome:'Áries', de:[3,21], ate:[4,19] },{ nome:'Touro', de:[4,20], ate:[5,20] },{ nome:'Gêmeos', de:[5,21], ate:[6,20] },
            { nome:'Câncer', de:[6,21], ate:[7,22] },{ nome:'Leão', de:[7,23], ate:[8,22] },{ nome:'Virgem', de:[8,23], ate:[9,22] },
            { nome:'Libra', de:[9,23], ate:[10,22] },{ nome:'Escorpião', de:[10,23], ate:[11,21] },{ nome:'Sagitário', de:[11,22], ate:[12,21] }
        ];
        for (const s of signos) { const [m1,d1]=s.de,[m2,d2]=s.ate; if ((mes===m1&&dia>=d1)||(mes===m2&&dia<=d2)) return s.nome; }
    }
    const mapa = { aries:'Áries', touro:'Touro', gemeos:'Gêmeos', cancer:'Câncer', leao:'Leão', virgem:'Virgem', libra:'Libra', escorpiao:'Escorpião', sagitario:'Sagitário', capricornio:'Capricórnio', aquario:'Aquário', peixes:'Peixes' };
    const k = normalizarSignoKey(t);
    return mapa[k] || null;
}

module.exports = socialModulo;
module.exports.socialModulo = socialModulo;
module.exports.default = socialModulo;
