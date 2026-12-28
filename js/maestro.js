/* Orquestra de Agentes · maestro
   A pessoa que administra os agentes: um alfaiate que rege com uma agulha gigante.
   Uma malha só (uma chamada de desenho), com ossos: casaca, fita métrica, cabeça, mãos e agulha.
   Ele olha para -Z (a orquestra); a plateia o vê de costas. A direita dele é +X.

   API: agulha(v) = centro do fundo da agulha, onde os 12 fios se encontram (mundo); mao(v) = mão direita (mundo).
   A regência segue o 4/4 do caderno: oito âncoras, Hermite cúbica e tempo quíntico. O tempo cai exatamente na batida. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, C = ORQ.cor, PI = Math.PI;

  /* tipos de superfície, lidos pelo shader (atributo aTec.x) */
  var LISO = 0, PANO = 1, PONTO = 2, MADEIRA = 3, ALINHAVO = 4, AGULHA = 5, FITA = 6;

  /* ================= ferramentas de modelagem ================= */

  /* malha paramétrica: fn(u, v, saida) com u e v de 0 a 1. Normais por diferença, viradas para fora do eixo do corpo.
     o.anel = u dá a volta; o.dentro = virada para dentro (forro); o.uv = [largura, comprimento] em unidades de cena */
  function superficie(nu, nv, fn, o) {
    o = o || {};
    var W = nu + 1, n = W * (nv + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [],
      p = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), d = new T.Vector3(), nn = new T.Vector3(), e = 1e-3, i, j, k, soma = 0;
    function lim(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    for (j = 0; j <= nv; j++) {
      var meio = new T.Vector3();
      for (i = 0; i <= nu; i++) {
        k = j * W + i; var u = i / nu, v = j / nv;
        fn(u, v, p); pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z;
        uv[k * 2] = u * (o.uv ? o.uv[0] : 1); uv[k * 2 + 1] = v * (o.uv ? o.uv[1] : 1);
        var vv = v;
        for (var t = 0; t < 2; t++) {
          fn(o.anel ? u + e : lim(u + e), vv, a); fn(o.anel ? u - e : lim(u - e), vv, b); fn(u, lim(vv + e), c); fn(u, lim(vv - e), d);
          a.sub(b); c.sub(d); nn.crossVectors(a, c);
          if (nn.lengthSq() > 1e-16) break;
          vv = v < .5 ? v + .015 : v - .015;   /* polo: usa a normal de um anel logo ao lado */
        }
        nn.normalize(); nor[k * 3] = nn.x; nor[k * 3 + 1] = nn.y; nor[k * 3 + 2] = nn.z;
        if (i < nu) meio.add(p);
      }
      meio.multiplyScalar(1 / nu);
      for (i = 0; i <= nu; i++) {
        k = (j * W + i) * 3; var ex = o.eixo ? o.eixo[0] : o.anel ? meio.x : 0, ez = o.eixo ? o.eixo[1] : o.anel ? meio.z : 0;
        soma += nor[k] * (pos[k] - ex) + nor[k + 2] * (pos[k + 2] - ez) + (o.anel ? 0 : nor[k + 1] * .02);
      }
    }
    var vira = (soma < 0) !== !!o.dentro;
    if (vira) for (i = 0; i < nor.length; i++) nor[i] = -nor[i];
    for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) {
      var A = j * W + i, B = A + 1, D = A + W, E = D + 1;
      if (vira) idx.push(A, E, B, A, D, E); else idx.push(A, B, E, A, E, D);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    g.setIndex(idx); return g;
  }

  /* lê uma tabela [[y, a, b, c...], ...] com curva suave entre as linhas */
  function tabela(tab) {
    var n = tab.length, w = tab[0].length, r = new Array(w);
    return function (y) {
      var i = 0; while (i < n - 2 && y > tab[i + 1][0]) i++;
      var A = tab[i], B = tab[i + 1], P = tab[Math.max(0, i - 1)], Q = tab[Math.min(n - 1, i + 2)], h = B[0] - A[0] || 1e-6, t = m.limita((y - A[0]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      for (var k = 1; k < w; k++) {
        var ma = (B[k] - P[k]) / ((B[0] - P[0]) || 1e-6) * h, mb = (Q[k] - A[k]) / ((Q[0] - A[0]) || 1e-6) * h;
        r[k] = A[k] * (2 * t3 - 3 * t2 + 1) + ma * (t3 - 2 * t2 + t) + B[k] * (3 * t2 - 2 * t3) + mb * (t3 - t2);
      }
      return r;
    };
  }
  /* raio de uma superelipse (n = 2 é elipse; maior fica mais quadrada) */
  function sup(c, s, n) { return Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n); }
  function sino(x, l) { return Math.exp(-x * x / (l * l)); }

  /* ---------- medidas do corpo (pés em y = 0) ---------- */
  var OMBRO = { x: .262, y: 1.525, z: .005 }, L1 = .375, L2 = .355, MAO = 1.2;
  var AG_FUNDO = .84;   /* da mão ao centro do fundo da agulha */

  var tTorso = tabela([ /* y, meia largura, frente, costas, quadratura */
    [1.00, .204, .134, .146, 2.2], [1.08, .196, .130, .138, 2.2], [1.18, .212, .142, .147, 2.25], [1.30, .248, .158, .162, 2.3],
    [1.42, .287, .166, .170, 2.4], [1.50, .322, .160, .168, 2.6], [1.56, .322, .142, .156, 2.6], [1.60, .272, .122, .140, 2.5],
    [1.635, .172, .106, .122, 2.2], [1.66, .122, .094, .106, 2.1], [1.68, .104, .088, .096, 2]]);
  /* a = 0 é a frente (-Z), ±PI são as costas */
  function torsoCru(a, y, v) {
    var t = tTorso(y), c = Math.cos(a), s = Math.sin(a), r = sup(c, s, t[4]), f = Math.abs(Math.atan2(Math.sin(a - PI), Math.cos(a - PI)));
    var k = 0;
    k += .013 * sino(f - .62, .34) * sino(y - 1.43, .11);                       /* omoplatas */
    k -= .010 * sino(f, .13) * m.suave(1.02, 1.12, y) * (1 - m.suave(1.5, 1.58, y));   /* sulco das costas */
    k += .0035 * Math.sin(y * 92 + f * 5) * sino(y - 1.1, .06) * m.suave(.4, 1.2, f);    /* pregas de cintura marcada */
    return v.set(s * r * (t[1] + k), y, -c * r * ((c > 0 ? t[2] : t[3]) + k));
  }
  var _a = new T.Vector3(), _b = new T.Vector3(), _c = new T.Vector3(), _d = new T.Vector3();
  function torso(a, y, fora, v, nor) {
    torsoCru(a + .01, y, _a).sub(torsoCru(a - .01, y, _b)); torsoCru(a, y + .004, _c).sub(torsoCru(a, y - .004, _d));
    _c.cross(_a).normalize();                                                    /* para fora do corpo */
    torsoCru(a, y, v); if (_c.x * v.x + _c.z * v.z < 0) _c.negate();
    if (nor) nor.copy(_c);
    return v.addScaledVector(_c, fora);
  }

  /* cauda da casaca: lado +1 é a direita dele. u 0 = fenda no meio das costas, 1 = borda que corre para a frente */
  function caudaPonto(lado, u, v, fora, s) {
    var borda = m.mistura(1.80, .78, Math.pow(m.suave(0, 1, v * 1.02), .9)), ini = m.mistura(-.07, .36, Math.pow(v, 1.25)), beta = ini + (borda - ini) * u;
    var rx = m.mistura(.199, .410, Math.pow(v, .95)), rz = m.mistura(.139, .330, Math.pow(v, .85));
    var L = .72 - .13 * u * u - .035 * Math.pow(u, 7) - .05 * Math.pow(1 - u, 6);
    var dobra = .026 * v * Math.sin(u * PI * 3.1 + 2.4) + .012 * v * Math.sin(u * PI * 6.3 + lado);
    return s.set(lado * Math.sin(beta) * (rx + dobra + fora), 1.04 - v * L, Math.cos(beta) * (rz + dobra + fora));
  }

  /* manga, no espaço do braço esticado para baixo: t = distância do ombro */
  var tManga = tabela([[-.098, .002], [-.088, .044], [-.055, .080], [0, .100], [.08, .105], [.2, .096], [.33, .089], [.40, .089], [.5, .083], [.62, .077], [.665, .079], [.69, .080]]);
  function mangaPonto(lado, ang, t, fora, v) {
    var c = Math.cos(ang), s = Math.sin(ang), r = tManga(t)[1];
    r += .0065 * Math.sin(t * 78 + c * 1.4) * sino(t - .375, .085) * (.5 + .5 * s) + .0035 * Math.sin(t * 46 + ang * 2) * m.suave(0, .12, t) * (1 - m.suave(.6, .68, t));
    return v.set(lado * OMBRO.x + c * (r + fora) * .97, OMBRO.y - t, OMBRO.z + s * (r + fora) * 1.04);
  }

  /* cabeça: madeira esculpida, planos suaves no lugar do rosto */
  var CAB = { x: 0, y: 1.892, z: -.006 };
  function cabeca(d, v) {
    var baixo = m.suave(.1, -1, d.y), fr = m.suave(-.2, -.95, d.z);
    var rx = .163 * (1 - .27 * baixo), ry = .214, rz = .186 * (1 - .10 * baixo * (d.z > 0 ? 1.6 : 0));
    v.set(d.x * rx, d.y * ry, d.z * rz);
    v.z -= fr * (.020 * sino(d.x, .13) * sino(d.y + .12, .22) - .013 * (sino(d.x - .34, .2) + sino(d.x + .34, .2)) * sino(d.y - .06, .17) + .010 * sino(d.x, .3) * sino(d.y + .72, .2));
    return v;
  }
  var REDE = new T.Vector3(-.16, .80, .58).normalize(), RX = new T.Vector3(0, 0, 1).cross(REDE).normalize(), RY = new T.Vector3().crossVectors(REDE, RX);
  /* cabelo: um volume penteado para trás, com sulcos de goiva que giram a partir do redemoinho */
  function cabelo(d, v) {
    cabeca(d, v);
    var w = d.z * .74 + d.y * .98 + d.x * .26 + .03 * Math.sin(d.x * 8 + 1) * m.suave(.1, -.5, d.z) + .0 - .16 * sino(Math.abs(d.x) - .98, .16) * sino(d.y + .1, .25), k = m.suave(-.03, .15 + .14 * m.suave(-.2, -.8, d.z), w);
    var th = Math.acos(m.limita(d.dot(REDE), -1, 1)), ph = Math.atan2(d.dot(RY), d.dot(RX)) + 1.25 * th;
    /* mechas largas e desiguais, com fios mais finos dentro de cada uma */
    var pq = ph + .45 * Math.sin(ph * 2 + 1.1) + .16 * Math.sin(ph * 5 + th * 2), g1 = Math.pow(Math.abs(Math.sin(pq * 4 + .5 * Math.sin(th * 2.6))), .5), g2 = Math.pow(Math.abs(Math.sin(pq * 13 + th * 2.2 + Math.sin(ph * 3))), .7);
    var g = .68 * g1 + .32 * g2, mostra = m.suave(.04, .55, th), tufo = Math.sin(pq * 4 + 1.2) * Math.sin(th * 2.1);
    var e = .017 + .030 * m.suave(-.2, .7, d.y) + .050 * sino(d.x - .25, .5) * sino(d.y - .74, .30) * m.suave(.45, -.55, d.z) + .020 * sino(d.y - .25, .4) * m.suave(.2, .8, d.z) - .012 * m.suave(-.1, -.5, d.y);
    e *= 1 - .50 * sino(Math.abs(d.x) - 1, .55) * m.suave(.55, -.05, d.y);   /* curto dos lados e na nuca, cheio em cima */
    e += (.015 * (g - .6) + .007 * tufo) * mostra * m.suave(-.75, -.1, d.y);
    v.addScaledVector(d, k * e - (1 - k) * .016);
    cabelo.sulco = m.mistura(1, g, mostra);
    return v;
  }

  /* ================= regência ================= */
  /* âncoras do 4/4 na visão dele (x para a direita): preparo e tempo, alternados */
  var ANC = [[0, 1, -.08], [0, 0, .10], [.12, .38, -.30], [-.50, .08, -.15], [-.28, .42, .35], [.52, .08, .15], [.36, .46, -.25], [.08, .12, -.10]];
  function regencia(b, s) {
    var c = m.fract((b + .5) / 4) * 8, i = Math.min(7, Math.floor(c)), t = c - i, A = ANC[i], B = ANC[(i + 1) % 8];
    var a = i % 2 ? 1.6 : .4, z = 2 - a, t3 = t * t * t;
    var u = a * t + (-6 * a - 4 * z + 10) * t3 + (8 * a + 7 * z - 15) * t3 * t + (-3 * a - 3 * z + 6) * t3 * t * t, u2 = u * u, u3 = u2 * u;
    var h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2;
    s.x = A[0] * (1 - h2) + A[2] * h1 + B[0] * h2 + B[2] * h3;
    s.y = A[1] * (1 - h2) + B[1] * h2;
    return s;
  }

  /* ================= material ================= */
  function material(fita) {
    var mt = ORQ.materialPecas({ rimForca: .12 }), base = mt.onBeforeCompile;
    mt.side = T.DoubleSide;
    Object.assign(mt.userData.u, {
      uNasce: { value: new T.Vector4(1, 1, 1, 0) },   /* agulha, alinhavo, corpo, brilho de nascer */
      uFio: { value: 1 }, uFoco: { value: new T.Color('#ffdcb0').multiplyScalar(2.1) }, uAg: { value: 1 }, uFita: { value: fita }, uDet: { value: 1 },
      uBrasa: { value: new T.Color('#ff7a42') }, uFrio: { value: new T.Color('#4fc3dc') }, uOuro: { value: new T.Color(C.ouroClaro) }
    });
    mt.onBeforeCompile = function (sh, r) {
      base(sh, r);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aTec;varying vec2 vTec;varying vec3 vPo;varying highp vec2 vPan;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTec=aTec;vPo=position;vPan=uv;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vTec;varying vec3 vPo;varying highp vec2 vPan;uniform vec4 uNasce;uniform float uFio,uAg,uDet;uniform sampler2D uFita;uniform vec3 uBrasa,uFrio,uOuro,uFoco;\n' +
          ORQ.glsl.ruido + '\nbool ehT(float k){return abs(vTec.x-k)<.5;}')
        /* nascimento: a agulha corre, o alinhavo risca o contorno, o corpo se preenche dos pés à cabeça */
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' +
          'float frente=0.;bool costura=ehT(2.)||ehT(4.);' +
          'if(ehT(5.)){if(vTec.y>uNasce.x)discard;}' +
          'else if(costura){if(vTec.y>uNasce.y||(ehT(4.)&&uNasce.w<.02))discard;}' +
          'else{float yy=vTec.y<-.5?1.30+(1.6-vPo.y)*.72:vPo.y;float hh=yy/2.2*.86+.14*vn2(vec2(atan(vPo.x,vPo.z+.001)*4.,vPo.y*9.));float q=uNasce.z*1.06-hh;if(q<0.)discard;frente=(1.-smoothstep(0.,.022,q))*step(uNasce.z,.999);}')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' +
          'float tw=0.;' +
          'if(ehT(1.)){' +   /* espinha de peixe: só aparece de perto */
          ' highp float f=vPan.y+abs(fract(vPan.x*13.)-.5)*.10;float wf=fwidth(f)*420.;tw=sin(f*420.)*(1.-smoothstep(.8,2.4,wf))*uDet;' +
          ' diffuseColor.rgb*=1.+.34*tw;diffuseColor.rgb*=.86+.28*vn2(vPo.xy*7.+vPo.z*5.);' +
          ' if(vTec.y>.5){highp float ri=vPan.x*42.;float wr=fwidth(ri);diffuseColor.rgb*=mix(1.,.62,smoothstep(.30,.36,abs(fract(ri)-.5))*(1.-smoothstep(.3,.9,wr)));}' +
          '}else if(ehT(3.)){' +   /* veio da madeira */
          ' float ve=vn2(vec2(vPo.x*9.+vPo.z*6.,vPo.y*2.2))*5.+vPo.x*9.+vPo.z*5.;ve=fract(ve);ve=smoothstep(0.,.7,ve)*(1.-smoothstep(.75,1.,ve));' +
          ' diffuseColor.rgb*=.90+.13*ve;' +
          '}else if(ehT(6.)){diffuseColor.rgb*=texture2D(uFita,vPan).rgb;}')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(.10,.06,0.)*tw);')
        .replace('totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*uBrilho;',
          'float bri=vMat.z;if(costura)bri*=uFio*(1.+uNasce.w*3.);else if(ehT(5.))bri*=uAg;' +
          'if(ehT(4.))bri*=uNasce.w;' +
          'totalEmissiveRadiance+=diffuseColor.rgb*bri+uOuro*frente*1.7;')
        /* contorno de duas cores: brasa de um lado, frio do outro. É o que segura a silhueta escura no fundo escuro */
        .replace('float bordaR=', 'float fz=1.-saturate(abs(dot(normalize(vViewPosition),normal)));float fz2=fz*fz*fz;' +
          'float pesoR=ehT(1.)?1.:ehT(3.)?.35:ehT(0.)?.5:.0;' +
          'fz2=mix(fz2,fz*fz,.5);outgoingLight+=mix(uBrasa,uFrio,smoothstep(-.35,.35,normal.x))*fz2*pesoR*(.35+.65*saturate(normal.y*.7+.5))*1.15;' +
          /* canhão de luz só dele: vem do alto, do lado da plateia, e acompanha a câmera */
          'outgoingLight+=diffuseColor.rgb*uFoco*(1.-vMat.y)*pow(saturate(dot(normal,vec3(-.36,.76,.54))),1.4);\nfloat bordaR=');
    };
    mt.customProgramCacheKey = function () { return 'orq-maestro-1'; };
    return mt;
  }

  function texturaFita() {
    var N = 30;
    return ORQ.textura(2048, 128, function (g, l, a) {
      g.fillStyle = '#efe4c8'; g.fillRect(0, 0, l, a);
      var p = l / N, i, k;
      g.fillStyle = 'rgba(120,84,40,.18)'; g.fillRect(0, 0, l, 7); g.fillRect(0, a - 7, l, 7);
      for (i = 0; i < N; i++) {
        g.fillStyle = '#2a1016';
        for (k = 0; k < 5; k++) { var h = k === 0 ? 46 : 22; g.fillRect(i * p + k * p / 5 - 2.5, 0, 5, h); g.fillRect(i * p + k * p / 5 - 2, a - (k === 0 ? 24 : 12), 4, 24); }
        g.save(); g.translate(i * p + p * .5, a * .60); g.rotate(-PI / 2);
        g.fillStyle = (i + 1) % 5 ? '#2a1016' : '#8a1f35'; g.font = '800 ' + ((i + 1) % 5 ? 46 : 54) + 'px "Plus Jakarta Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(String(i + 1), 0, 0); g.restore();
      }
    }, { aniso: 8 });
  }

  /* ================= montagem ================= */
  ORQ.criarMaestro = function (ctx) {
    var raiz = new T.Group(); raiz.position.set(0, ORQ.CENA.podio, 0); ctx.cena.add(raiz);
    var ossos = [], O = {};
    function osso(nome, pai, x, y, z) {   /* posições no espaço do corpo, em repouso */
      var o = new T.Bone(); o.name = nome; o.base = new T.Vector3(x, y, z);
      o.position.set(x, y, z); if (pai) { o.position.sub(pai.base); pai.add(o); } else raiz.add(o);
      o.k = ossos.length; ossos.push(o); O[nome] = o; return o;
    }
    osso('quadril', null, 0, .95, 0); osso('peito', O.quadril, 0, 1.08, 0); osso('pescoco', O.peito, 0, 1.62, .01); osso('cab', O.pescoco, 0, 1.73, .01);
    [1, -1].forEach(function (s) {
      var L = s > 0 ? 'D' : 'E', p = -s;   /* p = lado do polegar */
      osso('clav' + L, O.peito, s * .07, 1.50, 0);
      osso('pe' + L, null, s * .15, 0, 0);
      osso('braco' + L, null, s * OMBRO.x, OMBRO.y, OMBRO.z); osso('ante' + L, null, s * OMBRO.x, OMBRO.y - L1, OMBRO.z);
      var w = OMBRO.y - L1 - L2, X = s * OMBRO.x;
      var mao = osso('mao' + L, null, X, w, OMBRO.z), k = MAO;
      osso('ind' + L, mao, X + p * .036 * k, w - .112 * k, OMBRO.z); osso('indb' + L, O['ind' + L], X + p * .036 * k, w - .166 * k, OMBRO.z);
      osso('out' + L, mao, X - p * .012 * k, w - .112 * k, OMBRO.z); osso('outb' + L, O['out' + L], X - p * .012 * k, w - .164 * k, OMBRO.z);
      osso('pol' + L, mao, X + p * .034 * k, w - .040 * k, OMBRO.z + .008);
      osso('cau1' + L, O.quadril, s * .10, 1.02, .13); osso('cau2' + L, O['cau1' + L], s * .11, .80, .18); osso('cau3' + L, O['cau2' + L], s * .11, .58, .22);
    });
    osso('fit1', O.peito, -.125, 1.52, .17); osso('fit2', O.fit1, -.13, 1.34, .19); osso('fit3', O.fit2, -.13, 1.16, .19); osso('fit4', O.fit3, -.13, .98, .21);
    osso('fif1', O.peito, -.12, 1.42, -.19); osso('fif2', O.fif1, -.12, 1.25, -.19);
    osso('agu', null, .3, 2.3, 0);

    var pecas = [];   /* { peca, tipo, ordem (número ou função), pesos(v) → [osso, peso, osso, peso, ...] } */
    function poe(geo, o, tipo, pesos, ordem) { pecas.push({ p: ORQ.peca(geo, o), tipo: tipo || 0, pesos: pesos, ordem: ordem || 0 }); }
    function fixo(nome) { var r = [O[nome], 1]; return function () { return r; }; }

    /* ---------- pesos: como cada parte acompanha os ossos ---------- */
    function pTorso(v) {
      var k = m.suave(1.0, 1.2, v.y), c = m.suave(.13, .29, Math.abs(v.x)) * m.suave(1.34, 1.52, v.y) * .7;
      return [O.quadril, (1 - k), O.peito, k * (1 - c), v.x > 0 ? O.clavD : O.clavE, k * c];
    }
    function pPerna(L) { return function (v) { var k = m.suave(.12, .90, v.y); return [O['pe' + L], 1 - k, O.quadril, k]; }; }
    function pCauda(L) {
      return function (v) {
        var q = 1 - m.suave(1.04, .90, v.y), a = m.suave(.92, .72, v.y), b = m.suave(.70, .48, v.y);
        return [O.quadril, q, O['cau1' + L], (1 - q) * (1 - a), O['cau2' + L], (1 - q) * a * (1 - b), O['cau3' + L], (1 - q) * a * b];
      };
    }
    function pManga(L) { return function (v) { var k = m.suave(L1 - .075, L1 + .075, OMBRO.y - v.y); return [O['braco' + L], 1 - k, O['ante' + L], k]; }; }

    /* ---------- casaca ---------- */
    var CASACA = '#1e1422', FORRO = '#7a1730', CETIM = '#2b1220', CALCA = '#85767c', CAMISA = '#f1e6d2', PELE = '#d9a873', PELEM = '#e8bf8e', OURO = '#e0a83c';
    poe(superficie(40, 24, function (u, v, s) { torsoCru(u * PI * 2, 1.0 + v * .672, s); }, { anel: true, uv: [1.45, .75] }), { cor: CASACA, rug: .82 }, PANO, pTorso);
    /* barra virada para dentro, fecha a casaca por baixo */
    poe(superficie(28, 1, function (u, v, s) { torsoCru(u * PI * 2, 1.0, s); s.x *= 1 - v * .25; s.z *= 1 - v * .25; s.y += v * .012; }, { anel: true, dentro: false }), { cor: FORRO, rug: .4 }, LISO, pTorso);

    [1, -1].forEach(function (s) {
      var L = s > 0 ? 'D' : 'E', pc = pCauda(L), pm = pManga(L);
      poe(superficie(14, 20, function (u, v, r) { caudaPonto(s, u, v, .006, r); }, { uv: [.42, .74] }), { cor: CASACA, rug: .82 }, PANO, pc);
      poe(superficie(9, 12, function (u, v, r) { caudaPonto(s, u, .08 + v * .92, -.006, r); }, { dentro: true }), { cor: FORRO, rug: .34 }, LISO, pc);
      poe(superficie(18, 24, function (u, v, r) { mangaPonto(s, u * PI * 2, -.0975 + v * .7875, 0, r); }, { anel: true, uv: [.6, .8] }), { cor: CASACA, rug: .82 }, PANO, pm);
      poe(superficie(20, 2, function (u, v, r) { mangaPonto(s, u * PI * 2, .69 - v * .05, -.002 - Math.min(v * 2, 1) * .016, r); }, { anel: true, dentro: true }), { cor: FORRO, rug: .4 }, LISO, pm);
      /* punho da camisa */
      var tp = tabela([[0, .052], [.02, .060], [.055, .061], [.062, .057], [.066, .046]]);
      poe(superficie(20, 7, function (u, v, r) { var a = u * PI * 2, q = tp(v * .066)[1]; r.set(s * OMBRO.x + Math.cos(a) * q, OMBRO.y - .665 - v * .066, OMBRO.z + Math.sin(a) * q); }, { anel: true }), { cor: CAMISA, rug: .7 }, LISO, pm);
      [0, 1, 2].forEach(function (k) { mangaPonto(s, PI * .5 + s * -.35, .565 + k * .034, .004, _b); poe(new T.SphereGeometry(1, 7, 5), { cor: OURO, met: 1, rug: .25, em: ORQ.matriz(_b.x, _b.y, _b.z, 0, 0, 0, .011, .011, .007) }, LISO, pm); });

      /* ---------- calça com vinco e sapato de verniz ---------- */
      var tl = tabela([[.055, .082, .092], [.09, .080, .090], [.30, .076, .080], [.52, .082, .088], [.72, .096, .104], [.93, .100, .115]]);
      poe(superficie(20, 16, function (u, v, r) {
        var y = .055 + v * .875, a = u * PI * 2, c = Math.cos(a), q = tl(y), k = m.suave(.06, .9, y), x0 = s * m.mistura(.150, .092, k);
        var vin = .012 * (sino(Math.atan2(Math.sin(a - PI / 2), Math.cos(a - PI / 2)), .16) + sino(Math.atan2(Math.sin(a + PI / 2), Math.cos(a + PI / 2)), .16)) * (1 - m.suave(.7, .9, y));
        var quebra = .006 * Math.sin(y * 85) * (1 - m.suave(.07, .20, y)) + .004 * Math.sin(y * 60 + a) * sino(y - .5, .07);
        r.set(x0 + c * (q[1] + quebra), y, Math.sin(a) * (q[2] + vin + quebra) + .012 * (1 - k));
      }, { anel: true, uv: [.55, .9] }), { cor: CALCA, rug: .78 }, PANO, pPerna(L), 1);
      poe(superficie(2, 20, function (u, v, r) {   /* galão de cetim na lateral da calça */
        var y = .075 + v * .80, q = tl(y), k = m.suave(.06, .9, y), a = (u - .5) * .42; r.set(s * m.mistura(.150, .092, k) + s * Math.cos(a) * (q[1] + .004), y, Math.sin(a) * q[2] + .012 * (1 - k));
      }), { cor: '#5a1528', rug: .3 }, LISO, pPerna(L));
      var sap = new T.SphereGeometry(1, 16, 10), ps = sap.attributes.position;
      for (var i = 0; i < ps.count; i++) {
        _b.fromBufferAttribute(ps, i); var fz = -_b.z;   /* bico para -Z */
        ps.setXYZ(i, _b.x * (.066 - .010 * Math.max(0, fz) + .006 * sino(fz - .35, .3)), Math.max(-.030, _b.y * (.058 - .020 * m.suave(0, .9, fz))) + .032, -.052 + _b.z * .150);
      }
      sap.computeVertexNormals();
      poe(sap, { cor: '#0d0a0e', rug: .14, em: ORQ.matriz(s * .152, 0, 0, 0, -s * .20, 0) }, LISO, fixo('pe' + L));
      poe(ORQ.caixa(.092, .030, .082, .010, 2), { cor: '#1a0f10', rug: .5, em: ORQ.matriz(s * .150, .012, .055, 0, -s * .20, 0) }, LISO, fixo('pe' + L));

      /* ---------- mão: palma, polegar e quatro dedos (o indicador é solto dos outros três) ---------- */
      var X = s * OMBRO.x, w = OMBRO.y - L1 - L2, z = OMBRO.z, p = -s, k = MAO, pmao = fixo('mao' + L);
      var tpal = tabela([[-.03, .028, .026], [.0, .030, .026], [.03, .040, .028], [.07, .050, .027], [.105, .049, .023], [.122, .040, .016], [.128, .004, .003]]);
      poe(superficie(20, 14, function (u, v, r) { var a = u * PI * 2, t = -.03 + v * .158, q = tpal(t), c = Math.cos(a), e = Math.sin(a), g = sup(c, e, 2.7); r.set(X + c * g * q[1] * k, w - t * k, z + e * g * q[2] * k); }, { anel: true }), { cor: PELEM, rug: .5 }, MADEIRA, pmao);
      function cap(x1, y1, z1, x2, y2, z2, r, dono) { poe(ORQ.haste([X + x1 * k, w - y1 * k, z + z1 * k], [X + x2 * k, w - y2 * k, z + z2 * k], r * k, 7), { cor: PELEM, rug: .5 }, MADEIRA, fixo(dono)); }
      cap(p * .036, .112, 0, p * .038, .160, 0, .0148, 'ind' + L); cap(p * .038, .166, 0, p * .038, .208, 0, .0135, 'indb' + L);
      [[.0115, .118, .168, .218], [-.0125, .117, .166, .212], [-.036, .110, .152, .190]].forEach(function (f, j) {
        cap(p * f[0], f[1], 0, p * f[0], f[2], 0, .0148 - j * .0006, 'out' + L); cap(p * f[0], f[2] + .004, 0, p * f[0], f[3], 0, .0136 - j * .0006, 'outb' + L);
      });
      poe(new T.SphereGeometry(1, 12, 9), { cor: PELEM, rug: .5, em: ORQ.matriz(X + p * .030 * k, w - .050 * k, z + .012 * k, 0, 0, p * .35, .024 * k, .044 * k, .022 * k) }, MADEIRA, pmao);
      cap(p * .036, .044, .010, p * .066, .092, .018, .0168, 'pol' + L); cap(p * .067, .095, .018, p * .074, .130, .016, .0145, 'pol' + L);
    });
    /* quadril da calça e faixa */
    poe(superficie(36, 8, function (u, v, r) { var a = u * PI * 2, y = .80 + v * .25, k = m.suave(.80, .92, y); r.set(Math.sin(a) * m.mistura(.10, .188, k), y, -Math.cos(a) * m.mistura(.050, .122, k)); }, { anel: true, uv: [1.1, .3] }), { cor: CALCA, rug: .78 }, PANO, fixo('quadril'), 1);

    /* ---------- peito: camisa, colete, lapelas, gola e gravata ---------- */
    poe(superficie(14, 20, function (u, v, r) { var y = 1.12 + v * .535; torso((u - .5) * 2 * (.46 + .75 * v * v), y, .003, r); }, { uv: [.3, .6] }), { cor: CAMISA, rug: .62 }, LISO, pTorso);
    poe(superficie(24, 8, function (u, v, r) { var x = (u - .5) * 2, ax = Math.abs(x), b0 = .955 + .05 * Math.abs(ax - .32) / .68, y = m.mistura(b0, 1.17 + .24 * ax, v); torso(x * .50, Math.max(1.0, y), .009, r); r.y = y; }), { cor: '#d9c9ac', rug: .55 }, LISO, pTorso);
    /* lapela + gola: uma fita só, da frente esquerda à frente direita, passando pela nuca */
    var tIn = tabela([[0, .40, 1.005], [.16, .40, 1.20], [.34, .56, 1.46], [.50, .92, 1.60], [.68, 1.75, 1.665], [1, PI, 1.675]]);
    var tFora = tabela([[0, .52, 1.005], [.14, .84, 1.26], [.24, 1.02, 1.42], [.33, .93, 1.475], [.40, 1.10, 1.51], [.52, 1.38, 1.575], [.70, 2.05, 1.612], [1, PI, 1.600]]);
    function gola(u, v, r) {   /* u 0..1 atravessa a largura; v 0..1 vai de um lado ao outro */
      var q = v * 2 - 1, s = q < 0 ? -1 : 1, k = 1 - Math.abs(q), a = tIn(k), a1 = a[1], y1 = a[2], b = tFora(k), alt = Math.sin(PI * m.limita(u * .92 + .06, 0, 1));
      torso(s * m.mistura(a1, b[1], u), Math.min(1.678, m.mistura(y1, b[2], u)), .007 + .014 * alt * (.6 + .4 * m.suave(.5, .8, k)), r);
      r.y += .030 * (1 - u) * (1 - u) * m.suave(.5, .75, k);   /* a gola fica em pé na nuca */
      return r;
    }
    function golaV(v) { return v < .5 ? 1 - v * 2 : 1; }
    poe(superficie(5, 50, function (u, v, r) { gola(u, v, r); }, { uv: [.1, 1.4] }), { cor: CETIM, rug: .30 }, LISO, pTorso);
    /* colarinho e gravata-borboleta */
    var tc = tabela([[0, .083], [.03, .084], [.075, .088], [.082, .086], [.083, .078]]);
    poe(superficie(30, 8, function (u, v, r) { var a = u * PI * 2, q = tc(v * .083)[1]; r.set(Math.sin(a) * q, 1.655 + v * .083 - .018 * Math.max(0, Math.cos(a)), .004 - Math.cos(a) * q * .96); }, { anel: true }), { cor: CAMISA, rug: .6 }, LISO, fixo('peito'));
    [1, -1].forEach(function (s) { poe(superficie(12, 8, function (u, v, r) { var a = u * PI * 2, e = .014 + .030 * Math.sin(PI * .62 * v + .2); r.set(s * (.008 + v * .072), 1.652 + Math.cos(a) * e, -.102 + v * .012 + Math.sin(a) * .014 * (1 - .4 * v)); }, { anel: true }), { cor: '#7a1730', rug: .34 }, LISO, fixo('peito')); });
    poe(new T.SphereGeometry(1, 10, 8), { cor: '#7a1730', rug: .34, em: ORQ.matriz(0, 1.652, -.107, 0, 0, 0, .015, .018, .013) }, LISO, fixo('peito'));
    /* botões: dois na cintura das costas (marca da casaca), três de cada lado na frente */
    function botaozinho(a, y, r) { var n = new T.Vector3(); torso(a, y, .010, _b.clone(), n); torso(a, y, .010, _d.clone()); var pt = torso(a, y, .010, new T.Vector3(), n); var M = new T.Matrix4().compose(pt, new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), n), new T.Vector3(r, r, r * .55)); poe(new T.SphereGeometry(1, 10, 6), { cor: OURO, met: 1, rug: .22, em: M }, LISO, pTorso); }
    [1, -1].forEach(function (s) { botaozinho(s * (PI - .42), 1.055, .023); [0, 1, 2].forEach(function (k) { botaozinho(s * (.66 + k * .10), 1.06 + k * .075, .015); }); });

    /* ---------- cabeça ---------- */
    poe(superficie(20, 6, function (u, v, r) { var a = u * PI * 2, y = 1.60 + v * .15, q = .070 + .008 * v; r.set(Math.sin(a) * q, y, .012 - Math.cos(a) * q); }, { anel: true }), { cor: PELE, rug: .5 }, MADEIRA, function (v) { var k = m.suave(1.62, 1.74, v.y); return [O.pescoco, 1 - k, O.cab, k]; });
    function esfera(nx, ny, fn) {
      var g = new T.SphereGeometry(1, nx, ny), q = g.attributes.position, d = new T.Vector3(), i;
      for (i = 0; i < q.count; i++) { d.fromBufferAttribute(q, i).normalize(); fn(d, _b); q.setXYZ(i, CAB.x + _b.x, CAB.y + _b.y, CAB.z + _b.z); }
      g.computeVertexNormals();
      /* emenda da esfera: iguala a normal da primeira e da última coluna */
      var no = g.attributes.normal, W = nx + 1; for (i = 0; i <= ny; i++) { _c.fromBufferAttribute(no, i * W); _d.fromBufferAttribute(no, i * W + nx); _c.add(_d).normalize(); no.setXYZ(i * W, _c.x, _c.y, _c.z); no.setXYZ(i * W + nx, _c.x, _c.y, _c.z); }
      return g;
    }
    poe(esfera(26, 18, cabeca), { cor: PELE, rug: .48 }, MADEIRA, fixo('cab'));
    /* a malha do cabelo nasce no redemoinho e gira junto com as mechas: os sulcos seguem as linhas da malha, sem serrilha */
    (function () {
      var d = new T.Vector3(), c1 = new T.Color('#2a1810'), c2 = new T.Color('#7d5136'), nu = 104, nv = 20;
      function fio(u, v, r) {
        var th = .02 + v * 2.55, a = u * PI * 2 - 1.25 * th, q = Math.sin(th);
        d.copy(REDE).multiplyScalar(Math.cos(th)).addScaledVector(RX, Math.cos(a) * q).addScaledVector(RY, Math.sin(a) * q).normalize();
        cabelo(d, r); r.x += CAB.x; r.y += CAB.y; r.z += CAB.z; return r;
      }
      var g = superficie(nu, nv, fio, { anel: true }), cor = new Float32Array((nu + 1) * (nv + 1) * 3), i, j, k;
      for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) { fio(i / nu, j / nv, _b); k = m.limita(cabelo.sulco, 0, 1); k *= k; var o = (j * (nu + 1) + i) * 3; cor[o] = m.mistura(c1.r, c2.r, k); cor[o + 1] = m.mistura(c1.g, c2.g, k); cor[o + 2] = m.mistura(c1.b, c2.b, k); }
      g.setAttribute('color', new T.BufferAttribute(cor, 3)); poe(g, { rug: .42 }, LISO, fixo('cab'));
    })();
    [1, -1].forEach(function (s) {
      poe(new T.TorusGeometry(.027, .0105, 6, 12), { cor: PELE, rug: .5, em: ORQ.matriz(s * .163, 1.868, .012, 0, s * (PI / 2 - .38), 0, .95, 1.35, 1) }, MADEIRA, fixo('cab'));
      poe(new T.SphereGeometry(1, 10, 8), { cor: '#b98552', rug: .6, em: ORQ.matriz(s * .157, 1.868, .010, 0, 0, 0, .008, .030, .022) }, MADEIRA, fixo('cab'));
    });

    /* ---------- fita métrica: enrola no pescoço e uma ponta cai nas costas ---------- */
    (function () {
      /* x, y, z, normal x, y, z */
      var K = [[-.135, 1.10, -.186, -.2, 0, -1], [-.135, 1.26, -.196, -.2, .05, -1], [-.130, 1.44, -.192, -.2, .2, -1], [-.130, 1.565, -.140, -.35, .6, -.7], [-.142, 1.668, -.015, -.75, .65, 0], [-.105, 1.712, .088, -.75, .25, .6], [0, 1.712, .138, 0, .2, 1],
        [.105, 1.700, .088, .75, .25, .6], [.142, 1.672, -.02, .85, .5, -.1], [.080, 1.630, -.136, .5, .4, -.75], [-.02, 1.622, -.160, 0, .5, -.9], [-.112, 1.660, -.108, -.55, .75, -.4], [-.172, 1.678, .000, -.5, .86, .05], [-.166, 1.625, .108, -.3, .75, .6],
        [-.145, 1.52, .183, -.12, .28, 1], [-.135, 1.36, .203, -.08, .02, 1], [-.130, 1.18, .195, -.04, -.05, 1], [-.130, 1.02, .206, 0, .05, 1], [-.130, .86, .232, 0, .1, 1], [-.130, .73, .250, 0, .1, 1]];
      var N = K.length - 1, pts = K.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }), cur = new T.CatmullRomCurve3(pts, false, 'centripetal'), P = new T.Vector3(), Q = new T.Vector3(), Nn = new T.Vector3(), LARG = .078;
      function fita(u, v, r, fora) {
        var t = m.limita(v, 0, 1); cur.getPoint(t, P); cur.getTangent(t, Q);
        var f = t * N, i = Math.min(N - 1, Math.floor(f)), h = f - i; Nn.set(m.mistura(K[i][3], K[i + 1][3], h), m.mistura(K[i][4], K[i + 1][4], h), m.mistura(K[i][5], K[i + 1][5], h));
        Nn.addScaledVector(Q, -Nn.dot(Q)).normalize(); Q.cross(Nn);
        return r.copy(P).addScaledVector(Q, (u - .5) * LARG).addScaledVector(Nn, fora - .006 * Math.pow((u - .5) * 2, 2));
      }
      function pesos(v) {
        if (v.z > .12 && v.y < 1.60) {
          var a = m.suave(1.58, 1.46, v.y), b = m.suave(1.42, 1.28, v.y), c = m.suave(1.24, 1.10, v.y), d = m.suave(1.06, .92, v.y);
          if (c > 0) return [O.fit2, (1 - c), O.fit3, c * (1 - d), O.fit4, c * d];
          return [O.peito, 1 - a, O.fit1, a * (1 - b), O.fit2, a * b];
        }
        if (v.z < -.12 && v.y < 1.52 && v.x < 0) { var e = m.suave(1.50, 1.38, v.y), g = m.suave(1.34, 1.2, v.y); return [O.peito, 1 - e, O.fif1, e * (1 - g), O.fif2, e * g]; }
        var k = m.suave(1.66, 1.72, v.y) * .4; return [O.peito, 1 - k, O.pescoco, k];
      }
      /* uv: x corre no comprimento (números), y na largura */
      var g = superficie(2, 84, function (u, v, r) { fita(u, v, r, .0035); }), t = g.attributes.uv, i, a;
      for (i = 0; i < t.count; i++) { a = t.getX(i); t.setXY(i, t.getY(i), 1 - a); }
      /* a normal precisa apontar para fora da fita, não do eixo do corpo */
      poe(g, { cor: '#fff6e2', rug: .5 }, FITA, pesos);
      for (i = 0; i < 2; i++) { cur.getPoint(i ? 1 : 0, P); poe(ORQ.caixa(LARG + .010, .034, .012, .005, 2), { cor: OURO, met: 1, rug: .28, em: ORQ.matriz(P.x, P.y, P.z, i ? -.12 : 0, 0, 0) }, LISO, pesos); }
    })();

    /* ---------- a agulha ---------- */
    var ordAg = function (v) { return m.limita((1.0 + 0 - (v.y - O.agu.base.y)) / 1.32, 0, 1); }, pag = fixo('agu'), B = O.agu.base;
    var tag = tabela([[-.27, .0012, .0012], [-.20, .0085, .0085], [-.08, .0160, .0160], [.10, .0205, .0205], [.42, .0250, .025], [.56, .029, .024], [.64, .046, .021], [.69, .061, .016], [.705, .052, .007]]);
    poe(superficie(14, 22, function (u, v, r) { var a = u * PI * 2, y = -.27 + v * .975, q = tag(y), c = Math.cos(a), s = Math.sin(a), g = 1; r.set(B.x + c * q[1] * g, B.y + y, B.z + s * q[2]); }, { anel: true }), { cor: OURO, met: 1, rug: .20, brilho: .07 }, AGULHA, pag, ordAg);
    poe(superficie(44, 10, function (u, v, r) {   /* o fundo: um aro alongado, com a borda polida */
      var a = u * PI * 2, c = Math.cos(a), s = Math.sin(a), n = 2.35, g = sup(c, s, n), x = s * g * .062, y = c * g * .168, e = 1e-3, c2 = Math.cos(a + e), s2 = Math.sin(a + e), g2 = sup(c2, s2, n);
      var tx = s2 * g2 * .062 - x, ty = c2 * g2 * .168 - y, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l, w = v * PI * 2, raio = .0235 + .005 * Math.max(0, -c), k = Math.cos(w) * raio;
      r.set(B.x + x + nx * k, B.y + AG_FUNDO + y + ny * k, B.z + Math.sin(w) * .020);
    }, { anel: true, eixo: [B.x, B.z] }), { cor: '#f0bd58', met: 1, rug: .20, brilho: .50 }, AGULHA, pag, ordAg);

    /* ---------- alinhavo: pontos de linha dourada sobre as costuras ---------- */
    var gPonto = new T.SphereGeometry(1, 5, 3), gRisco = new T.SphereGeometry(1, 4, 3), v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), ey = new T.Vector3(0, 1, 0);
    /* fn(s, saida) = caminho; pontos espaçados por igual, com ponta e folga como costura de verdade */
    function costura(fn, pesos, o0, o1, tipo, passo, grosso) {
      passo = (passo || .072) * .78; grosso = (grosso || .0078) * .62;
      var N = 60, comp = [0], i; fn(0, v0);
      for (i = 1; i <= N; i++) { fn(i / N, v1); comp.push(comp[i - 1] + v1.distanceTo(v0)); v0.copy(v1); }
      var total = comp[N], n = Math.max(2, Math.round(total / passo)), j = 0;
      for (i = 0; i < n; i++) {
        var a = total * (i + .22) / n, b = total * (i + .78) / n;
        fn(acha(a), v0); fn(acha(b), v1);
        var L = v0.distanceTo(v1) / 2; v2.copy(v1).sub(v0).normalize(); v0.add(v1).multiplyScalar(.5);
        poe(tipo === ALINHAVO ? gRisco : gPonto, { cor: tipo === ALINHAVO ? C.ouroClaro : '#e0a848', rug: .55, brilho: tipo === ALINHAVO ? 1.6 : .9, em: new T.Matrix4().compose(v0, new T.Quaternion().setFromUnitVectors(ey, v2), new T.Vector3(grosso, L, grosso)) }, tipo, pesos, m.mistura(o0, o1, i / n));
      }
      function acha(d) { while (j > 0 && comp[j] > d) j--; while (j < N - 1 && comp[j + 1] < d) j++; return (j + (d - comp[j]) / ((comp[j + 1] - comp[j]) || 1)) / N; }
    }
    costura(function (s, r) { torso(PI, 1.06 + s * .53, .003, r); }, pTorso, .30, .5, PONTO);
    costura(function (s, r) { torso(PI + (s - .5) * 3.1, 1.030, .009, r); }, pTorso, .2, .4, PONTO);
    costura(function (s, r) { gola(.93, .27 + s * .46, r); }, pTorso, .5, .8, PONTO, .06);
    [1, -1].forEach(function (s) {
      var L = s > 0 ? 'D' : 'E', pc = pCauda(L), pm = pManga(L), pe = pPerna(L);
      costura(function (k, r) { torso(s * (PI - .72 - .55 * k * k), 1.06 + k * .40, .004, r); }, pTorso, .3, .5, PONTO);
      /* contorno da cauda: desce pela fenda, faz a barra e sobe pela borda */
      costura(function (k, r) { if (k < .30) caudaPonto(s, m.mistura(.07, .93, k / .30), .945, .013, r); else caudaPonto(s, .93, .945 - (k - .30) / .70 * .945, .013, r); }, pc, 0, .4, PONTO, .066, .0085);
      if (s > 0) costura(function (k, r) { caudaPonto(s, .09, k * .93, .013, r); }, pc, 0, .3, PONTO, .066, .0085);
      else costura(function (k, r) { caudaPonto(s, .07, k * .945, .013, r); }, pc, 0, .3, ALINHAVO, .066, .0085);
      costura(function (k, r) { mangaPonto(s, s > 0 ? .1 : PI - .1, .04 + k * .57, .003, r); }, pm, .4, .75, PONTO);
      costura(function (k, r) { mangaPonto(s, k * PI * 2, .635, .003, r); }, pm, .72, .85, PONTO, .06);
      costura(function (k, r) { mangaPonto(s, k * PI * 2, -.012, .003, r); }, pm, .4, .6, ALINHAVO, .06);
      costura(function (k, r) { torso(s * (.62 + .1 * k), 1.02 + k * .30, .006, r); }, pTorso, .3, .5, ALINHAVO);
      costura(function (k, r) { r.set(s * m.mistura(.236, .20, k), .06 + k * .84, .012); }, pe, 0, .4, ALINHAVO, .08);
      costura(function (k, r) { r.set(s * m.mistura(.066, .02, k), .06 + k * .72, .012); }, pe, .05, .4, ALINHAVO, .08);
      var X = s * OMBRO.x, w = OMBRO.y - L1 - L2, p = -s;
      costura(function (k, r) { var a = k * PI * 2; r.set(X + Math.sin(a) * .066, w - .125 - Math.cos(a) * -.115, OMBRO.z); }, fixo('mao' + L), .8, 1, ALINHAVO, .05, .006);
    });
    costura(function (k, r) { var a = (k - .5) * PI * 1.72; r.set(Math.sin(a) * .182 * (1 - .12 * Math.max(0, -Math.cos(a))), CAB.y + Math.cos(a) * .245, .01); }, fixo('cab'), .7, 1, ALINHAVO);

    /* ---------- junta tudo numa malha com ossos ---------- */
    var geo = ORQ.junta(pecas.map(function (x) { return x.p; })), nV = geo.attributes.position.count, aTec = new Float32Array(nV * 2), si = new Uint16Array(nV * 4), sw = new Float32Array(nV * 4), v = 0, P = new T.Vector3();
    pecas.forEach(function (x) {
      var n = x.p.geo.attributes.position.count;
      for (var i = 0; i < n; i++, v++) {
        P.fromBufferAttribute(geo.attributes.position, v);
        var w = x.pesos(P), soma = 0, j;
        for (j = 0; j < w.length; j += 2) soma += w[j + 1];
        for (j = 0; j < w.length && j < 8; j += 2) { si[v * 4 + j / 2] = w[j].k; sw[v * 4 + j / 2] = w[j + 1] / (soma || 1); }
        aTec[v * 2] = x.tipo; aTec[v * 2 + 1] = typeof x.ordem === 'function' ? x.ordem(P) : x.tipo !== PONTO && x.tipo !== ALINHAVO && /^(braco|ante|mao|ind|out|pol)/.test(w[0].name) ? -1 : x.ordem;   /* -1: ao nascer, o braço cresce do ombro para a mão */
      }
    });
    geo.setAttribute('aTec', new T.BufferAttribute(aTec, 2)); geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
    pecas = null;
    var mat = material(texturaFita()), malha = new T.SkinnedMesh(geo, mat), U = mat.userData.u;
    malha.frustumCulled = false; raiz.add(malha); raiz.updateMatrixWorld(true); malha.bind(new T.Skeleton(ossos));

    /* ================= atuação ================= */
    var R = ctx.regente, est = ctx.estados, clima = ctx.clima;
    var gesto = { nome: 'quieta', ate: 0, desde: 0, i: -1 }, olhar = { i: -1, ate: -99 }, fimTutti = -99, entrada = -99, ictus = 0, ultPulso = 0;
    var aprovou = { em: -99, sim: false, por: '' }, inspira = 0, abre = 0, aprov = 0, no = 0, reg = 0, amp = .3, cheio = 0;
    var ponta = { x: .3, y: .3, vel: 0 };
    var Mo = ORQ.Mola, mx = new Mo(.5, 150, 17), my = new Mo(1.6, 150, 17), mz = new Mo(-.4, 150, 17), nx = new Mo(0, 620, 27), ny = new Mo(0, 620, 27);   /* mão direita e punho */
    var ex = new Mo(-.46, 130, 16), ey2 = new Mo(1.1, 130, 16), ez = new Mo(-.2, 130, 16);
    var yRaiz = new Mo(0, 26, 8.6), yCorpo = new Mo(0, 40, 9.5), cabY = new Mo(0, 110, 16), cabX = new Mo(0, 110, 16);
    var cauda = { D: [new Mo(0, 42, 4.6), new Mo(0, 42, 4.6)], E: [new Mo(0, 38, 4.4), new Mo(0, 38, 4.4)] }, fita = [new Mo(0, 30, 3.0), new Mo(0, 30, 3.0)], fitaF = [new Mo(0, 34, 3.4), new Mo(0, 34, 3.4)];
    var peGiro = { D: 0, E: 0 }, antX = 0, antYaw = 0, curl = { ind: .5, out: .6, pol: .2 }, nasceAnt = 1;
    var A = {}, Al = {}, At = {}, pos = new T.Vector3(), alvo = new T.Vector3(), eixoY = new T.Vector3(0, 1, 0);
    var fE = new T.Vector3(0, -.8, -.6), pE = new T.Vector3(0, -1, 0), qE = new T.Quaternion(), qAlvo = new T.Quaternion(), qAg = new T.Quaternion(), qGira = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), .47);
    var N = new T.Vector3(), pD = new T.Vector3(), S = new T.Vector3(), H = new T.Vector3(), Kv = new T.Vector3(), dn = new T.Vector3(), pp = new T.Vector3(), E1 = new T.Vector3(), M1 = new T.Vector3(), t1 = new T.Vector3(), t2 = new T.Vector3(), t3 = new T.Vector3(), Mx = new T.Matrix4(), Mc = new T.Matrix4();
    var fundo = new T.Vector3(.5, 2.7, -1), punhoD = new T.Vector3(.5, 1.8, -.5);

    function fazGesto(nome, dur, i) { gesto.nome = nome; gesto.desde = ctx.regente.b; gesto.ate = ctx.regente.b + dur; gesto.i = i === undefined ? -1 : i; }
    function olha(i, dur) { olhar.i = i; olhar.ate = R.b + dur; }
    function livre() { return R.b >= gesto.ate || gesto.nome === 'quieta'; }
    function calmo() { return clima.tensao < .3 && clima.espera < .3; }

    ORQ.em('entrega', function (e) {
      if (e.fundo || !calmo() || R.regendo) return;
      if (e.de === 'maestro' && typeof e.para === 'number') { olha(e.para, 3); fazGesto('aponta', 1.6, e.para); }
      else if (e.para === 'maestro' && typeof e.de === 'number' && livre()) { olha(e.de, 2); fazGesto('recebe', 2, e.de); }
    });
    ORQ.em('etapa', function (e) {
      if (e.fundo || R.regendo || !calmo() || R.emTutti) return;
      if (R.b >= olhar.ate) olha(e.agente, 2.5);
      if (e.etapa === 0 && livre() && R.b - entrada > 3) { entrada = R.b; olha(e.agente, 3); fazGesto('aponta', 1.4, e.agente); }
    });
    ORQ.em('no', function (e) { olha(e.agente, 1e6); fazGesto('silencio', 1e6, e.agente); });
    ORQ.em('desatado', function (e) { olha(e.agente, 4); if (e.sim) fazGesto('puxa', 2, e.agente); else fazGesto('silencio', 1, e.agente); });
    ORQ.em('aprovado', function (e) { if (e.fundo) return; aprovou.em = R.b; aprovou.sim = e.sim; aprovou.por = e.por; });
    ORQ.em('tutti', function (e) {
      if (e.fase === 'prepara') fazGesto('prepara', 8);
      else if (e.fase === 'naipe') {
        var g = ORQ.agentes.filter(function (a) { return a.naipe === e.naipe; }); olha(g[Math.floor(g.length / 2)].i, 3.4); fazGesto('aponta', 1.8, g[Math.floor(g.length / 2)].i);
      } else if (e.fase === 'cheio') { olhar.ate = 0; fazGesto('sustenta', 8); }
      else if (e.fase === 'apice') { olhar.ate = 0; olhar.i = -1; fazGesto('abre', 4); }
      else if (e.fase === 'termina') { fimTutti = R.b; olhar.i = -1; fazGesto('fecha', 3.2); }
    });
    ORQ.em('regencia', function (e) { ponta.x = e.x; ponta.y = e.y; ponta.vel = e.vel || 0; });
    ORQ.em('solo', function (e) { if (e.agente >= 0) olha(e.agente, 1e6); else olhar.ate = 0; });

    /* base ortonormal → quaternion: Y e Z dados (Z é corrigido para ficar reto com Y) */
    function base(y, z, q) {
      t2.copy(y).normalize(); t3.copy(z).addScaledVector(t2, -z.dot(t2)); if (t3.lengthSq() < 1e-6) t3.set(0, 0, 1).addScaledVector(t2, -t2.z); t3.normalize();
      t1.crossVectors(t2, t3); Mx.makeBasis(t1, t2, t3); return q.setFromRotationMatrix(Mx);
    }
    /* braço de dois ossos: S = ombro, H = punho desejado, Kv = para onde o cotovelo aponta. Devolve o punho real em M1 */
    function braco(L) {
      dn.copy(H).sub(S); var d = m.limita(dn.length(), .16, (L1 + L2) * .985); dn.normalize();
      pp.copy(Kv).addScaledVector(dn, -Kv.dot(dn)); if (pp.lengthSq() < 1e-5) pp.set(0, -1, .3); pp.normalize();
      var a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      E1.copy(S).addScaledVector(dn, a).addScaledVector(pp, h); M1.copy(S).addScaledVector(dn, d);
      t1.crossVectors(pp, dn).normalize(); var bx = t1.x, by = t1.y, bz = t1.z;
      function por(o, de, ate) { t2.copy(de).sub(ate).normalize(); t1.set(bx, by, bz); t3.crossVectors(t1, t2); Mx.makeBasis(t1, t2, t3); o.position.copy(de); o.quaternion.setFromRotationMatrix(Mx); }
      por(O['braco' + L], S, E1); por(O['ante' + L], E1, M1);
    }
    function ombro(L, s) { O.quadril.updateMatrix(); O.peito.updateMatrix(); O['clav' + L].updateMatrix(); Mc.multiplyMatrices(O.quadril.matrix, O.peito.matrix).multiply(O['clav' + L].matrix); return S.set(s * OMBRO.x - s * .07, OMBRO.y - 1.50, OMBRO.z).applyMatrix4(Mc); }
    function curva(L, ind, out, pol, polZ) {
      O['ind' + L].rotation.x = -ind * .9; O['indb' + L].rotation.x = -ind * 1.15; O['out' + L].rotation.x = -out * .95; O['outb' + L].rotation.x = -out * 1.25;
      O['pol' + L].rotation.set(-pol * .5, 0, (L === 'D' ? 1 : -1) * (polZ || 0));
    }

    function atualizar(dt, t, b) {
      var n = clima.maestro, parado = ctx.parado, i, e;
      raiz.visible = n > .001;
      U.uNasce.value.set(n >= 1 ? 2 : m.suave(0, .26, n) * 1.01, n >= 1 ? 2 : m.faixa(n, .06, .66, 0, 1.01), n >= 1 ? 1 : m.faixa(n, .46, 1, 0, 1), 1 - m.suave(.80, 1, n));

      /* ---------- o que está acontecendo ---------- */
      var ativos = 0; for (i = 0; i < est.length; i++) if (est[i].humor === 'trabalhando') ativos++;
      var pend = R.pendencia ? R.pendencia() : null, querAprov = pend && pend.tipo === 'aprovacao' && !pend.fundo, fechou = b - aprovou.em, apertando = fechou >= 0 && fechou < 2.6 && aprovou.por === 'maestro';
      aprov = m.segue(aprov, querAprov || (fechou >= 0 && fechou < 2.2) ? 1 : 0, 5, dt);
      no = m.segue(no, pend && pend.tipo === 'no' ? 1 : 0, 5, dt);
      reg = m.segue(reg, R.regendo ? 1 : 0, 7, dt);
      inspira = m.segue(inspira, gesto.nome === 'prepara' ? 1 : 0, gesto.nome === 'prepara' ? 3.2 : 12, dt);
      var noApice = R.emTutti && gesto.nome === 'abre' && b < gesto.ate; abre = m.segue(abre, noApice ? 1 : 0, noApice ? 9 : 3, dt);
      var fecha = m.limita((b - fimTutti) / 3.2, 0, 1), fechando = b - fimTutti < 3.2 ? 1 : 0; cheio = m.segue(cheio, fechando, 8, dt);

      /* ---------- regência ---------- */
      var ampAlvo = (.17 + .045 * Math.min(ativos, 5) + .30 * clima.tutti) * (1 - .55 * no) * (parado ? .55 : 1);
      amp = m.segue(amp, ampAlvo, 3, dt);
      regencia(b, A); regencia(b - .12, Al); regencia(b - .22, At);
      var toca = (1 - aprov) * (1 - inspira) * (1 - .85 * abre) * (1 - cheio), q = amp * toca;
      var fb = m.fract(b), bate = Math.exp(-fb * 5.5) * (Math.floor(m.fract(b / 4 + 1e-6) * 4) === 0 ? 1 : .65);   /* acento da batida, para o brilho do fundo da agulha */

      /* ---------- olhar ---------- */
      var alvoYaw = 0, alvoPit = -.10, iO = -1;
      if (pend && pend.tipo === 'no') iO = pend.agente; else if (b < olhar.ate) iO = olhar.i; else if (R.soloI >= 0) iO = R.soloI;
      if (iO >= 0 && !(b < olhar.ate) && !pend && !(R.soloI >= 0)) iO = -1;
      if (R.regendo) { alvo.set(ponta.x * 4, 1.6 + ponta.y * 1.2, -4); }
      else if (iO >= 0) { if (ctx.robos && ctx.robos.cabeca) { ctx.robos.cabeca(iO, alvo); alvo.y -= .45; } else { e = ORQ.agentes[iO].lugar; alvo.set(e.x, e.y + 1, e.z); } }
      else alvo.set(Math.sin(t * .37) * 1.6 * (parado ? 0 : 1), 1.7, -4.4);
      alvoYaw = Math.atan2(-alvo.x, -alvo.z); alvoPit = Math.atan2(alvo.y - 2.0, Math.hypot(alvo.x, alvo.z));
      if (aprov > .5) { alvoYaw = 2.86; alvoPit = -.34; }

      /* ---------- corpo: raiz gira só na aprovação; o tronco acompanha o olhar pela metade ---------- */
      yRaiz.alvo = aprov > .5 ? 1.92 : 0; yRaiz.passo(dt);
      var resto = alvoYaw - yRaiz.alvo;
      yCorpo.alvo = m.limita(resto * (iO >= 0 && no > .3 ? .62 : .42), -.7, .7) + (parado ? 0 : -.05 * At.x * q * 2) - .10 * abre * 0; yCorpo.passo(dt);
      var respira = parado ? 0 : Math.sin(t * 1.35) * .006, dYaw = dt > 0 ? (yRaiz.vel + yCorpo.vel * .7) : 0;
      var swX = (parado ? 0 : Math.sin(b * PI / 4) * .016) + At.x * q * .07, bob = -.012 * bate * (1 - aprov) * (.4 + q * 1.6) - .012 * Math.abs(yRaiz.vel) * .3;
      O.quadril.position.set(swX, .95 + bob + .014 * inspira, 0); O.quadril.rotation.set(0, yRaiz.v + yCorpo.v * .38, -At.x * q * .08);
      O.peito.rotation.set(-.045 - .10 * (1 - At.y) * q * 1.2 + .085 * inspira + .12 * abre - .07 * no - .05 * reg * ponta.y, yCorpo.v * .62 - .16 * Al.x * q, -.10 * Al.x * q, 'YXZ');
      O.peito.scale.setScalar(1 + respira + .022 * inspira + .012 * abre);
      O.pescoco.rotation.set(.01, 0, 0);
      var yTronco = yRaiz.v + yCorpo.v;
      cabY.alvo = m.limita(alvoYaw - yRaiz.alvo - yCorpo.alvo, -1.05, 1.05); cabX.alvo = m.limita(alvoPit, -.5, .4) + .03 + .10 * inspira + .20 * abre; cabY.passo(dt); cabX.passo(dt);
      O.cab.rotation.set(cabX.v - .075 * bate * toca * (.4 + q), cabY.v, -cabY.v * .10 + .05 * Al.x * q, 'YXZ');
      var enc = .05 * inspira + .03 * abre;

      /* pés: um acompanha o giro primeiro, o outro depois, com um passinho */
      ['E', 'D'].forEach(function (L) {
        var s = L === 'D' ? 1 : -1, ant = peGiro[L]; peGiro[L] = m.segue(ant, yRaiz.v, L === 'E' ? 7 : 4, dt);
        var falta = yRaiz.v - peGiro[L], c = Math.cos(peGiro[L]), z = Math.sin(peGiro[L]); O['pe' + L].position.set(s * .15 * c, Math.min(.07, Math.abs(falta) * .10), -s * .15 * z); O['pe' + L].rotation.y = peGiro[L];
      });

      /* ---------- braço direito: a batuta ---------- */
      var dir = yTronco * .6, cy = Math.cos(dir), sy = Math.sin(dir);
      pos.set(.50 + A.x * q * .92, 1.70 + A.y * q * 1.02 + .10 * clima.tutti - .10 * (1 - toca) * 0, -.44 - (1 - A.y) * q * .14);
      if (inspira > .001) pos.lerp(t1.set(.50, 1.98 + .02 * Math.sin(t * 9) * (parado ? 0 : 1), -.36), inspira);
      if (abre > .001) pos.lerp(t1.set(.84, 1.92, -.14), abre);
      if (cheio > .001) { var gi = Math.min(1, fecha * 2.4) * PI * 2; pos.lerp(t1.set(.50 + Math.sin(gi) * .12, 1.86 - (1 - Math.cos(gi)) * .10 - m.suave(.5, 1, fecha) * .10, -.44), cheio); }
      t1.set(pos.x * cy + pos.z * sy, pos.y, -pos.x * sy + pos.z * cy);                       /* gira com o tronco */
      if (aprov > .001) t1.lerp(t2.set(.40, 2.02, -.14), aprov);                               /* fermata: a agulha segura a orquestra no alto */
      /* punho: a ponta chega um pouco depois da mão */
      nx.alvo = (A.x * .30 - (A.x - Al.x) * .9) * (q / .5); ny.alvo = ((A.y - .4) * .28 - (A.y - Al.y) * .55) * (q / .5);
      nx.passo(dt); ny.passo(dt);
      N.set(.03 + nx.v + .30 * abre, .92 + ny.v * .4, -.36 + ny.v * .55 + .15 * inspira + .30 * abre); N.applyAxisAngle(eixoY, dir);
      if (aprov > .001) N.lerp(t2.set(.10, 1, -.16), aprov);
      if (reg > .001) {   /* modo batuta: o fundo da agulha persegue o ponteiro */
        t2.set(ponta.x * .42 + .05, .82, -.50); N.normalize().lerp(t2.normalize(), reg); N.normalize();
        t3.set(.22 + ponta.x * .95, 2.42 + ponta.y * .62, -1.02).addScaledVector(N, -AG_FUNDO - .10); t1.lerp(t3, reg);
      }
      N.normalize();
      mx.k = my.k = mz.k = 900; mx.c = my.c = mz.c = 58;   /* quase colado: a curva já tem o peso certo */
      mx.alvo = t1.x; my.alvo = t1.y; mz.alvo = t1.z; H.set(mx.passo(dt), my.passo(dt), mz.passo(dt));
      O.clavD.rotation.z = m.limita((H.y - 1.55) * .30, -.05, .24) + enc; ombro('D', 1);
      Kv.set(.80, -.62, .25).applyAxisAngle(eixoY, yTronco); braco('D');
      pD.set(-.42, -.40, -.80).applyAxisAngle(eixoY, dir);
      base(E1.copy(N).negate(), pD, O.maoD.quaternion); O.maoD.quaternion.multiply(qGira); O.maoD.position.copy(M1);
      curva('D', .62, .95, .75, .35);
      punhoD.copy(M1);
      /* agulha: presa entre o polegar e o indicador, com o buraco virado para a plateia */
      t1.set(-.022 * MAO, -.108 * MAO, .034 * MAO).applyQuaternion(O.maoD.quaternion); O.agu.position.copy(M1).add(t1);
      base(N, t3.set(.10, .1, 1), O.agu.quaternion);
      fundo.copy(O.agu.position).addScaledVector(N, AG_FUNDO);

      /* ---------- braço esquerdo: a intenção ---------- */
      var g = gesto.nome, giraE = yTronco, dentro = b < gesto.ate, ki = .5, ko = .6, kp = .25, k = b - gesto.desde, rit = 11;
      if (!dentro || (R.regendo && g !== 'silencio' && g !== 'puxa')) g = 'quieta';
      if (g === 'silencio' && !(pend && pend.tipo === 'no') && k > 1.2) g = 'quieta';
      if (querAprov || (fechou >= 0 && fechou < 2.2)) g = 'aperta';
      t1.set(-.42, .99 + (parado ? 0 : .012 * Math.sin(b * PI / 2)), -.17); fE.set(.10, -.72, -.62); pE.set(.55, -.55, .25);
      if (g === 'aponta' || g === 'silencio' || g === 'puxa' || g === 'recebe') {
        if (gesto.i >= 0) { if (ctx.robos && ctx.robos.cabeca) ctx.robos.cabeca(gesto.i, t2); else { e = ORQ.agentes[gesto.i].lugar; t2.set(e.x, e.y + 1.4, e.z); } } else t2.set(-2, 2, -3);
        t2.y -= ORQ.CENA.podio + .35; t3.copy(t2).sub(t1.set(-.27, 1.52, 0).applyAxisAngle(eixoY, yTronco)).normalize();   /* direção ombro → agente */
        if (t3.x > .15 && g !== 'puxa') { t3.x *= .55; t3.normalize(); }   /* não atravessa o próprio peito */
        giraE = 0;
        if (g === 'aponta') { var arma = m.suave(0, .22, k); t1.addScaledVector(t3, m.mistura(.42, .70, arma)); t1.y += .10 * (1 - arma) + .06; fE.copy(t3); pE.set(.25, -1, 0); ki = 0; ko = .95; kp = .5; rit = 16; }
        else if (g === 'silencio') {   /* palma para baixo, do lado de fora do corpo para a plateia ver, baixando devagar */
          var bx = m.suave(0, 1.6, k); t1.set(-.60, 1.60 - .30 * bx + (parado ? 0 : .012 * Math.sin(b * PI / 2)), -.30).applyAxisAngle(eixoY, yTronco * .6); fE.set(-.50, .20, -.75); pE.set(-.1, -1, -.15); ki = .02; ko = .05; kp = -.35;
        }
        else if (g === 'puxa') { var pega = m.suave(0, .35, k), pux = m.suave(.45, 1.0, k); t1.addScaledVector(t3, .70 * pega); t2.set(-.50, 1.86, -.16).applyAxisAngle(eixoY, yTronco); t1.lerp(t2, ORQ.curva.sai(pux)); fE.copy(t3).lerp(t2.set(-.2, .9, -.3), pux); pE.set(.5, -.6, .3); ki = m.mistura(.1, .8, m.suave(.25, .45, k)); ko = ki; kp = .7; rit = 18; }
        else { t1.addScaledVector(t3, .52); t1.y -= .10; fE.copy(t3); pE.set(.1, 1, 0); ki = .12; ko = .18; kp = -.2; }   /* palma para cima: recebe */
      }
      else if (g === 'prepara') { t1.set(-.50, 1.98, -.36); fE.set(.15, .85, -.45); pE.set(.2, -.35, -1); ki = .1; ko = .12; kp = -.1; rit = 5; }
      else if (g === 'abre') { t1.set(-.88, 1.90, -.12); fE.set(-.72, .66, -.1); pE.set(.45, .35, -1); ki = 0; ko = .04; kp = -.4; rit = 12; }
      else if (g === 'sustenta') { var su = m.suave(0, 8, k); t1.set(-.58, 1.42 + .42 * su, -.36); fE.set(-.25, .3, -.9); pE.set(.25, 1, -.2); ki = .15; ko = .22; kp = -.2; }
      else if (g === 'fecha') { var ga = Math.min(1, k / 1.33) * PI * 2, fp = m.suave(1.1, 1.4, k); t1.set(-.52 - Math.sin(ga) * .15, 1.80 - (1 - Math.cos(ga)) * .11 - .06 * fp, -.40); fE.set(.05, .92, -.4); pE.set(.3, -.2, -1); ki = m.mistura(.15, 1.25, fp); ko = m.mistura(.15, 1.25, fp); kp = m.mistura(-.1, 1, fp); rit = 18; }
      else if (g === 'aperta') {
        giraE = 0;   /* em coordenadas da cena: o botão está em +Z, na frente da plateia */
        var perto = pend && querAprov ? m.suave(R.paciencia - 2, R.paciencia - .6, b - pend.desdeB) : 0;
        if (apertando) { var ap = m.suave(0, .30, fechou), vo = m.suave(1.1, 2.2, fechou); t1.set(-.34, m.mistura(m.mistura(1.92, 1.16, ap), 1.25, vo), m.mistura(m.mistura(.34, .70, ap), .4, vo)); rit = 26; }
        else t1.set(-.36, m.mistura(1.22, 1.92, perto), m.mistura(.38, .34, perto));
        if (fechou >= 0 && fechou < 2.2 && !apertando) t1.set(-.36, 1.42, .52);
        fE.set(-.05, .30 - .1 * perto, 1); pE.set(0, -1, .35); ki = ko = .12; kp = -.2;
        if (!perto && !apertando) { pE.set(.1, 1, .2); fE.set(-.1, -.05, 1); ki = .15; ko = .25; }   /* mão aberta mostrando o botão: a vez é de quem está vendo */
      }
      if (giraE) { t1.applyAxisAngle(eixoY, giraE); fE.applyAxisAngle(eixoY, giraE); pE.applyAxisAngle(eixoY, giraE); }
      ex.k = ey2.k = ez.k = rit * rit; ex.c = ey2.c = ez.c = rit * 1.45;
      ex.alvo = t1.x; ey2.alvo = t1.y; ez.alvo = t1.z; H.set(ex.passo(dt), ey2.passo(dt), ez.passo(dt));
      O.clavE.rotation.z = -(m.limita((H.y - 1.55) * .30, -.05, .24) + enc); ombro('E', -1);
      Kv.set(-.85, -.55, .22).applyAxisAngle(eixoY, yTronco); braco('E');
      base(E1.copy(fE).negate(), pE, qAlvo); qE.slerp(qAlvo, 1 - Math.exp(-rit * dt)); O.maoE.quaternion.copy(qE); O.maoE.position.copy(M1);
      curl.ind = m.segue(curl.ind, ki, rit * 1.3, dt); curl.out = m.segue(curl.out, ko, rit * 1.3, dt); curl.pol = m.segue(curl.pol, kp, rit * 1.3, dt); curva('E', curl.ind, curl.out, Math.max(0, curl.pol), curl.pol * .6);

      /* ---------- pano e fita: molas empurradas pelo corpo ---------- */
      var vx = dt > 0 ? (swX - antX) / dt : 0; antX = swX; if (parado) { vx = 0; }
      var giro = m.limita(dYaw, -6, 6), pulso = Math.floor(b) !== Math.floor(ultPulso) ? 1 : 0; ultPulso = b;
      ['D', 'E'].forEach(function (L, j) {
        var c = cauda[L], s = L === 'D' ? 1 : -1;
        c[0].alvo = -Math.abs(giro) * .055 - .05 * abre + .06 * O.peito.rotation.x; c[1].alvo = giro * .085 + vx * .35 + s * (.02 * Math.abs(giro) + .05 * abre);
        if (pulso && !parado) { c[0].chuta((j ? .30 : .36) * (.3 + q) * -1); c[1].chuta((j ? .5 : -.35) * q); }
        c[0].passo(dt); c[1].passo(dt);
        for (var z = 1; z < 4; z++) O['cau' + z + L].rotation.set(m.limita(c[0].v * (.5 + z * .32), -.5, .10), 0, m.limita(c[1].v * (.35 + z * .28), -.4, .4));
      });
      fita[0].alvo = -.03 - Math.abs(giro) * .05 - O.peito.rotation.x * .5; fita[1].alvo = giro * .13 + vx * .7;
      if (pulso && !parado) { fita[0].chuta(-.55 * (.3 + q)); fita[1].chuta((Math.floor(b) % 2 ? .7 : -.7) * (.25 + q)); }
      fita[0].passo(dt); fita[1].passo(dt);
      for (i = 1; i < 5; i++) O['fit' + i].rotation.set(m.limita(fita[0].v * (.25 + i * .3), -.6, .02), 0, fita[1].v * (.15 + i * .26));
      fitaF[0].alvo = O.peito.rotation.x * -.6; fitaF[1].alvo = giro * .10 + vx * .5; if (pulso && !parado) fitaF[0].chuta(.5 * (.3 + q)); fitaF[0].passo(dt); fitaF[1].passo(dt);
      O.fif1.rotation.set(Math.max(0, fitaF[0].v), 0, fitaF[1].v); O.fif2.rotation.set(Math.max(0, fitaF[0].v) * .8, 0, fitaF[1].v * .8);

      /* ---------- luz própria ---------- */
      U.uFio.value = (.55 + .22 * bate * toca + .55 * clima.tutti) * (1 - .35 * no);
      U.uAg.value = 1 + (parado ? .3 : 1.5 * bate * toca) + 2.0 * clima.tutti + 1.2 * aprov + 2.5 * abre + 1.5 * reg * m.limita(ponta.vel, 0, 1);
    }
    atualizar(0, 0, 0);

    return {
      atualizar: atualizar, grupo: raiz, ossos: O,
      agulha: function (v) { return v.copy(fundo).add(raiz.position); },
      mao: function (v) { return v.copy(punhoD).add(raiz.position); },
      qualidade: function (nivel) { U.uDet.value = nivel <= 1 ? 0 : 1; }
    };
  };
})();
