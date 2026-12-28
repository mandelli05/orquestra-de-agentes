/* Orquestra de Agentes · render
   Desenha a cena em luz linear (HDR), espalha o brilho em cadeia (sem limiar, como uma lente de verdade),
   aplica foco nas bordas, curva de filme, cor, vinheta e grão. Ajusta a qualidade ao aparelho. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE;

  var NIVEIS = [
    { nome: 'leve', dpr: .7, msaa: 0, mips: 4, reflexo: 0, alisa: 1 },
    { nome: 'baixa', dpr: .85, msaa: 0, mips: 4, reflexo: 0, alisa: 1 },
    { nome: 'media', dpr: 1, msaa: 2, mips: 5, reflexo: .3, alisa: 1 },
    { nome: 'alta', dpr: 1.5, msaa: 4, mips: 5, reflexo: .5 },
    { nome: 'video', dpr: 1, msaa: 4, mips: 6, reflexo: .75 }
  ];
  ORQ.NIVEIS = NIVEIS;

  var VERT = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';

  var FRAG_DESCE = [
    'varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;uniform float uPrimeiro;',
    'vec3 le(vec2 o){return texture2D(tA,vUv+o*uPx).rgb;}',
    'float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}',
    'void main(){',
    /* 13 leituras: evita que ponto brilhante pequeno fique piscando */
    ' vec3 a=le(vec2(-2,2)),b=le(vec2(0,2)),c=le(vec2(2,2)),d=le(vec2(-2,0)),e=le(vec2(0)),f=le(vec2(2,0)),g=le(vec2(-2,-2)),h=le(vec2(0,-2)),i=le(vec2(2,-2));',
    ' vec3 j=le(vec2(-1,1)),k=le(vec2(1,1)),l=le(vec2(-1,-1)),m=le(vec2(1,-1));',
    ' if(uPrimeiro>.5){',
    '  vec3 g0=(j+k+l+m)*.25,g1=(a+b+d+e)*.25,g2=(b+c+e+f)*.25,g3=(d+e+g+h)*.25,g4=(e+f+h+i)*.25;',
    '  float w0=.5/(1.+lum(g0)),w1=.125/(1.+lum(g1)),w2=.125/(1.+lum(g2)),w3=.125/(1.+lum(g3)),w4=.125/(1.+lum(g4));',
    '  gl_FragColor=vec4(min((g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4),vec3(60.)),1.);',
    ' }else gl_FragColor=vec4(e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125,1.);',
    '}'
  ].join('\n');

  var FRAG_SOBE = [
    'varying vec2 vUv;uniform sampler2D tA;uniform sampler2D tB;uniform vec2 uPx;uniform float uK;',
    'vec3 le(vec2 o){return texture2D(tA,vUv+o*uPx).rgb;}',
    'void main(){',
    ' vec3 s=le(vec2(0))*4.+(le(vec2(-1,0))+le(vec2(1,0))+le(vec2(0,-1))+le(vec2(0,1)))*2.+le(vec2(-1,-1))+le(vec2(1,-1))+le(vec2(-1,1))+le(vec2(1,1));',
    ' gl_FragColor=vec4(mix(texture2D(tB,vUv).rgb,s/16.,uK),1.);',
    '}'
  ].join('\n');

  var FRAG_FIM = [
    'varying vec2 vUv;uniform sampler2D tCena;uniform sampler2D tBrilho;uniform sampler2D tMacio;',
    'uniform float uBrilho,uExpo,uT,uGrao,uVinheta,uSat,uContraste,uClarao,uEscuro,uSemGrao;uniform vec4 uFoco;uniform vec3 uTinta;uniform vec2 uRes;',
    'float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
    /* curva AgX (aproximação pública de Benjamin Wrensch): luz forte clareia sem estourar a cor */
    'vec3 agx(vec3 v){',
    ' const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);',
    ' v=A*v;v=clamp(log2(max(v,vec3(1e-6))),-12.47393,4.026069);v=(v+12.47393)/(4.026069+12.47393);',
    ' vec3 x2=v*v,x4=x2*x2;',
    ' return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;}',
    'vec3 agxFim(vec3 v){',
    ' const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);',
    ' return B*v;}',
    'void main(){',
    ' vec2 d=(vUv-uFoco.xy)*vec2(uRes.x/uRes.y,1.);',
    ' float fora=smoothstep(uFoco.z,uFoco.z+.55,length(d))*uFoco.w;',
    ' vec2 ca=(vUv-.5)*.0016*dot(vUv-.5,vUv-.5)*4.;',
    ' vec3 c=texture2D(tCena,vUv).rgb;',
    ' c.r=texture2D(tCena,vUv+ca).r;c.b=texture2D(tCena,vUv-ca).b;',
    ' c=mix(c,texture2D(tMacio,vUv).rgb,fora);',
    ' vec3 b=texture2D(tBrilho,vUv).rgb;',
    ' c=mix(c,b,uBrilho)+b*uTinta*uClarao;',
    ' float r=length((vUv-.5)*vec2(1.,.92));',
    ' c*=mix(1.,smoothstep(.86,.22,r),uVinheta);',
    ' c*=uExpo*(1.-uEscuro);',
    ' vec3 g=agx(c);',
    ' float l=dot(g,vec3(.2126,.7152,.0722));',
    ' g=pow(max(g,0.),vec3(uContraste));l=dot(g,vec3(.2126,.7152,.0722));g=l+(g-l)*uSat;',
    ' g=agxFim(g);',
    ' g+=(h(gl_FragCoord.xy+fract(uT)*vec2(311.,173.))-.5)*uGrao*(1.-uSemGrao)*(1.-.6*l);',
    ' gl_FragColor=vec4(clamp(g,0.,1.),1.);',
    '}'
  ].join('\n');

  /* alisa os serrilhados pela imagem pronta: acha a direção da borda pela luz dos vizinhos e mistura ao longo dela.
     Custa uma fração do alisamento por hardware; é o que deixa os níveis baixos com cara de foto. O grão vem depois. */
  var FRAG_ALISA = [
    'varying vec2 vUv;uniform sampler2D tA;uniform vec2 uPx;uniform float uT,uGrao;',
    'float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}',
    'float lz(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'vec3 le(vec2 u){return texture2D(tA,u).rgb;}',
    'void main(){',
    ' vec3 s=le(vUv);float m=lz(s);',
    ' float a=lz(le(vUv+vec2(-1,-1)*uPx)),b=lz(le(vUv+vec2(1,-1)*uPx)),c=lz(le(vUv+vec2(-1,1)*uPx)),d=lz(le(vUv+vec2(1,1)*uPx));',
    ' float lo=min(m,min(min(a,b),min(c,d))),hi=max(m,max(max(a,b),max(c,d)));',
    ' if(hi-lo>max(.04,hi*.1)){',
    '  vec2 v=vec2((c+d)-(a+b),(a+c)-(b+d));',
    '  v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03125,.0078)),-8.,8.)*uPx;',
    '  vec3 p=.5*(le(vUv-v/6.)+le(vUv+v/6.)),q=p*.5+.25*(le(vUv-v*.5)+le(vUv+v*.5));',
    '  float l=lz(q);s=l<lo||l>hi?p:q;',
    ' }',
    ' s+=(h(gl_FragCoord.xy+fract(uT)*vec2(311.,173.))-.5)*uGrao*(1.-.6*m);',
    ' gl_FragColor=vec4(clamp(s,0.,1.),1.);',
    '}'
  ].join('\n');

  ORQ.criarRender = function (canvas, o) {
    o = o || {};
    var r = new T.WebGLRenderer({ canvas: canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!o.guarda });
    r.outputColorSpace = T.SRGBColorSpace;
    r.toneMapping = T.NoToneMapping;
    r.autoClear = true;
    r.shadowMap.enabled = false;
    r.info.autoReset = false;

    var nivel = o.nivel === undefined ? 2 : o.nivel, L = 2, A = 2, dprFixo = o.dpr || 0;
    var alvo = null, cadeia = [], sobe = [], pronta = null;
    var tri = new T.BufferGeometry();
    tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    var tela = new T.Mesh(tri), cenaTela = new T.Scene(), camTela = new T.Camera();
    tela.frustumCulled = false; cenaTela.add(tela);

    function passe(frag, un) { return new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false }); }
    var mDesce = passe(FRAG_DESCE, { tA: { value: null }, uPx: { value: new T.Vector2() }, uPrimeiro: { value: 0 } });
    var mSobe = passe(FRAG_SOBE, { tA: { value: null }, tB: { value: null }, uPx: { value: new T.Vector2() }, uK: { value: .6 } });
    var mFim = passe(FRAG_FIM, {
      tCena: { value: null }, tBrilho: { value: null }, tMacio: { value: null },
      uBrilho: { value: .13 }, uExpo: { value: 1.15 }, uT: { value: 0 }, uGrao: { value: .02 }, uVinheta: { value: .75 },
      uSat: { value: 1.28 }, uContraste: { value: 1.12 }, uClarao: { value: .05 }, uEscuro: { value: 0 }, uSemGrao: { value: 0 },
      uFoco: { value: new T.Vector4(.5, .5, .45, .55) }, uTinta: { value: new T.Color('#ffb27a') }, uRes: { value: new T.Vector2(2, 2) }
    });

    var mAlisa = passe(FRAG_ALISA, { tA: { value: null }, uPx: { value: new T.Vector2() }, uT: { value: 0 }, uGrao: mFim.uniforms.uGrao });

    var R = {
      r: r, canvas: canvas, u: mFim.uniforms, nivel: nivel, dpr: 1, L: L, A: A, info: r.info,
      cfg: function () { return NIVEIS[R.nivel]; }
    };

    function limpa() {
      if (alvo) alvo.dispose();
      if (pronta) pronta.dispose(); pronta = null;
      cadeia.concat(sobe).forEach(function (t) { t.dispose(); });
      cadeia = []; sobe = [];
    }
    function monta() {
      limpa();
      var c = NIVEIS[R.nivel], w = Math.max(2, Math.round(L * R.dpr)), h = Math.max(2, Math.round(A * R.dpr));
      r.setPixelRatio(1); r.setSize(w, h, false);
      R.px = w; R.py = h;
      alvo = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: c.msaa, depthBuffer: true, stencilBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false });
      var a = w, b = h;
      for (var i = 0; i < c.mips; i++) {
        a = Math.max(2, a >> 1); b = Math.max(2, b >> 1);
        var op = { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false };
        cadeia.push(new T.WebGLRenderTarget(a, b, op));
        if (i < c.mips - 1) sobe.push(new T.WebGLRenderTarget(a, b, op));
      }
      if (c.alisa) { pronta = new T.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }); mAlisa.uniforms.tA.value = pronta.texture; mAlisa.uniforms.uPx.value.set(1 / w, 1 / h); }
      mFim.uniforms.uSemGrao.value = pronta ? 1 : 0;
      mFim.uniforms.uRes.value.set(w, h);
      R.alvo = alvo;
      ORQ.emite('tamanho', { l: L, a: A, px: w, py: h, nivel: R.nivel });
    }

    R.tamanho = function (l, a) {
      L = Math.max(2, l); A = Math.max(2, a); R.L = L; R.A = A;
      R.dpr = dprFixo || Math.min(window.devicePixelRatio || 1, NIVEIS[R.nivel].dpr);
      monta();
    };
    R.qualidade = function (n) {
      n = Math.max(0, Math.min(NIVEIS.length - 1, n));
      if (n === R.nivel && alvo) return;
      R.nivel = n; R.tamanho(L, A);
    };

    function passa(mat, destino) { tela.material = mat; r.setRenderTarget(destino); r.render(cenaTela, camTela); }

    R.desenha = function (cena, camera, t) {
      r.info.reset();
      r.setRenderTarget(alvo); r.clear(); r.render(cena, camera);
      var i, fonte = alvo;
      for (i = 0; i < cadeia.length; i++) {
        mDesce.uniforms.tA.value = fonte.texture;
        mDesce.uniforms.uPx.value.set(1 / fonte.width, 1 / fonte.height);
        mDesce.uniforms.uPrimeiro.value = i === 0 ? 1 : 0;
        passa(mDesce, cadeia[i]); fonte = cadeia[i];
      }
      for (i = sobe.length - 1; i >= 0; i--) {
        mSobe.uniforms.tA.value = fonte.texture; mSobe.uniforms.tB.value = cadeia[i].texture;
        mSobe.uniforms.uPx.value.set(1 / fonte.width, 1 / fonte.height);
        mSobe.uniforms.uK.value = .62;
        passa(mSobe, sobe[i]); fonte = sobe[i];
      }
      mFim.uniforms.tCena.value = alvo.texture;
      mFim.uniforms.tBrilho.value = fonte.texture;
      mFim.uniforms.tMacio.value = cadeia[1].texture;
      mFim.uniforms.uT.value = mAlisa.uniforms.uT.value = t || 0;
      passa(mFim, pronta);
      if (pronta) passa(mAlisa, null);
    };

    /* ambiente: um estúdio desenhado por código vira o reflexo dos metais e vernizes */
    R.ambiente = function (cenaAmb, borrao) {
      var g = new T.PMREMGenerator(r), t = g.fromScene(cenaAmb, borrao === undefined ? .03 : borrao, .1, 100);
      g.dispose(); return t.texture;
    };

    /* governador de qualidade: mede o tempo dos quadros e sobe ou desce de nível com calma */
    var soma = 0, conta = 0, calma = 0;
    R.mede = function (dt) {
      if (dt > .25) return;
      soma += dt; conta++;
      if (soma < 1.6) return;
      var media = soma / conta * 1000; soma = 0; conta = 0; R.ms = media;
      if (calma > 0) { calma--; return; }
      if (media > 30 && R.nivel > 0) { R.qualidade(R.nivel - 1); calma = 2; }
      else if (media < 17.6 && R.nivel < (o.teto === undefined ? 3 : o.teto) && !R.jaDesceu) { R.qualidade(R.nivel + 1); calma = 3; }
      if (media > 30) R.jaDesceu = true;
    };
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); ORQ.emite('semvideo', {}); });
    canvas.addEventListener('webglcontextrestored', function () { location.reload(); });
    return R;
  };
})();
