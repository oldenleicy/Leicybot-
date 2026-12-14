// modulos/rpg/dados/jjk_mundo.js
// Universo 2 — regiões, missões e itens. Textos originais, sem reproduzir cenas da obra.

module.exports = {
    regioes: [
        {
            id: 'escola_abandonada', nome: 'Escola Abandonada', emoji: '🏫', tier: 1, min_patamar: 0,
            duracao_min: 10, custo: { vit: 6, esp: 8 }, perigo: 22,
            cena: 'Salas vazias guardam marcas de medo deixadas por antigos alunos.'
        },
        {
            id: 'estacao_subterranea', nome: 'Estação Subterrânea', emoji: '🚇', tier: 2, min_patamar: 1,
            duracao_min: 20, custo: { vit: 10, esp: 12 }, perigo: 42,
            cena: 'Um corredor fechado ecoa passos que não pertencem a nenhum passageiro.'
        },
        {
            id: 'hospital', nome: 'Hospital Desativado', emoji: '🏥', tier: 3, min_patamar: 2,
            duracao_min: 30, custo: { vit: 14, esp: 18 }, perigo: 68,
            cena: 'Luzes intermitentes acendem em quartos lacrados há anos.'
        },
        {
            id: 'santuario', nome: 'Santuário Cercado', emoji: '⛩️', tier: 4, min_patamar: 3,
            duracao_min: 45, custo: { vit: 20, esp: 25 }, perigo: 100,
            cena: 'Uma barreira irregular cobre o terreno; algo do outro lado percebe sua presença.'
        }
    ],

    missoes: [
        {
            id: 'd_escola_residuo', tipo: 'diaria', titulo: 'Resíduo no Ginásio', categoria: 'Exorcismo', min_patamar: 0, tier: 1, exorcismo: true,
            custo: { vit: 4, esp: 7, san: 3 },
            cena: 'Uma presença pequena se alimenta do receio dos alunos de entrar no ginásio depois do treino.',
            base: { moeda: 18, ded: 10, itens: { aux_t1_1: 1, aux_t1_2: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Evacuar o local e selar a entrada até o amanhecer', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Rastrear e exorcizar a maldição no ginásio', req: { atributo: 'forca', min: 2 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 10 }
            ]
        },
        {
            id: 'd_estacao_sussurro', tipo: 'diaria', titulo: 'Sussurros na Plataforma', categoria: 'Exorcismo', min_patamar: 0, tier: 1, exorcismo: true,
            custo: { vit: 3, esp: 8, san: 4 },
            cena: 'Vigilantes ouvem uma voz pedindo ajuda no trecho fechado da plataforma.',
            base: { moeda: 20, ded: 10, itens: { aux_t1_2: 1, aux_t1_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Mapear as saídas e acompanhar a área de longe', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Seguir a voz e eliminar a fonte da maldição', req: { atributo: 'mente', min: 2 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 10 }
            ]
        },
        {
            id: 'd_clinica', tipo: 'diaria', titulo: 'Plantão sem Pacientes', categoria: 'Exorcismo', min_patamar: 0, tier: 1, exorcismo: true,
            custo: { vit: 5, esp: 6, san: 4 },
            cena: 'O alarme toca numa ala vazia. A equipe nota que as sombras se movem contra a luz.',
            base: { moeda: 18, ded: 10, itens: { aux_t1_1: 1, aux_t1_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Conduzir a equipe para fora e reforçar o perímetro', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Encontrar o foco da presença e exorcizá-la', req: { atributo: 'mente', min: 2 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 10 }
            ]
        },
        {
            id: 'd_barreira_quebrada', tipo: 'diaria', titulo: 'Fenda na Barreira', categoria: 'Exorcismo', min_patamar: 1, tier: 2, exorcismo: true,
            custo: { vit: 7, esp: 11, san: 6 },
            cena: 'Uma barreira de contenção falhou perto de um cruzamento movimentado.',
            base: { moeda: 30, ded: 12, itens: { aux_t2_1: 1, aux_t2_2: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Desviar os pedestres e chamar uma equipe de reforço', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Fechar a fenda e exorcizar o que escapou', req: { atributo: 'espirito', min: 3 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 12 }
            ]
        },
        {
            id: 's_turno_noturno', tipo: 'semanal', titulo: 'Turno Noturno no Hospital', categoria: 'Exorcismo', min_patamar: 1, tier: 2, exorcismo: true,
            custo: { vit: 9, esp: 14, san: 8 },
            cena: 'Uma ala inteira foi tomada por uma presença que reage ao menor ruído.',
            base: { moeda: 70, ded: 25, itens: { aux_t2_1: 2, aux_t2_3: 2 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Conter a ala e retirar os funcionários', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Localizar e exorcizar a maldição antes do amanhecer', req: { atributo: 'agilidade', min: 4 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 15 }
            ]
        },
        {
            id: 's_santuario', tipo: 'semanal', titulo: 'O Guardião do Santuário', categoria: 'Exorcismo', min_patamar: 2, tier: 3, exorcismo: true,
            custo: { vit: 13, esp: 18, san: 10 },
            cena: 'Um guardião amaldiçoado impede qualquer aproximação do santuário.',
            base: { moeda: 110, ded: 30, itens: { aux_t3_1: 2, aux_t3_2: 2 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Estudar os limites da barreira e aguardar autorização', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Romper a defesa e exorcizar o guardião', req: { atributo: 'forca', min: 7 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 18 }
            ]
        },
        {
            id: 'h_primeiro_chamado', tipo: 'historia', ordem: 1, titulo: 'O Primeiro Chamado', categoria: 'História', min_patamar: 0, tier: 1, exorcismo: true,
            custo: { vit: 4, esp: 8, san: 4 },
            cena: 'Um pedido de socorro chega da escola abandonada. No local, a marca de uma barreira recém-rompida ainda pulsa.',
            base: { moeda: 35, ded: 16, itens: { aux_t1_1: 1, aux_t1_2: 1, aux_t1_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Resgatar a pessoa e recuar sem enfrentar a presença', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Seguir a marca e exorcizar a maldição que a deixou', req: { atributo: 'mente', min: 2 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 12 }
            ]
        },
        {
            id: 'h_plataforma_vazia', tipo: 'historia', ordem: 2, titulo: 'A Plataforma Vazia', categoria: 'História', min_patamar: 1, tier: 2, exorcismo: true,
            custo: { vit: 7, esp: 12, san: 6 },
            cena: 'Registros de passageiros desaparecidos apontam para um túnel que não consta nos mapas.',
            base: { moeda: 55, ded: 20, itens: { aux_t2_1: 1, aux_t2_2: 1, aux_t2_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Fechar o acesso e entregar as provas à equipe responsável', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Entrar no túnel e exorcizar a maldição que atrai passageiros', req: { atributo: 'mente', min: 3 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 14 }
            ]
        },
        {
            id: 'h_selo_antigo', tipo: 'historia', ordem: 3, titulo: 'O Selo Antigo', categoria: 'História', min_patamar: 2, tier: 3, exorcismo: true,
            custo: { vit: 10, esp: 17, san: 8 },
            cena: 'Um selo antigo foi encontrado sob o hospital. A barreira ainda está ativa, mas algo a está corroendo por dentro.',
            base: { moeda: 85, ded: 24, itens: { aux_t3_1: 1, aux_t3_2: 1, aux_t3_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Reforçar o selo e interditar a área', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Reparar a barreira e exorcizar a presença presa nela', req: { atributo: 'espirito', min: 6 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 16 }
            ]
        },
        {
            id: 'h_centro_barreira', tipo: 'historia', ordem: 4, titulo: 'O Centro da Barreira', categoria: 'História', min_patamar: 3, tier: 4, exorcismo: true,
            custo: { vit: 17, esp: 24, san: 12 },
            cena: 'A barreira do santuário esconde seu próprio centro. Cada passo aproxima você de uma ameaça de grau especial.',
            base: { moeda: 140, ded: 30, itens: { aux_t4_1: 1, aux_t4_2: 1, aux_t4_3: 1 }, principal: true },
            opcoes: [
                { id: 'cautela', texto: 'Mapear o limite e pedir apoio de uma equipe experiente', mult: 0.6, itens: false, exorcismo: false },
                { id: 'habilidade', texto: 'Alcançar o centro e exorcizar a maldição que mantém a barreira', req: { atributo: 'espirito', min: 10 }, mult: 1, itens: true },
                { id: 'papel', tipo: 'papel', mult: 0.8, itens: true, digestao: 20 }
            ]
        }
    ],

    itens: {
        // ── Consumíveis ──
        refeicao_de_campo:   { nome: 'Refeição de Campo',      emoji: '🍱', preco: 25,  efeito: { energia: { vit: 35 } }, desc: 'Recupera 35 de Vitalidade.' },
        talismao_calibrado:  { nome: 'Talismã Calibrado',      emoji: '🪬', preco: 30,  efeito: { energia: { esp: 35 } }, desc: 'Recupera 35 de Energia Amaldiçoada.' },
        agua_de_recuperacao: { nome: 'Água de Recuperação',    emoji: '🧴', preco: 25,  efeito: { energia: { san: 35 } }, desc: 'Recupera 35 de Foco.' },
        selo_de_respiracao:  { nome: 'Selo de Respiração',     emoji: '📿', preco: 55,  efeito: { instabilidade: -20 },   desc: 'Reduz 20 pontos de instabilidade.' },
        bandagem_jjk:        { nome: 'Bandagem de Campo',      emoji: '🩹', preco: 20,  efeito: { energia: { vit: 20 } }, desc: 'Curativo rápido. Recupera 20 de Vitalidade.' },
        remedio_amargo:      { nome: 'Remédio Amargo (Shoko)', emoji: '💊', preco: 80,  efeito: { energia: { vit: 60 } }, desc: 'Remédio de recuperação. Recupera 60 de Vitalidade.' },
        cha_foco:            { nome: 'Chá de Foco',            emoji: '🍵', preco: 35,  efeito: { energia: { san: 45 } }, desc: 'Acalma e foca a mente. Recupera 45 de Foco.' },
        amuleto_barreira:    { nome: 'Amuleto de Barreira',    emoji: '🧿', preco: 70,  efeito: { energia: { esp: 30, san: 15 } }, desc: 'Amuleto protetor. +30 Energia Amaldiçoada, +15 Foco.' },

        // ── Armas / Ferramentas Amaldiçoadas (estilo Jujutsu Kaisen) ──
        faca_amaldicoada:    { nome: 'Faca Amaldiçoada',       emoji: '🔪', preco: 90,  tipo: 'arma', desc: 'Lâmina imbuída com energia amaldiçoada. Básica e confiável.' },
        katana_amaldicoada:  { nome: 'Katana Amaldiçoada',     emoji: '⚔️', preco: 220, tipo: 'arma', desc: 'Katana forjada para canalizar energia amaldiçoada.' },
        espada_curta_jjk:    { nome: 'Espada Curta Amaldiçoada', emoji: '🗡️', preco: 160, tipo: 'arma', desc: 'Lâmina curta, rápida para exorcismos em espaço fechado.' },
        naginata_amaldicoada:{ nome: 'Naginata Amaldiçoada',   emoji: '🪓', preco: 260, tipo: 'arma', desc: 'Arma de haste com grande alcance, estilo tradicional.' },
        tonfas_amaldicoadas: { nome: 'Tonfas Amaldiçoadas',    emoji: '🥢', preco: 200, tipo: 'arma', desc: 'Tonfas reforçadas, boas para defesa e impacto rápido.' },
        martelo_amaldicoado: { nome: 'Martelo Amaldiçoado',    emoji: '🔨', preco: 240, tipo: 'arma', desc: 'Golpes pesados que quebram guardas de maldições.' },
        machado_amaldicoado: { nome: 'Machado Amaldiçoado',    emoji: '🪓', preco: 280, tipo: 'arma', desc: 'Machado pesado, destrutivo em combate direto.' },
        lanza_amaldicoada:   { nome: 'Lança Amaldiçoada',      emoji: '🔱', preco: 230, tipo: 'arma', desc: 'Lança de perfuração com bom alcance.' },
        soqueiras_amaldicoadas:{ nome: 'Soqueiras Amaldiçoadas', emoji: '🥊', preco: 150, tipo: 'arma', desc: 'Soqueiras que amplificam golpes corpo a corpo.' },
        correntes_amaldicoadas:{ nome: 'Correntes Amaldiçoadas', emoji: '⛓️', preco: 210, tipo: 'arma', desc: 'Correntes para prender e rasgar maldições a média distância.' },
        foice_amaldicoada:   { nome: 'Foice Amaldiçoada',      emoji: '🪚', preco: 250, tipo: 'arma', desc: 'Foice curva, perigosa em arcos amplos.' },
        adagas_duplas:       { nome: 'Adagas Duplas',          emoji: '🗡️', preco: 190, tipo: 'arma', desc: 'Par de adagas para combate ágil e ofensivo.' },
        bastao_espiritual:   { nome: 'Bastão Amaldiçoado',     emoji: '🪵', preco: 140, tipo: 'arma', desc: 'Bastão resistente usado em treino e combate.' },
        pistola_pregos:      { nome: 'Pistola de Pregos Amaldiçoados', emoji: '📌', preco: 270, tipo: 'arma', desc: 'Dispara pregos imbuídos com energia amaldiçoada (estilo exorcista).' },
        arco_amaldicoado:    { nome: 'Arco Amaldiçoado',       emoji: '🏹', preco: 260, tipo: 'arma', desc: 'Arco para ataques à distância com flechas amaldiçoadas.' },
        espada_invertida:    { nome: 'Lança Celestial Invertida (Réplica)', emoji: '🗡️', preco: 900, tipo: 'arma', desc: 'Réplica de arma especial que anula técnicas ao contato (item raro de loja).' },
        slaughter_demon:     { nome: 'Adaga Slaughter Demon (Réplica)', emoji: '🔪', preco: 750, tipo: 'arma', desc: 'Réplica inspirada na lâmina usada por Maki. Leve e afiada.' },
        playful_cloud:       { nome: 'Playful Cloud (Réplica)', emoji: '☁️', preco: 980, tipo: 'arma', desc: 'Réplica do bastão de três seções. Pura força física, sem técnica.' },
        dragon_bone:         { nome: 'Dragon-Bone (Réplica)',  emoji: '🦴', preco: 850, tipo: 'arma', desc: 'Réplica inspirada na espada de Maki que acumula energia/momento.' },
        split_soul_katana:   { nome: 'Katana da Alma (Réplica)', emoji: '⚔️', preco: 1200, tipo: 'arma', desc: 'Réplica rara de lâmina que atinge diretamente a alma (lore JJK).' },
        kusakabe_katana:     { nome: 'Katana do Espadachim',   emoji: '🗡️', preco: 320, tipo: 'arma', desc: 'Katana bem balanceada, no estilo dos espadachins de Tokyo.' },
        nanami_faca:         { nome: 'Faca de Ponto Cego (Réplica)', emoji: '🔪', preco: 680, tipo: 'arma', desc: 'Faca curta inspirada na arma de Nanami, focada em pontos fracos.' },
        espada_miwa:         { nome: 'Katana de Lâmina Simples', emoji: '⚔️', preco: 260, tipo: 'arma', desc: 'Katana usada em técnicas de saque rápido (estilo Miwa).' },
        tubo_metalico:       { nome: 'Tubo Metálico Reforçado', emoji: '🧱', preco: 70,  tipo: 'arma', desc: 'Improvisado, mas melhor do que ir desarmado.' },

        // ── Equipamentos ──
        uniforme_jujutsu:    { nome: 'Uniforme Jujutsu',       emoji: '🥋', preco: 180, tipo: 'equipamento', desc: 'Uniforme resistente da escola, bom para missões.' },
        oculos_maki:         { nome: 'Óculos de Rastreamento', emoji: '🕶️', preco: 300, tipo: 'equipamento', desc: 'Óculos para ver resquícios de energia amaldiçoada (estilo Maki).' }
    }
};
