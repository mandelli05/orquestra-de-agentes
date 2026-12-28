/* Orquestra de Agentes · núcleo
   Matemática, eventos, peças de geometria e o material comum da cena.
   Tudo fica em window.ORQ; cada arquivo pendura ali a sua parte. */
(function () {
  'use strict';
  var ORQ = window.ORQ = window.ORQ || {};
  var T = window.THREE;

  /* ---------- eventos ---------- */
  var ouvintes = {};
  ORQ.em = function (nome, fn) {
    (ouvintes[nome] = ouvintes[nome] || []).push(fn);
    return function () { ouvintes[nome] = ouvintes[nome].filter(function (f) { return f !== fn; }); };
  };
  ORQ.emite = function (nome, dado) {
    (ouvintes[nome] || []).forEach(function (fn) {
      try { fn(dado || {}); } catch (e) { console.error('evento ' + nome, e); }
    });
  };

  /* ---------- números ---------- */
  var M = ORQ.m = {
    TAU: Math.PI * 2,
    limita: function (v, a, b) { return v < a ? a : v > b ? b : v; },
    mistura: function (a, b, k) { return a + (b - a) * k; },
    /* de 0 a 1 entre a e b, já com curva suave */
    suave: function (a, b, v) { var k = M.limita((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); },
    faixa: function (v, a, b, c, d) { return c + (d - c) * M.limita((v - a) / (b - a), 0, 1); },
    /* aproxima "atual" de "alvo" sem depender da taxa de quadros; ritmo ~ quantas vezes por segundo */
    segue: function (atual, alvo, ritmo, dt) { return alvo + (atual - alvo) * Math.exp(-ritmo * dt); },
    segueV: function (v, alvo, ritmo, dt) { var k = 1 - Math.exp(-ritmo * dt); v.x += (alvo.x - v.x) * k; v.y += (alvo.y - v.y) * k; v.z += (alvo.z - v.z) * k; return v; },
    fract: function (v) { return v - Math.floor(v); }
  };

  ORQ.curva = {
    entra: function (k) { return k * k * k; },
    sai: function (k) { return 1 - Math.pow(1 - k, 3); },
    vaivem: function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
    expo: function (k) { return k >= 1 ? 1 : 1 - Math.pow(2, -10 * k); },
    passa: function (k) { var c = 1.70158; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); },
    elastica: function (k) { return k <= 0 ? 0 : k >= 1 ? 1 : Math.pow(2, -10 * k) * Math.sin((k * 10 - .75) * 2.0944) + 1; }
  };

  /* mola: valor que passa um pouco do ponto e assenta (peso e vida nos movimentos) */
  ORQ.Mola = function (valor, rigidez, atrito) {
    this.v = valor || 0; this.alvo = this.v; this.vel = 0;
    this.k = rigidez || 120; this.c = atrito || 14;
  };
  ORQ.Mola.prototype.passo = function (dt) {
    var n = Math.max(1, Math.ceil(dt / .012)), h = dt / n;
    for (var i = 0; i < n; i++) {
      this.vel += ((this.alvo - this.v) * this.k - this.vel * this.c) * h;
      this.v += this.vel * h;
    }
    return this.v;
  };
  ORQ.Mola.prototype.chuta = function (f) { this.vel += f; };

  /* sorteio com semente: a cena sai igual toda vez (e o vídeo também) */
  ORQ.sorteio = function (semente) {
    var a = semente >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  /* ruído suave em 1D, de -1 a 1 */
  ORQ.ruido = function (x, semente) {
    var s = (semente || 0) * 57.31, i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    function h(n) { var v = Math.sin((n + s) * 127.1) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }
    return h(i) + (h(i + 1) - h(i)) * u;
  };

  /* ---------- geometria ---------- */
  /* Peça = geometria + cor + rugosidade + metal + brilho próprio. Várias peças viram uma malha só. */
  var corTmp = new T.Color(), nTmp = new T.Matrix3(), vTmp = new T.Vector3();

  ORQ.matriz = function (x, y, z, rx, ry, rz, sx, sy, sz) {
    var m = new T.Matrix4();
    if (sx === undefined) sx = 1;
    m.compose(new T.Vector3(x || 0, y || 0, z || 0),
      new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)),
      new T.Vector3(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz));
    return m;
  };

  /* peca(geo, { cor:'#hex', rug:.6, met:0, brilho:0, em: matriz }) */
  ORQ.peca = function (geo, o) { return { geo: geo, o: o || {} }; };

  ORQ.junta = function (pecas) {
    var nV = 0, nI = 0, i;
    pecas = pecas.filter(Boolean);
    pecas.forEach(function (p) {
      nV += p.geo.attributes.position.count;
      nI += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count;
    });
    var pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), cor = new Float32Array(nV * 3),
      mat = new Float32Array(nV * 3), uv = new Float32Array(nV * 2),
      idx = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI), v0 = 0, i0 = 0;
    pecas.forEach(function (p) {
      var g = p.geo, o = p.o, a = g.attributes, n = a.position.count, m = o.em;
      if (m) nTmp.getNormalMatrix(m);
      corTmp.set(o.cor === undefined ? '#ffffff' : o.cor);
      for (i = 0; i < n; i++) {
        vTmp.fromBufferAttribute(a.position, i); if (m) vTmp.applyMatrix4(m);
        pos[(v0 + i) * 3] = vTmp.x; pos[(v0 + i) * 3 + 1] = vTmp.y; pos[(v0 + i) * 3 + 2] = vTmp.z;
        vTmp.fromBufferAttribute(a.normal, i); if (m) vTmp.applyMatrix3(nTmp).normalize();
        nor[(v0 + i) * 3] = vTmp.x; nor[(v0 + i) * 3 + 1] = vTmp.y; nor[(v0 + i) * 3 + 2] = vTmp.z;
        if (a.color && !o.cor) { cor[(v0 + i) * 3] = a.color.getX(i); cor[(v0 + i) * 3 + 1] = a.color.getY(i); cor[(v0 + i) * 3 + 2] = a.color.getZ(i); }
        else { cor[(v0 + i) * 3] = corTmp.r; cor[(v0 + i) * 3 + 1] = corTmp.g; cor[(v0 + i) * 3 + 2] = corTmp.b; }
        mat[(v0 + i) * 3] = o.rug === undefined ? .6 : o.rug;
        mat[(v0 + i) * 3 + 1] = o.met || 0;
        mat[(v0 + i) * 3 + 2] = o.brilho || 0;
        if (a.uv) { uv[(v0 + i) * 2] = a.uv.getX(i); uv[(v0 + i) * 2 + 1] = a.uv.getY(i); }
      }
      if (g.index) { for (i = 0; i < g.index.count; i++) idx[i0 + i] = v0 + g.index.getX(i); i0 += g.index.count; }
      else { for (i = 0; i < n; i++) idx[i0 + i] = v0 + i; i0 += n; }
      v0 += n;
    });
    var r = new T.BufferGeometry();
    r.setAttribute('position', new T.BufferAttribute(pos, 3));
    r.setAttribute('normal', new T.BufferAttribute(nor, 3));
    r.setAttribute('uv', new T.BufferAttribute(uv, 2));
    r.setAttribute('color', new T.BufferAttribute(cor, 3));
    r.setAttribute('aMat', new T.BufferAttribute(mat, 3));
    r.setIndex(new T.BufferAttribute(idx, 1));
    return r;
  };

  /* caixa de cantos redondos (r = raio do canto, s = divisões do canto) */
  ORQ.caixa = function (l, a, p, r, s) {
    s = s || 3; r = Math.min(r, l / 2, a / 2, p / 2);
    var n = s * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n), q = g.attributes.position, no = g.attributes.normal,
      v = new T.Vector3(), c = new T.Vector3(), hx = l / 2 - r, hy = a / 2 - r, hz = p / 2 - r;
    function eixo(t, h) { /* metade das divisões vira canto, a outra metade fica reta */
      var k = Math.round((t + .5) * n), e = k <= s ? -1 : 1, i = k <= s ? s - k : k - s - 1;
      var ang = (i / s) * Math.PI / 4;
      return { c: e * h, d: e * Math.tan(ang) };
    }
    for (var i = 0; i < q.count; i++) {
      v.fromBufferAttribute(q, i);
      var ex = eixo(v.x, hx), ey = eixo(v.y, hy), ez = eixo(v.z, hz);
      c.set(Math.abs(v.x) > .499 ? Math.sign(v.x) : ex.d, Math.abs(v.y) > .499 ? Math.sign(v.y) : ey.d, Math.abs(v.z) > .499 ? Math.sign(v.z) : ez.d).normalize();
      q.setXYZ(i, ex.c + c.x * r, ey.c + c.y * r, ez.c + c.z * r);
      no.setXYZ(i, c.x, c.y, c.z);
    }
    return g;
  };

  /* perfil torneado: lista de [raio, altura]; cantos vivos quando o ponto vem repetido */
  ORQ.torno = function (perfil, lados) {
    return new T.LatheGeometry(perfil.map(function (p) { return new T.Vector2(Math.max(0, p[0]), p[1]); }), lados || 28);
  };

  /* cápsula entre dois pontos (braços, hastes) */
  var _y = new T.Vector3(0, 1, 0);
  ORQ.haste = function (a, b, raio, lados, raio2) {
    var va = new T.Vector3().fromArray(a), vb = new T.Vector3().fromArray(b), d = vb.clone().sub(va), h = d.length();
    var g = raio2 === undefined ? new T.CapsuleGeometry(raio, h, 4, lados || 10) : new T.CylinderGeometry(raio2, raio, h, lados || 10, 1);
    g.applyMatrix4(new T.Matrix4().compose(va.add(vb).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(_y, d.normalize()), new T.Vector3(1, 1, 1)));
    return g;
  };

  /* ---------- material comum ----------
     MeshStandardMaterial que lê rugosidade, metal e brilho próprio de cada vértice (atributo aMat).
     Uniformes: uBrilho (multiplica o brilho próprio), uApaga (0 = normal, 1 = na penumbra), uRim (cor da luz de contorno). */
  ORQ.materialPecas = function (o) {
    o = o || {};
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: o.ambiente === undefined ? 1 : o.ambiente });
    m.userData.u = {
      uBrilho: { value: o.brilho === undefined ? 1 : o.brilho },
      uApaga: { value: 0 },
      uRim: { value: new T.Color(o.rim || '#ff9a5a').multiplyScalar(o.rimForca === undefined ? .35 : o.rimForca) }
    };
    m.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, m.userData.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aMat;varying vec3 vMat;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat=aMat;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMat;uniform float uBrilho;uniform float uApaga;uniform vec3 uRim;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*vMat.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*vMat.y;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*uBrilho;')
        .replace('#include <opaque_fragment>',
          'float bordaR=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);' +
          'outgoingLight+=uRim*bordaR*(.4+.6*saturate(normal.y+.3));' +
          'outgoingLight*=mix(1.,.16,uApaga);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = function () { return 'orq-pecas-1'; };
    return m;
  };

  /* Boneco: muitas peças, cada uma presa a um osso (THREE.Bone), numa malha só (1 chamada de desenho).
     partes = [{ osso: Bone, pecas: [ORQ.peca(...), ...] }]. As peças são desenhadas no espaço LOCAL do osso.
     Os ossos precisam estar na cena (dentro de "pai"); anime position/rotation/scale deles à vontade. */
  ORQ.boneco = function (pai, partes, material) {
    var todas = [], dono = [], ossos = [];
    partes.forEach(function (p) {
      var k = ossos.indexOf(p.osso); if (k < 0) { k = ossos.length; ossos.push(p.osso); }
      p.pecas.forEach(function (x) { if (x) { todas.push(x); dono.push(k); } });
    });
    var g = ORQ.junta(todas), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = 0;
    todas.forEach(function (x, j) {
      var c = x.geo.attributes.position.count;
      for (var i = 0; i < c; i++) { si[(v + i) * 4] = dono[j]; sw[(v + i) * 4] = 1; }
      v += c;
    });
    g.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    var malha = new T.SkinnedMesh(g, material);
    malha.frustumCulled = false;
    pai.add(malha);
    malha.bind(new T.Skeleton(ossos, ossos.map(function () { return new T.Matrix4(); })), new T.Matrix4());
    return malha;
  };

  /* camada 0 = aparece também no reflexo do piso; camada 1 = só na câmera (poeira, feixes de luz, letreiros) */
  ORQ.SO_CAMERA = 1;

  /* textura desenhada em canvas */
  ORQ.textura = function (l, a, desenha, o) {
    o = o || {};
    var c = document.createElement('canvas'); c.width = l; c.height = a;
    desenha(c.getContext('2d'), l, a, c);
    var t = new T.CanvasTexture(c);
    t.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace;
    t.anisotropy = o.aniso || 4;
    if (o.repete) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    return t;
  };

  /* pedaços de GLSL que mais de um arquivo usa */
  ORQ.glsl = {
    ruido: [
      'float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}',
      'float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
      'float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
      ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
      'float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn2(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}'
    ].join('\n'),
    /* ponto e tangente de uma curva de Bézier com 4 pontos */
    bezier: [
      'vec3 bez(vec3 a,vec3 b,vec3 c,vec3 d,float t){float u=1.-t;return a*(u*u*u)+b*(3.*u*u*t)+c*(3.*u*t*t)+d*(t*t*t);}',
      'vec3 dbez(vec3 a,vec3 b,vec3 c,vec3 d,float t){float u=1.-t;return (b-a)*(3.*u*u)+(c-b)*(6.*u*t)+(d-c)*(3.*t*t);}'
    ].join('\n')
  };
  ORQ.bezier = function (a, b, c, d, t, saida) {
    var u = 1 - t, k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t;
    return saida.set(a.x * k0 + b.x * k1 + c.x * k2 + d.x * k3, a.y * k0 + b.y * k1 + c.y * k2 + d.y * k3, a.z * k0 + b.z * k1 + c.z * k2 + d.z * k3);
  };

  /* fontes da peça: espere esta promessa antes de escrever texto em canvas (etiquetas, bastidores, botão) */
  ORQ.FONTE = { texto: '"Plus Jakarta Sans",system-ui,sans-serif', titulo: '"Instrument Serif",Georgia,serif', mono: '"JetBrains Mono",ui-monospace,monospace' };
  ORQ.fontes = function (limite) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var quais = ['400 40px "Instrument Serif"', '700 40px "Plus Jakarta Sans"', '600 40px "Plus Jakarta Sans"', '800 40px "Plus Jakarta Sans"', 'italic 400 40px "Instrument Serif"', '500 40px "JetBrains Mono"'];
    return Promise.race([
      Promise.all(quais.map(function (q) { return document.fonts.load(q, 'Orquestra áéç'); })),
      new Promise(function (r) { setTimeout(r, limite || 2500); })
    ]).catch(function () {});
  };

  ORQ.semMovimento = function () {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
})();
