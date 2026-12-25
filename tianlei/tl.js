(()=>{'use strict';
// ===== 共用的底子 1：工具、公平随机数、名字、触感、时间轴（每个小游戏的程序都接在这份后面） =====
const TAU=Math.PI*2,PI=Math.PI,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},R=(a,b)=>a+Math.random()*(b-a);
const $=id=>document.getElementById(id),B=document.body;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const CJK=['一','二','三','四','五','六','七','八','九','十','十一','十二'];
// 公平的随机数：浏览器的安全随机数，去掉除不尽的尾巴，每一个机会完全一样
function fair(n){const u=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;do crypto.getRandomValues(u);while(u[0]>=lim);return u[0]%n}
const EZ={lin:t=>t,in2:t=>t*t,in3:t=>t*t*t,in4:t=>t*t*t*t,out2:t=>1-(1-t)*(1-t),out3:t=>1-Math.pow(1-t,3),out4:t=>1-Math.pow(1-t,4),io:t=>t*t*(3-2*t),back:t=>{const c=1.7;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)},spring:t=>1-Math.exp(-6*t)*Math.cos(9*t)};
// 弹簧：手感都靠它。x 位置 v 速度
class Spr{constructor(x=0,k=120,c=18){this.x=x;this.v=0;this.to=x;this.k=k;this.c=c}step(dt){const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){this.v+=((this.to-this.x)*this.k-this.v*this.c)*h;this.x+=this.v*h}return this.x}set(x){this.x=this.to=x;this.v=0;return this}}
// 时间轴：at 到点做一次，tw 一段时间里每格做。时间由画面推着走，切到后台会停，回来接着走
class Seq{constructor(){this.t=0;this.L=[];this.done=false}
 at(t,f){this.L.push({t,f,d:0});return this}
 tw(t,d,f,e=EZ.lin){this.L.push({t,d:Math.max(d,1e-4),f,e,on:false});return this}
 step(dt){if(this.done)return;this.t+=dt;const L=this.L;for(let i=0;i<L.length;i++){const a=L[i];if(a.x||this.t<a.t)continue;if(!a.d){a.x=true;a.f();if(this.done)return;continue}const k=clamp((this.t-a.t)/a.d);a.f(a.e(k),k);if(k>=1)a.x=true}
  if(L.every(a=>a.x))this.done=true}
 kill(){this.done=true}}
// 触感：安卓用震动，iPhone 用系统开关自带的那一下
let hapLab=null;
function haptic(p){if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;try{if(navigator.vibrate){navigator.vibrate(p||10);return}
 if(!hapLab){hapLab=el('label');hapLab.setAttribute('aria-hidden','true');hapLab.style.cssText='position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';const i=el('input');i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;hapLab.append(i);B.append(hapLab)}hapLab.click()}catch(e){}}
// 玩的时候屏幕不要自己黑掉
let lockW=null,wantW=false;async function awake(on){wantW=on;try{if(on){if(!lockW&&navigator.wakeLock&&!document.hidden){lockW=await navigator.wakeLock.request('screen');lockW.addEventListener('release',()=>lockW=null);if(!wantW&&lockW)lockW.release()}}else if(lockW)lockW.release()}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&wantW)awake(true)});
// 载模型档：断了自己再试，最多四次；三十秒没有第一口、十五秒没有下一口，就当断了。没载完也算失败。on 报进度。真的不行，丢出来的错误带 net，画面要说「网络不顺」，不能说浏览器不行
async function getBin(url,on){for(let k=0;;k++){const ab=new AbortController();let tm=0;const live=ms=>{clearTimeout(tm);tm=setTimeout(()=>ab.abort(),ms)};
 try{live(3e4);const r=await fetch(url,{signal:ab.signal,cache:k?'reload':'default'});if(!r.ok)throw new Error('载入失败 '+r.status);const n=+r.headers.get('content-length')||0,C=[];let g=0;
  if(r.body&&r.body.getReader){const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;live(15e3);C.push(value);g+=value.length;on&&on(n?Math.min(1,g/n):1-Math.exp(-g/9e5))}}else{const v=new Uint8Array(await r.arrayBuffer());C.push(v);g=v.length}
  clearTimeout(tm);const b=new Uint8Array(g);let o=0;for(const c of C){b.set(c,o);o+=c.length}
  if(g<8||String.fromCharCode(...b.subarray(0,4))!=='LZ01')throw new Error('模型档不对');const hl=new DataView(b.buffer).getUint32(4,true),D0=8+hl;if(g<D0)throw new Error('没有载完');const H=JSON.parse(new TextDecoder().decode(b.subarray(8,D0)));for(const q of H.parts)if(D0+Math.max(q.vo+q.nv*12,q.io+q.ni*(q.it==='u32'?4:2))>g)throw new Error('没有载完');return{H,b:b.buffer,D0}}
 catch(e){clearTimeout(tm);if(k>=3){e.net=true;throw e}on&&on(0);await new Promise(r=>setTimeout(r,500*2**k))}}}
// 撕卡存的人数和名字：只读，带过来用，朋友不用重填
function sikaDs(){try{const d=JSON.parse(localStorage.getItem('sika1')||'{}');const s=d&&d.ds;return{n:s&&s.n|0,nm:s&&Array.isArray(s.nm)?s.nm.map(x=>typeof x==='string'?x.slice(0,8):''):[],snd:d.snd===0?0:1}}catch(e){return{n:0,nm:[],snd:1}}}
const calm=matchMedia('(prefers-reduced-motion:reduce)');
// ===== 共用的底子 2：WebGL2、矩阵、HDR 画布、泛光（发光的地方会晕开）、自动降画质 =====
const cv=$('gl');let gl=null;
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
`;
const NOI=`float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
`;
const VQ=HEAD+`in vec2 aP;out vec2 u;void main(){u=aP;gl_Position=vec4(aP*2.-1.,0.,1.);}`;
const M4={I:()=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]),
 mul(a,b){const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
 persp(f,as,n,fr){const t=1/Math.tan(f/2),o=new Float32Array(16);o[0]=t/as;o[5]=t;o[10]=(fr+n)/(n-fr);o[11]=-1;o[14]=2*fr*n/(n-fr);return o},
 ortho(s,n,f){const o=new Float32Array(16);o[0]=1/s;o[5]=1/s;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o},
 look(e,t,roll=0){let z=[e[0]-t[0],e[1]-t[1],e[2]-t[2]],l=Math.hypot(...z);z=z.map(v=>v/l);const s=Math.sin(roll),c=Math.cos(roll),up=[s,c,0];let x=[up[1]*z[2]-up[2]*z[1],up[2]*z[0]-up[0]*z[2],up[0]*z[1]-up[1]*z[0]];l=Math.hypot(...x)||1;x=x.map(v=>v/l);const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1])},
 T:(x,y,z)=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1]),S:(x,y=x,z=x)=>new Float32Array([x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1]),
 X(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([1,0,0,0,0,c,s,0,0,-s,c,0,0,0,0,1])},
 Y(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1])},
 Z(a){const c=Math.cos(a),s=Math.sin(a);return new Float32Array([c,s,0,0,-s,c,0,0,0,0,1,0,0,0,0,1])},
 A([x,y,z],a){const c=Math.cos(a),s=Math.sin(a),k=1-c;return new Float32Array([c+x*x*k,y*x*k+z*s,z*x*k-y*s,0,x*y*k-z*s,c+y*y*k,z*y*k+x*s,0,x*z*k+y*s,y*z*k-x*s,c+z*z*k,0,0,0,0,1])},      // 绕任意一条轴转（轴的长度要是 1）
 chain:(...m)=>m.reduce((a,b)=>M4.mul(a,b)),
 pt:(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]],
 dir:(m,p)=>[m[0]*p[0]+m[4]*p[1]+m[8]*p[2],m[1]*p[0]+m[5]*p[1]+m[9]*p[2],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]]};
const V3={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add:(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],mix:(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)],len:a=>Math.hypot(a[0],a[1],a[2]),nz(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},x:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]};
const G={ok:false,scale:1,maxd:2};
function prog(v,f,at=['aP','aN','aC','aD','aE','aF']){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost()){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(s.split('\n')[n-1]||''))}gl.attachShader(p,h)}at.forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const k=gl.getActiveUniform(p,i).name;u[k.replace('[0]','')]=gl.getUniformLocation(p,k)}return{p,u}}
function bindT(p,n,i,t,tg=gl.TEXTURE_2D){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(tg,t);if(p.u[n]!==undefined)gl.uniform1i(p.u[n],i)}
function tex2(w,h,F,I,T,o={}){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,F,w,h,0,I,T,null);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,o.min||gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o.wrap||gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,o.wrap||gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t}
function fboT(t){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return f}
function glBase(){gl=cv.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});if(!gl)return false;
 G.f16=!!gl.getExtension('EXT_color_buffer_float')||!!gl.getExtension('EXT_color_buffer_half_float');gl.getExtension('OES_texture_float_linear');G.an=gl.getExtension('EXT_texture_filter_anisotropic');
 G.q=gl.createVertexArray();gl.bindVertexArray(G.q);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
 // 泛光：一路缩小，再一路放大叠回去，光晕才会又大又柔，没有方块
 G.pd=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK,uTh;
vec3 s(float x,float y){return min(texture(uS,u+vec2(x,y)*uP).rgb,vec3(40.));}float w(vec3 c){return 1./(1.+max(c.r,max(c.g,c.b))*.35);}
void main(){vec3 a=s(-1.,-1.),b=s(1.,-1.),c=s(-1.,1.),d=s(1.,1.),e=s(0.,0.);if(uK>.5){float wa=w(a),wb=w(b),wc=w(c),wd=w(d),we=w(e)*2.;vec3 r=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we);float l=max(r.r,max(r.g,r.b));o=vec4(r*smoothstep(uTh*.5,uTh*2.,l),1.);}else o=vec4((a+b+c+d)*.1875+e*.25,1.);}`);
 G.pu=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK;void main(){vec3 r=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)r+=texture(uS,u+vec2(x,y)*uP).rgb*(2.-abs(float(x)))*(2.-abs(float(y)));o=vec4(r/16.*uK,1.);}`);
 return true}
function resize(){const w=cv.clientWidth||innerWidth,h=cv.clientHeight||innerHeight,d=Math.min(devicePixelRatio||1,G.maxd)*G.scale,W=Math.max(2,Math.round(w*d)),H=Math.max(2,Math.round(h*d));G.cw=w;G.ch=h;if(cv.width===W&&cv.height===H&&G.ms)return false;cv.width=W;cv.height=H;
 const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;for(const o of[G.ms,G.rs,...(G.bl||[])])if(o){gl.deleteFramebuffer(o.f);o.t&&gl.deleteTexture(o.t);o.r&&gl.deleteRenderbuffer(o.r);o.d&&gl.deleteRenderbuffer(o.d)}
 const mk=(w,h)=>{const t=tex2(w,h,F,gl.RGBA,T);return{w,h,t,f:fboT(t)}};
 const s=Math.min(4,gl.getInternalformatParameter(gl.RENDERBUFFER,F,gl.SAMPLES)[0]||0),m={f:gl.createFramebuffer(),r:gl.createRenderbuffer(),d:gl.createRenderbuffer()};gl.bindFramebuffer(gl.FRAMEBUFFER,m.f);
 gl.bindRenderbuffer(gl.RENDERBUFFER,m.r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,F,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,m.r);
 gl.bindRenderbuffer(gl.RENDERBUFFER,m.d);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,s,gl.DEPTH_COMPONENT24,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,m.d);G.ms=m;G.rs=mk(W,H);
 G.bl=[];let a=W,c=H;for(let i=0;i<7&&Math.min(a,c)>6;i++){a=Math.max(2,a>>1);c=Math.max(2,c>>1);G.bl.push(mk(a,c))}return true}
function quad(){gl.bindVertexArray(G.q);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
// 把多重采样的画面收成一张，再做泛光。th：多亮才开始晕；k：每放大一级留多少
function resolveBloom(th=1,k=.86){const W=cv.width,H=cv.height;gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,G.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,G.rs.f);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
 gl.useProgram(G.pd.p);let s=G.rs;G.bl.forEach((d,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);bindT(G.pd,'uS',0,s.t);gl.uniform2f(G.pd.u.uP,1/s.w,1/s.h);gl.uniform1f(G.pd.u.uK,i?0:1);gl.uniform1f(G.pd.u.uTh,th);quad();s=d});
 gl.useProgram(G.pu.p);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=G.bl.length-1;i>0;i--){const a=G.bl[i],d=G.bl[i-1];gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);bindT(G.pu,'uS',0,a.t);gl.uniform2f(G.pu.u.uP,1/a.w,1/a.h);gl.uniform1f(G.pu.u.uK,k);quad()}gl.disable(gl.BLEND)}
// 太慢就把画布缩小一点（字是网页的字，不受影响）
const FPS={s:0,n:0,last:0};function pace(raw,min=.5){if(raw>.2||document.hidden)return;raw=Math.min(raw,.034);FPS.s=mix(FPS.s||raw,raw,.05);if(++FPS.n>80){FPS.n=0;if(FPS.s>.0205&&G.scale>min){G.scale=Math.max(min,G.scale*.86);FPS.s=0}}}
// ===== 做模型的小工具（跟传爆竹同一套） =====
class Mesh{
 constructor(){this.v=[];this.i=[]}
 vt(p,n,u=0,v=0,m=0,ao=1){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m,ao);return this.v.length/10-1}
 q(a,b,c,d){this.i.push(a,b,c,c,b,d);return this}
 // 一条轮廓绕 y 轴转一圈：[半径, 高, 材质, 遮蔽]，从下往上。转折大的地方是硬边，小的地方磨圆
 lathe(P,n=48,o={}){const L=P.length,T=[],cr=o.cr==null?.72:o.cr;for(let i=0;i<L-1;i++){const dx=P[i+1][0]-P[i][0],dy=P[i+1][1]-P[i][1],l=Math.hypot(dx,dy)||1;T.push([dy/l,-dx/l])}
  for(let i=0;i<L-1;i++){const N=[-1,1].map(e=>{const a=T[i],b=T[i+e];if(!b||a[0]*b[0]+a[1]*b[1]<cr)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y)||1;return[x/l,y/l]}),r0=[];
   for(let e=0;e<2;e++){const p=P[i+e];for(let k=0;k<=n;k++){const a=k/n*TAU,s=Math.sin(a),c=Math.cos(a),r=p[0]*(o.f?o.f(a,p[1]):1);r0.push(this.vt([s*r,p[1],c*r],[s*N[e][0],N[e][1],c*N[e][0]],k/n,p[1],P[i][2]??(o.m||0),p[3]??1))}}
   for(let k=0;k<n;k++)this.q(r0[k],r0[k+1],r0[n+1+k],r0[n+2+k])}return this}
 add(o,M){const b=this.v.length/10,v=o.v;for(let k=0;k<v.length;k+=10){const p=M4.pt(M,[v[k],v[k+1],v[k+2]]),n=V3.nz(M4.dir(M,[v[k+3],v[k+4],v[k+5]]));this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],v[k+6],v[k+7],v[k+8],v[k+9])}for(const i of o.i)this.i.push(i+b);return this}
 up(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:this.i.length,b}}}
const arc=(r0,y0,r1,y1,bu,n=5,m,ao)=>{const o=[];for(let i=0;i<=n;i++){const t=i/n,s=Math.sin(t*PI)*bu;const dx=r1-r0,dy=y1-y0,l=Math.hypot(dx,dy)||1;o.push([r0+dx*t+dy/l*s,y0+dy*t-dx/l*s,m,ao])}return o};
const ball=(r,n=10,m=0,k=7)=>new Mesh().lathe(Array.from({length:k},(_,i)=>{const a=-PI/2+i/(k-1)*PI;return[Math.cos(a)*r,Math.sin(a)*r,m]}),n,{cr:-1});
const dome=(r,h,n=12,m=0,k=5)=>new Mesh().lathe([[r*1.06,-h*.12,m,.35],...Array.from({length:k},(_,i)=>{const a=i/(k-1)*PI/2;return[Math.cos(a)*r,Math.sin(a)*h,m,.62+.38*i/(k-1)]})],n,{cr:-1});
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],qa=(x,a)=>{const s=Math.sin(a/2);return[x[0]*s,x[1]*s,x[2]*s,Math.cos(a/2)]};
const beads=(M,n,R0,y,r,m=0)=>{const b=ball(r,7,m,5);for(let k=0;k<n;k++){const a=k/n*TAU;M.add(b,M4.T(Math.sin(a)*R0,y,Math.cos(a)*R0))}return M};
// ===== 画面 1：光、云、材质 =====
// 手机平放：玻璃是 z=0，x 向右，y 向上，z 往镜头。屏幕短边的一半 = 1。镜头在 (0,0,CZ) 往下看；云从 z=-0.45 开始，风眼底在 z=-6.5
const CZ=3.4;
// —— 四周的光：左上一条宽的柔光，右下一条窄的，镜头旁边一条淡的；底下是风眼里透上来的金光。六颗会照人的光（风眼、电弧、天雷、云里的闪） ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[6];uniform vec3 uLc[6],uCam,uKey,uKeyC,uCo;uniform sampler2D uNz;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.5*g.x*g.x)*(1.-.6*g.y*g.y);}
vec3 env(vec3 d,float f){vec3 L=mix(vec3(.030,.020,.012),vec3(.0070,.0085,.0135),smoothstep(-.65,.35,d.z));L+=uCo*.050*smoothstep(-.15,-1.,d.z);
 L+=vec3(1.,.93,.82)*2.10*bx(d,normalize(vec3(-.62,.52,.58)),normalize(vec3(.64,.77,0.)),vec2(.80,.17),.06+f);
 L+=vec3(1.,.88,.70)*1.30*bx(d,normalize(vec3(.74,-.46,.48)),normalize(vec3(.53,.85,0.)),vec2(.70,.065),.05+f);
 L+=vec3(.86,.92,1.)*.42*bx(d,normalize(vec3(.20,.52,.83)),vec3(1.,0.,0.),vec2(.55,.10),.12+f);
 return L*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<6;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<6;i++){vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.05;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.80+.20,0.)/r2;}return o*.30;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};
vec3 lit(Sf s,vec3 w){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.0)*so;
 c+=s.alb*(mix(vec3(.090,.060,.036),vec3(.070,.078,.096),N.z*.5+.5)*uAmb+dif(w,N))*s.ao;
 c+=uKeyC*nl*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.4);
 return c+s.em;}`;
// —— 云 ——
// 三维的云雾：开机时显卡算一次，每边 64 格，四面八方都接得起来。R 大团，G 中，B 小碎，A 软的起伏
const N3S=64;
const FN3=HEAD+`in vec2 u;out vec4 o;uniform float uZ;
vec3 h3(ivec3 q,int m,uint s){q=ivec3((q.x%m+m)%m,(q.y%m+m)%m,(q.z%m+m)%m);uvec3 v=uvec3(q)*uvec3(1597334673u,3812015801u,2798796415u)+s*1013u;uint n=v.x^v.y^v.z;n^=n>>15;n*=2246822519u;n^=n>>13;uvec3 r=n*uvec3(1597334673u,3812015801u,2798796415u);return vec3(r>>8)/16777215.;}
float wo(vec3 p,int m,uint s){p*=float(m);ivec3 i=ivec3(floor(p));vec3 f=fract(p);float d=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 g=ivec3(x,y,z);vec3 r=vec3(g)+h3(i+g,m,s)-f;d=min(d,dot(r,r));}return 1.-min(sqrt(d),1.);}
float gr(ivec3 c,vec3 f,int m,uint s){vec3 g=h3(c,m,s)*2.-1.;return dot(g,f);}
float pe(vec3 p,int m,uint s){p*=float(m);ivec3 i=ivec3(floor(p));vec3 f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);float r[8];for(int k=0;k<8;k++){ivec3 g=ivec3(k&1,(k>>1)&1,(k>>2)&1);r[k]=gr(i+g,f-vec3(g),m,s);}
 return mix(mix(mix(r[0],r[1],w.x),mix(r[2],r[3],w.x),w.y),mix(mix(r[4],r[5],w.x),mix(r[6],r[7],w.x),w.y),w.z);}
float pf(vec3 p,int m,uint s){float a=1.,r=0.,w=0.;for(int i=0;i<4;i++){r+=a*pe(p,m,s+uint(i));w+=a;a*=.5;m*=2;}return clamp(r/w*1.15+.5,0.,1.);}
float wf(vec3 p,int m,uint s){return wo(p,m,s)*.60+wo(p,m*2,s+3u)*.28+wo(p,m*4,s+7u)*.12;}
void main(){vec3 p=vec3(u,uZ);float a=pf(p,4,1u),w=wf(p,4,11u);float r=clamp((a-(1.-w)*.62)/(1.-(1.-w)*.62)*1.22,0.,1.);o=vec4(r,wf(p,6,31u),wf(p,12,53u),pf(p,3,71u));}`;
// 风眼：越深越窄。云从边上一圈一圈卷下去。e.x 开多大，e.y 转到哪里，e.z 卷得多紧，e.w 云多厚
const CLD=`uniform highp sampler3D uN3;uniform vec4 uEy;uniform float uT;
float eyR(float z){float k=max(-z-.45,0.);return uEy.x*(.13+.66*exp(-k*1.15)+.16*exp(-k*.28));}
vec2 rt(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
// 大团跟着卷，小的一粒一粒不拉长，才像雷雨云不像油画。返回 x 多浓，y 鼓起来的地方亮、夹缝里暗
vec2 den(vec3 p,float lod){float r=length(p.xy),e=r-eyR(p.z);if(e<-.22)return vec2(0.);float A=uEy.y+uEy.z*log(r+.26)+.20*p.z;vec3 q=vec3(rt(p.xy,A),p.z);vec4 n=texture(uN3,q*vec3(.33,.33,.38)+vec3(0.,0.,uT*.008));
 float cv=smoothstep(-.20,.50,e+.34*(n.a-.5))*smoothstep(-.40,-1.15,p.z+.62*(n.a-.5)-.08*r)*uEy.w;float d=clamp((n.r-(1.-cv)*.86)/.26,0.,1.)*smoothstep(0.,.25,cv);if(d<=0.)return vec2(0.);
 vec3 q2=vec3(rt(p.xy,uEy.y*1.05+uEy.z*.30*log(r+.26)),p.z);vec4 h=texture(uN3,q2*vec3(.58,.58,.62)+vec3(.3,.1,-uT*.013));float x=h.g*.74+h.b*.26;d=clamp(d-(1.-x)*(1.30-.55*d),0.,1.);float y=x;if(d<=0.||lod>.5)return vec2(d,y);
 vec4 g=texture(uN3,q2*vec3(1.75,1.75,1.7)+vec3(.7,.4,uT*.022));float z=g.g*.6+g.b*.4;return vec2(clamp(d-(1.-z)*(1.-d*.7)*.42,0.,1.),x*.72+z*.28);}`;
const FCL=HEAD+CLD+`in vec2 u;out vec4 o;uniform mat4 uIv;uniform vec3 uCam;uniform sampler2D uPv;uniform float uMx,uJt,uAmb,uDk;uniform vec3 uCo;uniform vec4 uFp[4];uniform vec3 uFc[4];uniform vec4 uSh;
const int NS=34;const float ZT=-.40,ZB=-6.6;
void main(){vec2 v=u*2.-1.;vec4 a=uIv*vec4(v,1.,1.);vec3 rd=normalize(a.xyz/a.w-uCam);if(rd.z>-.02)rd.z=-.02;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uJt);
 vec3 L=normalize(vec3(-.55,.62,.56)),col=vec3(0.);float T=1.,lz=ZT;
 for(int i=0;i<NS;i++){float k=(float(i)+j)/float(NS),z=ZT+(ZB-ZT)*pow(k,1.62);float t=(z-uCam.z)/rd.z;vec3 p=uCam+rd*t;float dt=(lz-z)/-rd.z;lz=z;vec2 dd=den(p,0.);float d=dd.x;
  // 冲击波：把云往外推开的一圈
  if(uSh.w>.001){float q=(length(p.xy-uSh.xy)-uSh.z)/.34;d*=1.-uSh.w*exp(-q*q);}
  if(d<.004)continue;
  vec3 c0=vec3(0.,0.,-5.4)-p;float l0=length(c0);c0/=l0;
  float s1=clamp((d-den(p+L*.13,1.).x)*1.5+.34,0.,1.),s2=clamp((d-den(p+c0*.16,1.).x)*1.6+.36,0.,1.),cr=smoothstep(.34,.78,dd.y);
  float up=smoothstep(-3.4,-.5,p.z),ph=.55+2.2*pow(max(dot(rd,c0),0.),6.);
  vec3 S=vec3(.0060,.0072,.0108)*(.40+.60*up)*(.25+.75*cr)+vec3(.105,.118,.150)*s1*s1*cr*up*up;S*=uAmb;
  S+=uCo*s2*ph*(2.1/(1.+l0*l0*.62))*(.30+.70*cr);
  for(int f=0;f<4;f++){if(uFp[f].w<=0.)continue;vec3 q=p-uFp[f].xyz;float w=dot(q,q)/(uFp[f].w*uFp[f].w);S+=uFc[f]*(.42+.62*cr)*(1.25-.55*d)/((1.+w)*(1.+w));}
  float al=1.-exp(-d*dt*22.);col+=T*al*S;T*=1.-al;if(T<.015)break;}
 // 没有云的地方看下去：眼底的金光
 {float t=(-7.4-uCam.z)/rd.z;vec3 p=uCam+rd*t;float r=length(p.xy);vec3 g=vec3(.0010,.0012,.0020)+uCo*(1.35*exp(-r*r*1.6)+.20*exp(-r*.8));col+=T*g;}
 col*=uDk;vec4 pv=texture(uPv,u);o=vec4(mix(pv.rgb,min(col,vec3(24.)),uMx),1.);}`;
// 把云放大铺满：四点一起取，边上不会有格子
const FCU=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP,uAx;uniform vec4 uDp[11];uniform int uDn;void main(){vec3 c=texture(uS,u+uP*vec2(.35,.85)).rgb+texture(uS,u+uP*vec2(-.85,.35)).rgb+texture(uS,u+uP*vec2(-.35,-.85)).rgb+texture(uS,u+uP*vec2(.85,-.35)).rgb;float a=1.;vec2 p=(u*2.-1.)*uAx;for(int i=0;i<uDn;i++){vec4 d=uDp[i];float q=length(p-d.xy)-d.z,w=length(p-d.xy-vec2(.16,-.20)*d.z*2.2)-d.z*.92;a*=(1.-.62*d.w*exp(-max(q,0.)/(d.z*.34)))*(1.-.50*d.w*smoothstep(d.z*.75,-.05,w));}o=vec4(c*.25*a,1.);}`;
// —— 雷鼓 ——
// 位置、方向、[横, 直, 材质, 遮蔽]。鼓的中心和大小在 uDr，往下沉进云里的地方会淡掉
const VG=HEAD+`in vec3 aP,aN;in vec4 aC;uniform mat4 uVP,uM;out vec3 vL,vW,vN;out vec4 vC;void main(){vec4 w=uM*vec4(aP,1.);vL=aP;vW=w.xyz;vN=mat3(uM)*aN;vC=aC;gl_Position=uVP*w;}`;
// 指纹：中间一圈一圈，底下是弯的横纹。返回 x 一条一条的纹（1 是凸的），y 整枚指纹的形状
const FPR=`float fbn(vec2 p){return texture(uNz,p).w;}
vec2 fing(vec2 p){vec2 w=vec2(texture(uNz,p*.21+.13).x,texture(uNz,p*.21+.57).y)-.5;vec2 e=p/vec2(.43,.60);float sh=smoothstep(1.03,.90,length(e+w*.22));vec2 q=p+w*.105;q.x*=1.16;q.y-=.055;
 float r=length(q*vec2(1.,.86)),a=atan(q.x,q.y),c1=r+.026624*a/3.14159,c2=length(q-vec2(.02,-.78))-.42,m=smoothstep(-.02,-.36,q.y);float d=mix(c1,c2*.86,m);
 float k=sin(d*118.),br=texture(uNz,p*1.3+.31).z;float g=smoothstep(-.30,.42,k+(br-.5)*1.3);g*=smoothstep(.20,.42,texture(uNz,p*2.7).x+.18);return vec2(g*sh,sh);}`;
// 材质：0 亮金 1 老金 2 黑漆 3 红漆 4 鼓皮 5 金币
const FG=HEAD+ENV+FPR+`in vec3 vL,vW,vN;in vec4 vC;out vec4 o;uniform mat4 uM;uniform vec4 uDr,uDs,uDt;uniform vec3 uGl;uniform sampler2D uZi;uniform float uFade;
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float vn2(vec2 p){return texture(uNz,p*.06).x*.5+texture(uNz,p*.13).y*.5;}
vec3 wrot(vec3 n){return WR;}
// 雷纹：方的回旋
float hui(vec2 p){p=fract(p);float d=1e3;vec2 P[8]=vec2[8](vec2(-.02,.09),vec2(.86,.09),vec2(.86,.91),vec2(.14,.91),vec2(.14,.37),vec2(.60,.37),vec2(.60,.65),vec2(.38,.65));for(int i=0;i<7;i++)d=min(d,seg(p,P[i],P[i+1]));return min(d,seg(p,vec2(.86,.09),vec2(1.02,.09)));}
void main(){vec3 N=normalize(vN);int m=int(vC.z+.5);vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 lp=vL*uDt.w;vec3 q1=tri(lp*1.3,aw)-.5,q2=tri(lp*5.3+.37,aw)-.5;Sf s;s.ao=vC.w;s.em=vec3(0.);s.alb=vec3(0.);s.F0=vec3(.045);s.ro=.3;float bp=.02;float th=length(vL.xz);vec2 pp=vec2(vL.x,-vL.z);
 if(m<=1||m==5){bool ol=m==1;s.F0=(ol?vec3(.90,.56,.22):vec3(1.,.715,.30))*(.94+.35*q1.x);s.F0=mix(s.F0*vec3(.50,.32,.20),s.F0,smoothstep(.15,.85,s.ao));s.ro=(ol?.34:.225)+q1.z*.12+q2.y*.05;bp=ol?.040:.018;
  // 铜钱：圆的边、方的孔，孔边有一圈凸起来；面上微微鼓，转的时候光会扫过去
  if(m==5){vec2 q=vL.xz,b=abs(q);float sq=max(b.x,b.y);if(sq<.25)discard;if(abs(vL.y)>.05&&th<.86){vec2 sd=b.x>b.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y));float e=smoothstep(.25,.29,sq)*smoothstep(.40,.35,sq),t=smoothstep(.33,.36,sq)*smoothstep(.42,.37,sq);vec3 n=vec3(q.x*.42,0.,q.y*.42);n.xz+=sd*(t*1.1);float a=abs(fract(atan(q.x,q.y)/1.5708+.5)-.5)*2.,w=smoothstep(.48,.52,th)*smoothstep(.80,.76,th)*smoothstep(.62,.45,a),z=w*(vn2(q*9.)-.5);n.xz+=vec2(z,-z)*1.3;N=normalize(N+wrot(n));s.F0*=mix(1.,.62,w*.5+t*.2);s.ro=mix(s.ro,.30,w);}}
  // 鼓口那一圈金：雷纹
  if(ol&&N.z>.6&&th>.80&&uDt.z<.5){float n=20.,an=atan(pp.x,pp.y)/6.2831853*n;vec2 z=vec2(an,(th-.835)/.128);if(z.y>-.02&&z.y<1.02){float e=.05,d=hui(z),k=smoothstep(.125,.05,d);vec2 g=vec2(hui(z+vec2(e,0.))-d,hui(z+vec2(0.,e))-d)/e*smoothstep(.02,.06,d)*smoothstep(.17,.11,d);vec2 rr=pp/th,tt=vec2(rr.y,-rr.x);N=normalize(N+vec3(tt*g.x+rr*g.y,0.)*.55);s.F0=mix(s.F0*vec3(.42,.28,.19),s.F0*1.18,k);s.ro=mix(.5,.22,k);}}
 }else if(m==2){s.alb=vec3(.012,.010,.009)*(1.+q1.x);s.ro=.20+q1.y*.12;bp=.012;}
 else if(m==3){float g=q1.x*.7+q2.y*.3;s.alb=vec3(.30,.0105,.0068)*(1.+.7*g);s.alb*=mix(.35,1.,s.ao);s.ro=.17+.10*q1.z;s.F0=vec3(.050);bp=.012;
  // 红漆上的描金：一朵一朵的云头
  float n=9.;vec2 z=vec2((fract(vC.x*n)-.5)/n*7.0,vL.y+.545);float dd=1.;for(int i=0;i<3;i++){float x=float(i)-1.;vec2 c=vec2(x*.115,i==1?.055:.0);dd=min(dd,abs(length(z-c)-.075+.02*float(i==1))-.0085);}dd=min(dd,seg(z,vec2(-.20,-.085),vec2(.20,-.085))-.0075);float k=smoothstep(.006,-.003,dd);s.alb*=1.-k;s.F0=mix(s.F0,vec3(1.,.70,.28),k);s.ro=mix(s.ro,.24,k);}
 else if(m==4){vec2 p=pp/.80;float r=length(p),f1=texture(uNz,p*.55+uDt.xy).x,f2=texture(uNz,p*vec2(2.4,1.7)+uDt.yx).y,f3=texture(uNz,p*7.).z;
  vec3 hide=mix(vec3(.52,.355,.195),vec3(.66,.50,.31),f1)*(.72+.56*f2)*(.90+.2*f3);hide*=mix(1.,.62,smoothstep(.72,1.,r));hide=mix(hide,hide*vec3(.62,.50,.40),smoothstep(.46,.05,r)*.55);s.alb=hide*vec3(.46,.40,.31);s.ro=.52+.14*(f2-.5);s.F0=vec3(.040);bp=.030;s.ao*=mix(1.,.55,smoothstep(.90,1.,r));
  vec2 g=fing(p*1.0);float gl=uDs.x,ho=uDs.z;
  // 鼓里面关着雷：光从皮里透出来，看得到电的影子
  float tq=floor(uT*17.),t2=uT*.6;vec2 w=vec2(fbn(p*.23+t2*.05),fbn(p*.23+.5-t2*.04))-.5;float v1=1.-abs(fbn(p*.36+w*.42+vec2(tq*.137,tq*.071))*2.-1.),v2=1.-abs(fbn(p*.62+w*.7+vec2(-tq*.093,tq*.119))*2.-1.);float ve=pow(v1,26.)*1.6+pow(v2,34.)*1.0;ve*=smoothstep(1.02,.5,r);
  float inl=exp(-r*r*1.5)*.8+.20;vec3 G=uGl;s.em+=G*gl*(inl*(.20+.34*f2)*(1.-.62*g.y*min(uDs.y*1.4,1.))+ve*1.9)*smoothstep(1.03,.80,r);
  // 指纹发光
  s.em+=(G+vec3(0.,.06,.05))*uDs.y*(g.x*1.75+g.y*.05);
  // 劈过：从手指往外烧焦，只有手指按着的地方没烧到
  if(uDs.w>.001){float b=uDs.w,ns=fbn(p*.9+.2)*.55+f2*.25+f3*.12;float ed=b*1.42-r-ns*.34+.10,bk=smoothstep(0.,.13,ed);float hot=ho;float cr=pow(1.-abs(fbn(p*1.35+.4)*2.-1.),15.)+.5*pow(1.-abs(fbn(p*2.9+.1)*2.-1.),18.);
   vec3 ch=vec3(.0105,.0085,.0075)*(.6+.9*f3);s.alb=mix(s.alb,ch,bk);s.ro=mix(s.ro,.82,bk);s.F0=mix(s.F0,vec3(.018),bk);s.em*=1.-bk;bp=mix(bp,.10,bk);
   float rim=smoothstep(.0,.05,ed)*smoothstep(.20,.05,ed);s.em+=vec3(5.2,1.15,.12)*rim*(hot*.9+.06)*(.4+1.2*f3);s.em+=vec3(3.6,.62,.055)*cr*bk*hot*smoothstep(1.05,.2,r);
   // 烧出来的指纹
   float pr=g.x*bk*step(uDt.z,.5);s.em+=mix(vec3(1.10,.27,.030),vec3(8.,3.6,.95),hot)*pr*(.20+1.05*hot);s.alb=mix(s.alb,vec3(.46,.33,.20),pr*.75*(1.-hot*.6));}
  // 号码（轮流点的时候）
  if(uDt.z>.5){float d=texture(uZi,vec2((mod(uDt.z-1.,5.)+.5+pp.x*.72)*.2,(floor((uDt.z-1.)/5.)+.5-pp.y*.72)*.5)).r;vec2 q=abs(pp*.72);float in1=step(max(q.x,q.y),.49);float k=smoothstep(.47,.53,d)*in1,ol=smoothstep(.36,.42,d)*in1;s.alb*=1.-.80*ol;s.em*=1.-.85*ol;s.em+=mix(vec3(1.5,.98,.36),vec3(1.3,.09,.03),uDs.w>.3?1.:0.)*k*.95;}
 }
 s.N=normalize(N+(q1*.7+q2*.6)*bp*2.);vec3 c=lit(s,vW)*uDim;float al=smoothstep(-1.55,-.62,vW.z+.34*(texture(uNz,vW.xy*.35+vW.z*.21).w-.5))*uFade;o=vec4(c*al,al);}`;
// ===== 画面 2：闪电、爬满玻璃的电树、玻璃裂痕 =====
// 一条发光的线：每一点 [位置, 哪一边] [方向, 粗细] [颜色, 一路走到哪里]。太细的线不变粗，只变淡
const VB=HEAD+`in vec4 aP,aN,aC;uniform mat4 uVP;uniform float uAs,uTf,uPx;out vec4 c;out float x;void main(){vec4 q=uVP*vec4(aP.xyz,1.),z=uVP*vec4(aP.xyz+aN.xyz*.01,1.);vec2 d=(z.xy/max(z.w,.05)-q.xy/max(q.w,.05))*vec2(uAs,1.);float l=length(d);d=l>1e-7?d/l:vec2(0.,1.);float w=aN.w/(uTf*max(q.w,.05)),W=max(w,uPx);q.xy+=vec2(-d.y/uAs,d.x)*aP.w*W*5.*q.w;x=aP.w*5.;c=vec4(aC.rgb*pow(w/W,.85)*smoothstep(.15,.5,q.w),aC.w);gl_Position=q;}`;
const FB=HEAD+`in vec4 c;in float x;out vec4 o;void main(){float a=x*x,k=exp(-a*1.9)+.13*exp(-abs(x)*1.15)*(1.-abs(x)/5.);o=vec4(c.rgb*k,0.);}`;
const BMAX=14000,BV=new Float32Array(BMAX*12);let bn=0;
const bput=(p,s,t,w,r,g,b,u)=>{if(bn>=BMAX)return;const o=bn*12;BV[o]=p[0];BV[o+1]=p[1];BV[o+2]=p[2];BV[o+3]=s;BV[o+4]=t[0];BV[o+5]=t[1];BV[o+6]=t[2];BV[o+7]=w;BV[o+8]=r;BV[o+9]=g;BV[o+10]=b;BV[o+11]=u;bn++};
// P 一串点，w0→w1 粗细，I0→I1 亮度，c 颜色，to 只画到几成（电往前窜的时候）
function strip(P,w0,w1,I0,I1,c,to=1){const n=P.length;if(n<2||to<=0)return;const e=Math.min(n-1,Math.ceil((n-1)*to));for(let i=0;i<=e;i++){const a=P[i?i-1:0],b=P[i<n-1?i+1:i],k=i/(n-1),w=w0+(w1-w0)*k,I=I0+(I1-I0)*k,t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];if(!i)bput(P[i],-1,t,w,0,0,0,k);bput(P[i],-1,t,w,c[0]*I,c[1]*I,c[2]*I,k);bput(P[i],1,t,w,c[0]*I,c[1]*I,c[2]*I,k);if(i===e)bput(P[i],1,t,w,0,0,0,k)}}
// 两点之间一折再折：越短的地方折得越小。am 多弯，k 折几次
function zig(a,b,k,am){let P=[a,b];for(let j=0;j<k;j++){const Q=[P[0]];for(let i=1;i<P.length;i++){const p=P[i-1],q=P[i],dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=Math.hypot(dx,dy,dz)||1e-6;let x=R(-1,1),y=R(-1,1),z=R(-1,1);const d=(x*dx+y*dy+z*dz)/(l*l);x-=dx*d;y-=dy*d;z-=dz*d;const s=l*am;Q.push([(p[0]+q[0])/2+x*s,(p[1]+q[1])/2+y*s,(p[2]+q[2])/2+z*s],q)}P=Q}return P}
// 照着一条弯的骨架折：S 骨架上的几个点
function zigs(S,k,am){let o=[S[0]];for(let i=1;i<S.length;i++)o=o.concat(zig(S[i-1],S[i],k,am).slice(1));return o}
const bez=(a,c,b,n)=>Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return[0,1,2].map(j=>u*u*a[j]+2*u*t*c[j]+t*t*b[j])});
// 一道电＝一叠线 [点, 粗细起, 粗细止, 亮度起, 亮度止]，折好先存着，画的时候再乘上现在多亮。分叉从主干上长出去，越长越细，末端没有了
function twigs(o,P,n,L,w,I,dep=1,sp=.75){for(let i=0;i<n;i++){const k=Math.floor(R(.06,.9)*(P.length-2))+1,p=P[k],q=P[Math.min(P.length-1,k+2)],t=V3.nz(V3.sub(q,p)),r=V3.nz([R(-1,1),R(-1,1),R(-1,1)*.6]),d=V3.nz(V3.add(t,r,sp*R(.6,1.3))),l=L*R(.35,1)*(1-k/P.length*.55),z=zig(p,V3.add(p,d,l),4,.17);o.push([z,w,w*.25,I,0]);if(dep>0&&l>L*.4)twigs(o,z,2,l*.55,w*.6,I*.6,dep-1,sp)}return o}
const flush=(o,c,g=1,to=1)=>{for(const q of o)strip(q[0],q[1],q[2],q[3]*g,q[4]*g,c,to)};
// —— 电树：雷劈在玻璃上，电从手指往四边爬。像树叶的脉那样长：到处撒点，谁离哪一枝最近就把那一枝拉过去；加一点乱 ——
// 在风暴里分很多格慢慢长好，劈的时候就不用算
class Fern{
 constructor(x,y,w,h,q=1){this.x=x;this.y=y;const s=Math.min(w,h),st=this.st=Math.max(5,s*.0165)*q,m=st*3;this.X=[x];this.Y=[y];this.P=[-1];this.D=[0];this.K=[0];this.T=[];this.done=false;this.g=0;const n=Math.min(1700,Math.round(w*h/(st*st)*.21));this.dk=st*1.45;this.di=s*.34;
  while(this.T.length<n){const a=R(-m,w+m),b=R(-m,h+m),d=Math.hypot(a-x,b-y);if(d<st*2.2)continue;this.T.push([a,b,0,d])}this.nw=0}
 // 长一圈
 grow(){if(this.done)return;const{X,Y,P,T,st}=this,A=new Map(),n0=this.nw,n1=X.length;for(let i=T.length-1;i>=0;i--){const t=T[i];for(let k=n0;k<n1;k++){const d=Math.hypot(X[k]-t[0],Y[k]-t[1]);if(d<t[3]){t[3]=d;t[2]=k}}if(t[3]<this.dk){T[i]=T[T.length-1];T.pop();continue}if(t[3]>this.di&&this.g>6)continue;const a=A.get(t[2])||[0,0,0];a[0]+=(t[0]-X[t[2]])/t[3];a[1]+=(t[1]-Y[t[2]])/t[3];a[2]++;A.set(t[2],a)}
  this.nw=n1;let c=0;for(const[k,a]of A){let g=Math.atan2(a[1],a[0]);const l=Math.hypot(a[0],a[1]);if(l<.15*a[2])g+=R(-1.6,1.6);if(k===0){for(let j=0;j<9;j++){const q=j/9*TAU+R(-.28,.28);this.node(0,q,st);c++}continue}if(this.K[k]>2)continue;this.node(k,g+R(-.62,.62),st*R(.7,1.25));c++}
  if(this.g===0&&!A.size)this.di*=1.5;this.g++;if(!c&&this.g>3||X.length>3600||this.g>170)this.done=true}
 node(k,g,s){this.X.push(this.X[k]+Math.cos(g)*s);this.Y.push(this.Y[k]+Math.sin(g)*s);this.P.push(k);this.D.push(this.D[k]+s);this.K[k]++;this.K.push(0)}
 // 做成一条一条的线：越靠近手指越粗。到了多远要多久，画的时候再算
 mesh(){const{X,Y,P,D}=this,n=X.length,W=new Float64Array(n);for(let i=n-1;i>0;i--){if(!W[i])W[i]=1;W[P[i]]=W[P[i]]+W[i]}const used=new Uint8Array(n),o=[],mx=Math.max(1,...D.slice(-400),D.reduce((a,b)=>Math.max(a,b),1)),w0=Math.pow(W[0]||1,.5);let first=true;
  const kids=new Uint8Array(n);for(let i=1;i<n;i++)kids[P[i]]=1;const tips=[];for(let i=1;i<n;i++)if(!kids[i])tips.push(i);tips.sort((a,b)=>D[b]-D[a]);
  for(const t of tips){const L=[];let k=t;while(k>=0){L.push(k);if(used[k])break;used[k]=1;k=P[k]}if(L.length<2)continue;for(let i=0;i<L.length;i++){const q=L[i],a=L[i?i-1:0],b=L[i<L.length-1?i+1:i],w=Math.pow(W[q],.5)/w0;const v=s=>o.push(X[q],Y[q],X[b]-X[a],Y[b]-Y[a],s,Math.min(1,w),D[q]/mx,(t*.6180339)%1);if(!i)v(-1);v(-1);v(1);if(i===L.length-1)v(1)}}
  return{v:new Float32Array(o),n:o.length/8,mx}}}
const VF=HEAD+`in vec4 aP,aN;uniform vec2 uRes;uniform vec2 uOf;uniform float uWd,uAge;out float x;out vec4 c;void main(){vec2 p=aP.xy+uOf,d=aP.zw;float l=length(d);d=l>1e-5?d/l:vec2(0.,1.);float w=max(uWd*(.09+.91*pow(aN.y,.80)),.7);p+=vec2(-d.y,d.x)*aN.x*w*4.;x=aN.x*4.;c=vec4(aN.yzw,w);gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);}`;
// 往外窜 0.16 秒，白热 → 金 → 暗红，凉掉
const FF=HEAD+`in float x;in vec4 c;out vec4 o;uniform float uAge,uI,uT;void main(){float ar=uAge-c.y*.165-.010*c.z;if(ar<0.)discard;float hd=exp(-ar*30.),h=exp(-ar*(5.2-2.6*c.x)),e=exp(-ar*(1.55-.7*c.x));float fl=.72+.28*sin(uT*71.+c.z*40.+c.y*30.);float k=exp(-x*x*2.0)+.16*exp(-abs(x)*1.3)*(1.-abs(x)/4.);vec3 q=vec3(1.,.90,.70)*hd*6.+vec3(1.,.62,.20)*h*5.0*fl+vec3(1.,.20,.022)*e*1.15;o=vec4(q*k*uI*(.35+.65*c.x+.25*hd),0.);}`;
// —— 玻璃裂痕：红、绿＝每一块玻璃把画面推歪多少，蓝＝裂缝 ——
function crack(px,py,sz=1){const w=Math.min(1150,Math.round(G.cw*2)),q=w/G.cw,h=Math.round(G.ch*q),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),u=Math.min(w,h);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';const cx=px*q,cy=py*q;
 const ln=(p,e,wd,b,bend=.03)=>{const l=Math.hypot(e[0]-p[0],e[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+e[0])/2+R(-l,l),(p[1]+e[1])/2+R(-l,l));x.lineTo(e[0],e[1]);x.stroke()};
 const n=17,K=9,r0=u*.085*sz,rad=u*.86*sz,lw=u*.0040,U=[],a0=R(0,TAU);for(let i=0;i<n;i++){const a=a0+(i+R(-.38,.38))/n*TAU,c=[],dr=R(-.06,.06);c.L=i%4===0?1:R(.30,.80);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),g=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(g)*r,cy+Math.sin(g)*r])}U.push(c)}
 for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=6+92*Math.pow(f,1.7);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
 x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05)}}
 if(!G.ck)G.ck=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);V.ckc=[px/G.cw,1-py/G.ch]}
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
// —— 小东西：0 光点 1 金箔 2 烟 3 火花（顺着飞的方向拉长） 5 光圈 ——
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=smoothstep(.12,.6,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
 if(t>2.5&&t<3.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(S/q.w+1e-5),1.,18.);e.x*=st;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 q.xy+=e*S*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5){vec2 q=u*vec2(1.12+.5*fract(k.y*3.7),1.05);q.x+=.28*sin(u.y*2.6+k.y*5.);float e=max(abs(q.x)+.30*abs(q.y),abs(q.y)*(1.02+.3*fract(k.y*7.1)))-.82;if(e>.08)discard;float a=c.a*smoothstep(.08,.0,e);o=vec4(c.rgb*(.42+.85*smoothstep(-1.1,1.1,u.x+u.y*.7+.6*sin(k.y*9.)))*a,a);}
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a;o=vec4(c.rgb*a,a*.80);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x);o=vec4(c.rgb*c.a*a,0.);}
 else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
// —— 金币：一枚一枚从头顶落下去 ——
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
const VC=HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE;uniform mat4 uVP;out vec3 vL,vW,vN;out vec4 vC,vQ;${ROT}void main(){vec3 p=rot(aE,aP*aD.w)+aD.xyz;vQ=aE;vL=aP;vW=p;vN=rot(aE,aN);vC=aC;gl_Position=uVP*vec4(p,1.);}`;
// —— 最后合成 ——
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB,uCk;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv,uCr;uniform vec2 uRc;uniform vec3 uRy;uniform vec4 uSp;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-uRc)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.*smoothstep(.03,.18,r);}
 float cb=0.,cd=0.,ct=0.;if(uCr.x>.002){float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.075*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
 if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1);
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 // 静下来：只剩一点点暗光
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=aces(c);c=pow(c,vec3(1./2.2));
 c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*vec3(.20,.145,.075);c*=1.-.72*cd;c+=cb*vec3(.95,.80,.55)*.62*(1.-.5*c);
 c=mix(c,c*c*(3.-2.*c),.18);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
// 细纹：开机时算一次，R G B 高低起伏，A 云雾；四边接得起来
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

// —— 模型 ——
const MD={};
function models(){const M=()=>new Mesh();
 // 雷鼓：半径 1，鼓面在 y=0 朝上，鼓身往下。大的给首页，小的给手指
 const drum=(n,st)=>{const m=M();
  m.lathe([[.812,-.006,4,.55],[.80,0,4,.8],[.60,.010,4],[.30,.016,4],[0,.018,4]].map(p=>p),n,{cr:-1});
  // 鼓口的金圈：雷纹、连珠、外沿
  m.lathe([[1.0,-.052,0,.6],[1.012,-.030,0],[1.0,-.006,0],[.978,.002,0],[.970,-.006,0,.55],[.966,-.008,1,.8],[.832,-.008,1,.8],[.828,-.004,0,.6],[.822,.008,0],[.812,.010,0],[.803,-.001,0,.5]],n);
  beads(m,Math.round(st*2.1),.992,-.004,.0125);
  // 鼓身：红漆，中间鼓出来；两道金箍
  const B=[];for(let i=0;i<=14;i++){const t=i/14;B.push([1.0+.155*Math.sin(t*PI),-1.06+t*(1.06-.150),3,i<2?.4+.3*i:1])}m.lathe(B,n,{cr:-1});
  m.lathe([[1.030,-.170,0,.4],[1.052,-.166,0],[1.056,-.140,0],[1.046,-.112,0],[1.022,-.106,2,.4],[1.014,-.060,2,.5],[1.0,-.052,0,.5]],n);
  const d=dome(.040,.030,10,0,4);for(let k=0;k<st;k++){const a=(k+.5)/st*TAU;m.add(d,M4.chain(M4.Y(a),M4.T(0,-.086,1.018),M4.X(PI/2-.18)))}
  // 四个铜环
  const rg=(()=>{const g=M(),N=20;for(let i=0;i<=N;i++){const a=i/N*TAU;for(let k=0;k<=8;k++){const b=k/8*TAU,r=.105+.020*Math.cos(b);g.vt([Math.sin(a)*r,Math.cos(a)*r,.020*Math.sin(b)],[Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b)],0,0,0,1);if(i&&k<8){const q=i*9+k;g.q(q-9,q-8,q,q+1)}}}return g})(),bs=dome(.074,.060,16,0,6);
  for(let k=0;k<4;k++){const a=(k+.5)/4*TAU;m.add(bs,M4.chain(M4.Y(a),M4.T(0,-.40,1.118),M4.X(PI/2)));m.add(rg,M4.chain(M4.Y(a),M4.T(0,-.50,1.165),M4.X(.10)))}
  return m.up()};
 MD.big=drum(120,40);MD.dr=drum(72,30);
 MD.coin=M().lathe([[0,-.085,5],[.80,-.085,5],[.84,-.115,0],[.955,-.115,0],[.99,-.07,0],[1,0,0],[.99,.07,0],[.955,.115,0],[.84,.115,0],[.80,.085,5],[0,.085,5]],26).up()}
// —— 现在的样子 ——
const V={eye:[0,0,CZ],tgt:[0,0,0],fov:1,roll:0,sx:0,sy:0,sh:[0,0],t:0,dim:1,exp:1,bl:.085,vig:.45,rad:0,rc:[.5,.5],ca:0,sat:1.05,ray:0,rayP:[0,0,-5],rayC:[1,.64,.24],wv:[.5,.5,0,0],amb:1,key:1,fade:1,ck:0,ckr:0,ckc:[.5,.5],
 core:.55,eyeR:1,rot:0,tw:1.25,thick:1,sw:[0,0,0,0],dk:1,rain:0,flash:0};
// 云里的闪：[x,y,z,多大] 颜色 亮度，自己会灭
const FL=Array.from({length:4},()=>({p:[0,0,-2],r:1,c:[1,.80,.54],i:0,d:9,n:0}));
// 会照到鼓的灯：0 风眼；1 到 5 现在最亮的电
const LT=Array.from({length:5},()=>({p:[0,0,0],r:.1,c:[1,.7,.3],i:0,d:14}));let ltI=0;
const lamp=(p,i,r=.12,d=14,c=[1,.72,.34])=>{const l=LT[ltI];ltI=(ltI+1)%LT.length;l.p=p;l.i=i;l.r=r;l.d=d;l.c=c};
const FERN={v:null,n:0,age:9,I:0,x:0,y:0,ox:0,oy:0,w:1};
// 鼓：一人一面
const DR=[];
class Drum{constructor(id,x,y,n=0){this.id=id;this.no=n;this.X=new Spr(x,420,34);this.Y=new Spr(y,420,34);this.z=new Spr(-3.4,150,15);this.z.to=0;this.r=new Spr(.34,160,20);this.sq=new Spr(0,900,18);this.on=true;this.glow=0;this.gT=.30;this.fp=1;this.fT=0;this.burn=0;this.hot=0;this.t=0;this.sd=[Math.random(),Math.random()];this.dead=false;this.alive=true;this.fi=0;this.fade=1;this.tx=new Spr(0,200,14);this.ty=new Spr(0,200,14);this.touch=true}
 step(dt){this.t+=dt;this.X.step(dt);this.Y.step(dt);this.z.step(dt);this.r.step(dt);this.sq.step(dt);this.tx.step(dt);this.ty.step(dt);this.glow+=(this.gT-this.glow)*(1-Math.exp(-dt*9));{const f=this.no?0:this.fT;this.fp+=(f-this.fp)*(1-Math.exp(-dt*(f>this.fp?16:3.4)))}this.hot*=Math.exp(-dt*.95);if(this.z.x>.02){this.z.x=.02;this.z.v*=-.25}}
 M(){return M4.chain(M4.T(this.X.x,this.Y.x,this.z.x-this.sq.x*.05),M4.X(this.tx.x),M4.Y(this.ty.x),M4.X(PI/2),M4.S(this.r.x))}
 rim(a){const r=this.r.x*.98;return[this.X.x+Math.cos(a)*r,this.Y.x+Math.sin(a)*r,this.z.x+.01]}
 top(){return[this.X.x,this.Y.x,this.z.x]}}
// 首页那一面大鼓
const BG={on:1,z:new Spr(-.25,60,12),r:.80,glow:.55,fp:.9,sq:new Spr(0,700,13),rx:0,ry:0,y:0};
// —— 粒子 ——
const MAXP=900,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vy*=d;p.vz=p.vz*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt)}}
// 雨：一滴一滴往眼底掉
const RN=Array.from({length:150},()=>({x:0,y:0,z:9,v:5}));
function rainStep(dt){const hx=G.cw/Math.min(G.cw,G.ch),hy=G.ch/Math.min(G.cw,G.ch);for(const r of RN){r.z-=r.v*dt;if(r.z<-4.6||r.z>8){r.z=R(.6,2.6);r.x=R(-1.3,1.3)*hx;r.y=R(-1.3,1.3)*hy;r.v=R(5.5,8.5)}}}
// —— 金币 ——
const CMAX=150,CB=new Float32Array(CMAX*8),CO=[];
function coin(o){if(CO.length>=CMAX)CO.shift();CO.push(Object.assign({x:0,y:0,z:3,vx:0,vy:0,vz:-1,q:qa(V3.nz([R(-1,1),R(-1,1),R(-1,1)]),R(0,TAU)),w:[R(-9,9),R(-9,9),R(-9,9)],s:.062,l:0,b:0},o))}
function stepC(dt){for(let i=CO.length-1;i>=0;i--){const c=CO[i];c.l+=dt;c.vz-=6.8*dt;const z0=c.z;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;const[a,b,e]=c.w,W=Math.hypot(a,b,e),h=W*dt/2,s=W>1e-4?Math.sin(h)/W:0,q=qm([a*s,b*s,e*s,Math.cos(h)],c.q),l=Math.hypot(...q);c.q=q.map(v=>v/l);
  if(c.b<4&&c.vz<0&&z0>.04&&c.z<=.04)for(const d of DR){if(!d.alive||d.z.x<-.2)continue;const r=Math.hypot(c.x-d.X.x,c.y-d.Y.x);if(r<d.r.x*1.02){c.z=.041;c.vz=-c.vz*R(.26,.42);const k=R(.25,.8);c.vx=c.vx*.6+(c.x-d.X.x)/(r+.01)*k;c.vy=c.vy*.6+(c.y-d.Y.x)/(r+.01)*k;c.w=c.w.map(v=>v*.7+R(-6,6));c.b++;d.sq.v+=.5;coinHit(c,d);break}}
  if(c.z<-4.2)CO.splice(i,1)}}
let coinHit=()=>{};
// —— 电弧：从一面鼓跳到另一面，或者从眼底爬上来。形状每隔几十毫秒重新折一次，亮暗会抖 ——
const AR=[],GOLD=[1,.66,.24],HOTG=[1,.86,.58];
// a、b 是两头（函数，鼓会动）；c 是中间往哪里弯；L 活多久；w 粗；i 多亮；n 分叉几枝
function arcA(o){AR.push(Object.assign({l:0,L:.16,w:.010,i:3,n:3,nx:0,o:[],k:5,am:.16,g:1,tw:.35,c:GOLD},o))}
function arcStep(dt){for(let i=AR.length-1;i>=0;i--){const a=AR[i];a.l+=dt;if(a.l>=a.L){AR.splice(i,1);continue}a.nx-=dt;if(a.nx<=0){a.nx=R(.028,.055);const A=a.a(),B=a.b(),m=a.m?a.m(A,B):null,P=m?zigs(bez(A,m,B,6),a.k-2,a.am):zig(A,B,a.k,a.am);a.o=[[P,a.w,a.w*(a.e||.8),1,1]];twigs(a.o,P,a.n,V3.len(V3.sub(A,B))*a.tw,a.w*.55,.55,1);a.f=R(.55,1.15)}a.g=Math.min(1,a.l/.02)*Math.pow(1-a.l/a.L,.45)*a.f}}
// 风暴里每个人都有一条从眼底连上来的电，像等离子球：一样粗、一样亮，慢慢扭
const noi=(x,s)=>Math.sin(x*1.9+s)*.5+Math.sin(x*4.3+s*2.1)*.3+Math.sin(x*9.7+s*3.7)*.2;
function fil(d){const t=V.t,sd=d.sd[0]*50,a=Math.atan2(-d.Y.x,-d.X.x)+.50*noi(t*.8,sd),r=d.r.x*.97,b=[d.X.x+Math.cos(a)*r,d.Y.x+Math.sin(a)*r,d.z.x-.03],q=Math.atan2(b[1],b[0]),s=[Math.cos(q)*.10,Math.sin(q)*.10,-4.6],P=bez(s,[b[0]*.40,b[1]*.40,-2.2],b,24),x=d.fi,f=.80+.20*noi(t*13,sd);if(!d.jg||t>d.jt){d.jt=t+R(.035,.06);d.jg=P.map(()=>[R(-1,1),R(-1,1)])}
 const mk=(o,am,jm)=>P.map((p,i)=>{const k=i/24,e=Math.sin(Math.PI*k),j=d.jg[i];return[p[0]+(noi(k*5.5-t*4.2+o,sd)*am+j[0]*jm)*e,p[1]+(noi(k*5.5-t*3.7+o,sd+9)*am+j[1]*jm)*e,p[2]]});
 strip(mk(0,.13,.034),.0055+.0065*x,.0085+.0095*x,(.8+3.4*x)*f,(1.2+6.0*x)*f,GOLD);strip(mk(3,.22,.026),.0030+.003*x,.0045+.004*x,.6*x*f,2.4*x*f,GOLD);if(x>.4)strip(mk(6,.30,.030),.0030,.0046,.8*(x-.4)*f,2.6*(x-.4)*f,GOLD)}
// 主雷
const BO={o:[],t:9,a:0,p:[0,0,0]};
// —— 开机 ——
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
const inv4=m=>{const o=new Float32Array(16),[a,b,c,d,e,f,g,h,i,j,k,l,n,p,q,r]=m,A=a*f-b*e,B=a*g-c*e,C=a*h-d*e,D=b*g-c*f,E=b*h-d*f,F=c*h-d*g,H=i*p-j*n,I=i*q-k*n,J=i*r-l*n,K=j*q-k*p,L=j*r-l*p,M=k*r-l*q,z=1/(A*M-B*L+C*K+D*J-E*I+F*H);o[0]=(f*M-g*L+h*K)*z;o[1]=(c*L-b*M-d*K)*z;o[2]=(p*F-q*E+r*D)*z;o[3]=(k*E-j*F-l*D)*z;o[4]=(g*J-e*M-h*I)*z;o[5]=(a*M-c*J+d*I)*z;o[6]=(q*C-n*F-r*B)*z;o[7]=(i*F-k*C+l*B)*z;o[8]=(e*L-f*J+h*H)*z;o[9]=(b*J-a*L-d*H)*z;o[10]=(n*E-p*C+r*A)*z;o[11]=(j*C-i*E-l*A)*z;o[12]=(f*I-e*K-g*H)*z;o[13]=(a*K-b*I+c*H)*z;o[14]=(p*B-n*D-q*A)*z;o[15]=(i*D-j*B+k*A)*z;return o};
async function glStart(on){if(!glBase())return false;const zi=await img('./zi.webp');on&&on(.35);G.zi=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.zi);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,zi);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const A7=['aP','aN','aC','aD','aE','aF','aG'],P=(v,f)=>prog(v,f,A7);G.pg=P(VG,FG.replace('WR','n'));G.pcl=P(VQ,FCL);G.pcu=P(VQ,FCU);G.pb=P(VB,FB);G.pf=P(VF,FF);G.pp=P(VP,FP);G.pco=P(VC,FG.replace('uniform mat4 uM;','in vec4 vQ;').replace('WR','n+2.*cross(vQ.xyz,cross(vQ.xyz,n)+vQ.w*n)'));G.pc=P(VQ,FC);on&&on(.6);
 // 细纹
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t),p=prog(VQ,FN);gl.viewport(0,0,512,512);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 // 云雾：一层一层画进三维的图里
 {const t=gl.createTexture(),f=gl.createFramebuffer(),p=prog(VQ,FN3);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,t);gl.texStorage3D(gl.TEXTURE_3D,1,gl.RGBA8,N3S,N3S,N3S);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_WRAP_R,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_3D,k,v);
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,N3S,N3S);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);for(let z=0;z<N3S;z++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t,0,z);gl.uniform1f(p.u.uZ,(z+.5)/N3S);quad()}gl.deleteProgram(p.p);gl.deleteFramebuffer(f);G.n3=t}
 on&&on(.85);models();
 const dyn=(bytes,at,st,dv)=>{const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.DYNAMIC_DRAW);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);if(dv)gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return{v,b}};
 {const q=dyn(BV.byteLength,[[0,0],[1,16],[2,32]],48);G.bv=q.v;G.bb=q.b}{const q=dyn(4000*8*4*3,[[0,0],[1,16]],32);G.fv=q.v;G.fb=q.b}
 {const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);for(const[l,o]of[[3,0],[4,16],[5,32],[6,48]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,64,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);G.pv=v}
 G.cb=gl.createBuffer();gl.bindVertexArray(MD.coin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,G.cb);gl.bufferData(gl.ARRAY_BUFFER,CB.byteLength,gl.DYNAMIC_DRAW);for(const[l,o]of[[3,0],[4,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);
 G.ok=true;return true}
// 云的画布：两张轮流用，新的一格混一点旧的，颗粒就看不见
function cloudBuf(){const w=Math.max(8,Math.round(G.cw*G.cq)),h=Math.max(8,Math.round(G.ch*G.cq));if(G.cl&&G.cl[0].w===w&&G.cl[0].h===h)return;if(G.cl)for(const c of G.cl){gl.deleteTexture(c.t);gl.deleteFramebuffer(c.f)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE;G.cl=[0,1].map(()=>{const t=tex2(w,h,F,gl.RGBA,T);return{w,h,t,f:fboT(t)}});G.clN=0}
G.cq=.62;
const proj=p=>{const m=V.vp;if(!m)return[.5,.5,1];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5,w]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
// 画面上的一点（网页的点数）→ 玻璃上的位置（正上方往下看的时候）
const unit=()=>Math.min(G.cw,G.ch)/2,gls=(x,y)=>{const u=unit();return[(x-G.cw/2)/u,(G.ch/2-y)/u]};
const KEYD=V3.nz([-.45,.55,.70]);
function draw(){resize();cloudBuf();const W=cv.width,H=cv.height,as=W/H,kc=[2.5*V.key,2.15*V.key,1.72*V.key];
 const pr=M4.persp(V.fov,as,.08,40);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=M4.look(V.eye,V.tgt,V.roll),vp=M4.mul(pr,vm);V.vp=vp;V.iv=inv4(vp);const tf=Math.tan(V.fov/2);
 const co=[1.0*V.core,.50*V.core,.150*V.core],lp=[0,0,-5.2,V.core>.01?.55:0],lc=[co[0]*2.6,co[1]*2.6,co[2]*2.6];for(const l of LT){lp.push(...l.p,l.i>.02?l.r:0);lc.push(l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i)}const LP=new Float32Array(lp),LC=new Float32Array(lc);
 // 云里面的灯：挑最亮的四颗
 const cand=[];for(const f of FL)if(f.i>.01)cand.push([f.i*f.r*f.r,f.p,f.r,f.c,f.i]);for(const l of LT)if(l.i>.05)cand.push([l.i*.16,[l.p[0],l.p[1],Math.min(l.p[2],-.5)],.62,l.c,l.i*.55]);cand.sort((a,b)=>b[0]-a[0]);const fp=new Float32Array(16),fc=new Float32Array(12);cand.slice(0,4).forEach((q,i)=>{fp.set([...q[1],q[2]],i*4);fc.set([q[3][0]*q[4],q[3][1]*q[4],q[3][2]*q[4]],i*3)});
 // 一、云
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);{const d=G.cl[G.clN&1],s=G.cl[1-(G.clN&1)],p=G.pcl,u=p.u;gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);gl.useProgram(p.p);gl.uniformMatrix4fv(u.uIv,false,V.iv);gl.uniform3fv(u.uCam,V.eye);gl.uniform1f(u.uMx,G.clN<2?1:V.mx||.30);gl.uniform1f(u.uJt,G.clN*.61803%1);gl.uniform1f(u.uAmb,V.amb);gl.uniform1f(u.uDk,V.dk);gl.uniform3fv(u.uCo,co);gl.uniform4fv(u.uFp,fp);gl.uniform3fv(u.uFc,fc);gl.uniform4f(u.uSh,...V.sw);gl.uniform4f(u.uEy,V.eyeR,V.rot,V.tw,V.thick);gl.uniform1f(u.uT,V.t%2000);bindT(p,'uPv',0,s.t);bindT(p,'uN3',1,G.n3,gl.TEXTURE_3D);quad();G.clC=d;G.clN++}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,H);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.depthMask(false);gl.useProgram(G.pcu.p);bindT(G.pcu,'uS',0,G.clC.t);gl.uniform2f(G.pcu.u.uP,.5/G.clC.w,.5/G.clC.h);{const q=[],k=1/(tf*V.eye[2]),ad=(x,y,z,r,a)=>{const s=proj([x,y,z-.45]),e=proj([x+r*1.12,y,z-.45]);q.push((s[0]*2-1)*as,s[1]*2-1,Math.hypot((e[0]-s[0])*2*as,(e[1]-s[1])*2),a*ss(-2.2,-.5,z))};if(BG.on>.01)ad(0,BG.y,BG.z.x,BG.r,BG.on);for(const d of DR)if(q.length<44&&d.z.x>-2.2)ad(d.X.x,d.Y.x,d.z.x,d.r.x,d.fade);gl.uniform1i(G.pcu.u.uDn,q.length/4);gl.uniform2f(G.pcu.u.uAx,as,1);if(q.length)gl.uniform4fv(G.pcu.u.uDp,new Float32Array(q))}quad();
 // 二、鼓、金币
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const com=(p,n=1)=>{const u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,vp);u.uCam&&gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,KEYD);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uCo&&gl.uniform3fv(u.uCo,co);u.uNz&&bindT(p,'uNz',0,G.nz);u.uZi&&bindT(p,'uZi',2,G.zi);u.uFade&&gl.uniform1f(u.uFade,1);return u};
 const mesh=(u,m,M)=>{gl.uniformMatrix4fv(u.uM,false,M);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)};
 {const u=com(G.pg);if(BG.on>.01){gl.uniform1f(u.uFade,BG.on);gl.uniform4f(u.uDr,0,BG.y,BG.z.x,BG.r);gl.uniform4f(u.uDs,BG.glow,BG.fp,0,0);gl.uniform4f(u.uDt,.3,.7,0,BG.r*1.0);gl.uniform3f(u.uGl,1,.60,.20);mesh(u,MD.big,M4.chain(M4.T(0,BG.y,BG.z.x-BG.sq.x*.06),M4.X(BG.rx),M4.Y(BG.ry),M4.X(PI/2),M4.S(BG.r)))}
  for(const d of DR.slice().sort((a,b)=>a.z.x-b.z.x)){if(d.z.x<-3.2||d.fade<.01)continue;gl.uniform1f(u.uFade,d.fade);gl.uniform4f(u.uDr,d.X.x,d.Y.x,d.z.x,d.r.x);gl.uniform4f(u.uDs,d.glow,d.fp,d.hot,d.burn);gl.uniform4f(u.uDt,d.sd[0],d.sd[1],d.no,d.r.x*2.2);gl.uniform3f(u.uGl,1,.58,.18);mesh(u,MD.dr,d.M())}}
 if(CO.length){CO.forEach((c,i)=>{CB.set([c.x,c.y,c.z,c.s,...c.q],i*8)});gl.bindBuffer(gl.ARRAY_BUFFER,G.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,CB,0,CO.length*8);const u=com(G.pco);gl.uniform4f(u.uDt,0,0,1,1.2);gl.uniform4f(u.uDs,0,0,0,0);gl.bindVertexArray(MD.coin.vao);gl.drawElementsInstanced(gl.TRIANGLES,MD.coin.n,gl.UNSIGNED_INT,0,CO.length)}
 // 三、电、雨
 gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE);bn=0;for(const d of DR)if(d.fi>.02)fil(d);for(const a of AR)flush(a.o,a.c,a.i*a.g);if(BO.a>.01)flush(BO.o,HOTG,BO.a);
 if(V.rain>.01)for(const r of RN){if(r.z>2.9)continue;const k=.10*V.rain*Math.min(1,(r.z+4.6)*.6);strip([[r.x,r.y,r.z],[r.x,r.y,r.z+.16+.22*V.rain]],.0030,.0030,k,k*.2,[.80,.86,1])}
 if(bn){gl.bindBuffer(gl.ARRAY_BUFFER,G.bb);gl.bufferSubData(gl.ARRAY_BUFFER,0,BV,0,bn*12);const u=com(G.pb);gl.uniform1f(u.uAs,as);gl.uniform1f(u.uTf,tf);gl.uniform1f(u.uPx,1.15/H);gl.bindVertexArray(G.bv);gl.drawArrays(gl.TRIANGLE_STRIP,0,bn)}
 // 四、小东西
 let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}}
 if(pn){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16);const u=com(G.pp);gl.uniform1f(u.uAs,1/as);gl.uniform1f(u.uTf,tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn)}
 // 五、玻璃上的电树
 if(FERN.n&&FERN.age>=0&&FERN.age<4.2&&FERN.I>.01){gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE);const p=G.pf,u=p.u;gl.useProgram(p.p);gl.uniform2f(u.uRes,G.cw,G.ch);gl.uniform2f(u.uOf,FERN.ox,FERN.oy);gl.uniform1f(u.uWd,FERN.w);gl.uniform1f(u.uAge,FERN.age);gl.uniform1f(u.uI,FERN.I);gl.uniform1f(u.uT,V.t%60);gl.bindVertexArray(G.fv);gl.drawArrays(gl.TRIANGLE_STRIP,0,FERN.n)}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);resolveBloom(.95,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);if(G.ck)bindT(G.pc,'uCk',2,G.ck);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,as);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,.014);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,...V.wv);gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);quad();gl.activeTexture(gl.TEXTURE0)}
const setFern=f=>{const m=f.mesh();gl.bindBuffer(gl.ARRAY_BUFFER,G.fb);gl.bufferData(gl.ARRAY_BUFFER,m.v,gl.DYNAMIC_DRAW);FERN.n=m.n;FERN.x=f.x;FERN.y=f.y;FERN.ox=FERN.oy=0;FERN.age=-1;FERN.w=Math.max(1.9,Math.min(G.cw,G.ch)*.0102)};
// ===== 声音：云海、雷鼓、铁链、风暴、电弧、天雷、滚雷、铜磬、大锣。全部是程序当场算出来的，没有录音 =====
class SSnd{
  /* 每个声音最重的那一下，离叫它多少秒。量出来的，画面照这个对；喇叭自己慢多少另外看 lag()。run 是那口气吸完、该叫 strike 的时候 */
  static HIT={press:.01,lift:.01,lock:.136,arc:.01,flash:.09,run:.16,strike:.004,spread:.022,burn:.01,stamp:.01,safe:.016,next:.01,win:1.016,coin:.01,scroll:.36,flip:.1,big:.01,no:.01,heart:.02,ui:.016,swish:.1};
  /* 每样东西放多大：量过再定 */
  static G={amb:.032,yu:.5,yuan:2.2,press:.75,shui:.34,dian0:.12,lift:.34,xia:.12,lock:.42,hao:.17,feng:.115,xiao:.115,long:.105,gu:.25,zg:.15,heart:.23,arc:.68,men:.16,run:.6,still:.03,air:.005,strike:1.34,gun:1.16,spread:.95,burn:1.05,stamp:1,safe:.2,next:.19,win:.52,coin:.5,scroll:.17,flip:.24,big:.5,no:.62,ui:.3,swish:.15};
  /* 一段里面并排放几个版本：[几个, 每个几秒]。每次挑跟上次不同的 */
  static SL={gu:[9,1.3],shui:[5,.5],dian:[16,.3],pi:[3,.64],gun:[3,4.4],men:[4,2.3],zha:[3,.5],tan:[2,2],yin:[2,.8],jb:[6,.6],zg:[4,.5],ke:[4,.14],zhi:[2,.7],fan:[3,.34],qing:[2,2.4]};
  static SR={yun:16000,yu:32000,yuan:12000,feng:24000,xiao:16000,long:12000,gu:32000,da:24000,gun:24000,men:16000,luo:32000,cha:32000,qing:32000,tan:32000,hl:24000,hh:24000};
  /* 十面鼓的高低：低音的五声音阶（宫商角徵羽，两个八度） */
  static P=[49,55,61.74,73.42,82.41,98,110,123.47,146.83,164.81];
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.F=null;this.fz=null;this.qt=false;this.sm=-1e9;this.pn=[];
    this.q=['ir','ke','zg','silk','gu','shui','dian','da','mu','yun','yu','yuan','pi','gun','feng','xiao','long','lub','lian','hl','men','chou','xia','zha','tan','yin','qing','zhi','fan','jb','luo','cha','zhen','hh'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),400)}
  /* 有空就先算一点，一次最多四毫秒，画面不会卡。载入后自己开始，这里不开声音 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);if(this.lazy&&performance.now()-this.sm<900){this.tm=setTimeout(()=>this.warm(),900);return}  // 风暴里：等过去了再算，不抢画面
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();let a=t0,mx=0;if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}  // 算好的先装好，真的要响的那一刻就不用搬
    else while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;delete this.B[j.k];if(this.c)break}}this.warm()},this.lazy?40:14)}
  /* 还没算好：排到最前面去，这一次先不出声。宁可少一层，也不要卡住画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的声音（离线量的时候，还没轮到就当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器直接用同一份回音，天空大一点点而已
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  /* 劈过就重新算一份，下一道雷长得不一样。旧的留着用到新的好了为止 */
  _again(...ks){for(const k of ks)if(!this.q.some(j=>j.k===k))this.q.push({k});if(this.o.ctx)return;clearTimeout(this.ta);this.ta=setTimeout(()=>{this.lazy=1;this.warm()},5000)}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;  // 轻轻粘在一起
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 压缩器刚开机会把声音压住半秒，这样第一下就是正常大小
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.235*Math.tanh((a-.6)/.235))}sh.curve=cv;  // 最后一道保险：再大也到不了 0.84，不会破音
    this.gt=G(1);m.connect(cp);cp.connect(lm);lm.connect(this.gt);this.gt.connect(sh);sh.connect(c.destination);  // gt 是总闸：停住那半秒整个关掉，压缩器里面还没出来的也一起关
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作、电弧：不经过压缩，早六毫秒出声，也不会被大鼓压下去
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 只有天雷走这条：连限幅都不过。别的声音都被限在它下面，所以全场一定是它最重
    this.ag=G(0);this.ag.connect(m);  // 云海的底噪走自己的路
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}  // 回音还没算好就先没有回音，算好了下一声就有
  /* d 直接听到的，w 回音，h 直进限幅，k 风暴（心跳一下它就让一让），e 天雷，r 滚雷（字砸下来的时候让一让） */
  _bus(){const c=this.c,b={n:0,S:{},ns:[]};for(const k of'dwhker')b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.r.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.k.connect(b.d);return this.b=b}
  /* 小总线：大鼓一条、风一条。亮度、回音一起管，每敲一下只多两三个零件 */
  _sub(k,f,w,to){const b=this.b;if(b.S[k])return b.S[k];const c=this.c,g=c.createGain(),l=this._bq('lowpass',.5,f),W=c.createGain();g.connect(l);l.connect(to||b.d);W.gain.value=w;l.connect(W);W.connect(b.w);this._open();b.ns.push(g,l,W);return b.S[k]={g,l,W}}
  /* 让一让：n 那条总线降到 a 那么大，h 秒之后回来 */
  _dk(n,a,h,q=.09,at=.006){const g=this.b[n].gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,at);g.setTargetAtTime(1,t+h,q)}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
  /* 能不能出声：没开声音、正停在劈之前那半秒，都不行（两秒还没劈，就当那一局不玩了，自己醒过来） */
  _ok(){if(this.qt&&this.c&&this.c.currentTime-this.qs>2)this.wake();return !this.qt&&this.live()}
  /* 打开总闸。回音隔 w 秒才开：停住之前那场风暴的尾巴还在里面，等它散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.shut=false}
  /* 同一种声音隔不到 d 秒又叫：不理，免得叠成一团 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  _no(k,d){return !this._ok()||this._gap(k,d)}
  /* 这台机器的喇叭还要慢多少秒（蓝牙音箱会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;const c0=this.c;if(c0&&c0.state!=='closed'){if(!this.hid&&c0.state!=='running')c0.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);return}
    try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=new X({latencyHint:'interactive'});this._init(c);
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}  // iPhone 拨到静音也放得出来
      c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}  // 来电、Siri 打断之后，下一次点屏幕就接回来
      if(this.want)this.amb(true)}catch(e){this.c=null}}
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
  /* ---------- 发声：每个声部记住自己用过的零件，响完全部拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x)return;v.x=1;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.x)for(const n of[b.d,b.w,b.h,b.k,b.e,b.r,...b.ns])n.disconnect()};return v}
  _open(){this._ir();if(this.shut){this.shut=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：频率每 128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段算好的：g 多大、r 快慢、w 回音、p 左右（[从, 到, 几秒] 就是走过去）、f 低通、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住让它停 */
  play(k,o={}){if(!this._rd(k))return SSnd.NV;const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.p;if(P.length){p.pan.setValueAtTime(P[0],t);p.pan.linearRampToValueAtTime(P[1],t+P[2])}else p.pan.value=P;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _p(x){x=+x||0;return x<-1?-1:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  _sm(a,b,x){x=this._k((x-a)/(b-a));return x*x*(3-2*x)}
  /* ---------- 云海上面。两层风、一层细雨、一圈很远的雷，长短都不一样，合起来听不出重复 ---------- */
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('yun','yu','yuan')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},120);return}if(!this.as)this.as=[['yun',1,1],['yun',.79,.75],['yu',1,SSnd.G.yu],['yuan',1,SSnd.G.yuan]].map(([k,r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(k);s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  /* 刚才全世界停住了，现在慢慢回来 */
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
  /* ---------- 手指和鼓 ---------- */
  /* 第 i 面鼓从哪一份、用多快放：三份鼓皮（58、88、132 赫兹），每份只移一点点，听起来就是十面不同的鼓 */
  _gu(i){const f=SSnd.P[i],b=f<68?0:f<104?1:2;return{i:b*3+this._nx('g'+b,3),r:f/[58,88,132][b]}}
  /* 同一刻一起按下来的：后面的每一面小一点、再错开几毫秒，加起来还是有力，但是不会破 */
  press(i){i=Math.max(0,Math.min(9,i|0));if(this._no('p'+i,.06))return;this._wake(.6);const T=this.t,P=this.pn=this.pn.filter(a=>T-a<.1),m=P.length,q=1/Math.sqrt(1+.6*m),t=T+Math.min(.022,m*.0045),R=this._r,G=SSnd.G,p=(i%2?1:-1)*(.1+.035*i),h=this.b.h,u=this._gu(i);P.push(T);
    this.play('gu',{t,i:u.i,r:u.r*R(.99,1.01),g:G.press*q,p,to:h,w:.12});this.play('shui',{t:t+.002,g:G.shui*q*R(.8,1.1),r:R(.9,1.12)*(1+.02*i),p:p*1.4,to:h,w:.06});this.play('dian',{t:t+R(.004,.03),g:G.dian0*q*R(.6,1),r:R(.9,1.2),p,to:h,D:[R(.03,.09),.03]})}
  lift(i){i=Math.max(0,Math.min(9,i|0));if(this._no('l'+i,.06))return;const t=this.t,G=SSnd.G,u=this._gu(i),p=(i%2?1:-1)*(.1+.035*i),h=this.b.h;this.play('gu',{t,i:u.i,r:u.r*.88,g:G.lift,f:330,D:[.09,.06],p,to:h,w:.1});this.play('xia',{t,g:G.xia,r:this._r(.94,1.06)*(1.12-.025*i),p,to:h,w:.1})}
  no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
  big(){if(this._no('big',.12))return;this._wake(.6);const t=this.t,G=SSnd.G;this.play('da',{t,g:G.big,to:this.b.h,w:.25});this.play('shui',{t:t+.002,g:G.shui*.7,r:.82,to:this.b.h,w:.08})}
  /* 铁链"锵"地拉紧，底下两支长号角一起吼起来。drive 同一刻就开始叫也没关系：第一声鼓会等号角吹完（0.6 秒）才下来 */
  lock(){if(this._no('lk',.4))return;this._wake(.6);const t=this.t,G=SSnd.G,h=SSnd.HIT.lock-.01;this.lk=t+.6;this.play('lian',{t,g:G.lock,to:this.b.h,w:.16});this.play('gu',{t:t+h,i:1,r:.86,g:G.lock*.6,to:this.b.h,w:.15});for(const[r,p]of[[.5,-.35],[.5045,.35]])this.play('hl',{t:t+.06,g:G.hao,r,p,D:[.62,.3],w:.25})}
  /* ---------- 风暴：每一格告诉我现在多紧张，其他自己来，只看 x 和已经过了多久（x 顶到 1 之后还会一直往上收紧，F.y）。跟几个人、劈谁、还剩多久都没有关系。
     四分之一秒没叫，大小自己掉到零（先排好的，不靠计时器） ---------- */
  _fz(t){const z=this.fz;if(z&&!z.some(v=>v.x))return z;if(z)for(const v of z)v.stop(.05);this.fz=null;if(t<(this.fx||0))return null;this.fx=t+.15;if(!this._rd('feng','xiao','long'))return null;const c=this.c,b=this.b,w=this._sub('f',700,.12,b.k);
    return this.fz=[['feng',w.g],['xiao',b.k],['long',b.k]].map(([k,to])=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,Math.random()*(s.buffer.duration-.1));const v=this._go([s],[s,g],1e9,k);v.f=g;v.s=s;v.S=1;return v})}
  _fl(F,t){const z=this._fz(t),x=F.x,y=F.y,G=SSnd.G;if(!z)return;const w=this.b.S.f;w.l.frequency.setTargetAtTime(420*Math.pow(22,x)*(1+.4*y),t,.12);
    [[G.feng*(.2+.8*Math.pow(x,1.2))*(1+.15*y),.8+.5*x+.12*y],[G.xiao*Math.pow(x,1.2)*(1+.5*y),.82+.62*x+.16*y],[G.long*(.45+.55*x)*(1+.15*y),.85+.35*x]].forEach(([g,r],i)=>{const v=z[i],p=v.f.gain;p.cancelScheduledValues(t);p.setTargetAtTime(g,t,.08);p.setTargetAtTime(0,t+.25,.06);v.s.playbackRate.setTargetAtTime(r,t,.1);v.s.stop(t+1)})}
  drive(x,n){if(!this._ok())return;const c=this.c,t=c.currentTime,R=this._r;if(t<(this.rq||0))return;x=this._k(x);let F=this.F;if(!x){this.F=null;if(F)this._cut(.2);return}
    if(!F||t-F.l>.6)F=this.F={x:0,y:0,a:0,l:t,u:0,nt:Math.max(t+.02,this.lk||0),hb:0,n:0,k:R(.97,1.03),w:R(0,6)};const dt=Math.min(.1,Math.max(0,t-F.l));F.l=t;F.x+=(x-F.x)*(1-Math.exp(-dt/.16));if(x>.96)F.a+=dt;F.y=1-Math.exp(-F.a/1.8);this.sm=performance.now();this._wake(.8);
    if(t>F.u){F.u=t+.06;this._fl(F,t)}
    if(F.x>.5&&t>F.hb){const e=(F.x-.5)*2;F.hb=t+60/(84+66*e+16*F.y);if(t-(this.hx||-9)>1.2)this._hb(SSnd.G.heart*(.55+.5*e),e,1)}  // 过一半心跳进来，越跳越快。game 自己在叫 heart 的时候就不抢
    if(F.nt<t-.03)F.nt=t+.012;  // 刚才卡了一下：漏掉的就算了，不补、不堆
    while(F.nt<t+.1)this._beat(F)}
  /* 两面大鼓对打，隔的时间从一秒一路缩到十六分之一秒：先是你一下我一下，再是你两下我两下，最后连成一片滚鼓。越急每一下收得越短，所以不会糊；轻重像人打的，一浪一浪。越急两面鼓靠得越近 */
  _beat(F){const e=F.x,Y=F.y,R=this._r,G=SSnd.G,i=F.n++,I=Math.pow(.06,e)*F.k,ro=this._sm(.55,.9,e),u=this._sub('u',4200,.16,this.b.k).g,t=Math.max(this.c.currentTime,F.nt+R(-.05,.05)*I*ro),two=I>.15&&I<.5,L=two?i>>1&1:i&1,ac=two?i&1?.76:1:i%4?i%2?.84:.92:1;F.w+=I*5.4;
    const v=(.6+.4*e)*(1+.2*Y)*(1-ro*(.2+.16*Math.sin(F.w)))*ac*R(.92,1.06),D=[Math.max(.06,I*.95),.055+.12*(1-e)],p=(L?1:-1)*(.5-.26*e),s=(k,o)=>{this.play(k,Object.assign({t,p,D,to:u},o)).S=1};
    s('gu',{i:L*3+this._nx('d'+L,3),r:(L?.94:1.02)*(1+.07*e+.07*Y)*R(.985,1.015),g:G.gu*v*(L?.96:1.05),f:1100+6000*v*(.35+.65*e)});if(e>.4)s('zg',{r:(L?.98:.8)*(1+.08*Y)*R(.97,1.03),g:G.zg*v*this._sm(.4,.8,e),D:[.05,.035]});
    F.nt+=two&&!(i&1)?I*.78:two?I*1.22:I}
  _hb(g,ten,S){const t=this.t,d=.27-.11*ten;this.play('lub',{t,g,r:.95+.1*ten}).S=S;this.play('lub',{t:t+d,g:g*.68,r:1.22+.12*ten}).S=S;if(S)this._dk('k',.7,.05,.08)}
  heart(lv,ten){if(this._no('hb',.2))return;this.hx=this.t;this._hb(SSnd.G.heart*2.19*(.3+.7*(lv==null?.6:this._k(lv))),this._k(ten))}
  /* 风暴收掉：风、隆隆声、鼓、心跳 */
  _cut(d){this.fz=null;for(const v of[...this.V])if(v.S)v.stop(d)}
  /* 一道电弧。十六份、每份都不一样，快慢、长短、亮暗再随机，偶尔两份叠着跑 */
  arc(v,p){if(this._no('ar',.035))return;v=this._k(v==null?.6:v);p=this._p(p);const R=this._r,t=this.t,h=this.b.h,g=SSnd.G.arc*(.3+.7*Math.pow(v,1.15))*R(.8,1.08),r=R(.8,1.22)*(1.1-.16*v);this.play('dian',{t,g,r,f:4200+12000*v,p:p*.8,D:[R(.03,.1)+.16*v*R(.4,1),R(.012,.04)],to:h,w:.05+.06*v});
    if(v>.35&&Math.random()<.45)this.play('dian',{t:t+R(.012,.07),g:g*R(.35,.7),r:r*R(.7,1.3),p:this._p(p*.8+R(-.25,.25)),D:[R(.02,.1),.02],to:h})}
  /* 云里面亮一下，跟着一声闷雷，滚过去 */
  flash(v,p){if(this._no('fl',.3))return;v=this._k(v==null?.6:v);p=this._p(p);const R=this._r,a=p*.8;this.play('men',{g:SSnd.G.men*(.3+.7*v)*R(.88,1.06),r:R(.85,1.15)*(1.08-.14*v),f:380+900*v,p:[a,Math.max(-.9,Math.min(.9,-a*.6+R(-.4,.4))),1.6],to:this.b.k,w:.22}).S=1}
  /* 有人想跑：整个风暴往里一吸 */
  run(){if(this._no('ru',.3))return;const t=this.t,g=this.b.k.gain;this.F=null;this.rq=t+.6;g.cancelScheduledValues(t);g.setTargetAtTime(0,t+.03,.04);this.play('chou',{t,g:SSnd.G.run,to:this.b.h})}
  /* ---------- 静：六十毫秒之内什么都没有，连回音。只剩很轻很低的一下心跳、一点点空气。这时候叫什么都不出声 ---------- */
  hush(){this.F=null;this.fz=null;this.qt=true;if(!this.live()){this.qs=this.c?this.c.currentTime:0;return}const t=this.t,b=this.b,F=(p,q=.006)=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,q)};this.qs=t;F(this.gt.gain,.007);for(const k of'dwhker')F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.shut=true;b.x=1;for(const v of[...this.V])v.stop(.05);this._bus();
    const q=this.xm;this.play('lub',{t:t+.2,g:SSnd.G.still,r:.7,f:420,to:q});this.play('feng',{t:t+.12,g:SSnd.G.air,f:500,D:[.7,.2],to:q})}
  /* 静到一半这一局作废了（来电话、第六根手指）：马上解除"叫什么都不出声"，风和雨半秒左右慢慢回来。没有在静的时候叫它，什么都不做 */
  wake(){if(!this.qt)return;this.qt=false;if(!this.c)return;this._gate(.7);for(const v of[...this.V])v.stop(.1);this._wake(.17)}
  /* ---------- 天雷。v 1 普通，2 最后一道 ---------- */
  strike(v){this.qt=false;this.F=null;if(!this.live()||this._gap('st',.15))return;this._gate();this._cut(.04);const t=this.t,G=SSnd.G,big=v>1,b=this.b,k=b.k.gain,z=b.r.gain;this._open();k.cancelScheduledValues(t);k.setTargetAtTime(1,t+.3,.05);z.cancelScheduledValues(t);z.setValueAtTime(1,t);this.rq=t+.2;
    this.play('pi',{t,g:G.strike*(big?.92:1),to:b.e,w:.05});this.play('gun',{t,g:G.gun*(big?1.15:1),r:big?.93:1,to:b.r,w:.14});
    if(big){this.play('pi',{t:t+.001,g:G.strike*.45,r:.72,to:b.e,D:[.3,.08]});this.play('zhen',{t,g:G.strike*.3,r:.8,to:b.e,D:[.2,.06]})}
    this._again('pi','gun','dian','zha');this._wake(1.2,3)}
  /* 电在玻璃上炸开，往四边窜 */
  spread(){if(this._no('sp',.12))return;this.play('zha',{g:SSnd.G.spread,r:this._r(.95,1.06),to:this.b.h,w:.06})}
  burn(){if(this._no('bu',.2))return;this.play('tan',{g:SSnd.G.burn,r:this._r(.94,1.06),to:this.b.h,w:.05})}
  stamp(){if(this._no('sm',.08))return;const t=this.t;this.play('yin',{t,g:SSnd.G.stamp,to:this.b.h,w:.12});this._dk('r',.3,.2,.16)}
  /* 几只铜磬轻轻一起响 */
  safe(){if(this._no('sf',.2))return;const t=this.t,g=SSnd.G.safe,R=this._r;[[0,440,1,-.4],[.035,587.33,.85,.35],[.08,739.99,.6,-.1],[.13,880,.45,.5]].forEach(([d,f,a,p],j)=>this.play('qing',{t:t+d+R(0,.01),i:j&1,g:g*a,r:f/440*R(.998,1.002),p,D:[.7,.35],to:this.b.h,w:.2}));this._dk('r',.5,.6,.4,.06)}
  /* 又少了一个，剩 k 个人：一声中等的大锣，人越少越低；风又起来 */
  next(k){if(this._no('nx',.3))return;const t=this.t,G=SSnd.G.next;k=Math.max(2,Math.min(9,k|0||2));this.play('luo',{t,g:G,r:1.08+.028*k,D:[.9,.4],w:.2});this.play('gu',{t,i:3,g:G*.9,r:.95,to:this.b.h,w:.15});this.play('xia',{t:t+.25,g:G*.5,r:.62,w:.2})}
  /* ---------- 剩下最后一个。风一收，滚雷退走，云开了，大锣、大鼓、长号角一起上，一小段往上走的号角，收在最亮的地方 ---------- */
  win(){if(this._no('wi',2))return;this._wake(1.4);const t=this.t,G=SSnd.G.win,z=this.b.r.gain;z.cancelScheduledValues(t);z.setTargetAtTime(.12,t,.3);const R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+R(0,.002),g:G*g,r:r||1,w:.18},o));v.W=1;return v},hit=(d,g)=>{s(d,'zhen',g);s(d,'cha',g*.42,1,{D:[.35,.22]})},L=(d,n,g,T)=>s(d,'hl',g,Math.pow(2,n/12),{D:[T,.1],w:.25}),H=(d,n,g,T)=>s(d,'hh',g,Math.pow(2,n/12),{D:[T,.07],w:.25});
    for(const v of this.V)if(v.W)v.stop(.15);const O=1,b=1.9,q=.19,e=b+8*q;s(.05,'cha',.3,.8,{o:.02});for(let j=0;j<12;j++)s(O-.74+j*.06,'zg',.06+.05*j,.94+.01*j,{p:j&1?.3:-.3});
    hit(O,1.3);s(O,'luo',.62,.86);L(O,0,.34,.95);L(O,7,.3,.95);H(O,0,.26,.85);H(O,-5,.22,.85);
    for(const[i,n,T]of[[0,-5,.14],[1,0,.14],[2,2,.34],[4,4,.14],[5,7,.14],[6,9,.34]]){H(b+i*q,n,.4,T);H(b+i*q,n-12,.2,T)}for(const[i,n,T]of[[0,7,.32],[2,0,.32],[4,-5,.32],[6,7,.32]])L(b+i*q,n,.26,T);
    for(const[i,g]of[[0,.7],[1,.45],[2,.85],[4,.7],[5,.5],[6,.85],[7,.5],[7.5,.65]]){s(b+i*q,'gu',.6*g,1,{i:i&1?3:0,D:[.18,.08]});s(b+i*q,'zg',.4*g,1.1,{D:[.1,.05]})}
    hit(e,1.2);s(e,'luo',.5,1.05);H(e,12,.3,1);H(e,7,.3,1);H(e,4,.26,1);L(e,0,.32,1.05);L(e,7,.26,1.05);s(e+.02,'qing',.3,1.3348)}
  /* ---------- 小东西 ---------- */
  /* 金币落在鼓皮上：六个音高随机挑，每一枚再偏一点点 */
  coin(v,p){if(this._no('jb',.03))return;v=this._k(v==null?.6:v);const R=this._r;this.play('jb',{g:SSnd.G.coin*(.35+.65*v)*R(.88,1.05),r:R(.97,1.03)*(1.06-.1*v),p:this._p(p)*.8,D:[.09+.16*v,.05],to:this.b.h,w:.08})}
  scroll(){if(this._no('sc',.15))return;const t=this.t,G=SSnd.G.scroll;this.play('zhi',{t,g:G,w:.08});this.play('qing',{t:t+.42,g:G*.34,r:1.5,D:[.6,.3],w:.2})}
  flip(){if(this._no('fp',.08))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04)});this.play('zg',{t,g:G*.3,r:1.6,D:[.03,.02]})}
  swish(){if(this._no('si',.05))return;this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 工具箱。都是一个个取样算，不靠浏览器的发声零件，每台手机出来的都一样 ---------- */
  static kit(seed,SR=48000){const{min,max,pow,exp,sin,cos,abs,sqrt,round,log,tanh}=Math;
    let s=(seed||Math.random()*4e9)|0||1;
    const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
    buf=(sec,ch=1)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*SR))),
    /* 几个点连成一条圆滑的走势 */
    seg=p=>t=>{if(t<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(t<p[i][0]){const a=p[i-1],b=p[i],k=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*k*k*(3-2*k)}return p[p.length-1][1]},
    /* 首尾相接的随机起伏：x 从 0 到 1 刚好一圈，拿来做不断的循环 */
    wob=(h0,h1,k)=>{const a=Array.from({length:k},()=>[round(U(h0,h1)),U(0,6.283),U(.5,1)/sqrt(k*.5)]);return x=>{let y=0;for(const h of a)y+=h[2]*cos(6.28318*h[0]*x+h[1]);return y}},
    /* 会动的滤波器：低通、带通、高通 */
    flt=()=>{let a=0,b=0,k=1,g1=0,g2=0,g3=0;return{set(f,q){const g=Math.tan(Math.PI*min(.45,f/SR));k=1/q;g1=1/(1+g*(g+k));g2=g*g1;g3=g*g2},
      bp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return k*p},lp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return l},hp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return x-k*p-l}}},
    /* 敲响一个分音：g 多大、T 几秒衰减到听不见、gl 一开始音高偏多少 */
    mode=(d,t,f,g,T,o={})=>{const i0=t*SR|0,n=min(d[0].length-i0,T*1.15*SR|0),r=exp(-6.9/(T*SR)),at=(o.a||.0004)*SR,p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let x=o.c?0:1,y=o.c?1:0,c=0,q=0;if(f>SR*.45)return;
      for(let i=0;i<n;i++){if((i&63)===0){const w=6.28318*f*(1+(o.gl?o.gl*exp(-i/SR/(o.gt||.05)):0))/SR;c=cos(w)*r;q=sin(w)*r}const z=c*x-q*y;y=q*x+c*y;x=z;const v=i<at?y*i/at:y;A[i0+i]+=v*gl;if(B)B[i0+i]+=v*gr}},
    /* 一次敲响好几个分音：r 高低，w 每个随机偏多少，g 多大 */
    ms=(d,t,r,w,g,L,o)=>{for(const[f,a,T]of L)mode(d,t,f*r*U(1-w,1+w),a*g,T,o)},
    /* 一口噪声：从 f 扫到 f1；音量已经按频宽补过，g 就是听起来多大 */
    burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
      for(let i=0;i<n;i++){if((i&31)===0){const h=f*pow(f1/f,min(1,i/n*1.5));F.set(h,q);cm=.62*sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一道冲击波：气压一瞬间冲到顶，掉过头再回来。T 冲多久：电火花只有十万分之几秒，所以尖；天雷好几毫秒，所以沉 */
    nw=(d,t,T,g,o={})=>{const i0=t*SR|0,q=1/(T*SR),n=min(d[0].length-i0,(10/q+3)|0),p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1;const r=exp(-q);for(let i=0;i<n;i++){const y=(1-i*q)*e*(i?1:.6);e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一圈一圈放的气流：B 是几个频段 [赫兹, 多窄, 多大, 起伏几次到几次, 起伏多深, 音高飘多少] */
    lop=function*(d,B){for(const c of d){const n=c.length,x=new Float32Array(n);for(let i=0;i<n;i++){x[i]=rn();if((i&65535)===65535)yield}
      for(const[f,q,g,h0,h1,dp,fw]of B){const F=flt(),w=wob(h0,h1,h0>9?12:4),w2=wob(1,7,4),cm=sqrt(q/f)*7*sqrt(SR/16e3),pre=min(n,SR*max(.05,3*q/f)*4|0)&~63;F.set(f,q);let e=1;for(let j=-pre;j<n;j++){const i=j<0?j+n:j;if((j&63)===0){e=exp(dp*w(i/n))*g*cm;if(fw)F.set(f*exp(fw*w2(i/n)),q);if((j&8191)===0)yield}const y=F.bp(x[i])*e;if(j>=0)c[j]+=y}}}},
    /* 一面鼓皮：圆皮的共振不成倍数；敲在哪里（x0：0 正中，1 鼓边）决定哪几个响得多；一槌下去皮绷紧，所以先高后低。hd 鼓槌多硬。再加鼓腔和鼓槌碰皮那一下 */
    J=(m,x)=>{let y=0;for(let i=0;i<24;i++){const a=(i+.5)/24*3.14159;y+=cos(m*a-x*sin(a))}return y/24},
    ZR=[[0,2.405],[1,3.832],[2,5.136],[0,5.52],[3,6.38],[1,7.016],[4,7.588],[2,8.417],[0,8.654],[5,8.771],[3,9.761],[6,9.936],[1,10.173],[4,11.065],[2,11.62],[0,11.792],[5,12.339],[3,13.015],[1,13.324],[6,13.589]],
    skin=function*(d,t,f,x0,g,T,hd,o={}){const p=o.p||0,bd=o.b==null?1:o.b,Y=T*SR>48e3?2:4;let y=0;for(const[m,z]of ZR){if(++y%Y===0)yield;const F=f*z/2.405*U(.992,1.008),a=J(m,z*x0)/abs(J(m+1,z))*(m?.85/(1+.18*m):.5)*pow(2.405/z,.38)*exp(-F*F/hd/hd);if(abs(a)>.003)mode(d,t,F,g*a,T*(m?1:.86)/(1+pow(F/260,1.3)),{gl:.3*exp(-F/260)+.05,gt:.036,a:.0013,p})}
      yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}  // 再往上密密麻麻一片，又短又轻：这才是"皮"的声音
      yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
      burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
    /* 铜管：嘴唇抖出来的尖齿，越用力高音越多；m 个人一起吹，起头不整齐 */
    brass=function*(T,f,m,br){const d=buf(T,2);for(let v=0;v<m;v++){const F=flt(),H=flt(),P=flt(),t0=v*U(.004,.014),w=wob(12,17,2),w2=wob(2,7,4),df=1+U(-.004,.004),p=m>1?(v/(m-1)*1.1-.55):0,n=d[0].length,i0=t0*SR|0;let ph=U(0,1),e=0,st=0;H.set(1050,1.1);
        for(let i=0;i+i0<n;i++){if((i&4095)===4095)yield;if((i&31)===0){const t=i/SR,x=i/n;e=min(1,t/.045)*(.82+.18*exp(-t/.12)+.1*min(1,t/1.2))*min(1,(T-t0-t)/.25);const c=f*(1.6+br*pow(e,1.6)*(1+.5*exp(-t/.09)));F.set(c,.7);P.set(c*1.6,.6);st=f*df*(1-.045*exp(-t/.022)+.0035*w(x)*min(1,t/.6)+.002*w2(x))/SR}
          ph+=st;if(ph>=1)ph-=1;let y=2*ph-1;if(ph<st){const a=ph/st;y-=a+a-a*a-1}else if(ph>1-st){const a=(ph-1)/st;y-=a*a+a+a+1}y=P.lp(F.lp(y+rn()*.05));y=(y+H.bp(y)*.9)*e;d[0][i0+i]+=y*min(1,1-p);d[1][i0+i]+=y*min(1,1+p)}yield}
      return d},
    /* 一颗电火花：十万分之几秒的冲击波，加上空气被烧着那一两毫秒 */
    spk=(d,t,f,g,p=0)=>{nw(d,t,1/(6.2832*f),g,{p});burst(d,t,U(.0006,.0026),f*U(.7,1.5),f*U(.5,1),.8,g*.8,{a:.00005,p})},
    /* 一道电弧：先一颗最亮的，后面空气还热着，电沿着老路一次次再冲过去，每冲一次空气就"嘶"地烧几毫秒，连起来就是撕裂声。隔多久、多大、多尖每一下都不一样，中间会断、断了又接上。
       T 多长、f 底色多高、m 平均隔多久、w 大小怎么走（0 越来越弱，1 越拉越紧然后突然断掉）、b 身子多厚、z 多容易断 */
    arcs=(d,t,T,{f,m,w=0,b=.5,z=.04,g=1,p=0})=>{let u=0,a=1,F=f;nw(d,t,1/(6.2832*f),g*2.4,{p});nw(d,t+U(.0002,.0008),.6/(6.2832*f),-g*.9,{p});burst(d,t,.006,f*1.1,f*.7,.6,2*g,{a:.00005,p});burst(d,t,.013,f*.2,f*.13,.8,b*g,{a:.0002,p});
      while(u<T){m=max(.0006,min(.0085,m*exp(U(-.45,.45))));u+=.0003-log(U(.02,1))*m;if(U(0,1)<z){u+=U(.007,.034);a=U(.5,1.1)}if(U(0,1)<.12)F=f*U(.55,1.7);const x=u/T;if(x>=1)break;const A=g*a*(w?.35+.65*pow(x,1.3):pow(1-x,.8))*(.22+.78*pow(U(0,1),1.6));
        nw(d,t+u,1/(6.2832*F*U(.7,1.4)),A*.85,{p});burst(d,t+u,U(.0018,.0078),F*U(.55,1.5),F*U(.45,1.1),.65,A*.62,{a:.00008,p})}},
    /* 一道雷怎么来的：闪电是一条弯来弯去的通道，每一小段都炸出一道冲击波。往远处走的地方，一个个排着队到，就是"隆隆"；横着走的地方，一大片差不多同时到，就是一浪。
       一浪里面又是一团一团的（通道一折一折），所以是"咕隆隆隆"，不是一片"沙"。越远到得越晚，冲击波越拉越长。
       D 几秒、W 每一浪 [第几秒, 多久, 多大, 起来多快]、tau 多快变小、T0 T1 冲击波从多短到多长、pan 左右怎么走、sub 最低那层、bed 平时那层、kra 浪头上有几声"喀喇" */
    bolt=function*(d,t0,D,{W=[],g=1,tau=1.2,T0=.0002,T1=.0007,pan=()=>0,sub=.8,bed=.3,m=.0024,kra=1}){let n=0;const hit=(t,a,w)=>{if(t>=D)return;a*=min(1,(D-t)/D*3.3);const T=(T0+(T1-T0)*min(1,1.2*t/D))*pow(3.4,U(-.6,.6)),p=max(-.95,min(.95,pan(t)+U(-w,w)));a*=g*exp(-t/tau);nw(d,t0+t,T,U(0,1)<.3?-a:a,{p});if(U(0,1)<.1)nw(d,t0+t,T*U(4,8),a*sub,{p:p*.4})};
      for(let t=0;t<D;t-=log(U(.01,1))*m){hit(t,bed*pow(U(.1,1),1.5),.4);if(++n%80===0)yield}
      for(const[t1,L,a,at=.12]of W){for(let u=0;u<L;){const x=u/L,A=a*(x<at?.3+.7*x/at:pow(1-(x-at)/(1-at),.9))*U(.45,1.1),l=U(.035,.085),w=U(.1,.3);for(let i=0,N=l*2200|0;i<N;i++){const y=pow(U(0,1),1.5);hit(t1+u+l*1.5*y,A*(1-.7*y)*pow(U(.1,1),1.2),w);if(++n%80===0)yield}u+=l*U(.8,1.7)}
        for(let i=0;i<kra*exp(-t1/1.1)*(2+L*6);i++){const x=i?pow(U(0,1),1.5)*.7:at*.6,u=t1+L*x,c=5+U(0,6)|0;for(let j=0;j<c;j++)hit(u+U(0,.007)*j/c,a*1.3*(1-.7*x)*(1-.6*j/c),.12)}yield}},
    /* 空气把高音慢慢吃掉：低通从 f0 一路降到 f1（q 秒掉一截）。再压一压（k 越大压得越多），冒尖的几下才不会占掉整段的力气 */
    far=function*(d,D,f0,f1,q,k){let M=1e-9;const n=min(d[0].length,D*SR|0);for(const c of d){const F=flt();for(let i=0;i<n;i++){if((i&63)===0)F.set(f1+(f0-f1)*exp(-i/SR/q),.6);const v=c[i]=F.lp(c[i]);if(v>M)M=v;else if(-v>M)M=-v;if((i&16383)===16383)yield}yield}
      k/=M;for(const c of d){for(let i=0;i<n;i++)c[i]=tanh(c[i]*k);yield}},
    /* 收尾：从第 a 个到第 b 个弄成一样大（最高 p），最后 f 个慢慢收干净。q：压厚一点，尖的不变、身子变大，小喇叭才听得到。这几步也是一口一口来 */
    lvl=function*(d,a,b,f,p=.95,q=0){const Q=q?p/tanh(p*q):0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++){const v=c[i]<0?-c[i]:c[i];if(v>m&&i<b-f)m=v;if((i&32767)===32767)yield}m=p/m;for(const c of d)for(let i=a;i<b;i++){const w=c[i]*m,v=q?tanh(w*q)*Q:w;c[i]=i<b-f?v:max(-p,min(p,v))*(b-1-i)/f;if((i&32767)===32767)yield}return d},
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 并排的几个版本：每个都弄成一样大，尾巴各自收干净 */
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
    /* 多算的尾巴叠回开头：头尾自己接上，一圈一圈放听不出接缝 */
    wrap=function*(d,sec){const n=round(sec*SR),o=[];for(const c of d){for(let i=n;i<c.length;i++)c[i-n]+=c[i];yield;o.push(c.slice(0,n));yield}return o};
    return{SR,rn,U,buf,seg,wob,flt,mode,ms,burst,nw,lop,skin,brass,spk,arcs,bolt,far,wrap,norm,end,cut}}
  /* ---------- 每一样东西的声音怎么算。yield 是让画面喘口气：每次只算几毫秒 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh}=Math;return{
    /* 云海上空的回音：没有墙，声音慢慢散进云里，又长又暗；远处的云壁弹回来几下 */
    *ir(k){const sr=k.SR,T=1.9,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*1900/sr),p=1-exp(-6.28*220/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*3.8)+a*.8*exp(-t*3.1)+(x-b)*.3*exp(-t*12))*(1-exp(-t/.06))*.5;if((i&16383)===0)yield}
        for(const[t,g,f]of h?[[.019,.5,.8],[.047,.4,.5],[.112,.42,.35],[.237,.4,.24],[.421,.34,.18],[.66,.2,.14]]:[[.0165,.5,.8],[.053,.4,.5],[.101,.42,.35],[.251,.4,.24],[.397,.34,.18],[.69,.2,.14]]){const i0=t*sr|0,m=sr*.0016/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.3|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 云海上低低的风，一阵一阵 */
    *yun(k){const d=k.buf(7.3,2);yield*k.lop(d,[[88,.7,.95,1,6,.8,.2],[190,.7,.8,1,7,.9,.25],[430,.8,.4,1,8,1,.3],[980,.9,.13,1,9,1.1,.3],[2600,.8,.03,2,12,1.2,.2]]);return yield*k.norm(d)},
    /* 细细的雨：几千滴，每一滴都是自己的一下，远的多、近的少；底下一层很薄的"沙" */
    *yu(k){const D=5.9,d=k.buf(D+.1,2),U=k.U;for(let i=0;i<5200;i++){const g=min(1,.05*pow(U(.002,1),-.5)),f=U(1500,7800)*(1-.35*g),T=U(.002,.007)*(1+g);k.mode(d,U(0,D),f,g,T,{a:.0002,p:U(-.9,.9),c:i&1});if(i%150===149)yield}const e=yield*k.wrap(yield*k.norm(d,.8),D);yield*k.lop(e,[[3300,.6,.045,2,9,.5,.1],[6200,.7,.04,2,11,.5,.1]]);return yield*k.norm(e)},
    /* 很远很远的雷：二十六秒里滚三次，每次都不一样 */
    *yuan(k){const D=26,d=k.buf(D+5,2),U=k.U;for(const[t,L,p,g]of[[1.4,4.6,-.6,1],[10.8,3.6,.55,.6],[18.3,5.2,.1,.85]]){const e=k.buf(L+.2,2),s=p>0?-1:1;yield*k.bolt(e,0,L-.3,{W:[[U(.1,.4),.7,1,.3],[U(.9,1.4),.9,1,.3],[U(2,2.4),.8,.9,.3],[U(2.9,3.4),.9,.9,.3]],tau:L*.42,T0:.0011,T1:.0019,pan:k.seg([[0,p],[L*.5,p+s*.5],[L,p+s*.2]]),m:.006,kra:0});yield*k.far(e,L+.2,420,190,1.1,2);
        const n=e[0].length,i0=t*k.SR|0;for(let h=0;h<2;h++)for(let i=0;i<n;i++)d[h][i0+i]+=e[h][i]*g*min(1,i/(k.SR*.5))*min(1,(n-i)/(k.SR*1.2));yield}return yield*k.norm(yield*k.wrap(d,D))},
    /* 大鼓：三种大小，每种三槌，落点、鼓槌软硬都不一样 */
    *gu(k){const L=SSnd.SL.gu,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){const b=s/3|0,j=s%3;yield*k.skin(d,s*L[1],[58,88,132][b]*[1,.985,1.012][j],[.14,.26,.2][j],1,[1.25,1.05,.85][b],[620,760,900][b]*[1,1.2,.9][j]);yield}return yield*k.cut(d,L,.15,1.9)},
    /* 小鼓：紧一点 */
    *zg(k){const L=SSnd.SL.zg,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){yield*k.skin(d,s*L[1],[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]);yield}return yield*k.cut(d,L,.04)},
    /* 首页那面：全场最低最大，四十三赫兹的皮，三秒才散 */
    *da(k){const d=k.buf(3.6,2),U=k.U;yield*k.skin(d,0,43,.12,1,3.6,520,{b:1.2});yield;yield*k.skin(d,.002,57,.22,.5,2.6,600,{p:.3,b:.8});yield;const n=2.4*k.SR|0;let ph=0;for(let i=0;i<n;i++){if((i&8191)===8191)yield;const t=i/k.SR;ph+=6.28318*(41+46*exp(-t/.05))/k.SR;const y=tanh(sin(ph)*1.8)*exp(-t/.5)*min(1,t/.003)*.5;d[0][i]+=y;d[1][i]+=y}yield;for(const f of[71,109,163])k.mode(d,.01,f*U(.98,1.02),.24,2.6,{a:.02,p:U(-.4,.4)});return yield*k.end(d,.8,1.7)},
    /* 一排七面鼓一起擂下去：每个人差几毫秒 */
    *zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
      const n=.6*k.SR|0;let ph=0;for(let i=0;i<n;i++){if((i&8191)===8191)yield;const t=i/k.SR;ph+=6.28318*(44+62*exp(-t/.04))/k.SR;const y=tanh(sin(ph)*2.4)*exp(-t/.12)*min(1,t/.002)*.36;d[0][i]+=y;d[1][i]+=y}return yield*k.end(d,.2)},
    /* 鼓皮上的雨水被震起来："嗒"一小片，水珠飞起来，再一颗颗掉回鼓皮上；鼓边顶到玻璃轻轻一下 */
    *shui(k){const L=SSnd.SL.shui,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.burst(d,t,.012,2600,1700,.7,.9,{a:.0004});k.burst(d,t+.001,.05,3800,5200,.8,.35,{a:.004});for(const[f,g]of[[430,.5],[710,.4],[1180,.22]])k.mode(d,t,f*U(.96,1.04),g,.035,{a:.0006});
        for(let i=0;i<26;i++){const u=.004+.05*pow(U(0,1),1.6),f=U(2200,6800);k.burst(d,t+u,U(.0015,.005),f,f*.8,1.2,U(.08,.4),{a:.0002,p:U(-.7,.7)})}yield;
        for(let i=0;i<24;i++){const x=U(0,1),u=.07+.34*pow(x,1.2),f=U(900,3000),g=U(.06,.32)*(1-.6*x),p=U(-.8,.8);k.burst(d,t+u,U(.003,.008),f,f*.7,1.2,g,{a:.0003,p});k.mode(d,t+u,f*U(.45,.7),g*.4,.014,{p,a:.0004})}yield}return yield*k.cut(d,L,.06)},
    /* 电弧：十六道，有的一下就没了，有的撕很久，有的断断续续，有的先咝咝两下才真的跳过去 */
    *dian(k){const L=SSnd.SL.dian,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],K=s%4,f=1900*pow(2.7,U(0,1)),w=U(0,1)<.4?1:0;if(K===0)k.arcs(d,t,U(.025,.055),{f:f*1.15,m:U(.0008,.0018),b:.7,z:.02});
        else if(K===1)k.arcs(d,t,U(.09,.18),{f,m:U(.0012,.0034),w,b:.55,z:.02});else if(K===2){let u=0;for(let i=0,n=2+U(0,2.4)|0;i<n;i++){k.arcs(d,t+u,U(.018,.065),{f:f*U(.75,1.35),m:U(.0008,.003),w:U(0,1)<.3?1:0,b:.5,g:i?U(.45,.95):1,z:.04});u+=U(.03,.09)}}
        else{k.arcs(d,t,U(.007,.016),{f:f*1.4,m:.0012,b:.2,g:.7});k.arcs(d,t+U(.01,.022),U(.12,.22),{f:f*.85,m:U(.0014,.0045),w,b:.6,z:.06})}for(let i=t*k.SR|0,e=(t+L[1])*k.SR|0;i<e;i++)d[0][i]=tanh(d[0][i]*1.7);yield}return yield*k.cut(d,L,.03)},
    /* 天雷正面那一下。0 毫秒：离手指最近的那几米通道，空气被撕开，后面几米一截一截跟着到（声音按距离变小，一点都没有省）；5 到 80 毫秒：像撕一整匹布，先是密密的"嗤"，再一道一道裂开的"啦"；
       15 毫秒起：胸口那一下，几十道又宽又沉的冲击波挤在一起到，所以是"轰"，不是一面鼓；110、260 毫秒：同一条路再冲两次。尖的、闷的、最低的分开压，压在一起会糊 */
    *pi(k){const L=SSnd.SL.pi,SR=k.SR,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const e=k.buf(L[1],2),b=k.buf(L[1],2),lo=k.buf(L[1])[0],n=lo.length,
        crack=(t,g,D)=>{for(let h=0,i=0;h<3.4*D;i++){const r=sqrt(D*D+h*h);k.nw(e,t+(r-D)/340,U(.00009,.0002)*(1+.4*h/D),g*(i?pow(D/r,1.15)*U(.4,1):1.5)*2,{p:U(-.3,.3)*min(1,i*.2)});h+=U(.3,.8)*D/4}k.burst(e,t,.009,7000,3600,.5,1.6*g,{a:.00005})},
        rip=function*(t,T,g){let u=0,i=0;while(u<T*.42){const x=u/T/.42;k.burst(e,t+u,U(.0009,.0022),U(4800,9500)*(1-.25*x),5200,.9,g*min(1,.25+x*4)*U(.25,1),{a:.0001,p:U(-.6,.6)});u+=U(.0002,.0006);if(++i%16===0)yield}
          u=T*.34;while(u<T){const x=(u/T-.34)/.66,f=5200*pow(.3,x),a=g*(1-.45*x)*U(.7,1.1),p=U(-.5,.5);k.nw(e,t+u,U(.00005,.00011)*(1+x),a*1.5,{p});for(let j=0;j<9;j++){const v=-Math.log(U(.05,1))*.0014;k.burst(e,t+u+v,U(.0008,.0026),f*U(.6,1.6),f*.8,.9,a*U(.3,1)*exp(-v/.003),{a:.0001,p:p+U(-.3,.3)})}u+=(.0042+.0045*x)*U(.7,1.35);yield}},
        chest=function*(t,g){for(const[u,T,a]of[[0,.0022,1.3],[.0014,.0010,1.4],[.0042,.0006,1.2],[.0081,.0014,.9],[.0135,.0008,.7]])k.nw(b,t+u,T*U(.9,1.1),a*g,{p:U(-.2,.2)});for(let i=0,u=0;u<.24;i++){k.nw(b,t+u,U(.0002,.00072)*(1+u*4),(i&1?-1:1)*g*1.5*exp(-u/.075)*U(.45,1.1),{p:U(-.45,.45)});u+=U(.0009,.0032)*(1+u*5);if(i%24===23)yield}
          for(const[f,a,T]of[[158,.65,.2],[214,.85,.18],[291,1,.16],[402,1.05,.14],[560,1,.11],[790,.8,.08],[1080,.4,.06]])k.mode(b,t,f*U(.9,1.1),a*g*.62,T*U(.8,1.2),{gl:.45,gt:.012,a:.001,p:U(-.2,.2)});yield;k.burst(b,t,.26,1000,400,.6,2.1*g,{a:.001});yield;k.burst(b,t,.12,1900,900,.6,1.1*g,{a:.001})},
        deep=function*(t,g){let ph=0;for(let i=t*SR|0,j=0,e=min(n,i+.42*SR);i<e;i++,j++){if((j&4095)===4095)yield;const u=j/SR;ph+=6.28318*(42+62*exp(-u/.035))/SR;lo[i]+=tanh(sin(ph)*1.6)*exp(-u/.07)*(1-exp(-u/.006))*g}};
      crack(0,1,4.2);yield;yield*rip(.005,.08,1.1);yield*chest(.015,1);yield*deep(.015,1);yield;for(const[t,g]of[[.11,.55],[.26,.48]]){const u=t+U(-.004,.004);crack(u,g,U(5,7));yield;yield*rip(u+.003,.045,g*.85);yield*chest(u+.004,g*.9);yield*deep(u+.004,g*.6);yield}
      const i0=s*L[1]*SR|0;for(let h=0;h<2;h++){const x=e[h],y=b[h],c=d[h],F=k.flt(),B=k.flt();F.set(15000,.7);B.set(2100,.6);for(let i=0;i<n;i++){c[i0+i]=F.lp(tanh((tanh(x[i]*1.3)*.72+tanh(B.lp(y[i])*1.7)*.8+lo[i]*.3)*1.3));if((i&8191)===8191)yield}yield}}return yield*k.cut(d,L,.12)},
    /* 滚雷：三条，每条是主干加一根岔出去的，一浪一浪往远处滚，左右走。一浪比一浪远：起来得慢一点、拖得长一点、闷一点。
       中间故意憋两口气：.36 到 .6 秒，"就是你"三个字砸下来；1.05 到 1.5 秒，铜磬响。一呼一应，不然这两样会被雷整个盖掉 */
    *gun(k){const L=SSnd.SL.gun,d=k.buf(L[0]*L[1],2),U=k.U,SR=k.SR;for(let s=0;s<L[0];s++){const e=k.buf(L[1],2),q=U(0,1)<.5?-1:1,w=[[.03,.24,.5,.12]],v=[],H=k.seg([[.3,1],[.38,.14],[.54,.14],[.66,1],[.98,1],[1.1,.2],[1.4,.2],[1.62,1]]);let t=.6;while(t<3.5){const g=U(.85,1.1),l=t<1?.44:(.3+.16*t)*U(.8,1.25);w.push([t,l,g,.04+.07*t]);v.push([t+l*U(.4,.7),l*U(.6,.9),g*U(.4,.7),.2]);t=t<1?1.52:t+l*U(.95,1.4)}const pan=k.seg([[0,0],...w.slice(1).map((a,i)=>[a[0]+a[1]*.3,(i&1?-1:1)*q*U(.7,.95)])]);
        yield*k.bolt(e,0,4.1,{W:w,tau:1.35,T0:.00022,T1:.0008,pan});yield*k.bolt(e,.05,4,{W:v,g:.8,tau:1.6,T0:.0004,T1:.0011,pan:t=>pan(t+.35)*.6,kra:.4});yield*k.far(e,L[1],6500,650,.6,3.4);
        const i0=s*L[1]*SR|0,n=e[0].length;for(let h=0;h<2;h++){for(let i=0;i<n;i++){if((i&16383)===16383)yield;const t=i/SR;d[h][i0+i]=e[h][i]*min(1,.35+t*3)*H(t)}yield}}return yield*k.cut(d,L,.9)},
    /* 云里面的闷雷：隔着厚厚的云，只剩低的，软软地起来，滚过去 */
    *men(k){const L=SSnd.SL.men,d=k.buf(L[0]*L[1],2),U=k.U,SR=k.SR;for(let s=0;s<L[0];s++){const e=k.buf(L[1],2),D=U(1.4,1.9);yield*k.bolt(e,0,D,{W:[[.02,U(.35,.55),1,.16],[U(.45,.65),U(.3,.5),U(.6,1),.2],[U(.95,1.2),U(.3,.5),U(.5,1),.25]],tau:.8,T0:.0006,T1:.0011,m:.004,kra:.3});yield*k.far(e,L[1],1500,360,.4,3);const i0=s*L[1]*SR|0;for(let h=0;h<2;h++)for(let i=0;i<e[h].length;i++)d[h][i0+i]=e[h][i]*min(1,i/SR/.05);yield}return yield*k.cut(d,L,.5)},
    /* 风暴里的风：一阵阵扑过来，带着雨 */
    *feng(k){const d=k.buf(6.1,2);yield*k.lop(d,[[130,.7,.9,2,9,.7,.2],[290,.8,.85,2,11,.8,.25],[640,.9,.6,3,13,.9,.3],[1400,.9,.32,3,17,1,.3],[3200,.8,.17,4,22,1,.2],[6800,.8,.1,5,30,.9,.15]]);return yield*k.norm(d)},
    /* 风在云缝里啸：好几股一直往上升，高的淡出、低的接上来，永远升不到顶。每一股走完一圈刚好接到上面那一股，所以没有接缝 */
    *xiao(k){const D=5.3,d=k.buf(D,2),SR=k.SR;for(const c of d){const n=c.length,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=k.rn();yield;const F=k.flt(),w=k.wob(3,14,5),w2=k.wob(2,9,4);let e=0;for(let o=0;o<5;o++)for(let i=0;i<n;i++){if((i&63)===0){const z=o+i/n,f=105*pow(2,z)*(1+.035*w(i/n)),l=(z-2.6)/1.05;F.set(f,9);e=exp(-l*l)*exp(.55*w2(i/n))*sqrt(9/f)*4;if((i&8191)===0)yield}c[i]+=F.bp(x[i])*e}}return yield*k.norm(d)},
    /* 云肚子里一直有的隆隆声 */
    *long(k){const D=7.9,d=k.buf(D+1,2),U=k.U;for(let i=0;i<9;i++){const e=i*D/9+U(0,.5);yield*k.bolt(d,e,U(.7,1),{W:[[.02,U(.4,.6),1,.3],[.4,.4,.6,.3]],g:U(.4,1),tau:.5,T0:.0008,T1:.0016,pan:()=>U(-.6,.6),m:.005,kra:0})}const e=yield*k.wrap(d,D);yield*k.lop(e,[[62,.9,1.3,3,14,.8,.1],[118,.9,1.1,4,18,.9,.1],[230,1,.7,4,22,1,.15],[420,1,.3,5,28,1.1,.2]]);return yield*k.norm(e)},
    /* 心跳的一下：闷，但是 150 到 600 之间有东西，手机的小喇叭才放得出来 */
    *lub(k){const d=k.buf(.36);k.mode(d,0,58,.78,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.62,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,1,.13,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,1.25,.11,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,1.05,.08,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.8,{a:.004});return yield*k.end(d,.03)},
    /* 很粗的铁链：几节环越碰越密，"锵"地拉直，绷着抖几下 */
    *lian(k){const d=k.buf(1.3,2),U=k.U,H=.126,R=[[310,.7,.5],[505,.9,.46],[792,1,.4],[1184,1,.34],[1735,.85,.27],[2480,.65,.2],[3350,.45,.15],[4720,.3,.1]];for(const[t,g,r]of[[0,.35,1.3],[.034,.42,1.12],[.062,.5,1.36],[.085,.6,1.05],[.105,.7,1.22]]){k.ms(d,t,r*U(.95,1.05),.02,g*.3,R.map(a=>[a[0],a[1],a[2]*.22]),{a:.0002,p:U(-.5,.5)});k.burst(d,t,.009,3200,2000,.8,g*.6,{a:.0002})}yield;
      for(const[f,a,T]of R){k.mode(d,H,f*U(.99,1.01),a*.62,T,{a:.0003,gl:.02,gt:.05,p:-.15});k.mode(d,H,f*U(1.006,1.016),a*.4,T*.9,{a:.0003,c:1,p:.2})}yield;k.ms(d,H,1,.02,1,[[92,1,.24],[148,1,.2],[221,.8,.15]],{gl:.3,gt:.02,a:.0008});k.burst(d,H,.016,3400,1900,.6,1.5,{a:.0001});k.burst(d,H,.07,820,420,.7,1,{a:.0005});yield;
      let t=H+.05,g=.34;while(t<H+.34){k.ms(d,t,1+.3*(t-H),.04,g*.4,[[402,.8,.05],[668,.7,.04],[1090,.5,.03],[1760,.3,.02]],{a:.0006,p:U(-.3,.3)});t+=U(.011,.02);g*=.93}return yield*k.end(d,.2)},
    /* 倒吸一口气：越吸越急、越来越尖，0.16 秒猛地断掉 */
    *chou(k){const d=k.buf(.24,2),SR=k.SR,E=.15*SR|0;for(let h=0;h<2;h++){const A=k.flt(),B=k.flt(),C=k.flt();for(let i=0;i<d[h].length;i++){const x=i/E;if((i&31)===0){const y=min(1,x);A.set(420*pow(7,y),1.1);B.set(1500*pow(3.6,y),1.2);C.set(170*pow(2.2,y),1.2)}const r=k.rn(),e=x<1?pow(x,1.8)*.95+.05*min(1,x*20):exp(-(i-E)/SR/.004);d[h][i]=(A.bp(r)*1.6+B.bp(r)*.8+C.bp(r)*2.2)*e}yield}return yield*k.end(d,.01)},
    /* 鼓沉回云里，风跟着往下吸 */
    *xia(k){const d=k.buf(.9,2);k.burst(d,0,.7,900,170,.9,1,{a:.07,p:-.2});k.burst(d,.01,.55,1900,420,1,.4,{a:.06,p:.25});yield;k.burst(d,0,.7,230,75,.9,1,{a:.08});return yield*k.end(d,.2)},
    /* 电在玻璃上炸开：从手指底下几条一起往外跑，跑着跑着分岔，跑到屏幕边就断；玻璃跟着一点点裂 */
    *zha(k){const L=SSnd.SL.zha,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t0=s*L[1],Q=[];for(let i=0;i<6;i++)Q.push([U(0,.006),U(-1,1),U(.2,.3),1]);let n=0;while(Q.length&&n<22){const[u0,dir,E,g]=Q.shift();n++;let u=u0,f=U(4200,9200),m=U(.0014,.004);while(u<E){const x=u/E;k.spk(d,t0+u,f*U(.7,1.4)*(1-.2*x),g*pow(U(.06,1),1.5)*(x<.2?.45+2.75*x:1.1-.5*x),max(-.95,min(.95,dir*x*1.3)));u+=.0003-Math.log(U(.03,1))*m;if(U(0,1)<.035&&Q.length+n<22)Q.push([u,max(-1,min(1,dir+U(-.6,.6))),E*U(.85,1.1),g*.7])}
          k.spk(d,t0+u,f,g*.5,dir*.9);for(let j=0;j<3;j++){const v=U(.01,E),p=max(-.9,min(.9,dir*v/E));k.mode(d,t0+v,U(3900,9600),U(.12,.34),U(.015,.06),{a:.0001,p});k.burst(d,t0+v,.003,U(1500,2600),1100,.9,U(.1,.3),{a:.0001,p})}if(n%2===0)yield}}return yield*k.cut(d,L,.1)},
    /* 鼓皮烧穿："噗"一下，炭火噼噼啪啪，越来越稀，一丝烟 */
    *tan(k){const L=SSnd.SL.tan,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.burst(d,t,.16,520,190,.6,1.4,{a:.006});k.mode(d,t,118,.6,.16,{gl:.6,gt:.02,a:.004});k.burst(d,t,.05,1500,700,.7,.6,{a:.002});yield;let u=.03,n=0;while(u<1.6){const x=u/1.6,g=pow(U(.06,1),1.7)*(1-.55*x),f=U(2600,8200),p=U(-.6,.6);k.nw(d,t+u,U(.00003,.00009),g,{p});k.burst(d,t+u,U(.002,.007),f,f*.75,1,g*1.1,{a:.0001,p});if(U(0,1)<.2)k.mode(d,t+u,U(300,620),g*.6,.03,{gl:.3,gt:.006,p});u+=-Math.log(U(.02,1))*(.012+.075*x);if(++n%14===0)yield}
        k.burst(d,t+.05,1.5,5200,6800,.8,.12,{a:.25});yield;k.burst(d,t+.05,1.2,2600,3300,1,.05,{a:.3});yield}return yield*k.cut(d,L,.3)},
    /* 很重的铜印盖在厚木桌上：木头一整块沉下去，铜闷闷地"当"一下，桌上的东西跳起来一点 */
    *yin(k){const L=SSnd.SL.yin,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.nw(d,t,.0011,1.4);k.nw(d,t+.0012,.0005,.9);k.ms(d,t,1,.015,.8,[[62,.8,.34],[96,1,.3],[150,1.1,.27],[221,1.3,.24],[318,1.35,.2],[455,1.15,.16],[668,.8,.11],[1010,.42,.07]],{gl:.3,gt:.014,a:.0008});k.ms(d,t,1,.02,.5,[[612,.6,.1],[987,.6,.09],[1480,.5,.08],[2210,.34,.06],[3120,.2,.04]],{a:.0003});k.burst(d,t,.02,1900,800,.6,1.5,{a:.0002});k.burst(d,t,.1,620,280,.6,1.5,{a:.0008});yield;
        for(let i=0;i<9;i++){const u=U(.045,.17),p=U(-.7,.7);k.mode(d,t+u,U(900,2600),U(.03,.1),.03,{p});k.burst(d,t+u,.006,U(1400,2800),1300,1,U(.04,.12),{p})}}return yield*k.cut(d,L,.15,3)},
    /* 铜磬：碗一样的厚铜，木槌裹着布轻轻碰。每个音都是很近的两个，所以会慢慢晃 */
    *qing(k){const L=SSnd.SL.qing,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];for(const[x,g,T]of[[1,1,2.6],[2.74,.5,1.8],[5.12,.24,1.1],[8.05,.1,.6],[11.4,.04,.32]]){const y=440*x*U(.996,1.004);k.mode(d,t,y,g*.6,T,{a:.004,p:-.25});k.mode(d,t,y*(1+U(.0016,.0034)/sqrt(x)),g*.44,T*.94,{a:.004,p:.3,c:1});yield}k.burst(d,t,.014,900,500,.8,.3,{a:.001});k.mode(d,t,210,.18,.05,{a:.001});yield}return yield*k.cut(d,L,.3)},
    /* 大锣：一槌下去先是闷的，几十毫秒之后整面锣才"哗"地亮起来 */
    *luo(k){const d=k.buf(3.2,2),U=k.U;for(let i=0;i<16;i++){const f=92*pow(1.17,i)*U(.985,1.015),g=.52*U(.65,1.1)*(i<2?.6:1),T=3.8-.11*i,p=U(-.35,.35);k.mode(d,0,f,g,T,{gl:.035,gt:.25,a:.002,p});yield;k.mode(d,0,f*U(1.006,1.012),g*.5,T*.95,{gl:.035,gt:.25,a:.002,p:-p,c:1});yield}
      for(let i=0;i<64;i++){const x=U(0,1),f=1000*pow(8,x);k.mode(d,0,f,U(.06,.19)*(1-.4*x),U(2.2,4)*(1-.42*x),{a:U(.015,.05)+.07*x,p:U(-.8,.8),c:i&1,gl:.012,gt:.3});if(i&1)yield}k.burst(d,0,1.5,3400,2300,.5,.16,{a:.08});yield;k.burst(d,0,.06,800,420,.7,.7,{a:.001});k.burst(d,0,.012,2800,1800,.8,.35,{a:.0003});return yield*k.end(d,.6)},
    /* 铙钹 */
    *cha(k){const d=k.buf(1.1,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    /* 鼓边：槌子敲在木头上 */
    *ke(k){const L=SSnd.SL.ke,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){const r=k.U(.92,1.08);k.ms(d,s*L[1],r,.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,s*L[1],.007,3000,2000,.9,.6,{a:.0002})}return yield*k.cut(d,L)},
    /* 金币落在鼓皮上：币自己亮亮地响（几个响声不成倍数，每个又分成很近的两个，所以会闪），底下鼓皮"嘟"一下；弹起来再碰两次 */
    *jb(k){const L=SSnd.SL.jb,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],f=1568*[1,9/8,5/4,3/2,5/3,2][s];for(const[u,G]of[[0,1],[U(.05,.07),.4],[U(.088,.11),.2]]){for(const[x,g,T]of[[1,.62,.3],[1.0065,.34,.27],[2.33,.58,.22],[2.342,.3,.2],[4.11,.42,.14],[6.3,.26,.08],[8.9,.12,.05]])k.mode(d,t+u,f*x*U(.997,1.003),g*G*.6,T*U(.9,1.06),{a:.0002,c:x>2});k.burst(d,t+u,.005,6500,4400,.7,.8*G,{a:.00008});
          for(const[x,g,T]of[[182,.9,.1],[291,1,.08],[405,.7,.06],[610,.45,.04]])k.mode(d,t+u,x*U(.97,1.03),g*G*.7,T,{gl:.2,gt:.01,a:.0006});k.burst(d,t+u,.016,900,500,.8,.6*G,{a:.0004})}yield}return yield*k.cut(d,L,.12)},
    /* 不行：闷闷的一块木头 */
    *mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return yield*k.end(d,.05)},
    /* 金纸"唰"地展开：纸一格一格弹开，越来越快，到头绷一下 */
    *zhi(k){const L=SSnd.SL.zhi,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],E=.35;k.burst(d,t,.16,2400,5200,.7,.5,{a:.22,p:-.2});k.burst(d,t,.12,900,2000,.8,.4,{a:.24,p:.2});yield;for(let i=0;i<110;i++){const x=pow(U(0,1),.62),f=U(1500,6600);k.burst(d,t+x*E,U(.0015,.007),f,f*U(.7,1.1),1.1,U(.08,.5)*(.25+.75*x),{a:.0002,p:max(-.8,min(.8,x*1.4-.7+U(-.2,.2)))});if(i%28===27)yield}
        k.burst(d,t+E,.02,2600,1500,.7,.9,{a:.0004});k.burst(d,t+E,.05,640,330,.8,.7,{a:.0008});for(const f of[5200,6900,8300])k.mode(d,t+E,f*U(.97,1.03),.05,.09,{a:.0005,p:U(-.4,.4)});for(let i=0;i<16;i++){const u=E+.02+U(0,.2),f=U(1800,5200);k.burst(d,t+u,U(.002,.006),f,f*.8,1.1,U(.03,.16),{a:.0002,p:U(-.6,.6)})}yield}return yield*k.cut(d,L,.1)},
    /* 换一张：短短一下 */
    *fan(k){const L=SSnd.SL.fan,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],E=U(.085,.1);k.burst(d,t,.07,2200,4600,.7,.5,{a:.07});for(let i=0;i<40;i++){const x=pow(U(0,1),.7),f=U(1600,6400);k.burst(d,t+x*E,U(.0015,.006),f,f*.85,1.1,U(.1,.5)*(.3+.7*x),{a:.0002,p:x*1.2-.6})}k.burst(d,t+E,.016,2400,1300,.7,.9,{a:.0004});k.burst(d,t+E,.035,700,380,.8,.5,{a:.0007});yield}return yield*k.cut(d,L,.05)},
    /* 衣袖、手臂带起的风 */
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
    /* 长号角：低的一支，高的一支 */
    *hl(k){return yield*k.norm(yield*k.brass(1.9,146.83,3,15))},
    *hh(k){return yield*k.norm(yield*k.brass(1.7,293.66,3,9))}
  }})();
}
// ===== 玩法：每人一根手指按住，乌云转起来，静半秒，天雷劈中一个人 =====
const KEY='tl1',NMAX=10,HOLD=1.6;
// 这台设备认几根手指：iPhone 五根，安卓、平板多数十根。没有触屏就只能轮流点
const MTP=navigator.maxTouchPoints|0,TOUCH=MTP>1||(!MTP&&'ontouchstart' in window),HMAX=TOUCH?clamp(MTP||5,2,NMAX):0;
const S={m:'one',w:'hold',snd:1,cnt:0,bag:[]};
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
// 天意：0 老实说，1 照着做。都是无伤大雅的
const TY=[[0,'最近一次说「在路上了」，其实人在哪里？'],[0,'你说过最离谱的迟到理由是什么？'],[0,'有没有偷吃过别人的零食？从实招来。'],[0,'最近一次笑到肚子痛，是因为什么？'],[0,'小时候做过最坏的一件事是什么？'],[0,'你最拿手、却没人知道的本事是什么？'],[0,'在座的人，谁最会吹牛？'],[0,'在座的人，谁最靠得住？说出理由。'],[0,'你讲过最久的一句「等我五分钟」，后来等了多久？'],[0,'上一次偷懒被抓到，是什么时候？'],[0,'你最怕哪一种小动物？'],[0,'你唱得最烂、又最爱唱的是哪一首歌？'],[0,'你最近一次认错，是对谁？'],[0,'说一件你一直想谢谢在座某个人的事。'],[0,'你小时候的外号是什么？从哪里来的？'],[0,'你最后悔没有学的一样东西是什么？'],[0,'刚才手指按下去的时候，你心里觉得谁会中？'],[0,'你撒过最没有必要的一个谎是什么？'],[0,'你最近答应了谁，又忘记了什么？'],[0,'「下次一定」这句话，你说过最多次是对谁？'],[0,'明天如果突然放假，你第一件事做什么？'],[0,'你假装听懂过什么，其实完全没听懂？'],[0,'说一个你到现在还没还的人情。'],[0,'你最近一次半夜不睡，在做什么？'],[0,'你煮过最难吃的一道菜是什么？'],[0,'你最像在座哪一个人？像在哪里？'],
[1,'学一种动物叫，叫到有人猜中为止。'],[1,'接下来的三句话，都要用唱的。'],[1,'给右边的人一个真心的夸奖。'],[1,'摆一个雕像的姿势，撑到下一道雷。'],[1,'用报新闻的口气，介绍在座每一个人。'],[1,'用慢动作站起来，再用慢动作坐下。'],[1,'学在座一个人说话，让大家猜是谁。'],[1,'用三种不同的语气说「我错了」。'],[1,'把自己的名字倒着念，再把左边那个人的也倒着念。'],[1,'用手比一个谜语，猜中之前不能出声。'],[1,'跟对面的人对看二十秒，谁先笑谁输。'],[1,'大声说三次「下次不敢了」。'],[1,'讲一个冷笑话，没有人笑就再讲一个。'],[1,'用手比出一个生肖，让大家猜。'],[1,'接下来三轮，说话之前都要先说「启禀各位」。'],[1,'接下来三轮，叫谁都要叫「大侠」。'],[1,'用不常用的那只手，在空中写自己的名字，让大家认。'],[1,'当三十秒的导游，介绍眼前这张桌子。'],[1,'用最夸张的口气，介绍你右手边的人。'],[1,'学一次打雷，要让大家吓一跳。'],[1,'替左右两边的人各倒一杯水。'],[1,'给自己取一个新外号，用到今天结束。'],[1,'十秒之内，说出这张桌子上的五样东西。'],[1,'假装你刚刚拿了影帝，发表得奖感言。'],[1,'假装地板很烫，走回自己的位子。'],[1,'用天气预报的口气，说你今天的心情。'],[1,'让左边的人出一道脑筋急转弯给你。'],[1,'说出在座每一个人的一个优点，一个都不能漏。'],[1,'学机器人走路，走五步。'],[1,'一边拍手一边说「我最棒」，说五次。'],[1,'让大家投票：你最像哪一种动物。'],[1,'接下来一轮，你只能点头和摇头。'],[1,'学一段广播体操，至少三个动作。'],[1,'免了。老天爷今天心情好，放你一马。']];
// 抽过的先放一边，全部抽完再重新洗
function drawTY(){if(!S.bag.length){S.bag=TY.map((_,i)=>i);for(let i=S.bag.length-1;i>0;i--){const j=fair(i+1);[S.bag[i],S.bag[j]]=[S.bag[j],S.bag[i]]}}const i=S.bag.pop();save();return TY[i]}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs(),ok=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;S.m=o.m==='last'?'last':'one';S.w=!TOUCH||o.w==='mark'?'mark':'hold';S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.cnt=ok(o.cnt,0,9e6)?o.cnt:0;S.bag=Array.isArray(o.bag)&&o.bag.every(v=>ok(v,0,TY.length-1))&&new Set(o.bag).size===o.bag.length?o.bag:[]})();

// —— 现在演到哪里 ——
// mode：home 首页，wait 等手指，storm 风暴，hush 静，hit 劈下来，out 结果，next 还剩几个，champ 赢家
let mode='boot',busy=false;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const F=new Map();                                                  // 哪一根手指 → 哪一面鼓
const A={t:0,x:0,L:0,H:0,st:0,rd:0,v:null,ran:false,snd:false,fern:null,shake:0,shT:0,trem:0,ar:0,fl:0,pm:[],pc:[],vb:0,idle:2,cn:0,ct:0,win:0,no:0,home:2,ch:0};
const wave=(x,y,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=[x/G.cw,1-y/G.ch];seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const shake=a=>{if(calm.matches)a*=.25;A.shake=Math.max(A.shake,a)};
// 喇叭自己慢多少（接蓝牙音箱会慢一两百毫秒）：声音提早这么多叫，听到的那一刻才跟画面同一格。画面从算好到真的亮出来也要一格多，雷那一下再扣掉 .02
const HT=(typeof SSnd!=='undefined'&&SSnd.HIT)||{},spk=()=>{const v=sfx.lag();return typeof v==='number'&&v>0?v:0};
const pan=x=>clamp(x/(G.cw/2/unit()),-1,1),alive=()=>DR.filter(d=>d.alive&&!d.dead);
// 鼓多大：尽量大，手指旁边看得到；靠得近就缩小，不要叠在一起
function sizes(){const u=unit(),a=DR.filter(d=>!d.dead);for(const d of a){let m=9;for(const e of a)if(e!==d)m=Math.min(m,Math.hypot(d.X.to-e.X.to,d.Y.to-e.Y.to));d.r.to=clamp(m*.485,Math.min(38/u,.34),Math.max(74/u,.33))}}
// 水珠：鼓皮上的雨水被震起来
function splash(d,v=1){const[x,y]=d.top(),r=d.r.x;for(let i=0;i<20*v;i++){const a=R(0,TAU),k=r*R(.25,.86);emit({x:x+Math.cos(a)*k,y:y+Math.sin(a)*k,z:.03,vx:Math.cos(a)*R(.3,1.1),vy:Math.sin(a)*R(.3,1.1),vz:R(1.2,3.4)*v,g:9,dr:.6,k:3,s:R(.006,.012),st:.5,c:[.75,.82,.95],a:.55,L:R(.35,.7),fi:.02,fo:.25})}}
function addDrum(x,y,n=0){const g=gls(x,y),d=new Drum(A.no++,g[0],g[1],n);d.fx=x/G.cw;d.fy=y/G.ch;d.r.x=.2;DR.push(d);d.idx=DR.filter(e=>!e.dead).length-1;if(n)d.fp=0;d.fT=.85;d.gT=.34;d.land=false;sizes();sfx.press(d.idx%10);haptic(14);return d}
function sink(d,q){if(d.dead)return;d.dead=true;d.z.to=-5;d.z.k=26;d.z.c=9;d.gT=0;d.fT=0;if(!q)sfx.lift(d.idx%10);sizes()}
// 位置都空出来，回到等手指
function clearStage(keep=[]){for(const d of DR)if(!keep.includes(d))sink(d,true);for(const[k,d]of F)if(!keep.includes(d))F.delete(k);AR.length=0;A.v=null;A.fern=null;BO.a=0;const c=V.ck,i=FERN.I;seq().tw(0,.35,k=>{V.ck=c*(1-k);FERN.I=i*(1-k)})}
function toWait(w=.42){const h=S.w==='hold',keep=h?[...F.values()].filter(d=>!d.dead&&d.alive&&!d.burn&&d.touch):[];clearStage(keep);for(const d of keep){d.gT=.34;d.fT=.85}A.st=0;A.rd=0;A.ran=false;A.x=0;setM('wait');sizes();
 if(h)for(const[id,p]of TP)if(!F.has(id))seq().at(w,()=>{if(mode==='wait'&&TP.has(id)&&!F.has(id))down(p[0],p[1],id)})}
function start(){if(busy)return;busy=true;sfx.swish();BG.z.to=-7;BG.z.k=16;BG.z.c=6;seq().tw(0,.7,k=>{BG.on=1-k*k}).at(.35,()=>{toWait();busy=false});setM('go')}
function goHome(){if(busy)return;clearStage();V.ray=0;CO.length=0;sfx.swish();awake(false);setM('home');BG.z.set(-7);BG.z.to=-.25;BG.z.k=60;BG.z.c=12;seq().tw(0,.5,k=>{BG.on=k})}

// —— 手指 ——
function down(x,y,id){
 if(mode==='wait'){if(busy)return;if(S.w==='mark'){y=clamp(y,G.ch*.5<330?130:186,G.ch-$('foot').offsetHeight-48);x=clamp(x,34,G.cw-34)}const a=DR.filter(d=>!d.dead),g=gls(x,y);
  if(S.w==='mark'){let n=null,m=9;for(const d of a){const l=Math.hypot(d.X.to-g[0],d.Y.to-g[1]);if(l<m){m=l;n=d}}if(n&&m<n.r.to*.95){sink(n);renum();ui.wait();return}if(n&&m<62/unit()){sfx.no();toast('离别人的鼓远一点');return}if(a.length>=NMAX){sfx.no();toast('最多 '+NMAX+' 个人');return}const d=addDrum(x,y,a.length+1);renum();ui.wait();return}
  if(a.length>=NMAX)return;const d=addDrum(x,y);if(a.length===HMAX-1&&HMAX<NMAX)toast('满 '+HMAX+' 个人了');F.set(id,d);A.st=0;awake(true);ui.wait();return}
 if(mode==='next'&&S.w==='hold'){let n=null,m=9;const g=gls(x,y);for(const d of alive())if(!d.touch){const l=Math.hypot(d.X.to-g[0],d.Y.to-g[1]);if(l<m){m=l;n=d}}if(n&&m<n.r.to*2.2){n.touch=true;F.set(id,n);n.X.to=g[0];n.Y.to=g[1];n.gT=.5;A.st=0;sfx.press(n.idx%10);splash(n,.6);haptic(10);ui.next()}}}
const renum=()=>DR.filter(d=>!d.dead).forEach((d,i)=>{d.no=i+1;d.idx=i});
function move(x,y,id){const d=F.get(id);if(!d||d.dead||mode==='hit'||mode==='out'||mode==='champ')return;const g=gls(x,y);d.X.to=g[0];d.Y.to=g[1];d.fx=x/G.cw;d.fy=y/G.ch;if(mode==='wait')sizes()}
function up(id){const d=F.get(id);if(!d)return;F.delete(id);d.touch=false;
 if(mode==='wait'){sink(d);A.st=0;ui.wait()}
 else if(mode==='storm'||mode==='hush'&&!A.ran)run(d);
 else if(mode==='next'){d.gT=.16;A.st=0;ui.next()}
 else if((mode==='hit'||mode==='out')&&d.alive){d.gT=.12}}
// 系统把手指打断了（第六根手指、来电话）：不算松手，重新来
function broke(){for(const d of DR)d.touch=false;F.clear();if(mode==='storm'||mode==='hush'){sfx.drive(0,0);A.x=0;if(mode==='hush')sfx.wake();toWait();toast('手机把手指打断了，再放一次')}else if(mode==='wait'){for(const d of DR)sink(d,true);A.st=0;ui.wait()}else if(mode==='next'){for(const d of alive()){d.touch=false;d.gT=.16}A.st=0;ui.next()}}

// —— 锁住：从这一刻起劈谁已经抽好了 ——
function lock(){const a=alive();if(a.length<2)return;A.rd++;A.v=a[fair(a.length)];A.ran=false;A.t=0;A.x=0;A.L=A.rd===1?3.2+fair(3001)/1000:2.2+fair(2201)/1000;A.H=.45+fair(451)/1000;A.ar=.25;A.fl=.5;A.pm=[];A.pc=[];A.vb=0;for(const d of a){d.gT=.45;d.fT=.5}
 const p=scr2(A.v.top());A.fern=new Fern(p[0],p[1],G.cw,G.ch);setM('storm');sfx.lock();haptic([18,40,30]);shake(.05);for(const d of a){d.sq.v+=7;d.glow=1.3;splash(d,.5);const r=d.r.to;for(let i=0;i<2;i++)emit({k:5,x:d.X.x,y:d.Y.x,z:.06+i*.01,s:r*(2.7-i*.5),gr:-r*(6.4-i*2),c:[4.2,2.6,.9],a:.9,l:-i*.05,L:.27,fi:.03,fo:.10})}}
// 出了结果以后：新的手指按住一下，就是下一局。轻轻碰一下不算；只有一根手指放在天意那张纸上也不算（在指着字念），不会把它碰走
function idleStep(dt){A.t+=dt;if(S.w!=='hold'||busy)return;let n=0,c=0;for(const[id,p]of TP)if(!F.has(id))p[2]?c++:n++;A.nt=n||c>1?(A.nt||0)+dt:0;if(A.nt>.30&&A.t>(mode==='champ'?4.4:1)){A.nt=0;toWait(.16)}}
// 每面鼓轮流，一轮里每个人刚好一次：看不出会劈谁
const turn=(k,a)=>{if(!A[k].length||A[k].some(d=>!d.alive||d.dead)){const q=a.slice();for(let i=q.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[q[i],q[j]]=[q[j],q[i]]}A[k]=q}return A[k].pop()};
const face=(a,b)=>Math.atan2(b.Y.x-a.Y.x,b.X.x-a.X.x);
function jump(a,b,v){arcA({a:()=>a.rim(face(a,b)+R(-.25,.25)),b:()=>b.rim(face(b,a)+R(-.25,.25)),L:R(.11,.26),w:mix(.006,.012,v),i:mix(2.4,5,v),n:2+Math.round(v*3),k:5,am:.15});const m=V3.mix(a.top(),b.top(),.5);lamp(m,mix(.5,1.5,v),.08,16);for(const d of[a,b]){d.glow=Math.min(1.1,d.glow+.22*v);d.sq.v+=1.6*v}sfx.arc(v,pan(m[0]))}
function rise(d,v){const e=[Math.cos(R(0,TAU)),Math.sin(R(0,TAU))];arcA({a:()=>[e[0]*.26,e[1]*.26,-4.6],b:()=>d.rim(Math.atan2(-d.Y.x,-d.X.x)+R(-.7,.7)),m:(p,q)=>[q[0]*.34,q[1]*.34,-2.3],L:R(.12,.28),w:mix(.008,.015,v),i:mix(2.6,5.5,v),n:3+Math.round(v*3),k:6,am:.15,e:.7});lamp([d.X.x*.75,d.Y.x*.75,-.5],mix(.6,1.8,v),.10,15);d.glow=Math.min(1.2,d.glow+.30*v);d.sq.v+=2*v;sfx.arc(v*.85,pan(d.X.x))}
function cloudFlash(v,snd=1){const f=FL[(A.fn=((A.fn||0)+1)%2)],a=R(0,TAU),r=R(.7,1.7),h=G.ch/unit()/2,w=G.cw/unit()/2;f.p=[Math.cos(a)*r*Math.min(1.5,w),Math.sin(a)*r*Math.min(1.3,h*.75),R(-2.4,-1.1)];f.r=R(.6,1.15);f.i=v;f.d=R(4.5,8);f.n=Math.random()<.45?2:1;f.b=v;if(snd)sfx.flash(clamp(v/2.6),pan(f.p[0]))}
function stormStep(dt){const a=alive();A.t+=dt;A.x=Math.pow(clamp(A.t/3.4),1.15);const x=A.x;sfx.drive(x,a.length);A.ar-=dt;if(A.ar<=0){A.ar=mix(.34,.074,x)*R(.7,1.3);const v=clamp(mix(.25,1,x)*R(.7,1.15));if(a.length>1&&Math.random()<.55){const p=turn('pm',a);let q=turn('pm',a);if(q===p)q=a[(a.indexOf(p)+1)%a.length];jump(p,q,v)}else rise(turn('pc',a),v)}
 A.fl-=dt;if(A.fl<=0){A.fl=mix(1.15,.56,x)*R(.85,1.3);cloudFlash(mix(.7,2.1,x))}
 // 鼓皮跟着滚鼓震
 A.vb-=dt;if(A.vb<=0){A.vb=mix(.62,.075,Math.pow(x,.7));for(const d of a)d.sq.v+=mix(2.4,3.6,x)*R(.8,1.2);if(x<.55||Math.random()<.3)haptic(8)}
 A.trem=x*x*.011;for(const d of a){d.gT=mix(.45,.80,x);d.fi+=(mix(.10,1,x)-d.fi)*Math.min(1,dt*6)}if(A.fern&&!A.fern.done)for(let i=0;i<2;i++)A.fern.grow();else if(A.fern&&!A.fern.up){A.fern.up=true;setFern(A.fern)}
 if(A.t>=A.L)hush(A.H)}
function hush(H,ran){for(const d of DR)d.fi=0;A.H=H;A.t=0;A.snd=false;A.trem=0;AR.length=0;for(const f of FL){f.i=0;f.n=0}for(const l of LT)l.i=0;setM('hush');if(ran)sfx.run();else sfx.hush();if(!ran&&A.fern){while(!A.fern.done)A.fern.grow();if(!A.fern.up){A.fern.up=true;setFern(A.fern)}}}
// 想跑？雷更快
function run(d){A.v=d;A.ran=true;const p=scr2(d.top()),f=A.fern=new Fern(p[0],p[1],G.cw,G.ch,1.42);hush(.17,true);d.X.to=d.X.x;d.Y.to=d.Y.x}
function hushStep(dt){A.t+=dt;if(A.ran&&A.fern&&!A.fern.done)for(let i=0;i<9;i++)A.fern.grow();const lead=Math.max(0,spk()+(HT.strike||0)-.02);if(!A.snd&&A.t>=A.H-lead){A.snd=true;sfx.strike(alive().length===2&&S.m==='last'?2:1)}if(A.t>=A.H)strike()}

// —— 劈 ——
// 主雷：从眼底冲上来，越过鼓边，从上面劈在手指上
function trunk(e,g){const l=Math.hypot(e[0],e[1]),u=l>.02?[e[0]/l,e[1]/l]:[0,1],r=(A.v?A.v.r.x:.35)*1.16,s=[u[0]*.14,u[1]*.14,-4.8],q=[e[0]-u[0]*r,e[1]-u[1]*r,.20],S1=bez(s,[q[0]*.55,q[1]*.55,-1.9],q,6),S2=bez(q,[(q[0]+e[0])/2,(q[1]+e[1])/2,.42],[e[0],e[1],.05],3),P=zigs(S1.concat(S2.slice(1)),4,.17);BO.o=[[P,.018*g,.040*g,1,1]];for(let i=0;i<2;i++)BO.o.push([zigs(S1.concat(S2.slice(1)),4,.20),.006*g,.013*g,.6,.8]);twigs(BO.o,P,18,1.15,.011*g,.60,2)}
function strike(){const d=A.v,e=d.top(),p=scr2(e),f=A.fern;if(!f.done)while(!f.done)f.grow();if(!f.up){f.up=true;setFern(f)}const fin=S.m==='last'&&alive().length===2;d.alive=false;d.burn=1;d.hot=1;d.glow=2.2;d.gT=0;d.fT=0;d.fp=0;S.cnt++;save();setM('hit');A.t=0;
 Object.assign(MO,{dk:1,amb:1,key:1,core:1.5,sat:1.05,vig:.40,c:3.0});G.clN=0;FERN.age=0;FERN.I=1;FERN.ox=p[0]-f.x;FERN.oy=p[1]-f.y;trunk(e,fin?1.25:1);BO.a=9;BO.d=11;crack(p[0],p[1],fin?.78:.60);V.ck=1;V.ckr=0;seq().tw(0,.10,k=>V.ckr=k*1.6);
 lamp([e[0],e[1],.30],7,.2,5.5);lamp([e[0]*.6,e[1]*.6,-.8],4,.3,7);const s=(i,p,r,v,q)=>{FL[i].p=p;FL[i].r=r;FL[i].i=v;FL[i].d=q;FL[i].n=0};s(2,[e[0]*.85,e[1]*.85,-1.5],.92,3.4,5.5);s(3,[0,0,-3.2],1.25,3.0,5);
 V.rc=[p[0]/G.cw,1-p[1]/G.ch];shake(fin?.20:.15);wave(p[0],p[1],.020,.70,1.5);haptic([70,30,140]);d.sq.v+=26;const q0=calm.matches?0:1;
 seq().tw(0,.20,k=>{V.rad=.045*(1-k)*(1-k)*q0;V.ca=.0055*(1-k)*q0}).at(.21,()=>{V.rad=0;V.ca=0}).tw(0,1.1,k=>{V.sw=[e[0]*1.1,e[1]*1.1,.15+3.1*EZ.out2(k),.92*(1-k*k)]}).at(1.11,()=>V.sw[3]=0)
  .at(.02,()=>sfx.spread()).at(.11,()=>{trunk(e,.8);BO.a=5;s(2,[-e[0]*.7,-e[1]*.7,-1.8],.85,1.5,7);shake(.07)}).at(.26,()=>{trunk(e,.65);BO.a=3.4;s(3,[e[0]*.6,-e[1]*.6,-2],.85,1.2,7)}).at(.30,()=>sfx.burn());
 // 火星、金箔、烟
 for(let i=0;i<95;i++){const a=R(0,TAU),v=R(.5,3.4);emit({x:e[0]+Math.cos(a)*.10,y:e[1]+Math.sin(a)*.10,z:.05,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(-.6,2.6),g:5.5,dr:R(.6,2),k:3,s:R(.006,.013),st:.75,c:Math.random()<.5?[9,4.6,1.4]:[7,2.3,.35],a:1,L:R(.35,1.25),fi:.01,fo:.4})}
 for(let i=0;i<26;i++){const a=R(0,TAU),v=R(.2,1.5);emit({x:e[0],y:e[1],z:.05,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(.2,1.4),g:1.2,dr:1.4,k:0,s:R(.010,.022),c:[5,1.5,.2],L:R(.8,2.2),fi:.02,fo:1})}
 // 别的鼓被冲开一下
 for(const o of DR)if(o!==d&&!o.dead){const dx=o.X.x-d.X.x,dy=o.Y.x-d.Y.x,l=Math.hypot(dx,dy)+.1,k=1/(.4+l);o.X.v+=dx/l*k*2.6;o.Y.v+=dy/l*k*2.6;o.ty.v+=dx/l*k*5;o.tx.v-=dy/l*k*5;o.sq.v+=8*k;o.gT=.10;o.fT=0}
 const last=S.m==='last',left=alive().length;seq().at(Math.max(.02,.42-(HT.stamp||0)-spk()),()=>sfx.stamp()).at(.42,()=>{if(mode!=='hit')return;ui.hit(d,last&&!fin);shake(.05)}).at(1.1,()=>{sfx.safe();for(const o of alive()){o.gT=.8;o.fT=.95}})
  .at(1.55,()=>{if(mode!=='hit')return;if(!last){A.t=0;const t=drawTY();sfx.scroll();setM('out');ui.card(t)}else if(fin)champ();else{A.t=0;A.st=0;for(const o of alive())o.gT=o.touch||S.w==='mark'?.45:.16;setM('next');sfx.next(left);sink(d,true)}})}
// 「留到最后」两道雷中间：手指都在，就再来一道
function nextStep(dt){A.t+=dt;if(S.w!=='hold'){if(A.t>1.7)lock();return}const a=alive();if(a.every(d=>d.touch)){A.st+=dt;if(A.st>.95&&A.t>1.35)lock()}else A.st=0}
function waitStep(dt){if(S.w!=='hold')return;const a=alive();if(a.length>=2){A.st+=dt;if(A.st>=HOLD)lock()}else A.st=0}
// —— 赢家：最后一根手指，换他发号施令。云开了，金光照下来，电从他手指底下爬满整块玻璃 ——
function champ(){const w=alive()[0];A.t=0;A.cn=0;A.ct=0;A.gt=0;sink(A.v,true);setM('champ');w.fT=1;w.gT=1.1;w.r.to=Math.max(w.r.to,Math.max(92/unit(),.42));sfx.win();const c=V.ck,i=FERN.I,p=scr2(w.top());A.fern=new Fern(p[0],p[1],G.cw,G.ch,1.12);V.rayP=w.top();
 seq().tw(0,.7,k=>{V.ck=c*(1-k);FERN.I=i*(1-k)}).tw(.2,1.0,k=>{V.ray=1.0*k;V.rayP=w.top()},EZ.io).at(1.0,()=>{const f=A.fern;while(!f.done)f.grow();setFern(f);const q=scr2(w.top());FERN.ox=q[0]-f.x;FERN.oy=q[1]-f.y;FERN.age=0;FERN.I=.62;ui.win(w);seq().at(3.2,()=>{if(mode==='champ'){delete B.dataset.f;endFoot(S.w==='hold'?'手指放上来，再玩一次':'c')}});haptic([30,40,30,40,80]);wave(q[0],q[1],.026,.9,1.4);shake(.06);w.sq.v+=20;w.glow=2.2;lamp([w.X.x,w.Y.x,.6],3,.3,1.4);FL[2].p=[w.X.x*.8,w.Y.x*.8,-1.6];FL[2].r=1.1;FL[2].i=1.6;FL[2].d=1.6;FL[2].n=0;
  for(let j=0;j<70;j++){const a=R(0,TAU),v=R(.4,2.2);emit({x:w.X.x,y:w.Y.x,z:.08,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(.2,2.6),g:2.2,dr:1.1,k:j%3?1:3,s:j%3?R(.014,.030):R(.006,.012),st:.6,c:j%3?[2.2,1.35,.42]:[8,4.6,1.5],w:R(-7,7),r:R(0,TAU),L:R(1.2,2.6),fi:.02,fo:.6})}})}
function champStep(dt){idleStep(dt);if(mode!=='champ')return;const w=alive()[0];if(!w)return;if(A.fern&&!A.fern.done)for(let i=0;i<3;i++)A.fern.grow();V.rayP=w.top();w.gT=1.0+.15*Math.sin(V.t*5);
 if(A.t>.8&&A.t<5.6){A.ct-=dt;while(A.ct<=0){A.ct+=.022;const a=R(0,TAU),r=Math.pow(Math.random(),.6)*1.35,h=R(2.4,2.9);coin({x:w.X.x*(1-h/CZ*.25)+Math.cos(a)*r*.75,y:w.Y.x*(1-h/CZ*.25)+Math.sin(a)*r*.75,z:h,vz:R(-2.4,-.8),vx:R(-.2,.2),vy:R(-.2,.2),s:R(.050,.070)})}
  A.gt-=dt;while(A.gt<=0){A.gt+=.030;const a=R(0,TAU),r=R(.1,1.7);emit({x:w.X.x*.7+Math.cos(a)*r,y:w.Y.x*.7+Math.sin(a)*r,z:R(1.2,2.3),vx:R(-.25,.25),vy:R(-.25,.25),vz:R(-1.1,-.5),dr:.2,k:1,s:R(.012,.024),c:[1.9,1.15,.36],w:R(-6,6),r:R(0,TAU),L:R(1.6,2.8),fi:.2,fo:.6})}}}
let cSnd=0;coinHit=(c,d)=>{if(V.t-cSnd>.055){cSnd=V.t;sfx.coin(clamp(Math.abs(c.vz)/3,.25,1),pan(c.x))}d.glow=Math.min(1.4,d.glow+.05);if(PT.length<700)for(let i=0;i<3;i++)emit({x:c.x,y:c.y,z:.05,vx:R(-.8,.8),vy:R(-.8,.8),vz:R(.6,2),g:5,k:3,s:R(.004,.008),st:.5,c:[6,3.6,1.1],L:R(.2,.45),fi:.01,fo:.2})};
// ===== 界面、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>innerWidth>innerHeight&&innerHeight<560;
const CNT=n=>n===2?'两':CJK[n-1];
const say=(t,s='')=>{const c=$('cue');if($('cueT').textContent!==t){$('cueT').textContent=t;c.classList.remove('in');void c.offsetWidth;c.classList.add('in')}$('cueS').textContent=s;c.classList.toggle('on',!!t)};
// 字放在被劈的那面鼓旁边：鼓在下面就放上面，鼓在上面就放下面；手机横着放就左右
function place(e,d){const p=scr2(d.top()),r=d.r.to*unit()+10,W=innerWidth,H=innerHeight,w=e.offsetWidth,h=e.offsetHeight,T=(B.dataset.f?14:64)+safe('t'),F0=($('foot').childElementCount?$('foot').offsetHeight:16)+4;let x=clamp(p[0],w/2+10,W-w/2-10),y=p[1];if(low()){x=p[0]>W/2?Math.max(w/2+10,(p[0]-r)/2):Math.min(W-w/2-10,(W+p[0]+r)/2)}else y+=(p[1]>H/2?-1:1)*(r+h/2);y=clamp(y,T+h/2,Math.max(T+h/2,H-F0-h/2));e.style.left=x.toFixed(0)+'px';e.style.top=y.toFixed(0)+'px'}
const safe=k=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s'+k+'x'))||0;
const foot=(...a)=>{const f=$('foot');f.replaceChildren(...a.filter(Boolean));f.classList.remove('in');void f.offsetWidth;f.classList.add('in')};
let footK='',modeT=0;
// 刚换画面的半秒里，下面的按钮不收：连按「开始」才不会误按到同一个位置冒出来的字
$('foot').addEventListener('click',e=>{if(performance.now()-modeT<550){e.stopPropagation();e.preventDefault()}},true);
const ui={
 // 等手指：几个人了、还要多久
 wait(){const n=DR.filter(d=>!d.dead).length,h=S.w==='hold',two=n>=2;if(n&&h)B.dataset.f=1;else delete B.dataset.f;B.dataset.n=n;
  if(h)say(n===0?'每个人放一根手指，按住':n===1?'还有谁？':'都按好了，就不要动',n===0?'2 到 '+HMAX+' 个人，一起按':'');else say(n===0?'每个人点一个地方':n===1?'还有谁？':'记住自己是几号',n===0?'最多 10 个人，手指不用一直按着':'');
  $('eyeN').textContent=n&&h?n:'';this.ring(0);const c=DR.some(d=>!d.dead&&Math.hypot(d.X.to,d.Y.to)*unit()<64+d.r.to*unit()*.72);$('eye').classList.toggle('on',n>0&&h&&!c);
  const k='w'+S.w+(h?(n?1:0):(n<2?n:2));if(k!==footK){footK=k;if(h)foot(n?null:btn('超过 '+HMAX+' 个人？改成轮流点','lnk',()=>{sfx.ui();S.w='mark';save();ui.wait()}));else{const b=btn(two?'打雷':n?'至少两个人':'点完再按这里打雷','pri'+(two?' big':' off'),()=>{if(busy||mode!=='wait')return;if(DR.filter(d=>!d.dead).length<2){sfx.no();toast('至少两个人才能打雷');return}marks();lock()});foot(b,TOUCH&&!n?btn('改成一起按住','lnk',()=>{sfx.ui();S.w='hold';save();ui.wait()}):n?btn('全部擦掉','lnk',()=>{sfx.lift(3);for(const d of DR)sink(d,true);MK=[];ui.wait()}):null)}}},
 ring(k){$('eyeP').setAttribute('stroke-dasharray',(k*100).toFixed(1)+' 200');$('cueP').style.transform='scaleX('+k.toFixed(3)+')'},
 // 留到最后：两道雷中间
 next(){const a=alive(),n=a.length,ok=S.w!=='hold'||a.every(d=>d.touch);say('还剩 '+n+' 个',S.w!=='hold'?'下一道雷就来':ok?'按住不要放':'把手指放回来')},
 hit(d,cont){say('');const e=$('hit');$('hitN').textContent=d.no?CJK[d.no-1]+'号':'';$('hitT').textContent=A.ran?'想跑？雷更快':'第 '+S.cnt+' 道雷';e.className='on';place(e,d);if(cont)seq().at(1.05,()=>e.classList.add('off'))},
 card(t,flip){$('hit').classList.add('off');const e=$('card');$('cdK').textContent=t[0]?'照着做':'老实说';$('cdT').textContent=t[1];e.className='on'+(flip?' flip':'');void e.offsetWidth;e.classList.add('go');place(e,A.v)},
 win(w){const e=$('win');$('winN').textContent=w.no?CJK[w.no-1]+'号':'';e.className='on';place(e,w)}};
let MK=[];const marks=()=>{MK=DR.filter(d=>!d.dead).map(d=>({x:d.fx,y:d.fy,n:d.no}))};
// 轮流点：同一批人、同一个位子，再来一次
function again(){if(busy)return;busy=true;const keep=DR.filter(d=>!d.dead&&d.alive);clearStage(keep);A.rd=0;setM('wait');$('foot').replaceChildren();say('');const miss=MK.filter(m=>!keep.some(d=>d.no===m.n));miss.forEach((m,i)=>seq().at(.35+i*.07,()=>addDrum(m.x*G.cw,m.y*G.ch,m.n)));for(const d of keep){d.gT=.34;d.fT=.85}seq().at(.35+miss.length*.07+.75,()=>{busy=false;if(mode==='wait')lock()})}
function endFoot(t){if(S.w==='hold')foot(el('p',null,t));else foot(btn(t==='o'?'再打一次雷':'再玩一次','pri',()=>{sfx.swish();again()}),btn('重新点位子','lnk',()=>{sfx.ui();MK=[];toWait()}))}
const VIEW={home(p){const t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';t2.width=1101;t2.height=302;const ld=el('p','lead');for(const t of['每个人放一根手指，','按住不要放。','乌云转起来，','全场静半秒，','一道金雷劈中一个人。'])ld.append(el('span',null,t));p.append(t2,ld);const g=el('div','md');g.setAttribute('role','group');g.setAttribute('aria-label','玩法');const re=()=>[...g.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===S.m));
  for(const[k,a,b]of[['one','点一个人','劈中一个，听天意'],['last','留到最后','一道道劈，剩下的赢']]){const q=btn('','',()=>{S.m=k;save();sfx.ui();re()});q.dataset.k=k;q.append(el('b',null,a),el('span',null,b));g.append(q)}re();p.append(g,btn('开始点名','pri',()=>start()))}};
let uiKey='';
function setM(m){mode=m;modeT=performance.now();B.dataset.m=m;const p=$('panel');if(m==='home'||uiKey==='home'){p.replaceChildren();VIEW[m]&&VIEW[m](p);if(m==='home'){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}}uiKey=m;
 if(m!=='hit'&&m!=='out')$('hit').className='';if(m!=='out')$('card').className='';if(m!=='champ')$('win').className='';if(m!=='wait'&&m!=='next')$('eye').classList.remove('on');if(m!=='wait'&&m!=='out'&&m!=='champ'){footK='';$('foot').replaceChildren()}
 if(m==='home'||m==='go'){say('');delete B.dataset.f;delete B.dataset.n}
 if(m==='wait'){footK='';ui.wait()}
 if(m==='storm'){ui.ring(0);B.dataset.f=1;$('foot').replaceChildren();if(A.rd===1){say(S.w==='hold'?'谁先松手，雷就劈谁':'听天由命');seq().at(1.7,()=>{if(mode==='storm')say('')})}else say('')}
 if(m==='hush')say('');
 if(m==='next')ui.next();
 if(m==='out'){delete B.dataset.f;endFoot(S.w==='hold'?'手指放上来，再来一次':'o')}
 measure()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头、气氛 ——
const FR={x:0,y:0,w:1,h:1},CA={sx:0,sy:0,c:CZ,ok:false,ex:0,ey:0};
function measure(){const w=innerWidth,h=innerHeight,p=$('panel').getBoundingClientRect();FR.x=0;FR.y=0;FR.w=w;FR.h=h;if(mode!=='home')return;if(wide())FR.w=Math.max(200,p.left+30);else{const t=($('ttl').getBoundingClientRect().bottom||60)-4;FR.y=t;FR.h=Math.max(120,p.top+26-t)}}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 云怎么转、多亮、眼睛多大：每一段戏一个样子，慢慢过去；静下来那一下很快
const MD0={sp:.05,core:.55,amb:1,key:1,dk:1,rain:.10,eyeR:1,thick:1,vig:.45,exp:1,sat:1.05,tw:1.25,c:CZ},MO=Object.assign({},MD0);
function mood(dt){const x=A.x,n=DR.length;let T,k=2.6;
 if(mode==='storm'){T={sp:mix(.18,1.25,x),core:mix(.55,1.20,x),amb:mix(.86,.60,x),key:mix(.95,.72,x),rain:mix(.35,1,x),eyeR:mix(1,.92,x),vig:mix(.48,.68,x),tw:mix(1.25,1.75,x),c:mix(CZ,2.05,x)};k=5}
 else if(mode==='hush'){T={sp:.03,core:.012,amb:.045,key:.075,dk:.10,rain:0,vig:.75,sat:.55,tw:1.75,c:2.05};k=38}
 else if(mode==='hit')T={sp:.30,core:.95,amb:.95,rain:.3};
 else if(mode==='out'||mode==='next')T={sp:.10,core:.50,amb:.80,rain:.30};
 else if(mode==='champ')T={sp:.12,core:1.65,amb:1.15,rain:0,eyeR:1.45,thick:.80,vig:.36};
 else if(mode==='wait')T={sp:.06+n*.012,core:.46,amb:.90,rain:.16};
 else T={};
 for(const q in MD0){const t=q in T?T[q]:MD0[q];MO[q]+=(t-MO[q])*(1-Math.exp(-dt*(q==='sp'&&mode!=='hush'?k*.55:k)))}
 V.rot+=MO.sp*dt;V.core=MO.core;V.amb=MO.amb;V.key=MO.key;V.dk=MO.dk;V.rain=MO.rain;V.eyeR=MO.eyeR;V.thick=MO.thick;V.vig=MO.vig;V.exp=MO.exp;V.sat=MO.sat;V.tw=MO.tw;CA.c=MO.c}
function camera(dt){const w=G.cw||innerWidth,h=G.ch||innerHeight,hm=mode==='home'||mode==='boot',q=calm.matches?0:1,E=CA.ok?1-Math.exp(-(hm?3.2:9)*dt):1;CA.ok=true;const sx=hm?(FR.x+FR.w/2)/w*2-1:0,sy=hm?1-(FR.y+FR.h/2)/h*2:0;CA.sx=mix(CA.sx,sx,E);CA.sy=mix(CA.sy,sy,E);V.sx=CA.sx;V.sy=CA.sy;
 if(hm)BG.r=clamp(Math.min(FR.w*.92,FR.h*(wide()?.86:.98))/2/(Math.min(w,h)/2)*.90,.26,.92);BG.rx=(-.50+.05*Math.sin(V.t*.41))*1;BG.ry=.13*Math.sin(V.t*.29)*q;
 // 眩晕镜头：手指那一层完全不动，底下的云越来越深
 const C=q?CA.c:CZ;V.eye=[0,0,C];V.tgt=[0,0,0];V.fov=2*Math.atan(Math.max(1,h/w)/C);
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*30;const am=A.shake+A.trem*q;V.sh=[nz1(A.shT,1)*am*.8,nz1(A.shT*1.13,7)*am];V.roll=nz1(A.shT*.7,3)*A.shake*.35}
// —— 首页：隔几秒一道雷爬到大鼓上 ——
function bigArc(v){const a=R(0,TAU),b=()=>{const r=BG.r*.98;return[Math.cos(a)*r,BG.y+Math.sin(a)*r*Math.cos(BG.rx)-.0,BG.z.x+Math.sin(a)*r*Math.sin(BG.rx)*-1]};arcA({a:()=>[Math.cos(a+.6)*.34,Math.sin(a+.6)*.34,-4.8],b,m:(p,q)=>[q[0]*.62,q[1]*.62,-2.2],L:R(.16,.34),w:.013,i:2.5+4*v,n:5,k:7,am:.15,e:.7});const p=b();lamp([p[0]*1.05,p[1]*1.05,p[2]],1.0+1.6*v,.12,9);BG.glow+=.25*v;sfx.arc(v*.6,pan(p[0]))}
function homeStep(dt){A.home-=dt;if(A.home>0)return;A.home=R(2.4,4.4);const v=R(.45,.95),n=Math.random()<.5?2:3;for(let i=0;i<n;i++)seq().at(i*R(.05,.13),()=>bigArc(v));cloudFlash(R(.8,1.5))}
function tapHome(x,y){const p=scr2([0,BG.y,BG.z.x]),r=BG.r*unit()*CZ/(CZ-BG.z.x);if(busy||Math.hypot(x-p[0],(y-p[1])*1.12)>r*1.05)return;sfx.big();haptic([24,30,16]);BG.sq.v+=11;BG.glow=Math.min(2.4,BG.glow+1.3);BG.fp=1.5;shake(.045);for(let i=0;i<3;i++)bigArc(1);cloudFlash(1.8);A.home=R(2.4,4);wave(p[0],p[1],.03,.6,.9);
 for(let i=0;i<46;i++){const a=R(0,TAU),k=BG.r*R(.15,.78);emit({x:Math.cos(a)*k,y:Math.sin(a)*k*.9,z:BG.z.x+.05,vx:Math.cos(a)*R(.2,1),vy:Math.sin(a)*R(.2,1),vz:R(1.4,3.6),g:8,dr:.6,k:3,s:R(.006,.013),st:.5,c:[.75,.82,.95],a:.6,L:R(.4,.8),fi:.02,fo:.3})}}
// 烧焦的鼓还在冒烟
let smT=0;function smoke(dt){smT-=dt;if(smT>0)return;smT=.075;for(const d of DR){if(!d.burn||d.dead||d.hot<.08||mode==='hush')continue;const[x,y]=d.top(),a=R(0,TAU),k=d.r.x*R(0,.7);emit({x:x+Math.cos(a)*k,y:y+Math.sin(a)*k,z:.04,vx:R(-.05,.05),vy:R(-.02,.12),vz:R(.12,.30),k:2,s:d.r.x*R(.20,.34),gr:.16,gd:.7,c:[.16,.125,.10].map(v=>v*(.5+d.hot)),a:.34*Math.min(1,d.hot*1.6),L:R(1.1,2.1),dr:.5,r:R(0,TAU),w:R(-.4,.4),fi:.25,fo:1})}}
let last=0;
function step(dt){V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 if(mode==='storm')stormStep(dt);else if(mode==='hush')hushStep(dt);else if(mode==='wait')waitStep(dt);else if(mode==='next')nextStep(dt);else if(mode==='champ')champStep(dt);else if(mode==='hit')A.t+=dt;else if(mode==='out')idleStep(dt);else if(mode==='home')homeStep(dt);
 if(mode!=='storm'){A.x*=Math.exp(-dt*3);A.trem*=Math.exp(-dt*20);for(const d of DR)d.fi*=Math.exp(-dt*22)}
 for(let i=DR.length-1;i>=0;i--){const d=DR[i];d.step(dt);if(mode==='hush')d.glow*=Math.exp(-dt*45),d.fp*=Math.exp(-dt*45);if(!d.land&&d.z.x>-.10){d.land=true;d.sq.v+=9;shake(.022);splash(d,.9);wave(...scr2(d.top()),.028,.55,.55);d.glow=Math.max(d.glow,1.15);cloudFlash(.55,0)}if(d.dead&&d.z.x<-3.3)DR.splice(i,1)}
 BG.z.step(dt);BG.sq.step(dt);BG.glow+=(.50-BG.glow)*(1-Math.exp(-dt*3));BG.fp+=(.80+.22*Math.sin(V.t*1.6)-BG.fp)*(1-Math.exp(-dt*3));
 arcStep(dt);smoke(dt);stepP(dt);stepC(dt);rainStep(dt);BO.a*=Math.exp(-dt*(BO.d||9));for(const f of FL){f.i*=Math.exp(-dt*f.d);if(f.n>0){f.u=(f.u||0)+dt;if(f.u>.085){f.u=0;if(--f.n>0)f.i=Math.max(f.i,f.b*R(.55,.9))}}}for(const l of LT)l.i*=Math.exp(-dt*l.d);if(FERN.age>=0)FERN.age+=dt;
 if(mode==='wait'&&S.w==='hold'&&A.st>0)ui.ring(clamp(A.st/HOLD));
 mood(dt);camera(dt)}
function frame(t){const raw=(t-last)/1000;last=t;if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));step(dt);draw();pace(raw);G.cq=Math.min(.62*G.scale,Math.sqrt(3e5/(G.cw*G.ch)))}requestAnimationFrame(frame)}
// —— 手指 ——
const TP=new Map();
const onCard=(x,y)=>{if(mode!=='out')return false;const r=$('card').getBoundingClientRect();return x>r.left&&x<r.right&&y>r.top&&y<r.bottom};
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();const x=e.clientX,y=e.clientY;if(mode==='home'){tapHome(x,y);return}if(e.pointerType==='mouse'&&S.w==='hold'&&(mode==='wait'||mode==='out'||mode==='champ')){S.w='mark';toast('用滑鼠，改成轮流点');if(mode==='wait')ui.wait();else{toWait();return}}TP.set(e.pointerId,[x,y,onCard(x,y)]);down(x,y,e.pointerId)});
// 天意那张纸和「换一张」都不挡手指：放在上面的也算一个人。只有一根、又放在纸上，是指着字在念，不算要再来
$('cdB').addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'&&mode==='out')TP.set(e.pointerId,[e.clientX,e.clientY,true])});
addEventListener('pointermove',e=>{const p=TP.get(e.pointerId);if(!p)return;p[0]=e.clientX;p[1]=e.clientY;move(p[0],p[1],e.pointerId)});
addEventListener('pointerup',e=>{if(TP.delete(e.pointerId))up(e.pointerId)});
addEventListener('pointercancel',e=>{TP.delete(e.pointerId);if(F.has(e.pointerId))broke()});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if(e.target===cv&&e.cancelable)e.preventDefault()},{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则 ——
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function setSnd(on){S.snd=on?1:0;save();const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关');audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
$('cdB').onclick=()=>{audioOn();if(mode!=='out')return;sfx.flip();haptic(8);ui.card(drawTY(),true)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden)shut()});
// 转了手机：位子照比例搬过去；手指按着就重新来
let szW=innerWidth;addEventListener('resize',()=>{const t=innerWidth!==szW;szW=innerWidth;if(t){V.ck=0;FERN.I=0;if(S.w==='hold'&&F.size)broke()}requestAnimationFrame(()=>{resize();for(const[k,d]of F){const p=TP.get(k);if(p){d.fx=p[0]/G.cw;d.fy=p[1]/G.ch}}for(const d of DR)if(!d.dead){const g=gls(d.fx*G.cw,d.fy*G.ch);d.X.to=g[0];d.Y.to=g[1];if(t){d.X.set(g[0]);d.Y.set(g[1])}}sizes();measure();if(mode==='out'){$('hit').className='';place($('card'),A.v)}else if(mode==='champ'&&alive()[0])place($('win'),alive()[0])})});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){TP.clear();if(S.w==='hold'&&F.size)broke()}});
// 开机先把每一种东西都画一次，第一次劈的时候才不会卡
function warm(){const d=new Drum(0,.3,.3,1);d.z.set(0);d.burn=1;d.hot=.5;d.glow=.5;DR.push(d);V.rain=.5;V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.sw=[0,0,.4,.2];arcA({a:()=>[0,0,-3],b:()=>[.4,.4,0]});for(let k=0;k<6;k++)emit({k,z:.2,a:.01,l:.1,L:1,s:.05});coin({x:.2,y:.2,z:.5});const f=new Fern(G.cw/2||100,G.ch/2||100,Math.min(200,G.cw||200),Math.min(200,G.ch||200));while(!f.done)f.grow();setFern(f);FERN.age=.05;FERN.I=.01;crack(100,100,.4);V.ck=.01;V.ckr=.5;BO.a=.02;trunk([.3,.3,0],1);arcStep(.02);camera(.01);draw();draw();DR.length=0;PT.length=0;CO.length=0;AR.length=0;BO.a=0;FERN.age=-1;FERN.I=0;V.ck=0;V.ray=0;V.rad=0;V.ca=0;V.wv[3]=0;V.sw[3]=0;G.clN=0;draw()}
const KEEP=[];
async function boot(){$('bSnd').setAttribute('aria-pressed',!!S.snd);$('bSnd').setAttribute('aria-label',S.snd?'声音：开':'声音：关');const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 for(const i of document.querySelectorAll('img[data-src]'))i.src=i.dataset.src;for(const u of['./ka.webp','./ni.webp','./ying.webp'])(KEEP[KEEP.length]=new Image()).src=u;
 bar.style.transform='scaleX(1)';setM('home');requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
