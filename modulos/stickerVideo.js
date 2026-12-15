// Gera figurinha animada (vídeo → WebP) respeitando o limite do WhatsApp.
//
// Por quê: o WhatsApp só abre figurinha animada de até 500 KB (512x512). A
// biblioteca wa-sticker-formatter NÃO comprime sozinha — só tem o parâmetro
// "quality" — então um vídeo de 10s com quality 70 saía com ~3 MB e a
// figurinha chegava, mas não abria.
//
// Como: reduz o vídeo ANTES (512x512, menos quadros por segundo, menos
// segundos), gera a figurinha, mede o tamanho e, se passou do limite, tenta de
// novo com um "degrau" mais leve. Para no primeiro que couber.
const fs = require('fs');
const path = require('path');

// Limite real: 500 KB. Deixamos uma margem pra não ficar no fio da navalha.
const LIMITE_BYTES = 490 * 1024;

// Do mais bonito pro mais leve. Priorizamos preservar a DURAÇÃO (até o limite
// pedido) antes de cortar tempo, reduzindo primeiro fps/qualidade. Só corta
// segundos como último recurso — isso deixa a figurinha mais "precisa" e
// mais próxima do tamanho real do vídeo.
const DEGRAUS = [
    { fps: 15, segundos: 10, qualidade: 55 },
    { fps: 15, segundos: 10, qualidade: 45 },
    { fps: 12, segundos: 10, qualidade: 45 },
    { fps: 12, segundos: 10, qualidade: 35 },
    { fps: 10, segundos: 10, qualidade: 35 },
    { fps: 10, segundos: 8,  qualidade: 35 },
    { fps: 8,  segundos: 8,  qualidade: 30 },
    { fps: 8,  segundos: 6,  qualidade: 28 },
    { fps: 7,  segundos: 6,  qualidade: 22 },
    { fps: 6,  segundos: 5,  qualidade: 20 }
];

/**
 * @param {object} p
 * @param {Function} p.Sticker        classe Sticker do wa-sticker-formatter
 * @param {object}   p.StickerTypes   enum StickerTypes do wa-sticker-formatter
 * @param {Buffer}   p.bufferVideo    vídeo original
 * @param {string}   [p.filtroExtra]  filtro do ffmpeg aplicado DEPOIS do corte em
 *                                    quadrado (ex.: o drawtext da legenda do !s-)
 * @param {Function} p.rodarFfmpeg    (argumentos) => Promise — roda o ffmpeg
 * @param {string}   p.pasta          pasta pros arquivos temporários
 * @param {string}   p.pack           nome do pacote da figurinha
 * @param {string}   p.autor          autor da figurinha
 * @param {number}   [p.duracaoOrigem] duração real do vídeo de origem (segundos), se conhecida.
 *                                    Usada para não "inflar" o corte além do necessário (mais preciso).
 * @returns {Promise<{coube: boolean, buffer: Buffer|null, tentativas: Array, degrau: object|null}>}
 *   `tentativas` lista { fps, segundos, qualidade, bytes } de cada degrau tentado.
 *   `degrau` é o degrau que coube ({ fps, segundos, qualidade }) ou null se nenhum
 *   coube. Os comandos de figurinha com som (!s/ e !s+) usam `degrau.segundos`
 *   como teto pro corte do áudio (o corte exato sai da duração real do WebP,
 *   ver lerInfoWebp em modulos/somFigurinha.js).
 */
async function gerarFigurinhaDeVideo({
    Sticker, StickerTypes, bufferVideo, filtroExtra = null, rodarFfmpeg, pasta, pack, autor,
    degraus = DEGRAUS, limiteBytes = LIMITE_BYTES, duracaoOrigem = null
}) {
    const sufixo = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const entrada = path.join(pasta, `stickervid_in_${sufixo}.mp4`);
    const temporarios = [entrada];
    const tentativas = [];

    try {
        fs.writeFileSync(entrada, bufferVideo);

        for (const degrau of degraus) {
            const duracaoAlvo = (Number.isFinite(duracaoOrigem) && duracaoOrigem > 0)
                ? Math.min(degrau.segundos, duracaoOrigem)
                : degrau.segundos;
            // evita repetir degraus equivalentes (quando a origem é menor que o corte)
            const chave = `${duracaoAlvo}|${degrau.fps}|${degrau.qualidade}`;
            if (tentativas.some(t => t._chave === chave)) continue;

            const saida = path.join(pasta, `stickervid_out_${sufixo}_${degrau.fps}fps_${duracaoAlvo}s.mp4`);
            temporarios.push(saida);

            // Quadrado 512x512 (preenche e corta o excesso, como o
            // StickerTypes.CROPPED), sem áudio, com menos quadros e menos segundos.
            // O filtro extra (texto do !s-) vem por último: desenhar o texto
            // antes do corte faria um vídeo "em pé" perder a legenda.
            const filtro = `scale=512:512:force_original_aspect_ratio=increase,crop=512:512,fps=${degrau.fps}`
                + (filtroExtra ? `,${filtroExtra}` : '');
            await rodarFfmpeg([
                '-y', '-i', entrada,
                '-t', String(duracaoAlvo),
                '-an', // WebP não carrega áudio; o som (!s/ e !s+) vai à parte (modulos/somFigurinha.js)
                '-vf', filtro,
                saida
            ]);

            const sticker = new Sticker(fs.readFileSync(saida), {
                pack,
                author: autor,
                type: StickerTypes.CROPPED,
                quality: degrau.qualidade
            });
            const bufferFigurinha = await sticker.toBuffer();
            tentativas.push({ fps: degrau.fps, segundos: duracaoAlvo, qualidade: degrau.qualidade, bytes: bufferFigurinha.length, _chave: chave });

            if (bufferFigurinha.length <= limiteBytes) {
                const tentativasLimpas = tentativas.map(({ _chave, ...rest }) => rest);
                return { coube: true, buffer: bufferFigurinha, tentativas: tentativasLimpas, degrau: { fps: degrau.fps, segundos: duracaoAlvo, qualidade: degrau.qualidade } };
            }
        }

        const tentativasLimpas = tentativas.map(({ _chave, ...rest }) => rest);
        return { coube: false, buffer: null, tentativas: tentativasLimpas, degrau: null };
    } finally {
        for (const arquivo of temporarios) {
            try { if (fs.existsSync(arquivo)) fs.unlinkSync(arquivo); } catch (_) { /* segue */ }
        }
    }
}

module.exports = { gerarFigurinhaDeVideo, LIMITE_BYTES, DEGRAUS };
