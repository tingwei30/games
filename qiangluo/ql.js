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
// ===== 画面 1：底子（从「吹牛骰」搬来）：光、影子、粒子、最后合成、做模型的小工具 =====
// 坐标：x 向右，y 向上，z 向屏幕下方。锣面 y=0，锣心 (0,0,0)，锣半径 1
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（爆开的光、两盏灯笼、面前那一盏） ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform sampler2D uNz,uEv;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xz;if(d.y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.5+.5;}
vec3 env(vec3 d,float f){return textureLod(uEv,oc(d),min(log2(1.+f*50.),5.)).rgb*4.*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.03;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。锣是一圈一圈车出来的，会把每盏灯拉成一道放射的光
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.5*g.x*g.x)*(1.-.6*g.y*g.y);}
vec3 env0(vec3 d,float f){vec3 L=mix(vec3(.0080,.0042,.0030),vec3(.030,.0155,.0095),smoothstep(-.60,-.03,d.y));L=mix(L,vec3(.0150,.0105,.0090),smoothstep(-.03,.55,d.y));
 // 头顶一圈灯，左前一面大柔光，右边一条，后面高处一长条，前面一小块
 {vec3 c=normalize(vec3(.05,.97,.10));float z=dot(d,c);if(z>.05){float r=length(d-c*z)/z;L+=vec3(1.,.90,.72)*1.15*smoothstep(.060+f,.022-f*.4,abs(r-.36))*(1./(1.+f*3.));}}
 L+=vec3(1.,.93,.82)*3.0*bx(d,normalize(vec3(-.66,.70,.30)),normalize(vec3(-.30,0.,-.66)),vec2(.40,.15),.05+f);
 L+=vec3(1.,.84,.58)*2.5*bx(d,normalize(vec3(.74,.60,-.26)),normalize(vec3(.26,0.,.74)),vec2(.13,.34),.05+f);
 L+=vec3(1.,.90,.72)*2.0*bx(d,normalize(vec3(.12,.58,-.80)),vec3(1.,0.,0.),vec2(.62,.075),.05+f);
 L+=vec3(1.,.80,.52)*1.3*bx(d,normalize(vec3(.22,.62,.76)),vec3(1.,0.,0.),vec2(.20,.11),.06+f);
 L+=vec3(1.,.55,.22)*.30*bx(d,normalize(vec3(-.12,-.52,.86)),vec3(1.,0.,0.),vec2(.85,.20),.30+f);
 // 贴着地平线的一圈小灯，只有从旁边看才照得到
 {float a=atan(d.x,-d.z)*1.2732,x=abs(fract(a)-.5);float w=.10+f;L+=vec3(1.,.50,.18)*1.35*smoothstep(.060+w,.02,x)*smoothstep(.11+w,.0,abs(d.y-.13))*(.10/(.10+f));}
 return L;}
void main(){vec2 p=u*2.-1.;float y=1.-abs(p.x)-abs(p.y);if(y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=vec4(env0(normalize(vec3(p.x,y,p.y)),uF)*.25,1.);}`;
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.002||s.y<.002||s.x>.998||s.y>.998||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(S,.0020+.0030*(1.-nl),sf);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1)*so;
 c+=s.alb*(mix(vec3(.150,.048,.024),vec3(.120,.112,.122),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
 c+=uKeyC*nl*sh*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.5);
 return c+s.em;}`;
// 一般的东西都用这个：位置、方向、[横, 直, 材质, 遮蔽]
const VG=HEAD+`in vec3 aP,aN;in vec4 aC;uniform mat4 uVP,uM,uSM;out vec3 vL,vW,vN,vS;out vec4 vC;
void main(){vec4 w=uM*vec4(aP,1.);vL=aP;vW=w.xyz;vN=mat3(uM)*aN;vC=aC;vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const VGS=HEAD+`in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`,FS0=HEAD+`void main(){}`;
// —— 小东西：0 光点 1 金箔 2 烟 3 火花（顺着飞的方向拉长） 4 火团 5 光圈 ——
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;uniform vec2 uBy;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=smoothstep(.35,1.3,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
 if(t>2.5&&t<3.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(S/q.w+1e-5),1.,16.);e.x*=st;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5||t>3.5&&t<4.5)k.z=(aD.y+S*dot(e,uBy)+.01)/(S*.8*(abs(uBy.x)+abs(uBy.y))+.02);
 q.xy+=e*S*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5)o=vec4(c.rgb*c.a,c.a);
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.80);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<4.5){float T=c.r;vec2 v=u*(1.+.25*T);float n=texture(uNz,v*.23+k.y+vec2(0.,T*.06)).w*.56+texture(uNz,v*.61-k.y*1.7).w*.30+texture(uNz,v*1.5+k.y*2.3).w*.14;float a=smoothstep(1.,.18,d)*smoothstep(.34,.58,n+.40*(1.-d)*(.40+T*.60)-.10)*c.a*smoothstep(0.,.6,k.z);float h=clamp(T*(1.18-.62*d)*(.16+1.62*smoothstep(.30,.72,n)),0.,1.25);vec3 e=vec3(3.5*h*h+.25*h,1.62*h*h*h,.50*pow(h,5.));o=vec4((e+vec3(.020,.015,.013)*(1.-T))*a,a*mix(.94,.86,T));}
 else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
// —— 最后合成 ——
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB,uCk;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv,uCr;uniform vec2 uRc;uniform vec3 uRy;uniform float uDg;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.*smoothstep(.06,.28,r);}
 float cb=0.,cd=0.,ct=0.;if(uCr.x>.002){float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.075*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
 if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1);
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 if(uDg>.001){vec2 z=abs(u0-.5)*2.;float e=pow(max(z.x,z.y),3.)*.6+smoothstep(.75,1.5,length(z))*.7;c=mix(c,c*vec3(1.05,.34,.24)+vec3(.12,.006,.002),clamp(e*uDg,0.,1.)*.8);}
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=aces(c);c=pow(c,vec3(1./2.2));
 c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*vec3(.20,.145,.075);c*=1.-.72*cd;c+=cb*vec3(.95,.80,.55)*.62*(1.-.5*c);
 c=mix(c,c*c*(3.-2.*c),.18);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
// 细纹：开机时算一次，R G B 高低起伏，A 云雾；四边接得起来
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

// —— 做模型的小工具 ——
class Mesh{
 constructor(){this.v=[];this.i=[]}
 vt(p,n,u=0,v=0,m=0,ao=1){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m,ao);return this.v.length/10-1}
 q(a,b,c,d){this.i.push(a,b,c,c,b,d);return this}
 // 一条轮廓绕 y 轴转一圈：[半径, 高, 材质, 遮蔽]，从下往上。转折大的地方是硬边，小的地方磨圆
 lathe(P,n=48,o={}){const L=P.length,T=[],cr=o.cr==null?.72:o.cr;for(let i=0;i<L-1;i++){const dx=P[i+1][0]-P[i][0],dy=P[i+1][1]-P[i][1],l=Math.hypot(dx,dy)||1;T.push([dy/l,-dx/l])}
  for(let i=0;i<L-1;i++){const N=[-1,1].map(e=>{const a=T[i],b=T[i+e];if(!b||a[0]*b[0]+a[1]*b[1]<cr)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y)||1;return[x/l,y/l]}),r0=[];
   for(let e=0;e<2;e++){const p=P[i+e];for(let k=0;k<=n;k++){const a=k/n*TAU,s=Math.sin(a),c=Math.cos(a),r=p[0]*(o.f?o.f(a,p[1]):1);r0.push(this.vt([s*r,p[1],c*r],[s*N[e][0],N[e][1],c*N[e][0]],k/n,p[1],P[i][2]??(o.m||0),p[3]??1))}}
   for(let k=0;k<n;k++)this.q(r0[k],r0[k+1],r0[n+1+k],r0[n+2+k])}return this}
 // 倒角的方块
 box(a,b,m=0,r=.01,ao=1){const c=[0,1,2].map(i=>(a[i]+b[i])/2),h=[0,1,2].map(i=>Math.max(r,(b[i]-a[i])/2)),K={},S=[-1,1],pt=(s,k)=>{const id=s.join()+k;if(K[id]==null){const n=[0,0,0];n[k]=s[k];K[id]=this.vt([0,1,2].map(i=>c[i]+s[i]*(h[i]-(i===k?0:r))),n,0,0,m,ao)}return K[id]};
  for(let k=0;k<3;k++){const u=(k+1)%3,w=(k+2)%3,mk=(s,x,y)=>{const q=[0,0,0];q[k]=s;q[u]=x;q[w]=y;return q};for(const s of S){this.q(pt(mk(s,-1,-1),k),pt(mk(s,1,-1),k),pt(mk(s,-1,1),k),pt(mk(s,1,1),k));for(const t of S)this.q(pt(mk(s,t,-1),k),pt(mk(s,t,1),k),pt(mk(s,t,-1),u),pt(mk(s,t,1),u))}}
  for(const x of S)for(const y of S)for(const z of S)this.i.push(pt([x,y,z],0),pt([x,y,z],1),pt([x,y,z],2));return this}
 add(o,M){const b=this.v.length/10,v=o.v;for(let k=0;k<v.length;k+=10){const p=M4.pt(M,[v[k],v[k+1],v[k+2]]),n=V3.nz(M4.dir(M,[v[k+3],v[k+4],v[k+5]]));this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],v[k+6],v[k+7],v[k+8],v[k+9])}for(const i of o.i)this.i.push(i+b);return this}
 up(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:this.i.length,b}}}
const arc=(r0,y0,r1,y1,bu,n=5,m,ao)=>{const o=[];for(let i=0;i<=n;i++){const t=i/n,s=Math.sin(t*PI)*bu;const dx=r1-r0,dy=y1-y0,l=Math.hypot(dx,dy)||1;o.push([r0+dx*t+dy/l*s,y0+dy*t-dx/l*s,m,ao])}return o};
const ball=(r,n=10,m=0)=>new Mesh().lathe(Array.from({length:7},(_,i)=>{const a=-PI/2+i/6*PI;return[Math.cos(a)*r,Math.sin(a)*r,m]}),n,{cr:-1});
const beads=(M,n,R0,y,r,m=0)=>{const b=ball(r,8,m);for(let k=0;k<n;k++){const a=k/n*TAU;M.add(b,M4.T(Math.sin(a)*R0,y,Math.cos(a)*R0))}return M};
function tube(P,L,r,n=8){const M=new Mesh();let u=[1,0,0];P.forEach((p,i)=>{const t=V3.nz(V3.sub(P[Math.min(P.length-1,i+1)],P[Math.max(0,i-1)]));u=V3.nz(V3.add(u,t,-V3.dot(u,t)));const w=V3.x(t,u);for(let k=0;k<=n;k++){const a=k/n*TAU,d=[0,1,2].map(j=>u[j]*Math.cos(a)+w[j]*Math.sin(a));M.vt(V3.add(p,d,r),d,k/n,L[i],0,1);if(i&&k<n){const b=i*(n+1)+k;M.q(b-n-1,b-n,b,b+1)}}});return M}
// —— 粒子 ——
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
// —— 开机 ——
const SHW=1280,SHH=1536;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
// 影子：显卡自己会比对深浅。少数手机不会，会全黑。开机先试一次，不行就换成自己比
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
function refl(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.rf&&G.rf.w===w&&G.rf.h===h)return G.rf;if(G.rf){gl.deleteTexture(G.rf.t);gl.deleteFramebuffer(G.rf.f);gl.deleteRenderbuffer(G.rf.d)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);return G.rf={w,h,t,f,d}}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
// ===== 画面 2：大铜锣、锣槌、手印盘、桌子、金沙、锣面的震动 =====
// 锣面的起伏（从锣心到边）：中间一块鼓起来的脐，外圈一条低一点的花纹带，最外面一圈圆边
const GY=r=>.030*(1-r*r)+.040*ss(.405,.355,r)-.012*ss(.795,.807,r)*ss(.935,.923,r)+.017*Math.exp(-Math.pow((r-.957)/.019,2));
const GYS=`float gy(float r){return .030*(1.-r*r)+.040*smoothstep(.405,.355,r)-.012*smoothstep(.795,.807,r)*smoothstep(.935,.923,r)+.017*exp(-pow((r-.957)/.019,2.));}
float ged(float r){return smoothstep(.985,.80,r);}`;
const PAT=`float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float hui(vec2 p){p=fract(p);float d=1e3;vec2 P[8]=vec2[8](vec2(-.02,.09),vec2(.86,.09),vec2(.86,.91),vec2(.14,.91),vec2(.14,.37),vec2(.60,.37),vec2(.60,.65),vec2(.38,.65));for(int i=0;i<7;i++)d=min(d,seg(p,P[i],P[i+1]));return min(d,seg(p,vec2(.86,.09),vec2(1.02,.09)));}
float smn(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// 手掌：手指朝 +y。小于 0 是手里面
vec2 fing(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;float t=dot(q,d)/dot(d,d);float e=length(q-d*clamp(t,0.,1.))-r;float k=min(abs(t-.30),abs(t-.68))*length(d);return vec2(e,e<0.?k:9.);}
vec2 palm(vec2 p){vec2 q=abs(p-vec2(.03,-.29))-vec2(.095,.115);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.195,k=9.;vec2 f=fing(p,vec2(-.175,-.10),vec2(-.255,.44),.076);d=smn(d,f.x,.030);k=min(k,f.y);f=fing(p,vec2(-.030,-.06),vec2(-.050,.60),.080);d=smn(d,f.x,.030);k=min(k,f.y);f=fing(p,vec2(.120,-.08),vec2(.155,.51),.077);d=smn(d,f.x,.030);k=min(k,f.y);f=fing(p,vec2(.255,-.16),vec2(.350,.30),.067);d=smn(d,f.x,.035);k=min(k,f.y);
 f=fing(p,vec2(-.13,-.42),vec2(-.480,-.06),.088);d=smn(d,f.x,.07);if(p.x<-.24)k=min(k,abs(dot(p-vec2(-.365,-.18),normalize(vec2(-.35,.36)))));
 float a=abs(length(p-vec2(-.40,-.47))-.335);if(p.x>-.24&&p.y<-.14)k=min(k,a);a=abs(length(p-vec2(.10,.42))-.66);if(p.x>-.19&&p.x<.27&&p.y<-.1)k=min(k,a);a=abs(length(p-vec2(.09,.30))-.455);if(p.x>-.13&&p.x<.32&&p.y<.0)k=min(k,a);return vec2(d,k);}
`;
// —— 锣面的震动：一张 224×224 的小图，每一步算一次波。边是钉住的，波会弹回来 ——
const WN=224,WS=2.1,FWV=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uW;uniform vec4 uHt[4];void main(){ivec2 i=ivec2(gl_FragCoord.xy);
#define T(x,y) texelFetch(uW,i+ivec2(x,y),0).r
 vec2 c=texelFetch(uW,i,0).rg,p=(u-.5)*2.1;float r=length(p);if(r>1.03){o=vec4(0.);return;}float l=(4.*(T(1,0)+T(-1,0)+T(0,1)+T(0,-1))+T(1,1)+T(-1,1)+T(1,-1)+T(-1,-1)-20.*c.r)/6.;
 float h=c.r+(c.r-c.g)*.9984+.42*l;for(int k=0;k<4;k++){vec4 a=uHt[k];if(a.z!=0.){vec2 d=p-a.xy;h-=a.z*exp(-dot(d,d)/(a.w*a.w));}}
 h*=.99985*smoothstep(1.02,.985,r);o=vec4(h,c.r,0.,1.);}`,
 FWG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uW;uniform float uF;float H(ivec2 i){vec2 c=texelFetch(uW,clamp(i,ivec2(0),ivec2(${WN-1})),0).rg;return mix(c.g,c.r,uF);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float s=${(WN/WS/8).toFixed(5)},a=H(i+ivec2(-1,-1)),b=H(i+ivec2(0,-1)),c=H(i+ivec2(1,-1)),d=H(i+ivec2(-1,0)),e=H(i+ivec2(1,0)),f=H(i+ivec2(-1,1)),g=H(i+ivec2(0,1)),h=H(i+ivec2(1,1));o=vec4((c+2.*e+h-a-2.*d-f)*s,(f+2.*g+h-a-2.*b-c)*s,H(i),1.);}`;
// —— 锣 ——
const VGO=HEAD+GYS+`in vec3 aP,aN;in vec4 aC;uniform mat4 uVP,uM,uSM;uniform sampler2D uWh;uniform vec4 uGo;out vec3 vL,vW,vN,vS;out vec4 vC;
void main(){float r=length(aP.xz);vec4 h=textureLod(uWh,aP.xz/2.1+.5,0.);vec3 p=aP;p.y+=h.z*uGo.y*ged(r)*step(-.02,aP.y);vec4 w=uM*vec4(p,1.);vL=aP;vW=w.xyz;vN=mat3(uM)*aN;vC=aC;vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FGO=HEAD+ENV+SHD+PAT+GYS+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform sampler2D uWh,uRef;uniform vec2 uRes;uniform float uRk;uniform vec4 uGo,uMk[2];
vec3 er(vec3 d,float f){float c=cos(uGo.z),s=sin(uGo.z);d.xz=mat2(c,s,-s,c)*d.xz;return env(d,f);}
void main(){vec2 p=vL.xz;float R=length(p),an=atan(p.x,p.y);vec3 V=normalize(uCam-vW),N=normalize(vN);vec2 rd=p/max(R,1e-4),td=vec2(-rd.y,rd.x);Sf s;s.em=vec3(0.);s.ao=vC.w;s.alb=vec3(.004,.002,.001);
 vec4 n1=texture(uNz,p*.62+.13),n2=texture(uNz,p*2.7+.4),n3=texture(uNz,p*9.);bool top=vL.y>-.03&&R<.985;float fA=0.,sp=.10,bp=0.;vec2 tilt=vec2(0.);
 vec3 brass=vec3(1.,.690,.300),dark=vec3(.36,.195,.080);s.F0=brass*(.92+.3*(n1.x-.5));s.ro=.20+.08*(n2.y-.5);
 if(top){
  fA=smoothstep(.396,.412,R)*smoothstep(.800,.790,R);float bo=smoothstep(.366,.352,R),bd=smoothstep(.802,.808,R)*smoothstep(.930,.922,R);
  // 锣面：一锤一锤敲出来的浅坑，一圈一圈排开；再车几圈亮边
  if(fA>0.){float w=.0485,k=(R-.40)/w,i=floor(k),n=floor(6.2831853*(.40+(i+.5)*w)/w),a=an/6.2831853*n+fract(i*.618)*1.;vec2 c=vec2(fract(a)-.5,fract(k)-.5),id=vec2(floor(a),i);float h1=h11p(id),h2=h11p(id+7.3);c+=(vec2(h1,h2)-.5)*.30;float dd=length(c),m=smoothstep(.62,.30,dd);tilt+=(td*c.x+rd*c.y)*-.62*m*(.65+.7*h2)*fA;s.ro+=.05*(h1-.5);
   float ln=texture(uNz,vec2(R*1.7,.31)).x*.6+texture(uNz,vec2(R*7.,.77)).x*.4,ring=smoothstep(.0045,.0015,abs(R-.425))+smoothstep(.0045,.0015,abs(R-.772))+smoothstep(.003,.001,abs(R-.600))*.8;
   float pat=smoothstep(.34,.72,n1.w*.7+ln*.35);s.F0=mix(brass*vec3(.86,.80,.72),dark*1.35,pat*.62*fA);s.F0=mix(s.F0,brass,clamp(ring,0.,1.));s.ro=mix(s.ro,.27+.12*n2.x,fA);s.ao*=1.-.18*fA*smoothstep(.30,.55,dd);sp=mix(sp,.36,fA);}
  // 花纹带：黑底，描金的回纹
  if(bd>0.){vec2 h=vec2(an/6.2831853*64.,(R-.824)/.082);float d=-1.;if(h.y>0.&&h.y<1.)d=.095-hui(h);d=max(d,(.0022-abs(R-.814))*12.);d=max(d,(.0022-abs(R-.916))*12.);float px=max(fwidth(d),1e-4),g=smoothstep(-px*.7,px*.7,d);s.alb=mix(s.alb,vec3(.0085,.0052,.0040),bd);s.F0=mix(s.F0,mix(vec3(.050,.040,.034),brass,g),bd);s.ro=mix(s.ro,mix(.24,.20,g),bd);sp=mix(sp,.20,bd);s.em+=g*bd*vec3(1.,.56,.17)*uGo.w;}
  // 锣脐：磨得最亮
  {float m=bo;s.F0=mix(s.F0,brass*(.96+.2*(n2.x-.5)),m);s.ro=mix(s.ro,.105+.07*n1.y,m);sp=mix(sp,.13,m);float g=smoothstep(.0035,.001,abs(R-.300))+smoothstep(.0025,.0008,abs(R-.284));s.F0*=1.-.65*clamp(g,0.,1.)*m;}
  float gr=smoothstep(.016,.0,abs(R-.384));s.ao*=1.-.55*gr;s.F0*=1.-.35*gr;s.em+=vec3(1.,.50,.13)*gr*uGo.w*.55;
  vec4 h=texture(uWh,p/2.1+.5);tilt-=h.xy*uGo.y*ged(R);tilt+=(n3.xy-.5)*.030+(n2.zw-.5)*.035;}
 N=normalize(N+vec3(tilt.x,0.,tilt.y));{vec3 dx=dFdx(N),dy=dFdy(N);s.ro=pow(s.ro*s.ro*s.ro*s.ro+min(.35*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
 float nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-s.ro),s.F0)-s.F0)*fr;
 // 一圈圈车过的铜：反光沿着半径拉长
 vec3 E=vec3(0.);float ws=0.;for(int i=-3;i<=3;i++){float t=float(i)/3.,w=exp(-t*t*1.5);vec3 n=normalize(N+vec3(rd.x,0.,rd.y)*t*sp);E+=er(reflect(-V,n),s.ro*.55)*w;ws+=w;}E/=ws;vec3 Rv=reflect(-V,N);
 if(uRk>0.&&top){vec2 k=gl_FragCoord.xy/uRes+vec2(N.x,-N.z)*.10;float w=.0035+s.ro*.030;vec4 r=vec4(0.);float wt=0.;for(int i=-2;i<=2;i++){float t=float(i)/2.,z=1.-.6*t*t;r+=texture(uRef,k+vec2(w*t*.4,w*t))*z;wt+=z;}r/=wt;E=mix(E,r.rgb,r.a*.85);}
 E+=lan(vW,Rv,s.ro+.10)*1.7;float sh=shadow(vS,.0022,1.4),nl=max(dot(N,uKey),0.);vec3 H=normalize(V+uKey);
 // 沿着半径拉长的主光
 float th=dot(H.xz,rd),tb=dot(H.xz,td),nh=max(dot(N,H),0.);float ax=.42+.3*s.ro,ay=.10+.5*s.ro;vec2 tl=vec2(dot(N.xz,rd),dot(N.xz,td));float e=(pow((th-tl.x)/ax,2.)+pow((tb-tl.y)/ay,2.))/max(nh*nh,.01);float hi=exp(-e)*1.6;
 vec3 c=F*E*mix(s.ao,1.,.25);c+=s.alb*(vec3(.13,.11,.11)*uAmb+dif(vW,N)*1.2)*s.ao+F*dif(vW,N)*.10;c+=uKeyC*nl*sh*F*hi*mix(.35,1.,fA)*.50;c*=mix(.70,1.,sh);
 // 字底下压暗，字才看得清楚
 for(int i=0;i<2;i++){vec4 k=uMk[i];if(k.z>0.){vec2 q=abs((p-vec2(0.,k.x))/vec2(k.y,k.y));float d=length(max(q-.50,0.));c*=1.-k.z*smoothstep(.75,.0,d);}}
 o=vec4(c*uDim+s.em,1.);}`.replace('void main(){vec2 p=vL.xz',`float h11p(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 p=vL.xz`);
// —— 一般的东西。材质（vC.z）：0 亮金 1 老金 2 黑漆 3 红丝绳 4 锣槌头的白毡 5 锣架的黑漆描金 6 手印盘 ——
const FG=HEAD+ENV+SHD+PAT+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;uniform mat4 uM;
void main(){vec3 N=normalize(vN);int m=int(vC.z+.5);vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 q1=tri(vL*1.9,aw)-.5,q2=tri(vL*7.3+.37,aw)-.5;Sf s;s.ao=vC.w;s.em=vec3(0.);s.alb=vec3(0.);s.F0=vec3(.045);s.ro=.3;float bp=.02;vec3 G=vec3(1.,.70,.285);
 if(m<=1){bool ol=m==1;s.F0=(ol?vec3(.84,.50,.19):vec3(1.,.715,.30))*(.94+.35*q1.x);s.F0=mix(s.F0*vec3(.55,.36,.22),s.F0,smoothstep(.15,.85,s.ao));s.ro=(ol?.34:.20)+q1.z*.10+q2.y*.05;bp=ol?.045:.016;}
 else if(m==2||m==5||m==6){float g=q1.x+q2.y*.5;s.alb=vec3(.0085,.0048,.0042)*(1.+g);s.F0=vec3(.040);s.ro=.090+.05*q1.z;bp=.004;float k=0.;vec3 e=G;
  if(m==5){vec2 h=vec2(vC.x*96.,(vC.y-.18)/.64);float d=-1.;if(h.y>0.&&h.y<1.)d=.090-hui(h);float px=max(fwidth(d),1e-4);k=smoothstep(-px*.7,px*.7,d);}
  // 手印：一条一条金线照着手的样子排，像刻上去的。uX：x 亮多少（负的是红） y 手看得见多少 z 圈亮多少
  if(m==6){vec2 q=vec2(vL.x,-vL.z);float r=length(q);vec2 h=palm(q*1.03+vec2(.02,.055));float d=h.x,px=max(fwidth(d),1e-4);float g=smoothstep(px*.7,-px*.7,d)*smoothstep(.0085-px,.0085+px,h.y);float ot=smoothstep(px,-px,abs(d-.045)-.0055);bp=.0;{vec2 e=vec2(dFdx(d),dFdy(d))/px;float ed=smoothstep(-.050,.0,d)*smoothstep(.004,-.002,d);N=normalize(N+mat3(uM)*vec3(0.));s.ao*=1.-.30*uX.y*smoothstep(.045,.0,abs(d));q2.y+=ed*.5;}k=max(g,ot*.8)*uX.y;float rg=smoothstep(.012,.007,abs(r-.900))+smoothstep(.006,.002,abs(r-.862));k=max(k,rg);
   vec3 lc=uX.x>=0.?vec3(1.,.60,.19):vec3(1.,.085,.045);s.em+=lc*((g*.75+ot)*uX.y*abs(uX.x)*.95+rg*max(abs(uX.x)*.8,uX.z)+exp(-max(d,0.)*9.)*abs(uX.x)*uX.y*.055);s.alb+=lc*abs(uX.x)*.006;}
  s.alb*=1.-k;s.F0=mix(s.F0,e*(.90+.4*q1.y),k);s.ro=mix(s.ro,.235+.12*q2.x,k);bp=mix(bp,.03,k);}
 else if(m==3){float t=sin(vC.y*230.+vC.x*18.85);s.alb=vec3(.34,.012,.008)*(.55+.45*t)*(1.+q2.x);s.ro=.46;s.F0=vec3(.05);bp=.08;}
 else if(m==4){float a=vC.x*6.2831853,y=vL.y*1.,t=sin(a*2.+y*118.)*sin(a*2.-y*118.),f=pow(1.-abs(dot(N,normalize(uCam-vW))),2.);s.alb=vec3(.66,.565,.415)*(.78+.24*t+.50*q2.x+.30*q1.y)*(1.+.7*f);s.ro=.88;s.F0=vec3(.025);bp=.16;}
 N=normalize(N+(q1*.6+q2*.75)*bp*2.);s.N=N;o=vec4(lit(s,vW,vS,1.2)*uDim,1.);}`;
// —— 桌子：黑漆，一层一层的水波（青海波），中间一圈金线，十字金线分出每个人的地盘。uPl：四个角的光 ——
const FT=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uPl[4],uPc[4],uTt;
float sei(vec2 p){p=vec2(p.x,-p.y)*3.1;float j0=ceil((p.y-1.)*2.);for(int k=0;k<5;k++){float j=j0+float(k),m=mod(j,2.);vec2 c=vec2(2.*floor((p.x-m)*.5+.5)+m,j*.5);float d=length(p-c);if(d<1.)return .024-min(min(abs(d-.955),abs(d-.72)),min(abs(d-.475),abs(d-.23)));}return -1.;}
void main(){vec2 p=vW.xz;float R=length(p);vec4 a=texture(uNz,p*.37+.2),b=texture(uNz,p*1.9+.6),c=texture(uNz,p*7.1);Sf s;s.em=vec3(0.);s.ao=1.;s.alb=vec3(.0058,.0040,.0038)*(1.+.5*(a.x-.5));s.F0=vec3(.043);s.ro=.060+.035*b.y;vec3 gc=vec3(1.,.70,.285);
 float d=-1.,w=sei(vec2(p.x,p.y));float pw=max(fwidth(p.x)*3.1,1e-4),gw=smoothstep(-pw,pw,w)*.17;d=max(d,.0055-abs(R-1.345));d=max(d,.0018-abs(R-1.372));
 {float l=min(uTt.x>.5&&uTt.z<.5?abs(p.x):9.,uTt.y>.5?abs(p.y):9.);if(uTt.z>.5&&p.y>0.)l=min(l,abs(p.x));if(uTt.w>.5&&p.x>0.)l=min(l,abs(p.y));if(R>1.36)d=max(d,.0042-l);gw*=smoothstep(.02,.035,l);}
 float px=max(fwidth(d),1e-4),gd=max(smoothstep(-px*.6,px*.6,d),gw*smoothstep(1.375,1.385,R));
 s.alb*=1.-gd;s.F0=mix(s.F0,gc*(.70+.5*b.x),gd);s.ro=mix(s.ro,.24+.10*c.y,gd);
 for(int i=0;i<4;i++){vec4 z=uPl[i];if(z.z<=0.)continue;float r=max(length(p-z.xy)-z.z,0.);s.ao*=1.-.75*exp(-r*11.);s.em+=uPc[i].rgb*uPc[i].a*(exp(-r*3.2)*.050+gd*exp(-r*1.5)*.55);}
 {float r=max(R-1.24,0.);s.ao*=1.-.80*exp(-r*8.);}
 vec3 V=normalize(uCam-vW),N=normalize(vec3((a.x-.5)*.004,1.,(a.y-.5)*.004)),H=normalize(V+uKey),Rf=reflect(-V,N);s.N=N;float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(vS,.0022,2.),fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-s.ro),s.F0)-s.F0)*fr;
 vec3 E=env(Rf,s.ro*.7+gd*.22)+lan(vW,Rf,s.ro+.08)*1.6;vec3 cc=F*E*mix(s.ao,1.,.45)*mix(.85,1.5,gd);cc+=s.alb*(vec3(.120,.108,.112)*uAmb+dif(vW,N)*1.25)*s.ao+F*gd*dif(vW,N)*.14;cc+=uKeyC*nl*sh*(s.alb*.34+F*min(ggx(max(dot(N,H),0.),max(s.ro,.16)),6.)*.14)*mix(s.ao,1.,.4);cc+=gd*gc*.020*uAmb*sh;
 cc+=vec3(1.,.60,.28)*.0085*uAmb*exp(-R*R*.30)*mix(.55,1.,sh)*s.ao;cc*=smoothstep(5.2,1.9,R)*.94+.06;o=vec4(cc*uDim+s.em,1.);}`;
// —— 金沙：两万多颗。平常排成声音的花纹；一敲就飞起来，落下来排成另一个花纹。每一颗自己算自己在哪里 ——
const VDU=HEAD+GYS+`in vec4 aP;in vec4 aN;uniform mat4 uVP;uniform sampler2D uWh;uniform vec4 uGo,uSd,uHp;uniform vec3 uCam;uniform float uPx,uT;out vec4 c;out float k0;
// uSd：x 炸了几秒（负的是没炸） y 平常抖多少 z 全部看得见多少 w 飞多高；uHp：敲在哪里、波要走多久、散开多少
void main(){vec2 A=aP.xy,B=aP.zw;vec4 s=aN;float w=textureLod(uWh,A/2.1+.5,0.).z*uGo.y*ged(length(A)),g=8.5;vec3 p=vec3(A.x,gy(length(A))+w+.003,A.y);float air=0.,spin=0.;
 float tl=uSd.x-length(A-uHp.xy)*uHp.z-s.w*.035;if(uSd.x>=0.&&tl>0.){float d0=length(A-uHp.xy),T=mix(.42,2.05,pow(s.x,1.7))*uSd.w*mix(1.10,.72,clamp(d0*.6,0.,1.)),k=tl/T,yb=gy(length(B))+.003;
  if(k<1.){float e=k*k*(3.-2.*k);vec2 o=(A-uHp.xy)/max(d0,.06);p.xz=mix(A,B,e)+o*sin(3.14159*k)*uHp.w*(.25+.75*s.y)+vec2(-o.y,o.x)*sin(3.14159*k)*(s.z-.5)*.35;p.y=mix(p.y,yb,k)+.5*g*T*tl-.5*g*tl*tl;air=1.;spin=tl*(9.+22.*s.y);}
  else{float q=tl-T,h=.085*s.y*exp(-q*7.)*abs(sin(q*(17.+6.*s.z)));vec2 dr=(vec2(s.z,s.w)-.5)*.10*exp(-q*6.);p=vec3(B.x+dr.x,yb+h+textureLod(uWh,B/2.1+.5,0.).z*uGo.y*ged(length(B)),B.y+dr.y);spin=q*5.*exp(-q*3.);}}
 else{float j=uSd.y*(.35+.65*s.y);p.y+=j*.05*abs(sin(uT*(31.+17.*s.z)+s.w*6.28));p.xz+=j*.006*vec2(sin(uT*47.+s.x*90.),cos(uT*41.+s.z*70.));}
 vec4 q=uVP*vec4(p,1.);gl_Position=q;float r=mix(.0022,.0050,s.y*s.y)*uPx/max(q.w,.05)*2.;float a=min(1.,60./max(r,1.));k0=smoothstep(14.,46.,r);gl_PointSize=clamp(r,1.6,60.);
 // 每一颗的小平面转来转去，对到光就亮一下
 vec3 n=normalize(vec3(sin(s.x*61.+spin),1.2+cos(s.z*37.+spin*1.3),cos(s.w*53.-spin*.8))),V=normalize(uCam-p),H=normalize(V+normalize(vec3(-.46,.80,.40)));float gl=pow(max(dot(n,H),0.),26.),tw=.6+.4*sin(uT*(.5+s.w*1.7)+s.x*40.);
 vec3 b=mix(vec3(1.,.60,.20),vec3(1.,.82,.46),s.z);c=vec4(b*(.30+.38*s.y+4.2*gl*tw+air*.25)*uSd.z,min(1.,r/1.6)*uSd.z*mix(1.,.30,k0));if(uSd.z<=.001)gl_Position=vec4(2.,2.,2.,1.);}`;
const FDU=HEAD+`in vec4 c;in float k0;out vec4 o;uniform float uDim,uAmb,uGl;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);float a=smoothstep(1.,mix(.55,.15,k0),d)*c.a;if(a<.02)discard;vec3 q=c.rgb*(.62+.55*(1.-d))*(uAmb*.75+uGl)*uDim;o=vec4(q*a,a);}`;
// —— 锣上跳出来的字：两份，一份朝下、一份朝上 ——
const VZ=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uZ,uZc;out vec2 u;out vec2 q;void main(){q=aP*2.-1.;vec2 p=q*uZ.w;float c=cos(uZ.z),s=sin(uZ.z);p=mat2(c,-s,s,c)*p;u=(uZc.xy+vec2(aP.x,1.-aP.y))/vec2(4.,2.);gl_Position=uVP*vec4(uZ.x+p.x,uZc.z,uZ.y-p.y,1.);}`;
const FZ=HEAD+`in vec2 u,q;out vec4 o;uniform sampler2D uZi;uniform vec4 uZk;void main(){vec4 t=texture(uZi,u);vec3 z=t.rgb/max(t.a,.02);float l=max(z.r,z.g),y=clamp((z.g-.10)/.62,0.,1.);vec3 c=mix(vec3(.90,.36,.075),vec3(1.,.80,.40),smoothstep(.0,.62,y));c=mix(c,vec3(1.,.95,.78),smoothstep(.62,1.,y));c*=smoothstep(.12,.52,l);o=vec4(c*uZk.x*t.a*uZk.w,t.a*uZk.w);}`;
// —— 背后：全暗。慢动作的时候高处有一团暖光，金沙才看得出一层一层 ——
const FR0=HEAD+NOI+`in vec2 u;out vec4 o;uniform mat4 uIV;uniform vec3 uCam;uniform float uT,uAmb;uniform vec4 uBk;
void main(){vec4 a=uIV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam);vec3 c=mix(vec3(.0050,.0024,.0018),vec3(.0014,.0011,.0016),smoothstep(-.1,.6,d.y))*uAmb;
 if(uBk.x>.001){float g=smoothstep(-.02,.22,d.y)*exp(-pow(max(d.y-uBk.y,0.)*2.1,2.));c+=vec3(1.,.42,.12)*uBk.x*.42*g*(.7+.6*vn(d.xz*3.+uT*.05));}o=vec4(c,1.);}`;
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
const qa=(a,t)=>{const s=Math.sin(t/2);return[a[0]*s,a[1]*s,a[2]*s,Math.cos(t/2)]};
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qM=(q,p,s=1)=>{const[x,y,z,w]=q;return new Float32Array([(1-2*(y*y+z*z))*s,2*(x*y+z*w)*s,2*(x*z-y*w)*s,0,2*(x*y-z*w)*s,(1-2*(x*x+z*z))*s,2*(y*z+x*w)*s,0,2*(x*z+y*w)*s,2*(y*z-x*w)*s,(1-2*(x*x+y*y))*s,0,p[0],p[1],p[2],1])};
const inv4=m=>{const o=new Float32Array(16),a=m,b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]],d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
 o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o};
const KEYD=V3.nz([-.46,.80,.40]),YT=-.27,ML=.86,MH=.140;        // 主光的方向；桌面多低；锣槌多长；锣槌头多粗
const MD={};
function models(){
 // 锣：从边走到中心，细的地方多切几圈，波纹才圆
 {const M=new Mesh(),P=[[.962,-.250,1,.35],[.972,-.262,0,.5],[.986,-.255,0,.6],[.997,-.14,0,.8],[1.0,-.045,0],[.999,-.022,0]];const rs=[];for(let r=.993;r>.925;r-=.0065)rs.push(r);for(let r=.925;r>.80;r-=.0125)rs.push(r);for(let r=.80;r>.42;r-=.0125)rs.push(r);for(let r=.42;r>.345;r-=.0062)rs.push(r);for(let r=.345;r>.02;r-=.018)rs.push(r);rs.push(.0001);for(const r of rs)P.push([r,GY(r),0]);M.lathe(P,200,{cr:.2});MD.gong=M.up()}
 // 锣架：黑漆描金的一圈木头，金珠，红丝绳把锣吊在中间
 {const M=new Mesh(),a=M.v.length/10;M.lathe([[1.300,YT,5,.35],[1.312,-.215,5],[1.306,-.150,5],[1.290,-.128,5]],144,{cr:.4});for(let k=a;k<M.v.length/10;k++)M.v[k*10+7]=(M.v[k*10+1]-YT)/.142;
  M.lathe([[1.290,-.128,0,.8],[1.284,-.112,0],[1.268,-.104,0],[1.250,-.108,0]],144);{const c=M.v.length/10;M.lathe([[1.250,-.108,5],[1.120,-.108,5]],144);for(let k=c;k<M.v.length/10;k++)M.v[k*10+7]=(1.262-Math.hypot(M.v[k*10],M.v[k*10+2]))/.155}
  M.lathe([[1.120,-.108,0],[1.100,-.103,0],[1.082,-.112,0],[1.074,-.130,0]],144);M.lathe([[1.074,-.130,2,.7],[1.070,-.20,2,.4],[1.072,YT,2,.15]],144);
  const st=ball(.024,14,0);for(let k=0;k<16;k++){const t=(k+.5)/16*TAU;M.add(st,M4.T(Math.sin(t)*1.092,-.098,Math.cos(t)*1.092))}
  for(let k=0;k<16;k++)for(const d of[-1,1]){const t=(k+.5)/16*TAU,t2=t+d*TAU/32*.92,A=[Math.sin(t)*1.080,-.090,Math.cos(t)*1.080],Bb=[Math.sin(t2)*.982,-.030,Math.cos(t2)*.982],P=[],L=[];for(let i=0;i<=6;i++){const u=i/6;P.push([mix(A[0],Bb[0],u),mix(A[1],Bb[1],u)-.006*Math.sin(PI*u),mix(A[2],Bb[2],u)]);L.push(u*.11)}const T=tube(P,L,.0072,7);for(let i=8;i<T.v.length;i+=10)T.v[i]=3;M.add(T,M4.I())}
  MD.stand=M.up()}
 // 锣槌：竖着做，柄的尾巴在 y=0，头在 y=ML
 {const M=new Mesh(),r=.0205;M.lathe([[.0001,-.052,0],[.020,-.048,0],[.031,-.030,0],[.031,-.012,0],[.022,.002,0]],28);M.lathe([[r,.0,2],[r*1.06,.20,2],[r*.92,.50,2],[r*.84,ML-.13,2]],24);for(const y of[.075,.095,.30,.32,.56])M.lathe([[r*.95,y-.007,0,.6],[r+.0065,y-.004,0],[r+.0065,y+.004,0],[r*.95,y+.007,0,.6]],24);
  M.lathe([[.018,ML-.165,0,.6],[.040,ML-.160,0],[.066,ML-.146,0],[.078,ML-.128,0],[.080,ML-.112,0,.6]],36);{const Q=[];for(let i=0;i<=16;i++){const t=i/16,y=mix(-.118,.118,t);Q.push([MH*Math.pow(Math.max(0,1-Math.pow(Math.abs(y)/.150,3.2)),.5)*(1+.035*Math.cos(t*TAU*2)),ML+y,4,mix(.55,1,Math.sin(PI*clamp(t,.04,.96)))])}M.lathe(Q,44,{cr:.2})}
  M.lathe([[.078,ML+.110,0,.6],[.078,ML+.126,0],[.060,ML+.146,0],[.030,ML+.158,0],[.0001,ML+.162,0]],36);MD.mal=M.up()}
 // 手印盘：半径 1，用的时候再缩放
 {const M=new Mesh();M.lathe([[1.0,0,2,.4],[1.004,.075,2,.8],[.985,.105,0],[.955,.118,0],[.930,.112,0],[.918,.098,0,.8]],96);M.lathe([[.918,.092,6,.7],[.86,.086,6],[.5,.080,6],[.0001,.078,6]],96);MD.plate=M.up()}
 {const M=new Mesh();M.lathe([[7,YT,2],[3,YT,2],[1.6,YT,2],[.9,YT,2]],96);MD.table=M.up()}}
// —— 现在的样子 ——
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,4,3],tgt:[0,0,0],fov:.55,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,dim:1,exp:1.10,fade:1,bl:.10,rad:0,rc:[.5,.5],ca:0,vig:.50,sat:1.05,ray:0,rayP:[0,.1,0],rayC:[1,.72,.30],wv:[0,0,0,0],dg:0,vp:null,
 go:0,gl:0,spin:0,wa:1,bk:0,bky:.12,ref:1,                                                     // go 锣亮多少，gl 花纹发光，spin 反光转到哪里，wa 震动多大
 sd:{t:-1,shk:0,vis:1,hi:1,hx:0,hz:.6,sp:.35,vw:.12}};                                             // 金沙
const MA=[];          // 锣槌：{x,z 柄尾在哪里，a 朝哪边，th 举多高，...}
const PL=[];          // 手印盘：{x,z,r,ry,g 亮多少,h 手看得见多少}
const ZS=[];          // 跳出来的字：{k 第几个字, x,z,rot,s,a,b}
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.12){Object.assign(LA[i],{p,c,i:v,r})}
function malM(m){if(m.free)return m.free;const u=[Math.sin(m.a),0,Math.cos(m.a)],c=Math.cos(m.th),s=Math.sin(m.th),a=[u[0]*c,s,u[2]*c],z=[-u[0]*s,c,-u[2]*s],x=V3.x(a,z);return new Float32Array([x[0],x[1],x[2],0,a[0],a[1],a[2],0,z[0],z[1],z[2],0,m.x,GY(.6)+MH+.004,m.z,1])}
const malHead=m=>M4.pt(malM(m),[0,ML,0]);
// —— 锣面的震动 ——
const WV={i:0,acc:0,on:0,q:[]};
function waveInit(){const F=G.f32?gl.RG32F:gl.RG16F,T=G.f32?gl.FLOAT:gl.HALF_FLOAT;WV.t=[0,1].map(()=>{const t=tex2(WN,WN,F,gl.RG,T);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);return t});WV.f=WV.t.map(fboT);WV.gt=tex2(WN,WN,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT);WV.gf=fboT(WV.gt);waveClear()}
function waveClear(){for(const f of[...WV.f,WV.gf]){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}WV.on=0;WV.q.length=0;WV.acc=0}
// 在 (x,z) 敲一下：s 多重，r 多宽
const thump=(x,z,s,r=.09)=>{WV.q.push([x,z,s,r]);WV.on=6};
function waveRun(dt){if(WV.on<=0)return;WV.on-=dt;WV.acc+=dt*760;let n=Math.min(30,Math.floor(WV.acc));WV.acc-=Math.floor(WV.acc);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,WN,WN);gl.useProgram(G.pw.p);
 if(!n&&WV.q.length)n=1;for(let k=0;k<n;k++){const h=new Float32Array(16);WV.q.slice(0,4).forEach((q,i)=>{h.set([q[0],q[1],q[2]/6,q[3]],i*4);q.c=(q.c||0)+1});WV.q=WV.q.filter(q=>(q.c||0)<6);
  gl.bindFramebuffer(gl.FRAMEBUFFER,WV.f[1-WV.i]);bindT(G.pw,'uW',0,WV.t[WV.i]);gl.uniform4fv(G.pw.u.uHt,h);quad();WV.i=1-WV.i}
 gl.bindFramebuffer(gl.FRAMEBUFFER,WV.gf);gl.useProgram(G.pwg.p);bindT(G.pwg,'uW',0,WV.t[WV.i]);gl.uniform1f(G.pwg.u.uF,WV.acc);quad();if(WV.on<=0)waveClear()}
// —— 金沙的花纹：声音让锣面震动的时候，沙会躲到不动的地方。算那些不动的线，把沙放上去 ——
const NS=24000,SA=new Float32Array(NS*4);let sandB=null;
function sandFn(){const n=[4,5,6,7,8,9,10,12][Math.random()*8|0],m=[2,3,3,4][Math.random()*4|0],q=m+[-1,1,2][Math.random()*3|0],b=R(.35,.95),p1=R(0,.6),n2=Math.random()<.5?0:n*2;return(r,a)=>Math.cos(n*a)*Math.sin(PI*m*r+p1)+b*Math.cos(PI*q*r)*(n2?Math.cos(n2*a)*.5+.5:1)}
function*sandGen(k=1500){const f=sandFn(),o=new Float32Array(NS*2);let c=0;for(let i=0;i<NS;i++){let x,y;const r0=.05+.875*Math.sqrt(Math.random()),a0=Math.random()*TAU;x=Math.sin(a0)*r0;y=Math.cos(a0)*r0;if(Math.random()<.93)for(let j=0;j<5;j++){const r=Math.hypot(x,y)+1e-4,a=Math.atan2(x,y),e=.004,v=f(r,a),vr=(f(r+e,a)-v)/e,va=(f(r,a+e/r)-v)/e,g=vr*vr+va*va+.6,s=clamp(v/g,-.05,.05),ux=x/r,uy=y/r;x-=s*(vr*ux+va*uy);y-=s*(vr*uy-va*ux)}
  const s=.0045+.010*Math.random()*Math.random(),t=Math.random()*TAU;x+=Math.cos(t)*s;y+=Math.sin(t)*s;const r=Math.hypot(x,y),l=r>.935?.935/r:1;o[i*2]=x*l;o[i*2+1]=y*l;if(++c>=k){c=0;yield 0}}return o}
let sandG=null;
function sandWork(ms=3){if(!sandG||sandB||V.sd.t>=0)return;const t=performance.now();for(;;){const r=sandG.next();if(r.done){sandB=r.value;sandG=null;for(let i=0;i<NS;i++){SA[i*4+2]=sandB[i*2];SA[i*4+3]=sandB[i*2+1]}sandUp();return}if(performance.now()-t>ms)return}}
function sandUp(){gl.bindBuffer(gl.ARRAY_BUFFER,G.sab);gl.bufferSubData(gl.ARRAY_BUFFER,0,SA)}
// 落好了：现在的花纹就是刚刚落下来的那个，再开始算下一个
function sandNext(){if(sandB){for(let i=0;i<NS;i++){SA[i*4]=SA[i*4+2];SA[i*4+1]=SA[i*4+3]}sandUp()}sandB=null;sandG=sandGen();V.sd.t=-1}
// —— 开机 ——
async function glStart(on){if(!glBase())return false;G.f32=!!gl.getExtension('EXT_color_buffer_float');G.mc=!shTest(); const zi=await img('./zi.webp');on&&on(.6);G.zi=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.zi);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,zi);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const A7=['aP','aN','aC','aD','aE','aF','aG'],P=(v,f)=>prog(v,shFix(f),A7);G.pg=P(VG,FG);G.po=P(VGO,FGO);G.pt=P(VG,FT);G.pr=P(VQ,FR0);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.sg=P(VGS,FS0);G.pu2=P(VDU,FDU);G.pz=P(VZ,FZ);G.pw=P(VQ,FWV);G.pwg=P(VQ,FWG);
 const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t),p=prog(VQ,FN);gl.viewport(0,0,512,512);gl.useProgram(p.p);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture(),p=prog(VQ,FEV);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(p.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(p.u.uF,(2**i-1)*.02);quad()}gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 models();waveInit();
 {const v=gl.createVertexArray();gl.bindVertexArray(v);G.sab=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.sab);gl.bufferData(gl.ARRAY_BUFFER,SA.byteLength,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);const b=gl.createBuffer(),s=new Float32Array(NS*4);for(let i=0;i<s.length;i++)s[i]=Math.random();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,s,gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);G.sav=v}
 {let g=sandGen(1e9),r;do r=g.next();while(!r.done);for(let i=0;i<NS;i++){SA[i*4]=SA[i*4+2]=r.value[i*2];SA[i*4+1]=SA[i*4+3]=r.value[i*2+1]}sandUp();sandG=sandGen()}
 const inst=(vao,buf,st,at)=>{gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)};
 {const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pv=v}
 G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);inst(G.pv,G.pvb,64,[[3,0],[4,16],[5,32],[6,48]]);on&&on(1);G.ok=true;return true}
// —— 画一格 ——
let simDt=0;
function draw(){resize();waveRun(simDt);simDt=0;const W=cv.width,Hh=cv.height,key=KEYD,kc=[2.70*V.key,2.26*V.key,1.70*V.key];
 const SM=M4.mul(orthoXY(2.35,2.65,.5,12),M4.look(V3.add([0,0,0],key,6),[0,0,0]));
 const pr=M4.persp(V.fov,W/Hh,.05,40);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;const ym=.02,vpm=M4.chain(vp,M4.T(0,2*ym,0),M4.S(1,-1,1)),em=[V.eye[0],2*ym-V.eye[1],V.eye[2]],low=V.eye[1]/Math.hypot(...V.eye)<.93;
 const lp=[],lc=[];for(const l of LA){lp.push(...l.p,l.i>.005?l.r:0);lc.push(l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i)}const LP=new Float32Array(lp),LC=new Float32Array(lc),sd=V.sd;
 const com=(p,v,cam,sh=1)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uEv&&bindT(p,'uEv',4,G.ev);u.uWh&&bindT(p,'uWh',5,WV.gt);u.uNoSh&&gl.uniform1f(u.uNoSh,sh&&!G.nosh?0:1);u.uX&&gl.uniform4f(u.uX,0,0,0,0);u.uGo&&gl.uniform4f(u.uGo,V.go,V.wa,V.spin,V.gl);return u};
 const mesh=(u,m,M)=>{u.uM&&gl.uniformMatrix4fv(u.uM,false,M);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)},I=M4.I(),MM=MA.filter(m=>m.on!==false).map(malM),PM=(V.pl===0?[]:PL).map(p=>M4.chain(M4.T(p.x,YT,p.z),M4.Y(p.ry),M4.S(p.r,p.r*.9,p.r)));
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);const u=com(G.sg,SM);for(const M of MM)mesh(u,MD.mal,M);mesh(u,MD.gong,I);mesh(u,MD.stand,I);for(const M of PM)mesh(u,MD.plate,M);gl.disable(gl.POLYGON_OFFSET_FILL)}
 let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const parts=v=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);gl.depthMask(true);gl.disable(gl.BLEND)};
 let rk=0;if(V.ref&&!G.noref&&G.scale>.55&&MM.length){const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const u=com(G.pg,vpm,em,0);for(const M of MM)mesh(u,MD.mal,M);rk=1}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(low){gl.disable(gl.DEPTH_TEST);gl.useProgram(G.pr.p);const u=G.pr.u;gl.uniformMatrix4fv(u.uIV,false,inv4(vp));gl.uniform3fv(u.uCam,V.eye);gl.uniform1f(u.uT,V.t%900);gl.uniform1f(u.uAmb,V.amb*V.dim);gl.uniform4f(u.uBk,V.bk*V.dim,V.bky,0,0);quad();gl.enable(gl.DEPTH_TEST)}
 {const u=com(G.pg,vp,V.eye);for(const M of MM)mesh(u,MD.mal,M);PM.forEach((M,i)=>{const p=PL[i];gl.uniform4f(u.uX,p.g,p.h,p.rg||0,0);mesh(u,MD.plate,M)});gl.uniform4f(u.uX,0,0,0,0);mesh(u,MD.stand,I)}
 {const u=com(G.po,vp,V.eye);bindT(G.po,'uRef',3,rk?G.rf.t:G.nz);gl.uniform2f(u.uRes,W,Hh);gl.uniform1f(u.uRk,rk);const k=new Float32Array(8);ZS.slice(0,2).forEach((z,i)=>k.set([z.z,z.s*1.25,z.a*.86,0],i*4));gl.uniform4fv(u.uMk,k);mesh(u,MD.gong,I)}
 {const u=com(G.pt,vp,V.eye),a=new Float32Array(16),c=new Float32Array(16);PL.slice(0,4).forEach((p,i)=>{a.set([p.x,p.z,p.r,0],i*4);const g=p.g;c.set(g>=0?[1,.60,.19,g]:[1,.10,.05,-g*1.3],i*4)});gl.uniform4fv(u.uPl,a);gl.uniform4fv(u.uPc,c);gl.uniform4f(u.uTt,...(V.div||[1,1,0,0]));mesh(u,MD.table,I)}
 if(sd.vis>.001){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pu2,vp,V.eye);gl.uniform4f(u.uSd,sd.t,sd.shk,sd.vis,sd.hi);gl.uniform4f(u.uHp,sd.hx,sd.hz,sd.vw,sd.sp);gl.uniform1f(u.uPx,Hh/2/tf);gl.uniform1f(u.uGl,V.go*.75+(LA[0].i>.005?.35*Math.min(1,LA[0].i*.2):0));gl.bindVertexArray(G.sav);gl.drawArrays(gl.POINTS,0,NS);gl.depthMask(true);gl.disable(gl.BLEND)}
 parts(vp);
 if(ZS.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);const u=com(G.pz,vp,V.eye);gl.bindVertexArray(G.q);for(const z of ZS){if(z.a<=.002)continue;gl.uniform4f(u.uZ,z.x||0,z.z,z.rot||0,z.s*(z.pop||1));gl.uniform4f(u.uZc,z.k%4,z.k>>2,z.y||.32,0);gl.uniform4f(u.uZk,z.b||1.5,z.gl||0,0,z.a);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND)}
 resolveBloom(.95,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,V.gr??.012);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform1f(c.uDg,V.dg);gl.uniform4f(c.uCr,0,0,0,0);quad();gl.activeTexture(gl.TEXTURE0)}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪]，从正上方转到旁边才不会打转 ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.25)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.3,hi=34;for(let i=0;i<20;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：大铜锣、小锣、木鱼、京剧鼓点、倒带、慢动作、金沙、五种乐器。全部当场算出来，没有录音 =====
class SSnd{
  /* 最重的那一下离叫它多少秒（量出来的，check.mjs sync）。喇叭自己慢多少看 lag()。foulDrop、flyDrop 是锣槌落地的那一下 */
  static HIT={ready:.01,arm:1,tense:0,fish:.004,show:.004,phew:.155,hit:.01,foul:.01,foulDrop:.8,rewind:.55,bed:0,slow:.004,stamp:.01,sand:.11,fly:.8,flyDrop:.8,lose:.01,win:.575,ui:.01,no:.01,swish:.09,flip:.077,pick:.01,step:.02};
  /* 每样东西放多大 */
  static G={amb:.026,ready:.34,arm:.8,weng:.22,heart:.22,fish:.8,show:.8,phew:.11,peng:.8,luo:.47,qiang:.66,foul:.7,ta:.7,gulu:.2,rewind:.66,bed:.3,slow:.86,dong:.62,pu:.62,sand:.34,fly:.42,lose:.62,win:.43,ui:.34,no:.5,swish:.14,flip:.22,pick:.52,step:.46};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={gun:[2,1.2],yu:[2,.32],qiang:[3,.95],ta:[6,.2],pu:[2,.42],xu:[2,.8],fang:[4,.24],zhu:[4,.14],ke:[4,.14],fan:[3,.34],gu:[3,1.2],zg:[4,.5]};
  static SR={wu:16000,weng:12000,feng:12000,xu:24000,luo:32000,da:32000,dong:16000,dao:32000,gun:32000,sha:32000,hu:24000,gulu:16000,wai:32000,suo:24000,gu:32000,cha:32000,zl:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.F=null;this.fz=null;this.qt=false;this.qs=0;this.tz=-9;this.hs=[];
    this.q=['ke','fang','ling','gun','xiao','peng','luo','qiang','ir','yu','lub','weng','wai','ta','xu','dao','da','feng','dong','pu','sha','hu','gulu','po','silk','mu','fan','zhu','wu','zg','gu','cha','zl','zh','zhen','suo'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),300)}
  /* 有空就先算一点，一次最多四毫秒。载入后自己开始，这里不开声音 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();let a=t0,mx=0;if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}  // 先装好，要响的时候不用搬
    else while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;if(this.c)break}}this.warm()},12)}
  /* 还没算好：排到最前面，这一次先不出声，也不卡画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);m.connect(cp);cp.connect(lm);lm.connect(this.gt);this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作：不经过压缩，早六毫秒
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 跳出字、木鱼、慢动作第一声走这条：连限幅都不过，最快、最重
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this.o.ctx?this._ir():setTimeout(()=>this._ir(),90);this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，k 等的时候的嗡声，e 最重的那几下；g 锣的余音、x 慢动作的余音：后面有人敲下来就让一让 */
  _bus(){const c=this.c,b={n:0,S:{},ns:[]};for(const k of'dwhkegx')b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.k.connect(b.d);b.g.connect(b.h);b.x.connect(b.e);return this.b=b}
  _sub(k,f,w,to){const b=this.b;if(b.S[k])return b.S[k];const c=this.c,g=c.createGain(),l=this._bq('lowpass',.5,f),W=c.createGain();g.connect(l);l.connect(to||b.d);W.gain.value=w;l.connect(W);W.connect(b.w);this._open();b.ns.push(g,l,W);return b.S[k]={g,l,W}}
  /* 让一让：n 降到 a，h 秒后回来 */
  _dk(n,a,h,q=.09,at=.004){const g=this.b[n].gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,at);g.setTargetAtTime(1,t+h,q)}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
  /* 能不能出声。静了 1.2 秒，自己醒 */
  _ok(){if(this.qt&&this.c&&this.c.currentTime-this.qs>1.2)this.wake();return !this.qt&&this.live()}
  /* 打开总闸。回音隔 w 秒才开，等静之前的尾巴散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  /* 隔不到 d 秒又叫：不理 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  _no(k,d){return !this._ok()||this._gap(k,d)}
  /* 喇叭还要慢多少秒（蓝牙会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;const c0=this.c;if(c0&&c0.state!=='closed'){if(!this.hid&&c0.state!=='running')c0.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);return}
    try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=new X({latencyHint:'interactive'});this._init(c);
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}  // iPhone 拨到静音也放得出来
      c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}  // 来电打断之后，点一下屏幕就接回来
      if(this.want)this.amb(true)}catch(e){this.c=null}}
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x)return;v.x=1;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of[b.d,b.w,b.h,b.k,b.e,b.g,b.x,...b.ns])n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住 */
  play(k,o={}){if(!this._rd(k))return SSnd.NV;const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  /* 一直转的一段：g 从 0 慢慢开到 */
  _loop(k,to,S,o=0){const c=this.c,t=this.t,s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,o);const v=this._go([s],[s,g],1e9,k);v.f=g;v.s=s;v.S=S;return v}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _p(x){x=+x||0;return x<-1?-1:x>1?1:x}
  _i(k,n=3){k=k|0;return k<0?0:k>n?n:k}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 房间：一层低低的空气、一层更慢的 ---------- */
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('wu')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},150);return}if(!this.as)this.as=[[1,1],[.79,.75]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('wu');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 等的时候的嗡声、心跳：马上收 */
  _hold(d=.03){this.F=this.fz=null;this._off('t',d)}
  /* 大事要来：正在静也放行 */
  _big(){this.qt=false;if(!this.live())return false;if(this.cl)this._gate(.12);this._wake(1);return true}
  /* ---------- 上场：小铜铃，一个比一个高 ---------- */
  ready(k){if(!this._big()||this._gap('re',.03))return;k=this._i(k,7);this.play('ling',{g:SSnd.G.ready,r:Math.pow(2,[0,2,4,7,9,12,14,16][k]/12),p:[-.3,.3,-.15,.15][k&3],to:this.b.h,w:.15})}
  /* 板鼓滚起来，第 1.0 秒"啪"，马上静 */
  arm(){if(!this._big()||this._gap('ar',.3))return;this._hold();this._off('a',.02);this.play('gun',{g:SSnd.G.arm,to:this.b.h,w:.03}).S='a'}
  /* ---------- 等：锣自己低低地嗡，心跳有快有慢。只看 x，跟字什么时候来没有关系。四分之一秒没叫就自己收掉；tense(0) 马上停 ---------- */
  tense(x){x=this._k(x);if(!x){if(this.F)this._hold(.035);return}if(!this._ok())return;const t=this.c.currentTime,G=SSnd.G,R=this._r;if(t<this.tz)return;let F=this.F;if(!F||t-F.l>.6)F=this.F={x,l:t,u:0,hb:t+R(.12,.4)};const dt=Math.min(.1,Math.max(0,t-F.l));F.l=t;F.x+=(x-F.x)*(1-Math.exp(-dt/.2));const e=F.x;
    if(t>F.u){F.u=t+.06;if((!this.fz||this.fz.x)&&this._rd('weng'))this.fz=this._loop('weng',this._sub('f',500,.08,this.b.k).g,'t',R(0,5));const v=this.fz;if(v&&!v.x){const p=v.f.gain;this.b.S.f.l.frequency.setTargetAtTime(420*Math.pow(5,e),t,.15);p.cancelScheduledValues(t);p.setTargetAtTime(G.weng*(.3+.7*e),t,.12);p.setTargetAtTime(0,t+.25,.05);v.s.playbackRate.setTargetAtTime(.92+.14*e,t,.2);v.s.stop(t+1)}}
    if(t>F.hb-.02){const g=G.heart*(.5+.5*e)*R(.95,1.05),d=(.27-.08*e)*R(.92,1.08),b=Math.max(this.t,F.hb);F.hb=b+(1.06-.4*e)*R(.8,1.22);this.play('lub',{t:b,g,r:.95+.08*e,to:this.b.k,w:.06}).S='t';this.play('lub',{t:b+d,g:g*.66,r:1.2+.08*e,to:this.b.k,w:.06}).S='t'}}
  /* 木鱼"笃"：很近 */
  fish(p){if(!this._big()||this._gap('fi',.08))return;this.play('yu',{g:SSnd.G.fish,p:this._p(p)*.6,r:this._r(.96,1.04),to:this.b.e,w:.07})}
  /* 锣上跳出一个字。没有参数、没有随机：真的假的，一个取样都不差。嗡声和心跳一起停住 0.9 秒，所以外面有没有接着叫 tense，也听不出来 */
  show(){if(!this._big()||this._gap('sw',.06))return;this._hold(.03);this.tz=this.c.currentTime+.9;this._off('s',.02);const v=this.play('xiao',{g:SSnd.G.show,to:this.b.e,w:.1});v.S='s'}
  phew(){if(this._no('ph',.2))return;this.play('xu',{g:SSnd.G.phew,r:this._r(.94,1.06),w:.08})}
  /* ---------- 真的在拍。0：大锣正中。后面的偏一点、短一点；每一下来的时候，前面的余音让一让，所以一下是一下 ---------- */
  hit(k,p){k=this._i(k);if(!this._big()||this._gap('hi'+k,.05))return;this._hold();const t=this.t,G=SSnd.G,b=this.b,R=this._r;p=this._p(p);this._off('a',.02);this._off('s',.12);
    const n=this.hs=this.hs.filter(h=>t-h<.7),near=n.length&&t-n[n.length-1]<.02;n.push(t);
    if(!k){this._off('g',.1);this.play('peng',{t,g:G.peng,p:p*.3,to:b.h,w:.08});this.play('luo',{t,g:G.luo,r:R(.995,1.005),to:b.g,w:.1}).S='g';return}
    this._dk('g',near?.8:.42,.035,.11,.003);for(const v of this.V)if(v.S==='q'&&!v.x)v.f.gain.setTargetAtTime(near?.8:.4,t,.008);const g=[1,1,.95,.88][k]*(near?.6:1);this.play('qiang',{t,i:k-1,g:G.qiang*g,p:p*.75,r:R(.99,1.01),to:b.h,w:.07}).S='q';this.play('luo',{t,g:G.luo*.26*g,r:[1,.95,.9,.85][k],D:[.7,.3],to:b.g}).S='g'}
  /* 抢拍：敲歪了，锣哑掉；停半拍，锣槌才掉下来 */
  foul(){if(!this._big()||this._gap('fo',.25))return;this._hold();this._off('a',.02);this._off('g',.05);this._off('s',.05);const t=this.t;this.play('wai',{t,g:SSnd.G.foul,to:this.b.h,w:.05});this._drop(t+.79,1,-.15)}
  /* 一支锣槌掉在木地板上：越弹越低、越弹越密 */
  _drop(t,g,p,roll){const R=this._r,G=SSnd.G;let d=R(.22,.26),a=1;for(let i=0;i<8&&d>.018;i++){this.play('ta',{t,i:(i?(i&1?1:0)+2*(R(0,3)|0):0),g:G.ta*g*a,p:p+.05*i,r:R(.95,1.05)*(1+.02*i),to:this.b.h,w:.12}).S='o';t+=d;d*=R(.56,.66);a*=i?R(.6,.72):R(.5,.58)}if(roll)this.play('gulu',{t:t-.02,g:G.gulu*g,p:p*.6,r:R(.94,1.06),to:this.b.h,w:.1}).S='o'}
  /* ---------- 倒带：余音倒着吸回去，第 .55 秒"嗒" ---------- */
  rewind(){if(!this._big()||this._gap('rw',.3))return;this._hold();this._off('g',.09);this._off('q',.09);this.play('dao',{g:SSnd.G.rewind,to:this.b.h,w:.05}).S='r'}
  /* 慢动作的底。bed(0) 收掉；忘了收，二十秒后自己停 */
  bed(on){on=!!on;if(!on){this._off('b',.9);this.bd=null;return}if(this.bd&&!this.bd.x||!this._big()||!this._rd('feng'))return;const v=this.bd=this._loop('feng',this.b.d,'b'),t=this.t;v.f.gain.setTargetAtTime(SSnd.G.bed,t,.12);v.f.gain.setTargetAtTime(0,t+19,.3);v.s.stop(t+21)}
  /* 慢动作里第 k 支砸到，一共 n 支。0：全场最重；最后一支：噗 */
  slow(k,n){k=this._i(k,7);n=Math.max(1,n|0);if(!this._big()||this._gap('sl'+k,.06))return;const t=this.t,G=SSnd.G,b=this.b,R=this._r;this._hold();
    if(!k){for(const s of'grqs')this._off(s,.03);this._dk('d',.5,.25,.3);this.play('da',{t,g:G.slow,to:b.x,w:.08}).S='g';return}
    const la=k>=n-1;this._dk('x',la?.2:.5,la?.3:.12,la?.35:.22,.006);if(la)this.play('pu',{t,g:G.pu,r:R(.96,1.05),to:b.h,w:.06});else this.play('dong',{t,g:G.dong*Math.pow(.86,k-1),r:Math.pow(.9,k-1)*R(.99,1.01),f:1500*Math.pow(.52,k-1),to:b.h,w:.1}).S='g'}
  /* 金沙落回锣面。x 多少沙 */
  sand(x=1){x=this._k(x);if(!x||!this._big()||this._gap('sa',.25))return;this.play('sha',{g:SSnd.G.sand*(.25+.75*x),f:x<.95?3000+9000*x:0,to:this.b.h,w:.05})}
  /* 最慢那支被震飞：呼呼呼，掉下来弹几下，滚两圈 */
  fly(){if(!this._big()||this._gap('fl',.25))return;const t=this.t;this.play('hu',{t,g:SSnd.G.fly,to:this.b.h,w:.05});this._drop(t+.79,.95,.45,1)}
  // 盖章落下：低一点的「嘭」加木头一声
  stamp(){if(!this._big()||this._gap('sm',.2))return;const t=this.t,G=SSnd.G;this.play('peng',{t,g:G.peng*.95,r:.74,to:this.b.h,w:.14});this.play('ta',{t,i:0,g:G.ta*.55,r:.66,to:this.b.h,w:.12})}
  lose(){if(!this._big()||this._gap('lo',.1))return;this.play('po',{g:SSnd.G.lose,r:this._r(.97,1.03),to:this.b.h,w:.09})}
  /* ---------- 手快有：急急风滚起来"仓！"，唢呐问一句、锣鼓答两下，再问再答，一路冲上去 ---------- */
  static W=(()=>{const q=.19,O=.56,a=O+.76,b=a+6*q,c=b+6*q;return{q,O,a,b,c,e:c+4*q+.02}})();
  win(){if(!this._big()||this._gap('wi',2))return;this._hold();for(const s of'gqb')this._off(s,.3);const{q,O,a,b,c,e}=SSnd.W,t=this.t,G=SSnd.G.win,R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+(k==='suo'?0:R(0,.002)),g:G*g,r:r||1,w:.16},o));v.S='w';return v},Z=(d,g,...F)=>{for(const f of F)s(d,f>470?'zh':'zl',g,f/(f>470?880:220),{D:[.7,.3],w:.24})},cang=(d,g,D)=>{s(d,'zhen',g,1,D&&{D});s(d,'cha',g*.42,1,{D:D||[.4,.24]})};this._off('w',.12);const id=this.wn=(this.wn||0)+1,
      L=(d,f)=>{if(this.o.ctx)return f();const g=()=>{if(this.wn!==id)return;const w=t+d-this.c.currentTime;w>.02||!this.live()?setTimeout(g,Math.max(60,w*1e3)):f()};g()};  // 快到了才装，切到后台就等着
    [0,.12,.22,.305,.375,.435,.485,.527].forEach((d,j)=>{s(d,'zg',.22+.07*j,.92+.02*j,{p:j&1?.3:-.3});s(d+.004,'cha',.07+.02*j,1.05,{D:[.05,.02],p:j&1?-.2:.2})});s(0,'suo',.62,1,{t,w:.2});
    cang(O,1.25);s(O,'luo',.8,.9,{D:[1.4,.5]});Z(O,.24,196,392,587.33,783.99);s(O+2*q,'gu',.4);s(O+3*q,'gu',.5);
    for(const[x,F]of[[a,[392,587.33]],[b,[493.88,783.99]]])L(x-1,()=>{for(const[i,g]of[[0,.9],[1.5,.45],[2,.7],[3,.5]])s(x+i*q,'gu',.6*g,1,{D:[.2,.1]});cang(x+4*q,.62,[.13,.05]);cang(x+5*q,.8,[.2,.08]);s(x+5*q,'luo',.34,1.12,{D:[.25,.12]});Z(x+4*q,.16,F[0]);Z(x+5*q,.2,...F)});
    L(.2,()=>{[[a,493.88],[a+1.5*q,587.33],[a+2*q,659.26],[b,783.99],[b+1.5*q,659.26],[b+2*q,587.33],[c,440],[c+q,493.88],[c+2*q,587.33],[c+3*q,659.26]].forEach(([d,f])=>Z(d,.18,f,f/2))});L(c-1,()=>{for(let j=0;j<12;j++)s(c+j*q/3,'zg',.16+.045*j,1+.014*j,{p:j&1?.3:-.3});for(let j=0;j<4;j++)s(c+j*q,'cha',.1+.05*j,1.05,{D:[.08,.04]})});
      L(e-1,()=>{cang(e,1.35);s(e,'luo',.95,.8,{D:[2.2,.45]});Z(e,.24,196,392,493.88,587.33,783.99,1174.66);[[3,.5],[4.5,.4],[5,.6],[6,.5],[7,.6],[8,.7],[8.5,.6],[9,.8]].forEach(([i,g])=>s(e+i*q,'gu',.6*g,1,{D:[.2,.1]}));cang(e+10*q,1.05,[.3,.14]);s(e+10*q,'luo',.5,1,{D:[.5,.2]});Z(e+10*q,.2,392,783.99)})}
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
  swish(){if(this._no('si',.05))return;this.wn=(this.wn||0)+1;this._off('w',.5);this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  flip(){if(this._no('fp',.06))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
  pick(){if(this._no('pi',.03))return;this.play('fang',{g:SSnd.G.pick,r:this._r(.95,1.06),to:this.b.h,w:.06})}
  step(){if(this._no('st',.025))return;this.play('zhu',{g:SSnd.G.step,r:this._r(.96,1.05),to:this.b.h,w:.04})}
  /* ---------- 静：五十毫秒内连回音一点都不剩。这时候小声的都不出声；大事（字、拍、慢动作、赢）照样放行，或 1.2 秒后自己醒 ---------- */
  hush(){this.F=this.fz=this.bd=null;this.wn=(this.wn||0)+1;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of'dwhkegx')F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);this._bus()}
  /* 静到一半作废：马上可以出声。没有在静的时候什么都不做 */
  wake(){if(!this.qt)return;this.qt=false;if(!this.c)return;this._gate(.5);this._wake(.3)}
  /* ---------- 工具箱。一个个取样算，每台手机出来的都一样 ---------- */
  static kit(seed,SR=48000){const{min,max,pow,exp,sin,cos,abs,sqrt,round,tanh}=Math;
    let s=(seed||Math.random()*4e9)|0||1;
    const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
    buf=(sec,ch=1)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*SR))),
    /* 首尾相接的随机起伏，x 从 0 到 1 一圈 */
    wob=(h0,h1,k)=>{const a=Array.from({length:k},()=>[round(U(h0,h1)),U(0,6.283),U(.5,1)/sqrt(k*.5)]);return x=>{let y=0;for(const h of a)y+=h[2]*cos(6.28318*h[0]*x+h[1]);return y}},
    /* 会动的滤波器 */
    flt=()=>{let a=0,b=0,k=1,g1=0,g2=0,g3=0;return{set(f,q){const g=Math.tan(Math.PI*min(.45,f/SR));k=1/q;g1=1/(1+g*(g+k));g2=g*g1;g3=g*g2},
      bp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return k*p},lp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return l},hp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return x-k*p-l}}},
    /* 一个分音：T 几秒衰减完、gl 一开始音高偏多少 */
    mode=(d,t,f,g,T,o={})=>{const i0=t*SR|0,n=min(d[0].length-i0,T*1.15*SR|0),r=exp(-6.9/(T*SR)),at=(o.a||.0004)*SR,p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let x=o.c?0:1,y=o.c?1:0,c=0,q=0;if(f>SR*.45)return;
      for(let i=0;i<n;i++){if((i&63)===0){const w=6.28318*f*(1+(o.gl?o.gl*exp(-i/SR/(o.gt||.05)):0))/SR;c=cos(w)*r;q=sin(w)*r}const z=c*x-q*y;y=q*x+c*y;x=z;const v=i<at?y*i/at:y;A[i0+i]+=v*gl;if(B)B[i0+i]+=v*gr}},
    /* 好几个分音：r 高低，w 随机偏多少 */
    ms=(d,t,r,w,g,L,o)=>{for(const[f,a,T]of L)mode(d,t,f*r*U(1-w,1+w),a*g,T,o)},
    /* 一大群金属的共振，每个慢慢涨满再散掉（先散得快，剩下的散得慢）。M=[赫兹, 多大, 几秒散完, 涨多快, 左右, 晃多快, 晃多深]；gl 刚敲下去高多少、gt 多快回来；
       ch 太大力的时候金属会乱，高音糊成一片"哐"，小声下来才又一个音一个音分得开。每 128 个取样才换一次大小和音高 */
    bank=function*(d,t0,M,gl=0,gt=.2,ch=0,ct=.4){const H=128,i0=t0*SR|0,N=d[0].length-i0,A=d[0],B=d[1];let z=0;for(const[f,a,T,ri,p,bf,bd]of M){if(f>SR*.45)continue;const n=min(N,T*1.6*SR|0),kd=exp(-6.9/T*H/SR),k2=exp(-2.8/T*H/SR),kr=exp(-H/SR/ri),jt=ch*min(1,f/1600),cn=max(gl?gt*6:0,ch?ct*5:0)*SR,q0=U(0,6.283),ph=U(0,6.283),g0=min(1,1-p),g1=min(1,1+p),cq=cos(p*1.2)*g1,sq=sin(p*1.2)*g1;let e=a*1e-3,x=cos(ph)*e,y=sin(ph)*e,D=.66,E=.34,K=1,c=0,s=0;
        for(let i=0;i<n;i+=H){D*=kd;E*=k2;K*=kr;const e1=a*(D+E)*(1-K)*(1-K)*(1+bd*cos(bf*(i+H)/SR+q0))+1e-8,r=pow(e1/e,1/H);if(!i||i<cn){const t=i/SR,w=6.28318*f*(1+gl*exp(-t/gt)+jt*rn()*exp(-t/ct))/SR;c=cos(w);s=sin(w)}const u=c*r,v=s*r,J=i0+min(i+H,n);e=e1;for(let j=i0+i;j<J;j++){const m=u*x-v*y;y=v*x+u*y;x=m;A[j]+=x*g0;B[j]+=x*cq+y*sq}}
        if((z+=n)>8e4){z=0;yield}}},
    /* 一口噪声：从 f 扫到 f1，g 就是听起来多大 */
    burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
      for(let i=0;i<n;i++){if((i&31)===0){const h=f*pow(f1/f,min(1,i/n*1.5));F.set(h,q);cm=.62*sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一道冲击波，T 冲多久：越短越尖 */
    nw=(d,t,T,g,o={})=>{const i0=t*SR|0,q=1/(T*SR),n=min(d[0].length-i0,(10/q+3)|0),p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1;const r=exp(-q);for(let i=0;i<n;i++){const y=(1-i*q)*e*(i?1:.6);e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一圈一圈放的气流：[赫兹, 多窄, 多大, 起伏几次到几次, 多深, 音高飘多少] */
    lop=function*(d,B){for(const c of d){const n=c.length,x=new Float32Array(n);for(let i=0;i<n;i++){x[i]=rn();if((i&65535)===65535)yield}
      for(const[f,q,g,h0,h1,dp,fw]of B){const F=flt(),w=wob(h0,h1,h0>9?12:4),w2=wob(1,7,4),cm=sqrt(q/f)*7*sqrt(SR/16e3),pre=min(n,SR*max(.05,3*q/f)*4|0)&~63;F.set(f,q);let e=1;for(let j=-pre;j<n;j++){const i=j<0?j+n:j;if((j&63)===0){e=exp(dp*w(i/n))*g*cm;if(fw)F.set(f*exp(fw*w2(i/n)),q);if((j&8191)===0)yield}const y=F.bp(x[i])*e;if(j>=0)c[j]+=y}}}},
    /* 一面鼓皮：圆皮的共振不成倍数；x0 敲在哪里（0 正中，1 鼓边）；一槌下去皮绷紧，先高后低；hd 鼓槌多硬 */
    J=(m,x)=>{let y=0;for(let i=0;i<24;i++){const a=(i+.5)/24*3.14159;y+=cos(m*a-x*sin(a))}return y/24},
    ZR=[[0,2.405],[1,3.832],[2,5.136],[0,5.52],[3,6.38],[1,7.016],[4,7.588],[2,8.417],[0,8.654],[5,8.771],[3,9.761],[6,9.936],[1,10.173],[4,11.065],[2,11.62],[0,11.792],[5,12.339],[3,13.015],[1,13.324],[6,13.589]],
    skin=function*(d,t,f,x0,g,T,hd,o={}){const p=o.p||0,bd=o.b==null?1:o.b,Y=T*SR>48e3?2:4;let y=0;for(const[m,z]of ZR){if(++y%Y===0)yield;const F=f*z/2.405*U(.992,1.008),a=J(m,z*x0)/abs(J(m+1,z))*(m?.85/(1+.18*m):.5)*pow(2.405/z,.38)*exp(-F*F/hd/hd);if(abs(a)>.003)mode(d,t,F,g*a,T*(m?1:.86)/(1+pow(F/260,1.3)),{gl:.3*exp(-F/260)+.05,gt:.036,a:.0013,p})}
      yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}  // 再往上密密一片，又短又轻
      yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
      burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
    /* 一下一声"喀"，快了连起来就是"嘎"。f 一秒几下，e 多大，B 共振 [赫兹, 多尖, 多大]，up 最后音高变几倍，j 多不整齐 */
    stick=function*(d,t0,T,f,e,B,{up=1,j=.12,p=0}={}){const i0=t0*SR|0,n=min(d[0].length-i0,T*SR|0),F=B.map(flt),gl=min(1,1-p),gr=min(1,1+p),A=d[0],C=d[1],q=exp(-1/(SR*.00007));let ph=1,st=0,am=0,jt=1,im=0;for(let i=0;i<n;i++){if((i&63)===0){const x=i/n,u=pow(up,x);for(let b=0;b<B.length;b++)F[b].set(B[b][0]*u,B[b][1]);st=f(x)/SR;am=e(x);if((i&1023)===960)yield}
        ph+=st*jt;if(ph>=1){ph-=1;jt=1+j*rn();im+=U(.55,1)*sqrt(.004/st+.3)}im*=q;let y=0;for(let b=0;b<B.length;b++)y+=F[b].bp(im)*B[b][2];y*=am;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr}},
    /* 最低的那一层：从 f0+f1 滑到 f0，q 多厚，td 多快散 */
    sub=function*(d,t,T,f0,f1,tf,q,td,a,g){const i0=t*SR|0,n=min(d[0].length-i0,T*SR|0);let ph=0;for(let i=0;i<n;i++){const u=i/SR;ph+=6.28318*(f0+f1*exp(-u/tf))/SR;const y=tanh(sin(ph)*q)*exp(-u/td)*min(1,u/a,(n-i)/4e3)*g;for(const c of d)c[i0+i]+=y;if((i&4095)===4095)yield}},
    /* 收尾：a 到 b 弄成一样大（最高 p），最后 f 个收干净。q：压厚，小喇叭才听得到 */
    lvl=function*(d,a,b,f,p=.95,q=0){const Q=q?p/tanh(p*q):0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++){const v=c[i]<0?-c[i]:c[i];if(v>m&&i<b-f)m=v;if((i&16383)===16383)yield}m=p/m;yield;for(const c of d)for(let i=a;i<b;i++){const w=c[i]*m,v=q?tanh(w*q)*Q:w;c[i]=i<b-f?v:max(-p,min(p,v))*(b-1-i)/f;if((i&8191)===8191)yield}return d},
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 并排的几个版本各自收尾 */
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=SSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){yield*f(d,s*L+.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,end,cut,ev}}
  /* 一面大铜锣的共振。低的一个一个写，往上密密一片；越高的越晚才涌出来（力气从低的一层一层传上去），也越快散掉。F 大小，B 涌得多慢，L 散得多慢，n 上面几个，br 多亮 */
  static gong(k,F,{B=1,L=1,n=300,br=1,lo=1,top=12500}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*12/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[41,.2],[62,.35],[88,.5],[107,.65],[131,.85],[162,1],[183,.7],[203,.95],[235,.75],[262,1],[285,.65],[303,.95],[338,.75],[371,.8],[404,.7],[446,.8],[489,.65],[531,.7]])add(f*F,a*lo);
    for(let i=0;i<26;i++)add((235+(i+U(0,1))*14.5)*F,.2*(lo+br));  // 中间补密，跟上面那一片接得起来
    for(let i=0;i<n;i++){const f=560*pow(top/560,(i+U(0,1))/n)*F,o=Math.log2(f/3400)/.95;add(f,br*.5*(1-.3*Math.exp((560-f/F)/300))*(1+.5*Math.exp(-o*o))/(1+pow(f/12000,2)))}return M}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh}=Math;return{
    /* 房间的回音：漆木墙，几面墙先弹回来，很快就散 */
    *ir(k){const sr=k.SR,T=.78,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*2300/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*6)+a*.6*exp(-t*5)+(x-b)*.3*exp(-t*15))*(1-exp(-t/.03))*.5;if((i&8191)===0)yield}
        for(const[t,g,f]of h?[[.0085,.8,1],[.0142,.62,.8],[.0231,.55,.6],[.0345,.42,.5],[.052,.36,.4],[.081,.24,.3]]:[[.0072,.82,1],[.0163,.6,.8],[.0212,.56,.6],[.0381,.4,.5],[.0489,.38,.4],[.0873,.24,.3]]){const i0=t*sr|0,m=sr*.0009/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.3|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *wu(k){const d=k.buf(7.3,2);yield*k.lop(d,[[92,.7,.9,1,5,.6,.15],[205,.7,.7,1,6,.7,.2],[460,.8,.3,1,7,.8,.25],[1050,.9,.08,1,8,.9,.25],[2700,.8,.02,2,10,1,.2]]);return yield*k.norm(d)},
    /* 小铜铃：碰一下，两个差一点点的音慢慢晃；上面几个音不成倍数，所以是铃，不是哔声 */
    *ling(k){const d=k.buf(1.5,2);for(const[x,g,T,p]of[[1,.75,1.3,-.1],[1.0036,.5,1.2,.2],[2.71,.62,.8,.15],[2.727,.4,.7,-.2],[5.07,.4,.42,-.1],[5.11,.2,.36,.2],[8.1,.22,.2,.1],[11.6,.12,.1,0]]){k.mode(d,0,783.99*x,g*.7,T,{a:.0004,p});yield}k.nw(d,0,.00003,.8);k.burst(d,0,.003,7000,4500,.8,.7,{a:.00006});k.ms(d,0,1,0,.3,[[420,1,.035],[930,.8,.022]],{a:.0003});return yield*k.end(d,.3)},
    /* 板鼓：皮只有巴掌大，绷得很紧，又高又干。越滚越快、越来越响，堂鼓垫在下面；最后板子一夹"啪" */
    *gun(k){const U=k.U;return yield*k.ev('gun',1,.05,2.6,function*(d,t0,s){const bg=(t,g,r)=>{k.ms(d,t,r,.012,g,[[655,1,.055],[1040,.85,.042],[1405,.55,.033],[1740,.45,.026],[2260,.3,.02]],{gl:.09,gt:.006,a:.0003});k.nw(d,t,.00012,g*.8);k.burst(d,t,.0045,3900,2500,.8,g*.9,{a:.00008});k.burst(d,t,.02,1100,700,.9,g*.5,{a:.0003})};
        let t=.002,n=0;while(t<.935){const x=t/.93,g=(.34+.56*pow(x,1.2))*(n&1?.88:1)*U(.9,1.07);bg(t0+t,g,(n&1?1.035:1)*(1+.03*x));if(n%3===0){yield*k.skin(d,t0+t,122,.3,g*.42,.34,900,{b:.7})}t+=max(.031,.13*exp(-2.7*t))*U(.96,1.04);n++;yield}
        const e=t0+.9895;bg(e,1.8,1.05);k.nw(d,e,.0005,2.2);k.ms(d,e,1,.01,1.9,[[372,.7,.07],[560,.9,.06],[910,1.1,.05],[1430,1,.04],[2150,.8,.03],[3200,.5,.02]],{a:.0002});k.burst(d,e,.03,1700,800,.6,2,{a:.0002});yield*k.skin(d,e,96,.2,.9,.16,900,{b:1})})},
    /* 小锣"当"：京剧小锣敲下去，音是往上走的；一道光"唰" */
    *xiao(k){const d=k.buf(.95,2);k.nw(d,0,.00008,1.4);k.burst(d,0,.004,6500,3600,.7,1.2,{a:.00006});k.burst(d,0,.03,2300,1500,.8,.7,{a:.0002});
      for(const[x,g,T]of[[1,1,.6],[1.56,.36,.4],[2.07,.55,.42],[2.66,.4,.32],[3.31,.32,.26],[4.12,.24,.2],[5.2,.17,.15],[6.7,.1,.1]]){const gl=-.14/(1+.2*(x-1));k.mode(d,0,880*x,g*.7,T,{gl,gt:.06,a:.0005,p:-.12});k.mode(d,0,880*x*1.0045+1,g*.4,T*.9,{gl,gt:.06,a:.0005,p:.18,c:1});yield}
      k.ms(d,0,1,0,.5,[[318,1,.06],[540,.8,.05]],{gl:.2,gt:.01,a:.0005});k.burst(d,.004,.2,2600,8200,.9,.36,{a:.05,p:-.25});k.burst(d,.02,.2,3400,9500,.9,.24,{a:.06,p:.3});return yield*k.end(d,.2,2.2)},
    /* 大锣挨的那一下：包皮的重槌，硬 */
    *peng(k){const d=k.buf(.5,2);for(const[t,T,g]of[[0,.0007,1.7],[.0011,.0004,1.1],[.0028,.0009,.9]])k.nw(d,t,T,g);k.burst(d,0,.014,2800,1300,.6,1.8,{a:.00015});k.burst(d,0,.09,950,380,.55,2.2,{a:.0006});yield;
      k.ms(d,0,1,.02,.9,[[131,.8,.3],[176,1,.28],[236,1.3,.25],[318,1.5,.22],[430,1.6,.18],[585,1.4,.14],[790,1.05,.1],[1080,.7,.075],[1490,.4,.05]],{gl:.25,gt:.014,a:.0008});yield;yield*k.sub(d,0,.4,52,50,.03,1.8,.09,.002,.6);return yield*k.end(d,.12,2.2)},
    *luo(k){const d=k.buf(5.8,2);yield*k.bank(d,0,SSnd.gong(k,1,{br:2.2,lo:2}),.03,.22,.012);return yield*k.end(d,2.6,1.5)},
    /* 后面三下：偏一点，短一点，一下比一下低；头都很尖，叠在大锣的余音上面才一下是一下 */
    *qiang(k){const U=k.U;return yield*k.ev('qiang',2,.25,1.9,function*(d,t,s){const r=[1,.87,.76][s];k.nw(d,t,.00025,2.4);k.nw(d,t+.0011,.0004,1.5);k.burst(d,t,.013,[4600,4000,3500][s],2300,.6,3.2,{a:.0001});k.burst(d,t,.04,1700*r,800*r,.7,2,{a:.0003});
        k.ms(d,t,r,.01,1.1,[[410,1,.15],[655,1.2,.12],[980,1.25,.09],[1480,1,.065],[2230,.8,.045]],{gl:.1,gt:.01,a:.0003});yield;
        for(let i=0;i<46;i++){const x=U(0,1),f=330*r*pow(17,x);k.mode(d,t,f,.27*U(.4,1.2)*pow(400/f,.3),(.7-.45*x)*U(.6,1.1),{a:.0006+.01*x,p:U(-.6,.6),c:i&1,gl:.02,gt:.1});if(i%6===5)yield}})},
    /* 木鱼：空心的木头，又近又脆 */
    *yu(k){return yield*k.ev('yu',1,.06,3.4,function*(d,t,s){k.nw(d,t,.00025,1.5);k.nw(d,t+.0009,.0004,.8);k.ms(d,t,[1,.93][s],0,1,[[236,.8,.095],[612,1.6,.15],[934,1,.085],[1395,.95,.065],[2110,.55,.038],[3150,.3,.022]],{gl:.07,gt:.012,a:.0003});k.burst(d,t,.008,2600,1400,.7,1,{a:.0001});k.burst(d,t,.05,700,520,1.5,.9,{a:.0005})})},
    /* 心跳一下：150 到 600 之间有东西，小喇叭才放得出 */
    *lub(k){const d=k.buf(.36);k.mode(d,0,58,.78,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.62,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,1,.13,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,1.25,.11,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,1.05,.08,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.8,{a:.004});return yield*k.end(d,.03)},
    /* 锣自己在嗡：很窄的共振，忽大忽小 */
    *weng(k){const d=k.buf(6,2);yield*k.lop(d,[[66,26,.8,1,6,.3,0],[99,30,.7,1,7,.35,0],[131,36,1,1,7,.4,0],[163,38,.8,1,8,.4,0],[203,40,1,1,8,.45,0],[262,44,.95,2,9,.5,0],[338,46,.7,2,9,.5,0],[446,46,.6,2,10,.5,0],[589,46,.42,2,12,.6,0],[790,44,.28,2,12,.6,0],[1090,40,.16,3,14,.7,0]]);return yield*k.norm(d)},
    /* 敲歪了：锣边"锵"一下，裂开的两边互相打，嘎——越来越慢、越来越低，像泄了气 */
    *wai(k){const d=k.buf(.95,2),b=k.buf(.82,2),P=6.28318,e=x=>pow(1-x,.5)*min(1,x*22)*(.68+.32*cos(P*(5.4*x-1.9*x*x)));
      yield*k.stick(b,.012,.74,x=>156*pow(.34,x)+9*sin(x*40),x=>e(x),[[372,9,.9],[611,14,1.2],[958,22,1.3],[1490,20,1.1],[2380,12,.8],[3700,5,.5]],{up:.36,j:.3,p:-.12});yield*k.stick(b,.02,.68,x=>101*pow(.4,x)+6*sin(x*29),x=>.75*e(x),[[318,8,.8],[547,12,1.1],[873,18,1.1],[1710,14,.9]],{up:.4,j:.35,p:.2});yield*k.end(b,.16,4);
      k.nw(d,0,.0005,1.5);k.burst(d,0,.012,3400,1600,.7,1.8,{a:.0002});k.burst(d,0,.04,900,420,.6,1.1,{a:.0005});k.ms(d,0,1,.01,1,[[241,.7,.12],[337,.9,.12],[471,1.1,.11],[689,1.1,.1],[1013,1,.08],[1530,.8,.07],[2290,.6,.05]],{gl:.12,gt:.02,a:.0006});yield*k.norm(d);
      for(const h of[0,1]){const c=d[h],a=b[h];for(let i=0;i<a.length;i++)c[i]=c[i]*.9+a[i]*.36}yield;return yield*k.end(d,.12,1.4)},
    /* 锣槌碰木地板：双数是槌头"咚"，单数是柄"嗒" */
    *ta(k){const U=k.U;return yield*k.ev('ta',1,.04,1.5,function*(d,t,s){const h=s&1,r=U(.95,1.06);k.nw(d,t,h?.0002:.0005,h?.9:1.1);k.ms(d,t,r,.02,h?.6:1.1,[[96,.5,.12],[148,.9,.11],[217,1.1,.09],[318,1,.075],[455,.8,.06]],{gl:.15,gt:.01,a:.0008});k.ms(d,t,r,.02,h?1.2:.7,[[690,.8,.05],[1120,1,.042],[1730,.8,.03],[2620,.5,.02],[3900,.25,.012]],{a:.0002});k.burst(d,t,.006,h?3600:2200,h?2200:1200,.8,.8,{a:.0001})})},
    /* 滚两圈：低低的"咕噜咕噜"，越滚越慢 */
    *gulu(k){const SR=k.SR,D=1.3,d=k.buf(D,2),n=d[0].length,A=k.flt(),B=k.flt(),L=k.flt(),U=k.U;L.set(520,.6);let ph=0,e=0,p=0,la=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n,w=(7.5*pow(1-x,.8)+1.2)*32/SR;ph+=w;const c=Math.abs(sin(3.1416*ph)),g=pow(1-x,.9)*min(1,x*14);A.set(150+90*c,2.2);B.set(330+190*c,2);e=(.1+.9*c*c)*g;p=.3*x;if(ph-la>.5){la+=1;k.ms(d,i/SR,U(.94,1.08),.02,g*.62,[[196,1,.05],[318,.9,.04],[540,.7,.03],[1040,.4,.018]],{a:.0012,p})}if((i&4095)===4064)yield}const r=k.rn(),y=L.lp(A.bp(r)*2.6+B.bp(r)*1.3)*e;d[0][i]+=y*(1-p);d[1][i]+=y}return yield*k.end(d,.15)},
    /* 吐一口气 */
    *xu(k){const L=SSnd.SL.xu,SR=k.SR,d=k.buf(L[0]*L[1]),c=d[0];for(let s=0;s<L[0];s++){const i0=s*L[1]*SR|0,n=.76*SR|0,A=k.flt(),B=k.flt(),C=k.flt(),w=k.wob(3,11,6);let e=0;for(let i=0;i<n;i++){if((i&63)===0){const t=i/SR,x=i/n;A.set((620-230*x)*(1+.05*w(x)),1.6);B.set(1450-420*x,1.4);C.set(3600-1300*x,.8);e=(1-exp(-t/.05))*pow(1-x,1.5)*(1+.14*w(x));if((i&4095)===4032)yield}const r=k.rn();c[i0+i]=(A.bp(r)*2.3+B.bp(r)*.9+C.bp(r)*.35)*e}}return yield*k.cut(d,L,.08)},
    /* 锣的余音倒过来，越吸越急，越来越高，"嗒" */
    *dao(k){const D=.541,d=k.buf(.62,2),e=k.buf(D,2),n=e[0].length;yield*k.bank(e,0,SSnd.gong(k,1.05,{B:.3,L:.09,n:110,br:1.2}),.4,.14);for(const h of[0,1]){const a=e[h],c=d[h];for(let i=0;i<n;i++)c[i]=a[n-1-i]*min(1,i/(.05*k.SR))*min(1,(n-i)/60)*.165;yield}
      const F=k.flt();for(let i=0;i<n;i++){const x=i/n;if((i&63)===0)F.set(300*pow(14,x*x),1.2);const y=F.bp(k.rn())*pow(x,3)*1.6*min(1,(n-i)/60);d[0][i]+=y;d[1][i]+=y*.9;if((i&8191)===8191)yield}
      k.nw(d,D,.0002,1.6);k.ms(d,D,1,.01,1.5,[[410,.6,.05],[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.3,.014]],{a:.0002});k.burst(d,D,.006,3000,1900,.9,.9,{a:.0001});return yield*k.end(d,.03,1.3)},
    /* 慢下来的风和心跳 */
    *feng(k){const D=5,d=k.buf(D,2);yield*k.lop(d,[[58,1.3,.9,1,5,.6,.12],[112,1.5,.9,1,6,.7,.15],[215,1.7,.7,1,7,.8,.2],[410,2,.34,2,9,.9,.2],[860,2,.1,2,10,1,.25],[2100,1.5,.03,2,12,1,.2]]);yield*k.norm(d,.5);for(const t of[.15,1.4,2.65,3.9])for(const[u,g]of[[0,1],[.42,.62]]){for(const[f,a,T]of[[40,.5,.5],[78,.5,.36],[124,.55,.3],[186,.5,.25],[268,.36,.18]])k.mode(d,t+u,f*(u?1.15:1),a*g*.55,T,{gl:.45,gt:.06,a:.012});yield}return yield*k.norm(d)},
    /* 慢动作第一声：硬硬一撞，低低的一大片，金属慢慢胀开 */
    *da(k){const d=k.buf(6.6,2),U=k.U,SR=k.SR,e=k.buf(.5,2);for(const[t,T,g]of[[0,.0009,2.4],[.0009,.0004,2.1],[.0022,.0012,2],[.0048,.0014,1.7],[.0085,.0018,1.4],[.013,.002,1]])k.nw(e,t,T,g,{p:U(-.2,.2)});k.burst(e,0,.02,5200,2200,.5,2.1,{a:.0001});yield;
      for(const[f,g,T]of[[92,.45,.4],[131,.65,.38],[188,1,.36],[262,1.5,.34],[347,1.75,.3],[471,1.75,.26],[640,1.55,.21],[868,1.25,.17],[1180,.95,.12],[1610,.65,.09]])k.mode(e,0,f*U(.98,1.02),g*.9,T,{gl:.45,gt:.018,a:.0008,p:U(-.2,.2)});yield;k.burst(e,0,.2,1050,340,.5,3,{a:.0007});yield;k.burst(e,0,.05,3000,1300,.5,2.2,{a:.0003});yield;yield*k.sub(e,0,.45,40,56,.05,2,.13,.004,.4);
      yield*k.bank(d,0,SSnd.gong(k,.62,{B:2.3,L:1.05,n:320,br:3,lo:1.5,top:16500}),.07,.3,.014,.7);yield*k.norm(d,.6);const n=e[0].length;for(const h of[0,1]){const a=e[h],c=d[h];for(let i=0;i<n;i++)c[i]+=tanh(a[i]*1.15)*min(1,(n-i)/(.25*SR))*.85;yield}return yield*k.end(d,2.8,2)},
    /* 中间的：低低一声"咚" */
    *dong(k){const d=k.buf(2,2);yield*k.bank(d,0,SSnd.gong(k,.66,{B:.4,L:.13,n:36,br:.6,top:2600}),.06,.12);yield;k.ms(d,0,1,.01,6,[[118,.9,.3],[172,1.1,.26],[256,1.2,.22],[361,1,.17],[520,.7,.12]],{gl:.2,gt:.02,a:.003});k.burst(d,0,.07,520,260,.7,7,{a:.002});return yield*k.end(d,.5,1.6)},
    /* 没有力气的一下 */
    *pu(k){const U=k.U;return yield*k.ev('pu',1,.1,1.2,function*(d,t,s){k.ms(d,t,U(.95,1.05),.02,.7,[[131,.8,.12],[203,1,.1],[303,.8,.08],[446,.4,.05]],{gl:-.12,gt:.05,a:.006});k.burst(d,t,.12,620,300,.7,1.3,{a:.008});k.burst(d,t+.004,.2,1500,700,.8,.45,{a:.02})})},
    /* 几万颗细沙落在铜上：每个取样都有机会掉下一颗，越来越稀，最后几颗数得出来 */
    *sha(k){const SR=k.SR,D=1.95,d=k.buf(D,2),U=k.U,n=d[0].length,B=[[2700,1.1,.8],[5000,1.3,1],[8300,1.5,.8],[1730,26,.5],[2510,30,.45],[3390,30,.4],[4630,34,.35]];for(const c of d){const F=B.map(([f,q])=>{const x=k.flt();x.set(f,q);return x});let P=0,a=0;for(let i=0;i<n;i++){if((i&63)===0){const t=i/SR;P=(1-exp(-t/.05))*(15000*exp(-t*4.4)+260*exp(-t*1.9))/SR*(t<1.35?1:0);if((i&4095)===4032)yield}
          let x=0;if(k.rn()*.5+.5<P){const u=k.rn();x=(u<0?-1:1)*(.25+1.3*pow(u,6))}a=0;for(let b=0;b<7;b++)a+=F[b].bp(x)*B[b][2];c[i]=a}}
      for(const[t,g,p]of[[1.3,.5,-.3],[1.46,.7,.25],[1.63,.6,-.1],[1.69,.42,.2],[1.8,.28,.4]]){const f=U(1900,2900);k.nw(d,t,.00004,g*.3,{p});for(const[x,a,T]of[[1,.3,.03],[1.6,.22,.02],[2.4,.12,.014]])k.mode(d,t,f*x,a*g*.7,T,{a:.0001,p});k.mode(d,t,U(560,760),g*.1,.07,{a:.0004,p})}return yield*k.end(d,.1)},
    /* 转着飞出去：一圈一声"呼" */
    *hu(k){const SR=k.SR,D=.86,d=k.buf(D,2),n=d[0].length,A=k.flt(),B=k.flt(),C=k.flt();let ph=.1,e=0,p=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;ph+=(11-4.5*x)*32/SR;const c=.5-.5*cos(6.283*ph),s=c*c*(.3+.7*c);A.set(250+520*s+90*(1-x),1.5);B.set(680+900*s,1.2);C.set(2000+1500*s,.9);e=(.06+.94*s)*min(1,x*20)*pow(1-x,.4);p=.05+.75*x;if((i&4095)===4064)yield}const r=k.rn(),y=(A.bp(r)*2.2+B.bp(r)*1.1+C.bp(r)*.3)*e;d[0][i]=y*(1-p);d[1][i]=y}return yield*k.end(d,.12)},
    /* 小铜锣裂开：锵，嚓 */
    *po(k){const d=k.buf(1.15,2),U=k.U;k.nw(d,0,.00015,1.3);k.burst(d,0,.006,5200,2800,.7,1.2,{a:.0001});for(const[f,g,T]of[[486,.7,.24],[742,1,.26],[1105,.9,.24],[1530,.7,.2],[2090,.6,.18],[2810,.45,.14],[3720,.3,.1],[5100,.2,.07]]){k.mode(d,0,f,g*.7,T,{gl:.05,gt:.03,a:.0004,p:-.15});k.mode(d,0,f*1.013+3,g*.45,T*.8,{gl:.05,gt:.03,a:.0005,p:.2,c:1})}yield;
      const t0=.15;k.nw(d,t0,.0002,1.5);k.burst(d,t0,.13,4600,2300,.6,1.5,{a:.0004});k.burst(d,t0,.05,1300,700,.7,1,{a:.0005});yield;for(let i=0;i<34;i++){const x=pow(i/34,1.3),t=t0+x*.12,p=(i&1?1:-1)*min(.8,.1+x);k.nw(d,t,U(.00004,.0001),U(.5,1.2)*(1-.6*x),{p});k.burst(d,t,U(.002,.006),U(3000,7000),2600,.9,U(.3,.8)*(1-.6*x),{a:.0001,p});if(i%8===7)yield}
      for(let i=0;i<9;i++){const t=t0+.08+.55*pow(U(0,1),1.2),f=U(1700,4600),g=U(.12,.4)*(1.2-t),p=U(-.7,.7);k.mode(d,t,f,g,U(.06,.16),{a:.0001,p});k.mode(d,t,f*1.57,g*.6,U(.04,.1),{a:.0001,p,c:1})}return yield*k.end(d,.2,1.3)},
    /* 编钟：扁钟余音短；旁边贴一个差一点点的，会轻轻晃 */
    *zl(k){return yield*SSnd.zhong(k,220,2.6)},
    *zh(k){return yield*SSnd.zhong(k,880,1.9)},
    *gu(k){return yield*k.ev('gu',1,.1,1.6,(d,t,s)=>k.skin(d,t,[72,71,73][s],[.16,.24,.1][s],1,1.2,[680,780,620][s]))},
    *zg(k){return yield*k.ev('zg',1,.04,0,(d,t,s)=>k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]))},
    /* 一排鼓一起擂 */
    *zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
      yield*k.sub(d,0,.6,44,62,.04,2.4,.12,.002,.36);return yield*k.end(d,.2)},
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    /* 唢呐两支，高低八度：哨片开合很窄，所以又亮又冲；铜碗口自己有共振；音跟音滑过去，长音慢慢抖 */
    *suo(k){const SR=k.SR,{q,a,b,c,e}=SSnd.W,d=k.buf(e+2.4,2),N=[[a,1.4*q,83],[a+1.5*q,.45*q,86],[a+2*q,1.7*q,88],[b,1.4*q,91],[b+1.5*q,.45*q,88],[b+2*q,1.7*q,86],[c,.9*q,81],[c+q,.9*q,83],[c+2*q,.9*q,86],[c+3*q,q,88],[e,1.86,91]].map(a=>[a[0],a[1],440*pow(2,(a[2]-69)/12)]);
      for(const[dt,df,p,g,m]of[[0,1,-.3,.72,1],[.011,.5012,.3,1,.8]]){const A=k.flt(),B=k.flt(),C=k.flt(),H=k.flt(),LP=k.flt(),w=k.wob(30,90,6);H.set(420,.8);LP.set(9500,.6);let ph=0,ph2=.16,f=N[0][2]*.8,am=0,j=0,st=0,vb=0,go=0,tg=0;const n=d[0].length,gl=g*min(1,1-p),gr=g*min(1,1+p),saw=(x,s)=>{let y=2*x-1;if(x<s){const a=x/s;y-=a+a-a*a-1}else if(x>1-s){const a=(x-1)/s;y-=a*a+a+a+1}return y};
        for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR-dt;while(j<N.length-1&&t>=N[j+1][0])j++;const[t0,T,F]=N[j],u=t-t0;go=0;if(u>=0&&u<T+.04){const last=j===N.length-1;f+=(F*(1-(T>.25?.07*exp(-u/.04):0))-f)*(j&&N[j][0]-(N[j-1][0]+N[j-1][1])<.03?.09:.3);vb+=6.28318*(5.6+.7*min(1,u))*32/SR;const V=min(1,max(0,(u-.14)/.3));go=(.8+.2*exp(-u/.05))*(1+.1*V*sin(vb+1))*(u<.02?u/.02:1)*(u>T?max(0,1-(u-T)/.04):1);tg=f*df*(1+(last?.016:.011)*V*sin(vb)+.0022*w(i/n))}st=tg/SR;const br=.55+.45*go;A.set((1080+90*go)*m,2.6);B.set(3050*m*(.96+.05*go),3.4);C.set(5200*m,2.6);if((i&4095)===4064)yield}
          am+=(go-am)*.012;ph+=st;if(ph>=1)ph-=1;ph2=ph+.17;if(ph2>=1)ph2-=1;const x=(saw(ph,st)-saw(ph2,st))*.5*am+k.rn()*.02*am,y=LP.lp(H.hp(x*.22+A.bp(x)*1.25+B.bp(x)*1.05+C.bp(x)*.4));d[0][i]+=y*gl;d[1][i]+=y*gr}yield}return yield*k.end(d,.3)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    /* 玉轻轻放下：先一个角，再坐稳 */
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    /* 木珠一格 */
    *zhu(k){return yield*k.ev('zhu',1,.02,0,function*(d,t,s){for(const[u,g]of[[0,.3],[.009,1]]){k.ms(d,t+u,1,.03,g,[[610,.5,.045],[1090,1,.036],[1660,.75,.027],[2480,.45,.018],[3700,.2,.011]],{a:.0003});k.burst(d,t+u,.005,3600,2400,.9,.5*g,{a:.0001})}})},
    *mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return yield*k.end(d,.05)},
    *fan(k){const U=k.U;return yield*k.ev('fan',2,.05,0,function*(d,t,s){const E=U(.085,.1);k.burst(d,t,.07,2200,4600,.7,.5,{a:.07});for(let i=0;i<40;i++){const x=pow(U(0,1),.7),f=U(1600,6400);k.burst(d,t+x*E,U(.0015,.006),f,f*.85,1.1,U(.1,.5)*(.3+.7*x),{a:.0002,p:x*1.2-.6})}k.burst(d,t+E,.016,2400,1300,.7,.9,{a:.0004});k.burst(d,t+E,.035,700,380,.8,.5,{a:.0007})})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)}
  }})();
  /* 一口编钟：f 主音，D 几秒散 */
  static*zhong(k,f,D){const d=k.buf(D),U=k.U;for(const[x,g,T]of[[1,1,1],[1.0038,.42,.9],[1.19,.07,.5],[2.08,.46,.62],[2.091,.18,.55],[2.92,.34,.42],[4.1,.22,.3],[5.36,.13,.21],[6.71,.08,.15],[8.3,.05,.1]]){k.mode(d,0,f*x,g*.8,T*D*.88,{a:.0007});yield}k.burst(d,0,.02,Math.min(3200,f*4),Math.min(2000,f*2.6),1,.3,{a:.0003});k.ms(d,0,1,0,.26,[[318,1,.05],[702,.8,.035],[1240,.5,.022]],{a:.0004});return yield*k.end(d,.2)}
}
// ===== 玩法：锣上跳出「拍」，马上拍自己的角。最慢的输，拍错、抢拍也输 =====
const KEY='ql1',NMAX=8,BOT=['闪电手','小辣椒','慢半拍'],ZI='拍怕伯柏泊帕抱抬',HU=100,NO=2000,SH=900;   // 单位都是毫秒：快过 0.1 秒是猜的；两秒没拍算最慢；骗人的字亮 0.9 秒
const S={n:4,nm:[],snd:1,ml:3,g:null,end:0,pb:0,w:0,l:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>{const g=S.g,m=(S.nm[i]||'').trim();if(g&&g.solo)return i?BOT[i-1]:m||'你';return m||CJK[i]+'号'};
const sec=t=>(t/1000).toFixed(3),rnd=()=>fair(1e6)/1e6,gau=()=>{let s=-3;for(let i=0;i<6;i++)s+=rnd();return s/.7071};
// 电脑的反应：平常多快、多不稳、偶尔走神多久、会不会上当
const CHR=[{m:.300,s:.034,e:.050,f:.09},{m:.325,s:.045,e:.075,f:.06},{m:.352,s:.055,e:.090,f:.13}];
const botT=c=>Math.round(clamp(c.m+c.s*gau()-c.e*Math.log(1-rnd()),.18,1.6)*1000);
// 一局的安排，开局前全部抽好：c [第几个字, 全暗以后几毫秒跳出来]，最后一个一定是「拍」；f 吓人的木鱼；b 电脑各要多久；w 电脑上当 [谁, 第几次跳字, 多久]
function plan(g){const d=g.rd===1?0:[0,0,0,1,1,1,1,2,2,3][fair(10)],L=[1,2,3,4,5,6,7],c=[];let t=1200+fair(3200),f=0;for(let i=0;i<d;i++){c.push([L.splice(fair(L.length),1)[0],t]);t+=SH+800+fair(2700)}c.push([0,t]);
 if(g.rd>1&&fair(100)<35){const i=fair(c.length),a=i?c[i-1][1]+SH:0,z=c[i][1];if(z-a>1300)f=a+500+fair(z-a-1200)}
 const b=[],w=[];if(g.solo){for(const h of CHR)b.push(botT(h));for(let j=0;j<d;j++)CHR.forEach((h,i)=>{if(rnd()<h.f)w.push([i+1,j,botT(h)])})}return{c,f,b,w}}
// 五个人以上：上场次数最少的先上，一样多就抽
const pickUp=g=>{const a=Array.from({length:g.n},(_,i)=>i);return g.n<=4?a:a.map(i=>[g.tc[i],fair(1e6),i]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]).slice(0,4).map(q=>q[2]).sort((x,y)=>x-y)};
// 一场。lv 每人还有几面锣，up 这一局上场的人，tm 每个上场的人几毫秒（0 是没拍），ls 这一局输的人，fo 抢拍 {w 谁, k 拍了哪个字}，sum cnt bst 每人的总和、次数、最快
function newGame(n,old){const N=n===1?4:n,z=()=>Array(N).fill(0),g={n:N,solo:n===1?1:0,ml:S.ml,lv:Array(N).fill(S.ml),rd:0,tc:z(),pn:z(),sum:z(),cnt:z(),bst:z()};if(old&&old.n===N&&!old.solo&&!g.solo){const m=Math.min(...old.tc);g.tc=old.tc.map(v=>v-m)}nextRound(g);return g}
function nextRound(g){g.rd++;g.up=pickUp(g);redo(g)}
function redo(g){g.pl=plan(g);g.tm=g.up.map(()=>0);g.fo=null;g.ls=[];g.ph='ready'}
function closeR(g){for(const i of g.up){g.tc[i]++;g.pn[i]++}for(const i of g.ls)g.lv[i]--;g.ph=g.lv.some(v=>!v)?'end':'rank';if(g.ph==='end'&&g.solo){if(champs(g).includes(0))S.w++;else if(!g.lv[0])S.l++}}
// 最慢的输；两个一样慢，两个都输；全部一样，就不算
function settle(g){const t=g.tm.map(v=>v||9999),m=Math.max(...t),L=g.up.filter((_,i)=>t[i]===m);g.ls=L.length===g.up.length?[]:L;g.up.forEach((p,i)=>{const v=g.tm[i];if(!v)return;g.sum[p]+=v;g.cnt[p]++;if(!g.bst[p]||v<g.bst[p])g.bst[p]=v});if(g.solo&&g.tm[0]&&(!S.pb||g.tm[0]<S.pb))S.pb=g.tm[0];closeR(g)}
function foulBy(g,sts,k){const w=sts.map(i=>g.up[i]);g.tm=g.up.map(()=>0);g.fo={w,k};g.ls=w.length===g.up.length?[]:w.slice();closeR(g)}
const avg=(g,i)=>g.cnt[i]?g.sum[i]/g.cnt[i]:1e9,order=g=>Array.from({length:g.n},(_,i)=>i).sort((a,b)=>(g.pn[b]>0)-(g.pn[a]>0)||g.lv[b]-g.lv[a]||avg(g,a)-avg(g,b)||(g.bst[a]||1e9)-(g.bst[b]||1e9)||a-b);
// 赢的人：破最少，一样多比平均。连平均都没有（大家只抢拍过），就一起赢
const champs=g=>{const o=order(g),c=o[0];return o.filter(i=>g.pn[i]&&g.lv[i]===g.lv[c]&&avg(g,i)===avg(g,c)).sort((a,b)=>a-b)};
// —— 存档 ——
function okGame(g){try{if(!g||!isInt(g.n,2,NMAX)||(g.solo!==0&&g.solo!==1)||(g.solo&&g.n!==4)||(g.ml!==1&&g.ml!==3)||!isInt(g.rd,1,9999)||!['ready','wait','go','rank','end'].includes(g.ph))return null;const n=g.n,ar=(a,f)=>Array.isArray(a)&&a.length===n&&a.every(f),k=Math.min(4,n);
 if(!ar(g.lv,v=>isInt(v,0,g.ml))||!ar(g.tc,v=>isInt(v,0,99999))||!ar(g.pn,v=>isInt(v,0,9999))||!ar(g.cnt,(v,i)=>isInt(v,0,g.pn[i]))||!ar(g.sum,(v,i)=>isInt(v,g.cnt[i]*HU,g.cnt[i]*NO))||!ar(g.bst,(v,i)=>g.cnt[i]?isInt(v,HU,NO)&&v*g.cnt[i]<=g.sum[i]:v===0))return null;
 const up=g.up;if(!Array.isArray(up)||up.length!==k||!up.every(v=>isInt(v,0,n-1))||new Set(up).size!==k)return null;const fin=g.ph==='rank'||g.ph==='end',zero=g.lv.some(v=>!v);if(zero!==(g.ph==='end')||g.pn.reduce((a,b)=>a+b,0)!==(g.rd-(fin?0:1))*k||g.lv.some((v,i)=>g.ml-v>g.pn[i]))return null;
 const o={n,solo:g.solo,ml:g.ml,lv:g.lv.slice(),rd:g.rd,tc:g.tc.slice(),pn:g.pn.slice(),sum:g.sum.slice(),cnt:g.cnt.slice(),bst:g.bst.slice(),up:up.slice()},tk=Array.isArray(g.tm)&&g.tm.length===k&&g.tm.every(v=>v===0||isInt(v,HU,NO));
 if(!fin){redo(o);if(g.ph==='go'&&tk&&g.tm.some(v=>v)){o.tm=g.tm.slice();settle(o)}return o}   // 有人拍了才关掉网页：没拍的就是最慢
 if(!tk||!Array.isArray(g.ls)||g.ls.length>=k||!g.ls.every(v=>up.includes(v))||new Set(g.ls).size!==g.ls.length)return null;o.pl=null;o.tm=g.tm.slice();o.ls=g.ls.slice();o.ph=g.ph;o.fo=null;if(g.fo){if(!Array.isArray(g.fo.w)||!g.fo.w.length||!g.fo.w.every(v=>up.includes(v))||!isInt(g.fo.k,-1,7))return null;o.fo={w:g.fo.w.slice(),k:g.fo.k}}if(o.ph==='end'&&!o.ls.some(i=>!o.lv[i]))return null;return o}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.ml=o.ml===1?1:3;S.w=isInt(o.w,0,99999)?o.w:0;S.l=isInt(o.l,0,99999)?o.l:0;S.pb=isInt(o.pb,HU,NO)?o.pb:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，ready 按自己的角，arm 鼓点滚一秒，wait 全暗在等，go 「拍」出来了，slow 倒带重播，foul 有人抢拍，rank 每个角写成绩，over 整场的结果
let mode='boot',busy=false,NOW=0,FI=16.7;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={ts:1,shake:0,shT:0,cam:'home',ct:.9,fast:1,win:0,wt:0,lk:0,ht:3};
const LT={amb:.6,key:.55,go:0,gl:0,bk:0,shk:0,r:5};                // 灯要走到哪里、走多快
const WT={t:0,i:0,k:-1,s0:0,off:0,lk:-1,fi:false,fc:[]};           // 等字：过了多久、下一个是第几个、现在亮的是第几个字、什么时候亮的
const GO={t0:0,n:0,el:0},RD=[0,0,0,0];
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const mood=(amb,key,go=0,gl=0,r=5,now)=>{Object.assign(LT,{amb,key,go,gl,r});if(now)Object.assign(V,{amb,key,go,gl})};
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{ts:1,fast:1,win:0,wt:0,lk:0,ht:3});Object.assign(V,{ray:0,rad:0,ca:0,dg:0,fade:1,dim:1,wa:1});V.wv[3]=0;V.sd.shk=LT.shk=0;V.sd.vis=1;ZS.length=0;RP.on=false;RD.fill(0);WT.fc.length=0;if(V.sd.t>=0)V.sd.t=9;waveClear();for(const m of MA){m.free=null;m.q=null}sfx.tense(0);sfx.bed(0)}
function cutTo(f,a=.14,b=.36){busy=true;seq().tw(0,a,k=>{V.fade=1-k},EZ.in2).at(a+.01,()=>{f();busy=true;CM.k=null;V.fade=0;seq().tw(0,b,k=>{V.fade=k},EZ.out2).at(.05,()=>{busy=false})})}
function setup(g){seats(g.up.length,g.solo)}
function start(n){const old=S.g;S.n=n;S.g=newGame(n,old);save();cutTo(()=>{fresh();setup(S.g);enter()})}
function enter(){const g=S.g;awake(true);if(g.ph==='rank')toRank(true);else if(g.ph==='end'){V.div=[0,0,0,0];mood(.80,.85,.5,.4,5);A.win=2;setM('over')}else toReady()}
function toReady(){RD.fill(0);mood(.66,.60,0,0,4);LT.shk=0;PL.forEach((p,i)=>{p.gt=.32;p.ht=1});MA.forEach(m=>{m.tt=.40});A.lk=NOW+350;setM('ready')}
// —— 准备：按一下自己的角 ——
function readyUp(i){const g=S.g;if(RD[i]||NOW<A.lk||busy)return;RD[i]=1;sfx.ready(RD.reduce((a,b)=>a+b,0)-1);haptic(14);const p=PL[i];p.g=1.15;p.gt=.85;p.ht=1;MA[i].tt=.66;ui.pressed(i);
 if(g.solo&&i===0)for(let k=1;k<4;k++)later(.09*k,()=>{if(S.g===g&&!RD[k])readyUp(k)});if(g.up.every((_,k)=>RD[k]))later(.22,()=>{if(S.g===g)arm()})}
function arm(){const g=S.g;if(g.ph==='rank'){nextRound(g)}else redo(g);save();RD.fill(0);setM('arm');sfx.arm();A.cam='top';A.ct=.5;LT.shk=1;LT.r=2.2;mood(.40,.34,0,0,2.4);MA.forEach(m=>{m.tt=.72});
 seq().tw(0,1,k=>{A.shake=Math.max(A.shake,.0012+.0035*k*k);PL.forEach(p=>{p.gt=.85-.35*k})}).at(1,()=>{if(S.g!==g||mode!=='arm')return;mood(.120,.050,0,0,30);PL.forEach(p=>{p.g=p.gt=0});LT.shk=.16;V.sd.shk=.16;g.ph='wait';save();Object.assign(WT,{t:0,i:0,k:-1,s0:0,off:-9e9,lk:-1,fi:false});WT.fc.length=0;setM('wait')})}
// —— 等字 ——
function popZ(k){ZS.length=0;for(const z of LY.z)ZS.push({k,x:z[0],z:z[1],rot:z[2],s:z[3],a:1,b:.82,pop:1.22});seq().tw(0,.10,q=>{for(const z of ZS)z.pop=mix(1.22,1,q)},EZ.out2);mood(.52,.46,1,.9,30,true);lamp(0,[0,1.2,0],[1,.72,.36],1.9,.3)}
function hideZ(){const L=ZS.splice(0);ZS.push(...L);seq().tw(0,.14,k=>{for(const z of L){z.a=1-k;z.pop=1-.12*k}}).at(.15,()=>{for(const z of L){const i=ZS.indexOf(z);if(i>=0)ZS.splice(i,1)}});mood(.120,.050,0,0,9);seq().tw(0,.25,k=>lamp(0,[0,1.2,0],[1,.72,.36],1.9*(1-k),.3))}
function waitStep(dt){if(mode==='wait'){const g=S.g,c=g.pl.c;WT.t+=dt;sfx.tense(clamp(.30+WT.t/12));if(WT.fc.length){foulNow();return}
  if(g.pl.f&&!WT.fi&&WT.t*1000>=g.pl.f){WT.fi=true;sfx.fish(R(-.7,.7));haptic(10);A.shake=Math.max(A.shake,.006)}
  if(WT.k>=0){for(const q of g.pl.w)if(q[1]===WT.k&&NOW>=WT.s0+q[2]){WT.fc.push([q[0],WT.s0+q[2],c[WT.k][0]]);foulNow();return}if(NOW>=WT.s0+SH){WT.lk=c[WT.k][0];WT.k=-1;WT.off=NOW;hideZ();sfx.phew()}}
  else if(WT.i<c.length&&WT.t*1000>=c[WT.i][1]){const z=c[WT.i],r=z[0]===0;popZ(z[0]);sfx.show();WT.s0=NOW+FI;WT.k=WT.i++;if(r){sfx.tense(0);g.ph='go';GO.t0=WT.s0;GO.n=0;GO.el=0;setM('go')}}}
 else if(mode==='go'){const g=S.g;if(WT.fc.length){foulNow();return}if(g.solo)for(let i=1;i<4;i++)if(!g.tm[i]&&NOW>=GO.t0+g.pl.b[i-1])record(i,g.pl.b[i-1]);if(mode==='go'&&NOW>GO.t0+NO+70)finish()}}
// 一只手碰到屏幕。i 哪个角，ts 碰到的时间
function press(i,ts){const g=S.g;if(!g||i<0||i>=g.up.length)return;if(mode==='ready'){readyUp(i);return}if(mode==='rank'){if(NOW<A.lk||busy)return;if(g.n>4){sfx.swish();nextRound(g);save();seatDom();toReady()}else readyUp(i);return}
 if(mode==='wait'){if(WT.t<.25)return;const on=WT.k>=0&&ts>=WT.s0;WT.fc.push([i,ts,on?g.pl.c[WT.k][0]:ts-WT.off<550?WT.lk:-1]);return}
 if(mode==='go'){const t=ts-GO.t0;if(t<HU){if(GO.n===0)WT.fc.push([i,ts,t<0?-1:0]);else record(i,HU);return}if(t<=NO)record(i,t);return}
 if(mode==='slow'&&RP.on&&RP.t>RP.end+1.1){RP.t=Math.max(RP.t,RP.out-.02);return}if(mode==='over'&&A.win===1&&A.wt>2)winPanel()}
function record(i,t){const g=S.g;if(g.tm[i])return;g.tm[i]=clamp(Math.round(t),HU,NO);save();const k=GO.n++,p=PL[i];sfx.hit(k,clamp(p.x/1.4,-1,1));if(!(g.solo&&i))haptic(k?16:34);p.g=1.3;p.gt=.7;slamM(i,k===0?1:.55,k===0);if(k===0){mood(.70,.72,1,.7,6);V.wa=.42}if(g.tm.every(v=>v))finish()}
function finish(){const g=S.g;settle(g);save();toSlow()}
// —— 锣槌砸下去 ——
function slamM(i,v=1,first=false){const m=MA[i],a=m.th;m.q&&m.q.kill();m.man=true;m.q=seq().tw(0,.034,k=>{m.th=a*(1-k*k)}).at(.034,()=>{m.th=0;bang(i,v,first)}).tw(.05,.13,k=>{m.th=.26*k},EZ.out2).at(.19,()=>{m.man=false;m.tt=.24})}
// 槌头碰到锣的那一刻：锣面起波，金沙炸起来
function bang(i,v,first){const m=MA[i],h=malHead(m),x=h[0],z=h[2];thump(x,z,(mode==='over'?.040:mode==='go'&&!first?.034:.062)*v,.078);if(first&&V.sd.t<0)Object.assign(V.sd,{t:0,hx:x,hz:z,hz2:0,hi:1});A.shake=Math.max(A.shake,.017*v);wave([x,0,z],(mode==='go'?.020:.040)*v,.55,1.0);const l=first?0:1+i%3;seq().tw(0,.45,k=>lamp(l,[x*.85,.45,z*.85],[1,.72,.36],(first?(mode==='over'?3.2:5.5):mode==='slow'?2.4:0)*(1-k)*(1-k)+(first&&mode==='go'?1.2:0),.22));spray(x,z,v)}
function spray(x,z,v,n=1){for(let j=0;j<34*v*n;j++){const a=R(0,TAU),s=R(.6,2.6);emit({k:3,x:x+Math.sin(a)*.12,y:.05,z:z+Math.cos(a)*.12,vx:Math.sin(a)*s,vy:R(1.2,4.4),vz:Math.cos(a)*s,g:7,dr:.8,s:R(.004,.009),c:[2.6,1.5,.55],L:R(.25,.65),st:1.6})}for(let j=0;j<14*v*n;j++){const a=R(0,TAU),s=R(.3,1.5);emit({k:1,x:x+Math.sin(a)*.14,y:.06,z:z+Math.cos(a)*.14,vx:Math.sin(a)*s,vy:R(1.5,4.2),vz:Math.cos(a)*s,g:3.2,dr:1.3,s:R(.007,.015),c:[1.2,.82,.34],L:R(.8,1.7),w:R(-14,14)})}}
// —— 抢拍 ——
function foulNow(){const g=S.g,m=Math.min(...WT.fc.map(f=>f[1])),w=WT.fc.filter(f=>f[1]-m<.6),sts=[...new Set(w.map(f=>f[0]))],k=w[0][2];WT.fc.length=0;sfx.tense(0);foulBy(g,sts,k);save();setM('foul');busy=true;haptic([60,30,90]);sfx.foul();const L=ZS.slice();
 for(const i of sts){PL[i].g=-1.3;PL[i].gt=-.9;slamM(i,.8,true)}mood(.34,.30,L.length?.7:.25,0,7);seq().tw(0,.9,q=>{const p=PL[sts[0]];lamp(2,[p.x*.7,.6,p.z*.7],[1,.10,.05],2.6*(1-q),.3)}).tw(0,.5,q=>{V.dg=.55*(1-q)});if(L.length)later(.46,()=>{if(mode==='foul'){hideZ();mood(.34,.30,.12,0,5)}});
 later(.55,()=>{if(mode==='foul')ui.fate('foul')});later(.42,()=>{for(const i of sts)throwM(i,.8)});later(2.8,()=>{if(S.g===g&&mode==='foul'){busy=false;after()}})}
function after(){S.g.ph==='end'?toOver():toRank()}
// —— 倒带，慢动作 ——
const TA=.45,TB=1.0,TH=1.40,RP={on:false,t:0,L:[],end:0,out:0,az:.4,dir:1,th:[]};
function toSlow(){const g=S.g,L=g.up.map((p,i)=>({i,p,t:g.tm[i],hit:false})).filter(q=>q.t).sort((a,b)=>a.t-b.t);sfx.tense(0);if(!L.length){setM('foul');ui.fate('none');hideZ();later(1.9,()=>{if(S.g===g)after()});return}
 setM('slow');busy=true;const a=L[0].t,z=L[L.length-1].t,sp=.5+.85*clamp((z-a)/120);L.forEach((q,k)=>{q.k=k;q.at=TH+(z>a?sp*(q.t-a)/(z-a):0);if(k)q.at=q.t>L[k-1].t?Math.max(q.at,L[k-1].at+.15):L[k-1].at});
 const nt=g.tm.some(v=>!v),end=L[L.length-1].at+(nt?.55:0),l=g.ls.length?g.up.indexOf(g.ls[0]):L[L.length-1].i,m=MA[l],f=Math.atan2(m.x,m.z),dir=f>0?1:-1;Object.assign(RP,{on:true,t:0,L,end,out:end+2.75,nt,az:f-dir*.42,dir,th:[],nn:L.length+(nt||!g.ls.length?1:0),thr:false})}
const clkOf=t=>{const L=RP.L;if(t<=TB)return 0;let p=0,q=TB;for(const h of L){if(t<h.at)return mix(p,h.t,q===TB?EZ.out2(clamp((t-q)/(h.at-q))):(t-q)/Math.max(.001,h.at-q));p=h.t;q=h.at}return p};
function slowStep(dt){const r=RP;if(!r.on)return;const o=r.t;r.t+=dt;const t=r.t,g=S.g,by=x=>o<x&&t>=x;
 if(by(TA)){sfx.rewind();sfx.bed(1);r.sd=Math.max(0,V.sd.t);r.th=MA.map(m=>{m.q&&m.q.kill();m.q=null;m.man=true;return m.th});A.cam='slow';A.ct=.42;PT.length=0;ui.clk(1);mood(.86,.92,.55,.25,6);LT.bk=.09;LT.shk=0}
 if(t>=TA&&t<TB){const k=EZ.io((t-TA)/(TB-TA));V.sd.t=r.sd*(1-k);V.wa=.42*(1-k);MA.forEach((m,i)=>{m.th=mix(r.th[i],.66,k)});for(const z of ZS)z.a=Math.max(0,1-k*1.8);V.ca=.006*Math.sin(PI*k)}
 if(by(TB)){V.sd.t=-1;V.ca=0;waveClear();V.wa=.50;ZS.length=0;A.ts=.17}
 if(t>=TB){for(const h of r.L){const m=MA[h.i],u=t-h.at;if(m.free)continue;if(u<0)m.th=.66*(1-Math.pow(clamp(1+u/.42),2.4));else{if(!h.hit){h.hit=true;m.th=0;bang(h.i,h.k?.62:1.25,h.k===0);sfx.slow(h.k,r.nn);haptic(h.k?16:40);ui.row(h);if(!h.k){A.shake=Math.max(A.shake,.024);seq().tw(0,.5,k=>{V.rad=.10*(1-k)})}}m.th=.42*(1-Math.exp(-u*1.9))}}ui.num(clkOf(t))}
 if(by(r.end+.16))ui.fate(g.ls.length?'slow':'tie');if(by(r.end+.31)&&g.ls.length){sfx.stamp();A.shake=Math.max(A.shake,.02);haptic(45)}if(by(r.end+.34)){if(g.ls.length){for(const p of g.ls)throwM(g.up.indexOf(p),1);sfx.fly()}sfx.sand(1);A.ct=.8}if(t>r.end+.34)A.ts=mix(.17,1,ss(r.end+.34,r.end+1.0,t));
 if(by(r.out)){r.on=false;busy=false;A.ts=1;V.wa=1;LT.bk=0;sfx.bed(0);ui.clk(0);after()}}
// 最慢那一支锣槌被震飞
function throwM(i,v=1){const m=MA[i];if(m.free)return;m.q&&m.q.kill();m.q=null;m.man=true;const M=malM(m),c=M4.pt(M,[0,ML*.72,0]),a=Math.atan2(m.x,m.z);m.fl={M,c,u:0,a:m.a,v:[Math.sin(a+.5)*.75*v,R(3.6,4.1)*v,Math.cos(a+.5)*.75*v],w:R(8.5,10.5),s:R(-2.4,2.4)};m.free=M}
function flyStep(m,dt){const f=m.fl;f.u+=dt;const u=f.u,p=[f.c[0]+f.v[0]*u,f.c[1]+f.v[1]*u-4.3*u*u,f.c[2]+f.v[2]*u];m.free=M4.chain(M4.T(...p),M4.Y(f.a+f.s*u),M4.X(-f.w*u),M4.Y(-f.a),M4.T(-f.c[0],-f.c[1],-f.c[2]),f.M);m.on=p[1]>-3}
function backM(){for(const m of MA){m.free=null;m.fl=null;m.on=true;m.man=false;m.q=null;m.tt=.40;m.th=Math.min(m.th,.6)}}
// —— 每个角写成绩 ——
function toRank(again){const g=S.g;backM();RD.fill(0);A.lk=NOW+(again?350:950);mood(.66,.60,0,0,3);LT.shk=0;PL.forEach((p,i)=>{p.ht=0;p.gt=g.ls.includes(g.up[i])?-.42:.16});setM('rank');if(!again&&g.ls.length)later(.40,()=>{if(mode==='rank'){sfx.lose();haptic(24)}})}
// —— 手快有 ——
// 赢了：先滚半秒锣槌（全场压暗），大锣那一下 .56 秒才亮灯、盖「手快有」、满天金片；后面几槌跟着音乐的大拍子
function toOver(){backM();V.wa=.16;V.div=[0,0,0,0];A.win=1;A.wt=0;setM('over');awake(false);mood(.36,.34,.10,.34,10);LT.shk=0;PL.forEach(p=>{p.gt=0;p.ht=1});sfx.win();haptic([12,58,12,58,12,58,12,58,12,58,12,58,12,40,130]);
 const n=MA.length,on=(t,f)=>later(t,()=>{if(mode==='over')f()}),all=(v,f)=>{for(let i=0;i<n;i++){MA[i].tt=.62;slamM(i,i?v*.7:v,f&&!i)}},
  rain=(m,h=1)=>{for(let j=0;j<m;j++){const a=R(0,TAU),q=R(0,.5),s=R(.2,1.5);emit({k:1,x:Math.sin(a)*q,y:.1,z:Math.cos(a)*q,vx:Math.sin(a)*s,vy:R(3.2,6.4)*h,vz:Math.cos(a)*s,g:3.0,dr:.9,s:R(.010,.024),c:[1.25,.86,.36],L:R(1.8,3.2),w:R(-13,13),fo:.7})}};
 for(let j=0;j<7;j++)on(.02+j*.072,()=>slamM(j%n,.12+.05*j));on(.526,()=>all(1.1,true));on(.41,()=>ui.win(1));on(.56,()=>{mood(.90,.92,.55,.45,8);rain(110)});on(1.25,()=>rain(40,.85));
 [2.08,2.27,3.22,3.41].forEach((t,j)=>on(t-.034,()=>{MA[j%n].tt=.6;slamM(j%n,.6);if(j%2===0)rain(46)}));on(4.346,()=>all(.7));on(3.75,()=>{if(A.win===1)winPanel()})}
function winPanel(){A.win=2;ui.win(2)}
// ===== 界面、四个角、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['ftN',20],['wnN',22]])fit($(i),m)};
const SVG='http://www.w3.org/2000/svg',icon=(id,c,vb='0 0 24 24')=>{const s=document.createElementNS(SVG,'svg');s.setAttribute('viewBox',vb);s.setAttribute('class',c);s.setAttribute('aria-hidden','true');const u=document.createElementNS(SVG,'use');u.setAttribute('href','#'+id);s.append(u);return s};
const lvs=(g,i,cut)=>{const d=el('span','lv');d.setAttribute('aria-label','还有 '+g.lv[i]+' 面锣');for(let k=0;k<g.ml;k++){const on=k<g.lv[i],br=cut&&k===g.lv[i];d.append(icon(on||br?'lo':'lob','lg'+(on?'':br?' br':' no')))}if(cut)later(.42,()=>{const e=d.querySelector('.br');if(e&&e.isConnected){e.setAttribute('class','lg no pop');e.firstChild.setAttribute('href','#lob')}});return d};
const names1=l=>l.length>3?CJK[l.length-1]+'个人':l.map(nameOf).join('、');
// —— 排位置：每个人守哪里、盘子多大、字朝哪边、锣槌从哪里来 ——
let LY=null,FLAT=matchMedia('(pointer:coarse)').matches,uiKey='',showNm=false;
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};
const RADW=-Math.PI/180,dirA=(x,z)=>Math.atan2(-x,-z);
function lay(n,solo){const W=G.cw||innerWidth,H=G.ch||innerHeight,I=insets(),w=W-I[1]-I[3],h=H-I[0]-I[2],cx=I[3]+w/2,cy=I[0]+h/2,por=h>=w*1.05,fl=FLAT&&!solo,L={W,H,I,cx,cy,por,fl,solo:!!solo,n,s:[],z:[[0,0,0,.62]],div:[0,0,0,0]};
 if(solo){L.s=(por?[[0,1.76,.47,.38,1],[-.84,-1.52,.31,-.80,-1],[0,-1.76,.31,.0,-1],[.84,-1.52,.31,.80,-1]].map(q=>({x:q[0],z:q[1],r:q[2],a:dirA(Math.sin(q[3]),q[4]*Math.cos(q[3]))})):[[1.90,.42,.50,.35],[-1.72,.92,.33,PI-.62],[-1.98,0,.33,PI],[-1.72,-.92,.33,PI+.62]].map(q=>({x:q[0],z:q[1],r:q[2],a:dirA(Math.cos(q[3]),Math.sin(q[3]))}))).map((q,i)=>Object.assign(q,{rot:0,sd:i?-1:1,key:i?'':'Space',zw:i?w*.31:w*.6}));return L}
 const st=h<600?26:32,Rg=por?Math.min(w*.485,h*.24):Math.min(h*.45,w*.215),D=H/2/(Math.tan(.25)*Rg),k=(D+.24)/D/Rg;L.Rg=Rg;L.D=D;
 const Q=por?(n===2?[[0,1],[0,-1]]:n===3?[[-.5,1],[.5,1],[0,-1]]:[[-.5,1],[.5,1],[.5,-1],[-.5,-1]]):(n===2?[[-1,0],[1,0]]:n===3?[[-1,0],[1,.5],[1,-.5]]:[[-1,.5],[1,.5],[1,-.5],[-1,-.5]]);
 L.div=por?(n===2?[0,1,0,0]:n===3?[0,1,1,0]:[1,1,0,0]):(n===2?[1,0,0,0]:n===3?[1,0,0,1]:[1,1,0,0]);
 for(const q of Q){let X,Y,r,rot=0,zw,sd=1,p;
  if(por){const up=q[1]<0,yE=h/2-st;X=q[0]*w/2;zw=q[0]?w/2:w;r=Math.min(zw/2*.80,w*.25);while(r>34&&Math.hypot(X,yE-r)<1.04*Rg+r)r--;const hi=yE-r;let lo=hi;while(lo>0&&Math.hypot(X,lo-1)>=1.06*Rg+r)lo--;Y=mix(lo,hi,.55)*(up?-1:1);rot=up&&fl?180:0;if(up&&!fl)sd=-1;const t=q[0]?.82:.62;p=[(q[0]?Math.sign(q[0]):up?-1:1)*Math.sin(t),(up?-1:1)*Math.cos(t)]}
  else{const e=Math.sign(q[0]),sw=w/2-1.04*Rg,side=fl&&!q[1],zh=q[1]?h/2:h;rot=side?(e<0?90:-90):fl&&q[1]<0?180:0;r=side?Math.min((sw-st-8)/2,h*.28):Math.min(sw/2*.86,(zh-st-14)/2);X=e*(side?1.04*Rg+(sw-st)/2:w/2-sw/2);Y=q[1]*h/2-(side?0:(rot?-1:1)*st/2);zw=side?h*.8:sw;const t=q[1]?.98:.42;p=q[1]?[e*Math.sin(t),Math.sign(q[1])*Math.cos(t)]:[e*Math.cos(t),-e*Math.sin(t)]}
  const ky=por?(q[1]>0?(q[0]>0?'KeyM':'KeyZ'):(q[0]<0?'KeyQ':'KeyP')):(q[0]<0?(q[1]>0?'KeyZ':'KeyQ'):(q[1]>0?'KeyM':'KeyP'));L.s.push({x:X*k,z:Y*k,r:r*k,rot,sd,zw,a:dirA(...p),key:ky})}
 if(fl)L.z=!por&&n===2?[[-.41,0,PI/2,.40],[.41,0,-PI/2,.40]]:[[0,.41,0,.40],[0,-.41,PI,.40]];return L}
function seats(n,solo){LY=lay(n,solo);PL.length=MA.length=0;for(const s of LY.s){PL.push({x:s.x,z:s.z,r:s.r,ry:s.rot*RADW,g:0,h:1,rg:.12,gt:.2,ht:1});MA.push({x:-Math.sin(s.a)*1.46,z:-Math.cos(s.a)*1.46,a:s.a,th:.42,tt:.42,vt:0,on:true,man:false,q:null,free:null})}V.div=LY.div;seatDom()}
// 转屏、拉窗口：人不变，位置重新排
function relay(){if(!LY)return;const o=LY;LY=lay(o.n,o.solo);LY.s.forEach((s,i)=>{Object.assign(PL[i],{x:s.x,z:s.z,r:s.r,ry:s.rot*RADW});Object.assign(MA[i],{x:-Math.sin(s.a)*1.46,z:-Math.cos(s.a)*1.46,a:s.a})});V.div=mode==='home'||mode==='over'?[0,0,0,0]:LY.div;if(ZS.length){const k=ZS[0].k,b=ZS[0].b;ZS.length=0;for(const z of LY.z)ZS.push({k,x:z[0],z:z[1],rot:z[2],s:z[3],a:1,b,pop:1})}seatDom()}
const zoneAt=(x,y)=>{const l=LY;if(!l)return-1;if(l.solo)return 0;const d=y>l.cy,e=x<l.cx;if(l.por)return l.n===2?(d?0:1):l.n===3?(d?(e?0:1):2):d?(e?0:1):(e?3:2);return l.n===2?(e?0:1):l.n===3?(e?0:d?1:2):d?(e?0:1):(e?3:2)};
// —— 四个角的字 ——
const SE=[];
function seatDom(){const b=$('seats');b.replaceChildren();SE.length=0;LY.s.forEach((s,i)=>{const e=el('section','seat'+(LY.solo&&i?' bot':'')+(s.sd<0?' up':'')),r=el('i','rg'),c=el('div','cd'),t=el('div','st');e.append(r,c,t);b.append(e);SE.push({e,r,c,t,x:-99,y:0,p:0})});seatUI()}
const RANK=['第一','第二','第三','第四'];
function cardOf(g,i){const id=g.up[i],t=g.tm[i],bad=g.ls.includes(id),d=[];if(g.fo){const f=g.fo.w.includes(id);d.push(el('em',null,f?'抢拍':'没事'));if(f)d.push(el('b','tx',g.fo.k>0?'拍了「'+ZI[g.fo.k]+'」':g.fo.k===0?'太快，是猜的':'字还没出来'));return{d,c:bad?'bad':f?'':'dim'}}
 if(!g.ls.length)return{d:[el('em',null,t?'一样快':'没有拍'),...(t?[el('b',null,sec(t)),el('i',null,'秒')]:[])],c:''};if(bad)return{d:t?[el('em',null,'最慢'),el('b',null,sec(t)),el('i',null,'秒')]:[el('em',null,'最慢'),el('b','tx','没有拍')],c:'bad'};
 const o=[...new Set(g.tm.filter(v=>v))].sort((a,b)=>a-b);return{d:[el('em',null,RANK[o.indexOf(t)]),el('b',null,sec(t)),el('i',null,'秒')],c:o[0]===t?'fst':''}}
function seatUI(cut){const g=S.g,on=g&&['ready','arm','wait','go','rank'].includes(mode);SE.forEach((q,i)=>{const s=LY.s[i];q.c.replaceChildren();q.t.replaceChildren();q.e.classList.remove('prs');if(!on)return;const id=g.up[i],n=el('b',null,nameOf(id));q.t.append(n);if(mode==='ready'||mode==='rank'){q.t.append(lvs(g,id,cut&&g.ls.includes(id)));if(!FLAT&&s.key&&!(g.n>4&&mode==='rank'))q.t.append(el('kbd',null,s.key==='Space'?'空格':s.key.slice(3)))}q.t.style.width=Math.round(s.zw)-8+'px';
  if(mode==='rank'){const c=cardOf(g,i);q.c.append(...c.d);q.c.className='cd '+c.c}else q.c.className='cd'})}
function seatStep(){if(!SE.length||!['ready','arm','wait','go','rank'].includes(mode))return;LY.s.forEach((s,i)=>{const y=YT+.072*s.r,a=scr2([s.x,y,s.z]),b=scr2([s.x+s.r,y,s.z]),q=SE[i],r=Math.hypot(b[0]-a[0],b[1]-a[1]);if(Math.abs(q.x-a[0])+Math.abs(q.y-a[1])+Math.abs(q.p-r)<.25)return;q.x=a[0];q.y=a[1];q.p=r;q.e.style.transform='translate('+a[0].toFixed(1)+'px,'+a[1].toFixed(1)+'px) rotate('+s.rot+'deg)';q.e.style.setProperty('--r',r.toFixed(1)+'px')});const m=scr2([0,.04,0]),e=$('mid');if(Math.abs((e._x||0)-m[0])+Math.abs((e._y||0)-m[1])>.25){e._x=m[0];e._y=m[1];e.style.transform='translate(-50%,-50%) translate('+m[0].toFixed(1)+'px,'+m[1].toFixed(1)+'px)'}}
function midUI(){const g=S.g,m=$('mid');if(!g||(mode!=='ready'&&mode!=='rank')){m.className='';return}const t=mode==='ready'?(g.solo?'按一下，准备':g.rd===1&&g.pn.every(v=>!v)?'每个人按一下自己的角':'按一下自己的角'):g.n>4?'按一下，换下一组上场':g.solo?'按一下，下一局':'再按一下，下一局';$('miD').textContent=t;$('miU').textContent=LY.fl?t:'第 '+(g.rd+(mode==='rank'?0:0))+' 局';m.className='on'+(LY.fl?' fl':'')+(!LY.por&&LY.fl&&LY.n===2?' sd':'')}
// —— 倒带时的字、盖章 ——
const ui={
 pressed(i){const q=SE[i];if(q)q.e.classList.add('prs')},
 clk(on){const c=$('clk');if(on){$('ckL').replaceChildren();$('ckN').textContent='0.000';c.className='on'}else c.className=''},
 num(t){const e=$('ckN'),s=sec(t);if(e.textContent!==s)e.textContent=s},
 row(h){const g=S.g,bad=g.ls.includes(h.p),o=[...new Set(g.tm.filter(v=>v))].sort((a,b)=>a-b),r=el('p',bad?'bad':h.k===0?'fst':'');r.append(el('i',null,bad?'最慢':RANK[o.indexOf(h.t)]),el('b',null,nameOf(h.p)),el('strong',null,sec(h.t)));$('ckL').append(r)},
 fate(k){const g=S.g,f=$('fate'),im=$('ftI');let a='',b='',s='',c='no';if(k==='foul'){s='./qiang.webp';a=names1(g.fo.w);b=!g.ls.length?'全部人一起，不算':g.fo.k>0?'那是「'+ZI[g.fo.k]+'」，不是「拍」':g.fo.k===0?'还不到 0.1 秒，是猜的':'字还没出来就拍了'}
  else if(k==='slow'){s='./man.webp';a=names1(g.ls);const t=g.tm[g.up.indexOf(g.ls[0])],o=g.tm.filter(v=>v&&v!==t).sort((x,y)=>y-x)[0];b=!t?'两秒都没有拍':g.ls.length>1?'一样慢，一起输':'只慢了 '+sec(t-o)+' 秒';if(t&&g.ls.length===1&&t-o>=200)b='慢了 '+sec(t-o)+' 秒'}
  else{c='ok';a=k==='tie'?'一样快':'都没有拍';b='这一局不算，再来'}
  im.hidden=!s;if(s){im.src=s;im.alt=k==='foul'?'抢拍了':'手慢无'}$('ftN').textContent=a;$('ftT').textContent=b;f.className='on '+c;fits()},
 win(k){const w=$('win'),g=S.g;if(k===1){const L=champs(g),c=L[0];$('wnN').textContent=names1(L);$('wnT').textContent=g.ml===1&&g.tm[g.up.indexOf(c)]?sec(g.tm[g.up.indexOf(c)])+' 秒':g.cnt[c]?'平均 '+sec(avg(g,c))+' 秒':'';w.className='on'}else{w.className='';B.dataset.w=1;VIEWgo()}fits()}};
const head=(t,s)=>{const h=el('div','ph');h.append(el('h2',null,t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=n===1?'你':CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ml=el('div','two');ml.setAttribute('role','group');ml.setAttribute('aria-label','玩多久');const ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));[...ml.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.ml===(i?1:3)));tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'跟三个电脑比':CJK[S.n-1].replace('二','两')+'个人开始';
   ld.textContent=S.n===1?'锣上跳出「拍」，马上按屏幕。跳出别的字，千万不要动。最慢的输。':S.n>4?'手机平放桌上，一次四个人上场，一人守一个角，轮流来。跳出「拍」才拍，最慢的输。':'手机平放桌上，'+(S.n===2?'一人守一头':'一人守一个角')+'。锣上跳出「拍」，马上拍自己'+(S.n===2?'那一头':'的角')+'。跳出别的字，千万不要动。';const k=S.n===1?4:Math.min(4,S.n);if(LY&&(LY.n!==k||LY.solo!==(S.n===1))){seats(k,S.n===1);V.div=[0,0,0,0]}measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));ml.append(btn('谁先破三面锣','',()=>{S.ml=3;save();sfx.ui();re()}),btn('一局定输赢','',()=>{S.ml=1;save();sfx.ui();re()}));
  const row=el('div','set');const sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,ml,nm);if(g&&g.ph!=='end')p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();cutTo(()=>{fresh();setup(g);enter()})}),acts(st));else p.append(st);if(g&&g.ph!=='end')st.className='';re()},
 over(p){if(A.win!==2)return;const g=S.g,o=order(g),L=champs(g),tm=g.cnt.some(v=>v);p.append(head(names1(L)+(L.length>1?' 一起赢':' 赢了'),names1(g.ls)+(g.ml===1?(g.fo?' 抢拍，输了':' 最慢，输了'):' 三面锣全破了')));const l=el('div','lst');for(const i of o){if(!g.pn[i])continue;const r=el('p',L.includes(i)?'wn':g.lv[i]?'':'hi');r.append(el('b',null,nameOf(i)),lvs(g,i));if(tm)for(const[k,v]of g.ml===1?[['用了',g.bst[i]]]:[['平均',g.cnt[i]?avg(g,i):0],['最快',g.bst[i]]]){const t=el('span','tt');t.append(el('small',null,k),el('strong',null,v?sec(v):'没有'));r.append(t)}l.append(r)}p.append(l);
  if(g.solo)p.append(el('p','rec','你拿第一 '+S.w+' 次，垫底 '+S.l+' 次'+(S.pb?'。最快一次 '+sec(S.pb)+' 秒':'')));p.append(btn('再来一场','pri',()=>{if(busy)return;sfx.swish();start(g.solo?1:g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function VIEWgo(){const p=$('panel');p.replaceChildren();VIEW[mode]&&VIEW[mode](p);p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()}
function homeSet(){const n=S.n===1?4:Math.min(4,S.n);seats(n,S.n===1);V.div=[0,0,0,0];mood(.70,.80,.12,.10,3,true);A.ht=1.6}
function goHome(end){if(busy)return;if(mode==='over')sfx.swish();if(end){S.g=null;save()}else if(S.g&&['wait','go'].includes(S.g.ph)){redo(S.g);save()}awake(false);cutTo(()=>{fresh();homeSet();setM('home')})}
const CAMS={home:['home',1.2],ready:['top',.55],arm:['top',.5],wait:['top',.4],go:['top',.4],foul:['top',.4],rank:['top',.36],over:['over',.9]};
function setM(m){mode=m;B.dataset.m=m;V.pl=m==='home'||m==='over'?0:1;const g=S.g;B.dataset.solo=g&&g.solo&&m!=='home'?1:0;delete B.dataset.w;if(m!=='home'){delete B.dataset.n;showNm=false}const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(m!==uiKey&&VIEW[m]){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}const was=uiKey;uiKey=m;if(m!=='slow'&&m!=='foul')$('fate').className='';if(m!=='slow')$('clk').className='';if(m!=='over')$('win').className='';if(CAMS[m]){A.cam=CAMS[m][0];A.ct=CAMS[m][1]}seatUI(m==='rank'&&(was==='slow'||was==='foul'));midUI();measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1800)}
// —— 镜头 ——
const BX=[0,0,1,1];
function measure(){const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=0;BX[2]=w;BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):52;BX[3]=h-10;if(has){if(wide())BX[2]=Math.max(240,p.left+30);else BX[3]=p.top+(h<641?14:30)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const ring=(r,y,o=[])=>{for(let k=0;k<12;k++){const a=k/12*TAU;o.push([Math.sin(a)*r,y,Math.cos(a)*r])}return o};
const RG0=ring(1.10,-.1).concat([[0,.55,0]]),RG1=ring(.80,0).concat([[0,.62,0]]);
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
function shotOf(n){const w=wide(),q=calm.matches?0:1,h=G.ch,W=G.cw,t=V.t,b=[BX[0]+6,BX[1],BX[2]-6,BX[3]],l=LY;
 if(n==='top'){if(l.solo){const P=[];for(const s of l.s)for(const e of[[-1,0],[1,0],[0,-1],[0,1]])P.push([s.x+e[0]*s.r,YT,s.z+e[1]*s.r]);P.push([-1.02,0,0],[1.02,0,0]);return fitCam({el:1.12,tgt:[0,0,0],fov:.60,pts:P,box:[l.I[3]+8,l.I[0]+(l.por?84:58),W-l.I[1]-8,h-l.I[2]-(l.por?44:34)]})}return[PI/2,0,l.D,0,0,0,.5,2*l.cx/W-1,1-2*l.cy/h,0]}
 if(n==='home')return fitCam({el:.98+.05*Math.sin(t*.21)*q,az:.30*Math.sin(t*.16)*q,tgt:[0,0,0],fov:.60,pts:RG0,box:b});
 if(n==='slow'){const k=ss(TB-.3,Math.max(RP.end,TH+.6)+.5,RP.t);return fitCam({el:.27+.05*(1-k),az:RP.az-RP.dir*(1-k)*.95*q,tgt:[0,.20,0],fov:.86,pts:RG1,box:w?[W*.30,h*.24,W*.98,h*.92]:[4,h*.30,W-4,h*.70]})}
 return fitCam({el:.62,az:.22*Math.sin(t*.22)*q,tgt:[0,.1,0],fov:.66,pts:RG0,box:A.win===1?(w?[b[0],h*.34,b[2],h*.99]:[-W*.11,h*.36,W*1.11,h*.98]):b})}
function camera(dt){camTo(shotOf(A.cam),A.ct,dt);A.shake*=Math.exp(-dt*(A.ts<1?3:7));A.shT+=dt*27*(A.ts<1?.5:1);const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4;V.vig=mix(V.vig,mode==='wait'?.62:.46,1-Math.exp(-dt*4))}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di>0||PT.length>200||mode==='slow')return;A.di=.22;emit({x:R(-1.5,1.5),y:R(.1,1.2),z:R(-1.5,1.5),vx:R(-.03,.03),vy:R(-.01,.04),vz:R(-.03,.03),k:0,s:R(.002,.004),c:[.95,.60,.26],a:.4*Math.min(1,V.amb*1.4),L:R(4,7),dr:.1,fi:1.5,fo:2})}
// 首页：隔几秒有一支锣槌自己敲一下，金沙就换一个花纹
function homeStep(dt){if(mode!=='home'||!MA.length)return;A.ht-=dt;if(A.ht>0)return;A.ht=R(4.6,6);if(V.sd.t>=0)return;const i=Math.random()*MA.length|0;MA[i].tt=.72;later(.32,()=>{if(mode==='home'){slamM(i,.85,true);sndOn&&sfx.pick()}})}
function step(dt,now){NOW=now??NOW+dt*1000;V.t+=dt;simDt+=dt*A.ts;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.go=mix(V.go,LT.go,e);V.gl=mix(V.gl,LT.gl,e);V.bk=mix(V.bk,LT.bk,e);V.sd.shk=mix(V.sd.shk,LT.shk,1-Math.exp(-dt*5));V.spin+=dt*(mode==='wait'?.05:.12)*A.ts;
 waitStep(dt);slowStep(dt);if(V.sd.t>=0){V.sd.t+=dt*A.ts;if(V.sd.t>2.95&&mode!=='slow')sandNext()}homeStep(dt);
 PL.forEach((p,i)=>{const a=1-Math.exp(-dt*7),pu=mode==='ready'&&!RD[i]?.16*Math.sin(V.t*4.2+i*1.3):0;p.g=mix(p.g,p.gt+pu,a);p.h=mix(p.h,p.ht,1-Math.exp(-dt*12))});
 MA.forEach((m,i)=>{if(m.free){flyStep(m,dt*A.ts);return}if(!m.man){const o=mode==='wait'||mode==='go'?.010*Math.sin(V.t*23+i*2)+.012*Math.sin(V.t*6.1+i):mode==='ready'?.02*Math.sin(V.t*1.9+i*1.7):0;m.vt+=((m.tt+o-m.th)*260-m.vt*22)*dt;m.th+=m.vt*dt}else m.vt=0});
 if(mode==='over')A.wt+=dt;stepP(dt*A.ts);dustIdle(dt);sandWork(mode==='wait'||mode==='go'?1:3);camera(dt);seatStep()}
let last=0;
function frame(t){const raw=(t-last)/1000;last=t;if(raw>.003&&raw<.05)FI=mix(FI,raw*1000,.08);if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt,t);draw();pace(raw)}requestAnimationFrame(frame)}
// —— 手指：一碰到屏幕就算，照碰到的时间，不照画面 ——
const stamp=e=>{const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<900?t:n};
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();if(e.pointerType==='touch'&&!FLAT){FLAT=true;relay();midUI()}if(mode==='over'){press(0,stamp(e));return}press(zoneAt(e.clientX,e.clientY),stamp(e))});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function sndBtn(){for(const b of[$('bSnd'),$('mSnd')]){b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
for(const i of['bSnd','mSnd'])$(i).onclick=()=>{setSnd(!S.snd);sfx.ui()};for(const i of['bOut','mOut'])$(i).onclick=()=>{audioOn();sfx.ui();goHome()};
let shB=null;for(const i of['bRule','mRule'])$(i).onclick=()=>{audioOn();sfx.ui();shB=$(i);$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;shB&&shB.focus()};$('shX').onclick=shut;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input'))return;const G1=['ready','arm','wait','go','slow','foul','rank'].includes(mode);if(!LY||!G1&&mode!=='over')return;if(e.target.closest&&e.target.closest('button,a')&&(e.code==='Space'||e.code==='Enter')&&!['wait','go'].includes(mode))return;const i=mode==='slow'||mode==='over'?(e.code==='Space'||e.code==='Enter'?0:-1):LY.s.findIndex(s=>s.key===e.code);if(i<0)return;e.preventDefault();audioOn();press(i,stamp(e))});
addEventListener('resize',()=>{resize();relay();midUI();measure();fits()});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){const g=S.g;if(g&&(mode==='wait'||mode==='arm'||mode==='go')){for(const q of RUN)q.kill();RUN.clear();busy=false;V.fade=1;sfx.tense(0);ZS.length=0;for(const q of LA)q.i=0;MA.forEach(m=>{m.man=false});V.sd.t=-1;V.wa=1;redo(g);toReady()}save()}});
// 开机先把每一种东西都画一次，第一次敲锣的时候才不会卡
function warm(){seats(4,false);V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.dg=.01;lamp(0,[0,1,0],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,y:.5,a:.01,l:.1,L:1,s:.05,c:[1,1,1]});ZS.push({k:0,x:0,z:0,rot:0,s:.2,a:.01,b:1,pop:1});thump(0,.5,.05);simDt=.05;V.sd.t=.2;camTo(shotOf('top'),0);draw();RP.az=.4;camTo(shotOf('slow'),0);simDt=.02;draw();V.sd.t=-1;fresh();CM.k=null}
const PIC=[];
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 // 盖章的三张图先拿好、解好，第一次用的时候不会晚出来
 for(const i of document.querySelectorAll('img[data-src]'))i.src=i.dataset.src;for(const n of['qiang','man','kuai']){const i=new Image();i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4;if(re){setup(g);enter()}else{homeSet();setM('home')}CM.k=null;requestAnimationFrame(t=>{last=NOW=t;$('load').classList.add('off');frame(t)})}
boot();
})();
