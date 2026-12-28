/* Orquestra de Agentes · som
   Toda a música nasce do trabalho dos agentes. Nenhum arquivo de áudio: cordas, madeiras e sinos são calculados aqui.

   Três partes:
     1. LUTHERIA    calcula cada nota de cada instrumento uma vez só e guarda (amostra)
     2. MOTOR       mesa de som: um canal por agente, sala, compressor, limitador (criarMotor)
     3. COMPOSITOR  ouve os eventos do regente e decide o que tocar (criarCompositor)
   Ao vivo e no vídeo (offline) o compositor e o motor são os mesmos: muda só o relógio.

   A composição:
     - 90 BPM, ré pentatônico maior. O baixo e a cama trocam de acorde a cada compasso: D, B, G, A.
     - Existe UMA melodia, o TEMA, de 16 compassos. Quem recebe um trabalho recebe também a melodia: ela passa de
       agente em agente, no timbre e no ritmo de cada um. Os outros acompanham com um motivo curto, sempre em notas do acorde.
     - A percussão é uma máquina de costura. Só anda quando há trabalho.
     - Deu nó: a máquina perde força e para, o baixo cala, a harmonia fica suspensa. A pessoa decide e tudo resolve em ré maior.

   API: liga() → Promise  desliga()  ligado  visivel(sim)  qualidade(nivel)
        offline(historico, dur, { antes, fecha }) → Promise<AudioBuffer> estéreo, 48 kHz
        amostra(tipo, midi, taxa) → AudioBuffer (para a bancada medir a afinação) */
(function () {
  'use strict';
  var ORQ = window.ORQ, m = ORQ.m, TAU = Math.PI * 2, B = ORQ.batida;

  /* ============================== NOTAS ============================== */
  var PENTA = [0, 2, 4, 7, 9];
  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  /* grau 0 = ré 4 (MIDI 62); 1 = mi, 2 = fá#, 3 = lá, 4 = si, 5 = ré 5... aceita negativos */
  function nota(g) { return 62 + 12 * Math.floor(g / 5) + PENTA[((g % 5) + 5) % 5]; }

  /* graus da pentatônica que pertencem a cada acorde; cama = vozes da cama; raiz e quinta = baixo */
  var ACORDE = {
    D: { graus: [0, 2, 3], cama: [50, 57, 64, 66], raiz: 38, quinta: 45 },
    B: { graus: [4, 0, 2], cama: [54, 59, 62, 69], raiz: 35, quinta: 42 },
    G: { graus: [4, 0, 3], cama: [55, 59, 62, 66], raiz: 31, quinta: 38 },
    A: { graus: [3, 1, 4], cama: [52, 57, 59, 62], raiz: 33, quinta: 40 },
    SUS: { graus: [1, 3], cama: [52, 57, 62, 64], raiz: 33, quinta: 40 },     /* o nó: lá suspenso, sem terça, pede para resolver */
    LUZ: { graus: [1, 3, 4], cama: [57, 62, 64, 71], raiz: 33, quinta: 40 },     /* a aprovação: a mesma pergunta, no agudo e aberta */
    FIM: { graus: [0, 2, 3], cama: [50, 57, 62, 66], raiz: 38, quinta: 45 }
  };
  var CICLO = ['D', 'B', 'G', 'A'];

  /* o tema: 16 compassos de 8 colcheias. Número repetido = a nota continua */
  var TEMA = [
    [3, 3, 2, 3, 5, 5, 5, 4], [3, 3, 3, 2, 4, 4, 3, 2], [4, 4, 5, 5, 6, 6, 5, 4], [3, 3, 3, 1, 3, 3, 3, 3],   /* pergunta */
    [3, 3, 2, 3, 5, 5, 6, 7], [7, 7, 6, 5, 4, 4, 4, 5], [4, 4, 3, 3, 4, 5, 5, 4], [3, 3, 4, 4, 3, 3, 1, 1],   /* resposta: sobe até o fá# e volta */
    [2, 2, 2, 1, 2, 2, 3, 3], [4, 4, 4, 3, 2, 2, 2, 2], [5, 5, 4, 3, 4, 4, 3, 2], [1, 1, 1, 2, 3, 3, 3, 3],   /* mais calmo e grave */
    [2, 2, 3, 3, 5, 5, 3, 3], [5, 5, 5, 4, 5, 5, 7, 7], [6, 6, 5, 4, 5, 5, 4, 3], [6, 6, 6, 4, 3, 3, 3, 3]    /* ponte de volta */
  ];

  /* instrumento e registro de cada agente. centro = grau em volta do qual ele acompanha; tema = quantos graus desloca a melodia */
  var NAIPE = {
    rotina: { inst: 'metal', vol: .30, envio: .34 },
    criacao: { inst: 'marimba', vol: .46, envio: .17 },
    atendimento: { inst: 'harpa', vol: .50, envio: .30 },
    fiscal: { inst: 'pinca', vol: .50, envio: .13 }
  };
  var VOZ = {
    prazos: { centro: 5, tema: 0 }, carrinho: { centro: 8, tema: 5 }, reengaja: { centro: 2, tema: 0 },
    cadastro: { centro: 0, tema: 0 }, imagens: { centro: 3, tema: 0 }, fluxo: { centro: -4, tema: -5 }, editor: { centro: 6, tema: 0 },
    whats: { centro: 5, tema: 0 }, sac: { centro: 1, tema: 0 },
    notas: { centro: -5, tema: -5 }, estoque: { centro: -8, tema: -5 }, reemissor: { centro: -3, tema: -5 }
  };

  /* ============================== 1. LUTHERIA ============================== */
  /* soma de modos que decaem (madeira, metal, sino). lista = [[frequência, volume, segundos até sumir], ...] */
  function modos(sr, dur, lista, ataque) {
    var n = Math.floor(sr * dur), o = new Float32Array(n), at = Math.max(1, Math.floor(sr * (ataque || .001)));
    lista.forEach(function (k) {
      if (k[0] > sr * .42) return;
      var w = TAU * k[0] / sr, r = Math.pow(10, -3 / (k[2] * sr)), c = 2 * r * Math.cos(w), q = r * r, y2 = 0, y1 = k[1] * r * Math.sin(w), y, i;
      var ate = Math.min(n, Math.floor(k[2] * sr * 1.2));
      if (n > 1) o[1] += y1;
      for (i = 2; i < ate; i++) { y = c * y1 - q * y2; o[i] += y; y2 = y1; y1 = y; }
    });
    for (var j = 0; j < at && j < n; j++) o[j] *= .5 - .5 * Math.cos(Math.PI * j / at);
    return o;
  }
  /* estouro de ruído filtrado, somado em cima (batida da baqueta, agulha, pano) */
  function ruido(o, sr, f0, q, vol, t60, semente, em) {
    var sorte = ORQ.sorteio(semente), w = TAU * f0 / sr, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
    var x1 = 0, x2 = 0, y1 = 0, y2 = 0, r = Math.pow(10, -3 / (t60 * sr)), e = vol, i0 = Math.floor((em || 0) * sr), ate = Math.min(o.length, i0 + Math.floor(t60 * 1.5 * sr));
    for (var i = i0; i < ate; i++) {
      var x = sorte() * 2 - 1, y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y;
      o[i] += y * e * Math.min(1, (i - i0) / (sr * .0006)); e *= r;
    }
    return o;
  }
  /* corda dedilhada (Karplus-Strong) com afinação exata: o passa-tudo cobre a fração de amostra que falta no laço */
  function corda(sr, f, k) {
    var w = TAU * f / sr, s = k.escuro, pd = Math.atan2(s * Math.sin(w), 1 - s + s * Math.cos(w)) / w;
    var mag = Math.sqrt((1 - s) * (1 - s) + s * s + 2 * s * (1 - s) * Math.cos(w)), g = Math.min(.99985, Math.pow(10, -3 / (f * k.t60)) / mag);
    var D = sr / f - pd, N = Math.max(2, Math.floor(D - .3)), d = D - N, C = Math.sin((1 - d) * w / 2) / Math.sin((1 + d) * w / 2);
    var sorte = ORQ.sorteio(k.semente || Math.round(f * 7)), e = new Float32Array(N), b = new Float32Array(N), n = Math.floor(sr * k.dur), o = new Float32Array(n), i, l1 = 0, l2 = 0, media = 0;
    for (i = 0; i < N * 2; i++) { l1 += k.brilho * (sorte() * 2 - 1 - l1); l2 += k.brilho * (l1 - l2); e[i % N] = l2; }
    var c = Math.max(1, Math.round(N * k.pos));
    for (i = 0; i < N; i++) { b[i] = e[i] - .95 * e[(i - c + N) % N]; media += b[i]; }
    for (i = 0; i < N; i++) b[i] -= media / N;
    var p = 0, u = 0, x1 = 0, y1 = 0, x, a, y;
    for (i = 0; i < n; i++) {
      x = b[p]; o[i] = x; a = g * ((1 - s) * x + s * u); u = x;
      y = C * (a - y1) + x1; x1 = a; y1 = y; b[p] = y; if (++p === N) p = 0;
    }
    return o;
  }
  function normaliza(o, sr, pico, solta) {
    var mx = 1e-6, i, n = o.length, s = Math.min(n, Math.floor(sr * (solta || .06)));
    for (i = 0; i < n; i++) mx = Math.max(mx, Math.abs(o[i]));
    var g = pico / mx;
    for (i = 0; i < n; i++) o[i] *= g;
    for (i = 0; i < s; i++) { var k = i / s; o[n - 1 - i] *= k * k * (3 - 2 * k); }
    o[0] = 0; return o;
  }
  function escuroDe(f) { return m.limita(.5 - (f - 160) / 2600, .14, .5); }

  var RECEITA = {
    /* harpa: dedo longe da ponte, ataque macio, cauda comprida */
    harpa: function (sr, f) {
      var o = corda(sr, f, { t60: m.limita(4.6 - f / 330, 1.7, 4.2), dur: m.limita(3.4 - f / 700, 1.7, 3), brilho: .42, pos: .42, escuro: escuroDe(f) });
      var c = modos(sr, .22, [[f, .10, .3], [196, .035, .12], [310, .025, .09]], .002);      /* a caixa de madeira responde um pouco */
      for (var i = 0; i < c.length; i++) o[i] += c[i];
      return normaliza(o, sr, .8);
    },
    /* fiscal: corda grave beliscada, seca */
    pinca: function (sr, f) {
      var o = corda(sr, f, { t60: m.limita(2.1 - f / 420, .8, 1.8), dur: 1.5, brilho: .30, pos: .17, escuro: .5 });
      ruido(o, sr, 420, 1.2, .10, .03, 41);
      return normaliza(o, sr, .8);
    },
    /* corda presa com a mão: a do agente que deu nó */
    abafada: function (sr, f) {
      var o = corda(sr, f, { t60: .17, dur: .5, brilho: .20, pos: .30, escuro: .5 });
      ruido(o, sr, 260, 1, .5, .05, 43);
      return normaliza(o, sr, .8);
    },
    /* a corda dourada da abertura: grave, longa, com a oitava cantando por cima */
    dourada: function (sr, f) {
      var o = corda(sr, f, { t60: 11, dur: 8, brilho: .34, pos: .28, escuro: .28, semente: 73 }), c = corda(sr, f * 2, { t60: 7, dur: 6, brilho: .22, pos: .46, escuro: .4, semente: 12 }), i;
      for (i = 0; i < c.length; i++) o[i] += c[i] * .30;
      c = modos(sr, 6, [[f, .16, 6], [f * 3, .012, 5], [f * 4.002, .010, 4]], .02);
      for (i = 0; i < c.length; i++) o[i] += c[i];
      return normaliza(o, sr, .85, 1.2);
    },
    /* marimba: barra de madeira afinada (1, 4, 10) e baqueta de lã */
    marimba: function (sr, f) {
      var t = m.limita(1.5 - f / 900, .55, 1.35);
      var o = modos(sr, Math.min(1.4, t * 1.05), [[f, 1, t], [f * 3.98, .20, t * .24], [f * 9.7, .05, .07], [f * 1.003, .12, t * .8]], .0022);
      ruido(o, sr, m.limita(f * 2.2, 500, 1700), 1.1, .30, .016, 7);
      return normaliza(o, sr, .8);
    },
    /* metalofone de baqueta macia: dois modos quase iguais batem devagar e dão vida */
    metal: function (sr, f) {
      var t = m.limita(3.4 - f / 700, 1.5, 2.8);
      return normaliza(modos(sr, Math.min(2.6, t), [[f, .8, t], [f + .7, .42, t * .9], [f * 2.0, .05, t * .5], [f * 4.01, .15, t * .22], [f * 6.8, .035, .16]], .004), sr, .8);
    },
    /* sino da aprovação: terça maior, cauda longa */
    sino: function (sr, f) {
      return normaliza(modos(sr, 4.2, [[f * .5, .34, 4.6], [f, .8, 4], [f * 1.002, .35, 3.7], [f * 1.26, .12, 2.6], [f * 1.5, .14, 2.4], [f * 2, .36, 2.3], [f * 2.52, .10, 1.4], [f * 3.01, .09, 1], [f * 4.1, .06, .6]], .003), sr, .8, .5);
    },
    /* baixo: som redondo + a oitava de cima, baixinho, para existir em caixa de celular */
    baixo: function (sr, f) {
      var gr = m.limita((f - 25) / 60, .45, .8), o = modos(sr, 1.7, [[f, gr, 1.6], [f * 2, .58, 1.3], [f * 3, .30, .85], [f * 4, .20, .6], [f * 5, .10, .4], [f * 6, .06, .28], [f * 7, .03, .2]], .007);
      ruido(o, sr, 700, .9, .10, .012, 19);
      for (var i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.15);
      return normaliza(o, sr, .8, .3);
    },
    /* estalo de madeira afinado: uma conferência */
    bloco: function (sr, f) {
      var o = modos(sr, .3, [[f, 1, .13], [f * 2.71, .34, .06], [f * 4.6, .12, .035]], .0006);
      return normaliza(ruido(o, sr, 2400, 1.4, .5, .010, 5), sr, .8);
    },
    /* máquina de costura: a agulha desce (tac) e sobe (tic) */
    tac: function (sr) {
      var o = modos(sr, .09, [[178, .42, .045], [355, .12, .03], [2310, .05, .035]], .001);
      ruido(o, sr, 3100, 1.5, 2.4, .030, 101); ruido(o, sr, 1350, 2, 1.2, .022, 102, .003);
      return normaliza(o, sr, .8, .02);
    },
    tic: function (sr) {
      var o = modos(sr, .06, [[262, .22, .03], [3320, .05, .03]], .001);
      ruido(o, sr, 4300, 1.8, 2, .020, 103); ruido(o, sr, 1900, 2, .7, .014, 104, .002);
      return normaliza(o, sr, .8, .02);
    },
    /* tesoura: o "contratempo" do tutti */
    tesoura: function (sr) {
      var o = new Float32Array(Math.floor(sr * .16));
      ruido(o, sr, 3600, 1.3, .5, .05, 111); ruido(o, sr, 5600, 2.5, .6, .035, 112, .034); ruido(o, sr, 1500, 1, .35, .04, 113, .034);
      return normaliza(o, sr, .8, .03);
    },
    bumbo: function (sr) {
      var n = Math.floor(sr * .42), o = new Float32Array(n), fase = 0;
      for (var i = 0; i < n; i++) { var t = i / sr, f = 46 + 74 * Math.exp(-t / .028); fase += TAU * f / sr; o[i] = (Math.sin(fase) + .16 * Math.sin(fase * 2)) * Math.exp(-t / .105) * Math.min(1, t / .002); }
      return normaliza(ruido(o, sr, 900, .8, .16, .012, 121), sr, .8, .08);
    },
    /* pancada surda: conferência que não passou, botão que afunda */
    surdo: function (sr) {
      var o = modos(sr, .34, [[92, 1, .20], [147, .4, .10], [231, .14, .06]], .003);
      return normaliza(ruido(o, sr, 340, .8, .5, .035, 131), sr, .8, .05);
    }
  };

  var guardadas = {};   /* amostras prontas, por taxa e nota */
  function novoBuffer(canais, n, sr) {
    try { return new AudioBuffer({ length: n, numberOfChannels: canais, sampleRate: sr }); }
    catch (e) { var X = window.OfflineAudioContext || window.webkitOfflineAudioContext; return new X(canais, 1, sr).createBuffer(canais, n, sr); }
  }
  function amostra(tipo, midi, sr) {
    var k = sr + tipo + (midi || 0); if (guardadas[k]) return guardadas[k];
    var o = RECEITA[tipo](sr, hz(midi || 60)), b = novoBuffer(1, o.length, sr); b.getChannelData(0).set(o);
    return (guardadas[k] = b);
  }
  /* sala: um ateliê grande de madeira e tecido. Primeiras reflexões e cauda que vai escurecendo */
  function sala(sr, dur) {
    var k = 'sala' + sr + dur; if (guardadas[k]) return guardadas[k];
    var n = Math.floor(sr * dur), b = novoBuffer(2, n, sr);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), sorte = ORQ.sorteio(900 + c), y = 0, z = 0, i, pre = Math.floor(sr * .016);
      for (i = pre; i < n; i++) {
        var t = (i - pre) / sr, a = .55 * Math.exp(-2.4 * t) + .06;
        y += a * (sorte() * 2 - 1 - y); z += .9 * (y - z);
        d[i] = z * Math.exp(-6.9 * t / dur) * Math.min(1, t / .02 + .25);
      }
      [[.011, .5], [.019, -.42], [.027, .34], [.037, -.28], [.049, .22]].forEach(function (r, j) { d[Math.floor(sr * (r[0] + (c ? .0023 : 0) * (j % 2 ? 1 : -1)))] += r[1] * .55; });
      for (i = 0; i < 1200; i++) d[n - 1 - i] *= i / 1200;
    }
    return (guardadas[k] = b);
  }

  /* ============================== 2. MOTOR ============================== */
  function criarMotor(ac, o) {
    var sr = ac.sampleRate, M = { ac: ac, max: (o && o.max) || 30 }, vozes = [];
    function ganho(v, para) { var g = ac.createGain(); g.gain.value = v; if (para) g.connect(para); return g; }
    function filtro(tipo, f, q, para, db) { var x = ac.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; if (db) x.gain.value = db; if (para) x.connect(para); return x; }
    function pan(v, para) { if (!ac.createStereoPanner) return ganho(1, para); var p = ac.createStereoPanner(); p.pan.value = v; p.connect(para); return p; }
    M.vai = function (param, v, t, tc) { param.setTargetAtTime(v, Math.max(0, t), tc); };

    /* ---- saída: soma → corte de sub → compressor suave → limitador → teto macio → alto-falante ---- */
    M.saida = ganho(o && o.aberto ? 1 : 0, ac.destination);
    var teto = ac.createWaveShaper(), curva = new Float32Array(2049), i;
    for (i = 0; i < 2049; i++) { var x = i / 1024 - 1, a = Math.abs(x); curva[i] = (a < .70 ? a : .70 + .16 * Math.tanh((a - .70) / .16)) * (x < 0 ? -1 : 1); }
    teto.curve = curva; teto.connect(M.saida);
    function dinamica(lim, joelho, razao, at, re, para) { var c = ac.createDynamicsCompressor(); c.threshold.value = lim; c.knee.value = joelho; c.ratio.value = razao; c.attack.value = at; c.release.value = re; c.connect(para); return c; }
    var limitador = dinamica(-5, 2, 20, .0015, .09, teto), empurra = ganho(1, limitador), cola = dinamica(-20, 12, 2.2, .018, .24, empurra);
    M.volume = empurra;
    var doce = filtro('highshelf', 3200, .7, cola, 2.5), lama = filtro('peaking', 260, .8, doce, -2), sub = filtro('highpass', 34, .7, lama);
    M.mesa = ganho(.72, sub);

    /* ---- sala ---- */
    var volta = ganho(.62, M.mesa), conv = null;
    try { conv = ac.createConvolver(); conv.buffer = sala(sr, o && o.leve ? 1.2 : 1.8); conv.connect(volta); } catch (e) { conv = null; }
    var paraSala = filtro('highpass', 240, .6, conv || ganho(0, volta));
    M.sala = ganho(1, paraSala);

    /* ---- naipes, tema, cama, baixo, percussão ---- */
    M.agentes = ganho(1, M.mesa); M.agentesSala = ganho(1, M.sala);
    M.canais = ORQ.agentes.map(function (a) {
      var n = NAIPE[a.naipe], p = pan(m.limita(a.lugar.x / 4.55 * .85, -.85, .85), M.agentes), e = ganho(n.envio, M.agentesSala), c = ganho(1, p); p.connect(e);
      return c;
    });
    M.fundo = ganho(1, M.mesa);                                   /* baixo + percussão + cama: baixa junto no solo */
    M.baixo = ganho(1, M.fundo); M.perc = ganho(1, M.fundo);
    var percSala = ganho(.07, M.sala); M.perc.connect(percSala);
    M.cama = filtro('lowpass', 700, .4, M.fundo); var camaSala = ganho(.40, M.sala); M.cama.connect(camaSala);
    var esq = pan(-.62, M.cama), dir = pan(.62, M.cama);

    /* ---- uma voz ---- o = { g, brilho 0..1, canal, pan, de, para, viagem, envio, bus, dur, corte } */
    M.toca = function (tipo, midi, t, o) {
      var s = ac.createBufferSource(), g = ac.createGain(), ultimo = g, dest, b = amostra(tipo, midi, sr), v = Math.max(.0001, o.g);
      t = Math.max(t, ac.currentTime + .002); s.buffer = b;
      if (M.diario) M.diario.push([tipo, midi, t, o.g, o.canal === undefined ? -1 : o.canal, o.dur || 0]);
      if (o.brilho !== undefined && o.brilho < 1) { var f = filtro('lowpass', Math.min(sr * .45, 900 * Math.pow(12, m.limita(o.brilho, 0, 1))), .3); s.connect(f); f.connect(g); } else s.connect(g);
      if (o.canal !== undefined) dest = M.canais[o.canal]; else dest = o.bus || M.mesa;
      if (o.pan !== undefined || o.de !== undefined) {
        var p = pan(o.de !== undefined ? o.de : o.pan, dest);
        if (o.de !== undefined && p.pan) { p.pan.setValueAtTime(o.de, t); p.pan.linearRampToValueAtTime(o.para, t + (o.viagem || .5)); }
        g.connect(p); ultimo = p;
      } else g.connect(dest);
      if (o.envio) ultimo.connect(ganho(o.envio, M.sala));
      var dur = b.duration;
      g.gain.setValueAtTime(v, t); s.start(t);
      if (o.dur && o.dur < dur) { g.gain.setTargetAtTime(0, t + o.dur, o.solta || .07); dur = Math.min(dur, o.dur + (o.solta || .07) * 7); s.stop(t + dur); }
      var z = { s: s, g: g, v: v, t: t, fim: t + dur, canal: o.canal === undefined ? -1 : o.canal };
      var r = Math.max(M.ref || 0, ac.currentTime); limpa(r); vozes.push(z); if (vozes.length > M.max) rouba(r);
      return z;
    };
    function limpa(t) { for (var i = vozes.length - 1; i >= 0; i--) if (vozes[i].fim < t) vozes.splice(i, 1); }
    function cala(z, t, tc) { if (z.fim <= t) return; t = Math.max(t, z.t + .004); z.g.gain.setTargetAtTime(0, t, tc); try { z.s.stop(t + tc * 8); } catch (e) {} z.fim = t; }
    /* vozes demais: sai a mais fraca, contando quanto já decaiu */
    function rouba(t) { var pior = null, pv = 1e9; vozes.forEach(function (z) { var k = z.v * Math.exp(-(t - z.t) * 2.2); if (z.t < t - .05 && k < pv) { pv = k; pior = z; } }); if (pior) { cala(pior, t, .03); vozes.splice(vozes.indexOf(pior), 1); } }
    M.abafa = function (canal, t, tc) { vozes.forEach(function (z) { if (canal === null || z.canal === canal) cala(z, t, tc || .03); }); };

    /* ---- cama: quatro notas, duas ondas por nota, uma para cada lado ---- */
    var onda = null, atual = null;
    try { var re = new Float32Array(14), im = new Float32Array(14); for (i = 1; i < 14; i++) im[i] = Math.pow(i, -1.55) * (i % 2 ? 1 : .72); onda = ac.createPeriodicWave(re, im); } catch (e) {}
    M.acorde = function (notas, t, k) {
      k = k || {}; var at = k.ataque || .55, vol = (k.g || 1) * .0135;
      if (atual) { var v = atual; v.g.forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, k.troca || .38); }); v.osc.forEach(function (x) { try { x.stop(t + (k.troca || .38) * 7); } catch (e) {} }); atual = null; }
      if (!notas) return;
      var gE = ganho(0, esq), gD = ganho(0, dir), osc = [];
      [gE, gD].forEach(function (g) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(vol, t, at); });
      notas.forEach(function (n, j) {
        [-1, 1].forEach(function (l) {
          if (M.leve && (j + (l > 0 ? 1 : 0)) % 2) return;                 /* aparelho fraco: metade das ondas, alternando os lados */
          var x = ac.createOscillator(); if (onda) x.setPeriodicWave(onda); else x.type = 'triangle';
          x.frequency.value = hz(n); x.detune.value = l * (3.2 + j * .9); x.connect(l < 0 ? gE : gD); x.start(t); osc.push(x);
        });
      });
      atual = { g: [gE, gD], osc: osc };
    };

    /* ---- sopro: ruído que abre (a inspiração antes do tutti, o pano virando) ---- */
    var chiado = null;
    M.sopro = function (t, dur, f0, f1, vol, corte) {
      if (dur < .08) return;
      if (!chiado) { chiado = novoBuffer(2, sr, sr); for (var c = 0; c < 2; c++) { var d = chiado.getChannelData(c), so = ORQ.sorteio(500 + c); for (var i = 0; i < sr; i++) d[i] = so() * 2 - 1; } }
      var s = ac.createBufferSource(), f = filtro('bandpass', f0, .7), g = ganho(0, M.mesa); s.buffer = chiado; s.loop = true; s.connect(f); f.connect(g); g.connect(ganho(.25, M.sala));
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .92); g.gain.setTargetAtTime(0, t + dur * .92, corte || .02);
      s.start(t); s.stop(t + dur + .4);
    };
    return M;
  }

  /* ============================== 3. COMPOSITOR ============================== */
  /* motivo de acompanhamento de cada agente: passeio curto e com regra, sorteado uma vez só (sempre o mesmo) */
  function motivo(i) {
    var s = ORQ.sorteio(4100 + i * 97), l = [], v = 0, sobe = i % 2 ? -1 : 1;
    for (var k = 0; k < 16; k++) {
      l.push(v); var x = s();
      if (x < .70) v += (s() < .68 ? sobe : -sobe); else if (x >= .90) v += 2 * (s() < .5 ? sobe : -sobe);
      if (v > 3) { v = 2; sobe = -1; } if (v < -3) { v = -2; sobe = 1; }
      if (k === 7) sobe = -sobe;            /* sobe na primeira metade, volta na segunda */
      if (k >= 13) v = Math.round(v / 2);   /* e chega em casa no fim */
    }
    return l;
  }
  var MOTIVO = ORQ.agentes.map(function (a, i) { return motivo(i); });
  /* pêndulo do relógio: o Vigia de prazos faz tique-taque */
  MOTIVO[ORQ.indice.prazos] = [0, 0, -2, 0, 0, 0, -2, 0, 0, 0, -2, 0, 0, 0, -2, 0];

  /* o dedo da pessoa: da esquerda para a direita, os 12 fios sobem a escala, como numa harpa */
  var DEDO = [];
  ORQ.agentes.slice().sort(function (a, b) { return a.lugar.x - b.lugar.x; }).forEach(function (a, k) { DEDO[a.i] = nota(k - 2); });

  function noAcorde(g, ac) {   /* o grau do acorde mais perto deste */
    for (var d = 0; d < 5; d++) { if (ac.graus.indexOf((((g - d) % 5) + 5) % 5) >= 0) return g - d; if (ac.graus.indexOf((((g + d) % 5) + 5) % 5) >= 0) return g + d; }
    return g;
  }
  function lado(x) { return typeof x === 'number' ? m.limita(ORQ.agentes[x].lugar.x / 4.55 * .85, -.85, .85) : x === 'fora' ? .85 : 0; }

  function criarCompositor() {
    var S = {
      M: null,                /* motor; null = só acompanha o estado (som desligado) */
      base: 0, zero: 0, ritmo: 1, ante: 0,   /* tempo do áudio = base + (batida * B - zero) * ritmo + ante */
      n: 0, energia: 0, livre: [], preso: [], nos: 0, esperas: 0,
      fase: '', naipe: -1, inicio: 0, temaDe: 0, forca: {}, temaForca: {},
      solista: -1, desdeSolo: 0, recebeu: -1, solo: -1, plano: [], fechada: false, quietoAte: -1, acabando: 0, aberturaEm: -99, soouAbertura: false, casa: ''
    };
    ORQ.agentes.forEach(function (a, i) { S.livre[i] = -1; S.preso[i] = false; });

    function tempo(b) { return S.base + (b * B - S.zero) * S.ritmo; }
    function quando(b) { return Math.max(S.M.ac.currentTime + .003, tempo(b) + S.ante); }
    /* encaixa na grade; se o evento só passou um pouquinho da linha, vale a própria linha */
    function grade(b, div) { return Math.ceil((b - .09) / div) * div; }
    function ativo(i, b) { return !S.preso[i] && S.livre[i] > b; }
    function quantos(b) { var n = 0; for (var i = 0; i < 12; i++) if (ativo(i, b)) n++; return n; }
    function modo() { return S.fase === 'prepara' ? 'mudo' : S.nos > 0 ? 'no' : S.esperas > 0 ? 'espera' : 'ciclo'; }
    function nomeAcorde(barra) {
      var q = modo(); if (q === 'no') return 'SUS'; if (q === 'espera') return 'LUZ';
      return S.forca[barra] || CICLO[(((barra - S.inicio) % 4) + 4) % 4];
    }
    function compassoTema(barra) { return S.temaForca[barra] !== undefined ? S.temaForca[barra] : (((barra - S.temaDe) % 16) + 16) % 16; }
    function barraDe(b) { return Math.floor(b / 4 + .02); }
    function humano(i, n) { var x = Math.sin((i * 12.99 + n * 78.23)) * 43758.545; return x - Math.floor(x); }   /* pequenas diferenças, sempre as mesmas */

    /* ---------- cama ---------- */
    function ajustaCama(t, rapido) {
      if (!S.M) return;
      var q = modo(), e = S.energia, f = q === 'mudo' ? 180 : q === 'no' ? 300 : q === 'espera' ? 1900 : S.fase === 'apice' ? 2900 : S.fase === 'fim' ? 1700 : 460 + 1500 * e;
      S.M.vai(S.M.cama.frequency, f, t, rapido || .5);
    }
    function cama(nome, t, k) {
      if (!S.M) return; S.casa = nome;
      if (S.fechada) { S.M.acorde(null, t); return; }
      k = k || {}; if (k.g === undefined) k.g = S.fase === 'apice' ? 1.25 : S.fase === 'cheio' ? 1.12 : nome === 'SUS' ? 1.35 : nome === 'LUZ' ? .95 : 1;
      S.M.acorde(nome ? ACORDE[nome].cama : null, t, k); ajustaCama(t, k.filtro);
    }
    S.retomaCama = function (b) { cama(modo() === 'mudo' ? null : nomeAcorde(barraDe(b)), quando(b), { ataque: .8 }); };

    /* ---------- toque de um agente ---------- */
    function toca(i, g, t, vol, brilho, extra) {
      var a = ORQ.agentes[i], n = NAIPE[a.naipe], o = { g: n.vol * vol, canal: i, brilho: brilho === undefined ? .8 : brilho };
      if (extra) for (var k in extra) o[k] = extra[k];
      return S.M.toca(o.inst || n.inst, nota(g), t, o);
    }

    /* acorde dedilhado em harpa. notas em graus */
    function dedilha(graus, t, passo, vol, k) {
      k = k || {}; graus.forEach(function (g, j) {
        S.M.toca(k.inst || 'harpa', nota(g), t + j * passo, { g: vol * (.72 + .28 * j / graus.length), pan: m.mistura(k.de === undefined ? -.45 : k.de, k.para === undefined ? .45 : k.para, j / Math.max(1, graus.length - 1)), envio: .34, brilho: k.brilho || .85 });
      });
    }

    /* ---------- quem leva a melodia ---------- */
    function escolheSolista(b) {
      var i, melhor = -1, nota0 = -1e9;
      for (i = 0; i < 12; i++) {
        if (!ativo(i, b)) continue;
        var v = (i === S.recebeu ? 50 : 0) + (i === S.solo ? 500 : 0) - (i === S.solista ? 20 : 0) + ((i * 5 + barraDe(b)) % 12) * .5 + S.livre[i] - b;
        if (v > nota0) { nota0 = v; melhor = i; }
      }
      if (melhor >= 0) { S.solista = melhor; S.desdeSolo = barraDe(b); } S.recebeu = -1;
    }
    /* quem acompanha neste pulso: no máximo quatro, em rodízio, para doze tocando continuarem claros */
    function planeja(n, b) {
      var l = [], i, r = Math.floor(n / 4), teto = S.fase === 'apice' || S.fase === 'cheio' ? 3 : modo() === 'no' ? 3 : 4; S.plano = [];
      for (i = 0; i < 12; i++) if (i !== S.solista && ativo(i, b) && ORQ.agentes[i].ritmo[n % 16] !== '.') l.push(i);
      l.sort(function (x, y) { return ((x * 7 + r * 5) % 12) - ((y * 7 + r * 5) % 12); });
      l.slice(0, teto).forEach(function (x, k) { S.plano[x] = k; });
    }

    /* ---------- a cada colcheia ---------- */
    function pulso(d) {
      var n = d.n, b = n / 2, p = n % 8, barra = Math.floor(n / 8), q = modo(), M = S.M, k = quantos(b + .02); S.n = n;
      var alvo = S.fase === 'naipes' ? .36 + .13 * S.naipe : S.fase === 'cheio' ? .86 : S.fase === 'apice' ? 1 : S.fase === 'prepara' || S.fase === 'fim' ? 0 : k ? Math.min(.62, .16 + .065 * k) : 0;
      if (q === 'no') alvo = Math.min(alvo, .2);
      S.energia += (alvo - S.energia) * (S.fase === 'cheio' || S.fase === 'apice' ? .5 : .22);
      if (S.fase === 'fim' && b >= S.quietoAte) { S.fase = ''; S.inicio = barra; S.temaDe = barra; }
      if (p === 0 || S.solista < 0 || !ativo(S.solista, b)) { if (p === 0 && (barra - S.desdeSolo >= 2 || S.recebeu >= 0) || !ativo(S.solista, b)) escolheSolista(b); }
      planeja(n, b);
      if (!M) return;
      var t = quando(b), e = S.energia, nome = nomeAcorde(barra), A = ACORDE[nome];
      if (S.fase === 'fim' || S.acabando) return;
      if (p === 0 && q !== 'mudo') cama(nome, t);
      else if (p === 4) ajustaCama(t);
      if (q === 'mudo') return;

      /* a pergunta que fica no ar durante o nó: um harmônico só, devagar */
      if (q === 'no') { if (p === 0) M.toca('metal', barra % 2 ? 71 : 76, t, { g: .085, pan: barra % 2 ? -.2 : .2, envio: .5, brilho: .55 }); return; }
      if (q === 'espera') {
        if (p === 0) { M.toca('metal', 88, t, { g: .07, pan: .25, envio: .6, brilho: .9 }); M.toca('baixo', 45, t, { g: .16, bus: M.baixo, dur: 1.4, solta: .3, brilho: .4 }); }
        if (p === 3) M.toca('metal', 83, t, { g: .05, pan: -.25, envio: .6, brilho: .9 }); if (p === 6) M.toca('metal', 81, t, { g: .045, pan: 0, envio: .6, brilho: .9 });
        if (p % 2 === 0) M.toca('tic', 0, t, { g: .035, bus: M.perc, pan: -.1 });
        return;
      }

      /* baixo */
      var tu = S.fase === 'naipes' ? S.naipe : S.fase ? 9 : 5, gb = .17 + .10 * e;
      function bx(nt, em, g, dur) { M.toca('baixo', nt, quando(b + em), { g: gb * g, bus: M.baixo, dur: dur, solta: .08, brilho: .5 + .3 * e }); }
      if (k && tu >= 1) {
        if (tu >= 3 && e > .40) {   /* 3 + 3 + 2: o balanço */
          if (p === 0) bx(A.raiz, 0, 1, .42); if (p === 1) bx(A.raiz, .25, .62, .3); if (p === 3) bx(A.quinta, 0, .72, .26);
          if (p === 4) bx(A.raiz, 0, .9, .42); if (p === 5) bx(A.quinta, .25, .62, .3); if (p === 7) bx(A.raiz + 12, 0, .66, .24);
        } else { if (p === 0) bx(A.raiz, 0, 1, 1.1); if (p === 5 && e > .2) bx(A.quinta, 0, .6, .5); if (p === 7 && e > .3) bx(A.raiz, 0, .5, .25); }
      } else if (p === 0 && k) bx(A.raiz, 0, .7, 1.6);

      /* máquina de costura */
      if (k && tu >= 1) {
        var gp = .07 + .15 * e, ac = [1, .5, .78, .55, .92, .5, .8, .62][p];
        M.toca('tac', 0, t, { g: gp * ac, bus: M.perc, pan: -.12 });
        if (e > .36) M.toca('tic', 0, quando(b + .25), { g: gp * .42 * (p % 2 ? 1 : .7), bus: M.perc, pan: .16 });
      }

      /* tutti cheio: bumbo de pano, tesoura no contratempo e o tema completo */
      if (S.fase === 'cheio' || S.fase === 'apice') {
        var ap = S.fase === 'apice', tb = compassoTema(barra), g = TEMA[tb][p], ant = p ? TEMA[tb][p - 1] : -99;
        if (p === 0 || p === 4) M.toca('bumbo', 0, t, { g: ap ? .34 : .26, bus: M.perc });
        if (ap && p === 3) M.toca('bumbo', 0, quando(b), { g: .20, bus: M.perc }); if (ap && p === 7) M.toca('bumbo', 0, quando(b + .25), { g: .17, bus: M.perc });
        if (p === 2 || p === 6) M.toca('tesoura', 0, t, { g: ap ? .085 : .06, bus: M.perc, pan: .1 });
        if (g !== ant) {
          var f = (p === 0 ? 1 : p % 2 ? .82 : .92) * (ap ? 1 : .8);
          M.toca('harpa', nota(g), t, { g: .50 * f, pan: -.08, envio: .30, brilho: .95 });
          M.toca('metal', nota(g + 5), t + .006, { g: .15 * f, pan: .22, envio: .36, brilho: .9 });
          if (ap) M.toca('marimba', nota(noAcorde(g - 2, A)), t + .010, { g: .30 * f, pan: -.3, envio: .2, brilho: .8 });
        }
        if (ap && p % 2 === 0) M.toca('harpa', nota(noAcorde([-5, -3, -2, 0][p / 2], A)), t + .012, { g: .17, pan: .38, envio: .3, brilho: .5 });
      }
    }

    /* ---------- um agente tocou ---------- */
    function tocou(d, b) {
      var i = d.agente, M = S.M; if (!M || i === undefined) return;
      if (d.dedo) {   /* a pessoa: na hora, sem grade, brilho pela força */
        var f = m.limita(d.forca || .7, .2, 1);
        M.toca('harpa', DEDO[i], quando(b) - S.ante, { g: .34 + .34 * f, canal: i, brilho: .42 + .56 * f });
        return;
      }
      if (d.entrada) { M.toca(NAIPE[ORQ.agentes[i].naipe].inst, nota(noAcorde(d.n - 3, ACORDE.D)), quando(grade(b, .25)), { g: .34, canal: i, brilho: .8 }); return; }   /* abertura: cada um que chega é uma nota da escada */
      if (S.fase === 'prepara' || S.fase === 'fim' || S.preso[i]) return;
      var n = d.n, p = n % 8, bg = n / 2, barra = Math.floor(n / 8), A = ACORDE[nomeAcorde(barra)], t = quando(bg) + humano(i, n) * .010, q = modo();
      var acento = (d.forca || .7) >= .95 ? 1.18 : 1, forca = (q === 'no' ? .62 : 1) * (d.forca && d.forca < .69 && q !== 'no' ? .5 + d.forca * .7 : 1) * (.92 + .16 * humano(n, i + 3)) * acento;
      if (S.acabando) { forca *= Math.max(0, 1 - (bg - S.acabando) / 3) * .5; if (forca < .05) return; }
      var v = VOZ[ORQ.agentes[i].id], temaFora = S.fase === 'cheio' || S.fase === 'apice';
      if (i === S.solista && q === 'ciclo' && !temaFora && !S.acabando) {   /* a melodia está com ele */
        var g = TEMA[compassoTema(barra)][p] + v.tema;
        toca(i, g, t, 1.02 * forca, .92);
        if (ORQ.agentes[i].naipe === 'fiscal') M.toca('harpa', nota(g + 5), t + .004, { g: .13 * forca, canal: i, brilho: .6 });   /* melodia grave ganha uma sombra em cima */
        return;
      }
      var k = S.plano[i]; if (k === undefined) { if (i !== S.solista) return; k = 1; }
      var gr = v.centro + MOTIVO[i][n % 16]; if (p % 2 === 0 || q !== 'ciclo') gr = noAcorde(gr, A);
      if (temaFora) { var gt = TEMA[compassoTema(barra)][p], sobe = ORQ.agentes[i].naipe === 'rotina' ? 5 : -5; if (Math.abs(gr - gt) < 3) gr += sobe; }   /* deixa a faixa da melodia livre */
      toca(i, gr, t, [.52, .42, .34, .27][k] * forca * (temaFora ? .72 : 1), .55 + .2 * S.energia);
      if (ORQ.agentes[i].naipe === 'fiscal' && acento > 1 && q === 'ciclo') M.toca('bloco', 78, t, { g: .035, canal: i, brilho: .7 });
    }

    /* ---------- os outros eventos ---------- */
    var E = {
      pulso: pulso, nota: tocou,
      etapa: function (d) { S.livre[d.agente] = d.b + S.desl + d.dur + .12; S.preso[d.agente] = false; },
      descansa: function (d) { S.livre[d.agente] = -1; },
      solo: function (d, b) {
        S.solo = d.agente; if (d.agente >= 0) { S.recebeu = d.agente; }
        if (!S.M) return; var t = quando(b), s = d.agente >= 0;
        S.M.canais.forEach(function (c, i) { S.M.vai(c.gain, !s ? 1 : i === d.agente ? 1.25 : .2, t, .12); }); S.M.vai(S.M.fundo.gain, s ? .55 : 1, t, .2);
      },

      entrega: function (d, b) {
        if (typeof d.para === 'number') S.recebeu = d.para;       /* quem recebe o trabalho recebe a melodia no próximo compasso */
        if (!S.M || modo() === 'mudo' || S.fase === 'fim' || S.acabando) return;
        var b0 = grade(b, .25), b1 = grade(b0 + (d.dur || 1.5), .25), A = ACORDE[nomeAcorde(barraDe(b0))], A1 = ACORDE[nomeAcorde(barraDe(b1))];
        var v = (d.fundo ? .6 : 1) * (S.fase ? .42 : 1) * (S.nos ? .5 : 1), g0 = noAcorde(3, A), g1 = noAcorde(g0 + 2, A1); if (g1 <= g0) g1 = noAcorde(g0 + 3, A1);
        var a = lado(d.de), c = lado(d.para), i0 = typeof d.de === 'number' ? NAIPE[ORQ.agentes[d.de].naipe].inst : 'harpa', i1 = typeof d.para === 'number' ? NAIPE[ORQ.agentes[d.para].naipe].inst : 'harpa';
        if (d.de === 'fora') a = c >= 0 ? .85 : -.85; if (i0 === 'pinca') i0 = 'harpa'; if (i1 === 'pinca') i1 = 'harpa';
        S.M.toca(i0, nota(g0), quando(b0), { g: .20 * v, de: a, para: c, viagem: (b1 - b0) * B, envio: d.de === 'fora' ? .6 : .32, brilho: .8 });
        S.M.toca(i1, nota(g1), quando(b1), { g: .25 * v, pan: c, envio: .34, brilho: .9 });
      },
      confere: function (d, b) {
        if (!S.M) return; var t = quando(grade(b, .25)), i = d.agente, f = d.fundo ? .6 : 1;
        if (!d.ok) { S.M.toca('surdo', 0, t, { g: .30 * f, canal: i, brilho: .5 }); return; }    /* o som esperado não vem: só um toque abafado */
        S.M.toca('bloco', nota(4 + (d.n || 1)), t, { g: .26 * f, canal: i });
        S.M.toca('harpa', nota(4 + (d.n || 1)), t + .004, { g: .08 * f, canal: i, brilho: .7 });
        if (d.n && d.n === d.total) S.M.toca('metal', nota(10), t + .02, { g: .13 * f, canal: i, brilho: 1 });
      },

      no: function (d, b) {
        S.nos++; S.preso[d.agente] = true; if (S.solista === d.agente) S.solista = -1;
        if (!S.M) return; var M = S.M, t = quando(b), i = d.agente, bb = grade(b, .25);
        M.abafa(i, t, .022);                                                                    /* a mão fecha a corda dele */
        M.toca('abafada', nota(noAcorde(VOZ[ORQ.agentes[i].id].centro > 0 ? 0 : -4, ACORDE.SUS)), t + .01, { g: .52, canal: i }); M.toca('surdo', 0, t + .01, { g: .34, canal: i, brilho: .6 });
        [0, .30, .68, 1.18, 1.86].forEach(function (x, k) { M.toca(k % 2 ? 'tic' : 'tac', 0, quando(bb + x + .25), { g: .085 * Math.pow(.66, k), bus: M.mesa, pan: -.12, envio: .1, brilho: 1 - k * .16 }); });   /* a máquina perde força e para */
        M.vai(M.baixo.gain, 0, t, .10); M.vai(M.perc.gain, 0, t, .05); M.vai(M.agentes.gain, .62, t, .3); M.vai(M.agentesSala.gain, .85, t, .3);
        cama('SUS', t + .02, { ataque: .7, troca: .30, filtro: .28 });
      },
      desatado: function (d, b) {
        S.nos = Math.max(0, S.nos - 1); S.preso[d.agente] = false; S.livre[d.agente] = -1;
        var bb = grade(b, .25), barra = barraDe(bb);
        if (!S.nos) { S.forca[barra] = 'D'; S.inicio = barra + (bb % 4 < 2 ? 0 : 1); S.temaDe = barra + 1; }
        if (d.sim) S.recebeu = d.agente;
        if (!S.M) return; var M = S.M, t = quando(bb);
        if (S.nos) { dedilha([0, 2, 3, 5], t, .06, .24); return; }
        M.vai(M.baixo.gain, 1, t, .05); M.vai(M.perc.gain, 1, t, .12); M.vai(M.agentes.gain, 1, t, .25); M.vai(M.agentesSala.gain, 1, t, .25);
        if (modo() === 'mudo') return;
        if (d.sim) {
          cama('D', t, { ataque: .16, troca: .14, g: 1.35, filtro: .10 }); M.vai(M.cama.frequency, 2400, t, .12); M.vai(M.cama.frequency, 460 + 1500 * S.energia, t + 1.6, .8);
          dedilha([-5, -2, 0, 2, 3, 5, 7, 8, 10], t, .058, .40, { de: lado(d.agente), para: -lado(d.agente) * .8, brilho: .95 });
          M.toca('baixo', 38, t, { g: .34, bus: M.mesa, dur: 1.5, solta: .3, brilho: .7 }); M.toca('sino', 74, t + .50, { g: .13, pan: 0, envio: .5, brilho: .8 });
          [0, .5, .85, 1.1, 1.3, 1.5].forEach(function (x, k) { M.toca(k % 2 ? 'tic' : 'tac', 0, quando(bb + x), { g: .02 + .012 * k, bus: M.mesa, pan: -.12, envio: .06 }); });   /* a máquina pega de novo */
        } else { cama('D', t, { ataque: .5, troca: .4 }); if (d.por === 'voce') dedilha([3, 2, 0], t, .16, .22, { brilho: .5 }); }
      },

      aprovacao: function (d, b) {
        if (!d.aberta) return;                               /* o fechamento já veio em 'aprovado' */
        S.esperas++; S.preso[d.agente] = true; if (S.solista === d.agente) S.solista = -1;
        if (!S.M) return; var M = S.M, t = quando(grade(b, .25));
        cama(S.nos ? 'SUS' : 'LUZ', t, { ataque: .45, troca: .35, filtro: .35 }); M.vai(M.agentes.gain, .74, t, .4);
        dedilha([6, 8, 9, 11], t, .11, .15, { inst: 'metal', de: -.3, para: .3, brilho: .95 }); M.toca('harpa', 64, t, { g: .26, pan: 0, envio: .4, brilho: .6 });
      },
      aprovado: function (d, b) {
        S.esperas = Math.max(0, S.esperas - 1); S.preso[d.agente] = false; S.livre[d.agente] = -1;
        var bb = grade(b, .25), barra = barraDe(bb);
        if (!S.esperas && !S.nos) { S.forca[barra] = 'D'; S.inicio = barra + (bb % 4 < 2 ? 0 : 1); S.temaDe = barra + 1; }
        if (d.sim) S.recebeu = d.agente;
        if (!S.M) return; var M = S.M, t = quando(bb);
        if (!S.esperas && !S.nos) M.vai(M.agentes.gain, 1, t, .2);
        if (modo() === 'mudo') return;
        if (d.sim) {
          M.toca('surdo', 0, quando(b) - S.ante * .5, { g: .55, bus: M.mesa });               /* o botão afunda */
          if (!S.nos) { cama('D', t, { ataque: .12, troca: .12, g: 1.35, filtro: .08 }); M.vai(M.cama.frequency, 2600, t, .10); M.vai(M.cama.frequency, 460 + 1500 * S.energia, t + 1.8, .8); }
          dedilha([-5, -2, 0, 2, 3, 5], t, .035, .50, { brilho: 1 });                         /* ré, lá, ré, fá#, lá, ré */
          M.toca('sino', 74, t + .10, { g: .27, pan: 0, envio: .5 }); M.toca('sino', 81, t + .30, { g: .09, pan: .2, envio: .6 }); M.toca('baixo', 38, t, { g: .36, bus: M.mesa, dur: 1.5, solta: .3, brilho: .7 });
        } else { cama('D', t, { ataque: .5, troca: .4 }); if (d.por === 'voce') { M.toca('surdo', 0, t, { g: .3, bus: M.mesa }); dedilha([3, 2, 0], t + .05, .16, .22, { brilho: .5 }); } }
      },

      relogio: function (d, b) {
        if (!S.M || modo() === 'mudo') return; var bb = grade(b, .25), f = (d.fundo ? .55 : 1) * (S.nos ? .5 : 1);
        S.M.toca('sino', 78, quando(bb), { g: .15 * f, pan: lado(d.agente), envio: .45, brilho: .8 }); S.M.toca('sino', 74, quando(bb + 1), { g: .17 * f, pan: lado(d.agente), envio: .45, brilho: .8 });
      },
      missao: function (d, b) {
        if (!S.M || d.fase !== 'termina' || !d.texto || d.fundo || d.id === 'tutti' || S.acabando) return;
        dedilha([3, 5, 7], quando(grade(b, .25)), B / 4, .17, { inst: 'metal', de: -.2, para: .2 });      /* pronto: três notas subindo */
      },
      estudio: function (d, b) {
        if (!S.M) return; var bb = grade(b, .25), i;
        if (d.fase === 'sai') for (i = 0; i < 12; i++) S.M.toca('harpa', nota(i - 2), quando(bb + i * .25), { g: .20, pan: -.7 + 1.4 * i / 11, envio: .4, brilho: .7 });
        else if (d.fase === 'volta') for (i = 0; i < 12; i++) S.M.toca('metal', nota(9 - i), quando(bb + i * .25), { g: .11, pan: .7 - 1.4 * i / 11, envio: .4 });
        else if (d.fase === 'borda') for (i = 0; i < 32; i++) S.M.toca(i % 2 ? 'tic' : 'tac', 0, quando(bb + i * .25), { g: .05 * Math.sin(Math.PI * (i + 1) / 33), bus: S.M.perc, pan: -.4 + .8 * i / 31 });
        else if (d.fase === 'fim') dedilha([0, 2, 3, 5, 7], quando(bb), .07, .26);
      },

      tutti: function (d, b) {
        var M = S.M, bb = Math.round(b * 4) / 4, barra = Math.ceil(b / 4 - .02), t;
        if (d.fase === 'prepara') {
          S.fase = 'prepara'; S.solista = -1; S.nos = S.esperas = 0; for (var i = 0; i < 12; i++) { S.livre[i] = -1; S.preso[i] = false; }
          if (!M) return; t = quando(b); var falta = Math.ceil(b / 4 - 1e-6) * 4 - b;
          M.abafa(null, t, .07); cama(null, t, { troca: .10 }); M.vai(M.baixo.gain, 0, t, .04); M.vai(M.perc.gain, 0, t, .03);
          var dur = Math.min(falta, 1.75) * B; M.sopro(quando(b + falta) - dur, dur - .03, 380, 2600, .11);             /* a orquestra inspira */
          M.vai(M.baixo.gain, 1, quando(b + falta) - .03, .005); M.vai(M.perc.gain, 1, quando(b + falta) - .03, .005); M.vai(M.agentes.gain, 1, t, .1); M.vai(M.agentesSala.gain, 1, t, .1);
        } else if (d.fase === 'naipe') {
          barra = barraDe(b); if (d.n === 0) { S.inicio = barra; S.temaDe = barra; } S.fase = 'naipes'; S.naipe = d.n; S.recebeu = -1; S.solista = -1; S.energia = Math.max(S.energia, .30 + .12 * d.n);
          if (!M) return; t = quando(barra * 4); var A = ACORDE[nomeAcorde(barra)], n = ORQ.naipes[d.n].id, inst = NAIPE[n].inst, c = { rotina: 5, criacao: 0, atendimento: 0, fiscal: -8 }[n];
          var l = [0, 2, 4].map(function (x) { return noAcorde(c + x, A); }); if (n === 'atendimento') l = [-3, -1, 1, 3, 5, 7].map(function (x) { return noAcorde(x, A); });
          l = l.filter(function (x, j) { return l.indexOf(x) === j; });
          var x0 = lado(ORQ.agentes.filter(function (a) { return a.naipe === n; })[0].i);
          dedilha(l, t, n === 'atendimento' ? .045 : .016, { rotina: .20, criacao: .34, atendimento: .32, fiscal: .40 }[n], { inst: inst, de: x0 - .1, para: x0 + .15, brilho: .95 });
          if (n === 'fiscal') M.toca('bumbo', 0, t, { g: .30, bus: M.perc });
        } else if (d.fase === 'cheio') {
          barra = barraDe(b); S.fase = 'cheio'; S.forca[barra] = 'D'; S.forca[barra + 1] = 'G'; S.forca[barra + 2] = 'A'; S.temaForca[barra] = 0; S.temaForca[barra + 1] = 2; S.temaForca[barra + 2] = 3;
          if (!M) return; t = quando(barra * 4); M.toca('sino', 74, t, { g: .15, pan: 0, envio: .5 }); M.sopro(quando(barra * 4 + 4), 4 * B - .05, 500, 5200, .035, .05);
        } else if (d.fase === 'apice') {
          /* o motor termina 16 batidas depois da próxima barra: ali cabe a resposta do tema, inteira. Antes, um compasso de preparação */
          barra = d.ja ? barraDe(b) : Math.ceil((b - .001) / 4); S.fase = 'apice'; S.inicio = barra; S.temaDe = barra - 4; if (!d.ja) { if (!S.forca[barra - 1] || S.forca[barra - 1] !== 'D') S.forca[barra - 1] = 'A'; S.temaForca[barra - 1] = 3; }
          for (var q = 0, nb = d.barras || 4; q < 4; q++) {      /* ápice curto: sobe como a resposta e pula direto para o compasso que pede o acorde final */
            delete S.forca[barra + q]; delete S.temaForca[barra + q];
            if (nb < 4 && q < nb) { var c4 = q === nb - 1 ? 3 : q; S.forca[barra + q] = CICLO[c4]; S.temaForca[barra + q] = 4 + c4; }
          }
          if (!M) return; var ini = grade(b, .5), resto = (barra * 4 - ini); if (resto > .9) M.sopro(quando(barra * 4 - Math.min(4, resto)), Math.min(4, resto) * B - .04, 420, 6500, .07, .03);
          M.toca('sino', 74, quando(barra * 4), { g: .22, pan: 0, envio: .5 }); M.toca('sino', 86, quando(barra * 4) + .02, { g: .06, pan: .2, envio: .5 });
        } else if (d.fase === 'termina') {
          if (d.cedo && S.fase === 'prepara') { S.fase = ''; S.inicio = S.temaDe = barra; if (M) cama('D', quando(b), { ataque: .4 }); }      /* desistiu antes da primeira nota: só retoma */
          else final(Math.round(b / 4) * 4, 4);
        }
      },
      abertura: function (d, b) {
        if (d.fase === 'puxa') { S.aberturaEm = b; S.fechada = true; S.soouAbertura = false; if (S.M) { S.M.acorde(null, quando(b)); S.cordaDourada(.95, b); } }
        else if (d.fase === 'toca') { if (S.M) S.M.toca('dourada', 38, quando(b) - S.ante, { g: .34, pan: 0, envio: .4, brilho: .55 }); }
        else if (d.fase === 'maestro') { if (S.M) S.M.toca('harpa', 57, quando(grade(b, .25)), { g: .20, pan: .05, envio: .5, brilho: .5 }); }
        else if (d.fase === 'palco') { S.fechada = false; if (S.M) { S.M.cama.frequency.setTargetAtTime(420, quando(b), .1); cama('D', quando(b), { ataque: 1.5, g: .9 }); } }
      },
      aberta: function (d, b) {
        S.fechada = false; S.inicio = S.temaDe = Math.ceil(b / 4 - .02); S.forca[S.inicio - 1] = 'D';
        if (!S.M) return; var t = quando(grade(b, .25)); if (S.casa !== 'D') cama('D', t, { ataque: 1.2 });
        if (b - S.aberturaEm > 18 || !S.soouAbertura) S.cordaDourada(.8, b); else { dedilha([-5, -2, 0, 2, 3, 5], t, .05, .30, { brilho: .9 }); S.M.toca('baixo', 38, t, { g: .4, bus: S.M.mesa, dur: 1.4, solta: .3 }); }
        S.aberturaEm = -99;
      },
      virada: function (d, b) { if (S.M && modo() !== 'mudo') { S.M.sopro(quando(b), .42, 500, 2100, .035, .12); } },   /* o pano vira */
      pontotocado: function (d, b) { if (S.M && typeof d.agente === 'number') toca(d.agente, noAcorde(VOZ[ORQ.agentes[d.agente].id].centro, ACORDE[nomeAcorde(barraDe(b))]), quando(b) - S.ante, .6, .7); }
    };

    S.cordaDourada = function (vol, b) {
      S.soouAbertura = true; var t = quando(b) - S.ante * .8;
      S.M.toca('dourada', 38, t, { g: .74 * vol, pan: -.04, envio: .42, brilho: .92 }); S.M.toca('metal', 74, t + .03, { g: .035 * vol, pan: .1, envio: .7, brilho: .7 });
    };
    /* acorde final, longo, e silêncio */
    function final(b, dura) {
      S.fase = 'fim'; S.quietoAte = b + dura; S.energia = 0; S.inicio = barraDe(b) + 1; S.temaDe = S.inicio; S.nos = S.esperas = 0;
      if (!S.M) return; var M = S.M, t = quando(b);
      M.abafa(null, t, .10); M.vai(M.agentes.gain, 1, t, .1); M.vai(M.baixo.gain, 1, t, .02); M.vai(M.perc.gain, 1, t, .02);
      cama('FIM', t, { ataque: .10, troca: .12, g: 1.5, filtro: .08 }); M.vai(M.cama.frequency, 380, t + .5, .9);
      dedilha([-10, -5, -2, 0, 2, 3, 5, 7, 8, 10], t, .042, .46, { brilho: 1 });
      M.toca('sino', 74, t + .05, { g: .28, pan: 0, envio: .5 }); M.toca('sino', 86, t + .42, { g: .08, pan: .25, envio: .6 });
      M.toca('baixo', 38, t, { g: .40, bus: M.mesa, dur: 1.6, solta: .4, brilho: .7 }); M.toca('bumbo', 0, t, { g: .36, bus: M.mesa });
    }
    /* o vídeo acaba antes de o motor terminar: fecha a música por conta própria, na barra b */
    S.fecha = function (b) { var f = S.fase; final(b, 1e9); S.fase = f === 'fim' ? 'fim' : ''; S.acabando = b; };

    S.desl = 0;   /* batidas que faltam para a contagem do histórico bater com a grade original */
    S.recebe = function (nome, d) { var f = E[nome], b = (d.b === undefined ? S.bAgora || 0 : d.b) + S.desl; if (S.M) S.M.ref = tempo(b); if (f) f(d, b); };
    S.nomes = Object.keys(E);
    return S;
  }

  /* ============================== AO VIVO ============================== */
  ORQ.criarSom = function (ctx) {
    var AC = window.AudioContext || window.webkitAudioContext, OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    var R = ctx.regente, C = criarCompositor(), ac = null, motor = null, quer = false, vendo = true, fila = [], pausado = false, nivel = 4, espera = 0, vez = 0;
    var ANTE = .055;   /* antecipação fixa: absorve o atraso do quadro e deixa toda nota cair na grade */

    /* o que ir calculando aos poucos depois do clique (uma nota a cada três quadros; a que faltar nasce na hora) */
    function encomenda() {
      var l = [['tac'], ['tic'], ['surdo'], ['baixo', 38], ['baixo', 45], ['sino', 74]], g;
      DEDO.forEach(function (n) { l.push(['harpa', n]); });
      ['baixo:35', 'baixo:42', 'baixo:31', 'baixo:33', 'baixo:40', 'bumbo', 'tesoura', 'sino:78', 'sino:81', 'sino:86'].forEach(function (x) { l.push(x.split(':')); });
      for (g = -4; g <= 9; g++) l.push(['marimba', nota(g)]);
      for (g = 0; g <= 12; g++) l.push(['metal', nota(g)]);
      for (g = -11; g <= 2; g++) l.push(['pinca', nota(g)]);
      for (g = 5; g <= 9; g++) l.push(['bloco', nota(g)]);
      for (g = -10; g <= 12; g++) l.push(['harpa', nota(g)]);
      return l.map(function (x) { return [x[0], +x[1] || 0]; });
    }

    /* o relógio da cena anda por quadros, o do áudio é contínuo: a diferença entre os dois é seguida com calma.
       Em aparelho muito lento a cena anda mais devagar que o mundo; o ritmo medido mantém as notas espaçadas por igual */
    var ritmoBruto = 1, antes = 0;
    function casa() { C.base = antes = ac.currentTime; C.zero = R.t; C.ritmo = ritmoBruto = 1; }
    function acerta() {
      var agora = ac.currentTime, dR = R.t - C.zero, dA = agora - antes, e; if (dR <= 0) return;
      ritmoBruto += (m.limita(dA / dR, .5, 4) - ritmoBruto) * Math.min(1, dR * 1.3); C.ritmo = Math.abs(ritmoBruto - 1) < .15 ? 1 : ritmoBruto;
      C.base += dR * C.ritmo; C.zero = R.t; antes = agora; e = agora - C.base;
      if (Math.abs(e) > .13) C.base = agora; else C.base += e * Math.min(1, dR * 1.8);
      C.ante = m.limita(dR * C.ritmo * 1.15, ANTE, .12) * .1 + C.ante * .9;      /* quadros longos pedem mais antecedência */
    }
    C.nomes.forEach(function (nome) {
      ORQ.em(nome, function (d) {
        C.bAgora = R.b; C.M = motor && quer && (ac.state === 'running' || espera) ? motor : null;
        if (d.b === undefined) d = Object.assign({ b: R.b }, d);
        C.recebe(nome, d);
      });
    });

    function monta() {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
      try { ac = new AC({ latencyHint: 'interactive' }); } catch (e) { ac = new AC(); }
      if (ctx.render && typeof ctx.render.nivel === 'number') nivel = ctx.render.nivel;
      motor = criarMotor(ac, { max: nivel <= 1 ? 18 : 30, leve: nivel <= 0 }); motor.leve = nivel <= 0;
      amostra('dourada', 38, ac.sampleRate); fila = encomenda();
      ac.onstatechange = function () { if (quer && vendo && ac.state === 'running') sobe(); };
      /* ligação, troca de fone, volta de outro aplicativo: o próximo toque na tela retoma */
      window.addEventListener('pointerup', function () { if (quer && vendo && ac.state !== 'running') retoma(); });
    }
    function retoma() { try { var p = ac.resume(); return p && p.catch ? p.catch(function () {}) : Promise.resolve(); } catch (e) { return Promise.resolve(); } }
    function sobe() { var g = motor.saida.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(pausado ? 0 : 1, t, .06); }

    var api = {
      liga: function () {
        if (!AC) return Promise.resolve(false);
        if (quer && ac && ac.state === 'running') return Promise.resolve(true);
        try { if (!ac) monta(); } catch (e) { console.warn('som indisponível', e); ac = motor = null; return Promise.resolve(false); }
        quer = true; espera = 1; casa(); C.ante = ANTE; pausado = false; sobe();
        /* o primeiro som confirma que ligou: a corda dourada na abertura, ou um acorde curto no meio da peça */
        var est = ctx.cinema && ctx.cinema.estado; C.M = motor; C.bAgora = R.b;
        if (est === 'espera') { C.fechada = true; }
        else if (est === 'abrindo') { if (!C.soouAbertura && R.b - C.aberturaEm < 3) C.cordaDourada(.95, R.b); if (!C.fechada) C.retomaCama(R.b); }
        else { C.fechada = false; C.retomaCama(R.b); [57, 62, 66, 69].forEach(function (n, k) { motor.toca('harpa', n, ac.currentTime + .03 + k * .04, { g: .30, pan: -.2 + .13 * k, envio: .35, brilho: .8 }); }); }
        /* se o navegador segurar o som, não prende a interface */
        function tenta() { return Promise.race([retoma(), new Promise(function (r) { setTimeout(r, 1500); })]); }
        return tenta().then(function () { if (quer && ac.state !== 'running') return tenta(); }).then(function () {
          espera = 0; if (quer && ac.state !== 'running' && ac.state !== 'interrupted') quer = false; return quer;
        });
      },
      desliga: function () {
        quer = false; C.M = null; if (!ac) return Promise.resolve(false);
        var g = motor.saida.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, .05);
        return new Promise(function (r) { setTimeout(function () { if (!quer) { try { motor.acorde(null, ac.currentTime, { troca: .02 }); var p = ac.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } r(false); }, 320); });
      },
      visivel: function (sim) {
        vendo = !!sim; if (!ac || !quer) return;
        if (!sim) { motor.saida.gain.setTargetAtTime(0, ac.currentTime, .02); try { var p = ac.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
        else retoma().then(function () { if (quer && vendo) { casa(); sobe(); } });
      },
      qualidade: function (n) { nivel = n; if (motor) { motor.max = n <= 1 ? 18 : 30; motor.leve = n <= 0; } },
      atualizar: function () {
        if (!quer || !motor) return;
        if (fila.length && ++vez % 3 === 0) { var x = fila.shift(); try { amostra(x[0], x[1], ac.sampleRate); } catch (e) { console.warn('amostra ' + x[0], e); } }
        if (ac.state !== 'running') return;
        if (R.pausado !== pausado) { pausado = R.pausado; motor.saida.gain.setTargetAtTime(pausado ? 0 : 1, ac.currentTime, pausado ? .12 : .06); if (!pausado) casa(); }
        if (!pausado) acerta();
      },
      amostra: function (tipo, midi, sr) { return amostra(tipo, midi, sr || 48000); },
      estado: function () { return { batida: R.b, solista: C.solista, energia: C.energia, fase: C.fase, nos: C.nos, esperas: C.esperas, contexto: ac ? ac.state : 'nenhum', fila: fila.length }; },

      mesa: function () { return motor; },   /* só para a bancada */

      /* ---------- trilha do vídeo ----------
         o.antes = segundos de música antes do zero (o vídeo começa com a orquestra já tocando)
         o.fecha = false desliga o acorde final automático quando o histórico acaba no meio da música */
      offline: function (historico, dur, o) {
        o = o || {}; if (!OAC) return Promise.reject(new Error('sem OfflineAudioContext'));
        var SR = 48000, K = criarCompositor(), pre = o.antes ? Math.min(o.antes, 6) : 0, nq = Math.round(dur * SR), i, h, primeiro = Infinity;
        var L = historico.filter(function (x) { return x[1] && x[1].t !== undefined && x[1].t < dur; });
        /* a contagem de batidas pode ter sido deslocada pelo gravador: o pulso n diz onde está a grade */
        var desl = -Infinity; L.forEach(function (x) { if (x[0] === 'pulso') desl = Math.max(desl, x[1].n / 2 - x[1].b); if (x[1].t >= -pre) primeiro = Math.min(primeiro, x[1].t); });
        K.desl = isFinite(desl) ? desl : 0; K.ante = 0; K.base = pre - K.desl * B;
        for (i = 0; i < L.length; i++) { if (L[i][0] === 'aberta') break; if (L[i][0] === 'abertura') { K.fechada = true; break; } }   /* histórico que começa na abertura: silêncio até a corda */
        var oc = new OAC(2, Math.ceil((pre + dur) * SR) + 256, SR), mt = criarMotor(oc, { aberto: true, max: 34 }); mt.diario = o.diario || null;
        /* onde pôr o acorde final, se o motor não terminar sozinho perto do fim */
        var fimB = Infinity, termina = L.some(function (x) { return x[0] === 'tutti' && x[1].fase === 'termina' && x[1].t > dur - 9; });
        if (o.fecha !== false && !termina) { fimB = Math.floor(((dur - 2.2) / B + K.desl) / 4 + .01) * 4; if ((fimB - K.desl) * B < 3) fimB = Infinity; }
        function processa(ate) {   /* agenda os eventos até este instante do áudio */
          for (; i < L.length && L[i][1].t + pre < ate; i++) {
          h = L[i]; if (!K.M && h[1].t >= -pre) { K.M = mt; K.bAgora = h[1].b; K.retomaCama(h[1].b + K.desl); }
          if (!K.acabando && h[1].b + K.desl >= fimB - .02) { if (!K.M) K.M = mt; K.fecha(fimB); }
          try { K.recebe(h[0], h[1]); } catch (e) { console.warn('som.offline ' + h[0], e); }
          }
        }
        /* em fatias de 2 s, como ao vivo: a mesa não carrega centenas de notas que ainda não começaram */
        i = 0; processa(oc.suspend ? 2 : 1e9);
        if (oc.suspend) for (var fatia = 2; fatia < pre + dur; fatia += 2) (function (x) {
          oc.suspend(x - .3).then(function () { processa(x + 2); oc.resume(); });
        })(fatia);
        return new Promise(function (ok, falha) { var p, feito = false; function pronto(b) { if (!feito) { feito = true; ok(b); } } oc.oncomplete = function (e) { pronto(e.renderedBuffer); }; try { p = oc.startRendering(); if (p && p.then) p.then(pronto, falha); } catch (e) { falha(e); } }).then(function (r) {
          var s = novoBuffer(2, nq, SR), i0 = Math.round(pre * SR), c, j, pico = 0, d, e, na = Math.min(nq, Math.round(SR * (pre ? .03 : .004))), nf = Math.min(nq, Math.round(SR * Math.min(1.1, dur * .12)));
          for (c = 0; c < 2; c++) {
            d = s.getChannelData(c); e = r.getChannelData(c); for (j = 0; j < nq; j++) { d[j] = e[i0 + j] || 0; }
            for (j = 0; j < na; j++) d[j] *= j / na;
            for (j = 0; j < nf; j++) d[nq - 1 - j] *= Math.sin(Math.PI / 2 * j / nf);
            for (j = 0; j < nq; j++) pico = Math.max(pico, Math.abs(d[j]));
          }
          if (pico > .88) for (c = 0; c < 2; c++) { d = s.getChannelData(c); for (j = 0; j < nq; j++) d[j] *= .88 / pico; }
          return s;
        });
      }
    };
    Object.defineProperty(api, 'ligado', { get: function () { return !!(quer && ac); } });
    return api;
  };
})();
