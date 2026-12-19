// Chave (mata-mata) do torneio: montar, marcar vencedor e desenhar.
// Formato: chave = { formato, jogadores:[nick], rodadas:[[{a,b,v,de}]], terceiro:{a,b,v,sozinho}|null, finalMd3, criadaEm }
// a/b = nick ou null (null sem adversário = bye), v = quem venceu.
// formato 2 (19/12/2026): todo mundo joga a 1ª rodada; bye só quando a rodada tem número ímpar, 1 só.
//   de = [i, j] partidas da rodada anterior de onde vêm a e b; [i, null] = bye nessa rodada.
// sem formato = chave antiga (lugares em potência de 2, byes todos na 1ª rodada); continua funcionando.
import { esc } from './comum.js';

function embaralhar(lista) {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

// O bye troca de ponta a cada rodada ímpar (fim, começo, fim...): quem recebe bye sempre jogou a
// partida anterior, então ninguém passa direto duas vezes seguidas.
export function criarChave(nicks, { terceiro = true, finalMd3 = true } = {}) {
  const jog = embaralhar(nicks);
  const primeira = [];
  for (let i = 0; i < jog.length; i += 2) primeira.push({ a: jog[i], b: jog[i + 1] ?? null, v: null });
  const rodadas = [primeira];
  let n = primeira.length;
  let byeNoComeco = true;
  while (n > 1) {
    const rod = [];
    let i = 0;
    if (n % 2 && byeNoComeco) rod.push({ a: null, b: null, v: null, de: [i++, null] });
    while (i + 1 < n) { rod.push({ a: null, b: null, v: null, de: [i, i + 1] }); i += 2; }
    if (i < n) rod.push({ a: null, b: null, v: null, de: [i, null] });
    if (n % 2) byeNoComeco = !byeNoComeco;
    rodadas.push(rod);
    n = rod.length;
  }
  const chave = { formato: 2, jogadores: jog, rodadas, terceiro: terceiro && rodadas.length >= 2 ? { a: null, b: null, v: null } : null, finalMd3, criadaEm: new Date().toISOString() };
  return recalcular(chave);
}

const bye = (m) => (m.a && !m.b) || (!m.a && m.b);
// partida sem adversário de propósito: bye da 1ª rodada ou bye de rodada ímpar (formato 2)
const ehByeFixo = (m, r) => (r === 0 ? bye(m) : !!m.de && m.de[1] == null);
const fontes = (m, j) => m.de || [2 * j, 2 * j + 1];

// refaz quem está em cada partida a partir dos vencedores anteriores; resultado que não vale mais some
export function recalcular(chave) {
  const R = chave.rodadas;
  for (const m of R[0]) {
    if (bye(m)) m.v = m.a || m.b;
    else if (m.v && m.v !== m.a && m.v !== m.b) m.v = null;
  }
  for (let r = 1; r < R.length; r++) {
    R[r].forEach((m, j) => {
      const [x, y] = fontes(m, j);
      m.a = R[r - 1][x]?.v || null;
      m.b = y == null ? null : R[r - 1][y]?.v || null;
      if (ehByeFixo(m, r)) m.v = m.a;
      else if (m.v && m.v !== m.a && m.v !== m.b) m.v = null;
    });
  }
  if (chave.terceiro && R.length >= 2) {
    const ri = R.length - 2;
    const semis = R[ri];
    const perdedor = (m) => (m && m.v && m.a && m.b ? (m.v === m.a ? m.b : m.a) : null);
    const t = chave.terceiro;
    t.a = perdedor(semis[0]);
    t.b = perdedor(semis[1]);
    // semifinal com bye (3 na semi): só existe 1 perdedor de semi, ele fica com o 3º sem jogar
    t.sozinho = semis.length < 2 || semis.some((m) => ehByeFixo(m, ri));
    if (t.sozinho) { t.a = t.a || t.b; t.b = null; t.v = t.a; }
    else if (t.v && t.v !== t.a && t.v !== t.b) t.v = null;
  }
  return chave;
}

// marca (ou desmarca, se clicar de novo) o vencedor de uma partida. r = índice da rodada ou 't' (3º lugar)
export function marcar(chave, r, i, nick) {
  const m = r === 't' ? chave.terceiro : chave.rodadas[r][i];
  if (!m || !nick || (nick !== m.a && nick !== m.b) || !m.a || !m.b) return null;
  const antes = m.v;
  m.v = m.v === nick ? null : nick;
  recalcular(chave);
  return { antes, depois: m.v, adversario: nick === m.a ? m.b : m.a };
}

export function nomeRodada(chave, r) {
  if (r === 't') return 'Disputa de 3º lugar';
  const R = chave.rodadas;
  if (r === R.length - 1) return 'Final';
  if (chave.formato === 2) {
    const partidas = R[r].length;
    if (partidas <= 2) return 'Semifinal';
    if (partidas <= 4) return 'Quartas de final';
    if (partidas <= 8) return 'Oitavas de final';
    return `${r + 1}ª rodada`;
  }
  const faltam = R.length - r;
  return { 2: 'Semifinal', 3: 'Quartas de final', 4: 'Oitavas de final' }[faltam] || `${r + 1}ª rodada`;
}

export function podio(chave) {
  const fin = chave.rodadas[chave.rodadas.length - 1][0];
  const campeao = fin.v;
  return {
    campeao,
    vice: campeao ? (campeao === fin.a ? fin.b : fin.a) : null,
    terceiro: chave.terceiro?.v || null,
  };
}

export function teveResultado(chave) {
  return chave.rodadas.some((rod, r) => rod.some((m) => m.v && !ehByeFixo(m, r))) || !!(chave.terceiro?.v && !chave.terceiro.sozinho);
}

// HTML da chave. editavel = mostra que dá pra clicar.
export function desenharChave(chave, { editavel = false } = {}) {
  const linha = (m, r, i, lado) => {
    const nick = m[lado];
    const outro = m[lado === 'a' ? 'b' : 'a'];
    const ehBye = !nick && (r === 't' ? !!chave.terceiro?.sozinho && lado === 'b' : r === 0 ? !!outro : ehByeFixo(m, r) && lado === 'b');
    const est = !nick ? 'vazio' : m.v === nick ? 'venceu' : m.v ? 'perdeu' : '';
    const clicavel = editavel && nick && outro;
    const txtBye = r === 't' ? '<i>sem disputa (semi teve bye)</i>' : '<i>passa direto (bye)</i>';
    return `<div class="ch-jog ${est} ${clicavel ? 'clicavel' : ''}" ${nick ? `data-nick="${esc(nick)}"` : ''} data-r="${r}" data-i="${i}"
      ${clicavel ? `role="button" tabindex="0" title="Clique: ${esc(nick)} venceu"` : ''}>
      <span class="ch-nome">${nick ? esc(nick) : ehBye ? txtBye : '<i>a definir</i>'}</span>${m.v === nick && nick ? '<span class="ch-v">✓</span>' : ''}</div>`;
  };
  const partida = (m, r, i, extra = '') => `<div class="ch-partida ${m.v ? 'decidida' : ''} ${extra}">${linha(m, r, i, 'a')}${linha(m, r, i, 'b')}</div>`;
  const R = chave.rodadas;
  let miolo;
  if (chave.formato === 2) miolo = chaveLivre(chave, partida);
  else {
    const colunas = R.map((rod, r) => {
      const final = r === R.length - 1;
      let corpo;
      if (final) corpo = `<div class="ch-par so">${partida(rod[0], r, 0, 'final')}</div>`;
      else {
        corpo = '';
        for (let j = 0; j < rod.length; j += 2) corpo += `<div class="ch-par">${partida(rod[j], r, j)}${partida(rod[j + 1], r, j + 1)}</div>`;
      }
      return `<div class="ch-col ${final ? 'ultima' : ''} ${r === 0 ? 'primeira' : ''}"><div class="ch-tit">${esc(nomeRodada(chave, r))}${final && chave.finalMd3 ? ' <small>melhor de 3</small>' : ''}</div><div class="ch-corpo">${corpo}</div></div>`;
    }).join('');
    miolo = `<div class="chave">${colunas}</div>`;
  }
  const p = podio(chave);
  const pod = p.campeao ? `<div class="podio">
      <div class="lugar ouro"><span>Campeão</span><b>${esc(p.campeao)}</b></div>
      <div class="lugar prata"><span>2º lugar</span><b>${esc(p.vice)}</b></div>
      ${chave.terceiro ? `<div class="lugar bronze"><span>3º lugar</span><b>${p.terceiro ? esc(p.terceiro) : '<i>a definir</i>'}</b></div>` : ''}</div>` : '';
  const terc = chave.terceiro ? `<div class="ch-terceiro"><div class="ch-tit">Disputa de 3º lugar</div>${partida(chave.terceiro, 't', 0)}</div>` : '';
  return `${pod}<div class="ch-rolar">${miolo}</div>${terc}`;
}

// formato 2: a chave não é simétrica (bye no meio das rodadas), então cada partida fica na altura média
// das partidas de onde vem e as linhas de ligação são desenhadas em SVG.
const LARG = 210, VAO = 34, ALT = 78, PASSO = 92, TOPO = 34;
function chaveLivre(chave, partida) {
  const R = chave.rodadas;
  const ys = [R[0].map((_, i) => TOPO + i * PASSO + ALT / 2)];
  for (let r = 1; r < R.length; r++) {
    let ant = -Infinity;
    ys.push(R[r].map((m, j) => {
      const [x, y] = fontes(m, j);
      let c = y == null ? ys[r - 1][x] : (ys[r - 1][x] + ys[r - 1][y]) / 2;
      c = Math.max(c, ant + ALT + 10);
      ant = c;
      return c;
    }));
  }
  const altura = Math.max(...ys.flat()) + ALT / 2 + 8;
  const largura = R.length * LARG + (R.length - 1) * VAO;
  const xCol = (r) => r * (LARG + VAO);
  let linhas = '';
  for (let r = 1; r < R.length; r++) {
    R[r].forEach((m, j) => {
      for (const f of fontes(m, j)) {
        if (f == null) continue;
        const x1 = xCol(r - 1) + LARG, y1 = ys[r - 1][f], x2 = xCol(r), y2 = ys[r][j], xm = x1 + VAO / 2;
        linhas += `<path d="M${x1} ${y1}H${xm}V${y2}H${x2}"/>`;
      }
    });
  }
  let html = `<svg class="ch-linhas" width="${largura}" height="${altura}" aria-hidden="true">${linhas}</svg>`;
  R.forEach((rod, r) => {
    const final = r === R.length - 1;
    html += `<div class="ch-tit" style="left:${xCol(r)}px;width:${LARG}px">${esc(nomeRodada(chave, r))}${final && chave.finalMd3 ? ' <small>melhor de 3</small>' : ''}</div>`;
    rod.forEach((m, i) => {
      html += `<div class="ch-pos" style="left:${xCol(r)}px;top:${ys[r][i] - ALT / 2}px">${partida(m, r, i, final ? 'final' : '')}</div>`;
    });
  });
  return `<div class="chave-livre" style="width:${largura}px;height:${altura}px">${html}</div>`;
}
