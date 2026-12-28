/* Orquestra de Agentes · botão de aprovação
   Um botão de costura dourado e enorme. Aparece quando o fluxo para e espera uma pessoa.
   Sim: afunda, uma agulha costura um X pelos quatro furos, estala a luz e ele desce. Não: perde o brilho e desce.
   Quatro chamadas de desenho: corpo, linha, agulhinha e halo. Escondido, não desenha nada.

   API: acerta(raycaster) → bool (com folga para o dedo); pos(v) = centro (mundo); aberto = esperando um sim. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, C = ORQ.cor, PI = Math.PI;
  var RAIO = .85, FURO = .108, D = .185;   /* raio do botão, raio e distância dos furos */
  var FAIXA = [.455, .665];                /* a palavra corre entre estes dois raios */

  /* a palavra gravada: canvas enrolado na faixa. Serve de cor (fundo da gravação escurecido) e de relevo */
  function gravura(relevo) {
    return ORQ.textura(2048, 128, function (g, l, a) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, l, a);
      if (relevo) g.filter = 'blur(1.6px)';
      g.fillStyle = relevo ? '#000000' : '#3a1c08';
      var arco = 2 * PI * (FAIXA[0] + FAIXA[1]) / 2, px = l / arco, esc = px / (a / (FAIXA[1] - FAIXA[0]));   /* compensa a proporção da faixa */
      function escreve(centro, ponta) {
        var letras = 'APROVAR', passo = l * .0585;
        for (var i = 0; i < 7; i++) {
          g.save(); g.translate(centro + (i - 3) * passo * (ponta ? -1 : 1), a * .5); g.scale(esc, 1); if (ponta) g.rotate(PI);
          g.font = '800 104px "Plus Jakarta Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letras[i], 0, 6); g.restore();
        }
      }
      escreve(l * .25, false); escreve(l * .75, true);
      /* entre as duas palavras, um ponto-cruz */
      [0, .5, 1].forEach(function (k) {
        g.save(); g.translate(l * k, a * .5); g.scale(esc, 1); g.strokeStyle = g.fillStyle; g.lineWidth = 13; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-22, -22); g.lineTo(22, 22); g.moveTo(22, -22); g.lineTo(-22, 22); g.stroke(); g.restore();
      });
    }, { linear: relevo, aniso: 8 });
  }

  function corpoOuro(relevo, cor) {
    var mt = ORQ.materialPecas({ rim: '#ffb060', rimForca: .30 }), base = mt.onBeforeCompile;
    mt.map = cor; mt.bumpMap = relevo; mt.bumpScale = 2.2;
    mt.userData.u.uLuz = { value: 0 }; mt.userData.u.uTempo = { value: 0 };
    mt.onBeforeCompile = function (sh, r) {
      base(sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPo;varying vec3 vRad;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPo=position;vRad=normalMatrix*vec3(position.xy/max(length(position.xy),1e-4),0.);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPo;varying vec3 vRad;uniform float uLuz,uTempo;\n' + ORQ.glsl.ruido)
        /* torno: riscos circulares finíssimos entortam a normal no sentido do raio e alongam o reflexo, como metal torneado */
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{highp float r=length(vPo.xy);float some=1.-smoothstep(.25,1.,fwidth(r)*150.);' +
          'float k=(vn2(vec2(r*150.,1.))-.5)*some+(vn2(vec2(r*46.,7.))-.5)*.7;normal=normalize(normal+normalize(vRad+1e-5)*k*.17*step(.5,vMat.y));}')
        /* reflexo de metal torneado: um brilho comprido em forma de gravata que gira quando o botão balança */
        .replace('float bordaR=', '{vec3 V=normalize(vViewPosition),Tg=normalize(cross(normal,normalize(vRad+1e-5))+1e-5);' +
          'vec3 h1=normalize(normalize(vec3(.45,.80,.62))+V),h2=normalize(normalize(vec3(-.85,.25,.60))+V);float a1=dot(Tg,h1),a2=dot(Tg,h2);' +
          'float s1=pow(max(1.-a1*a1,0.),70.)*pow(saturate(dot(normal,h1)),7.),s2=pow(max(1.-a2*a2,0.),55.)*pow(saturate(dot(normal,h2)),7.);' +
          'float fio=.75+.5*vn2(vec2(length(vPo.xy)*90.,3.));outgoingLight+=diffuseColor.rgb*vMat.y*fio*(vec3(1.,.93,.78)*s1*2.6+vec3(1.,.72,.5)*s2*1.3);}\nfloat bordaR=')
        .replace('totalEmissiveRadiance+=diffuseColor.rgb*vMat.z*uBrilho;', 'totalEmissiveRadiance+=diffuseColor.rgb*(vMat.z*uBrilho+uLuz);');
    };
    mt.customProgramCacheKey = function () { return 'orq-botao-1'; };
    return mt;
  }

  /* corda torcida em volta: um toro com três fios que giram */
  function corda(R, r, voltas, z, nu, nv) {
    var g = new T.TorusGeometry(R, r, nv, nu), p = g.attributes.position, v = new T.Vector3();
    for (var i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); var a = Math.atan2(v.y, v.x), q = Math.hypot(v.x, v.y) - R, w = Math.atan2(v.z, q), f = 1 + .26 * (Math.pow(Math.abs(Math.cos((w + a * voltas) * 1.5)), .7) - .6);
      var rr = R + q * f; p.setXYZ(i, Math.cos(a) * rr, Math.sin(a) * rr, v.z * f + z);
    }
    g.computeVertexNormals(); return g;
  }
  /* perfil torneado em volta do eixo Z, com uv neutro (canto branco da gravura) */
  function torneado(perfil, lados) { var g = ORQ.torno(perfil, lados); g.applyMatrix4(new T.Matrix4().makeRotationX(PI / 2)); neutro(g); return g; }
  function neutro(g) { var u = g.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, .115, .02); return g; }

  ORQ.criarBotao = function (ctx) {
    var P = ORQ.peca, OURO = '#e0a83c', grupo = new T.Group(), gira = new T.Group(); ctx.cena.add(grupo); grupo.add(gira);

    /* ---------- corpo: frente em +Z ---------- */
    var disco = new T.Shape(); disco.absarc(0, 0, .405, 0, PI * 2, false);
    [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(function (f) { var h = new T.Path(); h.absarc(f[0] * D, f[1] * D, FURO, 0, PI * 2, true); disco.holes.push(h); });
    var miolo = new T.ExtrudeGeometry(disco, { depth: .10, bevelEnabled: true, bevelThickness: .026, bevelSize: .024, bevelSegments: 3, curveSegments: 18 });
    miolo.translate(0, 0, -.075); neutro(miolo);
    /* frente: canal da palavra, dois filetes, ombro e borda grossa; atrás, abaulado */
    var frente = torneado([[.418, -.06], [.422, .035], [.430, .062], [.442, .068], [.452, .060], [.456, .046]], 72);
    var ombro = torneado([[.664, .046], [.668, .062], [.680, .072], [.694, .066], [.700, .050], [.704, .050], [.716, .074], [.742, .104], [.780, .116], [.816, .104], [.842, .066], [.852, .010], [.846, -.050], [.820, -.100], [.770, -.128], [.62, -.150], [.42, -.150], [.415, -.10]], 96);
    var canal = new T.RingGeometry(FAIXA[0], FAIXA[1], 120, 2), q = canal.attributes.position, uv = canal.attributes.uv, i;
    for (i = 0; i < q.count; i++) {   /* uv: x = ângulo no sentido do relógio a partir da esquerda, y = raio */
      var lin = Math.floor(i / 121), col = i % 121, r = Math.hypot(q.getX(i), q.getY(i)), a = PI - col / 120 * PI * 2; q.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, .046 - .004 * Math.sin(lin / 2 * PI)); uv.setXY(i, col / 120, lin / 2);
    }
    canal.index.array.reverse();   /* o sentido do ângulo foi trocado: vira as faces de volta */
    var pecas = [
      P(miolo, { cor: OURO, met: 1, rug: .24 }), P(frente, { cor: '#f0bd58', met: 1, rug: .18 }), P(canal, { cor: '#c98f35', met: 1, rug: .34 }), P(ombro, { cor: OURO, met: 1, rug: .21 }),
      P(neutro(corda(.725, .021, 26, .082, 260, 5)), { cor: '#f3c768', met: 1, rug: .24 }),
      P(neutro(new T.CircleGeometry(.41, 40)), { cor: '#160609', rug: .9, em: ORQ.matriz(0, 0, -.095) })];
    var matC = corpoOuro(gravura(true), gravura(false)), U = matC.userData.u, corpo = new T.Mesh(ORQ.junta(pecas), matC); gira.add(corpo);

    /* ---------- a linha que costura o X: duas passadas, cada uma com dois fios torcidos ---------- */
    var DUR = .62, trechos = [[[-D, -D], [D, D]], [[D, -D], [-D, D]]];
    function arco(k, s, o) { var A = trechos[k][0], B = trechos[k][1], x = m.mistura(A[0], B[0], s), y = m.mistura(A[1], B[1], s); return o.set(x, y, -.05 + (.128 + k * .035) * Math.pow(Math.sin(PI * m.limita(s, 0, 1)), .42)); }
    function fio(k, lado) {
      var N = 28, M = 7, g = new T.BufferGeometry(), pos = [], nor = [], u2 = [], idx = [], c = new T.Vector3(), c2 = new T.Vector3(), tg = new T.Vector3(), n1 = new T.Vector3(), n2 = new T.Vector3(0, 0, 1), dx = trechos[k][1][0] - trechos[k][0][0], dy = trechos[k][1][1] - trechos[k][0][1], l = Math.hypot(dx, dy), px = -dy / l, py = dx / l;
      for (var i = 0; i <= N; i++) {
        var s = i / N; arco(k, s, c); arco(k, Math.min(1, s + .01), c2); tg.copy(c2); arco(k, Math.max(0, s - .01), c2); tg.sub(c2).normalize();
        n1.set(px, py, 0); n2.crossVectors(tg, n1).normalize(); if (n2.z < 0) n2.negate();
        c.x += px * lado * .0245; c.y += py * lado * .0245;
        for (var j = 0; j <= M; j++) {
          var w = j / M * PI * 2, f = 1 + .20 * (Math.abs(Math.cos((w + s * 26) * 1.5)) - .5), rr = .0245 * f, cw = Math.cos(w), sw = Math.sin(w);
          pos.push(c.x + (n1.x * cw + n2.x * sw) * rr, c.y + (n1.y * cw + n2.y * sw) * rr, c.z + (n1.z * cw + n2.z * sw) * rr);
          var t2 = .55 * Math.sin((w + s * 26) * 3); nor.push(n1.x * cw + n2.x * sw + tg.x * t2, n1.y * cw + n2.y * sw + tg.y * t2, n1.z * cw + n2.z * sw + tg.z * t2);
          u2.push((k + s) / 2, j / M);
          if (i < N && j < M) { var A = i * (M + 1) + j, B = A + M + 1; idx.push(A, B, A + 1, A + 1, B, B + 1); }
        }
      }
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u2, 2)); g.setIndex(idx); return g;
    }
    var matF = ORQ.materialPecas({ rim: '#ffd9a0', rimForca: .5 }), baseF = matF.onBeforeCompile; matF.side = T.DoubleSide; matF.userData.u.uAte = { value: 0 };
    matF.onBeforeCompile = function (sh, r) {
      baseF(sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=uv.x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS;uniform float uAte;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vS>=uAte-.0008)discard;');
    };
    matF.customProgramCacheKey = function () { return 'orq-botao-linha-1'; };
    var linha = new T.Mesh(ORQ.junta([fio(0, 1), fio(0, -1), fio(1, 1), fio(1, -1)].map(function (g) { return P(g, { cor: '#f5a63a', rug: .55, brilho: .55 }); })), matF); gira.add(linha);

    /* ---------- a agulhinha que costura (ponta em +Y) ---------- */
    var aro = new T.TorusGeometry(.026, .0085, 8, 20); aro.scale(1, 2, 1);
    var agulha = new T.Mesh(ORQ.junta([P(ORQ.torno([[0, 0], [.004, -.02], [.013, -.14], [.017, -.32], [.018, -.46], [0, -.47]], 14), { cor: '#ffdc94', met: 1, rug: .14, brilho: .25 }), P(aro, { cor: '#ffdc94', met: 1, rug: .14, brilho: .25, em: ORQ.matriz(0, -.505, 0) })]), ORQ.materialPecas()); agulha.scale.setScalar(1.25); gira.add(agulha);

    /* ---------- halo: um anel macio atrás do botão, na camada da câmera ---------- */
    var uH = { uK: { value: 0 }, uP: { value: 0 }, uF: { value: 0 }, uT: { value: 0 }, uA: { value: new T.Color('#ffb24a') }, uB: { value: new T.Color('#fff0cf') } };
    var halo = new T.Mesh(new T.PlaneGeometry(5.2, 5.2), new T.ShaderMaterial({
      uniforms: uH, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: 'varying vec2 p;void main(){p=(uv-.5)*5.2;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 p;uniform float uK,uP,uF,uT;uniform vec3 uA,uB;\n' + ORQ.glsl.ruido + '\nvoid main(){float r=length(p),x=max(0.,r-.82);' +
        'float g=exp(-x*5.2)*.50+exp(-x*2.2)*.035;float raio=.8+.35*vn2(vec2(atan(p.y,p.x+1e-5)*5.,uT*.25));' +
        'float onda=exp(-pow((r-.9-uP*.75)*7.,2.))*(1.-uP)*.34;' +                       /* pulso de 1 Hz que se abre */
        'float estalo=uF*(exp(-x*3.6)*1.1+exp(-pow((r-.9-(1.-uF)*1.5)*6.,2.))*.55);' +
        'float some=smoothstep(2.6,1.7,r);vec3 c=(uA*(g*raio+onda)*uK+mix(uA,uB,.22)*estalo)*some;gl_FragColor=vec4(min(c,vec3(20.)),1.);}'
    })); halo.position.z = -.17; halo.layers.set(ORQ.SO_CAMERA); halo.renderOrder = -1; grupo.add(halo);

    /* ================= atuação ================= */
    var L = ORQ.CENA.botao, alvo = new T.Vector3(L.x, L.y, L.z), centro = new T.Vector3(0, -3, 9), qa = new T.Quaternion(), M4 = new T.Matrix4(), v = new T.Vector3(), v2 = new T.Vector3(), cima = new T.Vector3(0, 1, 0);
    var sobe = new ORQ.Mola(0, 46, 9.2), fundoM = new ORQ.Mola(0, 420, 21), bx = new ORQ.Mola(0, 90, 12), by = new ORQ.Mola(0, 90, 12);
    var estado = 'fora', rel = 0, porMaestro = false, calor = 0, brilho = 0, apaga = 0, primeira = true, naoVi = 0;
    var api = { aberto: false };

    function abre() { estado = 'espera'; rel = 0; api.aberto = true; sobe.alvo = 1; matF.userData.u.uAte.value = 0; if (sobe.v < .05) { sobe.v = 0; sobe.vel = 0; primeira = true; } }
    function decide(sim, por) { if (estado !== 'espera') return; api.aberto = false; rel = 0; porMaestro = por === 'maestro'; estado = sim ? 'sim' : 'nao'; }
    ORQ.em('aprovacao', function (e) { if (e.aberta && !e.fundo) abre(); });      /* o botão é da pessoa: fluxo do fundo não o chama */
    ORQ.em('aprovado', function (e) { if (!e.fundo) decide(e.sim, e.por); });

    api.atualizar = function (dt, t, b) {
      var parado = ctx.parado, R = ctx.regente; rel += dt;
      /* se o fluxo foi trocado sem decisão (reinício), o botão não fica órfão */
      if (estado === 'espera' && R.pendencias && !R.pendencias().some(function (p) { return p.tipo === 'aprovacao' && !p.fundo; })) { naoVi += dt; if (naoVi > .1) decide(false, 'maestro'); } else naoVi = 0;

      var ini = porMaestro ? .30 : .16, flash = 0, giroX = 0;   /* com o maestro, espera a mão dele chegar */
      fundoM.alvo = 0;
      if (estado === 'sim') {
        if (!porMaestro && rel < .15) fundoM.alvo = 1; else if (porMaestro && rel > .26 && rel < .34) fundoM.alvo = .28;
        var k = m.limita((rel - ini) / DUR, 0, 1), fim = ini + DUR; costura(k);
        if (rel > fim) flash = Math.max(0, 1 - (rel - fim) / .2);
        if (rel > fim + .75) { sobe.alvo = 0; estado = 'desce'; }
      } else if (estado === 'nao') { if (rel > .55) { sobe.alvo = 0; estado = 'desce'; } }
      if (estado !== 'sim') agulha.visible = false;
      fundoM.passo(dt); sobe.k = sobe.alvo ? 46 : 26; sobe.c = sobe.alvo ? 9.2 : 9.5; sobe.passo(dt);
      if (estado === 'desce' && sobe.v < .004) { estado = 'fora'; sobe.v = sobe.vel = 0; }
      grupo.visible = estado !== 'fora' && sobe.v > .001;
      apaga = m.segue(apaga, estado === 'nao' || (estado === 'desce' && matF.userData.u.uAte.value < .5) ? 1 : 0, 6, dt); U.uApaga.value = apaga;
      if (!grupo.visible) { apaga = 0; centro.set(L.x, L.y - 3.4, L.z + 3.2); return; }

      /* sobe em arco por fora da borda do palco e pousa na frente do maestro */
      var s = sobe.v, volta = 1 - m.limita(s, 0, 1), flutua = parado ? 0 : Math.sin(t * 1.7) * .018;
      centro.set(L.x, L.y - 3.6 * (1 - s) + flutua, L.z + 3.4 * volta * volta);
      grupo.position.copy(centro);
      /* vira para a câmera com preguiça; perto do ponteiro, inclina para ele */
      M4.lookAt(ctx.camera.position, centro, cima); qa.setFromRotationMatrix(M4);
      if (primeira) { grupo.quaternion.copy(qa); primeira = false; } else grupo.quaternion.slerp(qa, 1 - Math.exp(-5 * dt));
      v.copy(centro).project(ctx.camera); v2.copy(centro).addScaledVector(cima, RAIO).project(ctx.camera);
      var tam = Math.max(.02, Math.abs(v2.y - v.y)), dx = (ctx.ponteiro.x - v.x) * ctx.camera.aspect / tam, dy = (ctx.ponteiro.y - v.y) / tam, perto = ctx.ponteiro.dentro && api.aberto ? 1 - m.suave(1.0, 2.2, Math.hypot(dx, dy)) : 0;
      calor = m.segue(calor, perto, 9, dt); bx.alvo = m.limita(dx, -1, 1) * .16 * perto; by.alvo = m.limita(dy, -1, 1) * .16 * perto; bx.passo(dt); by.passo(dt);
      giroX = 1.15 * volta;
      gira.rotation.set(-by.v - giroX * .5 - (parado ? 0 : .13 + .05 * Math.sin(t * .9)), bx.v + (parado ? .10 : .13 * Math.sin(t * 1.15)), -volta * 1.6 - .06 + (parado ? 0 : .02 * Math.sin(t * .7)));
      gira.position.z = -fundoM.v * .20;

      /* pulso de 1 Hz: sobe rápido, cai devagar */
      var p = m.fract(t), pulsa = parado ? .5 : Math.exp(-p * 3.2) * m.suave(0, .07, p), quer = estado === 'espera' ? 1 : estado === 'sim' ? .75 : 0;
      brilho = m.segue(brilho, quer * m.suave(.35, .9, s), 7, dt);
      gira.scale.setScalar(1 + .022 * pulsa * brilho + .03 * calor + .05 * flash);
      U.uLuz.value = brilho * (.045 + .10 * pulsa + .10 * calor) + flash * 1.1;
      uH.uK.value = brilho * (.52 + .55 * pulsa + .5 * calor) * (1 - .4 * fundoM.v); uH.uP.value = parado ? 1 : p; uH.uF.value = flash; uH.uT.value = t;
      matF.userData.u.uBrilho.value = 1 + flash * 4; linha.visible = matF.userData.u.uAte.value > .002;   /* sem isto, o serrilhado deixa pontinhos no furo */
    };

    /* a agulha entra por um furo, atravessa, some por baixo e volta pelo outro lado */
    var a1 = new T.Vector3(), a2 = new T.Vector3();
    function costura(k) {
      var u = matF.userData.u.uAte, seg = k < .44 ? 0 : k < .56 ? -1 : 1, s;
      if (k <= 0) { u.value = 0; agulha.visible = false; return; }
      if (seg === -1) { u.value = .5; agulha.visible = false; return; }
      s = seg === 0 ? k / .44 : (k - .56) / .44; s = m.limita(s, 0, 1); s = s * s * (3 - 2 * s);
      u.value = k >= 1 ? 1.01 : (seg + s) / 2; agulha.visible = k < 1;
      /* o corpo da agulha vai na frente da linha, por cima do botão, e mergulha no fim */
      var A = trechos[seg][0], B = trechos[seg][1], f = s * 1.0;
      arco(seg, Math.min(1, f), a1); a2.set(B[0] - A[0], B[1] - A[1], .42 * Math.cos(PI * m.limita(f * 1.05, 0, 1))).normalize();
      agulha.quaternion.setFromUnitVectors(cima, a2); agulha.position.copy(a1).addScaledVector(a2, .66); agulha.position.z += .05;
    }

    /* toque: distância do raio ao disco, com folga de 30% para o dedo */
    var nrm = new T.Vector3(), pt = new T.Vector3();
    api.acerta = function (raio) {
      if (!api.aberto || sobe.v < .5) return false;
      nrm.set(0, 0, 1).applyQuaternion(grupo.quaternion); var d = raio.ray.direction.dot(nrm); if (Math.abs(d) < .05) return false;
      var k = pt.copy(centro).sub(raio.ray.origin).dot(nrm) / d; if (k < 0) return false;
      return pt.copy(raio.ray.direction).multiplyScalar(k).add(raio.ray.origin).distanceTo(centro) < RAIO * 1.3;
    };
    api.pos = function (o) { return o.copy(centro); };
    api.grupo = grupo;
    grupo.visible = false; agulha.visible = false;
    /* compila já: nada de travar na hora do sim */
    grupo.visible = agulha.visible = true; try { ctx.render.r.compile(ctx.cena, ctx.camera); } catch (e) {} grupo.visible = agulha.visible = false;
    return api;
  };
})();
