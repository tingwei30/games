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
// —— 分两次载模型 ——
// 每个模型拆成两份：xxa.bin 是头和轻的那一份，到了就能玩；xxb.bin 是细的，在后面补。打包：node ../kit/zpack.mjs（会核对解开以后跟原来的模型档一个字节都不差）
// 旧手机没有自带的解压（iPhone 16.4 以前），用这个小的
function inflate0(s,n){const o=new Uint8Array(n);let p=2,bb=0,nb=0,w=0;const get=k=>{while(nb<k){if(p>=s.length)throw new Error('没有载完');bb|=s[p++]<<nb;nb+=8}const v=bb&(1<<k)-1;bb>>>=k;nb-=k;return v},
  mk=L=>{const c=new Uint16Array(16),f=new Uint16Array(17),y=new Uint16Array(L.length);for(const l of L)c[l]++;c[0]=0;for(let i=1;i<16;i++)f[i+1]=f[i]+c[i];L.forEach((l,i)=>{if(l)y[f[l]++]=i});return[c,y]},
  sym=([c,y])=>{let d=0,f=0,i=0;for(let l=1;l<16;l++){d|=get(1);const k=c[l];if(d-k<f)return y[i+d-f];i+=k;f=f+k<<1;d<<=1}throw new Error('压缩档不对')},
  LB=[],LX=[],DB=[],DX=[];for(let i=0,b=3;i<28;i++){const x=i<8?0:(i>>2)-1;LB.push(b);LX.push(x);b+=1<<x}LB.push(258);LX.push(0);for(let i=0,b=1;i<30;i++){const x=i<4?0:(i>>1)-1;DB.push(b);DX.push(x);b+=1<<x}
 for(let end=0;!end;){end=get(1);const t=get(2);if(!t){bb=nb=0;const l=s[p]|s[p+1]<<8;p+=4;o.set(s.subarray(p,p+l),w);p+=l;w+=l;continue}let A,D;
  if(t===1){A=mk(Array.from({length:288},(_,i)=>i<144?8:i<256?9:i<280?7:8));D=mk(new Array(30).fill(5))}
  else{const a=get(5)+257,d=get(5)+1,m=get(4)+4,q=new Array(19).fill(0);for(let i=0;i<m;i++)q[[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15][i]]=get(3);const Z=mk(q),L=[];while(L.length<a+d){const y=sym(Z);if(y<16)L.push(y);else{const v=y===16?L[L.length-1]:0;for(let r=y===16?3+get(2):y===17?3+get(3):11+get(7);r--;)L.push(v)}}A=mk(L.slice(0,a));D=mk(L.slice(a))}
  for(;;){const y=sym(A);if(y<256)o[w++]=y;else if(y===256)break;else{const l=LB[y-257]+get(LX[y-257]),c=sym(D),d=DB[c]+get(DX[c]);for(let i=0;i<l;i++,w++)o[w]=o[w-d]}}}
 if(w!==n)throw new Error('没有载完');return o}
async function inflateZ(u,n){if(typeof DecompressionStream!=='undefined'){const o=new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());if(o.length!==n)throw new Error('没有载完');return o}return inflate0(u,n)}
// 把一份解开、放回原来的位子。z：总长、几段、每段（种类 0 照抄 1 点 2 三角 u16 3 三角 u32、放在哪里、几个），后面是资料。做一小段停一下，后补的那份分很多次做，画面不会顿
function*unzG(z,b){const d=new DataView(z.buffer,z.byteOffset,z.length),m=d.getUint32(4,true),S=[];let o=8,R=0,N=0,K=0;for(let i=0;i<m;i++,o+=12){const s=[d.getUint32(o,true),d.getUint32(o+4,true),d.getUint32(o+8,true)];S.push(s);if(!s[0])R+=s[2];else if(s[0]===1)N+=s[2];else K+=s[2]}
 const V=o+R,I=V+N*12,E=I+K,X=(z.length-E)/4;let r=o,v=0,k=0,e=0;const w=new DataView(b.buffer,b.byteOffset,b.length),p=new Int32Array(9),big=()=>{const j=E+e++;return(z[j]|z[j+X]<<8|z[j+X*2]<<16|z[j+X*3]<<24)>>>0};
 for(const[t,a,n]of S){if(!t){b.set(z.subarray(r,r+n),a);r+=n}
  else if(t===1){p.fill(0);for(let i=0;i<n;i++,v++){const q=a+i*12;for(let c=0;c<3;c++){const u=z[V+N*c*2+v]|z[V+N*(c*2+1)+v]<<8;p[c]=p[c]+(u>>1^-(u&1))&65535;b[q+c*2]=p[c];b[q+c*2+1]=p[c]>>8}for(let c=3;c<9;c++){const u=z[V+N*(c+3)+v];b[q+3+c]=p[c]=p[c]+(u>>1^-(u&1))&255}if((i&2047)===2047)yield}}
  else for(let h=0,i=0;i<n;i++,k++){let x=z[I+k];if(x===255){x=h+big();h=x+1}else if(x===254)x=h-big();else if(!x)x=h++;else x=h-x;if(t===2)w.setUint16(a+i*2,x,true);else w.setUint32(a+i*4,x,true);if((i&8191)===8191)yield}}}
const unzZ=(z,b)=>{for(const _ of unzG(z,b));};
async function unzS(z,b){let t=performance.now();for(const _ of unzG(z,b))if(performance.now()-t>3){await new Promise(r=>setTimeout(r,8));t=performance.now()}}
// 下载：断了自己再试，最多四次；三十秒没有第一口、十五秒没有下一口，就当断了。真的不行，丢出来的错误带 net
// no-cors 加 credentials，配页面里不写 crossorigin 的 preload：只有这样写，Safari 和 Chrome 才都会用预先载好的那一份，不会再下载一次
async function dlZ(url,on,low){for(let k=0;;k++){const ab=new AbortController();let tm=0;const live=ms=>{clearTimeout(tm);tm=setTimeout(()=>ab.abort(),ms)};
 try{live(3e4);const r=await fetch(url,{mode:'no-cors',credentials:'include',signal:ab.signal,cache:k?'reload':'default',priority:low?'low':'high'});if(!r.ok)throw new Error('载入失败 '+r.status);const n=+r.headers.get('content-length')||0,C=[];let g=0;
  if(r.body&&r.body.getReader){const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;live(15e3);C.push(value);g+=value.length;on&&on(n?Math.min(1,g/n):1-Math.exp(-g/2e5))}}else{const v=new Uint8Array(await r.arrayBuffer());C.push(v);g=v.length}
  clearTimeout(tm);const u=new Uint8Array(g);let o=0;for(const c of C){u.set(c,o);o+=c.length}
  if(g<20||String.fromCharCode(...u.subarray(0,4))!=='LZP1')throw new Error('模型档不对');const h=new DataView(u.buffer);return{z:await inflateZ(u.subarray(12),h.getUint32(4,true)),nx:h.getUint32(8,true)}}
 catch(e){clearTimeout(tm);if(k>=3){e.net=true;throw e}on&&on(0);await new Promise(r=>setTimeout(r,500*2**k))}}}
// 轻的先到：回 {H 头, b 整个模型档（细的那些位子先空着）, D0, nx 细的那份多大, more() 去拿细的}
async function getZ(name,on){const{z,nx}=await dlZ(name+'a.bin',on),b=new Uint8Array(new DataView(z.buffer,z.byteOffset).getUint32(0,true));unzZ(z,b);const D0=8+new DataView(b.buffer).getUint32(4,true),H=JSON.parse(new TextDecoder().decode(b.subarray(8,D0)));let M=null;
 return{H,b:b.buffer,D0,nx,more:()=>M||(M=nx?dlZ(name+'b.bin',null,1).then(q=>unzS(q.z,b)):Promise.resolve())}}
// 细的到了，等画面不忙才换上：ZU.w 是等着要做的几步，每个游戏在空档的每一格叫一次 upZ()，一格做一步。网路快就多等一下下，一开始就是细的
const ZU={w:null,go:null,left:0};
// 一步太久就写成 function*：每个 yield 停一停，下一格再接着做。哪一步出错就跳过它，轻的那一份还在，照样能玩
function upZ(all){while(ZU.w){const f=ZU.w.shift();try{const r=f.next?f:f();if(r&&r.next&&!r.next().done)ZU.w.unshift(r)}catch(e){console.warn('细的那一份换不上：'+e.message)}if(!ZU.w.length)ZU.w=null;if(!all)return}}
const runZ=g=>{let r;while(!(r=g.next()).done);return r.value};
// 这条网路一毫秒几个字节：到现在全部收到的，除以从第一个开始到最后一个收完；看不出来就当作慢
function rateZ(){const L=performance.getEntriesByType('resource').filter(r=>r.encodedBodySize>0&&r.responseEnd>0);return L.length?L.reduce((s,r)=>s+r.encodedBodySize,0)/Math.max(30,Math.max(...L.map(r=>r.responseEnd))-Math.min(...L.map(r=>r.requestStart||r.startTime))):50}
// 每一组：[getZ 回来的那几份, 换上的几步 …]。网路快就全部一起拿；慢就先让字图载完（picZ；忘了叫也不要紧，二十五秒以后自己去拿），再一组一组来，最抢眼的排前面。回来的那个在开机的最后叫
function laterZ(...GS){const ms=GS.reduce((a,[ds])=>a+ds.reduce((x,d)=>x+d.nx,0),0)/rateZ(),fast=ms<1500,pic=new Promise(r=>{ZU.go=r;setTimeout(r,25e3)}),one=([ds,...st])=>Promise.all(ds.map(d=>d.more())).then(()=>{ZU.w=(ZU.w||[]).concat(st);ZU.left--});ZU.left=GS.length;
 const q=fast?Promise.all(GS.map(one)):GS.reduce((p,g)=>p.then(()=>one(g)),pic);q.catch(e=>console.warn('细的那一份没有载到：'+e.message));
 return async()=>{if(fast)await Promise.race([q.catch(()=>0),new Promise(r=>setTimeout(r,1800))]);upZ(1)}}
// 很花时间的计算在前面几格先做好、存着，真的要用的那一格就不会顿
const WZ=new Map(),preZ=(q,f)=>{const u=f();WZ.set(q,u);return u},useZ=(q,f)=>{const u=WZ.get(q);if(!u)return f();WZ.delete(q);return u};
function*preG(q,g){const u=yield*g;WZ.set(q,u);return u}
// 开场以后才要的字图：轻的模型到了才载，全部到了（最多等十二秒）才去拿细的模型。L：自己开的图；页面里写 data-src 的也在这里换上
function picZ(L){for(const i of document.querySelectorAll('img[data-src]')){i.src=i.dataset.src;i.removeAttribute('data-src');L.push(i)}
 const go=()=>ZU.go&&ZU.go();Promise.race([Promise.all(L.map(i=>i.complete?0:new Promise(r=>{for(const k of['load','error'])i.addEventListener(k,r,{once:true})}))),new Promise(r=>setTimeout(r,12e3))]).then(go,go)}
// ===== 鞭炮哪一颗什么时候响：画面和声音照同一张表 =====
// [几秒后（从 chain 开始算）, 左 0 右 1, 多大声 0.3 到 1.8, 从下往上烧到第几成 0 到 1]。种子固定，每次一样；最后两下是大的
const POPS=(()=>{let s=20270206;const r=()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},L=[];
 for(let d=0;d<2;d++){const N=58;for(let i=0;i<N;i++){const k=(i+.5)/N;L.push([.02+d*.05+2.28*Math.pow(k,.82)+(r()-.5)*.05,d,.45+.55*r(),k])}for(let i=0;i<22;i++){const k=r();L.push([.1+2.3*k,d,.28+.2*r(),Math.pow(k,1.22)])}}
 L.push([2.44,0,1.5,1],[2.68,1,1.8,1]);return L.map(a=>[Math.max(0,+a[0].toFixed(4)),a[1],+a[2].toFixed(3),+a[3].toFixed(3)]).sort((a,b)=>a[0]-b[0])})();
// ===== 画面 1：光、材质、模型 =====
// 坐标：x 向右，y 向上，z 向镜头。地面 y=0，大爆竹站在 (0,0,0)，大门在 z=-2
const HR=.30,HB=.075,HT0=1.405,FY=1.452,GZ=-2,GW=1.62,GH=4.2,CIR=TAU*HR;
// —— 四周的光：左前方一条宽的柔光，右边一条窄的，头顶一条；脚下是灯笼照出来的暗红。两只灯笼、引线的火花、爆炸，都当成一颗会照人的球 ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform sampler2D uNz;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.5*g.x*g.x)*(1.-.6*g.y*g.y);}
vec3 env(vec3 d,float f){vec3 L=mix(vec3(.036,.0105,.0050),vec3(.0080,.0090,.0155),smoothstep(-.35,.55,d.y));
 L+=vec3(1.,.93,.82)*2.45*bx(d,normalize(vec3(-.68,.20,.70)),vec3(0.,1.,0.),vec2(.80,.135),.05+f);
 L+=vec3(1.,.88,.70)*1.75*bx(d,normalize(vec3(.91,.16,.38)),vec3(0.,1.,0.),vec2(.80,.055),.04+f);
 L+=vec3(1.,.90,.74)*.80*bx(d,normalize(vec3(.10,.95,.28)),vec3(1.,0.,0.),vec2(.80,.110),.10+f);
 L+=vec3(1.,.36,.12)*.16*bx(d,normalize(vec3(.1,-.30,1.)),vec3(1.,0.,0.),vec2(.7,.25),.3+f);
 return L*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.03;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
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
// 材质：0 亮金 1 老金 2 黑漆 3 红漆 4 石头 5 青砖 6 麻绳 7 穗子 8 金币 9 红纸 10 焦黑
const FG=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;uniform sampler2D uZi;uniform mat4 uM;
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float hui(vec2 p){p=fract(p);float d=1e3;vec2 P[8]=vec2[8](vec2(-.02,.09),vec2(.86,.09),vec2(.86,.91),vec2(.14,.91),vec2(.14,.37),vec2(.60,.37),vec2(.60,.65),vec2(.38,.65));for(int i=0;i<7;i++)d=min(d,seg(p,P[i],P[i+1]));return min(d,seg(p,vec2(.86,.09),vec2(1.02,.09)));}
void main(){vec3 N=normalize(vN);int m=int(vC.z+.5);vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 q1=tri(vL*1.9,aw)-.5,q2=tri(vL*7.3+.37,aw)-.5;Sf s;s.ao=vC.w;s.em=vec3(0.);s.alb=vec3(0.);s.F0=vec3(.045);s.ro=.3;float bp=.02;
 if(m<=1||m==8){bool ol=m==1;s.F0=(ol?vec3(.84,.50,.19):vec3(1.,.715,.30))*(.94+.35*q1.x);s.F0=mix(s.F0*vec3(.55,.36,.22),s.F0,smoothstep(.15,.85,s.ao));s.ro=(ol?.36:.235)+q1.z*.12+q2.y*.05;bp=ol?.045:.020;
  if(ol&&uX.w>.5&&vN.z>.5){vec2 p=vec2(abs(vL.x),vL.y)/.092;float e=.05,d=hui(p),k=smoothstep(.13,.05,d);vec2 g=vec2(hui(p+vec2(e,0.))-d,hui(p+vec2(0.,e))-d)/e*smoothstep(.02,.06,d)*smoothstep(.17,.11,d);N=normalize(N+vec3(g*.55,0.));s.F0=mix(s.F0*vec3(.50,.34,.24),s.F0*1.15,k);s.ro=mix(.5,.24,k);}
  // 金币：微微鼓起来的缎面金，上面一个黑漆的数字，一眼看得清；背面（sd=-1）的数字也是正的，翻面不会看到反字
  if(m==8){vec2 p=vL.xz;float r=length(p)/.135;if(r<.84&&abs(vL.y)>.003){N=normalize(N+mat3(uM)*vec3(p.x,0.,p.y)*sign(vL.y)*2.9);s.F0=vec3(1.,.74,.34);s.ro=.33;s.alb=vec3(.50,.29,.062)*(.9+.3*q1.x);float sd=vL.y>0.?1.:-1.;vec2 q=vec2(sd*p.x/.158,-p.y/.237);if(max(abs(q.x),abs(q.y))<.5){float k=uX.y;vec2 u=vec2((k+.5+q.x)/6.,.75-q.y*.5);float a=texture(uZi,u).r,w=max(fwidth(a),.01),g=smoothstep(.495-w,.495+w,a);vec2 e=vec2(.0035,0.);vec2 n=vec2(texture(uZi,u+e.xy).r-texture(uZi,u-e.xy).r,texture(uZi,u+e.yx*1.3).r-texture(uZi,u-e.yx*1.3).r)*smoothstep(.40,.5,a)*smoothstep(.62,.50,a);
     s.alb=mix(s.alb,vec3(.010,.004,.0025),g);s.F0=mix(s.F0,vec3(.045),g);s.ro=mix(s.ro,.13,g);N=normalize(N+(mat3(uM)*vec3(sd*n.x,0.,n.y))*1.6);}}}}
 else if(m==2){float g=q1.x+q2.y*.5;s.alb=vec3(.0075,.0058,.0055)*(1.+g);s.F0=vec3(.030);s.ro=.15+.08*q1.z+.03*q2.x;bp=.010;float du=smoothstep(.9,.0,vW.y)*.5;s.alb+=vec3(.020,.015,.011)*du*(.6+g);s.ro+=.16*du;}
 else if(m==3){s.alb=vec3(.27,.0085,.0060)*(1.+.7*q1.x);s.ro=.22+.1*q1.z;bp=.012;}
 else if(m==4){s.alb=vec3(.060,.054,.050)*(1.+1.2*q1.x+.9*q2.y);s.ro=.62;s.F0=vec3(.04);bp=.16;}
 else if(m==5){vec2 u=vec2(aw.x>.5?vL.z:vL.x,vL.y)/vec2(.40,.125);u.x+=.5*mod(floor(u.y),2.);vec2 f=fract(u),e=min(f,1.-f)*vec2(.40,.125);float j=min(e.x,e.y),k=smoothstep(.010,.0045,j);vec2 id=floor(u);float r=fract(sin(dot(id,vec2(12.98,78.2)))*43758.5);
  s.alb=vec3(.026,.0255,.027)*(.65+.8*r)*(1.+1.3*q1.x+1.1*q2.z);s.alb=mix(s.alb,vec3(.050,.046,.042)*(.8+q2.x),k);s.ro=.66;s.F0=vec3(.038);bp=.14;N=normalize(N+vec3(f.x-.5>0.?1.:-1.,0.,0.)*smoothstep(.016,.004,e.x)*.35+vec3(0.,f.y-.5>0.?1.:-1.,0.)*smoothstep(.016,.004,e.y)*.35);s.ao*=1.-.4*k;}
 else if(m==6){float t=sin(vL.y*260.+atan(vL.x,vL.z)*2.);s.alb=vec3(.20,.105,.045)*(.7+.3*t);s.ro=.7;s.ao*=.75+.25*t;bp=.05;}
 else if(m==7){float a=atan(vL.x,vL.z),t=sin(a*26.+vL.y*22.+q1.x*9.);s.alb=vec3(.40,.012,.008)*(.62+.42*t);s.F0=vec3(.09,.03,.025);s.ro=.46;s.ao*=.62+.38*t;bp=.05;N=normalize(N+vec3(cos(a),0.,-sin(a))*t*.45);}
 else if(m==9){s.alb=vec3(.36,.010,.007)*(1.+.8*q1.x+.5*q2.y);s.ro=.42;bp=.05;}
 else{s.alb=vec3(.010,.008,.007)*(1.+q2.x);s.ro=.8;bp=.2;}
 N=normalize(N+(q1*.6+q2*.75)*bp*2.);s.N=N;vec3 c=lit(s,vW,vS,1.2);
 // 门后面冲出来的金光，照在门缝和门边上
 c+=uX.z*vec3(1.,.62,.22)*(s.F0+s.alb*2.)*max(-N.z*.8+.25,0.);
 o=vec4(c*uDim,1.);}`;
// —— 大爆竹身上的浮雕：开机烤一次。[法线 x, 法线 y, 是不是金, 凹下去多少]
const REL=NOI+`uniform sampler2D uZi;const float CC=${CIR.toFixed(5)},HH=${(HT0-HB).toFixed(3)};
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float hui(vec2 p){p.x=fract(p.x);float d=1e3;vec2 P[8]=vec2[8](vec2(-.02,.09),vec2(.86,.09),vec2(.86,.91),vec2(.14,.91),vec2(.14,.37),vec2(.60,.37),vec2(.60,.65),vec2(.38,.65));for(int i=0;i<7;i++)d=min(d,seg(p,P[i],P[i+1]));return min(d,seg(p,vec2(.86,.09),vec2(1.02,.09)));}
float bv(float d,float w){float k=clamp(d/w,0.,1.);return k*(2.-k);}
// 金的东西凸出来：d 在里面多深（米），H 多高，w 边磨多圆，b 底下垫多高
void put(inout vec2 r,float d,float H,float w,float b){if(d>-.0008){r.x=max(r.x,b+H*bv(d,w));r.y=max(r.y,smoothstep(-.0008,.0008,d));}}
float zi(vec2 p,float k,float w){vec2 q=p/w+.5;if(q.x<.004||q.y<.004||q.x>.996||q.y>.996)return -.1;return(texture(uZi,vec2((k+q.x)*.25,(1.-q.y)*.5)).r*255.-128.)/5.*w/256.;}
float ruyi(vec2 p){p.x=abs(p.x);float d=.031-length(p-vec2(0.,.010));d=max(d,.026-length(p-vec2(.036,-.004)));d=max(d,.0125-length(p-vec2(.066,-.020)));return min(d,p.y+.032);}
vec2 rel(vec2 p){vec2 r=vec2(0.);float x=p.x,ym=min(p.y,HH-p.y);
 // 底：龟背锦，红漆上的暗花
 {vec2 q=p/CC*42.,s=vec2(1.,1.7320508);vec2 a=mod(q,s)-s*.5,b=mod(q-s*.5,s)-s*.5,k=abs(dot(a,a)<dot(b,b)?a:b);float hx=.5-max(dot(k,s*.5),k.x);r.x+=.0011*smoothstep(.11,.03,hx)+.0009*smoothstep(.17,.10,length(k));}
 // 上下两头：金边、回纹、连珠、莲瓣
 put(r,.0085-abs(ym-.0185),.0050,.006,.0);put(r,.0050-abs(ym-.1450),.0042,.004,.0);
 if(ym>.026&&ym<.142){float n=19.,w=CC/n;r.x=max(r.x,.0012);put(r,(.088-hui(vec2(x/w,(ym-.0325)/(.1375-.0325))))*w,.0036,.0045,.0012);}
 {float n=84.,w=CC/n;vec2 q=vec2(mod(x,w)-w*.5,ym-.1625);float d=.0092-length(q);if(d>0.){r.x=max(r.x,.0015+sqrt(max(d*(.0184-d),0.))*.80);r.y=1.;}}
 put(r,.0030-abs(ym-.1770),.0036,.003,.0);
 for(int k=0;k<2;k++){float n=20.,w=CC/n,hh=k==0?.118:.098,bs=k==0?.0:.0022;vec2 q=vec2(mod(x+(k==0?.5*w:0.),w)-w*.5,ym-.176);float t=clamp(q.y/hh,0.,1.),W=(k==0?.43:.47)*w*pow(1.-pow(t,1.9),.72)*(1.+.10*sin(t*3.1));float d=q.y<0.?-1.:(W-abs(q.x))*mix(.95,.55,t*t);d=min(d,(hh-q.y)*.7);
  if(d>-.0008){float e=bs+.0040*bv(d,.007)-.0022*smoothstep(.0030,.0012,abs(d-.0095))+.0016*smoothstep(.004,.0,abs(q.x))*smoothstep(.01,.03,d+.012);if(e>r.x){r.x=e;}r.y=max(r.y,smoothstep(-.0008,.0008,d));}}
 // 四个圆牌：大 吉 大 利
 {float w=CC*.25;float k=floor(x/w+.5);vec2 q=vec2(x-k*w,p.y-HH*.5);k=mod(k,4.);float l=length(q),a=atan(q.y,q.x);if(l<.232){if(l<.196){r.x=.0004+.0007*smoothstep(.3,.7,sin(a*96.)*.5+.5)*smoothstep(.04,.08,l);}
   put(r,.0095-abs(l-.2065),.0078,.0085,.0);put(r,.0026-abs(l-.1705),.0030,.003,.0);
   {float n=44.,b=6.28318/n;float t=mod(a,b)-b*.5;vec2 z=vec2(l*cos(t)-.1860,l*sin(t));float d=.0078-length(z);if(d>0.){r.x=max(r.x,.001+sqrt(d*(.0156-d))*.75);r.y=1.;}}
   // 边上八个小如意
   {float b=6.28318/8.;float t=mod(a,b)-b*.5;vec2 z=vec2(l*sin(t),l*cos(t)-.2265);float d=(.0135-length(z-vec2(0.,.002)));put(r,d,.0050,.008,.0);}
   float d=zi(q,k,.292)+.0034;put(r,d,.0140,.0140,.0010);}}
 // 牌和牌中间：古钱
 {float w=CC*.25;float k=floor(x/w);vec2 q=vec2(x-(k+.5)*w,p.y-HH*.5);float l=length(q);if(l<.09){float sq=max(abs(q.x),abs(q.y));r.x=mix(r.x,.0008,smoothstep(.080,.074,l));put(r,.0062-abs(l-.0690),.0052,.006,.0);put(r,min(.0052-abs(sq-.0245),.0),.0,.004,.0);put(r,.0048-abs(sq-.0235),.0046,.0045,.0);
    vec2 z=abs(q);z=z.x>z.y?z:z.yx;put(r,min(.0050-abs(z.y),min(z.x-.036,.056-z.x)),.0036,.005,.0);}}
 // 云头：牌的上面下面、古钱的上面下面
 {float w=CC*.125;float k=floor(x/w+.5);vec2 q=vec2(x-k*w,0.);bool md=mod(k,2.)<.5;float y0=md?.3650:.2420+.180;for(int j=0;j<2;j++){float s=j==0?1.:-1.;vec2 z=vec2(q.x,(p.y-HH*.5)*s+(HH*.5-y0));z*=md?.94:.80;z.y=-z.y;if(!md)z.y=-z.y;float d=ruyi(z);if(d>-.0008){float e=.0044*bv(d,.0055)-.0024*smoothstep(.0028,.0010,abs(d-.0082));vec2 c=vec2(abs(z.x)-.036,z.y+.004);float l=length(c);e+=.0014*smoothstep(.0068,.0040,l)-.0016*smoothstep(.0022,.0008,abs(l-.0105));r.x=max(r.x,e);r.y=max(r.y,smoothstep(-.0008,.0008,d));}}}
 return r;}`;
const FRL=HEAD+REL+`in vec2 u;out vec4 o;void main(){vec2 r=rel(u*vec2(CC,HH));float h=clamp(r.x/.018,0.,1.)*255.;o=vec4(floor(h)/255.,fract(h),r.y,1.);}`;
const FRN=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;ivec2 Z;float H(ivec2 p){p.x=(p.x+Z.x)%Z.x;p.y=clamp(p.y,0,Z.y-1);vec4 t=texelFetch(uS,p,0);return(t.r*255.+t.g)/255.*.018;}
void main(){Z=textureSize(uS,0);ivec2 p=ivec2(gl_FragCoord.xy);vec2 e=vec2(${CIR.toFixed(5)},${(HT0-HB).toFixed(3)})/vec2(Z);float h=H(p);
 vec2 g=vec2(H(p+ivec2(1,0))-H(p-ivec2(1,0)),H(p+ivec2(0,1))-H(p-ivec2(0,1)))*.5/e;g+=vec2(H(p+ivec2(2,0))-H(p-ivec2(2,0)),H(p+ivec2(0,2))-H(p-ivec2(0,2)))*.25/e;g*=.5;
 float a=0.;for(int i=0;i<16;i++){float t=float(i)*2.39996,r=(i<8?.006:.016);ivec2 d=ivec2(round(vec2(cos(t),sin(t))*r/e));a+=clamp((H(p+d)-h)/r*1.6,0.,1.);}a=1.-clamp(a/16.*2.1,0.,1.);
 vec3 n=normalize(vec3(-g,1.));o=vec4(n.xy*.5+.5,texelFetch(uS,p,0).b,a);}`;
// 裂缝：R 离裂缝多远，G 先裂哪里
const FCK=HEAD+NOI+`in vec2 u;out vec4 o;vec2 hh(vec2 p){return vec2(h21(p),h21(p+17.3));}
float vor(vec2 p,float m){vec2 n=floor(p),f=fract(p),mg,mr;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 c=n+g;c.x=mod(c.x,m);vec2 r=g+hh(c)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j);vec2 c=n+g;c.x=mod(c.x,m);vec2 r=g+hh(c)-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return md;}
void main(){vec2 p=u*vec2(7.,5.);vec2 w=vec2(fbm(u*vec2(24.,17.)+3.),fbm(u*vec2(24.,17.)+31.))-.5;w*=smoothstep(0.,.06,min(u.x,1.-u.x));float a=vor(p+w*.42,7.),b=vor(p*2.+w*.5+vec2(0.,9.),14.);float d=min(a,b*.5+.035);float or=.55*(1.-u.y)+.45*h21(floor(p*1.0)+vec2(0.,3.))*smoothstep(0.,.06,min(u.x,1.-u.x))+.10*b;o=vec4(clamp(d*2.6,0.,1.),clamp(or,0.,1.),0.,1.);}`;
// —— 大爆竹：红漆纸筒、烫金浮雕；危险的时候从裂缝里透出火光 ——
const HERO=`uniform sampler2D uRl,uCk;uniform vec4 uHt;
Sf hero(vec3 L,vec3 n,vec3 T,vec2 uv){Sf s;vec4 t=texture(uRl,uv);vec2 nx=t.xy*2.-1.;float g=smoothstep(.35,.65,t.z);vec3 q1=texture(uNz,uv*vec2(5.,3.6)).xyz-.5,q2=texture(uNz,uv*vec2(17.,12.)+.3).xyz-.5;
 s.ao=mix(.42,1.,t.w);s.em=vec3(0.);vec3 re=vec3(.41,.0095,.0070)*(1.+.55*q1.x+.40*q2.y);re*=mix(.45,1.,t.w);
 vec3 go=vec3(1.,.70,.285)*(.95+.30*q1.y);go=mix(go*vec3(.52,.32,.20),go,smoothstep(.25,.95,t.w));
 // 金箔磨掉一点点的地方，露出底下的红
 float wr=smoothstep(.66,.80,texture(uNz,uv*vec2(9.,6.4)+.17).w+.22*q2.x)*.75*smoothstep(.6,1.,t.w);g*=1.-wr;
 s.alb=mix(re,vec3(0.),g);s.F0=mix(vec3(.050),go,g);s.ro=mix(.215+.10*q1.z,.225+.13*q2.z+.12*(1.-t.w),g);
 s.N=normalize(n+(T*nx.x+vec3(0.,1.,0.)*nx.y)*1.05+(T*(q1.x*.030+q2.x*.022)+vec3(0.,1.,0.)*(q1.y*.030+q2.y*.022))*(1.-.5*g));
 if(uHt.x>.001){vec2 c=texture(uCk,uv).rg;float on=smoothstep(0.,.10,uHt.x*1.12-c.g),w=(.030+.075*uHt.x)*on,k=smoothstep(w,w*.20,c.r)*step(.001,on),ha=exp(-c.r*(9.-3.*uHt.x))*on;float f=.72+.5*texture(uNz,uv*vec2(3.,2.)+vec2(uT*.13,-uT*.31)).w;
  s.alb*=1.-.85*k;s.F0*=1.-.9*k;s.em=(mix(vec3(1.6,.19,.018),vec3(5.2,2.1,.50),smoothstep(.55,1.,k))*k+vec3(.95,.095,.010)*ha*ha*.85)*f*uHt.y;
  // 烧焦：从顶上往下黑
  float bk=smoothstep(.98-.20*uHt.x,1.02,uv.y+.10*q1.x)*uHt.x;s.alb*=1.-.85*bk;s.F0*=1.-.7*bk;s.ro=mix(s.ro,.7,bk);}
 return s;}`;
const FH=HEAD+ENV+SHD+HERO+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform mat4 uM;
void main(){vec3 n=normalize(vN),T=normalize(mat3(uM)*vec3(cos(vC.x*6.283185),0.,-sin(vC.x*6.283185)));Sf s=hero(vL,n,T,vec2(vC.x,(vL.y-${HB.toFixed(3)})/${(HT0-HB).toFixed(3)}));o=vec4(lit(s,vW,vS,1.2)*uDim,1.);}`;
// —— 引线：搓起来的火药纸。烧过的地方没有了，烧到的那一点发亮 ——
const FU=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform float uFu,uLit;void main(){float d=uFu-vC.y;float n=texture(uNz,vec2(vC.x,vC.y*3.)).x;if(d+.012*(n-.5)<0.)discard;vec3 N=normalize(vN);float t=sin(vC.x*12.566+vC.y*210.);Sf s;s.alb=vec3(.40,.235,.115)*(.62+.38*t)*(.7+.6*n);s.F0=vec3(.04);s.ro=.66;s.ao=.62+.38*t;float ch=smoothstep(.075,.02,d)*uLit;s.alb*=1.-.94*ch;s.em=vec3(6.,1.55,.22)*smoothstep(.030,.0,d+.010*(n-.5))*uLit+vec3(1.3,.13,.01)*smoothstep(.055,.015,d)*smoothstep(.45,.75,n)*uLit;s.N=normalize(N+vec3(0.,.35*t,0.));o=vec4(lit(s,vW,vS,1.)*uDim,1.);}`;
// —— 灯笼的红绸：里面点着灯 ——
const FL=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;uniform mat4 uM;uniform sampler2D uZi;void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);float nv=max(dot(N,V),0.),a=vC.x*24.,r=abs(fract(a)-.5)*2.,y=vL.y/.30;float rib=smoothstep(.80,.97,r);
 vec3 w=texture(uNz,vec2(vC.x*9.,vL.y*3.)).xyz-.5;float in1=.30+1.55*pow(nv,1.7);in1*=mix(.55,1.18,smoothstep(-1.,.35,y))*smoothstep(1.12,.35,abs(y));in1*=1.+.35*w.x;in1*=mix(.62,1.,smoothstep(.98,.3,r));
 vec3 em=mix(vec3(.95,.040,.010),vec3(2.5,.36,.060),smoothstep(.45,1.55,in1))*in1;
 // 正面一个金字
 vec3 f=vL;float an=atan(f.x,f.z);vec2 q=vec2(an*.36,vL.y)/.36;float g=0.;for(int i=0;i<2;i++){vec2 z=i==0?q:vec2((an>0.?an-3.14159:an+3.14159)*.36,vL.y)/.36;if(max(abs(z.x),abs(z.y))<.49){float d=texture(uZi,vec2((uX.y+z.x+.5)*.25,(.5-z.y)*.5)).r;g=max(g,smoothstep(.49,.52,d));}}
 em*=1.-.93*max(g,rib*.90);Sf s;s.alb=mix(vec3(.30,.007,.005),vec3(0.),max(g,rib));s.F0=mix(vec3(.028),vec3(1.,.70,.28),max(g*.55,rib));s.ro=mix(.60,.30,max(g,rib));s.ao=1.;s.N=normalize(N+w*.10);s.em=em*uX.x;o=vec4(lit(s,vW,vS,1.)*uDim,1.);}`;
// —— 地面：湿的石板，中间嵌一圈金，照得出影子 ——
const FF=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform sampler2D uRef;uniform vec2 uRes;uniform float uRk;uniform vec4 uHp,uX;
float rg(vec2 p,float r,float w){return w-abs(length(p)-r);}
void main(){vec2 p=vW.xz;vec2 q=p/vec2(.96,.64);q.x+=.5*mod(floor(q.y),2.)+.25;vec2 id=floor(q),f=fract(q),e=min(f,1.-f)*vec2(.96,.64);float rn=fract(sin(dot(id,vec2(12.98,78.2)))*43758.5);vec4 a=texture(uNz,p*.62+rn*3.7),b=texture(uNz,p*2.9+rn),c=texture(uNz,p*.19+.31);
 float ed=min(e.x,e.y)-.004*(b.x-.5),jn=smoothstep(.0105,.0045,ed),R=length(p);Sf s;s.em=vec3(0.);s.F0=vec3(.045);
 s.alb=vec3(.030,.0268,.0258)*(.60+.75*rn)*(.55+.9*a.x)*(.7+.6*b.y);float wet=smoothstep(.40,.62,c.w*.75+a.w*.25+.10*(1.-smoothstep(.0,1.3,R)));wet=max(wet,.30);
 s.ro=mix(.40,.060,wet)+.10*(b.z-.5)*(1.-wet);vec2 g=(a.xy-.5)*.060*(1.-.96*wet)+(b.xy-.5)*.075*(1.-.985*wet)+(texture(uNz,p*.55+vec2(uT*.008,uT*.006),3.5).xy-.5)*.034*wet;
 g+=vec2(f.x>.5?1.:-1.,0.)*smoothstep(.022,.006,e.x)*.10+vec2(0.,f.y>.5?1.:-1.)*smoothstep(.022,.006,e.y)*.10;s.ao=1.;
 // 嵌进石头的金：两道圆、一圈方胜、外面一道细的
 float d=max(rg(p,.560,.0085),rg(p,.740,.0085));d=max(d,rg(p,.790,.0030));d=max(d,rg(p,.525,.0030));if(R>.565&&R<.735){float n=20.,k=6.28318/n,an=atan(p.y,p.x);for(int i=0;i<2;i++){float t=mod(an+(i==0?0.:k*.5),k)-k*.5;vec2 z=vec2(R*cos(t)-.650,R*sin(t));float dm=abs(z.x)+abs(z.y);d=max(d,.0048-abs(dm-(i==0?.066:.030))*.7);}}
 float px=max(fwidth(d),1e-4),gd=smoothstep(-px*.6,px*.6,d+.0004);jn*=1.-gd;
 s.alb=mix(s.alb,vec3(.010,.009,.008),jn);s.ro=mix(s.ro,.55,jn);s.alb*=1.-gd;s.F0=mix(s.F0,vec3(1.,.70,.29)*(.70+.6*b.x),gd);s.ro=mix(s.ro,.20+.10*b.y,gd);
 // 贴着东西的地方暗下去
 {float h=max(uHp.y,0.);vec2 z=p-uHp.xz;float r=max(length(z)-.30,0.);s.ao*=1.-uHp.w*.88*exp(-r*7.5)*exp(-h*5.);}s.ao*=mix(.30,1.,smoothstep(-2.02,-1.45,p.y));
 vec3 N=normalize(vec3(-g.x,1.,-g.y)),V=normalize(uCam-vW),H=normalize(V+uKey),Rf=reflect(-V,N);s.N=N;float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(vS,.0022,2.),fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-s.ro),s.F0)-s.F0)*fr;
 vec3 E=env(Rf,s.ro*.6)*.7;if(uRk>0.){vec2 l=(texture(uNz,p*.42+.13,3.).xy-.5)*.022+(texture(uNz,p*1.7+vec2(uT*.010,-uT*.008),3.5).yz-.5)*.010*wet;vec2 k=gl_FragCoord.xy/uRes+vec2(l.x*.55,l.y*.25);float w=.0040+s.ro*.085;vec3 r=vec3(0.);float ws=0.;for(int i=-4;i<=4;i++){float t=float(i)/4.,z=1.-.75*t*t;r+=texture(uRef,k+vec2(0.,w*t)).rgb*z;ws+=z;}r/=ws;E=mix(E,r*1.25,uRk);}
 else E+=lan(vW,Rf,s.ro)*2.1;
 vec3 cc=F*E*mix(s.ao,1.,.25);cc+=s.alb*(vec3(.120,.112,.122)*uAmb+dif(vW,N)*1.25)*s.ao;cc+=uKeyC*nl*sh*(s.alb*.34+F*min(ggx(max(dot(N,H),0.),max(s.ro,.25)),4.)*.10)*mix(s.ao,1.,.4);
 cc+=uX.z*vec3(1.,.60,.21)*smoothstep(-2.1,-1.2,p.y)*(s.alb*3.+F*.35)*exp(-max(p.y+2.,0.)*.55)*smoothstep(2.6,.2,abs(p.x));
 cc*=smoothstep(7.5,2.6,length(p-vec2(0.,.4)))*.92+.08;o=vec4(cc*uDim,1.);}`;
// —— 门后面的金光 ——
const FI=HEAD+NOI+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;uniform float uT,uDim;void main(){vec2 p=vec2(vW.x,vW.y-1.72);float r=length(p*vec2(1.,.86)),a=atan(p.y,p.x);float n=fbm(vW.xy*1.1+vec2(0.,-uT*.22))*.6+fbm(vW.xy*2.9+uT*.15)*.4;
 float b=smoothstep(.10,.92,.5+.5*sin(a*18.+uT*.42)),b2=.5+.5*sin(a*7.-uT*.27);vec3 c=mix(vec3(.50,.105,.010),vec3(1.30,.56,.105),exp(-r*r*.62));c*=.42+.95*b*smoothstep(.10,.95,r)*(.55+.45*b2)+.55*n;c+=vec3(1.5,.80,.24)*exp(-r*r*9.);o=vec4(c*uX.x*uDim,1.);}`;
// ===== 画面 2：把东西搭起来，画一格 =====
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`,TOPY=3.55;
// 鞭炮：一颗一颗挂在绳子上，绳子会晃（越下面晃得越多）
const VCI=HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE,aF;uniform mat4 uVP,uSM;uniform vec4 uSw[2];out vec3 vL,vW,vN,vS;out vec4 vC;${ROT}
void main(){vec3 p=rot(aE,aP*aF.w)+aD.xyz;vec4 z=uSw[int(aF.y+.5)];float d=max(${TOPY.toFixed(2)}-p.y,0.);p.xz+=z.xy*pow(d,1.45);p.x+=z.z*sin(d*3.1+z.w+aF.z)*.02*d;vL=aP+aF.z*3.;vW=p;vN=rot(aE,aN);vC=vec4(aC.xyz,aC.w*mix(.55,1.,clamp(dot(vN,normalize(vec3(p.x-aD.x+aD.w,0.,1.)))*.5+.5,0.,1.)));vec4 s=uSM*vec4(p,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(p,1.);}`;
const VCS=HEAD+`in vec3 aP;in vec4 aD,aE,aF;uniform mat4 uVP;uniform vec4 uSw[2];${ROT}void main(){vec3 p=rot(aE,aP*aF.w)+aD.xyz;vec4 z=uSw[int(aF.y+.5)];float d=max(${TOPY.toFixed(2)}-p.y,0.);p.xz+=z.xy*pow(d,1.45);p.x+=z.z*sin(d*3.1+z.w+aF.z)*.02*d;gl_Position=uVP*vec4(p,1.);}`;
// 红纸屑：一片一片有弯度，两面都看得到
const VSR=HEAD+`in vec2 aP;in vec4 aD,aE,aF;uniform mat4 uVP,uSM;out vec3 vW,vN,vS;out vec4 vC;${ROT}
void main(){vec2 e=aP*2.-1.;float b=aF.z*e.x;vec3 l=vec3(e.x*aD.w,b*e.x*aD.w*.5,e.y*aD.w*aF.x),n=normalize(vec3(-b,1.,0.));vec3 p=rot(aE,l)+aD.xyz;p.y=max(p.y,.002);vW=p;vN=rot(aE,n);vC=vec4(e,aF.y,aF.w);vec4 s=uSM*vec4(p,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(p,1.);}`;
const FSR=HEAD+ENV+SHD+`in vec3 vW,vN,vS;in vec4 vC;out vec4 o;void main(){vec2 e=vC.xy;float n=texture(uNz,e*.17+vC.z*7.).x-.5,m=texture(uNz,e*.43+vC.z*3.).y-.5;if(max(abs(e.x),abs(e.y))>.86+n*.55)discard;
 vec3 V=normalize(uCam-vW),N=normalize(vN);bool bk=dot(N,V)<0.;if(bk)N=-N;Sf s;s.ao=smoothstep(-.004,.05,vW.y)*.35+.65;s.em=vec3(0.);bool gd=vC.w>.5&&!bk;float sh=.65+.7*fract(vC.z*7.31);
 s.alb=bk?vec3(.44,.115,.082)*(.7+.6*sh*.8):vec3(.42,.0095,.0070)*sh*(1.+.9*m);s.F0=vec3(.045);s.ro=.46;if(gd){s.alb=vec3(0.);s.F0=vec3(1.,.70,.28);s.ro=.30;}
 // 烧焦的边
 float bu=smoothstep(.62,.95,max(abs(e.x),abs(e.y))-n*.5)*step(.55,fract(vC.z*3.7));s.alb*=1.-.85*bu;s.F0*=1.-.7*bu;s.N=normalize(N+vec3(n,0.,m)*.35);
 vec3 c=lit(s,vW,vS,1.);c+=s.alb*max(dot(-N,uKey),0.)*uKeyC*.10;o=vec4(c*uDim,1.);}`;
// 炸开以后剩下的半截：纸筒裂成一条一条往外翻
const PLN=15,VPL=HEAD+`in vec3 aP,aN;uniform mat4 uVP,uM,uSM;uniform float uPl;out vec3 vL,vW,vN,vS;out vec4 vC;
void main(){float L=aN.x,t=aP.z,k=uPl*(1.15+1.55*aN.y),y=${(HB-.01).toFixed(3)},r=${(HR-.002).toFixed(3)},b=0.;for(int i=0;i<8;i++){b=k*pow((float(i)+.5)/8.*t,1.25);y+=cos(b)*L*t/8.;r+=sin(b)*L*t/8.;}b=k*pow(t,1.25);
 float A0=aP.x+aP.y*${(PI/PLN).toFixed(5)},A=aP.x+aP.y*${(PI/PLN).toFixed(5)}*(${HR.toFixed(2)}/max(r,${HR.toFixed(2)}))*mix(1.,.72,uPl*t);vec3 u=vec3(sin(A),0.,cos(A));float cv=aP.y*uPl*t*.55;vec3 T=vec3(cos(A),0.,-sin(A));y=max(y,.012);vec3 p=u*r+vec3(0.,y,0.);vec3 n=normalize(u*cos(b)-vec3(0.,1.,0.)*sin(b)+T*cv);
 vec4 w=uM*vec4(p,1.);vL=vec3(aP.y,t,aN.y);vW=w.xyz;vN=mat3(uM)*n;vC=vec4(A0/6.2831853,L*t/${(HT0-HB).toFixed(3)},A,b);vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FPL=HEAD+ENV+SHD+HERO+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform float uGw;void main(){float n=texture(uNz,vec2(vC.x*5.,vC.y*1.7)).x,m=texture(uNz,vec2(vC.x*13.,vC.y*6.)).y,e=1.-vL.y-.30*n-.10*m-.06*abs(vL.x);if(e<0.)discard;vec3 N=normalize(vN),V=normalize(uCam-vW);bool in1=dot(N,V)<0.;vec3 T=vec3(cos(vC.z),0.,-sin(vC.z));Sf s=hero(vec3(0.),N,T,vec2(vC.x,vC.y));float bu=smoothstep(.55,.0,e)*.9;
 if(in1){N=-N;float l=.5+.5*sin((vC.y*90.)+n*9.);s.alb=mix(vec3(.17,.115,.075),vec3(.030,.022,.017),clamp(bu+.35*n+.2,0.,1.))*(.75+.35*l);s.F0=vec3(.035);s.ro=.75;s.N=normalize(N+vec3(n-.5,m-.5,0.)*.5);s.ao=mix(.35,1.,vL.y);s.em=vec3(0.);}
 s.alb*=1.-.88*bu;s.F0*=1.-.80*bu;s.ro=mix(s.ro,.75,bu);s.em=vec3(4.5,.95,.12)*uGw*(smoothstep(.050,.0,e)+.35*smoothstep(.55,.75,m)*smoothstep(.22,.02,e));o=vec4(lit(s,vW,vS,1.)*uDim,1.);}`;
const VPLS=VPL.replace('out vec3 vL,vW,vN,vS;out vec4 vC;','vec3 vL,vW,vN,vS;vec4 vC;');
// 门环（雕好的模型档：LZ01）
const VLZ=HEAD+`in vec3 aP;in vec2 aN;in vec4 aC;uniform mat4 uVP,uM,uSM;uniform vec3 uB0,uB1;uniform float uMat;out vec3 vL,vW,vN,vS;out vec4 vC;void main(){vec3 p=mix(uB0,uB1,aP);vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);vL=p;vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*normalize(n);vC=vec4(aC.x,aC.y*2.-1.004,uMat,1.);vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FLZ=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;void main(){vec3 N=normalize(vN),aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 q1=tri(vL*.9,aw)-.5,q2=tri(vL*3.7+.37,aw)-.5;float ao=vC.x*vC.x*.45+vC.x*.55,cv=vC.y,gr=smoothstep(-.02,-.42,cv),ed=smoothstep(.04,.5,cv);Sf s;s.alb=vec3(0.);s.em=vec3(0.);
 if(vC.z<3.5){vec3 g=vec3(1.,.70,.285);s.F0=g*mix(1.,.16,gr);s.F0=mix(s.F0,vec3(1.,.82,.46),ed*.6);s.ro=.255+q1.z*.12;s.ro=mix(s.ro,.55,gr);s.ro=mix(s.ro,.16,ed*.7);N=normalize(N+(q1*.6+q2*.7)*.055);}
 else{s.alb=vec3(.10,.028,.004);s.F0=vec3(.07);s.ro=.06;s.em=vec3(1.,.36,.05)*.10*pow(max(dot(N,normalize(uCam-vW)),0.),2.);}
 s.ao=ao;s.N=N;vec3 c=lit(s,vW,vS,1.);c+=uX.z*vec3(1.,.62,.22)*s.F0*max(-N.z*.8+.25,0.);o=vec4(c*uDim,1.);}`;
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
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv;uniform vec2 uRc;uniform vec3 uRy;uniform float uDg;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.*smoothstep(.06,.28,r);}
 if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1);
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 if(uDg>.001){vec2 z=abs(u0-.5)*2.;float e=pow(max(z.x,z.y),3.)*.6+smoothstep(.75,1.5,length(z))*.7;c=mix(c,c*vec3(1.05,.34,.24)+vec3(.12,.006,.002),clamp(e*uDg,0.,1.)*.8);}
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=aces(c);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.18);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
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
// 引线：从顶上绕出来的一条线
const FPS0=[[0,0,0],[0,.095,0],[.040,.205,.018],[.150,.292,.050],[.295,.292,.100],[.415,.205,.145],[.485,.085,.180]].map(p=>[p[0],p[1]+FY-.02,p[2]]);
const FC1=(()=>{const P=FPS0,o=[],n=14;for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)];for(let k=0;k<n+(i===P.length-2?1:0);k++){const t=k/n,t2=t*t,t3=t2*t;o.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t2+(3*b[j]-a[j]-3*c[j]+d[j])*t3)))}}const l=[0];for(let i=1;i<o.length;i++)l.push(l[i-1]+V3.len(V3.sub(o[i],o[i-1])));return{p:o,l,L:l[l.length-1]}})();
const FUL=FC1.L,fuAt=d=>{const{p,l}=FC1;d=clamp(d,0,FUL);let i=1;while(i<l.length-1&&l[i]<d)i++;return V3.mix(p[i-1],p[i],(d-l[i-1])/(l[i]-l[i-1]||1))};
function tube(P,L,r,n=8){const M=new Mesh();let u=[1,0,0];P.forEach((p,i)=>{const t=V3.nz(V3.sub(P[Math.min(P.length-1,i+1)],P[Math.max(0,i-1)]));u=V3.nz(V3.add(u,t,-V3.dot(u,t)));const w=V3.x(t,u);for(let k=0;k<=n;k++){const a=k/n*TAU,d=[0,1,2].map(j=>u[j]*Math.cos(a)+w[j]*Math.sin(a));M.vt(V3.add(p,d,r),d,k/n,L[i],0,1);if(i&&k<n){const b=i*(n+1)+k;M.q(b-n-1,b-n,b,b+1)}}});return M}
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
const MD={},qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],qa=(x,a)=>{const s=Math.sin(a/2);return[x[0]*s,x[1]*s,x[2]*s,Math.cos(a/2)]};
const qM=(q,p,s=1)=>{const[x,y,z,w]=q;return new Float32Array([(1-2*(y*y+z*z))*s,2*(x*y+z*w)*s,2*(x*z-y*w)*s,0,2*(x*y-z*w)*s,(1-2*(x*x+z*z))*s,2*(y*z+x*w)*s,0,2*(x*z+y*w)*s,2*(y*z-x*w)*s,(1-2*(x*x+y*y))*s,0,p[0],p[1],p[2],1])};
const KNK=[.585,2.07],KNS=.245;                                         // 门环在门上哪里、多大
function models(){const M=()=>new Mesh();
 // 大爆竹：纸筒、上盖、底座
 MD.tube=M().lathe([[HR,HB],[HR,HT0]],72).up();{const y=HT0-.032;
  const t=M().lathe([[.299,y,0,.5],[.310,y+.001],...arc(.310,y+.002,.310,y+.018,.007),[.305,y+.022,0,.45],[.305,y+.032,0,.45],[.314,y+.035],...arc(.316,y+.037,.316,y+.056,.007),[.308,y+.066],[.290,y+.069],[.270,y+.067],[.259,y+.058],[.255,y+.036,1,.45],[.252,y+.028,9,.30],[.200,y+.034,9,.75],[.090,y+.040,9,.95],[.066,y+.042,0,.6],[.066,y+.053,0],[.056,y+.062,0],[.034,y+.068,0],[.022,y+.080,0],[.015,y+.079,0,.5],[.013,y+.060,10,.2],[0,y+.060,10,.1]],72);beads(t,66,.3085,y+.027,.0066);MD.capT=t.up();
  const b=M().lathe([[0,.001,1,.2],[.290,.001,0,.4],[.312,.004],...arc(.319,.010,.319,.034,.008),[.311,.041],[.306,.044,0,.45],[.306,.055,0,.45],[.313,.058],...arc(.314,.060,.313,.082,.006),[.304,.090],[.299,.091,0,.5]],72);beads(b,66,.309,.0495,.0066);MD.capB=b.up()}
 MD.fuse=tube(FC1.p,FC1.l,.0165,9).up();
 // 半截纸筒
 {const v=[],ix=[],R1=(()=>{let s=9;return()=>(s=(s*16807)%2147483647)/2147483647})();for(let i=0;i<PLN;i++){const a=(i+.5)/PLN*TAU,L=.42+.44*R1(),sd=R1();for(let r=0;r<=14;r++)for(let c=0;c<=4;c++){v.push(a,c/2-1,r/14,L,sd,0,0,0,0,0);if(r<14&&c<4){const k=i*75+r*5+c;ix.push(k,k+1,k+5,k+5,k+1,k+6)}}}const m=M();m.v=v;m.i=ix;MD.peel=m.up()}
 // 灯笼（中心在灯的正中）
 {const P=[];for(let i=0;i<=16;i++){const y=-.283+.566*i/16;P.push([.362*Math.pow(1-Math.pow(Math.abs(y)/.300,2.5),.5),y])}MD.silk=M().lathe(P,96,{cr:-1,f:a=>1+.026*Math.abs(Math.sin(a*12))}).up();
  const g=M();for(const s of[1,-1]){const q=M().lathe([[.100,.262,0,.6],[.146,.266],[.150,.272],...arc(.150,.276,.150,.296,.006),[.140,.302],[.132,.306],[.132,.316],[.126,.326],[.090,.330],[.050,.334],[.030,.346],[0,.350]],40);beads(q,34,.150,.286,.0085);g.add(q,s>0?M4.I():M4.X(PI))}
  g.lathe([[.006,.34,6],[.006,2.6,6]],8);g.add(ball(.030,16,0),M4.T(0,-.372,0));g.lathe([[0,-.86,7,.5],[.052,-.86,7,.55],[.058,-.78,7,.85],[.050,-.60,7],[.036,-.475,7],[.030,-.44,0],[.034,-.430,0],[.034,-.414,0],[.024,-.404,0],[0,-.400,0]],30);MD.lang=g.up()}
 // 一扇门（右边那一扇；左边的翻过去）
 {const L=M();L.box([.003,.175,GZ-.11],[GW,GH,GZ],2,.007);L.box([.010,.180,GZ-.02],[GW-.02,.372,GZ+.010],1,.004);L.box([.010,GH-.21,GZ-.02],[GW-.02,GH-.02,GZ+.010],1,.004);L.box([.008,.372,GZ-.02],[.052,GH-.21,GZ+.009],0,.004);
  const st=M().lathe([[.060,0,0,.35],[.060,.004,0,.6],[.0565,.010],[.050,.012,0,.5],...Array.from({length:7},(_,i)=>{const a=i/6*PI/2;return[.0465*Math.cos(a),.013+.043*Math.sin(a),0,.7+.3*i/6]})],16);
  for(const x of[.200,.470,.740,1.010,1.280,1.500])for(const y of[.640,.875,1.345,1.815,2.285,2.755,3.225,3.695].slice(1))if(Math.hypot(x-KNK[0],y-KNK[1])>.30)L.add(st,M4.chain(M4.T(x,y,GZ),M4.X(PI/2)));
  for(let y=.46;y<GH-.25;y+=.235)L.add(ball(.0095,8,0),M4.T(.030,y,GZ+.009));MD.leaf=L.up()}
 // 门框、门槛、柱子、墙
 {const F=M();F.box([-GW,0,GZ-.16],[GW,.172,GZ+.14],2,.014);F.box([-GW,.150,GZ+.112],[GW,.178,GZ+.146],0,.005);F.box([-GW-.20,GH,GZ-.25],[GW+.20,GH+.42,GZ+.16],2,.014);F.box([-GW-.20,GH+.004,GZ+.13],[GW+.20,GH+.040,GZ+.172],0,.005);F.box([-GW-.20,GH+.38,GZ+.13],[GW+.20,GH+.418,GZ+.172],0,.005);
  const pg=M().lathe([[.125,0,0,.5],[.125,.10,0],[.118,.115,0],[.100,.118,0,.6],[.094,.108,3,.5],[.05,.112,3],[0,.114,3]],6,{cr:.99});for(const x of[-1.20,-.42,.42,1.20])F.add(pg,M4.chain(M4.T(x,GH+.21,GZ+.15),M4.X(PI/2)));
  for(const s of[-1,1]){F.lathe([],1);const c=M().lathe([[.200,.20,2],[.200,GH+1.4,2]],40);c.lathe([[.204,.62,0,.6],[.216,.628,0],[.216,.720,0],[.204,.728,0,.6]],40);c.lathe([[.204,GH-.62,0,.6],[.216,GH-.612,0],[.216,GH-.52,0],[.204,GH-.512,0,.6]],40);beads(c,40,.217,.674,.012);beads(c,40,.217,GH-.566,.012);c.lathe([[.30,0,4,.4],[.31,.03,4],...arc(.300,.04,.250,.185,.045,6,4),[.215,.200,4,.5]],40);F.add(c,M4.T(s*(GW+.20),0,GZ+.02));
   F.box(s<0?[-9,0,GZ-.3]:[GW+.22,0,GZ-.3],s<0?[-GW-.22,3.35,GZ-.02]:[9,3.35,GZ-.02],5,.01);F.box(s<0?[-9,3.35,GZ-.36]:[GW+.22,3.35,GZ-.36],s<0?[-GW-.22,3.50,GZ+.10]:[9,3.50,GZ+.10],2,.02);F.box(s<0?[-9,0,GZ-.3]:[GW+.42,0,GZ-.3],s<0?[-GW-.42,.30,GZ+.04]:[9,.30,GZ+.04],4,.02)}MD.frame=F.up()}
 MD.floor=M().box([-10,-.2,GZ-.2],[10,0,7],0,.001).up();{const q=M();q.vt([-3,0,GZ-1.9],[0,0,1]);q.vt([3,0,GZ-1.9],[0,0,1]);q.vt([-3,5,GZ-1.9],[0,0,1]);q.vt([3,5,GZ-1.9],[0,0,1]);q.q(0,1,2,3);MD.inside=q.up()}
 // 金币（点数字）
 MD.coin=M().lathe([[0,-.011,8],[.112,-.011,8],[.116,-.015,0],[.129,-.015,0],[.134,-.010,0],[.135,0,0],[.134,.010,0],[.129,.015,0],[.116,.015,0],[.112,.011,8],[0,.011,8]],56).up();
 // 一颗小鞭炮、绳子头上的结
 MD.ck=M().lathe([[0,-.060,10,.4],[.0155,-.060,9,.8],[.0190,-.056,0],[.0190,-.040,9],[.0185,.038,0],[.0190,.040,0],[.0190,.056,9],[.0155,.060,10,.5],[0,.057,10,.4]],11);
 {const k=M();k.lathe([[.007,0,6],[.007,2.2,6]],8);k.add(ball(.044,18,0),M4.T(0,.02,0));k.lathe([[.022,.055,0],[.036,.062,0],[.036,.080,0],[.022,.086,0]],18);k.lathe([[0,-.13,7,.6],[.050,-.12,7,.7],[.044,-.05,7],[.030,-.02,7]],20);MD.knot=k.up()}
 // 门环：雕好的模型还没到，先用一个圆环
 {const r=M(),P=[],L=[];for(let i=0;i<=48;i++){const a=i/48*TAU;P.push([Math.sin(a)*.58,-.58+Math.cos(a)*.58,0]);L.push(i*.08)}const t=tube(P,L,.085,12);t.v.forEach((_,i)=>{if(i%10===7)t.v[i]=0});r.add(t,M4.I());MD.ring0=r.up();MD.head0=M().lathe([[1.0,0,1,.5],[1.0,.06,1],[.86,.10,0],[.80,.16,0],[.55,.42,0],[.25,.55,0],[0,.58,0]],40).up()}}
// —— 会动的东西现在的样子 ——
const V={eye:[0,1.02,6.25],tgt:[0,1.30,0],fov:.58,roll:0,sx:0,sy:0,sh:[0,0],t:0,dim:1,exp:1,bl:.095,vig:.60,rad:0,rc:[.5,.5],ca:0,sat:1.05,ray:0,rayP:[0,1.8,GZ-.4],rayC:[1,.64,.24],wv:[.5,.5,0,0],amb:1,key:1,dg:0,fade:1,wide:0};
const H={on:1,p:[0,0,0],ry:0,tx:new Spr(0,260,9),tz:new Spr(0,260,9),sq:new Spr(1,520,16),fu:FUL,lit:0,hot:0,gl:0,M:M4.I(),lx:0};
const LN=[0,1].map(i=>({s:i?1:-1,a:0,b:0,va:0,vb:0,f:1,p:[0,0,0],M:M4.I()})),SW=[0,1].map(i=>({s:i?1:-1,a:0,b:0,va:0,vb:0,w:0,ph:0,up:0})),RG=[0,1].map(()=>({a:.02,v:0,z:0,vz:0}));
const DR={o:0,j:0,vj:0,light:0},PK={on:0,k:0,g:0,t:0,ry:0},CP={on:0,p:[0,0,0],v:[0,0,0],q:[0,0,0,1],w:[0,0,0],n:0,st:0,t:0},CN=[],BL={p:[0,.8,0],i:0,c:[1,.62,.26]},PL=[0,0];
const lay=()=>{const k=V.wide;return{sx:mix(.815,1.40,k),sz:mix(-1.22,-1.05,k),lx:mix(.655,1.10,k),ly:mix(2.46,2.62,k),lz:mix(-.80,-.62,k),ls:mix(.80,.98,k)}};
// —— 鞭炮 ——
const NC=58,CK=new Float32Array(NC*4*12),CI=[];
function strings(){CI.length=0;const L=lay();let n=0;for(let d=0;d<2;d++)for(let i=0;i<NC;i++)for(let j=0;j<2;j++){const k=(i+.5)/NC,y=.62+(TOPY-.10-.62)*k,a=i*2.39996+j*PI+d*1.1,ti=.95+.30*hs(i,j,d),R=.036,sc=.92+.22*hs(i,j+3,d);
  const q=qm(qa([0,1,0],a),qa([1,0,0],PI-ti)),o=n*12;const dir=[Math.sin(a)*Math.sin(ti),-Math.cos(ti),Math.cos(a)*Math.sin(ti)];CK.set([(d?1:-1)*L.sx+dir[0]*R*sc+Math.sin(a)*.012,y+dir[1]*R,L.sz+dir[2]*R*sc+Math.cos(a)*.012,0,q[0],q[1],q[2],q[3],k,d,hs(i,j,d+5)*6,sc],o);CI.push({d,k,y,o,sc,on:1});n++}
 gl.bindBuffer(gl.ARRAY_BUFFER,G.ckb);gl.bufferData(gl.ARRAY_BUFFER,CK,gl.DYNAMIC_DRAW);G.ckL=L.sx}
const hs=(a,b,c=0)=>{let h=Math.imul(a*73856093^b*19349663^(c*83492791),2654435761)>>>0;h^=h>>>15;h=Math.imul(h,2246822519)>>>0;h^=h>>>13;return(h>>>0)/4294967296};
function ckOff(i){const c=CI[i];if(!c.on)return;c.on=0;CK[c.o+11]=0;gl.bindBuffer(gl.ARRAY_BUFFER,G.ckb);gl.bufferSubData(gl.ARRAY_BUFFER,c.o*4,CK,c.o,12)}
const swayAt=(d,p)=>{const w=SW[d],q=Math.pow(Math.max(0,TOPY-p[1]),1.45);return[p[0]+w.a*q,p[1],p[2]+w.b*q]};
// —— 红纸屑：飞着的才算，落在地上的不用算 ——
const MS=2400,SB=new Float32Array(MS*12),SV=new Float32Array(MS*7),SS=new Uint8Array(MS);let sI=0,sN=0,sAct=0,sDirty=false;
function shred(x,y,z,vx,vy,vz,s=R(.012,.026),gd=0){let i=sI;sI=(sI+1)%MS;if(SS[i]!==1)sAct++;SS[i]=1;sN=Math.max(sN,i+1);const a=V3.nz([R(-1,1),R(-1,1),R(-1,1)]),q=qa(a,R(0,TAU));SB.set([x,y,z,s,q[0],q[1],q[2],q[3],R(.35,.95),Math.random(),R(-.7,.7),gd],i*12);SV.set([vx,vy,vz,R(-14,14),R(-9,9),R(-14,14),R(0,9)],i*7);return i}
function rest(i){const b=i*12,q=qm(qa([0,1,0],R(0,TAU)),qa(V3.nz([R(-1,1),0,R(-1,1)]),R(-.20,.20)+(Math.random()<.5?PI:0)));SB[b+1]=R(.003,.014);SB.set(q,b+4);SS[i]=2;sAct--}
function stepS(dt){if(!sAct)return;sDirty=true;for(let i=0;i<sN;i++){if(SS[i]!==1)continue;const b=i*12,v=i*7;let vx=SV[v],vy=SV[v+1],vz=SV[v+2];const sp=Math.hypot(vx,vy,vz),d=Math.exp(-(2.1+2.5*sp)*dt),ph=SV[v+6]+=dt*(4+2*SB[b+9]);vx=vx*d+Math.cos(ph)*2.6*dt;vz=vz*d+Math.sin(ph*1.3)*2.0*dt;vy=vy*d-6.2*dt;SV[v]=vx;SV[v+1]=vy;SV[v+2]=vz;let x=SB[b]+vx*dt,y=SB[b+1]+vy*dt,z=SB[b+2]+vz*dt;if(z<GZ+.03&&y<GH&&!DR.o){z=GZ+.03;SV[v+2]=Math.abs(vz)*.2}SB[b]=x;SB[b+1]=y;SB[b+2]=z;
  const k=Math.min(1,.25+sp*.5),wx=SV[v+3]*k,wy=SV[v+4]*k,wz=SV[v+5]*k,W=Math.hypot(wx,wy,wz),a=W*dt/2,s=W>1e-4?Math.sin(a)/W:0,q=qm([wx*s,wy*s,wz*s,Math.cos(a)],[SB[b+4],SB[b+5],SB[b+6],SB[b+7]]),l=Math.hypot(q[0],q[1],q[2],q[3]);SB[b+4]=q[0]/l;SB[b+5]=q[1]/l;SB[b+6]=q[2]/l;SB[b+7]=q[3]/l;
  if(y<.012&&vy<=0){if(Math.abs(x)>7||z>5.2||z<GZ+.02){SS[i]=0;SB[b+3]=0;sAct--}else rest(i)}}}
// 一阵风：把地上的纸吹起来
function gust(x,z,pw,r){for(let i=0;i<sN;i++){if(SS[i]!==2)continue;const b=i*12,dx=SB[b]-x,dz=SB[b+2]-z,d=Math.hypot(dx,dz)+.05;if(d>r)continue;const k=pw*(1-d/r)*R(.5,1.1);if(k<.25)continue;const v=i*7;SV[v]=dx/d*k+R(-.3,.3);SV[v+1]=k*R(.35,.9);SV[v+2]=dz/d*k+R(-.3,.3);SV[v+3]=R(-14,14);SV[v+4]=R(-9,9);SV[v+5]=R(-14,14);SS[i]=1;sAct++}}
// 重开的时候：地上本来就有的红纸
function carpet(n){for(let k=0;k<n;k++){const a=R(0,TAU),r=.25+2.6*Math.pow(Math.random(),.75),x=Math.cos(a)*r*1.15,z=Math.sin(a)*r*.95+.25;if(z<GZ+.12||z>4)continue;const i=shred(x,.01,z,0,0,0,R(.012,.026),Math.random()<.12?1:0);rest(i)}sDirty=true}
function sweep(){SS.fill(0);SB.fill(0);sN=sI=sAct=0;sDirty=true}
// —— 粒子 ——
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<.006&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=.006;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
// —— 开机 ——
const SHW=1280,SHH=1536;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
// 影子：显卡自己会比对深浅。少数手机不会，会全黑。开机先试一次，不行就换成自己比
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
const LI={ok:false,P:{},pv:[0,-.42,.55]};
function upLion({b,D0},L){for(const q of L){const o={mat:q.mat,b0:q.bmin,b1:q.bmax,n:q.ni,it:q.it==='u32'?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,vao:gl.createVertexArray()};gl.bindVertexArray(o.vao);const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(b,D0+q.vo,q.nv*12),gl.STATIC_DRAW);
  for(const[l,n,t,z,f]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.BYTE,6],[2,2,gl.UNSIGNED_BYTE,8]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,12,z)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(b,D0+q.io,q.ni*(q.it==='u32'?4:2)),gl.STATIC_DRAW);gl.bindVertexArray(null);LI.P[q.name]=o}}
async function loadLion(on){const Z=await getZ('./lion-v2',on),h=Z.H;upLion(Z,h.lite);if(h.pivot)LI.pv=h.pivot;LI.ok=true;return laterZ([[Z],()=>upLion(Z,h.parts)])}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const zi=await img('./zi.webp');on&&on(.1);G.zi=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.zi);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,zi);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const A7=['aP','aN','aC','aD','aE','aF','aG'],P=(v,f,a)=>prog(v,shFix(f),a||A7);G.pg=P(VG,FG);G.ph=P(VG,FH);G.pu=G.pu;G.pfu=P(VG,FU);G.pl=P(VG,FL);G.pf=P(VG,FF);G.pi=P(VG,FI);G.pci=P(VCI,FG);G.psr=P(VSR,FSR);G.ppl=P(VPL,FPL);G.plz=P(VLZ,FLZ);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.sg=P(VGS,FS0);G.sc=P(VCS,FS0);G.spl=P(VPLS,FS0);
 const bake=(w,h,l,f,wr,src)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,l,gl.RGBA8,w,h);const fb=fboT(t),p=prog(VQ,f);gl.viewport(0,0,w,h);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uZi',0,G.zi);if(src)bindT(p,'uS',1,src);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);if(l>1)gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,l>1?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST],[gl.TEXTURE_MAG_FILTER,l>1?gl.LINEAR:gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,wr]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(l>1&&G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return t};
 G.nz=bake(512,512,10,FN,gl.REPEAT);{const a=bake(2048,1408,1,FRL,gl.CLAMP_TO_EDGE);G.rl=bake(2048,1408,11,FRN,gl.CLAMP_TO_EDGE,a);gl.deleteTexture(a)}G.ck=bake(1024,768,10,FCK,gl.CLAMP_TO_EDGE);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 models();
 // 会重复很多次的东西：鞭炮、纸屑、粒子
 const inst=(vao,buf,st,at)=>{gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)};
 const qv=()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);return v};
 {const m=MD.ck.up();MD.ck=m;G.ckb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.ckb);gl.bufferData(gl.ARRAY_BUFFER,CK.byteLength,gl.DYNAMIC_DRAW);inst(m.vao,G.ckb,48,[[3,0],[4,16],[5,32]]);strings()}
 {const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);const p=[];for(let i=0;i<=4;i++)p.push(i/4,0,i/4,1);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(p),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.srv=v}
 G.srb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.srb);gl.bufferData(gl.ARRAY_BUFFER,SB.byteLength,gl.DYNAMIC_DRAW);inst(G.srv,G.srb,48,[[3,0],[4,16],[5,32]]);
 G.pv=qv();G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);inst(G.pv,G.pvb,64,[[3,0],[4,16],[5,32],[6,48]]);
 try{const fin=await loadLion(k=>on&&on(.1+.9*k));await fin()}catch(e){throw e}G.ok=true;return true}
function refl(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.rf&&G.rf.w===w&&G.rf.h===h)return G.rf;if(G.rf){gl.deleteTexture(G.rf.t);gl.deleteFramebuffer(G.rf.f);gl.deleteRenderbuffer(G.rf.d)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);return G.rf={w,h,t,f,d}}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
// 画面上的一点（网页的点数），落在离镜头多远那一面墙（z=多少）上的哪里
const unp=(x,y,z)=>{const t=Math.tan(V.fov/2),as=G.cw/G.ch,nx=(x/G.cw*2-1-V.sx)*t*as,ny=(1-y/G.ch*2-V.sy)*t,f=V3.nz(V3.sub(V.tgt,V.eye)),r=V3.nz(V3.x(f,[0,1,0])),u=V3.x(r,f),d=[0,1,2].map(i=>f[i]+r[i]*nx+u[i]*ny),k=(z-V.eye[2])/d[2];return[V.eye[0]+d[0]*k,V.eye[1]+d[1]*k,z]};
const pxm=z=>G.ch/(2*Math.tan(V.fov/2)*Math.max(.5,V.eye[2]-z));                 // 那一面墙上，一米是几个点
const KEYD=V3.nz([-.50,.70,.60]);
// 大爆竹、灯笼、门：每一格算出它们的位置
function pose(){const h=H,[x,y,z]=h.p;h.M=M4.chain(M4.T(x,y,z),M4.X(h.tx.x),M4.Z(h.tz.x),M4.Y(h.ry),M4.S(1+(1-h.sq.x)*.45,h.sq.x,1+(1-h.sq.x)*.45));const L=lay();if(Math.abs(L.sx-G.ckL)>.004)strings();
 for(const l of LN){const an=[l.s*L.lx,L.ly+1.45,L.lz];l.M=M4.chain(M4.T(...an),M4.Z(l.a),M4.X(l.b),M4.T(0,-1.45,0),M4.Y(-l.s*.20+l.a*1.3),M4.S(L.ls));l.p=M4.pt(l.M,[0,0,0])}}
function draw(){resize();const W=cv.width,Hh=cv.height;V.wide=ss(.62,1.25,W/Hh);pose();const L=lay(),key=KEYD,kc=[2.75*V.key,2.28*V.key,1.74*V.key];
 const SM=M4.mul(orthoXY(2.35,2.75,.5,14),M4.look(V3.add([0,1.45,-.55],key,6),[0,1.45,-.55]));
 const pr=M4.persp(V.fov,W/Hh,.12,40);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=M4.look(V.eye,V.tgt,V.roll),vp=M4.mul(pr,vm);V.vp=vp;const vpm=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];
 // 四盏灯：左灯笼、右灯笼、引线的火花（或左边的鞭炮）、爆炸（或右边的鞭炮、门里的金光）
 const tip=M4.pt(h_M(),H.hot>0?[0,FY+.05,0]:fuAt(H.fu)),lp=[],lc=[];for(const l of LN){lp.push(...l.p,.335*L.ls);const i=2.15*l.f;lc.push(1.0*i,.205*i,.050*i)}
 if(PL[0]>.01){lp.push(-L.sx,1.5,L.sz+.3,.25);lc.push(2.2*PL[0],1.35*PL[0],.60*PL[0])}else{const i=H.lit*H.on*(1.15+.35*Math.sin(V.t*37)*Math.sin(V.t*23));lp.push(tip[0],tip[1]+.02,tip[2],i>0?.045:0);lc.push(1.0*i,.56*i,.20*i)}
 if(PL[1]>.01){lp.push(L.sx,1.5,L.sz+.3,.25);lc.push(2.2*PL[1],1.35*PL[1],.60*PL[1])}else{lp.push(...BL.p,BL.i>.01?.35:0);lc.push(BL.c[0]*BL.i,BL.c[1]*BL.i,BL.c[2]*BL.i)}
 const LP=new Float32Array(lp),LC=new Float32Array(lc),sw=new Float32Array(8);SW.forEach((w,i)=>sw.set([w.a,w.b,w.w,w.ph],i*4));
 const com=(p,v,cam,sh=1)=>{const u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uNoSh&&gl.uniform1f(u.uNoSh,sh&&!G.nosh?0:1);u.uX&&gl.uniform4f(u.uX,1,0,DR.light,0);u.uSw&&gl.uniform4fv(u.uSw,sw);return u};
 const mesh=(u,m,M)=>{gl.uniformMatrix4fv(u.uM,false,M);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)};
 const I=M4.I(),door=s=>{const a=(DR.o*1.42+DR.j)*-s;return M4.chain(M4.T(s*GW,0,GZ),M4.Y(a),M4.T(-s*GW,0,-GZ),M4.S(s,1,1))};
 const kn=s=>M4.chain(door(s),M4.T(KNK[0],KNK[1],GZ+.004),M4.S(s*KNS,KNS,KNS));
 const PKM=M4.Y(PK.ry);
 // 影子
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);let u=com(G.sg,SM);if(H.on){mesh(u,MD.tube,H.M);mesh(u,MD.capT,H.M);mesh(u,MD.capB,H.M)}for(const l of LN){mesh(u,MD.silk,l.M);mesh(u,MD.lang,l.M)}if(CP.on)mesh(u,MD.capT,CPM());if(PK.on)mesh(u,MD.capB,PKM);for(const c of CN)if(c.s>.02)mesh(u,MD.coin,c.M);
  u=com(G.sc,SM);gl.bindVertexArray(MD.ck.vao);gl.drawElementsInstanced(gl.TRIANGLES,MD.ck.n,gl.UNSIGNED_INT,0,CI.length);if(PK.on){u=com(G.spl,SM);gl.uniform1f(u.uPl,PK.k);mesh(u,MD.peel,PKM)}gl.disable(gl.POLYGON_OFFSET_FILL)}
 if(sDirty){gl.bindBuffer(gl.ARRAY_BUFFER,G.srb);gl.bufferSubData(gl.ARRAY_BUFFER,0,SB,0,sN*12);sDirty=false}
 // 粒子先装好（倒影也要用）
 let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const parts=v=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);gl.depthMask(true);gl.disable(gl.BLEND)};
 const scene=(v,cam,ref)=>{let u;
  if(H.on){u=com(G.ph,v,cam,!ref);bindT(G.ph,'uRl',3,G.rl);bindT(G.ph,'uCk',4,G.ck);gl.uniform4f(u.uHt,H.hot,H.gl,0,0);mesh(u,MD.tube,H.M);u=com(G.pfu,v,cam,!ref);gl.uniform1f(u.uFu,H.hot>0?-1:H.fu);gl.uniform1f(u.uLit,H.lit);if(!(H.hot>0))mesh(u,MD.fuse,H.M)}
  u=com(G.pg,v,cam,!ref);if(H.on){mesh(u,MD.capT,H.M);mesh(u,MD.capB,H.M)}if(CP.on)mesh(u,MD.capT,CPM());if(PK.on)mesh(u,MD.capB,PKM);for(const l of LN)mesh(u,MD.lang,l.M);for(const s of[-1,1])mesh(u,MD.knot,M4.T(s*L.sx,TOPY,L.sz));for(const c of CN)if(c.s>.02){gl.uniform4f(u.uX,1,c.k,DR.light,0);mesh(u,MD.coin,c.M)}
  if(V.wide>.3&&!ref)for(const f of FAR)mesh(u,MD.lang,f.M);
  gl.uniform4f(u.uX,1,0,DR.light,1);mesh(u,MD.leaf,door(1));mesh(u,MD.leaf,door(-1));mesh(u,MD.frame,I);if(!LI.ok){gl.uniform4f(u.uX,1,0,DR.light,0);for(const s of[-1,1]){mesh(u,MD.head0,M4.mul(kn(s),M4.X(PI/2)));mesh(u,MD.ring0,M4.chain(kn(s),M4.T(...LI.pv),M4.Z(RG[s>0?1:0].z),M4.X(-RG[s>0?1:0].a)))}}
  if(LI.ok){u=com(G.plz,v,cam,!ref);const pt=(n,M)=>{const o=LI.P[n];if(!o)return;gl.uniform3fv(u.uB0,o.b0);gl.uniform3fv(u.uB1,o.b1);gl.uniform1f(u.uMat,o.mat);gl.uniformMatrix4fv(u.uM,false,M);gl.bindVertexArray(o.vao);gl.drawElements(gl.TRIANGLES,o.n,o.it,0)};for(const s of[-1,1]){const M=kn(s),r=RG[s>0?1:0];pt('head',M);pt('eyes',M);pt('ring',M4.chain(M,M4.T(...LI.pv),M4.Z(r.z),M4.X(-r.a)))}}
  u=com(G.pl,v,cam,!ref);bindT(G.pl,'uZi',2,G.zi);for(const l of LN){gl.uniform4f(u.uX,l.f,1,0,0);mesh(u,MD.silk,l.M)}if(V.wide>.3&&!ref)for(const f of FAR){gl.uniform4f(u.uX,.62*(.94+.06*Math.sin(V.t*6+f.x)),1,0,0);mesh(u,MD.silk,f.M)}
  com(G.pci,v,cam,!ref);gl.bindVertexArray(MD.ck.vao);gl.drawElementsInstanced(gl.TRIANGLES,MD.ck.n,gl.UNSIGNED_INT,0,CI.length);
  if(PK.on){u=com(G.ppl,v,cam,!ref);bindT(G.ppl,'uRl',3,G.rl);bindT(G.ppl,'uCk',4,G.ck);gl.uniform4f(u.uHt,0,0,0,0);gl.uniform1f(u.uPl,PK.k);gl.uniform1f(u.uGw,PK.g);mesh(u,MD.peel,PKM)}
  if(DR.o>.001){u=com(G.pi,v,cam);gl.uniform4f(u.uX,DR.light,0,0,0);mesh(u,MD.inside,I)}
  if(sN){com(G.psr,v,cam,!ref);gl.bindVertexArray(G.srv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,10,sN)}};
 // 倒影
 let rk=0;if(!G.noref&&G.scale>.60){const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);scene(vpm,em,true);parts(vpm);rk=1}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(.0012,.0012,.0020,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);scene(vp,V.eye,false);
 {const u=com(G.pf,vp,V.eye);bindT(G.pf,'uRef',3,rk?G.rf.t:G.nz);gl.uniform2f(u.uRes,W,Hh);gl.uniform1f(u.uRk,rk);gl.uniform4f(u.uHp,H.on?H.p[0]:0,H.on?H.p[1]:0,H.on?H.p[2]:0,H.on||PK.on?1:0);mesh(u,MD.floor,I)}
 parts(vp);resolveBloom(.95,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,.014);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform1f(c.uDg,V.dg);quad();gl.activeTexture(gl.TEXTURE0)}
const h_M=()=>H.M,CPM=()=>M4.mul(qM(CP.q,CP.p),M4.T(0,-(HT0+.004),0));
// 远处墙上的灯笼（横屏才看得到）
const FAR=[[-3.2,2.55],[3.2,2.55],[-4.55,2.55],[4.55,2.55],[-5.9,2.55],[5.9,2.55]].map(([x,y])=>({x,M:M4.chain(M4.T(x,y,GZ+.55),M4.S(.80))}));
// ===== 声音：除夕夜的院子、引线、大爆竹、鞭炮、舞狮锣鼓、大门。全部是程序当场算出来的，没有录音 =====
class SSnd{
  /* 每个声音最重的那一下，离叫它多少秒。量出来的，画面照这个对；喇叭自己慢多少另外看 lag() */
  static HIT={light:.636,hot:.181,pat:.01,tick:.01,press:.01,swipe:.01,put:.01,coin:.01,bad:.01,done:.095,pass:.062,land:.01,tap:.01,boom:.004,chain:.01,clang:.016,ready:.016,gate:1.316,fw:.516,heart:.02,ui:.016,draw:.466};
  /* 每样东西放多大：量过再定 */
  static G={amb:0.032,yuan:2.4,light:0.36,si:.078,po:.33,long:0.085,gu:0.29,zg:0.165,ke:0.1,qi:0.12,heart:0.36,hot:.6,pat:0.8,tick:0.6,press:0.56,swipe:.42,put:0.5,coin:0.52,bad:0.62,done:.7,pass:.45,land:0.9,tap:0.36,still:.022,boom:0.93,chain:1.25,clang:.5,spin:0.24,paper:0.07,ready:0.42,gate:0.54,fw:0.42,ui:.3,swish:.15,draw:.5};
  /* 一段里面并排放几个版本：[几个, 每个几秒]。每次挑跟上次不同的 */
  static SL={gu:[3,1.2],zg:[4,.5],ke:[4,.14],qi:[2,.8],pa:[8,.24],ca:[6,.34],zi:[4,.32],jb:[6,.8],zhi:[3,.12],gai:[5,.7],fe:[2,.42],yan:[2,2.4]};
  static SR={amb:16000,yuan:12000,si:32000,po:32000,long:12000,hong:32000,yan:32000,luo:32000,hao:24000,hl:24000,hh:24000};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.F=null;this.fu=false;this.fz=null;this.qt=false;
    this.q=['ir','ke','zg','silk','amb','gu','huo','la','zhi','pa','ca','ya','xie','fe','zi','jb','mu','qi','fei','si','po','lub','long','zuan','bao','bian','gai','zhuan','hong','sheng','zhen','cha','luo','men','hl','hh','hao','yan','yuan','pai'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),400)}
  /* 有空就先算一点，一次最多四毫秒，画面不会卡。载入后自己开始，这里不开声音 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);if(this.lazy&&this.fu){this.tm=setTimeout(()=>this.warm(),900);return}  // 引线正在烧：等烧完再算，不抢画面
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}  // 算好的先装好，真的要响的那一刻就不用搬
    else while(this.q.length&&performance.now()-t0<4){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next();if(r.done){this.q.shift();this.D[j.k]=r.value;delete this.B[j.k];if(this.c)break}}this.warm()},this.lazy?40:14)}
  /* 还没算好：排到最前面去，这一次先不出声。宁可少一层，也不要卡住画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的声音；还没轮到它就当场算完 */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器直接用同一份回音，院子大一点点而已
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _again(k){if(!this.q.some(j=>j.k===k))this.q.push({k});if(this.o.ctx)return;clearTimeout(this.ta);this.ta=setTimeout(()=>{this.lazy=1;this.warm()},5000)}  // 炸过就重新算一份，下一支炸得不一样
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;  // 轻轻粘在一起
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 压缩器刚开机会把声音压住半秒，这样第一下就是正常大小
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.21*Math.tanh((a-.6)/.21))}sh.curve=cv;  // 最后一道保险：再大也到不了 0.81，不会破音
    m.connect(cp);cp.connect(lm);lm.connect(sh);sh.connect(c.destination);
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作、鞭炮：不经过压缩，早六毫秒出声，也不会被锣鼓压下去
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 只有大爆竹走这条：连限幅都不过。别的声音都被限在它下面，所以全场一定是它最重
    this.ag=G(0);this.ag.connect(m);  // 院子的底噪走自己的路
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}  // 回音还没算好就先没有回音，算好了下一声就有
  /* d 直接听到的，w 回音，h 直进限幅，k 引线和锣鼓（手上有动作时自己让一让），e 大爆竹 */
  _bus(){const c=this.c,b={d:c.createGain(),w:c.createGain(),h:c.createGain(),k:c.createGain(),e:c.createGain(),n:0,S:{},ns:[]};b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.k.connect(b.d);return this.b=b}
  /* 小总线：锣鼓一条、引线一条。亮度、回音一起管，每敲一下只多两三个零件 */
  _sub(k,f,w,to){const b=this.b;if(b.S[k])return b.S[k];const c=this.c,g=c.createGain(),l=this._bq('lowpass',.5,f),W=c.createGain();g.connect(l);l.connect(to||b.d);W.gain.value=w;l.connect(W);W.connect(b.w);this._open();b.ns.push(g,l,W);return b.S[k]={g,l,W,k:-1}}
  /* 手上有动作：引线和锣鼓让到 a 那么大，h 秒之后回来 */
  _dk(a,h){const g=this.b.k.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,.005);g.setTargetAtTime(1,t+h,.09)}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
  /* 能不能出声：没开声音、正停在炸之前那半拍，都不行（停太久没炸，就当那一局不玩了） */
  _ok(){if(this.qt&&!this.o.ctx&&performance.now()-this.qs>4000)this.qt=false;return !this.qt&&this.live()}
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
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.x)for(const n of[b.d,b.w,b.h,b.k,b.e,...b.ns])n.disconnect()};return v}
  _open(){this._ir();if(this.shut){this.shut=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：频率每 128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段算好的：g 多大、r 快慢、w 回音、p 左右、f 低通、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住让它停 */
  play(k,o={}){const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  _sm(a,b,x){x=this._k((x-a)/(b-a));return x*x*(3-2*x)}
  /* ---------- 除夕夜的院子。两层风、一圈远处的鞭炮烟花，长短都不一样，合起来听不出重复 ---------- */
  amb(on){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('amb','yuan')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},120);return}if(!this.as)this.as=[['amb',1,1],['amb',.79,.75],['yuan',1,SSnd.G.yuan]].map(([k,r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(k);s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*3.1);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,.9)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  /* 刚才全世界停住了，现在慢慢回来 */
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
  /* ---------- 新一局 ---------- */
  ready(){if(this._no('rd',.2))return;this._wake(.5);const t=this.t,G=SSnd.G.ready;this.play('gu',{t,g:G*.8,w:.2});this.play('sheng',{t:t+.12,g:G*.5,w:.15});this.play('gu',{t:t+.3,g:G,r:1.05,w:.22});this.play('zg',{t:t+.302,g:G*.4,r:.9,w:.2})}
  light(){if(this._no('li',.2))return;this._wake(.5);this.play('huo',{g:SSnd.G.light,w:.14})}
  /* ---------- 引线：气流、噼啪、爆竹里面的隆隆声各一圈，长短不一样。大小和亮度由 drive 慢慢推 ---------- */
  fuse(on){this.fu=!!on;if(!on){const z=this.fz;this.F=this.fz=null;if(z)for(const v of z.V)v.stop(.12);return}if(!this.fz&&this._ok())this._fz()}
  _fs(){return this.F=this.F||{x:0,h:0,hot:false,l:this.c.currentTime,u:0,hb:0,nt:0,n:0,k:this._r(.98,1.03)}}
  _fz(){const t=this.t;if(t<(this.fx||0))return;this.fx=t+.15;if(!this._rd('si','po','long'))return;const c=this.c,b=this.b,z=this._sub('z',14000,.06,b.k),mk=(k,to)=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,Math.random()*(s.buffer.duration-.1));const v=this._go([s],[s,g],1e9,k);v.f=g;return v};
    this.fz={z,V:[mk('si',z.g),mk('po',z.g),mk('long',b.k)]};this._fl(this._fs(),t,.05)}
  _fl(F,t,q){const z=this.fz,G=SSnd.G,x=F.x,h=F.h;if(!z)return;z.V[0].f.gain.setTargetAtTime(G.si*(.6+.4*x)*(1+.5*h),t,q);z.V[1].f.gain.setTargetAtTime(G.po*(.6+.6*x)*(1+.4*h),t,q);z.V[2].f.gain.setTargetAtTime(G.long*h*(.45+.65*x),t,q);
    z.z.l.frequency.setTargetAtTime(14000*Math.pow(.055+.03*x,h),t,q);z.z.l.Q.setTargetAtTime(.5+2*h,t,q)}
  /* ---------- 舞狮锣鼓：game 每一格告诉我现在多紧张，鼓点自己排。一小节十六格，每一格有自己的门槛，越紧张过得了门槛的格子越多，所以是一点一点密起来；快到顶就是滚鼓。
     d 大鼓、k 鼓边、q 锣和铙钹、a 每一格的轻重 ---------- */
  static PT=[
    {d:[0,9,.66,.9,0,9,.4,.78,0,.86,0,.7,.3,9,.52,.82],k:[9,.6,.14,.72,9,.56,.1,.62,9,.5,9,.44,9,.64,.2,.36],q:[.5,9,9,9,.36,9,.8,9,.6,9,.84,9,0,9,.74,9],a:[1,.4,.6,.5,.85,.4,.7,.5,.8,.5,.78,.6,.9,.45,.7,.6]},  // 咚　咚　咚咚锵
    {d:[0,9,0,.8,.34,9,.6,.74,0,9,0,.66,.3,.88,.48,.7],k:[9,.58,9,.5,.12,.64,.2,.56,9,.52,9,.44,.16,.6,.24,.4],q:[.56,9,9,9,0,9,.78,9,.64,9,.86,9,0,9,.72,9],a:[1,.4,.75,.5,.85,.45,.6,.5,.95,.4,.75,.55,.9,.5,.7,.65]},  // 咚咚锵　咚咚锵
    {d:[0,9,.62,.84,0,9,0,.72,0,9,.46,.8,.26,.9,.56,.68],k:[9,.6,.12,.5,9,.58,9,.46,9,.54,.16,.62,9,.66,.22,.42],q:[.5,9,9,9,.58,9,.8,9,.4,9,9,9,0,9,.08,9],a:[1,.4,.7,.5,.8,.4,.72,.5,.95,.45,.7,.55,1,.5,.8,.6]}];  // 咚　咚咚　咚　锵锵
  drive(x,hot){if(!this._ok())return;const F=this._fs(),t=this.c.currentTime,dt=Math.min(.1,Math.max(0,t-F.l)),q=1-Math.exp(-dt/.25);F.l=t;x=this._k(x);F.x+=(x-F.x)*q;if(!!hot!==F.hot){F.hot=!!hot;F.hb=t+.5}F.h+=((hot?1:0)-F.h)*(1-Math.exp(-dt/.07));
    if(this.fu&&!this.fz)this._fz();if(t>F.u){F.u=t+.07;this._fl(F,t,.06);const u=this._sub('u',2800,.17,this.b.k),k=Math.round(F.h*20);if(k!==u.k){u.k=k;u.g.gain.setTargetAtTime(1-.2*F.h,t,.1);u.l.frequency.setTargetAtTime(2800-1000*F.h,t,.1)}}
    if(F.hot&&t>F.hb){F.hb=t+60/(80+62*F.x);if(t-(this.hx||-9)>1.2)this._hb(SSnd.G.heart*(.45+.55*F.x),F.x)}  // 火已经烧进去了：心跳也来了。game 自己在叫 heart 的时候就不抢
    if(F.nt<t-.03)F.nt=t+.012;  // 刚才卡了一下：漏掉的就算了，不补、不堆
    while(F.nt<t+.11){this._beat(F);F.nt+=15/((84+68*Math.pow(F.x,.9))*F.k);F.n++}}
  _beat(F){const i=F.n&15,bar=F.n>>4,P=SSnd.PT[(bar>>1)%3],e=F.x,R=this._r,G=SSnd.G,u=this._sub('u',2800,.17,this.b.k).g,t=Math.max(this.c.currentTime,F.nt+R(-.005,.005)*(1-.5*e)),A=P.a[i],lv=.8+.07*e,s=(k,o)=>this.play(k,Object.assign({t,to:u},o)),ro=this._sm(.84,.97,e);
    const td=P.d[i],tk=P.k[i],tq=P.q[i]-((bar&3)===3&&i>11?.2:0);
    if(e>=td){const v=(td>.03?this._k(.4+(e-td)*1.8)*A:A)*lv*R(.9,1.06);s('gu',{g:G.gu*v,r:(.95+.09*e)*R(.985,1.015)*(i%8?1.05:1),f:800+6000*v*v,D:[.4-.29*e,.16-.09*e]});if(e>.45)s('zg',{g:G.zg*v*.5,r:R(.9,.95),D:[.08,.05]})}
    else if(e>=tk&&ro<.6)s('ke',{g:G.ke*this._k(.45+(e-tk)*1.4)*(.6+.4*A)*R(.75,1.1),r:R(.94,1.06),p:i&2?.3:-.3});
    if(e>=tq&&ro<.8)s('qi',{to:this.b.k,w:.1,g:G.qi*(tq>0?this._k(.4+(e-tq)*1.6):.62+.38*e)*lv*(i===12?1:.72)*R(.9,1.08),r:R(.98,1.02),p:.12,D:[(i===12?.2:.09)-.05*e,.09-.04*e]});
    if(ro>0){const h=15/((84+68*e)*F.k)/2,w=.72+.28*Math.sin(F.n*.39);for(const j of[0,1])s('zg',{t:t+j*h,g:G.zg*ro*w*R(.6,.88)*(j?.8:1),r:R(.96,1.03)*(1+.06*ro),p:j?.22:-.22,D:[.05,.035]})}}
  _hb(g,ten){const t=this.t,d=.27-.11*ten;this.play('lub',{t,g,r:.95+.1*ten});this.play('lub',{t:t+d,g:g*.68,r:1.22+.12*ten})}
  heart(lv,ten){if(this._no('hb',.2))return;this.hx=this.t;this._hb(SSnd.G.heart*1.4*(.3+.7*(lv==null?.6:this._k(lv))),this._k(ten))}
  hot(){if(this._no('ho',.2))return;const F=this._fs();F.hot=true;F.hb=this.c.currentTime+.6;this.play('zuan',{g:SSnd.G.hot,w:.08});this._dk(.35,.22)}
  /* ---------- 手上的动作。全部直接进限幅，锣鼓和引线自己让一让 ---------- */
  pat(k,p){if(this._no('pa',.025))return;k=this._k(k);const R=this._r;this.play('pa',{g:SSnd.G.pat*(.86+.14*k)*R(.86,1.06),r:(.94+.2*k)*R(.98,1.02),p:.45*Math.max(-1,Math.min(1,+p||0)),D:[.15-.06*k,.045-.015*k],to:this.b.h,w:.05});this._dk(.42,.07)}
  tick(v){if(this._no('ca',.035))return;v=this._k(v);const R=this._r,n=this.tn=(this.tn||0)+1;this.play('ca',{g:SSnd.G.tick*(.6+.4*v)*R(.88,1.06),r:(.84+.36*v)*R(.95,1.05),p:.35*Math.sin(n*.785),D:[.2-.09*v,.06-.02*v],to:this.b.h,w:.05});this._dk(.48,.08)}
  press(on){const P=this.pr,G=SSnd.G.press;if(on){if(P&&!P.x||!this._ok())return;this.pt=this.t;this.pr=this.play('ya',{g:G,to:this.b.h,w:.06});this._dk(.5,1.6)}
    else if(P){this.pr=null;if(P.x)return;P.stop(.05);if(this._ok()){this._dk(1,0);this.play('xie',{g:G*(.4+.6*this._k((this.t-this.pt)/1.5)),to:this.b.h,w:.08})}}}
  _pf(){const P=this.pr;this.pr=null;if(P)P.stop(.04)}
  swipe(i){if(this._no('sw',.05))return;i=Math.max(0,Math.min(3,i|0));const t=this.t,G=SSnd.G.swipe,h=this.b.h;this.play('fe',{t,g:G*.8,r:.95+.07*i,p:i&1?.2:-.2,to:h,w:.06});this.play('zg',{t,g:G,r:[1,1.12,1.26,1.42][i],D:[.13,.05],to:h,w:.07});this._dk(.5,.12)}
  put(k){if(this._no('pu',.03))return;k=Math.max(0,Math.min(5,k|0));const r=[.86,1.02,.93,1.13,1.04,1.27][k];this.play('zi',{g:SSnd.G.put*r*this._r(.94,1.04),r,p:k&1?.22:-.22,to:this.b.h,w:.06});this._dk(.5,.12)}
  coin(k){if(this._no('jb',.03))return;k=Math.max(0,Math.min(5,k|0));this.play('jb',{i:k,g:SSnd.G.coin*(1+.055*k)*this._r(.95,1.03),p:(k-2.5)*.08,to:this.b.h,w:.1});this._dk(.5,.16)}
  bad(){if(this._no('bad',.05))return;this.play('mu',{g:SSnd.G.bad,to:this.b.h,w:.05});this._dk(.45,.1)}
  done(){if(this._no('do',.08))return;this._pf();const t=this.t,G=SSnd.G.done,h=this.b.h;this.play('gu',{t,g:G*.8,r:1.18,D:[.09,.05],to:h,w:.1});this.play('zg',{t,g:G*.5,D:[.09,.05],to:h});this.play('qi',{t:t+.085,g:G*.9,D:[.16,.07],to:h,w:.14});this.play('zg',{t:t+.085,g:G*.5,r:1.2,D:[.1,.05],to:h});this._dk(.45,.26)}
  pass(){if(this._no('ps',.08))return;this._pf();this.play('fei',{g:SSnd.G.pass,to:this.b.h,w:.12});this._dk(.55,.22)}
  land(){if(this._no('la',.08))return;this._pf();this.play('la',{g:SSnd.G.land,to:this.b.h,w:.14});this._dk(.5,.14)}
  tap(){if(this._no('ta',.03))return;this.play('zhi',{g:SSnd.G.tap,r:this._r(.95,1.06),to:this.b.h});this._dk(.55,.05)}
  /* ---------- 半拍：80 毫秒之内什么都没有，只剩很轻很低的一下。这时候叫什么都不出声 ---------- */
  hush(){this.F=null;this.fu=false;this.fz=null;this.pr=null;this.qt=true;this.qs=performance.now();if(!this.live())return;const t=this.t,b=this.b,F=(g,v)=>{g.cancelScheduledValues(t);g.setTargetAtTime(v,t,.013)};F(b.d.gain,0);F(b.w.gain,0);F(b.h.gain,0);F(b.e.gain,0);F(this.rg.gain,0);F(this.ag.gain,0);this.still=true;this.shut=true;b.x=1;for(const v of[...this.V])v.stop(.09);this._bus();
    this.play('lub',{t:t+.2,g:SSnd.G.still,r:.7,f:420})}
  /* ---------- 炸。v 1 普通，2 最后一局 ---------- */
  boom(v){this.qt=false;this.pr=null;this.fuse(false);if(!this.live()||this._gap('bm',.15))return;const t=this.t,G=SSnd.G.boom,big=v>1,h=this.b.e,q=this.rg.gain;this._open();q.cancelScheduledValues(t);q.setTargetAtTime(1,t,.002);
    this.play('bao',{t,g:G,to:h,w:.04});if(big){this.play('bao',{t:t+.001,g:G*.5,r:.72,to:h,D:[.15,.05]});this.play('zhen',{t,g:G*.3,r:.8,to:h,D:[.15,.04]})}this._again('bao');this._wake(1.2,3)}
  /* 两串鞭炮：整段照 POPS 先算好，一颗都不会差 */
  chain(){if(this._no('ch',.3)||!this._rd('bian'))return;this.play('bian',{g:SSnd.G.chain,to:this.b.h,w:.1});this._again('bian')}
  clang(v,p){if(this._no('cl',.03))return;v=v==null?.6:this._k(v);const R=this._r;this.play('gai',{g:SSnd.G.clang*(.16+.84*Math.pow(v,1.3)),r:(1.12-.12*v)*R(.95,1.05),f:1800+10000*v,p:.8*Math.max(-1,Math.min(1,+p||0)),D:[.1+.22*v,.07],w:.14})}
  spinCap(){if(this._no('sp',.3)||!this._rd('zhuan'))return;this.play('zhuan',{g:SSnd.G.spin,w:.12})}
  paper(){if(this._no('pp',.3)||!this._rd('hong'))return;this.play('hong',{g:SSnd.G.paper,w:.08})}
  /* ---------- 赢家出来：门闩、门轴，然后大锣、大鼓、长号角一起冲出来，一小段喜庆的，全场叫好 ---------- */
  gate(){if(this._no('ga',2))return;this._wake(1.4);const t=this.t,G=SSnd.G.gate,R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+R(0,.002),g:G*g,r:r||1,w:.18},o));v.W=1;return v},hit=(d,g)=>{s(d,'zhen',g);s(d,'cha',g*.42,1,{D:[.3,.2]})},L=(d,n,g,T)=>s(d,'hl',g,Math.pow(2,n/12),{D:[T,.09],w:.25}),H=(d,n,g,T)=>s(d,'hh',g,Math.pow(2,n/12),{D:[T,.07],w:.25});
    for(const v of this.V)if(v.W)v.stop(.15);const O=1.3,b=2.1,q=.2,e=b+8*q;s(0,'men',.7,1,{t});for(let j=0;j<7;j++)s(O-.33+j*.047,'zg',.1+.07*j,1+.01*j,{p:j&1?.3:-.3});
    hit(O,1.4);s(O,'luo',.62,.86);s(O,'qi',.5);L(O,0,.34,1);L(O,7,.3,1);H(O,-7,.24,.9);H(O,0,.22,.9);if(this._rd('hao'))s(O+.05,'hao',.55);
    for(const[i,n,T]of[[0,0,.13],[1,2,.13],[2,5,.33],[4,2,.13],[5,5,.13],[6,7,.33]]){H(b+i*q,n,.4,T);H(b+i*q,n-12,.2,T)}for(const[i,n,T]of[[0,7,.3],[2,0,.3],[4,-5,.3],[6,7,.3]])L(b+i*q,n,.26,T);
    for(const[i,g]of[[0,.7],[1,.45],[2,.8],[4,.7],[5,.6],[6,.75],[7,.5],[7.5,.65]]){s(b+i*q,'gu',.55*g,1.04,{D:[.16,.08]});s(b+i*q,'zg',.4*g,1.1,{D:[.1,.05]})}for(const[i,g]of[[3,.5],[6,.42],[7,.5]])s(b+i*q,'qi',g,1,{D:[.14,.07]});
    hit(e,1.25);s(e,'luo',.5,1.05);s(e,'qi',.5);H(e,9,.36,.85);H(e,5,.28,.85);H(e,0,.24,.85);L(e,0,.3,.9);L(e,7,.24,.9);if(this._rd('hao'))s(e+.04,'hao',.6,.97,{D:[.9,.36]})}
  /* 快慢可以不一样，但是最重那一下永远在第 d 秒 */
  _on(d,r,o){return Object.assign({t:this.t+Math.max(0,d-d/r),o:Math.max(0,d-d*r),r},o)}
  /* 一朵烟花："嘭"在第 .5 秒 */
  fw(p){if(this._no('fw',.12)||!this._rd('yan'))return;this.play('yan',this._on(.5,this._r(.9,1.1),{g:SSnd.G.fw*this._r(.8,1.05),p:.75*Math.max(-1,Math.min(1,+p||0)),w:.25}))}
  /* ---------- 小动作 ---------- */
  draw(){if(!this._ok())return;if(this.dv)this.dv.stop(.03);this.dv=this.play('pai',this._on(.45,this._r(.96,1.05),{g:SSnd.G.draw,w:.14}))}
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04)});this.play('zg',{t,g:G*.3,r:1.6,D:[.03,.02]})}
  swish(){if(this._no('si',.05))return;this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 工具箱。都是一个个取样算，不靠浏览器的发声零件，每台手机出来的都一样 ---------- */
  static kit(seed,SR=48000){const{min,max,pow,exp,sin,cos,abs,sqrt,round}=Math;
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
    /* 一道爆炸波：气压一瞬间冲到顶，掉过头再回来。T 冲多久：小爆竹不到万分之一秒，所以尖；大爆竹一毫秒，所以沉 */
    nw=(d,t,T,g,o={})=>{const i0=t*SR|0,q=1/(T*SR),n=min(d[0].length-i0,(10/q+3)|0),p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1;const r=exp(-q);for(let i=0;i<n;i++){const y=(1-i*q)*e*(i?1:.6);e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一圈一圈放的气流：B 是几个频段 [赫兹, 多窄, 多大, 起伏几次到几次, 起伏多深, 音高飘多少] */
    lop=function*(d,B){for(const c of d){const n=c.length,x=new Float32Array(n);for(let i=0;i<n;i++){x[i]=rn();if((i&65535)===65535)yield}
      for(const[f,q,g,h0,h1,dp,fw]of B){const F=flt(),w=wob(h0,h1,h0>9?12:4),w2=wob(1,7,4),cm=sqrt(q/f)*7*sqrt(SR/16e3),pre=min(n,SR*max(.05,3*q/f)*4|0)&~63;F.set(f,q);let e=1;for(let j=-pre;j<n;j++){const i=j<0?j+n:j;if((j&63)===0){e=exp(dp*w(i/n))*g*cm;if(fw)F.set(f*exp(fw*w2(i/n)),q);if((j&8191)===0)yield}const y=F.bp(x[i])*e;if(j>=0)c[j]+=y}}}},
    /* 一面鼓皮：圆皮的共振不成倍数；敲在哪里（x0：0 正中，1 鼓边）决定哪几个响得多；一槌下去皮绷紧，所以先高后低。hd 鼓槌多硬。再加鼓腔和鼓槌碰皮那一下 */
    J=(m,x)=>{let y=0;for(let i=0;i<24;i++){const a=(i+.5)/24*3.14159;y+=cos(m*a-x*sin(a))}return y/24},
    ZR=[[0,2.405],[1,3.832],[2,5.136],[0,5.52],[3,6.38],[1,7.016],[4,7.588],[2,8.417],[0,8.654],[5,8.771],[3,9.761],[6,9.936],[1,10.173],[4,11.065],[2,11.62],[0,11.792],[5,12.339],[3,13.015],[1,13.324],[6,13.589]],
    skin=function*(d,t,f,x0,g,T,hd,o={}){const p=o.p||0,bd=o.b==null?1:o.b;let y=0;for(const[m,z]of ZR){if(++y%5===0)yield;const F=f*z/2.405*U(.992,1.008),a=J(m,z*x0)/abs(J(m+1,z))*(m?.85/(1+.18*m):.5)*pow(2.405/z,.38)*exp(-F*F/hd/hd);if(abs(a)>.003)mode(d,t,F,g*a,T*(m?1:.86)/(1+pow(F/260,1.3)),{gl:.3*exp(-F/260)+.05,gt:.036,a:.0013,p})}
      yield;for(let i=0;i<24;i++){const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}  // 再往上密密麻麻一片，又短又轻：这才是"皮"的声音
      yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
      burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
    /* 一个人喊一声：嗓子一下下地开合，每一下都不一样，再经过嘴巴的四个共振。A、B 嘴形从哪里变到哪里，b 音高，f 音高的走势，a 起头，r 收尾，k 多沙哑 */
    vox=function*(d,t0,T,o){const i0=t0*SR|0,n=min(d[0].length-i0,T*SR|0),F=[flt(),flt(),flt(),flt()],w=wob(3,9,4),A=o.A,B=o.B,p=o.p||0,gl=o.g*min(1,1-p),gr=o.g*min(1,1+p),K=7*SR/48e3,R=d[1];let ph=0,f=o.b,e=0,jt=0,lp=0,sb=1;
      for(let i=0;i<n;i++){const t=i/SR;if((i&4095)===4095)yield;if((i&31)===0){const x=i/n,m=min(1,max(0,(x-.2)/.45));for(let q=0;q<4;q++)F[q].set((A[q]+(B[q]-A[q])*m)*o.s,[3.3,5.5,7,7][q]);f=o.b*o.f(x)*(1+.014*w(x));e=min(1,t/o.a)*pow(min(1,(1-x)/o.r),1.4)}
        jt+=(rn()-jt)*.01;ph+=f*(1+jt*.6)/SR;if(ph>=1){ph-=1;sb=1-o.k*(rn()*.5+.5)}const z=ph<.52?sin(ph/.52*3.1416)*ph*sb:0,y=(z-lp)*K+rn()*(t<.045?.22:.07);lp=z;const v=(F[0].bp(y)+F[1].bp(y)*1.1+F[2].bp(y)*.85+F[3].bp(y)*.5)*e;d[0][i0+i]+=v*gl;if(R)R[i0+i]+=v*gr}},
    /* 把一个人放进人群里：t 几秒、r 快慢、g 多大、p 左右、f 远近（远的闷） */
    put=(d,x,t,r,g,p,f)=>{const N=d[0].length,i0=t*SR|0,n=min(N-i0,x.length/r|0),gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let y=0;for(let i=0;i<n;i++){const a=i*r,h=a|0,z=x[h]+((x[h+1]||0)-x[h])*(a-h);y+=(z-y)*f;A[i0+i]+=y*gl;B[i0+i]+=y*gr}},
    /* 铜管：嘴唇抖出来的尖齿，越用力高音越多；m 个人一起吹，起头不整齐 */
    brass=function*(T,f,m,br){const d=buf(T,2);for(let v=0;v<m;v++){const F=flt(),H=flt(),P=flt(),t0=v*U(.004,.014),w=wob(12,17,2),w2=wob(2,7,4),df=1+U(-.004,.004),p=m>1?(v/(m-1)*1.1-.55):0,n=d[0].length,i0=t0*SR|0;let ph=U(0,1),e=0,st=0;H.set(1050,1.1);
        for(let i=0;i+i0<n;i++){if((i&4095)===4095)yield;if((i&31)===0){const t=i/SR,x=i/n;e=min(1,t/.045)*(.82+.18*exp(-t/.12)+.1*min(1,t/1.2))*min(1,(T-t0-t)/.25);const c=f*(1.6+br*pow(e,1.6)*(1+.5*exp(-t/.09)));F.set(c,.7);P.set(c*1.6,.6);st=f*df*(1-.045*exp(-t/.022)+.0035*w(x)*min(1,t/.6)+.002*w2(x))/SR}
          ph+=st;if(ph>=1)ph-=1;let y=2*ph-1;if(ph<st){const a=ph/st;y-=a+a-a*a-1}else if(ph>1-st){const a=(ph-1)/st;y-=a*a+a+a+1}y=P.lp(F.lp(y+rn()*.05));y=(y+H.bp(y)*.9)*e;d[0][i0+i]+=y*min(1,1-p);d[1][i0+i]+=y*min(1,1+p)}yield}
      return d},
    norm=(d,p=.95)=>{let m=0;for(const c of d)for(let i=0;i<c.length;i++){const v=c[i]<0?-c[i]:c[i];if(v>m)m=v}m=p/(m||1);for(const c of d)for(let i=0;i<c.length;i++)c[i]*=m;return d},
    fade=(d,sec)=>{const n=sec*SR|0;for(const c of d)for(let i=0;i<n;i++)c[c.length-1-i]*=i/n;return d},
    end=(d,sec)=>norm(fade(d,sec)),
    /* 并排的几个版本：每个都弄成一样大，尾巴各自收干净 */
    cut=(d,[N,L],fd=.012)=>{for(let s=0;s<N;s++){const a=round(s*L*SR),b=min(d[0].length,round((s+1)*L*SR)),f=fd*SR|0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++)m=max(m,abs(c[i]));for(const c of d)for(let i=a;i<b;i++)c[i]*=.95/m*min(1,(b-1-i)/f)}return d};
    return{SR,rn,U,buf,seg,wob,flt,mode,ms,burst,nw,lop,skin,vox,put,brass,norm,end,cut}}
  /* 先请十个人各喊一次，嗓子、快慢、喊的字都不一样；叫好的人群拿他们再叠出来 */
  static VW={a:[830,1290,2650,3500],o:[540,930,2500,3350],e:[600,1780,2600,3500],i:[390,2080,2900,3600]};
  static*mob(k){if(SSnd.VO)return SSnd.VO;const V=SSnd.VW,o=[];for(const[i,w]of['aa','ao','oa','ei','aa','ao','oo','ea','ao','oa'].entries()){const fe=i%5===4,T=k.U(1.5,2.3),d=k.buf(T);
      yield*k.vox(d,0,T,{b:fe?k.U(235,290):k.U(150,225),A:V[w[0]],B:V[w[1]],s:fe?1.14:k.U(.93,1.04),f:k.seg([[0,.8],[.1,1.15],[.35,k.U(1.2,1.5)],[.7,k.U(1,1.25)],[1,.72]]),a:k.U(.03,.07),r:.5,k:k.U(.35,.75),g:1});o.push(k.norm(d)[0]);yield}return SSnd.VO=o}
  /* ---------- 每一样东西的声音怎么算。yield 是让画面喘口气：每次只算几毫秒 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh}=Math;return{
    /* 院子的回音：大门、两边的墙、对面的墙、邻居的房子一道一道弹回来；没有屋顶，所以糊的部分很少，很快就散 */
    *ir(k){const sr=k.SR,T=1.5,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*2400/sr),p=1-exp(-6.28*260/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*5.4)+a*.8*exp(-t*4.4)+(x-b)*.35*exp(-t*13))*(1-exp(-t/.05))*.5;if((i&16383)===0)yield}
        for(const[t,g,f]of h?[[.0125,.8,1],[.0205,.62,.8],[.041,.6,.6],[.063,.36,.5],[.094,.56,.4],[.151,.3,.3],[.212,.34,.24],[.334,.14,.18]]:[[.0105,.82,1],[.0235,.6,.8],[.036,.62,.6],[.071,.34,.5],[.0905,.56,.4],[.139,.3,.3],[.205,.34,.24],[.318,.14,.18]]){const i0=t*sr|0,m=sr*.0011/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2.2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.3|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 院子里很轻的风，一阵一阵；树叶碰几下 */
    *amb(k){const d=k.buf(7,2);yield*k.lop(d,[[95,.7,.9,1,6,.8,.2],[210,.7,.7,1,7,.9,.25],[460,.8,.42,1,8,1,.3],[1050,.9,.16,1,9,1.1,.3],[2900,.8,.05,2,14,1.2,.2]]);return k.norm(d)},
    /* 很远的地方：隔几条街有人放鞭炮、烟花；灯笼的绳子吱一声。一圈二十一秒 */
    *yuan(k){const d=k.buf(21,2),U=k.U;for(const[t0,T,p,g]of[[2.1,1.9,-.6,.5],[12.4,2.6,.5,.42]]){let t=t0;while(t<t0+T){const x=(t-t0)/T,a=g*U(.25,1)*min(1,x*6)*min(1,(1-x)*5+.2);k.burst(d,t,U(.02,.045),U(500,1300),420,.7,a,{a:.001,p});k.burst(d,t+.06,.3,600,300,.6,a*.16,{a:.03,p:-p*.3});t+=U(.012,.07)}yield}
      for(const[t,p,g]of[[.7,.7,.7],[5.6,-.3,.9],[7.9,.35,.55],[10.6,-.75,.6],[16.3,.1,1],[18.6,.6,.5]]){for(const[u,a]of[[0,1],[.21,.4],[.47,.26]]){k.mode(d,t+u,U(58,72),a*g*.42,.5,{gl:.3,gt:.04,a:.018,p});k.burst(d,t+u,.4,210,100,.6,a*g*.45,{k:'l',a:.016,p})}for(let i=0;i<26;i++){const x=U(0,1);k.burst(d,t+.12+x*1.1,U(.006,.02),U(900,2600),900,1,g*.16*U(.2,1)*(1-x),{p:p+U(-.2,.2)})}yield}
      for(const[t,p,f]of[[4.3,.5,720],[9.4,-.45,610],[14.9,.4,840],[20,-.5,690]]){let u=0,i=0;while(u<.42){const g=.17*sin(3.14*(u/.42)**.7);for(const[x,a]of[[1,1],[1.62,.6],[2.71,.35]])k.mode(d,t+u,f*x*(1+.12*u/.42)*U(.98,1.02),g*a,U(.02,.034),{a:.0015,p});u+=U(.013,.022)+(++i<4?.012:0)}yield}return k.end(d,.3)},
    /* 引线的气流：几股细细的风，各自忽强忽弱，抖得很快 */
    *si(k){const d=k.buf(4.7);yield*k.lop(d,[[1700,1.4,.22,60,190,.55,.2],[3500,1.2,.5,50,170,.5,.16],[5900,1.1,.95,70,220,.42,.12],[9300,1,.6,3,16,.6,.1]]);const w=k.wob(2,14,5),c=d[0],n=c.length;for(let i=0,e=1;i<n;i++){if((i&63)===0)e=exp(.5*w(i/n));c[i]*=e}return k.norm(d)},
    /* 引线的噼啪：火药一粒一粒地爆，大部分很小，偶尔一颗大的，偶尔"嗤"地喷一口 */
    *po(k){const D=6.1,d=k.buf(D,2),U=k.U,gr=(t,g,p)=>{const f=U(2400,8200);k.nw(d,t,U(.00003,.00008),g,{p});k.burst(d,t,U(.0012,.005),f,f*.75,1,g*.7,{a:.0001,p})};let t=.004,n=0;while(t<D-.03){gr(t,min(1,.07*pow(U(.002,1),-.55)),U(-.4,.4));t+=-Math.log(U(.002,1))/78;if(++n%30===0)yield}
      for(let i=0;i<8;i++){const u=.2+i*(D-.6)/8+U(0,.4),p=U(-.3,.3),g=U(.12,.3),T=U(.05,.13);k.burst(d,u,T,U(2600,3600),U(5200,7600),.9,g,{a:U(.004,.02),p});for(let j=0;j<7;j++)gr(u+U(0,T),g*U(.6,2),p);yield}return k.norm(d)},
    /* 爆竹里面闷着烧：空筒子里的隆隆声，加很多闷闷的小爆 */
    *long(k){const D=4.3,d=k.buf(D),U=k.U;yield*k.lop(d,[[72,1.4,1,30,110,.5,.1],[116,5,.9,40,120,.7,.05],[232,6,.8,40,130,.7,.05],[348,6,.3,40,140,.7,.05],[560,2,.12,50,160,.7,.1]]);k.norm(d,.55);for(let t=.01;t<D-.12;t+=-Math.log(U(.01,1))/15){const g=.34*pow(U(.1,1),1.6),f=U(150,330);k.mode(d,t,f,g,U(.03,.06),{gl:.5,gt:.012,a:.002});k.burst(d,t,.03,f*1.6,f,.9,g*.7,{a:.002})}return k.norm(d)},
    /* 大鼓：三槌，落点都不一样 */
    *gu(k){const L=SSnd.SL.gu,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){yield*k.skin(d,s*L[1],[76,75,77][s],[.16,.24,.1][s],1,1.2,[680,760,620][s]);yield}return k.cut(d,L,.1)},
    /* 小鼓：紧一点，滚起来的时候听得清楚一颗颗 */
    *zg(k){const L=SSnd.SL.zg,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){yield*k.skin(d,s*L[1],[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]);yield}return k.cut(d,L,.04)},
    /* 一排七面鼓一起擂下去：每个人差几毫秒 */
    *zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
      const n=.6*k.SR|0;let ph=0;for(let i=0;i<n;i++){const t=i/k.SR;ph+=6.28318*(44+62*exp(-t/.04))/k.SR;const y=tanh(sin(ph)*2.4)*exp(-t/.12)*min(1,t/.002)*.36;d[0][i]+=y;d[1][i]+=y}return k.end(d,.2)},
    /* 鼓边：槌子敲在木头上 */
    *ke(k){const L=SSnd.SL.ke,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){const r=k.U(.92,1.08);k.ms(d,s*L[1],r,.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,s*L[1],.007,3000,2000,.9,.6,{a:.0002})}return k.cut(d,L)},
    /* "锵"：小锣敲下去音往上翘，铙钹一合 */
    *qi(k){const L=SSnd.SL.qi,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t0=s*L[1];for(const[f,g,T]of[[533,.5,.5],[812,.42,.46],[1190,.6,.5],[1640,.5,.42],[2230,.46,.36],[3010,.34,.3]])k.mode(d,t0,f*U(.985,1.015),g*.8,T,{gl:-.09,gt:.06,a:.0006,p:U(-.15,.15)});yield;
        for(let i=0;i<44;i++){k.mode(d,t0,1500*pow(6.2,U(0,1)),U(.04,.17),U(.16,.5),{a:U(.0003,.003),p:U(-.4,.4),c:i&1});if(i%6===5)yield}k.burst(d,t0,.32,6200,4800,.5,.3,{k:'h'});k.burst(d,t0,.02,3000,1900,.7,.8,{a:.0002});yield}return k.cut(d,L,.06)},
    /* 大锣：一槌下去先是闷的，几十毫秒之后整面锣才"哗"地亮起来 */
    *luo(k){const d=k.buf(3.2,2),U=k.U;for(let i=0;i<16;i++){const f=92*pow(1.17,i)*U(.985,1.015),g=.52*U(.65,1.1)*(i<2?.6:1),T=3.8-.11*i,p=U(-.35,.35);k.mode(d,0,f,g,T,{gl:.035,gt:.25,a:.002,p});k.mode(d,0,f*U(1.006,1.012),g*.5,T*.95,{gl:.035,gt:.25,a:.002,p:-p,c:1});yield}
      for(let i=0;i<64;i++){const x=U(0,1),f=1000*pow(8,x);k.mode(d,0,f,U(.06,.19)*(1-.4*x),U(2.2,4)*(1-.42*x),{a:U(.015,.05)+.07*x,p:U(-.8,.8),c:i&1,gl:.012,gt:.3});if(i%4===3)yield}k.burst(d,0,1.5,3400,2300,.5,.16,{a:.08});yield;k.burst(d,0,.06,800,420,.7,.7,{a:.001});k.burst(d,0,.012,2800,1800,.8,.35,{a:.0003});return k.end(d,.6)},
    /* 铙钹 */
    *cha(k){const d=k.buf(1.1,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return k.end(d,.1)},
    /* 心跳的一下：闷，但是 150 到 600 之间有东西，手机的小喇叭才放得出来 */
    *lub(k){const d=k.buf(.36);k.mode(d,0,58,.78,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.62,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,1,.13,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,1.25,.11,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,1.05,.08,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.8,{a:.004});return k.end(d,.03)},
    /* 火柴：先"嚓"地划过去，火药头"呼"地着了，凑到引线上，"嗤——"接住 */
    *huo(k){const d=k.buf(1.7,2),U=k.U;k.burst(d,0,.2,3600,5200,.7,.8,{a:.012,p:-.1});for(let i=0;i<80;i++){const x=pow(U(0,1),.8);k.burst(d,.17*x,U(.002,.008),U(1900,6800),2600,1.2,(.4+.8*x)*U(.3,1),{a:.0002,p:x*.3-.2});if(i%27===26)yield}for(const f of[880,1370,2150])k.mode(d,.002,f,.1,.05);
      k.burst(d,.16,.36,460,1700,.6,1,{a:.045});k.burst(d,.16,.2,260,140,.8,.8,{a:.02});yield;k.burst(d,.165,.34,5200,3000,.7,.5,{a:.03});for(let i=0;i<30;i++)k.burst(d,.18+U(0,.35),U(.002,.006),U(2200,6000),2500,1.2,U(.1,.35),{a:.0002,p:U(-.2,.2)});yield;
      const t=.62;k.nw(d,t,.00009,.9);k.burst(d,t,.05,1400,3000,.7,.8,{a:.001});k.burst(d,t,.4,3300,5600,.7,.75,{a:.004});k.burst(d,t,2.2,4300,6200,.7,.5,{a:.03});yield;k.burst(d,t,1.2,7800,9000,.8,.35,{a:.01});for(let i=0;i<70;i++){const x=pow(U(0,1),1.5);k.burst(d,t+x*.95,U(.0015,.006),U(2400,8000),3500,1,(1-.75*x)*pow(U(.1,1),2)*1.1,{a:.0001,p:U(-.35,.35)});if(i%24===23)yield}return k.end(d,.5)},
    /* 火花钻进去：嘶声往里一吸，"噗"，然后在空筒子里闷着烧起来 */
    *zuan(k){const d=k.buf(1.5,2),U=k.U,t=.165;k.burst(d,0,.018,5600,950,1.1,.9,{a:.155});k.burst(d,.03,.015,2600,500,1.4,.7,{a:.13});yield;k.mode(d,t,82,.9,.3,{gl:.7,gt:.03,a:.003});k.ms(d,t,1,0,1,[[116,.6,.4],[172,.8,.2],[232,.8,.34],[348,.6,.26],[470,.34,.16]],{gl:.12,gt:.02,a:.003});k.burst(d,t,.15,620,200,.6,1.3,{a:.004});k.burst(d,t,.03,1500,700,.8,.5,{a:.002});yield;
      for(const[f,g]of[[116,.9],[232,.7],[348,.4]])k.burst(d,t+.1,.7,f,f*1.04,5,g*.6,{a:.3});yield;for(let i=0;i<22;i++){const u=t+.15+U(0,1)**1.3*.95,f=U(180,460);k.mode(d,u,f,U(.08,.3),.045,{gl:.5,gt:.012,a:.002,p:U(-.2,.2)});k.burst(d,u,.025,f*1.7,f,.9,U(.05,.2),{a:.002})}return k.end(d,.4)},
    /* 手掌拍在厚纸筒上：皮肉"啪"一下，厚纸壳空空地响，里面的空气顶一下 */
    *pa(k){const L=SSnd.SL.pa,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],f=U(232,246);for(const[x,g,T]of[[1,.8,.17],[1.46,1,.16],[2.07,1.05,.13],[2.78,.85,.1],[3.6,.6,.07],[4.7,.38,.05]])k.mode(d,t,f*x*U(.98,1.02),g*U(.75,1.1)*.6,T*U(.85,1.1),{gl:.1,gt:.01,a:.0006});k.mode(d,t,126,.42,.1,{gl:.4,gt:.012,a:.001});k.burst(d,t,.016,2400,1200,.6,1.6,{a:.0003});k.burst(d,t,.006,4300,3000,.7,.8,{a:.0002});k.burst(d,t,.04,680,420,.8,.5,{a:.0006})}return k.cut(d,L,.03)},
    /* 大爆竹在石板上转一格：纸筒底磨石头，沙沙的一颗颗，底下有重量 */
    *ca(k){const L=SSnd.SL.ca,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],T=U(.17,.21);k.burst(d,t,T,1900,1050,.6,.72,{a:.006});k.burst(d,t,T*.8,3800,2300,.8,.5,{a:.004});k.burst(d,t,T*.8,250,180,1.1,.5,{a:.003});for(const f of[168,262,371])k.mode(d,t,f*U(.95,1.05),.22,.09,{a:.0015});
        for(let i=0;i<34;i++){const x=U(0,1);k.burst(d,t+x*T*.9,U(.002,.007),U(800,4200),1100,1.1,U(.15,.75)*pow(1-x,.8)*min(1,.4+x*9),{a:.0003})}yield}return k.cut(d,L,.05)},
    /* 按住：纸筒和绳子一格一格地绷紧，越来越密、越来越高，里面的气也被压得尖起来；一秒半到顶，撑在那里抖 */
    *ya(k){const d=k.buf(2.5,2),U=k.U;k.mode(d,0,176,.6,.09,{gl:.4,gt:.012,a:.001});k.mode(d,0,415,.6,.07,{gl:.2,gt:.01,a:.0008});k.burst(d,0,.05,900,480,.7,1.1,{a:.0008});k.burst(d,0,.02,2300,1400,.7,.7,{a:.0005});let t=.03,n=0;while(t<2.3){const x=min(1,t/1.5),u=1+.75*x,g=(.24+.76*pow(x,1.2))*U(.5,1.1)*(t>1.5?.8:1),p=U(-.25,.25);k.ms(d,t,u,.04,g*.8,[[236,.7,.05],[402,.8,.044],[668,.62,.034],[1090,.4,.024],[1760,.2,.014]],{a:.0007,p});k.burst(d,t,.012,1500*u,900*u,1,g*.85,{a:.0004,p});t+=1/(9+42*pow(x,1.4))*U(.7,1.35);if(++n%7===0)yield}
      k.burst(d,.02,.75,240,950,2.2,.32,{a:1.5});yield;k.burst(d,.02,.7,900,3200,1.6,.2,{a:1.5});yield;k.burst(d,.02,.7,90,150,1.6,.3,{a:1.4});return k.end(d,.5)},
    /* 放手：一口气泄掉 */
    *xie(k){const d=k.buf(.5,2);k.burst(d,0,.26,3200,800,.7,.8,{a:.004});k.burst(d,0,.16,900,280,.7,.8,{a:.003});k.mode(d,0,150,.5,.12,{gl:.5,gt:.02,a:.002});return k.end(d,.08)},
    /* 衣袖带风，布抖几下 */
    *fe(k){const L=SSnd.SL.fe,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.burst(d,t,.2,480,1500,.9,.8,{a:.03,p:-.2});k.burst(d,t+.01,.17,1300,3000,.8,.5,{a:.035,p:.25});for(let i=0;i<7;i++)k.burst(d,t+.02+i*.03*U(.8,1.2),.016,U(600,1100),500,1,.42*(1-i*.11),{a:.002,p:U(-.3,.3)});yield}return k.cut(d,L,.05)},
    /* 手指按灭火星：指头碰到纸，"嗤"一小口气 */
    *zi(k){const L=SSnd.SL.zi,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.ms(d,t,1,.05,1,[[288,.42,.045],[455,.42,.036],[760,.28,.024]],{gl:.2,gt:.008,a:.0007});k.burst(d,t,.01,1400,800,.8,.6,{a:.0004});k.burst(d,t+.003,U(.17,.22),5400,3100,.8,1.25,{a:.003});k.burst(d,t+.003,.09,8400,6000,.9,.6,{a:.002});k.burst(d,t+.008,.11,1900,1000,.8,.4,{a:.006});for(let i=0;i<9;i++)k.burst(d,t+.004+U(0,.1),.002,U(3e3,7e3),3500,1.2,U(.2,.7),{a:.0001})}return k.cut(d,L,.05)},
    /* 金币：两枚沉甸甸的币一碰。圆板的几个响声不成倍数，每个又分成很近的两个，所以会闪；底下有肉肉的一下，才有重量 */
    *jb(k){const L=SSnd.SL.jb,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],f=1568*[1,9/8,5/4,3/2,5/3,2][s];
        for(const[u,G]of[[0,1],[U(.006,.009),.42],[U(.016,.021),.34],[U(.031,.039),.24],[U(.052,.062),.12]]){for(const[x,g,T]of[[1,.62,.34],[1.0065,.34,.3],[1.73,.34,.2],[2.33,.58,.25],[2.342,.3,.22],[3.91,.3,.13],[4.11,.42,.15],[6.3,.28,.09],[6.72,.2,.08],[8.9,.14,.05]])k.mode(d,t+u,f*x,g*G*.62,T*U(.9,1.06),{a:.0002,c:x>2});
          for(const[x,g,T]of[[1.19,.1,.16],[2.06,.24,.13],[2.77,.4,.15],[4.65,.3,.1],[4.89,.34,.11],[7.5,.2,.06]])k.mode(d,t+u,f*x*U(.99,1.01),g*G*.6,T*U(.85,1.1),{a:.0002,c:x>3});k.burst(d,t+u,.006,7000,4600,.7,.95*G,{a:.00008});k.burst(d,t+u,.01,2900,1700,.8,.6*G,{a:.0002})}
        for(const[x,g,T]of[[386,.85,.06],[611,.8,.05],[930,.5,.034]])k.mode(d,t,x*U(.98,1.02),g,T,{gl:.12,gt:.006,a:.0004});k.burst(d,t,.022,820,480,.8,.7,{a:.0004});yield}return k.cut(d,L,.12)},
    /* 点错：闷闷的一块木头 */
    *mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return k.end(d,.05)},
    /* 爆竹飞出去：大家伙推开空气，后面拖着火花 */
    *fei(k){const d=k.buf(.62,2);k.burst(d,0,.32,240,1000,.8,1.1,{a:.06});k.burst(d,0,.26,620,2300,.8,.75,{a:.055,p:.15});yield;k.burst(d,0,.3,3200,6500,.8,.3,{a:.05,p:-.2});k.burst(d,0,.24,130,90,.9,.7,{a:.04});for(let i=0;i<14;i++)k.burst(d,.02+k.U(0,.34),.003,k.U(2500,7000),3e3,1.1,k.U(.08,.3),{a:.0002,p:k.U(-.5,.5)});return k.end(d,.12)},
    /* 落下来站稳：石板"咚"，厚纸筒跟着响，上下的金盖轻轻震几下 */
    *la(k){const d=k.buf(1.1,2),U=k.U,SR=k.SR;for(const[t,g]of[[0,1],[.128,.2],[.205,.1]]){k.ms(d,t,1,.02,g,[[58,.8,.3],[86,.8,.26],[131,.9,.22],[188,1,.18],[262,1.15,.16],[381,1.15,.14],[548,.95,.11],[790,.6,.075],[1120,.3,.05]],{gl:.35,gt:.014,a:.0008});k.burst(d,t,.09,950,360,.6,1.6*g,{a:.0006});k.burst(d,t,.014,2200,1200,.7,.9*g,{a:.0003})}yield;
      const n=.4*SR|0;let ph=0;for(let i=0;i<n;i++){const t=i/SR;ph+=6.28318*(44+60*exp(-t/.03))/SR;const y=tanh(sin(ph)*2)*exp(-t/.08)*min(1,t/.002)*.6;d[0][i]+=y;d[1][i]+=y}
      for(const c of d)for(let i=0;i<c.length;i++)c[i]=tanh(c[i]*.42)*1.6;yield;for(const[t,g]of[[.004,1],[.041,.62],[.074,.45],[.101,.32],[.13,.34]])for(const[f,a,T]of[[742,.8,.2],[1163,.9,.18],[1702,.7,.15],[2440,.5,.12],[3390,.3,.08]])k.mode(d,t,f*U(.985,1.015),a*g*.09,T,{a:.0006,p:U(-.4,.4)});for(let i=0;i<16;i++)k.burst(d,.006+U(0,.13),U(.006,.016),U(1500,3800),1500,1,U(.05,.16),{p:U(-.4,.4)});return k.end(d,.15)},
    /* 指头轻轻搭上去 */
    *zhi(k){const L=SSnd.SL.zhi,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){const t=s*L[1],r=k.U(.94,1.06);k.ms(d,t,r,0,1,[[318,1,.045],[505,.8,.034],[840,.45,.022]],{gl:.15,gt:.008,a:.0008});k.burst(d,t,.008,1600,900,.8,.7,{a:.0005})}return k.cut(d,L,.02)},
    /* 大爆竹。先算干的那一下：冲击波（直接到的、地上弹的、门板弹的）→ 院子里几百道乱弹的 → 150 到 900 之间一拳 → 火；压到满。
       再加门和墙弹回来的两下，加肚子感觉得到的最低那一层 */
    *bao(k){const d=k.buf(1.5,2),U=k.U,SR=k.SR,e=k.buf(.36,2),n=e[0].length;for(const[t,T,g]of[[0,.0004,2.4],[.0009,.00026,1.3],[.0017,.0006,1.7],[.0034,.0008,1.4],[.0058,.0011,1.1]])k.nw(e,t,T,g,{p:U(-.2,.2)});k.burst(e,0,.018,5200,2200,.5,1.7,{a:.00008});yield;
      for(let i=0;i<200;i++){const t=.001+.13*pow(U(0,1),1.3);k.nw(e,t,(.0002+.0009*pow(t/.1,.6))*U(.6,1.5),(i&1?1:-1)*1.2*exp(-t/.045)*U(.35,1.1),{p:U(-.7,.7)});if(i%30===29)yield}
      for(const[f,g,T]of[[156,.7,.2],[211,1,.19],[281,1.15,.18],[372,1.25,.165],[494,1.2,.145],[650,1.05,.12],[858,.8,.095],[1130,.45,.07],[1560,.25,.05]])k.mode(e,0,f*U(.97,1.03),g*.85,T,{gl:.55,gt:.011,a:.0006,p:U(-.2,.2)});yield;k.burst(e,0,.2,1000,340,.5,2.5,{a:.0006});yield;k.burst(e,0,.08,2900,1100,.5,1.7,{a:.0003});yield;
      for(const c of e)for(let i=0;i<n;i++)c[i]=tanh(c[i]*1.5)*min(1,(n-i)/(.17*SR));yield;for(let h=0;h<2;h++){const a=e[h],b=e[1-h],c=d[h];for(let i=0;i<n;i++)c[i]+=a[i];yield;
        for(const[t,g,f]of[[.0885+.003*h,.43,.3],[.0965-.002*h,.2,.24],[.2+.006*h,.28,.18],[.212-.004*h,.12,.15]]){const i0=t*SR|0;let y=0,z=0;for(let i=0;i<n;i++){y+=((a[i]*.7+b[i]*.3)-y)*f;z+=(y-z)*f;c[i0+i]+=z*g*1.35}yield}}
      let ph=0;const S=new Float32Array(.7*SR|0);for(let i=0;i<S.length;i++){const t=i/SR;ph+=6.28318*(39+70*exp(-t/.036))/SR;S[i]=tanh(sin(ph)*1.8)*exp(-t/.09)*(1-exp(-t/.012))*.72}yield;for(const c of d){let y=0,z=0;for(let i=0;i<c.length;i++){y+=(tanh((c[i]+(S[i]||0))*1.25)-y)*.72;z+=(y-z)*.72;c[i]=z}yield}k.burst(d,.05,1.1,150,70,.6,.07,{a:.1});return k.end(d,.4)},
    /* 两串鞭炮。每一颗：一道不到千分之一秒的冲击波，加地上弹的（烧得越高离地越远，隔得越久）、背后大门弹的，火药和纸壳的身子，闷的一下；小声的在远处，尖的部分被空气吃掉。
       左右两串各自算，再各自撞对面的墙、院墙、邻居的房子弹回来。最后两下是二踢脚 */
    *bian(k){const D=4.2,d=k.buf(D,2),U=k.U,SR=k.SR,N=d[0].length;for(const sd of[0,1]){const m=k.buf(D);let n=0;
        for(const[t,q,a,h]of POPS){if(q!==sd)continue;const big=a>1.2,s=a*U(.84,1.18),A=pow(a,1.7)*(big?1:2.2),far=big?0:max(0,min(1,(.58-a)/.26)),T=big?.0003*a:.00005*pow(s/.6,1.3)*U(.7,1.5)+.00005*far,g1=(.0007+.0034*h)*U(.92,1.08),g2=U(.0012,.0021);
          k.nw(m,t,T,A*1.35);k.nw(m,t+g1,T*1.25,A*U(.6,.9));k.nw(m,t+g2,T*1.15,A*U(.5,.8));k.nw(m,t+g1+g2,T*1.5,A*.45);for(let j=0;j<5;j++){const u=.0004+.005*pow(U(0,1),1.5);k.nw(m,t+u,T*U(1,1.8),(j&1?-.6:.6)*A*exp(-u/.0025))}
          const f=U(2600,5200)/pow(s,.35),b=U(900,1900)/pow(s,.5);k.burst(m,t,(.0045+.004*s)*(big?2:1),f,f*.6,.5,A*.85*(1-.75*far),{a:.00006});k.burst(m,t+.0002,(.011+.013*s)*(1+.6*far)*(big?2.6:1),b,b*.5,.6,A*.34,{a:.0003});k.mode(m,t,220*pow(3.2,U(0,1))/pow(s,.5),A*.13,U(.02,.04)*(big?2.6:1),{gl:.5,gt:.008,a:.0006});
          if(!big&&U(0,1)<.26)k.nw(m,t+U(.003,.009),T*.7,A*U(.25,.55));
          if(big){for(let i=0;i<40;i++){const u=.001+.06*pow(U(0,1),1.4);k.nw(m,t+u,U(.0002,.0008),(i&1?1:-1)*A*.5*exp(-u/.02))}for(const[f,g,T]of[[84,.5,.2],[148,.5,.16],[236,.55,.13],[410,.5,.1],[690,.36,.07]])k.mode(m,t,f,g*A*.6,T,{gl:.6,gt:.015,a:.0008})}if(++n%6===0)yield}
        const x=m[0],Q=d[sd],P=d[1-sd];for(let i=0;i<N;i++){x[i]=tanh(x[i]);if((i&32767)===32767)yield}let y=0;for(let i=0;i<N;i++){Q[i]+=x[i];if(i>16){y+=(x[i-16]-y)*.45;P[i]+=y*.32}if((i&32767)===32767)yield}
        for(const[t,g,p,f]of[[.0195,.18,.09,.4],[.037,.09,.2,.32],[.0615,.13,.07,.26],[.0925,.15,.16,.22],[.13,.06,.09,.19],[.2045,.09,.08,.15],[.316,.04,.05,.12]]){const D0=t*SR|0,D1=D0+(.0013*SR|0);let y=0,z=0;for(let i=D1;i<N;i++){y+=(x[i-D0]-.5*x[i-D1]-y)*f;z+=(y-z)*(f+.3);Q[i]+=z*g*2;P[i]+=z*p*2;if((i&32767)===32767)yield}}}
      return k.end(d,.5)},
    /* 金盖子掉在石板上：厚厚一片铜，短、沉、带一点亮 */
    *gai(k){const L=SSnd.SL.gai,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],f=U(312,338);for(const[x,g,T]of[[1,.8,.5],[1.52,.95,.46],[2.24,1,.4],[2.91,.8,.33],[3.86,.62,.26],[5.12,.42,.19],[6.75,.26,.13],[8.9,.14,.08]]){const y=x*U(.985,1.015),a=g*U(.55,1.1)*.5;k.mode(d,t,f*y,a,T,{a:.0003});k.mode(d,t,f*y*U(1.004,1.011),a*.55,T*.9,{a:.0003,c:1})}k.burst(d,t,.012,2800,1500,.7,1,{a:.0002});k.burst(d,t,.05,430,260,.8,.8,{a:.0005});k.mode(d,t,148,.7,.07,{gl:.4,gt:.01,a:.0008});yield}return k.cut(d,L,.1)},
    /* 金盖子在地上打转：边一下一下碰石板，越碰越快、越来越低，最后一下停住 */
    *zhuan(k){const E=1.5,d=k.buf(1.9,2),U=k.U;let t=0,n=0,ph=0;while(t<E){const x=t/E,g=(.95-.5*x)*U(.7,1.05),f=(1-.34*x)*330,p=.4*cos(ph),T=.32*(1-.75*x);ph+=2.4;for(const[y,a]of[[1,.8],[1.52,.9],[2.24,.85],[2.91,.55],[3.86,.36],[5.12,.2]])k.mode(d,t,f*y*U(.99,1.01),a*g*.42,T/(1+.12*y),{a:.0008,p});k.burst(d,t,.012,2300-900*x,1100,.8,g*.5,{a:.0004,p});k.burst(d,t,.03,420,280,.9,g*.4,{a:.001,p});t+=1/min(44,8.5*pow(1.02-x,-.62));if(++n%4===0)yield}
      k.ms(d,E+.01,1,0,.4,[[165,.9,.1],[262,1,.1],[398,.9,.08],[610,.7,.07],[980,.4,.05]],{a:.0008});k.burst(d,E+.01,.02,1700,900,.7,.45,{a:.0004});return k.end(d,.1)},
    /* 满天红纸落下来：几百片薄纸，沙、沙、沙 */
    *hong(k){const D=3.3,d=k.buf(D,2),U=k.U;let t=.02,n=0;while(t<2.75){const x=t/2.75,w=U(.09,.17),p=U(-.75,.75),g=pow(1-x,.7)*min(1,.4+x*5)*U(.55,1);for(let i=0;i<26;i++){const u=(U(0,1)+U(0,1)+U(0,1))/3,f=U(1900,6600);k.burst(d,t+u*w*2,U(.012,.05),f,f*U(.65,1.15),.9,g*.3*pow(U(.2,1),1.5),{a:U(.004,.012),p:max(-.95,min(.95,p+U(-.35,.35)))})}t+=w*U(.8,1.5);if(++n%2===0)yield}
      for(let i=0;i<70;i++){const x=U(0,1),f=U(2200,7000);k.burst(d,x*2.9,U(.004,.012),f,f*.8,1.1,.4*pow(U(.1,1),2)*pow(1-x,.6),{a:.0008,p:U(-.95,.95)})}return k.end(d,.5)},
    /* 绳子一紧，挂上去的鞭炮碰几下 */
    *sheng(k){const d=k.buf(.8,2),U=k.U;let t=0,n=0;while(t<.3){const x=t/.3,g=.3+.7*x;k.ms(d,t,1+.3*x,.04,g*.5,[[410,.8,.04],[690,.8,.034],[1130,.5,.024],[1900,.24,.014]],{a:.0009});k.burst(d,t,.012,1500,900,1.1,g*.5,{a:.0005});t+=U(.013,.026)*(1-.4*x);if(++n%8===0)yield}k.mode(d,.3,196,.8,.1,{gl:.3,gt:.02,a:.001});k.burst(d,.3,.03,700,400,.8,.8,{a:.0008});
      for(let i=0;i<26;i++){const u=.3+pow(U(0,1),1.3)*.36,f=U(1500,3900);k.mode(d,u,f,U(.05,.2),.012,{p:U(-.7,.7)});k.burst(d,u,.006,f*1.4,f,1.1,U(.1,.34),{a:.0003,p:U(-.7,.7)})}return k.end(d,.08)},
    /* 两扇大门：门闩"咔"，然后木头和铁轴低低地吼，越来越响 */
    *men(k){const d=k.buf(1.75,2),U=k.U;for(const[t,g]of[[0,1],[.058,.42],[.1,.26]]){k.ms(d,t,1,.02,g*.5,[[164,.8,.1],[243,.9,.09],[421,1,.075],[780,.8,.09],[1240,.6,.07],[2080,.4,.05],[3350,.2,.03]],{a:.0004});k.burst(d,t,.012,2600,1500,.7,g*.9,{a:.0002});k.burst(d,t,.05,440,260,.8,g*.7,{a:.0006})}yield;
      for(const sd of[-1,1]){let t=.34+U(0,.02),n=0;while(t<1.36){const x=(t-.34)/1.02,g=(.1+.9*pow(x,1.5))*U(.6,1.1)*(x>.9?.45:1),u=(1+.22*x)*(sd>0?1.07:1);k.ms(d,t,u,.05,g*.34,[[84,.7,.1],[136,1,.09],[209,1,.075],[327,.85,.06],[489,.6,.045],[735,.36,.03],[1190,.15,.02]],{a:.0018,p:sd*.45});k.burst(d,t,.02,620*u,420,1,g*.3,{a:.0015,p:sd*.45});t+=1/(23+36*x)*U(.75,1.3);if(++n%6===0)yield}}
      k.burst(d,.33,.1,70,120,1,.7,{a:.9});for(const[t,T,f]of[[.62,.2,690],[.98,.3,830]]){k.burst(d,t,.05,f,f*1.12,16,.2,{a:T});k.burst(d,t,.05,f*2.31,f*2.6,18,.09,{a:T})}return k.end(d,.2)},
    /* 一朵烟花："咻"地窜上去，"嘭"，噼里啪啦散开 */
    *yan(k){const L=SSnd.SL.yan,d=k.buf(L[0]*L[1],2),U=k.U,SR=k.SR;for(let s=0;s<L[0];s++){const t0=s*L[1],F=k.flt(),H=k.flt(),w=k.wob(3,11,4),f0=U(760,900),f1=U(1900,2500),i0=t0*SR|0,m=.47*SR|0;for(let i=0;i<m;i++){const x=i/m;if((i&31)===0){const f=f0*pow(f1/f0,pow(x,.7))*(1+.02*w(x));F.set(f,13);H.set(f*2.2,2)}const r=k.rn(),e=min(1,x*9)*pow(1-x,.45)*(.55+.45*x),y=(F.bp(r)*2.6+H.bp(r)*.4)*e*.42;d[0][i0+i]+=y;d[1][i0+i]+=y}yield;
        const t=t0+.5;for(const[u,g]of[[0,1],[.118,.3],[.27,.18]]){k.nw(d,t+u,u?.0016:.0008,g);k.nw(d,t+u+.0031,.0013,g*.7);for(const[f,a,T]of[[66,.7,.36],[104,.7,.3],[158,.75,.24],[243,.8,.18],[372,.75,.14],[560,.55,.1],[830,.3,.07]])k.mode(d,t+u,f*U(.97,1.03),a*g*.6,T,{gl:.5,gt:.02,a:.001});k.burst(d,t+u,.24,u?520:1300,260,.5,1.3*g,{a:.001})}yield;
        for(let i=0;i<150;i++){const x=pow(U(0,1),1.25),u=t+.06+x*1.4,g=pow(U(.15,1),2)*1.3*pow(1-x,.7),f=U(1700,6000),p=U(-.9,.9);k.nw(d,u,U(.00005,.00014),g,{p});k.burst(d,u,U(.004,.014),f,f*.7,1,g*.8,{a:.0002,p});if(i%30===29)yield}}return k.cut(d,L,.3)},
    /* 衣袖、手臂带起的风 */
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return k.end(d,.04)},
    /* 签牌：一排木牌哗啦啦地翻过去，越来越慢，最后一张"啪"地定住 */
    *pai(k){const d=k.buf(1,2),U=k.U;let t=0,i=0;while(t<.4){const g=U(.3,.5),r=U(.9,1.15),p=U(-.5,.5);k.ms(d,t,r,0,g*.6,[[980,1,.022],[1530,.7,.016],[2350,.4,.011]],{p});k.burst(d,t,.006,3400,2400,1,g*.6,{a:.0002,p});t+=.022+.05*pow(t/.4,1.6)*U(.8,1.2);if(++i%6===0)yield}
      k.ms(d,.45,1,0,1,[[340,.8,.09],[610,1,.07],[930,.8,.05],[1480,.5,.032],[2300,.28,.02]],{a:.0004});k.burst(d,.45,.02,2600,1500,.8,.9,{a:.0002});k.burst(d,.45,.06,520,340,.8,.6);return k.end(d,.1)},
    /* "好——！"，再拍几下手 */
    *hao(k){const V=yield*SSnd.mob(k),W=SSnd.VW,d=k.buf(2.8,2),U=k.U;for(let v=0;v<14;v++)yield*k.vox(d,v<5?U(0,.05):U(.03,.3),U(.7,1.4),{b:v%5===4?U(280,350):U(150,215),A:W.a,B:W.o,s:v%5===4?1.13:U(.94,1.03),f:k.seg([[0,1],[.22,1.55],[.55,1.3],[1,.8]]),a:.04,r:.55,k:U(.2,.45),g:U(.5,.9),p:U(-.75,.75)});k.norm(d,2.4);
      for(let i=0;i<30;i++){k.put(d,V[i%V.length],U(.05,.6),U(.95,1.25),U(.14,.34),U(-.9,.9),U(.2,.5));if(i%6===5)yield}for(let i=0;i<60;i++){const t=.2+U(0,1)*2.2,f=U(850,2100);k.burst(d,t,U(.014,.03),f,f*.8,1.6,U(.12,.36)*(1-max(0,t-1.4)*.7),{p:U(-.8,.8)});if(i%16===15)yield}return k.end(d,1.1)},
    /* 长号和号角 */
    *hl(k){return k.norm(yield*k.brass(1.9,146.83,3,15))},
    *hh(k){return k.norm(yield*k.brass(1.7,440,3,7.5))}
  }})();
}
// ===== 玩法：引线一直烧，做完动作才能传，炸在谁手上谁出局 =====
const KEY='bz1',NMAX=10;
const S={n:4,nm:[],snd:1,best:0,g:null,end:0,seen:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,isNum=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';

// —— 一轮 ——
// s 看得见的引线烧几秒（这一段一定不会炸）；h 烧进爆竹里以后再几秒炸。开局就用安全随机数抽好、存好，之后不会变
// e 已经烧了几秒（只算拿在手上的时间）；c 传了几次；a 现在这个人要做哪个动作；m 这一轮几个人
const HMIN=.5,safeOf=m=>m===1?9:5+.6*m,hidMax=m=>m===1?3:7+.7*m;
const hidOf=m=>HMIN+fair(Math.round((hidMax(m)-HMIN)*1000)+1)/1000;
const pick=l=>{let a=fair(l<0?6:5);if(l>=0&&a>=l)a++;return a};      // 六种动作抽一种，不跟上一个一样
const newRd=m=>({m,s:safeOf(m),h:hidOf(m),e:0,c:0,a:pick(-1)});
// 一个人玩：做完一个动作，引线长回来一点，越到后面长得越少
const gain=c=>Math.max(.2,3.2-.14*c);
// —— 整场 ——
// t：solo 一个人练手，duo 两个人记胜负 sc，cup 三个人以上淘汰。al 还在的人（照座位），out 出局的先后，at 爆竹在谁手上
function newGame(n){const g={t:n===1?'solo':n===2?'duo':'cup',n,al:Array.from({length:n},(_,i)=>i),out:[],sc:[0,0],rd:0,at:0,ls:-1,ch:-1,ph:'ready',r:null};nextRound(g);return g}
function nextRound(g){g.rd++;g.at=g.al[fair(g.al.length)];g.r=newRd(g.al.length);g.ph='ready'}
const nextOf=g=>g.al[(g.al.indexOf(g.at)+1)%g.al.length];
// 动作做完：传给下一个人，顺便把下一个动作抽好
function pass(g){const r=g.r;r.c++;r.a=pick(r.a);if(g.t==='solo'){const left=r.s-r.e;if(left<0)r.h=hidOf(1);r.s=r.e+Math.min(9,Math.max(0,left)+gain(r.c));S.best=Math.max(S.best,r.c)}else g.at=nextOf(g)}
function explode(g){const w=g.at;g.ls=w;g.ph='out';if(g.t==='duo')g.sc[1-w]++;else if(g.t==='cup'){g.al.splice(g.al.indexOf(w),1);g.out.push(w);if(g.al.length===1)g.ch=g.al[0]}}
function okGame(g){try{if(!g||!['solo','duo','cup'].includes(g.t)||!['ready','play','out','champ'].includes(g.ph))return null;const n=g.n;if(!isInt(n,1,NMAX)||g.t!==(n===1?'solo':n===2?'duo':'cup')||!isInt(g.rd,1,99999))return null;
 const id=a=>Array.isArray(a)&&a.every(x=>isInt(x,0,n-1))&&new Set(a).size===a.length;if(!id(g.al)||!id(g.out)||!g.al.length||g.al.length+g.out.length!==n||g.al.some(x=>g.out.includes(x))||g.al.some((x,i)=>i&&x<=g.al[i-1]))return null;if(g.t!=='cup'&&g.out.length)return null;
 if(!Array.isArray(g.sc)||g.sc.length!==2||!g.sc.every(v=>isInt(v,0,99999)))return null;const r=g.r;if(!r||!isInt(r.m,1,NMAX)||!isNum(r.s,1,99999)||!isNum(r.h,HMIN,hidMax(r.m)+1e-6)||!isNum(r.e,0,99999)||!isInt(r.c,0,99999)||!isInt(r.a,0,5))return null;if(g.t!=='solo'&&Math.abs(r.s-safeOf(r.m))>1e-6)return null;
 const fin=g.ph==='out'||g.ph==='champ';if(fin?!isInt(g.ls,0,n-1):!g.al.includes(g.at))return null;if(!fin&&(r.m!==g.al.length||g.ch!==-1||(n>1&&g.al.length<2)))return null;if(g.ph==='ready'&&(r.e||r.c))return null;
 if(fin){if(g.t==='cup'){if(g.out[g.out.length-1]!==g.ls||r.m!==g.al.length+1||g.ch!==(g.al.length===1?g.al[0]:-1))return null}else if(!g.al.includes(g.ls)||g.ch!==-1)return null}if(g.ph==='champ'&&g.ch<0)return null;
 return{t:g.t,n,al:g.al.slice(),out:g.out.slice(),sc:g.sc.slice(),rd:g.rd,at:isInt(g.at,0,n-1)?g.at:g.al[0],ls:isInt(g.ls,0,n-1)?g.ls:-1,ch:isInt(g.ch,0,n-1)?g.ch:-1,ph:g.ph,r:{m:r.m,s:r.s,h:r.h,e:r.e,c:r.c,a:r.a}}}catch(e){return null}}
// 读存档：一定要放在规则后面（okGame 要用到上面的 HMIN、safeOf、hidMax，太早读会全部当成坏存档）
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();
 S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,8)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,9999)?o.best:0;S.seen=o.seen?1:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，ready 等人点火，act 正在做动作，pass 传出去等人接，drop 掉下来，blow 炸，out 结果，champ 赢家
let mode='boot',busy=false;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const A={ts:1,shake:0,shT:0,push:0,wait:0,ten:0,hb:0,hp:0,hot:false,vr:0,tk:0,hold:0,held:false,k:0,ar:[],lock:0,sv:0,air:0,fx:0,ft:0,win:0,wt:0,dn:0,press:null};
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const shake=a=>{if(calm.matches)a*=.25;A.shake=Math.max(A.shake,a)};
// 喇叭自己慢多少（接蓝牙音箱会慢一两百毫秒）：声音提早这么多叫，听到的那一刻才跟画面同一格
const HT=(typeof SSnd!=='undefined'&&SSnd.HIT)||{},spk=()=>{const v=sfx.lag();return typeof v==='number'&&v>0?v:0};
const HX=new Spr(0,240,15),HY=new Spr(0,300,17);                    // 大爆竹被拍、被划的时候左右、上下弹一下

// —— 六种动作 ——
const ACT=[{k:'pat',t:'狂拍 10 下',n:10},{k:'spin',t:'左右划，转 3 圈',n:3},{k:'hold',t:'按住，别放手',n:1},{k:'swipe',t:'照箭头划',n:4},{k:'ember',t:'点灭 6 颗火星',n:6},{k:'coin',t:'从 1 点到 6',n:6}];
const act=()=>ACT[S.g.r.a];
const EMB=[],DIR=[[0,1],[0,-1],[-1,0],[1,0]];                      // 上 下 左 右
// 东西摆哪里：随便丢，但是两个之间一定要隔开，左右上下都要有；丢不下就把距离放松一点再来
function spots(n){const w=G.cw,h=G.ch,pt=h>=w,top=pt?Math.max(184,h*.305):64,bot=pt?Math.max(76,h*.115):54,m=Math.max(34,pxm(.78)*.15),W=Math.min(w-(pt?20:300),pt?520:560)-m*2,HH=Math.min(h-top-bot,600)-m*2,x0=w/2-W/2,y0=top+(h-top-bot-HH)/2,hr=pt?null:$('hud').getBoundingClientRect(),lo=Math.floor(n/3);let d=Math.min(pt?168:190,Math.sqrt((W+m)*(HH+m)/n)*1.02);
 for(;;d*=.988){const o=[];for(let k=0;k<70&&o.length<n;k++){const x=x0+Math.random()*W,y=y0+Math.random()*HH;if(hr&&x<hr.right*.86+m&&y>hr.top-m&&y<hr.bottom+m)continue;if(o.every(q=>Math.hypot(q[0]-x,q[1]-y)>=d))o.push([x,y])}if(o.length<n)continue;const L=o.filter(q=>q[0]<w/2).length,T=o.filter(q=>q[1]<y0+HH/2).length;if(d>60&&(L<lo||L>n-lo||T<lo||T>n-lo))continue;return o}}
function setAct(){const g=S.g,a=act();clearAct();A.k=0;A.lock=0;A.vr=0;A.tk=0;A.hold=0;A.held=false;
 if(a.k==='swipe'){let l=-1;A.ar=[];for(let i=0;i<4;i++){let d=fair(l<0?4:3);if(l>=0&&d>=l)d++;l=d;A.ar.push(d)}}
 else if(a.k==='ember')spots(6).forEach((q,i)=>{const p=unp(q[0],q[1],.62),l=-.03*i;EMB.push({p,on:true,t:R(0,.2),g:[emit({x:p[0],y:p[1],z:p[2],k:0,s:.20,c:[2.1,.62,.10],L:1e9,l,dr:0,fi:.10,fo:.10}),emit({x:p[0],y:p[1],z:p[2],k:0,s:.060,c:[13,6.2,1.7],L:1e9,l,dr:0,fi:.10,fo:.08})]})});
 else if(a.k==='coin')spots(6).forEach((q,i)=>CN.push({k:i,p:unp(q[0],q[1],.78),s:0,t:-.035*i,o:-1,sh:0,ry:R(-.14,.14),M:M4.I()}));
 ui.act(a)}
function clearAct(){for(const e of EMB)for(const p of e.g)p.L=Math.min(p.L,p.l+.10);EMB.length=0;for(const c of CN)if(c.o<0)c.o=0;H.sq.to=1;if(A.held){A.held=false;sfx.press(false)}ui.ring(-1)}
function prog1(n=1){A.k+=n;const a=act();ui.cnt(a,A.k);if(A.k>=a.n)finish()}
function wrong(){A.lock=.22;sfx.bad();haptic([12,30,12]);ui.bad();HX.v+=R(-1,1)>0?1.1:-1.1}
// 手指下去、移动、放开。x y 是网页的点数
function down(x,y,id){if(mode!=='act'||A.lock>0)return;const a=act();
 if(a.k==='pat'){const k=A.k/9,p=(x-G.cw/2)/(G.cw/2),q=unp(clamp(x,G.cw/2-pxm(.3)*.26,G.cw/2+pxm(.3)*.26),clamp(y,G.ch*.4,G.ch*.86),.31);sfx.pat(k,clamp(p,-1,1));haptic(10);H.sq.v-=3.6;H.tz.v+=clamp(-p*3,-1,1)*1.9;H.tx.v+=R(-.5,-1.3);HX.v+=clamp(-p*3,-1,1)*.5;shake(.0035);emit({x:q[0],y:q[1],z:q[2]+.05,k:5,s:.05,gr:1.3,gd:4,c:[2.4,1.5,.6],L:.26,dr:0,fi:.01,fo:.22});paperDust(q,5);prog1()}
 else if(a.k==='spin'){A.press={id,x,t:performance.now()};A.vr=0}
 else if(a.k==='hold'){if(A.held)return;A.press={id,x,y};A.held=true;A.hold=0;H.sq.to=.915;sfx.press(true);haptic(12);ui.ring(0,x,y)}
 else if(a.k==='swipe')A.press={id,x,y,on:true};
 else if(a.k==='ember'){let b=null,bd=Math.max(44,pxm(.62)*.20);for(const e of EMB){if(!e.on)continue;const s=scr2(e.p),d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;b=e}}if(b){b.on=false;for(const p of b.g)p.L=p.l+.07;sfx.put(A.k);haptic(12);puff(b.p);prog1()}}
 else if(a.k==='coin'){let b=null,bd=Math.max(34,pxm(.78)*.16);for(const c of CN){if(c.o>=0)continue;const s=scr2(c.p),d=Math.hypot(s[0]-x,s[1]-y);if(d<bd){bd=d;b=c}}if(b)coin(b)}}
function coin(c){if(c.k===A.k){c.o=0;sfx.coin(c.k);haptic(12);for(let i=0;i<9;i++){const a=R(0,TAU),v=R(.4,1.5);emit({x:c.p[0],y:c.p[1],z:c.p[2],vx:Math.cos(a)*v,vy:Math.sin(a)*v+.5,vz:R(0,.5),k:3,s:R(.004,.007),c:[4.6,3,1.05],L:R(.2,.45),dr:2,g:4,fi:.01,fo:.2})}prog1()}else{c.sh=1;wrong()}}
function move(x,y,id){const p=A.press;if(mode!=='act'||!p||p.id!==id)return;const a=act();
 if(a.k==='spin'){const d=(x-p.x)/(pxm(0)*.30),t=performance.now(),dt=Math.max(.004,(t-p.t)/1000);p.x=x;p.t=t;turn(d);A.vr=mix(A.vr,clamp(d/dt,-34,34),.45)}
 else if(a.k==='swipe'&&p.on){const dx=x-p.x,dy=y-p.y,l=Math.hypot(dx,dy);if(l>30){p.on=false;swipe(Math.abs(dx)>Math.abs(dy)?(dx<0?2:3):(dy<0?0:1))}}}
function up(id){const p=A.press;if(!p||p.id!==id)return;A.press=null;if(mode!=='act')return;const a=act();if(a.k==='hold'&&A.held){A.held=false;A.hold=0;H.sq.to=1;sfx.press(false);ui.ring(0)}else if(a.k==='spin'&&performance.now()-p.t>90)A.vr=0}
function swipe(d){if(mode!=='act'||A.lock>0||act().k!=='swipe')return;if(d===A.ar[A.k]){const v=DIR[d];sfx.swipe(A.k);haptic(14);HX.v+=v[0]*3.4;HY.v+=v[1]>0?3.2:0;H.tz.v-=v[0]*2.4;if(v[1]<0)H.sq.v-=4.6;shake(.004);for(let i=0;i<10;i++)emit({x:R(-.32,.32)-v[0]*.2,y:R(.2,1.4),z:.34,vx:v[0]*R(1.4,3.4),vy:v[1]*R(1.4,3.4),vz:0,k:3,s:R(.004,.007),st:1.2,c:[3.4,2,.7],L:R(.14,.30),dr:2,g:0,fi:.01,fo:.14});ui.arrow(d);prog1()}else wrong()}
function turn(d){H.ry+=d;const k0=A.k;A.k=Math.min(3,A.k+Math.abs(d)/TAU);A.tk+=Math.abs(d);while(A.tk>PI/4){A.tk-=PI/4;sfx.tick(clamp(Math.abs(A.vr)/16));haptic(5)}ui.cnt(act(),A.k,k0);if(A.k>=3)finish()}
// 每一格：按住、惯性、火星和金币的动作
function actStep(dt){if(A.lock>0)A.lock-=dt;const on=mode==='act',k=on?act().k:'';
 if(k==='spin'&&!A.press&&Math.abs(A.vr)>.05){turn(A.vr*dt);A.vr*=Math.exp(-dt*3.4)}else if(!on&&Math.abs(A.vr)>.05){H.ry+=A.vr*dt;A.vr*=Math.exp(-dt*3.4)}
 if(on&&k==='hold'&&A.held){A.hold+=dt/1.5;ui.ring(clamp(A.hold));H.tz.x+=R(-1,1)*.010*A.hold;H.tx.x+=R(-1,1)*.006*A.hold;if((A.hh=(A.hh||0)-dt)<0){A.hh=.09;haptic(6)}if(A.hold>=1){A.k=1;finish()}}
 for(const e of EMB){if(!e.on)continue;const f=1+.16*Math.sin(V.t*23+e.p[0]*40)+R(-.08,.08);e.g[0].s=.20*f;e.g[1].s=.060*(1+.3*(f-1));e.t-=dt;if(e.t<0){e.t=R(.05,.11);emit({x:e.p[0],y:e.p[1],z:e.p[2],vx:R(-.5,.5),vy:R(.1,.9),vz:R(-.2,.3),k:3,s:R(.003,.006),c:[5,2.2,.5],L:R(.25,.6),dr:1,g:3.2,fi:.01,fo:.25})}}
 for(let i=CN.length-1;i>=0;i--){const c=CN[i];c.t+=dt;c.sh*=Math.exp(-dt*7);let s=c.t<0?0:EZ.back(clamp(c.t/.16)),y=0,r=c.ry+.05*Math.sin(V.t*2+c.k);if(c.o>=0){c.o+=dt;const q=clamp(c.o/.26);s*=1-q*q;y=.34*EZ.out2(q);r+=q*7}if(c.o>.27){CN.splice(i,1);continue}c.s=s;c.M=M4.chain(M4.T(c.p[0]+c.sh*.05*Math.sin(c.t*60),c.p[1]+y,c.p[2]),M4.Y(r),M4.X(PI/2),M4.S(Math.max(.001,s)))}}

// —— 开始、点火、传、接 ——
function start(n){S.n=n;S.g=newGame(n);save();cutTo(()=>{fresh(true);enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);if(g.ph==='ready')setM('ready');else if(g.ph==='play'){H.on=0;fuseAt();A.wait=-1e9;setM('pass')}else if(g.ph==='champ'||g.ch>=0){g.ph='champ';save();champ(true)}else{after();setM('out')}}
// 引线烧到哪里
function fuseAt(){const r=S.g.r,left=r.s-r.e;H.fu=clamp(left/safeOf(r.m))*FUL;if(left<=0){if(!A.hot){A.hot=true;sfx.hot();haptic([20,30,40]);if(H.on){const p=M4.pt(H.M,[0,FY+.03,0]);burst(p,26,[1,.6,.2],2.4);smoke(p,5,.10,.5)}}H.hot=.14+.86*clamp(-left/hidMax(r.m));H.gl=.75+.25*A.hp}else{if(A.hot){A.hot=false;burst([0,FY+.05,0],20,[1,.7,.25],2)}H.hot=0;H.gl=0}}
function light(){if(mode!=='ready'||busy)return;const g=S.g;busy=true;setM('light');const T=seq(),lg=spk(),t=Math.max(.42,(HT.light??.45)+lg);haptic(14);const tip=()=>M4.pt(H.M,fuAt(H.fu));
 T.at(Math.max(0,t-(HT.light??.45)-lg),()=>sfx.light()).tw(0,t,k=>{const e=tip(),p=[mix(.62,e[0]+.01,k),mix(.75,e[1]-.01,k),mix(1.0,e[2]+.02,k)];A.mt=(A.mt||0)+1;emit({x:p[0],y:p[1],z:p[2],vx:R(-.05,.05),vy:R(.25,.6),k:4,s:R(.022,.040),c:[1,0,0],tp:1.1,L:R(.12,.22),dr:1,g:0,gr:-.03,r:R(0,TAU),fi:.02,fo:.10});if(A.mt%2)emit({x:p[0],y:p[1]+.03,z:p[2],k:0,s:.10,c:[1.2,.5,.12],L:.07,dr:0,fi:.01,fo:.05})},EZ.io)
 .at(t,()=>{H.lit=1;A.hot=false;sfx.fuse(true);burst(tip(),46,[1,.68,.28],2.6);shake(.004);haptic([18,20,30]);busy=false;g.ph='play';save();go()})}
function go(){setM('act');setAct();A.sv=0;S.seen=1;sfx.fuse(true)}
function finish(){const g=S.g;if(mode!=='act')return;sfx.done();haptic([20,20,34]);clearAct();pass(g);save();setM('pass');A.wait=0;const lg=spk(),T=seq();ui.pass(nameOf(g.at));
 burst([0,1.0,.35],26,[1,.72,.30],2.6);H.sq.v-=6;T.at(Math.max(0,.10-lg),()=>sfx.pass()).tw(.08,.30,k=>{H.p[1]=4.2*k*k+.0*k;H.ry+=.14;H.tz.x=-.24*k;H.p[2]=.5*k}).at(.09,()=>{dustRing(.26,10,.16,1.0);gust(0,0,1.6,1.1)}).at(.39,()=>{H.on=0;H.p[1]=0;H.p[2]=0;H.tz.set(0)})}
function catchIt(){const g=S.g;if(mode!=='pass'||A.air<.30)return;sfx.tap();haptic(14);drop(()=>go())}
function drop(f){setM('drop');const d=.23,lg=spk(),T=seq();H.on=1;H.tx.set(0);H.tz.set(0);HX.set(0);HY.set(0);H.sq.set(1);H.p[0]=H.p[2]=0;H.p[1]=3.7;H.tz.x=.10;T.at(Math.max(0,d-(HT.land??.004)-lg),()=>sfx.land()).tw(0,d,k=>{H.p[1]=3.7*(1-k*k);H.tz.x=.10*(1-k)}).at(d,()=>{H.p[1]=0;land(1);f()})}
function land(k){H.sq.v-=7.5*k;H.tx.v+=R(-.8,.8);H.tz.v+=R(-1,1);shake(.012*k);haptic(24);dustRing(.32,16,.24*k,1.5);gust(0,0,2.1*k,1.2);for(const l of LN){l.va+=R(-.05,.05);l.vb+=R(-.05,.05)}}
// 换场：黑一下，再亮起来
function cutTo(f,a=.16,b=.42){busy=true;seq().tw(0,a,k=>{V.fade=1-k},EZ.in2).at(a+.01,()=>{f();CB.ok=false;V.fade=0;const q=seq();q.tw(0,b,k=>{V.fade=k},EZ.out2);if(!A.win)q.at(.05,()=>{busy=false})})}
// 摆好新的一轮：新的爆竹、新的鞭炮；地上的红纸留着
function fresh(all){for(const q of RUN)q.kill();RUN.clear();PT.length=0;CN.length=0;EMB.length=0;strings();Object.assign(H,{on:1,p:[0,0,0],ry:0,fu:FUL,lit:0,hot:0,gl:0});H.tx.set(0);H.tz.set(0);H.sq.set(1);HX.set(0);HY.set(0);PK.on=0;CP.on=0;DR.o=0;DR.light=0;BL.i=0;PL[0]=PL[1]=0;Object.assign(A,{ts:1,push:0,wait:0,ten:0,hot:false,held:false,vr:0,win:0,press:null});Object.assign(V,{ray:0,rad:0,ca:0,dim:1,dg:0,fade:1});V.wv[3]=0;for(const l of LN)l.f=1;ui.boom(null);if(all)sweep()}
function next(){const g=S.g;if(busy||!g)return;nextRound(g);save();sfx.ready();cutTo(()=>{fresh();enter();for(const w of SW){w.va+=R(-.10,.10);w.vb+=R(-.06,.06)}})}
// 每一格：烧引线、心跳、鼓
function fuseStep(dt){const g=S.g;if(mode!=='act'&&mode!=='pass'&&mode!=='drop')return;const r=g.r;if(mode==='act')r.e+=dt;else if(mode==='pass'){A.air+=dt;A.wait+=dt;if(A.wait>2)r.e+=dt}
 fuseAt();const T=r.s+hidMax(r.m),x=g.t==='solo'?clamp(1-(r.s-r.e)/9*.85):clamp(r.e/T);A.ten=mix(A.ten,x,1-Math.exp(-dt*4));sfx.drive(x,A.hot);
 A.hb-=dt;if(A.hot&&A.hb<=0){const q=clamp((r.e-r.s)/hidMax(r.m));A.hb=mix(.66,.36,q);A.hp=1;haptic(8);sfx.heart(.5+.5*q,q)}A.hp*=Math.exp(-dt*6);V.dg=mix(V.dg,A.hot?.34+.30*clamp((r.e-r.s)/hidMax(r.m))+.26*A.hp:0,1-Math.exp(-dt*8));
 if((A.sv-=dt)<0){A.sv=.5;save()}
 if(r.e>=r.s+r.h){if(mode==='act')blow();else if(mode==='pass')blow(true)}}

// —— 炸 ——
const BT={hush:.52,chain:.34,word:.55,panel:3.45};
// air：没有人来接，爆竹自己从天上掉下来，在半空炸
function blow(air){const g=S.g,lg=spk(),T=seq(),v=g.t==='cup'&&g.al.length===2?2:1,hop=!air&&Math.random()<.4,tB=BT.hush;clearAct();explode(g);S.end=Date.now();save();busy=true;setM('blow');A.press=null;A.vr*=.3;const y0=air?3.6:0;
 if(air){H.on=1;H.sq.set(1);H.tz.set(.12);H.tx.set(0)}sfx.hush();const dg=V.dg,h0=H.hot,rot=R(-.10,.10);
 T.tw(0,tB,k=>{H.hot=mix(h0,1,k);H.gl=1+1.7*k*k;V.dim=mix(1,.60,EZ.out2(k));A.push=.045*EZ.io(k);V.dg=dg*(1-k);if(air)H.p[1]=mix(3.6,.55,k*k);else if(hop){H.p[1]=.42*EZ.out2(k);H.tz.x=rot*k}else{H.sq.to=mix(1,.93,k);H.tz.x+=R(-1,1)*.006*k}})
  .at(Math.max(0,tB-(HT.boom??.004)-lg),()=>sfx.boom(v)).at(tB,()=>impact(v)).at(Math.max(tB,tB+BT.chain-lg),()=>sfx.chain()).at(tB+BT.chain,()=>chain())
  .at(tB+BT.word,()=>{ui.boom(g)}).at(tB+1.9,()=>sfx.paper())
  .at(tB+BT.panel,()=>{busy=false;S.end=Date.now();save();if(g.ch>=0){A.toW=seq().at(1.0,()=>toChamp())}else setM('out')})}
function impact(v){const c=[0,H.p[1]+.80,0],M=v>1?1.3:1;H.on=0;H.p[1]=0;H.sq.set(1);H.tz.set(0);H.hot=0;H.lit=0;PK.on=1;PK.k=0;PK.g=1;PK.t=0;PK.ry=H.ry;ui.boom(null);haptic([160,30,90]);shake(.075*M);V.ca=.0040;V.dim=1;wave(c,.030,.55,1.35);sfx.fuse(false);
 // 光：从正中间往外，只亮在爆竹周围，不整屏变白
 BL.p=c;BL.c=[1,.60,.24];seq().tw(0,.05,k=>{BL.i=17*k}).tw(.05,.85,k=>{BL.i=17*Math.pow(1-k,2.0)}).tw(0,.9,k=>{V.ca=.0040*(1-k);V.rad=calm.matches?0:.045*Math.pow(1-k,2)}).tw(0,.16,k=>{PK.k=EZ.back(k)}).tw(0,.7,k=>{A.push=mix(.045,-.035,EZ.out3(k))}).tw(.7,1.6,k=>{A.push=-.035*(1-k)},EZ.io).tw(0,7,k=>{PK.g=mix(1,.10,Math.sqrt(k))});const q=proj(c);V.rc=[q[0],q[1]];V.rayP=c;seq().tw(0,.06,k=>{V.ray=1.2*k}).tw(.06,.8,k=>{V.ray=1.2*(1-k)},EZ.out2);
 A.ts=.10;seq().at(.055,()=>{A.ts=.55}).tw(.16,.4,k=>{A.ts=mix(.55,1,k)});
 emit({x:c[0],y:c[1],z:.35,k:0,s:.95,c:[3.6,1.7,.52],L:.20,dr:0,fi:.01,fo:.13});emit({x:c[0],y:c[1],z:.36,k:0,s:.34,c:[15,9.5,4.6],L:.10,dr:0,fi:.01,fo:.08});
 for(let i=0;i<40;i++){const d=V3.nz([R(-1,1),R(-.55,1.15),R(-.7,1)]),q=R(1.2,6.4)*M;emit({x:c[0]+d[0]*.14,y:c[1]+R(-.55,.55)+d[1]*.1,z:c[2]+d[2]*.14,vx:d[0]*q,vy:d[1]*q*.9+.5,vz:d[2]*q*.8,k:4,s:R(.13,.26),gr:R(.5,1.15),gd:3.2,c:[R(.82,1.05),0,0],tp:R(.9,1.6),L:R(.42,1.0),dr:R(4.2,6),g:-.5,r:R(0,TAU),w:R(-1.4,1.4),fi:.012,fo:.28})}
 smokeAll(c,30,M);
 for(let i=0;i<260;i++){const d=V3.nz([R(-1,1),R(-.5,1.25),R(-.8,1)]),q=R(2,11)*M;emit({x:c[0]+d[0]*.2,y:c[1]+R(-.5,.5),z:c[2]+d[2]*.2,vx:d[0]*q,vy:d[1]*q,vz:d[2]*q,k:3,s:R(.0035,.0085),st:R(.6,1.3),c:[R(5,9),R(2.2,4.4),R(.5,1.3)],L:R(.35,1.5),dr:R(1.4,2.6),g:6.5,fi:.004,fo:.4})}
 for(let i=0;i<70;i++){const d=V3.nz([R(-1,1),R(-.2,1.3),R(-.6,1)]),q=R(1.5,5.5);emit({x:c[0]+d[0]*.3,y:c[1]+R(-.6,.6),z:c[2]+d[2]*.3,vx:d[0]*q,vy:d[1]*q+1,vz:d[2]*q,k:1,s:R(.010,.026),c:[1.5,1.02,.42],L:R(2,4.6),dr:2.2,g:1.5,r:R(0,TAU),w:R(-6,6),fi:.01,fo:.8})}
 const ns=calm.matches?300:Math.round(960*M);for(let i=0;i<ns;i++){const a=R(0,TAU),y=R(-.68,.66),q=R(1.0,8.5)*M,up=R(-.6,5.6)+y*2.4,f=i%9===0?1:0;shred(Math.sin(a)*.27,c[1]+y,Math.cos(a)*.27,Math.sin(a)*q,up,Math.cos(a)*q*.85,R(.013,.033),f)}
 gust(0,0,7.5,3.4);dustRing(.40,34,.40,4.2);
 // 金盖子
 CP.on=1;CP.st=0;CP.n=0;CP.t=0;CP.p=[0,c[1]+.65,0];CP.v=[R(.13,.21)*(Math.random()<.5?-1:1),R(5.6,6.3),R(.50,.66)];CP.q=[0,0,0,1];CP.w=[R(5,9),R(-3,3),R(-6,6)];
 for(const l of LN){l.va+=l.s*R(1.05,1.5);l.vb+=R(.5,.95);seq().tw(0,1.1,k=>{l.f=1+(1-k)*(.55*Math.sin(k*47+l.s)-.25)})}for(const w of SW){w.va+=w.s*R(.30,.42);w.vb-=R(.24,.34)}for(const r of RG){r.v+=R(9,13);r.vz+=R(-5,5)}DR.vj+=.55}
// 两串鞭炮：照声音那一张表，一颗一颗炸，从下往上
function chain(){const L=[[],[]],T=seq(),P=[POPS.filter(p=>!p[1]),POPS.filter(p=>p[1])];CI.forEach((c,i)=>L[c.d].push(i));for(const d of[0,1]){const n=P[d].length;L[d].sort((a,b)=>CI[a].k-CI[b].k);P[d].forEach((p,j)=>{const a=Math.round(j/n*L[d].length),b=Math.round((j+1)/n*L[d].length),ids=L[d].slice(a,b);T.at(p[0],()=>pop(d,ids,p[2],j>=n-1))})}}
function pop(d,ids,v,last){const id=ids.find(i=>CI[i].on)??ids[0],s=d?1:-1;let p;if(id!=null){const o=CI[id].o;p=swayAt(d,[CK[o],CK[o+1],CK[o+2]])}else p=swayAt(d,[s*lay().sx,TOPY-.1,lay().sz]);for(const i of ids)ckOff(i);const big=last?2.2:v>1?1.5:1,r=.09+.11*v;
 emit({x:p[0],y:p[1],z:p[2]+.05,k:0,s:r*1.25*big,c:[4.2,2.1,.72],L:.075*big,dr:0,fi:.004,fo:.05});emit({x:p[0],y:p[1],z:p[2]+.06,k:0,s:r*.50*big,c:[15,9.6,4.4],L:.05*big,dr:0,fi:.004,fo:.03});
 if(v>.7||last)emit({x:p[0],y:p[1],z:p[2],k:4,s:.05*big,gr:1.2*big,gd:7,c:[.95,0,0],L:.26,dr:3,vx:R(-.4,.4),vy:R(-.2,.5),r:R(0,TAU),fi:.004,fo:.14});
 for(let i=0;i<(last?46:4+4*v);i++){const e=V3.nz([R(-1,1),R(-.8,1),R(-.5,1)]),q=R(1,5.5)*Math.sqrt(big);emit({x:p[0],y:p[1],z:p[2],vx:e[0]*q,vy:e[1]*q,vz:e[2]*q,k:3,s:R(.0035,.007),st:R(.5,1),c:[R(5,8),R(2.6,4.4),R(.7,1.5)],L:R(.15,.55),dr:2.6,g:5,fi:.004,fo:.2})}
 for(let i=0;i<(last?26:ids.length*4);i++){const e=V3.nz([R(-1,1),R(-.6,1),R(-.4,1)]),q=R(.6,3.6);shred(p[0]+e[0]*.03,p[1],p[2]+e[2]*.03,e[0]*q,e[1]*q+.6,e[2]*q,R(.007,.016),Math.random()<.1?1:0)}
 if(Math.random()<.45||last)emit({x:p[0],y:p[1],z:p[2],vx:R(-.2,.2),vy:R(.1,.5),vz:R(0,.3),k:2,s:R(.06,.11)*Math.sqrt(big),gr:R(.16,.34),c:[.15,.125,.110],a:R(.20,.40),L:R(1.2,2.6),dr:1.4,g:-.12,r:R(0,TAU),w:R(-.6,.6),fi:.03,fo:1.2});
 PL[d]=Math.min(1.25,PL[d]+(.22+.26*v)*big);const w=SW[d];w.va+=R(-.05,.05)*big;w.vb+=R(-.04,.04)*big;LN[d].va+=R(-.10,.10)*big;LN[d].vb+=R(-.08,.08)*big;shake((.004+.007*v)*Math.min(1.5,big));if(v>1||last)haptic(last?60:14)}
// 重开网页时：直接摆成炸完的样子
function after(){H.on=0;PK.on=1;PK.k=1;PK.g=.12;PK.ry=.4;CI.forEach((c,i)=>ckOff(i));if(!sN)carpet(900);CP.on=1;CP.st=2;CP.p=[.62,.0,.86];CP.q=[0,0,0,1]}

// —— 赢家：大门打开 ——
function toChamp(){const g=S.g;g.ph='champ';save();sfx.gate();cutTo(()=>champ(),.30,.35)}
function champ(quick){const keep=S.g;fresh();CI.forEach((c,i)=>ckOff(i));H.on=0;if(sN<200)carpet(700);A.win=1;busy=!quick;setM('champ');const t=quick||calm.matches?0:Math.max(.9,(HT.gate??1.3)+spk()-.31),T=seq();A.wt=quick?99:0;A.fx=0;A.ft=0;
 const lampF=()=>{V.rayC=[1,.66,.26]};lampF();if(quick||!t){DR.o=1;DR.light=.95;V.ray=.30;V.rayP=[0,1.72,GZ-.6];A.win=2;ui.win(2);busy=false;A.fx=1;return}
 T.tw(.20,t-.20,k=>{DR.o=k;DR.light=.75*EZ.in2(clamp(k*1.1));V.ray=.42*k*k;V.rayP=[0,1.72,GZ-.6]},EZ.in3).tw(.02,.10,k=>{DR.vj-=.03}).at(.18,()=>{for(const r of RG){r.v+=2.4;r.vz+=R(-2,2)}shake(.004)})
 .at(t,()=>{shake(.030);haptic([60,30,120]);A.fx=1;for(const l of LN){l.vb-=.75;l.va+=l.s*.35}gust(0,GZ+.4,5.5,3.6);const c=[0,1.4,GZ-.2];burst(c,150,[1,.72,.30],6.5);foil(120);ui.win(1)})
 .tw(t,.12,k=>{DR.light=.75+1.9*k;V.ray=.42+1.0*k}).tw(t+.12,1.5,k=>{DR.light=2.65-1.70*k;V.ray=1.42-1.10*k},EZ.out2).at(t+4.6,()=>winPanel());
 for(let i=0;i<5;i++){const x=(i%2?1:-1)*R(.35,.95),tt=t+1.6+i*1.05+R(0,.3),y=R(2.35,2.95);T.at(Math.max(0,tt-.5-spk()),()=>sfx.fw(x)).at(tt-.5,()=>rocket(x,y)).at(tt,()=>bloom(x,y))}}
// 看够了，按钮才上来；急的人点一下就上来
function winPanel(){if(A.win!==1||mode!=='champ')return;A.win=2;busy=false;ui.win(2)}
function rocket(x,y){for(let i=0;i<14;i++)emit({x:x*.7+(x*.3)*i/14,y:mix(.2,y,EZ.out2(i/14)),z:-.6,vx:R(-.05,.05),vy:R(-.3,.1),k:3,s:.006,c:[5,3,1.1],L:R(.2,.4),l:-.5*i/14,dr:1,g:1,fi:.01,fo:.2})}
function bloom(x,y){const c=Math.random()<.5?[7,2.0,.7]:[7,4.4,1.3];shake(.005);emit({x,y,z:-.6,k:0,s:.55,c:[c[0]*.5,c[1]*.5,c[2]*.5],L:.18,dr:0,fi:.01,fo:.14});for(let i=0;i<130;i++){const d=V3.nz([R(-1,1),R(-1,1),R(-1,1)]),q=R(1.9,2.5)*(i%4?1:.55);emit({x,y,z:-.6,vx:d[0]*q,vy:d[1]*q,vz:d[2]*q,k:3,s:R(.005,.009),st:.9,c,L:R(.7,1.5),dr:1.9,g:1.1,fi:.01,fo:.7})}}
function champStep(dt){if(!A.win)return;A.wt+=dt;if(!A.fx)return;A.ft+=dt*(A.wt<9?1:.35)*(calm.matches?.3:1);const w=V.wide,x=mix(.72,1.15,w);while(A.ft>1/150){A.ft-=1/150;for(const s of[-1,1]){const a=R(0,TAU),q=R(0,.42),v=R(3.9,5.4);emit({x:s*x,y:.05,z:.10,vx:Math.cos(a)*q-s*.10,vy:v,vz:Math.sin(a)*q,k:3,s:R(.004,.0085),st:.8,c:[R(5,8.5),R(2.9,4.8),R(.8,1.7)],L:R(.7,1.25),dr:.55,g:6.4,fi:.01,fo:.35})}}
 A.lf=(A.lf||0)-dt;if(A.lf<0){A.lf=.10;emit({x:R(-1,1)*(1+.6*w),y:3.5,z:R(-.6,.7),vx:R(-.1,.1),vy:-R(.2,.5),k:1,s:R(.010,.020),c:[1.35,.92,.38],L:R(3,5.5),dr:1.1,g:.30,r:R(0,TAU),w:R(-3,3),fi:.2,fo:1})}V.ray=V.ray*(1+.0*dt)}
function foil(n){for(let i=0;i<n;i++)emit({x:R(-1.4,1.4),y:R(3.3,4.6),z:R(-.8,.9),vx:R(-.15,.15),vy:-R(.1,.5),vz:R(-.1,.1),k:1,s:R(.010,.023),c:[1.35,.92,.38],L:R(3.4,6),l:-R(0,1.4),dr:1.1,g:.42,r:R(0,TAU),w:R(-3,3),fi:.2,fo:1})}

// —— 烟、灰、火花 ——
function smoke(p,n,s,v){for(let i=0;i<n;i++)emit({x:p[0]+R(-.02,.02),y:p[1],z:p[2],vx:R(-.12,.12),vy:R(.3,.9)*v*1.6,vz:R(-.1,.1),k:2,s:s*R(.6,1.1),gr:R(.10,.24),c:[.135,.118,.105],a:R(.16,.34),L:R(.9,1.9),dr:1,g:-.12,r:R(0,TAU),w:R(-.8,.8),fi:.05,fo:.9})}
function smokeAll(c,n,M){for(let i=0;i<n;i++){const d=V3.nz([R(-1,1),R(-.3,1.1),R(-.6,.9)]),q=R(.6,3.4)*M;emit({x:c[0]+d[0]*.2,y:c[1]+R(-.6,.5),z:c[2]+d[2]*.2-.05,vx:d[0]*q,vy:d[1]*q+.35,vz:d[2]*q*.7,k:2,s:R(.16,.30),gr:R(.34,.70),gd:.9,c:V3.mix([.120,.098,.085],[.175,.110,.070],Math.random()),a:R(.26,.52),l:-R(.04,.24),L:R(1.6,3.6),dr:R(2,3.2),g:-.16,r:R(0,TAU),w:R(-.5,.5),fi:.10,fo:1.7})}}
function puff(p){smoke(p,3,.07,.35);for(let i=0;i<8;i++){const a=R(0,TAU),v=R(.3,1.2);emit({x:p[0],y:p[1],z:p[2],vx:Math.cos(a)*v,vy:Math.sin(a)*v,k:3,s:.004,c:[4.4,1.9,.5],L:R(.12,.3),dr:2,g:3,fi:.01,fo:.14})}}
function paperDust(p,n){for(let i=0;i<n;i++){const a=R(0,TAU),v=R(.4,1.6);emit({x:p[0]+R(-.03,.03),y:p[1]+R(-.03,.03),z:p[2]+.02,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(.1,.8),k:i%3?3:1,s:i%3?R(.003,.006):R(.006,.012),c:i%3?[4,2.4,.8]:[1.4,.95,.4],L:R(.2,.5),dr:2.6,g:4,r:R(0,TAU),w:R(-8,8),fi:.01,fo:.2})}}
function burst(p,n,c,sp){for(let i=0;i<n;i++){const d=V3.nz([R(-1,1),R(-.6,1.2),R(-.6,1)]),q=sp*Math.pow(Math.random(),.6);emit({x:p[0],y:p[1],z:p[2],vx:d[0]*q,vy:d[1]*q,vz:d[2]*q,k:3,s:R(.0035,.0075),st:R(.5,1),c:c.map(x=>x*5.5),L:R(.25,.75),dr:2.2,g:3.4,fi:.01,fo:.3})}}
function dustRing(r0,n,a,sp){for(let i=0;i<n;i++){const b=(i+R(-.4,.4))/n*TAU,c=Math.cos(b),s=Math.sin(b),v=sp*R(.7,1.2);emit({x:c*r0,y:R(.03,.09),z:s*r0,vx:c*v,vy:R(.02,.22),vz:s*v,k:2,s:R(.07,.14),gr:R(.16,.36),c:[.155,.130,.110],a:a*R(.7,1.3),L:R(.7,1.7),dr:2.4,g:0,r:R(0,TAU),w:R(-.5,.5),fi:.03,fo:1})}}
// 引线的火花：细细的金星，偶尔崩出一颗大的，一缕烟
let fxT=0,smT=0;
function fuseFx(dt){if(!H.lit||mode==='blow')return;const g=S.g,hot=A.hot;fxT+=dt*(H.on?hot?70:120:46);smT-=dt;let p;if(H.on)p=M4.pt(H.M,hot?[0,FY+.05,0]:fuAt(H.fu));else p=[R(-.05,.05),3.45,.2];
 while(fxT>1){fxT--;const d=V3.nz([R(-1,1),hot?R(.2,2.4):R(-.7,1.2),R(-1,1)]),b=Math.random()<.10,q=b?R(1.6,3.4):R(.4,1.9);emit({x:p[0],y:p[1],z:p[2],vx:d[0]*q*(hot?.45:1),vy:d[1]*q*(H.on?1:.2),vz:d[2]*q,k:3,s:b?R(.005,.008):R(.0026,.0052),st:R(.5,1),c:b?[9,5.6,2]:[R(4,7.5),R(1.9,3.7),R(.4,1)],L:b?R(.3,.6):R(.10,.34),dr:2.2,g:b?5:3,fi:.004,fo:.12})}
 if(H.on){emit({x:p[0],y:p[1],z:p[2]+.02,k:0,s:R(.035,.060),c:[16,8.6,2.8],L:.045,dr:0,fi:.004,fo:.02});emit({x:p[0],y:p[1],z:p[2]+.01,k:0,s:R(.16,.24),c:[1.3,.50,.10],L:.05,dr:0,fi:.004,fo:.03})}
 if(smT<0&&H.on){smT=hot?.05:.10;emit({x:p[0],y:p[1]+.02,z:p[2],vx:R(-.06,.06),vy:R(.35,.75)*(hot?1.7:1),vz:R(-.05,.05),k:2,s:R(.018,.032)*(hot?1.5:1),gr:R(.07,.13)*(hot?1.5:1),c:[.15,.135,.125],a:R(.10,.22)*(hot?1.5:1),L:R(.7,1.5),dr:.7,g:-.10,r:R(0,TAU),w:R(-1,1),fi:.08,fo:.7})}}
// —— 会晃的东西 ——
function motion(dt){const n=Math.max(1,Math.ceil(dt/.010)),h=dt/n,q=calm.matches?.25:1;for(let i=0;i<n;i++){
  for(const l of LN){const wx=.050*Math.sin(V.t*.71+l.s*2)+.030*Math.sin(V.t*1.33+l.s),wz=.035*Math.sin(V.t*.57+l.s*3);l.va+=(-6.8*Math.sin(l.a)-.62*l.va+wx*q)*h;l.a+=l.va*h;l.vb+=(-6.8*Math.sin(l.b)-.62*l.vb+wz*q)*h;l.b+=l.vb*h;if(l.b>.62){l.b=.62;l.vb*=-.3}l.a=clamp(l.a,-.8,.8)}
  for(const w of SW){const e=.0032*Math.sin(V.t*.9+w.s)+.002*Math.sin(V.t*1.7+w.s*2);w.va+=(-9.5*w.a-1.15*w.va+e*q*9)*h;w.a+=w.va*h;w.vb+=(-9.5*w.b-1.15*w.vb)*h;w.b+=w.vb*h;w.b=Math.max(w.b,-.115);w.w=.5;w.ph=V.t*1.9+w.s}
  for(const r of RG){r.v+=(-46*Math.sin(r.a)-1.0*r.v)*h;r.a+=r.v*h;if(r.a<0){r.a=0;r.v=-r.v*.36;if(r.v<.12)r.v=0}if(r.a>1.3){r.a=1.3;r.v*=-.3}r.vz+=(-46*Math.sin(r.z)-1.5*r.vz)*h;r.z+=r.vz*h}
  DR.vj+=(-420*DR.j-13*DR.vj)*h;DR.j+=DR.vj*h}
 H.tx.step(dt);H.tz.step(dt);H.sq.step(dt);HX.step(dt);HY.step(dt);if(mode==='act'||mode==='ready'||mode==='home'||mode==='light'){H.p[0]=clamp(HX.x,-.22,.22);H.p[1]=Math.max(0,HY.x)}H.sq.x=clamp(H.sq.x,.78,1.16);for(const d of[0,1])PL[d]*=Math.exp(-dt*7);
 if(A.hot&&H.on&&mode==='act'){const r=S.g.r,k=clamp((r.e-r.s)/hidMax(r.m));H.tz.x+=R(-1,1)*(.0022+.0042*k);H.tx.x+=R(-1,1)*(.0016+.003*k)}capStep(dt*A.ts)}
// 金盖子：飞、弹、在地上打转、停
function capStep(dt){const c=CP;if(!c.on||c.st===2)return;const lay2=(ph,th,fl)=>{c.q=qm(qm(qa([0,1,0],ph),qa([1,0,0],th+(fl?PI:0))),qa([0,1,0],-ph*.93));c.p[1]=.30*Math.sin(Math.abs(th))+(fl?.088:.0)*Math.cos(th)};
 if(c.st===0){const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n&&c.st===0;i++){c.v[1]-=9.8*h;for(let k=0;k<3;k++)c.p[k]+=c.v[k]*h;const w=c.w,W=Math.hypot(...w);if(W>1e-3)c.q=qm(qa([w[0]/W,w[1]/W,w[2]/W],W*h),c.q);const y=2*(c.q[1]*c.q[2]+c.q[0]*c.q[3]),uy=1-2*(c.q[0]*c.q[0]+c.q[2]*c.q[2]),lo=.30*Math.sqrt(Math.max(0,1-uy*uy))+(uy<0?.09*-uy:0);
   if(c.p[1]<lo&&c.v[1]<0){c.p[1]=lo;const sp=-c.v[1];c.n++;c.v[1]=sp*.36;c.v[0]*=.62;c.v[2]*=.62;c.w=c.w.map(x=>x*.55+R(-2,2));sfx.clang(clamp(sp/7),clamp(c.p[0]));shake(.004*sp/3);for(let j=0;j<8;j++)emit({x:c.p[0]+R(-.2,.2),y:.02,z:c.p[2]+R(-.2,.2),vx:R(-1.4,1.4),vy:R(.3,1.6),vz:R(-1,1),k:3,s:.004,c:[5,3,1],L:R(.15,.4),dr:2,g:6,fi:.01,fo:.15});gust(c.p[0],c.p[2],1.6*sp/4,.9);if(c.n>=3||sp<1.5){c.st=1;c.t=0;c.fl=uy<0;c.ph=R(0,TAU);c.th=Math.min(.62,Math.acos(clamp(Math.abs(uy),0,1)));c.th=Math.max(.34,c.th);sfx.spinCap()}}}}
 else{c.t+=dt;const k=clamp(c.t/1.5);c.ph+=(7+30*k*k)*dt;c.p[0]+=c.v[0]*dt*(1-k);c.p[2]+=c.v[2]*dt*(1-k);lay2(c.ph,c.th*Math.pow(1-k,1.25),c.fl);if(k>=1)c.st=2}}
// ===== 界面、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const isMouse=matchMedia('(hover:hover) and (pointer:fine)');
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
let uiKey='';
const AROW=()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 160 160');const u=document.createElementNS(s.namespaceURI,'use');u.setAttribute('href','#ap');s.append(u);return s};
// 名字长就把字缩小，不要被截掉
const fit=(e,mn)=>{e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['who',17],['giveN',24],['bmN',24],['winN',24]])fit($(i),m)};
const ui={
 // 上面那几行字：谁、做什么、还剩几下
 act(a){const g=S.g;$('who').textContent=g.t==='solo'?'第 '+(g.r.c+1)+' 个':nameOf(g.at);$('actT').textContent=a.t;this.cnt(a,0);const h=$('hint'),k=a.k;h.dataset.k=k;h.className=k==='pat'||k==='spin'||k==='hold'?'on':'';const p=scr2([0,.76,.3]);h.style.top=$('arw').style.top=p[1].toFixed(0)+'px';h.style.left=$('arw').style.left=p[0].toFixed(0)+'px';const w=$('arw');w.className=k==='swipe'?'on':'';for(const e of w.querySelectorAll('.ar'))e.remove();if(k==='swipe')this.put(A.ar[0]);
  const n=$('nx');n.replaceChildren();if(g.t!=='solo'&&!wide())n.append('做完传给 ',el('b',null,nameOf(nextOf(g))));else if(g.t!=='solo')n.append('下一个 ',el('b',null,nameOf(nextOf(g))));fits()},
 cnt(a,k,k0){const e=$('cnt'),t=a.k==='hold'?'':a.k==='coin'?String(Math.min(6,Math.floor(k)+1)):String(Math.max(0,Math.ceil(a.n-k-1e-6)));$('bar').firstElementChild.style.transform='scaleX('+clamp(k/a.n).toFixed(3)+')';if(k>.12)$('hint').className='';if(e.textContent!==t){e.textContent=t;e.classList.remove('hit');void e.offsetWidth;e.classList.add('hit')}},
 bad(){const h=$('hud');h.classList.remove('bad');void h.offsetWidth;h.classList.add('bad')},
 put(d){if(d==null)return;const s=AROW();s.classList.add('ar','in');s.style.rotate=[0,180,-90,90][d]+'deg';$('arw').append(s)},
 arrow(d){const s=$('arw').querySelector('.ar:not(.go)'),v=DIR[d];if(s){s.style.setProperty('--x',v[0]*150+'px');s.style.setProperty('--y',-v[1]*150+'px');s.classList.remove('in');s.classList.add('go');setTimeout(()=>s.remove(),240)}this.put(A.ar[A.k+1])},
 ring(k,x,y){const r=$('ring');if(k<0){r.classList.remove('on');return}if(x!=null){r.style.left=x+'px';r.style.top=y+'px';r.classList.add('on');$('hint').className=''}if(!k&&x==null){r.classList.remove('on');$('hint').className='on'}$('ringP').setAttribute('stroke-dasharray',(k*100).toFixed(1)+' 200');$('bar').firstElementChild.style.transform='scaleX('+k.toFixed(3)+')'},
 pass(n){const g=S.g;$('giveN').textContent=g.t==='solo'?'撑过 '+g.r.c+' 个':n;$('giveT').textContent=g.t==='solo'?'引线长回来一点':'手机递过去'},
 boom(g){const b=$('boom');b.classList.toggle('on',!!g);if(!g)return;$('bmN').textContent=g.t==='solo'?'撑了 '+g.r.c+' 个':nameOf(g.ls);$('bmT').textContent=g.t==='solo'?(g.r.c>=S.best&&g.r.c?'最高纪录':'最高 '+S.best+' 个'):g.t==='duo'?'这一局输了':g.ch>=0?'第 2 名':'出局';fits()},
 win(k){const w=$('win');if(k===1){$('winN').textContent=nameOf(S.g.ch);w.classList.add('on');fits()}else{w.classList.remove('on');$('panel').classList.add('won');B.dataset.w=1;measure()}}};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(el('h2',null,t));if(s)h.append(el('p',null,s));return h};
const acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
let showNm=false;
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const chips=(a,f)=>{const d=el('div','liv');for(const i of a)d.append(el('span',null,f(i)));return d};
const VIEW={
 home(p){const g=S.g,t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';t2.width=1031;t2.height=368;p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()});
  const re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));tg.textContent=showNm?'收起名字':S.n===1?'改名字':'照座位写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));st.textContent=S.n===1?'一个人练手':CJK[S.n-1].replace('二','两')+'个人开始';measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));const st=btn('','pri',()=>{if(busy)return;sfx.swish();start(S.n)});
  p.append(el('p','lead','一台手机，围成一圈传。引线一直烧，做完一个小动作才能传走。炸在谁手上，谁出局。'));const row=el('div','set');row.append(el('span','sl','几个人'),sg);p.append(row,tg,nm);if(g)p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();cutTo(()=>{fresh();enter()})}),acts(st));else p.append(st);if(g)st.className='';re()},
 out(p){const g=S.g,w=g.ls;if(g.t==='solo'){const n=g.r.c;p.append(head('撑了 '+n+' 个',n&&n>=S.best?'最高纪录':'最高 '+S.best+' 个'),btn('再来一次','pri',()=>{sfx.swish();next()}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})));return}
  p.append(head(nameOf(w)+' 炸了',g.t==='duo'?'':'出局，还剩 '+g.al.length+' 个人','bad'));
  if(g.t==='duo'){const c=el('div','sc');[0,1].forEach(i=>{const d=el('p');d.append(el('b',null,nameOf(i)),el('strong',null,g.sc[i]));if(i)c.append(el('i',null,':'));c.append(d)});p.append(c)}else p.append(chips(g.al,nameOf));
  p.append(btn(g.t==='duo'?'再来一局':'下一轮','pri',()=>{sfx.swish();next()}),acts(btn(g.t==='duo'?'换人数':'结束','',()=>{sfx.ui();goHome(true)})))},
 champ(p){const g=S.g,h=head(nameOf(g.ch)+' 赢了',g.n+' 个人里，只有你没有炸');p.append(h);const l=el('div','list'),o=g.out.slice().reverse();o.forEach((x,i)=>{const r=el('p','row');r.append(el('b',null,nameOf(x)),el('strong',null,'第 '+(i+2)+' 名'));l.append(r)});p.append(l,btn('再玩一次','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})));fadeList(l)}};
// 名单太长要往下滑：最下面淡出去，看得出还有
function fadeList(l){const f=()=>l.classList.toggle('more',l.scrollTop+l.clientHeight<l.scrollHeight-4);l.addEventListener('scroll',f,{passive:true});requestAnimationFrame(f)}
function goHome(end){if(busy&&mode!=='ready')return;if(end){S.g=null;save()}sfx.fuse(false);awake(false);cutTo(()=>{fresh();setM('home')})}
function setM(m){mode=m;B.dataset.m=m;delete B.dataset.w;const p=$('panel'),g=S.g;p.replaceChildren();p.dataset.k=m;p.classList.remove('won');VIEW[m]&&VIEW[m](p);const k=m+(g?g.ph:'');if(k!==uiKey&&VIEW[m]){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=k;if(m!=='blow')$('boom').classList.remove('on');$('win').classList.remove('on');if(m!=='act')ui.ring(-1);
 if(m==='pass'){A.air=0;$('padT').textContent='按这里接';ui.pass(nameOf(g.at));if(A.wait<0)$('giveT').textContent='接着玩'}
 if(m==='ready'){$('tag').textContent=g.t==='solo'?'最高 '+S.best+' 个':g.t==='duo'?'第 '+g.rd+' 局　'+g.sc[0]+' : '+g.sc[1]:'第 '+g.rd+' 轮　还有 '+g.al.length+' 个人';$('who').textContent=g.t==='solo'?'一个人练手':nameOf(g.at)+' 先来';$('actT').textContent=g.t==='solo'?'每做完一个动作，引线会长回来一点':'抽到你开始，然后传给 '+nameOf(nextOf(g));$('padT').textContent='点火'}
 measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1800)}
// —— 镜头 ——
const FR={x:0,y:0,w:1,h:1},CB={eye:[0,1.02,6.25],tgt:[0,1.3,0],fov:.58,sx:0,sy:0,ok:false};
function measure(){const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;FR.x=0;FR.y=0;FR.w=w;FR.h=h;if((mode==='ready'||mode==='light')&&!wide()&&h<760){FR.y=(760-h)*.24;FR.h=h-FR.y}if(!has||mode==='boot'||(mode==='champ'&&!pe.classList.contains('won')))return;if(wide())FR.w=Math.max(200,p.left+24);else{const t=mode==='home'?($('ttl').getBoundingClientRect().bottom||60)-6:mode==='champ'?0:48;FR.y=t;FR.h=Math.max(140,p.top+30-t)}}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2,D0=6.25;
function camera(dt){const w=G.cw||innerWidth,h=G.ch||innerHeight,as=w/h,q=calm.matches?0:1,fw=FR.w/w,fh=FR.h/h,sx=(FR.x+FR.w/2)/w*2-1,sy=1-(FR.y+FR.h/2)/h*2;let W=1.56,H1=3.73,cy=1.30,ex=.07*Math.sin(V.t*.37)*q,ey=1.02+.03*Math.sin(V.t*.29)*q,k=6;
 if(mode==='home'||mode==='boot'){const z=wide()?0:clamp((330-FR.h)/110);W=mix(1.75,1.2,z);H1=mix(2.95,2.12,z);cy=mix(1.36,.96,z);ex=.42*Math.sin(V.t*.21)*q;ey=1.12+.08*Math.sin(V.t*.17)*q;k=2.2}else if(mode==='out'){W=1.7;H1=2.0;cy=.78;ex=.34*Math.sin(V.t*.23+1)*q;ey=1.18;k=1.8}else if(mode==='champ'){W=1.7;H1=A.win>1?3.0:3.62;cy=A.win>1?1.5:1.62;ex=.20*Math.sin(V.t*.25)*q;ey=1.25;k=2.6}
 else if(as>1){H1=3.35;cy=1.22}
 const fv=2*Math.atan(Math.max(H1/2/(D0*fh),W/2/(D0*as*fw))),E=CB.ok?1-Math.exp(-k*dt):1;CB.ok=true;const e=[ex,ey,D0],t=[0,cy,0];for(let i=0;i<3;i++){CB.eye[i]=mix(CB.eye[i],e[i],E);CB.tgt[i]=mix(CB.tgt[i],t[i],E)}CB.fov=mix(CB.fov,fv,E);CB.sx=mix(CB.sx,sx,E);CB.sy=mix(CB.sy,sy,E);
 V.tgt=CB.tgt.slice();V.fov=CB.fov;V.sx=CB.sx;V.sy=CB.sy;const pu=mode==='champ'?.075*EZ.io(clamp((A.wt-.4)/6)):A.push+(mode==='act'||mode==='pass'?A.ten*.02:0);V.eye=V3.mix(CB.eye,CB.tgt,pu);A.shake*=Math.exp(-dt*6);A.shT+=dt*27;const am=A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll=nz1(A.shT*.7,3)*A.shake*.45;V.vig=mix(V.vig,.56+.14*A.ten,1-Math.exp(-dt*4))}
let last=0,diT=0;
function dustIdle(dt){diT-=dt;if(diT>0||PT.length>260)return;diT=.14;emit({x:R(-1.4,1.4),y:R(.1,3.2),z:R(-1.4,1.8),vx:R(-.03,.03),vy:R(-.02,.05),vz:R(-.03,.03),k:0,s:R(.004,.009),c:[.95,.55,.22],a:.6,L:R(4,7),dr:.1,fi:1.5,fo:2})}
function step(dt){V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}fuseStep(dt);actStep(dt);motion(dt);fuseFx(dt);champStep(dt);const d=dt*A.ts;stepP(d);stepS(d);dustIdle(dt);camera(dt)}
// 细的门环到了，等到这几个不赶时间的画面才换上
const CALM=['home','ready','champ'];
function frame(t){const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));step(dt);draw();pace(raw)}requestAnimationFrame(frame)}
// —— 手指 ——
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;if(mode==='champ'&&A.win===1&&A.wt>2.6){winPanel();return}if(mode!=='act')return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}down(e.clientX,e.clientY,e.pointerId)});
cv.addEventListener('pointermove',e=>{const L=e.getCoalescedEvents&&act&&mode==='act'&&A.press?e.getCoalescedEvents():null;if(L&&L.length)for(const q of L)move(q.clientX,q.clientY,e.pointerId);else move(e.clientX,e.clientY,e.pointerId)});
const upE=e=>up(e.pointerId);addEventListener('pointerup',upE);addEventListener('pointercancel',upE);
$('pad').addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();audioOn();padGo()});
function padGo(){if(mode==='ready')light();else if(mode==='pass')catchIt()}
$('pad').addEventListener('click',e=>{if(e.detail===0){audioOn();padGo()}});
for(const k of['touchstart','touchmove','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.target.id==='pad')&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function setSnd(on){S.snd=on?1:0;save();const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关');audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();sfx.ui();goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：空格拍、按住、点火、接；方向键划；数字键点金币
const KID=-7;let kSp=false;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.target.closest&&e.target.closest('input'))return;const sp=e.code==='Space'||e.code==='Enter',ar={ArrowUp:0,ArrowDown:1,ArrowLeft:2,ArrowRight:3}[e.code];if(sp&&(mode==='ready'||mode==='pass')){if(e.repeat)return;e.preventDefault();audioOn();padGo();return}if(mode!=='act')return;const a=act().k;audioOn();
 if(sp){e.preventDefault();if(e.repeat)return;if(a==='pat')down(G.cw/2+R(-40,40),G.ch*.62,KID);else if(a==='hold'&&!kSp){kSp=true;const p=scr2([0,.76,.3]);down(p[0],p[1],KID)}}
 else if(ar!=null){e.preventDefault();if(a==='swipe'&&!e.repeat)swipe(ar);else if(a==='spin'&&ar>1&&!e.repeat){A.press=null;A.vr=clamp(A.vr+(ar===3?9:-9),-26,26)}}
 else if(a==='coin'&&/^(Digit|Numpad)[1-6]$/.test(e.code)&&!e.repeat){const c=CN.find(c=>c.o<0&&c.k===+e.code.slice(-1)-1);if(c&&A.lock<=0)coin(c)}});
addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter'){kSp=false;up(KID)}});
addEventListener('resize',()=>{measure();if(mode==='act'){const k=act().k;if(k==='ember'||k==='coin')setTimeout(()=>{if(mode==='act'&&act().k===k)relay()},420)}});
// 转了手机：火星和金币重新摆一次，不会跑到画面外面
function relay(){if(!EMB.length&&!CN.length)return;const n=EMB.length?EMB.filter(e=>e.on):CN.filter(c=>c.o<0),q=spots(6),z=EMB.length?.62:.78;n.forEach((o,i)=>{o.p=unp(q[i][0],q[i][1],z);if(o.g)for(const p of o.g){p.x=o.p[0];p.y=o.p[1];p.z=o.p[2]}})}
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){if(A.press)up(A.press.id);save()}});
// 开机先把每一种东西都画一次，第一次炸的时候才不会卡
function warm(){const g=S.g;H.on=1;H.lit=1;H.hot=.5;H.gl=1;PK.on=1;PK.k=.8;PK.g=1;CP.on=1;CP.p=[0,1,.6];DR.o=.5;DR.light=1;V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.dg=.1;BL.i=1;PL[0]=PL[1]=.5;for(let k=0;k<6;k++)emit({k,y:1,z:.5,a:.01,l:.1,L:1,s:.05,c:[1,1,1]});shred(0,1,.5,0,0,0);CN.push({k:0,p:[0,1,.8],s:1,t:1,o:-1,sh:0,ry:0,M:M4.T(0,1,.8)});draw();H.lit=0;H.hot=0;fresh(true);S.g=g;draw()}
async function boot(){$('bSnd').setAttribute('aria-pressed',!!S.snd);$('bSnd').setAttribute('aria-label',S.snd?'声音：开':'声音：关');const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 picZ([]);
 try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g;if(g&&g.ph!=='ready'&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4)enter();else setM('home');requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
