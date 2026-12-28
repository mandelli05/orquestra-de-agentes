/* Orquestra de Agentes · palco
   Cenografia e luz de cena: um botão de costura gigante de resina vinho quase preta, costurado por um X de linha
   dourada; doze pilhas de botões com etiqueta de roupa; um feixe de luz por agente; fiapos no ar; veludo no escuro.

   A luz é o painel de controle: a cor e a força de cada feixe dizem o estado do agente (ver "feixe de cada agente").
   Sete chamadas de desenho: disco, linha, botões, etiquetas, panos, feixes e fiapos. O reflexo do piso é um passe à
   parte (método "antes"), só nos níveis em que render.cfg().reflexo > 0; nos outros, o piso calcula manchas de luz. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, TAU = m.TAU;

  /* botões das pilhas: material (0 resina, 1 madeira, 2 madrepérola, 3 marfim, 4 tartaruga/grafite) e cor */
  var MASSAS = [
    [0, '#6e1129'], [3, '#d9c7a4'], [1, '#a86a35'], [4, '#3a1c12'], [2, '#cdbfae'], [0, '#26242c'],
    [1, '#5e341b'], [0, '#430a1a'], [3, '#b79a74'], [4, '#23222a'], [0, '#7d3b22'], [2, '#a99aa0']
  ];
  /* para que lado vira cada etiqueta, em graus (positivo = para a direita de quem assiste).
     As de trás dos robôs da frente apontam para o vão do meio, onde a plateia consegue ler */
  var VIRA = { cadastro: 10, notas: -10, prazos: 14, imagens: 44, whats: -44, reemissor: -14, carrinho: -26, reengaja: 12, fluxo: 44, editor: -44, sac: -12, estoque: 14 };
  /* quanto a etiqueta escapa de lado para sair de trás do robô da frente */
  var ESCAPA = { imagens: .12, whats: -.16, fluxo: .14, editor: -.14, carrinho: -.06 };
  /* botões soltos: [x, z, raio, espessura, massa, forma, furos] e encostados: [agente, ângulo, raio, espessura, massa, inclinação, furos] */
  var SOLTOS = [
    [-4.75, 1.5, .5, .15, 1, 0, 4], [-5.35, 2.35, .3, .1, 0, .2, 2], [5.0, 1.15, .44, .14, 3, .1, 4], [4.35, 2.2, .27, .1, 4, 0, 2],
    [-3.55, 3.9, .34, .12, 6, 0, 4], [3.7, 4.1, .38, .12, 0, .1, 4]
  ];
  var ENCOSTADOS = [['prazos', -62, .46, .13, 4, 66, 4], ['reemissor', 58, .5, .14, 0, 62, 2], ['notas', 66, .3, .1, 1, 58, 4], ['cadastro', -70, .34, .11, 2, 60, 2], ['estoque', 42, .42, .12, 8, 70, 4]];

  /* perfis de meio botão, [raio, altura], de 0 a 1: A = bacia funda e aro alto; B = centro plano (o robô pisa) e canaleta */
  var PERFIL_A = [[0, .62], [.64, .6], [.78, .9], [.88, 1], [.927, .965], [.965, .87], [.99, .69], [1, .5], [.99, .31], [.965, .13], [.92, .036], [.87, 0]];
  var PERFIL_B = [[0, 1], [.7, 1], [.775, .82], [.87, .97], [.922, .94], [.965, .84], [.99, .685], [1, .5], [.99, .31], [.965, .14], [.92, .038], [.87, 0]];

  function vec3s(n) { var l = []; for (var i = 0; i < n; i++) l.push(new T.Vector3()); return l; }

  /* malha torneada com normal suave calculada do próprio perfil */
  function torneia(perfil, lados, cx, cz) {
    var n = perfil.length, pos = [], nor = [], idx = [], i, j;
    var nr = perfil.map(function (p, k) {
      var a = perfil[Math.max(0, k - 1)], b = perfil[Math.min(n - 1, k + 1)], x = -(b[1] - a[1]), y = b[0] - a[0], c = Math.hypot(x, y) || 1;
      return [x / c, y / c];
    });
    for (j = 0; j < n; j++) for (i = 0; i <= lados; i++) {
      var a = i / lados * TAU, s = Math.sin(a), c = Math.cos(a);
      pos.push(perfil[j][0] * s + (cx || 0), perfil[j][1], perfil[j][0] * c + (cz || 0));
      nor.push(nr[j][0] * s, nr[j][1], nr[j][0] * c);
    }
    for (j = 0; j < n - 1; j++) for (i = 0; i < lados; i++) {
      var p = j * (lados + 1) + i, q = p + lados + 1;
      if (perfil[j][0] > 1e-5) idx.push(p, q, p + 1);
      if (perfil[j + 1][0] > 1e-5) idx.push(p + 1, q, q + 1);
    }
    return { pos: pos, nor: nor, idx: idx };
  }
  function geometria(d) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(d.pos, 3));
    if (d.nor) g.setAttribute('normal', new T.Float32BufferAttribute(d.nor, 3));
    if (d.uv) g.setAttribute('uv', new T.Float32BufferAttribute(d.uv, 2));
    g.setIndex(d.idx);
    return g;
  }
  function soma(a, b) {
    var v = a.pos.length / 3;
    a.pos = a.pos.concat(b.pos); a.nor = a.nor.concat(b.nor);
    a.idx = a.idx.concat(b.idx.map(function (k) { return k + v; }));
    return a;
  }

  /* material padrão do three com pedaços nossos encaixados. trocas = [[onde, texto], ...] */
  function material(o, uniformes, vert, frag, nome) {
    var mt = new T.MeshStandardMaterial(o);
    mt.onBeforeCompile = function (sh) {
      Object.assign(sh.uniforms, uniformes);
      vert.forEach(function (t) { sh.vertexShader = sh.vertexShader.replace(t[0], t[1]); });
      frag.forEach(function (t) { sh.fragmentShader = sh.fragmentShader.replace(t[0], t[1]); });
    };
    mt.customProgramCacheKey = function () { return 'palco-' + nome; };
    return mt;
  }

  ORQ.criarPalco = function (ctx) {
    var cena = ctx.cena, render = ctx.render, C = ORQ.CENA, N = ORQ.agentes.length, i, j;
    var grupo = new T.Group(); cena.add(grupo);
    var sorte = ORQ.sorteio(20);

    /* valores que todos os shaders do palco leem */
    var U = {
      uFase: { value: 0 },                       /* tempo da fumaça e dos fiapos: quase para quando há nó */
      uCor: { value: vec3s(N) },                 /* luz do feixe de cada agente (cor x força) */
      uAg: { value: vec3s(N) },                  /* cor própria de cada agente x o quanto ele aparece */
      uLug: { value: ORQ.agentes.map(function (a) { return new T.Vector3(a.lugar.x, a.lugar.y, a.lugar.z); }) },
      uPil: { value: new Float32Array(N) },      /* claridade de cada pilha */
      uEnt: { value: new T.Vector4(1, 1, 1, 1) },/* entrada em cena: borda, piso, panos, feixes */
      uClima: { value: new T.Vector3() }         /* tensão, tutti, espera */
    };

    /* ================= pilhas: quem é cada botão ================= */
    var botoes = [], sombras = [];
    function poe(o) { botoes.push(o); }
    ORQ.agentes.forEach(function (a) {
      var l = a.lugar, topo = .13, resto = l.y - topo, n = Math.max(1, Math.round(resto / .182)), esp = [], tot = 0, y = 0, ant = -1;
      for (i = 0; i < n; i++) { var e = .7 + sorte() * .7; esp.push(e); tot += e; }
      for (i = 0; i < n; i++) {
        var h = esp[i] / tot * resto, q; do { q = Math.floor(sorte() * MASSAS.length); } while (q === ant); ant = q;
        poe({ x: l.x + (sorte() - .5) * .085, y: y, z: l.z + (sorte() - .5) * .085, r: .61 + sorte() * .13, h: h, giro: sorte() * TAU, massa: MASSAS[q][0], cor: MASSAS[q][1], forma: sorte() * .4, furos: sorte() < .5 ? 2 : 4, ag: a.i, topo: 0, alt: (y + h) / l.y, sem: sorte() * 50 });
        y += h;
      }
      poe({ x: l.x, y: y, z: l.z, r: C.pilha, h: l.y - y, giro: sorte() * TAU, massa: 0, cor: a.cor, forma: 1, furos: 4, ag: a.i, topo: 1, alt: 1, sem: sorte() * 50 });
      sombras.push(new T.Vector4(l.x, l.z, .66, .95));
    });
    SOLTOS.forEach(function (s) {
      var q = MASSAS[s[4]];
      poe({ x: s[0], y: 0, z: s[1], r: s[2], h: s[3], giro: sorte() * TAU, massa: q[0], cor: q[1], forma: s[5], furos: s[6], ag: -1, topo: 0, alt: .8, sem: sorte() * 50 });
      sombras.push(new T.Vector4(s[0], s[1], s[2] * .95, .75));
    });
    ENCOSTADOS.forEach(function (s) {
      var l = ORQ.agentes[ORQ.indice[s[0]]].lugar, g = s[1] * Math.PI / 180, inc = s[5] * Math.PI / 180, q = MASSAS[s[4]], dx = Math.sin(g), dz = Math.cos(g);
      var d = .73 + s[2] * Math.cos(inc);
      poe({ x: l.x + dx * d, y: s[2] * Math.sin(inc) + .005, z: l.z + dz * d, r: s[2], h: s[3], giro: sorte() * TAU, massa: q[0], cor: q[1], forma: 0, furos: s[6], ag: ORQ.indice[s[0]], topo: 0, alt: .75, sem: sorte() * 50, dir: [dx, dz], inc: inc });
      sombras.push(new T.Vector4(l.x + dx * (d + .06), l.z + dz * (d + .06), s[2] * .5, .75));
    });

    /* de cima para baixo e da frente para o fundo: o que está tapado nem chega a ser calculado */
    botoes.forEach(function (b) { b.ordem = b.ag < 0 ? -1 : ORQ.agentes[b.ag].fila * 20 + b.ag; });
    botoes.sort(function (a, b) { return a.ordem - b.ordem || b.y - a.y; });

    /* ================= textura do piso, assada uma vez na placa de vídeo =================
       R = manchas de tartaruga, G = veios finos, B = nuvem larga, A = sombra de contato */
    var TAM = 15.2;
    while (sombras.length < 24) sombras.push(new T.Vector4(99, 99, .1, 0));
    var assada = new T.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
    assada.texture.anisotropy = 8;
    (function () {
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
      var mt = new T.ShaderMaterial({
        depthTest: false, depthWrite: false, uniforms: { uS: { value: sombras } },
        vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: ORQ.glsl.ruido + '\n' + [
          'varying vec2 vUv;uniform vec4 uS[24];',
          'float seg(vec2 p,vec2 a,vec2 b){vec2 e=b-a,w=p-a;return length(w-e*clamp(dot(w,e)/dot(e,e),0.,1.));}',
          'void main(){vec2 p=(vUv-.5)*' + TAM.toFixed(1) + ';',
          ' vec2 q=vec2(fbm2(p*.55+3.1),fbm2(p*.55+vec2(9.7,21.3)));',
          ' vec2 r=vec2(fbm2(p*.8+q*3.2+1.7),fbm2(p*.8+q*3.2+vec2(28.3,9.2)));',
          ' float mancha=smoothstep(.36,.68,fbm2(p*.7+r*2.6+40.));',
          ' float v=fbm2(p*1.1+r*3.4+70.);float veio=pow(1.-abs(sin(v*19.)),5.);veio*=.35+.65*vn2(p*1.7+5.);',
          ' float nuvem=fbm2(p*.35+q*1.5+90.);',
          ' float s=1.;',
          ' for(int i=0;i<24;i++){float d=max(0.,length(p-uS[i].xy)-uS[i].z);s*=1.-uS[i].w*(.62*exp(-d*9.)+.38*exp(-d*2.4));}',
          ' float x=min(seg(p,vec2(-.98),vec2(.98)),seg(p,vec2(-.98,.98),vec2(.98,-.98)));',
          ' s*=1.-.8*exp(-max(0.,x-.14)*13.);s*=1.-.55*exp(-dot(p,p)*3.2);',   /* sob a linha e sob o maestro */
          ' gl_FragColor=vec4(mancha,veio,nuvem,s);}'
        ].join('\n')
      });
      var tri = new T.Mesh(g, mt), cn = new T.Scene(), r = render.r, antes = r.getRenderTarget(); tri.frustumCulled = false; cn.add(tri);
      r.setRenderTarget(assada); r.render(cn, new T.Camera()); r.setRenderTarget(antes);
      g.dispose(); mt.dispose();
    })();

    /* ================= o disco: piso com furos de verdade, borda e paredes dos furos ================= */
    var forma = new T.Shape(); forma.absarc(0, 0, 2.3, 0, TAU, false);
    C.furos.forEach(function (f) { var h = new T.Path(); h.absarc(f[0], -f[1], C.raioFuro + .1, 0, TAU, true); forma.holes.push(h); });
    var chapa = new T.ShapeGeometry(forma, 40), disco = { pos: [], nor: [], idx: [] };
    for (i = 0; i < chapa.attributes.position.count; i++) { disco.pos.push(chapa.attributes.position.getX(i), 0, -chapa.attributes.position.getY(i)); disco.nor.push(0, 1, 0); }
    for (i = 0; i < chapa.index.count; i++) disco.idx.push(chapa.index.getX(i));
    chapa.dispose();
    var borda = [[2.295, 0], [3.4, 0], [4.9, 0], [6.44, 0], [6.55, .002], [6.64, .014], [6.74, .05], [6.84, .115], [6.93, .185], [7.02, .228], [7.12, .245], [7.22, .236], [7.32, .19], [7.4, .11], [7.44, 0], [7.45, -.14], [7.42, -.34], [7.28, -.55], [6.9, -.7]];
    soma(disco, torneia(borda, 144));
    C.furos.forEach(function (f) {
      var r = C.raioFuro;
      soma(disco, torneia([[r - .06, -.95], [r - .02, -.6], [r, -.22], [r + .006, -.11], [r + .028, -.045], [r + .062, -.011], [r + .1, 0]], 40, f[0], f[1]));
    });
    var uDisco = Object.assign({
      tVeio: { value: assada.texture }, tRef: { value: null }, tProf: { value: null }, uMatRef: { value: new T.Matrix4() }, uInvRef: { value: new T.Matrix4() },
      uRef: { value: 0 }, uAltRef: { value: 540 }
    }, U);
    var mDisco = material({ color: '#ffffff', roughness: 1, metalness: 0 }, uDisco,
      [['#include <common>', '#include <common>\nvarying vec3 vWp;'], ['#include <project_vertex>', '#include <project_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;']],
      [['#include <common>', '#include <common>\n' + [
        'varying vec3 vWp;uniform sampler2D tVeio,tRef,tProf;uniform mat4 uMatRef,uInvRef;uniform float uRef,uAltRef,uFase;uniform vec3 uCor[12],uAg[12],uLug[12];uniform vec4 uEnt;uniform vec3 uClima;',
        'vec3 leRef(vec2 u,float l){return min(textureLod(tRef,u,l).rgb,vec3(14.));}',
        /* reflexo com desfoque que cresce com a distância entre o piso e o que ele reflete */
        'vec3 espelho(vec3 p,vec2 treme){',
        ' vec4 q=uMatRef*vec4(p,1.);vec2 u=q.xy/max(q.w,1e-4)*.5+.5+treme;',
        ' float z=textureLod(tProf,u,0.).r;vec4 w=uInvRef*vec4(u*2.-1.,z*2.-1.,1.);',
        ' float d=z>.9999?14.:clamp(distance(w.xyz/(abs(w.w)<1e-6?1e-6:w.w),p),0.,14.);',
        ' float dc=distance(cameraPosition,p);float px=.055*d/(dc+d)*uAltRef;',
        ' float l=log2(1.+px*.55);float o=px/uAltRef;',
        ' return leRef(u,l)*.34+(leRef(u+vec2(0.,o*.9),l)+leRef(u-vec2(0.,o*.9),l))*.21+(leRef(u+vec2(o*.45,o*2.),l+.6)+leRef(u-vec2(o*.45,o*2.),l+.6))*.12;}',
        /* sem reflexo: cada agente é uma coluna de luz, e o piso calcula onde ela apareceria espelhada */
        'vec3 manchas(vec3 p){vec3 v=p-cameraPosition;float lh=max(length(v.xz),1e-3);vec2 d=v.xz/lh;float sobe=-v.y/lh;vec3 s=vec3(0.);',
        ' for(int i=0;i<12;i++){vec2 a=uLug[i].xz-p.xz;float ao=dot(a,d);float la=a.x*d.y-a.y*d.x;float h=ao*sobe-uLug[i].y;float lg=.2+.05*max(ao,0.);',
        '  s+=uAg[i]*exp(-la*la/(lg*lg))*step(0.,ao)*(exp(-(h-1.05)*(h-1.05)*3.)*1.5+.35*exp(-(h-.35)*(h-.35)*9.)+.05*step(h,0.));}',
        ' return s;}'
      ].join('\n')],
      ['#include <color_fragment>', [
        'float rr=length(vWp.xz);vec4 tx=texture2D(tVeio,vWp.xz/' + TAM.toFixed(1) + '+.5);',
        'float dentro=step(vWp.y,-.03)*step(rr,3.);float piso=(1.-smoothstep(.0,.03,abs(vWp.y)))*step(rr,6.75);',
        'float aa=fwidth(rr)+1e-4;',
        'float filete=smoothstep(.015+aa,.015,abs(rr-6.86))*(1.-dentro);',
        'float sulco=exp(-pow((rr-2.12)/.05,2.))*piso;',
        'diffuseColor.rgb=mix(vec3(.0062,.0011,.0022),vec3(.0165,.0026,.0050),tx.r)*(.7+.6*tx.b);',
        'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.125,.085),filete);'
      ].join('\n')],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.13,.24,tx.b)+.05*tx.g,.3,filete);'],
      ['#include <normal_fragment_maps>', [
        '#include <normal_fragment_maps>',
        'vec2 dr=vWp.xz/max(rr,1e-3);float inc=sulco*clamp((rr-2.12)/.05,-1.,1.)*.55;',
        'normal=normalize(normal+(viewMatrix*vec4(dr.x*inc,0.,dr.y*inc,0.)).xyz);'
      ].join('\n')],
      ['#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nfloat kEnv=mix(.48+.5*tx.g,uRef>.5?.0:.10,piso)*(1.-dentro);radiance*=kEnv;iblIrradiance*=mix(.6,.15,piso);reflectedLight.directSpecular*=mix(.62,.12,piso);'],
      ['#include <opaque_fragment>', [
        'vec3 paraCam=normalize(cameraPosition-vWp);float nv=clamp(paraCam.y,0.,1.);',
        'float fres=.085+.9*pow(1.-nv,3.);',
        'vec2 treme=vec2(tx.b-.5,tx.r-.5)*.0035+dr*inc*.03;',
        'vec3 refl=uRef>.5?espelho(vWp,treme):manchas(vWp)*.38;',
        /* o veio só aparece onde bate luz: madrepérola que muda de cor com o ângulo */
        'vec3 nacar=.5+.5*cos(6.2832*(tx.r*.9+nv*1.6+vec3(.02,.2,.42)));',
        'float veioB=tx.g*.8+tx.r*.35;',
        'outgoingLight+=refl*fres*piso*(.85+.35*veioB)*1.75;',
        'vec3 poca=vec3(0.);for(int i=0;i<12;i++){vec2 e=vWp.xz-uLug[i].xz;float d2=dot(e,e);poca+=uCor[i]*(exp(-d2*.62)*.75+exp(-d2*.16)*.16);}',
        'outgoingLight+=poca*piso*(diffuseColor.rgb*1.5+veioB*(.25+.75*nacar)*vec3(.022,.012,.013));',
        /* brilho largo e quente do refletor sobre a laca, só para o veio respirar */
        'float lac=pow(clamp(dot(reflect(-paraCam,vec3(0.,1.,0.)),normalize(vec3(-.12,.62,-.8))),0.,1.),14.);',
        'outgoingLight+=vec3(.05,.022,.016)*lac*piso*(.10+veioB*.6)*(1.+.8*uClima.y);',
        'outgoingLight*=mix(1.,tx.a,piso);',
        /* furos: escuros, com um sopro de lamparina no fundo */
        'float fundo=clamp(-vWp.y/.9,0.,1.);',
        'outgoingLight=mix(outgoingLight,outgoingLight*.6+vec3(1.,.36,.09)*(.004+.20*fundo*fundo*fundo)*(.85+.4*uClima.y),dentro);',
        'outgoingLight*=mix(uEnt.x,uEnt.y,piso);',
        '#include <opaque_fragment>'
      ].join('\n')]], 'disco');
    var mlDisco = new T.Mesh(geometria(disco), mDisco); mlDisco.name = 'palco-disco'; mlDisco.renderOrder = 1; grupo.add(mlDisco);

    /* ================= X de linha dourada, três fios torcidos por diagonal ================= */
    var corda = { pos: [], uv: [], idx: [] };
    (function () {
      var SEG = 76, LADOS = 12, eixo = new T.Vector3(), lat = new T.Vector3(), cima = new T.Vector3(), p = [];
      function fio(ang, desl, y0, sobre) {
        var dx = Math.sin(ang), dz = Math.cos(ang), v0 = corda.pos.length / 3, pts = [], k, l;
        for (k = 0; k <= SEG; k++) {
          var s = -1 + 2 * k / SEG, a = Math.abs(s), R0 = 1.386, larg = desl * (1 - .28 * Math.pow(a, 3)), r, y;
          /* do fundo de um furo, sobe pela quina, cruza e desce no outro */
          if (a > .8) { var g = (a - .8) / .2; r = 1.09 + (R0 - 1.09) * Math.sin(Math.min(1, g * 1.9) * Math.PI / 2) * .92; y = y0 - Math.pow(g, 1.7) * .85; }
          else { r = a / .8 * 1.09; y = y0; }
          y += sobre * Math.exp(-r * r * 9) + .012 * (1 - r) * (desl ? .4 : 1);
          r *= s < 0 ? -1 : 1;
          pts.push(new T.Vector3(dx * r + dz * larg, y, dz * r - dx * larg));
        }
        for (k = 0; k <= SEG; k++) {
          eixo.copy(pts[Math.min(SEG, k + 1)]).sub(pts[Math.max(0, k - 1)]).normalize();
          lat.set(dz, 0, -dx); cima.crossVectors(lat, eixo).normalize(); lat.crossVectors(eixo, cima).normalize();
          for (l = 0; l < LADOS; l++) {
            var t = l / LADOS * TAU, rr = .053 * (1 + .2 * Math.cos(3 * t - k * .95));
            p = pts[k];
            corda.pos.push(p.x + (lat.x * Math.cos(t) + cima.x * Math.sin(t)) * rr, p.y + (lat.y * Math.cos(t) + cima.y * Math.sin(t)) * rr, p.z + (lat.z * Math.cos(t) + cima.z * Math.sin(t)) * rr);
            corda.uv.push(k * .95 / TAU, l / LADOS);
            if (k < SEG) { var a0 = v0 + k * LADOS + l, a1 = v0 + k * LADOS + (l + 1) % LADOS; corda.idx.push(a0, a0 + LADOS, a1, a1, a0 + LADOS, a1 + LADOS); }
          }
        }
      }
      [-.1, 0, .1].forEach(function (d) { fio(Math.PI / 4, d, .03, 0); fio(-Math.PI / 4, d, .032, .036); });
    })();
    var gCorda = geometria(corda); gCorda.computeVertexNormals();
    var mCorda = material({ color: ORQ.cor.ouro, roughness: .55, metalness: .25 }, U,
      [['#include <common>', '#include <common>\nvarying vec3 vPos;varying vec2 vFio;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvPos=position;vFio=uv;']],
      [['#include <common>', '#include <common>\nvarying vec3 vPos;varying vec2 vFio;uniform vec4 uEnt;uniform vec3 uClima;'],
        ['#include <color_fragment>', 'float gomo=.5+.5*cos((vFio.y*3.-vFio.x)*6.2832);float ff=(vFio.y*3.-vFio.x)*6.2832*4.+vFio.x*31.;float fibra=sin(ff)*(1.-smoothstep(.6,1.8,fwidth(ff)));diffuseColor.rgb*=mix(.10,1.1,gomo*gomo*(3.-2.*gomo))*(1.+.22*fibra);diffuseColor.rgb*=vec3(1.,.86,.72);'],
        ['#include <opaque_fragment>', [
          'float d0=length(vPos.xz);outgoingLight+=diffuseColor.rgb*vec3(1.,.82,.55)*(.12+.35*max(uClima.z,uClima.x)+.2*uClima.y)*gomo;',
          'outgoingLight*=smoothstep(-.5,.02,vPos.y)*(1.-.5*exp(-d0*d0*9.))*uEnt.y;',
          '#include <opaque_fragment>'].join('\n')]], 'corda');
    var mlCorda = new T.Mesh(gCorda, mCorda); mlCorda.name = 'palco-corda'; grupo.add(mlCorda);

    /* ================= botões, todos numa malha instanciada ================= */
    var LADOS_B = 48, dA = torneia(PERFIL_A, LADOS_B), dB = torneia(PERFIL_B, LADOS_B), gBot = geometria(dA);
    gBot.setAttribute('aPosB', new T.Float32BufferAttribute(dB.pos, 3));
    gBot.setAttribute('aNorB', new T.Float32BufferAttribute(dB.nor, 3));
    var nB = botoes.length, d1 = new Float32Array(nB * 4), d2 = new Float32Array(nB * 4);
    var mBot = material({ color: '#ffffff', roughness: 1, metalness: 0 }, U,
      [['#include <common>', '#include <common>\n' + [
        'attribute vec3 aPosB,aNorB;attribute vec4 aDados,aExtra;uniform vec3 uCor[12];uniform float uPil[12];uniform vec4 uEnt;',
        'varying vec3 vLoc,vCamL,vLuz,vEx,vEz;varying vec4 vDados,vExtra;varying float vPil;'].join('\n')],
        ['#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(mix(normal,aNorB,aDados.w));'],
        ['#include <begin_vertex>', [
          'vec3 transformed=mix(position,aPosB,aDados.w);vLoc=transformed;vDados=aDados;vExtra=aExtra;',
          'vec3 dc=cameraPosition-instanceMatrix[3].xyz;mat3 im3=mat3(instanceMatrix);vCamL=vec3(dot(im3[0],dc)/dot(im3[0],im3[0]),dot(im3[1],dc)/dot(im3[1],im3[1]),dot(im3[2],dc)/dot(im3[2],im3[2]));',
          'mat3 mi=mat3(viewMatrix*modelMatrix*instanceMatrix);vEx=normalize(mi[0]);vEz=normalize(mi[2]);',
          'int ig=int(aDados.x+.5);if(aDados.x<-.5){vLuz=vec3(0.);vPil=.30*uEnt.y;}else{vLuz=uCor[ig];vPil=uPil[ig];}'].join('\n')]],
      [['#include <common>', '#include <common>\n' + ORQ.glsl.ruido + '\nvarying vec3 vLoc,vCamL,vLuz,vEx,vEz;varying vec4 vDados,vExtra;varying float vPil;uniform vec4 uEnt;'],
        ['#include <color_fragment>', [
          '#include <color_fragment>',
          'float rl=length(vLoc.xz),tipo=vDados.y,sem=vDados.z,rugB=.24,luzF=1.;vec2 chf=vec2(0.);',
          'vec2 pl=vLoc.xz;float lado=smoothstep(.93,.99,rl);float ang=atan(pl.x,pl.y);',
          'vec2 pt=mix(pl*3.,vec2(ang*2.4,vLoc.y*.7),lado)+sem;float n1=vn2(pt*1.6);',
          'vec3 v0=normalize(vViewPosition);float nvB=clamp(dot(normalize(vNormal),v0),0.,1.);',
          'if(tipo<.5){diffuseColor.rgb*=.78+.42*n1;rugB=.19;}',
          'else if(tipo<1.5){float g=vn2(mix(vec2(pl.x*2.,pl.y*17.),vec2(ang*1.2,vLoc.y*6.),lado)+sem);diffuseColor.rgb*=mix(.45,1.12,g*.7+n1*.3);rugB=.52;}',
          'else if(tipo<2.5){vec3 ir=.5+.5*cos(6.2832*(n1*1.5+nvB*.9+vec3(0.,.3,.62)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*(.62+.76*ir),.42);rugB=.17;}',
          'else if(tipo<3.5){float g=vn2(mix(vec2(pl.x*4.,pl.y*4.),vec2(ang*1.,vLoc.y*3.),lado)*2.+sem);diffuseColor.rgb*=.86+.2*g;rugB=.36;}',
          'else{diffuseColor.rgb=mix(diffuseColor.rgb*.35,diffuseColor.rgb*2.6+vec3(.05,.018,.0),smoothstep(.5,.74,n1));rugB=.16;}',
          /* furos: a parede de dentro é calculada pelo raio que entra no furo (sem gastar triângulos) */
          'if(rl<.6&&vLoc.y>.3){vec2 c=vExtra.x>3.?sign(pl+1e-5)*.2:vec2(0.,sign(pl.y+1e-5)*.22);vec2 e=pl-c;float d=length(e),hr=vExtra.x>3.?.115:.14;',
          ' if(d<hr){vec3 rd=vLoc-vCamL;rd=rd/max(length(rd.xz),1e-4);float b=dot(e,rd.xz),t=-b+sqrt(max(b*b-(d*d-hr*hr),0.));',
          '  float yb=vLoc.y+rd.y*t;luzF=yb>0.?.05+.42*smoothstep(.0,1.,yb/max(vLoc.y,.1)):.015;chf=-(e+rd.xz*t)/hr*.8;}',
          ' else{float k=1.-smoothstep(hr,hr*1.5,d);chf=-e/max(d,1e-4)*k*.75;}}'
        ].join('\n')],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor=rugB;'],
        ['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vEx*chf.x+vEz*chf.y);'],
        ['#include <opaque_fragment>', [
          'float cima=smoothstep(.3,.95,vLoc.y);',
          /* vão entre um botão e outro, pé da pilha no escuro, sombra do robô no botão de cima */
          'float vao=vDados.x<-.5||vDados.w<-.5?1.:mix(.12,1.,smoothstep(0.,.3,vLoc.y))*mix(1.,mix(.3,1.,smoothstep(1.,.86,vLoc.y)),step(vExtra.y,.5)*step(vExtra.w,.5));',
          'float robo=mix(1.,.28+.72*smoothstep(.56,.8,rl),vExtra.y*cima);',
          'float queda=mix(.16,1.,vExtra.z*vExtra.z);',
          'vec3 poeB=diffuseColor.rgb*vLuz*(.1+.9*cima)*(.3+.7*vExtra.z)*1.1;',
          'float bordaB=pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);',
          'outgoingLight=(outgoingLight*vPil*queda*(.55+.45*cima)+poeB+vLuz*bordaB*.10*vExtra.z)*vao*robo*luzF;',
          '#include <opaque_fragment>'].join('\n')]], 'botoes');
    var mlBot = new T.InstancedMesh(gBot, mBot, nB); mlBot.name = 'palco-botoes'; mlBot.frustumCulled = false;
    (function () {
      var mz = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), nn = new T.Vector3(), cor = new T.Color(), p = new T.Vector3(), e = new T.Vector3();
      botoes.forEach(function (b, k) {
        q.setFromAxisAngle(Y, b.giro);
        if (b.dir) { nn.set(b.dir[0] * Math.sin(b.inc), Math.cos(b.inc), b.dir[1] * Math.sin(b.inc)); q2.setFromUnitVectors(Y, nn); q.premultiply(q2); }
        else if (!b.topo && b.ag >= 0) { q2.setFromAxisAngle(nn.set(Math.sin(b.sem), 0, Math.cos(b.sem)), .012); q.premultiply(q2); }
        mz.compose(p.set(b.x, b.y, b.z), q, e.set(b.r, b.h, b.r)); mlBot.setMatrixAt(k, mz); mlBot.setColorAt(k, cor.set(b.cor));
        d1.set([b.ag, b.massa, b.sem, b.forma], k * 4); d2.set([b.furos, b.topo, b.alt, b.dir || b.ag < 0 ? 1 : 0], k * 4);
      });
    })();
    gBot.setAttribute('aDados', new T.InstancedBufferAttribute(d1, 4));
    gBot.setAttribute('aExtra', new T.InstancedBufferAttribute(d2, 4));
    grupo.add(mlBot);

    /* ================= etiquetas de tecido =================
       Atlas em canvas: vermelho = letra bordada, verde = ponto (relevo do bordado), azul = costura da borda */
    var CEL_L = 512, CEL_A = 176;
    var atlas = ORQ.textura(CEL_L * 3, CEL_A * 4, function (g, l, a) {
      g.fillStyle = '#000'; g.fillRect(0, 0, l, a);
      ORQ.agentes.forEach(function (ag, k) {
        var x = (k % 3) * CEL_L, y = Math.floor(k / 3) * CEL_A, corpo = 124, t = ag.curto;
        g.save(); g.beginPath(); g.rect(x, y, CEL_L, CEL_A); g.clip();
        g.textAlign = 'center'; g.textBaseline = 'middle';
        do { corpo -= 2; g.font = '800 ' + corpo + 'px ' + ORQ.FONTE.texto; } while (g.measureText(t).width > CEL_L - 74);
        g.globalCompositeOperation = 'lighter';
        g.fillStyle = '#f00'; g.strokeStyle = '#f00'; g.lineWidth = 3; g.lineJoin = 'round';
        g.fillText(t, x + CEL_L / 2, y + CEL_A / 2 + 10); g.strokeText(t, x + CEL_L / 2, y + CEL_A / 2 + 10);
        /* pontos cheios inclinados, como bordado de máquina */
        g.strokeStyle = 'rgba(0,255,0,.75)'; g.lineWidth = 2.2;
        for (var p = -CEL_A; p < CEL_L + CEL_A; p += 5.5) { g.beginPath(); g.moveTo(x + p, y + CEL_A); g.lineTo(x + p + 46, y); g.stroke(); }
        g.strokeStyle = '#00f'; g.lineWidth = 5; g.lineCap = 'round'; g.setLineDash([15, 13]);
        g.strokeRect(x + 16, y + 26, CEL_L - 32, CEL_A - 42);
        g.restore();
      });
    }, { linear: true, aniso: 8 });
    var et = { pos: [], uv: [], idx: [], ag: [] };
    ORQ.agentes.forEach(function (a) {
      var NX = 12, NY = 7, g = VIRA[a.id] * Math.PI / 180, s = Math.sin(g), c = Math.cos(g), v0 = et.pos.length / 3, frente = a.fila === 0;
      var larg = 1.08, alt = frente ? .36 : .4, y0 = a.lugar.y - .125, ix, iy;
      for (iy = 0; iy <= NY; iy++) for (ix = 0; ix <= NX; ix++) {
        var u = ix / NX, v = iy / NY, x = (u - .5) * larg, y, z;
        /* sai deitada de baixo do botão de cima, dobra e cai */
        if (v < .18) { var f = v / .18 * Math.PI / 2; z = .66 + Math.sin(f) * .075; y = y0 - (1 - Math.cos(f)) * .05; }
        else { var k = (v - .18) / .82; z = .735 + (frente ? .30 * k * k + .06 * k : .035 * Math.sin(k * 2.2) + .05 * k); y = y0 - .05 - k * (frente ? .145 : alt - .04) * (1 - .1 * k); }
        z -= x * x * (frente ? .34 : .42); y += .012 * Math.sin(u * 5 + a.i * 2) * v; z += .014 * Math.sin(u * 6.3 + a.i) * v;
        if (frente) y = Math.max(.012 + .01 * (1 - v), y);
        var xl = x + (ESCAPA[a.id] || 0); et.pos.push(a.lugar.x + xl * c + z * s, y, a.lugar.z - xl * s + z * c);
        et.uv.push((a.i % 3 + u) / 3, 1 - (Math.floor(a.i / 3) + v) / 4); et.ag.push(a.i);
        if (ix < NX && iy < NY) { var o = v0 + iy * (NX + 1) + ix; et.idx.push(o, o + NX + 1, o + 1, o + 1, o + NX + 1, o + NX + 2); }
      }
    });
    var gEt = geometria(et); gEt.setAttribute('aAg', new T.Float32BufferAttribute(et.ag, 1)); gEt.computeVertexNormals();
    var mEt = material({ color: '#ffffff', roughness: .82, metalness: 0, side: T.DoubleSide }, Object.assign({ tAtlas: { value: atlas } }, U),
      [['#include <common>', '#include <common>\nattribute float aAg;uniform vec3 uAg[12],uCor[12];uniform float uPil[12];varying vec2 vUvE;varying vec3 vCorA,vLuz;varying float vPil;'],
        ['#include <begin_vertex>', '#include <begin_vertex>\nint ig=int(aAg+.5);vUvE=uv;vCorA=uAg[ig];vLuz=uCor[ig];vPil=uPil[ig];']],
      [['#include <common>', '#include <common>\nvarying vec2 vUvE;varying vec3 vCorA,vLuz;varying float vPil;uniform sampler2D tAtlas;'],
        ['#include <color_fragment>', [
          'vec3 at=texture2D(tAtlas,vUvE).rgb;vec2 cel=fract(vUvE*vec2(3.,4.));',
          'float fino=1.-smoothstep(.25,.6,fwidth(vUvE.x)*3.*110.);',
          'float trama=1.+.22*fino*sin(cel.x*6.2832*110.)*sin(cel.y*6.2832*38.);',
          'vec3 pano=vec3(.026,.0062,.0105)*trama;',
          'vec3 linhaE=mix(vec3(.86,.76,.62),vec3(.62,.5,.36),at.b);',
          'diffuseColor.rgb=mix(mix(pano,vec3(.17,.10,.075),at.b*.75),linhaE*(.5+.68*at.g),at.r);'].join('\n')],
        ['#include <opaque_fragment>', [
          'float dobra=smoothstep(.0,.2,1.-cel.y);',
          'outgoingLight=outgoingLight*vPil*1.15*mix(.35,1.,dobra)+at.r*(vCorA*.42+vec3(.13,.105,.08)*vPil)*(.6+.55*at.g)+pano*vLuz*.7;',
          '#include <opaque_fragment>'].join('\n')]], 'etiquetas');
    var mlEt = new T.Mesh(gEt, mEt); mlEt.name = 'palco-etiquetas'; grupo.add(mlEt);

    /* ================= panos de veludo ================= */
    var pn = { pos: [], idx: [], dob: [] };
    function pano(NX, NY, y0, y1, onde, passo, amp, sem) {
      var v0 = pn.pos.length / 3, p = { x: 0, z: 0, nx: 0, nz: 0, s: 0 };
      for (var iy = 0; iy <= NY; iy++) for (var ix = 0; ix <= NX; ix++) {
        onde(ix / NX, p); var v = iy / NY, k = TAU / passo, A = amp * (1.15 - .5 * v), s = p.s + .35 * ORQ.ruido(p.s * .8, sem) + .12 * Math.sin(v * 3 + p.s);
        var d = .68 * Math.sin(k * s) + .24 * Math.sin(k * 2.17 * s + 1.1) + .08 * Math.sin(k * 4.7 * s + .4);
        pn.pos.push(p.x + p.nx * d * A, y0 + (y1 - y0) * v, p.z + p.nz * d * A); pn.dob.push(d * .5 + .5);
        if (ix < NX && iy < NY) { var o = v0 + iy * (NX + 1) + ix; pn.idx.push(o, o + 1, o + NX + 1, o + 1, o + NX + 2, o + NX + 1); }
      }
    }
    pano(250, 7, -7, 17, function (u, p) { var f = (u - .5) * 3.5; p.x = Math.sin(f) * 17; p.z = 1 - Math.cos(f) * 15.5; p.nx = -Math.sin(f); p.nz = Math.cos(f); p.s = f * 16; }, 1.5, .46, 3);
    [-1, 1].forEach(function (l) {      /* pernas de palco, mais perto, para dar camadas */
      pano(38, 7, -7, 17, function (u, p) { p.x = l * (9.6 + u * 5); p.z = -6.4 + u * 2.6; p.nx = -l * .42; p.nz = .9; p.s = u * 5.6 + 20 * l; }, .92, .3, 7 + l);
    });
    var gPn = geometria(pn); gPn.setAttribute('aDob', new T.Float32BufferAttribute(pn.dob, 1)); gPn.computeVertexNormals();
    var mPn = new T.ShaderMaterial({
      side: T.DoubleSide, uniforms: U,
      /* a luz do pano é calculada por vértice (as dobras já são finas): o fundo cobre meia tela e precisa sair barato */
      vertexShader: [
        'attribute float aDob;varying vec3 vC;varying vec2 vF;uniform vec4 uEnt;uniform vec3 uClima;',
        'void main(){vec3 vP=position;vec3 V=normalize(cameraPosition-vP);vec3 n=normalize(normal);if(dot(n,V)<0.)n=-n;',
        ' float nv=clamp(dot(n,V),0.,1.);float pelo=pow(1.-nv,2.4);float vale=smoothstep(.0,.85,aDob);',
        /* contraluz rasante: brasa pela esquerda, petróleo pela direita, como em luz.js */
        ' float esq=clamp(dot(n,normalize(vec3(-.9,.1,.25))),0.,1.),dir=clamp(dot(n,normalize(vec3(.9,.1,.25))),0.,1.);',
        ' float alt=smoothstep(-5.,1.5,vP.y)*(1.-smoothstep(6.,14.,vP.y)*.8);float lx=vP.x/15.;',
        ' vec3 c=vec3(.0062,.0010,.0020)*(.4+vale);',
        ' c+=vec3(.052,.0095,.0090)*pow(esq,3.)*(.25+pelo)*smoothstep(.55,-1.,lx);',
        ' c+=vec3(.0075,.017,.022)*pow(dir,3.)*(.25+pelo)*smoothstep(-.35,1.,lx);',
        /* clarão vinho atrás da orquestra: separa as silhuetas do preto */
        ' float cl=exp(-(vP.x*vP.x)/62.-(vP.y-2.6)*(vP.y-2.6)/17.)*smoothstep(-7.5,-10.,vP.z);',
        ' c+=vec3(.038,.0052,.0078)*cl*(.22+.78*vale)*(.6+.55*nv)*(1.+.9*uClima.y-.45*uClima.x);',
        ' vC=c*alt*uEnt.z;vF=vP.xy*vec2(9.,2.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}'
      ].join('\n'),
      fragmentShader: ORQ.glsl.ruido + '\nvarying vec3 vC;varying vec2 vF;void main(){gl_FragColor=vec4(vC*(.82+.36*vn2(vF)),1.);}'
    });
    var mlPn = new T.Mesh(gPn, mPn); mlPn.name = 'palco-panos'; mlPn.renderOrder = 2; mlPn.frustumCulled = false; grupo.add(mlPn);

    /* ================= feixes: uma fita macia por agente, sempre de frente para a câmera e atrás do robô ================= */
    var fx = { pos: [], idx: [] };       /* pos = (lado -1..1, descida 0..1, agente) */
    for (i = 0; i < N; i++) for (j = 0; j <= 9; j++) {
      fx.pos.push(-1, j / 9, i, 1, j / 9, i);
      if (j < 9) { var b0 = i * 20 + j * 2; fx.idx.push(b0, b0 + 2, b0 + 1, b0 + 1, b0 + 2, b0 + 3); }
    }
    /* o alto de cada feixe abre em leque e vem um pouco da frente */
    var GLSL_FEIXE = 'vec3 altoF(vec3 l){return vec3(l.x*1.42,12.5,l.z*.9+1.2);}vec3 peF(vec3 l){return vec3(l.x,0.,l.z)+(vec3(l.x,0.,l.z)-altoF(l))*vec3(.06,0.,.06);}';
    var mFx = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: U,
      vertexShader: GLSL_FEIXE + '\n' + [
        'uniform vec3 uCor[12],uLug[12];varying vec2 vF;varying vec3 vC,vW;varying float vY,vAg,vK;',
        'void main(){int i=int(position.z+.5);vec3 l=uLug[i],a=altoF(l),b=peF(l);vec3 p=mix(a,b,position.y);',
        ' vec3 v=p-cameraPosition;vec3 vn=normalize(v);vec3 e=normalize(b-a);vec3 lado=cross(e,vn);float ll=length(lado);lado/=max(ll,1e-3);',
        ' p+=lado*position.x*mix(.16,1.5,position.y);',
        ' p+=normalize(vec3(vn.x,0.,vn.z)+vec3(0.,0.,-1e-4))*.55;',       /* passa por trás do rosto */
        ' vF=position.xy;vC=uCor[i];vW=p;vY=p.y-l.y;vAg=position.z;vK=smoothstep(.45,.8,ll);',
        ' gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'
      ].join('\n'),
      fragmentShader: ORQ.glsl.ruido + '\n' + [
        'varying vec2 vF;varying vec3 vC,vW;varying float vY,vAg,vK;uniform float uFase;uniform vec4 uEnt;uniform vec3 uClima;',
        'void main(){float x=vF.x,h=vF.y;',
        ' float miolo=exp(-x*x*15.),corpo=exp(-x*x*4.6);float perfil=(miolo*.5+corpo*.62)*smoothstep(1.,.7,abs(x));',
        ' float desce=mix(.26,1.1,smoothstep(.26,.7,h));',
        ' float fim=smoothstep(-1.7,.7,vY)*smoothstep(-.1,.6,vW.y);',
        ' vec2 q=vec2(vAg*3.7,vW.y*.30+uFase*.10);float fum=vn2(q)*.6+vn2(vec2(x*.18+vAg*5.+uFase*.05,vW.y*.8+uFase*.13))*.4;',
        ' float s=perfil*desce*fim*mix(.66,1.3,fum);',
        ' gl_FragColor=vec4(min(vC*s*.135*vK*uEnt.w,vec3(8.)),1.);}'
      ].join('\n')
    });
    var mlFx = new T.Mesh(geometria(fx), mFx); mlFx.name = 'palco-feixes'; mlFx.frustumCulled = false; mlFx.layers.set(ORQ.SO_CAMERA); mlFx.renderOrder = 5; grupo.add(mlFx);

    /* ================= fiapos de linha flutuando ================= */
    var FIAPOS = 200, fi = { pos: [], idx: [], s1: [], s2: [] }, SG = 8;
    for (i = 0; i < FIAPOS; i++) {
      var a1 = [(sorte() - .5) * 17, sorte() * 9, -8 + sorte() * 13, sorte()], a2 = [sorte(), sorte(), sorte(), sorte()];
      for (j = 0; j <= SG; j++) {
        for (var k2 = -1; k2 <= 1; k2 += 2) { fi.pos.push(j / SG - .5, k2, 0); fi.s1.push(a1[0], a1[1], a1[2], a1[3]); fi.s2.push(a2[0], a2[1], a2[2], a2[3]); }
        if (j < SG) { var f0 = i * (SG + 1) * 2 + j * 2; fi.idx.push(f0, f0 + 1, f0 + 2, f0 + 1, f0 + 3, f0 + 2); }
      }
    }
    var gFi = geometria(fi); gFi.setAttribute('aS', new T.Float32BufferAttribute(fi.s1, 4)); gFi.setAttribute('aR', new T.Float32BufferAttribute(fi.s2, 4));
    var uFi = Object.assign({ uPx: { value: .001 } }, U);
    var mFi = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: uFi,
      vertexShader: GLSL_FEIXE + '\n' + [
        'attribute vec4 aS,aR;uniform vec3 uCor[12],uLug[12];uniform float uFase,uPx;uniform vec4 uEnt;varying vec3 vC;varying float vL;',
        'vec3 curva(float s){float c=(.12+.26*aR.x);float g=aR.y*6.2832+uFase*(.10+.22*aR.z),h=aR.w*6.2832+uFase*.13;',
        ' float k=.5+2.1*aR.z,dob=k*s;vec3 q=vec3(sin(dob)/k,(1.-cos(dob))/k+.05*sin(s*8.+aR.x*9.),.10*sin(s*6.+aR.x*9.))*c*1.5;',
        ' q.xy=mat2(cos(g),sin(g),-sin(g),cos(g))*q.xy;q.xz=mat2(cos(h),sin(h),-sin(h),cos(h))*q.xz;return q;}',
        'void main(){vec3 o=aS.xyz;o.y=.25+mod(o.y-uFase*(.05+.07*aS.w),9.);o.x+=.35*sin(uFase*.21+aS.w*40.);o.z+=.3*sin(uFase*.17+aS.w*70.);',
        ' vec3 p=o+curva(position.x),t=curva(position.x+.02)-curva(position.x-.02);',
        ' vec3 v=p-cameraPosition;float d=length(v);vec3 n=cross(t,v);n/=max(length(n),1e-5);',
        ' float fina=.0048,w=max(fina,d*uPx*.62);p+=n*position.y*w;',
        ' vec3 luz=vec3(.0045,.003,.0022);',
        ' for(int i=0;i<12;i++){vec3 l=uLug[i],a=altoF(l),b=peF(l),e=b-a;float h=clamp(dot(o-a,e)/dot(e,e),0.,1.);float r=length(o-a-e*h)/mix(.12,.95,h);luz+=uCor[i]*exp(-r*r*1.6);}',
        ' vC=luz*fina/w*smoothstep(2.,5.,d)*smoothstep(.25,.9,o.y)*smoothstep(9.2,7.6,o.y)*uEnt.w;vL=position.x*2.;',
        ' gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'
      ].join('\n'),
      fragmentShader: 'varying vec3 vC;varying float vL;void main(){gl_FragColor=vec4(min(vC*3.4*(1.-vL*vL*.8),vec3(6.)),1.);}'
    });
    var mlFi = new T.Mesh(gFi, mFi); mlFi.name = 'palco-fiapos'; mlFi.frustumCulled = false; mlFi.layers.set(ORQ.SO_CAMERA); mlFi.renderOrder = 6; grupo.add(mlFi);

    /* ================= reflexo do piso ================= */
    var alvo = null, camR = new T.PerspectiveCamera(), PV = new T.Matrix4();
    var pos = new T.Vector3(), olha = new T.Vector3(), cima = new T.Vector3(), plano = new T.Plane(), pl4 = new T.Vector4(), q4 = new T.Vector4(), Yp = new T.Vector3(0, 1, 0), P0 = new T.Vector3(0, -.004, 0);
    camR.layers.set(0);
    function preparaAlvo(esc) {
      var w = Math.max(2, Math.round(render.px * esc)), h = Math.max(2, Math.round(render.py * esc));
      if (alvo && alvo.width === w && alvo.height === h) return;
      if (alvo) { alvo.depthTexture.dispose(); alvo.dispose(); }
      alvo = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, samples: 0 });
      alvo.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType);
      uDisco.tRef.value = alvo.texture; uDisco.tProf.value = alvo.depthTexture; uDisco.uAltRef.value = h;
    }
    function reflete(R) {
      var esc = R.cfg().reflexo, cam = ctx.camera;
      if (!(esc > 0) || cam.position.y < .05 || !grupo.visible) { uDisco.uRef.value = 0; return; }
      preparaAlvo(esc);
      /* câmera do outro lado do espelho (plano y = 0) */
      pos.setFromMatrixPosition(cam.matrixWorld); olha.set(0, 0, -1).transformDirection(cam.matrixWorld); cima.set(0, 1, 0).transformDirection(cam.matrixWorld);
      pos.y *= -1; olha.y *= -1; cima.y *= -1;
      camR.position.copy(pos); camR.up.copy(cima); camR.lookAt(olha.add(pos)); camR.updateMatrixWorld(); camR.matrixWorldInverse.copy(camR.matrixWorld).invert();
      camR.projectionMatrix.copy(cam.projectionMatrix);
      var e = camR.projectionMatrix.elements; e[8] *= -1;    /* a imagem espelhada inverte o deslocamento lateral do enquadramento */
      /* corta o que está abaixo do piso: o plano da frente da câmera passa a ser o próprio piso */
      plano.setFromNormalAndCoplanarPoint(Yp, P0).applyMatrix4(camR.matrixWorldInverse);
      pl4.set(plano.normal.x, plano.normal.y, plano.normal.z, plano.constant);
      q4.set((Math.sign(pl4.x) + e[8]) / e[0], (Math.sign(pl4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      pl4.multiplyScalar(2 / pl4.dot(q4)); e[2] = pl4.x; e[6] = pl4.y; e[10] = pl4.z + 1; e[14] = pl4.w;
      camR.projectionMatrixInverse.copy(camR.projectionMatrix).invert();
      PV.multiplyMatrices(camR.projectionMatrix, camR.matrixWorldInverse);
      uDisco.uMatRef.value.copy(PV); uDisco.uInvRef.value.copy(PV).invert();
      var r = R.r, ant = r.getRenderTarget();
      mlDisco.visible = false;
      r.setRenderTarget(alvo); r.clear(); r.render(cena, camR); r.setRenderTarget(ant);
      mlDisco.visible = true; uDisco.uRef.value = 1;
    }

    /* ================= feixe de cada agente: a luz conta o estado ================= */
    var quente = new T.Color('#ffc98a'), branco = new T.Color('#ffe9cc'), vermelho = new T.Color(ORQ.cor.no), corT = new T.Color();
    var F = ORQ.agentes.map(function (a) { return { cor: new T.Color(a.cor).lerp(quente, .5), base: new T.Color(a.cor), k: 0, clarao: 0, humor: '' }; });

    var mFxK = 1;
    function atualizar(dt, t, b) {
      var c = ctx.clima, p = c.palco === undefined ? 1 : c.palco, calmo = ctx.parado ? 0 : 1, s = 1 - Math.exp(-6 * dt), x;
      grupo.visible = p > .002; mlFi.visible = !ctx.parado;
      U.uFase.value = (U.uFase.value + dt * calmo * (1 - .94 * c.tensao) * (1 + .6 * c.tutti)) % 3600;
      U.uClima.value.set(c.tensao, c.tutti, c.espera);
      /* o palco acende por partes: borda, piso e furos, pilhas (uma a uma), panos, feixes */
      U.uEnt.value.set(m.suave(0, .3, p), m.suave(.12, .5, p), m.suave(.35, .9, p), m.suave(.55, 1, p));
      for (x = 0; x < N; x++) {
        var e = ctx.estados[x], f = F[x], forca, som = Math.sin(TAU * b / 4), entra = m.suave(.25 + .035 * x, .5 + .035 * x, p);
        if (e.humor === 'feliz' && f.humor !== 'feliz') f.clarao = 1;
        f.humor = e.humor; f.clarao = m.segue(f.clarao, 0, 2.4, dt);
        if (e.humor === 'duvida') { corT.copy(vermelho); forca = 1.5 + (ctx.parado ? 0 : .55 * Math.sin(TAU * b / 2)); }      /* 0,75 vez por segundo */
        else if (e.humor === 'espera') { corT.copy(branco); forca = 1.25 + (ctx.parado ? 0 : .35 * som); }
        else if (e.humor === 'trabalhando') { corT.copy(f.base).lerp(quente, .45 + .15 * c.tutti); forca = .95 + .3 * e.acento; }
        else { corT.copy(f.base).lerp(quente, .55); forca = e.humor === 'feliz' ? .5 : .3; }
        forca *= e.luz * (e.humor === 'duvida' ? 1 : m.mistura(1, .36, c.tensao)) * (1 + .5 * c.tutti);
        forca = m.mistura(forca * (1 - .6 * c.solo), Math.max(forca, 1.1), e.foco);      /* em solo, o feixe dele manda */
        f.k = m.segue(f.k, forca, 7, dt); f.cor.lerp(corT, dt > 0 ? s : 0);
        var k = (f.k + f.clarao * .9 * e.luz) * entra;
        U.uCor.value[x].set(f.cor.r * k, f.cor.g * k, f.cor.b * k);
        k = e.luz * entra; U.uAg.value[x].set(f.base.r * k, f.base.g * k, f.base.b * k);
        U.uPil.value[x] = (.16 + .5 * e.luz) * entra * (1 + .25 * c.tutti);
      }
      /* com a frase virada para a plateia, os feixes baixam para não lavar o bordado */
      var limpo = ctx.tapecaria && ctx.tapecaria.lado === 'direito' ? .30 : 1; mFxK = dt > 0 ? m.segue(mFxK, limpo, 3, dt) : mFxK; U.uEnt.value.w *= mFxK;
      uFi.uPx.value = 2 * Math.tan(ctx.camera.fov * Math.PI / 360) / Math.max(2, render.py || 720);
    }

    function qualidade(n) {
      mlFi.geometry.setDrawRange(0, SG * 6 * (n >= 3 ? FIAPOS : n === 2 ? 140 : 70));
      if (!(render.cfg().reflexo > 0) && alvo) { alvo.depthTexture.dispose(); alvo.dispose(); alvo = null; uDisco.tRef.value = null; uDisco.tProf.value = null; uDisco.uRef.value = 0; }
    }
    qualidade(render.nivel);
    atualizar(0, 0, 0);

    return { atualizar: atualizar, antes: reflete, qualidade: qualidade, grupo: grupo };
  };
})();
