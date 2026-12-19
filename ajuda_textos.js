module.exports = {
    obterExplicacao: (cmd) => {
        // Entrega 13: guia único da mecânica de treino/habilidades, acessível
        // tanto por !ajuda treino quanto !ajuda habilidades (mesmo texto).
        const guiaTreino = `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⚔️ 「 𝗚𝗨𝗜𝗔: 𝗧𝗥𝗘𝗜𝗡𝗢𝗦 / 𝗛𝗔𝗕𝗜𝗟𝗜𝗗𝗔𝗗𝗘𝗦 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Preparação pro \`!duelo\` — compre um treino na \`!loja\`, espere o tempo passar e ele vira sozinho uma habilidade ativa que te dá vantagem no próximo combate.
🌊 *Como usar:* \`!comprar marujo\`, \`!comprar corsario\` ou \`!comprar kraken\`. Dá pra ter até 3 treinos em andamento ao mesmo tempo.
📊 *Os 3 níveis:*
➔ 🌊 *Marujo* — 1.500 🪙 | 4h de treino | +8% no \`!duelo\`, habilidade ativa por 12h.
➔ ⚓ *Corsário* — 3.500 🪙 | 10h de treino | +15% no \`!duelo\`, habilidade ativa por 24h.
➔ 🐙 *Kraken* — 7.000 🪙 | 20h de treino | +25% no \`!duelo\`, habilidade ativa por 48h.
⚔️ *No combate:* Os bônus de todas as suas habilidades ativas se somam contra os do adversário (chance base 50%), com teto de segurança entre 15% e 85% — treinar ajuda, mas nunca garante vitória.
👉 *Acompanhe tudo:* Treinos em andamento e habilidades ativas (com contagem regressiva) aparecem no seu \`!gold\`.`;


        // Figurinhas com SOM: !s/ e !s+ (e os apelidos !sticker/ e !sticker+).
        const guiaSomProprio = `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔊 「 𝗚𝗨𝗜𝗔: !S/ / !STICKER/ 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Figurinha COM SOM usando o áudio do próprio vídeo (o WhatsApp agora aceita figurinhas que tocam som).
🌊 *Como usar:* Responda a um vídeo curto digitando \`!s/\` (ou envie o vídeo já com essa legenda). O som do vídeo vai junto, dentro da figurinha, alinhado com a imagem (começa e termina junto com ela).
🚨 *Regras:* O vídeo pode ter até *15 segundos* (aceitos). O bot tenta preservar a maior duração possível (até ~10s) dentro do limite de 500KB do WhatsApp. Se ele não tiver áudio, ou for só silêncio, o bot manda a figurinha normal e avisa. Para usar uma *imagem* ou escolher *outro áudio*, use \`!s+\`.
ℹ️ *Bom saber:* O WhatsApp está liberando esse recurso aos poucos — quem ainda não atualizou pode não conseguir ouvir o som.`;

        const guiaSomSeparado = `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔊 「 𝗚𝗨𝗜𝗔: !S+ / !STICKER+ 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Figurinha COM SOM em que *você escolhe o áudio*. Serve para vídeo, imagem ou até uma figurinha que já existe.
🌊 *Como usar:*
➔ 1️⃣ Responda a um vídeo, imagem ou figurinha com \`!s+\` (ou envie o vídeo/imagem já com essa legenda).
➔ 2️⃣ O bot pede o áudio. Mande um áudio ou nota de voz de até 10 segundos.
➔ 3️⃣ Pronto! Ele junta tudo numa figurinha com som.
⏳ *Atenção:* Você tem *2 minutos* para mandar o áudio, e só o áudio de quem pediu conta. Para desistir: \`!s+ cancelar\`.
🎯 *Sincronia:* Em figurinha animada o som começa junto com a imagem e é ajustado à duração real dela — se o áudio for maior, é cortado; se for menor, termina em silêncio. Em figurinha de imagem parada o áudio vai inteiro (até 10 s).
🚨 *Limites:* O áudio vai até 10 segundos e o vídeo pode ter até 15 segundos (o bot tenta manter a maior duração possível dentro do limite de 500KB do WhatsApp). Em grupos com o \`!antimidia\` ligado o áudio é apagado, então o comando não funciona lá.
ℹ️ *Bom saber:* O WhatsApp está liberando esse recurso aos poucos — quem ainda não atualizou pode não conseguir ouvir o som.`;

        // Guias do modo RPG: o conteúdo vive em modulos/rpg/textos.js. Carregado só aqui,
        // dentro de try/catch, pra um erro no RPG nunca derrubar o !ajuda do resto do bot.
        let guiaRpg = null;
        try { guiaRpg = require('./modulos/rpg/textos').textoAjuda(cmd); } catch (e) { console.error('[Ajuda] Erro ao montar guia do RPG:', (e && e.message) || e); }
        if (guiaRpg) return guiaRpg;

        const guias = {
            // 🪙 CATEGORIA: ECONOMIA & JOGOS
            menugold: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🪙 「 𝗚𝗨𝗜𝗔: !MENUGOLD 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O painel com todos os comandos de economia do bot.
🌊 *Como usar?* Só digitar \`!menugold\` pra ver a lista completa de jogos, comandos de banco e loja.`,

            gold: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🪙 「 𝗚𝗨𝗜𝗔: !GOLD 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O raio-X completo da sua vida financeira (e social).
🌊 *Como funciona?* Mostra Golds em mãos, banco, títulos equipados (comprado + especial), energia diária, quem te roubou nas últimas 24h e suas dívidas/empréstimos ativos.
👉 *Dica:* Responda a mensagem de alguém e digite \`!gold\` pra ver o perfil financeiro *dessa pessoa* em vez do seu.
💡 *Dica de Ouro:* Não ande com muito dinheiro em mãos! Use \`!banco\` — mas cuidado, o \`!roubar\` agora também consegue mirar o banco.`,

            trabalhar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔨 「 𝗚𝗨𝗜𝗔: !TRABALHAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O ganha-pão honesto do grupo.
🌊 *Como funciona?* Você limpa a praia virtual, arruma as docas do porto ou faz favores para o chefe *Olden* em troca de uma quantia segura de Golds.
🚨 *Regra Rígida:* Você só tem *5 energias por dia*. Quando gastar tudo, o bot vai te mandar ir descansar. O contador reseta totalmente à meia-noite!`,

            minerar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⛏️ 「 𝗚𝗨𝗜𝗔: !MINERAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O comando dos gananciosos e corajosos.
🌊 *Como funciona?* Você desce até as profundezas de uma caverna virtual perigosa. 
🎲 *O Fator Sorte:* ➔ *60% de chance:* Achar cristais aquáticos raros e explodir de ganhar Golds.
➔ *40% de chance:* Causar um desabamento na mina, quebrar suas picaretas e perder dinheiro pagando o conserto.
⚠️ *Limite:* Máximo de 5 escavações por dia. Use por sua conta e risco!`,

            pescar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎣 「 𝗚𝗨𝗜𝗔: !PESCAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Uma forma tranquila e sem risco de ganhar Golds.
🌊 *Como funciona?* Diferente do \`!minerar\`, pescar nunca faz você perder dinheiro — só ganha, entre 20 e 70 Golds.
🎲 *Bônus raro:* 10% de chance de puxar um Tesouro Raro (200 a 400 Golds)!
⚠️ *Limite:* 5 pescas por dia. O item *Isca Especial* da \`!loja\` turbina os prêmios por 24h.`,

            raspadinha: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎫 「 𝗚𝗨𝗜𝗔: !RASPADINHA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Um bilhete de raspar rápido, na sorte.
🌊 *Como funciona?* Custa 20 Golds na hora. 40% de chance de não ganhar nada, 40% de prêmio pequeno, 15% de prêmio médio e 5% de prêmio grande (até 600 Golds)!
⚠️ *Limite:* 5 raspadinhas por dia.`,

            roleta: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎡 「 𝗚𝗨𝗜𝗔: !ROLETA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A roleta clássica de cassino, adaptada pro grupo.
🌊 *Como usar:* \`!roleta [aposta] [vermelho/preto/número]\`
🎲 *Pagamentos:* Acertar a cor (vermelho/preto) paga o dobro. Acertar o número exato (0 a 36) paga 14x o valor apostado!
🍀 *Dica:* O item *Sorte Grande* da \`!loja\` dá uma segunda chance em caso de derrota.`,

            slots: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎰 「 𝗚𝗨𝗜𝗔: !SLOTS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O caça-níqueis do Leicybot-.
🌊 *Como usar:* \`!slots [aposta]\`
🎲 *Pagamentos:* 3 símbolos 7️⃣ paga 20x, 3 símbolos iguais (qualquer outro) paga 8x, 2 iguais paga 2x.`,

            apostar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎲 「 𝗚𝗨𝗜𝗔: !APOSTAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Dobro ou nada, direto contra a casa.
🌊 *Como usar:* \`!apostar [quantia]\` — 45% de chance de dobrar o valor apostado.`,

            dados: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎲 「 𝗚𝗨𝗜𝗔: !DADOS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Dado contra dado, você contra o bot.
🌊 *Como usar:* \`!dados [aposta]\` — quem tirar o número mais alto (1 a 6) leva o dobro da aposta. Empate devolve o valor apostado.`,

            assaltar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏴‍☠️ 「 𝗚𝗨𝗜𝗔: !ASSALTAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A lei do mais forte (ou do mais sortudo).
🌊 *Como funciona?* Digite \`!assaltar @membro\` (ou responda a mensagem dele) pra tentar roubar até 30% do que o alvo tem na carteira (golds em mãos).
🔥 *Consequências:*
➔ *Sucesso:* Você sai rindo com os Golds do seu amigo.
➔ *Fracasso:* Você tropeça numa onda e perde 15% da sua própria carteira.
❌ *A Maior Furada:* Se o alvo tiver Escudo, o roubo é 100% bloqueado e você toma multa de *300 Golds*. Se o alvo tiver Seguro Parcial, o roubo funciona mas rende só metade.
🎯 *Se você for roubado:* Use \`!revidar\` nas próximas 24h pra tentar se vingar automaticamente do atacante.`,

            roubar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏦🏴‍☠️ 「 𝗚𝗨𝗜𝗔: !ROUBAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A versão de alto risco do \`!assaltar\` — mira o BANCO do alvo, não a carteira.
🌊 *Como usar:* \`!roubar @membro\` (ou responda a mensagem dele).
🔥 *Consequências:* Chance de sucesso de 35% (ou só 20% se o alvo tiver *Cofre Blindado*). Se falhar, você perde 25% da sua própria carteira em fiança.
⚠️ *Requisito:* O alvo precisa ter pelo menos 100 Golds guardados no banco.`,

            revidar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⚔️ 「 𝗚𝗨𝗜𝗔: !REVIDAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O contra-ataque de quem foi roubado.
🌊 *Como funciona?* Só funciona se você foi roubado (via \`!assaltar\` ou \`!roubar\`) nas últimas 24h — ataca automaticamente quem te roubou por último, sem precisar marcar ninguém.
🎲 *Vantagem:* 60% de chance de sucesso (mais alto que o normal, é a vingança!). Cada uso consome 1 registro do seu histórico de roubos.`,

            banco: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏦 「 𝗚𝗨𝗜𝗔: !BANCO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O cofre mais seguro contra assaltos comuns.
🌊 *Como usar:*
➔ \`!banco depositar [quantia]\` - Tira o dinheiro da mão e joga no cofre.
➔ \`!banco sacar [quantia]\` - Retira os fundos para você poder gastar na loja.
🧠 *Visão Estratégica:* O \`!assaltar\` NUNCA pega o que está no banco. Mas atenção: o \`!roubar\` (mais arriscado e raro) consegue mirar o banco diretamente — o item *Cofre Blindado* da loja reduz essa chance.`,

            pagar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💸 「 𝗚𝗨𝗜𝗔: !PAGAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Transferência direta e sem burocracia.
🌊 *Como usar:* \`!pagar @membro [valor]\` (ou responda a mensagem dele) — move Golds da sua carteira pra dele na hora, sem chance de recusa.`,

            emprestar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🤝 「 𝗚𝗨𝗜𝗔: !EMPRESTAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Empréstimo entre membros, sem juros.
🌊 *Como usar:* \`!emprestar @membro [valor]\` (ou responda a mensagem dele).
📋 *Nota:* A dívida fica registrada e aparece pros dois lados no \`!gold\` — mas o bot não cobra automaticamente, o acerto é por confiança entre vocês.`,

            investir: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📈 「 𝗚𝗨𝗜𝗔: !INVESTIR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Renda passiva controlada.
🌊 *Como usar:* \`!investir [quantia]\` trava o valor por 6 horas com 20% de bônus garantido ao resgatar com \`!resgatar\`.
⚠️ *Nota:* Só é possível ter 1 investimento ativo por vez.`,

            resgatar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💰 「 𝗚𝗨𝗜𝗔: !RESGATAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A colheita do \`!investir\`.
🌊 *Como funciona?* Resgata seu investimento ativo assim que o prazo de 6 horas terminar, creditando o valor original + 20% de bônus.`,

            rankgold: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏆 「 𝗚𝗨𝗜𝗔: !RANKGOLD 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O top 10 dos mais ricos do grupo.
🌊 *Como funciona?* Soma Golds em mãos + banco de cada usuário e mostra o ranking dos 10 primeiros colocados.`,

            loja: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏪 「 𝗚𝗨𝗜𝗔: !LOJA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O shopping center do Leicybot-.
🌊 *Como funciona?* Digite \`!loja\` para ver a vitrine completa. Para comprar, use \`!comprar [nome_do_item]\`.
💎 *Tipos de Mercadoria:* Títulos (Lendário/Ouro/Prata, limite de donos por grupo, 1 semana de validade, *só 1 comprado por vez*), itens utilitários: Escudo, Seguro Parcial, Recarga Rápida, Cofre Blindado, Isca Especial e Sorte Grande, e os treinos pro \`!duelo\` (Marujo/Corsário/Kraken — veja \`!ajuda treino\`).
👉 *Nota:* O título especial (concedido pelo dono) é um slot separado e não conta nesse limite de 1.`,

            comprar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🛒 「 𝗚𝗨𝗜𝗔: !COMPRAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O caixa da \`!loja\`.
🌊 *Como usar:* \`!comprar [nome_do_item]\` — funciona para itens utilitários (escudo, seguroparcial, etc), títulos e treinos (marujo, corsario, kraken).
⚠️ *Nota:* Só é possível ter 1 título comprado por vez — venda o atual com \`!vendertitulo\` antes de trocar. Treinos são diferentes: até 3 podem estar em andamento ao mesmo tempo.`,

            vendertitulo: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎭 「 𝗚𝗨𝗜𝗔: !VENDERTITULO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Libera sua vaga de título comprado.
🌊 *Como funciona?* Remove o título que você tem equipado (comprado na loja), liberando espaço pra comprar outro. Não afeta títulos especiais concedidos pelo dono.`,

            apresentacao: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📢 「 𝗚𝗨𝗜𝗔: !APRESENTACAO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Liga/desliga o anúncio automático de título no chat.
🌊 *Como usar:* \`!apresentacao on\` ou \`!apresentacao off\`. Precisa comprar o item na \`!loja\` primeiro.`,

            duelo: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⚔️ 「 𝗚𝗨𝗜𝗔: !DUELO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Resolver as diferenças no soco virtual valendo dinheiro!
🌊 *Como usar:* \`!duelo @membro [valor_da_aposta]\` (ou responda a mensagem dele).
🤖 *O Combate:* Chance base de 50% pra cada lado, ajustada pelos bônus das habilidades ativas de cada um (veja \`!ajuda treino\`) — teto de segurança entre 15% e 85%, então ninguém vira imbatível só por treinar. O vencedor leva todos os Golds da aposta e o perdedor sai machucado e falido.
⚠️ *Requisito:* Ambos os brigões precisam ter a quantia da aposta em mãos para o duelo começar.`,

            treino: guiaTreino,
            habilidades: guiaTreino,

            casar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💍 「 𝗚𝗨𝗜𝗔: !CASAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O início do matrimônio virtual no chat.
🌊 *Como usar:* \`!casar @membro\` (ou responda a mensagem dele) para se ajoelhar e propor união oficial ao alvo.
📌 *Nota:* O alvo precisa aceitar usando o comando \`!aceitar\` para que o casamento seja formalizado sob as bençãos de Olden.`,

            aceitar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
✅ 「 𝗚𝗨𝗜𝗔: !ACEITAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O comando do "Sim" definitivo.
🌊 *Como funciona?* Consuma o pedido de casamento pendente enviado por algum membro apaixonado. O banco de dados salva o vínculo e anuncia a união de vocês no grupo.`,

            divorciar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💔 「 𝗚𝗨𝗜𝗔: !DIVORCIAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O tribunal de partilha de bens e solteirice.
🌊 *Como funciona?* Rompe instantaneamente o casamento virtual ativo, deixando ambos os perfis livres e solteiros novamente no banco de dados.`,

            // 🛡️ CATEGORIA: MODERAÇÃO & SEGURANÇA (ADMINISTRADORES)
            ban: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔨 「 𝗚𝗨𝗜𝗔: !BAN / !KICK 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O martelo da justiça da moderação.
🌊 *Como usar:* \`!ban @membro\` ou \`!kick @membro\` (ou responda a mensagem dele) em resposta a uma infração.
🚨 *Requisito:* O executor precisa ser ADM e o bot também precisa possuir privilégios administrativos no grupo para remover o infrator.`,

            kick: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔨 「 𝗚𝗨𝗜𝗔: !KICK 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Remoção imediata de membros (mesma função do comando \`!ban\`).`,

            promover: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
✨ 「 𝗚𝗨𝗜𝗔: !PROMOVER 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Concessão de cargos administrativos.
🌊 *Como usar:* \`!promover @membro\` (ou responda a mensagem dele) para tornar o usuário selecionado um novo Administrador oficial do grupo.`,

            rebaixar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📉 「 𝗚𝗨𝗜𝗔: !REBAIXAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Destituição de cargo administrativo.
🌊 *Como usar:* \`!rebaixar @membro\` (ou responda a mensagem dele) para retirar as credenciais e privilégios de ADM de um integrante, voltando-o a membro comum.`,

            antilink: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🛡️ 「 𝗚𝗨𝗜𝗔: !ANTILINK 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Filtro de links comuns de sites ou redes externas.
🌊 *Como usar:* \`!antilink on\` ou \`!antilink off\`. Quando ligado, mensagens contendo links comuns de internet enviados por não-adms serão apagadas de forma automática pelo robô.`,

            antilink2: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🛡️ 「 𝗚𝗨𝗜𝗔: !ANTILINK2 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A barreira definitiva de segurança (Modo Hard-Ban).
🌊 *Como funciona?* Exclusivo para Administradores. Quando ativado via \`!antilink2 on\`, qualquer link de convite enviado por membros comuns resultará no apagamento imediato da mensagem e no **BANIMENTO AUTOMÁTICO** do infrator, sem choro e sem segunda chance.`,

            antimidia: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📵 「 𝗚𝗨𝗜𝗔: !ANTIMIDIA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Bloqueio de imagem/vídeo/áudio/figurinha/documento enviados por não-adms.
🌊 *Como usar:* \`!antimidia on\` ou \`!antimidia off\`. Mensagens de texto continuam liberadas normalmente.`,

            antipalavra: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🚫 「 𝗚𝗨𝗜𝗔: !ANTIPALAVRA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Lista negra de palavras do grupo.
🌊 *Como usar:*
➔ \`!antipalavra add [palavra]\` - adiciona à lista negra
➔ \`!antipalavra rem [palavra]\` - remove da lista
➔ \`!antipalavra list\` - mostra a lista atual
🌊 Mensagens de não-adms contendo qualquer palavra da lista são apagadas automaticamente.`,

            antiflood: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🚨 「 𝗚𝗨𝗜𝗔: !ANTIFLOOD 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Limitador de mensagens em sequência.
🌊 *Como usar:* \`!antiflood [mensagens] [segundos]\` Ex: \`!antiflood 5 10\` — quem mandar mais de 5 mensagens em 10 segundos é silenciado automaticamente por 5 minutos. Use \`!antiflood off\` pra desativar.`,

            modolento: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🐌 「 𝗚𝗨𝗜𝗔: !MODOLENTO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Modo lento — 1 mensagem a cada X segundos por pessoa.
🌊 *Como usar:* \`!modolento [segundos]\`. Use \`!modolento off\` pra desativar.`,

            mutar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔇 「 𝗚𝗨𝗜𝗔: !MUTAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Silenciamento temporário de um membro.
🌊 *Como usar:* \`!mutar @membro [minutos]\` (ou responda a mensagem dele).
⚠️ *Nota:* O membro consegue digitar normalmente, mas as mensagens dele são apagadas automaticamente enquanto o mute estiver ativo. Precisa do bot ser ADM pra funcionar de verdade.`,

            fechar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔒 「 𝗚𝗨𝗜𝗔: !FECHAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Fechamento TEMPORIZADO do grupo — diferente do \`!grupo fechar\`, que não tem prazo definido.
🌊 *Como usar:* \`!fechar [segundos]\`. O chat reabre sozinho quando o tempo passar, na primeira mensagem depois do prazo.
⚠️ *Requisito:* O bot precisa ser administrador do grupo.`,

            grupo: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔒 「 𝗚𝗨𝗜𝗔: !GRUPO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Gerenciador de permissões de escrita do chat, sem prazo definido.
🌊 *Como usar:*
➔ \`!grupo fechar\` - Apenas administradores podem enviar mensagens.
➔ \`!grupo abrir\` - Todos os integrantes voltam a interagir livremente.
👉 *Nota:* Pra fechar só por um tempo determinado (que reabre sozinho), use \`!fechar [segundos]\`.`,

            bloquearcmd: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🚫 「 𝗚𝗨𝗜𝗔: !BLOQUEARCMD 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Bloqueio de comando específico, só nesse grupo.
🌊 *Como usar:* \`!bloquearcmd [comando]\`. Manda de novo o mesmo comando pra desbloquear (funciona como um interruptor).`,

            inativos: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
😴 「 𝗚𝗨𝗜𝗔: !INATIVOS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Detector de membros sumidos.
🌊 *Como usar:*
➔ \`!inativos [dias]\` - lista quem não interage há X dias (padrão: 7)
➔ \`!inativos [dias] remover confirmar\` - remove todo mundo da lista (exige a palavra "confirmar", é irreversível!)`,

            config: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⚙️ 「 𝗚𝗨𝗜𝗔: !CONFIG 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Raio-X das configurações do grupo.
🌊 *Como funciona?* Mostra de uma vez só o status de todos os sistemas de moderação ativos (antilink, antiflood, modo lento, palavras bloqueadas, etc).`,

            limparmsg: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🧹 「 𝗚𝗨𝗜𝗔: !LIMPARMSG 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Apagador de mensagens recentes de alguém.
🌊 *Como usar:* \`!limparmsg @membro\` (ou responda a mensagem dele).
⚠️ *Limitação:* Só apaga mensagens enviadas depois que o bot ligou pela última vez (até 15 por pessoa) — não recupera histórico antigo de antes disso.`,

            fakes: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🌐 「 𝗚𝗨𝗜𝗔: !FAKES 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O detector de números estrangeiros invasores.
🌊 *Como funciona?* Ativado pelos ADMs via \`!fakes on\`. O bot monitora a entrada do grupo. Se entrar qualquer número com código de país (DDI) diferente do configurado padrão nacional, o robô executa a expulsão imediata.`,

            limpar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🧹 「 𝗚𝗨𝗜𝗔: !LIMPAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Ocultação rápida do fluxo de mensagens anterior.
🌊 *Como funciona?* Envia uma sequência maciça de blocos em branco invisíveis para empurrar o histórico de chat para cima, limpando o campo de visão visual das telas dos celulares.`,

            marcar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📣 「 𝗚𝗨𝗜𝗔: !MARCAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Menção em massa (Marcar Todos).
🌊 *Como usar:* \`!marcar [texto do aviso]\` para notificar e citar de uma vez só todos os participantes do grupo para avisos urgentes.`,

            adms: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⚡ 「 𝗚𝗨𝗜𝗔: !ADMS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Botão de emergência de chamado técnico.
🌊 *Como funciona?* Menciona em formato de alerta toda a equipe de administradores ativa do grupo. Use para relatar invasões ou brigas.`,

            setregras: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📝 「 𝗚𝗨𝗜𝗔: !SETREGRAS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Configurador do estatuto interno do grupo.
🌊 *Como usar:* \`!setregras [texto das regras aqui]\`. Salva as normas diretamente no banco de dados específico daquele chat.`,

            regras: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📜 「 𝗚𝗨𝗜𝗔: !REGRAS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Exibição das normas da casa.
🌊 *Como funciona?* Puxa e formata em uma moldura estilizada o texto configurado previamente pelo comando \`!setregras\`.`,

            atividade: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📊 「 𝗚𝗨𝗜𝗔: !ATIVIDADE 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Painel estatístico de mensagens enviadas.
🌊 *Como funciona?* Exibe em tempo real o ranking top 15 dos usuários locais mais falantes e ativos no contador do bot.`,

            online: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🟢 「 𝗚𝗨𝗜𝗔: !ONLINE 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Painel de presença verificada.
🌊 *Como funciona?* Lista os membros que interagiram recentemente e possuem logs de mensagens recentes ativos no escopo do bot.`,

            // 👑 CATEGORIA: PAINEL DO DONO
            ping: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏓 「 𝗚𝗨𝗜𝗔: !PING 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Diagnóstico rápido do servidor.
🌊 *Como funciona?* Mostra uptime, uso de RAM e carga de CPU de onde o bot está rodando.`,

            backup: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📦 「 𝗚𝗨𝗜𝗔: !BACKUP 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Cópia de segurança manual.
🌊 *Como funciona?* Envia o database.json atual no privado do dono, como documento.`,

            zipbot: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🗜️ 「 𝗚𝗨𝗜𝗔: !ZIPBOT 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O bot inteiro num arquivo só.
🌊 *Como funciona?* Envia no privado do dono um .zip com todo o código do bot e o database.json de agora. Não inclui node_modules, a sessão do WhatsApp (auth_info) nem o cookies.txt, por segurança.`,

            listagrupos: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📋 「 𝗚𝗨𝗜𝗔: !LISTAGRUPOS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Inventário de grupos.
🌊 *Como funciona?* Lista todos os grupos onde o bot está presente, com nome e quantidade de membros.`,

            estatisticas: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📊 「 𝗚𝗨𝗜𝗔: !ESTATISTICAS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Números gerais do bot.
🌊 *Como funciona?* Mostra total de usuários, grupos, Golds em circulação e uptime, tudo de uma vez.`,

            migrarv2: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔧 「 𝗚𝗨𝗜𝗔: !MIGRARV2 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O comando de virada de chave da atualização v2.
🌊 *Como funciona?* Zera os Golds em mãos de todo mundo e migra os títulos antigos pro novo formato de slot único.
🚨 *ATENÇÃO:* Rode isso *só uma vez*, logo depois de colocar os arquivos novos no ar. Rodar de novo zera os Golds outra vez!`,

            // 🎵 CATEGORIA: MÍDIAS, BUSCAS & BRINCADEIRAS
            sticker: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🖼️ 「 𝗚𝗨Ｉ𝗔: !STICKER 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A fábrica oficial de figurinhas do grupo (atalho: \`!s\`).
🌊 *Como funciona?* Envie uma imagem ou um vídeo curto, ou responda/marque uma mídia digitando \`!sticker\`.
🚨 *LIMITE:* Vídeos de até *15 segundos* são aceitos. O bot tenta preservar a maior duração possível (até ~10s) dentro do limite de 500KB do WhatsApp, reduzindo fps/qualidade antes de cortar tempo.
🔊 *Quer som na figurinha?* Use \`!s/\` (áudio do próprio vídeo) ou \`!s+\` (você escolhe o áudio). Veja \`!ajuda s/\` e \`!ajuda s+\`.`,

            s: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🖼️ 「 𝗚𝗨𝗜𝗔: !S 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Atalho direto e rápido para o comando \`!sticker\`.
🔊 *Com som:* \`!s/\` usa o áudio do vídeo e \`!s+\` deixa você escolher o áudio. Veja \`!ajuda s/\` e \`!ajuda s+\`.`,

            's-': `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🖼️ 「 𝗚𝗨𝗜𝗔: !S- / !STICKER- 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A mesma fábrica de figurinhas, mas com legenda.
🌊 *Como usar:* Responda uma imagem ou vídeo digitando \`!s- texto aqui\`. O texto é desenhado na própria figurinha. Sem o traço e sem texto, use só \`!s\` para a figurinha normal.`,

            's/': guiaSomProprio,
            'sticker/': guiaSomProprio,
            's+': guiaSomSeparado,
            'sticker+': guiaSomSeparado,

            attp: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🌈 「 𝗚𝗨𝗜𝗔: !ATTP 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Figurinha animada com texto oscilando em cores (estilo LED).
🌊 *Como usar:* \`!attp texto aqui\`. Não precisa responder nada, o bot gera a figurinha do zero.`,

            copiarsticker: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🖼️ 「 𝗚𝗨𝗜𝗔: !COPIARSTICKER 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Extrator de imagens de figurinhas.
🌊 *Como usar:* Responda/marque uma figurinha estática digitando \`!copiarsticker\`. O bot fará o download do arquivo WebP e reverterá de volta para uma imagem JPG comum.`,

            beijar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💋 「 𝗚𝗨𝗜𝗔: !BEIJAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Ação social cômica de carinho.
🌊 *Como usar:* \`!beijar @membro\` (ou responda a mensagem dele). Adiciona +1 beijo ao contador de estatísticas do alvo e exibe uma narrativa engraçada no chat.`,

            bater: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💥 「 𝗚𝗨𝗜𝗔: !BATER 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Ação social cômica de combate físico simulado.
🌊 *Como usar:* \`!bater @membro\` (ou responda a mensagem dele) para aplicar um golpe fictício humorístico no integrante marcado.`,

            abracar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🫂 「 𝗚𝗨𝗜𝗔: !ABRACAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Ação social cômica de afeto e amizade.
🌊 *Como usar:* \`!abracar @membro\` (ou responda a mensagem dele). Incrementa o ranking interno de abraços recebidos pelo usuário alvo.`,

            gado: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🐂 「 𝗚𝗨𝗜𝗔: !GADO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O medidor de sem-vergonhice amorosa.
🌊 *Como funciona?* Digite \`!gado\` e o algoritmo super avançado (e altamente irônico) vai ler o nível de paixão boba do seu perfil, dando uma nota de 0% a 100% acompanhada de um veredito engraçado. Perfeito para zoar os amigos apaixonados do grupo.`,

            gostoso: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔥 「 𝗚𝗨𝗜𝗔: !GOSTOSO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Avaliador automatizado de latência estética.
🌊 *Como funciona?* Mede em porcentagem de 0% a 100% o nível de beleza do usuário emissor, gerando vereditos humorísticos ideais para descontração.`,

            anime: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🍥 「 𝗚𝗨𝗜𝗔: !ANIME 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Buscador de fichas de animações japonesas.
🌊 *Como usar:* \`!anime [nome do anime]\` para extrair informações fundamentais, notas de avaliação global e a sinopse técnica da obra informada.`,

            clima: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
☀️ 「 𝗚𝗨𝗜𝗔: !CLIMA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Consulta meteorológica rápida.
🌊 *Como usar:* \`!clima [nome da cidade]\` para verificar as condições climáticas locais atuais, sensações térmicas e vento costeiro estimado.`,

            google: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔍 「 𝗚𝗨𝗜𝗔: !GOOGLE 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Motor de indexação rápida.
🌊 *Como usar:* \`!google [termo de busca]\` para receber os links diretos oficiais de indexação correspondentes à palavra informada.`,

            curiosidade: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🧠 「 𝗚𝗨𝗜𝗔: !CURIOSIDADE 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O sistema de enciclopédia cultural do bot.
🌊 *Como funciona?* Digite \`!curiosidade\` para um fato aleatório ou filtre usando as barras de subcategorias estritas!
👉 *Filtros Disponíveis:* ➔ \`!curiosidade/animes\`
➔ \`!curiosidade/games\`
➔ \`!curiosidade/ciencia\`
➔ \`!curiosidade/arte\`
➔ \`!curiosidade/filmes\`
➔ \`!curiosidade/historia\`
➔ \`!curiosidade/tecnologia\`
➔ \`!curiosidade/natureza\`
➔ \`!curiosidade/sports\``,

            // 🆕 CATEGORIA: NOVOS COMANDOS DE MÍDIA (Entrega 7)
            tomp3: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎧 「 𝗚𝗨𝗜𝗔: !TOMP3 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Extrator de áudio (atalho: \`!toaudio\`).
🌊 *Como usar?* Responda a um vídeo, uma nota de voz ou uma figurinha digitando \`!tomp3\`. O bot converte a trilha sonora em MP3 e devolve como áudio.`,

            brat: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🍏 「 𝗚𝗨𝗜𝗔: !BRAT 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Figurinha no estilo da capa do álbum Brat.
🌊 *Como usar?* \`!brat texto aqui\`. Gera uma figurinha com fundo verde-limão e o texto em preto, sem precisar responder nada.`,

            meme: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
😂 「 𝗚𝗨𝗜𝗔: !MEME 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Gerador clássico de memes com texto em cima e embaixo.
🌊 *Como usar?* Responda uma imagem digitando \`!meme texto de cima | texto de baixo\`. Pode usar só um lado — sem o \`|\`, o texto todo vai embaixo.`,

            emojimix: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎭 「 𝗚𝗨𝗜𝗔: !EMOJIMIX 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Mistura dois emojis num só, ao estilo Emoji Kitchen do Google.
🌊 *Como usar?* \`!emojimix 😂+😭\` (dois emojis separados por +). Nem toda combinação existe — se não achar, tenta outra dupla.`,

            traduzir: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🌐 「 𝗚𝗨𝗜𝗔: !TRADUZIR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Tradutor rápido de texto.
🌊 *Como usar?* \`!traduzir [idioma] [texto]\`, ex: \`!traduzir en Bom dia\`. Use o código do idioma de destino (en, es, fr...). Sem origem informada, assume português (ou inglês, se o destino já for português).`,

            tiktok: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎬 「 𝗚𝗨𝗜𝗔: !TIKTOK 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Baixador de vídeos do TikTok.
🌊 *Como usar?* \`!tiktok [link]\`, colando o link direto do vídeo público que deseja baixar.`,

            instagram: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📸 「 𝗚𝗨𝗜𝗔: !INSTAGRAM 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Baixador de vídeos/reels do Instagram.
🌊 *Como usar?* \`!instagram [link]\`, colando o link direto da publicação pública que deseja baixar.`,

            ocr: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
📄 「 𝗚𝗨𝗜𝗔: !OCR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Leitor de texto dentro de imagens.
🌊 *Como usar?* Responda a uma imagem digitando \`!ocr\`. O bot extrai qualquer texto legível que encontrar nela.`,

            // 🎮 CATEGORIA: JOGOS EM GRUPO (Entrega 8)
            forca: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎪 「 𝗚𝗨𝗜𝗔: !FORCA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O clássico jogo da forca, jogado com o grupo inteiro.
🌊 *Como usar:* \`!forca\` sorteia uma palavra secreta. Use \`!chutar [letra]\` (ou a palavra inteira) para tentar adivinhar.
📌 *Nota:* Só uma rodada por vez, por grupo. \`!desistirforca\` encerra e revela a palavra. A recompensa em Gold escala com o tamanho da palavra e o número de erros.`,

            chutar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔤 「 𝗚𝗨𝗜𝗔: !CHUTAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O palpite da rodada de forca ativa.
🌊 *Como usar:* \`!chutar [letra]\` para uma letra só, ou \`!chutar [palavra]\` para arriscar a palavra inteira de uma vez. Precisa ter uma \`!forca\` ativa no grupo.`,

            desistirforca: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏳️ 「 𝗚𝗨𝗜𝗔: !DESISTIRFORCA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Encerra a rodada de forca ativa antes da hora.
🌊 *Como funciona?* Cancela o jogo e revela a palavra secreta pro grupo, sem distribuir Gold.`,

            jogodavelha: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
❌⭕ 「 𝗚𝗨𝗜𝗔: !JOGODAVELHA ⭕❌ 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O tradicional jogo da velha, você contra outro membro do grupo.
🌊 *Como usar:* \`!jogodavelha @membro\` (ou responda a mensagem dele) para desafiar. O alvo precisa digitar \`!aceitarvelha\` para começar a partida.
📌 *Nota:* Depois de aceito, joguem com \`!jogar [1-9]\` alternando os turnos. \`!desistirvelha\` encerra a qualquer momento.`,

            aceitarvelha: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
✅ 「 𝗚𝗨𝗜𝗔: !ACEITARVELHA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Confirma um desafio pendente de jogo da velha.
🌊 *Como funciona?* Só quem foi desafiado pode usar. Depois de aceitar, o desafiante (❌) começa jogando com \`!jogar [1-9]\`.`,

            jogar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎯 「 𝗚𝗨𝗜𝗔: !JOGAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* A jogada do jogo da velha em andamento.
🌊 *Como usar:* \`!jogar [1-9]\`, escolhendo a posição livre do tabuleiro (numerado da esquerda pra direita, de cima pra baixo). Só funciona na sua vez.`,

            desistirvelha: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🏳️ 「 𝗚𝗨𝗜𝗔: !DESISTIRVELHA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Encerra o jogo da velha ativo, seja um desafio pendente ou uma partida em andamento.
🌊 *Como funciona?* Só o desafiante ou o desafiado podem usar. Não distribui Gold pra ninguém.`,

            ppt: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🪨📄✂️ 「 𝗚𝗨𝗜𝗔: !PPT ✂️📄🪨 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Pedra, Papel e Tesoura contra o próprio bot.
🌊 *Como usar:* \`!ppt pedra\`, \`!ppt papel\` ou \`!ppt tesoura\`. Resolve na hora — vencendo o bot, você ganha Gold.`,

            verdadeoudesafio: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎯 「 𝗚𝗨𝗜𝗔: !VERDADEOUDESAFIO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O clássico Verdade ou Desafio, sorteado pelo bot.
🌊 *Como usar:* \`!verdadeoudesafio\` sorteia pra você mesmo, ou \`!verdadeoudesafio @membro\` sorteia pra outra pessoa. Ganha Gold só por participar.`,

            emojicharada: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎭 「 𝗚𝗨𝗜𝗔: !EMOJICHARADA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Adivinhe o filme/expressão a partir de uma sequência de emojis.
🌊 *Como usar:* \`!emojicharada\` sorteia a charada. Pra responder, digite a resposta direto no chat (sem !) — quem acertar primeiro leva o Gold.`,

            quiz: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🧠 「 𝗚𝗨𝗜𝗔: !QUIZ 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Perguntas de conhecimentos gerais valendo Gold.
🌊 *Como usar:* \`!quiz\` sorteia a pergunta. Pra responder, digite a resposta direto no chat (sem !) — quem acertar primeiro leva o Gold.`,

            palavraencadeada: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⛓️ 「 𝗚𝗨𝗜𝗔: !PALAVRAENCADEADA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Corrente de palavras em grupo — cada palavra nova precisa começar com a última letra da anterior.
🌊 *Como usar:* \`!palavraencadeada\` sorteia a palavra inicial. Depois, é só mandar palavras soltas no chat (sem !) continuando a corrente — cada uma válida rende Gold. Digite \`!palavraencadeada\` de novo para encerrar.`,

            simon: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎯 「 𝗚𝗨𝗜𝗔: !SIMON 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Jogo de memória: decore uma sequência de cores e repita na ordem certa.
🌊 *Como usar:* \`!simon\` mostra a sequência da rodada 1. Responda com os nomes das cores separados por espaço (ex: \`vermelho verde azul\`) direto no chat, sem !. Acertando, a próxima rodada vem com uma cor a mais; errando, o jogo acaba — mas o Gold das rodadas já vencidas fica garantido.`,

            adivinhanumero: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔢 「 𝗚𝗨𝗜𝗔: !ADIVINHANUMERO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O bot pensa num número entre 1 e 100 e o grupo tenta adivinhar.
🌊 *Como usar:* \`!adivinhanumero\` inicia a rodada. Pra chutar, é só mandar o número solto no chat (sem !) — o bot avisa se é "maior" ou "menor" até alguém acertar. Quanto menos tentativas até acertar, mais Gold pra quem acertou.`,

            anagrama: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🔀 「 𝗚𝗨𝗜𝗔: !ANAGRAMA 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Uma palavra embaralhada que o grupo precisa desvendar.
🌊 *Como usar:* \`!anagrama\` sorteia e mostra a palavra embaralhada. Pra responder, digite a palavra correta direto no chat (sem !) — a recompensa em Gold escala com o tamanho da palavra.`,

            digitacao: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⌨️ 「 𝗚𝗨𝗜𝗔: !DIGITACAO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Corrida de digitação — quem digitar a frase certo primeiro, ganha.
🌊 *Como usar:* \`!digitacao\` sorteia e mostra a frase. Digite ela exatamente igual, direto no chat (sem !) — vale só a primeira resposta certa, e quanto mais rápido você for, mais Gold ganha.`,

            topbeijos: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💋 「 𝗚𝗨𝗜𝗔: !TOPBEIJOS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O ranking de quem mais recebeu beijos no bot (contagem global, não só deste grupo).
🌊 *Como usar?* Só digitar \`!topbeijos\` — mostra os 5 primeiros colocados.`,

            topabracos: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🫂 「 𝗚𝗨𝗜𝗔: !TOPABRACOS 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O ranking de quem mais recebeu abraços no bot (contagem global, não só deste grupo).
🌊 *Como usar?* Só digitar \`!topabracos\` — mostra os 5 primeiros colocados.`,

            casaldomes: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💑 「 𝗚𝗨𝗜𝗔: !CASALDOMES 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* O casal virtual (casados via !casar/!aceitar) com mais carinho somado no momento.
🌊 *Como funciona?* Soma os beijos e abraços dos dois membros de cada casal e mostra o par com a maior pontuação. Não é um recorte de calendário — é "o casal mais afetuoso agora".`,

            infiltrado: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🛰️ 「 𝗚𝗨𝗜𝗔: !INFILTRADO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Jogo social de dedução (estilo Among Us). A IA *Leicy* comanda a nave. 3 a 5 impostores são sorteados em segredo; o resto é tripulação com cargos.
🌊 *Lobby:* \`!infiltrado criar\`, \`!infiltrado entrar\`, \`!infiltrado iniciar [1-3]\` (mín. 7).
🎭 *Ação livre:* \`!inf <o que você faz>\` (grupo ou PV). A Leicy interpreta.
Ex.: \`!inf vou ao armazém pegar comida e cozinhar na cafeteria\`
Ex.: \`!inf vou à elétrica reparar as luzes\`
🧑‍🚀 *Necessidades:* vida, fome, sede e energia. Coma, beba, descanse e trate-se com \`!inf\`.
🕵️ *Impostores:* recebem missões secretas no PV ("A Sombra"). Façam sabotagens/mortes/armadilhas pelo *PV* com \`!inf\` para não se entregar; no grupo só aparece a consequência.
🗳️ *Acusações:* \`!infiltrado acusar @alvo [motivo]\` abre assembleia; vote com \`!infiltrado votar @alvo\` ou \`!infiltrado votar pular\`. 3 acusações erradas expulsam o acusador.
⚖️ *Janela obrigatória:* no meio da viagem todos os vivos precisam acusar alguém.
📊 \`!infiltrado status\` / \`!infiltrado papel\`.`,
            inf: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🎭 「 𝗚𝗨𝗜𝗔: !INF 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Comando de ação livre do jogo \`!infiltrado\`. Você descreve o que faz e a Leicy interpreta.
🌊 *Exemplos:* \`!inf vou à cafeteria comer\`, \`!inf beber água\`, \`!inf dormir na enfermaria\`, \`!inf ir à elétrica reparar as luzes\`, \`!inf verificar os propulsores na navegação\`.
🕵️ *Impostores:* use \`!inf\` no *PV do bot* para ações secretas (sabotagem, armadilha, eliminação, missão da Sombra). O grupo verá só a consequência.
📌 Funciona no grupo e no PV (durante uma partida ativa).`,

            acusar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🚨 「 𝗚𝗨𝗜𝗔: !ACUSAR / !REUNIAO 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Convoca uma assembleia de emergência no \`!infiltrado\`, acusando alguém de ser impostor.
🌊 *Como usar:* \`!infiltrado acusar @alvo [motivo]\` (ou \`!acusar @alvo\`). Todos os vivos votam com \`!infiltrado votar @alvo\` ou \`!infiltrado votar pular\`.
📌 *Nota:* Se o acusado for inocente, quem acusou ganha 1 marca. Na 3ª marca, o acusador é expulso. A comunicação sabotada impede novas assembleias.`,

            votar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
🗳️ 「 𝗚𝗨𝗜𝗔: !VOTAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Registra seu voto na assembleia ativa do \`!infiltrado\`.
🌊 *Como usar:* \`!infiltrado votar @acusado\` para expulsar, ou \`!infiltrado votar pular\` para não expulsar ninguém. Só jogadores vivos votam; a votação fecha em 10 minutos ou quando todos votarem.`,

            sabotar: `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
⚙️ 「 𝗚𝗨𝗜𝗔: !SABOTAR 」
∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
💧 *O que é?* Ação secreta dos impostores do \`!infiltrado\`.
🌊 *Como usar:* \`!infiltrado sabotar oxigenio\`, \`reator\`, \`comunicacao\`, \`luzes\`, \`portas\` ou \`gravidade\` (ou \`aleatorio\`). A nave perde integridade a cada 30 min até alguém reparar com \`!infiltrado reparar <sistema>\`.
📌 *Nota:* Cooldown de 2h e limite de 4 sabotagens por impostor. A tripulação vê o sistema quebrado, mas nunca quem sabotou.`
        };

        if (guias[cmd]) return guias[cmd];

        // Fallback automático para comandos novos (expansão 300)
        const extras = {
            menuutil: { t: 'UTILIDADES', e: '🧰', d: 'Abre o menu de utilidades (contas, textos, consultas, lembretes).', u: '!menuutil' },
            calc: { t: 'CALC', e: '🧮', d: 'Calculadora rápida.', u: '!calc 2+2*5' },
            imc: { t: 'IMC', e: '⚖️', d: 'Calcula seu IMC.', u: '!imc 70 1.75' },
            porcentagem: { t: 'PORCENTAGEM', e: '📐', d: 'Calcula porcentagem.', u: '!porcentagem 20 de 150' },
            regra3: { t: 'REGRA DE 3', e: '📏', d: 'Regra de três simples.', u: '!regra3 2 10 5' },
            converter: { t: 'CONVERTER', e: '🔁', d: 'Converte unidades (km/m/cm, kg/g/lb, etc).', u: '!converter 10 km m' },
            temperatura: { t: 'TEMPERATURA', e: '🌡️', d: 'Converte C/F/K.', u: '!temperatura 30 C' },
            cep: { t: 'CEP', e: '📮', d: 'Consulta endereço pelo CEP (Brasil).', u: '!cep 01001000' },
            ddd: { t: 'DDD', e: '📞', d: 'Consulta DDD (Brasil).', u: '!ddd 11' },
            ip: { t: 'IP', e: '🌐', d: 'Consulta info de IP/domínio.', u: '!ip 8.8.8.8' },
            binario: { t: 'BINARIO', e: '🔢', d: 'Converte número para binário.', u: '!binario 42' },
            decimal: { t: 'DECIMAL', e: '🔢', d: 'Converte binário para decimal.', u: '!decimal 101010' },
            hexadecimal: { t: 'HEXADECIMAL', e: '🔢', d: 'Converte número para hexadecimal.', u: '!hexadecimal 255' },
            romano: { t: 'ROMANO', e: '🏛️', d: 'Converte número para romano (1-3999).', u: '!romano 2026' },
            base64: { t: 'BASE64', e: '🔐', d: 'Codifica texto em Base64.', u: '!base64 ola mundo' },
            base64dec: { t: 'BASE64 DEC', e: '🔓', d: 'Decodifica Base64.', u: '!base64dec b2xh' },
            hash: { t: 'HASH', e: '#️⃣', d: 'Gera SHA-256 de um texto.', u: '!hash minha senha' },
            senha: { t: 'SENHA', e: '🔑', d: 'Gera uma senha aleatória.', u: '!senha 16' },
            uuid: { t: 'UUID', e: '🆔', d: 'Gera um UUID aleatório.', u: '!uuid' },
            aleatorio: { t: 'ALEATORIO', e: '🎲', d: 'Número aleatório entre min e max.', u: '!aleatorio 1 100' },
            escolher: { t: 'ESCOLHER', e: '🤔', d: 'Escolhe uma opção pra você.', u: '!escolher pizza | sushi | burger' },
            caraoucoroa: { t: 'CARA OU COROA', e: '🪙', d: 'Joga cara ou coroa.', u: '!caraoucoroa' },
            dado: { t: 'DADO', e: '🎲', d: 'Rola um dado (padrão 6 lados).', u: '!dado 20' },
            contagem: { t: 'CONTAGEM', e: '📅', d: 'Conta dias até/desde uma data.', u: '!contagem 25/12/2026' },
            maiusculo: { t: 'MAIUSCULO', e: '🔤', d: 'Converte texto para MAIÚSCULAS.', u: '!maiusculo texto' },
            minusculo: { t: 'MINUSCULO', e: '🔤', d: 'Converte texto para minúsculas.', u: '!minusculo TEXTO' },
            inverter: { t: 'INVERTER', e: '🔀', d: 'Inverte um texto.', u: '!inverter abc' },
            contartexto: { t: 'CONTAR TEXTO', e: '📝', d: 'Conta caracteres, palavras e linhas.', u: '!contartexto seu texto' },
            embaralhar: { t: 'EMBARALHAR', e: '🔀', d: 'Embaralha as letras do texto.', u: '!embaralhar palavra' },
            semacento: { t: 'SEM ACENTO', e: '🔤', d: 'Remove acentos do texto.', u: '!semacento ação' },
            repetir: { t: 'REPETIR', e: '🔁', d: 'Repete um texto N vezes (máx 20).', u: '!repetir 3 oi' },
            hora: { t: 'HORA', e: '🕐', d: 'Mostra a hora atual.', u: '!hora' },
            data: { t: 'DATA', e: '📅', d: 'Mostra a data atual.', u: '!data' },
            timestamp: { t: 'TIMESTAMP', e: '⏱️', d: 'Mostra o timestamp atual.', u: '!timestamp' },
            lembrete: { t: 'LEMBRETE', e: '⏰', d: 'Cria um lembrete (avisa no chat).', u: '!lembrete 10m tomar água' },
            lembretes: { t: 'LEMBRETES', e: '📋', d: 'Lista seus lembretes ativos.', u: '!lembretes' },
            cancelarlembrete: { t: 'CANCELAR LEMBRETE', e: '🗑️', d: 'Cancela um lembrete pelo número.', u: '!cancelarlembrete 1' },
            afk: { t: 'AFK', e: '💤', d: 'Marca você como ausente; quem te marcar será avisado.', u: '!afk dormindo' },
            voltar: { t: 'VOLTAR', e: '👋', d: 'Remove seu status AFK.', u: '!voltar' },
            moeda: { t: 'MOEDA', e: '💱', d: 'Converte moedas (taxa de referência).', u: '!moeda 10 USD BRL' },
            versao: { t: 'VERSAO', e: '🤖', d: 'Mostra a versão do bot.', u: '!versao' },
            totalcomandos: { t: 'TOTAL COMANDOS', e: '📊', d: 'Mostra quantos comandos o bot tem.', u: '!totalcomandos' },
            // sociais
            piada: { t: 'PIADA', e: '😂', d: 'Conta uma piada aleatória.', u: '!piada' },
            fato: { t: 'FATO', e: '🧠', d: 'Manda um fato curioso.', u: '!fato' },
            conselho: { t: 'CONSELHO', e: '💡', d: 'Manda um conselho.', u: '!conselho' },
            cantada: { t: 'CANTADA', e: '😏', d: 'Manda uma cantada (use com responsabilidade).', u: '!cantada' },
            elogio: { t: 'ELOGIO', e: '✨', d: 'Elogia alguém (ou você).', u: '!elogio @membro' },
            ship: { t: 'SHIP', e: '💘', d: 'Calcula compatibilidade entre duas pessoas.', u: '!ship @a @b' },
            chance: { t: 'CHANCE', e: '📊', d: 'Calcula a chance de algo acontecer.', u: '!chance chover hoje' },
            bola8: { t: 'BOLA 8', e: '🎱', d: 'Responde uma pergunta de sim/não.', u: '!bola8 vou passar na prova?' },
            eununca: { t: 'EU NUNCA', e: '🙈', d: 'Manda uma frase "eu nunca" para brincar.', u: '!eununca' },
            verdade: { t: 'VERDADE', e: '😇', d: 'Sorteia uma pergunta de verdade.', u: '!verdade' },
            desafio: { t: 'DESAFIO', e: '😈', d: 'Sorteia um desafio.', u: '!desafio' },
            quem: { t: 'QUEM', e: '🤔', d: 'Escolhe alguém do grupo para uma pergunta.', u: '!quem é o mais dorminhoco?' },
            top5: { t: 'TOP 5', e: '🏆', d: 'Gera um top 5 aleatório do grupo.', u: '!top5 mais legais' },
            par: { t: 'PAR', e: '💞', d: 'Escolhe um par aleatório do grupo.', u: '!par' },
            tapa: { t: 'TAPA', e: '🖐️', d: 'Dá um tapa (de brincadeira) em alguém.', u: '!tapa @membro' },
            cafune: { t: 'CAFUNE', e: '🥰', d: 'Faz cafuné em alguém.', u: '!cafune @membro' },
            cutucar: { t: 'CUTUCAR', e: '👉', d: 'Cutuca alguém.', u: '!cutucar @membro' },
            dancar: { t: 'DANCAR', e: '💃', d: 'Dança sozinho ou com alguém.', u: '!dancar @membro' },
            morder: { t: 'MORDER', e: '😼', d: 'Morde alguém.', u: '!morder @membro' },
            lamber: { t: 'LAMBER', e: '👅', d: 'Lambe alguém.', u: '!lamber @membro' },
            socar: { t: 'SOCAR', e: '🥊', d: 'Dá um soco (de brincadeira) em alguém.', u: '!socar @membro' },
            sortehoje: { t: 'SORTE HOJE', e: '🍀', d: 'Mostra sua sorte do dia.', u: '!sortehoje' },
            signo: { t: 'SIGNO', e: '♈', d: 'Mostra mensagem do signo.', u: '!signo aries' },
            personalidade: { t: 'PERSONALIDADE', e: '🧬', d: 'Gera traços de personalidade (brincadeira).', u: '!personalidade @membro' },
            nivel: { t: 'NIVEL', e: '📈', d: 'Mostra seu nível baseado em mensagens.', u: '!nivel' },
            // economia extras
            mendigar: { t: 'MENDIGAR', e: '🥺', d: 'Pede uns trocados (cooldown 30 min).', u: '!mendigar' },
            extrato: { t: 'EXTRATO', e: '📋', d: 'Resumo financeiro rápido.', u: '!extrato' },
            poupar: { t: 'POUPAR', e: '🐷', d: 'Guarda golds na poupança.', u: '!poupar 100' },
            tirarpoupanca: { t: 'TIRAR POUPANCA', e: '🐷', d: 'Retira golds da poupança.', u: '!tirarpoupanca 100' },
            parouimpar: { t: 'PAR OU IMPAR', e: '🎲', d: 'Aposta par ou ímpar.', u: '!parouimpar par 50' },
            maioroumenor: { t: 'MAIOR OU MENOR', e: '🔢', d: 'Adivinha se o próximo número é maior ou menor.', u: '!maioroumenor 50 maior' },
            crash: { t: 'CRASH', e: '🚀', d: 'Jogo do foguete (multiplicador).', u: '!crash 100' },
            cavalo: { t: 'CAVALO', e: '🏇', d: 'Aposte no cavalo vencedor (1-5).', u: '!cavalo 3 50' },
            loteria: { t: 'LOTERIA', e: '🎟️', d: 'Escolha 3 números de 1 a 20.', u: '!loteria 3 12 19' },
            doar: { t: 'DOAR', e: '🤝', d: 'Doa golds para alguém.', u: '!doar @membro 50' },
            cassino: { t: 'CASSINO', e: '🎰', d: 'Lista os jogos de cassino/aposta.', u: '!cassino' },
            // adm extras
            antiimagem: { t: 'ANTIIMAGEM', e: '🖼️', d: 'Bloqueia imagens no grupo.', u: '!antiimagem on' },
            antivideo: { t: 'ANTIVIDEO', e: '🎬', d: 'Bloqueia vídeos no grupo.', u: '!antivideo on' },
            antiaudio: { t: 'ANTIAUDIO', e: '🎤', d: 'Bloqueia áudios no grupo.', u: '!antiaudio on' },
            antisticker: { t: 'ANTISTICKER', e: '🧩', d: 'Bloqueia figurinhas no grupo.', u: '!antisticker on' },
            antidocumento: { t: 'ANTIDOCUMENTO', e: '📄', d: 'Bloqueia documentos no grupo.', u: '!antidocumento on' },
            antitag: { t: 'ANTITAG', e: '🏷️', d: 'Ativa proteção contra marcações em massa.', u: '!antitag on' },
            economia: { t: 'ECONOMIA', e: '🪙', d: 'Liga/desliga os comandos de gold e o bônus diário neste grupo (admin).', u: '!economia on' },
            modogold: { t: 'MODO GOLD', e: '🪙', d: 'Alias de !economia on/off.', u: '!modogold off' },
            economiaglobal: { t: 'ECONOMIA GLOBAL', e: '🪙', d: 'Liga/desliga a economia/golds e o bônus diário em todos os grupos (dono).', u: '!economiaglobal off' },
            modogoldglobal: { t: 'MODO GOLD GLOBAL', e: '🪙', d: 'Alias de !economiaglobal on/off (dono).', u: '!modogoldglobal on' },
            revelar: { t: 'REVELAR', e: '🔓', d: 'Revela uma foto, vídeo ou áudio enviado em visualização única. Responda à mídia com o comando. Use !revelar 0 para receber no PV. (Dono)', u: '!revelar (ou !revelar 0)' },
            advertencias: { t: 'ADVERTENCIAS', e: '⚠️', d: 'Mostra advertências de um membro.', u: '!advertencias @membro' },
            limparadv: { t: 'LIMPAR ADV', e: '🧹', d: 'Limpa advertências de um membro.', u: '!limparadv @membro' },
            perdoar: { t: 'PERDOAR', e: '🕊️', d: 'Remove 1 advertência de um membro.', u: '!perdoar @membro' },
            linkgp: { t: 'LINK DO GRUPO', e: '🔗', d: 'Mostra o link do grupo.', u: '!linkgp' },
            revogarlink: { t: 'REVOGAR LINK', e: '♻️', d: 'Revoga o link do grupo.', u: '!revogarlink' },
            setnomegp: { t: 'NOME DO GRUPO', e: '✏️', d: 'Muda o nome do grupo.', u: '!setnomegp Novo nome' },
            setdescgp: { t: 'DESCRICAO DO GRUPO', e: '📝', d: 'Muda a descrição do grupo.', u: '!setdescgp Nova descrição' },
            fotogp: { t: 'FOTO DO GRUPO', e: '🖼️', d: 'Muda a foto do grupo (responda uma imagem).', u: '!fotogp' },
            infogrupo: { t: 'INFO GRUPO', e: 'ℹ️', d: 'Mostra informações do grupo.', u: '!infogrupo' },
            donodogrupo: { t: 'DONO DO GRUPO', e: '👑', d: 'Mostra quem é o dono do grupo.', u: '!donodogrupo' },
            totag: { t: 'TOTAG', e: '📢', d: 'Marca todos com uma mensagem.', u: '!totag atenção galera' },
            kickme: { t: 'KICKME', e: '👋', d: 'Você sai do grupo.', u: '!kickme' },
            // dono extras
            banuser: { t: 'BANIR USUARIO', e: '🚫', d: 'Bane um usuário globalmente do bot (dono).', u: '!banuser @user' },
            unbanuser: { t: 'DESBANIR USUARIO', e: '✅', d: 'Remove ban global (dono).', u: '!unbanuser @user' },
            banlist: { t: 'LISTA DE BAN', e: '📋', d: 'Lista usuários banidos globalmente (dono).', u: '!banlist' },
            say: { t: 'SAY', e: '💬', d: 'Faz o bot enviar uma mensagem (dono).', u: '!say Olá pessoal' },
            logs: { t: 'LOGS', e: '📋', d: 'Mostra diagnóstico rápido do bot (dono).', u: '!logs' },
            statusbot: { t: 'STATUS BOT', e: '🤖', d: 'Mostra status do bot (dono).', u: '!statusbot' },
            // perfil/midia extras
            setapelido: { t: 'SET APELIDO', e: '🏷️', d: 'Define seu apelido no perfil.', u: '!setapelido Leicy' },
            setsigno: { t: 'SET SIGNO', e: '♈', d: 'Define seu signo no perfil.', u: '!setsigno leao' },
            setaniversario: { t: 'SET ANIVERSARIO', e: '🎂', d: 'Cadastra seu aniversário.', u: '!setaniversario 21/03' },
            aniversarios: { t: 'ANIVERSARIOS', e: '🎉', d: 'Lista aniversários cadastrados no grupo.', u: '!aniversarios' },
            meuid: { t: 'MEU ID', e: '🆔', d: 'Mostra seu identificador interno.', u: '!meuid' },
            toimg: { t: 'TO IMG', e: '🖼️', d: 'Converte figurinha estática em imagem.', u: '!toimg (respondendo figurinha)' },
            cachorro: { t: 'CACHORRO', e: '🐶', d: 'Envia foto aleatória de cachorro.', u: '!cachorro' },
            gato: { t: 'GATO', e: '🐱', d: 'Envia foto aleatória de gato.', u: '!gato' },
            raposa: { t: 'RAPOSA', e: '🦊', d: 'Envia foto aleatória de raposa.', u: '!raposa' },
            pato: { t: 'PATO', e: '🦆', d: 'Envia foto aleatória de pato.', u: '!pato' },
            sobre: { t: 'SOBRE', e: '🌊', d: 'Mostra informações sobre o LeicyBot.', u: '!sobre' },
            criador: { t: 'CRIADOR', e: '👑', d: 'Mostra o criador do bot.', u: '!criador' },
            infobot: { t: 'INFO BOT', e: '🤖', d: 'Mostra resumo do bot (uptime, usuários, etc).', u: '!infobot' },
            github: { t: 'GITHUB', e: '🐙', d: 'Pesquisa repositórios no GitHub.', u: '!github whatsapp bot' },
            npm: { t: 'NPM', e: '📦', d: 'Pesquisa pacotes no npm.', u: '!npm baileys' },
            filme: { t: 'FILME', e: '🎬', d: 'Pesquisa filmes no TMDB.', u: '!filme matrix' },
            serie: { t: 'SERIE', e: '📺', d: 'Pesquisa séries no TMDB.', u: '!serie breaking bad' },
            noticia: { t: 'NOTICIA', e: '📰', d: 'Pesquisa notícias no Google News.', u: '!noticia tecnologia' },
            yt: { t: 'YT', e: '▶️', d: 'Pesquisa no YouTube.', u: '!yt lo-fi' },
            img: { t: 'IMG', e: '🖼️', d: 'Pesquisa imagens no Google.', u: '!img paisagem' }
        };

        const ex = extras[cmd];
        if (ex) {
            return `∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼\n${ex.e} 「 𝗚𝗨𝗜𝗔: !${ex.t} 」\n∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼\n💧 *O que é?* ${ex.d}\n🌊 *Como usar:* \`${ex.u}\``;
        }

        return "🌊 Opa! Não encontrei esse comando na minha enciclopédia. Verifique se digitou o nome correto sem o ponto de exclamação! 💧";
    }
};
