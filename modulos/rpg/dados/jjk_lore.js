// modulos/rpg/dados/jjk_lore.js
// Universo 2 — especializações, títulos por grau e abertura narrativa original.

const caminhos = [
    {
        id: 'reforco', emoji: '🥋', nome: 'Reforço Amaldiçoado',
        estilo: 'Canaliza energia pelo corpo para resistir, avançar e acertar golpes precisos.',
        atributo_principal: 'controle_corporal',
        sequencias: ['Aprendiz', 'Praticante', 'Operador', 'Veterano', 'Especialista']
    },
    {
        id: 'ferramentas', emoji: '🗡️', nome: 'Ferramentas Amaldiçoadas',
        estilo: 'Lê, prepara e maneja ferramentas carregadas de energia amaldiçoada.',
        atributo_principal: 'armas',
        sequencias: ['Aprendiz', 'Praticante', 'Operador', 'Veterano', 'Especialista']
    },
    {
        id: 'shikigami', emoji: '🐾', nome: 'Shikigami',
        estilo: 'Invoca e comanda manifestações espirituais por meio de energia e vínculo.',
        atributo_principal: 'energia',
        sequencias: ['Aprendiz', 'Praticante', 'Operador', 'Veterano', 'Especialista']
    },
    {
        id: 'selos_barreiras', emoji: '🪬', nome: 'Selos e Barreiras',
        estilo: 'Estuda padrões, estabelece limites e altera o terreno com marcas e barreiras.',
        atributo_principal: 'intelecto',
        sequencias: ['Aprendiz', 'Praticante', 'Operador', 'Veterano', 'Especialista']
    },
    {
        id: 'energia_reversa', emoji: '✨', nome: 'Energia Reversa',
        estilo: 'Aprende a converter e controlar energia para sustentar técnicas de recuperação.',
        atributo_principal: 'controle_energia',
        sequencias: ['Aprendiz', 'Praticante', 'Operador', 'Veterano', 'Especialista']
    }
];

const papeis = {
    reforco: 'reforçar o corpo com precisão, proteger quem está ao seu lado e não desperdiçar energia em movimentos vazios.',
    ferramentas: 'conhecer cada ferramenta, cuidar dela e escolher a distância e o instante certos para usá-la.',
    shikigami: 'observar o vínculo com suas invocações, dar ordens claras e não tratar um aliado como objeto.',
    selos_barreiras: 'estudar o espaço antes de agir, preparar marcas com cuidado e proteger as pessoas dentro dos limites.',
    energia_reversa: 'controlar a energia com paciência, preservar forças e usar a recuperação com responsabilidade.'
};

module.exports = {
    intro: [
        '🌀 _A cidade continua funcionando, mesmo quando algo invisível se arrasta pelas paredes._',
        'Medos, rancores e perdas podem deixar resíduos. Quando esses sentimentos se acumulam, surgem maldições — e poucas pessoas conseguem percebê-las antes que seja tarde.',
        'Você despertou para esse lado oculto do mundo. Seu clã e sua técnica herdada fazem parte da história, mas não determinam o que você fará com esse legado.',
        'Na escola jujutsu, feiticeiros treinam, investigam ocorrências e partem para exorcizar ameaças. Cada missão exige preparo: as maldições não esperam que você esteja pronto.',
        'Escolha uma especialização, aprimore seu domínio e prove seu crescimento nos exames de grau. O avanço depende de treino, exorcismos concluídos, materiais e desempenho — nunca de sorte.',
        '_Em algum ponto da cidade, uma barreira acaba de se romper._'
    ],
    caminhos,
    papeis
};
