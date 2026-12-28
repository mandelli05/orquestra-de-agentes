/* Orquestra de Agentes · linhas
   A protagonista: linha de costura de verdade, de três cabos torcidos.
   - 12 fios (um por agente) do carretel até o fundo da agulha, o cordão dourado que sai dela e os fios das entregas:
     uma malha só, com a curva calculada na placa de vídeo. Por quadro só mudam uns poucos números por fio.
   - O nó é um nó de verdade: na criação, uma corda de mentira é dada em nó e puxada pelas pontas (as voltas se
     empurram, nunca se atravessam). As poses gravadas nesse aperto viram a animação.
   - Miçangas de vidro, estalos de luz, felpa e fiapos completam.
   São 6 desenhos: fios, nós, felpa, miçangas, luzes e fiapos. */
(function () {
  'use strict';
  var ORQ = window.ORQ, T = window.THREE, m = ORQ.m, PI = Math.PI, TAU = PI * 2;

  var NF = 12, CORDAO = 12, ENT = 13, NE = 10, TOTAL = NF + 1 + NE;   /* fios, cordão, entregas */
  var RAIO = .022, RAIO_CORDAO = .046, RAIO_NO = .086;                 /* raio da linha, do cordão e da linha inchada no nó */
  var U_NO = .45, U_ESPERA = .84;                                     /* onde o nó se forma e onde a miçanga espera um sim */
  var PTS = 512, PTS_NO = 256, NOS = 3;                               /* pontos do fio com nó, quantos deles no nó, nós ao mesmo tempo */
  var TORCE = .35, GROSSO = .90;                                      /* no nó: quanto a torção aperta e quanto da corda simulada aparece (a folga deixa as voltas se lerem) */
  var MAX_CONTAS = 48, MAX_ESTALOS = 28, MAX_FIAPOS = 110, PULSOS_C = 8;

  /* ---------- GLSL comum ---------- */
  var CURVA = [
    '#define PI 3.14159265',
    '#define TAU 6.2831853',
    'attribute vec4 p0,p1,p2,p3,cor,dir,v1,v2,est,pPos,pInt;',
    'uniform float uMin,uAlt;uniform vec4 uPC[' + PULSOS_C + '];',
    ORQ.glsl.bezier,
    /* quanto a corda está fora do lugar no ponto s: puxão da pessoa (triângulo que vira onda) + nota tocada */
    'float onda(float s){float y=0.;',
    ' if(v1.x>1e-4){float t=v1.z,p=v1.y,n;for(int i=1;i<=5;i++){n=float(i);y+=sin(n*PI*p)/(n*n)*sin(n*PI*s)*cos(TAU*n*dir.w*t)*exp(-(1.1+.33*n*n)*t);}y*=v1.x*2./(PI*PI*p*(1.-p));}',
    ' if(v2.x>1e-4){float t=v2.z;y+=v2.x*(sin(PI*s)*sin(TAU*dir.w*t)*exp(-3.*t)+.4*sin(TAU*s)*sin(2.*TAU*dir.w*t)*exp(-4.6*t));}',
    ' return y;}',
    /* luz que corre: cabeça curta na frente, cauda comprida atrás */
    'float cometa(float d){return exp(-d*d/(d>0.?.13:.0045));}',
    'float pxPorUnidade(float z){return uAlt*.5*projectionMatrix[1][1]/max(z,.05);}'
  ].join('\n');

  var VARIA = 'varying vec3 vOff,vT,vPos,vCor,vAce;varying vec4 vX;varying float vCav;\n';   /* vX = raio, comprimento/raio, luz, s (negativo = cordão) */

  var VERT_FIO = VARIA + CURVA + [
    '',
    'void main(){',
    ' float s=mix(est.x,est.y,position.x),len=p1.w,R=p0.w;',
    ' float o=onda(s),h=.006,o2=onda(s+h);',
    ' vec3 c=bez(p0.xyz,p1.xyz,p2.xyz,p3.xyz,s)+dir.xyz*o;',
    ' vec3 tg=dbez(p0.xyz,p1.xyz,p2.xyz,p3.xyz,s)+dir.xyz*(o2-o)/h;',
    ' tg/=max(length(tg),1e-4);',
    ' vec3 ch=p3.xyz-p0.xyz,ex=vec3(ch.z,0.,-ch.x);ex/=max(length(ex),1e-4);',      /* eixo fixo, deitado: nunca fica paralelo ao fio */
    ' vec3 N=cross(ex,tg);N/=max(length(N),1e-4);vec3 B=cross(tg,N);',
    ' float ace=0.;for(int k=0;k<4;k++)ace+=pInt[k]*cometa((pPos[k]-s)*len);',
    ' float db=(est.z-s)*len;ace+=est.w*exp(-db*db/.3);',
    ' vAce=mix(cor.rgb,vec3(1.,.93,.82),.10)*ace;',
    ' if(p3.w>.5)for(int k=0;k<' + PULSOS_C + ';k++){float d=(uPC[k].w-s)*len;vAce+=uPC[k].rgb*exp(-d*d/(d>0.?.9:.02));}',
    ' float z=-(viewMatrix*vec4(c,1.)).z;',
    ' float ponta=smoothstep(0.,.02,position.x)*smoothstep(1.,.98,position.x);',
    ' float Rt=max(R*(1.+.22*min(ace*.25,1.)),uMin/pxPorUnidade(z))*step(1e-5,R)*mix(.6,1.,ponta);',
    ' vec3 of=(N*position.y+B*position.z)*Rt;',
    ' vOff=of;vT=tg;vPos=c+of;vCor=cor.rgb;vCav=1.;',
    ' vX=vec4(Rt,s*len/max(R,1e-4),cor.w,p3.w>.5?-s-1e-4:s);',
    ' gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);',
    '}'].join('\n');

  /* fio com nó: a curva inteira vem pronta numa textura pequena (3 linhas por nó).
     Aqui os três cabos são de verdade, um tubo cada: de perto, nas voltas apertadas, só volume real não quebra */
  var VERT_NO = VARIA + [
    '#define TAU 6.2831853',
    'varying vec4 vFi;varying vec2 vRd;',
    'attribute vec4 slot;attribute float cabo;uniform highp sampler2D uNo;uniform vec3 uCentro[' + NOS + '];uniform vec3 uVermelho;uniform float uMin,uAlt;',
    'void main(){',
    ' int j=int(position.x+.5),l=int(slot.w+.5)*3;',
    ' vec4 a=texelFetch(uNo,ivec2(j,l),0),b=texelFetch(uNo,ivec2(j,l+1),0),e=texelFetch(uNo,ivec2(j,l+2),0);',
    ' vec3 ant=texelFetch(uNo,ivec2(max(j-1,0),l),0).xyz,pro=texelFetch(uNo,ivec2(min(j+1,' + (PTS - 1) + '),l),0).xyz;',
    ' vec3 tg=pro-ant;tg/=max(length(tg),1e-5);',
    ' vec3 N=normalize(b.xyz),B=cross(tg,N);',
    ' float z=-(viewMatrix*vec4(a.xyz,1.)).z,px=uAlt*.5*projectionMatrix[1][1]/max(z,.05);',
    ' float R=max(a.w,uMin/px),det=smoothstep(2.2,5.5,a.w*px);',      /* de longe os três se juntam num tubo só: não cintila */
    ' float ap=clamp((a.w-' + RAIO.toFixed(3) + ')/' + (RAIO_NO - RAIO).toFixed(3) + ',0.,1.),fi=(b.w/7.2+cabo/3.)*TAU,off=.53*det;',
    ' vec3 r1=N*cos(fi)+B*sin(fi),r2=B*cos(fi)-N*sin(fi);',
    ' vec3 tc=normalize(tg+r2*(off*(1.+' + TORCE.toFixed(2) + '*ap)*TAU/7.2)),n1=normalize(r1-tc*dot(r1,tc)),n2=cross(tc,n1);',
    ' vec3 nn=n1*position.y+n2*position.z;vec3 of=(r1*off+nn*mix(1.,.49,det))*R;',
    ' vec3 cx=a.xyz-uCentro[int(slot.w+.5)];float dc=length(cx);',
    ' vCav=mix(1.,.34+.66*smoothstep(-.7,.75,dot(of/max(length(of),1e-5),cx/max(dc,1e-4))),e.x*smoothstep(0.,.05,dc));',
    ' vFi=vec4(position.yz,b.w,cabo);vRd=vec2(length(r1*.53+nn*.49),det);',
    ' vOff=nn;vT=tc;vPos=a.xyz+of;vCor=mix(slot.rgb,uVermelho,smoothstep(.22,.62,e.x));vAce=mix(mix(slot.rgb,vec3(1.,.93,.82),.22),vec3(1.,.22,.14),e.x)*e.z;',
    ' vX=vec4(R,b.w,e.y,e.w);',
    ' gl_Position=projectionMatrix*viewMatrix*vec4(vPos,1.);',
    '}'].join('\n');

  /* a linha: três cabos roliços em hélice, cada um feito de fibras torcidas ao contrário.
     O tubo é só o molde; aqui se descobre qual cabo está na frente em cada ponto (e a borda sai ondulada de verdade). */
  var FRAG_FIO = VARIA + [
    'uniform vec3 uLD[3];uniform vec3 uLC[3];uniform vec3 uCeu,uChao,uFumo;uniform float uFumoD,uCabos;uniform vec3 uCores[12];',
    ORQ.glsl.ruido,
    '#define PASSO 7.2',
    'void main(){',
    ' vec3 V=cameraPosition-vPos;float dist=length(V);V/=max(dist,1e-4);',
    ' vec3 tg=vT/max(length(vT),1e-4);',
    ' vec3 la=cross(tg,V);float ll=length(la);la=ll>1e-3?la/ll:normalize(cross(tg,vec3(.31,.9,.2)));',
    ' vec3 fr=cross(la,tg);',
    ' float v=clamp(dot(vOff,la)/max(vX.x,1e-5),-1.2,1.2),along=vX.y,fi=along*6.2831853/PASSO;',
    ' float fv=max(fwidth(v),1e-4),ff=fwidth(fi)*3.;',
    ' float det=(1.-smoothstep(1.5,3.2,ff))*(1.-smoothstep(.42,.85,fv));',
    ' float bo=-9.,q=0.,qual=0.,cf=1.,sf=0.,beira=-9.;',
    ' for(int k=0;k<3;k++){',
    '  float f=fi+float(k)*2.0943951,s1=sin(f),c1=cos(f),d=v-.53*s1,e=.49-abs(d);beira=max(beira,e);',
    '  float x=clamp(d/.49,-1.,1.),hh=.53*c1+.49*sqrt(1.-x*x)-max(0.,-e)*5.;if(hh>bo){bo=hh;q=x;qual=float(k);cf=c1;sf=s1;}',
    ' }',
    ' beira+=.5*(1.-smoothstep(.35,.7,ll));',      /* de ponta para a câmera, a borda volta a ser lisa (senão abre buracos) */
    ' float cob=mix(clamp((1.-abs(v))/fv+.5,0.,1.),clamp(beira/fv+.5,0.,1.),step(.35,det));',
    ' if(cob<uCabos)discard;',
    ' q=clamp(q,-.995,.995);float qz=sqrt(1.-q*q),v0=clamp(v,-.99,.99),vz=sqrt(1.-v0*v0);',
    /* fibras: riscos finos ao longo do cabo, com torção contrária */
    ' float an=asin(q),fx=(an*1.5-along*.42)*5.5,dfb=det*(1.-smoothstep(.5,1.6,fwidth(fx)));',
    ' float fb=vn2(vec2(fx+qual*31.,along*.22+qual*7.)),fb2=vn2(vec2(fx*2.7+qual*13.,along*.5));',
    ' float fibra=mix(.5,fb*.6+fb2*.4,dfb);',
    ' vec3 tc=normalize(tg+la*(.4625*cf)-fr*(.4625*sf));',
    ' vec3 n1=la*(q+(fibra-.5)*.55)+fr*qz;n1=n1-tc*dot(n1,tc);n1/=max(length(n1),1e-4);',
    ' vec3 n0=la*v0+fr*vz;',
    ' vec3 N=normalize(mix(n0,n1,det)),Tc=normalize(mix(tg,tc,det));',
    ' float ao=mix(.62+.3*vz,(.16+.84*smoothstep(-.3,.95,bo))*(.42+.58*smoothstep(0.,.75,qz)),det);',
    ' ao*=vCav;',
    /* cor: cada fibra um tantinho diferente. No cordão, os 12 fios entram coloridos e viram ouro */
    ' vec3 cor=vCor;float ouro=vX.w<0.?1.:0.,sc=abs(vX.w);',
    ' if(ouro>.5){float psi=fract((an-along*.42)/6.2831853+qual*.37)*4.;float id=mod(qual*4.+floor(psi)+.01,12.);',
    '  vec3 ca=vec3(0.);for(int k=0;k<12;k++)ca+=uCores[k]*(1.-step(.5,abs(float(k)-floor(id))));',
    '  cor=mix(cor,ca*1.15,(1.-smoothstep(.03,.25,sc))*mix(.55,.92,det));}',
    ' cor*=.78+.44*fibra;',
    ' float viva=clamp(.3+vX.z*.55,0.,1.);',
    ' vec3 dif=mix(uChao,uCeu,N.y*.5+.5)*ao,esp=vec3(0.);',
    ' for(int k=0;k<3;k++){vec3 L=uLD[k];float nl=dot(N,L),w=max(0.,(nl+.3)/1.3);dif+=uLC[k]*w*w*.3183*ao;',
    '  vec3 H=L+V;H/=max(length(H),1e-3);float th=dot(Tc,H),sn=sqrt(max(0.,1.-th*th));',
    '  esp+=uLC[k]*(pow(sn,90.)*.34+pow(sn,18.)*.10)*smoothstep(-.1,.5,nl)*ao*(.45+1.1*fibra);}',
    ' float verm=(1.-smoothstep(.015,.09,vCor.g))*step(.5,vCor.r);esp*=1.-.72*verm;ao*=1.-.35*verm*(1.-ao);',   /* o vermelho do nó não pode desbotar em rosa */
    ' vec3 c=cor*dif*(1.25-.65*verm)+mix(vec3(1.),cor*1.5,.45+.4*ouro)*esp*(1.+ouro*.9);',
    ' c*=viva;',
    /* luz própria: mais forte no lombo do cabo, quase nada no sulco. É isso que a separa de um laser */
    ' float rel=mix(.55+.55*vz,(.10+1.12*ao*ao)*(.62+.5*qz)*(.7+.6*fibra),det);',
    ' vec3 pura=cor*cor/max(max(cor.r,max(cor.g,cor.b)),.05);',        /* luz própria mais saturada que a tinta: não lava para o branco */
    ' c+=mix(cor,pura,.6)*vX.z*rel+vAce*mix(rel,1.,.25);',
    ' float bruma=1.-exp(-uFumoD*uFumoD*dist*dist);c=mix(c,uFumo,bruma);',
    ' gl_FragColor=vec4(min(c,vec3(40.)),cob);',
    '}'].join('\n');

  /* o cabo de verdade do nó: mesma tinta e mesma luz da linha, agora com o volume pronto */
  var FRAG_NO = VARIA + [
    'varying vec4 vFi;varying vec2 vRd;',
    'uniform vec3 uLD[3];uniform vec3 uLC[3];uniform vec3 uCeu,uChao,uFumo;uniform float uFumoD;',
    ORQ.glsl.ruido,
    'void main(){',
    ' vec3 V=cameraPosition-vPos;float dist=length(V);V/=max(dist,1e-4);',
    ' vec3 Tc=normalize(vT),n0=normalize(vOff);float det=vRd.y,qual=floor(vFi.w+.5),along=vFi.z,qz=clamp(dot(n0,V),0.,1.);',
    ' float an=atan(vFi.y,vFi.x),fx=(an*1.5-along*.42)*5.5,dfb=det*(1.-smoothstep(.5,1.6,fwidth(fx)));',   /* a emenda do ângulo fica virada para o miolo da corda: ninguém vê */
    ' float fibra=mix(.5,vn2(vec2(fx+qual*31.,along*.22+qual*7.))*.6+vn2(vec2(fx*2.7+qual*13.,along*.5))*.4,dfb);',
    ' vec3 N=normalize(n0+cross(Tc,n0)*((fibra-.5)*.55*det));',
    ' float ao=mix(.62+.3*qz,(.14+.86*smoothstep(.24,.92,vRd.x))*(.42+.58*smoothstep(0.,.75,qz)),det)*vCav;',
    ' vec3 cor=vCor*(.78+.44*fibra),dif=mix(uChao,uCeu,N.y*.5+.5)*ao,esp=vec3(0.);',
    ' for(int k=0;k<3;k++){vec3 L=uLD[k];float nl=dot(N,L),w=max(0.,(nl+.3)/1.3);dif+=uLC[k]*w*w*.3183*ao;',
    '  vec3 H=L+V;H/=max(length(H),1e-3);float th=dot(Tc,H),sn=sqrt(max(0.,1.-th*th));',
    '  esp+=uLC[k]*(pow(sn,90.)*.34+pow(sn,18.)*.10)*smoothstep(-.1,.5,nl)*ao*(.45+1.1*fibra);}',
    ' float verm=(1.-smoothstep(.015,.09,vCor.g))*step(.5,vCor.r);esp*=1.-.72*verm;ao*=1.-.35*verm*(1.-ao);',
    ' vec3 c=(cor*dif*(1.25-.65*verm)+mix(vec3(1.),cor*1.5,.45)*esp)*clamp(.3+vX.z*.55,0.,1.);',
    ' float rel=mix(.55+.55*qz,(.10+1.12*ao*ao)*(.62+.5*qz)*(.7+.6*fibra),det);',
    ' vec3 pura=cor*cor/max(max(cor.r,max(cor.g,cor.b)),.05);',
    ' c+=mix(cor,pura,.6)*vX.z*rel+vAce*mix(rel,1.,.25);',
    ' c=mix(c,uFumo,1.-exp(-uFumoD*uFumoD*dist*dist));',
    ' gl_FragColor=vec4(min(c,vec3(40.)),1.);',
    '}'].join('\n');

  /* felpa e fantasma: uma fita de frente para a câmera. De perto são os pelinhos da linha;
     quando a corda vibra, é o borrão em forma de fuso que o olho vê numa corda de verdade */
  var VERT_FELPA = CURVA + [
    'varying vec4 vF,vG;varying vec3 vC;',
    'void main(){',
    ' float s=mix(est.x,est.y,position.x),len=p1.w,R=p0.w;',
    ' vec3 c=bez(p0.xyz,p1.xyz,p2.xyz,p3.xyz,s),tg=dbez(p0.xyz,p1.xyz,p2.xyz,p3.xyz,s);tg/=max(length(tg),1e-4);',
    ' vec3 V=cameraPosition-c;float dist=length(V);V/=max(dist,1e-4);',
    ' vec3 la=cross(tg,V);la/=max(length(la),1e-3);',
    ' float env=0.;if(v1.x>1e-4){float p=v1.y;env+=v1.x*min(s/p,(1.-s)/(1.-p))*exp(-1.43*v1.z);}',
    ' if(v2.x>1e-4)env+=v2.x*sin(PI*s)*exp(-3.*v2.z)*min(1.,v2.z*9.);',
    ' float Rt=max(R,uMin/pxPorUnidade(dist)),larg=(env+Rt*3.4)*step(1e-5,R);',
    ' float y=position.y*larg;',
    ' vF=vec4(y/max(Rt,1e-5),(y-onda(s)*dot(la,dir.xyz))/max(Rt,1e-5),env/max(Rt,1e-5),s*len/max(R,1e-4));',
    ' vG=vec4(cor.w,p2.w,p3.w,smoothstep(0.,.03,s)*smoothstep(1.,.97,s));vC=cor.rgb;',
    ' gl_Position=projectionMatrix*viewMatrix*vec4(c+la*y,1.);',
    '}'].join('\n');
  var FRAG_FELPA = [
    'varying vec4 vF,vG;varying vec3 vC;', ORQ.glsl.ruido,
    'float pelo(float x,float y,float sem,float ap){',
    ' float ay=abs(y),l=y>0.?1.:0.,X=x*ap+l*37.7+(ay-.8)*(.30+.25*sem),id=floor(X),r=h11(id+sem*91.),r2=h11(id*1.7+sem*17.);',
    ' float c=.5+(r2-.5)*.5+(ay-.8)*(r2-.5)*.6+(fract(r*7.)-.5)*.9*(ay-.8)*(ay-.8);',
    ' float d=abs(X-id-c),w=max(fwidth(X)*.8,.007);',
    ' return (1.-smoothstep(w*.55,w*1.35,d))*smoothstep(.8,1.,ay)*(1.-smoothstep(.95+r2*.9,1.15+r2*1.5,ay))*step(.60,r)*(1.-smoothstep(.05,.17,fwidth(X)));}',
    'void main(){',
    ' float f=pelo(vF.w,vF.y,.13+vG.y,.55)+pelo(vF.w+3.1,vF.y,.57+vG.y,.34)*.9+pelo(vF.w+7.7,vF.y,.83+vG.y,.8)*.6;',
    ' vec3 c=mix(vC,vec3(1.,.95,.88),.3)*(.08+.30*vG.x)*min(f,1.)*.55;float a=min(f,1.)*.4;',
    ' if(vF.z>1.2){float x=clamp(abs(vF.x)/vF.z,0.,1.),den=.30/sqrt(1.03-x*x)*(1.-smoothstep(.93,1.,x));',     /* a corda passa mais tempo nas pontas do vaivém */
    '  float g=den*smoothstep(1.2,4.,vF.z)*(.75+.5*vn2(vec2(vF.x*1.7,vF.w*.05)));c+=vC*g*(.12+.34*vG.x)*vG.w;a=max(a,g*.10);}',
    ' if(a<.003&&dot(c,c)<1e-6)discard;',
    ' gl_FragColor=vec4(min(c,vec3(40.)),a);',
    '}'].join('\n');

  /* luzes: 0 = halo macio da miçanga, 1 = estalo (faíscas finas como pontas de linha) */
  var VERT_LUZ = [
    'attribute vec4 hP,hC;attribute vec4 hT;varying vec2 vU;varying vec4 vH;varying vec4 vT;',
    'void main(){vU=position.xy;vH=hC;vT=hT;vec4 mv=viewMatrix*vec4(hP.xyz,1.);mv.xy+=position.xy*hP.w;mv.z+=.16;gl_Position=projectionMatrix*mv;}'].join('\n');
  var FRAG_LUZ = [
    'varying vec2 vU;varying vec4 vH;varying vec4 vT;', ORQ.glsl.ruido,
    'void main(){float r=length(vU);if(r>1.)discard;float k=vT.y,l;vec3 c;',
    ' if(vT.x<.5){l=exp(-r*r*7.)*.8+exp(-r*r*60.);l*=1.-smoothstep(.7,1.,r);c=vH.rgb*l;}',
    ' else{float a=atan(vU.y,vU.x)/6.2831853+.5;float n=11.,x=a*n+vT.z*7.,id=mod(floor(x),n),rn=h11(id+vT.z*53.),rm=h11(id*3.1+vT.z*19.);',
    '  float ang=(fract(x)-.5-(rm-.5)*.5)*6.2831853/n,dp=abs(sin(ang))*r;',
    '  float fora=(.35+.65*rn)*(1.-pow(1.-k,3.)),dentro=fora*smoothstep(.1,1.,k);',
    '  float w=max(.0035+.004*(1.-k),fwidth(vU.x)*.9);l=(1.-smoothstep(w*.3,w,dp))*smoothstep(dentro-.02,dentro+.05,r)*(1.-smoothstep(fora-.08,fora,r))*2.2*(1.-k);',
    '  float cl=exp(-r*r*(60.+160.*k))*pow(1.-k,3.)*2.2;c=vH.rgb*l+mix(vH.rgb,vec3(1.,.93,.82),.5)*cl;}',
    ' gl_FragColor=vec4(min(c*vH.w,vec3(40.)),1.);}'].join('\n');

  /* fiapos: pedacinhos de linha que se soltam, giram e caem devagar */
  var VERT_FIAPO = [
    'attribute vec4 f0,f1,f2;uniform float uT,uAlt;varying vec3 vC;varying float vA;',
    'void main(){float a=uT-f0.w,k=a/max(f2.w,.01);',
    ' if(a<0.||k>=1.||f2.w<=0.){gl_Position=vec4(2.,2.,2.,1.);vC=vec3(0.);vA=0.;return;}',
    ' float s=f1.w,at=(1.-exp(-3.2*a))/3.2;',
    ' vec3 c=f0.xyz+f1.xyz*at+vec3(sin(a*1.9+s*40.)*.07,-.20*a*a/(1.+.55*a),cos(a*1.6+s*23.)*.06)*min(a*2.,1.);',
    ' float g=a*(1.2+2.2*fract(s*7.3))+s*60.,g2=a*1.3+s*31.;',
    ' vec3 d1=vec3(cos(g)*cos(g2),sin(g2),sin(g)*cos(g2)),d2=normalize(cross(d1,vec3(.31,.7,.52))),d3=cross(d1,d2);',
    ' float L=.07+.13*fract(s*13.7),t=position.x-.5,cu=1.1+1.6*fract(s*5.1);',
    ' vec3 p=c+L*(d1*sin(t*cu*2.)/cu+d2*(1.-cos(t*cu*2.))/cu+d3*sin(t*5.+s*9.)*.10);',
    ' vec3 p2=c+L*(d1*sin((t+.02)*cu*2.)/cu+d2*(1.-cos((t+.02)*cu*2.))/cu+d3*sin((t+.02)*5.+s*9.)*.10);',
    ' vec3 V=cameraPosition-p;float z=max(length(V),.05);vec3 la=cross(p2-p,V);la/=max(length(la),1e-5);',
    ' float w=max(.0028,.5*z/(uAlt*.5*projectionMatrix[1][1]))*(1.-2.*abs(t)*.55);',
    ' vC=f2.rgb;vA=smoothstep(0.,.06,a)*(1.-smoothstep(.55,1.,k));',
    ' gl_Position=projectionMatrix*viewMatrix*vec4(p+la*position.y*w,1.);}'].join('\n');
  var FRAG_FIAPO = 'varying vec3 vC;varying float vA;void main(){if(vA<.004)discard;gl_FragColor=vec4(vC*vA,vA*.9);}';

  /* ---------- formas ---------- */
  function tubo(seg, lados, emIndice) {   /* position = (s, cos, sin). O raio é aumentado para o polígono conter o círculo */
    var g = new T.InstancedBufferGeometry(), p = [], ix = [], i, j, k = 1.0 / Math.cos(PI / lados) * 1.03;
    for (i = 0; i <= seg; i++) for (j = 0; j <= lados; j++) p.push(emIndice ? i : i / seg, Math.cos(j / lados * TAU) * k, Math.sin(j / lados * TAU) * k);
    for (i = 0; i < seg; i++) for (j = 0; j < lados; j++) { var a = i * (lados + 1) + j, b = a + lados + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    return g;
  }
  function tresCabos(seg, lados) {   /* position = (ponto, cos, sin) em volta de cada cabo */
    var g = new T.InstancedBufferGeometry(), p = [], q = [], ix = [], c, i, j;
    for (c = 0; c < 3; c++) {
      var ini = p.length / 3;
      for (i = 0; i <= seg; i++) for (j = 0; j <= lados; j++) { var an = (j / lados - .5) * TAU; p.push(i, Math.cos(an), Math.sin(an)); q.push(c); }
      for (i = 0; i < seg; i++) for (j = 0; j < lados; j++) { var a = ini + i * (lados + 1) + j, b = a + lados + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('cabo', new T.Float32BufferAttribute(q, 1)); g.setIndex(ix);
    return g;
  }
  function fita(seg) {
    var g = new T.InstancedBufferGeometry(), p = [], ix = [], i;
    for (i = 0; i <= seg; i++) p.push(i / seg, -1, 0, i / seg, 1, 0);
    for (i = 0; i < seg; i++) { var a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    return g;
  }
  /* miçanga de vidro lapidado, com furo ao longo de Z (raio 1) */
  function formaConta() {
    var aneis = [[.36, -.56, 0], [.62, -.70, 0], [.94, -.36, .5], [1, 0, 0], [.94, .36, .5], [.62, .70, 0], [.36, .56, 0], [.32, 0, 0], [.36, -.56, 0]], L = 11, p = [], i, j;
    function pt(a, k) { var g = (k + a[2]) / L * TAU; return [Math.cos(g) * a[0], Math.sin(g) * a[0], a[1]]; }
    for (i = 0; i < aneis.length - 1; i++) for (j = 0; j < L; j++) {
      var a = aneis[i], b = aneis[i + 1], A = pt(a, j), B = pt(a, j + 1), C = pt(b, j), D = pt(b, j + 1);
      if (a[2] > b[2]) p = p.concat(A, D, C, A, B, D); else p = p.concat(A, B, C, B, D, C);
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
    return g;
  }

  /* ---------- o nó ----------
     Corda de 124 contas com raio 1. Começa na curva do trevo aberto (x=u³-3u, y=u⁴-4u², z=u⁵/5-2u), com sobra nas
     pontas, e é puxada para os lados. Cada passo: conserva o comprimento, afasta o que encosta, suaviza a dobra.
     Devolve poses do frouxo ao apertado, cada uma com X (metade da largura entre as pontas). */
  function daNoNaCorda() {
    var N = 124, D = .6, p = [], i, j, k, poli = [], ac = [0], E = 1.8;
    for (i = 0; i <= 600; i++) { var u = -2 + 4 * i / 600; poli.push([E * (u * u * u - 3 * u), E * (u * u * u * u - 4 * u * u + 1.6), E * 1.9 * (u * u * u * u * u / 5 - 2 * u)]); }
    for (i = 1; i <= 600; i++) ac.push(ac[i - 1] + Math.hypot(poli[i][0] - poli[i - 1][0], poli[i][1] - poli[i - 1][1], poli[i][2] - poli[i - 1][2]));
    var miolo = ac[600], total = (N - 1) * D, sobra = Math.max(0, (total - miolo) / 2);
    for (i = 0; i < N; i++) {
      var a = i * D - sobra;
      if (a <= 0) p.push([poli[0][0] + a, poli[0][1], poli[0][2]]);
      else if (a >= miolo) p.push([poli[600][0] + a - miolo, poli[600][1], poli[600][2]]);
      else { for (j = 1; j < 600 && ac[j] < a; j++); k = (a - ac[j - 1]) / (ac[j] - ac[j - 1]); p.push([0, 1, 2].map(function (e) { return poli[j - 1][e] + (poli[j][e] - poli[j - 1][e]) * k; })); }
    }
    var X = p[N - 1][0], viz = Math.ceil(PI / D) + 1, poses = [], esticou = 0;
    function passo(voltas) {
      for (var v = 0; v < voltas; v++) {
        var x, y, z, d, f, A, B;
        for (i = 0; i < N; i++) for (j = i + viz; j < N; j++) {      /* voltas que se tocam se empurram */
          A = p[i]; B = p[j]; x = B[0] - A[0]; if (x > 2.06 || x < -2.06) continue; y = B[1] - A[1]; if (y > 2.06 || y < -2.06) continue; z = B[2] - A[2];
          d = x * x + y * y + z * z; if (d >= 4.2436 || d < 1e-8) continue;
          d = Math.sqrt(d); f = (2.06 - d) / d * .5; A[0] -= x * f; A[1] -= y * f; A[2] -= z * f; B[0] += x * f; B[1] += y * f; B[2] += z * f;
        }
        for (i = 1; i < N - 1; i++) { A = p[i - 1]; B = p[i + 1]; var P = p[i]; for (k = 0; k < 3; k++) P[k] += ((A[k] + B[k]) * .5 - P[k]) * .22; }
        esticou = 0;
        for (var w = 0; w < 5; w++) {
          p[0][0] = -X; p[N - 1][0] = X; p[0][1] *= .8; p[0][2] *= .8; p[N - 1][1] *= .8; p[N - 1][2] *= .8;
          for (i = 0; i < N - 1; i++) { A = p[i]; B = p[i + 1]; x = B[0] - A[0]; y = B[1] - A[1]; z = B[2] - A[2]; d = Math.sqrt(x * x + y * y + z * z) || 1e-6; f = (d - D) / d * .5; if (w === 4) esticou += d / D / (N - 1); A[0] += x * f; A[1] += y * f; A[2] += z * f; B[0] -= x * f; B[1] -= y * f; B[2] -= z * f; }
        }
      }
    }
    function grava() { poses.push({ X: X, e: esticou, p: p.map(function (q) { return q.slice(); }) }); }
    passo(24); grava();
    for (var n = 0; n < 150; n++) { X += .16; passo(5); if (n % 3 === 2) grava(); if (esticou > 1.2) break; }
    grava();
    /* de cada pose, gira em volta do eixo do fio para mostrar o lado mais largo */
    var giro = null;
    poses.forEach(function (q) {
      var yy = 0, zz = 0, yz = 0, cy = 0, cz = 0; q.p.forEach(function (b) { cy += b[1]; cz += b[2]; }); cy /= N; cz /= N;
      q.p.forEach(function (b) { yy += (b[1] - cy) * (b[1] - cy); zz += (b[2] - cz) * (b[2] - cz); yz += (b[1] - cy) * (b[2] - cz); });
      var g = .5 * Math.atan2(2 * yz, yy - zz);
      if (giro !== null) { while (g - giro > PI / 2) g -= PI; while (g - giro < -PI / 2) g += PI; g = giro + m.limita(g - giro, -.35, .35); }
      giro = g; q.giro = g;
      var c = Math.cos(-g), s = Math.sin(-g); q.p.forEach(function (b) { var y = b[1], z = b[2]; b[1] = y * c - z * s; b[2] = y * s + z * c; });
    });
    /* reduz a 10 poses igualmente espaçadas no aperto */
    var fim = [], ult = poses.length - 1;
    for (i = 0; i < 10; i++) { var P2 = poses[Math.round(i / 9 * ult)], v = new Float32Array(N * 3); P2.p.forEach(function (b, k) { v[k * 3] = b[0]; v[k * 3 + 1] = b[1]; v[k * 3 + 2] = b[2]; }); fim.push({ X: P2.X, v: v, e: P2.e }); }
    fim.N = N; fim.D = D; fim.esticou = esticou;
    return fim;
  }

  /* ====================================================================== */
  ORQ.criarLinhas = function (ctx) {
    var cena = ctx.cena, sorte = ORQ.sorteio(4812), VERMELHO = new T.Color('#ff1e1e'), OURO = new T.Color(ORQ.cor.ouro);
    var cores = ORQ.agentes.map(function (a) { return new T.Color(a.cor); });
    /* cor clara já brilha sozinha: recebe menos luz própria, senão vira laser branco */
    function peso(c) { return 1 / (.62 + 1.05 * (.2126 * c.r + .7152 * c.g + .0722 * c.b)); }
    var pesos = cores.map(peso);
    var parado = ctx.parado, tAgora = 0, quadro = 0;

    /* ---------- atributos por fio ---------- */
    var at = {};
    ['p0', 'p1', 'p2', 'p3', 'cor', 'dir', 'v1', 'v2', 'est', 'pPos', 'pInt'].forEach(function (n) { at[n] = new T.InstancedBufferAttribute(new Float32Array(TOTAL * 4), 4); at[n].setUsage(T.DynamicDrawUsage); });
    function comAtributos(g) { Object.keys(at).forEach(function (n) { g.setAttribute(n, at[n]); }); g.instanceCount = TOTAL; return g; }
    var geoBoa = comAtributos(tubo(80, 6)), geoLeve = comAtributos(tubo(44, 4)), geoFelpa = comAtributos(fita(64));

    var texNo = new T.DataTexture(new Float32Array(PTS * NOS * 3 * 4), PTS, NOS * 3, T.RGBAFormat, T.FloatType);
    texNo.minFilter = texNo.magFilter = T.NearestFilter; texNo.needsUpdate = true;
    var u = {
      uMin: { value: .8 }, uAlt: { value: 720 }, uCabos: { value: .02 }, uT: { value: 0 },
      uPC: { value: [] }, uCores: { value: cores }, uNo: { value: texNo }, uCentro: { value: [] }, uVermelho: { value: VERMELHO },
      uLD: { value: [new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0), new T.Vector3(-1, 0, 0)] }, uLC: { value: [new T.Color(), new T.Color(), new T.Color()] },
      uCeu: { value: new T.Color() }, uChao: { value: new T.Color() }, uFumo: { value: new T.Color('#0b0407') }, uFumoD: { value: .016 }
    };
    var i, k;
    for (i = 0; i < PULSOS_C; i++) u.uPC.value.push(new T.Vector4(0, 0, 0, -9));
    for (i = 0; i < NOS; i++) u.uCentro.value.push(new T.Vector3());

    function malha(g, mat, ordem, soCamera) { var x = new T.Mesh(g, mat); x.frustumCulled = false; x.renderOrder = ordem || 0; if (soCamera) x.layers.set(ORQ.SO_CAMERA); cena.add(x); return x; }
    var matFio = new T.ShaderMaterial({ vertexShader: VERT_FIO, fragmentShader: FRAG_FIO, uniforms: u, alphaToCoverage: true });
    var matNo = new T.ShaderMaterial({ vertexShader: VERT_NO, fragmentShader: FRAG_NO, uniforms: u });
    var matFelpa = new T.ShaderMaterial({ vertexShader: VERT_FELPA, fragmentShader: FRAG_FELPA, uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation });
    var mFios = malha(geoBoa, matFio), mFelpa = malha(geoFelpa, matFelpa, 3, true);

    var geoNo = tresCabos(PTS - 1, 10), slotNo = new T.InstancedBufferAttribute(new Float32Array(NOS * 4), 4);
    geoNo.setAttribute('slot', slotNo); geoNo.instanceCount = 0;
    var mNo = malha(geoNo, matNo); mNo.visible = false;

    /* ---------- miçangas ---------- */
    var matConta = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .07, metalness: 0, envMapIntensity: 1.5 });
    matConta.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float brilho;varying float vBri;varying vec3 vLo,vEx,vEy;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBri=brilho;vLo=position;vEx=mat3(viewMatrix)*normalize(instanceMatrix[0].xyz);vEy=mat3(viewMatrix)*normalize(instanceMatrix[1].xyz);');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBri;varying vec3 vLo,vEx,vEy;')
        .replace('#include <color_fragment>', 'vec3 tinta=vColor.rgb;diffuseColor.rgb=tinta*.05;')
        .replace('#include <opaque_fragment>', [
          'vec3 vd=normalize(vViewPosition);float nv=saturate(dot(normal,vd)),raioC=length(vLo.xy);',
          'vec3 dentro=refract(-vd,normal,.64);vec3 luzT=vec3(.12);',
          '#ifdef ENVMAP_TYPE_CUBE_UV',
          'luzT+=textureCubeUV(envMap,inverseTransformDirection(dentro,viewMatrix),.12).rgb*.9;',
          'vec3 lapa=floor(dentro*3.2+.5);lapa/=max(length(lapa),1e-3);',                        /* facetas do fundo, vistas através do vidro */
          'luzT+=textureCubeUV(envMap,inverseTransformDirection(reflect(dentro,lapa),viewMatrix),.06).rgb*1.5;',
          'luzT+=textureCubeUV(envMap,inverseTransformDirection(lapa,viewMatrix),.1).rgb*.5;',
          '#endif',
          'float nucleo=pow(nv,3.),furo=smoothstep(.31,.40,raioC),faceta=fract(sin(dot(floor(normal*9.+.5),vec3(12.7,31.1,7.7)))*437.5);',                       /* o miolo brilha, o furo escurece */
          'outgoingLight+=mix(tinta,tinta*tinta,.5)*luzT*(.35+1.1*faceta);',
          'outgoingLight+=(tinta*tinta*(.10+.16*faceta)+tinta*nucleo*(.25+.55*faceta)+mix(tinta,vec3(1.),.35)*pow(nv,14.)*.5)*vBri;',
          /* através do vidro se vê o canal do furo, com a linha acesa passando dentro */
          'vec2 dl=vec2(dot(dentro,vEx),dot(dentro,vEy));float dc=abs(vLo.x*dl.y-vLo.y*dl.x)/max(length(dl),.08);',
          'float canal=1.-smoothstep(.20,.30,dc),beira=smoothstep(.24,.34,dc)*(1.-smoothstep(.36,.50,dc)),fora=smoothstep(.5,.62,raioC);',
          'outgoingLight*=1.-.62*beira*fora;outgoingLight+=mix(tinta,vec3(1.),.12)*canal*fora*(.10+.42*vBri);',
          'outgoingLight+=tinta*pow(1.-nv,2.5)*.5;',
          'outgoingLight*=mix(.12,1.,furo);outgoingLight=min(outgoingLight,vec3(40.));',
          '#include <opaque_fragment>'].join('\n'));
    };
    matConta.customProgramCacheKey = function () { return 'orq-conta-1'; };
    var geoConta = formaConta(), mConta = new T.InstancedMesh(geoConta, matConta, MAX_CONTAS), briConta = new T.InstancedBufferAttribute(new Float32Array(MAX_CONTAS), 1);
    geoConta.setAttribute('brilho', briConta); mConta.frustumCulled = false; mConta.count = 0;
    mConta.instanceColor = new T.InstancedBufferAttribute(new Float32Array(MAX_CONTAS * 3), 3);
    mConta.instanceMatrix.setUsage(T.DynamicDrawUsage); cena.add(mConta);

    /* ---------- halos e estalos ---------- */
    var MAX_LUZ = MAX_CONTAS + MAX_ESTALOS, geoLuz = new T.InstancedBufferGeometry(), lz = {};
    geoLuz.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geoLuz.setIndex([0, 1, 2, 0, 2, 3]);
    ['hP', 'hC', 'hT'].forEach(function (n) { lz[n] = new T.InstancedBufferAttribute(new Float32Array(MAX_LUZ * 4), 4); lz[n].setUsage(T.DynamicDrawUsage); geoLuz.setAttribute(n, lz[n]); });
    geoLuz.instanceCount = 0;
    var mLuz = malha(geoLuz, new T.ShaderMaterial({ vertexShader: VERT_LUZ, fragmentShader: FRAG_LUZ, uniforms: {}, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), 5, true);
    var nLuz = 0;
    function luzEm(x, y, z, tam, c, forca, tipo, k, sem) {
      if (nLuz >= MAX_LUZ) return; var j = nLuz++ * 4;
      lz.hP.array[j] = x; lz.hP.array[j + 1] = y; lz.hP.array[j + 2] = z; lz.hP.array[j + 3] = tam;
      lz.hC.array[j] = c.r; lz.hC.array[j + 1] = c.g; lz.hC.array[j + 2] = c.b; lz.hC.array[j + 3] = forca;
      lz.hT.array[j] = tipo; lz.hT.array[j + 1] = k; lz.hT.array[j + 2] = sem; lz.hT.array[j + 3] = 0;
    }
    var estalos = []; for (i = 0; i < MAX_ESTALOS; i++) estalos.push({ vivo: false, pos: new T.Vector3(), cor: new T.Color(), idade: 0, dur: .5, tam: 1, forca: 1, sem: 0 });
    var proxE = 0;
    function estala(pos, cor, tam, forca, dur) { var e = estalos[proxE++ % MAX_ESTALOS]; e.vivo = true; e.pos.copy(pos); e.cor.copy(cor); e.idade = 0; e.dur = dur || .5; e.tam = tam; e.forca = forca; e.sem = sorte(); }

    /* ---------- fiapos ---------- */
    var geoFiapo = fita(10), fp = {}, proxF = 0;
    ['f0', 'f1', 'f2'].forEach(function (n) { fp[n] = new T.InstancedBufferAttribute(new Float32Array(MAX_FIAPOS * 4), 4); geoFiapo.setAttribute(n, fp[n]); });
    geoFiapo.instanceCount = MAX_FIAPOS;
    var mFiapo = malha(geoFiapo, new T.ShaderMaterial({ vertexShader: VERT_FIAPO, fragmentShader: FRAG_FIAPO, uniforms: { uT: u.uT, uAlt: u.uAlt }, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation }), 4, true);
    mFiapo.visible = false; var fiapoAte = -1;
    function soltaFiapos(pos, cor, quantos, forca, brilho) {
      if (parado) quantos = Math.ceil(quantos * .3);
      for (var q = 0; q < quantos; q++) {
        var j = (proxF++ % MAX_FIAPOS) * 4, a = sorte() * TAU, e = sorte() * 2 - 1, v = forca * (.35 + .9 * sorte()), c = Math.sqrt(1 - e * e), vida = 1.3 + sorte() * 1.5;
        fp.f0.array[j] = pos.x + (sorte() - .5) * .08; fp.f0.array[j + 1] = pos.y + (sorte() - .5) * .08; fp.f0.array[j + 2] = pos.z + (sorte() - .5) * .08; fp.f0.array[j + 3] = tAgora;
        fp.f1.array[j] = Math.cos(a) * c * v; fp.f1.array[j + 1] = (e * .8 + .45) * v; fp.f1.array[j + 2] = Math.sin(a) * c * v * .7; fp.f1.array[j + 3] = sorte();
        var b = brilho * (.6 + .7 * sorte()); fp.f2.array[j] = cor.r * b; fp.f2.array[j + 1] = cor.g * b; fp.f2.array[j + 2] = cor.b * b; fp.f2.array[j + 3] = vida;
        fiapoAte = Math.max(fiapoAte, tAgora + vida);
      }
      fp.f0.needsUpdate = fp.f1.needsUpdate = fp.f2.needsUpdate = true;
    }

    /* ---------- fios (lado da conta) ---------- */
    function vetor() { return new T.Vector3(); }
    var fios = [];
    /* a linha sai do carretel de lado, rente às voltas, como quem desenrola (e não espetada no meio) */
    var saida = ORQ.agentes.map(function (a) {
      var g = a.lugar.giro, r = .33, al = 1.12, s = Math.cos(g + al) > Math.cos(g - al) ? 1 : -1, h = g + al * s;
      return new T.Vector3((Math.sin(h) - Math.sin(g)) * r, 0, (Math.cos(h) - Math.cos(g)) * r);
    });
    for (i = 0; i < TOTAL; i++) fios.push({
      A: vetor(), P1: vetor(), P2: vetor(), B: vetor(), meio: vetor(), vel: vetor(), dir: vetor(), len: 1, comecou: false, freq: 5.6 + ((i * 5) % 12) * .12,
      puxa: { a: 0, p: .5, t: 9 }, nota: { a: 0, t: 9 }, pulsos: [{ k: -1, f: 0 }, { k: -1, f: 0 }, { k: -1, f: 0 }, { k: -1, f: 0 }], prox: 0, brilho: -1, brilhoF: 0,
      folga: new ORQ.Mola(.1, 130, 13), luz: 0, ini: 0, fim: 1, no: null, ang: i / 12 * TAU
    });
    /* deslocamento da corda no ponto s: a mesma conta do shader */
    function onda(f, s) {
      var y = 0, n, t;
      if (f.puxa.a > 1e-4) { t = f.puxa.t; for (n = 1; n <= 5; n++) y += Math.sin(n * PI * f.puxa.p) / (n * n) * Math.sin(n * PI * s) * Math.cos(TAU * n * f.freq * t) * Math.exp(-(1.1 + .33 * n * n) * t); y *= f.puxa.a * 2 / (PI * PI * f.puxa.p * (1 - f.puxa.p)); }
      if (f.nota.a > 1e-4) { t = f.nota.t; y += f.nota.a * (Math.sin(PI * s) * Math.sin(TAU * f.freq * t) * Math.exp(-3 * t) + .4 * Math.sin(TAU * s) * Math.sin(2 * TAU * f.freq * t) * Math.exp(-4.6 * t)); }
      return y;
    }
    function pontoFio(f, s, v) { ORQ.bezier(f.A, f.P1, f.P2, f.B, s, v); return v.addScaledVector(f.dir, onda(f, s)); }

    /* ---------- nós ---------- */
    var POSES = daNoNaCorda(), nos = [];
    for (i = 0; i < NOS; i++) nos.push({ vivo: false, i: -1, idade: 0, solta: -1, centro: vetor(), ex: vetor(), ey: vetor(), ez: vetor(), pego: false, abre: 0, aperta: 0, fiapo: 0, estalou: false, tam: 0 });
    var normal = vetor(), tang = vetor(), tang0 = vetor(), vA = vetor(), vB = vetor(), vC = vetor(), vD = vetor(), vE = vetor(), corT = new T.Color(), corT2 = new T.Color();
    var linhaNo = new Float32Array(PTS * 4);   /* x, y, z e peso do nó em cada ponto */

    function amostraNo(frac, aperto, sai) {   /* ponto da pose (frac de 0 a 1 ao longo da corda), entre duas poses gravadas e com curva suave */
      var N = POSES.N, x = m.limita(frac, 0, 1) * (N - 1), a = Math.min(N - 2, Math.floor(x)), f = x - a, q = m.limita(aperto, 0, 1) * (POSES.length - 1), g = Math.min(POSES.length - 2, Math.floor(q)), h = q - g;
      var i0 = Math.max(0, a - 1) * 3, i1 = a * 3, i2 = (a + 1) * 3, i3 = Math.min(N - 1, a + 2) * 3, U = POSES[g].v, W = POSES[g + 1].v;
      function eixo(e) {
        var c0 = U[i0 + e] + (W[i0 + e] - U[i0 + e]) * h, c1 = U[i1 + e] + (W[i1 + e] - U[i1 + e]) * h, c2 = U[i2 + e] + (W[i2 + e] - U[i2 + e]) * h, c3 = U[i3 + e] + (W[i3 + e] - U[i3 + e]) * h;
        return .5 * (2 * c1 + (c2 - c0) * f + (2 * c0 - 5 * c1 + 4 * c2 - c3) * f * f + (3 * c1 - c0 - 3 * c2 + c3) * f * f * f);
      }
      return sai.set(eixo(0), eixo(1), eixo(2));
    }
    var B2 = ORQ.batida;
    /* desenha o fio inteiro do agente com o nó no meio e guarda na textura */
    function calculaNo(n, linha, dt, t, b) {
      var f = fios[n.i], e = ctx.estados[n.i], d = texNo.image.data, base = linha * 3 * PTS * 4, j, s, id = n.idade;
      var abre, aperta, treme, centroS = U_NO, vermelho, luzNo, clarao = -1, pulsoS = -1, pulsoF = 0;
      if (n.solta < 0) {
        /* o pulso freia (.4 s), o fio treme, dá a volta e aperta num tranco */
        abre = ORQ.curva.vaivem(m.limita((id - .36) / .42, 0, 1));
        aperta = m.limita((id - .78) / .46, 0, 1); aperta = aperta * aperta * (2.2 - 1.2 * aperta);
        treme = m.suave(0, .1, id) * (1 - m.suave(.42, .85, id)) * .034 + (id > 1.2 ? Math.exp(-(id - 1.2) * 6) * .03 : 0);
        vermelho = m.suave(.12, .8, id);
        pulsoS = U_NO * (1 - Math.pow(1 - m.limita(id / .42, 0, 1), 2.6)); pulsoF = 5 * (1 - m.suave(.5, .95, id));
        var bate = .5 - .5 * Math.cos((b - n.bApertou) * PI);           /* pulsação lenta: uma a cada duas batidas */
        luzNo = m.mistura(1, 1.1 + (id > 1.3 ? 1.1 * Math.pow(bate, 1.6) : .6), m.suave(.7, 1.3, id));
        aperta *= .93 + (parado ? 0 : .07 * bate) * m.suave(1.3, 2, id);
        if (id > 1.22 && !n.estalou) { n.estalou = true; estala(n.centro, VERMELHO, .85, 1.5, .55); soltaFiapos(n.centro, VERMELHO, 7, .8, .9); }
      } else {
        var z = n.solta;                                               /* solta: afrouxa, abre puxando a ponta da agulha, clarão até a agulha */
        aperta = n.aperta * (1 - ORQ.curva.sai(m.limita(z / .30, 0, 1)));
        abre = n.abre * (1 - ORQ.curva.vaivem(m.limita((z - .16) / .46, 0, 1)));
        centroS = U_NO + .16 * m.suave(.12, .6, z);
        treme = Math.exp(-z * 7) * .02; vermelho = n.vermelho * (1 - m.suave(.12, .5, z));
        luzNo = 2.6 - 1.2 * m.suave(0, .5, z);
        clarao = m.limita((z - .22) / .62, 0, 1.15); clarao = clarao < .01 ? -1 : Math.pow(clarao, 1.25) * 1.12;
        while (n.fiapo < 3 && z > .1 + n.fiapo * .14) { n.fiapo++; corT.copy(cores[n.i]).lerp(VERMELHO, .5 - n.fiapo * .12); soltaFiapos(n.centro, corT, 9, 1.5, 1.3); }
        if (z > .3 && !n.estalou2) { n.estalou2 = true; estala(n.centro, cores[n.i], 1.1, 1.6, .6); }
      }
      if (parado) treme = 0;
      if (n.solta < 0) { n.abre = abre; n.aperta = aperta; n.vermelho = vermelho; }
      n.pulsa = luzNo;

      /* base do nó: X ao longo do fio, Z para a câmera (acompanha devagar) */
      ORQ.bezier(f.A, f.P1, f.P2, f.B, centroS, vA); vB.copy(f.B).sub(f.A).normalize();
      vC.copy(ctx.camera.position).sub(vA); vC.addScaledVector(vB, -vC.dot(vB)).normalize();
      if (!n.pego) { n.ez.copy(vC); n.pego = true; } else m.segueV(n.ez, vC, 1.6, dt);
      n.ez.addScaledVector(vB, -n.ez.dot(vB)).normalize(); n.ey.crossVectors(n.ez, vB);
      var bal = parado ? 0 : Math.sin(t * .9 + n.i) * .10, cb = Math.cos(bal), sb = Math.sin(bal);

      var q = m.limita(aperta, 0, 1) * (POSES.length - 1), g = Math.min(POSES.length - 2, Math.floor(q)), X = m.mistura(POSES[g].X, POSES[g + 1].X, q - g), esc = RAIO_NO * m.mistura(.62, 1, m.suave(0, .8, aperta)), L0 = POSES.D * (POSES.N - 1);
      /* apertando, sobra corda reta nas pontas: usa só o miolo dela, para o nó poder ser grande mesmo num fio curto */
      var corta = Math.max(0, X - 13.5), parte = 1 - 2 * corta / L0; X -= corta;
      /* se o fio for curto, o nó encolhe um pouco para caber */
      esc = Math.min(esc, f.len * .43 / X); var meiaL = X * esc / f.len, sA = centroS - meiaL, sB = centroS + meiaL, lado = (PTS - PTS_NO) / 2;
      n.centro.copy(vA); var soma = 0, sx = 0, sy = 0, sz = 0, maior = 0;
      for (j = 0; j < PTS; j++) {
        var peso = 0, raio = RAIO;
        if (j < lado) { s = sA * j / lado; pontoFio(f, s, vD); }
        else if (j >= PTS - lado) { s = sB + (1 - sB) * (j - (PTS - lado - 1)) / lado; pontoFio(f, s, vD); }
        else {
          var jj = j - lado, rel = (jj / (PTS_NO - 1) - .5) * parte, arco = Math.abs(rel) * L0, beira = 1 - m.suave(.42, .5, Math.abs(jj / (PTS_NO - 1) - .5));
          amostraNo(rel + .5, aperta, vE);
          var xl = (jj / (PTS_NO - 1) * 2 - 1) * X, y = vE.y * abre * beira, zz = vE.z * abre * beira;
          s = centroS + m.mistura(xl, vE.x, abre) * esc / f.len; pontoFio(f, s, vD);
          vD.addScaledVector(n.ey, (y * cb - zz * sb) * esc).addScaledVector(n.ez, (y * sb + zz * cb) * esc);
          peso = 1 - m.suave(12.5, 19.5, arco); raio = m.mistura(RAIO, esc * GROSSO, peso * m.suave(.02, .8, abre + (n.solta < 0 ? m.suave(.1, .5, id) * .35 : 0)));
          if (peso > .98) { sx += vD.x; sy += vD.y; sz += vD.z; soma++; }
        }
        if (treme) { var am = treme * Math.sin(PI * m.limita(s, 0, 1)); vD.addScaledVector(f.dir, am * Math.sin(t * 92 + s * 9)); vD.addScaledVector(n.ez, am * .6 * Math.sin(t * 71 + s * 13)); }
        var o = base + j * 4, o3 = base + 2 * PTS * 4 + j * 4;
        d[o] = vD.x; d[o + 1] = vD.y; d[o + 2] = vD.z; d[o + 3] = raio;
        /* vermelho no nó, escorrendo um pouco pelo fio; depois do nó, quase nada passa */
        var dl = Math.abs(s - centroS) * f.len, ver = vermelho * Math.max(peso, Math.exp(-dl * dl / .35) * .9);
        var passa = s > centroS ? 1 - .75 * vermelho : 1, l = m.mistura(f.luz * passa, luzNo, vermelho * Math.max(peso, .75 * Math.exp(-dl * dl / .3)));
        var ace = 0, dd;
        if (pulsoF > 0) { dd = (pulsoS - s) * f.len; ace += pulsoF * Math.exp(-dd * dd / (dd > 0 ? .13 : .006)); }
        if (clarao >= 0) { dd = (clarao - s) * f.len; ace += 7 * Math.exp(-dd * dd / (dd > 0 ? .7 : .03)); }
        d[o3] = ver; d[o3 + 1] = l; d[o3 + 2] = ace; d[o3 + 3] = s;
      }
      if (soma) n.centro.set(sx / soma, sy / soma, sz / soma);
      u.uCentro.value[linha].copy(n.centro);
      /* molduras sem torção (transporte paralelo) e comprimento acumulado para o desenho dos cabos */
      var compr = 0; vA.copy(f.B).sub(f.A); vB.set(vA.z, 0, -vA.x).normalize();
      for (j = 0; j < PTS; j++) {
        var a0 = base + Math.max(0, j - 1) * 4, a1 = base + Math.min(PTS - 1, j + 1) * 4, a = base + j * 4;
        tang.set(d[a1] - d[a0], d[a1 + 1] - d[a0 + 1], d[a1 + 2] - d[a0 + 2]); if (tang.lengthSq() < 1e-12) tang.copy(tang0); tang.normalize();
        if (j === 0) normal.crossVectors(vB, tang).normalize(); else { normal.addScaledVector(tang, -normal.dot(tang)); if (normal.lengthSq() < 1e-8) normal.crossVectors(vB, tang); normal.normalize(); }
        tang0.copy(tang);
        if (j) { var pr = a - 4; compr += Math.hypot(d[a] - d[pr], d[a + 1] - d[pr + 1], d[a + 2] - d[pr + 2]) / Math.max(.004, (d[a + 3] + d[pr + 3]) * .5) * (1 + TORCE * m.limita((d[a + 3] - RAIO) / (RAIO_NO - RAIO), 0, 1)); }
        var o2 = base + PTS * 4 + j * 4; d[o2] = normal.x; d[o2 + 1] = normal.y; d[o2 + 2] = normal.z; d[o2 + 3] = compr;
        if (j > lado && j < PTS - lado) maior = Math.max(maior, Math.abs((d[a] - n.centro.x) * n.ey.x + (d[a + 1] - n.centro.y) * n.ey.y + (d[a + 2] - n.centro.z) * n.ey.z));
      }
      n.tam = maior;
      cores[n.i].toArray(slotNo.array, linha * 4); slotNo.array[linha * 4 + 3] = linha;
      /* o nó também ilumina um pouco o que está em volta */
      if (vermelho > .3 && abre > .3) luzEm(n.centro.x, n.centro.y, n.centro.z, 1.5, VERMELHO, .07 * luzNo * vermelho, 0, 0, 0);
    }
    function daNo(i) {
      if (fios[i].no) { var x = fios[i].no; if (x.solta < 0) return; x.vivo = false; fios[i].no = null; }
      for (var j = 0; j < NOS; j++) if (!nos[j].vivo) {
        var n = nos[j]; n.vivo = true; n.i = i; n.idade = 0; n.solta = -1; n.pego = false; n.fiapo = 0; n.estalou = n.estalou2 = false; n.abre = n.aperta = n.vermelho = 0; n.bApertou = Math.ceil(ctx.b + 1.9); fios[i].no = n;
        pontoFio(fios[i], U_NO, n.centro); return;
      }
    }
    function desata(i) { var n = fios[i].no; if (n && n.solta < 0) n.solta = 0; }

    /* ---------- miçangas (lado da conta) ---------- */
    var contas = []; for (i = 0; i < MAX_CONTAS; i++) contas.push({ viva: false, tipo: 'etapa', i: 0, k: 0, u: 0, cor: new T.Color(), tam: .08, gira: 0, espera: false, volta: false, pos: vetor(), eixo: vetor(), fio: 0, trecho: 0, estala: false });
    function novaConta(tipo, i, cor, tam) {
      for (var j = 0; j < MAX_CONTAS; j++) if (!contas[j].viva) { var c = contas[j]; c.viva = true; c.tipo = tipo; c.i = i; c.k = 0; c.u = 0; c.cor.copy(cor); c.tam = tam; c.gira = sorte() * TAU; c.espera = c.volta = false; c.fio = i; c.trecho = 0; c.ent = null; c.nasce = 0; return c; }
      return null;
    }

    /* ---------- entregas ---------- */
    var ents = []; for (i = 0; i < NE; i++) ents.push({ viva: false, de: 0, para: 0, texto: '', dur: 1.5, idade: 0, cor: new T.Color(), chegou: false, pos: vetor(), k: 0, some: 0, conta: null, saiu: false });
    function ponta(quem, outro, v) {   /* onde a entrega começa ou termina */
      if (quem === 'maestro' || quem === undefined) return agulha(v);
      if (quem === 'fora') { var l = ORQ.agentes[typeof outro === 'number' ? outro : 0].lugar; return v.set((l.x < 0 ? -1 : 1) * 12.5, 6.2, l.z + 3.4); }
      return cabeca(quem, v);
    }
    function entrega(d) {
      var e = null, j; for (j = 0; j < NE; j++) if (!ents[j].viva) { e = ents[j]; break; }
      if (!e) { e = ents[0]; for (j = 1; j < NE; j++) if (ents[j].idade > e.idade) e = ents[j]; if (e.conta) e.conta.viva = false; }
      e.viva = true; e.de = d.de; e.para = d.para; e.texto = d.texto || ''; e.dur = Math.max(.4, d.dur || 1.5); e.idade = 0; e.cor.set(d.cor || ORQ.cor.creme); e.chegou = false; e.k = 0; e.some = 0; e.saiu = false;
      ponta(e.de, e.para, e.pos);
      e.conta = novaConta('entrega', typeof d.para === 'number' ? d.para : 0, e.cor, .135); if (e.conta) e.conta.ent = e;
    }

    /* ---------- outras partes da cena, com proteção ---------- */
    function ancora(i, v) { if (ctx.robos && ctx.robos.ancora) return ctx.robos.ancora(i, v); var l = ORQ.agentes[i].lugar; return v.set(l.x, l.y + .42, l.z); }
    function cabeca(i, v) { if (ctx.robos && ctx.robos.cabeca) return ctx.robos.cabeca(i, v); var l = ORQ.agentes[i].lugar; return v.set(l.x, l.y + 1.5, l.z); }
    function agulha(v) { return ctx.maestro && ctx.maestro.agulha ? ctx.maestro.agulha(v) : v.set(.45, 2.95, -1); }
    function pontaTapete(v) { if (ctx.tapecaria && ctx.tapecaria.ponta) return ctx.tapecaria.ponta(v); return v.set(-3, 7, -9.4); }

    /* ---------- eventos ---------- */
    function escuta(nome, fn) { ORQ.em(nome, function (d) { if (d.t !== undefined && d.t < tAgora - .001) { limpa(); tAgora = d.t; } fn(d); }); }
    escuta('nota', function (d) {
      var f = fios[d.agente]; if (!f) return; var fo = d.forca || .7;
      if (!parado && !d.dedo) { f.nota.a = (.030 + .040 * fo) * m.limita(f.len / 4, .6, 1.3); f.nota.t = 0; }
      if (d.dedo && f.puxa.t > .1) dedilha(d.agente, .5, fo);
      var p = f.pulsos[f.prox++ % 4]; p.k = 0; p.f = (1.2 + 2.2 * fo) * pesos[d.agente];
    });
    escuta('etapa', function (d) { novaConta('etapa', d.agente, cores[d.agente], .078); });
    escuta('descansa', function (d) { var f = fios[d.agente]; if (f) { f.brilho = 0; f.brilhoF = 3.6; } });
    escuta('entrega', entrega);
    escuta('no', function (d) { daNo(d.agente); });
    escuta('desatado', function (d) { desata(d.agente); });
    escuta('aprovacao', function (d) { if (d.aberta) { var c = novaConta('espera', d.agente, cores[d.agente], .10); if (c) c.espera = true; } });
    escuta('aprovado', function (d) { contas.forEach(function (c) { if (c.viva && c.espera && c.i === d.agente) { c.espera = false; c.volta = !d.sim; c.k = 0; c.u0 = c.u; if (d.sim) { estala(c.pos, corT.set(ORQ.cor.ouroClaro), .9, 1.4, .55); var f = fios[d.agente]; f.brilho = 0; f.brilhoF = 5; } } }); });

    /* ---------- a pessoa toca harpa ---------- */
    function dedilha(i, uu, forca) {
      var f = fios[i]; if (!f) return; forca = m.limita(forca === undefined ? .7 : forca, .1, 1); uu = m.limita(uu, .08, .92);
      /* o lado do puxão alterna, para o vaivém não parecer sempre igual */
      f.puxa.a = (.09 + .20 * forca) * m.limita(f.len / 4, .65, 1.35) * (parado ? .4 : 1); f.puxa.p = uu; f.puxa.t = 0; f.nota.a *= .3;
      f.brilho = uu; f.brilhoF = 2.5 + 3 * forca; f.brilhoV = 1;
      pontoFio(f, uu, vE); corT2.copy(cores[i]).lerp(corT.set('#fff0dc'), .2); soltaFiapos(vE, corT2, 2 + Math.round(5 * forca), .7 + 1.1 * forca, 1.1);
      estala(vE, cores[i], .10 + .12 * forca, .45 * forca * pesos[i], .26);
      escreveOnda(i);
    }
    function escreveOnda(i) { var f = fios[i], j = i * 4; at.v1.array[j] = f.puxa.a; at.v1.array[j + 1] = f.puxa.p; at.v1.array[j + 2] = f.puxa.t; at.v2.array[j] = f.nota.a; at.v2.array[j + 2] = f.nota.t; at.v1.needsUpdate = at.v2.needsUpdate = true; }

    /* ---------- fios na tela (para o dedo) ---------- */
    var QP = 22, tela = new Float32Array(NF * QP * 2), telaDe = -1, tv = vetor(), camM = new T.Matrix4();
    function projeta() {
      if (telaDe === quadro) return; telaDe = quadro; ctx.camera.updateMatrixWorld(); camM.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
      var L = ctx.render.L, A = ctx.render.A;
      for (var i = 0; i < NF; i++) for (var j = 0; j < QP; j++) { ORQ.bezier(fios[i].A, fios[i].P1, fios[i].P2, fios[i].B, j / (QP - 1), tv).applyMatrix4(camM); var o = (i * QP + j) * 2; tela[o] = (tv.x * .5 + .5) * L; tela[o + 1] = (.5 - tv.y * .5) * A; if (tv.z > 1) tela[o] = -1e5; }
    }
    function distPonto(px, py, ax, ay, bx, by) { var dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy, k = q > 0 ? m.limita(((px - ax) * dx + (py - ay) * dy) / q, 0, 1) : 0; distPonto.k = k; return Math.hypot(px - ax - dx * k, py - ay - dy * k); }
    function cruza(x0, y0, x1, y1, tol) {
      projeta(); tol = tol === undefined ? 6 : tol; var saida = [];
      for (var i = 0; i < NF; i++) {
        if (ctx.estados[i].presenca < .6) continue;
        var melhor = 1e9, uu = 0, ini = 1e9, onde = 0, cruzou = false;
        for (var j = 1; j < QP - 2; j++) {                     /* perto da agulha todos se juntam: ali não conta */
          var o = (i * QP + j) * 2, ax = tela[o], ay = tela[o + 1], bx = tela[o + 2], by = tela[o + 3], d, k;
          if (ax < -9e4 || bx < -9e4) continue;
          if (Math.min(ax, bx) - tol > Math.max(x0, x1) || Math.max(ax, bx) + tol < Math.min(x0, x1) || Math.min(ay, by) - tol > Math.max(y0, y1) || Math.max(ay, by) + tol < Math.min(y0, y1)) { continue; }
          ini = Math.min(ini, distPonto(x0, y0, ax, ay, bx, by));
          d = distPonto(x1, y1, ax, ay, bx, by); k = distPonto.k; if (d < melhor) { melhor = d; uu = (j + k) / (QP - 1); onde = 1; }
          d = distPonto(ax, ay, x0, y0, x1, y1); if (d < melhor) { melhor = d; uu = j / (QP - 1); onde = distPonto.k; }
          var rx = x1 - x0, ry = y1 - y0, sx = bx - ax, sy = by - ay, de = rx * sy - ry * sx;
          if (Math.abs(de) > 1e-9) { var h = ((ax - x0) * sy - (ay - y0) * sx) / de, g = ((ax - x0) * ry - (ay - y0) * rx) / de; if (h >= 0 && h <= 1 && g >= 0 && g <= 1) { melhor = 0; uu = (j + g) / (QP - 1); onde = h; cruzou = true; } }
        }
        /* conta quando o ponteiro ENTRA no fio, não enquanto passeia em cima dele */
        if (melhor <= tol && (ini > tol || (cruzou && fios[i].puxa.t > .25))) saida.push({ i: i, u: uu, ordem: onde });
      }
      return saida.sort(function (a, b) { return a.ordem - b.ordem; });
    }
    function posNo(i, v) { var f = fios[i]; if (!f) return v; return f.no ? v.copy(f.no.centro) : pontoFio(f, U_NO, v); }
    function acertaNo(x, y, tol) {
      var melhor = -1, dm = 1e9; ctx.camera.updateMatrixWorld(); camM.multiplyMatrices(ctx.camera.projectionMatrix, ctx.camera.matrixWorldInverse);
      for (var j = 0; j < NOS; j++) {
        var n = nos[j]; if (!n.vivo || n.solta >= 0) continue;
        var dist = tv.copy(n.centro).distanceTo(ctx.camera.position), raioPx = .26 * ctx.camera.projectionMatrix.elements[5] * .5 * ctx.render.A / Math.max(.1, dist);
        tv.copy(n.centro).applyMatrix4(camM); if (tv.z > 1) continue;
        var d = Math.hypot((tv.x * .5 + .5) * ctx.render.L - x, (.5 - tv.y * .5) * ctx.render.A - y) - raioPx;
        if (d < (tol || 24) && d < dm) { dm = d; melhor = n.i; }
      }
      return melhor;
    }
    var listaE = [], fichas = ents.map(function (e) { return { texto: '', pos: e.pos, k: 0, de: 0, para: 0, some: 0 }; });
    function entregas() { listaE.length = 0; ents.forEach(function (e, j) { if (e.viva) { var r = fichas[j]; r.texto = e.texto; r.k = e.k; r.de = e.de; r.para = e.para; r.some = e.some; listaE.push(r); } }); return listaE; }

    /* ---------- a cada quadro ---------- */
    function escreve(j, a, v, w) { var q = j * 4; a.array[q] = v.x; a.array[q + 1] = v.y; a.array[q + 2] = v.z; a.array[q + 3] = w; }
    function escreve4(j, a, x, y, z, w) { var q = j * 4; a.array[q] = x; a.array[q + 1] = y; a.array[q + 2] = z; a.array[q + 3] = w; }
    function comprimento(f) { var L = 0; vA.copy(f.A); for (var j = 1; j <= 8; j++) { ORQ.bezier(f.A, f.P1, f.P2, f.B, j / 8, vB); L += vA.distanceTo(vB); vA.copy(vB); } return Math.max(L, .01); }
    function direcao(f) { vA.copy(f.B).sub(f.A); vB.copy(f.A).add(f.B).multiplyScalar(.5).negate().add(ctx.camera.position); f.dir.crossVectors(vA, vB); if (f.dir.lengthSq() < 1e-8) f.dir.set(0, 1, 0); f.dir.normalize(); }
    var pAgulha = vetor(), pTap = vetor(), quat = new T.Quaternion(), quat2 = new T.Quaternion(), eixoZ = new T.Vector3(0, 0, 1), mat4 = new T.Matrix4(), esc3 = vetor();

    function atualizaFio(i, dt, t) {
      var f = fios[i], e = ctx.estados[i], j, h, n;
      ancora(i, f.A); f.A.add(saida[i]);
      /* os fios passam lado a lado pelo fundo da agulha, não todos no mesmo ponto */
      f.B.copy(pAgulha); f.B.x += Math.cos(f.ang) * .022; f.B.y += Math.sin(f.ang) * .03;
      var hum = e.humor, d = f.A.distanceTo(f.B);
      f.folga.alvo = hum === 'trabalhando' ? .022 : hum === 'espera' ? .006 : hum === 'duvida' ? 0 : hum === 'feliz' ? .06 : .115 + .012 * Math.sin(i * 2.1);
      f.folga.passo(dt);
      vC.copy(f.A).add(f.B).multiplyScalar(.5); vC.y -= f.folga.v * d;
      var noAlto = f.no && f.no.solta < .4; f.ergue = m.segue(f.ergue || 0, noAlto ? 1 : 0, 5, dt); vC.y += .92 * f.ergue; vC.z += .78 * f.ergue;   /* o fio com nó sobe e vem para a frente: ninguém pode tapar o nó */
      if (!parado) { var ve = hum === 'ocioso' ? .035 : .012; vC.x += Math.sin(t * .7 + i * 1.7) * ve; vC.y += Math.sin(t * .93 + i * 2.3) * ve * .7; }
      /* a barriga tem peso: vai atrás das pontas, passa e assenta */
      if (!f.comecou) { f.comecou = true; f.meio.copy(vC); f.vel.set(0, 0, 0); }
      n = Math.max(1, Math.ceil(dt / .012)); h = dt / n;
      for (j = 0; j < n; j++) { f.vel.x += ((vC.x - f.meio.x) * 210 - f.vel.x * 15) * h; f.vel.y += ((vC.y - f.meio.y) * 210 - f.vel.y * 15) * h; f.vel.z += ((vC.z - f.meio.z) * 210 - f.vel.z * 15) * h; f.meio.addScaledVector(f.vel, h); }
      vD.copy(f.meio).multiplyScalar(2); vD.x -= (f.A.x + f.B.x) * .5; vD.y -= (f.A.y + f.B.y) * .5; vD.z -= (f.A.z + f.B.z) * .5;
      f.P1.copy(vD).sub(f.A).multiplyScalar(2 / 3).add(f.A); f.P2.copy(vD).sub(f.B).multiplyScalar(2 / 3).add(f.B);
      f.len = comprimento(f); direcao(f);
      f.puxa.t += dt; f.nota.t += dt; if (f.puxa.t > 4) f.puxa.a = 0; if (f.nota.t > 2.2) f.nota.a = 0;
      f.luz = pesos[i] * (.10 + 1.45 * Math.pow(m.suave(.34, 1, e.luz), 1.1) + .45 * e.acento * e.luz + .8 * e.susto + .35 * e.foco);
      var pr = m.limita(e.presenca / .75, 0, 1), sai = 1 - ORQ.curva.sai(pr); f.ini = sai;       /* abertura: dispara da agulha até o carretel */
      for (j = 0; j < 4; j++) { var p = f.pulsos[j]; if (p.k >= 0) { p.k += dt / (B2 * .95); if (p.k > 1.12) p.k = -1; } }
      if (f.brilho >= 0) { f.brilho += dt / (B2 * 1.5) * (.5 + f.brilho); if (f.brilho > 1.2) { f.brilho = -1; f.brilhoF = 0; } }
      var visivel = pr > .002 && !f.no;
      escreve(i, at.p0, f.A, visivel ? RAIO : 0); escreve(i, at.p1, f.P1, f.len); escreve(i, at.p2, f.P2, i * .137); escreve(i, at.p3, f.B, 0);
      escreve4(i, at.cor, cores[i].r, cores[i].g, cores[i].b, f.luz + (pr < 1 ? 1.6 * (1 - pr) : 0)); escreve(i, at.dir, f.dir, f.freq);
      escreveOnda(i);
      var abrindo = pr > 0 && pr < 1;
      escreve4(i, at.est, f.ini, 1, abrindo ? f.ini : f.brilho, abrindo ? 5 * pesos[i] : f.brilho >= 0 ? f.brilhoF : 0);
      for (j = 0; j < 4; j++) { at.pPos.array[i * 4 + j] = f.pulsos[j].k; at.pInt.array[i * 4 + j] = f.pulsos[j].k >= 0 ? f.pulsos[j].f * m.suave(-.05, .1, f.pulsos[j].k) * (.35 + .65 * e.luz) : 0; }
    }
    function atualizaCordao(dt, t, b) {
      var f = fios[CORDAO], cl = ctx.clima, pr = Math.min(cl.maestro === undefined ? 1 : cl.maestro, cl.tapete === undefined ? 1 : cl.tapete);
      f.A.copy(pAgulha); pontaTapete(pTap); if (!f.comecou) { f.comecou = true; f.meio.copy(pTap); } m.segueV(f.meio, pTap, 9, dt); f.B.copy(f.meio);
      vA.copy(f.B).sub(f.A);
      f.P1.set(f.A.x + vA.x * .06, f.A.y + 3.0 + (parado ? 0 : Math.sin(t * .8) * .05), f.A.z + vA.z * .16);
      f.P2.set(f.A.x + vA.x * .80, Math.min(f.B.y + 1.05, 9.7), f.A.z + vA.z * .66);
      f.len = comprimento(f); direcao(f); f.puxa.t += dt; f.nota.t += dt; if (f.nota.t > 2.2) f.nota.a = 0;
      escreve(CORDAO, at.p0, f.A, pr > .002 ? RAIO_CORDAO : 0); escreve(CORDAO, at.p1, f.P1, f.len); escreve(CORDAO, at.p2, f.P2, .5); escreve(CORDAO, at.p3, f.B, 1);
      escreve4(CORDAO, at.cor, OURO.r, OURO.g, OURO.b, (.42 + .35 * cl.tutti) * (1 - .45 * cl.tensao) * (1 - .4 * cl.solo)); escreve(CORDAO, at.dir, f.dir, 3.4); escreveOnda(CORDAO);
      escreve4(CORDAO, at.est, 0, ORQ.curva.vaivem(m.limita(pr, 0, 1)), -9, 0);
    }
    function atualizaEntregas(dt) {
      for (var j = 0; j < NE; j++) {
        var e = ents[j], z = ENT + j, f = fios[z];
        if (!e.viva) { at.p0.array[z * 4 + 3] = 0; continue; }
        e.idade += dt / B2;
        ponta(e.de, e.para, f.A); ponta(e.para, e.de, f.B);
        if (typeof e.de === 'number') f.A.y -= .04; if (typeof e.para === 'number') f.B.y -= .04;
        var d = f.A.distanceTo(f.B), alto = Math.max(f.A.y, f.B.y) + .75 + d * .20; vA.copy(f.B).sub(f.A);
        f.P1.set(f.A.x + vA.x * .22, m.mistura(f.A.y, alto * 1.333 - (f.A.y + f.B.y) / 6, 1), f.A.z + vA.z * .22);
        f.P2.set(f.B.x - vA.x * .22, f.P1.y, f.B.z - vA.z * .22);
        if (e.de === 'fora') f.P1.set(f.A.x * .72 + f.B.x * .28, f.A.y + .5, f.A.z * .8 + f.B.z * .2);
        f.len = comprimento(f); direcao(f);
        var k = m.limita(e.idade / e.dur, 0, 1), resta = e.idade - e.dur, frente = ORQ.curva.sai(m.limita(e.idade / (e.dur * .35), 0, 1));
        e.k = m.mistura(k, ORQ.curva.vaivem(k), .55); e.some = m.limita(resta, 0, 1);
        f.puxa.t = 9; f.nota.t += dt;
        if (!e.saiu) { e.saiu = true; estala(f.A, e.cor, .3, .6, .35); }
        if (k >= 1 && !e.chegou) { e.chegou = true; estala(f.B, e.cor, 1.15, 2.0, .6); soltaFiapos(f.B, e.cor, 6, .9, 1); f.nota.a = parado ? 0 : .07; f.nota.t = 0; if (e.conta) { e.conta.viva = false; e.conta = null; } }
        if (resta >= 1) { e.viva = false; at.p0.array[z * 4 + 3] = 0; continue; }
        var cauda = ORQ.curva.entra(e.some);        /* o rabo do fio é recolhido por quem recebeu */
        pontoFio(f, e.k, e.pos);
        escreve(z, at.p0, f.A, .019 * (1 - .5 * e.some)); escreve(z, at.p1, f.P1, f.len); escreve(z, at.p2, f.P2, z * .137); escreve(z, at.p3, f.B, 0);
        var tens = 1 - .35 * ctx.clima.tensao;
        escreve4(z, at.cor, e.cor.r, e.cor.g, e.cor.b, peso(e.cor) * (1.15 + .5 * (1 - k)) * (1 - .6 * e.some) * tens); escreve(z, at.dir, f.dir, 6);
        escreveOnda(z);
        escreve4(z, at.est, cauda * .98, Math.max(frente, .01), frente < 1 ? frente : -9, frente < 1 ? 6 * peso(e.cor) : 0);
        escreve4(z, at.pPos, e.k, -9, -9, -9); escreve4(z, at.pInt, k < 1 ? 2.6 * peso(e.cor) : 0, 0, 0, 0);
      }
    }
    function atualizaContas(dt, t, b) {
      var n = 0, npc = 0, j, c, f, V = ORQ.CENA.viagem;
      for (j = 0; j < MAX_CONTAS; j++) {
        c = contas[j]; if (!c.viva) continue;
        var bri = 2.2, tam = c.tam, cor = c.cor; c.nasce = Math.min(1, c.nasce + dt * 6);
        if (c.tipo === 'entrega') { if (!c.ent || !c.ent.viva || c.ent.chegou) { c.viva = false; continue; } f = fios[ENT + ents.indexOf(c.ent)]; c.u = c.ent.k; bri = 3.2 * peso(c.cor); }
        else if (c.espera) {     /* parada perto da agulha, pulsando devagar, à espera de um sim */
          if (ctx.estados[c.i].humor !== 'espera') { c.espera = false; c.volta = true; c.k = 0; c.u0 = c.u; }
          c.k += dt / B2; f = fios[c.i]; c.u = U_ESPERA * ORQ.curva.sai(m.limita(c.k / 1.2, 0, 1)); var pu = .5 - .5 * Math.cos(Math.max(0, c.k - 1.2) * PI); bri = 1.6 + 2.8 * pu; tam *= 1 + .16 * pu;
        } else if (c.volta) { c.k += dt / B2; f = fios[c.i]; c.u = c.u0 * (1 - ORQ.curva.vaivem(m.limita(c.k / 1.4, 0, 1))); bri = 1; if (c.k > 1.4) { c.viva = false; continue; } }
        else {                   /* do carretel à agulha e da agulha à tapeçaria */
          c.k += dt / B2; var ida = V * .54, kk;
          if (c.tipo === 'espera' && c.trecho === 0) { kk = m.limita(c.k / .3, 0, 1); f = fios[c.i]; c.u = m.mistura(c.u0, 1, kk * kk); if (kk >= 1) { c.trecho = 1; c.k = ida; } }
          else if (c.k < ida) { kk = c.k / ida; f = fios[c.i]; c.u = Math.pow(kk, 1.45); }
          if (c.k >= ida) {
            if (c.trecho !== 2) { c.trecho = 2; estala(pAgulha, c.cor, .26, .7, .3); }
            kk = (c.k - ida) / (V - ida); f = fios[CORDAO];
            if (kk >= 1) { c.viva = false; estala(fios[CORDAO].B, c.cor, .28, .8, .35); continue; }
            c.u = 1 - Math.pow(1 - kk, 1.35); tam *= 1.12;
            if (npc < PULSOS_C) { var pc = u.uPC.value[npc++]; var pf = 2.1 * peso(c.cor); pc.set(c.cor.r * pf, c.cor.g * pf, c.cor.b * pf, c.u); }
          }
        }
        pontoFio(f, m.limita(c.u, 0, 1), c.pos); pontoFio(f, m.limita(c.u + .01, 0, 1.01), vA); pontoFio(f, m.limita(c.u - .01, -.01, 1), vB); c.eixo.copy(vA).sub(vB).normalize();
        c.gira += dt * (c.espera ? .5 : 3.2); quat.setFromUnitVectors(eixoZ, c.eixo); quat2.setFromAxisAngle(eixoZ, c.gira); quat.multiply(quat2);
        var pres = ctx.estados[c.i] ? ctx.estados[c.i].presenca : 1, es = tam * ORQ.curva.passa(c.nasce) * (c.tipo === 'entrega' ? 1 : pres);
        /* nunca some no plano geral: no mínimo uns 5 px de raio */
        var px = ctx.camera.projectionMatrix.elements[5] * .5 * ctx.render.py / Math.max(.1, c.pos.distanceTo(ctx.camera.position)), perto = m.suave(12, 70, es * px); es = Math.max(es, (c.tipo === 'entrega' ? 7 : 4.2) / px * c.nasce);
        mat4.compose(c.pos, quat, esc3.set(es, es, es)); mConta.setMatrixAt(n, mat4); mConta.instanceColor.setXYZ(n, cor.r, cor.g, cor.b); briConta.array[n] = bri * (1 - .72 * perto); n++;   /* de longe é um ponto de luz; de perto, vidro */
        luzEm(c.pos.x, c.pos.y, c.pos.z, es * (c.tipo === 'entrega' ? 5 : 4.2), cor, .10 * bri * (1 - .9 * perto), 0, 0, 0);
      }
      for (; npc < PULSOS_C; npc++) u.uPC.value[npc].set(0, 0, 0, -9);
      mConta.count = n; mConta.visible = n > 0;
      if (n) { mConta.instanceMatrix.needsUpdate = true; mConta.instanceColor.needsUpdate = true; briConta.needsUpdate = true; }
    }
    function luzesDaCena() {
      var L = ctx.luz; if (!L || !L.chave) return;
      [L.chave, L.contra, L.contra2].forEach(function (l, j) { u.uLD.value[j].copy(l.position).normalize(); u.uLC.value[j].copy(l.color).multiplyScalar(l.intensity); });
      u.uCeu.value.copy(L.hemi.color).multiplyScalar(L.hemi.intensity * .7 + .10); u.uChao.value.copy(L.hemi.groundColor).multiplyScalar(L.hemi.intensity + .3);
      if (cena.fog) { u.uFumo.value.copy(cena.fog.color); u.uFumoD.value = cena.fog.density || 0; }
    }
    function medidas() { var R = ctx.render; u.uAlt.value = R.py || 720; u.uMin.value = (R.px || 0) >= 1080 ? 1.5 : .8; }

    /* o relógio voltou ao zero (reinício): nada do que estava no ar continua */
    function limpa() {
      contas.forEach(function (c) { c.viva = false; }); ents.forEach(function (e) { e.viva = false; e.conta = null; }); estalos.forEach(function (e) { e.vivo = false; }); nos.forEach(function (n) { n.vivo = false; });
      fios.forEach(function (f) { f.no = null; f.puxa.a = f.nota.a = 0; f.brilho = -1; f.brilhoF = 0; f.pulsos.forEach(function (p) { p.k = -1; }); });
      for (var j = 3; j < fp.f2.array.length; j += 4) fp.f2.array[j] = 0; fp.f2.needsUpdate = true; fiapoAte = -1;
    }
    function atualizar(dt, t, b) {
      if (t < tAgora - .001) limpa();
      quadro++; tAgora = t; u.uT.value = t; nLuz = 0; medidas(); luzesDaCena();
      agulha(pAgulha);
      var i, j, n;
      for (i = 0; i < NF; i++) atualizaFio(i, dt, t);
      atualizaCordao(dt, t, b); atualizaEntregas(dt);
      /* nós: os vivos ficam nas primeiras linhas da textura */
      var linha = 0;
      for (j = 0; j < NOS; j++) {
        n = nos[j]; if (!n.vivo) continue;
        n.idade += dt; if (n.solta >= 0) n.solta += dt; else if (ctx.estados[n.i].humor !== 'duvida') n.solta = 0;
        if (n.solta > .98) { n.vivo = false; fios[n.i].no = null; continue; }
        calculaNo(n, linha++, dt, t, b);
      }
      geoNo.instanceCount = linha; mNo.visible = linha > 0; if (linha) { texNo.needsUpdate = true; slotNo.needsUpdate = true; }
      atualizaContas(dt, t, b);
      for (j = 0; j < MAX_ESTALOS; j++) { var e = estalos[j]; if (!e.vivo) continue; var k = e.idade / e.dur; if (k >= 1) { e.vivo = false; continue; } if (e.tam < .4) luzEm(e.pos.x, e.pos.y, e.pos.z, e.tam * 1.3, e.cor, e.forca * .8 * (1 - k) * (1 - k), 0, 0, 0); else luzEm(e.pos.x, e.pos.y, e.pos.z, e.tam, e.cor, e.forca, 1, k, e.sem); e.idade += dt; }
      geoLuz.instanceCount = nLuz; mLuz.visible = nLuz > 0; if (nLuz) lz.hP.needsUpdate = lz.hC.needsUpdate = lz.hT.needsUpdate = true;
      mFiapo.visible = t < fiapoAte;
      Object.keys(at).forEach(function (n) { at[n].needsUpdate = true; });
    }

    function qualidade(nivel) {
      mFios.geometry = nivel >= 2 ? geoBoa : geoLeve; mFelpa.visible = nivel >= 1;
      var msaa = ORQ.NIVEIS && ORQ.NIVEIS[nivel] ? ORQ.NIVEIS[nivel].msaa : 0; u.uCabos.value = msaa ? .02 : .5;   /* sem suavização, a borda é cortada no meio */
      medidas();
    }
    qualidade(ctx.render.nivel === undefined ? 4 : ctx.render.nivel);

    return {
      atualizar: atualizar, qualidade: qualidade, cruza: cruza, dedilha: dedilha, posNo: posNo, acertaNo: acertaNo, entregas: entregas,
      /* ponto do fio i em s (0 = carretel, 1 = agulha); útil para câmera e provas */
      ponto: function (i, s, v) { return pontoFio(fios[i], s, v); }, _nos: nos, _poses: POSES
    };
  };
})();
