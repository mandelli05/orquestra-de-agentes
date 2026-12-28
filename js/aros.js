/* Orquestra de Agentes · bastidores
   Aros de bordar que surgem acima do agente quando algo merece ser lido: são os "balões" desta peça.
     ferramenta → o sistema em uso     confere → a palavra conferida, certo ou errado e cinco furinhos de progresso
     relogio    → a hora               no / aprovacao → o motivo ou a pergunta; ficam até uma pessoa decidir
   Cada aro é um balão preso por um fio à cabeça de quem o mostra. Vários no mesmo agente abrem em leque.
   Todas as palavras saem de dados.js e regente.js: um atlas bordado é desenhado uma vez só, na criação.
   Três chamadas de desenho (madeira, pano e fio), na camada SO_CAMERA. Sem aro em cena, não desenha nada. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, C = ORQ.cor, PI = Math.PI;
  var MAX = 11, LADO = 6, CEL = 256;          /* aros ao mesmo tempo; células do atlas por lado; pixels por célula */
  var RAIO = { ferramenta: .62, confere: .70, relogio: .66, no: .90, aprovacao: .90 };
  var PANO = .93;                             /* raio do pano dentro do aro de raio 1 */

  /* ================= atlas: palavras em ponto cheio =================
     R = onde há linha · G = relevo dos pontos já iluminado · B = sombra no pano */
  function criaAtlas() {
    var lista = [], onde = {};
    function pede(tipo, txt) { var k = tipo + '|' + txt; if (onde[k] === undefined && lista.length < LADO * LADO) { onde[k] = lista.length; lista.push([tipo, txt]); } }
    pede('sinal', 'certo'); pede('sinal', 'errado');
    ORQ.missoes.forEach(function (M) {
      M.partitura.forEach(function (n) {
        if (n[1] === 's') pede('palavra', ORQ.sistema[n[3]].nome);
        else if (n[1] === 'c') pede('confere', n[3]);
        else if (n[1] === 'h') pede('palavra', n[3]);
        else if (n[1] === 'no' || n[1] === 'ap') pede('frase', n[3]);
      });
    });
    ORQ.agentes.forEach(function (a) { pede('frase', a.no); });
    ORQ.sistemas.forEach(function (s) { pede('palavra', s.nome); });

    var c = document.createElement('canvas'); c.width = c.height = CEL * LADO;
    var g = c.getContext('2d', { willReadFrequently: true }), saida = new Uint8Array(CEL * LADO * CEL * LADO * 4);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = g.lineJoin = 'round';
    function fonte(px) { g.font = '800 ' + px + 'px ' + ORQ.FONTE.texto; }
    /* maior letra que cabe no disco, experimentando de 1 a 5 linhas equilibradas */
    function encaixa(txt, r, cy, max) {
      var pal = txt.split(' '), melhor = { px: 0, nota: 0 };
      for (var n = 1; n <= Math.min(5, pal.length); n++) {
        fonte(100); var total = g.measureText(txt).width / n, linhas = [], at = '';
        pal.forEach(function (p, j) { var t = at ? at + ' ' + p : p; if (at && linhas.length < n - 1 && (g.measureText(t).width > total * 1.12 || pal.length - j <= n - 1 - linhas.length)) { linhas.push(at); at = p; } else at = t; });
        linhas.push(at);
        for (var px = max; px * (1 - .11 * (n - 1)) > melhor.nota; px -= 1) {
          var ok = true;
          for (var l = 0; l < linhas.length && ok; l++) { var y = Math.abs(cy + (l - (linhas.length - 1) / 2) * px * 1.04) + px * .36, meia = Math.sqrt(Math.max(0, r * r - y * y)); if (g.measureText(linhas[l]).width * px / 100 / 2 > meia) ok = false; }
          if (ok) { melhor = { px: px, linhas: linhas, nota: px * (1 - .11 * (n - 1)) }; break; }
        }
      }
      return melhor;
    }
    lista.forEach(function (z, k) {
      var cx = (k % LADO + .5) * CEL, cyC = (Math.floor(k / LADO) + .5) * CEL, u = CEL / 2 / PANO;    /* u = pixels por raio do aro */
      g.save(); g.beginPath(); g.rect(cx - CEL / 2, cyC - CEL / 2, CEL, CEL); g.clip();
      if (z[0] === 'sinal') {
        g.lineWidth = u * .13; g.beginPath();
        if (z[1] === 'certo') { g.moveTo(cx - u * .22, cyC + u * .10); g.lineTo(cx - u * .05, cyC + u * .26); g.lineTo(cx + u * .26, cyC - u * .13); }
        else { g.moveTo(cx - u * .20, cyC - u * .14); g.lineTo(cx + u * .20, cyC + u * .26); g.moveTo(cx + u * .20, cyC - u * .14); g.lineTo(cx - u * .20, cyC + u * .26); }
        g.stroke();
      } else {
        var cy = z[0] === 'confere' ? -u * .34 : 0, e = encaixa(z[1], u * (z[0] === 'frase' ? .79 : .775), cy, u * (z[0] === 'confere' ? .40 : .64));
        fonte(e.px); e.linhas.forEach(function (l, j) { g.fillText(l, cx, cyC + cy + (j - (e.linhas.length - 1) / 2) * e.px * 1.04 + e.px * .04); });
      }
      g.restore();
    });
    /* do desenho liso ao bordado: ponto cheio em diagonal, borda serrilhada pelos pontos, luz de cima à esquerda */
    var L = CEL * LADO, img = g.getImageData(0, 0, L, L).data, A = new Float32Array(L * L), i, x, y;
    for (i = 0; i < L * L; i++) A[i] = img[i * 4 + 3] / 255;
    function borra(F, r) { var G = new Float32Array(L * L), H = new Float32Array(L * L), s, n = 2 * r + 1; for (y = 0; y < L; y++) { s = 0; for (x = -r; x < L; x++) { if (x + r < L) s += F[y * L + x + r]; if (x - r - 1 >= 0) s -= F[y * L + x - r - 1]; if (x >= 0) G[y * L + x] = s / n; } } for (x = 0; x < L; x++) { s = 0; for (y = -r; y < L; y++) { if (y + r < L) s += G[(y + r) * L + x]; if (y - r - 1 >= 0) s -= G[(y - r - 1) * L + x]; if (y >= 0) H[y * L + x] = s / n; } } return H; }
    var alto = borra(A, 4), macio = alto, linhasA = Math.ceil(lista.length / LADO) * CEL, PASSO = 4.4;
    for (y = 6; y < linhasA - 6; y++) for (x = 6; x < L - 6; x++) {
      i = y * L + x; if (macio[i] < .004 && macio[i - 4 * L - 3] < .004) { saida[((L - 1 - y) * L + x) * 4 + 1] = 128; continue; }
      var f = (y + x * .34) / PASSO, fio = Math.floor(f), q = f - fio, ser = ((fio * 7919) % 13) / 13 - .5;      /* cada fio entra e sai um pouco antes ou depois do vizinho */
      var masc = A[i + Math.round(ser * 2.6)], cil = Math.sin(q * PI);
      var gx = alto[i + 1] - alto[i - 1], gy = alto[i + L] - alto[i - L], lz = .50 + (-gx * .9 - gy * 1.5) * 1.6 + (.5 - q) * .34;
      var o = ((L - 1 - y) * L + x) * 4;
      saida[o] = Math.round(255 * m.limita(masc * 1.15 - .05, 0, 1)); saida[o + 1] = Math.round(255 * m.limita(lz * (.52 + .55 * cil), 0, 1)); saida[o + 2] = Math.round(255 * macio[i - 4 * L - 3]); saida[o + 3] = 255;
    }
    var t = new T.DataTexture(saida, L, L, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
    return { tex: t, onde: function (tipo, txt) { var k = onde[tipo + '|' + txt]; return k === undefined ? -1 : k; } };
  }

  ORQ.criarAros = function (ctx) {
    var atlas = criaAtlas(), grupo = new T.Group(); ctx.cena.add(grupo);
    var P = ORQ.peca, Mz = ORQ.matriz, i;

    /* ---------- madeira: aro de fora, aro de dentro e o parafuso que aperta (metal fosco: ouro é só de gente) ---------- */
    function anel(R, a, b, cor, rug, z) { var g = new T.TorusGeometry(R, .5, 7, 44), q = g.attributes.position, nn = g.attributes.normal, vn = new T.Vector3(); for (var k = 0; k < q.count; k++) { var x = q.getX(k), y = q.getY(k), l = Math.hypot(x, y) || 1, d = (l - R) * 2; vn.set(x / l * d / a, y / l * d / a, q.getZ(k) * 2 / b).normalize(); nn.setXYZ(k, vn.x, vn.y, vn.z); q.setXYZ(k, x / l * (R + d * a), y / l * (R + d * a), q.getZ(k) * 2 * b + z); } return P(g, { cor: cor, rug: rug }); }
    var AÇO = '#b8aea4';
    var geoAro = ORQ.junta([
      anel(1.0, .046, .085, '#b9803f', .38, 0), anel(.935, .024, .072, '#d9ae72', .45, .012),
      P(ORQ.caixa(.075, .15, .13, .02, 1), { cor: '#a06d34', rug: .4, em: Mz(-.062, 1.085, 0) }), P(ORQ.caixa(.075, .15, .13, .02, 1), { cor: '#a06d34', rug: .4, em: Mz(.062, 1.085, 0) }),
      P(new T.CylinderGeometry(.022, .022, .34, 8), { cor: AÇO, met: 1, rug: .35, em: Mz(.02, 1.10, 0, 0, 0, PI / 2) }),
      P(new T.CylinderGeometry(.058, .058, .06, 10), { cor: AÇO, met: 1, rug: .3, em: Mz(.205, 1.10, 0, 0, 0, PI / 2) }), P(new T.CylinderGeometry(.036, .036, .04, 6), { cor: AÇO, met: 1, rug: .3, em: Mz(-.125, 1.10, 0, 0, 0, PI / 2) })
    ]);
    var matAro = ORQ.materialPecas({ rim: '#ffb070', rimForca: .25 }), mAro = new T.InstancedMesh(geoAro, matAro, MAX); mAro.name = 'aros-madeira';

    /* ---------- pano ---------- */
    var gPano = new T.CircleGeometry(PANO, 44), aCel = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aEst = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aFur = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aCor = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    gPano.setAttribute('aCel', aCel); gPano.setAttribute('aEst', aEst); gPano.setAttribute('aFur', aFur); gPano.setAttribute('aCor', aCor);
    var uP = { tA: { value: atlas.tex }, uLuz: { value: 1 }, uLinho: { value: new T.Color('#ecd8b2') }, uVerde: { value: new T.Color('#1d8f50') }, uVermelho: { value: new T.Color('#e01f22') } };
    var mPano = new T.InstancedMesh(gPano, new T.ShaderMaterial({
      uniforms: uP, side: T.DoubleSide,
      /* aCel = célula da palavra (x, y), célula do sinal (x) ou -1, semente · aEst = pano esticado, bordado até onde, luz, bordado do sinal · aFur = furinhos: quantos, total, certo, - */
      vertexShader: 'attribute vec4 aCel,aEst,aFur;attribute vec3 aCor;varying vec2 vP;varying vec4 vCel,vEst,vFur;varying vec3 vCor;void main(){vP=position.xy;vCel=aCel;vEst=aEst;vFur=aFur;vCor=aCor;vec3 p=position;p.z+=.012;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(p,1.);}',
      fragmentShader: ORQ.glsl.ruido + '\n' + [
        'varying vec2 vP;varying vec4 vCel,vEst,vFur;varying vec3 vCor;uniform sampler2D tA;uniform float uLuz;uniform vec3 uLinho,uVerde,uVermelho;',
        'const float N=' + LADO + '.;',
        'vec3 le(vec2 cel){vec2 q=clamp(vP/' + PANO + '*.5+.5,.006,.994);return texture2D(tA,vec2((cel.x+q.x)/N,1.-(cel.y+1.-q.y)/N)).rgb;}',
        'void main(){',
        ' float r=length(vP),tenso=vEst.x,px=fwidth(vP.x);',
        /* pano mole faz rugas que correm para o aro; esticado, fica liso com um leve abaulado */
        ' float a=atan(vP.y,vP.x+1e-5),mole=1.-clamp(tenso,0.,1.);float ruga=(sin(a*7.+vCel.w*3.+r*5.)*.6+sin(a*11.-r*7.+vCel.w)*.4)*smoothstep(.1,.8,r);',
        ' vec3 n=normalize(vec3(vP*(.16+.35*mole)+mole*.55*ruga*vec2(-sin(a),cos(a)),1.));float dif=max(dot(n,normalize(vec3(-.42,.62,.75))),0.);',
        ' float perto=1.-smoothstep(.006,.016,px);vec2 tr=vP*' + (2 * PI * 30).toFixed(1) + ';float trama=1.+perto*.10*(sin(tr.x)*sin(tr.y))+.05*(vn2(vP*26.+vCel.w)-.5);',
        ' vec3 c=uLinho*trama*(.30+.86*dif);c*=mix(.42,1.,smoothstep(.93,.76,r+.05*vP.y));',
        /* cercadura de alinhavo na cor do agente */
        ' float al=(1.-smoothstep(.016,.016+px*1.5,abs(r-.835)))*smoothstep(-.25,.05,sin(a*30.)+.25);c=mix(c,vCor*(.5+.5*dif),al);if(!gl_FrontFacing){gl_FragColor=vec4(c*uLuz*vEst.z*.55,1.);return;}',
        /* a palavra nasce da esquerda para a direita, acesa na ponta, como se a agulha passasse agora */
        ' vec3 t=le(vCel.xy);float ate=mix(-1.05,1.15,vEst.y),fez=smoothstep(ate,ate-.10,vP.x);c*=1.-.55*t.b*fez;',
        ' vec3 fio=vCor*(.22+1.10*t.g)+.05*pow(t.g,3.);c=mix(c,fio,t.r*fez);',
        ' float quente=t.r*fez*exp(-max(ate-vP.x,0.)*7.)*(1.-smoothstep(.85,1.,vEst.y));c+=(vCor+.12)*quente*3.2;',
        ' if(vCel.z>-.5){',
        '  vec3 s=le(vec2(vCel.z,0.));float ate2=mix(-.4,.5,vEst.w),fez2=smoothstep(ate2,ate2-.05,vP.x);vec3 cs=vFur.z>.5?uVerde:uVermelho;',
        '  c*=1.-.5*s.b*fez2;c=mix(c,cs*(.34+1.4*s.g)+.08*pow(s.g,3.),s.r*fez2);c+=cs*s.r*fez2*exp(-max(ate2-vP.x,0.)*9.)*(1.-smoothstep(.8,1.,vEst.w))*3.;',
        '  for(int k=0;k<5;k++){float fk=float(k);if(fk>=vFur.y)break;vec2 q=vP-vec2((fk-(vFur.y-1.)*.5)*.165,-.60+.028*(fk-2.)*(fk-2.));float d=length(q);',
        '   float cheio=step(fk+.5,vFur.x);bool erro=cheio>.5&&fk>vFur.x-1.5&&vFur.z<.5;vec3 cf=erro?uVermelho:uVerde;',
        '   c*=1.-.45*(1.-smoothstep(.055,.075,length(q+vec2(-.008,.012))));c=mix(c,mix(uLinho*.05,cf*(.75+.5*q.y/.05),cheio),1.-smoothstep(.046-px,.046+px,d));',
        '   c=mix(c,uLinho*.62,(1.-smoothstep(.009,.009+px,abs(d-.052)))*(1.-cheio));}',
        ' }',
        ' gl_FragColor=vec4(clamp(c*uLuz*vEst.z,0.,12.),1.);}'
      ].join('\n')
    }), MAX); mPano.name = 'aros-pano';

    /* ---------- fio do balão: da cabeça do agente ao pé do aro ---------- */
    var SF = 12, gf = new T.InstancedBufferGeometry(), pf = [], ix = []; for (i = 0; i <= SF; i++) { pf.push(i / SF, -1, 0, i / SF, 1, 0); if (i < SF) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    gf.setAttribute('position', new T.Float32BufferAttribute(pf, 3)); gf.setIndex(ix);
    var fA = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), fB = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), fC = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); gf.setAttribute('aA', fA); gf.setAttribute('aB', fB); gf.setAttribute('aCor', fC);
    var uF = { uPx: { value: .001 } };
    var mFio = new T.Mesh(gf, new T.ShaderMaterial({
      uniforms: uF, side: T.DoubleSide,
      vertexShader: 'attribute vec4 aA,aB;attribute vec3 aCor;uniform float uPx;varying vec3 vC;varying float vS,vL;vec3 pt(float s){vec3 p=mix(aA.xyz,aB.xyz,s);float o=s*(1.-s)*4.;p.x+=o*aA.w;p.y-=o*aB.w;return p;}' +
        'void main(){float s=position.x;vec3 p=pt(s),t=pt(s+.02)-pt(s-.02),v=p-cameraPosition;float d=length(v);vec3 n=cross(t,v);n/=max(length(n),1e-5);p+=n*position.y*max(.012,d*uPx*.7);vC=aCor;vS=s;vL=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: 'varying vec3 vC;varying float vS,vL;void main(){float f=.75+.25*sin(vS*160.+vL*2.)*(1.-smoothstep(.5,1.6,fwidth(vS)*160.));gl_FragColor=vec4(vC*f*(1.-.35*vL*vL),1.);}'
    })); mFio.name = 'aros-fio';
    [mAro, mPano, mFio].forEach(function (x) { x.frustumCulled = false; x.layers.set(ORQ.SO_CAMERA); grupo.add(x); });

    /* cor de linha que se lê sobre linho claro: a mesma do agente, mais funda */
    var hsl = {}, fundas = ORQ.agentes.map(function (a) { var c = new T.Color(a.cor); c.getHSL(hsl); if (hsl.l > .85) return new T.Color('#6b5434'); if (hsl.h > .07 && hsl.h < .17) return new T.Color('#a04e00'); return c.setHSL(hsl.h, Math.min(1, hsl.s * 1.05), Math.min(hsl.l, hsl.h > .09 && hsl.h < .52 ? .17 : .27));   /* contas em espaço linear */ });
    var claras = ORQ.agentes.map(function (a) { return new T.Color(a.cor); }), VERM = new T.Color('#b80d14'), VERMFIO = new T.Color(C.no), TINTA = new T.Color('#4a1424');

    /* ================= aros vivos ================= */
    var aros = []; for (i = 0; i < MAX; i++) aros.push({ vivo: false, tipo: '', i: 0, cel: 0, sinal: -1, n: 0, total: 5, ok: true, fim: 0, idade: 0, sai: -1, raio: .6, raioV: .6, k: new ORQ.Mola(0, 150, 13), tenso: new ORQ.Mola(0, 70, 9), rev: 0, rev2: 0, fio: 1, fioQ: 1, pos: new T.Vector3(), alvo: new T.Vector3(), quat: new T.Quaternion(), novo: true, tomba: 0, ordem: 0, sem: 0, luz: 1, cabe: 1, cabeQ: 1, canto: -1, cantoQ: -1, ladoC: 0, chao: 0 });
    var conta = 0;
    function novo(tipo, ag, cel) {
      if (cel < 0) return null;
      var a = null, k; for (k = 0; k < MAX; k++) if (!aros[k].vivo) { a = aros[k]; break; }
      if (!a) return null;
      a.vivo = true; a.tipo = tipo; a.i = ag; a.cel = cel; a.sinal = -1; a.n = 0; a.ok = true; a.idade = 0; a.sai = -1; a.fim = Infinity; a.raio = a.raioV = RAIO[tipo]; a.k.v = a.k.vel = 0; a.k.alvo = 1; a.tenso.v = -.2; a.tenso.vel = 0; a.tenso.alvo = 1; a.rev = a.rev2 = 0; a.fio = a.fioQ = 1; a.novo = true; a.ladoC = 0; a.canto = -1; a.tomba = 0; a.ordem = conta++; a.sem = (a.ordem * 2.39) % 6.28; a.luz = 1;
      return a;
    }
    function acha(tipo, ag) { for (var k = 0; k < MAX; k++) if (aros[k].vivo && aros[k].sai < 0 && aros[k].i === ag && aros[k].tipo === tipo) return aros[k]; return null; }
    function fecha(tipo, ag) { var a; while ((a = acha(tipo, ag))) a.sai = 0; }

    ORQ.em('ferramenta', function (d) { var a = novo('ferramenta', d.agente, atlas.onde('palavra', d.nome)); if (a) a.fim = d.b + (d.dur || 1.5); });
    ORQ.em('relogio', function (d) { var a = novo('relogio', d.agente, atlas.onde('palavra', d.hora)); if (a) a.fim = d.b + 3; });
    ORQ.em('confere', function (d) {      /* o mesmo aro serve para as cinco conferências: troca a palavra e dá um pulinho */
      var a = acha('confere', d.agente), cel = atlas.onde('confere', d.texto); if (cel < 0) return;
      if (!a) a = novo('confere', d.agente, cel); else { a.cel = cel; a.rev = a.rev2 = 0; a.k.vel += 2.6; a.tenso.v = .55; }
      if (!a) return; a.sinal = d.ok ? 0 : 1; a.ok = !!d.ok; a.n = d.n || 1; a.total = Math.min(5, d.total || 5); a.fim = d.b + (d.ok ? 1.7 : 1.2);
    });
    ORQ.em('no', function (d) {           /* se havia uma conferência aberta, é ela que cresce e vira o motivo */
      var cel = atlas.onde('frase', d.texto), a = acha('confere', d.agente); fecha('ferramenta', d.agente); if (cel < 0) return;
      if (a) { a.tipo = 'no'; a.cel = cel; a.sinal = -1; a.raio = RAIO.no; a.rev = 0; a.fim = Infinity; a.k.vel += 4; a.tenso.v = .2; } else novo('no', d.agente, cel);
    });
    ORQ.em('desatado', function (d) { fecha('no', d.agente); });
    ORQ.em('aprovacao', function (d) { if (d.aberta) novo('aprovacao', d.agente, atlas.onde('frase', d.texto)); });
    ORQ.em('aprovado', function (d) { fecha('aprovacao', d.agente); });

    /* ================= a cada quadro ================= */
    var cab = new T.Vector3(), v = new T.Vector3(), cima = new T.Vector3(0, 1, 0), direita = new T.Vector3(), Mq = new T.Matrix4(), qa = new T.Quaternion(), qb = new T.Quaternion(), eZ = new T.Vector3(0, 0, 1), mat = new T.Matrix4(), esc = new T.Vector3(), cor = new T.Color(), tAnt = 0;
    var vivos = [], porAgente = ORQ.agentes.map(function () { return 0; }), vez = porAgente.slice();
    function porOrdem(a, b) { return a.ordem - b.ordem; }
    function cabeca(i, o) { if (ctx.robos && ctx.robos.cabeca) return ctx.robos.cabeca(i, o); var l = ORQ.agentes[i].lugar; return o.set(l.x, l.y + 1.5, l.z); }

    /* nos planos fechados: o aro cabe na tela, não cresce demais, não tapa o rosto do dono nem o nó. Se nem assim couber, sai de cena */
    var frente = new T.Vector3(), alto2 = new T.Vector3(), camAnt = new T.Vector3(), nov = new T.Vector3();
    var tDono = [0, 0, 0, 0], tAro = [0, 0, 0, 0], tOutro = [0, 0, 0, 0], obst = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], nOb = 0, falas = [], nFala = 0; for (i = 0; i < MAX; i++) falas.push([0, 0, 0]);
    /* ponto do mundo na tela: x e y com a mesma escala (y vai de -1 a 1), z = distância */
    function tela(p, cam, s) {
      var P = cam.projectionMatrix.elements; nov.copy(p).sub(cam.position); s[3] = nov.dot(frente); var z = s[2] = Math.max(.2, s[3]);
      s[0] = (nov.dot(direita) * P[0] / z - P[8]) * cam.aspect; s[1] = nov.dot(alto2) * P[5] / z - P[9]; return s;
    }
    function obstaculo(s, r) { var o = obst[nOb++]; o[0] = s[0]; o[1] = s[1]; o[2] = r; }
    function aperto(x, y, r) { for (var k = 0, soma = 0; k < nOb; k++) soma += Math.max(0, obst[k][2] + r - Math.hypot(x - obst[k][0], y - obst[k][1])); return soma; }
    function apertoFalas(x, y, r) { for (var k = 0, soma = 0; k < nFala; k++) soma += Math.max(0, falas[k][2] + r - Math.hypot(x - falas[k][0], y - falas[k][1])); return soma; }
    function dentroDoQuadro(a, cam) {
      var P = cam.projectionMatrix.elements, asp = cam.aspect, fala = a.tipo === 'no' || a.tipo === 'aprovacao', c = tDono, s = tAro, r, max = Math.min(asp * .31, fala ? .36 : .25);
      cabeca(a.i, cab); cab.y -= .52; tela(cab, cam, c); tela(a.alvo, cam, s); r = a.raio * P[5] / s[2];
      a.cabeQ = 1; a.fioQ = 1; if (r > max) { a.cabeQ = max / r; r = max; }
      if (c[3] < 2.4 || Math.abs(c[0]) > asp + .15 || Math.abs(c[1]) > 1.15) { a.cabeQ = 0; return; }        /* o dono nem aparece */
      var solo = ctx.estados[a.i].foco > .5, busca = fala || solo;
      var x0 = s[0], y0 = s[1], lx = asp - r - .05, ly = 1 - r * 1.16 - .04 - 2 * (ctx.peTomado ? ctx.peTomado.topo : 0), fuga = c[0] > 0 ? -1 : 1, x, y;
      nOb = 0; obstaculo(c, .62 * P[5] / c[2]);
      if (a.tipo === 'no' && ctx.linhas && ctx.linhas.posNo) { ctx.linhas.posNo(a.i, v); tela(v, cam, tOutro); obstaculo(tOutro, .54 * P[5] / tOutro[2]); }
      if (ctx.maestro && ctx.maestro.agulha) { ctx.maestro.agulha(v); tela(v, cam, tOutro); if (tOutro[3] > .3) { fuga = c[0] > tOutro[0] ? 1 : -1; if (busca) obstaculo(tOutro, Math.min(.5, .30 * P[5] / tOutro[2])); } }
      var chaoY = Math.min(0, -1 + 2 * (ctx.peTomado ? ctx.peTomado.v : 0) + r * 1.16 + .02);      /* acima da legenda ou do cartão */
      s[0] = m.limita(x0, -lx, lx); s[1] = Math.max(chaoY, Math.min(y0, ly));
      /* de perto, o botão dourado é enorme: a pergunta não pode ficar escondida atrás dele */
      var tapado = false; if (a.tipo === 'aprovacao' && ctx.botao && ctx.botao.pos) { ctx.botao.pos(v); tela(v, cam, tOutro); if (tOutro[3] > .3) { obstaculo(tOutro, 1.02 * P[5] / tOutro[2]); tapado = Math.hypot(s[0] - tOutro[0], s[1] - tOutro[1]) < obst[nOb - 1][2] + r; } }
      var mexeu = tapado || Math.abs(s[1] - y0) > .02;
      if (mexeu) {
        if (busca) {
          /* procura o canto mais livre da tela, de preferência no alto e longe da agulha; só troca de lugar se valer a pena */
          var melhor = 1e9, bx = s[0], by = s[1], custo;
          for (var i = 0; i <= 8; i++) for (var j = 0; j <= 8; j++) {
            x = m.mistura(-lx, solo ? Math.max(-lx + .2, Math.min(lx, c[0] + asp - Math.abs(c[0]) - r - .04)) : lx, i / 8); y = m.mistura(ly, Math.max(-.62, chaoY), j / 8);
            custo = (aperto(x, y, r) + apertoFalas(x, y, r)) * 6 + (ly - y) * .5 + (x * fuga < 0 ? .22 + (a.idade < 1.6 ? .9 : 0) : 0) + Math.abs(x) * .12 + (a.canto === i * 9 + j ? -.15 : 0);
            if (custo < melhor) { melhor = custo; bx = x; by = y; a.cantoQ = i * 9 + j; }
          }
          a.canto = a.cantoQ; s[0] = bx; s[1] = by; a.fioQ = by > c[1] - .06 ? 1 : 0;      /* aro mais baixo que o rosto: sem o fio, que cruzaria a tela dele */
          var zp = Math.min(s[2], c[2] * .62); a.cabeQ *= zp / s[2]; s[2] = zp;      /* e vem para a frente das linhas, do mesmo tamanho na tela */
        } else {
          var o = obst[0], dy = s[1] - o[1], min = o[2] + r, dx = s[0] - o[0];
          if (dx * dx + dy * dy < min * min) s[0] = m.limita(o[0] + fuga * Math.sqrt(Math.max(0, min * min - dy * dy)), -lx, lx);
          if (Math.hypot(s[0] - x0, s[1] - y0) > .55 || aperto(s[0], s[1], r) > .12) a.cabeQ = 0;
        }
      }
      /* ninguém fica espiando por trás do aro de quem fala */
      if (!busca) for (i = 0; i < nFala; i++) if (Math.hypot(s[0] - falas[i][0], s[1] - falas[i][1]) < (r + falas[i][2]) * .86) a.cabeQ = 0;
      if ((busca || mexeu) && a.cabeQ > 0) { o = falas[nFala++]; o[0] = s[0]; o[1] = s[1]; o[2] = r; }
      a.alvo.copy(cam.position).addScaledVector(frente, s[2]).addScaledVector(direita, (s[0] / asp + P[8]) * s[2] / P[0]).addScaledVector(alto2, (s[1] + P[9]) * s[2] / P[5]);
    }
    /* o cordão dourado passa na frente dos aros: quem ia ficar atrás dele chega para o lado. Medido como a câmera vê */
    var NC = 16, corX = new Float32Array(NC), corY = new Float32Array(NC);
    function medeCordao(cam) {
      if (!ctx.linhas || !ctx.linhas.ponto || !ctx.tapecaria || ctx.clima.tapete < .5) return false;
      for (var k = 0; k < NC; k++) { ctx.linhas.ponto(12, k / (NC - 1), v); v.sub(cam.position); var d = Math.max(.1, v.length()); corX[k] = v.dot(direita) / d; corY[k] = v.y / d; }
      return true;
    }
    function saiDoCordao(a, cam) {
      if (a.tipo === 'no' || a.tipo === 'aprovacao') return;
      v.copy(a.alvo).sub(cam.position); var d = Math.max(1, v.length()), x = v.dot(direita) / d, y = v.y / d, r = a.raio * 1.14 / d, esq = 9, dir = -9, soma = 0, n = 0, k, dy, w;
      /* até onde o aro teria de ir para passar limpo à esquerda e à direita do cordão */
      for (k = 0; k < NC; k++) { dy = corY[k] - y; if (Math.abs(dy) >= r) continue; w = Math.sqrt(r * r - dy * dy); esq = Math.min(esq, corX[k] - w); dir = Math.max(dir, corX[k] + w); soma += corX[k]; n++; }
      if (!n || x <= esq || x >= dir) { if (!n || x < esq - r || x > dir + r) a.ladoC = 0; return; }
      var custoE = x - esq, custoD = dir - x;
      if (!a.ladoC || (a.ladoC < 0 ? custoE - custoD : custoD - custoE) > 1.2 * r) a.ladoC = custoE < custoD ? -1 : 1;      /* vai pelo caminho mais curto; escolhido o lado, fica nele: não treme */
      /* entre o cordão e o aro grande de quem parou não cabe mais ninguém: passa para o outro lado */
      for (k = 0; k < vivos.length && a.ladoC > 0; k++) {
        var g = vivos[k]; if (g.sai >= 0 || g.tipo !== 'no' && g.tipo !== 'aprovacao') continue;
        v.copy(g.alvo).sub(cam.position); var dg = Math.max(1, v.length()), xg = v.dot(direita) / dg;
        if (xg > soma / n && x <= xg + r && xg - g.raio / dg < dir + r) a.ladoC = -1;
      }
      a.alvo.addScaledVector(direita, ((a.ladoC < 0 ? esq : dir) - x) * d);
    }
    function atualizar(dt, t, b) {
      var k, j, a, c, n = 0, cam = ctx.camera, calmo = ctx.parado, cl = ctx.clima;
      if (t < tAnt - .001) aros.forEach(function (x) { x.vivo = false; }); tAnt = t;
      vivos.length = 0; for (k = 0; k < 12; k++) porAgente[k] = vez[k] = 0;
      for (k = 0; k < MAX; k++) {
        a = aros[k]; if (!a.vivo) continue; a.idade += dt;
        if (a.sai < 0 && b >= a.fim) a.sai = 0;
        if (a.sai < 0 && (a.tipo === 'no' && ctx.estados[a.i].humor !== 'duvida' || a.tipo === 'aprovacao' && ctx.estados[a.i].humor !== 'espera') && a.idade > .3) a.sai = 0;    /* fluxo trocado no meio: não fica órfão */
        if (a.sai >= 0) { a.sai += dt / .30; if (a.sai >= 1) { a.vivo = false; continue; } }
        vivos.push(a); if (a.sai < 0) porAgente[a.i]++;
      }
      grupo.visible = vivos.length > 0; if (!vivos.length) { mAro.count = mPano.count = 0; gf.instanceCount = 0; return; }
      vivos.sort(porOrdem);

      /* onde cada um quer ficar: acima das cabeças do fundo, para não tapar rosto; em solo, logo acima do dono */
      direita.set(1, 0, 0).applyQuaternion(cam.quaternion);
      for (k = 0; k < vivos.length; k++) {
        a = vivos[k]; if (a.sai >= 0) continue; cabeca(a.i, cab); n = porAgente[a.i]; j = vez[a.i]++;
        var dist = cab.distanceTo(cam.position), perto = 1 - m.suave(9.5, 14, dist), foco = Math.max(ctx.estados[a.i].foco, perto), r = RAIO[a.tipo] * (n >= 4 ? .83 : n >= 2 ? .92 : 1); a.raio = r;
        var alto = m.mistura(Math.max(cab.y + .42, 3.88), cab.y + .42, foco), th = (j - (n - 1) / 2) * .44, lim = (n - 1) / 2 * .44, R = n >= 4 ? 3.0 : 2.3;
        v.copy(cab).addScaledVector(direita, Math.sin(th) * R); a.alvo.set(v.x, alto + r + (Math.cos(th) - Math.cos(lim)) * R, v.z); a.chao = alto + r;
        if (a.tipo === 'no' || a.tipo === 'aprovacao') { a.alvo.x += (cab.x < 0 ? -.35 : .95) * (1 - foco); a.alvo.y += .12 * (1 - foco); a.alvo.addScaledVector(v.copy(cam.position).sub(cab).normalize(), 1.4 * (1 - foco)); }      /* quem espera uma pessoa vem à frente do cordão */
      }
      /* dois aros nunca se tapam: empurram um ao outro para os lados, medidos na distância da câmera */
      var cordao = medeCordao(cam);
      for (var volta = 0; volta < 22; volta++) for (k = 0; k < vivos.length; k++) { if (cordao && vivos[k].sai < 0) saiDoCordao(vivos[k], cam); for (j = k + 1; j < vivos.length; j++) {
        a = vivos[k]; c = vivos[j]; if (a.sai >= 0 || c.sai >= 0) continue;
        var da = 1 / Math.max(1, v.copy(a.alvo).sub(cam.position).length()), dc = 1 / Math.max(1, v.copy(c.alvo).sub(cam.position).length()), px = v.copy(c.alvo).sub(cam.position).dot(direita) * dc - v.copy(a.alvo).sub(cam.position).dot(direita) * da, py = (c.alvo.y - cam.position.y) * dc - (a.alvo.y - cam.position.y) * da, min = (a.raio * da + c.raio * dc) * 1.12, d = Math.hypot(px, py);
        if (d >= min) continue;
        /* afasta na direção em que já estão separados: assim a turma se arruma em cacho, sem descer sobre os rostos */
        var ux = d > .004 ? px / d : 1, uy = d > .004 ? py / d : 0, falta = min - d, pesoA = a.tipo === 'no' || a.tipo === 'aprovacao' ? .12 : c.tipo === 'no' || c.tipo === 'aprovacao' ? .88 : .5;
        a.alvo.addScaledVector(direita, -ux * falta * pesoA / da); a.alvo.y = m.limita(a.alvo.y - uy * falta * pesoA / da, a.chao, 7.4);
        c.alvo.addScaledVector(direita, ux * falta * (1 - pesoA) / dc); c.alvo.y = m.limita(c.alvo.y + uy * falta * (1 - pesoA) / dc, c.chao, 7.4);
      } }

      frente.set(0, 0, -1).applyQuaternion(cam.quaternion); alto2.set(0, 1, 0).applyQuaternion(cam.quaternion); nFala = 0;
      for (j = 0; j < 2; j++) for (k = 0; k < vivos.length; k++) { a = vivos[k]; if (a.sai < 0 && (a.tipo === 'no' || a.tipo === 'aprovacao') === (j === 0)) dentroDoQuadro(a, cam); }      /* primeiro quem fala com a pessoa */
      /* corte seco: aparece já no lugar, virado para a nova câmera */
      var cortou = camAnt.distanceToSquared(cam.position) > 1; camAnt.copy(cam.position);

      n = 0;
      for (k = 0; k < vivos.length; k++) {
        a = vivos[k]; var e = ctx.estados[a.i], fala = a.tipo === 'no' || a.tipo === 'aprovacao';
        cabeca(a.i, cab);
        if (cortou && !a.novo) { a.pos.copy(a.alvo); a.quat.setFromRotationMatrix(Mq.lookAt(cam.position, a.pos, cima)); a.cabe = a.cabeQ; }
        a.cabe = m.segue(a.cabe, a.cabeQ, 7, dt); a.fio = cortou ? a.fioQ : m.segue(a.fio, a.fioQ, 9, dt);
        if (a.novo) { a.pos.lerpVectors(cab, a.alvo, .35); a.cabe = a.cabeQ; }
        var vx = a.pos.x; m.segueV(a.pos, a.alvo, a.idade < .6 ? 9 : 5, dt); vx = dt > 0 ? (a.pos.x - vx) / dt : 0;
        a.k.passo(dt); a.tenso.passo(dt); a.raioV = m.segue(a.raioV, a.raio, 8, dt);
        a.rev = Math.min(1, a.rev + dt / (a.tipo === 'no' || a.tipo === 'aprovacao' ? .8 : .42)); if (a.idade > .12 && a.rev > .45) a.rev2 = Math.min(1, a.rev2 + dt / .28);
        var solo = 1 - cl.solo * (1 - e.foco), tam = a.raioV * Math.max(0, a.k.v) * m.mistura(1, .82, fala ? 0 : cl.tensao) * solo * a.cabe;
        if (a.sai >= 0) tam *= 1 - a.sai * a.sai * (2.7 * a.sai - 1.7);       /* cresce um triz e encolhe */
        tam = Math.max(.0005, tam);
        /* vira para a câmera com preguiça, tomba com o movimento e balança como balão */
        Mq.lookAt(cam.position, a.pos, cima); qa.setFromRotationMatrix(Mq);
        if (a.novo) { a.quat.copy(qa); if (!calmo) a.quat.multiply(qb.setFromAxisAngle(cima, -1.1)); a.novo = false; }
        if (Math.abs(a.quat.dot(qa)) < .80) a.quat.copy(qa);        /* corte seco de câmera: não pode ser pego de costas */
        a.quat.slerp(qa, 1 - Math.exp(-(a.idade < 1 ? 7 : 3.2) * dt));
        a.tomba = m.segue(a.tomba, m.limita(-vx * .16, -.4, .4) + (calmo ? 0 : .035 * Math.sin(t * 1.3 + a.sem)), 6, dt);
        qb.setFromAxisAngle(eZ, a.tomba); qb.premultiply(a.quat); v.copy(a.pos); if (!calmo) v.y += .03 * Math.sin(t * 1.05 + a.sem * 2);
        mat.compose(v, qb, esc.set(tam, tam, tam)); mAro.setMatrixAt(n, mat); mPano.setMatrixAt(n, mat);

        a.luz = m.segue(a.luz, fala ? 1.08 : m.mistura(1, .42, cl.tensao) * (e.foco > .5 ? 1 : 1), 5, dt);
        cor.copy(a.tipo === 'no' ? VERM : fundas[a.i]); if (a.tipo === 'no' && !calmo) cor.multiplyScalar(1 + .22 * Math.sin(b * PI));
        aCel.setXYZW(n, a.cel % LADO, Math.floor(a.cel / LADO), a.sinal, a.sem); aEst.setXYZW(n, a.tenso.v, a.rev, a.luz, a.rev2); aFur.setXYZW(n, a.n, a.total, a.ok ? 1 : 0, 0); aCor.setXYZ(n, cor.r, cor.g, cor.b);
        /* o fio sai da beira do aro, do lado de quem o segura, e vai até a cabeça */
        cab.y -= .05; esc.copy(cab).sub(v).applyQuaternion(qa.copy(qb).invert()); esc.z = 0; if (esc.lengthSq() < 1e-6) esc.y = -1;
        esc.setLength(1.04 * tam).applyQuaternion(qb).add(v); var vis = m.limita(tam / Math.max(.02, a.raioV * a.cabe) * 1.6, 0, 1) * a.fio; dist = cab.distanceTo(esc);
        esc.lerpVectors(cab, esc, vis); fA.setXYZW(n, cab.x, cab.y, cab.z, (n % 2 ? 1 : -1) * .05 * dist); fB.setXYZW(n, esc.x, esc.y, esc.z, .05 * dist * (calmo ? 1 : 1 + .4 * Math.sin(t * 1.6 + a.sem)));
        var cf = a.tipo === 'no' ? VERMFIO : claras[a.i], lf = (a.tipo === 'no' ? .95 : .62) * a.luz * solo; fC.setXYZ(n, cf.r * lf, cf.g * lf, cf.b * lf);
        n++;
      }
      mAro.count = mPano.count = n; gf.instanceCount = n;
      mAro.instanceMatrix.needsUpdate = mPano.instanceMatrix.needsUpdate = true;
      aCel.needsUpdate = aEst.needsUpdate = aFur.needsUpdate = aCor.needsUpdate = fA.needsUpdate = fB.needsUpdate = fC.needsUpdate = true;
      uP.uLuz.value = (ctx.luz ? .3 + .7 * ctx.luz.nivel : 1) * .74;
      uF.uPx.value = 2 * Math.tan(cam.fov * PI / 360) / Math.max(2, ctx.render.py || 720);
    }

    /* compila já, para não travar quando o primeiro aro aparecer */
    mAro.count = mPano.count = 1; gf.instanceCount = 1; try { ctx.render.r.compile(ctx.cena, ctx.camera); ctx.render.r.initTexture(atlas.tex); } catch (e) {}
    mAro.count = mPano.count = 0; gf.instanceCount = 0; grupo.visible = false;
    return { atualizar: atualizar, _aros: aros, _atlas: atlas.tex };
  };
})();
