// modulos/rpg/dados/jjk_escola.js
// Universo 2 — Escola Jujutsu: horários, aulas, banco fixo de perguntas e regras.
//
// Tudo é determinístico e "lazy": não existe cron. A presença é decidida pelo
// relógio de Maputo no momento em que o jogador usa !escola. As faltas são
// contadas na consulta — quem ficou dias fora recebe todas de uma vez.
//
// Para balancear, mexa só nos números/listas deste arquivo.

const CONFIG = {
    janela_min: 30,                 // duração da aula: 13:00–13:30 / 19:00–19:30
    pre_aviso_min: 10,              // aviso no grupo começa 10 min antes do turno
    resposta_extra_min: 10,         // tempo extra para responder após o fim da janela
    multiplicador_nota: { A: 2, B: 1.5, C: 1 },
    xp_base: 12,                    // acima do treino pessoal (10); a nota multiplica
    ded_base: 12,                   // dedicação da aula; a nota multiplica
    defasagem_max: 10,              // 10 × 4% = −40%
    perda_por_ponto: 0.04,
    reposicao_qtd: 2,               // !escola repor remove 2 pontos
    reposicao_custo: 150,           // em Iene
    bonus_semanal: 50,              // 4 de 5 dias úteis assistidos
    presencas_max: 60,              // histórico curto no banco
    cura_fracao: 0.25               // aula de sábado recupera 25% das energias
};

const NOME_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const NOME_DIA_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Dois turnos por dia, a MESMA aula nos dois. Basta assistir a um.
const TURNOS = [
    { id: '13h', hora: 13, nome: 'Turno das 13h' },
    { id: '19h', hora: 19, nome: 'Turno das 19h' }
];

// diaSemana: 0 = domingo ... 6 = sábado.
// atributos: chaves de dados/jjk_atributos.js.
// extra: aula que aceita um atributo livre (sexta).
// cura: aula opcional que também recupera energias (sábado).
const AULAS = {
    1: {
        id: 'teoria', emoji: '📘', nome: 'Teoria de Energia', professor: 'Yaga',
        atributos: ['energia', 'controle_energia', 'intelecto'],
        fala: 'Energia não é força bruta. É escolha, economia e leitura do que você tem.',
        perguntas: [
            {
                pergunta: 'O que a energia amaldiçoada representa na prática?',
                opcoes: [
                    { texto: 'A energia que nasce das emoções humanas e pode ser moldada por feiticeiros.', peso: 3 },
                    { texto: 'Uma força puramente física, igual para todo mundo.', peso: 2 },
                    { texto: 'Um tipo de sorte que só aparece em combate.', peso: 1 }
                ]
            },
            {
                pergunta: 'Qual atitude mostra melhor controle de energia?',
                opcoes: [
                    { texto: 'Gastar só o necessário e manter a reserva estável.', peso: 3 },
                    { texto: 'Evitar medir a reserva e confiar no instinto.', peso: 2 },
                    { texto: 'Usar tudo de uma vez para impressionar.', peso: 1 }
                ]
            },
            {
                pergunta: 'Por que estudar teoria antes de lutar?',
                opcoes: [
                    { texto: 'Entender o fluxo e os limites evita desperdício e erros.', peso: 3 },
                    { texto: 'Ajuda a reconhecer padrões, mas não substitui a prática.', peso: 2 },
                    { texto: 'Teoria não serve para nada em combate.', peso: 1 }
                ]
            }
        ]
    },
    2: {
        id: 'corpo', emoji: '🥋', nome: 'Combate Corpo a Corpo', professor: 'Nanami',
        atributos: ['forca', 'vigor', 'controle_corporal'],
        fala: 'Um golpe certo vale mais que dez apressados. Firme a base e escolha o momento.',
        perguntas: [
            {
                pergunta: 'Antes de um golpe forte, o mais importante é...',
                opcoes: [
                    { texto: 'Firmar a base e escolher o momento certo.', peso: 3 },
                    { texto: 'Atacar com toda a força, mesmo sem equilíbrio.', peso: 2 },
                    { texto: 'Gritar o mais alto possível.', peso: 1 }
                ]
            },
            {
                pergunta: 'Como o vigor ajuda no combate?',
                opcoes: [
                    { texto: 'Sustenta o corpo e permite continuar depois de um impacto.', peso: 3 },
                    { texto: 'Aumenta a resistência, mas não substitui técnica.', peso: 2 },
                    { texto: 'Deixa o golpe mais bonito.', peso: 1 }
                ]
            },
            {
                pergunta: 'O que o controle corporal treina?',
                opcoes: [
                    { texto: 'Equilíbrio, precisão e economia de movimento.', peso: 3 },
                    { texto: 'Só a respiração e a postura.', peso: 2 },
                    { texto: 'Apenas flexibilidade para poses.', peso: 1 }
                ]
            }
        ]
    },
    3: {
        id: 'armas', emoji: '🗡️', nome: 'Armas e Domínio Simples', professor: 'Kusakabe',
        atributos: ['armas', 'agilidade'],
        fala: 'A arma é uma extensão do corpo. Se você não conhece o próprio alcance, ela mente para você.',
        perguntas: [
            {
                pergunta: 'Qual é a base do domínio simples?',
                opcoes: [
                    { texto: 'Criar uma proteção simples e eficiente com a própria energia.', peso: 3 },
                    { texto: 'Reduzir o dano com uma barreira básica.', peso: 2 },
                    { texto: 'Copiar a técnica do adversário.', peso: 1 }
                ]
            },
            {
                pergunta: 'Ao usar uma arma amaldiçoada, o essencial é...',
                opcoes: [
                    { texto: 'Conhecer o alcance, o peso e o tempo da própria arma.', peso: 3 },
                    { texto: 'Treinar o manejo até ele ficar natural.', peso: 2 },
                    { texto: 'Escolher sempre a maior arma possível.', peso: 1 }
                ]
            },
            {
                pergunta: 'Agilidade em combate significa...',
                opcoes: [
                    { texto: 'Reagir e se reposicionar sem perder o equilíbrio.', peso: 3 },
                    { texto: 'Mudar de posição rapidamente, mesmo sem plano.', peso: 2 },
                    { texto: 'Correr sem direção.', peso: 1 }
                ]
            }
        ]
    },
    4: {
        id: 'percepcao', emoji: '👁️', nome: 'Percepção e Sensação', professor: 'Mei Mei',
        atributos: ['percepcao', 'sensacao'],
        fala: 'Observe antes de reagir. O que você não percebe costuma cobrar mais caro.',
        perguntas: [
            {
                pergunta: 'Percepção permite...',
                opcoes: [
                    { texto: 'Ler a energia e perceber maldições antes que ataquem.', peso: 3 },
                    { texto: 'Notar detalhes do ambiente e do fluxo ao redor.', peso: 2 },
                    { texto: 'Ver no escuro como um animal.', peso: 1 }
                ]
            },
            {
                pergunta: 'Sensação de combate é...',
                opcoes: [
                    { texto: 'O instinto treinado para antecipar golpes e perigos.', peso: 3 },
                    { texto: 'Uma reação que melhora com experiência.', peso: 2 },
                    { texto: 'Um sentimento sem relação com luta.', peso: 1 }
                ]
            },
            {
                pergunta: 'O que fazer ao perceber uma presença ambígua?',
                opcoes: [
                    { texto: 'Observar o fluxo e confirmar antes de agir.', peso: 3 },
                    { texto: 'Recuar e avisar alguém.', peso: 2 },
                    { texto: 'Atacar imediatamente.', peso: 1 }
                ]
            }
        ]
    },
    5: {
        id: 'exorcismo', emoji: '🌫️', nome: 'Prática de Exorcismo', professor: 'Gojo',
        atributos: ['velocidade', 'vontade'],
        extra: true,                    // "qualquer um": o jogador escolhe um terceiro atributo
        fala: 'Exorcizar não é fazer barulho. É resolver o problema e sair com todos vivos.',
        perguntas: [
            {
                pergunta: 'O que define um exorcismo bem feito?',
                opcoes: [
                    { texto: 'Eliminar a maldição protegendo civis e controlando o custo.', peso: 3 },
                    { texto: 'Encerrar rápido, mesmo deixando rastros.', peso: 2 },
                    { texto: 'Destruir tudo ao redor.', peso: 1 }
                ]
            },
            {
                pergunta: 'Diante de uma maldição mais forte, a vontade serve para...',
                opcoes: [
                    { texto: 'Manter o foco e continuar agindo mesmo com medo.', peso: 3 },
                    { texto: 'Insistir sem mudar de estratégia.', peso: 2 },
                    { texto: 'Aumentar a força física automaticamente.', peso: 1 }
                ]
            },
            {
                pergunta: 'Velocidade no exorcismo deve ser usada para...',
                opcoes: [
                    { texto: 'Chegar antes, reposicionar e encerrar sem desperdício.', peso: 3 },
                    { texto: 'Ganhar tempo enquanto pensa na próxima ação.', peso: 2 },
                    { texto: 'Correr em linha reta.', peso: 1 }
                ]
            }
        ]
    },
    6: {
        id: 'reversa', emoji: '✨', nome: 'Energia Reversa', professor: 'Ieiri',
        atributos: ['encantamento'],
        opcional: true,
        cura: true,
        fala: 'Cura não é milagre. É controle. Se você errar o fluxo, piora o que já estava ruim.',
        perguntas: [
            {
                pergunta: 'Energia reversa é...',
                opcoes: [
                    { texto: 'Converter energia amaldiçoada em energia que restaura.', peso: 3 },
                    { texto: 'Um tipo de cura que exige precisão.', peso: 2 },
                    { texto: 'Uma energia que só serve para atacar.', peso: 1 }
                ]
            },
            {
                pergunta: 'Ao tratar um ferimento com energia reversa, o essencial é...',
                opcoes: [
                    { texto: 'Controlar o fluxo e respeitar o limite do corpo.', peso: 3 },
                    { texto: 'Fechar o ferimento primeiro e observar depois.', peso: 2 },
                    { texto: 'Aplicar o máximo de energia possível.', peso: 1 }
                ]
            },
            {
                pergunta: 'Por que a energia reversa é difícil?',
                opcoes: [
                    { texto: 'Exige precisão e compreensão do próprio fluxo.', peso: 3 },
                    { texto: 'Porque consome muita energia e exige treino.', peso: 2 },
                    { texto: 'Porque precisa de sorte.', peso: 1 }
                ]
            }
        ]
    }
};

// ── Relógio de Maputo (sem cron) ────────────────────────────────

const FMT_MAPUTO = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Maputo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false
});

function dois(n) {
    return String(n).padStart(2, '0');
}

// { dia:'YYYY-MM-DD', diaSemana:0-6, hora, minuto, minutos }
function infoMaputo(ts = Date.now()) {
    const partes = FMT_MAPUTO.formatToParts(new Date(ts));
    const valor = (tipo) => Number((partes.find(p => p.type === tipo) || {}).value) || 0;
    const ano = valor('year');
    const mes = valor('month');
    const dia = valor('day');
    let hora = valor('hour');
    if (hora === 24) hora = 0;
    const minuto = valor('minute');
    const chave = `${ano}-${dois(mes)}-${dois(dia)}`;
    return {
        dia: chave,
        diaSemana: diaSemanaDe(chave),
        hora,
        minuto,
        minutos: hora * 60 + minuto
    };
}

// 'YYYY-MM-DD' + n dias, sem depender do fuso do servidor.
function somarDia(chave, n) {
    const [ano, mes, dia] = String(chave).split('-').map(Number);
    const dt = new Date(Date.UTC(ano, mes - 1, dia + n));
    return `${dt.getUTCFullYear()}-${dois(dt.getUTCMonth() + 1)}-${dois(dt.getUTCDate())}`;
}

function diaSemanaDe(chave) {
    const [ano, mes, dia] = String(chave).split('-').map(Number);
    return new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay();
}

// ── Consulta de aulas e turnos ──────────────────────────────────

function aulaDoDia(diaSemana) {
    return AULAS[diaSemana] || null;
}

function aulaDaData(chave) {
    return aulaDoDia(diaSemanaDe(chave));
}

function aulasDaSemana() {
    return Object.keys(AULAS).map(Number).sort((a, b) => a - b)
        .map(diaSemana => ({ diaSemana, dia: NOME_DIA[diaSemana], aula: AULAS[diaSemana] }));
}

// Turno aberto agora (0 a 30 min depois do início), ou null.
function turnoAberto(minutos) {
    return TURNOS.find(t => minutos >= t.hora * 60 && minutos < t.hora * 60 + CONFIG.janela_min) || null;
}

// Turno em aviso: 10 min antes até o fim da janela.
function turnoEmAviso(minutos) {
    return TURNOS.find(t => {
        const inicio = t.hora * 60 - CONFIG.pre_aviso_min;
        const fim = t.hora * 60 + CONFIG.janela_min;
        return minutos >= inicio && minutos < fim;
    }) || null;
}

// Estado dos dois turnos de hoje (aberto / passou / futuro).
function statusTurnos(info) {
    return TURNOS.map(turno => {
        const inicio = turno.hora * 60;
        const fim = inicio + CONFIG.janela_min;
        let estado = 'futuro';
        if (info.minutos >= inicio && info.minutos < fim) estado = 'aberto';
        else if (info.minutos >= fim) estado = 'passou';
        return { turno, estado, faltam: Math.max(0, inicio - info.minutos) };
    });
}

// Próximo turno com aula a partir de agora (hoje ou nos próximos 7 dias).
function proximoTurno(info) {
    for (let offset = 0; offset <= 7; offset++) {
        const dia = somarDia(info.dia, offset);
        const aula = aulaDaData(dia);
        if (!aula) continue;
        for (const turno of TURNOS) {
            const alvo = offset * 1440 + turno.hora * 60;
            const faltam = alvo - info.minutos;
            if (faltam < 0) continue;
            return { dia, diaSemana: diaSemanaDe(dia), aula, turno, faltam, hoje: offset === 0 };
        }
    }
    return null;
}

// Fator de rendimento do treino (1 = sem defasagem; 0,6 = defasagem máxima).
function fatorDefasagem(personagem) {
    const e = personagem && personagem.escola;
    if (!e || !e.matriculado) return 1;
    const pontos = Math.max(0, Math.min(CONFIG.defasagem_max, Number(e.defasagem) || 0));
    return 1 - pontos * CONFIG.perda_por_ponto;
}

// ── Perguntas (banco fixo, escolha determinística) ──────────────

function hash(texto) {
    let h = 5381;
    const s = String(texto || '');
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h;
}

function escolherPergunta(aula, dia, sender) {
    const i = hash(`${dia}|${sender}|${aula.id}`) % aula.perguntas.length;
    return { indice: i, pergunta: aula.perguntas[i] };
}

// A melhor resposta vale A, a intermediária B e a ruim C.
function notaDaOpcao(opcao) {
    if (!opcao) return 'C';
    if (opcao.peso >= 3) return 'A';
    if (opcao.peso === 2) return 'B';
    return 'C';
}

module.exports = {
    CONFIG, AULAS, TURNOS, NOME_DIA, NOME_DIA_CURTO,
    infoMaputo, somarDia, diaSemanaDe,
    aulaDoDia, aulaDaData, aulasDaSemana,
    turnoAberto, turnoEmAviso, statusTurnos, proximoTurno,
    fatorDefasagem, escolherPergunta, notaDaOpcao
};
