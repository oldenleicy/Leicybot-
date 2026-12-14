// modulos/rpg/dados/lotm_duelo.js
// Universo 1 — vantagens entre caminhos e habilidades de duelo (LotM).
// O motor (combate.js) é o mesmo para todos os universos; este arquivo só fornece dados.
//
// HABILIDADES: liberadas por patamar (0=Seq9 ... 9=Seq0). Motor filtra por min_patamar.
//   tipo: 'fisico' | 'agil' | 'espiritual' | 'util'
//   atributo: atributo base do poder
//   mult: multiplicador (0 em util)
//   custo: energia
//   efeitos: escudo/cura/drenar/marcar/enfraquecer (suportados pelo combate.js)

const ANEL = [
    'tolo', 'erro', 'porta', 'visionario', 'sol', 'tirano',
    'enforcado', 'torre_branca', 'trevas', 'morte', 'gigante', 'demonessa',
    'sacerdote_vermelho', 'eremita', 'paragono', 'roda', 'lua', 'mae',
    'acorrentado', 'abismo', 'imperador_negro', 'justiceiro'
];

function montarVantagens() {
    const v = {};
    for (let i = 0; i < ANEL.length; i++) {
        const meu = ANEL[i];
        v[meu] = [];
        for (let passo = 1; passo <= 4; passo++) v[meu].push(ANEL[(i + passo) % ANEL.length]);
    }
    return v;
}

const VANTAGENS = montarVantagens();

module.exports = {
    vantagens: VANTAGENS,

    // Habilidades por caminho. IDs antigos mantidos.
    habilidades: {
        tolo: [
            { id: 'adivinhacao', nome: 'Adivinhação', emoji: '🔮', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { marcar: 1 }, desc: 'Lê o próximo movimento: seu próximo golpe contra o alvo causa +25% de dano.' },
            { id: 'acrobacia', nome: 'Acrobacia do Palhaço', emoji: '🤸', min_patamar: 1, custo: 8, tipo: 'agil', atributo: 'agilidade', mult: 1.25,
              efeitos: { escudo: 10 }, desc: 'Movimento acrobático que desvia e contra-ataca com leve proteção.' },
            { id: 'laminas_papel', nome: 'Lâminas de Papel', emoji: '🃏', min_patamar: 1, custo: 10, tipo: 'agil', atributo: 'agilidade', mult: 1.45,
              desc: 'Arremesso preciso de lâminas, rápido e difícil de ler.' },
            { id: 'chama_magica', nome: 'Chama Mágica', emoji: '🔥', min_patamar: 2, custo: 14, tipo: 'espiritual', atributo: 'mente', mult: 1.55,
              desc: 'Feitiço de fogo controlado do Mágico.' },
            { id: 'salto_magico', nome: 'Salto Mágico', emoji: '🌀', min_patamar: 2, custo: 9, tipo: 'util',
              efeitos: { marcar: 1, escudo: 12 }, desc: 'Salto impossível que reposiciona você e abre brecha no alvo.' },
            { id: 'ilusao', nome: 'Ilusão', emoji: '🌀', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.7,
              efeitos: { marcar: 1 }, desc: 'Cria uma ilusão que confunde e marca o alvo (+25% no próximo golpe).' },
            { id: 'marionete_espiritual', nome: 'Fios de Marionete', emoji: '🧵', min_patamar: 4, custo: 18, tipo: 'espiritual', atributo: 'espirito', mult: 1.8,
              efeitos: { enfraquecer: 2 }, desc: 'Fios espirituais atrapalham o alvo (-30% nos próximos 2 ataques).' },
            { id: 'milagre_tolo', nome: 'Milagre do Tolo', emoji: '🎭', min_patamar: 7, custo: 24, tipo: 'espiritual', atributo: 'espirito', mult: 2.1,
              efeitos: { cura: 18 }, desc: 'Um milagre absurdo que fere o inimigo e restaura você.' }
        ],

        erro: [
            { id: 'furto', nome: 'Furto', emoji: '🪙', min_patamar: 0, custo: 10, tipo: 'agil', atributo: 'agilidade', mult: 1.2,
              efeitos: { drenar: 12 }, desc: 'Rouba energia do oponente e causa dano leve.' },
            { id: 'golpe_vigarista', nome: 'Golpe Vigarista', emoji: '🎲', min_patamar: 1, custo: 11, tipo: 'agil', atributo: 'agilidade', mult: 1.45,
              efeitos: { marcar: 1 }, desc: 'Ataque sujo que explora uma abertura.' },
            { id: 'parasitar', nome: 'Parasitar', emoji: '🕷️', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.6,
              efeitos: { drenar: 18, enfraquecer: 1 }, desc: 'Parasita o alvo: drena energia e enfraquece seu próximo ataque.' },
            { id: 'roubo_pensamento', nome: 'Roubo de Pensamento', emoji: '💭', min_patamar: 4, custo: 17, tipo: 'espiritual', atributo: 'mente', mult: 1.7,
              efeitos: { marcar: 1, drenar: 10 }, desc: 'Rouba a intenção do alvo e antecipa o movimento.' },
            { id: 'brecha_erro', nome: 'Brecha do Erro', emoji: '🪤', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.0,
              efeitos: { enfraquecer: 2 }, desc: 'Força um erro fatal na ação do inimigo.' }
        ],

        porta: [
            { id: 'passo_porta', nome: 'Passo de Porta', emoji: '🚪', min_patamar: 0, custo: 8, tipo: 'agil', atributo: 'agilidade', mult: 1.3,
              desc: 'Um passo curto por uma "porta" que reposiciona e acerta o alvo.' },
            { id: 'travessia', nome: 'Travessia', emoji: '🗝️', min_patamar: 1, custo: 9, tipo: 'util',
              efeitos: { escudo: 14 }, desc: 'Atravessa por uma porta espiritual e evita o próximo impacto.' },
            { id: 'chama_blink', nome: 'Salto de Chama', emoji: '✨', min_patamar: 2, custo: 13, tipo: 'espiritual', atributo: 'espirito', mult: 1.55,
              desc: 'Teleporta em lampejo e ataca de ângulo impossível.' },
            { id: 'registro_poder', nome: 'Registro de Poder', emoji: '📘', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.75,
              efeitos: { marcar: 1 }, desc: 'Reproduz um poder registrado contra o alvo.' },
            { id: 'porta_estelar', nome: 'Porta Estelar', emoji: '🌌', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.05,
              efeitos: { enfraquecer: 1 }, desc: 'Abre uma passagem estelar que rasga a defesa do alvo.' }
        ],

        visionario: [
            { id: 'leitura', nome: 'Leitura Emocional', emoji: '👁️', min_patamar: 0, custo: 8, tipo: 'util',
              efeitos: { marcar: 1 }, desc: 'Lê o oponente e abre uma brecha: seu próximo golpe causa +25%.' },
            { id: 'golpe_mental', nome: 'Choque Psíquico', emoji: '🧠', min_patamar: 1, custo: 12, tipo: 'espiritual', atributo: 'mente', mult: 1.45,
              efeitos: { enfraquecer: 1 }, desc: 'Atinge a mente e reduz a força do próximo ataque do alvo.' },
            { id: 'barreira_mental', nome: 'Barreira Mental', emoji: '🛡️', min_patamar: 2, custo: 10, tipo: 'util',
              efeitos: { escudo: 20 }, desc: 'Ergue defesa mental que absorve dano.' },
            { id: 'hipnose', nome: 'Hipnose', emoji: '🌀', min_patamar: 3, custo: 15, tipo: 'espiritual', atributo: 'mente', mult: 1.6,
              efeitos: { enfraquecer: 2 }, desc: 'Planta uma sugestão que enfraquece os próximos 2 ataques do alvo.' },
            { id: 'colapso_mental', nome: 'Colapso Mental', emoji: '💥', min_patamar: 5, custo: 20, tipo: 'espiritual', atributo: 'mente', mult: 2.0,
              efeitos: { marcar: 1 }, desc: 'Sobrecarga emocional que causa grande dano mental.' }
        ],

        sol: [
            { id: 'luz_pura', nome: 'Luz Pura', emoji: '☀️', min_patamar: 0, custo: 11, tipo: 'espiritual', atributo: 'espirito', mult: 1.4,
              desc: 'Um raio de luz sagrada que queima o alvo.' },
            { id: 'canto_solar', nome: 'Canto Solar', emoji: '🎶', min_patamar: 1, custo: 10, tipo: 'util',
              efeitos: { cura: 18 }, desc: 'Canto que fortalece e recupera vida.' },
            { id: 'chama_sagrada', nome: 'Chama Sagrada', emoji: '🔥', min_patamar: 2, custo: 15, tipo: 'espiritual', atributo: 'espirito', mult: 1.7,
              efeitos: { marcar: 1 }, desc: 'Purifica com fogo sagrado e marca o alvo.' },
            { id: 'bencao', nome: 'Bênção', emoji: '✨', min_patamar: 3, custo: 14, tipo: 'util',
              efeitos: { escudo: 22, cura: 10 }, desc: 'Luz que protege e cura ao mesmo tempo.' },
            { id: 'julgamento_solar', nome: 'Julgamento Solar', emoji: '⚖️', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.1,
              desc: 'Descarga de luz que pune o inimigo.' }
        ],

        tirano: [
            { id: 'golpe_trovao', nome: 'Golpe de Trovão', emoji: '⚡', min_patamar: 0, custo: 11, tipo: 'fisico', atributo: 'forca', mult: 1.45,
              desc: 'Um golpe carregado de eletricidade.' },
            { id: 'furia_marinheiro', nome: 'Fúria do Marinheiro', emoji: '🌊', min_patamar: 1, custo: 10, tipo: 'fisico', atributo: 'forca', mult: 1.55,
              efeitos: { enfraquecer: 1 }, desc: 'Explosão de força bruta que abala o alvo.' },
            { id: 'lamina_vento', nome: 'Lâmina de Vento', emoji: '💨', min_patamar: 2, custo: 14, tipo: 'agil', atributo: 'agilidade', mult: 1.6,
              desc: 'Corte de vento rápido e cortante.' },
            { id: 'onda_colossal', nome: 'Onda Colossal', emoji: '🌊', min_patamar: 3, custo: 18, tipo: 'espiritual', atributo: 'espirito', mult: 1.85,
              efeitos: { enfraquecer: 1 }, desc: 'Invoca uma onda que esmaga e desequilibra o inimigo.' },
            { id: 'tempestade', nome: 'Tempestade', emoji: '⛈️', min_patamar: 5, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.05,
              desc: 'Raios e vento devastam o campo.' }
        ],

        enforcado: [
            { id: 'sussurro', nome: 'Sussurro Maldito', emoji: '🥀', min_patamar: 0, custo: 10, tipo: 'espiritual', atributo: 'espirito', mult: 1.35,
              efeitos: { enfraquecer: 1 }, desc: 'Sussurros que corroem a força do alvo por 1 turno.' },
            { id: 'toque_sombrio', nome: 'Toque Sombrio', emoji: '🖤', min_patamar: 1, custo: 12, tipo: 'espiritual', atributo: 'espirito', mult: 1.5,
              efeitos: { drenar: 10 }, desc: 'Dreno sombrio que fere e rouba energia.' },
            { id: 'maldicao_carne', nome: 'Maldição da Carne', emoji: '🩸', min_patamar: 2, custo: 15, tipo: 'espiritual', atributo: 'espirito', mult: 1.65,
              efeitos: { marcar: 1 }, desc: 'Corrompe o corpo do alvo e abre brecha.' },
            { id: 'muralha_sombras', nome: 'Muralha de Sombras', emoji: '🌑', min_patamar: 3, custo: 14, tipo: 'util',
              efeitos: { escudo: 26 }, desc: 'Ergue sombras que absorvem dano.' },
            { id: 'pastoreio', nome: 'Pastoreio de Almas', emoji: '🐑', min_patamar: 5, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.0,
              efeitos: { drenar: 14 }, desc: 'Pastor sombrio que devora força espiritual.' }
        ],

        torre_branca: [
            { id: 'analise', nome: 'Análise de Fraqueza', emoji: '📚', min_patamar: 0, custo: 8, tipo: 'util',
              efeitos: { marcar: 1 }, desc: 'Analisa o inimigo: o próximo golpe contra ele causa +25%.' },
            { id: 'golpe_calculado', nome: 'Golpe Calculado', emoji: '📐', min_patamar: 1, custo: 11, tipo: 'fisico', atributo: 'mente', mult: 1.45,
              desc: 'Ataque preciso baseado em leitura do alvo.' },
            { id: 'deducao_rapida', nome: 'Dedução Rápida', emoji: '🔎', min_patamar: 2, custo: 10, tipo: 'util',
              efeitos: { escudo: 14, marcar: 1 }, desc: 'Prevê o ataque e prepara contra-golpe.' },
            { id: 'raio_arcano', nome: 'Raio Arcano', emoji: '⚡', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.75,
              desc: 'Canaliza conhecimento em um disparo arcano.' },
            { id: 'simulacao', nome: 'Simulação de Combate', emoji: '🧮', min_patamar: 5, custo: 20, tipo: 'espiritual', atributo: 'mente', mult: 1.95,
              efeitos: { enfraquecer: 1 }, desc: 'Prevê linhas de ação e desmonta o inimigo.' }
        ],

        trevas: [
            { id: 'abraco_noite', nome: 'Abraço da Noite', emoji: '🌑', min_patamar: 0, custo: 8, tipo: 'util',
              efeitos: { escudo: 16 }, desc: 'A escuridão amortece o golpe recebido (escudo).' },
            { id: 'lamina_noturna', nome: 'Lâmina Noturna', emoji: '🌙', min_patamar: 1, custo: 12, tipo: 'agil', atributo: 'agilidade', mult: 1.5,
              desc: 'Ataque silencioso nas sombras.' },
            { id: 'pesadelo', nome: 'Pesadelo', emoji: '😴', min_patamar: 2, custo: 14, tipo: 'espiritual', atributo: 'espirito', mult: 1.6,
              efeitos: { enfraquecer: 1 }, desc: 'Induz terror e enfraquece o alvo.' },
            { id: 'drenar_sono', nome: 'Drenar Sonho', emoji: '💤', min_patamar: 3, custo: 15, tipo: 'espiritual', atributo: 'espirito', mult: 1.6,
              efeitos: { drenar: 16 }, desc: 'Drena a energia do alvo como um sono profundo.' },
            { id: 'ocultacao', nome: 'Ocultação', emoji: '🕶️', min_patamar: 5, custo: 18, tipo: 'util',
              efeitos: { escudo: 28, marcar: 1 }, desc: 'Some na escuridão, protege-se e prepara o contra-ataque.' }
        ],


        morte: [
            { id: 'toque_frio', nome: 'Toque Frio', emoji: '💀', min_patamar: 0, custo: 10, tipo: 'espiritual', atributo: 'espirito', mult: 1.35,
              efeitos: { enfraquecer: 1 }, desc: 'Um toque gélido que enfraquece o próximo ataque do alvo.' },
            { id: 'mao_cadaverica', nome: 'Mão Cadavérica', emoji: '🦴', min_patamar: 1, custo: 12, tipo: 'fisico', atributo: 'forca', mult: 1.5,
              desc: 'Golpe pesado com força de morto-vivo.' },
            { id: 'ceifar', nome: 'Ceifar', emoji: '🪦', min_patamar: 3, custo: 18, tipo: 'espiritual', atributo: 'espirito', mult: 1.9,
              desc: 'Golpe espiritual pesado que "corta" a vitalidade do alvo.' },
            { id: 'porta_morte', nome: 'Porta da Morte', emoji: '🚪', min_patamar: 4, custo: 18, tipo: 'util',
              efeitos: { escudo: 22, drenar: 10 }, desc: 'Invoca a frieza da morte para proteger e drenar.' },
            { id: 'corte_alma', nome: 'Corte da Alma', emoji: '⚰️', min_patamar: 6, custo: 23, tipo: 'espiritual', atributo: 'espirito', mult: 2.1,
              efeitos: { marcar: 1 }, desc: 'Fere diretamente a alma do inimigo.' }
        ],

        gigante: [
            { id: 'golpe_pesado', nome: 'Golpe Pesado', emoji: '🛡️', min_patamar: 0, custo: 10, tipo: 'fisico', atributo: 'forca', mult: 1.5,
              desc: 'Um golpe bruto que usa toda a massa do corpo.' },
            { id: 'postura_guerreira', nome: 'Postura Guerreira', emoji: '⚔️', min_patamar: 1, custo: 8, tipo: 'util',
              efeitos: { escudo: 18 }, desc: 'Assume postura defensiva de guerreiro.' },
            { id: 'impacto_brutal', nome: 'Impacto Brutal', emoji: '💥', min_patamar: 2, custo: 15, tipo: 'fisico', atributo: 'forca', mult: 1.75,
              efeitos: { marcar: 1 }, desc: 'Impacto que quebra a guarda do alvo.' },
            { id: 'barreira', nome: 'Barreira', emoji: '🧱', min_patamar: 3, custo: 14, tipo: 'util',
              efeitos: { escudo: 28 }, desc: 'Levanta uma barreira que absorve dano (valor cresce por patamar).' },
            { id: 'luz_amanhecer', nome: 'Luz do Amanhecer', emoji: '🌅', min_patamar: 5, custo: 20, tipo: 'espiritual', atributo: 'espirito', mult: 1.9,
              efeitos: { cura: 12 }, desc: 'Golpe sagrado de guardião que também fortalece.' }
        ],

        demonessa: [
            { id: 'lamina_oculta', nome: 'Lâmina Oculta', emoji: '🗡️', min_patamar: 0, custo: 10, tipo: 'agil', atributo: 'agilidade', mult: 1.5,
              desc: 'Ataque rápido que pega o alvo desprevenido.' },
            { id: 'instigacao', nome: 'Instigação', emoji: '😈', min_patamar: 1, custo: 9, tipo: 'util',
              efeitos: { marcar: 1, enfraquecer: 1 }, desc: 'Provoca erro do alvo: marca e enfraquece.' },
            { id: 'veneno_maldicao', nome: 'Maldição de Veneno', emoji: '☠️', min_patamar: 2, custo: 14, tipo: 'espiritual', atributo: 'mente', mult: 1.55,
              efeitos: { enfraquecer: 1 }, desc: 'Afeta o alvo com maldição que reduz seu próximo ataque.' },
            { id: 'encanto', nome: 'Encanto', emoji: '💋', min_patamar: 3, custo: 15, tipo: 'espiritual', atributo: 'mente', mult: 1.6,
              efeitos: { drenar: 12, enfraquecer: 1 }, desc: 'Encanta e drena energia, enfraquecendo o alvo.' },
            { id: 'espelho_dor', nome: 'Espelho da Dor', emoji: '🪞', min_patamar: 5, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.0,
              desc: 'Reflete sofrimento em ataque devastador.' }
        ],

        sacerdote_vermelho: [
            { id: 'flecha_certeira', nome: 'Flecha Certeira', emoji: '🏹', min_patamar: 0, custo: 9, tipo: 'agil', atributo: 'agilidade', mult: 1.4,
              desc: 'Um disparo preciso de caçador, difícil de esquivar.' },
            { id: 'armadilha_fogo', nome: 'Armadilha de Fogo', emoji: '🪤', min_patamar: 1, custo: 12, tipo: 'espiritual', atributo: 'mente', mult: 1.45,
              efeitos: { marcar: 1 }, desc: 'Provoca o alvo a cair numa armadilha flamejante.' },
            { id: 'chama_vermelha', nome: 'Chama Vermelha', emoji: '🔥', min_patamar: 2, custo: 16, tipo: 'fisico', atributo: 'forca', mult: 1.8,
              desc: 'Uma onda de fogo que queima tudo à frente.' },
            { id: 'lanca_chamas', nome: 'Lança de Fogo', emoji: '🔥', min_patamar: 3, custo: 18, tipo: 'espiritual', atributo: 'espirito', mult: 1.85,
              efeitos: { enfraquecer: 1 }, desc: 'Lança flamejante que derrete defesas.' },
            { id: 'meteoro_guerra', nome: 'Meteoro de Guerra', emoji: '☄️', min_patamar: 6, custo: 24, tipo: 'espiritual', atributo: 'espirito', mult: 2.15,
              desc: 'Poder de guerra em forma de devastação.' }
        ],

        eremita: [
            { id: 'espreitar', nome: 'Espreitar Segredos', emoji: '🔍', min_patamar: 0, custo: 10, tipo: 'util',
              efeitos: { marcar: 1, enfraquecer: 1 }, desc: 'Descobre a falha do alvo: +25% no próximo golpe e -30% no próximo ataque dele.' },
            { id: 'lanca_oculta', nome: 'Lança Oculta', emoji: '🪄', min_patamar: 1, custo: 12, tipo: 'espiritual', atributo: 'mente', mult: 1.5,
              desc: 'Feitiço oculto disparado de surpresa.' },
            { id: 'pergaminho_feitico', nome: 'Pergaminho de Feitiço', emoji: '📜', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.7,
              desc: 'Rasga um pergaminho carregado e libera um feitiço pronto.' },
            { id: 'ritual_rapido', nome: 'Ritual Rápido', emoji: '🕯️', min_patamar: 4, custo: 14, tipo: 'util',
              efeitos: { escudo: 20, cura: 8 }, desc: 'Ritual de proteção e recuperação.' },
            { id: 'constelacao', nome: 'Feitiço de Constelação', emoji: '🌠', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.05,
              efeitos: { marcar: 1 }, desc: 'Poder estelar canalizado com precisão.' }
        ],

        paragono: [
            { id: 'engenhoca', nome: 'Engenhoca Improvisada', emoji: '⚙️', min_patamar: 0, custo: 10, tipo: 'fisico', atributo: 'mente', mult: 1.35,
              desc: 'Usa uma engenhoca para causar dano físico inesperado.' },
            { id: 'bomba_fumaca', nome: 'Bomba de Fumaça', emoji: '💣', min_patamar: 1, custo: 10, tipo: 'util',
              efeitos: { marcar: 1, escudo: 10 }, desc: 'Cobre a área, abre brecha e dá proteção.' },
            { id: 'tiro_mecanico', nome: 'Tiro Mecânico', emoji: '🔩', min_patamar: 2, custo: 14, tipo: 'agil', atributo: 'agilidade', mult: 1.6,
              desc: 'Disparo de mecanismo construído à mão.' },
            { id: 'canhao', nome: 'Canhão Portátil', emoji: '💣', min_patamar: 3, custo: 18, tipo: 'fisico', atributo: 'forca', mult: 1.9,
              desc: 'Dispara um canhão improvisado de alto impacto.' },
            { id: 'artefato_aniquilacao', nome: 'Artefato de Aniquilação', emoji: '🛠️', min_patamar: 6, custo: 24, tipo: 'espiritual', atributo: 'mente', mult: 2.1,
              desc: 'Arma de engenharia beyonder em potência máxima.' }
        ],

        roda: [
            { id: 'golpe_sorte', nome: 'Golpe de Sorte', emoji: '🎲', min_patamar: 0, custo: 10, tipo: 'fisico', atributo: 'forca', mult: 1.45,
              desc: 'Um golpe que "acaba" caindo no ponto certo.' },
            { id: 'azar_alheio', nome: 'Azar Alheio', emoji: '🍀', min_patamar: 1, custo: 9, tipo: 'util',
              efeitos: { marcar: 1 }, desc: 'Entorta a sorte para abrir brecha.' },
            { id: 'calamidade_menor', nome: 'Calamidade Menor', emoji: '🌩️', min_patamar: 2, custo: 15, tipo: 'espiritual', atributo: 'espirito', mult: 1.65,
              efeitos: { enfraquecer: 1 }, desc: 'Pequena calamidade cai sobre o alvo.' },
            { id: 'virada', nome: 'Virada do Destino', emoji: '🔄', min_patamar: 3, custo: 12, tipo: 'util',
              efeitos: { cura: 22 }, desc: 'A sorte vira e recupera parte da sua vida.' },
            { id: 'roda_destino', nome: 'Roda do Destino', emoji: '🎡', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.0,
              efeitos: { marcar: 1, enfraquecer: 1 }, desc: 'Força o destino do alvo a um resultado ruim.' }
        ],

        lua: [
            { id: 'pocao_corrosiva', nome: 'Poção Corrosiva', emoji: '🌙', min_patamar: 0, custo: 10, tipo: 'espiritual', atributo: 'mente', mult: 1.35,
              desc: 'Arremessa uma poção que corrói o alvo.' },
            { id: 'cura_lunar', nome: 'Cura Lunar', emoji: '🌕', min_patamar: 1, custo: 10, tipo: 'util',
              efeitos: { cura: 20 }, desc: 'Poção/regeneração que recupera vida.' },
            { id: 'garras_besta', nome: 'Garras da Besta', emoji: '🐺', min_patamar: 2, custo: 13, tipo: 'fisico', atributo: 'forca', mult: 1.6,
              desc: 'Ataque feral com garras fortalecidas.' },
            { id: 'benção_lua', nome: 'Bênção da Lua', emoji: '🌕', min_patamar: 3, custo: 14, tipo: 'util',
              efeitos: { cura: 24, escudo: 10 }, desc: 'Uma bênção lunar que recupera vida e protege.' },
            { id: 'sangue_escarlate', nome: 'Sangue Escarlate', emoji: '🩸', min_patamar: 5, custo: 20, tipo: 'espiritual', atributo: 'espirito', mult: 1.9,
              efeitos: { drenar: 14 }, desc: 'Poder vampírico que fere e drena.' }
        ],

        mae: [
            { id: 'vinhas', nome: 'Vinhas Prendentes', emoji: '🌱', min_patamar: 0, custo: 10, tipo: 'espiritual', atributo: 'espirito', mult: 1.3,
              efeitos: { enfraquecer: 1 }, desc: 'Vinhas prendem o alvo e reduzem seu próximo ataque.' },
            { id: 'toque_curativo', nome: 'Toque Curativo', emoji: '💚', min_patamar: 1, custo: 9, tipo: 'util',
              efeitos: { cura: 18 }, desc: 'Cura natural rápida.' },
            { id: 'esporos', nome: 'Esporos Tóxicos', emoji: '🍄', min_patamar: 2, custo: 14, tipo: 'espiritual', atributo: 'mente', mult: 1.55,
              efeitos: { marcar: 1 }, desc: 'Esporos que enfraquecem a defesa do alvo.' },
            { id: 'colheita', nome: 'Colheita Vital', emoji: '🌾', min_patamar: 3, custo: 15, tipo: 'util',
              efeitos: { cura: 26 }, desc: 'Canaliza vitalidade da terra para se curar.' },
            { id: 'floresta_viva', nome: 'Floresta Viva', emoji: '🌳', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.0,
              efeitos: { escudo: 16 }, desc: 'A natureza ataca e protege ao mesmo tempo.' }
        ],

        acorrentado: [
            { id: 'golpe_furioso', nome: 'Golpe Furioso', emoji: '⛓️', min_patamar: 0, custo: 10, tipo: 'fisico', atributo: 'forca', mult: 1.5,
              desc: 'Um ataque selvagem, difícil de conter.' },
            { id: 'grito_louco', nome: 'Grito Louco', emoji: '😤', min_patamar: 1, custo: 10, tipo: 'espiritual', atributo: 'espirito', mult: 1.4,
              efeitos: { enfraquecer: 1 }, desc: 'Grito que desestabiliza o inimigo.' },
            { id: 'uivo', nome: 'Uivo', emoji: '🐺', min_patamar: 2, custo: 13, tipo: 'espiritual', atributo: 'espirito', mult: 1.6,
              efeitos: { marcar: 1 }, desc: 'Uivo bestial que abre brecha no alvo.' },
            { id: 'correntes', nome: 'Correntes', emoji: '🔗', min_patamar: 3, custo: 14, tipo: 'util',
              efeitos: { escudo: 24 }, desc: 'Correntes espirituais que absorvem o impacto.' },
            { id: 'punicao', nome: 'Punição Amaldiçoada', emoji: '🩸', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.0,
              efeitos: { enfraquecer: 2 }, desc: 'Golpe amaldiçoado que quebra o ânimo do alvo.' }
        ],

        abismo: [
            { id: 'chama_abisso', nome: 'Chama do Abismo', emoji: '😈', min_patamar: 0, custo: 11, tipo: 'espiritual', atributo: 'espirito', mult: 1.45,
              desc: 'Fogo profano que corrói o alvo.' },
            { id: 'golpe_cruel', nome: 'Golpe Cruel', emoji: '🔪', min_patamar: 1, custo: 11, tipo: 'fisico', atributo: 'forca', mult: 1.55,
              efeitos: { marcar: 1 }, desc: 'Ataque brutal que abre ferida.' },
            { id: 'corrupcao', nome: 'Corrupção', emoji: '🖤', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'espirito', mult: 1.75,
              efeitos: { enfraquecer: 1 }, desc: 'Corrompe o alvo, causando dano e reduzindo seu próximo ataque.' },
            { id: 'tentacao', nome: 'Tentação', emoji: '🫦', min_patamar: 4, custo: 15, tipo: 'util',
              efeitos: { drenar: 16, marcar: 1 }, desc: 'Seduz e drena a força do alvo.' },
            { id: 'chama_infernal', nome: 'Chama Infernal', emoji: '🔥', min_patamar: 6, custo: 23, tipo: 'espiritual', atributo: 'espirito', mult: 2.15,
              desc: 'Explosão demoníaca de alto dano.' }
        ],

        imperador_negro: [
            { id: 'explorar_brecha', nome: 'Explorar Brecha', emoji: '⚖️', min_patamar: 0, custo: 8, tipo: 'util',
              efeitos: { marcar: 2 }, desc: 'Explora uma brecha nas "regras": seus próximos 2 golpes causam +25%.' },
            { id: 'golpe_distorto', nome: 'Golpe Distorcido', emoji: '🧷', min_patamar: 1, custo: 12, tipo: 'fisico', atributo: 'forca', mult: 1.5,
              desc: 'Ataque que dobra a regra do impacto.' },
            { id: 'suborno_sombra', nome: 'Suborno das Sombras', emoji: '💼', min_patamar: 2, custo: 12, tipo: 'util',
              efeitos: { escudo: 18, marcar: 1 }, desc: 'Distorce o resultado e se protege.' },
            { id: 'distorcer', nome: 'Distorcer', emoji: '🌀', min_patamar: 3, custo: 16, tipo: 'espiritual', atributo: 'mente', mult: 1.75,
              efeitos: { marcar: 1 }, desc: 'Distorce a realidade ao redor do alvo, causando dano e abrindo brecha.' },
            { id: 'ordem_imperial', nome: 'Ordem Imperial', emoji: '👑', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'mente', mult: 2.0,
              efeitos: { enfraquecer: 2 }, desc: 'Impõe uma regra que enfraquece o inimigo.' }
        ],

        justiceiro: [
            { id: 'julgamento', nome: 'Julgamento', emoji: '🔨', min_patamar: 0, custo: 10, tipo: 'fisico', atributo: 'forca', mult: 1.4,
              efeitos: { marcar: 1 }, desc: 'Golpe "justo" que marca o alvo (+25% no próximo golpe contra ele).' },
            { id: 'algema_espiritual', nome: 'Algema Espiritual', emoji: '⛓️', min_patamar: 1, custo: 11, tipo: 'espiritual', atributo: 'mente', mult: 1.4,
              efeitos: { enfraquecer: 1 }, desc: 'Restringe o alvo e reduz seu próximo ataque.' },
            { id: 'veredito', nome: 'Veredito', emoji: '⚖️', min_patamar: 2, custo: 14, tipo: 'espiritual', atributo: 'mente', mult: 1.65,
              desc: 'Punição concentrada no alvo.' },
            { id: 'sentenca', nome: 'Sentença', emoji: '📜', min_patamar: 3, custo: 18, tipo: 'espiritual', atributo: 'mente', mult: 1.85,
              efeitos: { enfraquecer: 1 }, desc: 'Profere uma sentença que causa dano e enfraquece o próximo ataque do alvo.' },
            { id: 'ordem_absoluta', nome: 'Ordem Absoluta', emoji: '🏛️', min_patamar: 6, custo: 22, tipo: 'espiritual', atributo: 'espirito', mult: 2.05,
              efeitos: { marcar: 1, enfraquecer: 1 }, desc: 'Ordem inescapável que pune e limita o inimigo.' }
        ]
    }
};

