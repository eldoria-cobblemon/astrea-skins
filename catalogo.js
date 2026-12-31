let THREE, OrbitControls, pega, monta;
async function motor() {
  if (THREE) return;
  const [t, o, c] = await Promise.all([import("three"), import("./lib/three-0.160.0/OrbitControls.js"), import("./cofre.js?v=4")]);
  OrbitControls = o.OrbitControls; pega = c.pega; monta = c.monta; THREE = t;
}

const CATS = [
  { id: "loja", nome: "Loja de Skins", i: "bola", sub: "Compradas com Éter no Mercado. A vitrine troca todo dia às 21h, e cada versão tem seu preço: normal, shiny e prismática." },
  { id: "submersos", nome: "Submersos", i: "ancora", titulo: "Temporada 2: Submersos", sub: "As skins do fundo do mar da Temporada 2. Abra uma skin pra ver as animações próprias dela." },
  { id: "armadura", nome: "Armaduras", i: "escudo", sub: "Skins de armadura pro /armario: trocam o visual do que você está vestindo." },
  { id: "arma", nome: "Armas", i: "espadas", sub: "Skins de arma valem pra toda arma da mesma classe: compre uma vez e use em todas." },
  { id: "asa", nome: "Asas", i: "asas", sub: "Asas animadas pro slot Costas do /armario." },
  { id: "cosmetico", nome: "Cosméticos", i: "chapeu", sub: "Chapéus, coroas, auréolas, símbolos e asinhas de borboleta pro /armario." },
  { id: "pesca", nome: "Pescaria", i: "peixe", sub: "Pokémon que só aparecem com skin na vara. Cada um tem seu lugar de pesca." },
  { id: "natureza", nome: "Natureza", i: "arvore", sub: "Skins que nascem soltas pelo mundo, em lugares certos. Explore pra encontrar." },
  { id: "historia", nome: "Histórias", i: "livro", sub: "Termine uma história de Astrea e o Pokémon vem com a skin." },
  { id: "boss", nome: "Boss", i: "caveira", sub: "Vença o chefe no evento e o Pokémon vem com a skin." },
  { id: "emissario", nome: "Emissários", i: "chama", sub: "O visual dos chefes da Temporada 1, Luz contra Trevas, espalhados pelo mapa." },
  { id: "topdonator", nome: "Top Donator", i: "trofeu", sub: "Prêmio exclusivo dos maiores apoiadores do servidor." },
  // eventos: oculto por enquanto
];
const NOME_VAR = { normal: "Normal", shiny: "Shiny", prismatica: "Prismática" };
// 3D só pelo cofre. Nunca guardar modelo nem textura neste repositório.
const SO_FOTO = new Set(["asa"]);
const soFoto = x => SO_FOTO.has(x.categoria) || !!x.soFoto || !((x.variantes || [x])[0] || {}).cod;
const NOME_FORMA = { mega: "Mega", mega_x: "Mega X", mega_y: "Mega Y", mega_z: "Mega Z", primal: "Primal", gmax: "Gigamax", dormindo: "Dormindo", female: "Fêmea", furia: "Fúria", furia_female: "Fúria fêmea", crowned: "Coroado" };
const nomeForma = f => NOME_FORMA[f] || f;
const fmt = n => n == null ? "" : n.toLocaleString("pt-BR");
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sem = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const ico = n => `<svg class="i" aria-hidden="true"><use href="img/ui/icones.svg#${n}"/></svg>`;
const eter = `<img class="et" src="img/eter.png" alt="Éter">`;
const $ = id => document.getElementById(id);
const megas = x => (x.formas || []).some(f => f.forma.startsWith("mega") || f.forma === "primal");
const catDe = x => CATS.find(c => c.id === x.categoria);
const ABAS = [
  { id: "pokemon", nome: "Pokémon", i: "bola", cats: ["loja", "submersos", "pesca", "natureza", "historia", "emissario", "boss", "topdonator"] },
  { id: "armaduras", nome: "Armaduras", i: "cabide", cats: ["armadura"] },
  { id: "vestiveis", nome: "Vestíveis", i: "chapeu", cats: ["asa", "cosmetico"] },
  { id: "armas", nome: "Armas", i: "espadas", cats: ["arma"] },
];
const CLASSES = ["Espada", "Montante", "Lança", "Arco", "Adaga", "Cajado", "Manopla", "Machado", "Martelo", "Foice", "Escudo", "Lira"];
let DADOS = [], aba = ABAS[0], tipo = "", LISTA = [];

function origem(x) {
  const d = x.detalhe || "";
  let m;
  if ((m = d.match(/^Fisgada (?:em|na|no) (.+)/))) return m[1];
  if ((m = d.match(/^Aparece na natureza: ([^(]+)/))) return m[1].trim();
  if ((m = d.match(/história (.+?) \(/))) return m[1];
  if (/^Asas do Natal/.test(d)) return "Natal de Astrea";
  return { submersos: "Temporada 2", emissario: "Temporada 1", boss: "Chefe de evento", topdonator: "Top Donator" }[x.categoria] || "Eventos";
}
const nivel = x => ((x.detalhe || "").match(/nível [\d-]+/) || [""])[0];
const preco = x => Math.min(...(x.variantes || [x]).map(v => v.preco ?? Infinity));

function ordenar(l) {
  const o = $("ordem").value, p = x => preco(x) === Infinity ? -1 : preco(x);
  l = [...l];
  if (o === "barato") l.sort((a, b) => preco(a) - preco(b) || 0);
  else if (o === "caro") l.sort((a, b) => p(b) - p(a));
  else if (o === "novos") l.sort((a, b) => (b.add || "").localeCompare(a.add || ""));
  else if (o === "az") l.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return l;
}


function tipos(a) {
  if (a.id === "armas") return CLASSES.map(n => ({ id: sem(n), nome: n === "Lira" ? "Alaúdes" : n + (n === "Arco" || !/[lr]$/.test(n) ? "s" : ""), f: x => x.serve && sem(x.serve.armas).includes(sem(n)) }));
  if (a.id === "armaduras") return [{ id: "mercado", nome: "No Mercado", f: x => x.preco != null }, { id: "conquista", nome: "Conquistas e eventos", f: x => x.preco == null }];
  return a.cats.map(id => ({ id, nome: CATS.find(c => c.id === id).nome, f: x => x.categoria === id }));
}
function finos(l) {
  const r = [["Lendários e míticos", x => x.lendario], ["Com Mega", megas]], por = f => [...new Set(l.map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (tipo === "loja") r.push(...por(x => (x.detalhe.match(/Coleção ([^:.,]+)/) || [])[1]).map(n => ["Coleção " + n, x => x.detalhe.includes("Coleção " + n)]));
  if (["pesca", "natureza", "historia", "asa"].includes(tipo)) r.push(...por(x => x.preco != null ? "" : origem(x)).map(n => [n, x => x.preco == null && origem(x) === n]));
  return r.filter(([, f]) => { const n = l.filter(f).length; return n && n < l.length; });
}
const doTipo = a => { const t = tipos(a).find(t => t.id === tipo), l = DADOS.filter(x => a.cats.includes(x.categoria)); return t ? l.filter(t.f) : l; };

function card(x) {
  const p = preco(x);
  return `<button class="skin${x.lendario ? " ouro" : ""}${x === atual ? " ativa" : ""}" data-id="${esc(x.id)}"><span class="foto"><img loading="lazy" decoding="async" src="${esc(x.foto)}" alt=""></span><b>${esc(x.nome)}</b><small>${p < Infinity ? eter + fmt(p) : esc(origem(x))}</small></button>`;
}
let vigia = null;
function encher(grade, l) {
  let n = 0; const fim = document.createElement("i"); grade.after(fim);
  fim._mais = () => { grade.insertAdjacentHTML("beforeend", l.slice(n, n += 40).map(card).join("")); if (n >= l.length) { vigia.unobserve(fim); fim.remove(); } };
  fim._mais(); if (n < l.length) vigia.observe(fim);
}
function desenhar(manter) {
  const q = sem($("busca").value.trim()), rolo = $("grades"); vigia.disconnect(); $("rolo").scrollTop = 0;
  const acha = x => sem(`${x.nome} ${x.especie || ""} ${(x.variantes || []).map(v => v.nome).join(" ")} ${(x.formas || []).map(f => nomeForma(f.forma)).join(" ")} ${x.aspecto || ""} ${origem(x)} ${((x.detalhe || "").match(/Coleção [^:.,]+/) || [""])[0]}`).includes(q);
  $("abas").innerHTML = ABAS.map(a => `<a class="aba${!q && a === aba ? " ativa" : ""}" href="#${a.id}">${ico(a.i)}${a.nome}</a>`).join("");
  $("tipos").innerHTML = q ? "" : [{ id: "", nome: "Todos" }, ...tipos(aba)].map(t => `<a class="tipo${t.id === tipo ? " ativo" : ""}" href="#${t.id ? (aba.cats.includes(t.id) ? "" : aba.id + "/") + t.id : aba.id}">${t.nome}</a>`).join("");
  $("tipos").hidden = !!q;
  let grupos;
  if (q) grupos = CATS.map(c => [c.nome, ordenar(DADOS.filter(x => x.categoria === c.id && acha(x)))]).filter(g => g[1].length);
  else {
    const l = doTipo(aba), fs = finos(l), F = $("fino");
    if (!manter) F.innerHTML = `<option value="">Mostrar tudo</option>` + fs.map((f, i) => `<option value="${i}">${esc(f[0])}</option>`).join("");
    F.hidden = !fs.length; const f = fs[F.value]; grupos = [["", ordenar(f && F.value !== "" ? l.filter(f[1]) : l)]];
  }
  if (q) $("fino").hidden = true;
  LISTA = grupos.flatMap(g => g[1]);
  $("quantas").textContent = `${LISTA.length} ${LISTA.length === 1 ? "skin" : "skins"}`;
  rolo.innerHTML = LISTA.length ? grupos.map(([n]) => (n ? `<h2 class="grupo">${n}</h2>` : "") + `<div class="grade"></div>`).join("") : `<p class="vazio">Nenhuma skin com esse nome.</p>`;
  rolo.querySelectorAll(".grade").forEach((g, i) => encher(g, grupos[i][1]));
}

function mostraNaLista(x) {
  let b; const q = () => [...$("rolo").querySelectorAll(".skin")].find(b => b.dataset.id === x.id), fim = $("grades").querySelector(":scope > i");
  while (!(b = q()) && fim?.isConnected) fim._mais();
  b?.scrollIntoView({ block: "center" });
}
// #loja, #armas/lanca, #absol_rpg
function rota() {
  const h = decodeURIComponent(location.hash.slice(1)), x = DADOS.find(x => x.id === h), [p, s] = h.split("/");
  if (x) { if (!LISTA.includes(x)) { aba = ABAS.find(a => a.cats.includes(x.categoria)); tipo = aba.cats.length > 1 ? x.categoria : ""; $("busca").value = ""; desenhar(); } abrir(x, true); return mostraNaLista(x); }
  const c = ABAS.find(a => a.id === p) || ABAS.find(a => a.cats.includes(p)) || ABAS[0];
  aba = c; tipo = s || (c.id !== p && c.cats.length > 1 && c.cats.includes(p) ? p : ""); $("busca").value = "";
  desenhar(); if (LISTA[0]) abrir(LISTA[0], false); document.querySelector(".tipo.ativo")?.scrollIntoView({ block: "nearest", inline: "center" });
}
async function iniciar() {
  DADOS = (await (await fetch("dados/catalogo.json", { cache: "no-cache" })).json()).itens.filter(x => catDe(x) && !x.misterio);
  DADOS.sort((a, b) => (b.add || "").localeCompare(a.add || ""));
  const celular = matchMedia("(max-width: 900px) and (orientation: portrait), (max-height: 520px)");
  vigia = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target._mais()), { root: $("rolo"), rootMargin: "700px" });
  const poe = () => celular.matches ? $("rolo").prepend($("barra")) : $("rolo").before($("barra")); poe(); celular.addEventListener("change", poe);
  let espera; $("busca").addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(() => { desenhar(); if (LISTA[0] && !celular.matches) abrir(LISTA[0], false); }, 140); });
  $("ordem").addEventListener("change", () => desenhar(true)); $("fino").addEventListener("change", () => desenhar(true));
  $("rolo").addEventListener("click", e => { const s = e.target.closest("[data-id]"); if (s) { history.replaceState(null, "", "#" + encodeURIComponent(s.dataset.id)); abrir(DADOS.find(x => x.id === s.dataset.id), true); } });
  addEventListener("keydown", e => { if (e.target.matches("input, select") || !["ArrowLeft", "ArrowRight"].includes(e.key) || !LISTA.length) return; const x = LISTA[(LISTA.indexOf(atual) + (e.key === "ArrowLeft" ? -1 : 1) + LISTA.length) % LISTA.length]; history.replaceState(null, "", "#" + encodeURIComponent(x.id)); abrir(x, true); mostraNaLista(x); });
  addEventListener("hashchange", rota); rota(); document.body.classList.add("pronta");
}

let renderer, scene, camera, controls, grupo, raf = 0, girando = true, atual = null, animadas = [], chao = null;
let aura = null, tAnt = 0, anim = null, clipe = 0, tClipe = 0;

/* névoa/aura de partículas (imita a partícula Snowstorm da skin no jogo). Campo "aura" no item do catálogo:
   {tex, quadros, centro:[x,y,z] (px do modelo), caixa:[hx,hy,hz] (blocos), taxa, max, tam:[min,max] (blocos), cores:[[pos,"#rrggbbaa"],...]} */
function criaAura(cfg, base) {
  const g = new THREE.Group(), vivas = [], n = cfg.quadros || 1;
  const mapas = [...Array(n)].map((_, k) => { const c = base.clone(); c.repeat.set(1 / n, 1); c.offset.set(k / n, 0); c.needsUpdate = true; return c; });
  const cores = (cfg.cores || [[0, "#ffffff00"], [0.15, "#ffffffff"], [1, "#ffffff00"]]).map(([p, h]) =>
    [p, new THREE.Color("#" + h.slice(1, 7)), parseInt(h.slice(7, 9) || "ff", 16) / 255]);
  const cor = (f, alvo) => {
    let i = 0; while (i < cores.length - 2 && f > cores[i + 1][0]) i++;
    const [p0, c0, a0] = cores[i], [p1, c1, a1] = cores[i + 1], k = Math.min(1, Math.max(0, (f - p0) / ((p1 - p0) || 1)));
    alvo.color.copy(c0).lerp(c1, k); alvo.opacity = a0 + (a1 - a0) * k;
  };
  const c = cfg.centro || [0, 0, 0], ctr = new THREE.Vector3(-c[0] / 16, c[1] / 16, c[2] / 16), cx = cfg.caixa || [0.3, 0.3, 0.3];
  const tam = cfg.tam || [0.1, 0.14], max = cfg.max || 24, taxa = cfg.taxa || 8;
  let acc = 0;
  const nasce = () => {
    const m = new THREE.SpriteMaterial({ map: mapas[Math.floor(Math.random() * n)], transparent: true, depthWrite: false, rotation: Math.random() * 6.28 });
    const s = new THREE.Sprite(m), d = new THREE.Vector3((Math.random() * 2 - 1) * cx[0], (Math.random() * 2 - 1) * cx[1], (Math.random() * 2 - 1) * cx[2]);
    s.position.copy(ctr).add(d); const z = Math.random() > 0.6 ? tam[1] : tam[0]; s.scale.set(z, z, 1);
    const v = d.lengthSq() > 1e-6 ? d.clone().normalize().multiplyScalar(cfg.vel || 0.12) : new THREE.Vector3(0, cfg.vel || 0.12, 0);
    const p = { s, v, idade: 0, vida: 1.6 + Math.random() * 0.8, giro: (Math.random() * 2 - 1) * 1.05, fase: Math.random() * 6.28 };
    cor(0, m); g.add(s); vivas.push(p);
  };
  return { g, passo(dt) {
    acc += dt * taxa;
    while (acc >= 1) { acc -= 1; if (vivas.length < max) nasce(); }
    for (let i = vivas.length - 1; i >= 0; i--) {
      const p = vivas[i]; p.idade += dt;
      if (p.idade >= p.vida) { g.remove(p.s); p.s.material.dispose(); vivas.splice(i, 1); continue; }
      const ax = Math.sin(p.idade * 2.4 + p.fase) * 0.25, az = Math.cos(p.idade * 2.1 + p.fase) * 0.25;
      p.v.x += (ax - 1.2 * p.v.x) * dt; p.v.y += ((cfg.sobe || 0.22) - 1.2 * p.v.y) * dt; p.v.z += (az - 1.2 * p.v.z) * dt;
      p.s.position.addScaledVector(p.v, dt); p.s.material.rotation += p.giro * dt;
      cor(p.idade / p.vida, p.s.material);
    }
  } };
}
let solta = null, pedido = 0;


function prepara3D() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  $("cena").append(renderer.domElement);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 1, 0.01, 200);
  scene.add(new THREE.HemisphereLight(0xfff6ff, 0x3a2a55, 2.1));
  const sol = new THREE.DirectionalLight(0xffffff, 1.5); sol.position.set(-2, 4, -3); scene.add(sol);
  const contra = new THREE.DirectionalLight(0x9fd8ff, 0.6); contra.position.set(3, 1, 2); scene.add(contra);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
  controls.autoRotate = true; controls.autoRotateSpeed = 2.2;
  controls.addEventListener("start", () => { if (girando) alternaGiro(); });
  new ResizeObserver(ajusta).observe($("cena"));
}

function ajusta() {
  const w = $("cena").clientWidth, h = $("cena").clientHeight;
  if (!w || !h || !renderer) return;
  renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
}
function loop(t) {
  raf = requestAnimationFrame(loop);
  const dt = tAnt ? Math.min(0.05, (t - tAnt) / 1000) : 0; tAnt = t;
  if (aura) aura.passo(dt);
  if (anim && !anim.poe(clipe, tClipe += dt)) tocar(0);
  for (const a of animadas) a.troca(Math.floor(t / 1000 * a.fps) % a.n);
  controls.update(); renderer.render(scene, camera);
}
const para = () => { cancelAnimationFrame(raf); raf = 0; };

function poeChao(s) {
  if (!chao) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,240,206,.85)"); r.addColorStop(.5, "rgba(255,217,160,.38)"); r.addColorStop(1, "rgba(255,217,160,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    chao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide })); chao.rotation.x = -Math.PI / 2; chao.renderOrder = -1; scene.add(chao);
  }
  chao.scale.setScalar(Math.min(Math.max(Math.hypot(s.x, s.z) * 1.15, s.y * .7), Math.max(s.x, s.y, s.z) * 1.35)); chao.position.y = -s.y / 2 - Math.max(s.x, s.y, s.z) * .004;
}
function enquadra(primeira) {
  const [mn, mx] = grupo.userData.caixa.map(v => new THREE.Vector3(...v)), box = new THREE.Box3(mn, mx), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  grupo.position.copy(c).negate(); poeChao(s);
  const larg = Math.hypot(s.x, s.z) * .5, tg = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), d = Math.max(s.y * .5 * 1.42 / tg, larg * .98 / (tg * camera.aspect)) + larg * .3;
  if (primeira) camera.position.set(-d * .42, d * .2, -d * .88); else camera.position.setLength(d);
  controls.target.set(0, -s.y / 2 + 2 * d * tg * .27, 0); controls.minDistance = d * .3; controls.maxDistance = d * 2; controls.update();
  camera.near = d * .02; camera.far = d * 6; camera.updateProjectionMatrix();
}
function tocar(k) { clipe = k; tClipe = 0; $("v-anims").querySelectorAll("button").forEach((b, i) => b.classList.toggle("ativo", i === k)); }
function botoesAnim() {
  const l = anim ? anim.clipes : [], de = clipe && l.findIndex(c => c.nome === $("v-anims").dataset.nome);
  $("v-anims").hidden = l.length < 2;
  $("v-anims").innerHTML = l.length < 2 ? "" : `<h2>Animações</h2><div class="opcoes">` + l.map(c => `<button class="op">${esc(c.nome)}</button>`).join("") + "</div>";
  $("v-anims").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => { $("v-anims").dataset.nome = l[i].nome; tocar(i); }));
  tocar(Math.max(0, de));
}
function limpa() { document.body.classList.remove("com3d"); para(); if (grupo) { scene.remove(grupo); solta(); } grupo = null; animadas = []; aura = null; anim = null; clipe = 0; botoesAnim(); $("gira").hidden = true; }

async function mostrar(x, v, primeira, em3d) {
  const meu = ++pedido;
  if (!grupo || primeira) { limpa(); $("v-foto").src = v?.foto || x.foto; $("v-foto").alt = x.nome; }
  $("b-3d").disabled = false; $("b-3d").lastChild.textContent = "Ver em 3D"; $("b-3d").hidden = soFoto(x) || !!grupo; $("gira").hidden = !grupo && $("b-3d").hidden;
  if (soFoto(x)) { $("v-foto").src = v?.foto || x.foto; return; }
  if (!em3d && !grupo) return;
  const carga = $("b-3d"); if (!grupo) { carga.hidden = false; carga.disabled = true; carga.lastChild.textContent = "Carregando"; $("gira").hidden = false; }
  try {
    await motor(); if (atual !== x || meu !== pedido) return;
    prepara3D();
    const m = monta(THREE, await pega((v || x).cod));
    if (atual !== x || meu !== pedido) return m.solta();
    if (grupo) { scene.remove(grupo); solta(); }
    grupo = m.grupo; solta = m.solta; animadas = m.animadas; anim = m.anim; botoesAnim(); grupo.userData.caixa = m.caixa; scene.add(grupo);
    document.body.classList.add("com3d"); ajusta(); enquadra(primeira);
    aura = null; if (m.aura) { aura = criaAura(m.aura.cfg, m.aura.tex); grupo.add(aura.g); for (let i = 0; i < 40; i++) aura.passo(0.05); }
    $("gira").hidden = false; $("b-3d").hidden = true; $("b-girar").hidden = false; if (!raf) { tAnt = 0; raf = requestAnimationFrame(loop); }
  } catch (e) { if (atual === x && meu === pedido) { limpa(); $("b-3d").hidden = true; $("gira").hidden = false;  $("v-foto").src = v?.foto || x.foto; } }
}

function abrir(x, em3d) {
  if (atual === x && (grupo || !em3d)) return;
  const nova = atual !== x; atual = x; $("b-girar").hidden = true;
  $("rolo").querySelectorAll(".skin").forEach(b => b.classList.toggle("ativa", b.dataset.id === x.id));
  const vs = x.variantes || [], formas = [{ forma: null, variantes: vs }, ...(x.formas || [])], p = v => v != null ? `<span>${eter}${fmt(v)}</span>` : "";
  let fi = 0, tp = vs[0]?.tipo;
  $("v-vars").innerHTML = vs.map(v => `<button class="versao" data-t="${v.tipo}" aria-label="${NOME_VAR[v.tipo]}"><img src="${esc(v.foto || x.foto)}" alt=""><i>${NOME_VAR[v.tipo]}</i>${p(v.preco)}</button>`).join("") || (x.preco != null ? `<div class="versao"><i>Preço</i>${p(x.preco)}</div>` : "");
  $("v-formas").hidden = formas.length < 2;
  $("v-formas").innerHTML = `<h2>Formas</h2><div class="opcoes">` + formas.map(f => `<button class="op">${f.forma ? esc(nomeForma(f.forma)) : esc(x.formaBase || "Normal")}</button>`).join("") + "</div>";
  $("v-de").textContent = [x.pokemon ? x.especie : catDe(x).nome.replace(/s$/, ""), x.lendario ? "Lendário" : x.pokemon ? catDe(x).nome : ""].filter(Boolean).join(" · ");
  $("v-onde").innerHTML = `<h2>Como conseguir</h2><p>${esc(x.detalhe)}</p>` + (x.serve ? `<br><h2>Serve em</h2><p>${esc(x.serve.armas)}</p>` : "");
  const atualiza = () => {
    const f = formas[fi], v = f.variantes.find(o => o.tipo === tp) || f.variantes[0], base = vs.find(o => o.tipo === tp) || vs[0];
    $("v-nome").textContent = (base ? base.nome : x.nome) + (f.forma ? " · " + nomeForma(f.forma) : "");
    $("v-vars").querySelectorAll("button").forEach(b => { b.classList.toggle("ativa", b.dataset.t === v?.tipo); b.disabled = !f.variantes.some(o => o.tipo === b.dataset.t); });
    $("v-formas").querySelectorAll("button").forEach((b, i) => b.classList.toggle("ativo", i === fi));
    return v;
  };
  $("v-formas").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => { fi = i; mostrar(x, atualiza(), false, true); }));
  $("v-vars").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { tp = b.dataset.t; mostrar(x, atualiza(), false, true); }));
  $("b-3d").onclick = () => mostrar(x, atualiza(), true, true);
  mostrar(x, atualiza(), true, em3d);
}

function alternaGiro() { girando = !girando; controls.autoRotate = girando; $("b-girar").innerHTML = ico(girando ? "pausa" : "girar") + `<span>${girando ? "Pausar" : "Girar"}</span>`; }
$("b-girar").addEventListener("click", alternaGiro);
$("b-mais").addEventListener("click", () => { const a = document.body.classList.toggle("aberta"); $("b-mais").innerHTML = ico(a ? "fechar" : "mais") + "<span>Detalhes</span>"; requestAnimationFrame(() => { if (grupo) { ajusta(); enquadra(true); } }); });
$("b-elo").addEventListener("click", async () => { try { await navigator.clipboard.writeText(location.href.split("#")[0] + "#" + encodeURIComponent(atual.id)); $("b-elo").lastChild.textContent = "Link copiado"; setTimeout(() => $("b-elo").lastChild.textContent = "Copiar link", 1800); } catch {} });
document.addEventListener("visibilitychange", () => { if (document.hidden) para(); else if (grupo && !raf) { tAnt = 0; raf = requestAnimationFrame(loop); } });

iniciar().catch(() => { $("grades").innerHTML = `<p class="vazio">O catálogo não carregou. Atualize a página.</p>`; });
