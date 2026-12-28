/* Orquestra de Agentes · principal
   Junta as partes, roda o relógio, cuida dos gestos e entrega o "app" que a interface usa. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m;

  /* ordem de criação e de atualização. Se uma parte falhar, a cena segue sem ela */
  var PARTES = [
    ['palco', 'criarPalco'], ['maestro', 'criarMaestro'], ['botao', 'criarBotao'], ['robos', 'criarRobos'], ['linhas', 'criarLinhas'],
    ['tapecaria', 'criarTapecaria'], ['aros', 'criarAros'], ['estudio', 'criarEstudio'], ['som', 'criarSom'], ['cinema', 'criarCinema']
  ];

  ORQ.iniciar = function (canvas, o) {
    o = o || {};
    var ctx = { parado: ORQ.semMovimento(), t: 0, b: 0, ponteiro: { x: 0, y: 0, dentro: false } };
    ctx.agentes = ORQ.agentes;
    ctx.render = ORQ.criarRender(canvas, { nivel: o.nivel === undefined ? 1 : o.nivel, dpr: o.dpr || 0, guarda: !!o.guarda, teto: o.teto === undefined ? 3 : o.teto });
    ctx.cena = new T.Scene();
    ctx.cena.background = new T.Color('#0b0407');
    ctx.cena.fog = new T.FogExp2('#0b0407', .016);
    ctx.camera = new T.PerspectiveCamera(34, 1, .1, 90);
    ctx.camera.position.set(0, 5.6, 15.5); ctx.camera.lookAt(0, 3.2, -3);
    ctx.camera.layers.enable(ORQ.SO_CAMERA);
    ctx.luz = ORQ.criarLuz(ctx);
    ctx.regente = ORQ.criarRegente(ctx);

    var vivas = [];
    PARTES.forEach(function (p) {
      if (!ORQ[p[1]]) return;
      try { ctx[p[0]] = ORQ[p[1]](ctx); if (ctx[p[0]]) vivas.push(p[0]); }
      catch (e) { console.error('parte ' + p[0], e); }
    });

    /* a câmera anda antes dos aros: eles se arrumam pelo quadro de agora, não pelo anterior (num corte dava para ver) */
    var ordem = vivas.slice(), iC = ordem.indexOf('cinema'), iA = ordem.indexOf('aros');
    if (iC > iA && iA >= 0) { ordem.splice(iC, 1); ordem.splice(iA, 0, 'cinema'); }
    var R = ctx.regente, app = { ctx: ctx, R: R, comecou: false, erro: null };

    /* ---------- relógio ---------- */
    var quebradas = {};
    function parte(nome, metodo, a, b, c) {
      var x = ctx[nome];
      if (!x || !x[metodo] || quebradas[nome] > 5) return;
      try { return x[metodo](a, b, c); } catch (e) { quebradas[nome] = (quebradas[nome] || 0) + 1; console.error(nome + '.' + metodo, e); }
    }
    app.passo = function (dt) {
      if (app.antesDoPasso) app.antesDoPasso(dt);
      R.avancar(dt);
      ctx.t = R.t; ctx.b = R.b;
      ctx.luz.atualizar(dt, ctx.t);
      for (var i = 0; i < ordem.length; i++) parte(ordem[i], 'atualizar', dt, ctx.t, ctx.b);
      if (app.interface && app.interface.atualizar) { try { app.interface.atualizar(dt, ctx.t, ctx.b); } catch (e) { console.error('interface', e); app.interface.atualizar = null; } }
    };
    app.desenha = function () {
      ctx.camera.updateMatrixWorld();
      for (var i = 0; i < vivas.length; i++) parte(vivas[i], 'antes', ctx.render);
      ctx.render.desenha(ctx.cena, ctx.camera, ctx.t);
    };
    app.avanca = function (s) { var n = Math.max(1, Math.round(s * 60)); for (var i = 0; i < n; i++) app.passo(1 / 60); app.desenha(); return 't=' + ctx.t.toFixed(2) + ' b=' + ctx.b.toFixed(1); };

    var rodando = false, ant = 0, visivel = true;
    function laco(n) {
      if (!rodando) return;
      requestAnimationFrame(laco);
      var bruto = ant ? (n - ant) / 1000 : 1 / 60, dt = Math.min(.15, Math.max(0, bruto)); ant = n;
      /* quadro lento anda em passos curtos: a música e o movimento não perdem o tempo em aparelho fraco */
      for (var p = Math.max(1, Math.ceil(dt / .05)), i = 0; i < p; i++) app.passo(dt / p);
      app.desenha();
      if (app.comecou && !o.nivelFixo) ctx.render.mede(bruto);
    }
    app.roda = function () { if (rodando) return; rodando = true; ant = 0; requestAnimationFrame(laco); };
    app.para = function () { rodando = false; };
    document.addEventListener('visibilitychange', function () {
      visivel = !document.hidden;
      if (o.manual) return;
      if (visivel) app.roda(); else app.para();
      if (ctx.som && ctx.som.visivel) ctx.som.visivel(visivel);
    });

    function tamanho() {
      var l = canvas.clientWidth || innerWidth, a = canvas.clientHeight || innerHeight;
      ctx.render.tamanho(l, a);
      ctx.camera.aspect = l / a; ctx.camera.updateProjectionMatrix();
      parte('cinema', 'tamanho', l, a);
    }
    var esperaTam = 0;
    if (window.ResizeObserver) new ResizeObserver(function () { clearTimeout(esperaTam); esperaTam = setTimeout(tamanho, 120); }).observe(canvas);
    else addEventListener('resize', tamanho);
    tamanho();
    ORQ.em('tamanho', function (e) { vivas.forEach(function (n) { if (ctx[n].qualidade) parte(n, 'qualidade', e.nivel, e); }); });

    /* ---------- ações (a interface e o teclado chamam estas) ---------- */
    app.toca = function (id) { app.volta(); R.automatico = true; return R.toca(id); };
    app.tutti = function () { app.volta(); return R.tutti(); };
    app.solo = function (i) { R.solo(i); };
    app.volta = function () { if (R.soloI >= 0) R.solo(-1); };
    app.decide = function (sim, qual) { return R.decide(sim, 'voce', qual); };
    app.daNo = function (i) { return R.daNo(i); };
    app.batuta = function (sim) { app.volta(); R.rege(sim); };
    app.vira = function () { if (ctx.tapecaria && ctx.tapecaria.vira) { var l = ctx.tapecaria.lado === 'direito' ? 'avesso' : 'direito'; ctx.tapecaria.vira(l, 'cliente'); ORQ.emite('virada', { lado: l }); return l; } };
    app.pausa = function (sim) { R.pausado = !!sim; };
    app.som = function (sim) { if (!ctx.som) return Promise.resolve(false); return Promise.resolve(sim ? ctx.som.liga() : ctx.som.desliga()).then(function () { return !!ctx.som.ligado; }, function () { return false; }); };

    /* ---------- gestos sobre a cena ----------
       passar por cima de um fio toca o fio; arrastar gira; tocar num agente abre o solo; roda ou pinça aproxima */
    var raio = new T.Raycaster(), v2 = new T.Vector2(), dedos = {}, qtd = 0, ult = null, andou = 0, pinca = 0, descanso = {};
    var deCorda = false;   /* este gesto já tocou num fio: daí em diante o dedo toca harpa e a cena para de girar */
    raio.layers.enable(ORQ.SO_CAMERA);
    function local(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, l: r.width, a: r.height, t: performance.now(), toque: e.pointerType === 'touch' }; }
    function mira(p) { v2.set(p.x / p.l * 2 - 1, 1 - p.y / p.a * 2); raio.setFromCamera(v2, ctx.camera); return raio; }
    function querSim() { return R.pendencias().filter(function (q) { return q.tipo === 'aprovacao' && !q.fundo; })[0]; }
    app.alvo = function (p) {   /* o que está debaixo do ponto: {tipo, i, dado} */
      var r = mira(p), k;
      if (querSim() && parte('botao', 'acerta', r)) return { tipo: 'botao' };
      k = parte('linhas', 'acertaNo', p.x, p.y, p.toque ? 40 : 28); if (k !== undefined && k >= 0) return { tipo: 'no', i: k };
      k = parte('robos', 'acerta', r); if (k !== undefined && k >= 0) return { tipo: 'agente', i: k };
      k = parte('tapecaria', 'acerta', r); if (k) return { tipo: 'ponto', dado: k };
      return null;
    };
    function dedilha(a, b) {   /* devolve quantos fios o gesto cruzou */
      if (!app.comecou || !ctx.linhas || !ctx.linhas.cruza) return 0;
      var l = parte('linhas', 'cruza', a.x, a.y, b.x, b.y, b.toque ? 14 : 6); if (!l || !l.length) return 0;
      var d = Math.hypot(b.x - a.x, b.y - a.y), dt = Math.max(4, b.t - a.t), f = m.limita(d / dt / 1.5, .25, 1), agora = b.t;
      l.slice(0, 6).forEach(function (c) {
        if (descanso[c.i] && agora - descanso[c.i] < 110) return;
        descanso[c.i] = agora; parte('linhas', 'dedilha', c.i, c.u, f); R.cutuca(c.i, f);
        ORQ.emite('dedilhou', { agente: c.i, u: c.u, forca: f });
      });
      return l.length;
    }
    canvas.addEventListener('pointerdown', function (e) {
      var p = local(e); dedos[e.pointerId] = p; qtd = Object.keys(dedos).length; ult = p; andou = 0; pinca = 0; deCorda = false;
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      ORQ.emite('gesto', { tipo: 'comeca' });
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = local(e), a = dedos[e.pointerId];
      ctx.ponteiro.x = p.x / p.l * 2 - 1; ctx.ponteiro.y = 1 - p.y / p.a * 2; ctx.ponteiro.dentro = true;
      if (a) {
        dedos[e.pointerId] = p;
        var ids = Object.keys(dedos);
        if (ids.length >= 2) {
          var A = dedos[ids[0]], B = dedos[ids[1]], d = Math.hypot(A.x - B.x, A.y - B.y);
          if (pinca) parte('cinema', 'zoom', pinca / Math.max(20, d)); pinca = d; andou = 99; return;
        }
        andou += Math.hypot(p.x - a.x, p.y - a.y);
        if (R.regendo) { ORQ.emite('regencia', { x: ctx.ponteiro.x, y: ctx.ponteiro.y, vel: Math.hypot(p.x - a.x, p.y - a.y) / Math.max(4, p.t - a.t) }); dedilha(a, p); }
        else if (andou > 8) {   /* no toque, passar pelos fios vira harpa; no mouse, arrastar gira e passar por cima (sem apertar) toca */
          if (p.toque && dedilha(a, p)) deCorda = true;
          if (!deCorda) parte('cinema', 'arrasta', (p.x - a.x) / p.a, (p.y - a.y) / p.a);
        }
      } else {
        if (ult && !p.toque) { if (R.regendo) ORQ.emite('regencia', { x: ctx.ponteiro.x, y: ctx.ponteiro.y, vel: Math.hypot(p.x - ult.x, p.y - ult.y) / Math.max(4, p.t - ult.t) }); dedilha(ult, p); }
        app.passando = p;
      }
      ult = p;
    });
    function solta(e) {
      var a = dedos[e.pointerId]; delete dedos[e.pointerId]; qtd = Object.keys(dedos).length; pinca = 0;
      if (a && e.type === 'pointerup' && andou < 10 && app.comecou && !R.regendo) app.clica(local(e));
      if (!qtd) { parte('cinema', 'solta'); ORQ.emite('gesto', { tipo: 'termina' }); }
      if (e.pointerType === 'touch') { ctx.ponteiro.dentro = false; ult = null; }
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { canvas.addEventListener(n, solta); });
    canvas.addEventListener('pointerleave', function () { ctx.ponteiro.dentro = false; ult = null; app.passando = null; });
    addEventListener('blur', function () { dedos = {}; qtd = 0; ult = null; });
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); parte('cinema', 'zoom', Math.exp(m.limita(e.deltaY, -160, 160) * .0011)); }, { passive: false });
    app.clica = function (p) {
      var k = app.alvo(p);
      if (!k) { if (R.soloI >= 0) app.volta(); }
      else if (k.tipo === 'botao') app.decide(true, querSim());
      else if (k.tipo === 'no') { var q = R.pendencias().filter(function (x) { return x.agente === k.i; })[0]; if (q) app.decide(true, q); else app.solo(k.i); }
      else if (k.tipo === 'agente') app.solo(k.i);
      else if (k.tipo === 'ponto') ORQ.emite('pontotocado', k.dado);
      ORQ.emite('clique', { alvo: k });
      return k;
    };

    app.vivas = vivas;
    ORQ.app = app;
    return app;
  };
})();
