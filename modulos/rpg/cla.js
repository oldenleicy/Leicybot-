// modulos/rpg/cla.js
// Entrega 7B — consulta dos clãs do Universo 2.

const { clas, BASE_POR_NIVEL, obterCla, nivelDoAtributo, tetoEspecial } = require('./dados/jjk_clas');
const Atributos = require('./dados/jjk_atributos');

const NIVEL_NOME = { dom: 'Dom', padrao: 'Padrão', limitado: 'Limitado' };

function listarClas() {
    let texto = '🌀 *CLÃS DE JUJUTSU KAISEN*\n';
    texto += '\nO clã define atributos-base, potenciais e técnica herdada.\n';
    texto += '\n';
    clas.forEach((cla, i) => {
        texto += `${i + 1}. *${cla.nome}* — ${cla.fama}\n`;
    });
    texto += '\nConsulte um clã: *!rpg cla [nome]*\nEx.: *!rpg cla Kugisaki*';
    return texto;
}

function formatarDetalhe(cla) {
    let texto = `🌀 *CLÃ ${cla.nome.toUpperCase()}*\n`;
    texto += `🏷️ Fama: ${cla.fama}\n`;
    texto += `🧬 Técnica herdada: ${cla.tecnica_herdada}\n`;
    if (cla.opcoes_tecnica) {
        texto += `   Opções previstas: ${cla.opcoes_tecnica.join(' · ')}\n`;
    }
    texto += '\n📊 *Atributos-base e potencial*\n';

    Atributos.grupos.forEach(grupo => {
        const defs = Atributos.atributos.filter(a => a.grupo === grupo.id);
        const linhas = defs.map(def => {
            const nivel = nivelDoAtributo(cla.id, def.chave);
            const base = BASE_POR_NIVEL[nivel];
            const teto = tetoEspecial(cla.id, def.chave) ?? Atributos.teto_nivel[nivel];
            return `${def.nome}: *${base}* (${NIVEL_NOME[nivel]}, teto do clã ${teto})`;
        });
        texto += `\n${grupo.emoji} *${grupo.nome}:*\n${linhas.map(l => `• ${l}`).join('\n')}\n`;
    });

    texto += '\n_Valores iniciais seguem a regra atual: Dom 10, Padrão 5, Limitado 2. O teto final também depende do grau; restrições entram em entregas posteriores._';
    return texto;
}

async function executar(ctx, sub, args = []) {
    if (Number(ctx.universoId) !== 2) {
        return ctx.responder('🌀 A consulta de clãs está disponível apenas no Universo 2 — Jujutsu Kaisen.');
    }

    const busca = (args || []).join(' ').trim();
    if (!busca || ['lista', 'listar', 'todos', 'todas'].includes(busca.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase())) {
        return ctx.responder(listarClas());
    }

    const cla = obterCla(busca);
    if (!cla) {
        return ctx.responder(`❓ Não encontrei o clã *${busca}*. Use *!rpg cla lista* para ver os nomes ou *!rpg cla [nome]* para consultar um deles.`);
    }
    return ctx.responder(formatarDetalhe(cla));
}

module.exports = { executar, listarClas, formatarDetalhe };
