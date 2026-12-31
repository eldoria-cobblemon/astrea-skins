// 3D protegido (18/12/2026): pede a skin ao cofre, decifra na memória e monta o grupo do three.
// O site NÃO tem modelo nem textura: cada variante do catálogo só tem o código "cod". Gerador e servidor: projeto do Yure.
const API = ["localhost", "127.0.0.1"].includes(location.hostname) ? "http://localhost:8773" : "https://astrea-cofre.yurebomfim.workers.dev";
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const guardadas = new Map();   // as últimas abertas, pra trocar Normal/Shiny sem pedir de novo

async function busca(cod) {
  const post = (r, c) => fetch(API + r, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c) })
    .then(async x => { if (!x.ok) throw Error((await x.json().catch(() => ({}))).erro || "servidor"); return x; });
  const { passe } = await (await post("/passe", { cod })).json(), alg = { name: "ECDH", namedCurve: "P-256" }, c = crypto.subtle;
  const meu = await c.generateKey(alg, false, ["deriveBits"]);
  const b = await (await post("/skin", { passe, pub: b64(await c.exportKey("raw", meu.publicKey)) })).arrayBuffer();
  const dele = await c.importKey("raw", b.slice(0, 65), alg, false, []);
  const base = await c.importKey("raw", await c.deriveBits({ name: "ECDH", public: dele }, meu.privateKey, 256), "HKDF", false, ["deriveKey"]);
  const k = await c.deriveKey({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(), info: new TextEncoder().encode(passe) }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  return abreCasca(await c.decrypt({ name: "AES-GCM", iv: b.slice(65, 77) }, k, b.slice(77)));
}
export const abreCasca = z => new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();

export function pega(cod) {
  let p = guardadas.get(cod);
  if (!p) { p = busca(cod); p.catch(() => guardadas.delete(cod)); }
  guardadas.delete(cod); guardadas.set(cod, p);
  if (guardadas.size > 8) guardadas.delete(guardadas.keys().next().value);
  return p;
}

// Casca v2 (21/12/2026): o que vai pra placa de vídeo é bagunça (quem grava a placa leva lixo). Aqui, dentro do shader:
// posição = número guardado menos o hash pcg do índice (gl_VertexID) com a chave da skin; textura = blocos 8x8 trocados
// de lugar por s = (a*t + b) mod N. Mesma conta do tools/site_skins/cofre/embaralha.py.
const PCG = `uint cofreH(uint x){ x = x * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; return (x >> 22u) ^ x; }
uniform uint cofreK; uniform vec3 cofreMin; uniform vec3 cofreTam; uniform uvec4 cofreB; uniform uint cofreLinhas;`;
// Skin animada (31/12/2026): cada pedaço tem um número de grupo; a textura cofreA traz as matrizes prontas (3 texels por grupo, 1 linha por quadro).
const ANIM = `uniform highp sampler2D cofreA; uniform vec3 cofreF; attribute float cofreG;
vec3 cofreAnda(vec3 p){ int x = int(cofreG + 0.5) * 3; vec4 q = vec4(p, 1.0); vec3 r;
  for (int i = 0; i < 3; i++) r[i] = dot(mix(texelFetch(cofreA, ivec2(x + i, int(cofreF.x)), 0), texelFetch(cofreA, ivec2(x + i, int(cofreF.y)), 0), cofreF.z), q);
  return r; }`;
// parte = 1: só o que é opaco (tapa o que está atrás) | 2: só o vidro (deixa ver) | 0: tudo junto
function cofreShader(THREE, m, c, anim, parte = 0) {
  m.customProgramCacheKey = () => "cofre" + (anim ? "A" : "") + parte;
  m.onBeforeCompile = s => {
    s.uniforms.cofreK = { value: c.k >>> 0 }; s.uniforms.cofreMin = { value: new THREE.Vector3(...c.min) };
    s.uniforms.cofreTam = { value: new THREE.Vector3(...c.tam) }; s.uniforms.cofreB = { value: new Uint32Array(c.b.slice(0, 4)) };
    s.uniforms.cofreLinhas = { value: c.b[4] >>> 0 };
    if (anim) { s.uniforms.cofreA = anim.tex; s.uniforms.cofreF = anim.f; }
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + PCG + (anim ? "\n" + ANIM : "")).replace("#include <begin_vertex>",
      `uvec3 cofreE = uvec3(position + 0.5); uint cofreI = uint(gl_VertexID) * 3u;
       uvec3 cofreQ = (cofreE - (uvec3(cofreH(cofreI ^ cofreK), cofreH((cofreI + 1u) ^ cofreK), cofreH((cofreI + 2u) ^ cofreK)) & 0xFFFFu)) & 0xFFFFu;
       vec3 transformed = cofreMin + vec3(cofreQ) / 65535.0 * cofreTam;` + (anim ? "\n transformed = cofreAnda(transformed);" : ""));
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\n" + PCG).replace("#include <map_fragment>",
      `#ifdef USE_MAP
       ivec2 cofreS = textureSize(map, 0); ivec2 cofreP = clamp(ivec2(floor(vMapUv * vec2(cofreS))), ivec2(0), cofreS - 1);
       uint cofreBy = uint(cofreP.y) >> 3u;
       if (cofreB.y > 1u && cofreBy < cofreLinhas && uint(cofreP.x) >> 3u < cofreB.x) {
         uint cofreT = cofreBy * cofreB.x + (uint(cofreP.x) >> 3u), cofreD = (cofreB.z * cofreT + cofreB.w) % cofreB.y;
         cofreP = ivec2(int((cofreD % cofreB.x) << 3u) + (cofreP.x & 7), int((cofreD / cofreB.x) << 3u) + (cofreP.y & 7));
       }
       diffuseColor *= texelFetch(map, cofreP, 0);` + ["", "\n if (diffuseColor.a < 0.98) discard;", "\n if (diffuseColor.a >= 0.98) discard;"][parte] + `
       #endif`);
  };
}

const temVidro = ts => ts.some(t => { const d = t.image.data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 10 && d[i] < 250 && ++n > 20) return true; return false; });

// devolve { grupo, caixa, animadas: [{n, fps, troca(quadro)}], aura: {cfg, tex} | null, anim: {clipes, poe(k, s)} | null, solta() }
export function monta(THREE, buf) {
  const nc = new DataView(buf).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, nc)));
  let o = 4 + nc; const uv = new Float32Array(buf, o, c.n * 6); o += c.n * 24;
  const u = new Uint16Array(buf, o, c.n * 9), pos = new Float32Array(c.n * 9); o += c.n * 18; o += (4 - c.n * 18 % 4) % 4;
  const v2 = c.v === 2;   // casca v2: posição e textura chegam embaralhadas e só o shader (cofreShader) desfaz
  for (let i = 0; i < pos.length; i++) pos[i] = v2 ? u[i] : c.min[i % 3] + u[i] / 65535 * c.tam[i % 3];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (!v2) g.computeVertexNormals();
  const soltar = [g], animadas = [], grupo = new THREE.Group();
  const tex = (dados, w, h, pre) => { const t = new THREE.DataTexture(dados, w, h); t.colorSpace = THREE.SRGBColorSpace; t.premultiplyAlpha = pre; t.needsUpdate = true; soltar.push(t); return t; };
  let anim = null;
  if (c.anim) {   // fica no fim do arquivo: diferenças entre quadros (int16) + grupo de cada triângulo
    const a = c.anim, col = a.g * 12, ini = buf.byteLength - c.n - col * a.q * 2, d = new Int16Array(buf.slice(ini, ini + col * a.q * 2)), m = new Float32Array(d.length);
    for (let i = 0; i < d.length; i++) { if (i >= col) d[i] += d[i - col]; m[i] = d[i] / 32767 * (i % 4 === 3 ? a.et : a.er); }
    const t = new THREE.DataTexture(m, a.g * 3, a.q, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; soltar.push(t);
    const gr = new Uint8Array(buf, buf.byteLength - c.n, c.n), gv = new Float32Array(c.n * 3); for (let i = 0; i < gv.length; i++) gv[i] = gr[i / 3 | 0];
    g.setAttribute("cofreG", new THREE.BufferAttribute(gv, 1));
    anim = { tex: { value: t }, f: { value: new THREE.Vector3() }, fps: a.fps, clipes: a.clipes };
    anim.poe = (k, s) => {   // clipe k no segundo s; devolve false quando a ação acabou
      const l = a.clipes[k], u = l.n - 1, q = l.laco ? s * a.fps % u : Math.min(s * a.fps, u), b = Math.min(q | 0, u - 1);
      anim.f.value.set(l.i + b, l.i + b + 1, q - b); return l.laco || s * a.fps < u + (l.fim ? 1.5 * a.fps : 0);
    };
    anim.poe(0, 0);
  }
  // o jogo só desenha a frente de cada face (CULL do Cobblemon): sem isso o avesso das placas finas vaza (saia da Froslass, aquário do Chandelure)
  const lado = c.frente ? THREE.FrontSide : THREE.DoubleSide;
  for (const k of c.camadas) {
    const ts = []; for (let i = 0; i < k.n; i++) { ts.push(tex(new Uint8Array(buf, o, c.w * c.h * 4), c.w, c.h, k.acesa)); o += c.w * c.h * 4; }
    // a camada acesa só clareia, nunca escurece: fica o mais claro dos dois (MaxEquation), com o alpha já embutido na cor
    const m = k.acesa ? new THREE.MeshBasicMaterial({ map: ts[0], transparent: true, depthWrite: false, side: lado,
        blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
      : new THREE.MeshLambertMaterial({ map: ts[0], transparent: true, alphaTest: 0.04, side: lado, flatShading: v2 });
    // vidro (31/12/2026): desenhado depois do que é opaco e sem tapar, senão some o que está dentro (rosto do Gengar)
    const vidro = v2 && c.anim && !k.acesa && temVidro(ts), ms = vidro ? [m, m.clone()] : [m];
    ms.forEach((q, i) => {
      if (v2) cofreShader(THREE, q, c, anim, vidro ? i + 1 : 0); if (i) q.side = THREE.DoubleSide;
      if (i) q.depthWrite = false;
      const mesh = new THREE.Mesh(g, q); mesh.renderOrder = k.acesa ? 1 : i * 2; grupo.add(mesh); soltar.push(q);
      if (v2) mesh.frustumCulled = false;   // a caixa da geometria embaralhada não é a da skin
    });
    if (k.n > 1 && k.fps) animadas.push({ n: k.n, fps: k.fps, troca: f => { for (const q of ms) q.map = ts[f]; } });
  }
  let aura = null;
  if (c.aura) {
    const { w, h } = c.aura, de = new Uint8Array(buf, o, w * h * 4), pra = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) pra.set(de.subarray(y * w * 4, (y + 1) * w * 4), (h - 1 - y) * w * 4);
    aura = { cfg: c.aura, tex: tex(pra, w, h, false) };
  }
  return { grupo, caixa: c.caixa, animadas, aura, anim, solta: () => soltar.forEach(x => x.dispose()) };
}
