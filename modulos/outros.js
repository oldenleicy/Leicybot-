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
                            '*!perfil* — seu cartão global (responda alguém para ver o dela)',
                            '*!setbio [texto]* — altera a biografia do perfil',
                            '*!setidade [número]* — define sua idade'
                        ]},
                        { emoji: '💍', nome: 'CASAMENTO', itens: [
                            'O casamento virtual mora no *!menujogos*',
                            'Comandos: *!casar* · *!aceitar* · *!divorciar*'
                        ]}
                    ]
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
                    `🎂 *Idade:* ${uPerfilAlvo.idade || "Não informada"}`,
                    `💍 *Estado civil:* ${uPerfilAlvo.estado_civil || "Solteiro(a)"}`,
                    `📝 *Biografia:* ${uPerfilAlvo.bio || "Sem bio definida."}`
                ];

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
