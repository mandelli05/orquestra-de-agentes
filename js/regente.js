/* Orquestra de Agentes · regente
   O motor da peça. Lê as partituras (fluxos), dá a entrada de cada agente na batida, deixa vários fluxos
   correrem ao mesmo tempo, espera a decisão de uma pessoa e, quando dá nó, para só o ramo afetado.
   Regra da casa: nada se mexe na cena sem um evento daqui por trás.

   Eventos (ORQ.em). Todos levam também b (batida) e t (segundos); fundo = true quando o fluxo corre em segundo plano:
     compasso   { n }                                  a cada 4 batidas
     pulso      { n }                                  a cada meia batida (colcheia)
     nota       { agente, n, forca, dedo }             o agente tocou (som, fio vibrando, robô acentuando); dedo = veio da pessoa
     etapa      { agente, etapa, texto, dur, missao }  começou uma etapa do trabalho
     descansa   { agente }                             terminou a parte dele
     entrega    { de, para, texto, dur, cor, missao }  um passa o trabalho ao outro. de/para = índice, 'maestro' ou 'fora' (de fora do palco)
     ferramenta { agente, sistema, nome, dur }         o agente usa um sistema (aparece no bastidor)
     confere    { agente, texto, ok, n, total }        uma conferência passou ou não
     relogio    { agente, hora }                       a rotina chegou no horário
     aprovacao  { aberta, agente, texto, sim, nao }    o fluxo parou e espera uma pessoa (botão dourado)
     aprovado   { agente, sim, por }                   por = 'voce' ou 'maestro'
     no         { agente, texto, sim, nao }            deu nó: só este agente para, os outros seguem
     desatado   { agente, sim, por }
     estudio    { fase }                               os 20 que fizeram a cena: 'sai', 'volta', 'borda', 'fim'
     missao     { id, nome, fase, texto }              fase = 'comeca' | 'termina'
     frase      { texto, final }                       legenda da cena
     tutti      { fase, naipe, cedo, ja, barras }      'prepara' | 'naipe' | 'cheio' | 'apice' | 'termina'; cedo = a pessoa pediu outra coisa;
                                                       no 'apice': ja = começa neste compasso (sem as entradas), barras = quantos compassos dura
     solo       { agente }                             -1 = saiu do solo
     batuta     { sim } */
(function () {
  'use strict';
  var ORQ = window.ORQ, m = ORQ.m;

  /* ---------- partituras ----------
     [batida, tipo, ...]
     p  = etapa(agente, n, duração)         e  = entrega(de, para, texto)          s  = sistema(agente, sistema, duração)
     c  = confere(agente, texto, ok, n, total)   ap = aprovação(agente, pergunta, sim, não)   no = nó(agente, motivo, sim, não)
     h  = relógio(agente, hora)             f  = frase(texto)                      est = estúdio(fase)      fim(texto) */
  ORQ.missoes = [
    { id: 'produto', nome: 'Produto novo', padrao: 'Em paralelo, com aprovação',
      resumo: 'Um link entra. O Cadastrador pesquisa enquanto o Designer monta as imagens. Com o sim de uma pessoa, o anúncio vai para cinco canais.',
      partitura: [
        [0, 'f', 'Chegou um produto novo.'],
        [0, 'e', 'maestro', 'cadastro', 'link do produto'],
        [1.5, 'p', 'cadastro', 0, 1.5],
        [3, 'e', 'cadastro', 'imagens', 'pede as imagens'],
        [3, 'p', 'cadastro', 1, 4], [3.5, 's', 'cadastro', 'ml', 1.5], [5, 's', 'cadastro', 'shopee', 1.5],
        [4.5, 'p', 'imagens', 0, 1.5], [6, 'p', 'imagens', 1, 2], [8, 'p', 'imagens', 2, 4],
        [4.5, 'f', 'Um pesquisa. O outro monta as imagens. Ao mesmo tempo.'],
        [7, 'p', 'cadastro', 2, 2], [9, 'p', 'cadastro', 3, 4],
        [12, 'p', 'imagens', 3, 1.5], [13, 'e', 'imagens', 'cadastro', '10 imagens'],
        [14.5, 'ap', 'cadastro', 'Publicar em cinco canais?', 'Publicar', 'Deixar em rascunho'],
        [15, 'f', 'Aprovado. Agora vai para os cinco canais.'],
        [15, 'p', 'cadastro', 4, 5],
        [15.25, 's', 'cadastro', 'ml', 3], [15.75, 's', 'cadastro', 'shopee', 3], [16.25, 's', 'cadastro', 'amazon', 3], [16.75, 's', 'cadastro', 'magalu', 3], [17.25, 's', 'cadastro', 'tiktok', 3],
        [20.5, 'fim', 'Anúncio no ar em cinco canais.']
      ],
      nao: [[.5, 'f', 'Fica em rascunho. Nada foi publicado.'], [4, 'fim', 'Nada foi publicado.']] },

    { id: 'no', nome: 'Deu nó', padrao: 'Trava de segurança, pessoa decide',
      resumo: 'O valor da nota não bate com o da venda. O Fiscal não arrisca: para e chama uma pessoa. Os outros continuam.',
      partitura: [
        [0, 'f', 'Uma venda foi cancelada. O Fiscal confere antes de agir.'],
        [0, 'p', 'notas', 1, 1.5], [.5, 's', 'notas', 'erp', 1.5],
        [1.5, 'p', 'notas', 2, 4],
        [2, 'c', 'notas', 'empresa', true, 1, 5], [3, 'c', 'notas', 'status', true, 2, 5], [4, 'c', 'notas', 'cliente', true, 3, 5], [5, 'c', 'notas', 'valor', false, 4, 5],
        [5.5, 'no', 'notas', 'O valor não bate.', 'Corrigir a nota', 'Não cancelar'],
        [6, 'f', 'Uma pessoa olhou e decidiu. O trabalho segue.'],
        [6, 'e', 'maestro', 'reemissor', 'corrigir a nota'],
        [7.5, 'p', 'reemissor', 0, 1.5], [9, 'p', 'reemissor', 1, 1.5], [10.5, 'p', 'reemissor', 2, 2], [10.5, 's', 'reemissor', 'erp', 2], [12.5, 'p', 'reemissor', 3, 2],
        [15, 'fim', 'Nota corrigida, com aval de gente.']
      ],
      nao: [[.5, 'f', 'Nada foi cancelado. A loja resolve com calma.'], [4, 'fim', 'Nada foi cancelado.']] },

    { id: 'cancelada', nome: 'Venda cancelada', padrao: 'Em cadeia, com conferência',
      resumo: 'O Fiscal acha a nota, confere cinco pontos, cancela e passa os itens para o agente de estoque.',
      partitura: [
        [0, 'h', 'notas', '8h47'],
        [0, 'f', '8h47. Venda cancelada, a nota precisa cair junto.'],
        [0, 'p', 'notas', 0, 2], [.5, 's', 'notas', 'erp', 1.5],
        [2, 'p', 'notas', 1, 1.5],
        [3.5, 'p', 'notas', 2, 5],
        [4, 'c', 'notas', 'empresa', true, 1, 5], [5, 'c', 'notas', 'status', true, 2, 5], [6, 'c', 'notas', 'cliente', true, 3, 5], [7, 'c', 'notas', 'valor', true, 4, 5], [8, 'c', 'notas', 'prazo', true, 5, 5],
        [4, 'f', 'Cinco conferências antes de agir.'],
        [8.5, 'p', 'notas', 3, 2], [8.75, 's', 'notas', 'erp', 1.75],
        [10.5, 'e', 'notas', 'estoque', 'itens da nota'],
        [12, 'f', 'O estoque volta para a loja certa.'],
        [12, 'p', 'estoque', 0, 1.5], [13.5, 'p', 'estoque', 1, 2], [13.5, 's', 'estoque', 'erp', 2], [15.5, 'p', 'estoque', 2, 1.5], [17, 'p', 'estoque', 3, 1.5],
        [19, 'fim', 'Nota cancelada. Estoque no lugar.']
      ] },

    { id: 'cliente', nome: 'Cliente chamou', padrao: 'Atendimento em paralelo',
      resumo: 'WhatsApp e marketplaces ao mesmo tempo. O caso duvidoso vai para a equipe.',
      partitura: [
        [0, 'f', 'Chegam mensagens por vários canais.'],
        [0, 'e', 'fora', 'whats', 'mensagem'], [.5, 'e', 'fora', 'sac', 'pergunta'],
        [1.5, 'p', 'whats', 0, 1.5], [1.5, 's', 'whats', 'zap', 1.5], [2, 'p', 'sac', 0, 1.5], [2, 's', 'sac', 'ml', 1.5],
        [3, 'p', 'whats', 1, 1.5], [3.5, 'p', 'sac', 1, 2], [3.75, 's', 'sac', 'shopee', 1.5],
        [4.5, 'p', 'whats', 2, 2.5], [4.5, 's', 'whats', 'loja', 2], [5.5, 'p', 'sac', 2, 2],
        [7, 'p', 'whats', 3, 2.5], [7, 's', 'whats', 'zap', 2], [7.5, 'p', 'sac', 3, 2], [7.5, 's', 'sac', 'ml', 2],
        [9.5, 'e', 'whats', 'maestro', 'caso duvidoso'],
        [9.5, 'f', 'Caso duvidoso vai para a equipe.'],
        [13, 'fim', 'Clientes respondidos. A dúvida foi para gente.']
      ] },

    { id: 'rotina', nome: 'Rotina do dia', padrao: 'Tarefas agendadas',
      resumo: 'Cada um entra na sua hora: prazos às 8h37, e-mail às 11h52, carrinhos às 13h09.',
      partitura: [
        [0, 'h', 'prazos', '8h37'], [0, 'f', '8h37. O Vigia confere as entregas.'],
        [0, 'p', 'prazos', 0, 2], [.75, 's', 'prazos', 'loja', 1.5], [2, 'p', 'prazos', 1, 2], [4, 'p', 'prazos', 2, 2], [6, 'p', 'prazos', 3, 2], [6.5, 's', 'prazos', 'gmail', 1.5],
        [6, 'h', 'reengaja', '11h52'], [6, 'f', '11h52. O e-mail de ofertas sai.'],
        [6, 'p', 'reengaja', 0, 2], [8, 'p', 'reengaja', 1, 1.5], [9.5, 'p', 'reengaja', 2, 2], [9.5, 's', 'reengaja', 'gmail', 2], [11.5, 'p', 'reengaja', 3, 1.5],
        [11, 'h', 'carrinho', '13h09'], [11, 'f', '13h09. Hora de lembrar dos carrinhos.'],
        [11, 'p', 'carrinho', 0, 1.5], [12.5, 'p', 'carrinho', 1, 2], [12.5, 's', 'carrinho', 'loja', 2], [14.5, 'p', 'carrinho', 2, 1.5], [16, 'p', 'carrinho', 3, 1.5],
        [16, 'e', 'carrinho', 'maestro', 'lembrete'],
        [18.5, 'fim', 'Cada um na sua hora, sem ninguém lembrar.']
      ] },

    { id: 'video', nome: 'Vídeo para Reels', padrao: 'Passagem de bastão',
      resumo: 'O Montador define as etapas e o Editor executa: corta, vira vertical, põe legenda.',
      partitura: [
        [0, 'f', 'Um vídeo bruto vira Reels.'],
        [0, 'e', 'maestro', 'fluxo', 'referências'],
        [1.5, 'p', 'fluxo', 0, 1.5], [3, 'p', 'fluxo', 1, 1.5], [4.5, 'p', 'fluxo', 2, 2],
        [6, 'e', 'fluxo', 'editor', 'plano de edição'], [6.5, 'p', 'fluxo', 3, 2],
        [7.5, 'p', 'editor', 0, 1.5], [9, 'p', 'editor', 1, 2], [11, 'p', 'editor', 2, 2], [13, 'p', 'editor', 3, 2], [15, 'p', 'editor', 4, 1.5],
        [17, 'fim', 'Reels pronto. O original continua intacto.']
      ] },

    { id: 'bastidores', nome: 'Bastidores', padrao: 'Abrir e juntar (fan-out, fan-in)',
      resumo: 'Esta cena também foi feita por agentes: 12 pesquisaram e 8 desenharam.',
      partitura: [
        [0, 'f', 'Quem fez esta cena? Também foram agentes.'],
        [0, 'est', 'sai'], [2.5, 'f', '12 saíram para pesquisar, cada um com um assunto.'],
        [8, 'est', 'volta'], [8, 'f', 'Voltaram com as referências.'],
        [12, 'est', 'borda'], [12, 'f', '8 designers construíram.'],
        [20, 'est', 'fim'],
        [21, 'fim', '20 agentes, uma pessoa regendo.']
      ] }
  ];
  ORQ.missao = {};
  ORQ.missoes.forEach(function (x) {
    ORQ.missao[x.id] = x; x.agentes = [];
    x.partitura.forEach(function (n) {
      if ('pschno'.indexOf(n[1]) >= 0 || n[1] === 'ap') { var i = ORQ.indice[n[2]]; if (i !== undefined && x.agentes.indexOf(i) < 0) x.agentes.push(i); }
    });
  });

  /* apresentação automática: um fluxo na frente e outros correndo atrás, ao mesmo tempo */
  ORQ.programa = [
    { toca: 'produto', fundo: ['cliente', 'cancelada'] },
    { toca: 'no', fundo: ['video', 'cliente', 'rotina'] },
    { toca: 'tutti' },
    { toca: 'rotina', fundo: ['video', 'cancelada'] },
    { toca: 'cliente', fundo: ['rotina', 'cancelada', 'video'] },
    { toca: 'bastidores', fundo: ['cliente', 'cancelada'] },
    { toca: 'cancelada', fundo: ['video', 'cliente'] },
    { toca: 'tutti' },
    { toca: 'video', fundo: ['cliente', 'rotina'] }
  ];

  function idx(x) { return typeof x === 'number' ? x : (ORQ.indice[x] === undefined ? x : ORQ.indice[x]); }

  ORQ.criarRegente = function (ctx) {
    var est = ctx.estados = ORQ.agentes.map(function () {
      return {
        atividade: 0,      /* 0..1 suavizado: está trabalhando? */
        alvo: 0,           /* 0 ou 1 */
        humor: 'ocioso',   /* 'ocioso' | 'trabalhando' | 'espera' (quer um sim) | 'duvida' (deu nó) | 'feliz' (acabou) */
        etapa: -1, texto: '', ini: 0, dur: 1, progresso: 0,
        acento: 0,         /* 1 na hora em que toca, cai rápido */
        susto: 0,          /* 1 quando a pessoa dedilha o fio dele, cai rápido */
        carga: 1,          /* linha no carretel: esvazia trabalhando, enche descansando */
        luz: .4,           /* quanto o agente deve aparecer (já considera nó, solo e entrada). Use para brilho e penumbra */
        presenca: 1,       /* 0 = ainda não entrou em cena, 1 = presente */
        foco: 0,           /* 1 quando está em solo */
        livreEm: 0, missao: ''
      };
    });
    var clima = ctx.clima = {
      tensao: 0,           /* 0..1: tem nó aberto */
      espera: 0,           /* 0..1: tem aprovação aberta */
      tutti: 0,            /* 0..1: todos tocando */
      solo: 0,             /* 0..1: alguém em solo */
      palco: 1, maestro: 1, tapete: 1   /* 0..1: entrada em cena de cada parte (a abertura anima isto) */
    };
    var R = {
      t: 0, b: 0, ativas: [], automatico: true, pausado: false, soloI: -1, regendo: false, energia: 0, emTutti: false,
      velocidade: 1, historico: null, clima: clima,
      paciencia: 14        /* batidas esperando uma pessoa antes de o maestro (que também é gente) decidir */
    };
    var pulsoN = -1, proximo = 0, folga = 5, TU = null, fundoNow = false, fimTutti = -999;

    function emite(n, d) {
      d = d || {}; d.b = R.b; d.t = R.t; if (fundoNow) d.fundo = true;
      if (R.historico) R.historico.push([n, d]);
      ORQ.emite(n, d);
    }
    R.emite = emite;

    function etapa(i, n, dur, missao, texto) {
      var e = est[i], a = ORQ.agentes[i];
      if (e.humor === 'duvida' || e.humor === 'espera') return;
      e.alvo = 1; e.humor = 'trabalhando'; e.etapa = n; e.texto = texto || a.etapas[n] || ''; e.ini = R.b; e.dur = dur; e.progresso = 0; e.livreEm = R.b + dur; e.missao = missao || '';
      emite('etapa', { agente: i, etapa: n, texto: e.texto, dur: dur, missao: missao });
    }
    function trava(M, tipo, i, x) {
      var e = est[i];
      e.alvo = 1; e.humor = tipo === 'no' ? 'duvida' : 'espera'; e.texto = x[3]; e.livreEm = Infinity; e.progresso = 0; e.missao = M.id;
      /* nó é sempre assunto da pessoa, mesmo num fluxo que corre atrás; aprovação de fluxo do fundo o maestro resolve sem chamar ninguém */
      M.pend = { tipo: tipo, agente: i, texto: x[3], sim: x[4] || 'Pode seguir', nao: x[5] || '', missao: M.id, desdeB: R.b, fundo: M.fundo && tipo !== 'no' };
      if (tipo === 'no') { var atras = fundoNow; fundoNow = false; emite('no', { agente: i, texto: x[3], sim: M.pend.sim, nao: M.pend.nao, missao: M.id }); fundoNow = atras; }
      else emite('aprovacao', { aberta: true, agente: i, texto: x[3], sim: M.pend.sim, nao: M.pend.nao, missao: M.id });
    }

    var faz = {
      p: function (M, x) { etapa(idx(x[2]), x[3], x[4], M.id); },
      e: function (M, x) {
        var de = idx(x[2]), para = idx(x[3]);
        emite('entrega', { de: de, para: para, texto: x[4], dur: 1.5, cor: typeof de === 'number' ? ORQ.agentes[de].cor : de === 'maestro' ? ORQ.cor.ouroClaro : ORQ.cor.creme, missao: M.id });
      },
      s: function (M, x) { emite('ferramenta', { agente: idx(x[2]), sistema: x[3], nome: ORQ.sistema[x[3]].nome, dur: x[4], missao: M.id }); },
      c: function (M, x) { emite('confere', { agente: idx(x[2]), texto: x[3], ok: x[4], n: x[5], total: x[6], missao: M.id }); },
      ap: function (M, x) { trava(M, 'aprovacao', idx(x[2]), x); },
      no: function (M, x) { trava(M, 'no', idx(x[2]), x); },
      h: function (M, x) { emite('relogio', { agente: idx(x[2]), hora: x[3], missao: M.id }); },
      f: function (M, x) { emite('frase', { texto: x[2], missao: M.id }); },
      est: function (M, x) { emite('estudio', { fase: x[2] }); },
      fim: function (M, x) { M.acabou = true; emite('frase', { texto: x[2], missao: M.id, final: true }); emite('missao', { id: M.id, nome: M.nome, fase: 'termina', texto: x[2] }); }
    };

    function comeca(def, o) {
      o = o || {};
      var M = { id: def.id, nome: def.nome, def: def, P: def.partitura, ini: R.b, k: 0, atraso: 0, pend: null, fundo: !!o.fundo, total: def.partitura[def.partitura.length - 1][0] };
      R.ativas.push(M); fundoNow = M.fundo;
      emite('missao', { id: M.id, nome: M.nome, fase: 'comeca' });
      fundoNow = false;
      return M;
    }
    /* toca um fluxo. o.fundo = corre atrás, sem legenda nem câmera; o.junto = entra ao lado do que já está na frente */
    R.toca = function (id, o) {
      if (id === 'tutti') return R.tutti();
      var def = ORQ.missao[id], i;
      if (!def) return false;
      for (i = 0; i < R.ativas.length; i++) if (R.ativas[i].id === id) {
        if (R.ativas[i].fundo && !(o && o.fundo)) R.ativas.splice(i, 1); else return false;   /* estava ao fundo: volta do começo, na frente */
        break;
      }
      if (o && o.fundo) { if (def.agentes.some(function (a) { return est[a].alvo || R.ativas.some(function (M) { return M.def.agentes.indexOf(a) >= 0; }); })) return false; }
      else R.ativas = R.ativas.filter(function (M) {  /* quem disputa o mesmo agente sai */
        var briga = M.def.agentes.some(function (a) { return def.agentes.indexOf(a) >= 0; });
        if (briga) solta(M); else if (!(o && o.junto)) M.fundo = true;   /* quem não disputa continua o trabalho, atrás */
        return !briga;
      });
      folga = 0; comeca(def, o);
      return true;
    };
    function solta(M) {
      var atras = fundoNow; fundoNow = M.fundo;
      if (M.pend) { var e = est[M.pend.agente], p = M.pend; M.pend = null; e.humor = 'ocioso'; e.alvo = 0; e.livreEm = R.b; emite(p.tipo === 'no' ? 'desatado' : 'aprovado', { agente: p.agente, sim: false, por: 'maestro', missao: M.id }); }
      emite('missao', { id: M.id, nome: M.nome, fase: 'termina', texto: '' }); fundoNow = atras;
    }

    /* a pessoa dá um nó em qualquer agente: ele para no limite real dele e chama gente */
    R.daNo = function (i) {
      i = idx(i); var a = ORQ.agentes[i], e = est[i];
      if (e.humor === 'duvida' || e.humor === 'espera') return false;
      R.ativas = R.ativas.filter(function (M) { var b = M.def.agentes.indexOf(i) >= 0 && M.id !== 'nodado'; if (b) solta(M); return !b; });
      if (R.ativas.some(function (M) { return M.id === 'nodado'; })) return false;
      folga = 0;
      comeca({ id: 'nodado', nome: 'Você deu um nó', agentes: [i], partitura: [
        [0, 'f', 'Você deu um nó no trabalho de ' + a.curto + '.'],
        [0, 'p', i, 0, 1.5], [1.5, 'no', i, a.no, 'Resolver', 'Deixar parado'],
        [2, 'f', 'Resolvido por gente. Ele volta de onde parou.'], [2, 'p', i, 1, 2], [4, 'p', i, 2, 2],
        [6.5, 'fim', 'Só ele parou. Os outros seguiram.']
      ], nao: [[.5, 'f', 'Fica parado até alguém resolver.'], [3.5, 'fim', 'Melhor parado do que errado.']] });
      return true;
    };

    /* ---------- tutti ----------
       preparação em silêncio, entrada naipe por naipe, todos juntos, um nó que para só um deles, decisão, ápice.
       o.direto = respira e já entra no ápice, com os 12 de uma vez; o.apice = batidas de ápice (16) */
    var CRUZADAS = [['cadastro', 'imagens'], ['notas', 'estoque'], ['whats', 'maestro'], ['fluxo', 'editor'], ['fora', 'sac'], ['imagens', 'cadastro'], ['maestro', 'reemissor'], ['fora', 'whats'], ['estoque', 'maestro'], ['maestro', 'cadastro'], ['prazos', 'maestro'], ['editor', 'maestro']];
    R.tutti = function (o) {
      if (R.emTutti) return false;
      o = o || {};
      R.ativas.forEach(solta); R.ativas = [];
      R.emTutti = true; folga = 0;
      TU = { ini: Math.ceil(R.b / 4) * 4, fase: 'prepara', direto: !!o.direto, dura: o.apice || 16, cedo: false, prox: ORQ.agentes.map(function () { return Infinity; }), et: ORQ.agentes.map(function (a, i) { return i % 3; }), comNo: o.no === undefined ? ORQ.indice.notas : o.no, cruz: 0, naipe: 0, atraso: 0, pend: null };
      est.forEach(function (e) { if (e.humor !== 'duvida') { e.alvo = 0; e.livreEm = R.b; } });
      emite('missao', { id: 'tutti', nome: 'Tutti', fase: 'comeca' });
      emite('tutti', { fase: 'prepara' });
      emite('frase', { texto: 'Agora, todos juntos.', missao: 'tutti' });
      return true;
    };
    /* a pessoa pediu outra coisa: fecha o compasso, resolve o nó se houver e devolve o palco. Devolve quantas batidas faltam */
    R.fechaTutti = function () {
      if (!TU) return 0;
      if (TU.pend) R.decide(true, 'maestro');
      var subiu = !!TU.fim, mudo = TU.fase === 'prepara'; TU.fase = 'apice'; TU.cedo = true;
      TU.fim = mudo ? R.b : Math.min(TU.fim || Infinity, Math.ceil((R.b + .5) / 4) * 4 + 4);   /* ninguém tocou ainda: sai na hora */
      if (!subiu && !mudo) emite('tutti', { fase: 'apice', cedo: true });
      return TU.fim - R.b;
    };
    function rodaTutti() {
      if (!TU) return;
      var pos = R.b - TU.ini, i;
      function vai(f) { TU.fase = f; }
      if (TU.fase === 'prepara' && pos >= 0) {
        vai(TU.direto ? 'apice' : 'naipes');
        if (TU.direto) for (i = 0; i < est.length; i++) TU.prox[i] = R.b + (i % 4) * .25;
      }
      if (TU.fase === 'naipes') {
        while (TU.naipe < 4 && pos >= TU.naipe * 4) {
          var nome = ORQ.naipes[TU.naipe];
          emite('tutti', { fase: 'naipe', naipe: nome.id, n: TU.naipe });
          emite('frase', { texto: nome.nome + '.', missao: 'tutti' });
          ORQ.agentes.filter(function (a) { return a.naipe === nome.id; }).forEach(function (a, k) { TU.prox[a.i] = R.b + k * .5; });
          TU.naipe++;
        }
        if (pos >= 16) { vai('cheio'); emite('tutti', { fase: 'cheio' }); emite('frase', { texto: '12 agentes trabalhando ao mesmo tempo.', missao: 'tutti' }); }
      }
      if (TU.fase === 'cheio' && pos >= 24) {
        if (TU.comNo !== null && TU.comNo >= 0) {
          vai('no'); i = TU.comNo; est[i].humor = 'ocioso';
          TU.pend = { tipo: 'no', agente: i, texto: ORQ.agentes[i].no, sim: 'Resolver', nao: '', missao: 'tutti', desdeB: R.b, limite: 10 };
          est[i].alvo = 1; est[i].humor = 'duvida'; est[i].texto = ORQ.agentes[i].no; est[i].livreEm = Infinity; TU.prox[i] = Infinity;
          emite('no', { agente: i, texto: ORQ.agentes[i].no, sim: 'Resolver', nao: '', missao: 'tutti' });
          emite('frase', { texto: 'Um parou. Os outros onze seguem.', missao: 'tutti' });
        } else vai('apice');
      }
      if (TU.fase === 'apice' && !TU.fim) { TU.fim = (TU.direto ? TU.ini : Math.ceil(R.b / 4) * 4) + TU.dura; emite('tutti', { fase: 'apice', ja: TU.direto, barras: TU.dura / 4 }); }
      if (TU.fase === 'apice' && R.b >= TU.fim) {
        var cedo = TU.cedo; TU = null; R.emTutti = false; fimTutti = R.b; if (!cedo) folga = -5;      /* a frase bordada fica em cena antes do próximo número */
        emite('tutti', { fase: 'termina', cedo: cedo });
        if (!cedo) emite('frase', { texto: 'Onde tem rotina, eu coloco agentes.', missao: 'tutti', final: true });
        emite('missao', { id: 'tutti', nome: 'Tutti', fase: 'termina', texto: cedo ? '' : 'Onde tem rotina, eu coloco agentes.' });
        return;
      }
      for (i = 0; i < est.length; i++) {
        if (R.b >= TU.prox[i] && !(TU.fim && R.b > TU.fim - 1)) {
          var a = ORQ.agentes[i], d = 1.5 + ((i * 7 + TU.et[i] * 5) % 4) * .5;
          etapa(i, TU.et[i] % a.etapas.length, d, 'tutti'); TU.et[i]++; TU.prox[i] = R.b + d;
        }
      }
      if (TU.fase !== 'prepara' && TU.fase !== 'naipes' && pos - 16 >= TU.cruz) {
        var c = CRUZADAS[TU.cruz % CRUZADAS.length]; TU.cruz++;
        if (!TU.pend || (idx(c[0]) !== TU.pend.agente && idx(c[1]) !== TU.pend.agente)) faz.e({ id: 'tutti' }, [0, 'e', c[0], c[1], '']);
      }
    }

    /* ---------- decisões ---------- */
    /* primeiro as que esperam a pessoa (a do cartão é a primeira), depois as do fundo */
    R.pendencias = function () {
      var l = R.ativas.filter(function (M) { return M.pend; }).map(function (M) { return M.pend; });
      if (TU && TU.pend) l.unshift(TU.pend);
      return l.filter(function (p) { return !p.fundo; }).concat(l.filter(function (p) { return p.fundo; }));
    };
    R.pendencia = function () { return R.pendencias()[0] || null; };
    /* a pessoa decide a pendência da vez (ou a que ela apontou, em qual). sim = segue, não = fica parado com segurança */
    R.decide = function (sim, por, qual) {
      var p = qual || R.pendencia(); if (!p) return false;
      var atras = fundoNow; fundoNow = !!p.fundo; var foi = resolve(p, sim, por); fundoNow = atras; return foi;
    };
    function resolve(p, sim, por) {
      sim = sim !== false; por = por || 'voce';
      var e = est[p.agente];
      e.humor = 'feliz'; e.felizAte = R.b + 2; e.alvo = 0; e.livreEm = R.b;
      emite(p.tipo === 'no' ? 'desatado' : 'aprovado', { agente: p.agente, sim: sim, por: por, missao: p.missao });
      if (p.tipo !== 'no') emite('aprovacao', { aberta: false, agente: p.agente, missao: p.missao });
      if (TU && TU.pend === p) {
        TU.pend = null; TU.prox[p.agente] = R.b + 1; TU.fase = 'apice';
        emite('frase', { texto: por === 'voce' ? 'Você resolveu. A orquestra inteira volta.' : 'Uma pessoa resolveu. A orquestra inteira volta.', missao: 'tutti' });
        return true;
      }
      R.ativas.forEach(function (M) {
        if (M.pend !== p) return;
        M.pend = null;
        if (sim || !M.def.nao) M.atraso += R.b - p.desdeB;
        else { M.P = M.def.nao; M.k = 0; M.ini = R.b; M.atraso = 0; }
      });
      return true;
    }

    R.solo = function (i) { R.soloI = i === null || i === undefined ? -1 : idx(i); emite('solo', { agente: R.soloI }); };
    /* a pessoa pegou a batuta: quem estiver na mira toca */
    R.rege = function (sim) { R.regendo = !!sim; R.energia = 0; if (!sim) R.mira = null; emite('batuta', { sim: R.regendo }); };
    R.aponta = function (lista, energia) { R.mira = lista; R.energia = m.limita(energia, 0, 1); };
    /* a pessoa passou o dedo no fio do agente: ele reage e adianta uma etapa */
    R.cutuca = function (i, forca) {
      var e = est[i]; e.susto = 1; e.acento = 1;
      emite('nota', { agente: i, n: Math.max(0, pulsoN), forca: forca || .7, dedo: true });
      if (!e.alvo) etapa(i, (e.ult === undefined ? 0 : e.ult + 1) % ORQ.agentes[i].etapas.length, 1.5, 'dedo');
      e.ult = e.etapa;
    };

    R.reinicia = function () {
      R.ativas = []; TU = null; R.emTutti = false; fimTutti = -999; proximo = 0; folga = 5; pulsoN = -1; R.t = 0; R.b = 0;
      est.forEach(function (e) { e.alvo = 0; e.humor = 'ocioso'; e.etapa = -1; e.texto = ''; e.atividade = 0; e.acento = 0; e.livreEm = 0; e.carga = 1; });
    };

    R.avancar = function (dt) {
      if (R.pausado) dt = 0;
      dt *= R.velocidade;
      R.t += dt; R.b = R.t / ORQ.batida;
      var i, e;

      /* fluxos em andamento */
      R.ativas.slice().forEach(function (M) {
        if (M.pend) return;
        var pos = R.b - M.ini - M.atraso;
        fundoNow = M.fundo;
        while (M.k < M.P.length && M.P[M.k][0] <= pos && !M.pend && !M.acabou) { var x = M.P[M.k++]; faz[x[1]](M, x); }
        fundoNow = false;
        M.pos = pos;
      });
      R.ativas = R.ativas.filter(function (M) { return !M.acabou; });
      rodaTutti();
      if (!R.regendo) R.pendencias().forEach(function (p) { if (R.b - p.desdeB >= (p.limite || R.paciencia)) R.decide(true, 'maestro', p); });   /* cada uma no seu tempo; a interface pode dar mais com p.limite */

      /* quem terminou a parte descansa; brilho, carga e humor de cada um */
      var temNo = false, temAp = false;
      R.pendencias().forEach(function (q) { if (q.tipo === 'no') temNo = true; else temAp = true; });
      for (i = 0; i < est.length; i++) {
        e = est[i];
        if (R.regendo && R.mira && R.mira.indexOf(i) >= 0 && R.b >= e.livreEm) etapa(i, (e.etapa + 1) % ORQ.agentes[i].etapas.length, 2, 'batuta');
        if (e.alvo && R.b >= e.livreEm + .05) { e.alvo = 0; e.humor = 'feliz'; e.felizAte = R.b + 2; emite('descansa', { agente: i }); }
        if (e.humor === 'feliz' && !e.alvo && R.b > (e.felizAte || 0)) { e.humor = 'ocioso'; e.etapa = -1; e.texto = ''; }
        e.atividade = m.segue(e.atividade, e.alvo, 5, dt);
        e.progresso = e.humor === 'trabalhando' ? m.limita((R.b - e.ini) / e.dur, 0, 1) : 0;
        e.acento = m.segue(e.acento, 0, 7, dt); e.susto = m.segue(e.susto, 0, 3, dt);
        e.carga = m.segue(e.carga, e.humor === 'trabalhando' ? .45 : 1, e.humor === 'trabalhando' ? .12 : .5, dt);
        var luz = e.alvo ? 1 : .42;
        if (temNo && e.humor !== 'duvida') luz *= .55;
        if (R.soloI >= 0 && R.soloI !== i) luz *= .3;
        if (R.soloI === i) luz = 1;
        e.luz = m.segue(e.luz, luz * e.presenca, 5, dt);
        e.foco = m.segue(e.foco, R.soloI === i ? 1 : 0, 5, dt);
      }
      clima.tensao = m.segue(clima.tensao, temNo ? 1 : 0, temNo ? 6 : 3, dt);
      clima.espera = m.segue(clima.espera, temAp ? 1 : 0, 4, dt);
      clima.tutti = m.segue(clima.tutti, R.emTutti && TU.fase !== 'prepara' ? (TU.fase === 'apice' ? 1 : TU.fase === 'no' ? .35 : .25 + .15 * TU.naipe) : 0, 2.5, dt);
      clima.solo = m.segue(clima.solo, R.soloI >= 0 ? 1 : 0, 5, dt);

      /* pulso de colcheia: quem está trabalhando toca conforme o próprio ritmo */
      var n = Math.floor(R.b * 2);
      while (pulsoN < n) {
        pulsoN++;
        emite('pulso', { n: pulsoN });
        if (pulsoN % 8 === 0) emite('compasso', { n: pulsoN / 8 });
        for (i = 0; i < est.length; i++) {
          e = est[i];
          if (e.alvo && e.humor === 'trabalhando') {
            var r = ORQ.agentes[i].ritmo || 'x.x.x.x.', c = r[pulsoN % r.length];
            if (c !== '.') { var f = c === 'X' ? 1 : .7; e.acento = f; emite('nota', { agente: i, n: pulsoN, forca: f * (R.regendo ? .5 + .5 * R.energia : temNo ? .45 : 1) }); }
          }
        }
      }

      /* apresentação automática: quando a frente fica vazia, entra o próximo número do programa */
      var frente = R.ativas.some(function (M) { return !M.fundo; });
      if (R.automatico && !R.regendo && !frente && !R.emTutti) {
        folga += dt / ORQ.batida;
        if (folga > 5) {
          folga = 0; var N = ORQ.programa[proximo++ % ORQ.programa.length];
          if (N.toca === 'tutti' && R.b - fimTutti < 60) N = ORQ.programa[proximo++ % ORQ.programa.length];      /* acabou de ter um: não repete em seguida */
          R.toca(N.toca); (N.fundo || []).forEach(function (f) { R.toca(f, { fundo: true }); });
        }
      } else folga = 0;

      /* o palco nunca esvazia: enquanto um fluxo está na frente, outros agentes seguem com o trabalho deles */
      if (R.fundoVivo && frente && !R.emTutti && !R.regendo && R.trabalhando() < 4) {
        vazio += dt / ORQ.batida;
        if (vazio > 1.5) { vazio = 0; for (i = 0; i < FUNDOS.length; i++) if (R.toca(FUNDOS[(giro + i) % FUNDOS.length], { fundo: true })) { giro += i + 1; break; } }
      } else vazio = 0;
    };
    var FUNDOS = ['cliente', 'rotina', 'video', 'cancelada'], giro = 0, vazio = 0;
    R.fundoVivo = true;

    /* quantos estão trabalhando agora (conta de verdade, para o placar) */
    R.trabalhando = function () { return est.filter(function (e) { return e.humor === 'trabalhando'; }).length; };
    return R;
  };

  /* ritmo de cada agente em 16 colcheias (dois compassos): x = toca, X = acento, . = pausa */
  var RITMO = {
    whats: 'x..x..x.x..x..x.', sac: '..x...x...x...x.', carrinho: 'x...x...x.x.x...', reengaja: 'X.......x.......',
    prazos: 'x.x.x.x.x.x.x.x.', estoque: 'X...x...X...x.x.', reemissor: '....x.......x.x.', fluxo: 'x.....x.x.....x.',
    imagens: 'x.xx..x.x.xx..x.', cadastro: 'X..x..x.X..x.x..', notas: 'X...x...x...x...', editor: 'xx..xx..x.x.xx..'
  };
  ORQ.agentes.forEach(function (a) { a.ritmo = RITMO[a.id]; });
})();
