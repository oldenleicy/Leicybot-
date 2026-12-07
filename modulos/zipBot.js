// Gera o ZIP completo do bot (código + database.json atual) para o comando !zipbot.
//
// Por que um zip escrito "na mão"? O bot roda em hospedagem onde nem sempre existe
// o programa `zip` instalado, e não queremos adicionar dependência nova no
// package.json. Só usamos módulos que já vêm com o Node (fs, path, zlib).
//
// O que ENTRA no zip: todo o código do projeto (index.js, comandos.js, modulos/,
// package.json, nixpacks.toml, etc.) + o database.json ATUAL (vem da memória do
// bot, igual ao !backup, então está sempre fresco).
//
// O que NÃO entra (de propósito):
//  - node_modules  → pesado e se recria sozinho com `npm install`.
//  - .git          → histórico do repositório, não faz parte do bot.
//  - auth_info     → credenciais da sessão do WhatsApp. Quem tiver isso controla o
//                    número do bot. O backup da sessão já chega separado no seu
//                    privado, então não colocamos dentro de um zip que você pode
//                    acabar encaminhando.
//  - cookies.txt   → cookies de login (YouTube etc.), também sensíveis.
//  - arquivos temporários de mídia gerados durante o uso (sticker_in_*, attp_*...).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const RAIZ = path.resolve(__dirname, '..');
const PASTA_NO_ZIP = 'leicybot'; // ao extrair, tudo cai dentro de uma pasta com esse nome

// Limite de segurança: WhatsApp aceita documentos grandes, mas um zip passando
// disso quase certamente significa que alguma pasta pesada entrou sem querer.
const LIMITE_BYTES = 90 * 1024 * 1024;

const PASTAS_IGNORADAS = new Set(['node_modules', '.git', 'auth_info']);
const ARQUIVOS_IGNORADOS = new Set(['cookies.txt', 'database.json', 'database.tmp']);
// Temporários que o módulo de mídia cria (e normalmente apaga) dentro de modulos/.
const TEMPORARIOS = /^(sticker_in_|sticker_out_|attp_|tomp3_|brat_|meme_|social_|copiarsticker_)/;

// ─── CRC32 (exigido pelo formato ZIP) ───────────────────────────────────────
const TABELA_CRC = (() => {
    const tabela = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        tabela[n] = c >>> 0;
    }
    return tabela;
})();

function crc32(buffer) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < buffer.length; i++) c = TABELA_CRC[(c ^ buffer[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}

// Data/hora no formato DOS, que é o que o ZIP guarda.
function dataDos(data) {
    const ano = Math.max(data.getFullYear(), 1980);
    return {
        hora: (data.getHours() << 11) | (data.getMinutes() << 5) | (data.getSeconds() >> 1),
        dia: ((ano - 1980) << 9) | ((data.getMonth() + 1) << 5) | data.getDate()
    };
}

// Percorre o projeto e devolve [{ nome, buffer, data }] já com os caminhos
// relativos usando "/" (padrão do ZIP).
function coletarArquivos(pasta, relativo, lista) {
    for (const entrada of fs.readdirSync(pasta, { withFileTypes: true })) {
        const nome = entrada.name;
        const caminhoCompleto = path.join(pasta, nome);
        const caminhoRel = relativo ? `${relativo}/${nome}` : nome;

        if (entrada.isDirectory()) {
            if (PASTAS_IGNORADAS.has(nome)) continue;
            coletarArquivos(caminhoCompleto, caminhoRel, lista);
        } else if (entrada.isFile()) {
            // database.json é ignorado aqui porque entra depois, vindo da memória
            // (o arquivo em disco pode estar desatualizado ou até em outro lugar).
            if (ARQUIVOS_IGNORADOS.has(nome) || TEMPORARIOS.test(nome)) continue;
            const estatisticas = fs.statSync(caminhoCompleto);
            lista.push({ nome: caminhoRel, buffer: fs.readFileSync(caminhoCompleto), data: estatisticas.mtime });
        }
        // Links simbólicos e outros tipos especiais são ignorados.
    }
}

// Monta o ZIP (método "deflate") e devolve { buffer, totalArquivos }.
// `db` é o objeto do banco em memória; vira o database.json dentro do zip.
function gerarZipDoBot(db) {
    const arquivos = [];
    coletarArquivos(RAIZ, '', arquivos);

    if (db) {
        arquivos.push({
            nome: 'database.json',
            buffer: Buffer.from(JSON.stringify(db, null, 4), 'utf-8'),
            data: new Date()
        });
    }

    arquivos.sort((a, b) => a.nome.localeCompare(b.nome));

    const partes = [];      // cabeçalhos locais + dados
    const central = [];     // diretório central (índice no fim do zip)
    let posicao = 0;
    let totalBruto = 0;

    for (const arq of arquivos) {
        totalBruto += arq.buffer.length;
        if (totalBruto > LIMITE_BYTES) {
            throw new Error(`o projeto passou de ${Math.round(LIMITE_BYTES / 1024 / 1024)} MB — alguma pasta pesada entrou no zip`);
        }

        const nomeBuf = Buffer.from(`${PASTA_NO_ZIP}/${arq.nome}`, 'utf-8');
        const comprimido = zlib.deflateRawSync(arq.buffer, { level: 9 });
        const { hora, dia } = dataDos(arq.data);
        const crc = crc32(arq.buffer);

        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034B50, 0);          // assinatura do cabeçalho local
        local.writeUInt16LE(20, 4);                  // versão mínima pra extrair
        local.writeUInt16LE(0x0800, 6);              // flag: nomes em UTF-8
        local.writeUInt16LE(8, 8);                   // método: deflate
        local.writeUInt16LE(hora, 10);
        local.writeUInt16LE(dia, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(comprimido.length, 18);  // tamanho comprimido
        local.writeUInt32LE(arq.buffer.length, 22);  // tamanho original
        local.writeUInt16LE(nomeBuf.length, 26);
        local.writeUInt16LE(0, 28);                  // sem campo extra

        const entradaCentral = Buffer.alloc(46);
        entradaCentral.writeUInt32LE(0x02014B50, 0); // assinatura do diretório central
        entradaCentral.writeUInt16LE(20, 4);         // versão que criou
        entradaCentral.writeUInt16LE(20, 6);         // versão mínima pra extrair
        entradaCentral.writeUInt16LE(0x0800, 8);
        entradaCentral.writeUInt16LE(8, 10);
        entradaCentral.writeUInt16LE(hora, 12);
        entradaCentral.writeUInt16LE(dia, 14);
        entradaCentral.writeUInt32LE(crc, 16);
        entradaCentral.writeUInt32LE(comprimido.length, 20);
        entradaCentral.writeUInt32LE(arq.buffer.length, 24);
        entradaCentral.writeUInt16LE(nomeBuf.length, 28);
        // campos extra, comentário, disco, atributos: tudo zero
        entradaCentral.writeUInt32LE(posicao, 42);   // onde esse arquivo começa no zip

        partes.push(local, nomeBuf, comprimido);
        central.push(entradaCentral, nomeBuf);
        posicao += local.length + nomeBuf.length + comprimido.length;
    }

    const bufferCentral = Buffer.concat(central);
    const fim = Buffer.alloc(22);
    fim.writeUInt32LE(0x06054B50, 0);                // assinatura do fim do zip
    fim.writeUInt16LE(arquivos.length, 8);           // entradas neste disco
    fim.writeUInt16LE(arquivos.length, 10);          // entradas no total
    fim.writeUInt32LE(bufferCentral.length, 12);     // tamanho do diretório central
    fim.writeUInt32LE(posicao, 16);                  // onde o diretório central começa

    return { buffer: Buffer.concat([...partes, bufferCentral, fim]), totalArquivos: arquivos.length };
}

module.exports = { gerarZipDoBot };
