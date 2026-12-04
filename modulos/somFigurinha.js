// Figurinha com SOM (WhatsApp "sound stickers").
//
// Como funciona: o WhatsApp manda o áudio DENTRO da própria figurinha, num
// envelope de protobuf que o Baileys (6.x) não conhece:
//
//   Message
//    └─ 134 FutureProofMessage
//         └─ 1 Message
//              └─ 26 StickerMessage (o WebP)
//                   └─ 26 AudioMessage (Ogg/Opus + streamingSidecar)
//
// Como o Baileys não tem esses campos, este módulo troca (em memória, no
// boot) o `proto.Message.encode` por uma versão que monta esses bytes SÓ nas
// mensagens que a gente marcou. Toda as outras mensagens saem idênticas. Não
// mexe em node_modules nem no package.json.
//
// O que este módulo oferece:
//   - enviarFigurinhaComSom(): converte o áudio, sobe áudio e figurinha, e
//     entrega a figurinha com som numa mensagem só (se o patch não estiver ativo, manda a
//     figurinha normal + o áudio separado).
//   - prepararAudio(): qualquer áudio/vídeo -> Ogg/Opus mono, até 10 s.
//   - lerInfoWebp(): duração/animação de um WebP (pra cortar o áudio igual).
//   - registrarPendencia()/consumirPendencia(): espera do áudio no `!s+`.
//
// Variáveis de ambiente (opcionais, pra ajustar sem mexer no código):
//   SOM_FIG_SIDECAR=0     não envia o streamingSidecar do áudio
//   SOM_FIG_MINIATURA=0   não envia a miniatura PNG da figurinha
//   SOM_FIG_AJUSTE=livre  não ajusta o áudio à duração da animação (usa o áudio como veio, até 10 s)

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const LOG = '[SOM-FIG]';

// WhatsApp aceita até ~10 s de áudio numa figurinha.
const LIMITE_AUDIO_SEGUNDOS = 10;
// Quanto tempo o `!s+` espera o áudio chegar.
const PENDENCIA_TTL_MS = 2 * 60 * 1000;
// Máximo de pedidos esperando áudio ao mesmo tempo (protege a RAM).
const MAX_PENDENCIAS = 20;
// Quanto tempo uma figurinha marcada continua "conhecida" (reenvios/retries).
const REGISTRO_TTL_MS = 10 * 60 * 1000;

const MIME_AUDIO = 'audio/ogg; codecs=opus';
const CAMPO_ENVELOPE_SOM = 134;
const USAR_SIDECAR = process.env.SOM_FIG_SIDECAR !== '0';
const USAR_MINIATURA = process.env.SOM_FIG_MINIATURA !== '0';
// Com animação, o áudio é ajustado à duração dela (corta/completa com silêncio) pra
// som e imagem recomeçarem juntos a cada repetição. SOM_FIG_AJUSTE=livre desliga.
const AJUSTAR_AO_WEBP = process.env.SOM_FIG_AJUSTE !== 'livre';
// Fade só pra não estalar no corte e na repetição (curto de propósito: não "come" o som).
const FADE_SEGUNDOS = 0.008;

function criarErro(codigo, mensagem) {
    const erro = new Error(mensagem);
    erro.codigo = codigo;
    return erro;
}

// ───────────────────────── leitores de formato ─────────────────────────

/**
 * Lê o cabeçalho de um WebP e soma a duração dos quadros (se for animado).
 * @returns {{valido:boolean, animado:boolean, duracao:number, quadros:number,
 *            largura:number|null, altura:number|null}}  duracao em segundos
 *            (0 para figurinha estática).
 */
function lerInfoWebp(buffer) {
    const info = { valido: false, animado: false, duracao: 0, quadros: 0, largura: null, altura: null };
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) return info;
    if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') return info;
    info.valido = true;

    let pos = 12;
    let ms = 0;
    while (pos + 8 <= buffer.length) {
        const id = buffer.toString('ascii', pos, pos + 4);
        const tamanho = buffer.readUInt32LE(pos + 4);
        const dados = pos + 8;
        if (id === 'VP8X' && dados + 10 <= buffer.length) {
            info.animado = (buffer[dados] & 0x02) !== 0;
            info.largura = 1 + buffer.readUIntLE(dados + 4, 3);
            info.altura = 1 + buffer.readUIntLE(dados + 7, 3);
        } else if (id === 'ANMF' && dados + 16 <= buffer.length) {
            // X(3) Y(3) largura(3) altura(3) DURAÇÃO(3) flags(1)
            ms += buffer.readUIntLE(dados + 12, 3);
            info.quadros++;
        }
        pos = dados + tamanho + (tamanho % 2); // blocos RIFF são alinhados em 2 bytes
    }
    if (info.quadros > 0) info.animado = true;
    info.duracao = ms / 1000;
    return info;
}

/** Duração (s) de um Ogg/Opus, pelo último "granule position". null se não der. */
function duracaoOgg(buffer) {
    try {
        const idxCabecalho = buffer.indexOf('OpusHead');
        const preSkip = idxCabecalho >= 0 && idxCabecalho + 12 <= buffer.length
            ? buffer.readUInt16LE(idxCabecalho + 10)
            : 312;
        let pos = buffer.length;
        while ((pos = buffer.lastIndexOf('OggS', pos - 1)) >= 0) {
            if (pos + 14 <= buffer.length && buffer[pos + 4] === 0) {
                const granule = buffer.readBigUInt64LE(pos + 6);
                if (granule !== 0xFFFFFFFFFFFFFFFFn) {
                    const amostras = Number(granule) - preSkip;
                    if (amostras > 0) return amostras / 48000;
                }
            }
            if (pos === 0) break;
        }
    } catch (_) { /* cai no null */ }
    return null;
}

// ───────────────────────── preparo do áudio ─────────────────────────

function limparArquivos(lista) {
    for (const arquivo of lista) {
        try { if (fs.existsSync(arquivo)) fs.unlinkSync(arquivo); } catch (_) { /* segue */ }
    }
}

/**
 * Converte QUALQUER áudio/vídeo para Ogg/Opus mono 48 kHz (o formato das
 * mensagens de voz, que toca em todos os aparelhos) já ALINHADO com a imagem:
 *
 *  - COMEÇO: o som entra no mesmo instante em que a imagem começa. Em vídeo de
 *    celular a faixa de áudio costuma começar alguns milissegundos (às vezes
 *    centenas) depois do primeiro quadro; o ffmpeg só respeita esse atraso se
 *    mandarmos (aresample=async=1:first_pts=0). Sem isso o som sai ADIANTADO.
 *  - FIM: com `duracaoAlvo` o áudio sai com EXATAMENTE essa duração: corta se for
 *    maior e completa com silêncio se for menor. Passe a duração da animação
 *    pra o som e a figurinha recomeçarem juntos a cada repetição.
 *  - Fades de 8 ms nas pontas, só pra não estalar no corte e na repetição.
 *
 * @param {object} p
 * @param {Buffer}   p.bufferAudio       áudio, nota de voz ou vídeo (usa a faixa de áudio)
 * @param {number}   [p.duracaoAlvo]     duração EXATA desejada em segundos (até 10). Sem
 *                                       ele, usa o áudio como veio, cortado em `limiteSegundos`.
 * @param {number}   [p.limiteSegundos]  corte quando não há `duracaoAlvo` (padrão 10)
 * @param {Function} p.rodarFfmpeg       (argumentos) => Promise, o mesmo do midia.js
 * @param {string}   [p.pasta]           pasta pros temporários
 * @returns {Promise<{buffer:Buffer, segundos:number, segundosInteiros:number, alvo:number|null}>}
 * @throws erro com `.codigo`: SEM_AUDIO | AUDIO_MUDO | SEM_OPUS | AUDIO_INVALIDO | FFMPEG
 */
async function prepararAudio({ bufferAudio, limiteSegundos = LIMITE_AUDIO_SEGUNDOS, duracaoAlvo = null, rodarFfmpeg, pasta = os.tmpdir() }) {
    if (!Buffer.isBuffer(bufferAudio) || bufferAudio.length === 0) {
        throw criarErro('AUDIO_INVALIDO', 'Áudio vazio.');
    }
    if (typeof rodarFfmpeg !== 'function') {
        throw criarErro('FFMPEG', 'rodarFfmpeg não foi informado.');
    }

    const alvo = Number(duracaoAlvo) > 0
        ? Math.min(LIMITE_AUDIO_SEGUNDOS, Math.max(0.2, Number(duracaoAlvo)))
        : null;
    const limite = alvo || Math.min(LIMITE_AUDIO_SEGUNDOS, Math.max(1, Number(limiteSegundos) || LIMITE_AUDIO_SEGUNDOS));
    const sufixo = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const entrada = path.join(pasta, `somfig_in_${sufixo}.bin`);
    const saida = path.join(pasta, `somfig_out_${sufixo}.ogg`);
    const pcm = path.join(pasta, `somfig_pcm_${sufixo}.raw`);
    const temporarios = [entrada, saida, pcm];

    // Preenche com silêncio (ou apara) a diferença entre o começo do áudio e o
    // começo da imagem — é isto que mantém o som no tempo certo.
    const alinharComeco = 'aresample=async=1:first_pts=0';
    const filtro = alvo
        ? `${alinharComeco},apad=whole_dur=${alvo.toFixed(3)},atrim=end=${alvo.toFixed(3)},`
            + `afade=t=in:d=${FADE_SEGUNDOS},afade=t=out:st=${Math.max(0, alvo - FADE_SEGUNDOS).toFixed(3)}:d=${FADE_SEGUNDOS}`
        // duração desconhecida: areverse só pra aplicar o fade no fim sem saber onde ele cai
        : `${alinharComeco},afade=t=in:d=${FADE_SEGUNDOS},areverse,afade=t=in:d=${FADE_SEGUNDOS},areverse`;

    try {
        fs.writeFileSync(entrada, bufferAudio);

        try {
            await rodarFfmpeg([
                '-y',
                '-t', String(alvo ? alvo + 1 : limite), // ANTES do -i: só lê o começo (alvo + 1 s de folga)
                '-i', entrada,
                '-map', '0:a:0',                        // erro claro se não houver faixa de áudio
                '-af', filtro,
                ...(alvo ? ['-t', alvo.toFixed(3)] : []), // saída com a duração exata
                '-ac', '1', '-ar', '48000',
                '-c:a', 'libopus', '-b:a', '32k',
                '-map_metadata', '-1',
                '-f', 'ogg',
                saida
            ]);
        } catch (e) {
            const texto = String(e && e.message);
            if (/matches no streams|does not contain any stream|no audio/i.test(texto)) {
                throw criarErro('SEM_AUDIO', 'Não há faixa de áudio.');
            }
            if (/Unknown encoder 'libopus'|libopus.*not (found|available)|Encoder .*libopus/i.test(texto)) {
                throw criarErro('SEM_OPUS', 'ffmpeg sem libopus.');
            }
            if (/Error opening input|Invalid data found|Invalid argument|could not find codec parameters|moov atom not found/i.test(texto)) {
                throw criarErro('AUDIO_INVALIDO', 'Arquivo de áudio inválido.');
            }
            throw criarErro('FFMPEG', texto.slice(-300));
        }

        if (!fs.existsSync(saida) || fs.statSync(saida).size === 0) {
            throw criarErro('SEM_AUDIO', 'A conversão não gerou áudio.');
        }
        const buffer = fs.readFileSync(saida);

        // Detecta áudio totalmente mudo (figurinha "com som" sem som é pior que sem som).
        try {
            await rodarFfmpeg(['-y', '-i', saida, '-f', 's16le', '-ac', '1', '-ar', '8000', pcm]);
            const bruto = fs.readFileSync(pcm);
            let pico = 0;
            for (let i = 0; i + 1 < bruto.length; i += 2) {
                const v = Math.abs(bruto.readInt16LE(i));
                if (v > pico) pico = v;
            }
            if (bruto.length > 0 && pico < 50) {
                throw criarErro('AUDIO_MUDO', 'O áudio é só silêncio.');
            }
        } catch (e) {
            if (e && e.codigo === 'AUDIO_MUDO') throw e;
            console.warn(`${LOG} não consegui checar se o áudio é mudo:`, e && e.message);
        }

        const segundos = Math.min(duracaoOgg(buffer) || limite, limite + 0.05);
        return { buffer, segundos, segundosInteiros: Math.max(1, Math.round(segundos)), alvo };
    } finally {
        limparArquivos(temporarios);
    }
}

// ───────────────────────── criptografia / sidecar ─────────────────────────

/** Chaves da mídia de áudio (mesma derivação que o WhatsApp/Baileys usam). */
function derivarChaves(mediaKey) {
    const expandida = Buffer.from(
        crypto.hkdfSync('sha256', Buffer.from(mediaKey), Buffer.alloc(0), 'WhatsApp Audio Keys', 112)
    );
    return {
        iv: expandida.subarray(0, 16),
        cipherKey: expandida.subarray(16, 48),
        macKey: expandida.subarray(48, 80)
    };
}

/** Cifra o áudio do mesmo jeito que foi enviado (AES-256-CBC + MAC de 10 bytes). */
function cifrarMidia(bufferClaro, mediaKey) {
    const { iv, cipherKey, macKey } = derivarChaves(mediaKey);
    const cifra = crypto.createCipheriv('aes-256-cbc', cipherKey, iv);
    const cifrado = Buffer.concat([cifra.update(bufferClaro), cifra.final()]);
    const mac = crypto.createHmac('sha256', macKey).update(iv).update(cifrado).digest().subarray(0, 10);
    return { iv, macKey, cifrado, mac, arquivoCifrado: Buffer.concat([cifrado, mac]) };
}

/**
 * streamingSidecar: um HMAC-SHA256 (cortado em 10 bytes) por bloco de 64 KiB
 * do arquivo cifrado. Cada bloco é protegido junto com os 16 bytes que o
 * antecedem (o IV no primeiro bloco), que é o que o CBC precisa pra
 * decifrar o bloco isolado.
 */
function calcularSidecar({ iv, macKey, cifrado }) {
    const fluxo = Buffer.concat([iv, cifrado]);
    const partes = [];
    for (let inicio = 0; inicio < cifrado.length; inicio += 65536) {
        const fatia = fluxo.subarray(inicio, inicio + 65536 + 16);
        partes.push(crypto.createHmac('sha256', macKey).update(fatia).digest().subarray(0, 10));
    }
    return Buffer.concat(partes);
}

// ───────────────────────── bytes de protobuf ─────────────────────────

function varint(numero) {
    const bytes = [];
    let n = numero;
    while (n > 0x7f) {
        bytes.push((n % 128) | 0x80);
        n = Math.floor(n / 128);
    }
    bytes.push(n);
    return Buffer.from(bytes);
}

function campoBytes(numeroCampo, conteudo) {
    return Buffer.concat([varint(numeroCampo * 8 + 2), varint(conteudo.length), Buffer.from(conteudo)]);
}

/** Lista os campos de 1º nível de uma mensagem protobuf (usado no auto-teste). */
function listarCampos(buffer) {
    const campos = [];
    let pos = 0;
    const lerVarint = () => {
        let resultado = 0, escala = 1, byte;
        do {
            if (pos >= buffer.length) throw new Error('protobuf truncado');
            byte = buffer[pos++];
            resultado += (byte & 0x7f) * escala;
            escala *= 128;
        } while (byte & 0x80);
        return resultado;
    };
    while (pos < buffer.length) {
        const tag = lerVarint();
        const numero = Math.floor(tag / 8);
        const tipo = tag % 8;
        if (tipo === 0) {
            campos.push({ numero, tipo, valor: lerVarint() });
        } else if (tipo === 1) {
            campos.push({ numero, tipo, valor: buffer.subarray(pos, pos + 8) }); pos += 8;
        } else if (tipo === 2) {
            const tamanho = lerVarint();
            if (pos + tamanho > buffer.length) throw new Error('protobuf truncado');
            campos.push({ numero, tipo, valor: buffer.subarray(pos, pos + tamanho) }); pos += tamanho;
        } else if (tipo === 5) {
            campos.push({ numero, tipo, valor: buffer.subarray(pos, pos + 4) }); pos += 4;
        } else {
            throw new Error(`tipo de campo desconhecido (${tipo})`);
        }
    }
    return campos;
}

/** Conteúdo do campo 134: FutureProofMessage{ message{ stickerMessage + 26:áudio } }. */
function montarEnvelopeSom(bytesSticker, bytesAudio) {
    const stickerComSom = Buffer.concat([Buffer.from(bytesSticker), campoBytes(26, bytesAudio)]);
    const mensagem = campoBytes(26, stickerComSom);   // Message.stickerMessage
    return campoBytes(1, mensagem);                   // FutureProofMessage.message
}

// ───────────────────── patch do proto.Message.encode ─────────────────────

// chave = fileEncSha256 da figurinha JÁ ENVIADA ao servidor (hex). Ele é único
// por envio (cada upload usa uma mediaKey nova), então uma figurinha igual
// mandada depois — ou ao mesmo tempo, com outro áudio — nunca herda o som
// de outro envio. valor = { bytesAudio, expira }
const registro = new Map();
const estado = { instalado: false, ativo: false, motivo: 'ainda não instalado', proto: null };

function limparRegistroVencido() {
    const agora = Date.now();
    for (const [chave, valor] of registro) {
        if (valor.expira < agora) registro.delete(chave);
    }
}

function obterEnvelope(proto, m) {
    const sticker = m && m.stickerMessage;
    if (!sticker || !sticker.fileEncSha256) return null;
    const registrado = registro.get(Buffer.from(sticker.fileEncSha256).toString('hex'));
    if (!registrado || registrado.expira < Date.now()) return null;
    const bytesSticker = proto.Message.StickerMessage.encode(sticker).finish();
    return montarEnvelopeSom(bytesSticker, registrado.bytesAudio);
}

function obterProtoBaileys() {
    const baileys = require('@whiskeysockets/baileys');
    const proto = baileys.proto || (baileys.default && baileys.default.proto);
    if (!proto || !proto.Message || typeof proto.Message.encode !== 'function') {
        throw new Error('proto.Message.encode não encontrado no Baileys');
    }
    return proto;
}

// Confere, com as classes REAIS do Baileys, que o patch gera o envelope certo.
function autoTeste(proto) {
    const sha = crypto.randomBytes(32);
    const chave = sha.toString('hex');
    const bytesAudio = Buffer.from(proto.Message.AudioMessage.encode({ mimetype: MIME_AUDIO, seconds: 1 }).finish());
    registro.set(chave, { bytesAudio, expira: Date.now() + 10000 });
    try {
        const bytes = Buffer.from(proto.Message.encode({
            stickerMessage: { fileEncSha256: sha, mimetype: 'image/webp' }
        }).finish());
        const topo = listarCampos(bytes);
        if (topo.some((c) => c.numero === 26)) throw new Error('stickerMessage original continuou no topo');
        const envelope = topo.find((c) => c.numero === CAMPO_ENVELOPE_SOM);
        if (!envelope) throw new Error('campo 134 não foi gerado');
        const msgInterna = listarCampos(envelope.valor).find((c) => c.numero === 1);
        const sticker = msgInterna && listarCampos(msgInterna.valor).find((c) => c.numero === 26);
        const audio = sticker && listarCampos(sticker.valor).find((c) => c.numero === 26);
        if (!audio) throw new Error('áudio não ficou dentro da figurinha');
    } finally {
        registro.delete(chave);
    }
}

/**
 * Instala o patch (uma vez só). Chamado automaticamente ao carregar o módulo.
 * @param {object} [protoExterno] só para testes
 * @returns {boolean} true se o patch está ativo
 */
function instalarPatch(protoExterno) {
    if (estado.instalado) return estado.ativo;
    estado.instalado = true;
    try {
        const proto = protoExterno || obterProtoBaileys();
        const { Message } = proto;
        if (Message.encode.__somFigurinha) {
            estado.proto = proto; estado.ativo = true; estado.motivo = 'já instalado';
            return true;
        }

        const encodeOriginal = Message.encode;
        const encodeComSom = function encode(m, w) {
            let envelope = null;
            try {
                envelope = obterEnvelope(proto, m);
            } catch (e) {
                console.error(`${LOG} falha ao montar o envelope (mando figurinha normal):`, e.message);
            }
            if (!envelope) return encodeOriginal.call(this, m, w);

            // Mensagem SEM o stickerMessage de topo (ele passa a ir dentro do 134).
            const copia = Object.assign({}, m);
            delete copia.stickerMessage;
            const escritor = encodeOriginal.call(this, copia, w);
            escritor.uint32(CAMPO_ENVELOPE_SOM * 8 + 2).bytes(envelope);
            return escritor;
        };
        encodeComSom.__somFigurinha = true;
        encodeComSom.__original = encodeOriginal;
        Message.encode = encodeComSom;
        estado.proto = proto;

        try {
            autoTeste(proto);
        } catch (e) {
            Message.encode = encodeOriginal; // desfaz: melhor sem som do que quebrar o bot
            throw new Error(`auto-teste falhou: ${e.message}`);
        }
        estado.ativo = true;
        estado.motivo = 'ok';
        console.log(`${LOG} ✓ patch do protobuf ativo (figurinha com som liberada)`);
        return true;
    } catch (e) {
        estado.ativo = false;
        estado.motivo = e.message;
        console.warn(`${LOG} ✗ patch NÃO instalado: ${e.message}. As figurinhas com som vão sair em modo reserva.`);
        return false;
    }
}

function statusPatch() {
    return { ativo: estado.ativo, motivo: estado.motivo, marcadas: registro.size };
}

// ───────────────────────── envio ─────────────────────────

async function gerarMiniatura(bufferWebp) {
    if (!USAR_MINIATURA) return null;
    try {
        const sharp = require('sharp'); // vem junto com o wa-sticker-formatter
        return await sharp(bufferWebp)
            .resize(96, 96, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toBuffer();
    } catch (_) {
        return null; // sem miniatura: tudo bem, ela é opcional
    }
}

/**
 * Manda uma figurinha com som (uma mensagem só).
 *
 * @param {object} p
 * @param {object}   p.sock          socket do Baileys
 * @param {string}   p.from          JID do chat
 * @param {object}   [p.msg]         mensagem original (pra responder citando)
 * @param {Buffer}   p.bufferWebp    figurinha (WebP, animada ou não)
 * @param {Buffer}   p.bufferAudio   áudio, nota de voz OU vídeo (usa a faixa de áudio)
 * @param {Function} p.rodarFfmpeg   o mesmo rodarFfmpeg do midia.js
 * @param {string}   [p.pasta]       pasta dos temporários
 * @param {number}   [p.limiteSegundos] corte do áudio quando a figurinha NÃO é animada (padrão 10)
 * @param {boolean}  [p.ajustarAoWebp]  figurinha animada: o áudio sai com a MESMA duração da animação
 *                                      (corta ou completa com silêncio) e começa junto com ela (padrão true)
 * @param {boolean}  [p.citar]       responde citando `msg` (padrão true)
 * @param {boolean}  [p.fallbackSeparado] se o som não puder ir junto, manda o áudio à parte (padrão true)
 * @returns {Promise<{comSom:boolean, segundos:number, motivo?:string}>}
 * @throws os erros de prepararAudio (SEM_AUDIO, AUDIO_MUDO, ...) — nada é enviado nesse caso.
 */
async function enviarFigurinhaComSom({
    sock, from, msg = null, bufferWebp, bufferAudio, rodarFfmpeg, pasta,
    limiteSegundos = LIMITE_AUDIO_SEGUNDOS, ajustarAoWebp = true, citar = true, fallbackSeparado = true
}) {
    const infoWebp = lerInfoWebp(bufferWebp);
    if (!infoWebp.valido) {
        throw criarErro('WEBP_INVALIDO', 'A figurinha não é um WebP válido.');
    }
    const opcoes = citar && msg ? { quoted: msg } : {};

    // 1) Prepara o áudio (se falhar aqui, não enviamos nada e o chamador avisa).
    //    Figurinha animada: o áudio é alinhado ao 1º quadro e tem EXATAMENTE a duração
    //    da animação — assim som e imagem começam, terminam e repetem juntos.
    const duracaoAlvo = AJUSTAR_AO_WEBP && ajustarAoWebp && infoWebp.animado && infoWebp.duracao > 0
        ? infoWebp.duracao
        : null;
    const audio = await prepararAudio({ bufferAudio, limiteSegundos, duracaoAlvo, rodarFfmpeg, pasta });
    if (duracaoAlvo) {
        const alvoUsado = Math.min(duracaoAlvo, LIMITE_AUDIO_SEGUNDOS);
        const diferencaMs = Math.round((audio.segundos - alvoUsado) * 1000);
        console.log(`${LOG} sincronia: animação ${infoWebp.duracao.toFixed(2)} s | áudio ${audio.segundos.toFixed(2)} s (diferença ${diferencaMs} ms)`);
        if (Math.abs(diferencaMs) > 60) {
            console.warn(`${LOG} ⚠ áudio e animação com durações diferentes (${diferencaMs} ms) — a sincronia pode ficar fora`);
        }
    }

    // 2) Modo reserva: figurinha normal + áudio separado.
    const enviarReserva = async (motivo) => {
        console.warn(`${LOG} modo reserva (${motivo})`);
        await sock.sendMessage(from, { sticker: bufferWebp }, opcoes);
        if (fallbackSeparado) {
            await sock.sendMessage(from, { audio: audio.buffer, mimetype: MIME_AUDIO, ptt: true }, opcoes);
        }
        return { comSom: false, segundos: audio.segundos, motivo };
    };

    if (!estado.ativo) return enviarReserva(`patch inativo: ${estado.motivo}`);

    // 3) Sobe o áudio e guarda os bytes do AudioMessage.
    let bytesAudio;
    try {
        const { prepareWAMessageMedia } = require('@whiskeysockets/baileys');
        const subida = await prepareWAMessageMedia(
            { audio: audio.buffer, mimetype: MIME_AUDIO, ptt: false },
            { upload: sock.waUploadToServer }
        );
        const audioMessage = subida && subida.audioMessage;
        if (!audioMessage) throw new Error('o upload do áudio não devolveu audioMessage');
        audioMessage.seconds = audio.segundosInteiros;
        audioMessage.ptt = false;

        let sidecar = null;
        if (USAR_SIDECAR && audioMessage.mediaKey) {
            try {
                const cifrado = cifrarMidia(audio.buffer, audioMessage.mediaKey);
                const confere = audioMessage.fileEncSha256
                    && Buffer.from(audioMessage.fileEncSha256).equals(
                        crypto.createHash('sha256').update(cifrado.arquivoCifrado).digest()
                    );
                if (confere) {
                    sidecar = calcularSidecar(cifrado);
                } else {
                    console.warn(`${LOG} o arquivo cifrado não bateu com o enviado; sigo sem sidecar`);
                }
            } catch (e) {
                console.warn(`${LOG} sidecar falhou; sigo sem ele:`, e.message);
            }
        }

        const partes = [Buffer.from(estado.proto.Message.AudioMessage.encode(audioMessage).finish())];
        if (sidecar) partes.push(campoBytes(18, sidecar)); // AudioMessage.streamingSidecar
        bytesAudio = Buffer.concat(partes);
    } catch (e) {
        return enviarReserva(`upload do áudio falhou: ${e.message}`);
    }

    // 4) Sobe a figurinha (nós mesmos, pra conhecer o fileEncSha256 dela, que é
    //    único por envio), marca esse identificador e entrega pelo relayMessage.
    try {
        const { prepareWAMessageMedia, generateWAMessageFromContent } = require('@whiskeysockets/baileys');
        const conteudo = { sticker: bufferWebp };
        const miniatura = await gerarMiniatura(bufferWebp);
        if (miniatura) conteudo.pngThumbnail = miniatura;

        const preparada = await prepareWAMessageMedia(conteudo, { upload: sock.waUploadToServer });
        const stickerMessage = preparada && preparada.stickerMessage;
        if (!stickerMessage || !stickerMessage.fileEncSha256) {
            throw new Error('o upload da figurinha não devolveu fileEncSha256');
        }
        const completa = generateWAMessageFromContent(from, preparada, {
            quoted: opcoes.quoted,
            userJid: sock.user && sock.user.id
        });

        limparRegistroVencido();
        const chave = Buffer.from(stickerMessage.fileEncSha256).toString('hex');
        registro.set(chave, { bytesAudio, expira: Date.now() + REGISTRO_TTL_MS });
        try {
            await sock.relayMessage(from, completa.message, { messageId: completa.key.id });
        } catch (e) {
            registro.delete(chave);
            throw e;
        }
    } catch (e) {
        return enviarReserva(`envio falhou: ${e.message}`);
    }
    return { comSom: true, segundos: audio.segundos, animacao: infoWebp.animado ? infoWebp.duracao : 0 };
}

/** Texto amigável pra cada erro de prepararAudio (pra o midia.js responder no chat). */
function mensagemDeErro(erro) {
    switch (erro && erro.codigo) {
        case 'SEM_AUDIO': return 'Esse arquivo não tem áudio.';
        case 'AUDIO_MUDO': return 'O áudio está mudo (só silêncio).';
        case 'SEM_OPUS': return 'O ffmpeg deste servidor não suporta Opus (libopus).';
        case 'AUDIO_INVALIDO': return 'Não consegui ler esse áudio.';
        case 'WEBP_INVALIDO': return 'Essa figurinha não é válida.';
        default: return 'Não consegui preparar o áudio.';
    }
}

// ───────────────────── espera do áudio (!s+) ─────────────────────

// chave "chat|usuario" -> { tipo, buffer, msgOrigem, expira }
const pendencias = new Map();

function chavePendencia(chat, usuario) {
    return `${chat}|${usuario}`;
}

function limparPendenciasVencidas() {
    const agora = Date.now();
    for (const [chave, valor] of pendencias) {
        if (valor.expira < agora) pendencias.delete(chave);
    }
}

/**
 * Guarda o pedido do `!s+` até o usuário mandar o áudio.
 * @param {string} chat
 * @param {string} usuario  quem pediu (só o áudio DESSA pessoa conta)
 * @param {{tipo:'video'|'imagem'|'figurinha', buffer:Buffer, msgOrigem?:object}} dados
 */
function registrarPendencia(chat, usuario, dados) {
    limparPendenciasVencidas();
    while (pendencias.size >= MAX_PENDENCIAS) {
        pendencias.delete(pendencias.keys().next().value); // descarta a mais antiga
    }
    pendencias.set(chavePendencia(chat, usuario), { ...dados, expira: Date.now() + PENDENCIA_TTL_MS });
}

/** Só olha (não remove). Devolve null se não existe ou venceu. */
function obterPendencia(chat, usuario) {
    const chave = chavePendencia(chat, usuario);
    const pendencia = pendencias.get(chave);
    if (!pendencia) return null;
    if (pendencia.expira < Date.now()) {
        pendencias.delete(chave);
        return null;
    }
    return pendencia;
}

/** Pega e remove. */
function consumirPendencia(chat, usuario) {
    const pendencia = obterPendencia(chat, usuario);
    if (pendencia) pendencias.delete(chavePendencia(chat, usuario));
    return pendencia;
}

function cancelarPendencia(chat, usuario) {
    return pendencias.delete(chavePendencia(chat, usuario));
}

// Limpeza periódica (não segura o processo aberto).
const limpeza = setInterval(() => {
    limparPendenciasVencidas();
    limparRegistroVencido();
}, 60 * 1000);
if (limpeza.unref) limpeza.unref();

// Instala o patch já no boot (quando o midia.js carrega este módulo).
instalarPatch();

module.exports = {
    LIMITE_AUDIO_SEGUNDOS,
    PENDENCIA_TTL_MS,
    instalarPatch,
    statusPatch,
    lerInfoWebp,
    prepararAudio,
    enviarFigurinhaComSom,
    mensagemDeErro,
    registrarPendencia,
    obterPendencia,
    consumirPendencia,
    cancelarPendencia,
    // exportados só para teste
    _internos: {
        duracaoOgg, derivarChaves, cifrarMidia, calcularSidecar, montarEnvelopeSom,
        listarCampos, campoBytes, varint, registro, estado, obterEnvelope
    }
};
