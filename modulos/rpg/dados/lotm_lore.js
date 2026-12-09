// modulos/rpg/dados/lotm_lore.js
// Universo 1 — Lord of the Mysteries: narração de abertura e caminhos.
//
// Quem lê este arquivo:
//   narrador.js   → intro (lista de mensagens enviadas em sequência, com pausa de "digitando")
//                   — aparece no !universo info 1 e logo depois do cadastro
//   progressao.js → caminhos (!rpg caminho, treinar, avancar)
//   textos.js     → nome do caminho e título da Sequência na ficha (!rpg perfil)
//
// CAMINHOS: cada um tem
//   id                  → o MESMO id usado em lotm_pocoes.js (formulas/papeis) e lotm_duelo.js (vantagens/habilidades)
//   nome                → mostrado ao jogador ("Caminho do Tolo")
//   estilo              → uma frase de apresentação na lista de caminhos
//   atributo_principal  → forca | agilidade | mente | espirito (+2 ao escolher, +1 a cada avanço)
//   sequencias          → 10 títulos, da Sequência 9 (índice 0) até a Sequência 0 (índice 9)
//
// Títulos de Sequência: ajuste à vontade para a tradução que preferir — só a ordem importa.

module.exports = {
    intro: [
        `🌫️ _Existe uma névoa sobre a cidade que nunca se dissipa por completo. Dizem que ela é feita de segredos que ninguém teve coragem de contar em voz alta._`,

        `Aqui, o mundo comum e o mundo oculto dividem as mesmas ruas. De dia: padarias, jornais e operários a caminho da fábrica. À noite: sussurros, rituais e coisas que respondem quando alguém as chama pelo nome certo.`,

        `🧪 *Os Beyonders*\n\nPoucos conhecem a verdade: existem *poções* capazes de transformar quem as bebe. Quem sobrevive à primeira passa a trilhar um *Caminho* — uma escada de dez degraus, da *Sequência 9* (o começo, frágil e cheio de dúvidas) até a *Sequência 0* (o topo, onde quase ninguém chega).`,

        `🧬 *Seis caminhos, seis maneiras de existir*\n\n🃏 *Tolo* — ilusões, adivinhação e farsas\n🚪 *Porta* — travessias, segredos e passagens\n🪙 *Erro* — furtos, falhas e trapaças\n🧠 *Visionário* — mentes, sonhos e sugestões\n☀️ *Sol* — luz, ordem e justiça\n⚡ *Tirano* — tempestades, mar e trovões\n\nVocê escolherá um deles com *!rpg caminho* — e a escolha é para sempre.`,

        `⚖️ *O preço de cada degrau*\n\nBeber a poção é só o começo. Ela precisa ser *digerida*: você tem de *viver o papel* do seu caminho até que ele deixe de ser uma máscara e vire parte de você. Quem tenta subir depressa demais acumula *instabilidade* — e quem passa do limite perde o controle de si mesmo.`,

        `🌿 *Ingredientes e perigos*\n\nCada poção pede ingredientes que só existem onde a névoa é mais densa: becos esquecidos, cemitérios, catedrais abandonadas, florestas que sussurram e ruínas sob o mar. Explore, cumpra missões e junte o que precisa — quanto mais alto você for, mais fundo terá de ir.`,

        `⚔️ *Entre Beyonders*\n\nOs caminhos não são iguais entre si: cada um leva vantagem sobre dois rivais e sofre contra outros dois. Nos duelos vence quem lê melhor o adversário e gere melhor a própria energia — aqui, a sorte não decide nada.`,

        `🔮 _A névoa se move. Em algum lugar, algo acaba de notar que você existe..._`
    ],

    caminhos: [
        {
            id: 'tolo',
            nome: 'Caminho do Tolo',
            estilo: 'Videntes, palhaços e ilusionistas: engana, adivinha e escapa. Vive de ler pessoas e de mentiras bem contadas.',
            atributo_principal: 'mente',
            sequencias: ['Vidente', 'Palhaço', 'Mágico', 'Sem Rosto', 'Marionetista', 'Feiticeiro Bizarro', 'Erudito de Outrora', 'Invocador de Milagres', 'Atendente dos Mistérios', 'O Tolo']
        },
        {
            id: 'porta',
            nome: 'Caminho da Porta',
            estilo: 'Viajantes e guardiões de segredos: abre passagens onde não há nenhuma e some antes que alguém perceba.',
            atributo_principal: 'agilidade',
            sequencias: ['Aprendiz', 'Mestre das Travessuras', 'Astrólogo', 'Escriba', 'Viajante', 'Feiticeiro dos Segredos', 'Andarilho', 'Caminhante dos Planos', 'Chave das Estrelas', 'A Porta']
        },
        {
            id: 'erro',
            nome: 'Caminho do Erro',
            estilo: 'Gatunos, trapaceiros e parasitas: encontra a falha em tudo e a transforma em oportunidade.',
            atributo_principal: 'agilidade',
            sequencias: ['Gatuno', 'Trapaceiro', 'Criptólogo', 'Prometeu', 'Ladrão de Sonhos', 'Parasita', 'Mentor da Fraude', 'Cavalo de Troia do Destino', 'Verme do Tempo', 'O Erro']
        },
        {
            id: 'visionario',
            nome: 'Caminho do Visionário',
            estilo: 'Observadores e mestres da mente: lê pensamentos, molda sonhos e vence sem erguer a mão.',
            atributo_principal: 'mente',
            sequencias: ['Espectador', 'Telepata', 'Psiquiatra', 'Hipnotizador', 'Andarilho dos Sonhos', 'Manipulador', 'Tecelão de Sonhos', 'Discernidor', 'Autor', 'O Visionário']
        },
        {
            id: 'sol',
            nome: 'Caminho do Sol',
            estilo: 'Bardos, sacerdotes e juízes da luz: purifica o que toca, protege os seus e queima o que se esconde.',
            atributo_principal: 'espirito',
            sequencias: ['Bardo', 'Suplicante da Luz', 'Sumo Sacerdote Solar', 'Tabelião', 'Sacerdote da Luz', 'Sem Sombra', 'Mentor da Justiça', 'Buscador da Luz', 'Anjo Branco Puro', 'O Sol']
        },
        {
            id: 'tirano',
            nome: 'Caminho do Tirano',
            estilo: 'Marinheiros que viram tempestade: força bruta, mar revolto e trovões que obedecem a uma só vontade.',
            atributo_principal: 'forca',
            sequencias: ['Marinheiro', 'Povo da Fúria', 'Navegante', 'Abençoado pelo Vento', 'Menestrel do Oceano', 'Arauto do Cataclismo', 'Rei do Mar', 'Calamidade', 'Deus do Trovão', 'O Tirano']
        }
    ]
};
