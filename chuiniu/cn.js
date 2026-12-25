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
// ===== 画面 1：底子（从「传爆竹」搬来）：光、影子、粒子、最后合成、做模型的小工具 =====
// 坐标：x 向右，y 向上，z 向镜头。桌面 y=0，转盘中心 (0,0,0)
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（爆开的光、两盏灯笼、面前那一盏） ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform sampler2D uNz;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.5*g.x*g.x)*(1.-.6*g.y*g.y);}
vec3 env(vec3 d,float f){vec3 L=mix(vec3(.0085,.0044,.0030),vec3(.034,.0175,.0110),smoothstep(-.60,-.03,d.y));L=mix(L,vec3(.0115,.0098,.0112),smoothstep(-.03,.55,d.y));
 // 包厢里的灯：左前一面大柔光、右边一条窄的、后面高处一长条、头顶一圈圆灯（金球上会映出一个光环）
 L+=vec3(1.,.93,.82)*2.30*bx(d,normalize(vec3(-.74,.42,.52)),vec3(0.,1.,0.),vec2(.62,.17),.05+f);
 L+=vec3(1.,.87,.68)*1.70*bx(d,normalize(vec3(.90,.30,.30)),vec3(0.,1.,0.),vec2(.70,.060),.04+f);
 L+=vec3(1.,.90,.74)*1.05*bx(d,normalize(vec3(.0,.34,-.94)),vec3(1.,0.,0.),vec2(.95,.075),.05+f);
 {vec3 c=normalize(vec3(.06,.96,.26));float z=dot(d,c);if(z>.05){float r=length(d-c*z)/z;L+=vec3(1.,.92,.78)*1.55*smoothstep(.075+f,.030-f*.4,abs(r-.34))*(1./(1.+f*3.));}}
 // 天花板后半面一大片很柔的光：桌上的金线、盅顶的字靠它亮
 L+=vec3(1.,.86,.66)*.46*bx(d,normalize(vec3(-.10,.74,-.67)),vec3(1.,0.,0.),vec2(.80,.34),.42+f);
 // 桌面从下面反上来的暖光；墙边一圈小灯
 L+=vec3(1.,.55,.22)*.34*bx(d,normalize(vec3(-.12,-.52,.86)),vec3(1.,0.,0.),vec2(.85,.20),.30+f);
 {float a=atan(d.x,-d.z)*1.2732,x=abs(fract(a)-.5);float w=.10+f;L+=vec3(1.,.50,.18)*1.05*smoothstep(.055+w,.02,x)*smoothstep(.10+w,.0,abs(d.y-.10))*(.10/(.10+f));}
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
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<.006&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=.006;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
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
// ===== 画面 2：黑漆描金的骰盅、白玉骰子、转盘桌、金箔牛 =====
// 材质（vC.z）：0 亮金 1 老金 2 黑漆 3 红漆 4 盅里面的红绒 5 骰盅的描金漆 6 盅顶（座位的字） 7 桌边的木头
const PAT=`float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float hui(vec2 p){p=fract(p);float d=1e3;vec2 P[8]=vec2[8](vec2(-.02,.09),vec2(.86,.09),vec2(.86,.91),vec2(.14,.91),vec2(.14,.37),vec2(.60,.37),vec2(.60,.65),vec2(.38,.65));for(int i=0;i<7;i++)d=min(d,seg(p,P[i],P[i+1]));return min(d,seg(p,vec2(.86,.09),vec2(1.02,.09)));}
`;
const FG=HEAD+ENV+SHD+PAT+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;uniform sampler2D uZi;uniform mat4 uM;
// 描金：x 绕一圈 0 到 1，y 高 0 到 1。大于 0 是金，越大离边越远
float gild(vec2 q){float d=-1.;float n=16.;vec2 h=vec2(q.x*n,(q.y-.065)/.105);if(h.y>0.&&h.y<1.)d=max(d,.085-hui(h));
 d=max(d,(.0075-abs(q.y-.045))*9.);d=max(d,(.0075-abs(q.y-.195))*9.);d=max(d,(.0065-abs(q.y-.845))*9.);d=max(d,(.011-abs(q.y-.88))*9.);
 // 莲瓣：两圈交错的花瓣，外线粗、里线细，中间一颗珠
 for(int i=0;i<2;i++){float m=9.,x=(fract(q.x*m+float(i)*.5)-.5)*2.,H=i==0?.80:.60,t=clamp((q.y-.22)/(H-.22),0.,1.05),w=.98*pow(max(1.-pow(t,2.6),0.),.62)*(.80+.35*t*(1.-t)*2.);float e=(abs(x)-w);float r=.055-abs(e+.02);if(i==1)r=min(r,0.09);if(t>0.&&t<1.04){d=max(d,r*1.1);d=max(d,(.018-abs(e+.20))*1.1);float dd=length(vec2(x*.42,(t-.60)*.80));d=max(d,.075-dd);d=max(d,(.014-abs(dd-.125)));}}
 return d;}
void main(){vec3 N=normalize(vN);int m=int(vC.z+.5);vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 q1=tri(vL*1.9,aw)-.5,q2=tri(vL*7.3+.37,aw)-.5;Sf s;s.ao=vC.w;s.em=vec3(0.);s.alb=vec3(0.);s.F0=vec3(.045);s.ro=.3;float bp=.02;
 if(m<=1){bool ol=m==1;s.F0=(ol?vec3(.84,.50,.19):vec3(1.,.715,.30))*(.94+.35*q1.x);s.F0=mix(s.F0*vec3(.55,.36,.22),s.F0,smoothstep(.15,.85,s.ao));s.ro=(ol?.34:.20)+q1.z*.10+q2.y*.05;bp=ol?.045:.016;}
 else if(m==2||m==5||m==6){float g=q1.x+q2.y*.5;s.alb=vec3(.0085,.0048,.0042)*(1.+g);s.F0=vec3(.040);s.ro=.085+.05*q1.z;bp=.004;
  float k=0.;vec3 G=vec3(1.,.70,.285);
  if(m==5){vec2 q=vC.xy;float e=.0016,d=gild(q),px=max(fwidth(d),1e-4);k=smoothstep(-px*.7,px*.7,d);vec3 T=normalize(vec3(N.z,0.,-N.x)+1e-5);float dx=gild(q+vec2(e,0.))-gild(q-vec2(e,0.)),dy=gild(q+vec2(0.,e*3.))-gild(q-vec2(0.,e*3.));float ed=smoothstep(-.012,.004,d)*smoothstep(.060,.012,d);N=normalize(N-(T*dx*2.2+vec3(0.,1.,0.)*dy*.9)*ed*5.);}
  if(m==6){vec2 q=vL.xz;float r=length(q)/uX.x;vec2 z=q/(uX.x*1.36)+.5;float n=uX.y;if(max(abs(z.x-.5),abs(z.y-.5))<.5&&n>=0.){vec2 u=vec2((mod(n,5.)+z.x)/5.,(floor(n/5.)+z.y)/2.);float a=texture(uZi,u).r,w=max(fwidth(a),.012);k=smoothstep(.5-w,.5+w,a);vec2 e=vec2(.0030,.0050);N=normalize(N+mat3(uM)*vec3(texture(uZi,u-vec2(e.x,0.)).r-texture(uZi,u+vec2(e.x,0.)).r,0.,texture(uZi,u-vec2(0.,e.y)).r-texture(uZi,u+vec2(0.,e.y)).r)*smoothstep(.2,.5,a)*smoothstep(.85,.55,a)*.9);}
   k=max(k,smoothstep(.022,.014,abs(r-.90)));}
  s.alb*=1.-k;s.F0=mix(s.F0,G*(.90+.4*q1.y),k);s.ro=mix(s.ro,.235+.12*q2.x,k);bp=mix(bp,.03,k);s.em+=k*vec3(1.,.55,.16)*uX.z*.9;}
 else if(m==3){s.alb=vec3(.27,.0085,.0060)*(1.+.7*q1.x);s.ro=.20+.1*q1.z;bp=.010;}
 else if(m==4){float v=pow(1.-abs(dot(N,normalize(uCam-vW))),2.5);s.alb=vec3(.19,.010,.0085)*(.8+.7*q2.x)*(1.+2.2*v);s.ro=.85;s.F0=vec3(.02);bp=.12;}
 else{float t=sin((vL.x*3.+q1.x*2.4)*9.+q1.y*5.);s.alb=mix(vec3(.052,.018,.0085),vec3(.018,.0066,.0036),.5+.5*t)*(1.+.8*q2.x);s.ro=.20+.12*q1.z;s.F0=vec3(.045);bp=.012;}
 N=normalize(N+(q1*.6+q2*.75)*bp*2.);s.N=N;o=vec4(lit(s,vW,vS,1.2)*uDim,1.);}`;
// —— 骰子：白玉，倒圆角，点数是凹进去的漆。一次画全部。aD 位置 大小，aE 转向，aF [亮起来, 暗下去, 玉的深浅, 半透明] ——
const VD=HEAD+`in vec3 aP,aN;in vec4 aD,aE,aF;uniform mat4 uVP,uSM;out vec3 vL,vW,vN,vS;out vec4 vC;${ROT}
void main(){vec3 p=rot(aE,aP*aD.w)+aD.xyz;vL=aP;vW=p;vN=rot(aE,aN);vC=aF;vec4 s=uSM*vec4(p,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(p,1.);}`;
const VDS=HEAD+`in vec3 aP;in vec4 aD,aE;uniform mat4 uVP;${ROT}void main(){gl_Position=uVP*vec4(rot(aE,aP*aD.w)+aD.xyz,1.);}`;
// 面：+y 1，−y 6，+z 2，−z 5，+x 3，−x 4（对面加起来是 7）
const FD=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform mat4 uM;
vec3 pip(vec2 q,int v){vec2 c=vec2(0.);float r=v==1?.300:.180;q=v==6?q.yx:q;vec2 s=vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.),b=s*.50;vec2 a=vec2(0.);
 if(v==1)c=a;else if(v==2||v==3){vec2 k=q.x+q.y<0.?vec2(-.5):vec2(.5);c=k;if(v==3&&length(q)<length(q-k))c=a;}else if(v==4)c=b;else if(v==5){c=b;if(length(q)<length(q-b))c=a;}else{c=vec2(b.x*.98,abs(q.y)<.275?0.:b.y*1.10);}
 return vec3((q-c)/r,r);}
void main(){vec3 N=normalize(vN),a=abs(vL);vec2 q;int v;if(a.y>=a.x&&a.y>=a.z){q=vL.xz;v=vL.y>0.?1:6;}else if(a.z>=a.x){q=vL.xy;v=vL.z>0.?2:5;}else{q=vL.zy;v=vL.x>0.?3:4;}
 vec3 aw=N*N;vec3 q1=tri(vL*.21+vC.z,aw)-.5,q2=tri(vL*.95+vC.z*.7,aw)-.5;vec3 k=pip(q,v);if(v==6)k.xy=k.yx;float d=length(k.xy),px=fwidth(d);Sf s;s.em=vec3(0.);
 float in0=smoothstep(1.+px,1.-px,d),rim=smoothstep(1.32,1.02,d)*(1.-in0);
 // 玉：带一点点暖，边上透光
 s.alb=vec3(.80,.755,.655)*(.92+.30*q1.x+.10*q2.y);s.F0=vec3(.048);s.ro=.135+.05*q2.z;s.ao=1.-.30*rim;
 vec3 lac=(v==1||v==4)?vec3(.50,.012,.010):vec3(.0085,.0075,.0085);s.alb=mix(s.alb,lac,in0);s.ro=mix(s.ro,.10,in0);
 // 凹进去的点
 vec2 g=k.xy*in0*-.75+k.xy/max(d,.01)*rim*.22;if(v==6)g=g;vec3 L=a.y>=a.x&&a.y>=a.z?vec3(g.x,0.,g.y):a.z>=a.x?vec3(g,0.):vec3(0.,g.y,g.x);
 N=normalize(N+mat3(vec3(dFdx(vW)),vec3(dFdy(vW)),vec3(0.))*vec3(0.)+(L.x!=0.||L.y!=0.||L.z!=0.?1.:0.)*normalize(cross(dFdx(vW),dFdy(vW)))*0.);
 // 数到的：整颗变成金的，点还是深的
 {float gk=smoothstep(.02,.30,vC.x);s.alb=mix(s.alb,mix(vec3(0.),vec3(.012,.004,.002),in0),gk);s.F0=mix(s.F0,mix(vec3(1.,.715,.30)*(.94+.3*q1.x),vec3(.045),in0),gk);s.ro=mix(s.ro,mix(.17+.08*q2.z,.12,in0),gk);}
 s.N=N;vec3 V=normalize(uCam-vW);float nv=max(dot(N,V),0.);
 // 局部的凹凸换到世界里：用面上的两条边算
 {vec3 dpx=dFdx(vW),dpy=dFdy(vW);vec2 qx=dFdx(q),qy=dFdy(q);float dt=qx.x*qy.y-qx.y*qy.x;if(abs(dt)>1e-9){vec3 T=normalize((dpx*qy.y-dpy*qx.y)/dt),Bt=normalize((dpy*qx.x-dpx*qy.x)/dt);s.N=normalize(N+(T*g.x+Bt*g.y)*.75);}}
 vec3 c=lit(s,vW,vS,1.);float th=pow(1.-nv,1.6);c+=(1.-in0)*(1.-smoothstep(.02,.30,vC.x))*vec3(1.,.80,.52)*(.045+.13*th)*uAmb;
 c=mix(c,c*vec3(.30,.27,.25),vC.y);c+=vC.x*vC.x*(1.-in0)*vec3(1.,.55,.16)*(.05+.50*pow(1.-nv,2.));o=vec4(c*uDim,1.);}`;
// —— 转盘：黑漆，螺钿和金线，照得出影子。uTt：转了几度、几个座位、盅有多大、金线亮多少。uSt：座位上有没有东西贴着 ——
const FT=HEAD+ENV+SHD+PAT+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform sampler2D uRef;uniform vec2 uRes;uniform float uRk;uniform vec4 uTt,uSt[8],uBu;
float rg(float r,float a,float w){return w-abs(r-a);}
void main(){vec2 p=vW.xz;float R=length(p);bool tt=vC.z<.5;float c0=cos(uTt.x),s0=sin(uTt.x);vec2 q=tt?mat2(c0,s0,-s0,c0)*p:p;float an=atan(q.x,q.y);vec4 a=texture(uNz,q*.37+.2),b=texture(uNz,q*1.9+.6),c=texture(uNz,q*7.1);Sf s;s.em=vec3(0.);s.ao=1.;
 s.alb=vec3(.0058,.0040,.0038)*(1.+.5*(a.x-.5));s.F0=vec3(.043);s.ro=.050+.030*b.y;vec2 g=(texture(uNz,q*.23,3.).xy-.5)*.0060;
 float d=-1.;vec3 gc=vec3(1.,.70,.285);float pe=0.;
 if(tt){d=max(d,rg(R,.790,.0050));d=max(d,rg(R,.815,.0018));d=max(d,rg(R,1.700,.0060));d=max(d,rg(R,1.675,.0018));d=max(d,rg(R,1.520,.0022));
  if(R>1.535&&R<1.660){vec2 h=vec2(an/6.2831853*72.,(R-1.535)/.125);d=max(d,(.085-hui(h))*.125);}
  // 中间的团花：十二片花瓣，螺钿填底
  if(R<.79){float n=12.,x=abs(fract(an/6.2831853*n+.5)-.5)*2.,t=(R-.30)/(.70-.30);float w=.93*pow(max(1.-pow(abs(t*2.-1.),2.4),0.),.7);if(t>0.&&t<1.){d=max(d,(.050-abs(x-w))*R*.26);pe=smoothstep(.0,.10,w-x-.10);}d=max(d,rg(R,.290,.0032));d=max(d,rg(R,.735,.0020));}
  // 每个座位一个圆，两座中间一颗小菱花
  float n=uTt.y,k=6.2831853/n,t=mod(an+k*.5,k)-k*.5;vec2 z=vec2(R*sin(t),R*cos(t)-1.25);float r=length(z);d=max(d,rg(r,.435*uTt.z,.0034));d=max(d,rg(r,.458*uTt.z,.0014));
  t=mod(an,k)-k*.5;z=vec2(R*sin(t),R*cos(t)-1.25);float dm=abs(z.x)+abs(z.y)*.8;d=max(d,.0030-abs(dm-.050));d=max(d,.013-dm);}
 else{d=max(d,rg(R,1.92,.0050));d=max(d,rg(R,2.62,.0070));d=max(d,rg(R,2.585,.0020));if(R>1.95&&R<2.56){float n=20.,k=6.2831853/n;for(int i=0;i<2;i++){float t=mod(an+(i==0?0.:k*.5),k)-k*.5;vec2 z=vec2(R*sin(t),R*cos(t)-2.255);float dm=abs(z.x)*.86+abs(z.y);d=max(d,.0042-abs(dm-(i==0?.285:.255))*.7);}}}
 float px=max(fwidth(d),1e-4),gd=smoothstep(-px*.6,px*.6,d);
 // 螺钿：一小片一小片贝壳，换个角度就换颜色
 vec3 V=normalize(uCam-vW);if(pe>0.){vec2 h=q*22.,ip=floor(h),fp=fract(h);float d1=9.,d2=9.;vec2 id=ip;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g0=vec2(x,y),w=ip+g0;vec2 r0=fract(sin(vec2(dot(w,vec2(127.1,311.7)),dot(w,vec2(269.5,183.3))))*43758.5);float e=length((g0+r0-fp)*vec2(1.,.62));if(e<d1){d2=d1;d1=e;id=w;}else if(e<d2)d2=e;}
  float rn=fract(sin(dot(id,vec2(12.98,78.2)))*43758.5),jt=smoothstep(.015,.085,d2-d1),wv=texture(uNz,q*1.3+rn).x;float ph=a.x*7.+rn*1.5+wv*2.2+dot(V.xz,vec2(cos(rn*3.),sin(rn*3.)))*5.+an*1.;vec3 ir=.5+.5*cos(ph+vec3(0.,1.9,3.9));pe*=(1.-gd);vec3 mp=mix(vec3(.40,.41,.38),ir*vec3(.42,.46,.50),.34)*(.34+.46*rn+.35*wv);
  s.alb=mix(s.alb,mp*.62*mix(.12,1.,jt),pe*.85);s.F0=mix(s.F0,(vec3(.13,.13,.12)+ir*.10)*mix(.2,1.,jt),pe*.8);s.ro=mix(s.ro,.16+.12*rn,pe);g+=((vec2(rn,fract(rn*7.))-.5)*.16+(texture(uNz,q*3.1).xy-.5)*.05)*pe;}
 s.alb*=1.-gd;s.F0=mix(s.F0,gc*(.74+.5*b.x)*(tt||R<1.93||R>2.57?1.:.42),gd);s.ro=mix(s.ro,.20+.10*c.y,gd);s.em+=gd*vec3(1.,.55,.17)*uTt.w;
 // 贴着东西的地方暗下去
 for(int i=0;i<8;i++){vec4 z=uSt[i];if(z.z>0.){float r=max(length(p-z.xy)-z.z,0.);s.ao*=1.-.80*exp(-r*9.)*exp(-z.w*7.);}}{float r=max(length(p*vec2(1.15,.80))-uBu.x,0.);s.ao*=1.-uBu.y*exp(-r*4.5);}
 vec3 N=normalize(vec3(-g.x,1.,-g.y)),H=normalize(V+uKey),Rf=reflect(-V,N);if(vN.y<.5){N=normalize(vN);H=normalize(V+uKey);Rf=reflect(-V,N);}s.N=N;float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(vS,.0022,2.),fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-s.ro),s.F0)-s.F0)*fr;
 vec3 E=env(Rf,s.ro*.6);if(uRk>0.&&vN.y>.5){vec2 k=gl_FragCoord.xy/uRes+(texture(uNz,q*.8,2.).xy-.5)*.0022+g*.10*pe;float w=.0010+s.ro*.050;vec4 r=vec4(0.);float ws=0.;for(int i=-3;i<=3;i++){float t=float(i)/3.,z=1.-.7*t*t;r+=texture(uRef,k+vec2(w*t*.35,w*t))*z;ws+=z;}r/=ws;E=mix(E,r.rgb*1.30,r.a);}
 E+=lan(vW,Rf,s.ro)*1.6;
 vec3 cc=F*E*mix(s.ao,1.,.55)*mix(.92,1.,gd);cc+=s.alb*(vec3(.120,.108,.112)*uAmb+dif(vW,N)*1.25)*s.ao;cc+=uKeyC*nl*sh*(s.alb*.34+F*min(ggx(max(dot(N,H),0.),max(s.ro,.16)),6.)*.14)*mix(s.ao,1.,.4);
 // 灯光的柔晕落在漆面上：桌子才不会一片死黑
 cc+=vec3(1.,.60,.28)*.0105*uAmb*exp(-R*R*.42)*mix(.55,1.,sh)*s.ao;
 cc*=smoothstep(4.6,1.5,R)*.94+.06;o=vec4(cc*uDim+s.em,1.);}`;
// —— 背后：暗的包厢，远远几点暖光 ——
const FR0=HEAD+NOI+`in vec2 u;out vec4 o;uniform mat4 uIV;uniform vec3 uCam;uniform float uT,uAmb;void main(){vec4 a=uIV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam);vec3 c=mix(vec3(.0060,.0028,.0020),vec3(.0018,.0014,.0020),smoothstep(-.2,.5,d.y));o=vec4(c*uAmb,1.);}`;
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
const qa=(a,t)=>{const s=Math.sin(t/2);return[a[0]*s,a[1]*s,a[2]*s,Math.cos(t/2)]};
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qM=(q,p,s=1)=>{const[x,y,z,w]=q;return new Float32Array([(1-2*(y*y+z*z))*s,2*(x*y+z*w)*s,2*(x*z-y*w)*s,0,2*(x*y-z*w)*s,(1-2*(x*x+z*z))*s,2*(y*z+x*w)*s,0,2*(x*z+y*w)*s,2*(y*z-x*w)*s,(1-2*(x*x+y*y))*s,0,p[0],p[1],p[2],1])};
const inv4=m=>{const o=new Float32Array(16),a=m,b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]],d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
 o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o};
const SR=1.25,CR=.36,CH=.606,DE=.155,KEYD=V3.nz([-.46,.80,.40]);
// 几个人，盅就多大
const csz=n=>n<=4?1:n<=6?.86:.74;
const MD={};
function models(){const C=new Mesh(),P=[[.338,0,0,.6],[.366,.004,0],[.375,.020,0],[.366,.037,0],[.357,.039,0,.6]];C.lathe(P,64);
 {const Q=[];for(let i=0;i<=14;i++){const t=i/14;Q.push([mix(.357,.292,t)+.010*Math.sin(PI*t),.039+t*.511,5,1])}const a=C.v.length/10;C.lathe(Q,72,{cr:.5});for(let k=a;k<C.v.length/10;k++)C.v[k*10+7]=(C.v[k*10+1]-.039)/.511}
 C.lathe([[.292,.550,0,.7],[.302,.556,0],[.304,.566,0],[.296,.578,0],[.262,.594,0],[.250,.604,0],[.242,.606,0]],64);
 C.lathe([[.242,.606,6],[.12,.606,6],[.0001,.606,6]],48);
 C.lathe([[.0001,.574,4,.25],[.232,.574,4,.3],[.262,.545,4,.4],[.300,.30,4,.65],[.331,.02,4,1],[.338,0,0,1]],56);MD.cup=C.up();
 // 骰子：倒圆角的方块
 {const D=new Mesh(),N=9,r=.30;for(let f=0;f<6;f++){const k=f>>1,s=f&1?-1:1,b=D.v.length/10;for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){const g=x=>{const t=x/N*2-1;return Math.sign(t)*Math.pow(Math.abs(t),.72)},q=[0,0,0];q[k]=s;q[(k+1)%3]=g(i);q[(k+2)%3]=g(j);const c=q.map(x=>clamp(x,-(1-r),1-r)),n=V3.nz(V3.sub(q,c)),p=V3.add(c,n,r);D.vt(p,n)}for(let i=0;i<N;i++)for(let j=0;j<N;j++){const a=b+i*(N+1)+j;s>0?D.q(a,a+N+1,a+1,a+N+2):D.q(a,a+1,a+N+1,a+N+2)}}MD.die=D.up()}
 // 桌子：转盘、外圈
 {const T=new Mesh();T.lathe([[1.75,0,0],[.9,0,0],[.0001,0,0]],96);MD.tt=T.up();const E=new Mesh();E.lathe([[1.745,-.055,0,.4],[1.768,-.050,0],[1.774,-.028,0],[1.766,-.006,0],[1.750,.0005,0]],96);E.lathe([[2.70,-.30,7],[2.78,-.22,7],[2.80,-.12,7],[2.76,-.065,7],[2.70,-.052,0],[2.665,-.050,0]],96);MD.edge=E.up();const O=new Mesh();O.lathe([[2.67,-.05,1],[2.2,-.05,1],[1.72,-.05,1]],96);MD.outer=O.up()}
 // 牛还没载进来的时候先用几颗球代替
 {const M=new Mesh(),b=(x,y,z,r,sx=1,sy=1,sz=1,m=0)=>M.add(ball(r,18,m),M4.chain(M4.T(x,y,z),M4.S(sx,sy,sz)));b(0,.52,-.08,.40,1,1,1.35);b(0,.80,.48,.24,1,.95,1.1);b(0,.72,.66,.17,1.15,.8,.8);for(const s of[-1,1]){b(s*.22,.16,.26,.14,1,1.3,1);b(s*.22,.16,-.38,.14,1,1.3,1);b(s*.26,1.02,.44,.07,1.8,.8,.8,1);b(s*.40,1.14,.44,.05,1,1.7,1,1)}MD.bull0=M.up()}}
// —— 现在的样子 ——
const V={t:0,eye:[0,3.4,3.9],tgt:[0,.25,.2],fov:.62,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,dim:1,exp:1.12,fade:1,bl:.10,rad:0,rc:[.5,.5],ca:0,vig:.55,sat:1.05,ray:0,rayP:[0,.6,0],rayC:[1,.72,.30],wv:[0,0,0,0],dg:0,ck:0,ckr:0,ckc:[.5,.5],rot:0,gild:0,vp:null};
const ST=[];        // 座位：{c:盅, d:五颗骰子}
const BU={on:true,k:.35,eye:0,x:0,y:0,z:0,ry:0,rx:0,rz:0,sx:1,sy:1,gl:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));                     // 会照人的光：0、1 爆开和冲撞，2 面前那一盏，3 牛身上
function lamp(i,p,c,v,d=7,r=.12){Object.assign(LA[i],{p,c,i:v,d,r})}
const mkCup=()=>({on:true,x:0,y:0,z:0,rx:0,ry:0,rz:0,tilt:0,s:1,fly:false,v:[0,0,0],w:[0,0,0],g:0});
const mkDie=(v,x,z,yaw)=>({v,x,z,y:0,yaw,q:null,g:0,dk:0,hue:Math.random()*7,hop:0,hv:0,s:1});
function layoutDice(v5){const a0=R(0,TAU);return v5.map((v,k)=>{const a=a0+k*TAU/5+R(-.12,.12),r=R(.186,.205);return mkDie(v,Math.sin(a)*r,Math.cos(a)*r,R(0,TAU))})}
function seats(n){ST.length=0;for(let i=0;i<n;i++)ST.push({c:mkCup(),d:[]})}
const seatA=i=>i*TAU/ST.length-V.rot,seatP=i=>{const a=seatA(i);return[Math.sin(a)*SR,0,Math.cos(a)*SR]};
function cupM(i){const s=ST[i],c=s.c,k=csz(ST.length)*c.s,p=c.fly?[c.x,c.y,c.z]:V3.add(seatP(i),[c.x,c.y,c.z]);let M=M4.T(...p);if(c.fly)M=M4.chain(M,M4.Y(c.ry),M4.X(c.rx),M4.Z(c.rz));else{if(c.rx||c.rz)M=M4.chain(M,M4.X(c.rx),M4.Z(c.rz));if(c.tilt)M=M4.chain(M,M4.T(0,.02*k,-CR*k),M4.X(-c.tilt),M4.T(0,-.02*k,CR*k));M=M4.mul(M,M4.Y(seatA(i)))}return M4.mul(M,M4.S(k,k,k))}
const FQ=[null,[0,0,0,1],qa([1,0,0],-PI/2),qa([0,0,1],PI/2),qa([0,0,1],-PI/2),qa([1,0,0],PI/2),qa([1,0,0],PI)];
const DI=new Float32Array(60*12);let dn=0;
function packDice(){dn=0;const n=ST.length,k=csz(n);ST.forEach((s,i)=>{if(!s.show)return;const a=seatA(i),c=Math.cos(a),q=Math.sin(a),p=seatP(i);for(const d of s.d){if(d.gone||dn>=60)continue;const h=DE*k*.5*d.s,x=d.free?d.x:p[0]+(d.x*c+d.z*q)*k,z=d.free?d.z:p[2]+(-d.x*q+d.z*c)*k;const Q=d.q||qm(qa([0,1,0],d.yaw+a),FQ[d.v]);DI.set([x,h+d.y+d.hop,z,h,...Q,d.g,d.dk,d.hue,0],dn*12);dn++}})}
// —— 开机 ——
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const zi=await img('./zi.webp');on&&on(.1);G.zi=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.zi);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,zi);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const A7=['aP','aN','aC','aD','aE','aF','aG'],P=(v,f)=>prog(v,shFix(f),A7);G.pg=P(VG,FG);G.pd2=P(VD,FD);G.pt=P(VG,FT);G.pr=P(VQ,FR0);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.sg=P(VGS,FS0);G.sd=P(VDS,FS0);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t),p=prog(VQ,FN);gl.viewport(0,0,512,512);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 models();const inst=(vao,buf,st,at)=>{gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)};
 G.dib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.dib);gl.bufferData(gl.ARRAY_BUFFER,DI.byteLength,gl.DYNAMIC_DRAW);inst(MD.die.vao,G.dib,48,[[3,0],[4,16],[5,32]]);
 {const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pv=v}
 G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);inst(G.pv,G.pvb,64,[[3,0],[4,16],[5,32],[6,48]]);
 try{const fin=await loadBull(k=>on&&on(.1+.9*k));await fin()}catch(e){throw e}G.ok=true;return true}
const BSC=1.12;
const bullM=()=>M4.chain(M4.T(BU.x,BU.y,BU.z),M4.Y(BU.ry),M4.X(BU.rx),M4.Z(BU.rz),M4.S(BU.sx*BSC,BU.sy*BSC,(BU.sz||BU.sx)*BSC));
// —— 画一格 ——
function draw(){resize();const W=cv.width,Hh=cv.height,key=KEYD,kc=[2.70*V.key,2.26*V.key,1.70*V.key];packDice();
 const SM=M4.mul(orthoXY(2.25,2.55,.5,12),M4.look(V3.add([0,.2,0],key,6),[0,.2,0]));
 const pr=M4.persp(V.fov,W/Hh,.08,40);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=M4.look(V.eye,V.tgt,V.roll),vp=M4.mul(pr,vm);V.vp=vp;const vpm=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];
 const lp=[],lc=[];for(const l of LA){lp.push(...l.p,l.i>.005?l.r:0);lc.push(l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i)}const LP=new Float32Array(lp),LC=new Float32Array(lc);
 const com=(p,v,cam,sh=1)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uNoSh&&gl.uniform1f(u.uNoSh,sh&&!G.nosh?0:1);u.uX&&gl.uniform4f(u.uX,.242,-1,V.gild,0);return u};
 const mesh=(u,m,M)=>{gl.uniformMatrix4fv(u.uM,false,M);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)},I=M4.I(),TT=M4.Y(-V.rot),CM=ST.map((s,i)=>s.c.on?cupM(i):null),BM=bullM();
 if(dn){gl.bindBuffer(gl.ARRAY_BUFFER,G.dib);gl.bufferSubData(gl.ARRAY_BUFFER,0,DI,0,dn*12)}
 const dice=()=>{if(!dn)return;gl.bindVertexArray(MD.die.vao);gl.drawElementsInstanced(gl.TRIANGLES,MD.die.n,gl.UNSIGNED_INT,0,dn)};
 // 影子
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);let u=com(G.sg,SM);for(const M of CM)M&&mesh(u,MD.cup,M);if(BU.on){if(BL.ok)drawBull(SM,null,BM,com,true);else mesh(u,MD.bull0,BM)}if(FOIL.on)drawFoil(SM,null,com,false,true);com(G.sd,SM);dice();gl.disable(gl.POLYGON_OFFSET_FILL)}
 let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const parts=v=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);gl.depthMask(true);gl.disable(gl.BLEND)};
 const scene=(v,cam,ref)=>{let u=com(G.pg,v,cam,!ref);CM.forEach((M,i)=>{if(!M)return;gl.uniform4f(u.uX,.242,ST[i].c.no??i,V.gild+ST[i].c.g,0);mesh(u,MD.cup,M)});gl.uniform4f(u.uX,.242,-1,0,0);if(BU.on&&!BL.ok)mesh(u,MD.bull0,BM);if(!ref)mesh(u,MD.edge,I);
  if(BU.on&&BL.ok)drawBull(v,cam,BM,com,false,ref);if(FOIL.on)drawFoil(v,cam,com,ref);if(dn){com(G.pd2,v,cam,!ref);dice()}};
 let rk=0;if(!G.noref&&G.scale>.55){const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);scene(vpm,em,true);rk=1}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 {gl.disable(gl.DEPTH_TEST);gl.useProgram(G.pr.p);const u=G.pr.u;gl.uniformMatrix4fv(u.uIV,false,inv4(vp));gl.uniform3fv(u.uCam,V.eye);gl.uniform1f(u.uT,V.t%900);gl.uniform1f(u.uAmb,V.amb*V.dim);quad();gl.enable(gl.DEPTH_TEST)}
 scene(vp,V.eye,false);
 {const u=com(G.pt,vp,V.eye);bindT(G.pt,'uRef',3,rk?G.rf.t:G.nz);gl.uniform2f(u.uRes,W,Hh);gl.uniform1f(u.uRk,rk);gl.uniform4f(u.uTt,-V.rot,ST.length||4,csz(ST.length||4),V.gild);const s=new Float32Array(32);ST.forEach((q,i)=>{const c=q.c;if(!c.on||c.fly)return;const p=seatP(i);s.set([p[0]+c.x,p[2]+c.z,CR*csz(ST.length)*c.s,c.y+c.tilt*.25],i*4)});gl.uniform4fv(u.uSt,s);gl.uniform4f(u.uBu,.12+.24*Math.min(1,BU.k),BU.on?.62*Math.exp(-Math.max(0,BU.y)*3):0,0,0);mesh(u,MD.tt,I);mesh(u,MD.outer,I)}
 parts(vp);resolveBloom(.95,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,V.gr??.012);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform1f(c.uDg,V.dg);if(G.ck)bindT(G.pc,'uCk',2,G.ck);gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);quad();gl.activeTexture(gl.TEXTURE0)}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远 ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=V3.nz(V3.x(f,[0,1,0])),u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.25)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.3,hi=34;for(let i=0;i<20;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[...V3.add(tgt,f,-hi),...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){if(!CM.k||t<=0){CM.k=c.slice();CM.v=c.map(()=>0)}else{const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}const k=CM.k;V.eye=[k[0],k[1],k[2]];V.tgt=[k[3],k[4],k[5]];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9]}
// 网页上的一点，落在高 h 的平面上的哪里
const onY=(x,y,h)=>{const t=Math.tan(V.fov/2),as=G.cw/G.ch,nx=(x/G.cw*2-1-V.sx)*t*as,ny=(1-y/G.ch*2-V.sy)*t,f=V3.nz(V3.sub(V.tgt,V.eye)),r=V3.nz(V3.x(f,[0,1,0])),u=V3.x(r,f),d=[0,1,2].map(i=>f[i]+r[i]*nx+u[i]*ny),k=Math.min(40,Math.max(.1,(h-V.eye[1])/Math.min(-.02,d[1])));return[V.eye[0]+d[0]*k,h,V.eye[2]+d[2]*k]};
// 屏幕裂开（从「天雷点名」搬来）
function crack(px,py,sz=1){const w=Math.min(1150,Math.round(G.cw*2)),q=w/G.cw,h=Math.round(G.ch*q),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),u=Math.min(w,h);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';const cx=px*q,cy=py*q;
 const ln=(p,e,wd,b,bend=.03)=>{const l=Math.hypot(e[0]-p[0],e[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+e[0])/2+R(-l,l),(p[1]+e[1])/2+R(-l,l));x.lineTo(e[0],e[1]);x.stroke()};
 const n=17,K=9,r0=u*.085*sz,rad=u*.86*sz,lw=u*.0040,U=[],a0=R(0,TAU);for(let i=0;i<n;i++){const a=a0+(i+R(-.38,.38))/n*TAU,c=[],dr=R(-.06,.06);c.L=i%4===0?1:R(.30,.80);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),g=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(g)*r,cy+Math.sin(g)*r])}U.push(c)}
 for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=6+92*Math.pow(f,1.7);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
 x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05)}}
 if(!G.ck)G.ck=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);V.ckc=[px/G.cw,1-py/G.ch]}
// ===== 画面 4：金牛（雕好的模型档 bull.bin，灌满和没气两个形状）、爆开以后的金箔 =====
const BL={ok:false,P:{},mk:null},FOIL={on:false,t:0,k:1,M:null,b:[]};
const BVS=`in vec3 aP,aD;in vec2 aN,aE;in vec4 aC,aF;uniform vec3 uB0,uB1,uC0,uC1;uniform float uK;uniform mat4 uVP,uM;
vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`;
const VB=HEAD+BVS+`uniform mat4 uSM;uniform float uSd;out vec3 vL,vW,vN,vS;out vec4 vC;void main(){vec3 p1=mix(uB0,uB1,aP),P=mix(uC0,uC1,aD);P+=(p1-P)*uK;float kn=min(uK,1.);vec3 N=normalize(mix(octd(aE),octd(aN),kn));vL=p1;vec4 a=mix(aF,aC,kn),w=uM*vec4(P,1.);if(uSd!=0.&&p1.x*uSd<0.)w=vec4(0.,-90.,0.,1.);vW=w.xyz;vN=mat3(uM)*N;vC=vec4(a.x,(a.y*255.-128.)/127.,0.,0.);vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const VBS=HEAD+BVS+`uniform float uSd;void main(){vec3 p1=mix(uB0,uB1,aP),P=mix(uC0,uC1,aD);P+=(p1-P)*uK;vec4 w=uM*vec4(P,1.);if(uSd!=0.&&p1.x*uSd<0.)w=vec4(0.,-90.,0.,1.);gl_Position=uVP*w;}`;
// 一片一片的金箔：先冲出去，被空气拖慢，再翻着飘下来，落到桌上就躺平
const FVS=BVS+`in float aG;uniform highp sampler2D uPc;uniform float uFt;${ROT}
vec4 qmul(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
void piece(out vec3 L,out vec3 W,out vec3 N,out vec4 A){vec3 p1=mix(uB0,uB1,aP),P=mix(uC0,uC1,aD);P+=(p1-P)*uK;float kn=min(uK,1.);N=normalize(mat3(uM)*normalize(mix(octd(aE),octd(aN),kn)));L=p1;A=mix(aF,aC,kn);int i=int(aG+.5);vec4 a=texelFetch(uPc,ivec2(i,0),0),b=texelFetch(uPc,ivec2(i,1),0),c=texelFetch(uPc,ivec2(i,2),0);
 vec3 C=(uM*vec4(mix(b.xyz,a.xyz,uK),1.)).xyz,w=(uM*vec4(P,1.)).xyz-C,d=normalize(C-(uM*vec4(0.,.50,-.10,1.)).xyz+vec3(0.,.10,.02));float r1=a.w,r2=b.w,r3=fract(r1*17.3+r2*5.1),dr=mix(3.4,5.4,r2),vt=mix(.36,.78,r3),fl=.006+.010*r1;vec3 v=d*mix(4.2,11.5,r1*r1)+vec3(0.,1.6*r3,0.);
 vec2 far=C.xz+v.xz/dr;if(length(far)>2.75)fl=-2.5;float tl=(C.y+v.y/dr-fl)/vt+1./dr,t=min(uFt,tl),e=(1.-exp(-dr*t))/dr;vec3 q=C+v*e;q.y-=vt*(t-e);float s=smoothstep(.25,1.2,t);q.xz+=vec2(sin(t*mix(2.2,4.4,r1)+r2*6.3),cos(t*mix(1.8,3.8,r2)+r3*6.3))*.085*s;
 vec3 ax=normalize(vec3(r1-.5,r2-.5,r3-.5)+1e-3);float an=(1.-exp(-1.7*t))*mix(2.4,6.5,r2)+t*mix(1.1,2.9,r3);vec4 Q=vec4(ax*sin(an*.5),cos(an*.5));
 vec3 n0=normalize(mat3(uM)*c.xyz);float up=r3>.5?1.:-1.;vec3 h=cross(n0,vec3(0.,up,0.));vec4 F=normalize(vec4(h,1.+n0.y*up+1e-4));F=qmul(vec4(0.,sin(r2*3.),0.,cos(r2*3.)),F);if(dot(F,Q)<0.)F=-F;float k=smoothstep(tl-.40,tl+.02,uFt)*step(-1.,fl);Q=normalize(mix(Q,F,k));w=rot(Q,w);w.y*=mix(1.,.38,k);N=rot(Q,N);W=q+w;W.y=max(W.y,fl>-1.?.004+.006*r2:-9.);}
`;
const VF=HEAD+FVS+`uniform mat4 uSM;out vec3 vL,vW,vN,vS;out vec4 vC;void main(){vec4 A;piece(vL,vW,vN,A);vC=vec4(A.x,(A.y*255.-128.)/127.,1.,smoothstep(.12,.95,uFt));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const VFS=HEAD+FVS+`void main(){vec3 L,W,N;vec4 A;piece(L,W,N,A);gl_Position=uVP*vec4(W,1.);}`;
// 皮：镜面金箔；缝和皱纹深一点。角：白玉。眼珠：黑漆，会亮起来。uX：[材质, 眼睛亮, 全身亮, 绷多紧]
const FB=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;void main(){vec3 N=normalize(vN),V=normalize(uCam-vW),aw=N*N;bool fo=vC.z>.5,bk=fo&&dot(N,V)<0.;if(bk)N=-N;vec3 q1=tri(vL*1.7,aw)-.5,q2=tri(vL*6.1+.37,aw)-.5;float ao=vC.x*vC.x*.4+vC.x*.6,cv=vC.y,gr=smoothstep(-.06,-.55,cv),ed=smoothstep(.05,.55,cv);Sf s;s.alb=vec3(0.);s.em=vec3(0.);s.ao=fo?1.:ao;int m=int(uX.x+.5);
 if(m==0){vec3 g=vec3(1.,.725,.315);s.F0=g*mix(1.,.34,gr);s.F0=mix(s.F0,vec3(1.,.83,.48),ed*.55);s.ro=.105+.05*q1.z+.03*q2.x;s.ro=mix(s.ro,.34,gr);float b=mix(.055,.018,uX.w);N=normalize(N+(q1*.55+q2*.55)*b);if(bk){s.F0=vec3(.78,.76,.72);s.ro=.30;}if(fo)s.ro=mix(max(s.ro,.46),s.ro,vC.w);}
 else if(m==1){s.alb=vec3(.74,.67,.55)*(.92+.4*q1.x)*mix(.55,1.,ao);s.F0=vec3(.05);s.ro=.13;N=normalize(N+q2*.03);}
 else if(m==2){s.alb=vec3(.004);s.F0=vec3(.06);s.ro=.035;s.ao=1.;}
 else{s.F0=vec3(1.,.78,.42);s.ro=.12;}
 s.N=N;vec3 c=lit(s,vW,vS,1.);float nv=max(dot(N,V),0.);
 if(m==0){c+=s.F0*uX.z*vec3(1.,.60,.22)*(.004+.20*pow(1.-nv,3.2));if(bk)c*=.8;}
 if(m==1)c+=vec3(1.,.78,.5)*.05*pow(1.-nv,1.5);
 if(m==2)c+=uX.y*vec3(2.6,.42,.035)*(pow(nv,3.)*.9+.1);
 o=vec4(c*uDim,1.);}`;
async function loadBull(on){const Z=await getZ('./bull-v2',on),h=Z.H;BL.mk=h.marks;const A7=['aP','aN','aC','aD','aE','aF','aG'],P=(v,f)=>prog(v,shFix(f),A7);G.pb=P(VB,FB);G.sb=P(VBS,FS0);G.pfo=P(VF,FB);G.sfo=P(VFS,FS0);
 runZ(upBull(Z,h.lite));BL.ok=true;return laterZ([[Z],()=>upBull(Z,h.parts)])}
function*upBull({b,D0},L){const at=(vb,j)=>{gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,z]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.BYTE,6],[2,4,gl.UNSIGNED_BYTE,8]]){gl.enableVertexAttribArray(l+3*j);gl.vertexAttribPointer(l+3*j,n,t,true,12,z)}},mkb=(d,t=gl.ARRAY_BUFFER)=>{const v=gl.createBuffer();gl.bindBuffer(t,v);gl.bufferData(t,d,gl.STATIC_DRAW);return v};
 for(const q of L){const o={mat:q.mat,b0:q.bmin,b1:q.bmax,c0:q.bmin0,c1:q.bmax0,n:q.ni,vao:gl.createVertexArray()};gl.bindVertexArray(o.vao);[q.vo,q.vo2].forEach((f,j)=>at(mkb(new Uint8Array(b,D0+f,q.nv*12)),j));mkb(new Uint8Array(b,D0+q.io,q.ni*2),gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);yield;
  if(q.name==='skin')yield*shredBull(q,b,D0,at,mkb,o);BL.P[q.name]=o}}
// 把皮撕成一片一片：每个三角形归给最近的一个种子，边上加一点乱，撕口才不会太整齐
function*shredBull(q,b,D0,at,mkb,o){const NS=150,I=new Uint16Array(b.slice(D0+q.io,D0+q.io+q.ni*2)),A=new Uint8Array(b,D0+q.vo,q.nv*12),C=new Uint8Array(b,D0+q.vo2,q.nv*12),pos=(off,mn,mx)=>{const d=new DataView(b,D0+off,q.nv*12),r=new Float32Array(q.nv*3);for(let i=0;i<q.nv;i++)for(let k=0;k<3;k++)r[i*3+k]=mn[k]+(mx[k]-mn[k])*d.getUint16(i*12+k*2,true)/65535;return r},p1=pos(q.vo,q.bmin,q.bmax),p0=pos(q.vo2,q.bmin0,q.bmax0),T=q.ni/3,ct=new Float32Array(T*3);yield;
 for(let t=0;t<T;t++)for(let k=0;k<3;k++)ct[t*3+k]=(p1[I[t*3]*3+k]+p1[I[t*3+1]*3+k]+p1[I[t*3+2]*3+k])/3;
 let sd=7;const rn=()=>{sd=(sd*16807)%2147483647;return sd/2147483647},S0=[];for(let s=0;s<NS;s++){let bt=0,bd=-1;for(let c=0;c<6;c++){const t=Math.floor(rn()*T),x=ct[t*3],y=ct[t*3+1],z=ct[t*3+2];let m=9;for(const e of S0){const d=(x-e[0])**2+(y-e[1])**2+(z-e[2])**2;if(d<m)m=d}if(m>bd){bd=m;bt=t}}S0.push([ct[bt*3],ct[bt*3+1],ct[bt*3+2]])}yield;
 const id=new Uint8Array(T),sm=S0.map(()=>[0,0,0,0,0,0,0,0,0,0]);for(let t=0;t<T;t++){if(t%600===599)yield;const x=ct[t*3],y=ct[t*3+1],z=ct[t*3+2],w=.020*(Math.sin(x*47+y*31)+Math.sin(y*53-z*41)+Math.sin(z*61+x*29));let m=9,j=0;for(let s=0;s<NS;s++){const e=S0[s],d=Math.sqrt((x-e[0])**2+(y-e[1])**2+(z-e[2])**2)+w*(s%3-1);if(d<m){m=d;j=s}}id[t]=j;const a=I[t*3]*3,c=I[t*3+1]*3,g=I[t*3+2]*3,u=[0,1,2].map(k=>p1[c+k]-p1[a+k]),v=[0,1,2].map(k=>p1[g+k]-p1[a+k]),n=V3.x(u,v),Z=sm[j];for(let k=0;k<3;k++){Z[k]+=ct[t*3+k];Z[3+k]+=(p0[a+k]+p0[c+k]+p0[g+k])/3;Z[6+k]+=n[k]}Z[9]++}
 const px=new Float32Array(NS*3*4);sm.forEach((Z,s)=>{const c=Z[9]||1,n=V3.nz([Z[6],Z[7],Z[8]+1e-9]);px.set([Z[0]/c,Z[1]/c,Z[2]/c,rn()],s*4);px.set([Z[3]/c,Z[4]/c,Z[5]/c,rn()],(NS+s)*4);px.set([...n,0],(NS*2+s)*4)});
 const ua=new Uint8Array(q.ni*12),uc=new Uint8Array(q.ni*12),ui8=new Uint8Array(q.ni);yield;for(let i=0;i<q.ni;i++){if(i%9000===8999)yield;const v=I[i]*12;ua.set(A.subarray(v,v+12),i*12);uc.set(C.subarray(v,v+12),i*12);ui8[i]=id[(i/3)|0]}yield;
 G.pcT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.pcT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,NS,3,0,gl.RGBA,gl.FLOAT,px);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 const f={...o,n:q.ni,vao:gl.createVertexArray()};gl.bindVertexArray(f.vao);at(mkb(ua),0);at(mkb(uc),1);mkb(ui8);gl.enableVertexAttribArray(6);gl.vertexAttribPointer(6,1,gl.UNSIGNED_BYTE,false,1,0);gl.bindVertexArray(null);BL.foil=f}
const bset=(u,o,M,k)=>{gl.uniform3fv(u.uB0,o.b0);gl.uniform3fv(u.uB1,o.b1);gl.uniform3fv(u.uC0,o.c0);gl.uniform3fv(u.uC1,o.c1);gl.uniform1f(u.uK,k);gl.uniformMatrix4fv(u.uM,false,M);gl.bindVertexArray(o.vao)};
const bdraw=(u,o,M,k,sd=0)=>{bset(u,o,M,k);u.uSd&&gl.uniform1f(u.uSd,sd);gl.drawElements(gl.TRIANGLES,o.n,gl.UNSIGNED_SHORT,0)};
function drawBull(v,cam,M,com,sh,ref){const u=com(sh?G.sb:G.pb,v,cam,!ref);for(const n in BL.P){const o=BL.P[n];if(sh&&n==='eye')continue;u.uX&&gl.uniform4f(u.uX,o.mat,BU.eye||0,BU.gl||0,ss(.4,1.05,BU.k));bdraw(u,o,M,BU.k)}}
// 爆开以后：金箔一片片飘；角、眼珠、鼻环是硬的，弹几下、滚一滚
function drawFoil(v,cam,com,ref,sh){if(!FOIL.on||!BL.ok)return;let u=com(sh?G.sfo:G.pfo,v,cam,!ref);const p=sh?G.sfo:G.pfo;bindT(p,'uPc',5,G.pcT);gl.uniform1f(u.uFt,FOIL.t);u.uX&&gl.uniform4f(u.uX,0,0,0,.2);bset(u,BL.foil,FOIL.M,FOIL.k);gl.drawArrays(gl.TRIANGLES,0,BL.foil.n);
 u=com(sh?G.sb:G.pb,v,cam,!ref);for(const b of FOIL.b){const o=BL.P[b.n];u.uX&&gl.uniform4f(u.uX,o.mat,0,0,0);bdraw(u,o,M4.chain(M4.T(...b.p),qM(b.q,[0,0,0]),M4.T(-b.c[0],-b.c[1],-b.c[2])),FOIL.k,b.s)}}
// 牛角的重心（照三角形面积算的）：[灌满, 没气]。换了模型要再算一次
const HC=s=>[[s*.247,.956,.139],[s*.247,.540,.421]];
function foilGo(k){FOIL.on=true;FOIL.t=0;FOIL.k=k;FOIL.M=bullM();FOIL.b=[];if(!BL.ok)return;for(const[n,s,c,r]of[['horn',-1,HC(-1),.075],['horn',1,HC(1),.075],['eye',-1,BL.mk.eyeL,.065],['eye',1,BL.mk.eyeR,.065],['ring',0,BL.mk.ring,.085]]){const C=V3.mix(c[1],c[0],k),w=M4.pt(FOIL.M,C);FOIL.b.push({n,s,c:C,p:w,v:[(s||R(-.4,.4))*R(1.2,2.4),R(3,4.6),R(.6,2.2)],q:[0,0,0,1],w:[R(-14,14),R(-9,9),R(-14,14)],r})}}
function foilStep(dt){if(!FOIL.on)return;FOIL.t+=dt;for(const b of FOIL.b){b.v[1]-=9.5*dt;for(let i=0;i<3;i++)b.p[i]+=b.v[i]*dt;const on=Math.hypot(b.p[0],b.p[2])<2.72;if(on&&b.p[1]<b.r&&b.p[1]>-.2){b.p[1]=b.r;if(b.v[1]<-.5){b.v[1]*=-.44;b.w=b.w.map(x=>x*.6+R(-2,2))}else b.v[1]=0;const f=Math.exp(-dt*(b.v[1]?9:2.6));b.v[0]*=f;b.v[2]*=f;for(let i=0;i<3;i++)b.w[i]*=Math.exp(-dt*3.2)}const a=V3.len(b.w)*dt;if(a>1e-5)b.q=qm(qa(V3.nz(b.w),a),b.q)}}
const bullPt=(n,s)=>{const m=BL.mk&&BL.mk[n+(s<0?'L':'R')];if(!m)return M4.pt(bullM(),n==='nose'?[s*.07,.86,.90]:[s*.12,.9,.6]);return M4.pt(bullM(),V3.mix(m[1],m[0],BU.k))};
// ===== 声音：漆盅玉骰、盖章吹气、编钟、气球牛爆掉、公牛撞玻璃、五种乐器。全部当场算出来，没有录音 =====
class SSnd{
  /* 最重的那一下离叫它多少秒（量出来的，check.mjs sync）。喇叭自己慢多少看 lag()。turn 的卡榫、gallop 最后一步落在自己的第 d 秒，写 0 */
  static HIT={shake:.01,slam:.01,lift:.066,shut:.01,turn:0,pick:.01,step:.02,bid:.01,ai:.011,open:.004,count:.011,none:.017,burst:.004,snort:.025,moo:.77,gallop:0,ram:.004,safe:.013,lose:.011,win:.625,ui:.01,no:.01,swish:.09,flip:.077};
  /* 每样东西放多大 */
  static G={amb:.03,yuan:1.4,shake:.55,slam:1,lift:.27,shut:.42,turn:.2,ka:.2,pick:.52,step:.46,zhang:.75,chui:.26,bo:.62,ai:.36,open:.9,fei:.4,count:.37,none:.36,beng:.3,ya:.13,heart:.3,burst:.93,jin:.5,lou:.45,snort:.6,moo:.85,ti:1,ram:1,sui:.55,safe:.3,lose:.6,win:.5,ui:.34,no:.5,swish:.14,flip:.22};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={tou:[30,.17],pan:[3,1.15],xian:[2,.5],gai:[3,.3],ka:[2,.3],fang:[4,.24],zhu:[4,.14],zhang:[2,.8],chui:[2,1.5],bo:[7,1.5],zhi:[4,.8],lou:[3,1.9],pen:[3,.85],ti:[6,.45],bu:[3,.6],ke:[4,.14],fan:[3,.34],gu:[3,1.2],zg:[4,.5]};
  static SR={wu:16000,yuan:12000,zhuan:16000,bo:32000,chui:32000,beng:32000,ya:12000,mou:24000,suo:24000,kai:32000,fei:32000,gu:32000,luo:32000,cha:32000,zl:32000,pen:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.F=null;this.fz=null;this.sk=null;this.qt=false;this.qs=0;this.sm=-1e9;
    this.q=['ir','ke','zhu','tou','pan','silk','mu','xian','gai','zhang','chui','bo','zhuan','ka','fang','zhi','lub','beng','ya','kai','fei','zl','zh','men','bao','jin','lou','pen','mou','ti','zhuang','sui','xl','bu','fan','wu','yuan','gu','zg','zhen','luo','cha','suo'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),400)}
  /* 有空就先算一点，一次最多四毫秒。载入后自己开始，这里不开声音 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);if(this.lazy&&performance.now()-this.sm<900){this.tm=setTimeout(()=>this.warm(),900);return}  // 正在摇、正在数：过去了再算
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();let a=t0,mx=0;if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}  // 先装好，要响的时候不用搬
    else while(this.q.length&&a-t0+mx<3.2){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;delete this.B[j.k];if(this.c)break}}this.warm()},this.lazy?40:14)}
  /* 还没算好：排到最前面，这一次先不出声，也不卡画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  /* 爆过就重新算一份，下次不一样。新的好之前用旧的 */
  _again(...ks){for(const k of ks)if(!this.q.some(j=>j.k===k))this.q.push({k});if(this.o.ctx)return;clearTimeout(this.ta);this.ta=setTimeout(()=>{this.lazy=1;this.warm()},5000)}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);m.connect(cp);cp.connect(lm);lm.connect(this.gt);this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作：不经过压缩，早六毫秒
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 只有开盅、爆、撞屏幕走这条，连限幅都不过，所以全场它们最重
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this.o.ctx?this._ir():setTimeout(()=>this._ir(),90);this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，k 箔皮（钟一响就让一让），e 最重的那几下 */
  _bus(){const c=this.c,b={n:0,S:{},ns:[]};for(const k of'dwhke')b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.k.connect(b.d);return this.b=b}
  /* 小总线：骰子一条、箔皮一条，大小和亮度一起管 */
  _sub(k,f,w,to){const b=this.b;if(b.S[k])return b.S[k];const c=this.c,g=c.createGain(),l=this._bq('lowpass',.5,f),W=c.createGain();g.connect(l);l.connect(to||b.d);W.gain.value=w;l.connect(W);W.connect(b.w);this._open();b.ns.push(g,l,W);return b.S[k]={g,l,W}}
  /* 让一让：n 降到 a，h 秒后回来 */
  _dk(n,a,h,q=.09,at=.006){const g=this.b[n].gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,at);g.setTargetAtTime(1,t+h,q)}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
  /* 能不能出声。静了 1.2 秒还没爆，就当不玩了，自己醒 */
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
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.x)for(const n of[b.d,b.w,b.h,b.k,b.e,...b.ns])n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右（[从, 到, 几秒]）、f 低通、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住 */
  play(k,o={}){if(!this._rd(k))return SSnd.NV;const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.p;if(P.length){p.pan.setValueAtTime(P[0],t);p.pan.linearRampToValueAtTime(P[1],t+P[2])}else p.pan.value=P;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _p(x){x=+x||0;return x<-1?-1:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  _sm(a,b,x){x=this._k((x-a)/(b-a));return x*x*(3-2*x)}
  /* ---------- 房间：一层低低的空气、一层更慢的，远处偶尔有一声很轻的动静 ---------- */
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('wu','yuan')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},120);return}if(!this.as)this.as=[['wu',1,1],['wu',.79,.75],['yuan',1,SSnd.G.yuan]].map(([k,r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(k);s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
  /* 把某一类还在响的收掉 */
  _ow(){this.wi=0;this._off('w',.5)}
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* ---------- 摇。每次放一小串真的会撞出来的先后（一两下、四五下、十来下三种）。手越快，越密、越挑大串的；隔多久每次都不一样，没有节拍。手一换方向，五颗一起砸到对面 ---------- */
  shake(v){if(!this._ok())return;const t=this.c.currentTime,R=this._r;v=this._k(v);let S=this.sk;this.sm=performance.now();if(v<.015){this.sk=null;if(S)this._off('s',.03);return}if(!this._rd('tou'))return;
    if(!S||t-S.l>.35){this._ow();S=this.sk={v:v*.7,lo:1,l:t,n:0,r:-1};S.f=1}const dt=Math.min(.16,Math.max(.004,t-S.l));S.l=t;S.v+=(v-S.v)*(1-Math.exp(-dt/(v>S.v?.02:.08)));this._wake(.6);
    const u=this._sub('s',9000,.1,this.b.h),go=(at,c,g)=>{this.play('tou',{t:at,i:c*10+this._nx('t'+c,10),g:g*R(.7,1.05),r:R(.93,1.08),p:R(-.4,.4),to:u.g}).S='s'};
    const U=SSnd.G.shake*(.2+.8*Math.pow(S.v,1.15));if(S.f){S.f=0;u.g.gain.cancelScheduledValues(t);u.g.gain.setValueAtTime(U,t)}else u.g.gain.setTargetAtTime(U,t,.012);u.l.frequency.setTargetAtTime(3800+13000*S.v,t,.02);
    S.lo=Math.min(S.lo+dt*1.5,v);if(v>S.lo+.22&&t-S.r>.08){S.r=t;S.lo=v;go(this.t,v>.45?2:1,1);S.n=Math.max(S.n,t+.03)}
    if(S.n<t)S.n=t+(this.o.ctx?0:.004);const la=Math.max(.075,Math.min(.17,dt*1.7));while(S.n<t+la){const q=R(0,1)+S.v*.95;go(S.n,q<.62?0:q<1.2?1:2,1);S.n+=(.2+.8*-Math.log(R(.04,1)))/(3.5+15*Math.pow(S.v,1.25))}}
  /* 盅砸在桌上，骰子最后跳两下。v 多重，p 左右 */
  slam(v=1,p=0){if(this._no('sl',.04))return;v=this._k(v);if(v>.6){this.sk=null;this._off('s',.02)}this._wake(.6);this.play('pan',{g:SSnd.G.slam*(.1+.9*Math.pow(v,1.7)),f:v<.9?1200+7000*v:0,r:this._r(.97,1.03)*(1.1-.1*v),p:this._p(p)*.7,to:this.b.h,w:.13})}
  lift(){if(this._no('li',.06))return;this.play('xian',{g:SSnd.G.lift,r:this._r(.94,1.06),to:this.b.h,w:.06})}
  shut(){if(this._no('sh',.05))return;this.play('gai',{g:SSnd.G.shut,r:this._r(.96,1.05),to:this.b.h,w:.07})}
  /* 转盘先快后慢，第 d 秒卡进榫里 */
  turn(d){if(this._no('tu',.12))return;d=Math.max(.15,Math.min(4,+d||.6));const t=this.t,G=SSnd.G,v=this.play('zhuan',{t,g:G.turn,f:2200,o:this._r(0,.9),D:[d,.03],w:.06});v.S='u';if(v.f){const f=v.f.gain,r=v.s.playbackRate;f.setValueAtTime(0,t);f.linearRampToValueAtTime(1,t+.3*d);f.linearRampToValueAtTime(.75,t+.62*d);f.linearRampToValueAtTime(.06,t+d);r.setValueAtTime(.7,t);r.linearRampToValueAtTime(1.2,t+.35*d);r.linearRampToValueAtTime(.5,t+d)}
    this.play('ka',{t:t+d,g:G.ka,r:this._r(.97,1.04),to:this.b.h,w:.08}).S='u'}
  pick(){if(this._no('pi',.03))return;this.play('fang',{g:SSnd.G.pick,r:this._r(.95,1.06),to:this.b.h,w:.06})}
  step(){if(this._no('st',.025))return;this.play('zhu',{g:SSnd.G.step,r:this._r(.96,1.05),to:this.b.h,w:.04})}
  /* ---------- 喊下去：盖章，吹一口气，箔皮绷紧。x 越大，气越长、皮越紧、音越高 ---------- */
  bid(x){if(this._no('bi',.12))return;this._wake(.6);x=this._k(x);const t=this.t,G=SSnd.G,R=this._r,h=this.b.h,T=.36+.74*x,a=t+.08,z=Math.min(6,x*7|0);this.play('zhang',{t,g:G.zhang,r:R(.97,1.03),to:h,w:.12});
    this.play('chui',{t:a,g:G.chui*(.8+.2*x),r:.88+.26*x+R(-.02,.02),D:[T*.55,.05+.09*x],to:h,w:.07});this.play('bo',{t:a+.05,i:z,g:G.bo*(.55+.45*x),r:.95+.1*(x*7-z)+R(-.01,.01),D:[T+.2,.05],to:h,w:.1})}
  ai(p){if(this._no('ai',.25))return;this.play('zhi',{g:SSnd.G.ai,r:this._r(.94,1.06),p:this._p(p)*.6,to:this.b.h,w:.08})}
  /* ---------- 不信，开！ ---------- */
  open(){if(this._no('op',.3))return;this.sk=null;this._off('s',.03);this._wake(.8);const t=this.t,G=SSnd.G;this.play('kai',{t,g:G.open,to:this.b.e,w:.1});this.play('fei',{t:t+.04,g:G.fei,to:this.b.h,w:.12})}
  /* ---------- 编钟。只看 i 和 need，一点随机都没有。第 need 颗落在最高最亮的那口钟，前面的往下排；超过十二颗的，开头用两口差八度的钟轮流接，所以一直往上走 ---------- */
  count(i,need){if(this._no('cn',.02))return;need=Math.max(1,need|0||5);i=Math.max(1,i|0||1);const t=this.t,G=SSnd.G.count,h=this.b.h,P=[0,2,4,7,9],L=Math.log2,r=need-i,n=10-r,q=((n%5)+5)%5,x=Math.max(0,Math.min(1,1-r/Math.min(12,need))),e=!r,lv=.62+.38*x,F=146.83*Math.pow(2,P[q]/12),c=r<=12?L(293.66*Math.pow(2,P[q]/12+Math.floor(n/5))):L(205)-.012*(r-12),sg=r<=12?.5:.8,W=[];
    for(let o=0;o<7;o++){const f=F*Math.pow(2,o-1),d=(L(f)-c)/sg,w=Math.exp(-d*d);if(w>.16)W.push([f,w])}const E=Math.sqrt(W.reduce((a,b)=>a+b[1]*b[1],0)),B=(f,g,D,p=0)=>{const H=f>470;this.play(H?'zh':'zl',{t,g:G*g,r:f/(H?880:220),f:Math.min(16000,1500+f*(3+7*x)),D,p,to:h,w:.1+.05*x})};
    for(const[f,w]of W)B(f,(e?1.28:lv)*w/E,e?[1.1,.45]:[.34+.2*x,.16]);if(e){B(1174.66*1.5,.34,[.9,.4],.3);B(2349.3,.26,[.9,.4],-.3);this.play('zg',{t,i:0,g:G*.55,r:1.2,D:[.1,.06],to:h,w:.1})}this._dk('k',.55,.05,.1)}
  none(){if(this._no('no2',.05))return;this.play('men',{g:SSnd.G.none,to:this.b.h,w:.05})}
  /* ---------- 数的时候：箔皮越绷越紧、低低的心跳。只看 x。四分之一秒没叫就自己收掉；tense(0) 马上停 ---------- */
  _fz(t){const z=this.fz;if(z&&!z.some(v=>v.x))return z;if(z)for(const v of z)v.stop(.05);this.fz=null;if(t<(this.fx||0))return null;this.fx=t+.15;if(!this._rd('beng','ya'))return null;const c=this.c,b=this.b,w=this._sub('f',2000,.1,b.k);
    return this.fz=[['beng',w.g],['ya',b.k]].map(([k,to])=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,Math.random()*(s.buffer.duration-.1));const v=this._go([s],[s,g],1e9,k);v.f=g;v.s=s;v.S='t';return v})}
  tense(x){if(!this._ok())return;const t=this.c.currentTime,G=SSnd.G,R=this._r;x=this._k(x);let F=this.F;if(!x){this.F=null;if(F){this.fz=null;this._off('t',.035)}return}if(!F||t-F.l>.6)F=this.F={x:x*.6,l:t,u:0,hb:t+.02,nb:t+R(.05,.3)};const dt=Math.min(.1,Math.max(0,t-F.l));F.l=t;F.x+=(x-F.x)*(1-Math.exp(-dt/.14));this.sm=performance.now();const e=F.x;
    if(t>F.u){F.u=t+.06;const z=this._fz(t);if(z){const w=this.b.S.f;w.l.frequency.setTargetAtTime(1500*Math.pow(8,e),t,.1);[[G.beng*(.15+.85*Math.pow(e,1.3)),.78+.55*e],[G.ya*(.35+.65*e),.8+.5*e]].forEach(([g,r],i)=>{const v=z[i],p=v.f.gain;p.cancelScheduledValues(t);p.setTargetAtTime(g,t,.07);p.setTargetAtTime(0,t+.25,.05);v.s.playbackRate.setTargetAtTime(r,t,.1);v.s.stop(t+1)})}}
    if(t>F.hb-.02){F.hb=Math.max(t,F.hb)+60/(66+74*e);this._hb(G.heart*(.45+.55*e),e)}
    if(t>F.nb){F.nb=t+R(.35,.9)*(1.35-e);const o=R(.05,.6);this.play('bo',{i:Math.min(6,e*6.2|0),o,g:G.bo*(.25+.5*e)*R(.6,1),r:R(.9,1.1),D:[R(.08,.22),.05],p:R(-.4,.4),to:this.b.k,w:.1}).S='t'}}
  _hb(g,ten){const t=this.t,d=.27-.11*ten;this.play('lub',{t,g,r:.95+.1*ten}).S='t';this.play('lub',{t:t+d,g:g*.68,r:1.22+.12*ten}).S='t'}
  /* ---------- 静：五十毫秒内连回音一点都不剩。这时候叫别的都不出声，等 burst（或 1.2 秒后自己醒） ---------- */
  hush(){this.F=this.fz=this.sk=null;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of'dwhke')F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.x=1;for(const v of[...this.V])v.stop(.03);this._bus()}
  /* 静到一半作废：马上可以出声。没有在静的时候什么都不做 */
  wake(){if(!this.qt)return;this.qt=false;if(!this.c)return;this._gate(.5);this._wake(.3)}
  /* 大事要来：正在静也放行，摇的、绷的收掉 */
  _big(){this.qt=false;this.sk=this.F=this.fz=null;if(!this.live())return false;const g=this.cl;this._off('s',.03);this._off('t',.03);this._off('u',.03);if(g)this._gate(.12);return true}
  /* ---------- 爆：啪！金箔哗啦啦，漏气噗噗噗 ---------- */
  burst(){if(!this._big()||this._gap('bu',.2))return;const t=this.t,G=SSnd.G,b=this.b;this.play('bao',{t,g:G.burst,to:b.e});this.play('jin',{t,g:G.jin,to:b.h,w:.1});this.play('lou',{t:t+.5,g:G.lou,to:b.h,w:.05});this._again('bao','jin');this._wake(1,2.4)}
  snort(){if(!this._big()||this._gap('sn',.15))return;this._wake(.8);this.play('pen',{g:SSnd.G.snort,r:this._r(.95,1.04),to:this.b.h,w:.05})}
  moo(){if(!this._big()||this._gap('mo',.4))return;this._wake(.8);this.play('mou',{g:SSnd.G.moo,to:this.b.h,w:.12}).S='m';this._again('mou')}
  /* 蹄子：每跳一步四下，最重的一下落在牛脚着地那一刻（第 j 步 = d×(j/3)^.8，跟 4-game.js 的 k^1.25*3 一样），越来越快、越响 */
  gallop(d){if(!this._big()||this._gap('ga',.2))return;this._off('g',.03);d=Math.max(.3,Math.min(4,+d||.75));const t=this.t,G=SSnd.G.ti,R=this._r;const n=Math.max(3,Math.round(d*3.3));let l=0;for(const v of this.V)if(v.S==='m'&&!v.x)v.f.gain.setTargetAtTime(.45,t+.1,.2);
    for(let j=1;j<=n;j++){const x=Math.pow(j/n,.8),near=Math.pow(x,1.3),e=d*x-(j===n?.03:0),T=Math.min(.4,e-l);l=e;for(let c=0;c<4;c++)this.play('ti',{t:t+Math.max(0,e-T*[0,.17,.34,.5][c]+(c?R(-.005,.005):0)),g:G*(.16+.84*near)*[1,.72,.9,.66][c],r:(.86+.12*x)*[1,1.1,.94,1.06][c]*R(.98,1.02),f:900+9000*near,p:[-.25,.2,-.15,.25][c]*(1.4-near),to:this.b.h,w:.22-.17*near}).S='g'}
    this.play('ti',{t,g:G*.13,r:.88,f:1500,to:this.b.h,w:.2}).S='g'}  // 一叫就先有远远的一步
  ram(){if(!this._big()||this._gap('ra',.2))return;this._off('m',.05);this._off('g',.02);const t=this.t,G=SSnd.G,b=this.b;this.play('zhuang',{t,g:G.ram,to:b.e});this.play('sui',{t,g:G.sui,to:b.h,w:.1});this._again('zhuang','sui');this._wake(1,2.4)}
  safe(){if(this._no('sf',.12))return;const t=this.t,g=SSnd.G.safe;this.play('xl',{t,g,r:this._r(.995,1.005),to:this.b.h,w:.2});this.play('xl',{t:t+.15,g:g*.42,r:1.4983,D:[.5,.2],to:this.b.h,w:.24})}
  lose(){if(this._no('lo',.1))return;this.play('bu',{g:SSnd.G.lose,r:this._r(.95,1.05),to:this.b.h,w:.07})}
  /* ---------- 牛气冲天：大鼓、大锣、镲、唢呐、编钟 ---------- */
  win(){if(this._no('wi',2))return;this._big();this._wake(1.4);const t=this.t,G=SSnd.G.win,R=this._r,O=.61,q=.2,b=O+1.4,e=b+16*q,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+(k==='suo'?0:R(0,.002)),g:G*g,r:r||1,w:.16},o));v.S='w';return v},hit=(d,g)=>{s(d,'zhen',g);s(d,'cha',g*.42,1,{D:[.4,.24]})},Z=(d,f,g)=>s(d,f>470?'zh':'zl',g,f/(f>470?880:220),{D:[.7,.3],w:.24});this._off('w',.12);const id=this.wi=this.wn=(this.wn||0)+1,L=(ms,f)=>this.o.ctx?f():setTimeout(()=>{if(this.wi===id&&this.live())f()},ms);
    for(let j=0;j<9;j++)s(O-.6+j*.0667,'zg',.1+.055*j,.94+.014*j,{p:j&1?.3:-.3});s(O-.5,'cha',.24,.8,{o:.02});s(0,'suo',.62,1,{t,w:.2});
    hit(O,1.25);s(O,'luo',.6,.86);for(const f of[293.66,587.33,880,1174.66])Z(O,f,.24);for(const[i,g]of[[3,.7],[4.5,.5],[5,.8],[6,.85]])s(O+i*q,'gu',.6*g,1,{D:[.2,.1]});
    L(50,()=>{for(let m=0;m<2;m++)for(const[i,k,g]of[[0,'gu',.9],[0,'cha',.24],[1.5,'gu',.5],[2,'gu',.75],[3,'cha',.3],[4,'gu',.85],[4,'cha',.2],[5,'gu',.5],[5.5,'gu',.5],[6,'gu',.8],[7,'cha',.34]])s(b+(m*8+i)*q,k,k==='gu'?.62*g:g,k==='gu'?1:1.05,{D:k==='gu'?[.2,.1]:[.1,.07],p:k==='gu'?0:.25})});
    L(100,()=>{[[0,440],[2,493.88],[4,587.33],[6,440],[8,659.26],[10,739.99],[12,880],[14,987.77]].forEach(([i,f])=>{Z(b+i*q,f,.2);Z(b+i*q,f/2,.12)});for(let j=0;j<6;j++)s(e-.3+j*.05,'zg',.2+.07*j,1+.02*j,{p:j&1?.3:-.3});
    hit(e,1.3);s(e,'luo',.62,.95);for(const f of[293.66,440,587.33,880,1174.66])Z(e,f,.24);s(e+3*q,'gu',.6,1);s(e+4*q,'zhen',.7,1.02)})}
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
  swish(){if(this._no('si',.05))return;this._ow();this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  flip(){if(this._no('fp',.06))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
  /* ---------- 工具箱。一个个取样算，每台手机出来的都一样 ---------- */
  static kit(seed,SR=48000){const{min,max,pow,exp,sin,cos,abs,sqrt,round,log,tanh}=Math;
    let s=(seed||Math.random()*4e9)|0||1;
    const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
    buf=(sec,ch=1)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*SR))),
    /* 几个点连成圆滑的走势 */
    seg=p=>t=>{if(t<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(t<p[i][0]){const a=p[i-1],b=p[i],k=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*k*k*(3-2*k)}return p[p.length-1][1]},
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
    /* 一口噪声：从 f 扫到 f1，g 就是听起来多大 */
    burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
      for(let i=0;i<n;i++){if((i&31)===0){const h=f*pow(f1/f,min(1,i/n*1.5));F.set(h,q);cm=.62*sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一道冲击波，T 冲多久：玉碰玉十万分之几秒，所以尖；大气球好几毫秒，所以沉 */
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
    /* 一条真的嗓管：一节一节的管子，声波在里面来回撞，嘴一张一合，共振自己跟着移动；鼻腔另外岔一条。u 流进来的气，N、M 嘴和鼻几节，A(x,t) 多粗，V(t) 软腭开多大 */
    tube=function*(u,{N,M,v,A,V,rg=.8,rl=.9,ls=.997}){const n=u.length,o=new Float32Array(n),R=new Float64Array(N+1),L=new Float64Array(N+1),r=new Float64Array(N),P=new Float64Array(M+1),Q=new Float64Array(M+1),s=new Float64Array(M),a=new Float64Array(N),lc=1-exp(-6.28*1500/SR),gc=1-exp(-6.28*2600/SR),rc=1-exp(-6.28*1100/SR);let av=0,lz=0,nz=0,gz=0,y1=0,z1=0,G=0,Y=0;
      const NA=i=>{const x=i/(M-1);return x<.12?2+14*x:x<.8?4.5+3*sin(x*9):5.5-3.4*(x-.8)*5};for(let i=0;i<M-1;i++)s[i]=(NA(i)-NA(i+1))/(NA(i)+NA(i+1));
      for(let i=0;i<n;i++){if((i&63)===0){const t=i/SR;for(let k=0;k<N;k++)a[k]=A(k/(N-1),t);for(let k=0;k<N-1;k++)r[k]=(a[k]-a[k+1])/(a[k]+a[k+1]);av=V(t);G=2/(a[v]+a[v+1]+av);Y=4/a[0];if((i&2047)===1984)yield}
        let c=R[0];gz+=(L[0]-gz)*gc;R[0]=(gz*rg+u[i]*Y)*ls;for(let k=0;k<N-1;k++){const m=L[k+1],e=R[k+1];if(k===v){const w=(a[k]*c+a[k+1]*m+av*Q[0])*G;R[k+1]=(w-m)*ls;L[k]=(w-c)*ls;y1=w-Q[0]}else{const w=r[k]*(c-m);R[k+1]=(c+w)*ls;L[k]=(m+w)*ls}c=e}
        lz+=(c-lz)*lc;L[N-1]=-lz*rl;const f=(c-L[N-1])*a[N-1];
        let p=P[0];P[0]=y1*.995;for(let k=0;k<M-1;k++){const m=Q[k+1],e=P[k+1],w=s[k]*(p-m);P[k+1]=(p+w)*.995;Q[k]=(m+w)*.995;p=e}nz+=(p-nz)*lc;Q[M-1]=-nz*.8;
        const w=f+(p-Q[M-1])*1.9;z1+=(w-z1)*rc;o[i]=w-z1}return o},
    /* 绷紧的皮：黏住、滑开，一下一声"喀"，快了连起来就是"吱"。f 一秒几下，e 多大，B 共振 [赫兹, 多尖, 多大]，up 最后升高几倍，j 多不整齐 */
    stick=function*(d,t0,T,f,e,B,{up=1,j=.12,p=0}={}){const i0=t0*SR|0,n=min(d[0].length-i0,T*SR|0),F=B.map(flt),gl=min(1,1-p),gr=min(1,1+p),A=d[0],C=d[1],q=exp(-1/(SR*.00007));let ph=1,st=0,am=0,jt=1,im=0;for(let i=0;i<n;i++){if((i&63)===0){const x=i/n,u=pow(up,x);for(let b=0;b<B.length;b++)F[b].set(B[b][0]*u,B[b][1]);st=f(x)/SR;am=e(x);if((i&4095)===4032)yield}
        ph+=st*jt;if(ph>=1){ph-=1;jt=1+j*rn();im+=U(.55,1)*sqrt(.004/st+.3)}im*=q;let y=0;for(let b=0;b<B.length;b++)y+=F[b].bp(im)*B[b][2];y*=am;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr}},
    /* 最低的那一层：从 f0+f1 滑到 f0，q 多厚，td 多快散 */
    sub=function*(d,t,T,f0,f1,tf,q,td,a,g){const i0=t*SR|0,n=min(d[0].length-i0,T*SR|0);let ph=0;for(let i=0;i<n;i++){const u=i/SR;ph+=6.28318*(f0+f1*exp(-u/tf))/SR;const y=tanh(sin(ph)*q)*exp(-u/td)*min(1,u/a,(n-i)/4e3)*g;for(const c of d)c[i0+i]+=y;if((i&4095)===4095)yield}},
    /* 收尾：a 到 b 弄成一样大（最高 p），最后 f 个收干净。q：压厚，小喇叭才听得到 */
    lvl=function*(d,a,b,f,p=.95,q=0){const Q=q?p/tanh(p*q):0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++){const v=c[i]<0?-c[i]:c[i];if(v>m&&i<b-f)m=v;if((i&32767)===32767)yield}m=p/m;for(const c of d)for(let i=a;i<b;i++){const w=c[i]*m,v=q?tanh(w*q)*Q:w;c[i]=i<b-f?v:max(-p,min(p,v))*(b-1-i)/f;if((i&32767)===32767)yield}return d},
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 并排的几个版本各自收尾 */
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
    wrap=function*(d,sec){const n=round(sec*SR),o=[];for(const c of d){for(let i=n;i<c.length;i++)c[i-n]+=c[i];yield;o.push(c.slice(0,n));yield}return o},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=SSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){yield*f(d,s*L+.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    return{SR,rn,U,buf,seg,wob,flt,mode,ms,burst,nw,lop,skin,tube,stick,sub,lvl,wrap,norm,end,cut,ev}}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh}=Math;return{
    /* 包厢的回音：漆木墙、地毯，几面墙先弹回来，很快就散 */
    *ir(k){const sr=k.SR,T=.78,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*2300/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*6)+a*.6*exp(-t*5)+(x-b)*.3*exp(-t*15))*(1-exp(-t/.03))*.5;if((i&16383)===0)yield}
        for(const[t,g,f]of h?[[.0085,.8,1],[.0142,.62,.8],[.0231,.55,.6],[.0345,.42,.5],[.052,.36,.4],[.081,.24,.3]]:[[.0072,.82,1],[.0163,.6,.8],[.0212,.56,.6],[.0381,.4,.5],[.0489,.38,.4],[.0873,.24,.3]]){const i0=t*sr|0,m=sr*.0009/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.3|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *wu(k){const d=k.buf(7.3,2);yield*k.lop(d,[[92,.7,.9,1,5,.6,.15],[205,.7,.7,1,6,.7,.2],[460,.8,.3,1,7,.8,.25],[1050,.9,.08,1,8,.9,.25],[2700,.8,.02,2,10,1,.2]]);return yield*k.norm(d)},
    /* 远远的动静：木头响一下、金箔晃一下、隔壁一声闷鼓 */
    *yuan(k){const d=k.buf(23,2),U=k.U;for(const[t,p,g]of[[2.6,.6,.7],[9.2,-.5,1],[16.8,.3,.6]]){for(const[f,a]of[[168,1],[251,.8],[402,.6],[640,.3]])k.mode(d,t,f*U(.96,1.04),a*g*.4,.12,{a:.002,p});yield}
      for(const[t,p]of[[5.1,-.2],[12.6,.25],[20.1,0]]){for(let i=0;i<22;i++){const u=pow(U(0,1),1.3)*.9;k.burst(d,t+u,U(.003,.014),U(1900,5200),2400,1.2,U(.05,.3),{a:.0004,p:p+U(-.3,.3)})}yield}
      for(const[t,g]of[[7.4,.8],[7.95,.5],[18.4,.7]]){k.mode(d,t,64,g*.5,.6,{gl:.3,gt:.04,a:.015});k.burst(d,t,.3,240,120,.6,g*.4,{k:'l',a:.012})}yield;return yield*k.end(d,.3)},
    /* 五颗玉骰子在木胎漆盅里：玉碰玉又尖又短；撞壁"空"一声，盅是同一只，所以木头那几个音不变 */
    *tou(k){const L=SSnd.SL.tou,d=k.buf(L[0]*L[1]),U=k.U,J=[3120,3460,2890,3730,3290],W=[335,512,742,1065,1490,2130],A=[.3,.47,.68,.64,.45,.28],hit=(t,g,w)=>{const f=J[U(0,5)|0]*U(.98,1.02);k.nw(d,t,U(.00002,.00005),g*.9);k.burst(d,t,.0024,U(4200,7400),3000,.7,g*1.4,{a:.00006});for(const[x,a,T]of[[1,.5,.03],[1.47,.42,.022],[2.09,.3,.016],[2.83,.16,.011]])k.mode(d,t,f*x,a*g*U(.5,1.1)*1.05,T*U(.8,1.2),{a:.00008});
          for(let i=0;i<6;i++)k.mode(d,t,W[i]*U(.985,1.015),A[i]*g*w*U(.35,1.1),.058/(1+i*.4),{a:.0003,gl:.06,gt:.006});k.burst(d,t,.012,1500,900,.8,g*w*.5,{a:.0002})};
      for(let s=0;s<L[0];s++){const t=s*L[1]+.0005,c=s/10|0;hit(t,1,U(.5,1));if(!c){if(s%3)hit(t+U(.012,.05),U(.2,.55),U(.2,.9))}else{const n=c<2?3+s%3:7+s%5,w=c<2?.055:.08;for(let i=1;i<n;i++){hit(t+w*pow(U(0,1),1.3),U(.25,.95),U(0,1)<.6?U(.6,1.1):U(.1,.3));if(i%4===3)yield}for(let i=0;i<n*.5;i++)hit(t+w+U(0,.055),U(.06,.25),U(.2,1))}yield}let z=0;for(let i=0;i<d[0].length;i++){z+=(d[0][i]-z)*.018;d[0][i]-=z;if((i&32767)===32767)yield}return yield*k.cut(d,L,.03,1.5)},
    /* 盅砸在厚木漆桌上：漆面"啪"，木头沉下去，盅里的空气被压住；骰子跳两下；旁边的盅抖一抖 */
    *pan(k){const U=k.U;return yield*k.ev('pan',2,.2,3.4,function*(d,t,s){for(const[u,T,g]of[[0,.0008,1.3],[.0011,.0004,.9],[.0027,.0006,.7]])k.nw(d,t+u,T,g);k.burst(d,t,.018,2600,1300,.6,2,{a:.0002});k.burst(d,t,.1,900,360,.6,2.6,{a:.0006});yield;
        k.ms(d,t,1,.015,.8,[[54,.7,.4],[83,.9,.36],[118,1,.32],[169,1.15,.28],[236,1.55,.25],[331,1.75,.21],[457,1.55,.17],[640,1.15,.125],[905,.7,.085],[1290,.4,.055]],{gl:.32,gt:.014,a:.0007});yield;k.ms(d,t,1,.02,.5,[[410,.5,.1],[655,.6,.09],[980,.55,.07],[1430,.4,.05],[2100,.25,.035]],{a:.0003});
        yield*k.sub(d,t,.45,44,62,.03,1.8,.09,.0015,.5);yield;
        const tick=(u,g,p)=>{const f=U(2700,3700);k.burst(d,t+u,.003,U(3200,5200),2400,.8,g*.8,{a:.0001,p});for(const[x,a]of[[1,.4],[1.47,.3]])k.mode(d,t+u,f*x,a*g*.5,.022,{p});for(const[f,a]of[[392,.6],[588,.8],[861,.7],[1240,.4]])k.mode(d,t+u,f*U(.98,1.02),a*g*.8,.05,{a:.0004,p})};
        for(let i=0;i<5;i++)tick(U(.003,.02),U(.3,.6),U(-.3,.3));yield;const h1=U(.125,.145),h2=h1+U(.085,.1);for(let i=0;i<4;i++)tick(h1+U(0,.022),U(.22,.42),U(-.3,.3));yield;for(let i=0;i<3;i++)tick(h2+U(0,.016),U(.1,.22),U(-.3,.3));
        for(let i=0;i<9;i++){const u=U(.05,.22),p=U(-.8,.8);k.mode(d,t+u,U(600,1700),U(.02,.07),.035,{p});k.burst(d,t+u,.006,U(1400,2800),1300,1,U(.03,.09),{p})}})},
    /* 掀开一条缝 */
    *xian(k){const U=k.U;return yield*k.ev('xian',2,.05,0,function*(d,t,s){k.ms(d,t,1,.03,.3,[[520,.6,.04],[830,.7,.03],[1300,.4,.02]]);yield*k.stick(d,t,.24,x=>70+150*x+20*sin(x*17+s),x=>2*sin(3.14*pow(x,.7)),[[640,4,.8],[1150,5,.8],[1900,5,.5],[3100,4,.3]],{up:1.15,j:.35,p:-.1});k.burst(d,t,.2,480,1500,.8,.42,{a:.06,p:.1});k.burst(d,t+.01,.16,2600,3800,.8,.2,{a:.05,p:-.15});})},
    /* 盖回去 */
    *gai(k){const U=k.U;return yield*k.ev('gai',1,.03,0,function*(d,t,s){for(const[u,g]of[[0,1],[U(.014,.021),.45],[U(.034,.044),.16]]){k.ms(d,t+u,1,.02,g,[[196,.45,.07],[318,.75,.06],[497,1,.05],[742,.85,.038],[1130,.6,.026],[1710,.35,.017]],{a:.0005,gl:.08,gt:.008});k.burst(d,t+u,.008,2300,1300,.8,.6*g,{a:.0003})}})},
    /* 木转盘 */
    *zhuan(k){const D=5.2,d=k.buf(D+.1,2),U=k.U;for(let t=.01,n=0;t<D-.05;t+=U(.012,.05)){const g=pow(U(.2,1),2),p=U(-.5,.5);k.mode(d,t,U(190,760),g*.3,U(.02,.05),{a:.0015,p});if(++n%30===0)yield}const e=yield*k.wrap(yield*k.norm(d,.6),D);yield*k.lop(e,[[84,1.1,.9,8,40,.5,.08],[148,1.3,.9,12,50,.5,.08],[262,1.3,.7,14,60,.55,.08],[470,1.1,.42,18,70,.6,.1],[930,.9,.18,20,80,.7,.1],[2100,.8,.06,20,90,.8,.1]]);return yield*k.norm(e)},
    /* 卡榫 */
    *ka(k){return yield*k.ev('ka',1,.03,0,function*(d,t,s){for(const[u,g]of[[0,1],[k.U(.018,.026),.5]]){k.ms(d,t+u,1,.03,g,[[172,.6,.08],[347,.7,.06],[562,1,.045],[873,.8,.034],[1390,.5,.022]],{a:.0004});k.burst(d,t+u,.007,2400,1500,.8,.5*g,{a:.0002})}})},
    /* 玉骰子轻轻放下：先一个角，再坐稳 */
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    /* 木珠一格 */
    *zhu(k){return yield*k.ev('zhu',1,.02,0,function*(d,t,s){for(const[u,g]of[[0,.3],[.009,1]]){k.ms(d,t+u,1,.03,g,[[610,.5,.045],[1090,1,.036],[1660,.75,.027],[2480,.45,.018],[3700,.2,.011]],{a:.0003});k.burst(d,t+u,.005,3600,2400,.9,.5*g,{a:.0001})}})},
    /* 盖章 */
    *zhang(k){const U=k.U;return yield*k.ev('zhang',2,.15,2.4,function*(d,t,s){k.nw(d,t,.001,1.2);k.ms(d,t,1,.015,.9,[[66,.8,.3],[101,1,.27],[154,1.1,.24],[226,1.35,.21],[324,1.35,.17],[463,1.1,.13],[672,.75,.09],[1010,.36,.055]],{gl:.3,gt:.014,a:.0008});k.burst(d,t,.016,1700,800,.6,1.3,{a:.0003});k.burst(d,t,.08,600,280,.6,1.5,{a:.0008});yield;k.burst(d,t+.03,.05,1500,2300,1,.12,{a:.012})})},
    /* 鼓着腮帮子吹气 */
    *chui(k){const L=SSnd.SL.chui,SR=k.SR,d=k.buf(L[0]*L[1]),c=d[0];for(let s=0;s<L[0];s++){const i0=s*L[1]*SR|0,n=1.42*SR|0,A=k.flt(),B=k.flt(),C=k.flt(),w=k.wob(4,16,6),w2=k.wob(18,42,6);let e=0;for(let i=0;i<n;i++){if((i&63)===0){const t=i/SR,x=i/n;A.set((560+190*x)*(1+.05*w(x)),1.5);B.set(1500+420*x+90*w2(x),1.3);C.set(4300+900*x,.8);e=(1-exp(-t/.035))*(1-.25*x)*(1+.16*w(x)+.14*w2(x));if((i&4095)===4032)yield}const r=k.rn();c[i0+i]=(A.bp(r)*2.3+B.bp(r)*.95+C.bp(r)*.4)*e}}return yield*k.cut(d,L,.08)},
    /* 箔皮绷紧，七份一份比一份紧：松的是皱纹"噼、啪"，紧的是皮在"吱——" */
    *bo(k){const U=k.U;return yield*k.ev('bo',1,.08,1.3,function*(d,t,s){const z=s/6,D=.5+.75*z,N=46-24*z|0;for(let i=0;i<N;i++){const x=(i+U(0,1))/N,u=x*D,g=pow(U(.12,1),1.8)*(.5+.5*x)*1.1,f=U(1500,2900)*(1+.7*z);k.nw(d,t+u,U(.00003,.00009),g*.7);for(let j=0;j<4;j++)k.mode(d,t+u,f*pow(1.55,j)*U(.92,1.08),g*[.6,.5,.35,.2][j],U(.006,.028)*(1+z),{a:.0002});k.burst(d,t+u,U(.002,.007),f*1.6,f,1,g*.6,{a:.0001});if(i%10===9)yield}
        const f0=150+190*z,f1=230+560*z;yield*k.stick(d,t+D*.12,D*.95,x=>f0+(f1-f0)*pow(x,1.4)+16*sin(x*31+s),x=>(1.7+4.6*z)*(.25+.75*pow(x,.8))*min(1,x*9,(1-x)*16)*(.8+.2*sin(x*44+2*s)),[[1250+500*z,7,.8],[2300+900*z,9,1],[3700+1200*z,8,.7],[6100+900*z,5,.35]],{up:1.12+.2*z,j:.16-.08*z});})},
    /* 手指轻敲桌面 */
    *zhi(k){const U=k.U;return yield*k.ev('zhi',1,.05,0,function*(d,t,s){const n=s&1?3:2;for(let i=0;i<n;i++){const r=[1,1.09,.94][i]*U(.97,1.03),g=[.8,.7,1][i+(3-n)]*U(.85,1);k.ms(d,t,r,.01,g,[[148,.6,.09],[231,.95,.075],[352,1,.06],[541,.75,.045],[832,.42,.03],[1310,.2,.018]],{gl:.12,gt:.01,a:.0012});k.burst(d,t,.012,1300,700,.8,.45*g,{a:.0006});k.burst(d,t,.004,3400,2600,1,.16*g,{a:.0002});t+=U(.12,.17)*(i?1.25:1)}})},
    /* 心跳一下：150 到 600 之间有东西，小喇叭才放得出 */
    *lub(k){const d=k.buf(.36);k.mode(d,0,58,.78,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.62,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,1,.13,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,1.25,.11,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,1.05,.08,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.8,{a:.004});return yield*k.end(d,.03)},
    /* 皮跟皮磨，夹着弹开的皱纹 */
    *beng(k){const D=4.7,d=k.buf(D+.3,2),U=k.U;for(let i=0;i<11;i++){const t=i*D/11+U(0,.2),T=U(.22,.5),f=U(120,230),p=U(-.5,.5);yield*k.stick(d,t,T,x=>f*(1+.35*x)+9*sin(x*25+i),x=>3*sin(3.14*x)*(.7+.3*sin(x*37+i)),[[U(1100,1500),7,.8],[U(2100,2700),9,1],[U(3500,4500),7,.6],[6200,4,.25]],{up:1.15,j:.2,p});yield}
      for(let i=0;i<120;i++){const t=U(0,D),g=pow(U(.1,1),2.2),f=U(1800,5200),p=U(-.7,.7);k.nw(d,t,U(.00003,.00008),g*.5,{p});k.mode(d,t,f,g*.4,U(.005,.02),{p});k.burst(d,t,U(.002,.006),f*1.3,f,1,g*.5,{a:.0001,p});if(i%14===13)yield}return yield*k.norm(yield*k.wrap(d,D))},
    /* 牛肚子里那团气 */
    *ya(k){const D=4.1,d=k.buf(D);yield*k.lop(d,[[66,3,1,6,24,.4,.03],[99,5,.7,8,30,.5,.03],[198,7,.7,10,36,.6,.03],[297,7,.45,12,40,.6,.03],[445,5,.2,14,44,.7,.04]]);return yield*k.norm(d)},
    /* 开盅那一鼓 */
    *kai(k){const d=k.buf(2.6,2),U=k.U;yield*k.skin(d,0,46,.12,1,1.7,640,{b:1.4});yield;for(const[t,f,x,g,p]of[[.0012,62,.16,.9,-.4],[.003,74,.2,.8,.4],[.0055,96,.3,.55,-.7],[.0075,128,.36,.4,.7]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.3,900,{p,b:1.4});yield}
      yield*k.sub(d,0,.8,41,58,.045,2.2,.16,.0015,.5);for(const[f,g,T]of[[212,1.1,.24],[297,1.5,.21],[418,1.6,.17],[590,1.35,.13],[835,.95,.09],[1180,.5,.06]])k.mode(d,0,f,g,T,{gl:.5,gt:.02,a:.0008});yield;k.burst(d,0,.02,2700,1400,.6,2.4,{a:.0002});k.burst(d,0,.2,1000,340,.55,4.6,{a:.0006});return yield*k.end(d,.7,3.2)},
    /* 六只盅掀飞 */
    *fei(k){const d=k.buf(1.15,2),U=k.U;for(let j=0;j<6;j++){const t=.004+j*.016+U(0,.01),p=[-.7,.7,-.4,.45,-.9,.9][j],T=U(.44,.66);k.mode(d,t,U(230,330),.34,.07,{gl:-.4,gt:.014,a:.002,p});k.burst(d,t,T,U(380,520),U(1300,2100),.9,.62,{a:U(.05,.09),p});k.burst(d,t+.02,T*.9,U(1500,2100),U(3200,4600),.9,.3,{a:U(.05,.09),p:p*.6});yield}
      k.burst(d,.01,.65,150,320,.8,.6,{a:.09});yield;for(let i=0;i<12;i++){const u=U(.03,.3),p=U(-.9,.9),f=U(620,1300);k.mode(d,u,f,U(.03,.1),.05,{p});k.mode(d,u,f*1.6,U(.02,.07),.03,{p})}return yield*k.end(d,.2)},
    /* 编钟：扁钟余音短；旁边贴一个差一点点的，会轻轻晃 */
    *zl(k){return yield*SSnd.zhong(k,220,2.6)},
    *zh(k){return yield*SSnd.zhong(k,880,1.9)},
    /* 一颗都没有 */
    *men(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[118,.7,.13],[177,.9,.11],[262,1,.085],[391,.7,.06],[575,.3,.04]],{gl:.15,gt:.014,a:.003});k.burst(d,0,.04,420,240,.8,.6,{a:.002});return yield*k.end(d,.05)},
    /* 气球爆开：皮裂"啪"，裂口往两边跑"嚓"，气散出来"嘭"，房间里几百道乱弹的 */
    *bao(k){const d=k.buf(1.5,2),U=k.U,e=k.buf(.42,2);for(const[t,T,g]of[[0,.00012,2.2],[.0004,.0004,2.4],[.0013,.00026,1.4],[.0024,.0008,1.7],[.0041,.0011,1.5],[.0068,.0014,1.2]])k.nw(e,t,T,g,{p:U(-.2,.2)});k.burst(e,0,.02,6200,2600,.5,1.9,{a:.00008});yield;
      for(let i=0;i<46;i++){const x=pow(i/46,1.3),t=.001+.05*x;k.nw(e,t,U(.00004,.00012),U(.5,1.2)*(1-.6*x),{p:(i&1?1:-1)*min(.8,.2+x)});k.burst(e,t,U(.001,.003),U(3500,8000),3000,.9,U(.3,.8)*(1-.6*x),{a:.0001,p:(i&1?1:-1)*min(.8,.2+x)});if(i%16===15)yield}
      for(let i=0;i<220;i++){const t=.001+.15*pow(U(0,1),1.3);k.nw(e,t,(.0002+.001*pow(t/.1,.6))*U(.6,1.5),(i&1?1:-1)*1.2*exp(-t/.05)*U(.35,1.1),{p:U(-.7,.7)});if(i%30===29)yield}
      for(const[f,g,T]of[[132,.7,.24],[186,1,.22],[258,1.2,.2],[352,1.3,.18],[478,1.25,.155],[640,1.05,.125],[858,.8,.1],[1150,.5,.075],[1580,.28,.05]])k.mode(e,0,f*U(.97,1.03),g*.85,T,{gl:.7,gt:.014,a:.0007,p:U(-.2,.2)});yield;k.burst(e,0,.22,1000,320,.5,2.6,{a:.0006});yield;k.burst(e,0,.09,3100,1200,.5,1.9,{a:.0003});yield;
      return yield*SSnd._bm(k,d,e,[.8,36,82,.05,1.8,.12,.012,.6],.74)},
    /* 几百片金箔翻着往下飘，越来越疏 */
    *jin(k){const D=3.3,d=k.buf(D,2),U=k.U;let n=0;for(let j=0;j<74;j++){const x=pow((j+U(0,1))/74,1.25),t0=.04+x*2.2,p=U(-.9,.9),g=pow(1-x,.6)*U(.35,1)*min(1,.35+x*9),w=U(.028,.062),f=U(2300,5600);for(let i=0,t=t0,m=3+U(0,6)|0;i<m;i++){const a=g*(1-.6*i/m)*U(.4,1);k.burst(d,t,U(.006,.02),f*U(.8,1.5),f*U(.6,1),.9,a*.55,{a:U(.0006,.004),p});for(let q=0;q<2;q++)k.mode(d,t+U(0,.006),f*U(1.1,2.3),a*.16,U(.012,.05),{a:.0004,p,c:q});k.nw(d,t,U(.00003,.00007),a*.35,{p});t+=w*U(.6,1.4);if(++n%8===0)yield}}return yield*k.end(d,.5)},
    /* 漏气：破口的皮扑噜噜地拍，停一下，再来一个小的 */
    *lou(k){const L=SSnd.SL.lou,SR=k.SR,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){let t=s*L[1]+.004;const P=[[1,.13,92],[.9,.1,86],[.85,.09,82],[.75,.075,78],[.62,.07,72],[.5,.06,66],[0,.2,0],[.55,.1,58]];for(const[g,T,f0]of P){if(g){const i0=t*SR|0,n=(T+.03)*SR|0,F=[[330,3,1],[720,4,.8],[1350,4,.45],[2500,2,.22]].map(k.flt),B=[[330,3,1],[720,4,.8],[1350,4,.45],[2500,2,.22]],r=U(.92,1.08);let ph=.9,am=0,st=0,im=0;for(let i=0;i<n;i++){if((i&31)===0){const u=i/SR,x=u/T;for(let b=0;b<4;b++)F[b].set(B[b][0]*r*(1.15-.35*x),B[b][1]);st=f0*r*(1.25-.5*x)/SR;am=g*min(1,u/.006)*pow(max(0,1-x),.6)}ph+=st*(1+.25*k.rn());if(ph>=1){ph-=1;im+=U(.6,1)}im*=.984;const z=im*(.55+.6*k.rn())+k.rn()*.05;let y=0;for(let b=0;b<4;b++)y+=F[b].bp(z)*B[b][2];d[0][i0+i]+=y*am}}t+=T+(g?U(.025,.05):0);yield}}return yield*k.cut(d,L,.05,1.4)},
    /* 牛鼻子喷气：一左一右两道，湿的 */
    *pen(k){const L=SSnd.SL.pen,SR=k.SR,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++)for(const[t0,p,g,T]of[[.002,-.4,.85,.2],[.16,.4,1,.38]]){const i0=(s*L[1]+t0)*SR|0,n=T*1.25*SR|0,A=k.flt(),B=k.flt(),C=k.flt(),E=k.flt(),w=k.wob(3,9,5),fl=U(27,34);let ph=U(0,1),e=0,m=0;for(let i=0;i<n;i++){if((i&31)===0){const u=i/SR,x=u/T;A.set((430-120*x)*(1+.07*w(i/n)),1.3);B.set((980-260*x)*(1+.07*w(i/n)),1.5);C.set(2300-500*x,1);E.set(170,1);ph+=fl*(1-.35*x)*32/SR*(1+.3*k.rn());m=.5+.5*cos(6.28*ph);e=min(1,u/.014)*exp(-pow(x*1.15,2.2)*2.2)*(1-(.12+.55*x)*m);if((i&4095)===4064)yield}const r=k.rn(),y=(A.bp(r)*2.1+B.bp(r)*1.3+C.bp(r)*.55+E.lp(r)*1.2)*e*g;d[0][i0+i]+=y*(p>0?.45:1);d[1][i0+i]+=y*(p>0?1:.45)}
        for(let i=0;i<16;i++){const u=s*L[1]+t0+.01+pow(U(0,1),1.4)*T,f=U(700,2600);k.mode(d,u,f,U(.03,.14)*g,.012,{gl:-.35,gt:.006,a:.0006,p:p*U(.4,1.6)});k.burst(d,u,.004,U(2500,5200),2200,1,U(.04,.14)*g,{a:.0002,p})}yield}return yield*k.cut(d,L,.08)},
    /* 公牛吼。声带每一下长短大小都不一样，用力时一大一小地拍（粗），上面那层肉也跟着抖（吼）；六十公分的嗓管一节一节算，嘴先闭着"m"，张开"ou"，再慢慢合回去；再加胸腔和气 */
    *mou(k){const SR=k.SR,D=2.05,n=D*SR|0,S=k.seg,U=k.U,rn=k.rn,p=U(.97,1.03),w=k.wob(3,13,6),
        F0=S([[0,56],[.08,72],[.25,92],[.45,111],[.66,119],[.92,110],[1.2,91],[1.5,71],[2.02,49]]),E=S([[0,0],[.03,.8],[.15,.85],[.35,.95],[.55,1],[.95,1],[1.25,.88],[1.55,.6],[1.82,.27],[2.03,0]]),
        SB=S([[0,.1],[.3,.12],[.5,.5],[.8,.6],[1.05,.35],[1.35,.25],[1.65,.7],[2,.8]]),R=S([[0,.1],[.3,.2],[.55,.5],[.92,.5],[1.3,.35],[2,.6]]),B=S([[0,500],[.2,900],[.6,2600],[1,2800],[1.5,1500],[2.1,600]]),NZ=S([[0,.2],[.1,.08],[.5,.1],[1,.12],[1.6,.1],[2.1,.3]]),x=new Float32Array(n);
      let ph=0,T=1,g=1,odd=0,oq=.6,vp=0,vT=1,e=0,r=0,nz=0,f=60,q=0,sb=0,lc=0,z=0,zl=0;for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;e=E(t);r=R(t);nz=NZ(t);sb=SB(t);f=F0(t)*p*(1+.025*w(t/D))/SR;lc=1-exp(-6.28*B(t)/SR);if((i&4095)===4064)yield}
        ph+=f/T;if(ph>=1){ph-=1;odd^=1;T=1+.03*rn()+(odd?.09:-.09)*sb;g=(1+.16*rn())*(odd?1-.6*sb:1);oq=.56+.05*rn()}vp+=29/SR/vT;if(vp>=1){vp-=1;vT=1+.28*rn()}
        const a=ph/oq,h=a<.66?.5-.5*cos(4.76*a):a<1?cos(4.62*(a-.66)):0;z+=(h*g-z)*lc;zl+=(z-zl)*.2;q+=(rn()-q)*.5;const m=.5-.5*cos(6.283*vp);x[i]=(z*.35+(z-zl)*24*e+q*nz*(.15+h)*5)*e*(1-r*m*m)}yield;
      const op=S([[0,0],[.08,.02],[.22,.4],[.4,.82],[.6,1],[.95,.9],[1.25,.62],[1.55,.32],[1.85,.06]]),c0=S([[0,4],[.1,7],[.33,2.5],[.5,9],[.7,20],[.9,6]]),c1=S([[0,1.5],[.12,2],[.3,16],[.45,12],[.66,4],[.8,12],[.92,30]]),A=(z,t)=>{const m=op(t);return z>.93?.05+20*m:c0(z)+(c1(z)-c0(z))*m},y=yield*k.tube(x,{N:42,M:30,v:17,A,V:t=>.12+2.2*pow(1-op(t),2)});yield;
      const d=k.buf(D+.35,2),F=k.flt(),G=k.flt(),H=k.flt(),lo=k.flt();F.set(98,1);G.set(180,1.3);H.set(120,.8);lo.set(2300,.6);let um=0,mx=1e-6,me=0;const b=new Float32Array(n);for(let i=0;i<n;i++){um+=(x[i]-um)*.002;b[i]=F.bp(x[i]-um)+G.bp(x[i]-um)*.8;mx+=y[i]*y[i];me+=b[i]*b[i];if((i&8191)===8191)yield}const g1=.24/sqrt(mx/n),g2=.07/sqrt(me/n+1e-9);
      for(const[t,l,rr,f]of[[0,1,1,1],[.0071,.2,.04,.5],[.0094,.04,.2,.5],[.0137,-.14,.06,.4],[.0182,.05,-.14,.4]]){const i0=t*SR|0;let z=0;for(let i=0;i<n;i++){const a=f===1?H.hp(tanh(lo.lp(y[i]*g1+b[i]*g2)*2.6)):b[i];if(f===1)b[i]=a;z+=(a-z)*f;d[0][i0+i]+=z*l;d[1][i0+i]+=z*rr;if((i&8191)===8191)yield}yield}return yield*k.end(d,.12)},
    /* 牛蹄：角质先"嗒"，几百公斤跟着"咚" */
    *ti(k){const U=k.U;return yield*k.ev('ti',1,.08,2.6,function*(d,t,s){const r=U(.95,1.06);k.nw(d,t,.0007,1);k.ms(d,t,r,.02,.9,[[58,.7,.22],[92,.9,.2],[139,1.1,.18],[205,1.4,.15],[298,1.6,.125],[431,1.6,.1],[622,1.3,.075],[905,.85,.05],[1330,.5,.03]],{gl:.35,gt:.012,a:.0007});k.burst(d,t,.012,2300,1300,.8,1,{a:.0002});k.burst(d,t,.06,700,300,.6,1.4,{a:.0006});const u=U(.012,.02);k.ms(d,t+u,r*1.2,.03,.35,[[431,1,.06],[790,.8,.04],[1400,.5,.024]],{a:.0004});k.burst(d,t+u,.008,1900,1200,.9,.4,{a:.0003});})},
    /* 撞上厚玻璃：弯下去、裂开，裂纹往四边跑 */
    *zhuang(k){const d=k.buf(1.6,2),U=k.U,e=k.buf(.46,2);for(const[t,T,g]of[[0,.0009,2.3],[.0008,.0003,1.8],[.0021,.0011,1.8],[.0045,.0014,1.4],[.0078,.0016,1.1]])k.nw(e,t,T,g,{p:U(-.2,.2)});k.burst(e,0,.016,5600,2400,.5,1.5,{a:.00008});yield;
      for(const[f,g,T]of[[88,.8,.3],[127,1,.28],[183,1.2,.25],[262,1.35,.22],[371,1.4,.19],[523,1.25,.16],[734,1,.12],[1030,.7,.09],[1460,.4,.06]])k.mode(e,0,f*U(.97,1.03),g*.8,T,{gl:.5,gt:.014,a:.0008,p:U(-.2,.2)});yield;k.burst(e,0,.2,900,320,.5,2.4,{a:.0008});yield;
      for(const[t0,g,m]of[[.003,1,40],[.058,.75,26],[.128,.5,18]]){for(let i=0;i<m;i++){const x=pow(i/m,1.4),t=t0+x*.07,p=(i&1?1:-1)*min(.95,x*1.1+U(0,.2)),f=U(3000,9000);k.nw(e,t,U(.00002,.00006),g*(1-.6*x)*U(.7,1.7),{p});k.burst(e,t,U(.001,.004),f,f*.6,.8,g*(1-.55*x)*U(.3,1),{a:.00006,p});k.mode(e,t,U(2300,7800),g*U(.1,.34)*(1-.5*x),U(.01,.05),{a:.0001,p});if(i%10===9)yield}k.burst(e,t0,.05,2600,1300,.6,g*1.5,{a:.0002});yield}
      return yield*SSnd._bm(k,d,e,[.9,38,54,.05,2,.15,.008,.62],.78)},
    /* 碎玻璃：大块先掉，砸在桌上再弹两下 */
    *sui(k){const D=3,d=k.buf(D,2),U=k.U;let n=0;for(let i=0;i<120;i++){const x=pow((i+U(0,1))/120,1.5),t=.09+x*2.1,big=U(0,1)<.22*(1-x),p=U(-.9,.9),f=big?U(1300,2700):U(2800,7600),g=(big?1:.6)*pow(1-x,.8)*U(.25,1);for(const[u,a]of[[0,1],[U(.05,.11),.42],[U(.13,.21),.2]]){if(u>.05&&U(0,1)<.35)continue;for(const[y,b,T]of[[1,.5,.16],[1.62,.42,.12],[2.41,.32,.085],[3.37,.2,.06]])k.mode(d,t+u,f*y*U(.985,1.015),b*a*g*.5,T*(big?1:.95)*U(.35,1.15),{a:.0001,p,c:y>2});k.nw(d,t+u,U(.00002,.00005),a*g*.6,{p});k.burst(d,t+u,.003,U(5000,9000),4000,.8,a*g*.5,{a:.00006,p});if(big)k.ms(d,t+u,1,.1,a*g*.6,[[260,.6,.06],[430,.6,.045],[720,.4,.03]],{a:.0006,p});if(++n%7===0)yield}}return yield*k.end(d,.4)},
    /* 小锣 */
    *xl(k){const d=k.buf(1.8,2),U=k.U;for(const[x,g,T]of[[1,.9,1.5],[1.52,.5,1.1],[2.03,.42,.9],[2.71,.26,.62],[3.43,.16,.44],[4.6,.08,.28]]){k.mode(d,0,587.33*x,g*.7,T,{gl:-.05,gt:.05,a:.0022,p:-.2});k.mode(d,0,587.33*x*U(1.002,1.006),g*.45,T*.92,{gl:-.05,gt:.05,a:.0022,p:.25,c:1});yield}k.burst(d,0,.03,1500,900,.8,.3,{a:.001});k.mode(d,0,212,.2,.07,{a:.001});return yield*k.end(d,.3)},
    /* 一张牛皮"啵" */
    *bu(k){const U=k.U;return yield*k.ev('bu',1,.06,0,function*(d,t,s){const f=U(360,430);k.mode(d,t,f*1.7,1,.09,{gl:-.48,gt:.02,a:.0012});k.mode(d,t,f*3.3,.42,.05,{gl:-.45,gt:.018,a:.001});k.mode(d,t,170,.5,.09,{gl:.3,gt:.02,a:.002});k.nw(d,t,.0002,.7);k.burst(d,t,.012,2400,1300,.7,.8,{a:.0002});k.burst(d,t+.03,.26,3600,1900,.9,.2,{a:.02});for(let i=0;i<14;i++)k.burst(d,t+.02+U(0,.2),U(.002,.007),U(2200,6000),2600,1.1,U(.05,.22),{a:.0002});})},
    *gu(k){return yield*k.ev('gu',1,.1,1.6,(d,t,s)=>k.skin(d,t,[72,71,73][s],[.16,.24,.1][s],1,1.2,[680,780,620][s]))},
    *zg(k){return yield*k.ev('zg',1,.04,0,(d,t,s)=>k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]))},
    /* 一排鼓一起擂 */
    *zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
      yield*k.sub(d,0,.6,44,62,.04,2.4,.12,.002,.36);return yield*k.end(d,.2)},
    /* 大锣：先闷，几十毫秒后才"哗"地亮起来 */
    *luo(k){const d=k.buf(3.4,2),U=k.U;for(let i=0;i<16;i++){const f=92*pow(1.17,i)*U(.985,1.015),g=.52*U(.65,1.1)*(i<2?.6:1),T=3.8-.11*i,p=U(-.35,.35);k.mode(d,0,f,g,T,{gl:.035,gt:.25,a:.002,p});yield;k.mode(d,0,f*U(1.006,1.012),g*.5,T*.95,{gl:.035,gt:.25,a:.002,p:-p,c:1});yield}
      for(let i=0;i<64;i++){const x=U(0,1),f=1000*pow(8,x);k.mode(d,0,f,U(.06,.19)*(1-.4*x),U(2.2,4)*(1-.42*x),{a:U(.015,.05)+.07*x,p:U(-.8,.8),c:i&1,gl:.012,gt:.3});if(i&1)yield}k.burst(d,0,1.5,3400,2300,.5,.16,{a:.08});yield;k.burst(d,0,.06,800,420,.7,.7,{a:.001});k.burst(d,0,.012,2800,1800,.8,.35,{a:.0003});return yield*k.end(d,.6)},
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    /* 唢呐两支：哨片开合很窄，所以又亮又冲；铜碗口自己有共振；音跟音滑过去，长音慢慢抖 */
    *suo(k){const SR=k.SR,d=k.buf(7.8,2),q=.2,O=.61,b=O+1.4,e=b+16*q,N=[[O-.26,.12,81],[O-.13,.13,83],[O,1.2,86],[b,.2,81],[b+.2,.2,81],[b+.4,.38,83],[b+.8,.38,86],[b+1.2,.2,83],[b+1.4,.18,81],[b+1.6,.38,88],[b+2,.38,86],[b+2.4,.2,88],[b+2.6,.18,90],[b+2.8,.4,88],[e,1.7,93]].map(a=>[a[0],a[1],440*pow(2,(a[2]-69)/12)]);
      for(const[dt,df,p,g]of[[0,1,-.32,1],[.009,1.0045,.36,.72]]){const A=k.flt(),B=k.flt(),C=k.flt(),H=k.flt(),LP=k.flt(),w=k.wob(30,90,6);H.set(420,.8);LP.set(9500,.6);let ph=0,ph2=.16,f=N[0][2],am=0,j=0,st=0,vb=0,go=0,tg=0;const n=d[0].length,gl=g*min(1,1-p),gr=g*min(1,1+p),saw=(x,s)=>{let y=2*x-1;if(x<s){const a=x/s;y-=a+a-a*a-1}else if(x>1-s){const a=(x-1)/s;y-=a*a+a+a+1}return y};
        for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR-dt;while(j<N.length-1&&t>=N[j+1][0])j++;const[t0,T,F]=N[j],u=t-t0;go=0;if(u>=0&&u<T+.04){const last=j===N.length-1;f+=(F*(1-(T>.9?.06*exp(-u/.05):0))*(last&&u>T-.35?1-.09*pow((u-T+.35)/.35,2):1)-f)*(j&&N[j][0]-(N[j-1][0]+N[j-1][1])<.03?.09:.3);vb+=6.28318*(5.4+.6*min(1,u))*32/SR;const V=min(1,max(0,(u-.16)/.3));go=(.8+.2*exp(-u/.05))*(1+.1*V*sin(vb+1))*(u<.02?u/.02:1)*(u>T?max(0,1-(u-T)/.04):1);tg=f*df*(1+.011*V*sin(vb)+.0022*w(i/n))}st=tg/SR;const br=.55+.45*go;A.set(1080+90*go,2.6);B.set(3050*(.96+.05*go),3.4);C.set(5200,2.6);if((i&4095)===4064)yield}
          am+=(go-am)*.012;ph+=st;if(ph>=1)ph-=1;ph2=ph+.17;if(ph2>=1)ph2-=1;const x=(saw(ph,st)-saw(ph2,st))*.5*am+k.rn()*.02*am,y=LP.lp(H.hp(x*.22+A.bp(x)*1.25+B.bp(x)*1.05+C.bp(x)*.4));d[0][i]+=y*gl;d[1][i]+=y*gr}yield}return yield*k.end(d,.3)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return yield*k.end(d,.05)},
    *fan(k){const U=k.U;return yield*k.ev('fan',2,.05,0,function*(d,t,s){const E=U(.085,.1);k.burst(d,t,.07,2200,4600,.7,.5,{a:.07});for(let i=0;i<40;i++){const x=pow(U(0,1),.7),f=U(1600,6400);k.burst(d,t+x*E,U(.0015,.006),f,f*.85,1.1,U(.1,.5)*(.3+.7*x),{a:.0002,p:x*1.2-.6})}k.burst(d,t+E,.016,2400,1300,.7,.9,{a:.0004});k.burst(d,t+E,.035,700,380,.8,.5,{a:.0007});})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)}
  }})();
  /* 爆的收尾：压厚，房间弹回来三道，垫上最低的一层 */
  static*_bm(k,d,e,L,q){const n=e[0].length,SR=k.SR,th=Math.tanh;for(const c of e){for(let i=0;i<n;i++)c[i]=th(c[i]*2.3)*Math.min(1,(n-i)/(.2*SR));yield}
    for(let h=0;h<2;h++){const a=e[h],b=e[1-h],c=d[h];for(let i=0;i<n;i++)c[i]+=a[i];yield;for(const[t,g,f]of[[.031+.002*h,.4,.34],[.049-.003*h,.3,.28],[.085+.004*h,.24,.2]]){const i0=t*SR|0;let y=0,z=0;for(let i=0;i<n;i++){y+=((a[i]*.7+b[i]*.3)-y)*f;z+=(y-z)*f;c[i0+i]+=z*g*1.3}yield}}
    yield*k.sub(d,0,...L);for(const c of d){let y=0,z=0;for(let i=0;i<c.length;i++){y+=(th(c[i]*1.4)-y)*q;z+=(y-z)*q;c[i]=z;if((i&16383)===16383)yield}yield}return yield*k.end(d,.4)}
  /* 一口编钟：f 主音，D 几秒散 */
  static*zhong(k,f,D){const d=k.buf(D),U=k.U;for(const[x,g,T]of[[1,1,1],[1.0038,.42,.9],[1.19,.07,.5],[2.08,.46,.62],[2.091,.18,.55],[2.92,.34,.42],[4.1,.22,.3],[5.36,.13,.21],[6.71,.08,.15],[8.3,.05,.1]]){k.mode(d,0,f*x,g*.8,T*D*.88,{a:.0007});yield}k.burst(d,0,.02,Math.min(3200,f*4),Math.min(2000,f*2.6),1,.3,{a:.0003});k.ms(d,0,1,0,.26,[[318,1,.05],[702,.8,.035],[1240,.5,.022]],{a:.0004});return yield*k.end(d,.2)}
}
// ===== 玩法：每人一盅骰子，轮流喊全场有几个几，不信就开 =====
const KEY='cn1',NMAX=8,BOT=['金算盘','铁嘴','老狐狸'];
const S={n:4,nm:[],snd:1,ml:3,g:null,end:0,w:0,l:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>{const g=S.g,m=(S.nm[i]||'').trim();if(g&&g.solo)return i?BOT[i-1]:m||'你';return m||CJK[i]+'号'};
const FACES=[2,3,4,5,6,1],rk=f=>f===1?7:f;                       // 点数的大小：2 3 4 5 6 1
const hit=(v,f,wl)=>v===f||(wl&&v===1),cntD=(d,f,wl)=>d.reduce((s,v)=>s+(hit(v,f,wl)?1:0),0);
const wildOf=g=>!g.cl.some(c=>c.f===1),topC=g=>g.cl[g.cl.length-1]; // 有人喊过几个 1，这一局 1 就只是 1
const minC=(g,f)=>{const p=topC(g);if(!p)return g.n;const c=rk(f)>rk(p.f)?p.c:p.c+1;return c>5*g.n?0:c};   // 喊这个点数最少几个，0 是不能喊了
const legal=(g,c,f)=>isInt(f,1,6)&&minC(g,f)>0&&isInt(c,minC(g,f),5*g.n);
const five=()=>Array.from({length:5},()=>fair(6)+1);
// 一场。lv 每人还有几张牛皮，fi 这一局谁先喊，at 现在轮到谁，d 每人的骰子，sn 看过没有，cl 喊过的 {w 谁 c 几个 f 点数}，op 谁开的，rl 真的有几个，ls 谁输
function newGame(n){const N=n===1?4:n,g={n:N,solo:n===1?1:0,ml:S.ml,lv:Array(N).fill(S.ml),rd:0};nextRound(g,fair(N));return g}
function nextRound(g,fi){g.rd++;g.fi=fi;g.d=Array(g.n).fill(null);g.sn=Array(g.n).fill(0);g.cl=[];g.op=g.rl=g.ls=-1;g.ph='shake';if(g.solo){for(let i=1;i<g.n;i++){g.d[i]=five();g.sn[i]=1}g.at=0}else g.at=(fi+1)%g.n}
function roll(g){g.d[g.at]=five();g.ph='peek'}
function passOn(g){if(g.solo||g.at===g.fi){g.ph='bid';g.at=g.fi}else{g.at=(g.at+1)%g.n;g.ph='shake'}}
function call(g,c,f){if(g.ph!=='bid'||!legal(g,c,f))return false;g.cl.push({w:g.at,c,f});g.at=(g.at+1)%g.n;return true}
const realOf=(g,c=topC(g))=>g.d.reduce((s,d)=>s+cntD(d,c.f,wildOf(g)),0);
function openUp(g){if(g.ph!=='bid'||!g.cl.length)return false;const c=topC(g);g.op=g.at;g.rl=realOf(g);g.ls=g.rl>=c.c?g.op:c.w;g.lv[g.ls]--;g.ph=g.lv[g.ls]?'out':'end';if(g.ph==='end'&&g.solo){if(g.ls===0)S.l++;else if(champs(g).includes(0))S.w++}return true}
const champs=g=>{const m=Math.max(...g.lv);return g.lv.map((v,i)=>v===m?i:-1).filter(i=>i>=0)};
// —— 电脑：只拿到自己的五颗、几个人、桌上喊过什么 ——
const CHR=[{tr:.34,bl:.12,up:.20,op:.80},{tr:.55,bl:.38,up:.60,op:.86},{tr:.42,bl:.24,up:.36,op:.66}];
function atLeast(ps,k){let a=[1];for(const p of ps){const b=Array(a.length+1).fill(0);a.forEach((v,i)=>{b[i]+=v*(1-p);b[i+1]+=v*p});a=b}let s=0;for(let i=Math.max(0,k);i<a.length;i++)s+=a[i];return k<=0?1:s}
function think(my,n,cl,me,ch){const rnd=()=>fair(10000)/10000,wild=!cl.some(c=>c.f===1),p=cl[cl.length-1],mx=5*n;
 const P=(c,f)=>{const w=wild&&f!==1,ps=[];for(let i=0;i<n;i++){if(i===me)continue;const t=cl.filter(x=>x.w===i&&x.f===f).length,q=Math.min(.62,(w?1/3:1/6)*(1+.30*Math.min(2,t)));for(let k=0;k<5;k++)ps.push(q)}return atLeast(ps,c-cntD(my,f,w))};
 const lo=f=>{if(!p)return n;const c=rk(f)>rk(p.f)?p.c:p.c+1;return c>mx?0:c};let best=null;
 for(const f of FACES){const m=lo(f);if(!m)continue;for(let c=m;c<=Math.min(mx,m+2);c++){const q=P(c,f),v=q+(1-q)*ch.tr+(c>m?-.05+ch.up*.12*rnd():0)+.05*rnd()+(f===1?-.06:0);if(!best||v>best.v)best={c,f,v,q}}}
 if(best&&rnd()<ch.bl){const o=FACES.filter(f=>lo(f)&&P(lo(f),f)>.28);if(o.length){const f=o[fair(o.length)];best={c:lo(f),f,v:best.v,q:P(lo(f),f)}}}
 if(p){const no=1-P(p.c,p.f)+(rnd()-.5)*.08;if(!best||no>best.v*ch.op)return{open:true}}return{c:best.c,f:best.f}}
// —— 存档 ——
function okGame(g){try{if(!g||!isInt(g.n,2,NMAX)||(g.solo!==0&&g.solo!==1)||(g.solo&&g.n!==4)||(g.ml!==1&&g.ml!==3)||!isInt(g.rd,1,9999)||!['shake','peek','bid','out','end'].includes(g.ph))return null;const n=g.n,id=v=>isInt(v,0,n-1);
 if(!id(g.fi)||!id(g.at)||!Array.isArray(g.lv)||g.lv.length!==n||!g.lv.every(v=>isInt(v,0,g.ml))||!Array.isArray(g.d)||g.d.length!==n||!Array.isArray(g.cl))return null;const dk=d=>Array.isArray(d)&&d.length===5&&d.every(v=>isInt(v,1,6));if(!g.d.every(d=>d===null||dk(d)))return null;
 const o={n,solo:g.solo,ml:g.ml,lv:g.lv.slice(),rd:g.rd,fi:g.fi,at:g.at,d:g.d.map(d=>d&&d.slice()),sn:Array.from({length:n},(_,i)=>g.sn&&g.sn[i]?1:0),cl:[],op:-1,rl:-1,ls:-1,ph:g.ph},zero=g.lv.filter(v=>!v).length;if(g.lv.reduce((s,v)=>s-v,g.ml*n)!==g.rd-(g.ph==='out'||g.ph==='end'?0:1))return null;
 if(g.ph==='shake'||g.ph==='peek'){if(g.cl.length||zero)return null;const od=g.solo?[1,2,3,0]:Array.from({length:n},(_,i)=>(g.fi+1+i)%n),k=od.indexOf(g.at);if(g.solo&&g.at)return null;for(let i=0;i<n;i++){const need=i<k||(i===k&&g.ph==='peek');if(need!==(o.d[od[i]]!==null))return null}return o}
 if(o.d.some(d=>!d))return null;o.ph='bid';o.at=g.fi;for(const c of g.cl){if(!c||c.w!==o.at||!call(o,c.c,c.f))return null}if(g.ph==='bid')return o.at===g.at&&!zero?o:null;
 if(!o.cl.length||o.at!==g.op)return null;o.op=g.op;o.rl=realOf(o);o.ls=o.rl>=topC(o).c?o.op:topC(o).w;if(o.rl!==g.rl||o.ls!==g.ls||(g.ph==='end')!==(g.lv[g.ls]===0)||zero!==(g.ph==='end'?1:0))return null;o.ph=g.ph;return o}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.ml=o.ml===1?1:3;S.w=isInt(o.w,0,99999)?o.w:0;S.l=isInt(o.l,0,99999)?o.l:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，shake 摇，peek 偷看，bid 轮到真人喊，ai 电脑在想，said 刚喊完，open 开盅和数，fate 破了或撞过来，out 这一局的结果，over 整场的结果
let mode='boot',busy=false;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const A={ts:1,shake:0,shT:0,cam:'home',ct:.9,ten:0,k:0,peek:false,hold:0,tq:null,bq:null,fast:1,spin:0,puff:0,front:0,wt:0,win:0};
const BK=new Spr(.12,70,8),BH=new Spr(0,190,11);                 // 牛肚子多胀（会晃一晃才停）；牛跳一下
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const later=(t,f)=>seq().at(t,f);
const kOf=g=>{const p=topC(g);return p?clamp(.16+.90*p.c*(p.f===1?2:1)/(5*g.n)/.62,.16,1.08):.14};
const cupK=()=>csz(ST.length||4);
const frontOf=()=>A.front;
function turnTo(i,d=.55){const n=ST.length,t=i*TAU/n;A.front=i;let a=((t-V.rot)%TAU+TAU*1.5)%TAU-PI;if(A.tq)A.tq.kill();if(Math.abs(a)<.002){V.rot=t;return 0}const r0=V.rot;sfx.turn(d);A.tq=seq().tw(0,d,k=>{V.rot=r0+a*(EZ.io(k)+.018*Math.sin(k*PI)*ss(.55,.95,k))}).at(d+.001,()=>{V.rot=t});return d}
function fresh(){for(const q of RUN)q.kill();RUN.clear();PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{ts:1,ten:0,peek:false,hold:0,tq:null,bq:null,fast:1,puff:0,win:0,wt:0,fall:false});Object.assign(V,{ray:0,rad:0,ca:0,dg:0,fade:1,gild:0,dim:1,ck:0,ckr:0});V.wv[3]=0;Object.assign(BU,{on:true,eye:0,sz:0,x:0,y:0,z:0,ry:0,rx:0,rz:0,sx:1,sy:1,gl:0});FOIL.on=false;BH.set(0);SK.on=false;SK.id=null;SK.auto=0;SK.x.set(0);SK.z.set(0);SK.e=0;sfx.shake(0);sfx.tense(0)}
// 照存档把桌子摆好
function setup(g){seats(g.n);ST.forEach((s,i)=>{s.d=g.d[i]?layoutDice(g.d[i]):[];s.show=false});BK.set(kOf(g))}
function cutTo(f,a=.16,b=.42){busy=true;seq().tw(0,a,k=>{V.fade=1-k},EZ.in2).at(a+.01,()=>{f();CM.k=null;V.fade=0;seq().tw(0,b,k=>{V.fade=k},EZ.out2).at(.05,()=>{busy=false})})}
function start(n){S.n=n;S.g=newGame(n);save();cutTo(()=>{fresh();setup(S.g);enter()})}
// 走到存档写的那一步
function enter(){const g=S.g;awake(true);if(g.ph==='shake'){V.rot=g.at*TAU/g.n;A.front=g.at;setM('shake');if(g.solo)botShake()}else if(g.ph==='peek'){V.rot=g.at*TAU/g.n;A.front=g.at;setM('peek')}
 else if(g.ph==='bid'){const f=g.solo?0:g.at;V.rot=f*TAU/g.n;A.front=f;toBid(true)}else if(g.ph==='end'){ST.forEach(s=>{s.c.on=false});BK.set(1);A.win=2;setM('over')}else{ST.forEach(s=>{s.show=true;s.c.on=false});markDice(g);BU.on=g.rl>=topC(g).c;V.rot=g.ls*TAU/g.n;A.front=g.ls;setM('out')}}
// 电脑自己摇：三个盅一起动，前后脚砸下来
function botShake(){for(let i=1;i<ST.length;i++){const c=ST[i].c,p=R(0,9),d=R(.95,1.05)+i*.17;seq().tw(0,d,k=>{const e=ss(0,.15,k)*ss(1,.9,k);c.x=.13*e*Math.sin(k*d*25+p);c.z=.07*e*Math.cos(k*d*31+p)}).tw(d,.09,k=>{c.y=.16*k},EZ.out2).tw(d+.09,.06,k=>{c.y=.16*(1-k*k)}).at(d+.15,()=>{c.x=c.y=c.z=0;thud(i,.4)})}}
// —— 摇 ——
const SK={on:false,id:null,x:new Spr(0,420,30),z:new Spr(0,420,30),gx:0,gz:0,e:0,dist:0,auto:0,t:0,px:0,pz:0,vx:0,vz:0,hp:0};
function thud(i,v=1){const p=seatP(i),k=cupK();sfx.slam(v,p[0]/1.6);A.shake=Math.max(A.shake,.011*v);if(v>.7){haptic(30);wave([p[0],0,p[2]],.030,.5,.7)}for(let j=0;j<26*v;j++){const a=R(0,TAU),r=.38*k,s=R(.5,1.7)*v;emit({k:0,x:p[0]+Math.sin(a)*r,y:.012,z:p[2]+Math.cos(a)*r,vx:Math.sin(a)*s,vy:R(.1,.7)*v,vz:Math.cos(a)*s,g:1.6,dr:3,s:R(.004,.010),c:[1,.66,.24],a:.9,L:R(.35,.8)})}for(let j=0;j<7*v;j++){const a=R(0,TAU);emit({k:2,x:p[0]+Math.sin(a)*.4*k,y:.03,z:p[2]+Math.cos(a)*.4*k,vx:Math.sin(a)*.6,vy:.06,vz:Math.cos(a)*.6,dr:3,s:R(.05,.09),gr:.18,c:[.20,.15,.11],a:.35,L:R(.6,1)})}}
function grab(x,y,id){if(mode!=='shake'||busy||SK.on)return false;const p=onY(x,y,.30*cupK());SK.on=true;SK.id=id;SK.gx=p[0];SK.gz=p[2];SK.e=SK.dist=SK.t=SK.auto=0;SK.px=SK.pz=SK.vx=SK.vz=0;$('hud').classList.add('go');$('ask').className='';haptic(8);return true}
function drag(x,y){if(!SK.on||SK.auto>0)return;const p=onY(x,y,.30*cupK());let dx=p[0]-SK.gx,dz=p[2]-SK.gz;const l=Math.hypot(dx/.58,dz/.40);if(l>1){dx/=l;dz/=l}SK.x.to=dx;SK.z.to=dz}
function drop(){if(!SK.on||SK.auto>0)return;if(SK.dist<.9){SK.auto=.78;SK.t=0;return}slam()}
function autoShake(){if(mode!=='shake'||busy||SK.on)return;SK.on=true;SK.id=-9;SK.e=SK.dist=SK.t=0;SK.px=SK.pz=SK.vx=SK.vz=0;SK.auto=.85;$('hud').classList.add('go');$('ask').className=''}
function shakeStep(dt){if(!SK.on)return;const c=ST[S.g.at].c;SK.t+=dt;if(SK.auto>0){SK.auto-=dt;const e=ss(0,.12,SK.t)*ss(0,.10,SK.auto);SK.x.to=.34*e*Math.sin(SK.t*25);SK.z.to=.13*e*Math.cos(SK.t*33)}
 SK.x.step(dt);SK.z.step(dt);const vx=(SK.x.x-SK.px)/dt,vz=(SK.z.x-SK.pz)/dt,v=Math.hypot(vx,vz);SK.px=SK.x.x;SK.pz=SK.z.x;if(vx*SK.vx+vz*SK.vz<-.2&&V.t-SK.hp>.055){SK.hp=V.t;haptic(9)}const E=1-Math.exp(-dt*22);c.rz=mix(c.rz,clamp(-(vx-SK.vx)*.010,-.10,.10),E);c.rx=mix(c.rx,clamp((vz-SK.vz)*.010,-.10,.10),E);SK.vx=vx;SK.vz=vz;
 c.x=SK.x.x;c.z=SK.z.x;c.y=.012*Math.abs(Math.sin(SK.t*31))*clamp(v/3);SK.dist+=v*dt;SK.e=clamp(SK.e+v*dt*.10);c.g=mix(c.g,clamp(v/7)*.5+.2*SK.e,1-Math.exp(-dt*8));V.gild=mix(V.gild,clamp(v/8)*.10,1-Math.exp(-dt*6));sfx.shake(clamp(v/5.5));A.shake=Math.max(A.shake,clamp(v/9)*.0022);
 const p=seatP(S.g.at),k=cupK();if(v>1.2)for(let j=Math.floor(v*.5+Math.random());j>0;j--){const a=R(0,TAU);emit({k:Math.random()<.4?1:0,x:p[0]+c.x+Math.sin(a)*.38*k,y:.02,z:p[2]+c.z+Math.cos(a)*.38*k,vx:vx*.25+Math.sin(a)*R(.2,1),vy:R(.2,1.1),vz:vz*.25+Math.cos(a)*R(.2,1),g:2.4,dr:1.8,s:R(.004,.010),c:[1,.66,.22],L:R(.3,.7),w:R(-9,9)})}
 if(SK.auto<=0&&SK.id===-9||SK.auto<=0&&SK.t>.5&&SK.id===null)slam();if(SK.auto<0){SK.auto=0;slam()}}
function slam(){if(!SK.on)return;SK.on=false;SK.id=null;busy=true;sfx.shake(0);const g=S.g,i=g.at,c=ST[i].c,x0=c.x,z0=c.z,rx=c.rx,rz=c.rz,h=.15+.16*SK.e,hd=(SSnd0('slam'));seq().tw(0,.11,k=>{c.x=x0*(1-k);c.z=z0*(1-k);c.y=h*EZ.out2(k);c.rx=rx*(1-k);c.rz=rz*(1-k)}).tw(.11,.07,k=>{c.y=h*(1-k*k)})
 .at(.18,()=>{c.x=c.y=c.z=c.rx=c.rz=0;roll(g);ST[i].d=layoutDice(g.d[i]);save();SK.x.set(0);SK.z.set(0);thud(i,1);seq().tw(0,.5,k=>{c.g=.9*(1-k);V.gild=.16*(1-k)}).tw(0,.16,k=>{c.y=.012*Math.sin(k*PI)});busy=false;later(.16,()=>{if(mode==='shake')setM('peek')})})}
const SSnd0=n=>typeof SSnd!=='undefined'&&SSnd.HIT&&SSnd.HIT[n]||0;
// —— 偷看 ——
function peek(on){const g=S.g;if(on){if(busy||A.peek||!g||!g.d[g.solo?0:g.at]||(mode!=='peek'&&mode!=='bid'))return false;A.peek=true;A.hold=0;A.pw=g.solo?0:g.at;ST[A.pw].show=true;sfx.lift();haptic(8);ui.mine(A.pw);B.dataset.p=1;return true}
 if(!A.peek)return;A.peek=false;delete B.dataset.p;ui.mine(-1);A.shut=true;if(mode==='peek'&&g.sn[A.pw])setM('peek')}
const TL=new Spr(0,150,21);
function peekStep(dt){if(A.pw==null)return;const s=ST[A.pw];if(!s){A.pw=null;return}TL.to=A.peek?1.10:0;TL.k=A.peek?150:260;TL.c=A.peek?21:29;TL.step(dt);if(TL.x<0){TL.x=0;TL.v=0}s.c.tilt=TL.x;if(A.peek){A.hold+=dt;if(TL.x>.75&&A.hold>.35&&!S.g.sn[A.pw]){S.g.sn[A.pw]=1;save()}}else if(TL.x<.012){TL.set(0);s.c.tilt=0;s.show=false;A.pw=null;if(A.shut){A.shut=false;sfx.shut();haptic(12)}}}
function shutNow(){if(A.pw!=null&&ST[A.pw]){ST[A.pw].show=false;ST[A.pw].c.tilt=0}A.peek=false;A.pw=null;A.shut=false;TL.set(0);delete B.dataset.p;ui.mine(-1)}
function seenGo(){const g=S.g;if(busy||mode!=='peek'||!g.sn[g.at])return;shutNow();passOn(g);save();if(g.ph==='shake'){turnTo(g.at,.6);setM('shake')}else toBid()}
// —— 喊 ——
function toBid(now){const g=S.g,bot=g.solo&&g.at>0;if(!g.solo){const d=now?0:turnTo(g.at,.55);setM('bid');busy=true;later(now?.05:Math.min(d,.42),()=>{busy=false})}else if(bot){setM('ai');botThink()}else setM('bid')}
function botThink(){const g=S.g,i=g.at,r=think(g.d[i],g.n,g.cl,i,CHR[i-1]),t=.9+fair(900)/1000;later(.35,()=>sfx.ai(seatP(i)[0]/1.6));later(t,()=>{if(S.g!==g||g.at!==i||mode!=='ai')return;r.open?doOpen():doCall(r.c,r.f)})}
function doCall(c,f){const g=S.g,w=g.at;if(busy&&mode==='bid')return;if(!call(g,c,f))return;save();if(A.pw!=null)shutNow();setM('said');const k=kOf(g),x=clamp(k);sfx.bid(x);haptic(20);const p=seatP(w);
 // 一口气吹进去：从喊的人那边飞进牛肚子
 for(let j=0;j<34;j++){const u=R(0,1);emit({k:j%3?0:1,x:p[0]*.8+R(-.1,.1),y:.55+R(-.1,.15),z:p[2]*.8+R(-.1,.1),vx:-p[0]*R(1.4,2.6)+R(-.3,.3),vy:R(.1,.9),vz:-p[2]*R(1.4,2.6)+R(-.3,.3),dr:2.2,s:R(.005,.012),c:[1,.72,.30],l:-u*.22,L:R(.35,.6),w:R(-8,8)})}
 later(.20,()=>{BK.to=k;BK.v+=1.9;BH.v+=1.5+1.4*x;A.shake=Math.max(A.shake,.004+.006*x)});seq().tw(.20,.6,q=>{BU.gl=.5*(1-q)*x});later(.78,()=>{if(S.g===g&&mode==='said')toBid()})}
// —— 开 ——
function markDice(g){const c=topC(g),wl=wildOf(g);ST.forEach((s,i)=>s.d.forEach(d=>{const h=hit(d.v,c.f,wl);d.g=h?.5:0;d.dk=h?0:.75}))}
function doOpen(){const g=S.g;if(busy&&mode==='bid')return;if(!openUp(g))return;save();if(A.pw!=null)shutNow();setM('open');busy=true;const c=topC(g),wl=wildOf(g),n=g.n;sfx.open();haptic([40,30,60]);ui.kai(true);
 seq().at(.08,()=>{A.shake=.020;wave([0,.3,0],.045,.6,1.2);A.cam='open';ST.forEach((s,i)=>{const p=seatP(i),a=seatA(i),q=s.c,o=R(2.5,3.3),l=R(-.7,.7);q.fly=true;q.x=p[0];q.y=0;q.z=p[2];q.rx=q.rz=0;q.ry=a;q.v=[Math.sin(a)*o+Math.cos(a)*l,R(4.6,5.6),Math.cos(a)*o-Math.sin(a)*l];q.w=[R(5,11)*(Math.random()<.5?-1:1),R(-6,6),R(-9,9)];s.show=true;for(const d of s.d)d.hv=R(.4,.9);for(let j=0;j<12;j++){const b=R(0,TAU);emit({k:j%2,x:p[0]+Math.sin(b)*.3,y:.05,z:p[2]+Math.cos(b)*.3,vx:Math.sin(b)*R(.3,1.2),vy:R(.8,2.6),vz:Math.cos(b)*R(.3,1.2),g:3,dr:1.5,s:R(.005,.012),c:[1,.66,.22],L:R(.5,1),w:R(-9,9)})}})});
 // 数：每一颗的停顿都一样长，不会先露馅
 let t=.92,m=0,done=false;const od=Array.from({length:n},(_,i)=>(g.op+i)%n);later(.62,()=>{ui.kai(false);ui.count(0,c);A.cam='count'});
 for(let j=0;j<n&&!done;j++){const i=od[j],L=[];later(t,()=>{turnTo(i,.36);ui.seat(i)});t+=.40;ST[i].d.forEach((d,k)=>{if(hit(d.v,c.f,wl))L.push(k)});const mis=ST[i].d.filter((d,k)=>!L.includes(k));later(t-.02,()=>seq().tw(0,.2,q=>{for(const d of mis)d.dk=.75*q}));
  if(!L.length){later(t,()=>sfx.none());t+=.17}for(const k of L){m++;const v=m,d=ST[i].d[k];later(t,()=>{d.hv=1.55;d.g=1;seq().tw(.05,.6,q=>{d.g=1-.5*q});sfx.count(v,c.c);haptic(12);ui.count(v,c);A.ten=clamp(v/c.c);A.shake=Math.max(A.shake,.0035)});t+=.17;if(m>=c.c){done=true;break}}t+=.13}
 later(t,()=>{sfx.tense(0);done?ram(g):burst(g)})}
// 牛皮破了
function burst(g){setM('fate');A.cam='fate';A.ct=.5;const q=seq(),k0=BK.x;turnTo(topC(g).w,.5);q.tw(0,.62,k=>{BK.set(mix(k0,1.30,EZ.out2(k)));A.shake=Math.max(A.shake,.004+.010*k);BU.rz=Math.sin(V.t*61)*.030*k;BU.ry=Math.sin(V.t*47)*.04*k;sfx.tense(1);A.ten=1}).at(.62,()=>{sfx.tense(0);sfx.hush();seq().tw(0,.22,k=>{V.dim=1-.62*k;V.amb=1-.5*k})})
 .at(.87-SSnd0('burst'),()=>sfx.burst()).at(.87,()=>{V.dim=1;V.amb=1;BU.on=false;boom([0,.62,.05]);ui.fate(0,g)}).at(3.05,()=>{busy=false;g.ph==='end'?toOver():setM('out')})}
function boom(p){foilGo(BK.x);A.shake=.052;haptic([90,40,140]);wave(p,.085,.75,1.5);V.rc=proj(p);seq().tw(0,.42,k=>{V.rad=.17*(1-k);V.ca=.010*(1-k)}).tw(0,.9,k=>{lamp(0,[p[0],p[1]+.2,p[2]+.2],[1,.70,.34],10*Math.pow(1-k,2.2),7,.3)}).tw(0,.7,k=>{V.ray=1.1*(1-k)});V.rayP=p;
 for(let j=0;j<240;j++){const a=R(0,TAU),e=Math.asin(R(-.35,1)),s=R(2.5,9),x=Math.cos(e)*Math.sin(a),y=Math.sin(e),z=Math.cos(e)*Math.cos(a);emit({k:1,x:p[0]+x*.35,y:p[1]+y*.3,z:p[2]+z*.45,vx:x*s,vy:y*s+1.2,vz:z*s,g:R(.5,1.1),dr:R(2.4,4),s:R(.008,.024),c:[1.25,.86,.36],L:R(1.6,3.6),w:R(-14,14),fo:.6})}
 for(let j=0;j<90;j++){const a=R(0,TAU),e=Math.asin(R(-.3,1)),s=R(5,13),x=Math.cos(e)*Math.sin(a),y=Math.sin(e),z=Math.cos(e)*Math.cos(a);emit({k:3,x:p[0],y:p[1],z:p[2],vx:x*s,vy:y*s,vz:z*s,dr:4,g:2,s:R(.006,.013),c:[3,1.7,.6],L:R(.25,.6),st:2})}
 for(let j=0;j<26;j++){const a=R(0,TAU),s=R(.6,2.6);emit({k:2,x:p[0],y:p[1]+R(-.2,.3),z:p[2],vx:Math.sin(a)*s,vy:R(-.1,.9),vz:Math.cos(a)*s,dr:2.4,s:R(.16,.30),gr:.55,gd:1.6,c:[.34,.27,.19],a:.55,L:R(.8,1.7),w:R(-1,1)})}
 for(const s of ST)for(const d of s.d)if(!d.gone)d.hv=R(.5,1.4)}
// 真的有：牛活过来，一头撞上屏幕
function ram(g){setM('fate');ui.enough(g);A.cam='bull';A.ct=.42;turnTo(g.op,.5);const q=seq(),D=.75;sfx.snort();q.tw(0,.35,k=>{BU.gl=k;BU.eye=k}).tw(.05,.5,()=>{for(const s of[-1,1])if(Math.random()<.8){const n=bullPt('nose',s);emit({k:2,x:n[0],y:n[1],z:n[2],vx:s*R(.5,.9),vy:R(-.25,.05),vz:R(1.2,2.1),dr:2.6,s:.022,gr:.30,gd:2.2,c:[.62,.58,.54],a:.42,L:R(.30,.6)})}})
 .tw(.10,.30,k=>{BU.rx=-.06*k;BU.y=.05*k},EZ.out2).at(.10,()=>{BK.to=1.05;BK.v+=1.2}).at(.38,()=>{sfx.moo();haptic([30,40,120])}).tw(.40,1.1,k=>{const e=Math.sin(k*PI);A.shake=Math.max(A.shake,.010*e);BU.rx=-.06-.13*e+.02*Math.sin(V.t*70)*e;BU.sx=1+.05*e;BU.sy=1+.03*e;V.rad=.03*e;V.rc=proj([0,1,.4])})
 .tw(1.42,.14,k=>{BU.rx=mix(-.06,.30,k);BU.z=-.35*k;BU.sy=1-.12*k;BU.sx=1+.08*k},EZ.out2).at(1.58,()=>{sfx.gallop(D);A.cam='ram';A.ct=.5}).tw(1.58,D,(e,k)=>{const h=Math.abs(Math.sin(Math.pow(k,1.25)*PI*3)),q=ramAt(),f=EZ.in2(k);BU.x=q[0]*f;BU.z=mix(-.35,q[2],f);BU.y=mix(0,q[1],EZ.in3(k))+.12*h*(1-k*.85);BU.rx=mix(.30-.15*h*(1-k),q[3],EZ.in3(k));BU.rz=.05*Math.sin(k*9.4)*(1-k);BU.sy=1-.06*(1-h)*(1-k);BU.sx=1+.04*(1-h)*(1-k);A.shake=Math.max(A.shake,.003+.011*k);V.rad=.10*k*k*(1-ss(.8,1,k));V.rc=[.5+V.sx/2,.5+V.sy/2]})
 .at(1.58+D-SSnd0('ram'),()=>sfx.ram()).at(1.58+D+.001,()=>hitGlass(g)).at(5.1,()=>{busy=false;g.ph==='end'?toOver():setM('out')})}
const faceMid=()=>{const m=BL.mk;if(!m)return[0,1.02,.52];const k=BU.k,a=V3.mix(m.eyeL[1],m.eyeL[0],k),b=V3.mix(m.noseL[1],m.noseL[0],k);return[0,(a[1]+b[1])/2-.02,(a[2]+b[2])/2]};
// 撞上的时候，整张牛脸刚好占满屏幕：脸的中心放在镜头正前方，脸正对着镜头
function ramAt(){const as=G.cw/G.ch,t=2*Math.tan(V.fov/2),f=V3.nz(V3.sub(V.tgt,V.eye)),a=.56-Math.asin(-f[1]),d=Math.max(.60/(.92*t*as),.78/(.80*t)),F=V3.add(V.eye,f,d),m=faceMid(),y=m[1]*BSC,z=m[2]*BSC,c=Math.cos(a),s=Math.sin(a);return[F[0],F[1]-(y*c-z*s),F[2]-(y*s+z*c),a]}
function hitGlass(g){A.shake=.066;haptic([160,30,80,30,60]);V.rad=0;const x=G.cw*(.5+V.sx/2),y=G.ch*(.5-V.sy/2)-Math.min(G.cw*.24,G.ch*.16);crack(x,y,1);V.ck=1;V.ckr=0;seq().tw(0,.12,k=>V.ckr=k*1.6);seq().tw(0,.3,k=>{V.ca=.014*(1-k)});const q=ramAt(),hold=()=>{BU.x=q[0];BU.y=q[1];BU.z=q[2]+.13*BSC;BU.rx=q[3]};
 // 脸压扁贴在玻璃上，抖两下，慢慢滑下去，再跳回桌子中间
 seq().tw(0,.07,k=>{hold();BU.sz=1-.42*k;BU.sx=1+.17*k;BU.sy=1+.05*k},EZ.out2).tw(.07,.86,k=>{hold();const w=Math.exp(-5*k)*Math.cos(k*19);BU.sz=.60-.03*w;BU.sx=1.155+.03*w;BU.sy=1.045+.02*w;BU.rz=.018*Math.sin(k*15)*(1-k);BU.y=q[1]-.16*EZ.in2(k)})
 .at(.12,()=>ui.fate(1,g)).tw(.95,.66,k=>{const e=EZ.io(k);BU.x=q[0]*(1-e);BU.z=mix(q[2]+.13*BSC,0,e);BU.y=mix(q[1]-.16,0,EZ.io(k))+.16*Math.sin(k*PI);BU.rx=mix(q[3],0,k)-.26*Math.sin(k*PI);BU.sz=mix(.62,1,Math.min(1,k*3));BU.sx=mix(1.14,1,Math.min(1,k*3));BU.sy=mix(1.04,1,Math.min(1,k*3));BU.rz=0}).at(1.62,()=>{BU.sz=0;BU.sx=BU.sy=1;BU.x=BU.y=BU.z=BU.rx=0;A.shake=Math.max(A.shake,.022);A.cam='fate';sfx.shut();seq().tw(0,.5,k=>{BU.sy=1-.16*Math.exp(-5*k)*Math.cos(k*20);BU.sx=1+.09*Math.exp(-5*k)*Math.cos(k*20)}).at(.51,()=>{BU.sx=BU.sy=1})}).tw(2.0,1.0,k=>{V.ck=1-k;BU.eye=1-k;BU.gl=.6*(1-k)})}
// —— 之后 ——
function next(){const g=S.g;if(busy||!g||g.ph!=='out')return;nextRound(g,g.ls);save();cutTo(()=>{fresh();setup(g);enter()})}
function toOver(){const g=S.g;cutTo(()=>{fresh();seats(g.n);ST.forEach(s=>s.c.on=false);V.rot=0;BK.set(1);A.win=1;A.wt=0;setM('over');sfx.win();BU.y=2.6;A.fall=true;const T0=Math.max(.40,SSnd0('win'));seq().tw(T0-.34,.34,k=>{BU.y=2.6*(1-k*k)}).at(T0,()=>{BU.y=0;A.shake=.045;haptic([60,40,30,40,80]);wave([0,.1,0],.06,.7,1.3);for(let j=0;j<60;j++){const a=R(0,TAU),v=R(1,3.4);emit({k:j%3?0:1,x:Math.sin(a)*.4,y:.03,z:Math.cos(a)*.4,vx:Math.sin(a)*v,vy:R(.3,2.2),vz:Math.cos(a)*v,g:2.6,dr:1.8,s:R(.006,.016),c:[1,.7,.28],L:R(.5,1.2),w:R(-9,9)})}seq().tw(0,.7,k=>{const w=Math.exp(-5*k)*Math.cos(k*22);BU.sy=1-.24*w;BU.sx=1+.13*w}).at(.71,()=>{BU.sx=BU.sy=1;A.fall=false});ui.win(1)});later(3.6,()=>{if(mode==='over'&&A.win===1)winPanel()})},.30,.35)}
function winPanel(){A.win=2;ui.win(2)}
// —— 每一格 ——
function physics(dt){for(const s of ST){const c=s.c;if(c.fly&&c.on){c.v[1]-=11*dt;c.x+=c.v[0]*dt;c.y+=c.v[1]*dt;c.z+=c.v[2]*dt;c.rx+=c.w[0]*dt;c.ry+=c.w[1]*dt;c.rz+=c.w[2]*dt;if(c.y<-2.5)c.on=false}for(const d of s.d)if(d.hv||d.hop>0){d.hv-=9.5*dt;d.hop+=d.hv*dt;if(d.hop<=0){d.hop=0;d.hv=d.hv<-.7?-d.hv*.32:0}}}
 BK.step(dt);BH.step(dt);const br=mode==='home'?.10*Math.sin(V.t*1.15):.012*Math.sin(V.t*2.1);BU.k=clamp(BK.x+br*(mode==='home'?1:clamp(1.1-BK.x)),0,1.32);if(A.fall){}else if(mode!=='fate'){BU.y=Math.max(0,BH.x*.10);BU.rz=.020*Math.sin(V.t*1.3)+.05*BH.x*Math.sin(V.t*9);BU.ry=.10*Math.sin(V.t*.53);BU.rx=-.03*BH.x}BU.gl=Math.max(0,BU.gl-(mode==='fate'?0:dt*.8))}
function champStep(dt){if(!A.win)return;A.wt+=dt;V.ray=.30+.06*Math.sin(V.t*1.7);V.rayP=[0,.95,-.6];V.gild=.10+.05*Math.sin(V.t*2);BU.gl=.12;if(A.wt<7&&PT.length<700)for(let j=0;j<3;j++)emit({k:1,x:R(-1.7,1.7),y:R(2.4,3.4),z:R(-1.5,1.9),vx:R(-.2,.2),vy:R(-.6,-.1),vz:R(-.2,.2),g:.55,dr:.9,s:R(.010,.024),c:[1.2,.84,.34],L:R(2.5,4.5),w:R(-8,8)});}
// ===== 界面、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const die=(f,c)=>{const i=el('i','die'+(c?' '+c:''));i.dataset.f=f;i.setAttribute('role','img');i.setAttribute('aria-label',f+' 点');return i};
// 名字长就把字缩小，不要被截掉
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['who',20],['ftN',22],['wnN',22]])fit($(i),m);fit(document.querySelector('.pbar b'),15)};
const HIDE='http://www.w3.org/2000/svg';
const skin=on=>{const s=document.createElementNS(HIDE,'svg');s.setAttribute('viewBox','0 0 32 28');s.setAttribute('class','sk'+(on?'':' no'));const u=document.createElementNS(HIDE,'use');u.setAttribute('href',on?'#ox':'#oxb');s.append(u);return s};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(el('h2',null,t));if(s){const p=el('p');p.append(...(Array.isArray(s)?s:[s]));h.append(p)}return h};
const acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
const callEl=c=>[c.c+' 个 ',die(c.f,'s')];
const sortD=d=>d.slice().sort((a,b)=>rk(a)-rk(b));
const winT=g=>{const w=champs(g);return w.length>3?CJK[w.length-1]+'个人一起赢':w.map(nameOf).join('、')};
let showNm=false,uiKey='';const Q={f:2,c:1};
const ui={
 hud(){const g=S.g,t=$('tag'),w=$('who'),s=$('say'),u=$('sub'),c=g&&topC(g);t.replaceChildren();w.textContent='';s.replaceChildren();u.textContent='';$('hud').classList.remove('go');if(!g)return;const rd='第 '+g.rd+' 局';
  if(mode==='shake'){t.append(rd);w.textContent=g.solo?'你来摇':nameOf(g.at)+' 来摇';u.textContent='按住骰盅拖来拖去，放手就落桌'}
  else if(mode==='peek'){const i=g.solo?0:g.at;t.append(rd);w.textContent=g.solo?'偷看一下':nameOf(i)+' 偷看';u.textContent=g.sn[i]?(g.solo||g.at===g.fi?'':'手机递给下一个人'):g.solo?'每人五颗，只看得到自己的':'只给自己看，别让旁边的人看到'}
  else if(['bid','ai','said'].includes(mode)){if(c){t.append(nameOf(c.w)+' 喊');s.append(el('b',null,c.c),el('span',null,'个'),die(c.f));if(mode==='said')s.className='in';else s.className='';u.textContent=wildOf(g)?'1 可以当任何点数':'这一局 1 只算 1'}else{t.append(rd);w.textContent=nameOf(g.at)+' 先喊';u.textContent='最少喊 '+g.n+' 个。1 可以当任何点数'}}
  else if(mode==='open'||mode==='fate'){t.append(nameOf(c.w)+' 喊 ',...callEl(c))}fits()},
 mine(i){const m=$('mine');if(!m)return;m.replaceChildren();const g=S.g;if(i<0||!g||!g.d[i])return;for(const f of sortD(g.d[i]))m.append(die(f))},
 kai(on){$('kai').className=on?'on':''},
 count(v,c){const e=$('cnt'),f=!e.className;e.className='on';$('cnN').textContent=v;$('cnT').textContent='要 '+c.c+' 个';$('cnB').style.transform='scaleX('+clamp(v/c.c).toFixed(3)+')';if(f)measure();const n=$('cnN');n.classList.remove('hit');if(v){void n.offsetWidth;n.classList.add('hit')}},
 seat(i){$('cnS').textContent='数 '+nameOf(i)},
 enough(g){$('cnt').className='on ok';$('cnS').textContent='够了'},
 fate(ok,g){const f=$('fate'),c=topC(g);$('cnt').className='';$('hud').classList.add('hid');f.className='on '+(ok?'ok':'no');$('ftI').src=ok?'./zhen.webp':'./po.webp';$('ftI').alt=ok?'真的有':'牛皮破了';$('ftN').textContent=nameOf(g.ls)+(ok?' 不信，输了':' 吹过头了');$('ftT').replaceChildren('喊 ',...callEl(c),ok?'，真的有 '+g.rl+' 个':'，只有 '+g.rl+' 个');fits()},
 win(k){const w=$('win');if(k===1){$('wnN').textContent=winT(S.g);w.className='on'}else{w.className='';B.dataset.w=1;VIEWgo()}fits()}};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=n===1?'你':CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
// 每个人还剩几张牛皮
function lives(g,hi,w=[],brk){const d=el('div','lvs');g.lv.forEach((v,i)=>{const r=el('p',i===hi?'hi':w.includes(i)?'wn':'');r.append(el('b',null,nameOf(i)));const s=el('span');s.setAttribute('aria-label','还有 '+v+' 张');for(let k=0;k<g.ml;k++){const e=skin(k<v);if(i===hi&&k===v&&brk){e.classList.remove('no');e.firstChild.setAttribute('href','#ox');later(.42,()=>{if(!e.isConnected)return;e.classList.add('no','pop');e.firstChild.setAttribute('href','#oxb');sfx.lose();haptic(25)})}s.append(e)}r.append(s);d.append(r)});return d}
function hist(g){const d=el('div','hst');for(const c of g.cl.slice(-5,-1).reverse()){const r=el('p');r.append(el('b',null,nameOf(c.w)),...callEl(c));d.append(r)}return d}
const mineRow=i=>{const m=el('div','mine');for(const f of sortD(S.g.d[i]))m.append(die(f));m.setAttribute('aria-label','你的骰子');return m};
const pkBtn=(c,t)=>{const b=el('button',c);b.type='button';b.id='pk';b.append(el('span',null,t));b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();audioOn();if(peek(true)){PKid=e.pointerId;b.classList.add('dn')}});b.addEventListener('keydown',e=>{if((e.code==='Space'||e.code==='Enter')&&!e.repeat){e.preventDefault();audioOn();peek(true)}});b.addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter')peek(false)});b.addEventListener('contextmenu',e=>e.preventDefault());return b};
let PKid=null;
const VIEW={
 home(p){const g=S.g,t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ml=el('div','two');ml.setAttribute('role','group');ml.setAttribute('aria-label','玩多久');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));[...ml.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.ml===(i?1:3)));tg.textContent=showNm?'收起名字':S.n===1?'改名字':'照座位写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'跟三个电脑吹':CJK[S.n-1].replace('二','两')+'个人开始';measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));ml.append(btn('谁先破三张','',()=>{S.ml=3;save();sfx.ui();re()}),btn('一局定输赢','',()=>{S.ml=1;save();sfx.ui();re()}));
  p.append(el('p','lead','每人摇一盅，只有自己偷看。轮流喊全场有几个几，越喊越大。不信就开。'));const row=el('div','set');row.append(el('span','sl','几个人'),sg);p.append(row,ml,tg,nm);if(g&&g.ph!=='end')p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();cutTo(()=>{fresh();setup(g);enter()})}),acts(st));else p.append(st);if(g&&g.ph!=='end')st.className='';re()},
 shake(p){p.append(btn('帮我摇','lnk',()=>autoShake()))},
 peek(p){const g=S.g,i=g.solo?0:g.at,ok=g.sn[i];p.append(el('div','mine'));p.lastChild.id='mine';p.append(pkBtn('eye'+(ok?' sm':''),ok?'再看一次':'按住偷看'));if(ok)p.append(btn(g.solo?'看好了':g.at===g.fi?'看好了，我先喊':'看好了，传给 '+nameOf((g.at+1)%g.n),'pri',()=>{sfx.ui();seenGo()}))},
 bid(p){const g=S.g,i=g.at,c=topC(g),bar=el('div','pbar');bar.append(el('b',null,g.solo?'轮到你':'轮到 '+nameOf(i)));if(g.solo)bar.append(mineRow(0));else bar.append(pkBtn('pks','按住偷看'));p.append(bar);
  if(!g.solo){const m=el('div','mine flo');m.id='mine';p.append(m)}
  const can=FACES.some(f=>minC(g,f)),op=btn('不信，开！','opn',()=>{if(busy)return;doOpen()});if(!can){p.append(el('p','full','喊到顶了，一定要开'),op);op.className='opn solo';return}
  const fr=el('div','fcs');fr.setAttribute('role','group');fr.setAttribute('aria-label','点数');const cr=el('div','stp'),mi=btn('','',()=>{if(Q.c>minC(g,Q.f)){Q.c--;sfx.step();re()}else sfx.no()}),pl=btn('','',()=>{if(Q.c<5*g.n){Q.c++;sfx.step();re()}else sfx.no()}),n=el('p'),go=btn('','pri',()=>{if(busy)return;doCall(Q.c,Q.f)});mi.textContent='−';pl.textContent='＋';mi.setAttribute('aria-label','少一个');pl.setAttribute('aria-label','多一个');
  if(c){Q.f=minC(g,c.f)?c.f:FACES.find(f=>minC(g,f));Q.c=minC(g,Q.f)}else{Q.f=2;Q.c=minC(g,2)}
  const re=()=>{[...fr.children].forEach((b,k)=>b.setAttribute('aria-pressed',FACES[k]===Q.f));const m=minC(g,Q.f);mi.disabled=Q.c<=m;pl.disabled=Q.c>=5*g.n;n.replaceChildren(el('b',null,Q.c),el('span',null,'个'));go.replaceChildren('喊 '+Q.c+' 个 ',die(Q.f,'s'));go.setAttribute('aria-label','喊 '+Q.c+' 个 '+Q.f)};
  for(const f of FACES){const b=btn('','',()=>{if(Q.f===f){if(Q.c<5*g.n)Q.c++}else{const m=minC(g,f);Q.f=f;Q.c=m}sfx.pick();re()});b.append(die(f));b.disabled=!minC(g,f);b.setAttribute('aria-label',f+' 点');fr.append(b)}
  cr.append(mi,n,pl);p.append(fr,cr);const a=el('div','go2');if(c)a.append(op);a.append(go);p.append(a);re()},
 ai(p){const g=S.g,bar=el('div','pbar');bar.append(el('b','wait',nameOf(g.at)+' 在想'),mineRow(0));p.append(bar,hist(g))},
 said(p){const g=S.g,bar=el('div','pbar');bar.append(el('b',null,g.solo?(g.at?'下一个 '+nameOf(g.at):'轮到你'):'传给 '+nameOf(g.at)));if(g.solo)bar.append(mineRow(0));p.append(bar,hist(g))},
 out(p){const g=S.g,c=topC(g),ok=g.rl>=c.c;p.append(head(nameOf(g.ls)+' 破一张牛皮',['喊 ',...callEl(c),ok?'，真的有 '+g.rl+' 个，不信的输':'，只有 '+g.rl+' 个，喊的输'],'bad'),lives(g,g.ls,[],1),btn('下一局','pri',()=>{sfx.swish();next()}),acts(btn('结束','',()=>{sfx.ui();goHome(true)})))},
 over(p){if(A.win!==2)return;const g=S.g,c=topC(g),w=champs(g);p.append(head(winT(g)+(w.length>3?'':' 赢了'),[nameOf(g.ls)+(g.ml===1?' 的牛皮破了':' 三张牛皮全破了')]));p.append(lives(g,-1,w));if(g.solo)p.append(el('p','rec','你赢了 '+S.w+' 场，输了 '+S.l+' 场'));p.append(btn('再来一场','pri',()=>{if(busy)return;sfx.swish();start(g.solo?1:g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function VIEWgo(){const p=$('panel');p.replaceChildren();VIEW[mode]&&VIEW[mode](p);p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()}
function goHome(end){if(busy)return;if(mode==='over')sfx.swish();if(end){S.g=null;save()}awake(false);cutTo(()=>{const n=S.g?S.g.n:S.n===1?4:S.n;fresh();seats(n);BK.set(.72);V.rot=PI/n;setM('home')})}
function setM(m){mode=m;B.dataset.m=m;delete B.dataset.w;if(m!=='home'){delete B.dataset.n;showNm=false}const p=$('panel'),g=S.g;p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);const k=m+(g?g.at+g.ph:'');if(k!==uiKey&&VIEW[m]&&m!=='said'&&m!=='ai'){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=k;$('hud').classList.remove('hid');if(m!=='fate')$('fate').className='';if(m!=='open'&&m!=='fate')$('cnt').className='';if(m!=='over')$('win').className='';if(m!=='open')ui.kai(false);
 $('ask').className=m==='shake'?'on':'';const CAMS={home:['home',1.2],shake:['shake',.7],peek:['shake',.6],bid:['bid',.7],ai:['bid',.7],said:['bid',.6],out:['out',.9],over:['over',1]};if(CAMS[m]){A.cam=CAMS[m][0];A.ct=CAMS[m][1]}else if(m==='open')A.ct=.45;ui.hud();tags();measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1800)}
// —— 桌上的名牌：跟着盅走 ——
function tags(){const b=$('tags'),g=S.g,on=g&&['shake','bid','ai','said'].includes(mode);b.replaceChildren();if(!on)return;g.lv.forEach((v,i)=>{const s=el('span',i===g.at?'on':'',nameOf(i));b.append(s)})}
function tagStep(){const b=$('tags');if(!b.children.length)return;const k=cupK(),L=b.children;for(let i=0;i<L.length;i++){const p=seatP(i),e=L[i],u=ss(-.25,-.75,p[2]),q=scr2([p[0],0,p[2]+CR*k*1.16]),r=scr2([p[0],CH*k*1.02,p[2]-CR*k*.62]);if(e._w==null){e._w=e.offsetWidth;e._h=e.offsetHeight}const x=clamp(mix(q[0],r[0],u),e._w/2+4,G.cw-e._w/2-4),y=mix(q[1]+2,r[1]-e._h-3,u);e.style.transform='translate('+(x-e._w/2).toFixed(1)+'px,'+y.toFixed(1)+'px)'}}
// —— 镜头 ——
const BX=[0,0,1,1];
function measure(){const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0,hu=$('hud').getBoundingClientRect();BX[0]=0;BX[2]=w;BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):mode==='open'&&$('cnt').className?$('cnt').getBoundingClientRect().bottom-46:hu.height?hu.bottom-30:56;BX[3]=h-12;if(has&&mode!=='shake'){if(wide())BX[2]=Math.max(240,p.left+30);else BX[3]=p.top+(mode==='home'?34:h<641?4:16)}if(mode==='shake')BX[3]=h-64;if(wide()&&mode!=='home')BX[2]=Math.min(BX[2],w);if(mode==='open'&&wide()){BX[0]=w*.32;BX[1]=12}if(BX[3]-BX[1]<120)BX[1]=Math.max(50,BX[3]-120)}
const ringP=(r,y1,o=[])=>{for(let k=0;k<10;k++){const a=k/10*TAU;o.push([Math.sin(a)*r,0,Math.cos(a)*r],[Math.sin(a)*r,y1,Math.cos(a)*r])}return o};
const RP=ringP(1.60,.55).concat([[-.5,1.38,.2],[.5,1.38,.2],[0,0,1.86]]);
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
function shotOf(n){const k=cupK(),w=wide(),q=calm.matches?0:1,b=[BX[0]+8,BX[1],BX[2]-8,BX[3]],h=G.ch,t=V.t;
 if(n==='home')return{el:.44+.03*Math.sin(t*.23)*q,az:.16*Math.sin(t*.19)*q,tgt:[0,.55,0],fov:.66,pts:[[-1.24,0,.9],[1.24,0,.9],[0,0,1.35],[-.52,1.40,.2],[.52,1.40,.2]],box:b};
 if(n==='shake')return{el:1.0,tgt:[0,.2,1.25],fov:.70,pts:[[-.78*k,0,1.25],[.78*k,0,1.25],[0,0,1.25+.60*k],[0,.62*k,1.25-.55*k]],box:w?b:[b[0],b[1]+(b[3]-b[1])*.13,b[2],b[1]+(b[3]-b[1])*.90]};
 if(n==='bid')return{el:.80,az:.03*Math.sin(t*.27)*q,tgt:[0,.15,0],fov:.80,pts:RP,box:[b[0],b[1]+22,b[2],b[3]]};
 if(n==='open')return{el:.92,tgt:[0,.2,0],fov:.86,pts:RP,box:b};
 if(n==='count')return{el:.86,tgt:[0,.2,.9],fov:.72,pts:[[-.60*k,0,1.25],[.60*k,0,1.25],[0,0,1.25+.46*k],[-.54,1.40,.22],[.54,1.40,.22]],box:b};
 if(n==='fate')return{el:.55,az:.06*Math.sin(t*.5)*q,tgt:[0,.55,0],fov:.74,pts:[[-1.02,0,.2],[1.02,0,.2],[0,0,1.2],[0,1.55,0]],box:[b[0],h*(w?.10:.36),b[2],h*(w?.98:.90)]};
 if(n==='bull')return{el:.50,tgt:[0,.72,.2],fov:.62,pts:[[-.62,.1,.3],[.62,.1,.3],[0,1.42,.2],[0,.1,.6]],box:[b[0],h*(w?.16:.30),b[2],h*(w?.94:.80)]};
 if(n==='ram')return{el:.34,tgt:[0,.70,.3],fov:.80,pts:[[-1.0,0,.3],[1.0,0,.3],[0,1.4,.2]],box:[b[0],h*(w?.14:.30),b[2],h*(w?.92:.78)]};
 if(n==='out')return{el:.80,az:.05*Math.sin(t*.3)*q,tgt:[0,.2,.4],fov:.76,pts:[[-1.05,0,.8],[1.05,0,.8],[0,0,1.72],[0,1.1,-.3]],box:b};
 return{el:.40,az:.20*Math.sin(t*.22)*q,tgt:[0,.55,0],fov:.66,pts:[[-.98,0,.6],[.98,0,.6],[-.56,1.48,.22],[.56,1.48,.22],[0,0,1.0]],box:A.win===1?[b[0],h*(w?.40:.44),b[2],h*(w?1:.86)]:b}}
function peekShot(){const k=cupK();return{el:1.06,tgt:[0,.1,1.25],fov:.70,pts:[[-.42*k,0,1.25],[.42*k,0,1.25],[0,0,1.25+.40*k],[0,.52*k,1.25-.50*k]],box:[BX[0]+14,BX[1],BX[2]-14,Math.min(BX[3]-(mode==='bid'&&!wide()?56:0),BX[1]+470)]}}
function camera(dt){const pk=A.peek||TL.x>.35&&A.pw!=null;camTo(fitCam(pk?peekShot():shotOf(A.cam)),pk?.42:A.ct,dt);A.shake*=Math.exp(-dt*6);A.shT+=dt*27;const as=G.cw/G.ch,am=A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*A.shake*.4;V.vig=mix(V.vig,.52+.10*A.ten,1-Math.exp(-dt*4))}
let last=0,diT=0;
function dustIdle(dt){diT-=dt;if(diT>0||PT.length>240)return;diT=.16;emit({x:R(-1.6,1.6),y:R(.1,1.9),z:R(-1.4,1.8),vx:R(-.03,.03),vy:R(-.02,.05),vz:R(-.03,.03),k:0,s:R(.0022,.0048),c:[.95,.60,.26],a:.55,L:R(4,7),dr:.1,fi:1.5,fo:2})}
function homeStep(dt){if(mode!=='home')return;V.rot+=dt*.10;BK.to=.80}
function step(dt){V.t+=dt;const d=dt*A.ts;for(const q of RUN){q.step(mode==='open'?dt*A.fast:d);if(q.done)RUN.delete(q)}shakeStep(dt);peekStep(dt);if(mode==='open'&&A.ten>0)sfx.tense(A.ten*.9);homeStep(dt);physics(d);champStep(dt);foilStep(d);stepP(d);dustIdle(dt);for(const l of LA)if(l.d0){}camera(dt);tagStep();askStep()}
function askStep(){const a=$('ask');if(a.className!=='on')return;const p=seatP(S.g.at),q=scr2([p[0],.34*cupK(),p[2]]);a.style.transform='translate('+q[0].toFixed(1)+'px,'+q[1].toFixed(1)+'px)'}
// 细的金牛到了，等到这几个不赶时间的画面才换上
const CALM=['home','bid','peek','shake'];
function frame(t){const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();pace(raw)}requestAnimationFrame(frame)}
// —— 手指 ——
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;if(mode==='over'&&A.win===1&&A.wt>2){winPanel();return}if(mode==='open'){A.fast=2.2;return}if(mode!=='shake')return;e.preventDefault();if(grab(e.clientX,e.clientY,e.pointerId))try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(SK.on&&e.pointerId===SK.id){const L=e.getCoalescedEvents?e.getCoalescedEvents():null,q=L&&L.length?L[L.length-1]:e;drag(q.clientX,q.clientY)}});
const upE=e=>{if(SK.on&&e.pointerId===SK.id)drop();if(PKid!=null&&e.pointerId===PKid){PKid=null;const b=$('pk');b&&b.classList.remove('dn');peek(false)}};addEventListener('pointerup',upE);addEventListener('pointercancel',upE);
for(const k of['touchstart','touchmove','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.target.closest&&e.target.closest('#pk'))&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function setSnd(on){S.snd=on?1:0;save();const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关');audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();sfx.ui();goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.target.closest&&e.target.closest('input,button,a'))return;if(e.repeat||(e.code!=='Space'&&e.code!=='Enter'))return;audioOn();if(mode==='shake'){e.preventDefault();autoShake()}else if(mode==='peek'){e.preventDefault();peek(true)}else if(mode==='over'&&A.win===1&&A.wt>2)winPanel()});
addEventListener('keyup',e=>{if((e.code==='Space'||e.code==='Enter')&&A.peek&&PKid==null)peek(false)});
addEventListener('resize',()=>{measure();for(const e of $('tags').children)e._w=null;fits()});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){if(SK.on&&SK.id!=null&&SK.auto<=0)drop();if(A.peek){PKid=null;peek(false)}save()}});
// 开机先把每一种东西都画一次，第一次开盅的时候才不会卡
function warm(){seats(4);ST.forEach(s=>{s.d=layoutDice([1,2,3,5,6]);s.show=true;s.d[0].g=1;s.d[1].dk=1});V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.dg=.01;lamp(0,[0,1,0],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,y:1,z:.5,a:.01,l:.1,L:1,s:.05,c:[1,1,1]});crack(100,100,.4);V.ck=.01;V.ckr=.5;foilGo(1);FOIL.t=.1;camTo(fitCam(shotOf('bid')),0);draw();BU.on=false;draw();fresh()}
async function boot(){$('bSnd').setAttribute('aria-pressed',!!S.snd);$('bSnd').setAttribute('aria-label',S.snd?'声音：开':'声音：关');const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 picZ([]);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4;if(re){setup(g);enter()}else{const n=g?g.n:S.n===1?4:S.n;seats(n);BK.set(.72);V.rot=PI/n;setM('home')}CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
