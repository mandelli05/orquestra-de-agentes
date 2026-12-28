/* Orquestra de Agentes · interface
   Tudo o que é HTML por cima da cena: entrada, frase da vez, placar, fluxos, "precisa de você", solo, nó, batuta,
   etiquetas presas aos agentes, teclado e leitor de tela. Também a página de reserva quando não há 3D.
   A marcação fica em index.html e o visual em css/estilo.css; aqui só se decide o que aparece e quando.

   ORQ.abrePeca()          liga a página inteira (index.html chama)
   ORQ.criarInterface(app) → { atualizar(dt, t, b), comeca(comSom), avisa(texto) }
   ORQ.semVideo(motivo)    troca a cena pela versão em texto; não depende do three.js */
(function () {
  'use strict';
  var ORQ = window.ORQ = window.ORQ || {}, raiz = document.documentElement;
  function $(id) { return document.getElementById(id); }
  function cria(tag, classe, texto) { var e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; }
  function escreve(e, txt) { if (e._t !== txt) { e._t = txt; e.textContent = txt; } }   /* só mexe na página quando muda */
  function limita(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* memória curta do navegador. Dentro de um iframe fechado ela pode não existir: aí vale só para esta visita */
  var visita = {};
  function lembra(k) { try { return visita[k] || localStorage.getItem('orq-' + k) === '1'; } catch (e) { return !!visita[k]; } }
  function guarda(k) { visita[k] = true; try { localStorage.setItem('orq-' + k, '1'); } catch (e) {} }

  /* ================= LIGAR A PÁGINA ================= */
  function nivelInicial() {
    var dedo = window.matchMedia && matchMedia('(pointer: coarse)').matches, menor = Math.min(screen.width || innerWidth, screen.height || innerHeight);
    var nucleos = navigator.hardwareConcurrency || 4, memoria = navigator.deviceMemory || 4;
    if (dedo && menor < 900) return memoria < 4 || nucleos < 6 ? 0 : 1;
    return nucleos >= 8 ? 2 : 1;
  }
  function doisQuadros() { return new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); }); }

  /* tela pequena tem poucos pontos: dá para desenhar com mais nitidez gastando o mesmo que numa tela de computador */
  function nitidez() {
    var k = limita(Math.sqrt(9e5 / Math.max(1, innerWidth * innerHeight)), 1, 1.65);
    if (k > 1.02 && ORQ.NIVEIS) ORQ.NIVEIS.forEach(function (n) { n.dpr *= k; });
  }

  ORQ.abrePeca = function () {
    var calmo = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    raiz.classList.toggle('calmo', calmo);
    if (!window.THREE || !ORQ.iniciar || !ORQ.criarRender) return ORQ.semVideo('falta');
    ORQ.em('semvideo', function () { ORQ.semVideo('caiu'); });
    ORQ.fontes().then(doisQuadros).then(function () {
      var app;
      nitidez();
      try { app = ORQ.iniciar($('cena'), { nivel: nivelInicial() }); }
      catch (e) { console.warn('sem 3D neste aparelho', e); return ORQ.semVideo('falta'); }
      window.APP = app; app.R.automatico = false;
      app.interface = ORQ.criarInterface(app);
      if (app.ctx.cinema && app.ctx.cinema.esperaAbertura) app.ctx.cinema.esperaAbertura();
      app.roda();
      return doisQuadros().then(function () {
        $('entrada').classList.add('pronta'); escreve($('preparo'), '');
        window.__pronto = true;
        if (window.PEDIDO) app.interface.comeca(window.PEDIDO === 'puxar');
      });
    });
  };

  /* ================= SEM 3D: a mesma história em texto ================= */
  ORQ.semVideo = function (motivo) {
    var s = $('semvideo'); if (!s || !s.hidden) return;
    if (ORQ.app) { ORQ.app.para(); if (ORQ.app.ctx.som && ORQ.app.ctx.som.ligado) ORQ.app.som(false); }
    raiz.classList.remove('tocando');
    ['entrada', 'peca', 'pular', 'cena'].forEach(function (id) { if ($(id)) $(id).hidden = true; });
    s.textContent = '';
    s.appendChild(cria('h1', '', 'Orquestra de Agentes'));
    s.appendChild(cria('p', 'abre', 'O cliente vê o bordado. Aqui você vê o avesso.'));
    var fio = cria('div', 'fio'); fio.appendChild(cria('i')); s.appendChild(fio);
    s.appendChild(cria('p', '', motivo === 'caiu' ? 'A cena em 3D parou neste aparelho. A história continua aqui, em texto.' : 'Este aparelho não abriu a cena em 3D. A história continua aqui, em texto.'));
    if (motivo === 'caiu') { var b = cria('button', 'pilula cheia', 'Tentar de novo'); b.type = 'button'; b.onclick = function () { location.reload(); }; var pb = cria('p'); pb.appendChild(b); s.appendChild(pb); }
    if (ORQ.agentes) {
      s.appendChild(cria('h2', '', 'Os 12 agentes'));
      var ul = cria('ul'); s.appendChild(ul);
      ORQ.agentes.forEach(function (a) {
        var li = cria('li'); li.style.setProperty('--cor', a.cor); li.appendChild(cria('i')); li.appendChild(cria('b', '', a.nome)); li.appendChild(document.createTextNode(a.faz));
        li.appendChild(cria('em', '', a.limite)); ul.appendChild(li);
      });
    }
    if (ORQ.missoes) {
      s.appendChild(cria('h2', '', 'Os fluxos'));
      var ol = cria('ul'); s.appendChild(ol);
      ORQ.missoes.forEach(function (x) { var li = cria('li'); li.style.setProperty('--cor', 'var(--ouro)'); li.appendChild(cria('i')); li.appendChild(cria('b', '', x.nome)); li.appendChild(document.createTextNode(x.resumo)); ol.appendChild(li); });
    }
    s.appendChild(cria('p', 'abre', 'Matheus Mandelli, engenheiro de IA'));
    var p = cria('p', 'elos'); [['LinkedIn', 'https://www.linkedin.com/in/matheusmandelli'], ['Meu portfólio', 'https://mandelli05.github.io']].forEach(function (x) { var a = cria('a', '', x[0]); a.href = x[1]; a.target = '_blank'; a.rel = 'noopener'; a.style.marginRight = '22px'; p.appendChild(a); });
    s.appendChild(p); s.hidden = false;
  };

  /* ================= A INTERFACE ================= */
  ORQ.criarInterface = function (app) {
    var ctx = app.ctx, R = app.R, AG = ORQ.agentes, T = window.THREE;
    var entrada = $('entrada'), peca = $('peca'), pe = $('pe'), solo = $('solo'), chamado = $('chamado'), canvas = $('cena');
    var dedo = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    var aberta = false, soloI = -1, focoI = -1, sobreI = -1, chamada = null, folha = null, ocio = 0, ativo = 99;
    var v = new T.Vector3(), v2 = new T.Vector3();
    function classe(n, sim) { raiz.classList.toggle(n, !!sim); }
    function icone(id) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#' + id); s.appendChild(u); return s; }

    /* ---------- avisos para leitor de tela: agrupados, um a cada 4 s ---------- */
    var fila = [], falaT = 0;
    function avisa(txt, ja) { if (!txt) return; if (ja) { fila.length = 0; falaT = 4; escreve($('avisos'), txt); } else if (fila[fila.length - 1] !== txt) { fila.push(txt); if (fila.length > 2) fila.shift(); } }

    /* ---------- entrada ---------- */
    var comecou = false;
    function comeca(comSom) {
      if (comecou) return; comecou = true; window.PEDIDO = 'feito';
      app.comecou = true;
      if (comSom) mudaSom(true);
      entrada.classList.add('sai'); classe('tocando', true);
      var C = ctx.cinema, abre = C && C.abre;
      if (abre) { $('pular').hidden = !C.pula; C.abre(); }
      R.automatico = true;
      setTimeout(function () { entrada.hidden = true; }, 700);
      if (!abre) mostraPeca(); else setTimeout(function () { mostraPeca(); }, 20000);   /* garantia, se a abertura não avisar */
    }
    function mostraPeca() {
      if (aberta) return; aberta = true;
      var tinhaFoco = document.activeElement === $('pular');
      $('pular').hidden = true; peca.hidden = false; mede();
      requestAnimationFrame(function () { peca.classList.add('viva'); });
      if (tinhaFoco) $('pausa').focus();
      avisa('A orquestra começou. São 12 agentes no palco.');
      if (!proximaFrase) poeFrase('Cada carretel é um agente. No meio, a pessoa.');
      if (!R.ativas.length && !R.emTutti) R.toca('cliente', { fundo: true });   /* o palco nunca abre parado */
    }
    $('puxar').onclick = function () { comeca(true); };
    $('mudo').onclick = function () { comeca(false); };
    $('pular').onclick = function () { if (ctx.cinema && ctx.cinema.pula) ctx.cinema.pula(); };
    ORQ.em('aberta', function () { if (comecou) mostraPeca(); });
    /* puxar o próprio fio também vale */
    canvas.addEventListener('click', function (e) { if (!comecou && entrada.classList.contains('pronta') && Math.abs(e.clientY / innerHeight - .5) < .15) comeca(true); });

    /* ---------- movimento completo ou calmo ---------- */
    function movimento(calmo) {
      ctx.parado = calmo; classe('calmo', calmo); classe('completo', !calmo);
      [$('calma'), $('calma-entrada')].forEach(function (b) { b.setAttribute('aria-checked', calmo ? 'true' : 'false'); });
    }
    movimento(!!ctx.parado); $('calma-entrada').hidden = !ORQ.semMovimento();
    $('calma').onclick = $('calma-entrada').onclick = function () { movimento(!ctx.parado); };

    /* ---------- som e pausa ---------- */
    function mudaSom(sim) { app.som(sim).then(function (ligado) { var b = $('som'); b.setAttribute('aria-pressed', ligado ? 'true' : 'false'); b.setAttribute('aria-label', ligado ? 'Desligar o som' : 'Ligar o som'); }); }
    $('som').onclick = function () { mudaSom(!(ctx.som && ctx.som.ligado)); };
    if (!ctx.som) $('som').hidden = true;
    function pausa(sim) { app.pausa(sim); var b = $('pausa'); b.setAttribute('aria-pressed', sim ? 'true' : 'false'); b.setAttribute('aria-label', sim ? 'Continuar' : 'Pausar'); classe('pausado', sim); placar(); }
    $('pausa').onclick = function () { pausa(!R.pausado); };
    function acorda() { if (R.pausado) pausa(false); }

    /* ---------- a frase da vez ---------- */
    var frase = $('frase'), proximaFrase = null;
    function poeFrase(txt) {
      if (!txt) return; txt = txt.replace(/(\S+) /g, function (x, p) { return p.length < 3 ? p + '\u00A0' : x; });      /* palavra curta não fica sozinha no fim da linha */
      if (proximaFrase === txt) return; var vazia = !frase.textContent; proximaFrase = txt;
      if (vazia) { escreve(frase, txt); return; }
      frase.classList.add('troca');
      setTimeout(function () { escreve(frase, proximaFrase); frase.classList.remove('troca'); }, 170);
    }
    /* se dois fluxos de frente correm juntos, quem fala é o que a pessoa pediu por último */
    var dono = '';
    ORQ.em('missao', function (e) { if (e.fundo) return; if (e.fase === 'comeca') dono = e.id; else if (e.fase === 'termina' && e.id === dono) dono = ''; });
    ORQ.em('frase', function (e) { if (e.fundo || (dono && e.missao && e.missao !== dono)) return; poeFrase(e.texto); avisa(e.texto); });
    ORQ.em('virada', function (e) { poeFrase(e.lado === 'direito' ? 'O direito: o que o cliente vê.' : 'O avesso: cada ponto é um trabalho feito.'); $('b-vira').setAttribute('aria-pressed', e.lado === 'direito' ? 'true' : 'false'); });

    /* ---------- placar: conta de verdade, direto do motor ---------- */
    var mira = [];
    function placar() {
      var n = R.trabalhando(), q = R.pendencias().filter(function (p) { return !p.fundo; }).length, a;
      if (R.pausado) a = AG.length + ' agentes · em pausa';
      else if (R.regendo) a = AG.length + ' agentes · ' + mira.length + ' tocando com você';
      else a = AG.length + ' agentes · ' + n + ' trabalhando';
      escreve($('placar-a'), a);
      escreve($('placar-b'), q ? ' · ' + q + ' esperando você' : ''); $('placar-b').className = q ? 'chama' : '';
    }

    /* ---------- fluxos ---------- */
    var fluxos = $('fluxos'), abas = {}, frenteId = '', naFila = '', rolouT = 99;
    ORQ.missoes.forEach(function (x) {
      var b = cria('button', 'fluxo'); b.type = 'button'; b.appendChild(cria('span', '', x.nome)); b.appendChild(cria('i')); b.title = x.resumo;
      b.onclick = function () { tocaFluxo(x.id); }; fluxos.appendChild(b); abas[x.id] = b;
    });
    fluxos.addEventListener('pointerdown', function () { rolouT = 0; });
    function tocaFluxo(id) {
      acorda();
      if (R.emTutti) {   /* fecha o compasso e entra: ninguém espera o número inteiro acabar */
        naFila = id; var falta = R.fechaTutti() * ORQ.batida; if (falta > 1) bilhete('Fecha o compasso e começa em ' + Math.ceil(falta) + ' s.', falta); marcaFluxos(); return;
      }
      app.toca(id);
    }
    ORQ.em('tutti', function (e) {
      if (e.fase === 'termina' && naFila) { var id = naFila; naFila = ''; setTimeout(function () { app.toca(id); }, e.cedo ? 60 : 1500); }
    });
    function marcaFluxos() {
      var frente = '', anda = {};
      R.ativas.forEach(function (M) { if (!M.fundo) frente = M.id; if (abas[M.id]) anda[M.id] = limita(M.pos / M.total * 100, 0, 100) || 0; });
      for (var id in abas) {
        var b = abas[id], e = b._e || (b._e = {}), an = anda[id] !== undefined, fr = frente === id, fi = naFila === id;
        if (e.an !== an) { e.an = an; b.classList.toggle('anda', an); }
        if (e.fi !== fi) { e.fi = fi; b.classList.toggle('fila', fi); }
        if (e.fr !== fr) { e.fr = fr; b.classList.toggle('frente', fr); if (fr) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }
        if (an) { var p = Math.round(anda[id]); if (e.p !== p) { e.p = p; b.style.setProperty('--p', p); } }
      }
      if (frente !== frenteId) { frenteId = frente; if (abas[frente] && rolouT > 5) { var a = abas[frente]; fluxos.scrollTo({ left: a.offsetLeft - (fluxos.clientWidth - a.offsetWidth) / 2, behavior: ctx.parado ? 'auto' : 'smooth' }); } }
      $('b-todos').setAttribute('aria-pressed', R.emTutti ? 'true' : 'false');
    }

    /* ---------- ações ---------- */
    $('b-todos').onclick = function () { acorda(); if (!app.tutti()) bilhete('Já estão todos tocando.'); };
    $('b-reger').onclick = function () { acorda(); app.batuta(true); $('soltar').focus({ preventScroll: true }); };
    $('soltar').onclick = function () { app.batuta(false); };
    $('b-vira').onclick = function () { acorda(); if (app.vira() && ctx.cinema && ctx.cinema.plano && !chamada) ctx.cinema.plano('tapete', { tempo: 1.8, segura: 12 }); };
    ORQ.em('batuta', function (e) {
      classe('regendo', e.sim); $('soltar').hidden = !e.sim; mira = []; vel = 0;
      if (e.sim) { frase._antes = proximaFrase; poeFrase('A batuta é sua. Passe perto de um agente.'); avisa('Você está regendo. Passe perto de um agente, ou use as setas, e ele toca. Esc solta a batuta.', true); }
      else if (frase._antes) poeFrase(frase._antes);
      mede();
    });

    /* ---------- recados curtos e dicas de descoberta ---------- */
    var bil = $('bilhete'), bilT = 0;
    function bilhete(txt, s) { escreve(bil, txt); bil.hidden = false; bilT = s || 4; $('dica').hidden = true; avisa(txt, true); }
    ORQ.em('pontotocado', function (d) {
      if (d.agente === undefined || d.agente < 0) return;
      var s = Math.max(0, Math.round((R.b - d.b) * ORQ.batida));
      bilhete(AG[d.agente].curto + ': ' + (d.texto || 'trabalho feito') + (d.b ? ', há ' + s + ' s' : ''), 5);
    });
    var DICAS = [
      { id: 'fios', texto: dedo ? 'Passe o dedo nos fios' : 'Passe o mouse nos fios' },
      { id: 'agente', texto: dedo ? 'Toque num agente' : 'Clique num agente' }
    ], dica = { livre: 0, vista: 0, vezes: 0, qual: null };
    function usou(id) { if (!aberta || lembra(id)) return; guarda(id); if (dica.qual === id) { dica.qual = null; dica.livre = 0; dica.vezes = 0; $('dica').hidden = true; } }
    ORQ.em('dedilhou', function () { ativo = 0; usou('fios'); });
    function cuidaDicas(dt) {
      var calma = soloI < 0 && !chamada && !folha && !R.regendo && !R.emTutti && !R.pausado && bil.hidden && !(ctx.cinema && ctx.cinema.atual === 'tapete');
      if (!calma) { dica.livre = 0; if (dica.qual) { dica.qual = null; $('dica').hidden = true; } return; }
      if (dica.qual) { dica.vista += dt; if (dica.vista > 11) { dica.qual = null; dica.livre = -16; $('dica').hidden = true; } return; }
      dica.livre += dt; if (dica.livre < 3 || dica.vezes > 3) return;
      for (var i = 0; i < DICAS.length; i++) if (!lembra(DICAS[i].id)) {
        dica.qual = DICAS[i].id; dica.vista = 0; dica.vezes++;
        escreve($('dica').querySelector('span'), DICAS[i].texto); $('dica').hidden = false; return;
      }
    }

    /* ---------- precisa de você ---------- */
    function cuidaChamado() {
      var p = R.pendencia(); if (p && (p.fundo || (ctx.cinema && ctx.cinema.estado === 'grava'))) p = null;
      if (chamada && chamada.p !== p) fechaChamado();
      if (!p) return;
      if (!chamada) {
        chamada = { p: p, lim: 18, k: '' };
        escreve($('chamado-quem'), AG[p.agente].nome + ' precisa de você'); escreve($('chamado-motivo'), p.texto);
        escreve($('chamado-sim'), p.sim || 'Pode seguir'); escreve($('chamado-nao'), p.nao || ''); $('chamado-nao').hidden = !p.nao;
        chamado.hidden = false;
        avisa(AG[p.agente].nome + ' precisa de você. ' + p.texto + ' Opções: ' + p.sim + (p.nao ? ' ou ' + p.nao : '') + '.', true);
      }
      /* dentro do cartão do agente, se é dele que se trata */
      var lugar = soloI === p.agente ? $('solo-chamado') : pe;
      if (chamado.parentNode !== lugar) { if (lugar === pe) pe.insertBefore(chamado, pe.querySelector('.linha-a')); else lugar.appendChild(chamado); }
      $('solo-chamado').hidden = lugar === pe; $('solo-pe').hidden = lugar !== pe; solo.classList.toggle('com-no', lugar !== pe); classe('chamando', lugar === pe);
      if (chamada.k !== lugar.id) { chamada.k = lugar.id; mede(); }
      /* quem está mexendo na peça ganha tempo para ler; numa tela parada o maestro decide mais cedo */
      if (ativo < 12) chamada.lim = Math.max(chamada.lim, 45);
      var foi = R.b - p.desdeB; p.limite = chamada.lim;
      var falta = Math.ceil((chamada.lim - foi) * ORQ.batida);
      escreve($('chamado-tempo'), 'Esperando há ' + Math.max(1, Math.round(foi * ORQ.batida)) + ' s.');
      escreve($('chamado-onde'), falta <= 6 && !R.regendo ? 'O maestro decide em ' + Math.max(1, falta) + ' s.' : 'Decida aqui ou toque no ' + (p.tipo === 'no' ? 'nó.' : 'botão dourado.'));
      $('chamado-linha').style.setProperty('--resta', R.regendo ? 100 : limita(100 - foi / chamada.lim * 100, 0, 100).toFixed(1));
    }
    function fechaChamado() {
      var tinha = chamado.contains(document.activeElement); chamada = null; chamado.hidden = true; classe('chamando', false);
      $('solo-chamado').hidden = true; $('solo-pe').hidden = false; solo.classList.remove('com-no'); mede();
      if (tinha) (soloI >= 0 ? $('solo-no') : $('pausa')).focus({ preventScroll: true });
    }
    function decide(sim) { acorda(); app.decide(sim); cuidaChamado(); }
    $('chamado-sim').onclick = function () { decide(true); };
    $('chamado-nao').onclick = function () { decide(false); };

    /* ---------- um agente de perto ---------- */
    var linhas = [], voltaPara = -1, paradoT = 0, ORDEM = AG.slice().sort(function (a, b) { return a.angulo - b.angulo || a.fila - b.fila; }).map(function (a) { return a.i; });
    ORQ.em('solo', function (e) { if (e.agente >= 0) abreSolo(e.agente); else fechaSolo(); });
    function abreSolo(i) {
      var a = AG[i], tinha = soloI >= 0; soloI = i; usou('agente'); fecha(); paradoT = 0;
      if (!tinha) voltaPara = document.activeElement && document.activeElement.classList.contains('agente') ? i : -1; else if (voltaPara >= 0) voltaPara = i;
      solo.style.setProperty('--cor', a.cor);
      escreve($('solo-naipe'), ORQ.naipes.filter(function (n) { return n.id === a.naipe; })[0].nome);
      escreve($('solo-nome'), a.nome); escreve($('solo-faz'), a.faz); escreve($('solo-quando'), a.quando.charAt(0).toUpperCase() + a.quando.slice(1)); escreve($('solo-limite'), a.limite);
      var ol = $('solo-etapas'); ol.textContent = ''; linhas = a.etapas.map(function (t) { var li = cria('li', '', t); ol.appendChild(li); return li; });
      $('solo-corpo').scrollTop = 0; solo.hidden = false; classe('sozinho', true); atualizaSolo(0); cuidaChamado(); mede();
      if (!tinha) solo.focus({ preventScroll: true });
      avisa(a.nome + '. ' + a.faz, true);
    }
    function fechaSolo() {
      if (soloI < 0) return; var foco = voltaPara; soloI = -1; voltaPara = -1; solo.hidden = true; classe('sozinho', false);
      cuidaChamado(); mede(); if (foco >= 0) botoes[foco].focus({ preventScroll: true });
    }
    function vizinho(d) { acorda(); app.solo(ORDEM[(ORDEM.indexOf(soloI) + d + 12) % 12]); }
    $('solo-ant').onclick = function () { vizinho(-1); }; $('solo-prox').onclick = function () { vizinho(1); };
    $('solo-fecha').onclick = function () { app.volta(); };
    $('solo-no').onclick = function () { daNo(soloI, true); };
    function atualizaSolo(dt) {
      if (soloI < 0) return; var e = ctx.estados[soloI], n = e.etapa;
      escreve($('solo-estado'), { trabalhando: 'trabalhando', duvida: 'parado, chamou você', espera: 'esperando o seu sim', feliz: 'acabou a etapa', ocioso: 'descansando' }[e.humor]);
      linhas.forEach(function (li, k) {
        var c = n < 0 ? '' : k < n ? 'feita' : k === n ? (e.humor === 'feliz' ? 'feita' : 'atual') : '';
        if (li._c !== c) { li._c = c; li.className = c; if (c === 'atual') { li.setAttribute('aria-current', 'step'); var cx = $('solo-corpo'); var y = li.offsetTop - cx.offsetTop, h = cx.clientHeight; if (y + li.offsetHeight > cx.scrollTop + h - 22) cx.scrollTop = y + li.offsetHeight - h + 26; } else li.removeAttribute('aria-current'); }
      });
      /* quem estava descansando mostra o trabalho enquanto a pessoa olha, uma etapa por vez */
      if (!e.alvo && !R.pausado && !chamada) { paradoT += dt; if (paradoT > .7) { paradoT = 0; R.cutuca(soloI, .4); } } else paradoT = 0;
    }

    /* ---------- dar um nó ---------- */
    function daNo(i, noSolo) {
      acorda(); if (!noSolo) app.volta(); R.automatico = true;
      if (app.daNo(i)) return true;
      bilhete(R.pendencia() ? 'Já tem um nó aberto. Resolva esse primeiro.' : 'O último nó ainda está sendo resolvido.'); return false;
    }
    (function () {
      var l = $('nos-lista');
      ORQ.naipes.forEach(function (n) {
        var g = cria('div'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', n.nome); g.appendChild(cria('h3', '', n.nome));
        AG.forEach(function (a) { if (a.naipe !== n.id) return; var b = cria('button'); b.type = 'button'; b.style.setProperty('--cor', a.cor); b.appendChild(cria('i', 'conta')); b.appendChild(cria('span', '', a.curto)); b.setAttribute('aria-label', a.curto + ': ' + a.nome); b.onclick = function () { fecha(); daNo(a.i); }; g.appendChild(b); });
        l.appendChild(g);
      });
    })();
    $('b-no').onclick = function () { if (chamada) { bilhete('Já tem um nó aberto. Resolva esse primeiro.'); return; } abre('nos', 'sorteia'); };
    $('sorteia').onclick = function (e) {   /* sorte de verdade: vem da hora do toque */
      var s = ORQ.sorteio(Math.floor(e.timeStamp * 10)), livres = AG.filter(function (a) { var h = ctx.estados[a.i].humor; return h !== 'duvida' && h !== 'espera'; });
      fecha(); daNo(livres[Math.floor(s() * livres.length)].i);
    };

    /* ---------- folhas (janelas por cima) ---------- */
    var antesDaFolha = null;
    function abre(id, foco) { if (folha) fecha(); antesDaFolha = document.activeElement; folha = $(id); folha.hidden = false; (foco ? $(foco) : folha.querySelector('[data-fecha]')).focus({ preventScroll: true }); if (id === 'nos') folha.scrollTop = 0; }
    function fecha() { if (!folha) return; folha.hidden = true; folha = null; if (antesDaFolha && antesDaFolha.focus) antesDaFolha.focus({ preventScroll: true }); }
    $('mais').onclick = function () { abre('sobre'); };
    ['nos', 'sobre'].forEach(function (id) { $(id).addEventListener('click', function (e) { if (e.target === this || e.target.closest('[data-fecha]')) fecha(); }); });

    /* ---------- os 12 botões, para teclado e leitor de tela ---------- */
    var grupo = $('agentes'), botoes = AG.map(function (a, i) {
      var b = cria('button', 'agente'); b.type = 'button'; b.setAttribute('aria-label', a.nome + '. Abrir de perto.'); b.tabIndex = i === ORDEM[0] ? 0 : -1;
      b.onclick = function () { acorda(); if (R.regendo) return; app.solo(i); };
      b.onfocus = function () {
        focoI = i; b.classList.add('foco'); botoes.forEach(function (x, k) { x.tabIndex = k === i ? 0 : -1; }); grupo.scrollLeft = grupo.scrollTop = 0; ctx.estados[i].acento = 1;
        if (soloI < 0 && !chamada && b._fora && ctx.cinema && ctx.cinema.plano) ctx.cinema.plano('geral', { tempo: 1, segura: 16 });   /* a câmera estava longe dele */
      };
      b.onblur = function () { b.classList.remove('foco'); if (focoI === i) focoI = -1; };
      b._x = b._y = b._l = b._a = -1; return b;
    });
    ORDEM.forEach(function (i) { grupo.appendChild(botoes[i]); });   /* na ordem do palco, da esquerda para a direita */
    grupo.addEventListener('keydown', function (e) {
      if (focoI < 0) return; var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], alvo = -1, a = AG[focoI];
      if (d) alvo = ORDEM[(ORDEM.indexOf(focoI) + d + 12) % 12];
      else if (e.key === 'Home') alvo = ORDEM[0]; else if (e.key === 'End') alvo = ORDEM[11];
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {   /* para a fila de trás ou da frente, no mais próximo */
        var f = a.fila + (e.key === 'ArrowUp' ? 1 : -1), m = 1e9; AG.forEach(function (x) { if (x.fila === f && Math.abs(x.angulo - a.angulo) < m) { m = Math.abs(x.angulo - a.angulo); alvo = x.i; } });
      } else return;
      e.preventDefault(); if (alvo >= 0) botoes[alvo].focus({ preventScroll: true });
    });

    /* ---------- teclado ---------- */
    document.addEventListener('keydown', function (e) {
      ocio = 0; ativo = 0; classe('teclado', true); if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (folha) fecha(); else if (!aberta) { if (comecou && ctx.cinema && ctx.cinema.pula) ctx.cinema.pula(); } else if (soloI >= 0) app.volta(); else if (R.regendo) app.batuta(false); else return;
        e.preventDefault(); return;
      }
      if (folha) {
        if (e.key === 'Tab') { var f = folha.querySelectorAll('button,a[href]'), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
        return;
      }
      if (!aberta || e.repeat) return; var tag = document.activeElement && document.activeElement.tagName, k = e.key.toLowerCase();
      if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); pausa(!R.pausado); }
      else if (k === 'm' && ctx.som) mudaSom(!ctx.som.ligado);
      else if (k === 't') $('b-todos').onclick();
    });
    ['pointermove', 'pointerdown', 'focusin', 'wheel'].forEach(function (n) { document.addEventListener(n, function () { ocio = 0; ativo = 0; }, { passive: true }); });

    document.addEventListener('pointerdown', function () { classe('teclado', false); }, { passive: true });

    /* ---------- medidas: avisa a câmera do espaço que o texto ocupa ---------- */
    var zonas = [], larga = true;
    function mede() {
      if (peca.hidden) return;
      var A = innerHeight, L = innerWidth, q = pe.getBoundingClientRect(), s = soloI >= 0 ? solo.getBoundingClientRect() : null, cartao = chamada && chamado.parentNode === pe, m = { topo: 54, base: 0, esq: 0, dir: 0 };
      larga = L > 760;
      if (s) {
        /* a animação de entrada desloca o cartão: medir pelo tamanho, não pela posição */
        if (s.width > L * .62) m.base = solo.offsetHeight + 14; else { m.dir = solo.offsetWidth + 34; m.base = 14; }
        if (cartao) { if (s.width > L * .62) m.topo = 60 + chamado.offsetHeight; else m.base = pe.offsetHeight; }
      } else m.base = cartao ? pe.offsetHeight + (L > A ? 34 : 14) : pe.offsetHeight * (L > A ? .5 : .84);
      m.topo = Math.min(m.topo, A * .3); m.base = Math.min(m.base, A * .5);
      raiz.style.setProperty('--pe', (s ? 40 : pe.offsetHeight) + 'px');
      if (!raiz.classList.contains('quieto') && !s && !cartao) { var f = pe.querySelector('.fala'); raiz.style.setProperty('--desce', Math.max(0, pe.offsetHeight - f.offsetTop - f.offsetHeight - 20) + 'px'); }
      medeZonas();
      if (ctx.cinema && ctx.cinema.enquadra) ctx.cinema.enquadra(m);
    }
    /* onde a etiqueta não pode ficar: em cima do texto e dos botões, e só deles */
    var trecho = document.createRange(), blocos = [$('acoes'), pe.querySelector('.linha-b'), $('placar'), $('dica'), bil, chamado, solo, $('soltar')];
    function medeZonas() {
      zonas.length = 0; zonas.push([0, 0, innerWidth, 52]);
      function poe(q, larg) { if (q.width && q.height) zonas.push([q.left - 6, q.top - 6, q.left + (larg || q.width) + 6, q.bottom + 6]); }
      blocos.forEach(function (x) { if (!x.hidden) poe(x.getBoundingClientRect(), x.id === 'placar' && larga ? 360 : 0); });
      trecho.selectNodeContents(frase); poe(trecho.getBoundingClientRect());
    }
    if (window.ResizeObserver) { var obs = new ResizeObserver(function () { mede(); }); [pe, solo, peca].forEach(function (x) { obs.observe(x); }); } else addEventListener('resize', mede);

    /* ---------- da cena para a tela ---------- */
    function tela(p, s) { p.project(ctx.camera); s.x = (p.x * .5 + .5) * ctx.render.L; s.y = (.5 - p.y * .5) * ctx.render.A; s.ok = p.z < 1; return s; }
    function cabeca(i, o) { if (ctx.robos && ctx.robos.cabeca) return ctx.robos.cabeca(i, o); var l = AG[i].lugar; return o.set(l.x, l.y + 1.5, l.z); }
    var topos = AG.map(function () { return { x: 0, y: 0, ok: false }; }), pes = AG.map(function () { return { x: 0, y: 0, ok: false }; });
    function projeta(i) { tela(cabeca(i, v), topos[i]); var l = AG[i].lugar; tela(v2.set(l.x, l.y, l.z), pes[i]); }
    function poeBotao(i) {
      var a = topos[i], b = pes[i], t = botoes[i], L = ctx.render.L, A = ctx.render.A, h = limita(b.y - a.y, 44, A * .8), l = Math.max(44, h * .8);
      t._fora = !a.ok || a.x < 0 || a.x > L || b.y < 40 || a.y > A - 40;
      var x = Math.round(limita(a.x - l / 2, 6, L - l - 6)), y = Math.round(limita(a.y, 6, A - h - 6)); l = Math.round(l); h = Math.round(h);
      if (t._l !== l || t._a !== h) { t._l = l; t._a = h; t.style.width = l + 'px'; t.style.height = h + 'px'; }
      if (t._x !== x || t._y !== y) { t._x = x; t._y = y; t.style.transform = 'translate(' + x + 'px,' + y + 'px)'; }
    }

    /* ---------- etiquetas: poucas, sem bater umas nas outras ---------- */
    var caixa = $('etiquetas'), mudou = AG.map(function () { return -99; }), etqs = [], legs = [], j;
    for (j = 0; j < 6; j++) { var d0 = cria('div', 'etq'); d0.appendChild(cria('i')); d0.appendChild(cria('b')); d0.appendChild(cria('span')); caixa.appendChild(d0); etqs.push({ el: d0, i: -1, desde: 0, l: 0, a: 26, lado: 0, muda: 0, vista: false, x: 0, y: 0 }); }
    for (j = 0; j < 2; j++) { var d1 = cria('div', 'leg'); caixa.appendChild(d1); legs.push({ el: d1, e: null, l: 0, vista: false }); }
    ORQ.em('etapa', function (e) { if (!e.fundo) mudou[e.agente] = R.b; });
    function mostra(o, sim) { if (o.vista !== sim) { o.vista = sim; o.el.classList.toggle('vista', sim); } }
    function escolheEtiquetas() {
      var max = larga ? 6 : 3, plano = ctx.cinema && ctx.cinema.atual, perto = /^(no|motivo|solo|botao|micanga|contra|tapete|alto)$/.test(plano || ''), notas = [];
      for (var i = 0; i < 12; i++) {
        var e = ctx.estados[i], n = 0;
        if (i === focoI) n = 95; else if (i === sobreI) n = 90; else if (R.regendo) n = mira.indexOf(i) >= 0 ? 70 : 0;
        else if (!perto && soloI < 0 && !R.emTutti && !chamada && e.humor === 'trabalhando') { var x = R.b - mudou[i]; n = x >= 0 && x < 5 ? 40 - x : 0; }
        if (n) { for (var k = 0; k < 6; k++) if (etqs[k].i === i) n += 12; notas.push([n, i]); }
      }
      notas.sort(function (a, b) { return b[0] - a[0]; });
      var quer = notas.slice(0, R.regendo ? max : Math.min(max, larga ? 2 : 1)).map(function (x) { return x[1]; });
      etqs.forEach(function (o) { if (o.i >= 0 && quer.indexOf(o.i) < 0 && (Math.abs(R.b - o.desde) > 2 || chamada || R.regendo)) o.i = -1; });
      quer.forEach(function (i) {
        var o = null, k; for (k = 0; k < 6; k++) if (etqs[k].i === i) o = etqs[k];
        if (!o) { for (k = 0; k < 6 && !o; k++) if (etqs[k].i < 0 && !etqs[k].vista) o = etqs[k]; if (!o) return; o.i = i; o.desde = R.b; o.lado = 0; o.el.style.setProperty('--cor', AG[i].cor); }
        var e = ctx.estados[i], inteiro = i === sobreI || i === focoI, txt = (inteiro ? AG[i].nome : AG[i].curto) + '|' + (e.humor === 'duvida' ? 'parou e chamou' : e.humor === 'espera' ? 'espera um sim' : e.texto || (inteiro ? 'descansando' : '')) + (inteiro || R.regendo ? '|' : '|c');
        if (o.txt !== txt) { o.txt = txt; var p = txt.split('|'); o.el.children[1].textContent = p[0]; o.el.children[2].textContent = p[1]; o.el.classList.toggle('curta', p[2] === 'c'); o.l = o.el.offsetWidth; o.a = o.el.offsetHeight; }
      });
    }
    var ocupado = [];
    function cabe(x, y, l, a) {
      if (x < 8 || x + l > ctx.render.L - 8) return false; var k, z;
      for (k = 0; k < zonas.length; k++) { z = zonas[k]; if (x < z[2] && x + l > z[0] && y < z[3] && y + a > z[1]) return false; }
      for (k = 0; k < ocupado.length; k++) { z = ocupado[k]; if (x < z[2] + 6 && x + l > z[0] - 6 && y < z[3] + 6 && y + a > z[1] - 6) return false; }
      return true;
    }
    /* a etiqueta mora na plaquinha com o nome dele: assim não tapa o rosto de ninguém, nem o nome do vizinho */
    var placas = AG.map(function () { return [0, 0, 0]; }), evita = AG.map(function () { return [[0, 0, 0, 0], [0, 0, 0, 0]]; });
    function medeVizinhos() {
      for (var i = 0; i < 12; i++) {
        var l = AG[i].lugar, p = placas[i], e = evita[i], t = topos[i]; projeta(i);
        tela(v2.set(l.x, l.y - .02, l.z + .7), pLeg); p[0] = pLeg.x; p[1] = pLeg.y; tela(v2.set(l.x, l.y - .40, l.z + .7), pLeg); p[2] = pLeg.y;
        var alt = t.ok ? pes[i].y - t.y : 0, meia = alt * .37;
        e[0][0] = t.x - alt * .30; e[0][1] = t.y; e[0][2] = t.x + alt * .30; e[0][3] = t.y + alt * .40;
        e[1][0] = p[0] - meia; e[1][1] = p[1]; e[1][2] = p[0] + meia; e[1][3] = p[2];
      }
    }
    function noVizinho(i, x, y, l, a) { for (var k = 0; k < 12; k++) if (k !== i) for (var j = 0; j < 2; j++) { var z = evita[k][j]; if (z[2] - z[0] > 20 && x < z[2] && x + l > z[0] && y < z[3] && y + a > z[1]) return true; } return false; }
    /* os aros (balões da cena) também ocupam lugar */
    function medeAros() {
      if (!ctx.aros || !ctx.aros._aros) return;
      ctx.aros._aros.forEach(function (a) {
        if (!a.vivo || a.sai >= 0 || a.cabe < .1) return; tela(v2.copy(a.pos), pLeg); if (!pLeg.ok) return;
        var r = a.raioV * a.cabe * 1.1 * ctx.camera.projectionMatrix.elements[5] * .5 * ctx.render.A / Math.max(.2, a.pos.distanceTo(ctx.camera.position)); ocupado.push([pLeg.x - r, pLeg.y - r, pLeg.x + r, pLeg.y + r]);
      });
    }
    var rever = 0;
    function moveEtiquetas(dt) {
      var volta = (rever += dt) > .8; if (volta) rever = 0;
      ocupado.length = 0; var k, o, t, n, x, y, s, f, L = ctx.render.L, tem = false;
      for (k = 0; k < 6; k++) if (etqs[k].i >= 0) tem = true;
      if (tem) { medeVizinhos(); medeAros(); }
      for (k = 0; k < 6; k++) {
        o = etqs[k]; if (o.i < 0) { mostra(o, false); continue; }
        t = topos[o.i]; s = -1; var pl = placas[o.i], alt = pes[o.i].y - t.y;
        if (t.ok && t.x > 0 && t.x < L && t.y > 20 && t.y < ctx.render.A) for (n = 0; n < 5 && s < 0; n++) {   /* logo abaixo da plaquinha, logo acima, direita, esquerda, sobre a cabeça. Fica onde está e, de vez em quando, tenta voltar à primeira */
          f = volta ? n : (o.lado + n) % 5;
          x = f === 2 ? t.x + alt * .36 : f === 3 ? t.x - alt * .36 - o.l : limita((f < 2 ? pl[0] : t.x) - o.l / 2, 10, Math.max(10, L - o.l - 10));
          y = f === 0 ? (pl[2] - pl[1] < 36 ? (pl[1] + pl[2] - o.a) / 2 : pl[2] + 5) : f === 1 ? pl[1] - o.a - 5 : f === 4 ? t.y - o.a - 8 : t.y + alt * .62;
          if (cabe(x, y, o.l, o.a) && !noVizinho(o.i, x, y, o.l, o.a)) s = f;
        }
        if (s < 0) { mostra(o, false); continue; }
        if (s !== o.lado) { o.lado = s; if (o.vista) o.muda = .26; }   /* trocou de lugar: some aqui e aparece lá, sem pulo */
        ocupado.push([x, y, x + o.l, y + o.a]);
        if (o.muda > 0) { o.muda -= dt; mostra(o, false); continue; }
        o.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; mostra(o, true);
      }
      /* legenda que viaja com a entrega */
      var es = ctx.linhas && ctx.linhas.entregas && soloI < 0 && !R.emTutti ? ctx.linhas.entregas() : [], usadas = 0;
      for (k = 0; k < es.length && usadas < 2; k++) {
        var e = es[k]; if (!e.texto || e.k > .97 || e.some > .3) continue;
        o = legs[usadas]; tela(v.copy(e.pos), pLeg); if (!pLeg.ok) continue;
        if (o.txt !== e.texto) { o.txt = e.texto; o.el.textContent = e.texto; o.l = o.el.offsetWidth; }
        x = pLeg.x + 16 + o.l > L - 10 ? pLeg.x - 16 - o.l : pLeg.x + 16; y = pLeg.y - 30;
        if (!cabe(x, y, o.l, 24)) continue;
        o.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; mostra(o, true); ocupado.push([x, y, x + o.l, y + 24]); usadas++;
      }
      for (k = usadas; k < 2; k++) mostra(legs[k], false);
    }
    var pLeg = { x: 0, y: 0, ok: false };

    /* ---------- a pessoa com a batuta ---------- */
    var vel = 0, energia = 0, alcance = $('alcance'), raioA = 0, lista = [];
    ORQ.em('regencia', function (e) { vel = Math.max(vel, Math.min(1, e.vel / 1.4)); });
    function rege(dt) {
      var L = ctx.render.L, A = ctx.render.A, p = ctx.ponteiro, r = limita(Math.min(L, A) * .21, 78, 240), i, x, y, d;
      lista.length = 0; vel *= Math.exp(-2.5 * dt);
      if (p.dentro) {
        x = (p.x * .5 + .5) * L; y = (.5 - p.y * .5) * A;
        for (i = 0; i < 12; i++) { projeta(i); if (!topos[i].ok) continue; d = Math.hypot(topos[i].x - x, (topos[i].y * .6 + pes[i].y * .4) - y); if (d < r) lista.push([d, i]); }
        lista.sort(function (a, b) { return a[0] - b[0]; });
        if (raioA !== r) { raioA = r; alcance.style.width = alcance.style.height = r * 2 + 'px'; }
        alcance.style.transform = 'translate3d(' + (x - r).toFixed(1) + 'px,' + (y - r).toFixed(1) + 'px,0)';
      }
      alcance.classList.toggle('vista', p.dentro);
      mira = lista.slice(0, 4).map(function (q) { return q[1]; }); if (focoI >= 0 && mira.indexOf(focoI) < 0) { mira.push(focoI); vel = Math.max(vel, .6); }
      energia += (Math.max(.3, vel) - energia) * (1 - Math.exp(-6 * dt)); app.R.aponta(mira, mira.length ? energia : 0);
    }

    /* ---------- o que está debaixo do ponteiro ---------- */
    var ultPasso = null, naMao = false;
    function espia() {
      var p = app.passando, k = null; if (p === ultPasso) return; ultPasso = p;
      if (p && aberta && !R.regendo && !folha) k = app.alvo(p);
      sobreI = k && k.tipo === 'agente' && k.i !== soloI ? k.i : -1;
      if (naMao !== !!k) { naMao = !!k; canvas.classList.toggle('pega', naMao); }
    }

    /* ---------- a cada quadro ---------- */
    var t8 = 0, t2 = 0;
    ocio = 0;
    function atualizar(dt) {
      if (!aberta) return;
      ocio += dt; ativo += dt; rolouT += dt; falaT += dt; t8 += dt; t2 += dt;
      ctx.camera.updateMatrixWorld();
      if (R.regendo) rege(dt);
      if (t8 > .13) {
        espia(); marcaFluxos(); cuidaChamado(); atualizaSolo(t8); escolheEtiquetas(); placar(); cuidaDicas(t8);
        if (bilT > 0) { bilT -= t8; if (bilT <= 0) bil.hidden = true; }
        var q = ocio > 14 && soloI < 0 && !chamada && !folha && !R.regendo && !R.pausado && !dica.qual && !(document.activeElement && peca.contains(document.activeElement) && document.activeElement.matches(':focus-visible'));
        if (q !== atualizar.q) { atualizar.q = q; classe('quieto', q); }
        if (fila.length && falaT > 4) { falaT = 0; escreve($('avisos'), fila.shift()); }
        t8 = 0;
      }
      if (t2 > .5) { t2 = 0; medeZonas(); for (var i = 0; i < 12; i++) if (i !== focoI) { projeta(i); poeBotao(i); } }
      moveEtiquetas(dt);
      if (focoI >= 0) { projeta(focoI); poeBotao(focoI); }
      /* quem está em foco ou debaixo do ponteiro acende na cena também */
      if (focoI >= 0) ctx.estados[focoI].luz = Math.max(ctx.estados[focoI].luz, .95);
      if (sobreI >= 0) ctx.estados[sobreI].luz = Math.max(ctx.estados[sobreI].luz, .9);
    }
    return { atualizar: atualizar, comeca: comeca, avisa: avisa };
  };
})();
