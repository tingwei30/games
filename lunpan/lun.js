(()=>{'use strict';
// ===== 工具、随机数、物理 =====
const TAU=Math.PI*2,PI=Math.PI,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},R=(a,b)=>a+Math.random()*(b-a);
const $=id=>document.getElementById(id),B=document.body;
// 公平的随机数：用浏览器的安全随机数，去掉除不尽的尾巴，每一格机会完全一样
function fair(n){const u=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;do crypto.getRandomValues(u);while(u[0]>=lim);return u[0]%n}
// 轮盘的剖面（半径, 高度），做模型和算小球碰撞用同一份，看到的就是撞到的
const GEO={RB:.0255,track:.905,fretIn:.418,fretOut:.532,floor:-.158,fretTop:-.112,defl:.775};
const SEGS=[ // r0,y0,r1,y1, 会不会转
  [.905,.12,.905,.03,0],[.905,.03,.888,.012,0],[.888,.012,.862,.008,0],[.862,.008,.662,-.066,0],
  [.662,-.066,.652,-.071,0],[.652,-.071,.535,-.100,1],[.535,-.100,.530,-.150,1],[.530,-.150,.522,-.158,1],[.522,-.158,.428,-.158,1],[.428,-.158,.418,-.146,1],[.418,-.146,.412,-.112,1],[.412,-.112,.14,-.004,1],[.14,-.004,.10,.09,1]];
const ND=8,deflY=r=>.008+(r-.862)*(.074/.2);
// 真的把小球丢进去算一遍：重力、滚动、八颗挡钉、每一片金隔片。回传整条轨迹、每一次碰撞、落在第几格
function simulate(N,quick){
  const dt=1/600,g=24.5,rb=GEO.RB,dl=TAU/N,W0=-R(1.25,1.6),wk=.075;
  let a=R(0,TAU),w=quick?R(6.6,7.4):R(9.6,10.8),x=Math.sin(a)*.8795,z=Math.cos(a)*.8795,y=.008+rb+.001,vx=Math.cos(a)*w*.88,vz=-Math.sin(a)*w*.88,vy=0,ph=0,t=0,still=0;
  const P=[],EV=[];let lastHit=-1,drop=0,n=0;
  const phi=t=>W0*(1-Math.exp(-wk*t))/wk;
  const hit=(nx,ny,nz,pen,sx,sz,e,slip,roll,kind)=>{x+=nx*pen;y+=ny*pen;z+=nz*pen;
    let rx=vx-sx,ry=vy,rz=vz-sz;const vn=rx*nx+ry*ny+rz*nz;
    if(vn<0){const im=-vn,b=im>.16?e:0;rx-=nx*vn*(1+b);ry-=ny*vn*(1+b);rz-=nz*vn*(1+b);
      if(im>.16){const k=1-slip*R(.6,1.4);const v2=rx*nx+ry*ny+rz*nz;rx=(rx-nx*v2)*k+nx*v2;ry=(ry-ny*v2)*k+ny*v2;rz=(rz-nz*v2)*k+nz*v2;
        if(t-lastHit>.018&&im>.22){EV.push([t,kind,Math.min(1,im/3)]);lastHit=t}}}
    const k=Math.exp(-roll*dt);rx*=k;ry*=k;rz*=k;vx=rx+sx;vy=ry;vz=rz+sz};
  while(t<22){
    const wr=W0*Math.exp(-wk*t);ph=phi(t);
    vy-=g*dt;x+=vx*dt;y+=vy*dt;z+=vz*dt;
    let r=Math.hypot(x,z)||1e-6;
    // 外圈里滚：越滚越慢，慢到撑不住就往下掉
    if(!drop&&r<.845){drop=t;EV.push([t,'drop',.5])}
    for(let i=0;i<SEGS.length;i++){const s=SEGS[i],ux=s[2]-s[0],uy=s[3]-s[1];r=Math.hypot(x,z)||1e-6;const q=clamp(((r-s[0])*ux+(y-s[1])*uy)/(ux*ux+uy*uy)),dx=r-(s[0]+ux*q),dy=y-(s[1]+uy*q),d=Math.hypot(dx,dy);
      if(d<rb&&d>1e-7){const nr=dx/d,ny=dy/d,cx=x/r,cz=z/r,ws=s[4]?wr:0;hit(nr*cx,ny,nr*cz,rb-d,ws*z,-ws*x,s[4]?.55:.3,s[4]?.08:.03,s[4]?(i===8?1.5:.8):(quick?.225:.132),s[4]?'floor':'wood')}}
    r=Math.hypot(x,z);
    // 八颗挡钉，一颗直一颗横
    if(r>.66&&r<.87)for(let k=0;k<ND;k++){const da=(k+.5)*TAU/ND,ca=Math.cos(da),sa=Math.sin(da),px=sa*GEO.defl,pz=ca*GEO.defl,py=deflY(GEO.defl)+.004,rad=k&1;
      const ex=rad?sa*.92:ca,ey=rad?.34:0,ez=rad?ca*.92:-sa,qx=x-px,qy=y-py,qz=z-pz,q=clamp(qx*ex+qy*ey+qz*ez,-.044,.044),ax=qx-ex*q,ay=qy-ey*q,az=qz-ez*q,d=Math.hypot(ax,ay,az),th=.013*(1-.6*Math.abs(q)/.044);
      if(d<rb+th&&d>1e-7)hit(ax/d,ay/d,az/d,rb+th-d,0,0,.5,.06,0,'pin')}
    // 金隔片：跟着盘转
    if(r>GEO.fretIn-.01&&r<GEO.fretOut+.004&&y<GEO.fretTop+rb+.01){const la=Math.atan2(x,z)-ph,k=Math.floor(la/dl)+.5;
      for(const kk of[k-.5+.5,k-1,k+1]){const fa=kk*dl+ph,sa=Math.sin(fa),ca=Math.cos(fa),along=x*sa+z*ca;if(along<0)continue;const tx=ca,tz=-sa,dT=x*tx+z*tz,dy=Math.max(0,y-GEO.fretTop),d=Math.hypot(dT,dy);
        if(d<rb+.003&&d>1e-7)hit(tx*dT/d,dy/d,tz*dT/d,rb+.003-d,wr*z,-wr*x,.68,.05,0,'fret')}}
    if(n%5===0)P.push(x,y,z);
    n++;t+=dt;
    const rv=Math.hypot(vx-wr*z,vy,vz+wr*x);r=Math.hypot(x,z);
    if(r<GEO.fretOut&&r>GEO.fretIn&&y<GEO.floor+rb+.012&&rv<.09){still+=dt;if(still>.3)break}else still=0;
    if(!(r<1.2)||y<-.4)return null}
  if(still<.3)return null;
  const la=Math.atan2(x,z)-ph;return{P,EV,T:t,drop,phi,W0,wk,k:((Math.round(la/dl)%N)+N)%N,rest:{r:Math.hypot(x,z),y,off:la-Math.round(la/dl)*dl}}}
// ===== 画面 =====
const cv=$('gl');let gl=null;
const NOI=`float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}`;
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`;
const VQ=HEAD+`in vec2 aP;out vec2 u;void main(){u=aP;gl_Position=vec4(aP*2.-1.,0.,1.);}`;
// 摄影棚：头顶一圈环形灯、一块大柔光板、两侧的长条灯、一圈小暖灯，金子才有东西可以反射
const ENV=`
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q);return k.x*k.y;}
vec3 env(vec3 d,float f){float up=d.y;vec3 L=mix(vec3(.012,.009,.007),vec3(.075,.062,.052),smoothstep(-.3,1.,up));
 L+=vec3(1.,.93,.82)*3.4*bx(d,normalize(vec3(-.42,.80,-.42)),normalize(vec3(.7,0.,-.7)),vec2(.46,.26),.06+f);
 float el=acos(clamp(up,-1.,1.));float aa=atan(d.x,d.z);L+=vec3(1.,.84,.60)*1.5*smoothstep(.055+f*.8,.0,abs(el-.52))/(1.+f*7.)*(.10+.90*smoothstep(.15,.95,.5+.5*sin(aa*3.+.6)));
 L+=vec3(.80,.90,1.)*1.7*bx(d,normalize(vec3(.95,.30,.1)),normalize(vec3(-.1,0.,.95)),vec2(.10,.9),.04+f);
 L+=vec3(1.,.80,.52)*1.5*bx(d,normalize(vec3(-.9,.26,.36)),normalize(vec3(.36,0.,.9)),vec2(.08,.8),.04+f);
 L+=vec3(1.,.90,.76)*1.0*bx(d,normalize(vec3(.1,.42,.9)),normalize(vec3(1.,0.,-.1)),vec2(.9,.09),.05+f);
 float az=atan(d.x,d.z)*2.8648;float cx=fract(az)-.5;L+=vec3(1.,.74,.40)*3.2*smoothstep(.20+f,.05,length(vec2(cx,(up-.30)*7.)))/(1.+f*14.);
 return L/(1.+.26*max(L.r,max(L.g,L.b)));}`;
const VM=HEAD+`in vec3 aP;in vec3 aN;in vec2 aM;uniform mat4 uVP,uM,uSM;out vec3 vL,vW,vN,vS;out vec2 vM;void main(){vL=aP;vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;vM=aM;vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FM=HEAD+ENV+`
in vec3 vL,vW,vN,vS;in vec2 vM;out vec4 o;
uniform vec3 uCam,uKey,uBall,uWinC;uniform sampler2D uTex,uMask,uStone;uniform sampler2DShadow uSh;uniform vec4 uWin;uniform float uNoSh,uGlow,uDim,uPh;
float shadow(vec3 n){if(uNoSh>.5)return 1.;vec3 p=vS;p.z-=.0016+.003*(1.-max(dot(n,uKey),0.));float s=0.;vec2 e=vec2(1./1536.);
 s+=texture(uSh,p);s+=texture(uSh,p+vec3(e.x*1.6,e.y*.6,0.));s+=texture(uSh,p+vec3(-e.x*.6,e.y*1.6,0.));s+=texture(uSh,p+vec3(-e.x*1.6,-e.y*.6,0.));s+=texture(uSh,p+vec3(e.x*.6,-e.y*1.6,0.));return s*.2;}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);if(dot(N,V)<0.)N=-N;float m=floor(vM.x+.5),ao=vM.y,r=length(vL.xz);
 vec3 alb=vec3(.02),F0=vec3(.04);float ro=.12,met=0.;vec3 em=vec3(0.);float fl=1.;vec2 px=fwidth(vL.xz);
 const vec3 GOLD=vec3(1.0,.70,.29);
 if(m<.5){met=1.;ro=r>.6?.26:.17;fl=r>.6?.72:1.;}
 else if(m<1.5){vec4 t=texture(uStone,vL.xz*.62+vec2(.3,vL.y*.9));alb=vec3(.010,.009,.009)+vec3(.05,.042,.034)*t.g;met=t.r;ro=mix(.05,.2,met);}
 else if(m<2.5){float a=atan(vL.x,vL.z);vec4 t=texture(uStone,vec2(a*1.2732,r*1.9));alb=mix(vec3(.030,.0075,.0030),vec3(.105,.024,.0075),t.b*t.b);alb*=.75+.5*t.a;ro=.07;}
 else if(m<3.5||(m>6.5&&m<7.5)){vec2 q=vL.xz/1.34+.5;alb=texture(uTex,q).rgb;met=texture(uMask,q).r;ro=mix(.09,.19,met);fl=mix(.42,1.,met);}
 else if(m<4.5){alb=vec3(.86,.81,.70);ro=.10;}
 else if(m<5.5){vec4 t=texture(uStone,vL.xz*.31+.13);float g=0.;
  float a=atan(vL.x,vL.z);float w=max(fwidth(r),.0012);g=max(g,smoothstep(w*1.5+.002,w*.3,abs(r-1.24)));g=max(g,smoothstep(w*1.5+.001,w*.3,abs(r-1.29)));g=max(g,smoothstep(w*1.5+.002,w*.3,abs(r-1.92)));
  float k=abs(fract(a*24./6.2831853)-.5)/24.*6.2831853*r;float in_=step(1.36,r)*step(r,1.84);g=max(g,in_*smoothstep(.0035+w,.001,abs(k-.02*(1.-abs(r-1.6)/.24)))*step(abs(r-1.6),.24));
  alb=vec3(.006,.0055,.0055)+vec3(.012,.010,.008)*t.g;met=max(t.r*.30,g*.42);ro=mix(.16,.34,met);fl=.34;ao*=mix(.10,1.,smoothstep(1.02,1.42,r));}
 vec3 base=mix(alb,vec3(0.),met);F0=mix(F0,GOLD*(m<1.5&&m>.5?.75:1.),met);
 // 小球贴着的地方暗一点
 if(m<3.5||m>4.5){vec3 b=uBall-vW;float d2=dot(b,b);ao*=1.-clamp(dot(N,b)*.0255*.0255/(d2*sqrt(d2))*1.25,0.,.85);}
 float sh=shadow(N),nl=max(dot(N,uKey),0.),nv=max(dot(N,V),.02);vec3 Rf=reflect(-V,N),H=normalize(V+uKey);
 vec3 irr=mix(vec3(.05,.036,.026),vec3(.42,.38,.34),N.y*.5+.5)*ao;
 vec3 col=base*(irr+vec3(1.,.90,.76)*2.5*nl*sh);
 float fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*fr;
 float so=clamp(ao*1.15,0.,1.)*smoothstep(-.35,.25,Rf.y+(1.-ao)*-.25);so=mix(so,1.,m>3.5&&m<4.5?1.:0.);
 float a2=ro*ro*ro*ro+1e-4,nh=max(dot(N,H),0.),dn=nh*nh*(a2-1.)+1.;float D=min(a2/(PI_*dn*dn),60.);
 col+=F*fl*(env(Rf,ro*.55)*so+vec3(1.,.90,.76)*(m>4.5&&m<5.5?.42:2.4)*D*.25*nl*sh/(nv*.8+.2));
 // 中的那一格亮起来
 if(m>2.5&&m<3.5||m>6.5&&m<7.5){float a=atan(vL.x,vL.z)-uWin.x;a=mod(a+3.14159265,6.2831853)-3.14159265;float w=fwidth(r)*1.2/r;float k=smoothstep(uWin.y+w,uWin.y-w,abs(a))*step(.41,r);float rim=smoothstep(uWin.y-.012-w,uWin.y-.004,abs(a));em+=k*uWin.z*(alb*1.5+uWinC*(.012+.95*rim));col*=1.-uWin.w*(1.-k)*.55;}
 else if(m<4.5&&uWin.w>0.)col*=1.-uWin.w*.28;
 if(m<4.5&&m>3.5)em+=vec3(1.,.82,.5)*uGlow;
 if(m>4.5&&m<5.5)col*=pow(smoothstep(3.9,1.0,r),1.6);
 col+=em;o=vec4(col*uDim,1.);}`.replace(/PI_/g,'3.14159265');
const VS=HEAD+`in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`,FS=HEAD+`void main(){}`;
// 石头和木头的纹：开机时算一次存成贴图。R 金线 G 白丝 B 木纹 A 木眼
const FST=HEAD+NOI+`in vec2 u;out vec4 o;void main(){vec2 p=u*5.;vec2 q=p+1.9*vec2(fbm(p*.9+1.7),fbm(p*.9+9.2));
 float v=abs(fbm(q*.95+4.)-.47),v2=abs(fbm(q*1.7+21.)-.46);float br=smoothstep(.42,.66,fbm(p*.8+31.));
 float gold=smoothstep(.0085,.0025,v)*br;float white=smoothstep(.05,.0,v)*.35*br+smoothstep(.012,.002,v2)*.35+.18*fbm(p*2.);
 vec2 w=vec2(u.x*2.*3.14159,u.y*7.);float s=0.;float ang=u.x*6.2831853;vec2 c=vec2(cos(ang),sin(ang))*1.6;float n=fbm(c*1.3+vec2(u.y*2.,u.y*1.1));s=fbm(vec2(u.y*17.+n*9.,n*3.+c.x*.8));float ring=.5+.5*sin((u.y*8.+n*7.5)*5.);s=mix(s,ring,.42);
 float eye=vn(vec2(ang*60.,u.y*260.))*.5+.5*vn(vec2(ang*24.,u.y*120.));o=vec4(gold,white,s,eye);}`;
const FBR=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK;void main(){vec3 a=vec3(0.);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(2.-abs(float(x)))*(2.-abs(float(y)));vec3 c=min(texture(uS,u+vec2(x,y)*uP).rgb,vec3(24.));if(uK>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.2,3.2,l);k/=1.+l*.25;}a+=c*k;w+=k;}o=vec4(a/w,1.);}`;
const FCO=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB1,uB2,uB3;uniform float uT,uAsp,uBl;uniform vec4 uRay;uniform vec3 uRC;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture(uS,u).rgb;c+=(texture(uB1,u).rgb*.16+texture(uB2,u).rgb*.17+texture(uB3,u).rgb*.18)*uBl;
 // 中奖时从那一格射出来的光
 if(uRay.z>.001){vec2 p=(u-uRay.xy)*vec2(uAsp,1.);float d=length(p),a=atan(p.y,p.x);float k=vn(vec2(a*6.+uT*.25,uT*.3))*.6+vn(vec2(a*15.-uT*.4,3.))*.4;k=pow(smoothstep(.45,.95,k),2.);c+=uRC*uRay.z*(k*.42*exp(-d*uRay.w*1.5)+.16*exp(-d*uRay.w*3.5))*smoothstep(.0,.12,d);}
 vec2 q=(u-.5)*vec2(min(uAsp,1.2),1.);c*=1.-.55*smoothstep(.25,.95,length(q));c=aces(c*1.05);c=pow(c,vec3(1./2.2));c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*.012;o=vec4(c,1.);}`;
const VP=HEAD+`in vec2 aP;in vec4 aA,aC,aD;uniform mat4 uVP;uniform float uAs;out vec2 u;out vec4 c;out float k;void main(){u=aP*2.-1.;c=aC;k=aD.w;vec4 q=uVP*vec4(aA.xyz,1.);vec2 e=u;float s=sin(aD.x),co=cos(aD.x);e*=vec2(1.,aD.w>.5?abs(cos(aD.y))*.75+.06:1.);e=mat2(co,s,-s,co)*e;q.xy+=e*aA.w*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in float k;out vec4 o;void main(){if(k>.5){o=vec4(c.rgb*c.a,c.a);}else{float d=dot(u,u);float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}}`;
const VT=HEAD+`in vec4 aP;uniform mat4 uVP;out vec2 u;void main(){u=vec2(aP.w,0.);gl_Position=uVP*vec4(aP.xyz,1.);}`,FT=HEAD+`in vec2 u;out vec4 o;uniform vec3 uC;void main(){o=vec4(uC*u.x*u.x,0.);}`;
// —— 矩阵 ——
const M4={mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o},
 persp(f,as,n,fr){const t=1/Math.tan(f/2),o=new Float32Array(16);o[0]=t/as;o[5]=t;o[10]=(fr+n)/(n-fr);o[11]=-1;o[14]=2*fr*n/(n-fr);return o},
 ortho(s,n,f){const o=new Float32Array(16);o[0]=1/s;o[5]=1/s;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o},
 look(e,t){let z=[e[0]-t[0],e[1]-t[1],e[2]-t[2]],l=Math.hypot(...z);z=z.map(v=>v/l);let x=[z[2],0,-z[0]];l=Math.hypot(...x)||1;x=x.map(v=>v/l);const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1])},
 rotY(a,x=0,y=0,z=0){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,x,y,z,1])}};
// —— 模型 ——
class Mesh{constructor(){this.v=[];this.i=[]}
 p(x,y,z,nx,ny,nz,m,ao){this.v.push(x,y,z,nx,ny,nz,m,ao);return this.v.length/8-1}
 // 一条剖面线转一圈。pts=[半径,高度,倒角]，倒角的地方做成圆的，边缘才会有一道亮光
 lathe(pts,seg,m,ao=()=>1){const L=[];const n=pts.length;const dir=(a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y);return[x/l,y/l]};
  for(let i=0;i<n;i++){const p=pts[i],a=i>0?dir(pts[i-1],p):null,b=i<n-1?dir(p,pts[i+1]):null;if(a&&b&&p[2]){const f=p[2],p0=[p[0]-a[0]*f,p[1]-a[1]*f],p1=[p[0]+b[0]*f,p[1]+b[1]*f];for(let k=0;k<=6;k++){const t=k/6,u=1-t,x=u*u*p0[0]+2*u*t*p[0]+t*t*p1[0],y=u*u*p0[1]+2*u*t*p[1]+t*t*p1[1],dx=mix(a[0],b[0],t),dy=mix(a[1],b[1],t),l=Math.hypot(dx,dy)||1;L.push([x,y,dy/l,-dx/l,k>0||L.length>0])}}
   else{if(a)L.push([p[0],p[1],a[1],-a[0],true]);if(b)L.push([p[0],p[1],b[1],-b[0],false])}}
  let prev=null;for(const q of L){const row=[];const o=ao(q[0],q[1],q[2],q[3]);for(let s=0;s<=seg;s++){const t=s/seg*TAU,S=Math.sin(t),C=Math.cos(t);row.push(this.p(q[0]*S,q[1],q[0]*C,q[2]*S,q[3],q[2]*C,m,o))}
   if(prev&&q[4])for(let s=0;s<seg;s++)this.i.push(prev[s],prev[s+1],row[s],row[s],prev[s+1],row[s+1]);prev=row}return this}
 // 斜边盒子：隔片用
 box(c,ax,ay,az,h,b,m,ao){const E=[ax,ay,az];for(let f=0;f<3;f++)for(const s of[-1,1]){const u=(f+1)%3,v=(f+2)%3,id=[];for(const[a,q]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const w=[0,0,0];w[f]=s*h[f];w[u]=a*(h[u]-b);w[v]=q*(h[v]-b);const P=[0,1,2].map(k=>c[k]+E[0][k]*w[0]+E[1][k]*w[1]+E[2][k]*w[2]),nn=[0,0,0];nn[f]=s;nn[u]=a*.35;nn[v]=q*.35;const l=Math.hypot(...nn),Nn=[0,1,2].map(k=>(E[0][k]*nn[0]+E[1][k]*nn[1]+E[2][k]*nn[2])/l);id.push(this.p(...P,...Nn,m,ao*(P[1]>c[1]?1:.45)))}this.i.push(id[0],id[1],id[2],id[0],id[2],id[3])}return this}
 // 沿一条轴、粗细会变的圆杆（把手、挡钉、小球）
 rod(c,ax,prof,seg,m,ao=1,sq=1){let up=Math.abs(ax[1])>.9?[1,0,0]:[0,1,0];const X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],Nz=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)};const u=Nz(X(up,ax)),w=X(ax,u);let pr=null;
  prof.forEach((q,i)=>{const a=prof[Math.max(0,i-1)],b=prof[Math.min(prof.length-1,i+1)],dl=b[0]-a[0],dr=b[1]-a[1],l=Math.hypot(dl,dr)||1,row=[];for(let s=0;s<=seg;s++){const t=s/seg*TAU,C=Math.cos(t),S=Math.sin(t),d=[0,1,2].map(k=>u[k]*C+w[k]*S*sq),nn=Nz([0,1,2].map(k=>(u[k]*C+w[k]*S/sq)*dl/l-ax[k]*dr/l));row.push(this.p(...[0,1,2].map(k=>c[k]+ax[k]*q[0]+d[k]*q[1]),...nn,m,ao))}if(pr)for(let s=0;s<seg;s++)this.i.push(pr[s],row[s],pr[s+1],pr[s+1],row[s],row[s+1]);pr=row});return this}
 up(old){const g=old||{vao:gl.createVertexArray(),vb:gl.createBuffer(),ib:gl.createBuffer()};gl.bindVertexArray(g.vao);gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);[[0,3,0],[1,3,12],[2,2,24]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,32,o)});gl.bindVertexArray(null);g.n=this.i.length;return g}}
const SPH=(r,n=14)=>Array.from({length:n+1},(_,i)=>{const t=i/n*PI;return[-Math.cos(t)*r,Math.max(1e-4,Math.sin(t)*r)]});
function mkStator(){const m=new Mesh(),S=200;
 m.lathe([[1.035,-.215],[1.07,-.20,.012],[1.055,-.13,.03],[1.075,-.06,.02]],S,0,(r,y)=>.55+.45*ss(-.2,-.06,y));          // 底座金线脚
 m.lathe([[1.075,-.06],[1.085,.045,.035],[1.045,.115,.05],[.972,.128,.02],[.966,.126]],S,1);                               // 黑云石外圈
 m.lathe([[.968,.122],[.962,.137,.007],[.915,.133,.012],[.905,.116,.006],[.905,.108]],S,0);                                  // 内缘金边
 m.lathe([[.905,.108],[.905,.03,.014],[.888,.012,.008],[.862,.008]],S,2,(r,y)=>r>.9?.45+.4*ss(.03,.1,y):.5);                // 滚道
 m.lathe([[.866,.0085],[.861,.0125,.002],[.853,.0098,.002],[.850,.0035]],S,0,()=>.75);
 m.lathe([[.852,.0043],[.674,-.0615]],S,2,(r)=>.55+.25*ss(.67,.8,r));                                                       // 斜坡
 m.lathe([[.676,-.0607],[.673,-.056,.002],[.660,-.061,.002],[.655,-.071],[.655,-.12]],S,0,()=>.7);
 for(let k=0;k<ND;k++){const a=(k+.5)*TAU/ND,s=Math.sin(a),c=Math.cos(a),rad=k&1,ax=rad?[s*.938,.346,c*.938]:[c,0,-s];const p=Array.from({length:13},(_,i)=>{const t=i/12*2-1;return[t*.056,.0185*Math.pow(1-t*t,.62)+1e-4]});m.rod([s*GEO.defl,deflY(GEO.defl)+.004,c*GEO.defl],ax,p,4,0,.9,.9)}
 return m.up()}
function mkRotor(N,old){const m=new Mesh(),S=200;
 m.lathe([[.653,-.074],[.650,-.0705,.002],[.644,-.0733]],S,0,()=>.7);
 m.lathe([[.645,-.0732],[.539,-.0986]],S,3,()=>.82);
 m.lathe([[.540,-.0984],[.538,-.0955,.0015],[.533,-.0985,.002],[.532,-.107],[.532,-.150,.006],[.524,-.158]],S,0,(r,y)=>mix(.3,.85,ss(-.158,-.1,y)));
 m.lathe([[.526,-.158],[.424,-.158]],S,7,()=>.62);
 m.lathe([[.426,-.158],[.418,-.150,.004],[.415,-.112,.003],[.406,-.1065,.002],[.402,-.1095]],S,0,(r,y)=>mix(.35,.9,ss(-.158,-.11,y)));
 m.lathe([[.404,-.1088],[.150,-.0085]],S,3,r=>.62+.35*ss(.15,.3,r));
 for(let k=0;k<N;k++){const a=(k+.5)*TAU/N,s=Math.sin(a),c=Math.cos(a);m.box([s*.474,-.134,c*.474],[c,0,-s],[0,1,0],[s,0,c],[.0038,.0265,.057],.0016,0,.85)}
 // 中间的金塔和四支把手
 m.lathe([[.156,-.010],[.150,.004,.004],[.128,.006,.004],[.118,.020,.012],[.070,.040,.03],[.046,.085,.03],[.040,.125,.012],[.058,.134,.005],[.060,.146,.006],[.044,.155,.008],[.050,.176,.014],[.046,.212,.02],[.024,.226,.006],[.020,.238,.004],[.030,.246,.004],[.030,.254,.004],[.014,.262,.004],[.001,.2625]],64,0,(r,y)=>.6+.4*ss(0,.08,y));
 m.rod([0,.284,0],[0,1,0],SPH(.027),32,0);
 for(let k=0;k<4;k++){const a=k*PI/2+.3,s=Math.sin(a),c=Math.cos(a);m.rod([0,.194,0],[s,0,c],[[.03,.012],[.06,.0105],[.066,.0155],[.072,.0155],[.078,.0095],[.12,.0082],[.158,.0095],[.163,.0135],[.170,.0135],[.176,.008]],20,0);m.rod([s*.196,.194,c*.196],[s,0,c],SPH(.0235),24,0)}
 return m.up(old)}
// —— 转盘上的字和颜色 ——
const RED='#980a12',BLK='#0b0a0a',GRN='#0f6b43',INK='#fff3d6';
const C12=['#a3140f','#143f8f','#0f6b43','#c07a10','#5a2a91','#0f7480','#b04a78','#5d6b12','#a84a12','#3a4a5e','#7a1f4a','#14140f'];
const SEQ=[0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26],REDS=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
const colOf=n=>n===0?'g':REDS.has(n)?'r':'k';
let W=null; // 现在这个盘：{N,items:[{t,c}],map:[每一格是第几个]}
function wheel37(){const s=[0,...SEQ.slice(1).reverse()];return{key:'37',N:37,cells:s.map(n=>({t:String(n),c:{g:GRN,r:RED,k:BLK}[colOf(n)],v:n}))}}
function wheelOf(list){const n=list.length;let N=n;while(N<20)N+=n;return{key:JSON.stringify(list),N,cells:Array.from({length:N},(_,i)=>({t:list[i%n].t,c:list[i%n].c,v:i%n}))}}
const cA=document.createElement('canvas'),cM=document.createElement('canvas');let texA,texM,TS=2048;
function paint(w){cA.width=cA.height=cM.width=cM.height=TS;const a=cA.getContext('2d'),m=cM.getContext('2d'),K=TS/1.34,dl=TAU/w.N,both=f=>{f(a,0);f(m,1)};
 a.fillStyle='#0a0908';a.fillRect(0,0,TS,TS);m.fillStyle='#000';m.fillRect(0,0,TS,TS);both(x=>{x.setTransform(1,0,0,1,TS/2,TS/2)});
 const wedge=(x,k,r0,r1)=>{const t=PI/2-k*dl;x.beginPath();x.arc(0,0,r1*K,t-dl/2,t+dl/2);x.arc(0,0,r0*K,t+dl/2,t-dl/2,true);x.closePath()};
 w.cells.forEach((c,k)=>{a.fillStyle=c.c;wedge(a,k,.40,.66);a.fill()});
 // 每格之间一道金线
 both((x,i)=>{x.strokeStyle=i?'#fff':'#000';x.lineWidth=.0042*K;for(let k=0;k<w.N;k++){const t=PI/2-(k+.5)*dl;x.beginPath();x.moveTo(Math.cos(t)*.53*K,Math.sin(t)*.53*K);x.lineTo(Math.cos(t)*.66*K,Math.sin(t)*.66*K);x.stroke()}});
 // 数字 / 名字：头朝中间，站在盘边看是正的
 w.cells.forEach((c,k)=>{a.save();a.rotate(-k*dl);a.translate(0,.594*K);a.fillStyle=INK;a.textAlign='center';a.textBaseline='middle';
  const F=(s,serif)=>`700 ${s*K}px ${serif?'"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif':'Georgia,"Times New Roman",serif'}`,cw=.594*dl*.84,ch=.088;
  if(w.key==='37'){a.font=F(.069);a.fillText(c.t,0,.004*K,cw*K)}
  else{const g=[...c.t].slice(0,4),cjk=/[^\x00-\xff]/.test(c.t),rows=!cjk?[[...c.t].slice(0,5).join('')]:g.length<=2?[g.join('')]:[g.slice(0,2).join(''),g.slice(2).join('')],s=Math.min(ch/rows.length*(rows.length>1?1:.92),cw/(cjk?Math.max(...rows.map(r=>[...r].length)):Math.max(1.4,rows[0].length*.62)));a.font=F(s,1);rows.forEach((r,i)=>a.fillText(r,0,(i-(rows.length-1)/2)*s*1.04*K,cw*K))}a.restore()});
 // 中间那块黑漆：金丝镶的放射菱花
 a.fillStyle='#070606';a.beginPath();a.arc(0,0,.409*K,0,TAU);a.fill();both((x,i)=>{const C=i?'#fff':'#000';x.strokeStyle=x.fillStyle=C;for(const[r,l]of[[.385,.004],[.375,.0018],[.215,.003]]){x.lineWidth=l*K;x.beginPath();x.arc(0,0,r*K,0,TAU);x.stroke()}
  for(let k=0;k<24;k++){x.save();x.rotate(k*TAU/24);const L=k&1;x.beginPath();x.moveTo(0,(L?.262:.225)*K);x.lineTo((L?.008:.0155)*K,.300*K);x.lineTo(0,(L?.340:.368)*K);x.lineTo((L?-.008:-.0155)*K,.300*K);x.closePath();if(L)x.fill();else{x.lineWidth=.0028*K;x.stroke();x.beginPath();x.moveTo(0,.262*K);x.lineTo(.0062*K,.300*K);x.lineTo(0,.335*K);x.lineTo(-.0062*K,.300*K);x.closePath();x.fill()}x.restore()}});
 const up=(t,fi,f,c)=>{gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,fi,f,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,8)};
 up(texA,gl.SRGB8_ALPHA8,gl.RGBA,cA);up(texM,gl.R8,gl.RED,cM)}
function setWheel(w){if(W&&W.key===w.key)return;W=w;paint(w);G.rotor=mkRotor(w.N,G.rotor)}
// —— 开机 ——
const G={ok:false,scale:1};
function prog(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw new Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}['aP','aN','aM','aC','aD'].forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.bindAttribLocation(p,5,'aA');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k]=gl.getUniformLocation(p,k)}return{p,u}}
const MAXP=420,PA=new Float32Array(MAXP*12),TR=new Float32Array(48*2*4);
function glStart(){gl=cv.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});if(!gl)return false;
 G.f16=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');G.an=gl.getExtension('EXT_texture_filter_anisotropic');if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096)TS=1024;
 G.pm=prog(VM,FM);G.ps=prog(VS,FS);G.pst=prog(VQ,FST);G.pb=prog(VQ,FBR);G.pc=prog(VQ,FCO);G.pp=prog(VP,FP);G.pt=prog(VT,FT);
 G.q=gl.createVertexArray();gl.bindVertexArray(G.q);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 G.pv=gl.createVertexArray();gl.bindVertexArray(G.pv);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);[[5,0],[3,16],[4,32]].forEach(([l,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o);gl.vertexAttribDivisor(l,1)});
 G.tv=gl.createVertexArray();gl.bindVertexArray(G.tv);G.tvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.tvb);gl.bufferData(gl.ARRAY_BUFFER,TR.byteLength,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
 texA=gl.createTexture();texM=gl.createTexture();
 G.stone=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.stone);gl.texStorage2D(gl.TEXTURE_2D,11,gl.RGBA8,1024,1024);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,G.stone,0);gl.viewport(0,0,1024,1024);gl.useProgram(G.pst.p);gl.bindVertexArray(G.q);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.deleteFramebuffer(f);gl.bindTexture(gl.TEXTURE_2D,G.stone);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,8);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,1536,1536);for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 G.stator=mkStator();const bm=new Mesh();bm.rod([0,0,0],[0,1,0],SPH(GEO.RB,24),36,4);G.ball=bm.up();const gm=new Mesh();gm.lathe([[4,-.215],[.9,-.215]],96,5);G.floor=gm.up();
 const k=[-.42,.80,-.42],l=Math.hypot(...k);G.key=k.map(v=>v/l);G.sm=M4.mul(M4.ortho(1.2,.5,5),M4.look(G.key.map(v=>v*2.6),[0,0,0]));G.ok=true;return true}
function size(){const w=cv.clientWidth||innerWidth,h=cv.clientHeight||innerHeight,d=Math.min(devicePixelRatio||1,2)*G.scale,W2=Math.max(2,Math.round(w*d)),H2=Math.max(2,Math.round(h*d));G.cw=w;G.ch=h;if(cv.width===W2&&cv.height===H2&&G.ms)return;cv.width=W2;cv.height=H2;
 const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;for(const o of[G.ms,G.rs,...(G.bl||[])])if(o){gl.deleteFramebuffer(o.f);o.t&&gl.deleteTexture(o.t);o.r&&gl.deleteRenderbuffer(o.r);o.d&&gl.deleteRenderbuffer(o.d)}
 const tex=(w,h)=>{const o={w,h,t:gl.createTexture(),f:gl.createFramebuffer()};gl.bindTexture(gl.TEXTURE_2D,o.t);gl.texImage2D(gl.TEXTURE_2D,0,F,w,h,0,gl.RGBA,T,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,o.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,o.t,0);return o};
 const s=Math.min(4,gl.getInternalformatParameter(gl.RENDERBUFFER,F,gl.SAMPLES)[0]||0),m={f:gl.createFramebuffer(),r:gl.createRenderbuffer(),d:gl.createRenderbuffer()};gl.bindFramebuffer(gl.FRAMEBUFFER,m.f);gl.bindRenderbuffer(gl.RENDERBUFFER,m.r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,F,W2,H2);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,m.r);gl.bindRenderbuffer(gl.RENDERBUFFER,m.d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,W2,H2);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,m.d);G.ms=m;G.rs=tex(W2,H2);
 G.bl=[];let a=W2,c=H2;for(let i=0;i<6;i++){a=Math.max(2,a>>1);c=Math.max(2,c>>1);G.bl.push(tex(a,c))}}
// —— 粒子：金箔片和火花 ——
const PT=[];function burst(o,n,k,c,sp,up){for(let i=0;i<n&&PT.length<MAXP;i++){const a=R(0,TAU),v=Math.sqrt(Math.random())*sp;PT.push({x:o[0],y:o[1],z:o[2],vx:Math.cos(a)*v,vy:R(.45,1)*up,vz:Math.sin(a)*v,s:k?R(.006,.015):R(.006,.02),k,c,l:0,L:k?R(1.6,3.2):R(.5,1.3),r:R(0,TAU),r2:R(0,TAU),w:R(-4,4),w2:R(4,11)})}}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>p.L){PT.splice(i,1);continue}const d=Math.exp(-(p.k?2.2:1.3)*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-(p.k?1.25:1.6)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.r2+=p.w2*dt}}
// —— 画一格 ——
const V={eye:[0,1,2],tgt:[0,0,0],fov:.56,sx:0,sy:0,phi:0,ball:null,ballA:0,win:0,winA:0,winC:[1,.7,.3],dim:1,ray:0,trail:null,trailA:0,t:0};
function draw(){size();const W2=cv.width,H2=cv.height,mR=M4.rotY(V.phi),mI=M4.rotY(0),b=V.ball||[0,-9,0],mB=M4.rotY(0,b[0],b[1],b[2]);
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.depthMask(true);
 const geo=(p,o,m)=>{gl.uniformMatrix4fv(p.u.uM,false,m);gl.bindVertexArray(o.vao);gl.drawElements(gl.TRIANGLES,o.n,gl.UNSIGNED_INT,0)};
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,1536,1536);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(G.ps.p);gl.uniformMatrix4fv(G.ps.u.uVP,false,G.sm);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);geo(G.ps,G.stator,mI);geo(G.ps,G.rotor,mR);if(V.ball)geo(G.ps,G.ball,mB);gl.disable(gl.POLYGON_OFFSET_FILL);
 const pr=M4.persp(V.fov,W2/H2,.2,70);pr[8]=-V.sx;pr[9]=-V.sy;const vp=M4.mul(pr,M4.look(V.eye,V.tgt));V.vp=vp;
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W2,H2);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const p=G.pm,u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniformMatrix4fv(u.uSM,false,G.sm);gl.uniform3fv(u.uCam,V.eye);gl.uniform3fv(u.uKey,G.key);gl.uniform3fv(u.uBall,b);gl.uniform4f(u.uWin,V.winA,PI/W.N,V.win*1.5,V.win);gl.uniform3fv(u.uWinC,V.winC);gl.uniform1f(u.uGlow,V.win*.25);gl.uniform1f(u.uDim,V.dim);
 [[texA,'uTex'],[texM,'uMask'],[G.stone,'uStone'],[G.st,'uSh']].forEach(([t,n],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(u[n],i)});gl.activeTexture(gl.TEXTURE0);
 gl.uniform1f(u.uNoSh,0);geo(p,G.stator,mI);geo(p,G.rotor,mR);if(V.ball)geo(p,G.ball,mB);gl.uniform1f(u.uNoSh,1);geo(p,G.floor,mI);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 if(V.trail&&V.trailA>.01){const n=V.trail.length;for(let i=0;i<n;i++){const q=V.trail[i],r=Math.hypot(q[0],q[2]),a=V.trailA*(1-i/(n-1)),w=.017*(1-i/n*.7),y=q[1]-.012;TR.set([q[0]*(1-w/r),y,q[2]*(1-w/r),a,q[0]*(1+w/r),y,q[2]*(1+w/r),a],i*8)}gl.useProgram(G.pt.p);gl.uniformMatrix4fv(G.pt.u.uVP,false,vp);gl.uniform3f(G.pt.u.uC,1.0,.62,.22);gl.bindVertexArray(G.tv);gl.bindBuffer(gl.ARRAY_BUFFER,G.tvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,TR,0,n*8);gl.drawArrays(gl.TRIANGLE_STRIP,0,n*2)}
 if(PT.length){let i=0;for(const q of PT){const f=Math.min(1,(q.L-q.l)/.4)*Math.min(1,q.l/.05),fl=q.k?.5+3*Math.pow(Math.abs(Math.sin(q.r2*1.3+q.r)),14):2.6;PA.set([q.x,q.y,q.z,q.s*2.4,q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f,q.r,q.r2,0,q.k],i*12);i++}gl.useProgram(G.pp.p);gl.uniformMatrix4fv(G.pp.u.uVP,false,vp);gl.uniform1f(G.pp.u.uAs,H2/W2);gl.bindVertexArray(G.pv);gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,i*12);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,i)}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,G.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,G.rs.f);gl.blitFramebuffer(0,0,W2,H2,0,0,W2,H2,gl.COLOR_BUFFER_BIT,gl.NEAREST);
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
 gl.bindVertexArray(G.q);gl.useProgram(G.pb.p);gl.uniform1i(G.pb.u.uS,0);let s=G.rs;G.bl.forEach((d,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);gl.bindTexture(gl.TEXTURE_2D,s.t);gl.uniform2f(G.pb.u.uP,1/s.w,1/s.h);gl.uniform1f(G.pb.u.uK,i?0:1);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);s=d});
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W2,H2);gl.useProgram(G.pc.p);const c=G.pc.u;[[G.rs,'uS'],[G.bl[1],'uB1'],[G.bl[3],'uB2'],[G.bl[5],'uB3']].forEach(([t,n],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t.t);gl.uniform1i(c[n],i)});gl.activeTexture(gl.TEXTURE0);
 const q=proj(b);gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAsp,W2/H2);gl.uniform1f(c.uBl,1);gl.uniform4f(c.uRay,q[0],q[1],V.ray,2.2);gl.uniform3fv(c.uRC,V.winC);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
function proj(p){const m=V.vp,w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]}
// ===== 声音：全部是算出来的，没有录音 =====
const A={c:null,on:true,roll:null};
function audioOn(){if(!A.on)return;if(A.c){if(A.c.state==='suspended')A.c.resume().catch(()=>{});return}
 const X=window.AudioContext||window.webkitAudioContext;if(!X)return;try{A.c=new X()}catch(e){return}buildAudio(A.c)}
function buildAudio(c){A.c=c;const n=c.sampleRate*2|0;A.nb=c.createBuffer(1,n,c.sampleRate);const d=A.nb.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
 const m=A.m=c.createGain();m.gain.value=.95;const cp=c.createDynamicsCompressor();cp.threshold.value=-14;cp.ratio.value=3;cp.attack.value=.004;cp.release.value=.18;const lm=c.createDynamicsCompressor();lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.07;A.hb=c.createGain();A.hb.gain.value=2.6;A.hb.connect(m);m.connect(cp);cp.connect(lm);const o=c.createGain();o.gain.value=.86;lm.connect(o);o.connect(c.destination);
 const L=c.sampleRate*2.6|0,ir=c.createBuffer(2,L,c.sampleRate);for(let h=0;h<2;h++){const q=ir.getChannelData(h);let lp=0;for(let i=0;i<L;i++){const t=i/L;lp+=((Math.random()*2-1)-lp)*(.75-.55*t);q[i]=lp*Math.pow(1-t,2.6)*(i<200?i/200:1)}}A.rv=c.createConvolver();A.rv.buffer=ir;const rg=c.createGain();rg.gain.value=.55;A.rv.connect(rg);rg.connect(m);
 // 小球在木道上滚的声音：一直开着，音量和音高跟着真正的速度走
 const s=c.createBufferSource();s.buffer=A.nb;s.loop=true;const b=c.createBiquadFilter();b.type='bandpass';b.Q.value=1.1;b.frequency.value=500;const b2=c.createBiquadFilter();b2.type='bandpass';b2.Q.value=3;b2.frequency.value=1800;const g=c.createGain();g.gain.value=0;const g2=c.createGain();g2.gain.value=.35;s.connect(b);s.connect(b2);b2.connect(g2);b.connect(g);g2.connect(g);const pn=c.createStereoPanner?c.createStereoPanner():null;if(pn){g.connect(pn);pn.connect(m);pn.connect(A.rv)}else g.connect(m);s.start();A.roll={b,b2,g,pn}}
const nw=()=>A.c.currentTime,ok=()=>A.on&&A.c&&A.c.state!=='closed';
function rollSnd(v,pan){if(!A.roll)return;const t=nw(),r=A.roll;r.g.gain.setTargetAtTime(A.on?Math.min(.42,v*.045):0,t,.04);r.b.frequency.setTargetAtTime(260+v*62,t,.05);r.b2.frequency.setTargetAtTime(1100+v*170,t,.05);if(r.pn)r.pn.pan.setTargetAtTime(clamp(pan,-1,1)*.6,t,.02)}
function send(n,w,pan){let x=n;if(pan&&A.c.createStereoPanner){const p=A.c.createStereoPanner();p.pan.value=clamp(pan,-.8,.8);n.connect(p);x=p}x.connect(A.m);if(w){const g=A.c.createGain();g.gain.value=w;x.connect(g);g.connect(A.rv)}}
function tone(o){const c=A.c,t=o.t||nw(),v=c.createGain(),s=c.createOscillator();s.type=o.k||'sine';s.frequency.setValueAtTime(o.f,t);if(o.f1)s.frequency.exponentialRampToValueAtTime(o.f1,t+(o.sl||o.d));v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(o.g,t+(o.a||.002));v.gain.exponentialRampToValueAtTime(.0001,t+o.d);s.connect(v);send(v,o.w||0,o.p);s.start(t);s.stop(t+o.d+.05)}
function nois(o){const c=A.c,t=o.t||nw(),v=c.createGain(),s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=A.nb;s.loop=true;f.type=o.k||'bandpass';f.Q.value=o.q||1;f.frequency.setValueAtTime(o.f,t);if(o.f1)f.frequency.exponentialRampToValueAtTime(o.f1,t+o.d);v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(o.g,t+(o.a||.001));v.gain.exponentialRampToValueAtTime(.0001,t+o.d);s.connect(f);f.connect(v);send(v,o.w||0,o.p);s.start(t,Math.random()*1.5);s.stop(t+o.d+.05)}
const bell=(f,g,d,t,w=.5)=>{for(const[m,a,l]of[[1,1,1],[2,.42,.6],[2.76,.28,.45],[5.4,.1,.22]])tone({f:f*m,g:g*a,d:d*l,t,w})};
function pad(fs,g,d,t,cut=1500){const c=A.c,v=c.createGain(),l=c.createBiquadFilter();l.type='lowpass';l.frequency.setValueAtTime(300,t);l.frequency.linearRampToValueAtTime(cut,t+d*.35);l.frequency.exponentialRampToValueAtTime(280,t+d);v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(g,t+.06);v.gain.setTargetAtTime(.0001,t+d*.45,d*.18);for(const f of fs)for(const q of[-8,7]){const s=c.createOscillator();s.type='sawtooth';s.frequency.value=f;s.detune.value=q;const e=c.createGain();e.gain.value=1/fs.length;s.connect(e);e.connect(l);s.start(t);s.stop(t+d+.4)}l.connect(v);send(v,.5)}
const boom=(g,t)=>{tone({f:150,f1:52,sl:.09,d:.8,g,t,w:.25});nois({k:'lowpass',f:900,f1:120,d:.25,g:g*.5,t,w:.3})};
const sfx={
 tap(){if(ok()){nois({f:2600,q:7,d:.03,g:.22});tone({f:880,d:.05,g:.05})}},
 pick(i=0){if(ok()){const f=[587,659,784,880,988,1175][i%6];bell(f,.09,.7,nw(),.35);nois({f:3200,q:6,d:.025,g:.18})}},
 no(){if(ok())tone({k:'triangle',f:190,f1:150,d:.16,g:.18})},
 // 小球撞到的东西不同，声音不同：木道、金挡钉、金隔片、珐琅格底
 hit(k,v,p){if(!ok())return;const r=R(.94,1.06),m0=A.m;A.m=A.hb;try{sfx.hit1(k,v,p,r)}finally{A.m=m0}},
 hit1(k,v,p,r){
  if(k==='pin'){for(const[m,g,d]of[[1,.17,.35],[1.52,.10,.22],[2.31,.07,.14]])tone({f:2350*r*m,g:g*(.35+v),d,p,w:.35});nois({f:4200,q:3,d:.018,g:.35*(.4+v),p})}
  else if(k==='fret'){tone({f:3300*r,g:.10*(.35+v),d:.10,p,w:.25});tone({f:5150*r,g:.05*(.35+v),d:.06,p});nois({f:2700*r,q:4,d:.022,g:.6*(.3+v),p,w:.15})}
  else if(k==='floor'){nois({f:1150*r,q:5,d:.035,g:.8*(.25+v),p,w:.15});tone({f:640*r,f1:480,d:.05,g:.16*(.3+v),p})}
  else if(k==='drop')nois({f:700,f1:380,q:1.4,d:.35,g:.16,p});
  else{nois({f:820*r,q:3.5,d:.045,g:.6*(.25+v),p,w:.12});tone({f:310*r,f1:220,d:.06,g:.18*(.25+v),p})}},
 launch(){if(!ok())return;const t=nw();nois({f:260,f1:1300,q:.8,d:.9,g:.16,a:.5,t,w:.3});boom(.34,t);pad([73.4,110,146.8],.10,2.4,t,700)},
 tense(d){if(!ok())return;const t=nw();const n=Math.max(3,Math.floor(d/.5));for(let i=0;i<n;i++)tone({f:92,f1:48,sl:.06,d:.3,g:.10+.13*i/n,t:t+i*d/n,w:.15})},
 // 停了：先一记重的，再和弦。猜中的人越多、越难，和弦越满
 land(big,col){if(!ok())return;const t=nw(),root=col==='g'?164.8:146.8;boom(big?.62:.42,t);bell(root*4,.13,2.2,t);bell(root*6,.08,1.8,t+.02);
  if(big){pad([root/2,root,root*1.5,root*2,root*2.52],big>1?.26:.18,big>1?3.4:2.4,t+.03,big>1?3200:2300);const s=[1,1.26,1.5,2,2.52,3,4];s.forEach((m,i)=>bell(root*2*m,.085,1.1,t+.10+i*.075));if(big>1){boom(.55,t+.62);s.forEach((m,i)=>bell(root*4*m,.055,1.2,t+.70+i*.06));nois({k:'highpass',f:6000,d:1.8,g:.07,t:t+.62,w:.4})}}},
 win(){if(!ok())return;const t=nw();[[0,[146.8,220,293.7,370]],[.36,[164.8,246.9,329.6,415.3]],[.72,[220,277.2,330,440,554.4]]].forEach(([d,n],i)=>{pad(n,.2,i===2?3:.7,t+d,2800);boom(.5,t+d);bell(n[n.length-1]*2,.1,1.5,t+d)})}};
// ===== 玩法 =====
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;if(t==='button')e.type='button';return e};
const KEY='lunpan1',CJK=['一','二','三','四','五','六','七','八','九','十','十一','十二'];
const TASK=['唱一首歌','讲个笑话','学动物叫','夸左边的人','做十个深蹲','自拍一张','这次放过你','你指定一个人'];
const S={n:3,rounds:5,picks:3,dbl:true,loser:'',wn:4,out:false,again:false,fast:false,names:[],opts:TASK.slice(),hist:[],best:0,snd:1,g:null};
const int=(v,a,b,d)=>Number.isInteger(v)&&v>=a&&v<=b?v:d,str=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const nameOf=i=>(S.names[i]||'').trim()||CJK[i]+'号';
// 猜的东西：[代号, 显示, 分数, 对不对]。分数 = 36 ÷ 盖住几个数字，所以每一种猜法平均下来一样多
const BETS=[['low','小 1–18',2,n=>n>0&&n<19],['even','双',2,n=>n>0&&n%2===0],['red','红',2,n=>colOf(n)==='r'],['black','黑',2,n=>colOf(n)==='k'],['odd','单',2,n=>n%2===1],['high','大 19–36',2,n=>n>18],['d1','1–12',3,n=>n>0&&n<13],['d2','13–24',3,n=>n>12&&n<25],['d3','25–36',3,n=>n>24]],BY=Object.create(null);BETS.forEach(b=>BY[b[0]]=b);for(let n=0;n<37;n++)BY['n'+n]=['n'+n,String(n),36,m=>m===n];
for(let j=0;j<3;j++)BY['c'+(j+1)]=['c'+(j+1),(j+1)+' 那一排',3,n=>n>0&&(n-1)%3===j];
// 桌面：u 是沿着桌子的长边（0 那一格、12 排数字、整排），a 是横的（三条数字、十二个数、红黑单双大小）
// 格子 [代号,u0,u1,a0,a1]；线和角 [代号,u,a,mu,ma]（mu、ma 是 0 就是线上窄窄一条，.5 就是跨半格）
const CELLS=[['n0',0,1,0,3]],SPOTS=[];
{const num=(c,j)=>3*c+j+1,combo=(ns,u,a,mu,ma)=>{ns=ns.slice().sort((x,y)=>x-y);const k='x'+ns.join('_'),L=ns.length,t=L===3&&ns[0]>0||L===6?ns[0]+'–'+ns[L-1]:L===4&&ns[0]===0?'0–3':ns.join('/');BY[k]=[k,t,36/L,n=>ns.includes(n),ns];SPOTS.push([k,u,a,mu,ma])};
 for(let c=0;c<12;c++)for(let j=0;j<3;j++){CELLS.push(['n'+num(c,j),1+c,2+c,j,j+1]);if(c<11)combo([num(c,j),num(c+1,j)],2+c,j+.5,0,.5);if(j<2)combo([num(c,j),num(c,j+1)],1.5+c,j+1,.5,0);if(c<11&&j<2)combo([num(c,j),num(c,j+1),num(c+1,j),num(c+1,j+1)],2+c,j+1,0,0)}
 for(let c=0;c<12;c++){combo([num(c,0),num(c,1),num(c,2)],1.5+c,0,.5,0);if(c<11)combo([0,1,2,3,4,5].map(i=>num(c+(i>2),i%3)),2+c,0,0,0)}
 for(let j=0;j<3;j++){combo([0,j+1],1,j+.5,0,.5);CELLS.push(['c'+(j+1),13,14,j,j+1])}combo([0,1,2],1,1,0,0);combo([0,2,3],1,2,0,0);combo([0,1,2,3],1,0,0,0);
 for(let d=0;d<3;d++)CELLS.push(['d'+(d+1),1+4*d,5+4*d,-1,0]);BETS.slice(0,6).forEach((b,i)=>CELLS.push([b[0],1+2*i,3+2*i,-2,-1]))}
const covers=(k,n)=>BY[k][3](n);
(function load(){let o;try{o=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){return}if(!o||typeof o!=='object')return;S.n=int(o.n,1,8,3);S.rounds=[3,5,10].includes(o.rounds)?o.rounds:5;S.picks=[1,3,5].includes(o.picks)?o.picks:3;S.wn=int(o.wn,2,12,4);S.snd=o.snd===0?0:1;S.best=int(o.best,0,99999,0);for(const k of['dbl','out','again','fast'])if(typeof o[k]==='boolean')S[k]=o[k];S.loser=str(o.loser,20);if(Array.isArray(o.names))S.names=o.names.slice(0,12).map(v=>str(v,8));if(Array.isArray(o.opts)){const q=o.opts.map(v=>str(v,12)).slice(0,12);if(q.filter(v=>v.trim()).length>=2)S.opts=q}if(Array.isArray(o.hist))S.hist=o.hist.filter(v=>Number.isInteger(v)&&v>=0&&v<37).slice(0,12);S.g=okGame(o.g)})();
const gain=(sel,q,x)=>sel.reduce((a,k)=>a+(BY[k][3](q)?BY[k][2]*x:0),0);
const mult=g=>g.dbl&&g.r===g.rounds-1?2:1;
// 存档坏了就不接着玩，不会卡住
function okGame(g){try{if(!g||typeof g!=='object')return null;if(g.m==='guess'){if(!(g.n>=1&&g.n<=8&&g.pts.length===g.n&&g.sel.length===g.n&&g.last.length===g.n&&[3,5,10].includes(g.rounds)&&g.r>=0&&g.r<g.rounds&&g.picks>=1&&g.picks<=5&&g.turn>=0&&g.turn<=g.n&&['pick','res','rank'].includes(g.ph)))return null;if(!g.pts.every(Number.isInteger)||!g.sel.every(s=>Array.isArray(s)&&s.length<=g.picks&&s.every(k=>typeof k==='string'&&!!BY[k])))return null;if(g.ph!=='pick'&&!(Number.isInteger(g.q)&&g.q>=0&&g.q<37))return null;return g}
  if(g.m==='who'){if(!(Array.isArray(g.alive)&&g.alive.length>=1&&g.alive.length<=12&&g.alive.every(i=>Number.isInteger(i)&&i>=0&&i<12)&&['ready','res','end'].includes(g.ph)&&(g.st===0||g.st===1)))return null;if(g.ph==='res'&&!Number.isInteger(g.q))return null;return g}
  if(g.m==='own')return['ready','res'].includes(g.ph)&&(g.ph==='ready'||Number.isInteger(g.q))?g:null}catch(e){}return null}
const optList=()=>S.opts.map((t,i)=>({t:t.trim(),i})).filter(o=>o.t);
const optWheel=()=>wheelOf(optList().map(o=>({t:o.t,c:C12[o.i%12]}))),whoWheel=a=>a.length>1?wheelOf(a.map(i=>({t:nameOf(i),c:C12[i]}))):W||wheel37();
const gWheel=g=>!g||g.m==='guess'?wheel37():g.m==='own'||g.st===1?optWheel():whoWheel(g.alive);
// —— 转 ——
let SP=null;const canFlick=()=>!SP&&B.dataset.m==='ready';
function spin(){const g=S.g;if(SP||!g)return;audioOn();const w=W;let sm=null;for(let i=0;i<20&&!sm;i++)sm=simulate(w.N,S.fast);
 let cell;if(g.m==='guess'){g.q=fair(37);cell=w.cells.findIndex(c=>c.v===g.q)}else{const n=w.cells.reduce((a,c)=>Math.max(a,c.v+1),0);cell=fair(w.N);g.q=cell%n}
 settle(g);save();                                                    // 结果按下去就定了，先存好：转到一半关掉再开，还是同一个
 V.win=0;V.ray=0;const dl=TAU/w.N,beta=(sm.k-cell)*dl,ps=V.phi;let D=((ps-beta)%TAU+TAU)%TAU;if(D<1.3)D+=TAU;const TL=S.fast?.55+D*.09:.8+D*.13;
 const a0=Math.atan2(sm.P[0],sm.P[2]);let a1=Math.atan2(sm.P[3],sm.P[5]);const w0=((a1-a0+3*PI)%TAU-PI)*120;
 SP={sm,cell,dl,ps,D,TL,t:0,a0,w0,ev:0,g,tense:false,done:false,rest:null};setM('spin');sfx.launch()}
function settle(g){if(g.m==='guess'){const x=mult(g);g.last=g.sel.map(s=>gain(s,g.q,x));g.pts=g.pts.map((p,i)=>p+g.last[i]);g.ph='res';S.hist.unshift(g.q);S.hist.length=Math.min(S.hist.length,12)}
 else if(g.m==='who'&&g.st===0){g.hit=g.alive[g.q];g.ph='res'}else g.ph='res'}
function spinStep(dt){const s=SP;s.t+=dt;const sm=s.sm;let t=s.t-s.TL;
 if(t<0){const u=s.t/s.TL,T=s.TL,v0=-.12,v1=sm.W0,h00=2*u*u*u-3*u*u+1,h10=u*u*u-2*u*u+u,h01=1-h00,h11=u*u*u-u*u;V.phi=h00*s.ps+h10*T*v0+h01*(s.ps-s.D)+h11*T*v1;const TB=Math.min(.8,T*.8),q=clamp(1+t/TB),a=s.a0-s.w0*TB/2*(1-q*q);V.ball=[Math.sin(a)*.8795,.0365,Math.cos(a)*.8795];s.v=Math.abs(s.w0)*q;V.trail=null;rollSnd(s.v*.9,V.ball[0]);return}
 const b=s.ps-s.D,P=sm.P,n=P.length/3-1;
 if(t<sm.T){V.phi=b+sm.phi(t);const f=Math.min(n-1e-4,t*120),i=Math.floor(f),k=f-i,o=i*3;const at=f=>{f=clamp(f,0,n-1e-4);const i=Math.floor(f),k=f-i,o=i*3;return[mix(P[o],P[o+3],k),mix(P[o+1],P[o+4],k),mix(P[o+2],P[o+5],k)]};V.ball=at(f);
  const sp=Math.hypot(P[o+3]-P[o],P[o+5]-P[o+2])*120;s.v=sp;V.trail=Array.from({length:24},(_,j)=>at(f-j*1.6));V.trailA=ss(2.2,7,sp)*.55;
  const roll=t<sm.drop?sp:sp*.35;rollSnd(roll,V.ball[0]);
  while(s.ev<sm.EV.length&&sm.EV[s.ev][0]<=t){const e=sm.EV[s.ev++];sfx.hit(e[1],e[2],V.ball[0]);if(e[1]==='pin'||e[1]==='fret'&&e[2]>.35)burst([V.ball[0],V.ball[1]+.01,V.ball[2]],e[1]==='pin'?9:4,0,[1,.72,.32],.45,.55)}
  if(!s.tense&&t>sm.drop-(S.fast?1.2:2.2)){s.tense=true;sfx.tense(S.fast?1.2:2.2)}return}
 // 停稳：盘子慢慢刹住，小球留在格子里
 if(!s.rest){s.rest={phi:b+sm.phi(sm.T),w:sm.W0*Math.exp(-sm.wk*sm.T)};s.tr=0;V.trail=null;rollSnd(0,0);landed(s)}
 s.tr+=dt;const TB=1.7,q=Math.min(s.tr,TB);V.phi=s.rest.phi+s.rest.w*(q-q*q/(2*TB));seat(s.cell,sm.rest);
 if(s.tr>(S.fast?1.15:1.7)&&!s.done){s.done=true;SP=null;showRes()}}
let SEAT=null;function seat(cell,r){SEAT=r?{cell,...r}:SEAT;if(!SEAT)return;const a=SEAT.cell*TAU/W.N+SEAT.off+V.phi;V.ball=[Math.sin(a)*SEAT.r,SEAT.y,Math.cos(a)*SEAT.r]}
function landed(s){const g=s.g,c=W.cells[s.cell],h=c.c;let big=1;if(g.m==='guess'){const m=Math.max(...g.last);big=m>=36?2:m>0?1:0}
 const rgb=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);V.winC=g.m==='guess'&&colOf(g.q)==='k'?[1,.72,.32]:rgb.map(v=>Math.min(1,v*.9+.10));V.winA=s.cell*s.dl;V.winT=1;V.rayT=big?big>1?1.5:.85:.3;sfx.land(big,g.m==='guess'?colOf(g.q):'r');
 burst([V.ball[0],V.ball[1]+.03,V.ball[2]],big>1?150:big?70:16,1,[1,.74,.32],.75,big>1?2.1:1.6);burst(V.ball,big?34:12,0,[1,.75,.38],.6,1.4);try{navigator.vibrate&&navigator.vibrate(big?[30,40,60]:25)}catch(e){}
 P().replaceChildren();const p=$('plq');p.className='plq on '+(g.m==='guess'?colOf(g.q):'t');$('plT').textContent=g.m==='guess'?String(g.q):c.t;$('plS').textContent=g.m!=='guess'?'':g.q===0?'零':(colOf(g.q)==='r'?'红':'黑')+' · '+(g.q%2?'单':'双')+' · '+(g.q<19?'小':'大')}
function skip(){if(!SP||SP.rest)return;const s=SP;s.t=Math.max(s.t,s.TL+s.sm.T-.02);s.ev=s.sm.EV.length;s.tense=true}
// —— 猜轮盘 ——
function newGuess(){S.g={m:'guess',n:S.n,rounds:S.rounds,picks:S.picks,dbl:S.dbl,r:0,turn:0,sel:Array.from({length:S.n},()=>[]),pts:Array(S.n).fill(0),last:Array(S.n).fill(0),q:null,ph:'pick'};save();go()}
function nextRound(){const g=S.g;if(g.r>=g.rounds-1){g.ph='rank';if(g.n===1&&g.pts[0]>S.best){S.best=g.pts[0];g.rec=1}save();sfx.win();go();burst([0,.3,0],160,1,[1,.76,.36],1.3,2.2);return}g.r++;g.turn=0;g.sel=g.sel.map(()=>[]);g.last=g.last.map(()=>0);g.q=null;g.ph='pick';save();go()}
const rankOf=g=>g.pts.map((p,i)=>({i,p,k:1+g.pts.filter(v=>v>p).length})).sort((a,b)=>b.p-a.p||a.i-b.i);
// —— 点名、自己写 ——
function newWho(){S.g={m:'who',alive:Array.from({length:S.wn},(_,i)=>i),all:S.wn,st:0,q:null,hit:null,ph:'ready'};save();go()}
function newOwn(){S.g={m:'own',q:null,ph:'ready'};save();go()}
function whoNext(){const g=S.g;if(g.st===0&&S.again&&optList().length>1){g.st=1;g.ph='ready';g.q=null;save();go();return}
 if(S.out&&g.hit!=null){g.alive=g.alive.filter(i=>i!==g.hit);if(g.alive.length===1){g.ph='end';g.st=0;save();sfx.win();go();burst([0,.3,0],160,1,[1,.76,.36],1.3,2.2);return}}
 g.st=0;g.hit=null;g.q=null;g.ph='ready';save();go()}
function quit(){S.g=null;save();setM('home')}
// ===== 界面 =====
let uiKey='';const P=()=>$('panel');
function setM(m){B.dataset.m=m;if(m!=='res'&&m!=='spin'){$('plq').className='plq';V.winT=0;V.rayT=0}render()}
function go(){const g=S.g;if(!g){setM('home');return}setWheel(gWheel(g));if(!SP)SEATfix();setM(g.ph==='pick'?(g.turn>=g.n?'ready':'pick'):g.ph==='ready'?'ready':g.ph==='res'?'res':'rank')}
function SEATfix(){if(SEAT&&SEAT.key!==W.key){if(SEAT.key||SEAT.cell>=W.N||SEAT.N&&SEAT.N!==W.N){SEAT=null;V.ball=null}}}
function showRes(){if(SEAT){SEAT.key=W.key;SEAT.N=W.N}setM('res')}
const btn=(t,c,f)=>{const b=el('button',c,t);b.onclick=()=>{audioOn();f(b)};return b};
const dot=i=>{const d=el('i','dot');d.style.background=C12[i];return d};
function seg(label,vals,cur,f,show=v=>v){const w=el('div','set');w.append(el('span','sl',label));const r=el('div','seg'+(vals.length>8?' many':''));r.setAttribute('role','group');r.setAttribute('aria-label',label);for(const v of vals){const b=btn(show(v),'',()=>{sfx.tap();f(v);save();[...r.children].forEach((c,i)=>c.setAttribute('aria-pressed',vals[i]===v))});b.setAttribute('aria-pressed',v===cur);r.append(b)}w.append(r);return w}
function tog(label,sub,cur,f){const b=el('button','tog');b.setAttribute('role','switch');b.setAttribute('aria-checked',cur);const t=el('span');t.append(el('b',null,label));if(sub)t.append(el('small',null,sub));b.append(t,el('i'));b.onclick=()=>{audioOn();const v=b.getAttribute('aria-checked')!=='true';b.setAttribute('aria-checked',v);f(v);save();sfx.tap()};return b}
function fields(arr,n,ph,max,f){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld');l.append(dot(i));const q=el('input');q.type='text';q.maxLength=max;q.value=arr[i]||'';q.placeholder=ph(i);q.setAttribute('aria-label',ph(i));q.autocomplete='off';q.oninput=()=>{arr[i]=q.value;save();f&&f()};l.append(q);w.append(l)}return w}
const head=(t,s)=>{const h=el('div','ph');h.append(el('h2',null,t));if(s)h.append(el('p',null,s));return h};
const acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function scr(...k){const d=el('div','scr');d.append(...k);return d}
let setup=null;
const VIEW={
 home(p){const t=el('img','ttl2');t.src='./ttl.webp';t.alt='';t.width=654;t.height=345;p.append(t,head('选一种玩法'));for(const[k,t,s]of[['guess','猜轮盘','每人猜一个，转中就得分，分高的赢'],['who','点名','转到谁，就是谁'],['own','自己写','写下你们的选项，让轮盘决定']]){const b=btn(null,'mode',()=>{sfx.tap();setup=k;if(k==='own')setWheel(optWheel());if(k==='who')setWheel(whoWheel(Array.from({length:S.wn},(_,i)=>i)));if(k==='guess')setWheel(wheel37());SEATfix();setM('setup')});b.append(el('b',null,t),el('span',null,s));p.append(b)}},
 setup(p){const back=btn('返回','',()=>{sfx.tap();setM('home')});
  if(setup==='guess'){const nm=el('div','flds');const re=()=>{const f=fields(S.names,S.n,i=>CJK[i]+'号',8);nm.replaceChildren(...f.children)};re();
   p.append(head('猜轮盘','跟赌场的桌面一样：点数字，也可以点两个数字中间的线、四个数字中间的角。猜中得分，猜错不扣分。'),scr(seg('几个人',[1,2,3,4,5,6,7,8],S.n,v=>{S.n=v;re()}),nm,seg('玩几局',[3,5,10],S.rounds,v=>S.rounds=v,v=>v+' 局'),seg('每局几个筹码',[1,3,5],S.picks,v=>S.picks=v,v=>v+' 个'),tog('最后一局分数加倍','',S.dbl,v=>S.dbl=v),tog('转快一点','每次大约 8 秒',S.fast,v=>S.fast=v),lose()),btn('开始','pri',()=>{sfx.pick(3);newGuess()}),acts(back))}
  if(setup==='who'){const nm=el('div','flds');const pv=()=>{setWheel(whoWheel(Array.from({length:S.wn},(_,i)=>i)));SEATfix()};let T=0;const late=()=>{clearTimeout(T);T=setTimeout(pv,350)};const re=()=>{const f=fields(S.names,S.wn,i=>CJK[i]+'号',8,late);nm.replaceChildren(...f.children)};re();const ol=el('div','sub');const ro=()=>{ol.replaceChildren();if(S.again){ol.append(el('p','note','第二次转的选项，空白的不算'),fields(S.opts,12,i=>'选项 '+(i+1),12))}};ro();
   p.append(head('点名','每个人在盘上的格数一样多，机会完全一样。'),scr(seg('几个人',[2,3,4,5,6,7,8,9,10,11,12],S.wn,v=>{S.wn=v;re();pv()}),nm,tog('转到就出局','一直转到剩最后一个人',S.out,v=>S.out=v),tog('再转一次，决定做什么','',S.again,v=>{S.again=v;ro()}),ol,tog('转快一点','每次大约 8 秒',S.fast,v=>S.fast=v)),btn('开始','pri',()=>{if(S.again&&optList().length<2){sfx.no();toast('选项至少要写两个');return}clearTimeout(T);sfx.pick(3);newWho()}),acts(back))}
  if(setup==='own'){let T=0;const late=()=>{clearTimeout(T);T=setTimeout(()=>{if(optList().length>1){setWheel(optWheel());SEATfix()}},350)};
   p.append(head('自己写','写 2 到 12 个选项，每个机会一样。盘上只放得下前四个字。'),scr(fields(S.opts,12,i=>'选项 '+(i+1),12,late),tog('转快一点','每次大约 8 秒',S.fast,v=>S.fast=v)),btn('开始','pri',()=>{if(optList().length<2){sfx.no();toast('选项至少要写两个');return}clearTimeout(T);sfx.pick(3);newOwn()}),acts(back))}},
 pick(p){const g=S.g,i=g.turn,sel=g.sel[i],x=mult(g),h=el('div','turnh');h.append(dot(i),el('b',null,nameOf(i)),el('span',null,'筹码 '+sel.length+' / '+g.picks));p.append(h);
  const t=el('div','tbl');p.append(t);const ok=btn(i<g.n-1?'选好了，传给'+nameOf(i+1):'选好了','pri',()=>{if(sel.length<g.picks){sfx.no();toast('还要再放 '+(g.picks-sel.length)+' 个筹码');return}sfx.tap();g.turn++;save();go()});if(sel.length<g.picks)ok.classList.add('off');
  const inf=el('p','tinf');if(sel.length)sel.forEach(k=>{const c=el('span',null,BY[k][1]);c.append(el('small',null,BY[k][2]*x+' 分'));inf.append(c)});else inf.textContent='点数字，或点两个数字中间的线、四个数字的角';p.append(inf,ok);
  // 量位置：够宽就横着摆（iPad、横着拿的手机），不然直着摆
  const w=innerWidth,hh=innerHeight,Wd=t.clientWidth,hz=Wd>=540,wide=w>=640&&hh<w;let uw,aw;
  if(hz){uw=Wd/14;aw=Math.max(34,Math.min(60,uw*1.1,(hh-(wide?154:420))/5))}else{aw=Wd/5;uw=wide?Math.max(20,Math.min(44,(hh-250)/14)):Math.max(20,Math.min(42,Math.max((hh-416)/14,Math.min(30,(hh-(hh<700?238:266))/14))))}
  t.className='tbl '+(hz?'hz':'vt');t.style.height=(hz?aw*5:uw*14)+'px';t.style.fontSize=Math.max(11,Math.min(17,(hz?Math.min(uw,aw):uw)*.48))+'px';
  const put=(e,u0,u1,a0,a1)=>{const s=e.style;if(hz){s.left=u0*uw+'px';s.width=(u1-u0)*uw+'px';s.top=(3-a1)*aw+'px';s.height=(a1-a0)*aw+'px'}else{s.left=(a0+2)*aw+'px';s.width=(a1-a0)*aw+'px';s.top=u0*uw+'px';s.height=(u1-u0)*uw+'px'}};
  const tap=k=>()=>{const at=sel.indexOf(k);if(at>=0)sel.splice(at,1);else{if(sel.length>=g.picks)sel.shift();sel.push(k)}sfx.pick(sel.length);save();render()};
  const marks=(b,k)=>{const on=sel.includes(k);b.dataset.k=k;b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',BY[k][1]+'，'+BY[k][2]*x+' 分');if(on){const c=el('i','chip');c.style.background=C12[i];b.append(c)}const o=el('span','mk');g.sel.forEach((s,j)=>{if(j<i&&s.includes(k))o.append(dot(j))});if(o.children.length)b.append(o)};
  const cov=new Set();for(const k of sel)if(k[0]==='x')for(let n=0;n<37;n++)if(covers(k,n))cov.add(n);
  for(const[k,u0,u1,a0,a1]of CELLS){const isN=k[0]==='n',n=isN?+k.slice(1):-1,b=btn(null,'tc '+(isN?colOf(n)+(cov.has(n)?' cv':''):k==='red'?'r':k==='black'?'k':'o'),tap(k));const L=BY[k][1].split(' ');b.append(el('b',null,k[0]==='c'?'整排':L[0]));if(L[1]&&k[0]!=='c')b.append(el('small',null,L[1]));put(b,u0,u1,a0,a1);marks(b,k);t.append(b)}
  const hu=Math.min(15,uw*.27)/uw,ha=Math.min(15,aw*.27)/aw;
  for(const[k,u,a,mu,ma]of SPOTS){const b=btn(null,'ts',tap(k)),du=mu?mu-hu:hu,da=ma?ma-ha:ha;put(b,u-du,u+du,a-da,a+da);marks(b,k);t.append(b)}},
 ready(p){const g=S.g;if(g.m==='guess'){const l=el('div','list');g.sel.forEach((s,i)=>{const r=el('p','row');r.append(dot(i),el('b',null,nameOf(i)),el('span',null,s.map(k=>BY[k][1]).join('、')));l.append(r)});p.append(head('都选好了'),l)}
  else if(g.m==='who')p.append(g.st?head(nameOf(g.hit)+'要做什么？'):head(S.out&&g.alive.length<g.all?'还剩 '+g.alive.length+' 个人':'会是谁？'));else p.append(head('让轮盘决定'));
  p.append(btn('转！','pri big',spin));const a=[];if(g.m==='guess')a.push(btn('改一下','',()=>{sfx.tap();g.turn=g.n-1;save();go()}));a.push(btn('结束','',()=>{sfx.tap();quit()}));p.append(acts(...a))},
 spin(p){p.append(btn('跳过','ghost',()=>{sfx.tap();skip()}))},
 res(p){const g=S.g;if(g.m==='guess'){const lastR=g.r>=g.rounds-1,l=el('div','list');g.sel.forEach((s,i)=>{const r=el('p','row'+(g.last[i]?' hit':''));const c=el('span');s.forEach((k,j)=>{if(j)c.append('、');c.append(el('span',BY[k][3](g.q)?'yes':'nope',BY[k][1]))});r.append(dot(i),el('b',null,nameOf(i)),c,el('em',null,g.last[i]?'+'+g.last[i]:'0'),el('strong',null,g.pts[i]));l.append(r)});
   const n=g.last.filter(Boolean).length;p.append(head(n?n===g.n&&n>1?'全部猜中':g.n===1?'猜中了':n+' 个人猜中':g.n===1?'没猜中':'这局没有人猜中',''),l,btn(lastR?'看结果':g.r===g.rounds-2&&g.dbl?'最后一局，分数加倍':'下一局','pri',()=>{sfx.tap();nextRound()}))}
  else if(g.m==='who'){if(g.st===0){p.append(head(nameOf(g.hit),S.out?'出局':'就是你了'));const last=S.out&&g.alive.length===2;p.append(btn(S.again?'转转看要做什么':last?'看谁留到最后':'再转一次','pri',()=>{sfx.tap();whoNext()}))}else{p.append(head(optText(g),nameOf(g.hit)),btn(S.out&&g.alive.length===2?'看谁留到最后':'下一个','pri',()=>{sfx.tap();whoNext()}))}p.append(acts(btn('结束','',()=>{sfx.tap();quit()})))}
  else p.append(head(optText(g),'轮盘说了算'),btn('再转一次','pri',()=>{sfx.tap();g.ph='ready';g.q=null;save();go()}),acts(btn('改选项','',()=>{sfx.tap();S.g=null;setup='own';save();setM('setup')}),btn('结束','',()=>{sfx.tap();quit()})))},
 rank(p){const g=S.g;if(g.m==='who'){p.append(head(nameOf(g.alive[0]),'留到最后的人'),btn('再来一局','pri',()=>{sfx.pick(3);S.wn=g.all;newWho()}),acts(btn('换玩法','',()=>{sfx.tap();quit()})));return}
  const rk=rankOf(g),top=rk.filter(r=>r.k===1),lo=Math.min(...g.pts),low=g.n>1&&lo<rk[0].p?rk.filter(r=>r.p===lo):[];
  if(g.n===1)p.append(head(g.pts[0]+' 分',g.rec?'你的新纪录':'最高纪录 '+S.best+' 分'));else p.append(head(top.length===g.n?'全部平手':top.map(r=>nameOf(r.i)).join('、')+(top.length>1?'并列第一':'赢了')));
  if(g.n>1){const l=el('div','list');rk.forEach(r=>{const w=el('p','row'+(r.k===1?' hit':''));w.append(el('i','no',r.k),dot(r.i),el('b',null,nameOf(r.i)),el('span'),el('strong',null,r.p));l.append(w)});p.append(l);if(low.length)p.append(el('p','low','最后一名：'+low.map(r=>nameOf(r.i)).join('、')+(S.loser.trim()?'，'+S.loser.trim():'')))}
  p.append(btn('再来一局','pri',()=>{sfx.pick(3);S.n=g.n;newGuess()}),acts(btn('换玩法','',()=>{sfx.tap();quit()})))}};
const optText=g=>{const o=optList()[g.q];return o?o.t:'再转一次'};
function lose(){const l=el('label','fld solo');l.append(el('span',null,'最后一名要'));const q=el('input');q.type='text';q.maxLength=20;q.value=S.loser;q.placeholder='例如：唱一首歌';q.oninput=()=>{S.loser=q.value;save()};l.append(q);return l}
function render(){const m=B.dataset.m,p=P(),v=VIEW[m];if(!v)return;const sc=p.querySelector('.scr'),k=m+(setup||''),y=sc&&k===uiKey?sc.scrollTop:0;p.replaceChildren();p.dataset.k=m;v(p);if(k!==uiKey){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=k;const s2=p.querySelector('.scr');if(s2)s2.scrollTop=y;
 const g=S.g,st=$('stat');st.replaceChildren();if(g&&g.m==='guess'&&m!=='rank'&&m!=='home'&&m!=='setup'){st.append(el('b',null,'第 '+(g.r+1)+' / '+g.rounds+' 局'));if(mult(g)>1)st.append(el('span','x2','加倍'));const h=m==='spin'?S.hist.slice(1):S.hist;if(h.length){const w=el('span','hist');w.setAttribute('aria-label','最近转出的数字');h.slice(0,innerWidth<400?5:8).forEach(n=>w.append(el('i',colOf(n),n)));st.append(w)}}measure()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1800)}
// —— 镜头：量出面板以外的空位，把轮盘放在空位正中 ——
const FR={x:0,y:0,w:1,h:1},C={yaw:.4,p:.75,d:3.4,x:0,y:0,z:0,sx:0,sy:0,ok:false};
function measure(){const w=innerWidth,h=innerHeight,r=P().getBoundingClientRect(),top=B.dataset.m==='home'?(h>=700?152:h>=600?122:56):B.dataset.m==='setup'?56:92;if(w>=640&&h<w){FR.x=0;FR.w=B.dataset.m==='spin'?w:r.left||w;FR.y=60;FR.h=h-80}else{const b=B.dataset.m==='spin'?h-70:Math.max(top+110,r.top);FR.x=0;FR.w=w;FR.y=top;FR.h=b-top}}
const calm=matchMedia('(prefers-reduced-motion:reduce)');
function camera(dt){const m=B.dataset.m,w=innerWidth,h=innerHeight,as=w/h,tf=Math.tan(V.fov/2),fit=(p,z)=>{const dw=1.13/(tf*as*FR.w/w),dh=(1.12*Math.sin(p)+.16*Math.cos(p)+.03)/(tf*FR.h/h);return Math.max(dw,dh)/z+.55};
 let p=.78,z=1,yaw=C.yaw,x=0,y=-.02,zz=0,k=2.6,ky=2.2,d;if(!SP&&(m==='home'||m==='setup'||m==='pick'||m==='ready'))yaw+=calm.matches?0:.05*dt*8;if(m==='pick')p=.95;if(m==='setup')p=.88;if(m==='ready')p=.80;d=fit(p,z);
 if(SP&&!SP.rest){const t=SP.t-SP.TL,dr=SP.sm.drop;if(t<dr-1){p=.74;d=fit(p,as<.8?1.12:1.04);yaw+=.10*dt*8}else{const a=Math.atan2(V.ball[0],V.ball[2]);p=.86;d=fit(p,as<.8?1.45:1.25);k=1.7;if(t>dr+.25){yaw=a;ky=1.5;x=V.ball[0]*.35;zz=V.ball[2]*.35;d*=.88}}}
 else if(SP||m==='res'){const a=V.ball?Math.atan2(V.ball[0],V.ball[2]):C.yaw;yaw=a;p=1.10;const f=m==='res'?.62:.72;x=Math.sin(a)*f*.78;zz=Math.cos(a)*f*.78;y=-.08;d=Math.max(1.35,Math.min(2.6,.50/(tf*Math.min(as*FR.w/w,FR.h/h))));k=2.6;ky=3}
 else if(m==='rank'){p=.62;d=fit(p,.98);yaw+=.08*dt*8}
 const sx=(FR.x+FR.w/2)/w*2-1,sy=1-(FR.y+FR.h/2)/h*2;const e=C.ok?1-Math.exp(-k*dt):1,ey=C.ok?1-Math.exp(-ky*dt):1;let dy=(yaw-C.yaw+PI)%TAU;if(dy<0)dy+=TAU;dy-=PI;C.yaw+=dy*ey;C.p=mix(C.p,p,e);C.d=mix(C.d,d,e);C.x=mix(C.x,x,e);C.y=mix(C.y,y,e);C.z=mix(C.z,zz,e);C.sx=mix(C.sx,sx,e);C.sy=mix(C.sy,sy,e);C.ok=true;
 const cp=Math.cos(C.p);V.tgt=[C.x,C.y,C.z];V.eye=[C.x+Math.sin(C.yaw)*cp*C.d,C.y+Math.sin(C.p)*C.d,C.z+Math.cos(C.yaw)*cp*C.d];V.sx=C.sx;V.sy=C.sy}
// —— 每一格 ——
let last=0,slow=0,cnt=0;
function step(dt){V.t+=dt;if(SP)spinStep(dt);else{if(B.dataset.m!=='res')V.phi-=.12*dt;seat()}const m=B.dataset.m;V.win=mix(V.win,V.winT||0,1-Math.exp(-dt*7));V.ray=mix(V.ray,(V.rayT||0)*(m==='res'?.55:1),1-Math.exp(-dt*4));stepP(dt);camera(dt)}
function frame(t){const raw=(t-last)/1000;last=t;if(!gl.isContextLost()){step(Math.min(.05,Math.max(0,raw)));draw();
 if(raw<.2&&!document.hidden){slow=mix(slow,raw,.05);if(++cnt>90){cnt=0;if(slow>.0215&&G.scale>.55){G.scale*=.85}}}}requestAnimationFrame(frame)}
// —— 按钮、手势 ——
function setSnd(on){A.on=!!on;S.snd=on?1:0;save();const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关');if(on)audioOn();else if(A.roll)rollSnd(0,0)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.tap()};
$('bRule').onclick=()=>{audioOn();sfx.tap();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if((e.key===' '||e.key==='Enter')&&$('sheet').hidden&&!(e.target.closest&&e.target.closest('button,a,input'))){e.preventDefault();if(canFlick())spin()}});
let dn=null;cv.addEventListener('pointerdown',e=>{audioOn();dn=[e.clientX,e.clientY,e.pointerId]});cv.addEventListener('pointermove',e=>{if(dn&&dn[2]===e.pointerId&&canFlick()&&Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>70){dn=null;spin()}});for(const k of['pointerup','pointercancel'])cv.addEventListener(k,()=>dn=null);   // 用手指一拨，也会转
addEventListener('resize',()=>{if(B.dataset.m==='pick')render();else measure()});cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(A.c){if(document.hidden)A.c.suspend().catch(()=>{});else if(A.on)A.c.resume().catch(()=>{})}last=performance.now()});
function boot(){A.on=!!S.snd;$('bSnd').setAttribute('aria-pressed',!!S.snd);let ok=false;try{ok=glStart()}catch(e){console.error(e.message)}if(!ok){B.dataset.m='nogl';return}
 setWheel(gWheel(S.g));const g=S.g;if(g&&g.ph==='res'){const c=W.cells.findIndex(c=>c.v===g.q);if(c>=0){seat(c,{r:.474,y:GEO.floor+GEO.RB,off:0});SEAT.key=W.key;V.winA=c*TAU/W.N;V.winT=1}}go();requestAnimationFrame(t=>{last=t;step(.016);draw();B.classList.add('go');requestAnimationFrame(frame)})}
boot();
})();
