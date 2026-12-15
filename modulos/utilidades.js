// modulos/utilidades.js
// Utilidades gerais (offline/sem API key quando possível). Expansão do catálogo.
const crypto = require('crypto');
const Estilo = require('../estilo');
const criarUsuarioPadrao = require('./usuarioPadrao');
const { resolverIdentidade, obterAlvo } = require('./jidUtils');

function garantirUsuario(db, jid) {
    if (!db.usuarios[jid]) db.usuarios[jid] = criarUsuarioPadrao();
    return db.usuarios[jid];
}

function normalizarTexto(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function parseDuracao(str) {
    const s = String(str || '').trim().toLowerCase();
    const m = s.match(/^(\d+)\s*(s|seg|segundo|segundos|m|min|minuto|minutos|h|hora|horas|d|dia|dias)$/i);
    if (!m) return null;
    const n = parseInt(m[1], 10);
    const u = m[2].toLowerCase();
    const mult = (u.startsWith('s')) ? 1000 : (u.startsWith('m')) ? 60000 : (u.startsWith('h')) ? 3600000 : 86400000;
    return n * mult;
}

function formatarDuracao(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const partes = [];
    if (d) partes.push(`${d}d`);
    if (h) partes.push(`${h}h`);
    if (m) partes.push(`${m}min`);
    if (s || !partes.length) partes.push(`${s}s`);
    return partes.join(' ');
}

function safeEvalMath(expr) {
    const limpo = String(expr || '').replace(/,/g, '.').replace(/\s+/g, '');
    if (!limpo) return null;
    if (!/^[0-9+\-*/().%^]+$/.test(limpo)) return null;
    // suporta ^ como potência
    const js = limpo.replace(/\^/g, '**');
    // evita sequências perigosas (já filtrado), limita tamanho
    if (js.length > 120) return null;
    // eslint-disable-next-line no-new-func
    const fn = new Function(`"use strict"; return (${js});`);
    const r = fn();
    if (typeof r !== 'number' || !Number.isFinite(r)) return null;
    return Math.round(r * 1000000000) / 1000000000;
}

const SIGNOS = [
    { nome: 'Áries', de: [3,21], ate: [4,19] },
    { nome: 'Touro', de: [4,20], ate: [5,20] },
    { nome: 'Gêmeos', de: [5,21], ate: [6,20] },
    { nome: 'Câncer', de: [6,21], ate: [7,22] },
    { nome: 'Leão', de: [7,23], ate: [8,22] },
    { nome: 'Virgem', de: [8,23], ate: [9,22] },
    { nome: 'Libra', de: [9,23], ate: [10,22] },
    { nome: 'Escorpião', de: [10,23], ate: [11,21] },
    { nome: 'Sagitário', de: [11,22], ate: [12,21] },
    { nome: 'Capricórnio', de: [12,22], ate: [1,19] },
    { nome: 'Aquário', de: [1,20], ate: [2,18] },
    { nome: 'Peixes', de: [2,19], ate: [3,20] }
];

function descobrirSigno(dia, mes) {
    for (const s of SIGNOS) {
        const [m1,d1] = s.de; const [m2,d2] = s.ate;
        if ((mes === m1 && dia >= d1) || (mes === m2 && dia <= d2)) return s.nome;
    }
    return null;
}

async function fetchJson(url, timeoutMs = 8000) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'LeicyBot/1.0' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return await r.json();
    } finally {
        clearTimeout(t);
    }
}

async function checarLembretes(sock, db, salvarDB) {
    const agora = Date.now();
    let mudou = false;
    for (const [jid, u] of Object.entries(db.usuarios || {})) {
        const lista = Array.isArray(u.lembretes) ? u.lembretes : [];
        const pendentes = [];
        for (const l of lista) {
            if (l && l.em && agora >= l.em) {
                const destino = l.chat || jid;
                try {
                    await sock.sendMessage(destino, { text: `⏰ *LEMBRETE:* @${jid.split('@')[0]}, você pediu pra eu lembrar:\n\n${l.texto}`, mentions: [jid] });
                } catch (_) { /* ignora */ }
                mudou = true;
            } else {
                pendentes.push(l);
            }
        }
        if (pendentes.length !== lista.length) u.lembretes = pendentes;
    }
    if (mudou) salvarDB(db);
}

async function checarAfkMencao(sock, msg, db, from, sender, salvarDB) {
    // Se quem mandou estava AFK, desativa
    const uSender = db.usuarios?.[sender];
    let avisos = [];
    let mudou = false;
    if (uSender && uSender.afk && uSender.afk.ativo) {
        const desde = uSender.afk.desde || Date.now();
        uSender.afk = null;
        mudou = true;
        avisos.push(`👋 Bem-vindo de volta, @${sender.split('@')[0]}! Seu AFK foi removido (ficou fora por ${formatarDuracao(Date.now() - desde)}).`);
    }
    // Se marcou alguém que está AFK
    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    const mencionados = ctx?.mentionedJid || [];
    for (const m of mencionados) {
        const alvo = m;
        const uAlvo = db.usuarios?.[alvo];
        if (uAlvo && uAlvo.afk && uAlvo.afk.ativo) {
            avisos.push(`💤 @${alvo.split('@')[0]} está AFK: ${uAlvo.afk.motivo || 'sem motivo'} (há ${formatarDuracao(Date.now() - (uAlvo.afk.desde || Date.now()))}).`);
        }
    }
    // respondido
    const citado = ctx?.participant;
    if (citado && db.usuarios?.[citado]?.afk?.ativo && !mencionados.includes(citado)) {
        const uAlvo = db.usuarios[citado];
        avisos.push(`💤 @${citado.split('@')[0]} está AFK: ${uAlvo.afk.motivo || 'sem motivo'} (há ${formatarDuracao(Date.now() - (uAlvo.afk.desde || Date.now()))}).`);
    }
    if (avisos.length) {
        if (mudou && typeof salvarDB === 'function') salvarDB(db);
        const mentions = [sender, ...mencionados, ...(citado ? [citado] : [])];
        await sock.sendMessage(from, { text: avisos.join('\n'), mentions: [...new Set(mentions)] }, { quoted: msg }).catch(() => {});
        return true;
    }
    return false;
}

const utilidadesModulo = async (sock, msg, comando, args, db, salvarDB) => {
    try {
        const from = msg.key.remoteJid;
        const sender = resolverIdentidade(msg.key);
        if (!db.usuarios) db.usuarios = {};
        if (!db.usuarios[sender]) db.usuarios[sender] = criarUsuarioPadrao();
        const u = db.usuarios[sender];
        const texto = args.join(' ').trim();

        switch (comando) {
            case 'menuutil': {
                const txt = Estilo.menu({
                    emoji: '🧰',
                    titulo: 'Utilidades',
                    subtitulo: 'ferramentas úteis do dia a dia',
                    secoes: [
                        { emoji: '🧮', nome: 'CALCULOS', itens: [
                            '*!calc [conta]* — calculadora (ex: 2+2*5)',
                            '*!imc [peso] [altura]* — calcula seu IMC',
                            '*!porcentagem [n] [de] [total]* — ex: !porcentagem 20 de 150',
                            '*!regra3 [a] [b] [c]* — regra de três simples',
                            '*!converter [valor] [de] [para]* — unidades (km, m, cm, kg, g, lb...)',
                            '*!temperatura [valor] [C/F/K]* — converte temperatura'
                        ]},
                        { emoji: '🔤', nome: 'TEXTO', itens: [
                            '*!maiusculo [texto]* / *!minusculo [texto]*',
                            '*!inverter [texto]* — inverte o texto',
                            '*!contartexto [texto]* — conta caracteres e palavras',
                            '*!embaralhar [texto]* — embaralha as letras',
                            '*!semacento [texto]* — remove acentos',
                            '*!repetir [n] [texto]* — repete o texto'
                        ]},
                        { emoji: '🔐', nome: 'CODIGOS & RANDOM', itens: [
                            '*!binario [n]* / *!decimal [bin]* / *!hexadecimal [n]*',
                            '*!romano [n]* — número para romano',
                            '*!base64 [texto]* / *!base64dec [texto]*',
                            '*!hash [texto]* — SHA-256 do texto',
                            '*!senha [tamanho]* — gera senha segura',
                            '*!uuid* — gera um UUID',
                            '*!aleatorio [min] [max]* — número aleatório',
                            '*!escolher [a | b | c]* — escolhe por você',
                            '*!caraoucoroa* — cara ou coroa',
                            '*!dado* — rola um dado de 6 lados'
                        ]},
                        { emoji: '⏰', nome: 'TEMPO & LEMBRETES', itens: [
                            '*!hora* / *!data* / *!timestamp*',
                            '*!contagem [data]* — dias até/desde uma data (DD/MM/AAAA)',
                            '*!lembrete [tempo] [msg]* — ex: !lembrete 10m tomar água',
                            '*!lembretes* — lista seus lembretes',
                            '*!cancelarlembrete [n]* — cancela um lembrete',
                            '*!afk [motivo]* — marca você como ausente',
                            '*!voltar* — remove o AFK'
                        ]},
                        { emoji: '🌐', nome: 'CONSULTAS', itens: [
                            '*!cep [cep]* — consulta endereço pelo CEP',
                            '*!ddd [numero]* — estado/cidades do DDD',
                            '*!ip [endereco]* — info de um IP/domínio',
                            '*!moeda [valor] [de] [para]* — conversão de moedas'
                        ]},
                        { emoji: 'ℹ️', nome: 'BOT', itens: [
                            '*!versao* — versão do bot',
                            '*!totalcomandos* — total de comandos do bot'
                        ]}
                    ],
                    rodapeTexto: '*!ajuda [comando]* para ver o guia'
                });
                return sock.sendMessage(from, { text: txt }, { quoted: msg });
            }

            case 'calc': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!calc 2+2*5*' }, { quoted: msg });
                const r = safeEvalMath(texto);
                if (r === null) return sock.sendMessage(from, { text: '❌ Conta inválida. Use números e operadores: + - * / ( ) ^ %' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🧮 *Resultado:* ${texto} = *${r}*` }, { quoted: msg });
            }

            case 'imc': {
                const peso = parseFloat(String(args[0] || '').replace(',', '.'));
                const altura = parseFloat(String(args[1] || '').replace(',', '.'));
                if (!peso || !altura) return sock.sendMessage(from, { text: '❌ Uso: *!imc [pesoKg] [alturaM]* — ex: `!imc 70 1.75`' }, { quoted: msg });
                const h = altura > 3 ? altura / 100 : altura; // aceita cm
                const imc = peso / (h * h);
                let classe = 'Peso normal';
                if (imc < 18.5) classe = 'Abaixo do peso';
                else if (imc < 25) classe = 'Peso normal';
                else if (imc < 30) classe = 'Sobrepeso';
                else if (imc < 35) classe = 'Obesidade grau I';
                else if (imc < 40) classe = 'Obesidade grau II';
                else classe = 'Obesidade grau III';
                return sock.sendMessage(from, { text: `⚖️ *IMC:* ${imc.toFixed(2)}\n📊 *Classificação:* ${classe}\n\n_Peso: ${peso}kg | Altura: ${h.toFixed(2)}m_` }, { quoted: msg });
            }

            case 'porcentagem': {
                // !porcentagem 20 de 150  => 30
                const a = parseFloat(String(args[0] || '').replace(',', '.'));
                const b = parseFloat(String(args[2] || args[1] || '').replace(',', '.'));
                if (!Number.isFinite(a) || !Number.isFinite(b)) return sock.sendMessage(from, { text: '❌ Uso: *!porcentagem 20 de 150* (quanto é 20% de 150)' }, { quoted: msg });
                const r = (a / 100) * b;
                return sock.sendMessage(from, { text: `📐 *${a}%* de *${b}* = *${r}*` }, { quoted: msg });
            }

            case 'regra3': {
                // a -> b  ; c -> x
                const a = parseFloat(String(args[0] || '').replace(',', '.'));
                const b = parseFloat(String(args[1] || '').replace(',', '.'));
                const c = parseFloat(String(args[2] || '').replace(',', '.'));
                if (![a,b,c].every(Number.isFinite) || a === 0) return sock.sendMessage(from, { text: '❌ Uso: *!regra3 [a] [b] [c]* — se A está para B, C está para X. Ex: `!regra3 2 10 5`' }, { quoted: msg });
                const x = (b * c) / a;
                return sock.sendMessage(from, { text: `📏 *Regra de 3:*\n${a} → ${b}\n${c} → *${x}*` }, { quoted: msg });
            }

            case 'converter': {
                const valor = parseFloat(String(args[0] || '').replace(',', '.'));
                const de = normalizarTexto(String(args[1] || '')).toLowerCase();
                const para = normalizarTexto(String(args[2] || '')).toLowerCase();
                if (!Number.isFinite(valor) || !de || !para) return sock.sendMessage(from, { text: '❌ Uso: *!converter [valor] [de] [para]*\nEx: `!converter 10 km m` | unidades: km,m,cm,mm,kg,g,mg,lb,t,kmh,ms,l,ml' }, { quoted: msg });
                const fatores = { km:1000, m:1, cm:0.01, mm:0.001, mi:1609.344, kg:1000, g:1, mg:0.001, lb:453.592, t:1000000, l:1, ml:0.001, ms:1, kmh:0.277777778 };
                const grupos = [['km','m','cm','mm','mi'],['kg','g','mg','lb','t'],['l','ml'],['ms','kmh']];
                const grupo = grupos.find(g => g.includes(de) && g.includes(para));
                if (!grupo) return sock.sendMessage(from, { text: '❌ Unidades incompatíveis ou não suportadas. Tente: km/m/cm/mm/mi, kg/g/mg/lb/t, l/ml, ms/kmh.' }, { quoted: msg });
                let resultado;
                if (grupo.includes('kmh') && grupo.includes('ms')) {
                    resultado = de === 'kmh' ? valor / 3.6 : valor * 3.6;
                } else {
                    resultado = (valor * fatores[de]) / fatores[para];
                }
                return sock.sendMessage(from, { text: `🔁 *Conversão:* ${valor} ${de} = *${Number(resultado.toPrecision(10))} ${para}*` }, { quoted: msg });
            }

            case 'temperatura': {
                const valor = parseFloat(String(args[0] || '').replace(',', '.'));
                const un = String(args[1] || 'C').toUpperCase();
                if (!Number.isFinite(valor)) return sock.sendMessage(from, { text: '❌ Uso: *!temperatura [valor] [C/F/K]* — ex: `!temperatura 30 C`' }, { quoted: msg });
                let c, f, k;
                if (un === 'C') { c = valor; f = c*9/5+32; k = c+273.15; }
                else if (un === 'F') { f = valor; c = (f-32)*5/9; k = c+273.15; }
                else if (un === 'K') { k = valor; c = k-273.15; f = c*9/5+32; }
                else return sock.sendMessage(from, { text: '❌ Unidade inválida. Use C, F ou K.' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🌡️ *Temperatura:*\n• ${c.toFixed(2)} °C\n• ${f.toFixed(2)} °F\n• ${k.toFixed(2)} K` }, { quoted: msg });
            }

            case 'binario': {
                const n = parseInt(args[0], 10);
                if (!Number.isFinite(n)) return sock.sendMessage(from, { text: '❌ Uso: *!binario [número]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🔢 ${n} em binário = *${(n >>> 0).toString(2)}*` }, { quoted: msg });
            }
            case 'decimal': {
                const bin = String(args[0] || '').trim();
                if (!/^[01]+$/.test(bin)) return sock.sendMessage(from, { text: '❌ Uso: *!decimal [binário]* — ex: `!decimal 1010`' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🔢 ${bin} em decimal = *${parseInt(bin, 2)}*` }, { quoted: msg });
            }
            case 'hexadecimal': {
                const n = parseInt(args[0], 10);
                if (!Number.isFinite(n)) return sock.sendMessage(from, { text: '❌ Uso: *!hexadecimal [número]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🔢 ${n} em hexadecimal = *${n.toString(16).toUpperCase()}*` }, { quoted: msg });
            }
            case 'romano': {
                const n = parseInt(args[0], 10);
                if (!Number.isFinite(n) || n <= 0 || n >= 4000) return sock.sendMessage(from, { text: '❌ Uso: *!romano [1-3999]*' }, { quoted: msg });
                const vals = [1000,900,500,400,100,90,50,40,10,9,5,4,1];
                const syms = ['M','CM','D','CD','C','XC','L','XL','X','IX','V','IV','I'];
                let num = n, out = '';
                for (let i=0;i<vals.length;i++){ while(num>=vals[i]){ out+=syms[i]; num-=vals[i]; } }
                return sock.sendMessage(from, { text: `🏛️ ${n} em romano = *${out}*` }, { quoted: msg });
            }
            case 'base64': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!base64 [texto]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🔐 *Base64:*\n${Buffer.from(texto, 'utf8').toString('base64')}` }, { quoted: msg });
            }
            case 'base64dec': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!base64dec [texto]*' }, { quoted: msg });
                try {
                    return sock.sendMessage(from, { text: `🔓 *Decodificado:*\n${Buffer.from(texto.trim(), 'base64').toString('utf8')}` }, { quoted: msg });
                } catch (e) {
                    return sock.sendMessage(from, { text: '❌ Texto base64 inválido.' }, { quoted: msg });
                }
            }
            case 'hash': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!hash [texto]*' }, { quoted: msg });
                const h = crypto.createHash('sha256').update(texto, 'utf8').digest('hex');
                return sock.sendMessage(from, { text: `#️⃣ *SHA-256:*\n${h}` }, { quoted: msg });
            }
            case 'senha': {
                let tam = parseInt(args[0], 10);
                if (!Number.isFinite(tam) || tam < 4) tam = 12;
                if (tam > 64) tam = 64;
                const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*?';
                let s = '';
                for (let i=0;i<tam;i++) s += chars[Math.floor(Math.random()*chars.length)];
                return sock.sendMessage(from, { text: `🔑 *Senha (${tam} chars):*\n${s}` }, { quoted: msg });
            }
            case 'uuid': {
                return sock.sendMessage(from, { text: `🆔 *UUID:*\n${crypto.randomUUID()}` }, { quoted: msg });
            }
            case 'aleatorio': {
                const min = parseInt(args[0], 10);
                const max = parseInt(args[1], 10);
                const a = Number.isFinite(min) ? min : 1;
                const b = Number.isFinite(max) ? max : 100;
                const lo = Math.min(a,b); const hi = Math.max(a,b);
                const n = Math.floor(Math.random() * (hi - lo + 1)) + lo;
                return sock.sendMessage(from, { text: `🎲 Número aleatório entre ${lo} e ${hi}: *${n}*` }, { quoted: msg });
            }
            case 'escolher': {
                const opcoes = texto.split('|').map(s => s.trim()).filter(Boolean);
                if (opcoes.length < 2) return sock.sendMessage(from, { text: '❌ Uso: *!escolher pizza | hambúrguer | sushi*' }, { quoted: msg });
                const pick = opcoes[Math.floor(Math.random()*opcoes.length)];
                return sock.sendMessage(from, { text: `🤔 Eu escolho: *${pick}*` }, { quoted: msg });
            }
            case 'caraoucoroa': {
                const r = Math.random() < 0.5 ? '🪙 CARA' : '🪙 COROA';
                return sock.sendMessage(from, { text: `Deu: *${r}*!` }, { quoted: msg });
            }
            case 'dado': {
                const lados = Math.max(2, Math.min(100, parseInt(args[0], 10) || 6));
                const n = Math.floor(Math.random()*lados)+1;
                return sock.sendMessage(from, { text: `🎲 Dado (d${lados}): *${n}*` }, { quoted: msg });
            }
            case 'contagem': {
                // DD/MM/AAAA
                const m = texto.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})/);
                if (!m) return sock.sendMessage(from, { text: '❌ Uso: *!contagem DD/MM/AAAA* — ex: `!contagem 25/12/2026`' }, { quoted: msg });
                let [, d, mo, y] = m; d=+d; mo=+mo-1; y=+y; if (y < 100) y += 2000;
                const alvo = new Date(y, mo, d);
                const hoje = new Date(); hoje.setHours(0,0,0,0); alvo.setHours(0,0,0,0);
                const diff = Math.round((alvo - hoje) / 86400000);
                if (diff === 0) return sock.sendMessage(from, { text: '📅 É *hoje*!' }, { quoted: msg });
                if (diff > 0) return sock.sendMessage(from, { text: `📅 Faltam *${diff} dia(s)* para ${String(d).padStart(2,'0')}/${String(mo+1).padStart(2,'0')}/${y}.` }, { quoted: msg });
                return sock.sendMessage(from, { text: `📅 Já se passaram *${Math.abs(diff)} dia(s)* desde ${String(d).padStart(2,'0')}/${String(mo+1).padStart(2,'0')}/${y}.` }, { quoted: msg });
            }

            case 'maiusculo':
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!maiusculo [texto]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: texto.toUpperCase() }, { quoted: msg });
            case 'minusculo':
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!minusculo [texto]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: texto.toLowerCase() }, { quoted: msg });
            case 'inverter':
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!inverter [texto]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: [...texto].reverse().join('') }, { quoted: msg });
            case 'contartexto': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!contartexto [texto]*' }, { quoted: msg });
                const chars = texto.length;
                const charsSemEspaco = texto.replace(/\s/g, '').length;
                const palavras = texto.trim().split(/\s+/).filter(Boolean).length;
                const linhas = texto.split(/\n/).length;
                return sock.sendMessage(from, { text: `📝 *Contagem:*\n• Caracteres: ${chars}\n• Sem espaços: ${charsSemEspaco}\n• Palavras: ${palavras}\n• Linhas: ${linhas}` }, { quoted: msg });
            }
            case 'embaralhar': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!embaralhar [texto]*' }, { quoted: msg });
                const a = [...texto];
                for (let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
                return sock.sendMessage(from, { text: `🔀 ${a.join('')}` }, { quoted: msg });
            }
            case 'semacento':
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!semacento [texto]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: normalizarTexto(texto) }, { quoted: msg });
            case 'repetir': {
                const n = parseInt(args[0], 10);
                const msgRep = args.slice(1).join(' ');
                if (!Number.isFinite(n) || n < 1 || !msgRep) return sock.sendMessage(from, { text: '❌ Uso: *!repetir [n] [texto]* — ex: `!repetir 3 oi`' }, { quoted: msg });
                const vezes = Math.min(n, 20);
                return sock.sendMessage(from, { text: Array(vezes).fill(msgRep).join('\n') }, { quoted: msg });
            }

            case 'hora': {
                const agora = new Date();
                const maputo = agora.toLocaleString('pt-PT', { timeZone: 'Africa/Maputo', hour: '2-digit', minute: '2-digit', second: '2-digit' });
                const utc = agora.toLocaleString('pt-PT', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit' });
                return sock.sendMessage(from, { text: `🕐 *Hora atual:*\n• Maputo (CAT): ${maputo}\n• UTC: ${utc}` }, { quoted: msg });
            }
            case 'data': {
                const agora = new Date();
                const maputo = agora.toLocaleDateString('pt-PT', { timeZone: 'Africa/Maputo', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
                return sock.sendMessage(from, { text: `📅 *Data (Maputo):* ${maputo}` }, { quoted: msg });
            }
            case 'timestamp':
                return sock.sendMessage(from, { text: `⏱️ *Timestamp:* ${Date.now()}\nISO: ${new Date().toISOString()}` }, { quoted: msg });

            case 'lembrete': {
                const tempoStr = args[0];
                const msgLembrete = args.slice(1).join(' ').trim();
                const ms = parseDuracao(tempoStr);
                if (!ms || !msgLembrete) return sock.sendMessage(from, { text: '❌ Uso: *!lembrete [tempo] [mensagem]*\nEx: `!lembrete 10m tomar água` | tempos: 30s, 10m, 2h, 1d' }, { quoted: msg });
                if (ms < 10000) return sock.sendMessage(from, { text: '❌ O tempo mínimo é 10 segundos.' }, { quoted: msg });
                if (ms > 7 * 86400000) return sock.sendMessage(from, { text: '❌ O tempo máximo é 7 dias.' }, { quoted: msg });
                u.lembretes = Array.isArray(u.lembretes) ? u.lembretes : [];
                if (u.lembretes.length >= 10) return sock.sendMessage(from, { text: '❌ Você já tem 10 lembretes ativos. Cancele algum com *!cancelarlembrete [n]*.' }, { quoted: msg });
                const id = Math.floor(Math.random()*9000)+1000;
                u.lembretes.push({ id, texto: msgLembrete, em: Date.now() + ms, chat: from });
                salvarDB(db);
                return sock.sendMessage(from, { text: `⏰ Lembrete #${id} marcado para daqui a *${formatarDuracao(ms)}*.\n📝 ${msgLembrete}` }, { quoted: msg });
            }
            case 'lembretes': {
                const lista = Array.isArray(u.lembretes) ? u.lembretes : [];
                if (!lista.length) return sock.sendMessage(from, { text: '📭 Você não tem lembretes ativos. Crie um com *!lembrete 10m mensagem*.' }, { quoted: msg });
                const linhas = lista.map((l, i) => `*${i+1}.* #${l.id} — em ${formatarDuracao(Math.max(0, l.em - Date.now()))}\n   _${l.texto}_`).join('\n');
                return sock.sendMessage(from, { text: `⏰ *SEUS LEMBRETES:*\n\n${linhas}\n\n💡 Para cancelar: *!cancelarlembrete [n]*` }, { quoted: msg });
            }
            case 'cancelarlembrete': {
                const n = parseInt(args[0], 10);
                const lista = Array.isArray(u.lembretes) ? u.lembretes : [];
                if (!n || n < 1 || n > lista.length) return sock.sendMessage(from, { text: '❌ Uso: *!cancelarlembrete [n]* (veja o número em *!lembretes*)' }, { quoted: msg });
                const [rem] = lista.splice(n-1, 1);
                u.lembretes = lista;
                salvarDB(db);
                return sock.sendMessage(from, { text: `✅ Lembrete #${rem.id} cancelado.` }, { quoted: msg });
            }

            case 'afk': {
                const motivo = texto || 'sem motivo';
                u.afk = { ativo: true, motivo, desde: Date.now() };
                salvarDB(db);
                return sock.sendMessage(from, { text: `💤 @${sender.split('@')[0]} agora está AFK: ${motivo}`, mentions: [sender] }, { quoted: msg });
            }
            case 'voltar': {
                if (!u.afk || !u.afk.ativo) return sock.sendMessage(from, { text: '✅ Você já não está AFK.' }, { quoted: msg });
                const desde = u.afk.desde || Date.now();
                u.afk = null;
                salvarDB(db);
                return sock.sendMessage(from, { text: `👋 @${sender.split('@')[0]} voltou! (ficou AFK por ${formatarDuracao(Date.now()-desde)})`, mentions: [sender] }, { quoted: msg });
            }
            case 'cep': {
                const cep = texto.replace(/\D/g, '');
                if (cep.length !== 8) return sock.sendMessage(from, { text: '❌ Uso: *!cep 01001000* (8 dígitos)' }, { quoted: msg });
                try {
                    const d = await fetchJson(`https://viacep.com.br/ws/${cep}/json/`);
                    if (d.erro) return sock.sendMessage(from, { text: '❌ CEP não encontrado.' }, { quoted: msg });
                    const linhas = [
                        `📮 *CEP:* ${d.cep}`,
                        `🛣️ *Logradouro:* ${d.logradouro || '-'}`,
                        `🏘️ *Bairro:* ${d.bairro || '-'}`,
                        `🏙️ *Cidade:* ${d.localidade} - ${d.uf}`,
                        d.ddd ? `📞 *DDD:* ${d.ddd}` : null
                    ].filter(Boolean);
                    return sock.sendMessage(from, { text: linhas.join('\n') }, { quoted: msg });
                } catch (e) {
                    return sock.sendMessage(from, { text: '❌ Não consegui consultar o CEP agora. Tente de novo em instantes.' }, { quoted: msg });
                }
            }

            case 'ddd': {
                const ddd = texto.replace(/\D/g, '');
                if (ddd.length < 2) return sock.sendMessage(from, { text: '❌ Uso: *!ddd 11*' }, { quoted: msg });
                try {
                    const d = await fetchJson(`https://brasilapi.com.br/api/ddd/v1/${ddd}`);
                    const cidades = (d.cities || []).slice(0, 20).join(', ');
                    const mais = (d.cities || []).length > 20 ? ` ... e mais ${(d.cities.length - 20)} cidades.` : '';
                    return sock.sendMessage(from, { text: `📞 *DDD ${ddd}* — ${d.state}\n🏙️ Cidades: ${cidades}${mais}` }, { quoted: msg });
                } catch (e) {
                    return sock.sendMessage(from, { text: '❌ DDD não encontrado ou serviço indisponível.' }, { quoted: msg });
                }
            }

            case 'ip': {
                const alvo = (args[0] || '').trim();
                if (!alvo) return sock.sendMessage(from, { text: '❌ Uso: *!ip 8.8.8.8* ou *!ip google.com*' }, { quoted: msg });
                try {
                    const d = await fetchJson(`https://ipwho.is/${encodeURIComponent(alvo)}`);
                    if (d.success === false) return sock.sendMessage(from, { text: `❌ Não consegui consultar: ${d.message || 'IP/domínio inválido'}` }, { quoted: msg });
                    const linhas = [
                        `🌐 *IP:* ${d.ip}`,
                        `🏳️ *País:* ${d.country || '-'} (${d.country_code || ''})`,
                        `🏙️ *Região/Cidade:* ${d.region || '-'} / ${d.city || '-'}`,
                        `🏢 *ISP:* ${d.connection?.isp || d.connection?.org || '-'}`,
                        `🕐 *Timezone:* ${d.timezone?.id || '-'}`
                    ];
                    return sock.sendMessage(from, { text: linhas.join('\n') }, { quoted: msg });
                } catch (e) {
                    return sock.sendMessage(from, { text: '❌ Não consegui consultar esse IP agora.' }, { quoted: msg });
                }
            }

            case 'moeda': {
                const valor = parseFloat(String(args[0] || '').replace(',', '.'));
                const de = String(args[1] || 'USD').toUpperCase();
                const para = String(args[2] || 'BRL').toUpperCase();
                if (!Number.isFinite(valor)) return sock.sendMessage(from, { text: '❌ Uso: *!moeda [valor] [de] [para]* — ex: `!moeda 10 USD BRL`' }, { quoted: msg });
                try {
                    const d = await fetchJson(`https://api.frankfurter.app/latest?amount=${valor}&from=${encodeURIComponent(de)}&to=${encodeURIComponent(para)}`);
                    if (!d || !d.rates || d.rates[para] === undefined) return sock.sendMessage(from, { text: '❌ Moeda não suportada. Exemplos: USD, EUR, BRL, GBP, JPY.' }, { quoted: msg });
                    return sock.sendMessage(from, { text: `💱 *Conversão:*\n${valor} ${de} = *${d.rates[para]} ${para}*\n\n_Fonte: Frankfurter (taxa de referência)_` }, { quoted: msg });
                } catch (e) {
                    return sock.sendMessage(from, { text: '❌ Não consegui consultar a cotação agora. Tente de novo em instantes.' }, { quoted: msg });
                }
            }

            case 'versao': {
                let pkg = { version: '1.1.2', name: 'leicybot' };
                try { pkg = require('../package.json'); } catch (_) {}
                return sock.sendMessage(from, { text: `🤖 *LeicyBot*\n📦 Versão: *${pkg.version}*\n🟢 Node: ${process.version}\n📅 Data: ${new Date().toLocaleDateString('pt-PT', { timeZone: 'Africa/Maputo' })}` }, { quoted: msg });
            }

            case 'totalcomandos': {
                // conta comandos registrados no roteador principal
                let total = 300;
                try {
                    const fs = require('fs');
                    const src = fs.readFileSync(require('path').join(__dirname, '..', 'comandos.js'), 'utf8');
                    const arrays = src.match(/const cmds\w+ = \[([\s\S]*?)\];/g) || [];
                    const nomes = new Set();
                    for (const a of arrays) {
                        const itens = a.match(/'([^']+)'/g) || [];
                        itens.forEach(it => nomes.add(it.replace(/'/g, '')));
                    }
                    ['menu','help','meujid','ajuda'].forEach(x=>nomes.add(x));
                    if (nomes.size > 0) total = nomes.size;
                } catch (_) {}
                return sock.sendMessage(from, { text: `📊 O LeicyBot tem atualmente *${total} comandos principais* (top-level) disponíveis!\n\nUse *!menu* para ver as centrais.` }, { quoted: msg });
            }

            case 'sobre': {
                const pkg = (()=>{ try { return require('../package.json'); } catch { return {version:'1.1.2'}; } })();
                const txt = Estilo.bloco({ emoji: '🌊', titulo: 'Sobre', subtitulo: 'LeicyBot', linhas: [
                    `🤖 *LeicyBot* — bot de WhatsApp multifunções`,
                    `📦 Versão: *${pkg.version || '1.1.2'}*`,
                    `👑 Criador: *Olden*`,
                    `🧰 Use *!menu* para ver os comandos`,
                    `📊 Use *!totalcomandos* para ver o total`
                ]});
                return sock.sendMessage(from, { text: txt }, { quoted: msg });
            }
            case 'criador': {
                return sock.sendMessage(from, { text: '👑 *Criador do LeicyBot:* Olden\n🌊 Obrigado por usar o bot!' }, { quoted: msg });
            }
            case 'infobot': {
                const mem = process.memoryUsage();
                const grupos = Object.keys(db.grupos || {}).length;
                const usuarios = Object.keys(db.usuarios || {}).length;
                return sock.sendMessage(from, { text: Estilo.bloco({ emoji: '🤖', titulo: 'Info Bot', subtitulo: 'resumo', linhas: [`👥 Usuários: *${usuarios}*`, `🏘️ Grupos registrados: *${grupos}*`, `🕐 Uptime: *${formatarDuracao(process.uptime()*1000)}*`, `💾 RAM: *${(mem.rss/1024/1024).toFixed(1)} MB*`] }) }, { quoted: msg });
            }
            case 'github': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!github [termo]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🐙 *GitHub:* https://github.com/search?q=${encodeURIComponent(texto)}&type=repositories` }, { quoted: msg });
            }
            case 'npm': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!npm [pacote]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `📦 *npm:* https://www.npmjs.com/search?q=${encodeURIComponent(texto)}` }, { quoted: msg });
            }
            case 'filme': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!filme [nome]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🎬 *Filme:* https://www.themoviedb.org/search?query=${encodeURIComponent(texto)}` }, { quoted: msg });
            }
            case 'serie': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!serie [nome]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `📺 *Série:* https://www.themoviedb.org/search/tv?query=${encodeURIComponent(texto)}` }, { quoted: msg });
            }
            case 'noticia': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!noticia [tema]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `📰 *Notícias:* https://news.google.com/search?q=${encodeURIComponent(texto)}&hl=pt-BR&gl=BR&ceid=BR:pt-419` }, { quoted: msg });
            }
            case 'yt': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!yt [pesquisa]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `▶️ *YouTube:* https://www.youtube.com/results?search_query=${encodeURIComponent(texto)}` }, { quoted: msg });
            }
            case 'img': {
                if (!texto) return sock.sendMessage(from, { text: '❌ Uso: *!img [termo]*' }, { quoted: msg });
                return sock.sendMessage(from, { text: `🖼️ *Imagens:* https://www.google.com/search?tbm=isch&q=${encodeURIComponent(texto)}` }, { quoted: msg });
            }

            default:
                break;
        }
    } catch (err) {
        console.error('[UTILIDADES] Erro:', err.message || err);
    }
};

module.exports = utilidadesModulo;
module.exports.utilidadesModulo = utilidadesModulo;
module.exports.default = utilidadesModulo;
module.exports.checarLembretes = checarLembretes;
module.exports.checarAfkMencao = checarAfkMencao;
