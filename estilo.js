// estilo.js
// ─────────────────────────────────────────────────────────────
// Padrão visual único do LeicyBot.
//
// Estrutura de um menu:
//
//   ╭───────────────────────╮   ← card (bloco monoespaçado, alinhado
//   │  🪙  E C O N O M I A  │     em qualquer aparelho)
//   ╰───────────────────────╯
//   ∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
//   ╎ 🪙 𝗟𝗘𝗜𝗖𝗬𝗕𝗢𝗧 · _grana, risco e glória_
//   ╎
//   ╎ 💰 「 𝗥𝗘𝗡𝗗𝗔 𝗦𝗘𝗚𝗨𝗥𝗔 」
//   ╎ ▸ *!trabalhar* — 45 min · 5x/dia
//   ∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼∼
//   💡 *!ajuda gold* para os detalhes
//
// Regras que o código garante:
//  • O card fica DENTRO de bloco ``` (monoespaçado) — por isso alinha.
//    Emoji conta como 2 células (é assim que o WhatsApp desenha).
//  • O trilho `╎` fica sempre na 1ª coluna, então a margem esquerda do
//    corpo é reta mesmo com texto proporcional.
//  • Small caps só em texto sem acento; com acento cai para *negrito*
//    (o alfabeto small caps do Unicode não tem Á/Ã/Ç/É/Í/Ó/Ú).
// ─────────────────────────────────────────────────────────────

// Alfabeto "small caps" (Mathematical Sans-Serif Bold), que o bot já usava
// em 𝗧𝗢𝗣 𝗖𝗢𝗠𝗔𝗡𝗗𝗢𝗦 / 𝗖𝗔𝗥𝗧𝗘𝗜𝗥𝗔. A = U+1D5D4 … Z = U+1D5ED.
const SMALL_CAPS = {};
for (let i = 0; i < 26; i++) {
    SMALL_CAPS[String.fromCharCode(65 + i)] = String.fromCodePoint(0x1D5D4 + i);
    SMALL_CAPS[String.fromCharCode(97 + i)] = String.fromCodePoint(0x1D5D4 + i);
}

// Letras acentuadas (ou qualquer coisa fora de A-Z/0-9/espaço) impedem o
// small caps. Nesses casos quem chama usa negrito normal.
const TEM_ACENTO = /[À-ÖØ-öø-ÿ]/;

function smallCaps(texto) {
    const bruto = String(texto || '');
    if (!bruto.trim()) return null;
    if (TEM_ACENTO.test(bruto)) return null;
    return [...bruto].map(c => SMALL_CAPS[c] || c).join('');
}

// Largura visual: emoji ocupa 2 células; seletores de variação e ZWJ, 0.
function larguraVisual(texto) {
    let n = 0;
    for (const ch of String(texto)) {
        const c = ch.codePointAt(0);
        if (c === 0xFE0F || c === 0xFE0E || c === 0x200D) continue;
        const largo = c >= 0x1F000 || (c >= 0x2600 && c <= 0x27BF) || c === 0x2B50;
        n += largo ? 2 : 1;
    }
    return n;
}

function centralizar(texto, largura) {
    const sobra = Math.max(0, largura - larguraVisual(texto));
    const esquerda = Math.floor(sobra / 2);
    return ' '.repeat(esquerda) + texto + ' '.repeat(sobra - esquerda);
}

// Título do card em maiúsculas espaçadas: ECONOMIA → E C O N O M I A
// (palavras separadas por 3 espaços, para não colar "MODO RPG" em "MODORPG")
function espacarTitulo(titulo) {
    return String(titulo || '').trim().toUpperCase()
        .split(/\s+/)
        .filter(Boolean)
        .map(p => [...p].join(' '))
        .join('   ');
}

// Card do topo. Largura interna mínima 23, mas cresce se o título for longo.
function cartao(titulo, emoji) {
    const tituloEspacado = espacarTitulo(titulo);
    const conteudo = `${emoji ? emoji + '  ' : ''}${tituloEspacado}`;
    const largura = Math.max(25, larguraVisual(conteudo) + 4);
    const topo = '╭' + '─'.repeat(largura) + '╮';
    const meio = '│' + centralizar(conteudo, largura) + '│';
    const base = '╰' + '─'.repeat(largura) + '╯';
    return ['```', topo, meio, base, '```'].join('\n');
}

const DIVISOR_ONDA = '∼'.repeat(20);
const DIVISOR_RETA = '─'.repeat(20);
function divisor(tipo) {
    return tipo === 'reta' ? DIVISOR_RETA : DIVISOR_ONDA;
}

// Cabeçalho de seção: 💰 「 𝗥𝗘𝗡𝗗𝗔 𝗦𝗘𝗚𝗨𝗥𝗔 」
// Sem acento → small caps. Com acento → *NEGRITO* (fallback seguro).
function secao(nome, emoji) {
    const caps = smallCaps(nome);
    const rotulo = caps ? caps : `*${String(nome || '').toUpperCase()}*`;
    return `${emoji ? emoji + ' ' : ''}「 ${rotulo} 」`;
}

// Linha do corpo, já com o trilho tracejado.
function linha(texto) {
    return texto ? `╎ ${texto}` : '╎';
}

function rodape(texto) {
    return texto ? `💡 ${texto}` : '';
}

// Monta o menu completo. Cada seção aceita `itens` (linhas prontas) ou
// `texto` (bloco livre, preservando quebras internas).
function menu({ emoji, titulo, subtitulo, secoes = [], rodapeTexto, assinatura = '𝗟𝗘𝗜𝗖𝗬𝗕𝗢𝗧' }) {
    const corpo = [];

    if (subtitulo) {
        corpo.push(linha(`${emoji ? emoji + ' ' : ''}${assinatura}${subtitulo ? ` · _${subtitulo}_` : ''}`));
        corpo.push(linha());
    }

    secoes.forEach((s, i) => {
        if (i > 0) corpo.push(linha());
        corpo.push(linha(secao(s.nome, s.emoji)));
        (s.itens || []).forEach(item => {
            String(item).split('\n').forEach(l => corpo.push(linha(l)));
        });
        if (s.texto) {
            String(s.texto).split('\n').forEach(l => corpo.push(linha(l)));
        }
    });

    const partes = [cartao(titulo, emoji), divisor('onda'), ...corpo, divisor('onda')];
    if (rodapeTexto) partes.push(rodape(rodapeTexto));
    return partes.join('\n');
}

// Card mais simples, sem seções: usado em resultados e avisos
// (casamento, rankings, curiosidades, gado...).
function bloco({ emoji, titulo, subtitulo, linhas = [], rodapeTexto, assinatura = '𝗟𝗘𝗜𝗖𝗬𝗕𝗢𝗧' }) {
    const corpo = [];
    if (subtitulo) {
        corpo.push(linha(`${emoji ? emoji + ' ' : ''}${assinatura} · _${subtitulo}_`));
        corpo.push(linha());
    }
    linhas.forEach(l => String(l).split('\n').forEach(x => corpo.push(linha(x))));

    const partes = [cartao(titulo, emoji), divisor('onda'), ...corpo, divisor('onda')];
    if (rodapeTexto) partes.push(rodape(rodapeTexto));
    return partes.join('\n');
}

module.exports = {
    smallCaps,
    larguraVisual,
    espacarTitulo,
    cartao,
    divisor,
    secao,
    linha,
    rodape,
    menu,
    bloco
};
