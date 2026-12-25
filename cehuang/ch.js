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
// ===== 题库：小问题、大问题。健康、好笑、一家人也能玩。每一题二十三个字以内；有「在座」的一个人玩的时候不出 =====
const QS=[`你有没有说过「快到了」，其实还没出门？
你有没有装睡，不想接电话？
你今天有没有洗头？
你有没有忘记过好朋友的生日？
你有没有假装听懂，其实完全没听懂？
你有没有认错人，还跟他聊了几句？
你有没有一双袜子穿两天？
你会不会把不爱吃的菜偷偷夹给别人？
你有没有偷吃过别人放在冰箱的东西？
你有没有在电影院睡着过？
你有没有对着镜子跟自己讲话？
你有没有迟到，然后说是塞车？
你有没有收到礼物，心里其实不喜欢？
你手机里是不是有一千张以上的自拍？
你有没有买了东西，跟家人说很便宜？
你有没有唱歌走音，还觉得自己很好听？
你会不会怕蟑螂？
你有没有怕黑，晚上不敢去厕所？
你有没有把掉在地上的东西捡起来照吃？
你有没有看戏看到哭，说是眼睛进沙？
你有没有假装在忙，其实在看手机？
你有没有故意已读不回？
你有没有说「我请客」，心里在后悔？
你有没有减肥第一天就放弃？
你有没有把闹钟关掉，再睡回去？
你有没有偷偷退出过群组？
你有没有把发出去的信息马上删掉？
你有没有没做功课，说是忘了带？
你有没有说「最后一集」，结果看到天亮？
你有没有跟猫猫狗狗讲过秘密？
你有没有把衣服穿反了出门？
你有没有走错厕所？
你会不会一边洗澡一边唱歌？
你有没有当面叫错别人的名字？
你有没有跟着大家笑，其实没听到笑话？
你有没有偷偷把最后一块吃掉？
你有没有假装不在家，不去开门？
你有没有对着导航生气？
你有没有手机拿在手上，还到处找手机？
你有没有戴着眼镜找眼镜？
你有没有把盐当成糖？
你有没有自己剪头发，剪到不敢出门？
你有没有在路上跌倒，马上装没事？
你有没有偷看过礼物，再包回去？
你有没有把衣服堆在椅子上一个月？
你会不会偷偷挖鼻孔？
你有没有在车上睡到流口水？
你有没有对着小宝宝用很奇怪的声音讲话？
你有没有把别人送的礼物转送出去？
你有没有说好吃，其实很难吃？
你有没有说「下次约」，其实不想约？
你有没有坐过站？
你有没有走到别人的车旁边一直按钥匙？
你有没有对着自动门挥手，假装有超能力？
你有没有把手机摔坏，说是它自己坏的？
你有没有偷偷给自己的照片修图？
你有没有给自己的动态按赞？
你会不会关了灯马上跳上床？
你有没有在别人面前装会，回家才查？
你有没有说不饿，然后一直吃别人的？
你有没有把别人的笑话当成自己的讲？
你有没有忘记自己把车停在哪里？
你有没有弄坏家里的东西，不敢说？
你有没有懒到叫外卖，叫的是楼下那一间？
你有没有穿错别人的拖鞋回家？
你有没有放屁，然后看着别人？
你有没有说「我没有生气」，其实很生气？
你有没有把电话静音，说没有听到？
你有没有吵完架，过后才想到怎么回？
你有没有为了拍照，把菜放到冷掉？
你有没有在超市试吃两次以上？
你有没有偷偷练过签名？
你有没有幻想过自己上台领奖？
你会不会怕打针？
你小时候有没有尿过床？
你有没有被自己的影子吓到？
你有没有把垃圾一直往下压，等别人去丢？
你有没有答应早睡，结果三点还没睡？
你有没有听到「慢慢吃」，回答「你也是」？
你有没有拿错别人的饮料来喝？
你有没有穿新衣服，忘记拆掉吊牌？
你有没有按错楼层，还假装是来找人的？
你有没有走进房间，忘记自己要拿什么？
你有没有自己在家跳舞，被人看到？
你有没有把自己锁在门外？
你有没有说「我不看那种戏」，其实看完了？
你会不会睡前还在想白天讲错的话？
你有没有不想去，就说肚子痛？
你有没有把信息发错人？
你有没有听自己的录音，觉得很奇怪？
你有没有偷偷调低冷气，再说不是你？
抢着买单的时候，你有没有故意抢得很慢？
你有没有只把自己修瘦，忘了修别人？
你有没有说「我认得路」，结果走错？
你有没有借了充电线，忘了还？
你有没有把零食藏在房间里？
你有没有看菜单看十分钟，还是点一样的？
你有没有假装手机没电，提早走？
你有没有半夜起来跟蚊子大战？
你有没有跟电视里的人讲话？
你有没有听歌听到自己当成主角？
你有没有写了很长的信息，又全部删掉？
你有没有把一件衣服买两个颜色，只穿一个？
你有没有排队排很久，才发现排错？
你有没有吃太辣，还说一点都不辣？
你有没有在镜子前面练习过怎么笑？
你有没有出门以后，又回去看门有没有锁？
你有没有把别人的背影当成朋友拍下去？
你有没有因为懒，把碗放到第二天才洗？
你有没有跟小孩玩游戏，故意不让他赢？`,
`在座有没有人，你以前不太喜欢？
你有没有讲过在座其中一个人的坏话？
在座谁唱歌，你觉得最难听？
你有没有偷看过别人的手机？
你有没有喜欢过好朋友喜欢的人？
你有没有同时喜欢过两个人？
你有没有想过把在座其中一个人删掉？
你有没有还留着以前对象的东西？
你有没有偷偷去看以前对象的动态？
你有没有跟家人说加班，其实去玩？
你有没有为了面子，说自己过得很好？
你有没有借了东西，故意不还？
你有没有把别人的秘密讲出去？
你有没有答应保密，十分钟后就讲出去？
你有没有考试的时候偷看过答案？
你有没有请假说生病，其实没有病？
你是不是觉得自己是在座最好看的？
你是不是觉得自己比老板聪明？
你有没有称赞别人好看，心里在笑？
你有没有做错事，推给别人？
你有没有因为妒忌，故意不按赞？
你手机里有没有在座某个人的丑照？
你有没有为了一个人，假装喜欢他喜欢的？
你有没有跟人表白，被拒绝过？
你有没有收到表白，假装没有看到？
你有没有说「我放下了」，其实没有？
你有没有为了见一个人，故意绕路走？
你有没有编故事，让自己听起来很厉害？
你是不是觉得在座有一个人很小气？
你今天其实是不是不太想来？
你有没有对长辈翻过白眼？
你手机里，有没有把谁的名字改得很好笑？
你有没有上班的时候偷偷睡觉？
你有没有当面说好，背后说不好？
你有没有为了赢，偷偷作弊？
你刚才玩游戏，有没有作弊？
你是不是觉得在座有人很爱吹牛？
你有没有嫌别人送的礼物太普通？
你有没有看一个人的动态，看到好几年前？
你有没有写过情书？
你有没有梦到过在座其中一个人？
你有没有说钱不重要，心里不是这样想？
你有没有发完脾气，才发现是自己错？
你是不是还欠一个人一句对不起？
你有没有为了一个人，删掉整本相册？
你有没有偷偷哭，被人发现？
你有没有故意让别人以为你有对象？
你有没有偷听过别人讲话？
你有没有看过别人的日记？
你有没有开过小号？
你有没有用小号给自己留言？
你是不是觉得在座有人今天穿得很奇怪？
你有没有答应别人的事，到现在还没做？
你有没有事情做完了，说还没做完？
你有没有吵架吵到一半，知道自己错了还在吵？
你有没有觉得朋友的对象配不上他？
你有没有劝过别人分手？
你有没有抢过别人的功劳？
你有没有说「不记得了」，其实记得很清楚？
你有没有偷偷试过别人的衣服或鞋子？
如果中了大奖，你会不会告诉在座的人？
你有没有装可怜，让别人帮你？
你有没有因为怕被骂，说了一个很大的谎？
你有没有把人拉黑，再偷偷放出来？
你有没有喜欢过自己的老师或同事？
你有没有在心里给在座的人排过名次？
你是不是觉得自己唱歌比在座每个人都好？
你有没有说「没关系」，其实一直记着？
你有没有把聊天记录截图给别人看？
你有没有被人截图过，到现在还记仇？
你有没有对两个人说过「你最特别」？
你有没有为了躲一个人，走另外一条路？
你最怕在座哪一个人知道你的秘密？
在座谁最可能把秘密讲出去？
在座谁最会装忙？
在座谁迟到最多次？
只能带在座一个人去荒岛，你带谁？
在座谁的眼光，你最不敢相信？
在座谁最应该换发型？
你今天讲过几次假话？
你上一次说谎，是跟谁说？
你是不是觉得这只神兽很像在座某个人？
你最后悔讲出口的一句话是什么？
你心里最佩服在座哪一个人？
在座谁，你第一次见面觉得他很凶？
在座谁煮的东西，你不敢吃第二次？
在座谁开车，你坐在旁边会怕？
跟在座谁单独吃饭，你会不知道讲什么？
在座谁的笑声最夸张？
在座谁答应过你的事，到现在还没做？
你有没有答应出来，出门前五分钟反悔？
你有没有骗过妈妈，说自己吃过了？
你有没有觉得自己被少夹了一块，没有讲？
你有没有把别人的主意说成是自己想的？
你有没有为了合照好看，叫朋友站后面？
你有没有因为一句话，气了一个星期？
你有没有觉得自己其实很难相处？
你有没有明明想他，却说只是刚好经过？
你有没有假装不认识在座其中一个人？
你有没有在朋友面前，把自己的年龄说小？
你有没有偷偷羡慕在座其中一个人？
你有没有嘴上说恭喜，心里酸酸的？
你有没有跟对象说在睡觉，其实在外面？
你有没有收到长长的信息，只看了第一句？
你有没有为了不想还东西，说已经不见了？
你有没有在群组里骂人，才发现他也在？`].map(s=>s.split('\n'));
/*<node*/if(typeof module!=='undefined')module.exports=QS;/*node>*/
// ===== 画面 1：底子（从「醒狮采青」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具 =====
// 坐标：x 向右，y 向上，z 朝镜头；原点是神兽前排牙齿咬合的地方，也是珠子、手指的位子
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（炸开的光、宫门里的光……） ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform vec2 uRg;uniform sampler2D uNz,uEv;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xy;if(d.z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.4375+.5;}
vec3 env(vec3 d,float f){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;return textureLod(uEv,oc(d),min(log2(1.+f*50.),5.)).rgb*4.*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.3;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
vec2 sm(vec2 p){return textureLod(uNz,p,2.8).xy-.5;}
vec3 trs(vec3 p,vec3 w){return textureLod(uNz,p.yz,2.8).xyz*w.x+textureLod(uNz,p.zx,2.8).xyz*w.y+textureLod(uNz,p.xy,2.8).xyz*w.z-.5;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。湿湿的夜里：左右两盏大红灯笼，左上一盏暖白的庙灯，后面两边和头顶是冷的月光（轮廓）
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec3 env0(vec3 d,float f){
 vec3 L=mix(vec3(.040,.0155,.0080),vec3(.0110,.0125,.0190),smoothstep(-.70,.20,d.y));
 L+=vec3(1.,.80,.56)*.200*bx(d,-6.,16.,vec2(1.25,.85),.55+f);              // 正面一大片很淡的暖光：青铜的颜色靠它出来
 L+=vec3(1.,.90,.74)*3.5*bx(d,-29.,46.,vec2(.31,.20),.05+f);           // 左上：庙檐下那盏暖白的灯
 L+=vec3(1.,.86,.66)*.52*bx(d,-20.,13.,vec2(.12,.34),.10+f);          // 它底下淡淡的一片
 L+=vec3(1.,.27,.070)*4.6*bx(d,-68.,10.,vec2(.22,.30),.06+f)+vec3(1.,.62,.26)*3.0*bx(d,-68.,8.,vec2(.075,.12),.05+f);   // 左边的红灯笼，中间比较亮
 L+=vec3(1.,.25,.062)*4.3*bx(d,63.,2.,vec2(.20,.28),.06+f)+vec3(1.,.60,.24)*2.8*bx(d,63.,0.,vec2(.070,.11),.05+f);      // 右边的
 L+=vec3(.95,.97,1.)*2.6*bx(d,33.,27.,vec2(.030,.44),.03+f);          // 右前一条细的
 L+=vec3(.40,.62,1.)*3.0*bx(d,-124.,22.,vec2(.13,.60),.05+f)+vec3(.42,.64,1.)*3.2*bx(d,121.,26.,vec2(.13,.60),.05+f);   // 两边后面：冷的轮廓光
 L+=vec3(.50,.68,1.)*1.9*bx(d,180.,60.,vec2(.70,.13),.07+f)+vec3(1.,.88,.70)*1.15*bx(d,4.,74.,vec2(.50,.07),.05+f);      // 头顶
 L+=vec3(1.,.30,.09)*.42*bx(d,-22.,-46.,vec2(.50,.17),.18+f)+vec3(1.,.42,.15)*.30*bx(d,40.,-38.,vec2(.34,.14),.18+f);      // 湿的地上反上来的红光
 return L;}
void main(){vec2 p=(u*2.-1.)/.875;if(abs(p.x)>1.)p=vec2(sign(p.x)*2.-p.x,-p.y);if(abs(p.y)>1.)p=vec2(-p.x,sign(p.y)*2.-p.y);float z=1.-abs(p.x)-abs(p.y);if(z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=vec4(env0(normalize(vec3(p.x,p.y,z)),uF)*.25,1.);}`;
// 影子：一张，只包住看得到的那一小块
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.006||s.y<.004||s.x>.994||s.y>.996||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(S,.0020+.0030*(1.-nl),sf);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1)*so;
 c+=s.alb*(mix(vec3(.105,.045,.030),vec3(.098,.100,.118),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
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
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uWv,uMb;uniform vec2 uRc,uSc;uniform float uSk,uFd,uBr;
const vec3 BM[7]=vec3[7](vec3(.56,.105,1.),vec3(.03,.060,.55),vec3(-.52,.150,.95),vec3(-1.22,.080,.60),vec3(2.66,.120,.90),vec3(-2.90,.070,.60),vec3(-2.36,.145,1.));   // 每一束：往哪个方向、多宽、多亮
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
 if(uRad>.001||uMb.z>.0005){vec2 d=(u-uRc)*uRad*smoothstep(.10,.55,length((u-uRc)*vec2(uAs,1.))/max(uAs,1.));float e=u.y-uMb.y;d.y+=sign(e)*smoothstep(0.,.045,abs(e))*(e<0.?uMb.z:uMb.w);float j=h21(gl_FragCoord.xy+fract(uT*7.)*83.),W=0.;c=vec3(0.);for(int i=0;i<22;i++){float f=(float(i)+j)/22.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;
 if(uSk>.001){vec2 p=(u-uSc)*vec2(uAs,1.);float d=length(p),q=max(d-uBr,0.),an=atan(p.y,p.x),s=0.;for(int i=0;i<7;i++){float f=float(i),t=an-BM[i].x-.040*sin(uT*.41+f*2.1);t=abs(mod(t+3.14159265,6.2831853)-3.14159265)/BM[i].y;s+=smoothstep(1.,.15,t)*(.55+.45*smoothstep(.55,.1,abs(t-.25)))*BM[i].z*(.80+.20*sin(uT*(.9+.17*f)+f*1.9));}
  s*=.45+.95*smoothstep(.25,.80,vn(vec2(an*9.,d*7.-uT*.22))*.6+vn(vec2(an*23.+uT*.13,d*13.-uT*.31))*.4);
  c+=vec3(1.,.66,.26)*uSk*smoothstep(uBr*.90,uBr*1.30,d)*(s*(.62*exp(-q*13.)+.22*exp(-q*4.6))+.50*exp(-q*46.));}
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=tm(c);{float y=max(c.r,max(c.g,c.b)),w=smoothstep(.02,.30,(c.r-c.b)/(y+.02))*step(c.b,c.g)*(1.-smoothstep(.04,.55,y));c*=mix(vec3(1.),vec3(1.05,.875,.70),w);}c=pow(c,vec3(1./2.2));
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
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PRD=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0,pl:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){if(BS.still)dt*=.06;for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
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
// 名牌上的字（白的是字，会变成凹下去填金）。长的名字分两行
const TXW=1024,TXH=452,FNT='"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
function tabCv(t){const[c,k]=cv2(TXW,TXH),A=[...(t||'')],wd=a=>a.reduce((s,h)=>s+(/[\u2e80-\uffff]/.test(h)?1:.58),0);let L=[A];if(wd(A)>4.6&&A.length>3){let i=1;while(i<A.length-1&&wd(A.slice(0,i))<wd(A)/2-.3)i++;L=[A.slice(0,i),A.slice(i)]}
 const n=L.length;let z=n>1?172:250;const F=v=>'900 '+v+'px '+FNT;for(const l of L){k.font=F(z);const w=k.measureText(l.join('')).width+l.length*z*.05;if(w>TXW*.76)z=Math.max(60,Math.floor(z*TXW*.76/w))}k.font=F(z);k.textBaseline='middle';k.textAlign='left';k.lineWidth=z*.028;
 L.forEach((l,i)=>{const W=l.map(h=>k.measureText(h).width+z*.05),s=W.reduce((a,b)=>a+b,0);let x=TXW/2-s/2+z*.025;const y=TXH*.505+(i-(n-1)/2)*z*1.06+z*.03;l.forEach((h,j)=>{k.strokeText(h,x,y);k.fillText(h,x,y);x+=W[j]})});return c}

const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 神兽：每个顶点跟一根骨头。鼻孔会张、上唇会皱、脸颊会笑，鬃毛和胡子跟着甩 ——
const NBN=24;
const VBE=f=>HEAD+OCD+`uniform vec4 uBn[${NBN*3}],uMo,uNs;uniform vec3 uSw,uSj,uWp;in vec3 aP;in vec2 aN;in vec4 aC;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;'}
void main(){int b=int(aC.z*255.+.5);float q=floor(aC.y*255.+.5),m=floor(q/32.);vec3 p=aP;
 if(b==0){float s=p.x<0.?-1.:1.;vec3 a=vec3(p.x*s,p.yz);
  {vec3 d=a-uNs.xyz;float w=exp(-dot(d,d)*52.);p+=vec3(d.x*s,d.y*.85,0.)*w*uMo.x*1.05+vec3(0.,.016,.012)*w*uMo.x;}
  {vec3 d=a-vec3(.25,.24,.44);float w=exp(-dot(d,d)*15.);p+=vec3(0.,.060,.020)*w*uMo.y;}
  {vec3 d=a-vec3(.72,.40,.14);float w=exp(-dot(d,d)*8.);p+=vec3(.025*s,.070,.035)*w*uMo.z;}
  {vec3 d=a-vec3(.93,.13,.20);float w=exp(-dot(d,d)*13.);p+=vec3(.050*s,-.014,.058)*w*uNs.w;}
  float r=length(p.xy-vec2(0.,.35)),w=smoothstep(.02,-1.0,p.z)*smoothstep(.88,1.35,r);if(w>0.){float g=atan(p.y-.35,p.x);p+=w*(uSw+vec3(.030*sin(uMo.w*1.1+g*3.),.026*sin(uMo.w*.93+g*4.+1.7),.02*sin(uMo.w*.8+g*2.)));}}
 else if(b==1){float w=smoothstep(-.60,-1.12,p.y);if(w>0.)p+=w*(uSj+vec3(.022*sin(uMo.w*1.25+p.x*5.),0.,.020*sin(uMo.w*1.05+p.x*3.+1.)));}
 vec4 l=vec4(p,1.),r0=uBn[b*3],r1=uBn[b*3+1],r2=uBn[b*3+2];if(b==12||b==19){float k=smoothstep(.02,.36,distance(vec3(abs(p.x),p.yz),uWp));r0=mix(uBn[b*3-3],r0,k);r1=mix(uBn[b*3-2],r1,k);r2=mix(uBn[b*3-1],r2,k);}vec3 w=vec3(dot(r0,l),dot(r1,l),dot(r2,l));
 ${f?'':`vec3 n=octd(aN);vL=aP;vW=w;vN=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=b;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 青铜 1 金 2 牙 3 嘴里 4 眼珠 5 瞳孔 6 玉 7 深色凹线
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;out vec4 o;
uniform vec4 uBn[${NBN*3}],uTh,uEy,uGw,uLd;uniform vec3 uThC,uEc;uniform float uHot,uSun;uniform sampler2D uTx;
vec3 r0,r1,r2;vec3 toW(vec3 n){return vec3(dot(r0,n),dot(r1,n),dot(r2,n));}vec3 toL(vec3 v){return r0*v.x+r1*v.y+r2*v.z;}
// 一颗会照人的球（喉咙里的火）在湿湿的面上的倒影
vec3 sph(vec3 w,vec3 R,float ro,vec3 p,float r,vec3 c){vec3 d=p-w;float t=dot(d,R);if(t<=0.)return vec3(0.);float q=length(d-R*t),e=t*ro*.6+r*.1,k=r+e*.5;return c*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}
vec3 amb(vec3 N){return mix(vec3(.105,.040,.026),vec3(.100,.102,.118),N.y*.5+.5)*uAmb;}
void main(){r0=uBn[vB*3].xyz;r1=uBn[vB*3+1].xyz;r2=uBn[vB*3+2].xyz;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),al=0.;int m=int(vM+.5);
 if(m==0||m==7){ // 老青铜：青黑底，凹处一点铜绿，凸的地方磨得发亮；雾气打湿的地方特别亮
  float a=tw(vL*.47+.13,w3),b=tw(vL*1.55+.3,w3),g=tw(vL*6.1,w3),wt=smoothstep(.47,.60,tw(vL*.66+vec3(.0,.61,.37),w3));vec3 f1=tri(vL*1.7,w3)-.5,f2=trs(vL*.6,w3);float tx=0.;vec3 bb=B+f1*mix(.075,.020,wt)+f2*.055;
  if(vB>20&&B.z>.55){vec2 q=vL.xy/vec2(.95,.42)+.5;vec4 t=texture(uTx,vec2(q.x,1.-q.y));tx=smoothstep(.40,.62,t.b);bb.xy+=(t.rg-.5)*vec2(1.,-1.)*1.5;A*=1.-.55*smoothstep(.10,.55,t.a)*(1.-tx);}
  float low=clamp(cc*1.9+2.0*(1.-A)*(1.-A)+1.7*(a-.45),0.,1.),vg=smoothstep(.16,.55,low+1.1*(b-.5)),hi=clamp(cx*1.05+.75*smoothstep(.50,.62,a)*A*A-.4*cc,0.,1.);vec3 n=toW(normalize(bb)),F0=mix(vec3(.200,.170,.128),vec3(.72,.515,.270),hi)*(1.-.62*cc);if(m==7){F0*=.30;vg*=.35;}
  float ro=mix(.33+.26*(g-.5)-.13*cx,.105,wt*.72);gK=vec3(.014,.0095,.0068);gE=vec3(.60,.78,1.);c=gold(n,V,vW,vS,F0,ro,A,1.6);
  if(vg>.01){Sf s;s.alb=mix(vec3(.026,.180,.138),vec3(.075,.330,.262),smoothstep(.35,.70,b));s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=mix(.66,.24,wt);s.ao=A;c=mix(c,lit(s,vW,vS,1.6),vg*.84);}
  if(tx>.01){gK=vec3(.050,.0150,.0022);gE=vec3(1.,.80,.46);c=mix(c,gold(n,V,vW,vS,vec3(1.,.655,.215),.20,1.,1.6)*1.25+vec3(1.,.55,.16)*.045,tx);}
  if(vB<2)c*=mix(.10,1.,smoothstep(-1.42,-.18,vL.z));}
 else if(m==1){ // 金：错金的云纹、眉毛、角、长须、边
  vec3 f1=tri(vL*1.9,w3)-.5,f2=trs(vL*.7,w3),n=toW(normalize(B+f2*.050+f1*.022)),F0=vec3(1.,.660,.222);float pat=clamp((1.-A)*.95+cc*1.05,0.,1.);F0=mix(F0,F0*vec3(.20,.105,.045),pat);c=gold(n,V,vW,vS,F0,mix(.145,.42,pat),A,1.6)*(1.+.38*cx);
  if(vB==20){c=c*(1.-.6*uSun)+vec3(1.,.44,.09)*(uHot*.10+uSun*.85);al=uSun*.5;}
  else if(vB<2){float e=length(vW-vec3(0.,0.,.2)),k=smoothstep(uGw.y,uGw.y-.45,e),q=(vL.x+vL.y*.7-uGw.w)*5.;c+=vec3(1.,.54,.15)*(uGw.x*k*(1.05+.5*cx)+uGw.z*exp(-q*q))*(1.-.6*pat);c*=mix(.12,1.,smoothstep(-1.42,-.18,vL.z));}
  else if(vB<20)c+=vec3(1.,.54,.15)*uGw.x*.10*(1.-pat);}
 else if(m==2){ // 牙：老象牙，牙根黄、缝里深，尖的地方会透光；湿的
  bool up=vB==3;float st=tw(vL*vec3(2.7,.40,2.7)+.2,w3),b=tw(vL*1.2+.6,w3),rt=up?smoothstep(-.02,.32,vL.y):smoothstep(.02,-.32,vL.y),dk=clamp(cc*.75+1.15*(1.-A)*(1.-A)+rt*rt*.14,0.,1.);
  vec3 bs=mix(vec3(.96,.935,.850),vec3(.82,.700,.480),clamp(rt*.40+.9*(st-.5)+.5*(b-.5),0.,1.));bs=mix(bs,vec3(.300,.165,.085),dk);vec3 n=toW(normalize(B+trs(vL*vec3(2.2,.5,2.2),w3)*.16+(tri(vL*3.,w3)-.5)*.035)),R=reflect(-V,n);
  float nl=max(dot(n,uKey),0.),sh=shadow(vS,.0018+.003*(1.-nl),1.7),wr=max((dot(n,uKey)+.35)/1.35,0.),so=clamp(pow(nv+A,.45)-1.+A,0.,1.);
  c=bs*(uKeyC*wr*mix(vec3(.36,.325,.290),vec3(1.),sh)*.36+mix(amb(n),vec3(.128,.126,.118)*uAmb,.80)*A*1.75+dif(vW,n)*.55*A);
  {vec3 d=uTh.xyz-vW;float q=dot(d,d);c+=bs*vec3(1.,.62,.36)*uThC*(.16+.84*pow(1.-nv,1.6))*.62/(q+.25)*(.35+.65*A);}   // 喉咙里的光从牙缝、牙边透过来
  c+=bs*vec3(1.,.66,.40)*pow(1.-nv,2.2)*(uKeyC*.030*sh+.035*uAmb)*A;
  c+=(.045+.62*fr)*(env(R,.055)*1.45*so+lan(vW,R,.10)*2.2*A)+uKeyC*nl*sh*min(ggx(max(dot(n,normalize(V+uKey)),0.),.17),14.)*.055;}
 else if(m==3){ // 嘴里：暗红、湿亮，越里面越黑，喉咙里一点火光
  bool tg=vB==5;float b=tw(vL*1.35,w3),g=tw(vL*6.,w3),dp=smoothstep(.12,-1.10,vL.z),kp=mix(1.,.07,dp);vec3 q=(tri(vL*(tg?6.4:2.6),w3)-.5)*(tg?.34:.13)+trs(vL*1.3,w3)*.20,n=toW(normalize(B+q)),R=reflect(-V,n);
  vec3 bs=mix(vec3(.205,.0085,.0105),vec3(.430,.052,.046),clamp(cx*.9+1.7*(b-.44),0.,1.))*(1.-.65*cc)*(.60+.80*g);if(tg)bs=mix(bs,vec3(.46,.085,.072)*(.6+.8*g),.55*smoothstep(-.34,-.12,vL.y));
  float nl=max(dot(n,uKey),0.),sh=shadow(vS,.0020+.003*(1.-nl),2.2),wr=max((dot(n,uKey)+.30)/1.30,0.),so=clamp(pow(nv+A,.40)-1.+A,0.,1.)*mix(1.,.16,dp);
  c=bs*(uKeyC*wr*mix(vec3(.050,.020,.018),vec3(1.),sh)*.32*mix(1.,.45,dp)+amb(n)*A*A*kp*.85+dif(vW,n)*1.4*A*mix(1.,.5,dp));
  {vec3 d=uTh.xyz-vW;float q2=dot(d,d),i=inversesqrt(q2),wl=max(dot(n,d*i)*.72+.28,0.);c+=(bs*1.35+vec3(.030,.006,.003))*uThC*wl/(q2*1.5+.07)*(.25+.75*A);}
  c+=vec3(.55,.030,.022)*pow(1.-nv,2.)*(uKeyC*.018*sh+.020*uAmb)*A*kp;
  c+=(.048+.62*fr)*(env(R,.075)*vec3(1.,.74,.66)*1.6*so+lan(vW,R,.13)*2.4*A*mix(1.,.4,dp)+sph(vW,R,.15,uTh.xyz,.21,uThC*1.5)*A)+uKeyC*nl*sh*min(ggx(max(dot(n,normalize(V+uKey)),0.),.20),14.)*.050;
  al=uSun*.30*smoothstep(-.02,-.35,vL.z)*(.4+.6*dp);}
 else if(m==4||m==5){ // 眼睛：琥珀，湿的，外面一层透明的角膜；瞳孔是竖的，会缩会放；暗的地方自己微微发亮
  vec3 n=normalize(vL-vec3(vL.x<0.?-uEc.x:uEc.x,uEc.yz)),v=toL(V);vec2 q=n.xy;float ir=smoothstep(.70,.76,n.z);if(n.z>.66){vec3 rr=refract(-v,n,.745);float t=(n.z-.70)/max(-rr.z,.12);q=mix(n.xy,n.xy+rr.xy*max(t,0.),ir);}
  float r=length(q),an=atan(q.y,q.x)/6.28318;float s1=textureLod(uNz,vec2(an*3.,r*.16+.1),1.).w,s2=textureLod(uNz,vec2(an*9.,r*.30+.6),.6).w,st=smoothstep(.34,.66,s1*.45+s2*.55),pu=uEy.x;
  vec2 e=q/vec2(mix(.085,.40,pu),mix(.52,.45,pu));float pl=length(e),pp=smoothstep(1.05,.95,pl)*(1.-uEy.y),lm=smoothstep(.55,.70,r);
  vec3 bs=mix(vec3(1.,.600,.085),vec3(.66,.200,.010),smoothstep(.16,.62,r))*(.34+1.05*st);bs=mix(bs,vec3(1.,.80,.30)*(.6+.7*st),.65*exp(-pow(max(pl-1.,0.)*2.4,2.)));bs*=1.-.90*lm;
  float vn2=smoothstep(.030,.004,abs(texture(uNz,n.xy*vec2(.62,.95)+.3).w-.5))*smoothstep(.76,.96,r);vec3 sc=mix(vec3(.60,.475,.290),vec3(.42,.075,.030),vn2*.55)*(1.-.50*smoothstep(.84,1.,r));bs=mix(sc,bs,ir);
  float ph=atan((vW.y-uLd.w),max(vW.z-uLd.z,.001)),sd=vL.x<0.?uLd.x:uLd.y,cs=1.-.62*(1.-uEy.y)*smoothstep(sd-.36,sd+.04,ph);  // 上眼皮压下来的影子
  float nl=max(dot(N,uKey),0.),sh=shadow(vS,.0030,1.8);vec3 R=reflect(-V,N);float ks=.55+.75*clamp(dot(q,-toL(uKey).xy)*1.6+.35,0.,1.);
  c=bs*(1.-pp*ir)*(uKeyC*(nl*.75+.25)*mix(.12,1.,sh)*.33*ks+amb(N)*A*1.2+dif(vW,N)*1.4)*cs;c+=vec3(1.,.44,.055)*uHot*ir*(1.-pp)*(1.-lm)*(.10+.50*st+.42*exp(-pow(max(pl-1.,0.)*2.2,2.)))*(.40+.60*cs)*(1.+1.2*uEy.y);
  c+=(.055+.75*fr)*(env(R,.02)*1.75*mix(cs,1.,.45)+lan(vW,R,.05)*2.4)+uKeyC*nl*sh*min(ggx(max(dot(N,normalize(V+uKey)),0.),.085),30.)*.11;}
 else{ // 玉：半透明，云一样的絮；从里面亮起来，最后变成小太阳
  vec3 rl=refract(-toL(V),B,.69);float n1=tw((vL+rl*.06)*1.5,w3),n2=tw((vL+rl*.15)*2.7+.4,w3),cl=smoothstep(.34,.70,n1*.6+n2*.4);vec3 bs=mix(vec3(.016,.150,.088),vec3(.24,.60,.41),cl),n=toW(normalize(B+trs(vL*1.6,w3)*.05)),R=reflect(-V,n);
  float nl=max(dot(n,uKey),0.),sh=shadow(vS,.0024,1.8),wr=max((dot(n,uKey)+.5)/1.5,0.);
  c=bs*(uKeyC*wr*mix(.22,1.,sh)*.30+amb(n)*A*1.1+dif(vW,n)*1.1)+mix(vec3(.012,.285,.150),vec3(.36,1.,.66),cl)*uHot*(.045+.46*pow(nv,2.1))*A+vec3(.10,.55,.32)*pow(1.-nv,2.4)*(.05+.10*uHot);
  c+=(.045+.70*fr)*(env(R,.04)*1.5+lan(vW,R,.08)*1.6*(1.-uSun))*A+uKeyC*nl*sh*min(ggx(max(dot(n,normalize(V+uKey)),0.),.12),24.)*.07;
  vec3 su=mix(vec3(1.,.34,.040),vec3(1.,.78,.36),pow(nv,1.3)*(.40+.75*cl))*(1.05+5.2*pow(nv,1.9)*(.26+.98*cl));c=mix(c,su,smoothstep(0.,.7,uSun)*(.35+.65*uSun));al=uSun;}
 o=vec4(keep(c)*uDim,al);}`;
// —— 喉咙最里面的火：暗暗的，跟着呼吸明灭 ——
const VTH=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uTh;out vec2 u;void main(){u=aP*2.-1.;gl_Position=uVP*vec4(uTh.xyz+vec3(u*uTh.w,-.10),1.);}`,
 FTH=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uThC;uniform float uT,uDim,uSun;void main(){float r=length(u);float n=texture(uNz,u*.20+vec2(uT*.008,-uT*.045)).w*.6+texture(uNz,u*.52+vec2(-uT*.02,-uT*.10)).w*.4,h=smoothstep(.36,.66,n+.16*(1.-r)),k=exp(-r*r*2.4);vec3 c=uThC*(k*(.08+.95*h*h)+.012)+vec3(.0040,.0013,.0010);o=vec4(c*uDim,uSun*.45*k);}`;
// —— 倒数的金圈：永远朝镜头 ——
const VRG=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uP;uniform vec3 uX,uY;out vec2 u;void main(){u=aP;float a=aP.x*6.2831853,r=uP.w+(aP.y*2.-1.)*.085;gl_Position=uVP*vec4(uP.xyz+(uX*sin(a)+uY*cos(a))*r,1.);}`,
 FRG=HEAD+NOI+`in vec2 u;out vec4 o;uniform vec4 uK;uniform float uT;void main(){float y=(u.y*2.-1.)*.085,w=max(fwidth(y),.0004),e=uK.x-u.x,on=smoothstep(-.0006,.0006,e),d=abs(y);
 float tr=smoothstep(.0052+w,.0052-w,d),ln=smoothstep(.0135+w,.0135-w,d),z=sqrt(max(1.-d*d/(.0135*.0135),0.)),n=.86+.14*sin(u.x*60.-uT*5.),hd=exp(-abs(e)*70.)*step(0.,e+.004);
 vec3 c=vec3(.24,.105,.028)*tr*(1.-on)*.8;c+=on*(ln*mix(vec3(.85,.36,.07),vec3(1.,.80,.40),z*z)*(1.05+1.5*z*z)*n+vec3(1.,.44,.10)*exp(-d*46.)*.30);
 {float a=e*6.2831853*.40,q=length(vec2(a,y));c+=vec3(1.,.78,.42)*(exp(-q*q*2600.)*5.+exp(-q*34.)*.75)*step(.003,uK.x);}
 float b=max(tr*.55,on*ln),eg=smoothstep(1.,.62,abs(u.y*2.-1.));o=vec4(c*uK.y*eg,b*uK.y);}`;
// —— 背后：夜里的庙门口。画在小张里，放大就是糊的（景深） ——
const FCL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uCam,uF,uR,uU;uniform vec4 uPj,uFg;uniform float uT,uK,uLk;
const vec3 LA=vec3(-1.66,2.02,-4.2),LB=vec3(1.70,1.86,-4.0);
vec3 lit2(vec3 p,vec3 n,vec3 al){vec3 a=LA-p,b=LB-p;float x=dot(a,a),y=dot(b,b);return al*(vec3(1.,.36,.13)*(max(dot(n,a)*inversesqrt(x)*.8+.2,0.)/(x*.42+.5)+max(dot(n,b)*inversesqrt(y)*.8+.2,0.)/(y*.42+.5))*1.15*uLk+vec3(.020,.026,.045));}
// 一盏大红灯笼（失焦）
vec3 lampB(vec3 d,vec3 L,float s){vec3 q=L-uCam;float t=dot(q,d);vec3 v=(uCam+d*t-L)/s;v.y*=1.12;float r=length(v),k=smoothstep(.60,.44,r),cp=smoothstep(.36,.44,abs(v.y));vec3 c=mix(vec3(1.,.085,.018),vec3(1.,.30,.07),exp(-r*r*7.))*(.55+1.35*exp(-r*r*9.))*k*(1.-.82*cp);c+=vec3(1.,.55,.16)*.18*k*cp;
 float ts=smoothstep(.075,.03,abs(v.x))*smoothstep(-1.12,-1.0,v.y)*smoothstep(-.50,-.60,v.y);c+=vec3(.85,.10,.022)*ts*.32;return(c+vec3(1.,.17,.040)*.060*exp(-r*2.1))*uLk;}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y),c;
 // 朱红的大门、一排一排金钉
 float t=(-6.4-uCam.z)/d.z;vec3 p=uCam+d*t;{float ax=abs(p.x),w=texture(uNz,p.xy*vec2(.13,.02)).w;vec3 al=vec3(.300,.0185,.0115)*(.55+.9*w);vec3 n=vec3(0.,0.,1.);
  al*=1.-.85*smoothstep(.075,.02,ax);al*=mix(1.,.55,smoothstep(.07,.03,abs(ax-2.46)));float fm=smoothstep(2.46,2.56,ax);al=mix(al,vec3(.20,.012,.008),fm);c=lit2(p,n,al);
  vec2 g=vec2(ax-.42,p.y-.12)/.60;vec2 i=floor(g+.5);g=(g-i)*.60;if(i.x>=0.&&i.x<=3.){float r=length(g),k=smoothstep(.150,.105,r);vec3 m=normalize(vec3(g.x*sign(p.x),g.y,.085));c*=1.-.45*smoothstep(.24,.15,length(g+vec2(0.,.045)))*(1.-k);c=mix(c,lit2(p,m,vec3(.80,.44,.14)),k);}
  // 门环
  {vec2 h=vec2(ax-.62,p.y+.62);float r=length(h);c=mix(c,lit2(p,normalize(vec3(h.x*sign(p.x)*1.5,h.y*1.5,.3)),vec3(1.,.55,.17)*1.1),smoothstep(.34,.28,r));c=mix(c,lit2(p,n,vec3(1.,.55,.17)*1.3),smoothstep(.055,.025,abs(length(h+vec2(0.,.34))-.27))*step(h.y,-.12));}
  // 门楣：暗暗的彩画
  float up=smoothstep(3.10,3.22,p.y);if(up>0.){float k=smoothstep(.10,.02,abs(p.y-3.34));vec3 a=mix(vec3(.010,.026,.036),vec3(.16,.085,.026),k*.6);c=mix(c,lit2(p,n,a)*.5,up);}}
 // 两根大柱子
 for(int s=0;s<2;s++){float sx=s==0?-1.:1.;vec2 o2=vec2(uCam.x-sx*3.25,uCam.z+5.2),e=d.xz;float a=dot(e,e),b=dot(o2,e),h=b*b-a*(dot(o2,o2)-.30);if(h>0.){float tt=(-b-sqrt(h))/a;vec3 w=uCam+d*tt;vec3 n=normalize(vec3(w.x-sx*3.25,0.,w.z+5.2));vec3 al=vec3(.27,.015,.009);if(abs(w.y-1.25)<.10||abs(w.y+1.7)<.12)al=vec3(.62,.34,.11);c=mix(c,lit2(w,n,al)*1.1+vec3(.10,.16,.28)*.10*pow(1.-abs(n.z),3.),smoothstep(0.,.05,h));}}
 // 湿的石板地：门和灯笼的倒影
 if(d.y<-.002){float t2=(-2.35-uCam.y)/d.y;if(t2<t){vec3 w=uCam+d*t2;float n=texture(uNz,w.xz*.31).w,wt=smoothstep(.40,.60,texture(uNz,w.xz*.09+.4).w),j=smoothstep(.05,.02,min(abs(fract(w.x*.62)-.5)/.62*2.,abs(fract(w.z*.62+.5*step(.5,fract(w.x*.31)))-.5)/.62*2.));vec3 f=vec3(0.);vec3 R=vec3(d.x,-d.y,d.z);for(int i=0;i<2;i++){vec3 L=i==0?LA:LB,e=L-w;float a=dot(e,R),hx=(w.x+R.x*a-L.x)/(.55+.3*n),hy=(w.y+R.y*a-L.y)/1.9;f+=vec3(1.,.20,.045)*1.0*exp(-hx*hx-hy*hy)*uLk;}
  vec3 g=lit2(w,vec3(0.,1.,0.),vec3(.055,.050,.055)*(.5+n))*1.2+f*mix(.10,.55,wt)*(.35+.65*smoothstep(0.,-.35,d.y));g*=1.-.6*j;c=mix(c,g,smoothstep(0.,.10,t-t2));}}
 c+=lampB(d,LA,1.)+lampB(d,LB,1.);
 // 香：两层慢慢往上飘的烟，灯笼照亮
 for(int i=0;i<2;i++){float z=i==0?-3.3:-2.1,tt=(z-uCam.z)/d.z;vec2 w=(uCam+d*tt).xy;float fi=float(i),wp=texture(uNz,w*vec2(.055,.050)+vec2(.3*fi,-uT*.006)).w-.5;vec2 s=w*vec2(.20,.075)+vec2(wp*.55+fi*.37,-uT*(.014+.006*fi));float n=texture(uNz,s).w*.65+texture(uNz,s*2.3+vec2(.1,-uT*.010)).w*.35,m=smoothstep(.44,.74,n)*uFg.w*(i==0?.62:.42)*smoothstep(3.4,1.4,w.y);vec3 a=vec3(w,z)-LA,b=vec3(w,z)-LB;vec3 l=vec3(1.,.27,.085)*(1./(dot(a,a)*.6+.9)+1./(dot(b,b)*.6+.9))*.34*uLk+vec3(.030,.036,.052);c=mix(c,l,min(m,.85));}
 // 香炉里几点红火
 for(int i=0;i<7;i++){float k=float(i);vec3 L=vec3((k-3.)*.62+.13*sin(k*3.7),-1.30+.10*sin(k*2.1),-2.6),e=L-uCam;float a=dot(e,d);vec3 v=uCam+d*a-L;float r=length(v),fk=.72+.28*sin(uT*(1.3+.2*k)+k*2.);c+=vec3(1.,.16,.030)*(1.2*smoothstep(.062,.040,r)+.045*exp(-r*7.))*fk;}
 o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=textureLod(uS,u+vec2(x,y)*uP*1.5,1.).rgb*(2.-abs(float(x)))*(2.-abs(float(y)));o=vec4(c/16.*uK,0.);}`;
// ===== 画面 3：神兽怎么动、画一格 =====
// ——— 给 4-game.js、5-ui.js 用的（说明在 画面.md） ———
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG','bP','bN','bC','bD','bE','aQ'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,.4,7.2],tgt:[0,.25,0],fov:.62,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.32],ca:0,vig:.46,sat:1.05,ray:0,wv:[0,0,0,0],wind:.12,fog:.5,vp:null,rg:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const BS={on:false,op:0,yaw:0,pit:0,rol:0,y:0,look:[0,0],lu:[0,0],ld:0,br:[0,0],ear:0,tg:0,hot:.5,gl:.25,gc:[1,.34,.10],sn:0,still:0,t:0};
const BL={on:false,p:[0,0,0],r:.24,hot:.2,sun:0,ring:0,sh:0};
const TB={on:false,p:[0,0,.5],yaw:0,k:0},LK={k:1};let TBX='';
// 名牌上刻的名字
function tabText(t){if(t===TBX&&G.tx)return;TBX=t;if(!gl||!G.ok)return;const o=G.tx;G.tx=relief(tabCv(t),TXW,TXH,2.6,gl.CLAMP_TO_EDGE,G.prl);if(o)gl.deleteTexture(o)}
function sweep(){}
function stepG(dt){}

// —— 神兽的骨头 ——
// 有弹性的点：跟着 p 走，会晚一点、会晃回来。回传差多少
class Lag{constructor(k,c,mx){this.k=k;this.c=c;this.mx=mx;this.x=null;this.v=[0,0,0];this.o=[0,0,0]}
 step(p,dt){if(!this.x||V3.len(V3.sub(p,this.x))>1.4){this.x=p.slice();this.v=[0,0,0];this.o=[0,0,0];return this.o}const n=Math.max(1,Math.ceil(dt/.006)),h=dt/n,p0=this.p0||p;for(let i=0;i<n;i++)for(let j=0;j<3;j++){const t=mix(p0[j],p[j],(i+1)/n);this.v[j]+=((t-this.x[j])*this.k-this.v[j]*this.c)*h;this.x[j]+=this.v[j]*h}
  let o=V3.sub(this.x,p);const l=V3.len(o);if(l>this.mx){o=o.map(v=>v*this.mx/l);this.x=V3.add(p,o)}this.p0=p.slice();return this.o=o}}
const BI={};                                                       // 骨头名 → 第几根
const LIM={lu:1.36,ld:.95,br:[.105,.125,.32],ear:.38,eye:[.52,.40],tg:.16,sd:-.42};   // 每样东西最多转多少（开机时照模型档里的 lim）
const LG={wL:new Lag(75,5.2,.30),wR:new Lag(75,5.2,.30),vL:new Lag(38,3.6,.34),vR:new Lag(38,3.6,.34),mane:new Lag(105,8,.17),jaw:new Lag(130,8,.17),ear:new Lag(260,11,.10)};
const LS={P:null,X:{},t:0,bt:0,pu:.45,sn:0,br:[new Spr(0,460,27),new Spr(0,460,27)],sac:[0,0],sT:0,glt:-3,sw:[0,0,0],sj:[0,0,0],op0:0,sm:0,an:0,wv:0,go:0,hw:[0,0],lid:[0,0],eyL:[0,.9,.3],th:0,wr:0,ph:0,cl:0,ck:0,cT:1,pk:0,pT:0,pq:.5};
const BNU=new Float32Array(NBN*12);
const invR=(M,v)=>[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[4]*v[0]+M[5]*v[1]+M[6]*v[2],M[8]*v[0]+M[9]*v[1]+M[10]*v[2]];
function rigB(dt){const b=BS,S=Math.sin,H=G.H,P=LS.P,X=LS.X={},h=b.still?0:dt;LS.t+=h;LS.bt+=dt*(b.still?.12:1);const t=LS.t,op=clamp(b.op),e=k=>LS.go?h>0?1-Math.exp(-h*k):0:1;
 // 在想的时候：呼吸变深（整张脸一点点前后动）、鼻孔跟着一张一合、瞳孔一缩一放、长须慢慢扬起来、咬肌隔一下鼓一下。跟它等一下咬不咬没有关系
 const wt=mode==='think'?1:0;LS.th=mix(LS.th,wt,e(wt?2.4:7));LS.wr=mix(LS.wr,wt,e(wt?.62:5));const th=LS.th;LS.ph+=h*(1.75+.75*th);
 if(h>0&&(LS.pT-=h)<0){LS.pk=1-LS.pk;LS.pT=LS.pk?R(.28,.55):R(.55,1.15);LS.pq=LS.pk?R(.02,.12):R(.62,.95)}if(h>0&&(LS.cT-=h)<0){LS.ck=1-LS.ck;LS.cT=LS.ck?R(.20,.34):R(.75,1.7)}LS.cl=mix(LS.cl,LS.ck*th,e(LS.ck?19:6));
 const br=S(LS.ph),cl=LS.cl,mv=(i,w)=>S(t*w+i*2.4)*.6+S(t*w*1.73+i*5.1)*.4;
 // 眼睛自己会一小下一小下地动；眉毛有弹性
 if(h>0&&(LS.sT-=h)<0){LS.sT=R(.35,1.3);LS.sac=Math.random()<.4?[0,0]:[R(-.07,.07),R(-.05,.05)]}
 const bw=[0,1].map(i=>{const s=LS.br[i];s.to=b.br[i];if(!LS.go)s.set(b.br[i]);else if(h>0)s.step(h);return clamp(s.x+.05*mv(i+3,1.1)-.13*cl,-1.25,1.25)}),ba=(bw[0]+bw[1])/2;
 {const a=mix(clamp(.46+.36*ba+.10*mv(7,.8),.03,.95),LS.pq,th*.92),p=op<.6&&b.op<LS.op0-.02?.03:a;LS.pu=mix(LS.pu,p,e(p<LS.pu?17:3.4+4*(1-th)))}LS.sn=mix(LS.sn,clamp(b.sn+.12+.10*S(LS.ph+.6)+th*(.95*Math.pow(clamp(S(LS.ph+.9)),1.4)-.08)+.10*cl,0,1.35),e(22));LS.sm=mix(LS.sm,clamp(b.ld),e(14));LS.an=mix(LS.an,clamp(-ba*1.5-.35),e(16));
 const sl=clamp((1.18-LIM.ld)/LIM.lu),lk=[clamp(b.look[0]+LS.sac[0],-1.1,1.1),clamp(b.look[1]+LS.sac[1]-LIM.sd*LS.sm*LS.sm,-1.1,1.1)],lu=[0,1].map(i=>clamp(sl*LS.sm*LS.sm+.10*cl+(1-sl*LS.sm*LS.sm)*(b.lu[i]+(1-b.lu[i])*(1-LS.sm)*(.13*(1-clamp(ba*1.4))+.17*clamp(-lk[1])-.08*clamp(lk[1]))),0,1.02)),ld=clamp(b.ld+.10*clamp(-ba));
 const ab=(p,...M)=>M4.chain(M4.T(p[0],p[1],p[2]),...M,M4.T(-p[0],-p[1],-p[2])),hw=LS.hw=[mix(LS.hw[0],b.yaw,e(14)),mix(LS.hw[1],b.rol,e(17))],root=M4.mul(M4.T(0,b.y+.006*br,(.008+.046*th)*br+.020*cl),ab([0,.25,-.95],M4.Y(hw[0]+.010*mv(1,.5)),M4.Z(hw[1]+.006*mv(2,.43)))),jt=(n,...M)=>{const p=P[n].pivot,q=P[n].parent;X[n]=M4.mul(q&&X[q]?X[q]:root,ab(p,...M))},wp=M4.pt;
 jt('head',M4.X(-H.open[0]*op*(1+.02*br)+b.pit+(.006+.013*th)*br));jt('jaw',M4.X(H.open[1]*op*(1+(.022-.010*th)*br-.045*cl+.012*S(t*23)*LS.an*(op<.95?1:0))+b.pit));jt('horn');jt('teethU');jt('teethL');
 // 舌头：跟着张嘴走一张表，先平移再绕自己的转轴
 {const K=H.tongue;let i=0;while(i<K.length-2&&K[i+1][0]<op)i++;const u=clamp((op-K[i][0])/(K[i+1][0]-K[i][0])),k=j=>K[i][j]+(K[i+1][j]-K[i][j])*u;X.tongue=M4.chain(X.jaw,M4.T(0,k(2),k(3)),ab(P.tongue.pivot,M4.X(k(1)-b.tg*LIM.tg-.012*S(LS.ph+.8)*op)))}
 // 甩：长须、耳朵、鬃毛、胡子都比头慢一点
 const nd=h,hd=X.head,o=(k,p,M)=>invR(M,b.still?LG[k].o:LG[k].step(wp(M,p),nd)),wL=o('wL',[-1.0,.35,.5],hd),wR=o('wR',[1.0,.35,.5],hd),vL=o('vL',[-1.35,.6,.35],hd),vR=o('vR',[1.35,.6,.35],hd),er=o('ear',[0,1.1,-.2],hd),sw=o('mane',[0,1.1,-1.1],hd),sj=o('jaw',[0,-1.0,.1],X.jaw);LS.sw=sw;LS.sj=sj;
 ['L','R'].forEach((k,i)=>{const s=i?1:-1,B=bw[i],w0=i?wR:wL,w1=i?vR:vL;jt('eye'+k,M4.Y(lk[0]*LIM.eye[0]),M4.X(-lk[1]*LIM.eye[1]));jt('lidU'+k,M4.X(lu[i]*LIM.lu));jt('lidD'+k,M4.X(-ld*LIM.ld));jt('brow'+k,M4.T(0,B*(B<0?LIM.br[0]:LIM.br[1]),0),M4.Z(-s*B*LIM.br[2]));
  jt('ear'+k,M4.Z(s*(b.ear*LIM.ear+.05*mv(i+11,.7))-er[0]*3.6),M4.X(er[2]*3.2+er[1]*1.6));
  jt('whi'+k+'0',M4.Z(s*(.07*mv(i+5,.9)*(1-.6*th)+.10*LS.sm-.07*LS.an+LS.wr*(.30+.035*S(LS.ph-.7)))+s*w0[1]*1.3),M4.Y(-s*w0[2]*1.2+w0[0]*.8));jt('whi'+k+'1',M4.Z(s*(.13*mv(i+8,1.15)*(1-.5*th)+.12*LS.sm-.10*LS.an+LS.wr*(.15+.10*S(LS.ph-1.6)))+s*w1[1]*2.0),M4.Y(-s*w1[2]*1.7+w1[0]*1.3))});
 // 珠子、名牌不跟头走
 const q=BL.p,sh=BL.sh;X.ball=M4.chain(M4.T(q[0]+sh*.020*S(V.t*70),q[1]+sh*.015*S(V.t*61),q[2]),M4.X(q[2]/BL.r+.05*S(t*.6)),M4.Y(.07*S(t*.43)),M4.S(BL.r/.24));const T0=M4.mul(M4.T(TB.p[0],TB.p[1],TB.p[2]),M4.Y(TB.yaw)),k=TB.k;X.tab=T0;X.tabL=M4.chain(T0,M4.T(-k*.7,-k*k*1.4,0),M4.Z(k*.9),M4.X(k*.5));X.tabR=M4.chain(T0,M4.T(k*.7,-k*k*1.4,0),M4.Z(-k*.9),M4.X(k*.35));
 for(const n in BI){const M=X[n],a=BI[n]*12;if(M)for(let r=0;r<3;r++)for(let c=0;c<4;c++)BNU[a+r*4+c]=M[c*4+r]}
 LS.eyL=wp(hd,P.eyeR.pivot);LS.lid=lu;LS.go=1;
 // 错金的线：暗处偶尔有一道光滑过去；真话的时候从珠子往外全部点亮
 if(h>0){LS.glt+=h*1.15;if(LS.glt>5.5)LS.glt=-3.2-R(0,2.5)}LS.wv=BL.sun>.01?LS.wv+dt*3.4:0;if(dt<=0&&BL.sun>.01)LS.wv=9}
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,16),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,30),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}
// —— 开机 ——
// 每个顶点 20 字节：位置、16 位的法线、（遮蔽, 材质凹凸, 第几根骨头）
function packB(D,L){L=L.slice().sort((a,b)=>BI[a.bone||a.name]-BI[b.bone||b.name]);let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const n=q.bone||q.name,s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[n]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[n]);d.setUint8(o+19,0)}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv}
 const vo=gl.createVertexArray();gl.bindVertexArray(vo);buf(new Uint8Array(B));for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{v:vo,rg,nb:rg.ball?rg.ball[0]:k}}
// 一条带子：m 段、n 排（aP 0..1）
function stripG(m,n){const P=[],I=[];for(let j=0;j<=n;j++)for(let i=0;i<=m;i++)P.push(i/m,j/n);for(let j=0;j<n;j++)for(let i=0;i<m;i++){const a=j*(m+1)+i,b=a+m+1;I.push(a,a+1,b,b,a+1,b+1)}const v=gl.createVertexArray();gl.bindVertexArray(v);const b=buf(new Float32Array(P));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const e=buf(new Uint32Array(I),0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{v,n:I.length,b,e}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./beast-v2',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.pth=P(VTH,FTH);G.prg=P(VRG,FRG);G.pcl=P(VQ,FCL);G.pbg=P(VQ,FBG);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));G.rgs=stripG(160,1);await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D1=await d1,H=G.H=D1.H;Object.assign(LIM,H.lim||{});LS.P={};for(const p of H.parts)LS.P[p.name]=p;let n=0;for(const p of H.parts)if(!/^(ball|tab)/.test(p.name))BI[p.name]=n++;BI.ball=20;BI.tab=21;BI.tabL=22;BI.tabR=23;G.mf=G.ml=packB(D1,H.lite);fin=laterZ([[D1],()=>{G.mf=packB(D1,H.full)}])}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};
 [G.pv,G.pvb]=qv(4,PA.byteLength);for(const o of[fn,fev])gl.deleteProgram(o.p);pg[0]=pg[1]=1;await fin();on&&on(1);G.ok=true;tabText(TBX||'神兽');return true}
const mkT=(w,h,dep)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:gl.LINEAR_MIPMAP_LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/3)),h=Math.max(2,Math.round(H/3));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;const o=G.bk;if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,1)}
// —— 画一格 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},KEY0=V3.nz([-.46,.78,.62]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*21):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.75*ky,2.30*ky,1.72*ky],pr=M4.persp(V.fov,W/Hh,.12,60);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5;
 // 嘴合得快：上下往中间拉出影子（动态模糊）
 const vo=dt>0&&d0<.12?(LS.op0-BS.op)/dt:0;rigB(dt);LS.op0=BS.op;const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]];skyT(W,Hh);
 const SM=fitSM(boxQ(-1.45,1.45,-1.25,1.95,-1.0,.75),[0,.35,-.1],.05),lk=LK.k,fl=i=>1+.045*S(LS.bt*6.3+i*2.3)*S(LS.bt*2.9+i),su=clamp(BL.sun),on=BL.on;
 lamp(1,[-1.95,.80,1.45],[1,.24,.060],2.6*lk*fl(0),.34);lamp(2,[2.0,.45,1.55],[1,.22,.055],2.4*lk*fl(1),.34);if(on&&(su>.01||BL.hot>.02)){const c=V3.mix([.30,1,.62],[1,.66,.24],clamp(su*3));lamp(3,[BL.p[0],BL.p[1],BL.p[2]+.06],c,mix(.70*BL.hot,4.2,su),.20)}else LA[3].i=0;
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{const z=j===0&&su>.01?0:l.i;LP.set([l.p[0],l.p[1],l.p[2],z>.005?l.r:0],j*4);const k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});
 const mk=G.H.marks||{},bg=BS.gl*(.78+.22*S(LS.t*1.75-.5))*(.92+.08*S(LS.bt*7.1)*S(LS.bt*3.3)),tc=BS.gc.map(v=>v*bg*mix(1.35,.75,su)),tp=M4.pt(LS.X.head,mk.throat?mk.throat.p:[0,.03,-1.34]),bk=clamp(V.bk,0,2),FG=[0,0,0,V.fog];ST.dc=ST.tri=0;const rg=[Math.cos(V.rg),Math.sin(V.rg)],M=li?G.ml:G.mf,EP=LS.P.eyeR.pivot;
 const com=(p,v)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,LS.bt%900);u.uRg&&gl.uniform2f(u.uRg,rg[0],rg[1]);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx||G.nz);
  if(u.uBn){gl.uniform4fv(u.uBn,BNU);u.uMo&&gl.uniform4f(u.uMo,LS.sn,LS.an,LS.sm,LS.t%900);gl.uniform3fv(u.uSw,LS.sw);gl.uniform3fv(u.uSj,LS.sj);const N=mk.nostril?mk.nostril.p[1]:[.165,.435,.565];gl.uniform4f(u.uNs,N[0],N[1],N[2],LS.cl);gl.uniform3fv(u.uWp,LS.P.whiR1.pivot)}u.uTh&&gl.uniform4f(u.uTh,tp[0],tp[1],tp[2],.62);u.uThC&&gl.uniform3fv(u.uThC,tc);u.uSun&&gl.uniform1f(u.uSun,on?su:0);u.uHot&&gl.uniform1f(u.uHot,p.hot||0);
  if(u.uEc){gl.uniform3fv(u.uEc,EP);gl.uniform4f(u.uEy,LS.pu,clamp(LS.sm*2.6-1.5),0,0);gl.uniform4f(u.uGw,su*.26,LS.wv,BS.still?0:.30*am,LS.glt);const a=.60,q=LS.eyL;gl.uniform4f(u.uLd,a-LS.lid[0]*LIM.lu,a-LS.lid[1]*LIM.lu,q[2],q[1])}return u};
 const el=(n,o)=>{gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,o*4);ST.dc++;ST.tri+=n/3},rng=(m,n)=>{const r=m.rg[n];r&&el(r[1],r[0])},tabs=m=>{if(TB.on){if(TB.k>0){rng(m,'tabL');rng(m,'tabR')}else rng(m,'tab')}};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);gl.bindVertexArray(G.ml.v);if(BS.on)el(G.ml.nb,0);tabs(G.ml);if(on&&su<.3)rng(G.ml,'ball');gl.disable(gl.POLYGON_OFFSET_FILL)}
 // 背后的庙门
 {const B=G.bk;gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);const p=G.pcl,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uCam,V.eye);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform4fv(u.uFg,FG);gl.uniform1f(u.uT,LS.bt%900);gl.uniform1f(u.uK,bk);gl.uniform1f(u.uLk,lk*fl(2));quad();ST.dc++;gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D);gl.enable(gl.DEPTH_TEST)}
 // 粒子
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.36:k===3&&q.s>.015?.42:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,k===3&&q.s>.015?q.s*.62:q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 // 正式画
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(BS.on||on||TB.on){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);G.pbe.hot=BS.hot;const u=com(G.pbe,vp);gl.bindVertexArray(M.v);if(BS.on)el(M.nb,0);tabs(M);if(on){gl.uniform1f(u.uHot,BL.hot);LP[15]=0;gl.uniform4fv(u.uLp,LP);rng(M,'ball');LP[15]=LA[3].i>.005?LA[3].r:0}gl.disable(gl.CULL_FACE)}
 if(BS.on&&BS.op>.01){com(G.pth,vp);gl.bindVertexArray(G.q);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform2f(u.uP,1/G.bk.w,1/G.bk.h);gl.uniform1f(u.uK,1);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 if(on&&BL.ring>0){gl.disable(gl.DEPTH_TEST);const u=com(G.prg,vp);gl.uniform4f(u.uP,BL.p[0],BL.p[1],BL.p[2],.40);gl.uniform3fv(u.uX,X);gl.uniform3fv(u.uY,Y);gl.uniform4f(u.uK,clamp(BL.ring),1,0,0);gl.bindVertexArray(G.rgs.v);el(G.rgs.n,0);gl.enable(gl.DEPTH_TEST)}
 if(pn){const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++}gl.depthMask(true);gl.disable(gl.BLEND);
 resolveBloom(1.45,.88);
 const sc=proj(on?BL.p:[0,0,0]),sr=(p=>Math.abs(p[0]-sc[0])*W/Hh)(proj(on?V3.add(BL.p,X,BL.r):[.24,0,0]));
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);
 gl.uniform1f(c.uT,LS.bt%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl*(on?1-.5*su:1));gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);{const z=Math.max(1,V3.len(V.eye)),m=calm.matches?0:clamp(vo,0,15)/60*.30/(tf*z);gl.uniform4f(c.uMb,sc[0],sc[1],m*.50,m*.30)}
 gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform1f(c.uSk,on&&su>.01?su:0);gl.uniform1f(c.uBr,sr);gl.uniform2f(c.uSc,sc[0],sc[1]);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){if(BS.still&&t>0)dt=0;c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：夜里的庙门口，一只很大的青铜兽在你面前呼吸。风、虫子、香炉、心跳、铜轴、喉咙里的呼噜、咬下来那一声「铛」、心虚的笑、大钟。全部当场算出来，没有录音 =====
class CSnd{
  /* 最响的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={tick:.01,draw:.01,stick:.121,card:.01,open:.77,near:.11,press:.012,look:.04,sniff:.14,creak:.09,ball:.011,fake:.01,bite:.05,shake:.1,huh:.18,laugh:.06,truth:.012,pts:.011,win:.004,tab:.21,snap:.05,lose:.15,record:.36,chew:.01,ui:.01,swish:.05};
  /* 每样东西放多大 */
  static G={wa:.04,wc:.04,hb:.62,tick:.6,cq:.5,xl:.42,sk:.6,cd:.85,op:.68,nr:.23,yu:.6,si:.15,jn:.22,gw:.28,lk:.45,sn:.25,cr:.4,ba:.42,fk:.9,bi:1.2,sh:.4,hm:.2,la:.5,zh:.84,bz:.4,cn:.5,dg:.8,zc:.4,dc:.35,tb:.56,sp:.9,so:.36,cl:.4,ui:.42,swish:.175};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={hb:[6,.3],tq:[6,.12],ke:[4,.14],fang:[4,.24],xl:[2,.8],sk:[2,.5],cd:[3,.42],op:[2,1.6],yu:[2,1.1],gw:[2,1.9],lk:[4,.24],sn:[3,.5],cr:[3,1],ba:[2,.8],fk:[3,.4],bi:[2,2],hm:[2,.46],la:[2,2],cn:[4,.4],dg:[3,1],dc:[2,1.1],cl:[3,.3]};
  static SR={wa:24000,wc:32000,hb:32000,op:32000,nr:32000,gw:32000,sn:32000,cr:32000,sh:32000,hm:32000,la:32000,zh:32000,zc:32000,dg:32000,so:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.hk=0;this.hr=null;this.qf=-9;
    this.q=['ir','ke','fang','silk','wa','tq','wc','cq','xl','sk','cd','op','yu','nr','si','hb','gw','lk','sn','fk','cr','ba','bi','jn','sh','hm','la','zh','bz','cn','cl','tb','sp','so','dg','zc','dc'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||CSnd.MK[j.k](CSnd.kit(0,CSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={ke:[.03,.0006,1500,1200,2,1.6],fang:[.03,.0006,1100,950,3,1.8],silk:[.26,.08,2600,4600,.8,.9],tq:[.02,.0004,2600,2100,3,1.6],cq:[.16,.03,2400,3200,1.2,.8],xl:[.25,.001,1500,1700,2,1.1],hb:[.12,.008,170,90,1,3],sk:[.12,.05,2200,3400,1,1],cd:[.08,.001,700,420,1.2,2],op:[.9,.4,260,420,.8,1.8],nr:[.7,.3,130,190,1,1.6],yu:[.35,.001,1320,1300,14,3],jn:[1,.95,700,1100,4,.8],gw:[.9,.2,260,240,1.5,1.6],lk:[.13,.03,2300,2800,4,.8],sn:[.26,.05,900,600,.8,1.2],cr:[.8,.3,480,620,2,1.2],ba:[.4,.004,900,600,1.2,1],fk:[.05,.0004,2600,1700,.8,2.4],
    bi:[.5,.05,900,420,.6,3],sh:[1,.1,380,340,1.4,1.8],hm:[.25,.08,260,360,3,2],la:[1.5,.1,420,360,2,2],zh:[1.6,.002,400,392,8,3],bz:[.7,.02,900,1500,2,1],cn:[.15,.0006,3200,2900,3,1.4],cl:[.06,.0008,900,700,1.4,1.6],tb:[.2,.05,2200,2800,1.5,1],sp:[.4,.045,1300,700,.7,2.6],so:[1.5,.05,900,520,2,1.6],dg:[.4,.002,220,110,1.1,2.8],zc:[1,.002,590,585,9,3],dc:[.4,.001,5200,4200,.6,1]};
  _fb(k,o){const p=CSnd.FB[k];if(!p)return CSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:CSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||CSnd.MK[k](CSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 咬、咬断走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 夜里的底：风、虫子、香炉
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of CSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...CSnd.BK].map(k=>b[k]);return this.b=b}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(w){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<(w?1700:700)))}
  _no(k,d){return !this._big()||this._gap(k,d)}
  /* 打开总闸。回音隔 w 秒才开，等静之前的尾巴散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  /* 隔不到 d 秒又叫：不理 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  /* 喇叭还要慢多少秒（蓝牙会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;this._ck();if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running'){c.resume().catch(()=>{});if(!this.tk)this.tk=setTimeout(()=>{this.tk=0;if(this.c===c&&c.state!=='running')this.wake(500)},700)}  // 碰了还叫不醒，就在这一碰里面另外开一个（iPhone 要有人碰屏幕才准响，一秒内都算），两个一起等，谁先醒用谁
   
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this._am()}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.cl=this.still=false;this.qf=-9;if(this.hr!=null)this.hr=0;this.nb=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this._am()}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().then(()=>{if(this.on)this.start()}).catch(()=>{})},300)}}  // 还没睡着又打开的话，睡着以后马上叫醒
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){c.resume().catch(()=>{});if(this.want&&!this.as)this._am();this.wake()}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、hs 几赫兹以上可以另外调（V.hs）、i 第几个版本、o 跳过几秒、D=[几秒后, 多快, 多久才到最大] 按住 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=CSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}let hs;if(o.hs){hs=this._bq('highshelf',.7,o.hs);x.connect(hs);x=hs;ns.push(hs)}
    const g=o.g==null?.5:o.g,D=o.D;x.connect(v);v.gain.setValueAtTime(D&&D[2]?0:g,t);if(D){if(D[2])v.gain.linearRampToValueAtTime(g,t+D[2]);v.gain.setTargetAtTime(0,t+D[0],D[1]);end=Math.min(end,D[0]+D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;V.hs=hs;return V}
  /* 一小段一直转：响 T 几秒，E=[[第几秒, 多大]…] 连成的走势 */
  _lp(k,{t,T,E},g){if(!this._rd(k)){const v=this._fb(k,{t,g:g*2,to:this.b.h});v.S='a';return v}const c=this.c,s=c.createBufferSource(),v=c.createGain(),f=c.createGain();s.buffer=this.buf(k);s.loop=true;v.gain.setValueAtTime(g*E[0][1],t);for(const[u,a]of E.slice(1))v.gain.linearRampToValueAtTime(g*a,t+u);s.connect(v);v.connect(f);f.connect(this.b.h);s.start(t,Math.random()*s.buffer.duration*.8);s.stop(t+T+.02);const V=this._go([s],[s,v,f],t+T,k);V.f=f;V.v=v;V.s=s;V.S='a';return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 夜里：风一阵一阵，香炉里偶尔「噼」一声，远处有虫子。amb(k) 只是滑到新的样子，从来不重开；越紧张（k 越大）声音越少，虫子先不叫 ---------- */
  amb(k=0){this.ak=this._k(k);this.want=true;if(this._big())this._am(.45)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=CSnd.G,k=this.ak;
    if(!this.as){if(!this._rd('wa','wc')){this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=['wa','wc'].map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,P=(p,v)=>{p.cancelScheduledValues(t);p.setTargetAtTime(v,t+w,d)};if(this.still){this.still=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}P(this.as[0][1].gain,G.wa*(1-.7*k));P(this.as[1][1].gain,G.wc*Math.pow(Math.max(0,1-1.7*k),1.4))}
  /* 底先静下来：两个循环照跑，只是没有声音 */
  _ax(){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setValueAtTime(0,t+.05)}this.still=true}
  /* ---------- 心跳：噗、通。k 只换快慢和轻重，从来不重开；0 就停 ---------- */
  heart(k=0){this.hk=k=this._k(k);if(!k){clearTimeout(this.th);this.hr=null;this._off('h',.04);return}if(!this._big()||this.hr!=null)return;this._rd('hb');this.hr=this.t+.02;this._hs()}
  /* 往前看 .2 秒排好，每 60 毫秒补一次；画面卡久了就跳过去，不会一下子全部冲出来 */
  _hs(){clearTimeout(this.th);if(this.hr==null||!this.c)return;if(this.live()){const n=this.c.currentTime;while(this.hr<n+.2){const k=this.hk,d=60/(56+62*k)*this._r(.985,1.015),g=CSnd.G.hb*(.32+.68*k),r=.96+.12*k,j=2*this._nx('hb',3),t=this.hr;
      if(t>n-.02)for(const[u,i,a]of[[0,0,1],[.1+.2*d,1,.74]])this.play('hb',{t:Math.max(t+u,n),i:i+j,g:g*a*this._r(.94,1.05),r,to:this.b.h}).S='h';this.hr+=d}}if(!this.o.ctx)this.th=setTimeout(()=>this._hs(),60)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 能不能出声。正在静的话，下一个声音来了就打开；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  /* 静过之后来了重的一声：底等它散掉才慢慢回来 */
  _qs(){if(this.still)this._am(1,1.5)}
  /* 机关、铜件：走这一条，记成某一类（rest 收长音、换画面收全部） */
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* ---------- 抽谁先：小木签碰签筒，越慢越重；抽中一声小锣 ---------- */
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tq',CSnd.G.tick*(.6+.4*k)*this._r(.9,1.08),'t',{r:this._r(.97,1.03)*(.95+.13*k),p:this._r(-.35,.35),w:.07})}
  draw(){if(this._no('dr',.1))return;this._off('t',.05);this._p('cq',CSnd.G.cq,'t',{p:-.12,w:.06});this._p('xl',CSnd.G.xl,'t',{i:0,p:.08,w:.18})}
  /* 抽出一支签：0 小，1 大（重一点、金一点）；题目的牌子放下来，木头包着铜 */
  stick(k=0){if(this._no('sk',.05))return;k=this._i(k,0,1);this._p('sk',CSnd.G.sk*(k?1.15:.85),'t',{i:k,p:-.08})}
  card(){if(this._no('cd',.05))return;this._p('cd',CSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  /* ---------- 嘴张开：像青铜大门，石头在底下磨，一口热气；镜头推近，低低一声 ---------- */
  open(){if(this._no('op',.2))return;this._off('o',.08);this._p('op',CSnd.G.op,'o',{r:this._r(.98,1.03),w:.14})}
  near(){if(this._no('nr',.2))return;this._p('nr',CSnd.G.nr,'o')}
  /* 手指碰到珠子：玉「叮」一声，就在耳朵边 */
  press(){if(this._no('yu',.04))return;this._p('yu',CSnd.G.yu,'p',{r:this._r(.995,1.005),w:.05})}
  /* 五秒：香很轻地烧，最后一秒绷紧，准准地断在第五秒 */
  ans(){if(this._no('an',.2))return;const t=this.t,G=CSnd.G;this._off('a',.05);this._rd('jn');const v=this._lp('si',{t,T:5,E:[[0,0],[.35,.8],[3.9,1],[4.97,2.4],[5,0]]},G.si);if(v.s&&v.s.loop){v.s.playbackRate.setValueAtTime(1,t+4);v.s.playbackRate.linearRampToValueAtTime(1.45,t+5)}
    const id=this.an=(this.an||0)+1;this._song([[3.98,()=>{this._p('jn',G.jn,'a',{t:t+3.98,w:.04})}]],t,()=>this.an===id)}
  /* ---------- 喉咙里的呼噜：k 多凶，d 几秒 ---------- */
  growl(k=.4,d=1){if(this._no('gw',.1))return;k=this._k(k);d=Math.min(1.75,Math.max(.25,+d||1));this._off('g',.12);this._p('gw',CSnd.G.gw*(.35+.85*k),'g',{r:.92+.2*k,f:1600+3000*k,D:[d*.72,d*.12,Math.min(.16,d*.25)],w:.1})}
  /* 眼珠转，铜的小声「叽」；两下鼻息；嘴慢慢合；珠子在舌头上滚一下 */
  look(){if(this._no('lk',.1))return;this._p('lk',CSnd.G.lk*this._r(.9,1.05),'o',{r:this._r(.97,1.05),p:this._r(-.25,.25),w:.05})}
  sniff(){if(this._no('sn',.2))return;const t=this.t,G=CSnd.G.sn;this._p('sn',G,'o',{t,i:0,w:.05});this._p('sn',G*1.1,'o',{t:t+.34,i:1+(Math.random()*2|0),w:.05})}
  creak(d=.75){if(this._no('cr',.15))return;d=Math.min(1.6,Math.max(.3,+d||.75));this._p('cr',CSnd.G.cr,'o',{r:Math.min(1.6,Math.max(.6,.8/d))*this._r(.98,1.03),w:.1})}
  ball(){if(this._no('ba',.15))return;this._p('ba',CSnd.G.ba,'o',{w:.06})}
  /* ---------- 假咬：差一点就碰到，硬硬停住「喀！」，没有低音 ---------- */
  fake(){if(!this._big()||this._gap('fk',.08))return;this._p('fk',CSnd.G.fk,'o',{r:this._r(.98,1.04),w:.1})}
  /* ---------- 咬：全场最重。铜牙撞在一起「铛！」，胸口「咚」；底要过一下才慢慢回来 ---------- */
  bite(){if(!this._big()||this._gap('bi',.3))return;this.wn++;this.an=0;this._qs();for(const s of'togahpbw')this._off(s,.02);this.qf=this.t+.4;this._p('bi',CSnd.G.bi,'b',{to:this.b.e,w:0})}
  /* 咬着甩头三下，铜须碰脸；嘴巴轻轻合一下（嚼、笑的时候用得到） */
  shake(){if(!this._big()||this._gap('sh',.3))return;this._p('sh',CSnd.G.sh,'b',{w:.1})}
  chew(i=0){if(!this._big()||this._gap('cl',.05))return;i=this._i(i,0,2);this._p('cl',CSnd.G.cl*(1-.1*i),'b',{i,w:.06})}
  /* ---------- 心虚：先愣住「嗯？」，再「吼、吼、吼、吼、吼」 ---------- */
  huh(){if(!this._big()||this._gap('hm',.1))return;for(const s of'ga')this._off(s,.05);this._p('hm',CSnd.G.hm,'b',{r:this._r(.98,1.03),w:.08})}
  laugh(){if(!this._big()||this._gap('la',.3))return;this._p('la',CSnd.G.la,'b',{r:this._r(.985,1.015),w:.05})}
  /* ---------- 真话：一声大钟，一把编钟往上；加分 n 枚铜钱 ---------- */
  truth(){if(!this._big()||this._gap('zh',.3))return;const t=this.t,G=CSnd.G;this._qs();for(const s of'togah')this._off(s,.05);this._p('zh',G.zh,'b',{t,w:.14});this._p('bz',G.bz,'b',{t:t+.1,w:.2})}
  pts(n=1){if(!this._big()||this._gap('cn',.1))return;n=this._i(n,0,3);const t=this.t;for(let i=0;i<n;i++)this._p('cn',CSnd.G.cn*(.8+.12*i),'b',{t:t+.09*i,i:(i+(this.cz|0))%4,r:1+.06*i,p:.2*i-.2,w:.12});this.cz=(this.cz|0)+1}
  /* 好几样一起按谱子敲：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L){const id=++this.wn,t=this.t,B=CSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g,'w',Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  /* ---------- 老实人：钟鼓齐鸣。大鼓、铜钹打底，中钟敲一句往上走的，小鼓点一滚，最后大钟、大鼓、钹一起，一把编钟洒上去 ---------- */
  win(){if(!this._big()||this._gap('wi',1))return;this._qs();for(const s of'togahb')this._off(s,.2);const e=this.b.e,L=[[0,'dg',1.25,{i:0,r:.92,to:e}],[0,'zh',.7],[0,'dc',1.1,{p:.2}],[2.4,'dg',1.3,{i:0,r:.9,to:e}],[2.4,'zh',.9],[2.4,'dc',1.4,{p:-.2}],[2.47,'bz',1.1,{w:.2}]];
    for(const[d,g,r]of[[.4,.7,1.06],[.6,.5,1.12],[.8,1,.98],[1.2,.7,1.06],[1.4,.5,1.12],[1.6,1.05,.96],[1.8,.45,1.12],[2,.45,1.16],[2.1,.55,1.13],[2.2,.68,1.1],[2.3,.82,1.06]])L.push([d,'dg',g,{r,i:1+(d*10&1),to:e}]);
    for(const[d,r,g,p]of[[0,1,1,-.3],[.4,1.3348,.8,-.15],[.6,1.4983,.8,0],[.8,1.6818,1,.15],[1.2,1.3348,.8,-.15],[1.4,1.4983,.85,0],[1.6,2,1.1,.3],[2.4,1.3348,1,-.35],[2.403,1.6818,.8,.1],[2.407,2,.9,.35]])L.push([d,'zc',g,{r,p}]);for(const[d,g]of[[.8,.5],[1.6,.65]])L.push([d,'dc',g,{i:1,p:-.25,D:[.12,.08]}]);this._pu(L.sort((a,b)=>a[0]-b[0]))}
  /* ---------- 大话精：名牌拿出来；「喀」「铛」咬断；低音唢呐往下滑 ---------- */
  tab(){if(!this._big()||this._gap('tb',.2))return;this._p('tb',CSnd.G.tb,'o',{w:.08})}
  snap(){if(!this._big()||this._gap('sp',.3))return;this._qs();for(const s of'togahb')this._off(s,.02);this.qf=this.t+.4;this._p('sp',CSnd.G.sp,'w',{to:this.b.e,w:0})}
  lose(){if(!this._big()||this._gap('so',.5))return;this._p('so',CSnd.G.so,'w',{w:.1})}
  /* 一个人玩破纪录 */
  record(){if(!this._big()||this._gap('rc',1))return;const L=[];for(const[d,g,r]of[[0,.2,1.16],[.1,.29,1.13],[.19,.4,1.1],[.275,.52,1.06]])L.push([d,'dg',g,{r,i:1+(L.length&1)}]);this._pu(L.concat([[.36,'dg',1.15,{i:0,r:.95}],[.36,'dc',1.2,{p:.2}],[.36,'zc',.9,{r:1.3348,p:-.3}],[.363,'zc',.7,{r:1.6818}],[.367,'zc',.8,{r:2,p:.3}],[.45,'bz',1,{w:.2}]]))}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=CSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  /* 换画面：上一个画面还在响的慢慢收掉（底不管） */
  swish(){if(this._no('si',.05))return;this.wn++;this.an=0;this.heart(0);for(const s of'togpabw')this._off(s,.35);this.play('silk',{g:CSnd.G.swish,r:this._r(1.35,1.5)})}
  /* 所有还在响的长音收掉：香、呼噜、铜轴、心跳（底不管） */
  rest(){this._ck();this.an=0;this.heart(0);for(const s of'agop')this._off(s,.06)}
  /* ---------- 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） ---------- */
  stop(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of CSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.an=0;this.hr=null;clearTimeout(this.tw);clearTimeout(this.th)}
  /* ---------- 全静：心跳、呼噜、风、虫子、回音，.05 秒内全部收到零，直到下一个声音 ---------- */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，咬会比静还早叫：那就不要把咬切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of CSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
    const f=()=>{if(this.wk!==id||!this.on||this.hid)return bye();let c=this.c;const p=performance.now(),mv=c.currentTime!==T,run=c.state==='running';if(run&&mv){z=0;bye();if(this.want&&!this.as&&!this.qt)this._am()}
      else if(!run){z=0;if(c.state!=='closed')up(c)}else if(p-P>40&&++z>2){z=0;sk++;c.suspend().then(()=>up(c)).catch(()=>{})}
      if(!(run&&mv)&&(c.state==='closed'||p-t0>480&&(!run||sk))){if(!c1){c1=this._ctx();if(c1)up(c1)}else if(c1.state==='running'&&c1.currentTime>0){this._new(c1);c1=null;c=this.c;if(this.want)this._am()}else up(c1)}
      T=this.c.currentTime;P=p;if(p-t0<(c1?3000:1100))setTimeout(f,c1?50:100);else bye()};f()}
  /* ---------- 工具箱。一个个取样算，每台手机出来的都一样 ---------- */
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
    /* 好几个分音：r 高低，w 随机偏多少 */
    ms=(d,t,r,w,g,L,o)=>{for(const[f,a,T]of L)mode(d,t,f*r*U(1-w,1+w),a*g,T,o)},
    /* 一大群金属的共振，每个慢慢涨满再散掉（先散得快，剩下的散得慢）。M=[赫兹, 多大, 几秒散完, 涨多快, 左右, 晃多快, 晃多深]；gl 刚敲下去高多少、gt 多快回来；
       ch 太大力的时候金属会乱，高音糊成一片"哐"，小声下来才又一个音一个音分得开。每 128 个取样才换一次大小和音高 */
    bank=function*(d,t0,M,gl=0,gt=.2,ch=0,ct=.4){const H=128,i0=t0*SR|0,N=d[0].length-i0,A=d[0],B=d[1]||new Float32Array(A.length);let z=0;for(const[f,a,T,ri,p,bf,bd]of M){if(f>SR*.45)continue;const n=min(N,T*1.6*SR|0),kd=exp(-6.9/T*H/SR),k2=exp(-2.8/T*H/SR),kr=exp(-H/SR/ri),jt=ch*min(1,f/1600),cn=max(gl?gt*6:0,ch?ct*5:0)*SR,q0=U(0,6.283),ph=U(0,6.283),g0=min(1,1-p),g1=min(1,1+p),cq=cos(p*1.2)*g1,sq=sin(p*1.2)*g1;let e=a*1e-3,x=cos(ph)*e,y=sin(ph)*e,D=.66,E=.34,K=1,c=0,s=0;
        for(let i=0;i<n;i+=H){if(i&&(i&16383)===0)yield;D*=kd;E*=k2;K*=kr;const e1=a*(D+E)*(1-K)*(1-K)*(1+bd*cos(bf*(i+H)/SR+q0))+1e-8,r=pow(e1/e,1/H);if(!i||i<cn){const t=i/SR,w=6.28318*f*(1+gl*exp(-t/gt)+jt*rn()*exp(-t/ct))/SR;c=cos(w);s=sin(w)}const u=c*r,v=s*r,J=i0+min(i+H,n);e=e1;for(let j=i0+i;j<J;j++){const m=u*x-v*y;y=v*x+u*y;x=m;A[j]+=x*g0;B[j]+=x*cq+y*sq}}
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
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 往前看三毫秒的限幅：太高的尖提早慢慢压下来，不会破，也不会糊 */
    lim=function*(d,th,rel=.07){const H=32,n=d[0].length,m=Math.ceil(n/H),P=new Float32Array(m+4),la=max(1,round(.003*SR/H));for(let b=0;b<m;b++){let p=0;for(const c of d)for(let i=b*H,e=min(n,i+H);i<e;i++){const v=c[i]<0?-c[i]:c[i];if(v>p)p=v}P[b]=p>th?th/p:1;if((b&255)===255)yield}
      const g=new Float32Array(m+1),q=1-exp(-H/SR/rel);let y=1;for(let b=0;b<m;b++){let t=1;for(let j=0;j<=la;j++){const v=P[b+j];if(b+j<m&&v<t)t=v}y=t<y?t:y+(t-y)*q;g[b]=y}g[m]=y;yield;for(let b=m-1;b>=0;b--)for(let j=1;j<la&&b-j>=0;j++){const v=g[b]+(1-g[b])*j/la;if(g[b-j]>v)g[b-j]=v}yield;
      for(const c of d)for(let b=0;b<m;b++){const a=g[b],z=(g[b+1]-a)/H;for(let i=b*H,e=min(n,i+H),j=0;i<e;i++,j++)c[i]*=a+z*j;if((b&255)===255)yield}return d},
    /* 并排的几个版本各自收尾 */
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=CSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
    /* 把一个人放进人群里：t 几秒、r 快慢、g 多大、p 左右、f 远近（远的闷）；wr 就绕回开头，做一直转的 */
    put=(d,x,t,r,g,p,f,wr)=>{const N=d[0].length,i0=t*SR|0,n=x.length/r|0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let y=0;for(let i=0;i<n;i++){let j=i0+i;if(j>=N){if(!wr)break;j%=N}const a=i*r,h=a|0,z=x[h]+((x[h+1]||0)-x[h])*(a-h);y+=(z-y)*f;A[j]+=y*gl;B[j]+=y*gr}},
    /* 真的声带：左右两片，每片上下两块肉，气从肺里冲上来，把它们吹开又吸回来。两片松紧不一样（Q 不是 1）、气又大，就会乱、会裂、会掉低八度，大猫的吼就是这样来的，不用另外画。
       f 几赫、Q 右边那片多紧（1 一样）、ps 多用力（1 平常说话）、a0 平常留多大的缝、w 慢慢的抖、nz 跟着气流喷的声音、nb 一直漏的气、a 大小；
       F=[[共振在哪里, 多宽]…] 从喉咙到嘴一节一节串起来，所以高的自己会变小。c.e 记下每一毫秒多用力，别的层照着它走 */
    fold=function*(n,c){const y=new Float32Array(n),H=32,dt0=1000/SR/2/125,m1=.125,m2=.025,l=1.4;let x1=.01,x2=0,x3=0,x4=0,v1=0,v2=0,v3=0,v4=0,fm=1e-9;
      for(let b=0;b<n;b+=H){const t=b/SR,h=dt0*c.f(t)*(1+c.w(t)),Q=c.Q(t),ps=c.ps(t),P=.008*ps,a0=c.a0,s=sqrt(ps),Q1=Q/m1,Q2=Q/m2;
        for(let i=b,e=min(n,b+H);i<e;i++){let u=0;for(let o=0;o<2;o++){const a1=a0+l*(x1+x3),a2=a0+l*(x2+x4),z=a0/2,am=max(0,min(z+l*x1,z+l*x2)+min(z+l*x3,z+l*x4)),r=am/a1,p=a1>0?.35*P*(1-r*r):0,d=.025*(x1-x2),g=.025*(x3-x4);
            v1+=(p-.02*v1-.08*x1-(a1<0?.0857*a1:0)-d)/m1*h;v2+=(-.02*v2-.008*x2-(a2<0?.00857*a2:0)+d)/m2*h;v3+=(p-.02*v3-Q*(.08*x3+(a1<0?.0857*a1:0)+g))*Q1*h;v4+=(-.02*v4-Q*(.008*x4+(a2<0?.00857*a2:0)-g))*Q2*h;x1+=v1*h;x2+=v2*h;x3+=v3*h;x4+=v4*h;u+=s*am}
          y[i]=u*=.5;if(u>fm)fm=u}if((b&255)===224)yield}
      let gm=1e-9,q=0;for(let i=0;i<n;i++){const g=y[i]-q;q=y[i];const v=g<0?-g:g;if(v>gm)gm=v}yield;const R=c.F.map(()=>[0,0,0,0,0]),N=R.length,E=c.e=new Float32Array((n/H|0)+2);let n1=0,am=0;q=0;
      for(let b=0;b<n;b+=H){const t=b/SR,a=c.a(t),da=(a-am)/H,Z=c.nz(t),W=c.nb?c.nb(t):0;for(let m=0;m<N;m++){const[f,B]=c.F[m],q=R[m],r=exp(-3.14159*B/SR);q[2]=-r*r;q[1]=2*r*cos(6.28318*min(.46*SR,typeof f==='function'?f(t):f)/SR);q[0]=1-q[1]-q[2]}
        for(let i=b,e=min(n,b+H);i<e;i++){const u=y[i],r=rn();n1+=(r-n1)*.5;am+=da;let v=((u-q)/gm+Z*n1*(.15+pow(u/fm,1.3)))*am+W*n1;q=u;for(let m=0;m<N;m++){const q=R[m],z=q[0]*v+q[1]*q[3]+q[2]*q[4];q[4]=q[3];q[3]=z;v=z}y[i]=v}E[b/H]=am;if((b&255)===224)yield}return y},
    /* 慢慢乱走，不会重复的抖：f 几赫以下 */
    roam=f=>{let a=0,b=0;const q=1-exp(-6.28318*f/1000),g=1.44/sqrt(q);return()=>{a+=(rn()-a)*q;b+=(a-b)*q;return b*g}},
    /* 石头大殿：声音在八条长短不同的路上来回撞，高音先被吃掉。rt 几秒散完，dm 高音吃掉多少 */
    hall=function*(s,sec,rt,dm=.24){const n=sec*SR|0,o=buf(sec,2),X=[1103,1361,1699,2039,2503,3001,3571,4177].map(v=>v*SR/32000|0),B=X.map(v=>new Float32Array(v)),p=new Int32Array(8),z=new Float32Array(8),w=new Float32Array(8),g=X.map(v=>pow(10,-3*v/SR/rt)),A=[[113,.6],[241,.6],[373,.58],[557,.56]].map(([v,q])=>({b:new Float32Array(v*SR/32000|0),i:0,q})),[L,Q]=o,m=s.length;
      for(let i=0;i<n;i++){let x=i<m?s[i]:0;for(let k=0;k<4;k++){const a=A[k],b=a.b,v=b[a.i],y=v-a.q*x;b[a.i]=x+a.q*y;if(++a.i>=b.length)a.i=0;x=y}let S=0;for(let k=0;k<8;k++){z[k]+=(B[k][p[k]]-z[k])*(1-dm);S+=w[k]=z[k]*g[k]}S*=.25;x*=.35;for(let k=0;k<8;k++){B[k][p[k]]=w[k]-S+x;if(++p[k]>=X[k])p[k]=0}
        L[i]=w[0]-w[2]+w[4]-w[6];Q[i]=w[1]-w[3]+w[5]-w[7];if((i&511)===511)yield}return o},
    /* 把 s 加进 d：从第 t 秒开始，左右各多大 */
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>1?s[h]:s[0]||s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    return{SR,rn,U,buf,flt,mode,ms,bank,burst,nw,skin,stick,sub,lvl,norm,lim,end,cut,ev,thud,seg,put,fold,roam,hall,add}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 一片金甲：薄薄弯弯的，共振又多又密，不成倍数；碰在哪里，响的就不一样。f 最低那个音，T 几秒散完，h 多硬 */
  static pian(k,f,n=12){const U=k.U,Y=k.SR*.43;return Array.from({length:n},(_,i)=>[f*(1+.33*(i+U(-.35,.35))),U(.5,1)/Math.pow(1+i*.5,.35)]).filter(m=>m[0]<Y)}
  static jia(k,d,t,M,g,T,p=0,h=1){if(!M.length)M=CSnd.pian(k,M);const U=k.U;k.nw(d,t,.00005/h,g*1.3,{p});k.burst(d,t,.006,U(4500,7500)*h,3200*h,.6,g*1.6,{a:.00005,p});for(const[f,a]of M)k.mode(d,t,f,g*a*U(.1,1)*.42,T*.5*Math.pow(M[0][0]/f,.45)*U(.7,1.2),{a:.0001,p,c:U(0,1)<.5})}
  /* 撞下去的那一刻：几道冲击波、几十公斤的重量、最低的一层 */
  static*zhuang(k,d,t,g,r,T,lo){const U=k.U;for(const[u,w,a]of[[0,.0009,1.7],[.0013,.0004,1.3],[.0037,.0012,1.1],[.0076,.0014,.8]])k.nw(d,t+u,w,a*g,{p:U(-.15,.15)});k.thud(d,t,1.6*g,r,T);k.burst(d,t,.13,640,240,.6,1.1*g,{a:.0008});yield;if(lo)yield*k.sub(d,t,.7,40*r+6,64,.04,2,.14,.0015,lo*g)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*CSnd.fin(k,d,fd,q,th)}
  /* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…]，两个音中间气不断，短的音才吹得响；q 这个人的音准，bd 滑音多慢 */
  static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[1080,2,1],[1720,3,.7],[2650,2.6,1.1],[3650,3,.8],[5600,2.2,.35]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=a*(u<0?0:u>D?max(0,1-(u-D)/.05)*.7:min(1,.7+u/.02))*(1+.3*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
      e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
  /* 两片铜钹：碰上去会抖着再碰几下，高音糊成一片「锵」。T 几秒散完，f 低的那一头，n 几个音 */
  static*bo(k,d,t,T,f=430,n=220,g=.6,hs=1){const U=k.U,M=[];for(let i=0;i<n;i++){const F=f*Math.pow(13500/f,(i+U(0,1))/n),h=F/1000;M.push([F,g*U(.25,1)*.16*(h<1?.55+.45*h:1)/(1+Math.pow(h/7,3)*.6),T*U(.6,1.3)/(1+Math.pow(h/5,1.4)*.8),.0006+.004*U(0,1)*Math.min(1,h/3),U(-.7,.7),U(6,40),U(.1,.55)])}
    yield*k.bank(d,t,M,.012,.05,.02,.2);for(const p of[-.4,.4]){k.burst(d,t,T*.42,U(5700,6300),4200,.35,1.4*hs,{a:.003,p});yield}for(const[u,a]of[[0,1],[U(.004,.008),.7],[U(.011,.019),.5],[U(.024,.04),.34]]){k.nw(d,t+u,.00005,g*a);k.burst(d,t+u,.03,5600,3800,.45,1.3*g*a,{a:.0002});k.burst(d,t+u,.014,1800,1100,.7,g*a)}yield}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*qi(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu]of B){const X=k.flt(),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn())*a;if((i&1023)===1023)yield}}return d}
  /* 从肺里、喉咙里、下颚旁边挤出来的一口气：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g]of B){const F=k.flt(),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
  /* 铜轴：黏住、滑开、又黏住。J=[[第几秒, 几秒, 从一秒几格, 到一秒几格]…] 每滑一下自己往上或往下「吱——」，B 共振，g 多大，j 多不整齐 */
  static*zhou(k,d,t,T,J,B,g,o={}){const{sin,pow,exp}=Math,w=k.roam(9),w2=k.roam(40);yield*k.stick(d,t,T,x=>{const u=x*T;for(const[a,b,f0,f1]of J)if(u>=a&&u<a+b)return f0*pow(f1/f0,pow((u-a)/b,.8))*exp(.1*w()+.07*w2());return 20},x=>{const u=x*T;for(const[a,b]of J)if(u>=a&&u<a+b)return g*pow(Math.max(0,sin(3.1416*pow((u-a)/b,.6))),.7);return 0},B,{j:.4,...o})}
  /* 厚铜的共振：越高越窄越小 */
  static zuo(k,n,f0,f1,q=9){const U=k.U;return Array.from({length:n},(_,i)=>[f0*Math.pow(f1/f0,(i+U(.2,.8))/n),q*U(.7,1.4),U(.5,1.2)*Math.pow(1-i/n*.75,1.2)])}
  /* 首尾接成一圈，听不到接口：只留 D 秒 */
  static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0),N=D*SR|0;for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=d.map(c=>{const r=c.slice(0,N);for(let i=N;i<c.length;i++)r[i-N]+=c[i];return r});yield;return yield*k.lvl(o,0,N,0,.9,1.2)}
  /* 喉咙：两片很大的声带，气把它吹开又合上，再过喉咙和嘴一节一节的共振；最后过一层铜（它是青铜做的）。c 看 fold；br 多亮，cu 铜的味道多重。回传最大是 1 的一段 */
  static*hou(k,T,c,cu=.25,lp=4200){const SR=k.SR,n=T*SR|0,y=yield*k.fold(n,c);let m=1e-9;for(let i=0;i<n;i++){const v=y[i]<0?-y[i]:y[i];if(v>m)m=v}yield;const Q=[[131,9,.8],[213,11,1],[347,12,1],[589,13,.9],[961,14,.6],[1570,14,.4]].map(([f,q,g])=>{const x=k.flt();x.set(f,q);return[x,g*cu]}),q=1-Math.exp(-6.28318*lp/SR);let z=0,M=1e-9;for(let i=0;i<n;i++){const v=Math.tanh(y[i]/m*2.2);let s=v;for(const[x,g]of Q)s+=x.bp(v)*g;z+=(s-z)*q;y[i]=z;const a=z<0?-z:z;if(a>M)M=a;if((i&2047)===2047)yield}let c0=0;const qd=1-Math.exp(-6.28318*32/SR);for(let i=0;i<n;i++){c0+=(y[i]-c0)*qd;y[i]=(y[i]-c0)*Math.min(1,(n-i)/(.02*SR))/M;if((i&4095)===4095)yield}return y}
  /* 一块铜被连着碰好几下：共振是同一组，每碰一下再推它一把；每次碰的地方不一样，所以每个音推得多大也不一样。C=[[第几秒, 多重]…]，M=[[赫兹, 多大, 几秒散完]…] */
  static*qiao(k,d,t,C,M){const{min,exp,cos,sin}=Math,SR=k.SR,U=k.U,A=d[0],B=d[1]||A,N=A.length;let z=0;for(const[f,a,T]of M){if(f>SR*.45)continue;const p=U(-.55,.55),gl=a*min(1,1-p),gr=d[1]?a*min(1,1+p):0,w=6.28318*f/SR,r=exp(-6.9/(T*SR)),c=cos(w)*r,s=sin(w)*r;let i=(t+C[0][0])*SR|0,x=0,y=0;const i0=i;for(let j=0;j<C.length;j++){x+=C[j][1]*U(.35,1)*(j&&U(0,1)<.5?-1:1);const e=min(N,j<C.length-1?(t+C[j+1][0])*SR|0:i+T*1.1*SR|0);for(;i<e;i++){const q=c*x-s*y;y=s*x+c*y;x=q;A[i]+=y*gl;B[i]+=y*gr}}if((z+=i-i0)>6e4){z=0;yield}}}
  /* 很厚的铜撞在一起「铛」：十几对牙差一点点先后碰到，又重，所以碰完还要抖好几下，越来越轻；一百多个音挤在一起，没有哪一个特别清楚（有的话就变成钢琴了）；牙咬着，散得快。r 高低，n 几个音，hd 多亮 */
  static CT=[[0,1],[.0021,.7],[.0049,.8],[.0092,.5],[.0151,.6],[.0237,.45],[.0301,.5],[.0414,.4],[.0493,.35],[.0632,.32],[.0791,.26],[.0923,.2],[.115,.14]];
  static*dang(k,d,t,g,r,T,{n=120,f0=260,fc=1200,w=1.75,hd=1,C=CSnd.CT}={}){const U=k.U,{pow,exp,log2,min}=Math,M=[];for(let i=0;i<n;i++){const f=f0*r*pow(24,(i+U(0,1))/n),q=log2(f/fc/r)/w;M.push([f,g*U(.56,1)*.3*exp(-q*q*.5),T*U(.5,1.4)*min(1,pow(f/900,.3))/(1+pow(f/3800,1.2))])}yield*CSnd.qiao(k,d,t,C,M);for(const[u,b]of C){const p=U(-.3,.3);k.nw(d,t+u,.00006,2*g*b*hd,{p});k.burst(d,t+u,.007,6000*hd,3400*hd,.6,1.6*g*b*hd,{a:.00005,p});k.burst(d,t+u,.03,2500,1200,.55,1.4*g*b,{a:.0002,p});yield}}
  /* 一小片铜掉在石板上，弹 n 下，一下比一下快、轻 */
  static*diao(k,d,t,f,g,T,p,n,dt,N=12){const U=k.U,e=d[0].length/k.SR-.05,M=CSnd.pian(k,f,N);for(let i=0;i<n&&t<e;i++){let u=t;for(let j=U(2,5)|0;j--;){CSnd.jia(k,d,u,M,g*(u===t?1:U(.25,.8)),T,p);u+=U(.003,.013)}k.burst(d,t,.014,U(900,1700),700,.8,g*.8,{a:.0003,p});t+=dt;dt*=U(.5,.72);g*=U(.42,.62);yield}}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 夜里的庙门口：高墙、屋檐、石阶一道一道弹回来，没有屋顶，散得很快 */
    *ir(k){const sr=k.SR,T=1.6,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3000/sr),p=1-exp(-6.28*220/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*5)+a*.7*exp(-t*4.4)+(x-b)*.4*exp(-t*12))*(1-exp(-t/.05))*.55;if((i&4095)===0)yield}
        for(let j=0;j<9;j++){const i0=(.012+.019*j+.0035*j*j+k.U(0,.009))*sr|0,w=sr*.0004*(1+j*.5);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(.7-.05*j);c[i0+i]+=y*exp(-i/w)*2.1/(1+j*.35)}}for(let i=0,m=sr*.4|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* ---------- 夜风：低低的，一阵一阵；香炉里的炭偶尔「噼」一声 ---------- */
    *wa(k){const U=k.U,D=7.4,d=yield*CSnd.qi(k,8,[[130,.7,1,.2,3],[310,.8,.8,.25,4],[720,.9,.32,.3,6],[2300,.7,.09,.3,8]]),o=yield*CSnd.quan(k,d,D);for(let i=0;i<15;i++){const c=U(0,D-.3),n=U(1,4)|0,p=U(-.6,.1);for(let j=0;j<n;j++){const t=c+j*U(.01,.07),a=.1+.5*pow(U(0,1),2);k.nw(o,t,U(.00006,.0002),a*.7,{p});k.burst(o,t,U(.002,.008),U(1500,4800),1300,.9,a,{a:.00006,p})}if(i%5===4)yield}return yield*k.norm(o,.9)},
    /* ---------- 远处的虫子：十来只，各叫各的。蟋蟀一声分三四下，也有拖得长长的；隔着院子和树，亮的都磨掉了 ---------- */
    *wc(k){const U=k.U,SR=k.SR,D=6,N=D*SR|0,m=new Float32Array(N),d=k.buf(D,2);for(let j=0;j<11;j++){const lg=j%4===3,f=lg?U(2700,3300):U(3600,4900),r=lg?U(44,58):U(26,36),n=lg?U(16,30)|0:U(3,5)|0,P=lg?U(1.4,2.2):U(.42,.8),a=pow(U(.35,1),1.6)*(lg?.4:1);let t=U(0,P);const M=max(1,round(D/P)),Q=D/M;for(let q=0;q<M;q++){const t0=q*Q+U(-.02,.02),b=a*U(.75,1.05);if(U(0,1)<.12)continue;for(let i=0;i<n;i++){const L=(.6/r)*U(.9,1.1)*SR|0,i0=(t0+t+i/r+U(-.0008,.0008))*SR|0,g=b*min(1,.55+.2*i)*(lg?sin(3.1416*(i+.5)/n):1),w=6.28318*f*U(.996,1.004)/SR;let ph=U(0,6);for(let h=0;h<L;h++){const x=h/L,e=pow(sin(3.1416*pow(x,.8)),1.4)*(1+.25*k.rn());ph+=w*(1.02-.045*x);m[(i0+h+N)%N]+=(sin(ph)+.12*sin(2.01*ph))*e*g}}if(q&1)yield}yield}
      const h=yield*k.hall(m,D,.8,.45);let z=0,y=0;const q=1-exp(-6.28318*4200/SR);for(let c=0;c<2;c++){z=y=0;for(let i=0;i<N;i++){z+=(m[i]*.3+h[c][i]*1.1-z)*q;d[c][i]=z;if((i&8191)===8191)yield}}const X=.25*SR|0;for(const c of d)for(let i=0;i<X;i++){const g=i/X;c[i]*=g;c[N-1-i]*=g}return yield*k.norm(d,.9)},
    /* ---------- 心：噗、通。瓣膜一关，整个胸口跟着震；手机的小喇叭靠 100 到 800 赫那几层 ---------- */
    *hb(k){const U=k.U;return yield*k.ev('hb',1,.05,2,function*(d,t,s){const r=[1,1.25][s&1]*U(.95,1.05),q=[1,.72][s&1];k.burst(d,t,.16*q,170*r,70*r,.7,3.4,{k:'l',a:.018});k.burst(d,t+.001,.1*q,420*r,190*r,.6,3,{a:.012});k.burst(d,t+.002,.06*q,820*r,360*r,.55,1.4,{a:.009})})},
    /* ---------- 抽出一支签：旁边的签哗啦让开，签身擦着筒口，「嗒」。大的那支厚一点，头上包着金 ---------- */
    *sk(k){const U=k.U;return yield*k.ev('sk',2,.1,1.3,function*(d,t,s){const H=CSnd.HIT.stick-.004,J=(u,g,p,r=1)=>{const f=U(1100,1800)*r;k.nw(d,u,.00006,.7*g,{p});k.burst(d,u,.006,U(2800,4600)*r,2200*r,.8,1.2*g,{a:.0001,p});for(const[x,a,T]of[[.47,.4,.034],[1,.8,.028],[1.7,.5,.02],[2.5,.6,.016],[3.6,.35,.01]])k.mode(d,u,f*x*U(.95,1.05),a*g*U(.4,1.1),T,{a:.0001,p})};J(t,.45,-.1,[1,.75][s]);
      for(let i=0;i<14+6*s;i++){J(t+.006+(H-.01)*U(0,1),U(.08,.34),U(-.5,.5));if(i%4===3)yield}k.burst(d,t,H,[1900,1300][s],[3800,2700][s],1,.6,{a:H*.6});J(t+H,[.9,1.1][s],.05,[1,.66][s]);J(t+H+.007,.4,.1,[1,.7][s]);if(s){k.thud(d,t+H,.45,1.6,.05);k.burst(d,t+H,.03,900,500,.8,.9,{a:.0005});yield;for(const[f,a,T]of[[1174,.5,.5],[1181,.35,.46],[2110,.4,.36],[3063,.5,.3],[4290,.35,.2],[5720,.25,.14],[7300,.15,.1]])k.mode(d,t+H+.004,f*U(.995,1.005),a*.3,T,{a:.0006,p:U(-.3,.3),c:U(0,1)<.5})}})},
    /* 题目的牌子：厚木板，四角包铜，放下来「笃」，吊着的铜环碰两下 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.6,function*(d,t,s){for(const[u,g]of[[0,1],[U(.055,.075),.32]]){k.thud(d,t+u,.6*g,1.35,.07);k.nw(d,t+u,.0003,.8*g);k.burst(d,t+u,.012,2500,1300,.7,1.1*g,{a:.0002});k.burst(d,t+u,.05,760,400,.7,1.5*g,{a:.0008});for(const[f,a,T]of[[242,.7,.08],[391,1,.075],[618,.9,.06],[934,.7,.045],[1480,.45,.03]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{gl:.05,gt:.008,a:.0004});yield}
      for(let i=0;i<5;i++)CSnd.jia(k,d,t+.004+.13*pow(i/5,1.3)+U(0,.01),CSnd.pian(k,U(1300,2300),9),.24*pow(.72,i),.09,U(-.5,.5))})},
    /* ---------- 嘴张开：铜锈黏住的地方先「喀」一声松开，几百斤的下颚沿着铜轴「嘎——嘎——」地往下，石头在底下磨；.8 秒停住；喉咙里一口热气跟着出来 ---------- */
    *op(k){const U=k.U;return yield*k.ev('op',2,.4,1.7,function*(d,t,s){const T=.78,J=[[[.03,.2,280,430],[.27,.15,118,88],[.46,.29,200,480]],[[.03,.25,240,400],[.33,.11,126,96],[.49,.27,190,450]]][s];k.thud(d,t,.6,1.2,.07);CSnd.jia(k,d,t,CSnd.pian(k,340,16),.6,.12,0,.6);k.burst(d,t,.04,900,420,.6,.8,{a:.0008});yield;
      yield*CSnd.zhou(k,d,t+.01,T,J,CSnd.zuo(k,20,150,3500,7),16,{p:-.2,j:.12});yield*CSnd.zhou(k,d,t+.022,T-.02,J.map(([a,b,c,e])=>[a,b,c*1.49,e*1.53]),CSnd.zuo(k,14,260,4200,9),7,{p:.25,j:.12});
      {const w=k.roam(34),w2=k.roam(5),v=x=>{for(const[a,b]of J)if(x*T>a&&x*T<a+b)return 1;return.3};yield*CSnd.feng(k,d,t,T+.05,[[210,250,1.2,.55],[520,620,1.2,.5],[1300,1500,1,.35],[2700,3100,1,.2]],x=>.2*pow(max(0,sin(3.1416*x)),.7)*v(x)*exp(1.1*w()+.4*w2()))}
      k.thud(d,t+T,.6,1,.09);k.burst(d,t+T,.07,420,210,.6,.9,{a:.002});for(const[f,a,W]of[[97,.6,.5],[146,.6,.42],[229,.5,.3],[342,.3,.2]])k.mode(d,t+T,f,a*.35,W,{a:.004});yield;
      {const w=k.roam(11);yield*CSnd.feng(k,d,t+.5,1.15,[[250,220,3,1],[560,480,3,.8],[1180,1050,2.5,.4],[2500,2200,1.6,.16]],x=>.5*pow(sin(3.1416*pow(x,.62)),1.6)*exp(.3*w()))}})},
    /* 镜头推近：整个嘴巴那么大的一口空气，低低「呜」一声 */
    *nr(k){const d=k.buf(1.1,2),w=k.roam(6);yield*k.sub(d,0,1,40,18,.14,1.2,.35,.09,.4);yield*CSnd.feng(k,d,0,1.05,[[112,150,4,1],[205,275,4,1],[390,510,3,.6],[860,1050,1.6,.2]],x=>pow(sin(3.1416*pow(x,.55)),1.7)*exp(.25*w()));return yield*k.end(d,.35,1.8)},
    /* ---------- 玉珠：指头的肉先贴上去，指甲碰到，「叮」。玉是实心的，最低那个音清楚，上面的一下就没了 ---------- */
    *yu(k){const U=k.U;return yield*k.ev('yu',2,.3,1.1,function*(d,t,s){const F=[1174.7,1181][s];k.burst(d,t,.03,420,240,.7,.8,{k:'l',a:.0025});k.burst(d,t+.001,.014,1500,900,.8,.6,{a:.001});for(const[u,g]of[[.002,1],[.0062,.35],[.0145,.14]]){k.nw(d,t+u,.00007,.7*g);k.burst(d,t+u,.004,5200,3600,.7,.9*g,{a:.0001});for(const[x,a,T]of[[1,1,.95],[2.32,.42,.4],[4.25,.34,.22],[6.63,.2,.12],[9.38,.1,.07]])for(const[q,b]of[[1,-1],[1+U(.003,.006),1]]){k.mode(d,t+u,F*x*q,a*g*U(.33,.46),T*U(.85,1.1),{a:.0004,p:b*U(.1,.35),c:b>0})}yield;for(let i=0;i<36;i++){const f=F*1.25*pow(9,(i+U(.05,.95))/36);k.mode(d,t+u,f,g*U(.04,.16),U(.02,.1)*pow(F/f,.3),{a:.0002,p:U(-.5,.5),c:i&1});if(i%6===5)yield}}})},
    /* ---------- 香在烧：细细的「嘶」，忽大忽小，一粒一粒的火星。转圈放 ---------- */
    *si(k){const U=k.U,SR=k.SR,D=2.2,d=k.buf(D+.3,2);for(const c of d){const F=k.flt(),G=k.flt(),r=k.roam(9);F.set(3100,.7);G.set(6900,.8);let q=0,z=0;for(let i=0;i<c.length;i++){if((i&63)===0)q=.13*exp(1.1*r());z+=(q-z)*.01;const v=k.rn();c[i]=(F.bp(v)+.6*G.bp(v))*z;if((i&4095)===4095)yield}}for(let i=0;i<60;i++){const t=(i+U(0,1))/60*D,a=.05+.55*pow(U(0,1),3.5),p=U(-.4,.4);k.nw(d,t,U(.00005,.00016),a*.6,{p});k.burst(d,t,U(.0015,.007),U(1500,6000),1400,.8,a,{a:.00006,p});if(i%10===9)yield}return yield*CSnd.quan(k,d,D)},
    /* 最后一秒：像上发条，铜齿一格一格「喀喀喀喀」，越来越密、越来越紧，到底就停 */
    *jn(k){const U=k.U,d=k.buf(1.06,2);let u=0,n=0;while(u<1){const a=.12+.88*pow(u,1.6),p=U(-.3,.3),t=.004+u;k.nw(d,t,.00005,.4*a,{p});for(let j=0;j<6;j++)k.mode(d,t,1300*pow(4.5,(j+U(0,1))/6)*(1+.35*u),.3*a*U(.3,1),.012*U(.6,1.5),{a:.0002,p});k.burst(d,t,.006,2600*(1+.4*u),1500,.9,.5*a,{a:.0002,p});u+=1/(12+58*pow(u,1.7))*U(.75,1.3);if(++n%8===0)yield}return yield*k.end(d,.02,1.3)},
    /* ---------- 喉咙里的呼噜：声带慢慢地一下一下开合（一秒三十下），气一直漏，忽大忽小；胸口和铜壳跟着颤 ---------- */
    *gw(k){return yield*k.ev('gw',2,.12,1.7,function*(d,t,s){const w=k.roam(2.2),w2=k.roam(13),w3=k.roam(6),w4=k.roam(1.6),V=()=>1+.15*w4(),y=yield*CSnd.hou(k,1.86,{f:u=>[30,34][s]*max(.5,1+.3*w()),w:()=>.05*w2(),Q:()=>[.62,.66][s],ps:()=>2.6,a0:.07,nz:()=>2.5,nb:()=>.06*exp(.6*w3()),a:u=>exp(.4*w2()+.45*w3()),F:[[u=>280*V(),80],[u=>660*V(),130],[1180,190],[2150,280],[3100,420]]},.2,3800);k.put(d,y,t,1,1,-.08,1);yield;k.put(d,y,t+.0061,1,.45,.4,.6)})},
    /* ---------- 眼珠转：铜球在铜窝里磨一下，「叽」，停住轻轻一碰 ---------- */
    *lk(k){const U=k.U;return yield*k.ev('lk',1,.05,1.4,function*(d,t,s){const r=[1,1.09,.93,1.16][s],up=[1.12,.9,1.16,.92][s],T=[.12,.14,.13,.11][s];yield*k.stick(d,t,T,x=>[165,210,150,190][s]*(up>1?.75+.5*x:1.2-.45*x),x=>pow(sin(3.1416*pow(x,.75)),.7),[[930*r,8,.4],[1420*r,12,.9],[2080*r,13,1],[2960*r,13,.8],[4170*r,12,.45]],{up,j:.3});k.burst(d,t,T,2600,3600,.9,.14,{a:.03});CSnd.jia(k,d,t+T+.004,CSnd.pian(k,1500*r,8),.2,.05,0,.7)})},
    /* ---------- 鼻息：两个铜鼻孔往外喷一口气，「哧——」，软软地来，里面抖几下 ---------- */
    *sn(k){return yield*k.ev('sn',2,.08,1.6,function*(d,t,s){const r=[1,.92,1.06][s],w=k.roam(30),T=.36;for(const p of[-.3,.3])yield*CSnd.feng(k,d,t+(p>0?.004:0),T,[[340*r,240*r,1.4,.6],[900*r,640*r,1.4,.9],[2100*r,1500*r,1.2,1],[4400*r,3300*r,.9,.5]],x=>pow(sin(3.1416*pow(x,1.15)),1.5)*(1+.22*exp(-x*4)*sin(6.283*24*x*T))*exp(.2*w()),p)})},
    /* ---------- 嘴慢慢合：铜轴「吱——吱——嘎」，比张开的时候轻、尖一点 ---------- */
    *cr(k){return yield*k.ev('cr',2,.12,1.6,function*(d,t,s){const J=[[[0,.27,230,430],[.34,.13,300,255],[.51,.27,280,510]],[[0,.18,205,330],[.23,.29,250,470],[.58,.2,330,270]],[[0,.32,215,400],[.39,.12,320,280],[.56,.23,262,540]]][s];yield*CSnd.zhou(k,d,t,.8,J,CSnd.zuo(k,18,300,4200,8),7,{p:-.15,j:.14});yield*CSnd.zhou(k,d,t+.012,.78,J.map(([a,b,c,e])=>[a,b,c*1.49,e*1.53]),CSnd.zuo(k,12,500,5200,10),2.6,{p:.25,j:.14});const w=k.roam(30);yield*CSnd.feng(k,d,t,.8,[[330,260,1.2,.06],[900,700,1.2,.05],[1900,1500,1.2,.05]],x=>pow(max(0,sin(3.1416*x)),.6)*exp(.9*w()))})},
    /* ---------- 珠子在舌头上滚：玉碰到铜牙「叮嗒嗒」三下，再骨碌碌地滚回来，舌头是湿的 ---------- */
    *ba(k){const U=k.U;return yield*k.ev('ba',2,.12,1.4,function*(d,t,s){const M=[[1510,.7,.09],[2390,.6,.075],[3480,.4,.055],[620,.6,.08],[395,.6,.09],[4950,.25,.04]];for(const[u,g,p]of[[0,1,-.35],[.072,.7,.35],[.146,.45,-.2]]){k.nw(d,t+u,.0001,.25*g,{p});k.burst(d,t+u,.008,2900,1700,.8,.5*g,{a:.0003,p});for(const[f,a,T]of M)k.mode(d,t+u,f*U(.97,1.03),a*g*.8,T,{a:.0003,p});yield}let u=.17,z=.05;while(u<.62){const x=(u-.17)/.45,g=(1-x)*U(.35,.6),p=.4*sin(9*u);k.burst(d,t+u,.022,U(420,600)*(1-.3*x),300,1.2,1.5*g,{a:.002,p});for(const[f,a,T]of M)k.mode(d,t+u,f*U(.95,1.05),a*g*.2,T*.6,{a:.0008,p});z*=1.09;u+=z*U(.8,1.15)}yield;yield*CSnd.feng(k,d,t+.02,.6,[[420,260,1.4,.5],[1100,700,1.2,.15]],x=>.6*sin(3.1416*pow(x,.6))*(1+.6*sin(6.283*(9*x-3*x*x))))})},
    /* ---------- 假咬：差一根头发就碰到，铜轴硬硬卡住「喀！」，又尖又硬，一点低音都没有；铜须、獠牙跟着抖一下 ---------- */
    *fk(k){const U=k.U,SR=k.SR;return yield*k.ev('fk',2,.05,2,function*(d,t,s){const r=[1,1.06,.95][s],e=k.buf(.35,2);for(const[u,g]of[[0,1],[.0021,.8],[.0054,.6],[.0095,.7],[.0162,.4],[.024,.42],[.037,.22]]){k.nw(e,u,.00005,2.6*g);k.nw(e,u,.00016,1.6*g);k.burst(e,u,.006,6200,4000,.6,1.8*g,{a:.00004});k.burst(e,u,.024,2700,1500,.55,2.2*g,{a:.0001});for(let i=0;i<16;i++){const f=640*r*pow(9.5,(i+U(0,1))/16);k.mode(e,u,f,g*U(.35,1)*.5/(1+pow(f/3600,2)),.075*U(.6,1.4)*pow(640/f,.25),{a:.0001,p:U(-.25,.25)})}yield}
      yield*k.lvl(e,0,e[0].length,.05*SR|0,.95);yield*k.lim(e,.4,.03);yield*k.lvl(e,0,e[0].length,.05*SR|0,1,2);yield*k.add(d,e,t,1);for(let i=0;i<9;i++)CSnd.jia(k,d,t+.03+.2*pow(U(0,1),1.3),U(1900,3600),U(.04,.13),U(.03,.08),U(-.7,.7));yield;for(const c of d){const F=k.flt(),G=k.flt();F.set(430,.7);G.set(430,.7);for(let i=0;i<c.length;i++)c[i]=G.hp(F.hp(c[i]))}yield})},
    /* ---------- 咬：全场最重。嘴带着风合下来；十几对铜牙在千分之几秒里撞在一起「铛！！」，牙还咬着，所以一下就闷住；胸口「咚」；牙缝里崩出碎铜屑 ---------- */
    *bi(k){const U=k.U,SR=k.SR,H=CSnd.HIT.bite-.004;return yield*k.ev('bi',2,.5,0,function*(d,t,s){const e=k.buf(1.4,2),r=[1,.945][s];yield*CSnd.zhuang(k,e,0,.6,.66,.34,0);yield;
      for(const[f,a,T]of[[165,1.3,.5],[232,2.3,.46],[320,2.8,.4],[450,2.8,.34],[640,2.2,.27],[900,1.4,.19]])for(const p of[-.35,.35]){k.burst(e,.001,T*U(.9,1.1),f*r*U(.97,1.03),f*r*.95,4.2,a*.75,{a:.0012,p});yield}
      yield*CSnd.dang(k,e,0,3.8,r,.5);k.burst(e,0,.09,2100,640,.5,1.7,{a:.0002});k.burst(e,0,.04,4700,1900,.5,1.6,{a:.00008});yield;yield*k.lvl(e,0,e[0].length,.3*SR|0,.95);yield*k.lim(e,.26,.05);yield*k.lvl(e,0,e[0].length,.3*SR|0,.78,2.6);
      {const b=k.buf(1.1,2);yield*k.skin(b,0,[60,56][s],.2,.8,1.1,620,{b:2.4});k.thud(b,0,1.3,.8,.2);for(const p of[-.2,.2]){k.burst(b,0,.34,190,95,.8,3.2,{a:.002,p});k.burst(b,0,.22,300,170,.8,1.6,{a:.002,p})}yield*k.sub(b,0,.7,46,52,.05,1.9,.13,.002,.6);yield*k.lvl(b,0,b[0].length,.4*SR|0,.95);yield*k.lim(b,.4,.1);yield*k.lvl(b,0,b[0].length,.4*SR|0,.9,2.2);yield*k.add(e,b,0,1);yield*k.lim(e,.85,.03);yield*k.lvl(e,0,e[0].length,.3*SR|0,1,1.4)}
      const q=k.buf(1.95,2);yield*CSnd.feng(k,q,0,H+.015,[[240,1100,.8,.2],[900,3200,.8,.1]],x=>pow(x,1.7)*min(1,(1-x)*8));yield*k.add(q,e,H,1);yield*k.stick(q,H+.05,.17,x=>120-85*x,x=>.16*(1-x)*min(1,x*9),CSnd.zuo(k,9,620*r,3900,12),{j:.5,up:.9});
      for(let i=0;i<44;i++){const x=(i+U(0,1))/44,u=H+.012+.6*pow(x,1.7),a=.34*pow(1-x,1.2)*U(.2,1),p=U(-1,1)*min(.95,.2+x),f=U(2600,8200);k.nw(q,u,.00005,a*.6,{p});k.burst(q,u,U(.0015,.006),f,f*.75,1,a*.8,{a:.00005,p});if(i%3===0)CSnd.jia(k,q,u,CSnd.pian(k,U(1700,4200),6),a*.5,U(.03,.07),p);if(i%8===7)yield}
      for(const[u,f,g,p]of[[.52,1450,.12,.6],[.68,2100,.09,-.7],[.83,1700,.07,.15]])yield*CSnd.diao(k,q,H+u,f,g,.09,p,3,.075,9);yield*CSnd.dian(k,q,.26,1.05,.5,1.4,.62);yield*k.add(d,q,t,1)})},
    /* ---------- 咬着甩头三下（六个半圈）：牙没有松开，「呜呜」地从喉咙里哼；每甩到一边，铜须「啪」地拍在脸上，风跟着呼一声 ---------- */
    *sh(k){const U=k.U,D=1.15,d=k.buf(1.7,2),w=k.roam(16),am=u=>u<0||u>D+.12?0:(.3+.7*pow(abs(cos(6.2832*3*u/D)),1.3))*(1-.45*u/D),y=yield*CSnd.hou(k,1.42,{f:u=>84*(.86+.26*abs(cos(6.2832*3*u/D)))*(1-.12*u/D),w:()=>.05*w(),Q:()=>.72,ps:()=>3,a0:.06,nz:()=>.9,a:u=>min(1,u/.03)*am(u)+.12*max(0,min(1,(1.36-u)/.1)),F:[[310,80],[660,120],[1240,220],[2350,340]]},.5,2600);k.put(d,y,.004,1,1,-.1,1);yield;k.put(d,y,.0112,1,.4,.5,.5);yield;
      for(let i=0;i<6;i++){const u=.096+D/6*i,g=(1-.09*i)*U(.85,1.1),p=i&1?.5:-.5;for(const[c,b]of[[0,1],[U(.006,.012),.6],[U(.018,.03),.35]]){k.burst(d,u+c,.012,2600,1400,.7,.75*g*b,{a:.0003,p});k.burst(d,u+c,.03,900,520,.8,.6*g*b,{a:.0006,p});CSnd.jia(k,d,u+c,CSnd.pian(k,U(1200,2100),9),.5*g*b,.07,p,.8)}yield;yield*CSnd.feng(k,d,u-.09,.18,[[260,520,.9,.4*g],[700,1500,.9,.2*g]],x=>pow(sin(3.1416*x),1.5),-p*.5)}return yield*k.end(d,.2,1.7)},
    /* ---------- 「嗯？」：闭着嘴先从鼻子出来，嘴慢慢开一点，最后往上翘 ---------- */
    *hm(k){return yield*k.ev('hm',2,.06,1.6,function*(d,t,s){const r=[1,1.07][s],q=1.29,w=k.roam(12),w2=k.roam(4),f=k.seg([[0,122],[.05*q,106],[.13*q,110],[.21*q,142],[.3*q,190]]),a=k.seg([[0,0],[.03*q,.7],[.1*q,.85],[.2*q,1],[.25*q,.75],[.31*q,0]]),y=yield*CSnd.hou(k,.43,{f:u=>f(u)*r,w:()=>.03*w()+.03*w2(),Q:()=>.95,ps:()=>2.2,a0:.055,nz:()=>.5,nb:u=>.05*a(u),a,F:[[u=>330+260*min(1,u/.35),80],[u=>760+500*min(1,u/.35),130],[2250,220],[3000,300],[3900,400]]},.12,3600);k.put(d,y,t,1,1,0,1)})},
    /* ---------- 心虚的笑：「吼、吼、吼、吼、吼」，很低，从肚子里一口一口顶出来；头点一下一声，一声比一声低，最后一声拖一点 ---------- */
    *la(k){return yield*k.ev('la',2,.2,1.7,function*(d,t,s){const N=5,P=.33,L=.2,B=[[122,118,116,110,95],[116,121,113,115,93]][s],f=[],a=[[0,0]],nb=[[0,0]],v=[];for(let i=0;i<N;i++){const u=P*i+.035,F=B[i],e=i===N-1?1.5:1;f.push([u,F*1.2],[u+.045,F*1.34],[u+.6*L*e,F*1.02],[u+1.2*L*e,F*.7]);a.push([u,0],[u+.014,.25],[u+.045,1],[u+.6*L*e,.8],[u+L*e,.2],[u+1.25*L*e,0]);nb.push([u-.03,0],[u,.3],[u+.03,.18],[u+.06,.03],[u+L*e,.06],[u+1.3*L*e,0]);v.push([u,.55],[u+.06,1],[u+1.2*L*e,.4])}
      const fs=k.seg(f),as=k.seg(a),ns=k.seg(nb),vs=k.seg(v),w=k.roam(14),w2=k.roam(5),y=yield*CSnd.hou(k,1.92,{f:fs,w:()=>.03*w()+.03*w2(),Q:()=>.94,ps:()=>2.4,a0:.05,nz:()=>.5,nb:ns,a:as,F:[[u=>310+240*vs(u),90],[u=>600+300*vs(u),110],[2150,190],[2900,260],[3700,330]]},.14,5200);k.put(d,y,t,1,1,-.05,1);yield;for(let i=0;i<N;i++){const u=P*i;yield*CSnd.feng(k,d,max(0,t+u-.02),.12,[[760,900,2.2,.62],[1750,1600,2,.45],[3300,3000,1.5,.28]],x=>pow(sin(3.1416*pow(x,.7)),1.5));yield*k.sub(d,t+u+.05,.24,47,26,.05,1.2,.075,.012,.3)}})},
    /* ---------- 真话的大钟：庙里那口铜钟，一根木头撞上去，「当——」，正、暖；每个音都是差一点点的一对，慢慢地晃 ---------- */
    *zh(k){const U=k.U,d=k.buf(3.6,2),F=121.6,M=[],t=.003;for(const[x,g,T]of[[1,.7,3.6],[2.42,1,3],[2.61,.35,2.4],[4.04,.75,2],[4.62,.35,1.7],[5.46,.7,1.5],[6.5,.4,1.2],[7.15,.55,1.1],[8.4,.45,.9],[9.6,.45,.8],[11.3,.4,.65],[13.2,.36,.5],[15.4,.3,.4],[17.9,.25,.3],[20.6,.2,.25]])for(const[q,a,p]of[[1,.62,-.3],[1+U(.002,.007),.6,.3]])M.push([F*x*q*U(.997,1.003),g*a,T,.0012,p,U(1,3),U(.05,.25)]);yield*k.bank(d,t,M,.006,.05);k.thud(d,t,.9,1.1,.09);k.burst(d,t,.06,520,260,.6,2,{a:.0012});k.burst(d,t,.025,1500,800,.7,1.4,{a:.0004});k.burst(d,t,.008,3600,2200,.7,1,{a:.0002});yield;for(let i=0;i<90;i++){const f=390*pow(18,(i+U(0,1))/90);k.mode(d,t,f,U(.06,.3),U(.07,.4)*pow(390/f,.3),{a:.0004,p:U(-.5,.5),c:i&1});if(i%7===6)yield}return yield*CSnd.dian(k,d,.28,2.4,1.2,1.6,.62)},
    /* 一把小编钟从低扫到高：十六口，越扫越快，一声叠着一声（五声音阶，跟大钟合得上）；金粉飘上去 */
    *bz(k){const U=k.U,d=k.buf(2.3,2),P=[1,1.125,1.3333,1.5,1.6667],N=16;for(let i=0;i<N;i++){const x=i/(N-1),F=587.3*P[i%5]*pow(2,i/5|0)*U(.997,1.003),t=.004+.66*pow(x,.86)+(i?U(-.012,.012):0),g=.62+.38*x*U(.6,1),p=-.6+1.2*x;k.nw(d,t,.00006,g,{p});k.burst(d,t,.006,min(9000,F*6),min(6000,F*3.5),.7,g,{a:.00006,p});k.burst(d,t,.03,900,520,.7,.6*g,{a:.0005,p});let j=0;for(const[r,a,q]of[[1,1,1.5],[2.76,.7,.75],[2.81,.4,.68],[5.4,.45,.42],[5.52,.3,.38],[8.93,.3,.24],[13.3,.15,.15]]){if(F*r>14000)continue;k.mode(d,t,F*r*U(.996,1.004),a*g*.3,q,{a:.0003,p:p+U(-.1,.1),c:j++&1});k.mode(d,t,F*r*(1+U(.0016,.0045)),a*g*.13,q*.8,{a:.0003,p:p+U(-.1,.1),c:j&1});if(j===3)yield}yield}
      for(let i=0;i<30;i++){const x=(i+U(0,1))/30,u=.4+1.4*x,p=U(-.95,.95),a=.13*(1-x)*U(.3,1);k.burst(d,u,U(.004,.012),U(5200,9500),4600,1.1,a,{a:.0004,p});CSnd.jia(k,d,u,CSnd.pian(k,U(3600,6400),5),a*.8,U(.05,.14),p,.7);if(i%5===4)yield}return yield*CSnd.dian(k,d,.22,1.6,.8,1.5,.6)},
    /* 铜钱丢进铜钱堆：「哗叮」，一枚撞好几枚，每碰到一枚都是另一个音，马上被别的压住 */
    *cn(k){const U=k.U;return yield*k.ev('cn',2,.08,1.3,function*(d,t,s){let u=0,h=.022,g=1;const F=[2300,2520,2120,2400][s];for(let i=0;i<11;i++){const p=U(-.3,.3);k.nw(d,t+u,.00004,.9*g,{p});k.burst(d,t+u,U(.002,.005),U(6000,9500),5200,.7,1.2*g,{a:.00004,p});k.burst(d,t+u,.01,U(1500,2600),1300,.8,.6*g,{a:.0002,p});for(let j=0;j<17;j++){const f=F*pow(4,(j+U(0,1))/17);k.mode(d,t+u,f,.32*g*U(.2,1),(i<2?.1:.06)*U(.4,1.6)*pow(F/f,.4),{a:.00012,p:p+U(-.2,.2),c:j&1})}u+=h*U(.25,1.7);g*=U(.6,.95);if(i&1)yield}})},
    /* 嘴轻轻合一下：几颗大铜牙碰一碰，「喀」，闷闷的 */
    *cl(k){const U=k.U;return yield*k.ev('cl',2,.06,1.6,function*(d,t,s){const r=[1,1.05,.95][s];for(const[u,g]of[[0,1],[.0052,.6],[.017,.3]]){k.nw(d,t+u,.0002,g);k.burst(d,t+u,.012,2300,1200,.7,1.1*g,{a:.0003});k.burst(d,t+u,.04,620,330,.7,1.2*g,{a:.001});for(const[f,a,T]of[[318,.9,.08],[471,1,.075],[702,1,.065],[1040,.8,.055],[1530,.6,.045],[2240,.4,.035],[3290,.2,.025]])k.mode(d,t+u,f*r*U(.98,1.02),a*g*.5,T,{a:.0004,p:U(-.25,.25)});yield}k.thud(d,t,.3,1.5,.05)})},
    /* ---------- 名牌：一块铜牌从牙缝里抽出来，刮一下，再「叮、嗒」咬住 ---------- */
    *tb(k){const U=k.U,d=k.buf(.62,2),M=[[760,9,.5],[1190,12,.9],[1830,13,1],[2670,13,.9],[3820,12,.6],[5300,10,.35]];yield*k.stick(d,0,.17,x=>190+150*x,x=>.6*pow(sin(3.1416*pow(x,.7)),.7),M,{up:1.15,j:.5,p:-.15});yield*CSnd.feng(k,d,0,.18,[[2400,3800,.8,.4]],x=>sin(3.1416*x));for(const[t,f,g,p]of[[.2,880,1,.1],[.2034,1240,.7,-.1],[.287,820,.5,.05]]){CSnd.jia(k,d,t,CSnd.pian(k,f,16),g*1.1,.26,p,.85);k.burst(d,t,.02,1500,800,.7,.9*g,{a:.0004});k.ms(d,t,1,.02,.5*g,[[330,1,.06],[496,.9,.05]],{a:.0006});yield}return yield*k.end(d,.12,1.5)},
    /* ---------- 名牌咬断：铜牌先「喀」地裂开，牙再「铛」地撞在一起；两半掉在石板上 ---------- */
    *sp(k){const U=k.U,SR=k.SR,H=CSnd.HIT.snap-.004,d=k.buf(1.8,2),e=k.buf(1.2,2),t=H-.044;for(const[u,g]of[[0,1],[.0016,.8],[.0061,.6],[.0127,.5],[.021,.35]]){k.nw(d,t+u,.00005,1.3*g);k.burst(d,t+u,.006,6000,3800,.6,1*g,{a:.00004});k.burst(d,t+u,.018,2500,1400,.55,1.1*g,{a:.0001});CSnd.jia(k,d,t+u,CSnd.pian(k,U(1000,1700),14),.6*g,.06);yield}yield*k.lvl(d,0,d[0].length,0,.5);
      yield*CSnd.zhuang(k,e,0,.85,.8,.17,.55);for(const[f,a,T]of[[250,1.8,.32],[350,2.1,.28],[500,2,.23],[710,1.5,.18]])for(const p of[-.35,.35]){k.burst(e,.001,T,f*U(.97,1.03),f*.95,4.2,a,{a:.0015,p});yield}yield*CSnd.dang(k,e,0,2.2,1.22,.42,{hd:1.1});k.burst(e,0,.06,2600,900,.5,1.8,{a:.0002});yield;yield*k.lvl(e,0,e[0].length,.3*SR|0,.95);yield*k.lim(e,.32,.05);yield*k.lvl(e,0,e[0].length,.3*SR|0,1,2.8);yield*k.add(d,e,H,1);
      for(const[u,f,g,p]of[[.5,980,.2,-.55],[.62,1160,.18,.6]])yield*CSnd.diao(k,d,H+u,f,g,.16,p,4,.1,14);return yield*CSnd.dian(k,d,.28,.95,.5,1.5,.58)},
    /* ---------- 大话精：低音唢呐「哇、哇、哇、哇～～～」，手掌捂着碗口一开一合，一路滑到底 ---------- */
    *so(k){const SR=k.SR,L=[[0,.24,329.6,300,1],[.31,.24,311.1,329,1],[.62,.24,293.7,311,1],[.93,.5,277.2,294,1.05],[1.43,.17,261,277,1],[1.6,.17,233,261,.95],[1.77,.17,196,233,.9],[1.94,.2,150,196,.8]],T=2.3,y=yield*CSnd.suo(k,T,L,1,.05),d=k.buf(2.6,2),X=k.flt(),W=k.seg([[0,0],[.1,1],[.24,.2],[.31,0],[.41,1],[.55,.2],[.62,0],[.72,1],[.86,.2],[.93,0],[1.08,1],[1.24,.3],[1.4,1],[1.56,.3],[1.72,.9],[1.9,.2],[2.14,0]]);let m=1e-9;for(let i=0;i<y.length;i++){if((i&31)===0)X.set(430*pow(4.2,W(i/SR)),1.5);const v=X.bp(y[i])*1.5+y[i]*(.1+.16*W(i/SR));y[i]=v;m=max(m,abs(v));if((i&2047)===2047)yield}yield;k.put(d,y,.002,1,1/m,0,1);yield;return yield*CSnd.dian(k,d,.2,1,.25,1.4,.66)},
    /* 大鼓：庙里那一面 */
    *dg(k){const U=k.U;return yield*k.ev('dg',1,.15,2,function*(d,t,s){yield*k.skin(d,t,[72,68,76][s],[.14,.22,.1][s],1,1.6,640,{b:1.4});k.nw(d,t,.0014,.5);k.burst(d,t,.012,1900,1100,.7,.4,{a:.0005});k.burst(d,t,.04,900,450,.6,.5,{a:.001});k.burst(d,t,.45,300,140,.45,2,{a:.002})})},
    /* 中钟（调高低放）、铜钹 */
    *zc(k){const U=k.U,d=k.buf(2,2),F=587.3,t=.003;for(const[u,b]of[[0,1],[.0024,.45]]){k.nw(d,t+u,.0001,.9*b);k.burst(d,t+u,.012,3400,1900,.6,1.2*b,{a:.0002});k.burst(d,t+u,.05,900,520,.6,1.2*b,{a:.0006});let i=0;for(const[x,a,T]of[[.5,.26,1],[1,.8,.8],[1.183,.45,.5],[1.506,.3,.36],[2,1,.5],[2.514,.36,.3],[2.662,.34,.27],[3.011,.7,.3],[4.166,.5,.2],[5.433,.38,.14],[6.796,.28,.1],[8.215,.2,.07]]){k.mode(d,t+u,F*x*U(.997,1.003),a*b*.26,T*1.8,{a:.0004,p:-.25+U(-.1,.1),c:i++&1});k.mode(d,t+u,F*x*(1+U(.002,.005)),a*b*.2,T*1.6,{a:.0004,p:.25+U(-.1,.1),c:i&1});yield}for(let j=0;j<24;j++)k.mode(d,t+u,F*1.3*pow(10,(j+U(0,1))/24),b*U(.04,.16),U(.04,.18),{a:.0003,p:U(-.3,.3),c:j&1});yield}return yield*CSnd.dian(k,d,.18,1.5,.7,1.5,.62)},
    *dc(k){return yield*k.ev('dc',2,.3,1.2,function*(d,t,s){yield*CSnd.bo(k,d,t,[1.9,1.7][s],[430,455][s])})},
    /* ---------- 抽签：竹签敲在竹签上，竹子是空的，又脆又短 ---------- */
    *tq(k){const U=k.U;return yield*k.ev('tq',1,.02,1.4,function*(d,t,s){const f=U(1180,1420);for(const[u,g]of[[0,1],[U(.004,.009),U(.3,.6)]]){k.nw(d,t+u,.00007,1.1*g);k.burst(d,t+u,.006,3600,2300,.7,1.6*g,{a:.0001});k.burst(d,t+u,.03,1500,1000,1.1,.7*g,{a:.0003});for(const[x,a,T]of[[.46,.5,.03],[1,1,.034],[1.62,.6,.026],[2.42,.75,.022],[3.3,.5,.016],[4.6,.35,.012],[6.1,.2,.008]])k.mode(d,t+u,f*x*U(.96,1.04),a*g*U(.6,1.2),T*U(.8,1.2),{a:.0001})}})},
    /* 从签筒里抽出一支：别的竹签哗啦让开，最后「嗒」一声 */
    *cq(k){const U=k.U,d=k.buf(.42,2),J=(t,g,p)=>{const f=U(1100,1900);k.nw(d,t,.00006,.7*g,{p});k.burst(d,t,.006,U(2800,4600),2200,.8,1.2*g,{a:.0001,p});for(const[x,a,T]of[[1,.8,.026],[1.7,.5,.02],[2.5,.6,.016],[3.6,.35,.01]])k.mode(d,t,f*x*U(.95,1.05),a*g*U(.4,1.1),T,{a:.0001,p})};for(let i=0;i<30;i++){const x=(i+U(0,1))/30;J(.004+.2*x,(.16+.5*sin(3.14*pow(x,.7)))*U(.3,1),U(-.5,.5));if(i%4===3)yield}k.burst(d,0,.17,1700,3600,1,.42,{a:.05});J(.232,1,0);J(.239,.5,.1);return yield*k.end(d,.08,1.3)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
    *xl(k){const U=k.U;return yield*k.ev('xl',1,.15,1.5,function*(d,t,s){k.nw(d,t,.0002,1.2);k.burst(d,t,.014,3400,1900,.6,1.8,{a:.0001});k.burst(d,t,.07,1700,1000,.55,1.2,{a:.0004});for(let i=0;i<78;i++){const f=[610,660][s]*pow(13,(i+U(.02,.98))/78);k.mode(d,t,f,U(.08,.4)/pow(f/600,.25),.42*pow(600/f,.4)*U(.4,1.2),{gl:-.13,gt:.055,a:.0004,c:i&1});if(i%6===5)yield}})},
  }})();
}
// ===== 玩法：手指按住神兽嘴里的珠子，回答大家的问题；它觉得你说谎就咬下来，自己放手算心虚 =====
const KEY='ch1',NMIN=1,NMAX=10,TMAX=99;
const S={n:4,nm:[],snd:1,g:null,end:0,us:[[],[]],sn:0,bt:[],best:0,hm:0,ok:0};   // us 出过的题目（小、大）；bt 这一桌每个人当过几次大话精（sn 个人的时候记的）；best 一个人玩最多拿过几分；ok 按过几次了
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
const roundsOf=n=>n===1?TMAX:n<=3?3:n<=6?2:1,PTS=[1,3],ODDS=[3,5];   // 每个人答几题；小问题、大问题几分；十次咬几次
const ANS=5,SAFE=.6,SLIP=2.1;                                    // 几秒回答；按下去多久以内放开不算；手指离珠子几倍远算滑走
const rnd=(a,b)=>a+(b-a)*fair(10001)/10000;
// —— 一局：f 谁先，t 第几个轮次，sc 分数，tr 真话几次，bi 被咬几次，ru 心虚几次，tie 真的一样的时候谁排前面（开局抽好），kd 小 0 大 1，q 第几题（-1 大家自己问），ch 还能换几题 ——
function newGame(n){const z=()=>Array(n).fill(0),od=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=fair(i+1);[od[i],od[j]]=[od[j],od[i]]}return{n,f:n>1?fair(n):0,t:0,sc:z(),tr:z(),bi:z(),ru:z(),tie:od,ph:n>1?'draw':'pick',kd:0,q:-1,ch:2,win:-1,lose:-1,nw:0}}
const whoOf=g=>(g.f+g.t)%g.n,turnsOf=g=>g.n*roundsOf(g.n),roundOf=g=>Math.floor(g.t/g.n)+1;
// 抽一题没出过的；全部出完才从头来。一个人玩的时候不出「在座」的题目
function takeQ(kd,n){const fit=i=>n>1||!/在座|刚才/.test(QS[kd][i]);let P=[];for(let k=0;k<2;k++){const u=new Set(S.us[kd]);P=[];for(let i=0;i<QS[kd].length;i++)if(!u.has(i)&&fit(i))P.push(i);if(P.length)break;S.us[kd]=S.us[kd].filter(i=>!fit(i))}const q=P[fair(P.length)];S.us[kd].push(q);return q}
function pickKind(g,kd){if(g.ph!=='pick')return false;g.kd=kd?1:0;g.q=takeQ(g.kd,g.n);g.ch=2;g.ph='ask';return true}
function swapQ(g){if(g.ph!=='ask'||g.ch<1)return false;g.ch--;g.q=takeQ(g.kd,g.n);return true}
function ownQ(g){if(g.ph!=='ask'||g.q<0)return false;g.q=-1;return true}
const textOf=g=>g.q<0?'大家问他一题，问什么都可以':QS[g.kd][g.q];
// 有结果了：how 是 true 真话、bite 被咬、run 心虚。马上记下来，重开网页也赖不掉
function settle(g,how){if(g.ph!=='ask')return null;const p=whoOf(g),d=how==='true'?PTS[g.kd]:how==='run'&&g.n>1?-1:0;(how==='true'?g.tr:how==='bite'?g.bi:g.ru)[p]++;g.sc[p]+=d;g.t++;const o={p,how,d,kd:g.kd,end:false};if(g.n===1?how!=='true'||g.t>=TMAX:g.t>=turnsOf(g)){g.ph='over';o.end=true;finish(g)}else g.ph='pick';return o}
// 名次：分数多的前面；一样就看谁心虚少，再看谁被咬少，再一样照开局抽好的
function rankOf(g){const p=i=>g.tie.indexOf(i);return Array.from({length:g.n},(_,i)=>i).sort((a,b)=>g.sc[b]-g.sc[a]||g.ru[a]-g.ru[b]||g.bi[a]-g.bi[b]||p(a)-p(b))}
function finish(g){if(g.n===1){g.nw=g.sc[0]>S.best?1:0;S.best=Math.max(S.best,g.sc[0]);return}const r=rankOf(g);g.win=r[0];g.lose=r[g.n-1];if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[g.lose]++}
// —— 存档 ——
function okGame(g){try{const n=g.n,arr=(a,x,y)=>Array.isArray(a)&&a.length===n&&a.every(v=>isInt(v,x,y));if(!isInt(n,NMIN,NMAX)||!isInt(g.f,0,n-1)||!isInt(g.t,0,n===1?TMAX:turnsOf(g))||!arr(g.sc,-99,297)||!arr(g.tr,0,TMAX)||!arr(g.bi,0,TMAX)||!arr(g.ru,0,TMAX)||!arr(g.tie,0,n-1)||new Set(g.tie).size!==n||!['draw','pick','ask','over'].includes(g.ph)||!isInt(g.kd,0,1)||!isInt(g.q,-1,QS[g.kd].length-1)||!isInt(g.ch,0,2)||!isInt(g.win,-1,n-1)||!isInt(g.lose,-1,n-1))return null;
 let c=0;for(let i=0;i<n;i++)c+=g.tr[i]+g.bi[i]+g.ru[i];if(c!==g.t||g.ph==='draw'&&(n<2||g.t)||g.ph==='over'&&n>1&&(g.t!==turnsOf(g)||g.win<0||g.lose<0||g.win===g.lose)||g.ph!=='over'&&(g.win>=0||g.lose>=0||n>1&&g.t>=turnsOf(g)))return null;const s=a=>a.slice();return{n,f:g.f,t:g.t,sc:s(g.sc),tr:s(g.tr),bi:s(g.bi),ru:s(g.ru),tie:s(g.tie),ph:g.ph,kd:g.kd,q:g.q,ch:g.ch,win:g.win,lose:g.lose,nw:g.nw===1?1:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,297)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,9)?o.ok:0;S.us=[0,1].map(i=>Array.isArray(o.us)&&Array.isArray(o.us[i])?[...new Set(o.us[i].filter(v=>isInt(v,0,QS[i].length-1)))]:[]);if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice()}else{S.sn=0;S.bt=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，draw 抽谁先，pick 选大小问题，ask 题目出来等他按，ans 按着回答，think 它在想，bite 咬，true 真话，run 心虚，win 老实人，lose 大话精，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,who:0,cut:0,near:0,ht:0,tt:0,pl:null,res:'',o:null,slip:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof CSnd!=='undefined'&&CSnd.HIT&&CSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.2,v):0};   // 喇叭慢多少秒：最重的那几下早一点叫
// 神兽的脸：每一样东西各自慢慢变，新的来了旧的就停
const TWB={};
function face(o,t=.2,ez=EZ.io){for(const k in o){if(TWB[k])TWB[k].kill();TWB[k]=null;const v=o[k],ar=Array.isArray(v),a=ar?BS[k].slice():BS[k];if(t<=0){BS[k]=ar?v.slice():v;continue}TWB[k]=seq().tw(0,t,e=>{BS[k]=ar?v.map((x,i)=>mix(a[i],x,e)):mix(a,v,e)},ez)}}
const calmFace={look:[0,0],lu:[0,0],ld:0,br:[0,0],ear:0,yaw:0,pit:0,rol:0,y:0,tg:0,sn:0,still:0};
function fresh(){for(const q of RUN)q.kill();RUN.clear();for(const k in TWB)TWB[k]=null;busy=false;A.tk++;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,cut:0,near:0,ht:0,tt:0,pl:null,res:'',slip:0});V.fade=1;V.dim=1;V.wv[3]=0;V.rad=0;V.ca=0;V.fog=.4;LK.k=1;sweep();Object.assign(BS,{on:true,op:0,hot:.5,gl:.25,gc:[1,.34,.10]});for(const k in calmFace)BS[k]=Array.isArray(calmFace[k])?calmFace[k].slice():calmFace[k];Object.assign(BL,{on:false,p:[0,0,0],hot:.2,sun:0,ring:0,sh:0});Object.assign(TB,{on:false,k:0})}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}
// 平常会眨眼、动耳朵；首页的时候眼睛到处看
function alive(dt){A.bk=(A.bk??1.4)-dt;if(A.bk<=0&&!BS.still){A.bk=rnd(1.8,4.6);if(['home','draw','pick','ask','over'].includes(mode)&&!(TWB.lu&&!TWB.lu.done)){face({lu:[1,1]},.07);later(.10,()=>{if(!BS.still)face({lu:[0,0]},.12)})}if(fair(2))seq().tw(.1,.5,k=>{BS.ear=Math.sin(k*PI*3)*(1-k)})}
 if(mode==='home'||mode==='pick'){A.lk=(A.lk??1)-dt;if(A.lk<=0){A.lk=rnd(1.1,2.6);face({look:fair(3)?[rnd(-.8,.8),rnd(-.4,.3)]:[0,0],br:fair(3)?[0,0]:[rnd(-.4,.7),rnd(-.4,.7)]},.22)}}}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({draw:toDraw,pick:toPick,ask:()=>toAsk(true),over:toOver})[g.ph]()}
// 抽谁先：神兽的眼睛跟着名字一个一个看，停在谁那里就谁先
function toDraw(){const g=S.g,n=g.n;fresh();mood(.8,1,.9);busy=true;setM('draw');sfx.amb(.2);const N=n*2+fair(n)+3,L=[];for(let i=N;i>=0;i--)L.push(((g.f-i)%n+n*9)%n);let t=.35;L.forEach((i,j)=>{const last=j===L.length-1;later(t,()=>{ui.spin(i);sfx.tick(j/L.length);face({look:[j%2?.7:-.7,-.2]},.06);if(last){face({look:[0,0],br:[.6,.6],op:.4},.12);later(.5,()=>face({br:[0,0],op:0},.4));sfx.draw();haptic(24);A.shake=.006;busy=false;ui.drawn()}});t+=.075+.30*Math.pow(j/L.length,4)})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='pick';save();sfx.swish();cutTo(()=>{ui.hide();toPick()})}
// —— 轮到谁：选小问题还是大问题 ——
function toPick(){const g=S.g;fresh();A.who=whoOf(g);mood(.85,1,.95);setM('pick');sfx.amb(.15)}
function choose(kd){const g=S.g;if(busy||mode!=='pick'||!pickKind(g,kd))return false;save();sfx.stick(kd);haptic(kd?[14,30,14]:12);toAsk(false);return true}
// —— 题目出来，它张开嘴，珠子发亮，等他按 ——
function toAsk(cut){const g=S.g;if(cut){fresh();A.who=whoOf(g)}busy=true;mood(.85,1.05,.9);setM('ask');BL.ring=0;later(cut?.1:.18,()=>{sfx.card();sfx.open();face({op:1,look:[0,-.5],br:[.2,.2],gl:.55},.8);seq().at(.18,()=>{BL.on=true;BL.p=[0,-.03,-.8]}).tw(.18,.5,k=>{BL.p=[0,-.03*(1-k),-.8*(1-k)];BL.hot=mix(.2,1,k)},EZ.out3);V.fog=.5});later(cut?.6:.75,()=>{busy=false;ui.pads();tips()})}
function tips(t){ui.hint(t||'手指按住嘴里的珠子')}
function change(){const g=S.g;if(busy||mode!=='ask'||!swapQ(g))return;save();sfx.card();haptic(8);face({br:[.7,-.3]},.15);later(.5,()=>{if(mode==='ask')face({br:[.2,.2]},.3)});ui.ask(true);ui.pads()}
function own(){const g=S.g;if(busy||mode!=='ask'||!ownQ(g))return;save();sfx.card();haptic(8);ui.ask(true);ui.pads()}
// —— 按住：五秒回答 ——
function press(){const g=S.g;if(mode!=='ask'||busy||V.fade<.6||!g)return false;A.ht=0;A.slip=0;A.near=1;A.tk2=(A.tk2||0)+1;setS('ans');BL.hot=1;BL.ring=1;sfx.press();sfx.near();sfx.ans();sfx.amb(.5);haptic(12);face({look:[0,-.55],br:[-.2,-.2],op:1,gl:.7},.35);mood(.62,1,.6);V.fog=.62;ui.say('大声回答');ui.hint(S.ok<2?'手不要放开':'');if(S.ok<9){S.ok++;save()}return true}
function ansStep(dt){if(mode!=='ans')return;A.ht+=dt;BL.ring=clamp(1-A.ht/ANS,0,1)||.0001;if(A.ht>1.6)ui.hint('');if(A.ht>=ANS)toThink()}
// 手指被系统抢走、切出去：不算，重新按同一题
function cancel(t){if(mode!=='ans'&&mode!=='think')return;const g=S.g;fresh();A.who=whoOf(g);BS.op=1;BS.gl=.55;BL.on=true;BL.hot=1;mood(.85,1.05,.9);setS('ask');sfx.rest();sfx.amb(.2);sfx.heart(0);ui.pads();tips(t||'再按住一次');CM.v&&CM.v.fill(0)}
// —— 它在想：几次吓人的动作，时间都是抽的；咬不咬也在这里抽，跟动作没有关系 ——
function planOf(kd){const fk=kd?1+(fair(10)<4?1:0):fair(10)<6?1:0,T=rnd(Math.max(2.6,1.9+fk*1.1),6.5),m=Math.max(fk,Math.min(6,Math.floor((T-1.0)/.95))),L=[];const O=['look','squint','sniff','creak','ball'];for(let i=0;i<m;i++)L.push(i<fk?'fake':O[fair(O.length)]);for(let i=m-1;i>0;i--){const j=fair(i+1);[L[i],L[j]]=[L[j],L[i]]}const sp=(T-1.0)/m,ev=L.map((k,i)=>({k,t:.45+sp*i+rnd(0,Math.max(0,sp-.95))}));return{T,h:rnd(.35,.60),ev}}
function toThink(){const g=S.g;setS('think');A.pl=planOf(g.kd);A.res=fair(10)<ODDS[g.kd]?'bite':'true';A.tt=0;A.hs=A.sb=A.hq=0;BL.ring=0;ui.say('它在想……');ui.hint('');sfx.heart(.15);sfx.growl(.35,1.2);sfx.amb(.8);face({br:[-.55,-.55],look:[0,-.35]},.35);mood(.52,.95,.45)}
const EV={
 look(){const s=fair(2)?1:-1;sfx.look();face({look:[.95*s,-.1]},.16);later(.45,()=>on()&&(sfx.look(),face({look:[-.8*s,-.1]},.2)));later(.85,()=>on()&&face({look:[0,-.4]},.2))},
 squint(){const s=fair(2),a=[-.9,.95],b=[.62,0];if(s){a.reverse();b.reverse()}sfx.growl(.25,.7);face({br:a,lu:b,look:[s?.35:-.35,-.4],rol:s?.05:-.05},.26);later(.75,()=>on()&&face({br:[-.5,-.5],lu:[0,0],look:[0,-.4],rol:0},.22))},
 sniff(){sfx.sniff();for(const t of[0,.34])later(t,()=>{if(!on())return;seq().tw(0,.26,k=>{BS.sn=Math.sin(k*PI)});face({y:.03},.1);later(.12,()=>face({y:0},.14));for(let i=0;i<8;i++)for(const s of[-1,1])emit({k:2,x:s*.20,y:.52,z:.72,vx:s*R(.15,.5),vy:R(-.35,.05),vz:R(.7,1.5),dr:1.7,s:R(.05,.10),gr:R(.4,.8),gd:2,c:[.40,.38,.36],a:.22,L:R(.5,1),fi:.03,fo:.7})})},
 creak(){sfx.creak(.75);face({op:.70},.75);later(.95,()=>on()&&!A.hs&&face({op:1},.3))},
 ball(){sfx.ball();haptic([12,60,12,60,12]);seq().tw(0,.6,k=>{BL.sh=1-k}).at(.61,()=>{BL.sh=0});face({tg:.5},.12);later(.3,()=>face({tg:0},.25))},
 fake(){face({br:[-1,-1],look:[0,-.7]},.05);later(.03,()=>{if(!on())return;face({op:.45,pit:.05},.09,EZ.in2);later(.085,()=>{if(!on())return;sfx.fake();haptic([45,20,20]);A.shake=Math.max(A.shake,.026);for(let i=0;i<14;i++)emit({k:3,x:R(-.5,.5),y:R(-.1,.1),z:.42,vx:R(-1.4,1.4),vy:R(-.6,1.4),vz:R(.2,1.2),g:4,dr:1.2,s:R(.005,.010),c:[2,1.2,.45],L:R(.2,.45),st:R(1,2),fi:.01,fo:.3,fl:-99})});later(.26,()=>on()&&face({op:1,pit:0,br:[-.5,-.5]},.42))})}};
const on=()=>mode==='think'&&!BS.still;
function thinkStep(dt){if(mode!=='think')return;const p=A.pl;A.tt+=dt;const k=clamp(A.tt/p.T);A.hb=(A.hb||0)-dt;if(A.hb<=0&&!A.hq){A.hb=.3;sfx.heart(.2+.8*k)}for(const e of p.ev)if(!e.d&&A.tt>=e.t&&A.tt<p.T-p.h-.05){e.d=1;EV[e.k]()}
 const sl=spk();if(!A.hq&&A.tt>=p.T-p.h-sl){A.hq=1;sfx.heart(0);sfx.hush()}
 if(!A.hs&&A.tt>=p.T-p.h){A.hs=1;for(const q in TWB)if(TWB[q])TWB[q].kill();BS.still=1;BL.sh=0;BS.sn=0}
 if(!A.sb&&A.tt>=p.T-(A.res==='bite'?hitOf('bite',.05):0)-sl){A.sb=1;A.res==='bite'?sfx.bite():sfx.truth()}
 if(A.tt>=p.T-(A.res==='bite'?.07:0))end(A.res)}
// 手放开、滑走
function letgo(slip){if(mode==='ans'&&A.ht<SAFE){cancel('按住，不要放开');return}if(mode!=='ans'&&mode!=='think')return;if(mode==='think'&&A.sb){end(A.res);return}A.slip=slip?1:0;end('run')}   // 声音已经出来了才放手，来不及了
function end(how){const g=S.g,o=settle(g,how);if(!o)return;save();A.o=o;for(const q of RUN)q.kill();RUN.clear();for(const k in TWB)TWB[k]=null;BS.still=0;BL.ring=0;busy=true;({bite:toBite,true:toTrue,run:toRun})[how](o)}
const done=(tk,t)=>later(t,()=>{if(tk===A.tk){busy=false;A.wt=0;ui.next()}});
// —— 咬：.07 秒合起来，咬着甩三下 ——
function toBite(o){const tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()};setM('bite');A.cut=0;if(!A.sb)sfx.bite();A.sb=0;face({op:0,look:[0,-.2],br:[-1,-1]},.07,EZ.in2);later(.07,ok(()=>{A.shake=.085;V.rad=calm.matches?0:.12;BL.on=false;haptic([150,30,70,30,70]);LK.k=1.35;seq().tw(0,.9,k=>{LK.k=1.35-.35*k});mood(.95,1.15,1,14);biteSparks(54,1);wave([0,0,.45],.022,.7,1.2);face({ear:-1},.05);seq().tw(0,.3,k=>{BS.pit=.10*Math.cos(k*14)*(1-k)})}));
 later(.55,ok(()=>{A.cut=1;sfx.shake();face({ear:.4,br:[-.8,-.8]},.2);seq().tw(0,1.15,k=>{BS.yaw=.30*Math.sin(k*TAU*3)*(1-k*.5);BS.rol=.13*Math.sin(k*TAU*3+.9)*(1-k*.5)}).at(1.16,()=>{BS.yaw=0;BS.rol=0});for(let i=0;i<6;i++)later(i*.19,ok(()=>{haptic(18);A.shake=Math.max(A.shake,.010);biteSparks(5,.5)}))}));
 later(.72,ok(()=>ui.stamp(o)));later(1.9,ok(()=>{for(let i=0;i<3;i++){later(i*.24,ok(()=>face({op:.10},.09)));later(i*.24+.11,ok(()=>face({op:0},.07)));later(i*.24+.17,ok(()=>sfx.chew(i)))}face({ld:.7,br:[.2,.2]},.3)}));done(tk,2.1)}
function biteSparks(n,v){for(let i=0;i<n;i++){const x=R(-.62,.62),s=Math.sign(x)||1;emit({k:3,x,y:R(-.03,.03),z:.42-.25*Math.abs(x),vx:s*R(.3,3.2)*v+x,vy:R(-1.2,1.8)*v,vz:R(.2,2.4)*v,g:5,dr:1.1,s:R(.006,.014),c:oneOf([[2.8,1.6,.55],[2.4,1.1,.3],[1.8,1.5,1.1]]),a:1,L:R(.25,.8),st:R(1.4,3),fi:.006,fo:.35,fl:-99})}for(let i=0;i<n*.3;i++){const x=R(-.6,.6);emit({k:2,x,y:0,z:.45,vx:x*2,vy:R(-.3,.5),vz:R(.3,1),dr:2.2,s:R(.06,.12),gr:R(.3,.6),gd:3,c:[.30,.27,.22],a:.20,L:R(.4,.9),fi:.02,fo:.7})}}
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
// —— 真话：眉头一松，珠子变成小太阳 ——
function toTrue(o){const tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()};setM('true');A.cut=0;if(!A.sb)sfx.truth();A.sb=0;haptic([18,50,30]);face({br:[.75,.75],lu:[0,0]},.18);later(.12,ok(()=>{face({op:1,ld:1,look:[0,-.2],ear:.7},.4);face({gl:1,gc:[1,.74,.30]},.5);seq().tw(0,.75,k=>{BL.sun=k;BL.hot=1+.6*k},EZ.out2);lamp(0,[0,.1,1.0],[1,.76,.38],0,.8);seq().tw(0,.7,k=>{LA[0].i=2.2*k});mood(1,1.12,1.05,5)}));
 later(.40,ok(()=>{A.cut=1;gold(46)}));later(.62,ok(()=>{ui.stamp(o);sfx.pts(o.d)}));for(let i=0;i<5;i++)later(.8+i*.35,ok(()=>gold(9)));seq().tw(1.1,1.2,k=>{BS.pit=.10*Math.abs(Math.sin(k*TAU))*(1-k*.4)});done(tk,1.7)}
function gold(n){for(let i=0;i<n;i++){const a=R(0,TAU),q=R(.1,.5);emit({k:0,x:Math.cos(a)*q,y:Math.sin(a)*q*.6,z:R(.2,.7),vx:Math.cos(a)*R(.3,1.6),vy:R(.4,1.9),vz:R(.2,1.4),g:-.15,dr:1.3,s:R(.008,.020),c:[1.9,1.25,.48],a:.95,L:R(.9,2.2),fi:.04,fo:.6,fl:-99})}}
// —— 心虚：先愣一下，再笑到头一直点 ——
function toRun(o){const tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()};setM('run');A.cut=0;sfx.heart(0);sfx.rest();sfx.huh();haptic(20);face({lu:[0,0],br:[1,1],look:[0,-.3],op:.8,pit:0,rol:.06},.10);later(.34,ok(()=>{A.cut=1;sfx.laugh();face({ld:1,br:[.8,.8],look:[0,0]},.16);mood(.95,1.08,1,5);seq().tw(0,1.65,k=>{const s=Math.abs(Math.sin(k*PI*5));BS.op=.32+.42*s*(1-k*.4);BS.pit=-.10*s*(1-k*.4);BS.rol=.06*Math.cos(k*PI*5)*(1-k);BS.y=.035*s}).at(1.66,()=>{BS.op=.3;BS.pit=0;BS.y=0});for(let i=0;i<5;i++)later(i*.33,ok(()=>haptic(16)))}));later(.52,ok(()=>ui.stamp(o)));done(tk,1.7)}
// 下一个人，或者打完了
function next(){const g=S.g;if(busy||!['bite','true','run'].includes(mode))return;sfx.swish();if(g.ph==='over'){cutTo(()=>{ui.hide();g.n>1?toWin():toOver()});return}cutTo(()=>{ui.hide();toPick()})}
// —— 老实人：它低头行礼，珠子像太阳一样升起来 ——
function toWin(){const g=S.g,tk0=(fresh(),A.tk),ok=f=>()=>{if(tk0===A.tk)f()};busy=true;mood(1,1.12,1.05);BS.op=.75;BS.gl=1;BS.gc=[1,.74,.30];BL.on=true;BL.sun=1;BL.hot=1.6;lamp(0,[0,.1,1.0],[1,.76,.38],2.0,.8);setM('win');A.cut=1;sfx.win();haptic([30,40,60]);face({ld:1,br:[.8,.8],ear:.8},.3);later(.10,ok(()=>ui.win(g.win)));for(let i=0;i<9;i++)later(i*.33,ok(()=>gold(i?12:50)));seq().tw(.7,1.1,k=>{BS.pit=.26*Math.sin(k*PI)});later(.7,ok(()=>{busy=false;A.wt=0}));later(4.2,ok(()=>{if(mode==='win')toLoseCut()}))}
const toLoseCut=()=>cutTo(()=>{ui.hide();toLose()});
// —— 大话精：嘴里咬着他的名牌，喀一声咬断 ——
function toLose(){const g=S.g,tk0=(fresh(),A.tk),ok=f=>()=>{if(tk0===A.tk)f()};busy=true;mood(.8,1.05,.9);tabText(nameOf(g.lose));Object.assign(TB,{on:true,p:[0,0,.52],yaw:0,k:0});BS.op=.34;BS.br=[-.4,-.4];BS.look=[0,-.5];setM('lose');A.cut=2;sfx.tab();later(.45,ok(()=>{face({br:[-.9,.9],look:[.5,-.4]},.2)}));later(1.0-spk(),ok(()=>sfx.hush()));later(1.0,ok(()=>face({br:[-1,-1],look:[0,-.5]},.1)));later(1.30-hitOf('snap',.05)-spk(),ok(()=>sfx.snap()));later(1.23,ok(()=>face({op:0},.07,EZ.in2)));later(1.30,ok(()=>{A.shake=.06;haptic([120,30,60]);V.rad=calm.matches?0:.10;biteSparks(40,.9);seq().tw(0,1.0,k=>{TB.k=k});later(1.05,ok(()=>{TB.on=false}))}));later(1.42,ok(()=>{ui.lose(g.lose);sfx.lose()}));later(1.7,ok(()=>{face({ld:.8,br:[.3,.3]},.3);for(let i=0;i<3;i++){later(i*.26,ok(()=>face({op:.12},.1)));later(i*.26+.12,ok(()=>face({op:0},.08)));later(i*.26+.19,ok(()=>sfx.chew(i)))}}));later(2.0,ok(()=>{busy=false;A.wt=0}));later(5.4,ok(()=>{if(mode==='lose')toList()}))}
const toList=()=>cutTo(()=>{ui.hide();toOver()});
function toOver(){const g=S.g;fresh();mood(.9,1.05,1);BS.op=.12;A.cut=3;setM('over');sfx.amb(0);if(g.n===1){if(g.nw){g.nw=0;sfx.record();face({ld:1,br:[.7,.7]},.4)}}else{face({look:[0,.1]},.3)}}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;   // low 手机横着拿：题目在左边，神兽在右边
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
// 题目最多两行：排不下就小一点，三行会盖到神兽的眼睛
function fitQ(){const q=$('qbQ');q.style.fontSize='';const b=parseFloat(getComputedStyle(q).fontSize),n=()=>{const h=parseFloat(getComputedStyle(q).lineHeight);let a=0;for(const e of q.children)a+=Math.round(e.getBoundingClientRect().height/h);return a};for(let s=b-1;s>=b*.8&&n()>2;s--)q.style.fontSize=s+'px'}
const fits=()=>{fitQ();fit($('spN'),20);fit($('hdN'),14);for(const e of document.querySelectorAll('.who h2'))fit(e,22);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两'),KD=['小问题','大问题'],CNT=['一','二','三','四','五','六','七','八','九'];
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const ASKS=['ask','ans','think'];
const ui={
 hide(){$('stp').className='';$('qb').className='';ui.hint('')},
 spin(i){const h=$('panel').querySelector('h2');if(h){h.textContent=nameOf(i);fit(h,22)}},
 drawn(){const p=$('panel');p.querySelector('.sm').textContent='先被它问的是';p.append(btn('好，我先来','pri',endDraw));measure()},
 // 题目的牌子
 ask(again){const g=S.g,q=$('qb');txt('qbK',KD[g.kd]);txt('qbP',PTS[g.kd]+' 分');q.dataset.k=g.kd;const b=$('qbQ');b.replaceChildren(...lines(textOf(g)));if(!g||mode!=='ask'&&!again)return;q.className='';void q.offsetWidth;q.className='on';fitQ()},
 say(t){txt('qbS',t)},
 // 问题出来以后，下面两颗小按钮
 pads(){const g=S.g,p=$('panel');if(mode!=='ask')return;p.replaceChildren();const a=el('div','acts');if(g.q>=0&&g.ch>0)a.append(btn('换一题','',change));if(g.q>=0&&g.n>1)a.append(btn('大家自己问','',own));if(a.children.length)p.append(a);measure()},
 hint(t){const h=$('hint');if(t)txt(h,t);h.classList.toggle('on',!!t)},
 stamp(o){const n=nameOf(o.p),solo=S.g.n===1;$('qb').className='';ui.hint('');o.how==='true'?stamp('tru','真话！',solo?'+'+o.d+' 分':n,solo?'一共 '+S.g.sc[0]+' 分':'+'+o.d+' 分','w'):o.how==='bite'?stamp('lie','说谎！',solo?'被咬了':n,solo?'一共拿到 '+S.g.sc[0]+' 分':'被咬了，没有分','l'):stamp('run','心虚！',solo?'手放开了':n,solo?'一共拿到 '+S.g.sc[0]+' 分':'手放开了，扣 1 分','l')},
 next(){const g=S.g,p=$('panel');if(!['bite','true','run'].includes(mode))return;$('stp').classList.add('still');p.replaceChildren(btn(g.ph==='over'?'看结果':g.n===1?'下一题':'下一个，'+nameOf(whoOf(g)),'pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 win(i){stamp('hon','老实人',nameOf(i),S.g.sc[i]+' 分，神兽最服他','w')},
 lose(i){stamp('big','大话精',nameOf(i),S.g.sc[i]+' 分，名牌被咬断了','l')}};
// 题目分两行的时候，尽量在逗号后面断
function lines(t){const i=t.indexOf('，');return(i>2&&i<t.length-3?[t.slice(0,i+1),t.slice(i+1)]:[t]).map(x=>{const q=el('span');for(const w of words(x))q.append(el('em',null,w));return q})}
// 一个词不要断成两行（镜／子）：照词切开，标点跟着前面，前引号跟着后面
const SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('zh',{granularity:'word'}):null;
function words(t){if(!SEG)return[t];const o=[];let pre='';for(const{segment:w}of SEG.segment(t)){if(/^[「（]+$/.test(w)){pre+=w;continue}if(o.length&&!pre&&/^[，。？！」、：；）]+$/.test(w)){o[o.length-1]+=w;continue}o.push(pre+w);pre=''}if(pre)o.push(pre);return o}
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
const who=(s,n,t)=>{const h=el('div','ph who');h.append(el('p','sm',s),el('h2',null,n));if(t)h.append(el('p',null,t));return h};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const kindB=k=>{const b=btn('','kd k'+k,()=>choose(k));b.append(el('b',null,KD[k]),el('strong',null,PTS[k]+' 分'),el('i',null,k?'比较容易被咬':'比较不会被咬'));return b};
const soFar=g=>g.n===1?(g.t?'第 '+(g.t+1)+' 题，现在 '+g.sc[0]+' 分':S.best?'最高 '+S.best+' 分':'看你能拿几分'):'第 '+roundOf(g)+' 题，共 '+roundsOf(g.n)+' 题'+(g.t>=g.n?'，现在 '+g.sc[whoOf(g)]+' 分':'');
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人开始':two(S.n)+'个人开始';measure()};
  ld.textContent='手指按住神兽嘴里的珠子，大声回答问题。它觉得你说谎，就一口咬下来；你吓到放手，算你心虚。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){p.append(who('谁先被它问？',' '))},
 pick(p){const g=S.g;p.append(who(g.n===1?'选一题':'把手机交给',g.n===1?'小问题还是大问题':nameOf(whoOf(g)),soFar(g)));const d=el('div','kds');d.append(kindB(0),kindB(1));p.append(d,btn('结束','lnk',()=>{sfx.ui();goHome(true)}))},
 ask(){hud();ui.say('');later(.05,()=>ui.ask())},
 over(p){const g=S.g;if(g.n===1){p.append(head(g.sc[0]+' 分',g.tr[0]?'过了 '+g.tr[0]+' 题，'+(g.sc[0]>=S.best?'这是最高纪录':'最高 '+S.best+' 分'):'第一题就露馅了',g.sc[0]?'':'bad'))}else{const l=el('div','lst'),r=rankOf(g);r.forEach((i,k)=>{const q=el('p',i===g.win?'wn':i===g.lose?'hi':''),z=[g.bi[i]?'被咬 '+g.bi[i]+' 次':'',g.ru[i]?'心虚 '+g.ru[i]+' 次':''].filter(Boolean).join('、');q.append(el('b',null,nameOf(i)),el('span',null,z),el('i',null,i===g.win?'老实人':i===g.lose?'大话精':''),el('strong',null,g.sc[i]+' 分'));l.append(q)});l.onscroll=()=>more(l);p.append(head(nameOf(g.win)+'最老实',g.n>2?nameOf(g.lose)+'最会吹':''),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚当大话精最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function hud(){const g=S.g;txt('hdN',g.n===1?'测谎神兽':nameOf(whoOf(g)));txt('hdT',soFar(g))}
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();mood(.95,1.05,1);BS.op=.80;BS.gl=.5;BL.on=true;BL.hot=.8}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure();if(m==='ask'){ui.say('');$('qb').className='on still'}}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over'||m==='pick')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头：珠子永远在画面同一个地方，手指压在上面，所以镜头只能对着珠子前后走 ——
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide()&&mode!=='ask')BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 珠子在画面上的位置和大小（像素）：bx by，u 一个单位几像素
function ballAt(){const W=innerWidth,H=innerHeight;if(low())return{x:W*.66,y:H*.68,u:Math.max(118,H*.355)};if(wide())return{x:W*.5,y:H*.67,u:Math.min(H*.29,W*.22)};const u=clamp(Math.min(W*.54,H*.262),140,330);return{x:W/2,y:H*.68,u}}
const at0=(b,fov,el=0,az=0,z=1)=>[el,az,G.ch/2/(Math.tan(fov/2)*b.u*z),0,0,0,fov,2*b.x/G.cw-1,1-2*b.y/G.ch,0];
const FACE=[[-1.05,-.72,.2],[1.05,-.72,.2],[-1.05,1.45,0],[1.05,1.45,0]];
function shotOf(){const W=G.cw,H=G.ch,t=V.t,q=calm.matches?0:1,sw=q*Math.sin(t*.31);
 if(ASKS.includes(mode)||['bite','true','run'].includes(mode)&&!A.cut){const b=ballAt(),k=mode==='think'?1:mode==='ans'?.55:mode==='ask'?0:1,tt=mode==='think'?clamp(A.tt/6.5):0;return at0(b,mix(.62,1.02,k)+.12*tt,mix(.03,-.05,k),.035*sw*(1-k),1+.05*k+.06*tt)}
 if(mode==='home')return fitCam({el:.02+.03*q*Math.sin(t*.27),az:.14*sw,tgt:[0,.3,0],fov:.62,pts:[[-1.12,-.95,.2],[1.12,-.95,.2],[-1.12,1.75,0],[1.12,1.75,0]],box:[BX[0]+8,BX[1]+4,BX[2]-8,BX[3]-2]});
 const res=['bite','true','run','win','lose'].includes(mode),bx=res?(low()?[W*.02,H*.06,W*.50,H*.98]:w2(W,H)):[BX[0]+8,BX[1]+2,BX[2]-8,BX[3]-4];
 return fitCam({el:.02,az:(res?.03:.09)*sw,tgt:[0,.25,0],fov:.66,pts:res&&BS.op>.5||mode==='true'||mode==='win'?[[-1.02,-1.02,.2],[1.02,-1.02,.2],[-1.02,1.5,0],[1.02,1.5,0]]:FACE,box:bx})}
const w2=(W,H)=>wide()?[W*.14,H*.34,W*.86,H*.98]:[W*.02,H*.30,W*.98,H*.86];
function camera(dt){const t=ASKS.includes(mode)?(mode==='ask'?.5:.8):['bite','true','run'].includes(mode)?(A.cut?.34:.05):mode==='home'?.3:.5;camTo(shotOf(),CM.k?t:0,dt);A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<200){A.di=.16;emit({x:R(-2.4,2.4),y:R(-1.4,2.2),z:R(-1.2,1.6),vx:R(-.05,.05),vy:R(.02,.12),vz:R(-.05,.05),k:0,s:R(.004,.010),c:[1.0,.55,.22],a:.36*Math.min(1,V.amb*1.2),L:R(4,7),dr:.1,fi:1.5,fo:2,fl:-99})}}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;BS.t=V.t;ansStep(dt);thinkStep(dt);for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if(mode==='win'||mode==='lose')A.wt+=dt;
 V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;const d=dt*A.ts;alive(dt);stepG(d);stepP(d);dustIdle(dt);camera(dt)}
let last=0,ringK=-1;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','pick','ask','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();const k=mode==='ans'?Math.round(BL.ring*300)/300:0;if(k!==ringK){ringK=k;$('qbB').style.transform='scaleX('+k+')'}pace(raw)}}
// —— 手指：按住珠子；滑走、放开都算 ——
let pid=null;
const ballPx=()=>{const b=ballAt();return{x:b.x,y:b.y,r:b.u*.24}};
function near(x,y,k){const b=ballPx();return Math.hypot(x-b.x,y-b.y)<=Math.max(b.r*k,k>1.9?92:64)}
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();const x=e.clientX,y=e.clientY;
 if(mode==='ask'&&pid===null){if(busy)return;if(!near(x,y,1.7)){ui.hint('按嘴里的珠子');BL.hot=1.5;later(.25,()=>{if(mode==='ask')BL.hot=1});return}if(press()){pid=e.pointerId;A.fx=x;A.fy=y;try{cv.setPointerCapture(pid)}catch(_){}}return}
 if(busy)return;if(mode==='win'&&A.wt>.9)toLoseCut();else if(mode==='lose'&&A.wt>.9)toList()});
addEventListener('pointermove',e=>{if(e.pointerId!==pid)return;A.fx=e.clientX;A.fy=e.clientY;if(!near(A.fx,A.fy,SLIP)){pid=null;letgo(true)}});
addEventListener('pointerup',e=>{if(e.pointerId===pid){pid=null;letgo(false)}});
const lost=()=>{if(pid===null)return;pid=null;cancel('再按住一次')};
addEventListener('pointercancel',e=>{if(e.pointerId===pid)lost()});addEventListener('blur',lost);
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof CSnd!=='undefined'?new CSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();lost();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：空格键按住珠子，放开就是放手
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(e.code!=='Space'||!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input,button,a'))return;if(ASKS.includes(mode))e.preventDefault();if(mode==='ask'&&!e.repeat&&pid===null&&!busy){audioOn();if(press())pid='kb'}});
addEventListener('keyup',e=>{if(e.code==='Space'&&pid==='kb'){pid=null;letgo(false)}});
addEventListener('resize',()=>{resize();measure();fits();CM.k=null;if(pid!==null)lost()});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：按着的不算，回来重新按
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){lost();save()}});
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){fresh();mode='win';BS.op=.7;BS.gl=1;BS.sn=.5;BS.hot=1;Object.assign(BL,{on:true,hot:1,sun:.6,ring:.7,sh:.2});tabText('神兽');Object.assign(TB,{on:true,p:[0,0,.8],k:.3});V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,1,2],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,x:0,y:1,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});camTo(shotOf(),0);stepG(.02);draw();BL.sun=0;TB.k=0;BS.op=0;stepG(.02);draw();fresh();mode='boot';CM.k=null}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['lie','tru','run','hon','big']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 // 题目的牌子、印章、两颗大按钮，先在开机画面后面摆两格，第一次用到才不会顿
 {const q=$('qb'),t=$('stp'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});q.className='on still';txt('qbQ','题目');pic(t.firstElementChild,'lie','');t.className='on l';const d=el('div','kds');d.append(kindB(0),kindB(1));p.append(d);await fr();await fr();q.className='';t.className='';p.replaceChildren();txt('qbQ','')}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
