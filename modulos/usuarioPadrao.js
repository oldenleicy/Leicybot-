// modulos/usuarioPadrao.js
// Fonte única de verdade para os campos de um usuário novo.
// Use isto sempre que precisar criar um registro em db.usuarios, em vez
// de montar o objeto na mão em cada módulo — isso evita usuários com
// campos faltando dependendo de qual comando eles usaram primeiro.

module.exports = function criarUsuarioPadrao() {
    return {
        // ── Economia ──────────────────────────────────────────────
        golds: 0,
        banco: 0,
        trabalhos_hoje: 0,
        mineracoes_hoje: 0,
        pescas_hoje: 0,
        raspadinhas_hoje: 0,
        ultimo_mensagem_data: "",   // data (string) usada pra resetar os contadores diários acima
        ultimo_bonus_diario: "",    // idem, pro bônus diário automático de +20 golds
        ultimo_assalto: null,       // timestamp — cooldown de 12h do !assaltar
        ultimo_roubo: null,         // timestamp — cooldown de 12h do !roubar

        // Itens da loja (v2)
        escudo: false,              // bloqueia 100% de 1 !assaltar, quebra depois do uso
        seguro_parcial: false,      // reduz pela metade o valor roubado, não quebra com o uso
        cofre_blindado: false,      // reduz a chance de sucesso de !roubar (mira o banco) contra você
        isca_especial_ate: null,    // timestamp de expiração do bônus de !pescar
        sorte_grande_jogadas: 0,    // fichas restantes do bônus de chance em roleta/slots/dados

        investimento: null,         // { valor, criado_em, resgatavel_em, bonus_pct } — !investir / !resgatar

        // Treino / habilidades pro !duelo (Entrega 13)
        // Checagem é lazy (Date.now()), mesmo padrão do investimento — sem cron.
        // Tabela de preços/tempos/bônus vive em modulos/economia.js (TREINOS).
        treinos_em_andamento: [],   // até 3 ao mesmo tempo — [{ tipo: 'marujo'|'corsario'|'kraken', pronto_em }]
                                     // quando Date.now() >= pronto_em, o treino vira habilidade ativa automaticamente
        habilidades_ativas: [],     // [{ tipo, bonus_pct, expira_em }] — somadas no !duelo, removidas quando expiram

        historico_roubos: [],       // [{ atacante, tipo: 'carteira'|'banco', sucesso, timestamp }]
        emprestimos_feitos: [],     // [{ devedor, valor, timestamp }]   — golds que emprestou (quem te deve)
        emprestimos_recebidos: [],  // [{ credor, valor, timestamp }]   — golds que pegou emprestado (a quem deve)

        // ── Títulos ───────────────────────────────────────────────
        titulos_criados: [],
        titulo_especial: null,      // slot 2 — só o dono concede (!dartitulo / !addcelestial), nunca comprável
        titulo_comprado: null,      // slot 1 — só pela loja (!comprar), 1 título por vez
        data_expiracao: null,       // expiração do titulo_comprado (1 semana)
        apresentacao: false,
        ultimo_anuncio: null,       // throttle do anúncio automático de título (3h) — já existia em uso, faltava aqui

        // ── Perfil / interação social ────────────────────────────
        mensagens_contadas: 0,
        ultima_interacao: Date.now(),
        bio: "Nenhuma descrição definida ainda. Use !setbio",
        idade: "Não informada",
        estado_civil: "Solteiro(a)",
        casamentos_total: 0,
        conjugue: null,
        pedido_casamento: null,
        beijados: 0,
        abracados: 0,

        // ── Moderação (v2 — por grupo, não mais global) ──────────────
        // Antes mutado_ate/advertencias/etc. valiam pro usuário em QUALQUER
        // grupo ao mesmo tempo — um mute num grupo silenciava em todos.
        // Agora cada grupo tem seu próprio sub-objeto independente.
        moderacao_por_grupo: {},    // { [jidGrupo]: { mutado_ate, historico_mensagens, ultima_mensagem_slow, advertencias } }
        permissoes_por_grupo: {},   // { [jidGrupo]: ["comando1", "comando2", ...] }

        // ── Utilidades / perfil extra (expansão) ──────────────────
        afk: null,                  // { motivo, desde } quando o usuário está AFK
        lembretes: [],              // [{ id, texto, em, chat }]
        aniversario: "",            // "DD/MM"
        apelido: "",                // apelido personalizado
        signo: "",                  // signo do zodíaco
        ban_global: false,          // bloqueio global pelo dono
        poupanca: 0,                // economia extra (cofrinho)
        ultimo_crash: null,         // timestamp cooldown crash
        ultimo_mendigar: null,      // timestamp cooldown mendigar

        // ── INFILTRADO (jogo social de dedução) ──────────────────
        // Contadores leves; o estado completo da partida fica por grupo em
        // db.grupos[from].infiltrado. Usuários antigos não têm estes campos —
        // o módulo usa (campo || 0) ao somar.
        infiltrado_partidas: 0,
        infiltrado_vitorias: 0,

        // ── Modo RPG (universos) ─────────────────────────────────
        // Um personagem por universo (1 = Lord of the Mysteries, 2 = Jujutsu Kaisen,
        // 3 = Demon Slayer), separado da economia de golds. A estrutura de cada
        // personagem é montada por modulos/rpg/jogador.js (criarPersonagem).
        // Usuários antigos não têm este campo — o módulo cria na hora (garantirRpg).
        rpg: {
            universo_atual: null,   // último universo escolhido (usado quando o grupo tem vários ligados)
            personagens: {}         // { "1": {...}, "2": {...}, "3": {...} }
        }
    };
};
