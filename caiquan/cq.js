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
// ===== 画面 1：底子（从「狮吼功」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具、载模型 =====
// 坐标：x 向右，y 向上，z 朝下面（左边）那一位。地板 y=0，擂台的中心在 (0,0,0)
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（爆开的光、两盏灯笼、面前那一盏） ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform vec2 uRg;uniform sampler2D uNz,uEv;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xz;if(d.y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.5+.5;}
vec3 env(vec3 d,float f){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;return textureLod(uEv,oc(d),min(log2(1.+f*50.),5.)).rgb*4.*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.3;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
vec2 sm(vec2 p){return textureLod(uNz,p,2.8).xy-.5;}
vec3 trs(vec3 p,vec3 w){return textureLod(uNz,p.yz,2.8).xyz*w.x+textureLod(uNz,p.zx,2.8).xyz*w.y+textureLod(uNz,p.xy,2.8).xyz*w.z-.5;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。打的时候镜头在正上方，朝上的甲片照到的是天花板：左上一大面柔光、右边一条细灯、正上方两条横的，中间留黑，手一动亮光就滑过去。竖起来的拳头照到的是旁边那几面
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是人站的这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5));}
// 天花板上的一面灯：在头顶高 1 的平面上，c 中心、s 半宽半长
float cl(vec2 q,vec2 c,vec2 s,float f){vec2 e=abs(q-c),k=smoothstep(s+f,s-f*.7,e);return k.x*k.y*min(1.,(s.x+.012)/(s.x+f*.5))*min(1.,(s.y+.012)/(s.y+f*.5));}
vec3 env0(vec3 d,float f){float dn=-d.y,k=1.;vec3 gl=vec3(0.);if(dn>0.){k=mix(.62,.08,smoothstep(.0,.60,dn));gl=vec3(.050,.022,.0075)*smoothstep(-.05,.50,dn)*smoothstep(1.15,.35,dn);d.y=-d.y;}
 vec3 L=mix(vec3(.0135,.0060,.0026),vec3(.0070,.0052,.0046),smoothstep(0.,.50,d.y));
 L+=vec3(1.,.90,.72)*2.25*bx(d,-54.,32.,vec2(.20,.40),.05+f);
 L+=vec3(1.,.95,.84)*4.4*bx(d,58.,26.,vec2(.075,.52),.03+f);
 L+=vec3(1.,.90,.70)*1.75*bx(d,-15.,15.,vec2(.105,.46),.045+f);
 L+=vec3(1.,.94,.82)*3.0*bx(d,15.,14.,vec2(.030,.44),.025+f);
 L+=vec3(1.,.78,.46)*.42*bx(d,34.,10.,vec2(.12,.30),.08+f);
 L+=vec3(1.,.72,.38)*1.25*bx(d,100.,24.,vec2(.18,.46),.06+f);
 L+=vec3(1.,.88,.66)*3.6*bx(d,-98.,22.,vec2(.09,.46),.04+f);
 L+=vec3(1.,.72,.38)*2.4*bx(d,-139.,20.,vec2(.085,.46),.04+f);
 L+=vec3(1.,.68,.32)*1.3*bx(d,-161.,22.,vec2(.055,.40),.04+f);
 L+=vec3(1.,.93,.78)*2.9*bx(d,160.,28.,vec2(.12,.44),.05+f);
 if(d.y>.12){vec2 q=d.xz/d.y;float w=f*(1.+dot(q,q));
  L+=vec3(1.,.93,.80)*3.3*cl(q,vec2(-.66,-.08),vec2(.21,1.15),.03+w)*(1.-.45*smoothstep(-.42,-.92,q.x));      // 左边一大面柔光
  L+=vec3(1.,.95,.86)*4.6*cl(q,vec2(.40,0.),vec2(.036,1.7),.016+w);                                            // 右边一条细的
  L+=vec3(1.,.92,.76)*3.0*(cl(q,vec2(-.03,.125),vec2(.27,.034),.014+w)+cl(q,vec2(-.03,-.175),vec2(.27,.034),.014+w));   // 正上方两条横的
  L+=vec3(1.,.86,.64)*1.0*(cl(q,vec2(-.03,.50),vec2(.25,.055),.04+w)+cl(q,vec2(-.03,-.58),vec2(.25,.055),.04+w));
  L+=vec3(1.,.76,.45)*.90*cl(q,vec2(1.30,0.),vec2(.30,1.4),.10+w);
  L+=vec3(1.,.87,.63)*.40*smoothstep(.34,-.62,q.x*.92+q.y*.38)*smoothstep(1.5,.8,length(q));}      // 一大片从左上往右下暗下去的微光：平的甲片每一面亮度都不一样
 // 水晶灯：一圈小灯泡，金子一转就闪一下
 for(int i=0;i<11;i++){float q=float(i),a=q*.5712+.4,e=.42+.10*sin(q*2.7);vec3 c=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));float w=.030+f*.9;L+=vec3(1.,.86,.62)*13.*exp(-dot(d-c,d-c)/(w*w))*(.030*.030)/(w*w)*(.7+.6*fract(q*.618));}
 return L*k+gl;}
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
// 金子：四周的灯、主光、灯笼。角落里照到的是别的金子，不是黑，是暗暗的橘红。ao 遮蔽，sf 影子多糊
const GLD=`vec3 gO=vec3(0.),gK=vec3(.050,.0150,.0022),gE=vec3(1.,.80,.46);   // gO 往外是哪一边（0 = 四面都空）；gK 角落里照到什么颜色；gE 斜斜看过去的颜色
vec3 gold(vec3 N,vec3 V,vec3 w,vec3 S,vec3 F0,float ro,float ao,float sf){ro=clamp(ro,.07,.75);{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=nl>0.?shadow(S,.0010+.0018*(1.-nl),sf):0.;vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=F0+(max(gE*(1.-ro),F0)-F0)*fr*.8;
 float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);vec3 dk=gK*uAmb;if(dot(gO,gO)>.1){float k=dot(R,gO);so*=mix(.08,1.,smoothstep(-.35,.50,k));dk=dk*.55+env(R-gO*2.*min(k,0.),.34)*F0*mix(F0,vec3(.86,.72,.50),.45)*.29;}vec3 E=mix(dk,env(R,ro*.62),so);
 vec3 c=F*(E+lan(w,R,ro)*2.1*ao)+F*dif(w,N)*.20*ao;return c+uKeyC*nl*sh*F*(ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25)+.014)*mix(ao,1.,.35);}
// 太亮的地方压一压，留住金色，不要变成白的
vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),hb=smoothstep(.30,1.2,mx)*smoothstep(6.,3.,mx);c*=vec3(1.,mix(1.,.93,hb),mix(1.,.80,hb));return c/(1.+max(mx-1.4,0.)*.16);}
float hA(float y){return .5+.5*exp(-max(y,0.)*.5);}`;
const FS0=HEAD+`void main(){}`;
// —— 小东西：0 光点 1 金箔 2 烟 3 火花（顺着飞的方向拉长） 4 火团 5 光圈 ——
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;uniform vec2 uBy;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=aF.w>2.5&&aF.w<3.5?smoothstep(1.6,5.2,q.w):smoothstep(.35,1.3,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
 if(t>2.5&&t<3.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(S/q.w+1e-5),1.,26.);e.x*=st;e.y*=.55;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
 else if(t>5.5){e.y*=aG.z;k.z=q.x>0.?-1.:1.;}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5||t>3.5&&t<4.5)k.z=(aD.y+S*dot(e,uBy)+.01)/(S*.8*(abs(uBy.x)+abs(uBy.y))+.02);
 q.xy+=e*S*vec2(uAs,1.);if(aG.w>0.){vec4 z=uVP*vec4(aD.xyz-vec3(uVP[0][3],uVP[1][3],uVP[2][3])*aG.w,1.);if(z.w>.3)q.z=z.z/z.w*q.w;}gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5||t>5.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5){float s=k.y,an=atan(u.y,u.x),r=max(abs(u.x*.96+u.y*.22),abs(u.y*.90-u.x*.26))+.07*sin(an*3.+s*5.)+.05*sin(an*7.+s*9.),a=smoothstep(.80,.72,r)*c.a,q=u.x*cos(s*3.)+u.y*sin(s*3.),w=u.x*sin(s*2.3)-u.y*cos(s*2.3),g=abs(fract(q*.8+.22*sin(w*3.+s*4.)+s)-.5)*2.;o=vec4(c.rgb*(mix(vec3(.10,.050,.014),vec3(.78,.50,.17),g*g)+vec3(.55,.44,.24)*smoothstep(.80,1.,g))*a,a);}
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.42);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x)*.62;o=vec4(c.rgb*c.a*a,0.);}
 else if(t<4.5){float T=c.r;vec2 v=u*(1.+.25*T);float n=texture(uNz,v*.23+k.y+vec2(0.,T*.06)).w*.56+texture(uNz,v*.61-k.y*1.7).w*.30+texture(uNz,v*1.5+k.y*2.3).w*.14;float a=smoothstep(1.,.18,d)*smoothstep(.34,.58,n+.40*(1.-d)*(.40+T*.60)-.10)*c.a*smoothstep(0.,.6,k.z);float h=clamp(T*(1.18-.62*d)*(.16+1.62*smoothstep(.30,.72,n)),0.,1.25);vec3 e=vec3(3.5*h*h+.25*h,1.62*h*h*h,.50*pow(h,5.));o=vec4((e+vec3(.020,.015,.013)*(1.-T))*a,a*mix(.94,.86,T));}
 else if(t>5.5){float s=k.y,ca=cos(s),sa=sin(s);vec2 v=mat2(ca,sa,-sa,ca)*u;float r=max(max(abs(v.x*.92+v.y*.24),abs(v.y*1.06-v.x*.35)),abs(v.x*.72+v.y*.80)*1.02),n=texture(uNz,u*vec2(.35,.10)+s).w-.5,a=smoothstep(.98,.52,r+n*.22)*smoothstep(1.,.62,abs(u.y))*c.a,e=smoothstep(.0,.55,a)*smoothstep(1.02,.45,a)*smoothstep(-.35,.85,u.x*k.z);o=vec4((vec3(.0085,.0058,.0036)*(1.+2.*n)+c.rgb*e)*a,a);}
 else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
// —— 最后合成 ——
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv;uniform vec2 uRc;uniform vec3 uRy;uniform float uDg;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
 if(uRad>.001){vec2 d=(u-uRc)*uRad*smoothstep(.16,.62,length((u-uRc)*vec2(uAs,1.))/max(uAs,1.));float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),W=0.;c=vec3(0.);for(int i=0;i<14;i++){float f=(float(i)+j)/14.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1);
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 if(uDg>.001){vec2 z=abs(u0-.5)*2.;float e=pow(max(z.x,z.y),3.)*.6+smoothstep(.75,1.5,length(z))*.7;c=mix(c,c*vec3(1.05,.34,.24)+vec3(.12,.006,.002),clamp(e*uDg,0.,1.)*.8);}
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=tm(c);{float y=max(c.r,max(c.g,c.b)),w=smoothstep(.02,.30,(c.r-c.b)/(y+.02))*step(c.b,c.g)*(1.-smoothstep(.04,.55,y));c*=mix(vec3(1.),vec3(1.05,.875,.70),w);}c=pow(c,vec3(1./2.2));
 c=mix(c,c*c*(3.-2.*c),.30);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
// 细纹：开机时算一次，R G B 高低起伏，A 云雾；四边接得起来
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

// 浮雕：把字和花纹的图变成 RG 斜度、B 高低、A 抹开的高低（凹下去的地方要暗一点）
const FRL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uG;void main(){vec3 r=vec3(0.);vec2 k=vec2(0.);float w=0.,b=0.,v=0.;for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){vec2 d=vec2(x,y);float g=exp(-dot(d,d)*uG),s=texture(uS,u+d*uP).r;r+=vec3(s*d,s)*g;w+=g;g=exp(-dot(d,d)*.09);s=texture(uS,u+d*uP*2.).r;b+=s*g;k+=s*d*g;v+=g;}
 r/=w;o=vec4(clamp((r.xy*uG*2.*4.*.72+k/v*.09*2.*4.*1.1)*.5+.5,0.,1.),r.z,b/v);}`;
function relief(src,w,h,sg,wrap,p){const s=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,s);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,gl.RGBA8,w,h);const f=fboT(t);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,w,h);gl.useProgram(p.p);bindT(p,'uS',0,s);gl.uniform2f(p.u.uP,1/w,1/h);gl.uniform1f(p.u.uG,.5/(sg*sg));quad();gl.deleteFramebuffer(f);gl.deleteTexture(s);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return t}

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
 up(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:this.i.length,b,e}}}
// 固定的随机数：每次开机、每台手机长得一模一样
const sdr=s=>()=>{s=(s*16807)%2147483647;return(s-1)/2147483646};
// 一圈一圈的面：P(角度, 第几圈) 给位置，A(角度, 第几圈, 位置) 给 [横, 直, 材质, 遮蔽]。方向从旁边的三角形平均出来
function rings(n,m,P,A,o={}){const M=new Mesh(),p=[],N=[],id=(i,j)=>j*n+(i%n);for(let j=0;j<m;j++)for(let i=0;i<n;i++){p.push(P(i/n*TAU,j,i));N.push([0,0,0])}
 const T=(a,b,c)=>{const x=V3.x(V3.sub(p[b],p[a]),V3.sub(p[c],p[a]));for(const k of[a,b,c]){N[k][0]+=x[0];N[k][1]+=x[1];N[k][2]+=x[2]}};
 for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){T(id(i,j),id(i+1,j),id(i,j+1));T(id(i,j+1),id(i+1,j),id(i+1,j+1))}
 for(let j=0;j<m;j++)for(let i=0;i<=n;i++){const k=id(i,j),q=A?A(i/n*TAU,j,p[k],i):[0,0,0,1];M.vt(p[k],o.N&&o.N(i/n*TAU,j,p[k])||V3.nz(N[k]),q[0],q[1],q[2],q[3])}
 for(let j=0;j<m-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+n+1;M.i.push(a,a+1,b,b,a+1,b+1)}return M}
const ball=(r,n=10,m=0)=>new Mesh().lathe(Array.from({length:7},(_,i)=>{const a=-PI/2+i/6*PI;return[Math.cos(a)*r,Math.sin(a)*r,m]}),n,{cr:-1});
// 三次曲线：经过每一点
function spl(P,t){const n=P.length-1,x=clamp(t)*n,i=Math.min(n-1,Math.floor(x)),f=x-i,g=k=>P[clamp(k,0,n)],a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);return b.map((_,k)=>.5*(2*b[k]+(c[k]-a[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(3*b[k]-a[k]-3*c[k]+d[k])*f*f*f))}
// 树枝：P 中心线，rf(第几段 0..1, 角度) 半径。u 绕一圈，v 沿着长度
function tube(P,rf,n,m,mt,ao){const L=P.length,F=[];let u=[1,0,0],s=0;P.forEach((p,i)=>{const t=V3.nz(V3.sub(P[Math.min(L-1,i+1)],P[Math.max(0,i-1)]));u=V3.nz(V3.add(u,t,-V3.dot(u,t)));if(i)s+=V3.len(V3.sub(p,P[i-1]));F.push([p,u,V3.x(t,u),s])});
 return rings(n,L,(a,j)=>{const[p,u,w]=F[j],r=rf(j/(L-1),a,p);return[0,1,2].map(k=>p[k]+(u[k]*Math.cos(a)+w[k]*Math.sin(a))*r)},(a,j,p)=>[a/TAU,F[j][3],mt,ao?ao(p,j/(L-1)):1])}
// 转向（四元数）
const Q={ax:(v,a)=>{const s=Math.sin(a/2);return[v[0]*s,v[1]*s,v[2]*s,Math.cos(a/2)]},mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 up(n){const l=Math.hypot(n[2],n[0])||1e-6;return l<1e-5?(n[1]>0?[0,0,0,1]:[1,0,0,0]):Q.ax([n[2]/l,0,-n[0]/l],Math.acos(clamp(n[1],-1,1)))},     // 把朝上的转到朝 n
 rot(q,v){const t=V3.x(q,v).map((x,i)=>x+q[3]*v[i]),c=V3.x(q,t);return[v[0]+2*c[0],v[1]+2*c[1],v[2]+2*c[2]]}};
// —— 粒子 ——
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0,pl:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
// —— 开机 ——
const SHW=1536,SHH=1536;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
// 影子：显卡自己会比对深浅。少数手机不会，会全黑。开机先试一次，不行就换成自己比
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
function refl(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.rf&&G.rf.w===w&&G.rf.h===h)return G.rf;if(G.rf){gl.deleteTexture(G.rf.t);gl.deleteFramebuffer(G.rf.f);gl.deleteRenderbuffer(G.rf.d)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:gl.LINEAR_MIPMAP_LINEAR}),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);return G.rf={w,h,t,f,d}}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};

// ===== 画面 2：每样东西长什么样子 =====
// 一张弯弯的面：P(u,v) 给位置，方向自己平均出来
function sheet(M,nu,nv,P,A){const p=[],N=[],w=nu+1;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){p.push(P(i/nu,j/nv));N.push([0,0,0])}const T=(a,b,c)=>{const x=V3.x(V3.sub(p[b],p[a]),V3.sub(p[c],p[a]));for(const k of[a,b,c])for(let d=0;d<3;d++)N[k][d]+=x[d]},I=[];
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*w+i;T(a,a+1,a+w);T(a+w,a+1,a+w+1);I.push(a,a+1,a+w,a+w,a+1,a+w+1)}const b=M.v.length/10;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const k=j*w+i,q=A?A(i/nu,j/nv):[0,0,0,1];M.vt(p[k],V3.nz(N[k]),q[0],q[1],q[2],q[3])}for(const i of I)M.i.push(b+i);return M}
// 地上的浮雕：一格 45 度，横着接得起来；上半是火焰纹（中间那个小圆），下半是卷云（外面那一圈）
function cloudCv(){const S=1024,c=document.createElement('canvas');c.width=c.height=S;const k=c.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,S,S);k.strokeStyle=k.fillStyle='#fff';k.lineCap='round';k.lineJoin='round';
 const wr=f=>{for(const o of[-S,0,S]){k.save();k.translate(o,0);f();k.restore()}},sp=(x,y,r,t,d,a0,w)=>{k.beginPath();for(let i=0;i<=60;i++){const q=i/60,a=a0+d*q*t*TAU,R=r*(1-q*.90);k[i?'lineTo':'moveTo'](x+Math.cos(a)*R,y+Math.sin(a)*R)}k.lineWidth=w;k.stroke()},
 cur=(w,...p)=>{k.lineWidth=w;k.beginPath();k.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=6)k.bezierCurveTo(...p.slice(i,i+6));k.stroke()};
 // 卷云：y 512..1024，一格两朵，一大一小，尾巴连过去
 const cl=(x,y,s,d)=>{const f=v=>x+v*s*d;sp(f(-62),y+18*s,62*s,1.65,d,d>0?PI:0,24*s);sp(f(62),y+18*s,62*s,1.65,-d,d>0?0:PI,24*s);sp(f(0),y-62*s,74*s,1.75,d,PI/2,26*s);cur(24*s,f(-124),y+18*s,f(-126),y+92*s,f(-60),y+112*s,f(0),y+92*s,f(60),y+112*s,f(126),y+92*s,f(124),y+18*s);cur(18*s,f(0),y+92*s,f(30),y+150*s,f(120),y+160*s,f(210),y+118*s,f(250),y+100*s,f(262),y+60*s,f(236),y+40*s)};
 wr(()=>{cl(240,740,1.30,1);cl(752,770,1.12,-1);for(const[x,y,r]of[[496,610,46],[1012,620,50],[500,950,40],[1004,960,34]])sp(x,y,r,1.4,1,.6,17)});
 // 火焰：y 0..512，八朵往同一边卷的火，里面一条一条线
 const fl=(x,h,w)=>{const y0=500;for(const[s,lw]of[[1,22],[.56,16]]){const a=w*s,t=y0-h*(.36+.64*s),q=x+w*.62;k.lineWidth=lw;k.beginPath();k.moveTo(x-a,y0);k.bezierCurveTo(x-a*1.25,y0-h*.42*s,x-a*.10,y0-h*.52*s,q-w*.55*(1-s),t);k.bezierCurveTo(q+w*.10,t+h*.34*s,x+a*.62,t+h*.36*s,x+a*.96,y0-h*.26*s);k.quadraticCurveTo(x+a*1.04,y0-h*.10,x+a*.80,y0);k.stroke()}};
 wr(()=>{for(let i=0;i<2;i++){const x=256+i*512;fl(x-40,440,150);fl(x+210,270,74)}});
 return c}
// 四个角的金柱：莲花座、红漆柱身、三道金箍（绳子从这里出去）、顶上一朵莲花托着金珠。材质 0 金 1 绳子 2 红漆
const PSX=2.05,PSZ=3.05,ROPE=[.62,.98,1.34];
function postMesh(hi){const n=hi?30:14,L=[[.30,0,0,.4],[.31,.05,0,.8],[.30,.09,0,1],[.235,.12,0,.6],[.255,.17,0,1],[.25,.22,0,1],[.185,.27,0,.55],[.165,.31,0,.8],[.15,.33,0,.6],[.118,.35,2,.6],[.112,.50,2,1]];
 for(const y of ROPE)L.push([.112,y-.085,2,.8],[.118,y-.080,0,.6],[.150,y-.065,0,1],[.158,y-.03,0,1],[.158,y+.03,0,1],[.150,y+.065,0,1],[.118,y+.080,0,.7],[.112,y+.085,2,.6]);
 L.push([.112,1.46,2,.8],[.120,1.48,0,.6],[.150,1.50,0,1],[.145,1.535,0,.8],[.095,1.56,0,.5],[.100,1.60,0,.8],[.175,1.68,0,1],[.185,1.72,0,1],[.15,1.735,0,.5],[.07,1.74,0,.35]);const M=new Mesh().lathe(L,n,{cr:.5,f:(a,y)=>y>.10&&y<.24||y>1.61&&y<1.725?1+.075*Math.abs(Math.cos(a*4)):1});M.add(ball(.128,hi?22:12,0),M4.T(0,1.83,0));return M}
// 红金绳子：四边、每边三条，中间微微垂下来。u 绕一圈，v 沿着长度
function ropeMesh(hi,sd){const M=new Mesh(),n=hi?26:9;for(const y of ROPE)for(const[a,b]of[[[[-PSX,-PSZ],[PSX,-PSZ]],[[PSX,PSZ],[-PSX,PSZ]],[[-PSX,PSZ],[-PSX,-PSZ]],[[PSX,-PSZ],[PSX,PSZ]]][sd]]){const L=Math.hypot(b[0]-a[0],b[1]-a[1]);M.add(tube(Array.from({length:n+1},(_,i)=>{const t=i/n;return[mix(a[0],b[0],t),y-.055*L/4*(1-(2*t-1)**2),mix(a[1],b[1],t)]}),()=>.040,hi?9:5,n+1,1),M4.I())}return M}
// 崩出去的小甲片：一块弯弯的、有厚度的破片。u 1 = 断面
function chipMesh(){const M=new Mesh(),F=sdr(771),P=[];for(let i=0;i<6;i++){const a=(i+(F()-.5)*.7)/6*TAU,r=.7+F()*.45;P.push([Math.cos(a)*r,Math.sin(a)*r*.72])}const z=(x,y,s)=>.20*x*x*-1+s*.16;
 for(const s of[1,-1]){const N=P.map(p=>V3.nz([p[0]*.4,s,p[1]*.25])),I=P.map((p,j)=>M.vt([p[0]*.92,z(p[0],p[1],s),p[1]*.92],N[j],0,0,3,1)),c=M.vt([0,z(0,0,s)+.03*s,0],[0,s,0],0,0,3,1);for(let j=0;j<6;j++){const e=(j+1)%6;s>0?M.i.push(c,I[e],I[j]):M.i.push(c,I[j],I[e])}}
 for(let j=0;j<6;j++){const e=(j+1)%6,a=P[j],b=P[e],n=V3.nz([b[1]-a[1],0,a[0]-b[0]]),q=(p,s)=>M.vt([p[0]*.92,z(p[0],p[1],s),p[1]*.92],n,1,0,3,1);M.q(q(a,1),q(b,1),q(a,-1),q(b,-1))}return M}
// 竹竿：一节一节
function caneMesh(){const L=[];for(let i=0;i<9;i++){const y=i/9;L.push([.92,y+.004,4,.7],[1.0,y+.012,4,1],[.94,y+.09,4,1],[1.0,y+.105,4,1])}L.push([.94,1,4,1],[.02,1.004,4,1]);return new Mesh().lathe([[.02,0,4,.6],...L],12,{cr:.6})}

// 描金黑漆的手臂：接在护臂后面，一节一节金箍。y 0 在护臂里面，一直伸到画面外
const ARL=4.4;
function armMesh(hi){const n=hi?44:18,L=[[.002,-.060,0,1],[.10,-.054,0,1],[.15,-.034,0,.6],[.17,-.034,0,.6],[.20,-.048,0,1],[.25,-.050,0,1],[.28,-.030,0,.6],[.31,-.028,0,.6],[.36,-.034,0,1],[.41,-.020,0,1],[.44,.004,0,1],[.446,.03,0,.8],[.44,.05,6,.8]];for(let i=0;i<8;i++){const y=.34+i*.56,r=.440+.006*i;L.push([r,y-.145,6,.8],[r+.004,y-.140,0,.5],[r+.034,y-.120,0,1],[r+.036,y-.098,0,1],[r+.010,y-.080,0,.55],[r+.012,y-.070,0,.6],[r+.058,y-.045,0,1],[r+.070,y,0,1],[r+.058,y+.045,0,1],[r+.012,y+.070,0,.6],[r+.010,y+.080,0,.55],[r+.036,y+.098,0,1],[r+.034,y+.120,0,1],[r+.004,y+.140,0,.5],[r,y+.145,6,.8])}L.push([.49,ARL,6,1]);return new Mesh().lathe(L,n,{cr:.55})}
// 裂缝：在「直手」从上面看的平面上（x 左右、z 前后）画折线，存成「离裂缝多远」的图，放多大都是利的。R 第一层（三条大的）G 第二层 B 第三层（整片碎开）A 崩掉的小片
const CKD=.055,CKB=[1.05,2.25,2.1,4.2];                          // 多宽以内算得出距离；图包住 x ±1.05、z −2.25..1.95
function crackMesh(){const F=sdr(4242),V=[],seg=(a,b,wa,wb,c)=>{const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1e-4,ux=dx/l*CKD,uz=dz/l*CKD,P=[[a[0]-ux-uz,a[1]-uz+ux],[a[0]-ux+uz,a[1]-uz-ux],[b[0]+ux-uz,b[1]+uz+ux],[b[0]+ux+uz,b[1]+uz-ux]];for(const i of[0,1,2,2,1,3])V.push(P[i][0],P[i][1],a[0],a[1],b[0],b[1],wa,wb,c)},
 // 一条裂缝：照几个点走，中间折来折去，越到尾巴越细，路上分岔
 bolt=(P,c,w,br,jg=1)=>{const Q=[];for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-4,n=Math.max(1,Math.round(l/.080));for(let k=0;k<n;k++){const t=(k+(k?(F()-.5)*.6:0))/n,o=k?(F()-.5)*.062*jg:0;Q.push([mix(a[0],b[0],t)-(b[1]-a[1])/l*o,mix(a[1],b[1],t)+(b[0]-a[0])/l*o])}}Q.push(P[P.length-1]);const m=Q.length-1,W=t=>w-(w-.82)*Math.pow(Math.max(0,(t-.5)/.5),1.3);for(let i=0;i<m;i++)seg(Q[i],Q[i+1],W(i/m),W((i+1)/m),c);
  for(let k=0;k<br&&m>2;k++){const i=1+Math.floor(F()*(m-1)),d=Math.atan2(Q[i+1][1]-Q[i][1],Q[i+1][0]-Q[i][0])+(F()<.5?-1:1)*(.55+F()*.65),l=.10+F()*.17;bolt([Q[i],[Q[i][0]+Math.cos(d)*l,Q[i][1]+Math.sin(d)*l]],c,w-.035,br>2&&k<1?1:0)}};
 // 第一层：手背上三条大的，手指各一条
 bolt([[-.13,-1.06],[.07,-.66],[-.07,-.30],[.15,.04],[.04,.46],[.24,.98],[.10,1.5]],0,1,5);bolt([[.07,-.66],[.31,-.75],[.52,-.46],[.60,-.40]],0,.99,3);bolt([[-.07,-.30],[-.29,-.45],[-.52,-.22],[-.60,-.1]],0,.99,3);bolt([[-.27,-1.10],[-.09,-1.27],[.02,-1.45]],0,.97,1);bolt([[.25,-1.18],[.11,-1.30],[-.01,-1.24]],0,.96,1);bolt([[-.50,-1.30],[-.36,-1.42],[-.24,-1.36]],0,.96,1);
 // 第二层
 bolt([[-.40,-1.02],[-.22,-.78],[-.40,-.56],[-.29,-.45]],1,1,3);bolt([[.36,-.95],[.22,-.52],[.40,-.16],[.30,.22],[.52,.5]],1,1,4);bolt([[-.52,.12],[-.22,.40],[-.36,.86],[-.12,1.30],[-.32,1.86]],1,1,5);bolt([[.24,.98],[.46,1.24],[.22,1.62],[.36,1.9]],1,.99,3);bolt([[.07,-.66],[-.14,-.84],[-.22,-.78]],1,.98,1);bolt([[-.07,-.30],[.22,-.24],[.40,-.16]],1,.98,2);
 for(const[x,z]of[[-.37,-1.64],[-.12,-1.66],[.12,-1.60],[.35,-1.08],[.35,-1.40],[-.12,-1.05]])bolt([[x-.15,z+(F()-.5)*.16],[x,z],[x+.15,z+(F()-.5)*.20]],1,.98,2);bolt([[-.30,-.42],[-.46,-.34],[-.58,-.50]],1,.98,1);bolt([[-.86,-.62],[-.70,-.72],[-.64,-.92]],1,.98,1);
 // 第三层：从手背中间一圈一圈碎开
 {const C=[-.01,-.55],n=13,A=Array.from({length:n},(_,i)=>(i+(F()-.5)*.6)/n*TAU),pt=(a,r)=>[C[0]+Math.cos(a)*r*.62,C[1]+Math.sin(a)*r];for(const a of A)bolt([pt(a,.10+F()*.05),pt(a+(F()-.5)*.2,.44),pt(a+(F()-.5)*.25,.95)],2,1,2);for(const r of[.17,.38,.66])for(let i=0;i<n;i++)if(F()<.86)bolt([pt(A[i],r*(.85+F()*.3)),pt(A[(i+1)%n]+(i===n-1?TAU:0),r*(.85+F()*.3))],2,.99,0,.7)}
 for(let i=0;i<16;i++){const z=.10+i*.115,x=(F()-.5)*.5;bolt([[x-.32-F()*.2,z+(F()-.5)*.3],[x,z],[x+.30+F()*.2,z+(F()-.5)*.3]],2,.99,2)}
 for(const x of[-.37,-.12,.12,.35])for(let k=0;k<5;k++){const z=-1.02-k*.19;bolt([[x-.15,z+(F()-.5)*.2],[x+.15,z+(F()-.5)*.2]],2,.98,1)}for(let k=0;k<6;k++){const t=k/6,x=-.36-.5*t,z=-.30-.66*t;bolt([[x-.13,z+.12*F()],[x+.13,z-.12*F()]],2,.98,1)}
 // 崩掉的小片：不规则的多边形，边上 0、中间 1
 for(const[x,z,r]of[[.075,-.655,.115],[.33,-.74,.080],[-.27,-.45,.105],[-.075,-.295,.085],[.39,-.16,.090],[.15,.05,.095],[-.36,.84,.110],[.25,1.0,.105],[-.12,-1.28,.066],[.12,-1.60,.060],[-.37,-1.62,.062],[.35,-1.10,.062],[-.70,-.72,.070],[-.20,.42,.08]]){const n=6+Math.floor(F()*2),A=Array.from({length:n},(_,i)=>{const a=(i+(F()-.5)*.7)/n*TAU,q=r*(.90+F()*.72);return[x+Math.cos(a)*q,z+Math.sin(a)*q]});for(let i=0;i<n;i++){const a=A[i],b=A[(i+1)%n];V.push(x,z,0,0,0,0,1,0,3,a[0],a[1],0,0,0,0,0,0,3,b[0],b[1],0,0,0,0,0,0,3)}}
 return new Float32Array(V)}
const VCK=HEAD+`in vec2 aP;in vec4 aD;in vec3 aE;out vec2 p;flat out vec4 d;out vec2 w;flat out float c;void main(){p=aP;d=aD;w=aE.xy;c=aE.z;gl_Position=vec4((aP+vec2(${CKB[0]},${CKB[1]}))/vec2(${CKB[2]},${CKB[3]})*2.-1.,0.,1.);}`;
const FCK=HEAD+`in vec2 p;flat in vec4 d;in vec2 w;flat in float c;out vec4 o;void main(){if(c>2.5){o=vec4(0.,0.,0.,w.x);return;}vec2 a=p-d.xy,b=d.zw-d.xy;float h=clamp(dot(a,b)/dot(b,b),0.,1.),v=max(mix(w.x,w.y,h)-length(a-b*h)/${CKD},0.);o=vec4(c<.5?v:0.,c>.5&&c<1.5?v:0.,c>1.5?v:0.,0.);}`;

// —— 上色 ——
const GF=`vec3(1.,.690,.262)`,OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`;
// 手（完整的、碎掉的都用这一个）：aD.x 跟着哪一根骨头（或是第几块），aD.y 是哪一个零件。uJ 每根骨头三行。vL vB 是「直手」里的位置和方向，花纹、裂缝都照它算
const NJ=48,VH=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC;in vec4 aD;uniform vec4 uJ[${NJ*3}];uniform mat4 uVP,uSM;uniform vec3 uBmin,uBsz;${f?'':'out vec3 vL,vW,vS;centroid out vec3 vN;centroid out vec4 vC;flat out vec2 vM;flat out mat3 vR;'}
void main(){vec3 p=uBmin+aP*uBsz,n=octd(aN);int j=int(aD.x*255.+.5)*3;vec4 a=uJ[j],b=uJ[j+1],c=uJ[j+2],q=vec4(p,1.);vec3 w=vec3(dot(a,q),dot(b,q),dot(c,q));${f?'':`vL=p;vW=w;vN=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));vR=mat3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z)/length(a.xyz);float k=floor(aC.y*255.+.5),mt=floor(k/32.);vM=vec2(mt,floor(aD.y*255.+.5));vC=vec4(aC.x,(k-mt*32.-16.)/15.,aC.z,aC.w);vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
const FH=HEAD+ENV+SHD+GLD+`in vec3 vL,vW,vS;centroid in vec3 vN;centroid in vec4 vC;flat in vec2 vM;flat in mat3 vR;out vec4 o;uniform vec4 uHd,uCt;uniform vec3 uGm;uniform vec2 uCi;uniform sampler2D uCk;
float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 bump(vec3 N,float h,float k){vec3 dx=dFdx(vW),dy=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 a=cross(dy,N),b=cross(N,dx);float d=dot(dx,a);return normalize(abs(d)*N-k*sign(d)*(hx*a+hy*b));}
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN),B=N*vR;if(dot(N,V)<0.&&vM.x>4.5)N=-N;float m=vM.x,A=vC.x,kd=uHd.x,cc=clamp(-vC.y,0.,1.),cx=clamp(vC.y,0.,1.);vec3 w3=abs(B);w3*=w3;w3*=w3;w3/=w3.x+w3.y+w3.z;vec3 f1=tri(vL*2.3,w3)-.5,f2=trs(vL*.62,w3),c;vec4 n0=texture(uNz,vL.xz*.9+vL.y*.7);bool jd=kd>.5&&kd<1.5,ir=kd>1.5;
 // 裂缝：离线多远、这一层裂开了没有
 float dm=uHd.y*3.,on=m>4.5?0.:1.,dk=1.,ck=0.,lp=0.,ch=0.,ca=0.;
 if(dm>.01){float s=kd>.5?-1.:1.,g1=clamp(dm,0.,1.),g2=clamp(dm-1.,0.,1.),g3=clamp(dm-2.,0.,1.),rr=length(vL.xz-vec2(0.,-.7));vec2 uv=(vec2(vL.x*s,vL.z)+sm(vL.xz*2.3)*.030+vec2(${CKB[0]},${CKB[1]}))/vec2(${CKB[2]},${CKB[3]}),e1=vec2(.0060,0.);vec4 k=texture(uCk,uv),kx=(texture(uCk,uv+e1.xy/${CKB[2]})-k)*s,kz=texture(uCk,uv+e1.yx/${CKB[3]})-k;
  vec3 w=vec3(.0112*g1+.0038*g2+.0040*g3,.0098*g2+.0045*g3,.0086*g3)*smoothstep(vec3(0.),vec3(-.5),vec3(rr)-vec3(g1,g2,g3)*3.2),e=(1.-k.rgb)*${CKD}-w+step(w,vec3(1e-4));dk=min(e.x,min(e.y,e.z));float px=length(vec2(dFdx(dk),dFdy(dk)))*.7+1e-5;ck=smoothstep(px,-px,dk)*on;lp=smoothstep(.0135,.001,dk)*(1.-ck)*on;ca=k.a-(1.-.80*g2-.18*g3);ch=g2>0.?smoothstep(0.,.07,ca)*on:0.;
  vec3 sl=step(e,vec3(dk+1e-6))*smoothstep(vec3(.0190),vec3(.0015),e);vec2 g=vec2(dot(kx.rgb,sl),dot(kz.rgb,sl))*9.;if(g2>0.)g+=vec2(kx.a,kz.a)*smoothstep(-.03,.03,ca)*smoothstep(.34,.10,ca)*11.;   // 往裂缝里斜下去：一边亮、一边暗，看得出深
  N=normalize(N+vR*vec3(g.x,0.,g.y)*on*max(B.y*B.y,.25));N=normalize(N+ch*(f1*.9+(texture(uNz,vL.xz*7.3).xyz-.5)*.7));}
 if(m<1.5&&!(jd&&m<.5)){ // 金（身体、镶边）、黑铁
  vec3 F0=${GF};float ro=.20;
  if(ir&&m<.5){float r=tw(vL*1.1,w3),s=tw(vL*vec3(3.1,3.1,.5)+.3,w3),e=clamp(cx*1.5+.35*smoothstep(.55,.75,r)-.25,0.,1.);F0=mix(vec3(.115,.108,.104),vec3(.46,.43,.39),e);F0=mix(F0,vec3(.060,.030,.018),clamp(cc*1.2+.6*(1.-A)*(1.-A)+.35*smoothstep(.60,.42,r)-.12,0.,.85));ro=mix(.36,.22,e)+.18*(s-.5);gK=vec3(.020,.014,.010);gE=vec3(.78,.76,.74);N=normalize(N+f1*.09+f2*.10);}
  else{float bd=step(m,.5);N=normalize(N+(f2*.125+f1*.014)*mix(.5,1.,bd));if(ir)F0=vec3(.80,.50,.17);else if(m>.5)F0=vec3(1.,.655,.215);float pat=clamp(cc*1.25+.75*(1.-A)*(1.-A)+f1.z*.10,0.,1.);F0=mix(F0,F0*vec3(.20,.115,.055),pat);ro=mix(mix(.125,.120,bd)+(ir?.08:0.)+.05*smoothstep(.35,.75,n0.w),.50,pat*.8);ro=mix(ro,.115,cx*.8)+f1.x*.05;}
  F0*=1.-ch*vec3(.40,.52,.66);ro=mix(ro,.52,ch);
  c=gold(N,V,vW,vS,F0,ro,A,1.6)*(1.+.45*cx);}
 else if(m<.5){ // 青玉：里面有云，光会透进去一点，边上更亮，外面一层像玻璃
  vec3 vb=V*vR,rf=refract(-vb,B,.62);vec3 q1=vL+rf*.045,q2=vL+rf*.13;float a=tw(q1*.50,w3),b=tw(q2*.27+.37,w3),r=abs(tw(q1*.34+.71,w3)-.5),cl=smoothstep(.34,.66,a*.55+b*.45),wi=smoothstep(.040,.004,r)*smoothstep(.40,.62,b);
  float nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),nl=dot(N,uKey),sh=shadow(vS,.0022,2.2),wr=max((nl+.42)/1.42,0.);wr*=wr;
  vec3 al=mix(vec3(.0025,.050,.027),vec3(.030,.300,.150),cl);al=mix(al,vec3(.36,.70,.52),clamp(wi*.55+smoothstep(.56,.80,b)*smoothstep(.40,.66,a)*.55,0.,.8));al*=mix(1.,.32,clamp(cc*1.1+.45*(1.-A),0.,1.));al*=1.+1.1*cx;al=mix(al,mix(vec3(.060,.260,.150),vec3(.36,.60,.44),n0.w),ch*.85);al=mix(al,vec3(.30,.62,.44),lp*.45);
  vec3 R=reflect(-V,N);float so=clamp(pow(nv+A,exp2(-16.*.10-1.))-1.+A,0.,1.);
  c=al*(uKeyC*wr*mix(.16,1.,sh)*.46+vec3(.62,.60,.56)*uAmb*(.45+.55*N.y*.5+.25)*A+dif(vW,N)*1.4);
  c+=vec3(.020,.360,.165)*(pow(1.-nv,1.7)*.62+.045)*A*(.35+.65*max(sh,.35))*uAmb;                       // 边上透过来的光
  vec3 H=normalize(V+uKey);float F=.050+.95*fr;c+=F*(1.-.85*ch)*(env(R,.028+.30*smoothstep(.024,.004,dk)*step(.01,dm))*2.3*mix(1.,.40,cx)+lan(vW,R,.08)*1.6)*so+uKeyC*max(nl,0.)*sh*F*ggx(max(dot(N,H),0.),.13)*.32/(nv*.75+.25);}
 else if(m<2.5){Sf s;s.alb=(ir?vec3(.150,.0100,.0070):jd?vec3(.0090,.0075,.0080):vec3(.60,.040,.026))*mix(1.,.30,clamp(cc*.8+.6*(1.-A)*(1.-A),0.,1.));s.F0=vec3(.055);s.em=vec3(0.);s.N=normalize(N+f1*.03);s.ro=ir?.26:.13;s.ao=A;c=lit(s,vW,vS,1.6)*1.12+s.alb*vec3(.40,.34,.29)*(.30+.70*max(dot(N,V),0.))*A*uAmb;}
 else if(m<3.5){ // 宝石：磨成圆顶，光从一边进去，在另一边聚成一弯；灭掉以后是黑的，里面裂开
  int i=int(vM.y+.5)-1;float k=i<1?uGm.x:i<2?uGm.y:uGm.z,nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),nl=max(dot(N,uKey),0.),sh=shadow(vS,.002,1.6),lv=min(k,1.);vec3 g=jd?vec3(.93,.030,.042):ir?vec3(.46,.010,.014):vec3(.012,.70,.215),T=refract(-V,N,.57),R=reflect(-V,N);
  vec3 kt=normalize(uKey-V*dot(uKey,V)),nt=N-V*nv;float cr=pow(clamp(dot(nt,-kt)*1.15,0.,1.),2.2),star=.5+.5*tw(vL*2.6,w3);
  float cw=pow(clamp(dot(nt,-kt)*.75+.42,0.,1.),2.6);vec3 in0=g*(.012+.10*star*star*nv)*uAmb+g*uKeyC*(cr*.62+cw*.16+.012*nl)*mix(.35,1.,sh)+g*g*env(reflect(T,vec3(0.,1.,0.)),.42)*.12+pow(g,vec3(.55))*cr*cr*cr*.75;in0*=mix(.30,1.,smoothstep(.10,.60,nv));
  float rz=length(nt),an=atan(dot(nt,vec3(.7,0.,.7)),dot(nt,cross(V,vec3(.7,0.,.7)))),cq=smoothstep(.05,.0,abs(fract(an*1.114+.35*sin(rz*9.))-.5))*step(.08,rz);
  c=mix(g*.020+vec3(.0065)+vec3(.05,.046,.042)*cq*.8,in0,lv)+(.07+.93*fr)*(env(normalize(R+vec3(-.16,0.,.05)),mix(.22,.075,lv))*mix(.5,1.9,lv))+uKeyC*sh*nl*ggx(max(dot(N,normalize(V+uKey)),0.),.12)*.030*lv+g*max(k-1.,0.)*(1.6+2.2*nv)+pow(g,vec3(.4))*max(k-1.,0.)*pow(nv,5.)*.9;}
 else if(m<4.5){ // 关节里的软甲：细细的鳞片，很暗
  vec2 q=(w3.y>.5?vL.xz:w3.x>.5?vL.zy:vL.xy)*34.;float rw=floor(q.y);q.x+=.5*mod(rw,2.);vec2 f=vec2(fract(q.x)-.5,fract(q.y));float kq=smoothstep(.55,.12,fwidth(q.x)+fwidth(q.y)),e=mix(.6,smoothstep(.55,.30,length(vec2(f.x,f.y-.35))),kq);N=bump(N,e*kq,.0035);Sf s;s.alb=vec3(.017,.014,.0125)*(.6+.7*e);s.F0=vec3(.075,.066,.058);s.em=vec3(0.);s.N=N;s.ro=mix(.60,.44,kq);s.ao=A;c=lit(s,vW,vS,1.6);}
 else{ // 断面：烧红的，慢慢冷成粗粗的一层
  float n=tw(vL*1.9,w3),n2=tw(vL*5.7+.3,w3),rg=abs(tw(vL*2.7+.17,w3)-.5),sm=smoothstep(jd?.105:.085,.0,rg)+(jd?.26:.50)*smoothstep(.60,.30,n2),h=uHd.w*clamp((jd?0.:.08)+1.05*sm*(.45+.8*n)+(jd?.15:.42)*smoothstep(.60,.95,A)*n,0.,1.25)*(.40+.60*A);N=normalize(N+f1*.55+(tri(vL*6.1,w3)-.5)*.5);vec3 F0=jd?vec3(.06):ir?vec3(.20,.18,.165):vec3(.86,.55,.18);
  if(jd){Sf s;s.alb=mix(vec3(.018,.250,.120),vec3(.26,.66,.44),smoothstep(.38,.68,n2));s.F0=F0;s.em=vec3(0.);s.N=N;s.ro=.34;s.ao=A;c=lit(s,vW,vS,1.6);}else{if(ir)gK=vec3(.02,.014,.01);c=gold(N,V,vW,vS,F0*(.45+.6*n2),.46,A,1.6);}
  c=c*mix(1.,jd?.95:.48,clamp(uHd.w*.8,0.,1.))*(1.-(jd?.92:.55)*clamp(h*(jd?2.2:1.),0.,1.));c+=jd?vec3(1.,.22,.012)*h*h*1.15+vec3(1.,.46,.080)*h*h*h*1.7+vec3(1.,.78,.36)*pow(h,6.)*.7:vec3(1.,.13,.008)*h*.62+vec3(1.,.40,.055)*h*h*h*1.25+vec3(1.,.75,.35)*pow(h,7.)*.55;}
 // 裂缝里面：冷的时候是黑的一条，烫的时候是金水
 if(dm>.01){float ht=clamp(uHd.z,0.,1.6),q=min(ht,1.);c*=mix(1.,.34+.56*smoothstep(.0,.50,ca),ch);c*=1.-.965*ck;c*=1.-.62*q*lp;
  if(ht>.004){float n=.55+.9*tw(vL*1.3+vec3(0.,uT*.05,0.),w3),t=ck*clamp(-dk/.0105,0.,1.);c+=(vec3(1.,.085,.006)*ck*.85+vec3(1.,.34,.040)*t*1.9*n+vec3(1.,.74,.32)*t*t*t*2.6*n*n+vec3(1.,.15,.010)*exp(-max(dk,0.)*58.)*(1.-ck)*on*.34+vec3(1.,.17,.012)*ch*smoothstep(.40,.75,n0.w+.25*ca)*.8)*ht;}}
 // 剪刀剪过去的那一条金线
 if(uCi.x>.002){float t=dot(vL.xz,vec2(-uCt.y,uCt.x)),d=abs(dot(vL.xz,uCt.xy)-uCt.z+.010*sin(t*21.)*uCi.y),p2=length(vec2(dFdx(vL.x),dFdx(vL.z)))+1e-5,ed=smoothstep(uCt.w+.01,uCt.w-.03,t);c+=(vec3(1.,.80,.42)*smoothstep(.0055+p2,.0055-p2*.5,d)*5.5+vec3(1.,.42,.07)*exp(-d*46.)*.75)*uCi.x*ed;}
 c*=mix(.30,1.,smoothstep(4.3,1.9,length(vW.xz)));o=vec4(keep(c)*uDim,hA(vW.y));}`;
// 一般的东西：一份网格，很多份位置。aD 位置、大小；aE 转向；aF 随便用
const VPR=f=>HEAD+ROT+`in vec3 aP,aN;in vec4 aC,aD,aE,aF;uniform mat4 uVP,uSM;out vec3 vL,vW,vN,vS;out vec4 vC;flat out vec4 vF;void main(){vec3 s=aF.w>0.?vec3(1.,aF.w,1.):vec3(1.),w=aD.xyz+rot(aE,aP*s*aD.w);if(aF.z!=0.&&aC.z==1.){float k=1.-max(abs(aP.x)-.30,0.)/1.75,y0=aP.y>1.13?1.285:aP.y>.76?.925:.565,y1=aP.y>1.13?max(y0+.02,aF.x+.135):aP.y>.76?max(y0,aF.x+.045):min(y0,max(aF.y-.045,.045));w.y+=aF.z*k*(y1-y0);}else if(aF.y>1.5&&aC.z==1.){float s=aP.z/3.05;if(aF.y>2.5||s*aF.x>0.)w.y-=.0839*s*s;}vL=aP;vW=w;vN=rot(aE,aN/s);vC=aC;vF=aF;vec4 e=uSM*vec4(w,1.);vS=e.xyz*.5+.5;gl_Position=uVP*vec4(w,1.);}`;
const FPR=HEAD+ENV+SHD+GLD+`in vec3 vL,vW,vN,vS;in vec4 vC;flat in vec4 vF;out vec4 o;uniform sampler2D uZi;void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float m=vC.z,A=vC.w;vec3 w3=abs(N);w3*=w3;w3/=w3.x+w3.y+w3.z;vec3 f1=tri(vL*1.3,w3)-.5,c,F0=${GF};
 if(m<.5){N=normalize(N+trs(vL*.6,w3)*.10+f1*.03);c=gold(N,V,vW,vS,F0*mix(.50,1.,A),.20+f1.y*.07,A,1.5);}
 else if(m<1.5){ // 绳子：三股红的绞在一起，里面夹一条金线
  float a=vC.x*6.2831853,v=vC.y*17.,s=a+v,px=fwidth(v),k=smoothstep(1.6,.4,px),h=abs(sin(s*1.5));vec3 T=normalize(cross(N,vec3(0.,1.,.01))+1e-4);N=normalize(N+(T*cos(s*1.5)*sign(sin(s*1.5))*-.55+vec3(0.,cos(s*1.5)*.35,0.))*k);float g=smoothstep(.30,.12,h)*k,fb=.75+.5*texture(uNz,vec2(vC.x*3.+vC.y*2.,vC.y*9.)).x;
  Sf q;q.alb=vec3(.36,.018,.012)*fb*mix(.55,1.,h);q.F0=vec3(.05);q.em=vec3(0.);q.N=N;q.ro=.46;q.ao=.45+.55*h;c=lit(q,vW,vS,1.5)*1.2+q.alb*.16*uAmb;c=mix(c,gold(N,V,vW,vS,F0,.26,.8,1.5),g*.9);}
 else if(m<2.5){Sf s;s.alb=vec3(.42,.026,.016);s.F0=vec3(.055);s.em=vec3(0.);s.N=N;s.ro=.14;s.ao=A;c=lit(s,vW,vS,1.5)*1.1+s.alb*.20*uAmb*A;}
 else if(m<3.5){ // 崩出来的甲片：金、玉、铁、大理石；断面先是烫的
  float kd=vF.x,h=vF.y*(.35+.65*vC.x);N=normalize(N+f1*mix(.15,.7,vC.x));if(kd<.5)c=gold(N,V,vW,vS,F0*mix(1.,.6,vC.x),.22+.2*vC.x,1.,1.5);else{Sf s;s.alb=kd<1.5?vec3(.055,.39,.20):kd<2.5?vec3(.02):vec3(.026,.022,.020);s.F0=kd<1.5?vec3(.055):kd<2.5?vec3(.28,.26,.24):vec3(.05);s.em=kd<1.5?vec3(.01,.09,.04):vec3(0.);s.N=N;s.ro=.24;s.ao=1.;c=lit(s,vW,vS,1.5);}
  c=c*(1.-.6*clamp(h,0.,1.))+vec3(1.,.20,.018)*h*1.0+vec3(1.,.55,.13)*h*h*h*1.8;}
 else if(m<4.5){float y=vC.y,n=texture(uNz,vec2(vC.x*2.,vL.y*.6)).x;Sf s;s.alb=mix(vec3(.40,.27,.080),vec3(.52,.40,.15),n)*mix(.55,1.,A);s.F0=vec3(.05);s.em=vec3(0.);s.N=normalize(N+f1*.12);s.ro=.30;s.ao=A;c=lit(s,vW,vS,1.5)*1.15+s.alb*.12*uAmb;}
 else if(m>5.5){ // 黑漆描金：卷云是金的，微微凸起来
  vec2 q=vec2(vC.x*3.,.512+fract(vL.y/.56+.39)*.476);vec4 z=textureLod(uZi,q,log2(max(length(vec2(length(dFdx(vL.xz)),length(dFdy(vL.xz))))/2.76*3.*1024.,1.)));float g=smoothstep(.34,.62,z.z)*(1.-vF.x*.35)*step(.5,A);vec3 T=normalize(vec3(-vL.z,0.,vL.x)+1e-4);Sf s;s.alb=vec3(.0085,.0070,.0068);s.F0=vec3(.055);s.em=vec3(0.);s.N=N;s.ro=.13;s.ao=A;c=lit(s,vW,vS,1.5)*1.15;if(g>.01){vec2 e=z.xy*2.-1.;c=mix(c,gold(normalize(N+f1*.12),V,vW,vS,F0*mix(.45,.85,z.z),.27,A,1.5),g);}}
 else{ // 白绸：很薄，背后的光透过来
  float nl=dot(N,uKey),sh=shadow(vS,.003,2.),nv=max(dot(N,V),.03);vec2 th=vC.xy*vec2(210.,150.);float wv=1.+.05*sin(th.x)*sin(th.y);vec3 al=vec3(.86,.835,.79)*wv*mix(.90,1.,smoothstep(.0,.03,min(min(vC.x,1.-vC.x),min(vC.y,1.-vC.y))));c=al*(uKeyC*(max(nl,0.)*.30+max(-nl,0.)*.17)*mix(.25,1.,sh)+vec3(.30,.285,.27)*uAmb*(.6+.4*N.y)+dif(vW,N))+.045*pow(1.-nv,3.)*env(reflect(-V,N),.35)+.03*uKeyC*sh*pow(max(dot(N,normalize(V+uKey)),0.),14.);}
 {float f=smoothstep(4.3,1.9,length(vW.xz));c*=m<2.5||m>5.5?(vF.w>0.?mix(.20,.92,f):mix(.62,1.,f)):1.;}o=vec4(keep(c)*uDim,hA(vW.y));}`;
// 地上三个小图：把手自己从正上方拍下来（方向、高低），三格排在一张图里
const VMD=HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC;in vec4 aD;uniform vec4 uJ[${NJ*3}];uniform vec3 uBmin,uBsz;uniform vec4 uBx;out vec3 vN;out float vH;void main(){vec3 p=uBmin+aP*uBsz,n=octd(aN);int j=int(aD.x*255.+.5)*3;vec4 a=uJ[j],b=uJ[j+1],c=uJ[j+2],q=vec4(p,1.);vec3 w=vec3(dot(a,q),dot(b,q),dot(c,q));vN=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n));vH=w.y;gl_Position=vec4((w.x-uBx.x)/uBx.z,(w.z-uBx.y)/uBx.z,-w.y*.4,1.);if(w.z>.30)gl_Position.x=9.;}`;
const FMD=HEAD+`in vec3 vN;in float vH;out vec4 o;void main(){vec3 n=normalize(vN);if(n.y<0.)n=-n;o=vec4(n.x*.5+.5,n.z*.5+.5,clamp(vH*.8+.5,0.,1.),1.);}`;
// 地板：黑色大理石，磨得像镜子；中间嵌一圈金，刻着卷云，左右各三个小图
const VT=HEAD+`in vec3 aP;uniform mat4 uVP,uSM;out vec3 vW,vS;void main(){vW=aP;vec4 s=uSM*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
const FT=HEAD+ENV+SHD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRef,uZi,uMd;uniform vec2 uRes;uniform vec3 uRi;uniform vec4 uHb[4],uFc[5];
vec2 vein(vec2 p,float k){vec4 a=texture(uNz,p*.31+k);vec2 q=p+(a.xy-.5)*1.05+(texture(uNz,p*1.3-k).xy-.5)*.16;return vec2(abs(texture(uNz,q*.43+k*1.7).w-.5),smoothstep(.46,.68,texture(uNz,p*.47+k*.7+.31).w));}
float vl(vec2 v,float w){return smoothstep(w,w*.12,v.x)*v.y;}float ln(float d,float w,float e){return clamp((w-abs(d))/e+.5,0.,1.);}
void main(){vec3 V=normalize(uCam-vW),N=vec3(0.,1.,0.);vec2 P=vW.xz;float R=length(P),px=max(length(vec2(length(dFdx(P)),length(dFdy(P))))*.72,1e-4);vec2 p=P*.13;vec4 n1=texture(uNz,p*1.7),n2=texture(uNz,p*9.);
 vec2 v=vein(p*1.5+.4,.13);float v0=vl(v,.034),v1=vl(v,.0080)*.9,v3=max(vl(vein(p*2.1+.9,.31),.0070),.55*vl(vein(p*4.3+.2,.57),.0060));
 // —— 嵌的金 ——
 float an=atan(P.x,P.y)/6.2831853,mt=0.,hh=1.,md=0.,det=smoothstep(.060,.012,px);vec3 er=vec3(P.x,0.,P.y)/max(R,1e-3),et=vec3(er.z,0.,-er.x),Ng=vec3(0.);
 mt=max(max(ln(R-1.745,.017,px),ln(R-1.50,.011,px)),max(max(ln(R-1.80,.0035,px),ln(R-1.455,.0032,px)),max(ln(R-.50,.010,px),max(ln(R-.535,.003,px),ln(R-.175,.005,px)))));
 Ng+=er*(clamp((R-1.745)/.017,-1.,1.)*step(abs(R-1.745),.018)+clamp((R-1.50)/.011,-1.,1.)*step(abs(R-1.50),.012)+clamp((R-.50)/.010,-1.,1.)*step(abs(R-.50),.011))*.55;
 if(R>1.512&&R<1.727||R>.18&&R<.488){float ou=step(1.,R),k=ou>.5?.215/.47:.31/.47,vv=ou>.5?.512+(1.727-R)/.215*.470:.012+(.488-R)/.31*.470;vec2 q=vec2(an*mix(8.,20.,ou)/8.*8.,vv);vec4 z=textureLod(uZi,q,log2(max(px/k*1024.,1.)));float h=smoothstep(.30,.62,z.z);mt=max(mt,h*det);vec2 s=z.xy*2.-1.;Ng-=(et*s.x+er*(ou>.5?-s.y:-s.y))*.95*h;hh=mix(1.,.35+.65*z.z,h);}
 if(R<.17){mt=max(mt,.85*smoothstep(.155+px,.155-px,R));float f=cos(an*6.2831853*8.),d=R/.155;Ng+=er*(.55*d+.25*f*d)+et*(.35*sin(an*6.2831853*8.)*d);hh=.65+.35*f*d;}
 // 左右各三个小图：右边给下面的人看，左边转过来给上面的人看
 {vec2 s=P.x<0.?-P:P;float iz=s.y>.375?0.:s.y<-.375?2.:1.;vec2 q=s-(iz>.5&&iz<1.5?vec2(1.09,0.):vec2(.80,iz<.5?.76:-.76));float r=length(q);if(r<.262){mt=max(mt,max(ln(r-.236,.0075,px),ln(r-.212,.0025,px)));Ng+=vec3(q.x,0.,q.y)/max(r,.01)*sign(P.x+1e-5)*clamp((r-.236)/.0075,-1.,1.)*step(abs(r-.236),.0085)*.5;vec2 uv=q/.200*.5+.5;if(r<.205&&uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){vec4 z=textureLod(uMd,vec2((uv.x+iz)/3.,uv.y),log2(max(px/.40*320.,1.)));float h=smoothstep(.35,.65,z.a);mt=max(mt,h);md=h;vec2 nn=(z.xy/max(z.a,.05)*2.-1.)*h*sign(P.x+1e-5);Ng+=vec3(nn.x,0.,nn.y)*1.05;hh=mix(hh,.45+.75*z.z/max(z.a,.05),h);}}}
 // 台子的边：两条金线
 {vec2 b=abs(P)-vec2(1.86,2.86);float d=max(b.x,b.y);mt=max(mt,max(ln(d,.012,px),ln(d+.055,.0035,px)));}
 // —— 手挡住的光：离地越近越黑 ——
 float oc=0.;for(int i=0;i<2;i++){vec4 a=uHb[i*2],b=uHb[i*2+1];if(b.w<.5)continue;vec2 e=P-a.xy;float t=dot(e,a.zw),x=dot(e,vec2(a.w,-a.z));vec2 q=vec2(max(abs(x)-b.y,0.),max(max(-t,0.),t-b.z));float d=length(q);oc=max(oc,exp(-d*d/(.018+.16*b.x*b.x))/(1.+1.7*b.x));}
 float A=1.-.88*oc;vec3 Nm=vec3((n1.x-.5)*.006+(n2.x-.5)*.004,0.,(n1.y-.5)*.006+(n2.y-.5)*.004);N=normalize(N+Nm+Ng*mt*smoothstep(.030,.006,px)*.62);
 float pool=smoothstep(3.5,.5,R);vec3 alb=vec3(.0335,.0360,.0410)*(.58+.80*n1.w)*(.10+.90*pool)+vec3(.030,.021,.013)*v0*(.4+.9*n2.w)*pool+vec3(.190,.176,.152)*v3*(.35+.65*pool);float vg=min(v1*(.30+1.1*n2.x),1.);vec3 F0=vec3(.042)+vec3(.80,.52,.19)*vg;float ro=.070+.05*(n1.z-.5)+.09*v1;
 alb=mix(alb,vec3(.004,.002,.0005),mt);F0=mix(F0,vec3(1.,.67,.25)*mix(.12,.50,hh),mt);ro=mix(ro,.23+.1*(n2.z-.5),mt);
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(vS,.0012,2.6);vec3 H=normalize(V+uKey),Rv=reflect(-V,N);vec3 F=F0+(max(mix(vec3(1.),vec3(1.,.74,.36),mt)*(1.-ro),F0)-F0)*pow(1.-nv,5.)*mix(1.,.6,mt);
 vec3 E=env(Rv,ro*.8)*mix(mix(.12,.24,smoothstep(.55,.95,V.y)),.70,mt);
 {vec2 k0=gl_FragCoord.xy/uRes+Nm.xz*vec2(.9,-.7)*(1.-mt),tx=1./vec2(textureSize(uRef,0));float a0=textureLod(uRef,k0,1.).a,h=a0>.5?-2.*log(max(a0*2.-1.,.02)):2.,lv=clamp(-.5+h*.50,0.,2.4)+1.2*mt;vec2 w=tx*(1.+1.7*lv);vec4 r=textureLod(uRef,k0,lv)*.28;for(int i=0;i<6;i++){float g=float(i)*1.0472+.4;r+=textureLod(uRef,k0+vec2(cos(g),sin(g))*w,lv)*.12;}float cv=smoothstep(.04,.50,r.a);E=mix(E+r.rgb*1.5,r.rgb*(.70+.40*exp(-h*.16)),cv);}
 vec3 c=F*E*mix(A,1.,.35)*1.30+alb*(vec3(.34,.29,.24)*uAmb*(.25+.75*pool)+dif(vW,vec3(0.,1.,0.))*2.2)*A;float gk=ggx(max(dot(N,H),0.),max(ro,.12));gk/=1.+gk*mix(.16,.05,mt);c+=uKeyC*sh*(nl*alb*.62*(.25+.75*pool)+F*gk*.20*nl)*mix(A,1.,.5);
 // 金线亮起来：平常只有鼓敲的那一下；加倍以后从里面烧红，石头的纹里也透光
 {float k=uRi.x,mu=uRi.y,h1=clamp(mu,0.,1.),h2=clamp(mu-1.,0.,1.),zn=smoothstep(1.95,1.70,R);c*=1.-mt*zn*h1*.55;c+=mt*zn*mix(vec3(1.,.60,.19)*.24*k,mix(vec3(1.,.215,.020)*(.60+.26*k),vec3(1.,.255,.026)*(1.02+.36*k),h2),h1)*(.08+.92*hh*hh)*mix(1.,.62,md);float gv=(v1*.8+v0*.16)*smoothstep(2.4,1.0,R)*(.6+.8*n2.w);c+=vec3(1.,.17,.014)*gv*h1*(.30+1.05*h2+.30*k);float dr=abs(R-1.62);c+=vec3(1.,.20,.02)*exp(-dr*dr*26.)*h1*.020*(1.+h2+k*.7)*A;}
 // 打裂的地板
 for(int i=0;i<5;i++){vec4 f=uFc[i];if(f.z<=.004)continue;vec2 q=P-f.xy;float r=length(q);if(r>f.z*1.15)continue;float a=(atan(q.x,q.y)/6.2831853)*11.+f.x*3.1+f.y*1.7+1.6*(texture(uNz,vec2(.13+f.y*.1,r*.22)).x-.5),id=floor(a),o1=.62*(texture(uNz,vec2(id*.173+.05+f.x*.21,r*.34)).x-.5)+.18*(texture(uNz,vec2(id*.31,r*1.2)).y-.5),d=abs(fract(a)-.5-o1)/11.*6.2831853*r,L=f.z*(.42+.58*fract(id*.618+.2+f.y)),w=.012*max(1.-r/L,0.)+.0022,l1=step(r,L)*smoothstep(w+px,w-px*.5,d);float rr=f.z*(.30+.10*sin(atan(q.x,q.y)*5.+f.x*9.)),d2=abs(r-rr),l2=smoothstep(.0045+px,.0045-px*.5,d2)*step(.42,texture(uNz,vec2(an*2.,f.y)).x);l1=max(l1,l2*.8);float ht=f.w;c=mix(c,c*.10,l1);c+=(alb*1.6+.004)*uKeyC*sh*smoothstep(w*3.+px,w+px,d)*(1.-l1)*step(r,L)*.25;c+=(vec3(1.,.24,.022)*exp(-d*42.)*step(r,L)*(1.-r/L)*.30+vec3(1.,.48,.11)*l1*1.5)*ht;}
 c=mix(c*smoothstep(15.,4.,R),vec3(.0205,.0094,.0042)*uRi.z,smoothstep(5.,14.,R));o=vec4(c*uDim,1.);}`;
// 后面：很大很暗的一座圆殿。远远几圈红灯笼、几点烛光、几根柱子；镜头怎么转都对得上
const FBG=HEAD+NOI+`in vec2 u;out vec4 o;uniform mat4 uIV;uniform vec3 uCam;uniform float uK,uT;
void main(){vec4 p=uIV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam);if(d.y<-.35){o=vec4(0.);return;}float a=dot(d.xz,d.xz),b=dot(uCam.xz,d.xz),R0=15.,t=(-b+sqrt(max(b*b-a*(dot(uCam.xz,uCam.xz)-R0*R0),0.)))/max(a,1e-4);vec3 q=uCam+d*t;float an=atan(q.x,q.z),y=q.y,sx=an*R0;
 vec3 c=vec3(.0062,.0034,.0020)*exp(-max(y,0.)*.10)+vec3(.020,.0080,.0030)*exp(-pow((y-2.2)*.20,2.));
 {float k=abs(fract(an*2.5465)-.5)/2.5465*R0,pl=smoothstep(.80,.34,k);float e=smoothstep(.80,.40,k)*(.35+.65*smoothstep(.10,.60,k));c*=1.-.40*pl;c+=vec3(.030,.0068,.0034)*e*exp(-pow((y-1.6)*.24,2.));}   // 柱子
 {vec2 g=fract(vec2(sx/1.1,y/1.1))-.5;float l=smoothstep(.05,.02,abs(abs(g.x)-.30))+smoothstep(.05,.02,abs(abs(g.y)-.30));c+=vec3(.016,.0070,.0022)*min(l,1.)*smoothstep(0.,1.,y)*smoothstep(7.,3.,y)*.16;}                                          // 远远的格子窗
 // 红灯笼：三圈，高低错开；是失焦的，只看得到一团一团
 for(int i=0;i<3;i++){float f=float(i),n=i==0?16.:i==1?22.:30.,h=i==0?6.6:i==1?4.6:3.1,sz=i==0?.46:i==1?.34:.23,x=an/6.2831853*n+f*.37,id=mod(floor(x),n),r1=h21(vec2(id,f*7.+3.)),r2=h21(vec2(id,f*5.+9.));if(r1<.30)continue;vec2 e=vec2((fract(x)-.5-(r2-.5)*.24)/n*6.2831853*R0,(y-h-(r1-.5)*1.1-.05*sin(uT*.6+id))*1.12)/sz;float r=length(e),w=.80+.2*sin(uT*(1.1+r2)+id*3.);vec2 e1=e*vec2(1.,.86);float q1=length(e1),rb=.72+.28*cos(e.x*9.),bd=smoothstep(1.10,.66,q1);vec3 lc=vec3(.80,.040,.010)*(.30+.70*rb)*(.30+.70*smoothstep(1.,.2,q1))+vec3(1.,.36,.085)*.85*exp(-q1*q1*4.2);float cp=smoothstep(.30,.10,abs(abs(e.y)-1.02))*smoothstep(.55,.35,abs(e.x));c+=lc*bd*w*.34+vec3(.55,.30,.10)*cp*.07+vec3(.55,.055,.012)*exp(-r*r*.42)*.034*w;}
 // 烛光
 for(int i=0;i<2;i++){float f=float(i),n=46.+f*31.,x=an/6.2831853*n,id=mod(floor(x),n),r1=h21(vec2(id,f+21.)),r2=h21(vec2(id,f+31.));if(r1<.45)continue;vec2 e=vec2((fract(x)-.5-(r2-.5)*.5)/n*6.2831853*R0,y-.5-1.6*r1-f*.5)/(.085+.05*r2);float r=dot(e,e);c+=vec3(1.,.55,.18)*(exp(-r*1.8)*.55+exp(-r*.16)*.030)*(.8+.2*sin(uT*3.+id*5.));}
 c*=uK*smoothstep(-.30,.02,d.y+.12);o=vec4(c,0.);}`;
const FS1=HEAD+`void main(){}`;
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
const inv4=m=>{const o=new Float32Array(16),a=m,b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]],d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
 o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o};
// ——— 给 4-game.js、5-ui.js 用的（说明在 画面.md） ———
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,4,24],tgt:[0,3.6,0],fov:.42,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.09,rad:0,rc:[.5,.5],ca:0,vig:.42,sat:1.05,ray:0,rayP:null,rayC:[1,.60,.24],wv:[0,0,0,0],dg:0,vp:null,rg:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r});if(!i&&v>.4)burst(p,v)}
// 撞到的那一下：火星在碰撞点，深浅往镜头拉近 .62，手就不会把它挡掉。v 力道（.4 … 3）
function burst(p,v){const q=calm.matches?.35:1,n=Math.round((26+22*v)*q),y=p[1]-(v>2.5?.75:.55),j=.5+.25*Math.min(v,1.6),kk=v>2.5?.42:1,r0=v>2.5?.10:0;
 emit({k:0,pl:.62,x:p[0],y:y+.05,z:p[2],s:.26+.13*v,gr:1.2,c:[1.7*j,.66*j,.13*j],a:.8*kk,L:.14,fi:.008,fo:.12});
 for(let i=0;i<n;i++){const a=R(0,TAU),f=i%5,w=f?R(3.6,11.5)*(.62+.22*v):R(1.0,2.8),c=Math.cos(a),s=Math.sin(a);emit({k:3,pl:.62,x:p[0]+c*(r0+R(.06,.36+r0)),y:y+R(-.16,.12),z:p[2]+s*(r0+R(.03,.22+r0)),a:kk,vx:c*w,vy:R(-.2,1.6)+(f?0:R(.8,2.4)),vz:s*w*.9,g:f?4:7.5,dr:f?3.0:.9,s:f?R(.0105,.0149):R(.007,.011),c:pick([[4.0,2.35,.85],[3.6,1.65,.36],[2.9,1.05,.16]]),L:f?R(.12,.32):R(.45,1.05),st:f?2.1:1.3,fo:.20,fi:.006})}
 for(let i=0;i<(5+3*v)*q;i++){const a=R(0,TAU),w=R(.3,2.4)*(.6+.3*v);emit({k:4,pl:.62,x:p[0]+R(-.26,.26),y:y+R(-.12,.06),z:p[2]+R(-.10,.10),vx:Math.cos(a)*w,vy:R(0,.6),vz:Math.sin(a)*w*.8,dr:5,s:R(.08,.15)*(.8+.2*v),gr:R(.8,1.6),gd:6,c:[R(.86,1.05),0,0],a:.66,L:R(.12,.25),fi:.008,fo:.11,tp:1})}}
// 两只手：HD[0] 金的在 +z，HD[1] 玉的在 -z（iron = 黑铁）
const HD=[0,1].map(i=>({on:true,p:[0,.62,i?-1.95:1.95],s:1,pit:0,yaw:0,rol:0,w:{rock:1,sci:0,pap:0,rest:0,grab:0,pole:0},dmg:0,gem:[1,1,1],hot:0,of:[0,0,0]}));
const RG={mul:0,k:0},FLG={on:false,s:0,t:0,k:0};
// 主光：打的时候从画面左上方斜斜下来，影子落在旁边，看得出手抬多高；镜头放低的时候（擂主、白旗）跟着镜头转，永远从左前上方来
const KEYT=V3.nz([-.60,.80,-.20]),KEYL=V3.nz([-.50,.74,.50]);
// 这一格要画的清单：角柱、绳子、小甲片、旗杆
const mkA=n=>({a:new Float32Array(n*12),n:0,m:n}),AR={ar:mkA(2),po:mkA(4),r0:mkA(2),r1:mkA(2),r2:mkA(2),r3:mkA(2),ch:mkA(70),cn:mkA(1)},MD={};
const put=(A,x,y,z,s,q,a,b,c,d)=>{if(A.n>=A.m)return;const o=A.n++*12,F=A.a;F[o]=x;F[o+1]=y;F[o+2]=z;F[o+3]=s;F[o+4]=q[0];F[o+5]=q[1];F[o+6]=q[2];F[o+7]=q[3];F[o+8]=a;F[o+9]=b;F[o+10]=c;F[o+11]=d};
const FU=22,FVN=14;                                            // 旗子的格子
function models(){MD.arH=armMesh(1);MD.arL=armMesh(0);MD.poH=postMesh(1);MD.poL=postMesh(0);for(let i=0;i<4;i++){MD['rpH'+i]=ropeMesh(1,i);MD['rpL'+i]=ropeMesh(0,i)}MD.chip=chipMesh();MD.cane=caneMesh();
 {const M=new Mesh(),n=12,g=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const f=t=>{const s=t/n*2-1;return Math.sign(s)*Math.pow(Math.abs(s),1.7)*18};g.push(M.vt([f(i),0,f(j)],[0,1,0]))}for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;M.q(g[a],g[a+1],g[a+n+1],g[a+n+2])}MD.floor=M}
 {const M=new Mesh();for(let j=0;j<=FVN;j++)for(let i=0;i<=FU;i++)M.vt([i/FU,j/FVN,0],[0,0,1],i/FU,j/FVN,5,1);for(let j=0;j<FVN;j++)for(let i=0;i<FU;i++){const a=j*(FU+1)+i;M.q(a,a+1,a+FU+1,a+FU+2)}MD.flag=M;MD.flagV=new Float32Array(M.v)}
 for(const k in MD)if(MD[k].up)MD[k]=MD[k].up()}
// —— 手的骨架：每个姿势每一节弯多少，照权重平均；世界里的位置照 画面.md ——
let HM=null;const AN=new Float32Array(60),RT=M4.T(0,0,0),JT=(()=>{const F=sdr(918);return Array.from({length:20},()=>Array.from({length:6},()=>F()*2-1))})();      // JT：裂得越多，每一节越松，歪向哪里
// 小小的抬头、低头收一点：从正上方看不出差别，可是金面上的光不会一拍闪一次
const pitS=p=>{const a=clamp(Math.abs(p)/.5);return p*(.18+.82*a*a*(3-2*a))};
function rigHand(l){const h=HD[l],w=h.w,n=HM.n;let W=0;for(const k in w)W+=w[k];W=W||1;AN.fill(0);for(const k in w){const f=w[k]/W,q=HM.PO[k];if(!f||!q)continue;for(let i=0;i<n*3;i++)AN[i]+=q[i]*f}
 const o=h.of||[0,0,0],sk=FLG.on&&FLG.s===l,t=V.t,tr=sk?(calm.matches?.3:1):0,j1=tr*(.55*Math.sin(t*37)+.45*Math.sin(t*61+1)),j2=tr*(.6*Math.sin(t*43+2)+.4*Math.sin(t*71)),R=M4.chain(M4.T(h.p[0]+o[0],h.p[1]+o[1],h.p[2]+o[2]),M4.Y((l?PI:0)+h.yaw),M4.X(pitS(h.pit)+.012*j1),M4.Z(h.rol+.010*j2),M4.S(h.s,h.s,h.s)),O=[];
 if(sk&&h.wr){const i=HM.palm*3;AN[i]+=h.wr[0]+.030*j2;AN[i+1]+=h.wr[1]+.026*j1;AN[i+2]+=h.wr[2]}
 const lo=clamp((h.dmg-.7)/2.3),ls=lo*lo*.55+lo*.45;
 for(let i=0;i<n;i++){const j=HM.J[i],P=j.par<0?R:O[j.par],q0=JT[i],lk=i>3?ls:0,b=AN[i*3]+q0[0]*.085*lk,s=AN[i*3+1]+q0[1]*.075*lk,c=AN[i*3+2]+q0[2]*.10*lk;if(!b&&!s&&!c){O.push(P);continue}let r=M4.A(j.b,b);if(c)r=M4.mul(r,M4.A(j.t,c));if(s)r=M4.mul(M4.A(j.s,s),r);const p=j.p,q=M4.dir(r,p);r[12]=p[0]-q[0]+q0[3]*.016*lk;r[13]=p[1]-q[1]+q0[4]*.012*lk;r[14]=p[2]-q[2]-Math.abs(q0[5])*.026*lk;O.push(M4.mul(P,r))}O.root=R;return O}
const rows=(O,B)=>{for(let i=0;i<O.length;i++){const m=O[i],o=i*12;for(let r=0;r<3;r++){B[o+r*4]=m[r];B[o+r*4+1]=m[4+r];B[o+r*4+2]=m[8+r];B[o+r*4+3]=m[12+r]}}};
const JB=[new Float32Array(NJ*12),new Float32Array(NJ*12)],PB2=[new Float32Array(NJ*12),new Float32Array(NJ*12)],RX=[null,null];
const quatM=(m,s)=>{const a=m[0]/s,b=m[5]/s,c=m[10]/s,t=a+b+c;let q;if(t>0){const k=Math.sqrt(t+1)*2;q=[(m[6]-m[9])/s/k,(m[8]-m[2])/s/k,(m[1]-m[4])/s/k,k/4]}else if(a>b&&a>c){const k=Math.sqrt(1+a-b-c)*2;q=[k/4,(m[4]+m[1])/s/k,(m[8]+m[2])/s/k,(m[6]-m[9])/s/k]}else if(b>c){const k=Math.sqrt(1+b-a-c)*2;q=[(m[4]+m[1])/s/k,k/4,(m[9]+m[6])/s/k,(m[8]-m[2])/s/k]}else{const k=Math.sqrt(1+c-a-b)*2;q=[(m[8]+m[2])/s/k,(m[9]+m[6])/s/k,k/4,(m[1]-m[4])/s/k]}const l=Math.hypot(...q)||1;return q.map(x=>x/l)};
// —— 碎块、小甲片：照物理飞、弹、滑、停 ——
// 一块东西十六格：位置、大小｜转向｜速度、半径｜转速、厚度
const GR=10.5,NB=16;let BZ=false,DRG=1;
// 走一格。A 数组、o 从哪里开始、n 薄的那一边、e 弹性。回传这一格撞得多重；BZ = 停下来了
function bodyStep(A,o,n,e,dt){let x=A[o],y=A[o+1],z=A[o+2],a=A[o+4],b=A[o+5],c=A[o+6],d=A[o+7],vx=A[o+8]*DRG,vy=(A[o+9]-GR*dt)*DRG,vz=A[o+10]*DRG,wx=A[o+12],wy=A[o+13],wz=A[o+14],hit=0;const r=A[o+11],th=A[o+15],h2=dt*.5;BZ=false;x+=vx*dt;y+=vy*dt;z+=vz*dt;
 {const p=a+h2*(wx*d+wy*c-wz*b),q=b+h2*(wy*d+wz*a-wx*c),s=c+h2*(wz*d+wx*b-wy*a),t=d-h2*(wx*a+wy*b+wz*c),l=1/Math.sqrt(p*p+q*q+s*s+t*t);a=p*l;b=q*l;c=s*l;d=t*l}
 const t0=2*(b*n[2]-c*n[1]),t1=2*(c*n[0]-a*n[2]),t2=2*(a*n[1]-b*n[0]),nx=n[0]+d*t0+b*t2-c*t1,ny=n[1]+d*t1+c*t0-a*t2,nz=n[2]+d*t2+a*t1-b*t0,fl=Math.sqrt(Math.max(0,1-ny*ny)),h=th*.5+r*fl*.8;
 if(y<=h){y=h;if(vy<-.9){hit=-vy;vy=hit*e*R(.7,1.2);vx*=.74;vz*=.74;const s=Math.min(1,.10/r);wx=wx*.55+vz*R(2,9)*s;wz=wz*.55-vx*R(2,9)*s;wy=wy*.6+R(-7,7)*s*Math.min(1,hit*.4)}
  else{vy=0;const f=Math.exp(-(1.8+4*fl)*dt),g=Math.exp(-7*dt);vx*=f;vz*=f;wx*=g;wz*=g;wy*=Math.exp(-2.6*dt);
   // 站不住，慢慢躺平
   if(fl>.02){const s=ny<0?-1:1,q=Math.asin(fl)*(1-Math.exp(-dt*(7+11*(1-fl))))*.5,k=Math.sin(q)/fl*s,ex=-nz*k,ez=nx*k,ew=Math.cos(q),p0=ex*d+ew*a-ez*b,p1=ew*b+ez*a-ex*c,p2=ez*d+ew*c+ex*b,p3=ew*d-ex*a-ez*c;a=p0;b=p1;c=p2;d=p3}
   if(fl<.06&&vx*vx+vz*vz<.0025&&wy<.25&&wy>-.25)BZ=true}}
 A[o]=x;A[o+1]=y;A[o+2]=z;A[o+4]=a;A[o+5]=b;A[o+6]=c;A[o+7]=d;A[o+8]=vx;A[o+9]=vy;A[o+10]=vz;A[o+12]=wx;A[o+13]=wy;A[o+14]=wz;return hit}
const ARX=[null,null],PS=[0,1].map(()=>({on:false,t:0,kd:0,s:1,A:null,D:null,Z:null,H:null})),CHP=[],FCR=[],SLA=[0,1].map(()=>({t:-1,k:0,sp:false})),CUT=[Math.cos(.62),Math.sin(.62),0];      // CUT：剪刀那一条斜线（直手里的 xz 平面）：法线、离原点多远
CUT[2]=-.62*CUT[1]+.02*CUT[0];
// 整只手炸开。p 从哪里打的、dir 主要往哪里、kind 0 砸碎 1 剪开 2 捏碎
function shatter(l,p,dir,pow=1,kind=0){if(!HM)return;const h=HD[l],X=rigHand(l),S=PS[l],n=HM.PC.length,sc=h.s;if(!S.A){S.A=new Float32Array(n*NB);S.D=new Float32Array(n);S.Z=new Uint8Array(n);S.H=new Float32Array(n*6)}
 S.on=true;S.t=0;S.kd=kind;S.s=sc;S.Z.fill(0);const ax=M4.dir(X[HM.palm],[CUT[0],0,CUT[1]]).map(v=>v/sc);
 HM.PC.forEach((q,k)=>{const M=X[q.i],c=M4.pt(M,q.c),o=k*NB,d=V3.sub(c,p),L=V3.len(d)||.01,u=d.map(v=>v/L),sm=clamp(.42/q.r,.7,2.2);let v,dl=0;
  if(kind===1){const sd=q.c[0]*CUT[0]+q.c[2]*CUT[1]>CUT[2]?1:-1;S.H.set([ax[0]*sd*1.55,.55+.35*sd,ax[2]*sd*1.55,0,0,sd],k*6);v=[ax[0]*sd*R(1.6,3.2)+u[0]*R(.4,2.2),R(1.4,4.4)+.5*u[1],ax[2]*sd*R(1.6,3.2)+u[2]*R(.4,2.2)+dir[2]*R(.3,1.6)];dl=.085+.05*L*Math.random()}
  else if(kind===2){const a=Math.atan2(d[0],d[2])+R(-.35,.35),w=R(1.4,3.6)*Math.exp(-L*.22);v=[Math.sin(a)*w,R(2.6,5.8)*Math.exp(-L*.30)+.6,Math.cos(a)*w+dir[2]*R(0,1.6)];dl=Math.max(0,L-.45)*.040}
  else{const w=pow*(4.6*Math.exp(-L*.55)+1.1)*R(.75,1.3);v=[u[0]*w+dir[0]*R(1,2.6)+R(-.8,.8),u[1]*w*.6+R(1.2,4.2)*Math.exp(-L*.25),u[2]*w+dir[2]*R(1.0,3.0)];dl=Math.max(0,L-.35)*.042}
  {const a=q.c,g=q.i===0?[a[0],a[1]*.9,0]:q.i===HM.palm?[a[0]*1.1,a[1]*2.2,0]:[a[0]*.35,0,0],L2=Math.hypot(g[0],g[1])||1,o2=M4.dir(M,[g[0]/L2,g[1]/L2,0]).map(v=>v/sc),f=(q.i===0?R(1.5,3.6):q.i===HM.palm?R(.7,2.2):R(0,1.1))*(kind===2?.7:1)*pow;v[0]+=o2[0]*f;v[1]+=Math.max(0,o2[1])*f*.8;v[2]+=o2[2]*f+(q.i===0?dir[2]*R(-1.6,1.4):0);if(Math.random()<.22)v[1]+=R(1.4,3.2)}
  const Q0=quatM(M,sc),wr=R(3,8.5)*sm;const e=V3.nz([R(-1,1),R(-1,1),R(-1,1)]);S.A.set([c[0],c[1],c[2],sc,...Q0,v[0]*sc**.5,v[1]*sc**.5,v[2]*sc**.5,q.r*sc,e[0]*wr,e[1]*wr*.7,e[2]*wr,q.th*sc],o);S.D[k]=dl});
 SLA[l].t=-1;const fire=[[2.2,1.05,.30],[1.9,.72,.12]],col=h.iron&&l?[.55,.50,.44]:l?[.25,1.05,.60]:[1.35,.90,.34];
 for(let i=0;i<34;i++){const q=pick(HM.PC),c=M4.pt(X[q.i],q.c),d=V3.sub(c,p),L=V3.len(d)||1,w=R(1.2,5.2);emit({k:i%3?1:3,x:c[0],y:c[1],z:c[2],vx:d[0]/L*w+R(-1,1),vy:R(1,5.2),vz:d[2]/L*w+dir[2]*R(0,2)+R(-1,1),g:8.5,dr:.6,s:i%3?R(.012,.032):R(.007,.013),w:R(-9,9),c:i%3?col:pick(fire),a:1,L:R(.7,1.7),st:.9,fo:.4})}
 for(let i=0;i<9;i++){const a=R(0,TAU);emit({k:4,x:p[0]+Math.cos(a)*.12,y:p[1]+R(-.1,.2),z:p[2]+Math.sin(a)*.12,vx:Math.cos(a)*R(.4,1.9),vy:R(.3,1.6),vz:Math.sin(a)*R(.4,1.9)+dir[2]*.8,dr:3.2,s:R(.09,.17),gr:R(.6,1.1),gd:3.5,c:[R(.75,.95),0,0],a:.62,L:R(.22,.40),fi:.02,fo:.16,tp:1})}
 for(let i=0;i<7;i++)emit({k:2,x:p[0]+R(-.4,.4),y:p[1]+R(-.2,.3),z:p[2]+dir[2]*R(0,1.6),vx:R(-.9,.9),vy:R(.2,1.1),vz:R(-.4,.4)+dir[2]*R(0,1.2),dr:1.6,s:R(.16,.30),gr:R(.5,1.0),c:[.085,.062,.044],a:.24,L:R(.9,1.9),fi:.08,fo:1.1})}
const pick=a=>a[Math.floor(Math.random()*a.length)];
function chips(l,p,d,n){const kd=l?(HD[1].iron?2:1):0;for(let j=0;j<n;j++){if(CHP.length>=64)CHP.shift();const s=R(.028,.066),a=R(0,TAU),w=R(.8,2.8);CHP.push({A:Float32Array.from([p[0]+R(-.16,.16),p[1]+R(-.05,.2),p[2]+R(-.16,.16),s,...qn([R(-1,1),R(-1,1),R(-1,1),R(-1,1)]),Math.cos(a)*w+d[0]*2,R(1.2,3.6)*(.6+.7*Math.max(0,d[1])),Math.sin(a)*w+d[2]*2,s*1.0,R(-16,16),R(-12,12),R(-16,16),s*.34]),kd,h:1.2,sx:R(.7,1.5),z:false})}}
const qn=q=>{const l=Math.hypot(q[0],q[1],q[2],q[3])||1;return q.map(x=>x/l)};
function floorCrack(p,r){const L=FCR.filter(f=>!f.go);if(L.length>=4)L[0].go=.001;if(FCR.length>=5)FCR.shift();FCR.push({x:p[0],z:p[2],r,t:0,go:0});if(r>.4)for(let i=0;i<4+r*4;i++){const a=R(0,TAU),q=R(.1,.5)*r;if(CHP.length>=64)CHP.shift();const s=R(.018,.045);CHP.push({A:Float32Array.from([p[0]+Math.cos(a)*q,.05,p[2]+Math.sin(a)*q,s,...qn([R(-1,1),R(-1,1),R(-1,1),R(-1,1)]),Math.cos(a)*R(.5,2.2),R(1,2.8),Math.sin(a)*R(.5,2.2),s,R(-14,14),R(-12,12),R(-14,14),s*.4]),kd:3,h:.25,sx:R(.6,1.3),z:false})}}
function slash(l,k){Object.assign(SLA[l],{t:0,k,sp:false})}
function sweep(){for(const s of PS){s.on=false;s.t=0}CHP.length=0;FCR.length=0;for(const s of SLA)s.t=-1}
// 小手从地下斜斜伸上来，手腕往下弯一点，旗杆差不多直直的
function flagPose(l,k){const h=HD[l],g=l?-1:1;h.p=[(-.17-.10*(1-k))*g,.56*k-1.15*(1-k),0];h.pit=.92;h.yaw=-PI/2;h.rol=-PI/2;h.wr=[0,-.62,0]}
// 剪刀线走到哪里（世界里）：u -1..1
const cutPt=(X,u,up=.24)=>{const n=CUT,t=u*.80,c=[n[0]*n[2]-n[1]*t,up,n[1]*n[2]+n[0]*t];return M4.pt(X[HM.palm],c)};
function stepG(dt){if(!HM||!(dt>0))return;DRG=Math.exp(-.22*dt);
 for(const l of[0,1]){const S=PS[l];if(!S.on)continue;const t0=S.t;S.t+=dt;const w=HD[1-l],wx=w.on?M4.pt(rigHand(1-l)[HM.palm],[0,-.02,-.55]):null,wr=w.on?.56*w.s:0;
  HM.PC.forEach((q,k)=>{if(S.Z[k])return;const o=k*NB,A=S.A;if(S.t<S.D[k]){if(S.kd===1){const h=k*6;for(let i=0;i<3;i++)A[o+i]+=S.H[h+i]*dt}else{const f=dt/Math.max(.01,S.D[k])*.05;A[o]+=A[o+8]*f*S.t;A[o+2]+=A[o+10]*f*S.t}return}
   const y0=A[o+1],hit=bodyStep(A,o,q.n,.26,dt);
   if(wx){const dx=A[o]-wx[0],dy=A[o+1]-wx[1],dz=A[o+2]-wx[2],D=Math.hypot(dx,dy,dz)||1,rr=wr+q.r*S.s*.5;if(D<rr){const n=[dx/D,dy/D,dz/D],vn=A[o+8]*n[0]+A[o+9]*n[1]+A[o+10]*n[2];A[o]=wx[0]+n[0]*rr;A[o+1]=Math.max(A[o+1],wx[1]+n[1]*rr);A[o+2]=wx[2]+n[2]*rr;if(vn<0){A[o+8]-=1.3*vn*n[0];A[o+9]-=1.3*vn*n[1];A[o+10]-=1.3*vn*n[2]}}}
   // 不要飞出台子外面
   {const ex=PSX-.15,ez=PSZ-.15;if(A[o+1]<1.6){if(Math.abs(A[o])>ex){A[o]=Math.sign(A[o])*ex;A[o+8]*=-.35}if(Math.abs(A[o+2])>ez){A[o+2]=Math.sign(A[o+2])*ez;A[o+10]*=-.35}}}
   if(hit>1.4&&PT.length<820){const m=clamp(hit/5,.25,1)*S.s;for(let i=0;i<2;i++)emit({k:2,x:A[o]+R(-.1,.1),y:.05,z:A[o+2]+R(-.1,.1),vx:R(-1.1,1.1),vy:R(.1,.5),vz:R(-1.1,1.1),dr:2.2,s:R(.08,.16)*(.6+m),gr:R(.5,1.0),c:[.095,.070,.046],a:.26,L:R(.6,1.2),fi:.05,fo:.9});for(let i=0;i<5;i++)emit({k:3,x:A[o],y:.05,z:A[o+2],vx:R(-2.4,2.4),vy:R(.5,2.4),vz:R(-2.4,2.4),g:7,dr:.9,s:R(.005,.010),c:[2.0,1.0,.28],a:.9*m,L:R(.2,.5),st:.9})}
   if(BZ||S.t>7)S.Z[k]=1})}
 for(const c of CHP){c.h*=Math.exp(-dt*1.6);if(c.z)continue;bodyStep(c.A,0,[0,1,0],.32,dt);c.z=BZ}
 for(let i=FCR.length-1;i>=0;i--){const f=FCR[i];f.t+=dt;if(f.go){f.go+=dt;if(f.go>.6)FCR.splice(i,1)}}
 for(const l of[0,1]){const s=SLA[l];if(s.t<0)continue;const t0=s.t;s.t+=dt;if(!HD[l].on&&!PS[l].on||s.t>1.6){s.t=-1;continue}const X=rigHand(l);
  if(t0<.10)for(let i=0;i<2;i++){const u=clamp(s.t/.10)*2-1,q=cutPt(X,u);emit({k:3,x:q[0],y:q[1],z:q[2],vx:R(-1,1),vy:R(.5,2),vz:R(-1,1),g:5,dr:1,s:R(.008,.014),c:[2.6,1.8,.9],L:R(.12,.3),st:1})}
  if(t0<.15&&s.t>=.15){const m=X[HM.palm],n=M4.dir(m,[CUT[0],0,CUT[1]]);for(let i=0;i<34;i++){const u=R(-1,1),q=cutPt(X,u),d=i&1?1:-1,w=R(1.2,3.8);emit({k:3,x:q[0],y:q[1],z:q[2],vx:n[0]*d*w,vy:R(.4,2.4),vz:n[2]*d*w,g:6,dr:1.1,s:R(.008,.017),c:pick([[2.4,1.4,.5],[2.0,.95,.25]]),L:R(.25,.6),st:1,fo:.3})}}}}
// —— 开机 ——
const buf=(a,u)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,u);return b};
const inst=(m,b,st,at)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return{v,n:m.n}};
const VA=(m,k)=>G.v[m+'/'+k]||(G.v[m+'/'+k]=inst(MD[m],AR[k].b,48,[[3,0],[4,16],[5,32]]));
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
// 手的模型接上显卡：一只手的二十个零件（或四十几块碎片）合成一份，每个顶点记住自己跟哪一根骨头走，一次画完
function upCQ(Z){const D=Z.H,nm=D.parts.map(p=>p.name),id={};nm.forEach((n,i)=>id[n]=i);const pn=p=>id[p.part||p.name];
 HM={n:nm.length,id,palm:id.palm,mark:Object.fromEntries((D.mark||[]).map(m=>[m.name,m])),J:nm.map(n=>{const j=D.joints[n];return{par:j.parent?id[j.parent]:-1,p:j.pivot,b:j.bend,s:j.splay,t:j.twist}}),PO:{}};for(const k in D.poses){HM.PO[k]=new Float32Array(nm.length*3);nm.forEach((n,i)=>{const q=D.poses[k][n]||{};HM.PO[k].set([q.b||0,q.s||0,q.t||0],i*3)});const w=D.poses[k].wrist;if(w)for(const[j,f]of['pit','yaw','rol'].entries())HM.PO[k][id.palm*3+j]+=w[f]||0}
 // 每一块碎片：重心、薄的那一边、多大多厚
 HM.PC=D.pieces.map(p=>{const e=p.bmax.map((v,i)=>v-p.bmin[i]),c=p.c||p.bmax.map((v,i)=>(v+p.bmin[i])/2),cf=p.part==='cuff',pa=p.part==='palm',l=Math.hypot(c[0],c[1])||1;return{i:pn(p),c,n:cf?[c[0]/l,c[1]/l,0]:[0,1,0],r:cf?.30:pa?.24:Math.max(e[0],e[2])*.5,th:cf?.24:Math.min(e[0],e[1],e[2])*.9}});
 const merge=(L,f)=>{const lo=[9,9,9],hi=[-9,-9,-9];let nv=0,ni=0;for(const p of L){nv+=p.nv;ni+=p.ni;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.bmin[k]);hi[k]=Math.max(hi[k],p.bmax[k])}}const B=new ArrayBuffer(nv*16),d=new DataView(B),I=new Uint32Array(ni);let o=0,b=0,q=0;const sz=hi.map((v,k)=>v-lo[k]);
  L.forEach((p,j)=>{const s=new DataView(Z.b,Z.D0+p.vo,p.nv*12),ib=new Uint16Array(Z.b.slice(Z.D0+p.io,Z.D0+p.io+p.ni*2)),z=p.bmax.map((v,k)=>(v-p.bmin[k])/65535),J=f(p,j),P=pn(p);for(let i=0;i<p.nv;i++,o+=16){const e=i*12;for(let k=0;k<3;k++)d.setUint16(o+k*2,Math.round((p.bmin[k]+s.getUint16(e+k*2,true)*z[k]-lo[k])/sz[k]*65535),true);for(let k=6;k<12;k++)d.setUint8(o+k,s.getUint8(e+k));d.setUint8(o+12,J);d.setUint8(o+13,P)}for(let i=0;i<p.ni;i++)I[q++]=ib[i]+b;b+=p.nv});
  const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Uint8Array(B),gl.STATIC_DRAW);for(const[l,n,t,at]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.BYTE,6],[2,4,gl.UNSIGNED_BYTE,8],[3,4,gl.UNSIGNED_BYTE,12]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,16,at)}const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);gl.bindVertexArray(null);return{v,n:ni,lo,sz}};
 // 先用省的：碎片还没到的话，就整根手指、整块手掌飞出去
 const lt=merge(D.lite,(p,j)=>pn(p)),H={full:lt,lite:lt,pcs:merge(D.lite,p=>Math.max(0,HM.PC.findIndex(q=>q.i===pn(p))))};H.up=[()=>{H.pcs=merge(D.pieces,(p,j)=>j)},()=>{H.full=merge(D.parts,(p,j)=>j)}];return H}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.34)),dl=getZ('./hand-v2',k=>{pg[0]=k;tell()});dl.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.ph=P(VH(0),FH);G.psh=P(VH(1),FS1);G.ppr=P(VPR(0),FPR);G.spr=P(VPR(1),FS1);G.pt=P(VT,FT);G.pr=P(VQ,FBG);G.pp=P(VP,FP);G.pc=P(VQ,FC);const frl=P(VQ,FRL),fn=P(VQ,FN),fev=P(VQ,FEV),fmd=P(VMD,FMD),fck=P(VCK,FCK);gl.flush();
 await new Promise(r=>setTimeout(r,0));models();await progW(L,k=>{pg[1]=k*.9;tell()});
 const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.zi=relief(cloudCv(),1024,1024,2.0,gl.REPEAT,frl);
 G.ck=crackTex(fck,mip);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 for(const k in AR)AR[k].b=buf(AR[k].a.byteLength,gl.DYNAMIC_DRAW);G.v={};
 // 旗子：每一格自己算、自己送
 {const v=gl.createVertexArray(),n=(FU+1)*(FVN+1),ix=[];gl.bindVertexArray(v);G.fb=buf(MD.flagV,gl.DYNAMIC_DRAW);for(const[l,c,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,c,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,MD.flag.e);gl.bindBuffer(gl.ARRAY_BUFFER,G.fi=buf(new Float32Array([0,0,0,1,0,0,0,1,0,0,0,0]),gl.STATIC_DRAW));for(const[l,o]of[[3,0],[4,16],[5,32]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);G.fv={v,n:MD.flag.n}}
 {const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pv=v;G.pvb=buf(PA.byteLength,gl.DYNAMIC_DRAW);for(const[l,o]of[[3,0],[4,16],[5,32],[6,48]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,64,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)}
 const Z=await dl;G.hd=upCQ(Z);medal(fmd,mip);for(const o of[frl,fn,fev,fck])gl.deleteProgram(o.p);
 fin=laterZ([[Z],...G.hd.up,()=>{gl.deleteTexture(G.md);medal(fmd,mip);gl.deleteProgram(fmd.p)}]);pg[0]=pg[1]=1;await fin();on&&on(1);G.ok=true;return true}
// 裂缝的图：每一段是一块长方形，越靠近线越亮，重叠的地方取大的
function crackTex(p,mip){const A=crackMesh(),t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,9,gl.RGBA8,512,1024);const f=fboT(t),v=gl.createVertexArray();gl.bindVertexArray(v);const b=buf(A,gl.STATIC_DRAW);for(const[l,n,o]of[[0,2,0],[3,4,8],[4,3,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,36,o)}gl.viewport(0,0,512,1024);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(p.p);gl.drawArrays(gl.TRIANGLES,0,A.length/9);gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.deleteVertexArray(v);gl.deleteBuffer(b);gl.deleteFramebuffer(f);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.CLAMP_TO_EDGE);return t}
// 地上的三个小图：石头、剪刀、布，用手自己的模型从正上方拍
function medal(p,mip){const S=320,t=gl.createTexture(),w0=HD[0].w,B=JB[0];gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,8,gl.RGBA8,S*3,S);const f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,S*3,S);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);gl.viewport(0,0,S*3,S);gl.clearColor(.5,.5,.5,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.useProgram(p.p);const m=G.hd.full;gl.uniform3fv(p.u.uBmin,m.lo);gl.uniform3fv(p.u.uBsz,m.sz);gl.bindVertexArray(m.v);
 const sv={p:HD[0].p,of:HD[0].of,s:HD[0].s,pit:HD[0].pit,yaw:HD[0].yaw,rol:HD[0].rol};Object.assign(HD[0],{p:[0,0,0],of:[0,0,0],s:1,pit:0,yaw:0,rol:0});['rock','sci','pap'].forEach((k,i)=>{HD[0].w={[k]:1};rows(rigHand(0),B);gl.uniform4fv(p.u.uJ,B);gl.viewport(S*i,0,S,S);const c=i===0?[-.02,-.48,.80]:i===1?[-.03,-.82,1.18]:[-.17,-.82,1.18];gl.uniform4f(p.u.uBx,c[0],c[1],c[2],0);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)});Object.assign(HD[0],sv);HD[0].w=w0;gl.disable(gl.DEPTH_TEST);gl.deleteFramebuffer(f);gl.deleteRenderbuffer(d);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.CLAMP_TO_EDGE);G.md=t}
// —— 把这一格要画的东西排好 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定。LQ 0..1 花 .7 秒换过去
let LQ=0,lastT=0,MU=0,RSD=[0,1,2,3];const RBK=[{x:1,v:0,a:1.2,b:.05},{x:1,v:0,a:1.2,b:.05}];      // RBK：前后两边的绳子被手臂撑开多少，手一碎就弹回去，抖两下
const QX=Q.ax([1,0,0],PI/2),LQMIN=.65,Q0=[0,0,0,1],HBU=new Float32Array(16),FCU=new Float32Array(20),PLE={o:[0,0,0],d:[0,1,0]};
function fill(el){const dt=clamp(V.t-lastT,0,.1);lastT=V.t;for(const k in AR)AR[k].n=0;const on=G.lite||G.scale<=LQMIN;LQ=dt<=0?+on:clamp(LQ+(on?dt:-dt)/.7);MU=dt<=0?RG.mul:MU+(RG.mul-MU)*(1-Math.exp(-dt*7));
 for(const l of[0,1]){const h=HD[l],q=RBK[1-l],to=h.on&&h.pit<.6&&!(FLG.on&&FLG.s===l)||PS[l].on&&PS[l].t<.05&&ARX[l]?1:0;if(dt<=0||dt>.09){q.x=to;q.v=0}else for(let n=Math.ceil(dt/.008),i=0,e=dt/n;i<n;i++){q.v+=((to-q.x)*900-q.v*11)*e;q.x+=q.v*e}if(Math.abs(q.x)<.002&&Math.abs(q.v)<.02)q.x=0}
 HBU.fill(0);for(const l of[0,1]){const h=HD[l],S=PS[l];RX[l]=null;if(h.on){const X=RX[l]=rigHand(l);rows(X,JB[l]);{const z=l?-PSZ:PSZ,a=M4.pt(X.root,[0,0,0]),d=M4.dir(X.root,[0,0,1]);if(Math.abs(d[2])>.2){const t=(z-a[2])/d[2],y=a[1]+d[1]*t,r=t<1.95?.565:.515,q=RBK[1-l];q.a=y+r;q.b=y-r}}const ak=FLG.on&&FLG.s===l?0:1-clamp((Math.abs(h.pit)-.34)/.34);if(ak>.03){const o=M4.pt(X.root,[0,0,1.70]);const q=Q.mul(quatM(X.root,h.s),QX),d=M4.dir(X.root,[0,0,1]);put(AR.ar,o[0],o[1],o[2],h.s,q,l&&h.iron?1:0,0,0,ak);ARX[l]={o,q,d,s:h.s,i:l&&h.iron?1:0}}const a=M4.pt(X.root,[0,0,-1.05]),e=M4.pt(X.root,[0,0,1.9]),dx=e[0]-a[0],dz=e[2]-a[2],L=Math.hypot(dx,dz)||1e-3;HBU.set([a[0],a[2],dx/L,dz/L,Math.max(.02,Math.min(a[1],e[1])-.44*h.s),.36*h.s,L,1],l*8)}
  // 手碎了，后面那一截手臂往后缩出去
  if(S.on&&S.t<.075&&ARX[l]){const a=ARX[l],k=12*S.t+1100*S.t*S.t;put(AR.ar,a.o[0]+a.d[0]*k,a.o[1]+a.d[1]*k,a.o[2]+a.d[2]*k,a.s,a.q,a.i,0,0,1)}else if(!S.on&&!h.on)ARX[l]=null;
  if(S.on){const B=PB2[l],A=S.A;for(let k=0;k<HM.PC.length;k++){const o=k*NB,x=A[o+4],y=A[o+5],z=A[o+6],w=A[o+7],s=A[o+3],c=HM.PC[k].c,b=k*12,r=[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)];for(let i=0;i<3;i++){const p=r[i*3]*s,q=r[i*3+1]*s,v=r[i*3+2]*s;B[b+i*4]=p;B[b+i*4+1]=q;B[b+i*4+2]=v;B[b+i*4+3]=A[o+i]-p*c[0]-q*c[1]-v*c[2]}}}}
 FCU.fill(0);FCR.forEach((f,i)=>FCU.set([f.x,f.z,f.r*(1-Math.exp(-f.t*30))*(f.go?Math.max(0,1-f.go/.6):1),.95*Math.exp(-f.t*2.1)],i*4));
 // 打碎、擂主、白旗的时候镜头很低：挡在前面的绳子和柱子不画
 {const e=V.eye,fr=el<.40||PS[0].on||PS[1].on,F=[fr&&e[2]<-PSZ,fr&&e[2]>PSZ,fr&&e[0]<-PSX,fr&&e[0]>PSX];RSD=[0,1,2,3].filter(i=>!F[i]);for(const x of[-PSX,PSX])for(const z of[-PSZ,PSZ])if(!F[z<0?0:1]&&!F[x<0?2:3])put(AR.po,x,0,z,1,Q0,0,0,0,0);for(const i of RSD){const a=i>1?F[0]:F[2],b=i>1?F[1]:F[3],d=a?-1:1,f=(a||b)&&i>1;put(AR['r'+i],0,0,0,1,Q0,i<2?RBK[i].a:f?d:0,i<2?RBK[i].b:f?2:0,i<2?RBK[i].x:0,0);if(a||b)put(AR['r'+i],i>1?0:d*2*PSX,0,i>1?d*2*PSZ:0,1,Q0,d,i>1?3:0,0,0)}}   // 柱子不画的那一头，绳子再接一段，一直到画面外面
 for(const c of CHP){const A=c.A;put(AR.ch,A[0],A[1],A[2],A[3],[A[4],A[5],A[6],A[7]],c.kd,c.h,0,c.sx)}
 if(FLG.on&&RX[FLG.s])flag();
 for(const k in AR){const A=AR[k];if(A.n){gl.bindBuffer(gl.ARRAY_BUFFER,A.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,A.a,0,A.n*12)}}}
// 白旗：竹竿穿过拳头，白绸挂在竿子上面，被风一阵一阵吹起来
function flag(){const l=FLG.s,X=RX[l],s=HD[l].s,m=HM.mark.pole||{p:[0,-.30,-.98],dir:[-1,0,0]},g=M4.pt(X[HM.palm],m.p),d=V3.nz(M4.dir(X[HM.palm],m.dir||[-1,0,0])),t=V.t,k=clamp(FLG.k),b=l?-1:1,lo=V3.add(g,d,-.24),LEN=1.42,H=.44,W=.66;PLE.o=lo;PLE.d=d;put(AR.cn,lo[0],lo[1],lo[2],.021,Q.up(d),0,0,0,LEN/.021);
 const F=MD.flagV,sw=FU+1,sx=[b*.985,-.17,0],P=[];for(let j=0;j<=FVN;j++)for(let i=0;i<=FU;i++){const u=i/FU,v=j/FVN,a=u*u*.55+u*.45,ph=t*5.2-u*5.4+v*1.3,am=(.035+.115*u)*Math.min(1,u*3.2)*(.55+.45*Math.sin(t*.9))+.035*u,z=am*Math.sin(ph)+.030*u*Math.sin(t*8.3-u*9.+v*3.1),dr=-.17*a*(1+.35*Math.sin(t*1.3))-.018*Math.sin(ph+1.)*u,x=W*(u-.055*u*u*(1+Math.sin(t*1.1)))*(.25+.75*k),q=LEN-.035-H*(1-v)*(1-.06*u);P.push([lo[0]+d[0]*q+sx[0]*x,lo[1]+d[1]*q+dr+sx[1]*x*.25,lo[2]+d[2]*q+b*z])}
 for(let j=0;j<=FVN;j++)for(let i=0;i<=FU;i++){const c=j*sw+i,x=V3.sub(P[j*sw+Math.min(FU,i+1)],P[j*sw+Math.max(0,i-1)]),y=V3.sub(P[Math.min(FVN,j+1)*sw+i],P[Math.max(0,j-1)*sw+i]),n=V3.nz(V3.x(x,y)),o=c*10;F[o]=P[c][0];F[o+1]=P[c][1];F[o+2]=P[c][2];F[o+3]=n[0];F[o+4]=n[1];F[o+5]=n[2]}gl.bindBuffer(gl.ARRAY_BUFFER,G.fb);gl.bufferSubData(gl.ARRAY_BUFFER,0,F)}
// —— 画一格 ——
const ST={dc:0,tri:0},SK=[0,0];let skT=0;
function draw(){resize();{const d=clamp(V.t-skT,0,.1),e=d>0?1-Math.exp(-d*34):0;skT=V.t;for(const i of[0,1]){SK[i]+=(V.sh[i]*1.35-SK[i])*e}}const W=cv.width,Hh=cv.height,el=Math.asin(clamp(-V.f[1],-1,1)),sm=x=>x*x*(3-2*x),low=1-sm(clamp((el-.36)/.26)),E=V.rg*low,cr=Math.cos(E),sr=Math.sin(E),c1=Math.cos(V.rg),s1=Math.sin(V.rg),key=V3.nz(V3.mix(KEYT,[KEYL[0]*c1+KEYL[2]*s1,KEYL[1],-KEYL[0]*s1+KEYL[2]*c1],low)),tame=v=>v>1?1+(v-1)*.35:v,am=tame(V.amb)*(1-.065*MU),ky=tame(V.key)*(1-.05*MU),kc=[2.90*ky,2.45*ky,1.85*ky],zn=.14,zf=60;
 const pr=M4.persp(V.fov,W/Hh,zn,zf);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;fill(el);const vpm=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]],iv=inv4(vp),li=LQ>.5;
 // 影子要照到多大一块：只包住有东西的地方，格子大小固定几种，边才不会抖
 const pcs=PS[0].on||PS[1].on;let SM;{const pt=[];for(const l of[0,1])if(RX[l]){const m=RX[l].root;for(const q of[[-.95,0,-1.95],[.65,0,-1.95],[-.62,.4,1.9],[.62,.4,1.9],[-.62,-.5,1.9],[.62,-.5,1.9]])pt.push(M4.pt(m,q))}if(pcs)pt.push([-1.9,0,-2.6],[1.9,0,2.6],[-1.9,0,2.6],[1.9,0,-2.6],[0,2.0,0]);if(FLG.on)pt.push([-1,2,-.4],[1,2,.4]);if(!pt.length)pt.push([-1,0,-1],[1,1,1]);
  const lm=M4.look(V3.add([0,.6,0],key,14),[0,.6,0]),a=[9,9],b=[-9,-9];for(const p of pt){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,6,23),f=[0,1].map(i=>{a[i]=Math.floor(a[i]*2-.2)/2;b[i]=Math.ceil(b[i]*2+.2)/2;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];SM=M4.mul(o,lm)}
 const lp=[],lc=[];for(const[j,l]of LA.entries()){lp.push(l.p[0],l.p[1],l.p[2],l.i>.005?l.r:0);const k=(l.i>2?2+(l.i-2)*.30:l.i)*(j?.26:.46);lc.push(l.c[0]*k,l.c[1]*k,l.c[2]*k)}const LP=new Float32Array(lp),LC=new Float32Array(lc),bk=clamp(V.bk,0,2.2)*V.dim;ST.dc=ST.tri=0;
 const com=(p,v,cam)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uRg&&gl.uniform2f(u.uRg,cr,sr);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uEv&&bindT(p,'uEv',4,G.ev);u.uMd&&bindT(p,'uMd',5,G.md);u.uCk&&bindT(p,'uCk',6,G.ck);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uRes&&gl.uniform2f(u.uRes,W,Hh);return u};
 const tri=(v,n,i)=>{gl.bindVertexArray(v);if(i)gl.drawElementsInstanced(gl.TRIANGLES,n,gl.UNSIGNED_INT,0,i);else gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,0);ST.dc++;ST.tri+=n/3*(i||1)},gv=(m,k)=>{if(AR[k].n){const a=VA(m,k);tri(a.v,a.n,AR[k].n)}};
 // 两只手（完整的、碎掉的）
 const hands=(u,lt,full)=>{const go=(m,l,J,pc)=>{gl.uniform3fv(u.uBmin,m.lo);gl.uniform3fv(u.uBsz,m.sz);gl.uniform4fv(u.uJ,J);if(full){const h=HD[l],S=PS[l],sl=SLA[l];gl.uniform4f(u.uHd,l?(h.iron?2:1):0,pc?mix(h.dmg/3,.40,clamp(S.t*3)):h.dmg/3,pc?h.hot*Math.exp(-S.t*3.2):h.hot,S.on?1.35*Math.exp(-S.t*.55):0);gl.uniform3f(u.uGm,h.gem[0],h.gem[1],h.gem[2]);const t=sl.t;gl.uniform4f(u.uCt,CUT[0],CUT[1],CUT[2],t<0?-9:mix(-1.15,1.5,clamp(t/.10)));gl.uniform2f(u.uCi,t<0?0:sl.k*(t<.16?1:Math.exp(-(t-.16)*3.4)),t<.15?0:1)}tri(m.v,m.n)};
  for(const l of[0,1]){if(HD[l].on)go(lt?G.hd.lite:G.hd.full,l,JB[l]);if(PS[l].on)go(G.hd.pcs,l,PB2[l],1)}};
 // 全部东西画一遍。lv：0 影子 1 倒影 2 看到的
 const all=(vp,cam,lv)=>{const lt=lv<2||li;hands(com(lv?G.ph:G.psh,vp,cam),lt,lv>0);com(lv?G.ppr:G.spr,vp,cam);const lo=lv<2||li;gv('chip','ch');gv(lo?'arL':'arH','ar');if(lv){const l2=lo||el>1.2;gv(l2?'poL':'poH','po');for(const i of RSD)gv((l2?'rpL':'rpH')+i,'r'+i)}if(AR.cn.n){gv('cane','cn');tri(G.fv.v,G.fv.n,1)}};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);all(SM,null,0);gl.disable(gl.POLYGON_OFFSET_FILL)}
 let pn=0;const pq=(x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl=0)=>{PA.set([x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl],pn*16);pn++};
 for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:k===3&&q.s>.015?.42:1),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;pq(q.x,q.y,q.z,k===3&&q.s>.015?q.s*.62:q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl)}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const flat=()=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const back=(m,e)=>{gl.depthRange(1,1);const u=com(G.pr,vp,e);gl.uniformMatrix4fv(u.uIV,false,m);gl.uniform1f(u.uK,bk);quad();gl.depthRange(0,1)},bg=el<1.25;
 {const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);all(vpm,em,1);if(bg)back(inv4(vpm),em);gl.bindTexture(gl.TEXTURE_2D,r.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);all(vp,V.eye,2);
 {const u=com(G.pt,vp,V.eye);gl.uniform4fv(u.uHb,HBU);gl.uniform4fv(u.uFc,FCU);gl.uniform3f(u.uRi,RG.k,MU,bg?clamp(V.bk,0,2.2):0);bindT(G.pt,'uRef',3,G.rf.t);tri(MD.floor.vao,MD.floor.n)}
 if(bg)back(iv,V.eye);flat();
 resolveBloom(1.45,.88); gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP||[0,1,0]);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,V.gr??.012);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}gl.uniform1f(c.uDg,V.dg);quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：三下战鼓、金手和玉手对撞（砸、剪、捏、平手）、整只手炸碎、旁边的人「哦——」、擂主和投降。全部当场算出来，没有录音 =====
class QSnd{
  /* 最重的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={drum:.09,enter:.1,ko:.004,win:.56,lose:.1,flop:.01,open:.2,rock:.004,cut:.15,crush:.24,tie:.004,gem:.01,ready:.04,pick:.01,record:.74,ui:.01,swish:.075};
  /* 每样东西放多大 */
  static G={amb:.04,drum:[.62,.82,.95],dl:.55,tn:.3,open:[.54,.35,.6],rock:.95,cut:.92,crush:1.08,tie:[1,.88,1.2],qi:.45,gem:.85,oh:.5,ko:1.25,hou:.52,win:.95,br:.55,luo:.55,lose:.17,qz:.22,flop:.8,enter:.58,ready:.8,pick:.8,tell:.7,rec:.72,ui:.42,swish:.175};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={rd:[2,.34],en:[2,1.15],gm:[3,.42],pk:[3,.06],zg:[4,.5],ke:[4,.14],fang:[4,.24]};
  static SR={wu:16000,h0:24000,h1:24000,h2:24000,hou:24000,br:24000,d0:32000,d1:32000,d2:32000,dl:16000,tn:16000,o0:32000,qi:24000,rk:32000,cr:32000,t0:32000,t2:32000,ko:32000,wz:32000,luo:32000,eh:32000,qz:24000,fp:24000,en:32000,cha:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.qs=0;this.hv=1;this.tc=0;this.gn=[-9,0];
    this.q=['ir','ke','fang','silk','en','rd','d0','d1','d2','pk','o0','o1','o2','rk','ct','cr','gm','t0','t1','t2','qi','dl','tn','h0','tl','ko','h1','wu','hou','h2','wz','br','luo','eh','qz','fp','zg','cha','zh'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||QSnd.MK[j.k](QSnd.kit(0,QSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={ke:[.03,.0006,1500,1200,2,1.6],fang:[.03,.0006,1100,950,3,1.8],silk:[.26,.08,2600,4600,.8,.9],en:[.3,.1,200,120,1.2,2.4],rd:[.06,.036,2600,1900,2,1.4],d0:[.3,.002,190,90,1.3,2.6],d1:[.3,.002,180,85,1.3,2.7],d2:[.4,.002,170,80,1.2,2.8],dl:[.3,.004,90,60,1.2,2.4],pk:[.02,.0006,2600,2100,2,1],o0:[.2,.17,260,480,.9,1.2],o1:[.2,.17,3600,5600,.9,.8],o2:[.2,.17,500,1100,.7,1.1],
    rk:[.5,.001,900,240,.6,2.6],ct:[.5,.15,4200,900,.6,1.6],cr:[.6,.24,300,600,.7,2],t0:[.6,.001,1300,900,1.4,1.8],t1:[.5,.001,3200,2300,1.2,1.4],t2:[.3,.001,700,280,.6,2.4],qi:[.6,.02,700,160,.8,1.4],gm:[.1,.0006,4200,2600,2,1],ko:[2,.004,520,110,.5,3],wz:[1.2,.56,240,110,.7,2.4],luo:[1.1,.004,520,430,.7,1.2],fp:[.25,.002,220,130,1.4,2],zg:[.12,.001,420,300,1.6,1.8],cha:[.3,.002,5200,4200,.6,.8]};
  _fb(k,o){const p=QSnd.FB[k];if(!p)return QSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:QSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||QSnd.MK[k](QSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作、气浪：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 鼓、对撞、炸碎走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of QSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...QSnd.BK].map(k=>b[k]);return this.b=b}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(w){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<(w?1700:700)))}
  /* 能不能出声。静了 1.2 秒，自己醒 */
  _ok(){this._ck();if(this.qt&&this.c&&this.c.currentTime-this.qs>1.2)this.wake();return !this.qt&&this.live()}
  /* 打开总闸。回音隔 w 秒才开，等静之前的尾巴散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  /* 隔不到 d 秒又叫：不理 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  _no(k,d){return !this._ok()||this._gap(k,d)}
  /* 喇叭还要慢多少秒（蓝牙会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;this._ck();if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running'){c.resume().catch(()=>{});if(!this.tk)this.tk=setTimeout(()=>{this.tk=0;if(this.c===c&&c.state!=='running')this.wake(500)},700)}  // 碰了还叫不醒，就在这一碰里面另外开一个（iPhone 要有人碰屏幕才准响，一秒内都算），两个一起等，谁先醒用谁
   
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this.amb(true)}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.ra=this.as=null;this.gp={};this.cl=this.still=false;this.nb=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);this.wake()}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、hs 几赫兹以上可以另外调（V.hs）、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=QSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}let hs;if(o.hs){hs=this._bq('highshelf',.7,o.hs);x.connect(hs);x=hs;ns.push(hs)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;V.hs=hs;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 大殿里旁边的人：同一段用两种快慢叠着放，听不出重复 ---------- */
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._has('wu')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},150);return}if(!this.as)this.as=[[1,1],[.9,.75]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('wu');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(QSnd.G.amb*this.hv,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?QSnd.G.amb*this.hv:0,t+w,d)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 大事要来：正在静也放行；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);this._wake(1);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 旁边的人：平常低低地说话；v 剩几成，越紧张越没有人敢出声 */
  _hu(v,d,w=0,k=0){this.hv=v;if(!this.c||!this.as||this.still)return;const t=this.t,g=this.ag.gain;if(!k)g.cancelScheduledValues(t);g.setTargetAtTime(QSnd.G.amb*v,t+w,d)}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  /* ---------- 三下鼓。一下比一下重；加倍的时候每一下前面多垫一下「哒咚」，三倍垫两下，底下再多一层更低的大鼓和越滚越近的滚奏，旁边的人屏住气 ---------- */
  drum(i=0,mul=1){if(!this._big()||this._gap('dr',.12))return;i=this._i(i,0,2);mul=this._i(mul,1,3);const G=QSnd.G,b=this.b,t=this.dh=this.t+QSnd.HIT.drum,m=mul-1,P=(k,o)=>{const v=this.play(k,o);v.S='u';return v};
    if(!i){for(const s of'hok')this._off(s,.2);this._off('n',.05);this._hu([.6,.14,.04][m],.1);this.tv=null}
    for(const[u,g]of[[],[[.062,.42]],[[.088,.3],[.044,.48]]][m])P('d0',{t:t-u,g:G.drum[i]*g,r:1.16,to:b.e,D:[.05,.03]});
    P('d'+i,{t,g:G.drum[i],r:[1,.94,.88][m],to:b.e});if(m)P('dl',{t,g:G.dl*[.7,1][m-1]*[.75,.85,1][i],r:[1,.88][m-1],to:b.e});
    if(m){const g=G.tn*[.7,1][m-1]*[.35,.62,1][i];if(!i){const v=this.tv=this.play('tn',{t:t+.02,g:g*.01,r:[1,1.12][m-1],to:b.h,w:.1});v.S='n'}const v=this.tv;this.tg=g;if(v&&v.v&&!v.x)v.v.gain.setTargetAtTime(g,t+.03,.12)}}
  /* 两只手冲出去：.2 秒后撞到，声音一路冲到那里才停 */
  open(a=[0,0]){if(!this._big()||this._gap('op',.1))return;const x=this._i(a&&a[0],0,2),y=this._i(a&&a[1],0,2),G=QSnd.G.open,h=this.b.h;this._off('n',.05);this.play('o'+x,{g:G[x],p:-.3,to:h,w:.08}).S='h';this.play('o'+y,{g:G[y],p:.3,r:x===y?1.06:1.02,to:h,w:.08}).S='h'}
  /* 撞到了：人声慢慢回来 */
  _hit(){if(!this._big()||this._gap('hi',.1))return false;this._off('n',.03);this._hu(1,.5,.8);return true}
  rock(x=.5){if(!this._hit())return;this.tc=0;x=this._k(x);const G=QSnd.G,e=this.b.e;this.play('rk',{g:G.rock*(.64+.36*x),r:1.05-.09*x,to:e}).S='h';if(x>.6)this.play('dl',{g:G.dl*x,r:1.1,to:e}).S='h'}
  /* 剪：.15 秒裂开；捏：.24 秒爆开。放慢的时候从后面一点点开始放，那一下还是刚刚好 */
  cut(x=.5){if(!this._hit())return;this.tc=0;x=this._k(x);const G=QSnd.G,e=this.b.e,r=1-.07*x;this.play('ct',{g:G.cut*(.64+.36*x),r,o:.15*(1-r),to:e}).S='h';if(x>.6)this.play('dl',{t:this.t+.15,g:G.dl*x*.8,r:1.2,to:e}).S='h'}
  crush(x=.5){if(!this._hit())return;this.tc=0;x=this._k(x);const G=QSnd.G,e=this.b.e,r=1-.06*x;this.play('cr',{g:G.crush*(.64+.36*x),r,o:.24*(1-r),to:e}).S='h';if(x>.6)this.play('dl',{t:this.t+.24,g:G.dl*x,r:1.05,to:e}).S='h'}
  /* 平手：一直平手，旁边的人就一声比一声高 */
  tie(mul=2,k=0){if(!this._hit())return;mul=this._i(mul,1,3);k=this._i(k,0,2);const G=QSnd.G,b=this.b,t=this.t,z=this.tc++,n=Math.min(2,Math.max(z,mul-2));this.play('t'+k,{g:G.tie[k]*[.8,.9,1][mul-1],r:[1.05,1,.94][mul-1],to:b.e}).S='h';this.play('qi',{t:t+.012,g:G.qi*[.6,.8,1][mul-1],r:[1.12,1,.84][mul-1],to:b.h,w:.08}).S='h';if(mul>2)this.play('dl',{g:G.dl*.9,to:b.e}).S='h';
    this.play('h'+n,{t:t+.1,g:G.oh*[.72,.88,1][n],r:1+.035*Math.min(3,Math.max(0,z-n)),w:.1}).S='o'}
  /* 宝石一颗一颗灭掉，后面的低一点 */
  gem(l=0){if(this._no('gm',.03))return;const t=this.t,s=this.gn;s[1]=t-s[0]<.3?s[1]+1:0;s[0]=t;this.play('gm',{g:QSnd.G.gem,r:Math.pow(.9,Math.min(4,s[1]))*this._r(.98,1.02),p:l?.25:-.25,to:this.b.h,w:.1}).S='g'}
  /* 整只手炸碎 */
  ko(k=0){if(!this._big()||this._gap('ko',.5))return;k=this._i(k,0,2);const G=QSnd.G,b=this.b,t=this.t;this._off('n',.03);this._off('h',.1);const f=[['rk',.004,.62,.5],['ct',.149,.6,.55],['cr',.239,.62,.55]][k];this.play('ko',{g:G.ko,to:b.e}).S='k';this.play(f[0],{g:G.ko*f[3],r:f[2],o:f[1],D:[.5,.2],to:b.e}).S='k';this._hu(0,.05);this.play('hou',{t:t+.22,g:G.hou,D:[1.05,.45],w:.1}).S='k';this._hu(1,.8,3,1)}
  /* ---------- 擂主：风和低鼓冲上来，.56 秒盖章：大锣、铜管一个大和弦、全场叫起来 ---------- */
  win(){if(!this._big()||this._gap('wi',1.5))return;this.wn++;for(const s of'khoul')this._off(s,.3);const G=QSnd.G,b=this.b,t=this.t,T=t+QSnd.HIT.win,P=(k,o)=>{const v=this.play(k,o);v.S='w';return v};P('wz',{g:G.win,to:b.e});P('br',{t:T-.006,g:G.br,to:b.h,w:.16});P('luo',{t:T,g:G.luo,r:.88,D:[1.5,.5],to:b.h,w:.08});P('hou',{t:T+.12,g:G.hou*.8,r:1.05,w:.1})}
  /* ---------- 投降：小手举着小白旗冒出来，二胡「呜～」往下掉，旗子扑扑飘 ---------- */
  lose(){if(!this._big()||this._gap('lo',1))return;this.wn++;for(const s of'wkhou')this._off(s,.4);const G=QSnd.G;this.play('eh',{g:G.lose,w:.12}).S='l';this.play('qz',{t:this.t+.05,g:G.qz,p:.1,w:.05}).S='l'}
  flop(){if(!this._big()||this._gap('fl',.2))return;this.play('fp',{g:QSnd.G.flop,to:this.b.h,w:.06}).S='l'}
  /* 一只手落到擂台上，.1 秒落地 */
  enter(s=0){s=s?1:0;if(!this._big()||this._gap('en'+s,.1))return;this.tc=0;this.hv=1;this.play('en',{i:s,g:QSnd.G.enter,p:s?.25:-.25,to:this.b.e}).S='h'}
  ready(s=0){if(this._no('rd'+(s?1:0),.05))return;this.play('rd',{i:s?1:0,g:QSnd.G.ready,p:s?.25:-.25,to:this.b.h,w:.1})}
  /* 换一块牌：石头闷，剪刀细，布软 */
  pick(s=0,k=0){if(this._no('pk',.03))return;this.play('pk',{i:this._i(k,0,2),g:QSnd.G.pick*this._r(.85,1),r:this._r(.97,1.04),p:s?.2:-.2,to:this.b.h})}
  /* 铁甲人的手指先动一下：一个人玩就靠这一声。刚好碰到鼓就等 .1 秒，鼓让开了才响；底下的滚奏也先低下去 */
  tell(){if(this._no('tl',.1))return;const n=this.t,h=this.dh||-9,t=n>h-.02&&n<h+.1?h+.1:n,v=this.tv;if(v&&v.v&&!v.x){v.v.gain.setTargetAtTime(this.tg*.25,n,.012);v.v.gain.setTargetAtTime(this.tg,t+.16,.04)}this.play('tl',{t,g:QSnd.G.tell,r:this._r(.94,1.06),p:.2,to:this.b.h,w:.08})}
  /* ---------- 破纪录：小鼓带起来，锵、锵、锵——大镲一开、铜管一声，一口小铜钟亮在上面 ---------- */
  record(){if(!this._big()||this._gap('rc',1))return;const t=this.t,id=++this.wn,L=[],G=QSnd.G.rec,s=(d,k,g,o)=>L.push([d,()=>{const v=this.play(k,Object.assign({t:t+d,g:G*g,w:.14},o));v.S='w'}]);
    [0,.1,.18,.25].forEach((d,j)=>s(d,'zg',.22+.07*j,{r:1+.03*j,p:j&1?.3:-.3}));[.31,.45,.59].forEach((d,j)=>{s(d,'zg',.42+.05*j,{r:1.05+.05*j,p:0});s(d,'cha',.2+.06*j,{r:1.12,D:[.035,.03],p:j&1?.25:-.25})});
    s(.73,'cha',.5,{D:[.35,.3]});s(.73,'d0',.62,{r:1.1});s(.722,'br',.5,{D:[.55,.25]});s(.736,'zh',.2,{r:1.335,D:[.5,.25]});this._song(L,t,()=>this.wn===id)}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=QSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  /* 换画面：上一个画面还在响的慢慢收掉 */
  swish(){if(this._no('si',.05))return;this.wn++;for(const s of'wklhonu')this._off(s,.35);this.play('silk',{g:QSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 停：五十毫秒内连底下的环境声、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） ---------- */
  stop(){this.wn++;this.want=false;clearTimeout(this.tw);const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of QSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.cl=true;this.still=false;this.hv=1;b.X=1;for(const v of[...this.V])v.stop(.03);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* ---------- 静：跟 stop 一样快，但是小声的要等 wake() 或 1.2 秒后才准出声；大事照样放行 ---------- */
  hush(){this.wn++;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of QSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.5);this._wake(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
    const f=()=>{if(this.wk!==id||!this.on||this.hid)return bye();let c=this.c;const p=performance.now(),mv=c.currentTime!==T,run=c.state==='running';if(run&&mv){z=0;bye();if(this.want&&!this.as&&!this.qt)this.amb(true)}
      else if(!run){z=0;if(c.state!=='closed')up(c)}else if(p-P>40&&++z>2){z=0;sk++;c.suspend().then(()=>up(c)).catch(()=>{})}
      if(!(run&&mv)&&(c.state==='closed'||p-t0>480&&(!run||sk))){if(!c1){c1=this._ctx();if(c1)up(c1)}else if(c1.state==='running'&&c1.currentTime>0){this._new(c1);c1=null;c=this.c;if(this.want)this.amb(true)}else up(c1)}
      T=this.c.currentTime;P=p;if(p-t0<(c1?3000:1100))setTimeout(f,c1?50:100);else bye()};f()}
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
        for(let i=0;i<n;i+=H){if(i&&(i&16383)===0)yield;D*=kd;E*=k2;K*=kr;const e1=a*(D+E)*(1-K)*(1-K)*(1+bd*cos(bf*(i+H)/SR+q0))+1e-8,r=pow(e1/e,1/H);if(!i||i<cn){const t=i/SR,w=6.28318*f*(1+gl*exp(-t/gt)+jt*rn()*exp(-t/ct))/SR;c=cos(w);s=sin(w)}const u=c*r,v=s*r,J=i0+min(i+H,n);e=e1;for(let j=i0+i;j<J;j++){const m=u*x-v*y;y=v*x+u*y;x=m;A[j]+=x*g0;B[j]+=x*cq+y*sq}}
        if((z+=n)>4e4){z=0;yield}}},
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
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 往前看三毫秒的限幅：太高的尖提早慢慢压下来，不会破，也不会糊 */
    lim=function*(d,th,rel=.07){const H=32,n=d[0].length,m=Math.ceil(n/H),P=new Float32Array(m+4),la=max(1,round(.003*SR/H));for(let b=0;b<m;b++){let p=0;for(const c of d)for(let i=b*H,e=min(n,i+H);i<e;i++){const v=c[i]<0?-c[i]:c[i];if(v>p)p=v}P[b]=p>th?th/p:1;if((b&255)===255)yield}
      const g=new Float32Array(m+1),q=1-exp(-H/SR/rel);let y=1;for(let b=0;b<m;b++){let t=1;for(let j=0;j<=la;j++){const v=P[b+j];if(b+j<m&&v<t)t=v}y=t<y?t:y+(t-y)*q;g[b]=y}g[m]=y;yield;for(let b=m-1;b>=0;b--)for(let j=1;j<la&&b-j>=0;j++){const v=g[b]+(1-g[b])*j/la;if(g[b-j]>v)g[b-j]=v}yield;
      for(const c of d)for(let b=0;b<m;b++){const a=g[b],z=(g[b+1]-a)/H;for(let i=b*H,e=min(n,i+H),j=0;i<e;i++,j++)c[i]*=a+z*j;if((b&255)===255)yield}return d},
    /* 并排的几个版本各自收尾 */
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
    /* 并排的几个版本弄成听起来一样大声（看前 .2 秒的力气；高音耳朵比较灵，压一点） */
    eq=function*(d,[N,L],w=.2){const E=[];for(let s=0;s<N;s++){let e=1e-9,y=0;const a=round(s*L*SR),n=min(w,L)*SR|0,q=1-exp(-6.28*1500/SR);for(const c of d)for(let i=0;i<n;i++){const x=c[a+i];y+=(x-y)*q;const h=x+(x-y)*.7;e+=h*h}E.push(sqrt(e));if(s%4===3)yield}const m=min(...E);for(let s=0;s<N;s++){const g=m/E[s],a=round(s*L*SR),b=min(d[0].length,round((s+1)*L*SR));for(const c of d)for(let i=a;i<b;i++)c[i]*=g;if(s%6===5)yield}return d},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=QSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){yield*f(d,s*L+.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 把算好的一小段 s（m0 开始，长 m）贴进去：r 快慢 */
    mix=(d,t,s,m0,m,r,g,p=0)=>{const i0=t*SR|0,n=min(d[0].length-i0,(m-2)/r|0),A=d[0],B=d[1],gl=g*min(1,1-p),gr=g*min(1,1+p);for(let i=0;i<n;i++){const x=i*r,j=x|0,f=x-j,y=s[m0+j]*(1-f)+s[m0+j+1]*f;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
    /* 一个人的嗓子：气把两片声带吹开又吸回来（每片上下两块肉），再经过喉咙到嘴，一节一节的共振。T 几秒；f 音高 [[第几秒, 几赫]…]，v 嘴巴 [[第几秒, 第一个共振, 第二个共振]…]，a 大小；m 喉咙多短，Q 两片差多少（越小越粗），ps 多用力，a0 漏多少气，nz 气声，tl 高音从几赫开始少，hi 多亮 */
    man=function*(T,c){const n=T*SR|0,H=SR/1000|0,y=new Float32Array(n),w1=roam(7),w2=roam(24),w3=roam(2),w4=roam(11),F=seg(c.f),V1=seg(c.v),V2=seg(c.v.map(q=>[q[0],q[2]])),A=seg(c.a),m=c.m,ps=c.ps,Q=c.Q,m1=.125,m2=.025,l=1.4,Q1=Q/m1,Q2=Q/m2,P=.008*ps,s=sqrt(ps);let x1=.01,x2=0,x3=0,x4=0,v1=0,v2=0,v3=0,v4=0,fm=1e-9;
      for(let b=0;b<n;b+=H){const t=b/SR,f=F(t)*(1+.02*w1()+.012*w2()+.006*sin(33*t+m*9)),a0=c.a0+(A(t)<.3?.05:0),d0=8*f/SR,st=max(2,Math.ceil(d0/.024)),h=d0/st*.88;
        for(let i=b,e=min(n,b+H);i<e;i++){let w=0;for(let o=0;o<st;o++){const a1=a0+l*(x1+x3),a2=a0+l*(x2+x4),z=a0/2,am=max(0,min(z+l*x1,z+l*x2)+min(z+l*x3,z+l*x4)),r=am/a1,q=a1>0?.35*P*(1-r*r):0,d=.025*(x1-x2),g=.025*(x3-x4);
            v1+=(q-.02*v1-.08*x1-(a1<0?.0857*a1:0)-d)/m1*h;v2+=(-.02*v2-.008*x2-(a2<0?.00857*a2:0)+d)/m2*h;v3+=(q-.02*v3-Q*(.08*x3+(a1<0?.0857*a1:0)+g))*Q1*h;v4+=(-.02*v4-Q*(.008*x4+(a2<0?.00857*a2:0)-g))*Q2*h;x1+=v1*h;x2+=v2*h;x3+=v3*h;x4+=v4*h;w+=s*am}
          y[i]=w/=st;if(w>fm)fm=w}if(b/H%14===13)yield}
      let gm=1e-9,q=0;for(let i=0;i<n;i++){const g=abs(y[i]-q);q=y[i];if(g>gm)gm=g}yield;
      const X=[0,0,2620*m,3560*m,4550*m,5700*m].filter(f=>f<SR*.44),N=X.length,R=X.map(()=>[0,0,0,0,0]),W=[95,130,200,290,400,580],tl=1-exp(-6.28318*c.tl/SR),hp=1-exp(-6.28318*110/SR),bq=1-exp(-6.28318*1100*m/SR);let n1=0,am=0,z=0,lo=0,bl=0;q=0;
      for(let b=0;b<n;b+=H){const t=b/SR,da=(A(t)*(1+.1*w4())-am)/H;X[0]=V1(t)*m*(1+.04*w3());X[1]=V2(t)*m;for(let j=0;j<N;j++){const k=R[j],r=exp(-3.14159*W[j]*1.2/SR);k[2]=-r*r;k[1]=2*r*cos(6.28318*X[j]/SR);k[0]=1-k[1]-k[2]}
        for(let i=b,e=min(n,b+H);i<e;i++){const u=y[i];n1+=(rn()-n1)*.62;am+=da;let v=((u-q)/gm+c.nz*n1*(.1+pow(u/fm,1.2))*.55)*am;q=u;for(let j=0;j<N;j++){const k=R[j],o=k[0]*v+k[1]*k[3]+k[2]*k[4];k[4]=k[3];k[3]=o;v=o}bl+=(v-bl)*bq;v+=c.hi*(v-bl);z+=(v-z)*tl;lo+=(z-lo)*hp;y[i]=z-lo}if(b/H%30===29)yield}
      let M=1e-9;for(let i=0;i<n;i++)M=max(M,abs(y[i]));for(let i=0;i<n;i++)y[i]*=min(1,(n-i)/(.02*SR))/M;return y},
    /* 把一个人放进人群里：t 几秒、r 快慢、g 多大、p 左右、f 远近（远的闷）；wr 就绕回开头，做一直转的 */
    put=(d,x,t,r,g,p,f,wr)=>{const N=d[0].length,i0=t*SR|0,n=x.length/r|0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let y=0;for(let i=0;i<n;i++){let j=i0+i;if(j>=N){if(!wr)break;j%=N}const a=i*r,h=a|0,z=x[h]+((x[h+1]||0)-x[h])*(a-h);y+=(z-y)*f;A[j]+=y*gl;B[j]+=y*gr}},
    /* 铜管：嘴唇抖出来的尖齿，越用力高音越多；m 个人一起吹，起头不会整整齐齐；加进 d 里 */
    brass=function*(d,t1,T,f,m,br,g,pn){for(let v=0;v<m;v++){const F=flt(),H=flt(),P=flt(),t0=t1+v*U(.003,.01),w=wob(12,17,2),w2=wob(2,7,4),df=1+U(-.004,.004),p=pn+(m>1?(v/(m-1)-.5)*.5:0),n=min(d[0].length-(t0*SR|0),T*SR|0),i0=t0*SR|0;let ph=U(0,1),e=0,st=0;H.set(1050,1.1);
        for(let i=0;i<n;i++){if((i&2047)===2047)yield;if((i&31)===0){const t=i/SR,x=i/n;e=min(1,t/.04)*(.72+.34*exp(-t/.16)+.1*min(1,t/1.2))*min(1,(T-t)/.7);const c=f*(1.6+br*pow(e,1.6)*(1+.6*exp(-t/.09)));F.set(min(c,SR*.4),.7);P.set(min(c*1.6,SR*.42),.6);st=f*df*(1-.045*exp(-t/.022)+.0035*w(x)*min(1,t/.6)+.002*w2(x))/SR}
          ph+=st;if(ph>=1)ph-=1;let y=2*ph-1;if(ph<st){const a=ph/st;y-=a+a-a*a-1}else if(ph>1-st){const a=(ph-1)/st;y-=a*a+a+a+1}y=P.lp(F.lp(y+rn()*.05));y=(y+H.bp(y)*.9)*e*g;d[0][i0+i]+=y*min(1,1-p);d[1][i0+i]+=y*min(1,1+p)}yield}},
    /* 慢慢乱走，不会重复的抖：f 几赫以下 */
    roam=f=>{let a=0,b=0;const q=1-exp(-6.28318*f/1000),g=1.44/sqrt(q);return()=>{a+=(rn()-a)*q;b+=(a-b)*q;return b*g}},
    /* 石头大殿：声音在八条长短不同的路上来回撞，高音先被吃掉。rt 几秒散完，dm 高音吃掉多少 */
    hall=function*(s,sec,rt,dm=.24){const n=sec*SR|0,o=buf(sec,2),X=[1103,1361,1699,2039,2503,3001,3571,4177].map(v=>v*SR/32000|0),B=X.map(v=>new Float32Array(v)),p=new Int32Array(8),z=new Float32Array(8),w=new Float32Array(8),g=X.map(v=>pow(10,-3*v/SR/rt)),A=[[113,.6],[241,.6],[373,.58],[557,.56]].map(([v,q])=>({b:new Float32Array(v*SR/32000|0),i:0,q})),[L,Q]=o,m=s.length;
      for(let i=0;i<n;i++){let x=i<m?s[i]:0;for(let k=0;k<4;k++){const a=A[k],b=a.b,v=b[a.i],y=v-a.q*x;b[a.i]=x+a.q*y;if(++a.i>=b.length)a.i=0;x=y}let S=0;for(let k=0;k<8;k++){z[k]+=(B[k][p[k]]-z[k])*(1-dm);S+=w[k]=z[k]*g[k]}S*=.25;x*=.35;for(let k=0;k<8;k++){B[k][p[k]]=w[k]-S+x;if(++p[k]>=X[k])p[k]=0}
        L[i]=w[0]-w[2]+w[4]-w[6];Q[i]=w[1]-w[3]+w[5]-w[7];if((i&511)===511)yield}return o},
    /* 把 s 加进 d：从第 t 秒开始，左右各多大 */
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>1?s[h]:s[0]||s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,lim,end,cut,eq,ev,thud,mix,seg,man,put,brass,roam,hall,add}}
  /* 一面大铜锣的共振。低的一个一个写，往上密密一片；越高的越晚才涌出来（力气从低的一层一层传上去），也越快散掉。F 大小，B 涌得多慢，L 散得多慢，n 上面几个，br 多亮 */
  static gong(k,F,{B=1,L=1,n=300,br=1,lo=1,top=12500}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*12/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[41,.2],[62,.35],[88,.5],[107,.65],[131,.85],[162,1],[183,.7],[203,.95],[235,.75],[262,1],[285,.65],[303,.95],[338,.75],[371,.8],[404,.7],[446,.8],[489,.65],[531,.7]])add(f*F,a*lo);
    for(let i=0;i<26;i++)add((235+(i+U(0,1))*14.5)*F,.2*(lo+br));  // 中间补密，跟上面那一片接得起来
    for(let i=0;i<n;i++){const f=560*pow(top/560,(i+U(0,1))/n)*F,o=Math.log2(f/3400)/.95;add(f,br*.5*(1-.3*Math.exp((560-f/F)/300))*(1+.5*Math.exp(-o*o))/(1+pow(f/12000,2)))}return M}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 战鼓：牛皮、木头鼓腔、包着布的大槌。D=[第几秒, 几赫, 敲在哪里, 多大, 几秒散完, 槌多硬, 左右]；大殿的回音半秒就干净，快鼓才不会糊 */
  static*gu(k,sec,D,{b=1.7,nw=.5,pi=.5,sb=.5,f0=44,sk=1.7,cha=0,wet=.3,q=3}={}){const d=k.buf(sec,2),n=d[0].length,U=k.U;for(const[t,f,x,g,T,hd,p=0]of D){yield*k.skin(d,t,f,x,g,T,hd,{p,b});yield}
    k.nw(d,0,.0011,nw);k.burst(d,0,.018,2300,1300,.7,pi,{a:.0002});k.burst(d,0,.05,1100,620,.7,pi*.9,{a:.0005});k.burst(d,0,.3,420,170,.45,sk,{a:.001});if(sb)yield*k.sub(d,0,.6,f0,f0*1.4,.03,2.2,.125,.002,sb);
    if(cha){for(let i=0;i<44;i++){k.mode(d,.001,1900*Math.pow(5.5,U(0,1)),cha*U(.04,.12),U(.1,.24),{a:U(.0004,.004),p:U(-.6,.6),c:i&1});if(i%8===7)yield}k.burst(d,.001,.13,5600,3900,.6,cha*.55,{a:.001})}yield;
    const m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,sec,.75,.5),0,wet);return yield*QSnd.fin(k,d,.3,q,.55)}
  /* 一股风：B=[从几赫, 到几赫, 多窄, 多大]，越来越近，第 h 秒碰到就断；fl 抖多少（布、手掌）；cu 断得多快；左右两边不一样才宽 */
  static*feng(k,d,h,pw,B,fl=0,t0=0,cu=18){const SR=k.SR,n=h*SR|0,i0=t0*SR|0,w=k.wob(3,8,4);for(const[f0,f1,q,g]of B){const cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q));for(const c of d){const F=k.flt();let e=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x*x),q);e=g*cm*Math.pow(x,pw)*Math.min(1,(1-x)*cu)*(1+fl*w(x))}c[i0+i]+=F.bp(k.rn())*e}yield}}}
  /* 一片金甲：薄薄弯弯的，共振又多又密，不成倍数；碰在哪里，响的就不一样。f 最低那个音，T 几秒散完，h 多硬 */
  static pian(k,f,n=12){const U=k.U,Y=k.SR*.43;return Array.from({length:n},(_,i)=>[f*(1+.33*(i+U(-.35,.35))),U(.5,1)/Math.pow(1+i*.5,.35)]).filter(m=>m[0]<Y)}
  static jia(k,d,t,M,g,T,p=0,h=1){if(!M.length)M=QSnd.pian(k,M);const U=k.U;k.nw(d,t,.00005/h,g*1.3,{p});k.burst(d,t,.006,U(4500,7500)*h,3200*h,.6,g*1.6,{a:.00005,p});for(const[f,a]of M)k.mode(d,t,f,g*a*U(.1,1)*.42,T*.5*Math.pow(M[0][0]/f,.45)*U(.7,1.2),{a:.0001,p,c:U(0,1)<.5})}
  /* 刀刃贴着刀刃刮过去：一路细细密密地跳（一秒一千到三千下），把两片刀都刮响。L=[[几赫, 多大, 多窄]…]，up 刮到刀尖高几成，e(x) 力气 */
  static*gua(k,d,t0,T,L,g,up,e){const SR=k.SR,n=T*SR|0,i0=t0*SR|0;for(const c of d){const F=L.map(k.flt);let z=0,q=0,am=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;L.forEach(([f,,Q],j)=>F[j].set(f*(1+(up-1)*x),Q));am=g*e(x);if((i&511)===480)yield}
      if(--z<=0){z=SR/(1100+1900*i/n)*(.35-Math.log(.5005+.4995*k.rn()));q=(.35+Math.abs(k.rn()))*(k.rn()<0?-1:1)*7}const r=k.rn()*.3+q;q*=.35;let v=0;for(let j=0;j<L.length;j++)v+=F[j].bp(r)*L[j][1];c[i0+i]+=v*am}yield}}
  /* 铁皮被捏皱：一块一块折过去，每折一下「啪」一声；少数几下很重，大多很轻。t(x) 第几秒，a(x) 多大，f(x) 那一块多高 */
  static*zhou(k,d,n,t,a,f,T,h,N=10){const U=k.U;for(let i=0;i<n;i++){const x=(i+U(0,1))/n;QSnd.jia(k,d,t(x),QSnd.pian(k,f(x)*U(.75,1.3),N),a(x)*(.12+Math.pow(U(0,1),2.4)),T*U(.6,1.4),U(-.5,.5),h);if(i%3===2)yield}}
  /* 一块碎片掉在大理石上，弹 n 下，一下比一下快、轻；每一下都是边边角角连着碰两三次，不会像铃声 */
  static*diao(k,d,t,f,g,T,p,n,dt,N=12){const U=k.U,e=d[0].length/k.SR-.05,M=QSnd.pian(k,f,N);for(let i=0;i<n&&t<e;i++){let u=t;for(let j=U(2,5)|0;j--;){QSnd.jia(k,d,u,M,g*(u===t?1:U(.25,.8)),T,p);u+=U(.003,.013)}k.burst(d,t,.014,U(900,1700),700,.8,g*.8,{a:.0003,p});t+=dt;dt*=U(.5,.72);g*=U(.42,.62);yield}}
  /* 撞下去的那一刻：几道冲击波、几十公斤的重量、最低的一层 */
  static*zhuang(k,d,t,g,r,T,lo){const U=k.U;for(const[u,w,a]of[[0,.0009,1.7],[.0013,.0004,1.3],[.0037,.0012,1.1],[.0076,.0014,.8]])k.nw(d,t+u,w,a*g,{p:U(-.15,.15)});k.thud(d,t,1.6*g,r,T);k.burst(d,t,.13,640,240,.6,1.1*g,{a:.0008});yield;if(lo)yield*k.sub(d,t,.7,40*r+6,64,.04,2,.14,.0015,lo*g)}
  /* 小铜钟：嗡音、本音、三度、五度、上面一串不成倍数的；铸出来的钟没有正圆的，每个音都是差一点点的一对，会慢慢地颤 */
  static*ling(k,f,D){const d=k.buf(D,2),U=k.U;for(const[t,g]of[[0,1],[.0024,.45]]){k.nw(d,t,.00005,g*1.5);k.burst(d,t,.006,Math.min(9500,f*7),Math.min(6000,f*4),.7,g*1.2,{a:.00005});let i=0;for(const[x,a,T]of[[.5,.24,1],[1,.8,.75],[1.183,.5,.5],[1.506,.3,.36],[2,1,.5],[2.514,.36,.3],[2.662,.34,.27],[3.011,.7,.3],[4.166,.5,.2],[5.433,.38,.14],[6.796,.28,.1],[8.215,.2,.07]]){const F=f*x*U(.994,1.006);if(F>k.SR*.42)continue;k.mode(d,t,F,a*g*.4,T*D*.9,{a:.0003,p:U(-.4,.4),c:i&1});k.mode(d,t,F*(1+U(.0016,.0045)),a*g*U(.18,.32),T*D*U(.6,.9),{a:.0003,p:U(-.4,.4),c:++i&1});yield}}return yield*k.end(d,.25,1.1)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*QSnd.fin(k,d,fd,q,th)}
  /* 旁边的人：每个人的嗓子、高矮、快慢都不一样。w 女的，up 高几成；f 音高几倍 [[第几秒, 几倍]…] */
  static ren(k,w,up,f,v,a,T,o){const U=k.U,s=(w?U(250,330):U(140,200))*up;return k.man(T,Object.assign({f:f.map(([t,x])=>[t,s*x]),v,a,m:w?U(1.12,1.2):U(.92,1.04),Q:U(.86,1),ps:U(2,2.7),a0:U(.045,.07),nz:U(.2,.4),tl:U(5000,8500),hi:U(1.2,2.5)},o))}
  /* 「哦——」：嘴巴一下子张开、往上扬，再慢慢放下来。十个嗓子叠成七十个人；up 高几成，越激动嘴也张得越开 */
  static*o(k,up){const U=k.U,V=[],d=k.buf(1.3,2),m=Math.pow(up/1.25,.65);for(let i=0;i<10;i++){const T=U(.85,1.05),h=U(1.35,1.75),y=U(.1,.18);V.push(yield*QSnd.ren(k,i%3===1,up,[[0,.8],[.05,1],[y+.08,h],[.45,h*.95],[.75,h*.8],[T,.65]],[[0,380,720],[.05,460,800],[y+.03,U(620,740)*m,U(1020,1160)*m],[.5,U(600,700)*m,U(980,1100)*m],[T,430,780]],[[0,0],[.03,.6],[y+.03,1],[.45,.9],[T-.22,.5],[T,0]],T));yield}
    for(let i=0;i<70;i++){const nr=i<10;k.put(d,V[i%10],nr?U(0,.07):U(.02,.3),nr?U(.95,1.06):U(.82,1.22),nr?U(.5,.8):U(.2,.5),U(-.9,.9),nr?.9:U(.4,.8));if(i%5===4)yield}return yield*QSnd.dian(k,d,.4,.8,.3,1.2,.8)}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round}=Math;return{
    /* ---------- 三下鼓：一面、一面更大的、两面一起再加一声闷住的铙钹 ---------- */
    *d0(k){return yield*QSnd.gu(k,1,[[0,66,.2,1,1,700]],{sb:.34,f0:50,wet:.26,q:2.6})},
    *d1(k){return yield*QSnd.gu(k,1.05,[[0,60,.17,1,1.05,760],[.004,83,.3,.45,.8,820,.3]],{sb:.46,f0:46,nw:.7,pi:.6,wet:.28,q:3})},
    *d2(k){return yield*QSnd.gu(k,1.3,[[0,54,.14,1,1.15,840],[.003,72,.22,.85,1,900,-.35],[.007,91,.3,.6,.8,900,.35]],{sb:.66,f0:42,nw:1,pi:.85,cha:1.2,wet:.34,q:3.6})},
    /* 加倍、三倍才有：再低一层的大鼓，手机放不出最低的，所以也有它的泛音 */
    *dl(k){const d=k.buf(.8);yield*k.skin(d,0,41,.12,1,.5,300,{b:.3});yield*k.sub(d,0,.6,38,34,.03,2.6,.12,.003,.8);k.ms(d,0,1,.01,.6,[[82,1,.4],[123,.9,.34],[164,.6,.28],[205,.42,.22]],{gl:.2,gt:.03,a:.003});return yield*k.end(d,.25,1.8)},
    /* 紧张：软槌在大鼓上一直滚，旁边有人拿木头慢慢磨大锣的边 */
    *tn(k){const d=k.buf(2.3,2),s=k.buf(1.2),U=k.U,L=.3*k.SR|0;for(let i=0;i<4;i++){yield*k.skin(s,i*.3,[58,61,57,60][i],[.3,.42,.36,.5][i],1,.27,[260,300,240,280][i],{b:.7});yield}let t=.01,i=0;while(t<2.1){k.mix(d,t,s[0],(i%4)*L,L,U(.94,1.05),U(.6,1)*(i&1?.86:1),U(-.3,.3));t+=U(.056,.066);if(++i%6===5)yield}
      yield*k.lvl(d,0,d[0].length,0,.8);yield*k.stick(d,0,2.2,x=>54+9*x,x=>.42*min(1,x*5)*min(1,(1-x)*9),[[109,16,1],[164,18,.9],[247,20,.8],[372,18,.55],[561,16,.35],[843,14,.18]],{up:1.06,j:.05});return yield*k.end(d,.3,1.3)},
    /* ---------- 手冲出去：石头握紧，剪刀两片刀刃「唰」，布一大片风 ---------- */
    *o0(k){const d=k.buf(.34,2),U=k.U;for(let i=0;i<4;i++)QSnd.jia(k,d,.003+.011*i,U(620,980),.16-.02*i,.035,U(-.3,.3),.6);k.thud(d,.05,.12,1.3,.05);yield;yield*QSnd.feng(k,d,.2,1.8,[[150,430,.8,1],[430,950,.9,.42],[1300,2100,1,.1]]);return yield*k.end(d,.05,1.2)},
    *o1(k){const d=k.buf(.5,2);yield*QSnd.feng(k,d,.2,1.3,[[2300,5000,1,.8],[5200,9200,1.2,.6],[380,760,.8,.3],[1480,1560,26,.7],[2390,2520,30,.75],[3760,3960,32,.7],[5290,5570,34,.5],[7150,7500,34,.35]]);k.ms(d,.195,1,.004,.09,[[1555,1,.2],[2515,1,.18],[3950,.8,.14],[5560,.6,.1],[7490,.4,.08]],{a:.0006});return yield*k.end(d,.1,1.2)},
    *o2(k){const d=k.buf(.34,2),U=k.U;yield*QSnd.feng(k,d,.2,1.5,[[220,620,.55,1],[820,1900,.6,.6],[2600,4600,.7,.3]],.45);for(let i=0;i<5;i++)QSnd.jia(k,d,.012+.02*i,U(1500,2700),.09+.02*i,.045,-.5+.25*i,.8);return yield*k.end(d,.05,1.2)},
    /* ---------- 石头砸剪刀：一拳砸下去，手指的甲片挤在一起、砸弯，几片崩飞，落在大理石上 ---------- */
    *rk(k){const U=k.U,d=k.buf(1.65,2),e=k.buf(.9,2);yield*QSnd.zhuang(k,e,0,1,.88,.26,.55);for(const[f,a,T]of[[187,.8,.19],[271,.9,.19],[398,1,.17],[563,1,.15],[802,.85,.12],[1130,.66,.1],[1610,.45,.07]])k.mode(e,0,f*U(.985,1.015),a*.85,T,{gl:.05,gt:.012,a:.0004,p:U(-.2,.2)});yield;
      k.burst(e,0,.03,3600,1700,.55,1.5,{a:.0001});k.burst(e,.004,.14,1700,700,.55,1.3,{a:.001});for(const[t,f,g]of[[0,232,1.6],[.0035,318,1.3],[.0098,415,1]]){QSnd.jia(k,e,t,QSnd.pian(k,f,24),g,.5,U(-.25,.25),.7);yield}yield*QSnd.zhou(k,e,26,x=>.001+.14*x*x,x=>1.5*(1-.7*x),x=>900-300*x,.12,.75,11);
      yield*k.lvl(e,0,e[0].length,.2*k.SR|0,1,3.6);yield*k.add(d,e,0,1);
      for(const[t,f,g,p,n]of[[.2,1500,.3,-.6,3],[.27,980,.36,.5,3],[.35,1900,.24,.75,3],[.43,1250,.26,-.3,3],[.52,2300,.17,-.8,3],[.63,1600,.17,.25,2],[.78,2100,.11,.6,2],[.95,1400,.09,-.5,2]]){yield*QSnd.diao(k,d,t,f,g,U(.09,.16),p,n,U(.07,.12));yield}return yield*QSnd.dian(k,d,.34,.85,.4,2.2)},
    /* ---------- 剪刀剪布：两片长刀贴着刮过去「唰——」，.15 秒刀口咬在一起「锵」，火星噼噼啪啪，刀还在响 ---------- */
    *ct(k){const U=k.U,d=k.buf(1.5,2),h=.15,e=k.buf(1,2),A=[[742,.5,.42],[1190,.75,.5],[1845,.95,.52],[2630,1,.48],[3565,.95,.42],[4620,.8,.35],[5810,.6,.28],[7130,.42,.21],[8560,.28,.16],[10100,.18,.12]],B=A.map(([f,a,T])=>[f*U(1.014,1.055),a*U(.6,1),T*U(.75,1.05)]);
      yield*QSnd.gua(k,d,0,h,[...A.slice(1,9),...B.slice(2,8)].map(([f,a])=>[f,a,15]),.36,1.12,x=>pow(x,.8)*min(1,(1-x)*9));yield*QSnd.feng(k,d,h,.8,[[2600,6400,.8,.34],[420,900,.8,.2]]);
      yield*QSnd.zhuang(k,e,0,.62,1.05,.13,.2);for(const[t,g]of[[0,1],[.0031,.8],[.0092,.62],[.0205,.3]]){k.nw(e,t,.00005,1.7*g,{p:U(-.25,.25)});k.burst(e,t,.008,7800,4800,.6,1.5*g,{a:.00005});k.burst(e,t,.03,3300,1700,.55,1.3*g,{a:.0001});let i=0;for(const[f,a,T]of A.concat(B)){k.mode(e,t,f*U(.997,1.003),a*g*U(.55,1)*.36,T,{a:.00015,p:U(-.45,.45),c:i++&1});if(i%7===0)yield}yield}
      QSnd.jia(k,e,.001,QSnd.pian(k,310,18),1.1,.26,0,.7);yield;QSnd.jia(k,e,.0065,QSnd.pian(k,420,16),.8,.2,.3,.7);yield;yield*k.lvl(e,0,e[0].length,.12*k.SR|0,1,2.4);yield*k.add(d,e,h,1);
      /* 火星：先密后疏，越飞越散 */
      for(let j=0;j<90;j++){const x=(j+U(0,1))/90,t=h+.006+.55*pow(x,1.8),a=.3*pow(1-x,1.3)*U(.2,1),p=U(-1,1)*min(.95,.2+x),f=U(3200,9500);k.nw(d,t,.00004,a*.7,{p});k.burst(d,t,U(.0015,.006),f,f*.75,1,a,{a:.00005,p});if(j%12===11)yield}
      for(const[t,f,g,p,n]of[[.4,1500,.13,.6,3],[.54,2100,.1,-.6,3],[.72,1300,.08,.2,2]])yield*QSnd.diao(k,d,t,f,g,.13,p,n,.08);yield;return yield*QSnd.dian(k,d,.3,.8,.35,1.6)},
    /* ---------- 布包石头：一大掌闷闷盖下来；五根手指收紧，铁皮一块一块被捏扁，吱嘎乱响；.24 秒整个瘪下去、爆开 ---------- */
    *cr(k){const U=k.U,d=k.buf(1.75,2),h=.24,e=k.buf(.95,2),SR=k.SR;k.thud(d,0,.62,.66,.16);k.burst(d,0,.1,460,200,.6,.62,{k:'l',a:.002});k.burst(d,.001,.05,1100,500,.7,.3,{a:.002});k.nw(d,0,.002,.4);yield;
      yield*QSnd.zhou(k,d,34,x=>.075+(h-.082)*pow(x,.75),x=>.35+1.1*x,x=>330+420*x,.09,.55);
      yield*k.stick(d,.095,h-.098,x=>46+150*x*x,x=>.95*pow(x,.8)*min(1,x*9),[[436,9,1],[742,12,1],[1210,14,.95],[1890,16,.75],[2960,16,.5]],{up:1.42,j:.3});yield*k.stick(d,.13,h-.133,x=>70+190*x,x=>.5*x,[[980,12,1],[1620,14,.8],[2540,14,.5]],{up:1.3,j:.35,p:.4});
      yield*QSnd.zhuang(k,e,0,.9,1.05,.24,.45);k.burst(e,0,.26,1150,480,.5,2.1,{a:.0004});k.burst(e,0,.045,2600,1300,.6,1.5,{a:.0002});yield;for(const[t,f,g]of[[0,205,1.5],[.004,262,1.2],[.011,338,1]]){QSnd.jia(k,e,t,QSnd.pian(k,f,26),g,.42,U(-.2,.2),.45);yield}
      yield*QSnd.zhou(k,e,46,x=>.002+.34*pow(x,1.5),x=>1.7*pow(1-x,1.2),x=>620-260*x,.13,.5,12);
      {const A=k.flt(),B=k.flt();A.set(4800,.7);B.set(4800,.7);for(let i=0;i<e[0].length;i++){e[0][i]=A.lp(e[0][i]);e[1][i]=B.lp(e[1][i])}}yield;  // 都还包在手掌里，太高的出不来
      yield*k.lvl(e,0,e[0].length,.2*SR|0,1,3.6);yield*k.add(d,e,h,1);
      for(const[t,f,g,p,n]of[[.42,900,.24,-.3,3],[.5,1300,.22,.35,3],[.6,760,.26,.1,3],[.71,1700,.15,-.6,3],[.83,1100,.14,.6,2],[.98,1500,.09,-.15,2]]){yield*QSnd.diao(k,d,t,f,g,U(.12,.2),p,n,U(.07,.11));yield}return yield*QSnd.dian(k,d,.34,.85,.4,2.2)},
    /* ---------- 平手：拳对拳，铁砧那样的「当」 ---------- */
    *t0(k){const U=k.U,d=k.buf(1.7,2);yield*QSnd.zhuang(k,d,0,.55,.95,.1,.45);k.burst(d,0,.12,520,260,.5,1.6,{a:.0006});k.nw(d,0,.00006,2.2);k.burst(d,0,.009,6200,3600,.6,1.8,{a:.00005});k.burst(d,0,.04,2400,1300,.6,1,{a:.0002});yield;let i=0;for(const[f,a,T]of[[668,.5,.3],[689,.4,.28],[903,.6,.42],[1106,.9,.6],[1139,.6,.54],[1622,.85,.56],[1668,.5,.5],[2243,.9,.52],[2311,.55,.46],[2968,.75,.42],[3067,.45,.38],[3790,.65,.34],[4710,.55,.27],[4873,.35,.24],[5830,.42,.2],[7120,.3,.15],[8610,.2,.11]]){k.mode(d,0,f*U(.99,1.01),a*.5,T,{a:.0002,p:U(-.35,.35),c:i++&1});if(i%4===3)yield}for(const[t,f,g]of[[0,238,1.2],[.0029,331,1],[.0081,427,.7]]){QSnd.jia(k,d,t,QSnd.pian(k,f,24),g,.4,U(-.2,.2),.8);yield}
      for(let j=0;j<8;j++)QSnd.jia(k,d,.002+.05*U(0,1),U(900,2300),U(.15,.35),U(.05,.1),U(-.6,.6));yield;return yield*QSnd.dian(k,d,.36,.9,.45,2.8)},
    /* 剪对剪：四片刀刃交叉「锵」，咬住了还互相磨一下 */
    *t1(k){const U=k.U,d=k.buf(1.6,2);k.thud(d,0,.75,1.2,.09);for(const[t,g]of[[0,1],[.0058,.75],[.0142,.85],[.031,.45]]){k.nw(d,t,.00005,1.9*g,{p:U(-.3,.3)});k.burst(d,t,.007,8200,5200,.6,1.6*g,{a:.00005});k.burst(d,t,.028,3900,2300,.6,1.1*g,{a:.0001});let i=0;const r=U(.97,1.03);for(const[f,a,T]of[[905,.5,.3],[1433,.7,.5],[1441,.4,.46],[2218,.85,.62],[2233,.5,.6],[3105,.9,.56],[4188,.8,.46],[4214,.4,.44],[5420,.62,.36],[6890,.45,.27],[8620,.3,.2],[10400,.18,.14]])k.mode(d,t,f*r*U(.996,1.004),a*g*.36,T*U(.8,1.1),{a:.0002,p:U(-.55,.55),c:i++&1});yield}
      yield*k.stick(d,.035,.17,x=>210-60*x,x=>.55*(1-x)*min(1,x*8),[[2230,22,1],[3110,24,1],[4200,24,.9],[5430,22,.6]],{up:1.12,j:.3});for(const c of d){const F=k.flt(),i0=.03*k.SR|0,n=.2*k.SR|0;F.set(5200,.8);for(let i=0;i<n;i++){const x=i/n;c[i0+i]+=F.bp(k.rn())*.5*sin(3.1416*pow(x,.6))}}yield;
      for(let j=0;j<40;j++){const x=(j+U(0,1))/40,t=.004+.42*pow(x,1.8),a=.4*(1-x)*U(.2,1),p=U(-.9,.9),f=U(3500,9500);k.nw(d,t,.00004,a*.6,{p});k.burst(d,t,.004,f,f*.75,1.4,a,{a:.00005,p});if(j%12===11)yield}return yield*QSnd.dian(k,d,.3,.85,.45,2.4)},
    /* 掌对掌：两只大手掌一拍，中间那一包空气「砰」地挤出来 */
    *t2(k){const U=k.U,d=k.buf(1.35,2);yield*QSnd.zhuang(k,d,0,1,.9,.22,.55);for(const[t,g]of[[0,1],[.0021,.8],[.0049,.7],[.0092,.5],[.0135,.3]]){k.nw(d,t,.0002,1.6*g,{p:U(-.25,.25)});k.burst(d,t,.02,2400,1100,.45,1.9*g,{a:.0001,p:U(-.25,.25)})}yield;k.burst(d,0,.04,4300,2500,.5,1.5,{a:.0001});k.ms(d,0,1,.02,1,[[146,.8,.24],[213,1.2,.22],[296,1.4,.2],[421,1.3,.17],[607,1.1,.13],[868,.8,.1]],{gl:-.12,gt:.03,a:.0008});k.burst(d,.002,.24,820,300,.5,2,{a:.002});for(let j=0;j<10;j++)QSnd.jia(k,d,.004+.07*U(0,1),U(800,2000),U(.12,.3),U(.05,.1),U(-.7,.7),.8);yield;return yield*QSnd.dian(k,d,.45,.95,.4,3)},
    /* 气浪：一圈往外推开，越远越低 */
    *qi(k){const d=k.buf(1.1,2);for(const c of d){const F=k.flt(),G=k.flt(),w=k.wob(3,11,5),n=c.length;let e=0;for(let i=0;i<n;i++){if((i&31)===0){const t=i/k.SR;F.set(120+760*exp(-t/.16),.7);G.set(300+2600*exp(-t/.12),.8);e=min(1,t/.03)*exp(-t/.24)*(1+.4*w(i/n));if((i&4095)===4064)yield}const r=k.rn();c[i]=(F.bp(r)*1.6+G.bp(r)*.5)*e}}yield*k.sub(d,0,.6,36,40,.07,1.8,.16,.012,.35);return yield*k.end(d,.3,1.5)},
    /* 宝石：很薄很硬的一小块，「啪」地裂开，几粒碎屑，一口气就暗下去 */
    *gm(k){const U=k.U;return yield*k.ev('gm',1,.12,1.1,function*(d,t,s){const M=QSnd.pian(k,[2500,2900,2700][s],10);k.nw(d,t,.00004,1.6);k.burst(d,t,.02,6800,3900,.5,1.8,{a:.00005});for(const[u,g]of[[0,1],[.0025,.7],[.007,.5]])QSnd.jia(k,d,t+u,M,g*.8,.16,0,1.1);yield;for(let i=0;i<12;i++){const x=(i+U(0,1))/12,u=.012+.2*pow(x,1.4);QSnd.jia(k,d,t+u,QSnd.pian(k,U(3300,6200)*(1-.3*x),5),(1-.8*x)*U(.12,.5),.06,0,1.1);if(i%4===3)yield}k.burst(d,t+.015,.16,1500,420,.6,.35,{a:.015})})},
    /* ---------- 整只手炸碎：最重的一下，前半秒像慢动作（每一块都又低又长），一秒回到平常，几十块金和玉像雨一样落在大理石上 ---------- */
    *ko(k){const U=k.U,SR=k.SR,sec=3.7,d=k.buf(sec,2),e=k.buf(1.5,2),V=t=>t<.42?.42:min(1,.42+.58*(t-.42)/.5);yield*QSnd.zhuang(k,e,0,1.3,.62,.3,.9);k.nw(e,0,.0022,2);yield*k.sub(e,0,1.4,30,62,.075,2.4,.38,.002,1);
      for(const[t,f,x,g,p]of[[0,46,.14,1.1,0],[.004,58,.2,.8,-.4],[.009,77,.26,.6,.4]]){yield*k.skin(e,t,f,x,g,1.1,620,{p,b:1.7});yield}k.burst(e,0,.95,430,95,.5,3,{a:.001});yield;k.burst(e,0,.2,1500,500,.5,2,{a:.0004});k.burst(e,0,.05,4200,1700,.5,1.8,{a:.0001});yield;
      for(let i=0;i<34;i++){const x=(i+U(0,1))/34,t=.42*pow(x,1.5);QSnd.jia(k,e,t,U(520,2300)*V(t),(1-.6*x)*U(.35,1),U(.09,.2)/V(t),U(-.8,.8),.7);if(i%2)yield}yield*k.lvl(e,0,e[0].length,.3*SR|0,1,3.2);yield*k.add(d,e,0,1);
      /* 慢慢回到平常的快慢：风从低往上卷 */
      yield*QSnd.feng(k,d,1.05,1.3,[[90,420,.8,.32],[240,1500,.9,.15]],.3,.15,3);
      /* 先是一大片细碎的，后面大块的一块一块落在大理石上，弹两三下，每一块都听得出来 */
      const r=k.buf(sec,2);for(let i=0;i<48;i++){const x=(i+U(0,1))/48,t=.34+1.35*pow(x,1.2),v=V(t);yield*QSnd.diao(k,r,t,U(1300,3900)*v,.2*pow(1-x,.7)*U(.35,1)+.01,U(.05,.15)/v,U(-.95,.95),2,U(.05,.12)/v,7);yield}
      for(const[t,f,g,p,b]of[[.64,430,.6,-.5,1],[.85,1500,.5,.6],[.98,700,.58,.1,1],[1.14,1900,.46,-.8],[1.27,1100,.5,.4],[1.44,520,.56,-.25,1],[1.58,2300,.42,.85],[1.7,1350,.46,-.6],[1.88,820,.5,.2,1],[2.05,1750,.4,.55],[2.2,1150,.42,-.45],[2.41,640,.42,-.1,1],[2.6,1600,.32,.7],[2.82,980,.3,-.7],[3.04,1350,.22,.15]]){const v=V(t);if(b)k.thud(r,t,g*1.2,U(1.1,1.7)*v,.07,p);yield*QSnd.diao(k,r,t,f*v,g,(b?.3:.2)/v,p,3,U(.085,.12)/v,b?14:10);yield}yield*k.lvl(r,0,r[0].length,0,.72,1.5);yield*k.add(d,r,0,1);
      return yield*QSnd.dian(k,d,.42,1.15,.7,1.7)},
    /* 全场叫起来：有的「哇」、有的「啊」、有的「噢」，近的先、远的后，加一阵拍手 */
    *hou(k){const U=k.U,V=[],d=k.buf(3.3,2),W=[[[0,380,720],[.08,740,1180],[.5,880,1350],[1.2,780,1270],[2,600,1100]],[[0,640,1180],[.06,850,1320],[1,820,1320],[2,560,1060]],[[0,430,800],[.12,650,1050],[1,630,1020],[2,420,780]]];
      for(let i=0;i<10;i++){const T=U(1.3,1.9),h=U(1.35,1.75);V.push(yield*QSnd.ren(k,i%3===1,1.6,[[0,1],[.09,h],[.5,h*U(.95,1.12)],[T*.75,h*.92],[T,.75]],W[i%3],[[0,0],[.05,.8],[.2,1],[T*.6,.85],[T,0]],T,{ps:U(2.3,3)}));yield}
      for(let i=0;i<120;i++){const nr=i<12,lt=i>72;k.put(d,V[i%10],nr?U(0,.14):lt?U(.6,1.5):.04+.5*pow(U(0,1),1.2),U(.8,1.22),nr?U(.45,.75):lt?U(.2,.4):U(.2,.5),U(-.95,.95),nr?.9:U(.4,.8));if(i%4===3)yield}
      for(let i=0;i<300;i++){const x=U(0,1),f=U(900,2600);k.burst(d,.25+x*2.7,U(.008,.02),f,f*.8,1.2,U(.1,.34)*min(1,x*5)*(1-x*.6),{a:.0004,p:U(-.9,.9)});if(i%24===23)yield}return yield*QSnd.dian(k,d,.35,.9,1,1.2,.8)},
    *h0(k){return yield*QSnd.o(k,1.25)},*h1(k){return yield*QSnd.o(k,1.45)},*h2(k){return yield*QSnd.o(k,1.7)},
    /* ---------- 擂主：风卷上来、低鼓越滚越密，.56 秒一枚大金印砸在石头上 ---------- */
    *wz(k){const U=k.U,h=QSnd.HIT.win,d=k.buf(2.3,2),e=k.buf(1.3,2);yield*QSnd.feng(k,d,h,1.7,[[110,520,.7,.3],[420,1700,.8,.17]],.2);for(const[t,g]of[[.02,.024],[.13,.034],[.23,.048],[.315,.062],[.39,.08],[.45,.097],[.505,.115]]){yield*k.skin(d,t,58,.25,g*.62,.3,420,{p:U(-.25,.25),b:1.1});yield}
      yield*QSnd.zhuang(k,e,0,1.2,.78,.18,.85);for(const[t,f,x,g,p]of[[0,52,.14,1.1,0],[.003,69,.2,.8,-.35],[.007,90,.28,.6,.35]]){yield*k.skin(e,t,f,x,g,.95,780,{p,b:1.6});yield}k.burst(e,0,.03,3400,1500,.55,1.5,{a:.0001});for(const[f,a]of[[262,1],[377,.8],[540,.6]])for(const[x,q,T]of[[1,.8,1],[1.036,.6,.8],[1.593,.75,.8],[2.136,.7,.62],[2.653,.55,.45],[3.598,.4,.32],[5.13,.3,.2]])k.mode(e,0,f*x*U(.985,1.015),a*q*.36,.5*T,{gl:.02,gt:.02,a:.0005,p:U(-.4,.4)});yield;yield*k.lvl(e,0,e[0].length,.3*k.SR|0,1,2.2);yield*k.add(d,e,h,1);return yield*QSnd.dian(k,d,.36,1,.6,1.5)},
    /* 铜管：一个亮亮的大和弦，九个人 */
    *br(k){const d=k.buf(3.1,2);for(const[f,m,b,g,p]of[[146.83,2,14,.9,-.3],[220,2,12,.7,.3],[293.66,2,11,.7,-.1],[369.99,2,9,.55,.2],[440,1,8,.5,-.4]])yield*k.brass(d,0,3,f,m,b,g,p);return yield*k.end(d,.5,1.1)},
    /* ---------- 投降：二胡「呜～～」往下掉，最后抽一下。真的拉一根弦：弓毛黏住弦、滑掉、又黏住；弦分两段，弓的这边和那边，波在里面来回跑；再过琴筒 ---------- */
    *eh(k){const SR=k.SR,{abs}=Math,N=4095,d=k.buf(1.8),n=d[0].length,f=k.seg([[0,392],[.07,447],[.26,440],[.46,415],[.72,349],[.96,277],[1.08,262],[1.2,262],[1.24,311],[1.34,300],[1.66,196]]),a=k.seg([[0,0],[.04,.85],[.16,1],[.74,.85],[1.04,.5],[1.16,.05],[1.21,.6],[1.3,.7],[1.66,0]]),w=k.roam(9),A=new Float32Array(N+1),B=new Float32Array(N+1),Q=[[470,3,1],[900,3,1],[1500,4,.9],[2700,3.5,.7],[4200,3,.35]].map(([w,q,g])=>{const x=k.flt();x.set(w,q);return[x,g]}),
        rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z};let p=0,lp=0,vb=0,F=392,e=0,E=0;
      for(let i=0;i<n;i++){if(i%(SR/1000|0)===0){const t=i/SR;vb+=6.28318*(5.2+.8*t)/1000;F=f(t)*(1+(.004+.022*min(1,max(0,t-.12)/.4))*sin(vb)+.004*w());E=a(t);if((i&1023)<24)yield}
        e+=(E-e)*.002;const L=SR/F-2,br=-(lp=lp*.55+rd(B,p-L*.127+8192)*.43),nu=-rd(A,p-L*.873+8192),v=(.03+.2*E)*min(1,e*4)*(1+.06*k.rn())-br-nu,u=e>.004?v*min(.98,pow(abs((v+.001)*4)+.75,-4)):0;A[p]=br+u;B[p]=nu+u;p=(p+1)&N;const y=br*e;let z=y*.25;for(const[x,g]of Q)z+=x.bp(y)*g;d[0][i]=z}return yield*k.end(d,.06,1.2)},
    /* 小白旗：布在风里扑扑地甩，越甩越没力气 */
    *qz(k){const U=k.U,d=k.buf(1.7,2);let t=.02,i=0;while(t<1.5){const g=(1-.5*t/1.5)*U(.55,1),p=U(-.25,.25);k.burst(d,t,.07,U(420,640),330,.5,g,{a:.032,p});k.burst(d,t+.02,.05,U(1300,2300),1200,.5,g*.6,{a:.02,p});t+=U(.085,.12)*(1+.5*t);if(++i%4===3)yield}yield*QSnd.feng(k,d,1.5,.3,[[420,300,.5,.3],[1500,1100,.5,.12]],.6);return yield*k.end(d,.2)},
    /* 盖「投降」：软软的一下，像坐到坐垫 */
    *fp(k){const d=k.buf(.5);k.ms(d,0,1,.01,1.2,[[108,.7,.1],[163,1,.09],[244,1,.07],[362,.7,.05],[540,.3,.03]],{gl:.18,gt:.014,a:.0022});k.burst(d,0,.05,620,300,.6,.9,{k:'l',a:.002});k.burst(d,.02,.16,900,420,.7,.3,{a:.03});yield;return yield*k.end(d,.15,1.4)},
    /* ---------- 一只大手落在擂台上，.1 秒落地：沉的一下，手指的甲片一片一片靠拢 ---------- */
    *en(k){const U=k.U,h=QSnd.HIT.enter;return yield*k.ev('en',2,.25,3.2,function*(d,t,s){const e=k.buf(1.14,2);yield*QSnd.feng(k,e,h,1.6,[[180,420,.8,.4],[600,1100,.9,.12]]);yield*QSnd.zhuang(k,e,h,.8,[.86,.95][s],.24,.4);yield*k.skin(e,h,[62,67][s],.2,.6,.9,500,{b:1.6});for(let i=0;i<13;i++){const x=(i+U(0,1))/13;QSnd.jia(k,e,h+.002+.17*pow(x,1.3),(s?1.22:1)*U(780,2300),(1-.7*x)*U(.18,.5),U(.05,.13),U(-.5,.5),.8);if(i%4===3)yield}
      const n=e[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(e[0][i]+e[1][i])*.5;yield*k.add(e,yield*k.hall(m,1.14,.7,.35),0,.3);const i0=t*k.SR|0;for(const q of[0,1])for(let i=0;i<n&&i0+i<d[0].length;i++)d[q][i0+i]+=e[q][i];yield})},
    /* 准备好：卡榫「喀」滑进去、甲片「咔」锁住 */
    *rd(k){const U=k.U;return yield*k.ev('rd',1,.08,1.2,function*(d,t,s){const r=[1,1.14][s],M=QSnd.pian(k,1150*r,12),u=t+.034;QSnd.jia(k,d,t,M,.3,.05);QSnd.jia(k,d,t+.009,M,.2,.05);k.burst(d,t+.006,.024,3200,4600,1,.22,{a:.012});for(const[v,g]of[[0,1],[.0021,.6],[.0058,.45],[.011,.2]])QSnd.jia(k,d,u+v,M,g,.15);yield;k.burst(d,u,.045,1500,600,.55,1.7,{a:.0002});k.burst(d,u,.06,520,260,.6,.9,{a:.0006});k.ms(d,u,r,.02,.22,[[238,.8,.04],[410,1,.03],[655,.9,.025]],{a:.0006,gl:.2,gt:.008})})},
    /* 换一块牌：0 石头「笃」，1 刀刃「嚓」，2 布「啪」轻轻一弹 */
    *pk(k){return yield*k.eq(yield*k.ev('pk',1,.008,0,function*(d,t,s){if(s===0){k.ms(d,t,1,.01,1,[[540,.8,.03],[905,1,.026],[1480,.7,.018],[2350,.3,.01]],{a:.0003});k.burst(d,t,.004,2600,1700,.9,.5,{a:.0001})}else if(s===1){k.nw(d,t,.00004,.5);k.burst(d,t,.02,7200,8600,1.1,.8,{a:.003});k.ms(d,t+.004,1,.01,.5,[[3350,1,.03],[5230,.9,.024],[7900,.5,.014]],{a:.0002})}else{k.burst(d,t,.026,1500,1050,.7,1,{a:.0022});k.burst(d,t+.003,.012,3200,2300,.8,.5,{a:.001})}yield}),QSnd.SL.pk,.05)},
    /* 甲片互相轻轻磨一下、碰几下 */
    *tl(k){const U=k.U,d=k.buf(.28),M=QSnd.pian(k,1500,12),F=k.flt(),n=.17*k.SR|0,w=k.wob(9,26,8);for(let i=0;i<n;i++){const x=i/n;if((i&31)===0)F.set(2300+1500*x,2.2);d[0][i]+=F.bp(k.rn())*.5*sin(3.1416*x)*max(0,.35+w(x))}yield;for(const[t,g]of[[.004,.5],[.031,1],[.037,.6],[.064,.7],[.099,.85],[.107,.4],[.15,.4]]){QSnd.jia(k,d,t,M,g,.05);yield}return yield*k.end(d,.05)},
    /* ---------- 大殿里：旁边的人低低地说话，听不出说什么；远远的小鼓敲几下；一点点空气 ---------- */
    *wu(k){const U=k.U,SR=k.SR,D=7.5,d=k.buf(D,2),W=[[720,1200],[430,820],[400,1900],[340,2150],[520,1700],[780,1300],[480,1000]];yield*k.lop(d,[[96,.8,.5,1,5,.6,.15],[210,.9,.4,1,6,.8,.2],[460,1.2,.16,1,6,1,.3]]);yield*k.norm(d,.025);
      const V=[];for(let q=0;q<6;q++){const w=q%2,T=U(3.4,4.6),f=[[0,.75]],v=[[0,450,1100]],a=[[0,0]];let t=.05;while(t<T-.6){const N=U(3,8)|0,tp=U(.72,.92);for(let j=0;j<N&&t<T-.3;j++){const s=U(.1,.2),y=W[U(0,7)|0],g=U(.55,1)*(1-.3*j/N);f.push([t,tp*(1-.2*j/N)*U(.92,1.1)]);v.push([t+s*.35,y[0]*U(.95,1.05),y[1]*U(.95,1.05)]);a.push([t,g*.12],[t+s*.3,g],[t+s*.75,g*.8]);t+=s}a.push([t+.05,0]);t+=U(.1,.35);a.push([t-.02,0])}f.push([T,.7]);v.push([T,450,1100]);a.push([T,0]);
        V.push(yield*QSnd.ren(k,w,1,f,v,a,T,{ps:1.7,Q:1,a0:.055,nz:.3,tl:4000,hi:1.2}));yield}
      for(let i=0;i<18;i++){k.put(d,V[i%6],U(0,D),U(.86,1.16),U(.1,.35),U(-.95,.95),U(.4,.9),1);if(i%2)yield}
      for(const[t,g]of[[1.1,1],[1.48,.55],[1.67,.62],[4.6,.9],[4.98,.5],[5.17,.55],[5.36,.75]]){yield*k.skin(d,t,92,.35,.05*g,.34,330,{p:.45,b:1.3});yield}return yield*k.norm(d)},
    /* 空空的石头大殿：先听见四面墙各回一声，十几毫秒以后才糊成一片，低的散得慢，高的很快被吃掉 */
    *ir(k){const sr=k.SR,T=1.7,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3000/sr),p=1-exp(-6.28*230/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;if(t>.013)c[i]=((b-a)*exp(-t*3.7)+a*.5*exp(-t*3.1)+(x-b)*.3*exp(-t*9.5))*(1-exp(-(t-.013)/.045))*.42;if((i&4095)===0)yield}
        for(const[t,g,f]of h?[[.0121,.8,1],[.0207,.66,.9],[.0334,.56,.75],[.0491,.46,.62],[.0713,.38,.52],[.1087,.28,.42]]:[[.0109,.82,1],[.0229,.64,.9],[.0311,.58,.75],[.0523,.44,.62],[.0679,.4,.52],[.1153,.27,.42]]){const i0=t*sr|0,m=sr*.0008/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *luo(k){const d=k.buf(5.8,2);yield*k.bank(d,0,QSnd.gong(k,1,{br:2.2,lo:2}),.03,.22,.012);return yield*k.end(d,2.6,1.5)},
    *zh(k){return yield*QSnd.ling(k,880,1.6)},
    *zg(k){return yield*k.ev('zg',1,.04,1.6,function*(d,t,s){yield*k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.3,[1050,1200,950,1300][s]);k.nw(d,t,.0008,.6);k.burst(d,t,.014,2700,1500,.7,.7,{a:.0002});k.burst(d,t,.05,1300,700,.6,.6,{a:.0005});k.burst(d,t,.17,640,300,.45,1.5,{a:.001})})},  // 小鼓：皮的沙沙声要比音高重，不然像电子鼓
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
  }})();
}
// ===== 玩法：三下鼓，石头、剪刀、布；两只巨拳对撞，裂三格就碎；人多打淘汰赛 =====
const KEY='cq1',NMAX=8,HP=3;
const S={n:2,nm:[],snd:1,g:null,end:0,best:0,hm:0,ok:0};     // best 一个人玩最多连赢几个；ok 知道怎么玩了
const GN=['石头','剪刀','布'],PK=['rock','sci','pap'];        // 0 石头 1 剪刀 2 布
const beats=(a,b)=>(b-a+3)%3===1,beatOf=k=>(k+2)%3;           // 石头赢剪刀、剪刀赢布、布赢石头；beatOf 哪一个会赢 k
const judge=(a,b)=>a===b?-1:beats(a,b)?0:1;                   // 谁赢：0 下面，1 上面，-1 平手
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>{if(i<0)return'铁甲人';const m=(S.nm[i]||'').trim();return m||(S.g&&S.g.t==='solo'||!S.g&&S.n===1?'你':CJK[i]+'号')};
// —— 一场：hp 两边还剩几格，mul 这一拳裂几格，k 打了几拳，h 两边出过什么，d 打中对方几格，t 平了几次 ——
const newM=()=>({hp:[HP,HP],mul:1,k:0,h:[[],[]],d:[0,0],t:0});
// 打一拳。回传 {w 谁赢, n 裂几格, ko}
function punch(m,a,b){const w=judge(a,b);m.k++;m.h[0].push(a);m.h[1].push(b);for(const q of m.h)if(q.length>12)q.shift();
 if(w<0){m.t++;m.mul=Math.min(HP,m.mul+1);return{w,n:0,ko:false}}const n=Math.min(m.mul,m.hp[1-w]);m.hp[1-w]-=n;m.d[w]+=n;m.mul=1;return{w,n,ko:m.hp[1-w]<=0}}
const tempo=(m,lv=0)=>Math.max(.40,.62*Math.pow(.96,m.k)*Math.pow(.955,m.t)*Math.pow(.98,lv));   // 一拍几秒：越打越快
// —— 铁甲人（一个人玩）：真的随机出；出拳以前手指会先动一下。越后面动得越晚，也越会骗人 ——
const tellT=lv=>Math.max(.20,.62*Math.pow(.88,lv)),tellOk=lv=>lv<1?100:Math.max(60,92-6*lv);   // 提早几秒动；一百次有几次是真的
function enPick(lv){const p=fair(3),ok=fair(100)<tellOk(lv);return{p,f:ok?p:(p+1+fair(2))%3}}   // p 真的出什么，f 手指先露出什么
// —— 淘汰赛（跟掰手腕一样）：al 还在的人；pr 这一轮的对手 [下面,上面]；by 轮空；w 赢的；out 出局先后；fs 出局的人 [打中几格, 撑几拳, 坐哪一边] ——
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function drawRound(g){const a=shuffle(g.al);g.pr=[];g.w=[];g.i=0;g.by=-1;if(a.length%2){const c=a.filter(x=>x!==g.lb),p=(c.length?c:a)[0];a.splice(a.indexOf(p),1);g.by=p}g.lb=g.by;for(let i=0;i<a.length;i+=2)g.pr.push([a[i],a[i+1]]);return g}
const newCup=n=>drawRound({t:'cup',n,rd:1,al:Array.from({length:n},(_,i)=>i),lb:-1,out:[],fs:Array(n).fill(null),ph:'draw',ch:-1,ls:-1,m:newM()});
const pairOf=g=>g.t==='duo'?[0,1]:g.t==='solo'?[0,-1]:g.pr[g.i];
const isFinal=g=>g.t==='cup'&&g.pr.length===1&&g.by<0;
const roundName=g=>{const m=g.al.length;return m===2?'决赛':m<=4?'半决赛':'第'+CJK[g.rd-1]+'轮'};
// 打完一场：s 0 下面赢，1 上面赢
function score(g,s){if(g.ph!=='vs')return;const p=pairOf(g),m=g.m;g.ls=s;g.ph='res';if(g.t==='duo')g.sc[s]++;else if(g.t==='solo'){if(!s){g.lv++;if(g.lv>S.best){g.nw=S.best&&!(g.nw===2)?1:2;S.best=g.lv}}}
 else{g.w.push(p[s]);g.out.push(p[1-s]);g.fs[p[1-s]]=[m.d[1-s],m.k,1-s];if(isFinal(g))g.ch=p[s]}}
// 往下走：下一场、下一轮、或者擂主出来了
function advance(g){if(g.t==='cup'&&g.ch>=0){g.ph='champ';return}g.m=newM();if(g.t==='duo'){g.ph='vs';return}if(g.t==='solo'){if(g.ls===1){g.lv=0;g.nw=0}g.ph='vs';return}g.i++;if(g.i<g.pr.length){g.ph='vs';return}g.al=g.w.slice();if(g.by>=0)g.al.push(g.by);g.rd++;drawRound(g);g.ph='draw'}
// 谁投降：两个人就是输的那个；多人是倒得最快的（打中最少，再看撑得最短，再看谁先出局）
const loserOf=g=>g.t==='duo'?1-g.ls:g.t==='solo'?0:g.out.slice().sort((a,b)=>g.fs[a][0]-g.fs[b][0]||g.fs[a][1]-g.fs[b][1]||g.out.indexOf(a)-g.out.indexOf(b))[0];
// —— 存档 ——
function okM(m){try{if(!m||!Array.isArray(m.hp)||m.hp.length!==2||!m.hp.every(v=>isInt(v,0,HP))||!isInt(m.mul,1,HP)||!isInt(m.k,0,9999)||!isInt(m.t,0,m.k)||!Array.isArray(m.d)||m.d.length!==2||m.d[0]!==HP-m.hp[1]||m.d[1]!==HP-m.hp[0]||!Array.isArray(m.h)||m.h.length!==2||m.h[0].length!==m.h[1].length||m.h[0].length!==Math.min(12,m.k)||!m.h.every(q=>q.every(v=>isInt(v,0,2))))return null;return{hp:m.hp.slice(),mul:m.mul,k:m.k,h:m.h.map(q=>q.slice()),d:m.d.slice(),t:m.t}}catch(e){return null}}
function okGame(g){try{if(!g||!['duo','cup','solo'].includes(g.t)||!['draw','vs','res','champ'].includes(g.ph))return null;const m=okM(g.m);if(!m)return null;const dead=m.hp[0]<=0||m.hp[1]<=0;if(g.ph==='vs'||g.ph==='draw'){if(dead)return null}else if(!isInt(g.ls,0,1)||m.hp[1-g.ls]!==0||m.hp[g.ls]<=0)return null;
 if(g.t==='duo'){if(g.ph==='draw'||g.ph==='champ'||!Array.isArray(g.sc)||g.sc.length!==2||!g.sc.every(v=>isInt(v,0,9999)))return null;return{t:'duo',n:2,sc:g.sc.slice(),ls:isInt(g.ls,0,1)?g.ls:-1,ph:g.ph,m}}
 if(g.t==='solo'){if(g.ph==='draw'||g.ph==='champ'||!isInt(g.lv,0,9999))return null;return{t:'solo',n:1,lv:g.lv,ls:isInt(g.ls,0,1)?g.ls:-1,ph:g.ph,nw:isInt(g.nw,0,2)?g.nw:0,m}}
 const n=g.n,id=a=>Array.isArray(a)&&a.every(x=>isInt(x,0,n-1))&&new Set(a).size===a.length;if(!isInt(n,3,NMAX)||!isInt(g.rd,1,9)||!id(g.al)||g.al.length<2||!id(g.out)||!id(g.w)||!Array.isArray(g.pr)||!g.pr.length||!g.pr.every(p=>Array.isArray(p)&&p.length===2)||!isInt(g.i,0,g.pr.length-1)||!isInt(g.by,-1,n-1)||!isInt(g.lb,-1,n-1)||!isInt(g.ch,-1,n-1)||!Array.isArray(g.fs)||g.fs.length!==n)return null;
 const pl=g.pr.flat();if(g.by>=0)pl.push(g.by);if(!id(pl)||pl.length!==g.al.length||!pl.every(x=>g.al.includes(x)))return null;const dn=g.ph==='res'||g.ph==='champ'?g.i+1:g.i;if(g.w.length!==dn||!g.w.every((x,k)=>g.pr[k].includes(x)))return null;if(g.ph==='draw'&&g.i)return null;if(g.ph==='res'&&g.w[g.i]!==g.pr[g.i][g.ls])return null;
 const fin=g.pr.length===1&&g.by<0&&dn===1;if(fin?g.ch!==g.w[0]:g.ch!==-1)return null;if(g.ph==='champ'&&!fin)return null;if(g.out.length!==n-g.al.length+dn||g.out.slice(0,n-g.al.length).some(x=>g.al.includes(x))||g.out.slice(n-g.al.length).some((x,k)=>!g.pr[k].includes(x)||x===g.w[k]))return null;
 if(!g.fs.every((f,i)=>g.out.includes(i)?Array.isArray(f)&&f.length===3&&isInt(f[0],0,HP-1)&&isInt(f[1],1,9999)&&isInt(f[2],0,1):f===null))return null;
 return{t:'cup',n,rd:g.rd,al:g.al.slice(),lb:g.lb,out:g.out.slice(),fs:g.fs.map(f=>f&&f.slice()),ph:g.ph,ch:g.ch,pr:g.pr.map(p=>p.slice()),w:g.w.slice(),i:g.i,by:g.by,ls:isInt(g.ls,0,1)?g.ls:-1,m}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,NMAX)?k.n:2;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,9999)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=o.ok===1?1:0;S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，draw 对阵表，vs 谁对谁（两边都点一下牌就开始），beat 三下鼓，hit 对撞，ko 打碎，res 这一场的结果，win 擂主，lose 投降，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,po:0,ts:1,tk:0,pk:[-1,-1],rd:[false,false],nb:0,push:0,hx:[0,0,0],w:-1,en:null,l0:0,r:null,ll:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const solo=()=>!!S.g&&S.g.t==='solo',sg=s=>s?-1:1;            // 下面（左边）那一位在 +z，上面（右边）那一位在 -z
// —— 手：位置、姿势都慢慢走过去。x z 都用自己那一边来算：z 是离中心多远，x 是自己的右边 ——
const REST=1.95,FY=.62,REACH={rock:1.25,sci:1.92,pap:1.95};    // 平常手腕离中心多远、多高；每个姿势从手腕到最前面多长
const HO=[null,null];                                          // 正在走的动作，新的来了就把旧的停掉
function go(s,o,t,ez=EZ.out3,po,pt=t){const h=HD[s],q=seq();if(HO[s])HO[s].kill();HO[s]=q;const a={x:h.p[0]*sg(s),y:h.p[1],z:h.p[2]*sg(s),pit:h.pit,yaw:h.yaw,rol:h.rol},w0={...h.w};
 q.tw(0,Math.max(.001,t),k=>{const e=ez(k),f=n=>o[n]===undefined?a[n]:mix(a[n],o[n],e);h.p[0]=f('x')*sg(s);h.p[1]=f('y');h.p[2]=f('z')*sg(s);h.pit=f('pit');h.yaw=f('yaw');h.rol=f('rol')});
 if(po)q.tw(0,Math.max(.001,pt),k=>{const e=EZ.out3(k);for(const n in h.w)h.w[n]=mix(w0[n]||0,n===po?1:0,e)});return q}
const setPose=(s,n)=>{const w=HD[s].w;for(const k in w)w[k]=k===n?1:0};
const HOME={x:0,y:FY,pit:0,yaw:0,rol:0};
// 两只手放回自己那一边，握着拳；裂了几格照记录
function handsHome(z=REST){HD[1].iron=solo();for(const s of[0,1]){const h=HD[s],m=S.g&&S.g.m,hp=m?m.hp[s]:HP;if(HO[s])HO[s].kill();Object.assign(h,{on:hp>0,s:1,hot:0,dmg:HP-hp,pit:0,yaw:0,rol:0,p:[0,FY,z*sg(s)]});for(let i=0;i<HP;i++)h.gem[i]=i<hp?1:0;setPose(s,'rock')}}
// 什么都收干净
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,push:0,w:-1,r:null});V.fade=1;V.dim=1;V.wv[3]=0;V.rad=0;FLG.on=false;RG.mul=0;RG.k=0;sweep();handsHome()}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局、下一场 ——
function start(n){S.n=n;S.hm=0;S.g=n===1?{t:'solo',n:1,lv:0,ls:-1,ph:'vs',nw:0,m:newM()}:n===2?{t:'duo',n:2,sc:S.g&&S.g.t==='duo'?S.g.sc:[0,0],ls:-1,ph:'vs',m:newM()}:newCup(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);if(g.t==='solo'&&g.ph==='res'&&g.ls===0){advance(g);save()}if(g.ph==='draw')toDraw();else if(g.ph==='vs')toVs();else if(g.ph==='champ'||g.t==='duo'||g.t==='solo')toOver();else{fresh();mood(.8,.85,.8);standing(g.ls);setM('res')}}
function toDraw(){fresh();mood(.7,.75,.8);setM('draw')}
function next(){const g=S.g;if(busy||!g||g.ph!=='res'&&g.ph!=='draw')return;if(g.ph==='draw')g.ph='vs';else advance(g);save();sfx.swish();cutTo(()=>{ui.hide();enter()})}
// 谁对谁：两只手进场，两边都点一下牌才开始（一个人玩只要自己点）
function toVs(){fresh();A.rd=[false,solo()];A.pk=[-1,-1];mood(.9,.95,.9);handsHome(3.6);setM('vs');sfx.amb(true);for(const s of[0,1]){const q=hitOf('enter',.10);later(Math.max(0,.52+.16*s-q),()=>sfx.enter(s));later(.12+.16*s,()=>go(s,{...HOME,z:REST},.46,EZ.back));later(.52+.16*s,()=>{A.shake=Math.max(A.shake,.007);dust([0,0,REST*sg(s)],8,1)})}ui.ready()}
function readyTap(s,k){if(mode!=='vs'||busy||A.rd[s])return;A.rd[s]=true;A.pk[s]=k;sfx.ready(s);haptic(14);ui.pick(s,k);ui.ready();HD[s].hot=1;if(A.rd[0]&&A.rd[1]){busy=true;S.ok=1;later(.42,()=>{busy=false;beat()})}}
// —— 三下鼓 ——
const spk=()=>{const l=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return clamp(l||0,0,.30)},hitOf=(n,d)=>{const h=sndS&&typeof QSnd!=='undefined'&&QSnd.HIT&&QSnd.HIT[n];return typeof h==='number'?h:d};
const LEAD=.50,GRACE=.05,HITT=.20;                              // 开头留多久；鼓敲到以后还收多久；手撞到要多久
function beat(){const g=S.g,m=g.m,lv=solo()?g.lv:0,b=tempo(m,lv);for(const s of[0,1])if(A.pk[s]<0)A.pk[s]=fair(3);A.en=solo()?enPick(lv):null;setM('beat');busy=false;A.nb=0;A.w=-1;A.bt=b;ui.beat();RG.mul=m.mul-1;mood(.9-.12*RG.mul,1,1.05,5);const T=seq(),dl=hitOf('drum',.01)+spk();
 for(let i=0;i<3;i++){const t=LEAD+i*b;T.at(Math.max(0,t-dl),()=>sfx.drum(i,m.mul));T.at(t,()=>drumHit(i))}
 // 手跟着鼓往上抬、往下砸；第三下不砸，直接冲出去
 for(const s of[0,1])for(let i=0;i<3;i++){const t=LEAD+i*b,u=Math.min(b*.62,.34);T.at(t-u,()=>go(s,{x:0,y:FY+.42+.10*i,z:REST+.10+.06*i,pit:.20,yaw:0,rol:0},u*.70,EZ.out2));if(i<2)T.at(t-u*.28,()=>go(s,{y:FY-.14,z:REST-.05,pit:-.04},u*.28,EZ.in2))}
 // 铁甲人的手指先动一下
 if(A.en){const t=LEAD+2*b-Math.min(tellT(lv),b*.96),f=A.en.f;T.at(t,()=>{sfx.tell();HD[1].hot=Math.max(HD[1].hot,.5);const w=HD[1].w;seq().tw(0,.10,k=>{if(mode!=='beat')return;for(const n in w)w[n]=0;w[PK[f]]=f?.55*k:1;w.rock=f?1-.55*k:1;if(!f)HD[1].rol=.10*Math.sin(k*PI*2)})})}
 T.at(LEAD+2*b+GRACE,lock)}
function drumHit(i){if(mode!=='beat')return;A.nb=i+1;ui.word(i);haptic(i===2?26:12);A.shake=Math.max(A.shake,.004+.003*i+.003*RG.mul);RG.k=1+.3*i;A.push=Math.max(A.push,.012+.008*i);if(i<2)for(const s of[0,1])dust([0,0,(REST-.7)*sg(s)],5,.9)}
// —— 锁住：那一刻亮着哪一块，就出哪一块 ——
function pickTo(s,k){if(mode==='vs'){readyTap(s,k);return}if(mode!=='beat'&&mode!=='hit'||A.pk[s]===k||s===1&&solo())return;A.pk[s]=k;ui.pick(s,k);if(mode==='beat'){sfx.pick(s,k);haptic(6)}}
function lock(){if(mode!=='beat')return;const g=S.g,m=g.m,a=[A.pk[0],A.en?A.en.p:A.pk[1]],mu=m.mul,r=punch(m,a[0],a[1]);A.r={...r,a,mu};if(r.ko)score(g,r.w);save();setM('hit');ui.lock(a);sfx.open(a);clash(A.r)}
// 撞到那一刻每只手停在哪里（z 手腕离中心多远，负的就是冲过了中线）：赢的压过去，输的被顶住
function zOf(s,r){const me=r.a[s],w=r.w;if(w<0)return me===0?{x:0,y:FY,z:REACH.rock-.02,pit:0,yaw:0,rol:0}:me===1?{x:0,y:FY,z:REACH.sci-.42,pit:0,yaw:.10,rol:0}:{x:0,y:.52,z:.86,pit:1.02,yaw:0,rol:0};   // 布对布：两只手掌竖起来，对一掌
 if(w===s)return me===0?{x:0,y:FY,z:.72,pit:-.03,yaw:0,rol:0}:me===1?{x:0,y:FY+.28,z:1.05,pit:-.08,yaw:.05,rol:0}:{x:0,y:1.12,z:.18,pit:-.06,yaw:0,rol:0};
 return me===1?{x:0,y:FY-.06,z:1.62,pit:0,yaw:0,rol:0}:me===2?{x:0,y:FY-.14,z:1.66,pit:.03,yaw:0,rol:0}:{x:0,y:FY-.14,z:1.18,pit:0,yaw:0,rol:0}}
// 两只手一起出：手势在路上打开，HITT 秒后撞到。布包石头是从上面盖下来，所以先抬高
function clash(r){for(const s of[0,1]){const z=zOf(s,r),k=r.a[s];go(s,z,HITT,EZ.in2,PK[k],HITT*.72);if(k===2&&r.w===s){const h=HD[s],y0=h.p[1];HO[s].tw(0,HITT,q=>{h.p[1]=mix(y0,z.y,q)+.55*Math.sin(q*PI)})}}later(HITT,()=>impact(r))}
// —— 撞到 ——
function impact(r){const w=r.w,x=w<0?.5:clamp(.30+.20*r.n+(r.ko?.25:0));A.w=w;if(w<0){tieFx(r);return}[smashFx,cutFx,crushFx][r.a[w]](r,1-w,x)}
function dust(p,n,v){for(let i=0;i<n;i++){const a=R(0,TAU);emit({k:2,x:p[0]+Math.cos(a)*.3,y:.04,z:p[2]+Math.sin(a)*.3,vx:Math.cos(a)*v*R(.5,1.2),vy:R(.05,.3),vz:Math.sin(a)*v*R(.5,1.2),dr:2.2,s:R(.12,.26),gr:R(.6,1.3),c:[.10,.08,.055],a:.30,L:R(.6,1.2),fi:.06,fo:1.2})}}
function sparks(p,n,v,d=[0,0,0]){for(let i=0;i<n;i++){const a=R(0,TAU),e=R(-.2,1.1),q=v*R(.35,1);emit({k:3,x:p[0],y:p[1],z:p[2],vx:Math.cos(a)*Math.cos(e)*q+d[0],vy:Math.sin(e)*q+d[1],vz:Math.sin(a)*Math.cos(e)*q+d[2],g:4,dr:1.1,s:R(.010,.024),st:R(.5,1.1),c:[1.9,1.05,.35],L:R(.25,.7),fo:1})}}
// 挨打的手：裂痕多一层，宝石灭掉，往后飞，晃两下
function hurt(r,l,x,rol=0){const h=HD[l],m=S.g.m,d0=h.dmg,d1=HP-m.hp[l],hp=m.hp[l];seq().tw(0,.10,k=>{h.dmg=mix(d0,d1,k)});h.hot=1.4;for(let j=hp+r.n-1,i=0;j>=hp;j--,i++){h.gem[j]=2.4;later(.10+.10*i,()=>{h.gem[j]=0;sfx.gem(l);ui.hp(l,j)})}
 if(!r.ko){go(l,{x:R(-.12,.12),y:.90,z:REST+.80,pit:.34,yaw:R(-.18,.18),rol:rol+R(-.12,.12)},.24,EZ.out3,'rest',.2)}}
function bang(x,p){A.shake=Math.max(A.shake,.010+.032*x);wave(p,.008+.018*x,.75,1.4);lamp(0,[p[0],p[1]+.7,p[2]],[1,.66,.28],2.0*x,.9);seq().tw(0,.42,k=>{LA[0].i=2.0*x*(1-k)*(1-k)});V.rad=calm.matches?0:.20*x;RG.k=1.6;A.push=.045+.06*x;haptic(x>.75?[70,20,50]:x>.5?[45,20,20]:26)}
// 石头砸剪刀
function smashFx(r,l,x){const w=1-l,p=[0,.55,(HD[w].p[2]-REACH.rock*sg(w))];sfx.rock(x);bang(x,p);sparks(p,16+22*x,2.6+2*x);chips(l,p,[0,.5,sg(l)],5+4*r.n);dust(p,10,1.6);floorCrack([0,0,p[2]],.5+.5*x);go(w,{z:.55,y:FY-.05},.09,EZ.out2);hurt(r,l,x);r.ko?ko(r,l,p,0):after(r)}
// 剪刀剪布：剪过去先停一拍，金线再裂开
function cutFx(r,l,x){const w=1-l,p=[0,.55,HD[l].p[2]-.75*sg(l)];sfx.cut(x);slash(l,1);A.shake=Math.max(A.shake,.006);go(w,{z:.62,y:FY+.20,yaw:-.06},.10,EZ.out2);
 later(.15,()=>{bang(x*.85,p);sparks(p,14+16*x,2.2+1.6*x);chips(l,p,[R(-.5,.5),.4,sg(l)],4+3*r.n);hurt(r,l,x,.24);r.ko?ko(r,l,p,1):after(r)})}
// 布包石头：盖下来，五指收紧，一捏
function crushFx(r,l,x){const w=1-l,p=[0,.55,HD[l].p[2]-.70*sg(l)];sfx.crush(x);A.shake=Math.max(A.shake,.008);dust(p,8,1.2);go(w,{y:.98,pit:0},.10,EZ.in2,'grab',.13);HD[l].hot=1;
 later(.24,()=>{bang(x,p);sparks(p,16+18*x,2.4+1.8*x);chips(l,p,[0,.7,0],5+4*r.n);dust(p,8,1.3);if(!r.ko)go(w,{y:1.05,z:REST-.55},.30,EZ.out3,'pap');hurt(r,l,x);r.ko?ko(r,l,p,2):after(r)})}
// 平手：撞在一起，一圈气浪，都弹回去；下一拳加倍
function tieFx(r){const m=S.g.m,x=clamp(.22+.18*m.mul),p=[0,.6,0];sfx.tie(m.mul,r.a[0]);bang(x,p);sparks(p,22,2.8);dust(p,12,1.8);for(const s of[0,1])go(s,{x:0,y:.86,z:REST+.45,pit:.16,yaw:0,rol:0},.26,EZ.out3);RG.mul=m.mul-1;after(r)}
// 一拳打完：说结果，手回到自己那一边，再来
// 先让人看清楚撞的那一下，字晚一点点才盖上来
function after(r){later(.15,()=>{if(mode==='hit')ui.result(r)});const t=r.w<0?1.00:1.12;later(t-.62,()=>{if(mode==='hit')for(const s of[0,1])go(s,{...HOME,z:REST},.44,EZ.io,'rock')});later(t,()=>{if(mode==='hit')beat()})}
// —— 打碎：停一下，整只手炸开，慢慢落 ——
const KOT=2.9;
function ko(r,l,p,kd){const w=1-l,tk=A.tk,q=hitOf('ko',.02)+spk();busy=true;setM('ko');A.ts=.02;V.ca=.002;later(Math.max(0,.12-q),()=>{if(tk===A.tk)sfx.ko(kd)});
 later(.12,()=>{if(tk!==A.tk)return;A.ts=.20;HD[l].on=false;shatter(l,p,[kd===1?R(-.4,.4):0,.55,sg(l)*(kd===2?.35:1)],1,kd);A.shake=.055;wave(p,.038,1,1.7);sparks(p,60,4.6);dust(p,18,2.6);floorCrack([p[0],0,p[2]],1.5);lamp(0,[p[0],p[1]+.9,p[2]],[1,.62,.24],3.0,.95);seq().tw(0,.9,k=>{LA[0].i=3.0*(1-k)*(1-k)}).tw(.45,.55,k=>{A.ts=mix(.20,1,k)});V.rad=calm.matches?0:.32;haptic([110,30,70,30,50]);go(w,{x:0,y:.80,z:REST-.75,pit:-.04,rol:0,yaw:0},.5,EZ.out3,kd===2?'rock':PK[kd])});
 later(.72,()=>ui.ko(w));later(1.45,()=>{if(tk===A.tk)standing(w,.55)});later(KOT,()=>{if(tk!==A.tk)return;busy=false;endMatch()})}
// 赢的拳头竖起来，像一座奖杯
const STY=1.92;
// 手背（虎脸）一定对着镜头，再偏一点点，看得到旁边收起来的手指。镜头停在哪里看 5-ui.js 的 shotOf
const koAz=w=>{const so=solo(),q=calm.matches?0:1;return[so?0:side()?PI/2:w?PI:0,(so?.20:.34)*(w?-1:1)*q]},faceYaw=w=>{if(mode!=='ko')return-.30;const a=koAz(w);let y=a[0]+a[1]-.32-(w?PI:0);while(y<-PI)y+=TAU;return y};
function standing(w,t=0){const h=HD[w],o={x:0,y:STY,z:.15,pit:PI/2,rol:0,yaw:faceYaw(w)};h.on=true;for(let i=0;i<HP;i++)h.gem[i]=1;if(t){go(w,o,t,EZ.io,'rock');later(t,()=>{A.shake=Math.max(A.shake,.010)});return}if(HO[w])HO[w].kill();Object.assign(h,{p:[0,STY,.15*sg(w)],pit:PI/2,rol:0,yaw:o.yaw,s:1,hot:0});setPose(w,'rock');HD[1-w].on=false}
function endMatch(){const g=S.g;if(g.t==='solo'&&!g.ls){advance(g);save();cutTo(()=>{ui.hide();enter()});return}if(g.t==='solo'){cutTo(()=>{ui.hide();toLose()});return}if(g.t==='cup'&&g.ch<0){setM('res');return}if(g.t==='cup'){g.ph='champ';save()}toWin()}
// —— 擂主、投降 ——
function toWin(){cutTo(()=>{ui.hide();const w=S.g.ls;fresh();busy=true;A.w=w;A.wt=0;A.po=V.t;mood(.85,1,1.3,9);standing(w);const h=HD[w];h.p[1]=-1.6;setM('win');const tk=A.tk,q=hitOf('win',.56);later(Math.max(0,.62-q),()=>sfx.win());later(.16,()=>go(w,{y:STY},.46,EZ.in2));later(.62-.15,()=>ui.win());later(.62,()=>{A.shake=.026;wave([0,.5,0],.022,.9,1.6);dust([0,0,0],16,2.4);gold(70);haptic([60,30,40]);busy=false});later(4.0,()=>{if(tk===A.tk&&mode==='win')toLose2()})})}
function gold(n){for(let i=0;i<n;i++)emit({k:1,x:R(-1.7,1.7),y:R(2.2,5),z:R(-1.6,1.6),vx:R(-.25,.25),vy:R(-.3,0),vz:R(-.25,.25),g:.8,dr:1.1,w:R(-6,6),s:R(.02,.045),c:[1.5,.95,.35],L:R(1.8,3.6),fi:.1,fo:1})}
const toLose2=()=>cutTo(()=>{ui.hide();toLose()});
function toLose(){const g=S.g,L=loserOf(g),l=g.t==='duo'?1-g.ls:g.t==='solo'?0:g.fs[L][2];fresh();busy=true;A.wt=0;A.l0=V.t;A.ll=l;HD[1-l].on=false;const h=HD[l];Object.assign(h,{on:true,s:.46,dmg:2.2,hot:0});h.gem.fill(0);setPose(l,'pole');flagPose(l,0);FLG.on=true;FLG.s=l;FLG.k=0;mood(.55,.62,.3,20);setM('lose');const tk=A.tk,q=hitOf('lose',.06);later(Math.max(0,.55-q),()=>sfx.lose());seq().tw(.55,.40,k=>{FLG.k=EZ.back(k);flagPose(l,FLG.k)});later(1.20-hitOf('flop',.05),()=>sfx.flop());later(1.20,()=>{ui.lose(L);A.shake=.010;haptic(24);busy=false});later(4.4,()=>{if(tk===A.tk&&mode==='lose')toOver2()})}
const toOver2=()=>cutTo(()=>{ui.hide();toOver()});
function toOver(){const g=S.g;fresh();mood(.75,.85,.9);standing(g.ls<0?0:g.ls);setM('over');if(g.t==='solo'&&g.nw)sfx.record()}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const side=()=>innerWidth>innerHeight*1.02;                    // 横着放：两个人坐左右，字都是正的；直着放：坐上下，上面那一半倒过来给对面的人看
const HF=['a','b'],hq=(s,k)=>$(k+HF[s]),isMouse=matchMedia('(hover:hover) and (pointer:fine)');
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['loN',20],['wnN',22],['who_a',13],['who_b',13]])fit($(i),m)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
const pop=(e,c='pop')=>{e.classList.remove(c);void e.offsetWidth;e.classList.add(c)};
const kick=(e,a,ms,o={})=>e.animate&&e.animate(a,{duration:ms,easing:'cubic-bezier(.2,.8,.3,1)',...o});
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace('二','两');
const HOW=['石头砸剪刀','剪刀剪布','布包石头'];
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const each=f=>{f(0);f(1)};
const ui={
 hide(){for(const i of['fate','win'])$(i).className='';each(s=>{hq(s,'wd_').className='wd';hq(s,'rs_').className='rs'})},
 // 谁对谁、还剩几格、对方最近出过什么
 names(){const g=S.g;if(!g)return;const p=pairOf(g),m=g.m;each(s=>{txt(hq(s,'who_'),nameOf(p[s]));hq(s,'half_').classList.toggle('iron',p[s]<0);[...hq(s,'hp_').children].forEach((e,i)=>e.className=i<m.hp[s]?'on':'')});ui.past();
  txt('tag',g.t==='cup'?roundName(g)+(g.pr.length>1?' '+(g.i+1)+'/'+g.pr.length:''):g.t==='solo'?'第 '+(g.lv+1)+' 个':g.sc[0]+' : '+g.sc[1]);fits()},
 past(){const g=S.g,m=g.m;each(s=>{const o=m.h[1-s].slice(-3),e=hq(s,'hs_');e.hidden=!o.length;e.replaceChildren(el('span',null,solo()?'他出过':'对方出过'),...o.map(k=>{const i=el('img');i.src='./m'+k+HF[1-s]+'.webp';i.alt=GN[k];return i}))})},
 pick(s,k){[...hq(s,'mds_').children].forEach((e,i)=>e.classList.toggle('on',i===k))},
 ready(){each(s=>{const e=hq(s,'rs_'),rd=A.rd[s];e.className='rs on hint';const q=solo()?['点一下牌，开打',S.ok&&S.g.lv?'':'他出拳以前手指会先动一下，看准了马上换牌。有时候是骗你的。']:rd?['准备好了','等对面']:['点一下牌，准备',S.ok?'':'鼓敲三下，敲到「布」那一刻，亮着哪一块就出哪一块。敲以前随便换。'];e.replaceChildren(el('b',null,q[0]),el('span',null,q[1]))});if(!A.rd[0]&&!A.rd[1])each(s=>ui.pick(s,-1))},
 beat(){each(s=>{hq(s,'rs_').className='rs';hq(s,'wd_').className='wd';ui.pick(s,s===1&&solo()?-1:A.pk[s])});ui.names()},
 word(i){each(s=>{const e=hq(s,'wd_');pic(e.firstElementChild,'w'+i,['石头','剪刀','布'][i]);e.className='wd';void e.offsetWidth;e.className='wd on'+(i===2?' last':'')})},
 // 锁住：没选的两块暗下去
 lock(a){each(s=>{hq(s,'mds_').classList.add('lk');if(!(s===1&&solo()))ui.pick(s,a[s])});later(.9,()=>each(s=>hq(s,'mds_').classList.remove('lk')))},
 hp(l,j){const e=hq(l,'hp_').children[j];if(e){e.className='off';kick(e,[{transform:'scale(2.4)'},{transform:'none'}],320)}},
 result(r){const n=S.g.m.mul;each(s=>{const e=hq(s,'rs_'),w=r.w;e.className='rs';const i=el('img'),t=el('span');if(w<0){pic(i,'tie','平手');t.textContent='都出'+GN[r.a[0]]+'，下一拳裂'+two(n)+'格'}else if(w===s){pic(i,'hit','打中');t.textContent=HOW[r.a[w]]+'，对方裂'+(r.n>1?two(r.n):'一')+'格'}else{pic(i,'hurt','裂了');t.textContent=HOW[r.a[w]]+'，裂'+(r.n>1?two(r.n):'一')+'格'}e.replaceChildren(i,t);void e.offsetWidth;e.className='rs on '+(w<0?'tie':w===s?'w':'l')});ui.past();if(r.w<0&&n>1)later(.42,()=>{if(mode==='hit')each(s=>{const i=hq(s,'rs_').firstElementChild;pic(i,n>2?'x3':'x2',n>2?'三倍':'加倍');kick(i,[{transform:'scale(1.5)'},{transform:'none'}],220)})})},
 ko(w){each(s=>{const e=hq(s,'rs_'),i=el('img'),t=el('span',null,S.g.t==='solo'&&S.g.lv?s===w?'打赢第 '+S.g.lv+' 个':'连赢 '+S.g.lv+' 个':'');pic(i,s===w?'kow':'kol',s===w?'打碎':'碎了');e.replaceChildren(i,t);e.className='rs';void e.offsetWidth;e.className='rs on end '+(s===w?'w':'l')})},
 win(){const g=S.g,w=$('win'),i=g.t==='duo'?g.ls:g.ch;txt('wnN',nameOf(i));txt('wnT',g.t==='duo'?g.sc[0]+' : '+g.sc[1]:CJK[g.n-1]+'个人里的第一');w.className='on';fits()},
 lose(i){const g=S.g;txt('loN',nameOf(i));txt('loT',g.t==='solo'?(g.lv?'连赢 '+g.lv+' 个':'第一个就输了'):g.t==='duo'?'手碎了':'最快倒下');$('fate').className='on';fits()}};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));h.append(q)}if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=n===1?'你':CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
function duelRow(a,b){const r=el('div','vs');r.append(el('b','au',nameOf(a)),el('i',null,'对'),el('b','ju',nameOf(b)));return r}
const VIEW={
 home(p){const g=S.g,go=g&&(g.ph==='vs'||g.ph==='draw'||g.ph==='res')&&(g.t!=='duo'||g.m.k||g.sc[0]+g.sc[1])&&(g.t!=='solo'||g.ph!=='res'&&(g.lv||g.m.k)),t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人打铁甲人':S.n===2?'两个人开打':two(S.n)+'个人淘汰赛';
   ld.textContent=S.n===1?'铁甲人出拳以前，手指会先动一下。看准了马上换牌，不过他会骗你。'+(S.best?'最多连赢 '+S.best+' 个。':'看你能连赢几个。'):S.n===2?'手机平放中间，两个人面对面猜拳。敲到「布」那一刻，亮着哪一块就出哪一块。裂三格，整只手就碎。':'抽签两个两个打，输了出局，最后一个是擂主。最快倒下的，举白旗。';measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go){p.append(btn(g.t==='cup'?'接着打淘汰赛':'接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){const g=S.g,fin=isFinal(g);p.append(head(roundName(g),fin?'赢的人就是擂主':g.by>=0?nameOf(g.by)+'轮空，直接进下一轮':'两个两个打，输了就出局'));const l=el('div','lst');g.pr.forEach(q=>l.append(duelRow(q[0],q[1])));l.onscroll=()=>more(l);p.append(l,btn('开打','pri',next),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))},
 res(p){const g=S.g,q=pairOf(g),m=g.i+1<g.pr.length?g.pr[g.i+1]:null;p.append(head(nameOf(q[g.ls])+' 晋级',nameOf(q[1-g.ls])+' 的手碎了',''));if(m){const n=el('div','nx');n.append(el('span',null,'下一场'),duelRow(m[0],m[1]));p.append(n)}p.append(btn(m?'下一场':'抽下一轮','pri',next),acts(btn('结束','',()=>{sfx.ui();goHome(true)})))},
 over(p){const g=S.g;
  if(g.t==='solo')p.append(head(g.lv?'连赢 '+g.lv+' 个':'第一个就输了',g.nw===1?'新纪录':g.nw===2?'第一次的成绩':g.lv&&g.lv===S.best?'跟最高那一次一样':S.best?'最多一次 '+S.best+' 个':'再来，看他的手指',g.nw||g.lv?'':'pl'),btn('再来一次','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(1)}));
  else if(g.t==='duo'){p.append(head(nameOf(g.ls)+' 是擂主',nameOf(1-g.ls)+' 投降'));const c=el('div','sc');c.append(el('b','au',g.sc[0]),el('i',null,':'),el('b','ju',g.sc[1]));p.append(c,btn('再来一局','pri',()=>{if(busy)return;sfx.swish();advance(g);save();cutTo(()=>{ui.hide();enter()})}))}
  else{const L=loserOf(g),l=el('div','lst'),o=[g.ch,...g.out.slice().reverse()];p.append(head(nameOf(g.ch)+' 是擂主',nameOf(L)+' 投降，最快倒下'));o.forEach((x,i)=>{const r=el('p',i?x===L?'hi':'':'wn');r.append(el('b',null,nameOf(x)),el('strong',null,i===0?'擂主':i===1?'亚军':x===L?'投降':'第 '+(i+1)));l.append(r)});l.onscroll=()=>more(l);p.append(l,btn('再打一次','pri',()=>{if(busy)return;sfx.swish();start(g.n)}))}
  p.append(acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(true)})}
function homeSet(){const g=S.g;S.g=null;fresh();S.g=g;mood(1,1,1);each(s=>{HD[s].p[2]=1.62*sg(s)})}
const PLAY=['vs','beat','hit','ko'];
function setM(m){mode=m;B.dataset.m=m;B.dataset.f=side()?'side':'face';const g=S.g;B.classList.toggle('solo',!!g&&g.t==='solo'&&m!=='home');if(m!=='home'){delete B.dataset.n;showNm=false}$('halves').hidden=!PLAY.includes(m);if(m==='res'||m==='over'||m==='draw')ui.hide();const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over'||m==='res')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;if(m==='vs')ui.names();measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1],PB=[0,0,1,1];                                 // BX 面板以外的空位；PB 打的时候两边牌子中间的空位
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide())BX[2]=Math.max(240,p.left+86);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120);
 if(!$('halves').hidden){const a=$('bar_a').getBoundingClientRect(),b=$('bar_b').getBoundingClientRect(),so=B.classList.contains('solo');if(so)Object.assign(PB,[0,54+IN[0],w,a.top]);else if(side())Object.assign(PB,[a.right,0,b.left,h]);else Object.assign(PB,[0,b.bottom,w,a.top])}}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const RING=[[-1.72,0,0],[1.72,0,0],[0,0,-2.15],[0,0,2.15]],STAND=[[-.80,0,.4],[.80,0,.4],[-.55,3.25,.1],[.55,3.25,.1]];
function shotOf(){const W=G.cw,H=G.ch,w=wide(),lo=w&&innerHeight<=520,sd=side(),t=V.t,so=solo(),g=S.g,q=calm.matches?0:1;
 if(mode==='home')return fitCam({el:.50,az:-.62+.10*Math.sin(t*.21)*q,tgt:[0,.4,0],fov:.62,pts:[[-.5,0,2.7],[.5,0,2.7],[-.5,.9,2.2],[.5,0,-2.7],[.5,.9,-2.2],[-.5,0,-2.7]],box:[BX[0]+4,BX[1]+2,BX[2]-4,BX[3]-2]});
 if(mode==='vs'||mode==='beat'||mode==='hit'){if(so)return fitCam({el:.86,az:.03*Math.sin(t*.4)*q,tgt:[0,.3,-.2],fov:.72,pts:[[-1.25,0,1.5],[1.25,0,1.5],[-.95,.3,-2.5],[.95,.3,-2.5]],box:[w?W*.22:8,PB[1],w?W*.78:W-8,PB[3]]});
  return fitCam({el:1.50,az:sd?PI/2:0,tgt:[0,0,0],fov:.62,pts:RING,box:PB.slice()})}
 if(mode==='ko'){const wn=g.ls,[az,da]=koAz(wn),z=V.t-(A.k0||0),k=EZ.io(clamp(z/1.5));return fitCam({el:so?.62:mix(1.02,.72,k),az:az+da*k,tgt:[0,.7,0],fov:.74,pts:sd?[[0,0,-2.6],[0,0,2.6],[0,mix(2.6,3.35,k),0]]:[[-1.5,0,-1.7*sg(wn)],[1.5,0,-1.7*sg(wn)],[0,2.7,0],[-1,0,1.3*sg(wn)],[1,0,1.3*sg(wn)]],box:sd?[W*.06,H*.04,W*.94,H*.96]:[0,H*.16,W,H*.84]})}
 const wy=g&&g.ls===1?PI:0;                                       // 竖起来的拳头，手背对着镜头
 if(mode==='win')return fitCam({el:.05,az:wy+.30*Math.sin((t-A.po)*.42)*q,tgt:[0,1.6,0],fov:.62,pts:STAND,box:lo?[W*.60,H*.05,W*.97,H*.97]:w?[W*.28,H*.36,W*.72,H*.99]:[W*.12,H*.395,W*.88,H*.97]});
 if(mode==='lose'){const s=sg(A.ll),z=t-A.l0,k=EZ.io(clamp((z-.35)/.9)),a=fitCam({el:.32,az:A.ll?PI:0,tgt:[0,.5,0],fov:.55,pts:[[-1.9,0,0],[1.9,0,0],[0,2,0]],box:lo?[W*.52,H*.12,W*.99,H*.94]:[W*.04,H*.30,W*.96,H*.94]}),b=fitCam({el:.12,az:(A.ll?PI:0)+.12*Math.sin(z*.6)*q,tgt:[0,.8,0],fov:.55,pts:[[-.62*s,0,0],[.62*s,0,0],[-.5,1.95,0],[.5,1.95,0]],box:lo?[W*.58,H*.06,W*.99,H*.94]:w?[W*.30,H*.44,W*.70,H*.97]:[W*.12,H*.44,W*.88,H*.86]});return a.map((v,i)=>mix(v,b[i],k))}
 if(mode==='draw')return fitCam({el:.44,az:-.62+.10*Math.sin(t*.21)*q,tgt:[0,.4,0],fov:.62,pts:[[-.5,0,2.7],[.5,0,2.7],[-.5,.9,2.2],[.5,0,-2.7],[.5,.9,-2.2],[-.5,0,-2.7]],box:[BX[0]+4,BX[1]+2,BX[2]-4,BX[3]-2]});
 return fitCam({el:.14,az:wy+.16*Math.sin(t*.3)*q,tgt:[0,1.5,0],fov:.60,pts:STAND,box:[BX[0]+8,BX[1]+4,BX[2]-8,BX[3]-8]})}
function camera(dt){const t=mode==='vs'?.55:mode==='beat'||mode==='hit'?.22:mode==='ko'?.34:mode==='lose'?.12:mode==='home'?.3:.6;camTo(shotOf(),CM.k?t:0,dt);
 const am0=calm.matches?0:A.push;V.eye=V3.mix(V.eye,V.tgt,am0);A.push*=Math.exp(-dt*5);
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<200){A.di=.16;emit({x:R(-2,2),y:R(.2,3),z:R(-3,3),vx:R(-.06,.06),vy:R(-.03,.08),vz:R(-.06,.06),k:0,s:R(.008,.016),c:[.95,.60,.26],a:.40*Math.min(1,V.amb*1.3),L:R(4,7),dr:.1,fi:1.5,fo:2})}}
// —— 每一格 ——
function handStep(dt){const t=V.t,q=calm.matches?.3:1;for(const s of[0,1]){const h=HD[s];h.hot*=Math.exp(-dt*(mode==='beat'&&RG.mul?.6:3.5));if(!h.on)continue;
  // 平常会呼吸；加倍的时候会发抖
  const br=mode==='home'||mode==='vs'||mode==='draw'?.035*Math.sin(t*1.7+s*2.4)*q:0,tr=(mode==='beat'?.010*RG.mul:0)*q;h.of=[tr*Math.sin(t*61+s),br+tr*Math.sin(t*53+s*3),0]}
 if(mode==='win'||mode==='over'||mode==='res')for(const s of[0,1])if(HD[s].on)HD[s].yaw=.10*Math.sin(t*.6)*q}
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);RG.k*=Math.exp(-dt*5.5);if(mode==='win'||mode==='over')A.wt+=dt;if(FLG.on)FLG.t+=dt;
 V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;if(mode!=='ko')V.ca*=Math.exp(-dt*6);const d=dt*A.ts;handStep(dt);stepG(d);stepP(d);dustIdle(dt);camera(dt)}
let last=0;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','vs','over'];
function frame(t){const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();pace(raw)}requestAnimationFrame(frame)}
// —— 手指：一次可以很多根。手指在哪一块牌的那一格，就亮哪一块 ——
const PTR=new Map();
const sideAt=(x,y)=>solo()?0:side()?(x<innerWidth/2?0:1):(y>innerHeight/2?0:1);
function pickAt(s,x,y){const r=hq(s,'mds_').getBoundingClientRect();let u=side()&&!solo()?(y-r.top)/r.height:(x-r.left)/r.width;if(!side()&&s===1)u=1-u;return clamp(Math.floor(u*3),0,2)}
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();
 if(['vs','beat','hit'].includes(mode)){const s=sideAt(e.clientX,e.clientY);PTR.set(e.pointerId,s);pickTo(s,pickAt(s,e.clientX,e.clientY));return}
 if(busy)return;if(mode==='win'&&A.wt>1.2)skipTo(toLose2);else if(mode==='lose'&&V.t-A.l0>1.8)skipTo(toOver2)});
function skipTo(f){for(const q of RUN)q.kill();RUN.clear();A.tk++;f()}
addEventListener('pointermove',e=>{const s=PTR.get(e.pointerId);if(s===undefined)return;if(!['vs','beat','hit'].includes(mode)||mode==='vs')return;for(const c of e.getCoalescedEvents?e.getCoalescedEvents().slice(-1):[e])pickTo(s,pickAt(s,c.clientX,c.clientY))});
const pup=e=>PTR.delete(e.pointerId);addEventListener('pointerup',pup);addEventListener('pointercancel',pup);
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof QSnd!=='undefined'?new QSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();sfx.ui();stopM();goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：左边的人 A S D，右边的人 J K L；一个人玩也可以按 1 2 3
const KEYS={KeyA:[0,0],KeyS:[0,1],KeyD:[0,2],KeyJ:[1,0],KeyK:[1,1],KeyL:[1,2],Digit1:[0,0],Digit2:[0,1],Digit3:[0,2]};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input'))return;const q=KEYS[e.code];if(!q||e.repeat||!['vs','beat','hit'].includes(mode))return;if(e.code.startsWith('Digit')&&!solo())return;e.preventDefault();audioOn();pickTo(solo()?0:q[0],q[1])});
addEventListener('resize',()=>{resize();IN=insets();B.dataset.f=side()?'side':'face';measure();fits();CM.k=null});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 打到一半停掉（离开、切到后台）：这一拳不算，两边重新点牌
function stopM(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PTR.clear();sfx.stop();ui.hide();for(const l of LA)l.i=0;V.fade=1;V.wv[3]=0;V.rad=0;A.ts=1}
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){PTR.clear();const pl=mode==='beat'||mode==='hit';if((pl||mode==='vs')&&S.g&&S.g.ph==='vs'){stopM();toVs();A.away=pl}save()}else if(A.away){A.away=false;toast(solo()?'刚才离开了，再点一下牌':'刚才离开了，两边再点一下牌')}});
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){homeSet();mode='home';V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,3,2],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,y:1,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});HD[0].dmg=2;HD[1].dmg=1;HD[0].hot=.4;slash(1,1);floorCrack([0,0,0],1);chips(0,[0,.6,.6],[0,1,0],6);camTo(shotOf(),0);stepG(.02);draw();shatter(1,[0,.6,-1],[0,.5,-1],.6,0);HD[1].on=false;stepG(.02);draw();HD[0].s=.46;setPose(0,'pole');flagPose(0,1);FLG.on=true;FLG.k=1;draw();mode='boot';fresh();V.ray=0;V.ca=0;CM.k=null}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const again=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',again,true);
async function boot(){sndBtn();B.dataset.f=side()?'side':'face';const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['w0','w1','w2','tie','x2','x3','hit','hurt','kow','kol','win','los','m0a','m1a','m2a','m0b','m1b','m2b']){const i=new Image();i.onerror=again;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;
 // 两边的按钮和小图先在开机画面后面画两格，按「开打」那一下才不会顿
 const hv=$('halves');hv.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(t=>{hv.hidden=!PLAY.includes(mode);last=t;$('load').classList.add('off');frame(t)}))}
boot();
})();
