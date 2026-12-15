const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');
const { execFile, execFileSync } = require('child_process');

// Essas duas dependências são "pesadas" (binários nativos/baixados). Se
// falharem ao carregar, isso NÃO deve derrubar o bot inteiro — só os
// comandos que dependem delas (!sticker, !attp, !play, !video) ficam
// indisponíveis, com uma mensagem clara em vez de crash.
let Sticker = null, StickerTypes = null;
try {
    ({ Sticker, StickerTypes } = require('wa-sticker-formatter'));
} catch (e) {
    console.error('[MIDIA] wa-sticker-formatter não carregou:', e.message);
}

// Figurinha de vídeo com tamanho garantido (WhatsApp só abre até 500 KB).
const { gerarFigurinhaDeVideo } = require('./stickerVideo');
const Estilo = require('../estilo');

// Figurinha com SOM (!s/ e !s+). Se este módulo falhar ao carregar, só esses
// dois comandos ficam indisponíveis — o resto do bot segue normal.
let somFigurinha = null;
try {
    somFigurinha = require('./somFigurinha');
} catch (e) {
    console.error('[MIDIA] somFigurinha não carregou:', e.message);
}

let youtubedl = null;
try {
    youtubedl = require('youtube-dl-exec');
} catch (e) {
    console.error('[MIDIA] youtube-dl-exec não carregou:', e.message);
}

function _criarYtdlpSistema() {
    const { execFile: _execFile } = require('child_process');
    const _bin = (() => {
        try { execFileSync('yt-dlp', ['--version'], { stdio: 'ignore' }); return 'yt-dlp'; } catch (_) {}
        try { execFileSync('python3', ['-m', 'yt_dlp', '--version'], { stdio: 'ignore' }); return 'python3 -m yt_dlp'; } catch (_) {}
        return null;
    })();
    if (!_bin) return null;
    return (url, opts = {}) => new Promise((resolve, reject) => {
        const args = [];
        const push = (...a) => args.push(...a);
        if (opts.output) push('-o', opts.output);
        if (opts.noCheckCertificates) push('--no-check-certificates');
        if (opts.preferFreeFormats) push('--prefer-free-formats');
        if (opts.ffmpegLocation) push('--ffmpeg-location', opts.ffmpegLocation);
        if (opts.noPlaylist) push('--no-playlist');
        if (opts.matchFilter) push('--match-filter', opts.matchFilter);
        if (opts.jsRuntimes) push('--js-runtimes', opts.jsRuntimes);
        if (opts.extractorArgs) push('--extractor-args', opts.extractorArgs);
        if (opts.cookies) push('--cookies', opts.cookies);
        if (opts.format) push('-f', opts.format);
        if (opts.extractAudio) push('-x');
        if (opts.audioFormat) push('--audio-format', opts.audioFormat);
        if (opts.audioQuality !== undefined) push('--audio-quality', String(opts.audioQuality));
        push(url);
        const cmd = _bin === 'yt-dlp' ? 'yt-dlp' : 'python3';
        const finalArgs = _bin === 'yt-dlp' ? args : ['-m', 'yt_dlp', ...args];
        _execFile(cmd, finalArgs, { timeout: 120000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
            if (err) { err.stderr = stderr; err.stdout = stdout; return reject(err); }
            resolve({ stdout, stderr });
        });
    });
}

// Fallback: usa o binário yt-dlp do sistema quando o pacote npm não está disponível.
if (!youtubedl) {
    const sys = _criarYtdlpSistema();
    if (sys) {
        youtubedl = sys;
        console.log('[MIDIA] usando fallback yt-dlp do sistema');
    }
} else {
    // Se o pacote existir mas o binário interno falhar (ENOENT), tenta yt-dlp do sistema.
    const _origYtdl = youtubedl;
    const _sysYtdl = _criarYtdlpSistema();
    if (_sysYtdl) {
        youtubedl = async (url, opts = {}) => {
            try {
                return await _origYtdl(url, opts);
            } catch (e) {
                const msg = String((e && (e.stderr || e.message)) || e || '');
                if (/ENOENT|not found|spawn|No such file/i.test(msg)) {
                    console.warn('[MIDIA] youtube-dl-exec falhou, tentando yt-dlp do sistema...');
                    return await _sysYtdl(url, opts);
                }
                throw e;
            }
        };
    }
}

// Mesma lógica de import opcional: se o tesseract.js não carregar, só o
// !ocr fica indisponível — o resto do bot segue normal.
let TesseractJS = null;
try {
    TesseractJS = require('tesseract.js');
} catch (e) {
    console.error('[MIDIA] tesseract.js não carregou:', e.message);
}

// O binário empacotado pelo ffmpeg-static ficou CONFIRMADO incompleto no
// Railway (sem o filtro "drawtext" — !attp, !s-, !brat e !meme dependem
// dele). Por isso agora damos prioridade ao ffmpeg completo do sistema,
// instalado via nixpacks.toml (nixPkgs inclui "ffmpeg"). Se por algum
// motivo ele não estiver disponível, cai pro ffmpeg-static como reserva —
// nesse caso os comandos de texto animado continuam falhando (a checagem
// de boot logo abaixo avisa isso), mas !sticker simples, !play e !tomp3
// continuam funcionando normalmente.
let ffmpegPath = null;
function localizarFfmpeg() {
    // 1) ffmpeg do sistema no PATH (preferido: binário completo, com drawtext).
    try {
        execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
        return 'ffmpeg';
    } catch (_) { /* segue */ }
    // 2) binário do ffmpeg-static, se o arquivo existir de verdade.
    const candidatos = [];
    try {
        const estatico = require('ffmpeg-static');
        if (estatico) candidatos.push(estatico);
    } catch (_) { /* módulo pode não estar instalado */ }
    // 3) caminhos comuns em containers Linux (Railway, Square Cloud, etc.).
    candidatos.push('/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/bin/ffmpeg', '/snap/bin/ffmpeg');
    for (const caminho of candidatos) {
        try {
            if (caminho && fs.existsSync(caminho)) {
                execFileSync(caminho, ['-version'], { stdio: 'ignore' });
                return caminho;
            }
        } catch (_) { /* tenta o próximo */ }
    }
    return null; // nenhum ffmpeg utilizável
}
ffmpegPath = localizarFfmpeg();
const temFfmpeg = !!ffmpegPath;
if (!temFfmpeg) {
    console.error('[MIDIA] ⚠️ Nenhum ffmpeg utilizável encontrado — !attp, !s-, !brat, !meme e !tomp3 vão falhar. O !play ainda funciona baixando o áudio original (sem converter pra mp3).');
}

// ─── CONFIGURAÇÃO DAS FIGURINHAS ───
const STICKER_PACK = "LeicyBot 💧🌊";
const STICKER_AUTOR = "O.X & LiL GTA";

// Fonte usada para desenhar texto (!s-legenda e !attp). Baixe qualquer fonte
// .ttf gratuita (ex: Google Fonts, "Bebas Neue" ou "Roboto-Bold") e salve
// EXATAMENTE neste caminho dentro do seu projeto: modulos/assets/font.ttf
// Sem esse arquivo, !s-legenda e !attp não vão funcionar (o resto do bot
// continua normal).
const FONT_PATH = path.join(__dirname, 'assets', 'font.ttf');

// ─── CHECAGEM DE CAPACIDADES DO FFMPEG (no boot) ───
// !attp, !s-, !brat e !meme dependem do filtro "drawtext" (texto desenhado)
// e o !attp especificamente depende do encoder "libvpx" (pra gerar webm com
// transparência). Roda uma vez no boot e só LOGA o resultado — não trava a
// inicialização do bot. Assim, se um binário de ffmpeg incompleto for usado
// no servidor, isso aparece claro no log em vez de gerar mensagens de erro
// confusas (tipo "confirme o font.ttf") toda vez que alguém usar o comando.
if (temFfmpeg) {
    execFile(ffmpegPath, ['-hide_banner', '-filters'], (erro, stdout) => {
        if (erro) {
            console.error('[MIDIA] Não consegui checar os filtros do ffmpeg no boot:', erro.message);
            return;
        }
        if (!/drawtext/i.test(stdout)) {
            console.error('[MIDIA] ⚠️ O binário do ffmpeg em uso NÃO tem o filtro "drawtext" — !attp, !s-, !brat e !meme vão falhar até isso ser corrigido (binário do ffmpeg incompleto).');
        }
    });
    execFile(ffmpegPath, ['-hide_banner', '-encoders'], (erro, stdout) => {
        if (erro) return;
        if (!/libvpx/i.test(stdout)) {
            console.error('[MIDIA] ⚠️ O binário do ffmpeg em uso NÃO tem o encoder "libvpx" — !attp (figurinha animada com transparência) vai falhar até isso ser corrigido.');
        }
    });
}

// Monta uma mensagem de erro mais útil pro usuário a partir do erro real do
// ffmpeg, em vez de sempre culpar o font.ttf (que na maioria das falhas nem
// é o problema).
function mensagemErroFfmpeg(erro) {
    const texto = String(erro?.message || erro || '');
    if (/ffmpeg não está instalado/i.test(texto)) {
        return " O servidor está sem ffmpeg — avise o dono para instalar o ffmpeg no deploy.";
    }
    if (/font/i.test(texto)) {
        return " Confirme que existe o arquivo modulos/assets/font.ttf no projeto.";
    }
    return " Tenta de novo em alguns segundos — se persistir, avisa o dono do bot.";
}

// Escapa caracteres especiais da sintaxe de FILTRO do ffmpeg (drawtext).
// Isso não é escaping de shell — usamos execFile (sem shell) justamente
// para não correr risco de injeção de comando vinda de texto do usuário.
function escaparParaDrawtext(texto) {
    return String(texto)
        .replace(/\\/g, '\\\\')
        .replace(/:/g, '\\:')
        .replace(/'/g, '')
        .replace(/%/g, '')
        .slice(0, 60);
}

// ── TAMANHO DE FONTE DINÂMICO ──────────────────────────────────────
// Antes, !attp/!brat/!s-/!meme usavam um fontsize fixo — ficava pequeno
// demais pra textos curtos (ex: uma palavra só) e não escalava com o
// tamanho da imagem. Agora o tamanho se ajusta automaticamente.

// Pra canvas quadrado fixo 512x512 (!attp e !brat): calcula em PIXELS,
// maior quanto mais curto for o texto, sem deixar passar da largura
// disponível (limitado entre 28px e 120px).
function calcularFontSizeQuadrado(texto, ladoCanvas = 512) {
    const larguraMaxima = ladoCanvas * 0.85; // 15% de margem nas laterais
    const larguraMediaPorCaractere = 0.58; // estimativa pra fonte em negrito/condensada
    const porLargura = Math.floor(larguraMaxima / (texto.length * larguraMediaPorCaractere));
    return Math.max(28, Math.min(120, porLargura));
}

// Pra canvas de tamanho variável (!s- e !meme, que herdam a resolução da
// foto/vídeo do usuário): retorna uma EXPRESSÃO do ffmpeg (não um número),
// proporcional à altura real do quadro — assim o texto acompanha o
// tamanho de qualquer imagem, em vez de ficar minúsculo em fotos grandes.
function fontsizeProporcional(texto) {
    if (texto.length <= 10) return 'h/9';
    if (texto.length <= 20) return 'h/11';
    if (texto.length <= 35) return 'h/14';
    return 'h/18';
}

function rodarFfmpeg(argumentos) {
    return new Promise((resolve, reject) => {
        if (!ffmpegPath) {
            return reject(new Error('ffmpeg não está instalado neste servidor'));
        }
        execFile(ffmpegPath, argumentos, (erro, stdout, stderr) => {
            if (erro) return reject(new Error(stderr || erro.message));
            resolve();
        });
    });
}

// ─── BUSCA TOLERANTE (item 3 do plano) ───
// Normaliza uma string pra comparação "aproximada": remove acentos, baixa
// pra minúsculas e tira pontuação. Não é fuzzy matching sofisticado de
// propósito — só o suficiente pra pegar o caso comum de acento/maiúscula/
// pontuação diferente entre o que o usuário digitou e o que a API achou.
function normalizarParaComparacao(texto) {
    return String(texto)
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// Decide se o resultado encontrado é "longe demais" do termo buscado.
// Considera próximo o suficiente se um contém o outro, ou se pelo menos
// metade das palavras do termo buscado aparece no resultado.
function resultadoDivergeDoTermo(termoBuscado, resultadoEncontrado) {
    const a = normalizarParaComparacao(termoBuscado);
    const b = normalizarParaComparacao(resultadoEncontrado);
    if (!a || !b) return false;
    if (b.includes(a) || a.includes(b)) return false;
    const palavrasA = a.split(' ').filter(Boolean);
    if (palavrasA.length === 0) return false;
    const emComum = palavrasA.filter(p => b.includes(p)).length;
    return (emComum / palavrasA.length) < 0.5;
}

const AVISO_RESULTADO_APROXIMADO = "⚠️ Não achei exato, mostrando o mais próximo:\n\n";

// ─── INFORMAÇÕES DA MÚSICA (mostradas depois do !play) ───
// Funciona como o "card" de apps de música: título, artista, participações
// (feats), produtor (quando o MusicBrainz tem), álbum, lançamento, gênero,
// duração e se é explícita. Tudo é "melhor esforço": qualquer falha aqui
// NUNCA afeta o áudio, que já foi enviado antes desta mensagem.

async function fetchComTimeout(url, ms = 6000, headers = undefined) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
        return await fetch(url, headers ? { signal: ctrl.signal, headers } : { signal: ctrl.signal });
    } finally {
        clearTimeout(timer);
    }
}

// Tira do título do vídeo as partes que não fazem parte do nome da música
// (ex: "(Official Music Video)", "[Lyric Video]", "HD", "Remastered").
function limparTermoMusical(titulo) {
    return String(titulo || '')
        .replace(/\((?:official|oficial|clipe|videoclipe|vídeo|video|áudio|audio|lyric|lyrics|letra|legendado|visualizer|visualiser|hd|hq|4k|8k|remaster(?:ed)?|ao vivo|aovivo|live)[^)]*\)/gi, ' ')
        .replace(/\[(?:official|oficial|clipe|vídeo|video|áudio|audio|lyric|lyrics|letra|legendado|hd|hq|4k|8k)[^\]]*\]/gi, ' ')
        .replace(/\b(?:official\s+music\s+video|official\s+video|official\s+audio|videoclipe\s+oficial|clipe\s+oficial|lyric\s+video|com\s+legendas?|legendado)\b/gi, ' ')
        .replace(/\s{2,}/g, ' ')
        .replace(/[\s\-–—]+$/, '')
        .trim();
}

// Separa "Artista feat. Fulano & Beltrano" em { artista, feats }. Aceita o
// "feat." no meio do título (com ou sem parênteses/colchetes).
function separarArtistaEFeats(texto) {
    const bruto = String(texto || '').trim();
    const re = /[\s(\[]*(?:feat\.?|ft\.?|featuring)\s+([^)\]]+)[)\]]?/i;
    const m = bruto.match(re);
    if (!m) return { artista: bruto, feats: '' };
    const feats = m[1].replace(/[\s\-–—]+$/, '').trim();
    const artista = (bruto.slice(0, m.index) + ' ' + bruto.slice(m.index + m[0].length))
        .replace(/\s{2,}/g, ' ')
        .replace(/\(\s*\)|\[\s*\]/g, ' ')
        .replace(/\s{2,}/g, ' ')
        .replace(/[\s\-–—]+$/, '')
        .trim();
    return { artista, feats };
}

// Palavras que não ajudam a identificar a música (artigos, preposições e
// termos de versão). Servem pra comparação de similaridade.
const PALAVRAS_VAZIAS_MUSICA = new Set([
    'de', 'da', 'do', 'das', 'dos', 'the', 'a', 'o', 'as', 'os', 'e', 'and', 'of', 'in', 'no', 'na',
    'para', 'com', 'feat', 'ft', 'featuring', 'remix', 'version', 'ao', 'vivo', 'live', 'oficial', 'official'
]);
function palavrasMusica(texto) {
    return normalizarParaComparacao(texto).split(' ').filter(p => p && p.length > 1 && !PALAVRAS_VAZIAS_MUSICA.has(p));
}

// Confere se o resultado do iTunes realmente corresponde ao que foi baixado.
// Sem isso, uma busca por "Aula de matematica 2026" podia "achar" uma música
// homônima de 1998 e mostrar dados errados.
function pareceMesmaMusica(termo, resultado) {
    const a = palavrasMusica(termo);
    const b = new Set(palavrasMusica(resultado));
    if (!a.length || !b.size) return false;
    let comuns = 0;
    for (const palavra of a) {
        if (b.has(palavra)) { comuns++; continue; }
        for (const outra of b) {
            if (outra.includes(palavra) || palavra.includes(outra)) { comuns++; break; }
        }
    }
    return (comuns / a.length) >= 0.75;
}

function formatarDataLancamento(iso) {
    if (!iso) return null;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return null;
    try {
        return d.toLocaleDateString('pt-PT', { timeZone: 'Africa/Maputo', day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (_) {
        return d.toISOString().slice(0, 10).split('-').reverse().join('/');
    }
}

function formatarDuracaoMs(ms) {
    const total = Math.round((Number(ms) || 0) / 1000);
    if (!total) return null;
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

async function buscarInfoItunes(termo) {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(termo)}&entity=song&limit=8&country=US`;
    const res = await fetchComTimeout(url, 6000);
    if (!res || !res.ok) return null;
    const dados = await res.json();
    const musicas = (dados.results || []).filter(r => r.trackName && r.artistName);
    if (!musicas.length) return null;
    // Só aceita resultado que combine de verdade com o termo pedido.
    const parecido = musicas.find(r => pareceMesmaMusica(termo, `${r.artistName} ${r.trackName}`));
    return parecido || null;
}

// MusicBrainz pede no máximo 1 requisição por segundo — por isso espaçamos as
// chamadas. Se o servidor responder 503 (comum quando está sobrecarregado),
// tenta uma vez mais; se continuar, o produtor simplesmente não é mostrado.
let ultimoPedidoMusicBrainz = 0;
async function pedirMusicBrainz(url) {
    const espera = 1100 - (Date.now() - ultimoPedidoMusicBrainz);
    if (espera > 0) await new Promise(r => setTimeout(r, espera));
    ultimoPedidoMusicBrainz = Date.now();
    const cabecalhos = { 'User-Agent': 'LeicyBot/1.0 (https://github.com/oldenleicy)' };
    let res = await fetchComTimeout(url, 4000, cabecalhos);
    if (res && res.status === 503) {
        await new Promise(r => setTimeout(r, 2000));
        ultimoPedidoMusicBrainz = Date.now();
        res = await fetchComTimeout(url, 4000, cabecalhos);
    }
    return res;
}

async function buscarProdutorMusicBrainz(titulo, artista) {
    if (!titulo) return null;
    const consulta = artista
        ? `recording:"${titulo}" AND artist:"${artista}"`
        : `recording:"${titulo}"`;
    const busca = await pedirMusicBrainz(`https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(consulta)}&fmt=json&limit=3`);
    if (!busca || !busca.ok) return null;
    const dadosBusca = await busca.json();
    const mbid = dadosBusca.recordings && dadosBusca.recordings[0] && dadosBusca.recordings[0].id;
    if (!mbid) return null;
    const detalhe = await pedirMusicBrainz(`https://musicbrainz.org/ws/2/recording/${mbid}?inc=artist-rels&fmt=json`);
    if (!detalhe || !detalhe.ok) return null;
    const dadosDetalhe = await detalhe.json();
    const nomes = (dadosDetalhe.relations || [])
        .filter(r => /producer/i.test(r.type || ''))
        .map(r => r.artist && r.artist.name)
        .filter(Boolean);
    const unicos = [...new Set(nomes)];
    return unicos.length ? unicos.join(', ') : null;
}

// Monta a mensagem final. Devolve null se nem título tiver.
async function montarInfoMusica(tituloArquivo, fonte) {
    const tituloLimpo = limparTermoMusical(tituloArquivo) || String(tituloArquivo || '').trim();
    if (!tituloLimpo) return null;

    let itunes = null;
    try { itunes = await buscarInfoItunes(tituloLimpo); } catch (_) { /* segue sem dados */ }

    const titulo = (itunes && itunes.trackName) || tituloLimpo;
    const artistaSeparado = separarArtistaEFeats((itunes && itunes.artistName) || '');
    const tituloSeparado = separarArtistaEFeats(titulo);
    const artista = artistaSeparado.artista || '';
    const feats = [...new Set([artistaSeparado.feats, tituloSeparado.feats].filter(Boolean))];
    const tituloMusica = tituloSeparado.artista || titulo;

    let produtor = null;
    if (itunes) {
        try { produtor = await buscarProdutorMusicBrainz(tituloMusica, artista); } catch (_) { /* opcional */ }
    }

    const linhas = ['🎵 *INFORMAÇÕES DA MÚSICA*', ''];
    const add = (rotulo, valor) => { if (valor) linhas.push(`${rotulo} ${valor}`); };
    add('🎧 *Título:*', tituloMusica);
    add('🎤 *Artista:*', artista);
    add('🤝 *Participações:*', feats.length ? feats.join(', ') : '');
    add('🎛️ *Produtor:*', produtor);
    if (itunes) {
        const temFaixa = itunes.trackNumber && itunes.trackCount && Number(itunes.trackCount) > 1;
        const album = itunes.collectionName
            ? `${itunes.collectionName}${temFaixa ? ` (faixa ${itunes.trackNumber} de ${itunes.trackCount})` : ''}`
            : '';
        add('💿 *Álbum:*', album);
        add('📅 *Lançamento:*', formatarDataLancamento(itunes.releaseDate) || itunes.releaseDate);
        add('🎼 *Gênero:*', itunes.primaryGenreName);
        add('⏱️ *Duração:*', formatarDuracaoMs(itunes.trackTimeMillis));
        if (String(itunes.trackExplicitness || '').toLowerCase() === 'explicit') add('🔞 *Conteúdo:*', 'explícito');
    }
    add('🔎 *Fonte do áudio:*', fonte);
    if (!itunes && !produtor) {
        linhas.push('');
        linhas.push('ℹ️ Não encontrei dados musicais (artista/lançamento) para esse áudio — pode ser um vídeo ou uma música fora dos catálogos.');
    }
    return linhas.join('\n').trim();
}

// Retry simples pra APIs instáveis (item 2.2 do plano): tenta de novo 1x em
// erro de rede ou status 5xx. Em 429 (rate limit) ou na última tentativa,
// devolve a resposta como está — repetir um 429 na hora só pioraria o limite.
async function fetchComRetry(url, maxTentativas = 2) {
    let ultimoErro = null;
    for (let i = 0; i < maxTentativas; i++) {
        try {
            const resposta = await fetch(url);
            if (resposta.ok || resposta.status === 429 || i === maxTentativas - 1) {
                return resposta;
            }
        } catch (erroRede) {
            ultimoErro = erroRede;
            if (i === maxTentativas - 1) throw erroRede;
        }
    }
    if (ultimoErro) throw ultimoErro;
}

async function baixarMidiaDaMensagem(msg) {
    const tipoMsg = msg.message?.imageMessage || msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage ? 'imagem' :
                    msg.message?.videoMessage || msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.videoMessage ? 'video' : null;

    if (!tipoMsg) return { tipoMsg: null };

    const midiaObjeto = msg.message?.imageMessage || msg.message?.videoMessage ||
                        msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage ||
                        msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.videoMessage;

    const segundos = Number(midiaObjeto?.seconds) || 0;
    if (tipoMsg === 'video' && segundos > 15) {
        return { tipoMsg, erroLimite: true, segundos };
    }

    const streamMidia = await downloadContentFromMessage(midiaObjeto, tipoMsg === 'imagem' ? 'image' : 'video');
    let bufferCompleto = Buffer.from([]);
    for await (const pedaco of streamMidia) {
        bufferCompleto = Buffer.concat([bufferCompleto, pedaco]);
    }
    return { tipoMsg, buffer: bufferCompleto, segundos };
}

async function baixarFigurinhaRespondida(msg) {
    const stickerMsg = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.stickerMessage;
    if (!stickerMsg) return null;

    const streamSticker = await downloadContentFromMessage(stickerMsg, 'sticker');
    let bufferCompleto = Buffer.from([]);
    for await (const pedaco of streamSticker) {
        bufferCompleto = Buffer.concat([bufferCompleto, pedaco]);
    }
    return bufferCompleto;
}

// Usada só pelo !tomp3/!toaudio (7): aceita vídeo, áudio/nota de voz ou
// figurinha respondida — mais abrangente que baixarMidiaDaMensagem, que só
// lida com imagem/vídeo.
async function baixarMidiaParaAudio(msg) {
    const ctx = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    const videoMsg = msg.message?.videoMessage || ctx?.videoMessage;
    const audioMsg = msg.message?.audioMessage || ctx?.audioMessage;
    const stickerMsg = msg.message?.stickerMessage || ctx?.stickerMessage;

    let tipo = null, midiaObjeto = null;
    if (videoMsg) { tipo = 'video'; midiaObjeto = videoMsg; }
    else if (audioMsg) { tipo = 'audio'; midiaObjeto = audioMsg; }
    else if (stickerMsg) { tipo = 'sticker'; midiaObjeto = stickerMsg; }

    if (!tipo) return { tipo: null };

    const streamMidia = await downloadContentFromMessage(midiaObjeto, tipo === 'sticker' ? 'sticker' : tipo);
    let bufferCompleto = Buffer.from([]);
    for await (const pedaco of streamMidia) {
        bufferCompleto = Buffer.concat([bufferCompleto, pedaco]);
    }
    return { tipo, buffer: bufferCompleto };
}

// Corta a mídia em quadrado 512x512 pelo centro (preenche e joga fora o
// excesso), igual ao StickerTypes.CROPPED.
const CORTE_QUADRADO_512 = 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512';

async function criarFigurinha(sock, msg, from, legenda) {
    if (!Sticker) {
        return sock.sendMessage(from, { text: "❌ O recurso de figurinhas está temporariamente indisponível (biblioteca não carregou no servidor)." }, { quoted: msg });
    }

    const { tipoMsg, buffer, erroLimite, segundos } = await baixarMidiaDaMensagem(msg);

    if (!tipoMsg) {
        return sock.sendMessage(from, { text: "❌ Você precisa responder a uma imagem ou vídeo curto com o comando *!sticker*!" }, { quoted: msg });
    }
    if (erroLimite) {
        return sock.sendMessage(from, { text: "⚠️ O vídeo pode ter no máximo 15 segundos para virar figurinha animada. (Tento manter a maior duração possível dentro do limite de 500KB do WhatsApp.)" }, { quoted: msg });
    }

    await sock.sendMessage(from, { text: "⏳ Processando sua figurinha..." }, { quoted: msg });

    let midiaFinal = buffer;
    let arquivoComLegenda = null;
    // Filtro do texto do !s-. O texto é desenhado DEPOIS de cortar a mídia em
    // quadrado 512x512, e não antes: a figurinha é sempre quadrada (CROPPED
    // corta o excesso pelo centro) e o texto fica embaixo — se ele fosse
    // desenhado na foto/vídeo inteiro, numa foto "em pé" (a maioria das de
    // celular) o corte jogaria o texto fora e a figurinha sairia sem legenda.
    let filtroLegenda = null;

    try {
        if (legenda) {
            const textoSeguro = escaparParaDrawtext(legenda);
            // calcularFontSizeQuadrado nunca desce de 28px e, com 44+ letras, o
            // texto passaria da largura de 512px — nesse caso usa 18px.
            const tamanhoFonte = textoSeguro.length > 43 ? 18 : calcularFontSizeQuadrado(textoSeguro, 512);
            filtroLegenda = `drawtext=fontfile='${FONT_PATH}':text='${textoSeguro}':fontsize=${tamanhoFonte}:fontcolor=white:borderw=4:bordercolor=black:x=(w-text_w)/2:y=h-text_h-20`;

            if (tipoMsg === 'imagem') {
                // Imagem: corta em quadrado e desenha o texto no mesmo passo do ffmpeg.
                const sufixo = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
                const entradaTmp = path.join(__dirname, `sticker_in_${sufixo}.jpg`);
                const saidaTmp = path.join(__dirname, `sticker_out_${sufixo}.jpg`);
                arquivoComLegenda = saidaTmp; // o finally apaga, mesmo se o ffmpeg falhar
                try {
                    fs.writeFileSync(entradaTmp, buffer);
                    await rodarFfmpeg(['-y', '-i', entradaTmp, '-vf', `${CORTE_QUADRADO_512},${filtroLegenda}`, saidaTmp]);
                    midiaFinal = fs.readFileSync(saidaTmp);
                } finally {
                    if (fs.existsSync(entradaTmp)) fs.unlinkSync(entradaTmp);
                }
            }
            // Vídeo: o texto entra no próprio passo de redução do vídeo
            // (gerarFigurinhaDeVideo, logo abaixo), também depois do corte.
        }

        let bufferFigurinha;
        if (tipoMsg === 'video') {
            // Vídeo → figurinha animada: o WhatsApp só abre até 500 KB, então
            // reduz e mede o tamanho até caber (ver modulos/stickerVideo.js).
            const resultado = await gerarFigurinhaDeVideo({
                Sticker,
                StickerTypes,
                bufferVideo: midiaFinal,
                filtroExtra: filtroLegenda, // texto do !s- (null no !sticker simples)
                rodarFfmpeg,
                pasta: __dirname,
                pack: STICKER_PACK,
                autor: STICKER_AUTOR,
                duracaoOrigem: segundos || null
            });
            if (!resultado.coube) {
                const resumo = resultado.tentativas
                    .map(t => `${t.fps}fps/${t.segundos}s/q${t.qualidade}→${Math.round(t.bytes / 1024)}KB`)
                    .join(', ');
                console.warn(`[STICKER] Vídeo pesado demais mesmo depois de reduzir (limite 500 KB). Tentativas: ${resumo}`);
                return sock.sendMessage(from, { text: "⚠️ Esse vídeo é pesado demais pra virar figurinha — o WhatsApp só aceita até 500 KB. Tenta um vídeo mais curto ou com menos movimento." }, { quoted: msg });
            }
            bufferFigurinha = resultado.buffer;
        } else {
            const sticker = new Sticker(midiaFinal, {
                pack: STICKER_PACK,
                author: STICKER_AUTOR,
                type: StickerTypes.CROPPED, // preenche o quadrado (corta o excesso) em vez de deixar bordas vazias
                quality: 70
            });
            bufferFigurinha = await sticker.toBuffer();
        }
        await sock.sendMessage(from, { sticker: bufferFigurinha }, { quoted: msg });
    } catch (erro) {
        console.error('[STICKER] Erro:', erro.message || erro);
        const dica = legenda ? mensagemErroFfmpeg(erro) : "";
        await sock.sendMessage(from, { text: `❌ Falha ao criar a figurinha.${dica}` }, { quoted: msg });
    } finally {
        if (arquivoComLegenda && fs.existsSync(arquivoComLegenda)) fs.unlinkSync(arquivoComLegenda);
    }
}

// ─── FIGURINHA COM SOM (!s/ e !s+) ───
// !s/  → usa o áudio do próprio vídeo.
// !s+  → responde a vídeo, imagem ou figurinha; o bot pede o áudio e, quando
//        a pessoa manda, junta tudo numa figurinha com som.
// A parte "pesada" (áudio, protobuf, envio) fica em modulos/somFigurinha.js.

// Erros do somFigurinha que acontecem ANTES de qualquer envio: dá pra mandar
// a figurinha simples no lugar. Qualquer outro erro pode ter enviado algo
// pela metade, então não reenviamos (evita figurinha duplicada).
const CODIGOS_ERRO_SEM_ENVIO = new Set(['SEM_AUDIO', 'AUDIO_MUDO', 'SEM_OPUS', 'AUDIO_INVALIDO', 'WEBP_INVALIDO', 'FFMPEG']);
const LIMITE_AUDIO_BAIXADO_BYTES = 25 * 1024 * 1024;

// Quem pediu. Tira o sufixo de dispositivo (":12@") pra a mesma pessoa ser
// sempre reconhecida entre o !s+ e o áudio que ela manda depois.
function identificarUsuario(msg) {
    const jid = msg.key.participant || msg.key.remoteJid || '';
    return jid.replace(/:\d+@/, '@');
}

function avisoRecursoIndisponivel(sock, from, msg) {
    if (!Sticker) {
        return sock.sendMessage(from, { text: "❌ O recurso de figurinhas está temporariamente indisponível (biblioteca não carregou no servidor)." }, { quoted: msg });
    }
    if (!somFigurinha) {
        return sock.sendMessage(from, { text: "❌ O recurso de figurinha com som está temporariamente indisponível no servidor." }, { quoted: msg });
    }
    return null;
}

// Mídia (vídeo/imagem/figurinha) → WebP. Mesmo caminho do !s, sem legenda.
async function gerarWebpDaMidia(tipo, buffer, segundosOrigem = null) {
    if (tipo === 'figurinha') return { coube: true, buffer, degrau: null };
    if (tipo === 'video') {
        return gerarFigurinhaDeVideo({
            Sticker, StickerTypes, bufferVideo: buffer, filtroExtra: null,
            rodarFfmpeg, pasta: __dirname, pack: STICKER_PACK, autor: STICKER_AUTOR,
            duracaoOrigem: segundosOrigem
        });
    }
    const sticker = new Sticker(buffer, {
        pack: STICKER_PACK,
        author: STICKER_AUTOR,
        type: StickerTypes.CROPPED,
        quality: 70
    });
    return { coube: true, buffer: await sticker.toBuffer(), degrau: null };
}

function avisarVideoPesado(sock, from, msg, resultado) {
    const resumo = resultado.tentativas
        .map(t => `${t.fps}fps/${t.segundos}s/q${t.qualidade}→${Math.round(t.bytes / 1024)}KB`)
        .join(', ');
    console.warn(`[STICKER-SOM] Vídeo pesado demais mesmo depois de reduzir (limite 500 KB). Tentativas: ${resumo}`);
    return sock.sendMessage(from, { text: "⚠️ Esse vídeo é pesado demais pra virar figurinha — o WhatsApp só aceita até 500 KB. Tenta um vídeo mais curto ou com menos movimento." }, { quoted: msg });
}

// Manda a figurinha com som. Se o áudio não puder ser usado (sem áudio, mudo,
// etc.) manda a figurinha simples e explica por quê.
async function enviarFigurinhaSomOuSimples(sock, from, msgCitar, bufferWebp, bufferAudio, limiteSegundos) {
    try {
        const r = await somFigurinha.enviarFigurinhaComSom({
            sock, from, msg: msgCitar, bufferWebp, bufferAudio,
            rodarFfmpeg, pasta: __dirname, limiteSegundos
        });
        if (!r.comSom) {
            console.warn('[STICKER-SOM] modo reserva:', r.motivo);
            await sock.sendMessage(from, { text: "⚠️ Não consegui colocar o som dentro da figurinha agora, então mandei a figurinha e o áudio separados." }, { quoted: msgCitar });
        }
    } catch (erro) {
        if (erro && CODIGOS_ERRO_SEM_ENVIO.has(erro.codigo)) {
            console.warn(`[STICKER-SOM] ${erro.codigo}: ${erro.message}`);
            await sock.sendMessage(from, { sticker: bufferWebp }, { quoted: msgCitar });
            await sock.sendMessage(from, { text: `⚠️ ${somFigurinha.mensagemDeErro(erro)} Mandei a figurinha sem som.` }, { quoted: msgCitar });
        } else {
            throw erro;
        }
    }
}

// !s/ — figurinha com o áudio do próprio vídeo.
async function criarFigurinhaComSomProprio(sock, msg, from) {
    const indisponivel = avisoRecursoIndisponivel(sock, from, msg);
    if (indisponivel) return indisponivel;

    const { tipoMsg, buffer, erroLimite, segundos } = await baixarMidiaDaMensagem(msg);
    if (!tipoMsg) {
        return sock.sendMessage(from, { text: "❌ Responda a um *vídeo* com *!s/* (ou envie o vídeo com essa legenda). O som vem do próprio vídeo. Para usar outro áudio, é *!s+*." }, { quoted: msg });
    }
    if (tipoMsg === 'imagem') {
        return sock.sendMessage(from, { text: "❌ Imagem não tem áudio. Use *!s+* para escolher o áudio que vai na figurinha." }, { quoted: msg });
    }
    if (erroLimite) {
        return sock.sendMessage(from, { text: "⚠️ O vídeo pode ter no máximo 15 segundos para virar figurinha animada. (Tento manter a maior duração possível dentro do limite de 500KB do WhatsApp.)" }, { quoted: msg });
    }

    await sock.sendMessage(from, { text: "⏳ Processando sua figurinha com som..." }, { quoted: msg });
    try {
        const resultado = await gerarWebpDaMidia('video', buffer, segundos);
        if (!resultado.coube) return avisarVideoPesado(sock, from, msg, resultado);

        // O áudio é cortado com a duração REAL da figurinha, pra ficarem sincronizados.
        const info = somFigurinha.lerInfoWebp(resultado.buffer);
        const limite = info.duracao > 0 ? info.duracao : resultado.degrau.segundos;
        await enviarFigurinhaSomOuSimples(sock, from, msg, resultado.buffer, buffer, limite);
    } catch (erro) {
        console.error('[STICKER-SOM] Erro no !s/:', erro.message || erro);
        await sock.sendMessage(from, { text: "❌ Falha ao criar a figurinha com som." }, { quoted: msg });
    }
}

// !s+ — passo 1: guarda a mídia e pede o áudio.
async function iniciarFigurinhaComSomSeparado(sock, msg, from, busca) {
    const indisponivel = avisoRecursoIndisponivel(sock, from, msg);
    if (indisponivel) return indisponivel;

    const usuario = identificarUsuario(msg);

    if (/^cancelar$/i.test(busca)) {
        const tinha = somFigurinha.cancelarPendencia(from, usuario);
        return sock.sendMessage(from, { text: tinha ? "🛑 Certo, cancelei. Nenhuma figurinha foi criada." : "ℹ️ Você não tem nenhuma figurinha com som esperando áudio." }, { quoted: msg });
    }

    const ctx = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (ctx?.audioMessage) {
        return sock.sendMessage(from, { text: "❌ Responda a um *vídeo, imagem ou figurinha* com *!s+*. O áudio você manda logo depois." }, { quoted: msg });
    }

    let tipo = null, buffer = null, segundosOrigem = null;
    const midia = await baixarMidiaDaMensagem(msg);
    if (midia.tipoMsg) {
        if (midia.erroLimite) {
            return sock.sendMessage(from, { text: "⚠️ O vídeo pode ter no máximo 15 segundos para virar figurinha animada. (Tento manter a maior duração possível dentro do limite de tamanho do WhatsApp.)" }, { quoted: msg });
        }
        tipo = midia.tipoMsg;
        buffer = midia.buffer;
        segundosOrigem = midia.segundos || null;
    } else {
        const figurinha = await baixarFigurinhaRespondida(msg);
        if (figurinha) {
            if (!somFigurinha.lerInfoWebp(figurinha).valido) {
                return sock.sendMessage(from, { text: "❌ Não consegui ler essa figurinha." }, { quoted: msg });
            }
            tipo = 'figurinha';
            buffer = figurinha;
        }
    }

    if (!tipo) {
        return sock.sendMessage(from, { text: "❌ Responda a um *vídeo, imagem ou figurinha* com *!s+* (ou envie o vídeo/imagem com essa legenda). Depois é só mandar o áudio." }, { quoted: msg });
    }

    somFigurinha.registrarPendencia(from, usuario, { tipo, buffer, segundosOrigem, msgOrigem: msg });
    await sock.sendMessage(from, { text: "🔊 Agora me envie o *áudio* (ou uma nota de voz) de até 10 segundos que vai dentro da figurinha. Estou esperando por 2 minutos.\nSe a figurinha for animada, o som é ajustado à duração real da figurinha (até 15s de vídeo, conforme o limite de tamanho do WhatsApp), pra ficarem sincronizados.\nPara desistir: *!s+ cancelar*" }, { quoted: msg });
}

// !s+ — passo 2: chamado pelo comandos.js quando chega uma mensagem de áudio.
// Devolve true se o áudio era a resposta de um !s+ (e já foi tratado).
async function tratarAudioPendente(sock, msg) {
    if (!somFigurinha || !Sticker) return false;
    const audioMsg = msg.message?.audioMessage;
    if (!audioMsg || msg.key.fromMe) return false;

    const from = msg.key.remoteJid;
    const pendencia = somFigurinha.consumirPendencia(from, identificarUsuario(msg));
    if (!pendencia) return false;

    const msgCitar = pendencia.msgOrigem || msg;
    if (Number(audioMsg.fileLength) > LIMITE_AUDIO_BAIXADO_BYTES) {
        await sock.sendMessage(from, { text: "⚠️ Esse áudio é grande demais. Mande um de até 10 segundos e use *!s+* de novo." }, { quoted: msg });
        return true;
    }

    await sock.sendMessage(from, { text: "⏳ Processando sua figurinha com som..." }, { quoted: msg });
    try {
        const streamAudio = await downloadContentFromMessage(audioMsg, 'audio');
        let bufferAudio = Buffer.from([]);
        for await (const pedaco of streamAudio) {
            bufferAudio = Buffer.concat([bufferAudio, pedaco]);
        }

        const resultado = await gerarWebpDaMidia(pendencia.tipo, pendencia.buffer, pendencia.segundosOrigem || null);
        if (!resultado.coube) {
            await avisarVideoPesado(sock, from, msgCitar, resultado);
            return true;
        }
        await enviarFigurinhaSomOuSimples(sock, from, msgCitar, resultado.buffer, bufferAudio, somFigurinha.LIMITE_AUDIO_SEGUNDOS);
    } catch (erro) {
        console.error('[STICKER-SOM] Erro no !s+:', erro.message || erro);
        await sock.sendMessage(from, { text: "❌ Falha ao criar a figurinha com som." }, { quoted: msg });
    }
    return true;
}

module.exports = async (sock, msg, comando, args) => {
    const from = msg.key.remoteJid;
    const busca = args.join(" ").trim();

    switch (comando) {
        case 'menumidia':
            const menuMidiaTxt = Estilo.menu({
                emoji: '🎵',
                titulo: 'Mídia',
                subtitulo: 'figurinhas, buscas e downloads',
                secoes: [
                    { emoji: '🎨', nome: 'FIGURINHAS', itens: [
                        '*!sticker* ou *!s* — imagem ou vídeo curto vira figurinha',
                        '*!s- [legenda]* — figurinha com texto desenhado',
                        '*!s/* — figurinha COM SOM do próprio vídeo',
                        '*!s+* — figurinha com som (mídia + áudio)',
                        '*!attp [texto]* — figurinha animada com texto',
                        '*!toimg* / *!copiarsticker* — figurinha → imagem',
                        '*!brat [texto]* — estilo capa Brat',
                        '*!meme [cima] | [baixo]* — meme com texto',
                        '*!emojimix [emoji1]+[emoji2]* — mistura emojis'
                    ]},
                    { emoji: '🔎', nome: 'BUSCAS', itens: [
                        '*!anime [nome]* — ficha técnica real de um anime',
                        '*!clima [cidade]* — temperatura e meteorologia em tempo real',
                        '*!wikipedia [termo]* — resumo enciclopédico oficial',
                        '*!definicao [palavra]* — significado no dicionário',
                        '*!google [termo]* — link direto de pesquisa',
                        '*!frase* — frase motivacional aleatória',
                        '*!pinterest* / *!wallpaper [termo]* — atalhos de imagens',
                        '*!qrcode [texto]* — gera um QR Code',
                        '*!encurtar [url]* — reduz links longos'
                    ]},
                    { emoji: '🎧', nome: 'MUSICA & VIDEO', itens: [
                        '*!play [nome/link]* — baixa áudio do YouTube',
                        '*!video [nome/link]* — baixa vídeo do YouTube',
                        '*!tomp3* / *!toaudio* — extrai áudio de mídia',
                        '*!letra [artista - música]* — letra da música',
                        '*!tiktok [link]* — baixa vídeo do TikTok',
                        '*!instagram [link]* — baixa vídeo/reel do Instagram'
                    ]},
                    { emoji: '🐾', nome: 'IMAGENS ALEATORIAS', itens: [
                        '*!cachorro* / *!gato* / *!raposa* / *!pato* — foto aleatória'
                    ]},
                    { emoji: '🧠', nome: 'FERRAMENTAS', itens: [
                        '*!traduzir [idioma] [texto]* — traduz um texto',
                        '*!ocr* — extrai o texto de uma imagem respondida'
                    ]}
                ],
                rodapeTexto: '*!ajuda [comando]* para o guia completo de cada um'
            });            await sock.sendMessage(from, { text: menuMidiaTxt }, { quoted: msg });
            break;

        case 'sticker':
        case 's':
            await criarFigurinha(sock, msg, from, null);
            break;

        case 'sticker-':
        case 's-':
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite a legenda depois do traço. Ex: `!s- sharingam`" }, { quoted: msg });
            await criarFigurinha(sock, msg, from, busca);
            break;

        case 'sticker/':
        case 's/':
            await criarFigurinhaComSomProprio(sock, msg, from);
            break;

        case 'sticker+':
        case 's+':
            await iniciarFigurinhaComSomSeparado(sock, msg, from, busca);
            break;

        case 'attp':
            if (!Sticker) {
                return sock.sendMessage(from, { text: "❌ O recurso de figurinhas está temporariamente indisponível (biblioteca não carregou no servidor)." }, { quoted: msg });
            }
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite o texto. Ex: `!attp sharingam`" }, { quoted: msg });

            await sock.sendMessage(from, { text: "⏳ Gerando escrita animada..." }, { quoted: msg });

            // .webm (não .mp4): o container/codec do mp4 (libx264) NÃO suporta
            // canal de transparência (pixel format yuva420p) — é por isso que o
            // !attp falhava ou travava. webm com o encoder libvpx suporta
            // transparência de verdade; "-auto-alt-ref 0" é obrigatório pro
            // libvpx conseguir codificar alpha corretamente.
            const attpTmp = path.join(__dirname, `attp_${Date.now()}_${Math.random().toString(36).slice(2)}.webm`);
            try {
                const textoSeguroAttp = escaparParaDrawtext(busca);
                const filtroAttp = `drawtext=fontfile='${FONT_PATH}':text='${textoSeguroAttp}':fontsize=${calcularFontSizeQuadrado(textoSeguroAttp)}:fontcolor=white:borderw=5:bordercolor=black:x=(w-text_w)/2:y=(h-text_h)/2,hue=h=360*t/2.5:s=2`;

                await rodarFfmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=black@0.0:s=512x512:d=2.5:r=20', '-vf', filtroAttp, '-c:v', 'libvpx', '-pix_fmt', 'yuva420p', '-auto-alt-ref', '0', attpTmp]);

                const stickerAttp = new Sticker(attpTmp, {
                    pack: STICKER_PACK,
                    author: STICKER_AUTOR,
                    type: StickerTypes.FULL
                });
                const bufferAttp = await stickerAttp.toBuffer();
                await sock.sendMessage(from, { sticker: bufferAttp }, { quoted: msg });
            } catch (erro) {
                console.error('[ATTP] Erro:', erro.message || erro);
                await sock.sendMessage(from, { text: `❌ Falha ao gerar a figurinha animada.${mensagemErroFfmpeg(erro)}` }, { quoted: msg });
            } finally {
                if (fs.existsSync(attpTmp)) fs.unlinkSync(attpTmp);
            }
            break;

        case 'copiarsticker': {
            const bufferWebp = await baixarFigurinhaRespondida(msg);
            if (!bufferWebp) {
                return sock.sendMessage(from, { text: "❌ Responda a uma figurinha estática com *!copiarsticker* para convertê-la em imagem." }, { quoted: msg });
            }

            const sufixoCopia = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const entradaWebp = path.join(__dirname, `copiarsticker_in_${sufixoCopia}.webp`);
            const saidaPng = path.join(__dirname, `copiarsticker_out_${sufixoCopia}.png`);

            try {
                fs.writeFileSync(entradaWebp, bufferWebp);
                await rodarFfmpeg(['-y', '-i', entradaWebp, saidaPng]);
                const bufferPng = fs.readFileSync(saidaPng);
                await sock.sendMessage(from, { image: bufferPng, caption: "✅ Figurinha convertida em imagem!" }, { quoted: msg });
            } catch (erro) {
                console.error('[COPIARSTICKER] Erro:', erro.message || erro);
                await sock.sendMessage(from, { text: "❌ Falha ao converter a figurinha em imagem." }, { quoted: msg });
            } finally {
                if (fs.existsSync(entradaWebp)) fs.unlinkSync(entradaWebp);
                if (fs.existsSync(saidaPng)) fs.unlinkSync(saidaPng);
            }
            break;
        }

        case 'anime':
            if (!busca) return sock.sendMessage(from, { text: "❌ Insira o nome de um anime. Ex: `!anime Naruto`" }, { quoted: msg });
            try {
                // Retry automático (2.2): a Jikan cai/expira com frequência, então
                // tenta mais uma vez antes de desistir.
                const resposta = await fetchComRetry(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(busca)}&limit=1`);

                if (resposta.status === 429) {
                    return sock.sendMessage(from, { text: "⏳ Muitas buscas seguidas! O serviço de animes está me limitando por instantes. Tente de novo daqui a pouco." }, { quoted: msg });
                }
                if (!resposta.ok) {
                    console.error(`[ANIME] API retornou status ${resposta.status} para a busca "${busca}"`);
                    return sock.sendMessage(from, { text: "❌ O serviço de animes está instável no momento. Tente novamente daqui a pouco." }, { quoted: msg });
                }

                const dados = await resposta.json();
                if (!dados.data || dados.data.length === 0) {
                    return sock.sendMessage(from, { text: "❌ Nenhum anime encontrado com esse nome." }, { quoted: msg });
                }
                const info = dados.data[0];

                // Busca tolerante (3): avisa quando o 1º resultado da Jikan diverge
                // bastante do termo digitado (título alternativo, romanização
                // diferente, etc.), em vez de devolver sem contexto.
                const avisoAnime = resultadoDivergeDoTermo(busca, info.title) ? AVISO_RESULTADO_APROXIMADO : '';
                const fichaAnime = `${avisoAnime}🌸 *INFORMAÇÕES DE ANIME* 🌸\n\n🎬 *Título:* ${info.title}\n📺 *Tipo:* ${info.type || 'N/A'}\n🔄 *Episódios:* ${info.episodes || 'Em exibição'}\n⭐ *Nota:* ${info.score || 'Sem nota'}/10\n🏢 *Estúdio:* ${info.studios?.map(s => s.name).join(', ') || 'Desconhecido'}\n\n💬 *Sinopse (EN):* ${info.synopsis ? info.synopsis.slice(0, 400) + '...' : 'Sem sinopse disponível.'}`;

                if (info.images?.jpg?.image_url) {
                    await sock.sendMessage(from, { image: { url: info.images.jpg.image_url }, caption: fichaAnime }, { quoted: msg });
                } else {
                    await sock.sendMessage(from, { text: fichaAnime }, { quoted: msg });
                }
            } catch (e) {
                console.error('[ANIME] Erro de conexão:', e.message);
                await sock.sendMessage(from, { text: "❌ Erro ao conectar com o banco de dados de animes." }, { quoted: msg });
            }
            break;

        case 'clima':
            if (!busca) return sock.sendMessage(from, { text: "❌ Insira a cidade. Ex: `!clima Maputo`" }, { quoted: msg });
            try {
                const resGeo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(busca)}&count=1&language=pt`);
                const dadosGeo = await resGeo.json();
                if (!dadosGeo.results || dadosGeo.results.length === 0) {
                    return sock.sendMessage(from, { text: "❌ Cidade não localizada geograficamente." }, { quoted: msg });
                }
                const loc = dadosGeo.results[0];
                const resClima = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current_weather=true`);
                const dadosClima = await resClima.json();
                const cw = dadosClima.current_weather;

                const climaTxt = `☀️ *MÉTEO REAL-TIME* ☀️\n\n📍 *Local:* ${loc.name}, ${loc.country}\n🌡️ *Temperatura:* ${cw.temperature}°C\n💨 *Velocidade do Vento:* ${cw.windspeed} km/h`;
                await sock.sendMessage(from, { text: climaTxt }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(from, { text: "❌ Falha ao obter dados meteorológicos atuais." }, { quoted: msg });
            }
            break;

        case 'wikipedia':
            if (!busca) return sock.sendMessage(from, { text: "❌ O que deseja buscar na Wikipedia?" }, { quoted: msg });
            try {
                const resWiki = await fetch(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(busca.replace(/ /g, '_'))}`);
                if (!resWiki.ok) throw new Error();
                const dadosWiki = await resWiki.json();
                const wikiTxt = `📚 *WIKIPEDIA SUMMARY* 📚\n\n🔍 *Item:* ${dadosWiki.title}\n\n📝 ${dadosWiki.extract}`;
                await sock.sendMessage(from, { text: wikiTxt }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(from, { text: "❌ Não encontrei nenhum resumo sobre esse tema na Wikipedia." }, { quoted: msg });
            }
            break;

        case 'letra':
            if (!busca) return sock.sendMessage(from, { text: "❌ Use: `!letra Artista - Nome da Musica`" }, { quoted: msg });
            try {
                let partes = busca.split('-');
                let artista = partes[0].trim();
                let musica = partes[1] ? partes[1].trim() : busca;

                // Busca tolerante (3): consulta a iTunes Search API pra achar o
                // título/artista canônico antes de perguntar pro lyrics.ovh — que é
                // bem sensível a nome exato, então isso aumenta a taxa de acerto
                // quando o usuário digita errado, incompleto ou fora de ordem.
                let avisoLetra = '';
                try {
                    const resItunes = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(busca)}&entity=song&limit=1`);
                    const dadosItunes = await resItunes.json();
                    const achado = dadosItunes.results?.[0];
                    if (achado?.artistName && achado?.trackName) {
                        if (resultadoDivergeDoTermo(busca, `${achado.artistName} ${achado.trackName}`)) {
                            avisoLetra = AVISO_RESULTADO_APROXIMADO;
                        }
                        artista = achado.artistName;
                        musica = achado.trackName;
                    }
                } catch (eItunes) {
                    // iTunes fora do ar não deve travar o comando — segue com o que
                    // o próprio usuário digitou.
                }

                const resLetra = await fetch(`https://api.lyrics.ovh/v1/${encodeURIComponent(artista)}/${encodeURIComponent(musica)}`);
                const dadosLetra = await resLetra.json();
                if (!dadosLetra.lyrics) {
                    return sock.sendMessage(from, { text: "❌ Letra não encontrada. Certifique-se de separar por hífen (ex: `!letra Linkin Park - In the End`)." }, { quoted: msg });
                }
                await sock.sendMessage(from, { text: `${avisoLetra}🎵 *LETRA DA MÚSICA* 🎵\n\n${dadosLetra.lyrics}` }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(from, { text: "❌ Erro ao procurar a letra da música." }, { quoted: msg });
            }
            break;

        case 'qrcode':
            if (!busca) return sock.sendMessage(from, { text: "❌ Forneça o texto ou link para o QR Code." }, { quoted: msg });
            const urlQr = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(busca)}`;
            await sock.sendMessage(from, { image: { url: urlQr }, caption: "✅ Seu QR Code foi gerado com sucesso!" }, { quoted: msg });
            break;

        case 'encurtar':
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite o link completo que deseja encurtar." }, { quoted: msg });
            try {
                const resLink = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(busca)}`);
                const linkCurto = await resLink.text();
                await sock.sendMessage(from, { text: `🔗 *LINK ENCURTADO:*\n\n👉 ${linkCurto}` }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(from, { text: "❌ Falha ao tentar encurtar a URL fornecida." }, { quoted: msg });
            }
            break;

        case 'definicao':
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite uma palavra para procurar no dicionário." }, { quoted: msg });
            try {
                const resDic = await fetch(`https://api.dicionario-aberto.net/word/${encodeURIComponent(busca.toLowerCase())}`);
                const dadosDic = await resDic.json();
                let def = Array.isArray(dadosDic) ? (dadosDic[0]?.meanings?.join("\n") || dadosDic[0]?.xml) : (dadosDic.xml || "Significado indisponível.");
                def = (def || "Significado indisponível.").replace(/<[^>]*>/g, ''); // Limpa tags XML/HTML se houver
                await sock.sendMessage(from, { text: `📖 *DICIONÁRIO:* *${busca}*\n\n${def.slice(0, 800)}` }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(from, { text: `❌ Não consegui achar a definição para "${busca}".` }, { quoted: msg });
            }
            break;

        case 'frase':
            try {
                const frases = [
                    "A água inteira do oceano não pode afundar um navio, a menos que entre nele.",
                    "Não espere por circunstâncias ideais, crie-as.",
                    "O sucesso é a soma de pequenos esforços repetidos dia após dia.",
                    "Que a nossa coragem seja maior do que o nosso medo e que a nossa força seja tão grande quanto a nossa fé."
                ];
                const fraseAleatoria = frases[Math.floor(Math.random() * frases.length)];
                await sock.sendMessage(from, { text: `🌊 *MENSAGEM DO DIA:* \n\n_"${fraseAleatoria}"_` }, { quoted: msg });
            } catch (e) {}
            break;

        case 'google':
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite o que pesquisar." }, { quoted: msg });
            await sock.sendMessage(from, { text: `🔍 *LINK DE PESQUISA GOOGLE:*\n👉 https://www.google.com/search?q=${encodeURIComponent(busca)}` }, { quoted: msg });
            break;

        case 'pinterest': {
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite o termo de busca. Ex: `!pinterest gato fofo`" }, { quoted: msg });
            await sock.sendMessage(from, { text: `📌 Buscando imagem no Pinterest para: *${busca}*...` }, { quoted: msg });
            try {
                const resp = await fetch(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(busca)}&rs=typed`, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
                        'Accept': 'text/html,application/xhtml+xml'
                    }
                });
                const html = await resp.text();
                const imgs = [...html.matchAll(/https:\/\/i\.pinimg\.com\/(?:736x|474x|564x|236x)\/[a-zA-Z0-9\/_\-]+\.(?:jpg|png|webp)/g)].map(m => m[0]);
                const unicas = [...new Set(imgs)].filter(u => !/60x60|75x75/.test(u));
                if (!unicas.length) {
                    return sock.sendMessage(from, { text: `❌ Não encontrei imagens para "${busca}". Tente outro termo.` }, { quoted: msg });
                }
                // prefere 736x
                const preferidas = unicas.filter(u => u.includes('/736x/'));
                const pool = preferidas.length ? preferidas : unicas;
                const escolhida = pool[Math.floor(Math.random() * Math.min(pool.length, 25))];
                const imgResp = await fetch(escolhida, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'image/*' } });
                if (!imgResp.ok) throw new Error(`HTTP ${imgResp.status}`);
                const buf = Buffer.from(await imgResp.arrayBuffer());
                await sock.sendMessage(from, { image: buf, caption: `📌 *Pinterest:* ${busca}` }, { quoted: msg });
            } catch (e) {
                console.error('[PINTEREST] Erro:', e.message || e);
                await sock.sendMessage(from, { text: `❌ Não consegui baixar a imagem do Pinterest agora. Tente de novo ou use outro termo.` }, { quoted: msg });
            }
            break;
        }

        case 'wallpaper':
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite o tema do papel de parede." }, { quoted: msg });
            await sock.sendMessage(from, { text: `🖼️ *WALLPAPERS ENCONTRADOS (PEXELS):*\n👉 https://www.pexels.com/pt-br/procurar/${encodeURIComponent(busca)}` }, { quoted: msg });
            break;

        case 'play':
        case 'video': {
            if (!youtubedl) {
                return sock.sendMessage(from, { text: "❌ O recurso de download está temporariamente indisponível (biblioteca não carregou no servidor)." }, { quoted: msg });
            }
            if (!busca) return sock.sendMessage(from, { text: `❌ Diga o nome ou cole o link. Ex: \`!${comando} Imagine Dragons Believer\`` }, { quoted: msg });

            await sock.sendMessage(from, { text: "⏳ Buscando e baixando, isso pode levar um tempinho..." }, { quoted: msg });

            const ehLink = /^https?:\/\//i.test(busca);
            const ehLinkYoutube = /^https?:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be)\//i.test(busca);
            const sufixo = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const prefixo = `yt_${sufixo}`;
            // %(title)s no template de saída (além de nomear o arquivo direito)
            // também é o que permite comparar o título real baixado com o termo
            // pedido mais abaixo (busca tolerante, item 3).
            const modeloSaida = path.join(__dirname, `${prefixo}_%(title)s.%(ext)s`);

            // Cookies opcionais: se existir um cookies.txt exportado de uma conta
            // real na raiz do projeto, usa ele — mas só nas tentativas do
            // YouTube (não faz sentido mandar isso pro SoundCloud).
            const caminhoCookies = path.join(__dirname, '..', 'cookies.txt');
            const cookiesYoutube = fs.existsSync(caminhoCookies) ? { cookies: caminhoCookies } : {};

            // Clientes do YouTube que NÃO exigem PO Token (guia oficial do yt-dlp).
            // Os antigos "android"/"ios" agora exigem PO Token e não aceitam
            // cookies, e "tv_embedded" nem consta mais no guia — por isso saíram.
            const CLIENTES_SEM_PO_TOKEN = 'youtube:player_client=android_vr,web_embedded,tv';

            // Opções comuns a todas as tentativas. Sem "noWarnings" de propósito:
            // os avisos do yt-dlp (ex: runtime de JavaScript não encontrado) são
            // justamente o que ajuda a entender uma falha no log.
            // jsRuntimes: o yt-dlp atual precisa de um runtime externo de
            // JavaScript pro YouTube; o Node só vale se for versão 22 ou maior.
            const opcoesBase = {
                output: modeloSaida,
                noCheckCertificates: true,
                preferFreeFormats: true,
                noPlaylist: true,
                matchFilter: 'duration < 600', // protege o servidor grátis: bloqueia vídeos > 10min
                jsRuntimes: 'node'
            };
            // Só aponta --ffmpeg-location quando temos um caminho REAL. Passar
            // a string "ffmpeg" quando ela não existe faz o yt-dlp abortar com
            // "ffmpeg-location ffmpeg does not exist" — mesmo que o áudio já
            // tivesse sido baixado. Sem ffmpeg, o !play baixa o áudio original
            // e envia sem converter (ver abaixo).
            if (temFfmpeg && ffmpegPath !== 'ffmpeg') {
                opcoesBase.ffmpegLocation = ffmpegPath;
            }

            // Ordem das tentativas: YouTube normal → YouTube com clientes
            // alternativos → SoundCloud (só pro !play por nome; link colado
            // não tem equivalente em outra plataforma).
            const tentativas = [];
            if (ehLink) {
                tentativas.push({ fonte: ehLinkYoutube ? 'YouTube' : 'link', rotulo: 'link', alvo: busca, extra: ehLinkYoutube ? cookiesYoutube : {} });
                if (ehLinkYoutube) {
                    tentativas.push({ fonte: 'YouTube', rotulo: 'link (clientes alternativos)', alvo: busca, extra: { extractorArgs: CLIENTES_SEM_PO_TOKEN, ...cookiesYoutube } });
                }
            } else {
                tentativas.push({ fonte: 'YouTube', rotulo: 'YouTube', alvo: `ytsearch1:${busca}`, extra: cookiesYoutube });
                tentativas.push({ fonte: 'YouTube', rotulo: 'YouTube (clientes alternativos)', alvo: `ytsearch1:${busca}`, extra: { extractorArgs: CLIENTES_SEM_PO_TOKEN, ...cookiesYoutube } });
                if (comando === 'play') {
                    tentativas.push({ fonte: 'SoundCloud', rotulo: 'SoundCloud', alvo: `scsearch1:${busca}`, extra: {} });
                }
            }

            // Apaga qualquer arquivo temporário desta requisição (inclusive
            // restos de uma tentativa que falhou no meio).
            const limparTemporarios = () => {
                try {
                    for (const f of fs.readdirSync(__dirname)) {
                        if (f.startsWith(prefixo)) {
                            try { fs.unlinkSync(path.join(__dirname, f)); } catch (_) { /* segue */ }
                        }
                    }
                } catch (_) { /* segue */ }
            };
            const encontrarArquivo = () => fs.readdirSync(__dirname).find(f => f.startsWith(prefixo) && !/\.(part|ytdl|temp)$/i.test(f));
            // Pega o fim da mensagem de erro (onde o yt-dlp costuma pôr a linha ERROR).
            const resumirErro = (erro) => String(erro?.stderr || erro?.message || erro || '').trim().slice(-800);

            try {
                let arquivoGerado = null;
                let fonteUsada = null;
                const errosTentativas = [];

                for (const tentativa of tentativas) {
                    limparTemporarios();
                    try {
                        const opcoes = { ...opcoesBase, ...tentativa.extra };
                        if (comando === 'play') {
                            if (temFfmpeg) {
                                // Com ffmpeg: converte pra mp3 (formato que toca
                                // em qualquer aparelho).
                                await youtubedl(tentativa.alvo, { ...opcoes, format: 'bestaudio/best', extractAudio: true, audioFormat: 'mp3', audioQuality: 5 });
                            } else {
                                // Sem ffmpeg: baixa o stream de áudio ORIGINAL
                                // (m4a/ogg/opus/webm) e envia como veio. Não dá
                                // pra converter, mas o WhatsApp toca m4a/ogg.
                                await youtubedl(tentativa.alvo, { ...opcoes, format: 'bestaudio[ext=m4a]/bestaudio[ext=ogg]/bestaudio[ext=opus]/bestaudio[ext=webm]/bestaudio/best' });
                            }
                        } else {
                            // Pro vídeo: prefere um MP4 que já vem com áudio e
                            // vídeo juntos (não precisa de ffmpeg pra juntar).
                            await youtubedl(tentativa.alvo, { ...opcoes, format: 'best[ext=mp4][filesize<50M]/best[ext=mp4]/best[filesize<50M]/best' });
                        }
                        const achado = encontrarArquivo();
                        if (achado) {
                            arquivoGerado = achado;
                            fonteUsada = tentativa.fonte;
                            break;
                        }
                        // O yt-dlp pode terminar "com sucesso" sem baixar nada
                        // (ex: vídeo barrado pelo filtro de duração). Conta como
                        // falha pra seguir pra próxima tentativa.
                        const semArquivo = 'terminou sem gerar arquivo (vídeo longo demais ou barrado pelo filtro)';
                        errosTentativas.push(semArquivo);
                        console.error(`[PLAY/VIDEO] Tentativa "${tentativa.rotulo}": ${semArquivo}`);
                    } catch (erroTentativa) {
                        const resumo = resumirErro(erroTentativa);
                        errosTentativas.push(resumo);
                        console.error(`[PLAY/VIDEO] Tentativa "${tentativa.rotulo}" falhou: ${resumo}`);
                    }
                }

                if (!arquivoGerado) {
                    const todosErros = errosTentativas.join(' | ');
                    const bloqueioYoutube = /sign in|not a bot/i.test(todosErros);
                    const semBinario = /ENOENT|python3.*not found|No such file or directory|spawn .*yt-dlp/i.test(todosErros);
                    const faltaFfmpeg = /ffmpeg not found|ffmpeg-location .* does not exist|Postprocessing: ffmpeg/i.test(todosErros);
                    let textoFalha;
                    if (bloqueioYoutube && comando === 'play' && !ehLink) {
                        textoFalha = "❌ O YouTube bloqueou o download neste servidor e o SoundCloud não achou essa música. Tenta outro nome ou cola o link de uma faixa do SoundCloud.";
                    } else if (bloqueioYoutube) {
                        textoFalha = "❌ O YouTube bloqueou esse download por suspeitar de automação. Tenta de novo daqui a pouco — se continuar acontecendo sempre, me avisa.";
                    } else if (faltaFfmpeg) {
                        textoFalha = "❌ O servidor não tem ffmpeg instalado e por isso não consegui converter o áudio. Avise o dono para instalar o ffmpeg no deploy.";
                    } else if (semBinario) {
                        textoFalha = "❌ O downloader (yt-dlp/python) não está disponível no servidor. Avise o dono para reinstalar as dependências (npm install) e confirmar python3/yt-dlp no deploy.";
                    } else {
                        textoFalha = "❌ Falha ao baixar. Pode ser vídeo muito longo, restrito, ou o serviço está indisponível. Tenta outro nome/link.";
                    }
                    console.error('[PLAY/VIDEO] Falha final. Erros:', todosErros.slice(-1200));
                    return sock.sendMessage(from, { text: textoFalha }, { quoted: msg });
                }

                const bufferMidia = fs.readFileSync(path.join(__dirname, arquivoGerado));

                // Busca tolerante (3): compara o título real gravado no nome do
                // arquivo (via %(title)s) com o termo pedido — só faz sentido em
                // busca por nome, não quando o usuário já colou um link direto.
                let avisoPlay = '';
                const tituloReal = path.basename(arquivoGerado, path.extname(arquivoGerado)).replace(`${prefixo}_`, '');
                if (!ehLink) {
                    if (fonteUsada === 'SoundCloud') {
                        avisoPlay = `ℹ️ O YouTube não deixou baixar agora, então usei o SoundCloud.\nEncontrei: *${tituloReal}*`;
                    } else if (tituloReal && resultadoDivergeDoTermo(busca, tituloReal)) {
                        avisoPlay = `${AVISO_RESULTADO_APROXIMADO}Encontrei: *${tituloReal}*`;
                    }
                }
                if (avisoPlay) {
                    await sock.sendMessage(from, { text: avisoPlay }, { quoted: msg });
                }

                if (comando === 'play') {
                    // O mimetype tem que combinar com o arquivo real: com ffmpeg
                    // é .mp3; sem ffmpeg pode ser m4a/ogg/opus/webm.
                    const extAudio = path.extname(arquivoGerado).toLowerCase();
                    const mimetypeAudio = ({
                        '.mp3': 'audio/mpeg',
                        '.m4a': 'audio/mp4',
                        '.mp4': 'audio/mp4',
                        '.aac': 'audio/aac',
                        '.ogg': 'audio/ogg; codecs=opus',
                        '.opus': 'audio/ogg; codecs=opus',
                        '.webm': 'audio/webm',
                        '.wav': 'audio/wav'
                    })[extAudio] || 'audio/mp4';
                    await sock.sendMessage(from, {
                        audio: bufferMidia,
                        mimetype: mimetypeAudio,
                        fileName: `${busca}${extAudio || '.mp3'}`
                    }, { quoted: msg });

                    // Depois do áudio, manda o "card" com as informações da
                    // música. Roda separado e protegido: se alguma API falhar,
                    // o usuário continua com a música que já recebeu.
                    try {
                        const textoInfo = await montarInfoMusica(tituloReal || busca, fonteUsada);
                        if (textoInfo) {
                            await sock.sendMessage(from, { text: textoInfo }, { quoted: msg });
                        }
                    } catch (eInfo) {
                        console.error('[PLAY/INFO] Não consegui montar as informações da música:', eInfo && eInfo.message ? eInfo.message : eInfo);
                    }
                } else {
                    await sock.sendMessage(from, { video: bufferMidia, caption: `🎬 ${busca}` }, { quoted: msg });
                }
            } catch (e) {
                console.error('[PLAY/VIDEO] Erro ao processar/enviar o arquivo:', e.message || e);
                await sock.sendMessage(from, { text: "❌ Falha ao processar o arquivo. Tenta de novo ou escolhe outra música/vídeo." }, { quoted: msg });
            } finally {
                // Roda mesmo se o sock.sendMessage falhar (ex: arquivo grande demais,
                // conexão caiu no meio do envio) — limpa tudo desta requisição.
                limparTemporarios();
            }
            break;
        }

        // ─── ENTREGA 7 — NOVOS COMANDOS DE MÍDIA ───

        case 'tomp3':
        case 'toaudio': {
            const { tipo, buffer: bufferOrigemAudio } = await baixarMidiaParaAudio(msg);
            if (!tipo) {
                return sock.sendMessage(from, { text: "❌ Responda a um vídeo, áudio/nota de voz ou figurinha com *!tomp3* para extrair o áudio." }, { quoted: msg });
            }

            await sock.sendMessage(from, { text: "⏳ Extraindo o áudio..." }, { quoted: msg });

            const extEntradaAudio = tipo === 'video' ? 'mp4' : tipo === 'audio' ? 'ogg' : 'webp';
            const sufixoAudio = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const entradaAudio = path.join(__dirname, `tomp3_in_${sufixoAudio}.${extEntradaAudio}`);
            const saidaAudio = path.join(__dirname, `tomp3_out_${sufixoAudio}.mp3`);

            try {
                fs.writeFileSync(entradaAudio, bufferOrigemAudio);
                await rodarFfmpeg(['-y', '-i', entradaAudio, '-vn', '-acodec', 'libmp3lame', '-q:a', '2', saidaAudio]);
                const bufferAudioFinal = fs.readFileSync(saidaAudio);
                await sock.sendMessage(from, { audio: bufferAudioFinal, mimetype: 'audio/mpeg', fileName: 'audio.mp3' }, { quoted: msg });
            } catch (erro) {
                console.error('[TOMP3] Erro:', erro.message || erro);
                await sock.sendMessage(from, { text: `❌ Não consegui extrair áudio dessa mídia.${mensagemErroFfmpeg(erro)}` }, { quoted: msg });
            } finally {
                if (fs.existsSync(entradaAudio)) fs.unlinkSync(entradaAudio);
                if (fs.existsSync(saidaAudio)) fs.unlinkSync(saidaAudio);
            }
            break;
        }

        case 'brat': {
            if (!Sticker) {
                return sock.sendMessage(from, { text: "❌ O recurso de figurinhas está temporariamente indisponível (biblioteca não carregou no servidor)." }, { quoted: msg });
            }
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite o texto. Ex: `!brat sharingam`" }, { quoted: msg });

            const bratTmp = path.join(__dirname, `brat_${Date.now()}_${Math.random().toString(36).slice(2)}.png`);
            try {
                const textoSeguroBrat = escaparParaDrawtext(busca);
                // Verde-limão aproximado da capa do álbum Brat — sem animação de
                // cor (diferente do !attp), é só o fundo sólido + texto preto.
                const filtroBrat = `drawtext=fontfile='${FONT_PATH}':text='${textoSeguroBrat}':fontsize=${calcularFontSizeQuadrado(textoSeguroBrat)}:fontcolor=black:x=(w-text_w)/2:y=(h-text_h)/2`;

                await rodarFfmpeg(['-y', '-f', 'lavfi', '-i', 'color=c=0x8ace00:s=512x512:d=1', '-vf', filtroBrat, '-frames:v', '1', bratTmp]);

                const stickerBrat = new Sticker(bratTmp, {
                    pack: STICKER_PACK,
                    author: STICKER_AUTOR,
                    type: StickerTypes.FULL,
                    quality: 70
                });
                const bufferBrat = await stickerBrat.toBuffer();
                await sock.sendMessage(from, { sticker: bufferBrat }, { quoted: msg });
            } catch (erro) {
                console.error('[BRAT] Erro:', erro.message || erro);
                await sock.sendMessage(from, { text: `❌ Falha ao gerar a figurinha.${mensagemErroFfmpeg(erro)}` }, { quoted: msg });
            } finally {
                if (fs.existsSync(bratTmp)) fs.unlinkSync(bratTmp);
            }
            break;
        }

        case 'meme': {
            const { tipoMsg: tipoMsgMeme, buffer: bufferMemeOrigem } = await baixarMidiaDaMensagem(msg);
            if (tipoMsgMeme !== 'imagem') {
                return sock.sendMessage(from, { text: "❌ Responda a uma imagem com *!meme [texto de cima] | [texto de baixo]*." }, { quoted: msg });
            }
            if (!busca) return sock.sendMessage(from, { text: "❌ Digite o texto. Ex: `!meme quando o chefe manda | trabalhar no fim de semana`" }, { quoted: msg });

            const [textoCimaBruto, textoBaixoBruto] = busca.includes('|') ? busca.split('|') : [null, busca];
            const textoCimaMeme = textoCimaBruto ? escaparParaDrawtext(textoCimaBruto.trim()) : '';
            const textoBaixoMeme = textoBaixoBruto ? escaparParaDrawtext(textoBaixoBruto.trim()) : '';

            const sufixoMeme = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const entradaMeme = path.join(__dirname, `meme_in_${sufixoMeme}.jpg`);
            const saidaMeme = path.join(__dirname, `meme_out_${sufixoMeme}.jpg`);

            try {
                fs.writeFileSync(entradaMeme, bufferMemeOrigem);
                const filtrosMeme = [];
                if (textoCimaMeme) filtrosMeme.push(`drawtext=fontfile='${FONT_PATH}':text='${textoCimaMeme}':fontsize=${fontsizeProporcional(textoCimaMeme)}:fontcolor=white:borderw=4:bordercolor=black:x=(w-text_w)/2:y=20`);
                if (textoBaixoMeme) filtrosMeme.push(`drawtext=fontfile='${FONT_PATH}':text='${textoBaixoMeme}':fontsize=${fontsizeProporcional(textoBaixoMeme)}:fontcolor=white:borderw=4:bordercolor=black:x=(w-text_w)/2:y=h-text_h-20`);

                await rodarFfmpeg(['-y', '-i', entradaMeme, '-vf', filtrosMeme.join(','), saidaMeme]);
                const bufferMemeFinal = fs.readFileSync(saidaMeme);
                await sock.sendMessage(from, { image: bufferMemeFinal, caption: "✅ Meme gerado!" }, { quoted: msg });
            } catch (erro) {
                console.error('[MEME] Erro:', erro.message || erro);
                await sock.sendMessage(from, { text: `❌ Falha ao gerar o meme.${mensagemErroFfmpeg(erro)}` }, { quoted: msg });
            } finally {
                if (fs.existsSync(entradaMeme)) fs.unlinkSync(entradaMeme);
                if (fs.existsSync(saidaMeme)) fs.unlinkSync(saidaMeme);
            }
            break;
        }

        case 'emojimix': {
            if (!busca) return sock.sendMessage(from, { text: "❌ Use: `!emojimix 😂+😭` (dois emojis separados por +)." }, { quoted: msg });

            const partesEmojiMix = busca.split('+').map(p => p.trim()).filter(Boolean);
            if (partesEmojiMix.length !== 2) {
                return sock.sendMessage(from, { text: "❌ Preciso de exatamente 2 emojis separados por +. Ex: `!emojimix 😂+😭`" }, { quoted: msg });
            }

            const [emojiUm, emojiDois] = partesEmojiMix;
            const codepointUm = Array.from(emojiUm)[0]?.codePointAt(0)?.toString(16);
            const codepointDois = Array.from(emojiDois)[0]?.codePointAt(0)?.toString(16);

            if (!codepointUm || !codepointDois) {
                return sock.sendMessage(from, { text: "❌ Não consegui reconhecer os emojis enviados." }, { quoted: msg });
            }

            try {
                // Endpoint público não-oficial que serve os mashups do Google
                // Emoji Kitchen a partir dos codepoints dos dois emojis.
                const urlMix = `https://emojik.vercel.app/s/${codepointUm}_${codepointDois}?size=256`;
                const resMix = await fetch(urlMix);
                if (!resMix.ok) {
                    return sock.sendMessage(from, { text: "❌ Essa combinação de emojis ainda não existe no Emoji Kitchen. Tente outra dupla." }, { quoted: msg });
                }
                const bufferMix = Buffer.from(await resMix.arrayBuffer());
                await sock.sendMessage(from, { image: bufferMix, caption: `${emojiUm} + ${emojiDois}` }, { quoted: msg });
            } catch (e) {
                console.error('[EMOJIMIX] Erro:', e.message || e);
                await sock.sendMessage(from, { text: "❌ Falha ao gerar a mistura de emojis." }, { quoted: msg });
            }
            break;
        }

        case 'traduzir': {
            if (!busca) return sock.sendMessage(from, { text: "❌ Use: `!traduzir [idioma] [texto]`. Ex: `!traduzir en Bom dia, tudo bem?`" }, { quoted: msg });

            const partesTraducao = busca.split(' ');
            const idiomaDestino = partesTraducao[0].toLowerCase();
            const textoTraduzir = partesTraducao.slice(1).join(' ');

            if (!textoTraduzir) {
                return sock.sendMessage(from, { text: "❌ Faltou o texto. Ex: `!traduzir en Bom dia, tudo bem?`" }, { quoted: msg });
            }

            // Sem idioma de origem explícito no comando: assume português como
            // padrão, a menos que o próprio destino seja português — nesse
            // caso assume inglês como origem (o par inverso mais comum).
            const idiomaOrigem = idiomaDestino === 'pt' ? 'en' : 'pt';

            try {
                const resTraducao = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(textoTraduzir)}&langpair=${idiomaOrigem}|${idiomaDestino}`);
                const dadosTraducao = await resTraducao.json();
                const textoFinalTraduzido = dadosTraducao.responseData?.translatedText;

                if (!textoFinalTraduzido || dadosTraducao.responseStatus !== 200) {
                    return sock.sendMessage(from, { text: "❌ Não consegui traduzir. Confirme o código do idioma (ex: en, es, fr)." }, { quoted: msg });
                }
                await sock.sendMessage(from, { text: `🌐 *TRADUÇÃO (${idiomaOrigem} → ${idiomaDestino})*\n\n${textoFinalTraduzido}` }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(from, { text: "❌ Erro ao conectar com o serviço de tradução." }, { quoted: msg });
            }
            break;
        }

        case 'tiktok':
        case 'instagram': {
            if (!youtubedl) {
                return sock.sendMessage(from, { text: "❌ O recurso de download está temporariamente indisponível (biblioteca não carregou no servidor)." }, { quoted: msg });
            }
            if (!busca || !/^https?:\/\//i.test(busca)) {
                return sock.sendMessage(from, { text: `❌ Cole o link do ${comando === 'tiktok' ? 'TikTok' : 'Instagram'}. Ex: \`!${comando} https://...\`` }, { quoted: msg });
            }

            await sock.sendMessage(from, { text: "⏳ Baixando, aguarde um instante..." }, { quoted: msg });

            const sufixoSocial = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const modeloSaidaSocial = path.join(__dirname, `social_${sufixoSocial}.%(ext)s`);
            let caminhoSocial = null;

            try {
                await youtubedl(busca, {
                    output: modeloSaidaSocial,
                    noCheckCertificates: true,
                    noWarnings: true,
                    preferFreeFormats: true,
                    ...(temFfmpeg && ffmpegPath !== 'ffmpeg' ? { ffmpegLocation: ffmpegPath } : {}),
                    noPlaylist: true,
                    matchFilter: 'duration < 600',
                    format: 'mp4[filesize<50M]/mp4'
                });

                const arquivoSocial = fs.readdirSync(__dirname).find(f => f.startsWith(`social_${sufixoSocial}`));
                if (!arquivoSocial) {
                    return sock.sendMessage(from, { text: "❌ Não consegui baixar esse link. Confirme que é público e válido." }, { quoted: msg });
                }
                caminhoSocial = path.join(__dirname, arquivoSocial);
                const bufferSocial = fs.readFileSync(caminhoSocial);
                await sock.sendMessage(from, { video: bufferSocial, caption: `📲 ${comando === 'tiktok' ? 'TikTok' : 'Instagram'} baixado!` }, { quoted: msg });
            } catch (e) {
                console.error(`[${comando.toUpperCase()}] Erro:`, e.message || e);
                await sock.sendMessage(from, { text: "❌ Falha ao baixar. O conteúdo pode ser privado, ter sido removido, ou o serviço está indisponível." }, { quoted: msg });
            } finally {
                if (caminhoSocial && fs.existsSync(caminhoSocial)) fs.unlinkSync(caminhoSocial);
            }
            break;
        }

        case 'ocr': {
            if (!TesseractJS) {
                return sock.sendMessage(from, { text: "❌ O recurso de OCR está temporariamente indisponível (biblioteca não carregou no servidor)." }, { quoted: msg });
            }
            const { tipoMsg: tipoMsgOcr, buffer: bufferOcr } = await baixarMidiaDaMensagem(msg);
            if (tipoMsgOcr !== 'imagem') {
                return sock.sendMessage(from, { text: "❌ Responda a uma imagem com *!ocr* para extrair o texto dela." }, { quoted: msg });
            }

            await sock.sendMessage(from, { text: "⏳ Lendo o texto da imagem..." }, { quoted: msg });

            let workerOcr = null;
            try {
                workerOcr = await TesseractJS.createWorker('por');
                const { data: dadosOcr } = await workerOcr.recognize(bufferOcr);
                const textoLido = (dadosOcr.text || '').trim();

                if (!textoLido) {
                    return sock.sendMessage(from, { text: "❌ Não encontrei nenhum texto legível nessa imagem." }, { quoted: msg });
                }
                await sock.sendMessage(from, { text: `📄 *TEXTO EXTRAÍDO (OCR):*\n\n${textoLido.slice(0, 1500)}` }, { quoted: msg });
            } catch (erro) {
                console.error('[OCR] Erro:', erro.message || erro);
                await sock.sendMessage(from, { text: "❌ Falha ao processar o OCR dessa imagem." }, { quoted: msg });
            } finally {
                if (workerOcr) await workerOcr.terminate();
            }
            break;
        }

        case 'toimg': {
            // alias de copiarsticker
            const bufferWebp = await baixarFigurinhaRespondida(msg);
            if (!bufferWebp) {
                return sock.sendMessage(from, { text: "❌ Responda a uma figurinha estática com *!toimg* para convertê-la em imagem." }, { quoted: msg });
            }
            const sufixoCopia = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
            const entradaWebp = path.join(__dirname, `toimg_in_${sufixoCopia}.webp`);
            const saidaPng = path.join(__dirname, `toimg_out_${sufixoCopia}.png`);
            try {
                fs.writeFileSync(entradaWebp, bufferWebp);
                await rodarFfmpeg(['-y', '-i', entradaWebp, saidaPng]);
                const bufferPng = fs.readFileSync(saidaPng);
                await sock.sendMessage(from, { image: bufferPng, caption: "✅ Figurinha convertida em imagem!" }, { quoted: msg });
            } catch (erro) {
                console.error('[TOIMG] Erro:', erro.message || erro);
                await sock.sendMessage(from, { text: "❌ Falha ao converter a figurinha em imagem." }, { quoted: msg });
            } finally {
                if (fs.existsSync(entradaWebp)) fs.unlinkSync(entradaWebp);
                if (fs.existsSync(saidaPng)) fs.unlinkSync(saidaPng);
            }
            break;
        }

        case 'cachorro': {
            try {
                const r = await fetch('https://dog.ceo/api/breeds/image/random');
                const d = await r.json();
                if (!d || !d.message) throw new Error('sem imagem');
                await sock.sendMessage(from, { image: { url: d.message }, caption: '🐶 Cachorro aleatório!' }, { quoted: msg });
            } catch (e) { await sock.sendMessage(from, { text: '❌ Não consegui buscar um cachorro agora.' }, { quoted: msg }); }
            break;
        }
        case 'gato': {
            try {
                const r = await fetch('https://api.thecatapi.com/v1/images/search');
                const d = await r.json();
                const url = d && d[0] && d[0].url;
                if (!url) throw new Error('sem imagem');
                await sock.sendMessage(from, { image: { url }, caption: '🐱 Gato aleatório!' }, { quoted: msg });
            } catch (e) { await sock.sendMessage(from, { text: '❌ Não consegui buscar um gato agora.' }, { quoted: msg }); }
            break;
        }
        case 'raposa': {
            try {
                const r = await fetch('https://randomfox.ca/floof/');
                const d = await r.json();
                if (!d || !d.image) throw new Error('sem imagem');
                await sock.sendMessage(from, { image: { url: d.image }, caption: '🦊 Raposa aleatória!' }, { quoted: msg });
            } catch (e) { await sock.sendMessage(from, { text: '❌ Não consegui buscar uma raposa agora.' }, { quoted: msg }); }
            break;
        }
        case 'pato': {
            try {
                const r = await fetch('https://random-d.uk/api/random');
                const d = await r.json();
                if (!d || !d.url) throw new Error('sem imagem');
                await sock.sendMessage(from, { image: { url: d.url }, caption: '🦆 Pato aleatório!' }, { quoted: msg });
            } catch (e) { await sock.sendMessage(from, { text: '❌ Não consegui buscar um pato agora.' }, { quoted: msg }); }
            break;
        }

        default:
            break;
    }
};

// Gancho usado pelo comandos.js: áudio recebido logo depois de um !s+.
module.exports.tratarAudioPendente = tratarAudioPendente;
