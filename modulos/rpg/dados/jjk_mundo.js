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
        refeicao_de_campo: { nome: 'Refeição de Campo', emoji: '🍱', preco: 25, efeito: { energia: { vit: 35 } }, desc: 'Recupera até 35 de Vitalidade.' },
        talismao_calibrado: { nome: 'Talismã Calibrado', emoji: '🪬', preco: 30, efeito: { energia: { esp: 35 } }, desc: 'Recupera até 35 de Energia Amaldiçoada.' },
        agua_de_recuperacao: { nome: 'Água de Recuperação', emoji: '🧴', preco: 25, efeito: { energia: { san: 35 } }, desc: 'Recupera até 35 de Foco.' },
        selo_de_respiracao: { nome: 'Selo de Respiração', emoji: '📿', preco: 55, efeito: { instabilidade: -20 }, desc: 'Reduz 20 pontos de instabilidade.' }
    }
};
