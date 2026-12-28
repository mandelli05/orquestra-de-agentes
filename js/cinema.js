/* Orquestra de Agentes · cinema
   A câmera, a abertura ("um fio só") e o roteiro do vídeo.

   Como funciona: cada plano diz O QUE precisa aparecer (pontos com raio) e DE ONDE olhar (giro, elevação, lente).
   O enquadrador acha a menor distância em que tudo cabe na área livre da tela, em qualquer proporção.
   A câmera real vai atrás desse alvo com amortecimento crítico; a distância anda em escala logarítmica,
   então aproximar de 20 para 2 unidades parece ter a mesma velocidade do começo ao fim.

   API: tamanho(l,a)  enquadra({topo,base,esq,dir})  arrasta(dx,dy)  solta()  zoom(k)
        plano(nome, o)      o = { agente, agentes, naipe, corte: 'seco'|'suave', tempo: segundos, segura: batidas }; plano(null) devolve ao automático
        esperaAbertura()    apaga tudo e deixa só o fio na tela        abre()  começa a abertura        pula()  termina na hora
        grava(sim)          executa ORQ.roteiro na batida              estado  'livre' | 'espera' | 'abrindo' | 'grava'
   Eventos emitidos: 'aberta' {}; 'abertura' { fase: 'puxa' | 'maestro' | 'naipe' | 'palco' }; 'plano' { nome } */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, PI = Math.PI, TAU = PI * 2, G = PI / 180;

  /* ================= ROTEIRO DO VÍDEO (30 batidas = 20 s) =================
     Só o essencial: os doze tocando, um para e chama, a pessoa decide, a orquestra respira e volta inteira, a frase.
     b = batida; corte: true = corte seco; tempo = segundos da viagem; faz = ações do regente naquela batida */
  function passos(quem, ate, desloca) {   /* trabalho contínuo de um agente: etapas em sequência até a batida "ate" */
    var a = ORQ.agentes[ORQ.indice[quem]], l = [], b = desloca || 0, n = a.i % a.etapas.length, d;
    while (b < ate) { d = [2, 1.5, 2.5, 2][(n + a.i) % 4]; l.push([b, 'p', quem, n % a.etapas.length, d]); b += d; n++; }
    return l;
  }
  function partitura(id, nome, notas) {
    notas.sort(function (x, y) { return x[0] - y[0]; });
    var ag = []; notas.forEach(function (n) { if (/^(p|s|c|h|no|ap)$/.test(n[1])) { var i = ORQ.indice[n[2]]; if (ag.indexOf(i) < 0) ag.push(i); } });
    ORQ.missao[id] = { id: id, nome: nome, padrao: '', resumo: '', partitura: notas, agentes: ag };
  }
  var ANTES = 8;   /* batidas de aquecimento: o vídeo começa com a orquestra já tocando */
  partitura('vd-linha', 'Todos', [].concat(passos('cadastro', 25.5, 0), passos('imagens', 25.5, .5), passos('whats', 25.5, 0), passos('sac', 25.5, .5), [
    [5, 'e', 'cadastro', 'imagens', 'fotos'], [7.5, 'e', 'fora', 'whats', 'mensagem'], [10, 'e', 'imagens', 'cadastro', 'imagens'], [14, 'e', 'fora', 'sac', 'pergunta'], [24.5, 'e', 'maestro', 'cadastro', ''], [40, 'fim', '']]));
  partitura('vd-fundo', 'Todos', [].concat(passos('prazos', 34, 0), passos('reemissor', 26, 1), passos('carrinho', 30, .5), passos('reengaja', 27, 1), passos('fluxo', 38, 0), passos('editor', 38, .5), passos('estoque', 27, 0), [
    [6, 'e', 'fluxo', 'editor', 'plano'], [8.75, 'e', 'prazos', 'maestro', 'aviso'], [17, 'e', 'estoque', 'maestro', ''], [40, 'fim', '']]));
  partitura('vd-nota', 'O nó', [
    [0, 'p', 'notas', 0, 3], [3, 'p', 'notas', 1, 3], [6, 'p', 'notas', 2, 6],
    [7.5, 'c', 'notas', 'empresa', true, 1, 5], [8.5, 'c', 'notas', 'status', true, 2, 5], [9.5, 'c', 'notas', 'cliente', true, 3, 5], [10.5, 'c', 'notas', 'valor', false, 4, 5],
    [12, 'no', 'notas', 'O valor não bate.', 'Corrigir a nota', 'Não cancelar'],      /* cai no corte: a música para junto */
    [12.01, 'p', 'notas', 3, 3], [12.5, 'e', 'notas', 'reemissor', 'corrigir'], [15.5, 'fim', '']]);

  ORQ.roteiro = {
    batidas: 30, antes: ANTES,
    cenas: [
      { b: -ANTES, plano: 'geral', corte: true, faz: [['toca', 'vd-linha'], ['toca', 'vd-fundo'], ['toca', 'vd-nota'], ['calor', .75, 0]] },
      { b: 0, plano: 'geral', corte: true, avanco: [.88, 5] },                                          /* os doze tocando */
      { b: 4, plano: 'no', corte: true, agente: 'notas', avanco: [.96, 4], faz: [['calor', 0, .5]] },      /* um para */
      { b: 7.25, plano: 'motivo', agente: 'notas', tempo: 1.1, avanco: [.95, 4] },                         /* por quê */
      { b: 10, plano: 'maestro', corte: true, avanco: [.92, 4] },                                          /* a pessoa: a sala no escuro, só um vermelho chamando */
      { b: 11.4, faz: [['decide', true], ['calor', .5, 1.5]] },                                             /* a decisão acontece com a pessoa em cena */
      { b: 12.5, plano: 'no', corte: true, agente: 'notas', aberto: 1 },
      { b: 14.5, plano: 'agulha', corte: true, giro: 40, alt: 14, raio: .9, avanco: [.84, 2] },            /* a orquestra respira... */
      { b: 15, faz: [['tutti', { direto: true, apice: 8 }], ['calor', 0, .5]] },
      { b: 16, plano: 'retrato', corte: true, agente: 'prazos', avanco: [.95, 1.2], faz: [['calor', 1, .3]] },   /* ...e volta inteira, um corte por batida */
      { b: 17, plano: 'retrato', corte: true, agente: 'cadastro', avanco: [.95, 1.2] },
      { b: 18, plano: 'retrato', corte: true, agente: 'sac', avanco: [.95, 1.2] },
      { b: 19, plano: 'retrato', corte: true, agente: 'notas', avanco: [.95, 1.2] },
      { b: 20, plano: 'alto', tempo: 2.2, alt: 50 },                                                     /* sobe: o palco é um botão */
      { b: 22.6, faz: [['vira', 'direito', 'frase']] },
      { b: 24, plano: 'tapete', corte: true, avanco: [.96, 6], faz: [['calor', .45, 3]] },               /* acorde final: a frase é bordada na tela */
      { b: 25.8, plano: 'geral', tempo: 1.4 }                                                            /* abre: a frase, os doze e a pessoa */
    ],
    legendas: [
      { de: 0, ate: 3.95, texto: '12 agentes de IA trabalhando\npara uma empresa de aviamentos.', tipo: 'gancho', lugar: 'baixo', corpo: 78 },
      { de: 4.1, ate: 7.5, texto: 'Um parou sozinho.\nDe propósito.' },
      { de: 7.7, ate: 9.95, texto: 'Os outros 11 seguem.' },
      { de: 10.1, ate: 12.45, texto: 'Ele me chama.\nEu decido.' },
      { de: 12.6, ate: 14.5, texto: 'E ele volta ao trabalho.' },
      { de: 16, ate: 20, tipo: 'passos', passos: [[16, 'Rotina'], [17, 'Criação'], [18, 'Atendimento'], [19, 'Fiscal']] },
      { de: 20.2, ate: 23.95, texto: 'Doze trabalhando.\nUma pessoa regendo.' },
      { de: 26.7, ate: 30, texto: 'Dá para mexer.\nO link está no post.', tipo: 'final', lugar: 'baixo', assina: 'Matheus Mandelli · Engenheiro de IA' }
    ]
  };

  /* ================= O FIO DA ABERTURA =================
     Linha dourada de três cabos, com volume de verdade: o contorno do tubo já é o dos três cabos torcidos. */
  function criarFio(ctx) {
    var SEG = 440, LADOS = 30, pos = [], idx = [], i, j;
    for (i = 0; i <= SEG; i++) for (j = 0; j <= LADOS; j++) pos.push(i / SEG * 2 - 1, j / LADOS, 0);
    for (i = 0; i < SEG; i++) for (j = 0; j < LADOS; j++) { var a = i * (LADOS + 1) + j, b = a + LADOS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    var U = {
      uC: { value: new T.Vector3() }, uL: { value: new T.Vector2(16, 16) }, uR: { value: .046 }, uPux: { value: 0 }, uTp: { value: 99 }, uT: { value: 0 }, uXp: { value: 0 },
      uLuz: { value: 1 }, uLume: { value: 0 }, uCorre: { value: 0 }, uDesce: { value: 0 }, uMeio: { value: -1.3 }
    };
    var CAMINHO = [
      '#define TAU 6.2831853',
      'uniform vec3 uC;uniform vec2 uL;uniform float uR,uPux,uTp,uT,uXp,uCorre,uDesce;',
      /* a corda puxada no ponto uXp: triângulo que se desfaz em ondas, e dois pacotes correndo para as pontas */
      'float onda(float x){float d=abs(x-uXp),y=0.;',
      ' y+=uPux*exp(-d*1.15);',
      ' if(uTp<30.){float e=exp(-1.5*uTp);y+=.085*e*cos(TAU*4.6*uTp)*exp(-d*d*.10);y+=.028*exp(-2.2*uTp)*sin(d*7.-uTp*44.)*exp(-d*.35);',
      '  float c=d-uTp*7.5;y+=.075*exp(-.8*uTp)*exp(-c*c*3.)*sin(c*5.);}',
      ' return y;}',
      'vec3 eixo(float x){return uC+vec3(x,onda(x)+x*.045-uDesce*x*x*.012,-x*.02);}'
    ].join('\n');
    var mat = new T.ShaderMaterial({
      uniforms: U,
      vertexShader: 'varying vec3 vP,vLoc;varying float vX;uniform float uMeio;\n' + CAMINHO + '\n' + [
        'void main(){float s=position.x,x=uMeio+sign(s)*pow(abs(s),3.2)*(s<0.?uL.x:uL.y);',      /* malha fina perto da lente, larga longe dela */
        ' float ph=(x+uCorre)*TAU/.40,a=position.y*TAU+ph;',            /* a malha torce junto com os cabos: contorno liso */
        /* contorno de três círculos encostados */
        ' float d=mod(a-ph+TAU/6.,TAU/3.)-TAU/6.,c=.536,q=.464;float r=c*cos(d)+sqrt(max(q*q-c*c*sin(d)*sin(d),0.));',
        ' vec3 p=eixo(x),t=normalize(eixo(x+.01)-p);vec3 z=normalize(cross(t,vec3(0.,1.,0.)));vec3 y=cross(z,t);',
        ' float fim=smoothstep(0.,.35,1.-abs(s));',
        ' vLoc=vec3(x+uCorre,cos(a)*r,sin(a)*r);p+=(y*cos(a)+z*sin(a))*r*uR*fim;',
        ' vP=p;vX=x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}'].join('\n'),
      fragmentShader: ORQ.glsl.ruido + '\n' + [
        '#define TAU 6.2831853',
        'varying vec3 vP,vLoc;varying float vX;uniform float uLuz,uLume,uT,uTp,uXp;',
        'void main(){vec3 V=normalize(cameraPosition-vP);',
        /* em qual dos três cabos estamos, e onde na volta dele */
        ' float a=atan(vLoc.z,vLoc.y),ph=vLoc.x*TAU/.40;float k=floor((a-ph)/(TAU/3.)+.5),cen=ph+k*TAU/3.;',
        ' vec2 cc=vec2(cos(cen),sin(cen))*.536,l=vLoc.yz-cc;float ll=max(length(l),1e-3);vec2 n2=l/ll;',
        ' vec3 N=normalize(vec3(0.,n2.x,-n2.y));',
        ' float psi=atan(l.y,l.x)-cen;',
        /* fibras: riscos finos, torcidos ao contrário do cabo */
        ' float u=psi*3.4+vLoc.x*21.+k*7.;float px=fwidth(psi*3.4)+1e-4;float f=vn2(vec2(u*2.2,vLoc.x*7.))*.55+vn2(vec2(u*4.6+3.,vLoc.x*15.))*.45;f=smoothstep(.18,.82,mix(f,.5,clamp(px*1.5-.25,0.,1.)));',
        ' float g=vn2(vec2(u*1.1,vLoc.x*4.+k*3.));',
        ' vec3 fib=normalize(vec3(.80,-n2.y*.6,-n2.x*.6));',                   /* direção da fibra na superfície */
        ' N=normalize(N+vec3((g-.5)*.25,(f-.5)*.75,(f-.5)*.35));',
        ' float ao=smoothstep(.30,.92,length(vLoc.yz));ao=mix(.10,1.,ao*ao);',
        ' vec3 base=mix(vec3(.50,.215,.036),vec3(1.05,.66,.22),f*.7+g*.3);',
        ' vec3 c=vec3(0.);',
        ' vec3 L1=normalize(vec3(-.42,.86,.48)),L2=normalize(vec3(.86,.18,-.42)),L3=normalize(vec3(-.72,-.18,-.62));',
        ' float d1=max(dot(N,L1)*.82+.18,0.);c+=base*vec3(1.,.86,.64)*d1*d1*1.5;',
        ' c+=base*vec3(.30,.55,.62)*max(dot(N,L2),0.)*.24;c+=base*vec3(1.,.34,.14)*max(dot(N,L3),0.)*.42;',
        /* brilho sedoso: reflexo esticado, atravessado à fibra */
        ' vec3 H=normalize(L1+V);float th=dot(fib,H);float sp=pow(max(1.-th*th,0.),42.)*smoothstep(-.1,.5,dot(N,L1));c+=vec3(1.,.80,.48)*sp*(.25+2.4*f*f*f)*1.3;',
        ' vec3 H2=normalize(L2+V);th=dot(fib,H2);c+=vec3(.35,.75,.9)*pow(max(1.-th*th,0.),26.)*max(dot(N,L2),0.)*.35;',
        ' float ra=1.-abs(dot(N,V));c+=base*ra*ra*ra*.5;',
        ' c*=ao;',
        /* luz que mora no fio: respira antes de abrir, corre para os lados quando ele é puxado */
        ' float d=abs(vX-uXp),cl=uTp<20.?exp(-pow(d-uTp*6.5,2.)*2.2)*exp(-uTp*.55)*4.5:0.;',
        ' float som=exp(-vX*vX*.35);',
        ' c*=uLuz*(.30+.70*som)+uLume*exp(-pow(vX-uXp+sin(uT*.42)*.55,2.)*7.)+cl;',
        ' gl_FragColor=vec4(min(c,vec3(30.)),1.);}'].join('\n')
    });
    var malha = new T.Mesh(g, mat); malha.frustumCulled = false; malha.layers.set(ORQ.SO_CAMERA); malha.visible = false; ctx.cena.add(malha);

    /* felpa: pelinhos soltos da linha, o que faz o olho acreditar que é macro */
    var NP = 260, gp = new T.InstancedBufferGeometry(), pp = [], ip = [], h1 = [], h2 = [], s = ORQ.sorteio(41);
    for (i = 0; i <= 5; i++) pp.push(i / 5, -1, 0, i / 5, 1, 0);
    for (i = 0; i < 5; i++) ip.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    for (i = 0; i < NP; i++) { h1.push((s() - .5) * 4.4 - .8, s() * TAU, .022 + s() * s() * .075, (s() - .5) * 2.4); h2.push((s() - .5) * 3, (s() - .5) * 3, .3 + s() * .7, s()); }
    gp.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); gp.setIndex(ip);
    gp.setAttribute('h1', new T.InstancedBufferAttribute(new Float32Array(h1), 4)); gp.setAttribute('h2', new T.InstancedBufferAttribute(new Float32Array(h2), 4)); gp.instanceCount = NP;
    var matP = new T.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'attribute vec4 h1,h2;varying float vA,vU;varying float vX;\n' + CAMINHO + '\n' + [
        'vec3 fio(float u){vec3 c=eixo(h1.x);float a=h1.y+u*h2.x*.6;float r=uR*.86+h1.z*u;return c+vec3(h1.w*h1.z*u*u,cos(a)*r+.006*u*u*sin(uT*.8+h2.w*20.),sin(a)*r)+vec3(0.,h2.y*.012*u*u*u,0.);}',
        'void main(){float u=position.x;vec3 p=fio(u),t=normalize(fio(u+.05)-p),v=normalize(cameraPosition-p);vec3 l=normalize(cross(t,v)+1e-5);',
        ' float dist=length(cameraPosition-p);p+=l*position.y*.00042*(1.2-u);',
        ' vA=h2.z*(1.-u*.75)*smoothstep(3.2,1.2,dist);vU=u;vX=h1.x;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(vA<.004)gl_Position=vec4(2.,2.,2.,1.);}'].join('\n'),
      fragmentShader: 'varying float vA,vU,vX;uniform float uLuz,uLume,uTp,uXp;void main(){float d=abs(vX-uXp),cl=uTp<20.?exp(-pow(d-uTp*6.5,2.)*2.2)*exp(-uTp*.55)*3.:0.;gl_FragColor=vec4(vec3(1.,.66,.30)*vA*(.34*uLuz+.5*uLume*exp(-vX*vX*4.)+cl*.4),1.);}'
    });
    var pelos = new T.Mesh(gp, matP); pelos.frustumCulled = false; pelos.layers.set(ORQ.SO_CAMERA); pelos.renderOrder = 6; pelos.visible = false; ctx.cena.add(pelos);
    return { U: U, mostra: function (v) { malha.visible = pelos.visible = v; } };
  }

  /* ================= CÂMERA ================= */
  ORQ.criarCinema = function (ctx) {
    var cam = ctx.camera, R = ctx.regente, est = ctx.estados, clima = ctx.clima, CE = ORQ.CENA;
    var L = 1280, A = 720, nascido = false;
    var margem = { topo: 0, base: 0, esq: 0, dir: 0 }, mAlvo = { topo: 0, base: 0, esq: 0, dir: 0 }, mv = { topo: 0, base: 0, esq: 0, dir: 0 };
    function V() { return new T.Vector3(); }
    var v1 = V(), v2 = V(), v3 = V(), v4 = V(), frente = V(), dir = V(), cima = V();
    function indice(x) { return typeof x === 'number' ? x : ORQ.indice[x]; }
    function largo() { return L / A; }

    /* ---------- o que precisa caber: lista de pontos com raio ---------- */
    var P = [], nP = 0; for (var i0 = 0; i0 < 64; i0++) P.push({ x: 0, y: 0, z: 0, r: 0 });
    function poe(x, y, z, r) { var p = P[nP++]; p.x = x; p.y = y; p.z = z; p.r = r || 0; }
    function poeAgente(i, folga) { var l = ORQ.agentes[i].lugar; poe(l.x, l.y + 1.30, l.z, .52 + (folga || 0)); poe(l.x, l.y + .1, l.z, .62 + (folga || 0)); }

    /* pedido do plano: preenchido por cada função abaixo */
    var q = { az: 0, el: 0, fov: 34, folga: .04, foco: 0, raio: .45, sobra: 0, zt: null, mb: 0, mt: 0, md: 0, me: 0 };
    function limpaPedido() { nP = 0; q.az = 0; q.el = .1; q.fov = 34; q.folga = .04; q.foco = .55; q.raio = .45; q.sobra = 0; q.zt = null; q.mb = q.mt = q.md = q.me = 0; }

    /* resultado: ponto mirado, distância, ângulos e lente */
    function novoEstado() { return { x: 0, y: 3, z: -3, d: Math.log(18), az: 0, el: .1, fov: 34 }; }
    var CH = ['x', 'y', 'z', 'd', 'az', 'el', 'fov'], alvo = novoEstado(), de = novoEstado(), S = novoEstado(), Ve = novoEstado(), ref = novoEstado();
    CH.forEach(function (c) { Ve[c] = 0; });

    function base(az, el) {
      var ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
      frente.set(-sa * ce, -se, -ca * ce); dir.set(ca, 0, -sa); cima.set(-sa * se, ce, -ca * se);
    }
    /* menor distância em que todos os pontos cabem, já centralizado na área livre */
    function resolve(s) {
      base(q.az, q.el);
      var ty0 = Math.tan(q.fov * G / 2), ml = margem.esq / L + q.me, mr = margem.dir / L + q.md, mt = margem.topo / A + q.mt, mb = margem.base / A + q.mb;
      var fx = Math.max(.25, 1 - ml - mr) * (1 - 2 * q.folga), fy = Math.max(.25, 1 - mt - mb) * (1 - 2 * q.folga);
      var tx = ty0 * largo() * fx, ty = ty0 * fy, sx = Math.sqrt(1 + tx * tx), sy = Math.sqrt(1 + ty * ty), a = -1e9, b = -1e9, c = -1e9, d = -1e9, zm = 0, i, p, x, y, z;
      for (i = 0; i < nP; i++) {
        p = P[i]; x = dir.x * p.x + dir.y * p.y + dir.z * p.z; y = cima.x * p.x + cima.y * p.y + cima.z * p.z; z = frente.x * p.x + frente.y * p.y + frente.z * p.z; zm += z;
        a = Math.max(a, x + p.r * sx - tx * z); b = Math.max(b, -x + p.r * sx - tx * z); c = Math.max(c, y + p.r * sy - ty * z); d = Math.max(d, -y + p.r * sy - ty * z);
      }
      zm = q.zt === null ? zm / nP : q.zt; var cx = (a - b) / 2, cy = (c - d) / 2, dx = (a + b) / (2 * tx), dy = (c + d) / (2 * ty), dd = Math.max(dx, dy);
      if (dd > dy) cy -= q.sobra * (dd - dy) * ty;       /* sobra vertical (tela em pé): sobra > 0 sobe o assunto na tela */
      s.x = dir.x * cx + cima.x * cy + frente.x * zm; s.y = dir.y * cx + cima.y * cy + frente.y * zm; s.z = dir.z * cx + cima.z * cy + frente.z * zm;
      s.d = Math.log(Math.max(.5, dd + zm)); s.az = q.az; s.el = q.el; s.fov = q.fov;
      q.ox = (mr - ml) / 2; q.oy = (mb - mt) / 2;
      return s;
    }
    /* plano desenhado à mão: olho, mira e lente */
    function fixa(ox, oy, oz, mx, my, mz, fov, s) {
      v1.set(ox - mx, oy - my, oz - mz); var d = v1.length(); s.x = mx; s.y = my; s.z = mz; s.d = Math.log(d); s.az = Math.atan2(v1.x, v1.z); s.el = Math.asin(m.limita(v1.y / d, -1, 1)); s.fov = fov;
      q.ox = ((margem.dir / L + q.md) - (margem.esq / L + q.me)) / 2; q.oy = ((margem.base / A + q.mb) - (margem.topo / A + q.mt)) / 2;
      return s;
    }

    /* o caminho da câmera até o assunto está livre? devolve a menor folga até os outros bonecos */
    function folgaVisao(olho, x, y, z, ignora) {
      var menor = 9, i, l, k, px, pz, py, d, yy;
      for (i = -1; i < 12; i++) {
        if (i >= 0 && ignora.indexOf(i) >= 0) continue;
        l = i < 0 ? { x: 0, y: .1, z: 0 } : ORQ.agentes[i].lugar; var alto = i < 0 ? 2.2 : l.y + 1.6;
        v3.set(x - olho.x, 0, z - olho.z); d = v3.lengthSq(); k = m.limita(((l.x - olho.x) * v3.x + (l.z - olho.z) * v3.z) / Math.max(d, 1e-4), 0, 1);
        px = olho.x + v3.x * k; pz = olho.z + v3.z * k; yy = olho.y + (y - olho.y) * k; d = Math.hypot(px - l.x, pz - l.z) - (i < 0 ? .45 : .72); if (k >= .999) continue;
        if (yy > alto) d = Math.hypot(Math.max(d, 0), yy - alto);
        menor = Math.min(menor, d);
      }
      return menor;
    }
    /* quanto os fios dos outros agentes tapam o assunto (fio perto da lente fica enorme) */
    function fiosNaFrente(olho, x, y, z, ignora) {
      var soma = 0, i, j, l, k, dist = Math.hypot(x - olho.x, y - olho.y, z - olho.z), pr, lado;
      v3.set(x - olho.x, y - olho.y, z - olho.z).multiplyScalar(1 / dist);
      for (i = 0; i < 13; i++) {
        if (ignora.indexOf(i) >= 0) continue; l = i < 12 ? ORQ.agentes[i].lugar : null;
        for (j = 0; j <= 9; j++) {
          k = j / 9; if (l) v1.set(m.mistura(l.x, .45, k), m.mistura(l.y + .45, 2.85, k) - .5 * k * (1 - k), m.mistura(l.z, -1, k)); else v1.set(.45, 1.8 + 3.4 * k, -.7 - 1.1 * k);   /* o 13 = agulha e cordão */
          v1.sub(olho);
          pr = v1.dot(v3); if (pr < .25 || pr > dist - .5) continue;
          lado = Math.sqrt(Math.max(0, v1.lengthSq() - pr * pr)) / pr * dist; soma += Math.max(0, 1 - lado / .9) * Math.min(3, dist * .4 / pr) * (l ? 1 : 1.6);
        }
      }
      return soma;
    }
    /* testa alguns ângulos (e alturas) e fica com o que enxerga melhor sem fugir do desejado. Devolve { az, el } */
    function melhorAngulo(quer, lista, alturas, montagem, ignora, foco) {
      var ganho = -1e9, r = { az: quer, el: alturas[0] }, i, j, h, f, tapa, sep, ds, vira;
      for (h = 0; h < alturas.length; h++) for (i = 0; i < lista.length; i++) {
        q.az = lista[i]; q.el = alturas[h]; nP = 0; montagem(); resolve(ref);
        base(ref.az, ref.el); v2.set(ref.x, ref.y, ref.z).addScaledVector(frente, -Math.exp(ref.d));
        f = 9; tapa = 0; sep = 1; vira = 0;
        for (j = 0; j < foco.length; j++) { f = Math.min(f, folgaVisao(v2, foco[j][0], foco[j][1], foco[j][2], ignora)); tapa += fiosNaFrente(v2, foco[j][0], foco[j][1], foco[j][2], ignora) / foco.length; }
        for (j = 0; j < ignora.length; j++) vira += Math.max(0, Math.abs(lista[i] - ORQ.agentes[ignora[j]].lugar.giro) - .35) / ignora.length;   /* rosto de lado demais */
        /* dois assuntos: um não pode ficar atrás do outro */
        if (foco.separa) for (j = 0; j < foco.length; j++) for (ds = j + 1; ds < foco.length; ds++) sep = Math.min(sep, Math.hypot(dir.x * (foco[j][0] - foco[ds][0]) + dir.z * (foco[j][2] - foco[ds][2]), .7 * (cima.x * (foco[j][0] - foco[ds][0]) + cima.y * (foco[j][1] - foco[ds][1]) + cima.z * (foco[j][2] - foco[ds][2]))) / 1.35);
        var nota = Math.min(f, .5) * 2.2 - Math.min(tapa, 9) * .6 + sep * 1.2 - vira * 3 - Math.abs(lista[i] - quer) * .55 - (alturas[h] - alturas[0]) * .9;
        if (nota > ganho) { ganho = nota; r.az = lista[i]; r.el = alturas[h]; }
      }
      nP = 0; return r;
    }
    function leque(c, abre, n) { var l = []; for (var i = 0; i < n; i++) l.push(c + (i / (n - 1) * 2 - 1) * abre); return l; }

    /* ---------- os planos ---------- */
    function agentesDe(o) {
      if (o.lista) return o.lista;
      var l = o.agentes || (o.naipe ? ORQ.agentes.filter(function (a) { return a.naipe === o.naipe; }).map(function (a) { return a.i; }) : o.agente !== undefined ? [o.agente] : null);
      if (!l || !l.length) l = [0, 3];
      return (o.lista = l.map(indice));
    }
    var TP = CE.tapete;
    var PLANOS = {
      geral: function (o, s) {
        var r = largo(), pe = m.suave(1.35, .8, r), fino = m.suave(.8, .46, r), i, l;
        for (i = 0; i < 12; i++) { l = ORQ.agentes[i].lugar; poe(l.x * 1.04, l.y + 1.45, l.z, .30 - .22 * fino); poe(l.x * 1.04, .05, l.z, .30 - .22 * fino); }
        poe(-TP.l / 2 * (1 - .10 * fino), TP.y + TP.a / 2 + .1, TP.z); poe(TP.l / 2 * (1 - .10 * fino), TP.y + TP.a / 2 + .1, TP.z);
        poe(0, o.frente ? .1 : 0, o.frente || m.mistura(2.7, 3.6, pe)); q.az = 0; q.el = m.mistura(m.mistura(7.2, 9, pe), 17, fino) * G; q.fov = m.mistura(34, 40, fino); q.folga = .012; q.zt = 5; q.sobra = -.1 * pe;
        q.foco = .5; q.raio = .5; return resolve(s);
      },
      grupo: function (o, s) {
        var l = agentesDe(o), i, soma = 0; for (i = 0; i < l.length; i++) soma += ORQ.agentes[l[i]].angulo; soma /= l.length;
        q.el = 9 * G; q.fov = 32; q.folga = .05; q.foco = .8; q.raio = .42;
        function monta() { for (var j = 0; j < l.length; j++) poeAgente(l[j], .06); }
        if (o.az === undefined) { var fs = l.map(function (k) { var c = ORQ.agentes[k].lugar; return [c.x, c.y + 1, c.z]; }); fs.separa = true; var h = melhorAngulo(-soma * .55 * G, leque(-soma * .55 * G, .75, 15), [8 * G, 14 * G, 21 * G], monta, l, fs); o.az = h.az; o.el = h.el; }
        q.az = o.az; q.el = o.el; monta(); return resolve(s);
      },
      solo: function (o, s) {
        var i = agentesDe(o)[0], a = ORQ.agentes[i], c = a.lugar, r = largo();
        /* espaço para o cartão, mesmo que a interface não tenha avisado */
        if (r > 1.05) q.md = Math.max(0, .30 - (margem.dir + margem.esq) / L); else q.mb = Math.max(0, .34 - margem.base / A);
        q.el = 7 * G; q.fov = 28; q.folga = .07; q.foco = .95; q.raio = .30;
        function monta() { poe(c.x, c.y + 1.05, c.z, .74); poe(c.x, c.y + .30, c.z, .66); }
        if (o.az === undefined) { var g = c.giro, h = melhorAngulo(g - Math.sign(g) * 25 * G, [-46, -38, -32, -25, -18, 18, 25, 32, 38, 46].map(function (x) { return g + x * G; }), [7 * G, 14 * G, 22 * G, 30 * G], monta, [i], [[c.x, c.y + 1.1, c.z], [c.x, c.y + .5, c.z]]); o.az = h.az; o.el = h.el; }
        q.az = o.az; q.el = o.el; monta(); return resolve(s);
      },
      /* um agente só, de corpo inteiro e com o nome na plaquinha: para corte rápido */
      retrato: function (o, s) {
        var i = agentesDe(o)[0], c = ORQ.agentes[i].lugar;
        q.el = 6 * G; q.fov = 30; q.folga = .02; q.foco = .95; q.raio = .36;
        function monta() { poe(c.x, c.y + 1.16, c.z, .60); poe(c.x, c.y + .62, c.z, .82); poe(c.x, c.y - .26, c.z, .52); }
        if (o.az === undefined) { var g = c.giro, h = melhorAngulo(g * .72, leque(g * .72, .5, 11), [6 * G, 11 * G, 17 * G], monta, [i], [[c.x, c.y + 1.1, c.z], [c.x, c.y + .3, c.z]]); o.az = h.az; o.el = h.el; }
        q.az = o.az; q.el = o.el; monta(); return resolve(s);
      },
      /* o nó em primeiro plano, com o rosto de quem parou logo atrás */
      no: function (o, s) {
        var i = agentesDe(o)[0], c = ORQ.agentes[i].lugar, n = v4;
        if (o.n && est[i].humor !== 'duvida') n.copy(o.n);      /* o nó já se desfez: o quadro fica onde estava, sem mergulhar no rosto */
        else { if (ctx.linhas && ctx.linhas.posNo) ctx.linhas.posNo(i, n); else n.set(c.x * .6, 2.2, c.z * .5); o.n = (o.n || V()).copy(n); }
        q.el = 7 * G; q.fov = 30; q.folga = .03; q.foco = .95; q.raio = .34;
        var ab = o.aberto ? .22 : 0;
        var pe = largo() < 1;      /* em pé sobra altura: o rosto inteiro aparece, acima da legenda */
        function monta() { poe(n.x, n.y, n.z, .47 + ab); poe(c.x, c.y + 1.10, c.z, (pe ? .52 : .36) + ab); if (pe) poe(c.x, c.y + .62, c.z, .40); if (pe && estado === 'grava') poe(c.x, c.y - .24, c.z + .3, .44); if (o.aberto) poe(.45, 2.8, -1, .2); }
        if (o.az === undefined) { var g = Math.atan2(n.x - c.x, n.z - c.z) * .6 + c.giro * .2; var h = melhorAngulo(g, leque(g, .9, 13), [6 * G, 12 * G, 19 * G], monta, [i], [[n.x, n.y, n.z], [c.x, c.y + 1.1, c.z]]); o.az = h.az; o.el = h.el; }
        q.az = o.az; q.el = o.el; monta(); return resolve(s);
      },
      /* o rosto de quem parou, com o papel que não bate; o nó fica no alto do quadro */
      motivo: function (o, s) {
        var i = agentesDe(o)[0], c = ORQ.agentes[i].lugar, n = v4;
        if (ctx.linhas && ctx.linhas.posNo) ctx.linhas.posNo(i, n); else n.set(c.x * .6, 2.2, c.z * .5);
        q.el = 5 * G; q.fov = 30; q.folga = .04; q.foco = .9; q.raio = .36;
        function monta() { poe(c.x, c.y + 1.05, c.z, .62); poe(c.x, c.y + .42, c.z, .60); if (largo() < 1) poe(c.x, c.y - .24, c.z + .3, .44); poe(n.x, n.y, n.z, .36); }
        if (o.az === undefined) { var g = c.giro * .5; var h = melhorAngulo(g, leque(g, .8, 13), [5 * G, 11 * G, 18 * G], monta, [i], [[c.x, c.y + 1.1, c.z], [c.x, c.y + .5, c.z]]); o.az = h.az; o.el = h.el; }
        q.az = o.az; q.el = o.el; monta(); return resolve(s);
      },
      botao: function (o, s) {
        var b = CE.botao; if (ctx.botao && ctx.botao.pos) ctx.botao.pos(v4); else v4.set(b.x, b.y, b.z);
        poe(b.x, Math.max(b.y, Math.min(v4.y, 2)), b.z, 1.12); poe(0, 2.95, -.6, .16); q.az = 11 * G; q.el = 6.5 * G; q.fov = 34; q.folga = .05; q.foco = .8; q.raio = .40; return resolve(s);
      },
      /* o fundo da agulha: doze fios passando por um ponto só */
      agulha: function (o, s) {
        if (ctx.maestro && ctx.maestro.agulha) ctx.maestro.agulha(v4); else v4.set(.5, 2.8, -1);
        poe(v4.x, v4.y - (o.desce || 0), v4.z, o.raio || .62); q.az = (o.giro === undefined ? 24 : o.giro) * G; q.el = (o.alt === undefined ? 4 : o.alt) * G; q.fov = 30; q.folga = .02; q.foco = .95; q.raio = .30; return resolve(s);
      },
      /* por cima do ombro: o que a pessoa vê quando rege */
      maestro: function (o, s) {
        q.foco = .75; q.raio = .42; var pe = m.suave(1.3, .8, largo()), fino = m.suave(.8, .46, largo());
        return fixa(m.mistura(1.7, 1.15, pe), m.mistura(2.95, 3.35, pe) + .5 * fino, m.mistura(3.3, 4.1, pe) + 1.2 * fino, m.mistura(-.5, -.1, pe), m.mistura(2.05, 2.2, pe), -4, m.mistura(40, 46, pe), s);
      },
      /* visto da orquestra, entre dois agentes: o maestro de frente, a sala no escuro atrás dele */
      contra: function (o, s) {
        q.foco = .7; q.raio = .34; var pe = m.suave(1.3, .8, largo()), fino = m.suave(.8, .46, largo());
        return fixa(.02, m.mistura(3.35, 3.5, pe), m.mistura(-7.7, -8.5, pe), .20, m.mistura(2.0, 1.9, pe), 0, m.mistura(36, 26, pe) + 13 * fino, s);
      },
      tapete: function (o, s) {
        var x = TP.l / 2 + .25, y = TP.a / 2 + .3; poe(TP.x - x, TP.y - y, TP.z); poe(TP.x + x, TP.y - y, TP.z); poe(TP.x - x, TP.y + y, TP.z); poe(TP.x + x, TP.y + y, TP.z);
        q.az = 7 * G; q.el = -3 * G; q.fov = 34; q.folga = .025; q.foco = .35; q.raio = .55; if (largo() < 1) { q.sobra = .55; q.el = -1 * G; } return resolve(s);
      },
      /* a grua: de cima, o palco é um botão de costura com quatro furos */
      alto: function (o, s) {
        var i, a, r = CE.raioPalco; for (i = 0; i < 12; i++) { a = i / 12 * TAU; poe(Math.sin(a) * r, 0, Math.cos(a) * r, .1); }
        poe(-3.2, 3.5, -5, .3); poe(3.2, 3.5, -5, .3); poe(0, 3.5, -5.9, .3); q.az = -.10 + .20 * m.suave(0, 14, o.idade || 0); q.el = (o.alt || 64) * G; q.fov = 34; q.folga = .025; q.foco = .4; q.raio = .52; return resolve(s);
      },
      /* de carona numa entrega: a conta na frente, o destino crescendo ao fundo */
      micanga: function (o, s) {
        var l = ctx.linhas && ctx.linhas.entregas ? ctx.linhas.entregas() : [], e = null, i, para = o.para === undefined ? null : indice(o.para);
        for (i = 0; i < l.length; i++) if ((para === null || l[i].para === para) && l[i].some < .02) e = l[i];
        if (e) { if (!o.pos) { o.pos = V(); o.ini = V().copy(e.pos); } o.pos.copy(e.pos); if (typeof e.para === 'number') o.vai = e.para; else o.vai = -1; o.k = e.k; }
        if (!o.pos) return PLANOS.geral(o, s);
        if (o.vai >= 0) { if (ctx.robos && ctx.robos.cabeca) ctx.robos.cabeca(o.vai, v4); v4.y -= .45; } else if (ctx.maestro && ctx.maestro.agulha) ctx.maestro.agulha(v4); else v4.set(.5, 2.8, -1);
        /* a câmera vai atrás da conta, um pouco acima, olhando para onde ela vai */
        v2.set(v4.x - o.pos.x, 0, v4.z - o.pos.z); var falta = v2.length(); if (!o.rumo) o.rumo = V(); if (falta > .9) o.rumo.copy(v2).multiplyScalar(1 / falta);
        var perto = 1 - m.suave(1, 7, falta), tras = m.mistura(2.3, 3.1, perto), mira = m.mistura(2.2, .7, perto), lado = .34 * (1 - perto);
        q.foco = .85; q.raio = .34; q.mb = 0;
        return fixa(o.pos.x - o.rumo.x * tras - o.rumo.z * lado, o.pos.y + m.mistura(.75, .55, perto), o.pos.z - o.rumo.z * tras + o.rumo.x * lado, o.pos.x + o.rumo.x * mira, m.mistura(o.pos.y - .55, v4.y - .1, perto), o.pos.z + o.rumo.z * mira, m.mistura(48, 40, perto), s);
      },
      /* modo batuta: atrás do maestro, com a orquestra inteira ao alcance da agulha */
      batuta: function (o, s) {
        for (var i = 0; i < 12; i++) { var l = ORQ.agentes[i].lugar; poe(l.x, l.y + 1.4, l.z, .2); poe(l.x, l.y + .2, l.z, .2); }
        poe(0, .5, .2, .2); poe(.4, 3.4, -1, .1); q.az = 0; q.el = 12 * G; q.fov = 40; q.folga = .02; q.foco = .5; q.raio = .5; return resolve(s);
      },
      almofada: function (o, s) {
        poe(0, .95, 3.0, 1.25); poe(0, 2.3, 0, .35); q.az = -14 * G; q.el = 13 * G; q.fov = 32; q.folga = .05; q.foco = .8; q.raio = .38; return resolve(s);
      }
    };
    PLANOS.bastidor = function (o, s) { o.frente = 4.4; return PLANOS.geral(o, s); };
    PLANOS.naipe = PLANOS.dupla = PLANOS.grupo; PLANOS['miçanga'] = PLANOS.micanga;

    /* ---------- estado do plano atual ---------- */
    var atual = { nome: 'geral', o: {}, desde: 0, tempo: 1.6, idade: 0, t: 99 }, avanco = null, foco = { f: .55, r: .45 };
    var corte = { fase: 0, k: 0, fn: null };          /* corte suave: escurece, troca, clareia */
    var maoP = { az: 0, el: 0, zoom: 0, px: 0, py: 0, vAz: 0, vEl: 0, dAz: 0, dEl: 0, pega: false, sem: 99 };
    var preso = -1, estado = 'livre', solo = -1, antesDoSolo = null;

    function pronto(nome, o) {
      if (!PLANOS[nome]) nome = 'geral';
      CH.forEach(function (c) { de[c] = alvo[c]; });
      atual.nome = nome; atual.o = Object.assign({}, o || {}); atual.desde = R.b; atual.idade = 0; atual.t = 0; atual.tempo = (o && o.tempo) || 1.8; avanco = (o && o.avanco) || null;
      ORQ.emite('plano', { nome: nome });
    }
    function calcula() {
      limpaPedido(); atual.o.idade = atual.idade; PLANOS[atual.nome](atual.o, alvo);
      if (avanco && !ctx.parado) alvo.d += Math.log(avanco[0]) * m.suave(0, 1, atual.idade / avanco[1]) ;
      /* gira pelo lado mais curto */
      while (alvo.az - S.az > PI) alvo.az -= TAU; while (alvo.az - S.az < -PI) alvo.az += TAU;
      while (alvo.az - de.az > PI) de.az += TAU; while (alvo.az - de.az < -PI) de.az -= TAU;
    }
    function encaixa() { calcula(); CH.forEach(function (c) { S[c] = alvo[c]; de[c] = alvo[c]; Ve[c] = 0; }); atual.t = 99; mv.ox = q.ox; mv.oy = q.oy; foco.f = q.foco; foco.r = q.raio; }
    function largaMao() { maoP.az = maoP.el = maoP.zoom = maoP.px = maoP.py = maoP.vAz = maoP.vEl = 0; maoP.sem = 99; }

    function vai(nome, o) {
      o = o || {};
      var c = o.corte === true ? 'seco' : o.corte, volta = Math.abs(((nome === 'contra' ? PI : 0) - S.az + PI * 3) % TAU - PI);
      if (!c && ctx.parado) c = 'suave';
      if (!c && nome !== atual.nome && (nome === 'contra' || atual.nome === 'contra') && volta > 1.4) c = 'suave';   /* dar a volta atravessaria os agentes */
      if (c === 'seco') { pronto(nome, o); encaixa(); return; }
      if (c === 'suave') { corte.fase = 1; corte.fn = function () { largaMao(); pronto(nome, o); encaixa(); if (o.aoTrocar) o.aoTrocar(); }; atual.desde = R.b; return; }
      pronto(nome, o);
    }

    /* ---------- piloto automático ---------- */
    var agenda = [];
    function marca(lista) { agenda = lista.map(function (x) { return { b: R.b + x[0], em: R.b, nome: x[1], o: x[2] || {} }; }); }
    /* o regente reiniciou: o que foi marcado no relógio antigo não vale mais */
    var bAnt = 0;
    function confereRelogio(b) {
      if (b < bAnt - .5) {
        preso = -1; atual.desde = Math.min(atual.desde, b - 4); agenda = agenda.filter(function (x) { return x.em <= b; });
        if (estado === 'livre' && solo < 0 && !agenda.length) marca([[0, 'geral', { tempo: 2, ja: true }]]);
      }
      bAnt = b;
    }
    function livre() { return estado === 'livre' && solo < 0 && !R.regendo && R.b >= preso; }
    function nosso(e) { return !e.fundo && estado === 'livre'; }
    ORQ.em('missao', function (e) {
      if (!nosso(e) || e.id === 'tutti') return;
      if (e.fase === 'comeca') {
        var ag = ORQ.missao[e.id] ? ORQ.missao[e.id].agentes : [], l = [[0, 'geral', { tempo: 2.2 }]];
        if (ag.length > 1 && ag.length < 5) l.push([4, 'grupo', { agentes: ag.slice(), tempo: 2.4, avanco: [.93, 14] }]);
        marca(l);
      } else marca([[2, 'geral', { tempo: 2.4 }]]);
    });
    ORQ.em('no', function (e) { if (nosso(e)) marca([[0, 'no', { agente: e.agente, tempo: 1.15, ja: true, avanco: [.93, 14] }]]); });
    ORQ.em('desatado', function (e) { if (nosso(e)) marca([[e.sim ? 1.6 : .8, 'geral', { tempo: 1.9, ja: true }]]); });
    ORQ.em('aprovacao', function (e) { if (nosso(e) && e.aberta) marca([[0, 'botao', { tempo: 1.6, ja: true, avanco: [.95, 14] }]]); });
    ORQ.em('aprovado', function (e) { if (nosso(e)) marca([[2.5, 'geral', { tempo: 2, ja: true }]]); });
    ORQ.em('tutti', function (e) {
      if (!nosso(e)) return;
      if (e.fase === 'prepara') marca([[0, 'geral', { tempo: 2, ja: true, avanco: [.90, 28] }]]);
      else if (e.fase === 'apice') marca(e.cedo ? [[0, 'geral', { tempo: 1.8, ja: true }]] : [[1.6, 'geral', { tempo: 1.8, ja: true }], [5, 'alto', { tempo: 5.4, ja: true }]]);
      else if (e.fase === 'termina' && !e.cedo) marca([[0, 'tapete', { tempo: 3, ja: true, avanco: [.95, 9] }], [9, 'geral', { tempo: 2.6 }]]);
    });
    ORQ.em('estudio', function (e) {
      if (!nosso(e)) return;
      if (e.fase === 'volta') marca([[-.01, 'almofada', { tempo: 1.7, ja: true }]]); else if (e.fase === 'borda' || e.fase === 'sai') marca([[0, e.fase === 'sai' ? 'geral' : 'bastidor', { tempo: 2.2, ja: true }]]);
    });
    ORQ.em('solo', function (e) {
      if (estado !== 'livre') { if (estado === 'grava' || e.agente < 0) return; pula(); }
      if (e.agente >= 0) {
        if (solo < 0) antesDoSolo = { nome: atual.nome, o: Object.assign({}, atual.o, { tempo: 1.6, corte: null }), az: maoP.az, el: maoP.el, zoom: maoP.zoom, px: maoP.px, py: maoP.py, sem: maoP.sem };
        solo = e.agente; largaMao(); vai('solo', { agente: e.agente, tempo: 1.5 });
      } else if (solo >= 0) {
        solo = -1; var a = antesDoSolo || { nome: 'geral', o: {} }, caduco = /^(no|botao|micanga|almofada|motivo)$/.test(a.nome);   /* o motivo do plano pode ter acabado */
        largaMao(); vai(caduco ? 'geral' : a.nome, caduco ? { tempo: 1.6 } : a.o);
        if (a.sem < 8 && !caduco) { maoP.az = a.az; maoP.el = a.el; maoP.zoom = a.zoom; maoP.px = a.px; maoP.py = a.py; maoP.sem = 0; }
      }
    });
    ORQ.em('batuta', function (e) { if (estado !== 'livre') return; largaMao(); vai(e.sim ? 'batuta' : 'geral', { tempo: 1.6 }); });
    function pilota() {
      if (!livre() || maoP.pega || maoP.sem < 8) return;
      while (agenda.length && R.b >= agenda[0].b) {
        var x = agenda[0]; if (!x.o.ja && R.b - atual.desde < 4) return;      /* segura cada plano pelo menos um compasso */
        agenda.shift(); if (agenda.length && R.b >= agenda[0].b) continue;
        if (x.nome === atual.nome && x.nome === 'geral') { if (x.o.avanco) { avanco = x.o.avanco; atual.idade = 0; } continue; }
        vai(x.nome, x.o); return;
      }
    }

    /* ---------- a mão da pessoa ---------- */
    function arrasta(dx, dy) { if (estado !== 'livre' || R.regendo) return; maoP.pega = true; maoP.sem = 0; maoP.dAz -= dx * 1.9; maoP.dEl += dy * 1.15; }
    function solta() { maoP.pega = false; if (ctx.parado) maoP.vAz = maoP.vEl = 0; }
    function zoom(k) {
      if (estado !== 'livre' || R.regendo || !(k > 0)) return; maoP.sem = 0;
      var a = maoP.zoom, d = Math.exp(alvo.d), z = m.limita(a + Math.log(k), Math.log(solo >= 0 ? .55 : Math.max(.24, 2.2 / d)), Math.log(solo >= 0 ? 1.5 : 1.16)); maoP.zoom = z;
      /* aproxima para onde o ponteiro está */
      if (ctx.ponteiro && ctx.ponteiro.dentro) {
        var ty = Math.tan(S.fov * G / 2), dif = (Math.exp(S.d + a) - Math.exp(S.d + z)); maoP.px += ctx.ponteiro.x * ty * largo() * dif; maoP.py += ctx.ponteiro.y * ty * dif;
      }
      var fr = m.limita((1 - Math.exp(z)) * 1.4, 0, 1); maoP.px = m.limita(maoP.px, -6 * fr, 6 * fr); maoP.py = m.limita(maoP.py, -3 * fr, 4.5 * fr);
    }
    var mz = { zoom: 0, px: 0, py: 0 };   /* suavizados */
    function moveMao(dt) {
      if (dt > 0) {
        if (maoP.pega) {
          maoP.vAz = m.mistura(maoP.vAz, maoP.dAz / dt, .45); maoP.vEl = m.mistura(maoP.vEl, maoP.dEl / dt, .45); maoP.az += maoP.dAz; maoP.el += maoP.dEl; maoP.sem = 0;
        } else {
          maoP.sem += dt; maoP.az += maoP.vAz * dt; maoP.el += maoP.vEl * dt; var f = Math.exp(-4 * dt); maoP.vAz *= f; maoP.vEl *= f;
          if (maoP.sem > 8 && solo < 0) { maoP.az = m.segue(maoP.az, 0, 1.3, dt); maoP.el = m.segue(maoP.el, 0, 1.3, dt); maoP.zoom = m.segue(maoP.zoom, 0, 1.3, dt); maoP.px = m.segue(maoP.px, 0, 1.3, dt); maoP.py = m.segue(maoP.py, 0, 1.3, dt); }
        }
        maoP.dAz = maoP.dEl = 0;
      }
      /* limites elásticos: resiste perto da borda e volta quando solta. Nunca mostra a sala sem cortina */
      var centro = atual.nome === 'contra' ? PI : solo >= 0 ? S.az : 0, raio = solo >= 0 ? .62 : atual.nome === 'contra' ? .30 : 1.0, giro = (S.az + maoP.az - centro) % TAU, alto = S.el + maoP.el;
      if (giro > PI) giro -= TAU; else if (giro < -PI) giro += TAU;
      if (Math.abs(giro) > raio) { var ex = giro - Math.sign(giro) * raio; maoP.az -= ex * (maoP.pega ? .35 : 1 - Math.exp(-9 * dt)); maoP.vAz *= .8; }
      var teto = solo >= 0 ? .6 : 1.12, chao = Math.min(S.el, .035); if (alto > teto && maoP.el > 0) maoP.el -= (alto - Math.max(teto, S.el)) * (maoP.pega ? .35 : 1 - Math.exp(-9 * dt)); if (alto < chao) maoP.el -= (alto - chao) * (maoP.pega ? .5 : 1 - Math.exp(-9 * dt));
      mz.zoom = m.segue(mz.zoom, maoP.zoom, 11, dt); mz.px = m.segue(mz.px, maoP.px, 11, dt); mz.py = m.segue(mz.py, maoP.py, 11, dt);
    }

    /* ---------- andar até o alvo ---------- */
    function anda(dt) {
      atual.t += dt; if (dt <= 0) return;
      var k = m.suave(0, atual.tempo * .55, atual.t), w = 4.74 / (atual.tempo * .62), e = Math.exp(-w * dt), g, x, c, i;   /* o alvo parte devagar; a mola crítica alcança sem passar do ponto */
      for (i = 0; i < CH.length; i++) {
        c = CH[i]; g = de[c] + (alvo[c] - de[c]) * k; x = S[c] - g; var tm = (Ve[c] + w * x) * dt;
        S[c] = g + (x + tm) * e; Ve[c] = (Ve[c] - w * tm) * e;
      }
    }

    var resp = { az: 0, el: 0, d: 0 };
    function respira(dt, t) {
      var f = ctx.parado ? 0 : 1, a, b2, c;
      if (estado === 'grava') { a = Math.sin(gv.v / ORQ.roteiro.batidas * TAU); b2 = Math.sin(gv.v / ORQ.roteiro.batidas * TAU + 1); c = 0; f *= .5; }
      else { a = Math.sin(t * .23); b2 = Math.sin(t * .17 + 1.3); c = Math.sin(t * .13 + .4); }
      f *= solo >= 0 ? .8 : 1; resp.az = a * .022 * f; resp.el = b2 * .007 * f; resp.d = c * .012 * f;
    }

    /* quanto do pé (v) e do alto (topo) da tela está tomado por texto, de 0 a 1: os aros usam para não se esconder atrás dele */
    var livreBase = ctx.peTomado = { v: 0, topo: 0 };
    /* escreve a câmera de verdade */
    var offX = 0, offY = 0, offAnt = '';
    function aplica(x, y, z, d, az, el, fov, ox, oy) {
      base(az, el); cam.position.set(x, y, z).addScaledVector(frente, -d);
      if (cam.position.y < .12) cam.position.y = .12;
      v1.set(x, y, z); cam.up.set(0, 1, 0); cam.lookAt(v1);
      if (Math.abs(cam.fov - fov) > 1e-4) { cam.fov = fov; cam.updateProjectionMatrix(); }
      var px = Math.round(ox * L * 4) / 4, py = Math.round(oy * A * 4) / 4, ch = px + ',' + py + ',' + L + ',' + A;
      if (ch !== offAnt) { offAnt = ch; if (px || py) cam.setViewOffset(L, A, px, py, L, A); else if (cam.view) cam.clearViewOffset(); }
      /* foco macio nas bordas, centrado na área livre */
      var u = ctx.render && ctx.render.u; if (u && u.uFoco) u.uFoco.value.set(.5 - ox, .5 + oy, foco.r, foco.f);
    }

    /* ================= ABERTURA ================= */
    var fio = criarFio(ctx), ab = { t: 0, b0: 0, B: 0, olho: V(), nota: [], fase: 0, autoAntes: false, querAuto: false, puxou: false, pYant: null }, ORD = [];
    ORQ.naipes.forEach(function (n, k) { ORQ.agentes.filter(function (a) { return a.naipe === n.id; }).sort(function (x, y) { return x.angulo - y.angulo; }).forEach(function (a, j) { ORD.push({ i: a.i, b: 4 + k + j * .25, naipe: k }); }); });
    var FIM_AB = 9.5;
    function olhoAgulha(v) { if (ctx.maestro && ctx.maestro.agulha) return ctx.maestro.agulha(v); return v.set(.45, 2.9, -1); }
    function luzSala(n) { if (ctx.luz) { ctx.luz.nivel = ctx.luz.alvo = n; } }
    function esperaAbertura() {
      if (estado === 'espera') return; estado = 'espera'; agenda = []; ab.querAuto = R.automatico; R.automatico = false; ab.fase = 0; ab.t = 0;
      clima.palco = clima.maestro = clima.tapete = 0; est.forEach(function (e) { e.presenca = 0; e.luz = 0; });
      fio.U.uL.value.set(16, 16); fio.U.uTp.value = 99; fio.U.uPux.value = 0; fio.U.uCorre.value = 0; fio.U.uDesce.value = 0; fio.U.uMeio.value = -1.3; fio.mostra(true); luzSala(.05); ab.olho.set(.5, 2.6, -1);
    }
    function abre() {
      if (estado === 'abrindo') return; if (estado !== 'espera') esperaAbertura();
      if (ctx.parado) { corte.fase = 1; corte.fn = function () { termina(); encaixa(); }; return; }
      estado = 'abrindo'; ab.t = 0; ab.fase = 0; ab.b0 = R.b; ab.B = Math.ceil(R.b + .2); ab.nota = ORD.map(function () { return false; });   /* o puxão é imediato; o resto cai na batida */
      fio.U.uTp.value = 0; fio.U.uXp.value = -1.3; ORQ.emite('abertura', { fase: 'puxa' });
    }
    function termina() {
      clima.palco = clima.maestro = clima.tapete = 1; est.forEach(function (e) { e.presenca = 1; }); fio.mostra(false); luzSala(1);
      estado = 'livre'; R.automatico = ab.querAuto; preso = R.b; agenda = []; atual.nome = 'geral'; atual.o = {}; atual.desde = R.b; atual.idade = 0; avanco = null; ORQ.emite('aberta', {});
    }
    function pula() { if (estado !== 'espera' && estado !== 'abrindo') return; if (ctx.parado) return abre(); corte.fase = 1; corte.fn = function () { if (estado !== 'livre') termina(); encaixa(); }; }
    ORQ.em('tamanho', function () { if (estado === 'espera' && ctx.luz) luzSala(.05); });

    function rodaAbertura(dt, t) {
      /* quem ligar o automático durante a abertura só é atendido no fim dela */
      if (R.automatico) { ab.querAuto = true; R.automatico = false; }
      var U = fio.U, pe = m.suave(1.3, .8, largo()), b = 0, i; U.uT.value = t;
      if (estado === 'espera') {
        ab.t += dt; clima.palco = clima.maestro = clima.tapete = 0; for (i = 0; i < 12; i++) est[i].presenca = 0; luzSala(.05);
        U.uC.value.copy(ab.olho); U.uTp.value += dt; U.uLuz.value = 1.05; U.uLume.value = ctx.parado ? .6 : .55 + .45 * Math.sin(t * .9); U.uXp.value = -1.3;
        /* passar o ponteiro pelo fio já faz ele vibrar: a primeira descoberta */
        if (ctx.ponteiro && ctx.ponteiro.dentro && !ctx.parado) {
          v1.set(ab.olho.x - 1.3, ab.olho.y - .055, ab.olho.z).project(cam); var py = ctx.ponteiro.y - v1.y;
          if (ab.pYant !== null && py * ab.pYant < 0 && U.uTp.value > .25) { U.uTp.value = .02; ORQ.emite('abertura', { fase: 'toca' }); } ab.pYant = py;
        } else ab.pYant = null;
      } else {
        ab.t += dt; var bb = R.b - ab.B, solto = R.b - ab.b0; b = bb;
        /* puxão: a linha arma em 0,16 s e é solta */
        var arma = m.limita(ab.t / .16, 0, 1); U.uPux.value = ab.t < .16 ? .10 * arma * arma : 0; U.uTp.value = ab.t < .16 ? 99 : ab.t - .16;
        olhoAgulha(v2); m.segueV(ab.olho, v2, ab.t < .2 ? 0 : m.mistura(4, 40, m.suave(.2, .9, ab.t)), dt);
        U.uC.value.copy(ab.olho); U.uLuz.value = 1.15; U.uLume.value = 1 - m.suave(0, 1, bb);
        U.uCorre.value = -2.6 * m.suave(1, 5, bb);                                             /* a linha corre pelo fundo da agulha */
        U.uDesce.value = m.suave(1.5, 4, bb); U.uMeio.value = -1.3 * (1 - m.suave(2, 3.4, bb));
        var rec = m.suave(2.7, 4.5, bb); U.uL.value.set(16 * (1 - rec) + .001, 16 * Math.pow(1 - rec, 1.5) + .001);   /* e some lá dentro: vira os doze fios e o cordão */
        if (rec >= 1) fio.mostra(false);
        clima.maestro = bb < .25 && ab.t < .35 ? .0 : bb < 1 ? .15 : m.mistura(.15, 1, m.suave(1, 5.4, bb) * .5 + .5 * m.limita((bb - 1) / 4.4, 0, 1));
        clima.palco = m.limita((bb - 2.6) / 4.4, 0, 1); clima.tapete = m.limita((bb - 5) / 4, 0, 1); luzSala(m.mistura(.05, 1, m.suave(1.8, 7, bb)));
        if (ab.fase < 1 && bb >= 1) { ab.fase = 1; ORQ.emite('abertura', { fase: 'maestro' }); }
        if (ab.fase < 2 && bb >= 2.6) { ab.fase = 2; ORQ.emite('abertura', { fase: 'palco' }); }
        for (i = 0; i < ORD.length; i++) {
          var a = ORD[i], p = m.limita((bb - a.b) / 1.8, 0, 1); est[a.i].presenca = p;
          if (!ab.nota[i] && p > 0) { ab.nota[i] = 'cai'; if (i === 0 || ORD[i - 1].naipe !== a.naipe) ORQ.emite('abertura', { fase: 'naipe', n: a.naipe }); }
          if (ab.nota[i] === 'cai' && p >= .5) { ab.nota[i] = 'tocou'; est[a.i].acento = 1; R.emite('nota', { agente: a.i, n: i, forca: .8, entrada: true }); }   /* cada aterrissagem é uma nota */
        }
      }
      /* câmera: macro no fio → descobre a agulha → o maestro nasce → o geral */
      limpaPedido(); PLANOS.geral({}, alvo); var goX = q.ox, goY = q.oy;
      var k1 = m.suave(-.1, 2.9, b), k2 = m.suave(2.5, 9.1, b); if (estado === 'espera') k1 = k2 = 0;
      var ax = ab.olho.x + m.mistura(-1.3, -.06, m.suave(-.2, 2.1, b)) * (estado === 'espera' ? 1 : 1), ay = ab.olho.y - .055 * (1 - k1), az = ab.olho.z;
      if (estado === 'espera') ax = ab.olho.x - 1.3;
      ax = m.mistura(ax, .16, k1 * .8); ay = m.mistura(ay, 2.0, k1 * .75); az = m.mistura(az, -.3, k1 * .7);
      ax = m.mistura(ax, alvo.x, k2); ay = m.mistura(ay, alvo.y, k2); az = m.mistura(az, alvo.z, k2);
      var d0 = Math.log(.70 + .08 * pe), d1 = Math.log(5.4 + 1.4 * pe), ld = m.mistura(m.mistura(d0, d1, k1), alvo.d, k2);
      var gi = m.mistura(m.mistura(.50, .26, k1), 0, k2), el = m.mistura(m.mistura(.06, .05, k1), alvo.el, k2), fv = m.mistura(m.mistura(32, 34, k1), alvo.fov, k2);
      if (estado === 'espera' && !ctx.parado) { gi += .05 * Math.sin(t * .21); el += .012 * Math.sin(t * .29); }
      foco.f = m.mistura(1, .5, k1); foco.r = m.mistura(.16, .5, k1);
      S.x = ax; S.y = ay; S.z = az; S.d = ld; S.az = gi; S.el = el; S.fov = fv; CH.forEach(function (c) { Ve[c] = 0; }); atual.t = 99; atual.tempo = 1.6;
      mv.ox = goX * k2; mv.oy = goY * k2;
      aplica(ax, ay, az, Math.exp(ld), gi, el, fv, mv.ox, mv.oy);
      if (estado === 'abrindo' && b >= FIM_AB) { termina(); CH.forEach(function (c) { de[c] = alvo[c]; }); }
    }

    /* ================= VÍDEO ================= */
    var gv = { b0: 0, v: 0, k: 0, calor: 0, cDe: 0, cPara: 0, cIni: 0, cDur: 1, antes: null };
    function grava(sim) {
      if (sim === false) { if (estado !== 'grava') return; estado = 'livre'; R.automatico = gv.antes.a; R.fundoVivo = gv.antes.f; mAlvo.topo = gv.antes.t; mAlvo.base = gv.antes.ba; return; }
      if (estado === 'espera' || estado === 'abrindo') termina();
      gv.antes = { a: R.automatico, f: R.fundoVivo, t: mAlvo.topo, ba: mAlvo.base }; estado = 'grava'; agenda = []; R.automatico = false; R.fundoVivo = false; R.paciencia = 999; largaMao();
      R.ativas.length = 0; gv.b0 = R.b; gv.k = 0; gv.calor = gv.cPara = 0; mAlvo.topo = margem.topo = .02 * A; mAlvo.base = margem.base = .205 * A;   /* a legenda mora na base */
    }
    function acao(x) {
      if (x[0] === 'toca') R.toca(x[1], { junto: true }); else if (x[0] === 'tutti') R.tutti(x[1]); else if (x[0] === 'decide') R.decide(x[1], 'voce'); else if (x[0] === 'daNo') R.daNo(x[1]);
      else if (x[0] === 'vira') { if (ctx.tapecaria && ctx.tapecaria.vira) ctx.tapecaria.vira(x[1], x[2]); }
      else if (x[0] === 'calor') { gv.cDe = gv.calor; gv.cPara = x[1]; gv.cIni = gv.v; gv.cDur = Math.max(.01, x[2]); }
      else if (x[0] === 'entrega') { var d = indice(x[1]), p = indice(x[2]); d = d === undefined ? x[1] : d; p = p === undefined ? x[2] : p; R.emite('entrega', { de: d, para: p, texto: x[3], dur: x[4], cor: typeof d === 'number' ? ORQ.agentes[d].cor : ORQ.cor.creme, missao: '' }); }
    }
    function rodaVideo() {
      var cn = ORQ.roteiro.cenas; gv.v = R.b - gv.b0 - ANTES;
      while (gv.k < cn.length && gv.v >= cn[gv.k].b - .012) {
        var c = cn[gv.k++]; (c.faz || []).forEach(acao);
        if (c.plano) vai(c.plano, { corte: c.corte, tempo: c.tempo, agente: c.agente === undefined ? undefined : indice(c.agente), agentes: c.agentes, naipe: c.naipe, avanco: c.avanco, aberto: c.aberto, para: c.para, alt: c.alt, giro: c.giro, raio: c.raio, desce: c.desce });
      }
      gv.calor = m.mistura(gv.cDe, gv.cPara, m.suave(0, gv.cDur, gv.v - gv.cIni)); if (gv.calor > clima.tutti) clima.tutti = gv.calor;
    }

    /* ================= quadro a quadro ================= */
    mv.ox = 0; mv.oy = 0;
    function atualizar(dt, t, b) {
      var i, u = ctx.render && ctx.render.u; confereRelogio(b);
      ['topo', 'base', 'esq', 'dir'].forEach(function (n) { margem[n] = nascido ? m.segue(margem[n], mAlvo[n], 5, dt) : mAlvo[n]; });
      if (!nascido) { nascido = true; if (estado === 'livre') encaixa(); }
      /* corte suave em andamento */
      if (corte.fase && u) {
        if (corte.fase === 1) { corte.k += dt / .16; if (corte.k >= 1) { corte.k = 1; corte.fase = 2; if (corte.fn) { var fn = corte.fn; corte.fn = null; fn(); } } }
        else { corte.k -= dt / .30; if (corte.k <= 0) { corte.k = 0; corte.fase = 0; } }
        u.uEscuro.value = corte.k * corte.k * (3 - 2 * corte.k);
      }
      if (estado === 'espera' || estado === 'abrindo') { rodaAbertura(dt, t); return; }
      if (estado === 'grava') rodaVideo(); else pilota();
      atual.idade += dt / ORQ.batida;
      calcula(); anda(dt); moveMao(dt); respira(dt, t);
      mv.ox = m.segue(mv.ox, q.ox, 5 / atual.tempo, dt); mv.oy = m.segue(mv.oy, q.oy, 5 / atual.tempo, dt);
      livreBase.v = margem.base / A; livreBase.topo = margem.topo / A;
      foco.f = m.segue(foco.f, q.foco, 4, dt); foco.r = m.segue(foco.r, q.raio, 4, dt);
      var az = S.az + maoP.az + resp.az, el = S.el + maoP.el + resp.el, d = Math.exp(S.d + mz.zoom + resp.d), x = S.x, y = S.y, z = S.z;
      if (mz.px || mz.py) { base(az, el); x += dir.x * mz.px + cima.x * mz.py; y += cima.y * mz.py; z += dir.z * mz.px + cima.z * mz.py; }
      aplica(x, y, z, d, az, el, S.fov, mv.ox, mv.oy);
    }

    /* tudo compilado agora, com a cena inteira visível: nada trava no meio da abertura */
    fio.mostra(true); try { ctx.render.r.compile(ctx.cena, cam); } catch (e) {} fio.mostra(false);

    var API = {
      atualizar: atualizar,
      tamanho: function (l, a) { L = Math.max(2, l); A = Math.max(2, a); offAnt = ''; if (estado === 'grava') { mAlvo.base = margem.base = .205 * A; mAlvo.topo = margem.topo = .02 * A; } if (nascido && estado !== 'espera' && estado !== 'abrindo') encaixa(); },
      enquadra: function (o) { o = o || {}; ['topo', 'base', 'esq', 'dir'].forEach(function (n) { if (o[n] !== undefined) mAlvo[n] = Math.max(0, +o[n] || 0); }); },
      arrasta: arrasta, solta: solta, zoom: zoom,
      plano: function (nome, o) { if (estado !== 'livre') return false; if (!nome) { preso = R.b; vai('geral', o); return true; } o = o || {}; preso = R.b + (o.segura === undefined ? 12 : o.segura); largaMao(); vai(nome, o); marca([[(o.segura === undefined ? 12 : o.segura), 'geral', { tempo: 2.2 }]]); return true; },
      esperaAbertura: esperaAbertura, abre: abre, pula: pula, grava: grava,
      planos: ['geral', 'naipe', 'dupla', 'solo', 'retrato', 'no', 'motivo', 'botao', 'agulha', 'maestro', 'contra', 'tapete', 'alto', 'micanga', 'batuta', 'almofada']
    };
    Object.defineProperty(API, 'estado', { get: function () { return estado; } });
    Object.defineProperty(API, 'atual', { get: function () { return atual.nome; } });
    return API;
  };
})();
