/* Orquestra de Agentes · luz
   Um ateliê à noite: luz quente na frente, contraluz de brasa de um lado e azul-petróleo do outro.
   O ambiente desenhado aqui é o que aparece refletido no ouro, no verniz e nos olhos. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE;

  ORQ.criarLuz = function (ctx) {
    var cena = ctx.cena, C = ORQ.cor;

    /* ---------- ambiente refletido ---------- */
    var amb = new T.Scene();
    function cor(h, k) { return new T.Color(h).multiplyScalar(k); }
    var cupula = new T.Mesh(new T.SphereGeometry(40, 24, 16), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      uniforms: { a: { value: cor('#14060d', 1) }, b: { value: cor('#3a0c18', .8) }, c: { value: cor('#080204', 1) } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;void main(){float h=p.y;vec3 k=mix(b,a,smoothstep(.0,.9,h));k=mix(k,c,smoothstep(0.,-.5,h));gl_FragColor=vec4(k,1.);}'
    }));
    amb.add(cupula);
    function painel(x, y, z, l, a, h, k) {
      var m = new T.Mesh(new T.PlaneGeometry(l, a), new T.MeshBasicMaterial({ color: cor(h, k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); amb.add(m);
    }
    painel(7, 16, 14, 11, 7, '#ffe2b8', 9);      /* refletor principal */
    painel(-14, 9, 9, 4, 12, '#ffc58a', 4.5);    /* preenchimento quente */
    painel(-15, 6, -12, 3, 14, '#ff6a3d', 9);    /* contraluz de brasa */
    painel(16, 7, -11, 3, 14, '#46b9d2', 8);     /* contraluz frio: recorta as silhuetas */
    painel(0, 20, -6, 16, 3, '#ffd9a0', 5);      /* fileira de luz no alto */
    painel(0, 5, -20, 22, 5, '#5c1a2e', .5);     /* fundo de vinho, só um sopro */
    for (var i = 0; i < 9; i++) painel(-16 + i * 4, 12, 17, .7, .7, '#fff1d6', 22); /* pontos que viram brilhos no ouro */
    cena.environment = ctx.render.ambiente(amb, .02);
    amb.traverse(function (o) { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });

    /* ---------- luzes diretas ---------- */
    var hemi = new T.HemisphereLight('#ffe6cf', '#2a0812', .3);
    var chave = new T.DirectionalLight('#ffe7c8', 2.7); chave.position.set(-4, 9.5, 7.5);
    var contra = new T.DirectionalLight('#ff8a4a', 2.4); contra.position.set(-8, 5, -7);
    var contra2 = new T.DirectionalLight('#58cbe4', 2.6); contra2.position.set(9, 5, -6.5);
    cena.add(hemi, chave, contra, contra2);

    var L = { hemi: hemi, chave: chave, contra: contra, contra2: contra2, base: { hemi: .3, chave: 2.7, contra: 2.4, contra2: 2.6, amb: 1 }, nivel: 1, alvo: 1 };
    /* nivel: 0 = sala apagada, 1 = concerto */
    L.atualizar = function (dt) {
      L.nivel = ORQ.m.segue(L.nivel, L.alvo, 2.2, dt);
      var n = L.nivel;
      hemi.intensity = L.base.hemi * n; chave.intensity = L.base.chave * n;
      contra.intensity = L.base.contra * (.35 + .65 * n); contra2.intensity = L.base.contra2 * (.35 + .65 * n);
    };
    return L;
  };
})();
