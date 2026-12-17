// Cache em memória das mensagens recebidas recentemente.
// Guarda o WAMessage original (com as chaves de mídia reais) para que
// comandos como !revelar consigam recuperar uma visualização única mesmo
// quando o WhatsApp entrega a citação (quotedMessage) sem mediaKey.
const MAX_ITENS = 600;
const TTL_MS = 30 * 60 * 1000;

const cache = new Map(); // id da mensagem -> { msg, expiraEm }

function guardar(msg) {
    const id = msg?.key?.id;
    if (!id || !msg?.message) return;
    cache.set(id, { msg, expiraEm: Date.now() + TTL_MS });
    // Remove os mais antigos para não crescer indefinidamente.
    while (cache.size > MAX_ITENS) {
        const primeira = cache.keys().next().value;
        cache.delete(primeira);
    }
}

function obter(id) {
    if (!id) return null;
    const item = cache.get(id);
    if (!item) return null;
    if (Date.now() > item.expiraEm) {
        cache.delete(id);
        return null;
    }
    return item.msg;
}

module.exports = { guardar, obter };
