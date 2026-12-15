// modulos/outros.js
const criarUsuarioPadrao = require('./usuarioPadrao');
const { resolverIdentidade, obterAlvo } = require('./jidUtils');
const Estilo = require('../estilo');

const outrosModulo = async (sock, msg, comando, args, db, salvarDB) => {
    try {
        const from = msg.key.remoteJid;
        // v2: usa o resolvedor de identidade central (antes fazia a limpeza de
        // ":dispositivo" na mão e não tratava @lid — mesmo problema de
        // fragmentação de conta corrigido nos outros módulos).
        const sender = resolverIdentidade(msg.key);

        if (!db.usuarios) db.usuarios = {};
        if (!db.usuarios[sender]) {
            db.usuarios[sender] = criarUsuarioPadrao();
        }

        const u = db.usuarios[sender];

        switch (comando) {
            case 'menuoutros': {
                const txtMenuOutros = Estilo.menu({
                    emoji: '📊',
                    titulo: 'Perfil',
                    subtitulo: 'sua identidade no Leicybot',
                    secoes: [
                        { emoji: '👤', nome: 'IDENTIDADE', itens: [
                            '*!perfil* — seu cartão (responda alguém para ver o dela)',
                            '*!setbio [texto]* — altera a biografia',
                            '*!setidade [número]* — define sua idade',
                            '*!setapelido [nome]* — define seu apelido',
                            '*!setsigno [signo]* — define seu signo',
                            '*!setaniversario [DD/MM]* — cadastra aniversário',
                            '*!aniversarios* — lista aniversários do grupo',
                            '*!meuid* — mostra seu ID'
                        ]},
                        { emoji: '💍', nome: 'CASAMENTO', itens: [
                            'O casamento virtual mora no *!menujogos*',
                            'Comandos: *!casar* · *!aceitar* · *!divorciar*'
                        ]}
                    ],
                    rodapeTexto: '*!nivel* mostra seu nível por mensagens'
                });
                await sock.sendMessage(from, { text: txtMenuOutros }, { quoted: msg });
                break;
            }

            case 'perfil': {
                // v2: responder à mensagem de alguém mostra o perfil dessa pessoa,
                // igual o !gold — mesma mecânica de marcar/responder (obterAlvo).
                const alvoPerfilMarcado = obterAlvo(msg);
                let alvoPerfilId = sender;
                if (alvoPerfilMarcado && alvoPerfilMarcado !== sender) {
                    if (!db.usuarios[alvoPerfilMarcado]) db.usuarios[alvoPerfilMarcado] = criarUsuarioPadrao();
                    alvoPerfilId = alvoPerfilMarcado;
                }
                const uPerfilAlvo = db.usuarios[alvoPerfilId];

                const linhasPerfil = [
                    `👤 *Marcador:* @${alvoPerfilId.split('@')[0]}`,
                    uPerfilAlvo.apelido ? `🏷️ *Apelido:* ${uPerfilAlvo.apelido}` : null,
                    `🎂 *Idade:* ${uPerfilAlvo.idade || "Não informada"}`,
                    uPerfilAlvo.aniversario ? `🎉 *Aniversário:* ${uPerfilAlvo.aniversario}` : null,
                    uPerfilAlvo.signo ? `♈ *Signo:* ${uPerfilAlvo.signo}` : null,
                    `💍 *Estado civil:* ${uPerfilAlvo.estado_civil || "Solteiro(a)"}`,
                    `📝 *Biografia:* ${uPerfilAlvo.bio || "Sem bio definida."}`
                ].filter(Boolean);

                // Resumo do RPG (só aparece se a pessoa tem personagem). Qualquer falha aqui é ignorada
                // pra nunca quebrar o !perfil.
                try {
                    const resumoRpg = require('./rpg/textos').resumoRpg(uPerfilAlvo);
                    if (resumoRpg) {
                        linhasPerfil.push('');
                        String(resumoRpg).split('\n').forEach(l => linhasPerfil.push(l));
                    }
                } catch (e) { console.error('[Perfil] Erro ao montar o resumo do RPG:', (e && e.message) || e); }

                const txtPerfil = Estilo.bloco({
                    emoji: '👤',
                    titulo: 'Perfil',
                    subtitulo: 'cartão de usuário',
                    linhas: linhasPerfil
                });

                await sock.sendMessage(from, { text: txtPerfil, mentions: [alvoPerfilId] }, { quoted: msg });
                break;
            }

            case 'setbio': {
                const novaBio = args.join(" ").trim();
                if (!novaBio) return sock.sendMessage(from, { text: "❌ Digite a nova biografia! Ex: `!setbio Programador nas horas vagas`" }, { quoted: msg });
                u.bio = novaBio;
                salvarDB(db);
                await sock.sendMessage(from, { text: "✅ *Biografia atualizada com sucesso!*" }, { quoted: msg });
                break;
            }

            case 'setidade': {
                const novaIdade = args[0];
                if (!novaIdade || isNaN(novaIdade) || Number(novaIdade) <= 0 || Number(novaIdade) > 120) {
                    return sock.sendMessage(from, { text: "❌ Informe uma idade válida em números (entre 1 e 120)!" }, { quoted: msg });
                }
                u.idade = `${novaIdade} anos`;
                salvarDB(db);
                await sock.sendMessage(from, { text: `✅ *Idade definida para ${novaIdade} anos!*` }, { quoted: msg });
                break;
            }

            case 'setapelido': {
                const ap = args.join(' ').trim();
                if (!ap) return sock.sendMessage(from, { text: '❌ Uso: *!setapelido [apelido]*' }, { quoted: msg });
                if (ap.length > 25) return sock.sendMessage(from, { text: '❌ Apelido muito longo (máx 25 caracteres).' }, { quoted: msg });
                u.apelido = ap; salvarDB(db);
                return sock.sendMessage(from, { text: `✅ Apelido definido para *${ap}*.` }, { quoted: msg });
            }

            case 'setsigno': {
                const s = args.join(' ').trim().toLowerCase();
                const validos = ['aries','touro','gemeos','gêmeos','cancer','câncer','leao','leão','virgem','libra','escorpiao','escorpião','sagitario','sagitário','capricornio','capricórnio','aquario','aquário','peixes'];
                if (!s || !validos.includes(s)) return sock.sendMessage(from, { text: '❌ Uso: *!setsigno [signo]* — ex: `!setsigno leao`' }, { quoted: msg });
                u.signo = s; salvarDB(db);
                return sock.sendMessage(from, { text: `✅ Signo definido para *${s}*.` }, { quoted: msg });
            }

            case 'setaniversario': {
                const m = args.join(' ').trim().match(/(\d{1,2})[\/\-.](\d{1,2})/);
                if (!m) return sock.sendMessage(from, { text: '❌ Uso: *!setaniversario DD/MM* — ex: `!setaniversario 21/03`' }, { quoted: msg });
                const d = String(m[1]).padStart(2,'0'); const mo = String(m[2]).padStart(2,'0');
                const dia = +m[1], mes = +m[2];
                if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return sock.sendMessage(from, { text: '❌ Data inválida.' }, { quoted: msg });
                u.aniversario = `${d}/${mo}`; salvarDB(db);
                return sock.sendMessage(from, { text: `🎂 Aniversário definido para *${d}/${mo}*.` }, { quoted: msg });
            }

            case 'aniversarios': {
                // lista aniversariantes do grupo (dos que têm aniversario cadastrado)
                if (!from.endsWith('@g.us')) return sock.sendMessage(from, { text: '❌ Use este comando em um grupo.' }, { quoted: msg });
                try {
                    const meta = await sock.groupMetadata(from);
                    const ids = meta.participants.map(p => p.id);
                    const lista = ids.map(id => ({ id, u: db.usuarios[id] })).filter(x => x.u && x.u.aniversario);
                    if (!lista.length) return sock.sendMessage(from, { text: '📭 Ninguém cadastrou aniversário ainda. Use *!setaniversario DD/MM*.' }, { quoted: msg });
                    lista.sort((a,b) => {
                        const [da,ma]=a.u.aniversario.split('/').map(Number); const [dbb,mb]=b.u.aniversario.split('/').map(Number);
                        return (ma*100+da) - (mb*100+dbb);
                    });
                    const linhas = lista.map(x => `🎂 @${x.id.split('@')[0]} — ${x.u.aniversario}`).join('\n');
                    return sock.sendMessage(from, { text: `🎉 *ANIVERSÁRIOS DO GRUPO*\n\n${linhas}`, mentions: lista.map(x=>x.id) }, { quoted: msg });
                } catch (e) { return sock.sendMessage(from, { text: '❌ Erro ao listar aniversários.' }, { quoted: msg }); }
            }

            case 'meuid': {
                return sock.sendMessage(from, { text: `🆔 Seu ID: ${sender}` }, { quoted: msg });
            }

            default:
                break;
        }
    } catch (error) {
        console.error("Erro interno detectado no outros.js: ", error);
    }
};

module.exports = outrosModulo;
module.exports.outrosModulo = outrosModulo;
module.exports.default = outrosModulo;
