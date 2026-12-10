// modulos/rpg/dados/lotm_lore.js
// Universo 1 — Lord of the Mysteries: narração de abertura e caminhos.
//
// Quem lê este arquivo:
//   narrador.js   → intro (lista de mensagens enviadas em sequência, com pausa de "digitando")
//                   — aparece no !universo info 1 e logo depois do cadastro
//   progressao.js → caminhos (!rpg caminho, treinar, avancar)
//   textos.js     → nome do caminho e título da Sequência na ficha (!rpg perfil)
//
// CAMINHOS: os 22 caminhos da obra, cada um com
//   id                  → o MESMO id usado em lotm_pocoes.js (formulas/papeis) e lotm_duelo.js (vantagens/habilidades).
//                         Os 6 primeiros mantêm os ids antigos (tolo, erro, porta, visionario, sol, tirano) para não quebrar personagens já criados.
//   emoji               → só para as listas
//   nome                → mostrado ao jogador. Na obra o caminho leva o nome da Sequência 9 ("Caminho do Vidente"),
//                         e o nome do topo ("O Tolo") é o título da Sequência 0
//   estilo              → uma frase de apresentação na lista de caminhos
//   atributo_principal  → forca | agilidade | mente | espirito (+2 ao escolher, +1 a cada avanço)
//   sequencias          → 10 títulos, da Sequência 9 (índice 0) até a Sequência 0 (índice 9)
//
// Títulos de Sequência: ajuste à vontade para a tradução que preferir — só a ordem importa.

// Ordem da lista: os 6 caminhos clássicos primeiro, depois os outros 16 (a ordem é só de exibição).
const caminhos = [
    {
        id: 'tolo', emoji: '🃏',
        nome: 'Caminho do Vidente',
        estilo: 'Videntes, palhaços e ilusionistas: adivinha, engana e escapa. Vive de ler pessoas e de mentiras bem contadas.',
        atributo_principal: 'mente',
        sequencias: ['Vidente', 'Palhaço', 'Mágico', 'Sem Rosto', 'Marionetista', 'Feiticeiro Bizarro', 'Estudioso de Outrora', 'Invocador de Milagres', 'Atendente dos Mistérios', 'O Tolo']
    },
    {
        id: 'erro', emoji: '🪙',
        nome: 'Caminho do Ladrão',
        estilo: 'Ladrões, vigaristas e parasitas: encontra a falha em tudo e a transforma em oportunidade.',
        atributo_principal: 'agilidade',
        sequencias: ['Ladrão', 'Vigarista', 'Criptólogo', 'Prometeu', 'Ladrão de Sonhos', 'Parasita', 'Mentor do Engano', 'Cavalo de Troia do Destino', 'Verme do Tempo', 'O Erro']
    },
    {
        id: 'porta', emoji: '🚪',
        nome: 'Caminho do Aprendiz',
        estilo: 'Viajantes e guardiões de segredos: abre passagens onde não há nenhuma e some antes que alguém perceba.',
        atributo_principal: 'agilidade',
        sequencias: ['Aprendiz', 'Mestre de Truques', 'Astrólogo', 'Escriba', 'Viajante', 'Feiticeiro dos Segredos', 'Andarilho', 'Caminhante dos Planos', 'Chave das Estrelas', 'A Porta']
    },
    {
        id: 'visionario', emoji: '👁️',
        nome: 'Caminho do Espectador',
        estilo: 'Observadores e mestres da mente: lê pensamentos, molda sonhos e vence sem erguer a mão.',
        atributo_principal: 'mente',
        sequencias: ['Espectador', 'Telepata', 'Psiquiatra', 'Hipnotizador', 'Andarilho dos Sonhos', 'Manipulador', 'Tecelão de Sonhos', 'Discernidor', 'Autor', 'O Visionário']
    },
    {
        id: 'sol', emoji: '☀️',
        nome: 'Caminho do Bardo',
        estilo: 'Bardos, sacerdotes e juízes da luz: purifica o que toca, protege os seus e queima o que se esconde.',
        atributo_principal: 'espirito',
        sequencias: ['Bardo', 'Suplicante da Luz', 'Sumo Sacerdote Solar', 'Tabelião', 'Sacerdote da Luz', 'Sem Sombra', 'Mentor da Justiça', 'Buscador da Luz', 'Anjo Branco Puro', 'O Sol']
    },
    {
        id: 'tirano', emoji: '⚡',
        nome: 'Caminho do Marinheiro',
        estilo: 'Marinheiros que viram tempestade: força bruta, mar revolto e trovões que obedecem a uma só vontade.',
        atributo_principal: 'forca',
        sequencias: ['Marinheiro', 'Povo da Fúria', 'Navegante', 'Abençoado pelo Vento', 'Cantor do Oceano', 'Sepultador do Cataclismo', 'Rei do Mar', 'Calamidade', 'Deus do Trovão', 'O Tirano']
    },
    {
        id: 'enforcado', emoji: '🥀',
        nome: 'Caminho do Suplicante de Segredos',
        estilo: 'Ouvintes de preces proibidas: sussurra maldições, serve nas sombras e pastoreia o que ninguém vê.',
        atributo_principal: 'espirito',
        sequencias: ['Suplicante de Segredos', 'Ouvinte', 'Asceta das Sombras', 'Bispo das Rosas', 'Pastor', 'Cavaleiro Negro', 'Templário da Trindade', 'Presbítero Profano', 'Anjo Sombrio', 'O Enforcado']
    },
    {
        id: 'torre_branca', emoji: '📚',
        nome: 'Caminho do Leitor',
        estilo: 'Leitores, detetives e profetas: acumula conhecimento, resolve enigmas e antecipa o que vem.',
        atributo_principal: 'mente',
        sequencias: ['Leitor', 'Estudante de Raciocínio', 'Detetive', 'Polímata', 'Mestre em Misticismo', 'Profeta', 'Cognoscente', 'Anjo da Sabedoria', 'Olho Onisciente', 'A Torre Branca']
    },
    {
        id: 'trevas', emoji: '🌑',
        nome: 'Caminho do Insone',
        estilo: 'Vigias da noite: quem não dorme enxerga o que a escuridão esconde, acalma almas e semeia pesadelos.',
        atributo_principal: 'espirito',
        sequencias: ['Insone', 'Poeta da Meia-Noite', 'Pesadelo', 'Apaziguador de Almas', 'Bruxo Espiritual', 'Vigia Noturno', 'Bispo do Horror', 'Servo da Ocultação', 'Cavaleiro do Infortúnio', 'A Escuridão']
    },
    {
        id: 'morte', emoji: '💀',
        nome: 'Caminho do Coletor de Cadáveres',
        estilo: 'Coveiros e barqueiros dos mortos: conversa com espíritos, comanda os mortos-vivos e não teme o fim.',
        atributo_principal: 'espirito',
        sequencias: ['Coletor de Cadáveres', 'Coveiro', 'Médium Espiritual', 'Guia Espiritual', 'Porteiro', 'Imorredouro', 'Barqueiro', 'Cônsul da Morte', 'Imperador Pálido', 'A Morte']
    },
    {
        id: 'gigante', emoji: '🛡️',
        nome: 'Caminho do Guerreiro',
        estilo: 'Guerreiros, paladinos e cavaleiros: corpo treinado até o limite, honra e armadura contra qualquer ameaça.',
        atributo_principal: 'forca',
        sequencias: ['Guerreiro', 'Pugilista', 'Mestre de Armas', 'Paladino da Aurora', 'Guardião', 'Caçador de Demônios', 'Cavaleiro de Prata', 'Glória', 'Mão de Deus', 'O Gigante do Crepúsculo']
    },
    {
        id: 'demonessa', emoji: '🗡️',
        nome: 'Caminho do Assassino',
        estilo: 'Assassinos e bruxas: golpes precisos, maldições, doenças e desespero distribuídos com frieza.',
        atributo_principal: 'agilidade',
        sequencias: ['Assassino', 'Instigador', 'Bruxa', 'Demônia do Prazer', 'Demônia da Aflição', 'Demônia do Desespero', 'Demônia da Eterna Juventude', 'Demônia da Catástrofe', 'Demônia do Apocalipse', 'A Demônia']
    },
    {
        id: 'sacerdote_vermelho', emoji: '🔥',
        nome: 'Caminho do Caçador',
        estilo: 'Caçadores, incendiários e generais: provoca, conspira, faz arder e conduz a guerra e o clima.',
        atributo_principal: 'forca',
        sequencias: ['Caçador', 'Provocador', 'Piromaníaco', 'Conspirador', 'Ceifador', 'Cavaleiro Sangue de Ferro', 'Bispo da Guerra', 'Feiticeiro do Clima', 'Conquistador', 'O Sacerdote Vermelho']
    },
    {
        id: 'eremita', emoji: '📜',
        nome: 'Caminho do Espreitador de Mistérios',
        estilo: 'Espreitadores do oculto: estuda o misticismo, domina feitiços e constelações e guarda segredos demais.',
        atributo_principal: 'mente',
        sequencias: ['Espreitador de Mistérios', 'Estudioso de Combate', 'Bruxo', 'Professor de Pergaminhos', 'Mestre das Constelações', 'Misticólogo', 'Clarividente', 'Sábio', 'Imperador do Conhecimento', 'O Eremita']
    },
    {
        id: 'paragono', emoji: '⚙️',
        nome: 'Caminho do Erudito',
        estilo: 'Eruditos, artífices e alquimistas: entende como tudo funciona e constrói o que ninguém imaginou.',
        atributo_principal: 'mente',
        sequencias: ['Erudito', 'Arqueólogo', 'Avaliador', 'Artífice', 'Astrônomo', 'Alquimista', 'Estudioso Arcano', 'Mestre do Conhecimento', 'Iluminador', 'O Paragão']
    },
    {
        id: 'roda', emoji: '🎲',
        nome: 'Caminho do Monstro',
        estilo: 'Monstros, sortudos e profetas do acaso: instinto afiado, sorte torta e destino que dá voltas.',
        atributo_principal: 'agilidade',
        sequencias: ['Monstro', 'Robô', 'Sortudo', 'Sacerdote da Calamidade', 'Vencedor', 'Mago do Infortúnio', 'Caminhante do Caos', 'Adivinho', 'Serpente de Mercúrio', 'A Roda da Fortuna']
    },
    {
        id: 'lua', emoji: '🌙',
        nome: 'Caminho do Apotecário',
        estilo: 'Apotecários, domadores e vampiros: poções, feras e sangue antigo sob a luz da lua.',
        atributo_principal: 'espirito',
        sequencias: ['Apotecário', 'Domador de Feras', 'Vampiro', 'Professor de Poções', 'Estudioso Escarlate', 'Rei Xamã', 'Grande Invocador', 'Doador de Vida', 'Deusa da Beleza', 'A Lua']
    },
    {
        id: 'mae', emoji: '🌱',
        nome: 'Caminho do Plantador',
        estilo: 'Plantadores, médicos e druidas: cultiva, cura e faz crescer a vida — ou a deixa murchar.',
        atributo_principal: 'espirito',
        sequencias: ['Plantador', 'Médico', 'Sacerdote da Colheita', 'Biólogo', 'Druida', 'Alquimista Ancestral', 'Carregador de Caixão', 'Matriarca Desolada', 'Caminhante da Natureza', 'A Mãe']
    },
    {
        id: 'acorrentado', emoji: '⛓️',
        nome: 'Caminho do Prisioneiro',
        estilo: 'Prisioneiros, lobisomens e mortos-vivos: aguenta a dor e a loucura e as transforma em fúria.',
        atributo_principal: 'forca',
        sequencias: ['Prisioneiro', 'Lunático', 'Lobisomem', 'Zumbi', 'Espectro', 'Fantoche', 'Discípulo do Silêncio', 'Mal Ancestral', 'Abominação', 'O Acorrentado']
    },
    {
        id: 'abismo', emoji: '😈',
        nome: 'Caminho do Criminoso',
        estilo: 'Criminosos que viram diabos: instintos sem freio, sangue, desejo e corrupção cada vez mais fundos.',
        atributo_principal: 'forca',
        sequencias: ['Criminoso', 'Anjo Sem Asas', 'Assassino em Série', 'Diabo', 'Apóstolo do Desejo', 'Demônio', 'Tagarela', 'Arquiduque Sangrento', 'Monarca Imundo', 'O Abismo']
    },
    {
        id: 'imperador_negro', emoji: '👑',
        nome: 'Caminho do Advogado',
        estilo: 'Advogados, subornadores e bárbaros: acha brechas nas regras, compra o que precisa e dobra a ordem a seu favor.',
        atributo_principal: 'mente',
        sequencias: ['Advogado', 'Bárbaro', 'Subornador', 'Barão da Corrupção', 'Mentor da Desordem', 'Conde dos Caídos', 'Mago Frenético', 'Duque da Entropia', 'Príncipe da Abolição', 'O Imperador Negro']
    },
    {
        id: 'justiceiro', emoji: '⚖️',
        nome: 'Caminho do Árbitro',
        estilo: 'Árbitros, xerifes e juízes: impõe a lei, vigia, interroga e pune quem quebra as regras que estabeleceu.',
        atributo_principal: 'forca',
        sequencias: ['Árbitro', 'Xerife', 'Interrogador', 'Juiz', 'Paladino Disciplinar', 'Mago Imperativo', 'Caçador do Caos', 'Equilibrador', 'Mão da Ordem', 'O Justiciário']
    }
];

// Lista usada na narração de abertura: "🃏 Caminho do Vidente → O Tolo"
const listaCaminhos = caminhos.map(c => `${c.emoji} *${c.nome}* → _${c.sequencias[c.sequencias.length - 1]}_`).join('\n');

module.exports = {
    intro: [
        `🌫️ _Existe uma névoa sobre a cidade que nunca se dissipa por completo. Dizem que ela é feita de segredos que ninguém teve coragem de contar em voz alta._`,

        `Aqui, o mundo comum e o mundo oculto dividem as mesmas ruas. De dia: padarias, jornais e operários a caminho da fábrica. À noite: sussurros, rituais e coisas que respondem quando alguém as chama pelo nome certo.`,

        `🧪 *Os Beyonders*\n\nPoucos conhecem a verdade: existem *poções* capazes de transformar quem as bebe. Quem sobrevive à primeira passa a trilhar um *Caminho* — uma escada de dez degraus, da *Sequência 9* (o começo, frágil e cheio de dúvidas) até a *Sequência 0* (o topo, onde quase ninguém chega).`,

        `🧬 *Vinte e dois caminhos, vinte e duas maneiras de existir*\n\nCada caminho leva o nome do seu primeiro degrau e termina numa divindade:\n\n${listaCaminhos}\n\nVocê escolherá um deles com *!rpg caminho* — e a escolha é para sempre.`,

        `⚖️ *O preço de cada degrau*\n\nBeber a poção é só o começo. Ela precisa ser *digerida*: você tem de *viver o papel* do seu caminho até que ele deixe de ser uma máscara e vire parte de você. Quem tenta subir depressa demais acumula *instabilidade* — e quem passa do limite perde o controle de si mesmo.`,

        `🌿 *Ingredientes e perigos*\n\nCada poção pede ingredientes que só existem onde a névoa é mais densa: becos esquecidos, cemitérios, catedrais abandonadas, florestas que sussurram e ruínas sob o mar. Explore, cumpra missões e junte o que precisa — quanto mais alto você for, mais fundo terá de ir.`,

        `⚔️ *Entre Beyonders*\n\nOs caminhos não são iguais entre si: cada um leva vantagem sobre quatro rivais e sofre contra outros quatro. Nos duelos vence quem lê melhor o adversário e gere melhor a própria energia — aqui, a sorte não decide nada.`,

        `🔮 _A névoa se move. Em algum lugar, algo acaba de notar que você existe..._`
    ],

    caminhos
};
