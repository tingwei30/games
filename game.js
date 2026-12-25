(()=>{'use strict';
// ===== 画面引擎 =====
const TAU=Math.PI*2,PI=Math.PI,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},R=(a,b)=>a+Math.random()*(b-a);
const EZ={lin:t=>t,out:t=>1-Math.pow(1-t,3),out5:t=>1-Math.pow(1-t,5),in:t=>t*t*t,in2:t=>t*t,io:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,back:t=>1+2.7*Math.pow(t-1,3)+1.7*Math.pow(t-1,2),back2:t=>1+4.6*Math.pow(t-1,3)+3.6*Math.pow(t-1,2)};
const cv=document.getElementById('gl');
let gl=null,HDR=false,FMT,TYP;
const COMMON=`precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
const float PI=3.14159265,TAU=6.2831853;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.25*vn(p*2.03+7.1)+.125*vn(p*4.1+3.7);}
vec3 rainbow(float t){return .5+.5*cos(TAU*(t+vec3(0.,.33,.67)));}
vec3 lin(vec3 c){return c*c*(c*.305306+.682171)+c*.012523;}
float c01(float x){return clamp(.5+.5*cos(x),0.,1.);}float s01(float x){return clamp(.5+.5*sin(x),0.,1.);}float sq(float x){return x*x;}
float sdR(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`;
// 会动的摄影棚：卡一倾斜，反光就滑过去
const ENV=`uniform vec4 uKey;
float sbx(vec3 d,vec3 c,vec3 r,vec3 v,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.6,q);return k.x*k.y;}
vec3 env(vec3 d,float f){vec3 L=vec3(.040,.036,.032)*(1.2+d.y);
 L+=vec3(1.,.95,.86)*3.0*sbx(d,vec3(-.447,.685,.577),vec3(.791,0.,.612),vec3(-.419,-.730,.541),vec2(.50,.34),.10+f);
 L+=vec3(.84,.92,1.)*2.4*sbx(d,vec3(.946,.047,.322),vec3(-.322,0.,.947),vec3(.044,-.999,.015),vec2(.13,1.1),.05+f);
 L+=vec3(1.,.62,.28)*.9*sbx(d,vec3(.134,-.891,.445),vec3(.957,0.,-.288),vec3(.257,.464,.848),vec2(.9,.30),.16+f);
 L+=vec3(1.,.93,.82)*1.9*sbx(d,vec3(-.962,.048,.27),vec3(.27,0.,.963),vec3(-.046,.999,.013),vec2(.09,1.),.05+f);
 L+=vec3(1.,.95,.88)*.55*sbx(d,vec3(.09,.33,.94),vec3(.995,0.,-.095),vec3(-.031,.944,-.328),vec2(.10,.9),.10+f);
 L+=uKey.rgb*uKey.a*(.25+smoothstep(-.2,1.,d.y))*.5;return L;}`;
const VQ=`#version 300 es
in vec2 aP;out vec2 vU;void main(){vU=aP;gl_Position=vec4(aP*2.-1.,0.,1.);}`;
const VOBJ=`#version 300 es
in vec2 aP;uniform mat4 uVP,uM;uniform vec4 uQ;out vec2 vU;out vec3 vW;void main(){vU=aP;vec4 w=uM*vec4((aP-.5)*uQ.xy+uQ.zw,0.,1.);vW=w.xyz;gl_Position=uVP*w;}`;
const SH={};
SH.bg=[VQ,`#version 300 es
${COMMON}
in vec2 vU;out vec4 o;uniform sampler2D uS;uniform vec2 uView;uniform float uT,uDark,uRay,uRayT,uSpin,uSpot;uniform vec3 uAcc,uRayC;uniform vec4 uBox;uniform float uRb,uFocus;
void main(){vec2 p=(vU-.5)*uView+uBox.zw*0.;vec2 q=p-vec2(0.,.06);float r=length(q);
 float a=uSpin,c=cos(a),s=sin(a);vec2 u=mat2(c,-s,s,c)*q/3.7+.5;vec3 t=lin(texture(uS,u).rgb);float in_=smoothstep(1.15,.7,r/1.85);vec2 e=smoothstep(vec2(0.),vec2(.04),u)*smoothstep(vec2(1.),vec2(.96),u);t*=e.x*e.y;
 float sp=exp(-r*r*.55)*1.1+exp(-pow(max(0.,abs(p.x)-.1-.16*(1.9-p.y)),2.)*7.)*smoothstep(-1.2,2.2,p.y)*.35;
 vec3 col=t*(.035+.50*sp*uSpot)*(1.-uDark);col+=uAcc*(.020*exp(-r*r*.9)+.007*exp(-r*.8))*uSpot*(1.-uDark*.9);
 // 从卡边射出去的光，不盖住卡
 if(uRay>.001){vec2 b=p-uBox.xy;float d=max(sdR(b,vec2(.5,.7)*uBox.z,.05),0.);float an=atan(b.y,b.x);float k=vn(vec2(an*7.+uRayT*.7,uRayT*.35))*.6+vn(vec2(an*19.-uRayT*.9,3.+uRayT*.2))*.4;k=pow(smoothstep(.44,.95,k),2.);
  float k2=.5+.5*sin(an*12.+uRayT*.6);k=k*1.25+.06*smoothstep(.6,1.,k2);vec3 rw=rainbow(an/TAU*2.+d*.55-uRayT*.05)*1.1+.08;vec3 rc=mix(uRayC,mix(vec3(1.,.82,.48),rw,.16+.36*smoothstep(0.,.9,d)),uRb);col+=rc*k*uRay*exp(-d*uFocus)*smoothstep(-.01,.06,d);col+=rc*uRay*.34*exp(-d*8.);}
 float v=1.-.55*pow(length((vU-.5)*vec2(1.,1.1))*1.25,2.6);o=vec4(max(col*v,0.),1.);}`];
SH.card=[VOBJ,`#version 300 es
${COMMON}
${ENV}
in vec2 vU;in vec3 vW;out vec4 o;uniform sampler2DArray uC,uN;uniform mat3 uR;uniform vec3 uCam;uniform float uL,uT,uFoil,uAlt,uDim,uSweep,uSwA,uCrack,uBurn,uTop,uA,uWide,uLit;uniform vec3 uCrC,uTint;uniform vec2 uTilt;
void main(){vec2 p=(vU-.5)*vec2(1.,1.4);float d=sdR(p,vec2(.4975,.6975),.0385),aa=max(fwidth(d),1e-4);float a=1.-smoothstep(-aa,aa*.25,d);if(a<.004)discard;vec2 uv=vec2(vU.x,1.-vU.y);
 vec3 B=lin(texture(uC,vec3(uv,uL)).rgb);vec3 nm=texture(uN,vec3(uv,uL)).rgb;vec2 nx=(nm.xy-.502)*2.;nx*=.92;float m=nm.z,metal=smoothstep(.80,.94,m),foil=smoothstep(.50,.58,m)*(1.-smoothstep(.68,.78,m)),en=smoothstep(.2,.3,m)*(1.-metal);
 if(!gl_FrontFacing)nx.x=-nx.x;
 if(uAlt>.5){ // 异彩：珐琅换色、金属变白金
  float g=dot(B,vec3(.3,.59,.11));vec3 k=vec3(.57735);float an=2.35;vec3 hr=B*cos(an)+cross(k,B)*sin(an)+k*dot(k,B)*(1.-cos(an));B=mix(max(hr,0.)*1.1,vec3(g)*vec3(.98,1.02,1.12)*1.12,metal);}
 vec3 n=normalize(vec3(nx,sqrt(max(.04,1.-dot(nx,nx)))));vec3 N=normalize(uR*n);vec3 V=normalize(uCam-vW);if(dot(N,V)<0.)N=-N;vec3 L=env(reflect(-V,N),.05+.05*(1.-metal));
 float fr=pow(1.-clamp(dot(N,V),0.,1.),5.);vec3 al=B/(max(max(B.r,B.g),max(B.b,.05)));vec3 c=B*uLit;
 c+=metal*L*mix(vec3(1.),al,.80)*.30*(.35+B.g*1.5);c+=en*L*(.045+.6*fr);
 // 虹光：跟着倾斜走
 float ph=dot(vU-.5,vec2(.9,.62))*1.5+dot(uTilt,vec2(1.35,-1.1))+dot(nx,vec2(.35,.25));float bn=pow(c01(TAU*(ph*.85)),5.);float bd=pow(c01(TAU*(ph*.85+.42)),14.);vec3 rb=rainbow(ph*1.25);float lu=dot(B,vec3(.3,.59,.11));
 float fA=uFoil*(foil*.95+metal*(.16+.75*uAlt)+en*.14*uFoil);c+=rb*fA*(bn*.62+.10)*(.16+lu*1.7);c+=vec3(1.,.97,.9)*fA*bd*.34*(.2+lu);
 // 闪粉
 vec2 gc=vU*vec2(150.,210.);vec2 gi=floor(gc);float hr1=h21(gi),hr2=h21(gi+17.3);vec2 gd=fract(gc)-.5;float ga=dot(vec2(cos(hr1*TAU),sin(hr1*TAU))*.55*hr2,vec2(.8))+dot(uTilt,vec2(cos(hr2*TAU),sin(hr2*TAU))*3.2)+uT*.05;float gli=pow(c01(TAU*(ga+hr1)),46.)*step(.86,hr2)*smoothstep(.42,.1,length(gd));c+=mix(vec3(1.,.95,.8),rainbow(hr1+ph),.55)*gli*uFoil*(foil*.95+metal*.30+en*.03)*3.4;
 // 扫光
 float sw=dot(p,normalize(vec2(1.,.42)))-uSweep;c+=(vec3(1.,.93,.78)*(.05+.95*lu)+metal*.35*al)*exp(-sw*sw*46.)*uSwA;
 // 卡背裂光
 if(uCrack>.001){float ln=metal*smoothstep(.06,.0,abs(fract(length(p)*1.6-uT*.55)-.5)*.9*(1.4-uCrack));c+=uCrC*metal*uCrack*(.35+2.6*ln)*.9;c+=uCrC*exp(d*26.)*uCrack*1.4;}
 c=mix(c,c*uTint,.999);c*=uDim;
 if(uBurn>.001){float bnz=fbm(vU*vec2(9.,12.6))*1.14+.04;float th=uBurn*1.12;float e=bnz-th;if(e<0.)discard;c+=mix(uCrC,vec3(1.,.9,.7),.4)*exp(-e*26.)*5.;}
 if(vU.y>uTop)discard;o=vec4(c,1.)*a*uA;}`];
SH.slab=[VOBJ,`#version 300 es
${COMMON}
in vec2 vU;in vec3 vW;out vec4 o;uniform vec3 uCol;uniform float uA;uniform float uSoft,uTop;void main(){vec2 p=(vU-.5)*(vec2(1.,1.4)+uSoft*2.);float d=sdR(p,vec2(.5,.7),.040);float a=uSoft>0.?exp(-max(d,0.)*(3.2/uSoft))*smoothstep(-uSoft*.9,0.,d+uSoft*.35):1.-smoothstep(-max(fwidth(d),1e-4),0.,d);if(vU.y>uTop)discard;o=vec4(uCol*uA*a,uA*a);}`];
SH.glow=[VOBJ,`#version 300 es
${COMMON}
in vec2 vU;in vec3 vW;out vec4 o;uniform vec3 uCol;uniform float uA,uT,uRb,uK,uLine,uPart;uniform vec2 uExt;
void main(){vec2 p=(vU-.5)*uExt;float d=sdR(p,vec2(.5,.7),.04);float an=atan(p.y,p.x);vec3 c=mix(uCol,rainbow(an/TAU*1.+uT*.22)*1.35+.10,uRb);float f=vn(vec2(an*5.,uT*2.6-d*4.))*.7+.55;
 float kk=uK*(1.6-f*.7);float g=d>0.?(.74*exp(-d*kk*2.8)+.26*exp(-d*kk)):exp(d*60.);float ln=exp(-abs(d)*150.)*uLine;float arcA=fract(an/TAU+.75);ln*=smoothstep(0.,.02,uPart-arcA)+(uPart>=1.?1.:0.);
 float ed=smoothstep(.5,.40,abs(vU.x-.5))*smoothstep(.5,.40,abs(vU.y-.5));o=vec4(c*(g*uA*(.6+.5*f)*ed+min(ln,2.)*1.7),0.);}`];
// 卡包：鼓起来的铝箔 + 会卷的封口
SH.pack=[`#version 300 es
${COMMON}
in vec2 aP;uniform mat4 uVP,uM;uniform float uPart,uTear,uDir,uOpen,uT,uSq,uFly;out vec2 vU;out vec3 vW,vN,vTg;
const float TL=.1005,W=1.08,H=1.857;
vec3 pos(float u,float v){float cr=smoothstep(.060,.24,v)*smoothstep(.940,.76,v);float sd=pow(max(sin(PI*clamp(u,0.,1.)),0.),.58);float z=.098*sd*cr*(1.-uSq*.35);z+=.004*sin(u*27.+v*9.)*cr*(1.-sd*.6);
 float xx=uDir>0.?u:1.-u;float te=uTear+.2*smoothstep(.8,1.,uTear);float op=uOpen*smoothstep(.34,.10,v)*smoothstep(te+.03,te-.14,xx);z+=op*.055*sd;if(uPart<.5){vec2 dq=vec2((xx-uTear)*W,(v-TL)*H);z+=.016*exp(-dot(dq,dq)*70.)*step(.004,uTear)*step(uTear,.996);}vec3 p=vec3((u-.5)*W*(1.-.028*cr*(1.-abs(v-.5))-.012*op),(.5-v)*H,z);
 if(uPart>1.5){p=vec3((u-.5)*W*(1.-.012*op),(.5-v)*H,-.007);}else if(uPart>.5){float x=uDir>0.?u:1.-u;float s=(uTear-x)*W;if(s>0.){float ro=.085+.05*s,th=min(s/ro,2.75);float rest=max(0.,s-ro*2.75);float X=ro*sin(th)+rest*cos(th),Z=ro*(1.-cos(th))+rest*sin(th);float b=.52*smoothstep(0.,.75,s);float lx=-X,ly=0.;float yy=p.y-(.5-TL)*H;
   vec2 q=vec2(lx,yy);q=mat2(cos(b),-sin(b),sin(b),cos(b))*q;p=vec3((uDir>0.?1.:-1.)*((uTear-.5)*W+q.x),(.5-TL)*H+q.y+.10*s*s,p.z+Z);}
   p.y+=0.;}
 return p;}
void main(){float u=aP.x,v=uPart>1.5?mix(TL-.034,TL+.006,aP.y):uPart>.5?mix(0.,TL+.0055,aP.y):mix(TL-.0055,1.,aP.y);vec3 p=pos(u,v);float e=.004;vec3 du=pos(u+e,v)-pos(u-e,v),dv=pos(u,v+e)-pos(u,v-e);vec3 n=normalize(cross(dv,du));mat3 m=mat3(uM);vU=vec2(u,v);vN=m*n;vTg=m*normalize(du);vec4 w=uM*vec4(p,1.);vW=w.xyz;gl_Position=uVP*w;}`,`#version 300 es
${COMMON}
${ENV}
in vec2 vU;in vec3 vW,vN,vTg;out vec4 o;uniform sampler2D uC;uniform vec3 uCam,uLeakC;uniform float uPart,uTear,uDir,uT,uLeak,uA,uHint,uLit,uRb;
const float TL=.1005;float jag(float u){return (vn(vec2(u*34.,2.))-.5)*.0052+(vn(vec2(u*120.,5.))-.5)*.0026+pow(vn(vec2(u*230.,9.)),6.)*.0042;}
float rdg(vec2 p){float n=vn(p);return pow(clamp(1.-abs(2.*n-1.),0.,1.),6.);}
float wr(vec2 q){float e=smoothstep(.34,.07,q.y)+smoothstep(.66,.93,q.y);float sd=smoothstep(.2,.0,q.x)+smoothstep(.8,1.,q.x);
 return rdg(vec2(q.x*17.+vn(q*6.)*1.4,q.y*2.4+3.))*(.12+.88*e)*.0055+rdg(vec2(q.x*5.+q.y*7.,q.y*9.-q.x*6.)+7.)*(.15+.85*sd)*.0045+(vn(q*vec2(3.,4.5)+3.)-.5)*.007;}
void main(){vec2 u=vU;float tl=TL+jag(u.x);float x=uDir>0.?u.x:1.-u.x;bool torn=x<uTear;
 if(uPart>1.5){if(!torn)discard;float gr=smoothstep(0.,.10,uTear-x);float t2=TL-.0105*gr+jag(u.x*1.37+3.1)*1.5*gr;if(u.y<t2)discard;float d=u.y-t2;vec3 N0=normalize(vN),V0=normalize(uCam-vW);if(dot(N0,V0)<0.)N0=-N0;
  float fl=vn(vec2(u.x*90.,u.y*14.))*.5+vn(vec2(u.x*31.,u.y*40.+2.))*.5;vec3 L0=env(reflect(-V0,normalize(N0+vec3(fl-.5,0.,0.)*.5)),.2);vec3 c0=vec3(.92,.90,.86)*(L0*.30+.10)*mix(1.25,.30,smoothstep(0.,.016,d));
  c0+=vec3(1.,.95,.85)*exp(-d*1100.)*.55;c0+=uLeakC*uLeak*(.10+.45*exp(-d*70.));o=vec4(c0,1.)*uA;return;}
 if(uPart>.5?u.y>tl+.0004:u.y<tl-.0004)discard;float zz=abs(fract(u.x*46.)-.5)*.0075;if(u.y<zz||u.y>1.-zz)discard;
 vec3 N=normalize(vN),V=normalize(uCam-vW);bool back=dot(N,V)<0.;if(back)N=-N;vec3 T=normalize(vTg-N*dot(vTg,N)),Bt=cross(N,T);
 float e=.0022;vec2 w=vec2(wr(u+vec2(e,0))-wr(u-vec2(e,0)),wr(u+vec2(0,e))-wr(u-vec2(0,e)))/(2.*e);
 {vec2 dq=vec2((x-uTear)*1.08*(uDir>0.?1.:-1.),(u.y-TL)*1.857);float r2=dot(dq,dq);float ten=exp(-r2*55.)*step(.004,uTear)*step(uTear,.996);float an=atan(dq.y,dq.x);float pl=sin(an*10.+vn(vec2(an*2.5,3.))*5.);float ir=inversesqrt(r2+.0004);w+=vec2(-dq.y,dq.x)*ir*pl*.5*ten*smoothstep(.0,.0012,r2);}
 vec3 c;if(back){vec3 n=normalize(N-T*w.x*.8-Bt*w.y*.4);vec3 L=env(reflect(-V,n),.16);c=vec3(.90,.87,.80)*(L*.26+.11)*(.8+.2*vn(u*vec2(60.,9.)));}
 else{vec2 at=vec2(u.x*720./1088.,u.y);at.x=clamp(at.x,.0008,.6608);vec3 B=lin(texture(uC,at).rgb);vec3 nm=texture(uC,vec2((728.+u.x*360.)/1088.,u.y*.5)).rgb;vec2 nx=(nm.xy-.502)*2.;float metal=smoothstep(.80,.94,nm.z),en=1.-metal;
  vec3 n=normalize(N+T*(nx.x*.85-w.x*1.0)+Bt*(nx.y*.85+w.y*.6));vec3 rf=reflect(-V,n);vec3 L=env(rf,.03+.05*metal);float fr=pow(1.-clamp(dot(n,V),0.,1.),4.);vec3 al=B/max(max(B.r,B.g),max(B.b,.05));
  vec3 Nw=normalize(N-T*w.x*1.5+Bt*w.y*.9);vec3 Lf=env(reflect(-V,Nw),.05),Lg=env(reflect(-V,normalize(N-T*w.x*.5+Bt*w.y*.3)),.30);float lum=dot(B,vec3(.3,.59,.11));c=B*uLit*(.80+.20*N.z)+metal*L*al*.40*(.3+B.g*1.4)+en*(Lf*(.045+.5*fr)+Lg*(B*.55+.022));}
 float sh=smoothstep(.0,.10,min(u.x,1.-u.x))*.35+.65;c*=sh;
 // 撕口：一道亮边
 if(torn){float dd=abs(u.y-tl);c+=vec3(1.,.86,.6)*exp(-dd*900.)*.9;c+=uLeakC*uLeak*exp(-max(0.,u.y-tl)*30.)*(uPart>.5?0.:1.)*.4;}
 else if(uPart<.5||uPart>.5){float dd=abs(u.y-TL);float ds=smoothstep(.35,.5,abs(fract(u.x*30.)-.5));float g=exp(-dd*560.)*(1.-ds);float m=exp(-sq((x-fract(uT*.42)*1.5+.25)*6.));c+=vec3(1.,.85,.52)*g*(.16+1.9*m)*uHint;}
 o=vec4(c,1.)*uA;}`];
SH.leak=[VOBJ,`#version 300 es
${COMMON}
in vec2 vU;in vec3 vW;out vec4 o;uniform vec3 uCol;uniform float uTear,uDir,uT,uA,uRb;void main(){float x=uDir>0.?vU.x:1.-vU.x;float X=(vU.x-.5)*1.5+.5,x2=uDir>0.?X:1.-X;float y=vU.y;float sp=(x2-.5)/(1.+y*.9)+.5;float m=smoothstep(uTear+.02,uTear-.10-y*.12,sp)*smoothstep(-.02,.06,sp);float st=vn(vec2(sp*22.+uT*.8,uT*.6))*.55+vn(vec2(sp*61.-uT*1.3,3.+uT*.3))*.45;st=.25+1.5*pow(st,2.2);
 float g=exp(-y*4.4)*st*.75+exp(-y*22.)*.8;vec3 c=mix(uCol,rainbow(sp*1.2-uT*.25)*1.35+.12,uRb);o=vec4(c*g*m*uA*smoothstep(1.,.6,y),0.);}`];
// 神器：双面高度图，光线一步步走进去 → 真的能转的立体物
SH.art=[VOBJ,`#version 300 es
${COMMON}
${ENV}
in vec2 vU;in vec3 vW;out vec4 o;uniform sampler2D uC;uniform mat4 uI;uniform mat3 uR;uniform mat4 uVP;uniform vec3 uCam,uCol;uniform float uA,uT,uLit,uGold,uH;
float Hh(vec2 p){if(abs(p.x)>.494||abs(p.y)>.494)return 0.;vec2 u=vec2(p.x+.5,.5-p.y);return textureLod(uC,vec2(.5+u.x*.5,u.y),0.).b;}
void main(){vec3 ro=(uI*vec4(uCam,1.)).xyz,rd=normalize((uI*vec4(vW,1.)).xyz-ro);vec3 b=vec3(.5,.5,uH);vec3 iv=1./rd;vec3 t0=(-b-ro)*iv,t1=(b-ro)*iv;vec3 mn=min(t0,t1),mx=max(t0,t1);float ta=max(max(mn.x,mn.y),mn.z),tb=min(min(mx.x,mx.y),mx.z);if(tb<=ta)discard;
 const int N=44;float st=(tb-ta)/float(N),t=ta+st*h21(gl_FragCoord.xy)*.6;bool hit=false;float glw=0.;for(int i=0;i<N;i++){vec3 p=ro+rd*t;float h=Hh(p.xy);glw=max(glw,h);if(h>.02&&abs(p.z)<h*uH){hit=true;break;}t+=st;}
 if(!hit){discard;}
 float a=t-st,c0=t;for(int i=0;i<6;i++){float m=(a+c0)*.5;vec3 p=ro+rd*m;float h=Hh(p.xy);if(h>.02&&abs(p.z)<h*uH)c0=m;else a=m;}vec3 p=ro+rd*c0;vec2 u=clamp(vec2(p.x+.5,.5-p.y),.006,.994);vec3 nm=textureLod(uC,vec2(.5+u.x*.5,u.y),0.).rgb;vec2 nx=(nm.xy-.502)*2.;float sd=p.z>0.?1.:-1.;
 vec3 n=normalize(vec3(nx,sqrt(max(.03,1.-dot(nx,nx)))*sd));vec3 Nw=normalize(uR*n);vec3 V=normalize(uCam-vW);vec4 C=textureLod(uC,vec2(u.x*.5,u.y),0.);vec3 B=lin(C.rgb/max(C.a,.2));B=mix(B,vec3(1.,.70,.30)*(.25+.75*dot(B,vec3(.5))),uGold);
 vec3 L=env(reflect(-V,Nw),.05);float fr=pow(1.-clamp(dot(Nw,V),0.,1.),4.);vec3 al=B/max(max(B.r,B.g),max(B.b,.05));vec3 c=B*uLit*(.55+.45*Nw.z)+L*al*.55+fr*uCol*1.2;o=vec4(c,1.)*uA;}`];
// 图块：大字、数字
SH.spr=[VOBJ,`#version 300 es
${COMMON}
in vec2 vU;in vec3 vW;out vec4 o;uniform sampler2D uC;uniform vec4 uUV;uniform float uA,uSw,uSwA,uLit,uRb,uT;uniform vec3 uAdd;void main(){vec2 u=uUV.xy+vec2(vU.x,1.-vU.y)*uUV.zw;vec4 t=texture(uC,u);if(t.a<.01)discard;vec3 c=lin(t.rgb/max(t.a,.02));float lu=dot(c,vec3(.3,.59,.11));vec3 rb=rainbow(vU.x*.8+vU.y*.35-uT*.35);c=mix(c,c*.72+rb*(.10+lu*.9)*.62,uRb);float s=vU.x*1.6+vU.y*.5-uSw;c+=vec3(1.,.95,.82)*(.10+1.5*lu)*exp(-s*s*38.)*uSwA;c=c*uLit+uAdd*(.25+lu);o=vec4(c,1.)*t.a*uA;}`];
SH.ring=[VOBJ,`#version 300 es
${COMMON}
in vec2 vU;in vec3 vW;out vec4 o;uniform vec3 uCol;uniform float uA,uR0,uW,uT,uRb;void main(){vec2 p=(vU-.5)*2.;float r=length(p),an=atan(p.y,p.x);float n=vn(vec2(an*9.,uT*3.))*.35+.8;float g=exp(-sq((r-uR0)/uW))*n+exp(-sq((r-uR0)/(uW*.22)))*1.4;float tr=0.;vec3 c=mix(uCol,rainbow(an/TAU+uT*.1)*1.4,uRb);o=vec4(c*(g+tr)*uA*smoothstep(1.,.9,r),0.);}`];
SH.bolt=[`#version 300 es
in vec3 aB;in vec2 aS;uniform mat4 uVP;out vec2 vS;void main(){vS=aS;gl_Position=uVP*vec4(aB,1.);}`,`#version 300 es
precision highp float;in vec2 vS;out vec4 o;uniform vec3 uCol;uniform float uA;void main(){float d=abs(vS.x);float g=exp(-d*d*9.)*.55+exp(-d*d*160.)*3.2;o=vec4((uCol*g+vec3(1.)*exp(-d*d*260.)*1.6)*uA*vS.y,0.);}`];
// 粒子：位置全部由时间算出来，几千颗也不卡
SH.part=[`#version 300 es
${COMMON}
in vec2 aP;uniform mat4 uVP;uniform vec3 uO,uO2,uCam;uniform vec4 uP,uV;uniform float uAge,uLife,uSeed,uPx;uniform int uK,uTex;uniform vec3 uC1,uC2,uC3;uniform sampler2D uTg;out vec2 vP;out vec4 vC;flat out float vR;flat out float vK;
float H(float a){return h11(a*7.31+uSeed*13.7+float(gl_InstanceID)*1.618);}
void main(){float r1=H(1.),r2=H(2.),r3=H(3.),r4=H(4.),r5=H(5.),r6=H(6.);float id=float(gl_InstanceID);vec3 p=uO,vel=vec3(0,1,0);float sz=uP.x*(.4+1.2*r4*r4),k,al=1.;float th=r1*TAU,cz=r2*2.-1.;vec3 dir=vec3(sqrt(max(0.,1.-cz*cz))*vec2(cos(th),sin(th)),cz);float life=uLife*(.45+.75*r5),t=uAge;float ang=0.;vec2 st=vec2(1.);
 if(uK==0){ // 火花：从卡边炸开
  float q=r3*2.*(uO2.x+uO2.y);vec2 e=q<uO2.x?vec2(q-uO2.x*.5,uO2.y*.5):q<uO2.x+uO2.y?vec2(uO2.x*.5,q-uO2.x-uO2.y*.5):q<2.*uO2.x+uO2.y?vec2(q-1.5*uO2.x-uO2.y,-uO2.y*.5):vec2(-uO2.x*.5,q-2.*uO2.x-1.5*uO2.y);vec2 nd=normalize(e/vec2(uO2.x,uO2.y)+vec2(cos(th),sin(th))*.55);
  float sp=uP.y*(.15+r6*r6*1.25);float dr=uP.z;vec3 v=vec3(nd*sp,(r2-.35)*sp*.7);float f=(1.-exp(-dr*t))/dr;p=uO+vec3(e,0.)+v*f+vec3(0,-uP.w*t*t*.5,0);vel=v*exp(-dr*t)+vec3(0,-uP.w*t,0);k=t/life;al=k>1.?0.:pow(1.-k,1.3);sz*=(1.-.5*k);}
 else if(uK==1){ // 浮尘
  float T=t*(.4+.6*r3)+r1*20.;float cy=fract(T*.06+r2);p=uO+vec3((r3-.5)*uO2.x+.12*sin(T*.7+r4*9.),(cy-.5)*uO2.y,(r5-.5)*uO2.z);vel=vec3(0);al=smoothstep(0.,.15,cy)*smoothstep(1.,.8,cy)*(.35+.65*pow(s01(T*2.3+r6*9.),2.));k=.3;}
 else if(uK==2){ // 吸进中心
  float dl=r3*uLife*.62;float q=clamp((t-dl)/(uLife*.38),0.,1.);float e=q*q*q;float rad=uP.y*(.55+.75*r2)*(1.-e);float a2=th+uP.z*e*2.6;p=uO+vec3(cos(a2)*rad*.8,sin(a2)*rad*1.1,(r6-.5)*1.4*(1.-e));vel=normalize(uO-p+1e-4)*(1.+7.*q);al=smoothstep(0.,.12,q)*(1.-smoothstep(.93,1.,q))*step(dl,t);k=1.-q;sz*=.6+.7*q;}
 else if(uK==3){ // 金箔
  float dl=r5*uP.z;float tt=max(0.,t-dl);float sp=.45+.55*r3;p=uO+vec3((r1-.5)*uO2.x+.16*sin(tt*(1.4+r6*2.)+r4*9.),-tt*uP.y*sp-tt*tt*.02,(r2-.5)*uO2.z);k=tt/uLife;al=step(dl,t)*smoothstep(1.,.82,k);ang=r6*TAU+tt*(r3-.5)*5.;st=vec2(1.,cos(tt*(3.+r4*6.)+r2*9.)*.62);vel=vec3(0);}
 else if(uK==4){ // 聚成神器
  vec4 g=texelFetch(uTg,ivec2(gl_InstanceID%64,gl_InstanceID/64),0);float dl=r3*.34;float q=clamp((t/uLife-dl)/.62,0.,1.);float e=1.-pow(1.-q,3.);float a2=th+3.4*(1.-e);vec3 s=uO+vec3(cos(a2)*uP.y*(.4+r2),sin(a2)*uP.y*(.4+r2),(r6-.5)*uP.y);float ca=cos(uV.x),sa=sin(uV.x);vec3 l=(g.xyz)*uV.y;l=vec3(l.x*ca+l.z*sa,l.y,-l.x*sa+l.z*ca);p=mix(s,uO2+l,e);vel=vec3(0);al=smoothstep(0.,.10,t)*(1.-smoothstep(.93,1.08,t/uLife));k=1.-e;sz*=.8;}
 else if(uK==5){ // 五行
  float dl=r5*uP.z;float tt=max(0.,t-dl);k=tt/life;float s=(r1-.5)*2.;p=uO+vec3(s*uO2.x*.5,(r2-.5)*uO2.y,(r6-.4)*uO2.z);vec3 v=vec3(s*uV.x,uV.y*(.5+r3),uV.z*(r4-.3));p+=v*tt+vec3(sin(tt*4.+r4*9.)*uV.w,-uP.w*tt*tt*.5,0.);vel=v+vec3(0,-uP.w*tt,0);al=step(dl,t)*(k>1.?0.:smoothstep(0.,.10,k)*pow(1.-k,.8));ang=uTex==1?(r3-.5)*.5:uTex==2?atan(vel.x,-vel.y):r3*TAU+tt*(r2-.5)*7.;sz*=uTex==1?(1.-.6*k):1.;}
 else{ // 环形尘
  float sp=uP.y*(.55+.6*r3);float f=(1.-exp(-uP.z*t))/uP.z;p=uO+vec3(cos(th)*sp*f,sin(th)*sp*f*.32,sin(th)*sp*f*.8);vel=vec3(cos(th),0.,0.)*exp(-uP.z*t)*sp;k=t/life;al=k>1.?0.:pow(1.-k,1.5);}
 vec4 c=uVP*vec4(p,1.);vR=r6;vK=k;vP=(aP-.5)*2.;vec3 col=k<.35?mix(uC1,uC2,k/.35):mix(uC2,uC3,clamp((k-.35)/.65,0.,1.));vC=vec4(col,al);if(al<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec2 ax,ay;if(uK==0||uK==2||uK==6){vec4 c2=uVP*vec4(p-vel*uV.w,1.);vec2 d=(c.xy/c.w-c2.xy/c2.w)*vec2(uPx,1.);float L=length(d);vec2 n=L>1e-5?d/L:vec2(0,1);float ln=min(L*.5,.16)+sz*.5/c.w*2.;ay=n*ln;ax=vec2(-n.y,n.x)*sz*.5/c.w*2.;}
 else{float s2=sz/c.w;ax=vec2(cos(ang),sin(ang))*s2*st.x;ay=vec2(-sin(ang),cos(ang))*s2*st.y;}
 vec2 q=ax*vP.x+ay*vP.y;gl_Position=vec4(c.xy+vec2(q.x/uPx,q.y)*c.w,c.z,c.w);}`,`#version 300 es
${COMMON}
in vec2 vP;in vec4 vC;flat in float vR;flat in float vK;out vec4 o;uniform int uTex,uK;uniform float uA;
void main(){float r=length(vP);float a=vC.a*uA;vec3 c=vC.rgb;
 if(uTex==0){float g=exp(-r*r*5.)*1.0+exp(-r*r*40.)*2.2;g*=smoothstep(1.,.7,r);o=vec4(mix(c,vec3(1.,.97,.9),exp(-r*r*30.)*.7)*g*a,0.);}
 else if(uTex==1){vec2 p=vP;float y=p.y*.5+.5;float wob=sin(y*5.+vR*40.+vK*9.)*.17*y;float w=.56*(1.-pow(y,1.2))+.02;float d=abs(p.x-wob)/w;float m=smoothstep(1.,.3,d)*smoothstep(0.,.14,y)*smoothstep(1.,.84,y);float core=smoothstep(.8,.0,d)*smoothstep(.9,.05,y);o=vec4(mix(c,vec3(1.,.93,.62),core*.85)*m*a*(1.1+1.7*core),0.);}
 else if(uTex==2){vec2 p=vP;p.y-=.12;float d=length(p*vec2(1.35,1.)-vec2(0.,-.18))-.42*smoothstep(1.05,-.4,p.y);float m=smoothstep(.06,-.03,d);float rim=smoothstep(-.22,.0,d)*m;float hl=smoothstep(.16,.04,length(p-vec2(-.14,-.02)));o=vec4((c*(.18+rim*1.25)+vec3(1.)*hl*.9)*a*m,m*a*.35);}
 else if(uTex==3){vec2 p=vP;float w=.44*(1.-p.y*p.y);float m=smoothstep(.05,-.02,abs(p.x)-w)*step(abs(p.y),1.);float v=smoothstep(.05,.0,abs(p.x))*.5+smoothstep(.04,.0,abs(fract((p.y+abs(p.x)*.9)*3.)-.5)-.44)*.0;vec3 q=c*(.55+.5*vP.x)+vec3(1.,.85,.5)*v*.6;o=vec4(q*m*a,m*a);}
 else if(uTex==4){vec2 p=abs(vP);float s=exp(-p.x*p.y*90.)*exp(-r*r*3.2)+exp(-r*r*36.)*1.6;o=vec4((c*s+vec3(1.)*exp(-r*r*70.))*a*1.2,0.);}
 else if(uTex==5){vec2 p=vP*vec2(1.,1.+.5*vR);float an=atan(p.y,p.x)+vR*6.;float n=5.+floor(vR*2.99);float sg=TAU/n;float d=length(p)*cos(mod(an,sg)-sg*.5);float m=smoothstep(.62,.57,d);vec2 ld=vec2(cos(vR*17.),sin(vR*17.));float f=.34+.5*step(0.,dot(p,ld))+.34*step(.22,dot(p,vec2(-ld.y,ld.x)));o=vec4(c*f*m*a,m*a);}
 else{float f=.35+1.3*pow(c01(vK*30.+vR*20.),5.);float m=smoothstep(1.,.96,max(abs(vP.x),abs(vP.y)));o=vec4(c*f*m*a,m*a);}}`];
SH.coin=[`#version 300 es
${COMMON}
in vec3 aB;in vec3 aNn;uniform mat4 uVP;uniform vec3 uO,uO2;uniform float uAge,uSeed,uN,uS;uniform vec4 uP;uniform int uK;out vec3 vW,vN,vT;out vec2 vL;flat out float vF;
float H(float a){return h11(a*7.31+uSeed*13.7+float(gl_InstanceID)*1.618);}
void main(){float r1=H(1.),r2=H(2.),r3=H(3.),r4=H(4.),r5=H(5.),r6=H(6.);vec3 p;float t;float al=1.;
 if(uK==0){t=uAge;float a=r1*TAU;float sp=uP.x*(.45+.75*r2);vec3 v=vec3(cos(a)*sp*.62,uP.y*(.55+.6*r3),(r4-.42)*uP.x*.9);float f=(1.-exp(-.55*t))/.55;p=uO+vec3(cos(a),sin(a)*1.2,0.)*uO2.x+v*f+vec3(0.,-.5*uP.z*t*t,0.);}
 else{t=uAge-r5*uP.w;if(t<0.){gl_Position=vec4(2.,2.,2.,1.);return;}float z=mix(uO2.y,uO2.z,r4);p=uO+vec3((r1-.5)*uO2.x,-uP.y*t*(.75+.5*r3)-.5*uP.z*t*t,z);}
 float w=(3.+7.*r6)*(r2>.5?1.:-1.)*t+r1*9.;vec3 ax=normalize(vec3(r3-.5,r4-.5,(r5-.5)*.5)+1e-3);float c=cos(w),s=sin(w);vec3 b=aB*uS*(.8+.4*r2);mat3 M=mat3(c+ax.x*ax.x*(1.-c),ax.y*ax.x*(1.-c)+ax.z*s,ax.z*ax.x*(1.-c)-ax.y*s,ax.x*ax.y*(1.-c)-ax.z*s,c+ax.y*ax.y*(1.-c),ax.z*ax.y*(1.-c)+ax.x*s,ax.x*ax.z*(1.-c)+ax.y*s,ax.y*ax.z*(1.-c)-ax.x*s,c+ax.z*ax.z*(1.-c));
 vN=M*aNn;vT=M*vec3(1.,0.,0.);vL=aB.xy;vF=abs(aNn.z)>.5?sign(aNn.z):0.;vec3 w3=M*b+p;vW=w3;gl_Position=uVP*vec4(w3,1.);}`,`#version 300 es
${COMMON}
${ENV}
in vec3 vW,vN,vT;in vec2 vL;flat in float vF;out vec4 o;uniform sampler2D uC;uniform vec3 uCam;void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);vec3 B=vec3(1.,.62,.20);vec2 q=vec2(vF<0.?-vL.x:vL.x,vL.y);if(vF!=0.){vec2 u=q*.5*.985+.5;u.y=1.-u.y;vec3 nm=texture(uC,vec2((264.+u.x*256.)/1536.,(1168.+u.y*256.)/1424.)).rgb;vec2 nx=(nm.xy-.502)*2.;vec3 T=normalize(vT)*vF,Bt=cross(N,T);N=normalize(N+T*nx.x*1.1+Bt*nx.y*1.1);B=lin(texture(uC,vec2(u.x*256./1536.,(1168.+u.y*256.)/1424.)).rgb)*1.1+.05;}
 else{N=normalize(N+normalize(vT)*0.);}
 vec3 L=env(reflect(-V,N),.05);o=vec4(B*(.30+L*1.15),1.);}`];
SH.down=[VQ,`#version 300 es
precision highp float;in vec2 vU;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;uniform float uTh;vec3 s(vec2 d){return texture(uC,vU+d*uPx).rgb;}void main(){vec3 c=s(vec2(0))*.125+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;if(uTh>0.){if(any(isnan(c))||any(isinf(c)))c=vec3(0.);float l=max(c.r,max(c.g,c.b));c*=smoothstep(uTh*.7,uTh*1.9,l);c=min(c,vec3(12.));}o=vec4(c,1.);}`];
SH.up=[VQ,`#version 300 es
precision highp float;in vec2 vU;out vec4 o;uniform sampler2D uC;uniform vec2 uPx;uniform float uA;vec3 s(vec2 d){return texture(uC,vU+d*uPx).rgb;}void main(){vec3 c=s(vec2(0))*.25+(s(vec2(-1,0))+s(vec2(1,0))+s(vec2(0,-1))+s(vec2(0,1)))*.125+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.0625;o=vec4(c*uA,1.);}`];
SH.fin=[VQ,`#version 300 es
${COMMON}
in vec2 vU;out vec4 o;uniform sampler2D uC,uB;uniform vec2 uPx,uRes;uniform vec4 uW;uniform float uT,uBl,uCA,uVig,uExp,uHdr;
vec3 tm(vec3 x){x=max(x,0.);vec3 hi=.74+.26*(1.-exp(-(x-.74)/.52));return mix(x,hi,step(.74,x));}
void main(){vec2 u=vU;vec2 a=vec2(uRes.x/uRes.y,1.);if(uW.w>0.001){vec2 d=(u-uW.xy)*a;float r=length(d);float w=exp(-sq((r-uW.z)/.055))*uW.w;u-=normalize(d+1e-5)/a*w*.035;}
 vec3 c;if(uCA>.0005){vec2 d=(u-.5)*uCA;c=vec3(texture(uC,u+d).r,texture(uC,u).g,texture(uC,u-d).b);}else c=texture(uC,u).rgb;if(any(isnan(c)))c=vec3(0.);
 c+=texture(uB,u).rgb*uBl;c*=uExp;float v=length((vU-.5)*vec2(.92,1.05));c*=1.-uVig*smoothstep(.32,.86,v);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.05);c=tm(c);c=pow(c,vec3(1./2.2));c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*(1.6/255.);o=vec4(c,1.);}`];
const G={ok:false,w:1,h:1,q:1,view:[2,3],t:0,prog:{},tex:{},ready:{}};
function glStart(){
  gl=cv.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!gl)return false;
  const f1=gl.getExtension('EXT_color_buffer_float'),f2=gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_half_float_linear');G.aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  HDR=!!(f1||f2);FMT=HDR?gl.RGBA16F:gl.RGBA8;TYP=HDR?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;
  G.quad=gl.createVertexArray();gl.bindVertexArray(G.quad);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const nx=56,ny=64,gr=[],ix=[];for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++)gr.push(x/nx,y/ny);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=y*(nx+1)+x;ix.push(i,i+nx+1,i+1,i+1,i+nx+1,i+nx+2)}
  G.grid=gl.createVertexArray();gl.bindVertexArray(G.grid);const gb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,gb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(gr),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const gi=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gi);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);G.gridN=ix.length;
  // 金币：真的有厚度
  const cb=[],n=28,th=.075,V=(x,y,z,a,b,c)=>cb.push(x,y,z,a,b,c);for(let i=0;i<n;i++){const a=i/n*TAU,b2=(i+1)/n*TAU,c=Math.cos(a),s=Math.sin(a),c2=Math.cos(b2),s2=Math.sin(b2);V(0,0,th,0,0,1);V(c,s,th,0,0,1);V(c2,s2,th,0,0,1);V(0,0,-th,0,0,-1);V(c2,s2,-th,0,0,-1);V(c,s,-th,0,0,-1);V(c,s,th,c,s,0);V(c,s,-th,c,s,0);V(c2,s2,th,c2,s2,0);V(c2,s2,th,c2,s2,0);V(c,s,-th,c,s,0);V(c2,s2,-th,c2,s2,0)}
  G.coin=gl.createVertexArray();gl.bindVertexArray(G.coin);const ob=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,ob);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cb),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);G.coinN=cb.length/6;
  G.bolt=gl.createVertexArray();gl.bindVertexArray(G.bolt);G.boltB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.boltB);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
  for(const k in SH)G.prog[k]=mkProg(SH[k][0],SH[k][1],k);G.ok=true;return true}
function mkProg(v,f,k){const p=gl.createProgram(),sh=[];for(const [t,s] of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h);sh.push(h)}
  gl.bindAttribLocation(p,0,k==='coin'||k==='bolt'?'aB':'aP');if(k==='coin')gl.bindAttribLocation(p,1,'aNn');if(k==='bolt')gl.bindAttribLocation(p,1,'aS');gl.linkProgram(p);return{p,sh,k,u:null}}
function use(k){const P=G.prog[k];if(!P.u){if(!gl.getProgramParameter(P.p,gl.LINK_STATUS))throw new Error(k+': '+(gl.getShaderInfoLog(P.sh[0])||'')+(gl.getShaderInfoLog(P.sh[1])||'')+(gl.getProgramInfoLog(P.p)||''));P.u={};for(let i=0,n=gl.getProgramParameter(P.p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(P.p,i);P.u[a.name]=[gl.getUniformLocation(P.p,a.name),a.type]}}gl.useProgram(P.p);G.cur=P;return P}
function U(o){const u=G.cur.u;for(const k in o){const q=u[k];if(!q)continue;const v=o[k];switch(q[1]){case gl.FLOAT:gl.uniform1f(q[0],v);break;case gl.FLOAT_VEC2:gl.uniform2fv(q[0],v);break;case gl.FLOAT_VEC3:gl.uniform3fv(q[0],v);break;case gl.FLOAT_VEC4:gl.uniform4fv(q[0],v);break;case gl.FLOAT_MAT4:gl.uniformMatrix4fv(q[0],false,v);break;case gl.FLOAT_MAT3:gl.uniformMatrix3fv(q[0],false,v);break;case gl.INT:gl.uniform1i(q[0],v);break;default:break}}}
function T(name,unit,tex,arr){const q=G.cur.u[name];if(!q)return;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(arr?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,tex);gl.uniform1i(q[0],unit)}
// —— 矩阵 ——
const M4={mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
  persp(fy,as,n,f){const t=1/Math.tan(fy/2),o=new Float32Array(16);o[0]=t/as;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o},
  trs(x,y,z,rx,ry,rz,s){const a=Math.cos(rx),b=Math.sin(rx),c=Math.cos(ry),d=Math.sin(ry),e=Math.cos(rz),f=Math.sin(rz),o=new Float32Array(16);   // R = Ry * Rx * Rz
    o[0]=(c*e+d*b*f)*s;o[1]=a*f*s;o[2]=(-d*e+c*b*f)*s;o[4]=(-c*f+d*b*e)*s;o[5]=a*e*s;o[6]=(d*f+c*b*e)*s;o[8]=d*a*s;o[9]=-b*s;o[10]=c*a*s;o[12]=x;o[13]=y;o[14]=z;o[15]=1;return o},
  rot(m,s){return new Float32Array([m[0]/s,m[1]/s,m[2]/s,m[4]/s,m[5]/s,m[6]/s,m[8]/s,m[9]/s,m[10]/s])},
  inv(m,s){const k=1/(s*s),o=new Float32Array(16);for(let i=0;i<3;i++)for(let j=0;j<3;j++)o[i*4+j]=m[j*4+i]*k;for(let j=0;j<3;j++)o[12+j]=-(o[j]*m[12]+o[4+j]*m[13]+o[8+j]*m[14]);o[15]=1;return o}};
// —— 缓冲 ——
const mkT=(w,h,fmt,typ,lin=true)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,fmt,w,h,0,gl.RGBA,typ,null);const f=lin?gl.LINEAR:gl.NEAREST;for(const [a,b] of[[gl.TEXTURE_MIN_FILTER,f],[gl.TEXTURE_MAG_FILTER,f],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t};
function mkF(w,h,depth){const t=mkT(w,h,FMT,TYP),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);let d=null;if(depth){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE&&HDR){HDR=false;FMT=gl.RGBA8;TYP=gl.UNSIGNED_BYTE;gl.deleteTexture(t);gl.deleteFramebuffer(f);if(d)gl.deleteRenderbuffer(d);return mkF(w,h,depth)}return{t,f,d,w,h}}
function resize(){const W=innerWidth,H=innerHeight,dpr=Math.min(window.devicePixelRatio||1,2)*G.q,w=Math.max(2,Math.round(W*dpr)),h=Math.max(2,Math.round(H*dpr));G.W=W;G.H=H;
  const as=W/H;G.view[1]=Math.max(G.minH||2.72,(G.minW||1.36)/as);G.view[0]=G.view[1]*as;if(G.w===w&&G.h===h&&G.main)return;G.w=w;G.h=h;cv.width=w;cv.height=h;
  if(G.main){for(const f of[G.main,...G.bl]){gl.deleteTexture(f.t);gl.deleteFramebuffer(f.f);if(f.d)gl.deleteRenderbuffer(f.d)}}
  G.main=mkF(w,h,true);G.bl=[];let a=w,b=h;for(let i=0;i<6;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);G.bl.push(mkF(a,b))}}
// —— 贴图 ——
const loadImg=u=>new Promise((r,j)=>{let n=0;const go=()=>{const i=new Image();i.decoding='async';i.onload=()=>(i.decode?i.decode().catch(()=>{}):Promise.resolve()).then(()=>r(i));i.onerror=()=>{if(++n<5)setTimeout(go,300*n*n);else j(new Error('图片没载到 '+u))};i.src=u+(n?'?r='+n:'')};go()});
function tex2D(img,o={}){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!o.pre);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);if(o.mip){gl.generateMipmap(gl.TEXTURE_2D);if(G.aniso)gl.texParameterf(gl.TEXTURE_2D,G.aniso.TEXTURE_MAX_ANISOTROPY_EXT,4)}
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t}
// 卡面放进一叠贴图（10 层，最久没用的先换掉）
const CW=640,CHh=896,NW=320,NH=448,LAY=10,AT={at:{},use:new Array(LAY).fill(0),id:new Array(LAY).fill(null),wait:{},n:0};
function atInit(){const mk=(w,h)=>{const t=gl.createTexture(),lv=Math.floor(Math.log2(Math.max(w,h)))+1;gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,Math.min(lv,6),gl.RGBA8,w,h,LAY);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(G.aniso)gl.texParameterf(gl.TEXTURE_2D_ARRAY,G.aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);return t};
  AT.c=mk(CW,CHh);AT.nn=mk(NW,NH);const c=document.createElement('canvas');c.width=CW;c.height=CHh;AT.cx=c.getContext('2d',{willReadFrequently:false});const d=document.createElement('canvas');d.width=NW;d.height=NH;AT.nx=d.getContext('2d')}
const RAW={};   // 已下载的卡图
const raw=id=>RAW[id]||(RAW[id]=loadImg('a/'+(id==='back'?'back':'c-'+id)+'.webp').catch(e=>{delete RAW[id];throw e}));
function layer(id){const l=AT.at[id];if(l!=null){AT.use[l]=++AT.n;return l}return -1}
async function need(id){if(AT.at[id]!=null){AT.use[AT.at[id]]=++AT.n;return AT.at[id]}if(AT.wait[id])return AT.wait[id];return AT.wait[id]=(async()=>{const im=await raw(id);let l=0,m=1e18;for(let i=0;i<LAY;i++)if(AT.id[i]!=='back'&&!(AT.pin&&AT.pin.has(AT.id[i]))&&AT.use[i]<m){m=AT.use[i];l=i}
  if(AT.id[l])delete AT.at[AT.id[l]];AT.cx.drawImage(im,0,0,CW,CHh,0,0,CW,CHh);AT.nx.drawImage(im,648,0,NW,NH,0,0,NW,NH);gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D_ARRAY,AT.c);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,l,CW,CHh,1,gl.RGBA,gl.UNSIGNED_BYTE,AT.cx.canvas);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);gl.bindTexture(gl.TEXTURE_2D_ARRAY,AT.nn);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,l,NW,NH,1,gl.RGBA,gl.UNSIGNED_BYTE,AT.nx.canvas);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  AT.at[id]=l;AT.id[l]=id;AT.use[l]=++AT.n;delete AT.wait[id];return l})().catch(e=>{delete AT.wait[id];throw e})}
// ===== 场景：所有东西的位置都放在 S 里，每一帧照着画 =====
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const S={t:0,ts:1,cam:{yaw:0,pit:0,zoom:1,x:0,y:0,kick:0,shake:0,sx:0,sy:0,roll:0},
  st:{dark:0,ray:0,rayC:[1,.75,.3],rb:0,box:[0,.0,1,0],focus:1.5,acc:[1,.6,.2],spot:1,spin:0},pack:null,cards:[],art:null,spr:[],num:null,rings:[],em:[],coins:[],bolts:[],wave:null,ca:0,exp:1,bl:.85,vig:.55,key:[1,.8,.5,0],tilt:[0,0],tiltT:[0,0]};
const RAR=['N','R','SR','SSR','UR'],RC=[[.75,.78,.85],[.22,.52,1.],[.62,.25,1.],[1.,.66,.18],[1.,.72,.34]];
const newCard=o=>Object.assign({id:null,q:0,alt:0,x:0,y:0,z:0,rx:0,ry:0,rz:0,s:1,face:0,foil:0,dim:1,lit:.96,sweep:-3,swA:0,crack:0,crC:[1,.7,.25],burn:0,a:1,glow:0,glowC:null,rb:0,line:0,part:1,gk:7,sh:.5,vis:true,tk:1},o);   // face：0 正面 1 背面
// —— 时间轴：一段演出 = 一串「第几秒做什么」 ——
const TLS=[];
function timeline(o={}){const L=[];let sorted=false;const tl={t:0,sp:1,dead:false,clock:null,L,
  at(t,f,fx){L.push({a:t,b:t,f,fx:!!fx});sorted=false;return tl},                                   // fx=true：一次性的特效，跳过时不补放
  tw(t,d,f,e){L.push({a:t,b:t+Math.max(d,1e-4),f,e:e||EZ.out,tw:true});sorted=false;return tl},
  to(t,d,ob,p,e){let a=null;return tl.tw(t,d,k=>{if(!a){a={};for(const q in p)a[q]=ob[q]}for(const q in p)ob[q]=a[q]+(p[q]-a[q])*k},e)},
  kill(){tl.dead=true},
  sort(){if(!sorted){L.sort((x,y)=>x.a-y.a);sorted=true}},
  seek(to){tl.sort();for(const q of L){if(q.done||q.a>to)continue;if(q.tw){if(q.b<=to){q.f(q.e(1),1);q.done=true}}else{q.done=true;if(!q.fx)q.f()}}tl.t=to},
  step(dt){tl.sort();if(tl.clock)tl.t=Math.max(tl.t,tl.clock());else tl.t+=dt;let live=false;for(const q of L.slice()){if(q.done)continue;if(tl.t<q.a){live=true;continue}if(q.tw){const k=clamp((tl.t-q.a)/(q.b-q.a));q.f(q.e(k),k);if(k>=1)q.done=true;else live=true}else{q.done=true;q.f()}if(tl.dead)return}
    if(!live&&!o.keep){tl.dead=true;if(tl.end)tl.end()}}};TLS.push(tl);return tl}
const tween=(d,f,e,end)=>{const t=timeline().tw(0,d,f,e);t.end=end;return t};
const to=(o,d,p,e,end)=>{const a={};for(const k in p)a[k]=o[k];return tween(d,k=>{for(const q in p)o[q]=a[q]+(p[q]-a[q])*k},e,end)};
const wait=s=>new Promise(r=>timeline().at(s,r));
// —— 特效入口 ——
const COLP={gold:[[1,.93,.70],[1,.62,.16],[.75,.20,.02]],blue:[[.85,.95,1],[.25,.55,1],[.05,.12,.6]],vio:[[.95,.85,1],[.62,.28,1],[.2,.04,.6]],white:[[1,1,1],[.85,.88,1],[.3,.35,.5]],fire:[[1,.86,.45],[1,.38,.06],[.6,.05,.01]],water:[[.8,.96,1],[.22,.66,1],[.03,.2,.7]],wood:[[.85,1,.6],[.25,.8,.3],[.05,.35,.12]],metal:[[1,1,.95],[1,.85,.5],[.6,.4,.15]],earth:[[1,.8,.5],[.72,.42,.18],[.25,.12,.04]]};
function emit(o){const e=Object.assign({k:0,tex:0,n:200,t0:S.t,life:1.2,o:[0,0,0],o2:[1,1.4,0],P:[.02,2.2,2.4,.8],V:[0,0,0,.016],c:COLP.gold,front:false,a:1,seed:Math.random()*100},o);e.n=Math.round(e.n*(G.q<.8?.6:1));e.end=o.end||e.t0+e.life*1.45+((e.k===3||e.k===5)?e.P[2]:0);S.em.push(e);return e}
function coin(o){const e=Object.assign({k:0,n:60,t0:S.t,o:[0,0,0],o2:[.5,-1.6,-.2],P:[1.2,3.2,4.2,2.2],s:.075,front:false,life:3,seed:Math.random()*100},o);e.n=Math.round(e.n*(G.q<.8?.6:1));e.end=e.t0+e.life+(e.k?e.P[3]:0);S.coins.push(e);return e}
function ring(o){const r=Object.assign({x:0,y:0,z:-.05,s:4,t0:S.t,d:.7,c:[1,.75,.35],a:1,w:.05,rb:0,back:true},o);S.rings.push(r);return r}
function wave(x,y,a=1,sp=1.5){if(calm)return;const p=proj(x,y,0);S.wave={x:p[0]/G.W,y:1-p[1]/G.H,a,t0:G.t,sp}}
function shake(a){if(!calm)S.cam.shake=Math.max(S.cam.shake,a)}
function kick(a){if(!calm)S.cam.kick=a}
function bolt(x0,y0,x1,y1,o={}){S.bolts.push(Object.assign({x0,y0,x1,y1,z:o.z||.05,t0:G.t,d:.34,c:[.6,.35,1],w:.05,seed:Math.random()*99,br:3,n:0},o))}
function boltGeo(b,out){const k=clamp((G.t-b.t0)/b.d);const fr=Math.floor((G.t-b.t0)*26);let sd=b.seed*13.1+fr*7.7;const rn=()=>{sd=(sd*16807+11.13)%2147483647;return (Math.sin(sd*12.9898)*43758.5453)%1};const A=(1-k*k)*(fr%3===1?.55:1);
  const line=(x0,y0,x1,y1,w,a,dep)=>{const n=14,P=[];const dx=x1-x0,dy=y1-y0,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;let off=0;for(let i=0;i<=n;i++){const t=i/n;off=off*.55+rn()*L*.085;const e=Math.sin(t*PI)*.9+.1;P.push([x0+dx*t+nx*off*e,y0+dy*t+ny*off*e])}
    for(let i=0;i<n;i++){const p=P[i],q=P[i+1],d=Math.hypot(q[0]-p[0],q[1]-p[1])||1,ux=-(q[1]-p[1])/d*w,uy=(q[0]-p[0])/d*w,V=(a2,s)=>out.push(a2[0]+ux*s,a2[1]+uy*s,b.z,s,a);V(p,-1);V(p,1);V(q,-1);V(q,-1);V(p,1);V(q,1)}
    if(dep>0)for(let j=0;j<b.br;j++){const i=2+Math.floor(Math.abs(rn())*(n-5)),p=P[i],an=Math.atan2(dy,dx)+rn()*1.1,l=L*(.16+.2*Math.abs(rn()));line(p[0],p[1],p[0]+Math.cos(an)*l,p[1]+Math.sin(an)*l,w*.5,a*.6,0)}};line(b.x0,b.y0,b.x1,b.y1,b.w,A,1)}
// —— 镜头 ——
const D0=5;
function camera(dt){const c=S.cam;c.kick*=Math.exp(-dt*7);if(c.shake>.0005){c.shake*=Math.exp(-dt*6.5);const t=G.t*38;c.sx=Math.sin(t*1.13)*Math.cos(t*.71+1)*c.shake;c.sy=Math.sin(t*.93+2)*Math.cos(t*1.31)*c.shake;c.roll=Math.sin(t*.77+4)*c.shake*.25}else{c.sx=c.sy=c.roll=0}
  const az=1-1/c.zoom,ox=c.x+(c.ax||0)*az,oy=c.y+(c.ay||0)*az;                // 推近时，以主角那张卡为中心
  const d=D0/c.zoom*(1-c.kick),cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pit),sp=Math.sin(c.pit),ex=ox+sy*cp*d+c.sx,ey=oy+sp*d+c.sy,ez=cy*cp*d,tx=ox+c.sx,ty=oy+c.sy;
  let fx=tx-ex,fy=ty-ey,fz=-ez;const fl=Math.hypot(fx,fy,fz);fx/=fl;fy/=fl;fz/=fl;const ux0=Math.sin(c.roll),uy0=Math.cos(c.roll);let rx=fy*0-fz*uy0,ry=fz*ux0-fx*0,rz=fx*uy0-fy*ux0;const rl=Math.hypot(rx,ry,rz);rx/=rl;ry/=rl;rz/=rl;const ux=ry*fz-rz*fy,uy=rz*fx-rx*fz,uz=rx*fy-ry*fx;
  const V=new Float32Array([rx,ux,-fx,0,ry,uy,-fy,0,rz,uz,-fz,0,-(rx*ex+ry*ey+rz*ez),-(ux*ex+uy*ey+uz*ez),fx*ex+fy*ey+fz*ez,1]);const fov=2*Math.atan(G.view[1]/2/D0);G.pj=1/Math.tan(fov/2);G.eye=[ex,ey,ez];G.VP=M4.mul(M4.persp(fov,G.W/G.H,.3,40),V)}
const proj=(x,y,z=0)=>{const m=G.VP,w=m[3]*x+m[7]*y+m[11]*z+m[15];return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5)*G.W,(1-((m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5+.5))*G.H]};
const unproj=(px,py)=>[(px/G.W-.5)*G.view[0],(.5-py/G.H)*G.view[1]];   // 屏幕 → z=0 平面（镜头不动时）
// —— 画 ——
const quad=()=>{gl.bindVertexArray(G.quad);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
const RY=M4.trs(0,0,0,0,PI,0,1),IDZ=z=>M4.trs(0,0,z,0,0,0,1);
function drawCard(c){if(!c.vis||c.a<=.003)return;const M=M4.trs(c.x,c.y,c.z,c.rx,c.ry+(c.face?PI:0),c.rz,c.s);const nz=[M[8]/c.s,M[9]/c.s,M[10]/c.s],e=G.eye,fr=(nz[0]*(e[0]-c.x)+nz[1]*(e[1]-c.y)+nz[2]*(e[2]-c.z))>0;const id=fr?c.id:'back';let l=layer(id);
  if(c.sh>0){use('slab');U({uVP:G.VP,uM:M4.trs(c.x+.02*c.s,c.y-.05*c.s,c.z-.02,0,c.ry*.6,c.rz,c.s),uQ:[1.5,1.9,0,0],uCol:[0,0,0],uA:c.sh*c.a,uSoft:.25,uTop:9});quad()}
  if(c.glow>.002||c.line>.002){use('glow');const x=1.0+2*1.1,y=1.4+2*1.1;U({uVP:G.VP,uM:M4.trs(c.x,c.y,c.z-.015,c.rx,c.ry,c.rz,c.s),uQ:[x,y,0,0],uExt:[x,y],uCol:c.glowC||RC[c.q],uA:c.glow*c.a,uT:G.t,uRb:c.rb,uK:c.gk,uLine:c.line,uPart:c.part});quad()}
  if(c.tk){use('slab');for(let i=3;i>=0;i--){U({uVP:G.VP,uM:M4.mul(M,IDZ((fr?-1:1)*(.0036*i+.001))),uQ:[1,1.4,0,0],uCol:i%3?[.42*c.dim,.30*c.dim,.14*c.dim]:[.10*c.dim,.08*c.dim,.06*c.dim],uA:c.a,uSoft:0,uTop:9});quad()}}
  if(l<0)l=layer('back');if(l<0)return;const M2=fr?M:M4.mul(M,RY);use('card');T('uC',0,AT.c,true);T('uN',1,AT.nn,true);
  U({uVP:G.VP,uM:M2,uQ:[1,1.4,0,0],uR:M4.rot(M2,c.s),uCam:G.eye,uL:l,uT:G.t,uFoil:fr?c.foil:.0,uAlt:fr?c.alt:0,uDim:c.dim,uSweep:c.sweep,uSwA:c.swA,uCrack:c.crack,uCrC:c.crC,uBurn:c.burn,uTop:9,uA:c.a,uLit:c.lit,uTint:[1,1,1],uTilt:[c.ry+S.tilt[0]*.3,c.rx+S.tilt[1]*.3],uKey:[S.key[0],S.key[1],S.key[2],S.key[3]]});quad()}
function drawPack(p){if(!p||!p.vis)return;const M=M4.trs(p.x,p.y,p.z,p.rx,p.ry,p.rz,p.s);use('slab');U({uVP:G.VP,uM:M4.trs(p.x+.03,p.y-.09,p.z-.3,0,p.ry*.5,p.rz,p.s*1.02),uQ:[1.62,2.38,0,0],uCol:[0,0,0],uA:.62,uSoft:.27,uTop:9});quad();gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
  use('pack');const t=G.tex['p-'+p.ser];if(!t){gl.disable(gl.DEPTH_TEST);return}T('uC',0,t);U({uVP:G.VP,uM:M,uTear:p.tear,uDir:p.dir,uOpen:p.open,uT:G.t,uSq:p.sq,uCam:G.eye,uLeakC:p.leakC,uLeak:p.leak,uA:1,uHint:p.hint,uLit:p.lit,uKey:S.key});gl.bindVertexArray(G.grid);
  U({uPart:0});gl.drawElements(gl.TRIANGLES,G.gridN,gl.UNSIGNED_SHORT,0);if(p.tear>.004){U({uPart:2});gl.drawElements(gl.TRIANGLES,G.gridN,gl.UNSIGNED_SHORT,0)}gl.depthMask(false);
  if(p.leak>.002){use('leak');U({uVP:G.VP,uM:M4.mul(M,M4.trs(0,(.5-.1005)*1.857,-.01,0,0,0,1)),uQ:[1.62,1.5,0,.75],uCol:p.leakC,uTear:p.tear,uDir:p.dir,uT:G.t,uA:p.leak,uRb:p.leakRb});quad();use('pack');gl.bindVertexArray(G.grid)}
  gl.depthMask(true);if(p.strip!==false){const f=p.fly;if(f){const M3=M4.trs(p.x+f.x,p.y+f.y,p.z+f.z,p.rx+f.rx,p.ry+f.ry,p.rz+f.rz,p.s);U({uM:M3})}U({uPart:1,uA:p.stA==null?1:p.stA});gl.drawElements(gl.TRIANGLES,G.gridN,gl.UNSIGNED_SHORT,0)}
  gl.disable(gl.DEPTH_TEST);gl.depthMask(false)}
function drawEm(fr){for(const e of S.em){if(!!e.front!==fr)continue;const age=S.t-e.t0;if(age<0)continue;use('part');if(e.tg)T('uTg',2,e.tg);U({uVP:G.VP,uO:e.o,uO2:e.o2,uCam:G.eye,uP:[e.P[0]*G.pj,e.P[1],e.P[2],e.P[3]],uV:typeof e.V==='function'?e.V():e.V,uAge:age,uLife:e.life,uSeed:e.seed,uPx:G.W/G.H,uK:e.k,uTex:e.tex,uC1:e.c[0],uC2:e.c[1],uC3:e.c[2],uA:typeof e.a==='function'?e.a(age):e.a});gl.bindVertexArray(G.quad);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,e.n)}}
function drawCoins(fr){let on=false;for(const e of S.coins){if(!!e.front!==fr)continue;const age=S.t-e.t0;if(age<0)continue;if(!on){on=true;gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);use('coin');T('uC',0,G.tex.ui);U({uVP:G.VP,uCam:G.eye,uKey:S.key})}U({uO:e.o,uO2:e.o2,uAge:age,uSeed:e.seed,uP:e.P,uK:e.k,uS:e.s});gl.bindVertexArray(G.coin);gl.drawArraysInstanced(gl.TRIANGLES,0,G.coinN,e.n)}if(on){gl.disable(gl.DEPTH_TEST);gl.depthMask(false)}}
const UV={shenhua:[0,0,768,439],chuanshuo:[768,0,768,439],shenbao:[0,440,768,439],shishi:[768,440,768,439]},uvn=q=>[q[0]/1536,q[1]/1424,q[2]/1536,q[3]/1424];
function drawSpr(q){if(q.a<=.003)return;use('spr');T('uC',0,G.tex.ui);const u=UV[q.k],h=q.w*u[3]/u[2];U({uVP:G.VP,uM:M4.trs(q.x,q.y,q.z||0,q.rx||0,q.ry||0,q.rz||0,q.s),uQ:[q.w,h,0,0],uUV:uvn(u),uA:q.a,uSw:q.sw==null?-9:q.sw,uSwA:q.swA==null?1:q.swA,uLit:q.lit||1.05,uRb:q.rb||0,uT:G.t,uAdd:q.add||[0,0,0]});quad()}
function drawNum(n){if(!n||n.a<=.003)return;use('spr');T('uC',0,G.tex.ui);const t=n.txt,h=n.h*(n.s||1),cw=h*128/284,ad=c=>c===','?.46:c==='+'?.92:.80;let W=0;for(const c of t)W+=ad(c)*cw;let x=n.x-W/2;let i=0;for(const c of t){const k='0123456789,+'.indexOf(c),w=ad(c)*cw,b=n.bump?n.bump(i):0;U({uVP:G.VP,uM:M4.trs(x+w/2,n.y+b,.02,0,0,0,1),uQ:[cw,h,0,0],uUV:uvn([k*128,880,128,284]),uA:n.a,uSw:n.sw==null?-9:n.sw-(x-n.x)/W*1.2,uSwA:1,uLit:n.lit||1.05,uRb:0,uT:G.t,uAdd:[0,0,0]});quad();x+=w;i++}}
function drawArt(a){if(!a||a.a<=.003||!G.tex['a-'+a.ser])return;const M=M4.trs(a.x,a.y,a.z,a.rx,a.ry,a.rz,a.s);const h=.155;use('art');T('uC',0,G.tex['a-'+a.ser]);
  // 包住它的方块投到屏幕上，再画这个范围
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<8;i++){const l=[i&1?.5:-.5,i&2?.5:-.5,i&4?h:-h],w=[0,1,2].map(r=>M[r]*l[0]+M[4+r]*l[1]+M[8+r]*l[2]+M[12+r]);const e=G.eye,k=(a.z+.0-e[2])/(w[2]-e[2]||1e-3),X=e[0]+(w[0]-e[0])*k,Y=e[1]+(w[1]-e[1])*k;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y)}
  U({uVP:G.VP,uM:M4.trs((x0+x1)/2,(y0+y1)/2,a.z,0,0,0,1),uQ:[x1-x0,y1-y0,0,0],uI:M4.inv(M,a.s),uR:M4.rot(M,a.s),uCam:G.eye,uCol:a.c||[1,.7,.3],uA:a.a,uT:G.t,uLit:a.lit==null?.9:a.lit,uGold:a.gold||0,uH:h,uKey:S.key});quad()}
function drawRings(bk){for(const r of S.rings){if(!!r.back!==bk)continue;const k=clamp((S.t-r.t0)/r.d);if(k>=1||k<0)continue;use('ring');U({uVP:G.VP,uM:M4.trs(r.x,r.y,r.z,0,0,0,1),uQ:[r.s,r.s,0,0],uCol:r.c,uA:r.a*Math.pow(1-k,1.6),uR0:.06+.86*EZ.out(k),uW:r.w*(1-.4*k),uT:G.t,uRb:r.rb});quad()}}
function render(dt){camera(dt);gl.bindFramebuffer(gl.FRAMEBUFFER,G.main.f);gl.viewport(0,0,G.w,G.h);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);const s=S.st;
  use('bg');T('uS',0,G.tex.stage||G.blank);U({uView:G.view,uT:G.t,uDark:s.dark,uRay:s.ray,uRayT:S.t,uSpin:s.spin,uSpot:s.spot,uAcc:s.acc,uRayC:s.rayC,uBox:s.box,uRb:s.rb,uFocus:s.focus});quad();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  drawRings(true);drawCoins(false);drawEm(false);
  const C=S.cards.slice().sort((a,b)=>(a.o||0)-(b.o||0)||a.z-b.z);if(S.fan)for(const p of S.fan)drawPack(p);if(S.pack&&S.pack.behind)drawPack(S.pack);for(const c of C)drawCard(c);if(S.pack&&!S.pack.behind)drawPack(S.pack);
  if(S.bolts.length){const o=[];S.bolts=S.bolts.filter(b=>G.t-b.t0<b.d);for(const b of S.bolts){o.length=0;boltGeo(b,o);use('bolt');U({uVP:G.VP,uCol:b.c,uA:b.a||1});gl.bindVertexArray(G.bolt);gl.bindBuffer(gl.ARRAY_BUFFER,G.boltB);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(o),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,o.length/5)}}
  drawArt(S.art);drawRings(false);for(const q of S.spr)drawSpr(q);drawNum(S.num);drawCoins(true);drawEm(true);
  // 光晕
  gl.disable(gl.BLEND);gl.bindVertexArray(G.quad);let src=G.main;use('down');G.bl.forEach((b,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,b.f);gl.viewport(0,0,b.w,b.h);T('uC',0,src.t);U({uPx:[.5/b.w,.5/b.h],uTh:i?0:.72});gl.drawArrays(gl.TRIANGLE_STRIP,0,4);src=b});
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);use('up');const wA=[.9,.85,.8,.75,.7];for(let i=G.bl.length-1;i>0;i--){const b=G.bl[i],d=G.bl[i-1];gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);T('uC',0,b.t);U({uPx:[1/b.w,1/b.h],uA:wA[i-1]});gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,G.w,G.h);use('fin');T('uC',0,G.main.t);T('uB',1,G.bl[0].t);let w=[0,0,0,0];if(S.wave){const k=(G.t-S.wave.t0);if(k>1)S.wave=null;else w=[S.wave.x,S.wave.y,.2+k*S.wave.sp,S.wave.a*Math.pow(1-k,1.5)*.6]}
  U({uRes:[G.w,G.h],uPx:[1/G.w,1/G.h],uW:w,uT:G.t,uBl:S.bl*.26,uCA:S.ca,uVig:S.vig,uExp:S.exp,uHdr:HDR?1:0});gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
// —— 主循环 ——
let last=0,slowN=0,fastN=0;const HOOK=[];
function frame(now){requestAnimationFrame(frame);if(document.hidden)return;let dt=(now-last)/1000;last=now;if(dt<=0)return;if(dt>.25)dt=.016;const raw=dt;dt=Math.min(dt,.05);tick(dt);render(dt);
  if(raw>.0275){if(++slowN>40&&G.q>.56){G.q=Math.max(.55,G.q*.84);slowN=0;resize()}}else slowN=Math.max(0,slowN-.6)}
function tick(dt){G.t+=dt;for(const t of TLS.slice())if(!t.dead)t.step(dt*(t.sp||1));for(let i=TLS.length-1;i>=0;i--)if(TLS[i].dead)TLS.splice(i,1);S.t+=dt*S.ts;S.ca*=Math.exp(-dt*6);if(S.key[3]>0)S.key[3]*=Math.exp(-dt*2.6);
  for(let i=0;i<2;i++)S.tilt[i]+=(S.tiltT[i]-S.tilt[i])*(1-Math.exp(-dt*9));S.st.spin+=dt*.018;S.em=S.em.filter(e=>S.t<e.end);S.coins=S.coins.filter(e=>S.t<e.end);S.rings=S.rings.filter(r=>S.t<r.t0+r.d);for(const f of HOOK)f(dt)}
// ===== 声音：原型的整套音色原样保留，再加撕铝箔、搓卡和整段的大奖配乐 =====
const MASTER=.5,BPM=140;
class Snd{
  constructor(c,o){
    this.c=c;o=o||{};
    this.master=c.createGain();this.master.gain.value=MASTER;
    const sat=c.createWaveShaper();sat.curve=this._tanh(1.5);sat.oversample='2x';                                                   // 一点饱和，声音更厚
    const cp=c.createDynamicsCompressor();cp.threshold.value=-12;cp.knee.value=8;cp.ratio.value=3;cp.attack.value=.006;cp.release.value=.2;
    const lim=c.createDynamicsCompressor();lim.threshold.value=-3;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.001;lim.release.value=.08;  // 限幅，防止破音
    const out=c.createGain();out.gain.value=.9;
    this.master.connect(sat);sat.connect(cp);cp.connect(lim);lim.connect(out);out.connect(c.destination);
    this.bus=c.createGain();this.bus.connect(this.master);       // 开卡场景
    this.ui=c.createGain();this.ui.connect(this.master);         // 界面
    this.fan=c.createGain();this.fan.connect(this.bus);          // 庆祝段，可以单独掐掉
    this.rev=c.createConvolver();this.rev.buffer=o.ir||this._ir(3.1,2.1);
    this.revG=c.createGain();this.revG.gain.value=.55;this.rev.connect(this.revG);this.revG.connect(this.master);
    this.nb=o.nb||this._noise(2);this._dest=null;this._wet=null;
    if(o.raw){this.master.disconnect();this.master.gain.value=1;this.master.connect(c.destination)}   // 离线渲染用：不过饱和、压缩和限幅，播放时再过一次真的
  }
  get t(){return this.c.currentTime}
  _tanh(k){const n=1024,a=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;a[i]=Math.tanh(k*x)/Math.tanh(k)}return a}
  _ir(sec,decay){const c=this.c,n=Math.floor(c.sampleRate*sec),b=c.createBuffer(2,n,c.sampleRate),at=c.sampleRate*.01;
    for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,decay)*(i<at?i/at:1)}return b}
  _noise(sec){const c=this.c,n=Math.floor(c.sampleRate*sec),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return b}
  _out(node,o,wet){node.connect((o&&o.dest)||this._dest||this.bus);const w=wet==null?(o&&o.wet)||0:wet;if(w>0){const g=this.c.createGain();g.gain.value=w;node.connect(g);g.connect(this._wet||this.rev)}}
  /* —— 基础发声 —— */
  tone(o){
    const c=this.c,t=o.t==null?this.t:o.t,f=o.f||440,dur=o.dur||.3,g=o.g==null?.3:o.g,a=o.a==null?.005:o.a;
    const os=c.createOscillator(),v=c.createGain();os.type=o.type||'sine';os.frequency.setValueAtTime(f,t);
    if(o.f1)os.frequency.exponentialRampToValueAtTime(Math.max(1,o.f1),t+(o.slide||dur));
    if(o.det)os.detune.value=o.det;
    v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+a);v.gain.exponentialRampToValueAtTime(.0001,t+Math.max(dur,a+.01));
    os.connect(v);this._out(v,o);os.start(t);os.stop(t+dur+.06);
  }
  noise(o){
    const c=this.c,t=o.t==null?this.t:o.t,dur=o.dur||.3,g=o.g==null?.3:o.g,a=o.a==null?.005:o.a;
    const s=c.createBufferSource();s.buffer=this.nb;s.loop=true;
    const fl=c.createBiquadFilter();fl.type=o.type||'bandpass';fl.frequency.setValueAtTime(o.f||1000,t);if(o.f1)fl.frequency.exponentialRampToValueAtTime(o.f1,t+dur);fl.Q.value=o.q||.8;
    const v=c.createGain();v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+a);v.gain.exponentialRampToValueAtTime(.0001,t+Math.max(dur,a+.01));
    s.connect(fl);fl.connect(v);this._out(v,o);s.start(t,Math.random()*1.5);s.stop(t+dur+.06);
  }
  /* 一组锯齿波过低通：stack 是弦乐 / 铜管的底子 */
  stack(o){
    const c=this.c,t=o.t==null?this.t:o.t,dur=o.dur||.5,g=o.g==null?.12:o.g,cut=o.cut||[2600,700],at=o.a==null?.008:o.a,det=o.det||[-9,8];
    const fl=c.createBiquadFilter();fl.type='lowpass';fl.Q.value=o.q||.8;fl.frequency.setValueAtTime(cut[0],t);
    if(cut.length===3){fl.frequency.exponentialRampToValueAtTime(cut[1],t+Math.min(.24,dur*.3));fl.frequency.exponentialRampToValueAtTime(cut[2],t+dur)}else fl.frequency.exponentialRampToValueAtTime(cut[1],t+dur);
    const v=c.createGain();v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+at);
    if(o.hold){v.gain.setTargetAtTime(g*.65,t+at,.25);v.gain.setTargetAtTime(.0001,t+dur*.55,dur*.16)}else v.gain.exponentialRampToValueAtTime(.0001,t+dur);
    const pre=c.createGain();pre.gain.value=1/(o.notes.length*1.3);
    let head=pre;if(o.grit){const ws=c.createWaveShaper();ws.curve=this._tanh(o.grit);pre.connect(ws);head=ws}
    head.connect(fl);fl.connect(v);this._out(v,o,o.wet==null?.3:o.wet);
    for(const f of o.notes)for(const d of det){const os=c.createOscillator();os.type='sawtooth';os.frequency.value=f;os.detune.value=d;os.connect(pre);os.start(t);os.stop(t+dur+(o.hold?.6:.06))}
  }
  bell(o){const t=o.t==null?this.t:o.t,f=o.f||880,g=o.g==null?.1:o.g,dur=o.dur||1.2,wet=o.wet==null?.45:o.wet;
    for(const p of [[1,1,1],[2.01,.5,.7],[2.76,.32,.45],[4.07,.16,.3]]){if(f*p[0]>15000)continue;this.tone({t,f:f*p[0],g:g*p[1],dur:dur*p[2],a:.002,wet,dest:o.dest})}}
  /* —— 打击乐 —— */
  taiko(o){o=o||{};const t=o.t==null?this.t:o.t,g=o.g==null?.6:o.g,f=o.f||78;
    this.tone({t,f:f*2.1,f1:f,slide:.07,dur:o.dur||.55,g,a:.002,wet:.25,dest:o.dest});
    this.tone({t,type:'triangle',f:f*4,f1:f*1.6,slide:.05,dur:.14,g:g*.5,a:.001,wet:.2,dest:o.dest});
    this.noise({t,type:'lowpass',f:1600,f1:220,dur:.22,g:g*.55,a:.001,wet:.35,dest:o.dest});
    this.noise({t,type:'bandpass',q:1.2,f:3200,dur:.02,g:g*.3,a:.0008,dest:o.dest})}
  snare(o){const t=o.t==null?this.t:o.t,g=o.g==null?.2:o.g;
    this.noise({t,type:'bandpass',q:.9,f:1900,dur:.13,g,a:.001,wet:o.wet==null?.2:o.wet});this.noise({t,type:'highpass',f:4800,dur:.08,g:g*.5,a:.001});
    this.tone({t,type:'triangle',f:215,f1:170,slide:.05,dur:.09,g:g*.55,a:.001})}
  tok(o){o=o||{};const t=o.t==null?this.t:o.t,f=o.f||1900,g=o.g==null?.2:o.g;             // 木头 / 机械的一声"嗒"
    this.noise({t,type:'bandpass',q:9,f,dur:.035,g:g*2.2,a:.0008,dest:o.dest,wet:o.wet||0});this.noise({t,type:'bandpass',q:6,f:f*.52,dur:.03,g,a:.0008,dest:o.dest})}
  shaker(o){this.noise({t:o.t,type:'highpass',f:6500,dur:.045,g:o.g,a:.004})}
  crash(o){o=o||{};const t=o.t==null?this.t:o.t,g=o.g==null?.15:o.g,dur=o.dur||2;
    this.noise({t,type:'highpass',f:5200,dur,g,a:.002,wet:.45});this.noise({t,type:'bandpass',q:.7,f:9000,dur:dur*.7,g:g*.6,a:.002,wet:.3})}
  stac(o){this.stack({t:o.t,notes:[o.f,o.f*2],dur:o.dur||.13,g:o.g,cut:[2600,700],det:[-9,8],wet:.3})}                  // 弦乐顿弓
  braam(o){o=o||{};const f=o.f||73.42;this.stack({t:o.t,notes:[f,f*1.498,f*2],dur:o.dur||1.4,g:o.g==null?.25:o.g,cut:[160,o.open||1700,420],det:[-12,0,11],grit:3,hold:true,a:.04,wet:.45,q:1.2})}   // 低音铜管的"嗡"
  swell(o){this.stack({t:o.t,notes:o.notes,dur:o.dur||2,g:o.g==null?.12:o.g,cut:o.cut||[400,3200,900],det:[-8,8],hold:true,a:.03,wet:o.wet==null?.5:o.wet,q:.7})}             // 和弦涌上来
  choir(o){
    const c=this.c,t=o.t==null?this.t:o.t,notes=o.notes,dur=o.dur||3,g=o.g==null?.1:o.g;
    const v=c.createGain();v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+.5);v.gain.setTargetAtTime(.0001,t+dur*.6,dur*.15);this._out(v,o,.7);
    const pre=c.createGain();pre.gain.value=1/(notes.length*1.1);
    for(const b of [[800,6,1],[1150,7,.6],[2900,8,.25]]){const fl=c.createBiquadFilter();fl.type='bandpass';fl.frequency.value=b[0];fl.Q.value=b[1];const bg=c.createGain();bg.gain.value=b[2]*3;pre.connect(fl);fl.connect(bg);bg.connect(v)}
    for(const f of notes)for(const d of [-11,0,12]){const os=c.createOscillator();os.type='sawtooth';os.frequency.value=f;os.detune.value=d;
      const vib=c.createOscillator(),vg=c.createGain();vib.frequency.value=5.2;vg.gain.value=f*.006;vib.connect(vg);vg.connect(os.frequency);
      os.connect(pre);os.start(t);vib.start(t);os.stop(t+dur+.6);vib.stop(t+dur+.6)}
  }
  crowd(o){                                                                                // 人群的欢呼：三段带通噪声，各自起伏
    const c=this.c,t=o.t==null?this.t:o.t,dur=o.dur||2.4,g=o.g==null?.1:o.g,s=c.createBufferSource();s.buffer=this.nb;s.loop=true;
    const v=c.createGain();v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+.3);v.gain.setTargetAtTime(g*.55,t+.35,.6);v.gain.setTargetAtTime(.0001,t+dur*.6,dur*.15);
    for(const b of [[900,1.2,1],[1900,1.4,.8],[3300,1.6,.45]]){const fl=c.createBiquadFilter();fl.type='bandpass';fl.frequency.value=b[0];fl.Q.value=b[1];const bg=c.createGain();bg.gain.value=b[2];
      const l=c.createOscillator(),lg=c.createGain();l.frequency.value=R(3,7);lg.gain.value=b[2]*.35;l.connect(lg);lg.connect(bg.gain);l.start(t);l.stop(t+dur+.5);s.connect(fl);fl.connect(bg);bg.connect(v)}
    this._out(v,o,.4);s.start(t,Math.random());s.stop(t+dur+.5)}
  thunder(o){o=o||{};const t=o.t==null?this.t:o.t,g=o.g==null?.5:o.g;this.noise({t,type:'highpass',f:1800,dur:.14,g:g*.8,a:.001,wet:.5});
    for(let i=0;i<4;i++)this.noise({t:t+.05+i*R(.12,.28),type:'lowpass',f:R(180,420),dur:R(.5,1.1),g:g*R(.5,.9),a:.02,wet:.5});
    this.tone({t,f:62,f1:30,slide:1,dur:1.5,g:g*.7,a:.01})}
  whoosh(o){o=o||{};const t=o.t==null?this.t:o.t,dur=o.dur||.4,up=o.up!==false,g=o.g==null?.22:o.g;
    this.noise({t,type:'bandpass',q:1.1,f:up?260:3600,f1:up?4200:240,dur,g,a:dur*(up?.7:.15),wet:o.wet==null?.2:o.wet,dest:o.dest})}
  heart(o){o=o||{};const t=o.t==null?this.t:o.t,g=o.g==null?.5:o.g;
    for(const dt of [0,.15]){this.tone({t:t+dt,f:95,f1:48,slide:.1,dur:.2,g:g*(dt?.75:1),a:.004});this.tone({t:t+dt,type:'triangle',f:190,f1:90,slide:.08,dur:.12,g:g*.38,a:.003})}}
  /* —— 箔纸和卡片：尽量像真的东西在动 —— */
  rustle(o){o=o||{};const t=o.t==null?this.t:o.t,n=o.n||9,g=o.g==null?.12:o.g;let tt=0;
    for(let i=0;i<n;i++){this.noise({t:t+tt,type:'bandpass',q:1.4,f:R(2600,7200),dur:R(.012,.035),g:g*R(.4,1),a:.001,wet:.08});tt+=R(.006,.03)}}
  pickup(){const t=this.t;this.rustle({t,n:12,g:.1});this.whoosh({t,dur:.5,up:true,g:.12,wet:.3});this.taiko({t:t+.02,g:.32,f:60,dur:.5})}
  tearStart(){if(this._tr)return;const c=this.c,t=this.t,s=c.createBufferSource();s.buffer=this.nb;s.loop=true;
    const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=1500;const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=3000;bp.Q.value=1.1;
    const v=c.createGain();v.gain.value=.0001;s.connect(hp);hp.connect(bp);bp.connect(v);this._out(v,null,.12);s.start(t,Math.random());this._tr={s,bp,v}}
  tearTo(p,sp){const k=this._tr;if(!k)return;const t=this.t;k.bp.frequency.setTargetAtTime(2600+3800*p,t,.03);
    k.v.gain.cancelScheduledValues(t);k.v.gain.setTargetAtTime(Math.min(.36,.06+sp*.5),t,.015);k.v.gain.setTargetAtTime(.0001,t+.08,.05);          // 手停，声音就停
    if(Math.random()<.55)this.noise({t,type:'bandpass',q:2,f:R(3000,8000),dur:R(.01,.03),g:.06+.1*sp,a:.0008})}
  tearEnd(){const k=this._tr;if(!k)return;this._tr=null;const t=this.t;k.v.gain.cancelScheduledValues(t);k.v.gain.setTargetAtTime(.0001,t,.03);k.s.stop(t+.3)}
  rip(){const t=this.t;this.noise({t,type:'bandpass',q:1,f:2800,f1:7000,dur:.16,g:.3,a:.004,wet:.2});this.rustle({t:t+.05,n:8,g:.08});this.taiko({t,g:.3,f:70,dur:.3})}
  slideOut(){const t=this.t;this.noise({t,type:'bandpass',q:1.6,f:1100,f1:3600,dur:.55,g:.17,a:.14,wet:.25});this.rustle({t:t+.06,n:6,g:.05});
    this.swell({t,notes:[293.66,440,587.33],dur:1.2,g:.05,cut:[500,2400,800]})}
  packDrop(){const t=this.t;this.noise({t,type:'bandpass',q:1,f:900,f1:180,dur:.45,g:.14,a:.05,wet:.2});this.rustle({t:t+.02,n:5,g:.05})}
  land(){const t=this.t;this.taiko({t,g:.42,f:62,dur:.5});this.noise({t,type:'lowpass',f:500,dur:.2,g:.12,a:.005,wet:.3})}
  /* —— 弦乐颤音垫：从拿起卡包一直垫到翻卡，稀有度每升一级就升高、变亮 —— */
  bedOn(){if(this._bed)return;const c=this.c,t=this.t,fl=c.createBiquadFilter(),tr=c.createGain(),v=c.createGain(),pre=c.createGain();
    fl.type='lowpass';fl.frequency.value=1100;fl.Q.value=.7;tr.gain.value=.72;pre.gain.value=.11;v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(.045,t+1.2);
    const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=10.5;lg.gain.value=.28;lfo.connect(lg);lg.connect(tr.gain);lfo.start(t);
    const os=[];for(const f of [73.42,146.83,220,293.66,349.23])for(const d of [-9,8]){const o=c.createOscillator();o.type='sawtooth';o.frequency.value=f;o.detune.value=d;o.connect(pre);o.start(t);os.push({o,f})}
    pre.connect(fl);fl.connect(tr);tr.connect(v);this._out(v,null,.5);this._bed={v,fl,os,lfo}}
  bedTo(lv,tr){const b=this._bed;if(!b)return;const t=this.t,k=Math.pow(2,(tr||0)/12);b.os.forEach(x=>x.o.frequency.setTargetAtTime(x.f*k,t,.06));
    b.v.gain.cancelScheduledValues(t);b.v.gain.setTargetAtTime(.045+.02*lv,t,.12);b.fl.frequency.setTargetAtTime(1100+520*lv,t,.12)}
  bedOff(d){d=d||.4;const b=this._bed;if(!b)return;this._bed=null;const t=this.t;b.v.gain.cancelScheduledValues(t);b.v.gain.setTargetAtTime(.0001,t,d/4);b.os.forEach(x=>{try{x.o.stop(t+d+.4)}catch(e){}});try{b.lfo.stop(t+d+.4)}catch(e){}}
  /* —— 节拍：十六分音符的步进器，按音频时钟提前排程 —— */
  grooveOn(o){if(this._gv)return;const g=this._gv={lv:(o&&o.lv)||0,tr:0,step:0,sp:60/BPM/4};g.t0=this.t+.05;g.next=g.t0;g.id=setInterval(()=>this._gvTick(),40);this._gvTick()}
  _gvTick(){const g=this._gv;if(!g)return;const now=this.c.currentTime;
    if(g.next<now-.25){const k=Math.ceil((now-g.next)/g.sp);g.next+=k*g.sp;g.step+=k}        // 页面被挂起后追上来，不补发
    while(g.next<now+.14){this._gvStep(g.step,g.next,g);g.step++;g.next+=g.sp}}
  _gvStep(i,t,g){const s=i%16,lv=g.lv,root=73.42*Math.pow(2,g.tr/12),P=[0,0,0,0,3,0,0,7];
    if(s===0)this.taiko({t,g:.42+.05*lv});
    if(lv>=2&&s===8)this.taiko({t,g:.34+.04*lv,f:92});
    if(lv>=3&&(s===6||s===14))this.taiko({t,g:.26,f:120,dur:.3});
    if(s%2===0)this.tok({t,f:s%4===0?2100:1700,g:.035+.008*lv});                            // 滴答
    if(lv>=1&&s%2===0)this.stac({t:t+R(0,.005),f:root*2*Math.pow(2,P[s>>1]/12),g:(.07+.018*lv)*R(.85,1.1)});   // 顿弓的八分音符
    if(lv>=2)this.shaker({t,g:(s%2?.018:.03)+.004*lv});
    if(lv>=4&&s%4===2)this.stac({t,f:root*4*Math.pow(2,P[s>>1]/12),g:.05})}
  grooveLv(lv,tr){const g=this._gv;if(!g)return;g.lv=lv;if(tr!=null)g.tr=tr}
  grooveOff(){const g=this._gv;if(!g)return;clearInterval(g.id);this._gv=null}
  /* 滚奏蓄力：越打越密，最后留一口气 */
  build(o){o=o||{};const c=this.c,t=o.t==null?this.t:o.t,beats=o.beats||4,sp=60/BPM,T=beats*sp;let tt=0;
    /* 最后一口气：滚奏、混响和垫底的弦乐在重音前约 0.2 秒开始收，留出一个八分音符的空，重音才显得响 */
    const bg=c.createGain(),bw=c.createGain();bg.connect(this.bus);bw.connect(this.rev);
    for(const n of [bg,bw]){n.gain.setValueAtTime(1,t);n.gain.setValueAtTime(1,t+T-.21);n.gain.exponentialRampToValueAtTime(.02,t+T-.085)}
    if(this._bed){const b=this._bed;b.v.gain.cancelScheduledValues(t+T-.26);b.v.gain.setTargetAtTime(.0001,t+T-.26,.035)}
    this._dest=bg;this._wet=bw;try{
    while(tt<T-.1){const k=tt/T,div=k<.5?2:k<.78?4:8;this.snare({t:t+tt+R(0,.006),g:(.07+.2*k*k)*R(.82,1.1),wet:.2});tt+=sp/div}          // 力度和时间都带一点人手的误差
    for(let b=0;b<beats;b++){this.taiko({t:t+b*sp,g:.4+.25*b/beats});if(b>=beats/2)this.taiko({t:t+(b+.5)*sp,g:.3+.2*b/beats,f:100})}
    this.noise({t,type:'bandpass',q:2,f:300,f1:8000,dur:T-.06,g:.2,a:(T-.06)*.97,wet:.3});
    this.tone({t,type:'sawtooth',f:73.4,f1:293.7,slide:T-.06,dur:T-.05,g:.05,a:(T-.06)*.95,wet:.2});
    }finally{this._dest=null;this._wet=null}
    return T}
  /* —— 五行的声音：属性揭晓那一下；重音里也带一层。比鼓点晚三十毫秒起，不和鼓的那一下抢 —— */
  elem(o){o=o||{};const t=(o.t==null?this.t:o.t)+.03,k=o.k,g=(o.g==null?1:o.g)*({'木':1.4,'水':1.26,'火':1.6,'土':1.4}[o.k]||1),d=o.dest;
    if(k==='火'){                                                                            // 一口气窜起来的火，后面跟着噼啪
      this.noise({t,type:'bandpass',q:.8,f:320,f1:3200,dur:.6,g:.5*g,a:.22,wet:.25,dest:d});this.noise({t,type:'bandpass',q:.6,f:900,f1:500,dur:.75,g:.3*g,a:.05,wet:.2,dest:d});
      this.tone({t,f:130,f1:60,slide:.3,dur:.45,g:.22*g,a:.01,dest:d});
      for(let i=0;i<14;i++)this.noise({t:t+.05+R(0,.8),type:'bandpass',q:3,f:R(1600,5200),dur:R(.008,.022),g:R(.12,.3)*g,a:.0008,dest:d})}
    else if(k==='水'){                                                                       // 一滴落进水里，水花散开，几个小泡冒上来
      this.tone({t,f:420,f1:980,slide:.07,dur:.12,g:.34*g,a:.003,wet:.5,dest:d});this.tone({t:t+.09,f:620,f1:1320,slide:.05,dur:.09,g:.2*g,a:.003,wet:.5,dest:d});
      this.noise({t:t+.01,type:'bandpass',q:.9,f:5200,f1:1400,dur:.45,g:.34*g,a:.01,wet:.45,dest:d});this.noise({t,type:'bandpass',q:.7,f:1100,f1:500,dur:.5,g:.26*g,a:.02,wet:.3,dest:d});
      for(let i=0;i<6;i++){const f=R(700,1600);this.tone({t:t+.16+R(0,.55),f,f1:f*R(1.5,2.1),slide:.04,dur:.06,g:R(.04,.09)*g,a:.003,wet:.5,dest:d})}}
    else if(k==='木'){                                                                       // 木头敲两下，一阵叶子
      this.tok({t,f:900,g:.5*g,wet:.2,dest:d});this.tone({t,type:'triangle',f:392,f1:370,slide:.1,dur:.18,g:.4*g,a:.002,wet:.3,dest:d});
      this.tok({t:t+.12,f:1180,g:.4*g,wet:.2,dest:d});this.tone({t:t+.12,type:'triangle',f:523.25,f1:500,slide:.1,dur:.16,g:.3*g,a:.002,wet:.3,dest:d});
      let tt=.04;for(let i=0;i<26;i++){this.noise({t:t+tt,type:'bandpass',q:1.4,f:R(2600,7200),dur:R(.012,.035),g:.22*g*R(.4,1),a:.001,wet:.08,dest:d});tt+=R(.006,.03)}
      this.noise({t:t+.05,type:'bandpass',q:.8,f:3600,f1:6200,dur:.6,g:.1*g,a:.25,wet:.3,dest:d})}
    else if(k==='金'){                                                                       // 金属的一声"铮"
      for(const p of [[1,1],[2.76,.6],[5.4,.4],[8.93,.25]])this.tone({t,f:Math.min(13500,1174.66*p[0]),g:.15*p[1]*g,dur:1.5/Math.sqrt(p[0]),a:.001,wet:.5,dest:d});
      this.noise({t,type:'highpass',f:6000,dur:.24,g:.26*g,a:.001,wet:.4,dest:d});this.noise({t,type:'bandpass',q:6,f:3200,f1:7800,dur:.3,g:.2*g,a:.02,wet:.4,dest:d});
      this.tone({t,type:'triangle',f:587.33,f1:540,slide:.1,dur:.14,g:.24*g,a:.001,dest:d})}
    else if(k==='土'){                                                                       // 一块石头砸在地上，碎石滚开
      this.taiko({t,g:.45*g,f:62,dur:.6,dest:d});this.noise({t,type:'bandpass',q:1,f:760,f1:340,dur:.55,g:1.1*g,a:.001,wet:.2,dest:d});this.tok({t,f:460,g:.5*g,dest:d});this.tok({t:t+.03,f:330,g:.4*g,dest:d});
      this.noise({t,type:'bandpass',q:.7,f:480,f1:240,dur:.9,g:.4*g,a:.03,wet:.3,dest:d});
      for(let i=0;i<14;i++)this.noise({t:t+.07+R(0,.65),type:'bandpass',q:3,f:R(420,1700),dur:R(.08,.2),g:R(.2,.5)*g,a:.001,wet:.15,dest:d})}}
  /* 卡面露出来的那一下，叠在鼓和铜管上面的一层。量过：原来这一下的能量几乎全在 300Hz 以下，手机的小喇叭放不出来。
     所以这一层全做在 300Hz 以上：炸开的一口噪声（"啪——"），一下实心的"咚"，铜管齐奏的一下，一声出鞘似的"铮"，后面拖一串星星点点。级别越高越满；普通只有前两样，而且轻 */
  impact(t,lv){const k=lv/4,D=146.83,m=[.4,.62,1.13,1.38,1.41][lv];
    this.noise({t,type:'bandpass',q:.7,f:1900,f1:1100,dur:.5+.4*k,g:.95*m,a:.0008,wet:.2});this.noise({t,type:'highpass',f:4800,dur:.6+.6*k,g:.42*m,a:.0008,wet:.3});
    this.tone({t,type:'triangle',f:460,f1:180,slide:.09,dur:.5,g:.75*m,a:.001});this.stack({t,notes:[110,220,330],dur:.45,g:.7*m,cut:[2600,420],det:[-6,6],wet:.15,a:.002});
    if(!lv)return;
    this.stack({t,notes:[D,D*1.498,D*2,D*3],dur:.5+.4*k,g:.62*m,cut:[5600,1200],det:[-9,0,9],wet:.3,a:.004,hold:true});
    this.noise({t,type:'bandpass',q:2.4,f:2600,f1:9800,dur:.5+.3*k,g:.3*m,a:.012,wet:.5});
    for(const p of [[1,1],[1.5,.62],[2.76,.44],[4.1,.28]])this.tone({t:t+.004,f:2349.32*p[0],g:.11*m*p[1],dur:(1.2+1.2*k)/Math.sqrt(p[0]),a:.002,wet:.6});
    if(lv>=2){const n=[0,0,7,12,18][lv],sc=[1,1.122,1.26,1.498,1.682,2];
      for(let i=0;i<n;i++)this.bell({t:t+.14+i*R(.05,.1),f:2349.32*sc[(Math.random()*6)|0]*(Math.random()<.35?2:1),g:R(.02,.045),dur:R(.6,1.3),wet:.6})}}
  /* 卡翻过来带起的一阵风：往上扫一百毫秒，重音前留一个空 */
  flipW(o){o=o||{};const t=o.t==null?this.t:o.t,lv=o.lv|0;
    this.noise({t,type:'bandpass',q:1.3,f:600,f1:5200+lv*500,dur:.105,g:.15+.04*lv,a:.078,wet:.08});this.noise({t,type:'highpass',f:4200,dur:.1,g:.05+.016*lv,a:.08})}
  /* —— 三次揭晓 —— */
  statHit(o){o=o||{};const t=o.t==null?this.t:o.t,i=o.i||0,n=[293.66,349.23,440][i]||440;     // D、F、A 一步步叠成小三和弦，悬着不解决
    this.taiko({t,g:.62+.1*i});this.snare({t,g:.12,wet:.3});this.stack({t,notes:[n,n*2],dur:.5,g:.16,cut:[3000,800],wet:.4});this.bell({t:t+.02,f:n*4,g:.04,dur:1,wet:.6})}
  suspense(o){o=o||{};const t=o.t==null?this.t:o.t,dur=o.dur||.8,k=Math.pow(2,(o.step||0)*2/12);
    this.noise({t,type:'bandpass',q:5,f:900*k,f1:1500*k,dur,g:.05,a:dur*.9,wet:.4});this.heart({t,g:.3});this.heart({t:t+dur*.5,g:.34})}
  upgrade(o){o=o||{};const t=o.t==null?this.t:o.t,step=o.step||1,f=73.42*Math.pow(2,step*2/12);
    this.whoosh({t,dur:.18,up:true,g:.2});this.taiko({t:t+.02,g:.8+.08*step});this.crash({t:t+.02,g:.1+.03*step,dur:1.2});
    this.braam({t:t+.02,f,g:.16+.035*step,dur:.9});this.swell({t:t+.02,notes:[f*2,f*3,f*4],dur:.8,g:.1+.02*step,cut:[600,4600,1000]});
    this.bell({t:t+.05,f:f*8,g:.06,dur:1.1});this.bell({t:t+.12,f:f*12,g:.045,dur:1})}
  settle(o){o=o||{};const t=o.t==null?this.t:o.t;this.taiko({t,g:.34,f:66,dur:.4});this.stac({t,f:146.83,g:.08,dur:.3})}
  /* 落地：lv 是稀有度的序号。普通卡不庆祝；SR 以上才有鼓点和大和弦 */
  reveal(o){o=o||{};const t=o.t==null?this.t:o.t,lv=o.lv|0,D=146.83,sp=60/BPM/4,bar=sp*16;
    const rg=this.c.createGain(),rw=this.c.createGain();rg.gain.value=[.8,1,.62,.72,1.06][lv]||1;rg.connect(this.fan);rw.connect(this.rev);(this._fw=this._fw||[]).push(rw);this._dest=rg;this._wet=rw;try{
      this.impact(t,lv);if(o.el)this.elem({t:t+.09,k:o.el,g:.6+lv*.06});
      if(lv===0){this.taiko({t,g:.62});this.stac({t,f:D,g:.12,dur:.35});this.stac({t,f:D*1.5,g:.07,dur:.35});return}
      if(lv===1){this.taiko({t,g:.78});this.crash({t,g:.1,dur:1.1});this.swell({t,notes:[D,D*1.498,D*2,D*2.52],dur:1.5,g:.15});this.bell({t:t+.04,f:D*8,g:.07});this.bell({t:t+.14,f:D*12,g:.05});return}
      const bars=lv===2?1:lv===3?2:4,prog=[[1,1.26,1.498],[.749,.944,1.122],[.841,1,1.26],[.667,.841,1]];          // D → A → Bm → G
      this.taiko({t,g:.82});this.taiko({t,g:.56,f:55,dur:.9});this.crash({t,g:.2+.05*lv,dur:2.2+lv*.3});this.braam({t,f:D/2,g:.2+.05*lv,dur:1.6});
      this.tone({t,f:82,f1:26,slide:1.3,dur:1.7,g:.4,a:.005});
      this.thunder({t:t+.02,g:lv>=3?.35:.22});if(lv>=3)this.crowd({t:t+.1,dur:bars*bar+1.6,g:.07+.03*(lv-3)})
      if(lv>=4){this.choir({t:t+.1,notes:[D*2,D*2.52,D*3,D*4],dur:bars*bar+2.6,g:.12});const t2=t+sp*8;this.taiko({t:t2,g:1});this.taiko({t:t2,g:.7,f:55,dur:.9});this.crash({t:t2,g:.3,dur:2.6});this.thunder({t:t2+.02,g:.35})}   // 神话的第二下
      for(let b=0;b<bars;b++){const tb=t+b*bar,ch=prog[b%4],r=D*ch[0];
        this.swell({t:tb,notes:[r/2,r,D*ch[1],D*ch[2],r*2],dur:bar*1.05,g:.16+.03*lv,cut:[500,5200+lv*600,1400]});
        if(b>0)this.crash({t:tb,g:.12,dur:1.6});
        for(let s=0;s<16;s++){const ts=tb+s*sp;
          if((b>0||s>0)&&(s===0||s===6||s===8||s===12))this.taiko({t:ts,g:.5+(s===0?.2:0)});
          if(s===10||s===14||s===15)this.taiko({t:ts,g:.3,f:118,dur:.28});
          this.shaker({t:ts,g:s%2?.02:.035});
          if(s%2===0)this.stac({t:ts,f:r*(s%8===6?1.498:1)*2,g:.09+.015*lv});
          if(lv>=3&&s%4===0)this.bell({t:ts,f:D*4*ch[(s>>2)%3]*(b%2?2:1),g:.045,dur:1.2})}}
      const te=t+bars*bar;                                                                // 收尾的大和弦
      this.taiko({t:te,g:.9});this.crash({t:te,g:.2,dur:2.6});this.swell({t:te,notes:[D/2,D,D*1.498,D*2,D*2.52,D*3,D*4],dur:3,g:.22+.03*lv,cut:[500,6500,1000]});
      for(let i=0,n=lv>=4?12:lv>=3?8:5;i<n;i++)this.bell({t:te+.05+i*.07,f:D*4*[1,1.26,1.498,2][i%4]*(i>3?2:1)*(i>7?2:1),g:.07,dur:1.7});
    }finally{this._dest=null;this._wet=null}}
  /* 提前把这一级的庆祝段在后台渲染成一段录音（撕包的空档里做）。重音那一刻只按一下播放：和画面同一帧，那一帧也不用再搭几百个发声节点 */
  prep(lv,el){const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;this._pre=null;if(!OC)return;
    try{const sr=this.c.sampleRate,bar=60/BPM*4,len=lv===0?2.8:lv===1?3.8:(lv===2?1:lv===3?2:4)*bar+5.4;
      const oc=new OC(2,Math.ceil(sr*len),sr),s=new Snd(oc,{raw:true,ir:this.rev.buffer,nb:this.nb}),job={lv,el,buf:null};this._pre=job;
      s.reveal({lv,el,t:0});
      const done=b=>{job.buf=b},pr=oc.startRendering();if(pr&&pr.then)pr.then(done,()=>{});else oc.oncomplete=e=>done(e.renderedBuffer);
    }catch(e){this._pre=null}}
  hit(lv,el){const j=this._pre;this._pre=null;
    if(j&&j.lv===lv&&j.el===el&&j.buf){try{const s=this.c.createBufferSource();s.buffer=j.buf;s.connect(this.fan);s.start();return}catch(e){}}
    this.reveal({lv,el})}                                                                     // 录音没备好（太快跳过、浏览器不支持）就照旧现搭
  /* 掐掉还在响的庆祝段（再开一包、回大厅时用） */
  cut(d){const t=this.t,old=this.fan;old.gain.cancelScheduledValues(t);old.gain.setTargetAtTime(.0001,t,(d||.12)/3);this.fan=this.c.createGain();this.fan.connect(this.bus);
    if(this._fw){for(const n of this._fw)n.gain.setTargetAtTime(.0001,t,(d||.12)/3);this._fw=[]}}
  duck(){const t=this.t;this.bus.gain.cancelScheduledValues(t);this.bus.gain.setTargetAtTime(.0001,t,.015);this.bus.gain.setTargetAtTime(1,t+.1,.02)}
  /* —— 界面 —— */
  tap(){const t=this.t;this.tok({t,f:2000,g:.09,dest:this.ui});this.tone({t,f:190,f1:120,slide:.04,dur:.06,g:.08,a:.002,dest:this.ui})}
  tick(o){o=o||{};this.tok({f:(o.f||1200)*1.4,g:(o.g==null?.07:o.g)*1.3,dest:this.ui})}
  coinTick(o){const t=this.t,f=o.f,g=o.g==null?.05:o.g;this.tone({t,f,dur:.05,g,a:.001,dest:this.ui});this.tone({t,f:f*2.76,dur:.03,g:g*.5,a:.001,dest:this.ui})}
  swish(){this.whoosh({dur:.2,up:true,g:.08,wet:0,dest:this.ui});this.tok({f:1500,g:.05,dest:this.ui})}
  deny(){const t=this.t;for(const d of [0,.12])this.tone({t:t+d,f:120,f1:90,slide:.06,dur:.09,g:.22,a:.003,dest:this.ui})}
  slideStart(){if(this._sl)return;const c=this.c,t=this.t,s=c.createBufferSource();s.buffer=this.nb;s.loop=true;                    // 带音高的气流声，跟着滑块往上
    const bp=c.createBiquadFilter();bp.type='bandpass';bp.Q.value=7;bp.frequency.value=380;const v=c.createGain();v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(.12,t+.05);
    s.connect(bp);bp.connect(v);v.connect(this.ui);s.start(t,Math.random());this._sl={s,bp,v}}
  slideTo(p){const k=this._sl;if(!k)return;const t=this.t;k.bp.frequency.setTargetAtTime(380*Math.pow(2,p*2.6),t,.02);k.v.gain.setTargetAtTime(.12+.2*p,t,.03)}
  slideEnd(){const k=this._sl;if(!k)return;this._sl=null;const t=this.t;k.v.gain.setTargetAtTime(.0001,t,.03);k.s.stop(t+.25)}
  ding(o){o=o||{};const t=o.t==null?this.t:o.t;
    if(o.good!==false){this.bell({t,f:1318.5,g:.13,dur:1.4});this.bell({t:t+.08,f:1661.2,g:.11,dur:1.4});this.bell({t:t+.16,f:1975.5,g:.12,dur:1.7});this.crash({t,g:.05,dur:.8})}
    else{this.stac({t,f:146.83,g:.1,dur:.4});this.stac({t:t+.02,f:174.61,g:.07,dur:.4})}}
  coins(o){o=o||{};const t=o.t==null?this.t:o.t,n=o.n||8;for(let i=0;i<n;i++){const tt=t+i*.05+R(0,.02),f=R(2500,3300);this.tone({t:tt,f,dur:.2,g:.06,a:.001,wet:.25});this.tone({t:tt,f:f*1.5,dur:.13,g:.035,a:.001});this.noise({t:tt,type:'highpass',f:7000,dur:.012,g:.03,a:.0008})}}
  kaching(o){o=o||{};const t=o.t==null?this.t:o.t;this.tok({t,f:2600,g:.12});this.bell({t:t+.02,f:987.8,g:.13,dur:.9,wet:.3});this.bell({t:t+.11,f:1318.5,g:.15,dur:1.3,wet:.3});this.coins({t:t+.05,n:11});this.taiko({t,g:.3,f:70,dur:.3})}
  vault(o){o=o||{};const t=o.t==null?this.t:o.t;this.taiko({t,g:.5,f:58,dur:.5});this.noise({t,type:'lowpass',f:700,dur:.22,g:.25,a:.002});this.swell({t:t+.03,notes:[293.66,440,587.33],dur:1.1,g:.08,wet:.6,cut:[400,2600,700]})}
}
/* 浏览器规定：声音必须由一次点按来开启 */
const audio={ctx:null,s:null,on:true,kick:0,
  unlock(){
    this.kick=performance.now();
    if(this.ctx){if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});return}
    try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      this.ctx=new AC({latencyHint:'interactive'});this.s=new Snd(this.ctx);this.s.master.gain.value=this.on?MASTER:0;
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
      this.ctx.resume().catch(()=>{});
    }catch(e){this.ctx=null;this.s=null}
  },
  set(on){this.on=on;if(this.s)this.s.master.gain.setTargetAtTime(on?MASTER:0,this.ctx.currentTime,.02)},
  live(){return !!(this.s&&this.on&&this.ctx.state==='running')}
};
/* 声音还没被放行时不排队（否则放行那一刻会一起响）；刚点过屏幕的半秒内例外，那是正在放行 */
const sfx=new Proxy({},{get:(_,name)=>function(){const s=audio.s;if(!s||!audio.on)return;if(audio.ctx.state!=='running'&&performance.now()-audio.kick>500)return;try{return s[name].apply(s,arguments)}catch(e){}}});
['pointerdown','pointerup','touchend','click','keydown'].forEach(ev=>window.addEventListener(ev,()=>audio.unlock(),{capture:true,passive:true}));

/* ---------- 触感：安卓用震动接口；iPhone 用系统开关控件自带的触感 ---------- */
let hapOn=true,hapLab=null;
function haptic(p){
  if(!hapOn)return;
  if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;
  try{
    if(navigator.vibrate){navigator.vibrate(p||10);return}
    if(!hapLab){hapLab=document.createElement('label');hapLab.setAttribute('aria-hidden','true');hapLab.style.cssText='position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';
      const i=document.createElement('input');i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;hapLab.appendChild(i);document.body.appendChild(hapLab)}
    hapLab.click();
  }catch(e){}
}
/* —— 新加的声音 —— */
const SP=60/BPM,S16=SP/4,BAR=SP*4,Dn=146.83;
Object.assign(Snd.prototype,{
  /* 指尖碰到铝箔：几下又细又脆的"嚓" */
  foilGrab(){const t=this.t;this.rustle({t,n:10,g:.5});this.noise({t,type:'bandpass',q:.8,f:5600,f1:2600,dur:.1,g:.3,a:.012,wet:.1});this.noise({t:t+.01,type:'bandpass',q:1.2,f:1300,dur:.04,g:.22,a:.002});this.tone({t,f:150,f1:90,slide:.05,dur:.06,g:.05,a:.003})},
  foilLet(){this.rustle({n:5,g:.26})},
  /* 撕开的每一小格：铝箔裂开的"嚓"（3–7 kHz，耳朵最灵的那一段）+ 里面那层膜拉断的"哒"（越往后越尖）+ 一点纸壳的身体感 */
  tearTick(p,sp){const t=this.t,k=clamp(sp);
    this.noise({t,type:'bandpass',q:1.1,f:R(3800,6200),dur:R(.008,.018),g:.26+.3*k,a:.0006,wet:.06});
    this.noise({t,type:'bandpass',q:4.5,f:2200+2400*p+R(-250,250),dur:R(.012,.024),g:.2+.22*k,a:.0006});
    this.noise({t:t+R(.003,.01),type:'bandpass',q:1.2,f:R(800,1500),dur:.022,g:.12+.12*k,a:.001});
    if(Math.random()<.4)this.noise({t:t+R(.01,.03),type:'bandpass',q:2,f:R(6500,10500),dur:R(.006,.014),g:.07+.08*k,a:.0006,wet:.1})},
  /* 整条撕下来的那一下：脆的一声"啪" + 封条甩开抖两下 */
  tearSnap(){const t=this.t;this.noise({t,type:'bandpass',q:.9,f:4800,dur:.05,g:1.5,a:.0005,wet:.2});this.noise({t,type:'bandpass',q:1.6,f:1700,f1:900,dur:.07,g:1.0,a:.0006,wet:.15});
    this.noise({t,type:'bandpass',q:1,f:2600,f1:7400,dur:.17,g:.3,a:.004,wet:.2});this.tone({t,type:'triangle',f:420,f1:160,slide:.06,dur:.1,g:.14,a:.001});this.taiko({t,g:.12,f:74,dur:.2});
    this.rustle({t:t+.05,n:9,g:.32});this.rustle({t:t+.19,n:6,g:.2});this.rustle({t:t+.36,n:4,g:.11})},
  /* 卡在卡上搓：纸面摩擦的沙沙声，跟着手的快慢 */
  rubStart(){if(this._rb)return;const c=this.c,t=this.t,s=c.createBufferSource();s.buffer=this.nb;s.loop=true;const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=420;
    const bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=1500;bp.Q.value=.6;const v=c.createGain();v.gain.value=.0001;s.connect(hp);hp.connect(bp);bp.connect(v);this._out(v,null,.05);s.start(t,Math.random());this._rb={s,bp,v}},
  rubTo(sp){const k=this._rb;if(!k)return;const t=this.t,q=clamp(sp);k.bp.frequency.setTargetAtTime(1200+2200*q,t,.03);k.v.gain.cancelScheduledValues(t);k.v.gain.setTargetAtTime(.012+.13*q,t,.02);k.v.gain.setTargetAtTime(.0001,t+.07,.05)},
  rubEnd(){const k=this._rb;if(!k)return;this._rb=null;const t=this.t;k.v.gain.cancelScheduledValues(t);k.v.gain.setTargetAtTime(.0001,t,.02);k.s.stop(t+.25)},
  flick(){const t=this.t;this.noise({t,type:'bandpass',q:1.3,f:900,f1:3800,dur:.13,g:.13,a:.05,wet:.1});this.noise({t,type:'highpass',f:5200,dur:.04,g:.04,a:.004})},
  trayLand(i){const t=this.t;this.tok({t,f:1250+i*70,g:.07});this.tone({t,f:170,f1:105,slide:.05,dur:.08,g:.11,a:.002})},
  /* 普通：轻轻一声，一张比一张高一点；不敲鼓 */
  nTick(i){const t=this.t,f=[587.33,659.25,739.99,880,987.77][i%5];this.tok({t,f:1500+i*110,g:.07});this.tone({t,f,dur:.26,g:.05,a:.003,wet:.3});this.tone({t,f:f*2,dur:.16,g:.018,a:.003,wet:.3})},
  /* 稀有：连着出好卡（up 是连了几张），铃就顺着小调五声往上走一级；后面跟一下那个系列的乐器 */
  rGlint(el,up,ser){const t=this.t,k=Math.min(4,up|0),m=x=>1174.66*Math.pow(2,([0,3,5,7,10][x%5]+12*((x/5)|0))/12);this.taiko({t,g:.34,f:84,dur:.35});this.noise({t,type:'bandpass',q:1.2,f:1500,f1:6800,dur:.24,g:.1,a:.08,wet:.3});this.bell({t:t+.01,f:m(k),g:.085,dur:1.1});this.bell({t:t+.09,f:m(k+3),g:.06,dur:1});this.bell({t:t+.17,f:m(k+5),g:.04,dur:.9});
    this.swell({t,notes:[Dn,Dn*1.498,Dn*2],dur:1,g:.07,cut:[500,2600,800]});if(el)this.elem({t:t+.02,k:el,g:.3});if(ser)this.ser({t:t+.06,s:ser,lv:1,min:1,up:k,g:.8})},
  /* 发现下面压着一张会发光的：一口气吸进去 */
  omen(lv){const t=this.t;this.noise({t,type:'bandpass',q:3,f:500,f1:2600+lv*500,dur:.55,g:.07+.02*lv,a:.45,wet:.4});this.tone({t,f:lv>2?220:185,f1:lv>2?330:277,slide:.5,dur:.6,g:.045,a:.3,wet:.5});this.heart({t:t+.1,g:.26+.06*lv})},
  /* 等你点下去的时候：一颗心在跳 */
  pulse(g){const t=this.t;this.heart({t,g:g||.4});this.noise({t,type:'bandpass',q:1.2,f:330,dur:.06,g:.1,a:.003});this.noise({t:t+.15,type:'bandpass',q:1.2,f:300,dur:.05,g:.07,a:.003})},
  /* 心跳要在手机喇叭上也听得见：加一层 300Hz 以上的"噗" */
  beat(o){const t=o.t,g=o.g==null?.5:o.g;this.heart({t,g});for(const d of[0,.15]){this.noise({t:t+d,type:'bandpass',q:1.4,f:d?300:350,dur:.07,g:g*(d?.44:.62),a:.003,wet:.15});this.tone({t:t+d,type:'triangle',f:330,f1:170,slide:.06,dur:.09,g:g*(d?.2:.3),a:.002});this.tone({t:t+d,type:'triangle',f:560,f1:280,slide:.05,dur:.08,g:g*(d?.5:.75),a:.002});this.noise({t:t+d,type:'bandpass',q:1.1,f:d?760:880,dur:.05,g:g*(d?.7:1.0),a:.002,wet:.1})}},
  stamp(t,big){this.taiko({t,g:big?.95:.7,f:92,dur:.45});this.tok({t,f:2400,g:.22,wet:.2});this.noise({t,type:'bandpass',q:.8,f:1500,f1:700,dur:.22,g:.4,a:.0008,wet:.25});
    for(const p of[[1,1],[2.76,.5],[5.4,.3]])this.tone({t,f:Math.min(13000,(big?880:1046.5)*p[0]),g:.11*p[1],dur:1.1/Math.sqrt(p[0]),a:.001,wet:.5});this.tone({t,type:'triangle',f:392,f1:196,slide:.08,dur:.2,g:.4,a:.001})},
  /* 数字往上滚：一格一格的"叮"，越滚越高，最后一下收住 */
  roll(t0,dur,big){const n=Math.round(dur/.052);for(let i=0;i<n;i++){const k=i/n,t=t0+dur*(1-Math.pow(1-k,1.7)),f=880*Math.pow(2,k*(big?1.9:1.3));this.tone({t,f,dur:.05,g:.05+.03*k,a:.001,wet:.12});this.tone({t,f:f*2.76,dur:.03,g:.022,a:.001});if(i%3===0)this.noise({t,type:'highpass',f:7000,dur:.012,g:.025,a:.0008})}
    const te=t0+dur;this.bell({t:te,f:1318.5,g:.13,dur:1.5});this.bell({t:te+.07,f:1661.2,g:.11,dur:1.5});this.bell({t:te+.14,f:1975.5,g:.12,dur:1.8});this.bell({t:te+.21,f:2637,g:.09,dur:1.8});this.tok({t:te,f:2600,g:.14});this.taiko({t:te,g:.5,f:70,dur:.4});this.coins({t:te+.04,n:big?16:10})},
  coinRain(t0,dur,n){for(let i=0;i<n;i++){const tt=t0+Math.pow(Math.random(),1.5)*dur,f=R(2300,3500);this.tone({t:tt,f,dur:.18,g:R(.02,.05),a:.001,wet:.3});this.tone({t:tt,f:f*1.5,dur:.11,g:.02,a:.001});this.noise({t:tt,type:'highpass',f:7000,dur:.012,g:.02,a:.0008})}}
});
/* —— 五个系列，五件乐器：山海古琴、西游锣鼓、封神编钟、希腊竖琴、北欧号角。全是算出来的声音，尽量像真的东西在响：弦有泛音和滑音，锣的音高会走，钟有拍音，号角有一口气 —— */
const PMAJ=[0,2,4,7,9],PMIN=[0,3,5,7,10];
/* 每件乐器在四个级别上各放多大：量过，让它在大奖的配乐里听得见，又不盖过鼓和和弦 */
const SERG={sh:[1,1.5,1.8,1.8],xy:[2,1.5,2.2,2.2],fs:[.8,1,1,1],gr:[1,1.25,1.4,1.4],no:[1.2,1.7,1.8,1.8]};
Object.assign(Snd.prototype,{
  _wave(pos,p){const k=pos+'/'+p,W=this._pw||(this._pw={});if(W[k])return W[k];const n=28,re=new Float32Array(n),im=new Float32Array(n);for(let h=1;h<n;h++)im[h]=Math.sin(h*Math.PI*pos)/Math.pow(h,p);return W[k]=this.c.createPeriodicWave(re,im)},
  /* 一根拨出来的弦：拨在哪里决定泛音，高的泛音先散掉，音量先快后慢地落下去 */
  pluck(o){const c=this.c,t=o.t==null?this.t:o.t,f=o.f,dur=o.dur||2,g=o.g==null?.2:o.g,os=c.createOscillator(),fl=c.createBiquadFilter(),v=c.createGain(),b=o.bend||1;
    os.setPeriodicWave(this._wave(o.pos||.2,o.p||1));os.frequency.setValueAtTime(f*b,t);if(b!==1)os.frequency.exponentialRampToValueAtTime(f,t+(o.bt||.09));
    if(o.to){os.frequency.setValueAtTime(f,t+o.to[1]);os.frequency.exponentialRampToValueAtTime(f*o.to[0],t+o.to[1]+(o.to[2]||.16))}
    if(o.vib){const l=c.createOscillator(),lg=c.createGain(),vd=o.vd||.24;l.frequency.value=5.6;lg.gain.setValueAtTime(0,t);lg.gain.setValueAtTime(0,t+vd);lg.gain.linearRampToValueAtTime(f*o.vib,t+vd+.25);l.connect(lg);lg.connect(os.frequency);l.start(t);l.stop(t+dur+.1)}
    fl.type='lowpass';fl.Q.value=.7;fl.frequency.setValueAtTime(Math.min(16000,f*(o.br||9)),t);fl.frequency.exponentialRampToValueAtTime(Math.max(300,f*(o.br1||2.2)),t+dur*.5);
    v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+(o.a||.004));v.gain.exponentialRampToValueAtTime(g*.35,t+dur*.18);v.gain.exponentialRampToValueAtTime(.0001,t+dur);
    os.connect(fl);fl.connect(v);this._out(v,o,o.wet==null?.3:o.wet);os.start(t);os.stop(t+dur+.06);
    if(o.nail)this.noise({t,type:'bandpass',q:1.6,f:o.nf||2200,dur:.018,g:g*o.nail,a:.0008,dest:o.dest});
    if(o.body)this.tone({t,f:118,f1:94,slide:.08,dur:.12,g:g*o.body,a:.002,dest:o.dest})},
  qin(o){this.pluck(Object.assign({pos:.14,p:1.1,br:8,br1:1.9,dur:2.6,nail:.35,nf:1900,body:.55,wet:.32},o))},                 // 古琴：丝弦，靠近岳山拨，琴板跟着"咚"一下
  qinH(o){this.pluck(Object.assign({pos:.5,p:2.2,br:6,br1:3,dur:2.2,nail:.2,nf:3200,wet:.45,a:.003},o))},                     // 古琴的泛音：点在弦的正中
  harp(o){this.pluck(Object.assign({pos:.36,p:1.45,br:8,br1:2.6,dur:2.1*Math.pow(440/o.f,.28),nail:.14,nf:3400,wet:.5,a:.003},o))},  // 竖琴：拨在弦中间，圆润
  /* 编钟：青铜的几个分音，主音旁边贴着一个差一点点的音，所以余音会一明一暗 */
  zhong(o){const t=o.t==null?this.t:o.t,f=o.f,g=o.g==null?.17:o.g,dur=o.dur||1.7,d=o.dest,wet=o.wet==null?.5:o.wet;
    for(const p of[[1,1,1],[1.004,.45,.9],[2.08,.5,.6],[2.92,.36,.42],[4.1,.2,.3],[5.36,.11,.22],[6.71,.06,.16]]){if(f*p[0]>14000)continue;this.tone({t,f:f*p[0],g:g*p[1],dur:dur*p[2],a:.0015,wet,dest:d})}
    this.tok({t,f:Math.min(3200,f*5),g:g*.45,dest:d});this.noise({t,type:'bandpass',q:1.4,f:2400,dur:.03,g:g*.5,a:.0008,wet:.2,dest:d})},
  /* 京剧的锣：大锣敲下去音往下沉（"仓"），小锣往上翘（"台"） */
  gong(o){const t=o.t==null?this.t:o.t,big=o.big,f=o.f||(big?328:655),g=o.g==null?.15:o.g,dur=o.dur||(big?1.7:.85),gl=big?.82:1.25,gt=big?.5:.2,d=o.dest,wet=o.wet==null?.3:o.wet;
    for(const p of(big?[[1,1],[1.48,.7],[2,.5],[2.63,.42],[3.31,.3],[4.22,.2],[5.4,.12]]:[[1,1],[1.52,.5],[2.03,.42],[2.71,.3],[3.43,.18]]).slice(0,o.lite?(big?5:3):9))this.tone({t,f:f*p[0],f1:f*p[0]*gl,slide:gt,dur:dur/Math.pow(p[0],.55),g:g*p[1]*.5,a:.002,wet,dest:d});
    this.noise({t,type:'bandpass',q:.8,f:big?1500:3200,f1:big?700:2300,dur:big?.45:.14,g:g*(big?.55:.3),a:.001,wet,dest:d});
    if(big&&!o.lite)this.noise({t,type:'highpass',f:3400,dur:dur*.55,g:g*.16,a:.004,wet:.4,dest:d})},
  bo(o){const t=o.t==null?this.t:o.t,g=o.g==null?.12:o.g,dur=o.choke?.13:.75,d=o.dest;                                              // 铙钹："才"是合上一捂
    this.noise({t,type:'highpass',f:3600,dur,g:g*.9,a:.001,wet:o.choke?.08:.35,dest:d});this.noise({t,type:'bandpass',q:2.2,f:5400,dur:dur*.8,g:g*.7,a:.001,dest:d});
    for(const f of o.lite?[2140,4460,7350]:[2140,3270,4460,5870,7350])this.tone({t,type:'square',f:f*R(.985,1.015),dur:dur*R(.6,1),g:g*(o.lite?.07:.05),a:.001,wet:.15,dest:d})},
  ban(o){const t=o.t==null?this.t:o.t,g=o.g==null?.2:o.g,d=o.dest;this.tok({t,f:1650,g:g*.8,dest:d});if(o.lite)return;this.tone({t,type:'triangle',f:1180,f1:960,slide:.02,dur:.04,g:g*.55,a:.0008,dest:d});this.noise({t,type:'bandpass',q:1.2,f:3800,dur:.012,g:g*.5,a:.0006,dest:d})},   // 板鼓：又干又脆的"大"
  /* 号角：从低一点的地方吹上去，气足了才亮，后面带一点颤 */
  horn(o){const c=this.c,t=o.t==null?this.t:o.t,f=o.f,dur=o.dur||1,g=o.g==null?.15:o.g,a=o.a||.08,fl=c.createBiquadFilter(),pk=c.createBiquadFilter(),v=c.createGain(),pre=c.createGain(),end=t+dur+.35;
    fl.type='lowpass';fl.Q.value=1;fl.frequency.setValueAtTime(f*1.5,t);fl.frequency.exponentialRampToValueAtTime(Math.min(6000,f*10),t+a*1.7);fl.frequency.setTargetAtTime(Math.min(5000,f*6.2),t+a*1.7,.3);fl.frequency.setTargetAtTime(f*1.6,t+dur-.1,.06);
    pk.type='peaking';pk.frequency.value=600;pk.Q.value=1.4;pk.gain.value=8;const pk2=c.createBiquadFilter();pk2.type='peaking';pk2.frequency.value=1400;pk2.Q.value=1.2;pk2.gain.value=4;
    v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+a);v.gain.setTargetAtTime(g*.8,t+a,.25);v.gain.setTargetAtTime(.0001,t+dur-.1,.06);pre.gain.value=.36;
    const lf=c.createOscillator(),lg=c.createGain();lf.frequency.value=5.1;lg.gain.setValueAtTime(0,t);lg.gain.setValueAtTime(0,t+.3);lg.gain.linearRampToValueAtTime(7,t+.7);lf.connect(lg);lf.start(t);lf.stop(end);
    for(const dt of[-8,0,7]){const os=c.createOscillator();os.type='sawtooth';os.detune.value=dt;os.frequency.setValueAtTime(f*(o.scoop||.93),t);os.frequency.exponentialRampToValueAtTime(f,t+a*1.2);lg.connect(os.detune);os.connect(pre);os.start(t);os.stop(end)}
    pre.connect(fl);fl.connect(pk);pk.connect(pk2);pk2.connect(v);this._out(v,o,o.wet==null?.5:o.wet);
    this.noise({t,type:'bandpass',q:.8,f:Math.min(3000,f*5),dur:Math.min(dur,.5),g:g*.12,a:a*.6,wet:.3,dest:o.dest})},
  rumble(o){const t=o.t==null?this.t:o.t,g=o.g==null?.2:o.g;for(let i=0;i<3;i++)this.noise({t:t+i*R(.12,.3),type:'lowpass',f:R(260,520),f1:140,dur:R(.9,1.5),g:g*R(.25,.45),a:.12,wet:.6,dest:o.dest});   // 远处滚过去的雷
    this.noise({t,type:'bandpass',q:.7,f:620,f1:300,dur:1.2,g:g*.12,a:.2,wet:.5,dest:o.dest})},
  /* 在 te 之前把这一组声音收掉（留出重音前那一口气），之后也不再放出来 */
  gate(te,fn){const c=this.c,g=c.createGain(),w=c.createGain(),d0=this._dest,w0=this._wet;g.connect(d0||this.bus);w.connect(w0||this.rev);for(const n of[g,w]){n.gain.setValueAtTime(1,Math.max(0,te-.21));n.gain.exponentialRampToValueAtTime(.02,te-.085)}
    this._dest=g;this._wet=w;try{fn()}finally{this._dest=d0;this._wet=w0}},
  /* 一个系列的那一句。lv：1 稀有（只一下）、2 史诗（一问一答）、3 传说（两小节）、4 神话（四小节）；
     min：搓卡的时候底下垫的是小调，用小调五声；up：连着出好卡，整句往音阶上面挪几级 */
  ser(o){const t=o.t==null?this.t:o.t,s=o.s,lv=o.lv||1,G=(o.g==null?1:o.g)*(SERG[s]||SERG.sh)[lv-1],d=o.dest,sc=o.min?PMIN:PMAJ,up=o.up|0,bars=lv>=4?4:lv===3?2:0,te=t+bars*BAR,RT=[1,.749,.841,.667],
      n=k=>{k+=up;return Dn*Math.pow(2,(sc[((k%5)+5)%5]+12*Math.floor(k/5))/12)};
    if(s==='sh'){const q=(tt,k,g,x)=>this.qin(Object.assign({t:tt,f:n(k),g:.2*G*g,dest:d},x)),h=(tt,k,g)=>this.qinH({t:tt,f:n(k),g:.11*G*g,dest:d}),
        lick=(tt,g)=>{q(tt,0,g,{bend:.945});q(tt+S16*2,3,.85*g,{to:[n(4)/n(3),.15,.2],vib:.007});h(tt+S16*5,10,g)};                     // 空弦一声，上滑一个音，再点一个泛音
      if(!bars){lick(t,1);if(lv>=2){q(t+S16*8,7,.8,{bend:1.06,bt:.12});q(t+S16*10,5,.9,{vib:.006});h(t+S16*12,13,.8)}return}
      for(const m of[[0,5],[4,8],[6,7],[8,6,{to:[n(7)/n(6),.14,.18]}],[12,5,{vib:.006}],[16,6],[20,8],[22,9],[24,8,{vib:.007}],[28,6],
        [32,9],[36,10],[38,9],[40,8,{to:[n(7)/n(8),.14,.18]}],[44,7],[48,5],[50,7],[52,8],[54,9],[56,10,{vib:.007}]])if(m[0]<bars*16)q(t+m[0]*S16,m[1],.8,m[2]);
      for(let b=0;b<bars;b++)q(t+b*BAR,[0,-2,-1,0][b],.9,{dur:3});lick(te,1.1);h(te+S16*8,13,.9);return}
    if(s==='xy'){const da=(tt,g)=>this.ban({t:tt,g:.2*G*g,dest:d}),tai=(tt,g)=>this.gong({t:tt,g:.13*G*g,dest:d}),
        cang=(tt,g,sh)=>{this.gong({t:tt,big:1,g:.2*G*g,dur:sh?.8:1.7,dest:d});this.bo({t:tt,g:.12*G*g,dest:d})},cai=(tt,g)=>{this.bo({t:tt,g:.1*G*g,choke:1,dest:d});tai(tt,g)};
      if(!bars){if(lv<2){da(t,.8);da(t+S16,1);tai(t+S16*2,1);return}                                                                    // 大大 台
        for(let i=0;i<4;i++)da(t+i*S16*.75,.6+.13*i);cang(t+S16*3,1);cai(t+S16*5,.9);cang(t+S16*7,1.1);return}                          // 大大大大 仓 才 仓
      const L={lite:1,dest:d};                                                                                                              // 这几小节用轻的版本：发声的零件少一半多，后台录得快
      for(let b=0;b<bars;b++)for(let i=0;i<16;i++){const tt=t+(b*16+i)*S16;if(b<bars-1||i<12)this.ban(Object.assign({t:tt+R(0,.004),g:.2*G*(i%4===0?.75:i%2===0?.55:.38)},L));   // 急急风：板鼓一路滚，锣钹一替一下
        if(i%8===0){this.gong(Object.assign({t:tt,big:1,g:.124*G,dur:.8},L));this.bo(Object.assign({t:tt,g:.074*G},L))}
        else if(i%4===0){this.bo(Object.assign({t:tt,g:.07*G,choke:1},L));this.gong(Object.assign({t:tt,g:.091*G},L))}else if(i%4===2&&b%2)this.gong(Object.assign({t:tt,g:.052*G},L))}
      cang(te,1.15);cai(te+S16*2,.9);cang(te+S16*4,1.2);return}
    if(s==='fs'){const z=(tt,k,g,x)=>this.zhong(Object.assign({t:tt,f:n(k),g:.17*G*g,dest:d},x));
      if(!bars){z(t,8,.9);z(t+S16*3,10,1);if(lv>=2){this.rumble({t:t+.1,g:.5*G,dest:d});z(t+S16*8,5,1.1,{dur:2.4});z(t+S16*8+.012,8,.8,{dur:2})}return}
      for(const m of[[0,10],[4,8],[8,10],[16,11],[20,8],[24,11],[32,12],[36,9],[40,12],[44,10],[48,10],[52,9],[56,10],[60,11],[62,12]])if(m[0]<bars*16)z(t+m[0]*S16,m[1],.85);
      for(let b=0;b<bars;b++)this.zhong({t:t+b*BAR,f:Dn*2*RT[b],g:.19*G,dur:2.6,dest:d});this.rumble({t:t+.2,g:.6*G,dest:d});                // 每小节一口大钟压底
      z(te,5,1.2,{dur:3});z(te+.012,8,.9,{dur:2.6});z(te+.024,10,.9,{dur:2.4});z(te+S16*4,13,.7);return}
    if(s==='gr'){const hp=(tt,f,g)=>this.harp({t:tt,f,g:.15*G*g,dest:d}),CH=o.min?[5,6,8,10,11,13,15]:[5,7,8,10,12,13,15],
        strum=(tt,a,b,g,sp)=>{for(let i=a;i<b;i++)hp(tt+(i-a)*(sp||.042),n(CH[i]),g*(.7+.3*(i-a)/(b-a)))};                                // 从低到高刮一道
      if(!bars){strum(t,0,lv>=2?6:5,1);if(lv>=2){strum(t+S16*8,2,7,.9);hp(t+S16*8+.3,n(18),.6)}return}
      const PR=[[1,1.26,1.498],[.749,.944,1.122],[.841,1,1.26],[.667,.841,1]],seq=[0,1,2,3,4,5,4,2];
      for(let b=0;b<bars;b++){const ch=PR[b],tb=t+b*BAR,oc=ch[0]<.9?4:2;for(let i=0;i<8;i++){const j=seq[i];hp(tb+i*S16*2,Dn*oc*ch[j%3]*Math.pow(2,(j/3)|0),.8)}      // 跟着和弦上去又下来
        if(lv>=4&&b>0)for(let i=0;i<10;i++)hp(tb-.3+i*.03,n(5+i),.42+.03*i)}
      strum(te,0,7,1.15,.035);hp(te+.4,n(15),.6);hp(te+.52,n(18),.5);return}
    if(s==='no'){const hn=(tt,k,dur,g,x)=>this.horn(Object.assign({t:tt,f:n(k),dur,g:.15*G*g,dest:d},x));
      if(!bars){hn(t,0,.36,.8);hn(t+S16*3,3,1.05,1);if(lv>=2){hn(t+S16*10,3,.34,.4,{wet:.9});hn(t+S16*13,5,1,.5,{wet:.9})}return}        // 低的一声，跳上去一声长的；远处有人应
      hn(t,0,.36,.8);hn(t+S16*3,3,BAR-S16*4,1);hn(t+BAR,3,.36,.8);hn(t+BAR+S16*3,5,BAR-S16*4,1);
      if(bars>2){for(const i of[0,3,4])for(const k of[3,5])hn(t+2*BAR+i*S16,k,.2,.7);for(const k of[3,5])hn(t+2*BAR+S16*8,k,BAR*.5-.1,.8);   // 两支号一起吹
        for(const k of[5,7,8])hn(t+3*BAR,k,BAR-.25,.75,{a:.3})}
      for(const k of[0,3,5])hn(te,k,2.2,.85);return}},
  /* 大奖揭晓之前，远远地先来一下：是哪一路的神，耳朵先知道 */
  serOmen(o){const t=o.t==null?this.t:o.t,s=o.s,g=o.g==null?1:o.g,d=o.dest;
    if(s==='sh')this.qin({t,f:Dn,g:.11*g,bend:1.06,bt:.3,wet:.6,dest:d});
    else if(s==='xy'){this.ban({t,g:.07*g,dest:d});this.ban({t:t+.09,g:.09*g,dest:d});this.gong({t:t+.18,g:.05*g,wet:.7,dest:d})}
    else if(s==='fs'){this.zhong({t,f:Dn*2,g:.09*g,dur:2.2,wet:.8,dest:d});this.rumble({t,g:.3*g,dest:d})}
    else if(s==='gr'){this.harp({t,f:Dn*4,g:.06*g,wet:.8,dest:d});this.harp({t:t+.07,f:Dn*6,g:.05*g,wet:.8,dest:d})}
    else if(s==='no')this.horn({t,f:Dn,dur:1,g:.05*g,wet:.95,a:.2,dest:d})},
  /* 换系列：那个系列的乐器应一声。上一个系列的余音马上收掉 */
  serId(s){const c=this.c,t=this.t,o=this._id,g=c.createGain(),w=c.createGain();if(o){o.g.gain.setTargetAtTime(.0001,t,.03);o.w.gain.setTargetAtTime(.0001,t,.03)}g.connect(this.bus);w.connect(this.rev);this._id={g,w};
    this._dest=g;this._wet=w;try{this.ser({t:t+.02,s,lv:1,g:1.1})}finally{this._dest=null;this._wet=null}},
  /* 合成出一张卡：一下印章、一个和弦、那个系列的乐器。不是中奖，所以没有欢呼和滚数字 */
  forge(lv,el,ser){const t=this.t+.02,rg=this.c.createGain(),rw=this.c.createGain();rg.gain.value=.5;rw.gain.value=.5;rg.connect(this.fan);rw.connect(this.rev);(this._fw=this._fw||[]).push(rw);this._dest=rg;this._wet=rw;try{   // 比抽到史诗轻一截；走庆祝那一路，放回去的时候可以掐掉
    this.taiko({t,g:.5+.1*lv,f:70,dur:.5});this.stamp(t,lv>=4);this.swell({t,notes:[Dn/2,Dn,Dn*1.498,Dn*2,Dn*2.52],dur:1.4+.3*lv,g:.1+.02*lv,cut:[500,4200,1100]});
    for(let i=0,n=[0,0,4,6,9][lv];i<n;i++)this.bell({t:t+.16+i*.07,f:Dn*4*[1,1.26,1.498,2][i%4]*(i>3?2:1),g:.05,dur:1.3});
    if(el)this.elem({t:t+.05,k:el,g:.5});if(ser)this.ser({t:t+.06,s:ser,lv:2,g:1.3})}finally{this._dest=null;this._wet=null}}
});
/* 一段演出 = 一份排好时间的谱。同一份谱既能提前录成一段（平时），也能现场排（来不及录的时候） */
const SCORE={
  /* 史诗：翻面带起一阵风，紫电劈下来，一个和弦托住 */
  sr(s,t,el,ser){s.flipW({t:t+.02,lv:2});const h=t+.13;s.impact(h,2);s.taiko({t:h,g:.82});s.taiko({t:h,g:.5,f:55,dur:.8});s.crash({t:h,g:.17,dur:1.5});s.thunder({t:h+.02,g:.2});
    s.noise({t:h,type:'highpass',f:2600,dur:.09,g:.3,a:.0008,wet:.4});s.swell({t:h,notes:[Dn/2,Dn,Dn*1.498,Dn*2,Dn*2.52],dur:1.6,g:.2,cut:[500,5600,1200]});if(el)s.elem({t:h+.06,k:el,g:.7});
    s.stamp(h+S16*2,false);for(let i=0;i<6;i++)s.bell({t:h+.2+i*.07,f:Dn*4*[1,1.26,1.498,2][i%4]*(i>3?2:1),g:.055,dur:1.3});if(ser)s.ser({t:h+.05,s:ser,lv:2});return{hit:.13,len:3.6}},
  /* 传说：静 → 两下心跳 → 往里吸 → 空一拍 → 爆 */
  ssr(s,t,el,ser){const H=1.65;s.beat({t:t+.30,g:.5});s.beat({t:t+.95,g:.66});if(ser){s.gate(t+H,()=>s.serOmen({t:t+.36,s:ser}));s.ser({t:t+H+.03,s:ser,lv:3})}
    s.noise({t:t+.3,type:'bandpass',q:4,f:420,f1:900,dur:.65,g:.035,a:.5,wet:.5});
    s.build({t:t+.95,beats:(H-.95)/SP});s.noise({t:t+.95,type:'highpass',f:5000,dur:.58,g:.1,a:.55,wet:.4});
    s.noise({t:t+H-.1,type:'bandpass',q:1.3,f:900,f1:5600,dur:.1,g:.06,a:.088,wet:.04});s.reveal({lv:3,el,t:t+H});s.stamp(t+H+S16*2,false);s.roll(t+H+S16*4,S16*10,false);s.coins({t:t+H+.1,n:12});s.coinRain(t+H+.2,2.6,34);return{hit:H,len:H+2*BAR+5.2}},
  /* 神话：全黑 → 三下心跳（第二下变彩虹）→ 裂光 → 空一拍 → 第一爆（卡背碎成光）→ 神器成形 → 空一拍 → 第二爆 */
  ur(s,t,el,ser){const B1=2.90,B2=4.80;s.beat({t:t+.50,g:.52});s.beat({t:t+1.20,g:.64});s.beat({t:t+1.70,g:.8});
    if(ser){s.gate(t+B1,()=>{s.serOmen({t:t+.56,s:ser});s.serOmen({t:t+1.26,s:ser,g:1.3})});s.gate(t+B2,()=>s.serOmen({t:t+B1+.03,s:ser,g:2.2}));s.ser({t:t+B2+.03,s:ser,lv:4})}
    for(let i=0;i<5;i++)s.bell({t:t+1.22+i*.045,f:1174.66*[1,1.26,1.498,2,2.52][i],g:.05,dur:1.1,wet:.7});s.noise({t:t+1.2,type:'bandpass',q:2.5,f:1800,f1:9000,dur:.42,g:.09,a:.3,wet:.6});
    s.noise({t:t+.5,type:'bandpass',q:4,f:300,f1:1100,dur:1.25,g:.045,a:1.1,wet:.5});
    s.build({t:t+1.70,beats:(B1-1.70)/SP});s.noise({t:t+1.7,type:'highpass',f:4600,dur:1.06,g:.12,a:1.02,wet:.4});s.tone({t:t+1.7,type:'sawtooth',f:55,f1:220,slide:1.06,dur:1.08,g:.06,a:1,wet:.2});
    for(let i=0;i<22;i++){const k=Math.pow(i/22,.6);s.tok({t:t+1.75+k*.95,f:R(2400,5600),g:.05+.1*k,wet:.2})}                                          // 卡背一道道裂开
    /* 第一爆：往下沉的一声，卡背碎掉 */
    const a=t+B1;s.impact(a,3);s.taiko({t:a,g:1});s.taiko({t:a,g:.7,f:52,dur:1.1});s.braam({t:a,f:55,g:.3,dur:2,open:1300});s.crash({t:a,g:.22,dur:2.4});s.thunder({t:a+.02,g:.32});s.tone({t:a,f:90,f1:28,slide:1.4,dur:1.8,g:.4,a:.005});
    for(let i=0;i<26;i++)s.noise({t:a+.02+Math.pow(Math.random(),1.6)*.7,type:'bandpass',q:4,f:R(3000,9500),dur:R(.01,.04),g:R(.06,.16),a:.0008,wet:.5});
    /* 神器一点点聚起来：音一级级往上爬，最后收进滚奏 */
    const g2=s.c.createGain(),w2=s.c.createGain();g2.connect(s.bus);w2.connect(s.rev);for(const n of[g2,w2]){n.gain.setValueAtTime(1,t);n.gain.setValueAtTime(1,t+B2-.2);n.gain.exponentialRampToValueAtTime(.015,t+B2-.09);n.gain.setValueAtTime(1,t+B2-.02)}
    s._dest=g2;s._wet=w2;try{const sc=[1,1.122,1.26,1.498,1.682,2,2.245,2.52,2.997,3.364,4];
      for(let i=0;i<15;i++){const tt=a+.22+i*S16;s.stac({t:tt,f:Dn*sc[Math.min(10,(i*.72)|0)]*2,g:.06+.004*i});if(i%2===0)s.bell({t:tt,f:Dn*8*sc[Math.min(10,(i*.72)|0)],g:.03+.002*i,dur:.9})}
      s.swell({t:a+.2,notes:[Dn/2,Dn,Dn*1.498,Dn*2],dur:B2-B1-.25,g:.13,cut:[300,4200,2600]});s.choir({t:a+.3,notes:[Dn,Dn*1.498,Dn*2],dur:B2-B1-.4,g:.05});
      s.whoosh({t:a+.5,dur:1.2,up:true,g:.1,wet:.4});
    }finally{s._dest=null;s._wet=null}
    s.build({t:t+4.0,beats:(B2-4.0)/SP});
    s.noise({t:t+B2-.1,type:'bandpass',q:1.3,f:900,f1:6000,dur:.1,g:.06,a:.088,wet:.04});s.reveal({lv:4,el,t:t+B2});s.stamp(t+B2+S16*2,true);s.roll(t+B2+S16*4,S16*24,true);
    s.coins({t:t+B2+.08,n:16});s.coins({t:t+B2+S16*8,n:16});s.coinRain(t+B2+.2,5.2,110);return{hit:B2,hit1:B1,len:B2+4*BAR+5.4}}
};
const CINE={},CG={sr:.46,ssr:.8,ur:1};   // 录好的演出；越稀有越响
function prepCine(kind,el,ser){const key=kind+el+ser,s=audio.s;if(!s)return;if(CINE[key]){CINE[key].at=performance.now();return CINE[key]}const OC=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!OC)return null;
  const job={kind,el,at:performance.now(),buf:null,meta:{sr:{hit:.13,len:3.6},ssr:{hit:1.65,len:1.65+2*BAR+5.2},ur:{hit:4.80,hit1:2.90,len:4.80+4*BAR+5.4}}[kind]};CINE[key]=job;
  try{const sr=audio.ctx.sampleRate,oc=new OC(2,Math.ceil(sr*job.meta.len),sr),o=new Snd(oc,{raw:true,ir:s.rev.buffer,nb:s.nb});SCORE[kind](o,0,el,ser);
    const ks=Object.keys(CINE);if(ks.length>6)ks.sort((a,b)=>CINE[a].at-CINE[b].at).slice(0,ks.length-6).forEach(k=>{if(!nowPlaying||nowPlaying.job!==CINE[k])delete CINE[k]});   // 录好的演出只留最近六段，手机内存有限
    const done=b=>{const n=Math.min(b.length,Math.floor(sr*.3));for(let ch=0;ch<b.numberOfChannels;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++)d[b.length-1-i]*=i/n}job.buf=b},pr=oc.startRendering();if(pr&&pr.then)pr.then(done,()=>{delete CINE[key]})   // 录音的最后三成秒收到零，余音长的乐器也不会被一刀切断
   ;else oc.oncomplete=e=>done(e.renderedBuffer)}catch(e){delete CINE[key];return null}return job}
/* 开演：返回一个钟。画面照这个钟走，声音和画面就一定对得上（蓝牙耳机的延迟也算进去） */
let nowPlaying=null;
function playCine(kind,el,ser,from=0){const s=audio.s,meta={sr:{hit:.13},ssr:{hit:1.65},ur:{hit:4.80,hit1:2.90}}[kind];stopCine(.03);
  if(!s||!audio.live()){const t0=performance.now()/1000-from;return{meta,clock:()=>performance.now()/1000-t0,live:false}}
  const c=audio.ctx,job=CINE[kind+el+ser],lat=Math.min(.25,(c.outputLatency||c.baseLatency||0)),when=c.currentTime+.04;
  if(job&&job.buf){const src=c.createBufferSource(),g=c.createGain();src.buffer=job.buf;g.gain.value=CG[kind];src.connect(g);g.connect(s.fan);src.start(when,from);job.at=performance.now();nowPlaying={src,g,job}}
  else{try{if(from>0){const lv=kind==='ur'?4:kind==='ssr'?3:2,th=when+Math.max(0,meta.hit-from);s.reveal({lv,el,t:th});if(ser)s.ser({t:th+.03,s:ser,lv})}else SCORE[kind](s,when,el,ser)}catch(e){}nowPlaying={live:true}}
  return{meta,clock:()=>c.currentTime-when+from-lat,live:true}}
function stopCine(d=.12){const p=nowPlaying,s=audio.s;nowPlaying=null;if(!p||!s)return;const t=s.t;if(p.src){p.g.gain.setTargetAtTime(.0001,t,d/3);try{p.src.stop(t+d+.05)}catch(e){}}else s.cut(d)}
// ===== 玩法：抽卡规则、撕包、搓卡、开奖 =====
const CARDS=[["jingwei","精卫","木",0,"sh"],["dangkang","当康","土",0,"sh"],["lushu","鹿蜀","火",0,"sh"],["bifang","毕方","火",1,"sh"],["baize","白泽","金",1,"sh"],["qilin","麒麟","土",2,"sh"],["kunpeng","鲲鹏","水",3,"sh"],["zhulong","烛龙","火",4,"sh"],["tieshan","铁扇公主","木",0,"xy"],["jinjiao","金角大王","金",0,"xy"],["bailongma","白龙马","水",0,"xy"],["wujing","沙悟净","水",1,"xy"],["bajie","猪八戒","土",1,"xy"],["honghaier","红孩儿","火",2,"xy"],["sanzang","唐三藏","金",3,"xy"],["wukong","孙悟空","金",4,"xy"],["tuxingsun","土行孙","土",0,"fs"],["leizhenzi","雷震子","木",0,"fs"],["shengongbao","申公豹","水",0,"fs"],["yangjian","杨戬","金",1,"fs"],["lijing","李靖","土",1,"fs"],["jiangziya","姜子牙","水",2,"fs"],["wenzhong","闻仲","木",3,"fs"],["nezha","哪吒","火",4,"fs"],["pan","潘","木",0,"gr"],["eros","厄洛斯","火",0,"gr"],["demeter","得墨忒耳","土",0,"gr"],["artemis","阿耳忒弥斯","水",1,"gr"],["hermes","赫尔墨斯","木",1,"gr"],["athena","雅典娜","金",2,"gr"],["poseidon","波塞冬","水",3,"gr"],["zeus","宙斯","金",4,"gr"],["freyr","弗雷","火",0,"no"],["valkyrie","女武神","金",0,"no"],["jotunn","霜巨人","水",0,"no"],["heimdall","海姆达尔","土",1,"no"],["freyja","芙蕾雅","火",1,"no"],["loki","洛基","火",2,"no"],["thor","托尔","木",3,"no"],["odin","奥丁","土",4,"no"]]
;
const BY={};CARDS.forEach((c,i)=>BY[c[0]]={id:c[0],cn:c[1],el:c[2],q:c[3],ser:c[4],no:i+1});
const SERS=[['sh','山海'],['xy','西游'],['fs','封神'],['gr','希腊'],['no','北欧']],SERN=Object.fromEntries(SERS);
const SERC={sh:[.16,.85,.62],xy:[1,.34,.14],fs:[.55,.38,1],gr:[1,.84,.42],no:[.4,.76,1]};
const PTS=[8,88,888,8888,88888],RNAME=['普通','稀有','史诗','传说','神话'],GOLD=[1,.66,.18];
/* 碎片：抽到已经有的卡多得一份；合成一张还没有的卡，要同级重复卡的十倍。这两行就是「概率和规则」页上写的数字 */
const SHV=[1,3,10,40,150],SHC=[10,30,100,400,1500];
const fmt=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
/* —— 存档：只存在这台设备的浏览器里 —— */
const KEY='sika1';const SAVE={own:{},alt:{},packs:0,since:0,ur:0,pts:0,ser:'sh',snd:1};
try{Object.assign(SAVE,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
if(!SERN[SAVE.ser])SAVE.ser='sh';
for(const k of['own','alt'])if(!SAVE[k]||typeof SAVE[k]!=='object'||Array.isArray(SAVE[k]))SAVE[k]={};for(const k of['packs','since','ur','pts'])if(!(SAVE[k]>=0))SAVE[k]=0;   // 存档被改坏了也照样能开
if(typeof SAVE.sh!=='number'||!(SAVE.sh>=0)){let n=0;for(const c of CARDS){const k=SAVE.own[c[0]]|0;if(k>1)n+=(k-1)*SHV[c[3]]}SAVE.sh=n}   // 旧存档：把以前重复的卡补算成碎片
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(SAVE))}catch(e){}};
/* —— 概率：写在这里的数字，就是「概率」页上公开的数字 —— */
const ODDS={n:[[78,22,0,0,0],[78,22,0,0,0],[78,22,0,0,0],[0,70,24,5,1],[0,0,62,28,10]],g:[[0,0,75,22,3],[0,0,75,22,3],[0,0,75,22,3],[0,0,75,22,3],[0,0,0,70,30]],god:.015,alt:.03,pity:10,start:3};
const pickW=(w,rnd)=>{let s=0;for(const x of w)s+=x;let r=rnd()*s;for(let i=0;i<w.length;i++){r-=w[i];if(r<0)return i}return w.length-1};
/* 这一包里有什么，在卡包出现的那一刻就定了；之后怎么撕、怎么搓都不会变 */
function rollPack(ser,st=SAVE,rnd=Math.random){const god=st.packs>0&&rnd()<ODDS.god,T=god?ODDS.g:ODDS.n,q=T.map(w=>pickW(w,rnd));
  if(st.packs===0&&q[4]<3)q[4]=rnd()<10/38?4:3;                                                            // 第一包：一定有传说以上
  if(((st.ur===0&&st.packs>=ODDS.start-1)||st.since>=ODDS.pity-1)&&!q.includes(4))q[4]=4;                  // 保底：前三包内、之后每十包内一定有神话
  const used={},cards=q.map(r=>{const pool=CARDS.filter(c=>c[3]===r&&!used[c[0]]),c=pool[pickW(pool.map(c=>c[4]===ser?3:1),rnd)];used[c[0]]=1;return{id:c[0],q:r,alt:rnd()<ODDS.alt}});
  const top=Math.max(...q),x=rnd();return{ser,god,cards,top,hint:top===4?(x<.35?2:x<.8?1:0):top===3?(x<.7?1:0):0}}   // 撕口的光：2 彩虹，1 金，0 白。金和彩虹从不骗人
function account(st,P){st.packs++;if(P.top===4){st.since=0;st.ur++}else st.since++;let pts=0;for(const c of P.cards){c.isNew=!st.own[c.id];c.frag=c.isNew?0:SHV[c.q];st.sh=(st.sh||0)+c.frag;st.own[c.id]=(st.own[c.id]||0)+1;if(c.alt){c.newAlt=!st.alt[c.id];st.alt[c.id]=(st.alt[c.id]||0)+1}pts+=PTS[c.q]}st.pts+=pts;return pts}
/* 还没撕完的那一包记在存档里：重开网页还是同一包，不能靠重开来挑包。存档被改坏就当作没有；光的提示重新核对，永远不骗人 */
const chk=(c,ser)=>{if(!c||c.ser!==ser||!Array.isArray(c.cards)||c.cards.length!==5)return null;const seen={},cards=[];for(const x of c.cards){const r=x&&CARDS.find(k=>k[0]===x.id);if(!r||r[3]!==x.q||seen[x.id])return null;seen[x.id]=1;cards.push({id:x.id,q:x.q,alt:!!x.alt})}
  const top=Math.max(...cards.map(x=>x.q)),h=c.hint|0;return{ser,god:!!c.god,cards,top,hint:h===2&&top===4?2:h>=1&&top>=3?1:0,t:!!c.t,d:c.d===-1?-1:1,p:c.p>0?Math.min(.5,Math.max(.08,+c.p)):.08}};
const pend=ser=>chk(SAVE.cur,ser);
let DU=null;const held=()=>DU?DU.P:SAVE.cur,curSer=()=>DU?DU.who[DU.q[DU.at]].ser:SAVE.ser;      // DU：多人对战的这一局；一个人玩的时候是 null
/* 一动手撕，这一包就认定了：之后重开网页会回到「撕了一点」的样子，不能再换系列 */
const commit=()=>{const c=held();if(c&&!c.t){c.t=1;c.d=S.pack&&S.pack.dir<0?-1:1;save()}};
const pityLeft=(st=SAVE)=>st.ur===0?Math.max(1,ODDS.start-st.packs):ODDS.pity-st.since;
/* —— 贴图 —— */
G.img={};G.tgt={};const TEXP={};
const tex=(k,o)=>TEXP[k]||(TEXP[k]=loadImg('a/'+k+'.webp').then(im=>{G.tex[k]=tex2D(im,o||{});G.img[k]=im;return im}).catch(e=>{delete TEXP[k];throw e}));
/* 神器的轮廓 → 两千个落点，粒子就是朝这些点聚过去的 */
function artTex(ser){return tex('a-'+ser).then(im=>{if(G.tgt[ser])return;const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,512,256);
  const A=x.getImageData(0,0,256,256).data,Hh=x.getImageData(256,0,256,256).data,pts=[];for(let i=0;i<65536;i++)if(A[i*4+3]>150)pts.push(i);if(!pts.length)return;
  const d=new Float32Array(2048*4);for(let k=0;k<2048;k++){const i=pts[(Math.random()*pts.length)|0];d[k*4]=(i%256)/256-.5;d[k*4+1]=.5-((i/256)|0)/256;d[k*4+2]=Hh[i*4+2]/255*.155*(Math.random()<.82?1:-1);d[k*4+3]=1}
  const t=gl.createTexture();gl.activeTexture(gl.TEXTURE7);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,64,32,0,gl.RGBA,gl.FLOAT,d);for(const [a,b] of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);G.tgt[ser]=t}).catch(()=>{})}
/* —— 版面：按屏幕算出卡包、卡堆、托盘各放哪 —— */
const INS={t:0,b:0};
function lay(){const u=G.view[1]/G.H,vw=G.view[0],vh=G.view[1],yT=vh/2-(INS.t+60)*u,b0=-vh/2+(INS.b+12)*u,o={u,vw,vh,yT,b0};
  const yB=b0+124*u;o.ps=Math.min(1,(yT-yB-.03)/1.857,(vw-.14)/1.08);o.py=(yT+yB)/2;
  o.ts=Math.min(.2,(vw-.2)/5.6);o.ty=b0+58*u+o.ts*.7;const yC=o.ty+o.ts*.7+44*u;o.cs=Math.min(1.04,(yT-yC-.05)/1.4,vw-.22);o.cy=(yT+yC)/2;o.tx=i=>(i-2)*o.ts*1.13;
  /* 开奖：卡在上，大字和数字在下 */
  const need=.50+.25;o.hs=Math.min(1,(yT-b0-40*u-need-.04)/1.4,vw-.26);o.hy=yT-.02-.7*o.hs;
  /* 结果：一张大的，四张小的排一行 */
  const rb=b0+172*u,av=yT-rb;o.rs2=Math.min(.31,(vw-.16-.12)/4);o.rs=Math.min(.96,(av-o.rs2*1.4-.09)/1.4,vw-.3);const tot=o.rs*1.4+.06+o.rs2*1.4,top=(yT+rb)/2+tot/2;o.ry=top-o.rs*.7;o.ry2=top-o.rs*1.4-.06-o.rs2*.7;o.rx2=i=>(i-1.5)*(o.rs2+.04);return o}
const pxu=()=>G.view[1]/G.H;
/* —— 状态 —— */
const ST={mode:'boot',P:null,next:null,cs:[],idx:0,drag:null,tl:null,cine:null,await:false,busy:false,skip:false,gain:0,pshow:SAVE.pts,insp:null};
const ui={mode(){},hint(){},count(){},pts(){},pop(){},pity(){},result(){},tags(){},book(){},wait(){}};          // 界面那一层后面接上
const setMode=m=>{ST.mode=m;ui.mode(m)};
const rm=c=>{const i=S.cards.indexOf(c);if(i>=0)S.cards.splice(i,1)};
const own=(c,t)=>{(c.fx||(c.fx=[])).push(t);return t},drop=c=>{if(c.fx){c.fx.forEach(t=>t.kill());c.fx=null}};
function addPts(n,c,big){ST.gain+=n;if(DU)duGain(big);else{ST.pshow+=n;ui.pts(ST.pshow,big)}if(c)ui.pop(c,'+'+fmt(n),c.q)}
/* 五行各有各的样子：火往上窜，水溅开，木飘叶，金闪光，土崩石 */
function elemFx(c,el,a){const n=Math.round(a*90),s=c.s,all=[c.x,c.y+.06*s,0],box=[1.14*s,1.52*s,.2],bot=[c.x,c.y-.66*s,0],bw=[1.05*s,.1*s,.2];
  if(el==='火')emit({k:5,tex:1,n,life:1,o:all,o2:box,P:[.13*s,0,.55,-1.1],V:[.2,1.4,.2,.05],c:COLP.fire});
  else if(el==='水'){emit({k:5,tex:2,n:n*.7,life:1.1,o:bot,o2:bw,P:[.04*s,0,.25,4.4],V:[1,2.5,.3,0],c:COLP.water});ring({x:c.x,y:c.y,s:3*s,c:[.3,.7,1],a:.5*a,d:.7})}
  else if(el==='木')emit({k:5,tex:3,n:n*.6,life:1.9,o:all,o2:[1.5*s,1.7*s,.3],P:[.055*s,0,.4,.5],V:[.8,.45,.3,.12],c:COLP.wood});
  else if(el==='金')emit({k:5,tex:4,n:n*.5,life:.85,o:all,o2:[1.32*s,1.72*s,.1],P:[.1*s,0,.55,0],V:[.08,.08,0,0],c:COLP.metal});
  else emit({k:5,tex:5,n:n*.6,life:1.2,o:bot,o2:bw,P:[.055*s,0,.12,5.6],V:[1.2,2.2,.3,0],c:COLP.earth})}
function altFx(c){c.foil=1;ui.pop(c,'异彩',5);sfx.bell({f:1975.5,g:.07,dur:1.2});sfx.bell({t:(audio.s?audio.s.t:0)+.07,f:2637,g:.06,dur:1.2});sfx.bell({t:(audio.s?audio.s.t:0)+.14,f:3136,g:.05,dur:1.2});
  emit({k:5,tex:4,n:40,life:1,o:[c.x,c.y,0],o2:[1.3*c.s,1.7*c.s,.1],P:[.11*c.s,0,.6,0],V:[.05,.05,0,0],c:[[1,.7,1],[.6,.9,1],[.8,1,.7]]})}
/* —— 新的一包 —— */
const mkPack=ser=>({ser,x:0,y:0,y0:0,z:0,rx:0,ry:0,rz:0,s:1,tear:0,dir:1,open:0,sq:0,leak:0,leakC:[1,.95,.86],leakRb:0,hint:1,lit:.95,vis:true,strip:true,stA:1,fly:null,behind:false,tx:0,ty:0,tz:0,idle:false});
function prepHits(P){if(P.prep||!audio.s)return;P.prep=true;setTimeout(()=>{for(const c of P.cards)if(c.q>=2)prepCine(['sr','ssr','ur'][c.q-2],BY[c.id].el,BY[c.id].ser)},80)}
function preload(P){P.cards.forEach(c=>raw(c.id).catch(()=>{}));tex('p-'+P.ser).catch(()=>{});for(const c of P.cards)if(c.q===4)artTex(BY[c.id].ser)}
const slim=P=>{const c={ser:P.ser,god:P.god,cards:P.cards.map(c=>({id:c.id,q:c.q,alt:c.alt})),hint:P.hint};if(P.t){c.t=1;c.d=P.d;c.p=P.p}return c};
async function newPack(){setMode('in');const ser=curSer(),P=DU?chk(DU.P,ser)||rollPack(ser,EVEN):ST.next&&ST.next.ser===ser?ST.next:pend(ser)||rollPack(ser);if(DU)DU.P=slim(P);else{ST.next=null;SAVE.cur=slim(P)}save();ST.P=P;ST.cs=[];ST.idx=0;ST.gain=0;ST.await=false;ui.wait(false);ST.busy=false;ST.skip=false;ST.cine=null;ST.goal=0;S.cards=[];S.spr=[];S.num=null;S.art=null;
  S.st.acc=SERC[ser];S.st.ray=0;S.st.dark=0;S.st.spot=1;ui.pity();preload(P);AT.pin=new Set(P.cards.map(c=>c.id));
  P.ready=Promise.all([need('back'),...P.cards.map(c=>need(c.id))]).catch(()=>{});await tex('p-'+ser).catch(()=>{});if(ST.P!==P)return;
  const o=lay(),p=S.pack=mkPack(ser),h=P.hint;p.leakC=h?[1,.66,.18]:[1,.93,.8];p.leakRb=h===2?1:0;p.lk=h?1:.5;p.s=o.ps;p.y=p.y0=-o.vh/2-1.3;p.rz=.28;p.ry=-.7;sfx.whoosh({dur:.35,up:false,g:.09});
  timeline().to(0,.6,p,{y0:o.py,rz:0,ry:0},EZ.back).at(.3,()=>{sfx.packDrop()}).at(.6,()=>{if(ST.P===P&&ST.mode==='in'){p.idle=true;prepHits(P);if(P.t){p.dir=P.d;p.tear=P.p;p.leak=(.3+.7*p.tear)*p.lk;p.open=.4*p.tear;setMode('tear');ui.hint('接着撕')}else{setMode('ready');ui.hint(DU?duName(duWho())+'，横着一撕':SAVE.packs?'':'按住卡包，横着一撕')}}});prepHits(P)}
function setSeries(ser){if(ST.mode!=='ready'||ser===curSer()||(S.pack&&S.pack.tear>0))return false;if(DU){DU.who[duWho()].ser=ser;DU.P=null}else{SAVE.ser=ser;ST.next=null}save();setMode('in');const p=S.pack;p.idle=false;sfx.swish();sfx.serId(ser);to(p,.26,{y0:p.y0-3.2,rz:-.3},EZ.in2,()=>newPack());return true}
/* —— 撕 —— */
const NOTCH=36,SOX=.005,SOY=.011;
const tearFront=()=>{const p=S.pack;return[p.x+p.dir*(p.tear-.5)*1.08*p.s,p.y+.742*p.s]};
function tearFx(k){const [x,y]=tearFront();emit({k:0,n:6,life:.4,o:[x,y,.12],o2:[.012,.012,0],P:[.011,.8+k,3.2,2.6],c:COLP.gold,front:true});
  if(Math.random()<.6)emit({k:5,tex:6,n:2,life:1,o:[x,y,.1],o2:[.03,.02,.05],P:[.013,0,0,3.4],V:[.6,.5,.3,.02],c:[[1,.92,.62],[.9,.7,.36],[.5,.36,.16]],front:true})}
function tearTo(t){const p=S.pack,now=performance.now(),d=ST.ts||(ST.ts={lt:now,sp:0}),dt=Math.max(4,now-d.lt)/1000;d.sp=mix(d.sp,(t-p.tear)/dt,.5);d.lt=now;
  const n0=Math.floor(p.tear*NOTCH),n1=Math.floor(t*NOTCH),k=clamp(d.sp/2.4);p.tear=t;sfx.tearTo(t,k);
  for(let n=n0;n<n1;n++){sfx.tearTick(t,k);haptic(5);tearFx(k);p.tz=-p.dir*(.012+.02*k)*(n%2?1:.4)}
  p.leak=Math.max(p.leak,(.3+.7*t)*p.lk);p.open=.4*t;if(t>=1)finishTear()}
function autoTear(){const p=S.pack;if(!p||(ST.mode!=='ready'&&ST.mode!=='tear'))return;setMode('tear');ui.hint('');if(!p.tear)p.dir=1;commit();sfx.tearStart();const a=p.tear;tween(.46*(1-a)+.12,k=>{if(ST.mode==='tear')tearTo(Math.max(p.tear,mix(a,1,k)))},EZ.in2)}
async function finishTear(){const p=S.pack,P=ST.P;setMode('open');ui.hint('');ST.ts=null;p.idle=false;p.tx=p.ty=p.tz=0;sfx.tearEnd();sfx.tearSnap();haptic(24);shake(.012);
  const [fx,fy]=tearFront();emit({k:0,n:70,life:.65,o:[fx,fy,.1],o2:[.04,.04,0],P:[.014,1.9,2.6,2.2],c:COLP.gold,front:true});
  const f=p.fly={x:0,y:0,z:.02,rx:0,ry:0,rz:0},dir=p.dir;timeline().tw(0,.9,(k,r)=>{const t=r*.9;f.x=dir*(.6*t+.4*t*t);f.y=1.0*t-3.4*t*t;f.z=.1+.6*t;f.rz=-dir*2.4*t;f.rx=1.6*t;p.stA=1-ss(.5,1,r)},EZ.lin).at(.92,()=>{p.strip=false});
  const h=P.hint;to(p,.25,{leak:h?2.0:.8,open:1,sq:0,rx:0,ry:0,rz:0});
  if(h){sfx.omen(h+2);haptic([16,50,26]);S.key=h===2?[.9,.8,1,1.2]:[1,.75,.3,1.2];emit({k:5,tex:4,n:h===2?70:44,life:1,o:[p.x,p.y+.8*p.s,0],o2:[1.0*p.s,.3,.1],P:[.09,0,.5,-.6],V:[.3,.9,0,0],c:h===2?[[1,.6,.95],[.5,.85,1],[.8,1,.6]]:COLP.gold,front:true})}
  if(DU)ST.total=P.cards.reduce((n,c)=>n+PTS[c.q],0);else{ST.total=account(SAVE,P);SAVE.cur=null;save();ui.book();ST.next=rollPack(SAVE.ser);preload(ST.next)}
  await wait(h?.42:.2);await P.ready;if(ST.P!==P)return;if(P.god)await godIntro(p);
  /* 五张卡从口子里升出来，卡包往下退 */
  const o=lay(),y0=p.y-.1*p.s,cs=ST.cs=P.cards.map((c,i)=>newCard({id:c.id,q:c.q,alt:c.alt?1:0,isNew:c.isNew,newAlt:c.newAlt,frag:c.frag||0,i,x:p.x+i*.004,y:y0,z:-.02-i*.012,s:.9*p.s,face:c.q>=2?1:0,foil:c.q>=2?1:0,sh:0}));S.cards=cs.slice();sfx.slideOut();
  const py=p.y0;timeline().tw(0,.46,k=>{cs.forEach((c,i)=>{c.y=mix(y0,p.y+.74*p.s,k)-i*.003})},EZ.out5)
    .tw(.24,.5,k=>{p.y0=p.y=mix(py,-o.vh/2-1.4,k);p.rz=-.14*k;p.leak=(h?2:.8)*(1-k)},EZ.in2)
    .tw(.36,.44,(k,r)=>{cs.forEach((c,i)=>{if(c.x1==null){c.x1=c.x;c.y1=c.y;c.s1=c.s}c.x=mix(c.x1,i*SOX,k);c.y=mix(c.y1,o.cy-i*SOY,k);c.s=mix(c.s1,o.cs,k)})},EZ.back)
    .at(.84,()=>{S.pack=null;cs.forEach(c=>{c.sh=.5});startPeel()})}
async function godIntro(p){const q={k:'shenbao',x:0,y:p.y+.2,w:Math.min(1.15,lay().vw*.8),s:2.6,a:0,sw:-1,rb:.6,z:.3};S.spr.push(q);sfx.upgrade({step:3});sfx.crowd({dur:2,g:.07});haptic([40,40,90]);const l0=p.lit;
  timeline().to(0,.12,p,{lit:.3}).to(1.1,.3,p,{lit:l0}).tw(0,.1,k=>{q.s=mix(2.6,.94,k);q.a=k},EZ.in2).at(.1,()=>{shake(.04);kick(.05);wave(0,q.y,1,1.4);ring({x:0,y:q.y,s:6,c:[1,1,1],rb:1,a:1,d:.8});emit({k:0,n:500,life:1.2,o:[0,q.y,0],o2:[1,.5,0],P:[.016,3,2.4,1.2],c:COLP.gold,front:true});coin({k:0,n:70,o:[0,q.y,-.4],o2:[.3,0,0],P:[1.6,3.4,5.2,0],life:2.6})})
    .tw(.1,.22,k=>{q.s=mix(.94,1,k)},EZ.back).tw(.2,.7,k=>{q.sw=mix(-.6,2.6,k)},EZ.io).tw(1.15,.25,k=>{q.a=1-k;q.s=1+.3*k},EZ.in2).at(1.42,()=>{S.spr=S.spr.filter(x=>x!==q)});await wait(1.3)}
/* —— 搓卡：最上面那张往旁边一搓，下面那张就露出来 —— */
const cur=()=>ST.cs[ST.idx];
function startPeel(){setMode('peel');ST.idx=0;ST.run=0;sfx.bedOn();sfx.grooveOn({lv:0});onTop()}
function onTop(){const c=cur(),b=BY[c.id];ui.count(ST.idx);c.z=.0;
  if(c.face){if(c.q===2){ST.busy=true;timeline().at(ST.skip?.02:.2,()=>srShow(c))}
    else{if(ST.skip){ST.skip=false;ui.mode('peel')}ST.await=true;ui.wait(true);ST.pulse=0;sfx.grooveOff();sfx.bedTo(3,5);ui.hint('点一下，揭晓');c.glowC=GOLD;c.gk=4.5;S.st.box=[c.x,c.y,c.s,0];S.st.rayC=[1,.7,.22];S.st.rb=0;S.st.focus=2.2;to(S.st,.4,{ray:.26})}}
  else{reveal01(c);if(ST.skip)timeline().at(.1,()=>{if(ST.skip&&cur()===c&&!ST.busy)flingTo(c)})}}
function reveal01(c){const b=BY[c.id],i=ST.idx;addPts(PTS[c.q],c);
  if(c.q===0){ST.run=0;sfx.nTick(i);haptic(6);c.sweep=-1.3;c.swA=.3;own(c,to(c,.5,{sweep:1.3},EZ.io))}
  else{sfx.rGlint(b.el,ST.run++,b.ser);haptic(14);c.glow=1;c.glowC=RC[1];c.foil=.4;own(c,to(c,.9,{glow:.2}));c.sweep=-1.3;c.swA=.9;own(c,to(c,.55,{sweep:1.3},EZ.io));S.key=[.3,.55,1,.9];sfx.grooveLv(1);
    if(!ST.skip){emit({k:0,n:80,life:.75,o:[c.x,c.y,0],o2:[c.s,1.4*c.s,0],P:[.012,1.2,3,1.2],c:COLP.blue});ring({x:c.x,y:c.y,s:2.8*c.s,c:RC[1],a:.5,d:.5});elemFx(c,b.el,.35)}}
  if(c.alt)altFx(c)}
function under(r,d){const n=ST.cs[ST.idx+1];if(!n)return;const lv=n.q;n.glow=[0,.5,.8,1.15,1.15][lv]*r;n.glowC=lv>=3?GOLD:RC[lv];n.gk=lv>=3?4.5:7;
  if(lv>=3){S.st.box=[n.x,n.y,n.s,0];S.st.rayC=[1,.7,.22];S.st.rb=0;S.st.focus=2.2;S.st.ray=.3*r}
  if(lv>=2&&r>.3&&d&&!d.om){d.om=true;sfx.omen(lv);haptic(lv>2?[14,60,22]:12)}}
function flingTo(c,vx=0,vy=0){const o=lay(),i=ST.idx,fast=ST.skip,x0=c.x,y0=c.y,s0=c.s,r0=c.rz,tx=o.tx(i),ty=o.ty,mx=x0+vx*.14+(vx||vy?0:(i%2?-.45:.45)),my=y0+vy*.14+.12;ST.busy=true;sfx.flick();haptic(7);c.z=.06;drop(c);c.swA=0;c.s=s0;
  if(c.tag){const q=c.tag;c.tag=null;tween(.15,k=>{q.a=1-k},EZ.out,()=>{S.spr=S.spr.filter(x=>x!==q)});ST.cs.forEach((x,j)=>{if(j<i)to(x,.2,{a:1})})}
  tween(fast?.13:.33,k=>{const a=1-k;c.x=a*a*x0+2*a*k*mx+k*k*tx;c.y=a*a*y0+2*a*k*my+k*k*ty;c.s=mix(s0,o.ts,k);c.rz=mix(r0,(i-2)*.03,k);c.ry=0;c.rx=0},EZ.io,()=>{c.z=-.2-i*.002;c.sh=0;c.glow=0;c.line=0;c.foil=Math.min(c.foil,.5);sfx.trayLand(i);haptic(5);ST.busy=false;ST.idx++;if(ST.idx>=ST.cs.length)toResult();else onTop()});
  to(S.st,.2,{ray:0});ST.cs.forEach((n,j)=>{if(j>i)to(n,.2,{x:(j-i-1)*SOX,y:o.cy-(j-i-1)*SOY})})}
function skipAll(){if(ST.mode!=='peel'||ST.await||ST.skip)return;ST.skip=true;ui.hint('');const c=cur();if(c&&!ST.busy&&!ST.drag)flingTo(c)}
/* 史诗：翻面，紫电从两肩劈下来 */
function srShow(c){const b=BY[c.id],fast=ST.skip,K=fast?null:playCine('sr',b.el,b.ser),tl=own(c,timeline()),X=c.x,Y=c.y,s=c.s,H=.13;if(K)tl.clock=K.clock;else{sfx.rGlint(b.el,ST.run,b.ser)}ST.run++;ST.busy=true;sfx.grooveLv(2);
  tl.tw(0,H,k=>{c.ry=PI*k;c.s=s*(1+.1*Math.sin(k*PI))},EZ.io)
    .at(H,()=>{c.face=0;c.ry=0;c.foil=1;c.glowC=RC[2];c.glow=1.5;c.gk=5;c.swA=1;c.sweep=-1.3})
    .at(H,()=>{haptic([24,30,34]);addPts(888,c);if(fast)return;shake(.022);kick(.03);wave(X,Y,.7,1.6);S.key=[.6,.3,1,1.3];ring({x:X,y:Y,s:3.8*s,c:RC[2],a:.9,d:.6});
      emit({k:0,n:260,life:.9,o:[X,Y,0],o2:[s,1.4*s,0],P:[.014,2.2,2.8,1.4],c:COLP.vio});bolt(X-1.5*s,Y+1.8*s,X-.44*s,Y+.68*s,{c:[.7,.45,1],w:.045});bolt(X+1.5*s,Y+1.8*s,X+.44*s,Y+.68*s,{c:[.7,.45,1],w:.045});elemFx(c,b.el,.8)},true)
    .tw(H,.5,k=>{c.s=s*mix(1.1,1,k)},EZ.back).tw(H,1.1,k=>{c.glow=mix(1.5,.3,k)}).tw(H+.03,.6,k=>{c.sweep=mix(-1.3,1.3,k)},EZ.io);
  if(c.alt)tl.at(H+.2,()=>altFx(c),true);
  if(fast){tl.at(H+.1,()=>{ST.busy=false;if(ST.skip)flingTo(c)});return}
  const q={k:'shishi',x:X,y:Y-.89*s,w:.78*s,s:2,a:0,sw:-1,z:.05};
  tl.at(H+S16*2-.05,()=>{S.spr.push(q);c.tag=q;ST.cs.forEach((x,j)=>{if(j<ST.idx)to(x,.12,{a:.22})})}).tw(H+S16*2-.05,.08,k=>{q.s=mix(2,.95,k);q.a=k},EZ.in2).at(H+S16*2+.03,()=>{shake(.012);haptic(14)},true).tw(H+S16*2+.03,.2,k=>{q.s=mix(.95,1,k)},EZ.back).tw(H+S16*2+.1,.6,k=>{q.sw=mix(-.6,2.6,k)},EZ.io)
    .at(.6,()=>{ST.busy=false;ui.hint('')})}
/* —— 开大奖：画面照着声音的钟走，每一下都落在同一个鼓点上 —— */
function startCine(c){const b=BY[c.id],ur=c.q===4,kind=ur?'ur':'ssr',o=lay();ST.await=false;ui.wait(false);setMode('cine');ui.hint('');sfx.bedOff(.2);sfx.grooveOff();sfx.rubEnd();haptic(10);
  const K=playCine(kind,b.el,b.ser),tl=timeline({keep:true});tl.clock=K.clock;ST.tl=tl;ST.cine={c,kind,el:b.el,ser:b.ser,hit:K.meta.hit,can:false,sway:false};
  const X=0,Y=o.hy,s=o.hs,oth=ST.cs.filter(x=>x!==c);S.cam.ax=X;S.cam.ay=Y;S.st.box=[X,Y,s,0];S.st.focus=1.5;c.z=.02;c.glowC=GOLD;c.rb=0;S.st.rayC=[1,.72,.25];S.st.rb=0;(ur?showUR:showSSR)(tl,c,b,X,Y,s,oth)}
function beatFx(tl,c,s,t,g){tl.at(t,()=>{haptic([16,80,12])},true).tw(t,.52,k=>{const e=Math.exp(-k*5)*(1-k);c.s=s*(1+.05*g*e);c.glow=.22+1.0*g*e;c.line=.75+.9*e},EZ.lin)}
function stampRoll(tl,H,key,val,X,Y,s,big){const w=Math.min(big?1.0:.86,lay().vw*.7),sy=Y-.7*s-.25,ny=sy-.30,q={k:key,x:X,y:sy,w,s:2.6,a:0,sw:-1,rb:big?.5:0,lit:1.08,z:.04},t1=H+S16*2;
  tl.at(t1-.07,()=>{S.spr.push(q)}).tw(t1-.07,.09,k=>{q.s=mix(2.6,.93,k);q.a=k},EZ.in2).at(t1+.02,()=>{shake(big?.03:.02);haptic(big?40:26);ring({x:X,y:sy,s:2.6,c:[1,.8,.4],a:.45,d:.4})},true)
    .tw(t1+.02,.22,k=>{q.s=mix(.93,1,k)},EZ.back).tw(t1+.1,.7,k=>{q.sw=mix(-.6,2.6,k)},EZ.io);
  const n={txt:'+0',x:X,y:ny,h:big?.2:.17,a:0,s:1,sw:-9},t0=H+S16*4,d=big?S16*24:S16*10;let last=-1;
  tl.at(t0,()=>{S.num=n}).tw(t0,.1,k=>{n.a=k}).tw(t0,d,(k,r)=>{n.txt='+'+fmt(val*(1-Math.pow(1-r,.588)));const tk=Math.floor(r*d/.052);if(tk!==last){last=tk;n.s=1.06;if(tk%4===0)haptic(4)}n.s=mix(n.s,1,.25)},EZ.lin)
    .at(t0+d,()=>{n.txt='+'+fmt(val)}).at(t0+d,()=>{n.s=1.3;haptic(big?[40,30,60]:30);shake(.016);coin({k:0,n:big?90:36,o:[X,ny,-.3],o2:[.4,0,0],P:[1.6,3.2,5.4,0],s:.062,life:2.4})},true)
    .tw(t0+d,.4,k=>{n.s=mix(1.3,1,k)},EZ.back).tw(t0+d+.02,.8,k=>{n.sw=mix(-.4,2.4,k)},EZ.io);return t0+d}
/* 传说：静一拍 → 两下心跳 → 光往里吸 → 空一拍 → 金光炸开 */
function showSSR(tl,c,b,X,Y,s,oth){const H=1.65;
  tl.to(0,.3,S.st,{dark:.9,spot:.1,ray:0}).to(0,.3,c,{x:X,y:Y,s,glow:.22,line:.75,rz:0}).tw(0,.3,k=>oth.forEach(x=>{x.a=1-k})).to(0,H-.1,S.cam,{zoom:calm?1:1.1},EZ.in2);
  beatFx(tl,c,s,.30,1);beatFx(tl,c,s,.95,1.3);
  tl.at(.95,()=>{emit({k:2,n:320,life:.62,o:[X,Y,0],P:[.016,2.3*s,2.4,0],c:COLP.gold})},true)
    .tw(.97,.58,k=>{c.rz=Math.sin(G.t*70)*.01*k;c.glow=.3+1.2*k*k;S.st.ray=.35*k*k;c.s=s*(1+.02*k)},EZ.lin)
    .at(H-.10,()=>{c.rz=0;c.glow=0;c.line=.25;S.st.ray=0}).tw(H-.09,.09,k=>{c.ry=PI*k;c.s=s*(1+.10*k)},EZ.in2)
    .at(H,()=>{c.face=0;c.ry=0;c.rz=0;c.foil=1;c.line=0;c.glow=1.6;c.gk=3.6;c.swA=1;c.sweep=-1.4;S.st.dark=.5;S.st.spot=.9;S.st.ray=1.25;S.st.focus=1.9;ST.cine.sway=true})
    .at(H,()=>{haptic([60,40,110]);shake(.045);kick(.045);wave(X,Y,1,1.5);S.key=[1,.78,.35,1.8];S.ca=.008;ring({x:X,y:Y,s:4.8*s,c:[1,.75,.3],a:1.1,d:.7});ring({x:X,y:Y,s:7.5*s,c:[1,.6,.2],a:.5,d:1.1,w:.03});
      emit({k:0,n:620,life:1.15,o:[X,Y,0],o2:[s,1.4*s,0],P:[.016,3,2.4,1.6],c:COLP.gold});emit({k:3,tex:6,n:150,life:3.4,o:[X,Y+1.7,-.3],o2:[3.4,.4,.8],P:[.03,.55,1.3,0],c:[[1,.9,.55],[1,.72,.25],[.7,.45,.1]]});
      coin({k:0,n:60,o:[X,Y-.1,-.35],o2:[.3,0,0],P:[1.5,3.4,5.2,0],s:.068,life:2.6});elemFx(c,b.el,1.2);addPts(8888,null,true)},true)
    .tw(H,.55,k=>{c.s=s*mix(1.10,1,k)},EZ.back).tw(H,.5,k=>{c.dim=mix(1.22,1,k)}).tw(H+.02,.7,k=>{c.sweep=mix(-1.4,1.4,k)},EZ.io).to(H,.7,S.cam,{zoom:1},EZ.out).tw(H,2.4,k=>{c.glow=mix(1.6,.55,k);S.st.ray=mix(1.25,.4,k)});
  if(c.alt)tl.at(H+.5,()=>altFx(c),true);const te=stampRoll(tl,H,'chuanshuo',8888,X,Y,s,false);tl.at(H+1.2,()=>{ST.cine.can=true}).at(te+.5,()=>{ui.hint('点一下继续')})}
/* 神话：全黑 → 三下心跳（第二下，金光变彩虹）→ 卡背裂开 → 空一拍 → 卡背碎成光 → 神器成形 → 空一拍 → 神器砸进卡里 */
function showUR(tl,c,b,X,Y,s,oth){const B1=2.90,B2=4.80,ser=b.ser,AS=ser==='gr'?1.2267:1.2027,ay=Y+.11*s,RB=[[1,.6,.92],[.5,.82,1],[.75,1,.6]];
  const A={ser,x:X,y:ay,z:.55,rx:0,ry:-2.6,rz:0,s:.5*s,a:0,gold:1,lit:.9,c:[1,.75,.35]},cb=newCard({id:c.id,face:1,x:X,y:Y,z:.03,s,burn:0,crC:[1,.8,.5],sh:0,tk:0});artTex(ser);
  tl.to(0,.4,S.st,{dark:1,spot:0,ray:0}).to(0,.4,c,{x:X,y:Y,s,glow:.2,line:.8,rz:0}).tw(0,.4,k=>oth.forEach(x=>{x.a=1-k})).to(0,2.7,S.cam,{zoom:calm?1:1.16},EZ.in2);
  beatFx(tl,c,s,.50,1);beatFx(tl,c,s,1.20,1.25);beatFx(tl,c,s,1.70,1.5);
  tl.at(1.20,()=>{ring({x:X,y:Y,s:3.6*s,c:[1,1,1],rb:1,a:.8,d:.7});emit({k:6,n:140,life:.8,o:[X,Y,0],P:[.012,1.7,3,0],c:RB})},true).tw(1.20,.25,k=>{c.rb=k;S.st.rb=k})
    .at(1.70,()=>{emit({k:2,n:420,life:1.08,o:[X,Y,0],P:[.016,2.6*s,3.2,0],c:RB})},true)
    .tw(1.72,1.03,k=>{c.crack=k;c.crC=[1,.86,.6];c.rz=Math.sin(G.t*75)*.014*k;c.glow=.3+1.3*k*k;S.st.ray=.45*k*k;c.s=s*(1+.03*k)},EZ.lin)
    .at(2.75,()=>{c.rz=0;c.glow=0;c.line=.2;S.st.ray=0;c.crack=.3})
    /* 第一爆 */
    .at(B1,()=>{c.face=0;c.ry=0;c.s=s;c.dim=.035;c.foil=0;c.crack=0;c.line=1;c.glow=.5;c.gk=6;S.art=A})
    .at(B1,()=>{S.cards.push(cb);S.ts=.25;haptic([70,40,120]);shake(.05);kick(.07);wave(X,Y,1,1.3);S.key=[.9,.8,1,1.6];S.ca=.01;ring({x:X,y:Y,s:5.4*s,c:[1,1,1],rb:1,a:1.1,d:.9});
      emit({k:0,n:700,life:1.5,o:[X,Y,0],o2:[s,1.4*s,0],P:[.016,2.6,2.2,.6],c:RB});
      if(G.tgt[ser])emit({k:4,n:2048,life:1.5,o:[X,Y,0],o2:[X,ay,.55],P:[.014,1.5,0,0],V:()=>[A.ry,A.s,0,0],tg:G.tgt[ser],c:[[1,.96,.82],[1,.76,.3],[1,.62,.2]],front:true})},true)
    .tw(B1,.6,k=>{cb.burn=k}).at(B1+.62,()=>{rm(cb)}).tw(B1,.5,k=>{S.ts=mix(.25,1,k*k)},EZ.lin)
    .tw(B1,1.5,k=>{A.s=mix(.5,.86,k)*s;A.ry=mix(-2.6,.4,k)},EZ.out).tw(B1+.85,.6,k=>{A.a=k},EZ.io).tw(B1+1.25,.45,k=>{A.gold=1-k},EZ.io)
    .tw(B1+1.5,B2-.12-B1-1.5,k=>{A.ry=mix(.4,-.25,k);A.s=mix(.86,.98,k)*s;A.y=ay+Math.sin(k*PI)*.03},EZ.io)
    .tw(B1,B2-.12-B1,(k,r)=>{if(calm)return;S.cam.yaw=Math.sin(r*PI*1.5)*.3*(1-r*.3);S.cam.pit=.09*Math.sin(r*PI);S.cam.zoom=mix(1.16,1.26,r)},EZ.lin)
    .tw(B1+.3,1.2,k=>{S.st.ray=.3*k;c.glow=.5+.4*k},EZ.io)
    /* 空一拍：往后一缩，再砸下去 */
    .tw(B2-.12,.09,k=>{A.z=mix(.55,1.1,k);A.s=mix(.98,.9,k)*s;A.ry=-.25*(1-k);A.y=ay;S.st.ray=.3*(1-k);c.glow=.9*(1-k);S.cam.yaw*=(1-k);S.cam.pit*=(1-k)},EZ.out)
    .tw(B2-.03,.03,k=>{A.z=mix(1.1,.03,k);A.s=mix(.9,AS,k)*s},EZ.in2)
    .at(B2,()=>{S.cam.yaw=0;S.cam.pit=0;c.dim=1;c.foil=1;c.line=0;c.glow=1.8;c.gk=3.2;c.rb=1;c.swA=1;c.sweep=-1.4;S.st.dark=.45;S.st.spot=1;S.st.ray=1.5;S.st.rb=1;S.st.focus=1.6;S.ts=1;ST.cine.sway=true})
    .at(B2,()=>{haptic([90,40,180,60,90]);shake(.07);kick(.06);wave(X,Y,1.2,1.4);S.key=[1,.9,.7,2.2];S.ca=.014;ring({x:X,y:Y,s:5.8*s,c:[1,1,1],rb:1,a:1.3,d:.8});ring({x:X,y:Y,s:9.5*s,c:[1,.8,.4],a:.7,d:1.3,w:.03});
      emit({k:0,n:1000,life:1.5,o:[X,Y,0],o2:[s,1.4*s,0],P:[.018,3.6,2.2,1.4],c:COLP.gold});emit({k:0,n:500,life:1.8,o:[X,Y,0],o2:[s,1.4*s,0],P:[.014,2.4,1.8,.6],c:RB});
      emit({k:3,tex:6,n:360,life:5,o:[X,Y+1.8,-.4],o2:[4.4,.5,1],P:[.034,.6,2.2,0],c:[[1,.92,.6],[1,.74,.26],[.75,.5,.12]]});
      coin({k:0,n:150,o:[X,Y-.1,-.4],o2:[.35,0,0],P:[1.9,3.9,5.2,0],s:.072,life:3});coin({k:1,n:260,o:[X,Y+2,0],o2:[4.6,-1.2,-.25],P:[0,1.5,3.2,3.4],s:.066,life:3.4});elemFx(c,b.el,1.6);addPts(88888,null,true)},true)
    .tw(B2,.08,k=>{A.a=1-k}).at(B2+.09,()=>{S.art=null}).tw(B2,.6,k=>{c.s=s*mix(1.14,1,k)},EZ.back).tw(B2,.45,k=>{c.dim=mix(1.25,1,k)}).tw(B2+.02,.8,k=>{c.sweep=mix(-1.4,1.4,k)},EZ.io)
    .to(B2,.8,S.cam,{zoom:1},EZ.out).tw(B2,3,k=>{c.glow=mix(1.8,.7,k);S.st.ray=mix(1.5,.4,k)})
    .at(B2+S16*8,()=>{shake(.04);haptic([50,30,80]);S.key=[1,.85,.5,1.4];ring({x:X,y:Y,s:6.2*s,c:[1,1,1],rb:1,a:.8,d:.8});coin({k:0,n:110,o:[X,Y-.2,-.4],o2:[.35,0,0],P:[2.1,4.2,5.2,0],s:.072,life:3})},true);
  if(c.alt)tl.at(B2+.6,()=>altFx(c),true);const te=stampRoll(tl,B2,'shenhua',88888,X,Y,s,true);tl.at(B2+1.6,()=>{ST.cine.can=true}).at(te+.5,()=>{ui.hint('点一下继续')})}
function cineTap(){const C=ST.cine,tl=ST.tl;if(!C||!tl)return;
  if(tl.t<C.hit-.25){const K=playCine(C.kind,C.el,C.ser,C.hit-.07);S.em=S.em.filter(e=>e.k===1);tl.seek(C.hit-.07);tl.clock=K.clock;S.ts=1;return}       // 不想等：直接跳到开奖那一下
  if(C.can)endCine()}
function endCine(){const C=ST.cine,c=C.c;ST.cine=null;ST.tl.kill();ST.tl=null;ui.hint('');S.ts=1;const sp=S.spr.slice(),n=S.num;tween(.22,k=>{sp.forEach(q=>{q.a=1-k});if(n)n.a=1-k},EZ.out,()=>{S.spr=S.spr.filter(q=>!sp.includes(q));if(S.num===n)S.num=null});
  to(S.st,.45,{dark:0,spot:1,ray:0});to(S.cam,.3,{zoom:1,yaw:0,pit:0});ST.cs.forEach(x=>{if(x!==c)to(x,.3,{a:1})});to(c,.3,{glow:.4,rx:0,ry:0});S.art=null;setMode('peel');ST.busy=false;flingTo(c)}
/* —— 结果 —— */
function resPos(o,bi){const rest=ST.cs.map((c,i)=>i).filter(i=>i!==bi);return ST.cs.map((c,i)=>i===bi?{x:0,y:o.ry,s:o.rs}:{x:o.rx2(rest.indexOf(i)),y:o.ry2,s:o.rs2})}
function toResult(){setMode('settle');sfx.grooveOff();sfx.bedOff(.8);ui.hint('');ST.skip=false;const o=lay(),cs=ST.cs;let bi=0;cs.forEach((c,i)=>{if(c.q>=cs[bi].q)bi=i});ST.best=bi;const R=resPos(o,bi);
  cs.forEach((c,i)=>{const big=i===bi;c.z=big?.02:-.02;c.sh=.5;c.foil=c.q>=2||c.alt?1:c.q?.4:0;timeline().to(big?0:.04+.03*i,.5,c,{x:R[i].x,y:R[i].y,s:R[i].s,rz:0,rx:0,ry:0,a:1},EZ.out5)});
  const b=cs[bi];if(b.q>=3){S.st.box=[0,o.ry,o.rs,0];S.st.rayC=[1,.72,.25];S.st.rb=b.q>3?1:0;S.st.focus=2;to(S.st,.6,{ray:.42})}b.glowC=b.q>=3?GOLD:RC[b.q];b.rb=b.q>3?1:0;b.gk=5;to(b,.5,{glow:[.05,.25,.4,.6,.75][b.q]});
  const more=ST.total-ST.gain;if(more>0){ST.gain+=more;if(DU)duGain();else{ST.pshow+=more;ui.pts(ST.pshow)}}if(DU)duDone(ST.total,b);sfx.settle();
  timeline().at(.52,()=>{if(ST.mode==='settle'){setMode('result');(DU?ui.duRes:ui.result)(ST.gain,cs,bi)}})}
function again(){if(ST.mode==='final'){duRematch();return}if(ST.mode!=='result')return;stopCine(.25);sfx.cut(.2);sfx.tap();setMode('in');ST.cs.forEach((c,i)=>to(c,.26,{y:c.y+2.8,a:0},EZ.in2));to(S.st,.3,{ray:0});timeline().at(.22,()=>{S.cards=[];if(DU)duNext();else newPack()})}
/* —— 图鉴里点一张：拿在手上看 —— */
async function inspect(id,alt){if(ST.insp||!(ST.mode==='ready'||ST.mode==='result'))return;const b=BY[id],I=ST.insp={mode:ST.mode,cards:S.cards,vis:S.pack?S.pack.vis:null,ray:S.st.ray,rb:S.st.rb,box:S.st.box.slice(),pin:AT.pin};AT.pin=new Set([...(AT.pin||[]),id]);setMode('inspect');
  await Promise.all([need(id),need('back')]).catch(()=>{});if(ST.insp!==I)return;const o=lay(),s=Math.min(1.05,(o.yT-o.b0-76*o.u)/1.4,o.vw-.2),y=(o.yT+o.b0+64*o.u)/2;
  const c=newCard({id,q:b.q,alt:alt?1:0,x:0,y,s:s*.8,a:0,foil:b.q>=2||alt?1:b.q?.4:0,glowC:b.q>=3?GOLD:RC[b.q],rb:b.q>3?1:0,glow:[.08,.3,.45,.65,.8][b.q],gk:5});I.c=c;if(S.pack)S.pack.vis=false;S.cards=[c];to(c,.35,{s,a:1},EZ.back);S.st.box=[0,y,s,0];S.st.rayC=[1,.72,.25];S.st.rb=b.q>3?1:0;S.st.focus=2;S.st.ray=b.q>=3?.4:0}
/* —— 合成：碎片够了，在图鉴里挑一张还没有的。合成出来的那张当场拿在手上看 —— */
const canCraft=id=>{const b=BY[id];return !!b&&!SAVE.own[id]&&SAVE.sh>=SHC[b.q]};
async function craft(id){if(!canCraft(id)||ST.insp||!(ST.mode==='ready'||ST.mode==='result'))return false;const b=BY[id],lv=b.q;SAVE.sh-=SHC[lv];SAVE.own[id]=1;save();ui.book();
  await inspect(id,false);const I=ST.insp,c=I&&I.c;if(!c)return true;I.made=true;const X=c.x,Y=c.y,s=c.s;c.sweep=-1.3;c.swA=lv?1:.4;own(c,to(c,.6,{sweep:1.3},EZ.io));
  if(lv===0){sfx.nTick(2);haptic(8);return true}                                              // 普通卡不庆祝
  haptic(lv>=3?[30,40,60]:[14,30,20]);ring({x:X,y:Y,s:(2.8+.4*lv)*s,c:lv>=3?GOLD:RC[lv],a:.7,d:.6});emit({k:0,n:60+70*lv,life:.9,o:[X,Y,0],o2:[s,1.4*s,0],P:[.013,1.4+.3*lv,2.8,1.3],c:lv>=3?COLP.gold:lv===2?COLP.vio:COLP.blue});elemFx(c,b.el,.3+.12*lv);
  if(lv===1)sfx.rGlint(b.el,0,b.ser);else{sfx.forge(lv,b.el,b.ser);if(lv>=3){shake(.02);kick(.03)}}return true}
function closeInspect(){const I=ST.insp;if(!I)return;ST.insp=null;if(I.made)sfx.cut(.25);S.cards=I.cards;AT.pin=I.pin;if(S.pack&&I.vis!=null)S.pack.vis=I.vis;S.st.ray=I.ray;S.st.rb=I.rb;S.st.box=I.box;setMode(I.mode);if(I.mode==='result')ui.result(ST.gain,ST.cs,ST.best)}
const focusCard=()=>ST.insp?ST.insp.c:ST.mode==='result'?ST.cs[ST.best]:ST.mode==='final'?S.cards.find(c=>c.win):ST.cine&&ST.cine.sway?ST.cine.c:null;
/* —— 手势 —— */
function down(e){const m=ST.mode,x=e.clientX,y=e.clientY;
  if(m==='ready'||m==='tear'){const p=S.pack;if(!p)return;const w=unproj(x,y);if(Math.abs(w[0]-p.x)>.7*p.s||Math.abs(w[1]-p.y)>1.05*p.s)return;
    ST.drag={k:'tear',x0:x,lx:x,base:p.tear,moved:false,on:Math.abs(w[0]-p.x)<=.57*p.s};ST.goal=p.tear;   // on：按在卡包本身上（旁边那一圈只是给手指起步用的）
   ST.ts=null;sfx.foilGrab();haptic(8);to(p,.12,{sq:1});p.ty=(w[0]-p.x)*.14;p.tx=-(w[1]-p.y)*.05;sfx.bedOn();return}
  if(m==='peel'){const c=cur();if(!c||ST.busy||ST.skip)return;if(ST.await){ST.drag={k:'tap',x0:x,y0:y,moved:false};return}
    ST.drag={k:'peel',x0:x,y0:y,cx:c.x,cy:c.y,lx:x,ly:y,lt:performance.now(),vx:0,vy:0,r:0,moved:false,om:false};sfx.rubStart();ui.hint('');return}
  if(m==='cine'||m==='result'||m==='inspect'||m==='final')ST.drag={k:'tilt',x0:x,y0:y,moved:false}}
function move(e){const d=ST.drag,x=e.clientX,y=e.clientY,u=pxu();
  if(d.k==='tear'){const p=S.pack;if(!p||(ST.mode!=='ready'&&ST.mode!=='tear'))return;const dx=x-d.x0;if(!d.moved){if(Math.abs(dx)<5)return;d.moved=true;if(!p.tear)p.dir=dx>0?1:-1;commit();sfx.tearStart();setMode('tear');ui.hint('')}
    /* 撕口跟着手指走：手指到哪，就裂到哪 */
    const fwd=(x-d.lx)*p.dir>0;d.lx=x;if(!fwd)return;const L=proj(p.x-.54*p.s,p.y,0)[0],R=proj(p.x+.54*p.s,p.y,0)[0],f=clamp(((p.dir>0?x-L:R-x)/(R-L)+.03)/.93);ST.goal=Math.max(ST.goal||0,f);return}
  if(d.k==='peel'){const c=cur();if(!c||ST.busy)return;const dx=(x-d.x0)*u,dy=-(y-d.y0)*u,now=performance.now(),dt=Math.max(4,now-d.lt)/1000;d.vx=mix(d.vx,(x-d.lx)*u/dt,.5);d.vy=mix(d.vy,-(y-d.ly)*u/dt,.5);d.lx=x;d.ly=y;d.lt=now;if(Math.hypot(dx,dy)>.025)d.moved=true;
    c.x=d.cx+dx;c.y=d.cy+dy*.85;c.rz=-dx*.2;c.ry=dx*.14;c.z=.05;d.r=clamp(Math.hypot(dx,dy)/(.72*c.s));sfx.rubTo(Math.hypot(d.vx,d.vy)/2.6);under(d.r,d);return}
  const dx=(x-d.x0)*u,dy=(y-d.y0)*u;if(Math.hypot(dx,dy)>.03)d.moved=true;if(d.k==='tilt'&&d.moved){const c=focusCard();if(c){c.ry=clamp(dx*1.5,-.8,.8);c.rx=clamp(dy*1.2,-.5,.5)}}}
function release(e){const d=ST.drag;ST.drag=null;if(!d)return;const lost=!!e&&e.type==='pointercancel';   // lost：这一下被系统收走了（来电、从屏幕边缘滑回上一页…），不算数
  if(d.k==='tear'){const p=S.pack;if(!p)return;p.tx=p.ty=0;if(ST.mode!=='ready'&&ST.mode!=='tear')return;to(p,.2,{sq:0});
    /* 轻点卡包 = 帮你撕完。只有点在卡包本身上才算：手掌蹭到屏幕边、点在卡包旁边，都不会把包撕开（一撕就锁定这一包） */
    if(!lost&&((!d.moved&&d.on)||Math.max(p.tear,ST.goal||0)>=.55)){autoTear();return}
    sfx.tearEnd();sfx.foilLet();if(ST.mode==='tear'){ui.hint('接着撕');const c=held();if(c){c.p=+p.tear.toFixed(3);save()}}else sfx.bedOff(.5);return}
  if(d.k==='peel'){const c=cur();sfx.rubEnd();if(!c||ST.busy)return;if(!lost&&(!d.moved||d.r>.4||Math.hypot(d.vx,d.vy)>1.7)){flingTo(c,d.moved?d.vx:0,d.moved?d.vy:0);return}
    const o=lay(),n=ST.cs[ST.idx+1];to(c,.28,{x:d.cx,y:d.cy,rz:0,ry:0},EZ.back);if(n)to(n,.2,{glow:0});to(S.st,.2,{ray:0});return}
  if(d.k==='tap'){if(!lost&&!d.moved&&ST.await&&ST.mode==='peel')startCine(cur());return}
  if(d.k==='tilt'&&!d.moved&&ST.mode==='cine')cineTap()}
function act(){const m=ST.mode;if(ST.P&&!ST.P.prep)prepHits(ST.P);if(m==='ready'||m==='tear')autoTear();else if(m==='peel'){const c=cur();if(ST.await)startCine(c);else if(c&&!ST.busy&&!ST.drag)flingTo(c)}else if(m==='cine')cineTap();else if(m==='result'||m==='final')again();else if(m==='duel')duStart();else if(m==='inspect')closeInspect()}
cv.addEventListener('pointerdown',e=>{if(e.button)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}if(ST.P&&!ST.P.prep)prepHits(ST.P);if(!ST.drag)down(e)});
cv.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')S.tiltT=[(e.clientX/G.W-.5)*2,(e.clientY/G.H-.5)*2];if(ST.drag)move(e)});
cv.addEventListener('pointerup',release);cv.addEventListener('pointercancel',release);cv.addEventListener('contextmenu',e=>e.preventDefault());
if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission!=='function'){let b0=null,g0=null;addEventListener('deviceorientation',e=>{if(e.beta==null||e.gamma==null)return;if(b0==null){b0=e.beta;g0=e.gamma}b0+=(e.beta-b0)*.02;g0+=(e.gamma-g0)*.02;S.tiltT=[clamp((e.gamma-g0)/22,-1,1),clamp((e.beta-b0)/22,-1,1)]})}
/* —— 每一帧：卡包轻轻晃，等你点的那张卡在跳，拿在手上的卡跟着手转 —— */
HOOK.push(dt=>{const p=S.pack,t=G.t;
  if(p&&ST.mode==='tear'&&ST.drag&&ST.drag.k==='tear'&&ST.goal>p.tear)tearTo(Math.min(ST.goal,p.tear+dt*4.2));
  if(p){p.tz*=Math.exp(-dt*14);if(p.idle){const k=ST.drag&&ST.drag.k==='tear'?.35:1,e=1-Math.exp(-dt*9);p.ry=mix(p.ry,(Math.sin(t*.62)*.12+S.tilt[0]*.2)*k+p.ty,e);p.rx=mix(p.rx,(Math.sin(t*.47)*.035-S.tilt[1]*.1)*k+p.tx,e);p.rz=Math.sin(t*.39)*.012*k+p.tz;p.y=p.y0+Math.sin(t*.9)*.012}else p.y=p.y0}
  if(ST.await&&ST.mode==='peel'){const c=cur();ST.pulse+=dt;if(ST.pulse>1.05){ST.pulse=0;sfx.pulse(.36);haptic(12)}const e=Math.exp(-ST.pulse*4.5);c.glow=.7+.6*e;c.s=lay().cs*(1+.02*e);c.line=.45+.5*e}
  const f=focusCard();if(f&&!(ST.drag&&ST.drag.moved)){const k=1-Math.exp(-dt*5);f.ry=mix(f.ry,Math.sin(t*.9)*.2+S.tilt[0]*.25,k);f.rx=mix(f.rx,Math.sin(t*.63)*.06+S.tilt[1]*.15,k)}});
function relayout(){const o=lay(),m=ST.mode,p=S.pack;if(p&&(m==='ready'||m==='tear')){p.s=o.ps;p.y0=o.py}
  if(m==='peel'&&!ST.busy&&!ST.drag)ST.cs.forEach((c,i)=>{if(i<ST.idx){c.x=o.tx(i);c.y=o.ty;c.s=o.ts}else{c.x=(i-ST.idx)*SOX;c.y=o.cy-(i-ST.idx)*SOY;c.s=o.cs}});
  if(m==='result'){const R=resPos(o,ST.best);ST.cs.forEach((c,i)=>{c.x=R[i].x;c.y=R[i].y;c.s=R[i].s});S.st.box=[0,o.ry,o.rs,0];(DU?ui.duRes:ui.result)(ST.gain,ST.cs,ST.best)}
  if(m==='duel')duFan(true);if(m==='final')duPlace(true);
  if(ST.insp&&ST.insp.c){const c=ST.insp.c;c.s=Math.min(1.05,(o.yT-o.b0-76*o.u)/1.4,o.vw-.2);c.y=(o.yT+o.b0+64*o.u)/2;S.st.box=[0,c.y,c.s,0]}}
// ===== 多人对战：一台手机轮流传，每人撕一包，五张卡的点数加起来比大小 =====
// 跟自己玩的记录完全分开：不算图鉴、点数、碎片和保底。没打完的一局记在存档里，中途切出去、重开网页都接得上
const EVEN={packs:9,since:0,ur:1};                      // 每个人的机会都一样：照公开的概率开，没有「第一包」的保证，也没有保底
const NMIN=2,NMAX=8,seats=n=>Array.from({length:n},(_,i)=>i);
const duWho=()=>DU.q[DU.at],nameOf=(nm,i)=>nm||(i+1)+' 号',duName=i=>nameOf(DU.who[i].nm,i);
const gapL=s=>/^[\dA-Za-z]/.test(s)?' '+s:s,gapR=s=>/[\dA-Za-z]$/.test(s)?s+' ':s;      // 中文和数字、英文挨着的时候留一点空
const listOf=a=>{const s=a.map(duName);return s.length<2?s[0]:s.slice(0,-1).join('、')+gapR('')+'和'+gapL(s[s.length-1])};
/* 比大小：先比第一包；同分的人加赛，再比加赛那一包，一直比到分出来 */
const duCmp=(a,b)=>{const x=DU.runs[a],y=DU.runs[b];for(let i=0;i<Math.max(x.length,y.length);i++){const d=(y[i]||0)-(x[i]||0);if(d)return d}return 0};
const duOrder=()=>seats(DU.n).sort((a,b)=>duCmp(a,b)||a-b),duRank=i=>1+seats(DU.n).filter(j=>duCmp(j,i)<0).length;
/* 只有第一名和最后一名要分清楚；中间同分就并列 */
function duTie(){const o=duOrder(),n=o.length,top=o.filter(i=>!duCmp(i,o[0])),low=o.filter(i=>!duCmp(i,o[n-1]));return top.length>1?top:low.length>1?low:null}
/* 这一轮目前要超过谁 */
function duLead(){let b=null;for(let j=0;j<DU.at;j++){const i=DU.q[j],r=DU.runs[i],v=r[r.length-1];if(!b||v>b.v)b={i,v}}return b}
/* 头上那一行：说清楚还差什么。每一句都照数字算出来，不夸大 */
function duAim(){const L=duLead(),g=ST.gain;if(!L)return DU.k?'加赛，你先撕':'你先撕';const nm=duName(L.i);if(!g)return'要超过'+gapR(gapL(nm))+'的 '+fmt(L.v);if(g>L.v)return'已经超过'+gapL(nm);if(g===L.v)return'跟'+gapR(gapL(nm))+'同分';
  const need=L.v-g,left=4-ST.idx,r=PTS.findIndex(p=>p>need);return left>0&&r>0?'再来一张'+RNAME[r]+'，就超过'+gapL(nm):'还差 '+fmt(need)+' 点'}
function duGain(big){const L=duLead();ui.duSum(ST.gain,big);if(L&&!ST.led&&ST.gain>L.v){ST.led=true;if(ST.mode!=='cine'){sfx.crowd({dur:1.8,g:.09});sfx.ding({});haptic([16,40,40])}}ui.duHead()}
/* 存档里那一局还完整才接着玩，坏了就当没有 */
const isInt=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
function duOk(d){try{const n=d.n;if(!isInt(n,NMIN,NMAX)||d.who.length!==n||d.runs.length!==n||!isInt(d.k,0,999))return false;
  for(const w of d.who)if(typeof w.nm!=='string'||w.nm.length>8||!SERN[w.ser]||!isInt(w.win,0,1e6)||(w.best&&(!BY[w.best.id]||BY[w.best.id].q!==w.best.q)))return false;
  for(const r of d.runs)if(!Array.isArray(r)||r.some(v=>!isInt(v,0,5e5)))return false;
  for(const a of[d.q,d.ord])if(!Array.isArray(a)||!a.length||new Set(a).size!==a.length||a.some(i=>!isInt(i,0,n-1)))return false;
  if(d.ord.length!==n||!isInt(d.at,0,d.q.length))return false;return d.at<d.q.length&&!d.k?d.q.slice(0,d.at).every(i=>d.who[i].best):d.who.every((w,i)=>w.best&&d.runs[i].length)}catch(e){return false}}
/* —— 开局前：几个人玩，台上就摆几包 —— */
const DS=(()=>{const d=SAVE.ds;return{n:d&&isInt(d.n,NMIN,NMAX)?d.n:4,nm:seats(NMAX).map(i=>d&&Array.isArray(d.nm)&&typeof d.nm[i]==='string'?d.nm[i].slice(0,8):'')}})();
const keepDS=()=>{SAVE.ds={n:DS.n,nm:DS.nm};save()};
/* 像手里拿着一把牌：先算出整把占多大，再缩到放得下 */
function fanPos(i,n){const o=lay(),top=o.yT,bot=o.b0+264*o.u,R=2.4,at=s=>{const dx=.35*s*Math.min(3,n-1)/Math.max(1,n-1),P=seats(n).map(j=>{const x=dx*(j-(n-1)/2),a=x/R*1.5;return{x,y:-R*(1-Math.cos(a)),rz:-a,s,z:j*.012}});let w=0,hi=-9,lw=9;for(const p of P){const c=Math.cos(p.rz),q=Math.abs(Math.sin(p.rz));w=Math.max(w,Math.abs(p.x)+s*(.54*c+.93*q));hi=Math.max(hi,p.y+s*(.93*c+.54*q));lw=Math.min(lw,p.y-s*(.93*c+.54*q))}return{P,w,hi,lw}};
  let s=.68,f=at(s);while(s>.2&&(f.w>o.vw/2-.05||f.hi-f.lw>top-bot))f=at(s-=.01);const p=f.P[i];p.y+=(top+bot)/2-(f.hi+f.lw)/2;return p}
function duFan(now){const F=(S.fan||[]).filter(p=>!p.out);F.forEach((p,i)=>{const q=fanPos(i,F.length);if(p.mv)p.mv.kill();if(now)Object.assign(p,q);else p.mv=to(p,.34,q,EZ.out5)})}
function duSet(n,first){n=Math.max(NMIN,Math.min(NMAX,n));const was=(S.fan||[]).filter(p=>!p.out).length;DS.n=n;keepDS();ui.duSet();const F=S.fan;
  for(let i=was;i<n;i++){const ser=SERS[i%5][0],p=Object.assign(mkPack(ser),{fan:i,vis:false,y:-G.view[1]/2-1.2,rz:.5});F.push(p);const w=first?.05*i:.04*(i-was);
    tex('p-'+ser).then(()=>{if(p.out||!F.includes(p))return;timeline().at(w,()=>{p.vis=true;if(p.out)return;const k=F.filter(x=>!x.out);const q=fanPos(k.indexOf(p),k.length);if(p.mv)p.mv.kill();p.mv=to(p,.42,q,EZ.back);sfx.packDrop();haptic(6)})}).catch(()=>{})}
  const L=F.filter(p=>!p.out);while(L.length>n){const p=L.pop();p.out=true;if(p.mv)p.mv.kill();to(p,.24,{y:p.y+2.6,rz:p.rz-.4},EZ.in2,()=>{const i=F.indexOf(p);if(i>=0)F.splice(i,1)})}
  if(was)duFan()}
function duOpen(){if(ST.mode!=='ready'||DU||(S.pack&&S.pack.tear>0))return;setMode('duel');ui.hint('');sfx.swish();const p=S.pack;if(p){p.idle=false;to(p,.24,{y0:p.y0-3.2,rz:-.25},EZ.in2,()=>{if(S.pack===p)S.pack=null})}S.fan=[];S.st.acc=[1,.72,.3];timeline().at(.12,()=>{if(ST.mode==='duel')duSet(DS.n,true)})}
function fanOut(up,end){const F=S.fan||[];S.fan=F;F.forEach((p,i)=>{p.out=true;if(p.mv)p.mv.kill();timeline().at(.02*i,()=>to(p,.26,{y:p.y+(up?3:-3),rz:p.rz*1.6},EZ.in2))});timeline().at(.3+.02*F.length,()=>{if(S.fan===F)S.fan=null;end()})}
function duClose(){if(ST.mode!=='duel')return;setMode('in');sfx.swish();fanOut(false,()=>newPack())}
/* 开始：卡包收成一叠，落一下，飞走，第一个人上场 */
function duStart(){if(ST.mode!=='duel')return;const n=DS.n,a=seats(n);setMode('in');sfx.tap();
  DU=SAVE.du={n,k:0,at:0,end:0,q:a.slice(),ord:a.slice(),who:a.map(i=>({nm:DS.nm[i],ser:SERS[i%5][0],win:0,best:null})),runs:a.map(()=>[]),P:null};save();ui.duOn(true);
  const F=(S.fan||[]).filter(p=>!p.out),o=lay();F.forEach((p,i)=>{if(p.mv)p.mv.kill();to(p,.24,{x:(i%2?1:-1)*.012*i,rz:(i%2?1:-1)*.03*(i%3),y:o.cy},EZ.io)});sfx.whoosh({dur:.24,g:.1});timeline().at(.25,()=>{sfx.rip&&sfx.packDrop();haptic(18);shake(.008)}).at(.4,()=>fanOut(true,()=>{if(DU)duTurn()}))}
/* —— 轮到一个人 —— */
function duTurn(){const i=duWho();ST.led=false;ST.gain=0;ST.idx=0;setMode('in');S.num=null;S.st.ray=0;S.st.acc=SERC[DU.who[i].ser];ui.duTurn();const L=duLead(),yy=G.view[1]*.12;ui.banner(duName(i),L?(DU.at===DU.q.length-1?'最后一个撕，':'')+'要超过 '+fmt(L.v):DU.k?'加赛，再撕一包':'你先撕');sfx.stamp(null,false);haptic(22);shake(.014);ring({x:0,y:yy,s:3.4,c:[1,.75,.35],a:.55,d:.6});emit({k:0,n:170,life:.8,o:[0,yy,0],o2:[.9,.2,0],P:[.012,2,2.6,1.4],c:COLP.gold});tex('p-'+DU.who[i].ser).catch(()=>{});timeline().at(.78,()=>{if(DU&&ST.mode==='in')newPack()})}
/* 五张都看完才算数：记下总分和最好的那一张 */
function duDone(tot,c){const i=duWho(),w=DU.who[i];DU.runs[i].push(tot);if(!w.best||c.q>w.best.q)w.best={id:c.id,q:c.q,alt:c.alt?1:0};DU.P=null;DU.at++;DU.last=i;save()}
function duNext(){if(DU.at<DU.q.length){duTurn();return}const t=duTie();if(!t){duFinal();return}DU.q=DU.ord.filter(i=>t.includes(i));DU.at=0;DU.k++;save();duTurn()}
/* —— 排名：赢的一张大的在上面，其余按名次排在下面 —— */
function finLay(){const o=lay(),m=DU.n-1,sm=G.H<640,rows=m>4?2:1,per=Math.ceil(m/rows),yT=o.vh/2-(INS.t+24)*o.u,rb=o.b0+(sm?172:182)*o.u,lab=(sm?39:43)*o.u,g=(sm?8:10)*o.u,nh=sm&&rows>1?0:(sm?34:Math.min(56,G.H*.066))*o.u,av=yT-rb,fix=(nh?nh+g:0)+g+rows*(lab+g),pit=Math.min((o.vw-.08)/per,.5);
  let s=Math.min(.36,pit-.05),big=(av-fix-rows*1.4*s)/1.4;if(big<1.75*s){s=(av-fix)/(1.4*(1.75+rows));big=1.75*s}big=Math.min(big,.98,o.vw-160*o.u);
  const tot=1.4*big+fix+rows*1.4*s,top=(yT+rb)/2+tot/2,y1=top-1.4*big-g-nh/2,rowY=r=>top-1.4*big-(nh?nh+g:0)-g-r*(1.4*s+lab+g)-.7*s;
  return{o,s,big,y0:top-.7*big,ny:y1,nh:nh*.92,pit,at:k=>{const r=Math.floor(k/per),c=k%per,cnt=r<rows-1?per:m-per*(rows-1);return{x:(c-(cnt-1)/2)*pit,y:rowY(r),s}}}}
function duPlace(now){const L=finLay(),W=S.cards.find(c=>c.win);if(!W)return;if(now){W.x=0;W.y=L.y0;W.s=L.big;S.cards.forEach(c=>{if(!c.win)Object.assign(c,L.at(c.k))});if(S.num){S.num.y=L.ny;S.num.h=L.nh}S.st.box=[0,L.y0,L.big,0]}ui.duLabs(L);return L}
async function duFinal(){const o=duOrder(),n=DU.n,D=DU;if(!DU.end){DU.end=1;DU.who[o[0]].win++;save()}setMode('settle');ui.hint('');ui.duHead();S.spr=[];S.num=null;S.pack=null;S.fan=null;S.cards=[];ST.cs=[];S.st.ray=0;S.st.dark=.35;S.st.spot=.5;S.st.acc=SERC[DU.who[o[0]].ser];
  const ids=o.map(i=>DU.who[i].best.id);AT.pin=new Set(ids);sfx.suspense({dur:1});await Promise.all([need('back'),...ids.map(id=>need(id))]).catch(()=>{});if(DU!==D||ST.mode!=='settle')return;
  const L=finLay(),lo=-L.o.vh/2-.9,cs=S.cards=o.map((i,j)=>{const b=DU.who[i].best;return newCard({id:b.id,q:b.q,alt:b.alt,seat:i,win:j===0,last:j===n-1,k:j-1,x:0,y:lo,z:j?-.02:.03,s:L.s,a:j?1:0,foil:b.q>=2||b.alt?1:b.q?.4:0,sh:.5})});ui.duLabs(L);
  const T=timeline(),W=cs[0],b=DU.who[o[0]].best;let t=.1;
  for(let j=n-1;j>0;j--,t+=n>5?.13:.18){const c=cs[j],p=L.at(j-1),jj=j;c.rz=j%2?.4:-.4;T.to(t,.36,c,{x:p.x,y:p.y,rz:0},EZ.back).at(t+.2,()=>{sfx.trayLand(n-1-jj);haptic(6);ui.duLab(jj,true)})}
  const t1=t+.42;T.at(t1-.3,()=>{sfx.whoosh({dur:.3,up:true,g:.16});W.y=L.y0+.5;W.s=L.big*1.7;W.rz=-.12}).tw(t1-.2,.2,k=>{W.a=k;W.s=L.big*mix(1.7,1,k);W.y=L.y0+.5*(1-k);W.rz=-.12*(1-k)},EZ.in2)
    .at(t1,()=>{const big=b.q>=3,X=0,Y=L.y0;S.st.box=[X,Y,L.big,0];S.st.rayC=[1,.72,.25];S.st.rb=b.q>3?1:0;S.st.focus=2;W.glowC=GOLD;W.rb=b.q>3?1:0;W.glow=1.5;W.gk=4.5;W.swA=1;S.key=[1,.8,.4,1.7];sfx.upgrade({step:big?3:2});sfx.crowd({dur:3.2,g:.13});const a=audio.s?audio.s.t:0;sfx.coinRain(a+.15,1.9,30);haptic([50,40,120]);shake(.04);kick(.04);wave(X,Y,.9,1.5);
      ring({x:X,y:Y,s:4.8*L.big,c:[1,.75,.3],a:1,d:.7});ring({x:X,y:Y,s:7.6*L.big,c:[1,.6,.2],a:.5,d:1.1,w:.03});emit({k:0,n:560,life:1.2,o:[X,Y,0],o2:[L.big,1.4*L.big,0],P:[.016,2.9,2.4,1.5],c:COLP.gold});emit({k:3,tex:6,n:170,life:3.6,o:[X,Y+1.5,-.3],o2:[3.2,.4,.8],P:[.03,.55,1.4,0],c:[[1,.9,.55],[1,.72,.25],[.7,.45,.1]]});coin({k:0,n:80,o:[X,Y-.1,-.35],o2:[.3,0,0],P:[1.6,3.6,5.2,0],s:.066,life:2.8});
      ui.duLab(0,true);S.num=L.nh?{txt:fmt(DU.runs[o[0]][0]),x:0,y:L.ny,h:L.nh,a:0,s:1.5,sw:-9}:null})
    .to(t1,.5,S.st,{dark:0,spot:1}).tw(t1,.7,k=>{S.st.ray=.75*k},EZ.out).tw(t1,1.8,k=>{W.glow=mix(1.5,.6,k)}).tw(t1+.8,1.6,k=>{S.st.ray=mix(.75,.4,k)},EZ.io).tw(t1+.02,.7,k=>{W.sweep=mix(-1.4,1.4,k)},EZ.io)
    .tw(t1+.06,.24,k=>{if(S.num){S.num.a=Math.min(1,k*1.4);S.num.s=mix(1.5,1,k)}},EZ.back).tw(t1+.3,.8,k=>{if(S.num)S.num.sw=mix(-.4,2.4,k)},EZ.io);
  const t2=t1+.95,Z=cs[n-1];T.at(t2,()=>{ui.duLab(n-1,true,true);sfx.stamp(null,false);sfx.ding({good:false});haptic(34);shake(.014)}).tw(t2,.3,k=>{Z.dim=mix(1,.42,k);Z.rz=.07*k;Z.foil*=1-.5*k},EZ.back).at(t2+.35,()=>{if(DU===D&&ST.mode==='settle'){setMode('final');if(Math.abs(finLay().y0-L.y0)>.001)duPlace(true);ui.duFinal(o)}})}
/* —— 再来一局：上一局最后一名先撕，照座位往下传 —— */
function duClear(end){stopCine(.25);sfx.cut(.2);setMode('in');$('tags').textContent='';const n=S.num;S.cards.forEach(c=>to(c,.26,{y:c.y+2.8,a:0},EZ.in2));if(n)to(n,.2,{a:0});to(S.st,.3,{ray:0,dark:0,spot:1});timeline().at(.28,()=>{S.cards=[];S.num=null;end()})}
function duRematch(){if(ST.mode!=='final')return;sfx.tap();const n=DU.n,lo=duOrder()[n-1];DU.ord=seats(n).map(j=>(lo+j)%n);DU.q=DU.ord.slice();DU.at=0;DU.k=0;DU.end=0;DU.P=null;DU.runs=seats(n).map(()=>[]);DU.who.forEach(w=>{w.best=null});save();duClear(()=>{if(DU)duTurn()})}
/* 结束：回到自己一个人玩，原来那一包还在 */
function duQuit(){if(!DU||!(ST.mode==='ready'||ST.mode==='result'||ST.mode==='final'))return;sfx.tap();const p=S.pack;DU=null;SAVE.du=null;save();ui.duOn(false);if(p){p.idle=false;to(p,.26,{y0:p.y0-3.2},EZ.in2)}duClear(()=>newPack())}
function duResume(){const d=SAVE.du;if(!d)return false;if(!duOk(d)){SAVE.du=null;save();return false}DU=d;ui.duOn(true);if(DU.at>=DU.q.length)duNext();else duTurn();return true}
HOOK.push(dt=>{if(!S.fan)return;const t=G.t,e=1-Math.exp(-dt*7);S.fan.forEach((p,i)=>{p.ry=mix(p.ry,Math.sin(t*.8+i*.55)*.16+S.tilt[0]*.25,e);p.rx=mix(p.rx,Math.sin(t*.6+i*.4)*.05-S.tilt[1]*.1,e)})});
/* 传手机的时候萤幕不要自己黑掉（浏览器支持才有） */
let lock=null;async function awake(on){try{if(on){if(!lock&&navigator.wakeLock&&!document.hidden){lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null});if(!DU&&lock)lock.release()}}else if(lock)await lock.release()}catch(e){lock=null}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&DU)awake(true)});
/* —— 界面 —— */
let sumNow=0,sumTl=null;
Object.assign(ui,{
  duOn(on){B.toggleAttribute('data-du',on);awake(on);if(!on){ui.pity();chips();$('pts').textContent=fmtP(SAVE.pts)}},
  duSum(v,big){const a=sumNow,e=$('dSum');if(sumTl)sumTl.kill();sumTl=tween(big?1.5:.4,k=>{sumNow=mix(a,v,k);e.textContent=fmt(sumNow)},EZ.out);e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump')},
  duHead(){if(DU.end){$('dWho').textContent='排名';$('dAim').textContent='';return}const L=duLead();$('dAim').textContent=duAim();$('who').classList.toggle('led',!!L&&ST.gain>L.v)},
  duTurn(){const i=duWho();if(sumTl)sumTl.kill();sumNow=0;$('dSum').textContent='0';$('dWho').textContent=duName(i);ui.duHead();ui.pity();chips()},
  banner(a,b){const e=$('turn'),h=el('b',null,a);e.textContent='';e.append(h,el('span',null,b));const f=parseFloat(getComputedStyle(h).fontSize),w=h.scrollWidth,m=h.clientWidth;if(w>m)h.style.fontSize=Math.max(24,Math.floor(f*m/w*.98))+'px';e.classList.remove('on');void e.offsetWidth;e.classList.add('on')},
  duSet(){document.querySelectorAll('#dn button').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n===DS.n))},
  /* 一个人撕完：总分、暂时第几、手机交给谁 */
  duRes(gain,cs,bi){const T=$('tags');T.textContent='';cs.forEach((c,i)=>{if(!c.alt)return;const p=proj(c.x-.5*c.s,c.y+.7*c.s,0),w=el('div','tag'+(i===bi?' big':''),null);w.appendChild(el('b','alt','异彩'));w.style.left=p[0]+'px';w.style.top=p[1]+'px';T.appendChild(w)});
    const i=DU.last,done=DU.q.slice(0,DU.at),v=j=>{const r=DU.runs[j];return r[r.length-1]},up=done.filter(j=>v(j)>v(i)).length,eq=done.filter(j=>j!==i&&v(j)===v(i)),R=$('rName'),g=$('gain'),over=DU.at>=DU.q.length,t=over?duTie():null;R.dataset.q=up?1:3;g.className='';
    if(t){const o=duOrder(),all=t.length===DU.n;R.textContent=listOf(DU.ord.filter(j=>t.includes(j)));R.dataset.q=3;g.textContent=all?'同分，加赛一包':duCmp(t[0],o[0])?'并列最后，加赛一包':'并列第一，加赛一包';$('bAgain').textContent=gapR(duName(DU.ord.find(j=>t.includes(j))))+'先撕'}
    else{R.textContent=fmt(gain)+' 点';const lastNow=up===done.length-1&&up>0;g.textContent=done.length===1?'等下一位来追':eq.length?'跟'+gapR(gapL(duName(eq[0])))+'同分':DU.k?(over?(up?'加赛输了':'加赛赢了'):up?'加赛暂时落后':'加赛暂时领先'):!up?'暂时第一':lastNow?'暂时最后':'暂时第 '+(up+1);if(lastNow)g.className='low';$('bAgain').textContent=over?'看排名':'轮到'+gapL(duName(DU.q[DU.at]))}},
  /* 排名那一页，每张小卡的名次、名字、总分 */
  duLabs(L){const T=$('tags'),keep=[...T.children].map(e=>e.className);T.textContent='';S.cards.forEach((c,j)=>{if(c.win){const p=proj(-.5*L.big,L.y0+.7*L.big,0),r=el('i','rk win','第一');r.style.left=p[0]+'px';r.style.top=p[1]+'px';r.dataset.j=j;T.append(r);return}const q=L.at(c.k),a=proj(q.x,q.y-.7*q.s,0),b=proj(q.x-.5*q.s,q.y+.7*q.s,0),e=el('div','fl');e.dataset.j=j;e.style.left=a[0]+'px';e.style.top=a[1]+(G.H<640?4:6)+'px';e.style.width=Math.round(L.pit/L.o.u-6)+'px';e.append(el('b',null,duName(c.seat)),el('span',null,fmt(DU.runs[c.seat][0])));
      const r=el('i',c.last?'rk low':'rk',c.last?'最后':String(duRank(c.seat)));r.style.left=b[0]+'px';r.style.top=b[1]+'px';r.dataset.j=j;T.append(e,r)});if(keep.length===T.children.length)[...T.children].forEach((e,i)=>{e.className=keep[i]})},
  duLab(j,on,rank){document.querySelectorAll('#tags [data-j="'+j+'"]').forEach(e=>{if(e.classList.contains('low')&&!rank)return;e.classList.toggle('on',on)})},
  duFinal(o){const a=o[0],z=o[DU.n-1],w=DU.who[a].win;ui.duHead();$('fWin').textContent=gapR(duName(a))+'赢了';$('fWins').textContent=!finLay().nh?fmt(DU.runs[a][0])+' 点':DU.runs[a].length>1?'加赛赢的':w>1?'一共赢了 '+w+' 局':'';$('fLast').textContent=duName(z);$('fHow').textContent=DU.runs[z].length>1?'加赛输的':''}
});
/* 名字和比分：同一张表，开局前只填名字 */
function fillScore(){const g=$('score');g.textContent='';const live=!!DU,n=live?DU.n:DS.n;g.appendChild(el('p','bhint',live?'总分只算第一包，加赛只分胜负。名字可以改。':'不填也可以，就叫 1 号、2 号。'));
  const ord=live?DU.ord:seats(n),cur=live&&DU.at<DU.q.length&&ST.mode!=='result'?duWho():-1;
  ord.forEach(i=>{const r=el('label','sr'+(i===cur?' now':'')),nm=el('input');nm.type='text';nm.maxLength=8;nm.placeholder=(i+1)+' 号';nm.value=live?DU.who[i].nm:DS.nm[i];nm.autocomplete='off';nm.setAttribute('autocapitalize','off');nm.enterKeyHint='done';nm.setAttribute('aria-label',(i+1)+' 号的名字');nm.addEventListener('input',()=>{const v=nm.value.trim().slice(0,8);DS.nm[i]=v;if(live&&DU)DU.who[i].nm=v;keepDS()});nm.addEventListener('keydown',e=>{if(e.key==='Enter')nm.blur()});r.append(el('i',null,String(i+1)),nm);
    if(live){const t=DU.runs[i],x=el('span','v',t.length?fmt(t[0]):i===cur?'正在撕':'还没撕');if(!t.length)x.classList.add('no');const w=el('span','w',DU.who[i].win?'赢 '+DU.who[i].win:'');r.append(w,x)}g.appendChild(r)});
  if(live){const b=el('button','quit','结束对战，回到自己玩');b.type='button';b.addEventListener('click',()=>{closeSheet();duQuit()});g.appendChild(b)}}
/* 改了名字，关掉那张表的时候，台上的字跟着换 */
function duRenamed(){if(!DU)return;const m=ST.mode;if(m==='ready'||m==='tear'){$('dWho').textContent=duName(duWho());ui.duHead();if(m==='ready')ui.hint(duName(duWho())+'，横着一撕')}else if(m==='result'){$('dWho').textContent=duName(DU.last);ui.duRes(ST.gain,ST.cs,ST.best)}else if(m==='final'){ui.duFinal(duOrder());ui.duLabs(finLay())}}
/* 晒排名：做成一张图 */
async function shareRank(){if(!DU||!DU.end)return;sfx.tap();try{const o=duOrder(),n=DU.n,a=DU.who[o[0]],b=a.best,I=BY[b.id],W=1080,H=1350,k=document.createElement('canvas');k.width=W;k.height=H;const x=k.getContext('2d'),SF='"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif',SS='-apple-system,"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';x.fillStyle='#070605';x.fillRect(0,0,W,H);
  const st=G.img.stage;if(st){x.globalAlpha=.5;x.drawImage(st,(n>4?310:540)-950,430-950,1900,1900);x.globalAlpha=1}const mid=n<5,gx=mid?540:310,g=x.createRadialGradient(gx,430,160,gx+(mid?0:110),560,980);g.addColorStop(0,'rgba(7,6,5,0)');g.addColorStop(1,'rgba(7,6,5,.95)');x.fillStyle=g;x.fillRect(0,0,W,H);
  const rowsH=mid?84*(n-1):Math.min(76*(n-1),430),yB=1236,y0=yB-rowsH,hh=rowsH/(n-1),im=await raw(b.id),ch=mid?y0-96-250:616,cw=ch/1.4,cx=mid?(W-cw)/2:80,cy=mid?72:96;x.save();x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=60;x.shadowOffsetY=30;rr(x,cx,cy,cw,ch,cw*.058);x.fillStyle='#000';x.fill();x.restore();x.save();rr(x,cx,cy,cw,ch,cw*.058);x.clip();x.drawImage(im,0,0,640,896,cx,cy,cw,ch);x.restore();
  const fit=(t,f,px,max)=>{do{x.font=f.replace('$',px);px-=2}while(x.measureText(t).width>max&&px>20)},tot=fmt(DU.runs[o[0]][0])+' 点',nm=duName(o[0]);
  if(mid){const y=cy+ch;x.textAlign='center';x.fillStyle='#f6dc98';fit(gapR(nm)+'赢了','900 $px '+SF,92,900);x.fillText(gapR(nm)+'赢了',W/2,y+124);x.fillStyle='#f3ead6';x.font='700 48px '+SS;x.fillText(tot,W/2,y+198)}
  else{const X=580;x.textAlign='left';x.fillStyle='#b9ab8c';x.font='500 34px '+SS;x.fillText('撕卡 · 多人对战',X,176);x.fillStyle='#f6dc98';fit(nm,'900 $px '+SF,104,420);x.fillText(nm,X,320);x.fillStyle='#f3ead6';x.font='900 56px '+SF;x.fillText('赢了这一局',X,410);x.fillStyle='#f6dc98';fit(tot,'700 $px '+SS,60,420);x.fillText(tot,X,540);x.fillStyle='#b9ab8c';x.font='500 32px '+SS;x.fillText(RNAME[b.q]+' · '+I.cn,X,600)}
  for(let j=1;j<n;j++){const i=o[j],y=y0+hh*(j-1)+hh/2+12,last=j===n-1;x.strokeStyle='rgba(233,196,106,.2)';x.lineWidth=2;x.beginPath();x.moveTo(80,y0+hh*(j-1));x.lineTo(1000,y0+hh*(j-1));x.stroke();x.textAlign='left';x.fillStyle=last?'#ff8a7a':'#b9ab8c';x.font='600 32px '+SS;x.fillText(last?'最后一名':'第 '+duRank(i)+' 名',80,y);x.fillStyle='#f3ead6';fit(duName(i),'900 $px '+SF,40,380);x.fillText(duName(i),270,y);x.textAlign='right';x.fillStyle=last?'#ff8a7a':'#f3ead6';x.font='600 36px '+SS;x.fillText(fmt(DU.runs[i][0])+' 点',1000,y);if(DU.runs[i].length>1){const w=x.measureText(fmt(DU.runs[i][0])+' 点').width;x.font='500 28px '+SS;x.fillText(last?'加赛输的':'加赛',980-w,y)}}
  x.textAlign='center';x.fillStyle='#8a7d63';x.font='500 30px '+SS;x.fillText('撕卡 · 众神降临　37576.eth.limo　免费玩',W/2,1306);
  await giveImg(k,'sika-duel.jpg','撕卡 · 多人对战',gapR(duName(o[0]))+'赢了，'+gapR(duName(o[n-1]))+'最后')}catch(e){toast('这次没做成图，再点一次试试')}}
function duBind(){const d=$('dn');for(let n=NMIN;n<=NMAX;n++){const b=el('button',null,String(n));b.type='button';b.dataset.n=n;b.setAttribute('aria-label',n+' 个人');b.setAttribute('aria-pressed',n===DS.n);d.appendChild(b)}
  d.addEventListener('click',e=>{const b=e.target.closest('button[data-n]');if(b&&ST.mode==='duel'&&+b.dataset.n!==DS.n){sfx.tap();duSet(+b.dataset.n)}});$('bDuel').onclick=duOpen;$('dGo').onclick=duStart;$('dNm').onclick=()=>openSheet('score');$('dX').onclick=duClose;$('bScore').onclick=$('bScore2').onclick=()=>openSheet('score');$('fAgain').onclick=duRematch;$('fShare').onclick=shareRank;$('fEnd').onclick=duQuit}
// ===== 界面：按钮、图鉴、概率、晒卡、开机 =====
const $=id=>document.getElementById(id),B=document.body;
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e};
let ptsNow=SAVE.pts,ptsTl=null,toastT=0;const fmtP=n=>n>=1e6?(n/1e4).toFixed(n>=1e7?0:1)+'万':fmt(n);
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>e.classList.remove('on'),2200)}
Object.assign(ui,{
  mode(m){B.dataset.m=m;if(m!=='result'&&m!=='final'&&!(m==='settle'&&DU&&DU.end))$('tags').textContent=''},
  wait(on){B.toggleAttribute('data-w',!!on)},
  hint(t){const h=$('hint'),o=lay(),m=ST.mode;h.style.bottom=(m==='peel'?(o.ty+o.ts*.7+o.vh/2)/o.u+14:m==='cine'?INS.b+18:INS.b+110)+'px';if(t)h.textContent=t;h.classList.toggle('on',!!t)},
  pts(v,big){const a=ptsNow,e=$('pts');if(ptsTl)ptsTl.kill();ptsTl=tween(big?1.5:.45,k=>{ptsNow=mix(a,v,k);e.textContent=fmtP(ptsNow)},EZ.out);e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump')},
  pop(c,txt,q){const L=q===5,p=proj(c.x+(L?-.5:.5)*c.s,c.y+.7*c.s,c.z),e=el('i','pop q'+q+(L?' l':''),txt);e.style.left=p[0]+(L?4:-4)+'px';e.style.top=Math.max(p[1]+2,INS.t+84)+'px';$('pops').appendChild(e);setTimeout(()=>e.remove(),1150)},
  pity(){if(DU){const k=DU.q.length,a=DU.at,P=$('pips');$('pityT').textContent=(DU.k?'加赛，':'')+'第 '+(a+1)+' 位，共 '+k+' 位';P.textContent='';for(let i=0;i<k;i++)P.appendChild(el('i',i<a?'on':i===a?'now':null));return}const n=pityLeft(),tot=SAVE.ur===0?ODDS.start:ODDS.pity,P=$('pips');$('pityT').textContent=n<=1?'这一包，必出神话':'再开 '+n+' 包内，必出神话';P.textContent='';for(let i=0;i<tot;i++)P.appendChild(el('i',i<tot-n?'on':i===tot-n?'now':null))},
  book(){$('nOwn').textContent=Object.keys(SAVE.own).length},
  result(gain,cs,bi){const T=$('tags');T.textContent='';cs.forEach((c,i)=>{const lab=[];if(c.isNew)lab.push(['new','新']);if(c.alt)lab.push(['alt','异彩']);if(c.frag)lab.push(['frag','+'+c.frag]);if(!lab.length)return;const p=proj(c.x-.5*c.s,c.y+.7*c.s,0),w=el('div','tag'+(i===bi?' big':''));lab.forEach(l=>w.appendChild(el('b',l[0],l[1])));w.style.left=p[0]+'px';w.style.top=p[1]+'px';T.appendChild(w)});
    const b=cs[bi],I=BY[b.id];$('rName').textContent=RNAME[b.q]+' · '+I.cn;$('rName').dataset.q=b.q;$('gain').textContent='+'+fmt(gain)+' 点';const nt=needTxt();$('bBook2').textContent=nt;$('bBook2').setAttribute('aria-label','看图鉴：'+nt);ui.book()}
});
/* —— 图鉴、概率 —— */
/* 开完一包最想知道的一句：这个系列还差几张。集齐了就指去最接近集齐的那个系列 */
function needSer(){const miss=s=>8-CARDS.filter(c=>c[4]===s&&SAVE.own[c[0]]).length;if(miss(SAVE.ser)>0)return[SAVE.ser,miss(SAVE.ser)];let best=null;for(const [s] of SERS){const m=miss(s);if(m>0&&(!best||m<best[1]))best=[s,m]}return best}
function needTxt(){const n=needSer();return n?SERN[n[0]]+'还差 '+n[1]+' 张':'四十张全集齐'}
function openSheet(k,ser){const s=$('sheet');craftAsk(null);if(k==='book')fillBook();if(k==='score')fillScore();$('shT').textContent=k==='book'?'图鉴':k==='score'?(DU?'比分':'名字'):'概率和规则';for(const q of['book','odds','score'])$(q).hidden=k!==q;s.hidden=false;s.scrollTop=0;$('shB').scrollTop=0;$('shX').focus();sfx.swish();const h=ser&&$('bs-'+ser);if(h)$('shB').scrollTop=Math.max(0,h.offsetTop-$('shB').offsetTop-8)}
function closeSheet(){craftAsk(null);$('sheet').hidden=true;if(!$('score').hidden)duRenamed()}
function fillBook(){const g=$('book');g.textContent='';const own=Object.keys(SAVE.own).length,head=el('p','bsum');const l=el('span');l.append('已收集 ',el('b',null,own),' / 40');const r=el('span','fr');r.append('碎片 ',el('b',null,fmt(SAVE.sh)));r.setAttribute('aria-label','碎片 '+SAVE.sh);head.append(l,r);g.appendChild(head);g.appendChild(el('p','bhint','重复的卡会换成碎片。点一张还没有的卡，就能用碎片把它合成出来。'));
  SERS.forEach(([ser,name])=>{const cards=CARDS.filter(c=>c[4]===ser),have=cards.filter(c=>SAVE.own[c[0]]).length,h=el('h3','bser',name);h.id='bs-'+ser;h.appendChild(el('span',null,have+' / 8'));if(have===8)h.appendChild(el('i','seal','集齐'));g.appendChild(h);const row=el('div','brow');
    cards.forEach(c=>{const i=BY[c[0]].no-1,n=SAVE.own[c[0]]||0,pos=(i%8)/7*100+'% '+((i/8)|0)/4*100+'%',can=!n&&SAVE.sh>=SHC[c[3]],b=el('button','bc q'+c[3]+(n?'':' no')+(can?' can':''));b.type='button';b.setAttribute('aria-label',n?c[1]+'，'+RNAME[c[3]]+'，有 '+n+' 张':'还没抽到的'+RNAME[c[3]]+'卡，合成要 '+SHC[c[3]]+' 碎片'+(can?'，现在可以合成':''));
      if(n){b.style.backgroundPosition=pos;if(n>1)b.appendChild(el('span','cnt','×'+n));if(SAVE.alt[c[0]])b.appendChild(el('span','alt','异彩'));b.addEventListener('click',()=>{closeSheet();inspect(c[0],!!SAVE.alt[c[0]])})}else{b.style.setProperty('--bp',pos);const q=el('span','qm');q.append(el('b',null,RNAME[c[3]]),el('i','fr',fmt(SHC[c[3]])));b.appendChild(q);b.addEventListener('click',()=>craftAsk(c[0],b))}row.appendChild(b)});g.appendChild(row)})}
/* 点一张还没有的：够碎片就问一句要不要合成，不够就说还差多少 */
let crId=null;
function craftAsk(id,btn){const bar=$('craft');document.querySelectorAll('.bc.sel').forEach(e=>e.classList.remove('sel'));crId=null;if(!id){bar.hidden=true;return}const b=BY[id],cost=SHC[b.q];
  if(SAVE.sh<cost){bar.hidden=true;sfx.deny();toast('碎片不够：要 '+fmt(cost)+'，现在有 '+fmt(SAVE.sh));return}
  crId=id;btn.classList.add('sel');$('crT').textContent='用 '+fmt(cost)+' 碎片，合成这张'+SERN[b.ser]+'的'+RNAME[b.q]+'卡？';bar.hidden=false;sfx.tap();$('crGo').focus()}
/* —— 晒这张：做成一张图，交给手机自带的分享，或者存下来 —— */
const rr=(x,a,b,w,h,r)=>{x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath()};
async function shareCard(){const c=focusCard()||ST.cs[ST.best];if(!c)return;sfx.tap();try{const I=BY[c.id],W=1080,H=1350,k=document.createElement('canvas');k.width=W;k.height=H;const x=k.getContext('2d');x.fillStyle='#070605';x.fillRect(0,0,W,H);
  const st=G.img.stage;if(st){x.globalAlpha=.6;x.drawImage(st,W/2-780,598-780,1560,1560);x.globalAlpha=1}const g=x.createRadialGradient(W/2,598,160,W/2,598,940);g.addColorStop(0,'rgba(7,6,5,0)');g.addColorStop(1,'rgba(7,6,5,.94)');x.fillStyle=g;x.fillRect(0,0,W,H);
  const im=await raw(c.id),cw=640,ch=896,cx=(W-cw)/2,cy=150;x.save();x.shadowColor='rgba(0,0,0,.65)';x.shadowBlur=70;x.shadowOffsetY=34;rr(x,cx,cy,cw,ch,36);x.fillStyle='#000';x.fill();x.restore();x.save();rr(x,cx,cy,cw,ch,36);x.clip();x.drawImage(im,0,0,640,896,cx,cy,cw,ch);x.restore();
  x.textAlign='center';x.fillStyle='#f6dc98';x.font='900 74px "Songti SC","STSong","Noto Serif CJK SC","SimSun",serif';x.fillText(RNAME[c.q]+' · '+I.cn,W/2,1152);x.fillStyle='#b9ab8c';x.font='500 34px -apple-system,"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';x.fillText('撕卡 · 众神降临 · '+SERN[I.ser]+'系列'+(c.alt?' · 异彩':''),W/2,1214);
  x.fillStyle='#8a7d63';x.font='500 30px -apple-system,"PingFang SC","Noto Sans SC",sans-serif';x.fillText('37576.eth.limo　免费撕一包',W/2,1278);
  await giveImg(k,'sika-'+c.id+'.jpg','撕卡 · 众神降临','我撕到了'+RNAME[c.q]+'「'+I.cn+'」')}catch(e){toast('这次没做成图，再点一次试试')}}
async function giveImg(k,name,title,text){const blob=await new Promise(r=>k.toBlob(r,'image/jpeg',.92)),f=new File([blob],name,{type:'image/jpeg'});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title,text});return}}catch(e){if(e&&e.name==='AbortError')return}
  const a=document.createElement('a'),u=URL.createObjectURL(blob);a.href=u;a.download=f.name;B.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);toast('图片已存到「下载」')}
/* —— 按钮 —— */
function chips(){document.querySelectorAll('#chips button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===curSer()))}
function setSnd(on){SAVE.snd=on?1:0;save();audio.set(!!on);const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关')}
$('bBook').onclick=()=>openSheet('book');$('bOdds').onclick=()=>openSheet('odds');$('bBook2').onclick=()=>{const n=needSer();openSheet('book',n&&n[0])};
$('crNo').onclick=()=>{sfx.tap();craftAsk(null)};$('crGo').onclick=()=>{const id=crId;if(!id)return;closeSheet();craft(id).then(ok=>{if(ok)toast('合成了「'+BY[id].cn+'」')})};$('shX').onclick=closeSheet;$('bSnd').onclick=()=>{setSnd(!SAVE.snd);if(SAVE.snd)sfx.tap()};
$('bSkip').onclick=()=>{sfx.tap();skipAll()};$('bAgain').onclick=again;$('bShare').onclick=shareCard;$('bShare2').onclick=shareCard;$('bBack').onclick=()=>{sfx.tap();closeInspect()};$('bRetry').onclick=()=>location.reload();
duBind();
$('chips').addEventListener('click',e=>{const b=e.target.closest('button[data-s]');if(b&&setSeries(b.dataset.s))chips()});
addEventListener('keydown',e=>{const k=e.key,open=!$('sheet').hidden;if(k==='Escape'){if(open&&!$('craft').hidden)craftAsk(null);else if(open)closeSheet();else if(ST.insp)closeInspect();return}if(open||(e.target.closest&&e.target.closest('button,a,input')))return;if(k===' '||k==='Enter'){e.preventDefault();act()}else if(k==='s'||k==='S')skipAll()});
function insets(){const cs=getComputedStyle($('probe'));INS.t=parseFloat(cs.paddingTop)||0;INS.b=parseFloat(cs.paddingBottom)||0}
let rzT=0;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>{if(!G.ok)return;insets();resize();camera(0);relayout()},60)});   // 先照新的大小算好镜头，名字和标签才会贴着卡
document.addEventListener('visibilitychange',()=>{if(audio.ctx){if(document.hidden)audio.ctx.suspend().catch(()=>{});else if(audio.on)audio.ctx.resume().catch(()=>{})}last=performance.now()});
/* —— 开机 —— */
async function boot(){insets();audio.on=!!SAVE.snd;setSnd(!!SAVE.snd);chips();ui.book();ui.pity();$('pts').textContent=fmtP(SAVE.pts);
  let ok=false;try{ok=glStart()}catch(e){}if(!ok){B.dataset.m='nogl';return}
  resize();atInit();G.blank=tex2D(new ImageData(new Uint8ClampedArray([0,0,0,255]),1,1));requestAnimationFrame(t=>{last=t;requestAnimationFrame(frame)});
  let n=0;const step=()=>{n++;$('bar').style.transform='scaleX('+n/4+')'};
  try{await Promise.all([tex('stage',{mip:true}).then(step),tex('ui').then(step),need('back').then(step),tex('p-'+SAVE.ser).then(step)])}catch(e){B.dataset.m='err';return}
  emit({k:1,n:70,life:1e6,end:1e12,o:[0,0,0],o2:[G.view[0]+1,G.view[1]+.4,2.4],P:[.012,0,0,0],c:[[1,.85,.5],[1,.8,.45],[1,.8,.45]],a:.5});B.classList.add('go');if(!duResume())newPack()}
boot();
})();
