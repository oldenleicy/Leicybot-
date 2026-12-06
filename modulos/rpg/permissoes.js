// modulos/rpg/permissoes.js
// Checagem de quem pode gerenciar o RPG (ligar/desligar universos etc.).
// Mesma lógica de identidade do adm.js: considera o JID resolvido, o JID bruto
// e qualquer identificador alternativo (telefone) que o Baileys exponha por
// participante — protege contra grupos que listam os admins via @lid.

const { participanteBruto } = require('../jidUtils');

// Duplicado de propósito (o projeto já repete essa constante no index.js e no
// comandos.js) — evita criar dependência circular com o comandos.js.
const DONO_OFICIAL = '258877080511@s.whatsapp.net';

function ehDono(sender) {
    return sender === DONO_OFICIAL;
}

// true se o autor da mensagem é administrador do grupo. Qualquer falha ao
// consultar o grupo (bot sem acesso, erro de rede) conta como "não é admin".
async function ehAdminGrupo(sock, msg, grupoId, sender) {
    if (!grupoId || !grupoId.endsWith('@g.us')) return false;
    try {
        const meta = await sock.groupMetadata(grupoId);
        const senderBruto = participanteBruto(msg.key);
        const adms = [];
        (meta.participants || []).forEach(p => {
            if (p.admin) { // 'admin' ou 'superadmin' — membro comum vem null/undefined
                adms.push(p.id);
                const alt = p.phoneNumber || p.pn || p.jid;
                if (alt && alt !== p.id) adms.push(alt);
            }
        });
        return adms.includes(sender) || adms.includes(senderBruto);
    } catch (e) {
        console.error('[RPG] Erro ao consultar admins do grupo:', e.message || e);
        return false;
    }
}

// Pode gerenciar = dono OU admin do grupo OU membro com permissão especial
// concedida pelo dono (!concederpermissao @alguem universo).
async function podeGerenciar(sock, msg, grupoId, sender, possuiPermissaoComando = false) {
    if (ehDono(sender)) return true;
    if (possuiPermissaoComando) return true;
    return ehAdminGrupo(sock, msg, grupoId, sender);
}

module.exports = { DONO_OFICIAL, ehDono, ehAdminGrupo, podeGerenciar };
