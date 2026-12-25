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
// ===== 画面 1：底子（从「五秒三样」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具 =====
// 坐标：x 向右，y 向上，z 朝镜头；原点是金盾正中间、木圈的表面。1 个单位 = 25 厘米
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（半径写负的 = 只照亮，不留倒影）；uFc：月亮现在的颜色 × 多亮 ——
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
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。月圆的湖面：正面一座水榭，檐下的灯照着金盾；背后一轮满月（存在 A，会变红、变金），水里一条长长的月光
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec4 env0(vec3 d,float f){
 vec3 L=mix(vec3(.0125,.0085,.0060),vec3(.0072,.0074,.0084),smoothstep(-.50,.25,d.y));
 L+=vec3(1.,.74,.46)*.040*bx(d,-6.,10.,vec2(1.15,.75),.55+f);              // 正面一大片很淡的暖光
 L+=vec3(1.,.87,.64)*5.0*bx(d,-33.,40.,vec2(.27,.17),.045+f);              // 左上：水榭檐下最大的那盏灯
 L+=vec3(1.,.80,.52)*1.55*bx(d,-17.,9.,vec2(.050,.20),.05+f)+vec3(1.,.78,.50)*1.15*bx(d,12.,-6.,vec2(.028,.26),.04+f)+vec3(1.,.82,.56)*1.3*bx(d,2.,24.,vec2(.20,.035),.04+f);   // 正前面几条：平平的金面靠它们有亮有暗
 L+=vec3(1.,.94,.82)*3.0*bx(d,37.,25.,vec2(.030,.42),.025+f);              // 右前一条细的
 L+=vec3(1.,.86,.62)*2.4*bx(d,-4.,58.,vec2(.50,.042),.03+f)+vec3(1.,.88,.68)*2.8*bx(d,3.,77.,vec2(.80,.060),.035+f);   // 头顶
 L+=vec3(1.,.80,.52)*1.6*bx(d,-76.,14.,vec2(.05,.42),.05+f)+vec3(1.,.80,.52)*1.4*bx(d,74.,16.,vec2(.05,.42),.05+f);   // 左右两边
 L+=vec3(1.,.76,.44)*(1.5*bx(d,-14.,-38.,vec2(.34,.030),.03+f)+1.0*bx(d,20.,-50.,vec2(.24,.026),.03+f)+.9*bx(d,-4.,-66.,vec2(.36,.030),.04+f));   // 水面映上来的灯，一条一条
 // 满月和水里的月光
 float h=0.;{vec3 c=vec3(0.,.035,-.9994);float a=acos(clamp(dot(d,c),-1.,1.)),k=smoothstep(.40+f*.9,.36-f*.25,a);h+=k*2.3*min(1.,.36/(.36+f*.6))+.10*exp(-max(a-.36,0.)*2.6);}
 h+=1.1*bx(d,180.,-20.,vec2(.10,.30),.08+f)+.55*bx(d,180.,-52.,vec2(.16,.24),.12+f)+.30*bx(d,180.,34.,vec2(1.1,.10),.25+f);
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
// 刀身上刻的名字：一个人一直条，字从刀尖往柄排（刀尖朝上的时候字是正的）
const NMC=11,NMW=96,NMH=512,FNT='"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
function nameCv(L){const[c,k]=cv2(NMC*NMW,NMH);k.textAlign='center';k.textBaseline='middle';L.slice(0,NMC).forEach((t,i)=>{const cj=h=>/[\u2e80-\uffff]/.test(h),A=[...(t||'').trim()];if(!A.length)return;const cx=(i+.5)*NMW;
 if(A.some(cj)){const z=Math.min(NMW*.86,NMH*.94/A.length/1.06),h=z*1.06,y0=NMH/2-h*(A.length-1)/2;k.font='900 '+Math.floor(z)+'px '+FNT;k.lineWidth=z*.035;A.forEach((g,j)=>{k.strokeText(g,cx,y0+j*h);k.fillText(g,cx,y0+j*h)})}
 else{const s=A.join('');k.save();k.translate(cx,NMH/2);k.rotate(Math.PI/2);let z=NMW*.80;k.font='900 '+z+'px '+FNT;const w=k.measureText(s).width;if(w>NMH*.94)z*=NMH*.94/w;k.font='900 '+Math.floor(z)+'px '+FNT;k.lineWidth=z*.035;k.strokeText(s,0,0);k.fillText(s,0,0);k.restore()}});return c}

const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：飞刀是 [弯多少, 谁的颜色, 刻第几个名字, 烧多红] ——
const BI={knf:0,kA:1,kB:2,whl:3,tig:4,jaw:5,std:6};
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec4 l=vec4(aP,1.);int b=int(aC.z*255.+.5);float e=0.;if(b<3){e=max(l.y-.07,0.);l.z+=aG.x*e*e;}vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);vec3 n=octd(aN);if(b<3)n=normalize(vec3(n.x,n.y-n.z*aG.x*e*2.,n.z));r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=b;vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 旧黄金（架子是青铜） 1 钢（最凸的是牙，最凹的是断口） 2 黑檀木 3 嘴里的深红 4 虎眼 5 黑鲛皮 6 宝石、青玉 7 黑漆
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uTg,uAm,uTs,uMr;uniform vec4 uEy[2];uniform vec3 uPl[12],uTh;uniform sampler2D uTx;uniform float uFur;   // uFur 虎毛刻多深；uTg 虎：眼睛多亮、喉咙多亮、嘴张多开；uAm 落点的光：多亮、一半多宽（弧度）；uTs 刻字：中心 y、宽、高、多亮；uMr 倒影那一遍：水面多高
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
// 虎头的毛：顺着毛的方向（从脸的中心往外）刻很细的线；眼皮、鼻头、嘴唇旁边不刻。左右对称，所以没有接缝
float furL(float a,float r,float w){return .56*texture(uNz,vec2(a*23.+w,r*.95)).x+.44*texture(uNz,vec2(a*47.+w*2.,r*1.7+.3)).y;}
float furM(vec3 p){vec3 e=vec3(abs(p.x)-.128,p.y-.117,p.z-.236)*vec3(1.,1.3,.6);float m=smoothstep(.050,.085,length(e));m*=1.-smoothstep(.09,.06,length((p.xy-vec2(0.,.015))*vec2(1.,1.25)))*smoothstep(.42,.45,p.z);return m*smoothstep(0.,.05,abs(p.y+.105)+max(0.,.30-p.z));}
vec3 amb(vec3 N){return mix(vec3(.060,.034,.020),vec3(.058,.058,.062),N.y*.5+.5)*uAmb;}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 bool kn=vB<3;vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vM+.5);vec3 P=vL*(kn?2.3:1.25);
 if(m==0&&vB!=6){ // 旧黄金：凸的地方磨亮，凹的地方是黑垢；大片的面有锤痕
  float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3),f3=trs(P*1.7+.3,w3);
  float pat=clamp((1.-A)*1.10+cc*1.15+.42*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);if(kn)pat*=.55;
  vec3 fb=vec3(0.);if(vB==4||vB==5){float fm=furM(vL)*smoothstep(1.,.6,bq);if(fm>.01){vec2 q=vec2(abs(vL.x),vL.y-.035);float r=length(q)+1e-4,an=atan(q.x,q.y)/6.28318,wv=(texture(uNz,q*.8).w-.5)*.16,d=.000200/r;float h0=furL(an-d,r,wv),h1=furL(an+d,r,wv);vec2 t=vec2(q.y,-q.x)/r;t.x*=sign(vL.x);fb=vec3(t,0.)*(h0-h1)*1.7*uFur*fm;pat=clamp(pat+fm*(.50-.5*(h0+h1))*1.1*uFur,0.,1.);}}
  vec3 n=toW(normalize(B+f2*.045+f3*.020+f1*(kn?.012:.022)+fb)),F0=mix(vec3(1.,.612,.176),vec3(.062,.027,.0105),pat);
  gK=vec3(.030,.0085,.0016);c=gold(n,V,vW,vS,F0,mix(kn?.135:.150,.46,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);
  if(vB==4||vB==5)c=c*mix(1.12,.50,smoothstep(.255,.40,length(vL.xy*vec2(1.,.92))))+vec3(1.,.30,.05)*uTg.y*(1.-A)*.30*smoothstep(.40,.05,length(vL-uTh));
  if(kn)c+=vec3(1.,.24,.03)*vG.w*vG.w*1.4;}
 else if(m==0){ // 发黑的青铜：黑底，棱上磨亮，凹处一点铜绿
  float a=tw(vL*.47+.13,w3),b=tw(vL*1.55+.3,w3),g=tw(vL*6.1,w3);vec3 f1=tri(vL*1.7,w3)-.5,f2=trs(vL*.6,w3);
  float low=clamp(cc*1.8+1.9*(1.-A)*(1.-A)+1.6*(a-.47),0.,1.),vg=smoothstep(.24,.66,low+1.1*(b-.5)),hi=clamp(cx*1.1+.70*smoothstep(.50,.62,a)*A*A-.4*cc,0.,1.);vec3 n=toW(normalize(B+f1*.070+f2*.060)),F0=mix(vec3(.185,.140,.095),vec3(.85,.560,.250),hi)*(1.-.60*cc);
  gK=vec3(.016,.0085,.0050);gE=vec3(.75,.74,.80);c=gold(n,V,vW,vS,F0,.33+.26*(g-.5)-.12*cx,A,1.6);if(vg>.01){Sf s;s.alb=mix(vec3(.022,.110,.086),vec3(.060,.230,.180),smoothstep(.35,.70,b));s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=.66;s.ao=A;c=mix(c,lit(s,vW,vS,1.6),vg*.62);}}
 else if(m==1&&bq>.90){ // 牙：老象牙，根部黄
  float b=tw(vL*3.2,w3);Sf s;s.alb=mix(vec3(.50,.36,.20),vec3(.80,.73,.60),clamp(A*1.25-.15+.5*(b-.5),0.,1.));s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*vec3(4.,1.2,4.),w3)*.10));s.ro=.24;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==1){ // 钢：顺着刀身磨的细丝；刃口亮一条；刻着名字
  bool brk=bq<-.80&&vB>0;float st=texture(uNz,vec2(vL.x*5.2+.13,vL.y*.24)).x+.5*texture(uNz,vec2(vL.x*13.,vL.y*.55+.3)).y-.75,sm0=tw(vL*1.7+.2,w3),ax=abs(vL.x);vec3 Bn=normalize(B+vec3(st*.045,0.,0.)+trs(vL*1.3,w3)*.016);float ro=.125+.05*abs(st)+.09*smoothstep(.50,.72,sm0)-.04*cx;vec3 F0=mix(vec3(.62,.600,.565),vec3(.36,.34,.31),.5*smoothstep(.42,.62,sm0)+.6*cc);
  if(vG.y>10.5)F0=F0*vec3(1.55,1.02,.34);float tx=0.,ta=0.;if(!brk&&abs(B.z)>.55&&vG.z>=0.){bool fp=vG.z>50.;vec2 q=vec2(.5-vL.x/uTs.y*sign(B.z),(vL.y-uTs.x-(fp?.058:0.))/uTs.z+.5);if(fp)q=1.-q;if(all(greaterThan(q,vec2(.02,0.)))&&all(lessThan(q,vec2(.98,1.)))){vec4 t=texture(uTx,vec2((vG.z-(fp?100.:0.)+q.x)/11.,q.y));if(fp)t.rg=1.-t.rg;tx=smoothstep(.38,.62,t.b);ta=t.a;vec2 g=(t.rg-.5);Bn=normalize(Bn+vec3(-g.x*sign(B.z),g.y,0.)*1.5);}}
  if(brk){Bn=normalize(B+(tri(vL*6.,w3)-.5)*1.5);ro=.34;F0=vec3(.74,.71,.66);}
  F0*=1.-.62*smoothstep(.10,.45,ta)*(1.-tx);vec3 n=toW(Bn);gK=vec3(.012,.011,.010);gE=vec3(.95,.93,.90);c=gold(n,V,vW,vS,F0,ro,A,1.6);{vec3 R=reflect(-V,n);float bk=smoothstep(.35,-.60,R.z),ft=smoothstep(-.35,.85,R.z),g=.5+.5*sin(vL.y*5.4+R.x*7.+R.y*5.+1.+sm0*2.2);g=g*g*(3.-2.*g);c+=F0*A*(uFc*bk*(.10+.95*g)+vec3(1.,.86,.66)*uAmb*ft*(.030+.42*g*smoothstep(-.60,.60,R.y*.8-R.x*.7)))*(.93+.34*st);}
  if(tx>.01){gK=vec3(.05,.018,.003);gE=vec3(1.,.80,.46);c=mix(c,gold(n,V,vW,vS,vec3(1.,.640,.190),.20,1.,1.6)*1.5+vec3(.36,.180,.035)*(.25+uTs.w),tx);}
  c+=vec3(1.,.22,.03)*vG.w*vG.w*2.6*(.4+.6*smoothstep(.40,.62,tw(vL*3.1,w3)));}
 else if(m==2){ // 黑檀木：几块老木板拼的，一条一条的木纹，上了漆，磨得发亮
  float r=length(vL.xy);vec2 q=vL.xy;float pw=.335,ix=floor(q.x/pw+.5),fx=q.x-ix*pw,hh=fract(sin(ix*41.7+3.)*917.3);bool fc=B.z>.6;vec2 g0=vec2(q.x*2.6+hh*3.7,q.y*.17+hh*5.1);float w0=texture(uNz,g0*.35).w-.5;
  float g1=texture(uNz,vec2(q.x*3.1+w0*.42+hh*7.,q.y*.105+hh)).x,g2=texture(uNz,vec2(q.x*9.7+w0*.9+hh*3.,q.y*.23+.4)).y,g3=texture(uNz,vec2(q.x*31.+hh,q.y*.75)).z,gr=clamp(.46+1.9*(g1-.5)+1.25*(g2-.5)+.42*(g3-.5)+.16*(hh-.5),0.,1.),po=smoothstep(.60,.72,g3)*smoothstep(.45,.62,g1);
  float sm0=fc?smoothstep(pw*.5-.0095,pw*.5-.0030,abs(fx)):0.;if(!fc){gr=.4;po=0.;}
  Sf s;s.alb=mix(vec3(.0090,.0042,.0027),vec3(.118,.0500,.0215),gr*gr*(3.-2.*gr))*(1.-.62*po)*(1.-.93*sm0);s.F0=vec3(.045)*(1.-.8*sm0);s.em=vec3(0.);s.N=toW(normalize(B+(fc?vec3((g2-.5)*.17+(g3-.5)*.10-sign(fx)*sm0*.35,0.,0.):vec3(0.))+trs(vL*1.1,w3)*.026));s.ro=mix(.24,.40,gr)+.25*po;s.ao=A*(1.-.6*sm0);c=lit(s,vW,vS,2.1);
  if(uAm.x>.001&&fc){float aw=abs(atan(vW.x,-vW.y)),in0=smoothstep(.590,.612,r)*smoothstep(1.032,1.010,r),k=smoothstep(uAm.y+.030,uAm.y-.020,aw)*in0,e=smoothstep(.010,.003,abs(aw-uAm.y)*r)*in0;c+=uAm.x*(k*(s.alb*2.6+vec3(1.,.74,.40)*.030*(.6+.8*gr))+e*vec3(1.,.72,.32)*.34);}}
 else if(m==3){ // 嘴里：深红的珐琅，湿的
  float b=tw(vL*3.1,w3);Sf s;s.alb=mix(vec3(.090,.0040,.0040),vec3(.32,.020,.014),smoothstep(.35,.68,b))*(1.-.6*cc)*(.25+.75*A);s.F0=vec3(.055);s.em=vec3(1.,.20,.03)*uTg.y*.22*smoothstep(.45,.05,length(vL-uTh));s.N=toW(normalize(B+trs(vL*3.,w3)*.10));s.ro=.17;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 虎眼：琥珀，里面有火
  int i=vL.x>0.?1:0;vec3 q=(vL-uEy[i].xyz)/uEy[i].w;float r=length(q.xy),a=atan(q.y,q.x),st=texture(uNz,vec2(a/6.28318*7.,r*.32)).x;vec3 ir=mix(vec3(1.,.62,.10),vec3(.62,.135,.012),smoothstep(.15,.95,r+.35*(st-.5)));float pu=smoothstep(.15,.10,abs(q.x)*(1.+.7*q.y*q.y))*smoothstep(.86,.70,abs(q.y));
  Sf s;s.alb=ir*.42*(1.-pu);s.F0=vec3(.05);s.em=ir*(.22+2.5*uTg.x*uTg.x)*(.55+.9*st)*(1.-pu)*smoothstep(1.25,.75,r)*(.4+.6*A);s.N=N;s.ro=.09;s.ao=A;c=lit(s,vW,vS,1.6);c+=vec3(1.,.96,.88)*smoothstep(.17,.09,length(q.xy-vec2(-.26,.30)))*.75;}
 else if(m==5){ // 黑鲛皮：一粒一粒的
  vec2 q=vec2(atan(vL.x,vL.z)*4.6,vL.y*62.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-.5;float d=length(f),h=smoothstep(.46,.10,d);Sf s;s.N=toW(normalize(B+(B.x*vec3(f.x,0.,0.)+vec3(0.,f.y,0.))*h*.8));s.alb=mix(vec3(.0060,.0052,.0048),vec3(.040,.034,.029),h)*(1.-.5*cc);s.F0=vec3(.055);s.em=vec3(0.);s.ro=mix(.60,.27,h);s.ao=A*(.6+.4*h);c=lit(s,vW,vS,1.6);}
 else if(m==6){ // 宝石（刀上的，玩家的颜色）、青玉（盾边上的）
  vec3 rl=refract(-toL(V),B,.66);float n1=tw((vL+rl*.05)*2.1+.23,w3),n2=tw((vL+rl*.11)*4.7+.4,w3),cl=smoothstep(.28,.76,n1*.7+n2*.3);vec3 bs=kn?uPl[int(vG.y+.5)]*mix(.35,1.5,cl):mix(vec3(.0040,.068,.040),vec3(.060,.300,.180),cl);
  float nl=max(dot(N,uKey),0.),sh=shadow(vS,.0022+.003*(1.-nl),1.8),wr=max((dot(N,uKey)+.45)/1.45,0.);vec3 R=reflect(-V,N);c=bs*(uKeyC*wr*mix(.28,1.,sh)*.42+amb(N)*1.6+dif(vW,N)+uFc*.16*(1.-nv))*(.35+.65*A);c+=(kn?bs*.7+.12:vec3(.10,.62,.36))*pow(1.-nv,2.2)*.10*uAmb;c+=(.06+.80*fr)*(env(R,.03)*1.6+lan(vW,R,.07)*1.6)*A+uKeyC*nl*sh*min(ggx(max(dot(N,normalize(V+uKey)),0.),.10),26.)*.06;}
 else{ // 黑漆：虎斑、瞳孔；喉咙深处有一点火
  float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0052,.0042,.0038)*(.7+.6*b);s.F0=vec3(.050);float d=length(vL-uTh);s.em=vec3(1.,.235,.035)*uTg.y*(1.5*smoothstep(.17,.0,d)+.20*smoothstep(.40,.05,d))*smoothstep(.36,.62,tw(vL*2.3+vec3(0.,0.,uT*.12),w3)*.9+.12);s.N=toW(normalize(B+trs(vL*1.6,w3)*.03));s.ro=.13+.10*b;s.ao=A;c=lit(s,vW,vS,1.6);}
 // 月亮从背后照过来：边上一圈细细的光
 {float k=pow(1.-nv,3.4)*smoothstep(-.35,.55,.25-N.z*.9+.25*N.y);c+=uFc*k*(.22+.55*A)*(m==2?.25:1.);}
 if(vB==6)c*=mix(.40,1.,smoothstep(-1.95,-1.30,vW.y));
 o=vec4(keep(c)*uDim,1.);}`;
// —— 夜空：满月、薄云、远山、岸上的灯。画在小张里再放大，就是远处失焦的样子 ——
const FSK=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uF,uR,uU,uFc;uniform vec4 uPj,uMk,uMd;uniform float uT,uFl,uK;   // uMk：红多少、月亮多大（弧度的正弦）、云多少、远山的雾；uMd 月亮在哪里；uFl 1 = 倒影那一遍
float N4(vec2 p){return texture(uNz,p).w;}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl>.5)d.y=-d.y;vec3 M=normalize(uMd.xyz),X=normalize(cross(vec3(0.,1.,0.),-M)),Y=cross(-M,X);
 float el=d.y;vec3 c=vec3(.0052,.0050,.0054)*(1.-.5*smoothstep(0.,.7,el))+uFc*.0135*exp(-max(el,0.)*5.5);
 float r=9.;if(dot(d,M)>0.){vec2 m=vec2(dot(d,X),dot(d,Y))/uMk.y;r=length(m);
  // 星星很少，离月亮远的地方才有
  if(uFl<.5&&el>.02){vec2 g=d.xy/(1.-d.z)*46.,i=floor(g),f=fract(g)-.5;float h=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5);vec2 p=vec2(fract(h*91.7),fract(h*37.3))-.5;c+=vec3(1.,.92,.80)*.42*step(.93,h)*smoothstep(.10,.0,length(f-p*.7))*smoothstep(1.4,2.4,r)*(.6+.4*sin(uT*(1.+h*3.)+h*40.));}
  c+=uFc*(.052*exp(-max(r-1.,0.)*1.9)+.085*exp(-max(r-1.,0.)*9.))*smoothstep(.96,1.02,r);
  if(r<1.02){float z=sqrt(max(1.-r*r,0.));vec2 v=m/(.62+.38*z),s=v*.118+vec2(.37,.61);vec2 wp=(texture(uNz,s*1.7).xy-.5)*.060;float a=N4(s+wp),b=N4(s*2.9+.2),e=texture(uNz,s*7.1).x,f=texture(uNz,s*17.).y,mare=smoothstep(.44,.58,a*.80+b*.20+.05*m.y);
   float al=mix(1.,.36,mare)*(.92+.30*(b-.5)+.26*(e-.5)*(1.3-.7*mare)+.20*(f-.5));
   for(int i=0;i<9;i++){float fi=float(i),h=fract(fi*.618+.2);vec2 p=vec2(cos(fi*2.4+.7),sin(fi*2.4+.7))*(.20+.082*fi);float w=.016+.022*h*h,t=length(m-p)/w,an=atan(m.y-p.y,m.x-p.x);al+=(.42*exp(-t*t*.55)+(.05+.10*h)*exp(-t*.20)*(.35+.65*smoothstep(.46,.70,texture(uNz,vec2(an*.64+fi,fi*.13)).x)))*(1.-.35*mare);}
   al*=mix(.66,1.,pow(z,.42));al=mix(al,al*al*1.35+.05,uMk.x*.75);c=mix(c,uFc*al*.52*mix(1.,mix(.42,1.,z),uMk.x),smoothstep(1.005,.991,r));}}
 // 薄云慢慢飘过月亮
 {float w=N4(vec2(d.x*.22+uT*.0016,el*.9))-.5,n=N4(vec2(d.x*.34+uT*.0034,el*1.55+w*.16))*.62+N4(vec2(d.x*.95-uT*.0022,el*4.1+w*.4))*.38,k=smoothstep(.55,.80,n+.05*sin(d.x*3.+1.)-.05*smoothstep(.02,.30,el))*uMk.z*smoothstep(-.02,.10,el);vec3 l=uFc*(.012+.135*exp(-max(r-.35,0.)*1.7))+vec3(.004);c=mix(c,l*(.5+.9*n),k*.86);}
 // 远山两层，山脚有雾
 if(d.z<0.){float az=d.x/-d.z,e=el/-d.z,h1=.010+.090*pow(texture(uNz,vec2(az*.135+.31,.17)).x,2.)+.012*(texture(uNz,vec2(az*.62,.4)).y-.5),h2=.004+.046*pow(texture(uNz,vec2(az*.21+.72,.63)).y,2.)+.008*(texture(uNz,vec2(az*.9,.8)).x-.5);
  vec3 fg=uFc*.0165+vec3(.0022);c=mix(c,mix(fg*1.15,vec3(.0028,.0027,.0030)+uFc*.0030,smoothstep(0.,h1,e)),smoothstep(h1+.0025,h1-.0025,e));c=mix(c,mix(fg*.80,vec3(.0012),smoothstep(0.,h2*.9,e)),smoothstep(h2+.0025,h2-.0025,e));
  // 岸边的灯：失焦的小圆
  for(int i=0;i<15;i++){float f=float(i),x=(fract(f*.6180+.13)-.5)*(i<8?.86:3.0),y=.0050+.013*fract(f*.377),s=.0040+.0050*fract(f*.733);vec2 p=vec2(az-x,e-y);float t=length(p);c+=vec3(1.,.52,.16)*(.62*smoothstep(s,s*.72,t)+.055*exp(-t*70.))*(.75+.25*sin(uT*(1.1+f*.23)+f*4.));}}
 o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK;void main(){vec2 s=u/uP,c=floor(s),f=s-c-.5,w0=.5*(.5-f)*(.5-f),w2=.5*(.5+f)*(.5+f),w1=(1.-w0-w2)*.5,a=w0+w1,b=w1+w2,p=(c+.5-w0/a)*uP,q=(c+.5+w2/b)*uP;   // 平滑放大，看不到格子
 o=vec4((textureLod(uS,p,0.).rgb*a.x*a.y+textureLod(uS,vec2(q.x,p.y),0.).rgb*b.x*a.y+textureLod(uS,vec2(p.x,q.y),0.).rgb*a.x*b.y+textureLod(uS,q,0.).rgb*b.x*b.y)*uK,0.);}`;
// —— 湖面：黑的，像镜子；有细浪，东西掉下去有一圈圈涟漪 ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW;void main(){vec2 p=aP*2.-1.;vW=vec3(p.x*uWr.x,uWr.y,mix(uWr.z,uWr.w,aP.y));gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+`in vec3 vW;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[8];uniform vec2 uRs;uniform float uWb;
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;float fd=1./(1.+D*D*.012);
 vec2 a=texture(uNz,p*.052+vec2(uT*.0040,uT*.0075)).xy-.5,b=texture(uNz,p*.150-vec2(uT*.0105,uT*.0070)).xy-.5,c=texture(uNz,p*.460+vec2(-uT*.0190,uT*.0230)).xy-.5;vec2 g=(a*.32+b*.20*fd+c*.050*fd*fd)*uWb;
 float cr=0.;for(int i=0;i<8;i++){vec4 r=uRp[i];if(r.w<=0.)continue;vec2 e=p-r.xy;float d=length(e)+1e-3,w=d-r.z*1.25,k=r.w*exp(-r.z*1.5)*exp(-w*w*26.)*(1.-exp(-d*8.));g+=e/d*cos(w*24.)*k;cr+=max(cos(w*24.),0.)*k;}
 vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),F=.045+.955*pow(1.-nv,5.);F=mix(F,1.,.15);vec2 uv=gl_FragCoord.xy/uRs,k=vec2(.22,.62)*min(1.,2.4/D+.035);vec2 q=uv+vec2(N.x,-abs(N.z)*.35+N.z*.65)*k;
 vec3 s=vec3(0.);float W=0.;float lv=2.1+.7*smoothstep(5.,30.,D);for(int i=0;i<9;i++){float f=float(i)/8.-.5,w=1.-abs(f)*1.2;s+=textureLod(uRf,clamp(q+vec2(N.x*.04*f,f*.066*min(1.,D*.16)),vec2(.003),vec2(.997)),lv).rgb*w;W+=w;}s/=W;
 vec3 co=vec3(.0011,.0012,.0014)+s*F*mix(.62,.86,smoothstep(4.,16.,D));co+=uFc*.05*cr;
 o=vec4(co*uDim,1.);}`;
// —— 绸带：两面都看得到，边上织金线，尾巴是穗 ——
const VRB=HEAD+`in vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP,uSM;out vec3 vW,vN,vS;out vec4 vC;void main(){vW=aP;vN=aN;vC=aC;vec4 s=uSM*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;   // aC：左右 -1 到 1、从头到尾 0 到 1、谁的颜色、多淡
const FRB=HEAD+ENV+SHD+GLD+`in vec3 vW,vN,vS;in vec4 vC;out vec4 o;uniform vec3 uPl[12];uniform vec4 uMr;
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;float x=vC.x,t=vC.y;if(t>.90){float f=fract(x*5.5+.5)-.5;if(abs(f)>.30-.9*(t-.90))discard;}
 vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),.04),th=texture(uNz,vec2(x*.9,t*3.1)).x;vec3 al=uPl[int(vC.z+.5)];float nl=dot(N,uKey),sh=shadow(vS,.004,1.8),wr=max((nl+.5)/1.5,0.);
 vec3 H=normalize(V+uKey),T=normalize(dFdx(vW)*dFdy(t)-dFdy(vW)*dFdx(t)+1e-6);float an=pow(max(1.-pow(dot(H,T),2.),0.),18.);
 vec3 c=al*(uKeyC*wr*mix(.30,1.,sh)*.34+mix(vec3(.050,.034,.024),vec3(.060,.060,.064),N.y*.5+.5)*uAmb*1.5+dif(vW,N)*1.2+uFc*(.10+.16*max(-N.z,0.)));c+=(al*.8+.05)*uKeyC*an*.10*mix(.4,1.,sh)+(al+.04)*env(reflect(-V,N),.5)*(.25+.75*pow(1.-nv,2.))*.8;c*=.80+.40*th;
 float e=smoothstep(.66,.72,abs(x))*smoothstep(.96,.90,abs(x)),pt=smoothstep(.40,.60,fract(t*15.+abs(x)*2.)),bd=max(e*(.45+.55*pt),smoothstep(.815,.830,t)*smoothstep(.875,.860,t));if(bd>.01)c=mix(c,gold(normalize(N+vec3(th-.5)*.4),V,vW,vS,vec3(1.,.62,.18),.32,1.,1.6)*1.1+vec3(.05,.022,.004),bd*.92);
 o=vec4(keep(c)*uDim,1.);}`;
// —— 刀插进木头的口子：黑黑的一条缝，两边翘起来的木丝 ——
const VDC=HEAD+`in vec2 aP;in vec4 aD;uniform mat4 uVP,uM;out vec2 u;flat out vec2 k;void main(){u=aP*2.-1.;k=aD.zw;float c=cos(aD.x),s=sin(aD.x);vec2 q=vec2(u.x*.125,u.y*.080);vec2 p=vec2(c,s)*(aD.y+q.y)+vec2(-s,c)*q.x;gl_Position=uVP*uM*vec4(p,.0022,1.);}`;
const FDC=HEAD+`in vec2 u;flat in vec2 k;out vec4 o;uniform sampler2D uNz;uniform vec3 uKeyC;void main(){float n=texture(uNz,vec2(u.x*.20+k.x,u.y*.55)).x-.5,m=texture(uNz,vec2(u.x*.07+k.x*1.7,u.y*1.4)).y-.5;float d=length(u*vec2(1.,.92)),ao=exp(-dot(u*vec2(1.5,1.35),u*vec2(1.5,1.35))*2.6)*.86,sl=smoothstep(.17+.18*n,.06,abs(u.y))*smoothstep(.52+.5*m,.34,abs(u.x)),ch=smoothstep(.09,.20,m)*smoothstep(.62,.20,abs(u.y))*smoothstep(.72,.30,abs(u.x))*(1.-sl);
 float a=max(ao*smoothstep(1.,.6,d),sl);vec3 c=vec3(.30,.140,.055)*ch*uKeyC*.16;a=max(a,ch*.9);o=vec4(c*k.y,a*k.y);}`;
// ===== 画面 3：盾怎么转、刀怎么飞、绸带怎么飘、湖面、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,-.2,6],tgt:[0,0,0],fov:1.1,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.36],ca:0,vig:.40,sat:1.05,wv:[0,0,0,0],vp:null,rg:0,ck:0,ckr:0,ckc:[.5,.5],kn:0,kp:new Float32Array(12)};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}

// ——— 给 4-game.js、5-ui.js 用的 ———
// 1 个单位 25 厘米。刀尖插在离中心 RR 的一圈，刀往外斜 LN，插进去 EMB（刀自己的长度算 1），刀放大 KS 倍
const WY=-2.05,RR=.80,LN=30*PI/180,EMB=.07,KS=1.2,SL=Math.sin(LN),CL=Math.cos(LN),KN_MAX=30;
const WH={a:0,w:0,tx:0,ty:0,vx:0,vy:0,on:1,y:0,rx:0,rz:0,z:0},TG={eye:.35,thr:.12,jaw:.12,sh:0},MO={red:0,au:0,lit:1,dir:[0,.05,-1],sz:.3,cl:.8},AM={k:0,w:.075};
// 飞刀。st：in 插在盾上（跟着转）、ctl 由程式摆（M）、free 自己飞、off 不见；o 谁的（−1 官刀）；nm 刻第几个名字；bx 刀柄抖；ht 烧多红；pt 画哪一个零件；fr 画在最前面（拿在手上，不会被水盖到）
const KN=[];
const PCOL=[[.035,.030,.028],[.030,.360,.205],[.700,.690,.620],[.045,.190,.470],[.860,.360,.045],[.330,.150,.440],[.085,.520,.520],[.830,.640,.110],[.800,.330,.450],[.400,.520,.110],[.210,.205,.200],[.95,.62,.16]];   // 0 官刀黑绸，1 到 10 每个人，11 金
const colOf=o=>o<0?0:o%10+1;
function mkK(o,st='in',a=0){const k={o,nm:o,a,st,M:M4.I(),L:kMat(a),bx:0,bv:0,ht:0,pt:'knf',fr:0,s:KS,p:[0,0,0],q:[0,0,0,1],v:[0,0,0],w:[0,0,0],c:[0,.5,0],tl:0,gd:0,rb:null,au:0,dk:1};KN.push(k);return k}
const rmK=k=>{const i=KN.indexOf(k);if(i>=0)KN.splice(i,1)};
// 插好的刀在盾上的样子（盾自己的座标，a 是角度）。X 刀宽、Y 从尖到柄、Z 朝看的人
function kMat(a,h=0){const c=Math.cos(a),s=Math.sin(a),Y=[c*SL,s*SL,CL],Z=[-c*CL,-s*CL,SL],r=RR-EMB*KS*SL,k=KS;return new Float32Array([s*k,-c*k,0,0,Y[0]*k,Y[1]*k,Y[2]*k,0,Z[0]*k,Z[1]*k,Z[2]*k,0,c*r+Y[0]*h,s*r+Y[1]*h,-EMB*KS*CL+Y[2]*h,1])}
const wheelM=()=>M4.chain(M4.T(0,WH.y,WH.z),M4.X(WH.tx+WH.rx),M4.Y(WH.ty),M4.Z(WH.rz+WH.a));
// 三根轴 → 矩阵、四元数
const fromAx=(X,Y,Z,p,k=KS)=>new Float32Array([X[0]*k,X[1]*k,X[2]*k,0,Y[0]*k,Y[1]*k,Y[2]*k,0,Z[0]*k,Z[1]*k,Z[2]*k,0,p[0],p[1],p[2],1]);
const nq=q=>{const l=Math.hypot(...q)||1;return q.map(v=>v/l)};
function mQ(m){const z=1/(Math.hypot(m[0],m[1],m[2])||1);m=m.map(v=>v*z);const a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10],t=a+e+i;if(t>0){const s=.5/Math.sqrt(t+1);return[(h-f)*s,(c-g)*s,(d-b)*s,.25/s]}if(a>e&&a>i){const s=2*Math.sqrt(1+a-e-i);return[.25*s,(b+d)/s,(c+g)/s,(h-f)/s]}if(e>i){const s=2*Math.sqrt(1+e-a-i);return[(b+d)/s,.25*s,(f+h)/s,(c-g)/s]}const s=2*Math.sqrt(1+i-a-e);return[(c+g)/s,(f+h)/s,.25*s,(d-b)/s]}
function slerp(a,b,t){let d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];if(d<0){b=b.map(v=>-v);d=-d}if(d>.9995)return nq(a.map((v,i)=>mix(v,b[i],t)));const h=Math.acos(d),s=Math.sin(h),x=Math.sin((1-t)*h)/s,y=Math.sin(t*h)/s;return a.map((v,i)=>v*x+b[i]*y)}
const qM=(q,p,c,s=KS)=>{const X=Q.rot(q,[s,0,0]),Y=Q.rot(q,[0,s,0]),Z=Q.rot(q,[0,0,s]);return new Float32Array([...X,0,...Y,0,...Z,0,p[0]-X[0]*c[0]-Y[0]*c[1]-Z[0]*c[2],p[1]-X[1]*c[0]-Y[1]*c[1]-Z[1]*c[2],p[2]-X[2]*c[0]-Y[2]*c[1]-Z[2]*c[2],1])};
// 放开：从现在的样子开始自己飞。v 速度、w 转多快（世界座标）
function freeK(k,v,w){const m=k.M;k.st='free';k.q=nq(mQ(m));k.p=M4.pt(m,k.c);k.v=v;k.w=w;k.tl=0;k.fr=0}
const matOf=k=>k.st==='in'?M4.mul(G.XW||wheelM(),k.L):k.M;
// 名字
let NMX='';function names3(L){const s=L.join('|');if(s===NMX&&G.tx)return;NMX=s;if(!gl||!G.ok)return;const o=G.tx;G.tx=relief(nameCv(L),NMC*NMW,NMH,1.6,gl.CLAMP_TO_EDGE,G.prl);if(o)gl.deleteTexture(o)}
// 涟漪、水花
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>8)RPL.shift()}
function splash(x,z,v){ripple(x,z,.32+.5*v);const n=Math.round(10+46*v);for(let i=0;i<n;i++){const a=R1(0,TAU),r=R1(.02,.10+.10*v),u=R1(.3,1)*v;emit({k:i%4?0:3,x:x+Math.cos(a)*r,y:WY+.01,z:z+Math.sin(a)*r,vx:Math.cos(a)*u*1.1,vy:R1(1.2,3.6)*(.45+.65*v),vz:Math.sin(a)*u*1.1,g:9,dr:.4,s:R1(.006,.017),c:[.62,.50,.34],a:.55,L:R1(.4,.95),st:1.2,fi:.01,fo:.3,fl:WY-.02})}}

// —— 绸带：一节一节，会甩 ——
const RN=8,RL=[.72,.54],RW=[.046,.035];
function mkRb(k){const m=matOf(k),a=M4.pt(m,[0,.985,0]),d=V3.nz(M4.dir(m,[0,1,0]));return RL.map((L,j)=>{const P=[],W=[];for(let i=0;i<RN;i++){const s=L/(RN-1)*i;P.push([a[0]+d[0]*s*.5,a[1]+d[1]*s*.5-s*.6,a[2]+d[2]*s*.5]);W.push([0,0,0])}return{L,P,W,sd:Math.random()*9+j*3}})}
function rbStep(k,dt){if(!k.rb)k.rb=mkRb(k);if(dt<=0)return;const m=matOf(k),A=M4.pt(m,[0,.985,0]),D=V3.nz(M4.dir(m,[0,1,0])),n=Math.max(1,Math.min(8,Math.ceil(dt/.0085))),h=dt/n,t=V.t;
 if(!k.ra||Math.hypot(A[0]-k.ra[0],A[1]-k.ra[1],A[2]-k.ra[2])>1.6){k.rb=mkRb(k);k.ra=A}const A0=k.ra;
 for(const r of k.rb){const g=r.L/(RN-1),P=r.P,W=r.W,wx=.55*Math.sin(t*1.7+r.sd)+.35*Math.sin(t*4.1+r.sd*2),wz=.40*Math.sin(t*2.3+r.sd*1.7);
  for(let q=1;q<=n;q++){const f=q/n,ax=mix(A0[0],A[0],f),ay=mix(A0[1],A[1],f),az=mix(A0[2],A[2],f),O=P.map(p=>p.slice()),dm=Math.exp(-h*3.2);
   for(let i=1;i<RN;i++){const p=P[i],v=W[i],u=i/RN,fl=.9*Math.sin(t*9+r.sd-i*1.1)*u;v[0]=(v[0]-wx)*dm+wx;v[1]=v[1]*dm-6.2*h;v[2]=(v[2]-wz)*dm+wz;v[0]+=fl*h*3;v[2]+=fl*h*2;p[0]+=v[0]*h;p[1]+=v[1]*h;p[2]+=v[2]*h}
   P[0][0]=ax;P[0][1]=ay;P[0][2]=az;P[1][0]=mix(P[1][0],ax+D[0]*g,.35);P[1][1]=mix(P[1][1],ay+D[1]*g,.35);P[1][2]=mix(P[1][2],az+D[2]*g,.35);
   for(let c=0;c<4;c++)for(let i=1;i<RN;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,e=(l-g)/l;if(i===1){b[0]-=dx*e;b[1]-=dy*e;b[2]-=dz*e}else{const z=e*.5;a[0]+=dx*z;a[1]+=dy*z;a[2]+=dz*z;b[0]-=dx*z;b[1]-=dy*z;b[2]-=dz*z}}
   for(let i=1;i<RN;i++){const p=P[i],o=O[i],v=W[i];if(!k.fr&&p[1]<WY+.012)p[1]=WY+.012;const rr=Math.hypot(p[0],p[1]);if(rr<1.26&&p[2]>-.3&&p[2]<.14&&k.st==='in')p[2]=.14;for(let j=0;j<3;j++)v[j]=clamp((p[j]-o[j])/h,-30,30)}}}
 k.ra=A}
// 变成可以画的带子
const RSUB=2,RM=(RN-1)*RSUB+1,RVN=RM*2,RBN=KN_MAX*2,RVB=new Float32Array(RBN*RVN*10);let nRb=0;
const cr=(a,b,c,d,t)=>[0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t));
function rbMesh(){nRb=0;for(const k of KN){if(k.st==='off'||!k.rb||k.pt==='kA'||nRb+2>RBN)continue;const m=matOf(k);let j=0;for(const r of k.rb){const P=r.P,C=[];for(let i=0;i<RN-1;i++)for(let q=0;q<RSUB;q++)C.push(cr(P[Math.max(0,i-1)],P[i],P[i+1],P[Math.min(RN-1,i+2)],q/RSUB));C.push(P[RN-1]);let U=V3.nz(M4.dir(m,[1,0,0]));const o=nRb*RVN*10,w0=RW[j];
  for(let i=0;i<RM;i++){const a=C[Math.max(0,i-1)],b=C[Math.min(RM-1,i+1)],T=V3.nz(V3.sub(b,a)),t=i/(RM-1);let d=V3.dot(U,T);U=V3.nz([U[0]-T[0]*d,U[1]-T[1]*d,U[2]-T[2]*d]);const N=V3.x(T,U),an=1.1*Math.sin(t*5.2+r.sd+V.t*1.3)*t+(j?.6:-.25),ca=Math.cos(an),sa=Math.sin(an),X=[U[0]*ca+N[0]*sa,U[1]*ca+N[1]*sa,U[2]*ca+N[2]*sa],Z=[N[0]*ca-U[0]*sa,N[1]*ca-U[1]*sa,N[2]*ca-U[2]*sa],w=w0*mix(.32,1,ss(0,.22,t))*(1+.10*Math.sin(t*3));
   for(let s=0;s<2;s++){const q=o+(i*2+s)*10,e=s?1:-1;RVB[q]=C[i][0]+X[0]*w*e;RVB[q+1]=C[i][1]+X[1]*w*e;RVB[q+2]=C[i][2]+X[2]*w*e;RVB[q+3]=Z[0]+X[0]*e*.25;RVB[q+4]=Z[1]+X[1]*e*.25;RVB[q+5]=Z[2]+X[2]*e*.25;RVB[q+6]=e;RVB[q+7]=t;RVB[q+8]=k.au>.5?11:colOf(k.o);RVB[q+9]=k.fr?1:0}}
  nRb++;j++}}}

// —— 每一格：刀自己飞、盾被打得晃、刀柄嗡嗡抖 ——
function freeStep(k,dt){const n=Math.max(1,Math.ceil(dt/.010)),h=dt/n;for(let i=0;i<n;i++){k.v[1]-=(k.g??9.5)*h;for(let j=0;j<3;j++)k.p[j]+=k.v[j]*h;const l=Math.hypot(...k.w);if(l>1e-3)k.q=nq(Q.mul(Q.ax(k.w.map(v=>v/l),l*h),k.q));if(k.p[1]<WY-.05&&!k.gd){k.gd=1;const v=clamp(-k.v[1]/9,.25,1);splash(k.p[0],k.p[2],v);k.onW&&k.onW(v);k.v=k.v.map(a=>a*.22);k.w=k.w.map(a=>a*.3);k.g=1.6}if(k.p[1]<WY-1.3){k.st='off';return}}k.tl+=dt;k.M=qM(k.q,k.p,k.c,k.s)}
function stepG(dt){const n=Math.max(1,Math.ceil(dt/.012)),h=dt/n;for(let i=0;i<n;i++){WH.vx+=(-260*WH.tx-9*WH.vx)*h;WH.tx+=WH.vx*h;WH.vy+=(-260*WH.ty-9*WH.vy)*h;WH.ty+=WH.vy*h}
 if(dt>0){const z=Math.ceil(dt/.002),e=dt/z;for(const k of KN)if(Math.abs(k.bx)+Math.abs(k.bv)>1e-4){for(let q=0;q<z;q++){k.bv+=(-11800*k.bx-13*k.bv)*e;k.bx+=k.bv*e}k.bx=clamp(k.bx,-.4,.4)}else k.bx=k.bv=0}
 G.XW=wheelM();for(const k of KN){if(k.st==='free')freeStep(k,dt);if(k.ht>0)k.ht*=Math.exp(-dt*(k.hd||1.6))}for(let i=KN.length-1;i>=0;i--)if(KN[i].st==='off')KN.splice(i,1);
 for(const k of KN)rbStep(k,dt);for(const r of RPL)r.t+=dt}

// —— 镜头和影子 ——
const KEY0=V3.nz([-.50,.66,.72]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,16),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,30),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

// —— 开机 ——
const MK={text:{c:[0,.32,.011],w:.068,h:.36},eye:[{c:[-.13,.12,.23],r:.058},{c:[.13,.12,.23],r:.058}],throat:[0,-.16,.12],claw:[0,-1.27,.1]},PV={jaw:[0,-.06,.06],kA:[0,.17,0],kB:[0,.66,0]},LM={jaw:.6};
let EYU=new Float32Array(8);const NIN=40,IA=new Float32Array(NIN*16),DCB=new Float32Array(40*4);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./feidao-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pwt=P(VWT,FWT);G.prb=P(VRB,FRB);G.srb=P(VRB.replace(/out vec3 vW,vN,vS;out vec4 vC;/,'vec3 vW,vN,vS;vec4 vC;'),FS0);G.pdc=P(VDC,FDC);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];EYU=new Float32Array([...MK.eye].sort((a,b)=>a.c[0]-b.c[0]).flatMap(e=>[...e.c,e.r]));for(const p of H.parts)PV[p.name]=p.pivot;Object.assign(LM,H.lim||{});fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};
 [G.pv,G.pvb]=qv(4,PA.byteLength);[G.dv,G.dvb]=qv(1,DCB.byteLength);
 {const v=gl.createVertexArray();gl.bindVertexArray(v);G.rvb=buf(RVB.byteLength,gl.DYNAMIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}const I=[];for(let r=0;r<RBN;r++)for(let i=0;i<RM-1;i++){const a=r*RVN+i*2;I.push(a,a+1,a+2,a+2,a+1,a+3)}buf(new Uint16Array(I),0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);G.rv=v;G.rin=(RM-1)*6}
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;if(NMX){const s=NMX;NMX='';names3(s.split('|'))}else names3(['飞刀']);return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0};
const G0=[0,0,0,0],putM=(M,g=G0)=>{gl.vertexAttrib4f(3,M[0],M[4],M[8],M[12]);gl.vertexAttrib4f(4,M[1],M[5],M[9],M[13]);gl.vertexAttrib4f(5,M[2],M[6],M[10],M[14]);gl.vertexAttrib4f(6,g[0],g[1],g[2],g[3])};
const MCOL=()=>{const a=[1,.865,.630],b=[1,.060,.016],c=[1,.560,.145];return[0,1,2].map(i=>mix(mix(a[i],b[i],MO.red),c[i],MO.au)*MO.lit*(1+.25*MO.red))};
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*21):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.75*ky,2.28*ky,1.68*ky],pr=M4.persp(V.fov,W/Hh,.10,90);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,XW=G.XW=wheelM(),XT=M4.chain(M4.T(0,WH.y,WH.z),M4.X(WH.tx*.8+WH.rx),M4.Y(WH.ty*.8),M4.Z(WH.rz+TG.sh*.006*S(t*61))),pj=PV.jaw,XJ=M4.chain(XT,M4.T(pj[0],pj[1],pj[2]),M4.X(clamp(TG.jaw+TG.sh*.05*S(t*47),0,1.05)*(LM.jaw||.6)),M4.T(-pj[0],-pj[1],-pj[2])),I0=M4.I();
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]];skyT(W,Hh);
 const SM=fitSM(boxQ(-1.72,1.72,-2.0,1.72,-.4,1.35),[0,0,.2],.05),mc=MCOL(),FC=mc.map(v=>v*.62*clamp(V.bk,0,2)),rg=[Math.cos(V.rg),Math.sin(V.rg)],M=li?G.ml:G.mf;ST.dc=ST.tri=0;
 if(TG.thr>.02){const p=M4.pt(XT,[MK.throat[0],MK.throat[1]-.02,MK.throat[2]+.10]);lamp(2,p,[1,.32,.07],1.0*TG.thr,-1)}else LA[2].i=0;
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{const z=l.i;LP.set([l.p[0],l.p[1],l.p[2],z>.005?l.r:0],j*4);const k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});
 // 刀：照零件排好；拿在手上的那一把排最后，单独画
 const K1=[],K2=[];for(const k of KN){if(k.st==='off')continue;(k.fr?K2:K1).push(k)}const IS={};let ni=0;for(const[g,n]of[...['knf','kA','kB'].map(n=>[K1,n]),...['knf','kA','kB'].map(n=>[K2,n+'#'])]){const p=n.replace('#',''),a=ni;for(const k of g)if(k.pt===p&&ni<NIN){const m=matOf(k),o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=k.bx;IA[o+13]=k.au>.5?11:colOf(k.o);IA[o+14]=k.nm;IA[o+15]=k.ht}IS[n]=[a,ni-a]}
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}KN.sort((a,b)=>a.fr-b.fr);rbMesh();const nR1=KN.filter(k=>k.st!=='off'&&!k.fr&&k.rb&&k.pt!=='kA').length*2;if(nRb){gl.bindBuffer(gl.ARRAY_BUFFER,G.rvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,RVB,0,nRb*RVN*10)}
 let nd=0;for(const k of KN)if(k.st==='in'&&nd<40){DCB.set([k.a,RR,(k.a*7.3%1+1)%1,k.dk],nd*4);nd++}if(nd){gl.bindBuffer(gl.ARRAY_BUFFER,G.dvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,DCB,0,nd*4)}
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,rg[0],rg[1]);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,WY,0,0);u.uPl&&gl.uniform3fv(u.uPl,PLU);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx||G.nz);
  if(u.uTg){gl.uniform4f(u.uTg,TG.eye,TG.thr,TG.jaw,0);gl.uniform4f(u.uAm,AM.k,AM.w,0,0);gl.uniform4f(u.uTs,MK.text.c[1],MK.text.w,MK.text.h,V.nmk||0);gl.uniform4fv(u.uEy,EYU);gl.uniform3fv(u.uTh,MK.throat);gl.uniform1f(u.uFur,V.fur??1)}return u};
 const el=(n,o)=>{gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,o*4);ST.dc++;ST.tri+=n/3},rng=(m,n)=>{const r=m.rg[n];r&&el(r[1],r[0])};
 const knives=(m,s)=>{gl.bindVertexArray(m.vi);for(const n of['knf','kA','kB']){const[a,c]=IS[n+s]||[0,0],r=m.rg[n];if(!c||!r)continue;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c}};
 const fore=(m,m2=m)=>{if(WH.on){gl.bindVertexArray(m.v);putM(XW);rng(m,'whl');putM(XT);rng(m,'tig');putM(XJ);rng(m,'jaw')}gl.bindVertexArray(m.v);putM(I0);rng(m,'std');knives(m2,'')};
 const silk=(p,a,n)=>{if(!n)return;gl.bindVertexArray(G.rv);gl.drawElements(gl.TRIANGLES,n*G.rin,gl.UNSIGNED_SHORT,a*G.rin*2);ST.dc++;ST.tri+=n*G.rin/3};
 // 粒子先装好（倒影也要用）
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=(fl)=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform3fv(u.uFc,mc);gl.uniform4fv(u.uPj,PJ);gl.uniform4f(u.uMk,MO.red,MO.sz,MO.cl,0);gl.uniform4f(u.uMd,MO.dir[0],MO.dir[1],MO.dir[2],0);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uK,clamp(V.bk,0,2));quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);fore(G.ml);com(G.srb,SM);silk(G.srb,0,nR1);gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
 {const B=G.rf,mr=new Float32Array([1,0,0,0,0,-1,0,0,0,0,1,0,0,2*WY,0,1]),vq=M4.mul(vp,mr),em=[V.eye[0],2*WY-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);fore(G.ml);com(G.prb,vq,em);silk(G.prb,0,nR1);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 // 正式画
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(K2.length){gl.depthRange(0,.08);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);gl.uniform1f(G.pbe.u.uNoSh,1);knives(M,'#');gl.disable(gl.CULL_FACE);com(G.prb,vp);gl.uniform1f(G.prb.u.uNoSh,1);silk(G.prb,nR1,nRb-nR1)}
 gl.depthRange(.08,1);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);fore(M);gl.disable(gl.CULL_FACE);com(G.prb,vp);silk(G.prb,0,nR1);
 if(nd&&WH.on){gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);const u=com(G.pdc,vp);gl.uniformMatrix4fv(u.uM,false,XW);gl.bindVertexArray(G.dv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nd);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)}
 {const u=com(G.pwt,vp);gl.uniform4f(u.uWr,60,WY,9,-90);const R8=new Float32Array(32);RPL.forEach((r,i)=>R8.set([r.x,r.z,r.t,r.a],i*4));gl.uniform4fv(u.uRp,R8);gl.uniform2f(u.uRs,W,Hh);gl.uniform1f(u.uWb,1);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform2f(u.uP,1/G.bk.w,1/G.bk.h);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(.08,1)}
 flat(vp,V.eye);gl.depthRange(0,1);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);bindT(G.pc,'uCk',2,G.ck||G.nz);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);gl.uniform1f(c.uKn,V.kn);gl.uniform2fv(c.uKp,V.kp);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
const PLU=new Float32Array(PCOL.flat());
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.35)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.6,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
const eyeOf=k=>V3.add([k[3],k[4],k[5]],[Math.sin(k[1])*Math.cos(k[0]),Math.sin(k[0]),Math.cos(k[1])*Math.cos(k[0])],k[2]);
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// 屏幕上一点（0–1，左上角是 0,0）、离镜头多深 → 空间里的位置
function unproj(x,y,z,K){const k=K||CM.k,f=[-Math.sin(k[1])*Math.cos(k[0]),-Math.sin(k[0]),-Math.cos(k[1])*Math.cos(k[0])],r=[Math.cos(k[1]),0,-Math.sin(k[1])],u=V3.x(r,f),t=Math.tan(k[6]/2),as=G.cw/G.ch,e=eyeOf(k);return V3.add(V3.add(V3.add(e,f,z),r,(x*2-1-k[7])*t*as*z),u,(1-y*2-k[8])*t*z)}
// —— 屏幕裂开：从刀尖顶到的那一点往外。红、绿 = 每一块玻璃把画面推歪多少，蓝 = 裂缝 ——
function crack(px,py,sz=1){const w=Math.min(1150,Math.round(G.cw*2)),q=w/G.cw,h=Math.round(G.ch*q),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),u=Math.min(w,h);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';const cx=px*q,cy=py*q;
 const ln=(p,e,wd,b,bend=.03)=>{const l=Math.hypot(e[0]-p[0],e[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+e[0])/2+R(-l,l),(p[1]+e[1])/2+R(-l,l));x.lineTo(e[0],e[1]);x.stroke()};
 const n=19,K=10,r0=u*.030*sz,rad=Math.hypot(w,h)*.80*sz,lw=u*.0040,U=[],a0=R(0,TAU);for(let i=0;i<n;i++){const a=a0+(i+R(-.38,.38))/n*TAU,c=[],dr=R(-.06,.06);c.L=i%3===0?1:R(.30,.86);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),g=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(g)*r,cy+Math.sin(g)*r])}U.push(c)}
 for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=6+98*Math.pow(f,1.6);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
 x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05);if(on&&k>1&&Math.random()<.30){const t=R(.25,.8),z=[mix(A[k][0],mix(A[k+1][0],B[k+1][0],t),R(.5,1)),mix(A[k][1],mix(A[k+1][1],B[k+1][1],t),R(.5,1))];ln(A[k],z,lw*.34,60+90*f)}}}
 const nb=46;for(let i=0;i<nb;i++){const g=R(0,TAU),r=r0*R(.9,3.4)*R(.6,1),p=[cx+Math.cos(g)*r,cy+Math.sin(g)*r],l=r0*R(.12,.5),z=R(0,TAU);ln(p,[p[0]+Math.cos(z)*l,p[1]+Math.sin(z)*l],lw*R(.3,.9),R(50,150)*(1-r/(r0*3.8)))}
 if(!G.ck)G.ck=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);V.ckc=[px/G.cw,1-py/G.ch]}
// ===== 声音：飞刀。月夜的湖、转着的大金盾、刀出鞘、「嗖」地飞、「笃」地钉进木头嗡嗡抖、两把钢刀「锵」地撞上、虎头低吼、屏幕裂开。全部当场算出来，没有录音 =====
class FSnd{
  /* 最响的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={ui:.01,card:.01,swish:.1,tick:.012,draw:.012,pass:.027,rdy:.072,thr:.01,stk:.008,slo:.01,scr:.08,near:.011,clash:.05,roar:.1,spinb:.6,glass:.01,snap:.01,splash:.012,burst:.16,bad:.044,cnt:.01,full:.08,win:.9,rec:.011};
  /* 每样东西放多大 */
  static G={wi:.024,wv:.028,ic:.021,ax:.2,ck:.16,tk:.55,tt:1,dw:1,sw:.12,cd:.72,ps:.18,rd:.37,th:.5,st:1.1,nb:.35,dp:.3,sl:.35,sc:.15,nr:.3,cl:1,ro:.43,sb:.52,gl:.95,sn:1,sp:.42,kn:.4,bd:.5,mu:1.25,wr:.55,wh:.53,zl:.3,pp:.3};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={tk:[4,.14],tt:[5,.2],cd:[2,.45],ps:[6,.09],rd:[3,.45],th:[4,.2],st:[7,.75],nb:[3,.9],sc:[2,.5],nr:[2,.9],sp:[3,1.2],kn:[6,.4],mu:[3,.3],pp:[4,.7]};
  static SR={wi:24000,wv:32000,ic:32000,ax:24000,ck:32000,ro:32000,bd:32000,zl:32000,pp:32000,sl:32000,dp:24000};
  static SE={cl:2956,wh:18794,gl:61345,sn:71271,ro:63352,st:10875,tt:10875,rd:31676,kn:39595,nb:47514,nr:55433,mu:79190};  // 每样东西用固定的一串随机数：这几份量过最好（没有哪个音太突出、大小一样、不会忽然变小）
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.sn=null;this.sv=null;this.tl=-9;this.qf=-9;
    this.q=['tk','sw','tt','th','st','rd','dw','ax','ck','wi','wv','ic','ir','ps','cd','sl','cl','sc','gl','ro','nr','nb','dp','kn','sb','sn','sp','bd','mu','wh','wr','zl','pp'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||FSnd.MK[j.k](FSnd.kit(FSnd.SE[j.k]||7,FSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1500,1200,2,1.6],tt:[.04,.0004,1300,900,2,1.8],dw:[.3,.001,1500,1700,2,1.2],sw:[.26,.08,2600,4600,.8,.9],cd:[.08,.001,700,420,1.2,2],ps:[.05,.02,1800,2600,.9,1],rd:[.28,.05,2600,4600,1.4,1.2],th:[.12,.02,1500,3600,.8,1.6],st:[.12,.0006,700,260,.7,3],sl:[.4,.03,420,110,1,2],sc:[.34,.04,4200,5200,1.4,1.1],nr:[.4,.0006,2600,2590,12,1.6],
    cl:[1.2,.047,3300,2500,.5,3],ro:[1.2,.1,420,230,.7,2.6],sb:[.5,.45,420,900,.8,2],gl:[.4,.001,2600,800,.5,3],sn:[.3,.0006,3200,2600,2,1.6],sp:[.5,.012,900,500,.6,2],bd:[.8,.01,320,220,1.4,2.4],mu:[.06,.0006,900,760,3,2.4],wh:[1.2,.002,2600,1800,.5,3],wr:[.8,.7,1200,4200,.8,1.4]};
  _fb(k,o){const p=FSnd.FB[k];if(!p)return FSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:FSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||FSnd.MK[k](FSnd.kit(FSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 刀、木头、手上的动作：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 撞刀、屏幕裂开、一起插回去走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：风、湖水、虫子
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of FSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...FSnd.BK].map(k=>b[k]);return this.b=b}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(w){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<(w?1700:700)))}
  _no(k,d){return !this._big()||this._gap(k,d)}
  /* 打开总闸。回音隔 w 秒才开，等静之前的尾巴散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  /* 隔不到 d 秒又叫：不理 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  /* 喇叭还要慢多少秒（蓝牙会很久）；没开声音就是 0 */
  lag(){const c=this.c,ok=v=>v>0&&v<.5;return c&&this.live()?Math.min(.35,ok(c.outputLatency)?c.outputLatency:ok(c.baseLatency)?c.baseLatency:.01):0}  // 手机会乱报（负的、好几秒、不是数字）：0 到半秒之间才算数
  /* 开关 */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;this._ck();if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running'){c.resume().catch(()=>{});if(!this.tk)this.tk=setTimeout(()=>{this.tk=0;if(this.c===c&&c.state!=='running')this.wake(500)},700)}  // 碰了还叫不醒，就在这一碰里面另外开一个（iPhone 要有人碰屏幕才准响，一秒内都算），两个一起等，谁先醒用谁
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this._am()}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.cl=this.still=false;this.qf=-9;this.sn=this.sv=null;this.tl=-9;this.nb=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;clearTimeout(this.ta);if(on){if(this.c||this.kick>0){this.start();this._aw(6)}const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this._am()}}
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
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、i 第几个版本、o 跳过几秒 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=FSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s;const end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=o.g==null?.5:o.g;
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：夜风、湖水轻轻拍、远处的虫子。amb(v) 只是滑到新的大小，从来不重开：0 很放松；越紧张虫子越少，水也静下来，最后只剩很低的风 */
  amb(v=0){this.ak=this._k(v);this.want=true;if(this._big()&&!this.sv)this._am(.45)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=FSnd.G,k=this.ak,K=['wi','wv','ic'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,g=[G.wi*(.7+.3*k),G.wv*Math.pow(1-k,.8),G.ic*Math.pow(1-k,1.6)];if(this.still){this.still=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain,r=s.playbackRate;p.cancelScheduledValues(t);p.setTargetAtTime(g[i],t+w,d);r.cancelScheduledValues(t);r.setTargetAtTime(1,t+w*.5,.05)})}
  /* 底先静下来：三个循环照跑，只是没有声音 */
  _ax(){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setValueAtTime(0,t+.05)}this.still=true}
  /* 盾在转：很重的木头和铜轴，低低的「呜」加一点吱嘎。每一格都叫，w 只是滑到新的样子，从来不重开；0 就停，.3 秒没有人叫也自己收掉 */
  spin(w=0){w=Math.min(4,Math.abs(+w||0));if(w<.03){this._sx(.3);return}this._ck();if(this.qt||this.sv||!this.live(1))return;const c=this.c,t=this.t,G=FSnd.G;if(t<this.tl)return;if(this.cl)this._gate(.12);clearTimeout(this.tz);if(!this.o.ctx)this.tz=setTimeout(()=>this._sx(.2),300);
    if(!this.sn){if(!this._rd('ax','ck'))return;const f=c.createGain(),M=n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(f);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]},[a,p]=M('ax'),[b,q]=M('ck');f.connect(this.b.h);const V=this._go([a,b],[a,b,p,q,f],t+999,'ax');V.f=f;V.S='n';this.sn={V,a,b,p,q,at:-9}}
    const N=this.sn;if(t-N.at<.03)return;const s=N.at<0?.12:.06,k=w/4;N.at=t;N.a.playbackRate.setTargetAtTime(.72+.75*Math.pow(k,.8),t,s);N.b.playbackRate.setTargetAtTime(.6+.7*k,t,s);N.p.gain.setTargetAtTime(G.ax*(.14+.86*Math.pow(k,.9)),t,s);N.q.gain.setTargetAtTime(G.ck*(.2+.8*Math.pow(k,1.2)),t,s)}
  _sx(d){clearTimeout(this.tz);const n=this.sn;if(n){this.sn=null;n.V.stop(d)}}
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
  _qs(w=1.5){if(this.still)this._am(1,w)}
  /* 刀、木头：走这一条，记成某一类（rest 收长音、换画面收全部） */
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* 一般按钮：刀尖点一下木头；牌子：檀木牌放下来；换画面：绸带一甩 */
  ui(){if(this._no('ui',.03))return;this._p('tk',FSnd.G.tk,'t',{r:this._r(.96,1.04),w:0})}
  card(){if(this._no('cd',.05))return;this._p('cd',FSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  /* 换画面：上一个画面还在响的慢慢收掉（底不管） */
  swish(){if(this._no('si',.05))return;this.wn++;this._us(.1,.1);this._sx(.25);for(const s of'tkfcrxbw')this._off(s,.35);this._p('sw',FSnd.G.sw,'t',{r:this._r(.96,1.05),w:.06})}
  /* 抽谁先：小刀一下一下点在木头上，越慢越重；抽中，「笃锵」一声 */
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tt',FSnd.G.tt*(.6+.4*k)*this._r(.9,1.08),'t',{r:this._r(.97,1.03)*(1.08-.12*k),p:this._r(-.35,.35),w:.06})}
  draw(){if(this._no('dr',.1))return;this._off('t',.05);this._p('dw',FSnd.G.dw,'t',{w:.14})}
  /* 插着的刀转过最下面：很轻的「唰」，给人算拍子。静着、慢动作的时候不出声 */
  pass(k=.5){this._ck();if(this.qt||this.sv||!this.live(1)||this._gap('ps',.055))return;if(this.cl)this._gate(.12);k=this._k(k);this._p('ps',FSnd.G.ps*(.5+.5*k)*this._r(.85,1.1),'p',{r:(.86+.4*k)*this._r(.96,1.05),p:this._r(-.2,.2),w:.03})}
  /* 换一把刀拿到手上：「锃——」，绸带一抖 */
  rdy(){if(this._no('rd',.08))return;this._p('rd',FSnd.G.rd*this._r(.93,1.04),'t',{r:this._r(.97,1.04),w:.12})}
  /* 甩出去：「嗖」 */
  thr(){if(this._no('th',.03))return;this._off('f',.02);this._p('th',FSnd.G.th*this._r(.94,1.05),'f',{r:this._r(.95,1.07),w:.05,to:this.b.e})}
  /* 「笃！」钉进木头，刀身嗡嗡抖。k 0 平常；1 很近，旁边那把刀也跟着响；2 今局最近，底下再沉一下 */
  stk(k=0){if(!this._big()||this._gap('st',.03))return;k=this._i(k,0,2);this._us(.012,.35,.6);this._off('f',.012);this._off('r',.03);const G=FSnd.G,t=this.t,R=this._r;this._p('st',G.st*[.74,.8,.84][k]*R(.96,1.03),'k',{t,r:R(.965,1.035)*[1,.985,.955][k],p:R(-.08,.08),w:[.1,.14,.2][k],to:this.b.e});
    if(k)this._p('nb',G.nb*[0,.7,1][k],'k',{t:t+.003,r:R(.97,1.03),w:.2});if(k>1)this._p('dp',G.dp,'k',{t,w:.1,to:this.b.e})}
  /* 进慢动作：正在响的全部往下沉「呜——」，沉到没有，只剩很细的风和一下心跳；等 stk、clash 来切断。.8 秒没有人来就自己放开 */
  slo(){if(!this._big()||this._gap('sl',.2))return;this._us(.03);const t=this.t;for(const v of[...this.V]){if(v.x)continue;const N=v.S==='n'?this.sn:0;for(const s of N?[N.a,N.b]:v.s?[v.s]:[]){const p=s.playbackRate,r=p.value;p.cancelScheduledValues(t);p.setTargetAtTime(r*.28,t,.11)}v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,.075)}
    for(const[s,q]of this.as||[]){s.playbackRate.cancelScheduledValues(t);s.playbackRate.setTargetAtTime(.35,t,.11);q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,.08)}this.rg.gain.cancelScheduledValues(t);this.rg.gain.setTargetAtTime(.06,t,.1);
    this.sv=this._p('sl',FSnd.G.sl,'s',{t,w:0});if(!this.o.ctx)this.ts=setTimeout(()=>this._us(.15,.1,.5),900)}
  /* 慢动作结束：那一层 d 秒内切断；底隔 w 秒才慢慢回来 */
  _us(d=.02,w=.25,q=.5){const v=this.sv;if(!v)return;this.sv=null;clearTimeout(this.ts);v.stop(d);this._sx(d);const t=this.t;this.rg.gain.cancelScheduledValues(t);this.rg.gain.setValueAtTime(1,t+d);this._am(q,w)}
  /* 慢动作里两把刀贴着滑过去：「嘶——」 */
  scr(k=.5){if(!this._big()||this._gap('sc',.08))return;k=this._k(k);this._p('sc',FSnd.G.sc*(.5+.5*k),'r',{r:this._r(.97,1.03)*(.94+.1*k),w:.12})}
  /* 「好险！」：指甲弹一下刀身，很小的一声「叮」 */
  near(k=0){if(!this._big()||this._gap('nr',.1))return;k=this._i(k,0,1);this._p('nr',FSnd.G.nr*(k?1:.8),'k',{i:k,w:.3})}
  /* 撞刀：全场最重。两把钢刀硬碰硬「锵！！！」 */
  clash(){if(!this._big()||this._gap('cl',.3))return;this.wn++;this._us(.016,2.4,1.2);this._qs(2.4);this._sx(.016);for(const s of'tkfrpwbx')this._off(s,.016);const t=this.t;this.tl=t+.5;this.qf=t+.4;this._p('cl',FSnd.G.cl,'b',{t,to:this.b.e,w:0})}
  /* 虎头低吼，在撞刀的余音里面 */
  roar(){if(!this._big()||this._gap('ro',.3))return;this._p('ro',FSnd.G.ro,'b',{r:this._r(.98,1.02),w:.22})}
  /* 飞刀打着转弹回来：「呼、呼、呼」越来越近 */
  spinb(){if(!this._big()||this._gap('sb',.2))return;this._p('sb',FSnd.G.sb,'x',{w:.06})}
  /* 插进手机屏幕：「哐！」 */
  glass(){if(!this._big()||this._gap('gl',.2))return;this._off('x',.012);const t=this.t;this.qf=t+.3;this._p('gl',FSnd.G.gl,'b',{t,to:this.b.e,w:0})}
  /* 刀断成两截：「叮——当」，断的那截转着飞走 */
  snap(){if(!this._big()||this._gap('sn',.1))return;this._p('sn',FSnd.G.sn,'b',{w:.2})}
  /* 掉进水里：v 越大越重 */
  splash(v=.5){if(!this._big()||this._gap('sp',.03))return;v=this._k(v);this._p('sp',FSnd.G.sp*(.35+.65*v),'b',{i:v<.34?0:v<.7?1:2,r:this._r(.95,1.05)*(1.12-.2*v),p:this._r(-.3,.3),w:.18})}
  /* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,S='w',a=1){const id=this.wn,t=this.t,B=FSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  /* 整个盾失控，刀一把接一把飞出去：一把一声「唰」，越甩越急，夹几下铁碰铁 */
  burst(){if(!this._big()||this._gap('bu',.3))return;const L=[],R=this._r;for(let i=0;i<12;i++){const x=i/12,d=.13+.6*Math.pow(x,.82),p=(i&1?1:-1)*R(.25,.9);L.push([d,'ps',(2.6+1.2*x)*R(.85,1.1),{r:R(.72,.95)+.25*x,p}]);if(i%2)L.push([d+.02,'kn',R(1.6,2.3),{r:R(.8,1.25),p}]);if(i%5===1)L.push([d,'th',.5,{r:R(.8,.95),p:-p}])}this._pu(L,'b',.46)}
  /* 「撞刀！」：手捂着的闷锣，有一点好笑 */
  bad(){if(!this._big()||this._gap('bd',.3))return;this._p('bd',FSnd.G.bd,'b',{w:.08})}
  /* 剩三、二、一秒：木鱼，一下比一下急 */
  cnt(n=3){if(this._no('cn',.15))return;n=this._i(n,1,3);const t=this.t,g=FSnd.G.mu,L=[[],[[0,1],[.1,.5],[.2,.62]],[[0,.92],[.14,.5]],[[0,.82]]][n];for(const[d,a]of L)this._p('mu',g*a,'t',{t:t+d,r:[0,1.16,1.07,1][n]*this._r(.99,1.01),w:.1})}
  /* 盾插满了：虎头一吼，刀全部震松，叮叮当当，哗啦啦掉进水里 */
  full(){if(!this._big()||this._gap('fu',.5))return;this._sx(.1);const L=[[0,'ro',1,{r:1.05,w:.22}]],R=this._r;for(let i=0;i<9;i++)L.push([.15+.42*Math.pow(i/9,.9)+R(0,.03),'kn',R(.5,1),{r:R(.7,1.2),p:R(-.8,.8)}]);for(let i=0;i<13;i++)L.push([.5+.85*Math.pow((i+R(0,1))/13,.85),'sp',R(.5,1),{i:i%4===3?1:0,r:R(.82,1.3),p:R(-.85,.85)}]);this._pu(L,'b')}
  /* 飞刀王：刀一把把拔出来，在空中越转越高；.9 秒一起插回去「锵！」加大鼓大锣；琵琶一扫，编钟一口一口往上，轮指一路亮到最后 */
  win(){if(!this._big()||this._gap('wi',1))return;this._us();this._qs();this._sx(.2);for(const s of'tkfcrxbp')this._off(s,.2);this.wn++;const e=this.b.e,H=FSnd.HIT.win-.004,L=[[0,'wr',1,{w:.15}],[H,'wh',1,{to:e,w:0}]],Z=(d,r,g)=>L.push([H+d,'zl',g,{r,p:L.length&1?.3:-.3,w:.25}]),I=(d,r,g)=>L.push([H+d,'pp',g*this._r(.85,1.05),{r:r*this._r(.998,1.002),p:.2,w:.18}]);
    [.5,.75,1,1.26].forEach((r,i)=>I(.05+.016*i,r,1));[[.03,.5,1],[.03,.63,.7],[.42,.75,.8],[.72,.841,.8],[1.02,1,.9],[1.32,1.26,.9],[1.66,1,.8],[1.66,1.5,.8],[1.67,2,.7]].forEach(a=>Z(...a));for(let i=0;i<31;i++){const x=i/30;I(.4+i*.072,i<5?1.5:i<9?1.682:i<13?2:i<18?2.52:2,(.35+.6*Math.min(1,x*2))*(x>.6?1-1.9*(x-.6):1))}this._pu(L)}
  /* 一个人玩破纪录：亮的一小串 */
  rec(){if(!this._big()||this._gap('rc',1))return;this.wn++;const L=[];[1,1.122,1.26,1.5,1.682,2].forEach((r,i)=>{const d=[0,.09,.18,.27,.36,.5][i],p=.25-.1*i;L.push([d,'pp',.6+.08*i,{r,p}],[d,'zl',.35+.06*i,{r:r/2,p:-p,w:.2}])});for(let i=1;i<9;i++)L.push([.5+i*.07,'pp',.7*(1-i/10),{r:i&1?2:2.52,p:-.1,w:.15}]);this._pu(L)}
  /* 所有还在响的长音收掉：盾、慢动作、磨刀、弹回来的呼呼声（底不管） */
  rest(){this._ck();this._us(.06,.05);this._sx(.08);for(const s of'srx')this._off(s,.06)}
  /* 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） */
  stop(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of FSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.sv=null;clearTimeout(this.ts);this._sx(.045);clearTimeout(this.tw)}
  /* 全静：盾、慢动作、底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，撞刀会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of FSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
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
    end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 往前看三毫秒的限幅：太高的尖提早慢慢压下来，不会破，也不会糊 */
    lim=function*(d,th,rel=.07){const H=32,n=d[0].length,m=Math.ceil(n/H),P=new Float32Array(m+4),la=max(1,round(.003*SR/H));for(let b=0;b<m;b++){let p=0;for(const c of d)for(let i=b*H,e=min(n,i+H);i<e;i++){const v=c[i]<0?-c[i]:c[i];if(v>p)p=v}P[b]=p>th?th/p:1;if((b&255)===255)yield}
      const g=new Float32Array(m+1),q=1-exp(-H/SR/rel);let y=1;for(let b=0;b<m;b++){let t=1;for(let j=0;j<=la;j++){const v=P[b+j];if(b+j<m&&v<t)t=v}y=t<y?t:y+(t-y)*q;g[b]=y}g[m]=y;yield;for(let b=m-1;b>=0;b--)for(let j=1;j<la&&b-j>=0;j++){const v=g[b]+(1-g[b])*j/la;if(g[b-j]>v)g[b-j]=v}yield;
      for(const c of d)for(let b=0;b<m;b++){const a=g[b],z=(g[b+1]-a)/H;for(let i=b*H,e=min(n,i+H),j=0;i<e;i++,j++)c[i]*=a+z*j;if((b&255)===255)yield}return d},
    /* 并排的几个版本各自收尾，再弄成听起来一样大声 */
    cut=function*(d,[N,L],fd=.012,q=0){const E=[],P=s=>[round(s*L*SR),min(d[0].length,round((s+1)*L*SR))];for(let s=0;s<N;s++){const[a,b]=P(s);yield*lvl(d,a,b,fd*SR|0,.95,q);let e=1e-9,y=0;for(const c of d)for(let i=a,n=min(b,a+.2*SR);i<n;i++){y+=(c[i]-y)*.12;e+=(c[i]-.6*y)**2}E.push(sqrt(e));yield}const m=min(...E);for(let s=0;s<N;s++){const[a,b]=P(s),g=pow(m/E[s],.9);for(const c of d)for(let i=a;i<b;i++)c[i]*=g;yield}return d},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=FSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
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
    return{SR,rn,U,buf,flt,mode,bank,burst,nw,skin,stick,sub,lvl,lim,end,cut,ev,thud,seg,roam,hall,add,fold}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 收尾：加月夜湖面的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*FSnd.fin(k,d,fd,q,th)}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*qi(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu]of B){const X=k.flt(),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g]of B){const F=k.flt(),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
  /* 首尾接成一圈，听不到接口，左右一样大：只留 D 秒 */
  static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0),N=D*SR|0;for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=d.map(c=>{const r=c.slice(0,N);for(let i=N;i<c.length;i++)r[i-N]+=c[i];return r}),E=[];yield;for(const c of o){let s=1e-9;for(let i=0;i<N;i++){s+=c[i]*c[i];if((i&16383)===16383)yield}E.push(Math.sqrt(s))}for(const h of[0,1]){const g=Math.min(...E)/E[h],c=o[h];for(let i=0;i<N;i++){c[i]*=g;if((i&16383)===16383)yield}}return yield*k.lvl(o,0,N,0,.9,1.2)}
  /* 厚木、厚铜的共振：越高越窄越小 */
  static zuo(k,n,f0,f1,q=9){const U=k.U;return Array.from({length:n},(_,i)=>[f0*Math.pow(f1/f0,(i+U(.2,.8))/n),q*U(.7,1.4),U(.5,1.2)*Math.pow(1-i/n*.75,1.2)])}
  /* 一块铁被连着碰好几下：共振是同一组，每碰一下再推它一把；每次碰的地方不一样，所以每个音推得多大也不一样。C=[[第几秒, 多重]…]，M=[[赫兹, 多大, 几秒散完]…] */
  static*qiao(k,d,t,C,M){const{min,exp,cos,sin}=Math,SR=k.SR,U=k.U,A=d[0],B=d[1]||A,N=A.length;let z=0;for(const[f,a,T]of M){if(f>SR*.45)continue;const p=U(-.55,.55),gl=a*min(1,1-p),gr=d[1]?a*min(1,1+p):0,w=6.28318*f/SR,r=exp(-6.9/(T*SR)),c=cos(w)*r,s=sin(w)*r;let i=(t+C[0][0])*SR|0,x=0,y=0;const i0=i;for(let j=0;j<C.length;j++){x+=C[j][1]*U(.35,1)*(j&&U(0,1)<.5?-1:1);const e=min(N,j<C.length-1?(t+C[j+1][0])*SR|0:i+T*1.1*SR|0);for(;i<e;i++){const q=c*x-s*y;y=s*x+c*y;x=q;A[i]+=y*gl;B[i]+=y*gr}}if((z+=i-i0)>6e4){z=0;yield}}}
  /* 一把钢刀自己的共振：上下弯、左右弯、扭，三组各走各的，不成倍数。f 上下弯最低那个音，T 几秒散完；每个音旁边再贴一个差几赫的（刀不是完全对称），慢慢地拍。大小差不多，没有哪一个特别突出（有的话就变成铃铛了）。回传 [[赫兹, 多大, 几秒]…] */
  static ren(k,f,T,lo=500,hi=15e3){const U=k.U,{pow,min}=Math,L=[];for(let i=1;i<15;i++)L.push(f*pow(2*i+1,2)/9/(1+.006*i*i));const t=f*U(4.9,5.6),l=f*U(7.3,8.2);for(let i=1;i<11;i++)L.push(t*i*(1+.004*i*i));for(const x of[1,2.52,4.31,6.2])L.push(l*x);return L.filter(h=>h>lo&&h<min(hi,k.SR*.43)).flatMap(h=>{h*=U(.975,1.025);const g=U(.55,1),q=T*U(.75,1.2)*pow(min(1,h/1500),.3)/(1+pow(h/5600,1.5));return[[h,g,q],[h+U(1.5,8),g*U(.3,.75),q*U(.75,1)]]})}
  /* 钉死的钢刀在抖：刀柄重，整把上下甩（一秒 fw 下），甩到两头绷紧，音高一点、亮一点；每甩一下，刀身在木头缝里又磕一下（K 磕多重），所以是「嗡嗡嗡」不是「叮」。M=[[赫兹, 多大, 几秒]…] */
  static*dou(k,d,t,M,g,fw,{am=.85,fm=.02,tw=.2,p=0,K=.4,up=.12}={}){const{exp,cos,sin,min}=Math,SR=k.SR,U=k.U,H=32,A=d[0],B=d[1],i0=t*SR|0,kk=[];for(let j=1,u=0;j<16;j++){u+=.5/(fw*(1+up*u/.4))*U(.94,1.06);kk.push([u,K*exp(-u/tw)*U(.5,1)])}let z=0,q=0;for(const[f,a,T]of M){q++;if(f>SR*.45)continue;const n=min(A.length-i0,T*1.3*SR|0),r=exp(-6.9/(T*SR)),h=U(-.5,.5),two=U(0,1)<.7?1:2,pn=p+U(-.3,.3),gl=a*g*min(1,1-pn),gr=a*g*min(1,1+pn),F=fm*2/(1+q);let x=U(0,1)<.5?-1:1,y=0,v=0,w1=0,j=0;for(let i=0;i<n;i+=H){const u=i/SR,e=exp(-u/tw);w1+=6.28318*fw*(1+up*u/.4)*H/SR;if(j<15&&u>=kk[j][0]){x+=kk[j][1]*U(-1,1);j++}const W=cos(w1*two+h),w=6.28318*f*(1+F*e*W)/SR,c=cos(w)*r,s=sin(w)*r,v1=(1-am*(.3+.7*e)*(.5-.5*W))*min(1,(n-i)/n*3),J=min(n,i+H);for(let o=i;o<J;o++){v+=(v1-v)*.03;const m=c*x-s*y;y=s*x+c*y;x=m;A[i0+o]+=y*v*gl;if(B)B[i0+o]+=y*v*gr}}if((z+=n)>4e4){z=0;yield}}}
  /* 「笃」：刀尖碰到「嗒」一下，三四毫秒里一路劈开木头纤维，刀肩顶住——很厚的老木头整块一沉，马上没有。g 多重，r 高低，n 几根纤维 */
  static*du(k,d,t,g,r=1,p=0,n=16){const U=k.U,{pow}=Math,h=t+.0022;k.nw(d,t,.00005,.7*g,{p});k.burst(d,t,.003,5600,3600,.8,.7*g,{a:.00005,p});
    for(let i=0;i<n;i++){const x=(i+U(0,1))/n,u=i<n*.55?t+.0034*x/.55:h+.06*pow((x-.55)/.45,1.7),a=g*(i<n*.55?.4+.7*x:.8*(1-x))*U(.4,1),q=p+U(-.25,.25);k.nw(d,u,U(.00004,.00018),a*.8,{p:q});k.burst(d,u,U(.0015,.006),U(1300,5600),1100,.9,a,{a:.00005,p:q})}yield;
    for(const[u,w,a]of[[0,.0004,1],[.0009,.0011,1.3],[.0031,.0018,1.1]])k.nw(d,h+u,w,a*g,{p});k.burst(d,h,.009,3000,1500,.6,1.3*g,{a:.0001,p});k.burst(d,h,.025,1500,800,.6,1.7*g,{a:.0002,p});k.burst(d,h,.065,740,400,.6,2.6*g,{a:.0005,p});k.burst(d,h,.09,250,130,.6,2.1*g,{a:.001,p});yield;
    for(const[f,a,T]of[[92,1.5,.16],[128,1.6,.15],[176,1.7,.14],[231,1.8,.13],[298,2,.12],[366,2.1,.11],[449,1.9,.098],[548,1.6,.086],[668,1.5,.075],[803,1.4,.066],[968,1.1,.055],[1190,.85,.044],[1470,.62,.035],[1850,.45,.027],[2420,.3,.019]])k.mode(d,h,f*r*U(.955,1.045),a*g*U(.65,1),T*U(.85,1.2),{gl:.14,gt:.007,a:.0005,p:p+U(-.15,.15),c:U(0,1)<.4});yield}
  /* 一直推着一把刀响（刮、磨、抽出来）：沙沙的力气从刀自己的共振里出来，一条一条的，不是白白的「沙」。M=[[赫兹, 多大]…]，Q 多尖，e(x) 多用力，up 最后音高几倍，gr 多粗（一颗一颗） */
  static*mo(k,d,t,T,M,Q,e,{up=1,gr=.5,p=0}={}){const SR=k.SR,U=k.U,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,s=new Float32Array(n);let a=0,A=0,z=0;for(let i=0;i<n;i++){if((i&31)===0)A=e(i/n);a+=(A-a)*.02;const r=k.rn();z=z*.6+(r>1-gr*.12?k.rn()*4:0);s[i]=(r*(1-gr)+z*gr)*a;if((i&8191)===8191)yield}
    let q=0;for(const[f,g]of M){if(f*up>SR*.44)continue;const F=k.flt(),cm=g*Math.sqrt(Q)*.5*Math.pow(4000/f,.5),pn=p+U(-.45,.45),l=cm*Math.min(1,1-pn),r=cm*Math.min(1,1+pn);for(let i=0;i<n;i++){if((i&127)===0)F.set(f*Math.pow(up,i/n),Q);const y=F.bp(s[i]);d[0][i0+i]+=y*l;d[1][i0+i]+=y*r}if((q+=n)>12e3){q=0;yield}}}
  /* 对岸的山应一声：L=[[几秒以后, 多大, 左右]…]，远的闷 */
  static*shan(k,d,L,f=1500){const n=d[0].length,m=new Float32Array(n),q=1-Math.exp(-6.28318*f/k.SR);let a=0,b=0;for(let i=0;i<n;i++){a+=((d[0][i]+d[1][i])*.5-a)*q;b+=(a-b)*q;m[i]=b;if((i&16383)===16383)yield}for(const[t,g,p]of L)yield*k.add(d,m,t,g*Math.min(1,1-p),g*Math.min(1,1+p))}
  /* 火花：一片「嘶」，夹着一颗一颗炸开的小点，越来越稀 */
  static*huo(k,d,t,g,T,n=120){const U=k.U,{pow}=Math;for(const p of[-.4,.4]){k.burst(d,t,T,8200,6200,.7,.55*g,{a:.001,p});yield}for(let i=0;i<n;i++){const x=(i+U(0,1))/n,u=t+T*3.4*pow(x,2.7),a=g*pow(U(0,1),2.4)*pow(1-x,1.2)*1.2,p=U(-.9,.9);k.nw(d,u,.00003,a*.9,{p});k.burst(d,u,U(.0008,.004),U(5200,11500),5200,.9,a*.9,{a:.00004,p});if(i%14===13)yield}}
  /* 一颗玻璃渣掉下来：弹几下，越弹越快、越轻；薄玻璃的音又高又短，不成倍数 */
  static*zha(k,d,t,f,g,p,T){const U=k.U,e=d[0].length/k.SR-.05,M=[1,1.58,2.24,2.9,3.73].map(x=>[f*x*U(.95,1.05),U(.35,1)/x,T*U(.6,1.3)/Math.sqrt(x)]);let h=U(.05,.11);for(let i=0;i<4&&t<e;i++){k.nw(d,t,.00003,g*.9,{p});k.burst(d,t,.0025,U(6500,10500),5200,.8,g*.7,{a:.00004,p});for(const[q,a,D]of M)k.mode(d,t,q,g*a*U(.2,1)*.6,D,{a:.0001,p,c:U(0,1)<.5});t+=h;h*=U(.5,.75);g*=U(.35,.6)}yield}
  /* 水面上一个气泡「啵」：气泡缩回去，音往上滑。f 几赫，T 几秒 */
  static pao(k,d,t,f,g,T,p=0){k.mode(d,t,f,g,T,{gl:-.35,gt:T*.35,a:.0012,p})}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 月夜的湖：空旷，水面先弹一下，远处的山再应一声，慢慢散掉 */
    *ir(k){const sr=k.SR,T=2.2,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*2600/sr),p=1-exp(-6.28*260/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*3.4)+a*.5*exp(-t*3)+(x-b)*.25*exp(-t*9))*(1-exp(-t/.08))*.5;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.011,1],[.019,.6],[.034,.4],[.31,.5],[.335,.35]]:[[.0095,1],[.022,.6],[.037,.4],[.32,.5],[.352,.35]]){const i0=t*sr|0,w=sr*(t>.2?.004:.0006);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.2?.2:.6);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 夜风：很低，慢慢地来、慢慢地走 */
    *wi(k){const D=8,d=yield*FSnd.qi(k,8.8,[[105,.8,1,.2,1.5],[225,1,.8,.25,2.5],[480,1.4,.32,.3,4],[1100,1.6,.03,.35,6]],.5);return yield*FSnd.quan(k,d,D)},
    /* 湖水轻轻拍着木架：一小股水漫上来，里面几个气泡「啵」，再退下去 */
    *wv(k){const U=k.U,D=9.1,d=yield*FSnd.qi(k,9.7,[[620,.6,.07,.3,3],[1700,.7,.03,.3,4]],.5);let t=.15;while(t<D-.3){const g=U(.35,1),p=U(-.7,.7),T=U(.5,.95);yield*FSnd.feng(k,d,t,T,[[290,500,1.1,.45*g],[800,1250,1.1,.17*g],[2300,3300,1,.035*g]],x=>pow(sin(3.1416*pow(x,.55)),2),p);for(let i=0;i<13;i++){const u=t+T*U(.1,1.15);FSnd.pao(k,d,u,U(330,1150),(.06+.5*pow(U(0,1),2.5))*g,U(.025,.06),p+U(-.3,.3))}yield;t+=U(.9,2.1)}return yield*FSnd.quan(k,d,D)},
    /* 远处草里的虫子：好几只，远近不一样，各叫各的 */
    *ic(k){const U=k.U,SR=k.SR,D=6.3,d=k.buf(6.9,2),e=d[0].length/SR-.1,
        /* 翅膀刮一下：一小截很窄的音，尾巴低一点点 */ji=(t,f,g,T,p)=>{const i0=t*SR|0,n=T*SR|0,w=6.28318/SR,gl=g*min(1,1-p),gr=g*min(1,1+p);let ph=U(0,6),a=0;for(let i=0;i<n;i++){const x=i/n;ph+=w*f*(1.012-.03*x);a+=(k.rn()-a)*.08;const y=sin(ph)*sin(3.1416*pow(x,.7))*(1+1.6*a);d[0][i0+i]+=y*gl;d[1][i0+i]+=y*gr}};
      for(let q=0;q<9;q++){const s=q<5?0:q<7?1:2,f=[U(4150,5000),U(3000,3400),U(6200,7300)][s],p=U(-.95,.95),g=[.5,.07,.12][s]*pow(U(.3,1),1.6),pr=[U(.021,.028),U(.02,.024),U(.034,.05)][s],on=pr*[.62,.8,.45][s];let t=U(0,.6);while(t<e){const m=[U(3,5.9)|0,U(40,90)|0,U(10,26)|0][s];for(let j=0;j<m&&t<e;j++){ji(t,f*U(.997,1.003),g*U(.7,1)*(s?min(1,j/8+.2)*min(1,(m-j)/8):[.55,.85,1,1,1][min(4,j)]),on,p);t+=pr*U(.96,1.04);if(j%24===23)yield}t+=[U(.28,.75),U(.6,1.5),U(.4,1.4)][s];yield}}
      /* 隔着一大片湖水传过来：糊的比清楚的多 */const m=new Float32Array(d[0].length);for(let i=0;i<m.length;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;const h=yield*k.hall(m,m.length/SR,.55,.2);for(const c of[0,1])for(let i=0;i<m.length;i++){d[c][i]=d[c][i]*.6+h[c][i]*.7;if((i&8191)===8191)yield}return yield*FSnd.quan(k,d,D)},
    /* 大盾在转：几百斤的木头压着铜轴，轴在槽里黏一下滑一下，低低的「呜——呜——」；转到不平的地方「咕咚」一下 */
    *ax(k){const U=k.U,SR=k.SR,D=5.2,d=k.buf(5.7,2);for(const[f,q,g]of[[63,3,.42],[121,4,.4],[228,4.5,.34],[410,4,.2],[820,3,.09]])for(const c of[0,1]){const F=k.flt(),w=k.roam(2.6),x=d[c],G=g*sqrt(SR/2/(1.57*f/q))*.62;let a=0,A=0;F.set(f*U(.985,1.015),q);for(let i=0;i<x.length;i++){if(i%24===0)A=G*exp(.5*w());a+=(A-a)*.02;x[i]+=F.bp(k.rn())*a;if((i&4095)===4095)yield}yield}
      const w=k.roam(1.5),w2=k.roam(9);yield*k.stick(d,0,5.7,x=>84*(1+.09*sin(6.283*8.77*x)+.07*w()),x=>16*(.3+.7*pow(.5+.5*sin(6.283*8.77*x-1.2),1.5))*exp(.3*w2()),[[168,6,1],[214,7,1.1],[297,7,1.1],[389,7,.9],[533,8,.7],[742,8,.42],[1090,7,.22],[1640,6,.1]],{j:.24});
      for(let i=0;i<9;i++){const t=.09+.65*i+U(-.03,.03),g=U(.35,.8),p=U(-.3,.3);if(t>5.5)break;k.thud(d,t,.42*g,U(.95,1.15),.12,p);k.thud(d,t+U(.07,.1),.24*g,U(1.2,1.4),.08,p);k.burst(d,t,.03,620,380,.8,.5*g,{a:.002,p});yield}return yield*FSnd.quan(k,d,D)},
    /* 木头吱嘎：压到的地方「嘎——」一下，隔一会儿又一下 */
    *ck(k){const U=k.U,D=6.7,d=k.buf(7.2,2);let t=.1;while(t<D-.3){const L=U(.16,.5),a=U(34,70),b=a*U(.6,1.8),g=.25+.75*pow(U(0,1),1.5),p=U(-.4,.4);yield*k.stick(d,t,L,x=>a*pow(b/a,x)*(1+.25*sin(9*x)),x=>g*pow(sin(3.1416*pow(x,.6)),.8),FSnd.zuo(k,11,210,2300,12),{j:.3,p,up:U(.9,1.15)});if(U(0,1)<.35){k.thud(d,t+L*U(.4,1),.12*g,U(1.2,1.7),.07,p)}t+=L+U(.15,1.5)}return yield*FSnd.quan(k,d,D)},
    /* 按钮：刀尖点一下硬木 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.00008,.8);k.burst(d,t,.004,4200,2600,.8,.7,{a:.0001});k.burst(d,t,.02,1100,700,.9,.7,{a:.0004});for(const[f,a,T]of[[610,.6,.03],[930,.8,.028],[1420,.6,.02],[2250,.35,.014]])k.mode(d,t,f*U(.96,1.04),a*.5,T,{a:.0002});for(const[f,a,T]of[[3150,.1,.07],[5230,.07,.05],[7900,.05,.03]])k.mode(d,t,f*U(.98,1.02),a,T,{a:.0002})})},
    /* 抽谁先：小刀点在木头上「嗒」；抽中，重重一把钉下去 */
    *tt(k){const U=k.U;return yield*k.ev('tt',1,.03,1.5,function*(d,t){yield*FSnd.du(k,d,t,.7,U(1.7,1.85));yield*FSnd.dou(k,d,t,[[1180,.1,.12],[2740,.08,.1],[4900,.05,.07]].map(([f,a,T])=>[f*U(.97,1.03),a,T]),1,U(40,50));yield*k.lim(d,.6,.03)})},
    *dw(k){const U=k.U,d=k.buf(1.3,2);yield*FSnd.du(k,d,.001,1,1);yield*FSnd.dou(k,d,.002,FSnd.ren(k,300,.7).map(m=>[m[0],m[1]*.09,m[2]]),1,29);k.thud(d,.001,.6,1,.1);return yield*FSnd.fin(k,d,.4,1.6,.6)},
    /* 换画面：绸带一甩，薄薄一片风 */
    *sw(k){const d=k.buf(.6,2);yield*FSnd.feng(k,d,0,.5,[[300,1500,.8,.5],[900,3600,.8,.45],[2400,6500,.9,.2]],x=>pow(sin(3.1415*pow(x,.62)),1.5));for(let i=0;i<40;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,5200),2400,2,k.U(.08,.3)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%20===19)yield}return yield*k.end(d,.06)},
    /* 牌子：檀木牌放下来，绸带擦一下 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.6,function*(d,t){for(const[u,g]of[[0,1],[U(.05,.07),.3]]){k.thud(d,t+u,.6*g,1.3,.07);k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.012,2100,1100,.7,.7*g,{a:.0004});for(const[f,a,T]of[[236,.9,.1],[318,.9,.1],[421,1,.09],[566,.9,.08],[742,.8,.065],[985,.6,.05],[1340,.4,.035]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0005,c:U(0,1)<.5});yield}k.burst(d,t+.01,.12,2600,4200,.9,.16,{a:.03})})},
    /* 插着的刀划过去：很轻的「唰」 */
    *ps(k){const U=k.U;return yield*k.ev('ps',2,.012,0,function*(d,t){const T=U(.056,.072),f=U(.9,1.12),e=x=>pow(sin(3.1416*pow(x,.75)),2.2);yield*FSnd.feng(k,d,t,T,[[2500*f,1750*f,2,1],[4900*f,3500*f,1.8,.4],[1150*f,840*f,1.6,.35]],e)})},
    /* 换一把刀：刀身贴着鞘口滑出来「锃——」，口子一离开，整把刀亮一下；绸带跟着一抖 */
    *rd(k){const U=k.U;return yield*k.ev('rd',2,.12,1.2,function*(d,t,s){const T=.086,r=[1,1.06,.95][s],M=FSnd.ren(k,330*r,.36,1900),e=x=>pow(x,.9)*min(1,(1-x)*8);yield*FSnd.mo(k,d,t,T+.012,M.filter((m,i)=>i%2===0),30,x=>.75*e(x),{up:1.3,gr:.6});yield*FSnd.feng(k,d,t,T+.012,[[3600*r,7800*r,1.6,.3]],e);k.nw(d,t+T,.00004,.6);
      yield*FSnd.qiao(k,d,t+.004,[[0,.12],[T*.35,.2],[T*.7,.35],[T,1],[T+.006,.3]],M.map(m=>[m[0],m[1]*.12*min(1,m[0]/3600),m[2]]));/* 绸带一抖 */for(let i=0;i<11;i++)k.burst(d,t+T+.012+i*.0125+U(0,.006),U(.005,.011),U(700,2300),1000,1.3,.26*(1-i/13)*U(.5,1),{a:.002,p:U(-.4,.4)})})},
    /* 甩出去：「嗖」 */
    *th(k){const U=k.U;return yield*k.ev('th',2,.05,1.1,function*(d,t,s){const r=[1,1.1,.91,1.05][s],T=.187,e=x=>min(1,x*48)*pow(1-x,1.15)*(1+.22*sin(75*x+s));for(const p of[-.2,.2])yield*FSnd.feng(k,d,t,T,[[3700*r,860*r,1.9,1.1],[7200*r,2300*r,1.5,.36],[980*r,340*r,1.3,.5]],e,p);yield*FSnd.feng(k,d,t,T,[[2900*r,1050*r,9,.16]],e)})},
    /* 「笃！」加刀身嗡嗡抖 */
    *st(k){const U=k.U;return yield*k.ev('st',2,.15,1.3,function*(d,t,s){const r=[1,.94,1.06,.97,1.09,.91,1.03][s],f=[312,286,334,301,347,274,322][s];yield*FSnd.du(k,d,t,1,r);yield*k.lvl(d,0,d[0].length,0,.9,2.4);
      yield*FSnd.dou(k,d,t+.0022,[[1,.5,.5],[2.76,.62,.46],[3.9,.55,.42],[5.4,1,.42],[7.3,.7,.36],[8.93,.9,.33],[11.2,.6,.28],[13.3,.7,.25],[18.6,.45,.2],[24.8,.35,.16],[31.9,.22,.12]].map(([x,a,T])=>[f*x*U(.975,1.025),a*U(.75,1),T*U(.9,1.1)]),.23,U(21,26));yield*k.lim(d,.62,.012)})},
    /* 旁边那把刀跟着响 */
    *nb(k){const U=k.U;return yield*k.ev('nb',2,.25,0,function*(d,t,s){const f=[372,405,349][s];yield*FSnd.dou(k,d,t,[[2.76,.6,.75],[3.9,.6,.7],[5.4,1,.66],[7.3,.8,.55],[8.93,.9,.5],[11.2,.7,.4],[13.3,.6,.34],[18.6,.4,.24]].flatMap(([x,a,T])=>[[f*x*U(.98,1.02),a*U(.7,1),T],[f*x*U(1.022,1.03),a*.5,T*.8]]),.3,[35,38,32][s],{am:.6,fm:.008,p:s&1?.3:-.3})})},
    /* 今局最近：底下再沉一下 */
    *dp(k){const d=k.buf(.7,2);yield*k.sub(d,0,.6,54,58,.045,1.6,.085,.002,.55);for(const p of[-.2,.2])k.burst(d,0,.16,300,150,.7,1.6,{a:.002,p});yield;for(const[f,a,T]of[[108,1,.2],[163,1,.17],[244,.8,.14],[352,.5,.11]])k.mode(d,0,f,a*.5,T,{gl:.1,gt:.012,a:.001});return yield*k.end(d,.2,1.6)},
    /* 慢动作：「呜——」整个沉下去，只剩很细的风；一下心跳「噗、通」 */
    *sl(k){const SR=k.SR,d=k.buf(1.1,2),n=d[0].length;for(const c of[0,1]){const F=[[1,5,3],[2.03,6,2],[3.1,6,1.3],[5.2,3,.7]].map(([m,q,g])=>[k.flt(),m,q,g]),x=d[c],w=k.roam(5);let g0=1;for(let i=0;i<n;i++){const t=i/SR;if((i&31)===0){const f=(62+330*exp(-t/.12))*(1+.02*w());for(const[X,m,q]of F)X.set(f*m,q);g0=sqrt(SR/2/(1.57*f/5))*.2}const e=min(1,t/.012)*exp(-t/.115)*g0;let y=0;for(const[X,,,g]of F)y+=X.bp(k.rn())*g;x[i]+=y*e;if((i&1023)===1023)yield}}yield*k.sub(d,.01,.5,40,70,.12,1.4,.12,.03,.5);
      const w=yield*FSnd.qi(k,1.1,[[2300,2.6,.03,.12,5],[880,2.2,.026,.12,3]],.25);for(const h of[0,1])for(let i=0;i<n;i++)d[h][i]+=w[h][i]*min(1,max(0,(i/SR-.1)/.25));yield;for(const[u,g,r]of[[.165,1,1],[.295,.7,1.16]]){for(const[f,a,T]of[[57,.8,.2],[116,.65,.16],[181,.8,.12],[268,.9,.1],[392,.75,.07]])k.mode(d,u,f*r,a*g*.34,T/r,{gl:.45,gt:.025,a:.006});k.burst(d,u,.05,560*r,320*r,.9,.55*g,{a:.006})}return yield*k.end(d,.2)},
    /* 钢磨钢「嘶——」 */
    *sc(k){const U=k.U;return yield*k.ev('sc',2,.08,1.1,function*(d,t,s){const r=[1,1.07][s],e=x=>pow(sin(3.1416*pow(x,.75)),.7)*(1+.3*sin(31*x+s)),M=[...FSnd.ren(k,262*r,1,1900,11500),...FSnd.ren(k,297*r,1,2300,12500)].filter((m,i)=>i%2===0);yield*FSnd.mo(k,d,t,.375,M,90,e,{up:1.1,gr:.55});for(const p of[-.25,.25])yield*FSnd.feng(k,d,t,.375,[[4300*r,6900*r,1.4,.1],[8200*r,10400*r,1.4,.09]],e,p)})},
    /* 指甲弹刀身「叮」 */
    *nr(k){const U=k.U;return yield*k.ev('nr',2,.3,0,function*(d,t,s){const f=[1.0,1.12][s],T=[.42,.62][s];k.nw(d,t,.00004,.35);k.burst(d,t,.003,7000,4800,.8,.3,{a:.00005});for(const[x,a,q]of[[2130,.26,.9],[2143,.2,.8],[2870,.3,.7],[3380,.46,.85],[3397,.3,.7],[4720,.55,.75],[4761,.3,.6],[5890,.5,.6],[5921,.3,.5],[7460,.4,.45],[9380,.28,.32],[11300,.18,.22]]){k.mode(d,t,x*f*U(.995,1.005),a*.4*U(.8,1),T*q,{a:.0002,p:U(-.35,.35),c:U(0,1)<.5});yield}})},
    /* 撞刀「锵！！！」：全场最重。两把钢刀刃口对刃口，头一毫秒里碰了三四下，还要再磕几下才分开；两把各响各的，差一点点的音互相拍；火花嘶嘶地炸；底下一震；对岸的山过一会儿才应 */
    *cl(k){const U=k.U,SR=k.SR,H=FSnd.HIT.clash-.004,d=k.buf(3.9,2),e=k.buf(3.8,2),C=[[0,1],[.0004,.8],[.0011,.8],[.0026,.65],[.0054,.55],[.0103,.45],[.0171,.36],[.0285,.26],[.047,.15]],M=[],W=f=>.22*exp(-pow(Math.log2(f/2700)/2,2))*(f<1500?1.25:1);
      for(const[f,T,g]of[[258,4.6,1],[281,4.2,1],[197,3.6,.7]])for(const[h,a,q]of FSnd.ren(k,f,T,480,14500)){const l=U(0,1)<.38;M.push([h,a*g*W(h)*(l?.8:1.15),l?q:q*.36])}  // 多半的音很快散掉，剩几个一直亮着
     for(let i=0;i<220;i++){const h=300*pow(48,(i+U(0,1))/220);M.push([h,U(.4,1)*(h<1500?.15:.09*W(h)/.22),U(.06,.4)*pow(3000/h,.35)])}yield*FSnd.qiao(k,e,0,C,M);
      /* 盾上别的刀、金边也跟着响，晚一点点才涨起来 */yield*k.bank(e,0,Array.from({length:46},(_,i)=>{const h=820*pow(7,(i+U(0,1))/46);return[h,U(.5,1)*.13*W(h)/.22,U(2.4,3.6)/(1+pow(h/5200,1.5)),U(.012,.06),U(-.9,.9),U(.5,5),U(.1,.5)]}));
      for(const[u,g]of C){const p=U(-.25,.25);k.nw(e,u,.00003,3.4*g,{p});k.nw(e,u,.00009,1.8*g,{p});k.burst(e,u,.0045,9500,6000,.6,2*g,{a:.00004,p});k.burst(e,u,.016,4200,2600,.55,2.3*g,{a:.00006,p});k.burst(e,u,.035,1900,1000,.6,1.5*g,{a:.0001,p});yield}
      yield*FSnd.mo(k,e,.008,.26,FSnd.ren(k,269,1,1900,12000).filter((m,i)=>i%2===0),70,x=>1.3*pow(1-x,1.5)*min(1,x*14),{up:1.05,gr:.6});yield*FSnd.huo(k,e,.0008,3,.42,360);yield*k.lvl(e,0,e[0].length,.3*SR|0,.95);yield*k.lim(e,.36,.04);yield*k.lvl(e,0,e[0].length,.3*SR|0,.95);
      {const b=k.buf(1,2);k.thud(b,0,1.7,.9,.2);k.nw(b,0,.0012,1.8);for(const p of[-.3,.3]){k.burst(b,0,.26,360,190,.6,2.6,{a:.0008,p});yield;k.burst(b,0,.13,820,420,.6,2.2,{a:.0004,p});yield}yield*k.sub(b,0,.6,46,74,.04,2,.13,.0012,.9);yield*k.lvl(b,0,b[0].length,.4*SR|0,.95,1.8);yield*k.add(e,b,0,.52)}
      yield*k.add(d,e,H,1);yield*FSnd.shan(k,d,[[.36,.09,-.5],[.55,.07,.6],[.83,.05,-.2]]);yield*FSnd.dian(k,d,.18,3,1,1.9,.5);yield*k.lim(d,.6,.02);yield*k.lvl(d,0,d[0].length,SR,.95);
      /* 头几十毫秒最重，后面让下来 */for(const c of d)for(let i=0,n=c.length;i<n;i++){const u=i/SR-H;if(u>.02)c[i]*=.76+.24*exp(-(u-.02)/.09);if((i&8191)===8191)yield}return d},
    /* 老虎低吼 */
    *ro(k){const SR=k.SR,S=k.seg,sec=2.1,d=k.buf(sec,2),n=1.42*SR|0,a=[k.roam(3),k.roam(9),k.roam(28)],jt=k.roam(6),dp=S([[0,0],[.1,.15],[.3,.5],[.8,.72],[1.3,.8]]),gf=S([[0,36],[.3,33],[.9,26],[1.4,19]]),A=S([[0,0],[.01,.55],[.045,.85],[.11,1],[.4,.92],[.75,.66],[1,.4],[1.2,.17],[1.38,0]]);let ph=0;
      const y=yield*k.fold(n,{f:S([[0,62],[.05,80],[.12,92],[.4,79],[.8,60],[1.1,46],[1.4,35]]),w:()=>.035*(a[0]()+.7*a[1]()+.9*a[2]()),Q:S([[0,.78],[.12,.88],[.5,.8],[.9,.7],[1.3,.66]]),ps:S([[0,2],[.06,3.4],[.5,3],[.95,1.7],[1.3,.7]]),a0:.065,nz:S([[0,.5],[.12,.3],[.7,.34],[1.2,.6]]),nb:S([[0,.03],[.05,.01],[1,.012],[1.2,.05],[1.4,0]]),
        a:t=>{ph+=6.28318*gf(t)*(1+.18*jt())*32/SR;return A(t)*(1-dp(t)*pow(.5-.5*cos(ph),.8))},F:[[S([[0,310],[.09,540],[.45,470],[.9,340],[1.3,260]]),85],[S([[0,800],[.09,1080],[.45,940],[.9,750],[1.3,640]]),130],[S([[0,1550],[.1,1850],[.9,1550]]),200],[2550,280],[3450,400]]});let q=1e-9;for(const v of y)q=max(q,abs(v));q=3.2/q;yield;for(let i=0;i<n;i++){y[i]=tanh(y[i]*q);if((i&4095)===4095)yield}yield;
      for(const[t,l,r]of[[0,1,1],[.0097,.2,.05],[.0141,.05,.2],[.0213,-.12,.07],[.0277,.06,-.12]]){const i0=t*SR|0;for(let i=0;i<n;i++){d[0][i0+i]+=y[i]*l;d[1][i0+i]+=y[i]*r}yield}k.burst(d,.012,.09,2600,1100,.6,.5,{a:.006});yield*k.add(d,yield*k.hall(y,sec,2),0,.22);return yield*FSnd.fin(k,d,.5,1.3,.6)},
    /* 飞刀打着转弹回来：一圈一声「呼」，越来越近、越来越快 */
    *sb(k){const SR=k.SR,D=.62,d=k.buf(D,2),n=d[0].length,A=k.flt(),B=k.flt(),C=k.flt(),W=k.flt();let ph=.42,e=0,p=0,c=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;ph+=(5+11.5*x*x)*32/SR;c=.5-.5*cos(6.283*ph);const s=c*c*(.4+.6*c);A.set(190+420*s+260*x,1.5);B.set(560+900*s+800*x,1.2);C.set(2100+1900*s+1500*x,.9);W.set((1250+900*s)*(1+.5*x),12);e=(.05+.95*s)*(.07+.93*pow(x,1.9))*min(1,(1-x)*60,x*30);p=.35*sin(6.283*ph)*(1-x);if((i&1023)===992)yield}const r=k.rn(),y=(A.bp(r)*2.8+B.bp(r)*1.25+C.bp(r)*.45+W.bp(r)*.8)*e;d[0][i]=y*(1-p);d[1][i]=y*(1+p)}return yield*k.end(d,.008,1.4)},
    /* 插进手机屏幕「哐！」 */
    *gl(k){const U=k.U,SR=k.SR,d=k.buf(2,2),e=k.buf(.8,2),t=.006;for(const[u,w,g]of[[0,.00004,2.6],[.0004,.0001,2.2],[.0013,.0003,2],[.0031,.0008,1.8],[.0062,.0012,1.3]])k.nw(e,u,w,g,{p:U(-.15,.15)});k.burst(e,0,.009,7600,4600,.55,2.4,{a:.00004});k.burst(e,0,.045,3000,1500,.55,2.1,{a:.0001});k.burst(e,0,.12,900,380,.6,2.6,{a:.0004});yield;k.thud(e,0,2,1.05,.13);
      for(let i=0;i<34;i++){const f=330*pow(24,(i+U(0,1))/34);k.mode(e,0,f,U(.3,1)*.42*pow(900/max(900,f),.5),U(.05,.13)*pow(1200/f,.35),{a:.0001,p:U(-.4,.4),c:i&1});if(i%6===5)yield}yield;yield*k.sub(e,0,.4,56,74,.03,2,.1,.001,.8);yield*k.lvl(e,0,e[0].length,.2*SR|0,.95);yield*k.lim(e,.36,.05);yield*k.add(d,e,t,1);
      /* 裂缝一路「喀啦啦」跑开：先两边，隔一下又一条 */for(const[t0,D,n,g,p0,p1]of[[.004,.1,56,.75,0,.95],[.035,.13,54,.7,0,-.95],[.21,.15,34,.42,.25,.8],[.47,.1,16,.22,-.3,-.7]]){k.nw(d,t+t0,.00006,1.1*g,{p:p0});for(let i=0;i<n;i++){const x=(i+U(0,1))/n,u=t+t0+D*pow(x,1.2),a=g*(1-.6*x)*(.2+.9*pow(U(0,1),1.6)),p=p0+(p1-p0)*x+U(-.1,.1),f=U(1500,6400);k.nw(d,u,U(.00003,.0001),a,{p});k.burst(d,u,U(.002,.006),f*1.5,f,.8,a*1.1,{a:.00005,p});if(i%8===7)yield}}
      /* 玻璃渣：大的先掉、小的后掉，每颗自己弹几下，越弹越快 */for(let i=0;i<34;i++){const x=(i+U(0,1))/34,big=U(0,1)<.3,f=big?U(1500,2900):U(3000,7800);yield*FSnd.zha(k,d,t+.07+.95*pow(x,1.25),f,(big?.42:.3)*(1-.75*x)*(.25+pow(U(0,1),1.6)),U(-.9,.9),big?.09:.05)}
      yield*FSnd.dou(k,d,t+.002,[[1,.8,.6],[2.76,1,.55],[3.9,.6,.45],[5.4,1,.42],[7.3,.6,.36],[8.93,.7,.32],[13.3,.5,.24]].map(([x,a,T])=>[296*x*U(.98,1.02),a,T]),.2,27);yield*FSnd.dian(k,d,.1,.7,.5,2,.42);return d},
    /* 刀断成两截 */
    *sn(k){const U=k.U,d=k.buf(1.5,2),N=(r,T)=>FSnd.ren(k,r,T,1000).map(m=>[m[0],m[1]*.15,m[2]]);for(const[u,g]of[[0,1],[.0007,.8],[.0021,.6],[.0048,.35]]){k.nw(d,.0005+u,.00003,2.4*g);k.burst(d,.0005+u,.004,9000,5600,.6,1.5*g,{a:.00004});k.burst(d,.0005+u,.014,3800,2100,.6,1.3*g,{a:.00007})}k.burst(d,0,.045,1000,520,.7,1.9,{a:.0004});k.thud(d,0,.5,1.5,.05);yield;yield*FSnd.qiao(k,d,.0005,[[0,1],[.0009,.6],[.0026,.4]],[...N(465,1),...N(610,.8)]);
      /* 断的那截在盾上磕一下「当」，转着飞走，越飞越远 */yield*FSnd.qiao(k,d,.19,[[0,.8],[.0016,.6],[.0061,.45],[.0142,.3]],N(385,.55));k.nw(d,.19,.00006,1);k.burst(d,.19,.03,1500,800,.7,.9,{a:.0002});let t=.235,i=0;while(t<1.15){const x=(t-.235)/.9;yield*FSnd.feng(k,d,t,.055+.02*x,[[1900-600*x,2900-900*x,1.2,1*(1-x)],[4200-1300*x,5600-1900*x,1.2,.6*(1-x)]],x=>pow(sin(3.1416*x),2),min(.9,.1+x));t+=.066+.03*x;i++}return yield*k.end(d,.3,1.5)},
    /* 掉进水里「噗通」：先拍一下水面，坑合起来「通」，水珠掉回来 */
    *sp(k){const U=k.U;return yield*k.ev('sp',2,.25,1.5,function*(d,t,s){const z=[.35,.7,1][s];for(const p of[-.25,.25]){k.burst(d,t,.022+.02*z,2400-900*z,800,.6,.9,{a:.0012,p});k.burst(d,t,.06+.09*z,900-300*z,380,.55,1.2*z+.2,{a:.004,p});
        /* 水花撑开、掉回来「哗」 */const w=k.roam(45);yield*FSnd.feng(k,d,t+.02+.05*z,.32+.55*z,[[1350,820,.7,.17*z+.07],[3700,2300,.7,.14*z+.06]],x=>pow(sin(3.1416*pow(x,.42)),1.7)*exp(.9*w()),p*2)}
      /* 水坑合起来「通」：一个大气泡，音往上滑；旁边跟着几个小的 */const u=t+.03+.06*z;for(const[q,g,h]of[[1,1,0],[1.52,.6,.011],[2.3,.45,.021],[.74,.4,.03]])k.mode(d,u+h*(.5+z),(340-160*z)*q,1.05*g*(.45+.55*z),(.09+.07*z)/sqrt(q),{gl:-.42,gt:.035+.03*z,a:.007});yield;
      /* 小气泡、水珠，越来越稀 */const n=44+120*z|0;for(let i=0;i<n;i++){const x=(i+U(0,1))/n,v=t+.03+(.4+.62*z)*pow(x,1.4)+U(0,.02),a=(1-.8*x)*(.12+pow(U(0,1),2.4)),p=U(-.85,.85);if(i&1)FSnd.pao(k,d,v,U(560,3300)*(1.15-.35*z*(1-x)),.55*a,U(.008,.03),p);else k.burst(d,v,U(.003,.014),U(1900,7600),2400,.8,.8*a,{a:.0006,p});if(i%10===9)yield}})},
    /* 一把刀碰一下别的铁 */
    *kn(k){const U=k.U;return yield*k.ev('kn',2,.1,1.2,function*(d,t,s){for(const[u,g]of[[0,1],[U(.0015,.004),.5]]){k.nw(d,t+u,.00003,1.1*g);k.burst(d,t+u,.004,8000,4800,.7,.9*g,{a:.00004})}yield*FSnd.qiao(k,d,t,[[0,1],[U(.002,.004),.5],[U(.008,.02),.3]],FSnd.ren(k,U(300,520),U(.25,.4),1300).map(m=>[m[0],m[1]*.12,m[2]]))})},
    /* 「撞刀！」：手捂着的闷锣 */
    *bd(k){const U=k.U,SR=k.SR,d=k.buf(1.5,2),M=[];for(const[f,a]of[[151,1],[173,.8],[206,.9],[238,1],[271,.7],[313,.9],[362,.8]])M.push([f,a*.5,1.3,.012,U(-.3,.3),6.5,.5]);for(let i=0;i<80;i++){const f=390*pow(9,(i+U(0,1))/80),h=f/1000;M.push([f,U(.5,1)*.34/(1+pow(h/1.1,1.4)),1.5/(1+h*1.1),.002+.025*h,U(-.5,.5),U(5,9),U(.2,.6)])}
      /* 敲完手捂上去，音往下塌，边上那条缝「嘎嘎」地抖 */yield*k.bank(d,.002,M,.3,.3);k.burst(d,.002,.05,560,280,.7,1.8,{a:.0008});k.burst(d,.002,.014,1900,1000,.7,1,{a:.0003});yield;for(const x of d){const F=k.flt();for(let i=0;i<x.length;i++){if((i&63)===0)F.set(5200*pow(.32,min(1,max(0,(i/SR-.09)/.3))),.8);x[i]=F.lp(x[i]);if((i&4095)===4095)yield}}yield*k.lvl(d,0,d[0].length,0,.9);yield*k.stick(d,.03,.75,x=>74-30*x,x=>6*pow(1-x,1.1)*min(1,x*8),FSnd.zuo(k,10,420,2500,6),{j:.35,up:.7});return yield*k.end(d,.3,1.5)},
    /* 木鱼：空心的硬木 */
    *mu(k){const U=k.U;return yield*k.ev('mu',1,.05,2.2,function*(d,t,s){k.nw(d,t,.0002,1);k.burst(d,t,.007,2800,1500,.7,.8,{a:.0001});for(const[f,a,T]of[[255,.6,.07],[548,.8,.07],[655,1.1,.095],[731,.8,.075],[1010,1.1,.065],[1175,.7,.05],[1490,.8,.045],[2280,.45,.028],[3400,.25,.018]])k.mode(d,t,f*[1,.985,1.012][s],a*.6,T,{gl:.06,gt:.01,a:.0003});k.burst(d,t,.04,760,560,1.5,.7,{a:.0005})})},
    /* 飞刀王：十几把刀一把一把拔出来「锃、锃、锃」，在空中越转越快、越来越高，.75 秒一下子没有 */
    *wr(k){const U=k.U,SR=k.SR,d=k.buf(.9,2),n=.775*SR|0;for(let i=0;i<13;i++){const t=.003+.33*pow(i/13,.85),p=(i&1?1:-1)*U(.1,.85),r=.78+.045*i,g=.55+.03*i;yield*FSnd.feng(k,d,t,.055,[[2300*r,5400*r,1.2,.4*g]],x=>x*min(1,(1-x)*8),p);k.nw(d,t+.05,.00004,.5*g,{p});yield*FSnd.qiao(k,d,t+.05,[[0,g],[.004,.4*g]],FSnd.ren(k,290*r,.45,1600,9500).map(m=>[m[0],m[1]*.075,m[2]]))}
      /* 一圈刀在空中转：一把一把扫过去，越扫越快连成一片；刀身的音一路往上爬 */const R=[1,1.47,2.02,2.71,3.58,4.63].map(m=>[m,k.flt(),k.flt()]),A=k.flt(),B=k.flt();let ph=0,e=0,p=0,g=0;for(let i=0;i<n;i++){const x=i/n;if((i&31)===0){const f=1050*pow(2.6,x*x);for(const[m,F,Q]of R){F.set(f*m,38);Q.set(f*m*1.006,38)}A.set(1300*pow(4,x),1.2);B.set(3600*pow(2.4,x),1.4);ph+=(9+40*x*x)*32/SR;const s=sin(6.28318*ph);e=pow(x,1.7)*min(1,(1-x)*22)*(.62+.38*s);p=.6*(1-x)*sin(3.1416*ph);if((i&1023)===992)yield}const r=k.rn(),q=k.rn();let y=(A.bp(r)*1.1+B.bp(r)*.8)*e,z=(A.bp(q)*1.1+B.bp(q)*.8)*e;for(const[m,F,Q]of R){y+=F.bp(r)*e*3.4/sqrt(m);z+=Q.bp(q)*e*3.4/sqrt(m)}d[0][i]+=y*(1-p);d[1][i]+=z*(1+p)}
      for(const c of d)for(let i=n-(.02*SR|0);i<c.length;i++)c[i]*=max(0,1-(i-n+.02*SR)/(.06*SR));return yield*k.end(d,.02,1.3)},
    /* 一起插回去「锵！」：十几把钢刀同一刻钉进金盾，大鼓、大锣 */
    *wh(k){const U=k.U,SR=k.SR,d=k.buf(3.6,2),e=k.buf(3.4,2),C=[[0,1],[.0011,.8],[.0029,.7],[.0052,.6],[.0088,.5],[.0137,.4],[.021,.28]],M=[];for(const[f,T]of[[247,3.6],[311,3.2],[370,2.9]])for(const[h,a,q]of FSnd.ren(k,f,T,520,13500))M.push([h,a*.17*exp(-pow(Math.log2(h/2800)/2,2)),q]);yield*FSnd.qiao(k,e,0,C,M);for(const[u,g]of C){const p=U(-.7,.7);k.nw(e,u,.00004,2*g,{p});k.burst(e,u,.012,6200,3600,.6,1.6*g,{a:.00005,p});yield*FSnd.du(k,e,u,.42*g,U(.8,1.1),p,5)}yield*k.lvl(e,0,e[0].length,.3*SR|0,.9);yield*k.lim(e,.42,.06);
      {const b=k.buf(3.4,2),G=[];yield*k.skin(b,0,57,.15,1.3,1.5,700,{b:1.7});yield*k.skin(b,.004,74,.2,.7,1.1,760,{b:1.5,p:.4});yield*k.sub(b,0,.7,46,62,.05,1.8,.17,.002,.7);for(let i=0;i<96;i++){const f=92*pow(70,(i+U(0,1))/96),h=f/1000;G.push([f,U(.5,1)*.2/(1+pow(h/2.4,1.2)),5/(1+pow(h/1.2,1)),.004+.06*h,U(-.7,.7),U(1.5,5),U(.2,.6)])}yield*k.bank(b,0,G,.04,.2,.01);yield*k.lvl(b,0,b[0].length,.4*SR|0,.9,1.5);yield*k.add(e,b,0,.7)}
      yield*FSnd.huo(k,e,.002,.8,.5,160);yield*k.add(d,e,0,1);yield*FSnd.shan(k,d,[[.36,.14,.5],[.58,.08,-.6]]);return yield*FSnd.dian(k,d,.2,2.6,1.1,1.8,.5)},
    /* 编钟：扁钟，余音短；旁边贴一个差一点点的，轻轻晃 */
    *zl(k){const U=k.U,d=k.buf(2.4,2);for(const[x,g,T]of[[1,1,2],[1.0031,.5,1.8],[1.193,.16,.9],[1.52,.1,.7],[2.04,.52,1.2],[2.051,.25,1.1],[2.71,.2,.8],[2.98,.4,.75],[3.93,.26,.55],[4.6,.18,.45],[5.44,.17,.36],[6.8,.12,.26],[8.3,.08,.18],[10.1,.05,.12]]){k.mode(d,0,523.25*x,g*.55,T,{a:.0007,p:U(-.35,.35),c:U(0,1)<.5});yield}k.nw(d,0,.00012,.3);k.burst(d,0,.012,3400,2100,.8,.4,{a:.0002});k.burst(d,0,.05,760,460,.9,.5,{a:.0006});return yield*k.end(d,.4)},
    /* 琵琶：指甲一挑，弦贴着木板 */
    *pp(k){const U=k.U,SR=k.SR;return yield*k.ev('pp',1,.12,1.1,function*(d,t,s){const x=d[0],i0=t*SR|0,n=x.length-i0,o=new Float32Array(n);for(const[df,g]of[[1,1],[1.0016,.6]]){const f=523.25*df,P=SR/f-.12,N=Math.ceil(P)-1,fr=N+1-P,b=new Float32Array(N+1);let z=0;for(let i=0;i<=N;i++){z+=(k.rn()-z)*[.8,.65,.9,.72][s];b[i]=z}const q=N*[.12,.17,.09,.14][s]|0;for(let i=N;i>=q;i--)b[i]-=b[i-q];let j=0,l=0,a=0;for(let i=0;i<n;i++){const v=b[j];j=j===N?0:j+1;const w=v+(b[j]-v)*fr,y=.993*(.88*w+.12*l);l=w;b[j===0?N:j-1]=y;a+=(w-a)*.004;o[i]+=(w-a)*g;if((i&2047)===2047)yield}}
      /* 木头面板跟着响，指甲「嗒」一下 */const F=[[430,5,.9],[760,6,.7],[1350,5,.6],[2700,3,.5]].map(([f,q,g])=>{const X=k.flt();X.set(f,q);return[X,g]});for(let i=0;i<n;i++){const v=o[i];let y=v*.55;for(const[X,g]of F)y+=X.bp(v)*g;x[i0+i]+=y;if((i&2047)===2047)yield}k.nw(d,t,.00006,.5);k.burst(d,t,.006,4200,2400,.8,.45,{a:.0001});k.burst(d,t,.02,900,500,.8,.3,{a:.0004})})},
  }})();
}
// ===== 玩法：金盾一直转，轮到谁，谁点一下甩出飞刀；撞到盾上的刀就输，插得离旁边的刀最近的赢 =====
const KEY='fd1',NMIN=1,NMAX=10,TMAX=400;
const S={n:4,nm:[],snd:1,g:null,end:0,sn:0,bt:[],ls:-1,best:0,bg:0,hm:0,ok:0,vr:-1};   // bt 这一桌每个人撞过几次（sn 个人的时候记的）；ls 下一局谁先出刀（撞刀的下一个人，接着轮）；best 一个人玩最多插几刀；bg 一个人玩最近隔多少（0.1 毫米，0 是没有）；ok 甩过几刀了；vr 上一次撞刀演哪一种
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>i<0?'官刀':(S.nm[i]||'').trim()||CJK[i]+'号';
const rnd=(a,b)=>a+(b-a)*fair(10001)/10000,DEG=PI/18000,wrap=a=>{a=(a+PI)%TAU;return(a<0?a+TAU:a)-PI};
// —— 飞刀真正的外形：离刀尖多远 → 半宽（跟模型一样）——
const PRF=[[0,0],[.04,.018],[.12,.044],[.24,.060],[.34,.062],[.46,.052],[.545,.046],[.555,.085],[.615,.085],[.625,.034],[.63,.032],[.885,.032],[.886,.040],[.90,.040],[.902,.020],[.91,.030],[.93,.046],[.95,.050],[.97,.046],[.99,.030],[1,0]];
const HWN=200,HWT=Float64Array.from({length:HWN+1},(_,i)=>{const s=i/HWN;let k=0;while(k<PRF.length-2&&PRF[k+1][0]<s)k++;const a=PRF[k],b=PRF[k+1];return a[1]+(b[1]-a[1])*clamp((s-a[0])/(b[0]-a[0]))}),hw=s=>s<0||s>1?-1:HWT[Math.round(s*HWN)];
const VF=20,LEAD=1.7,FT=.165,NEAR=.048,SLOW=1.62,SLTS=.11,THINK=8;   // 最后一段直直飞的速度、多长；点下去到插进去几秒；隔多近算很近（12 毫米）；离多远开始慢动作、慢到几成；最多想几秒
const MM=250,rhoAt=q=>RR+(q-EMB)*KS*SL;                     // 1 个单位 250 毫米；刀上离尖 q 的地方离盾中心多远
// 撞不撞、隔多近：A 是盾上每一把刀的角度（盾自己的），rot(x) 是插进去之前 x 秒盾转到哪里。一小步一小步比两把刀的外形
function judge(A,rot){let g=9,hit=-1,h0=-1,q0=0,sd=0,who=-1;const N=68,T=LEAD/VF,R0=[];for(let j=0;j<=N;j++)R0.push(rot(T*(1-j/N)));
 A.forEach((a,i)=>{for(let j=0;j<=N;j++){const h=LEAD*(1-j/N)/KS;if(h>1)continue;const d=wrap(a+R0[j]+PI/2);const ad=Math.abs(d);if(ad>.9&&j<N)continue;const k=2*Math.sin(ad/2),e=ad<.45?1:ad<.9?8:20;for(let n=Math.ceil(h*200);n<=200;n+=e){const q=n/200,b=hw(q-h);if(b<0)continue;const c=rhoAt(q)*k-(hw(q)+b)*KS;if(c<g){g=c;who=i;sd=d<0?-1:1}if(c<0&&h>h0){h0=h;hit=i;q0=q}}}});
 return{gap:g,by:who,sd,hit,h:hit>=0?h0*KS:0,q:q0,near:g<NEAR}}
const mmOf=v=>(v/10).toFixed(1);
// —— 一局：kn 盾上的刀 [角度（百分之一度）, 谁的]，f 谁先，t 出了几刀，bg 每个人最近的一刀（0.1 毫米，-1 没有），w 第几面（插满了会全部震掉）——
const ang=a=>((Math.round(a/DEG)%36000)+36000)%36000;
function three(){const b=fair(36000);return[0,1,2].map(i=>[(b+i*12000+Math.round(rnd(-2600,2600))+36000)%36000,-1])}
function newGame(n,first=-1){return{n,f:first>=0&&first<n?first:n>1?fair(n):0,t:0,w:1,kn:three(),bg:Array(n).fill(-1),cn:Array(n).fill(0),ph:n>1&&first<0?'draw':'aim',win:-1,lose:-1,hit:-2,nw:0}}
const whoOf=g=>(g.f+g.t)%g.n;
// 最大的空位有几度（两把刀中间）
function roomOf(kn){const a=kn.map(k=>k[0]).sort((x,y)=>x-y);let m=36000;if(a.length)m=0;for(let i=0;i<a.length;i++)m=Math.max(m,(i?a[i]-a[i-1]:a[0]+36000-a[a.length-1]));return m/100}
const NEED_DEG=25.5;       // 两把刀中间至少要这么宽，才放得下一把
const bestOf=(g,no=-1)=>{let b=-1;g.bg.forEach((v,i)=>{if(i!==no&&v>=0&&(b<0||v<g.bg[b]))b=i});return b};
// 出手：a 插在盾的哪里，r 是 judge 的结果。马上记下来，重开网页也赖不掉
function settle(g,a,r){if(g.ph!=='aim')return null;const p=whoOf(g),o={p,a:ang(a),r,mm:Math.max(1,Math.round(r.gap*MM*10)),lead:false,full:false,end:false,to:-2};
 if(r.hit>=0){g.ph='over';g.lose=p;g.hit=g.kn[r.hit][1];o.to=g.hit;o.end=true;g.win=g.n>1?bestOf(g,p):-1;tally(g);return o}
 const b=bestOf(g);o.lead=b<0||o.mm<g.bg[b];if(g.bg[p]<0||o.mm<g.bg[p])g.bg[p]=o.mm;g.cn[p]++;o.i=g.kn.length;g.kn.push([o.a,p]);g.t++;if(roomOf(g.kn)<NEED_DEG||g.kn.length>=KN_MAX-3){o.full=true;g.kn=three();g.w++}if(g.t>=TMAX){g.ph='over';o.end=true}return o}
function tally(g){if(g.n===1){g.nw=g.t>S.best?1:0;S.best=Math.max(S.best,g.t);if(g.bg[0]>0)S.bg=S.bg?Math.min(S.bg,g.bg[0]):g.bg[0];return}if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[g.lose]++;S.ls=(g.lose+1)%g.n}
// 名单：赢的最上面，接着照谁最近，还没轮到的在后面，撞刀的最下面
function rankOf(g){const c=i=>i===g.win?0:i===g.lose?3:g.bg[i]>=0?1:2;return Array.from({length:g.n},(_,i)=>i).sort((a,b)=>c(a)-c(b)||(g.bg[a]-g.bg[b])||a-b)}
// —— 存档 ——
function okGame(g){try{const n=g.n;if(!isInt(n,NMIN,NMAX)||!isInt(g.f,0,n-1)||!isInt(g.t,0,TMAX)||!isInt(g.w,1,99)||!Array.isArray(g.kn)||g.kn.length<3||g.kn.length>=KN_MAX||!g.kn.every(k=>Array.isArray(k)&&k.length===2&&isInt(k[0],0,35999)&&isInt(k[1],-1,n-1))||!['draw','aim','over'].includes(g.ph)||!isInt(g.win,-1,n-1)||!isInt(g.lose,-1,n-1)||!isInt(g.hit,-2,n-1))return null;const L=(a,x,y)=>Array.isArray(a)&&a.length===n&&a.every(v=>isInt(v,x,y));if(!L(g.bg,-1,9999)||!L(g.cn,0,TMAX))return null;
 if(g.cn.reduce((a,b)=>a+b,0)!==g.t||g.ph==='draw'&&(n<2||g.t)||(g.ph==='over')!==(g.lose>=0||g.t>=TMAX)||g.lose>=0&&g.lose!==whoOf(g)||g.lose>=0&&g.win===g.lose||g.bg.some((v,i)=>v>=0!==g.cn[i]>0))return null;return{n,f:g.f,t:g.t,w:g.w,kn:g.kn.map(k=>k.slice()),bg:g.bg.slice(),cn:g.cn.slice(),ph:g.ph,win:g.win,lose:g.lose,hit:g.hit,nw:g.nw===1?1:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,TMAX)?o.best:0;S.bg=isInt(o.bg,0,9999)?o.bg:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,9)?o.ok:0;S.vr=isInt(o.vr,-1,2)?o.vr:-1;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice();S.ls=isInt(o.ls,-1,o.sn-1)?o.ls:-1}else{S.sn=0;S.bt=[];S.ls=-1}S.g=okGame(o.g)})();

// —— 盾怎么转：一段快慢变化、一段等速，轮着来。转到哪里是照时间算出来的，所以刀会插在哪里，出手那一刻就知道 ——
const SG=[];let TW0=0;            // TW0 盾自己的钟（慢动作的时候走得慢）
const lvOf=()=>S.g&&S.g.ph!=='draw'?clamp((S.g.t-1)/16):0;
function segGo(w0=0,w1=1.5){SG.length=0;TW0=0;WH.a=0;SG.push({t:0,d:.9,a:w0,b:w1,r:0,h:0})}
const segR=(s,x)=>{const u=clamp((x-s.t)/s.d);return s.r+s.d*(s.a*u+(s.b-s.a)*(u*u*u-u*u*u*u/2))},segW=(s,x)=>{const u=clamp((x-s.t)/s.d);return s.a+(s.b-s.a)*u*u*(3-2*u)};
function segNext(s){const t=s.t+s.d,r=segR(s,t),L=lvOf(),c=S.g?S.g.t:0,pl=PLAYS.includes(mode);if(!s.h){const stop=Math.abs(s.b)<.2;return{t,d:stop?rnd(.22,.50):rnd(mix(1.7,.7,L),mix(3.2,1.7,L)),a:s.b,b:s.b,r,h:1}}
 let v=pl?rnd(mix(.92,1.05,L),mix(1.22,2.75,L)):.62,sg=s.b<0?-1:1;if(pl&&c>=3&&fair(1000)<mix(120,480,L))sg=-sg;if(pl&&c>=5&&Math.abs(s.b)>.2&&fair(1000)<mix(80,250,L))v=0;return{t,d:rnd(.38,mix(.95,.62,L)),a:s.b,b:v*sg,r,h:0}}
function segAt(x){while(!SG.length||SG[SG.length-1].t+SG[SG.length-1].d<x+.5)SG.push(segNext(SG[SG.length-1]||{t:0,d:0,a:0,b:1.2,r:0,h:0}));for(let i=SG.length-1;i>0;i--)if(SG[i].t<=x)return SG[i];return SG[0]}
const rotAt=x=>segR(segAt(x),x);
// 从现在的速度，d 秒里面变成 w，再保持 k 秒
function spinTo(w,d=.5,k=9){const t=TW0,a=segW(segAt(t),t),r=rotAt(t);SG.length=0;const q={t,d,a,b:w,r,h:0};SG.push(q,{t:t+d,d:k,a:w,b:w,r:segR(q,t+d),h:1})}

// —— 现在演到哪里 ——
// mode：home 首页，draw 抽谁先，aim 轮到谁，fly 刀在飞，land 插上了，clash 撞刀，full 插满了，win 飞刀王，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set(),PLAYS=['aim','fly','land'];
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,lk:0,left:0,cs:0,fl:null,hk:null,cam:'',cp:null,o:null,sw:0,gl:null,ps:[],di:0,tw:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof FSnd!=='undefined'&&FSnd.HIT&&FSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.2,v):0};   // 喇叭慢多少秒：最重的那几下早一点叫
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
const MS={red:0,au:0,lit:1,r:3},moon=(red,au,lit=1,r=3)=>Object.assign(MS,{red,au,lit,r}),TS={eye:.35,thr:.10,jaw:.12},tig=(eye,thr,jaw)=>Object.assign(TS,{eye,thr,jaw});
function fresh(){delete B.dataset.c;for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,fl:null,hk:null,cam:'',cp:null,sw:0,gl:null});KN.length=0;Object.assign(V,{fade:1,dim:1,rad:0,ca:0,ck:0,ckr:0,kn:0});V.wv[3]=0;Object.assign(WH,{on:1,y:0,z:0,rx:0,rz:0,tx:0,ty:0,vx:0,vy:0});TG.sh=0;AM.k=0;moon(0,0);tig(.35,.10,.12)}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}
const nmSet=()=>{names3(Array.from({length:NMC},(_,i)=>i<10?nameOf(i):'飞刀'))};
// 照这一局的样子把刀插好
function lay(g){KN.length=0;for(const[a,o]of g.kn){const k=mkK(o,'in',a*DEG);k.nm=o<0?-1:o;k.i=KN.length-1}}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n,n>1&&S.sn===n&&S.ls>=0?S.ls:-1);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);nmSet();({draw:toDraw,aim:()=>toAim(true),over:toOver})[g.ph]()}
// 一把刀从下面飞上来插好（抽签、开场用）
function dart(k,a,T,f){const M1=kMat(-PI/2),d=V3.nz([-M1[4],-M1[5],-M1[6]]),p1=[M1[12],M1[13],M1[14]];k.st='ctl';sfx.thr();later(Math.max(0,T-hitOf('stk',.008)-spk()),()=>sfx.stk(0));seq().tw(0,T,e=>{const h=(1-e)*4.2;k.M=M1.slice();for(let j=0;j<3;j++)k.M[12+j]=p1[j]-d[j]*h}).at(T+.001,()=>{k.st='in';k.a=a==null?-PI/2-WH.a:a;k.L=kMat(k.a);thunk(k,.8);f&&f()})}
// 盾转到刚好的时候才甩，刀就会插在开局抽好的位子。回传 [{a 哪里, i 第几把, x 盾的钟走到几秒的时候插上}]
function dartPlan(rA,t){const L=rA.map((a,i)=>({a,i})),T=[];for(let n=0;n<rA.length;n++){let b=null;for(let x=t;x<t+9&&!b;x+=.004)for(const q of L)if(!q.d&&Math.abs(wrap(q.a+WH.a-rotAt(TW0)+rotAt(x)+PI/2))<.014){b=q;q.x=x;break}if(!b)break;b.d=1;T.push(b);t=b.x+.28}return T}
const dartAll=(T,f)=>T.forEach((q,n)=>later(Math.max(0,q.x-TW0-.13),()=>{const k=mkK(-1,'ctl');k.nm=-1;k.i=q.i;dart(k,q.a,.13,n===T.length-1?f:null)}));
// 抽谁先：名字一个一个跳，三把官刀「笃、笃、笃」插上去，停在谁那里
function toDraw(){const g=S.g,n=g.n;fresh();segGo(1.3,2.7);setM('draw');sfx.amb(.2);mood(.9,1,1);busy=true;const rA=g.kn.map(k=>k[0]*DEG);
 const T=dartPlan(rA,.45);dartAll(T);A.dT=T.length?T[T.length-1].x+.35:1;
 const N=n*2+fair(n)+3,L=[];for(let i=N;i>=0;i--)L.push(((g.f-i)%n+n*9)%n);const W=L.map((_,j)=>.075+.30*Math.pow(j/L.length,4)),sum=W.slice(0,-1).reduce((a,b)=>a+b,0),z=Math.max(1,(A.dT-.35)/sum);let t=.35;L.forEach((i,j)=>{const last=j===L.length-1;later(t,()=>{ui.spin(i);sfx.tick(j/L.length);if(last){sfx.draw();haptic(24);busy=false;ui.drawn();tig(.8,.4,.3);later(.7,()=>tig(.35,.10,.12))}});t+=W[j]*z})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='aim';save();ui.hide();sfx.swish();if(KN.length>=3){spinTo(1.05*(Math.sign(WH.w)||1),.7,1.6);toAim(false,true)}else cutTo(()=>toAim(true))}

// —— 轮到谁：刀升上来，拿在画面下面 ——
const HP={x:.5,y:.80,l:.26};           // 手上的刀：刀中间在画面哪里（左右、上下）、有多长（画面高的几成）
function handM(up=1){const K=A.base||CM.k,z=KS/(2*Math.tan(K[6]/2)*HP.l),b=calm.matches?0:1,t=V.t,c=unproj(HP.x+.004*b*Math.sin(t*1.1),HP.y+(1-up)*.42+.005*b*Math.sin(t*1.9),z,K),e=eyeOf(K),zv=V3.nz(V3.sub(e,c)),f=.16+.02*Math.sin(t*1.3)*b,yw=.10*Math.sin(t*.9)*b+(1-up)*2.4;let Y=[0,-1,0];Y=V3.nz(V3.sub(Y,zv.map(v=>v*V3.dot(Y,zv))));let X=V3.x(Y,zv);const cy=Math.cos(yw),sy=Math.sin(yw),X2=[0,1,2].map(i=>X[i]*cy+zv[i]*sy),Z2=[0,1,2].map(i=>zv[i]*cy-X[i]*sy),cf=Math.cos(f),sf=Math.sin(f),Y3=[0,1,2].map(i=>Y[i]*cf+Z2[i]*sf),Z3=[0,1,2].map(i=>Z2[i]*cf-Y[i]*sf);return fromAx(X2,Y3,Z3,V3.add(c,Y3,-.5*KS))}
function toAim(cut,keep){const g=S.g;if(cut){fresh();segGo(.4,1.05*(fair(2)?1:-1));lay(g)}else if(keep)KN.forEach(k=>{k.st==='in'||(k.st='in')});busy=false;A.ts=1;A.cam='';A.o=null;setS('aim');const L=lvOf(),p=whoOf(g);mood(mix(1,.82,L),1,mix(1,.90,L));tig(.35+.35*L,.10+.25*L,.12+.12*L);sfx.amb(.15+.75*L);
 const k=mkK(p,'ctl');k.fr=1;k.nm=p;A.hk=k;A.up=0;A.left=THINK+.45;A.cs=4;A.lk=NOW+(cut?520:300);seq().tw(cut?.1:0,.42,e=>{A.up=EZ.out3(e)});later(cut?.12:.02,()=>sfx.rdy());k.M=handM(0);ui.turn(p);seq().tw(.15,.5,e=>{AM.k=Math.max(AM.k,e*.55)})}
// 想太久：时间到，刀自己飞出去
function aimStep(dt){if(mode!=='aim'||!A.hk)return;A.hk.M=handM(A.up);if(!$('sheet').hidden)return;A.left-=dt;AM.k=mix(AM.k,.55+.20*Math.sin(V.t*3.2),1-Math.exp(-dt*3));const n=Math.ceil(A.left);if(n<A.cs&&n>=1&&n<=3){A.cs=n;sfx.cnt(n);haptic(8);ui.cnt(n)}if(A.left<=0)shoot(0,true)}
// 点一下。late：手指碰到的那一刻，比现在这一格早了（或晚了）几秒
function shoot(x=0,auto){const g=S.g;if(mode!=='aim'||busy||!g||NOW<A.lk||V.fade<.6)return false;const t0=TW0+clamp(x,-.03,.12),tL=t0+FT,base=WH.a-rotAt(TW0),rot=e=>base+rotAt(tL-e),r=judge(g.kn.map(k=>k[0]*DEG),rot),o=settle(g,-PI/2-rot(0),r);if(!o)return false;if(S.ok<9)S.ok++;save();const k=A.hk;A.hk=null;A.o=o;o.k=k;o.auto=!!auto;
 A.fl={t0,o,M0:k.M.slice(),q0:nq(mQ(k.M)),sl:0};setS('fly');AM.k*=.5;ui.shot();sfx.thr();haptic(10);if(!r.near)later(Math.max(0,tL-TW0-hitOf('stk',.008)-spk()),()=>sfx.stk(0));if(r.near)o.vr=r.hit>=0?S.vr=(S.vr+1+fair(2))%3:0;if(r.hit>=0)save();flyStep();return true}
const M90=()=>kMat(-PI/2);
// 刀在飞：前一段从手上转过去，最后一段直直插进去；很近的时候变慢动作
function flyStep(){const F=A.fl;if(!F||mode!=='fly')return;const o=F.o,k=o.k,x=TW0-F.t0+1e-9,M1=M90(),Y=V3.nz([M1[4],M1[5],M1[6]]),p1=[M1[12],M1[13],M1[14]],T1=FT-LEAD/VF,end=o.r.hit>=0?o.r.h:0;let h=(FT-x)*VF;
 if(x<T1){const u=clamp(x/T1),S0=V3.add(p1,Y,LEAD),p0=[F.M0[12],F.M0[13],F.M0[14]],L=V3.len(V3.sub(S0,p0)),e=u*(.55+.45*u),q=1-e,c1=V3.add(p0,[-F.M0[4],-F.M0[5],-F.M0[6]],L*.35/KS),c2=V3.add(S0,Y,L*.42),P=[0,1,2].map(i=>q*q*q*p0[i]+3*q*q*e*c1[i]+3*q*e*e*c2[i]+e*e*e*S0[i]);k.M=qM(slerp(F.q0,nq(mQ(M1)),ss(0,.92,u)),P,[0,0,0]);if(u>.45)k.fr=0;return}
 k.fr=0;if(!F.sl&&o.r.near&&h<=SLOW+.002){F.sl=1;slowGo(o,(SLOW-end)/VF/SLTS)}
 if(h<=end){h=end;k.M=M1.slice();for(let j=0;j<3;j++)k.M[12+j]=p1[j]+Y[j]*h;A.fl=null;end>0||o.r.hit>=0?crash(o):landed(o);return}
 k.M=M1.slice();for(let j=0;j<3;j++)k.M[12+j]=p1[j]+Y[j]*h}
// 慢动作：镜头冲过去，声音沉下去。撞不撞，慢多少、做什么都一样，看不出来。T 还有几秒（真的时间）到插进去、碰到
function slowGo(o,T){A.ts=SLTS;A.cam='near';A.cp=o;B.dataset.c='near';sfx.slo();mood(.62,1.05,.62,14);tig(.9,.5,.30);AM.k=0;const sl=spk(),r=o.r,by=(SLOW-1.08)/VF/SLTS;if(r.hit<0||r.h<1.0)later(Math.max(0,by-sl),()=>sfx.scr(clamp(1-Math.max(0,r.gap)/NEAR)));if(r.hit>=0)later(Math.max(0,T-hitOf('clash',.05)-sl),()=>sfx.clash());else later(Math.max(0,T-hitOf('stk',.01)-sl),()=>sfx.stk(o.lead?2:1));seq().tw(.05,.25,e=>{A.shake=Math.max(A.shake,.0020*e)})}
// 插进木头的那一下
function thunk(k,v=1){k.bv=(Math.random()<.5?-1:1)*9.5*v;WH.vx+=.42*v;WH.vy+=R(-.06,.06);A.shake=Math.max(A.shake,.0105*v);const m=matOf(k),p=M4.pt(m,[0,.07,0]),Y=M4.dir(m,[0,1,0]);
 for(let i=0;i<15*v;i++)emit({k:1,x:p[0],y:p[1],z:p[2]+.02,vx:Y[0]*R(.4,1.9)+R(-1,1),vy:Y[1]*R(.4,1.6)+R(-.2,1.3),vz:Y[2]*R(.6,2.6)+R(-.2,.4),g:7,dr:.8,s:R(.006,.017),c:oneOf([[.62,.30,.12],[.42,.19,.07],[.85,.48,.20]]),a:.95,L:R(.45,1.0),r:R(0,6),w:R(-18,18),fi:.004,fo:.3,fl:WY});
 for(let i=0;i<4;i++)emit({k:2,x:p[0]+R(-.04,.04),y:p[1],z:p[2]+.05,vx:R(-.4,.4),vy:R(-.3,.3),vz:R(.3,1.1),dr:3,s:R(.03,.06),gr:R(.25,.5),gd:3,c:[.30,.20,.13],a:.20,L:R(.35,.7),r:R(0,6),w:R(-1,1),fi:.02,fo:.5,fl:-99});for(let i=0;i<8*v;i++)spark1(p,.7,.32)}
function spark1(p,v=1,s=.5,o){emit(Object.assign({k:3,x:p[0]+R(-.01,.01),y:p[1]+R(-.01,.01),z:p[2]+R(0,.03),vx:R(-2.6,2.6)*v,vy:R(-1.4,2.8)*v,vz:R(0,3.0)*v,g:7,dr:.8,s:R(.004,.010),c:oneOf([[2.8,1.7,.6],[2.5,1.2,.35],[2.0,1.6,1.0]]),a:1,L:R(.18,.55)*(.6+s),st:R(1.2,2.6),fi:.003,fo:.22,fl:WY},o))}
// —— 插好了 ——
function landed(o){const k=o.k,g=S.g,near=o.r.near,tk=A.tk;k.st='in';k.i=o.i;k.a=o.a*DEG;k.L=kMat(k.a);setS('land');A.ts=1;haptic(near?[22,30,34]:18);thunk(k,near?1.35:1);
 if(near){const m=matOf(k),c=M4.pt(m,[o.r.sd*.085*-1,.58,0]);for(let i=0;i<26;i++)spark1(c,.8,.4);wave(M4.pt(m,[0,.07,0]),.012,.5,.8);lamp(0,V3.add(c,[0,0,.25]),[1,.74,.36],1.6,.5);seq().tw(0,.55,e=>{LA[0].i=1.6*(1-e)*(1-e)});A.ts=.14;seq().tw(.62,.36,e=>{A.ts=mix(.14,1,e)},EZ.in2);later(.12,()=>{sfx.near(o.lead?1:0)});if(o.lead)seq().tw(0,1.2,e=>{k.ht=0})}
 ui.mm(o);const L=lvOf();mood(mix(1,.82,L),1,mix(1,.90,L),near?5:4);tig(near?.95:.45,near?.6:.2,near?.45:.16);later(near?1.02:.05,()=>{if(tk===A.tk&&mode==='land'){A.cam='';delete B.dataset.c}});
 if(o.full){busy=true;later(near?1.4:.85,()=>{if(tk===A.tk)shed()});return}later(near?1.52:.80,()=>{if(tk!==A.tk||mode!=='land')return;if(g.ph==='over'){toOverCut();return}toAim(false)})}
// —— 插满了：虎头一吼，刀全部震掉，重新插三把 ——
function shed(){const g=S.g,tk=A.tk,ok=f=>()=>{if(tk===A.tk)f()};busy=true;setS('full');A.cam='';delete B.dataset.c;spinTo(2.7*(Math.sign(WH.w)||1),.6);sfx.full();tig(1,1,1);TG.sh=1;ui.full();later(.18,ok(()=>{A.shake=.06;haptic([60,40,60]);wave([0,0,.4],.05,.8,1.6);V.rad=calm.matches?0:.08;for(const k of KN){if(k.st!=='in')continue;k.M=matOf(k);const p=M4.pt(k.M,[0,.5,0]),l=Math.hypot(p[0],p[1])||1,v=R(1.6,4);freeK(k,[p[0]/l*v,p[1]/l*v+R(.5,2.4),R(1.6,4.6)],[R(-12,12),R(-9,9),R(-12,12)]);k.onW=v2=>sfx.splash(v2*.6)}}));later(1.0,ok(()=>{TG.sh=0;tig(.4,.12,.12)}));
 later(1.15,ok(()=>dartAll(dartPlan(g.kn.map(k=>k[0]*DEG),TW0+.2),ok(()=>later(.45,ok(()=>{KN.filter(k=>k.st==='free').forEach(k=>k.st='off');spinTo(1.15*(Math.sign(WH.w)||1),.7,1.2);toAim(false)}))))))}

// ===== 撞刀 =====
const contact=o=>{const M1=M90(),p=[M1[12],M1[13],M1[14]],q=o.r.q,sx=o.r.sd;return V3.add(V3.add(p,[M1[4],M1[5],M1[6]],q),[-M1[0],-M1[1],-M1[2]],sx*hw(clamp(q-o.r.h/KS,0,1)))};
function crash(o){const g=S.g,k=o.k,tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()},C=contact(o),h=KN.find(q=>q.i===o.r.hit&&q.st==='in');busy=true;setM('clash');A.C=C;A.cam='near';A.sw=0;A.ts=0;haptic([200,40,90,40,50]);
 moon(1,0,1.25,16);mood(.95,1.25,1.15,12);tig(1,1,1);TG.sh=1;A.shake=.075;V.rad=calm.matches?0:.055;V.rc=proj(C);lamp(0,V3.add(C,[0,.05,.22]),[1,.80,.48],5.0,.55);lamp(1,V3.add(C,[.25,-.1,.5]),[1,.52,.20],2.2,-1);seq().tw(.07,.50,e=>{LA[0].i=mix(5,1.4,EZ.out2(e))}).tw(.57,1.4,e=>{LA[0].i=1.4*(1-e)}).tw(.1,1.0,e=>{LA[1].i=2.2*(1-e)});
 for(let i=0;i<190;i++){const a=R(0,TAU),e=R(-.4,1),s=R(1.5,8.5),c=Math.sqrt(1-Math.min(1,e*e));emit({k:3,x:C[0],y:C[1],z:C[2]+.02,vx:Math.cos(a)*c*s,vy:Math.sin(a)*c*s+1.0,vz:e*s*.9,g:6,dr:R(.7,1.8),s:R(.004,.013),c:oneOf([[3.2,2.1,.9],[2.8,1.5,.45],[2.4,1.0,.25],[2.2,1.9,1.3]]),a:1,L:R(.35,1.5),st:R(1.3,3.4),fi:.002,fo:.4,fl:WY})}
 for(let i=0;i<120;i++){const a=R(0,TAU),e=R(-.25,1),c=Math.sqrt(1-Math.min(1,e*e)),d=[Math.cos(a)*c,Math.sin(a)*c,e*.8],r=.06+.75*Math.pow(Math.random(),1.8),s=R(6,13);emit({k:3,x:C[0]+d[0]*r,y:C[1]+d[1]*r,z:C[2]+d[2]*r,vx:d[0]*s,vy:d[1]*s,vz:d[2]*s,g:3,dr:R(1.5,3),s:R(.004,.010),c:oneOf([[3.4,2.3,1.0],[3.0,1.6,.5],[2.6,1.1,.28]]),a:1,L:R(.08,.34),st:R(2.2,4.2),fi:.001,fo:.10,fl:WY})}
 for(let i=0;i<9;i++)emit({k:2,x:C[0]+R(-.05,.05),y:C[1],z:C[2]+.05,vx:R(-.6,.6),vy:R(-.1,.9),vz:R(.1,.8),dr:2.2,s:R(.05,.10),gr:R(.4,.9),gd:2.5,c:[.36,.27,.20],a:.26,L:R(.6,1.3),r:R(0,6),w:R(-1,1),fi:.02,fo:.8,fl:-99});
 k.ht=1;if(h){h.ht=.9;h.bv=34*(Math.random()<.5?-1:1)}for(const q of KN)if(q.st==='in'&&q!==h)q.bv=R(-14,14);WH.vx+=.9;WH.vy+=.5*o.r.sd;
 // 停住 0.07 秒，再慢慢动
 later(.07,ok(()=>{A.ts=.10;for(let i=0;i<5;i++)ripple(R(-1.4,1.4),R(.2,2.2),R(.10,.22))}));later(.10,ok(()=>wave(C,.030,.85,1.5)));later(.16,ok(()=>sfx.roar()));later(.62,ok(()=>{TG.sh=.5}));later(1.5,ok(()=>{TG.sh=0;tig(.8,.55,.45)}));
 ([glassEnd,snapEnd,burstEnd][o.vr||0])(o,tk,ok,C)}
const stampAt=(t,ok,o)=>{later(t,ok(()=>ui.stamp(o)));later(t+.14,ok(()=>sfx.bad()));later(t+1.15,ok(()=>{busy=false;A.wt=0;ui.next()}))};
// 一、刀打着转弹回来，插在手机屏幕上
function glassEnd(o,tk,ok,C){const k=o.k,T0=.52,T1=1.12,M0=k.M.slice(),q0=nq(mQ(M0)),side=-o.r.sd||1;seq().tw(.07,T0-.07,ok2(tk,e=>{const Y=[M0[4],M0[5],M0[6]];k.M=qM(nq(Q.mul(Q.ax(V3.nz([1,.25*side,.15]),.9*e),q0)),V3.add(M4.pt(M0,k.c),[side*.10*e,.03*e,.20*e]),k.c)}));later(.50,ok(()=>{A.cam='back';sfx.spinb()}));seq().tw(T0,.18,ok2(tk,e=>{A.ts=mix(.10,1,e)}));
 let g=null;seq().tw(T0,T1-T0,ok2(tk,e=>{if(!g)g=glassPose();const s=EZ.in2(e),a=V3.add(M4.pt(M0,k.c),[side*.10,.03,.20]),b=M4.pt(g.M,k.c),u=Math.sin(e*PI);k.fr=e>.55?1:0;const q1=nq(mQ(g.M)),tn=(1-e)*(1-e)*TAU*1.75,ax=M4.dir(g.M,[1,0,0]);k.M=qM(nq(Q.mul(Q.ax(ax,-tn),e<.25?slerp(nq(Q.mul(Q.ax(ax,TAU*1.75*.5625),Q.mul(Q.ax(V3.nz([1,.25*side,.15]),.9),q0))),q1,e/.25):q1)),[a[0]+(b[0]-a[0])*s+side*.35*u,a[1]+(b[1]-a[1])*s+.22*u,a[2]+(b[2]-a[2])*s],k.c)})).at(T1+.001,ok(()=>stab(o,glassPose())));later(Math.max(0,T1-hitOf('glass',.02)-spk()),ok(()=>sfx.glass()));stampAt(T1+.62,ok,o)}
const ok2=(tk,f)=>(e,k)=>{if(tk===A.tk)f(e,k)};
// 插在屏幕上：玻璃在镜头前面 GZ 的地方，刀尖穿出来 GI
const GZ=1.22,GI=.20;
function glassPose(){const K=CM.k,lw=low(),px=lw?.70:.5,py=lw?.52:.545,c=unproj(px,py,GZ),e=eyeOf(K),f=V3.nz(V3.sub(c,e)),r=[Math.cos(K[1]),0,-Math.sin(K[1])],u=V3.x(r,f);
 // 刀尖朝着人、偏左下；柄在后面，往右上伸
 const D=V3.nz([0,1,2].map(i=>-f[i]*.60-r[i]*.34-u[i]*.72)),Y=D.map(v=>-v);let Z=V3.nz(V3.sub(f.map(v=>-v),Y.map(v=>v*-V3.dot(f,Y))));const X=V3.x(Y,Z);return{M:fromAx(X,Y,Z,V3.add(c,D,GI*KS)),c,px,py}}
function gHold(k){if(!CM.k)return;const g=glassPose();k.M=g.M;const p=[];for(const[s,y]of[[0,0],[-1,.05],[-1,GI*.62],[-1,GI],[1,GI],[1,GI*.5]]){const q=proj(M4.pt(g.M,[s*hw(y)*1.04,y,0]));p.push(q)}let ar=0;for(let i=0;i<6;i++){const a=p[i],b=p[(i+1)%6];ar+=a[0]*b[1]-b[0]*a[1]}if(ar<0)p.reverse();p.forEach((q,i)=>{V.kp[i*2]=q[0];V.kp[i*2+1]=q[1]});return g}
function stab(o,g){const k=o.k;k.st='ctl';k.fr=1;if(k.nm>=0&&k.nm<50)k.nm+=100;k.ht=0;A.gl=k;A.cam='glass';A.ts=1;crack(g.px*G.cw,g.py*G.ch,1);V.ck=1;V.kn=1;V.ckr=0;seq().tw(0,.11,e=>{V.ckr=e*2.2});gHold(k);A.shake=.085;haptic([220,30,70,30,40]);k.bv=26;V.rad=0;seq().tw(0,.3,e=>{V.ca=.012*(1-e)});later(.30,()=>{k.bv+=6})}
// 二、刀断成两截
function snapEnd(o,tk,ok,C){const k=o.k,M0=k.M.slice(),b=mkK(k.o,'ctl');b.nm=k.nm;b.pt='kB';b.M=M0.slice();b.rb=k.rb;k.rb=null;b.ra=k.ra;k.pt='kA';k.ht=b.ht=1;k.c=(PV.kA||[0,.17,0]).slice();b.c=(PV.kB||[0,.66,0]).slice();const sd=-o.r.sd||1,Y=V3.nz([M0[4],M0[5],M0[6]]);later(.07,ok(()=>{sfx.snap();freeK(k,[sd*1.7,4.6,2.5],[15,sd*9,sd*12]);freeK(b,[-sd*.9+Y[0]*1.5,2.4,1.5+Y[2]*.6],[-9,sd*3,-sd*7]);k.onW=v=>sfx.splash(v*.5);b.onW=v=>sfx.splash(v)}));later(.50,ok(()=>{A.cam='back'}));seq().tw(.62,.40,ok2(tk,e=>{A.ts=mix(.10,1,e)}));stampAt(1.35,ok,o)}
// 三、整个盾失控，刀一把接一把飞出去
function burstEnd(o,tk,ok,C){const k=o.k;later(.07,ok(()=>freeK(k,[-o.r.sd*1.6,2.6,3.4],[10,4,-12])));k.onW=v=>sfx.splash(v*.5);later(.46,ok(()=>{A.cam='back';sfx.burst()}));seq().tw(.50,.22,ok2(tk,e=>{A.ts=mix(.10,.85,e)}));const L=KN.filter(q=>q!==k&&q.st==='in').sort(()=>Math.random()-.5),sg=Math.sign(WH.w)||1;A.sw=1e-3;seq().tw(.46,.45,ok2(tk,e=>{A.sw=sg*17*e})).tw(.95,1.9,ok2(tk,e=>{A.sw=sg*mix(17,1.2,EZ.out3(e))}));
 L.forEach((q,i)=>later(.62+i/Math.max(1,L.length)*.55,ok(()=>{q.M=matOf(q);const p=M4.pt(q.M,[0,.5,0]),l=Math.hypot(p[0],p[1])||1,x=p[0]/l,y=p[1]/l,v=R(4.5,7.5);freeK(q,[-y*sg*v+x*1.8,x*sg*v+y*1.8+1.2,R(.8,4.8)],[R(-16,16),R(-10,10),sg*R(8,20)]);q.onW=w=>sfx.splash(w*.45);A.shake=Math.max(A.shake,.018);spark1(p,1,.4)})));stampAt(1.62,ok,o)}
function next(){const g=S.g;if(busy||mode!=='clash')return;sfx.swish();cutTo(()=>{ui.hide();g.n>1&&g.win>=0?toWin():toOver()})}

// ===== 飞刀王：刀一起拔出来，在月亮前面围成一圈，一起插回去 =====
const WT=.90;
function toWin(){const g=S.g,tk0=(fresh(),A.tk),ok=f=>()=>{if(tk0===A.tk)f()};busy=true;segGo(.5,.7);lay(g);setM('win');A.cam='win';mood(.95,1.05,1);const L=KN.slice(),n=Math.max(12,L.length),win=L.filter(k=>k.o===g.win);while(KN.length<n){const k=mkK(g.win,'in',0);k.nm=g.win;k.ex=1}const K=KN.slice(),a0=WH.a;
 const from=K.map(k=>k.ex?null:M4.mul(wheelM(),k.L)),sl=spk();later(.05,ok(()=>sfx.win()));
 // 圆圈：离盾多远、转到哪里
 const ring=(i,z,rot,r)=>{const a=i/n*TAU+rot,c=Math.cos(a),s=Math.sin(a),Y=[c,s,0],Z=[0,0,1],X=V3.x(Y,Z);return fromAx(X,Y,Z,[c*r,s*r,z])};K.forEach((k,i)=>{k.st='ctl';k.M=from[i]||ring(i,-.6,0,2.6)});
 seq().tw(.05,.50,ok2(tk0,e=>{K.forEach((k,i)=>{const q=EZ.io(clamp(e*1.35-i/n*.35)),T=ring(i,.95,e*.9,.62),F=from[i]||ring(i,-1.1,0,3.1);k.M=qM(slerp(nq(mQ(F)),nq(mQ(T)),q),V3.add(V3.mix(M4.pt(F,k.c),M4.pt(T,k.c),q),[0,0,1],.5*Math.sin(q*PI)),k.c)})})).tw(.55,WT+.05-.55-.10,ok2(tk0,e=>{K.forEach((k,i)=>{k.M=ring(i,.95+.35*EZ.out2(e),.9+e*1.5*(1+e),.62-.06*e)})}))
 .tw(WT-.05,.10,ok2(tk0,e=>{if(e>=1)return;K.forEach((k,i)=>{const F=ring(i,1.30,3.9,.56),q=e*e,T=kMat(i/n*TAU+3.9);k.M=qM(slerp(nq(mQ(F)),nq(mQ(T)),Math.min(1,q*1.6)),V3.mix(M4.pt(F,k.c),M4.pt(T,k.c),q),k.c)})})).at(WT+.051,ok(()=>{K.forEach((k,i)=>{k.st='in';k.a=wrap(i/n*TAU+3.9-WH.a);k.L=kMat(k.a);k.au=1;k.ht=.75;k.hd=1.1;k.bv=R(-13,13)});
  moon(0,1,1.12,9);tig(1,.8,.8);mood(1.1,1.2,1.1,7);A.shake=.05;haptic([90,40,60]);WH.vx+=1.0;wave([0,0,.2],.045,.9,1.7);V.rad=calm.matches?0:.09;V.rc=proj([0,0,.2]);lamp(0,[0,0,1.1],[1,.78,.36],4.5,-1);seq().tw(0,1.3,e=>{LA[0].i=4.5*(1-e)*(1-e)+.5});for(let i=0;i<150;i++){const a=R(0,TAU),v=R(2,8);emit({k:i%3?3:1,x:Math.cos(a)*.8,y:Math.sin(a)*.8,z:.1,vx:Math.cos(a)*v,vy:Math.sin(a)*v+1,vz:R(.5,4),g:i%3?6:1.1,dr:i%3?1.2:2.2,s:i%3?R(.005,.012):R(.010,.024),c:i%3?[2.8,1.7,.6]:[1.3,.88,.34],a:1,L:i%3?R(.4,1.1):R(1.6,3.4),r:R(0,6),w:R(-14,14),st:R(1.2,2.8),fi:.004,fo:.5,fl:WY})}K.forEach((k,i)=>{if(i%2)ripple(R(-1.6,1.6),R(-.5,2),.25)});ui.win(g.win);later(.9,ok(()=>tig(.6,.3,.25)))}));
 later(1.9,ok(()=>{busy=false;A.wt=0}));later(5.6,ok(()=>{if(mode==='win')toOverCut()}))}
const toOverCut=()=>cutTo(()=>{ui.hide();toOver()});
function goldRain(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<420){A.di=.035;emit({k:1,x:R(-2.4,2.4),y:R(2.2,3.2),z:R(-1,2.4),vx:R(-.25,.25),vy:R(-.5,-.1),vz:R(-.2,.2),g:.55,dr:.8,s:R(.009,.022),c:[1.25,.86,.34],a:1,L:R(3,5),r:R(0,6),w:R(-7,7),fi:.2,fo:.8,fl:WY})}}
function toOver(){const g=S.g;fresh();segGo(.4,.6);nmSet();lay(g);if(g.win>=0||g.nw){moon(0,1);KN.forEach(k=>{if(k.o===g.win||g.n===1)k.au=1})}mood(.95,1,1);setM('over');sfx.amb(0);if(g.n===1&&g.nw){g.nw=0;sfx.rec();later(.1,()=>{for(let i=0;i<40;i++)goldRain(1)})}}
// —— 每一格 ——
function sceneStep(dt,d){TW0+=d;if(A.sw){WH.a+=A.sw*d;WH.w=A.sw;TW0-=d}else{WH.w=segW(segAt(TW0),TW0);WH.a=rotAt(TW0)}while(SG.length>14&&SG[1].t<TW0-1)SG.shift();
 const e=1-Math.exp(-dt*MS.r);MO.red=mix(MO.red,MS.red,e);MO.au=mix(MO.au,MS.au,e);MO.lit=mix(MO.lit,MS.lit,e);const q=1-Math.exp(-dt*9);TG.eye=mix(TG.eye,TS.eye*(1+.10*Math.sin(V.t*2.3)),q);TG.thr=mix(TG.thr,TS.thr*(1+.18*Math.sin(V.t*7.1)*Math.sin(V.t*3.3)),q);TG.jaw=mix(TG.jaw,TS.jaw+.02*Math.sin(V.t*1.7),1-Math.exp(-dt*17));
 sfx.spin(A.ts<.5&&mode!=='clash'?0:Math.min(4,Math.abs(WH.w)*A.ts));
 // 每一把刀转过最下面那一点，「唰」一下
 for(const k of KN)if(k.st==='in'){const z=wrap(k.a+WH.a+PI/2);if(k.z!==undefined&&Math.abs(z)<.6&&z*k.z<0&&A.ts>.5&&(mode==='aim'||mode==='land'))sfx.pass(clamp(Math.abs(WH.w)/3.4));k.z=z}
 if(A.gl)gHold(A.gl);if(mode==='win'&&A.wt>=0&&MO.au>.5||mode==='over'&&MS.au)goldRain(dt)}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;   // low 手机横着拿：字在左边，盾在右边
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),12);fit($('hdT'),10);fit($('tpN'),16);for(const e of document.querySelectorAll('.who h2'))fit(e,22);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
// 每个人的绸带颜色（画面用的颜色换成网页用的）
const hue=i=>'rgb('+PCOL[colOf(i)].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
const ownOf=(p,i)=>i===p?'自己':nameOf(i);
const ui={
 hide(){$('stp').className='';$('mm').className='';$('num').className=''},
 spin(i){const h=$('panel').querySelector('h2');if(h){h.textContent=nameOf(i);fit(h,22)}},
 drawn(){const p=$('panel');p.querySelector('.sm').textContent='第一个出刀的是';p.append(btn('好，我先来','pri',endDraw));measure()},
 // 轮到谁
 turn(p){const g=S.g,b=bestOf(g);$('mm').className='';$('num').className='';$('hdN').replaceChildren(...(g.n===1?['第 '+(g.t+1)+' 刀']:[chip(p),nameOf(p)+'出刀']));txt('hdT',b<0?(g.n===1?(S.best?'最高 '+S.best+' 刀':'看你能插几刀'):'第 '+(g.t+1)+' 刀'):'最近：'+(g.n===1?'':nameOf(b)+' ')+mmOf(g.bg[b])+' 毫米');txt('tpN',g.n===1?'第 '+(g.t+1)+' 刀':nameOf(p));txt('tpT','点一下，甩出去');fits()},
 cnt(n){const e=$('num');e.textContent=n;e.className='';void e.offsetWidth;e.className='on'},
 shot(){$('num').className=''},
 // 隔几毫米
 mm(o){const e=$('mm'),near=o.r.near,far=o.mm>1200;$('mmI').hidden=!near;if(near)pic($('mmI'),'hx','好险！');const n=$('mmN');n.replaceChildren(document.createTextNode(far?'很稳':mmOf(o.mm)));if(!far)n.append(el('i',null,'毫米'));txt('mmT',o.lead&&S.g.t>1?'今局最近！':near?'差一点就撞到'+ownOf(o.p,o.r.by<S.g.kn.length&&!o.full?S.g.kn[o.r.by][1]:-1)+'的刀':far?'离旁边的刀很远':'离旁边的刀');e.className='';void e.offsetWidth;e.className='on'+(near||o.lead?' g':'');later(near?1.34:.68,()=>{if(e.classList.contains('on'))e.classList.add('off')})},
 full(){const e=$('mm');$('mmI').hidden=true;$('mmN').replaceChildren(document.createTextNode('插满了！'));txt('mmT','全部震掉，重新来');e.className='on g'},
 stamp(o){const g=S.g,solo=g.n===1;$('mm').className='';stamp('zd','撞刀！',solo?'插了 '+g.t+' 刀':nameOf(o.p),o.to===o.p?'撞到自己的刀':'撞到'+(o.to<0?'本来就在盾上的刀':nameOf(o.to)+'的刀'),'l')},
 next(){const g=S.g,p=$('panel');if(mode!=='clash')return;$('stp').classList.add('still');p.replaceChildren(btn(g.n>1&&g.win>=0?'看谁是飞刀王':'看结果','pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 win(i){stamp('fw','飞刀王',nameOf(i),'最近的一刀只隔 '+mmOf(S.g.bg[i])+' 毫米','w')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
const who=(s,n,t)=>{const h=el('div','ph who');h.append(el('p','sm',s),el('h2',null,n));if(t)h.append(el('p',null,t));return h};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(n>1?chip(i):el('span',null,i+1),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人开始':two(S.n)+'个人开始';measure()};
  ld.textContent='金盾一直转，轮流点一下，甩出飞刀。撞到盾上的刀就输；贴得离旁边的刀最近的，就是飞刀王。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){p.append(who('谁先出刀？',' '))},
 over(p){const g=S.g;if(g.n===1){p.append(head('插了 '+g.t+' 刀',(g.nw||g.t&&g.t>=S.best?'这是最高纪录':'最高 '+S.best+' 刀')+(g.bg[0]>0?'，最近隔 '+mmOf(g.bg[0])+' 毫米':''),g.t?'':'bad'))}else{const l=el('div','lst'),r=rankOf(g);r.forEach(i=>{const q=el('p',i===g.win?'wn':i===g.lose?'hi':'');q.append(chip(i),el('b',null,nameOf(i)),el('i',null,i===g.win?'飞刀王':i===g.lose?'撞刀':''),el('strong',null,g.bg[i]>=0?mmOf(g.bg[i])+' 毫米':i===g.lose?'—':'还没出刀'));l.append(q)});l.onscroll=()=>more(l);p.append(g.win>=0?head(nameOf(g.win)+'最准',nameOf(g.lose)+'撞到'+(g.hit===g.lose?'自己的刀':g.hit<0?'本来就在盾上的刀':nameOf(g.hit)+'的刀')):head(nameOf(g.lose)+'撞刀了','其他人还没出刀，没有飞刀王','bad'),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚撞刀最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
// 首页：盾慢慢转，插着几把不同颜色的刀
function homeSet(){fresh();segGo(.35,.55);nmSet();mood(1,1.05,1);[0,38,71,118,163,196,247,291,322].forEach((a,i)=>{const k=mkK([0,-1,2,4,-1,1,6,3,7][i],'in',a*PI/180+.3);k.nm=k.o})}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure()}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
const PLAY=['aim','fly','land','full'];
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0,lw=low();BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];
 if(PLAY.includes(mode)||mode==='clash'||mode==='win'){if(lw){BX[0]=IN[3]+w*.35;BX[1]=IN[0]+3;BX[3]=h*.90}else{BX[1]=IN[0]+(wide()?14:h<641?66:78);BX[3]=wide()?h*.845:IN[0]+(h-IN[0]-IN[2])*(h<641?.60:.612)}}
 else if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120);
 HP.x=lw?.675:.5;HP.l=lw?.36:wide()?.25:.235;HP.y=lw?.80+.18:wide()?.795+.125:(h<641?.755:.775);B.style.setProperty('--my',Math.round(lw?h*.32:(wide()?h*.70:BX[3]-(h<641?26:22)))+'px');B.style.setProperty('--ny',Math.round(lw?h*.56:HP.y*h-(wide()?h*.05:0))+'px');B.style.setProperty('--nx',lw?'22%':wide()?'62%':'78%')}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 盾连着刀柄的一圈，要放进画面的点
const RIM=[];for(let i=0;i<16;i++){const a=i/16*TAU;RIM.push([Math.cos(a)*1.36,Math.sin(a)*1.36,1.0])}
const fovOf=()=>G.cw<G.ch?1.02:low()?.80:.74;
// 平常看盾的镜头：月亮、手上的刀都照它摆
function baseShot(){const t=V.t,q=calm.matches?0:1;return fitCam({el:-.055+.012*q*Math.sin(t*.27),az:.030*q*Math.sin(t*.31),tgt:[0,0,0],fov:fovOf(),pts:RIM,box:[BX[0]+4,BX[1],BX[2]-4,BX[3]]})}
function shotOf(){const W=G.cw,H=G.ch,t=V.t,q=calm.matches?0:1,b=baseShot(),lw=low();A.base=b;
 if(mode==='home'||mode==='draw'||mode==='over')return fitCam({el:-.05+.02*q*Math.sin(t*.27),az:.13*q*Math.sin(t*.23),tgt:[0,0,0],fov:fovOf(),pts:RIM,box:[BX[0]+6,BX[1]+2,BX[2]-6,BX[3]-2]});
 if(mode==='win')return A.wt>.1||MO.au>.4?fitCam({el:-.06,az:.10*q*Math.sin(t*.4),tgt:[0,0,0],fov:fovOf(),pts:RIM,box:lw?[W*.38,H*.05,W*.98,H*.97]:wide()?[W*.2,H*.24,W*.8,H*.98]:[W*.03,H*.27,W*.97,H*.86]}):fitCam({el:-.06,az:0,tgt:[0,0,.6],fov:fovOf(),pts:RIM.map(p=>[p[0]*1.16,p[1]*1.16,1.2]),box:lw?[W*.38,H*.05,W*.98,H*.97]:wide()?[W*.2,H*.24,W*.8,H*.98]:[W*.03,H*.27,W*.97,H*.86]});
 if(A.cam==='near'&&A.cp){if(calm.matches)return b;const s=A.cp.r.sd||1,bx=lw?[W*.42,H*.02,W*.98,H*.98]:[W*.10,H*.20,W*.90,H*.74];// 插好以后盾还在转，镜头跟着那一把刀走
  const h=A.cp.k,f=mode==='land'&&h&&h.st==='in'?clamp(wrap(h.a+WH.a+PI/2),-.5,.5):0,cs=Math.cos(f),sn=Math.sin(f),rt=p=>[p[0]*cs-p[1]*sn,p[0]*sn+p[1]*cs,p[2]];return fitCam({el:.30,az:-.34*s,tgt:rt([.04*s,-1.02,.42]),fov:mix(fovOf(),.70,.6),pts:[[-.36,-1.50,1.0],[.36,-1.50,1.0],[-.34,-.72,0],[.34,-.72,0]].map(rt),box:bx,roll:.05*s})}
 if(A.cam==='back'||A.cam==='glass'||mode==='clash')return fitCam({el:-.03+.015*q*Math.sin(t*.5),az:.05*q*Math.sin(t*.4),tgt:[0,0,0],fov:fovOf(),pts:RIM,box:lw?[W*.40,H*.03,W*.98,H*.97]:wide()?[W*.2,H*.22,W*.8,H*.98]:[W*.02,H*.24,W*.98,H*.80]});
 return b}
function camera(dt){const near=A.cam==='near',t=near?.17:mode==='clash'?(A.cam==='back'?.34:.30):mode==='win'?.55:PLAY.includes(mode)?.34:.5,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:t,dt);
 // 月亮永远在盾的正后面，大小刚好比刀圈大一点
 if(!near||!MO.ok){const e=eyeOf(c),d=V3.sub([0,.06,0],e),l=V3.len(d),mr=1.66,z=mr/Math.hypot(l,mr),q=MO.ok&&!cut?1-Math.exp(-dt*7):1;MO.dir=V3.nz(V3.mix(MO.dir,V3.nz(d),q));MO.sz=mix(MO.sz,z,q);MO.ok=1}
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function dustIdle(dt){A.dd=(A.dd||0)-dt;if(A.dd<=0&&PT.length<160){A.dd=.30;emit({x:R(-3,3),y:R(-1.8,1.6),z:R(-1.5,2.6),vx:R(.02,.12),vy:R(-.02,.05),vz:R(-.05,.05),k:0,s:R(.003,.007),c:[1.0,.72,.36],a:.32*Math.min(1,V.amb*1.2),L:R(4,8),dr:.05,fi:1.5,fo:2.5,fl:-99})}}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}aimStep(dt);
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if(mode==='win'&&!busy)A.wt+=dt;
 V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;let d=dt*A.ts;const F=A.fl;if(F&&F.o.r.near&&!F.sl){const m=F.t0+FT-SLOW/VF-TW0;if(d>=m)d=Math.max(0,m)}sceneStep(dt,d);flyStep();stepG(d);stepP(d);dustIdle(dt);camera(dt)}
let last=0,tbK=-1,tbH=-1;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','over','draw'];
function hudStep(){const on=mode==='aim',k=on?Math.round(clamp(A.left/THINK)*400)/400:0;if(k!==tbK){tbK=k;$('tbB').style.transform='scaleX('+k+')'}const h=on&&A.left<3?1:0;if(h!==tbH){tbH=h;$('tb').classList.toggle('hot',!!h)}}
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();hudStep();pace(raw)}}
// —— 手指：点画面哪里都算；照手指碰到的那一刻算 ——
const lateOf=e=>{const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<1500?(t-last)/1000:0};
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;const on=e.target===cv||e.target===B||e.target===document.documentElement;if(mode==='aim'){if(e.target.closest&&e.target.closest('button,a'))return;if(e.cancelable)e.preventDefault();shoot(lateOf(e));return}
 if(!on||busy)return;if(mode==='win'&&A.wt>.4)toOverCut()});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||PLAY.includes(mode)&&!(e.target.closest&&e.target.closest('button,a,.sheet'))||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof FSnd!=='undefined'?new FSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;A.lk=NOW+350;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();if(mode==='aim')goHome(true)};
// 键盘：空格键等于点一下
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(e.code!=='Space'||!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;if(mode==='aim'){e.preventDefault();audioOn();shoot(lateOf(e))}});
// 转手机：镜头直接跳到新的位置；刀正插在屏幕上的话，裂纹照新的大小再裂一次
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1;if(A.gl&&V.ck){const lw=low();crack((lw?.70:.5)*G.cw,(lw?.52:.545)*G.ch,1)}});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：钟停下来；回来给一点时间准备
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden)save();else if(mode==='aim'){A.left=Math.max(A.left,4);A.cs=Math.max(A.cs,4);A.lk=NOW+500}});
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){fresh();mode='win';lay({kn:[[0,-1],[6000,1],[12000,2]]});KN[1].pt='kA';KN[2].pt='kB';const k=mkK(1,'ctl');measure();camTo(baseShot(),0);A.base=CM.k;k.M=handM(1);k.fr=1;AM.k=1;TG.thr=1;MO.red=.5;ripple(0,1,.5);V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,0,1],[1,1,1],.1);for(let j=0;j<6;j++)emit({k:j,x:0,y:0,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});crack(G.cw*.5,G.ch*.5,1);V.ck=.01;V.ckr=1;V.kn=1;stepG(.02);draw();draw();fresh();MO.red=0;mode='boot';CM.k=null}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['zd','fw','hx']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 // 印章、字、大按钮，先在开机画面后面摆两格，第一次用到才不会顿
 {const t=$('stp'),m=$('mm'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});pic(t.firstElementChild,'zd','');t.className='on l';pic($('mmI'),'hx','');$('mmI').hidden=false;$('mmN').textContent='12.3 毫米';m.className='on g';const d=el('div','acts');d.append(btn('换人数','',()=>{}));p.append(btn('看结果','pri',()=>{}),d);$('num').textContent='3';$('num').className='on';await fr();await fr();t.className='';m.className='';$('num').className='';p.replaceChildren()}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
