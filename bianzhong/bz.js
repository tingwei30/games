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
// ===== 画面 1：底子（从「将军回头」搬来）：光、影子、金子的反光、粒子、气浪、最后合成 =====
// 坐标：x 向右，y 向上，z 朝镜头；地面 y=0，1 个单位 1 米。钟架在 z=0，正面朝 +z
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（半径写负的 = 只照亮，不留倒影）；uFc：火把现在的颜色 × 多亮 ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC,uFc;uniform vec2 uRg;uniform sampler2D uNz,uEv;float gF=1.;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xy;if(d.z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.4375+.5;}
vec3 env(vec3 d,float f){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;vec4 t=textureLod(uEv,oc(d),min(log2(1.+f*50.),5.));return(t.rgb*uAmb+t.a*uFc*gF)*4.;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(uLp[i].w==0.)continue;vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.3;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
vec2 sm(vec2 p){return textureLod(uNz,p,2.8).xy-.5;}
vec3 trs(vec3 p,vec3 w){return textureLod(uNz,p.yz,2.8).xyz*w.x+textureLod(uNz,p.zx,2.8).xyz*w.y+textureLod(uNz,p.xy,2.8).xyz*w.z-.5;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
// 四周的灯：开机时算一次，存成一张图。半夜的石巷：两边火把（存在 A，会一闪一闪）、手上提的灯照着正面、头顶一点冷冷的月光
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec4 env0(vec3 d,float f){
 vec3 L=mix(vec3(.0120,.0078,.0050),vec3(.0062,.0068,.0088),smoothstep(-.45,.45,d.y));
 L+=vec3(1.,.74,.46)*.045*bx(d,-4.,6.,vec2(1.1,.70),.55+f);                 // 正面一大片很淡的暖光
 L+=vec3(1.,.85,.58)*4.6*bx(d,-31.,36.,vec2(.22,.17),.045+f);               // 左前上方一盏大的
 L+=vec3(1.,.80,.52)*1.6*bx(d,-14.,6.,vec2(.045,.24),.05+f)+vec3(1.,.78,.50)*1.0*bx(d,13.,-8.,vec2(.028,.24),.04+f)+vec3(1.,.82,.56)*1.2*bx(d,3.,24.,vec2(.22,.034),.04+f);
 L+=vec3(1.,.90,.72)*2.6*bx(d,36.,24.,vec2(.030,.42),.025+f);
 L+=vec3(1.,.86,.62)*1.6*bx(d,-2.,60.,vec2(.42,.040),.03+f);
 L+=vec3(.46,.62,.95)*1.9*bx(d,-158.,54.,vec2(.34,.14),.08+f)+vec3(.46,.62,.95)*1.2*bx(d,152.,36.,vec2(.07,.40),.07+f);   // 背后上面的月光，勾出肩膀和头顶
 L+=vec3(1.,.70,.40)*.9*bx(d,-6.,-42.,vec2(.30,.05),.05+f)+vec3(1.,.70,.40)*.6*bx(d,24.,-55.,vec2(.22,.04),.05+f);         // 湿的石板映上来的
 // 两边的火把，越远越小
 float h=0.;for(int s=0;s<2;s++){float sg=s==0?-1.:1.;for(int i=0;i<4;i++){float fi=float(i),az=sg*(50.+26.*fi),el=20.-4.*fi;h+=(3.4-.5*fi)*bx(d,az,el,vec2(.060-.008*fi,.15-.02*fi),.05+f)+.55*bx(d,az,-el-10.,vec2(.05,.22),.07+f);}h+=.20*bx(d,sg*84.,4.,vec2(.75,.40),.35+f);}
 return vec4(L,h);}
void main(){vec2 p=(u*2.-1.)/.875;if(abs(p.x)>1.)p=vec2(sign(p.x)*2.-p.x,-p.y);if(abs(p.y)>1.)p=vec2(-p.x,sign(p.y)*2.-p.y);float z=1.-abs(p.x)-abs(p.y);if(z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=env0(normalize(vec3(p.x,p.y,z)),uF)*.25;}`;
// 影子：一张，只包住看得到的那一小块
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.006||s.y<.004||s.x>.994||s.y>.996||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(S,.0020+.0030*(1.-nl),sf);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1)*so;
 c+=s.alb*(mix(vec3(.082,.038,.022),vec3(.066,.069,.086),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
 c+=uKeyC*nl*sh*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.5);
 return c+s.em;}`;
// 金子：四周的灯、主光、火。角落里照到的是别的金子，不是黑，是暗暗的橘红。ao 遮蔽，sf 影子多糊
const GLD=`float gL=1.;vec3 gO=vec3(0.),gK=vec3(.050,.0150,.0022),gE=vec3(1.,.80,.46);   // gO 往外是哪一边（0 = 四面都空）；gK 角落里照到什么颜色；gE 斜斜看过去的颜色
vec3 gold(vec3 N,vec3 V,vec3 w,vec3 S,vec3 F0,float ro,float ao,float sf){ro=clamp(ro,.07,.75);{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=nl>0.?shadow(S,.0010+.0018*(1.-nl),sf):0.;vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=F0+(max(gE*(1.-ro),F0)-F0)*fr*.8;
 float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);vec3 dk=gK*uAmb;if(dot(gO,gO)>.1){float k=dot(R,gO);so*=mix(.08,1.,smoothstep(-.35,.50,k));dk=dk*.55+env(R-gO*2.*min(k,0.),.34)*F0*mix(F0,vec3(.86,.72,.50),.45)*.29;}vec3 E=mix(dk,env(R,ro*.62),so);
 vec3 c=F*(E+lan(w,R,ro)*2.1*ao*gL)+F*dif(w,N)*.20*ao;return c+uKeyC*nl*sh*F*(ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25)+.014)*mix(ao,1.,.35);}
// 太亮的地方压一压，留住金色，不要变成白的
vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),hb=smoothstep(.30,1.2,mx)*smoothstep(6.,3.,mx);c*=vec3(1.,mix(1.,.93,hb),mix(1.,.80,hb));return c/(1.+max(mx-1.4,0.)*.16);}
float hA(float y){return .5+.5*exp(-max(y,0.)*.5);}`;
const FS0=HEAD+`void main(){}`;
// —— 小东西：0 光点 1 金箔 2 烟 3 火花（顺着飞的方向拉长） 4 火团 5 光圈 ——
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;uniform vec2 uBy;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=aF.w>2.5&&aF.w<3.5?smoothstep(1.6,5.2,q.w):smoothstep(.35,1.3,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
 if(t>2.5&&t<3.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(S/q.w+1e-5),1.,26.);e.x*=st;e.y*=.55;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5||t>3.5&&t<4.5)k.z=(aD.y+S*dot(e,uBy)+.01)/(S*.8*(abs(uBy.x)+abs(uBy.y))+.02);
 q.xy+=e*S*vec2(uAs,1.);if(aG.w>0.){vec4 z=uVP*vec4(aD.xyz-vec3(uVP[0][3],uVP[1][3],uVP[2][3])*aG.w,1.);if(z.w>.3)q.z=z.z/z.w*q.w;}gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;uniform vec2 uBy;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5){float s=k.y,an=atan(u.y,u.x),r=max(abs(u.x*.96+u.y*.22),abs(u.y*.90-u.x*.26))+.07*sin(an*3.+s*5.)+.05*sin(an*7.+s*9.),a=smoothstep(.80,.72,r)*c.a,q=u.x*cos(s*3.)+u.y*sin(s*3.),w=u.x*sin(s*2.3)-u.y*cos(s*2.3),g=abs(fract(q*.8+.22*sin(w*3.+s*4.)+s)-.5)*2.;o=vec4(c.rgb*(mix(vec3(.10,.050,.014),vec3(.78,.50,.17),g*g)+vec3(.55,.44,.24)*smoothstep(.80,1.,g))*a,a);}
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.42);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x)*.62;o=vec4(c.rgb*c.a*a,0.);}
 else if(t<4.5){float T=c.r;vec2 v=u*(1.+.25*T);float n=texture(uNz,v*.23+k.y+vec2(0.,T*.06)).w*.56+texture(uNz,v*.61-k.y*1.7).w*.30+texture(uNz,v*1.5+k.y*2.3).w*.14;float a=smoothstep(1.,.18,d)*smoothstep(.34,.58,n+.40*(1.-d)*(.40+T*.60)-.10)*c.a*smoothstep(0.,.6,k.z);float h=clamp(T*(1.18-.62*d)*(.16+1.62*smoothstep(.30,.72,n)),0.,1.25);vec3 e=vec3(3.5*h*h+.25*h,1.62*h*h*h,.50*pow(h,5.));o=vec4((e+vec3(.020,.015,.013)*(1.-T))*a,a*mix(.94,.86,T));}
 else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
// —— 最后合成 ——
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uWv,uCr;uniform sampler2D uCk;uniform vec2 uRc,uKp[6];uniform float uFd,uKn;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
 // 屏幕裂开：每一块玻璃把后面的画面推歪一点；刀尖穿出来的那一截在玻璃前面，不歪也不裂
 float cb=0.,cd=0.,ct=0.,ks=0.;if(uCr.x>.002){float kd=9.;if(uKn>.5){float sg=9.;for(int i=0;i<6;i++){vec2 a=uKp[i],e=(uKp[(i+1)%6]-a)*vec2(uAs,1.),p=(u0-a)*vec2(uAs,1.);sg=min(sg,(e.x*p.y-e.y*p.x)/max(length(e),1e-4));}kd=-sg;}float on=smoothstep(-.0008,.0012,kd);ks=on*exp(-max(kd,0.)*46.)*uKn;float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x*on;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.075*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
 if(uRad>.001){vec2 d=(u-uRc)*uRad*smoothstep(.10,.55,length((u-uRc)*vec2(uAs,1.))/max(uAs,1.));float j=h21(gl_FragCoord.xy+fract(uT*7.)*83.),W=0.;c=vec3(0.);for(int i=0;i<22;i++){float f=(float(i)+j)/22.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=tm(c);{float y=max(c.r,max(c.g,c.b)),w=smoothstep(.02,.30,(c.r-c.b)/(y+.02))*step(c.b,c.g)*(1.-smoothstep(.04,.55,y));c*=mix(vec3(1.),vec3(1.05,.875,.70),w);}c=pow(c,vec3(1./2.2));
 c*=1.-.60*ks;c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*vec3(.20,.145,.075);c*=1.-.72*cd;c+=cb*vec3(.95,.82,.60)*.62*(1.-.5*c);
 c=mix(c,c*c*(3.-2.*c),.30);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c*uFd,1.);}`;
// 细纹：开机时算一次，R G B 高低起伏，A 云雾；四边接得起来
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

// 浮雕：把字和花纹的图变成 RG 斜度、B 高低、A 抹开的高低（凹下去的地方要暗一点）
const FRL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uG;void main(){vec3 r=vec3(0.);vec2 k=vec2(0.);float w=0.,b=0.,v=0.;for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){vec2 d=vec2(x,y);float g=exp(-dot(d,d)*uG),s=texture(uS,u+d*uP).r;r+=vec3(s*d,s)*g;w+=g;g=exp(-dot(d,d)*.09);s=texture(uS,u+d*uP*2.).r;b+=s*g;k+=s*d*g;v+=g;}
 r/=w;o=vec4(clamp((r.xy*uG*2.*4.*.72+k/v*.09*2.*4.*1.1)*.5+.5,0.,1.),r.z,b/v);}`;
function relief(src,w,h,sg,wrap,p){const s=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,s);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,gl.RGBA8,w,h);const f=fboT(t);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,w,h);gl.useProgram(p.p);bindT(p,'uS',0,s);gl.uniform2f(p.u.uP,1/w,1/h);gl.uniform1f(p.u.uG,.5/(sg*sg));quad();gl.deleteFramebuffer(f);gl.deleteTexture(s);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return t}

// 固定的随机数：每次开机、每台手机长得一模一样
const sdr=s=>()=>{s=(s*16807)%2147483647;return(s-1)/2147483646};
// 转向（四元数）
const Q={ax:(v,a)=>{const s=Math.sin(a/2);return[v[0]*s,v[1]*s,v[2]*s,Math.cos(a/2)]},mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 up(n){const l=Math.hypot(n[2],n[0])||1e-6;return l<1e-5?(n[1]>0?[0,0,0,1]:[1,0,0,0]):Q.ax([n[2]/l,0,-n[0]/l],Math.acos(clamp(n[1],-1,1)))},     // 把朝上的转到朝 n
 rot(q,v){const t=V3.x(q,v).map((x,i)=>x+q[3]*v[i]),c=V3.x(q,t);return[v[0]+2*c[0],v[1]+2*c[1],v[2]+2*c[2]]}};
// —— 粒子 ——
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PRD=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0,pl:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
// —— 开机 ——
const SHW=2048,SHH=2048;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
// 影子：显卡自己会比对深浅。少数手机不会，会全黑。开机先试一次，不行就换成自己比
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
// ===== 画面 2：每样东西长什么样子 =====
const cv2=(w,h,bg='#000')=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d',{willReadFrequently:true});if(bg){k.fillStyle=bg;k.fillRect(0,0,w,h)}k.fillStyle=k.strokeStyle='#fff';k.lineCap='round';k.lineJoin='round';return[c,k]};
const FNT='"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
// 九口钟上的大字，排成 3×3 一张图
function numCv(){const[c,k]=cv2(768,768);k.textAlign='center';k.textBaseline='middle';k.font='900 206px '+FNT;k.lineWidth=7;[...'一二三四五六七八九'].forEach((g,i)=>{const x=128+(i%3)*256,y=132+Math.floor(i/3)*256;k.strokeText(g,x,y);k.fillText(g,x,y)});return c}
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：[金字多亮, 第几口（刻什么字）, 花纹错开, 多暗] ——
const BI={bel:0,big:1,bem:2,fig:3,pst:4,mal:5,rop:6,rpe:7,col:8,lan:9,gat:10};
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec4 l=vec4(aP,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);vec3 n=octd(aN);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=int(aC.z*255.+.5);vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 老青铜 1 磨亮的金 2 黑漆 3 石头 4 朱漆 5 绳子、穗 6 大钟里面的铭文 7 灯罩
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uPq,uFg;uniform sampler2D uTx;uniform float uGo;   // uMr 倒影那一遍；uPq 钟正面空牌的中心 y、宽、高；uFg 远的地方多雾；uGo 大钟里面的铭文多亮
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
vec3 amb(vec3 N){return mix(vec3(.066,.038,.022),vec3(.052,.054,.062),N.y*.5+.5)*uAmb;}
float gR=0.;vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.15+cc*1.2+.42*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.055,.024,.0095),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,gR+mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
// 老铜：底是黑褐色的氧化层，凸的地方磨得发金，凹的地方黑垢加一点铜绿
vec3 brz(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx,float cl){vec3 P=vL*1.35+vG.z*.37;float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5,f2=trs(P*.7,w3);
  float rub=clamp(.95*cx+.80*smoothstep(.47,.62,a)*.45+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10-cl*.22,0.,1.);rub=smoothstep(.10,.72,rub);float gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.),pt=smoothstep(.46,.80,gr*(.45+1.1*tw(P*1.1+.6,w3)));
  vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),max(rub,vB==0?vG.x*.35*A:0.));F0=mix(F0,vec3(.030,.017,.010),smoothstep(.25,.85,gr)*.9);vec3 n=toW(normalize(B+f1*(.050+.05*cl)+f2*.055));gK=vec3(.020,.0085,.0035);gE=vec3(.95,.72,.42);
  vec3 q=gold(n,V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);if(pt>.01){Sf s;s.alb=vec3(.050,.115,.082);s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=.66;s.ao=A;q=mix(q,lit(s,vW,vS,1.6),pt*.55);}return q;}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vM+.5);bool bl=vB==0;float gw=vG.x;
 if(m==0){c=brz(B,V,w3,A,cc,cx,0.)*(bl?1.28:1.);
  // 正面刻的大金字：平常是错金，敲到的时候从里面亮起来
  if(bl&&B.z>.55){vec2 q=vec2(vL.x/uPq.y+.5,.5-(vL.y-uPq.x)/uPq.z);if(all(greaterThan(q,vec2(.02)))&&all(lessThan(q,vec2(.98)))){float id=floor(vG.y+.5);vec2 z=(q+vec2(mod(id,3.),floor(id/3.)))/3.;vec4 t=texture(uTx,z);float tx=smoothstep(.38,.58,t.b);vec3 g1=toW(normalize(B+vec3(t.rg-.5,0.)*vec3(2.4,-2.4,0.)));gK=vec3(.05,.018,.003);c=mix(c*(1.-.45*smoothstep(.05,.5,t.a)*(1.-tx)),gold(g1,V,vW,vS,vec3(1.,.640,.190),.20,1.,1.6)*1.55+vec3(.42,.21,.045)*.55+vec3(1.,.66,.26)*gw*2.6,tx);c+=vec3(1.,.55,.16)*gw*.55*smoothstep(.0,.55,t.a)*(1.-tx);}}}
 else if(m==1){c=gld(B,V,w3,vL*(bl?1.6:.9)+vG.z*.3,A,cc,cx);if(bl)c+=vec3(1.,.60,.20)*gw*1.05*(.4+.6*A);}
 else if(m==2){float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0066,.0050,.0043)*(.7+.6*b);s.F0=vec3(.055);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.04));s.ro=.17+.12*b;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==3){ // 石础
  vec3 P=vW*.6;float a=tw(P*.55,w3),b=tw(P*1.9+a*.3,w3),g=tw(P*6.7,w3);vec3 f=tri(P*3.1,w3)-.5;Sf s;s.alb=mix(vec3(.040,.037,.034),vec3(.150,.136,.118),clamp(.5+2.2*(a-.5)+1.3*(b-.5)+.6*(g-.5),0.,1.))*(1.-.6*cc)*(1.+.35*cx);s.F0=vec3(.040);s.em=vec3(0.);s.N=toW(normalize(B+f*.32+trs(P*1.3,w3)*.25));s.ro=.42;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 朱漆：深，亮的只有反光
  float a=tw(vL*.8,w3),b=tw(vL*5.,w3);Sf s;s.alb=mix(vec3(.150,.0120,.0072),vec3(.066,.0054,.0040),a)*(.8+.4*b)*(1.-.55*cc);s.F0=vec3(.050);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.7,w3)*.05));s.ro=.20+.12*b;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==5){ // 麻绳、灯穗
  float a=tw(vL*3.,w3),b=tw(vL*19.,w3);Sf s;s.alb=(vB==9?mix(vec3(.22,.016,.010),vec3(.10,.008,.006),a):mix(vec3(.36,.235,.115),vec3(.17,.100,.046),a))*(.55+.9*b)*(1.-.65*cc);s.F0=vec3(.035);s.em=vec3(0.);s.N=toW(normalize(B+(tri(vL*7.,w3)-.5)*.6));s.ro=.7;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==6){ // 大钟里面的铭文：罩下来以后，震动一圈一圈往上跑
  c=gld(B,V,w3,vL*.8,A,cc,cx)*.7;float h=vL.y,w=pow(.5+.5*sin(h*3.4-uT*4.2),2.);c+=vec3(1.,.55,.17)*uGo*(.42+.72*w)*(.35+.65*A);}
 else{ // 灯罩：里面的光透过来
  float b=tw(vL*2.2,w3);Sf s;s.alb=mix(vec3(.46,.34,.20),vec3(.62,.50,.33),b)*(.5+.5*A);s.F0=vec3(.04);s.em=vec3(1.,.50,.16)*(.75+.75*b)*(.40+.60*nv)*(uFc.r*(vB==10?.40:2.1));s.N=toW(normalize(B+trs(vL*2.,w3)*.05));s.ro=.5;s.ao=A;c=lit(s,vW,vS,1.7);}
 if(bl&&gw>.003)c+=vec3(1.,.62,.20)*gw*(.030+.34*pow(1.-nv,2.6))*A;
 if(vB==1&&m==0)c+=vec3(1.,.50,.14)*uGo*.05*A;
 {float k=pow(1.-nv,3.4)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(uFc*vec3(1.,.62,.24)*.55+vec3(.10,.14,.21)*uAmb)*k*(.20+.50*A)*(m==3||m==5?.25:.75);}   // 背后宫灯勾出来的边
 c*=mix(1.,.06,vG.w);
 {float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);c=mix(c,(uFc*.050+vec3(.0050,.0046,.0046))*mix(1.,.35,smoothstep(1.,5.,vW.y)),f);}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 天：月亮、薄云、星星（两道墙中间露出来的那一条；飞出去以后躺着看） ——
const FSK=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uF,uR,uU,uFc;uniform vec4 uPj,uMd;uniform float uT,uFl,uK;   // uMd 月亮在哪里、多大（正弦）
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl>.5)d.y=-d.y;float el=d.y;
 vec3 c=mix(vec3(.0100,.0082,.0076),vec3(.0030,.0036,.0058),smoothstep(0.,.55,el))+uFc*.016*exp(-max(el,0.)*5.);
 if(el>.02){vec2 g=d.xz/(.35+d.y)*30.,i=floor(g),f=fract(g)-.5;float h=h2(i);c+=vec3(1.,.95,.86)*.55*step(.90,h)*smoothstep(.12,.0,length(f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.7))*(.6+.4*sin(uT*(1.+h*3.)+h*40.));
  vec3 M=normalize(uMd.xyz),X=normalize(cross(vec3(0.,1.,.01),M)),Y=cross(M,X);if(dot(d,M)>0.){vec2 m=vec2(dot(d,X),dot(d,Y))/uMd.w;float r=length(m);vec3 mc=vec3(1.,.93,.78);c+=mc*(.060*exp(-max(r-1.,0.)*1.6)+.10*exp(-max(r-1.,0.)*8.))*smoothstep(.96,1.02,r);
   if(r<1.03){float z=sqrt(max(1.-r*r,0.));vec2 v=m/(.62+.38*z),s=v*.118+vec2(.37,.61);vec2 wp=(texture(uNz,s*1.7).xy-.5)*.060;float a=texture(uNz,s+wp).w,b=texture(uNz,s*2.9+.2).w,e=texture(uNz,s*7.1).x,mare=smoothstep(.44,.58,a*.80+b*.20+.05*m.y);c=mix(c,mc*(.95-.52*mare)*(.74+.34*b+.16*e)*(.72+.28*z)*1.25,smoothstep(1.02,.985,r));}}
  vec2 w=d.xz/(.22+d.y)*.16+vec2(uT*.0022,.1);float n=texture(uNz,w).w*.65+texture(uNz,w*2.7+.3).w*.35,k=smoothstep(.50,.72,n)*smoothstep(.02,.25,el);c=mix(c,vec3(.012,.0125,.0150)+vec3(.10,.095,.085)*exp(-length(d-M)*3.2),k*.72);}
 o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform float uK;void main(){o=vec4(textureLod(uS,u,0.).rgb*uK,0.);}`;
// —— 地面：磨亮的黑石，照得出钟和灯 ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW,vS;uniform mat4 uSM;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),0.,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+SHD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[12],uFg;uniform vec2 uRs;   // uRp 踩下去、落下来的水圈 x z 多久 多大
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;vec2 sz=vec2(1.05,1.05),q=p/sz;vec2 id=floor(q),f=(fract(q)-.5)*sz;float ed=min(sz.x*.5-abs(f.x),sz.y*.5-abs(f.y)),hh=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5),fd=1./(1.+D*D*.02);
 float jt=smoothstep(.030,.008,ed),n1=texture(uNz,p*.21+hh*.37).w,n2=texture(uNz,p*.73+hh).x,n3=texture(uNz,p*2.3).y,pd=.62+.38*smoothstep(.40,.56,texture(uNz,p*.13+.31).w*.7+n1*.3);   // pd 磨得多亮
 vec2 g=(texture(uNz,p*.9+hh).xy-.5)*.30*(1.-pd)*fd+(vec2(hh,fract(hh*7.3))-.5)*.045*(1.-pd)+normalize(f+1e-4)*jt*.35*fd*(1.-.7*pd)+(texture(uNz,p*.6+vec2(uT*.02,uT*.013)).xy-.5)*.035*pd;
 for(int i=0;i<12;i++){vec4 r=uRp[i];if(r.w<=0.)continue;vec2 e=p-r.xy;float d=length(e)+1e-3,x=d-r.z*1.1,k=r.w*exp(-r.z*2.4)*exp(-x*x*60.)*(1.-exp(-d*9.));g+=e/d*cos(x*34.)*k*.6;}
 vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),fr=pow(1.-nv,5.),ro=mix(.42,.05,pd);vec2 uv=gl_FragCoord.xy/uRs,s0=uv+vec2(N.x,-abs(N.z)*.25+N.z*.55)*vec2(.16,.42)*min(1.,2.2/D+.05);
 vec3 rf=vec3(0.);float W=0.,sp=mix(.075,.012,pd)*min(1.,D*.22+.25);for(int i=0;i<9;i++){float z=float(i)/8.-.5,k=1.-abs(z)*1.2;rf+=textureLod(uRf,clamp(s0+vec2(N.x*.05*z,z*sp*2.),vec2(.003),vec2(.997)),mix(2.4,.6,pd)).rgb*k;W+=k;}rf/=W;
 vec3 al=mix(vec3(.020,.018,.017),vec3(.060,.054,.048),clamp(.5+1.3*(n1-.5)+1.1*(n2-.5)+.7*(n3-.5)+.55*(hh-.5),0.,1.))*(1.-.75*jt)*mix(1.,.42,pd);float nl=max(dot(N,uKey),0.),sh=shadow(vS,.003,1.8);
 vec3 c=al*(mix(vec3(.060,.036,.022),vec3(.050,.052,.062),.8)*uAmb*1.2+dif(vW,N)*1.15+uKeyC*nl*sh*.32);c+=rf*(.085+.92*fr+.26*pd)*mix(.70,1.,pd)*(1.-.6*jt*(1.-pd));c+=lan(vW,reflect(-V,N),ro)*(.05+.95*fr)*.8;
 float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,uFc*.050+vec3(.0050,.0046,.0046),fg);o=vec4(c*uDim,1.);}`;
// ===== 画面 3：钟架摆在哪里、钟怎么晃、木槌、头上的大钟怎么罩下来、大殿、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,2,9],tgt:[0,2,0],fov:1.1,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.4],ca:0,vig:.44,sat:1.05,wv:[0,0,0,0],vp:null,ck:0,ckr:0,ckc:[.5,.5],kn:0,kp:new Float32Array(12),go:0,fg:.020,sk:0};   // go 大钟里面的铭文多亮
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const DG=PI/180;
// 钟架：三层，每一层三口。数字照电话键盘排：上面一二三、中间四五六、下面七八九；越下面越大、声音越低
const BS=[.72,.86,1.02],BX0=.925,RX=1.515,FH=1.52,BH=.10,HK=.17,BY=[0,0,FH+BH];BY[1]=BY[2]+BH+.07+BS[1]+HK;BY[0]=BY[1]+BH+.07+BS[0]+HK;const RT=BY[0]+BH+.08,RW=1.85;   // BS 每一层多大，BX0 左右隔多远，FH 铜人手掌多高，HK 钩子往下多少，BY 横梁多高，RT 整座多高，RW 一半多宽
const PIT=[6,7,8,3,4,5,0,1,2];                                               // 第几口钟是第几个音（0 最低）
const bellAt=i=>{const r=Math.floor(i/3);return{x:(i%3-1)*BX0,y:BY[r]-HK,s:BS[r]}};
// BE[i]：a 晃到几度、v 晃多快、g 金字多亮；MAL 木槌：敲哪一口、多久以前；BB 大钟：y 钟口多高、x z、sw 晃、cut 绳子断了、fr 绳子断了几丝（0–1）
const BE=Array.from({length:9},()=>({a:0,v:0,g:0})),MAL={on:false,i:4,t:9,p:[1.1,.6,1.2],q:0},BB={on:true,x:0,y:4.2,z:4,sw:0,sv:0,cut:0,fr:0,sk:0,rt:0},BIG=2.6;
let MK={plq:{c:[0,-.5,.25],w:.30,h:.30},hit:[0,-.84,.27],top:[0,0,0]},PV={};
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>12)RPL.shift()}
const FLK=Array.from({length:64},(_,i)=>[i*1.7%6.28,3.1+i*.37%2.3,7.3+i*.61%3.1]),flick=(i,t)=>{const f=FLK[i&63];return .90+.05*Math.sin(t*f[1]*.6+f[0])+.04*Math.sin(t*f[2]*.5+f[0]*2.)};
const COL=[],LAN=[];for(let k=0;k<4;k++)for(const s of[-1,1]){COL.push([s*2.95,-2.4-k*2.7]);COL.push([s*6.2,-3.7-k*2.7]);if(k<3)LAN.push([s*2.2,4.75,-1.5-k*2.7])}LAN.push([-2.75,4.6,1.9],[2.75,4.6,1.9]);
// 屋顶的梁：抬头看得到，绳子从那里吊下来
const CEI=[];for(let k=-3;k<=4;k++)CEI.push(M4.chain(M4.T(0,7.3,k*2.3+1.1),M4.S(3.6,3,3)));for(let k=-2;k<=2;k++)CEI.push(M4.chain(M4.T(k*2.6,7.9,1),M4.Y(PI/2),M4.S(5.2,3,3)));
// 敲：钟往后面晃，金字亮，敲的地方一点点金粉
function strike(i,p=1,k=1){const b=BE[i],q=bellAt(i),h=MK.hit;b.v+=1.9*p/Math.sqrt(q.s);b.g=Math.max(b.g,1.15*k);MAL.on=true;MAL.i=i;MAL.t=0;const X=q.x+h[0]*q.s,Y=q.y+h[1]*q.s,Z=h[2]*q.s;if(!calm.matches){for(let j=0;j<9*k;j++)emit({k:j%3?0:1,x:X,y:Y,z:Z+.03,vx:R1(-1,1),vy:R1(-.3,1.1),vz:R1(.1,1.1),g:2.2,dr:1.6,s:j%3?R1(.008,.018):R1(.010,.022),c:j%3?[2.2,1.3,.45]:[1.2,.8,.3],a:.9,L:R1(.3,.9),r:R1(0,6),w:R1(-9,9),fi:.004,fo:.4,fl:.02});emit({k:5,x:X,y:Y,z:Z+.05,s:.12*q.s,gr:1.9,gd:2.6,c:[.85,.52,.19],a:.55*k,L:.55,fi:.01,fo:.5,fl:-9})}}
function stepG(dt){for(const r of RPL)r.t+=dt;for(let i=0;i<9;i++){const b=BE[i],w=7.4/Math.sqrt(bellAt(i).s);b.v+=(-w*w*b.a-1.15*b.v)*dt;b.a+=b.v*dt;b.g*=Math.exp(-dt*1.9)}MAL.t+=dt;BB.sv+=(-6.5*BB.sw-.5*BB.sv)*dt;BB.sw+=BB.sv*dt;BB.sk*=Math.exp(-dt*3.2);
 if(!calm.matches&&Math.random()<dt*5)emit({k:0,x:R1(-2.4,2.4),y:R1(.2,4.4),z:R1(-2.5,2.2),vx:R1(-.06,.06),vy:R1(-.02,.07),vz:R1(-.05,.05),dr:.1,s:R1(.004,.009),c:[1.1,.72,.32],a:.5,L:R1(3,6),fi:1,fo:1.5,fl:-9})}
const KEY0=V3.nz([-.40,.78,.60]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,40),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

const NIN=90,IA=new Float32Array(NIN*16);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./bianzhong-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pwt=P(VWT,FWT);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];for(const p of H.parts)PV[p.name]=p.pivot;fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.tx=relief(numCv(),768,768,2.2,gl.CLAMP_TO_EDGE,G.prl);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},MOON=[-.34,.60,-1,.060];
const G0=[0,0,0,0],putM=(M,g=G0)=>{gl.vertexAttrib4f(3,M[0],M[4],M[8],M[12]);gl.vertexAttrib4f(4,M[1],M[5],M[9],M[13]);gl.vertexAttrib4f(5,M[2],M[6],M[10],M[14]);gl.vertexAttrib4f(6,g[0],g[1],g[2],g[3])};
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[1.95*ky,1.62*ky,1.22*ky],pr=M4.persp(V.fov,W/Hh,.06,60);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,I0=M4.I(),X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],ex=V.eye,ez=ex[2];skyT(W,Hh);
 const fi=1.05*clamp(V.bk,0,2)*(.96+.04*flick(3,t)),FC=[1*fi*.70,.62*fi*.70,.30*fi*.70];ST.dc=ST.tri=0;
 const SM=fitSM(boxQ(-2.0,2.0,0,RT+.1,-.45,.75),[0,2,0],.05);
 const TL=LAN.map(([x,y,z],i)=>({p:[x*.98,y-.42,z],i:flick(i,t),d:Math.abs(z-Math.min(ez-3.5,1.5))})).sort((a,b)=>a.d-b.d),LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{if(l.i>.005){LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3);return}const q=TL[j];LP.set([...q.p,.24],j*4);const k=q.i*V.bk*7.5*clamp(1.7-q.d*.10);LC.set([k,k*.60,k*.26],j*3)});
 let ni=0;const IS={},put=(n,m,g)=>{if(ni>=NIN)return;const o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=g[0];IA[o+13]=g[1];IA[o+14]=g[2];IA[o+15]=g[3]},grp=(n,f)=>{const a=ni;f();IS[n]=[a,ni-a]},Z0=[0,0,0,0];
 grp('bel',()=>BE.forEach((b,i)=>{const q=bellAt(i);put(0,M4.chain(M4.T(q.x,q.y,0),M4.X(b.a),M4.S(q.s)),[b.g,i,i*2.3+.4,0])}));
 grp('bem',()=>{BY.forEach((y,r)=>put(0,M4.T(0,y,0),[0,0,r*1.7,0]));for(const m of CEI)put(0,m,[0,0,.6,.35])});
 grp('fig',()=>put(0,M4.T(RX,0,0),Z0));grp('fig-',()=>put(0,M4.chain(M4.T(-RX,0,0),M4.S(-1,1,1)),Z0));
 grp('pst',()=>{for(const r of[0,1])for(const s of[-1,1])put(0,M4.chain(M4.T(s*RX,BY[r+1]+BH,0),M4.Y(s>0?0:PI),M4.S(1,BY[r]-BY[r+1]-2*BH,1)),[0,0,r+s,0])});
 grp('mal',()=>{if(!MAL.on)return;const q=bellAt(MAL.i),h=MK.hit,k=1-Math.exp(-MAL.t*7),b=clamp((MAL.t-.55)/.6);if(b>=1)return;put(0,M4.chain(M4.T(q.x+h[0]*q.s+.10*k+.5*b,q.y+h[1]*q.s-.10*k-.9*b*b,h[2]*q.s+.07+.62*k),M4.Z(-.42-.10*k),M4.X(.50*k-.15),M4.S(1.25)),[0,0,0,0])});
 grp('big',()=>{if(BB.on)put(0,M4.chain(M4.T(BB.x+.012*BB.sk*S(t*83),BB.y+BIG,BB.z+.012*BB.sk*S(t*71)),M4.X(BB.sw),M4.Z(BB.sw*.6),M4.Y(BB.rt)),[0,0,5.1,0])});
 grp('rop',()=>{if(BB.on&&!BB.cut)for(let k=0;k<3;k++)put(0,M4.chain(M4.T(BB.x,BB.y+BIG,BB.z),M4.X(BB.sw),M4.Z(BB.sw*.6),M4.T(0,k+1-.02,0)),Z0)});
 grp('rpe',()=>{if(BB.on&&BB.cut)put(0,M4.chain(M4.T(BB.x,Math.min(BB.y+BIG+.45,7.2),BB.z),M4.X(PI),M4.X(BB.sw)),Z0)});
 grp('col',()=>COL.forEach(([x,z],i)=>put(0,M4.chain(M4.T(x,0,z),M4.Y(i*1.3)),[0,0,i,0])));grp('lan',()=>LAN.forEach(([x,y,z],i)=>put(0,M4.chain(M4.T(x,y,z),M4.Z(.02*S(t*.7+i*1.9))),Z0)));grp('gat',()=>put(0,M4.T(0,0,-12.4),Z0));
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.rg||0),Math.sin(V.rg||0));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx||G.nz);u.uGo&&gl.uniform1f(u.uGo,V.go);u.uPq&&gl.uniform4f(u.uPq,MK.plq.c[1],MK.plq.w,MK.plq.h,0);u.uFg&&gl.uniform4f(u.uFg,11,V.fg,0,0);return u};
 const inst=(m,n,k=n)=>{const[a,c]=IS[k]||[0,0],r=m.rg[n];if(!c||!r)return;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c};
 const men=m=>{gl.bindVertexArray(m.vi);for(const n of['bel','bem','fig','pst','mal'])inst(m,n);gl.frontFace(gl.CW);inst(m,'fig','fig-');gl.frontFace(gl.CCW)},room=m=>{gl.bindVertexArray(m.vi);for(const n of['big','rop','rpe','col','lan','gat'])inst(m,n)},all=m=>{men(m);room(m)};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}for(const[x,y,z]of LAN){const k=V.bk*.55;PA.set([x,y-.42,z,.62,1.0*k,.52*k,.18*k,.55,0,0,0,0,0,0,1,.2],pn*16);pn++}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=(fl)=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform3fv(u.uFc,FC);gl.uniform4fv(u.uPj,PJ);gl.uniform4f(u.uMd,MOON[0],MOON[1],MOON[2],MOON[3]);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uK,V.sk??1);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);men(G.ml);gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
 {const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);all(G.ml);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);all(M);gl.disable(gl.CULL_FACE);
 {const u=com(G.pwt,vp);gl.uniform4f(u.uWr,16,0,Math.max(ez+3,8),-12.6);const R8=new Float32Array(48);RPL.forEach((r,i)=>R8.set([r.x,r.z,r.t,r.a],i*4));gl.uniform4fv(u.uRp,R8);gl.uniform2f(u.uRs,W,Hh);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 flat(vp,V.eye);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);bindT(G.pc,'uCk',2,G.ck||G.nz);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);gl.uniform1f(c.uKn,V.kn);gl.uniform2fv(c.uKp,V.kp);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头 ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(V.eye[1]<.32)V.eye[1]=.32;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
/* 编钟的声音。全部当场算出来，没有录音档。
   半夜的大殿，很空，回声很长。主角是九口青铜编钟：木槌碰上去那一点「嗒」，合瓦形的钟只有短而清的一个主音，
   上面的泛音照真的钟（不是整数倍），每个音都是两个很近的频率慢慢打架。
   敲错 bad() 以后所有声音 .36 秒内收光，真的静，等 snap()；大钟落地 boom() 以后人在钟里面，out() 才出来。
   HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag() */
class ZSnd{
  static HIT={ui:.01,card:.01,swish:.09,tick:.01,draw:.012,your:.01,bell:.002,add:.02,rope:.28,calm:.06,bad:.002,snap:.012,boom:.05,out:.1,win:.8,long:.106,rec:.006};
  /* 九口钟：宫商角徵羽宫商角徵，几赫 */
  static F0=[1,9/8,5/4,3/2,5/3,2,9/4,5/2,3].map(r=>220*r);
  /* 每一口多大声：弄到听起来一样重 */
  static BG=[.99,1.05,.98,1.00,1.21,.87,.89,1.09,.95];
  /* 每样东西多大声 */
  static G={tk:.5,sw:.15,tt:.95,bl:.55,ts:.35,gd:.2,mu:.68,ro:.53,ca:.4,bd:.95,sn:.85,fw:.62,bo:1.37,ou:.42,ha:.045,wi:.035,ln:.05,xi:.08,dr:.45,sg:.28,cd:.7};
  /* 好几个版本并排：[几个, 每个几秒] */
  static SL={tk:[4,.12],tt:[4,.14],ts:[7,.36],mu:[2,.3],gd:[2,1.25],ro:[4,.75],bd:[3,.75],dr:[3,.8],cd:[2,.4]};
  static SR={ha:24000,wi:24000,ln:32000,xi:24000,sw:32000,sg:32000,fw:32000};
  static SE={};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.qs=false;this.ins=false;this.qf=-9;
    this.q=['tk','ts','b4','b2','b5','b0','b3','b7','b1','b6','b8','gd','mu','tt','sw','ro','ca','bd','ir','sn','fw','bo','ou','ha','wi','ln','xi','dr','sg','cd'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||ZSnd.MK[j.k](ZSnd.kit(ZSnd.SE[j.k]||7,ZSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1700,1300,2,1.6],sw:[.26,.08,2600,1600,.8,.9],tt:[.04,.0004,1500,1100,2,1.8],ts:[.02,.0004,1400,900,1.4,1.6],gd:[.4,.05,5200,6400,3,.8],mu:[.07,.001,620,520,3,2.4],ro:[.3,.02,900,1300,4,1.6],ca:[.6,.05,180,150,2,2],bd:[.2,.001,700,420,1.6,2.6],sn:[.16,.002,900,300,.8,3],fw:[1,.5,420,240,.7,1.8],bo:[2.4,.047,420,120,.5,3.6],ou:[1.4,.05,330,300,2,2],dr:[.4,.002,260,120,.9,3],sg:[1.6,.05,880,880,3,1.4],cd:[.08,.001,700,420,1.2,2]};
  _fb(k,o){const p=/^b\d$/.test(k)?[1,.001,ZSnd.F0[+k[1]]*2.3,ZSnd.F0[+k[1]]*2.3,14,5]:ZSnd.FB[k];if(!p)return ZSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:ZSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||ZSnd.MK[k](ZSnd.kit(ZSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 绳子、风、金粉：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 编钟、大钟落地走这条：连限幅都不过，手指一碰就响（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：大殿的空气、风、宫灯、低低的弦
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of ZSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...ZSnd.BK].map(k=>b[k]);return this.b=b}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(w){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<(w?1700:700)))}
  _no(k,d){return !this._big()||this._gap(k,d)}
  /* 打开总闸。回音隔 w 秒才开，等静之前的尾巴散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  /* 隔不到 d 秒又叫：不理 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  /* 喇叭还要慢多少秒（蓝牙会很久）；没开声音就是 0。一定是 0 到 .35 之间的数字 */
  lag(){const c=this.c;if(!c||!this.live())return 0;if(this.o.ctx)return .01;const x=c.currentTime-this._he(),l=this.lz;return Math.min(.35,Math.max(0,this.lz=l==null||!(Math.abs(x-l)<.06)?x:l+(x-l)*.1))||0}
  /* 耳朵现在听到的是声音的钟第几秒。手机会乱报（iPhone 被打断过以后，两个钟不是从同一个时候算起，差多少都有可能），所以：
     它自己报的慢多少，要在 0 到半秒之间才算数；喇叭真的放到哪里，要跟报的差不到 .1 秒才信；没有报的（旧一点的 iPhone），只信 .12 秒以内，不然就当 .02 秒 */
  _he(){const c=this.c;if(this.o.ctx)return c.currentTime;const n=performance.now()/1e3,ok=v=>v>0&&v<.5,o=ok(c.outputLatency)?c.outputLatency:0,l=o||Math.max(.02,ok(c.baseLatency)?c.baseLatency:0);try{const q=c.getOutputTimestamp&&c.getOutputTimestamp();if(q&&q.performanceTime>0&&q.contextTime>0){const z=q.contextTime+n-q.performanceTime/1e3,x=c.currentTime-z;if(x>=0&&(o?Math.abs(x-o)<.1:x<.12))return z}}catch(e){}return c.currentTime-l}
  /* 开关 */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;this._ck();if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running'){c.resume().catch(()=>{});if(!this.tk)this.tk=setTimeout(()=>{this.tk=0;if(this.c===c&&c.state!=='running')this.wake(500)},700)}  // 碰了还叫不醒，就在这一碰里面另外开一个（iPhone 要有人碰屏幕才准响，一秒内都算），两个一起等，谁先醒用谁
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this._am()}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.cl=this.still=false;this.qf=-9;this.lt=0;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;clearTimeout(this.ta);if(on){if(this.c||this.kick>0){this.start();this._aw(6)}const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);this._wk(.5);if(this.want)this._am()}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().then(()=>{if(this.on)this.start()}).catch(()=>{})},300)}}  // 还没睡着又打开的话，睡着以后马上叫醒
  /* 开了以后每 .25 秒看一次，还睡着就再叫醒一次，最多 n 次 */
  _aw(n){if(this.o.ctx||!n)return;this.ta=setTimeout(()=>{const c=this.c;if(!this.on||this.hid||!c)return;if(c.state!=='running'){this.kick=performance.now();if(n===4||c.state==='closed')this.wake();else c.resume().catch(()=>{})}else if(this.want&&!this.as&&!this.qt)this._am();this._aw(n-1)},250)}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){c.resume().catch(()=>{});if(this.want&&!this.as)this._am();this.wake()}}
  /* 发声：每个声部记住自己的零件，响完拆掉 */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、pp 左右会动 [从哪里, 第几秒, 到哪里…]、f 低通、i 第几个版本、o 跳过几秒 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=ZSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s;const end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=o.g==null?.5:o.g;
    v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：大殿里很空的空气、很远的风、宫灯的穗子偶尔轻轻碰一下；敲得越长 v 越大，一根很低的弦在底下抖。只是滑到新的大小，不重开，每一格都叫也可以 */
  amb(v=0){v=this._k(v);if(this.want&&this.as&&!this.still&&!this.qt&&Math.abs(v-this.ak)<.02)return;this.ak=v;this.want=true;if(this._big()&&!this.qs&&!this.ins)this._am(.6)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||this.qs||this.ins||!this.live())return;const c=this.c,G=ZSnd.G,k=this.ak,K=['ha','wi','ln','xi'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,h=Math.max(0,k-.2)/.8,g=[G.ha,G.wi*(.8+.2*k),G.ln*(1-.5*k),G.xi*Math.pow(h,1.3)];if(this.still){this.still=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain;p.cancelScheduledValues(t);p.setTargetAtTime(g[i],t+w,d);if(i===3){const r=s.playbackRate;r.cancelScheduledValues(t);r.setTargetAtTime(1+.12*h,t+w*.5,.3)}})}
  /* 底先静下来：循环照跑，只是没有声音 */
  _ax(d=.05){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,d/5);q.gain.setValueAtTime(0,t+d)}this.still=true}
  /* 把某几类还在响的收掉；没写就是全部 */
  _off(S,d){for(const v of[...this.V])if(!S||S.includes(v.S))v.stop(d)}
  /* 能不能出声。正在静的话，下一个声音来了就打开；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,S='s',a=1){const id=this.wn,t=this.t,B=ZSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,(B[k]||B.bl*ZSnd.BG[+k[1]])*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  _n(){return this.o.ctx?this.t:this.c.currentTime}
  /* 敲一口编钟：手指一碰就响。i 0 最低最大，8 最高最小；v 多用力：轻的闷一点、小一点。
     同一口还在响，木槌一碰上去旧的先停；别口还在响的、滚奏的尾巴，慢慢让开一点（敲得越快让得越多），再快也不会糊、不会炸 */
  bell(i=0,v=.7){if(!this._big()||this.qs)return;i=this._i(i,0,8);if(this._gap('b'+i,.025))return;v=this._k(v);const t=this._n(),G=ZSnd.G,R=this._r,q=t-(this.lt||-9)<.16;this.lt=t;let n=0;
    for(const x of[...this.V].reverse())if((x.S==='l'||x.S==='s'&&v>.3)&&!x.x&&x.f){if(x.bi===i)x.stop(.06);else if(++n>(q?0:1))x.f.gain.setTargetAtTime(n>5?0:n>3?.2:q?.42:.6,t,q?.045:.09)}
    const f=this.ins?520:(950+9800*v*v)*R(.86,1.16),x=this._p('b'+i,G.bl*ZSnd.BG[i]*(.3+.7*Math.pow(v,1.1))*R(.95,1.04)*(this.ins?.4:q?.88:1),'l',{t,f,p:(i%3-1)*.28,to:this.b.e,w:.2});x.bi=i;this._p('ts',G.ts*(.25+.75*v)*R(.85,1.1),'k',{t,r:Math.pow(ZSnd.F0[i]/ZSnd.F0[4],.85)*R(.985,1.015),f:this.ins?500:1200+14e3*v*v,p:(i%3-1)*.28,to:this.b.e,w:.14})}
  /* 多加的那一下：钟上面洒一层金粉，跟那口钟同一个调 */
  add(i=0){if(this._no('gd',.05))return;i=this._i(i,0,8);this._p('gd',ZSnd.G.gd,'g',{t:this._n(),r:Math.pow(ZSnd.F0[i]/440,.35),p:(i%3-1)*.2,w:.3})}
  /* 换人：两声轻轻的木鱼 */
  your(){if(this._no('yo',.2))return;const r=this._r(.98,1.02);this._pu([[0,'mu',this._r(.84,.94),{i:0,w:.2,r}],[this._r(.162,.178),'mu',.7,{i:1,w:.2,r}]],'t')}
  /* 时间快到：麻绳绷紧「吱——」，断一股「啪」。k 1 到 4 越来越严重 */
  rope(k=1){if(this.qs||this._no('ro',.15))return;k=this._i(k,1,4);this._p('ro',ZSnd.G.ro*[0,.62,.75,.88,1][k],'r',{i:k-1,p:this._r(-.15,.15),w:.16})}
  /* 敲下去了，不紧张了：头上的大钟轻轻晃回去，低低一声 */
  calm(){if(this.qs||this._no('ca',.3))return;for(const v of this.V)if(v.S==='r')v.stop(.2);this._p('ca',ZSnd.G.ca*this._r(.92,1.05),'g',{r:this._r(.97,1.03),w:.2})}
  /* 敲错：同一口钟，可是哑的、裂的「咔嗡」；别的声音 .36 秒里全部收光，回音也收光，然后一点声音都没有，直到 snap() */
  bad(i=0){if(!this._big()||this._gap('bd',.3))return;i=this._i(i,0,8);const t=this._n(),n=i/3|0,H=.36;this.wn++;this.qs=true;for(const v of[...this.V])if(!v.x){if(v.S==='l'&&v.bi===i)v.stop(.03);else{v.stop(H*.8);if(v.f)v.f.gain.setValueAtTime(0,t+H)}}this._ax(H);const r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(0,t+.05,.045);r.setValueAtTime(0,t+H);this._p('bd',ZSnd.G.bd*(n?1:.87),'x',{t,i:n,r:ZSnd.F0[i]/ZSnd.F0[n*3+1],p:(i%3-1)*.2,to:this.b.e,w:0});if(!this.o.ctx){clearTimeout(this.tq);this.tq=setTimeout(()=>this._wk(1),5000)}}
  /* 不静了、不在钟里面了：底慢慢回来，回音打开 */
  _wk(d=.5,w=0){if(!this.qs&&!this.ins)return;this.qs=this.ins=false;clearTimeout(this.tq);const t=this.t,r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(1,t+w,.08);this._am(d,w)}
  /* 绳子整个断掉「嘣！」，弹出去 */
  snap(){if(this._no('sn',.3))return;this._p('sn',ZSnd.G.sn,'x',{to:this.b.e,w:0})}
  /* 大钟掉下来，t 秒以后落地：风压下来「呼——」，越来越低、越来越近 */
  fall(t=.8){if(!this._big()||this._gap('fa',.3))return;t=Math.min(3,Math.max(.2,+t||.8));const T=this.t,m=Math.max(T+.06,T+t-Math.min(.3,this.lag())-.03),G=ZSnd.G.fw,q=this._bq('bandpass',2.6,1100);q.connect(this.b.h);
    /* 一层是风，一层是钟口兜着风「呜」，音一路往下沉 */for(const[to,g0,g1,r0,r1]of[[this.b.h,.04,.8,1.4,.5],[q,.12,2.6,1.2,.7]]){const v=this._p('fw',1,'f',{t:T,r:r0,w:0,to});if(!v.v)continue;const g=v.v.gain;g.setValueAtTime(G*g0,T);g.exponentialRampToValueAtTime(G*g1,m);if(v.s){const r=v.s.playbackRate;r.setValueAtTime(r0,T);r.exponentialRampToValueAtTime(r1,m);if(to===q)v.s.addEventListener('ended',()=>q.disconnect())}v.f.gain.setTargetAtTime(0,m+.03,.02)}q.frequency.setValueAtTime(1100,T);q.frequency.exponentialRampToValueAtTime(170,m)}
  /* 大钟罩下来「咣————！！」全场最重。先把别的全部切断，.05 秒落地；然后人就在钟里面：闷、嗡嗡地一圈一圈打架，三秒多才散 */
  boom(){if(!this._big()||this._gap('bo',.5))return;this.wn++;const t=this.t;this.qs=false;this.ins=true;clearTimeout(this.tq);this._off('',.016);this._ax(.016);const r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(0,t,.004);r.setValueAtTime(0,t+.03);this.qf=t+.5;this._p('bo',ZSnd.G.bo,'b',{t,to:this.b.e,w:0});if(!this.o.ctx)this.tq=setTimeout(()=>this._wk(1.5),9000)}
  /* 切到钟外面：闷的一下子打开变清楚，大钟扣在旁边还在响 */
  out(){if(!this._big()||this._gap('ou',.4))return;for(const v of[...this.V])if(v.S==='b')v.stop(.35);this.qs=false;this.ins=true;this._wk(.7,.1);this._p('ou',ZSnd.G.ou,'o',{w:.2})}
  /* 赢：九口钟从低到高滚上去，.8 秒最后一起响，大鼓、笙，开阔的三秒。走限幅那条线（慢 6 毫秒，先补回来），一起响也不会压扁 */
  win(){if(!this._big()||this._gap('wi',1))return;this._wk(.8,1);this._off('lkgrfob',.3);this.wn++;const e=this.b.h,H=ZSnd.HIT.win-.006,L=[];for(let i=0;i<9;i++)L.push([H*i/9.6,'b'+i,.5+.03*i,{p:(i-4)*.17,to:e,w:.2}],[H*i/9.6,'ts',.6,{p:(i-4)*.17,to:e}]);
    [[0,.9,0],[5,.8,.005],[3,.7,.009],[8,.6,.013],[2,.55,.016],[7,.5,.021]].forEach(([i,g,s])=>L.push([H-.004+s,'b'+i,g,{p:(i-4)*.17,to:e,w:.3}]));L.push([H-.004,'dr',1,{i:0,to:e,w:.3}],[H-.004,'gd',1.2,{r:1,w:.3}],[H-.02,'sg',1,{w:.3}],[H+.62,'dr',.5,{i:1,to:e,w:.3}],[H+.93,'dr',.6,{i:2,to:e,w:.3}],[H+1.24,'dr',.95,{i:0,to:e,w:.3}],[H+1.24,'b0',.6,{to:e,w:.3}],[H+1.24,'b5',.6,{to:e,w:.3}],[H+1.24,'b8',.45,{to:e,w:.3}]);this._pu(L,'s',.92)}
  /* 敲到 5、10、15 下：九口钟从低到高一路滚上去（跟画面一样 .1 秒开始、.045 秒一口），得意一下；k 2 再滚回来一半，3 再滚上去，最后都落在同一个和音 */
  long(k=1){if(!this._big()||this._gap('lo',.4))return;k=this._i(k,1,3);const e=this.b.e,P=[0,1,2,3,4,5,6,7,8].concat([[],[],[7,5,3],[7,5,3,5,7]][k]),L=P.map((i,j)=>[.1+.045*j,'b'+i,(.2+.012*j)*(1+.08*k),{p:(i-4)*.17,to:e,w:.24}]),z=.1+.045*P.length+.03;for(const[i,g]of[[5,.3],[7,.24],[8,.28]])L.push([z,'b'+i,g*(.9+.1*k),{p:(i-4)*.17,to:e,w:.3}]);L.push([z,'gd',.6+.2*k,{r:1.05,w:.3}]);this._pu(L)}
  /* 一个人破纪录：高的几口叮叮咚咚一串，最后一起亮 */
  rec(){if(!this._big()||this._gap('rc',1))return;this.wn++;const L=[5,7,8,7,8].map((i,j)=>[[0,.1,.2,.34,.44][j],'b'+i,.5+.04*j,{p:.3-.15*j,to:this.b.e,w:.26}]);for(const[i,g]of[[3,.5],[5,.55],[7,.4],[8,.55]])L.push([.64,'b'+i,g,{to:this.b.e,w:.3}]);L.push([.64,'gd',1.3,{r:1.1,w:.3}],[.64,'dr',.45,{i:1,to:this.b.e}]);this._pu(L,'s',.78)}
  /* 按钮、牌子、换场、抽签、抽到 */
  ui(){if(this._no('ui',.03))return;this._p('tk',ZSnd.G.tk,'t',{r:this._r(.96,1.04),w:.04})}
  card(){if(this._no('cd',.05))return;this._p('cd',ZSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  swish(){if(this._no('si',.05))return;this.wn++;this._wk(.6);this._off('lkgrfobxs',.4);this._p('sw',ZSnd.G.sw,'t',{r:this._r(.96,1.05),w:.08})}
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tt',ZSnd.G.tt*(.6+.4*k)*this._r(.9,1.08),'t',{r:(1+.35*k)*this._r(.98,1.02),p:-.4+.8*k,w:.12})}
  draw(){if(this._no('dr',.1))return;this._off('t',.05);const e=this.b.e;this._pu([[0,'mu',1,{i:0,w:.2}],[0,'b0',.24,{to:e,p:-.4}],[.012,'b3',.22,{to:e,p:.1}],[.02,'b5',.24,{to:e,p:.4}],[.03,'b7',.16,{to:e,p:-.2}],[.03,'b8',.16,{to:e,p:.2}],[.03,'gd',.5,{w:.3}]],'g')}
  /* 所有还在响的长音收掉（底不管） */
  rest(){this._ck();this.wn++;this._wk(.5);this._off('lkgrfobxs',.06)}
  /* 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） */
  stop(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of ZSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.qs=this.ins=false;for(const k of['tw','tq'])clearTimeout(this[k])}
  /* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){this.ins=true;if(this.as)this._ax();return}  // 喇叭很慢的时候，大钟落地会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of ZSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
    const f=()=>{if(this.wk!==id||!this.on||this.hid)return bye();let c=this.c;const p=performance.now(),mv=c.currentTime!==T,run=c.state==='running';if(run&&mv){z=0;bye();if(this.want&&!this.as&&!this.qt)this._am()}
      else if(!run){z=0;if(c.state!=='closed')up(c)}else if(p-P>40&&++z>2){z=0;sk++;c.suspend().then(()=>up(c)).catch(()=>{})}
      if(!(run&&mv)&&(c.state==='closed'||p-t0>480&&(!run||sk))){if(!c1){c1=this._ctx();if(c1)up(c1)}else if(c1.state==='running'&&c1.currentTime>0){this._new(c1);c1=null;c=this.c;if(this.want)this._am()}else up(c1)}
      T=this.c.currentTime;P=p;if(p-t0<(c1?3000:1100))setTimeout(f,c1?50:100);else bye()};f()}
  /* 工具箱。一个个取样算，每台手机出来的都一样 */
  static kit(seed,SR=48000){const{min,max,pow,exp,sin,cos,abs,sqrt,round,tanh}=Math;
    let s=(seed||Math.random()*4e9)|0||1;
    const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
    buf=(sec,ch=1)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*SR))),
    /* 会动的滤波器 */
    flt=()=>{let a=0,b=0,k=1,g1=0,g2=0,g3=0;return{set(f,q){const g=Math.tan(Math.PI*min(.45,f/SR));k=1/q;g1=1/(1+g*(g+k));g2=g*g1;g3=g*g2},
      bp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return k*p},lp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return l},hp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return x-k*p-l}}},
    /* 一个分音：T 几秒衰减完、gl 一开始音高偏多少 */
    mode=(d,t,f,g,T,o={})=>{const i0=t*SR|0,n=min(d[0].length-i0,T*1.15*SR|0),r=exp(-6.9/(T*SR)),at=(o.a||.0004)*SR,p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let x=o.c?0:1,y=o.c?1:0,c=0,q=0;if(f>SR*.45)return;
      for(let i=0;i<n;i++){if((i&63)===0){const w=6.28318*f*(1+(o.gl?o.gl*exp(-i/SR/(o.gt||.05)):0))/SR;c=cos(w)*r;q=sin(w)*r}const z=c*x-q*y;y=q*x+c*y;x=z;const v=i<at?y*i/at:y;A[i0+i]+=v*gl;if(B)B[i0+i]+=v*gr}},
    /* 一大群金属的共振，每个慢慢涨满再散掉（先散得快，剩下的散得慢）。M=[赫兹, 多大, 几秒散完, 涨多快, 左右, 晃多快, 晃多深]；gl 刚敲下去高多少、gt 多快回来；
       ch 太大力的时候金属会乱，高音糊成一片"哐"，小声下来才又一个音一个音分得开。每 128 个取样才换一次大小和音高 */
    bank=function*(d,t0,M,gl=0,gt=.2,ch=0,ct=.4){const H=128,i0=t0*SR|0,N=d[0].length-i0,A=d[0],B=d[1]||new Float32Array(A.length);let z=0;for(const[f,a,T,ri,p,bf,bd]of M){if(f>SR*.45)continue;const n=min(N,T*1.6*SR|0),kd=exp(-6.9/T*H/SR),k2=exp(-2.8/T*H/SR),kr=exp(-H/SR/ri),jt=ch*min(1,f/1600),cn=max(gl?gt*6:0,ch?ct*5:0)*SR,q0=U(0,6.283),ph=U(0,6.283),g0=min(1,1-p),g1=min(1,1+p),cq=cos(p*1.2)*g1,sq=sin(p*1.2)*g1;let e=a*1e-3,x=cos(ph)*e,y=sin(ph)*e,D=.66,E=.34,K=1,c=0,s=0;
        for(let i=0;i<n;i+=H){if(i&&(i&16383)===0)yield;D*=kd;E*=k2;K*=kr;const e1=a*(D+E)*(1-K)*(1-K)*(1+bd*cos(bf*(i+H)/SR+q0))*min(1,(n-i)/n*4)+1e-8,r=pow(e1/e,1/H);if(!i||i<cn){const t=i/SR,w=6.28318*f*(1+gl*exp(-t/gt)+jt*rn()*exp(-t/ct))/SR;c=cos(w);s=sin(w)}const u=c*r,v=s*r,J=i0+min(i+H,n);e=e1;for(let j=i0+i;j<J;j++){const m=u*x-v*y;y=v*x+u*y;x=m;A[j]+=x*g0;B[j]+=x*cq+y*sq}}
        if((z+=n)>4e4){z=0;yield}}},
    /* 一口噪声：从 f 扫到 f1，g 就是听起来多大 */
    burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
      for(let i=0;i<n;i++){if((i&31)===0){const h=f*pow(f1/f,min(1,i/n*1.5));F.set(h,q);cm=.62*sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一道冲击波，T 冲多久：越短越尖 */
    nw=(d,t,T,g,o={})=>{const i0=t*SR|0,q=1/(T*SR),n=min(d[0].length-i0,(10/q+3)|0),p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1;const r=exp(-q);for(let i=0;i<n;i++){const y=(1-i*q)*e*(i?1:.6);e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一面鼓皮：圆皮的共振不成倍数；x0 敲在哪里（0 正中，1 鼓边）；一槌下去皮绷紧，先高后低；hd 鼓槌多硬 */
    J=(m,x)=>{let y=0;for(let i=0;i<24;i++){const a=(i+.5)/24*3.14159;y+=cos(m*a-x*sin(a))}return y/24},
    ZR=[[0,2.405],[1,3.832],[2,5.136],[0,5.52],[3,6.38],[1,7.016],[4,7.588],[2,8.417],[0,8.654],[5,8.771],[3,9.761],[6,9.936],[1,10.173],[4,11.065],[2,11.62],[0,11.792],[5,12.339],[3,13.015],[1,13.324],[6,13.589]],
    skin=function*(d,t,f,x0,g,T,hd,o={}){const p=o.p||0,bd=o.b==null?1:o.b,Y=T*SR>48e3?1:T*SR>24e3?2:4;let y=0;for(const[m,z]of ZR){if(++y%Y===0)yield;const F=f*z/2.405*U(.992,1.008),a=J(m,z*x0)/abs(J(m+1,z))*(m?.85/(1+.18*m):.5)*pow(2.405/z,.38)*exp(-F*F/hd/hd);if(abs(a)>.003)mode(d,t,F,g*a,T*(m?1:.86)/(1+pow(F/260,1.3)),{gl:.3*exp(-F/260)+.05,gt:.036,a:.0013,p})}
      yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}  // 再往上密密一片，又短又轻
      yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
      burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
    /* 一下一声"喀"，快了连起来就是"嘎"。f 一秒几下，e 多大，B 共振 [赫兹, 多尖, 多大]，up 最后音高变几倍，j 多不整齐 */
    stick=function*(d,t0,T,f,e,B,{up=1,j=.12,p=0}={}){const i0=t0*SR|0,n=min(d[0].length-i0,T*SR|0),F=B.map(flt),gl=min(1,1-p),gr=min(1,1+p),A=d[0],C=d[1],q=exp(-1/(SR*.00007));let ph=1,st=0,am=0,jt=1,im=0;for(let i=0;i<n;i++){if((i&63)===0){const x=i/n,u=pow(up,x);for(let b=0;b<B.length;b++)F[b].set(B[b][0]*u,B[b][1]);st=f(x)/SR;am=e(x);if((i&1023)===960)yield}
        ph+=st*jt;if(ph>=1){ph-=1;jt=1+j*rn();im+=U(.55,1)*sqrt(.004/st+.3)}im*=q;let y=0;for(let b=0;b<B.length;b++)y+=F[b].bp(im)*B[b][2];y*=am;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr}},
    /* 最低的那一层：从 f0+f1 滑到 f0，q 多厚，td 多快散 */
    sub=function*(d,t,T,f0,f1,tf,q,td,a,g){const i0=t*SR|0,n=min(d[0].length-i0,T*SR|0);let ph=0;for(let i=0;i<n;i++){const u=i/SR;ph+=6.28318*(f0+f1*exp(-u/tf))/SR;const y=tanh(sin(ph)*q)*exp(-u/td)*min(1,u/a,(n-i)/4e3)*g;for(const c of d)c[i0+i]+=y;if((i&4095)===4095)yield}},
    /* 收尾：a 到 b 弄成一样大（最高 p），最后 f 个收干净。q：压厚，小喇叭才听得到 */
    lvl=function*(d,a,b,f,p=.95,q=0){const Q=q?p/tanh(p*q):0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++){const v=c[i]<0?-c[i]:c[i];if(v>m&&i<b-f)m=v;if((i&4095)===4095)yield}m=p/m;yield;for(const c of d)for(let i=a;i<b;i++){const w=c[i]*m,v=q?tanh(w*q)*Q:w;c[i]=i<b-f?v:max(-p,min(p,v))*(b-1-i)/f;if((i&2047)===2047)yield}return d},
    end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 往前看三毫秒的限幅：太高的尖提早慢慢压下来，不会破，也不会糊 */
    lim=function*(d,th,rel=.07){const H=32,n=d[0].length,m=Math.ceil(n/H),P=new Float32Array(m+4),la=max(1,round(.003*SR/H));for(let b=0;b<m;b++){let p=0;for(const c of d)for(let i=b*H,e=min(n,i+H);i<e;i++){const v=c[i]<0?-c[i]:c[i];if(v>p)p=v}P[b]=p>th?th/p:1;if((b&255)===255)yield}
      const g=new Float32Array(m+1),q=1-exp(-H/SR/rel);let y=1;for(let b=0;b<m;b++){let t=1;for(let j=0;j<=la;j++){const v=P[b+j];if(b+j<m&&v<t)t=v}y=t<y?t:y+(t-y)*q;g[b]=y}g[m]=y;yield;for(let b=m-1;b>=0;b--)for(let j=1;j<la&&b-j>=0;j++){const v=g[b]+(1-g[b])*j/la;if(g[b-j]>v)g[b-j]=v}yield;
      for(const c of d)for(let b=0;b<m;b++){const a=g[b],z=(g[b+1]-a)/H;for(let i=b*H,e=min(n,i+H),j=0;i<e;i++,j++)c[i]*=a+z*j;if((b&255)===255)yield}return d},
    /* 并排的几个版本各自收尾，再弄成听起来一样大声 */
    cut=function*(d,[N,L],fd=.012,q=0){const E=[],P=s=>[round(s*L*SR),min(d[0].length,round((s+1)*L*SR))];for(let s=0;s<N;s++){const[a,b]=P(s);yield*lvl(d,a,b,fd*SR|0,.95,q);let e=1e-9,y=0;for(const c of d)for(let i=a,n=min(b,a+.2*SR);i<n;i++){y+=(c[i]-y)*.12;e+=(c[i]-.6*y)**2}E.push(sqrt(e));yield}const m=min(...E);for(let s=0;s<N;s++){const[a,b]=P(s),g=pow(m/E[s],.9);for(const c of d)for(let i=a;i<b;i++)c[i]*=g;yield}return d},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=ZSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
    /* 慢慢乱走，不会重复的抖：f 几赫以下 */
    roam=f=>{let a=0,b=0;const q=1-exp(-6.28318*f/1000),g=1.44/sqrt(q);return()=>{a+=(rn()-a)*q;b+=(a-b)*q;return b*g}},
    /* 石头大殿：声音在八条长短不同的路上来回撞，高音先被吃掉。rt 几秒散完，dm 高音吃掉多少 */
    hall=function*(s,sec,rt,dm=.24){const n=sec*SR|0,o=buf(sec,2),X=[1103,1361,1699,2039,2503,3001,3571,4177].map(v=>v*SR/32000|0),B=X.map(v=>new Float32Array(v)),p=new Int32Array(8),z=new Float32Array(8),w=new Float32Array(8),g=X.map(v=>pow(10,-3*v/SR/rt)),A=[[113,.6],[241,.6],[373,.58],[557,.56]].map(([v,q])=>({b:new Float32Array(v*SR/32000|0),i:0,q})),[L,Q]=o,m=s.length;
      for(let i=0;i<n;i++){let x=i<m?s[i]:0;for(let k=0;k<4;k++){const a=A[k],b=a.b,v=b[a.i],y=v-a.q*x;b[a.i]=x+a.q*y;if(++a.i>=b.length)a.i=0;x=y}let S=0;for(let k=0;k<8;k++){z[k]+=(B[k][p[k]]-z[k])*(1-dm);S+=w[k]=z[k]*g[k]}S*=.25;x*=.35;for(let k=0;k<8;k++){B[k][p[k]]=w[k]-S+x;if(++p[k]>=X[k])p[k]=0}
        L[i]=w[0]-w[2]+w[4]-w[6];Q[i]=w[1]-w[3]+w[5]-w[7];if((i&511)===511)yield}return o},
    /* 把 s 加进 d：从第 t 秒开始，左右各多大 */
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>1?s[h]:s[0]||s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    return{SR,rn,U,buf,flt,mode,bank,burst,nw,skin,stick,sub,lvl,lim,end,cut,ev,thud,seg,roam,hall,add}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*ZSnd.fin(k,d,fd,q,th)}
  /* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
  static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=ZSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=ZSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
  /* 首尾接成一圈，听不到接口，左右一样大：只留 D 秒 */
  static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0),N=D*SR|0;for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=d.map(c=>{const r=c.slice(0,N);for(let i=N;i<c.length;i++)r[i-N]+=c[i];return r}),E=[];yield;for(const c of o){let s=1e-9;for(let i=0;i<N;i++){s+=c[i]*c[i];if((i&16383)===16383)yield}E.push(Math.sqrt(s))}for(const h of[0,1]){const g=Math.min(...E)/E[h],c=o[h];for(let i=0;i<N;i++){c[i]*=g;if((i&16383)===16383)yield}}return yield*k.lvl(o,0,N,0,.9,1.2)}
  /* 厚木、厚铜的共振：越高越窄越小 */
  static zuo(k,n,f0,f1,q=9){const U=k.U;return Array.from({length:n},(_,i)=>[f0*Math.pow(f1/f0,(i+U(.2,.8))/n),q*U(.7,1.4),U(.5,1.2)*Math.pow(1-i/n*.75,1.2)])}
  /* 墙、地弹回来的：L=[[几秒以后, 多大, 左右]…]，远的闷 */
  static*shan(k,d,L,f=1500){const n=d[0].length,m=new Float32Array(n),q=1-Math.exp(-6.28318*f/k.SR);let a=0,b=0;for(let i=0;i<n;i++){a+=((d[0][i]+d[1][i])*.5-a)*q;b+=(a-b)*q;m[i]=b;if((i&16383)===16383)yield}for(const[t,g,p]of L)yield*k.add(d,m,t,g*Math.min(1,1-p),g*Math.min(1,1+p))}
  /* 大鼓：水牛皮绷在整段樟木挖的桶上，粗木槌抡下去。先是木槌「嗒」，皮和桶里的空气跟着「咚」；f 皮最低那个音，x 敲在哪里（0 正中 1 鼓边），h 多用力，T 几秒散完。
     手机放不出低音，所以 300 到 900 赫那一声「咚」要够厚：桶身、桶里的空气自己的共振写在后面 */
  static*gu(k,d,t,f,x,h,T,p=0){const U=k.U,r=Math.pow(f/68,.4);yield*k.skin(d,t,f,x,h*(f<68?.8:f<99?.64:.22),T,560+280*h,{b:1.8,p});k.nw(d,t,.00025,.8*h,{p});k.nw(d,t+.0009,.0011,1.4*h,{p});k.nw(d,t+.0031,.0017,1*h,{p});k.burst(d,t,.005,3400,2000,.7,.9*h,{a:.0001,p});k.burst(d,t,.018,1600,900,.7,1.3*h,{a:.0002,p});k.burst(d,t,.06,720,420,.7,2*h,{a:.0005,p});yield;
    for(const[F,a,D]of[[171,.85,.26],[232,1,.24],[309,1.6,.23],[402,2.05,.21],[497,2.1,.18],[612,1.9,.15],[748,1.55,.12],[905,1.15,.09],[1130,.62,.06],[1480,.34,.04]])k.mode(d,t,F*r*U(.965,1.035),a*h*.72,D*Math.min(1.35,T/.62),{gl:.12,gt:.014,a:.0006,p:p+U(-.08,.08),c:U(0,1)<.3});yield}
  /* 大锣的共振：低的一个一个写，往上密密一片；越高的越晚才涌出来，也越快散掉。F 大小，L 散得多慢，B 涌得多慢，n 上面几个 */
  static luo(k,F,{B=1,L=1,n=130,br=1}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*9/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[58,.4],[86,.6],[111,.8],[134,1],[163,.9],[189,.8],[211,1],[243,.8],[274,.95],[301,.7],[337,.9],[374,.75],[409,.8],[451,.7],[498,.75],[543,.65]])add(f*F,a);for(let i=0;i<n;i++){const f=570*pow(21,(i+U(0,1))/n)*F,o=Math.log2(f/2600)/1.1;add(f,br*.5*(1+.5*Math.exp(-o*o))/(1+pow(f/9000,2)))}return M}
  /* 青铜编钟的泛音，照合瓦形的钟：[是主音的几倍, 多大, 比主音短多少]。1 是正鼓音；1.196 是侧鼓音（一钟双音，敲正面只带出一点点）；都不是整数倍，越高越快散掉 */
  static PT=[[1,1,1],[1.196,.1,.6],[2.005,.3,.55],[2.31,.8,.5],[2.43,.5,.42],[2.93,.8,.4],[3.52,.6,.3],[4.07,.68,.26],[4.29,.42,.21],[5.13,.6,.18],[6.05,.5,.135],[6.41,.34,.11],[7.38,.44,.088],[8.87,.36,.066],[10.6,.28,.05],[12.9,.2,.038],[15.6,.12,.03]];
  /* 敲一口钟。f 主音几赫，L 散得多慢，g 多大，bt 打架多快。每个泛音都是两个差一点点的频率，一个偏左一个偏右：听起来「嗡……嗡……」地转 */
  static*zh(k,d,t,f,L=1,g=1,bt=1){const T0=2.15*Math.pow(220/f,.5)*L,M=[],w=1.05*Math.pow(f/220,.35)*bt;for(const[r,a,T]of ZSnd.PT){const h=f*r,z=g*a*(r>2.2?.72:1)*(r>1.5?Math.pow(f/220,.42):1)*Math.exp(-h*h/6.2e7)*k.U(.96,1.04),q=w*(r<1.5?1:k.U(1.4,3)),s=.00015+.0004/r;M.push([h-q/2,z,T0*T,s,-.34,0,0],[h+q/2,z*.62*Math.pow(220/f,.35),T0*T*.96,s,.34,0,0])}yield*k.bank(d,t,M,.007,.03)}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math,o={
    /* 大殿：石地、木梁、很高的顶。先是地上、柱子弹回来的几下，然后又长又匀地散开；低音收掉一点，钟连着敲才不会糊 */
    *ir(k){const sr=k.SR,T=2.7,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*4600/sr),p=1-exp(-6.28*260/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q;a+=(b-a)*p;c[i]=(b-a)*exp(-t*2.75)*(1-exp(-t/.05))*.3;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.0171,.7],[.0293,.55],[.0427,.5],[.0561,.36],[.0713,.3],[.094,.22]]:[[.0153,.7],[.0317,.55],[.0399,.45],[.0602,.36],[.0758,.28],[.089,.24]]){const i0=t*sr|0,w=sr*.0012;let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*.45;c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.7|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 木槌碰上铜的那一点「嗒」，连着最上面那一层铜的亮：落点每次都差一点，所以七份的亮都不一样，轮着来。照羽（366 赫）那一口做，别口放快放慢 */
    *ts(k){const U=k.U,f=ZSnd.F0[4];return yield*k.ev('ts',2,.05,1.1,function*(d,t){k.nw(d,t,.00022,.55);k.burst(d,t,.004,U(2600,3600),1900,.8,.75,{a:.0001});k.burst(d,t,.011,1500*U(.85,1.15),850,.8,1,{a:.0003});for(const[f,a,T]of[[610,.9,.024],[985,1,.018],[1540,.8,.013],[2380,.5,.009],[3900,.35,.012]])k.mode(d,t,f*U(.94,1.06),a*.5,T,{a:.0003,c:U(0,1)<.5});yield;
      for(const[r,a,T]of ZSnd.PT)if(r>2.2)k.mode(d,t,f*r*U(.992,1.008),a*pow(U(0,1),1.3)*.95,min(.42,T*1.3)*U(.8,1.15),{a:.0003,p:U(-.5,.5),c:U(0,1)<.5});yield})},
    /* 金粉：二十几颗很小很小的铜铃，一阵洒下来，越来越稀。两把轮着来 */
    *gd(k){const U=k.U;return yield*k.ev('gd',2,.3,1.1,function*(d,t0){for(let i=0;i<26;i++){const x=(i+U(0,1))/26,t=t0+.003+.6*pow(x,1.5),g=(1-.75*x)*U(.35,1),f=U(2700,5200)*(1+.3*x),p=U(-.85,.85),T=U(.16,.46);for(const[r,a,s]of[[1,1,1],[1.63,.55,.6],[2.37,.35,.4]])k.mode(d,t,f*r*U(.98,1.02),g*a*.2,T*s,{a:.0008,p,c:U(0,1)<.5});if(i%4===3)yield}for(const p of[-.5,.5])yield*ZSnd.feng(k,d,t0,.8,[[6500,9500,1.2,.07,.8]],x=>min(1,x*12)*pow(1-x,2),p)})},
    /* 两声轻轻的木鱼：空心硬木，肚子里那口气「笃」，很快就没有；木头自己还有好几个音，带一点毛毛的气 */
    *mu(k){const U=k.U;return yield*k.ev('mu',1,.03,1.1,function*(d,t,s){const r=s?1.19:1;k.nw(d,t,.0004,.4);k.burst(d,t,.007,1900*r,1100*r,.9,.55,{a:.0004});k.burst(d,t,.045,640*r,470*r,2.2,1.3,{a:.0012});for(const[f,a,T]of[[438,.62,.075],[461,.6,.068],[497,.42,.055],[655,.5,.05],[716,.55,.046],[905,.4,.036],[1058,.42,.032],[1370,.26,.024],[1760,.2,.018],[2350,.12,.012]])k.mode(d,t,f*r*U(.985,1.015),a*.62,T*U(.9,1.1),{a:.0009,gl:.05,gt:.008,c:U(0,1)<.5})})},
    /* 麻绳「吱——啪」：几百根麻丝互相磨，绷到受不了断掉一股。四份，一份比一份严重 */
    *ro(k){const U=k.U;return yield*k.ev('ro',2,.06,1.5,function*(d,t,s){const z=[.3,.28,.26,.24][s];yield*k.stick(d,t,z+.05,x=>(52+16*s)*pow(2.1+.3*s,x),x=>6*pow(x,.8)*min(1,(1-x)*14),ZSnd.zuo(k,9,520,2900,11),{j:.24,up:1.3+.08*s});for(const p of[-.3,.3])yield*ZSnd.feng(k,d,t,z+.04,[[700,1300,1.2,.12,.8],[2200,3600,1,.08,.6]],x=>pow(x,1.4),p);
      for(let i=0;i<=s;i++){const u=t+z+[0,.07,.15,.2][i]+U(0,.01),g=i?.6*U(.7,1):1;k.nw(d,u,.0003,g);k.burst(d,u,.009,3000,1500,.8,1.3*g,{a:.0001});k.burst(d,u,.03,900,480,.8,1*g,{a:.0004});for(const[f,a,T]of[[330,.7,.06],[520,.8,.045],[840,.6,.03]])k.mode(d,u,f*U(.95,1.05),a*g*.6,T,{a:.0005,gl:.3,gt:.01})}if(s>1)for(const[f,a]of[[96,.7],[143,.8],[221,.7],[334,.4]])k.mode(d,t+z+.02,f*U(.98,1.02),a*.22*(s-1),.42,{a:.03});yield})},
    /* 大钟轻轻晃回去，低低一声「嗡」 */
    *ca(k){const U=k.U,d=k.buf(1.7,2),M=[];for(const[f,a,T]of[[92,.6,1.5],[139,.8,1.4],[187,1,1.3],[279,1,1.1],[372,.7,.9],[515,.4,.6],[690,.2,.4]])M.push([f-.5,a*.4,T,.05,-.3,0,0],[f+.5,a*.3,T,.06,.3,0,0]);yield*k.bank(d,.004,M);yield*k.stick(d,.01,.4,x=>46-20*x,x=>4*pow(sin(3.1416*x),1.2),ZSnd.zuo(k,7,300,1500,9),{j:.25,up:.8});return yield*k.end(d,.4,1.2)},
    /* 敲错「咔嗡」：钟是裂的，裂缝自己互相打，嗡不起来，很快就哑掉。三份，低中高，放快放慢就是那一口。.3 秒以后没有声音 */
    *bd(k){const U=k.U,SR=k.SR;return yield*k.ev('bd',2,.02,1.1,function*(d,t,s){const f=ZSnd.F0[s*3+1]*.965;k.nw(d,t,.0004,1);k.burst(d,t,.009,2700,1300,.8,1.4,{a:.0001});k.burst(d,t,.035,950,520,.8,1.4,{a:.0004});for(const[r,a,T]of[[1,1,.4],[1.058,.8,.34],[1.33,.6,.24],[1.72,.7,.2],[2.09,.8,.18],[2.24,.6,.16],[2.71,.6,.13],[3.18,.5,.11],[3.9,.45,.09],[4.83,.35,.07],[6.1,.25,.05]])k.mode(d,t,f*r*U(.985,1.015),a*.5*(r>1.6?[1.8,1.25,1][s]:[.75,.95,1][s]),T,{a:.0004,gl:.06,gt:.03,p:U(-.3,.3),c:U(0,1)<.5});yield;
      yield*k.stick(d,t+.004,.3,()=>f*.5,x=>9*exp(-x*3.6),[[f*2.3,9,1],[f*3.6,8,.9],[f*5.7,7,.7],[f*8.8,6,.4]],{j:.5});for(const c of d)for(let i=0;i<c.length;i++){const u=i/SR;c[i]*=u<.08?1:u<.3?pow((.3-u)/.22,1.5):0}yield*k.lvl(d,0,d[0].length,0,.95,1.3);yield*k.lim(d,.42,.02)})},
    /* 绳子断「嘣！」：绷到最紧的一根整个弹开，空殿里还有一声回音 */
    *sn(k){const U=k.U,H=ZSnd.HIT.snap-.004,d=k.buf(1.3,2);for(const[u,w,a]of[[0,.0005,1.8],[.0017,.0004,1.3],[.0046,.0008,1]])k.nw(d,H+u,w,a,{p:U(-.2,.2)});k.burst(d,H,.012,5200,2600,.7,1.6,{a:.0001});k.burst(d,H,.045,1500,700,.7,2.2,{a:.0003});k.burst(d,H,.09,560,280,.7,1.6,{a:.0008});for(const[f,a,T]of[[118,.8,.3],[177,1,.27],[242,1.1,.24],[331,1.1,.2],[463,1,.16],[662,.8,.12],[950,.5,.08]])k.mode(d,H,f*U(.98,1.02),a*.62,T,{a:.0004,gl:1.9,gt:.028,c:U(0,1)<.4});yield;for(const p of[-.6,.6])yield*ZSnd.feng(k,d,H+.01,.36,[[900,3400,1.6,.5],[2600,7200,1.4,.25]],x=>min(1,x*12)*pow(1-x,1.7),p);for(let i=0;i<9;i++)k.burst(d,H+.02+.3*pow(U(0,1),1.5),U(.002,.006),U(1800,5000),1500,.9,.35*U(.4,1),{a:.0002,p:U(-.8,.8)});yield*k.lvl(d,0,d[0].length,0,.95,1.6);return yield*ZSnd.dian(k,d,.3,2.3,.35,1.4,.6)},
    /* 大钟掉下来的风 */
    *fw(k){const d=yield*ZSnd.kong(k,3.4,[[210,.8,1,.2,9],[470,.8,1,.25,11],[980,.8,.6,.25,14],[2300,.8,.22,.3,18]],.45);return yield*k.end(d,.05,1.2)},
    /* 大钟罩下来「咣————！！」。.046 秒以前没有声音；几千斤的铜口砸在石地上；然后人在钟里面：外面的亮一下子没有了，
       只剩四面的铜壁对着嗡，每个音都是两个差一点点的，一圈一圈慢慢地打架，三秒多才散。头 .1 秒加力（那是一声巨响，压得再厚也只是更重），后面嗡的部分只调大小、不压扁，才不会毛 */
    *bo(k){const U=k.U,SR=k.SR,H=ZSnd.HIT.boom-.004,d=k.buf(5.2,2),e=k.buf(1.2,2),g=k.buf(5.1,2),M=[];
      for(const[u,w,a]of[[0,.0009,2.3],[.0012,.0005,1.6],[.0035,.0015,1.8],[.0075,.0022,1.4]])k.nw(e,u,w,a,{p:U(-.15,.15)});for(const p of[-.35,.35]){k.burst(e,0,.04,3200,1700,.55,2.2,{a:.0002,p});k.burst(e,0,.16,1300,640,.55,5,{a:.0004,p});k.burst(e,.001,.26,680,340,.55,4,{a:.001,p});yield}k.thud(e,0,1.5,.95,.22);for(const[f,a,T]of[[298,1.3,.4],[402,1.7,.38],[552,1.8,.32],[741,1.6,.26],[1010,1.2,.2],[1380,.8,.14]])k.mode(e,0,f*U(.98,1.02),a,T,{a:.0008,gl:.1,gt:.02,c:U(0,1)<.4});
      {const C=[];for(let i=0;i<70;i++){const f=320*pow(18,(i+U(0,1))/70),h=f/1000;C.push([f,U(.5,1)*.3/(1+pow(h/3.4,1.6)),.55/(1+h*.3),.0004+.001*U(0,1),U(-.6,.6),U(6,20),U(.1,.4)])}yield*k.bank(e,0,C,.015,.05,.02)}yield*k.lvl(e,0,e[0].length,.2*SR|0,.95,3.2);
      for(const c of e){const F=k.flt();for(let i=0;i<c.length;i++){if((i&31)===0)F.set(900+9000*exp(-i/SR/.08),.7);c[i]=F.lp(c[i]);if((i&4095)===4095)yield}}
      for(const[f,a,T,w]of[[54,.4,6.5,.35],[81,.6,6.2,.42],[118,.75,6,.5],[151,.7,5.6,.62],[193,.95,5.4,.55],[241,1.15,5,.72],[298,1.4,4.6,.8],[367,1.5,4.2,.95],[449,1.45,3.7,1.1],[552,1.25,3.1,1.3],[678,.95,2.5,1.5],[838,.65,1.9,1.8],[1040,.4,1.4,2.2],[1310,.22,1,2.6]])M.push([f-w/2,a*.5,T,.004+.02*exp(-f/200),-.7,0,0],[f+w/2,a*.42,T*.96,.006+.02*exp(-f/200),.7,0,0]);yield*k.bank(g,0,M,.01,.08);yield*k.lvl(g,0,g[0].length,0,.9);yield*k.lim(g,.5,.15);
      yield*k.add(d,e,H,1.6);yield*k.add(d,g,H+.002,1.6);yield*k.sub(d,H,1.3,34,58,.07,2,.3,.0015,.36);yield*k.lim(d,.6,.05);for(const c of d)for(let i=0;i<c.length;i++){c[i]*=1+.8*exp(-max(0,i/SR-H)/.09);if((i&4095)===4095)yield}return yield*k.lvl(d,0,d[0].length,1.6*SR|0,.95)},
    /* 切到外面：耳朵一下子打开，大钟扣在地上还在响，清清楚楚 */
    *ou(k){const SR=k.SR,d=k.buf(3.8,2),M=[];for(const[f,a,T,w]of[[81,.5,5,.42],[118,.8,5,.5],[193,1,4.6,.6],[241,.9,4.2,.75],[298,1,4,.8],[367,.9,3.5,.95],[449,.8,3,1.1],[552,.7,2.5,1.3],[678,.6,2,1.5],[838,.5,1.7,1.8],[1040,.42,1.4,2.2],[1310,.34,1.1,2.6],[1660,.26,.9,3],[2120,.2,.7,3.5],[2760,.14,.5,4]])M.push([f-w/2,a*.5,T,.05,-.45,0,0],[f+w/2,a*.4,T*.95,.06,.45,0,0]);yield*k.bank(d,0,M);for(const c of d){const F=k.flt();for(let i=0;i<c.length;i++){if((i&31)===0)F.set(480*pow(24,min(1,i/SR/.26)),.7);c[i]=F.lp(c[i]);if((i&4095)===4095)yield}}for(const p of[-.5,.5])yield*ZSnd.feng(k,d,0,.5,[[500,2600,.8,.12]],x=>pow(sin(3.1416*pow(x,.7)),1.6),p);return yield*k.end(d,1.4,1.2)},
    /* 大殿里的空气：很空、很轻 */
    *ha(k){const D=8.3,d=yield*ZSnd.kong(k,9.1,[[130,.8,1,.2,.6],[320,.8,.5,.25,.9],[900,.8,.09,.3,1.4],[2600,.8,.02,.3,2]],.45);return yield*ZSnd.quan(k,d,D)},
    /* 殿外很远的风，从门缝里低低地呜 */
    *wi(k){const D=9.1,d=yield*ZSnd.kong(k,9.9,[[190,3,1,.22,.5],[285,3.6,.7,.25,.7],[560,3,.14,.3,1]],.95);return yield*ZSnd.quan(k,d,D)},
    /* 宫灯：底下的小铜铃、玉片，风一来轻轻碰两三下 */
    *ln(k){const U=k.U,D=11.3,d=k.buf(12.1,2);let t=.3;while(t<11.6){const n=round(U(1,4)),p=U(-.8,.8),b=U(.4,1);for(let i=0;i<n;i++){const u=t+i*U(.07,.2),f=ZSnd.F0[(U(0,6)|0)+(i&1?3:0)]*U(5.9,6.1)*(i%3===2?1.5:1),g=b*U(.4,1)*(1-.15*i);if(u>11.5)break;k.nw(d,u,.0002,.1*g,{p});for(const[r,a,T]of[[1,1,.34],[1.006,.7,.3],[1.58,.6,.2],[1.6,.4,.18],[2.13,.3,.13],[2.44,.4,.12],[3.08,.22,.08],[3.7,.2,.07]])k.mode(d,u,f*r*U(.997,1.003),g*a*.2,T*U(.75,1.2),{a:.0012,p,c:U(0,1)<.5});yield}t+=U(1.1,2.9);yield}const m=new Float32Array(d[0].length);for(let i=0;i<m.length;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,m.length/k.SR,1.9,.36),0,.8);return yield*ZSnd.quan(k,d,D)},
    /* 一根很低的弦，弓很慢，一直在抖 */
    *xi(k){const SR=k.SR,D=6.4,d=k.buf(7.1,2);for(const[f,p,g]of[[73.4,-.35,1],[73.7,.4,.8],[110.2,.05,.55]]){const w=k.roam(5),z=k.roam(1.2),L=k.flt(),B=k.flt();L.set(620,.7);B.set(330,1.6);let ph=k.U(0,1),F=f,A=0,y0=0;for(let i=0;i<d[0].length;i++){if((i&31)===0){const t=i/SR;F=f*(1+.004*w());A=g*(.62+.38*sin(6.28318*(7.3+.5*w())*t))*(1+.25*z())}ph+=F/SR;if(ph>=1)ph-=1;y0+=(A-y0)*.01;const s=(ph*2-1)+k.rn()*.12,y=(L.lp(s)*.8+B.bp(s)*.9)*y0;d[0][i]+=y*min(1,1-p);d[1][i]+=y*min(1,1+p);if((i&4095)===4095)yield}}return yield*ZSnd.quan(k,d,D)},
    /* 笙：好几根竹管里的铜簧片一起响，四度五度叠上去，气一口推满 */
    *sg(k){const U=k.U,SR=k.SR,d=k.buf(3.2,2),n=2.5*SR|0,m=k.buf(3.2,2);for(const[f,g,p]of[[440,1,-.3],[660,.85,.3],[880,.8,-.1],[1100,.4,.5],[1320,.45,-.5],[221,.5,0]]){const w=k.roam(6),F1=k.flt(),F2=k.flt();F1.set(min(f*2.1,3200),1.6);F2.set(2300,1.4);let ph=U(0,6.28),F=f,a=0,A=0,x0=0,N=1;const dt=U(.997,1.003);for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;F=f*dt*(1+.0025*w());A=g*min(1,t/.06)*(.8+.2*sin(6.28318*5.1*t+f))*min(1,(2.5-t)/.9);N=.5*SR/(6.28318*F)/2.2}a+=(A-a)*.004;ph+=6.28318*F/SR;const x=exp(4.4*(cos(ph)-1)),s=((x-x0)*N+k.rn()*.04)*a;x0=x;const y=s*.35+F1.bp(s)*.6+F2.bp(s)*.35;m[0][i]+=y*min(1,1-p);m[1][i]+=y*min(1,1+p);if((i&4095)===4095)yield}}yield*k.add(d,m,0,1);const o=new Float32Array(m[0].length);for(let i=0;i<o.length;i++)o[i]=(m[0][i]+m[1][i])*.5;yield;yield*k.add(d,yield*k.hall(o,3.2,2,.32),.02,.5);return yield*ZSnd.fin(k,d,.7,1.3,.62)},
    /* 大鼓三份 */
    *dr(k){return yield*k.ev('dr',2,.12,1.5,function*(d,t,s){const[f,x,h,T]=[[58,.11,1.2,1.1],[65,.2,1,.95],[76,.28,.9,.75]][s];yield*ZSnd.gu(k,d,t,f,x,h,T);yield*k.lvl(d,0,d[0].length,0,.95,2);yield*k.lim(d,.5,.015)})},
    /* 按钮：小玉片碰一下铜 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.6);k.burst(d,t,.005,3200,2100,.8,.6,{a:.0001});for(const[f,a,T]of[[1290,.8,.034],[1910,.8,.034],[2760,.8,.032],[4180,.55,.024],[6000,.3,.015]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0002,c:U(0,1)<.5});k.burst(d,t,.012,780,500,.9,.5,{a:.0004})})},
    /* 抽谁先：木槌尖很轻地点一下小铜钟，一格一格 */
    *tt(k){const U=k.U;return yield*k.ev('tt',1,.02,1.2,function*(d,t){k.nw(d,t,.00015,.8);k.burst(d,t,.005,3100,1900,.8,.8,{a:.0001});k.burst(d,t,.016,900,520,.8,.8,{a:.0004});for(const[f,a,T]of[[1050,.36,.055],[1255,.42,.044],[1660,.55,.044],[2110,.5,.034],[2480,.6,.034],[3120,.4,.024],[3710,.42,.022],[4480,.28,.016],[5650,.2,.012]])k.mode(d,t,f*U(.985,1.015),a*.42,T*U(.85,1.15),{a:.0002,c:U(0,1)<.5})})},
    /* 换画面：长袖一甩 */
    *sw(k){const d=k.buf(.72,2),R=k.roam(34);for(const p of[-.4,.4])yield*ZSnd.feng(k,d,0,.5,[[460,1050,.8,.65],[1600,2900,.8,.45],[4200,5600,.9,.16]],x=>pow(sin(3.1416*pow(x,.65)),1.7)*exp(.35*R()),p);return yield*k.end(d,.08)},
    /* 牌子：竹简放到案上 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.028,.04),.55],[U(.07,.09),.3]]){k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.009,2300,1200,.7,.8*g,{a:.0002});k.thud(d,t+u,.35*g,1.8,.045);for(const[f,a,T]of[[418,.9,.05],[655,1,.042],[1010,.8,.032],[1620,.5,.022]])k.mode(d,t+u,f*U(.95,1.05),a*g*.5,T,{a:.0004,c:U(0,1)<.5});yield}})},
  };
  /* 九口编钟，一口一份：低的响三秒多，高的不到两秒 */
  for(let i=0;i<9;i++)o['b'+i]=function*(k){const f=ZSnd.F0[i],T=3.4*sqrt(220/f),d=k.buf(T,2);yield*ZSnd.zh(k,d,0,f);k.nw(d,0,.0004,.22);k.burst(d,0,.01,min(3200,f*6),f*3.2,.8,.3,{a:.0002});return yield*k.lvl(d,0,d[0].length,T*.4*k.SR|0,.95,1.15)};
  return o})();
}
// ===== 玩法：照着敲一遍，再多敲一下；敲错、想太久，头上的大钟整个罩下来 =====
const KEY='bz1',NMIN=1,NMAX=10,CAP=60;
const S={n:4,nm:[],snd:1,g:null,end:0,sn:0,bt:[],best:0,hm:0,ok:0,nx:-1};   // bt 这一桌每个人被罩住几次；best 一个人最多敲对几下；nx 下一局谁先（上一局被罩住的人）；ok 玩过几局
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号',NUM='一二三四五六七八九';
// —— 一局：f 谁先，t 第几个人次（轮到 (f+t)%n），q 整串每一下敲哪一口（0–8），by 每一下是谁加的，ct 每个人敲对几下，ph go 还在玩 over 结束，lose 被罩住的，win 把他难倒的，at 第几下出事（0 起），hit 敲成哪一口（-1 想太久） ——
function newGame(n,f=-1){return{n,f:isInt(f,0,n-1)?f:fair(n),t:0,q:n===1?[fair(9)]:[],by:n===1?[0]:[],ct:Array(n).fill(0),ph:'go',lose:-1,win:-1,at:-1,hit:-1,nw:0}}
const whoOf=g=>(g.f+g.t)%g.n,needOf=g=>g.q.length+(g.n>1?1:0);
// 这一下有几秒：头一个人慢慢想；轮到你的头一下 6 秒；后面整串越长越赶
const limOf=(g,k)=>!g.q.length?0:k===0?6:Math.max(2.2,3.5-.09*g.q.length);
// 敲第 k 下、敲的是 i：ok 对，last 对而且整串敲完，add 多加的那一下，bad 错
const judge=(g,k,i)=>k<g.q.length?(i===g.q[k]?(k+1===g.q.length?'last':'ok'):'bad'):'add';
// 多加一下，换下一个人。一个人玩：整串敲完，钟自己多加一下（安全随机数，不跟前面两下一样）
function addNote(g,i){const p=whoOf(g);if(g.n===1){S.best=Math.max(S.best,g.q.length);let x=fair(9);for(let k=0;k<20&&x===g.q[g.q.length-1]&&x===g.q[g.q.length-2];k++)x=fair(9);i=x}else g.ct[p]+=g.q.length+1;g.q.push(i);g.by.push(p);g.t++;return i}
function fail(g,k,i){const p=whoOf(g);g.ph='over';g.lose=p;g.at=k;g.hit=i;if(g.n===1){g.nw=g.q.length-1>g.old?1:0;S.best=Math.max(S.best,g.q.length-1);return}g.ct[p]+=k;g.win=g.by[g.by.length-1];S.nx=p;if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[p]++}
const rankOf=g=>Array.from({length:g.n},(_,i)=>i).sort((x,y)=>(y===g.win)-(x===g.win)||(x===g.lose)-(y===g.lose)||g.ct[y]-g.ct[x]||x-y);
function okGame(g){try{const n=g.n,arr=(a,x,y)=>Array.isArray(a)&&a.every(v=>isInt(v,x,y));if(!isInt(n,NMIN,NMAX)||!isInt(g.f,0,n-1)||!isInt(g.t,0,9999)||!arr(g.q,0,8)||g.q.length>CAP||!arr(g.by,0,n-1)||g.by.length!==g.q.length||!arr(g.ct,0,99999)||g.ct.length!==n||!['go','over'].includes(g.ph)||!isInt(g.lose,-1,n-1)||!isInt(g.win,-1,n-1)||!isInt(g.at,-1,CAP)||!isInt(g.hit,-1,8)||n===1&&!g.q.length||g.t!==g.q.length-(n===1?1:0))return null;if(n>1&&g.by.some((p,k)=>p!==(g.f+k)%n))return null;if(g.ph==='over'?g.lose<0||g.at<0||g.at>g.q.length||n>1&&(g.win<0||g.win===g.lose||!g.q.length):g.lose>=0||g.win>=0)return null;return JSON.parse(JSON.stringify({n,f:g.f,t:g.t,q:g.q,by:g.by,ct:g.ct,ph:g.ph,lose:g.lose,win:g.win,at:g.at,hit:g.hit,nw:g.nw===1?1:0,old:isInt(g.old,0,CAP)?g.old:0}))}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,CAP)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,99)?o.ok:0;S.nx=isInt(o.nx,0,NMAX-1)?o.nx:-1;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice()}else{S.sn=0;S.bt=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 —— mode：home 首页，draw 抽谁先，play 敲钟，crash 敲错到罩下来，out 大钟扣在地上，song 整串敲一遍，win 一锤定音，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,tk:0,di:0,cam:'',bi:0,ht:0,go:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof ZSnd!=='undefined'&&ZSnd.HIT&&ZSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,cam:'',ht:0});Object.assign(V,{fade:1,dim:1,rad:0,ca:0,go:0});V.wv[3]=0;for(const b of BE)Object.assign(b,{a:0,v:0,g:0});Object.assign(MAL,{on:false,t:9});Object.assign(BB,{on:true,x:0,sw:0,sv:0,cut:0,fr:0,sk:0,low:0,rt:0,fix:0});PL.on=false;CM.k=null}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n,f=-1){PL.on=false;S.n=n;S.hm=0;S.g=newGame(n,f);S.g.old=S.best;save();cutTo(()=>{ui.hide();n>1&&f<0?toDraw():toTurn()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);g.ph==='over'?toOver():toTurn()}
// 抽谁先：金光在九口钟上跑，停下来就是他（开局就抽好了）
function toDraw(){const g=S.g;fresh();mood(1,1,1);setM('draw');sfx.amb(.1);busy=true;let t=.35,d=.07;const L=[];for(let k=0;k<16;k++){L.push(t);t+=d;d*=1.13}L.forEach((t,k)=>later(t,()=>{const i=[0,1,2,5,8,7,6,3,4][k%9];strike(i,.25,.75);sfx.tick(k/15)}));later(t+.10,()=>{sfx.draw();haptic([20,30,40]);BE.forEach((b,i)=>strike(i,.5,.7));ui.first(g.f)});later(t+1.45,()=>{busy=false;sfx.swish();ui.hide();toTurn()})}
// ===== 敲 =====
// PL：on 可以敲了，k 敲到第几下，t 这一下想了几秒，lim 有几秒，st 绳子断到第几丝
const PL={on:false,k:0,t:0,lim:0,st:0,lt:0,w:0,q:[]};   // w 名字出来了、快可以敲了（从什么时候），q 太早敲的先记着，等一下马上补敲，不会漏掉
// 换人：上一个人敲完 .5 秒以后名字才换，再 .14 秒就可以敲。上一个人手快多按一下不算，下一个人看到名字马上敲也不会漏掉
function toTurn(){const g=S.g,first=mode!=='play';if(first){fresh();mood(1,1,1);setM('play');CM.k=null}Object.assign(PL,{on:false,k:0,t:0,lim:limOf(g,0),st:0,w:0,q:[]});const tk=A.tk;sfx.amb(clamp(g.q.length/14)*.9+.1);
 if(g.n===1){ui.turn(true);later(g.q.length>1?.55:.8,()=>{if(tk!==A.tk)return;const i=g.q[g.q.length-1];strike(i,1,1.25);sfx.bell(PIT[i],.8);sfx.add(PIT[i]);ui.beads();PL.w=NOW;later(.36,()=>{ui.turn();go()})})}else{ui.turn();PL.w=NOW;if(g.t)sfx.your();later(first?.45:.14,()=>{if(tk===A.tk)go()})}
 function go(){PL.on=true;PL.t=0;PL.lt=-99;const q=PL.q;PL.q=[];for(const i of q){PL.lt=-99;tap(i)}}}
function hush1(){if(PL.st){PL.st=0;sfx.calm()}BB.fr=0}
function tap(i,ago=0){const g=S.g;if(mode!=='play'||i<0||i>8||NOW-PL.lt<45)return false;if(!PL.on){if(PL.w&&NOW-PL.w>110&&PL.q.length<3){PL.lt=NOW;PL.q.push(i)}return false}PL.lt=NOW;const r=judge(g,PL.k,i),p=PIT[i];
 if(r==='bad'){fail(g,PL.k,i);save();crash(i);return true}
 strike(i,r==='add'?1.15:1,r==='add'?1.4:1);sfx.bell(p,r==='add'?.95:.8);haptic(r==='add'?[14,20,26]:12);if(!calm.matches)A.shake=Math.max(A.shake,.0035);hush1();
 if(r==='add'){sfx.add(p);PL.on=false;addNote(g,i);save();ui.added();mile(g);later(.50,()=>{if(mode==='play')toTurn()});return true}
 PL.k++;PL.t=0;PL.lim=limOf(g,PL.k);if(g.n===1&&r==='last'){PL.on=false;g.ct[0]=g.q.length;addNote(g,0);save();ui.beads(true);mile(g,1);later(.62,()=>{if(mode==='play')toTurn()});return true}
 ui.beads();if(r==='last')ui.plus();return true}
// 敲到 5、10、15、20 下：一小段滚奏
function mile(g,d=0){const l=g.q.length-d;if(l&&l%5===0&&l<=60){sfx.long(Math.min(3,l/5));for(let j=0;j<9;j++)later(.10+j*.045,()=>{BE[PIT.indexOf(j)].g=Math.max(BE[PIT.indexOf(j)].g,.9)});ui.mile(l)}}
function playStep(dt){if(mode!=='play')return;const u=PL.lim?PL.t/PL.lim:0;if(PL.on&&PL.lim){PL.t+=dt;const T=[.42,.60,.76,.90];while(PL.st<4&&u>=T[PL.st]){PL.st++;sfx.rope(PL.st);BB.sv+=(PL.st%2?.10:-.12)*PL.st;BB.fr=PL.st/4;haptic(6+4*PL.st);fray(PL.st)}if(PL.t>=PL.lim+.04){fail(S.g,PL.k,-1);save();crash(-1);return}}
 BB.low=mix(BB.low,PL.on&&PL.lim?ss(.35,1,u):0,1-Math.exp(-dt*(PL.on?5:7)));ui.timer(PL.on&&PL.lim?1-u:1)}
// 绳子断一丝：麻屑掉下来
function fray(k){if(calm.matches)return;const p=proj([BB.x,BB.y+.3,BB.z]);for(let j=0;j<4+k*3;j++)emit({k:2,x:BB.x+R(-.5,.5),y:BB.y+R(-.05,.25),z:BB.z+R(.5,1),vx:R(-.3,.3),vy:R(-.6,.1),vz:R(-.2,.3),g:1.4,dr:1.6,s:R(.010,.03),gr:.02,c:[.40,.30,.18],a:.5,L:R(.6,1.3),r:R(0,6),w:R(-4,4),fi:.02,fo:.6,fl:-9})}
// ===== 敲错：哑一声、静半拍、绳子断、抬头、整个罩下来 =====
const TF=.60;
function crash(i){const g=S.g,tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()},T0=i<0?.18:.95,T1=T0+.16,T2=T1+TF;busy=true;PL.on=false;if(S.ok<99)S.ok++;save();setS('crash');sfx.amb(0);ui.bad(i);
 if(i>=0){sfx.bad(PIT[i]);strike(i,.7,.15);haptic([50,30,20]);A.shake=calm.matches?0:.012;for(const b of BE)b.v+=R(-.35,.35);mood(.62,.7,.7,14)}
 later(Math.max(.02,T0-hitOf('snap',.01)-spk()*.6),ok(()=>sfx.snap()));later(T0,ok(()=>{BB.cut=1;BB.fix=1;A.shake=calm.matches?0:.02;haptic(30);A.cam='up';ui.gone();for(let j=0;j<18;j++)emit({k:2,x:BB.x+R(-.2,.2),y:BB.y+BIG+R(-.1,.3),z:BB.z+R(-.2,.2),vx:R(-1.4,1.4),vy:R(-.5,1.2),vz:R(-1.2,1.2),g:2,dr:1.4,s:R(.02,.05),c:[.42,.32,.20],a:.7,L:R(.5,1),r:R(0,6),w:R(-6,6),fi:.01,fo:.4,fl:-9})}));
 later(T1-.05,ok(()=>sfx.fall(TF)));let y0=4;later(T1-.001,ok(()=>{y0=BB.y}));seq().tw(T1,TF,e=>{BB.y=y0*(1-Math.pow(e,2.15));BB.sw*=.9});
 later(Math.max(T1,T2-hitOf('boom',.05)-spk()),ok(()=>sfx.boom()));later(T2,ok(()=>{BB.y=0;BB.sw=BB.sv=0;BB.sk=1;A.cam='in';A.shake=calm.matches?0:.07;haptic([200,40,90,40,60]);mood(.07,0,.05,30);V.go=0;A.go=1;seq().tw(.34,.75,e=>{V.go=1.1*e},EZ.io).at(1.10,()=>{A.go=0});V.rad=calm.matches?0:.05;V.rc=[.5,.5];for(let j=0;j<40;j++)emit({k:j%4?0:2,x:BB.x+R(-.75,.75),y:R(1.6,2.1),z:BB.z+R(-.75,.75),vx:R(-.1,.1),vy:R(-.9,-.1),vz:R(-.1,.1),g:.5,dr:.8,s:j%4?R(.003,.007):R(.03,.08),c:j%4?[1.3,.8,.35]:[.34,.29,.23],a:j%4?.9:.25,L:R(1,2.4),r:R(0,6),w:R(-1,1),fi:.05,fo:.7,fl:.02})}));
 later(T2+2.25,ok(()=>cutTo(()=>{ui.hide();toOut()})))}
const OZ=1.9;
// 切到外面：大钟扣在地上还在响
function toOut(){const g=S.g,tk=(fresh(),A.tk),ok=f=>()=>{if(tk===A.tk)f()};busy=true;mood(.95,1,1);Object.assign(BB,{on:true,cut:1,fix:1,x:0,y:0,z:OZ,sk:1,rt:.35});V.go=.35;setM('out');A.cam='out';sfx.out();for(let j=0;j<26;j++){const a=j/26*TAU;emit({k:2,x:Math.sin(a)*1.1,y:.12,z:OZ+Math.cos(a)*1.1,vx:Math.sin(a)*R(1,2.4),vy:R(.1,.5),vz:Math.cos(a)*R(1,2.4),dr:1.7,s:R(.18,.36),gr:R(.7,1.3),gd:2,c:[.40,.35,.28],a:.26,L:R(1.2,2.2),r:R(0,6),w:R(-1,1),fi:.05,fo:1.1,fl:-9})}ripple(0,OZ,1);
 later(.32,ok(()=>{ui.out();A.shake=calm.matches?0:.03;haptic([60,30,30])}));later(1.6,ok(()=>{busy=false;A.wt=0}));later(3.0,ok(()=>{if(mode==='out')toSongCut()}))}
const toSongCut=()=>cutTo(()=>{ui.hide();toSong()}),toWinCut=()=>cutTo(()=>{ui.hide();S.g.n>1?toWin():toOver()});
// 整串快快敲一遍，像一首曲子；敲错的那一下最后亮
function toSong(){const g=S.g,tk=(fresh(),A.tk),ok=f=>()=>{if(tk===A.tk)f()};BB.on=false;busy=true;mood(1.05,1.05,1.1);setM('song');A.cam='song';const e=Math.min(g.at,g.q.length-1),s=Math.max(0,e-13),d=.27;let t=.45;for(let k=s;k<=e;k++){const l=k===g.at,x=t+(l?.22:0);later(x,ok(()=>{const i=g.q[k];strike(i,l?1.2:.9,l?1.5:1);sfx.bell(PIT[i],l?.95:.7);if(l)sfx.add(PIT[i]);ui.song(k,l);if(l)A.bi=i}));t+=d+(l?.22:0)}
 later(t+.35,ok(()=>{ui.songEnd();busy=false;ui.next()}))}
function next(){if(busy||mode!=='song')return;sfx.swish();toWinCut()}
// 一锤定音：把他难倒的人赢，九口钟从低滚到高，最后一起响
function toWin(){const g=S.g,tk=(fresh(),A.tk),ok=f=>()=>{if(tk===A.tk)f()};BB.on=false;busy=true;mood(1,1,1);setM('win');A.cam='win';const H=hitOf('win',.9),T=.12+spk();later(.12,ok(()=>sfx.win()));for(let j=0;j<9;j++)later(T+H*j/9.6,ok(()=>{const i=PIT.indexOf(j);strike(i,.8,1);MAL.on=false}));
 later(T+H,ok(()=>{for(let i=0;i<9;i++)strike(i,1.3,1.5);MAL.on=false;A.shake=calm.matches?0:.05;haptic([90,40,70]);mood(1.25,1.25,1.5,10);V.rad=calm.matches?0:.04;V.rc=[.5,.4];for(let k=0;k<80;k++)emit({k:1,x:R(-1.9,1.9),y:R(.6,RT),z:R(.2,.7),vx:R(-1.6,1.6),vy:R(.4,3.4),vz:R(.4,3),g:2.2,dr:.9,s:R(.012,.032),c:[1.35,.90,.34],a:1,L:R(1.6,3.4),r:R(0,6),w:R(-9,9),fi:.01,fo:.8,fl:.02})}));later(T+H+.05,ok(()=>ui.win()));later(T+H+1.2,ok(()=>{busy=false;A.wt=0}));later(T+H+3.6,ok(()=>{if(mode==='win')toList()}))}
const toList=()=>cutTo(()=>{ui.hide();toOver()});
function goldRain(dt){A.di-=dt;if(A.di<=0&&PT.length<460){A.di=.05;emit({k:1,x:R(-2.2,2.2),y:R(4,5.4),z:R(-.6,2.4),vx:R(-.3,.3),vy:R(-.6,-.1),vz:R(-.2,.2),g:.55,dr:.8,s:R(.014,.034),c:[1.25,.86,.34],a:1,L:R(3,5),r:R(0,6),w:R(-7,7),fi:.2,fo:.8,fl:.01})}}
function toOver(){const g=S.g;fresh();BB.on=false;mood(1,1,1);setM('over');A.cam='over';sfx.amb(.1);if(g.n===1&&g.nw){g.nw=0;save();sfx.rec()}}
// 没有人碰的时候，自己轻轻响一口
function idleStep(dt){if(!['home','over'].includes(mode))return;A.ht-=dt;if(A.ht<=0){A.ht=R(1.5,2.6);const i=Math.floor(Math.random()*9);strike(i,.35,.8);MAL.on=false;sfx.bell(PIT[i],.16)}}
// 大钟平常压在画面最上面：照现在的镜头算它要吊多高
function bigStep(){if(BB.fix||!BB.on)return;const u=V3.x(V.r,V.f),tf=Math.tan(V.fov/2),sy=(y,z)=>{const q=[BB.x-V.eye[0],y-V.eye[1],z-V.eye[2]];return(1-V3.dot(q,u)/(V3.dot(q,V.f)*tf)-V.sy)/2*G.ch};BB.z=V.eye[2]-3.3;const tl=G.cw<G.ch,top=(tl?mode==='play'||mode==='crash'?G.ch*(G.ch<641?.17:.198):G.ch*.17:18)+IN[0]+(tl?G.ch*.075:30)*BB.low;let a=V.eye[1]-1,b=V.eye[1]+9;for(let i=0;i<18;i++){const m=(a+b)/2;sy(m,BB.z-1)>top?a=m:b=m}BB.y=(a+b)/2}   // 看得到的最低那一边是钟口后面那一边
// —— 每一格 ——
function sceneStep(dt){playStep(dt);idleStep(dt);if(A.cam!=='in'&&A.cam!=='up'&&LA[2].i<3.2)lamp(2,[0,3.3,3.6],[1,.80,.54],mix(LA[2].i,2.98,.2),.5);if(A.cam==='in'||A.cam==='up')LA[2].i*=.85;if(A.cam==='in'){if(!A.go)V.go=Math.max(.45,V.go*Math.exp(-dt*.42));lamp(0,[BB.x,.10,BB.z+.2],[1,.58,.24],.25+1.1*V.go,.25);lamp(1,[BB.x-.2,1.9,BB.z],[1,.62,.28],.7*V.go,.2)}else if(mode==='out')V.go*=Math.exp(-dt*.9);if(mode==='win'||mode==='over'&&S.g&&S.g.n>1)goldRain(dt)}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520,TOUCH=matchMedia('(pointer:coarse)');
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),16);fit($('fsN'),20);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const pop=(e,c='on')=>{e.className='';void e.offsetWidth;e.className=c};
const whyOf=g=>g.hit<0?(g.at>=g.q.length?'忘了再加一下':'第 '+(g.at+1)+' 下想太久'):'第 '+(g.at+1)+' 下敲错';
let tmK='',DN=0;
const ui={
 hide(){for(const k of['stp','fst','mil','sng'])$(k).className='';$('dots').replaceChildren();DN=0;delete B.dataset.s},
 first(p){txt('fsN',nameOf(p));pop($('fst'));fits()},
 // 轮到谁、要做什么；look 一个人玩，先听钟自己响一下
 turn(look){const g=S.g,n=g.q.length;delete B.dataset.s;txt('hdS',g.n===1?'一个人敲':'轮到');txt('hdN',g.n===1?'第 '+n+' 下':nameOf(whoOf(g)));txt('hdT',look?(n>1?'听，多了一下':'听清楚'):g.n===1?'照着敲 '+n+' 下':n?'照着敲 '+n+' 下，再加 1 下':'随便敲一口');$('hud').classList.toggle('new',false);void $('hud').offsetWidth;$('hud').classList.add('new');ui.beads();fits()},
 // 一排珠子：敲对一颗亮一颗；最后那颗是「加」
 beads(full){const g=S.g,q=g.q.length-(full?1:0),need=q+(g.n>1?1:0),w=$('dots'),k=full?q:PL.k;if(DN!==need||!w.children.length){DN=need;w.replaceChildren();w.dataset.l=need>14?2:1;for(let i=0;i<need;i++)w.append(el('i',g.n>1&&i===need-1?'ad':''));w.append(el('b'))}[...w.children].forEach((e,i)=>{if(e.tagName==='B'){txt(e,need>14?Math.min(k,q)+' / '+q:'');return}e.classList.toggle('on',i<k);e.classList.toggle('nx',i===k)})},
 plus(){txt('hdT','再加 1 下，随便哪一口');B.dataset.s='add';const h=$('hud');h.classList.remove('new');void h.offsetWidth;h.classList.add('new')},
 added(){const w=$('dots');[...w.children].forEach(e=>e.classList.add('on'));txt('hdT','加好了')},
 mile(l){txt('mil',l+' 下！');pop($('mil'))},
 timer(u){const k=Math.round(u*120)+(u<.38?'r':'');if(k===tmK)return;tmK=k;const e=$('tmr').firstElementChild;e.style.transform='scaleX('+u.toFixed(3)+')';$('tmr').className=u<.38?'r':''},
 bad(i){txt('hdT',i<0?'想太久了':'敲错了');B.dataset.s='bad';const w=$('dots'),e=w.children[PL.k];if(e)e.classList.add('no')},
 gone(){B.dataset.s='gone'},
 out(){const g=S.g;stamp('zz','罩住了！',g.n===1?'敲对 '+(g.q.length-1)+' 下':nameOf(g.lose),whyOf(g)+(g.at<g.q.length?'，应该是 '+NUM[g.q[g.at]]:''),'l')},
 song(k,l){const g=S.g,e=$('sng');if(!l){if(e.className!=='on'){txt(e.firstElementChild,'整串是这样');txt(e.lastElementChild,'');e.className='on'}return}txt(e.firstElementChild,'第 '+(k+1)+' 下，是 '+NUM[g.q[k]]);txt(e.lastElementChild,g.hit>=0?'敲成了 '+NUM[g.hit]:'想太久了');pop(e,'on hi')},
 songEnd(){const g=S.g;if(g.at>=g.q.length){const e=$('sng');txt(e.firstElementChild,'前面全对');txt(e.lastElementChild,'最后忘了再加一下');pop(e,'on hi')}},
 next(){const p=$('panel'),g=S.g;p.replaceChildren(btn(g.n===1?'看成绩':'看谁一锤定音','pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 win(){const g=S.g;stamp('yc','一锤定音',nameOf(g.win),'最后加的那一下，把'+nameOf(g.lose)+'难倒了','w')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,CJK[i]),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;S.nx=-1;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人敲':two(S.n)+'个人，抽谁先敲';measure()};
  ld.append(...['轮流敲。','照着前面的人敲一遍，','再多加一下，','越来越长。','敲错的，','被头上那口大钟罩住。'].map(t=>el('span','nb',t)));
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 over(p){const g=S.g;if(g.n===1)p.append(head('敲对 '+(g.q.length-1)+' 下',g.q.length-1>=S.best&&g.q.length>1?'这是最多的一次':'最多 '+S.best+' 下'));else{const l=el('div','lst');rankOf(g).forEach(i=>{const q=el('p',i===g.win?'wn':i===g.lose?'hi':'');q.append(el('b',null,nameOf(i)),el('i',null,i===g.win?'一锤定音':i===g.lose?'罩住了':''),el('strong',null,'敲对 '+g.ct[i]+' 下'));l.append(q)});l.onscroll=()=>more(l);p.append(head(nameOf(g.win)+' 一锤定音','敲到第 '+(g.at+1)+' 下，'+nameOf(g.lose)+'被罩住'),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚被罩住最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn(g.n===1?'再敲一次':'再来一局，'+nameOf(S.nx>=0&&S.nx<g.n?S.nx:g.lose)+'先敲','pri',()=>{if(busy)return;sfx.swish();start(g.n,g.n===1?-1:g.lose)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();mood(1.05,1.05,1);BB.on=true;A.ht=.8}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure()}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1],PLAY=['play','draw','crash'];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0,lw=low();BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];
 if(PLAY.includes(mode)||mode==='song'){const sg=mode==='song';if(wide()){BX[0]=IN[3]+w*(lw?.30:.26);BX[1]=lw?8:h*.10;BX[3]=h-(lw?8:h*.06)}else{BX[1]=IN[0]+(sg?h<641?96:124:h<641?128:172);BX[3]=h-IN[2]-(sg?h<641?74:88:h<641?66:84)}}else if(mode==='win'||mode==='out'){if(wide()){BX[0]=IN[3]+w*.36;BX[1]=h*.05;BX[3]=h*.96}else{BX[1]=h*.31;BX[3]=h*.93}}else if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
function shotOf(){const H=G.ch,t=V.t,q=calm.matches?0:1,tall=G.cw<H,bx=(a=4,c=2)=>[BX[0]+a,BX[1]+c,BX[2]-a,BX[3]-c],sw=(a,f,s=0)=>a*q*Math.sin(t*f+s),RK=(m=0)=>[[-RW-m,.05,.25],[RW+m,.05,.25],[-RW-m,RT,.1],[RW+m,RT,.1]];
 // 抬头：钟口整个压下来；罩住以后，人在里面往四周看
 if(A.cam==='up')return[-1.44,0,.03,BB.x,1.10,BB.z+.16,tall?1.18:1.0,0,0,0];
 if(A.cam==='in')return[-.20+.04*Math.sin(t*1.1),.5+(V.t%100)*.10,.03,BB.x,1.12,BB.z,tall?1.25:1.12,0,0,0];
 if(mode==='out')return fitCam({el:.15+sw(.01,.4),az:.34+sw(.05,.33),tgt:[0,1.2,OZ],fov:tall?.72:.58,pts:[[-1.12,0,OZ+.7],[1.12,0,OZ+.7],[-.7,2.62,OZ],[.7,2.62,OZ]],box:bx(tall?22:8,2)});
 if(mode==='win')return fitCam({el:-.02+sw(.015,.5),az:-.22+sw(.16,.36),tgt:[0,1.9,0],fov:tall?.74:.62,pts:RK(-.12),box:bx(2,2)});
 if(mode==='over')return fitCam({el:.03+sw(.015,.4),az:.16+sw(.16,.21),tgt:[0,2,0],fov:tall?.70:.58,pts:RK(tall?-.25:0),box:bx(2,2)});
 if(mode==='home')return fitCam({el:.035+sw(.012,.31),az:sw(.13,.19),tgt:[0,2,0],fov:tall?.74:.60,pts:RK(tall?-.1:0),box:bx(2,4)});
 return fitCam({el:.035+sw(.004,.31),az:sw(.014,.23),tgt:[0,1.95,0],fov:tall?.72:.56,pts:RK(0),box:bx(2,2)})}
function camera(dt){const T=A.cam==='up'?.13:A.cam==='in'?.42:.5,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:T,dt);A.shake*=Math.exp(-dt*(A.cam==='in'?7.5:6.5));A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4;bigStep()}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if((mode==='win'||mode==='out')&&!busy)A.wt+=dt;V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;sceneStep(dt);stepG(dt);stepP(dt);camera(dt)}
let last=0;
const CALM=['home','out','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();pace(raw)}}
// —— 手指：点哪一口就敲哪一口。九格照横梁分，点在两口中间也算比较近的那一口 ——
function pick(px,py){const nx=px/G.cw*2-1-V.sx,ny=1-py/G.ch*2-V.sy,tf=Math.tan(V.fov/2),as=G.cw/G.ch,u=V3.x(V.r,V.f),d=[0,1,2].map(i=>V.f[i]+V.r[i]*nx*tf*as+u[i]*ny*tf),k=(.18-V.eye[2])/d[2],x=V.eye[0]+d[0]*k,y=V.eye[1]+d[1]*k;if(k<=0||Math.abs(x)>BX0*1.62||y<.16||y>RT+.05)return-1;return clamp(Math.round(x/BX0),-1,1)+1+3*(y>BY[1]?0:y>BY[2]?1:2)}
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;if(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.panel a'))return;
 if(mode==='play'){const i=pick(e.clientX,e.clientY);if(i>=0){if(e.cancelable)e.preventDefault();tap(i)}return}
 if(e.target!==cv||busy)return;if(mode==='out'&&A.wt>.4)toSongCut();else if(mode==='win'&&A.wt>.4)toList()});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||PLAY.includes(mode)&&!(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.sheet'))||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof ZSnd!=='undefined'?new ZSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();if(mode==='play'){PL.on=false;for(const q of RUN)q.kill();RUN.clear();A.tk++}$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;if(mode==='play'){busy=false;mode='';toTurn()}$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();if(!busy)goHome(true)};
// 看规则的时候时间停下来
const KEYS={};for(let i=1;i<=9;i++){KEYS['Digit'+i]=i-1;KEYS['Numpad'+i]=i-1}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.repeat||!(e.code in KEYS)||e.target.tagName==='INPUT'||mode!=='play')return;e.preventDefault();audioOn();tap(KEYS[e.code])});
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：这个人从头照着敲，时间重新算
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){save();if(mode==='play'){for(const q of RUN)q.kill();RUN.clear();A.tk++;busy=false;mode='';toTurn()}}});
function warm(){fresh();mode='win';for(const b of BE)b.g=.5;MAL.on=true;MAL.t=.1;BB.fix=1;BB.y=3;BB.z=2;BB.cut=0;V.go=.4;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,2,2],[1,1,1],.1);for(let j=0;j<6;j++)emit({k:j,x:0,y:1,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});measure();camTo(shotOf(),0);stepG(.02);draw();BB.cut=1;draw();fresh();mode='boot';CM.k=null}
const PIC=[];
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['zz','yc']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 {const t=$('stp'),q=$('sng'),c=$('fst'),m=$('mil'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});pic(t.firstElementChild,'zz','');t.className='on l';q.firstElementChild.textContent='第 7 下，是 五';q.className='on hi';txt('fsN','阿明');c.className='on';m.textContent='5 下！';m.className='on';const d=el('div','acts');d.append(btn('换人数','',()=>{}));p.append(btn('看谁一锤定音','pri',()=>{}),d);await fr();await fr();t.className=q.className=c.className=m.className='';p.replaceChildren()}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
