// comandos.js
const path = require('path');
const fs = require('fs');
const ajudaTextos = require('./ajuda_textos');
const interacaoTextos = require('./interacao_textos');
const Estilo = require('./estilo');
const criarUsuarioPadrao = require('./modulos/usuarioPadrao');
const { resolverIdentidade, registrarMensagemRecente } = require('./modulos/jidUtils');

// Importação dos módulos especializados
const donoModulo = require('./modulos/dono');
const economiaModulo = require('./modulos/economia');
const admModulo = require('./modulos/adm');
const diversaoModulo = require('./modulos/diversao');
const midiaModulo = require('./modulos/midia');
const outrosModulo = require('./modulos/outros');
const jogosModulo = require('./modulos/jogos');
const infiltradoModulo = require('./modulos/infiltrado');
const rpgModulo = require('./modulos/rpg');
const utilidadesModulo = require('./modulos/utilidades');
const socialModulo = require('./modulos/social');
const mensagensCache = require('./modulos/mensagensCache');

const DONO_OFICIAL = '258877080511@s.whatsapp.net';

// Regex simples para detectar links comuns e convites de grupo do WhatsApp
const REGEX_LINK = /https?:\/\/|www\.|chat\.whatsapp\.com|wa\.me\//i;

// v2: calcula a data (dia) no fuso de Moçambique, não no fuso do servidor —
// evita que o bônus diário libere/tranque no horário errado quando o
// servidor roda em UTC (ex: Railway/Render). Mesmo fix aplicado
// separadamente no economia.js, que tem o problema no reset diário.
function obterDataMaputo() {
    return new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Maputo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// v2 (Entrega 4): devolve (criando se preciso) o sub-objeto de moderação do
// usuário PARA ESTE GRUPO especificamente — mutado_ate/advertencias/etc.
// deixam de ser globais e passam a valer só dentro do grupo onde ocorreram.
function obterModeracaoGrupo(u, groupJid) {
    if (!u.moderacao_por_grupo) u.moderacao_por_grupo = {};
    if (!u.moderacao_por_grupo[groupJid]) {
        u.moderacao_por_grupo[groupJid] = {
            mutado_ate: null,
            historico_mensagens: [],
            ultima_mensagem_slow: null,
            advertencias: []
        };
    }
    return u.moderacao_por_grupo[groupJid];
}

// ══════════════════════════════════════════════════════════════════
// TRAVA ANTI-DUPLO-CLIQUE (v2)
// Serializa a execução por usuário: se o sender já tem uma mensagem
// em processamento, a próxima espera a anterior terminar antes de
// rodar. Fecha a brecha de mandar o mesmo comando 2x rápido pra
// dobrar ganhos (!trabalhar, !minerar, !roleta, etc). Usuários
// diferentes continuam processando em paralelo normalmente.
// ══════════════════════════════════════════════════════════════════
const filaPorUsuario = new Map();
function executarNaFila(sender, tarefa) {
    const anterior = filaPorUsuario.get(sender) || Promise.resolve();
    const atual = anterior.then(tarefa);
    filaPorUsuario.set(sender, atual.catch(() => {})); // erro não trava a fila do usuário
    return atual;
}

const lidarComComando = async (sock, msg, db, salvarDB) => {
    if (!msg.message) return;
    // Guarda o original (com as chaves de mídia reais) para comandos que
    // precisam recuperar citações sem mediaKey, como !revelar.
    mensagensCache.guardar(msg);
    const sender = resolverIdentidade(msg.key);
    return executarNaFila(sender, () => processarMensagem(sock, msg, db, salvarDB, sender));
};

const processarMensagem = async (sock, msg, db, salvarDB, sender) => {
    try {
        const from = msg.key.remoteJid;
        const isGroup = from.endsWith('@g.us');

        const corpoMensagem = msg.message.conversation ||
                             msg.message.extendedTextMessage?.text ||
                             msg.message.imageMessage?.caption ||
                             msg.message.videoMessage?.caption || "";

        if (!db) db = { usuarios: {}, grupos: {}, config_bot: {} };
        if (!db.usuarios) db.usuarios = {};
        if (!db.grupos) db.grupos = {};
        if (!db.config_bot) {
            db.config_bot = {
                nome_bot: "LeicyBot",
                url_foto_menu: null, // v2: sem URL fixa por padrão — deixa o arquivo local em assets/ ser o padrão de fábrica
                manutencao: false,
                pausado: false,
                comandos_desativados: [],
                titulos_criados: ["Celestial", "4Espadas⚔️🌊", "Gavião da noite"],
                ddi_permitido: "258"
            };
        }

        if (!db.usuarios[sender]) {
            db.usuarios[sender] = criarUsuarioPadrao();
        }
        const u = db.usuarios[sender];

        // Config do grupo — inicializada aqui (não só no adm.js), porque agora
        // vários checks passivos (mute, antiflood, modo lento, fechamento
        // temporizado, bloqueio de comando por grupo) precisam dela em
        // QUALQUER mensagem, não só quando um comando de adm é chamado.
        let gConfig = null;
        if (isGroup) {
            if (!db.grupos[from]) {
                db.grupos[from] = {
                    boasvindas: false,
                    antilink: false,
                    antilink2: false,
                    fakes: false,
                    antimidia: false,
                    palavras_proibidas: [],
                    antiflood: null,      // { max, intervalo, acao: 'mute' }
                    modolento: null,      // segundos entre mensagens, ou null = desligado
                    fechado_ate: null,    // timestamp de expiração do !fechar temporizado
                    economia: true,       // modo economia/golds ativo no grupo
                    comandos_bloqueados: [],
                    regras: "Nenhuma regra definida ainda pelo comando !setregras.",
                    bv_ativo: "bv1",
                    bv1: "Seja muito bem-vindo(a) ao grupo! 🌊",
                    bv2: "Opa! Um novo integrante entrou no recinto! Respeite as regras e divirta-se. 💧",
                    bv3: "Saudações! Nova presença detectada sob o comando de Olden! 🔥"
                };
            }
            gConfig = db.grupos[from];
            // Compatibilidade: grupos criados antes da v2 podem não ter os campos novos
            if (gConfig.antimidia === undefined) gConfig.antimidia = false;
            if (!gConfig.palavras_proibidas) gConfig.palavras_proibidas = [];
            if (gConfig.antiflood === undefined) gConfig.antiflood = null;
            if (gConfig.modolento === undefined) gConfig.modolento = null;
            if (gConfig.fechado_ate === undefined) gConfig.fechado_ate = null;
            if (!gConfig.comandos_bloqueados) gConfig.comandos_bloqueados = [];
            if (gConfig.economia === undefined) gConfig.economia = true;

            // Reabertura automática do !fechar temporizado — checa em toda mensagem.
            // Zera a flag ANTES de chamar a API pra não repetir a reabertura se
            // várias mensagens chegarem quase juntas antes do save.
            if (gConfig.fechado_ate && Date.now() >= gConfig.fechado_ate) {
                gConfig.fechado_ate = null;
                salvarDB(db);
                try {
                    await sock.groupSettingUpdate(from, 'not_announcement');
                    await sock.sendMessage(from, { text: "🔓 *CHAT REABERTO:* O tempo de fechamento temporizado (!fechar) expirou automaticamente! 🌊" });
                } catch (e) { /* bot pode não ser mais admin do grupo — ignora */ }
            }
        }

        // Conta TODA mensagem (não só comandos) e marca a última interação —
        // isso alimenta o !atividade, o !online e o !inativos do adm.js.
        u.mensagens_contadas = (u.mensagens_contadas || 0) + 1;
        u.ultima_interacao = Date.now();
        registrarMensagemRecente(from, sender, msg.key); // alimenta o !limparmsg (adm.js)

        // ══════════════════════════════════════════════════════════
        // MODERAÇÃO PASSIVA (v2): mutado / modo lento / anti-flood
        // Roda ANTES do split comando x não-comando, de propósito —
        // um usuário mutado não pode "furar" o mute mandando comando
        // em vez de conversa normal.
        // v2 (Entrega 4): tudo isso agora é por grupo — um mute ou
        // modo lento num grupo não afeta mais o usuário nos outros.
        // ══════════════════════════════════════════════════════════
        if (isGroup && sender !== DONO_OFICIAL) {
            const modGrupo = obterModeracaoGrupo(u, from);

            const corpoEhComando = (corpoMensagem || '').trim().startsWith('!');
            if (modGrupo.mutado_ate) {
                if (Date.now() < modGrupo.mutado_ate) {
                    salvarDB(db);
                    if (corpoEhComando) {
                        const mins = Math.ceil((modGrupo.mutado_ate - Date.now()) / 60000);
                        return sock.sendMessage(from, { text: `🔇 @${sender.split('@')[0]}, você está *mutado* neste grupo por mais ${mins} min.`, mentions: [sender] }, { quoted: msg }).catch(() => {});
                    }
                    return sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                }
                modGrupo.mutado_ate = null;
            }

            if (gConfig.modolento) {
                if (modGrupo.ultima_mensagem_slow && (Date.now() - modGrupo.ultima_mensagem_slow) < gConfig.modolento * 1000) {
                    salvarDB(db);
                    if (corpoEhComando) {
                        return sock.sendMessage(from, { text: `🐢 Modo lento ativo: aguarde ${gConfig.modolento}s entre mensagens.`, }, { quoted: msg }).catch(() => {});
                    }
                    return sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                }
                modGrupo.ultima_mensagem_slow = Date.now();
            }

            if (gConfig.antiflood) {
                const agoraFlood = Date.now();
                const janelaMs = gConfig.antiflood.intervalo * 1000;
                modGrupo.historico_mensagens = (modGrupo.historico_mensagens || []).filter(t => (agoraFlood - t) < janelaMs);
                modGrupo.historico_mensagens.push(agoraFlood);

                if (modGrupo.historico_mensagens.length > gConfig.antiflood.max) {
                    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                    if (gConfig.antiflood.acao === 'mute') {
                        modGrupo.mutado_ate = Date.now() + 5 * 60000;
                        salvarDB(db);
                        return sock.sendMessage(from, { text: `🚨 *ANTI-FLOOD:* @${sender.split('@')[0]} mandou mensagens rápido demais e foi silenciado por 5 minutos!`, mentions: [sender] });
                    }
                    salvarDB(db);
                    return;
                }
            }
        }

        salvarDB(db);

        // Passivos leves (lazy): lembretes vencidos e avisos/retorno de AFK.
        try { if (typeof utilidadesModulo.checarLembretes === 'function') await utilidadesModulo.checarLembretes(sock, db, salvarDB); } catch (e) { console.error('[PASSIVO] lembretes:', e.message); }
        try { if (typeof utilidadesModulo.checarAfkMencao === 'function') await utilidadesModulo.checarAfkMencao(sock, msg, db, from, sender, salvarDB); } catch (e) { console.error('[PASSIVO] afk:', e.message); }

        const corpoTrim = corpoMensagem.trim();

        // Mensagens que NÃO são comando: checa antilink/antimídia/antipalavra,
        // aplica o bônus diário automático e o anúncio de título — e para por aqui.
        if (!corpoTrim.startsWith('!')) {
            if (isGroup && gConfig) {
                if ((gConfig.antilink || gConfig.antilink2) && REGEX_LINK.test(corpoMensagem)) {
                    try {
                        const groupMetadata = await sock.groupMetadata(from);
                        const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
                        const admsGrupo = groupMetadata.participants.filter(p => p.admin !== null).map(p => p.id);
                        const botIsAdmin = admsGrupo.includes(botId);
                        const senderIsAdmin = admsGrupo.includes(sender);

                        if (!senderIsAdmin && botIsAdmin) {
                            await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                            if (gConfig.antilink2) {
                                await sock.groupParticipantsUpdate(from, [sender], "remove").catch(() => {});
                                await sock.sendMessage(from, { text: `🚨 Link detectado! @${sender.split('@')[0]} foi banido (Anti-Link Modo Hard ativo).`, mentions: [sender] });
                            } else {
                                await sock.sendMessage(from, { text: `🛡️ Link apagado! @${sender.split('@')[0]}, links comuns não são permitidos aqui.`, mentions: [sender] });
                            }
                        }
                    } catch (e) {
                        console.error('[ANTILINK] Erro ao processar:', e.message);
                    }
                    return;
                }

                if (gConfig.antimidia || gConfig.antiimagem || gConfig.antivideo || gConfig.antiaudio || gConfig.antisticker || gConfig.antidocumento) {
                    const temImagem = !!msg.message.imageMessage;
                    const temVideo = !!msg.message.videoMessage;
                    const temAudio = !!msg.message.audioMessage;
                    const temSticker = !!msg.message.stickerMessage;
                    const temDoc = !!msg.message.documentMessage;
                    const bloqueado = (gConfig.antimidia && (temImagem||temVideo||temAudio||temSticker||temDoc))
                        || (gConfig.antiimagem && temImagem)
                        || (gConfig.antivideo && temVideo)
                        || (gConfig.antiaudio && temAudio)
                        || (gConfig.antisticker && temSticker)
                        || (gConfig.antidocumento && temDoc);
                    if (bloqueado) {
                        try {
                            const groupMetadata = await sock.groupMetadata(from);
                            const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
                            const admsGrupo = groupMetadata.participants.filter(p => p.admin !== null).map(p => p.id);
                            const botIsAdmin = admsGrupo.includes(botId);
                            const senderIsAdmin = admsGrupo.includes(sender);
                            if (!senderIsAdmin && botIsAdmin) {
                                await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                                await sock.sendMessage(from, { text: `🚫 Mídia bloqueada! @${sender.split('@')[0]}, este tipo de mensagem não é permitido neste grupo.`, mentions: [sender] });
                            }
                        } catch (e) {
                            console.error('[ANTIMIDIA] Erro ao processar:', e.message);
                        }
                        return;
                    }
                }

                if (gConfig.palavras_proibidas && gConfig.palavras_proibidas.length > 0) {
                    const textoBaixo = corpoMensagem.toLowerCase();
                    if (gConfig.palavras_proibidas.some(p => textoBaixo.includes(p))) {
                        try {
                            const groupMetadata = await sock.groupMetadata(from);
                            const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
                            const admsGrupo = groupMetadata.participants.filter(p => p.admin !== null).map(p => p.id);
                            const botIsAdmin = admsGrupo.includes(botId);
                            const senderIsAdmin = admsGrupo.includes(sender);
                            if (!senderIsAdmin && botIsAdmin) {
                                await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
                                await sock.sendMessage(from, { text: `🚫 Mensagem removida! @${sender.split('@')[0]}, essa palavra está na lista negra do grupo (!antipalavra).`, mentions: [sender] });
                            }
                        } catch (e) {
                            console.error('[ANTIPALAVRA] Erro ao processar:', e.message);
                        }
                        return;
                    }
                }
            }

            // Figurinha com som (!s+): se a pessoa pediu um !s+ há pouco (até 2 min) e
            // agora mandou um áudio/nota de voz, esse áudio é a segunda metade do
            // pedido — vira figurinha com som e a mensagem para por aqui. Fica DEPOIS
            // do antimídia de propósito: num grupo com a mídia bloqueada o áudio é
            // apagado e não chega aqui. Sem pedido pendente, não faz nada e o fluxo
            // segue normal (bônus diário etc.).
            if (msg.message.audioMessage && typeof midiaModulo.tratarAudioPendente === 'function'
                && !(db.config_bot.pausado && sender !== DONO_OFICIAL)) {
                try {
                    const tratouAudio = await midiaModulo.tratarAudioPendente(sock, msg);
                    if (tratouAudio) return;
                } catch (e) {
                    console.error('[STICKER-SOM] Erro ao tratar o áudio pendente:', e.message || e);
                }
            }

            // RPG: respostas do cadastro (nome, idade, sexo). Só "consome" a mensagem de
            // quem está no meio de um cadastro; para todo o resto devolve false na hora.
            if (isGroup && !(db.config_bot.pausado && sender !== DONO_OFICIAL)) {
                const tratouRpg = await rpgModulo.tratarRespostaCadastro(sock, msg, db, salvarDB, from, sender, corpoMensagem);
                if (tratouRpg) return;
                const tratouNpc = await rpgModulo.tratarRespostaNpc(sock, msg, db, salvarDB, from, sender, corpoMensagem);
                if (tratouNpc) return;
            }

            // v2: !30s — durante uma rodada ativa, qualquer mensagem de texto no
            // grupo pode ser um palpite da equipe que está adivinhando. Preciso
            // checar isso ANTES do resto do fluxo (bônus/anúncio), mas sem
            // atrapalhar mensagens normais — só intercepta de verdade quando o
            // palpite bate com a palavra secreta da rodada.
            if (isGroup) {
                const acertou30s = await jogosModulo.verificarPalpite30s(sock, msg, db, salvarDB, from, sender, corpoMensagem);
                if (acertou30s) return;
            }

            // INFILTRADO: relógio do jogo (sabotagens, prazos de votação,
            // janela obrigatória de acusação). Nunca intercepta a mensagem.
            if (isGroup) {
                try {
                    await infiltradoModulo.verificarInfiltrado(sock, msg, db, salvarDB, from);
                } catch (e) {
                    console.error('[INFILTRADO] Erro no hook passivo:', e.message || e);
                }
            }

            // Bônus diário automático — primeira mensagem do dia que NÃO é comando
            const economiaAtiva = db?.config_bot?.economia !== false && !(isGroup && gConfig && gConfig.economia === false);
            const hojeDataBonus = obterDataMaputo();
            if (economiaAtiva && u.ultimo_bonus_diario !== hojeDataBonus) {
                u.ultimo_bonus_diario = hojeDataBonus;
                u.golds = (u.golds || 0) + 20;
                salvarDB(db);
                await sock.sendMessage(from, { text: `🎁 *BÔNUS DIÁRIO:* +20 🪙 só por aparecer hoje! Saldo em mãos: *${u.golds}* 🪙` }, { quoted: msg }).catch(() => {});
            }

            // Anúncio automático de título (v2: slot comprado + slot especial do dono)
            if (u.titulo_especial || u.titulo_comprado) {
                if (!u.ultimo_anuncio || Date.now() - u.ultimo_anuncio > 10800000) {
                    let txtAnuncio = "";
                    if (u.titulo_especial) {
                        txtAnuncio = `🌊 *PRESENÇA ILUSTRE:* O portador do título especial 🌟 *${u.titulo_especial}* acabou de interagir no chat!🪙`;
                    } else {
                        txtAnuncio = interacaoTextos.obterAnuncioTitulo(u.titulo_comprado, null);
                    }
                    await sock.sendMessage(from, { text: txtAnuncio }, { quoted: msg }).catch(() => {});
                    u.ultimo_anuncio = Date.now();
                    salvarDB(db);
                }
            }
            return;
        }

        const semPrefixo = corpoTrim.slice(1).trimStart(); // aceita "! play" / "!  play"
        const argumentos = semPrefixo.length ? semPrefixo.split(/ +/) : [];
        const comandoUnico = (argumentos.shift() || '').toLowerCase();

        const possuiPermissaoComando = u.permissoes_por_grupo?.[from]?.includes(comandoUnico);

        // Bot pausado manualmente pelo dono (!desligar / !ligar) — ignora tudo, silenciosamente
        if (db.config_bot.pausado && sender !== DONO_OFICIAL) {
            return;
        }

        // Ban global (dono) — para comandos, avisa; para mensagens normais, ignora.
        if (db.usuarios[sender]?.ban_global && sender !== DONO_OFICIAL) {
            if ((corpoMensagem || '').trim().startsWith('!')) {
                return sock.sendMessage(from, { text: '🚫 Você está bloqueado(a) de usar o bot. Se acha que foi engano, fale com o dono.' }, { quoted: msg }).catch(() => {});
            }
            return;
        }

        if (db.config_bot.manutencao && sender !== DONO_OFICIAL) {
            return sock.sendMessage(from, { text: "⚠️ *MANUTENÇÃO:* Meus sistemas estão sendo calibrados pelo chefe *Olden*. Volto em breve! 🌊" }, { quoted: msg });
        }

        if (db.config_bot.comandos_desativados && db.config_bot.comandos_desativados.includes(comandoUnico)) {
            return sock.sendMessage(from, { text: `🚫 Desculpe, o comando *!${comandoUnico}* foi desativado globalmente pela administração.` }, { quoted: msg });
        }

        // Bloqueio de comando por GRUPO (v2 — diferente do !desativarcmd global do dono)
        if (isGroup && gConfig && gConfig.comandos_bloqueados.includes(comandoUnico) && sender !== DONO_OFICIAL) {
            return sock.sendMessage(from, { text: `🚫 O comando *!${comandoUnico}* está bloqueado neste grupo pelos administradores (!bloquearcmd).` }, { quoted: msg });
        }

        // !menu / !help
        if (comandoUnico === 'menu' || comandoUnico === 'help') {
            // v2: ordem de prioridade da foto do !menu —
            // 1) foto_menu_base64 (setfoto por resposta a imagem, override explícito)
            // 2) url_foto_menu (setfoto com link, override explícito)
            // 3) arquivo local em assets/ (o padrão "de fábrica" do seu repositório)
            // 4) URL de segurança, caso nada acima exista/funcione
            let fonteFoto;
            if (db.config_bot.foto_menu_base64) {
                fonteFoto = Buffer.from(db.config_bot.foto_menu_base64, 'base64');
            } else if (db.config_bot.url_foto_menu) {
                fonteFoto = { url: db.config_bot.url_foto_menu };
            } else {
                fonteFoto = null;
                for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
                    const caminhoAsset = path.join(__dirname, 'assets', `foto-menu.${ext}`);
                    if (fs.existsSync(caminhoAsset)) {
                        try {
                            fonteFoto = fs.readFileSync(caminhoAsset);
                            break;
                        } catch (e) { /* tenta a próxima extensão */ }
                    }
                }
                if (!fonteFoto) fonteFoto = { url: "https://i.imgur.com/Kdf946S.png" };
            }
            const textoMenuGeral = Estilo.menu({
                emoji: '🌊',
                titulo: 'Leicybot',
                subtitulo: 'olá! escolha uma central',
                secoes: [{
                    emoji: '📚',
                    nome: 'CENTRAIS',
                    itens: [
                        '🪙 *!menugold* — Economia, cassino e apostas',
                        '🛡️ *!menuadm* — Moderação e defesa do grupo',
                        '🎮 *!menujogos* — Jogos, brincadeiras e casamento',
                        '🐉 *!menurpg* — Universos, personagens e duelos',
                        '🎵 *!menumidia* — Figurinhas, buscas e downloads',
                        '🧰 *!menuutil* — Utilidades, contas e ferramentas',
                        '📊 *!menuoutros* — Perfil e personalização',
                        '👑 *!menudono* — Painel do criador'
                    ]
                }],
                rodapeTexto: '*!ajuda [comando]* para ver o guia completo'
            });

            try {
                return await sock.sendMessage(from, { image: fonteFoto, caption: textoMenuGeral }, { quoted: msg });
            } catch (e) {
                return await sock.sendMessage(from, { text: textoMenuGeral }, { quoted: msg });
            }
        }

        if (comandoUnico === 'meujid') {
            const diagTxt = `🔎 *DIAGNÓSTICO DE IDENTIDADE*\n\n➔ *participant (bruto):* ${msg.key.participant || '(vazio)'}\n➔ *participantAlt:* ${msg.key.participantAlt || '(não existe nessa versão do Baileys)'}\n➔ *participantPn:* ${msg.key.participantPn || '(não existe nessa versão do Baileys)'}\n➔ *remoteJid:* ${msg.key.remoteJid}\n➔ *Identidade resolvida (usada internamente):* ${sender}\n\n📋 Copie isso e mande de volta se algum comando de dono/adm não estiver te reconhecendo.`;
            return sock.sendMessage(from, { text: diagTxt }, { quoted: msg });
        }

        if (comandoUnico === 'ajuda') {
            const buscaGuia = argumentos[0];
            if (!buscaGuia) {
                return sock.sendMessage(from, { text: "💡 *Dica:* Use o comando detalhando o que quer aprender!\n👉 Exemplo: `!ajuda perfil`." }, { quoted: msg });
            }
            const explicacaoPronta = ajudaTextos.obterExplicacao(buscaGuia);
            return sock.sendMessage(from, { text: explicacaoPronta }, { quoted: msg });
        }

        // ECONOMIA (v2: + roleta, slots, apostar, dados, pescar, raspadinha, roubar, revidar, emprestar, investir, resgatar)
        const cmdsEconomia = ['menugold', 'gold', 'saldo', 'carteira', 'trabalhar', 'minerar', 'assaltar', 'banco', 'pagar', 'rankgold', 'loja', 'comprar', 'vendertitulo', 'apresentacao', 'roleta', 'slots', 'apostar', 'dados', 'pescar', 'raspadinha', 'roubar', 'revidar', 'emprestar', 'investir', 'resgatar', 'mendigar', 'extrato', 'poupar', 'tirarpoupanca', 'parouimpar', 'maioroumenor', 'crash', 'cavalo', 'loteria', 'doar', 'cassino'];
        if (cmdsEconomia.includes(comandoUnico)) {
            if (db?.config_bot?.economia === false && sender !== DONO_OFICIAL) {
                return sock.sendMessage(from, { text: '🪙 A economia/golds está *desativada globalmente* pelo dono no momento.' }, { quoted: msg });
            }
            if (isGroup && gConfig && gConfig.economia === false && sender !== DONO_OFICIAL) {
                return sock.sendMessage(from, { text: '🪙 A economia/golds está *desativada* neste grupo. Um admin pode ligar com *!economia on*.' }, { quoted: msg });
            }
            const executarEconomia = economiaModulo.economiaModulo || economiaModulo.default || economiaModulo;
            return await executarEconomia(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        // ADM (v2: + fechar, mutar, antimidia, antipalavra, antiflood, modolento, inativos, bloquearcmd, config, limparmsg)
        const cmdsAdm = ['menuadm', 'ban', 'kick', 'promover', 'rebaixar', 'antilink', 'antilink2', 'fakes', 'grupo', 'limpar', 'marcar', 'adms', 'setregras', 'regras', 'setwelcome1', 'setwelcome2', 'setwelcome3', 'bv1', 'bv2', 'bv3', 'atividade', 'online', 'boasvindas', 'adv', 'fechar', 'mutar', 'antimidia', 'antipalavra', 'antiflood', 'modolento', 'inativos', 'bloquearcmd', 'config', 'limparmsg', 'antiimagem','antivideo','antiaudio','antisticker','antidocumento','antitag','advertencias','limparadv','perdoar','linkgp','revogarlink','setnomegp','setdescgp','fotogp','infogrupo','donodogrupo','totag','kickme','economia','modogold'];
        if (cmdsAdm.includes(comandoUnico)) {
            const executarAdm = admModulo.admModulo || admModulo.default || admModulo;
            return await executarAdm(sock, msg, comandoUnico, argumentos, db, salvarDB, possuiPermissaoComando);
        }

        // DIVERSÃO ('divorciar' movido para cá — antes estava em OUTROS e nunca era executado de verdade;
        // v2: + topbeijos, topabracos, casaldomes)
        const cmdsDiversao = ['menujogos', 'duelo', 'casar', 'aceitar', 'divorciar', 'beijar', 'bater', 'abracar', 'gado', 'gostoso', 'curiosidade', 'topbeijos', 'topabracos', 'casaldomes'];
        if (cmdsDiversao.includes(comandoUnico)) {
            if (comandoUnico === 'duelo') {
                if (db?.config_bot?.economia === false && sender !== DONO_OFICIAL) {
                    return sock.sendMessage(from, { text: '🪙 A economia/golds está *desativada globalmente* pelo dono no momento.' }, { quoted: msg });
                }
                if (isGroup && gConfig && gConfig.economia === false && sender !== DONO_OFICIAL) {
                    return sock.sendMessage(from, { text: '🪙 A economia/golds está *desativada* neste grupo. Um admin pode ligar com *!economia on*.' }, { quoted: msg });
                }
            }
            const executarDiversao = diversaoModulo.diversaoModulo || diversaoModulo.default || diversaoModulo;
            return await executarDiversao(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        // INFILTRADO (jogo social de dedução, estilo Among Us): lobby, cargos
        // secretos, sabotagens, mortes, assembleias e votação. O módulo tem
        // seu próprio relógio persistido; aqui só roteamos os comandos.
        const cmdsInfiltrado = ['infiltrado', 'inf', 'entrarinfiltrado', 'sairinfiltrado', 'iniciarinfiltrado', 'sabotar', 'matarinfiltrado', 'armarinfiltrado', 'acusar', 'reuniao', 'votar', 'encerrarinfiltrado', 'infiltradostatus'];
        if (cmdsInfiltrado.includes(comandoUnico)) {
            return await infiltradoModulo(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }
        // Atalho: !cancelar embarcação (fecha o lobby do infiltrado)
        if (comandoUnico === 'cancelar' && ['embarcacao', 'embarcação', 'embarque', 'lobby'].includes(String(argumentos[0] || '').toLowerCase())) {
            return await infiltradoModulo(sock, msg, 'infiltrado', ['cancelar', ...argumentos], db, salvarDB);
        }
        // Atalho: !add infiltrado @usuario (adiciona jogador ao lobby sem confirmação)
        if (comandoUnico === 'add' && ['infiltrado', 'infiltra'].includes(String(argumentos[0] || '').toLowerCase())) {
            return await infiltradoModulo(sock, msg, 'infiltrado', ['add', ...argumentos.slice(1)], db, salvarDB);
        }

        // JOGOS EM GRUPO (v2: forca, jogo da velha, 30 segundos, roleta russa social, enquete,
        // + ppt, verdadeoudesafio, emojicharada, quiz, sorteio, palavraencadeada, simon,
        // adivinhanumero, anagrama, digitacao, batalha naval — Entrega 12)
        const cmdsJogos = ['forca', 'chutar', 'desistirforca', 'jogodavelha', 'aceitarvelha', 'jogar', 'desistirvelha', '30s', 'vermelha', 'azul', 'iniciar30s', 'pular', 'placar30s', 'encerrar30s', 'enquete', 'roletarussa', 'ppt', 'verdadeoudesafio', 'emojicharada', 'quiz', 'sorteio', 'participar', 'sortear', 'palavraencadeada', 'simon', 'adivinhanumero', 'anagrama', 'digitacao', 'batalhanaval', 'aceitarbatalha', 'atirar', 'desistirbatalha', 'cancelarjogo'];
        if (cmdsJogos.includes(comandoUnico)) {
            const executarJogos = jogosModulo.jogosModulo || jogosModulo.default || jogosModulo;
            return await executarJogos(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        // MÍDIA
        const cmdsMidia = ['menumidia', 'sticker', 's', 'sticker-', 's-', 'sticker/', 's/', 'sticker+', 's+', 'attp', 'copiarsticker', 'anime', 'clima', 'google', 'wikipedia', 'letra', 'qrcode', 'encurtar', 'definicao', 'frase', 'pinterest', 'wallpaper', 'play', 'video', 'tomp3', 'toaudio', 'brat', 'meme', 'emojimix', 'traduzir', 'tiktok', 'instagram', 'ocr', 'toimg','cachorro','gato','raposa','pato'];
        if (cmdsMidia.includes(comandoUnico)) {
            const executarMidia = midiaModulo.midiaModulo || midiaModulo.default || midiaModulo;
            return await executarMidia(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        // OUTROS ('marcarcasamento' e 'divorciar' removidos daqui — ver DIVERSÃO acima)
        const cmdsOutros = ['menuoutros', 'perfil', 'setbio', 'setidade', 'setapelido', 'setsigno', 'setaniversario', 'aniversarios', 'meuid'];
        if (cmdsOutros.includes(comandoUnico)) {
            const executarOutros = outrosModulo.outrosModulo || outrosModulo.default || outrosModulo;
            return await executarOutros(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        // UTILIDADES (expansão)
        const cmdsUtilidades = ['menuutil','calc','imc','porcentagem','regra3','converter','temperatura','cep','ddd','ip','binario','decimal','hexadecimal','romano','base64','base64dec','hash','senha','uuid','aleatorio','escolher','caraoucoroa','dado','contagem','maiusculo','minusculo','inverter','contartexto','embaralhar','semacento','repetir','hora','data','timestamp','lembrete','lembretes','cancelarlembrete','afk','voltar','moeda','versao','totalcomandos','sobre','criador','infobot','github','npm','filme','serie','noticia','yt','img'];
        if (cmdsUtilidades.includes(comandoUnico)) {
            const executarUtil = utilidadesModulo.utilidadesModulo || utilidadesModulo.default || utilidadesModulo;
            return await executarUtil(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        // SOCIAL (diversão extra)
        const cmdsSocial = ['piada','fato','conselho','cantada','elogio','ship','chance','bola8','eununca','verdade','desafio','quem','top5','par','tapa','cafune','cutucar','dancar','morder','lamber','socar','sortehoje','signo','personalidade','nivel'];
        if (cmdsSocial.includes(comandoUnico)) {
            const executarSocial = socialModulo.socialModulo || socialModulo.default || socialModulo;
            return await executarSocial(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        // RPG (modo RPG com universos): !universo, !rpg e !menurpg — lógica toda em modulos/rpg/
        const cmdsRpg = ['rpg', 'universo', 'menurpg', 'escola', 'acao'];
        if (cmdsRpg.includes(comandoUnico)) {
            const executarRpg = rpgModulo.rpgModulo || rpgModulo.default || rpgModulo;
            return await executarRpg(sock, msg, comandoUnico, argumentos, db, salvarDB, possuiPermissaoComando);
        }

        // DONO ('ligar' adicionado como par do '!desligar'; v2: + ping, backup, listagrupos, estatisticas)
        const cmdsDono = ['menudono', 'manutencao', 'burlar', 'desativarcmd', 'ativarcmd', 'addgold', 'remgold', 'addcelestial', 'setfoto', 'nomebot', 'limpardb', 'transmitir', 'reiniciar', 'desligar', 'ligar', 'criartitulo', 'dartitulo', 'removoertitulo', 'concederpermissao', 'removerpermissao', 'ping', 'backup', 'zipbot', 'listagrupos', 'estatisticas', 'migrarv2', 'mesclarusuario', 'zerar', 'apagar', 'banuser', 'unbanuser', 'banlist', 'say', 'logs', 'statusbot', 'economiaglobal', 'modogoldglobal', 'revelar'];
        if (cmdsDono.includes(comandoUnico)) {
            if (sender !== DONO_OFICIAL) {
                return sock.sendMessage(from, { text: "❌ *ACESSO NEGADO:* Restrito ao meu criador oficial *Olden*! 👑" }, { quoted: msg });
            }
            const executarDono = donoModulo.donoModulo || donoModulo.default || donoModulo;
            return await executarDono(sock, msg, comandoUnico, argumentos, db, salvarDB);
        }

        const respostaErrado = interacaoTextos.comandoInexistente();
        await sock.sendMessage(from, { text: respostaErrado }, { quoted: msg });

    } catch (error) {
        console.error("Erro interno detectado no comandos.js: ", error);
    }
};

module.exports = lidarComComando;
module.exports.lidarComComando = lidarComComando;
