// modulos/rpg/dados/jjk_pilares.js
// Pilares de personalidade (Universo 2 / Jujutsu Kaisen).
// Rolados na criação da ficha. "Raro" aparece pouco (peso menor).

const PILARES = [
    // Comuns
    { id: 'determinado',  nome: 'Determinado',  emoji: '🔥', raro: false, peso: 18, desc: 'Não desiste fácil, mesmo apanhando.' },
    { id: 'calmo',        nome: 'Calmo',        emoji: '🌊', raro: false, peso: 18, desc: 'Mantém a cabeça fria sob pressão.' },
    { id: 'impulsivo',    nome: 'Impulsivo',    emoji: '⚡', raro: false, peso: 16, desc: 'Age antes de pensar.' },
    { id: 'frio',         nome: 'Frio',         emoji: '🧊', raro: false, peso: 14, desc: 'Dificilmente deixa emoção atrapalhar.' },
    { id: 'gentil',       nome: 'Gentil',       emoji: '🌿', raro: false, peso: 14, desc: 'Se importa com os outros, às vezes demais.' },
    { id: 'orgulhoso',    nome: 'Orgulhoso',    emoji: '🦁', raro: false, peso: 14, desc: 'Odeia perder e odeia dever favores.' },
    { id: 'pragmatico',   nome: 'Pragmático',   emoji: '🧭', raro: false, peso: 14, desc: 'Faz o que funciona, não o que parece bonito.' },
    { id: 'leal',         nome: 'Leal',         emoji: '🤝', raro: false, peso: 14, desc: 'Protege os seus até o fim.' },
    { id: 'desconfiado',  nome: 'Desconfiado',  emoji: '👁️', raro: false, peso: 12, desc: 'Demora a confiar em qualquer um.' },
    { id: 'rebelde',      nome: 'Rebelde',      emoji: '⛓️', raro: false, peso: 12, desc: 'Não engole regras sem sentido.' },
    // Incomuns
    { id: 'estrategista', nome: 'Estrategista', emoji: '♟️', raro: false, peso: 10, desc: 'Pensa dois passos à frente.' },
    { id: 'sadico',       nome: 'Sádico',       emoji: '🩸', raro: false, peso: 8,  desc: 'Sente prazer em dominar o inimigo.' },
    { id: 'compassivo',   nome: 'Compassivo',   emoji: '🕊️', raro: false, peso: 8,  desc: 'Tenta salvar até quem não merece.' },
    // Raros (aparecem pouco)
    { id: 'misterioso',   nome: 'Misterioso',   emoji: '🌑', raro: true,  peso: 3,  desc: 'Difícil de ler; guarda segredos.' },
    { id: 'caotico',      nome: 'Caótico',      emoji: '🌀', raro: true,  peso: 3,  desc: 'Imprevisível até para aliados.' },
    { id: 'iluminado',    nome: 'Iluminado',    emoji: '✨', raro: true,  peso: 2,  desc: 'Uma clareza rara sobre si e sobre o mundo.' },
    { id: 'vazio',        nome: 'Vazio',        emoji: '🕳️', raro: true,  peso: 2,  desc: 'Sente pouco; age como se nada pesasse.' }
];

const POR_ID = Object.fromEntries(PILARES.map(p => [p.id, p]));

function obter(id) {
    return POR_ID[String(id || '').toLowerCase()] || null;
}

module.exports = { PILARES, POR_ID, obter };
