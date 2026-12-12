// modulos/rpg/dados/jjk_clas.js
// Universo 2 — clãs, atributos-base, níveis e técnicas herdadas.
// Os perfis ponderados são uma primeira tradução dos traços do plano para a
// futura entrega 7C; estão centralizados aqui para poderem ser ajustados sem
// alterar o algoritmo de cadastro.

const BASE_POR_NIVEL = Object.freeze({ dom: 10, padrao: 5, limitado: 2 });

const clas = [
    {
        id: 'gojo', nome: 'Gojo', aliases: ['clã gojo', 'gojo'],
        fama: 'Grande', ordem_fama: 1, lendario: true,
        tecnica_herdada: 'Ilimitado e Olhos Seis (parciais)',
        dom: ['controle_energia', 'percepcao', 'energia'],
        limitado: ['vigor', 'armas'],
        perfil: { energia: 3, estrategia: 2, tradicao: 1 }
    },
    {
        id: 'zenin_tecnica', nome: 'Zen’in (Técnica)', aliases: ['zenin tecnica', 'zenin (tecnica)', 'zenin', 'zen in tecnica', 'zen in (tecnica)'],
        fama: 'Grande', ordem_fama: 1, lendario: false,
        tecnica_herdada: 'Projeção ou Dez Sombras (a definir pelo perfil no cadastro)',
        opcoes_tecnica: ['Projeção', 'Dez Sombras'],
        dom: ['velocidade', 'controle_corporal', 'controle_energia'],
        limitado: ['vontade'],
        perfil: { tradicao: 3, estrategia: 2, armas: 1 }
    },
    {
        id: 'zenin_sem_energia', nome: 'Zen’in (Sem Energia)', aliases: ['zenin sem energia', 'zenin (sem energia)', 'zenin sem energia amaldiçoada', 'zen in sem energia', 'zen in (sem energia)'],
        fama: 'Grande (ramo)', ordem_fama: 1, lendario: false,
        tecnica_herdada: 'Nenhuma; ramo sem energia amaldiçoada',
        dom: ['forca', 'velocidade', 'agilidade', 'vigor', 'armas'],
        limitado: ['energia', 'encantamento'],
        tetos_especiais: { energia: 10 },
        perfil: { corpo: 3, rebeldia: 2, instinto: 1 }
    },
    {
        id: 'kamo', nome: 'Kamo', aliases: ['clã kamo', 'kamo'],
        fama: 'Grande', ordem_fama: 1, lendario: false,
        tecnica_herdada: 'Manipulação de Sangue',
        dom: ['controle_energia', 'encantamento', 'vigor'],
        limitado: ['velocidade'],
        perfil: { tradicao: 3, estrategia: 2, equipe: 1 }
    },
    {
        id: 'inumaki', nome: 'Inumaki', aliases: ['clã inumaki', 'inumaki'],
        fama: 'Reconhecido', ordem_fama: 2, lendario: false,
        tecnica_herdada: 'Fala Amaldiçoada',
        dom: ['energia', 'encantamento', 'controle_energia'],
        limitado: ['vigor', 'forca'],
        perfil: { sacrificio: 3, equipe: 2, energia: 1 }
    },
    {
        id: 'okkotsu', nome: 'Okkotsu', aliases: ['clã okkotsu', 'okkotsu'],
        fama: 'Reconhecido', ordem_fama: 2, lendario: true,
        tecnica_herdada: 'Reserva de energia colossal',
        dom: ['energia', 'encantamento'],
        limitado: ['controle_energia', 'agilidade'],
        perfil: { equipe: 3, energia: 2, sacrificio: 1 }
    },
    {
        id: 'ino', nome: 'Ino', aliases: ['clã ino', 'ino'],
        fama: 'Menor', ordem_fama: 3, lendario: false,
        tecnica_herdada: 'Invocação de feras auspiciosas',
        dom: ['intelecto', 'percepcao', 'controle_energia'],
        limitado: ['forca'],
        perfil: { instinto: 3, estrategia: 2, equipe: 1 }
    },
    {
        id: 'nitta', nome: 'Nitta', aliases: ['clã nitta', 'nitta'],
        fama: 'Menor', ordem_fama: 3, lendario: false,
        tecnica_herdada: 'Contenção e primeiros socorros',
        dom: ['controle_energia', 'vontade', 'vigor'],
        limitado: ['velocidade'],
        perfil: { equipe: 3, estrategia: 2, sacrificio: 1 }
    },
    {
        id: 'kugisaki', nome: 'Kugisaki', aliases: ['clã kugisaki', 'kugisaki'],
        fama: 'Menor', ordem_fama: 3, lendario: false,
        tecnica_herdada: 'Bonecos de palha e ressonância',
        dom: ['encantamento', 'sensacao', 'armas'],
        limitado: ['vigor'],
        perfil: { rebeldia: 3, armas: 2, corpo: 1 }
    },
    {
        id: 'miwa', nome: 'Miwa', aliases: ['clã miwa', 'miwa'],
        fama: 'Menor', ordem_fama: 3, lendario: false,
        tecnica_herdada: 'Escola de espada e Domínio Simples',
        dom: ['armas', 'controle_corporal', 'sensacao'],
        limitado: ['energia'],
        perfil: { armas: 3, tradicao: 2, equipe: 1 }
    },
    {
        id: 'itadori_despertados', nome: 'Itadori (Despertados)', aliases: ['itadori despertados', 'itadori', 'despertados'],
        fama: 'Sem linhagem', ordem_fama: 4, lendario: false,
        tecnica_herdada: 'Nenhuma; família comum que despertou',
        dom: ['vigor', 'forca', 'vontade'],
        limitado: ['controle_energia', 'encantamento'],
        perfil: { sacrificio: 3, corpo: 2, equipe: 1 }
    }
];

function normalizarChave(valor) {
    return String(valor || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('pt')
        .replace(/[’'`]/g, ' ')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim().replace(/\s+/g, ' ');
}

function obterCla(valor) {
    const chave = normalizarChave(valor);
    if (!chave) return null;
    return clas.find(c => [c.id, c.nome, ...(c.aliases || [])].some(n => normalizarChave(n) === chave)) || null;
}

function nivelDoAtributo(clanId, atributo) {
    const cla = obterCla(clanId);
    if (!cla) return 'padrao';
    if ((cla.dom || []).includes(atributo)) return 'dom';
    if ((cla.limitado || []).includes(atributo)) return 'limitado';
    return 'padrao';
}

function atributosIniciais(clanId, chavesAtributos) {
    const cla = obterCla(clanId);
    if (!cla || !Array.isArray(chavesAtributos)) return null;
    return Object.fromEntries(chavesAtributos.map(chave => [
        chave,
        BASE_POR_NIVEL[nivelDoAtributo(cla.id, chave)]
    ]));
}

function tetoEspecial(clanId, atributo) {
    const cla = obterCla(clanId);
    const teto = cla && cla.tetos_especiais && cla.tetos_especiais[atributo];
    return Number.isFinite(teto) ? teto : null;
}

module.exports = {
    clas,
    BASE_POR_NIVEL,
    obterCla,
    normalizarChave,
    nivelDoAtributo,
    atributosIniciais,
    tetoEspecial
};
