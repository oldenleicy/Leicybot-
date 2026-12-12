// modulos/rpg/dados/jjk_graus.js
// Universo 2 — requisitos de promoção, provas e materiais de avanço.
// Os números são parâmetros iniciais de balanceamento; a entrega 7K pode ajustá-los.

const CAMINHOS = ['reforco', 'ferramentas', 'shikigami', 'selos_barreiras', 'energia_reversa'];
const AUXILIARES = {
    1: ['Resíduo de Maldição', 'Talismã de Contenção', 'Relatório de Ocorrência'],
    2: ['Fragmento de Barreira', 'Cinza de Exorcismo', 'Registro de Campo'],
    3: ['Núcleo Instável', 'Selo de Alta Densidade', 'Relatório de Grau 1'],
    4: ['Vestígio de Domínio', 'Núcleo de Maldição Especial', 'Arquivo Confidencial']
};
const PRINCIPAIS = {
    reforco: ['Faixa de Treino Marcada', 'Placa de Impacto', 'Pino de Concreto Partido', 'Núcleo de Reforço Denso'],
    ferramentas: ['Limalha Amaldiçoada', 'Fragmento de Lâmina', 'Empunhadura Vinculada', 'Ferramenta de Grau Elevado'],
    shikigami: ['Pelo de Shikigami', 'Amuleto de Vínculo', 'Marca de Invocação', 'Núcleo de Invocação Antigo'],
    selos_barreiras: ['Papel de Barreira', 'Tinta de Selo', 'Placa de Inscrição', 'Matriz de Barreira Rara'],
    energia_reversa: ['Ampola de Energia Residual', 'Cristal de Conversão', 'Vial de Energia Estável', 'Núcleo de Conversão Pura']
};

const ingredientes = {};
for (const [tierTexto, nomes] of Object.entries(AUXILIARES)) {
    const tier = Number(tierTexto);
    nomes.forEach((nome, i) => {
        ingredientes[`aux_t${tier}_${i + 1}`] = { nome, tier, tipo: 'auxiliar' };
    });
}
for (const caminho of CAMINHOS) {
    PRINCIPAIS[caminho].forEach((nome, i) => {
        ingredientes[`${caminho}_t${i + 1}`] = { nome, tier: i + 1, tipo: 'principal' };
    });
}

const QTD_PRINCIPAL = [1, 1, 2, 2];
const QTD_AUXILIAR = [2, 3, 4, 5];
const formulas = {};
CAMINHOS.forEach((caminho, indiceCaminho) => {
    formulas[caminho] = QTD_PRINCIPAL.map((qtdPrincipal, patamar) => {
        const tier = patamar + 1;
        const a = (indiceCaminho + patamar) % 3 + 1;
        const b = (indiceCaminho + patamar + 1) % 3 + 1;
        return {
            ingredientes: [
                { id: `${caminho}_t${tier}`, qtd: qtdPrincipal },
                { id: `aux_t${tier}_${a}`, qtd: QTD_AUXILIAR[patamar] },
                { id: `aux_t${tier}_${b}`, qtd: QTD_AUXILIAR[patamar] }
            ]
        };
    });
});

module.exports = {
    max_patamar: 4, // Grau 4 → Grau 3 → Grau 2 → Grau 1 → Grau Especial
    ded_min: { 1: 100, 2: 350, 3: 800, 4: 1500 },
    exorcismos_min: { 1: 3, 2: 8, 3: 15, 4: 25 },
    // Cada prova consulta os quatro atributos derivados do motor antigo, na escala 0–30.
    provas: {
        1: { forca: 2, agilidade: 2, mente: 2, espirito: 2 },
        2: { forca: 4, agilidade: 4, mente: 3, espirito: 4 },
        3: { forca: 7, agilidade: 7, mente: 5, espirito: 6 },
        4: { forca: 12, agilidade: 12, mente: 10, espirito: 10 }
    },
    ingredientes,
    formulas
};
