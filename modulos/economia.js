// modulos/economia.js
const criarUsuarioPadrao = require('./usuarioPadrao');
const { resolverIdentidade, obterAlvo } = require('./jidUtils');
const { enviarComMidiaOpcional } = require('./midiaOpcional');
const Estilo = require('../estilo');

// Números vermelhos da roleta europeia padrão (0 é verde/casa, o resto é preto)
const NUMEROS_VERMELHOS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

// v2: calcula a data (dia) no fuso de Moçambique, não no fuso do servidor —
// evita que os resets diários (trabalhar/minerar/pescar/raspadinha) virem
// no horário errado quando o servidor roda em UTC (ex: Railway/Render).
function obterDataMaputo() {
    return new Intl.DateTimeFormat('pt-PT', { timeZone: 'Africa/Maputo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// v2: cooldowns de !assaltar e !roubar — mesmo padrão de janela por timestamp
// que o !revidar já usa pra sua própria janela de 24h.
const COOLDOWN_ASSALTO_MS = 12 * 60 * 60 * 1000; // 12h
const COOLDOWN_ROUBO_MS = 12 * 60 * 60 * 1000;   // 12h

// v2 (Entrega 13): tabela de treinos/habilidades pro !duelo (diversao.js) —
// preço e tempo de treino, mais o bônus % e duração da habilidade que ele
// vira quando pronto. Fica aqui porque a loja (!loja/!comprar) inicia o
// treino; exportada pra quem mais precisar ler a mesma tabela (o !duelo).
const TREINOS = {
    marujo:   { nome: "🌊 Treino do Marujo",  preco: 1500, duracao_treino_ms: 4 * 60 * 60 * 1000,  bonus_pct: 8,  duracao_habilidade_ms: 12 * 60 * 60 * 1000 },
    corsario: { nome: "⚓ Treino do Corsário", preco: 3500, duracao_treino_ms: 10 * 60 * 60 * 1000, bonus_pct: 15, duracao_habilidade_ms: 24 * 60 * 60 * 1000 },
    kraken:   { nome: "🐙 Treino do Kraken",   preco: 7000, duracao_treino_ms: 20 * 60 * 60 * 1000, bonus_pct: 25, duracao_habilidade_ms: 48 * 60 * 60 * 1000 }
};

// v2 (Entrega 13): checagem lazy (Date.now()), mesmo padrão do investimento —
// sem cron/setInterval. Chamada sempre que um comando de economia toca num
// usuário (e também de dentro do !duelo, em diversao.js): treino que já
// venceu o prazo vira habilidade ativa sozinho; habilidade que já expirou é
// removida. Retorna true se algo mudou, pra quem chamar decidir se salva.
function processarTreinosHabilidades(u) {
    if (!u.treinos_em_andamento) u.treinos_em_andamento = [];
    if (!u.habilidades_ativas) u.habilidades_ativas = [];
    let mudou = false;

    const prontos = u.treinos_em_andamento.filter(t => Date.now() >= t.pronto_em);
    if (prontos.length > 0) {
        u.treinos_em_andamento = u.treinos_em_andamento.filter(t => Date.now() < t.pronto_em);
        prontos.forEach(t => {
            const infoTreino = TREINOS[t.tipo];
            if (!infoTreino) return;
            u.habilidades_ativas.push({
                tipo: t.tipo,
                bonus_pct: infoTreino.bonus_pct,
                expira_em: Date.now() + infoTreino.duracao_habilidade_ms
            });
        });
        mudou = true;
    }

    const qtdAntes = u.habilidades_ativas.length;
    u.habilidades_ativas = u.habilidades_ativas.filter(h => Date.now() < h.expira_em);
    if (u.habilidades_ativas.length !== qtdAntes) mudou = true;

    return mudou;
}

const economiaModulo = async (sock, msg, comando, args, db, salvarDB) => {
    try {
        const from = msg.key.remoteJid;
        // v2: usa o mesmo resolvedor de identidade do resto do bot (jidUtils).
        // Antes esse arquivo tinha sua própria lógica de sender duplicada e
        // SEM o tratamento de @lid — o que podia fragmentar o saldo de um
        // mesmo usuário em 2 registros diferentes dependendo de qual módulo
        // processasse a mensagem primeiro. Corrigido aqui.
        const sender = resolverIdentidade(msg.key);

        if (!db.usuarios) db.usuarios = {};
        if (!db.usuarios[sender]) {
            db.usuarios[sender] = criarUsuarioPadrao();
        }

        let u = db.usuarios[sender];

        // Garantia de propriedades de controle diário
        if (u.trabalhos_hoje === undefined) u.trabalhos_hoje = 0;
        if (u.mineracoes_hoje === undefined) u.mineracoes_hoje = 0;
        if (u.pescas_hoje === undefined) u.pescas_hoje = 0;
        if (u.raspadinhas_hoje === undefined) u.raspadinhas_hoje = 0;

        // v2 (Entrega 13): treino pronto → habilidade ativa; habilidade vencida → removida.
        if (processarTreinosHabilidades(u)) salvarDB(db);

        // Estrutura fixa de títulos com preços e raridades
        const catálogoTítulos = {
            'luasuperior1': { nome: "🔴 Lua Superior 1", preco: 3000, raridade: "Lendario" },
            'pecadoganancia': { nome: "🔴 Pecado da Ganância", preco: 3000, raridade: "Lendario" },
            'reipiratas': { nome: "🔴 Rei dos Piratas", preco: 3000, raridade: "Lendario" },
            'vingadorhogwarts': { nome: "🔴 Vingador de Hogwarts", preco: 3000, raridade: "Lendario" },
            'donodabanca': { nome: "🔴 Dono da Banca", preco: 3000, raridade: "Lendario" },
            'luasuperior2': { nome: "🟡 Lua Superior 2", preco: 1500, raridade: "Ouro" },
            'luasuperior3': { nome: "🟡 Lua Superior 3", preco: 1500, raridade: "Ouro" },
            'supersaiyajin': { nome: "🟡 Super Saiyajin", preco: 1500, raridade: "Ouro" },
            'chefedehawkins': { nome: "🟡 Chefe de Hawkins", preco: 1500, raridade: "Ouro" },
            'hereditariajoseon': { nome: "🟡 Realeza de Joseon", preco: 1500, raridade: "Ouro" },
            'luainferior1': { nome: "⚪ Lua Inferior 1", preco: 500, raridade: "Prata" },
            'luainferior2': { nome: "⚪ Lua Inferior 2", preco: 500, raridade: "Prata" },
            'luainferior3': { nome: "⚪ Lua Inferior 3", preco: 500, raridade: "Prata" },
            'luainferior5': { nome: "⚪ Lua Inferior 5", preco: 500, raridade: "Prata" },
            'hashiraagua': { nome: "⚪ Hashira da Água", preco: 500, raridade: "Prata" },
            'satorugojo': { nome: "⚪ Satoru Gojo", preco: 500, raridade: "Prata" },
            'heartthrobseul': { nome: "⚪ Heartthrob de Seul", preco: 500, raridade: "Prata" },
            'garidekonoha': { nome: "⚪ Gari de Konoha", preco: 500, raridade: "Prata" },
            'membroround6': { nome: "⚪ Membro da Round 6", preco: 500, raridade: "Prata" },
            'ceodeseul': { nome: "⚪ CEO de Seul", preco: 500, raridade: "Prata" },
            'cacadordemogorgon': { nome: "⚪ Caçador de Demogorgon", preco: 500, raridade: "Prata" },
            'estudanteshisui': { nome: "⚪ Estudante da Shisui", preco: 500, raridade: "Prata" }
        };

        const obterRaridadePorNome = (nomeItem) => {
            const encontrado = Object.values(catálogoTítulos).find(t => t.nome === nomeItem);
            return encontrado ? encontrado.raridade : null;
        };

        // v2: só existe 1 slot comprado agora (titulo_comprado), não mais titulo_1/titulo_2
        // v2: a expiração do título (antes checada só pro próprio sender lá em cima)
        // agora é checada aqui, pra TODOS os usuários, já que essa função já
        // itera todo mundo — assim vagas presas de quem sumiu do grupo se
        // auto-curam sozinhas, sem precisar de um sweep/cron separado.
        const contarDonosRaridade = (raridade) => {
            let contagem = 0;
            let houveExpiracao = false;
            Object.values(db.usuarios).forEach(user => {
                if (user.data_expiracao && Date.now() >= user.data_expiracao) {
                    user.titulo_comprado = null;
                    user.data_expiracao = null;
                    houveExpiracao = true;
                }
                if (user.titulo_comprado && obterRaridadePorNome(user.titulo_comprado) === raridade) contagem++;
            });
            if (houveExpiracao) salvarDB(db);
            return contagem;
        };

        const hojeData = obterDataMaputo();
        if (u.ultimo_mensagem_data !== hojeData) {
            u.trabalhos_hoje = 0;
            u.mineracoes_hoje = 0;
            u.pescas_hoje = 0;
            u.raspadinhas_hoje = 0;
            u.ultimo_mensagem_data = hojeData;
            salvarDB(db);
        }

        // Sorte Grande (item da loja v2): em caso de derrota em roleta/slots/dados,
        // se tiver ficha sobrando, dá 50% de chance de reverter pra vitória —
        // consumindo 1 ficha no processo (só se ela chegar a ser usada).
        const tentarSorteGrande = (jaGanhou) => {
            if (jaGanhou) return { vitoria: true, usouFicha: false };
            if ((u.sorte_grande_jogadas || 0) > 0) {
                u.sorte_grande_jogadas -= 1;
                return { vitoria: Math.random() < 0.5, usouFicha: true };
            }
            return { vitoria: false, usouFicha: false };
        };

        switch (comando) {
            case 'menugold': {
                const menuGoldTxt = Estilo.menu({
                    emoji: '🪙',
                    titulo: 'Economia',
                    subtitulo: 'sob a gerência do comandante Olden',
                    secoes: [
                        { emoji: '💼', nome: 'RENDA SEGURA', itens: [
                            '*!gold* — saldo, banco, títulos, dívidas e energias',
                            '*!trabalhar* · *!minerar* · *!pescar* — ganhos seguros (5x/dia cada)',
                            '*!raspadinha* — prêmio na hora (5x/dia)',
                            '*!apresentacao [on/off]* — anúncio automático do título'
                        ]},
                        { emoji: '🎰', nome: 'CASSINO', itens: [
                            '*!roleta [aposta] [cor/nº]* — vermelho/preto ou número (0-36)',
                            '*!slots [aposta]* — caça-níqueis',
                            '*!apostar [aposta]* — dobro ou nada contra a casa',
                            '*!dados [aposta]* — role contra o bot'
                        ]},
                        { emoji: '🕵️', nome: 'CRIME & DEFESA', itens: [
                            '*!assaltar [@user]* — saqueia os Golds em mãos de um alvo',
                            '*!roubar [@user]* — mira o banco do alvo (mais arriscado)',
                            '*!revidar* — ataca de volta quem te roubou nas últimas 24h'
                        ]},
                        { emoji: '🏦', nome: 'BANCO & NEGOCIOS', itens: [
                            '*!banco depositar/sacar [valor]* — guarda ou retira do cofre',
                            '*!pagar [@user] [valor]* — transfere dinheiro',
                            '*!emprestar [@user] [valor]* — empresta e registra a dívida',
                            '*!investir [valor]* — trava um valor por 6h com bônus',
                            '*!resgatar* — resgata um investimento pronto'
                        ]},
                        { emoji: '🏪', nome: 'LOJA & TITULOS', itens: [
                            '*!loja* / *!comprar [item]* — itens e títulos',
                            '*!vendertitulo* — libera sua vaga de título comprado',
                            '*!rankgold* — placar dos 10 bilionários do grupo'
                        ]},
                        { emoji: '🎲', nome: 'EXTRAS', itens: [
                            '*!cassino* — lista os jogos de aposta',
                            '*!crash* / *!cavalo* / *!loteria* — novas apostas',
                            '*!parouimpar* / *!maioroumenor* — jogos rápidos',
                            '*!mendigar* — uns trocados (30 min)',
                            '*!extrato* — resumo financeiro',
                            '*!poupar* / *!tirarpoupanca* — cofrinho seguro',
                            '*!doar [@user] [valor]* — doa golds'
                        ]}
                    ],
                    rodapeTexto: 'responda a mensagem de alguém no *!gold* para ver a carteira dele'
                });
                await sock.sendMessage(from, { text: menuGoldTxt }, { quoted: msg });
                break;
            }

            case 'gold':
            case 'saldo':
            case 'carteira': {
                // v2: responder à mensagem de alguém mostra o !gold dessa pessoa
                const alvoMarcado = obterAlvo(msg);
                let alvoUser = sender;
                if (alvoMarcado && alvoMarcado !== sender) {
                    if (!db.usuarios[alvoMarcado]) db.usuarios[alvoMarcado] = criarUsuarioPadrao();
                    alvoUser = alvoMarcado;
                }
                const uAlvo = db.usuarios[alvoUser];
                if (uAlvo.trabalhos_hoje === undefined) uAlvo.trabalhos_hoje = 0;
                if (uAlvo.mineracoes_hoje === undefined) uAlvo.mineracoes_hoje = 0;
                if (uAlvo.pescas_hoje === undefined) uAlvo.pescas_hoje = 0;
                if (uAlvo.raspadinhas_hoje === undefined) uAlvo.raspadinhas_hoje = 0;
                if (alvoUser !== sender && processarTreinosHabilidades(uAlvo)) salvarDB(db);

                // Blocos do cartão (só aparecem quando há algo pra mostrar)
                const linhasTreino = [];
                if ((uAlvo.treinos_em_andamento || []).length > 0) {
                    linhasTreino.push('⏳ *Treinos em andamento:*');
                    uAlvo.treinos_em_andamento.forEach(t => {
                        const infoT = TREINOS[t.tipo];
                        const restanteMin = Math.max(0, Math.ceil((t.pronto_em - Date.now()) / 60000));
                        linhasTreino.push(`• ${infoT ? infoT.nome : t.tipo} — pronto em ${restanteMin}min`);
                    });
                }
                if ((uAlvo.habilidades_ativas || []).length > 0) {
                    linhasTreino.push('⚔️ *Habilidades ativas (bônus no !duelo):*');
                    uAlvo.habilidades_ativas.forEach(h => {
                        const infoT = TREINOS[h.tipo];
                        const restanteMin = Math.max(0, Math.ceil((h.expira_em - Date.now()) / 60000));
                        linhasTreino.push(`• ${infoT ? infoT.nome : h.tipo} — +${h.bonus_pct}%, expira em ${restanteMin}min`);
                    });
                }

                const linhasTitulo = [];
                if (uAlvo.titulo_comprado) {
                    const raridadeAtual = obterRaridadePorNome(uAlvo.titulo_comprado);
                    const emojiRaridade = { "Lendario": "🔴", "Ouro": "🏅", "Prata": "⚪" }[raridadeAtual] || "🎭";
                    const nomeRaridade = { "Lendario": "Lendário", "Ouro": "de Ouro", "Prata": "de Prata" }[raridadeAtual] || "";
                    linhasTitulo.push(`${emojiRaridade} *Título${nomeRaridade ? ' ' + nomeRaridade : ''}:* ${uAlvo.titulo_comprado}`);
                }
                if (uAlvo.titulo_especial) {
                    linhasTitulo.push(`👑 *Título especial* 🪽 — ${uAlvo.titulo_especial}`);
                }
                if (!linhasTitulo.length) linhasTitulo.push('🎭 Nenhum título equipado.');

                const roubosRecentes = (uAlvo.historico_roubos || []).filter(r => Date.now() - r.timestamp < 86400000);
                const linhasRoubos = [];
                if (roubosRecentes.length > 0) {
                    linhasRoubos.push('🚨 *Roubado nas últimas 24h por:*');
                    roubosRecentes.forEach(r => {
                        const horasAtras = Math.floor((Date.now() - r.timestamp) / 3600000);
                        linhasRoubos.push(`• @${r.atacante.split('@')[0]} (${r.tipo === 'banco' ? 'banco' : 'carteira'}, ${r.sucesso ? 'sucesso' : 'falhou'}, há ${horasAtras}h)`);
                    });
                }

                const linhasEmprestimos = [];
                if ((uAlvo.emprestimos_feitos || []).length > 0) {
                    linhasEmprestimos.push(`💰 *Devem pra ${alvoUser === sender ? 'você' : 'ela(e)'}:*`);
                    uAlvo.emprestimos_feitos.forEach(e => { linhasEmprestimos.push(`• @${e.devedor.split('@')[0]} — ${e.valor} 🪙`); });
                }
                if ((uAlvo.emprestimos_recebidos || []).length > 0) {
                    linhasEmprestimos.push(`📤 *${alvoUser === sender ? 'Você deve' : 'Ela(e) deve'}:*`);
                    uAlvo.emprestimos_recebidos.forEach(e => { linhasEmprestimos.push(`• @${e.credor.split('@')[0]} — ${e.valor} 🪙`); });
                }

                const mentionsGold = [alvoUser,
                    ...roubosRecentes.map(r => r.atacante),
                    ...(uAlvo.emprestimos_feitos || []).map(e => e.devedor),
                    ...(uAlvo.emprestimos_recebidos || []).map(e => e.credor)];

                const secoesGold = [
                    { emoji: '💳', nome: 'CARTEIRA', itens: [
                        `👤 *Usuário:* @${alvoUser.split('@')[0]}`,
                        `🪙 *Saldo:* ${uAlvo.golds} Golds`,
                        `🏦 *No banco:* ${uAlvo.banco} Golds`,
                        `🛡️ *Escudo:* ${uAlvo.escudo ? 'ATIVO' : 'INATIVO'}`,
                        `🩹 *Seguro parcial:* ${uAlvo.seguro_parcial ? 'ATIVO' : 'INATIVO'}`,
                        `🔒 *Cofre blindado:* ${uAlvo.cofre_blindado ? 'ATIVO' : 'INATIVO'}`,
                        `📢 *Apresentação:* ${uAlvo.apresentacao ? 'LIGADA' : 'DESLIGADA'}`
                    ]},
                    { emoji: '⚡', nome: 'ENERGIA DE HOJE', itens: [
                        `🔨 *Trabalhos:* ${uAlvo.trabalhos_hoje}/5`,
                        `⛏️ *Minerações:* ${uAlvo.mineracoes_hoje}/5`,
                        `🎣 *Pescas:* ${uAlvo.pescas_hoje}/5`,
                        `🎫 *Raspadinhas:* ${uAlvo.raspadinhas_hoje}/5`
                    ]},
                    { emoji: '🎭', nome: 'TITULOS', itens: linhasTitulo }
                ];
                if (linhasTreino.length) secoesGold.push({ emoji: '⚔️', nome: 'TREINOS', itens: linhasTreino });
                if (linhasRoubos.length) secoesGold.push({ emoji: '🚨', nome: 'ROUBOS', itens: linhasRoubos });
                if (linhasEmprestimos.length) secoesGold.push({ emoji: '💰', nome: 'EMPRESTIMOS', itens: linhasEmprestimos });

                const goldTxt = Estilo.menu({
                    emoji: '🪙',
                    titulo: 'Carteira',
                    subtitulo: 'saldo, banco, títulos e energias',
                    secoes: secoesGold
                });
                await sock.sendMessage(from, { text: goldTxt, mentions: [...new Set(mentionsGold)] }, { quoted: msg });
                break;
            }

            case 'trabalhar': {
                if (u.trabalhos_hoje >= 5) return sock.sendMessage(from, { text: "🌊 Energia esgotada! Você já atingiu seu limite diário de 5 trabalhos. Volte amanhã! 💧" }, { quoted: msg });
                const ganhoTrab = Math.floor(Math.random() * 41) + 40;
                u.golds += ganhoTrab;
                u.trabalhos_hoje += 1;
                salvarDB(db);
                await sock.sendMessage(from, { text: `🔨 Você trabalhou duro limpando a praia virtual e faturou *${ganhoTrab} Golds* por ordem de Olden! 🌊` }, { quoted: msg });
                break;
            }

            case 'minerar': {
                if (u.mineracoes_hoje >= 5) return sock.sendMessage(from, { text: "🌊 Energia esgotada! Você já atingiu seu limite de 5 minerações diárias. 💧" }, { quoted: msg });
                u.mineracoes_hoje += 1;

                const sorte = Math.random();
                if (sorte > 0.4) {
                    const ganhoMin = Math.floor(Math.random() * 101) + 50;
                    u.golds += ganhoMin;
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `⛏️ *💥 MINERAÇÃO DE SUCESSO:* Você encontrou cristais aquáticos na caverna e garantiu *${ganhoMin} Golds*! 🌊` }, { quoted: msg });
                } else {
                    const perdaMin = Math.floor(Math.random() * 41) + 20;
                    u.golds = Math.max(0, u.golds - perdaMin);
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `⛏️ *⚠️ DESABAMENTO:* A caverna estremeceu e você perdeu *${perdaMin} Golds* em equipamentos quebrados! 💧` }, { quoted: msg });
                }
                break;
            }

            case 'pescar': {
                if (u.pescas_hoje >= 5) return sock.sendMessage(from, { text: "🎣 Você já pescou o limite de 5 vezes hoje. As águas precisam descansar! 🌊" }, { quoted: msg });
                u.pescas_hoje += 1;

                let ganhoPesca = Math.floor(Math.random() * 51) + 20; // 20-70
                let msgExtraPesca = "";
                if (Math.random() < 0.1) {
                    ganhoPesca = Math.floor(Math.random() * 201) + 200; // 200-400
                    msgExtraPesca = "\n\n🏆 *TESOURO RARO ENCONTRADO!* Sorte rara nas profundezas!";
                }
                if (u.isca_especial_ate && Date.now() < u.isca_especial_ate) {
                    ganhoPesca = Math.floor(ganhoPesca * 1.5);
                    msgExtraPesca += "\n🎣 (Bônus de Isca Especial aplicado!)";
                }

                u.golds += ganhoPesca;
                salvarDB(db);
                await sock.sendMessage(from, { text: `🎣 Você pescou e faturou *${ganhoPesca} Golds*!${msgExtraPesca} 🌊` }, { quoted: msg });
                break;
            }

            case 'raspadinha': {
                if (u.raspadinhas_hoje >= 5) return sock.sendMessage(from, { text: "🎫 Limite de 5 raspadinhas hoje atingido. Volte amanhã! 💧" }, { quoted: msg });
                if (u.golds < 20) return sock.sendMessage(from, { text: "❌ A raspadinha custa 20 Golds e você não tem saldo em mãos suficiente." }, { quoted: msg });

                u.golds -= 20;
                u.raspadinhas_hoje += 1;

                const sorteRasp = Math.random();
                let premioRasp = 0;
                let textoRasp = "";
                if (sorteRasp < 0.40) {
                    textoRasp = "💨 Não foi dessa vez, a raspadinha veio em branco!";
                } else if (sorteRasp < 0.80) {
                    premioRasp = Math.floor(Math.random() * 31) + 10; // 10-40
                    textoRasp = `🎉 Prêmio pequeno: *${premioRasp} Golds*!`;
                } else if (sorteRasp < 0.95) {
                    premioRasp = Math.floor(Math.random() * 101) + 50; // 50-150
                    textoRasp = `🎊 Prêmio médio: *${premioRasp} Golds*!`;
                } else {
                    premioRasp = Math.floor(Math.random() * 301) + 300; // 300-600
                    textoRasp = `🏆 *PRÊMIO GRANDE:* ${premioRasp} Golds!!`;
                }
                u.golds += premioRasp;
                salvarDB(db);
                await sock.sendMessage(from, { text: `🎫 *RASPADINHA:* ${textoRasp}` }, { quoted: msg });
                break;
            }

            case 'roleta': {
                const apostaRoleta = parseInt(args[0]);
                const escolha = (args[1] || "").toLowerCase();
                if (!apostaRoleta || apostaRoleta <= 0 || !escolha) {
                    return sock.sendMessage(from, { text: "❌ Uso: *!roleta [aposta] [vermelho/preto/número]* Ex: `!roleta 50 vermelho` ou `!roleta 50 17`" }, { quoted: msg });
                }
                if (u.golds < apostaRoleta) return sock.sendMessage(from, { text: "❌ Golds em mãos insuficientes para essa aposta!" }, { quoted: msg });

                const numeroApostado = parseInt(escolha);
                if (isNaN(numeroApostado) && escolha !== 'vermelho' && escolha !== 'preto') {
                    return sock.sendMessage(from, { text: "❌ Escolha inválida! Use *vermelho*, *preto* ou um número de 0 a 36." }, { quoted: msg });
                }

                u.golds -= apostaRoleta;
                const numeroSorteado = Math.floor(Math.random() * 37); // 0-36
                const corSorteada = numeroSorteado === 0 ? null : (NUMEROS_VERMELHOS.includes(numeroSorteado) ? 'vermelho' : 'preto');

                let ganhou = false;
                let multiplicador = 0;
                if (!isNaN(numeroApostado)) {
                    ganhou = numeroApostado === numeroSorteado;
                    multiplicador = 14;
                } else {
                    ganhou = escolha === corSorteada;
                    multiplicador = 2;
                }

                const { vitoria: ganhouFinal, usouFicha } = tentarSorteGrande(ganhou);
                const textoSorte = usouFicha ? (ganhouFinal ? "\n🍀 *Sorte Grande* virou a mesa a seu favor!" : "\n🍀 Sorte Grande tentou, mas não foi dessa vez.") : "";

                if (ganhouFinal) {
                    const premioRoleta = apostaRoleta * multiplicador;
                    u.golds += premioRoleta;
                    salvarDB(db);
                    const textoRoleta = `🎡 *ROLETA:* Caiu no *${numeroSorteado}* (${corSorteada || 'verde/casa'})! Você ganhou *${premioRoleta} Golds*!${textoSorte}`;
                    if (!isNaN(numeroApostado)) {
                        // Acertar o número exato (14x) é o jackpot da roleta
                        await enviarComMidiaOpcional(sock, from, 'jackpot', textoRoleta, { quoted: msg });
                    } else {
                        await sock.sendMessage(from, { text: textoRoleta }, { quoted: msg });
                    }
                } else {
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🎡 *ROLETA:* Caiu no *${numeroSorteado}* (${corSorteada || 'verde/casa'})! Você perdeu a aposta de *${apostaRoleta} Golds*.${textoSorte}` }, { quoted: msg });
                }
                break;
            }

            case 'slots': {
                const apostaSlots = parseInt(args[0]);
                if (!apostaSlots || apostaSlots <= 0) return sock.sendMessage(from, { text: "❌ Uso: *!slots [aposta]*" }, { quoted: msg });
                if (u.golds < apostaSlots) return sock.sendMessage(from, { text: "❌ Golds em mãos insuficientes para essa aposta!" }, { quoted: msg });

                u.golds -= apostaSlots;
                const simbolosSlots = ['🍒', '🍋', '🔔', '💎', '7️⃣'];
                const resultadoSlots = [0, 0, 0].map(() => simbolosSlots[Math.floor(Math.random() * simbolosSlots.length)]);
                const linhaSlots = resultadoSlots.join(' | ');

                let ganhouSlots = false;
                let multiplicadorSlots = 0;
                if (resultadoSlots[0] === resultadoSlots[1] && resultadoSlots[1] === resultadoSlots[2]) {
                    ganhouSlots = true;
                    multiplicadorSlots = resultadoSlots[0] === '7️⃣' ? 20 : 8;
                } else if (resultadoSlots[0] === resultadoSlots[1] || resultadoSlots[1] === resultadoSlots[2] || resultadoSlots[0] === resultadoSlots[2]) {
                    ganhouSlots = true;
                    multiplicadorSlots = 2;
                }

                const { vitoria: ganhouFinalSlots, usouFicha: usouFichaSlots } = tentarSorteGrande(ganhouSlots);
                if (!ganhouSlots && ganhouFinalSlots) multiplicadorSlots = 2; // prêmio de consolação quando a Sorte Grande reverte
                const textoSorteSlots = usouFichaSlots ? (ganhouFinalSlots ? "\n🍀 *Sorte Grande* salvou sua rodada!" : "\n🍀 Sorte Grande tentou, mas não foi dessa vez.") : "";

                if (ganhouFinalSlots) {
                    const premioSlots = apostaSlots * multiplicadorSlots;
                    u.golds += premioSlots;
                    salvarDB(db);
                    const textoSlots = `🎰 [ ${linhaSlots} ]\n🎉 Você ganhou *${premioSlots} Golds*!${textoSorteSlots}`;
                    if (multiplicadorSlots === 20) {
                        // Três 7️⃣ é o jackpot dos slots — mesmo evento usado no jackpot da roleta
                        await enviarComMidiaOpcional(sock, from, 'jackpot', textoSlots, { quoted: msg });
                    } else {
                        await sock.sendMessage(from, { text: textoSlots }, { quoted: msg });
                    }
                } else {
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🎰 [ ${linhaSlots} ]\n💨 Não foi dessa vez, perdeu *${apostaSlots} Golds*.${textoSorteSlots}` }, { quoted: msg });
                }
                break;
            }

            case 'apostar': {
                const apostaDobro = parseInt(args[0]);
                if (!apostaDobro || apostaDobro <= 0) return sock.sendMessage(from, { text: "❌ Uso: *!apostar [quantia]* — Dobro ou nada contra a casa!" }, { quoted: msg });
                if (u.golds < apostaDobro) return sock.sendMessage(from, { text: "❌ Golds em mãos insuficientes para essa aposta!" }, { quoted: msg });

                u.golds -= apostaDobro;
                const ganhouAposta = Math.random() < 0.45;
                if (ganhouAposta) {
                    u.golds += apostaDobro * 2;
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🎲 *DOBRO OU NADA:* Sorte grande! Você dobrou e faturou *${apostaDobro * 2} Golds*! 🌊` }, { quoted: msg });
                } else {
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🎲 *DOBRO OU NADA:* A casa levou dessa vez. Você perdeu *${apostaDobro} Golds*. 💧` }, { quoted: msg });
                }
                break;
            }

            case 'dados': {
                const apostaDados = parseInt(args[0]);
                if (!apostaDados || apostaDados <= 0) return sock.sendMessage(from, { text: "❌ Uso: *!dados [aposta]* — Role contra o bot, quem tirar mais alto leva!" }, { quoted: msg });
                if (u.golds < apostaDados) return sock.sendMessage(from, { text: "❌ Golds em mãos insuficientes para essa aposta!" }, { quoted: msg });

                u.golds -= apostaDados;
                const dadoJogador = Math.floor(Math.random() * 6) + 1;
                const dadoBot = Math.floor(Math.random() * 6) + 1;

                if (dadoJogador === dadoBot) {
                    u.golds += apostaDados; // empate devolve a aposta
                    salvarDB(db);
                    return sock.sendMessage(from, { text: `🎲 Empate! Você e o bot tiraram *${dadoJogador}*. Sua aposta foi devolvida.` }, { quoted: msg });
                }

                const ganhouDados = dadoJogador > dadoBot;
                const { vitoria: ganhouFinalDados, usouFicha: usouFichaDados } = tentarSorteGrande(ganhouDados);
                const textoSorteDados = usouFichaDados ? (ganhouFinalDados ? "\n🍀 *Sorte Grande* reverteu o resultado a seu favor!" : "\n🍀 Sorte Grande tentou, mas não foi dessa vez.") : "";

                if (ganhouFinalDados) {
                    u.golds += apostaDados * 2;
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🎲 Você tirou *${dadoJogador}* e o bot tirou *${dadoBot}*. Vitória! Ganhou *${apostaDados * 2} Golds*!${textoSorteDados}` }, { quoted: msg });
                } else {
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🎲 Você tirou *${dadoJogador}* e o bot tirou *${dadoBot}*. Você perdeu *${apostaDados} Golds*.${textoSorteDados}` }, { quoted: msg });
                }
                break;
            }

            case 'assaltar': {
                if (u.ultimo_assalto && (Date.now() - u.ultimo_assalto) < COOLDOWN_ASSALTO_MS) {
                    const horasRestantes = Math.ceil((COOLDOWN_ASSALTO_MS - (Date.now() - u.ultimo_assalto)) / 3600000);
                    return sock.sendMessage(from, { text: `⏳ Você já tentou um assalto recentemente. Espere mais ${horasRestantes}h para tentar de novo.` }, { quoted: msg });
                }

                const alvoAssalto = obterAlvo(msg);
                if (!alvoAssalto) return sock.sendMessage(from, { text: "❌ Marque ou responda a mensagem de quem você deseja assaltar! Ex: `!assaltar @membro`" }, { quoted: msg });
                if (alvoAssalto === sender) return sock.sendMessage(from, { text: "🤔 Você está tentando se assaltar? Deixe de macaquice!" }, { quoted: msg });

                if (!db.usuarios[alvoAssalto]) db.usuarios[alvoAssalto] = criarUsuarioPadrao();
                let vitima = db.usuarios[alvoAssalto];
                vitima.historico_roubos = vitima.historico_roubos || [];

                if ((vitima.golds || 0) < 50) return sock.sendMessage(from, { text: "💧 Esse membro está muito pobre, não vale a pena assaltá-lo. O crime não compensa tanto assim!" }, { quoted: msg });

                u.ultimo_assalto = Date.now(); // conta como tentativa a partir daqui — cooldown vale mesmo se o resultado for escudo/falha

                if (vitima.escudo) {
                    vitima.escudo = false;
                    u.golds = Math.max(0, u.golds - 300);
                    vitima.historico_roubos.push({ atacante: sender, tipo: 'carteira', sucesso: false, timestamp: Date.now() });
                    salvarDB(db);
                    return sock.sendMessage(from, { text: `🛡️ *💥 ESCUDO ATIVADO:* O escudo antirroubo de @${alvoAssalto.split('@')[0]} quebrou o seu ataque! Você foi pego pelas patrulhas de Olden e multado em *300 Golds*.`, mentions: [alvoAssalto] }, { quoted: msg });
                }

                if (Math.random() > 0.5) {
                    let roubado = Math.floor((vitima.golds || 0) * 0.3);
                    const reduziuSeguro = !!vitima.seguro_parcial;
                    if (reduziuSeguro) roubado = Math.floor(roubado / 2);
                    vitima.golds -= roubado;
                    u.golds += roubado;
                    vitima.historico_roubos.push({ atacante: sender, tipo: 'carteira', sucesso: true, timestamp: Date.now() });
                    salvarDB(db);
                    const textoAssalto = `🏴‍☠️ *ASSALTO BEM SUCEDIDO:* Você sorrateiramente surrupiou *${roubado} Golds* da carteira de @${alvoAssalto.split('@')[0]}!${reduziuSeguro ? ' (Seguro Parcial dela reduziu o valor pela metade)' : ''} 🌊`;
                    await enviarComMidiaOpcional(sock, from, 'assalto-sucesso', textoAssalto, { quoted: msg, mentions: [alvoAssalto] });
                } else {
                    const perdaAssalto = Math.floor(u.golds * 0.15);
                    u.golds = Math.max(0, u.golds - perdaAssalto);
                    vitima.historico_roubos.push({ atacante: sender, tipo: 'carteira', sucesso: false, timestamp: Date.now() });
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🚨 *ASSALTO FALHOU:* Você tropeçou em uma onda e deixou cair *${perdaAssalto} Golds* enquanto tentava fugir! 💧` }, { quoted: msg });
                }
                break;
            }

            case 'roubar': {
                if (u.ultimo_roubo && (Date.now() - u.ultimo_roubo) < COOLDOWN_ROUBO_MS) {
                    const horasRestantesRoubo = Math.ceil((COOLDOWN_ROUBO_MS - (Date.now() - u.ultimo_roubo)) / 3600000);
                    return sock.sendMessage(from, { text: `⏳ Você já tentou roubar um banco recentemente. Espere mais ${horasRestantesRoubo}h para tentar de novo.` }, { quoted: msg });
                }

                const alvoRoubar = obterAlvo(msg);
                if (!alvoRoubar) return sock.sendMessage(from, { text: "❌ Marque ou responda a mensagem de quem você deseja roubar o banco! Ex: `!roubar @membro`" }, { quoted: msg });
                if (alvoRoubar === sender) return sock.sendMessage(from, { text: "🤔 Você não pode roubar o próprio banco!" }, { quoted: msg });

                if (!db.usuarios[alvoRoubar]) db.usuarios[alvoRoubar] = criarUsuarioPadrao();
                let vitimaBanco = db.usuarios[alvoRoubar];
                vitimaBanco.historico_roubos = vitimaBanco.historico_roubos || [];

                if ((vitimaBanco.banco || 0) < 100) return sock.sendMessage(from, { text: "💧 Esse membro não tem golds suficientes guardados no banco pra valer o risco!" }, { quoted: msg });

                u.ultimo_roubo = Date.now(); // conta como tentativa a partir daqui — cooldown vale mesmo se o resultado for falha

                let chanceSucesso = 0.35;
                if (vitimaBanco.cofre_blindado) chanceSucesso -= 0.15;

                if (Math.random() < chanceSucesso) {
                    const roubadoBanco = Math.floor(vitimaBanco.banco * 0.15);
                    vitimaBanco.banco -= roubadoBanco;
                    u.golds += roubadoBanco;
                    vitimaBanco.historico_roubos.push({ atacante: sender, tipo: 'banco', sucesso: true, timestamp: Date.now() });
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🏦🏴‍☠️ *ASSALTO AO BANCO:* Você driblou a segurança e sacou *${roubadoBanco} Golds* do banco de @${alvoRoubar.split('@')[0]}! Operação de alto risco compensou! 🌊`, mentions: [alvoRoubar] }, { quoted: msg });
                } else {
                    const perdaRoubar = Math.floor(u.golds * 0.25);
                    u.golds = Math.max(0, u.golds - perdaRoubar);
                    vitimaBanco.historico_roubos.push({ atacante: sender, tipo: 'banco', sucesso: false, timestamp: Date.now() });
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🚨 *ALARME DISPARADO:* A segurança do banco te pegou! Você pagou uma fiança de *${perdaRoubar} Golds* e fugiu de mãos vazias.${vitimaBanco.cofre_blindado ? ' (Cofre Blindado dela dificultou ainda mais)' : ''} 💧` }, { quoted: msg });
                }
                break;
            }

            case 'revidar': {
                u.historico_roubos = u.historico_roubos || [];
                const roubosValidos = u.historico_roubos.filter(r => Date.now() - r.timestamp < 86400000);
                if (roubosValidos.length === 0) {
                    return sock.sendMessage(from, { text: "❌ Você não foi roubado nas últimas 24h, não tem contra quem revidar!" }, { quoted: msg });
                }
                roubosValidos.sort((a, b) => b.timestamp - a.timestamp);
                const ultimoAtaque = roubosValidos[0];
                const alvoRevidar = ultimoAtaque.atacante;

                const indiceOriginal = u.historico_roubos.indexOf(ultimoAtaque);
                if (indiceOriginal !== -1) u.historico_roubos.splice(indiceOriginal, 1);

                if (!db.usuarios[alvoRevidar]) db.usuarios[alvoRevidar] = criarUsuarioPadrao();
                let vitimaRevidar = db.usuarios[alvoRevidar];

                if ((vitimaRevidar.golds || 0) < 30) {
                    salvarDB(db);
                    return sock.sendMessage(from, { text: `💧 @${alvoRevidar.split('@')[0]} está sem golds suficientes em mãos pra valer a pena revidar agora.`, mentions: [alvoRevidar] }, { quoted: msg });
                }

                if (Math.random() < 0.6) {
                    let roubadoRevidar = Math.floor(vitimaRevidar.golds * 0.3);
                    if (vitimaRevidar.seguro_parcial) roubadoRevidar = Math.floor(roubadoRevidar / 2);
                    vitimaRevidar.golds -= roubadoRevidar;
                    u.golds += roubadoRevidar;
                    salvarDB(db);
                    const textoRevidar = `⚔️ *REVIDE CERTEIRO:* Você se vingou de @${alvoRevidar.split('@')[0]} e recuperou *${roubadoRevidar} Golds*! 🌊`;
                    await enviarComMidiaOpcional(sock, from, 'revidar-sucesso', textoRevidar, { quoted: msg, mentions: [alvoRevidar] });
                } else {
                    const perdaRevidar = Math.floor(u.golds * 0.15);
                    u.golds = Math.max(0, u.golds - perdaRevidar);
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🚨 *REVIDE FALHOU:* Você tentou se vingar de @${alvoRevidar.split('@')[0]} mas se estrepou, perdendo *${perdaRevidar} Golds*. 💧`, mentions: [alvoRevidar] }, { quoted: msg });
                }
                break;
            }

            case 'banco': {
                const acao = args[0];
                const valor = parseInt(args[1]);
                if (!acao || isNaN(valor) || valor <= 0) return sock.sendMessage(from, { text: "❌ Uso correto: *!banco depositar [quantia]* ou *!banco sacar [quantia]*" }, { quoted: msg });

                if (acao === 'depositar') {
                    if (u.golds < valor) return sock.sendMessage(from, { text: "❌ Saldo insuficiente em mãos para efetuar o depósito!" }, { quoted: msg });
                    u.golds -= valor;
                    u.banco = (u.banco || 0) + valor;
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🏦 *DEPÓSITO:* Guardados *${valor} Golds* no cofre forte do Leicybot-. Protegido de assaltos! 🌊` }, { quoted: msg });
                } else if (acao === 'sacar') {
                    if ((u.banco || 0) < valor) return sock.sendMessage(from, { text: "❌ Você não tem toda essa quantia guardada no banco!" }, { quoted: msg });
                    u.banco -= valor;
                    u.golds += valor;
                    salvarDB(db);
                    await sock.sendMessage(from, { text: `🏦 *SAQUE:* Retirados *${valor} Golds* para a sua carteira em mãos. 💧` }, { quoted: msg });
                }
                break;
            }

            case 'pagar': {
                const recebedor = obterAlvo(msg);
                const valorPg = parseInt(args[1] || args[0]);
                if (!recebedor || isNaN(valorPg) || valorPg <= 0) return sock.sendMessage(from, { text: "❌ Uso correto: *!pagar [@membro ou responda] [quantia]*" }, { quoted: msg });
                if (recebedor === sender) return sock.sendMessage(from, { text: "❌ Você não pode transferir dinheiro para você mesmo!" }, { quoted: msg });
                if (u.golds < valorPg) return sock.sendMessage(from, { text: "❌ Você não tem Golds em mãos suficientes para transferir!" }, { quoted: msg });

                if (!db.usuarios[recebedor]) db.usuarios[recebedor] = criarUsuarioPadrao();
                u.golds -= valorPg;
                db.usuarios[recebedor].golds = (db.usuarios[recebedor].golds || 0) + valorPg;
                salvarDB(db);
                await sock.sendMessage(from, { text: `💸 *TRANSFERÊNCIA:* Você enviou *${valorPg} Golds* diretamente para @${recebedor.split('@')[0]} de forma segura!`, mentions: [recebedor] }, { quoted: msg });
                break;
            }

            case 'emprestar': {
                const devedorAlvo = obterAlvo(msg);
                const valorEmp = parseInt(args[1] || args[0]);
                if (!devedorAlvo || isNaN(valorEmp) || valorEmp <= 0) return sock.sendMessage(from, { text: "❌ Uso correto: *!emprestar [@membro ou responda] [quantia]*" }, { quoted: msg });
                if (devedorAlvo === sender) return sock.sendMessage(from, { text: "❌ Você não pode emprestar dinheiro pra você mesmo!" }, { quoted: msg });
                if (u.golds < valorEmp) return sock.sendMessage(from, { text: "❌ Você não tem Golds em mãos suficientes pra emprestar essa quantia!" }, { quoted: msg });

                if (!db.usuarios[devedorAlvo]) db.usuarios[devedorAlvo] = criarUsuarioPadrao();
                const devedorObj = db.usuarios[devedorAlvo];

                u.golds -= valorEmp;
                devedorObj.golds = (devedorObj.golds || 0) + valorEmp;

                u.emprestimos_feitos = u.emprestimos_feitos || [];
                u.emprestimos_feitos.push({ devedor: devedorAlvo, valor: valorEmp, timestamp: Date.now() });

                devedorObj.emprestimos_recebidos = devedorObj.emprestimos_recebidos || [];
                devedorObj.emprestimos_recebidos.push({ credor: sender, valor: valorEmp, timestamp: Date.now() });

                salvarDB(db);
                await sock.sendMessage(from, { text: `🤝 *EMPRÉSTIMO:* Você emprestou *${valorEmp} Golds* para @${devedorAlvo.split('@')[0]}. A dívida aparece pros dois no !gold.`, mentions: [devedorAlvo] }, { quoted: msg });
                break;
            }

            case 'investir': {
                const valorInv = parseInt(args[0]);
                if (!valorInv || valorInv <= 0) return sock.sendMessage(from, { text: "❌ Uso: *!investir [quantia]*" }, { quoted: msg });
                if (u.investimento) return sock.sendMessage(from, { text: `❌ Você já tem *${u.investimento.valor} Golds* investidos. Use *!resgatar* quando o prazo terminar antes de investir de novo.` }, { quoted: msg });
                if (u.golds < valorInv) return sock.sendMessage(from, { text: "❌ Golds em mãos insuficientes pra esse investimento!" }, { quoted: msg });

                u.golds -= valorInv;
                const duracaoInvestimento = 6 * 60 * 60 * 1000; // 6 horas
                u.investimento = {
                    valor: valorInv,
                    criado_em: Date.now(),
                    resgatavel_em: Date.now() + duracaoInvestimento,
                    bonus_pct: 20
                };
                salvarDB(db);
                await sock.sendMessage(from, { text: `📈 *INVESTIMENTO REALIZADO:* *${valorInv} Golds* travados por 6 horas, com bônus de 20% ao resgatar. Use *!resgatar* quando o prazo passar! 🌊` }, { quoted: msg });
                break;
            }

            case 'resgatar': {
                if (!u.investimento) return sock.sendMessage(from, { text: "❌ Você não tem nenhum investimento ativo. Use *!investir [quantia]* primeiro." }, { quoted: msg });
                if (Date.now() < u.investimento.resgatavel_em) {
                    const restanteMs = u.investimento.resgatavel_em - Date.now();
                    const restanteMin = Math.ceil(restanteMs / 60000);
                    return sock.sendMessage(from, { text: `⏳ Seu investimento ainda não pode ser resgatado. Faltam aproximadamente *${restanteMin} minutos*.` }, { quoted: msg });
                }

                const retorno = Math.floor(u.investimento.valor * (1 + u.investimento.bonus_pct / 100));
                const valorOriginal = u.investimento.valor;
                u.golds += retorno;
                u.investimento = null;
                salvarDB(db);
                await sock.sendMessage(from, { text: `💰 *RESGATE:* Seu investimento de *${valorOriginal} Golds* rendeu e voltou como *${retorno} Golds*! 🌊` }, { quoted: msg });
                break;
            }

            case 'rankgold': {
                const ID_EXEMPLO = 'exemplo_modelo_usuario@s.whatsapp.net';

                // v2 (correção de bug): antes rankeava TODO db.usuarios, incluindo
                // gente de OUTROS grupos onde o bot também está — agora escopa só
                // pra quem está de fato neste grupo. Inclui identificadores
                // alternativos de cada participante pra não perder ninguém por
                // causa de @lid vs número normal.
                let idsValidosGrupo = null;
                try {
                    const metaRank = await sock.groupMetadata(from);
                    idsValidosGrupo = new Set();
                    metaRank.participants.forEach(p => {
                        idsValidosGrupo.add(p.id);
                        const altId = p.phoneNumber || p.pn || p.jid;
                        if (altId) idsValidosGrupo.add(altId);
                    });
                } catch (e) {
                    // provavelmente rodado em DM — cai de volta pro ranking global
                }

                let ordenados = Object.keys(db.usuarios)
                    .filter(id => id !== ID_EXEMPLO)
                    .filter(id => !idsValidosGrupo || idsValidosGrupo.has(id))
                    .map(id => ({ id, total: (db.usuarios[id].golds || 0) + (db.usuarios[id].banco || 0) }))
                    .sort((a, b) => b.total - a.total)
                    .slice(0, 10);

                const medalhas = ["🥇", "🥈", "🥉", "💧", "💧", "💧", "💧", "💧", "💧", "💧"];
                let linhasRank = '';
                if (ordenados.length === 0) {
                    linhasRank = "Ninguém deste grupo tem Golds registrados ainda.";
                } else {
                    ordenados.forEach((m, idx) => {
                        linhasRank += `${medalhas[idx]} *${idx + 1}º lugar:* @${m.id.split('@')[0]} · 🪙 *${m.total} Golds*\n`;
                    });
                }
                const rankTxt = Estilo.menu({
                    emoji: '🏆',
                    titulo: 'Magnatas',
                    subtitulo: 'maiores economias do grupo',
                    secoes: [{ emoji: '🥇', nome: 'TOP 10', texto: linhasRank.trim() }]
                });
                await sock.sendMessage(from, { text: rankTxt, mentions: ordenados.map(m => m.id) }, { quoted: msg });
                break;
            }

            case 'loja': {
                const lojaTxt = Estilo.menu({
                    emoji: '🏪',
                    titulo: 'Loja',
                    subtitulo: 'itens, treinos e títulos',
                    secoes: [
                        { emoji: '🛡️', nome: 'ITENS', itens: [
                            '*escudo* — 50 🪙 · bloqueia 100% de 1 assalto (!assaltar)',
                            '*apresentacaobuy* — 100 🪙 · ativa o anúncio automático do título',
                            '*seguroparcial* — 80 🪙 · reduz pela metade o valor roubado num !assaltar',
                            '*recargarapida* — 60 🪙 · zera o limite diário de !trabalhar e !minerar',
                            '*cofreblindado* — 150 🪙 · reduz a chance de sucesso de !roubar contra você',
                            '*iscaespecial* — 70 🪙 · aumenta os prêmios do !pescar por 24h',
                            '*sortegrande* — 100 🪙 · +10 fichas em !roleta / !slots / !dados'
                        ]},
                        { emoji: '⚔️', nome: 'TREINOS PRO DUELO', itens: [
                            '🌊 *marujo* — 1.500 🪙 · 4h · +8% no !duelo por 12h',
                            '⚓ *corsario* — 3.500 🪙 · 10h · +15% no !duelo por 24h',
                            '🐙 *kraken* — 7.000 🪙 · 20h · +25% no !duelo por 48h',
                            '_Até 3 simultâneos — vira habilidade ativa quando o treino termina._'
                        ]},
                        { emoji: '🔴', nome: 'TÍTULOS LENDÁRIOS', itens: [
                            '_3.000 🪙 · limite de 1 dono por grupo_',
                            'luasuperior1 · pecadoganancia · reipiratas · vingadorhogwarts · donodabanca'
                        ]},
                        { emoji: '🟡', nome: 'TÍTULOS DE OURO', itens: [
                            '_1.500 🪙 · limite de 5 donos por grupo_',
                            'luasuperior2 · luasuperior3 · supersaiyajin · chefedehawkins · hereditariajoseon'
                        ]},
                        { emoji: '⚪', nome: 'TÍTULOS DE PRATA', itens: [
                            '_500 🪙 · limite de 15 donos por grupo_',
                            'luainferior1 · luainferior2 · luainferior3 · luainferior5 · hashiraagua · satorugojo · heartthrobseul · garidekonoha · membroround6 · ceodeseul · cacadordemogorgon · estudanteshisui'
                        ]}
                    ],
                    rodapeTexto: 'use *!comprar [nome_do_item]* — só 1 título por vez (*!vendertitulo* para trocar)'
                });                await sock.sendMessage(from, { text: lojaTxt }, { quoted: msg });
                break;
            }

            case 'comprar': {
                const itemAlvo = args[0]?.toLowerCase();
                if (!itemAlvo) return sock.sendMessage(from, { text: "❌ Indique o que deseja comprar! Ex: `!comprar escudo` ou `!comprar luasuperior3`" }, { quoted: msg });

                if (itemAlvo === 'escudo') {
                    if (u.golds < 50) return sock.sendMessage(from, { text: "❌ Golds insuficientes! O Escudo custa 50 Golds." }, { quoted: msg });
                    if (u.escudo) return sock.sendMessage(from, { text: "🛡️ Você já possui um escudo ativo em sua conta!" }, { quoted: msg });
                    u.golds -= 50;
                    u.escudo = true;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: "🛡️ *ESCUDO ADQUIRIDO:* Seu sistema de segurança está ativo contra o próximo assalto! 🌊" }, { quoted: msg });
                }

                if (itemAlvo === 'apresentacaobuy') {
                    if (u.golds < 100) return sock.sendMessage(from, { text: "❌ Golds insuficientes! Custa 100 Golds." }, { quoted: msg });
                    u.golds -= 100;
                    u.apresentacao = true;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: "📢 *APRESENTAÇÃO ATIVADA:* Seus títulos cadastrados serão anunciados sempre que interagir!" }, { quoted: msg });
                }

                if (itemAlvo === 'seguroparcial') {
                    if (u.golds < 80) return sock.sendMessage(from, { text: "❌ Golds insuficientes! O Seguro Parcial custa 80 Golds." }, { quoted: msg });
                    if (u.seguro_parcial) return sock.sendMessage(from, { text: "🩹 Você já possui o Seguro Parcial ativo!" }, { quoted: msg });
                    u.golds -= 80;
                    u.seguro_parcial = true;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: "🩹 *SEGURO PARCIAL ATIVADO:* Roubos contra você agora rendem metade do valor pro atacante, indefinidamente! 🌊" }, { quoted: msg });
                }

                if (itemAlvo === 'recargarapida') {
                    if (u.golds < 60) return sock.sendMessage(from, { text: "❌ Golds insuficientes! A Recarga Rápida custa 60 Golds." }, { quoted: msg });
                    u.golds -= 60;
                    u.trabalhos_hoje = 0;
                    u.mineracoes_hoje = 0;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: "🔋 *RECARGA RÁPIDA USADA:* Seus limites diários de !trabalhar e !minerar foram zerados na hora! 🌊" }, { quoted: msg });
                }

                if (itemAlvo === 'cofreblindado') {
                    if (u.golds < 150) return sock.sendMessage(from, { text: "❌ Golds insuficientes! O Cofre Blindado custa 150 Golds." }, { quoted: msg });
                    if (u.cofre_blindado) return sock.sendMessage(from, { text: "🔒 Você já possui o Cofre Blindado ativo!" }, { quoted: msg });
                    u.golds -= 150;
                    u.cofre_blindado = true;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: "🔒 *COFRE BLINDADO ATIVADO:* Seu banco agora está mais protegido contra !roubar! 🌊" }, { quoted: msg });
                }

                if (itemAlvo === 'iscaespecial') {
                    if (u.golds < 70) return sock.sendMessage(from, { text: "❌ Golds insuficientes! A Isca Especial custa 70 Golds." }, { quoted: msg });
                    u.golds -= 70;
                    u.isca_especial_ate = Date.now() + 86400000;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: "🎣 *ISCA ESPECIAL ATIVADA:* Seus prêmios de !pescar ficam turbinados pelas próximas 24 horas! 🌊" }, { quoted: msg });
                }

                if (itemAlvo === 'sortegrande') {
                    if (u.golds < 100) return sock.sendMessage(from, { text: "❌ Golds insuficientes! Sorte Grande custa 100 Golds." }, { quoted: msg });
                    u.golds -= 100;
                    u.sorte_grande_jogadas = (u.sorte_grande_jogadas || 0) + 10;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: `🍀 *SORTE GRANDE ATIVADA:* +10 fichas de segunda chance pra !roleta / !slots / !dados! Total agora: ${u.sorte_grande_jogadas}.` }, { quoted: msg });
                }

                if (TREINOS[itemAlvo]) {
                    const infoTreino = TREINOS[itemAlvo];
                    if (u.golds < infoTreino.preco) return sock.sendMessage(from, { text: `❌ Golds insuficientes! O *${infoTreino.nome}* custa *${infoTreino.preco} Golds*.` }, { quoted: msg });
                    if ((u.treinos_em_andamento || []).length >= 3) return sock.sendMessage(from, { text: "❌ Você já tem 3 treinos em andamento — o máximo permitido ao mesmo tempo. Espere algum terminar (veja em !gold)." }, { quoted: msg });

                    u.golds -= infoTreino.preco;
                    u.treinos_em_andamento.push({ tipo: itemAlvo, pronto_em: Date.now() + infoTreino.duracao_treino_ms });
                    salvarDB(db);
                    const horasTreino = Math.round(infoTreino.duracao_treino_ms / 3600000);
                    const horasHabilidade = Math.round(infoTreino.duracao_habilidade_ms / 3600000);
                    return sock.sendMessage(from, { text: `⚔️ *${infoTreino.nome} INICIADO:* Fica pronto em ${horasTreino}h e vira habilidade ativa sozinho — +${infoTreino.bonus_pct}% no !duelo por ${horasHabilidade}h. Acompanhe em !gold! 🌊` }, { quoted: msg });
                }

                const itemTitulo = catálogoTítulos[itemAlvo];
                if (!itemTitulo) return sock.sendMessage(from, { text: "❌ Item ou título não encontrado em nossa vitrine. Digite *!loja* para ver as opções!" }, { quoted: msg });

                if (u.golds < itemTitulo.preco) return sock.sendMessage(from, { text: `❌ Saldo insuficiente! O título *${itemTitulo.nome}* exige *${itemTitulo.preco} Golds* em mãos.` }, { quoted: msg });

                let limitesRaridade = { "Lendario": 1, "Ouro": 5, "Prata": 15 };
                if (contarDonosRaridade(itemTitulo.raridade) >= limitesRaridade[itemTitulo.raridade]) {
                    return sock.sendMessage(from, { text: `❌ Vagas esgotadas no grupo para títulos de nível *${itemTitulo.raridade}*! Aguarde alguém vender.` }, { quoted: msg });
                }

                if (u.titulo_comprado === itemTitulo.nome) {
                    return sock.sendMessage(from, { text: "❌ Você já possui esse título equipado!" }, { quoted: msg });
                }
                if (u.titulo_comprado) {
                    return sock.sendMessage(from, { text: `❌ Você já tem o título *${u.titulo_comprado}* equipado. Use *!vendertitulo* antes de comprar outro — só cabe 1 por vez.` }, { quoted: msg });
                }

                u.titulo_comprado = itemTitulo.nome;
                u.golds -= itemTitulo.preco;
                u.data_expiracao = Date.now() + 604800000;
                salvarDB(db);
                await sock.sendMessage(from, { text: `🎉 *COMPRA EFETUADA:* Você adquiriu o título *${itemTitulo.nome}* por 1 semana! 🌊` }, { quoted: msg });
                break;
            }

            case 'vendertitulo': {
                if (!u.titulo_comprado) return sock.sendMessage(from, { text: "🎭 Você não tem nenhum título comprado equipado no momento." }, { quoted: msg });
                u.titulo_comprado = null;
                u.data_expiracao = null;
                salvarDB(db);
                await sock.sendMessage(from, { text: "🎭 Título comprado removido com sucesso. Vaga liberada pra comprar outro! 💧" }, { quoted: msg });
                break;
            }

            case 'apresentacao': {
                if (!args[0] || (args[0] !== 'on' && args[0] !== 'off')) {
                    return sock.sendMessage(from, { text: "🌊 Use: *!apresentacao on* ou *!apresentacao off* para alternar os anúncios!" }, { quoted: msg });
                }
                u.apresentacao = args[0] === 'on';
                salvarDB(db);
                await sock.sendMessage(from, { text: `📢 Anúncio automático de títulos definido para: *${args[0].toUpperCase()}*.` }, { quoted: msg });
                break;
            }

            case 'mendigar': {
                const agora = Date.now();
                if (u.ultimo_mendigar && (agora - u.ultimo_mendigar) < 30 * 60000) {
                    const falta = Math.ceil((30*60000 - (agora - u.ultimo_mendigar))/60000);
                    return sock.sendMessage(from, { text: `🥺 Ninguém quer te dar nada agora. Tente de novo em ${falta} min.` }, { quoted: msg });
                }
                u.ultimo_mendigar = agora;
                const ganho = Math.floor(Math.random() * 25) + 1;
                u.golds = (u.golds || 0) + ganho;
                salvarDB(db);
                const frases = ['um senhor te deu umas moedas.', 'você achou moedas no chão.', 'alguém teve pena de você.', 'você cantou na rua e ganhou uns trocados.'];
                return sock.sendMessage(from, { text: `🥺 Você mendigou e ${frases[Math.floor(Math.random()*frases.length)]}\n+*${ganho}* 🪙` }, { quoted: msg });
            }

            case 'extrato': {
                const linhas = [
                    `🪙 Em mãos: *${u.golds || 0}*`,
                    `🏦 Banco: *${u.banco || 0}*`,
                    `🐷 Poupança: *${u.poupanca || 0}*`,
                    `📈 Investimento: *${u.investimento ? u.investimento.valor + ' (ativo)' : 'nenhum'}*`,
                    `💸 Empréstimos feitos: *${(u.emprestimos_feitos||[]).length}*`,
                    `📤 Dívidas recebidas: *${(u.emprestimos_recebidos||[]).length}*`
                ];
                return sock.sendMessage(from, { text: Estilo.bloco({ emoji: '📋', titulo: 'Extrato', subtitulo: 'resumo financeiro', linhas }) }, { quoted: msg });
            }

            case 'poupar': {
                const v = parseInt(args[0]);
                if (!v || v <= 0) return sock.sendMessage(from, { text: '❌ Uso: *!poupar [valor]* — guarda golds na poupança (seguro).' }, { quoted: msg });
                if ((u.golds || 0) < v) return sock.sendMessage(from, { text: '❌ Você não tem esse valor em mãos.' }, { quoted: msg });
                u.golds -= v; u.poupanca = (u.poupanca || 0) + v; salvarDB(db);
                return sock.sendMessage(from, { text: `🐷 Você guardou *${v}* 🪙 na poupança. Total poupado: *${u.poupanca}*.` }, { quoted: msg });
            }
            case 'tirarpoupanca': {
                const v = parseInt(args[0]);
                if (!v || v <= 0) return sock.sendMessage(from, { text: '❌ Uso: *!tirarpoupanca [valor]*' }, { quoted: msg });
                if ((u.poupanca || 0) < v) return sock.sendMessage(from, { text: '❌ Você não tem esse valor na poupança.' }, { quoted: msg });
                u.poupanca -= v; u.golds = (u.golds || 0) + v; salvarDB(db);
                return sock.sendMessage(from, { text: `🐷 Você retirou *${v}* 🪙 da poupança. Em mãos: *${u.golds}*.` }, { quoted: msg });
            }

            case 'parouimpar': {
                const escolha = String(args[0] || '').toLowerCase();
                const aposta = parseInt(args[1] || args[0] && String(args[1]||'').match(/^\d+$/) ? args[1] : args[1]);
                // formatos: !parouimpar par 50  ou !parouimpar 50 par
                let esc = escolha;
                let val = parseInt(args[1]);
                if (escolha !== 'par' && escolha !== 'impar' && escolha !== 'ímpar') { esc = String(args[1]||'').toLowerCase(); val = parseInt(args[0]); }
                if ((esc !== 'par' && esc !== 'impar' && esc !== 'ímpar') || !val || val <= 0) return sock.sendMessage(from, { text: '❌ Uso: *!parouimpar par 50* ou *!parouimpar impar 50*' }, { quoted: msg });
                if ((u.golds || 0) < val) return sock.sendMessage(from, { text: '❌ Golds insuficientes.' }, { quoted: msg });
                const n = Math.floor(Math.random()*10)+1;
                const deuPar = n % 2 === 0;
                const ganhou = (deuPar && esc === 'par') || (!deuPar && (esc === 'impar' || esc === 'ímpar'));
                if (ganhou) { u.golds += val; salvarDB(db); return sock.sendMessage(from, { text: `🎲 Saiu *${n}* (${deuPar?'par':'ímpar'})! Você ganhou *${val}* 🪙.` }, { quoted: msg }); }
                u.golds -= val; salvarDB(db);
                return sock.sendMessage(from, { text: `🎲 Saiu *${n}* (${deuPar?'par':'ímpar'})! Você perdeu *${val}* 🪙.` }, { quoted: msg });
            }

            case 'maioroumenor': {
                const aposta = parseInt(args[0]);
                const escolha = String(args[1] || '').toLowerCase();
                if (!aposta || aposta <= 0 || !['maior','menor'].includes(escolha)) return sock.sendMessage(from, { text: '❌ Uso: *!maioroumenor 50 maior* (o próximo número 1-100 será maior ou menor que o atual?)' }, { quoted: msg });
                if ((u.golds || 0) < aposta) return sock.sendMessage(from, { text: '❌ Golds insuficientes.' }, { quoted: msg });
                const atual = Math.floor(Math.random()*100)+1;
                const prox = Math.floor(Math.random()*100)+1;
                const ganhou = (escolha === 'maior' && prox > atual) || (escolha === 'menor' && prox < atual);
                if (prox === atual) { salvarDB(db); return sock.sendMessage(from, { text: `🔢 Atual: *${atual}* | Próximo: *${prox}* — Empate! Aposta devolvida.` }, { quoted: msg }); }
                if (ganhou) { u.golds += aposta; salvarDB(db); return sock.sendMessage(from, { text: `🔢 Atual: *${atual}* | Próximo: *${prox}* — Você acertou! +*${aposta}* 🪙` }, { quoted: msg }); }
                u.golds -= aposta; salvarDB(db);
                return sock.sendMessage(from, { text: `🔢 Atual: *${atual}* | Próximo: *${prox}* — Errou! -*${aposta}* 🪙` }, { quoted: msg });
            }

            case 'crash': {
                const aposta = parseInt(args[0]);
                if (!aposta || aposta <= 0) return sock.sendMessage(from, { text: '❌ Uso: *!crash [aposta]* — o foguete sobe e pode explodir a qualquer momento!' }, { quoted: msg });
                if ((u.golds || 0) < aposta) return sock.sendMessage(from, { text: '❌ Golds insuficientes.' }, { quoted: msg });
                const agora = Date.now();
                if (u.ultimo_crash && (agora - u.ultimo_crash) < 15000) return sock.sendMessage(from, { text: '⏳ Espere um pouco antes de jogar crash de novo.' }, { quoted: msg });
                u.ultimo_crash = agora;
                // gera um ponto de crash
                const crashPoint = Math.max(1, (Math.floor(Math.random() * 300) + 100) / 100); // 1.00x - 4.00x
                // jogador "sai" num ponto aleatório
                const cashout = Math.max(1, (Math.floor(Math.random() * 250) + 100) / 100);
                if (cashout <= crashPoint) {
                    const ganho = Math.floor(aposta * cashout) - aposta;
                    u.golds += ganho;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: `🚀 *CRASH*\n\nVocê saiu em *${cashout.toFixed(2)}x* ✅\nO foguete explodiu em *${crashPoint.toFixed(2)}x*.\n\nLucro: *+${ganho}* 🪙` }, { quoted: msg });
                } else {
                    u.golds -= aposta;
                    salvarDB(db);
                    return sock.sendMessage(from, { text: `🚀 *CRASH*\n\nO foguete explodiu em *${crashPoint.toFixed(2)}x* 💥\nVocê tentaria sair em *${cashout.toFixed(2)}x*...\n\nPerda: *-${aposta}* 🪙` }, { quoted: msg });
                }
            }

            case 'cavalo': {
                const cavalo = parseInt(args[0]);
                const aposta = parseInt(args[1]);
                if (!cavalo || cavalo < 1 || cavalo > 5 || !aposta || aposta <= 0) return sock.sendMessage(from, { text: '❌ Uso: *!cavalo [1-5] [aposta]* — escolha seu cavalo!' }, { quoted: msg });
                if ((u.golds || 0) < aposta) return sock.sendMessage(from, { text: '❌ Golds insuficientes.' }, { quoted: msg });
                const vencedor = Math.floor(Math.random()*5)+1;
                if (cavalo === vencedor) {
                    const premio = aposta * 4;
                    u.golds += premio; salvarDB(db);
                    return sock.sendMessage(from, { text: `🏇 *CORRIDA DE CAVALOS*\n\nSeu cavalo #${cavalo} venceu! 🏆\nVocê ganhou *${premio}* 🪙!` }, { quoted: msg });
                }
                u.golds -= aposta; salvarDB(db);
                return sock.sendMessage(from, { text: `🏇 *CORRIDA DE CAVALOS*\n\nVencedor: cavalo #${vencedor}.\nSeu cavalo #${cavalo} perdeu. -*${aposta}* 🪙.` }, { quoted: msg });
            }

            case 'loteria': {
                const numeros = args.map(n => parseInt(n)).filter(n => n >= 1 && n <= 20);
                const unicos = [...new Set(numeros)].slice(0,3);
                if (unicos.length !== 3) return sock.sendMessage(from, { text: '❌ Uso: *!loteria 3 12 19* — escolha 3 números de 1 a 20 (custa 30 🪙).' }, { quoted: msg });
                if ((u.golds || 0) < 30) return sock.sendMessage(from, { text: '❌ Você precisa de 30 🪙 para jogar na loteria.' }, { quoted: msg });
                u.golds -= 30;
                const sorteados = [];
                while (sorteados.length < 3) { const n = Math.floor(Math.random()*20)+1; if (!sorteados.includes(n)) sorteados.push(n); }
                const acertos = unicos.filter(n => sorteados.includes(n)).length;
                let premio = 0;
                if (acertos === 1) premio = 20;
                if (acertos === 2) premio = 150;
                if (acertos === 3) premio = 1000;
                u.golds += premio;
                salvarDB(db);
                return sock.sendMessage(from, { text: `🎟️ *LOTERIA*\n\nSeus números: ${unicos.join(', ')}\nSorteados: ${sorteados.join(', ')}\nAcertos: *${acertos}*\nPrêmio: *${premio}* 🪙` }, { quoted: msg });
            }

            case 'doar': {
                const alvo = obterAlvo(msg);
                const valor = parseInt(args[1] || args[0]);
                if (!alvo || !valor || valor <= 0) return sock.sendMessage(from, { text: '❌ Uso: *!doar @membro 50*' }, { quoted: msg });
                if (alvo === sender) return sock.sendMessage(from, { text: '❌ Você não pode doar para si mesmo.' }, { quoted: msg });
                if ((u.golds || 0) < valor) return sock.sendMessage(from, { text: '❌ Golds insuficientes.' }, { quoted: msg });
                if (!db.usuarios[alvo]) db.usuarios[alvo] = criarUsuarioPadrao();
                u.golds -= valor; db.usuarios[alvo].golds = (db.usuarios[alvo].golds || 0) + valor; salvarDB(db);
                return sock.sendMessage(from, { text: `🤝 @${sender.split('@')[0]} doou *${valor}* 🪙 para @${alvo.split('@')[0]}!`, mentions: [sender, alvo] }, { quoted: msg });
            }

            case 'cassino': {
                const txt = Estilo.menu({
                    emoji: '🎰',
                    titulo: 'Cassino',
                    subtitulo: 'jogos de aposta',
                    secoes: [{ emoji: '🎲', nome: 'JOGOS', itens: [
                        '*!roleta [aposta] [vermelho/preto/nº]*',
                        '*!slots [aposta]*',
                        '*!dados [aposta]*',
                        '*!apostar [aposta]* (dobro ou nada)',
                        '*!crash [aposta]*',
                        '*!cavalo [1-5] [aposta]*',
                        '*!parouimpar [par/impar] [aposta]*',
                        '*!maioroumenor [aposta] [maior/menor]*',
                        '*!loteria [n1] [n2] [n3]* (1-20, custa 30)',
                        '*!raspadinha*',
                        '*!moeda [não é aposta]* / *!caraoucoroa*'
                    ]}],
                    rodapeTexto: 'jogue com responsabilidade (é tudo gold virtual!)'
                });
                return sock.sendMessage(from, { text: txt }, { quoted: msg });
            }

            default:
                break;
        }
    } catch (erro) {
        console.error("Erro interno detectado no economia.js: ", erro);
    }
};

module.exports = economiaModulo;
module.exports.economiaModulo = economiaModulo;
module.exports.default = economiaModulo;
module.exports.TREINOS = TREINOS;
module.exports.processarTreinosHabilidades = processarTreinosHabilidades;
