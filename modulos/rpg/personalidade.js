// modulos/rpg/personalidade.js
// Rolagem e exibição de pilares de personalidade (JJK).

const Pilares = require('./dados/jjk_pilares');

function rolarUm(excluirIds = []) {
    const pool = Pilares.PILARES.filter(p => !excluirIds.includes(p.id));
    const total = pool.reduce((s, p) => s + (Number(p.peso) || 1), 0);
    let r = Math.random() * total;
    for (const p of pool) {
        r -= (Number(p.peso) || 1);
        if (r <= 0) return p;
    }
    return pool[pool.length - 1] || null;
}

// Rola 2 pilares (sem repetir). Retorna array de ids.
function rolarPilares(qtd = 2) {
    const ids = [];
    for (let i = 0; i < qtd; i++) {
        const p = rolarUm(ids);
        if (p) ids.push(p.id);
    }
    return ids;
}

function resolverPilares(ids) {
    if (!Array.isArray(ids)) return [];
    return ids.map(id => Pilares.obter(id)).filter(Boolean);
}

function formatarPilares(ids) {
    const lista = resolverPilares(ids);
    if (!lista.length) return '—';
    return lista.map(p => `${p.emoji} *${p.nome}*${p.raro ? ' _(raro)_' : ''}`).join(' · ');
}

function linhasPilares(ids) {
    const lista = resolverPilares(ids);
    if (!lista.length) return [];
    return lista.map(p => `${p.emoji} *${p.nome}*${p.raro ? ' _(raro)_' : ''} — ${p.desc}`);
}

// Garante que o personagem tenha pilares; se não tiver, rola e grava.
function garantirPilares(personagem, salvar = null) {
    if (!personagem) return [];
    if (Array.isArray(personagem.pilares) && personagem.pilares.length > 0) return personagem.pilares;
    personagem.pilares = rolarPilares(2);
    if (typeof salvar === 'function') salvar();
    return personagem.pilares;
}

module.exports = { rolarPilares, resolverPilares, formatarPilares, linhasPilares, garantirPilares };
