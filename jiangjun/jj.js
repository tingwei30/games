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
// ===== 画面 1：底子（从「十八铜人」搬来）：光、影子、金子的反光、粒子、气浪、屏幕裂开、最后合成 =====
// 坐标：x 向右，y 向上，z 朝镜头；地面 y=0，1 个单位 1 米。起跑线在 z=0，小金人往 -z 跑，将军站在 z=GZ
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
// 大门匾上的字
function plaqCv(t){const[c,k]=cv2(768,256);k.textAlign='center';k.textBaseline='middle';const A=[...t],z=Math.min(200,700/A.length);k.font='900 '+z+'px '+FNT;k.lineWidth=z*.03;A.forEach((g,i)=>{const x=384+(i-(A.length-1)/2)*z*1.10;k.strokeText(g,x,132);k.fillText(g,x,132)});return c}
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：[眼睛多亮, 多金, 谁的颜色, 变石头多少（将军、场地是多暗）] ——
const BI={bod:0,hed:1,bas:2,flg:3,rbd:4,rth:5,rsh:6,rar:7,brz:8,ban:9,gte:10};
// 每个人的颜色：没有红色
const PCOL=[[.05,.05,.05],[.030,.360,.205],[.700,.690,.620],[.045,.190,.470],[.860,.360,.045],[.330,.150,.440],[.085,.520,.520],[.830,.640,.110],[.800,.330,.450],[.400,.520,.110],[.210,.205,.200]],PLU=new Float32Array(PCOL.flat());
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec4 l=vec4(aP,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);vec3 n=octd(aN);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=int(aC.z*255.+.5);vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 老铜 1 磨亮的金 2 黑漆、铁 3 石头 4 眼睛 5 木头 6 布纹的铜 7 灯罩、炭火
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uPq,uFg;uniform sampler2D uTx;uniform float uGo;uniform vec3 uPl[11];   // uMr 倒影那一遍；uPq 匾的中心 y、宽、高、前面在哪里；uFg 远的地方多雾；uGo 赢的时候铜人变金
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
vec3 amb(vec3 N){return mix(vec3(.066,.038,.022),vec3(.052,.054,.062),N.y*.5+.5)*uAmb;}
float gR=0.;vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.15+cc*1.2+.42*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.055,.024,.0095),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,gR+mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
// 老铜：底是黑褐色的氧化层，凸的地方磨得发金，凹的地方黑垢加一点铜绿
vec3 brz(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx,float cl){vec3 P=vL*1.35+vG.z*.37;float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5,f2=trs(P*.7,w3);
  float rub=clamp(.95*cx+.80*smoothstep(.47,.62,a)*.45+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10-cl*.22,0.,1.);rub=smoothstep(.10,.72,rub);float gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.),pt=smoothstep(.46,.80,gr*(.45+1.1*tw(P*1.1+.6,w3)));
  vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),max(rub,uGo*(.55+.45*A)));F0=mix(F0,vec3(.030,.017,.010),smoothstep(.25,.85,gr)*.9);vec3 n=toW(normalize(B+f1*(.050+.05*cl)+f2*.055));gK=vec3(.020,.0085,.0035);gE=vec3(.95,.72,.42);
  vec3 q=gold(n,V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);if(pt>.01){Sf s;s.alb=vec3(.050,.115,.082);s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=.66;s.ao=A;q=mix(q,lit(s,vW,vS,1.6),pt*.55);}return q;}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vM+.5);bool rn=vB>3&&vB<8;
 if(rn)gR=.17;if(m==0&&vB<8){c=gld(B,V,w3,vL*(rn?2.6:.55)+vG.z*.3,A,cc*(rn?.8:1.25),cx);}
 else if(m==0)c=brz(B,V,w3,A,cc,cx,0.);
 else if(m==6){ // 珐琅：每个人的颜色
  float b=tw(vL*3.1,w3);Sf s;s.alb=uPl[int(vG.z+.5)]*(.75+.5*b)*(1.-.5*cc);s.F0=vec3(.05);s.em=s.alb*.10;s.N=toW(normalize(B+trs(vL*3.,w3)*.05));s.ro=.16;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==1)c=gld(B,V,w3,vL*(rn||vB==3?2.4:.6)+vG.z*.3,A,cc,cx);
 else if(m==2){ // 黑漆、铁：匾上有字
  float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0062,.0050,.0043)*(.7+.6*b);s.F0=vec3(.052);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.05));s.ro=.22+.14*b;s.ao=A;c=lit(s,vW,vS,1.7);
  if(vB==8&&B.z>.7){vec2 q=vec2(vL.x/uPq.y+.5,.5-(vL.y-uPq.x)/uPq.z);if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){vec4 t=texture(uTx,q);float tx=smoothstep(.40,.60,t.b);vec3 g1=toW(normalize(B+vec3(t.rg-.5,0.)*vec3(2.2,-2.2,0.)));gK=vec3(.05,.018,.003);c=mix(c,gold(g1,V,vW,vS,vec3(1.,.640,.190),.18,1.,1.6)*1.5+vec3(.40,.20,.04)*.5,tx);}}}
 else if(m==3){ // 石头：青石，凹处潮湿发黑
  vec3 P=vW*.42;float a=tw(P*.55,w3),b=tw(P*1.9+a*.3,w3),g=tw(P*6.7,w3),we=smoothstep(1.3,.0,vW.y+.8*(b-.5));vec3 f=tri(P*3.1,w3)-.5;Sf s;s.alb=mix(vec3(.044,.040,.036),vec3(.175,.158,.136),clamp(.5+2.4*(a-.5)+1.5*(b-.5)+.7*(g-.5),0.,1.))*(1.-.6*cc)*(1.+.35*cx)*mix(1.,.55,we);s.F0=vec3(.040);s.em=vec3(0.);s.N=toW(normalize(B+f*.42+trs(P*1.3,w3)*.35));s.ro=mix(.66,.34,we);s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 眼睛：醒来的时候里面有火；瞳孔不亮
  float pu=smoothstep(-.35,-.65,bq),e=vG.x;Sf s;s.alb=mix(vec3(.10,.055,.030),vec3(.006),pu);s.F0=vec3(.06);s.em=vec3(1.,.46,.10)*(3.4*e*e)*(1.-.92*pu)*(.55+.45*A);s.N=N;s.ro=.12;s.ao=A;c=lit(s,vW,vS,1.6);}
 else if(m==5){ // 布：披风、旌旗，暗红织金
  float a=tw(vL*.9,w3),b=tw(vL*7.,w3),g=smoothstep(.55,.62,texture(uNz,vL.xy*.55+vL.z*.2).w);Sf s;s.alb=mix(vec3(.085,.0085,.0070),vec3(.030,.0040,.0040),a)*(.7+.6*b)*(1.-.6*cc);if(vB==3)s.alb=mix(vec3(.66,.36,.040),vec3(.40,.19,.018),a)*(.75+.5*b);s.F0=vec3(.045)+vec3(.35,.20,.06)*g*.30;s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*4.,w3)*.10));s.ro=.55;s.ao=A;c=lit(s,vW,vS,1.7);}
 else{ // 灯罩、炭火：里面的光透过来
  float b=tw(vL*1.7,w3),lp=0.;Sf s;s.alb=mix(vec3(.46,.34,.20),vec3(.62,.50,.33),b)*(.5+.5*A);s.F0=vec3(.04);s.em=vec3(1.,.52,.15)*(lp*(.55+.75*b)*(.35+.65*nv)*1.2+(1.-lp)*(1.2+2.4*b))*(uFc.r*1.6);s.N=toW(normalize(B+trs(vL*2.,w3)*.05));s.ro=.5;s.ao=A;c=lit(s,vW,vS,1.7);}
 // 变成石头：从脚往上爬
 if(rn&&vG.w>.003){float h=vL.y+.10*(tw(vL*3.,w3)-.5)*2.,e=vG.w*1.25-.08,k=smoothstep(e+.05,e-.03,h);if(k>.01){float a=tw(vL*2.2,w3),b=tw(vL*8.,w3);Sf s;s.alb=mix(vec3(.060,.056,.052),vec3(.185,.172,.155),clamp(.5+2.2*(a-.5)+1.4*(b-.5),0.,1.))*(1.-.6*cc);s.F0=vec3(.04);s.em=vec3(0.);s.N=toW(normalize(B+(tri(vL*4.,w3)-.5)*.5));s.ro=.7;s.ao=A;c=mix(c,lit(s,vW,vS,1.7),k);c+=vec3(1.,.42,.10)*smoothstep(.05,.0,abs(h-e))*step(vG.w,.995)*1.6;}}
 if(rn)c*=1.22;if(vG.y>.003)c+=vec3(1.,.62,.20)*vG.y*(.012+.22*pow(1.-nv,2.4))*A;
 {float k=pow(1.-nv,3.4)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(uFc*vec3(1.,.62,.24)*.55+vec3(.10,.14,.21)*uAmb)*k*(.20+.50*A)*(m==3||m==5?.25:.75);}   // 背后火把、月光勾出来的边
 if(!rn)c*=mix(1.,.10,vG.w);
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
// —— 地面：湿的石板，照得出火光 ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW,vS;uniform mat4 uSM;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),0.,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+SHD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[12],uFg;uniform vec2 uRs;   // uRp 踩下去、落下来的水圈 x z 多久 多大
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;vec2 sz=vec2(1.25,1.25),q=p/sz;vec2 id=floor(q),f=(fract(q)-.5)*sz;float ed=min(sz.x*.5-abs(f.x),sz.y*.5-abs(f.y)),hh=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5),fd=1./(1.+D*D*.02);
 float jt=smoothstep(.030,.008,ed),n1=texture(uNz,p*.21+hh*.37).w,n2=texture(uNz,p*.73+hh).x,n3=texture(uNz,p*2.3).y,pd=smoothstep(.435,.56,texture(uNz,p*.085+.31).w*.7+n1*.3+.10*jt);   // pd 积水的地方
 vec2 g=(texture(uNz,p*.9+hh).xy-.5)*.30*(1.-pd)*fd+(vec2(hh,fract(hh*7.3))-.5)*.045*(1.-pd)+normalize(f+1e-4)*jt*.35*fd*(1.-.7*pd)+(texture(uNz,p*.6+vec2(uT*.02,uT*.013)).xy-.5)*.035*pd;
 for(int i=0;i<12;i++){vec4 r=uRp[i];if(r.w<=0.)continue;vec2 e=p-r.xy;float d=length(e)+1e-3,x=d-r.z*1.1,k=r.w*exp(-r.z*2.4)*exp(-x*x*60.)*(1.-exp(-d*9.));g+=e/d*cos(x*34.)*k*.6;}
 vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),fr=pow(1.-nv,5.),ro=mix(.42,.05,pd);vec2 uv=gl_FragCoord.xy/uRs,s0=uv+vec2(N.x,-abs(N.z)*.25+N.z*.55)*vec2(.16,.42)*min(1.,2.2/D+.05);
 vec3 rf=vec3(0.);float W=0.,sp=mix(.075,.012,pd)*min(1.,D*.22+.25);for(int i=0;i<9;i++){float z=float(i)/8.-.5,k=1.-abs(z)*1.2;rf+=textureLod(uRf,clamp(s0+vec2(N.x*.05*z,z*sp*2.),vec2(.003),vec2(.997)),mix(2.4,.6,pd)).rgb*k;W+=k;}rf/=W;
 vec3 al=mix(vec3(.034,.031,.028),vec3(.098,.090,.080),clamp(.5+1.3*(n1-.5)+1.1*(n2-.5)+.7*(n3-.5)+.55*(hh-.5),0.,1.))*(1.-.75*jt)*mix(1.,.42,pd);float nl=max(dot(N,uKey),0.),sh=shadow(vS,.003,1.8);
 vec3 c=al*(mix(vec3(.060,.036,.022),vec3(.050,.052,.062),.8)*uAmb*1.2+dif(vW,N)*1.15+uKeyC*nl*sh*.32);c+=rf*(.085+.92*fr+.26*pd)*mix(.70,1.,pd)*(1.-.6*jt*(1.-pd));c+=lan(vW,reflect(-V,N),ro)*(.05+.95*fr)*.8;
 float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,uFc*.050+vec3(.0050,.0046,.0046),fg);o=vec4(c*uDim,1.);}`;
// ===== 画面 3：将军怎么转、小金人怎么跑、怎么飞、校场、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,3,9],tgt:[0,1,0],fov:1.1,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.4],ca:0,vig:.44,sat:1.05,wv:[0,0,0,0],vp:null,ck:0,ckr:0,ckc:[.5,.5],kn:0,kp:new Float32Array(12),go:0,fg:.016,fl:1};   // fl 火盆的火多高（他一看，全部矮下去）
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const DG=PI/180,GS=1.72,GZ=-20.5,FZ=GZ+2.75*GS,LW=.86,FS=1.8;       // 将军放大几倍、站在哪里；令旗在哪里；跑道隔几米
// ——— 给 4-game.js、5-ui.js 用的 ———
// 将军 GN：ry 转到哪里（PI 背对大家，0 脸朝大家）、hr 头先转多少、eye 眼睛多亮、kn 跪下去多少、sk 震
const GN={ry:PI,hr:0,eye:0,kn:0,sk:0},FL={on:true,x:0,y:0,z:0,a:0};
// 小金人 RU[i]：x z、y 离地、w 跑得多像在跑 0–1、ph 脚步、c 颜色、tum 翻跟斗转到哪里、rol、st 变石头 0–1、gold、up 举旗
const mkR=i=>({i,on:false,x:0,y:0,z:0,w:0,ph:i*1.7,c:i+1,tum:0,rol:0,st:0,gold:0,up:0,yw:0,tr:0});
const RU=Array.from({length:5},(_,i)=>mkR(i));
let MK={eye:[{c:[.129,5.291,.391],r:.0825},{c:[-.137,5.291,.391],r:.0825}],hand:{c:[-.203,.59,.15]},fire:[0,1.13,0],plq:{c:[0,8.02,1.12],w:2.1,h:.72}},PV={hed:[0,4.75,0],rbd:[0,.42,0],rth:[-.11,.42,0],rsh:[-.11,.22,0],rar:[-.2,.7,0]};
const ab=(p,M)=>M4.chain(M4.T(p[0],p[1],p[2]),M,M4.T(-p[0],-p[1],-p[2])),MIR=M4.S(-1,1,1);
const genM=()=>{const r=M4.chain(M4.T(.03*GN.sk*Math.sin(V.t*61),.9*GS-GN.kn*.85*GS,GZ),M4.S(GS));GN.B=M4.mul(r,M4.Y(GN.ry));GN.M=M4.chain(GN.B,M4.X(GN.kn*.16));GN.H=M4.mul(GN.M,ab(PV.hed,M4.chain(M4.Y(GN.hr),M4.X(GN.kn*.30))))};
function runM(m){const w=m.w*(m.y>.05?0:1),f=m.ph,s=Math.sin(f),c=Math.cos(f),up=m.up,fly=clamp(m.y*2)*(m.up?0:1),root=M4.chain(M4.T(m.x,m.y+.05*Math.abs(s)*w,m.z),M4.Y(PI+m.yw),m.tr?M4.Z(.035*m.tr*Math.sin(V.t*47+m.i*2)):M4.I(),m.tum||m.rol?M4.chain(M4.T(0,.5,0),M4.Z(m.rol),M4.X(m.tum),M4.T(0,-.5,0)):M4.I()),body=M4.mul(root,ab(PV.rbd,M4.X((14*w-4*up)*DG))),O={b:body};
 const leg=(S,q)=>{const s1=Math.sin(f+q),th=w*(-9-47*s1)+fly*(q?34:-66),kn=w*(30+42*Math.max(0,Math.cos(f+q)))+fly*74,U=M4.chain(S,ab(PV.rth,M4.X(th*DG)));return[U,M4.mul(U,ab(PV.rsh,M4.X(kn*DG)))]},arm=(S,q,u)=>M4.chain(S,ab(PV.rar,M4.chain(M4.Z((-5-34*fly-6*u)*DG),M4.X((35*(1-w)*(1-u)+w*(4+52*Math.sin(f+q))-fly*(q?60:120)-168*u)*DG))));
 [O.tR,O.sR]=leg(body,0);[O.tL,O.sL]=leg(M4.mul(body,MIR),PI);O.aR=arm(body,PI,up);O.aL=arm(M4.mul(body,MIR),0,0);m.O=O;return O}
// 两道金光 BM：k 多亮，b 照在地上哪里；one 只瞪一个人（第几条跑道），t0 到 t1 是从几秒扫到几秒
const BM={k:0,b:[0,0,0],one:-1,t0:0,t1:0};
const VBM=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec3 uA[2],uB,uCam;out vec2 u;void main(){float s=gl_InstanceID==0?1.:-1.;vec3 a=uA[gl_InstanceID],b=uB+vec3(s*.26,0.,0.),d=b-a,p=a+d*aP.x,n=normalize(cross(d,uCam-p));p+=n*mix(.20,.74,aP.x)*(aP.y*2.-1.);u=vec2(aP.x,aP.y*2.-1.);gl_Position=uVP*vec4(p,1.);}`;
const FBM=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform float uK,uT;void main(){float y=u.y*u.y,g=exp(-y*4.5)*smoothstep(1.,.72,abs(u.y)),n=texture(uNz,vec2(u.x*2.1-uT*.8,u.y*.10+.3)).w*.6+texture(uNz,vec2(u.x*6.3-uT*1.6,u.y*.26)).x*.4,c=exp(-y*70.);float a=(g*(.20+.95*smoothstep(.34,.72,n))*(.34+.66*exp(-u.x*2.2))+c*.55*(1.-.5*u.x))*smoothstep(0.,.012,u.x)*smoothstep(1.,.90,u.x+.05*y)*uK;o=vec4(vec3(1.,.64,.25)*a*1.25,0.);}`;
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>12)RPL.shift()}
const FLK=Array.from({length:64},(_,i)=>[i*1.7%6.28,3.1+i*.37%2.3,7.3+i*.61%3.1]),flick=(i,t)=>{const f=FLK[i&63];return .80+.13*Math.sin(t*f[1]+f[0])+.09*Math.sin(t*f[2]+f[0]*2.)+.05*Math.sin(t*17.3+f[0])};
const BRZ=[];for(let k=0;k<5;k++)for(const s of[-1,1])BRZ.push([s*3.55,1.6-k*4.6]);const BAN=[];for(let k=0;k<5;k++)for(const s of[-1,1])BAN.push([s*4.9,-.9-k*4.6,s]);
function stepG(dt){for(const r of RPL)r.t+=dt;GN.sk*=Math.exp(-dt*5);
 if(!calm.matches||Math.random()<.4)for(const[x,z]of BRZ){if(Math.random()>dt*20*(.25+.75*V.fl))continue;emit({k:4,x:x+R1(-.16,.16),y:1.12+R1(-.02,.06),z:z+R1(-.16,.16),vx:R1(-.08,.08),vy:R1(.7,1.5)*(.25+.75*V.fl),vz:R1(-.08,.08),dr:.7,s:R1(.13,.24)*(.4+.6*V.fl),gr:-.06,c:[R1(.75,1),.5,.2],a:.95,L:R1(.4,.75),r:R1(0,6),w:R1(-1.5,1.5),fi:.05,fo:.3,fl:-9,tp:1.1});if(Math.random()<.10*V.fl)emit({k:0,x,y:1.4,z,vx:R1(-.4,.4),vy:R1(.8,1.9),vz:R1(-.4,.4),dr:.4,s:R1(.007,.015),c:[2.6,1.1,.3],a:1,L:R1(.8,2),fi:.02,fo:.8,fl:-9,g:-.2})}}
const KEY0=V3.nz([-.44,.80,.52]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,40),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

const NIN=120,IA=new Float32Array(NIN*16);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./jiangjun-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pwt=P(VWT,FWT);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);G.pbm=P(VBM,FBM);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];for(const p of H.parts)PV[p.name]=p.pivot;fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.tx=relief(plaqCv('点将台'),768,256,2,gl.CLAMP_TO_EDGE,G.prl);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},MOON=[-.34,.60,-1,.060];
const G0=[0,0,0,0],putM=(M,g=G0)=>{gl.vertexAttrib4f(3,M[0],M[4],M[8],M[12]);gl.vertexAttrib4f(4,M[1],M[5],M[9],M[13]);gl.vertexAttrib4f(5,M[2],M[6],M[10],M[14]);gl.vertexAttrib4f(6,g[0],g[1],g[2],g[3])};
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[1.95*ky,1.62*ky,1.22*ky],pr=M4.persp(V.fov,W/Hh,.12,130);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,I0=M4.I(),X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],ex=V.eye,ez=ex[2];skyT(W,Hh);
 const fi=1.12*clamp(V.bk,0,2)*(.25+.75*V.fl)*(.93+.07*flick(3,t)),FC=[1*fi*.78,.60*fi*.78,.26*fi*.78];ST.dc=ST.tri=0;
 genM();const rs=RU.filter(m=>m.on);for(const m of rs)runM(m);const zs=rs.map(m=>m.z),za=rs.length?Math.max(...zs)+1.2:2,zb=rs.length?Math.min(...zs)-1.2:-2,SM=fitSM(boxQ(-3.4,3.4,0,1.9,Math.max(zb,za-13),za),[0,.8,(za+Math.max(zb,za-13))/2],.05);
 const TL=BRZ.map(([x,z],i)=>({p:[x*.97,1.55,z],i:flick(i,t)*(.12+.88*V.fl),d:Math.abs(z-(ez-7.5))})).sort((a,b)=>a.d-b.d),LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{if(l.i>.005){LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3);return}const q=TL[j];LP.set([...q.p,.22],j*4);const k=q.i*V.bk*7.4*clamp(1.6-q.d*.06);LC.set([k,k*.55,k*.20],j*3)});
 let ni=0;const IS={},put=(n,m,g)=>{if(ni>=NIN)return;const o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=g[0];IA[o+13]=g[1];IA[o+14]=g[2];IA[o+15]=g[3]},grp=(n,f)=>{const a=ni;f();IS[n]=[a,ni-a]},rg=m=>[0,m.gold,m.c,m.st],gg=[GN.eye,V.go*.5,0,0];
 grp('bod',()=>put(0,GN.M,gg));grp('hed',()=>put(0,GN.H,gg));grp('bas',()=>put(0,GN.B,[0,0,0,0]));
 grp('rbd',()=>rs.forEach(m=>put(0,m.O.b,rg(m))));grp('rth',()=>rs.forEach(m=>put(0,m.O.tR,rg(m))));grp('rsh',()=>rs.forEach(m=>put(0,m.O.sR,rg(m))));grp('rar',()=>rs.forEach(m=>put(0,m.O.aR,rg(m))));grp('rth-',()=>rs.forEach(m=>put(0,m.O.tL,rg(m))));grp('rsh-',()=>rs.forEach(m=>put(0,m.O.sL,rg(m))));grp('rar-',()=>rs.forEach(m=>put(0,m.O.aL,rg(m))));
 grp('flg',()=>{const u=rs.find(m=>m.up>.3);if(u&&FL.hand){const c=M4.pt(u.O.aR,MK.hand.c);put(0,M4.chain(M4.T(c[0],c[1],c[2]),M4.Y(.22*S(t*2)),M4.Z(.09*S(t*3)),M4.S(FS)),[0,.3,0,0])}else if(FL.on)put(0,M4.chain(M4.T(FL.x,FL.y+.60*FS,FZ),M4.Y(.12*S(t*1.1)),M4.Z(.02*S(t*1.4)),M4.S(FS)),[0,.12,0,0])});
 grp('brz',()=>BRZ.forEach(([x,z])=>put(0,M4.T(x,0,z),[0,0,0,0])));grp('ban',()=>BAN.forEach(([x,z,s],i)=>put(0,M4.chain(M4.T(x,0,z),M4.Y(s>0?PI:0),M4.Y(.10*S(t*.9+i*1.3))),[0,0,0,0])));grp('gte',()=>put(0,M4.chain(M4.T(0,0,GZ-9),M4.S(1.55)),[0,0,0,0]));
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.rg||0),Math.sin(V.rg||0));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx||G.nz);u.uGo&&gl.uniform1f(u.uGo,V.go);u.uPl&&gl.uniform3fv(u.uPl,PLU);u.uPq&&gl.uniform4f(u.uPq,MK.plq.c[1],MK.plq.w,MK.plq.h,MK.plq.c[2]);u.uFg&&gl.uniform4f(u.uFg,14,V.fg,0,0);return u};
 const inst=(m,n,k=n)=>{const[a,c]=IS[k]||[0,0],r=m.rg[n];if(!c||!r)return;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c};
 const men=m=>{gl.bindVertexArray(m.vi);for(const n of['rbd','rth','rsh','rar'])inst(m,n);gl.frontFace(gl.CW);for(const n of['rth','rsh','rar'])inst(m,n,n+'-');gl.frontFace(gl.CCW);inst(m,'flg')},room=m=>{gl.bindVertexArray(m.vi);for(const n of['hed','bod','bas','brz','ban','gte'])inst(m,n)},all=m=>{men(m);room(m)};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}if(GN.eye>.02)for(const e of MK.eye){const p=M4.pt(GN.H,e.c),d=Math.hypot(p[0]-ex[0],p[1]-ex[1],p[2]-ez),k=GN.eye*(.92+.08*S(t*31))*(.30+.70*ss(9,26,d));PA.set([p[0],p[1],p[2],(.05+.0135*d)*(.6+.4*GN.eye),1.9*k,.92*k,.26*k,.85,0,0,0,0,0,0,1,.5],pn*16);pn++}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=(fl)=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform3fv(u.uFc,FC);gl.uniform4fv(u.uPj,PJ);gl.uniform4f(u.uMd,MOON[0],MOON[1],MOON[2],MOON[3]);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uK,V.sk??1);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);men(G.ml);gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
 {const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);all(G.ml);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);all(M);gl.disable(gl.CULL_FACE);
 {const u=com(G.pwt,vp);gl.uniform4f(u.uWr,44,0,ez+4,GZ-10);const R8=new Float32Array(48);RPL.forEach((r,i)=>R8.set([r.x,r.z,r.t,r.a],i*4));gl.uniform4fv(u.uRp,R8);gl.uniform2f(u.uRs,W,Hh);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 if(BM.k>.004){const p=G.pbm,u=p.u;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.depthMask(false);gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform3fv(u.uA,new Float32Array(MK.eye.flatMap(e=>M4.pt(GN.H,e.c))));gl.uniform3fv(u.uB,BM.b);gl.uniform3fv(u.uCam,V.eye);gl.uniform1f(u.uK,BM.k);gl.uniform1f(u.uT,t%900);bindT(p,'uNz',0,G.nz);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,2);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)}
 flat(vp,V.eye);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);bindT(G.pc,'uCk',2,G.ck||G.nz);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);gl.uniform1f(c.uKn,V.kn);gl.uniform2fv(c.uKp,V.kp);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// 每个颜色的小金人拍一张大头照，放在按钮上（拍一次，留着用）
const PTR={};
function face(c){if(PTR[c])return PTR[c];const m=RU[0],o=Object.assign({},m),on=RU.map(r=>r.on),v=Object.assign({},V),fl=FL.on,k=CM.k,w=CM.v,L=LA.map(l=>l.i),E=GN.eye;RU.forEach(r=>r.on=false);Object.assign(m,mkR(0),{on:true,c,z:60,x:0,yw:PI,w:0});FL.on=false;GN.eye=0;LA.forEach(l=>l.i=0);lamp(0,[-1.3,2.0,61.8],[1,.80,.52],2.2,.5);lamp(1,[1.5,1.2,61.2],[1,.55,.22],1.1,.4);Object.assign(V,{fade:1,dim:1,key:1.25,amb:1.1,bk:.2,vig:0,ck:0,rad:0,ca:0,go:0,roll:0,sh:[0,0]});SK[0]=SK[1]=0;V.wv=[0,0,0,0];
 const z=Math.min(G.cw,G.ch,320),x0=(G.cw-z)/2,y0=(G.ch-z)/2;camTo(fitCam({el:.10,az:-.20,tgt:[.02,.80,60],fov:.40,pts:[[-.30,.52,60],[.33,.52,60],[0,1.13,60]],box:[x0+z*.07,y0+z*.07,x0+z*.93,y0+z*.99]}),0);const pt=PT.splice(0);draw();const cn=document.createElement('canvas');cn.width=cn.height=200;const x=cn.getContext('2d'),q=cv.width/G.cw;x.imageSmoothingQuality='high';x.drawImage(cv,x0*q,y0*q,z*q,z*q,0,0,200,200);
 PT.push(...pt);Object.assign(m,o);RU.forEach((r,i)=>r.on=on[i]);Object.assign(V,v);FL.on=fl;GN.eye=E;LA.forEach((l,i)=>l.i=L[i]);CM.k=k;CM.v=w;return PTR[c]=cn}
// —— 镜头 ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(V.eye[1]<.32)V.eye[1]=.32;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// —— 屏幕裂开：从刀尖顶到的那一点往外。红、绿 = 每一块玻璃把画面推歪多少，蓝 = 裂缝 ——
function crack(px,py,sz=1){const w=Math.min(1150,Math.round(G.cw*2)),q=w/G.cw,h=Math.round(G.ch*q),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),u=Math.min(w,h);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';const cx=px*q,cy=py*q;
 const ln=(p,e,wd,b,bend=.03)=>{const l=Math.hypot(e[0]-p[0],e[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+e[0])/2+R(-l,l),(p[1]+e[1])/2+R(-l,l));x.lineTo(e[0],e[1]);x.stroke()};
 const n=19,K=10,r0=u*.030*sz,rad=Math.hypot(w,h)*.80*sz,lw=u*.0040,U=[],a0=R(0,TAU);for(let i=0;i<n;i++){const a=a0+(i+R(-.38,.38))/n*TAU,c=[],dr=R(-.06,.06);c.L=i%3===0?1:R(.30,.86);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),g=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(g)*r,cy+Math.sin(g)*r])}U.push(c)}
 for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=6+98*Math.pow(f,1.6);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
 x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05);if(on&&k>1&&Math.random()<.30){const t=R(.25,.8),z=[mix(A[k][0],mix(A[k+1][0],B[k+1][0],t),R(.5,1)),mix(A[k][1],mix(A[k+1][1],B[k+1][1],t),R(.5,1))];ln(A[k],z,lw*.34,60+90*f)}}}
 const nb=46;for(let i=0;i<nb;i++){const g=R(0,TAU),r=r0*R(.9,3.4)*R(.6,1),p=[cx+Math.cos(g)*r,cy+Math.sin(g)*r],l=r0*R(.12,.5),z=R(0,TAU);ln(p,[p[0]+Math.cos(z)*l,p[1]+Math.sin(z)*l],lw*R(.3,.9),R(50,150)*(1-r/(r0*3.8)))}
 if(!G.ck)G.ck=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);V.ckc=[px/G.cw,1-py/G.ch]}
/* 将军回头的声音。全部当场算出来，没有录音档。
   半夜的皇城大校场，很空，回声很远。平常有节奏、有风、有脚步；将军一回头 look()，一刀全部切断，只剩一声「铛！」，然后是真的静——
   一直静到 back()（或换画面）：中间 run 每一格还在叫也不会出声。
   HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag() */
class JSnd{
  static HIT={ui:.01,card:.01,swish:.09,tick:.01,draw:.012,go:.005,kn:.005,pad:.002,rel:.002,creak:.05,look:.05,fake:.035,scan:.2,zap:.3,drop:.012,back:.36,slo:.02,grab:.06,win:.6,stone:1,bad:.02,rec:.01};
  /* 每样东西多大声 */
  static G={tk:.5,sw:.17,tt:.9,dw:.55,pd:.4,rl:.3,dr:.5,cy:.36,kn:.65,gh:.2,rn:.3,ck:.55,lk:.9,fk:.4,sc:.42,zp:.37,dp:.66,bk:.5,wi:.034,fl:.1,fr:.05,hb:.16,hn:.045,sl:.32,gr:.62,wk:.95,hr:.42,st:.7,bd:.5,cd:.7,be:.27};
  /* 好几个版本并排：[几个, 每个几秒] */
  static SL={tk:[4,.12],tt:[4,.14],pd:[15,.18],rl:[5,.1],dr:[4,.8],kn:[12,.55],gh:[4,.16],rn:[5,2.4],dp:[3,1.3],cd:[2,.4],be:[2,.7]};
  static SR={wi:24000,fl:24000,fr:24000,hb:24000,hn:24000,sw:32000,sl:32000,hr:32000,rn:32000};
  /* 五条跑道：[一圈几秒, 几步, 多高, 左右] */
  static RN=[[2,15,2350,-.5],[2.15,15,2630,.3],[2.28,19,2090,.6],[2.2,16,2960,-.25],[2.36,19,1870,.05]];
  static SE={};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.sv=null;this.rn=null;this.qs=false;this.qf=this.g0=-9;
    this.q=['tk','sw','tt','dw','pd','rl','dr','cy','kn','rn','ck','lk','gh','fk','sc','zp','dp','bk','ir','wi','fl','fr','hb','hn','sl','gr','wk','hr','st','bd','cd','be'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||JSnd.MK[j.k](JSnd.kit(JSnd.SE[j.k]||7,JSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1700,1300,2,1.6],sw:[.26,.08,2600,1600,.8,.9],tt:[.04,.0004,1500,1100,2,1.8],dw:[.3,.001,1200,900,1.4,1.6],pd:[.07,.0006,620,420,1.6,2.4],rl:[.03,.0005,1500,1100,2,1.4],dr:[.4,.002,260,120,.9,3],cy:[.6,.001,4200,3000,.6,1.8],kn:[.2,.001,420,240,1.2,3],ck:[.4,.02,340,300,1.2,2],lk:[.3,.047,1400,500,.4,3.4],fk:[.25,.05,300,200,2,2],sc:[.7,.3,5200,6400,3,.8],zp:[.8,.2,900,1500,3,1.6],dp:[.2,.001,1700,1200,2,2],bk:[.6,.05,300,180,1,2],
    sl:[.4,.03,420,110,1,2],gr:[1,.057,3600,3000,.8,2],wk:[1.6,.597,300,120,.6,3],hr:[1.4,.1,330,340,2,2],st:[1.1,.98,900,240,1,2],bd:[.4,.01,300,200,1.4,2.4],cd:[.08,.001,700,420,1.2,2],be:[.3,.001,2100,2000,4,1.6]};
  _fb(k,o){const p=JSnd.FB[k];if(!p)return JSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:JSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||JSnd.MK[k](JSnd.kit(JSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 脚步、石头、金光：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 回头、膝盖、鼓、手指走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：风、旌旗、火盆、心跳、号角
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of JSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...JSnd.BK].map(k=>b[k]);return this.b=b}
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
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.kt=null;this.zn=this.pn=[];this.cl=this.still=false;this.qf=this.g0=-9;this.sv=this.rn=null;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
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
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、pp 左右会动 [从哪里, 第几秒, 到哪里…]、f 低通、i 第几个版本、o 跳过几秒 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=JSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s;const end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=o.g==null?.5:o.g;
    v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：很空的风、旌旗、火盆、远远一声低低的号角；v 越大越紧，过了一半开始有心跳一样的低鼓。只是滑到新的大小，不重开，每一格都叫也可以；将军看着的时候只记住，不出声 */
  amb(v=0){v=this._k(v);if(this.want&&this.as&&!this.still&&!this.qt&&Math.abs(v-this.ak)<.02)return;this.ak=v;this.want=true;if(this._big()&&!this.sv&&!this.qs)this._am(.5)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||this.qs||!this.live())return;const c=this.c,G=JSnd.G,k=this.ak,K=['wi','fl','fr','hb','hn'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,n==='hb'?0:Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,h=Math.max(0,k-.35)/.65,g=[G.wi*(.7+.3*k),G.fl*(.5+.5*k),G.fr,G.hb*Math.pow(h,1.2),G.hn*(.45+.55*k)];if(this.still){this.still=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain,r=s.playbackRate;p.cancelScheduledValues(t);p.setTargetAtTime(g[i],t+w,d);r.cancelScheduledValues(t);r.setTargetAtTime(i===3?1+.4*h:1,t+w*.5,.08)})}
  /* 底先静下来：循环照跑，只是没有声音 */
  _ax(d=.05){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,d/5);q.gain.setValueAtTime(0,t+d)}this.still=true}
  /* 把某几类还在响的收掉；没写就是全部 */
  _off(S,d){for(const v of[...this.V])if(!S||S.includes(v.S))v.stop(d)}
  /* 别的先让开 */
  _duck(S,g,d=.012){const t=this.t;for(const v of this.V)if(!v.x&&S.includes(v.S)&&v.f)v.f.gain.setTargetAtTime(g,t,d)}
  /* 能不能出声。正在静的话，下一个声音来了就打开；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,S='s',a=1){const id=this.wn,t=this.t,B=JSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  /* 将军敲的节奏：「咚……咚……咚咚」，大木鱼加低鼓。i 第几下（四下一轮，每一下高低轻重不同），v 越急越亮、越短。
     听到「一、二」就知道这一轮多快，二跟三的中间他身上的甲片轻轻「嚓」一下，带着人往前跑；石头响了就不要了。敲完就留白，不补东西：停下来的那一刻才紧张 */
  kn(i=0,v=0){if(!this._big()||this._gap('kn',.06))return;this._wk(.3);i=((this._i(i,0,1e9)%4)+4)%4;v=this._k(v);const R=this._r,t=this.t,p=this.kt,G=JSnd.G,B=i===1&&p&&p[1]===0?t-p[0]:0;this.kt=[t,i];this._off('g',.01);this._duck('kc',.35,.01);this._p('kn',G.kn*[1,.92,.8,1.06][i]*(.9+.1*v)*R(.97,1.03)*(t-this.g0<.15?.5:1),'k',{t,i:i*3+this._nx('k'+i,3),r:(1+.1*v)*R(.995,1.005),to:this.b.e,w:.2-.08*v});
    if(B>.2&&B<1.3)this._p('gh',G.gh*R(.85,1.1),'g',{t:t+.5*B,r:R(.95,1.05)*(1+.08*v),p:R(-.3,.3),w:.06})}
  /* 几个小金俑在跑：五个人五条「嗒嗒嗒嗒」，快慢、高低、左右都不同。每一格都叫，w 只是把第几条开到多大；放手那一条 .02 秒就没有。.3 秒没有人叫也自己收掉 */
  run(w=0){w=+w||0;w=w<0?0:w>5?5:w;this._ck();if(w<.02){this._rx(.025);return}if(this.qt||this.qs||this.sv||!this.live(1))return;const c=this.c,t=this.t,G=JSnd.G;if(this.cl)this._gate(.12);clearTimeout(this.tz);if(!this.o.ctx)this.tz=setTimeout(()=>this._rx(.05),300);
    if(!this.rn){if(!this._has('rn')){this.warm();return}const f=c.createGain(),N=JSnd.RN,L=JSnd.SL.rn[1],ns=[f],S=[],Q=[];for(let i=0;i<5;i++){const s=c.createBufferSource(),q=c.createGain(),o=i*L;s.buffer=this.buf('rn');s.loop=true;s.loopStart=o;s.loopEnd=o+N[i][0];q.gain.value=0;s.connect(q);let x=q;if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=N[i][3];q.connect(p);x=p;ns.push(p)}x.connect(f);s.start(t,o+Math.random()*N[i][0]);S.push(s);Q.push(q);ns.push(s,q)}
      f.connect(this.b.h);const w=c.createGain();w.gain.value=.045;f.connect(w);w.connect(this.b.w);ns.push(w);const V=this._go(S,ns,t+9999,'rn');V.f=f;V.S='n';this.rn={V,S,Q,a:[0,0,0,0,0],at:-9}}
    const N=this.rn;if(t-N.at<.014)return;N.at=t;for(let i=0;i<5;i++){const a=w-i<0?0:w-i>1?1:w-i;if(Math.abs(a-N.a[i])<.01&&a>0&&a<1)continue;N.Q[i].gain.setTargetAtTime(G.rn*Math.pow(a,.8),t,a<N.a[i]?.007:.025);N.S[i].playbackRate.setTargetAtTime(.78+.22*a,t,.04);N.a[i]=a}}
  _rx(d){clearTimeout(this.tz);const n=this.rn;if(n){this.rn=null;n.V.stop(d)}}
  /* 手指按下去：马上响，五块五个高低，几个人几乎同时按的话后面的小一点；放开：轻轻一下。将军看着的时候都不出声 */
  pad(i=0){if(!this._big()||this.qs)return;i=this._i(i,0,1e9)%5;if(this._gap('p'+i,.03))return;const t=this._n(),n=(this.pn=(this.pn||[]).filter(x=>t-x<.06)).push(t);this._p('pd',JSnd.G.pd*[1,.7,.56,.48,.42][Math.min(4,n-1)]*this._r(.93,1.04),'p',{t,i:i*3+this._nx('q'+i,3),r:this._r(.99,1.01),p:(i-2)*.22,to:this.b.e,w:.04})}
  rel(i=0){if(!this._big()||this.qs)return;i=this._i(i,0,1e9)%5;if(this._gap('r'+i,.03))return;this._p('rl',JSnd.G.rl*this._r(.9,1.05),'p',{t:this._n(),i,r:this._r(.98,1.03),p:(i-2)*.22,to:this.b.e,w:.02})}
  _n(){return this.o.ctx?this.t:this.c.currentTime+.001}
  /* 石台开始转「嘎——」。真的、骗人的，前 .38 秒是同一段声音、同样大小、同样快慢，一个随机数都没有，听不出来；骗人的到 .38 秒（或者 fake() 来了）才收掉，真的等 look() 来切断 */
  creak(k=0){if(!this._big()||this._gap('ck',.1))return;const t=this.t,v=this._p('ck',JSnd.G.ck,'c',{t,w:.06}),n=this.rn;this._off('g',.02);this._duck('k',.4,.02);if(n){const g=n.V.f.gain;g.setTargetAtTime(.55,t,.02);g.setTargetAtTime(1,t+.44,.06)}if(!(+k>0)&&v.f){v.f.gain.setValueAtTime(1,t+.38);v.f.gain.setTargetAtTime(0,t+.38,.014)}}
  /* 回头！一刀把所有声音切断（底、脚步、鼓、回音，连一点尾巴都不留），.05 秒「铛！」——铜钹打下去马上被手按住，眼睛里的火「轰」地点着；然后完全没有声音，直到 back() */
  look(){if(!this._big()||this._gap('lk',.3))return;this.wn++;this.sv=null;clearTimeout(this.ts);const t=this.t;this.qs=true;this._rx(.016);this._off('',.016);this._ax(.016);const r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(0,t,.003);r.setValueAtTime(0,t+.03);this.qf=t+.5;this._p('lk',JSnd.G.lk,'x',{t,to:this.b.e,w:0});if(!this.o.ctx){clearTimeout(this.tq);this.tq=setTimeout(()=>this._wk(1.2),9000)}}
  /* 不静了：底慢慢回来，脚步可以响了，回音打开 */
  _wk(d=.4,w=0){if(!this.qs)return;this.qs=false;clearTimeout(this.tq);const t=this.t,r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(1,t+.05,.05);this._am(d,w)}
  /* 骗人的：石头「咕咕」一声，像在偷笑 */
  fake(){if(this._no('fk',.2))return;this._off('c',.05);this._p('fk',JSnd.G.fk*this._r(.95,1.03),'c',{r:this._r(.96,1.05),w:.16})}
  /* 两道金光从左边扫到右边「唰——」，跟画面一样 .46 秒；没有人动只是很细的一丝，不要吵到那片静；扫得到人才亮、才尖 */
  scan(p=0){if(this._no('sc',.3))return;p=this._k(p);this._p('sc',JSnd.G.sc*(.42+.68*p),'f',{r:1+.06*p,pp:[-.9,.46,.9],w:0})}
  /* 被扫到，整个飞起来「咻——」滑上去又滑下来，小金俑翻跟斗「铃铃铃」。i 不同高低不同；几个人一起飞也分得开 */
  zap(i=0){if(!this._big()||this._gap('z'+(this._i(i,0,99)),.1))return;i=this._i(i,0,99)%5;const t=this.t,n=(this.zn=(this.zn||[]).filter(x=>t-x<.7)).push(t);this._p('zp',JSnd.G.zp*[1,.72,.58,.5,.45][Math.min(4,n-1)]*this._r(.94,1.03),'z',{t,r:[1,1.19,.89,1.33,.8][i]*this._r(.99,1.01),p:(i-2)*.3,w:0})}
  /* 摔回起跑线「哐当」，弹两下 */
  drop(i=0){if(!this._big()||this._gap('d'+(this._i(i,0,99)),.08))return;i=this._i(i,0,99)%5;this._p('dp',JSnd.G.dp*this._r(.93,1.04),'z',{i:this._nx('dp',3),r:[1,1.12,.94,1.2,.88][i]*this._r(.98,1.02),p:(i-2)*.3,w:0})}
  /* 他转回去了「嘎——咚」，风、旌旗一起回来，松一口气 */
  back(){if(!this._big()||this._gap('bk',.3))return;this._us(.1);this._p('bk',JSnd.G.bk,'c',{w:.1});this._wk(.22,.12)}
  /* 有人快到令旗：全部沉下去，只剩一颗心跳。四秒没有人来就自己放开 */
  slo(){if(!this._big()||this._gap('sl',.2))return;this._us(.03);const t=this.t;for(const v of[...this.V]){if(v.x||v.S==='x')continue;for(const s of v.S==='n'&&this.rn?this.rn.S:v.s?[v.s]:[]){const p=s.playbackRate,r=p.value;p.cancelScheduledValues(t);p.setTargetAtTime(r*.3,t,.1)}v.stop(.35)}this.rn=null;clearTimeout(this.tz);
    for(const[s,q]of this.as||[]){s.playbackRate.cancelScheduledValues(t);s.playbackRate.setTargetAtTime(.35,t,.13);q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,.08)}this.still=true;this.rg.gain.cancelScheduledValues(t);this.rg.gain.setTargetAtTime(.05,t,.1);
    this.sv=this._p('sl',JSnd.G.sl,'l',{t,w:0});if(!this.o.ctx)this.ts=setTimeout(()=>this._us(.2),4200)}
  /* 慢动作结束：那一层 d 秒内切断，底接回来 */
  _us(d=.02){const v=this.sv;clearTimeout(this.ts);if(!v)return;this.sv=null;v.stop(d);const t=this.t;this.rg.gain.cancelScheduledValues(t);this.rg.gain.setTargetAtTime(1,t+d,.02);this._am(.3,.1)}
  /* 拔旗！「锵———」从石头里整把拔出来，又亮又长 */
  grab(){if(!this._big()||this._gap('gr',.5))return;this.wn++;this._us(.03);this._wk(.8,.6);this._rx(.03);this._off('gkqcplnz',.03);this._ax(.04);this._p('gr',JSnd.G.gr,'b',{to:this.b.e,w:.2});this._am(1.2,1)}
  /* 夺旗：将军单膝跪下，.6 秒「轰」地落地；大鼓、号角三秒，很开阔 */
  win(){if(!this._big()||this._gap('wi',1))return;this._us(.05);this._wk(1,2.5);this.wn++;this._rx(.05);this._off('gkqcplnzf',.15);this._duck('b',.5,.15);this.qf=this.t+1;const e=this.b.e,H=JSnd.HIT.win;this._p('wk',JSnd.G.wk,'s',{to:e,w:.12});
    this._pu([[H+.42,'dr',.9,{i:0,to:e,w:.3}],[H+.5,'hr',1,{w:.3}],[H+.84,'dr',.6,{i:2,to:e,w:.3}],[H+1.05,'dr',.6,{i:3,to:e,w:.3}],[H+1.26,'dr',.95,{i:1,to:e,w:.3}],[H+1.68,'dr',.6,{i:2,to:e,w:.3}],[H+1.89,'dr',.6,{i:3,to:e,w:.3}],[H+2.1,'dr',1.1,{i:0,to:e,w:.3}],[H+2.1,'cy',.8,{w:.3}]])}
  /* 最后面那个从脚到头变成石头「喀、喀喀喀喀——」，一秒的时候「咚」 */
  stone(){if(!this._big()||this._gap('st',.5))return;this._rx(.05);this._duck('sb',.35,.1);this._p('st',JSnd.G.st,'b',{to:this.b.e,w:.1})}
  /* 「石化」：一声被捂住的闷锣 */
  bad(){if(this._no('bd',.3))return;this._p('bd',JSnd.G.bd,'b',{w:.08})}
  /* 预备：3、2、1 大鼓「咚、咚、咚」，一下比一下紧；0「锵！」（将军马上就敲第一下，那一下让着它） */
  go(n=0){if(this._no('go',.08))return;this._wk(.3);n=this._i(n,0,3);const e=this.b.e,G=JSnd.G;if(!n)this.g0=this.t;if(n)this._p('dr',G.dr*[0,1,.94,.88][n],'q',{i:[0,0,1,1][n],r:[1,1.12,1.06,1][n],to:e,w:.22});else{this._p('cy',G.cy,'q',{to:e,w:.2});this._p('dr',G.dr*.9,'q',{i:0,r:1.1,to:e,w:.2})}}
  /* 一个人破纪录：一串小铜铃往上 */
  rec(){if(!this._big()||this._gap('rc',1))return;this.wn++;const L=[];[0,2,4,7,9,12,16].forEach((n,i)=>L.push([[0,.07,.14,.21,.28,.42,.56][i],'be',1.4+.12*i,{i:i>5?1:0,r:.9*Math.pow(2,n/12),p:-.3+.1*i,w:.3}]));L.push([.56,'cy',.5,{r:1.15,w:.2}],[.56,'dr',.5,{i:1}]);this._pu(L)}
  /* 按钮、牌子、换场、抽签、抽到 */
  ui(){if(this._no('ui',.03))return;this._p('tk',JSnd.G.tk,'t',{r:this._r(.96,1.04),w:.04})}
  card(){if(this._no('cd',.05))return;this._p('cd',JSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  swish(){if(this._no('si',.05))return;this.wn++;this._us(.1);this._wk(.5);this._rx(.2);this._off('gkqcplnzfbs',.35);this._p('sw',JSnd.G.sw,'t',{r:this._r(.96,1.05),w:.08})}
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tt',JSnd.G.tt*(.6+.4*k)*this._r(.9,1.08),'t',{r:this._r(.97,1.03)*(1+.1*k),p:this._r(-.35,.35),w:.1})}
  draw(){if(this._no('dw',.1))return;this._off('t',.05);this._p('dw',JSnd.G.dw,'t',{w:.2})}
  /* 所有还在响的长音收掉（底不管） */
  rest(){this._ck();this.wn++;this._us(.06);this._wk(.5);this._rx(.06);this._off('gkqclnzfbs',.06)}
  /* 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） */
  stop(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of JSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.sv=null;this.qs=false;this._rx(.045);for(const k of['ts','tw','tq'])clearTimeout(this[k])}
  /* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，那一声会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of JSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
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
    ev=function*(K,ch,fd,q,f){const[N,L]=JSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
  /* 收尾：加大江两岸的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*JSnd.fin(k,d,fd,q,th)}
  /* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
  static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=JSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=JSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
  /* 首尾接成一圈，听不到接口，左右一样大：只留 D 秒 */
  static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0),N=D*SR|0;for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=d.map(c=>{const r=c.slice(0,N);for(let i=N;i<c.length;i++)r[i-N]+=c[i];return r}),E=[];yield;for(const c of o){let s=1e-9;for(let i=0;i<N;i++){s+=c[i]*c[i];if((i&16383)===16383)yield}E.push(Math.sqrt(s))}for(const h of[0,1]){const g=Math.min(...E)/E[h],c=o[h];for(let i=0;i<N;i++){c[i]*=g;if((i&16383)===16383)yield}}return yield*k.lvl(o,0,N,0,.9,1.2)}
  /* 厚木、厚铜的共振：越高越窄越小 */
  static zuo(k,n,f0,f1,q=9){const U=k.U;return Array.from({length:n},(_,i)=>[f0*Math.pow(f1/f0,(i+U(.2,.8))/n),q*U(.7,1.4),U(.5,1.2)*Math.pow(1-i/n*.75,1.2)])}
  /* 一块铁被连着碰好几下：共振是同一组，每碰一下再推它一把；每次碰的地方不一样，所以每个音推得多大也不一样。C=[[第几秒, 多重]…]，M=[[赫兹, 多大, 几秒散完]…] */
  static*qiao(k,d,t,C,M){const{min,exp,cos,sin}=Math,SR=k.SR,U=k.U,A=d[0],B=d[1]||A,N=A.length;let z=0;for(const[f,a,T]of M){if(f>SR*.45)continue;const p=U(-.55,.55),gl=a*min(1,1-p),gr=d[1]?a*min(1,1+p):0,w=6.28318*f/SR,r=exp(-6.9/(T*SR)),c=cos(w)*r,s=sin(w)*r;let i=(t+C[0][0])*SR|0,x=0,y=0;const i0=i;for(let j=0;j<C.length;j++){x+=C[j][1]*U(.35,1)*(j&&U(0,1)<.5?-1:1);const e=min(N,j<C.length-1?(t+C[j+1][0])*SR|0:i+T*1.1*SR|0);for(;i<e;i++){const q=c*x-s*y;y=s*x+c*y;x=q;A[i]+=y*gl;B[i]+=y*gr}}if((z+=i-i0)>6e4){z=0;yield}}}
  /* 水面、对岸弹回来的：L=[[几秒以后, 多大, 左右]…]，远的闷 */
  static*shan(k,d,L,f=1500){const n=d[0].length,m=new Float32Array(n),q=1-Math.exp(-6.28318*f/k.SR);let a=0,b=0;for(let i=0;i<n;i++){a+=((d[0][i]+d[1][i])*.5-a)*q;b+=(a-b)*q;m[i]=b;if((i&16383)===16383)yield}for(const[t,g,p]of L)yield*k.add(d,m,t,g*Math.min(1,1-p),g*Math.min(1,1+p))}
  /* 水面上一个气泡「啵」：气泡缩回去，音往上滑。f 几赫，T 几秒 */
  static pao(k,d,t,f,g,T,p=0){k.mode(d,t,f,g,T,{gl:-.35,gt:T*.35,a:.0012,p})}
  /* 大鼓：水牛皮绷在整段樟木挖的桶上，粗木槌抡下去。先是木槌「嗒」，皮和桶里的空气跟着「咚」；f 皮最低那个音，x 敲在哪里（0 正中 1 鼓边），h 多用力，T 几秒散完。
     手机放不出低音，所以 300 到 900 赫那一声「咚」要够厚：桶身、桶里的空气自己的共振写在后面 */
  static*gu(k,d,t,f,x,h,T,p=0){const U=k.U,r=Math.pow(f/68,.4);yield*k.skin(d,t,f,x,h*(f<68?.8:f<99?.64:.22),T,560+280*h,{b:1.8,p});k.nw(d,t,.00025,.8*h,{p});k.nw(d,t+.0009,.0011,1.4*h,{p});k.nw(d,t+.0031,.0017,1*h,{p});k.burst(d,t,.005,3400,2000,.7,.9*h,{a:.0001,p});k.burst(d,t,.018,1600,900,.7,1.3*h,{a:.0002,p});k.burst(d,t,.06,720,420,.7,2*h,{a:.0005,p});yield;
    for(const[F,a,D]of[[171,.85,.26],[232,1,.24],[309,1.6,.23],[402,2.05,.21],[497,2.1,.18],[612,1.9,.15],[748,1.55,.12],[905,1.15,.09],[1130,.62,.06],[1480,.34,.04]])k.mode(d,t,F*r*U(.965,1.035),a*h*.72,D*Math.min(1.35,T/.62),{gl:.12,gt:.014,a:.0006,p:p+U(-.08,.08),c:U(0,1)<.3});yield}
  /* 大锣的共振：低的一个一个写，往上密密一片；越高的越晚才涌出来，也越快散掉。F 大小，L 散得多慢，B 涌得多慢，n 上面几个 */
  static luo(k,F,{B=1,L=1,n=130,br=1}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*9/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[58,.4],[86,.6],[111,.8],[134,1],[163,.9],[189,.8],[211,1],[243,.8],[274,.95],[301,.7],[337,.9],[374,.75],[409,.8],[451,.7],[498,.75],[543,.65]])add(f*F,a);for(let i=0;i<n;i++){const f=570*pow(21,(i+U(0,1))/n)*F,o=Math.log2(f/2600)/1.1;add(f,br*.5*(1+.5*Math.exp(-o*o))/(1+pow(f/9000,2)))}return M}
  /* 一样东西从你旁边擦过去：H 秒的时候最近。越近越大声、音越高，一过去马上低下去，风里全是一团一团的乱流。B=[[几赫, 多窄, 多大, 粒子]…]，rd 过去以后多快散掉，m 音高 [远, 最近, 过去]，R 乱流一秒几团，z 多乱 */
  static*cao(k,d,t,H,rd,B,{p=0,m=[.72,1.1,.6],R=45,z=.32,w=2.6}={}){const SR=k.SR,{min,max,pow,exp}=Math,i0=t*SR|0,n=min(d[0].length-i0,(H+rd*6)*SR|0),A=d[0],C=d[1],g0=min(1,1-p),g1=min(1,1+p);for(const[f,q,g,l]of B){const F=k.flt(),N=JSnd.li(k,f,l),W=k.roam(R),cm=.62*Math.sqrt(SR/2/(1.57*f/q))*g;let e=0,y0=0;for(let i=0;i<n;i++){if((i&31)===0){const u=i/SR-H;F.set(f*(u<0?m[0]+(m[1]-m[0])*pow(1+u/H,1.6):m[2]+(m[1]-m[2])*exp(-u/.045)),q);e=(u<0?pow(max(0,1+u/H),w):exp(-u/rd))*exp(z*W())*min(1,(n-i)/900)}y0+=(e-y0)*.04;const y=F.bp(k.rn()*N())*y0*cm;A[i0+i]+=y*g0;if(C)C[i0+i]+=y*g1;if((i&2047)===2047)yield}yield}}
  /* 一支长号角「呜——」：嘴唇一下一下地喷气，越用力每一下越尖、泛音越多；喇叭口再把高的放大。f 几赫，从低一点点滑上来；e(x) 多用力 */
  static*jiao(k,d,t,T,f,g,p,e){const SR=k.SR,{sin,cos,exp,min}=Math,i0=t*SR|0,n=min(d[0].length-i0,T*SR|0),w=k.roam(5),j=k.roam(28),z=k.roam(14),B=[[480,1.4,.7],[1050,1.6,.75],[1900,1.8,.45]].map(([a,q,m])=>{const x=k.flt();x.set(min(a,SR*.4),q);return[x,m]}),gl=g*min(1,1-p),gr=g*min(1,1+p);let ph=0,F=f,a=0,A=0,x0=0,K=2,N=1;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n,u=i/SR;A=e(x)*(1+.07*z());F=f*(1-.075*exp(-u/.03)+.004*w()+.0045*j()+.006*min(1,u)*sin(33*u));K=1.4+11*a;N=.5*SR/(6.28318*F)/Math.sqrt(K)}a+=(A-a)*.004;ph+=6.28318*F/SR;const x=exp(K*(cos(ph)-1)),s=((x-x0)*N+k.rn()*.05)*a;x0=x;let y=s*.4;for(const[X,m]of B)y+=X.bp(s)*m;d[0][i0+i]+=y*gl;d[1][i0+i]+=y*gr;if((i&2047)===2047)yield}}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 大校场：近的地方几乎没有回声，远远的宫墙过一会儿才应，一层一层很淡 */
    *ir(k){const sr=k.SR,T=2.3,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*2600/sr),p=1-exp(-6.28*200/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q;a+=(b-a)*p;c[i]=(b-a)*exp(-t*3.2)*(1-exp(-t/.13))*.3;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.0125,.7],[.027,.3],[.232,.8],[.281,.45],[.402,.4],[.566,.25],[.73,.14]]:[[.0108,.7],[.031,.3],[.205,.85],[.297,.4],[.377,.42],[.541,.26],[.76,.14]]){const i0=t*sr|0,w=sr*(t>.1?.006+.01*t:.0008);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.1?.16:.6);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.6|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 空旷的风，很低，慢慢地来去 */
    *wi(k){const D=8.7,d=yield*JSnd.kong(k,9.6,[[95,.8,1,.25,.7],[215,.8,.9,.25,1],[520,1.1,.28,.35,1.6],[1400,1,.06,.4,2.4]],.75);return yield*JSnd.quan(k,d,D)},
    /* 旌旗「啪啪」：一阵风来就甩好几下，远近左右都有 */
    *fl(k){const U=k.U,D=7.6,d=k.buf(8.3,2);let t=.05;while(t<8){const p=U(-.85,.85),g=U(.3,1),n=round(U(2,6)),q=U(.085,.15);for(let i=0;i<n;i++){const u=t+i*q*U(.85,1.2);if(u>8.1)break;const a=g*(1-.12*i)*U(.6,1);k.burst(d,u,.035,U(520,900),260,.7,1.1*a,{a:.003,p});k.burst(d,u+.002,.018,U(1500,2600),1000,.8,.6*a,{a:.002,p});k.mode(d,u,U(95,150),.5*a,.07,{a:.004,gl:.2,gt:.02,p})}yield*JSnd.feng(k,d,max(0,t-.1),min(1.1,n*q+.4),[[420,560,.8,.16*g],[1500,1900,.8,.07*g]],x=>pow(sin(3.1416*x),1.5),p);t+=n*q+U(.15,1.1);yield}return yield*JSnd.quan(k,d,D)},
    /* 火盆：火舌低低地抖，偶尔爆一下 */
    *fr(k){const U=k.U,D=6.7,d=yield*JSnd.kong(k,7.4,[[100,.8,1,.2,8],[240,.9,.85,.25,11],[600,.9,.24,.3,14],[1700,.8,.06,.3,17]],.8);for(let i=0;i<30;i++){const t=U(.05,7.3),p=U(-.8,.8),g=pow(U(.3,1),3)*1.5;k.nw(d,t,.00012,g*.5,{p});k.burst(d,t,U(.002,.007),U(2400,6200),1700,.9,g,{a:.0002,p});if(i%6===5)yield}return yield*JSnd.quan(k,d,D)},
    /* 心跳一样的低鼓，两下一组 */
    *hb(k){const U=k.U,D=2,d=k.buf(2.3,2);for(const[t,g]of[[.32,1],[.6,.6],[1.32,.94],[1.6,.58]]){yield*k.skin(d,t,52,.16,g*.8,.5,200,{b:.9});for(const[f,a,T]of[[112,.8,.24],[168,.9,.19],[238,.8,.15],[330,.5,.1]])k.mode(d,t,f*U(.98,1.02),a*g*.6,T,{a:.004,gl:.1,gt:.02});yield}return yield*JSnd.quan(k,d,D)},
    /* 很远的号角，一直低低地含着一个音 */
    *hn(k){const U=k.U,D=8.2,d=k.buf(8.9,2);for(const[f,g,p]of[[98,.8,-.4],[98.4,.6,.45],[147.2,.4,.1]])yield*JSnd.jiao(k,d,0,8.9,f,g,p,x=>.3+.16*sin(x*9+f)+.05*sin(x*31));for(const c of d){const F=k.flt();F.set(700,.6);for(let i=0;i<c.length;i++){c[i]=F.lp(c[i]);if((i&8191)===8191)yield}}return yield*JSnd.quan(k,d,D)},
    /* 将军敲的节奏：一个比人还大的木鱼，加一面低鼓。四种（一、二、三、人），每种三份 */
    *kn(k){const U=k.U;return yield*k.ev('kn',2,.1,1.7,function*(d,t,s){const[f,x,h,T,w]=[[62,.15,1.1,.52,196],[67,.2,1,.46,220],[92,.3,.72,.28,294],[58,.12,1.2,.56,175]][s/3|0];yield*JSnd.gu(k,d,t,f,x+U(-.03,.03),h,T);for(const[m,a,D]of[[1,1,.2],[1.013,.6,.17],[1.58,.8,.13],[2.36,.7,.09],[3.3,.5,.06],[4.7,.3,.04]])k.mode(d,t,w*m*U(.99,1.01),a*1.2,D,{a:.0008,gl:.06,gt:.012,p:U(-.1,.1),c:U(0,1)<.3});k.burst(d,t,.012,1500,900,.8,1,{a:.0003});yield*k.lvl(d,0,d[0].length,0,.95,2);yield*k.lim(d,.5,.012)})},
    /* 空拍里的甲片「嚓」：几十片小铜片一起轻轻晃一下 */
    *gh(k){const U=k.U;return yield*k.ev('gh',1,.03,1.1,function*(d,t){for(let i=0;i<16;i++){const u=t+.052*pow(i/16,.8)+U(0,.006),g=(1-.7*i/16)*U(.5,1);k.burst(d,u,U(.004,.01),U(3600,7200),2600,.9,.6*g,{a:.0006});if(i%3===0)k.mode(d,u,U(3100,6400),.2*g,U(.02,.04),{a:.0005})}k.burst(d,t,.03,1500,1000,.8,.3,{a:.003})})},
    /* 小金俑跑步「嗒嗒嗒嗒」：小小的金鞋底敲在青石板上，身上的甲片跟着轻轻响。五条，各自首尾相接 */
    *rn(k){const U=k.U,L=JSnd.SL.rn[1],d=k.buf(L*5,1);for(const[i,[D,n,f]]of JSnd.RN.entries())for(let j=0;j<n;j++){const t=i*L+.006+D*j/n+(j?U(-.005,.005):0),r=j&1?1.1:1,g=U(.75,1)*(j&1?.88:1);k.nw(d,t,.00012,.5*g);k.burst(d,t,.005,4200*r,2600,.8,.7*g,{a:.0001});k.burst(d,t,.011,1050*r,650,.8,.75*g,{a:.0003});for(const[x,a,T]of[[1,.8,.036],[1.51,.7,.028],[2.27,.45,.02],[3.2,.25,.013],[.43,.6,.024]])k.mode(d,t,f*r*x*U(.975,1.025),a*g*.6,T,{a:.0002,c:U(0,1)<.5});if(U(0,1)<.5)k.mode(d,t+U(.012,.03),U(4600,7200),.13*g,.03,{a:.0004});yield}return yield*k.end(d,.002,1.3)},
    /* 手指按下去：包着铜边的小鼓，五块五个高低，每块三份 */
    *pd(k){const U=k.U;return yield*k.ev('pd',2,.03,1.4,function*(d,t,s){const f=220*[1,1.122,1.26,1.5,1.682][s/3|0],x=[.3,.4,.22][s%3];k.nw(d,t,.0002,.5);k.burst(d,t,.005,3200,1900,.8,.7,{a:.00008});k.burst(d,t,.018,1300,800,.8,.8,{a:.0002});for(const[m,a,T]of[[1,.8,.11],[1.594,2*x,.1],[2.136,1.8*x,.09],[2.296,.65,.08],[2.653,.7,.07],[2.918,.6,.06],[3.6,.5,.05],[4.35,.36,.04]])k.mode(d,t,f*m*U(.99,1.01),a*.6,T,{gl:.09,gt:.01,a:.0005,c:U(0,1)<.4});for(const[m,a,T]of[[9.1,.3,.05],[13.7,.24,.04],[19.3,.14,.03]])k.mode(d,t,f*m*U(.98,1.02),a*.5,T,{a:.0002});yield*k.lvl(d,0,d[0].length,0,.95,1.6);yield*k.lim(d,.45,.01)})},
    /* 手指放开：铜边轻轻弹回来「叮」半声 */
    *rl(k){const U=k.U;return yield*k.ev('rl',1,.02,1.1,function*(d,t,s){const f=1240*[1,1.122,1.26,1.5,1.682][s];k.burst(d,t,.005,2600,1700,.8,.6,{a:.0002});for(const[m,a,T]of[[1,.8,.03],[1.61,.7,.024],[2.44,.4,.016],[.4,.5,.02]])k.mode(d,t,f*m*U(.98,1.02),a*.5,T,{a:.0004})})},
    /* 石台转动「嘎——」：几十吨的石头磨石头，一格一格地卡过去。只有一份，真的假的都用它 */
    *ck(k){const d=k.buf(1,2);yield*k.stick(d,.002,.97,x=>25+17*x,x=>22*min(1,x*45),JSnd.zuo(k,12,120,980,7),{j:.2,up:1.14,p:-.2});yield*k.stick(d,.002,.97,x=>58+36*x,x=>10*min(1,x*45),JSnd.zuo(k,9,430,2600,9),{j:.28,up:1.12,p:.2});for(const p of[-.35,.35])yield*JSnd.feng(k,d,0,.98,[[250,320,.9,.75,1.6],[740,930,.8,.6,.9],[2200,2700,.8,.24,.6]],x=>min(1,x*40),p);return yield*k.end(d,.06,1.7)},
    /* 回头「铛！」：两片大铜钹合在一起，马上被手按住，一点尾巴都没有；眼睛里的火「轰」地点着又收掉。.33 秒就收到零 */
    *lk(k){const U=k.U,SR=k.SR,H=JSnd.HIT.look-.004,d=k.buf(.5,2),e=k.buf(.44,2),g=k.buf(.44,2),M=[];
      /* 铜：高的密密一片，中间几个低的音撑住「铛」 */
      for(let i=0;i<150;i++){const f=430*pow(25,(i+U(0,1))/150),h=f/1000;M.push([f,U(.5,1)*.2/(1+pow(h/8,2))*(h<1.2?1.1:h>1.9?1.6:1),1.2/(1+h*.13),.0003+.0008*U(0,1),U(-.6,.6),U(10,40),U(.1,.35)])}yield*k.bank(e,0,M,.012,.04,.025);for(const[u,w,a]of[[0,.0002,1.4],[.0013,.0003,1],[.0029,.0002,.7]])k.nw(e,u,w,a,{p:U(-.3,.3)});for(const p of[-.35,.35]){k.burst(e,0,.06,6000,4200,.6,1.8,{a:.0001,p});k.burst(e,0,.07,2600,1700,.6,1.6,{a:.0002,p})}yield*k.lvl(e,0,e[0].length,0,.95,2.3);
      /* 底下那一拳：石头地都震一下。跟铜分开压，才不会把铜搅花 */
      for(const[u,w,a]of[[0,.0008,2],[.0033,.0013,1.6],[.0068,.0018,1.2]])k.nw(g,u,w,a);for(const p of[-.25,.25]){k.burst(g,0,.13,950,480,.6,2.6,{a:.0004,p});k.burst(g,0,.16,480,260,.7,1.8,{a:.0008,p})}k.thud(g,0,1.4,1.05,.16);for(const[f,a,T]of[[262,1.1,.24],[371,1.3,.22],[524,1.4,.2],[742,1.1,.18]])k.mode(g,0,f*U(.98,1.02),a*.8,T,{a:.0008,gl:.1,gt:.015,c:U(0,1)<.4});yield*k.sub(g,0,.3,42,60,.04,1.9,.08,.0015,.5);yield*k.lvl(g,0,g[0].length,0,.95,2.4);
      for(const h of[0,1])for(let i=0;i<e[h].length;i++)e[h][i]=e[h][i]*.66+g[h][i]*.5;yield;
      /* 被手按住：.1 秒以后很快收掉，高的先没有 */
      for(const c of e){const F=k.flt();for(let i=0;i<c.length;i++){const t=i/SR;if((i&31)===0)F.set(max(700,15000*exp(-max(0,t-.09)/.03)),.7);c[i]=F.lp(c[i])*(t<.1?1:exp(-(t-.1)/.03));if((i&4095)===4095)yield}}
      const R=k.roam(24);k.burst(e,.03,.15,620,140,.6,.9,{k:'l',a:.025});for(const p of[-.4,.4])yield*JSnd.feng(k,e,.03,.28,[[280,520,.8,.4],[800,1300,.8,.16]],x=>min(1,x*6)*pow(1-x,2.2)*exp(.4*R()),p);yield*k.lim(e,.6,.03);
      for(const c of e)for(let i=0,n=.33*SR|0,m=.12*SR|0;i<c.length;i++)c[i]*=i>=n?0:i>n-m?pow((n-i)/m,1.5):1;yield*k.add(d,e,H,1);return yield*k.lvl(d,0,d[0].length,0,.96,1.5)},
    /* 骗人的「咕、咕」：石头里面闷闷地笑两声，一声比一声低 */
    *fk(k){const U=k.U,d=k.buf(.62,2);for(const[t,T,f,g]of[[.01,.15,118,1],[.2,.17,92,.85]]){yield*k.stick(d,t,T,x=>f*(1+.55*sin(3.1416*min(1,x*1.15)))*pow(.72,x),x=>20*g*pow(sin(3.1416*pow(x,.55)),.9),[[205,6,1],[330,7,1.1],[510,8,.9],[770,8,.5],[1150,8,.25]],{j:.06,up:.78});k.burst(d,t,.03,420,240,.9,.5*g,{a:.004});yield}k.thud(d,.42,.5,1.25,.07);k.burst(d,.42,.018,1300,700,.8,.5,{a:.0004});return yield*JSnd.fin(k,d,.1,1.5,.6)},
    /* 金光扫过去「唰————」：很细、一直抖，像麻麻的电从皮肤上爬过去 */
    *sc(k){const SR=k.SR,d=k.buf(.6,1),w=k.roam(9),R=k.roam(60);yield*JSnd.feng(k,d,0,.56,[[4700,7600,3.2,.8,1.3],[7800,10500,2.6,.5,1],[2500,3600,2.4,.22,1]],x=>pow(sin(3.1416*pow(x,.8)),1.3)*exp(.3*R()));const c=d[0];let ph=0;for(let i=0;i<c.length;i++){if((i&31)===0)ph+=6.28318*(88+30*i/c.length+6*w())*32/SR;c[i]*=.55+.45*sin(ph);if((i&8191)===8191)yield}return yield*k.end(d,.06,1.2)},
    /* 飞起来「咻——」滑上去又滑下来，身上的小铃铛一路「铃铃铃」；远远的宫墙应一声 */
    *zp(k){const U=k.U,SR=k.SR,d=k.buf(1.9,2),m=new Float32Array(1.05*SR|0),n=.92*SR|0,j=k.roam(8),F=k.flt(),F2=k.flt();let ph=0,f=400,e=0;for(let i=0;i<n;i++){if((i&31)===0){const u=i/n,t=i/SR;f=430*pow(2,1.95*sin(3.1416*pow(u,.62))-.35*u)*(1+.012*j()+.03*min(1,u*3)*sin(40*t));F.set(min(f,SR*.4),5);F2.set(min(f*3,SR*.4),4);e=min(1,t/.02)*min(1,(1-u)/.15)*(.75+.25*sin(44*t))}ph+=6.28318*f/SR;const x=k.rn();m[i]+=(sin(ph)*.55+.14*sin(3*ph+.6)+.05*sin(5*ph)+F.bp(x)*1.8+F2.bp(x)*.6)*e;if((i&2047)===2047)yield}
      for(let i=0;i<13;i++){const t=.1+.78*i/13+U(-.012,.012),g=U(.45,1)*(i%2?.8:1),r=U(.9,1.15);for(const[x,a,T]of[[2730,.8,.09],[4120,1,.07],[5580,.6,.05],[7450,.35,.035]])k.mode([m],t,x*r*U(.98,1.02),a*g*.26,T,{a:.0003,c:U(0,1)<.5});k.burst([m],t,.003,6200,4500,.8,.3*g,{a:.0001});if(i&1)yield}yield*k.add(d,m,.002,1);yield*k.add(d,yield*k.hall(m,1.6,1.3,.4),.18,.16);return yield*JSnd.fin(k,d,.4,1.3,.62)},
    /* 摔回起跑线「哐当」：一只小金俑落在石板上，弹两三下，滚半圈 */
    *dp(k){const U=k.U;return yield*k.ev('dp',2,.4,1.4,function*(d,t){const m=[d[0].subarray(0,.72*k.SR|0)],r=U(.92,1.1);for(const[u,g]of[[0,1],[U(.17,.21),.55],[U(.29,.33),.32],[U(.37,.41),.18],[U(.44,.48),.1]]){k.nw(m,t+u,.0004,.9*g);k.burst(m,t+u,.012,2600,1300,.8,1*g,{a:.0002});k.burst(m,t+u,.04,560,330,.8,.8*g,{a:.0008});for(const[f,a,T]of[[612,.8,.12],[1083,1,.1],[1664,.9,.085],[2417,.7,.07],[3560,.45,.05],[5120,.25,.035]])k.mode(m,t+u,f*r*U(.96,1.04),a*g*.55,T,{a:.0003,c:U(0,1)<.5});yield}const x=m[0].slice();for(let i=0;i<d[1].length&&i<x.length;i++)d[1][i]=x[i];yield*k.add(d,yield*k.hall(x,1.05,1,.4),.17,.2)})},
    /* 他转回去「嘎——」，.36 秒「咚」地卡住（后面马上又要敲了，所以轻）；一口气松下来 */
    *bk(k){const d=k.buf(1.2,2),H=JSnd.HIT.back-.0095;yield*k.stick(d,.002,H-.02,x=>42-17*x,x=>18*min(1,x*20)*min(1,(1-x)*7),JSnd.zuo(k,12,120,900,7),{j:.2,up:.84,p:.2});for(const p of[-.35,.35])yield*JSnd.feng(k,d,0,H-.015,[[300,220,.9,.65,1.6],[850,640,.8,.4,.9]],x=>min(1,x*18)*min(1,(1-x)*7),p);k.nw(d,H,.0016,.7);k.thud(d,H,1.1,.95,.1);for(const p of[-.3,.3]){k.burst(d,H,.06,480,240,.7,1.2,{a:.001,p});k.burst(d,H,.02,1200,650,.7,.7,{a:.0004,p})}yield;for(const p of[-.5,.5])yield*JSnd.feng(k,d,H+.02,.7,[[520,340,.8,.35],[1500,900,.8,.18]],x=>pow(sin(3.1416*pow(x,.5)),1.8),p);return yield*JSnd.fin(k,d,.3,1.5,.58)},
    /* 慢动作：全部沉下去「呜——」，只剩一颗心跳 */
    *sl(k){const U=k.U,SR=k.SR,d=k.buf(4.4,2),n=d[0].length;yield*k.sub(d,.004,.6,38,110,.1,1.5,.13,.01,.5);for(const p of[-.4,.4])yield*JSnd.feng(k,d,0,.8,[[420,80,1.4,.5],[900,120,1.2,.22]],x=>min(1,x*30)*pow(1-x,2.2),p);const w=yield*JSnd.kong(k,4.4,[[120,1.2,.05,.2,2]],.5);for(const h of[0,1])for(let i=0;i<n;i++){d[h][i]+=w[h][i]*.5*min(1,max(0,(i/SR-.2)/.4));if((i&8191)===8191)yield}
      for(const t of[.36,1.14,1.9,2.64,3.36,4.04])for(const[u,g,r]of[[0,1,1],[.18,.66,1.16]]){if(t+u>4.3)continue;for(const[f,a,T]of[[56,.8,.22],[113,.7,.17],[177,.9,.13],[262,1,.11],[384,.75,.075]])k.mode(d,t+u,f*r*U(.99,1.01),a*g*.42,T/r,{gl:.45,gt:.025,a:.006});k.burst(d,t+u,.05,540*r,310*r,.9,.55*g,{a:.006});yield}return yield*k.end(d,.3)},
    /* 拔旗「锵———」：铁杆从石头里整根抽出来，又亮又长；旗子「呼啦」一声展开 */
    *gr(k){const U=k.U,H=JSnd.HIT.grab-.004,d=k.buf(3,2),M=[];for(const p of[-.2,.2])yield*JSnd.feng(k,d,0,H+.03,[[1500,3600,1.6,.5,1],[4200,8200,1.6,.4]],x=>pow(x,1.6),p);for(let i=0;i<78;i++){const f=880*pow(13,pow((i+U(0,1))/78,1.05)),h=f/1000;M.push([f,U(.35,1)*.2/(1+pow(h/7.5,2))*(h>1.4&&h<5?1.25:1),2.6/(1+h*.3)*U(.7,1.2),.0005+.003*U(0,1),U(-.6,.6),U(3,13),U(.15,.5)])}yield*k.bank(d,H,M,-.012,.08);k.nw(d,H,.0003,1);k.burst(d,H,.02,5200,3600,.7,1.3,{a:.0001});k.burst(d,H,.05,1700,900,.7,1.2,{a:.0003});k.thud(d,H,.8,1.3,.09);for(const p of[-.3,.3])yield*JSnd.feng(k,d,H,.42,[[3200,9000,2.6,.5],[1900,5200,2.4,.4]],x=>min(1,x*30)*pow(1-x,1.6),p);
      for(const[t,g]of[[.34,1],[.45,.7],[.55,.5]])for(const p of[-.25,.25]){k.burst(d,t,.045,760,300,.7,.8*g,{a:.006,p});k.burst(d,t+.003,.03,2200,1100,.8,.5*g,{a:.004,p})}return yield*JSnd.dian(k,d,.22,1.7,1.1,1.5,.55)},
    /* 将军单膝跪下：先是一身铁甲往下沉，.6 秒膝盖「轰」地砸在石台上，碎石滚下来 */
    *wk(k){const U=k.U,SR=k.SR,H=JSnd.HIT.win-.004,d=k.buf(2.6,2),e=k.buf(1.95,2);for(let i=0;i<22;i++){const t=.05+.43*pow(i/22,.8)+U(0,.012),g=.02+.035*i/22,p=U(-.6,.6),r=U(.7,1.3)*(1.15-.35*i/22);k.burst(d,t,.007,2800*r,1500*r,.8,g,{a:.0002,p});for(const[f,a,T]of[[740,.7,.07],[1310,.8,.055],[2140,.5,.04]])k.mode(d,t,f*r,a*g*.7,T,{a:.0003,p});if(i%5===4)yield}for(const p of[-.4,.4])yield*JSnd.feng(k,d,.02,H-.07,[[190,130,.9,.022],[620,380,.9,.016]],x=>pow(x,1.7)*min(1,(1-x)*14),p);
      for(const[u,w,a]of[[0,.0008,2],[.0011,.0005,1.5],[.0034,.0014,1.7],[.0072,.002,1.4]])k.nw(e,u,w,a,{p:U(-.15,.15)});for(const p of[-.35,.35]){k.burst(e,0,.05,2300,1100,.55,2.6,{a:.0003,p});k.burst(e,0,.2,1300,640,.55,5,{a:.0005,p});k.burst(e,.001,.3,700,360,.55,4.4,{a:.001,p});yield}k.thud(e,0,1.2,1.15,.2);for(const[f,a,T]of[[214,.7,.4],[298,1.2,.42],[405,1.7,.4],[552,1.8,.34],[741,1.7,.28],[1012,1.3,.22],[1390,.8,.15]])k.mode(e,0,f*U(.98,1.02),a*1.1,T,{a:.0008,gl:.12,gt:.02,c:U(0,1)<.4});yield*k.lvl(e,0,e[0].length,.2*SR|0,.95,2.6);
      for(let i=0;i<34;i++){const t=.05+1.2*pow(U(0,1),1.5),g=.4*pow(U(.35,1),2)*(1-.65*t),p=U(-.9,.9);k.burst(e,t,U(.005,.014),U(900,2600),700,.8,g,{a:.0003,p});k.mode(e,t,U(380,1300),g*.6,U(.02,.05),{a:.0004,p});if(i%7===6)yield}yield*k.sub(e,0,.8,36,62,.06,2,.15,.0015,.26);yield*k.lim(e,.5,.07);yield*k.add(d,e,H,1);return yield*JSnd.dian(k,d,.16,1.7,.8,2.1,.46)},
    /* 三支长号角一起吹：低、高、再高，最后一个长长地放开 */
    *hr(k){const d=k.buf(3.6,2),m=k.buf(3.6,2);for(const[r,g,p]of[[1,1,0],[.5,.9,-.4],[1.004,.7,.45]])for(const[t,T,f]of[[.01,.36,196],[.42,.36,293.7],[.84,1.9,392]])yield*JSnd.jiao(k,m,t+(1-g)*.02,T,f*r,g,p,x=>min(1,x*T/.045)*(T>1?(.72+.28*sin(3.1416*min(1,x*1.25)))*min(1,(1-x)*2.4):min(1,(1-x)*7)*.9));yield*k.add(d,m,0,1);const o=new Float32Array(m[0].length);for(let i=0;i<o.length;i++)o[i]=(m[0][i]+m[1][i])*.5;yield;yield*k.add(d,yield*k.hall(o,3.6,1.9,.36),.02,.55);return yield*JSnd.fin(k,d,.6,1.4,.6)},
    /* 从脚到头变成石头：「喀……喀…喀喀喀喀」越来越快、越来越高，一秒的时候「咚」，整个变成一块实心的 */
    *st(k){const U=k.U,H=JSnd.HIT.stone-.004,d=k.buf(1.9,2);for(const[i,t]of[.01,.3,.5,.635,.73,.8,.852,.892,.922,.946].entries()){const r=.8+.06*i,g=.5+.035*i;for(const u of[0,U(.006,.014)]){const q=u?.45:1,p=U(-.4,.4);k.nw(d,t+u,.0003,.7*g*q,{p});k.burst(d,t+u,.009,2700*r,1300*r,.8,1.1*g*q,{a:.0002,p});k.burst(d,t+u,.025,760*r,420*r,.8,.8*g*q,{a:.0006,p});for(const[f,a,T]of[[540,.8,.045],[873,.9,.035],[1390,.7,.025],[2210,.4,.016]])k.mode(d,t+u,f*r*U(.95,1.05),a*g*q*.6,T,{a:.0004,p,c:U(0,1)<.5})}for(let j=0;j<5;j++)k.burst(d,t+U(.01,.07),U(.002,.006),U(2200,6000),1700,.9,.22*g*U(.3,1),{a:.0003,p:U(-.7,.7)});yield}
      k.nw(d,H,.0022,1.8);k.thud(d,H,2.4,.72,.17);for(const p of[-.3,.3]){k.burst(d,H,.12,430,180,.7,2.2,{a:.0012,p});k.burst(d,H,.12,980,560,.7,4.4,{a:.0008,p})}for(const[f,a,T]of[[148,.6,.22],[221,1,.22],[318,1.7,.24],[452,2.1,.22],[640,1.8,.18],[905,1.1,.12]])k.mode(d,H,f,a*1.1,T,{a:.001,gl:.1,gt:.02});yield*k.sub(d,H,.4,42,44,.04,1.8,.09,.002,.36);for(const p of[-.5,.5])yield*JSnd.feng(k,d,H+.03,.6,[[1700,900,.7,.16,1],[4600,2800,.7,.1,.7]],x=>min(1,x*9)*pow(1-x,2),p);yield*k.lim(d,.55,.05);return yield*JSnd.dian(k,d,.12,1.4,.5,1.7,.55)},
    /* 「石化」：一面大锣打下去就被捂住「哐—呃」，音往下掉一截 */
    *bd(k){const U=k.U,d=k.buf(1.2,2),M=[];for(const[f,a]of[[158,1],[197,.9],[243,1],[291,.9],[352,.95],[427,.8],[519,.6],[633,.45],[790,.3]])M.push([f,a*.6,.62,.002,U(-.3,.3),U(3,6),.3]);for(let i=0;i<46;i++){const f=800*pow(6,(i+U(0,1))/46),h=f/1000;M.push([f,U(.5,1)*.2/(1+pow(h/2,1.5)),.34/(1+h*.4),.002+.006*h,U(-.5,.5),U(5,11),.4])}yield*k.bank(d,.008,M,.34,.13);k.burst(d,.008,.03,1500,800,.7,1.3,{a:.0004});k.thud(d,.008,.8,1,.12);yield;for(const c of d)for(let i=0;i<c.length;i++){const t=i/k.SR;c[i]*=t<.16?1:exp(-(t-.16)/.085);if((i&8191)===8191)yield}for(const[t,f,g]of[[.4,132,.7]])yield*k.stick(d,t,.2,x=>f*(1+.35*sin(3.1416*x))*pow(.6,x),x=>14*g*pow(sin(3.1416*pow(x,.5)),.9),[[240,6,1],[390,7,1],[620,8,.6]],{j:.05,up:.75});return yield*JSnd.fin(k,d,.3,1.6,.58)},
    /* 大鼓四份 */
    *dr(k){return yield*k.ev('dr',2,.12,1.5,function*(d,t,s){const[f,x,h,T]=[[59,.11,1.2,1.1],[65,.2,1,.95],[74,.3,.9,.75],[80,.24,.9,.7]][s];yield*JSnd.gu(k,d,t,f,x,h,T);yield*k.lvl(d,0,d[0].length,0,.95,2);yield*k.lim(d,.5,.015)})},
    /* 大铜钹，放开来响「锵！」 */
    *cy(k){const U=k.U,d=k.buf(1.9,2),M=[];for(let i=0;i<112;i++){const f=520*pow(22,(i+U(0,1))/112),h=f/1000;M.push([f,U(.4,1)*.15*(h<2?.8:1)/(1+pow(h/8,2.4)),(.75)*U(.6,1.3)/(1+pow(h/7,1.6)),.0006+.003*U(0,1),U(-.6,.6),U(8,30),U(.1,.5)])}yield*k.bank(d,.001,M,.01,.05,.01);for(const[u,g]of[[0,1],[.005,.6],[.013,.35]]){k.nw(d,.001+u,.0001,g);k.burst(d,.001+u,.025,6000,4200,.6,g,{a:.0001})}k.burst(d,.001,.06,1300,700,.7,1,{a:.0005});return yield*JSnd.fin(k,d,.6,1.6,.58)},
    /* 破纪录用的小铜铃，第二份长一点 */
    *be(k){const U=k.U;return yield*k.ev('be',2,.15,1.2,function*(d,t,s){const f=1320;for(const[x,a,T]of[[1,.5,.22],[1.007,.35,.2],[1.34,.35,.18],[1.86,.5,.18],[2.41,.5,.16],[2.43,.3,.14],[2.98,.5,.13],[3.62,.4,.11],[4.55,.35,.09],[5.8,.25,.07],[.51,.35,.16]])k.mode(d,t,f*x,a*.5,T*(s?1.9:1),{a:.0004,p:U(-.35,.35),c:U(0,1)<.5});k.nw(d,t,.00012,.5);k.burst(d,t,.006,5600,3600,.8,.6,{a:.0001})})},
    /* 按钮：一小片金甲弹一下 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.6);k.burst(d,t,.005,3400,2200,.8,.6,{a:.0001});for(const[f,a,T]of[[1380,.7,.03],[2060,.8,.034],[2910,.8,.03],[4350,.55,.022],[6100,.3,.014]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0002,c:U(0,1)<.5});k.burst(d,t,.012,820,520,.9,.5,{a:.0004})})},
    /* 抽分批：令签在铜筒里「嗒」 */
    *tt(k){const U=k.U;return yield*k.ev('tt',1,.02,1.3,function*(d,t){for(const[u,g]of[[0,1],[U(.006,.011),.5]]){k.nw(d,t+u,.0001,.8*g);k.burst(d,t+u,.007,2700,1600,.8,.8*g,{a:.0001});for(const[f,a,T]of[[690,.8,.04],[1130,1,.034],[1740,.8,.026],[2680,.5,.018]])k.mode(d,t+u,f*U(.96,1.04),a*g*.5,T,{a:.0002});k.mode(d,t+u,U(3600,4300),.16*g,.05,{a:.0004})}})},
    /* 抽到了：小鼓加小锣「咚锵」 */
    *dw(k){const U=k.U,d=k.buf(1.2,2);yield*JSnd.gu(k,d,.001,82,.22,.9,.5);for(const[x,a,T]of[[1,.5,.5],[1.006,.35,.45],[1.31,.35,.4],[1.72,.45,.36],[2.2,.45,.32],[2.74,.4,.27],[3.4,.34,.22],[4.3,.26,.17],[5.6,.2,.12]])k.mode(d,.075,840*x,a*.6,T,{gl:-.05,gt:.05,a:.0006,p:U(-.35,.35),c:U(0,1)<.5});k.burst(d,.075,.02,4200,2600,.7,.7,{a:.0002});return yield*JSnd.fin(k,d,.4,1.5,.6)},
    /* 换画面：披风一甩 */
    *sw(k){const d=k.buf(.75,2),R=k.roam(30);for(const p of[-.4,.4])yield*JSnd.feng(k,d,0,.5,[[380,900,.8,.7],[1300,2500,.8,.45],[3800,5200,.9,.15]],x=>pow(sin(3.1416*pow(x,.65)),1.7)*exp(.4*R()),p);k.burst(d,.3,.03,900,380,.7,.6,{a:.004});return yield*k.end(d,.08)},
    /* 牌子：石牌立在地上 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.05,.07),.35]]){k.thud(d,t+u,.7*g,1.4,.06);k.nw(d,t+u,.0004,.6*g);k.burst(d,t+u,.012,1700,850,.7,.8*g,{a:.0003});for(const[f,a,T]of[[262,.9,.07],[391,1,.06],[577,.9,.05],[842,.6,.04]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0005,c:U(0,1)<.5});yield}})},
  }})();
}
// ===== 玩法：将军背对大家，按住就跑；他一回头，还在动的被瞪飞、打回起点；先拔到令旗的赢，最后面的变石头 =====
const KEY='jj1',NMIN=1,NMAX=10;
const S={n:4,nm:[],snd:1,g:null,end:0,sn:0,bt:[],best:0,hm:0,ok:0};   // bt 这一桌每个人石化过几次；best 一个人最快几毫秒拔到旗；ok 玩过几局（头两局多写几个字）
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
// 跑多快；跑几米拔到旗；前面几秒真的和骗人的一模一样；几秒整个转过来；转过来以后再等几秒才开始抓；还有多快算在动；最多几秒
const VMAX=1.30,GOAL=-FZ-1.0,TB=.28,TURN=.45,GRACE=.10,MOVE=.20,TMAXR=150;
// 金光：看了几秒以后开始扫、扫几秒；被扫到的飞几秒；至少看几秒；转回去几秒
const SC0=.88,SCL=.46,FLY=1.0,SEE=1.48,BACK=.42,FAKE=.68;
// 将军的打算，一行一次：[一拍几秒, 敲几下（1–4）, 最后一下以后再等几秒, 1 真的回头 0 骗人的, 多看几秒]，单位 0.01 秒。开局就排好，跟谁跑到哪里没有关系
const NPL=48;
function mkPlan(){const L=[];let f=0;for(let i=0;i<NPL;i++){const real=i<2||f?1:fair(100)<27?0:1,aft=i&&!L[i-1][3],x=fair(100);f=real?0:1;L.push([i===0?74+fair(16):fair(100)<34?32+fair(12):46+fair(38),i===0?4:aft?1+fair(3):x<62?4:x<80?3:2,20+fair(aft?40:56),real,fair(70)])}return L}
// 敲到第 k 下是几秒：咚……咚……咚咚。c 是第几次，头一次让「跑！」那一声先响完
const kT=(p,k,c)=>(c?.06:.46)+p[0]/100*[0,1,2,2.42][k],gT=(p,c)=>kT(p,p[1]-1,c)+p[2]/100;
// —— 一局：hs 每一批有谁；h 第几批；pl 这一批将军的打算；rk 每一批的名次；ct 每个人被瞪飞几次；ms 拔旗几毫秒 ——
function newGame(n){const a=Array.from({length:n},(_,i)=>i);if(n>5)for(let i=n-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}const k=Math.ceil(n/2);return{n,hs:n<=5?[a]:[a.slice(0,k).sort((x,y)=>x-y),a.slice(k).sort((x,y)=>x-y)],h:0,pl:mkPlan(),rk:[],ct:Array(n).fill(0),ms:0,ph:n>5?'draw':'go',win:-1,lose:-1,nw:0}}
const crew=g=>g.hs[g.h],isFinal=g=>g.n<=5||g.h===2;
// 跑完一批。d 每条跑道跑了几米，mx 跑到最远过几米，first 谁拔到旗（跑道）。一样远：看谁跑到最远过，再看谁少被瞪飞，再一样就抽签
function endHeat(g,d,mx,first,ms){if(g.ph!=='go')return null;const c=crew(g),lot=c.map(()=>fair(1e6)),L=c.map((_,i)=>i).sort((x,y)=>(y===first)-(x===first)||d[y]-d[x]||mx[y]-mx[x]||g.ct[c[x]]-g.ct[c[y]]||lot[x]-lot[y]).map(i=>c[i]);g.rk.push(L);if(isFinal(g)){g.ph='over';g.ms=clamp(Math.round(ms),1,TMAXR*1000);finish(g)}else{g.h++;g.pl=mkPlan();if(g.h===2)g.hs.push([...g.rk[0].slice(0,2),...g.rk[1].slice(0,2)].sort((x,y)=>x-y))}return L}
function finish(g){if(g.n===1){g.nw=!S.best||g.ms<S.best?1:0;if(g.nw)S.best=g.ms;return}const L=g.rk[g.rk.length-1];g.win=L[0];g.lose=L[L.length-1];if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[g.lose]++}
const rankOf=g=>{const L=g.rk[g.rk.length-1].slice();if(g.n>5)for(const i of[2,3,4])for(const h of[0,1])if(g.rk[h][i]!==undefined)L.push(g.rk[h][i]);return L};
function okGame(g){try{const n=g.n,arr=(a,l,x,y)=>Array.isArray(a)&&a.length===l&&a.every(v=>isInt(v,x,y)),set=a=>Array.isArray(a)&&a.length>0&&a.length<=5&&a.every(v=>isInt(v,0,n-1))&&new Set(a).size===a.length;if(!isInt(n,NMIN,NMAX)||!Array.isArray(g.hs)||!g.hs.every(set)||!isInt(g.h,0,2)||!Array.isArray(g.rk)||!g.rk.every(set)||!arr(g.ct,n,0,99)||!isInt(g.ms,0,TMAXR*1000)||!['draw','go','over'].includes(g.ph)||!isInt(g.win,-1,n-1)||!isInt(g.lose,-1,n-1)||!Array.isArray(g.pl)||g.pl.length!==NPL||!g.pl.every(p=>arr(p,5,0,999)&&p[1]>0&&p[1]<5&&p[3]<2&&p[0]>9))return null;const F=n>5?2:0;if(n<=5?g.hs.length!==1||g.hs[0].length!==n||g.h:g.hs.length!==(g.h===2?3:2)||g.hs[0].length+g.hs[1].length!==n||new Set([...g.hs[0],...g.hs[1]]).size!==n)return null;if(g.rk.length!==(g.ph==='over'?F+1:g.h)||!g.rk.every((r,i)=>[...r].sort((a,b)=>a-b).join()===g.hs[i].join())||g.ph==='draw'&&(n<6||g.h)||g.ph==='over'&&n>1&&(g.win<0||g.lose<0))return null;return JSON.parse(JSON.stringify({n,hs:g.hs,h:g.h,pl:g.pl,rk:g.rk,ct:g.ct,ms:g.ms,ph:g.ph,win:g.win,lose:g.lose,nw:g.nw===1?1:0}))}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,TMAXR*1000)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,99)?o.ok:0;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice()}else{S.sn=0;S.bt=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 —— mode：home 首页，draw 分批，board 准备（每个人按一下），count 三二一，run 跑，grab 拔旗慢动作，win 夺旗，stone 石化，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,di:0,cam:'',st:0,al:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof JSnd!=='undefined'&&JSnd.HIT&&JSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,cam:'',al:0});Object.assign(V,{fade:1,dim:1,rad:0,ca:0,ck:0,go:0,fl:1});V.wv[3]=0;Object.assign(GN,{ry:PI,hr:0,eye:0,kn:0,sk:0});Object.assign(FL,{on:true,x:0,y:0,hand:0});BM.k=0;for(const m of RU)Object.assign(m,{on:false,x:0,y:0,z:0,w:0,tum:0,rol:0,st:0,gold:0,up:0,yw:0,tr:0});RC.on=false;delete B.dataset.s;CM.k=null}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({draw:toDraw,go:toBoard,over:toOver})[g.ph]()}
const laneX=(i,n)=>(i-(n-1)/2)*LW,colP=p=>p%10+1;
function lineUp(c){RU.forEach((m,i)=>{m.on=i<c.length;if(m.on){m.x=laneX(i,c.length);m.c=colP(c[i]);m.z=0}})}
function toDraw(){const g=S.g;fresh();mood(.95,1,1);setM('draw');sfx.amb(.2);busy=true;let t=.4;g.hs[0].forEach((_,j)=>{for(const w of[0,1]){const p=g.hs[w][j];if(p===undefined)continue;later(t,()=>{sfx.tick(j/5);haptic(12);ui.join(p,w)});t+=.24}});later(t+.2,()=>{busy=false;sfx.draw();ui.drawn()})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='go';save();sfx.swish();cutTo(()=>{ui.hide();toBoard()})}
// 准备：每个人按住自己那块，全部按住半秒就开始
// RC：ph g 敲鼓（可以跑）、t 正在转、s 看着大家、b 转回去；p0 这一段从几秒开始；dn 手指现在按着没有，hd 照时间算的按着没有；v 多快，d 跑了几米，mx 最远过；im 被抓到，zt 几秒被扫到，fl 正在飞；q 还没算的按下、放开
const RC={on:false,t:0,c:0,ph:'',p0:0,dn:[],hd:[],v:[],d:[],mx:[],im:[],zt:[],fl:[],q:[],kn:0,lk:0,sc:0,sE:0,al:0,idle:0};
function toBoard(){const g=S.g,c=crew(g),z=()=>c.map(()=>0);fresh();lineUp(c);mood(.95,1,1);Object.assign(RC,{on:false,t:0,c:0,ph:'g',p0:0,dn:z(),hd:z(),v:z(),d:z(),mx:z(),im:z(),zt:z(),fl:z(),q:[],kn:0,lk:0,sc:0,sE:0,al:0,idle:0});setM('board');sfx.amb(.25);ui.pads();A.lk=NOW+350}
function boardStep(dt){if(mode!=='board'||busy)return;const all=RC.dn.length&&RC.dn.every(v=>v)&&NOW>A.lk;RC.al=all?RC.al+dt:Math.max(0,RC.al-dt*3);if(RC.al>=.5)toCount()}
function toCount(){busy=true;setS('count');for(const n of[3,2,1])later((3-n)*.62+.05,()=>{sfx.go(n);ui.count(n);haptic(20)});later(1.91,()=>{sfx.go(0);ui.count(0);haptic([30,20,50]);busy=false;Object.assign(RC,{on:true,t:0,c:0,ph:'g',p0:0,kn:0,q:[],hd:RC.dn.slice()});setS('run');ui.run()})}
// ===== 跑 =====
// 手指按下去、放开。ago：这一下是上一格以后几秒发生的，照那一刻算，画面慢了也不吃亏
function press(i,on,ago=0){on=on?1:0;if(!(i in RC.dn)||RC.dn[i]===on&&mode!=='board')return;const was=RC.dn[i];RC.dn[i]=on;ui.dn(i,on);if(mode==='board'){if(on&&!was)sfx.pad(i);return}if(mode!=='run')return;RC.q.push({i,on,t:RC.t+clamp(ago,0,.05)});on?sfx.pad(i):sfx.rel(i);haptic(on?9:5)}
const plan=()=>S.g.pl[Math.min(RC.c,NPL-1)],goPh=(ph,len)=>{RC.ph=ph;RC.p0+=len;RC.lk=0};
// 一小步（最多 1/120 秒）：手机快慢都算得一样
function tick(h){const g=S.g,c=crew(g),n=c.length,p=plan();RC.t+=h;for(let k=0;k<RC.q.length;)if(RC.q[k].t<=RC.t){const e=RC.q[k];RC.hd[e.i]=e.on;RC.q.splice(k,1)}else k++;const u=RC.t-RC.p0;
 if(RC.ph==='g'){while(RC.kn<p[1]&&u>=kT(p,RC.kn,RC.c)){sfx.kn(RC.kn,clamp((95-p[0])/60));knock();RC.kn++}if(u>=gT(p,RC.c)){goPh('t',gT(p,RC.c));sfx.creak(p[3]);haptic(12)}}
 else if(RC.ph==='t'){if(p[3]){if(!RC.lk&&u>=Math.max(.30,TURN-hitOf('look',.05)-spk())){RC.lk=1;sfx.look()}if(u>=TURN){goPh('s',TURN);RC.sc=0;RC.sE=SEE+p[4]/100;look()}}else{if(!RC.lk&&u>=.38){RC.lk=1;sfx.fake()}if(u>=FAKE){goPh('g',FAKE);RC.c++;RC.kn=0}}}
 else if(RC.ph==='s'){if(u>=GRACE)for(let i=0;i<n;i++)if(!RC.fl[i]&&!RC.im[i]&&(RC.hd[i]||RC.v[i]>MOVE))caught(i,u);if(!RC.sc&&u>=SC0){RC.sc=1;sfx.scan(RC.im.some(v=>v)?1:0)}for(let i=0;i<n;i++)if(RC.zt[i]&&u>=RC.zt[i]){RC.zt[i]=0;zap(i)}if(u>=RC.sE){goPh('b',RC.sE);sfx.back();back()}}
 else if(u>=BACK){goPh('g',BACK);RC.c++;RC.kn=0;RC.im.fill(0);ui.go()}
 // 按住就跑，放手会往前滑一点点
 let w=-1,b=GOAL-1e-9;for(let i=0;i<n;i++){if(RC.fl[i])continue;const on=RC.hd[i]&&!RC.im[i]&&RC.ph!=='s';RC.v[i]=on?RC.v[i]+(VMAX-RC.v[i])*(1-Math.exp(-h*7)):RC.v[i]*Math.exp(-h*11);if(RC.v[i]<.03&&!on)RC.v[i]=0;RC.d[i]+=RC.v[i]*h;if(RC.im[i])RC.d[i]=Math.min(RC.d[i],GOAL-.02);RC.mx[i]=Math.max(RC.mx[i],RC.d[i]);if(RC.d[i]>b){b=RC.d[i];w=i}}
 if(w<0&&RC.t>TMAXR){w=0;RC.d.forEach((v,i)=>{if(v>RC.d[w])w=i})}if(w>=0)grab(w)}
// 抓到了：先不出声，等金光扫到他；扫过去以后才忍不住动的，马上瞪
const passT=x=>SC0+SCL*clamp((x+2.6)/5.2);
function caught(i,u){const g=S.g,c=crew(g);RC.im[i]=1;g.ct[c[i]]=Math.min(99,g.ct[c[i]]+1);RC.v[i]=Math.min(RC.v[i],.25);const t=passT(RU[i].x);RC.zt[i]=u<t-.03?t:u+.13;if(RC.zt[i]!==t)Object.assign(BM,{one:i,t0:u,t1:RC.zt[i]});RC.sE=Math.max(RC.sE,RC.zt[i]+FLY+.12)}
function runStep(dt){if(!RC.on)return;const k=Math.max(1,Math.ceil(dt*120-1e-6));for(let i=0;i<k&&RC.on;i++)tick(dt/k);if(!RC.on)return;
 const n=RC.d.length,p=plan(),u=RC.t-RC.p0;poseG(u,p,dt);let w=0,far=0;
 for(let i=0;i<n;i++){const m=RU[i],q=RC.v[i]/VMAX;if(RC.fl[i])continue;m.z=-RC.d[i];m.ph+=dt*11.5*q;m.w=RC.ph==='g'||RC.ph==='b'?mix(m.w,q,1-Math.exp(-dt*14)):Math.max(m.w,q*.9);m.tr=RC.ph==='s'&&m.w>.2?1:0;w+=q;far=Math.max(far,RC.d[i])}
 sfx.run(w);sfx.amb(.25+.75*clamp(far/GOAL));ui.prog();RC.idle=RC.hd.some(v=>v)?0:RC.idle+dt;if(RC.idle>25){const g=S.g;g.pl=mkPlan();save();sfx.hush();ui.hide();toBoard();toast('没有人在跑，重新来')}}
// 将军照时间摆：前 TB 秒真的、骗人的一模一样（头先转、肩膀动一点），然后才分得出来
function poseG(u,p,dt){if(RC.ph==='t'){const a=ss(0,TB,u);GN.sk=.8;if(p[3]){const k=clamp((u-TB)/(TURN-TB)),e=k*k*(3-2*k);GN.ry=PI*(1-.10*a)*(1-e);GN.hr=-.52*a*(1-e)}else{const b=ss(.40,FAKE,u);GN.ry=PI*(1-.10*a*(1-b));GN.hr=-.52*a*(1-b)}}
 else if(RC.ph==='s'){GN.ry=0;GN.hr=0;const k=clamp((u-SC0)/SCL);if(u>SC0&&k<1)GN.hr=mix(-.30,.30,k)*-1*Math.sin(k*PI);GN.eye=mix(GN.eye,1,1-Math.exp(-dt*24));lamp(1,[0,GS*4.6,GZ+4.4],[1,.50,.18],GN.eye*5,.35);V.fl=mix(V.fl,.05,1-Math.exp(-dt*18));beams(u)}
 else if(RC.ph==='b'){const e=EZ.io(clamp(u/BACK));GN.ry=-PI*e;GN.hr=-.40*Math.sin(e*PI);GN.eye=mix(GN.eye,0,1-Math.exp(-dt*12));LA[1].i=0;V.fl=mix(V.fl,1,1-Math.exp(-dt*6));BM.k=0}
 else{GN.ry=PI;GN.hr=0;GN.eye*=Math.exp(-dt*12);V.fl=mix(V.fl,1,1-Math.exp(-dt*6))}}
function knock(){if(!calm.matches)A.shake=Math.max(A.shake,.003);GN.sk=Math.max(GN.sk,.25)}
// 猛一回头：全部静下来，镜头冲到他脸上
function look(){A.shake=calm.matches?0:.03;haptic([60,20,30]);B.dataset.s='look';mood(.40,.80,.5,18);ui.look();if(!calm.matches){A.cam='face';V.rad=.05;later(.54,()=>{if(A.cam==='face')A.cam=''})}}
function back(){A.cam='';delete B.dataset.s;mood(.95,1,1,5);ui.back()}
// 两道金光从左扫到右；one：只瞪一个人
function beams(u){BM.k=0;let x=0,z=0,a=0;if(BM.one>=0){const m=RU[BM.one],k=clamp((u-BM.t0)/Math.max(.01,BM.t1-BM.t0)),o=1-clamp((u-BM.t1)/.22);x=m.x;z=mix(-8,-RC.d[BM.one],EZ.out2(k));a=o;if(o<=0)BM.one=-1}else if(u>SC0&&u<SC0+SCL+.10){const k=clamp((u-SC0)/SCL);x=mix(-2.6,2.6,k);let zz=0,ww=1e-4;RU.forEach((m,i)=>{if(!m.on)return;const q=Math.exp(-Math.pow((m.x-x)/.5,2));zz+=q*-(RC.d[i]||0);ww+=q});z=zz/ww;a=ss(0,.10,k)*(1-ss(SC0+SCL,SC0+SCL+.10,u))}
 if(a<=.003)return;BM.k=a;BM.b=[x,.02,z];lamp(0,[x,1.0,z+.5],[1,.70,.32],4.2*a,.3);if(!calm.matches&&PT.length<700)for(let i=0;i<3;i++)emit({k:0,x:x+R(-.5,.5),y:R(.02,.2),z:z+R(-.5,.5),vx:R(-.4,.4),vy:R(.4,1.6),vz:R(-.3,.5),dr:.8,s:R(.008,.02),c:[2.4,1.4,.45],a:.9,L:R(.25,.6),fi:.02,fo:.3,fl:-9})}
// 被瞪飞：翻着跟斗朝镜头飞过来，脸差一点贴到屏幕，再掉回起跑线
function zap(i){const m=RU[i],z0=m.z,x0=m.x,n=RU.filter(q=>q.on).length,sp=R(1.2,2.0)*(m.x>0?-1:1),h=2.4+Math.abs(z0)*.08,cl=calm.matches,P=V3.add(V3.add(V.eye,V.f,G.cw<G.ch?3.6:3.4),V.r,(x0/Math.max(1,(n-1)/2*LW))*(G.cw<G.ch?.34:1.7));P[1]=Math.max(1.1,P[1]-.15+R(-.25,.25));RC.fl[i]=1;RC.v[i]=0;RC.d[i]=0;sfx.zap(i);haptic([40,20,60]);A.shake=Math.max(A.shake,cl?0:.028);ui.zap(i);m.tr=0;for(let k=0;k<26;k++)emit({k:3,x:m.x,y:.6,z:m.z,vx:R(-3.4,3.4),vy:R(0,4.6),vz:R(0,4),g:6,dr:.8,s:R(.010,.024),c:oneOf([[2.8,1.7,.6],[2.5,1.2,.35]]),a:1,L:R(.3,.8),st:2,fi:.003,fo:.3,fl:.02});emit({k:0,x:m.x,y:.7,z:m.z+.1,s:.9,gr:2,c:[2.2,1.4,.5],a:.8,L:.16,fi:.004,fo:.12,fl:-9});
 seq().tw(0,FLY,e=>{const w=cl?0:Math.pow(Math.sin(Math.pow(e,.86)*PI),1.35),y=4*e*(1-e)*h;m.x=mix(x0,P[0],w);m.y=mix(y,P[1]-.5,w);m.z=mix(mix(z0,0,EZ.io(e)),P[2],w);m.tum=-TAU*(cl?1:2)*e;m.rol=sp*Math.sin(e*PI)*.6;m.w=0;lamp(2,[V.eye[0]-.9,V.eye[1]+.9,V.eye[2]-.7],[1,.84,.58],3.0*w,.45)}).at(FLY+.001,()=>{m.y=m.tum=m.rol=0;m.x=x0;m.z=0;LA[2].i=0;RC.fl[i]=0;sfx.drop(i);A.shake=Math.max(A.shake,cl?0:.02);ripple(x0,0,.5);for(let k=0;k<9;k++)emit({k:2,x:x0+R(-.3,.3),y:.08,z:R(-.2,.2),vx:R(-.9,.9),vy:R(.1,.5),vz:R(-.5,.5),dr:2.4,s:R(.12,.24),gr:R(.4,.9),gd:2,c:[.40,.34,.27],a:.24,L:R(.6,1.2),r:R(0,6),w:R(-1,1),fi:.03,fo:.8,fl:-9})})}
// ===== 拔旗、夺旗、石化 =====
function grab(i){const g=S.g,c=crew(g),tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()},fin=isFinal(g),m=RU[i],r0=GN.ry>0?GN.ry:GN.ry+TAU;RC.on=false;const L=endHeat(g,RC.d.slice(),RC.mx.slice(),i,RC.t*1000);A.o={i,p:c[i],L,fin,ms:RC.t*1000};if(fin&&S.ok<99)S.ok++;save();busy=true;sfx.slo();setS('grab');delete B.dataset.s;ui.hide();A.cam='flag';BM.k=0;BM.one=-1;LA[0].i=LA[1].i=0;mood(.95,1,1,6);A.ts=.35;const x0=m.x,z0=m.z,h0=GN.hr;m.w=Math.max(m.w,.6);let sd=m.x>0?-1:1;for(const q of RU)if(q!==m){q.tr=0;if(q.on&&q.y<.01&&q.z<FZ+2.6){const s1=q.x===m.x?sd:Math.sign(q.x-m.x),qx=q.x,qz=q.z,tx=.42+s1*(1.35+.75*Math.abs(q.x-m.x)/LW);seq().tw(.05,.5,e=>{q.x=mix(qx,tx,e);q.z=mix(qz,FZ+1.5+.3*Math.abs(q.x-m.x),e)},EZ.io)}}
 seq().tw(0,.35,e=>{GN.ry=mix(r0,PI,e);GN.hr=h0*(1-e);GN.eye*=.8;V.fl=mix(V.fl,1,.2)},EZ.io).tw(0,.55,e=>{m.x=mix(x0,.42,e);m.z=mix(z0,FZ+.42,e);m.ph+=.16;for(const q of RU)if(q!==m&&q.y<.01)q.w*=.9},EZ.io).tw(.50,.14,e=>{m.w=.6*(1-e)});
 later(Math.max(.05,.86-hitOf('grab',.06)-spk()),ok(()=>sfx.grab()));later(.86,ok(()=>{FL.hand=1;FL.on=false;haptic([80,30,50]);A.shake=calm.matches?0:.035;A.ts=1;const q=proj([m.x,1,m.z]);wave(q[0],q[1],.022,.7);seq().tw(0,.24,e=>{m.up=e},EZ.back);for(let k=0;k<46;k++)emit({k:k%2?3:1,x:m.x-.3,y:R(.4,1.8),z:m.z+.1,vx:R(-2,2),vy:R(.5,4),vz:R(-1,2.5),g:4,dr:.7,s:k%2?R(.006,.014):R(.012,.028),c:oneOf([[2.6,1.7,.6],[1.3,.85,.32]]),a:1,L:R(.6,1.6),r:R(0,6),w:R(-9,9),st:1.8,fi:.004,fo:.6,fl:.02})}));
 later(1.02,ok(()=>{if(!fin)ui.grab(A.o)}));later(fin?1.75:2.1,ok(()=>{if(fin)toWin();else{busy=false;ui.next()}}))}
function next(){const g=S.g;if(busy||!['grab','stone'].includes(mode))return;sfx.swish();cutTo(()=>{ui.hide();g.ph==='over'?toOver():toBoard()})}
// 夺旗：将军转过身，石台轰地沉下去，他低头
function toWin(){const g=S.g,tk=A.tk,ok=f=>()=>{if(tk===A.tk)f()},m=RU[A.o.i];busy=true;setS('win');A.cam='win';{const L=RU.filter(q=>q!==m&&q.on&&!RC.fl[q.i]).sort((a,b)=>a.x-b.x),nl=Math.floor(L.length/2);L.forEach((q,k)=>{const lf=k<nl||L.length===1&&q.x<.42,j=lf?nl-1-k:k-nl,tx=lf?-1.35-.62*Math.max(0,j):1.95+.60*j,tz=FZ+.75-.45*(j%2);if(q.z>V.eye[2]-1.2){q.x=tx*1.25;q.z=FZ+3.2}const x0=q.x,z0=q.z;seq().tw(.05+.06*k,.75,e=>{q.x=mix(x0,tx,e);q.z=mix(z0,tz,e);q.ph+=.24;q.w=.75*Math.sin(Math.min(1,e*1.02)*PI)},EZ.io).at(.9+.06*k,()=>{q.w=0})})}const H=hitOf('win',.6);sfx.win();const T=spk()+H;seq().tw(Math.max(0,T-.62),.40,e=>{GN.ry=PI*(1-e)},EZ.io).tw(Math.max(0,T-.26),.26,e=>{GN.kn=e},EZ.in3).tw(Math.max(0,T-.40),.45,e=>{m.yw=PI*e},EZ.io);
 later(T,ok(()=>{GN.kn=1;A.shake=calm.matches?0:.055;haptic([120,40,70]);mood(1.15,1.2,1.35,8);V.rad=calm.matches?0:.05;V.rc=[.5,.4];seq().tw(0,.5,e=>{V.go=e;m.gold=e*.8});for(let k=0;k<26;k++){const a=R(-1.5,1.5);emit({k:2,x:Math.sin(a)*4.2,y:.15,z:GZ+Math.cos(a)*4.2,vx:Math.sin(a)*R(1,3),vy:R(.2,1),vz:Math.cos(a)*R(1,3),dr:1.8,s:R(.3,.6),gr:R(1,2),gd:2,c:[.42,.36,.28],a:.26,L:R(1,2),r:R(0,6),w:R(-1,1),fi:.04,fo:1,fl:-9})}}));
 later(T+.05,ok(()=>ui.win(A.o)));later(2.4,ok(()=>{busy=false;A.wt=0}));later(2.9,ok(()=>{A.cam='win2'}));later(6.2,ok(()=>{if(mode==='win')g.n===1?toList():toStoneCut()}))}
const toStoneCut=()=>cutTo(()=>{ui.hide();toStone()}),toList=()=>cutTo(()=>{ui.hide();toOver()});
// 石化：最后面那个，将军盯着他，从脚到头变成石头
function toStone(){const g=S.g,p=g.lose,m=(fresh(),RU[0]),tk=A.tk,ok=f=>()=>{if(tk===A.tk)f()};m.on=true;m.c=colP(p);m.z=ZS;m.w=.85;m.ph=.9;busy=true;mood(.8,1,.8);FL.on=false;setM('stone');A.cam='stone';GN.ry=0;GN.eye=1;V.fl=.35;m.yw=PI;const H=hitOf('stone',1);later(Math.max(0,.55-spk()),ok(()=>sfx.stone()));seq().tw(0,.55,()=>{m.tr=1}).tw(.55,H-.04,e=>{m.st=e;m.tr=1-e},EZ.in2);
 later(.55+H,ok(()=>{m.st=1;m.tr=0;haptic([90,30,40]);A.shake=calm.matches?0:.035;for(let k=0;k<26;k++)emit({k:k%3?1:2,x:R(-.35,.35),y:R(.1,1.1),z:m.z+.2,vx:R(-1,1),vy:R(-.2,1.4),vz:R(.2,1.6),g:k%3?5:.2,dr:1,s:k%3?R(.008,.02):R(.08,.18),gr:k%3?0:.5,c:k%3?[.40,.37,.33]:[.36,.33,.29],a:k%3?1:.24,L:R(.6,1.4),r:R(0,6),w:R(-9,9),fi:.01,fo:.5,fl:.02})}));later(.55+H+.12,ok(()=>{ui.stone(p);sfx.bad()}));later(2.9,ok(()=>{busy=false;A.wt=0;ui.next()}))}
const ZS=-9.5;
function goldRain(dt){A.di-=dt;if(A.di<=0&&PT.length<460){A.di=.045;emit({k:1,x:V.tgt[0]+R(-3,3),y:V.tgt[1]+R(2,4),z:V.tgt[2]+R(-2,4),vx:R(-.3,.3),vy:R(-.6,-.1),vz:R(-.2,.2),g:.55,dr:.8,s:R(.014,.034),c:[1.25,.86,.34],a:1,L:R(3,5),r:R(0,6),w:R(-7,7),fi:.2,fo:.8,fl:.01})}}
function toOver(){const g=S.g;fresh();const p=g.n===1?0:g.win,m=RU[0];m.on=true;m.c=colP(p);m.z=FZ+.42;m.x=.42;m.yw=PI;m.up=1;m.gold=.8;FL.hand=1;FL.on=false;GN.ry=0;GN.kn=1;V.go=.5;mood(.95,1,1);setM('over');sfx.amb(.1);if(g.n===1&&g.nw){g.nw=0;save();sfx.rec()}}
// —— 每一格 ——
function sceneStep(dt){boardStep(dt);runStep(dt);if(mode==='home'){const u=(V.t+3)%9.5,k=ss(2.6,3.05,u)*(1-ss(5.4,6.1,u));GN.ry=u>4?-PI*(1-k):PI*(1-k);GN.eye=k;V.fl=1-.8*k}if(mode==='win'||mode==='over')goldRain(dt)}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520,TOUCH=matchMedia('(pointer:coarse)');
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),13);for(const e of document.querySelectorAll('.pd b'))fit(e,11);for(const e of document.querySelectorAll('.tm b'))fit(e,12);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两'),sec2=ms=>(Math.floor(ms/10)/100).toFixed(2)+' 秒',HN=['第一批','第二批','决赛'];
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const hue=i=>'rgb('+PCOL[colP(i)].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
const PD=[],DOT=[];
const again=()=>S.ok<2;                                                     // 头两局多写几个字
const ui={
 hide(){$('stp').className='';$('cnt').className='';$('say').className='';$('win1').className='';$('pads').replaceChildren();PD.length=0;$('pg').replaceChildren();DOT.length=0},
 // 分批
 join(p,w){const c=document.querySelector('.tms .t'+w);if(!c)return;const q=el('p');q.append(chip(p),el('b',null,nameOf(p)));c.append(q);measure()},
 drawn(){const p=$('panel');p.append(btn('第一批，准备','pri',endDraw));p.classList.remove('in');measure();fits()},
 // 每个人一块，按住就跑
 pads(){const g=S.g,c=crew(g),w=$('pads');w.replaceChildren();PD.length=0;w.dataset.k=c.length;c.forEach((p,i)=>{const b=el('button','pd');b.type='button';b.tabIndex=-1;b.style.setProperty('--c',hue(p));b.append(face(colP(p)),el('b',null,g.n===1?'按住跑':nameOf(p)),el('em'));w.append(b);PD.push({b,m:b.lastChild})});
  const q=$('pg');q.replaceChildren(el('i'));DOT.length=0;c.forEach((p,i)=>{const e=el('u');e.style.background=hue(p);e.style.top=(c.length<2?0:(i-(c.length-1)/2)*3)+'px';q.append(e);DOT.push({e,v:-1})});q.append(el('s'));
  txt('hdN',g.n===1?'一个人闯':g.n>5?HN[g.h]:'谁先拔到旗');txt('hdT',g.n===1?(S.best?'最快 '+sec2(S.best):'按住跑，放开停'):g.n>5&&g.h<2?'前面两个进决赛':'按住跑，放开停');
  txt('tpT',TOUCH.matches?(c.length>1?'每个人按住自己那一块，全部按好就开始':'按住下面，就开始'):(c.length>1?'每个人按住一颗键：1 到 '+c.length:'按住空格键，就开始'));$('panel').replaceChildren();measure();fits();CM.cut=1},
 dn(i,v){const q=PD[i];if(q)q.b.classList.toggle('dn',!!v)},
 count(n){const e=$('cnt');e.textContent=n||'跑！';e.className='';void e.offsetWidth;e.className='on'},
 say(t,c){const e=$('say');e.textContent=t;e.className='';void e.offsetWidth;e.className='on'+(c?' '+c:'')},
 run(){if(again())later(.9,()=>{if(mode==='run'&&RC.ph==='g')ui.say('听鼓声！他一回头就放开')})},
 look(){$('cnt').className='';ui.say('不许动！','r')},
 back(){$('say').className=''},
 go(){if(mode==='run'&&(again()||RC.c<4)&&RC.hd.every(v=>!v))ui.say('按住，跑！')},
 prog(){RC.d.forEach((d,i)=>{const q=DOT[i],v=Math.round(1000*clamp(d/GOAL));if(q&&q.v!==v){q.v=v;q.e.style.transform='translateX('+v/10+'cqw)'}})},
 zap(i){const q=PD[i];if(!q)return;q.m.textContent='飞！';q.m.className='';void q.m.offsetWidth;q.m.className='on';ui.prog()},
 grab(o){const g=S.g,e=$('win1');e.firstElementChild.textContent=nameOf(o.p);e.lastElementChild.textContent='拔到旗，和'+nameOf(o.L[1])+'一起进决赛';e.className='on'},
 next(){const g=S.g,p=$('panel');if(mode!=='grab'&&mode!=='stone')return;p.replaceChildren(btn(g.ph==='over'?'看名单':g.h===2?'决赛，准备':HN[g.h]+'，准备','pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 win(o){const g=S.g;stamp('dq','夺旗！',g.n===1?sec2(g.ms):nameOf(o.p),g.n===1?(g.nw?'最快的一次！':'最快 '+sec2(S.best)):sec2(g.ms)+(g.ct[o.p]?'，被瞪飞 '+g.ct[o.p]+' 次':'，一次都没被抓到'),'w')},
 stone(p){const g=S.g;stamp('sh','石化！',nameOf(p),g.ct[p]?'被瞪飞 '+g.ct[p]+' 次，落在最后':'落在最后面','l')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(chip(i),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人闯':S.n>5?two(S.n)+'个人，分两批':two(S.n)+'个人，开始';measure()};
  ld.append(...['一二三，木头人！','按住就跑，','将军一回头就放开。','还在动的，','被他一眼瞪飞。','先拔到令旗的赢。'].map(t=>el('span','nb',t)));
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){const d=el('div','tms');for(const w of[0,1]){const c=el('div','t'+w);c.append(el('h3',null,HN[w]));d.append(c)}p.append(d)},
 over(p){const g=S.g;if(g.n===1)p.append(head(sec2(g.ms),g.ms<=S.best?'这是最快的一次':'最快 '+sec2(S.best)),el('p','bst',g.ct[0]?'被瞪飞 '+g.ct[0]+' 次':'一次都没被抓到'));else{const l=el('div','lst'),r=rankOf(g);r.forEach((i,k)=>{const q=el('p',i===g.win?'wn':i===g.lose?'hi':'');q.append(chip(i),el('b',null,nameOf(i)),el('i',null,i===g.win?'夺旗':i===g.lose?'石化':''),el('strong',null,g.ct[i]?'被瞪飞 '+g.ct[i]+' 次':'没被抓到'));l.append(q)});l.onscroll=()=>more(l);p.append(head(nameOf(g.win)+' 夺旗',sec2(g.ms)+' 拔到令旗'),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚石化最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();mood(1,1.05,1);[0,1,2].forEach(i=>{const m=RU[i];m.on=true;m.x=(i-1)*1.25;m.z=[.2,-2.4,-.9][i];m.c=i+1;m.ph=i*1.9+.6;m.w=[.8,.95,.7][i]})}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure()}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1],PLAY=['board','count','run'];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0,lw=low();BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];
 if(PLAY.includes(mode)){const q=$('pads').getBoundingClientRect(),y=q.height?q.top:h-(lw?100:130);B.style.setProperty('--pt',Math.round(h-y)+'px');BX[1]=IN[0]+(lw?30:44);BX[3]=y-(lw?4:wide()?62:h<641?46:62)}else if(mode==='grab'){BX[1]=h*.10;BX[3]=h*(lw?.96:.80)}else if(mode==='win'||mode==='stone'){if(lw){BX[0]=IN[3]+w*.36;BX[1]=6;BX[3]=h*.97}else if(mode==='win'){BX[1]=h*.02;BX[3]=Math.min(h*.72,h*.97-IN[2]-(h<641?88:102)-Math.min(140,h*.16)-6);if(wide()){BX[0]=w*.36;BX[3]=h*.97}}else if(wide()){BX[0]=w*.36;BX[1]=h*.12;BX[3]=h*.93}else{BX[1]=h*.29;BX[3]=h*.85}}else if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const HT=.9*GS+6.46*GS;   // 将军连石台多高
function shotOf(){const H=G.ch,t=V.t,q=calm.matches?0:1,tall=G.cw<H,bx=(a=4,c=2)=>[BX[0]+a,BX[1]+c,BX[2]-a,BX[3]-c],sw=(a,f,s=0)=>a*q*Math.sin(t*f+s);
 if(A.cam==='face'){const y=.9*GS+5.05*GS;return fitCam({el:-.10,az:.05,tgt:[0,y,GZ+.6],fov:tall?.62:.50,pts:[[-1.9,y-2.5,GZ+.6],[1.9,y-2.5,GZ+.6],[0,y+2.9,GZ+.4]],box:[8,H*.06,G.cw-8,H*(tall?.80:.98)]})}
 if(PLAY.includes(mode)){const n=RU.filter(m=>m.on).length,hw=Math.max(tall?1.55:2.2,(n-1)/2*LW+.50),f=tall?.74:1.0;return fitCam({el:(tall?.225:.135)+sw(.006,.31),az:sw(.018,.23),tgt:[0,1.4,-6],fov:f,pts:[[-hw,0,.55],[hw,0,.55],[-hw,1.15,.2],[hw,1.15,.2],[0,HT-.6,GZ]],box:bx(4,2)})}
 if(mode==='grab')return fitCam({el:.05+sw(.01,.4),az:-.30,tgt:[0,1.4,FZ],fov:tall?.86:.66,pts:[[-.9,0,FZ+.6],[1.6,0,FZ+.6],[.3,4.5,FZ]],box:bx(8,2)});
 if(mode==='win'&&A.cam==='win2')return fitCam({el:.03+sw(.012,.4),az:-.22+sw(.10,.33),tgt:[0,1.4,FZ],fov:tall?.86:.66,pts:[[-.42,-.12,FZ+.6],[1.25,-.12,FZ+.6],[.5,2.9,FZ+.42]],box:[BX[0]+4,H*.05,BX[2]-4,BX[3]-H*(tall?.05:0)]});
 if(mode==='win')return fitCam({el:.045+sw(.010,.4),az:-.13+sw(.06,.27),tgt:[0,1.4,FZ],fov:tall?1.20:1.0,pts:[[-.75,-.1,FZ+.9],[1.5,-.1,FZ+.9],[.4,3.6,FZ+.4],[0,HT-1.0,GZ+2.6],[-2.7,8.2,GZ+1.4],[2.7,8.2,GZ+1.4]],box:bx(2,6)});
 if(mode==='stone')return fitCam({el:.06+sw(.01,.4),az:.26+sw(.04,.31),tgt:[0,.6,ZS],fov:tall?.70:.56,pts:[[-.62,-.02,ZS+.3],[.62,-.02,ZS+.3],[0,1.25,ZS]],box:bx(20,2)});
 if(mode==='over')return fitCam({el:.05+sw(.015,.3),az:-.20+sw(.10,.21),tgt:[0,1.4,FZ],fov:tall?.80:.60,pts:[[-.75,0,FZ+.6],[1.45,0,FZ+.6],[.3,3.7,FZ+.4]],box:bx(6,2)});
 return fitCam({el:.10+sw(.012,.27),az:sw(.09,.19),tgt:[0,1.4,-6],fov:tall?.74:.90,pts:[[-1.75,0,.6],[1.75,0,.6],[0,HT-.2,GZ]],box:bx(6,2)})}
function camera(dt){const T=A.cam==='face'?.085:mode==='grab'?.55:mode==='run'?.15:mode==='win'?A.cam==='win2'?1.0:.75:.5,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:T,dt);A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if((mode==='win'||mode==='stone')&&!busy)A.wt+=dt;V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;const d=dt*A.ts;sceneStep(dt);stepG(d);stepP(d);camera(dt)}
let last=0,hk='';
const CALM=['home','draw','board','over'];
function hudStep(){if(mode==='board'){const k='b'+(RC.al*40|0);if(k!==hk){hk=k;$('pads').style.setProperty('--h',clamp(RC.al/.5).toFixed(2))}}}
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();hudStep();pace(raw)}}
// —— 手指：一个人一块；照手指碰到、放开的那一刻算 ——
const agoOf=e=>{const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<1500?(t-last)/1000:0},FG=new Map();
const padAt=(x,y)=>{if(!PD.length)return-1;const r=$('pads').getBoundingClientRect();if(y<r.top-innerHeight*.12)return-1;let b=-1,m=1e9;PD.forEach((q,i)=>{const z=q.b.getBoundingClientRect(),d=Math.abs(x-(z.left+z.width/2));if(d<m){m=d;b=i}});return b};
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;if(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.panel a'))return;
 if(PLAY.includes(mode)){const i=padAt(e.clientX,e.clientY);if(i>=0){if(e.cancelable)e.preventDefault();try{e.target.releasePointerCapture&&e.target.hasPointerCapture(e.pointerId)&&e.target.releasePointerCapture(e.pointerId)}catch(z){}FG.set(e.pointerId,i);press(i,1,agoOf(e))}return}
 if(e.target!==cv||busy)return;if(mode==='win'&&A.wt>.5)S.g.n===1?toList():toStoneCut()});
const lift=(id,ago)=>{if(!FG.has(id))return;const i=FG.get(id);FG.delete(id);if(![...FG.values()].includes(i))press(i,0,ago)};
for(const k of['pointerup','pointercancel'])addEventListener(k,e=>lift(e.pointerId,agoOf(e)));
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||PLAY.includes(mode)&&!(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.sheet'))||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof JSnd!=='undefined'?new JSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;A.lk=NOW+350;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();if(!busy)goHome(true)};
const KEYS={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Digit5:4,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3,Numpad5:4,Space:0};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||!(e.code in KEYS)||e.target.tagName==='INPUT')return;if(PLAY.includes(mode)){const i=KEYS[e.code];if(i<PD.length){e.preventDefault();if(e.repeat)return;audioOn();press(i,1,agoOf(e))}}});
addEventListener('keyup',e=>{if(e.code in KEYS&&PLAY.includes(mode))press(KEYS[e.code],0,agoOf(e))});
addEventListener('blur',()=>{for(const id of[...FG.keys()])lift(id,0);if(PLAY.includes(mode))RC.dn.forEach((v,i)=>v&&press(i,0))});
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：跑到一半的那一批重新来，将军什么时候回头也重新抽
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();FG.clear();if(document.hidden){save();if(mode==='count'||mode==='run'){S.g.pl=mkPlan();save();sfx.hush();ui.hide();toBoard();toast('刚才切出去了，这一批重新跑')}else if(mode==='board')RC.dn.forEach((v,i)=>v&&press(i,0))}});
function warm(){fresh();mode='win';RU.forEach((m,i)=>{m.on=true;m.x=laneX(i,5);m.st=i===1?.5:0;m.gold=.2});GN.eye=.5;BM.k=.5;BM.b=[0,0,-3];V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.go=.1;lamp(0,[0,2,-3],[1,1,1],.1);for(let j=0;j<6;j++)emit({k:j,x:0,y:1,z:-3,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});measure();camTo(shotOf(),0);stepG(.02);draw();draw();fresh();mode='boot';CM.k=null}
const PIC=[];
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['dq','sh']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 {const t=$('stp'),q=$('say'),c=$('cnt'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});pic(t.firstElementChild,'dq','');t.className='on w';q.textContent='不许动！';q.className='on r';c.textContent='3';c.className='on';const d=el('div','acts');d.append(btn('换人数','',()=>{}));p.append(btn('看名单','pri',()=>{}),d);await fr();await fr();t.className=q.className=c.className='';p.replaceChildren()}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
