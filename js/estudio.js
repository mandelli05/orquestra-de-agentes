/* Orquestra de Agentes · estudio
   Bastidores: a história verdadeira de como esta peça foi feita. 12 agentes pesquisaram, 8 desenharam.
   - 'sai'   12 alfinetes saltam da agulha do maestro e voam para fora do palco em leque, puxando fio;
             enquanto pesquisam, pulsos de luz voltam pelo fio
   - 'volta' trazem um retalho cada um e se espetam na almofada em forma de tomate
   - 'borda' 8 bobinas rolam para dentro; cada uma dá um laço de luz numa parte da cena
   - 'fim'   agradecem e saem
   Duas chamadas de desenho (uma malha com ossos e um lote de fios). Fora da cena: invisível e sem conta. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, P = ORQ.peca, M = ORQ.matriz, TAU = Math.PI * 2;

  var NP = 12, NB = 8, NF = NP + NB * 2, SEG = 58;
  var CORES_ALF = ['#f2ead9', '#ff9d7a', '#7fc7d9', '#c9a6f0', '#9fd98a', '#7da7ff', '#ffb3cf', '#f7f0a8', '#5fc9b0', '#e88ae0', '#d9d2ff', '#ffd2a6'];
  var CORES_BOB = ['#7fc7d9', '#ff9d7a', '#f2ead9', '#c9a6f0', '#5fc9b0', '#7da7ff', '#ffb3cf', '#9fd98a'];
  var ALMOFADA = { x: 0, y: 0, z: 3.0, r: .98 }, COMPR = 1.0, FUNDO = .34;     /* tomate; comprimento do alfinete; quanto ele entra */

  /* ================= peças ================= */
  function tomate() {
    var g = new T.SphereGeometry(1, 48, 16), p = g.attributes.position, v = new T.Vector3(), i, cr = [], pano = new T.Color('#6e1420'), vinco = new T.Color('#2a060c'), cc = new T.Color();
    for (i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); var a = Math.atan2(v.z, v.x), h = v.y, d = Math.abs(m.fract(a / TAU * 8 + .5) - .5) / 8 * TAU, r = Math.sqrt(1 - h * h);
      var sulco = Math.exp(-Math.pow(d * Math.max(r, .05) / .075, 2)) * .10 * (1 - Math.pow(Math.abs(h), 8)) + .16 * Math.exp(-r * r / .05) * (h > 0 ? 1 : .6);
      p.setXYZ(i, v.x * (1 - sulco), v.y * .74 * (1 - sulco * .8) + .72, v.z * (1 - sulco));
      cc.copy(pano).lerp(vinco, m.limita(sulco * 8, 0, 1) * .8).multiplyScalar(.86 + .28 * m.fract(Math.sin(Math.floor(a / TAU * 8 + .5) * 12.9) * 43.7)); cr.push(cc.r, cc.g, cc.b);   /* cada gomo, um tom do mesmo cetim */
    }
    g.setAttribute('color', new T.Float32BufferAttribute(cr, 3));
    g.computeVertexNormals();
    var l = [P(g, { rug: .50 })], s = ORQ.sorteio(5);
    /* linha grossa apertando cada gomo, como na almofada de verdade */
    for (i = 0; i < 8; i++) {
      var arco = [], ga = i / 8 * TAU; for (var u = 0; u <= 7; u++) { var h2 = Math.cos(.16 + u / 7 * 2.5), r2 = Math.sqrt(1 - h2 * h2), s2 = .10 * (1 - Math.pow(Math.abs(h2), 8)) + .16 * Math.exp(-r2 * r2 / .05) * (h2 > 0 ? 1 : .6); arco.push(new T.Vector3(Math.cos(ga) * r2 * (1 - s2) * 1.006, h2 * .74 * (1 - s2 * .8) + .72, Math.sin(ga) * r2 * (1 - s2) * 1.006)); }
      l.push(P(new T.TubeGeometry(new T.CatmullRomCurve3(arco), 9, .016, 4), { cor: '#c9a27a', rug: .7 }));
    }
    /* cálice de feltro e o fio que amarra os gomos */
    for (i = 0; i < 6; i++) {
      var f = new T.SphereGeometry(1, 6, 5), an = i / 6 * TAU + s() * .3;
      l.push(P(f, { cor: i % 2 ? '#3d6a3f' : '#4d7d49', rug: .9, em: new T.Matrix4().multiplyMatrices(M(0, 1.36, 0, 0, an, 0), M(.27, -.015, 0, 0, 0, -.30, .30, .028, .095)) }));
    }
    l.push(P(new T.SphereGeometry(.075, 10, 8), { cor: '#2f5533', rug: .8, em: M(0, 1.40, 0) }));
    /* o moranguinho de afiar, preso por um cordão */
    l.push(P(ORQ.torno([[0, -.30], [.07, -.25], [.17, -.10], [.215, .05], [.19, .16], [.09, .21], [0, .21]], 14), { cor: '#7d1a28', rug: .6, em: M(1.32, .20, .36, 1.35, .5, .3) }));
    for (i = 0; i < 5; i++) l.push(P(new T.SphereGeometry(1, 5, 4), { cor: '#4d7d49', rug: .9, em: new T.Matrix4().multiplyMatrices(M(1.32, .20, .36, 1.35, .5, .3), new T.Matrix4().multiplyMatrices(M(0, .205, 0, 0, i / 5 * TAU, 0), M(.09, 0, 0, 0, 0, -.35, .11, .02, .05))) }));
    var pts = [[.72, .92, .12], [1.0, .62, .20], [1.18, .30, .10], [1.30, .10, .02], [1.36, .16, .14]];
    for (i = 0; i < pts.length - 1; i++) l.push(P(ORQ.haste(pts[i], pts[i + 1], .017, 5, .017), { cor: '#4d7d49', rug: .8 }));
    return l;
  }
  function alfinete(cor) {
    return [P(new T.SphereGeometry(.135, 12, 8), { cor: cor, rug: .13, brilho: .10, em: M(0, COMPR, 0) }), P(new T.CylinderGeometry(.018, .003, COMPR, 6, 1, true), { cor: '#e6e3df', met: 1, rug: .22, em: M(0, COMPR / 2, 0) })];
  }
  /* retalho de borda picotada, em xadrez ou listra */
  function retalho(cor, i) {
    var N = 7, pos = [], cr = [], a = new T.Color(cor), b = new T.Color(i % 3 === 0 ? '#f2ead9' : i % 3 === 1 ? '#3d0b19' : '#2a2a31'), c;
    function pt(x, y) { var bx = x === 0 || x === N, by = y === 0 || y === N, px = x / N - .5, py = y / N - .5; if (bx && y % 2) px *= .88; if (by && x % 2) py *= .88; return [px * .50, py * .50, .05 * Math.sin(px * 5 + i) + .035 * Math.cos(py * 6)]; }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      c = (i % 2 ? (x + y) % 2 : x % 2) ? a : b; var q = [pt(x, y), pt(x + 1, y), pt(x + 1, y + 1), pt(x, y + 1)];
      [0, 1, 2, 0, 2, 3].forEach(function (k) { pos.push(q[k][0], q[k][1], q[k][2]); cr.push(c.r, c.g, c.b); });
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cr, 3)); g.computeVertexNormals();
    return P(g, { rug: .85, em: M(.02, 0, .03) });
  }
  function bobina(cor) {   /* deitada: o eixo é X, para rolar */
    var perfil = [[.05, -.17], [.30, -.17], [.31, -.155], [.30, -.14], [.262, -.138]], i, L = 14;
    var fio = []; for (i = 0; i <= 8; i++) fio.push([.25 + (i % 2 ? .012 : -.004), -.138 + .276 * i / 8]);
    var fim = [[.262, .138], [.30, .14], [.31, .155], [.30, .17], [.05, .17]], gira = M(0, 0, 0, 0, 0, Math.PI / 2), l = [
      P(ORQ.torno(perfil, L), { cor: '#d8d2ca', met: 1, rug: .24, em: gira }), P(ORQ.torno(fim, L), { cor: '#d8d2ca', met: 1, rug: .24, em: gira }), P(ORQ.torno(fio, L), { cor: cor, rug: .55, brilho: .12, em: gira })];
    for (i = 0; i < 5; i++) [-1, 1].forEach(function (s) { var a = i / 5 * TAU; l.push(P(new T.CircleGeometry(.035, 6), { cor: '#120b0c', rug: 1, em: M(s * .1735, Math.cos(a) * .20, Math.sin(a) * .20, 0, s * Math.PI / 2, 0) })); });
    return l;
  }

  ORQ.criarEstudio = function (ctx) {
    var R = ctx.regente, sorte = ORQ.sorteio(29), i, raiz = new T.Group(); raiz.visible = false; ctx.cena.add(raiz);
    function osso(pai) { var b = new T.Bone(); (pai || raiz).add(b); return b; }
    function V(x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); }

    var bTom = osso(), alf = [], bob = [], partes = [{ osso: bTom, pecas: tomate() }];
    for (i = 0; i < NP; i++) {
      var o = osso(), r = osso(o); r.position.set(0, .66, 0);
      /* assentos em espiral dourada na metade de cima do tomate */
      var k = (i + .5) / NP, pol = (18 + 50 * Math.sqrt(k)) * Math.PI / 180, az = i * 2.39996 + .6, n = V(Math.sin(pol) * Math.cos(az), Math.cos(pol), Math.sin(pol) * Math.sin(az));
      var an = (i / (NP - 1) - .5) * 2.75;     /* leque: da esquerda para a direita, por cima */
      alf.push({ osso: o, pano: r, n: n, base: V(n.x * .95, .72 + n.y * .72, n.z * .95), sai: V(Math.sin(an) * 17, 4.6 + Math.cos(an) * 8.5, 1.5 + (i % 3) * 1.6), ordem: (i * 5) % NP, pos: V(), dir: V(0, 1, 0), ent: 0, gira: sorte() * TAU, torto: V((sorte() - .5) * .35, 0, (sorte() - .5) * .35), caiu: false });
      n.add(alf[i].torto).normalize(); partes.push({ osso: o, pecas: alfinete(CORES_ALF[i]) }, { osso: r, pecas: [retalho(CORES_ALF[i], i)] });
    }
    /* onde cada bobina para, e o que ela borda */
    var LUGAR = [[-5.0, 3.5], [-3.7, 1.0], [-1.25, 1.15], [1.35, 1.15], [3.8, 1.0], [5.0, 3.5], [-2.7, 4.9], [2.7, 4.9]];
    for (i = 0; i < NB; i++) { var b0 = osso(), lx = LUGAR[i][0], lz = LUGAR[i][1], s = Math.sign(lx); bob.push({ osso: b0, de: V(s * (8.6 + (i % 3) * .4), 0, 4.2 + (i % 4) * .9), ate: V(lx, 0, lz), pos: V(), rola: 0, yaw: 0 }); bob[i].fora = Math.atan2(lx - bob[i].de.x, lz - bob[i].de.z); partes.push({ osso: b0, pecas: bobina(CORES_BOB[i]) }); }
    var mat = ORQ.materialPecas({ rimForca: .45 }); mat.side = T.DoubleSide;
    var malha = ORQ.boneco(raiz, partes, mat);

    /* ================= fios e laços de luz ================= */
    var g = new T.InstancedBufferGeometry(), pos = [], idx = [];
    for (i = 0; i <= SEG; i++) pos.push(i / SEG, -1, 0, i / SEG, 1, 0);
    for (i = 0; i < SEG; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    var at = {}; ['a', 'b', 'c', 'd', 'cor', 'fx'].forEach(function (n) { at[n] = new T.InstancedBufferAttribute(new Float32Array(NF * 4), 4); at[n].setUsage(T.DynamicDrawUsage); g.setAttribute(n, at[n]); });
    g.instanceCount = NF;
    var U = { uTela: { value: new T.Vector2(1280, 720) }, uT: { value: 0 } };
    var mFio = new T.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec4 a,b,c,d,cor,fx;uniform vec2 uTela;uniform float uT;varying float vL,vS;varying vec3 vCor;varying vec2 vFx;\n#define TAU 6.2831853\n' + ORQ.glsl.bezier + '\n' + [
        /* a.w = 0: fio solto (4 pontos). a.w = 1: laço: centro a, eixos b e c, d = (voltas, subida, quadratura, ondas) */
        'vec3 ponto(float s){if(a.w<.5)return bez(a.xyz,b.xyz,c.xyz,d.xyz,s);',
        ' float t=s*TAU*d.x,co=cos(t),se=sin(t),q=pow(pow(abs(co),d.z)+pow(abs(se),d.z),-1./d.z);',
        ' vec3 n=cross(b.xyz,c.xyz);n/=max(length(n),1e-4);',
        ' return a.xyz+(b.xyz*co+c.xyz*se)*q+n*(d.y*s+d.w*sin(t*9.+uT*5.));}',
        'void main(){float s=mix(fx.x,fx.y,position.x);vec3 p=ponto(s),q=ponto(s+.004);vec4 k=projectionMatrix*viewMatrix*vec4(p,1.),j=projectionMatrix*viewMatrix*vec4(q,1.);',
        ' vec2 e=(j.xy/max(j.w,.01)-k.xy/max(k.w,.01))*uTela;e/=max(length(e),1e-4);',
        ' float px=max(fx.w*projectionMatrix[1][1]*uTela.y*.5/max(k.w,.05),1.1);k.xy+=vec2(-e.y,e.x)*position.y*(px+1.)*2./uTela*k.w;',
        ' vL=position.y;vS=s;vCor=cor.rgb*cor.w;vFx=vec2(fx.z,fx.y);if(cor.w<.001||fx.y-fx.x<.0005||k.w<.1)k=vec4(2.,2.,2.,1.);gl_Position=k;}'].join('\n'),
      fragmentShader: 'varying float vL,vS;varying vec3 vCor;varying vec2 vFx;void main(){float f=1.-smoothstep(.35,1.,abs(vL));float p=exp(-pow((vS-vFx.x)*22.,2.)),pt=exp(-pow((vS-vFx.y)*30.,2.));gl_FragColor=vec4(min(vCor*f*(1.+p*7.+pt*3.),vec3(20.)),1.);}'
    });
    var fios = new T.Mesh(g, mFio); fios.frustumCulled = false; fios.layers.set(ORQ.SO_CAMERA); fios.renderOrder = 7; raiz.add(fios);
    var corA = CORES_ALF.map(function (c) { return new T.Color(c); }), corB = CORES_BOB.map(function (c) { return new T.Color(c).lerp(new T.Color('#fff0dc'), .15); });
    function poe(n, j, x, y, z, w) { var q = j * 4, r = at[n].array; r[q] = x; r[q + 1] = y; r[q + 2] = z; r[q + 3] = w; }
    function poeV(n, j, v, w) { poe(n, j, v.x, v.y, v.z, w || 0); }
    function apaga(j) { at.cor.array[j * 4 + 3] = 0; }

    /* ================= tempo da cena ================= */
    var fase = '', em = { sai: 1e9, volta: 1e9, borda: 1e9, fim: 1e9 }, bate = new ORQ.Mola(0, 210, 11), ultB = 0;
    function comeca(f) {
      if (f === 'sai' || !fase) { em.sai = em.volta = em.borda = em.fim = 1e9; bate.v = bate.vel = 0; alf.forEach(function (x) { x.caiu = false; }); if (f === 'fim') return; }
      fase = f; em[f] = R.b; raiz.visible = true;
      if (f === 'volta' && em.sai > 1e8) em.sai = R.b - 8; if (f === 'borda') { if (em.volta > 1e8) em.volta = R.b - 6; if (em.sai > 1e8) em.sai = R.b - 14; }
    }
    ORQ.em('estudio', function (e) { comeca(e.fase); });
    ORQ.em('abertura', function () { fase = ''; raiz.visible = false; });   /* a abertura recomeça: palco limpo */
    ORQ.em('missao', function (e) { if (e.id === 'bastidores' && e.fase === 'termina' && fase && fase !== 'fim') comeca('fim'); });   /* interrompidos: agradecem e saem */

    var olho = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), up = V(0, 1, 0), q1 = new T.Quaternion(), q2 = new T.Quaternion(), dirC = V(), cimC = V(), freC = V(), assento = V(), vento = V();
    function agulha(v) { if (ctx.maestro && ctx.maestro.agulha) return ctx.maestro.agulha(v); return v.set(.45, 2.9, -1); }

    function animaAlfinete(x, i, b, t, dt, some) {
      var cal = ctx.parado, s = b - em.sai - x.ordem * .40, ida = m.limita((s - .55) / 2.1, 0, 1), e = ORQ.curva.entra(ida) * .55 + ida * .45, mostra = m.suave(0, .3, s), j = i;
      var vS = b - em.volta - .55 - x.ordem * .21, vol = m.limita(vS / 1.35, 0, 1), escala = mostra, ent = 0;
      if (vS < 0) {
        /* salta da agulha (arma, gira) e dispara para fora, com a ponta na frente */
        v1.copy(olho).addScaledVector(up, .95 * ORQ.curva.passa(m.limita(s / .5, 0, 1))); v1.x += x.sai.x * .03 * mostra;
        v2.set(m.mistura(v1.x, x.sai.x, .30), v1.y + 1.5 + .06 * Math.abs(x.sai.x), m.mistura(v1.z, x.sai.z, .5)); v3.set(m.mistura(v1.x, x.sai.x, .72), x.sai.y * .9 + .4, x.sai.z);
        ORQ.bezier(v1, v2, v3, x.sai, e, x.pos); ORQ.bezier(v1, v2, v3, x.sai, Math.min(1, e + .02), v4); v4.sub(x.pos);
        if (ida <= 0 || v4.lengthSq() < 1e-8) v4.set(x.sai.x * .02, -1, 0); v4.normalize(); x.dir.copy(v4).negate();         /* +Y do alfinete aponta para a cabeça */
        if (ida > 0 && ida < .2) x.dir.lerp(up, 1 - ida / .2).normalize();
        /* fio da agulha até a cabeça; lá fora, a pesquisa volta em pulsos de luz */
        v4.copy(x.pos).addScaledVector(x.dir, COMPR * .96 * mostra); var barriga = m.mistura(.2, .9, 1 - ida);
        poeV('a', j, olho, 0); poe('b', j, m.mistura(olho.x, v4.x, .33), m.mistura(olho.y, v4.y, .33) - barriga * .5 * ida, m.mistura(olho.z, v4.z, .33), 0); poe('c', j, m.mistura(olho.x, v4.x, .66), m.mistura(olho.y, v4.y, .66) - barriga * .4 * ida, m.mistura(olho.z, v4.z, .66), 0); poeV('d', j, v4, 0);
        var pul = ida >= 1 ? 1 - m.fract((b - em.sai) * .42 + x.ordem * .37) * 1.25 : -9; poe('fx', j, 0, 1, pul, .013); poe('cor', j, corA[i].r, corA[i].g, corA[i].b, (ida >= 1 ? .42 : .75) * mostra);
        x.pano.scale.setScalar(.0001);
      } else {
        /* volta com um retalho e se espeta de cima para baixo */
        assento.copy(x.base).multiplyScalar(ALMOFADA.r); assento.x += ALMOFADA.x; assento.z += ALMOFADA.z;
        var f = m.limita(vS / 1.35, 0, 1), voo = m.limita(f / .80, 0, 1), crava = m.limita((f - .80) / .20, 0, 1); voo = ORQ.curva.sai(voo) * .6 + voo * .4;
        v1.set(x.sai.x * .62, x.sai.y * .75, 6.2); v3.copy(assento).addScaledVector(x.n, .62); v2.copy(v3).addScaledVector(x.n, 2.6); v4.set(m.mistura(v1.x, v2.x, .5), v1.y + .8, m.mistura(v1.z, v2.z, .5));
        ORQ.bezier(v1, v4, v2, v3, voo, x.pos); x.pos.addScaledVector(x.n, -(.62 + FUNDO) * crava * crava * crava);
        v4.set(-x.sai.x * .10, .9, .5).normalize(); x.dir.copy(v4).lerp(x.n, m.suave(.35, .85, voo)).normalize();
        if (crava >= 1 && !x.caiu) { x.caiu = true; if (!cal) bate.chuta(1.5); }
        var tre = b - (em.volta + .55 + x.ordem * .21 + 1.35), vib = x.caiu && !cal ? .16 * Math.exp(-tre * 3.4) * Math.sin(tre * 26) : 0;
        x.dir.x += vib + bate.v * x.n.x * .25;
        /* agradecem: todos se curvam juntos para a plateia */
        if (em.fim < 1e8) { var c = b - em.fim, cu = m.suave(0, .5, c) * (1 - m.suave(.9, 1.4, c)); x.dir.z += .55 * cu; }
        x.dir.normalize();
        x.pano.scale.setScalar(m.suave(0, .1, f)); vento.set(voo < 1 ? .5 + .3 * Math.sin(t * 13 + i) : .10 * Math.sin(t * 1.3 + i) * (cal ? 0 : 1) + vib, x.gira, voo < 1 ? .2 * Math.sin(t * 11 + i * 2) : .06 * Math.sin(t * 1.1 + i * 3) * (cal ? 0 : 1)); x.pano.rotation.set(vento.x, vento.y, vento.z);
        /* o fio acompanha a volta e se recolhe quando o alfinete assenta */
        v4.copy(x.pos).addScaledVector(x.dir, COMPR * .96); poeV('a', j, olho, 0); poe('b', j, m.mistura(olho.x, v4.x, .3), olho.y + 1.1, m.mistura(olho.z, v4.z, .4), 0); poe('c', j, v4.x + x.n.x, v4.y + 1.5, v4.z + x.n.z * .6, 0); poeV('d', j, v4, 0);
        poe('fx', j, m.suave(.70, 1.12, vS / 1.35), 1, crava > 0 ? 2 : -9, .012); poe('cor', j, corA[i].r, corA[i].g, corA[i].b, .55 * m.suave(0, .1, f) * (1 - m.suave(1.0, 1.15, vS / 1.35)));
        escala = 1;
      }
      x.osso.position.copy(x.pos); q1.setFromUnitVectors(up, x.dir); q2.setFromAxisAngle(up, x.gira + (vS < 0 ? e * 14 : 0)); x.osso.quaternion.copy(q1).multiply(q2);
      x.osso.scale.setScalar(Math.max(.0001, escala * some * (vS < 0 && ida >= 1 ? 0 : 1)));
    }

    /* chão do palco: sobe a borda e some no escuro do lado de fora */
    function chao(r) { if (r > 7.45) return .24 - (r - 7.45) * (r - 7.45) * 1.3; return .24 * m.suave(6.45, 6.95, r); }
    function laco(k, j, s, apagando) {
      /* desenha 0..1, segura e fica só um sopro de luz */
      var des = ORQ.curva.vaivem(m.limita(s / 1.6, 0, 1)), bri = (1.9 - 1.25 * m.suave(1.8, 3.6, s)) * (1 - apagando), cam = ctx.camera, c = corB[k], esp = .028;
      if (k === 0) { poe('a', j, 0, .34, 0, 1); poe('b', j, 0, 0, 7.02, 0); poe('c', j, 7.02, 0, 0, 0); poe('d', j, 1, 0, 2, 0); }                                          /* palco */
      else if (k === 1) { poe('a', j, 0, 1.15, -3.0, 1); poe('b', j, 0, -.35, 2.0, 0); poe('c', j, 5.9, 0, 0, 0); poe('d', j, 1, 0, 2.3, 0); }                                /* robôs */
      else if (k === 2) { poe('a', j, 0, .15, 0, 1); poe('b', j, 0, 0, .72, 0); poe('c', j, .72, 0, 0, 0); poe('d', j, 3.25, 2.0, 2, 0); }                                       /* maestro */
      else if (k === 3) { poe('a', j, olho.x, olho.y, olho.z, 1); poe('b', j, .52, .10, .12, 0); poe('c', j, 0, .20, -.50, 0); poe('d', j, 1, 0, 2, 0); }                        /* linhas */
      else if (k === 4) { var p = ORQ.CENA.tapete; poe('a', j, p.x, p.y, p.z + .25, 1); poe('b', j, p.l / 2 + .55, 0, 0, 0); poe('c', j, 0, p.a / 2 + .5, 0, 0); poe('d', j, 1, 0, 6, 0); }   /* tapeçaria */
      else if (k === 6) { poe('a', j, 0, 3.7, -2.2, 1); poe('b', j, 0, 0, 5.2, 0); poe('c', j, 6.6, 0, 0, 0); poe('d', j, 1, 0, 2, ctx.parado ? .12 : .30 * bri); }                 /* som: um anel de ondas */
      else {                                                                                                                                                               /* câmera (círculo da lente) e tela (moldura) */
        var d = 4, hy = Math.tan(cam.fov * Math.PI / 360) * d, hx = hy * cam.aspect, e = cam.matrixWorld.elements; dirC.set(e[0], e[1], e[2]); cimC.set(e[4], e[5], e[6]); freC.set(-e[8], -e[9], -e[10]);
        var f = k === 5 ? Math.min(hx, hy) * .80 : 0; v1.copy(cam.position).addScaledVector(freC, d); poeV('a', j, v1, 1);
        v2.copy(dirC).multiplyScalar(k === 5 ? f : hx * .95); v3.copy(cimC).multiplyScalar(k === 5 ? f : hy * .92); poeV('b', j, v2, 0); poeV('c', j, v3, 0); poe('d', j, 1, 0, k === 5 ? 2 : 7, 0); esp = .004; bri *= k === 5 ? .7 : .85; bri *= 1 - m.suave(2.2, 4, s);
      }
      poe('fx', j, apagando > 0 ? des * apagando * .98 : 0, des, des < 1 ? des : -9, esp); poe('cor', j, c.r, c.g, c.b, s > 0 ? bri : 0);
    }
    /* de onde o laço começa (s = 0), para o fio da bobina chegar até lá */
    function inicioLaco(j, v) { var A = at.a.array, B = at.b.array, q = j * 4; return v.set(A[q] + B[q], A[q + 1] + B[q + 1], A[q + 2] + B[q + 2]); }

    function animaBobina(x, i, b, t, dt) {
      var s = b - em.borda - i * .58, k = m.limita(s / 1.9, 0, 1), j = NP + i, jl = NP + NB + i, sai = em.fim < 1e8 ? m.limita((b - em.fim - 1.0 - i * .06) / 1.6, 0, 1) : 0, some = em.fim < 1e8 ? m.suave(0, 1.4, b - em.fim) : 0;
      if (s <= 0) { x.osso.scale.setScalar(.0001); apaga(j); apaga(jl); return; }
      var e = ORQ.curva.sai(k) * (1 - ORQ.curva.entra(sai)); v1.copy(x.de).lerp(x.ate, e); var curva = Math.sin(e * Math.PI) * .7 * (i % 2 ? 1 : -1); v1.z += curva; v1.y = .31 + chao(Math.hypot(v1.x, v1.z));
      /* chega, passa um pouco do ponto e assenta; agradece com um pulinho */
      var as = s - 1.9, bal = as > 0 && !ctx.parado ? Math.exp(-as * 2.4) * Math.sin(as * 9) * .16 : 0, pulo = em.fim < 1e8 && !ctx.parado ? Math.max(0, Math.sin(m.limita((b - em.fim) / .8, 0, 1) * Math.PI)) * .34 : 0;
      v1.x += Math.sin(x.fora) * bal; v1.z += Math.cos(x.fora) * bal; v1.y += pulo; x.pos.copy(v1);
      var andou = x.de.distanceTo(x.ate) * e; x.osso.position.copy(v1); x.osso.rotation.set(0, x.fora, 0, 'YXZ'); x.osso.rotation.x = (andou + bal) / .31; x.osso.rotation.y = x.fora + .25 * Math.sin(e * Math.PI) * (i % 2 ? -1 : 1);
      /* fio: primeiro o rastro no chão, depois o arremesso até o começo do laço */
      var c = corB[i], sl = s - 2.1;
      laco(i, jl, sl, some);
      if (sl < 0) { v2.copy(x.de); v2.y = .10; poeV('a', j, v2, 0); poe('b', j, m.mistura(v2.x, v1.x, .33), .06, m.mistura(v2.z, v1.z, .33) + curva * .5, 0); poe('c', j, m.mistura(v2.x, v1.x, .7), .06, m.mistura(v2.z, v1.z, .7) + curva * .5, 0); poe('d', j, v1.x, .06, v1.z, 0); poe('fx', j, m.suave(1.3, 2.1, s), 1, -9, .014); poe('cor', j, c.r, c.g, c.b, .6); }
      else if (i === 5 || i === 7) apaga(j);
      else { inicioLaco(jl, v3); poe('a', j, v1.x, v1.y + .2, v1.z, 0); poe('b', j, v1.x, Math.max(v1.y, v3.y) * .6 + 1.6, v1.z, 0); poe('c', j, m.mistura(v1.x, v3.x, .7), v3.y + 1.2, m.mistura(v1.z, v3.z, .7), 0); poeV('d', j, v3, 0); poe('fx', j, m.suave(.5, 1.7, sl), m.suave(-.35, .25, sl), -9, .016); poe('cor', j, c.r, c.g, c.b, .9 * (1 - some)); }
      x.osso.scale.setScalar(Math.max(.0001, m.suave(0, .2, s) * (1 - m.suave(.85, 1, sai))));
    }

    function atualizar(dt, t, b) {
      if (!raiz.visible) return;
      if (!fase || b < ultB - 1 || (em.fim < 1e8 && b - em.fim > 3.2)) { fase = ''; raiz.visible = false; ultB = b; return; }   /* acabou (ou o relógio voltou) */
      ultB = b; agulha(olho); U.uT.value = t; U.uTela.value.set(ctx.render.px || 1280, ctx.render.py || 720);
      var i, sF = em.fim < 1e8 ? b - em.fim : -1, some = 1 - m.suave(1.7, 2.5, sF);
      bate.passo(dt);
      /* a almofada brota do chão, estica e assenta; cada alfinete que chega amassa um pouco */
      var sT = b - em.volta, nasce = ctx.parado ? m.suave(0, .4, sT) : ORQ.curva.elastica(m.limita(sT / 1.6, 0, 1)), e = Math.max(.0001, nasce * some), am = m.limita(bate.v, -.12, .12);
      bTom.position.set(ALMOFADA.x, .01, ALMOFADA.z); bTom.scale.set(ALMOFADA.r * e * (1 + am * .5), ALMOFADA.r * e * (1 - am), ALMOFADA.r * e * (1 + am * .5)); bTom.rotation.y = -.35;
      for (i = 0; i < NP; i++) animaAlfinete(alf[i], i, b, t, dt, some);
      for (i = 0; i < NB; i++) animaBobina(bob[i], i, b, t, dt);
      ['a', 'b', 'c', 'd', 'cor', 'fx'].forEach(function (n) { at[n].needsUpdate = true; });
    }

    /* compila já, para não travar quando a cena começar */
    raiz.visible = true; raiz.updateMatrixWorld(true); try { ctx.render.r.compile(ctx.cena, ctx.camera); } catch (e) {} raiz.visible = false;
    return { atualizar: atualizar, malha: malha };
  };
})();
