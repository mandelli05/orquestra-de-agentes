/* Orquestra de Agentes · robôs
   Os 12 agentes são carretéis de linha vivos. Tudo é desenhado aqui, em três chamadas:
     1) os corpos (uma malha só, com ossos), 2) as 12 telas do rosto, 3) as sombras de contato sobre as pilhas.
   Ordem do arquivo: ferramentas de geometria, shaders, ofícios (o objeto e o gesto de cada um), montagem, atuação.

   Medidas no espaço do corpo (y = 0 é o topo da pilha, +Z é a frente do robô):
     aba de baixo 0 a .13, linha enrolada .13 a .61, aba de cima .61 a .72, pescoço .76, cabeça 0.80 a 1.40.
   "s" = lado do objeto (+1 direita da tela, -1 esquerda): cada um segura o objeto do lado de fora do palco. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, M = ORQ.matriz, C = ORQ.cor, TAU = m.TAU;
  var V = function (x, y, z) { return new T.Vector3(x, y, z); };

  /* o desenho de superfície que o shader aplica em cada peça */
  var LISO = 0, LINHA = 1, CORDAO = 2, MADEIRA = 3, MARFIM = 4, PAPEL = 6, MOSTRADOR = 7, PAPELAO = 8, LISTRAS = 10;
  var ACO = '#c3c9d2', ESCURO = '#17161c';
  var L1 = .33, L2 = .33, PESCOCO = .76;      /* braço, antebraço, altura do pescoço */

  /* ================= ferramentas de geometria ================= */

  function peca(geo, cor, rug, o) { o = o || {}; o.cor = cor; o.rug = rug; return ORQ.peca(geo, o); }

  /* tira triângulos sem área (o torno cria alguns onde o canto é vivo) */
  function enxuga(g) {
    var p = g.attributes.position, ix = g.index, sai = [], a = V(), b = V(), c = V();
    for (var i = 0; i < ix.count; i += 3) {
      a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)); c.fromBufferAttribute(p, ix.getX(i + 2));
      if (b.sub(a).cross(c.sub(a)).lengthSq() > 1e-14) sai.push(ix.getX(i), ix.getX(i + 1), ix.getX(i + 2));
    }
    g.setIndex(sai); return g;
  }
  function torno(perfil, lados) { return enxuga(ORQ.torno(perfil, lados)); }

  /* tubo por uma lista de pontos. ref = vetor que nunca fica paralelo ao caminho. uv.y conta voltas de torção */
  function tubo(pts, raio, lados, ref, fechado, passo) {
    var n = pts.length, pos = [], nor = [], uv = [], eixo = [], idx = [], t = V(), N = V(), B = V(), d = V(), comp = 0, total = 0;
    var voltas = n - (fechado ? 0 : 1), i, j;
    for (i = 0; i < voltas; i++) total += pts[i].distanceTo(pts[(i + 1) % n]);
    var rep = passo ? Math.max(1, Math.round(total / passo)) / total : 1;
    for (i = 0; i <= voltas; i++) {
      var k = fechado ? i % n : i, ant = pts[fechado ? (k + n - 1) % n : Math.max(0, k - 1)], dep = pts[fechado ? (k + 1) % n : Math.min(n - 1, k + 1)];
      t.copy(dep).sub(ant).normalize(); N.crossVectors(t, ref).normalize(); B.crossVectors(t, N);
      var rr = typeof raio === 'function' ? raio(i / voltas) : raio;
      for (j = 0; j <= lados; j++) {
        var a = j / lados * TAU; d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
        pos.push(pts[k].x + d.x * rr, pts[k].y + d.y * rr, pts[k].z + d.z * rr); nor.push(d.x, d.y, d.z);
        uv.push(j / lados, comp * rep); eixo.push(t.x, t.y, t.z);
      }
      if (i < voltas) comp += pts[k].distanceTo(pts[(k + 1) % n]);
    }
    for (i = 0; i < voltas; i++) for (j = 0; j < lados; j++) { var q = i * (lados + 1) + j, w = q + lados + 1; idx.push(q, q + 1, w, q + 1, w + 1, w); }
    return geometria(pos, nor, uv, idx, eixo);
  }
  function geometria(pos, nor, uv, idx, eixo) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (eixo) g.setAttribute('eixo', new T.Float32BufferAttribute(eixo, 3));
    g.setIndex(idx); return g;
  }
  /* fita de papel: caminho [y, z] esticado em x, com frente e verso */
  function fita(cam, larg) {
    var pos = [], nor = [], uv = [], idx = [], n = cam.length, comp = 0;
    for (var f = 0; f < 2; f++) {
      comp = 0;
      for (var i = 0; i < n; i++) {
        var a = cam[Math.max(0, i - 1)], b = cam[Math.min(n - 1, i + 1)], dy = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dy, dz) || 1, sn = f ? -1 : 1;
        if (i) comp += Math.hypot(cam[i][0] - cam[i - 1][0], cam[i][1] - cam[i - 1][1]);
        for (var j = 0; j < 2; j++) { pos.push((j - .5) * larg, cam[i][0], cam[i][1]); nor.push(0, dz / l * sn, -dy / l * sn); uv.push(j, comp); }
      }
      for (i = 0; i < n - 1; i++) { var q = f * n * 2 + i * 2; if (f) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    }
    return geometria(pos, nor, uv, idx);
  }
  function chapa(pontos, esp, furos, chanfro) {
    var f = new T.Shape(pontos.map(function (p) { return new T.Vector2(p[0], p[1]); }));
    (furos || []).forEach(function (c) { var h = new T.Path(); h.absarc(c[0], c[1], c[2], 0, TAU, true); f.holes.push(h); });
    var g = new T.ExtrudeGeometry(f, { depth: esp, bevelEnabled: !!chanfro, bevelSize: chanfro || 0, bevelThickness: chanfro || 0, bevelSegments: 1, curveSegments: 5 });
    g.translate(0, 0, -esp / 2); return g;
  }
  function fio(a, b, r, lados) { /* arame sem tampas (a ponta sempre fica dentro de outra peça) */
    var va = V().fromArray(a), vb = V().fromArray(b), d = vb.clone().sub(va), ref = Math.abs(d.x) > Math.abs(d.z) ? V(0, 0, 1) : V(1, 0, 0);
    return tubo([va, vb], r, lados || 4, ref, false);
  }
  /* lâmina: as faces planas ganham normal levemente abaulada, para o aço pegar um risco de luz */
  function abaula(g, k) {
    var p = g.attributes.position, n = g.attributes.normal, v = V();
    for (var i = 0; i < p.count; i++) if (Math.abs(n.getZ(i)) > .9) { v.set(p.getX(i) * k, (p.getY(i) - .3) * k * .16, n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
    return g;
  }
  function bola(r, a, b) { return new T.SphereGeometry(r, a || 12, b || 8); }
  function plano(l, a) { return new T.PlaneGeometry(l, a); }
  function mescla(a, b, k) { return '#' + new T.Color(a).lerp(new T.Color(b), k).getHexString(); }

  /* retângulo de cantos bem redondos, parametrizado por ângulo */
  function moldura(a, hx, hy, n) {
    var c = Math.cos(a), s = Math.sin(a), e = 2 / n;
    return [hx * Math.sign(c) * Math.pow(Math.abs(c), e), hy * Math.sign(s) * Math.pow(Math.abs(s), e)];
  }
  function contorno(hx, hy, n, k) { /* k pontos espaçados por igual ao longo da moldura */
    var fino = [], i, tot = 0, sai = [];
    for (i = 0; i <= 720; i++) fino.push(moldura(i / 720 * TAU, hx, hy, n));
    var ac = [0]; for (i = 1; i <= 720; i++) { tot += Math.hypot(fino[i][0] - fino[i - 1][0], fino[i][1] - fino[i - 1][1]); ac.push(tot); }
    for (var j = 0, q = 0; j < k; j++) { while (ac[q] < tot * j / k) q++; sai.push(fino[q]); }
    return sai;
  }

  /* ================= shaders ================= */

  /* material dos corpos: parte do material comum e soma linha enrolada, cordão, madeira, papel... */
  function materialCorpo(U) {
    var mat = ORQ.materialPecas({ rimForca: .3 }), base = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh) {
      base(sh); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aDono;attribute vec3 aEixo;uniform float uLuz[12];varying vec3 vEixo;varying highp vec3 vLoc;varying highp vec2 vUvP;varying vec3 vTip;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nint ag=int(aDono.x+.5);vTip=vec3(aDono.y,uLuz[ag],aDono.x);vLoc=position;vUvP=uv;vEixo=mat3(modelViewMatrix)*(mat3(skinMatrix)*aEixo);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uDet;varying vec3 vEixo;varying highp vec3 vLoc;varying highp vec2 vUvP;varying vec3 vTip;\n' + ORQ.glsl.ruido)
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + [
          'int tp=int(vTip.x+.5);float sem=vTip.z*7.31;vec3 exo=normalize(vEixo+vec3(0.,0.,1e-5));float px=length(fwidth(vLoc));',
          'float incA=0.,incB=0.,fibra=0.,rugMais=0.;',
          'if(tp==1){',                                                             /* linha enrolada: voltas, sulco, torção de cada fio */
          ' float an=atan(vLoc.z,vLoc.x)*.159155;',
          ' float y=vLoc.y+.0030*sin(an*12.566+sem)+.0022*sin(an*31.4+vLoc.y*21.)+.0075*(vn2(vec2(vLoc.y*34.+sem,1.3*cos(an*6.28318)+4.))-.5);',
          ' float ph=y/.0172+an,on=cos(6.28318*ph),d1=(1.-smoothstep(.0034,.0092,px))*uDet,d2=(1.-smoothstep(.0010,.0044,px))*uDet;',
          ' float tw=sin(6.28318*(an*88.+ph*1.15));',
          ' float cz=abs(fract(y/.235+an+sem)-.5)*.235,cru=smoothstep(.0092,.0070,cz)*d1;',      /* um fio que atravessa por cima, como em carretel de verdade */
          ' diffuseColor.rgb*=mix(.80,mix(mix(.17,1.08,smoothstep(-1.,.15,on)),1.18,cru),d1)*mix(1.,.55,smoothstep(.0150,.0092,cz)*(1.-smoothstep(.0092,.0070,cz))*d1);',
          ' diffuseColor.rgb*=1.+.24*tw*d2;',
          ' float faixa=vn2(vec2(vLoc.y*17.+sem,1.7*cos(an*6.28318)+sem))+.7*vn2(vec2(vLoc.y*64.,2.3*sin(an*6.28318)+sem));',
          ' diffuseColor.rgb*=.66+.46*faixa;',
          ' incA=mix(sin(6.28318*ph)*.62,0.,cru)*d1+.20*tw*d2;fibra=1.;',
          '}else if(tp==2){',                                                       /* cordão de três cabos */
          ' float ph=3.*vUvP.x+vUvP.y,on=cos(6.28318*ph),d1=(1.-smoothstep(.007,.020,px))*uDet;',
          ' diffuseColor.rgb*=mix(.82,mix(.26,1.10,smoothstep(-1.,.2,on)),d1);',
          ' diffuseColor.rgb*=1.+.10*sin(6.28318*(9.*vUvP.x-4.*vUvP.y))*d1;',
          ' incA=sin(6.28318*ph)*.5*d1;incB=-sin(6.28318*ph)*.62*d1;fibra=1.;',
          '}else if(tp==3){',                                                       /* madeira torneada e encerada */
          ' vec2 q=vLoc.xz;float v=vn2(q*vec2(2.2,8.)+sem),veio=sin(q.y*64.+v*9.+sem),poro=vn2(vec2(q.x*11.+vLoc.y*9.,q.y*120.+vLoc.y*60.));',
          ' diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.49,.40),clamp(.26+.26*veio+.42*(v-.35),0.,1.));',
          ' diffuseColor.rgb*=1.-.20*poro*uDet*(1.-smoothstep(.004,.014,px));rugMais=.10*poro;',
          '}else if(tp==4){',                                                       /* marfim: quase liso, com vida */
          ' float v=vn2(vLoc.xy*7.+sem);diffuseColor.rgb*=.96+.07*v;rugMais=.10*(v-.5);',
          '}else if(tp==6){',                                                       /* papel com linhas impressas (sem texto de verdade) */
          ' vec2 q=vUvP;float li=q.y*24.,n=floor(li),f=fract(li),l=.30+.52*h11(n+3.);float bl=step(.30,h11(n*1.7+9.));',
          ' float tinta=step(.12,q.x)*step(q.x,.12+l*.62)*smoothstep(.30,.36,f)*smoothstep(.70,.64,f)*bl;',
          ' tinta=max(tinta,step(.78,q.x)*step(q.x,.90)*smoothstep(.30,.36,f)*smoothstep(.70,.64,f)*bl);',
          ' diffuseColor.rgb*=mix(1.,.34,tinta);',
          '}else if(tp==7){',                                                       /* mostrador do relógio */
          ' vec2 q=(vUvP-.5)*2.;float r=length(q),a=atan(q.x,q.y)*.159155;float h=abs(fract(a*12.+.5)-.5),mi=abs(fract(a*60.+.5)-.5);',
          ' float w=fwidth(r)*1.2;float marca=smoothstep(.62-w,.62+w,r)*smoothstep(.86+w,.86-w,r)*smoothstep(.095/max(r,.1),.055/max(r,.1),h);',
          ' marca=max(marca,smoothstep(.78,.79,r)*smoothstep(.86+w,.86-w,r)*smoothstep(.22,.12,mi)*uDet*.7);',
          ' diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.03,.06),marca);',
          '}else if(tp==8){',                                                       /* papelão */
          ' float v=vn2(vLoc.xy*vec2(60.,5.)+vLoc.z*40.);diffuseColor.rgb*=.84+.26*v;',
          '}else if(tp==10){',                                                      /* listras da claquete */
          ' float q=fract((vLoc.x+vLoc.y*.9)*5.6),w=fwidth(vLoc.x)*5.6+.01;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.014,.022),smoothstep(.5-w,.5+w,q)*smoothstep(1.,1.-w,q));',
          '}'
        ].join('\n'))
        .replace('float roughnessFactor=roughness*vMat.x;', 'float roughnessFactor=clamp(roughness*vMat.x+rugMais,.05,1.);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec3 lad=cross(exo,normal);normal=normalize(normal+exo*incA+lad*incB);')
        .replace('float bordaR=', [
          'if(fibra>.5){',                                                          /* brilho comprido da fibra e penugem na borda */
          ' vec3 vv=normalize(vViewPosition),tf=tp==1?normalize(lad+vec3(1e-5)):normalize(exo*.75+lad*.66+vec3(1e-5));',
          ' vec3 so=vec3(0.);',
          ' #if NUM_DIR_LIGHTS > 0',
          ' for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 hv=normalize(directionalLights[i].direction+vv+vec3(1e-5));float th=dot(tf,hv);',
          '  so+=directionalLights[i].color*pow(max(1.-th*th,1e-4),26.)*clamp(dot(normal,directionalLights[i].direction)*.8+.2,0.,1.);}',
          ' #endif',
          ' outgoingLight+=so*mix(vec3(.05),diffuseColor.rgb,.85)*.13;',
          ' outgoingLight+=diffuseColor.rgb*pow(1.-saturate(dot(vv,normalize(vNormal))),2.5)*.16;',
          '}',
          'float bordaR='].join('\n'))
        .replace('mix(1.,.16,uApaga)', '(.085+.915*smoothstep(0.,1.05,vTip.y))');
    };
    mat.customProgramCacheKey = function () { return 'orq-robos-corpo'; };
    return mat;
  }

  /* material das telas: vidro escuro com dois olhos de LED desenhados por distância */
  function materialTela(U) {
    var mat = ORQ.materialPecas({ rimForca: .15, ambiente: .42 }), base = mat.onBeforeCompile;
    mat.onBeforeCompile = function (sh) {
      base(sh); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aDono;uniform float uLuz[12];uniform vec4 uOlho[12];uniform vec4 uJeito[12];uniform vec3 uCorA[12];varying highp vec2 vP;varying vec4 vOlho;varying vec4 vJeito;varying vec4 vCorL;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nint ag=int(aDono.x+.5);vP=uv;vOlho=uOlho[ag];vJeito=uJeito[ag];vCorL=vec4(uCorA[ag],uLuz[ag]);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + [
          'uniform float uDet;varying highp vec2 vP;varying vec4 vOlho;varying vec4 vJeito;varying vec4 vCorL;',
          'float olho(vec2 q,float ab,float tam,float fel,float inc,float lado){',
          ' vec2 h=vec2(.070,.098)*tam;float hy=max(.0075,h.y*ab),r=min(.050*tam,min(h.x,hy));',
          ' vec2 a=abs(q)-vec2(h.x,hy)+r;float d=length(max(a,0.))+min(max(a.x,a.y),0.)-r;',
          ' inc*=min(1.,ab);d=max(d,q.y-hy+abs(inc)*.030+inc*lado*q.x*.55);',
          ' vec2 g=q-vec2(0.,-.040);float arco=(g.y>0.?abs(length(g)-.072):length(vec2(abs(g.x)-.072,g.y)))-.0215;',
          ' d=mix(d,arco*1.05,fel);',
          ' return d;}'
        ].join('\n'))
        .replace('totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*uBrilho;', [
          'float lE=1.+.42*max(-vJeito.w,0.),lD=1.+.42*max(vJeito.w,0.);',
          'float pers=vOlho.x*1.5;',                                                 /* o olho do lado para onde ele olha cresce um pouco */
          'float dE=olho(vP-vec2(-.137,.004)-vOlho.xy,vOlho.z,vJeito.y*lE*(1.-pers),vJeito.x,vJeito.z,-1.);',
          'float dD=olho(vP-vec2(.137,.004)-vOlho.xy,vOlho.w,vJeito.y*lD*(1.+pers),vJeito.x,vJeito.z,1.);',
          'float dO=min(dE,dD),af=fwidth(vP.x)*.9+.0012;',
          'float cheio=smoothstep(af,-af,dO);',
          'vec2 gr=abs(fract(vP/.0118)-.5);float dt=(1.-smoothstep(.0022,.0052,fwidth(vP.x)))*uDet;',
          'float ponto=mix(1.,.72+.38*smoothstep(.50,.30,max(gr.x,gr.y)),dt);',
          'float dentro=smoothstep(0.,-.055,dO);',
          'vec3 led=vCorL.rgb*cheio*ponto*(1.30+1.25*dentro)+vec3(1.,.96,.9)*cheio*dentro*.16;',
          'led+=vCorL.rgb*(exp(-max(dO,0.)*42.)*.17+exp(-max(dO,0.)*13.)*.014)*(1.-cheio);',
          'vec2 bo=(vec2(abs(vP.x-vOlho.x*.6),vP.y-vOlho.y*.5)-vec2(.225,-.105))*vec2(1.,1.7);',
          'led+=vCorL.rgb*smoothstep(.045,.018,length(bo))*vJeito.x*.42*ponto;',      /* bochecha quando está feliz */
          'led+=vCorL.rgb*.003*ponto;',
          'totalEmissiveRadiance+=led*(.06+.94*smoothstep(.02,.95,vCorL.w));'
        ].join('\n'))
        .replace('mix(1.,.16,uApaga)', '1.');
    };
    mat.customProgramCacheKey = function () { return 'orq-robos-tela'; };
    return mat;
  }

  /* ================= ofícios =================
     monta(r, s)       cria os ossos do objeto e devolve as peças
     maos(r, s, w, h)  escreve em r.P onde ficam as mãos: L = mão do objeto, F = mão livre, mira = para onde olha trabalhando
     poe(r, s, w, h)   coloca o objeto, já com as mãos no lugar
     w = quanto está trabalhando (0..1); h = altura do gesto (0 = bateu na nota, 1 = no alto, armado) */
  var OFICIO = {};

  OFICIO.etiqueta = {
    monta: function (r, s, cor) {
      var pts = [[-.088, .07], [.088, .07], [.088, .37], [.045, .43], [-.045, .43], [-.088, .37]], partes = [], clara = mescla(cor, C.marfim, .72);
      r.o.leque = r.osso(r.corpo); r.mostra = [];
      for (var i = 0; i < 5; i++) {
        var b = r.osso(r.o.leque); r.o['t' + i] = b; r.mostra.push(1);
        partes.push({ osso: b, pecas: [
          peca(chapa(pts, .016, [[0, .375, .02]]), i % 2 ? cor : clara, .6),
          peca(new T.BoxGeometry(.11, .02, .004), i % 2 ? clara : '#3a2413', .7, { em: M(0, .27, .009) }), peca(new T.BoxGeometry(.11, .02, .004), i % 2 ? clara : '#3a2413', .7, { em: M(0, .225, .009) }),
          peca(new T.BoxGeometry(.07, .045, .004), i % 2 ? '#3a2413' : cor, .6, { em: M(-.02, .15, .009) }),
          peca(tubo([V(0, .375, .012), V(.02, .43, .03), V(.015, .48, .012), V(-.018, .49, -.01), V(-.022, .44, -.02), V(0, .375, -.012)], .0085, 4, V(1, 0, 0), false), i % 2 ? clara : cor, .7)
        ] });
      }
      return partes;
    },
    maos: function (r, s, w, h) {
      var P = r.P; P.L.set(s * .60, .74 + .02 * h * w, .28); P.mira.set(s * .55, 1.0, .5);
      P.F.set(-s * .56, .44, .30); aplica(P.F, w, s * (.30 - .52 * h), .80 - .10 * h, .52);
    },
    poe: function (r, s, w, h, e, dt) {
      var q = r.o.leque; q.position.copy(r.LR); q.rotation.set(-.10, s * .12, -s * (.30 + .05 * r.rebote.v));
      var n = e.humor === 'trabalhando' ? 2 + Math.floor(e.progresso * 3.999) : 5;
      for (var i = 0; i < 5; i++) {
        var ordem = s > 0 ? i : 4 - i, k = r.mostra[i] = m.segue(r.mostra[i], i < n ? 1 : 0, 11, dt), t = r.o['t' + i];
        t.rotation.z = -s * (i - 2) * (.30 + .03 * r.rebote.v) * (.75 + .25 * k); t.position.z = ordem * .018 - .03; t.scale.setScalar(Math.max(.001, k * (1 + .5 * Math.sin(k * Math.PI) * .5)));
      }
    }
  };

  OFICIO.nota = {
    monta: function (r, s, cor) {
      var mesa = r.o.mesa = r.osso(r.corpo), ca = r.o.carimbo = r.osso(r.corpo), lu = r.o.lupa = r.osso(r.corpo);
      mesa.position.set(s * .67, .38, .20); mesa.rotation.set(.30, s * .10, 0);
      var cam = [[.05, -.16], [.034, -.10], [.030, 0], [.030, .12], [.022, .17], [-.01, .195], [-.10, .205], [-.22, .20], [-.34, .215], [-.44, .245], [-.50, .285], [-.51, .33], [-.475, .352], [-.44, .335]];
      return [
        { osso: mesa, pecas: [peca(ORQ.caixa(.40, .05, .34, .022, 1), C.madeira, .4, { tipo: MADEIRA }), peca(fita(cam, .31), '#f3ead8', .75, { tipo: PAPEL }),
          peca(ORQ.haste([-s * .06, -.02, 0], [-s * .34, -.24, -.10], .032, 7), C.madeiraEscura, .4), peca(new T.CylinderGeometry(.075, .075, .004, 14), cor, .6, { em: M(.03, .034, .06) })] },
        { osso: ca, pecas: [peca(torno([[0, -.17], [.035, -.17], [.03, -.10], [.028, -.05], [.055, -.01], [.066, .03], [.05, .07], [0, .085]], 14), C.madeiraEscura, .3),
          peca(ORQ.caixa(.24, .07, .17, .025, 1), cor, .35, { em: M(0, -.195, 0) }), peca(new T.BoxGeometry(.21, .02, .14), ESCURO, .8, { em: M(0, -.238, 0) })] },
        { osso: lu, pecas: [peca(new T.TorusGeometry(.158, .024, 10, 48), ACO, .22, { met: 1, em: M(0, .30, 0) }), peca(ORQ.haste([0, -.07, 0], [0, .13, 0], .032, 8), cor, .35),
          peca(tubo([0, 1, 2, 3, 4, 5].map(function (k) { var an = 1.75 + k * .20; return V(Math.cos(an) * .112, .30 + Math.sin(an) * .112, 0); }), .0075, 4, V(0, 0, 1), false), '#fff6e6', .2, { brilho: .7 })] }
      ];
    },
    maos: function (r, s, w, h, e) {
      var P = r.P, l = r.lupa; P.L.set(s * .66, .715 + .40 * (w > .02 ? h * w + .35 * (1 - w) : .35), .26); P.L.y += .12 * l * w;
      P.F.set(-s * .60, .56, .30); aplica(P.F, l, -s * .17, .80, .60);
      P.mira.set(s * (.55 - .5 * l), .50 + .55 * l, .5);
    },
    poe: function (r, s, w, h) {
      var c = r.o.carimbo, l = r.o.lupa, k = r.lupa; c.scale.setScalar(1.22);
      c.position.copy(r.LR); c.rotation.set(.30 * (1 - h * .8), 0, -s * .38 * h);
      l.position.copy(r.FR); l.rotation.set(-.05 * k + .25 * (1 - k), 0, s * .72 * (1 - k) + s * .02);
      r.lupaOlho = k * -s;
    }
  };

  OFICIO.relogio = {
    monta: function (r, s, cor) {
      var q = r.o.rel = r.osso(r.corpo), g = r.o.grande = r.osso(q), p = r.o.pequeno = r.osso(q), Y = -.42;
      g.position.set(0, Y, .062); p.position.set(0, Y, .056);
      return [
        { osso: q, pecas: [
          peca(torno([[0, -.055], [.20, -.05], [.26, -.03], [.285, 0], [.285, 0], [.30, .015], [.298, .045], [.275, .06], [.258, .05], [.255, .036]], 30), ACO, .22, { met: 1, em: M(0, Y, 0, Math.PI / 2) }),
          peca(new T.TorusGeometry(.292, .016, 5, 30), cor, .3, { em: M(0, Y, .010) }),
          peca(new T.CircleGeometry(.258, 30), '#f7efdf', .45, { tipo: MOSTRADOR, brilho: .16, em: M(0, Y, .040) }),
          peca(new T.CylinderGeometry(.045, .038, .06, 10), cor, .3, { em: M(0, Y + .325, .01) }), peca(new T.TorusGeometry(.062, .016, 6, 14), ACO, .25, { met: 1, em: M(0, Y + .40, .01) })] },
        { osso: g, pecas: [peca(new T.BoxGeometry(.026, .22, .010), '#14203a', .4, { em: M(0, .085, 0) }), peca(new T.CylinderGeometry(.028, .028, .02, 10), cor, .3, { em: M(0, 0, 0, Math.PI / 2) })] },
        { osso: p, pecas: [peca(new T.BoxGeometry(.034, .145, .008), '#14203a', .4, { em: M(0, .055, 0) })] }
      ];
    },
    maos: function (r, s, w, h) {
      var P = r.P; P.L.set(s * .66, 1.16, .26); P.mira.set(s * .62, .78, .5);
      P.F.set(-s * .58, .46, .28); aplica(P.F, w, -s * (.58 + .05 * h), .86 + .16 * h, .34);
      P.rola = s * .10 * w * Math.sin(r.vaivem * Math.PI);
    },
    poe: function (r, s, w, h, e, dt, t, b) {
      var q = r.o.rel; q.position.copy(r.LR); q.position.y -= .03; q.rotation.set(-.12, -s * .10, r.pendulo.v);
      r.horas = (r.horas || 1.9) + dt * (.12 + 5.2 * w) * (e.humor === 'trabalhando' || e.humor === 'ocioso' ? 1 : 0);
      r.o.grande.rotation.z = -r.horas; r.o.pequeno.rotation.z = -r.horas / 12 - .9;
    }
  };

  OFICIO.quadros = {
    monta: function (r, s, cor) {
      var partes = [], fundos = [mescla(cor, '#2a0d08', .15), '#1f4a55', mescla(C.vinhoVivo, cor, .15)], furo = '#2a120a', i, b, l;
      for (i = 0; i < 3; i++) {
        b = r.o['q' + i] = r.osso(r.corpo);
        l = [peca(ORQ.caixa(.46, .46, .026, .012, 1), C.marfim, .5), peca(plano(.385, .385), fundos[i], .6, { em: M(0, 0, .0145) })];
        if (i === 0) { /* botão de costura */
          l.push(peca(torno([[.125, -.004], [.130, .010], [.120, .022], [.095, .014], [.080, .004], [0, .004]], 18), C.marfim, .3, { em: M(0, 0, .016, Math.PI / 2) }));
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (f) { l.push(peca(new T.CircleGeometry(.017, 7), furo, 1, { em: M(f[0] * .028, f[1] * .028, .022) })); });
        } else if (i === 1) { /* laço de fita */
          [-1, 1].forEach(function (d) {
            l.push(peca(chapa(d > 0 ? [[0, 0], [.13, -.075], [.14, .07]] : [[0, 0], [-.14, .07], [-.13, -.075]], .02, null, .006), cor, .4, { em: M(0, .03, .03) }));
            l.push(peca(chapa(d > 0 ? [[0, .02], [.05, -.14], [.10, -.115]] : [[0, .02], [-.10, -.115], [-.05, -.14]], .012), mescla(cor, '#2a0d08', .25), .5, { em: M(0, .02, .024) }));
          });
          l.push(peca(bola(.034, 8, 6), cor, .4, { em: M(0, .03, .04) }));
        } else { /* carretel */
          l.push(peca(new T.BoxGeometry(.17, .032, .02), C.madeira, .5, { em: M(0, .095, .02) }), peca(new T.BoxGeometry(.17, .032, .02), C.madeira, .5, { em: M(0, -.095, .02) }), peca(new T.BoxGeometry(.115, .16, .024), cor, .5, { em: M(0, 0, .02) }));
        }
        partes.push({ osso: b, pecas: l });
      }
      b = r.o.pincel = r.osso(r.corpo);
      partes.push({ osso: b, pecas: [peca(ORQ.haste([0, -.22, 0], [0, .14, 0], .017, 7, .026), C.madeira, .35), peca(new T.CylinderGeometry(.032, .028, .08, 9), ACO, .25, { met: 1, em: M(0, .17, 0) }),
        peca(torno([[.030, .20], [.044, .25], [.036, .31], [0, .37]], 9), cor, .5, { brilho: .15 })] });
      r.vira = 0; r.viraAlvo = 0; return partes;
    },
    maos: function (r, s, w, h, e, t) {
      var P = r.P, o = Math.sin(t * 5.2 + r.fase); P.L.set(s * .62, .66, .30); P.mira.set(s * .5, .92, .55);
      P.F.set(-s * .58, .52, .30); aplica(P.F, w, s * (.05 + .07 * o - .22 * h), .78 + .13 * Math.cos(t * 5.2 + r.fase) - .04 * h, .60);
    },
    poe: function (r, s, w, h, e, dt) {
      r.vira = m.segue(r.vira, r.viraAlvo, 6, dt);
      var n = Math.floor(r.vira + 1e-4), f = r.vira - n;
      for (var i = 0; i < 3; i++) {
        var ord = ((i - n) % 3 + 3) % 3, q = r.o['q' + i], z, y = 0, x = 0, rz;   /* 0 = na frente, 2 = atrás */
        if (ord === 0) { z = f < .5 ? .02 : -.085; y = Math.sin(f * Math.PI) * .42; x = Math.sin(f * Math.PI) * .10; rz = m.mistura(0, .38, f); }
        else { var k = ord - f; z = .02 - k * .052; rz = k * .19; x = k * .055; y = k * .020; }
        q.position.set(r.LR.x + s * x, r.LR.y + .25 + y, r.LR.z + z); q.rotation.set(-.10, -s * .16, -s * (.06 + rz));
      }
      var p = r.o.pincel; p.position.copy(r.FR); p.rotation.set(.50 * w + .10, 0, -s * (.95 * w) + s * .22 * (1 - w));
    }
  };

  OFICIO.balao = {
    monta: function (r, s, cor) {
      var q = r.o.bal = r.osso(r.corpo), Y = .56, partes = [{ osso: q, pecas: [
        peca(ORQ.caixa(.64, .43, .20, .1, 2), cor, .32, { brilho: .20, em: M(0, Y, 0) }),
        peca(new T.ConeGeometry(.085, .20, 10), cor, .32, { brilho: .20, em: M(-s * .15, Y - .27, 0, 0, 0, Math.PI - s * .42, 1, 1, .7) }),
        peca(tubo([V(0, -.05, 0), V(.006, .10, .01), V(-s * .05, .18, 0), V(-s * .185, .235, 0)], .012, 5, V(0, 0, 1), false, .05), C.marfim, .7, { tipo: CORDAO })] }];
      for (var i = 0; i < 3; i++) { var d = r.o['d' + i] = r.osso(q); partes.push({ osso: d, pecas: [peca(bola(.050, 12, 8), '#fff6e6', .3, { brilho: .9 })] }); }
      return partes;
    },
    maos: function (r, s, w, h, e) {
      var P = r.P; P.L.set(s * .60, .84 + .03 * w * (1 - h), .24); P.mira.set(s * .48, 1.42, .6);
      P.F.set(-s * .58, .46, .30); aplica(P.F, w, -s * (.46 + .10 * h), .74 + .16 * h, .46);
    },
    poe: function (r, s, w, h, e, dt, t, b) {
      var q = r.o.bal; q.position.copy(r.LR); q.rotation.set(-.05, -s * .14, -s * .05 + r.pendulo.v * .8); q.scale.setScalar(1 + .06 * r.rebote.v);
      for (var i = 0; i < 3; i++) {
        var u = m.fract(b * .5 - i * .13), p = u < .32 ? Math.sin(u / .32 * Math.PI) : 0;
        r.o['d' + i].position.set((i - 1) * .155, .555 + p * .085 * (.25 + .75 * w), .098); r.o['d' + i].scale.setScalar(1 + .22 * p * w);
      }
    }
  };

  OFICIO.impressora = {
    monta: function (r, s, cor) {
      var q = r.o.imp = r.osso(r.corpo), p = r.o.papel = r.osso(q); p.position.set(0, .13, .02);
      return [
        { osso: q, pecas: [peca(ORQ.caixa(.46, .30, .40, .055, 2), mescla(cor, '#b9a78c', .25), .38), peca(ORQ.caixa(.40, .11, .05, .02, 1), ESCURO, .2, { em: M(0, -.045, .19) }),
          peca(new T.BoxGeometry(.33, .022, .035), '#0a0708', .9, { em: M(0, .152, .02) }), peca(bola(.024, 8, 6), '#ffd9a0', .3, { brilho: 2.4, em: M(s * .13, -.045, .215) }),
          peca(new T.BoxGeometry(.13, .016, .01), '#8c8272', .4, { em: M(-s * .07, -.045, .217) }), peca(ORQ.caixa(.42, .03, .16, .012, 1), '#6f6557', .5, { em: M(0, .155, -.115, -.2) })] },
        { osso: p, pecas: [peca(fita([[0, 0], [.10, .002], [.20, .008], [.29, .028], [.36, .07], [.395, .13], [.385, .19], [.34, .225], [.29, .22]], .29), '#fbf4e6', .7, { tipo: PAPEL, brilho: .05 })] }
      ];
    },
    maos: function (r, s, w, h) {
      var P = r.P; P.L.set(s * .64, .76, .26); P.mira.set(s * .5, 1.22, .55);
      P.F.set(-s * .58, .46, .30); aplica(P.F, w, -s * .54, .62 + .22 * h, .42); P.rola = -s * .06 * w;
    },
    poe: function (r, s, w, h, e, dt, t) {
      var q = r.o.imp, tr = e.humor === 'trabalhando' && !r.parado ? .005 * Math.sin(t * 61) : 0;
      q.position.set(r.LR.x + s * .04 + tr, r.LR.y + .225 + .02 * r.rebote.v, r.LR.z - .20); q.rotation.set(-.04, -s * .22, -s * .07 + .03 * r.rebote.v);
      r.papel = m.segue(r.papel === undefined ? .55 : r.papel, e.humor === 'trabalhando' ? .15 + 1.0 * e.progresso : .85, 7, dt);
      r.o.papel.scale.set(1, r.papel, .35 + .65 * r.papel);
    }
  };

  OFICIO.carrinho = {
    monta: function (r, s, cor) {
      var q = r.o.car = r.osso(r.corpo), l = [], i, k, x, rosa = cor, a0 = .20, a1 = .47;
      /* cesto de arame: mais largo em cima. x cresce para fora do robô */
      function canto(t, sx, sz) { return [s * (t ? (sx > 0 ? .33 : -.21) : (sx > 0 ? .25 : -.16)), t ? a1 : a0, sz * (t ? .185 : .13)]; }
      function barra(a, b, r1, c, met) { l.push(peca(fio(a, b, r1, 5), c, .28, { met: met })); }
      [0, 1].forEach(function (t) {
        var A = canto(t, -1, -1), B = canto(t, 1, -1), D = canto(t, 1, 1), E = canto(t, -1, 1), gr = t ? .019 : .014, co = t ? rosa : ACO, me = t ? 0 : 1;
        barra(A, B, gr, co, me); barra(B, D, gr, co, me); barra(D, E, gr, co, me); barra(E, A, gr, co, me);
      });
      function entre(a, b, u) { return [m.mistura(a[0], b[0], u), m.mistura(a[1], b[1], u), m.mistura(a[2], b[2], u)]; }
      [-1, 1].forEach(function (z) { for (i = 0; i <= 5; i++) barra(entre(canto(0, -1, z), canto(0, 1, z), i / 5), entre(canto(1, -1, z), canto(1, 1, z), i / 5), .009, ACO, 1); barra(entre(canto(0, -1, z), canto(1, -1, z), .5), entre(canto(0, 1, z), canto(1, 1, z), .5), .009, ACO, 1); });
      [-1, 1].forEach(function (x1) { for (i = 1; i < 4; i++) barra(entre(canto(0, x1, -1), canto(0, x1, 1), i / 4), entre(canto(1, x1, -1), canto(1, x1, 1), i / 4), .009, ACO, 1); });
      for (i = 1; i < 4; i++) barra(entre(canto(0, -1, -1), canto(0, -1, 1), i / 4), entre(canto(0, 1, -1), canto(0, 1, 1), i / 4), .008, ACO, 1);
      [-1, 1].forEach(function (z) {
        barra([-s * .21, a1, z * .185], [-s * .30, .60, z * .17], .016, rosa, 0); barra([-s * .15, a0, z * .12], [-s * .13, .075, z * .12], .014, ACO, 1); barra([s * .24, a0, z * .12], [s * .22, .075, z * .12], .014, ACO, 1); barra([-s * .13, .085, z * .12], [s * .22, .085, z * .12], .012, ACO, 1);
        [-.13, .22].forEach(function (x) { l.push(peca(new T.CylinderGeometry(.055, .055, .035, 12), ESCURO, .5, { em: M(s * x, .055, z * .13, Math.PI / 2) }), peca(new T.CylinderGeometry(.026, .026, .04, 8), rosa, .4, { em: M(s * x, .055, z * .13, Math.PI / 2) })); });
      });
      l.push(peca(ORQ.haste([-s * .30, .60, -.20], [-s * .30, .60, .20], .027, 8), rosa, .35));
      /* compras: um carretelzinho, um botão, uma caixinha */
      l.push(peca(ORQ.caixa(.17, .22, .17, .03, 1), mescla(cor, C.marfim, .6), .5, { em: M(-s * .05, .33, .02, 0, .3, .08) }), peca(new T.BoxGeometry(.176, .035, .176), cor, .5, { em: M(-s * .05, .34, .02, 0, .3, .08) }),
        peca(torno([[0, -.02], [.10, -.02], [.115, 0], [.10, .02], [.07, .012], [0, .012]], 16), C.marfim, .35, { em: M(s * .15, .47, .0, 1.1, 0, -s * .3) }));
      return [{ osso: q, pecas: l }];
    },
    maos: function (r, s, w, h, e, t, b) {
      var P = r.P, k = Math.cos(b * Math.PI / 2 + r.fase); r.rolaX = m.mistura(.02, .075 + .085 * k, w);
      P.L.set(s * (.42 + r.rolaX), .605, .34); P.mira.set(s * .62, .40, .55); P.tomba = -s * .06 * w * k;
      P.F.set(-s * .58, .46, .28); aplica(P.F, w, -s * (.52 + .06 * h), .62 + .26 * h, .30);
    },
    poe: function (r, s, w) {
      var q = r.o.car; q.position.set(s * (.72 + r.rolaX), .0 - r.corpo.position.y * .6 + .006 * r.rebote.v, .30); q.rotation.set(0, -s * .20, s * .05 * r.rebote.v * w);
    }
  };

  OFICIO.carta = {
    monta: function (r, s, cor) {
      var q = r.o.env = r.osso(r.corpo), a = r.o.aba = r.osso(q), c = r.o.carta = r.osso(q), clara = mescla(cor, C.marfim, .42), funda = mescla(cor, '#1b1238', .35);
      a.position.set(0, .215, .012);
      return [
        { osso: q, pecas: [peca(ORQ.caixa(.68, .43, .03, .014, 1), funda, .6, { em: M(0, 0, -.012) }),
          peca(chapa([[-.335, -.21], [.335, -.21], [.335, .20], [0, -.045], [-.335, .20]], .020, null, .004), clara, .55, { em: M(0, 0, .018) }),
          peca(chapa([[-.335, -.21], [.335, -.21], [0, .055]], .010, null, .004), mescla(cor, C.marfim, .30), .55, { em: M(0, 0, .034) })] },
        { osso: a, pecas: [peca(chapa([[-.335, 0], [-.03, -.26], [.03, -.26], [.335, 0]], .010, null, .004), mescla(cor, C.marfim, .16), .5, { em: M(0, 0, .036) }),
          peca(torno([[0, -.004], [.052, -.004], [.066, .01], [.05, .022], [.034, .015], [0, .015]], 14), cor, .3, { em: M(0, -.225, .045, Math.PI / 2) })] },
        { osso: c, pecas: [peca(ORQ.caixa(.58, .36, .010, .004, 1), '#fbf4e6', .65), peca(new T.BoxGeometry(.40, .028, .003), funda, .7, { em: M(-.03, .115, .007) }), peca(new T.BoxGeometry(.30, .018, .003), '#a79a86', .7, { em: M(-.08, .06, .007) }), peca(new T.BoxGeometry(.36, .018, .003), '#a79a86', .7, { em: M(-.05, .02, .007) })] }
      ];
    },
    maos: function (r, s, w, h) {
      var P = r.P; P.L.set(s * .62, .72 + .02 * h * w, .34); P.mira.set(s * .5, 1.0, .55);
      P.F.set(-s * .58, .46, .30); aplica(P.F, w, -s * (.30 + .24 * h), .62 + .32 * h, .52);
    },
    poe: function (r, s, w, h, e, dt) {
      var q = r.o.env; q.position.set(r.LR.x + s * .02, r.LR.y + .23, r.LR.z - .05); q.rotation.set(-.12, -s * .16, -s * (.10 + .05 * r.rebote.v));
      r.abre = m.segue(r.abre === undefined ? .8 : r.abre, w > .4 ? Math.max(h * 1.1, .92 * m.suave(.1, 1.5, r.g.desde)) * Math.min(1, r.g.falta / .14) : .80, w > .4 ? 26 : 5, dt);
      r.o.aba.rotation.x = -2.75 * r.abre; r.o.carta.position.set(0, -.01 + .21 * r.abre * r.abre, .002);
    }
  };

  OFICIO.claquete = {
    monta: function (r, s, cor) {
      var q = r.o.cla = r.osso(r.corpo), a = r.o.vara = r.osso(q), funda = mescla(cor, '#160a24', .50);
      a.position.set(-s * .28, .20, 0);
      return [
        { osso: q, pecas: [peca(ORQ.caixa(.60, .38, .045, .018, 1), funda, .5), peca(ORQ.caixa(.60, .085, .052, .012, 1), '#fff3e2', .45, { tipo: LISTRAS, em: M(0, .165, .002) }),
          peca(new T.BoxGeometry(.52, .012, .004), '#efe6d6', .7, { em: M(0, .045, .025) }), peca(new T.BoxGeometry(.52, .012, .004), '#efe6d6', .7, { em: M(0, -.055, .025) }),
          peca(new T.BoxGeometry(.012, .10, .004), '#efe6d6', .7, { em: M(-.08, -.005, .025) }), peca(new T.BoxGeometry(.012, .10, .004), '#efe6d6', .7, { em: M(.11, -.005, .025) }), peca(new T.CircleGeometry(.030, 3), cor, .5, { brilho: .8, em: M(.0, -.115, .026) })] },
        { osso: a, pecas: [peca(ORQ.caixa(.60, .085, .052, .012, 1), '#fff3e2', .45, { tipo: LISTRAS, em: M(s * .28, .052, 0) }), peca(new T.CylinderGeometry(.030, .030, .07, 10), ACO, .25, { met: 1, em: M(0, .03, 0, Math.PI / 2) })] }
      ];
    },
    maos: function (r, s, w, h) {
      var P = r.P; P.L.set(s * .62, .72 + .05 * h * w, .32); P.mira.set(s * .5, 1.05, .55);
      P.F.set(-s * .58, .46, .30); aplica(P.F, w, -s * (.52 + .06 * h), .66 + .34 * h, .36);
    },
    poe: function (r, s, w, h) {
      var q = r.o.cla; q.position.set(r.LR.x + s * .02, r.LR.y + .22, r.LR.z - .05); q.rotation.set(-.10, -s * .16, -s * (.08 - .05 * r.rebote.v));
      r.o.vara.rotation.z = s * (.13 + .62 * (w * h + .42 * (1 - w)));
    }
  };

  OFICIO.tesoura = {
    monta: function (r, s, cor) {
      var q = r.o.tes = r.osso(r.corpo), partes = [];
      [1, -1].forEach(function (d) {
        var l = r.o[d > 0 ? 'la' : 'lb'] = r.osso(q), lam = [[-.020, -.03], [.050, -.02], [.066, .12], [.055, .36], [.012, .62], [-.012, .60], [-.014, .20]];
        if (d < 0) lam = lam.map(function (p) { return [-p[0], p[1]]; }).reverse();
        var X = -d * .125, anel = [], i;
        for (i = 0; i < 18; i++) { var a = i / 18 * TAU; anel.push(V(X + Math.cos(a) * .082, -.265 + Math.sin(a) * .112, 0)); }
        partes.push({ osso: l, pecas: [peca(abaula(chapa(lam, .014, null, .010), 13), '#dbe6f4', .20, { met: .72, em: M(0, 0, d * .014) }), peca(tubo(anel, .030, 7, V(0, 0, 1), true), cor, .28, { em: M(0, 0, d * .012) }),
          peca(ORQ.haste([d * .012, .0, d * .012], [X * .62, -.165, d * .012], .034, 7), cor, .28)].concat(d > 0 ? [peca(new T.CylinderGeometry(.030, .030, .07, 10), '#8d95a3', .2, { met: 1, em: M(0, .02, 0, Math.PI / 2) })] : []) });
      });
      return partes;
    },
    maos: function (r, s, w, h) {
      var P = r.P; P.L.set(s * .60, .68 + .05 * h * w, .32); P.mira.set(s * .52, 1.15, .55);
      P.F.set(-s * .58, .46, .30); aplica(P.F, w, -s * (.44 + .06 * h), .70 + .12 * h, .46);
    },
    poe: function (r, s, w, h) {
      var q = r.o.tes, k = .07 + .36 * (w * h + .5 * (1 - w)); q.position.set(r.LR.x + s * .05, r.LR.y + .26, r.LR.z + .02); q.rotation.set(-.10, -s * .10, -s * (.22 + .06 * r.rebote.v));
      r.o.la.rotation.z = -k; r.o.lb.rotation.z = k;
    }
  };

  OFICIO.fone = {
    monta: function (r, s, cor) {
      var arco = [], i, mic = [V(s * .50, .26, .03), V(s * .52, .13, .14), V(s * .47, .05, .27), V(s * .36, .02, .36), V(s * .25, .03, .405)], l;
      for (i = 0; i <= 18; i++) { var a = i / 18 * Math.PI; arco.push(V(Math.cos(a) * .500, .36 + Math.pow(Math.sin(a), .72) * .385, -.02)); }
      l = [peca(tubo(arco, .038, 6, V(0, 0, 1), false), ESCURO, .35), peca(tubo(arco.slice(4, 15).map(function (p) { return V(p.x * 1.0, p.y + .020, p.z); }), .042, 6, V(0, 0, 1), false, .06), cor, .6, { tipo: CORDAO }),
        peca(tubo(mic, .014, 5, V(0, 1, .2), false), ACO, .3, { met: 1 }), peca(ORQ.caixa(.10, .075, .075, .035, 2), ESCURO, .85, { em: M(s * .225, .03, .415, 0, s * .3) }), peca(bola(.018, 8, 6), cor, .3, { brilho: 2.5, em: M(s * .30, .035, .43) })];
      [-1, 1].forEach(function (d) {
        l.push(peca(torno([[.185, 0], [.205, .05], [.185, .105], [.115, .135], [0, .135]], 18), cor, .32, { em: M(d * .415, .31, -.01, 0, 0, -d * Math.PI / 2) }),
          peca(torno([[.17, -.050], [.208, -.030], [.205, -.005], [.185, .004]], 18), ESCURO, .7, { em: M(d * .445, .31, -.01, 0, 0, -d * Math.PI / 2) }));
      });
      return [{ osso: r.cabeca, pecas: l }];
    },
    maos: function (r, s, w, h) {
      var P = r.P; P.L.set(s * .62, .50, .28); aplica(P.L, Math.max(w, r.ouve), s * .60, 1.00 + .015 * (1 - h) * w, .17);
      P.F.set(-s * .58, .46, .30); aplica(P.F, w, -s * (.50 + .10 * h), .68 + .22 * h, .44);
      P.mira.set(-s * .15, 1.0, 1.4); P.rola = s * .10 * Math.max(w, r.ouve); P.aceno = .16 * w * (1 - h);
    },
    poe: function () {}
  };

  OFICIO.caixa = {
    monta: function (r, s, cor) {
      var q = r.o.cx = r.osso(r.corpo), k = '#c08d55', kk = '#9a6b3b';
      return [{ osso: q, pecas: [peca(ORQ.caixa(.46, .38, .40, .014, 1), k, .85, { tipo: PAPELAO }), peca(new T.BoxGeometry(.085, .384, .406), cor, .4), peca(new T.BoxGeometry(.15, .10, .004), '#f3ead8', .7, { em: M(.13, -.07, .203) }), peca(new T.BoxGeometry(.10, .014, .003), '#3a2413', .8, { em: M(.13, -.055, .206) }), peca(new T.BoxGeometry(.07, .014, .003), '#3a2413', .8, { em: M(.115, -.085, .206) }),
        peca(new T.BoxGeometry(.012, .20, .38), k, .85, { tipo: PAPELAO, em: M(-.285, .245, 0, 0, 0, .72) }), peca(new T.BoxGeometry(.012, .20, .38), k, .85, { tipo: PAPELAO, em: M(.285, .245, 0, 0, 0, -.72) }),
        peca(new T.BoxGeometry(.42, .16, .012), kk, .85, { tipo: PAPELAO, em: M(0, .245, -.235, -.75) }), peca(new T.BoxGeometry(.40, .02, .34), '#24150a', 1, { em: M(0, .183, 0) }),
        peca(torno([[.09, -.02], [.11, 0], [.10, .02], [0, .02]], 12), cor, .35, { em: M(-.08, .21, .04, .5, 0, .35) }), peca(torno([[.07, -.02], [.09, 0], [.08, .02], [0, .02]], 12), C.marfim, .35, { em: M(.10, .215, -.03, .2, 0, -.5) })] }];
    },
    maos: function (r, s, w, h) {
      var P = r.P, g = r.g, u = g.desde / Math.max(.01, g.desde + g.falta), c = r.parado ? 0 : ORQ.curva.vaivem(m.limita(u * 1.12, 0, 1));
      var lx = (g.par ? 1 : -1) * (1 - 2 * c), k = m.mistura(1, lx, w);                   /* de um lado (+1) para o outro (-1) */
      r.cxX = s * k * .60; r.cxY = .62 - .20 * (1 - k * k) * w; r.cxZ = .32 + .36 * (1 - k * k) * w;
      P.L.set(r.cxX + s * .24, r.cxY - .10, r.cxZ + .02); P.F.set(-s * .58, .46, .30); aplica(P.F, w, r.cxX - s * .25, r.cxY - .10, r.cxZ + .02);
      P.L.x = m.mistura(r.cxX + s * .04, P.L.x, w); P.L.y = m.mistura(r.cxY - .20, P.L.y, w); P.L.z += .10 * (1 - w);
      P.mira.set(r.cxX, r.cxY + .1, .6); P.tomba = -s * .09 * k * w;
    },
    poe: function (r, s, w) {
      var q = r.o.cx; q.position.set(r.cxX + (r.LR.x - r.P.L.x), r.cxY + .02 * r.rebote.v + (r.LR.y - r.P.L.y), r.cxZ + (r.LR.z - r.P.L.z)); q.rotation.set(.04, -r.cxX * .35, -r.cxX * .10 * (1 - w) - r.tomba.v * .6);
    }
  };

  /* leva um ponto até (x, y, z) com peso k */
  function aplica(v, k, x, y, z) { if (k > 0) { v.x += (x - v.x) * k; v.y += (y - v.y) * k; v.z += (z - v.z) * k; } return v; }

  /* temperamento: pressa dos movimentos, tamanho do gesto, curiosidade (vezes que olha em volta), quanto pisca */
  var JEITO = {
    cadastro: [1.15, 1.0, .5], notas: [.85, .8, .25], prazos: [1.2, .9, .45], imagens: [.95, 1.25, .8], whats: [1.25, 1.1, .7], reemissor: [.8, .8, .3],
    carrinho: [1.1, 1.2, .8], reengaja: [.9, 1.05, .6], fluxo: [1.0, 1.25, .7], editor: [1.2, 1.0, .35], sac: [.95, .9, .6], estoque: [.9, 1.1, .4]
  };

  /* ================= montagem ================= */
  ORQ.criarRobos = function (ctx) {
    var N = ORQ.agentes.length, robos = [], partes = [], telas = [], i;
    var U = {
      uLuz: { value: new Float32Array(N) }, uDet: { value: 1 },
      uOlho: { value: [] }, uJeito: { value: [] }, uCorA: { value: [] }
    };
    var grupo = new T.Group(); grupo.matrixWorldAutoUpdate = false; ctx.cena.add(grupo);

    /* peças iguais para todos: geometria criada uma vez */
    var G = {
      abaA: torno([[.385, 0], [.425, .014], [.438, .045], [.438, .045], [.420, .052]], 48), friso: torno([[.420, .050], [.420, .072]], 48),
      abaB: torno([[.420, .070], [.438, .078], [.438, .078], [.432, .108], [.402, .130], [.402, .130], [.26, .130]], 48),
      cimaA: torno([[.26, .610], [.36, .610], [.36, .610], [.390, .622], [.398, .645], [.398, .645], [.384, .650]], 48), frisoC: torno([[.384, .648], [.384, .667]], 48),
      cimaB: torno([[.384, .665], [.398, .671], [.398, .671], [.390, .704], [.362, .722], [.362, .722], [0, .730]], 48),
      miolo: torno([[.285, .126], [.322, .146], [.335, .220], [.335, .520], [.320, .597], [.285, .614]], 28),
      cabeca: ORQ.caixa(.82, .60, .56, .185, 4), orelha: torno([[.115, 0], [.122, .022], [.110, .046], [.084, .050], [.070, .040], [0, .040]], 13),
      cabo: ORQ.haste([0, -.02, 0], [0, .085, 0], .085, 12, .075), mao: bola(.112, 14, 9), dedao: bola(.044, 8, 6), punho: new T.TorusGeometry(.056, .024, 3, 9)
    };
    var moldura2 = contorno(.318, .208, 4.2, 30).map(function (p) { return V(p[0], p[1], .278 - .10 * Math.max(0, Math.hypot(p[0] / .318, p[1] / .208) - 1.0)); });
    G.moldura = tubo(moldura2, .030, 5, V(0, 0, 1), true, .115);
    var mola = []; for (i = 0; i <= 19; i++) { var am = i / 19 * TAU * 3; mola.push(V(Math.cos(am) * .036, i / 19 * .085, Math.sin(am) * .036)); }
    G.mola = tubo(mola, .0100, 3, V(0, 1, 0), false);
    var bra = []; for (i = 0; i <= 8; i++) bra.push(V(0, i / 8 * (L1 + L2), 0));
    G.braco = tubo(bra, .042, 6, V(0, 0, 1), false, .115);
    /* vidro da tela: anéis do centro para a borda, com barriga */
    (function () {
      var NB = 28, bo = contorno(.314, .204, 4.2, NB), pos = [0, 0, .036], nor = [0, 0, 1], uv = [0, 0], idx = [], A = 3, v = V();
      for (var a = 1; a <= A; a++) for (var j = 0; j < NB; j++) {
        var k = a / A, x = bo[j][0] * k, y = bo[j][1] * k;
        pos.push(x, y, .036 * (1 - k * k)); v.set(x * .75, y * 1.1, 1).normalize(); nor.push(v.x, v.y, v.z); uv.push(x, y);
      }
      for (j = 0; j < NB; j++) { idx.push(0, 1 + j, 1 + (j + 1) % NB); for (a = 0; a < A - 1; a++) { var q = 1 + a * NB, w = q + NB, j2 = (j + 1) % NB; idx.push(q + j, w + j, w + j2, q + j, w + j2, q + j2); } }
      G.tela = geometria(pos, nor, uv, idx);
    })();
    G.tela.translate(0, 0, .280);

    /* sombra pintada nos cantos onde a luz não entra (não há sombra projetada na cena) */
    function aoAba(x, y, z, nx, ny) { var r = Math.hypot(x, z); return ny > .5 ? m.mistura(.30, 1, m.suave(.31, .435, r)) : (y < .02 ? .6 : 1); }
    function aoMiolo(x, y) { return m.mistura(.34, 1, m.suave(.615, .47, y)) * m.mistura(.62, 1, m.suave(.13, .21, y)); }
    function aoCima(x, y, z, nx, ny) { var r = Math.hypot(x, z); return ny > .5 ? m.mistura(.20, .95, m.suave(.16, .39, r)) : ny < -.5 ? .3 : 1; }
    function aoCabeca(x, y, z, nx, ny) { return m.mistura(.42, 1, m.suave(-.95, .10, ny)) * (.90 + .10 * m.suave(.05, .5, y)); }

    ORQ.agentes.forEach(function (a, i) {
      var s = a.angulo < 0 ? -1 : 1, rng = ORQ.sorteio(911 + i * 77), j = JEITO[a.id] || [1, 1, .5];
      var r = {
        i: i, a: a, s: s, rng: rng, o: {}, pressa: j[0], gesto: j[1], curioso: j[2], fase: rng() * TAU, atraso: .08 + rng() * .08, parado: ctx.parado,
        w: 0, wE: 0, wD: 0, wF: 0, wA: 0, wS: 0, wP: 0, lupa: 0, lupaT: 0, ouve: 0, vaivem: 0, lupaOlho: 0,
        P: { L: V(), F: V(), mira: V(0, .5, 1), rola: 0, tomba: 0, aceno: 0 }, LR: V(), FR: V(), g: { h: .4, desde: 0, falta: 1, forte: false, par: 0 },
        incl: new ORQ.Mola(0, 95, 11), tomba: new ORQ.Mola(0, 95, 10), estica: new ORQ.Mola(1, 300, 15), rebote: new ORQ.Mola(0, 260, 12), pendulo: new ORQ.Mola(0, 60, 3.2),
        yaw: new ORQ.Mola(0, 110 * j[0], 15), pit: new ORQ.Mola(0, 110 * j[0], 15), rol: new ORQ.Mola(0, 80, 11), giroC: new ORQ.Mola(0, 38, 9), antX: new ORQ.Mola(0, 190, 6.5), antZ: new ORQ.Mola(0, 190, 6.5),
        y: 0, vy: 0, agacha: 0, impulso: 0, gira: rng() * TAU, humor: 'ocioso', desdeHumor: 0, inspira: 0,
        foco: { tipo: 'maestro', j: 0, ate: rng() * 2, desde: 0 }, olhoY: 0, olhoP: 0, alvoY: 0, alvoP: 0, ultY: 0, ultP: 0,
        piscaEm: 1 + rng() * 3, piscaT: 9, aberto: [1, 1], tam: 1, incOlho: 0, fel: 0, sorri: 0
      };
      r.osso = function (pai) { var b = new T.Bone(); pai.add(b); return b; };
      r.raiz = r.osso(grupo); r.raiz.position.set(a.lugar.x, a.lugar.y, a.lugar.z); r.raiz.rotation.y = a.lugar.giro;
      r.corpo = r.osso(r.raiz); r.barril = r.osso(r.corpo); r.miolo = r.osso(r.barril); r.cabeca = r.osso(r.corpo); r.antena = r.osso(r.cabeca); r.antena.position.set(0, .635, 0);

      var tons = ['#d8ab74', '#b97f4c', '#c99a62', '#a86c3e'], mad = tons[(i * 5 + 1) % 4], cor = a.cor;
      var corLinha = a.id === 'reemissor' ? '#e4d3b2' : mescla(cor, '#000000', .06);
      partes.push({ i: i, osso: r.barril, pecas: [
        peca(G.abaA, mad, .34, { tipo: MADEIRA, ao: aoAba }), peca(G.friso, cor, .35, { ao: function () { return .8; } }), peca(G.abaB, mad, .30, { tipo: MADEIRA, ao: aoAba }),
        peca(G.cimaA, mad, .34, { tipo: MADEIRA, ao: aoCima }), peca(G.frisoC, cor, .35, { ao: function () { return .8; } }), peca(G.cimaB, mad, .30, { tipo: MADEIRA, ao: aoCima })] });
      partes.push({ i: i, osso: r.miolo, pecas: [peca(G.miolo, corLinha, .62, { tipo: LINHA, ao: aoMiolo })] });
      var cab = [peca(G.cabo, ESCURO, .4, { em: M(0, -.045, 0) }), peca(G.cabeca, '#eadfcb', .30, { tipo: MARFIM, ao: aoCabeca, em: M(0, .34, 0) }), peca(G.moldura, cor, .6, { tipo: CORDAO, em: M(0, .345, 0) })];
      if (a.objeto !== 'fone') [-1, 1].forEach(function (d) {     /* orelhas = botõezinhos de costura */
        cab.push(peca(G.orelha, cor, .28, { em: M(d * .398, .335, -.01, 0, 0, -d * Math.PI / 2) }));
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (f) { cab.push(peca(new T.CircleGeometry(.013, 6), '#120608', 1, { em: M(d * .4395, .335 + f[0] * .024, -.01 + f[1] * .024, 0, d * Math.PI / 2, 0) })); });
      });
      partes.push({ i: i, osso: r.cabeca, pecas: cab });
      partes.push({ i: i, osso: r.antena, pecas: [peca(G.mola, ACO, .25, { met: 1 }), peca(fio([0, 0, 0], [0, .26, 0], .011, 6), ACO, .2, { met: 1 }), peca(bola(.064, 12, 8), cor, .16, { brilho: .30, em: M(0, .29, 0) })] });

      r.bracos = [-1, 1].map(function (d) {
        var b = { d: d, b1: r.osso(r.corpo), b2: r.osso(r.corpo), mao: r.osso(r.corpo), q: new T.Quaternion() };
        partes.push({ i: i, osso: b.b1, pecas: [peca(G.braco, corLinha, .62, { tipo: CORDAO, segundo: b.b2 }), peca(bola(.060, 7, 4), cor, .4)] });
        partes.push({ i: i, osso: b.b2, pecas: [peca(G.punho, cor, .45, { em: M(0, L1 + L2 - .045, 0, Math.PI / 2) })] });
        partes.push({ i: i, osso: b.mao, pecas: [peca(G.mao, '#eee3cf', .36, { tipo: MARFIM, em: M(0, .062, 0, 0, 0, 0, .98, 1.12, .80) }), peca(G.dedao, '#eee3cf', .36, { tipo: MARFIM, em: M(-d * .098, .066, .034, 0, 0, d * .75, 1, 1.75, 1) })] });
        return b;
      });
      r.of = OFICIO[a.objeto]; r.of.monta(r, s, cor).forEach(function (x) { x.i = i; partes.push(x); });
      telas.push({ i: i, osso: r.cabeca, pecas: [peca(G.tela, '#07070c', .10, { em: M(0, .345, 0) })] });
      U.uOlho.value.push(new T.Vector4(0, 0, 1, 1)); U.uJeito.value.push(new T.Vector4(0, 1, 0, 0));
      var ce = new T.Color(a.id === 'reemissor' ? '#ffe9c2' : cor); U.uCorA.value.push(V(ce.r, ce.g, ce.b));
      robos.push(r);
    });

    var malha = ORQ.boneco(ctx.cena, partes, materialCorpo(U)), vidro = ORQ.boneco(ctx.cena, telas, materialTela(U));
    marca(malha, partes); marca(vidro, telas);

    /* completa os atributos que o boneco comum não tem: dono, tipo de superfície, eixo da fibra, sombra pintada e cotovelo macio */
    function marca(ml, lista) {
      var g = ml.geometry, n = g.attributes.position.count, dono = new Float32Array(n * 2), eixo = new Float32Array(n * 3), v = 0, w = V();
      var pos = g.attributes.position, nor = g.attributes.normal, cor = g.attributes.color, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
      lista.forEach(function (parte) {
        parte.pecas.forEach(function (p) {
          if (!p) return;
          var o = p.o, ge = p.geo.attributes.eixo, c = p.geo.attributes.position.count, seg = o.segundo ? ml.skeleton.bones.indexOf(o.segundo) : -1;
          for (var k = 0; k < c; k++, v++) {
            dono[v * 2] = parte.i; dono[v * 2 + 1] = o.tipo || LISO;
            if (ge) { w.fromBufferAttribute(ge, k); if (o.em) w.transformDirection(o.em); } else w.set(0, 1, 0);
            eixo[v * 3] = w.x; eixo[v * 3 + 1] = w.y; eixo[v * 3 + 2] = w.z;
            if (o.ao) { var f = o.ao(p.geo.attributes.position.getX(k), p.geo.attributes.position.getY(k), p.geo.attributes.position.getZ(k), p.geo.attributes.normal.getX(k), p.geo.attributes.normal.getY(k)); cor.setXYZ(v, cor.getX(v) * f, cor.getY(v) * f, cor.getZ(v) * f); }
            if (seg >= 0) { var q = m.suave(L1 - .13, L1 + .13, pos.getY(v)); si.setY(v, seg); sw.setXYZW(v, 1 - q, q, 0, 0); }
          }
        });
      });
      g.setAttribute('aDono', new T.BufferAttribute(dono, 2)); g.setAttribute('aEixo', new T.BufferAttribute(eixo, 3));
    }

    /* sombra de contato: um disco macio por robô, encolhe quando ele pula */
    var sombra = new T.InstancedMesh(new T.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'varying vec2 vP;varying float vA;void main(){vP=uv*2.-1.;vA=instanceMatrix[1][1];vec4 p=instanceMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*p;}',
      fragmentShader: 'varying vec2 vP;varying float vA;void main(){float r=length(vP);float a=smoothstep(.92,.40,r);gl_FragColor=vec4(.012,.004,.006,a*a*.80*vA);}'
    }), N);
    sombra.frustumCulled = false; sombra.renderOrder = 1; ctx.cena.add(sombra);

    /* ================= atuação ================= */
    var cam = V(), tmp = V(), tmp2 = V(), eo = V(), n1 = V(), pol = V(), H = V(), Y = V(0, 1, 0), qA = new T.Quaternion(), mS = new T.Matrix4(), esfera = new T.Sphere();
    var ponteiro = V(), temPonteiro = false, ponteiroFora = null, TU = { ini: 0, fase: '' }, naipeIdx = {}, batidaAnt = 0, quemNo = -1;
    ORQ.naipes.forEach(function (n, k) { naipeIdx[n.id] = k; });

    function pula(r, v) { if (r.parado) return; if (r.agacha <= 0 && r.y <= .001) { r.agacha = .13; r.impulso = v; } }
    ORQ.em('nota', function (d) {
      var r = robos[d.agente]; if (!r) return;
      var f = d.forca || .7; r.rebote.chuta(9 * f); r.estica.chuta(-1.25 * f); r.pendulo.chuta(((r.vaivem ^= 1) ? 1 : -1) * 1.1 * f);
      if (r.a.objeto === 'quadros' && f > .6 && (d.n || 0) % 4 === 0) r.viraAlvo = Math.min(r.viraAlvo + 1, Math.floor(r.vira) + 2);
      if (d.dedo) { r.antX.chuta(9); r.estica.chuta(2.2); if (!r.parado && r.y <= .001) r.vy = 1.25; olhaPara(r, 'camera', 0, 1.1); r.piscaT = 9; }
    });
    ORQ.em('confere', function (d) { var r = robos[d.agente]; if (r) r.lupaT = 1.5; });
    ORQ.em('tutti', function (d) {
      TU.fase = d.fase;
      if (d.fase === 'prepara') { TU.ini = Math.ceil(d.b / 4) * 4; robos.forEach(function (r) { olhaPara(r, 'maestro', 0, 2.5); }); }
      if (d.fase === 'naipe') robos.forEach(function (r) { if (r.a.naipe === d.naipe) { r.agacha = 0; if (!r.parado) r.vy = 3.1; r.estica.chuta(2.6); r.rebote.chuta(10); r.sorri = 1.1; olhaPara(r, 'maestro', 0, 1.2); } });
      if (d.fase === 'apice') robos.forEach(function (r) { r.sorri = 1.2; if (d.ja) { r.agacha = 0; if (!r.parado) r.vy = 2.9; r.estica.chuta(2.4); r.rebote.chuta(9); } });   /* ja: os 12 entram de uma vez */
    });
    ORQ.em('solo', function (d) { var r = robos[d.agente]; if (r) { r.acena = 2.0; olhaPara(r, 'camera', 0, 2.6); } });
    ORQ.em('entrega', function (d) { if (typeof d.para === 'number' && robos[d.para] && typeof d.de === 'number') olhaPara(robos[d.para], 'vizinho', d.de, .8); });

    function olhaPara(r, tipo, j, dura) { r.foco.tipo = tipo; r.foco.j = j; r.foco.ate = dura; r.foco.desde = 0; }

    /* escolhe para onde olhar: o estado manda, o temperamento decide o resto */
    function escolhe(r, e) {
      var k = r.rng(), d = r.rng(), viz;
      if (e.humor === 'duvida') return olhaPara(r, r.desdeHumor < .8 ? 'fio' : k < .8 ? 'camera' : 'maestro', 0, 1.2 + d * 1.4);
      if (e.humor === 'espera') return olhaPara(r, k < .55 ? 'botao' : k < .85 ? 'maestro' : 'camera', 0, .9 + d * 1.1);
      if (quemNo >= 0 && quemNo !== r.i) {
        var q = robos[quemNo].a.lugar, l = r.a.lugar, perto = Math.hypot(q.x - l.x, q.z - l.z) < 3.4;
        if (k < (perto ? .72 : .22) * (e.humor === 'trabalhando' ? .7 : 1)) return olhaPara(r, 'vizinho', quemNo, .8 + d * 1.1);
      }
      if (e.humor === 'trabalhando') return olhaPara(r, r.foco.tipo !== 'obra' || k < .72 ? 'obra' : k < .9 ? 'maestro' : temPonteiro ? 'ponteiro' : 'camera', 0, r.foco.tipo === 'obra' ? .6 + d * .6 : 1.6 + d * 2.2);
      if (e.humor === 'feliz') return olhaPara(r, k < .6 ? 'camera' : 'maestro', 0, 1 + d);
      if (temPonteiro && k < .25 + r.curioso * .4) return olhaPara(r, 'ponteiro', 0, 1.2 + d * 2);
      viz = Math.floor(r.rng() * N); if (viz === r.i) viz = (viz + 1) % N;
      olhaPara(r, k < .36 ? 'maestro' : k < .36 + r.curioso * .30 ? 'vizinho' : k < .80 ? 'camera' : k < .90 ? 'alto' : 'obra', viz, (1.1 + d * 2.6) / (.6 + r.curioso));
    }

    /* ângulos (no espaço do robô) para o ponto que ele quer olhar */
    function mede(r) {
      var f = r.foco, l = r.a.lugar, by = r.corpo.rotation.y;
      if (f.tipo === 'obra' || f.tipo === 'fio') {
        if (f.tipo === 'fio') tmp.set(0, .35, .9); else tmp.copy(r.P.mira);
        r.alvoY = m.limita(Math.atan2(tmp.x, tmp.z + .35), -.46, .46); r.alvoP = m.limita(Math.atan2(tmp.y - 1.08, Math.hypot(tmp.x, tmp.z) + .25), -.40, .34); return;
      }
      if (f.tipo === 'camera') tmp.copy(cam);
      else if (f.tipo === 'vizinho') API.cabeca(f.j, tmp).y -= .55;
      else if (f.tipo === 'ponteiro' && temPonteiro) tmp.copy(ponteiro);
      else if (f.tipo === 'botao') { if (ctx.botao && ctx.botao.pos) ctx.botao.pos(tmp); else tmp.set(ORQ.CENA.botao.x, ORQ.CENA.botao.y, ORQ.CENA.botao.z); }
      else if (f.tipo === 'alto') tmp.set(l.x * .4 + Math.sin(r.fase) * 3, 6.5, 6);
      else { if (ctx.maestro && ctx.maestro.agulha) { ctx.maestro.agulha(tmp); tmp.multiplyScalar(.5); tmp.y += 1.0; } else tmp.set(0, 2, 0); }
      var x = tmp.x - l.x, z = tmp.z - l.z, a = Math.atan2(x, z) - l.giro - by; a = Math.atan2(Math.sin(a), Math.cos(a));
      r.alvoY = m.limita(a, -1.05, 1.05); r.alvoP = m.limita(Math.atan2(tmp.y - l.y - 1.1, Math.hypot(x, z)), -.36, .42);
    }

    /* o gesto sabe a partitura: arma antes da nota, bate em cima dela e quica */
    function golpe(r, b) {
      var g = r.g, rit = r.a.ritmo || 'x.x.x.x.', n = rit.length, p = b * 2, i0 = Math.floor(p), f = p - i0, k, c = 0, tot = 0;
      for (k = 0; k < n && rit[((i0 - k) % n + n) % n] === '.'; k++); g.desde = (k + f) / 2;
      for (k = 1; k <= n && rit[(i0 + k) % n] === '.'; k++); g.falta = (k - f) / 2; g.forte = rit[(i0 + k) % n] === 'X';
      for (k = 0; k < n; k++) if (rit[k] !== '.') { tot++; if (k <= ((i0 % n) + n) % n) c++; }
      g.par = (Math.floor(i0 / n) * tot + c) & 1;
      var h = .34 * m.suave(0, .20, g.desde) + (g.forte ? .78 : .58) * m.suave(.50, .14, g.falta) + .10 * Math.sin(m.limita(g.desde / .16, 0, 1) * Math.PI);
      if (g.falta < .14) { k = g.falta / .14; h *= 1 - (1 - k) * (1 - k); }
      g.h = h;
    }

    /* cinemática inversa de dois ossos. O braço é cordão: se o alvo está longe, estica um pouco */
    function dobra(r, br, alvo, real, ver) {
      var ex = r.estica.v, sx = br.d * .365, sy = .665 * ex, sz = .05, x = alvo.x - sx, y = alvo.y - sy, z = alvo.z - sz;
      var d = Math.max(.12, Math.hypot(x, y, z)), k = m.limita(d / ((L1 + L2) * .965), 1, 1.42), l1 = L1 * k, l2 = L2 * k;
      n1.set(x / d, y / d, z / d); d = Math.min(d, (l1 + l2) * .985);
      pol.set(br.d * 1.0, -.75, -.35); pol.addScaledVector(n1, -pol.dot(n1)); if (pol.lengthSq() < 1e-5) pol.set(br.d, 0, 0); pol.normalize();
      var a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      eo.set(sx + n1.x * a + pol.x * h, sy + n1.y * a + pol.y * h, sz + n1.z * a + pol.z * h); H.set(sx + n1.x * d, sy + n1.y * d, sz + n1.z * d);
      br.b1.position.set(sx, sy, sz); tmp.set(eo.x - sx, eo.y - sy, eo.z - sz).normalize(); br.b1.quaternion.setFromUnitVectors(Y, tmp); br.b1.scale.set(ver, k * ver, ver);
      tmp.copy(H).sub(eo).normalize(); br.b2.position.copy(eo).addScaledVector(tmp, -l1); br.b2.quaternion.setFromUnitVectors(Y, tmp); br.b2.scale.set(ver, k * ver, ver);
      br.mao.position.copy(H); br.mao.quaternion.copy(br.b2.quaternion); br.mao.scale.setScalar(Math.max(.001, ver)); real.copy(H).addScaledVector(tmp, .055);
    }

    function quica(k) { /* queda com quiques */
      var n = 7.5625, d = 2.75; k = m.limita(k, 0, 1);
      if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + .75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + .9375; return n * (k -= 2.625 / d) * k + .984375;
    }

    var semPisca = 0; ORQ.em('plano', function () { semPisca = .8; });      /* ninguém pisca logo depois de um corte: o plano abre com o olho aberto */
    function anima(r, e, dt, t, b, novaBatida) {
      var s = r.s, P = r.P, g = r.g, tr = e.humor === 'trabalhando', calmo = r.parado = ctx.parado, apice = ctx.clima.tutti * (TU.fase === 'apice' ? 1 : 0), p = e.presenca;
      if (p < .002) { r.raiz.scale.setScalar(.0001); U.uLuz.value[r.i] = 0; return; }
      r.raiz.scale.setScalar(1);

      if (e.humor !== r.humor) {
        r.humor = e.humor; r.desdeHumor = 0; r.foco.ate = 0; r.sorri = 0;
        if (e.humor === 'feliz') { pula(r, 2.7); r.sorri = 1.6; }
        if (e.humor === 'duvida') { r.estica.chuta(-2.4); r.antZ.chuta(8); r.piscaT = 9; }
        if (e.humor === 'espera') { r.estica.chuta(1.8); r.piscaT = 9; }
      }
      r.desdeHumor += dt;
      r.w = m.segue(r.w, tr ? 1 : 0, 7, dt); r.wE = m.segue(r.wE, e.humor === 'espera' ? 1 : 0, 7, dt); r.wD = m.segue(r.wD, e.humor === 'duvida' ? 1 : 0, 9, dt);
      r.wF = m.segue(r.wF, e.humor === 'feliz' && r.desdeHumor < 1.15 ? 1 : 0, 9, dt); r.acena = Math.max(0, (r.acena || 0) - dt); r.wA = m.segue(r.wA, r.acena > 0 && e.humor !== 'duvida' && e.humor !== 'espera' ? 1 : 0, 8, dt);
      r.wS = m.segue(r.wS, m.limita(e.susto * 1.5 - .3, 0, 1), 18, dt); r.wP = m.segue(r.wP, e.humor === 'duvida' && r.desdeHumor < .85 ? 1 : 0, 14, dt); r.sorri = Math.max(0, r.sorri - dt);
      r.lupaT = Math.max(0, r.lupaT - dt); r.lupa = m.segue(r.lupa, tr && (r.lupaT > 0 || (r.a.objeto === 'nota' && e.etapa === 2)) ? 1 : 0, 6, dt);
      r.ouve = m.segue(r.ouve, r.foco.tipo === 'obra' || r.foco.tipo === 'maestro' ? .75 : 0, 3, dt);

      /* tutti: todos inspiram juntos na preparação; o naipe que ainda não entrou segura o ar; agacha antes de entrar */
      var nEnt = naipeIdx[r.a.naipe], entra = TU.ini + nEnt * 4, falta = entra - b, insp = 0;
      if (ctx.regente.emTutti && falta > 0) { insp = m.suave(TU.ini - 1.6, TU.ini - .1, b) * (b > TU.ini ? .55 : 1); if (falta < .42) insp = -1.5 * m.suave(.42, .1, falta); }
      r.inspira = m.segue(r.inspira, calmo ? 0 : insp, 9, dt);

      golpe(r, b);
      P.rola = 0; P.tomba = 0; P.aceno = 0;
      var hh = calmo ? .5 : g.h * Math.min(1.25, r.gesto + .2 * apice);
      r.of.maos(r, s, r.w, hh, e, t, b);

      /* camadas de humor por cima do ofício */
      var bal = calmo ? 0 : Math.sin(t * 5 + r.fase), resp = calmo ? 0 : Math.sin(t * 1.75 * r.pressa + r.fase);
      P.F.y += .012 * resp; P.L.y += .010 * resp;
      if (!calmo) { P.F.y += r.w * .050 * Math.cos(b * TAU + r.fase); P.F.x += r.w * .030 * Math.sin(b * Math.PI + r.fase); P.aceno += r.w * .035 * Math.cos(b * TAU); }   /* enquanto a próxima nota não vem, ele segue no balanço */
      if (r.inspira > 0) { P.F.y += .16 * r.inspira; P.F.x -= s * .05 * r.inspira; P.L.y += .07 * r.inspira; }
      if (apice > .02 && !calmo) aplica(P.F, apice * .75, -s * .60, 1.02 + .20 * Math.cos(b * TAU), .24);
      aplica(P.F, r.wF, -s * .60, 1.16 + .05 * bal, .22); P.L.y += .10 * r.wF;
      aplica(P.F, r.wA * (1 - r.wF), -s * (.62 + .09 * Math.sin(t * 9)), 1.18, .24);
      aplica(P.F, r.wE, -s * .575, 1.29 + (calmo ? 0 : .035 * Math.max(0, Math.sin(b * Math.PI))), .20); P.L.y -= .05 * r.wE;
      if (r.a.objeto === 'caixa') r.cxY -= .05 * r.wE;
      aplica(P.F, r.wD, -s * .84, .70 + .012 * bal, .36); aplica(P.L, r.wD * (r.a.objeto === 'fone' ? 1 : .5), s * .84, .70, .36);
      var puxa = calmo ? 0 : r.wP * (Math.sin(m.limita(r.desdeHumor / .34, 0, 1) * Math.PI) * .6 + Math.sin(m.limita((r.desdeHumor - .40) / .42, 0, 1) * Math.PI));
      aplica(P.F, r.wP, -s * .06, .46 + .06 * puxa, .66 - .12 * puxa);
      aplica(P.F, r.wS * (1 - r.wD), -s * .52, .98, .40);

      /* corpo: inclina para o trabalho, balança parado, passa do ponto e assenta */
      var ativo = 1 - r.w; quieto(r);
      var bx = r.w * (.10 + .05 * (1 - hh)) + r.wE * .13 - puxa * .20 - r.wS * .12 - .04 * Math.max(0, r.inspira) + .035 * r.wF;
      var bz = -s * r.w * .045 + P.tomba + ativo * (calmo ? 0 : .022 * Math.sin(t * 1.05 * r.pressa + r.fase * 2)) + r.wE * s * .05 + r.wD * -s * .05;
      r.incl.alvo = bx; r.tomba.alvo = bz; r.incl.passo(dt); r.tomba.passo(dt); r.rebote.passo(dt); r.pendulo.passo(dt);

      /* pulo */
      if (r.agacha > 0) { r.agacha -= dt; if (r.agacha <= 0) { r.vy = r.impulso; r.estica.chuta(2.4); } }
      if (apice > .3 && novaBatida && !calmo && r.y <= .001 && e.humor !== 'duvida') { r.vy = 1.75 + .35 * r.gesto; r.estica.chuta(1.6); }
      if (r.vy !== 0 || r.y > 0) { r.vy -= 15 * dt; r.y += r.vy * dt; if (r.y <= 0) { r.estica.chuta(Math.max(-3.4, r.vy * 1.05)); r.antX.chuta(-r.vy * 2); r.y = 0; r.vy = 0; } }
      var anteBat = apice > .3 && !calmo ? m.suave(.22, .04, 1 - m.fract(b)) * .09 : 0;
      r.estica.alvo = 1 + .013 * resp * (1 - .5 * r.w) + .075 * r.inspira - (r.agacha > 0 ? .17 : 0) - anteBat + m.limita(r.vy * .022, -.03, .07) + .03 * r.wE;
      var sq = m.limita(r.estica.passo(dt), .80, 1.17), lar = 1 / Math.sqrt(sq);

      /* entrada em cena: cai e quica, a cabeça desdobra, os braços saem, o objeto aparece, os olhos acendem */
      var queda = 0, cabK = 1, objK = 1, braK = 1, olK = 1, dob = 0;
      if (p < .999) {
        queda = 3.4 * (1 - quica(p / .56)); cabK = m.suave(.36, .62, p); dob = 1 - ORQ.curva.passa(m.limita((p - .42) / .34, 0, 1)); braK = m.suave(.58, .74, p); objK = p < .66 ? 0 : ORQ.curva.passa(m.limita((p - .66) / .26, 0, 1)); olK = m.suave(.84, .97, p);
        var ch = Math.abs(p / .56 - .3636) < .05 || Math.abs(p / .56 - .7272) < .04 ? .10 : 0; sq -= ch; lar = 1 / Math.sqrt(sq);
      }

      var cx = r.incl.v, cz = r.tomba.v;
      r.corpo.position.set(-Math.sin(cz) * .10, r.y + queda + .40 * Math.abs(Math.sin(cx)) + .40 * Math.abs(Math.sin(cz)), 0);
      r.giroC.alvo = r.yaw.v * .22 + s * .07 * r.w; r.giroC.passo(dt);
      r.corpo.rotation.set(cx, -r.a.lugar.giro * .34 + r.giroC.v, cz);
      r.barril.scale.set(lar, sq, lar);

      /* a linha sai: o miolo gira e emagrece */
      if (tr) r.gira += dt * (2.4 + 3.2 * e.acento) * r.pressa; else if (e.humor === 'duvida') r.gira += dt * puxa * 1.2;
      var raio = m.mistura(.72, 1.13, m.limita(e.carga, 0, 1)); r.miolo.rotation.y = -r.gira; r.miolo.scale.set(raio, 1, raio); r.raioMiolo = .334 * raio * lar;

      /* olhar: o olho chega, depois a cabeça, por último o corpo */
      r.foco.ate -= dt; r.foco.desde += dt; if (r.foco.ate <= 0) { escolhe(r, e); if (r.rng() < .35) r.piscaT = 0; }
      mede(r);
      var nao = r.wD * (calmo ? 0 : .30 * Math.sin(t * 8.5) * m.suave(.55, .75, Math.sin(t * 1.5 + 1.2))) * (r.desdeHumor > 1 ? 1 : 0);
      if (r.foco.desde > r.atraso) { r.yaw.alvo = r.alvoY * .84; r.pit.alvo = r.alvoP * .80; }
      r.yaw.passo(dt); r.pit.passo(dt);
      r.rol.alvo = P.rola + r.wE * -s * .16 + r.wD * s * .15 + r.wF * .06 * bal + (r.foco.tipo === 'vizinho' ? .07 * Math.sign(r.alvoY) : 0) + (calmo ? 0 : .02 * Math.sin(t * .8 + r.fase)); r.rol.passo(dt);
      r.olhoY = m.segue(r.olhoY, r.alvoY, 24, dt); r.olhoP = m.segue(r.olhoP, r.alvoP, 24, dt);
      var nod = P.aceno + r.w * .05 * (1 - hh) - .10 * Math.max(0, r.inspira);
      r.cabeca.position.set(0, PESCOCO * sq - .10 * dob, .0); r.cabeca.rotation.set(-r.pit.v + nod - cx * .55 + dob * 1.15, r.yaw.v + nao, r.rol.v - cz * .6); r.cabeca.scale.setScalar(Math.max(.001, cabK * (1 + (sq - 1) * .25)));

      /* antena: fica para trás da cabeça e chicoteia */
      if (dt > 0) {
        var vy = (r.yaw.v + nao - r.ultY) / dt, vp = (r.cabeca.rotation.x - r.ultP) / dt; r.ultY = r.yaw.v + nao; r.ultP = r.cabeca.rotation.x;
        r.antZ.alvo = m.limita(vy * .07 - r.rol.vel * .08 - r.tomba.vel * .10, -.6, .6); r.antX.alvo = m.limita(-vp * .07 - r.vy * .03, -.6, .6);
      }
      r.antena.rotation.set(m.limita(r.antX.passo(dt), -.8, .8) - .10, 0, m.limita(r.antZ.passo(dt), -.8, .8) + s * -.06);

      /* mãos e objeto */
      dobra(r, r.bracos[s > 0 ? 1 : 0], P.L, r.LR, Math.max(.001, braK)); dobra(r, r.bracos[s > 0 ? 0 : 1], P.F, r.FR, Math.max(.001, braK));
      r.of.poe(r, s, r.w, hh, e, dt, t, b);
      if (objK < 1) for (var nome in r.o) if (r.o[nome].parent === r.corpo) r.o[nome].scale.setScalar(Math.max(.001, objK)); else continue;
      else if (r.objAnt !== 1) for (nome in r.o) if (r.o[nome].parent === r.corpo) r.o[nome].scale.setScalar(1);
      r.objAnt = objK;

      /* rosto */
      r.piscaEm -= dt; if (r.piscaEm <= 0) { r.piscaEm = (2 + r.rng() * 3.4); if (!r.wS || r.wS < .2) r.piscaT = 0; }
      if (semPisca > 0) r.piscaT = 9;
      r.piscaT += dt; var pk = r.piscaT < .06 ? 1 - r.piscaT / .06 : r.piscaT < .09 ? 0 : Math.min(1, (r.piscaT - .09) / .11);
      var sorri = Math.max(e.humor === 'feliz' && r.desdeHumor < 1.6 ? 1 : 0, r.sorri > 0 ? 1 : 0) * (1 - r.wS); r.fel = m.segue(r.fel, sorri, 13, dt);
      var aE = 1, aD = 1, tam = 1, inc = 0;
      if (tr) { aE = aD = .82; inc = -.26; }
      if (e.humor === 'ocioso') { aE = aD = .92; tam = .96; }
      if (e.humor === 'espera') { tam = 1.10; aE = aD = 1.06; inc = .42; }
      if (e.humor === 'duvida') { tam = 1.04; aE = s > 0 ? 1.06 : .50; aD = s > 0 ? .50 : 1.06; inc = .95; }
      if (r.wS > .15) { tam = 1.20; aE = aD = 1.10; inc = 0; }
      if (r.inspira > .1) { tam = 1.14; aE = aD = 1.08; inc = 0; }
      if (apice > .4 && e.humor !== 'duvida') tam = 1.08;
      r.aberto[0] = m.segue(r.aberto[0], aE, 16, dt); r.aberto[1] = m.segue(r.aberto[1], aD, 16, dt); r.tam = m.segue(r.tam, tam, 16, dt); r.incOlho = m.segue(r.incOlho, inc, 14, dt);
      var trem = e.humor === 'duvida' && r.desdeHumor < .5 && !calmo ? .016 * Math.sin(t * 70) : 0, fech = m.mistura(pk, 1, r.fel) * olK;
      var ox = m.limita((r.olhoY - r.yaw.v) * .17, -.062, .062) / (r.tam * r.tam * r.tam) + trem, oy = m.limita((r.olhoP - r.pit.v) * .17, -.040, .040);
      U.uOlho.value[r.i].set(ox, oy, r.aberto[0] * fech, r.aberto[1] * fech); U.uJeito.value[r.i].set(r.fel, r.tam * (.4 + .6 * olK), r.incOlho, (r.lupaOlho || 0) * (1 - r.wS));
      U.uLuz.value[r.i] = m.limita(e.luz, 0, 1) * (p < .999 ? m.suave(0, .1, p) : 1);

      r.raiz.updateMatrixWorld(true);
    }
    function quieto(r) { if (!r.parado) return; r.rebote.vel = r.pendulo.vel = r.antX.vel = r.antZ.vel = 0; r.estica.vel *= .2; r.y = r.vy = r.agacha = 0; }

    var API = {
      atualizar: function (dt, t, b) {
        dt = Math.min(dt, .05); semPisca = Math.max(0, semPisca - dt); cam.copy(ctx.camera.position);
        temPonteiro = false;
        if (ponteiroFora) { ponteiro.copy(ponteiroFora); temPonteiro = true; }
        else if (ctx.ponteiro && ctx.ponteiro.dentro) { tmp2.set(ctx.ponteiro.x, ctx.ponteiro.y, .5).unproject(ctx.camera).sub(cam).normalize(); ponteiro.copy(cam).addScaledVector(tmp2, cam.length() * .72); temPonteiro = true; }
        quemNo = -1; for (var i = 0; i < N; i++) if (ctx.estados[i].humor === 'duvida') quemNo = i;
        var nb = Math.floor(b), nova = nb !== batidaAnt; batidaAnt = nb;
        for (i = 0; i < N; i++) {
          var r = robos[i], e = ctx.estados[i]; anima(r, e, dt, t, b, nova);
          var alt = r.corpo.position.y, k = m.limita(1 - alt * .9, .0, 1) * (e.presenca < .002 ? 0 : 1);
          mS.makeScale(.75 + .25 * k, Math.max(.0001, k), .75 + .25 * k); mS.setPosition(r.a.lugar.x, r.a.lugar.y + .010, r.a.lugar.z); sombra.setMatrixAt(i, mS);
        }
        sombra.instanceMatrix.needsUpdate = true;
      },
      /* na frente do miolo, um pouco afastado; sobe e desce como numa bobina enquanto trabalha */
      ancora: function (i, v) { var r = robos[i], sobe = .37 + .11 * Math.sin(r.gira * .23 + r.fase) * r.w; return v.set(0, sobe * r.estica.v, (r.raioMiolo || .34) + .004).applyMatrix4(r.corpo.matrixWorld); },
      cabeca: function (i, v) { return v.set(0, 1.03, 0).applyMatrix4(robos[i].cabeca.matrixWorld); },
      /* cápsula folgada: uma bola na cabeça e outra no corpo */
      acerta: function (raio) {
        var melhor = 1e9, qual = -1;
        for (var i = 0; i < N; i++) {
          if (ctx.estados[i].presenca < .5) continue;
          for (var k = 0; k < 2; k++) {
            esfera.center.set(0, k ? .36 : 1.10, .05).applyMatrix4(robos[i].corpo.matrixWorld); esfera.radius = k ? .54 : .60;
            if (raio.ray.intersectSphere(esfera, tmp2)) { var d = tmp2.distanceTo(raio.ray.origin); if (d < melhor) { melhor = d; qual = i; } }
          }
        }
        return qual;
      },
      olha: function (v) { ponteiroFora = v ? (ponteiroFora || V()).copy(v) : null; },
      qualidade: function (n) { U.uDet.value = n <= 0 ? .55 : 1; sombra.visible = true; }
    };
    API.atualizar(0, ctx.t || 0, ctx.b || 0);
    return API;
  };
})();
