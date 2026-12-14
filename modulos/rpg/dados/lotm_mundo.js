// modulos/rpg/dados/lotm_mundo.js
// Universo 1 — o mundo jogável: regiões para explorar, missões e itens à venda.
// (Os ingredientes de poção ficam em lotm_pocoes.js; aqui só se define ONDE aparecem.)
//
// REGIÕES (exploracao.js)
//   tier        → raridade dos ingredientes que a região rende (1..5, igual a lotm_pocoes.js)
//   min_patamar → patamar mínimo para entrar (patamar 0 = Sequência 9)
//   perigo      → comparado com a soma dos atributos do personagem: eficiência = soma / perigo,
//                 limitada entre 0,5 e 1,5. Eficiência alta rende mais.
//   custo       → energia gasta ao partir; duracao_min → tempo até poder coletar
//
// MISSÕES (missoes.js) — sem sorte: cada missão tem uma decisão com 3 opções.
//   cautela    → sempre disponível, recompensa menor, sem itens
//   habilidade → exige um atributo mínimo (req), recompensa cheia + itens (+ ingrediente
//                principal do SEU caminho quando `principal: true`)
//   papel      → exige ter caminho; "viver o papel" sobe a digestão da poção
//   tipo: 'diaria' (3 sorteadas por dia, por jogador) | 'semanal' (1x por semana cada) |
//         'historia' (em cadeia: só libera a próxima depois de concluir a anterior)
//   base: { moeda, ded, itens } → itens usa ids de lotm_pocoes.js (ingredientes)
//
// ITENS (inventario.js): consumíveis vendidos na loja. efeito:
//   { energia: { vit|esp|san: pontos } }  ou  { instabilidade: -pontos }

module.exports = {
    regioes: [
        { id: 'becos',     nome: 'Becos do Bairro Baixo',    emoji: '🏚️', tier: 1, min_patamar: 0, duracao_min: 10, custo: { vit: 8,  esp: 6 },  perigo: 20,
          cena: 'Vielas estreitas onde o lixo esconde mais do que parece.' },
        { id: 'cemiterio', nome: 'Cemitério das Névoas',     emoji: '🪦', tier: 2, min_patamar: 2, duracao_min: 20, custo: { vit: 12, esp: 10 }, perigo: 40,
          cena: 'Lápides sem nome e uma névoa que nunca vai embora.' },
        { id: 'catedral',  nome: 'Catedral Abandonada',      emoji: '⛪', tier: 3, min_patamar: 4, duracao_min: 30, custo: { vit: 16, esp: 14 }, perigo: 65,
          cena: 'Vitrais quebrados e cânticos que ninguém está cantando.' },
        { id: 'floresta',  nome: 'Floresta Sussurrante',     emoji: '🌲', tier: 4, min_patamar: 6, duracao_min: 45, custo: { vit: 20, esp: 18 }, perigo: 90,
          cena: 'As árvores falam baixo — e parecem saber o seu nome.' },
        { id: 'ruinas',    nome: 'Ruínas do Mar Esquecido',  emoji: '🌊', tier: 5, min_patamar: 8, duracao_min: 60, custo: { vit: 25, esp: 22 }, perigo: 120,
          cena: 'Uma cidade que o mar engoliu e devolveu pela metade.' }
    ],

    missoes: [
        // ── Diárias ──────────────────────────────────────────────
        {
            id: 'd_rumores', tipo: 'diaria', titulo: 'Rumores no Beco', categoria: 'Investigação', min_patamar: 0, tier: 1,
            custo: { vit: 3, esp: 6, san: 4 },
            cena: 'Moradores sussurram sobre luzes estranhas num beco sem saída. Ninguém quer falar com estranhos.',
            base: { moeda: 14, ded: 8, itens: { aux_t1_1: 1 } },
            opcoes: [
                { id: 'cautela',    texto: 'Observar de longe e anotar o que ouvir', mult: 0.6, itens: false },
                { id: 'habilidade', texto: 'Interrogar os moradores até juntar as peças', req: { atributo: 'mente', min: 7 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 8 }
            ]
        },
        {
            id: 'd_encomenda', tipo: 'diaria', titulo: 'Encomenda Discreta', categoria: 'Entrega', min_patamar: 0, tier: 1,
            custo: { vit: 5, esp: 4, san: 3 },
            cena: 'Um pacote lacrado precisa chegar do outro lado da cidade antes do anoitecer. O remetente não deu nome.',
            base: { moeda: 14, ded: 8, itens: { aux_t1_2: 1 } },
            opcoes: [
                { id: 'cautela',    texto: 'Ir pela rua principal, sem pressa nem desvios', mult: 0.6, itens: false },
                { id: 'habilidade', texto: 'Cortar caminho pelos telhados e chegar antes de todos', req: { atributo: 'agilidade', min: 7 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 8 }
            ]
        },
        {
            id: 'd_esgoto', tipo: 'diaria', titulo: 'A Criatura do Esgoto', categoria: 'Caça', min_patamar: 0, tier: 1,
            custo: { vit: 8, esp: 4, san: 3 },
            cena: 'Trabalhadores juram ter ouvido algo respirando nos canos. Um deles desapareceu ontem.',
            base: { moeda: 16, ded: 8, itens: { aux_t1_3: 1 } },
            opcoes: [
                { id: 'cautela',    texto: 'Sinalizar a área e chamar reforços', mult: 0.6, itens: false },
                { id: 'habilidade', texto: 'Descer sozinho e enfrentar a criatura', req: { atributo: 'forca', min: 7 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 8 }
            ]
        },
        {
            id: 'd_velas', tipo: 'diaria', titulo: 'Velas Fora de Hora', categoria: 'Investigação', min_patamar: 1, tier: 1,
            custo: { vit: 3, esp: 8, san: 5 },
            cena: 'Uma capela fecha à noite, mas luzes acendem lá dentro todo dia no mesmo horário.',
            base: { moeda: 18, ded: 9, itens: { aux_t1_2: 1, aux_t1_3: 1 } },
            opcoes: [
                { id: 'cautela',    texto: 'Vigiar de fora sem se aproximar', mult: 0.6, itens: false },
                { id: 'habilidade', texto: 'Entrar e seguir a presença até a origem', req: { atributo: 'espirito', min: 9 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 8 }
            ]
        },
        {
            id: 'd_diario', tipo: 'diaria', titulo: 'O Diário Roubado', categoria: 'Entrega', min_patamar: 2, tier: 2,
            custo: { vit: 4, esp: 8, san: 5 },
            cena: 'Um diário valioso foi levado de um colecionador. O ladrão o vendeu a um intermediário muito nervoso.',
            base: { moeda: 26, ded: 10, itens: { aux_t2_1: 1, aux_t2_2: 1 } },
            opcoes: [
                { id: 'cautela',    texto: 'Oferecer uma recompensa e esperar a devolução', mult: 0.6, itens: false },
                { id: 'habilidade', texto: 'Seguir as pistas até o intermediário e recuperar o diário', req: { atributo: 'mente', min: 11 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 8 }
            ]
        },
        {
            id: 'd_torre', tipo: 'diaria', titulo: 'Sombra na Torre do Relógio', categoria: 'Caça', min_patamar: 4, tier: 3,
            custo: { vit: 10, esp: 10, san: 6 },
            cena: 'O relógio da torre soa treze vezes à meia-noite, e os cães do bairro se recusam a passar perto.',
            base: { moeda: 38, ded: 12, itens: { aux_t3_1: 1, aux_t3_2: 1 } },
            opcoes: [
                { id: 'cautela',    texto: 'Montar vigília na praça e registrar o que acontecer', mult: 0.6, itens: false },
                { id: 'habilidade', texto: 'Subir a torre e enfrentar o que bate as horas', req: { atributo: 'forca', min: 14 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 8 }
            ]
        },

        // ── Semanais ─────────────────────────────────────────────
        {
            id: 's_desaparecidos', tipo: 'semanal', titulo: 'Os Desaparecidos do Cais', categoria: 'Investigação', min_patamar: 1, tier: 2,
            custo: { vit: 6, esp: 12, san: 8 },
            cena: 'Três moradores do cais sumiram em duas semanas e a polícia arquivou o caso. As famílias não aceitam.',
            base: { moeda: 70, ded: 25, itens: { aux_t2_1: 2, aux_t2_2: 2 }, principal: true },
            opcoes: [
                { id: 'cautela',    texto: 'Reunir os relatos e entregar um dossiê à polícia', mult: 0.6, itens: false, principal: false },
                { id: 'habilidade', texto: 'Cruzar horários e seguir o rastro até o esconderijo', req: { atributo: 'mente', min: 10 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 15 }
            ]
        },
        {
            id: 's_fera', tipo: 'semanal', titulo: 'A Fera das Docas', categoria: 'Caça', min_patamar: 3, tier: 2,
            custo: { vit: 14, esp: 10, san: 8 },
            cena: 'Algo derruba os guindastes à noite e deixa pegadas que não pertencem a nenhum animal conhecido.',
            base: { moeda: 90, ded: 25, itens: { aux_t2_2: 2, aux_t2_3: 2 }, principal: true },
            opcoes: [
                { id: 'cautela',    texto: 'Armar armadilhas e esperar a fera aparecer', mult: 0.6, itens: false, principal: false },
                { id: 'habilidade', texto: 'Confrontar a fera frente a frente', req: { atributo: 'forca', min: 13 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 15 }
            ]
        },

        // ── História (em cadeia) ─────────────────────────────────
        {
            id: 'h_segredo', tipo: 'historia', ordem: 1, titulo: 'O Primeiro Segredo', categoria: 'História', min_patamar: 0, tier: 1,
            custo: { vit: 3, esp: 6, san: 5 },
            cena: 'Você acorda com um bilhete que não escreveu: “Quem bebe, enxerga. Quem enxerga, paga.”',
            base: { moeda: 30, ded: 15, itens: { aux_t1_1: 1, aux_t1_2: 1 }, principal: true },
            opcoes: [
                { id: 'cautela',    texto: 'Queimar o bilhete e fingir que nada aconteceu', mult: 0.6, itens: false, principal: false },
                { id: 'habilidade', texto: 'Analisar a caligrafia e o papel atrás de pistas', req: { atributo: 'mente', min: 8 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 12 }
            ]
        },
        {
            id: 'h_carta', tipo: 'historia', ordem: 2, titulo: 'A Carta sem Remetente', categoria: 'História', min_patamar: 1, tier: 1,
            custo: { vit: 4, esp: 8, san: 6 },
            cena: 'Uma carta convida você a uma taverna fechada. A senha é uma pergunta sobre a névoa.',
            base: { moeda: 40, ded: 15, itens: { aux_t1_2: 1, aux_t1_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela',    texto: 'Ir armado, mas ficar do lado de fora', mult: 0.6, itens: false, principal: false },
                { id: 'habilidade', texto: 'Responder a senha e entrar', req: { atributo: 'espirito', min: 9 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 12 }
            ]
        },
        {
            id: 'h_clube', tipo: 'historia', ordem: 3, titulo: 'O Clube dos Anônimos', categoria: 'História', min_patamar: 2, tier: 2,
            custo: { vit: 5, esp: 10, san: 7 },
            cena: 'Pessoas mascaradas trocam segredos como moedas num salão alugado. Você foi aceito como convidado — por hoje.',
            base: { moeda: 60, ded: 18, itens: { aux_t2_1: 1, aux_t2_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela',    texto: 'Ficar quieto e só observar quem fala com quem', mult: 0.6, itens: false, principal: false },
                { id: 'habilidade', texto: 'Negociar um segredo valioso em troca de acesso', req: { atributo: 'mente', min: 11 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 12 }
            ]
        },
        {
            id: 'h_cripta', tipo: 'historia', ordem: 4, titulo: 'A Cripta sob a Catedral', categoria: 'História', min_patamar: 4, tier: 3,
            custo: { vit: 12, esp: 12, san: 8 },
            cena: 'Sob a catedral há uma cripta selada por dentro. Algo lá embaixo sabe que você está a caminho.',
            base: { moeda: 100, ded: 22, itens: { aux_t3_1: 2, aux_t3_3: 2 }, principal: true },
            opcoes: [
                { id: 'cautela',    texto: 'Selar a entrada de novo e relatar o que viu', mult: 0.6, itens: false, principal: false },
                { id: 'habilidade', texto: 'Descer e enfrentar o que guarda a cripta', req: { atributo: 'espirito', min: 14 }, mult: 1, itens: true },
                { id: 'papel',      tipo: 'papel', mult: 0.8, itens: true, digestao: 12 }
            ]
        }
    ],

    itens: {
        // ── Consumíveis ──
        tonico_vitalidade:   { nome: 'Tônico Revigorante',     emoji: '🧪', preco: 30,  efeito: { energia: { vit: 40 } },  desc: 'Recupera 40 de Vitalidade.' },
        essencia_meditacao:  { nome: 'Essência de Meditação',  emoji: '✨', preco: 30,  efeito: { energia: { esp: 40 } },  desc: 'Recupera 40 de Espiritualidade.' },
        incenso_calmante:    { nome: 'Incenso Calmante',       emoji: '🕯️', preco: 40,  efeito: { energia: { san: 40 } },  desc: 'Recupera 40 de Sanidade.' },
        selo_purificacao:    { nome: 'Selo de Purificação',    emoji: '📿', preco: 120, efeito: { instabilidade: -30 },    desc: 'Reduz 30 pontos de instabilidade.' },
        bandagem:            { nome: 'Bandagem Esterilizada',  emoji: '🩹', preco: 20,  efeito: { energia: { vit: 25 } },  desc: 'Curativo rápido. Recupera 25 de Vitalidade.' },
        poção_calma:         { nome: 'Poção Calmante',         emoji: '🫗', preco: 55,  efeito: { energia: { san: 55 } },  desc: 'Acalma a mente. Recupera 55 de Sanidade.' },
        oleo_bencao:         { nome: 'Óleo de Bênção',         emoji: '🛢️', preco: 70,  efeito: { energia: { esp: 55 } },  desc: 'Óleo ritualístico. Recupera 55 de Espiritualidade.' },
        kit_ritual:          { nome: 'Kit de Ritual',          emoji: '🕯️', preco: 90,  efeito: { energia: { esp: 35, san: 20 } }, desc: 'Velas e ervas para rituais. +35 Espiritualidade, +20 Sanidade.' },

        // ── Armas (estilo LotM / vitoriano / Beyonder) ──
        revolver_klein:      { nome: 'Revólver de Klein',      emoji: '🔫', preco: 180, tipo: 'arma', desc: 'Revólver clássico estilo vitoriano, confiável em becos e rituais perigosos.' },
        revolver_prata:      { nome: 'Revólver de Balas de Prata', emoji: '🔫', preco: 260, tipo: 'arma', desc: 'Revólver com balas de prata, útil contra criaturas corrompidas.' },
        bengala_espada:      { nome: 'Bengala-Espada',         emoji: '🦯', preco: 220, tipo: 'arma', desc: 'Elegante por fora, lâmina escondida por dentro. Discreta e letal.' },
        adaga_ritual:        { nome: 'Adaga Ritual',           emoji: '🗡️', preco: 120, tipo: 'arma', desc: 'Lâmina curta usada em rituais e combates próximos.' },
        faca_caça:           { nome: 'Faca de Caça',           emoji: '🔪', preco: 90,  tipo: 'arma', desc: 'Simples, resistente, boa para sobrevivência.' },
        espada_curta:        { nome: 'Espada Curta',           emoji: '⚔️', preco: 200, tipo: 'arma', desc: 'Lâmina leve para combate urbano.' },
        sabre_naval:         { nome: 'Sabre Naval',            emoji: '⚔️', preco: 240, tipo: 'arma', desc: 'Sabre de marinheiro, bom em convés e nas ruas.' },
        rifle_caça:          { nome: 'Rifle de Caça',          emoji: '🪖', preco: 320, tipo: 'arma', desc: 'Rifle de longo alcance, poderoso mas pouco discreto.' },
        espingarda:          { nome: 'Espingarda de Cano Duplo', emoji: '💥', preco: 340, tipo: 'arma', desc: 'Devastadora de perto, comum entre caçadores.' },
        besta_leve:          { nome: 'Besta Leve',             emoji: '🏹', preco: 210, tipo: 'arma', desc: 'Silenciosa e prática para emboscadas.' },
        cajado_oculto:       { nome: 'Cajado Oculto',          emoji: '🪄', preco: 280, tipo: 'arma', desc: 'Cajado reforçado para canalizar golpes e rituais.' },
        luvas_boxe:          { nome: 'Luvas de Boxe Reforçadas', emoji: '🥊', preco: 140, tipo: 'arma', desc: 'Para Beyonders que resolvem no punho.' },
        chicote:             { nome: 'Chicote de Couro',       emoji: '🪢', preco: 110, tipo: 'arma', desc: 'Rápido, útil para controlar distância.' },
        amuleto_protecao:    { nome: 'Amuleto de Proteção',    emoji: '🧿', preco: 160, tipo: 'equipamento', desc: 'Amuleto espiritual simples para proteção em missões.' },
        cartucho_prata:      { nome: 'Cartucho de Prata',      emoji: '🧨', preco: 75,  efeito: { energia: { vit: 10 } }, desc: 'Munição especial preparada (item de suprimento). Recupera 10 de Vitalidade ao se recompor.' },
        lampiao:             { nome: 'Lampião de Caçador',     emoji: '🏮', preco: 95,  tipo: 'equipamento', desc: 'Ilumina ruínas e afasta o medo do escuro.' },
        capa_vitoriana:      { nome: 'Capa Vitoriana Reforçada', emoji: '🧥', preco: 150, tipo: 'equipamento', desc: 'Capa resistente, ajuda a se misturar na cidade.' },
        luneta:              { nome: 'Luneta',                 emoji: '🔭', preco: 130, tipo: 'equipamento', desc: 'Útil para observar alvos e perigos à distância.' },
        baralho_tarot:       { nome: 'Baralho de Tarô',        emoji: '🃏', preco: 100, tipo: 'equipamento', desc: 'Ferramenta de adivinhação e disfarce para encontros secretos.' },
        granada_fumaca:      { nome: 'Granada de Fumaça',      emoji: '💨', preco: 85,  efeito: { energia: { esp: 10 } }, desc: 'Cria distração para fugir. Recupera 10 de Espiritualidade (foco).' }
    }
};
