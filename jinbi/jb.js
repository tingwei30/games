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
// ===== 画面 1：底子（从「金蟾吐钱」搬来）：光、影子、金子的反光、粒子、气浪、最后合成 =====
// 坐标：x 向右，y 向上，z 朝镜头；1 个单位 = 半个板子宽。画画的那一面是 z=0，板子中心在原点，地板 y=-2.55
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
// 四周的灯：开机时算一次，存成一张图。夜里的画堂：两边一排宫灯（存在 A，会一闪一闪），后面透着烛光的格子门，前上方一大片暖光
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec4 env0(vec3 d,float f){
 vec3 L=mix(vec3(.0070,.0052,.0040),vec3(.0100,.0082,.0066),smoothstep(-.45,.45,d.y));
 L+=vec3(1.,.76,.48)*.048*bx(d,-4.,10.,vec2(1.1,.70),.55+f);                // 正面一大片很淡的暖光
 L+=vec3(1.,.86,.60)*4.8*bx(d,-33.,40.,vec2(.24,.17),.045+f);               // 左前上方一盏大的
 L+=vec3(1.,.82,.54)*1.7*bx(d,-15.,8.,vec2(.045,.26),.05+f)+vec3(1.,.78,.50)*1.0*bx(d,14.,-8.,vec2(.028,.24),.04+f)+vec3(1.,.84,.58)*1.3*bx(d,3.,27.,vec2(.24,.034),.04+f);
 L+=vec3(1.,.90,.72)*2.6*bx(d,37.,26.,vec2(.030,.44),.025+f)+vec3(.62,.74,1.)*.55*bx(d,62.,18.,vec2(.05,.50),.05+f);
 L+=vec3(1.,.86,.62)*1.8*bx(d,-2.,63.,vec2(.44,.045),.03+f);
 {float z=d.z<0.?1.:0.;vec2 q=vec2(d.x/max(abs(d.z),.05),d.y/max(abs(d.z),.05));float w=smoothstep(.9+f,.55,abs(q.x-.05))*smoothstep(.95+f,.6,abs(q.y-.25));vec2 g=abs(fract(q*vec2(5.,5.))-.5);float lt=mix(smoothstep(.06,.16,min(g.x,g.y)),.62,min(1.,f*9.));L+=vec3(1.,.62,.28)*.34*z*w*lt;}   // 后面的格子门
 L+=vec3(.50,.66,.95)*.8*bx(d,-140.,50.,vec2(.30,.12),.08+f)+vec3(.50,.66,.95)*.8*bx(d,138.,36.,vec2(.07,.40),.07+f);
 L+=vec3(1.,.72,.42)*.40*bx(d,-6.,-42.,vec2(.34,.05),.05+f)+vec3(1.,.70,.40)*.40*bx(d,24.,-55.,vec2(.22,.04),.05+f);         // 地板映上来的
 // 宫灯：两边高高低低各一排
 float h=0.;for(int s=0;s<2;s++){float sg=s==0?-1.:1.;for(int i=0;i<4;i++){float fi=float(i),az=sg*(50.+27.*fi),el=24.-5.*fi;h+=(3.0-.45*fi)*bx(d,az,el,vec2(.080-.010*fi,.105-.012*fi),.05+f)+.50*bx(d,az,-el-6.,vec2(.05,.16),.07+f);}h+=.16*bx(d,sg*84.,8.,vec2(.75,.40),.35+f);}
 return vec4(L,h);}
void main(){vec2 p=(u*2.-1.)/.875;if(abs(p.x)>1.)p=vec2(sign(p.x)*2.-p.x,-p.y);if(abs(p.y)>1.)p=vec2(-p.x,sign(p.y)*2.-p.y);float z=1.-abs(p.x)-abs(p.y);if(z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=env0(normalize(vec3(p.x,p.y,z)),uF)*.25;}`;
// 影子：一张，只包住看得到的那一小块
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.006||s.y<.004||s.x>.994||s.y>.996||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
float gD=1.;vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*gD*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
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
vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),hb=smoothstep(.30,1.2,mx)*smoothstep(6.,3.,mx);c*=vec3(1.,mix(1.,.93,hb),mix(1.,.80,hb));return c/(1.+max(mx-1.4,0.)*.16);}`;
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
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uWv;uniform vec2 uRc;uniform float uFd;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
 if(uRad>.001){vec2 d=(u-uRc)*uRad*smoothstep(.10,.55,length((u-uRc)*vec2(uAs,1.))/max(uAs,1.));float j=h21(gl_FragCoord.xy+fract(uT*7.)*83.),W=0.;c=vec3(0.);for(int i=0;i<22;i++){float f=(float(i)+j)/22.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;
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
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：[多亮, 什么颜色, 花纹错开, 多暗] ——
const BI={frm:0,pea:1,bak:2,std:3,brh:4,har:5,bow:6,dor:7,col:8,lan:9,ped:10,pos:11,lea:12};
// 珠子的颜色：0 暖白 1 金 2 红（只有最后五秒）；3 蓝宝石（穗子、绳结）
const GEM=new Float32Array([.90,.74,.50, 1.,.56,.12, .90,.055,.030, .020,.085,.42]);
// 笔毛会弯：uHb [往 x 弯, 往 z 弯, 压扁多少, 沾了多少金漆]
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;uniform vec4 uHb;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec3 p=aP,n=octd(aN);int b=int(aC.z*255.+.5);if(b==5){float t=clamp(-p.y/.42,0.,1.),k=t*t;p.xz*=1.+uHb.z*3.*t*(1.-t)*(1.-.35*t);p.xz+=uHb.xy*k;p.y+=dot(uHb.xy,uHb.xy)*k*.9;n=normalize(n+vec3(0.,dot(n.xz,uHb.xy)*2.*t/.42,0.));}
 vec4 l=vec4(p,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=b;vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 老青铜 1 鎏金 2 黑漆 3 紫檀、石头 4 白玉、纸、纱（会透光） 5 宝石 7 绿玉
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uFg,uHb;uniform vec3 uGm[4];uniform float uSw;   // uMr 倒影那一遍；uFg 远的地方多雾；uSw 一道光扫过画框
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx,float od){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.20+cc*1.25+od*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.050,.021,.0085),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
vec3 brz(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx){vec3 P=vL*1.35+vG.z*.37;float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5;
  float rub=smoothstep(.10,.72,clamp(.95*cx+.36*smoothstep(.47,.62,a)+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10,0.,1.)),gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.);
  vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),rub);F0=mix(F0,vec3(.030,.022,.012),smoothstep(.25,.85,gr)*.9);gK=vec3(.020,.0085,.0035);gE=vec3(.95,.72,.42);return gold(toW(normalize(B+f1*.07)),V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),gw=vG.x;int m=int(vM+.5);
 if(vB==5){ // 笔毛：上面是深褐色的狼毫，下面饱饱沾着金漆，湿湿的
  float t=clamp(-vL.y/.42,0.,1.),q=atan(vL.z,vL.x),h=texture(uNz,vec2(q*1.9,t*.22)).x*.6+texture(uNz,vec2(q*4.6,t*.35+.3)).y*.4,g=smoothstep(.02,.10,t-(1.-uHb.w)-.16*(h-.5));vec3 T=normalize(vec3(0.,1.,0.)+vec3(vL.x,0.,vL.z)*.5),n=toW(normalize(B+vec3(-sin(q),0.,cos(q))*(h-.5)*1.3));
  Sf s;s.alb=mix(vec3(.030,.014,.007),vec3(.120,.060,.028),h);s.F0=vec3(.045);s.em=vec3(0.);s.N=n;s.ro=.46;s.ao=A;c=lit(s,vW,vS,1.6);gK=vec3(.030,.0085,.0016);vec3 d=gold(n,V,vW,vS,vec3(1.,.612,.176),.17+.10*h,A,1.6)+vec3(1.,.56,.15)*(.10+.12*max(dot(n,uKey),0.))*uAmb;c=mix(c,d,g);}
 else if(m==0)c=brz(B,V,w3,A,cc,cx);
 else if(m==1){float k=vB==0?1.55:vB==4?2.4:vB==10?2.2:1.7;c=gld(B,V,w3,vL*k+vG.z*.3,A,cc,cx,vB==0?.34:.42);if(vB==0&&uSw>-5.){float x=(vL.x+vL.y*.55-uSw)/.20;c+=vec3(1.,.74,.36)*exp(-x*x)*(.12+1.0*cx+.5*pow(1.-nv,2.))*A;}}
 else if(m==2){float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0062,.0050,.0046)*(.7+.6*b);s.F0=vec3(.050);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.04));s.ro=.17+.12*b;s.ao=A;gD=0.;c=lit(s,vW,vS,1.7);}
 else if(m==3){ // 紫檀：一丝一丝的纹，磨得很亮；柱座是石头，也用这个
  vec3 P=vL*vec3(1.,.30,1.)*1.1+vG.z*.31;float a=tw(P*1.4,w3),b=tw(P*vec3(7.,1.,7.),w3),g=tw(vL*5.1,w3);Sf s;s.alb=mix(vec3(.018,.0075,.0045),vec3(.095,.036,.017),clamp(.45+1.9*(a-.5)+1.7*(b-.5),0.,1.))*(1.-.6*cc)*(1.+.45*cx);s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(P*2.,w3)*.12));s.ro=.26+.22*(g-.3);s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 纸、纱、白玉：里面有灯就透出来
  float a=tw(vL*2.3+vG.z,w3),b=tw(vL*6.1,w3);Sf s;s.alb=mix(vec3(.50,.44,.33),vec3(.70,.65,.54),a)*(1.-.5*cc)*(.45+.55*A);s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.,w3)*.05));s.ro=vB==4?.18:.42;s.ao=A;c=lit(s,vW,vS,1.7)*(vB==7?.35:1.);
  if(vB==4){c+=vec3(.10,.085,.060)*pow(1.-nv,2.)*uAmb*A;}else{float y=vB==9?1.-.55*abs(vL.y+.48)/.48:.55+.45*smoothstep(4.8,.6,vL.y);c+=mix(vec3(1.,.46,.13),vec3(1.,.66,.32),clamp(gw*.35*y,0.,1.))*gw*y*(.55+.35*nv)*(.80+.42*(a-.5)+.30*(b-.5));}}
 else if(m==5){int gi=int(vG.y+.5);if(vB!=1)gi=3;vec3 C=uGm[gi],n=N,R=reflect(-V,n),T=normalize(-V*.75-n*.66);float in2=pow(max(dot(n,V),0.),1.4);
  if(vB==1){ // 夜明珠：亮的时候从里面透出来，灭了剩一颗灰灰的珠子
   float k=gw;vec3 d=vec3(.105,.098,.090);c=mix(d,C,clamp(k,0.,1.))*(dif(vW,n)+uKeyC*max(dot(n,uKey),0.)*.20+vec3(.055)*uAmb)*(.4+.6*A)+C*k*(.55+1.25*in2);c+=env(R,.05)*(.050+.95*fr)*A+lan(vW,R,.10)*.10;}
  else{float fc=tw(vL*5.+n*.30,w3);c=C*(env(T,.10)*1.5+dif(vW,n)*1.1+uKeyC*max(dot(n,uKey),0.)*.22+vec3(.055)*uAmb)*(.35+.9*fc)*(.4+.6*A);c+=env(R,.10)*(.050+.95*fr)*A;}}
 else{ // 绿玉
  float a=tw(vL*1.7,w3),b=tw(vL*5.3,w3);Sf s;s.alb=mix(vec3(.0070,.0330,.0190),vec3(.0290,.0950,.0460),clamp(.5+1.8*(a-.5)+.9*(b-.5),0.,1.))*(1.-.5*cc)*(.5+.5*A);s.F0=vec3(.045);s.em=vec3(.004,.016,.009)*pow(1.-nv,2.)*uAmb;s.N=toW(normalize(B+trs(vL*2.1,w3)*.08));s.ro=.18+.12*b;s.ao=A;c=lit(s,vW,vS,1.7);}
 c*=mix(1.,.05,vG.w);{float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);c=mix(c,uFg.z*vec3(.0125,.0080,.0048),f);}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 金漆：一小段一小段画进一张图（两头圆的胶囊）。R 笔毛的细纹、G 离边多远（.5 是边）、B 第几笔（长度÷80）——
const INKW=1.02,INKH=1.12;
const VIK=HEAD+`in vec2 aP;in vec4 aD,aE,aF;out vec2 vP;flat out vec4 A,B;flat out float sd;void main(){A=aD;B=aE;sd=aF.x;vec2 d=aE.xy-aD.xy;float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float m=max(aD.z,aE.z)+.062;vec2 n=vec2(-d.y,d.x);vP=mix(aD.xy-d*m,aE.xy+d*m,aP.x)+n*m*(aP.y*2.-1.);gl_Position=vec4(vP/vec2(${INKW},${INKH}),0.,1.);}`;
const FIK=HEAD+`in vec2 vP;flat in vec4 A,B;flat in float sd;out vec4 o;uniform sampler2D uNz;void main(){vec2 p=vP-A.xy,b=B.xy-A.xy;float L=dot(b,b),t=L>1e-9?clamp(dot(p,b)/L,0.,1.):0.,r=mix(A.z,B.z,t),d=length(p-b*t),e=r-d,s=L>1e-9?(b.x*p.y-b.y*p.x)/sqrt(L)/max(r,1e-4):p.x/max(r,1e-4),l=mix(A.w,B.w,t);
 float k=texture(uNz,vec2(s*.21+sd,l*.055)).x*.55+texture(uNz,vec2(s*.55+sd*1.7,l*.10)).y*.45;o=vec4(e>0.?clamp((k-.22)*1.6,.02,1.)*sqrt(max(1.-d*d/(r*r),0.)):0.,clamp(.5+e/.12,0.,1.),e>-.010?l/80.:0.,1.);}`;
// 天书：金漆挂不住，往下流
const FDR=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS,uNz;uniform vec2 uP;uniform float uK;void main(){vec4 a=texture(uS,u);float n=texture(uNz,vec2(u.x*1.9,.31)).w*.6+texture(uNz,vec2(u.x*6.3,.77)).x*.4,v=smoothstep(.40,.66,n),w=(texture(uNz,vec2(u.x*2.3,u.y*.9)).x-.5)*.35;
 vec4 b=texture(uS,u+vec2(w*v,1.15*v)*uP);float g=max(a.g-.00035*uK*(1.-.7*v),b.g-.00125*uK-(1.-v)*.02);o=vec4(max(a.r*.985,b.r*.992),g,max(a.b,b.b),1.);}`;
// —— 会跳舞的变形：y 从下面 0 到上面 1。uDc [脚的 x y, 多大, 离板多远]，uDa [压扁, 歪, 扭多大, 扭到哪里]，uDb [左右跳, 上下跳, 整个转, 往前弯] ——
const DNC=`uniform vec4 uDc,uDa,uDb;vec3 dnc(vec3 p){if(uDc.w<=0.)return p;vec2 q=(p.xy-uDc.xy)/uDc.z;float y=clamp(q.y,-.2,1.3);q=vec2(q.x*(1.+uDa.x*.55),q.y*(1.-uDa.x*.60));q.x+=uDa.y*y*(.45+.55*y)+uDa.z*sin(y*4.4-uDa.w)*(.25+.75*y)+uDa.z*.35*sin(q.x*7.+uDa.w*.7)*y;q.y+=uDa.z*.40*sin(q.x*6.5+uDa.w)*(.2+.8*y);
 float c=cos(uDb.z),s=sin(uDb.z);q-=vec2(0.,.42);q=mat2(c,s,-s,c)*q;q+=vec2(0.,.42);return vec3(uDc.xy+(q+uDb.xy)*uDc.z,p.z+uDc.w+uDb.w*(y*y)*uDc.z*.5+.05*uDa.z*sin(q.x*5.+uDa.w*1.3));}
`;
// —— 板子和金器：uF 金水跑到哪里（长度）、uCt 珐琅灌到第几秒、uFl 底色铺到多大、uMd 0 整块 1 只有跳出来的画 2 只有底 3 画的厚边 ——
const VBD=HEAD+DNC+`in vec2 aP;in vec4 aD;uniform mat4 uVP,uSM,uBM;uniform sampler2D uInk,uRg2;uniform float uF,uCt,uMd;out vec2 vP,vU;out vec3 vW,vS,vQ;out float vZ;
void main(){vec2 p=(aP*2.-1.)*vec2(${INKW},${INKH});vP=p;vU=aP;vec4 t=textureLod(uInk,aP,2.);float s=(t.g-.5)*.12,a=smoothstep(0.,.9,uF-t.b*80.)*step(.0001,t.b),k=clamp(s/.024+.15,0.,1.),z=a*sqrt(k*(2.-k))*.055;
 if(uCt>0.){vec4 r=texelFetch(uRg2,ivec2(aP*vec2(textureSize(uRg2,0))),0);z=max(z,step(.002,r.r)*smoothstep(0.,.16,uCt-r.g*2.)*.020);}
 float ly=uMd>2.5?-aD.x*.016-.004:z;vec3 q=dnc(vec3(p,0.)),w=dnc(vec3(p,ly));vQ=(uBM*vec4(q,1.)).xyz;vW=(uBM*vec4(w,1.)).xyz;vZ=ly;vec4 e=uSM*vec4(vW,1.);vS=e.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FBD=HEAD+ENV+SHD+GLD+`in vec2 vP,vU;in vec3 vW,vS,vQ;in float vZ;out vec4 o;uniform sampler2D uInk,uRg2,uCl;uniform vec4 uDc,uTm,uMr;uniform vec3 uEn[8],uBc;uniform float uF,uCt,uFl,uMd,uSn,uWt,uLe,uGn;   // uTm [这张图几格宽 高]；uBc 底色从哪里铺开；uSn 一道光；uWt 金漆多湿；uLe 总长；uGn 底色多亮
float hI(vec4 t){float k=clamp((t.g-.5)*.12/.017,0.,1.);return sqrt(k*(2.-k))*.0125+t.r*.0125;}
float hW(vec4 t){float s=(t.g-.5)*.12,k=clamp(s/.021,0.,1.);return sqrt(k*(2.-k))*.040+t.r*.0011;}
// 两盏灯照出来的一条亮线
vec3 hot(vec3 n,vec3 V){return vec3(1.,.90,.66)*uKeyC*(.95*pow(max(dot(n,normalize(V+uKey)),0.),110.)+.45*pow(max(dot(n,normalize(V+vec3(.62,.42,.66))),0.),70.));}
vec4 K(vec2 d){return texture(uInk,vU+d);}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec4 t=K(vec2(0.));float s=(t.g-.5)*.12,fw=max(fwidth(s),.0008),cov=smoothstep(-fw,fw,s),b=t.b*80.,hd=t.b>.0001?uF-b:-9.,a=smoothstep(0.,.55,hd);ivec2 ri=ivec2(vU*uTm.xy);vec4 rg=texelFetch(uRg2,ri,0);int id=int(rg.r*255.+.5);
 float ct=uCt-rg.g*2.,cf=id>0&&uCt>0.?smoothstep(.0,.05,ct*4.2-rg.b*.85):0.;
 if(uMd>.5&&uMd<1.5&&cov<.5&&id<1)discard;if(uMd>2.5){if(cov<.5&&id<1)discard;vec3 V=normalize(uCam-vW);vec3 N=normalize(vec3((t.g>.5?0.:1.)*.2,-.35,.6));gK=vec3(.030,.0085,.0016);o=vec4(keep(gold(N,V,vW,vS,vec3(.80,.44,.115),.30,.75,1.6)*.75+vec3(.050,.022,.005))*uDim,1.);return;}
 vec3 V=normalize(uCam-vW),d1=dFdx(vQ),d2=dFdy(vQ);vec2 u1=dFdx(vP),u2=dFdy(vP);vec3 T=normalize(d1*u2.y-d2*u1.y),Bt=normalize(d2*u1.x-d1*u2.x);if(u1.x*u2.y-u2.x*u1.y<0.){T=-T;Bt=-Bt;}vec3 N=normalize(cross(T,Bt));
 // 高低：四边各看一眼
 vec2 e=vec2(1./960.,1./1056.);vec2 pe=e*vec2(${(INKW*2).toFixed(3)},${(INKH*2).toFixed(3)});vec4 x0=K(vec2(-e.x,0.)),x1=K(vec2(e.x,0.)),y0=K(vec2(0.,-e.y)),y1=K(vec2(0.,e.y));
 vec2 gi=vec2(hI(x1)-hI(x0),hI(y1)-hI(y0))/(2.*pe),gw=vec2(hW(x1)-hW(x0),hW(y1)-hW(y0))/(2.*pe),gs=vec2(x1.g-x0.g,y1.g-y0.g)*.12/(2.*pe);
 vec3 c;vec3 n3=texture(uNz,vP*.55).xyz-.5;float n1=texture(uNz,vP*.42).w,n2=texture(uNz,vP*2.3+.3).w;
 // 黑漆
 {Sf q;float sh=smoothstep(-.030,.0,(texture(uInk,vU+vec2(-.007,.009)).g-.5)*.12);q.alb=vec3(.0068,.0054,.0048)*(.7+.6*n1);q.F0=vec3(.046);q.em=vec3(0.);q.N=normalize(N+T*n3.x*.020+Bt*n3.y*.020);q.ro=.13+.10*n1;q.ao=1.-.6*sh*(1.-cov);gD=0.;c=lit(q,vW,vS,1.7)*.80;gD=1.;}
 // 底色：深蓝珐琅，金丝云纹
 float fl=0.;if(uFl>.001){float r=length((vP-uBc.xy)*vec2(1.,.95))+.10*(n1-.5)*2.;fl=smoothstep(uFl,uFl-.05,r)*(id>0?0.:1.);if(fl>.002){vec4 k=texture(uCl,vP*1.62+vec2(.13,.27));float nr=1.-smoothstep(-.0585,-.050,s),w=smoothstep(.40,.56,k.b)*nr;vec2 gc=(k.rg-.5)*2.;
   vec3 Ng=normalize(N-T*gc.x*.75*nr-Bt*gc.y*.75*nr),gc3=gold(Ng,V,vW,vS,vec3(1.,.612,.176),.20+.10*n2,1.,1.6)+vec3(1.,.55,.15)*(.045+.10*max(dot(Ng,uKey),0.))*uAmb;
   Sf q;float mt=exp(min(s,0.)/.013);q.alb=mix(vec3(.0040,.0135,.0600),vec3(.0070,.0290,.1150),clamp(.5+1.6*(n1-.5)+.9*(n2-.5),0.,1.))*uGn*(1.-.45*smoothstep(.05,.40,k.a)*nr);q.F0=vec3(.045);q.em=q.alb*.10*uAmb;q.N=normalize(N+T*n3.x*.03+Bt*n3.y*.03-vec3(0.)+(T*gs.x+Bt*gs.y)*-.35*mt);q.ro=.10;q.ao=1.-.35*mt;gD=0.;vec3 g=lit(q,vW,vS,1.7);gD=1.;g=mix(g,gc3,w);g+=vec3(.35,.60,1.)*.9*smoothstep(.10,.0,abs(r-uFl+.03))*smoothstep(3.0,1.2,uFl);c=mix(c,g,fl);}}
 // 围起来的格子：透明的彩色玻璃釉，底下是压了花的金箔
 if(cf>.002||id>0&&uMd>1.5){if(uMd>1.5&&uMd<2.5){c=c*.45;}
  else{vec3 C=uEn[(id-1)%8];float mt=exp(min(s,0.)/.012);vec2 b1=vec2(textureLod(uInk,vU+vec2(.016,0.),3.6).g-textureLod(uInk,vU-vec2(.016,0.),3.6).g,textureLod(uInk,vU+vec2(0.,.0146),3.6).g-textureLod(uInk,vU-vec2(0.,.0146),3.6).g);float ed=smoothstep(.02,.42,textureLod(uInk,vU,3.2).g);
   vec3 nn=normalize(N+T*n3.x*.022+Bt*n3.y*.022+(T*b1.x+Bt*b1.y)*.62-(T*gs.x+Bt*gs.y)*.30*mt);float wv=sin(rg.b*34.-ct*22.)*exp(-ct*5.)*step(0.,ct);nn=normalize(nn+(T*vP.x+Bt*vP.y)*wv*.12);float bb=smoothstep(.70,.80,texture(uNz,vP*5.3+.7).w);
   Sf q;q.alb=C*(.86+.30*(n1-.5)+.14*(n2-.5))*mix(1.12,.62,ed)*(1.-.22*bb);q.F0=vec3(.050);q.em=vec3(0.);q.N=nn;q.ro=.055;q.ao=1.-.40*mt;gD=0.;vec3 g=lit(q,vW,vS,1.7);gD=1.;
   vec3 fn=normalize(nn+T*(texture(uNz,vP*3.1).x-.5)*.30+Bt*(texture(uNz,vP*3.1+.4).y-.5)*.30);g+=C*sqrt(C)*(env(reflect(-V,fn),.20)*1.7+uKeyC*pow(max(dot(fn,normalize(V+uKey)),0.),20.)*.75+dif(vW,fn)*.8)*(1.-.35*mt);
   g+=hot(nn,V)*.85+env(reflect(-V,nn),.03)*.045;g*=1.+1.6*exp(-ct*7.)*step(0.,ct);c=mix(c,g,cf);}}
 // 金漆 → 金丝
 if(cov>.002){vec2 gg=mix(gi,gw,a);vec3 Nk=normalize(N-T*gg.x-Bt*gg.y);{float k=dot(Nk,V);if(k<.05)Nk=normalize(Nk+V*(.05-k));}
  vec3 g=vec3(0.);float nl=max(dot(Nk,uKey),0.);gK=vec3(.040,.0120,.0020);
  if(a<.999){float r=.24+.20*(1.-t.r)-.08*uWt;vec3 k=gold(Nk,V,vW,vS,vec3(1.,.600,.165),r,1.,1.6)*.85;k+=vec3(1.,.560,.130)*(.115+.30*nl)*(.72+.50*t.r)*uAmb;g=k;}
  if(a>.001){vec3 k=gold(Nk,V,vW,vS,mix(vec3(1.,.612,.176),vec3(1.,.70,.30),.4*t.r),.15+.06*n2,mix(.72,1.,smoothstep(.0,.012,s)),1.6)*1.12+vec3(1.,.55,.14)*(.050+.13*nl)*uAmb;float ht=exp(-max(hd,0.)*1.35)*step(-.2,hd);k+=hot(Nk,V)*1.15*smoothstep(0.,.006,s);k+=vec3(3.4,1.05,.16)*ht*(.55+.45*smoothstep(0.,.02,s));g=mix(g,k,a);}
  if(uMd>1.5&&uMd<2.5){g=c;if(id<1){float w=1.-smoothstep(.006,.010,s);g=mix(c*.45,gold(N,V,vW,vS,vec3(1.,.612,.176),.22,1.,1.6)+vec3(1.,.55,.14)*.10*uAmb,w);}else g=c*.45;}c=mix(c,g,cov);}
 // 金水前面的光照到旁边的漆
 if(t.b>.0001&&uF<uLe){c+=vec3(1.,.34,.05)*.35*exp(-abs(hd)*3.)*(1.-cov);}
 if(uSn>-5.){float x=(vP.x*.8+vP.y*.5-uSn)/.13,k=exp(-x*x);c+=vec3(1.,.86,.60)*k*(.05+.62*cov*a+.16*cf+.07*fl);}
 // 跳出来以后，底下留一片软软的影子
 if(uMd>1.5&&uDc.w>.0){vec2 q=vU+vec2(-.018,.026)*min(uDc.w*4.,1.6);float m=smoothstep(.10,.9,textureLod(uInk,q,5.).g*1.5);c*=1.-.62*m*(1.-smoothstep(.2,1.4,uDc.w));}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 眼睛：一颗圆圆的玉珠嵌在金圈里。aD [x, y, 半径, 睁多开]，uLk 看哪里 ——
const VEY=HEAD+DNC+`in vec2 aP;in vec4 aD;uniform mat4 uVP,uSM,uBM;out vec3 vL,vW,vS;flat out vec4 vE;void main(){float a=aP.x*6.283185,r=sin(aP.y*1.5708),z=cos(aP.y*1.5708);vL=vec3(cos(a)*r,sin(a)*r,z);vec3 c=dnc(vec3(aD.xy,.05)),p=c+vec3(vL.xy*aD.z,vL.z*aD.z*.72);vE=aD;vW=(uBM*vec4(p,1.)).xyz;vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FEY=HEAD+ENV+SHD+GLD+`in vec3 vL,vW,vS;flat in vec4 vE;out vec4 o;uniform vec4 uLk;void main(){vec3 V=normalize(uCam-vW),L=normalize(vL),N=normalize(vec3(L.xy,L.z*1.38));float r=length(L.xy),op=vE.w;vec3 c;gK=vec3(.040,.012,.002);
 if(r>.84||L.y>op*1.75-.86){vec3 n=N;if(r>.84){float k=(r-.92)/.08;n=normalize(vec3(L.xy*k*1.2,1.));}c=gold(n,V,vW,vS,vec3(1.,.612,.176),.16,1.,1.6)*1.1+vec3(1.,.55,.14)*(.06+.12*max(dot(n,uKey),0.));if(r<=.84)c*=.80+.2*smoothstep(0.,.06,L.y-op*1.75+.86);}
 else{vec2 q=L.xy-uLk.xy;float p=length(q),ir=smoothstep(.50,.47,p),pu=smoothstep(.36,.33,p);Sf s;s.alb=mix(vec3(.80,.76,.66),mix(vec3(.62,.30,.05),vec3(.16,.050,.008),smoothstep(.30,.50,p)),ir);s.alb=mix(s.alb,vec3(.004,.003,.003),pu)*(1.-.55*smoothstep(.62,.86,r));s.F0=vec3(.045);s.em=s.alb*.16*uAmb;s.N=N;s.ro=.07;s.ao=1.;c=lit(s,vW,vS,1.6);float h=smoothstep(.17,.13,length(q-vec2(-.15,.17)))+.6*smoothstep(.08,.05,length(q-vec2(.13,-.13)));c=mix(c,vec3(1.35,1.28,1.12),h*ir);}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 地板：磨得很亮的黑金砖，照得出画架和宫灯 ——
const VFL=HEAD+`in vec2 aP;uniform mat4 uVP,uSM;uniform vec4 uWr;out vec3 vW,vS;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),uWr.y,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FFL=HEAD+ENV+SHD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uFg;uniform vec2 uRs;void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz/1.15,f=fract(p+.5)-.5,i=floor(p+.5);float sm=smoothstep(.482,.496,max(abs(f.x),abs(f.y))),n1=texture(uNz,vW.xz*.23+i*.37).w,n2=texture(uNz,vW.xz*.9+i*.71).w;vec2 h=(vec2(texture(uNz,i*.137+.1).x,texture(uNz,i*.173+.4).y)-.5)*.010+(texture(uNz,vW.xz*.5).xy-.5)*.012;
 vec2 uv=gl_FragCoord.xy/uRs+h*vec2(1.,2.)*min(1.,5./D);float fr=.05+.95*pow(1.-max(V.y,0.),5.);vec3 r=vec3(0.);float W=0.;for(int k=0;k<5;k++){float z=float(k)/4.-.5,w=1.-abs(z);r+=textureLod(uRf,clamp(uv+vec2(0.,z*.030),vec2(.003),vec2(.997)),1.2+1.6*n2).rgb*w;W+=w;}r/=W;
 float sh=shadow(vS,.003,2.2);vec3 al=mix(vec3(.0075,.0060,.0050),vec3(.0170,.0130,.0100),clamp(.5+1.7*(n1-.5)+(n2-.5),0.,1.))*(1.-.75*sm);vec3 c=al*(vec3(.75,.62,.48)*uAmb*.25+dif(vW,vec3(0.,1.,0.))*2.2+uKeyC*max(uKey.y,0.)*sh*.55);c+=r*(fr*1.0+.16)*(1.-.8*sm)*(.70+.5*n2);
 float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,uFg.z*vec3(.0125,.0080,.0048),fg);o=vec4(c*uDim,1.);}`;
// —— 后面：很暗的墙，往上越来越黑 ——
const FSK=HEAD+`in vec2 u;out vec4 o;uniform vec3 uF,uR,uU;uniform vec4 uPj;uniform float uT,uFl2,uK;uniform sampler2D uNz;void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl2>.5)d.y=-d.y;float az=atan(d.x,-d.z),n=texture(uNz,vec2(az*.35+.2,d.y*.6)).w;vec3 c=mix(vec3(.0140,.0088,.0052),vec3(.0030,.0022,.0018),smoothstep(-.10,.55,d.y))*(.75+.5*n);o=vec4(c*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform float uK;void main(){o=vec4(textureLod(uS,u,0.).rgb*uK,0.);}`;
// —— 光线：aD aE：两头 [x y z 半宽]，aF 颜色和多亮，aG：[多利, 尾巴淡掉多少, 1 有灰尘, 0] ——
const VLN=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform vec3 uCam;out vec2 u;flat out vec4 c,k;void main(){u=aP;c=aF;k=aG;vec3 p=mix(aD.xyz,aE.xyz,aP.y),d=normalize(aE.xyz-aD.xyz+1e-5),s=normalize(cross(d,uCam-p)+1e-6);gl_Position=uVP*vec4(p+s*(aP.x*2.-1.)*mix(aD.w,aE.w,aP.y),1.);}`;
const FLN=HEAD+`in vec2 u;flat in vec4 c,k;out vec4 o;uniform sampler2D uNz;uniform float uT;void main(){float x=u.x*2.-1.,a=(exp(-x*x*k.x)-exp(-k.x))/(1.-exp(-k.x))*mix(1.,1.-u.y,k.y);if(k.z>.5){float n=texture(uNz,vec2(x*.31+.2,u.y*.7-uT*.05)).w*.6+texture(uNz,vec2(x*.83,u.y*1.9-uT*.11)).w*.4;a*=.45+1.2*smoothstep(.35,.70,n);}o=vec4(c.rgb*c.a*a,0.);}`;
// 云纹：一朵朵如意云，四边接得起来
function cloudCv(){const Z=512,[c,k]=cv2(Z,Z);k.lineWidth=9;const spi=(x,y,r,a,d,n)=>{k.beginPath();for(let i=0;i<=40;i++){const t=i/40,q=a+d*t*n*TAU,w=r*(1-t*.86);const X=x+Math.cos(q)*w,Y=y+Math.sin(q)*w;i?k.lineTo(X,Y):k.moveTo(X,Y)}k.stroke()};
 const cloud=(x,y,s,m)=>{for(const ox of[-Z,0,Z])for(const oy of[-Z,0,Z]){k.save();k.translate(x+ox,y+oy);k.scale(s*m,s);spi(-34,4,30,PI*.5,-1,1.35);spi(34,4,30,PI*.5,1,1.35);spi(0,-30,28,PI*.5,1,1.25);k.beginPath();k.moveTo(-34,34);k.quadraticCurveTo(0,20,34,34);k.stroke();k.beginPath();k.moveTo(40,34);k.bezierCurveTo(78,40,88,8,118,20);k.bezierCurveTo(132,26,126,42,114,38);k.stroke();k.restore()}};
 cloud(120,128,1,1);cloud(376,128,1,-1);cloud(248,300,1,1);cloud(504,300,1,-1);cloud(120,452,.92,1);cloud(376,452,.92,-1);return c}
// ===== 金漆：手指画的线、存档、围起来的格子、自己会画的几张画 =====
// 坐标：板子中间画画的地方 x −1 到 1、y −1.1 到 1.1（跟画面上的单位一样）
const PW=1,PH=1.1,RMIN=.017,RMAX=.043,MAXS=5200;
// 一段一段：[x0 y0 r0 l0  x1 y1 r1 l1  se 0 0 0]，l 是从第一笔开始总共画了多长
class Ink{
 constructor(){this.S=[];this.len=0;this.seg=[];this.cur=null;this.ver=0}
 clear(){this.S=[];this.len=0;this.seg=[];this.cur=null;this.ver++}
 // 手指碰到、滑动、放开。t 是毫秒
 down(x,y,t){this.cur={p:[[x,y,.026]],raw:[[x,y,t]],se:Math.random(),x,y,r:.026,v:0};this.S.push(this.cur);this.push(x,y,.026,x,y,.026,0)}
 push(x0,y0,r0,x1,y1,r1,d){if(this.seg.length>=MAXS)return;this.seg.push([x0,y0,r0,this.len,x1,y1,r1,this.len+d,this.cur.se]);this.len+=d}
 move(x,y,t){const c=this.cur;if(!c)return 0;const a=c.raw[c.raw.length-1],dx=x-a[0],dy=y-a[1],d=Math.hypot(dx,dy);if(d<.006)return 0;const dt=Math.max(4,t-a[2]),v=d/dt*1000;c.v=mix(c.v,v,.35);c.raw.push([x,y,t]);
  const want=mix(RMAX,RMIN,clamp(c.v/5.2)**.6),r=c.r+clamp(want-c.r,-d*.10,d*.10),q=c.raw,n=q.length;c.r=r;
  // 中点做控制点，线才圆滑
  const m0=c.m||[a[0],a[1],c.p[0][2]],m1=[(a[0]+x)/2,(a[1]+y)/2,r],k=Math.max(1,Math.ceil(Math.hypot(m1[0]-m0[0],m1[1]-m0[1])/.013));let px=m0[0],py=m0[1],pr=m0[2];
  for(let i=1;i<=k;i++){const u=i/k,w=1-u,X=w*w*m0[0]+2*w*u*a[0]+u*u*m1[0],Y=w*w*m0[1]+2*w*u*a[1]+u*u*m1[1],rr=mix(m0[2],r,u);this.push(px,py,pr,X,Y,rr,Math.hypot(X-px,Y-py));c.p.push([X,Y,rr]);px=X;py=Y;pr=rr}c.m=m1;return Math.min(1,v/6)}
 // 收笔：顺着刚才的方向带出一点尖
 up(){const c=this.cur;if(!c)return;if(c.m){const l=c.raw[c.raw.length-1],p=c.m,k=4;let px=p[0],py=p[1],pr=p[2];for(let i=1;i<=k;i++){const u=i/k,X=mix(p[0],l[0],u),Y=mix(p[1],l[1],u),r=Math.max(.006,p[2]*(1-.62*u*clamp(c.v/2.2)));this.push(px,py,pr,X,Y,r,Math.hypot(X-px,Y-py));c.p.push([X,Y,r]);px=X;py=Y;pr=r}}this.cur=null}
 // 退一笔：全部重新来过
 undo(){if(this.cur)this.up();this.S.pop();const L=this.S;this.S=[];this.len=0;this.seg=[];this.ver++;for(const s of L)this.add(s.p,s.se)}
 // 直接放一笔（存档、示范、补缺口）
 add(p,se=Math.random()){this.cur={p,raw:[],se};this.S.push(this.cur);if(p.length<2)this.push(p[0][0],p[0][1],p[0][2],p[0][0],p[0][1],p[0][2],0);else for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i];this.push(a[0],a[1],a[2],b[0],b[1],b[2],Math.hypot(b[0]-a[0],b[1]-a[1]))}this.cur=null}
 box(){const b=[9,9,-9,-9];for(const s of this.S)for(const p of s.p){b[0]=Math.min(b[0],p[0]-p[2]);b[1]=Math.min(b[1],p[1]-p[2]);b[2]=Math.max(b[2],p[0]+p[2]);b[3]=Math.max(b[3],p[1]+p[2])}return b[0]>b[2]?[-.3,-.3,.3,.3]:b}
 // 存档：每一点五个字（x 两个、y 两个、粗细一个），一笔一段用 ! 隔开
 enc(){const C=n=>String.fromCharCode(n<57?n+35:n+36),e2=v=>{v=clamp(Math.round(v),0,8099);return C(Math.floor(v/90))+C(v%90)};let N=0;return this.S.slice(0,400).map(s=>{const p=s.p,o=[];let l=null;p.forEach((q,i)=>{if(!l||i===p.length-1||Math.hypot(q[0]-l[0],q[1]-l[1])>.018){o.push(q);l=q}});N+=o.length;if(N>3000)return'';return o.map(q=>e2((q[0]+1.05)/2.1*8099)+e2((q[1]+1.15)/2.3*8099)+C(clamp(Math.round(q[2]*1800),0,89))).join('')}).filter(s=>s).join('!')}
 dec(t){this.clear();const D=c=>{const n=c.charCodeAt(0);return n<92?n-35:n-36};for(const s of t.split('!')){const p=[];for(let i=0;i+4<s.length;i+=5)p.push([(D(s[i])*90+D(s[i+1]))/8099*2.1-1.05,(D(s[i+2])*90+D(s[i+3]))/8099*2.3-1.15,Math.max(.006,D(s[i+4])/1800)]);if(p.length)this.add(p,(p[0][0]*7.3+p[0][1]*3.1+9)%1)}return this}}
const okInk=t=>typeof t==='string'&&t.length<20000&&t.split('!').every(s=>s.length%5===0&&/^[\x23-\x7d]*$/.test(s)&&!s.includes('\\'));
// —— 金匠补缺口：线的头尾离别的线很近，就补一小段细金丝，格子才围得起来 ——
function closeGaps(k){const L=k.S.filter(s=>s.p.length>1),E=[],G=.17;const len=s=>{let d=0;for(let i=1;i<s.p.length;i++)d+=Math.hypot(s.p[i][0]-s.p[i-1][0],s.p[i][1]-s.p[i-1][1]);return d};
 // 一笔画的圈，头尾没碰到，先接起来
 const O=new Set();for(const s of L){const l=len(s),a=s.p[0],b=s.p[s.p.length-1],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(l>.22&&d<Math.min(.26,l*.24)){O.add(s);if(d>.012)E.push([[a[0],a[1],.015],[(a[0]+b[0])/2,(a[1]+b[1])/2,.013],[b[0],b[1],.015]])}}
 for(const s of L){const l=len(s);if(l<.25||O.has(s))continue;for(const e of[0,1]){const a=e?s.p[s.p.length-1]:s.p[0];let b=null,m=G,on=false;for(const q of L){let w=0;const P=q.p;for(let i=0;i<P.length;i++){if(q===s){const j=e?P.length-1-i:i;if(i)w+=Math.hypot(P[e?j+1:j][0]-P[e?j:j-1][0],P[e?j+1:j][1]-P[e?j:j-1][1]);if(w<.42)continue;const d=Math.hypot(P[j][0]-a[0],P[j][1]-a[1]);if(d<m){m=d;b=P[j]}}else{const d=Math.hypot(P[i][0]-a[0],P[i][1]-a[1]);if(d<m){m=d;b=P[i]}}if(m<a[2]*1.2)on=true}}
   if(b&&!on&&m>.01)E.push([[a[0],a[1],.015],[(a[0]+b[0])/2,(a[1]+b[1])/2,.013],[b[0],b[1],.015]])}}
 for(const p of E.slice(0,40)){k.add(p,.5);k.S[k.S.length-1].fx=1}return E.length}
// —— 找出围起来的格子。回来 {w,h,d 一张图：[第几格, 几秒开始, 离中心多远, 255], n 几格, L 每一格 [面积, 中心 x y]} ——
const GW=240,GH=264;
function cells(k){const w=GW,h=GH,A=new Uint8Array(w*h),sx=w/(INKW*2),sy=h/(INKH*2),X=x=>(x+INKW)*sx,Y=y=>(y+INKH)*sy;
 for(const[x0,y0,r0,,x1,y1,r1]of k.seg){const a=X(x0),b=Y(y0),c=X(x1),d=Y(y1),R=Math.max(1.15,Math.max(r0,r1)*sx-.6),dx=c-a,dy=d-b,L=dx*dx+dy*dy;for(let j=Math.max(0,Math.floor(Math.min(b,d)-R));j<=Math.min(h-1,Math.ceil(Math.max(b,d)+R));j++)for(let i=Math.max(0,Math.floor(Math.min(a,c)-R));i<=Math.min(w-1,Math.ceil(Math.max(a,c)+R));i++){const t=L>1e-6?clamp(((i+.5-a)*dx+(j+.5-b)*dy)/L):0;if(Math.hypot(i+.5-a-dx*t,j+.5-b-dy*t)<=R)A[j*w+i]=1}}
 const I=new Int16Array(w*h).fill(-1),q=new Int32Array(w*h),C=[];let id=0;
 const flood=(s,v)=>{let a=0,b=0,n=0,cx=0,cy=0,ed=false;q[b++]=s;I[s]=v;while(a<b){const p=q[a++],x=p%w,y=(p-x)/w;n++;cx+=x;cy+=y;if(!x||!y||x===w-1||y===h-1)ed=true;for(const z of[x?p-1:-1,x<w-1?p+1:-1,y?p-w:-1,y<h-1?p+w:-1])if(z>=0&&!A[z]&&I[z]<0){I[z]=v;q[b++]=z}}return{n,cx:cx/n,cy:cy/n,ed,v}};
 for(let p=0;p<w*h;p++)if(!A[p]&&I[p]<0){const r=flood(p,id++);C.push(r)}
 let ok=C.filter(c=>!c.ed&&c.n>=46).sort((a,b)=>b.n-a.n).slice(0,24);const by=new Map(ok.map(c=>[c.v,c]));
 // 长进金丝里面，边才藏得住
 {let F=[];for(let p=0;p<w*h;p++)if(by.has(I[p]))F.push(p);for(let s=0;s<7&&F.length;s++){const N=[];for(const p of F){const x=p%w,y=(p-x)/w;for(const z of[x?p-1:-1,x<w-1?p+1:-1,y?p-w:-1,y<h-1?p+w:-1])if(z>=0&&A[z]&&I[z]<0){I[z]=I[p];N.push(z)}}F=N}}
 // 隔壁不同色：大的先选；颜色 0 宝蓝 1 孔雀绿 2 翠绿 3 象牙白 4 紫 5 琥珀 6 粉 7 天青
 const nb=new Map(ok.map(c=>[c.v,new Set()]));for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const a=I[y*w+x];if(!by.has(a))continue;for(const z of[1,w]){let b=I[y*w+x+z];if(b!==a&&by.has(b)){nb.get(a).add(b);nb.get(b).add(a)}}}
 const PR=[1,5,3,6,2,4,7,0],use=Array(8).fill(0);ok.forEach((c,i)=>{const no=new Set([...nb.get(c.v)].map(v=>by.get(v).c).filter(v=>v!==undefined));let b=PR[i%8],m=1e9;PR.forEach((p,j)=>{const s=use[p]*10+j+(no.has(p)?1000:0);if(s<m){m=s;b=p}});c.c=b;use[b]++});
 // 从下面往上一格一格灌
 ok.sort((a,b)=>a.cy-b.cy);const N=ok.length,gap=N>1?Math.min(.13,.70/(N-1)):0,D=new Uint8Array(w*h*4);ok.forEach((c,i)=>{c.t=i*gap;c.r=1});
 for(let p=0;p<w*h;p++){const c=by.get(I[p]);if(c){const x=p%w;c.r=Math.max(c.r,Math.hypot(x-c.cx,(p-x)/w-c.cy))}}
 for(let p=0;p<w*h;p++){const c=by.get(I[p]);if(!c)continue;const x=p%w,y=(p-x)/w;D[p*4]=c.c+1;D[p*4+1]=Math.round(c.t/2*255);D[p*4+2]=Math.round(clamp(Math.hypot(x-c.cx,y-c.cy)/c.r)*255);D[p*4+3]=255}
 return{w,h,d:D,n:N,L:ok.map(c=>({v:c.v,n:c.n,x:(c.cx+.5)/sx-INKW,y:(c.cy+.5)/sy-INKH,t:c.t,c:c.c})),I,sx,sy}}
// 眼睛点在哪里：自己画了眼睛（一点，或者一个小圈）就点在那里；没画，就找最宽又最高的地方；一个格子都没有，点在画的上半部
function eyesAt(k,R){const b=k.box(),W=b[2]-b[0],H=Math.max(.1,b[3]-b[1]),w=R.w,h=R.h,ids=new Set(R.L.map(c=>c.v)),at=(x,y)=>{const i=Math.floor((x+INKW)*R.sx),j=Math.floor((y+INKH)*R.sy);if(i<0||j<0||i>=w||j>=h)return-1;const v=R.I[j*w+i];return ids.has(v)?v:-1};
 // 每一格里面，离边最远有多远
 const D=new Float32Array(w*h),I=R.I;for(let p=0;p<w*h;p++)D[p]=ids.has(I[p])?1e3:0;
 const f=(p,q,d)=>{const v=I[q]===I[p]?D[q]+d:d*.5;if(v<D[p])D[p]=v};
 for(let y=1;y<h;y++)for(let x=1;x<w-1;x++){const p=y*w+x;if(D[p]){f(p,p-1,1);f(p,p-w,1);f(p,p-w-1,1.41);f(p,p-w+1,1.41)}}for(let y=h-2;y>=0;y--)for(let x=w-2;x>0;x--){const p=y*w+x;if(D[p]){f(p,p+1,1);f(p,p+w,1);f(p,p+w+1,1.41);f(p,p+w-1,1.41)}}
 // 自己画的眼睛：小小的一笔，圆圆的，四周都在同一格里面
 const C=[];for(const s of k.S){if(s.fx)continue;let x0=9,y0=9,x1=-9,y1=-9;for(const q of s.p){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1])}const a=x1-x0,c=y1-y0,m=Math.max(a,c);if(m>.26||m>.09&&Math.min(a,c)<m*.5)continue;const x=(x0+x1)/2,y=(y0+y1)/2,g=m/2+.055,N={};for(let i=0;i<12;i++){const v=at(x+Math.cos(i*TAU/12)*g,y+Math.sin(i*TAU/12)*g);if(v>=0)N[v]=(N[v]||0)+1}for(const v in N)if(N[v]>=8)C.push({x,y,r:clamp(m*.5+.045,.055,.13),v:+v})}
 let P=null;for(let i=0;i<C.length;i++)for(let j=0;j<C.length;j++){const p=C[i],q=C[j],dx=q.x-p.x,dy=Math.abs(q.y-p.y);if(i===j||p.v!==q.v||dx<.09||dx>1.05||dy>dx*.45||Math.max(p.r,q.r)>Math.min(p.r,q.r)*1.9)continue;const v=(p.y+q.y)/2-dx*.15;if(!P||v>P.v)P={v,p,q}}
 if(P){const r=Math.min(Math.max(P.p.r,P.q.r),(P.q.x-P.p.x)*.47);return{L:[P.p.x,P.p.y,r],R:[P.q.x,P.q.y,r]}}
 if(C.length===1||C.length>1&&C.length<4){const c=C.sort((p,q)=>q.y-p.y)[0],r=Math.max(.075,c.r*.92),g=r*2.10,l=at(c.x-g,c.y)===c.v,q=at(c.x+g,c.y)===c.v,s=q&&(!l||c.x<(b[0]+b[2])/2)?1:-1;return s>0?{L:[c.x,c.y,r],R:[c.x+g,c.y+r*.12,r]}:{L:[c.x-g,c.y+r*.12,r],R:[c.x,c.y,r]}}
 let v=0,bx=0,by=0,bd=0;for(let p=0;p<w*h;p++){if(D[p]<R.sx*.055)continue;const x=p%w,j=(p-x)/w,y=(j+.5)/R.sy-INKH,z=Math.min(D[p],R.sx*.26)*(1+.75*clamp((y-b[1])/H));if(z>v){v=z;bx=(x+.5)/R.sx-INKW;by=y;bd=D[p]/R.sx}}
 let x,y,r;if(v){r=clamp(bd*.46,.055,.13);x=bx;y=by}else{r=clamp(Math.max(W,H)*.085,.055,.12);x=(b[0]+b[2])/2;y=b[1]+H*.70}
 const g=r*1.10;return{L:[x-g,y,r],R:[x+g,y,r]}}
// —— 示范用的画：一笔一笔，像人画的。c 圆、e 弧、l 折线、q 弯线 ——
const DO=(()=>{const w=.030,P=(f,n,r=w)=>Array.from({length:n+1},(_,i)=>{const t=i/n,[x,y]=f(t),j=.004;return[x+j*Math.sin(t*23+x*9),y+j*Math.sin(t*19+y*7),r*(.80+.35*Math.sin(t*PI))]}),
 el=(x,y,a,b,t0=0,t1=1,r)=>P(t=>{const q=(t0+(t1-t0)*t)*TAU;return[x+a*Math.cos(q),y+b*Math.sin(q)]},Math.max(10,Math.round(46*Math.abs(t1-t0)*Math.max(a,b)*2.4)),r),
 ln=(p,r)=>{let L=0;const D=[0];for(let i=1;i<p.length;i++){L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);D.push(L)}return P(t=>{const d=t*L;let i=1;while(i<D.length-1&&D[i]<d)i++;const k=(d-D[i-1])/Math.max(1e-6,D[i]-D[i-1]);return[mix(p[i-1][0],p[i][0],k),mix(p[i-1][1],p[i][1],k)]},Math.max(3,Math.round(L*30)),r)},
 qd=(a,b,c,r)=>P(t=>{const s=1-t;return[s*s*a[0]+2*s*t*b[0]+t*t*c[0],s*s*a[1]+2*s*t*b[1]+t*t*c[1]]},16,r),dt=(x,y,r)=>[[x,y,r]];
 const D={};
 // 猫
 D.cat=[el(0,.12,.52,.44,.14,1.15),ln([[-.40,.40],[-.46,.80],[-.14,.55]]),ln([[.14,.55],[.46,.80],[.40,.40]]),qd([-.10,.0],[0,-.10],[.10,.0]),ln([[0,-.02],[0,-.12]]),qd([-.17,-.13],[-.07,-.24],[0,-.12]),qd([0,-.12],[.07,-.24],[.17,-.13]),ln([[-.30,.02],[-.74,.10]]),ln([[-.30,-.07],[-.72,-.10]]),ln([[.30,.02],[.74,.10]]),ln([[.30,-.07],[.72,-.10]]),P(t=>[-.34-.10*Math.sin(t*PI)+.02*t,-.28-.62*t],16),P(t=>[.34+.10*Math.sin(t*PI)-.02*t,-.28-.62*t],16),ln([[-.32,-.90],[.32,-.90]]),el(0,-.62,.17,.20),P(t=>{const q=t*4.2;return[.42+.34*t+.10*Math.sin(q),-.80+.62*t+.05*Math.cos(q*1.6)]},22)];
 // 鱼
 D.fish=[P(t=>{const q=(t*.93+.035)*TAU;return[-.10+.56*Math.cos(q),.02+.38*Math.sin(q)*(1+.10*Math.cos(q))]},44),ln([[.44,.08],[.84,.42],[.76,.02],[.86,-.38],[.44,-.05]]),P(t=>[-.36+.10*Math.sin(t*PI),.30-.58*t],14),qd([-.22,.38],[-.02,.78],[.24,.34]),qd([-.10,-.36],[.02,-.66],[.22,-.30]),P(t=>[-.06+.09*Math.sin(t*PI),.24-.44*t],12),P(t=>[.14+.08*Math.sin(t*PI),.20-.36*t],12),el(-.84,.44,.06,.06),el(-.74,.66,.09,.09),qd([-.64,-.02],[-.56,-.10],[-.46,-.08]),dt(-.47,.13,.030)];
 // 榴莲
 D.durian=[(()=>{const p=[];const n=17;for(let i=0;i<=n;i++){const a=PI*.5+i/n*TAU*.985,b=a+TAU/n*.5;p.push([.56*Math.cos(a),-.10+.62*Math.sin(a)]);if(i<n)p.push([.74*Math.cos(b),-.10+.80*Math.sin(b)])}return ln(p)})(),ln([[-.06,.54],[-.10,.90],[.12,.92],[.07,.54]]),...[[-.26,.22],[.02,.26],[.28,.18],[-.36,-.10],[-.10,-.06],[.18,-.10],[.38,-.16],[-.24,-.38],[.06,-.40],[.28,-.42]].map(([x,y])=>ln([[x-.09,y-.06],[x,y+.10],[x+.09,y-.06]]))];
 // 龙虾
 D.lobster=[P(t=>{const q=(t*.96+.27)*TAU;return[.26*Math.cos(q),.16+.40*Math.sin(q)]},36),qd([-.20,.42],[-.50,.46],[-.52,.66]),qd([.20,.42],[.50,.46],[.52,.66]),P(t=>{const q=(t*.80-.22)*TAU;return[-.56+.17*Math.cos(q),.84+.20*Math.sin(q)]},26),P(t=>{const q=(.72-t*.80)*TAU;return[.56+.17*Math.cos(q),.84+.20*Math.sin(q)]},26),qd([-.22,-.10],[0,-.20],[.22,-.10]),P(t=>[-.20+.05*t,-.18-.52*t],10),P(t=>[.20-.05*t,-.18-.52*t],10),qd([-.18,-.36],[0,-.44],[.18,-.36]),qd([-.16,-.54],[0,-.62],[.16,-.54]),ln([[-.15,-.70],[-.38,-.94],[-.02,-.86],[0,-1.0],[.04,-.86],[.38,-.94],[.15,-.70]]),qd([-.24,.10],[-.52,.12],[-.62,-.06]),qd([-.24,-.02],[-.50,-.06],[-.56,-.24]),qd([.24,.10],[.52,.12],[.62,-.06]),qd([.24,-.02],[.50,-.06],[.56,-.24]),qd([-.08,.55],[-.12,.92],[-.26,1.02]),qd([.08,.55],[.12,.92],[.26,1.02])];
 // 小鸟（鸭子）
 D.duck=[P(t=>{const q=(t*.92+.60)*TAU;return[-.28+.27*Math.cos(q),.44+.26*Math.sin(q)]},30),ln([[-.53,.50],[-.86,.42],[-.52,.34]]),P(t=>{const s=1-t;return[s*s*s*-.16+3*s*s*t*.10+3*s*t*t*.50+t*t*t*.80,s*s*s*.22+3*s*s*t*-.02+3*s*t*t*.02+t*t*t*.30]},22),P(t=>{const q=t*PI*1.02;return[.18+.62*Math.cos(q),.30*(1-t)*(1-t)-.12*t-.50*Math.sin(q)]},36),ln([[-.44,-.14],[-.40,.24]]),P(t=>{const q=(t*.9+.05)*PI;return[.20-.32*Math.cos(q),-.06-.24*Math.sin(q)]},18),qd([-.12,-.10],[.10,.10],[.50,-.02]),P(t=>[-.90+1.8*t,-.66+.045*Math.sin(t*22)],40),P(t=>[-.64+1.3*t,-.82+.04*Math.sin(t*18+1)],30)];
 for(const n in D)D[n]=D[n].map(p=>p.map(q=>[q[0],q[1]-(n==='cat'?-.02:n==='durian'?.02:0),q[2]]));return D})();
const demoInk=n=>{const k=new Ink();DO[n].forEach((p,i)=>k.add(p,(i*.37+.21)%1));return k};
// ===== 画面 3：摆在哪里、笔怎么拿、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,0,6],tgt:[0,0,0],fov:.6,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.12,fade:1,bl:.060,rad:0,rc:[.5,.5],ca:0,vig:.42,sat:1.05,wv:[0,0,0,0],vp:null,fg:.030,sw:-9,solo:'',ez:1};   // bk 宫灯多亮；sw 一道光扫过画框；ez 有没有画架；solo 只拍一样东西
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
let MK={pea:Array.from({length:30},(_,i)=>[0,0,0]),lio:[0,1.36,.15],tip:[0,-.42,0],bow:.2};
const FLY=-2.55;   // 地板多高
const FLK=Array.from({length:64},(_,i)=>[i*1.7%6.28,3.1+i*.37%2.3,7.3+i*.61%3.1]),flick=(i,t)=>{const f=FLK[i&63];return .90+.05*Math.sin(t*f[1]*.6+f[0])+.04*Math.sin(t*f[2]*.5+f[0]*2.)};
const LNS=[],MAXL=80,LB=new Float32Array(MAXL*16),line=(a,wa,b,wb,c,al,soft=4,fd=0,du=0)=>{if(LNS.length<MAXL)LNS.push([...a,wa,...b,wb,...c,al,soft,fd,du,0])};
const KEY0=V3.nz([-.42,.74,.62]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,13,27),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}


// —— 一张画：笔画 k、画成的图 t（一段一段加进去）、珐琅的格子 R ——
const IKW=960,IKH=1056,EN=new Float32Array([.012,.045,.235, .006,.185,.180, .018,.165,.045, .640,.590,.460, .130,.028,.260, .700,.300,.020, .560,.200,.260, .150,.330,.420]);
class PicT{constructor(w=IKW,h=IKH){this.w=w;this.h=h;this.k=new Ink();this.n=0;this.ver=-1;this.R=null;this.rg=null;this.dr=null;this.mp=false;const L=Math.floor(Math.log2(Math.max(w,h)))+1;this.t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.t);gl.texStorage2D(gl.TEXTURE_2D,L,G.f16?gl.RGBA16F:gl.RGBA8,w,h);this.f=fboT(this.t);this.flt(false);this.wipe()}
 flt(m){this.mp=m;gl.bindTexture(gl.TEXTURE_2D,this.t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,m?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
 wipe(){gl.bindFramebuffer(gl.FRAMEBUFFER,this.f);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.clearColor(0,0,0,0);this.n=0;this.ver=this.k.ver;if(this.mp)this.flt(false);if(this.dr)this.dry()}
 // 把还没画的几段画上去
 sync(){const S=this.k.seg;if(this.ver!==this.k.ver)this.wipe();if(this.n>=S.length)return;gl.bindFramebuffer(gl.FRAMEBUFFER,this.f);gl.viewport(0,0,this.w,this.h);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(G.pik.p);bindT(G.pik,'uNz',0,G.nz);gl.bindVertexArray(G.kv);gl.bindBuffer(gl.ARRAY_BUFFER,G.kvb);
  while(this.n<S.length){const m=Math.min(NKB,S.length-this.n);for(let i=0;i<m;i++){const s=S[this.n+i],o=i*12;for(let j=0;j<9;j++)KB[o+j]=s[j]}gl.bufferSubData(gl.ARRAY_BUFFER,0,KB,0,m*12);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,m);this.n+=m}gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(this.mp)this.flt(false)}
 // 画完了：补缺口、找格子、点眼睛的地方
 done(gap=true){if(gap)closeGaps(this.k);this.sync();gl.bindTexture(gl.TEXTURE_2D,this.t);gl.generateMipmap(gl.TEXTURE_2D);this.flt(true);const R=this.R=cells(this.k);if(!this.rg){this.rg=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.rg);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,R.w,R.h);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
  gl.bindTexture(gl.TEXTURE_2D,this.rg);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,R.w,R.h,gl.RGBA,gl.UNSIGNED_BYTE,R.d);this.ey=eyesAt(this.k,R);this.b=this.k.box();return this}
 // 天书：往下流。流的时候用小一半的图，两张轮流
 melt(){if(this.dr)return;const w=this.w>>1,h=this.h>>1,F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,mk=()=>{const t=tex2(w,h,F,gl.RGBA,T);return{t,f:fboT(t)}};this.dr={w,h,a:mk(),b:mk(),acc:0};gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,this.dr.a.f);gl.viewport(0,0,w,h);gl.useProgram(G.pbg.p);bindT(G.pbg,'uS',0,this.t);gl.uniform1f(G.pbg.u.uK,1);quad()}
 flow(dt){const d=this.dr;if(!d)return;d.acc=Math.min(d.acc+dt*120,8);if(d.acc<1)return;gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(G.pdr.p);bindT(G.pdr,'uNz',1,G.nz);gl.uniform2f(G.pdr.u.uP,1/d.w,1/d.h);gl.uniform1f(G.pdr.u.uK,1);gl.viewport(0,0,d.w,d.h);while(d.acc>=1){d.acc--;gl.bindFramebuffer(gl.FRAMEBUFFER,d.b.f);bindT(G.pdr,'uS',0,d.a.t);quad();const x=d.a;d.a=d.b;d.b=x}gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
 dry(){const d=this.dr;if(!d)return;for(const o of[d.a,d.b]){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f)}this.dr=null}
 reset(){this.k.clear();this.R=null;this.wipe()}
 free(){this.dry();gl.deleteTexture(this.t);gl.deleteFramebuffer(this.f);if(this.rg)gl.deleteTexture(this.rg);this.t=this.rg=null}}
// —— 摆出来的板子：x 在哪里；F 金水跑多远、ct 珐琅灌到第几秒、fl 底色铺多大、gn 底色多亮、sn 一道光、wt 多湿；pop 画跳出来多远；D 跳舞的姿势；eo 眼睛睁多开、lk 看哪里 ——
const mkB=(p,x=0)=>({p,x,F:0,ct:0,fl:0,gn:1,sn:-9,wt:1,pop:0,eo:-1,lk:[0,0],bc:[0,0],D:{sq:0,ln:0,wg:0,ph:0,jx:0,jy:0,rt:0,fd:0},pea:new Float32Array(30),pt:new Float32Array(30),pc:new Uint8Array(30),dk:0,tag:0});
let BD=[],BK=null;    // BD 现在看得到的板子；BK 大家正在画的那一张（一直用同一张图）
// —— 毛笔：笔尖在哪里 x y z、手拿着的方向、弯多少、压多扁、沾了多少漆、vis 看不看得到 ——
const BR={x:0,y:0,z:.6,to:[1.5,-1.2,.9],dir:[.46,.66,.60],bx:0,by:0,pr:0,g:.9,on:0,vis:0,vx:0,vy:0};
const qM=(q,s,t)=>{const x=Q.rot(q,[1,0,0]),y=Q.rot(q,[0,1,0]),z=Q.rot(q,[0,0,1]);return new Float32Array([x[0]*s,x[1]*s,x[2]*s,0,y[0]*s,y[1]*s,y[2]*s,0,z[0]*s,z[1]*s,z[2]*s,0,...t,1])};
const BRS=.92;function brushM(){const d=V3.nz(BR.dir),q=Q.mul(Q.up(d),Q.ax([0,1,0],.6)),b=[BR.bx,BR.by],p=[BR.x,BR.y,BR.z];const o=V3.add(V3.add(p,d,.42*BRS*(1-.10*BR.pr)),[b[0],b[1],0],-BRS);BR.q=q;return qM(q,BRS,o)}
// 笔杆的方向里，板子上的 x y 方向是笔自己的哪个方向
function hairBend(){const q=BR.q;if(!q)return[0,0];const i=[-q[0],-q[1],-q[2],q[3]],l=Q.rot(i,[BR.bx,BR.by,-BR.pr*.10]);return[l[0],l[2]]}
const NIN=96,IA=new Float32Array(NIN*16),NKB=512,KB=new Float32Array(NKB*12),NLY=6;
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}


async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./jinbi-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.pbd=P(VBD,FBD);G.pey=P(VEY,FEY);G.pik=P(VIK,FIK);G.pdr=P(VQ,FDR);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pfl=P(VFL,FFL);G.pln=P(VLN,FLN);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.cl=relief(cloudCv(),512,512,1.6,gl.REPEAT,G.prl);
 {const t=G.no=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),f=fboT(t);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.deleteFramebuffer(f);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap,b0=qb)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b0);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);[G.lv,G.lvb]=qv(4,LB.byteLength);[G.kv,G.kvb]=qv(3,KB.byteLength);
 // 板子的网：细的、省的；眼睛的半球
 const lay=buf(new Float32Array(Array.from({length:NLY},(_,i)=>[i+1,0,0,0]).flat())),grid=(a,b)=>{const p=[],x=[];for(let j=0;j<=b;j++)for(let i=0;i<=a;i++)p.push(i/a,j/b);for(let j=0;j<b;j++)for(let i=0;i<a;i++){const q=j*(a+1)+i,r=q+a+1;x.push(q,q+1,r,r,q+1,r+1)}const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Float32Array(p));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,lay);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(3,1);buf(new Uint16Array(x),0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return[v,x.length]};
 G.gh=grid(160,176);G.gm=grid(80,88);G.gl=grid(40,44);G.ge=grid(28,12);{gl.bindVertexArray(G.ge[0]);G.eb=buf(32,gl.DYNAMIC_DRAW);gl.vertexAttribPointer(3,4,gl.FLOAT,false,16,0);gl.bindVertexArray(null)}
 BK=new PicT();for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},SOZ=60,E2=new Float32Array(8);
// 门、柱子、宫灯：镜头走到哪里，就排到哪里
const DORP=2.02,LANS=[[-1.95,3.25,-1.1],[1.95,3.25,-1.1],[-3.35,3.0,-.1],[3.35,3.0,-.1]];
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.05*ky,1.68*ky,1.24*ky],pr=M4.persp(V.fov,W/Hh,.08,200);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],solo=V.solo,cx=V.tgt[0];skyT(W,Hh);
 for(const b of BD)b.p&&b.p.sync();
 const fi=1.05*clamp(V.bk,0,2)*(.96+.04*flick(3,t)),FC=[1*fi*.74,.64*fi*.74,.30*fi*.74];ST.dc=ST.tri=0;
 const near=BD.filter(b=>Math.abs(b.x-cx)<7.5);
 const SM=fitSM([...boxQ(cx-1.5,cx+1.5,FLY,1.6,-.7,.3),...boxQ(cx-1.2,cx+1.6,-1.2,1.6,.3,1.2)],[cx,-.5,.2],.05);
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{if(l.i>.005){LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3);return}if(j<2||solo)return;const p=LANS[j-2],k=flick(j,t)*V.bk*3.0;LP.set([cx+p[0],p[1]-.5,p[2]+.6,.22],j*4);LC.set([k,k*.60,k*.27],j*3)});
 let ni=0;const IS={},put=(m,g)=>{if(ni>=NIN)return;const o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=g[0];IA[o+13]=g[1];IA[o+14]=g[2];IA[o+15]=g[3]},grp=(n,f)=>{const a=ni;f();IS[n]=[a,ni-a]},Z0=[0,0,0,0];
 if(solo)grp(solo,()=>put(M4.chain(M4.T(0,0,SOZ),M4.Y(V.ry||0),M4.X(V.rx||0)),[.2,1,.3,0]));
 else{grp('frm',()=>near.forEach(b=>put(M4.T(b.x,0,0),[0,0,b.x*.13,b.dk])));grp('bak',()=>near.forEach(b=>put(M4.T(b.x,0,0),[0,0,b.x*.13,b.dk])));if(V.ez)grp('std',()=>near.forEach(b=>put(M4.T(b.x,0,0),[0,0,b.x*.17,b.dk])));
  // 珠子：只有最近的两块板子画得到每一颗
  grp('pea',()=>{for(const b of near.slice().sort((p,q)=>Math.abs(p.x-cx)-Math.abs(q.x-cx)).slice(0,ni>40?1:2)){if(ni+30>NIN-26)break;for(let i=0;i<30;i++){const p=MK.pea[i];put(M4.chain(M4.T(b.x+p[0],p[1],p[2]+.02),M4.S(1+.18*Math.max(0,b.pea[i]-1))),[b.pea[i],b.pc[i],0,b.dk])}}});
  if(near.some(b=>b.tag))grp('ped',()=>near.forEach(b=>b.tag&&put(M4.chain(M4.T(b.x,-1.70,.50),M4.X(-.30),M4.S(1.55)),[0,0,b.x*.2,b.dk])));
  if(BR.vis>.01){const m=brushM();grp('brh',()=>put(m,[0,0,0,1-BR.vis]));grp('har',()=>put(m,[0,0,0,1-BR.vis]))}
  if(BR.bow)grp('bow',()=>put(M4.T(...BR.bow),Z0));
  const k0=Math.round(cx/DORP);grp('dor',()=>{for(let i=-3;i<=3;i++){const j=k0+i;put(M4.chain(M4.T(j*DORP,FLY,-3.3),M4.S(1.06,1,1)),[V.bk*(.34+.10*flick(j+9&63,t*.5)),0,j*.37,0])}});
  grp('col',()=>{for(let i=-3;i<=2;i++){const j=k0+i;put(M4.T((j+.5)*DORP,FLY,-3.05),[0,0,j*.29,0])}});
  grp('lan',()=>{for(let i=-2;i<=1;i++){const j=k0+i,x=(j+.5)*DORP*1.0;put(M4.chain(M4.T(x,3.35,-1.75),M4.Z(.030*S(t*.7+j*1.9)),M4.S(1.12)),[V.bk*1.15*flick(j*3+30&63,t),3,j*.41,0])}})}
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}
 const hb=hairBend(),EY=FLY*2;
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,1,0);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh||solo?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,FLY+.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uGm&&gl.uniform3fv(u.uGm,GEM);u.uHb&&gl.uniform4f(u.uHb,hb[0],hb[1],BR.pr*.55,BR.g);u.uSw&&gl.uniform1f(u.uSw,V.sw);u.uFg&&gl.uniform4f(u.uFg,7.5,V.fg,1,0);return u};
 const inst=(m,n,k=n)=>{const[a,c]=IS[k]||[0,0],r=m.rg[n];if(!c||!r)return;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c};
 const men=m=>{gl.bindVertexArray(m.vi);for(const n of['frm','std','bak','pea','ped','bow','brh','har'])inst(m,n)},room=m=>{gl.bindVertexArray(m.vi);for(const n of['dor','col','lan'])inst(m,n)},ge=(g,n=1)=>{gl.bindVertexArray(g[0]);gl.drawElementsInstanced(gl.TRIANGLES,g[1],gl.UNSIGNED_SHORT,0,n);ST.dc++;ST.tri+=g[1]/3*n};
 // 板子：先画板面，再画跳出来的画
 const boards=(v,e,lo)=>{for(const b of near){const p=b.p;if(!p)continue;const u=com(G.pbd,v,e),d=b.D,bx=p.b||[-.5,-.5,.5,.5],h=Math.max(.6,bx[3]-bx[1],(bx[2]-bx[0])*.8),BM=M4.T(b.x,0,0),al=b.F>0,L=p.k.len;gl.uniformMatrix4fv(u.uBM,false,BM);bindT(G.pbd,'uInk',2,p.dr?p.dr.a.t:p.t);bindT(G.pbd,'uRg2',3,p.rg&&p.R?p.rg:G.no);bindT(G.pbd,'uCl',5,G.cl);gl.uniform4f(u.uTm,p.R?p.R.w:1,p.R?p.R.h:1,0,0);gl.uniform3fv(u.uEn,EN);gl.uniform3f(u.uBc,b.bc[0],b.bc[1],0);gl.uniform1f(u.uF,b.F);gl.uniform1f(u.uLe,al?L+3:-1);gl.uniform1f(u.uCt,b.ct);gl.uniform1f(u.uFl,b.fl);gl.uniform1f(u.uGn,b.gn);gl.uniform1f(u.uSn,b.sn);gl.uniform1f(u.uWt,b.wt);
   const zero=()=>{gl.uniform4f(u.uDa,0,0,0,0);gl.uniform4f(u.uDb,0,0,0,0)},pose=u=>{gl.uniform4f(u.uDc,(bx[0]+bx[2])/2,bx[1],h,b.pop);gl.uniform4f(u.uDa,d.sq,d.ln,d.wg,d.ph);gl.uniform4f(u.uDb,d.jx,d.jy,d.rt,d.fd)};
   if(b.pop<=.0005){zero();gl.uniform4f(u.uDc,0,0,1,0);gl.uniform1f(u.uMd,0);ge(!al||lo?G.gl:li?G.gm:G.gh)}
   else{zero();gl.uniform4f(u.uDc,0,0,1,0);gl.uniform1f(u.uMd,2);if(u.uDc){/* 影子要知道画离多远 */}ge(G.gl);if(!lo){gl.uniform1f(u.uMd,3);pose(u);ge(G.gl,NLY)}gl.uniform1f(u.uMd,1);pose(u);ge(lo?G.gl:li?G.gm:G.gh)}
   if(b.eo>=0&&p.ey){const q=com(G.pey,v,e);gl.uniformMatrix4fv(q.uBM,false,BM);if(b.pop>.0005)pose(q);else{gl.uniform4f(q.uDc,0,0,1,0);gl.uniform4f(q.uDa,0,0,0,0);gl.uniform4f(q.uDb,0,0,0,0)}gl.uniform4f(q.uLk,b.lk[0],b.lk[1],0,0);const s=b.es??1;E2.set([p.ey.L[0],p.ey.L[1],p.ey.L[2]*s,b.eo,p.ey.R[0],p.ey.R[1],p.ey.R[2]*(b.es2??s),b.eo]);gl.bindVertexArray(G.ge[0]);gl.bindBuffer(gl.ARRAY_BUFFER,G.eb);gl.bufferSubData(gl.ARRAY_BUFFER,0,E2);gl.drawElementsInstanced(gl.TRIANGLES,G.ge[1],gl.UNSIGNED_SHORT,0,2);ST.dc++}}};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+4)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}
 if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const nl=solo?0:LNS.length;if(nl){for(let i=0;i<nl;i++)LB.set(LNS[i],i*16);gl.bindBuffer(gl.ARRAY_BUFFER,G.lvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,LB,0,nl*16)}LNS.length=0;
 const lines=(v,e)=>{if(!nl)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.depthMask(false);com(G.pln,v,e);gl.bindVertexArray(G.lv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=fl=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform1f(u.uFl2,fl);gl.uniform1f(u.uK,solo?0:1);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh&&!solo){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.1,1.5);com(G.sbe,SM);men(G.ml);gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
 // 地板看得到才照倒影
 const flo=!solo&&(()=>{const a=V.eye[1]-FLY,dn=(-1-PJ[3])*tf,q=V3.add(F,Y,dn);return q[1]<-.02&&a/-q[1]<14})();
 if(flo){const B=G.rf,vq=M4.mul(vp,M4.chain(M4.T(0,EY,0),M4.S(1,-1,1))),em=[V.eye[0],EY-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);men(G.ml);room(G.ml);boards(vq,em,1);lines(vq,em);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 com(G.pbe,vp);if(solo){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.bindVertexArray(G.mf.vi);inst(G.mf,solo);gl.disable(gl.CULL_FACE)}else{gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);men(M);gl.disable(gl.CULL_FACE);room(M);boards(vp,V.eye,0)}
 if(flo){const u=com(G.pfl,vp);gl.uniform4f(u.uWr,40+Math.abs(cx),FLY,V.eye[2]+1,-14);gl.uniform2f(u.uRs,W,Hh);bindT(G.pfl,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 lines(vp,V.eye);flat(vp,V.eye);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头：[抬多高, 转多少, 多远, 看哪里 x y z, 视角, 往右往上移多少, 歪多少] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(!V.solo&&V.eye[1]<FLY+.25)V.eye[1]=FLY+.25;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}

// 手指碰到的地方是板子上的哪里
function onBoard(px,py,bx=0){const W=G.cw,H=G.ch,tf=Math.tan(V.fov/2),u=V3.x(V.r,V.f),X=(px/W*2-1-V.sx)*tf*W/H,Y=(1-py/H*2-V.sy)*tf,d=V3.add(V3.add(V.f,V.r,X),u,Y);if(d[2]>-1e-4)return[9,9];const t=-V.eye[2]/d[2];return[V.eye[0]+d[0]*t-bx,V.eye[1]+d[1]*t]}
// ===== 词：容易 1 分、有点难 2 分、很难 3 分。| 是两行的时候在哪里断开 =====
const WD=[`太阳 月亮 星星 彩虹 雨伞 雪人 房子 小船 飞机 火箭 汽车 脚车 巴士 火车 气球 风筝 蛋糕 冰淇淋 棒棒糖 西瓜 香蕉 草莓 苹果 葡萄 樱桃 椰子 黄梨 玉米 红萝卜 蘑菇 荷包蛋 汉堡包 薯条 鸡腿 面条 饺子 粽子 月饼 甜甜圈 鱼 螃蟹 乌龟 蜗牛 蝴蝶 蜘蛛 毛毛虫 蜜蜂 猫 狗 兔子 小猪 大象 长颈鹿 蛇 鲸鱼 章鱼 水母 企鹅 鸭子 公鸡 猫头鹰 眼镜 帽子 雨鞋 拖鞋 袜子 裤子 裙子 领带 手表 戒指 皇冠 钥匙 锁头 剪刀 梯子 铁锤 灯泡 蜡烛 手电筒 电风扇 电视机 手机 耳机 照相机 吉他 喇叭 铃铛 足球 篮球 椅子 床 牙刷 梳子 水桶 茶壶 汤匙 叉子 信封 礼物 旗子 爱心 骨头 脚印 仙人掌 椰子树 向日葵 灯笼 红包 鞭炮 扇子 沙漏 蝌蚪 贝壳 海星 香菇 窗户 降落伞`,
`榴莲 山竹 红毛丹 椰浆饭 沙爹 肉骨茶 拉茶 珍珠|奶茶 珍多冰 印度|煎饼 炒粿条 云吞面 叻沙 火锅 烧烤 捞生 年糕 汤圆 臭豆腐 龙虾 河马 犀牛 袋鼠 无尾熊 熊猫 狮子 老虎 孔雀 蝙蝠 蟑螂 蚊子 壁虎 四脚蛇 猴子 松鼠 刺猬 海马 鲨鱼 鳄鱼 骆驼 斑马 美人鱼 恐龙 龙 独角兽 机器人 外星人 海盗 忍者 木乃伊 孙悟空 猪八戒 哪吒 舞狮 舞龙 放鞭炮 拜年 贴春联 双峰塔 金字塔 长城 摩天轮 过山车 旋转|木马 游泳池 瀑布 火山 龙卷风 闪电 下雨天 冲浪 钓鱼 跳绳 举重 打篮球 踢足球 打|羽毛球 骑脚车 骑马 拔河 刷牙 洗头 冲凉 剪头发 照镜子 吹口哨 打喷嚏 放屁 流鼻涕 流口水 打针 牙医 警察 消防员 厨师 理发师 宇航员 魔术师 小丑 交通灯 塞车 加油站 提款机 电梯 冷气机 洗衣机 冰箱 电饭锅 马桶 厕纸 雨衣 背包 行李箱 高跟鞋 假发 牙套 口红 自拍 直播 送外卖 摩托车 救护车 直升机 潜水艇 热气球 稻草人 鸟巢 望远镜 磁铁 弹弓 陀螺 毽子 跷跷板 荡秋千 溜滑梯 捉迷藏 吹气球 堆沙堡`,
`画蛇|添足 对牛|弹琴 守株|待兔 井底|之蛙 狐假|虎威 掩耳|盗铃 亡羊|补牢 杯弓|蛇影 龟兔|赛跑 鸡飞|狗跳 虎头|蛇尾 如鱼|得水 九牛|一毛 鹤立|鸡群 雪中|送炭 火上|加油 一石|二鸟 落汤鸡 热锅上|的蚂蚁 飞蛾|扑火 水中|捞月 愚公|移山 后羿|射日 嫦娥|奔月 牛郎|织女 大闹|天宫 铁扇|公主 白雪|公主 丑小鸭 三只|小猪 小红帽 灰姑娘 皇帝的|新装 睡过头 赶飞机 减肥 失恋 相亲 求婚 拍马屁 放鸽子 炒鱿鱼 吹牛 吃醋 背黑锅 低头族 懒惰虫 月光族 黑眼圈 鸡皮|疙瘩 晕车 怕老婆 偷吃 讨价|还价 回乡|过年 年夜饭 大扫除 停电 忘记|带钥匙 踩到|狗屎 被狗追 老鼠|爱大米 猫捉|老鼠 母鸡|下蛋 鲤鱼|跳龙门 蚂蚁|搬家 天上|掉馅饼 天狗|吃月亮 隐形人 时光机 无人岛 藏宝图 打瞌睡 梦游 发脾气 起床气 选择|困难 肚子痛 拉肚子 打嗝 走钢丝 倒立 迷路 塞牙缝 秃头 双胞胎 婆媳|吵架 做鬼脸 笑到|流泪`].map(s=>s.trim().split(/\s+/));
const wt=w=>w.replace(/\|/g,''),W1=[...new Set(WD.flat().map(wt))];
// 两行怎么断
const wl=w=>w.includes('|')?w.split('|'):[w],WX={};for(const w of WD.flat())WX[wt(w)]=w;
/* 妙笔生金的声音。全部当场算出来，没有录音档。
   夜里的宫廷画堂：铜、玉、漆、丝、鼓、二胡、水。前半段着急好笑（笔毛在漆面上「沙沙」，珠子一颗颗灭），猜对了又惊又喜（锣、金水、编钟一样的珐琅、盖章）。
   HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag()。flood 和 sheen 是跟着画面一起走的，所以写开头（flood 铺满最亮在 .58 秒，sheen 扫到中间在 .15 秒）。BEAT 是神笔跳舞的狮子鼓，第几秒打一下 */
class BSnd{
  static BEAT=[0,.36,.54,.72,1.08,1.44,1.62,1.8,2.16,2.34,2.52,2.7,3.06];
  static HIT={ui:.003,card:.004,swish:.12,draw:.005,rec:.004,pick:.003,peek:.1,dip:.03,brush:.02,dot:.003,tick:.003,wipe:.1,yes:.003,gold:.005,cell:.003,sheen:.003,eye:.014,wake:.155,flood:.003,done:.003,seal:.15,magic:3.06,leaf:.15,out:.005,melt:.1,drop:.003,lamp:.003,slide:.18,win:.5,snap:.003};
  /* 宫商角徵羽，几倍 */
  static F5=[1,9/8,5/4,3/2,5/3];
  /* 每样东西多大声 */
  static G={tk:.36,cd:.48,sh:.2,dw:.34,rr:.138,pk:.6,pe:.46,di:.22,ey:.59,wk:.41,fd:.47,dn:.34,dt:.34,mu:.45,ht:.5,wp:.46,qi:.267,gg:.655,gf:.44,cl:.41,hn:.14,s0:.94,s1:.84,s2:.62,mg:.8,lf:.2,ou:.8,ml:.34,dr:.85,lm:.38,sl:.14,wn:.665,sn:.62,ba:.26,bb:.26,bc:.21,aw:.039,al:.05};
  /* 好几个版本并排：[几个, 每个几秒] */
  static SL={tk:[4,.12],cd:[2,.35],rr:[2,.7],pk:[3,.5],pe:[2,.55],ey:[2,.55],dt:[8,.11],mu:[4,.16],ht:[3,.36],wp:[2,.46],cl:[9,.9],dr:[8,.3],lm:[2,.5]};
  static SR={aw:24000,al:24000};
  static SE={};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.md=0;this.qf=-9;this.bg={};this.gu={};this.br=null;this.cn=0;
    this.q=['dt','ba','bb','bc','mu','ht','qi','gg','gf','cl','s0','s1','s2','wp','tk','pk','pe','di','ir','fd','hn','ou','ml','mg','ey','wk','lf','dr','wn','aw','al','lm','sl','sn','dn','dw','cd','sh','rr'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0()||this.B.ir&&!this.rv.z)}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);return}if(this.B.ir&&!this.rv.z)return this._ir();  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||BSnd.MK[j.k](BSnd.kit(BSnd.SE[j.k]||7,BSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 还没算好先顶着：一口沙沙的气过两个滤波器（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1700,1300,2,1.6],cd:[.08,.001,700,420,1.2,2],sh:[.3,.1,2200,1500,.8,.9],dw:[.4,.001,800,780,6,2],rr:[.4,.001,1180,1170,12,2],pk:[.12,.001,620,560,2,2.4],pe:[.12,.05,2400,1700,1.4,1.6],di:[.16,.02,420,240,3,2.4],ey:[.3,.001,2350,2340,14,2],wk:[.45,.15,900,1100,4,2.4],fd:[1,.55,300,900,1.6,1.6],dn:[.8,.001,1050,1046,16,2.2],dt:[.03,.0008,900,600,1.4,2],mu:[.06,.0006,760,735,7,2.6],ht:[.2,.003,300,190,1.4,2.6],wp:[.3,.12,1500,1100,.9,1.4],qi:[1.4,.001,1178,1174,18,2.6],gg:[1.2,.004,520,260,.8,2],gf:[1.2,1.1,900,4200,1.4,1.2],cl:[.5,.001,1000,990,16,2.4],hn:[.45,.2,5200,7600,4,.9],
    s0:[.7,.15,420,220,.9,2.6],s1:[2,.15,620,220,.5,3.6],s2:[.24,.15,420,300,2.4,2.6],mg:[3.2,.01,500,420,.7,1.2],lf:[1.2,.12,6200,7000,1.6,.6],ou:[.45,.004,620,420,2.4,2.6],ml:[2,.2,420,200,3,1.6],dr:[.08,.001,700,420,1.4,2.2],lm:[.3,.001,1300,1290,10,1.8],sl:[.4,.18,900,700,.9,.9],wn:[2,.004,700,220,.5,3.4],sn:[.06,.0006,1300,900,1.6,2.4]};
  _fb(k,o){const p=BSnd.FB[k];if(!p)return BSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);
    s.buffer=this._nz();s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:BSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||BSnd.MK[k](BSnd.kit(BSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 笔、木鱼、小东西：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 大鼓、大锣、盖章走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：很远的风铃、宫灯
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){const v=this.rv;if(v&&!v.z&&this._has('ir')){v.z=1;try{v.buffer=this.buf('ir')}catch(e){}}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of BSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...BSnd.BK].map(k=>b[k]);return this.b=b}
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
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;this._ck();if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running'){c.resume().catch(()=>{});if(!this.tk)this.tk=setTimeout(()=>{this.tk=0;if(this.c===c&&c.state!=='running')this._wake(500)},700)}  // 碰了还叫不醒，就在这一碰里面另外开一个（iPhone 要有人碰屏幕才准响，一秒内都算），两个一起等，谁先醒用谁
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this._am()}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.as=null;this.gp={};this.cl=this.ax0=false;this.qf=-9;this.cv=[];this.md=0;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;clearTimeout(this.ta);if(on){if(this.c||this.kick>0){this.start();this._aw(6)}const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this._am()}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().then(()=>{if(this.on)this.start()}).catch(()=>{})},300)}}  // 还没睡着又打开的话，睡着以后马上叫醒
  /* 开了以后每 .25 秒看一次，还睡着就再叫醒一次，最多 n 次 */
  _aw(n){if(this.o.ctx||!n)return;this.ta=setTimeout(()=>{const c=this.c;if(!this.on||this.hid||!c)return;if(c.state!=='running'){this.kick=performance.now();if(n===4||c.state==='closed')this._wake();else c.resume().catch(()=>{})}else if(this.want&&!this.as&&!this.qt)this._am();this._aw(n-1)},250)}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){c.resume().catch(()=>{});if(this.want&&!this.as)this._am();this._wake()}}
  /* 发声：每个声部记住自己的零件，响完拆掉 */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、pp 左右会动 [从哪里, 第几秒, 到哪里…]、f 低通、i 第几个版本、o 跳过几秒、e 最多响几秒 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=BSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=(o.g==null?.5:o.g)/(1+(o.p&&s.buffer.numberOfChannels>1?.48*Math.abs(o.p):0));  // 双声道的往旁边放会变大声，补回来
    v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    if(o.e&&o.e<end){end=o.e;f.gain.setTargetAtTime(0,t+end*.45,end*.13)}s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：夜里的画堂。aw 很远的风铃和一点点空气，al 宫灯轻轻晃、木头偶尔一声。只是滑到新的大小，不重开，每一格都叫也可以。md：0 平常，1 收小 */
  amb(v=0){v=this._k(v);if(this.want&&this.as&&!this.ax0&&!this.qt&&Math.abs(v-this.ak)<.02)return;this.ak=v;this.want=true;if(this._big())this._am(.6)}
  _am(d=.5,w=0,z=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=BSnd.G,k=this.ak,m=this.md,K=['aw','al'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,g=[G.aw*(.35+.65*k)*[1,.6][m],G.al*(.35+.65*k)*(m?.4:1)];if(this.ax0){this.ax0=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain;p.cancelScheduledValues(t);if(z)p.setTargetAtTime(0,t,z);p.setTargetAtTime(g[i],t+w,d)})}
  /* 换一种底：几秒滑过去、隔多久才开始 */
  _md(m,d=.5,w=0){if(this.md===m&&!this.ax0)return;this.md=m;this._am(d,w)}
  /* 底先静下来：循环照跑，只是没有声音 */
  _ax(d=.05){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,d/5);q.gain.setValueAtTime(0,t+d)}this.ax0=true}
  /* 把某几类还在响的收掉；没写就是全部 */
  _off(S,d){for(const v of[...this.V])if(!S||S.includes(v.S))v.stop(d)}
  /* 能不能出声。正在静的话，下一个声音来了就打开；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();const q=this.qt;this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);if(q&&this.want&&this.ax0)this._am(1.2);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多六样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<6){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>5?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this._wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,S='s',a=1){const id=this.wn,t=this.t,B=BSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  _n(){return this.o.ctx?this.t:this.c.currentTime}
  /* 洗牌：一种都抽过才重新洗，刚用过的不会马上再来 */
  _bag(k){const n=BSnd.SL[k][0];let b=this.bg[k];if(!b||!b.length){const l=b&&b.l;b=this.bg[k]=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.random()*(i+1)|0;[b[i],b[j]]=[b[j],b[i]]}if(b[n-1]===l)b.unshift(b.pop())}const i=b.pop();b.l=i;return i}
  /* 同一种再抽到的时候，音高一定跟上一次差得开（每次走黄金比例那么远） */
  _hi(k,i,a,b){const n=k+i,u=this.gu[n]=((this.gu[n]==null?Math.random():this.gu[n])+.618)%1;return a+(b-a)*u}
  /* 五声音阶第 n 个音几赫：0 是最低的宫，30 是 1046 */
  static P5(n){return 16.3516*Math.pow(2,Math.floor(n/5))*BSnd.F5[n%5]}
  /* 笔毛在漆面上走。三层纹路一直在转：ba 笔毛的尖（细、亮），bb 吸饱金漆的笔肚（厚），bc 湿湿地黏住又拉开。
     手指越快，纹路过得越快，所以越快越高越亮，跟真的一样；越粗越厚越低。一起步会重一点点。
     放手（v 是 0）50 毫秒收干净；画面卡住没有再叫，.16 秒以后也自己收 */
  brush(v=0,w=.5){v=this._k(v);w=this._k(w);let b=this.br;if(b&&b.x)b=this.br=null;if(!(v>.004)){this._bo();return}if(!this._big())return;b=this.br;if(b&&b.x)b=null;const n=!b;if(n)b=this.br=this._bn();
    const t=this._n(),L=b.l,P=(i,p,x,T)=>{if(!n&&Math.abs(x-L[i])<=.012*Math.abs(L[i]))return;L[i]=x;p.cancelScheduledValues(t);if(n)p.setValueAtTime(x,t);else p.setTargetAtTime(x,t,T)},dv=Math.max(0,v-b.a);b.a+=(v-b.a)*.2;
    const G=BSnd.G,{pow:W,min}=Math,ac=1+.55*dv,r=(.6+.85*W(v,.8))*(1.12-.24*w),g=[G.ba*W(v,.72)*(1.08-.34*w)*ac,G.bb*W(v,.5)*(.26+.7*w)*(1.1-.55*v)*ac,G.bc*min(1,v*6)*(1-.6*v)*(.35+.65*w)],f=[1700+9800*W(v,1.1)*(1-.28*w),900+1900*v,2200+2200*v];
    for(let i=0;i<3;i++){const[S,q,h]=b.n[i];P(i*3,S.playbackRate,r*(i===2?.85:1),.014);P(i*3+1,q.frequency,f[i],.012);P(i*3+2,h.gain,g[i],g[i]>L[i*3+2]?.007:.015)}
    if(n||t-b.z>.05){b.z=t;const p=b.f.gain;p.cancelScheduledValues(t);if(n)p.setValueAtTime(0,t);p.setTargetAtTime(1,t,.004);p.setTargetAtTime(0,t+.16,.02)}}
  /* 新的一笔：三层纹路，再过一块板子（板子自己的两个共鸣不跟着快慢变） */
  _bn(){const c=this.c,t=this._n(),K=['ba','bb','bc'],ok=this._rd(...K),f=c.createGain(),w=c.createGain(),u=this._bq('peaking',1.5,330),z=this._bq('peaking',2,880),ns=[f,w,u,z],n=K.map(k=>{const s=c.createBufferSource(),q=this._bq('lowpass',.7,2000),h=c.createGain();s.buffer=ok?this.buf(k):this._nz();s.loop=true;h.gain.value=0;s.connect(q);q.connect(h);h.connect(u);s.start(t,Math.random()*s.buffer.duration*.9);ns.push(s,q,h);return[s,q,h]});u.gain.value=7;z.gain.value=5;u.connect(z);z.connect(f);f.connect(this.b.h);w.gain.value=.05;f.connect(w);w.connect(this.b.w);
    const V=this._go(n.map(a=>a[0]),ns,1e9,'br');V.f=f;V.n=n;V.l=new Float32Array(9);V.a=0;V.z=-9;V.S='b';return V}
  /* 收笔 */
  _bo(d=.05){const b=this.br;this.br=null;if(b&&!b.x)b.stop(d)}
  _nz(){if(!this.nb){const b=this.nb=this.c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}return this.nb}
  dot(){if(this._no('dt',.03))return;const i=this._bag('dt');this._p('dt',BSnd.G.dt*this._r(.85,1.1),'k',{t:this._n(),i,r:this._hi('dt',i,.92,1.1),w:.04})}
  /* 一秒一下，s 还剩几秒。小木鱼「笃」；剩十秒开始加心跳「咚咚」；最后五下一下比一下重、比一下高，后面还追一下 */
  tick(s=29){if(this._no('ti',.2))return;s=this._i(s,0,99);const t=this._n(),G=BSnd.G,e=this.b.e,m=(d,i,g,r)=>this._p('mu',G.mu*g,'t',{t:t+d,i,r,to:e,w:.1}),h=(d,i,g,r)=>this._p('ht',G.ht*g,'t',{t:t+d,i,r,to:e,w:.05});
    if(s>10){m(0,s&1,.52,s&1?1:.89);return}if(s>5){m(0,s&1,.62,s&1?1.05:.94);h(0,0,.35,1);h(.18,1,.24,1.1);return}
    const x=(5-Math.max(1,s))/4,r=[1,1.125,1.25,1.5,1.667][5-Math.max(1,s)];m(0,2,.86+.44*x,r);m(.12-.02*x,3,.37+.27*x,r);h(0,2,.85+.48*x,1+.28*x);h(.2-.04*x,1,.5+.46*x,1.1+.3*x);if(s<3)m(.2,3,.42+.14*(2-s),r)}
  wipe(){if(this._no('wp',.15))return;this._bo();this._p('wp',BSnd.G.wp,'k',{t:this._n(),r:this._r(.96,1.05),w:.1})}
  yes(){if(!this._big()||this._gap('qi',.3))return;this.wn++;this._bo();this._off('tk',.03);this._p('qi',BSnd.G.qi,'q',{t:this._n(),to:this.b.e,w:.13})}
  gold(){if(!this._big()||this._gap('go',.5))return;this.wn++;this._bo();this._off('tkq',.2);const t=this._n();this._p('gg',BSnd.G.gg,'g',{t,to:this.b.e,w:.16});this._p('gf',BSnd.G.gf,'g',{t,w:.1})}
  /* 第 i 格，一共 n 格。编钟：一格比一格高一个五声音，格子多就从低的钟敲起，最后一格一定停在宫或徵上，让它响完。前面几格的尾音让路，二十四格也不糊 */
  cell(i=0,n=1){if(!this._big())return;n=this._i(n,1,24);i=this._i(i,0,n-1);const t=this._n(),z=i===n-1,q=(n<7?30:n<11?33:n<17?35:38)-(n-1)+i,L=[...this.V].filter(v=>v.S==='c'&&!v.x);L.forEach((v,j)=>{const m=L.length-j;if(m>5)v.stop(.07);else if(n>6)v.f.gain.setTargetAtTime(Math.pow(.72,m),t,.03)});
    this._p('cl',BSnd.G.cl*(z?1.15:.86+.14*i/n)*(n>12?.86:1),'c',{t,...this._zi(q),p:n>1?(i/(n-1)-.5)*.9*(i&1?1:-1):0,w:z?.24:.12,to:this.b.h,e:z?0:n>14?.42:n>8?.6:0})}
  /* 五声第 q 个音，用哪一口钟、快慢多少 */
  _zi(q){const i=Math.min(8,Math.max(0,Math.round((q-12)/3)));return{i,r:BSnd.P5(q)/BSnd.P5(12+3*i)}}
  /* 整块底铺成深蓝珐琅，.6 秒铺满 */
  flood(){if(!this._big()||this._gap('fd',.3))return;this._p('fd',BSnd.G.fd,'g',{t:this._n(),to:this.b.e,w:.2})}
  sheen(){if(this._no('hn',.2))return;this._p('hn',BSnd.G.hn,'n',{t:this._n(),w:.24})}
  seal(k=0){if(!this._big()||this._gap('se',.25))return;k=this._i(k,0,2);this._bo();if(k)this._off('t',.05);this._p('s'+k,BSnd.G['s'+k],'h',{t:this._n(),to:this.b.e,w:[.14,.18,.08][k]})}
  /* 点睛：左眼、右眼，第二下高五度 */
  eye(i=0){if(this._no('ey',.08))return;i=this._i(i,0,1);this._p('ey',BSnd.G.ey,'n',{t:this._n(),i,p:i?.24:-.24,to:this.b.e,w:.14})}
  /* 画活过来：唢呐「叭—啦！」（叫醒喇叭的那一个叫 _wake） */
  wake(){if(!this._big()||this._gap('wk',.3))return;this._off('n',.2);this._p('wk',BSnd.G.wk,'u',{t:this._n(),to:this.b.e,w:.12})}
  magic(){if(!this._big()||this._gap('mg',1))return;this._p('mg',BSnd.G.mg,'m',{t:this._n(),to:this.b.e,w:.1})}
  leaf(){if(this._no('lf',.2))return;this._p('lf',BSnd.G.lf,'l',{t:this._n(),r:this._r(.96,1.05),w:.16})}
  /* 自己画着玩，做好了 */
  done(){if(!this._big()||this._gap('dn',.3))return;this._p('dn',BSnd.G.dn,'q',{t:this._n(),to:this.b.e,w:.24})}
  /* 时间到：着急的全停，破锣一声，自己收掉；后面 .3 秒连底都是静的 */
  out(){if(!this._big()||this._gap('ou',.5))return;this.wn++;this._bo(.03);this._off('tkq',.03);this._p('ou',BSnd.G.ou,'o',{t:this._n(),to:this.b.e,w:.04});const t=this._n(),r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(0,t+.26,.04);r.setTargetAtTime(1,t+.82,.012);if(this.as)this._am(.8,.95,.04)}
  /* t 流几秒 */
  melt(t=2.4){if(!this._big()||this._gap('ml',.5))return;t=+t||2.4;this._p('ml',BSnd.G.ml,'w',{t:this._n(),r:2.4/Math.min(3.2,Math.max(1.8,t)),to:this.b.e,w:.14})}
  drop(k=.5){if(this._no('dr',.02))return;k=this._k(k);const i=this._bag('dr');this._p('dr',BSnd.G.dr*(.4+.6*k),'w',{t:this._n(),i,r:(1.3-.5*k)*this._hi('dr',i,.92,1.09),p:this._r(-.5,.5),w:.12})}
  lamp(i=0){if(this._no('lm',.05))return;i=this._i(i,0,24);this._p('lm',BSnd.G.lm,'l',{t:this._n(),r:Math.pow(2,Math.min(i,20)/12)*.84,p:this._r(-.2,.2),w:.24})}
  slide(){if(this._no('sl',.1))return;this._p('sl',BSnd.G.sl,'l',{t:this._n(),r:this._r(.94,1.06),w:.1})}
  pick(i=0){if(this._no('pk',.02))return;i=this._i(i,0,2);this._p('pk',BSnd.G.pk,'k',{t:this._n(),i,p:(i-1)*.36,w:.14})}
  peek(o=1){if(this._no('pe',.04))return;for(const v of this.V)if(v.k==='pe')v.stop(.04);this._p('pe',BSnd.G.pe*(o?1:.9),'k',{t:this._n(),i:o?0:1,r:this._r(.98,1.03),w:.12})}
  dip(){if(this._no('di',.2))return;this._p('di',BSnd.G.di,'k',{t:this._n(),r:this._r(.96,1.04),w:.16})}
  snap(){if(this._no('sn',.1))return;this._p('sn',BSnd.G.sn,'k',{t:this._n(),to:this.b.e,w:.16})}
  win(k=0){if(!this._big()||this._gap('wi',1))return;k=this._k(k)>.5?1:0;this.wn++;this._bo();this._off('tkgcmlwnu',.2);const e=this.b.e,H=BSnd.HIT.win,L=[[0,'ht',.7,{i:2,to:e}],[.13,'ht',.55,{i:1,to:e}],[.24,'ht',.7,{i:2,to:e}],[.33,'ht',.8,{i:1,r:1.1,to:e}],[.41,'ht',.95,{i:2,r:1.15,to:e}],[H-.003,'wn',.92+.08*k,{to:e,w:.2}]],q=k?[20,22,23,25,27,28,30,32,33,35,37,38]:[20,22,24,25,27,29,30,32,35];const Z=H+.34+.085*q.length;q.forEach((n,i)=>L.push([H+.12+.085*i,'cl',1.1+.3*i/q.length,{...this._zi(n),p:(i&1?.4:-.4),w:.26}]));L.push([Z,'ht',1.05,{i:2,r:1.1,to:e}],[Z,'wn',.3+.08*k,{r:1.4,e:.9,to:e,w:.2}],...[30,33,35].map(n=>[Z,'cl',1,{...this._zi(n),w:.3}]));this._pu(L)}
  rec(){if(!this._big()||this._gap('rq',1))return;this.wn++;const L=[];[25,27,28,30,32,35].forEach((n,i)=>L.push([[0,.09,.18,.27,.36,.5][i],'rr',.8+.08*i,{i:i>4?1:0,r:BSnd.P5(n)/1174.7,p:-.3+.12*i,to:this.b.e,w:.3}]));this._pu(L,'s')}
  ui(){if(this._no('ui',.03))return;this._p('tk',BSnd.G.tk,'k',{r:this._r(.96,1.04),w:.05})}
  card(){if(this._no('cd',.05))return;this._p('cd',BSnd.G.cd*this._r(.94,1.04),'k',{r:this._r(.98,1.03)})}
  swish(){if(this._no('si',.05))return;this.wn++;this._bo();this._off('tkqgchnmlowsu',.4);this._md(0,.6);this._p('sh',BSnd.G.sh,'k',{r:this._r(.96,1.05),w:.08})}
  draw(){if(this._no('dw',.1))return;this._off('k',.05);this._p('dw',BSnd.G.dw,'k',{to:this.b.e,w:.24})}
  /* 所有还在响的长音收掉（底不管） */
  rest(){this._ck();this.wn++;this._bo();this._off('tkqgchnmlowsu',.06);this._md(0,.5)}
  halt(){this._halt()}
  _halt(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of BSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.md=0;clearTimeout(this.tw)}
  /* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，最重的那一下会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of BSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  _wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.3);if(this.want&&this.ax0)this._am(1.2)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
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
    bank=function*(d,t0,M,gl=0,gt=.2,ch=0,ct=.4){const H=128,i0=t0*SR|0,N=d[0].length-i0,A=d[0],B=d[1]||new Float32Array(A.length);let z=0;for(const[f,a,T,ri,p,bf,bd]of M){if(f>SR*.45)continue;const n=min(N,T*1.25*SR|0),kd=exp(-6.9/T*H/SR),k2=exp(-2.8/T*H/SR),kr=exp(-H/SR/ri),jt=ch*min(1,f/1600),cn=max(gl?gt*6:0,ch?ct*5:0)*SR,q0=U(0,6.283),ph=U(0,6.283),g0=min(1,1-p),g1=min(1,1+p),cq=cos(p*1.2)*g1,sq=sin(p*1.2)*g1;let e=a*1e-3,x=cos(ph)*e,y=sin(ph)*e,D=.66,E=.34,K=1,c=0,s=0;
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
    ev=function*(K,ch,fd,q,f){const[N,L]=BSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
    /* 慢慢乱走，不会重复的抖：f 几赫以下 */
    roam=f=>{let a=0,b=0;const q=1-exp(-6.28318*f/1000),g=1.44/sqrt(q);return()=>{a+=(rn()-a)*q;b+=(a-b)*q;return b*g}},
    /* 很大的地方：声音在八条长短不同的路上来回撞，高音先被吃掉。rt 几秒散完，dm 高音吃掉多少 */
    hall=function*(s,sec,rt,dm=.24){const n=sec*SR|0,o=buf(sec,2),X=[1103,1361,1699,2039,2503,3001,3571,4177].map(v=>v*SR/32000|0),B=X.map(v=>new Float32Array(v)),p=new Int32Array(8),z=new Float32Array(8),w=new Float32Array(8),g=X.map(v=>pow(10,-3*v/SR/rt)),A=[[113,.6],[241,.6],[373,.58],[557,.56]].map(([v,q])=>({b:new Float32Array(v*SR/32000|0),i:0,q})),[L,Q]=o,m=s.length;
      for(let i=0;i<n;i++){let x=i<m?s[i]:0;for(let k=0;k<4;k++){const a=A[k],b=a.b,v=b[a.i],y=v-a.q*x;b[a.i]=x+a.q*y;if(++a.i>=b.length)a.i=0;x=y}let S=0;for(let k=0;k<8;k++){z[k]+=(B[k][p[k]]-z[k])*(1-dm);S+=w[k]=z[k]*g[k]}S*=.25;x*=.35;for(let k=0;k<8;k++){B[k][p[k]]=w[k]-S+x;if(++p[k]>=X[k])p[k]=0}
        L[i]=w[0]-w[2]+w[4]-w[6];Q[i]=w[1]-w[3]+w[5]-w[7];if((i&511)===511)yield}return o},
    /* 把 s 加进 d：从第 t 秒开始，左右各多大 */
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>2?s:s[h]||s[0],g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    return{SR,rn,U,buf,flt,mode,bank,burst,nw,skin,stick,sub,lvl,lim,end,ev,thud,seg,roam,hall,add}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 收尾：加很大的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*BSnd.fin(k,d,fd,q,th)}
  /* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
  static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=BSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=BSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
  /* 首尾接成一圈，听不到接口，左右一样大：只留 D 秒 */
  static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0),N=D*SR|0;for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=d.map(c=>{const r=c.slice(0,N);for(let i=N;i<c.length;i++)r[i-N]+=c[i];return r}),E=[];yield;for(const c of o){let s=1e-9;for(let i=0;i<N;i++){s+=c[i]*c[i];if((i&16383)===16383)yield}E.push(Math.sqrt(s))}for(const h of[0,1]){const g=Math.min(...E)/E[h],c=o[h];for(let i=0;i<N;i++){c[i]*=g;if((i&16383)===16383)yield}}return yield*k.lvl(o,0,N,0,.9,1.2)}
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
  static*zh(k,d,t,f,L=1,g=1,bt=1){const T0=2.15*Math.pow(220/f,.5)*L,M=[],w=1.05*Math.pow(f/220,.35)*bt;for(const[r,a,T]of BSnd.PT){const h=f*r,z=g*a*(r>2.2?.72:1)*(r>1.5?Math.pow(f/220,.42):1)*Math.exp(-h*h/6.2e7)*k.U(.96,1.04),q=w*(r<1.5?1:k.U(1.4,3)),s=.00015+.0004/r;M.push([h-q/2,z,T0*T,s,-.34,0,0],[h+q/2,z*.62*Math.pow(220/f,.35),T0*T*.96,s,.34,0,0])}yield*k.bank(d,t,M,.007,.03)}
  /* 「咕」：一大口东西滑下去，像一颗大水泡，音高从 f0 到 f1 */
  static gd(k,d,t,f0,f1,T,g,{p=0,h=[1,.75,.5,.28,.14],w=.4}={}){const SR=k.SR,n=T*SR|0,i0=t*SR|0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),r=f1/f0,{sin,pow}=Math;let ph=0;for(let i=0;i<n&&i0+i<d[0].length;i++){const u=i/n;ph+=6.28318*f0*pow(r,u)/SR;let y=0;for(let j=0;j<h.length;j++)y+=h[j]*sin(ph*(j+1)+j*.7);y*=pow(sin(3.14159*pow(u,w)),1.2)*.5;d[0][i0+i]+=y*gl;if(d[1])d[1][i0+i]+=y*gr}}
  /* 两片铜钹：碰上去会抖着再碰几下，高音糊成一片「锵」。T 几秒散完，f 低的那一头，n 几个音 */
  static*bo(k,d,t,T,f=430,n=220,g=.6,hs=1){const U=k.U,M=[];for(let i=0;i<n;i++){const F=f*Math.pow(13500/f,(i+U(0,1))/n),h=F/1000;M.push([F,g*U(.25,1)*.16*(h<1?.55+.45*h:1)/(1+Math.pow(h/7,3)*.6),T*U(.6,1.3)/(1+Math.pow(h/5,1.4)*.8),.0006+.004*U(0,1)*Math.min(1,h/3),U(-.7,.7),U(6,40),U(.1,.55)])}
    yield*k.bank(d,t,M,.012,.05,.02,.2);for(const p of[-.4,.4]){k.burst(d,t,T*.42,U(5700,6300),4200,.35,1.4*hs,{a:.003,p});yield}for(const[u,a]of[[0,1],[U(.004,.008),.7],[U(.011,.019),.5],[U(.024,.04),.34]]){k.nw(d,t+u,.00005,g*a);k.burst(d,t+u,.03,5600,3800,.45,1.3*g*a,{a:.0002});k.burst(d,t+u,.014,1800,1100,.7,g*a)}yield}
  /* 手的轻重不会一直一样：慢慢地（f1 赫）、快快地（f2 赫）各抖一点 */
  static*dou(k,d,f1,a1,f2,a2){const R=k.roam(f1),Q=k.roam(f2),n=d[0].length;let g=1;for(let i=0;i<n;i++){if(i%48===0)g+=(Math.exp(a1*R()+a2*Q())-g)*.7;for(const c of d)c[i]*=g;if((i&16383)===16383)yield}}
  /* 一片薄金、一口玉碗、一个小铃：M=[[几倍, 多大, 几秒]…]，每个音都是两个差一点点的，左右各一 */
  static*ying(k,d,t,f,M,g=1,w=.0016,at=.0003){for(const[r,a,T]of M){const h=f*r*k.U(.998,1.002);k.mode(d,t,h*(1-w),a*g*.5,T,{a:at,p:-.35});yield;k.mode(d,t,h*(1+w),a*g*.42,T*.94,{a:at,p:.35});yield}}
  /* 漆板：厚木头上了很多层漆，「嗒」。g 多重，r 高低 */
  static qi(k,d,t,g=1,r=1,p=0){const U=k.U;k.nw(d,t,.0003,.7*g,{p});k.burst(d,t,.008,1900,1000,.8,.8*g,{a:.0002,p});for(const[f,a,T]of[[186,.5,.09],[271,.9,.08],[402,1,.065],[589,.9,.05],[842,.65,.038],[1270,.4,.026],[1940,.25,.018]])k.mode(d,t,f*r*U(.975,1.025),a*g*.5,T,{a:.0005,p})}
  /* 印章落下来：一口很短的风，越来越急，碰到以前先静一下，那一下才重 */
  static*luoxia(k,d,H,g){for(const p of[-.25,.25])yield*BSnd.feng(k,d,0,H-.014,[[260,1100,1.6,g],[700,2600,1.4,g*.5]],x=>Math.pow(x,1.8)*Math.min(1,(1-x)*9),p)}
  /* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…]，两个音中间气不断；q 音准，bd 滑音多慢 */
  static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[720,1.5,1.5],[1080,2,.35],[1750,3,.3],[2650,2.4,2.1],[3700,2.6,2],[5700,2,1.2]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=a*(u<0?0:u>D?max(0,1-(u-D)/.05)*.7:min(1,.7+u/.02))*(1+.3*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
      e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
  /* 二胡：弓毛黏住弦又放开，一秒几百次；弦上的波在琴码和手指中间来回跑，蛇皮的琴筒嗡嗡地跟着响。F(t) 几赫，A(t) 弓走多快，P(t) 压多重（越小越重） */
  static*hu(k,T,F,A,P=()=>3){const SR=k.SR,N=1023,n=T*SR|0,o=new Float32Array(n),a=new Float32Array(N+1),b=new Float32Array(N+1),rd=(B,x)=>{const j=Math.floor(x),z=x-j;return B[j&N]*(1-z)+B[(j+1)&N]*z},B=[[300,2,.22],[470,3,.4],[860,3.5,1.5],[1330,4,1.7],[1980,4,1.2],[2800,3.5,1.5],[4300,3,.8]].map(([f,q,g])=>{const x=k.flt();x.set(f,q);return[x,g]}),J=k.roam(9),J2=k.roam(45);let z=0,D=100,v=0,sl=3,x1=0,y1=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;D=SR/(F(t)*(1+.0035*J()+.0012*J2()))-1.4;v=A(t)*(.03+.2*A(t))*(1+.05*J2());sl=P(t);if((i&2047)===2016)yield}
      z+=(rd(b,i-D*.13)-z)*.52;const br=-z*.965,nu=-rd(a,i-D*.87)*.997,dv=v*(1+.05*k.rn())-br-nu,q=Math.abs((dv+.001)*sl)+.75,w=dv*Math.min(1,1/(q*q*q*q));a[i&N]=br+w;b[i&N]=nu+w;const x=nu+w;y1=x-x1+.995*y1;x1=x;let y=y1*.1;for(const[X,g]of B)y+=X.bp(y1)*g;o[i]=y}return o}
  /* 大锣、大鼓、大钹一起的那一下：f 鼓多低，F 锣多高，L 锣响多久，c 钹多大、T 钹多久，s 最低那一层，g 鼓多重 */
  static*hong(k,sec,{f=56,F=1,L=.5,c=.6,T=1.8,s=.4,g=1,br=1.3,B=.6}={}){const n=x=>x[0].length,d=k.buf(sec,2),e=k.buf(Math.min(sec,1.4),2);yield*BSnd.gu(k,e,.001,f,.12,1.3,1.1);k.thud(e,.001,1.6,.95,.2);for(const[u,w,a]of[[0,.0008,1.6],[.0013,.0005,1.2],[.0036,.0014,1.3]])k.nw(e,.001+u,w,a);for(const p of[-.35,.35]){k.burst(e,.001,.05,3400,1700,.55,2,{a:.0002,p});k.burst(e,.001,.18,1250,600,.55,3,{a:.0005,p})}yield*k.lvl(e,0,n(e),.4*k.SR|0,.95,2.6);
    yield*k.bank(d,.001,BSnd.luo(k,F,{B,L,n:120,br}),.015,.09,.012,.2);yield*k.lvl(d,0,n(d),0,.8);yield*k.add(d,e,0,.85*g);if(c){const q=k.buf(Math.min(sec,T*1.2),2);yield*BSnd.bo(k,q,.001,T,430,170,.8,1.2);yield*k.lvl(q,0,n(q),.3*k.SR|0,.9);yield*k.add(d,q,.0015,c)}if(s)yield*k.sub(d,.001,1.2,42,60,.07,2,.3,.0015,s);return d}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 画堂：木头梁柱、格子门、砖地，不大不小，暖暖的 */
    *ir(k){const sr=k.SR,T=1.7,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*4200/sr),p=1-exp(-6.28*230/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q*(.35+.65*exp(-t*2.6));a+=(b-a)*p;c[i]=(b-a)*exp(-t*3.9)*(1-exp(-t/.035))*.34;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.0097,.8],[.0173,.55],[.0291,.45],[.0437,.32],[.067,.24]]:[[.0083,.8],[.0201,.55],[.0317,.42],[.0479,.34],[.073,.22]]){const i0=t*sr|0,w=sr*.0009;let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*.5;c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 笔碰到板子，湿湿的一点 */
    *dt(k){const U=k.U;return yield*k.ev('dt',1,.02,1.2,function*(d,t,s){k.burst(d,t,.006,1500,800,.9,.8,{a:.0004});k.burst(d,t+.002,.018,900,520,1.2,.7,{a:.0012});k.mode(d,t,U(240,300),.4,.035,{gl:.3,gt:.01,a:.0008});k.mode(d,t,U(520,640),.4,.025,{gl:-.25,gt:.012,a:.0008});k.mode(d,t+U(.012,.022),U(1100,1900),U(.12,.24),.016,{gl:-.4,gt:.01,a:.0015});yield})},
    /* 笔毛的尖：几百根硬毛各自黏住、弹开，一粒一粒像细沙；整支笔还会一顿一顿地轻轻跳 */
    *ba(k){const D=2.3,d=k.buf(2.7,2);for(const p of[-.5,.05,.5])yield*BSnd.feng(k,d,0,2.7,[[2500,2500,1.2,.44,1.1],[4200,4200,1.2,.4,1.4],[7000,7000,1.1,.2,2]],()=>1,p);yield*BSnd.dou(k,d,15,.4,46,.34);return yield*BSnd.quan(k,d,D)},
    /* 笔肚：吸饱了漆，又厚又软，压着板子推过去 */
    *bb(k){const D=2.7,d=k.buf(3.1,2);for(const p of[-.35,.35])yield*BSnd.feng(k,d,0,3.1,[[400,400,1.5,.5,1.8],[740,740,1.6,.5,1.4],[1300,1300,1.5,.34,1.2]],()=>1,p);yield*BSnd.dou(k,d,9,.34,31,.36);return yield*BSnd.quan(k,d,D)},
    /* 湿：漆黏住笔毛，一点一点拉开、破掉。小的很多，大的很少 */
    *bc(k){const U=k.U,D=2.9,d=k.buf(3.2,2);let t=.01,z=0;while(t<3.1){const g=.1+.85*pow(U(0,1),3),f=U(620,2300)*pow(g,-.25),p=U(-.7,.7);k.mode(d,t,f,g,U(.008,.026),{gl:U(-.5,-.2),gt:.01,a:.0016,p});if(g>.3)k.burst(d,t,.005,f*1.7,f,1.4,g*.6,{a:.0008,p});t+=U(.2,1.8)/85;if(++z%14===0)yield}return yield*BSnd.quan(k,d,D)},
    /* 小木鱼：整块硬木挖空，开一条缝。0、1 平常的「笃、嗒」；2、3 最后五下用的，敲得更硬，木头更响 */
    *mu(k){return yield*k.ev('mu',1,.03,2,function*(d,t,s){const h=s>1?1.5:1,L=s===2?1.7:1;k.nw(d,t,.00022/h,.8*h);k.burst(d,t,.005,2500*h,1400,.8,.7*h,{a:.0001});k.burst(d,t,.035*L,740,690,5,.9,{a:.0005});for(const[f,a,T]of[[738,1,.065],[781,.55,.055],[1395,.55*h,.032],[1610,.3*h,.026],[2240,.3*h,.02],[3420,.2*h,.012],[384,.5,.045]])k.mode(d,t,f*k.U(.996,1.004),a*.55,T*L,{a:.0003,gl:.03,gt:.006});yield})},
    /* 心跳：蒙着布的小鼓。0「咚」1「咚」轻一点，2 最后五下用的，槌硬、鼓身响 */
    *ht(k){return yield*k.ev('ht',1,.1,2.7,function*(d,t,s){yield*k.skin(d,t,[84,96,92][s],[.12,.2,.14][s],1,[.42,.34,.6][s],[420,460,820][s],{b:[1.6,1.6,2.4][s]});k.burst(d,t,.05,620,360,.8,1,{a:.001});if(s===2){k.nw(d,t,.0008,.8);k.burst(d,t,.014,1700,900,.7,.8,{a:.0003});for(const[f,a,T]of[[232,1,.2],[331,1,.17],[478,.9,.13],[690,.6,.09]])k.mode(d,t,f,a*.5,T,{gl:.1,gt:.014,a:.0008})}yield})},
    /* 磬：一片青铜，亮，长 */
    *qi(k){const d=k.buf(3.1,2);yield*BSnd.ying(k,d,.001,1174.7,[[1,1,3.3],[2.02,.45,1.7],[2.83,.6,1],[4.25,.4,.5],[5.65,.28,.28],[7.9,.18,.14],[.5,.22,1.9]],1,.0009);k.nw(d,.001,.0002,.6);k.burst(d,.001,.006,5200,3400,.8,.5,{a:.0001});return yield*k.end(d,.9,1.2)},
    /* 金器出来的那一声锣：中等大小，先「哐」，再一层一层亮起来 */
    *gg(k){const d=k.buf(2.7,2);yield*k.bank(d,.001,BSnd.luo(k,1.5,{B:.8,L:.4,n:110,br:1.15}),.03,.1,.012,.2);yield*k.lvl(d,0,d[0].length,0,.8);k.nw(d,.001,.0011,.7);k.burst(d,.001,.035,1100,560,.7,1,{a:.0004});k.thud(d,.001,.5,1.3,.09);return yield*BSnd.fin(k,d,1.2,1.6,.6)},
    /* 金水：烧红的金子沿着线浇下去。底下是滚的金水，上面「嘶」是一粒一粒炸开的，中间有一条被烧得发亮的金属在唱，越跑越高；后面冷下来，金线一缩一缩「叮叮咯咯」。1.25 秒收住 */
    *gf(k){const U=k.U,d=k.buf(1.7,2),T=1.25,E=x=>min(1,x*22)*min(1,(1-x)*22),e=x=>E(x)*(.36+.64*pow(x,1.2))*(x>.8?1-.9*(x-.8):1),b=x=>E(x)*(1-.45*x);for(const p of[-.45,.45])yield*BSnd.feng(k,d,0,T,[[2900,6400,1.1,.42,.8],[6200,11500,1.2,.26,1.2]],e,p);for(const p of[-.25,.25])yield*BSnd.feng(k,d,0,T,[[300,700,1.5,.42,1.1],[640,1500,1.7,.3,1]],b,p);yield*BSnd.dou(k,d,13,.26,38,.22);
      for(const[f,q,g]of[[540,9,.18],[795,12,.15],[1130,14,.13],[1510,15,.1],[2060,16,.07]])for(const p of[-.3,.3])yield*BSnd.feng(k,d,0,T,[[f*(1+p*.008),f*3.3,q,g]],e,p);
      let t=.2,z=0;while(t<1.36){const x=t/T,g=(.22+.75*pow(U(0,1),2))*min(1,x*1.5)*(x>1?.45:1),p=U(-.75,.75);if(U(0,1)<.62)yield*BSnd.ying(k,d,t,U(2300,5200),[[1,1,U(.08,.26)],[1.62,.5,.08],[2.7,.3,.04]],g,.002,.0001);else{k.mode(d,t,U(620,1250),g*1.1,.022,{a:.0003,gl:.2,gt:.006,p});k.burst(d,t,.004,2600,1500,.9,g*.7,{a:.0001,p})}k.nw(d,t,.00005,g*.6,{p});t+=U(.3,1.7)/(7+17*x*x);if(++z%4===0)yield}return yield*BSnd.fin(k,d,.2,1.2,.62)},
    /* 玻璃釉滴进金格子：一颗水珠「叮」，跟着青铜钟身「咚」。九口编钟，从低到高 */
    *cl(k){const U=k.U;return yield*k.ev('cl',2,.2,1.15,function*(d,t,s){const f=BSnd.P5(12+3*s);yield*BSnd.zh(k,d,t,f,.42*pow(f/523,.22),1,1.2);k.nw(d,t,.00016,.5);k.burst(d,t,.006,2600,1500,.8,.6,{a:.0002});k.mode(d,t,U(1500,2000),.42,.03,{gl:-.42,gt:.012,a:.0008});k.mode(d,t+.018,U(900,1200),.24,.03,{gl:-.42,gt:.014,a:.001,p:U(-.4,.4)});for(const h of[3320,4590,6480])k.mode(d,t,h*U(.97,1.03),.2,.14,{a:.0002,p:U(-.5,.5)});yield})},
    /* 整块底铺成珐琅：厚厚的玻璃釉从中间流开。低低的「嗡」一层一层往上打开（像湿手指在碗边转），铺满的那一下最亮，几片编磬 */
    *fd(k){const U=k.U,d=k.buf(1.9,2),H=.575,T=1.5;for(const[r,a,q]of[[1,1.2,80],[1.5,1.05,95],[2,1.5,110],[3,1.45,125],[4,1.2,135],[5,.8,140],[6,.65,150],[8,.45,160]])for(const p of[-.55,.55])yield*BSnd.feng(k,d,0,T,[[130.8*r*(1+p*.004),130.8*r*(1+p*.004),q,a*.3]],x=>{const t=x*T,o=min(1,max(0,t/H*2.6-r*.21));return o*o*(t<H?.2+.8*pow(t/H,2.2):exp((H-t)*4.5))},p);
      for(const p of[-.5,.5])yield*BSnd.feng(k,d,0,H+.08,[[260,900,1.6,.26,1.1],[700,3000,1.7,.2,1.2]],x=>pow(x,1.5)*min(1,(1-x)*8),p);for(let i=0;i<18;i++){const x=U(.08,1);BSnd.gd(k,d,H*x,U(240,420),U(480,900),U(.03,.06),.3*x,{p:U(-.7,.7)});if(i%3===2)yield}for(const[f,g,u]of[[784,.7,0],[1046.5,1,.004],[1568,.7,.012],[2093,.45,.03]]){yield*BSnd.ying(k,d,H+u,f,[[1,.9,.75],[1.52,.35,.4],[2.31,.4,.3],[3.6,.3,.16],[5.2,.2,.08]],.62*g,.0012,.0006);k.nw(d,H+u,.0002,.3*g);yield}return yield*BSnd.fin(k,d,.6,1.3,.62)},
    /* 一道光扫过去：一排很薄的小金片，指头从左到右轻轻抹过，一片还没停，下一片又响了 */
    *hn(k){const U=k.U,d=k.buf(1.05,2);for(let i=0;i<26;i++){const x=(i+U(-.3,.3)+.3)/26,t=.004+.44*pow(max(0,x),.9),f=2500*pow(3.1,x)*U(.95,1.05),g=(.25+.75*sin(3.14*pow(min(1,max(0,x)),.75)))*U(.4,1),p=-.75+1.5*x;for(const[r,a,T]of[[1,1,.34],[1.004,.6,.3],[2.76,.34,.12],[1.51,.2,.16]])if(f*r<15e3)k.mode(d,t,f*r,g*a*.4,T*U(.6,1.2),{a:.0016,p,c:i&1});k.burst(d,t,.004,7500,5200,.9,g*.16,{a:.0004,p});if(i%3===2)yield}for(const p of[-.4,.4])yield*BSnd.feng(k,d,0,.5,[[5200,10500,1.6,.13,1.2]],x=>pow(sin(3.1416*pow(x,.8)),1.3),p);return yield*k.end(d,.35,1.1)},
    /* 盖章「猜对了」：几斤重的玉印压在漆木上「咚」，铜钹轻轻一「锵」 */
    *s0(k){const H=BSnd.HIT.seal-.002,d=k.buf(1.7,2),e=k.buf(.9,2),c=k.buf(1.3,2),n=x=>x[0].length;yield*BSnd.gu(k,e,.001,72,.14,1,.85);for(const[f,a,T]of[[214,1,.3],[318,1.1,.26],[463,1,.2],[671,.7,.14]])k.mode(e,.001,f,a*.8,T,{gl:.08,gt:.015,a:.0008});k.thud(e,.001,1.4,1.05,.13);BSnd.qi(k,e,.001,1.6,.75);k.burst(e,.001,.09,900,420,.6,1.8,{a:.0004});yield*k.lvl(e,0,n(e),.3*k.SR|0,.95,2.8);yield*BSnd.bo(k,c,.001,1,560,120,.6,1);yield*k.lvl(c,0,n(c),.4*k.SR|0,.9,1.2);yield*k.add(e,c,.004,.45);yield*BSnd.luoxia(k,d,H,.09);yield*k.add(d,e,H,1);yield*k.add(d,c.map(x=>x.subarray(n(e))),H+.904,.45);yield*k.sub(d,H,.4,54,44,.04,1.5,.12,.0015,.24);return yield*BSnd.fin(k,d,.6,1.6,.54)},
    /* 盖章「神笔」：大鼓、大锣、大钹、几口最大的编钟同一下，全场最重 */
    *s1(k){const H=BSnd.HIT.seal-.002,d=k.buf(3.5,2),e=yield*BSnd.hong(k,3.3,{f:54,F:1,L:.5,c:.95,T:2,s:.35});const M=[];for(const[f,a,T]of[[130.8,1,2.6],[196,1.1,2.5],[261.6,1.2,2.3],[392,1.1,2],[523.3,1,1.7],[784,.7,1.3],[1046.5,.5,1],[1568,.3,.7]])for(const s of[-1,1])M.push([f*(1+s*.0016),a*.2,T,.003,s*.6,0,0]);yield*k.bank(e,.001,M,.01,.06);yield*BSnd.luoxia(k,d,H,.1);yield*k.add(d,e,H,1);return yield*BSnd.dian(k,d,.16,2.4,1.2,2.3,.56)},
    /* 盖章「天书」：章刻反了似的，闷闷一声空木头「笃」，再滑稽地弹两下，越弹越高 */
    *s2(k){const H=BSnd.HIT.seal-.002,d=k.buf(.95,2),e=k.buf(.75);for(const[u,g,r]of[[0,1,1],[.15,.42,1.19],[.245,.2,1.33]]){k.nw(e,u+.001,.0011,.5*g);k.burst(e,u+.001,.035,500,290,.9,1.2*g,{a:.0008});for(const[f,a,T]of[[188,1,.2],[281,1,.17],[412,1,.14],[596,.7,.09],[905,.34,.05]])k.mode(e,u+.001,f*r,a*g*.7,T,{gl:.24,gt:.028,a:.0012});yield}yield*k.lvl(e,0,e[0].length,.1*k.SR|0,.95,2.2);yield*BSnd.luoxia(k,d,H,.09);yield*k.add(d,e,H,1);return yield*BSnd.fin(k,d,.2,1.3,.62)},
    /* 点睛：笔尖「嗒」，小铃「叮」。右眼高五度 */
    *ey(k){return yield*k.ev('ey',2,.16,1.2,function*(d,t,s){k.nw(d,t,.0002,.7);k.burst(d,t,.006,2100,1200,.9,.8,{a:.0002});k.mode(d,t,520,.4,.03,{a:.0005});yield*BSnd.ying(k,d,t+.012,s?2349.3:1568,[[1,1,.42],[2.02,.3,.24],[2.74,.5,.2],[4.1,.3,.12],[5.6,.18,.07]],.9,.0016);yield})},
    /* 唢呐「叭—啦！」：先吹起来再放舌头，一开口就响；哨片沙沙地跟着抖；「啦」往上冲过了头再掉回来一点点，最后歪一下。后面还有一支小声的，音不太准 */
    *wk(k){const SR=k.SR,d=k.buf(.62,2),P=.075,a=P*SR|0,n=.5*SR|0;for(const[q,dt,g,p]of[[1,0,1,-.12],[1.013,.011,.3,.4]]){const y=yield*BSnd.suo(k,P+.52,[[0,P+.125+dt,587*q,587*q,1.12],[P+.148+dt,.075,916*q,610*q,1.2],[P+.223+dt,.17,880*q,916*q,1.15],[P+.393+dt,.09,815*q,880*q,1.08]],1,.014),X=k.flt(),Y=k.flt();X.set(3300,.9);Y.set(1500,.8);let m=1e-9,v=0;for(const s of y)m=max(m,abs(s));
        for(let i=0;i<n;i++){const t=i/SR,s=y[a+i]/m;v+=(abs(s)-v)*.02;const c=min(1,i/70)*(t<dt?0:1)*(t>.118+dt&&t<.15+dt?.25+.75*max(0,1-(t-.118-dt)/.006)+.75*max(0,(t-.144-dt)/.006):1)*min(1,max(0,.47-t)/.035),r=(X.bp(k.rn())*2.6+Y.bp(k.rn())*1.3)*(.05+.5*abs(s))*v,z=(s+r)*c*g;d[0][i]+=z*min(1,1-p);d[1][i]+=z*min(1,1+p);if((i&1023)===1023)yield}yield}
      k.burst(d,.001,.012,1700,1100,1,.35,{a:.0006});k.burst(d,.148,.014,2300,1400,1,.4,{a:.0008});return yield*BSnd.fin(k,d,.06,1.3,.66)},
    /* 狮子鼓：照 BEAT 一下一下打。大鼓打全部，钹在重拍「锵」、轻拍夹住「嚓」，大锣在每一句的头，空的地方小锣「台~」往上翘，像在逗你。最后一下全部一起「锵！」，再一把抓住 */
    *mg(k){const U=k.U,SR=k.SR,d=k.buf(4.3,2),B=BSnd.BEAT,n=x=>x[0].length,cy=k.buf(.8,2),cs=k.buf(.3,2),go=k.buf(.9,2),ta=k.buf(.5,2);yield*BSnd.bo(k,cy,.001,.62,430,130,.8,1.1);yield*k.lvl(cy,0,n(cy),.2*SR|0,.9,1.4);yield*BSnd.bo(k,cs,.001,.16,520,90,.8);yield*k.lvl(cs,0,n(cs),.05*SR|0,.9,1.4);yield*k.bank(go,.001,BSnd.luo(k,2.2,{B:.25,L:.13,n:80,br:1.1}),.05,.09,.012);yield*k.lvl(go,0,n(go),.2*SR|0,.9,1.4);
      for(const[r,a,T]of[[1,1,.34],[1.52,.6,.26],[2.03,.6,.24],[2.61,.7,.2],[3.3,.45,.15],[4.4,.3,.1]]){for(const p of[-.3,.3])k.mode(ta,.001,640*r*(1+p*.006),a*.5,T,{gl:-.1,gt:.07,a:.0005,p});yield}k.nw(ta,.001,.0003,.8);k.burst(ta,.001,.01,2600,1500,.8,.8,{a:.0002});yield*k.lvl(ta,0,n(ta),.1*SR|0,.9,1.2);
      for(let i=0;i<12;i++){const t=.002+B[i],D=i%4===0,W=i%4===3,e=k.buf(.6,2);yield*BSnd.gu(k,e,.001,D?70:W?80:[0,96,104][i%4],D?.13:W?.16:.3,D?1.1:W?1:.75,D?.75:.45,D?0:i&1?-.16:.16);yield*k.lvl(e,0,n(e),.15*SR|0,.95,2);yield*k.add(d,e,t,(D?.48:W?.48:.4)*(i===10?1.12:1));yield*k.add(d,D?cy:cs,t,D?.3:W?.35:.21);if(D)yield*k.add(d,go,t,.27)}
      for(const[t,g,r]of[[.9,.3],[1.98,.33],[2.88,.37]])yield*k.add(d,ta,t+.002,g);for(const t of[.18,1.26,2.34+.09,2.97]){const f=U(620,720);k.nw(d,t,.0001,.5);for(const[x,a,T]of[[1,.5,.03],[1.57,.5,.026],[2.31,.4,.02],[3.3,.25,.014]])k.mode(d,t,f*x,a*.7,T,{a:.0002,p:.3})}yield;
      const L=yield*BSnd.hong(k,1.2,{f:58,F:1.7,L:.3,c:.9,T:1.4,s:.25,br:1.5,B:.3}),a=.4*SR|0,w=.09*SR|0;for(const c of L){for(let i=a;i<c.length;i++){c[i]*=i<a+w?max(.07,1-(i-a)/w):.07*exp((a+w-i)/SR/.2);if((i&8191)===0)yield}yield}yield*k.add(d,L,.002+B[12],1.25);yield*k.lvl(d,0,n(d),0,1,1.5);yield*k.lim(d,.56,.07);return yield*k.end(d,.5)},
    /* 金箔满天飞：比纸还薄的金片，翻一下「沙」、碰一下「叮」，一阵先密后疏 */
    *lf(k){const U=k.U,d=k.buf(1.75,2);for(let i=0;i<150;i++){const t=.01+1.4*pow(U(0,1),1.35),w=1-.65*t/1.4,g=.07+.5*pow(U(0,1),2.4),p=U(-.95,.95);if(i%5<2){const f=U(4300,9800),q=g*w*min(1,t*12);k.nw(d,t,.00003,q*.5,{p});k.mode(d,t,f,q,U(.03,.14),{a:.0001,p,c:i&1});if(f*1.52<15e3)k.mode(d,t,f*1.52,q*.5,U(.02,.06),{a:.0001,p})}else{const q=g*w*min(1,t*12),f=U(3600,8800);for(let j=0;j<2+i%3;j++)k.burst(d,t+j*U(.004,.012),U(.002,.007),f*U(.9,1.1),f*.7,1.6,q*.8*pow(.7,j),{a:.0003,p})}if(i%9===8)yield}for(const p of[-.6,.6])yield*BSnd.feng(k,d,0,1.45,[[4600,6800,1.2,.12,.8]],x=>min(1,x*9)*pow(1-x,1.2),p);return yield*k.end(d,.35,1.2)},
    /* 湿布抹过漆板「唰——」：先压下去，水在布和漆中间挤出来，抹到底布皱一下；漆太滑，中间会很小声地「吱」 */
    *wp(k){const U=k.U;return yield*k.ev('wp',2,.05,1.3,function*(d,t,s){const e=x=>min(1,x*16)*pow(1-x,.7)*(1+.5*sin(3.14*x));for(const p of[-.4,.4]){yield*BSnd.feng(k,d,0,.36,[[2600,1300,1.1,.5,1.1],[4600,2600,1.2,.34,1.5]],e,p);yield*BSnd.feng(k,d,0,.33,[[620,380,1.5,.44,1.2]],x=>pow(1-x,.8)*min(1,x*30),p)}yield*BSnd.dou(k,d,20,.4,60,.3);for(let i=0;i<20;i++){const u=.01+.33*U(0,1);k.mode(d,u,U(700,2100),U(.08,.4)*(1-u*2),U(.01,.025),{gl:U(-.5,-.25),gt:.01,a:.0014,p:U(-.6,.6)})}yield;
        yield*k.stick(d,.05,.2,x=>(s?610:540)*(1+.35*x),x=>.5*pow(sin(3.1416*x),2),[[1180,14,.5],[1830,16,.35],[2700,16,.2]],{j:.05,up:1.3});k.burst(d,.335,.03,900,1700,1.4,.4,{a:.01});yield})},
    /* 破锣：裂了一条缝，「铛」一声很快就哑，裂口还在颤 */
    *ou(k){const U=k.U,d=k.buf(.85,2),M=[];for(const[f,a]of[[171,.8],[238,1],[317,1],[392,.9],[461,.95],[583,.9],[741,.8],[912,.7],[1180,.6],[1490,.5],[1930,.42],[2480,.34],[3300,.24]])for(const s of[-1,1])M.push([f*(1+s*U(.004,.013)),a*.5,.62/(1+f/2600),.0012+f*1e-6,s*.35,U(20,70),U(.2,.6)]);yield*k.bank(d,.002,M,.05,.16,.02,.3);const e=k.buf(.85,2);k.nw(d,.002,.0006,1);k.burst(d,.002,.02,1700,900,.7,1.3,{a:.0002});k.thud(d,.002,.8,1,.1);yield;for(let i=0;i<26;i++){const u=.012+i*.0135*U(.9,1.1);k.burst(d,.002+u,.007,U(1500,3000),1200,1.4,.7*exp(-u/.16),{a:.0003,p:U(-.4,.4)})}for(const c of d)for(let i=0,n=c.length;i<n;i++){const t=i/k.SR;c[i]*=t<.3?1:max(0,1-(t-.3)/.17)}yield;return yield*BSnd.fin(k,d,.02,1.9,.6)},
    /* 金漆往下流：很稠，「咕……噜……」一颗比一颗慢、比一颗低，「噜」的时候舌头会抖；二胡「呜——嗡」一声往下掉，叹一口气 */
    *ml(k){const S=k.seg,U=k.U,d=k.buf(2.9,2),m=k.buf(2.9,2);let t=.02,g=.1;for(let i=0;i<8;i++){const x=i/7,p=U(-.4,.4);BSnd.gd(k,m,t,U(170,200)*(1-.25*x),U(330,380)*(1-.35*x),.06+.03*x,.5,{p,h:[1,.75,.42,.2,.08]});yield;const u=t+.07+.04*x,r=26-9*x,h=i>6?0:3+(x*2|0);for(let j=0;j<h;j++){BSnd.gd(k,m,u+j/r,U(330,360)*(1-.38*x)*(1-.06*j),U(200,220)*(1-.36*x)*(1-.06*j),.9/r,.5*(1-.12*j),{p,w:.5,h:[1,.8,.46,.22,.1]});yield}t=u+h/r+g;g*=1.13;yield}for(const p of[-.4,.4])yield*BSnd.feng(k,m,0,2.4,[[1100,340,1.4,.2,1.1],[460,190,1.6,.24,1.2]],x=>pow(sin(3.1416*pow(x,.6)),.8),p);yield*k.lvl(m,0,m[0].length,0,.9,1.2);yield*k.add(d,m,0,.8);
      const F=S([[0,400],[.1,466],[.2,494],[.52,490],[.8,440],[1.15,370],[1.5,311],[1.85,268],[2.15,247],[2.45,233]]),y=yield*BSnd.hu(k,2.5,t=>F(t)*(1+min(1,max(0,t-.12)/.3)*(.016+.012*t)*sin(6.283*(6-.55*t)*t)),S([[0,.2],[.06,.68],[.3,.8],[.9,.72],[1.6,.64],[2.1,.55],[2.4,0]]),()=>2.1);yield*k.lvl([y],0,y.length,0,1);yield*k.add(d,[y],.05,.74,.62);return yield*BSnd.fin(k,d,.35,1.2,.62)},
    /* 一滴漆掉在地上：湿的、重的 */
    *dr(k){const U=k.U;return yield*k.ev('dr',1,.06,1.6,function*(d,t,s){k.nw(d,t,.0006,.6);k.burst(d,t,.02,U(900,1500),480,.8,1.2,{a:.0004});k.burst(d,t+.003,.05,520,300,.9,.8,{a:.001});k.mode(d,t,U(170,230),.6,.07,{gl:.4,gt:.015,a:.0008});k.mode(d,t,U(340,460),.6,.05,{gl:.3,gt:.012,a:.0008});for(let i=0;i<3+s%3;i++)k.mode(d,t+U(.012,.09),U(800,2300),U(.12,.4),U(.012,.03),{gl:-.45,gt:.012,a:.0012});yield})},
    /* 赢：跟神笔同一家，锣小一点、亮一点 */
    *wn(k){const d=yield*BSnd.hong(k,3.2,{f:60,F:1.25,L:.45,c:.75,T:1.7,s:.2,br:1.5});return yield*BSnd.dian(k,d,.15,2.1,1.1,2,.57)},
    /* 三块厚金牌扣在漆板上，「嗒」 */
    *pk(k){const U=k.U;return yield*k.ev('pk',2,.1,1.5,function*(d,t,s){const f=[610,724,858][s];for(const[u,g]of[[0,1],[.052,.3],[.081,.12]]){BSnd.qi(k,d,t+u,g,1+.06*s);for(const[r,a,T]of[[1,.7,.2],[1.51,.5,.15],[2.36,.6,.16],[3.42,.45,.12],[4.7,.3,.08],[6.3,.18,.05]])k.mode(d,t+u,f*r*U(.99,1.01),a*g*.42,T,{a:.0002,p:U(-.3,.3)});yield}})},
    /* 0 薄金片翻过来「唰、铮」；1 扣回去「嗒」 */
    *pe(k){const U=k.U;return yield*k.ev('pe',2,.12,1.2,function*(d,t,s){if(s){BSnd.qi(k,d,t,.9,1.12);for(const[f,a,T]of[[1420,.4,.07],[2250,.35,.06],[3380,.25,.05]])k.mode(d,t,f*U(.98,1.02),a,T,{a:.0002});yield;return}for(const p of[-.3,.3])yield*BSnd.feng(k,d,0,.11,[[1500,5200,1.4,.4],[3000,8000,1.3,.2]],x=>pow(x,.8)*min(1,(1-x)*8),p);const h=.098;k.nw(d,h,.00008,.5);for(const[r,a,T]of[[1,.8,.32],[1.57,.6,.26],[2.41,.6,.24],[3.6,.4,.18],[5.1,.26,.1]])for(const p of[-.4,.4])k.mode(d,h,1760*r*(1+p*.006),a*.4,T,{gl:.035,gt:.05,a:.0004,p});yield})},
    /* 笔毛进碗「咕」，提起来滴一滴，玉碗轻轻一响 */
    *di(k){const U=k.U,d=k.buf(1.15,2);BSnd.gd(k,d,.004,210,430,.06,.7,{h:[1,.5,.2,.08]});yield;BSnd.gd(k,d,.062,390,190,.14,.9,{w:.3,h:[1,.5,.2,.08]});yield;k.burst(d,.02,.09,900,480,1,.5,{a:.01});yield;for(let i=0;i<7;i++)k.mode(d,.1+U(0,.2),U(700,1700),U(.06,.16),.025,{gl:-.4,gt:.014,a:.002,p:U(-.4,.4)});const h=.41;k.mode(d,h,980,.42,.05,{gl:-.42,gt:.018,a:.0014});k.mode(d,h+.03,1500,.16,.04,{gl:-.4,gt:.014,a:.001});yield;yield*BSnd.ying(k,d,h+.004,1318.5,[[1,.5,.6],[2.71,.34,.3],[5.1,.16,.12]],.7,.002);return yield*k.end(d,.35,1.2)},
    /* 开灯「嗒」，铜罩子轻轻「嗡」一下 */
    *lm(k){return yield*k.ev('lm',2,.2,1.1,function*(d,t){k.nw(d,t,.0002,.8);k.burst(d,t,.007,2400,1400,.8,.8,{a:.0001});for(const[f,a,T]of[[430,.5,.04],[910,.5,.03]])k.mode(d,t,f,a*.7,T,{a:.0004});yield*BSnd.ying(k,d,t+.004,659.3,[[1,.5,.6],[2.01,.3,.42],[2.9,.24,.3],[4.6,.12,.14]],.6,.003,.004);yield})},
    /* 镜头滑过去：展厅里一口很轻的风，从左边到右边 */
    *sl(k){const d=k.buf(.72,2);for(const p of[-.6,.6])yield*BSnd.feng(k,d,p<0?0:.06,.52,[[340,760,1.2,.5],[820,1500,1.2,.3],[2100,3000,1,.09]],x=>pow(sin(3.1416*pow(x,.62)),1.7),p);return yield*k.end(d,.08)},
    /* 清脆的小印章 */
    *sn(k){const d=k.buf(.4,2);BSnd.qi(k,d,.001,1.2,1.2);k.nw(d,.001,.00015,1);k.burst(d,.001,.005,3600,2200,.8,1,{a:.0001});for(const[f,a,T]of[[1330,.5,.05],[2140,.4,.04],[3260,.28,.03]])k.mode(d,.001,f,a,T,{a:.0002});return yield*k.end(d,.12,1.5)},
    /* 一声干净的磬，几片金箔 */
    *dn(k){const U=k.U,d=k.buf(1.25,2);yield*BSnd.ying(k,d,.001,1046.5,[[1,1,1.1],[2.02,.4,.6],[2.83,.5,.45],[4.25,.3,.25],[5.7,.18,.14]],.9,.0012);yield;for(let i=0;i<26;i++){const t=.05+.55*U(0,1);k.mode(d,t,U(4200,9800),U(.05,.17)*(1-t),U(.03,.1),{a:.0001,p:U(-.8,.8)})}k.nw(d,.001,.0002,.4);return yield*k.end(d,.4,1.1)},
    /* 很远的风铃，一点点空气 */
    *aw(k){const U=k.U,D=11.3,d=k.buf(12,2),m=new Float32Array(12*k.SR);let t=.4;const N=[25,27,28,30,32];while(t<11.2){const g=U(.15,.6),f=BSnd.P5(N[U(0,5)|0])*U(.996,1.004);for(const[r,a,T]of[[1,1,1.6],[2.74,.5,.7],[5.2,.2,.25]])if(f*r<1e4)k.mode([m],t,f*r,a*g*.5,T,{a:.002});t+=U(0,1)<.4?U(.12,.4):U(1,3);yield}yield*k.add(d,yield*k.hall(m,12,2.4,.4),0,1.6);yield*k.add(d,yield*BSnd.kong(k,12,[[300,1,.5,.2,.8],[900,1.2,.16,.2,.8]],.5),0,.5);return yield*BSnd.quan(k,d,D)},
    /* 宫灯轻轻晃，木头偶尔一声 */
    *al(k){const U=k.U,D=13.7,d=k.buf(14.3,2);let t=.6;while(t<13.4){const p=U(-.7,.7),g=U(.3,.9);if(U(0,1)<.6)yield*k.stick(d,t,U(.25,.5),x=>18+16*sin(3.14*x),x=>g*.5*sin(3.1416*x),[[640,9,1],[980,10,.7],[1570,12,.4]].map(([f,q,a])=>[f*U(.9,1.15),q,a]),{j:.3,p});else BSnd.qi(k,d,t,.3*g,U(.8,1.2),p);t+=U(1.2,3.6);yield}return yield*BSnd.quan(k,d,D)},
    /* 按钮：小小一片玉 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.1,function*(d,t){k.nw(d,t,.00012,.5);k.burst(d,t,.004,3000,2000,.8,.5,{a:.0001});for(const[f,a,T]of[[1180,.9,.03],[1930,.7,.034],[2870,.5,.028],[4300,.3,.02]])k.mode(d,t,f*U(.975,1.025),a*.45,T,{a:.0002});k.burst(d,t,.01,700,460,.9,.4,{a:.0004})})},
    /* 名字牌放在漆桌上 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.08,1.4,function*(d,t){for(const[u,g]of[[0,1],[U(.045,.06),.3]]){BSnd.qi(k,d,t+u,g,1.3);yield}})},
    /* 图存好了 */
    *dw(k){const d=k.buf(1.2,2);BSnd.qi(k,d,.001,1,1);yield;yield*BSnd.ying(k,d,.005,784,[[1,.7,.8],[2.02,.3,.5],[2.83,.4,.35],[4.25,.2,.2]],.8,.0014);return yield*BSnd.fin(k,d,.4,1.3,.62)},
    /* 换画面：一卷绸子拉开，丝和丝擦过去 */
    *sh(k){const U=k.U,d=k.buf(.7,2);k.burst(d,0,.4,1000,2700,.8,.4,{a:.1,p:-.3});k.burst(d,.05,.34,1800,1200,.9,.34,{a:.08,p:.35});yield;for(let i=0;i<70;i++){const x=U(0,1);k.burst(d,.01+x*.38,U(.005,.018),U(1500,6000),2600,2,U(.08,.42)*sin(x*3.14),{a:.002,p:x*1.3-.65});if(i%18===17)yield}return yield*k.end(d,.06)},
    /* 新纪录：小铃一颗一颗往上 */
    *rr(k){return yield*k.ev('rr',2,.2,1.1,function*(d,t){yield*BSnd.ying(k,d,t,1174.7,[[1,.9,.5],[2.02,.34,.3],[2.76,.44,.22],[4.2,.24,.12]],.9,.0016);k.nw(d,t,.00012,.4);yield})},
  }})();
}
// ===== 玩法：一个人看词，用手指当金笔画；大家抢着猜；猜对了，画变成一件金器，还会跳舞 =====
const KEY='jb1',NMIN=1,NMAX=10,SEC=30,MGT=[8,12,16],LVN=['容易','有点难','很难'];
const S={n:4,nm:[],snd:1,g:null,end:0,hm:0,ok:0,us:[[],[],[]]};   // us 每一级最近出过的词；ok 玩过几局
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
// 名字最多八个字：一个表情符号算一个字，不会切成半个
const SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter():null,cutN=(v,n)=>{if(typeof v!=='string')return'';if(!SEG)return cut(v,n);let o='',k=0;for(const s of SEG.segment(v)){if(k++>=n)break;o+=s.segment}return o.length>n*8?cut(v,n):o};
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){try{const g=S.g;if(g&&g.L.length){localStorage.setItem(KEY,JSON.stringify(Object.assign({},S,{g:null})))}}catch(z){}}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
// —— 一局：r 每人画几张；od 次序；k 第几张；w 三个词；lv 选了哪一个；L 画好的 [{p 谁画, w 什么词, lv, by 谁猜对（-1 没人）, ms 用了多久, m 神笔, s 笔画}]；ph pick 选词 draw 在画 show 画展 over 名单 ——
function deal(g){g.w=WD.map((L,l)=>{const u=S.us[l];let a=[];for(let i=0;i<L.length;i++)if(!u.includes(i))a.push(i);if(!a.length){u.length=0;a=L.map((_,i)=>i)}const i=a[fair(a.length)];u.push(i);while(u.length>L.length*.6)u.shift();return wt(L[i])});g.lv=-1}
function newGame(n){const od=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=fair(i+1);[od[i],od[j]]=[od[j],od[i]]}const g={n,r:n===1?1:n<=3?2:1,od,k:0,w:['','',''],lv:-1,L:[],ph:n===1?'draw':'pick'};if(n>1)deal(g);return g}
const painter=g=>g.od[g.k%g.n],PTS=q=>q.by<0?0:(q.lv+1)*(q.m?2:1);
function endPic(g,by,ms,s){const q={p:painter(g),w:g.w[g.lv],lv:g.lv,by,ms:Math.round(clamp(ms,0,SEC*1000)),m:by>=0&&ms<=MGT[g.lv]*1000?1:0,s};g.L.push(q);g.k++;if(g.k>=g.n*g.r)g.ph='show';else{g.ph='pick';deal(g)}return q}
// 分数：画的人、猜对的人各得一样多。同分比神笔多少，再一样就一起第一
function tally(g){const a=Array.from({length:g.n},(_,i)=>({i,pt:0,mg:0}));for(const q of g.L)if(q.by>=0){const v=PTS(q);a[q.p].pt+=v;a[q.by].pt+=v;if(q.m)a[q.p].mg++}return a.sort((x,y)=>y.pt-x.pt||y.mg-x.mg||x.i-y.i)}
const tops=T=>T.filter(q=>q.pt>0&&q.pt===T[0].pt&&q.mg===T[0].mg);
// 画展最后停在哪一张：第一名画得最好的那张；他的都没人看懂，就挑全场最好的
function bestOf(g){const T=tops(tally(g)).map(q=>q.i),B1=(L)=>L.filter(q=>q.by>=0).sort((x,y)=>PTS(y)-PTS(x)||x.ms-y.ms)[0];return B1(g.L.filter(q=>T.includes(q.p)))||B1(g.L)||g.L[g.L.length-1]}
function okGame(g){try{const n=g.n,set=(a,l)=>Array.isArray(a)&&a.length===l&&a.every(v=>isInt(v,0,n-1))&&new Set(a).size===l,okW=w=>typeof w==='string'&&[...w].length<=8;if(!isInt(n,NMIN,NMAX)||!set(g.od,n)||g.r!==(n===1?1:n<=3?2:1)||!isInt(g.k,0,n*g.r)||!['pick','draw','show','over'].includes(g.ph)||!Array.isArray(g.w)||g.w.length!==3||!g.w.every(okW)||!isInt(g.lv,-1,2)||!Array.isArray(g.L)||g.L.length>n*g.r)return null;
  const okQ=q=>q&&isInt(q.p,0,n-1)&&okW(q.w)&&isInt(q.lv,0,2)&&isInt(q.by,-1,n-1)&&(n===1||q.by!==q.p)&&isInt(q.ms,0,SEC*1000)&&(q.m===0||q.m===1)&&okInk(q.s);if(!g.L.every(okQ))return null;const L=g.L.map(q=>({p:q.p,w:q.w,lv:q.lv,by:q.by,ms:q.ms,m:q.m,s:q.s})),o={n,r:g.r,od:g.od.slice(),k:g.k,w:g.w.slice(),lv:g.lv,L,ph:g.ph};
  if(n===1)return o.ph==='draw'&&!L.length||o.ph==='show'&&L.length===1?o:null;if(L.length!==o.k||(o.k===n*o.r)!==(o.ph==='show'||o.ph==='over'))return null;if(!L.every((q,i)=>q.p===o.od[i%n]))return null;if(o.ph==='draw'){o.ph='pick';deal(o)}else if(o.ph==='pick'&&!o.w.every(w=>w))deal(o);return o}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cutN(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,99)?o.ok:0;if(Array.isArray(o.us)&&o.us.length===3)S.us=o.us.map((u,l)=>Array.isArray(u)?[...new Set(u.filter(v=>isInt(v,0,WD[l].length-1)))].slice(-Math.floor(WD[l].length*.6)):[]);S.g=okGame(o.g)})();

// —— 现在演到哪里 —— mode：home 首页，pick 选词，draw 画，who 谁猜对，gold 变成金器，miss 没人猜到，show 画展，win 画圣，over 名单
let mode='boot',busy=false,NOW=0,RAW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(Math.max(0,t),f);
const A={shake:0,shT:0,wt:0,tk:0,lk:0,cx:0,gt:0,run:null,lt:0,q:null,rain:0,mlt:0,dr:0,rd:0,zoom:0,pin:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),.36*a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof BSnd!=='undefined'&&BSnd.HIT&&BSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const shk=v=>{if(!calm.matches)A.shake=Math.max(A.shake,v)};
const alive=()=>{const t=A.tk;return f=>()=>{if(t===A.tk)f()}};
function calmV(){for(const l of LA)l.i=0;Object.assign(V,{fade:1,dim:1,rad:0,ca:0,sw:-9});V.wv[3]=0}
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;LNS.length=0;Object.assign(A,{shake:0,wt:0,run:null,rain:0,mlt:0,rd:0,q:null,zoom:0,pin:0});calmV();CK.on=false;HD.on=false;SH.on=false;BT.m=0;BR.vis=0;CM.k=null}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 板子：一张一张排在画堂里，镜头往右走。两张图轮流用 ——
const GS=3.03,BKS=[];let BN=null;
function board(slide){while(BKS.length<2)BKS.push(BKS.length?new PicT():BK);const p=BN&&BN.p===BKS[0]?BKS[1]:BKS[0],o=BN;p.reset();if(!slide||!o){A.cx=0;BN=mkB(p,0);BD=[BN]}else{A.cx=o.x+GS;BN=mkB(p,A.cx);BD=[o,BN];o.pt.fill(.12);later(1.5,()=>{BD=BD.filter(b=>b!==o)})}pearls(BN,0,.55);return BN}
// 一圈珠子：前 m 颗是金的
function pearls(b,m,v=1){for(let i=0;i<30;i++){b.pt[i]=v;b.pc[i]=i<m?1:0}}
const pin=(b,i)=>[b.x+MK.pea[i][0],MK.pea[i][1],MK.pea[i][2]+.05];
function pearlOut(b,i){b.pt[i]=0;b.pea[i]=1.5;const p=pin(b,i);for(let j=0;j<5;j++)emit({k:3,x:p[0],y:p[1],z:p[2],vx:R(-.25,.25),vy:R(-.1,.5),vz:R(.1,.5),g:2.6,dr:.8,s:R(.006,.012),c:b.pc[i]===2?[2.4,.35,.12]:b.pc[i]===1?[2.2,1.3,.4]:[1.6,1.3,.9],a:.9,L:R(.25,.6),st:1.5,fi:.004,fo:.3,fl:FLY})}
// —— 毛笔：m 0 收起来 1 悬着 2 在画 3 点眼睛 ——
const BT={x:1.7,y:-1.6,z:1.1,m:0,t:0};
function brushTo(x,y,z,m){BT.x=x;BT.y=y;BT.z=z;BT.m=m;if(m&&BR.vis<.01){BR.x=x+.9;BR.y=y-.9;BR.z=z+.9;BR.vis=1}}
function brushStep(dt){BT.t+=dt;const m=BT.m;if(!m){if(BR.vis<=0)return;BT.x=A.cx+2.1;BT.y=-1.9;BT.z=1.5}const e=1-Math.exp(-dt*(m===3?15:m===1?7:5)),px=BR.x,py=BR.y;if(m===2){BR.x=BT.x;BR.y=BT.y;BR.z=Math.max(0,BR.z-dt*7);BR.g=Math.max(.42,BR.g-dt*.05)}else{BR.x+=(BT.x-BR.x)*e;BR.y+=(BT.y-BR.y)*e;BR.z+=(BT.z-BR.z)*e;BR.g=Math.min(.92,BR.g+dt*.5)}
 if(!m&&BR.x>A.cx+1.95)BR.vis=0;const k=Math.max(dt,.004),vx=(BR.x-px)/k,vy=(BR.y-py)/k,q=1-Math.exp(-dt*17),on=m===2||m===3&&BR.z<.03?1:0;BR.bx+=(on*clamp(-vx*.045,-.17,.17)-BR.bx)*q;BR.by+=(on*clamp(-vy*.045,-.17,.17)-on*.03-BR.by)*q;BR.pr+=(on*.8-BR.pr)*q;
 const tl=1-Math.exp(-dt*6);BR.dir[0]+=(.50+clamp(vx*.05,-.16,.16)-BR.dir[0])*tl;BR.dir[1]+=(-.46+clamp(vy*.05,-.14,.14)-BR.dir[1])*tl;BR.dir[2]+=(.74-BR.dir[2])*tl}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);if(g.n===1){g.ph==='show'?soloBack():toDraw(1);return}({pick:()=>toPick(),show:toShow,over:()=>toOver(1)})[g.ph]()}
// ===== 选词：三块扣着的金牌 =====
function toPick(slide){const g=S.g;if(!slide){fresh();sfx.amb(.4)}else{A.tk++;A.rain=0;A.q=null;BT.m=0;sfx.slide()}mood(.95,1,1);board(slide);g.ph='pick';setM('pick');busy=false;const ok=alive();for(let i=0;i<3;i++)later((slide?.35:.25)+i*.13,ok(()=>sfx.pick(i)))}
// ===== 画 =====
const CK={on:false,t:0,s:0};
function toDraw(cold){const g=S.g,solo=g.n===1;if(cold){fresh();sfx.amb(.4);board();CM.k=null}else A.tk++;CK.on=false;CK.t=CK.s=0;g.ph='draw';save();mood(1,1.05,.9);pearls(BN,solo?0:MGT[g.lv],solo?.9:1);busy=false;setM('draw');brushTo(A.cx+.95,-.95,.55,1);BT.t=0}
function pick(l){const g=S.g;if(busy||mode!=='pick'||!g.w[l])return;g.lv=l;sfx.yes&&sfx.dip();haptic(18);toDraw()}
// 手指：[编号, 上一次在不在板子里, 按下去多久]
const FG={id:null,in:false,t:0,mv:0,v:0,w:0};
const inB=p=>Math.abs(p[0])<.985&&Math.abs(p[1])<1.085;
function penDown(e){if(mode!=='draw'||busy||FG.id!==null)return;const p=onBoard(e.clientX,e.clientY,BN.x);if(Math.abs(p[0])>1.12||Math.abs(p[1])>1.22)return;FG.id=e.pointerId;FG.t=NOW;FG.mv=0;FG.in=false;penAt(p,e.timeStamp)}
function penAt(p,t){const k=BN.p.k,i=inB(p);if(i&&!FG.in){if(k.seg.length>=MAXS){if(!A.full){A.full=1;toast('金漆用完了')}return}A.full=0;k.down(p[0],p[1],t);if(BT.t>.6&&!FG.mv)sfx.dip();sfx.dot();haptic(6);if(!CK.on&&S.g.n>1){CK.on=true;ui.go()}ui.ink()}else if(i){const v=k.move(p[0],p[1],t);if(v){FG.v=v;FG.mv++;FG.w=clamp((k.cur.r-RMIN)/(RMAX-RMIN))}}else if(FG.in)k.up();FG.in=i;const q=[clamp(p[0],-1.02,1.02),clamp(p[1],-1.12,1.12)];BT.x=BN.x+q[0];BT.y=q[1];BT.m=i?2:1;BT.z=.2;BT.t=0;if(i&&BR.z>.3){BR.z=.12}}
function penMove(e){if(e.pointerId!==FG.id||mode!=='draw')return;let L=e.getCoalescedEvents?e.getCoalescedEvents():0;if(!L||!L.length)L=[e];for(const q of L)penAt(onBoard(q.clientX,q.clientY,BN.x),q.timeStamp)}
function penUp(e){if(e&&e.pointerId!==FG.id)return;if(FG.id===null)return;FG.id=null;const k=BN&&BN.p.k;if(k&&k.cur)k.up();FG.in=false;FG.v=0;sfx.brush(0,0);if(BT.m===2){BT.m=1;BT.z=.34;BT.x=BR.x+.10;BT.y=BR.y-.12}BT.t=0;ui.ink()}
function clockStep(raw){if(!CK.on||mode!=='draw'||!$('sheet').hidden)return;CK.t+=raw;const b=BN,s=Math.min(SEC,Math.floor(CK.t));while(CK.s<s){pearlOut(b,CK.s++);const l=SEC-CK.s;sfx.tick(l);if(CK.s===MGT[S.g.lv])ui.gone();if(l<=5&&l){if(l===5)for(let i=25;i<30;i++)b.pc[i]=2;haptic(14+8*(5-l));ui.last(l)}}if(CK.t>=SEC)toMiss()}
function undo(){if(busy||mode!=='draw')return;penUp();const k=BN.p.k;if(!k.S.length)return;k.undo();sfx.ui();ui.ink()}
function wipe(){if(busy||mode!=='draw')return;penUp();const k=BN.p.k;if(!k.S.length)return;for(let i=0;i<Math.min(46,k.seg.length);i++){const s=k.seg[Math.floor(Math.random()*k.seg.length)];emit({k:i%3?1:3,x:BN.x+s[4],y:s[5],z:.04,vx:R(-.2,1.6),vy:R(-.2,.7),vz:R(.1,.9),g:2.4,dr:1.4,s:R(.010,.024),c:[1.3,.85,.30],a:1,L:R(.4,.9),r:R(0,6),w:R(-8,8),fi:.01,fo:.3,fl:FLY})}k.clear();sfx.wipe();haptic(12);ui.ink()}
// ===== 谁猜对 =====
function gotIt(){const g=S.g;if(busy||mode!=='draw')return;penUp();if(!BN.p.k.S.length){toast('先画一点东西');return}CK.on=false;haptic(24);if(g.n===1){sfx.done();toGold(0);return}sfx.yes();if(g.n===2){toGold(1-painter(g));return}BT.m=0;setM('who')}
function notYet(){if(busy||mode!=='who')return;sfx.ui();setM('draw');CK.on=true;ui.go();brushTo(A.cx+.95,-.95,.55,1)}
// ===== 变成金器 =====
// 次序（秒）：0 锣，金水跟着笔画跑 → 1.25 珐琅一格一格 → 2.05 底色铺开 → 2.62 一道光 → 2.80 盖章；神笔：4.0 点左眼 4.34 点右眼 4.90 醒来 5.19 跳舞
const GT={run:1.25,fl:2.05,sn:2.60,se:2.80,eye:4.0,eg:.34,wk:4.90,mg:5.19,end:8.75};
function inkAt(k,l){const L=k.seg;let a=0,b=L.length-1;if(b<0)return[0,0];while(a<b){const m=a+b>>1;if(L[m][7]<l)a=m+1;else b=m}const s=L[a],t=s[7]>s[3]?clamp((l-s[3])/(s[7]-s[3])):1;return[mix(s[0],s[4],t),mix(s[1],s[5],t)]}
function goldSeq(b,mg,snd,T,stampF){const p=b.p,ok=alive(),L=p.k.len,R1=p.R,N=R1.n,bb=p.b,c=[(bb[0]+bb[2])/2,(bb[1]+bb[3])/2],rf=Math.hypot(Math.max(1.02-c[0],1.02+c[0]),Math.max(1.12-c[1],1.12+c[1]))+.25,cl=calm.matches;
 const say=(t,n,...a)=>{if(snd)later(T+t-spk()-hitOf(n,0),ok(()=>sfx[n](...a)))},at=(t,f)=>later(T+t,ok(f));b.bc=c;b.F=0;b.ct=0;b.fl=0;b.gn=1;
 say(0,'gold');at(0,()=>{A.run=b;shk(.006);if(snd)haptic([30,20,14])});seq().tw(T,GT.run,k=>{b.F=k*(L+.9);const n=Math.floor(k*30.01);for(let i=0;i<n;i++)if(b.pt[i]!==1.05){b.pt[i]=1.05;b.pc[i]=1;b.pea[i]=1.9}},t=>t*(.55+.45*t));at(GT.run,()=>{b.F=L+3;A.run=null});
 seq().tw(T+GT.run,2.6,k=>{b.ct=k*2.6});R1.L.forEach((q,i)=>{say(GT.run+q.t,'cell',i,N);at(GT.run+q.t,()=>{lamp(1,[b.x+q.x,q.y,.42],[1,.86,.6],1.5,.3);A.lt=1;if(!cl)for(let j=0;j<7;j++)emit({k:3,x:b.x+q.x+R(-.05,.05),y:q.y+R(-.05,.05),z:.05,vx:R(-.9,.9),vy:R(-.5,1.2),vz:R(.3,1.1),g:3,dr:1.6,s:R(.006,.013),c:[2.2,1.5,.7],a:1,L:R(.25,.6),st:1.6,fi:.004,fo:.25,fl:FLY})})});
 say(GT.fl,'flood');seq().tw(T+GT.fl,.62,k=>{b.fl=k*rf},t=>1-Math.pow(1-t,1.7));at(GT.fl,()=>{mood(1.15,1.2,1.1,6)});at(GT.fl+.55,()=>{b.fl=9;b.pea.fill(1.8)});
 say(GT.sn,'sheen');seq().tw(T+GT.sn,.6,k=>{b.sn=k<1?-1.8+3.6*k:-9;V.sw=k<1?-2.2+4.4*k:-9});
 if(stampF)at(GT.se,stampF);if(!mg)return;
 // 神笔：大笔飞过来点睛，画活过来，照狮子鼓跳
 const E=p.ey,dot=(i,t)=>{const e=i?E.R:E.L;seq().at(T+t-.24,ok(()=>brushTo(b.x+e[0],e[1],.42,3))).at(T+t-.09,ok(()=>{BT.z=0}));say(t,'eye',i);at(t,()=>{BR.z=0;b.eo=b.eo<0?0:b.eo;const S1=new Spr(0,420,22);S1.to=1;b[i?'s2':'s1']=S1;lamp(1,[b.x+e[0],e[1],.4],[1,.85,.55],1.6,.25);A.lt=1;shk(.006);if(snd)haptic(26);BT.z=.36;if(!cl)for(let j=0;j<12;j++){const a=R(0,TAU);emit({k:3,x:b.x+e[0],y:e[1],z:.12,vx:Math.cos(a)*R(.5,1.6),vy:Math.sin(a)*R(.5,1.6),vz:R(.2,.8),g:2,dr:2.2,s:R(.006,.012),c:[2.4,1.7,.8],a:1,L:R(.25,.5),st:1.8,fi:.004,fo:.2,fl:FLY})}})};
 b.es=b.es2=0;b.eo=-1;at(GT.eye-.6,()=>brushTo(b.x+E.L[0]+.5,E.L[1]-.45,.7,3));dot(0,GT.eye);dot(1,GT.eye+GT.eg);at(GT.eye+GT.eg+.25,()=>{BT.m=0});
 say(GT.wk,'wake');at(GT.wk-.16,()=>{mkDn(b);b.dn.sq.to=.30});at(GT.wk,()=>{b.dn.sq.to=0;b.dn.sq.v=-7;b.dn.pop.to=.30;b.dn.pop.v=2.6;b.eoT=1;shk(.018);if(snd)haptic([40,30,30]);burst(b,26,1.5);mood(1.2,1.25,1.25,8)});
 if(snd)later(T+GT.mg-spk(),ok(()=>{sfx.magic();sfx.leaf()}));at(GT.mg,()=>{b.dn.m=1;b.dn.t=0;b.dn.i=0;A.rain=3.6})}
// 全部跳到最后的样子（点一下跳过，或者重开以后）
function goldEnd(b,mg){A.run=null;b.F=b.p.k.len+3;b.ct=9;b.fl=9;b.sn=-9;V.sw=-9;const c=b.p.b;b.bc=[(c[0]+c[2])/2,(c[1]+c[3])/2];for(let i=0;i<30;i++){b.pt[i]=1.05;b.pc[i]=1}if(mg){b.es=b.es2=1;b.s1=b.s2=null;b.eo=b.eoT=1;if(!b.dn)mkDn(b);b.dn.pop.set(.30);b.dn.m=2;b.dn.sq.to=0}}
const burst=(b,n,v=1)=>{if(calm.matches)return;const q=b.p.b;for(let i=0;i<n;i++)emit({k:i%2?1:3,x:b.x+R(q[0],q[2]),y:R(q[1],q[3]),z:.25,vx:R(-1,1)*v,vy:R(.2,1.8)*v,vz:R(.3,1.6)*v,g:2.6,dr:1.1,s:i%2?R(.014,.030):R(.006,.013),c:i%2?[1.3,.88,.34]:[2.4,1.5,.55],a:1,L:R(.6,1.6),r:R(0,6),w:R(-9,9),st:1.5,fi:.01,fo:.5,fl:FLY})};
function toGold(by){const g=S.g,b=BN,p=b.p,solo=g.n===1;for(let i=0;i<30;i++)if(b.pc[i]===2)b.pc[i]=0;A.tk++;busy=true;CK.on=false;BT.m=0;const s=p.k.enc(),q=solo?{p:0,w:g.w[0],lv:0,by:0,ms:0,m:1,s}:endPic(g,by,CK.t*1000,s);if(solo){g.L=[q];g.ph='show'}A.q=q;save();setM('gold');A.wt=0;A.gt=0;mood(.62,.80,.62,7);const ok=alive();
 later(.02,ok(()=>{p.done();const T=spk()+.10,HS=hitOf('seal',.15);later(T+GT.se-spk()-HS,ok(()=>sfx.seal(q.m?1:0)));goldSeq(b,q.m,1,T,()=>{shk(q.m?.05:.030);haptic(q.m?[90,30,60]:[60,20,30]);ui.won(q);const v=proj([b.x,-.2,0]);wave(v[0],v[1],q.m?.045:.03,.8);mood(1.05,1.1,1.05,6);burst(b,q.m?60:34,1.25);if(!q.m)sfx.leaf();busy=false;A.wt=0});later(T+(q.m?GT.end:GT.se+.75),ok(()=>ui.next()))}))}
function skipGold(){const q=A.q;if(!q||!A.q||A.nx)return;A.tk++;for(const s of RUN)s.kill();RUN.clear();V.fade=1;V.wv[3]=0;BT.m=0;A.gt=Math.max(A.gt,GT.end+2);goldEnd(BN,q.m);mood(1.05,1.1,1.05,6);ui.won(q,1);ui.next()}
// 重新打开：一个人画的那一张还在
function soloBack(){const q=S.g.L[0];fresh();sfx.amb(.4);board();BN.p.k.dec(q.s);BN.p.done();A.q=q;setM('gold');A.gt=9;goldEnd(BN,1);ui.won(q,1);ui.next()}
// ===== 时间到：天书 =====
function toMiss(){const g=S.g,b=BN,p=b.p;A.tk++;const ok=alive();busy=true;CK.on=false;FG.id=null;if(p.k.cur)p.k.up();BT.m=0;const q=endPic(g,-1,SEC*1000,p.k.enc());A.q=q;save();setM('miss');A.wt=0;A.gt=0;sfx.brush(0,0);const T=spk();sfx.out();later(T,ok(()=>{b.pt.fill(0);mood(.34,.34,.26,11);shk(.018);haptic([60,40,30])}));
 later(T+.85,ok(()=>{p.sync();if(p.k.S.length){p.melt();A.mlt=2.6}mood(.62,.62,.5,3)}));later(.85,ok(()=>sfx.melt(2.4)));later(T+1.75-spk()-hitOf('seal',.15),ok(()=>sfx.seal(2)));later(T+1.75,ok(()=>{ui.lost(q);shk(.022);haptic(40);busy=false;A.wt=0}));later(T+2.7,ok(()=>ui.next()))}
// 按「下一个」
function goNext(){const g=S.g;if(!g||mode!=='gold'&&mode!=='miss'||!A.nx)return;A.nx=0;if(g.n===1){S.g=newGame(1);save();ui.hide();A.tk++;A.rain=0;sfx.slide();board(1);A.q=null;CK.on=false;CK.t=CK.s=0;mood(1,1.05,.9);pearls(BN,0,.9);setM('draw');brushTo(A.cx+.95,-.95,.55,1);return}
 ui.hide();if(g.ph==='pick')toPick(1);else{sfx.swish();cutTo(toShow)}}
// ===== 画展：镜头沿着画堂走过去，一张一张亮灯 =====
const SH={on:false,i:0,t:0,L:[],B:[],P:[],rdy:0};
function hang(j,x){const q=SH.L[j],k=j%4;if(!SH.P[k])SH.P[k]=new PicT(480,528);const p=SH.P[k];p.reset();p.k.dec(q.s);p.done();const b=mkB(p,x);b.q=q;b.dk=.86;if(q.by>=0)goldEnd(b,0);else{b.wt=.2;b.pt.fill(.1);b.pc.fill(0)}if(q.m){b.eo=1;b.eoT=1;b.es=b.es2=1;mkDn(b);b.dn.m=0;b.dn.pop.set(.0)}b.tag=0;return b}
function toShow(){const g=S.g;fresh();ui.hide();sfx.amb(.4);const be=bestOf(g);SH.L=g.L.filter(q=>q!==be).concat(be?[be]:[]);SH.on=true;SH.i=0;SH.t=-.35;SH.B=SH.L.map(()=>null);SH.B[0]=hang(0,0);BD=[SH.B[0]];BN=null;A.cx=0;mood(.9,.95,.9);busy=false;setM('show');ui.cap(null)}
function lit(j){const b=SH.B[j],q=b.q;b.on=1;sfx.lamp(j);lamp(1,[b.x-.5,1.7,1.5],[1,.88,.66],2.2,.4);A.lt=.6;b.pea.fill(1.7);if(q.m&&b.dn){b.dn.m=2;b.dn.pop.to=.26;b.dn.sq.v=-4;burst(b,14,1)}ui.cap(q)}
function showStep(dt){if(!SH.on)return;SH.t+=dt;const i=SH.i,n=SH.L.length,b=SH.B[i];for(let j=i+1;j<=Math.min(n-1,i+2);j++)if(!SH.B[j]){SH.B[j]=hang(j,j*GS);BD=SH.B.filter((q,z)=>q&&z>=i-1);break}for(const q of BD)if(q.on)q.dk+=(0-q.dk)*(1-Math.exp(-dt*9));
 if(!b.on&&SH.t>=0)lit(i);const last=i===n-1,D=last?1.7:n>7?1.05:1.25;if(SH.t>=D){if(last){SH.on=false;toWin()}else stepShow()}}
function stepShow(){const i=++SH.i;SH.t=-.42;A.cx=i*GS;if(!SH.B[i])SH.B[i]=hang(i,i*GS);BD=SH.B.filter((q,z)=>q&&z>=i-1&&z<=i+2);sfx.slide();ui.cap(null)}
// ===== 画圣 =====
function toWin(){const g=S.g,T=tally(g),W=tops(T);g.ph='over';if(S.ok<99)S.ok++;save();if(!W.length){A.tk++;busy=false;setM('over');return}A.tk++;const ok=alive(),b=BD.find(q=>q.x===A.cx),H=hitOf('win',.5),t=spk()+H;busy=true;setM('win');A.wt=0;sfx.win(W.some(q=>q.mg)?1:0);seq().tw(0,t,k=>{A.zoom=k*.5},EZ.io);
 later(t,ok(()=>{ui.champ(W);shk(.05);haptic([110,40,70]);mood(1.25,1.3,1.35,8);const v=proj([A.cx,0,0]);wave(v[0],v[1],.045,.9);if(b){burst(b,70,1.7);b.pea.fill(2.2);if(b.dn){b.dn.m=1;b.dn.t=0;b.dn.i=0}}A.rain=5;seq().tw(0,.5,k=>{A.zoom=.5*(1-k)},EZ.out2)}));later(t+1.0,ok(()=>{busy=false;A.wt=0}));later(t+4.2,ok(()=>{if(mode==='win')toOver()}))}
// 名单
function toOver(cold){const g=S.g;if(cold){fresh();ui.hide();sfx.amb(.35);const be=bestOf(g);SH.L=[be];const b=hang(0,0);b.dk=0;b.on=1;if(be.m){b.dn.m=2;b.dn.pop.set(.26)}BD=[b];BN=null;A.cx=0}else{A.tk++;busy=false}A.rain=Math.min(A.rain,1);mood(1,1.05,1);setM('over')}

// ===== 会跳舞的画 =====
function mkDn(b){b.dn={m:0,t:0,i:0,s:1,sq:new Spr(0,210,12),ln:new Spr(0,130,11),jx:new Spr(0,120,12),rt:new Spr(0,120,11),wg:new Spr(0,70,7),fd:new Spr(0,90,10),pop:new Spr(0,130,13),y:0,vy:0,bk:1,lt:0};const q=b.p.b,h=Math.max(.3,q[3]-q[1]),nd=h*.70,cx=(q[0]+q[2])/2,hw=(q[2]-q[0])/2*1.12;b.dn.kp=[clamp((1.40+cx-hw)/nd,.12,1),clamp((1.40-cx-hw)/nd,.12,1)];return b.dn}   // 画越大，左右摆得越小，才不会摆出画面
const BEAT=typeof BSnd!=='undefined'&&BSnd.BEAT||[0,.36,.54,.72,1.08,1.44,1.62,1.80,2.16,2.34,2.52,2.70,3.06],GJ=15;
// 一下鼓：a 多重，air 要在空中多久
function hop(d,a,air){d.s=-d.s;const kk=d.kp[d.s>0?1:0],k=a*kk;d.sq.v+=7.5*a;d.ln.to=.34*d.s*k;d.jx.to=.17*d.s*k;d.rt.to=-.10*d.s*a*Math.min(1,kk*1.6);d.wg.v+=1.6*a*d.s;if(air){d.vy=GJ*air/2;d.up=1}}
function danceStep(b,dt){const d=b.dn;if(!d)return;d.t+=dt;if(d.m===1){while(d.i<BEAT.length&&d.t>=BEAT[d.i]){const i=d.i++,n=BEAT.length-1;if(i===n){d.sq.v+=13;d.ln.to=d.jx.to=d.rt.to=0;d.y=0;d.vy=0;d.up=0;shk(.045);const v=proj([b.x,b.p.b[1],0]);wave(v[0],v[1],.04,.8);burst(b,60,1.7);b.pea.fill(2.3);if(mode==='gold'||mode==='win')haptic([80,30,50])}else{hop(d,i%4===0?1.15:.85,i===n-2?.54:[1,4,7].includes(i)?.30:0);if(i===n-1){d.s=-d.s}b.pea.forEach((_,j)=>{if((j+i)%2)b.pea[j]=1.75});if(mode==='gold')haptic(16)}}if(d.t>BEAT[BEAT.length-1]+.7){d.m=2;d.t=0;d.i=0}}
 else if(d.m===2){while(d.t>=d.i*.62){d.i++;hop(d,.52,d.i%4===0?.26:0)}}
 if(d.up||d.y>0){d.y+=d.vy*dt;d.vy-=GJ*dt;if(d.y<=0&&d.vy<0){d.y=0;d.vy=0;d.up=0;d.sq.v+=5}}d.sq.step(dt);d.ln.step(dt);d.jx.step(dt);d.rt.step(dt);d.wg.step(dt);d.fd.step(dt);d.pop.step(dt);const c=calm.matches?.25:1,D=b.D;D.sq=clamp(d.sq.x,-.34,.42)*c;D.ln=d.ln.x*c;D.jx=d.jx.x*c;D.jy=d.y*c;D.rt=d.rt.x*c;D.wg=(.028+Math.abs(clamp(d.wg.x,-.09,.09)))*c*(d.m?1:0);D.ph+=dt*9;D.fd=d.fd.x;b.pop=Math.max(0,d.pop.x);
 d.lt-=dt;if(d.lt<=0){d.lt=R(.5,1.3);d.lk=[R(-.20,.20),R(-.10,.12)];if(Math.random()<.45)d.bk=0}}
function eyeStep(b,dt){for(const[k,j]of[['s1','es'],['s2','es2']])if(b[k])b[j]=Math.max(0,b[k].step(dt));if(b.eo<0)return;const d=b.dn,e=1-Math.exp(-dt*20),w=b.eoT||0;if(d&&w){d.bk=Math.min(1.2,d.bk+dt*7.5);b.eo+=((d.bk<1?Math.abs(d.bk*2-1):1)-b.eo)*Math.min(1,e*2.2)}else b.eo+=(w-b.eo)*e;if(d&&d.lk){b.lk[0]+=(d.lk[0]-b.lk[0])*e;b.lk[1]+=(d.lk[1]-b.lk[1])*e}}

// ===== 首页：自己画一张，变成金的，跳起来，再换下一张 =====
const HD={on:false,j:0,st:0,t:0,n:0,k:null,D:2.6},HL=['cat','fish','durian','lobster','duck'];
function homeSet(){fresh();mood(1,1.05,1);HD.on=true;board();homeNext()}
function homeNext(){HD.k=demoInk(HL[HD.j++%HL.length]);HD.st=0;HD.t=-.45;HD.n=0;HD.D=clamp(HD.k.len/5.2,2.0,3.4);pearls(BN,8,1);BN.pea.fill(0);HD.s=0}
function homeStep(dt){if(!HD.on||!BN)return;HD.t+=dt;const b=BN,p=b.p,k=p.k,D=HD.k;if(HD.st===0){const u=clamp(HD.t/HD.D),l=D.len*u;if(HD.t<0){const s=D.seg[0];brushTo(b.x+s[0],s[1],.45,3);return}while(HD.n<D.seg.length&&D.seg[HD.n][7]<=l+1e-6){const s=D.seg[HD.n++];k.seg.push(s);k.len=s[7]}const s=D.seg[Math.min(HD.n,D.seg.length-1)],q=D.seg[Math.max(0,HD.n-1)],jp=Math.hypot(s[0]-q[4],s[1]-q[5])>.03;BT.m=3;BT.x=b.x+q[4];BT.y=q[5];BT.z=jp?.10:0;BR.x=mix(BR.x,BT.x,.75);BR.y=mix(BR.y,BT.y,.75);const c=Math.floor(HD.t/HD.D*7.99);while(HD.s<Math.min(7,c))pearlOut(b,HD.s++);
  if(u>=1){k.S=D.S;HD.st=1;HD.t=0;BT.m=0;p.done();goldSeq(b,1,0,.12,()=>{shk(.02);burst(b,30,1.2)})}}
 else if(HD.st===1&&HD.t>GT.mg+5.2){HD.st=2;HD.t=0;board(1);homeNext()}}

// —— 每一格 ——
function sceneStep(dt){clockStep(RAW||dt);A.gt+=dt;homeStep(dt);showStep(dt);brushStep(dt);
 if(mode==='draw'&&FG.id!==null&&FG.in){sfx.brush(FG.v,FG.w);FG.v*=Math.exp(-dt*9)}
 for(const b of BD){const k=1-Math.exp(-dt*13);for(let i=0;i<30;i++){const t=b.pc[i]===2&&b.pt[i]>0?1.25+.55*Math.sin(V.t*17):b.pt[i];b.pea[i]+=(t-b.pea[i])*k}danceStep(b,dt);eyeStep(b,dt)}
 if(A.run){const b=A.run,q=inkAt(b.p.k,b.F);lamp(0,[b.x+q[0],q[1],.24],[1,.50,.14],2.3,.12);if(!calm.matches)for(let i=0;i<3;i++)emit({k:3,x:b.x+q[0]+R(-.02,.02),y:q[1]+R(-.02,.02),z:.05,vx:R(-.8,.8),vy:R(-.2,1.3),vz:R(.3,1.4),g:3.4,dr:1,s:R(.006,.014),c:[3,1.35,.35],a:1,L:R(.25,.75),st:1.9,fi:.004,fo:.3,fl:FLY,bo:1})}else LA[0].i*=Math.exp(-dt*7);
 if(A.lt>0)A.lt-=dt*3;else LA[1].i*=Math.exp(-dt*6);if(mode==='draw'&&CK.on&&CK.t>SEC-5){const k=.5+.5*Math.sin(V.t*17);lamp(0,[A.cx,1.7,1.1],[1,.10,.04],.9*k,.4)}
 if(A.mlt>0&&BN){A.mlt-=dt;BN.p.flow(dt);A.dr-=dt;if(A.dr<=0&&A.mlt<2){A.dr=R(.10,.34);const s=BN.p.k.seg,q=s[Math.floor(Math.random()*s.length)];if(q){emit({k:3,x:BN.x+q[4],y:-1.12,z:.12,vx:0,vy:-.2,vz:.25,g:5,dr:.1,s:R(.016,.030),c:[1.1,.62,.16],a:1,L:1.1,st:1.2,fi:.05,fo:.2,fl:FLY+.02,bo:2});later(.62,()=>sfx.drop(Math.random()))}}}
 if(A.rain>0&&!calm.matches){A.rain-=dt;A.rd-=dt;while(A.rd<=0&&PT.length<420){A.rd+=.028;emit({k:1,x:A.cx+R(-2,2),y:R(2.2,3.1),z:R(-.4,1.8),vx:R(-.3,.3),vy:R(-1.0,-.3),vz:R(-.2,.2),g:.55,dr:.8,s:R(.013,.030),c:[1.30,.90,.36],a:1,L:R(2.6,4.4),r:R(0,6),w:R(-7,7),fi:.2,fo:.7,fl:FLY+.01})}}}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[q,m]of[['.who h2',18],['.pri',14],['.big',20],['.sub',13],['.gus b',12],['#dkN',13],['#wrd b',20],['.pwd b',14]])for(const e of document.querySelectorAll(q))fit(e,m);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e&&e.textContent!==t)e.textContent=t};
// 一句话分成几段，太长就在段和段中间换行
const parts=(e,L)=>{if(typeof e==='string')e=$(e);if(!e)return;L=L.filter(t=>t);const k=L.join('\u0001');if(e.dataset.k===k)return;e.dataset.k=k;e.replaceChildren(...L.map(t=>el('span','nb',t)))};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
// 每个人一个颜色，没有红色（红的留给坏事）
const PCOL=[[.020,.400,.190],[.640,.640,.600],[.030,.190,.620],[.900,.300,.020],[.360,.090,.560],[.030,.520,.560],[.860,.600,.030],[.820,.240,.420],[.380,.560,.050],[.170,.160,.190]];
const hue=i=>'rgb('+PCOL[i%10].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
const lines=w=>{const f=document.createDocumentFragment();for(const t of wl(WX[w]||w))f.append(el('span','wl',t));return f};
// —— 按住才看得到：按下去才把字写进去，放手就拿掉 ——
function holdTo(b,on,off){let id=null,tm=0;const up=e=>{if(id===null||e&&e.pointerId!==undefined&&e.pointerId!==id)return;id=null;off()};b.addEventListener('pointerdown',e=>{if(id!==null||e.button)return;audioOn();e.preventDefault();id=e.pointerId;try{b.setPointerCapture(e.pointerId)}catch(z){}on()});for(const k of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(k,up);b.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&id===null){e.preventDefault();audioOn();id=-1;on()}});b.addEventListener('keyup',e=>{if((e.key==='Enter'||e.key===' ')&&id===-1){e.preventDefault();id=null;off()}});b.addEventListener('blur',()=>{if(id===-1){id=null;off()}});b.drop=()=>{if(id!==null){id=null;off()}};HB.push(b);return b}
const HB=[];const dropAll=()=>{for(const b of HB)b.drop();penUp()};
let PSEL=-1;
const wonT=q=>{const solo=S.g.n===1;txt('stN',solo?(q.w||'画好了'):q.w);parts('stT',solo?['这么一画，','变成一件金器']:[nameOf(q.p)+' 画，',nameOf(q.by)+' 猜对，',q.m?'神笔加倍，':'','各得 '+PTS(q)+' 分'])},lostT=q=>{txt('stN',q.w);parts('stT',q.s?[nameOf(q.p)+' 画的，','没人看得懂']:[nameOf(q.p)+' 什么都没画，','这是无字天书'])},
 champT=W=>{parts('stN',W.length>3?[two(W.length)+'个人','一起第一']:W.map((q,i)=>nameOf(q.i)+(i<W.length-1?'、':'')));parts('stT',[W[0].pt+' 分',W[0].mg?'，神笔 '+W[0].mg+' 次':'',W.length>1&&W.length<4?'，一起第一':''])};
const ui={
 hide(){for(const b of HB)b.drop();HB.length=0;$('dk').hidden=true;$('wrd').className='';B.classList.remove('last');A.nx=0},
 // 选词：翻开哪一块，圈珠子就亮出几颗金的
 sel(i){const g=S.g;PSEL=i;document.querySelectorAll('.plq').forEach((e,j)=>e.classList.toggle('on',i===j));document.querySelector('.pqs').classList.add('s');const b=$('pkB');b.classList.remove('off');b.disabled=false;txt(b,'就画这个，'+(i+1)+' 分');pearls(BN,MGT[i],1);fits()},
 // 画的时候，下面那一句话
 go(){const e=$('dH');if(e)txt(e,'大家快猜！金珠灭完以前猜中，就是神笔');$('dk').classList.add('run')},
 gone(){const e=$('dH');if(e)txt(e,'金珠灭完了，现在猜中一样有分')},
 last(l){B.classList.add('last');const e=$('dH');if(e)txt(e,'快！只剩 '+l+' 秒')},
 ink(){const e=BN&&BN.p.k.S.length>0;for(const b of document.querySelectorAll('.acts .ik'))b.disabled=!e;const b=$('dB');if(b)b.classList.toggle('off',!e)},
 word(w){const e=$('wrd');if(!w){e.className='';setTimeout(()=>{if(!e.className)e.firstElementChild.textContent=''},180);return}txt(e.firstElementChild,w);e.className='on';fits()},
 // 盖章：猜对了、神笔、画好了
 won(q,still){const p=$('panel'),solo=S.g.n===1;p.classList.toggle('still',!!still);const i=$('stI');if(!i)return;i.className='stm on';wonT(q);p.querySelector('.plt').classList.add('on');measure();fits()},
 lost(q){$('stI').className='stm on';lostT(q);$('panel').querySelector('.plt').classList.add('on');fits()},
 next(){if(A.nx)return;A.nx=1;busy=false;const p=$('panel');for(const e of p.querySelectorAll('.wt'))e.classList.remove('wt');fits()},
 cap(q){const e=$('panel').querySelector('.cap');if(!e)return;if(!q){e.classList.remove('on');return}parts('cpN',[S.g.n===1?'':nameOf(q.p)+' ',q.w?'《'+q.w+'》':'']);parts('cpT',q.by<0?['天书，','没人看得懂']:S.g.n===1?['一笔一笔画出来的金器']:[q.m?'神笔，':'',nameOf(q.by)+' 猜对，','各得 '+PTS(q)+' 分']);e.classList.toggle('bad',q.by<0);e.classList.add('on');fits()},
 champ(W){const i=$('stI');if(!i)return;i.className='stm on';champT(W);$('panel').querySelector('.plt').classList.add('on');fits()}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=64;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';const fx=e=>{const v=cutN(q.value,8);if(v!==q.value&&!(e&&e.isComposing))q.value=v;S.nm[i]=v;save()};q.oninput=fx;q.addEventListener('compositionend',()=>fx());q.onchange=()=>fx();q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(chip(i),q);w.append(l)}return w}
// 盖章的图加一块字，按钮先留位子
const stampBox=(n,alt,c)=>{const w=el('div','stb '+c),i=el('img','stm');i.id='stI';i.src='./'+n+'.webp';i.alt=alt;const p=el('div','plt'),b=el('b','big');b.id='stN';const s=el('span','sub');s.id='stT';p.append(b,s);w.append(i,p);return w};
const VIEW={
 home(p){const g=S.g,go2=!!g&&(g.n===1?g.ph==='show':g.ph!=='over'),t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人画着玩':two(S.n)+'个人，开始';measure()};
  ld.append(...['一个人看词，用手指画，','大家抢着猜。','猜中了，画变成金器；','猜得快，它跳起来！'].map(t=>el('span','nb',t)));
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 pick(p){const g=S.g,i=painter(g),w=el('div','who'),h=el('h2');h.append(chip(i),document.createTextNode(nameOf(i)));w.append(el('p','sm','轮到你画'),h,el('p',null,'按住金牌看词，别给大家看到'));const r=el('div','pqs');PSEL=-1;
  LVN.forEach((t,l)=>{const b=el('button','plq');b.type='button';b.setAttribute('aria-label',t+'，'+(l+1)+' 分，按住看词');b.style.setProperty('--d',(l*.13)+'s');const n=el('span','in'),f=el('span','fr'),k=el('span','bk'),wd=el('span','pwd'),wb=el('b');f.append(el('b',null,t),el('i',null,(l+1)+' 分'),el('em',null,'按住看'));wd.append(wb);k.append(wd,el('i',null,(l+1)+' 分'));n.append(f,k);b.append(n);
   holdTo(b,()=>{if(busy)return;wb.replaceChildren(lines(g.w[l]));b.classList.add('op');sfx.peek(1);haptic(10);ui.sel(l)},()=>{if(!b.classList.contains('op'))return;b.classList.remove('op');sfx.peek(0);setTimeout(()=>{if(!b.classList.contains('op'))wb.textContent=''},170)});r.append(b)});
  const b=btn('按住金牌看词','pri off',()=>{if(PSEL>=0)pick(PSEL)});b.id='pkB';b.disabled=true;p.append(w,r,b)},
 draw(p){const g=S.g,solo=g.n===1,i=painter(g),d=$('dk');d.hidden=false;d.className=CK.t>0?'run':'';$('dkC').style.background=hue(i);txt('dkN',solo?'想画什么都可以':nameOf(i)+' 画');txt('dkL',solo?'':LVN[g.lv]+'，'+(g.lv+1)+' 分');const o=$('dkB'),b2=o.cloneNode(false);o.replaceWith(b2);b2.classList.toggle('hold',!solo);b2.textContent=solo?'给我题目':'忘了，看词';if(solo)b2.onclick=()=>{audioOn();sfx.peek(1);let l=fair(2),L=WD[l],w=wt(L[fair(L.length)]);g.w[0]=w;save();txt('dkN','画 '+w);fits()};else holdTo(b2,()=>{sfx.peek(1);ui.word(g.w[g.lv])},()=>{sfx.peek(0);ui.word()});if(solo&&g.w[0])txt('dkN','画 '+g.w[0]);
  const h=el('p','lk',solo?'用手指在板子上画':CK.t>=MGT[g.lv]?'金珠灭完了，现在猜中一样有分':CK.t>0?'大家快猜！金珠灭完以前猜中，就是神笔':'手指碰到板子，就开始算 '+SEC+' 秒');h.id='dH';const u=btn('退一笔','ik',undo),c=btn('擦掉重画','ik',wipe),y=btn(solo?'画好了':g.n===2?'猜对了！':'有人猜对了','pri off',gotIt);y.id='dB';p.append(h,acts(u,c),y);ui.ink();requestAnimationFrame(()=>{ui.ink();fits()})},
 who(p){const g=S.g,w=painter(g),r=el('div','gus');p.append(head('谁猜对了？'));for(let i=0;i<g.n;i++)if(i!==w){const b=btn('','',()=>{if(busy||mode!=='who')return;$('dk').hidden=true;toGold(i)});b.append(chip(i),el('b',null,nameOf(i)));r.append(b)}r.dataset.c=g.n-1>=7?3:2;p.append(r,btn('按错了，继续画','lnk',notYet))},
 gold(p){const g=S.g,q=A.q,solo=g.n===1;$('dk').hidden=true;A.nx=0;p.append(stampBox(solo?'hh':q&&q.m?'sb':'cd',solo?'画好了':q&&q.m?'神笔':'猜对了',solo||q&&q.m?'mg':''));const n=btn(solo?'再画一张':g.ph==='show'?'去看画展':'下一个：'+nameOf(painter(g))+' 画','pri',goNext),sv=btn('','',()=>snapPic(A.q)),a=acts(sv),w=el('div','gn wt');sv.append(el('span','lg','把画存下来'),el('span','sm','存图'));if(solo)a.append(btn('换人数','',()=>{sfx.ui();goHome(true)}));w.append(a,n);p.append(w);if(q)wonT(q)},
 miss(p){const g=S.g;$('dk').hidden=true;A.nx=0;B.classList.remove('last');p.append(stampBox('ts','天书','l'),btn(g.ph==='show'?'去看画展':'下一个：'+nameOf(painter(g))+' 画','pri wt',goNext));if(A.q)lostT(A.q)},
 show(p){const c=el('div','cap'),b=el('b','big');b.id='cpN';const s=el('span','sub');s.id='cpT';c.append(b,s);p.append(c)},
 win(p){p.append(stampBox('hs','画圣','mg'));const W=tops(tally(S.g));if(W.length)champT(W)},
 over(p){const g=S.g,T=tally(g),W=tops(T),l=el('div','lst');if(!W.length)p.append(head('今晚全是天书','一张都没人看得懂，再来一局！','bad'));else p.append(head(W.length>3?two(W.length)+'个人 一起第一':'画圣 '+W.map(q=>nameOf(q.i)).join('、'),W[0].pt+' 分'+(W[0].mg?'，神笔 '+W[0].mg+' 次':'')));
  T.forEach((q,j)=>{const t=W.includes(q),e=el('p',t?'wn':'');e.append(chip(q.i),el('b',null,nameOf(q.i)),el('i',null,t?'画圣':''),el('span',null,q.mg?'神笔 '+q.mg:''),el('strong',null,q.pt+' 分'));l.append(e)});l.onscroll=()=>more(l);p.append(l,btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('再看画展','',()=>{if(busy)return;sfx.swish();cutTo(()=>toShow())}),btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy&&!end)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}if(m!=='draw'&&m!=='who')B.classList.remove('last');const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();for(const b of HB)b.drop();HB.length=0;const p=$('panel');p.replaceChildren();p.className='panel';p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(m!==uiKey||m==='over'||m==='pick'){void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),2300)}
// —— 镜头 ——
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),r0=pe.getBoundingClientRect(),has=pe.children.length>0,wd=wide(),cs=getComputedStyle(pe),tf=cs.transform,mt=tf&&tf!=='none'?new DOMMatrixReadOnly(tf):null,p={top:r0.top-(mt?mt.m42:0),left:r0.left-(mt?mt.m41:0),width:r0.width};   // 面板刚出来的时候还在往上滑，要量它停下来的位子
 BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wd?46:($('ttl').getBoundingClientRect().bottom||60)):mode==='draw'||mode==='who'?(wd?4+IN[0]:$('dk').getBoundingClientRect().bottom||60):(mode==='pick'||mode==='over'?52:4)+IN[0];BX[3]=h-6-IN[2];
 if(has){if(wd&&cs.left!=='0px'&&p.width<w*.8)BX[2]=p.left+(parseFloat(cs.paddingLeft)||40)-14;else BX[3]=p.top+(parseFloat(cs.paddingTop)||0)-4}if(BX[3]-BX[1]<110)BX[1]=Math.max(0,BX[3]-110)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const FRM=(x,t,b,z=.12)=>[[-x,b,z],[x,b,z],[-x,t,z],[x,t,z]];
function shotOf(){const t=V.t,q=calm.matches?0:1,w=BX[2]-BX[0],h=BX[3]-BX[1],X=BX[0],Y=BX[1],cx=A.cx,tall=!wide(),sw=(a,f,s=0)=>a*q*Math.sin(t*f+s),out=(az,el,x,top,bot,m=4,fov=.62)=>fitCam({el,az,tgt:[cx,0,0],fov,pts:FRM(x,top,bot).map(p=>[p[0]+cx,p[1],p[2]]),box:[X+m,Y+m,X+w-m,Y+h-m]});
 if(mode==='draw'||mode==='who')return out(0,0,1.17,1.26,-1.25,3,.5);
 if(mode==='pick')return out(sw(.05,.33)+.05,.03+sw(.01,.4),1.32,1.52,-1.42);
 if(mode==='gold'){const g=A.gt,d=BN&&BN.dn&&BN.dn.pop.to>0,k=ss(0,3.0,g),e=d?ss(GT.wk-.5,GT.wk+.6,g)*(1-.5*ss(GT.end-.4,GT.end+.8,g)):0;return out(mix(-.52,.26,k)*(1-e*.8)+sw(.05,.5)*k,mix(.16,.05,k),mix(1.22,1.42,e),mix(1.42,1.95,e),mix(-1.34,-1.42,e))}
 if(mode==='miss')return out(.16+sw(.02,.5),.06,1.30,1.46,-1.42);
 if(mode==='show')return out(.10+sw(.06,.6),.04,1.30,1.50,-1.36);
 if(mode==='win')return out(.06+sw(.05,.5),.04,1.34-A.zoom*.5,1.80-A.zoom*.9,-1.36+A.zoom*.5);
 if(mode==='over')return out(sw(.16,.36),.05,1.36,1.72,-1.40);
 if(mode==='snap')return out(.14,.05,1.30,1.50,-1.38);
 return out(sw(.14,.31)+.04,.04+sw(.02,.27),tall?1.34:1.40,1.62,-1.40)}
function camera(dt){const T=mode==='gold'&&A.gt<1?.55:mode==='show'?.30:mode==='win'?.40:mode==='draw'?.24:.46,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:T,dt);A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches||mode==='draw'?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
// —— 把画存下来：拍一张，配上名字 ——
async function snapPic(q){if(!q||A.sn)return;A.sn=1;sfx.snap();const om=mode,bx=BX.slice(),ck=CM.k,cv0=CM.v,sh=V.sh;try{const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const k=c.getContext('2d'),pn=PT.splice(0);k.fillStyle='#060504';k.fillRect(0,0,W,H);
  mode='snap';BX[0]=0;BX[1]=0;BX[2]=innerWidth;BX[3]=innerHeight;V.sh=[0,0];A.shake=0;camTo(shotOf(),0);draw();draw();const a=scr2([A.cx-1.42,1.56,.1]),b=scr2([A.cx+1.42,-1.46,.1]),r=cv.width/G.cw,iw=b[0]-a[0],ih=b[1]-a[1],z=Math.min(1000/iw,1010/ih),X=W/2-iw*z/2,Y=36;k.imageSmoothingQuality='high';k.drawImage(cv,a[0]*r,a[1]*r,iw*r,ih*r,X,Y,iw*z,ih*z);PT.push(...pn);
  const g=k.createLinearGradient(0,1010,0,1110);g.addColorStop(0,'rgba(6,5,4,0)');g.addColorStop(1,'#060504');k.fillStyle=g;k.fillRect(0,1010,W,100);k.fillStyle='#060504';k.fillRect(0,1108,W,H);k.textAlign='center';const f=(s,y,z,w,c,n)=>{k.fillStyle=c;let v=z;do{k.font=w+' '+v+'px '+(n?'"PingFang SC","Noto Sans SC",sans-serif':'"Songti SC",STSong,"Noto Serif SC",serif');v-=2}while(k.measureText(s).width>960&&v>20);k.fillText(s,W/2,y)};
  f(q.w?'《'+q.w+'》':'妙笔生金',1164,78,'900','#f6dc98');f(S.g&&S.g.n>1?nameOf(q.p)+' 画'+(q.by>=0?'，'+nameOf(q.by)+' 猜对':'')+(q.m?'，神笔！':''):'一笔一笔画出来的金器',1226,36,'500','#f3ead6',1);k.fillStyle='rgba(233,196,106,.45)';k.fillRect(390,1262,300,2);f((q.w?'妙笔生金　':'')+(location.host+location.pathname).replace(/index\.html$/,'').replace(/\/$/,''),1308,28,'500','#b9ab8c',1);
  mode=om;for(let i=0;i<4;i++)BX[i]=bx[i];CM.k=ck;CM.v=cv0;V.sh=sh;camera(0);const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.92)),F=new File([blob],'妙笔生金.jpg',{type:'image/jpeg'});  try{if(matchMedia('(pointer:coarse)').matches&&navigator.canShare&&navigator.canShare({files:[F]})){await navigator.share({files:[F]});return}}catch(e){if(e&&e.name==='AbortError')return}
  const u=URL.createObjectURL(blob),l=el('a');l.href=u;l.download='妙笔生金.jpg';B.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),2e4);toast('图片存好了')}catch(e){toast('这个浏览器存不了图片，可以截屏');}finally{mode=om;A.sn=0}}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);A.wt+=dt;V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;sceneStep(dt);stepP(dt);camera(dt)}
let last=0,fake=false;const CALM=['home','pick','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));RAW=Math.min(.5,Math.max(0,raw));if(dt>0)step(dt);RAW=0;draw();pace(raw)}}
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;if(e.target!==cv)return;if(mode==='draw'){penDown(e);return}if(mode==='gold'&&!A.nx&&A.gt>.5)skipGold();else if(busy)return;else if(mode==='show'&&SH.on&&A.wt>.3){A.wt=0;const l=SH.i===SH.L.length-1;if(l){if(SH.B[SH.i].on){SH.on=false;toWin()}}else stepShow()}else if(mode==='win'&&A.wt>.4)toOver()});
addEventListener('pointermove',penMove);addEventListener('pointerup',penUp);addEventListener('pointercancel',penUp);
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{const t=e.target;if((t===cv||t.closest&&t.closest('.plq,.hold')||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof BSnd!=='undefined'?new BSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();dropAll();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();goHome(true)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.altKey||e.target.tagName==='INPUT')return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&mode==='draw'){e.preventDefault();undo();return}if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){if(mode==='draw')gotIt();else if((mode==='gold'||mode==='miss')&&A.nx)goNext()}});
addEventListener('blur',dropAll);
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){save();dropAll()}});
function warm(){fresh();const g=S.g;mode='gold';board();const b=BN;b.p.k.dec(demoInk('fish').enc());b.p.done();goldEnd(b,1);b.sn=0;V.sw=0;BR.vis=1;BR.x=BR.y=0;BR.z=.3;lamp(0,[0,0,1],[1,1,1],.1);lamp(1,[0,0,1],[1,1,1],.1);V.rad=.01;V.wv=[.5,.5,.2,.01];for(let j=0;j<6;j++)emit({k:j,x:0,y:0,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});line([0,1,0],.1,[0,2,0],.1,[1,1,1],.01);measure();step(.016);draw();b.p.melt();b.p.flow(.05);b.F=0;b.pop=0;draw();fresh();BD=[];BN=null;mode='boot';CM.k=null;S.g=g}
const PIC=[];
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 let pq=0;for(const n of['p1','p2','p3','pk','cd','sb','ts','hh','hs']){const i=new Image();i.onerror=redo;if(n[0]==='p')i.onload=()=>{if(++pq===4)B.classList.add('pq')};i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message+(e.stack||'').slice(0,300))}
 const g=S.g,re=g&&!S.hm&&g.ph!=='over'&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;if(re)enter();else{homeSet();setM('home')}CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
