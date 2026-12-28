/* Orquestra de Agentes · tapeçaria
   Um pano bordado em ponto-cruz, pendurado num varão de madeira. Todo bordado tem um avesso:
     avesso  (o que a plateia vê): o registro do trabalho, ao vivo. Uma raia por agente, o tempo da esquerda para a direita.
             barra = etapa (comprimento = duração) · ponto claro = nota · risco vertical = entrega de um para outro
             ponto verde = conferência certa · X vermelho = nó, e a raia para · losango dourado = uma pessoa decidiu
     direito (o que o cliente vê): um mostruário antigo, limpo, com quatro resultados ou a frase da peça.

   O bordado mora em texturas de um texel por ponto (cor e hora em que nasceu); o fragment shader desenha as duas
   pernas do X quando elas cabem na tela e uma versão lisa quando não cabem. Duas chamadas de desenho.

   API: ponta(v) = fundo da agulhinha, onde chega o cordão; lado; vira('avesso'|'direito', 'cliente'|'frase');
        acerta(raycaster) → {agente, texto, b, tipo} ou null; ocupado() = está virando */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, C = ORQ.cor, PI = Math.PI;

  /* ================= medidas em pontos ================= */
  var GL = 176, GA = 88;            /* o pano inteiro */
  var X0 = 44, NT = 128;            /* onde começa o tempo e quantas colunas aparecem */
  var ROLO = 32, FOLGA = 6;         /* quanto o pano rola quando enche */
  var TL = X0 + NT + ROLO + 4;      /* largura da textura do avesso */
  var CPB = 4;                      /* colunas por batida */
  var RELOGIO = 32;                 /* divisões da batida na hora de nascimento de cada ponto */

  /* ================= letras em ponto-cruz ================= */
  function letras(o) { var s = {}; Object.keys(o).forEach(function (k) { s[k] = o[k].split('|'); }); return s; }
  /* 5 pontos de altura: nome dos agentes */
  var F5 = letras({
    A: '.#.|#.#|###|#.#|#.#', B: '##.|#.#|##.|#.#|##.', C: '.##|#..|#..|#..|.##', D: '##.|#.#|#.#|#.#|##.', E: '###|#..|##.|#..|###', F: '###|#..|##.|#..|#..',
    G: '.##.|#...|#.##|#..#|.##.', H: '#.#|#.#|###|#.#|#.#', I: '#|#|#|#|#', J: '..#|..#|..#|#.#|.#.', K: '#.#|#.#|##.|#.#|#.#', L: '#..|#..|#..|#..|###',
    M: '#...#|##.##|#.#.#|#...#|#...#', N: '#..#|##.#|#.##|#..#|#..#', O: '.##.|#..#|#..#|#..#|.##.', P: '##.|#.#|##.|#..|#..', Q: '.##.|#..#|#..#|#.#.|.#.#', R: '##.|#.#|##.|#.#|#.#',
    S: '.##|#..|.#.|..#|##.', T: '###|.#.|.#.|.#.|.#.', U: '#.#|#.#|#.#|#.#|###', V: '#.#|#.#|#.#|#.#|.#.', W: '#...#|#...#|#.#.#|##.##|#...#', X: '#.#|#.#|.#.|#.#|#.#',
    Y: '#.#|#.#|.#.|.#.|.#.', Z: '###|..#|.#.|#..|###', '-': '..|..|##|..|..'
  });
  /* 7 pontos, haste dupla: as frases do cliente */
  var F7 = letras({
    A: '..##..|.####.|##..##|##..##|######|##..##|##..##', B: '#####.|##..##|##..##|#####.|##..##|##..##|#####.', C: '.####.|##..##|##....|##....|##....|##..##|.####.',
    D: '#####.|##..##|##..##|##..##|##..##|##..##|#####.', E: '#####|##...|##...|####.|##...|##...|#####', F: '#####|##...|##...|####.|##...|##...|##...',
    G: '.####.|##..##|##....|##.###|##..##|##..##|.####.', H: '##..##|##..##|##..##|######|##..##|##..##|##..##', I: '####|.##.|.##.|.##.|.##.|.##.|####',
    J: '..####|...##.|...##.|...##.|##.##.|##.##.|.###..', K: '##..##|##.##.|####..|###...|####..|##.##.|##..##', L: '##...|##...|##...|##...|##...|##...|#####',
    M: '##...##|###.###|#######|##.#.##|##...##|##...##|##...##', N: '##..##|###.##|######|##.###|##..##|##..##|##..##', O: '.####.|##..##|##..##|##..##|##..##|##..##|.####.',
    P: '#####.|##..##|##..##|#####.|##....|##....|##....', Q: '.####.|##..##|##..##|##..##|##.###|##..##|.###.#', R: '#####.|##..##|##..##|#####.|##.##.|##..##|##..##',
    S: '.####.|##..##|##....|.####.|....##|##..##|.####.', T: '######|..##..|..##..|..##..|..##..|..##..|..##..', U: '##..##|##..##|##..##|##..##|##..##|##..##|.####.',
    V: '##..##|##..##|##..##|##..##|.####.|.####.|..##..', W: '##...##|##...##|##...##|##.#.##|#######|###.###|##...##', X: '##..##|##..##|.####.|..##..|.####.|##..##|##..##',
    Y: '##..##|##..##|.####.|..##..|..##..|..##..|..##..', Z: '######|....##|...##.|..##..|.##...|##....|######', '.': '..|..|..|..|..|##|##', ',': '..|..|..|..|..|##|##|.#'
  });
  /* 11 pontos, romana de mostruário (haste grossa, fio fino, serifa): a frase da peça */
  var F11 = letras({
    O: '..#####..|.##...##.|###...###|###...###|###...###|###...###|###...###|###...###|###...###|.##...##.|..#####..',
    N: '###...###|.###...#.|.####..#.|.#.##..#.|.#.###.#.|.#..##.#.|.#..####.|.#...###.|.#...###.|.#....##.|###....#.',
    D: '#######..|.###..##.|.###..###|.###..###|.###..###|.###..###|.###..###|.###..###|.###..###|.###..##.|#######..',
    E: '#######|.###..#|.###...|.###...|.###.#.|.#####.|.###.#.|.###...|.###...|.###..#|#######',
    T: '#########|#..###..#|#..###..#|...###...|...###...|...###...|...###...|...###...|...###...|...###...|..#####..',
    M: '####...####|.###...###.|.####.####.|.####.####.|.#.###.###.|.#.###.###.|.#..#..###.|.#..#..###.|.#.....###.|.#.....###.|###...#####',
    R: '#######..|.###..##.|.###..###|.###..###|.###..##.|.#####...|.###.##..|.###.###.|.###..##.|.###..###|#####..##',
    I: '#####|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|.###.|#####',
    A: '....#....|...###...|...###...|..#.###..|..#.###..|..#.###..|.#...###.|.#######.|.#...###.|.#...###.|###.#####',
    U: '#####.###|.###...#.|.###...#.|.###...#.|.###...#.|.###...#.|.###...#.|.###...#.|.###...#.|.####.##.|..#####..',
    C: '..#####.|.##...##|###....#|###.....|###.....|###.....|###.....|###.....|###....#|.##...##|..#####.',
    L: '#####..|.###...|.###...|.###...|.###...|.###...|.###...|.###...|.###...|.###..#|#######',
    G: '..#####..|.##...##.|###....#.|###......|###......|###..####|###...##.|###...##.|###...##.|.##...##.|..#####..',
    S: '.####.#|##..###|##....#|###....|.####..|..####.|...####|#....##|##...##|###..##|#.####.',
    ',': '...|...|...|...|...|...|...|...|.##|.##|.##|.#.|#..', '.': '...|...|...|...|...|...|...|...|.##|.##|...'
  });
  F11['.'] = '..|..|..|..|..|..|..|..|..|##|##'.split('|');
  var BASE = { 'Á': 'A', 'À': 'A', 'Â': 'A', 'Ã': 'A', 'Ç': 'C', 'É': 'E', 'Ê': 'E', 'Í': 'I', 'Ó': 'O', 'Ô': 'O', 'Õ': 'O', 'Ú': 'U' };
  /* acentos da fonte de 7: desenhados acima (ou abaixo) da letra, centrados */
  var ACENTO = { agudo: ['.##', '##.'], grave: ['##.', '.##'], chapeu: ['.##.', '#..#'], til: ['.##.#', '#.##.'], cedilha: ['.##', '##.'] };
  function qualAcento(c) { return 'ÁÉÍÓÚ'.indexOf(c) >= 0 ? 'agudo' : 'ÃÕ'.indexOf(c) >= 0 ? 'til' : 'ÂÊÔ'.indexOf(c) >= 0 ? 'chapeu' : c === 'Ç' ? 'cedilha' : c === 'À' ? 'grave' : ''; }
  function glifo(F, c) { return F[c] || F[BASE[c]] || F7[c] || F7[BASE[c]]; }
  function largura(F, txt, esp) { var l = 0; for (var i = 0; i < txt.length; i++) { var g = glifo(F, txt[i]); l += (g ? g[0].length : (F === F5 ? 2 : F === F7 ? 3 : 4)) + (i < txt.length - 1 ? esp : 0); } return l; }
  /* percorre o texto e chama poe(coluna, linha, índice da letra) para cada ponto */
  function borda(F, txt, x, y, esp, poe) {
    for (var i = 0; i < txt.length; i++) {
      var c = txt[i], g = glifo(F, c), ac = qualAcento(c), r, k;
      if (!g) { x += (F === F5 ? 2 : F === F7 ? 3 : 4) + esp; continue; }
      var baixa = F === F5 && ac && ac !== 'cedilha';      /* na letra miúda, a acentuada fica um ponto mais baixa para caber o acento */
      for (r = 0; r < g.length; r++) { if (baixa && r === 3) continue; for (k = 0; k < g[r].length; k++) if (g[r][k] === '#') poe(x + k, y + r + (baixa && r < 3 ? 1 : 0), i); }
      if (F === F5) {
        if (ac === 'cedilha') poe(x + 1, y + 5, i);
        else if (ac) for (k = 0; k < 3; k++) if (ac === 'til' || k === (ac === 'agudo' ? 2 : 1)) poe(x + k, y - 1, i);
      } else if (ac) {
        var A = ACENTO[ac], ox = x + Math.round((g[0].length - A[0].length) / 2), oy = ac === 'cedilha' ? y + g.length : y - 3;
        for (r = 0; r < A.length; r++) for (k = 0; k < A[r].length; k++) if (A[r][k] === '#') poe(ox + k, oy + r, i);
      }
      x += g[0].length + esp;
    }
    return x - esp;
  }

  /* ================= motivos do mostruário ================= */
  var MOTIVO = {
    coracao: ['..aa...aa..', '.abba.aaaa.', 'abbaaaaaaaa', 'abaaaaaaaaa', 'aaaaaaaaaaa', '.aaaaaaaaa.', '..aaaaaaa..', '...aaaaa...', '....aaa....', '.....a.....'],
    tesoura: ['c...........c', 'cc.........cc', '.cc.......cc.', '..cc.....cc..', '...cc...cc...', '....cc.cc....', '.....cdc.....', '.....ccc.....', '....cc.cc....', '.aaa.a.a.aaa.', 'a...aa.aa...a', 'a...a...a...a', 'a...a...a...a', '.aaa.....aaa.'],
    carretel: ['ddddddddd', '.ddddddd.', '..aabaa..', '..abaab..', '..baaba..', '..aabaa..', '..abaab..', '..baaba..', '..aabaa..', '.ddddddd.', 'ddddddddd'],
    botao: ['....aaaaa....', '..aabbbbbaa..', '.abaaaaaaaba.', '.baaaaaaaaab.', 'abaa..a..aaba', 'abaa..a..aaba', 'abaaaaaaaaaba', 'abaa..a..aaba', 'abaa..a..aaba', '.baaaaaaaaab.', '.abaaaaaaaba.', '..aabbbbbaa..', '....aaaaa....'],
    flor: ['..a..', '.aba.', 'abcba', '.aba.', '..a..'],
    folha: ['.a.a.', 'aa.aa', '..a..', 'aa.aa', '.a.a.']
  };

  /* ================= shaders ================= */
  var FORMA = [
    'uniform float uT,uAT,uAB,uVel,uDes,uAlt,uTopo,uOnda;',
    /* pano: x em unidades, v = 0 no varão e 1 embaixo. A parte ainda enrolada fica junto da vara de baixo */
    'vec3 forma(vec2 p){float v=p.y,L=uDes*uAlt,s=min(v*uAlt,L),k=clamp(s/max(L,.001),0.,1.);float env=sin(3.1416*k);env=env*(.45+.55*k)*min(1.,L);',
    ' float z=env*uOnda*(.085*sin(p.x*.85+uT*.62+k*1.6)+.036*sin(p.x*2.1-uT*.83+k*2.3))+env*.022*sin(p.x*4.4+k*1.1+.5*sin(p.x));',
    ' z+=env*(-uVel*.105*p.x+abs(uVel)*.075*sin(p.x*2.2+k*3.4-uT*5.));',                /* na virada o pano fica para trás e bate */
    ' float vao=abs(sin((p.x+5.3)*3.14159/.9636));float y=uTopo-s-.028*vao*(1.-smoothstep(0.,.22,k));',      /* entre uma alça e outra o pano cede */
    ' float a=mix(uAT,uAB,k*k*(3.-2.*k));float c=cos(a),n=sin(a);return vec3(p.x*c+z*n,y,-p.x*n+z*c);}'
  ].join('\n');

  var VERT = [
    'attribute vec4 aFio;attribute vec3 aCorF;varying vec2 vUv;varying vec3 vN,vW,vCorF;varying float vFio;varying vec2 vLoc;',
    FORMA,
    'void main(){vUv=uv;vec2 p=position.xy;vec3 q=forma(p),dx=forma(p+vec2(.06,0.))-forma(p-vec2(.06,0.)),dy=forma(p+vec2(0.,-.012))-forma(p+vec2(0.,.012));',
    ' vN=normalize(cross(dx,dy)+vec3(0.,0.,1e-6));vFio=aFio.w;vCorF=aCorF;vLoc=vec2(p.x,(.5-p.y)*uAlt);',
    ' if(aFio.w>.5){float a=mix(uAT,uAB,p.y),s=aFio.w-1.;vec3 o=aFio.xyz;o.x+=uOnda*.05*s*sin(uT*1.1+p.y*31.)-uVel*.10*s*sign(p.x);o.z+=uOnda*.04*s*sin(uT*.9+p.y*17.);',
    '  float some=step(p.y,uDes+.001);q+=vec3(o.x*cos(a)+o.z*sin(a),o.y,-o.x*sin(a)+o.z*cos(a))*some;vN=normalize(normal+vec3(0.,0.,1e-5));}',
    ' vec4 w=modelMatrix*vec4(q,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}'
  ].join('\n');

  var FRAG = [
    'varying vec2 vUv,vLoc;varying vec3 vN,vW,vCorF;varying float vFio;',
    'uniform sampler2D tCor,tInfo,tCorD,tInfoD;uniform float uAgora,uRola,uAcende,uNo,uTutti,uPerto;uniform float uNome[12];',
    'uniform vec3 uChave,uCorChave,uAmb,uFumo,uPanoA,uPanoD;uniform float uFumoD;',
    ORQ.glsl.ruido,
    'const vec3 LT=vec3(-.40,.60,.69);const vec3 MT=vec3(-.225,.338,.914);',
    /* uma perna do ponto: um pedacinho de linha roliço que nasce num furo e entra no outro */
    'vec4 perna(float t,float d,float w,float px,vec2 ex,vec2 ey,float torc,float ate){',
    ' float fim=abs(t)/.72;w*=sqrt(max(1.-fim*fim*fim*fim,0.));float iw=1./max(w,.004),u=clamp(d*iw,-1.,1.);',
    ' float cobre=(1.-smoothstep(1.-px*iw,1.+px*iw,abs(d)*iw))*smoothstep(0.,.02,w)*step(t,ate);',
    ' vec3 n=normalize(vec3(ey*u*.92+ex*t*.8,sqrt(max(1.-u*u,0.))+.22));float dif=max(dot(n,LT),0.);',
    ' vec3 tg=normalize(vec3(ex,-t*.8));float th=dot(tg,MT);float br=pow(max(1.-th*th,0.),18.)*dif*dif;',
    ' float cabo=.5+.5*cos((t+d*1.35)*41.);dif*=1.-.52*torc*cabo;br*=1.-.6*torc*cabo;',
    ' return vec4(cobre,dif*mix(1.,.38,smoothstep(.62,1.,fim)),br,1.);}',
    'void main(){',
    ' vec3 N=normalize(vN),V=normalize(cameraPosition-vW);if(dot(N,V)<0.)N=-N;',
    /* roda de luz do refletor: o meio do pano mais claro que as pontas */
    ' float roda=mix(.40,1.12,exp(-vLoc.x*vLoc.x/26.-(vLoc.y+.2)*(vLoc.y+.2)/9.));',
    ' vec3 luz=(uAmb+uCorChave*pow(max(dot(N,uChave)*.88+.12,0.),1.25))*roda;',
    ' vec3 c;',
    ' if(vFio>.5){float tr=.74+.26*sin(vFio*190.)*(1.-smoothstep(.4,1.6,fwidth(vFio)*190.));c=vCorF*luz*tr*(.55+.6*max(N.y,0.));}',
    ' else{',
    '  bool dir=!gl_FrontFacing;vec2 p=vec2(dir?1.-vUv.x:vUv.x,vUv.y)*vec2(' + GL + '.,' + GA + '.);',
    '  vec2 dp=max(vec2(length(vec2(dFdx(p.x),dFdy(p.x))),length(vec2(dFdx(p.y),dFdy(p.y)))),vec2(1e-4));float ppc=1./max(dp.x,dp.y);',
    '  vec2 q=p;float tempo=0.;if(!dir&&p.x>=' + X0 + '.){tempo=1.;q.x+=uRola;}',
    '  vec2 cel=floor(q),f=q-cel;ivec2 ic=ivec2(cel);',
    /* leitura lisa: borda do ponto com exatamente um pixel de transição */
    '  vec2 meio=floor(q+.5),dq=min(dp,vec2(1.));vec2 qs=meio+clamp((q-meio)/dq,-.5,.5);float lod=max(log2(max(dp.x,dp.y)),0.);',
    '  vec4 liso,um,inf;',
    '  if(dir){liso=textureLod(tCorD,qs/vec2(' + GL + '.,' + GA + '.),lod);um=texelFetch(tCorD,ic,0);inf=texelFetch(tInfoD,ic,0);}',
    '  else{liso=textureLod(tCor,qs/vec2(' + TL + '.,' + GA + '.),lod);um=texelFetch(tCor,ic,0);inf=texelFetch(tInfo,ic,0);}',
    '  float cabe=dir?1.:1.-step(' + (X0 + NT) + '.,p.x);liso*=cabe;um*=cabe;',
    /* idade do ponto em batidas; o que ainda não nasceu tem idade enorme e não aparece */
    '  float fixo=step(.9,inf.a),idade=mod(uAgora-floor(inf.r*255.+.5)-floor(inf.g*255.+.5)*256.,65536.)/' + RELOGIO + '.;idade=mix(idade,500.,fixo);',
    '  float nasceu=step(idade,1024.),cresce=clamp(idade/.42,0.,1.)*nasceu;float calor=nasceu*exp(-idade*(dir?1.5:1.05))*step(.5,um.a);',
    '  liso*=mix(1.,smoothstep(0.,.6,cresce),step(.5,um.a));',
    '  float raia=floor(inf.b*255.+.5);float nome=(!dir&&p.x<' + (X0 - 3) + '.&&raia>.5)?uNome[int(raia)-1]:1.;',
    '  float sorte=h21(cel+vec2(dir?7.:0.,tempo*uPerto*0.));',
    /* trama: o buraco nos cantos e o miolo do quadradinho mais alto */
    '  float cabeT=smoothstep(1.6,3.0,ppc),det=smoothstep(4.2,8.5,ppc);',
    '  vec2 cs=cos(6.28318*f);float furoL=(1.+cs.x)*(1.+cs.y)*.25;vec2 ab=abs(f-.5)*2.;float furoN=smoothstep(.80,.99,ab.x)*smoothstep(.80,.99,ab.y);',
    '  float fina=smoothstep(11.,22.,ppc);vec2 fi=f*4.;float tr=mix(sin(fi.x*6.2832)*step(.5,fract(floor(fi.y)*.5)),sin(fi.y*6.2832),step(.5,fract((floor(fi.x)+floor(fi.y))*.5)));',
    '  vec3 base=dir?uPanoD:uPanoA;base*=.90+.20*vn2(p*.13+3.)+.10*(vn2(vec2(p.x*.5,p.y*7.))-.5)*cabeT;',
    '  float relevo=1.-cabeT*(1.-det)*.62*furoL-det*(.90*furoN+.16*(1.-(1.-ab.x*ab.x)*(1.-ab.y*ab.y)))+fina*.16*tr;',
    '  c=base*relevo*.62;',
    /* bainha dobrada e costurada */
    '  vec2 bd=min(p,vec2(' + GL + '.,' + GA + '.)-p);float bx=min(bd.x,bd.y);c*=1.+.35*smoothstep(2.4,1.6,bx)-.5*(smoothstep(.35,0.,abs(bx-2.1)));',
    /* de longe: ponto liso com o grão do ponto-cruz */
    '  float vivo=.90+.20*sorte;vec3 cl=liso.rgb*vivo*nome*(1.-cabeT*(.50*furoL-.10))*(dir?.70:.80);',
    '  vec3 longe=c*(1.-liso.a)+cl;vec3 cor=longe;float aceso=liso.a;',
    '  if(det>.001){',
    '   vec3 perto=c;float px=.75/ppc;',
    '   if(um.a>.5&&nasceu>.5){',
    '    float g=(sorte-.5)*.16,cg=cos(g),sg=sin(g);vec2 o=f-.5;o=mat2(cg,sg,-sg,cg)*o;o+=.02*(vec2(h21(cel+3.),h21(cel+9.))-.5);',
    '    vec2 e1=vec2(.70711,.70711),e2=vec2(.70711,-.70711);float w=.215+.03*(h21(cel+5.)-.5);',
    '    float a1=mix(-.75,.75,clamp(cresce*2.,0.,1.)),a2=mix(-.75,.75,clamp(cresce*2.-1.,0.,1.));',
    '    vec2 os=o+vec2(-.07,.10);float sb=max(1.-smoothstep(w*.55,w*1.5,abs(dot(os,e2))),(1.-smoothstep(w*.55,w*1.5,abs(dot(os,e1))))*step(.5,cresce));perto*=1.-.58*sb*smoothstep(0.,.3,cresce);',
    '    float torc=smoothstep(14.,30.,ppc);vec4 p1=perna(dot(o,e1),dot(o,e2),w,px,e1,e2,torc,a1),p2=perna(dot(o,e2),dot(o,e1),w,px,e2,e1,torc,a2);',
    '    vec3 lc=um.rgb*vivo*nome;float so=1.-.55*(1.-smoothstep(w*.8,w*1.9,abs(dot(o,e1))))*step(.5,cresce);',   /* a de cima faz sombra na de baixo */
    '    vec3 b1=lc*(.20+1.05*p1.y)*so+(lc*.6+.08)*p1.z*.7*so,b2=lc*(.22+1.15*p2.y)+(lc*.6+.08)*p2.z*.95;',
    '    perto=mix(perto,b1,p1.x);perto=mix(perto,b2,p2.x);aceso=mix(liso.a,max(p1.x,p2.x),det);',
    '   }',
    '   cor=mix(longe,perto,det);',
    '  }',
    '  c=cor*luz;',
    /* o ponto que acabou de entrar acende e esfria; o nó aberto respira */
    '  vec3 viva=um.rgb/max(max(um.r,max(um.g,um.b)),.05);viva=mix(viva,vec3(1.,.86,.66),.22);',
    '  float no=step(.4,inf.a)*(1.-fixo);c+=um.rgb*viva*aceso*(calor*uAcende+no*uNo);',
    '  c+=um.rgb*aceso*uTutti*.10;',
    ' }',
    ' float d=length(cameraPosition-vW)*uFumoD;c=mix(uFumo,c,exp(-d*d));gl_FragColor=vec4(clamp(c,0.,20.),1.);}'
  ].join('\n');

  /* ================= a peça ================= */
  ORQ.criarTapecaria = function (ctx) {
    var CT = ORQ.CENA.tapete, V = ORQ.CENA.viagem, L = CT.l, ALT = CT.a - .06, TOPO = CT.y + CT.a / 2 - .05, LC = L / GL, AC = ALT / GA, i, j, k;
    var grupo = new T.Group(); grupo.position.set(CT.x, 0, CT.z); ctx.cena.add(grupo);
    var sorte = ORQ.sorteio(1712);

    /* ---------- raias: os agentes por naipe, com respiro entre naipes ---------- */
    var ordem = [], linha0 = [], raiaDe = [], y = 4;
    ORQ.naipes.forEach(function (n, z) { if (z) y += 3; ORQ.agentes.forEach(function (a) { if (a.naipe === n.id) { raiaDe[a.i] = ordem.length; ordem.push(a.i); linha0.push(y); y += 6; } }); });

    /* ---------- texturas: um texel por ponto ---------- */
    function folha(l) {
      var f = { l: l, cor: new Uint8Array(l * GA * 4), inf: new Uint8Array(l * GA * 4), mudou: true };
      f.tCor = new T.DataTexture(f.cor, l, GA, T.RGBAFormat); f.tCor.colorSpace = T.SRGBColorSpace; f.tCor.minFilter = T.LinearMipmapLinearFilter; f.tCor.magFilter = T.LinearFilter; f.tCor.generateMipmaps = true;
      f.tInf = new T.DataTexture(f.inf, l, GA, T.RGBAFormat); f.tInf.minFilter = f.tInf.magFilter = T.NearestFilter;
      return f;
    }
    var av = folha(TL), di = folha(GL);
    var cache = {}, cT = new T.Color();
    function tinta(hex, tom) {      /* cor de linha em bytes, com o tom aplicado em luz linear */
      var id = hex + tom; if (cache[id]) return cache[id];
      cT.set(hex).multiplyScalar(tom); cT.r = Math.min(1, cT.r); cT.g = Math.min(1, cT.g); cT.b = Math.min(1, cT.b); cT.convertLinearToSRGB();
      return (cache[id] = [Math.round(cT.r * 255), Math.round(cT.g * 255), Math.round(cT.b * 255)]);
    }
    var relogio = 0;                /* em batidas, anda mesmo com a música pausada */
    /* x e lin em pontos, lin contada de cima. nasce em batidas do relógio, ou -1 = já estava ali. marca: 128 = nó */
    function poe(F, x, lin, hex, tom, nasce, raia, marca) {
      if (x < 0 || x >= F.l || lin < 0 || lin >= GA) return;
      var o = ((GA - 1 - lin) * F.l + x) * 4, q = tinta(hex, tom), n = nasce < 0 ? 0 : Math.floor(nasce * RELOGIO) % 65536;
      F.cor[o] = q[0]; F.cor[o + 1] = q[1]; F.cor[o + 2] = q[2]; F.cor[o + 3] = 255;
      F.inf[o] = n & 255; F.inf[o + 1] = n >> 8; F.inf[o + 2] = (raia === undefined ? -1 : raia) + 1; F.inf[o + 3] = nasce < 0 ? 255 : marca || 0; F.mudou = true;
    }
    function vazio(F, x, lin) { return F.cor[((GA - 1 - lin) * F.l + x) * 4 + 3] === 0; }

    /* ================= avesso: o registro ================= */
    var colBase, colAte, livre, barras, marcas, reg, rolando, prefere, moveu, abertos, miolo;      /* miolo: coluna em que o meio da barra já foi ocupado por um sinal */
    /* a franja de cada barra segue um padrão do agente, como fita de bordado popular */
    var FRANJA = ['#.', '##.', '#..', '#.#.#...', '##..', '#...'];
    function zera() {
      av.cor.fill(0); av.inf.fill(0); av.mudou = true;
      barras = ORQ.agentes.map(function () { return []; }); marcas = []; reg = []; livre = ORQ.agentes.map(function () { return -1e9; }); abertos = ORQ.agentes.map(function () { return null; });
      rolando = -1; prefere = 0; moveu = -9; miolo = ORQ.agentes.map(function () { return -1e9; });
      /* nomes, na cor de cada um, e a costura que prende a fita dos nomes */
      ordem.forEach(function (ag, r) { var a = ORQ.agentes[ag], tx = a.curto.toUpperCase(), l = largura(F5, tx, 1); borda(F5, tx, X0 - 5 - l, linha0[r], 1, function (x, lin) { poe(av, x, lin, a.cor, 1, -1, r); }); });
      for (var q = 2; q < GA - 2; q++) if (q % 3 !== 2) poe(av, X0 - 2, q, C.marfim, .30, -1);
      historico();
    }
    function colDe(b) { return Math.floor(b * CPB + .001); }

    /* anota um acontecimento. Tudo entra pela hora em que aconteceu e só é bordado quando a miçanga chega */
    function marca(b, o) { o.b = b; o.c = colDe(b); marcas.push(o); }
    function anota(tipo, d, b) {
      var i = d.agente, l, u;
      if (tipo === 'etapa') {
        l = barras[i]; u = l[l.length - 1]; if (u && u.c1 > colDe(b) - 1) u.c1 = Math.max(u.c0 + 1, colDe(b) - 1);
        l.push({ tipo: 'etapa', agente: i, texto: d.texto, b: b, c0: colDe(b), c1: Math.max(colDe(b) + 2, Math.round((b + d.dur) * CPB) - 1) });
      } else if (tipo === 'nota') marca(b, { tipo: 'nota', agente: i, forca: d.forca || .7 });
      else if (tipo === 'confere') marca(b, { tipo: 'confere', agente: i, ok: d.ok !== false, texto: d.texto });
      else if (tipo === 'entrega') marca(b + .75, { tipo: 'entrega', de: d.de, para: d.para, texto: d.texto || 'entrega', agente: typeof d.de === 'number' ? d.de : typeof d.para === 'number' ? d.para : 0 });
      else if (tipo === 'no' || tipo === 'espera') {
        l = barras[i]; u = l[l.length - 1]; if (u && u.c1 > colDe(b)) u.c1 = Math.max(u.c0 + 1, colDe(b));
        abertos[i] = { tipo: tipo, agente: i, texto: d.texto, b: b, c0: colDe(b), c1: 1e9 }; barras[i].push(abertos[i]);
        if (tipo === 'no') marca(b, { tipo: 'no', agente: i, texto: d.texto });
      } else if (tipo === 'decisao') {
        if (abertos[i]) { abertos[i].c1 = colDe(b); abertos[i] = null; }
        marca(b, { tipo: 'decisao', agente: i, sim: d.sim !== false, texto: d.sim !== false ? 'Uma pessoa disse sim' : 'Uma pessoa disse não' });
      }
    }
    function acende(r, b) { prefere = r; moveu = b; }

    var XNO = ['##..##', '.####.', '..##..', '.####.', '##..##'], SIM = ['..#..', '.###.', '##o##', '.###.', '..#..'], NAO = ['..#..', '.#.#.', '#...#', '.#.#.', '..#..'];
    function desenho(D, c, r, hex, tom, nasce, marcaNo) {
      for (var a = 0; a < D.length; a++) for (var z = 0; z < D[a].length; z++) {
        var x = X0 + c + z - colBase, o = ((GA - 1 - linha0[r] - a) * TL + x) * 4;
        if (D[a][z] === '.') { if (x < TL) { av.cor[o] = av.cor[o + 1] = av.cor[o + 2] = av.cor[o + 3] = av.inf[o + 3] = 0; } }
        else poe(av, x, linha0[r] + a, hex, D[a][z] === 'o' ? tom * 1.6 : tom, nasce < 0 ? -1 : nasce + (z + a * .4) * .07, r, marcaNo);
      }
      livre[r] = c + D[0].length + 1;
    }
    function bordaColuna(c, ao) {   /* ao = hora do relógio em que estes pontos nascem (-1 = já estavam) */
      var x = X0 + c - colBase, r, q, l, u, ag, a, lin, z;
      if (x >= TL) return;
      if (c % (CPB * 4) === 0) { poe(av, x, GA - 3, C.marfim, .26, -1); poe(av, x, GA - 4, C.marfim, .26, -1); }     /* um risquinho a cada compasso */
      for (r = 0; r < 12; r++) {
        ag = ordem[r]; a = ORQ.agentes[ag]; lin = linha0[r]; l = barras[ag]; u = null;
        for (q = l.length - 1; q >= 0; q--) if (c >= l[q].c0 && c < l[q].c1) { u = l[q]; break; }
        if (c < livre[r]) continue;
        if (u && u.tipo === 'etapa') {
          var F = FRANJA[r % 6], ponta = c === u.c0 || c === u.c1 - 1;
          for (z = 1; z <= 3; z++) if (z !== 2 || miolo[r] !== c) poe(av, x, lin + z, a.cor, z === 2 ? .80 : .92, ao, r);
          if (!ponta) { z = F[(c - u.c0 - 1) % F.length] === '#' ? .70 : .30; poe(av, x, lin, a.cor, z, ao, r); poe(av, x, lin + 4, a.cor, z, ao, r); }
          if (ao >= 0 && c === u.c0) acende(r, relogio);
        } else if (u && u.tipo === 'espera') { if ((c - u.c0) % 3 === 1) poe(av, x, lin + 2, C.ouroClaro, .75, ao, r); }
        else if (!u && c % 4 === 0) poe(av, x, lin + 2, a.cor, .20, -1, r);       /* fio-guia da raia */
      }
      /* marcas que caem nesta coluna, por cima das barras */
      for (q = 0; q < marcas.length; q++) {
        var M = marcas[q]; if (M.c > c) continue;
        if (M.c < c - 2) { marcas.splice(q--, 1); continue; }     /* perdeu a vez */
        if (M.tipo === 'entrega') {
          var r1 = typeof M.de === 'number' ? raiaDe[M.de] : -1, r2 = typeof M.para === 'number' ? raiaDe[M.para] : -1;
          var h1 = r1 < 0 ? 0 : linha0[r1] + 2, h2 = r2 < 0 ? 0 : linha0[r2] + 2, cor = r1 >= 0 ? ORQ.agentes[M.de].cor : M.de === 'maestro' ? C.ouro : C.creme, h, n = Math.abs(h2 - h1), s = h2 > h1 ? 1 : -1;
          for (h = 0; h <= n; h++) if (vazio(av, x, h1 + h * s) && (r1 >= 0 && r2 >= 0 || h % 2 === 0)) poe(av, x, h1 + h * s, cor, r1 >= 0 && r2 >= 0 ? .74 : .42, ao < 0 ? -1 : ao + h / Math.max(8, n) * .8, r1 < 0 ? r2 : r1);
          reg.push({ tipo: 'entrega', agente: M.agente, texto: M.texto, b: M.b, c0: c, c1: c + 1, y0: Math.min(h1, h2), y1: Math.max(h1, h2) });
        } else {
          r = raiaDe[M.agente]; lin = linha0[r]; a = ORQ.agentes[M.agente];
          if (M.tipo === 'nota') { if (c >= livre[r] && !vazio(av, x, lin + 2)) { cT.set(a.cor); poe(av, x, lin + 2, clara(M.agente), 1, ao, r); if (ao >= 0 && relogio - moveu > .9) acende(r, relogio); } }
          else if (M.tipo === 'confere') { for (z = 1; z <= 3; z++) poe(av, x, lin + z, M.ok ? '#4fe08e' : C.no, 1, ao, r, M.ok ? 0 : 128); poe(av, x - 1, lin + 2, M.ok ? '#4fe08e' : C.no, 1, ao, r, M.ok ? 0 : 128); poe(av, x + 1, lin + 2, M.ok ? '#4fe08e' : C.no, 1, ao, r, M.ok ? 0 : 128); miolo[r] = c + 1; reg.push({ tipo: 'confere', agente: M.agente, texto: M.texto + (M.ok ? ': confere' : ': não confere'), b: M.b, c0: c - 1, c1: c + 2 }); if (ao >= 0) acende(r, relogio); }
          else if (M.tipo === 'no') { desenho(XNO, c + 1, r, C.no, 1, ao, 128); reg.push({ tipo: 'no', agente: M.agente, texto: M.texto, b: M.b, c0: c, c1: c + 8 }); if (ao >= 0) acende(r, relogio + 1.2); }
          else if (M.tipo === 'decisao') { c = Math.max(c, livre[r] - 1); desenho(M.sim ? SIM : NAO, c + 1, r, C.ouroClaro, .95, ao); reg.push({ tipo: 'decisao', agente: M.agente, texto: M.texto, b: M.b, c0: c, c1: c + 7 }); c = x - X0 + colBase; if (ao >= 0) acende(r, relogio + 1.2); }
        }
        marcas.splice(q--, 1);
      }
    }
    var claras = ORQ.agentes.map(function (a) { return '#' + new T.Color(a.cor).lerp(new T.Color('#fff4e0'), .72).getHexString(); });
    function clara(i) { return claras[i]; }

    /* o pano não começa em branco: traz o que os mesmos fluxos bordaram antes de a plateia chegar */
    function historico() {
      var ini = -V - 20; colBase = colDe(ini); colAte = colBase - 1;
      var lista = [], ev = [];
      [['cancelada', -31], ['rotina', -27], ['produto', -27.5], ['video', -23], ['cliente', -29], ['no', -19.5], ['cliente', -13]].forEach(function (z) {
        var M = ORQ.missao[z[0]]; if (!M) return;
        M.partitura.forEach(function (n) { lista.push([z[1] + n[0], n, z[1]]); });
      });
      function id(q) { return ORQ.indice[q] === undefined ? q : ORQ.indice[q]; }
      lista.forEach(function (z) {
        var n = z[1], b = z[0], g;
        if (n[1] === 'p') { g = ORQ.agentes[id(n[2])]; ev.push([b, 'etapa', { agente: g.i, texto: g.etapas[n[3]], dur: n[4] }]); for (var h = Math.ceil(b * 2); h < (b + n[4]) * 2; h++) if (g.ritmo[((h % 16) + 16) % 16] !== '.') ev.push([h / 2, 'nota', { agente: g.i }]); }
        else if (n[1] === 'e') ev.push([b, 'entrega', { de: id(n[2]), para: id(n[3]), texto: n[4] }]);
        else if (n[1] === 'c') ev.push([b, 'confere', { agente: id(n[2]), texto: n[3], ok: n[4] }]);
        else if (n[1] === 'no') { ev.push([b, 'no', { agente: id(n[2]), texto: n[3] }]); ev.push([b + 2.4, 'decisao', { agente: id(n[2]) }]); }
        else if (n[1] === 'ap') { ev.push([b, 'espera', { agente: id(n[2]), texto: n[3] }]); ev.push([b + .4, 'decisao', { agente: id(n[2]) }]); }
      });
      ev.sort(function (a, b) { return a[0] - b[0]; });
      ev.forEach(function (e) { if (e[0] < -V) anota(e[1], e[2], e[0]); });
      marcas = marcas.filter(function (M) { return M.c >= colBase; });
      while (colAte < colDe(-V) - 1) bordaColuna(++colAte, -1);
      prefere = raiaDe[ORQ.indice.whats];
    }

    function rola() {               /* fim da rolagem: o que passou sai pela esquerda */
      for (var q = 0; q < GA; q++) [av.cor, av.inf].forEach(function (A) { var o = q * TL * 4; A.copyWithin(o + X0 * 4, o + (X0 + ROLO) * 4, o + TL * 4); A.fill(0, o + (TL - ROLO) * 4, o + TL * 4); });
      colBase += ROLO; av.mudou = true;
      barras.forEach(function (l, i) { barras[i] = l.filter(function (u) { return u.c1 > colBase; }); }); reg = reg.filter(function (u) { return u.c1 > colBase; });
    }

    /* ================= direito: o que o cliente vê ================= */
    var LINHO = { vinho: '#6d1226', ferrugem: '#a8421f', musgo: '#4d6a2c', azul: '#2c5a7d', mostarda: '#b57a16', rosa: '#a83a5c', tinta: '#33121a', madeira: '#7a4a24' };
    function motivo(nome, x, yy, a, b, c2, d) {
      var M = MOTIVO[nome], pal = { a: a, b: b, c: c2 || a, d: d || a };
      M.forEach(function (l, r) { for (var z = 0; z < l.length; z++) if (l[z] !== '.') poe(di, x + z, yy + r, pal[l[z]], 1, -1); });
    }
    function quadro(p, col, lin, hex, a) { poe(di, col, lin, hex, 1, -1); }
    function moldura() {
      var x, r, W = GL - 1, H = GA - 1;
      function quatro(x, yy, hex) { [[x, yy], [W - x, yy], [x, H - yy], [W - x, H - yy]].forEach(function (q) { poe(di, q[0], q[1], hex, 1, -1); }); }
      /* dois filetes e, entre eles, uma ramagem em onda com flores: tudo espelhado nos quatro cantos */
      for (x = 4; x <= GL / 2; x++) { quatro(x, 3, LINHO.vinho); if (x > 12) quatro(x, 13, x % 2 ? LINHO.vinho : LINHO.ferrugem); }
      for (r = 4; r <= GA / 2; r++) { quatro(3, r, LINHO.vinho); if (r > 12) quatro(13, r, r % 2 ? LINHO.vinho : LINHO.ferrugem); }
      var onda = [0, 1, 2, 2, 2, 1, 0, -1, -2, -2, -2, -1];
      for (x = 17; x <= GL / 2; x++) { var o = onda[(x - 17) % 12]; quatro(x, 8 + o, LINHO.musgo); if ((x - 17) % 12 === 3) { flor(x, 6, LINHO.rosa); } if ((x - 17) % 12 === 9) flor(x, 10, LINHO.azul); }
      for (r = 17; r <= GA / 2; r++) { var o2 = onda[(r - 17) % 12]; quatro(8 + o2, r, LINHO.musgo); if ((r - 17) % 12 === 3) flor(6, r, LINHO.mostarda, 1); if ((r - 17) % 12 === 9) flor(10, r, LINHO.rosa, 1); }
      function flor(x, yy, hex) { [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (q, i) { quatro(x + q[0], yy + q[1], i ? hex : LINHO.mostarda); }); }
      /* estrela de oito pontas nos cantos */
      var E = ['a..a..a', '.a.a.a.', '..aba..', 'aabbbaa', '..aba..', '.a.a.a.', 'a..a..a'];
      E.forEach(function (l, q) { for (var z = 0; z < 7; z++) if (l[z] !== '.') quatro(5 + z, 5 + q, l[z] === 'b' ? LINHO.mostarda : LINHO.vinho); });
    }
    /* completa a linha com um raminho, como nos mostruários antigos, para o bloco ficar justificado */
    function ramo(x0, x1, yy, hex, espelha) {
      var n = x1 - x0; if (n < 5) return;
      for (var z = 0; z <= n; z++) { var x = espelha ? x1 - z : x0 + z, q = z % 6; poe(di, x, yy + (q < 3 ? 0 : 1), LINHO.musgo, 1, -1); if (q === 1) { poe(di, x, yy - 1, LINHO.musgo, 1, -1); poe(di, x, yy - 2, hex, 1, -1); } if (q === 4) { poe(di, x, yy + 2, LINHO.musgo, 1, -1); poe(di, x, yy + 3, hex, 1, -1); } }
    }
    var textoD = '';
    function bordaDireito(texto, ao) {   /* a moldura já está pronta; o texto é bordado enquanto o pano assenta */
      di.cor.fill(0); di.inf.fill(0); textoD = texto; moldura();
      var W = GL, n = 0;
      if (texto === 'frase') {
        [['ONDE TEM ROTINA,', 21], ['EU COLOCO', 38], ['AGENTES.', 55]].forEach(function (z, r) {
          var l = largura(F11, z[0], 1), x = Math.round((W - l) / 2);
          borda(F11, z[0], x, z[1], 1, function (cx, cy, i) { poe(di, cx, cy, r === 2 ? [LINHO.vinho, LINHO.ferrugem, LINHO.mostarda, LINHO.musgo, LINHO.azul, LINHO.rosa, LINHO.vinho, LINHO.ferrugem][i] : LINHO.tinta, 1, ao + (cx - 20) / 136 * 1.0 + r * .75); });
        });
        motivo('tesoura', 28, 36, LINHO.vinho, LINHO.ferrugem, LINHO.azul, LINHO.mostarda); motivo('botao', 135, 37, LINHO.mostarda, LINHO.ferrugem);
        motivo('carretel', 30, 55, LINHO.rosa, LINHO.vinho, '', LINHO.madeira); motivo('coracao', 136, 55, LINHO.vinho, LINHO.rosa);
        n = 71; ramo(24, 86, n, LINHO.rosa); ramo(89, 151, n, LINHO.rosa, true);
      } else {
        [['MENSAGEM RESPONDIDA', LINHO.vinho], ['ANÚNCIO NO AR', LINHO.azul], ['NOTA CERTA', LINHO.ferrugem], ['ENTREGA AVISADA', LINHO.musgo]].forEach(function (z, r) {
          var l = largura(F7, z[0], 1), x = Math.round((W - l) / 2), yy = 20 + r * 14;
          borda(F7, z[0], x, yy, 1, function (cx, cy) { poe(di, cx, cy, z[1], 1, ao + (cx - 20) / 136 * 1.1 + r * .5); });
          var lado = x - 5 - 19; if (r === 0) return;
          if (r === 1) { motivo('botao', 24, yy - 3, LINHO.mostarda, LINHO.ferrugem); motivo('botao', 139, yy - 3, LINHO.mostarda, LINHO.ferrugem); }
          if (r === 2) { motivo('tesoura', 24, yy - 3, LINHO.vinho, LINHO.vinho, LINHO.azul, LINHO.mostarda); motivo('tesoura', 139, yy - 3, LINHO.vinho, LINHO.vinho, LINHO.azul, LINHO.mostarda); ramo(41, x - 5, yy + 3, LINHO.rosa); ramo(W - x + 4, 134, yy + 3, LINHO.rosa, true); }
          if (r === 3) { motivo('coracao', 25, yy - 1, LINHO.vinho, LINHO.rosa); motivo('coracao', 140, yy - 1, LINHO.vinho, LINHO.rosa); }
        });
      }
      di.mudou = true;
    }

    /* ================= malha do pano, com os fios soltos do avesso ================= */
    function malhaPano() {
      var NX = 72, NY = 26, pos = [], uv = [], nor = [], fio = [], cf = [], idx = [], ix, iy, q, z;
      for (iy = 0; iy <= NY; iy++) for (ix = 0; ix <= NX; ix++) {
        pos.push((ix / NX - .5) * L, iy / NY, 0); uv.push(ix / NX, 1 - iy / NY); nor.push(0, 0, 1); fio.push(0, 0, 0, 0); cf.push(0, 0, 0);
        if (ix < NX && iy < NY) { var o = iy * (NX + 1) + ix; idx.push(o, o + NX + 1, o + 1, o + 1, o + NX + 1, o + NX + 2); }
      }
      var cx = new T.Color(), P = new T.Vector3(), Q = new T.Vector3(), tg = new T.Vector3(), n1 = new T.Vector3(), n2 = new T.Vector3(), up = new T.Vector3(0, 0, 1);
      /* fio(x, v, lado, comprimento, cor): sai da borda, cai com o próprio peso e termina num nozinho */
      function solto(x, v, lado, comp, hex, tom, giro) {
        var q, z, S = 9, M = 5, v0 = pos.length / 3, raio = .021;
        function pt(s, saida) { return saida.set(lado * (.05 + .20 * Math.sin(Math.min(1, s * 1.5) * 1.5708)) * (.6 + .8 * comp) + .07 * Math.sin(s * 5 + giro) * s, .05 * s - comp * Math.pow(s, 1.55), .05 + .10 * Math.sin(s * 2.6 + giro * .5) * (1 - .4 * s)); }
        cx.set(hex).multiplyScalar(tom);
        for (var s = 0; s <= S; s++) {
          var u = s / S; pt(u, P); pt(u + .02, Q); tg.copy(Q).sub(P).normalize(); n1.crossVectors(tg, up).normalize(); n2.crossVectors(tg, n1);
          var no = Math.abs(u - .78) < .06 ? 2.4 : 1, rr = raio * no * (s === S ? .5 : 1);
          for (q = 0; q < M; q++) {
            var w = q / M * PI * 2, a = Math.cos(w), b = Math.sin(w); pos.push(x, v, 0); uv.push(0, 0); nor.push(n1.x * a + n2.x * b, n1.y * a + n2.y * b, n1.z * a + n2.z * b);
            fio.push(P.x + (n1.x * a + n2.x * b) * rr, P.y + (n1.y * a + n2.y * b) * rr, P.z + (n1.z * a + n2.z * b) * rr, 1 + u); cf.push(cx.r, cx.g, cx.b);
            if (s < S) { z = (q + 1) % M; var A = v0 + s * M; idx.push(A + q, A + M + q, A + z, A + z, A + M + q, A + M + z); }
          }
        }
      }
      ordem.forEach(function (ag, r) { solto(-L / 2 + .02, (linha0[r] + 2.5) / GA, -1, .26 + sorte() * .42, ORQ.agentes[ag].cor, .75, sorte() * 6); });
      for (q = 0; q < 7; q++) solto(L / 2 - .02, .08 + .86 * (q + sorte() * .7) / 7, 1, .22 + sorte() * .5, ORQ.agentes[Math.floor(sorte() * 12)].cor, .7, sorte() * 6);
      for (q = 0; q < 9; q++) solto((sorte() - .5) * L * .96, 1, sorte() < .5 ? -.6 : .6, .25 + sorte() * .45, q % 3 ? ORQ.agentes[Math.floor(sorte() * 12)].cor : C.marfim, .6, sorte() * 6);
      var g = new T.BufferGeometry();
      [['position', pos, 3], ['uv', uv, 2], ['normal', nor, 3], ['aFio', fio, 4], ['aCorF', cf, 3]].forEach(function (z) { g.setAttribute(z[0], new T.Float32BufferAttribute(z[1], z[2])); });
      g.setIndex(idx); return g;
    }
    var u = {
      tCor: { value: av.tCor }, tInfo: { value: av.tInf }, tCorD: { value: di.tCor }, tInfoD: { value: di.tInf },
      uT: { value: 0 }, uAT: { value: 0 }, uAB: { value: 0 }, uVel: { value: 0 }, uDes: { value: 1 }, uAlt: { value: ALT }, uTopo: { value: TOPO }, uOnda: { value: 1 },
      uAgora: { value: 0 }, uRola: { value: 0 }, uAcende: { value: 5 }, uNo: { value: 0 }, uTutti: { value: 0 }, uPerto: { value: 0 }, uNome: { value: new Float32Array(12).fill(1) },
      uChave: { value: new T.Vector3(-.3, .6, .7) }, uCorChave: { value: new T.Color(1, 1, 1) }, uAmb: { value: new T.Color(.1, .1, .1) }, uFumo: { value: new T.Color(C.noite) }, uFumoD: { value: .016 },
      uPanoA: { value: new T.Color('#432a2a') }, uPanoD: { value: new T.Color('#c4a988') }
    };
    var mat = new T.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide });
    var pano = new T.Mesh(malhaPano(), mat); pano.name = 'tapecaria-pano'; pano.frustumCulled = false; grupo.add(pano);

    /* ================= varão, vara de baixo, cordas e agulhinha: uma malha só, com ossos ================= */
    var P = ORQ.peca, Mz = ORQ.matriz, oT = new T.Bone(), oB = new T.Bone(), oR = new T.Bone(), oA = new T.Bone(); grupo.add(oT, oB, oR, oA);
    function vara(r, meio, cor, em) {   /* torneada: pinha na ponta, anéis, garganta e corpo com leve barriga */
      var f = [[0, meio + .34], [r * .7, meio + .325], [r * 1.35, meio + .27], [r * 1.55, meio + .20], [r * 1.35, meio + .13], [r * .8, meio + .085], [r * .8, meio + .07], [r * 1.5, meio + .06], [r * 1.6, meio + .035], [r * 1.5, meio + .01], [r * .95, meio], [r * .95, meio - .10], [r * 1.12, meio - .115], [r * 1.12, meio - .15], [r, meio - .17], [r * 1.03, 0]];
      var perfil = f.map(function (p) { return [p[0], -p[1]]; }).concat(f.slice(0, -1).reverse());
      return P(ORQ.torno(perfil, 14), { cor: cor, rug: .42, em: em });
    }
    var deitado = Mz(0, 0, 0, 0, 0, PI / 2), topo = [vara(.075, 5.42, '#8a5630', deitado)], VARAO = TOPO + .13;
    for (i = 0; i <= 11; i++) {   /* alças de tecido */
      var gx = -5.3 + .9636 * i; gx = m.limita(gx, -5.16, 5.16);
      topo.push(P(new T.CylinderGeometry(1, 1, .26, 12, 1), { cor: '#4a1a22', rug: .95, em: new T.Matrix4().multiplyMatrices(Mz(gx, -.035, 0), new T.Matrix4().multiplyMatrices(Mz(0, 0, 0, 0, 0, PI / 2), Mz(0, 0, 0, 0, 0, 0, .128, 1, .098))) }));
    }
    [-1, 1].forEach(function (l) {      /* corda que segura o varão: as duas pontas sobem para o mesmo gancho, por isso ele pode girar */
      topo.push(P(ORQ.haste([l * 5.40, .05, 0], [0, 4.3, 0], .024, 6, .024), { cor: '#8b7355', rug: .9 }));
      topo.push(P(new T.TorusGeometry(.098, .026, 6, 14), { cor: '#8b7355', rug: .9, em: Mz(l * 5.40, 0, 0, 0, PI / 2, 0) }));
    });
    var pecas = [{ osso: oT, pecas: topo }, { osso: oB, pecas: [vara(.062, 5.38, '#7b4a29', deitado)] },
      { osso: oR, pecas: [P(new T.CylinderGeometry(1, 1, L - .04, 18, 1), { cor: '#35161a', rug: .95, em: deitado })] },
      { osso: oA, pecas: [P(ORQ.torno([[0, -.62], [.010, -.56], [.020, -.36], [.026, -.12], [.026, -.02], [.021, .0]], 10), { cor: C.ouroClaro, met: 1, rug: .22, brilho: .35 }), P((function () { var g = new T.TorusGeometry(.030, .012, 6, 14); g.scale(1, 1.9, 1); return g; })(), { cor: C.ouroClaro, met: 1, rug: .2, brilho: .5, em: Mz(0, .045, 0) })] }];
    var ferragem = ORQ.boneco(grupo, pecas, ORQ.materialPecas({ rim: '#ff9a5a', rimForca: .18, ambiente: .75 })); ferragem.name = 'tapecaria-varao';

    /* ================= movimento ================= */
    var api = { lado: 'avesso' }, angT = 0, angA = 0, angDe = 0, angPara = 0, kV = 1, angB = new ORQ.Mola(0, 95, 11.5), balanco = new ORQ.Mola(0, 30, 3.2), ate = -1, tAnt = 0, desAnt = -1;
    var DUR = 1.4;
    /* antecipa um pouco para trás, gira pesado e passa um triz do ponto */
    function curvaVira(k) { if (k <= 0) return 0; if (k >= 1) return 1; var e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; return e - .035 * Math.sin(m.limita(k / .28, 0, 1) * PI) * (1 - k); }
    var pedido = '';
    api.vira = function (lado, texto) {
      lado = lado === 'direito' ? 'direito' : 'avesso'; texto = texto || 'cliente'; ate = -1;
      if (lado === api.lado && (lado === 'avesso' || texto === textoD)) return;
      var outra = lado === api.lado;      /* mesmo lado, outro texto: dá a volta inteira e troca o bordado quando o pano está de costas */
      api.lado = lado; angDe = angT; angPara = angPara + (outra ? 2 : 1) * PI; kV = 0; pedido = '';
      if (lado === 'direito') { if (outra) pedido = texto; else bordaDireito(texto, relogio + (DUR * .62) / ORQ.batida); }
    };
    api.ocupado = function () { return kV < 1; };
    ORQ.em('tutti', function (d) { if (d.fase === 'termina' && !d.cedo) { api.vira('direito', 'frase'); ate = relogio + 10 + DUR / ORQ.batida; } else if (d.fase === 'prepara' && api.lado === 'direito') api.vira('avesso'); });

    /* o que acontece vira anotação */
    ORQ.em('etapa', function (d) { anota('etapa', d, d.b); });
    ORQ.em('nota', function (d) { anota('nota', d, d.b); });
    ORQ.em('confere', function (d) { anota('confere', d, d.b); });
    ORQ.em('entrega', function (d) { anota('entrega', d, d.b); });
    ORQ.em('no', function (d) { anota('no', d, d.b); });
    ORQ.em('desatado', function (d) { anota('decisao', d, d.b); });
    ORQ.em('aprovacao', function (d) { if (d.aberta) anota('espera', d, d.b); });
    ORQ.em('aprovado', function (d) { anota('decisao', d, d.b); });

    /* ponto do pano (coluna, linha) no mundo, com o pano parado e de frente */
    var agora = new T.Vector3(), olho = new T.Vector3(CT.x, CT.y, CT.z + .4), dirA = new T.Vector3(), alvoA = new T.Vector3(), baixo = new T.Vector3(0, -1, 0), escA = 1, xA = 0, yA = 0, comecou = false;
    var DESLOCA = new T.Vector3(.20, .30, .44);
    function noPano(col, lin, v) { return v.set((col / GL - .5) * L, TOPO - lin / GA * ALT, 0); }

    api.atualizar = function (dt, t, b) {
      var cl = ctx.clima, tap = cl.tapete === undefined ? 1 : cl.tapete, calmo = ctx.parado ? 1 : 0, r, q;
      if (t < tAnt - .001) { relogio = 0; zera(); if (api.lado !== 'avesso') { api.lado = 'avesso'; angT = angA = angDe = angPara = 0; angB.v = angB.alvo = angB.vel = 0; kV = 1; } comecou = false; }
      tAnt = t; relogio += dt / ORQ.batida;
      grupo.visible = tap > .002;

      /* ---------- borda o que já chegou ---------- */
      var c = colDe(b - V);
      while (colAte < c) bordaColuna(++colAte, relogio);
      if (rolando < 0 && colAte - colBase > NT - FOLGA - 1) rolando = 0;
      if (rolando >= 0) { rolando += dt / ORQ.batida / 2.2; if (rolando >= 1 || colAte - colBase > NT + ROLO - 2) { rola(); rolando = -1; } }
      u.uRola.value = rolando < 0 ? 0 : ORQ.curva.vaivem(m.limita(rolando, 0, 1)) * ROLO;

      /* ---------- virada ---------- */
      if (ate >= 0 && relogio >= ate) { ate = -1; api.vira('avesso'); }
      if (kV < 1) { kV = Math.min(1, kV + dt / DUR); angT = m.mistura(angDe, angPara, curvaVira(kV)); if (pedido && kV > .5) { bordaDireito(pedido, relogio + .45 * DUR / ORQ.batida); pedido = ''; } }
      if (kV >= 1 && Math.abs(angPara) > 40) { var vt = Math.round(angPara / (2 * PI)) * 2 * PI; if (Math.abs(vt - angPara) < .01 || Math.abs(Math.abs(vt - angPara) - PI) < .01) { angPara -= vt; angT -= vt; angB.v -= vt; angB.alvo -= vt; } }
      if (kV >= 1) angT = angPara;
      var vel = dt > 0 ? (angT - angA) / dt : 0; angA = angT;
      u.uVel.value = m.segue(u.uVel.value, m.limita(calmo ? vel * .4 : vel, -5, 5), 14, dt);
      angB.alvo = angT; angB.passo(dt);

      /* ---------- entrada: o varão desce e o pano desenrola ---------- */
      var desce = ORQ.curva.sai(m.limita(tap / .28, 0, 1)), des = tap >= 1 ? 1 : m.suave(.2, 1, tap);
      if (desAnt >= 0 && dt > 0) balanco.vel += (des - desAnt) * 1.1; desAnt = des; balanco.passo(dt);
      var sobe = (1 - desce) * 4.2;
      grupo.position.y = sobe; grupo.position.z = CT.z + .9 * Math.abs(Math.sin(angT));     /* de lado, vem um pouco à frente para não furar a cortina */
      u.uDes.value = Math.max(.012, des); u.uAT.value = angT; u.uAB.value = angB.v; u.uT.value = t % 3600; u.uOnda.value = calmo ? 0 : 1;
      oT.position.set(0, VARAO, 0); oT.rotation.y = angT;
      var yB = TOPO - u.uDes.value * ALT - .045, rl = Math.sqrt(.0038 + (1 - des) * .040);
      oB.position.set(0, yB, 0); oB.rotation.set(calmo ? 0 : balanco.v * .3, angB.v, 0); oR.position.copy(oB.position); oR.rotation.set((1 - des) * 30, angB.v, 0, 'YXZ'); oR.scale.set(1, rl, rl); oR.visible = true;
      if (des > .995) oR.scale.set(.001, .001, .001);

      /* ---------- agulhinha e ponta do cordão ---------- */
      var col = X0 + colAte - colBase - u.uRola.value + 1.2, lin = m.mistura(linha0[prefere] + 2.5, 60, m.suave(4, 8, b - moveu));      /* sem trabalho, a agulha descansa mais embaixo, com o cordão solto */
      noPano(col, lin, agora);
      if (!comecou) { xA = agora.x; yA = agora.y; comecou = true; }
      xA = m.segue(xA, agora.x, 6, dt); yA = m.segue(yA, agora.y, 5.5, dt);
      var frente = api.lado === 'avesso' && kV > .8 && des > .97 ? 1 : 0; escA = m.segue(escA, frente, 9, dt);
      var pica = calmo ? 0 : Math.pow(Math.max(0, Math.sin(b * PI * 2)), 2) * .15;     /* entra e sai do pano na colcheia */
      alvoA.set(xA, yA, .02); olho.copy(alvoA).addScaledVector(DESLOCA, 1 + pica * 1.3);
      dirA.copy(alvoA).sub(olho).normalize(); oA.position.copy(olho); oA.quaternion.setFromUnitVectors(baixo, dirA); oA.scale.setScalar(Math.max(.001, escA));
      /* de costas para a plateia, o cordão segue pela ponta da vara de baixo e não risca o texto */
      if (escA < .999) { alvoA.set(5.62, yB, .05); olho.lerp(alvoA, 1 - ORQ.curva.vaivem(m.limita(escA, 0, 1))); }

      /* ---------- luz ---------- */
      var Lz = ctx.luz, n = Lz ? Lz.nivel : 1;
      if (Lz && Lz.chave) { u.uChave.value.copy(Lz.chave.position).normalize(); u.uCorChave.value.copy(Lz.chave.color).multiplyScalar(Lz.chave.intensity * .52); }
      var baixa = (1 - .34 * cl.tensao) * (1 - .45 * cl.solo) * (1 - .15 * cl.espera);
      u.uCorChave.value.multiplyScalar(baixa); u.uAmb.value.setRGB(.17, .145, .135).multiplyScalar((.3 + .7 * n) * baixa);
      if (ctx.cena.fog) { u.uFumo.value.copy(ctx.cena.fog.color); u.uFumoD.value = ctx.cena.fog.density || 0; }
      u.uNo.value = cl.tensao * (.9 + (calmo ? 0 : .45 * Math.sin(b * PI))); u.uTutti.value = cl.tutti;
      u.uAgora.value = (relogio * RELOGIO) % 65536;
      for (r = 0; r < 12; r++) { var e = ctx.estados[ordem[r]], qn = e.alvo ? 1.12 : .66; if (e.humor === 'duvida') qn = 1.3; u.uNome.value[r] = m.segue(u.uNome.value[r], qn, 5, dt); }

      if (av.mudou) { av.tCor.needsUpdate = true; av.tInf.needsUpdate = true; av.mudou = false; }
      if (di.mudou) { di.tCor.needsUpdate = true; di.tInf.needsUpdate = true; di.mudou = false; }
    };

    api.ponta = function (v) { return v.copy(olho).add(grupo.position); };

    /* ---------- toque: que trabalho é este ponto? ---------- */
    api.acerta = function (raio) {
      if (api.lado !== 'avesso' || kV < 1 || !grupo.visible || ctx.clima.tapete < .98) return null;
      var o = raio.ray.origin, d = raio.ray.direction; if (Math.abs(d.z) < 1e-4) return null;
      var k = (CT.z - o.z) / d.z; if (k < 0) return null;
      var x = ((o.x + d.x * k - CT.x) / L + .5) * GL, lin = (TOPO - (o.y + d.y * k)) / ALT * GA, r, q, z, melhor = null;
      if (x < 0 || x > GL || lin < 0 || lin > GA) return null;
      for (r = 0; r < 12; r++) if (lin >= linha0[r] - .7 && lin <= linha0[r] + 5.7) break;
      if (x < X0) { if (r > 11) return null; var a = ORQ.agentes[ordem[r]]; return { agente: a.i, texto: a.nome, b: ctx.b, tipo: 'raia' }; }
      z = x - X0 + colBase + u.uRola.value;
      for (q = reg.length - 1; q >= 0; q--) { var g = reg[q]; if (g.tipo === 'entrega') { if (!melhor && lin >= g.y0 && lin <= g.y1 && Math.abs(z - g.c0 - .5) < 1.6) melhor = g; } else if (r < 12 && g.agente === ordem[r] && z >= g.c0 && z < g.c1) { melhor = g; break; } }
      var l = r < 12 ? barras[ordem[r]] : [];
      if (!melhor || melhor.tipo === 'entrega') for (q = l.length - 1; q >= 0; q--) if (z >= l[q].c0 - .5 && z < Math.min(l[q].c1 + .5, colAte + 1)) { melhor = l[q]; break; }
      return melhor ? { agente: melhor.agente, texto: melhor.texto, b: melhor.b, tipo: melhor.tipo } : null;
    };

    zera(); bordaDireito('cliente', -1); textoD = 'cliente';
    api.atualizar(0, 0, 0);
    api._u = u; api._grupo = grupo; api._linha0 = linha0; api._raia = raiaDe;
    return api;
  };
})();
