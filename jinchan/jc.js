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
// ===== 画面 1：底子（从「十秒」搬来）：光、影子、金子的反光、粒子、气浪、最后合成 =====
// 坐标：x 向右，y 向上，z 朝镜头；水面 y=0，1 个单位 1 米。金蟾在 z=0，正面朝 +z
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
// 四周的灯：开机时算一次，存成一张图。半夜的荷塘：荷花灯（存在 A，会一闪一闪）、正面一大片暖光、背后一轮大月亮
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec4 env0(vec3 d,float f){
 vec3 L=mix(vec3(.0050,.0085,.0095),vec3(.0068,.0080,.0110),smoothstep(-.45,.45,d.y));
 L+=vec3(1.,.74,.46)*.050*bx(d,-4.,8.,vec2(1.1,.70),.55+f);                // 正面一大片很淡的暖光
 L+=vec3(1.,.85,.58)*4.6*bx(d,-31.,38.,vec2(.22,.17),.045+f);               // 左前上方一盏大的
 L+=vec3(1.,.80,.52)*1.6*bx(d,-14.,6.,vec2(.045,.24),.05+f)+vec3(1.,.78,.50)*1.0*bx(d,13.,-8.,vec2(.028,.24),.04+f)+vec3(1.,.82,.56)*1.2*bx(d,3.,26.,vec2(.22,.034),.04+f);
 L+=vec3(1.,.90,.72)*2.4*bx(d,36.,26.,vec2(.030,.42),.025+f);
 L+=vec3(1.,.86,.62)*1.7*bx(d,-2.,62.,vec2(.42,.045),.03+f);
 {float z=dot(d,normalize(vec3(.06,.30,-.95)));L+=vec3(1.,.90,.70)*3.0*smoothstep(.955-f*.30,.972-f*.10,z)/(1.+f*2.4);L+=vec3(.55,.62,.72)*.10*smoothstep(.55,1.,z);}   // 背后的大月亮，勾出肩膀和头顶
 L+=vec3(.50,.66,.95)*1.1*bx(d,-140.,50.,vec2(.30,.12),.08+f)+vec3(.50,.66,.95)*.9*bx(d,138.,36.,vec2(.07,.40),.07+f);
 L+=vec3(.60,.72,.72)*.45*bx(d,-6.,-40.,vec2(.34,.05),.05+f)+vec3(1.,.70,.40)*.45*bx(d,24.,-55.,vec2(.22,.04),.05+f);         // 水面映上来的
 // 荷花灯：低低的，一盏一盏
 float h=0.;for(int s=0;s<2;s++){float sg=s==0?-1.:1.;for(int i=0;i<4;i++){float fi=float(i),az=sg*(46.+25.*fi),el=-7.+3.*fi;h+=(3.2-.5*fi)*bx(d,az,el,vec2(.075-.008*fi,.055-.006*fi),.05+f)+.60*bx(d,az,-el-22.,vec2(.05,.20),.07+f);}h+=.17*bx(d,sg*84.,-2.,vec2(.75,.32),.35+f);}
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
// 月亮上的字：0–9，4×3 格，每格 160×180，白字黑底（test/num.mjs 画的）
const NUMI='data:image/webp;base64,UklGRtIoAABXRUJQVlA4WAoAAAAgAAAAfwIAGwIASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDgg5CYAABACAZ0BKoACHAI+tVqqTSclpKIl0pnw4BaJaW78Tg/pllPQ70zxtlvI3+d/tH9/72P8n/YPTXsH+2fxlXl7R/4/94/6/+I9tH9Z3t/Nb599gL8c/on+t3oEAH6P/Zf2P9X/6/zT/hPUB78Lwb/V/YD/pf+H9Dz7B9En1t7Cv7F+mr/////8Ff3h///u9kxMAJIQN1c35w6Iub84dEXN+cOiLm2sf+pDWn5GOD5+Mk1cSmsfnJ0zU5cpRbhXHsD3XtX4jfmZo4nLkrf23+KIGL6iPZr9MIilmopDQ9yCeBu7u+C0HQsR9AO3rIil1UTioatuIWBnkeBrteieiwyV3DLrBrGvj3VhgJq7vxFv3zyIPOjIYwSadaIQ5HMruMwc/LF5/B0624aeEOBS+m4OGGXLXp7F61TMz/zNEgYtzWHwQJeSVuCAWxYBIFwadFy4B8jwDhDLQDJDDqdH+w7MuMzkI1gPmOfJ0Lgq4e8PCYsPC4s1xYQKdWc0T+WXLIqTIdQTnRNGiBnFpF/jRv+NjUy2j0m7tJH4JeVJvQmh3on0HI1DK2OxS8gVitGHmg/u7yrZJkRgxPczPp1oORcZZX2tl8ZUKlBLyftw3uyZIUrkSS2/XFJfOaMjidahlyzr37dyDspJzwd2A4ZwHnrJ9ATvzW87J6LABeVPU78enJEosmBQPRFjswKGgOIAgwII/6039Y4qfMRT5UrkOcasBBgM0EzQOrxLdaJvJAAh5ajiVIBWXgDkc+q8ClPxBg6SFF5yfAkHaA1weu4V/+xn6X//0qMWY8HTY2AM/2B5WyQmo2S97id+ylvjHYgeTmQwnbDyTQDw/5cDhLCcIvmUJC+MtL6FEQAFIBi933E9eqpxhYD8HUTTuRU8ZdWGDbYbYeCyWV6Nh7KPon5khP7gN5o6G/TWX1oedg/IXwjZ7DVnKMu3AQv06zLzmZBff4IiYYaCtHzA7dHphsEIChNmj2UGhjFwRzTEyWiqPINDiEKLm3mCwR6/IaMFCHlI2Nj3uRLiStC07wt+1osIOsrxv2CfGGZ3es1VBSxBfRsrLLUQScUZeG8euAhwEgZArnMr5ycgbn6Dx0nDoi5vziJoub84dEXPR4pR8DB2AKhh+MdVd5gQgCkJeQ58320YjoZoK7j50z0E/kq/8+TC6bNfTmwc31pTLQeLGJAdgy/i/7l0dDu/gZ58C1+PUMkMH0Y8Uh0sfUvkG5XqjXgzY8j2Gp4wCTYL8fR32kbDB0MIligZfWhCAvsGROO8P8IDBHfrqDeUuudDzwFaNFRKsM6x4TtA8IDQ+kBSOgZQ758hQxQER2Qs7M4UNdkr2zoF3pmFI3/zV3lRT1J5gH7o0vGHmiONlpPEhwOwCpo9fVU4q/WtxjwMQotyJm3oLexbq+cCW2/MKLq23hFnfvhuiNLyldQMyuBXQhj9MUEojtohpqbqUZopKZh4k4MgTJ9KvBVxLADodYpC0jWiq9PsD245Verk68Unb+MnzejIMmL0vhkOw+I9YrGg9steueUWrmLxeHTkXMKf0v/+CVblXeVUj8msQfYxp8n5JEbinIkrKJ/A63f/D2v6yo9LJiiBJAO1hE2G77enKDb43yOCQVUTFwFScTTeU2B4MWkwbw1fbpf5lm9JFoAHiEp+sFI8M4q0lLVnfILr2+Ng0Qw0y0xz4pWnepoFTholZEeaNhCux3PtAtGALu4FaPv2TpaZ2j3fHHPaTMNR5cf560TTD+lWKobK+WVGr6IUCZGhKFRc4nBWe4vYX1U1pb84G3X/B6wTqRZfVg1eVceECBCk+X+V5cyZz2wzZgHPO5ym94HzmEz38UuGSYT7dEQ3wORpRUMoRTGv1hwSkFPuyqZJwOL8YUNo5Cxee8h85JCthNyez57V3RnFYnwo0k7JpDWCU0KwpUWtABNVAeG3hQnE5LxAtJ9mDqdgp9fOy3YQdIIgs4iSnWQ5S0sqHBBA6D9ijWdF6HA7s5vtfJFTVM+vxHnH6QbXnzOJOSgGvdakmYKjoeIaIILfOHRFzfnDoi5vzh0Rugp7/PfACSEDdXNw5mwPoNGTTwZhJ4u2ChNC6X5aUblj6PsCaCj4ASQgbq5vzh0Rc2xI86ZYaD2qg2biWDHI6EbnXxaSw6fsb0S5ri+RDbyEpeEFgRV96m4OiLm/OHRFzfnDoBWN1Lr7IXbp5dDYX2vSU2e+56I5sRfqEnZfAy9HdF9CtIFWrBcnEV06hiAkhA3VzfbQYvhM0aDjQ7yhHLL7gGSo5eiZf9Alf70CcfRvBComJsbvYKhiAkhA3VyoYH7J5jdQrGjCngw8g6d2+CDJHhUZQItsmU6bCDDlVBUMQEkIG6ub84b0L787w70lNvTnPhCC3s7qbirMtopiebFwgs+50kIkhiLm/OHRFzfnDogXM9im5MVY3C1F4PCoHhpyEFgXG5q4Z6Wl86TeNubwnH37O62AwsPo+mKcV21jd0XuC7yoYgJIQN1cl6gltrkq7eFe7KRFjeKxod0VeazX42gGHve/ldCWKfDrcmx/41f9a4dk2/6YlDeueGjTbKhiAkhA3Qa6qOoBqtA51vftSx9NKr9AlmBDFT5LDkj8JsXHRfmihRkyJkuyidHYoGfYQc//K1Lz8zGrzILTZc35w6IubdUNdsQh/aEnIb2CYOEhowrQr3vgNjO8svqy5eQPRyPrstast61/+1z8HEOiDTVwPt4Ilpp8NZbV7BUMQEkIHi3N+cOsgwmF4KhiAkhA3VzfnDogAAD+/ghQO6XelM9cqaQIHKGeNU3zXYzY5HdHClNC0JYAT5IqUzQWBGPSXTX7i4bn5jl2iXYQocAZHsdQD5nf7o7OF2L2r0E9YsjaX7Ucj2Ccoe6NRcZ6W7wMN2SuVx4KrpixjkpFlRBHOfReY6hZU2u3E2+U7ZsIl8Eh+WnjJusNQBuT4nXZX/lr5K3o2kNM2YkaZH07LAe9EGZlzoVshHf/s8vd0V7hUGAD2LVt4Kjf/+SlmT8a00mz5GJ2mfLIB6xi/+XLKMlmTonY8f+sV23dOSv6hCLNwPwD+8RBa1Og6WF5d2oUagCjkedAIlu9vAwnKobGdRzDkVp87HF9tcesaEPqO7Ss9hhILjzfHyl7ay1NZSGW/ryQa0KK77GJaGpFNBtlj/aA6A4717mLQAvLNlOswNllSfxKR+pmms17SchWxr9dlif+XLJ5RBBrSwVhTWuUzfqYR8ME0/b2Uohz+ejBnUdt2ITseeFfFvGiBY/EDDIHqoPF2XfgB/Z6jWxpEaVo1I7nc605nWyeCD125dCijxSr/e6zcFJhLaH9/Yz2zipeETKyUgpOXuulE7j9ktQWhCTEVi+FCNSV4xmePFyQbZArjAi8dQ3jUPU1ESGVvOWZ4CcmMAYVk+qdnKcNtMj71qHhlel9g4cU1gSjyxcYkl3hSytqQy7flsb9PajP6RlZ70+N/BI9DeGi6C1hmTQtkctzyAVqM2VVu5sL8aAsy1nDKCdFqPJdWgdvfz4hUwE73la0uXpmZ9vgwfVzJrkbqjnSjJ87vhnwAcBX9On7+kIygsZmvdwMRXCF+qElc8gHdJwhQS0H2l0rs2xaVW9uRBZ1VyM0PVV6dHr+vlIXfObzbdtLMb+5UhR+9/k5pi56P4RPoYZ9Rs9LnujfnmO19EPA9iwQ6u9M/8TcjqBlbLYfS4kZEp8TfcBackw/NyRHCN9dkxHucFU7llvJz405xvbFb4b1FLxbHfZL3lAwghHkKQoN3JOZkMd4td+TBmnidok6JV3gdWfHVbKctVHupAs6c1clKbPPnZ+XbvK3UOvSYwJFiT+b7hdyMdh8tO6azPsNs/MYS+F85SERntTBdH9XN06yvLv8H41eIaTp4pc8ytZ3+8Vb6Oc0ssqQpghS7R9OIM72kZ57fbS1HL98XdkG5fD5LMJmiJlX+AHN2xijL6KH5CmIEoD2Rq1/rr7OL8wrw+pPkucAb3Ba+YQufi6UGWFIu4/N7+aKwhzx9QwSF+YReXDDOUcKC5QJigwum7GiYGUXuCCe089YiraYJEKzuGLZCnxCJb91zY2hDAEjO2+FmbVGUAIGtv8pYeZ99j5P1YIWcnWqYY3mj9TDRDHicUeTzGImGcDGZMJ7APikk5A4f8+92wvSvAZnS1LohGwwxr1fS6aIHa20pueh55lrCbbSlbi4IIXE03SH8TqS/eH7PcA9OcPxerzjnyx6Wb6nto/z/+LbKg5deHy54sx9B4ai60WSV3l5eeH/D5PjWJ8X+LuwaE3EIlvREcFCCAUugllwWUhh0MpK7+O60ocr+jK/wQcXtrB6uQEPxw4g7aknxTeu6wKLvbSNxiFWfIgRSmdQZZa+XEcK39CguO6TsT9R11xJaUc3uJ3fg7jmCQ+ObGd3If7oQooU0it/LTRe/HHYqLRCLlvSlKi2+BFN58uGrLnAJmoFU89zIedjTTkL2NUpr1qdfS7c0MA2IwsBdtizYld5E8z1/jEZlqqZPrs0iOR3qIDwNvRWyapkUK/13k2+9XuT9PyKsx/tnpWiLq9lA5Pul4OBfYiQeIsmmLmOXnCcLKx9Z5HgtigRfPXyTrEkm/vvEiLHSoF1pVVCAfoCULGi/lJtkUJNXW+JQzzcaUPxPuLSlJlOQHMbEY9T8Q6b1KoIBc+rJc7Z2E/qS5EJ71DCHxACogG5loafKSQ2Vvv1EovFA57Sg26modhCN2ZhvOCsdOqdeJEnC51BWD9Ra5opdlEbSd+Bevxjqx1f7kPs20CyIoK66bs+YYZ9S31y4lSsxoTWXZ4TS65z1HhKKo1bA5Z8X3nji2CNhLkqLO+NUCWWlVi5nDL1R/EK24/SOAW3YBtLLZ1xR/PHUdqvzvsG3UVeAaww3XKhsS2EXOhk2GNZzwGhAbP2+RSbO3PyigU9mGmDOjmv4zRstLhBdGuG8FA937AS3Zhg7nIPzB8pgGZA+ffzMlqMpjtbxhhrlP3U//eezhCc05jinXGpvosgLT5i/dMCUH+eRzvW95YxErkaLtc2nWFBqzds2jkGmAConI1EpX0wuzMdNnHIm+0+7fYh0bsMXjxiazX6m7m9Kl8Ngyay7t+xs2wkNEgDhE7V9zL9G0I8LIS83AT3oPNYMvmF8VefwGzETlDaf6qGfaXSmnJE79lCY+GUWlAaDeSR93ZSopSJ0gEToi8S2jXo2BnNBttD2fFJpRkCkHGNbGVWvp1j8Y4hJZgvqto3p+SZnHq0msFY8ucoz3pQy3mlYkY+mnVpn8H5dUL0WOmgcBQt6okSG158Zch2pjm27aDoSwJE3quTIpAkPPZ5afGs5nJwmdyf86dh/XGGZ62GnrRYDnPJXcuAq7McJAbLY8fHjNpNoFfKh27/+0LrfV/U2/nByJ4DiP8mFNkmuYOiXOEb81a/TcBIYADr4FUfLbuJdJIftIt7wFeQU/oc9q0MKW0h/ilNksuuKJD17hK/bsN46tYWiUaukXZ3H9TPPz4wCemBUG+uUwaBBl3e6ms2dkEbusWJV0n0vbfz17CoYbeaktbubRSOYBiGjC4K1k8XyvmudX8FnxvA91/BXTutY/waKTYe5ha5WfjeBGaVjaC/9KwzA7L8cynRd96QMVvjsqJzpPJsG5H2ppfqq4Xa5GhtlnGb55jl5LgJU4mBaj6DgKDUUNisUGDdUNRWhYquju4gOYCil/qMS+1r+E19WiN4UMz1OJZtM2HcsGCsfv8VFEUarF1k/hGv9HX/pl7akIw71DRlsayVGITDp7ukCQG+BjWf79l+9I99yXQRdHHmxNC/Y7+ZujXfTtX8BVQMv+1/x0TenioxK9T0jJTWLqbtOyNCt/H8NTUE9SY8zFr72DKVd9pBOEwaN+OErOAWF/kGaP0uk+RCDl229xnf2fYrB/upt43YoWYs4W2io9As06piHhqE29gG/8o7vPk8LNI70pJBASw9aRSnsr4hFxivoJH0vw6PUD2W1ryNOt9goeEDgh9qeyx1zcdEozwz5Yb/Hvss8ZW8GLPUenA94hjVSLNQDs0xjPWl6OvwnLLUvPkeKF249ORPWMLOxrVkTphE9ZVPpZaXdpgy3uUe/lwFQXzkJsch5cDLBzLzrZ0A84mSeW1qY2fFVAdiqRR7PBmZQyi0fY8VCihIQkRUI1LJ0bY5xOCi+UBIKXrthiiLO/FT9VIgeSGb9eT91AM2Xrl8lH9jULa3H9rutCKi4p3k744oxYTtaRDbY02klheCHyn7i1Ygdac4l+lKA0HRpaWQxtELeCZybsOgML+cENdzj2zJ4aBMGYTxx00Y+26ZP7nnqxAYAXhJOdg3O8GQ3BDmnDjbwETAzrKfD84AcULwSRuhm6g/njjUvYNZ3MmB4ef3hC2uY6ZXsG4e75tuDoLWoIq2HyfnO78Fn6YGZuy8MyTeyE7wnqECoDo7RQOgbrwMwe0RNLnBJStlQPfaHwCejipM6OVmeDi+F2Z9pEmZeOolAN61bhfWS7wq3BfIt8NOnwFsLXTq/QimzQUhmef8IO3FC6KoWmgV7W8KYmlo4Cac9bm03QCtSoKXNE6A7wRpvAD2vU8SQIuBO9YyLfyYbxxCE3nmNQnZXy429QqLtDHRR/q+mtCqJqYOFGzDwRy1T5A1NcC5grKVQXyLQfvRUD10FI2kwTtUj7+dxyLPraUo1MIAAfYYl6o0dQRPxO5N/umtwRojSn/o83pOOZvtnHEj8Ng+1OY+IcUXkvq2wTOWx2wKEVKio0pRVayBiHfPXE80s0/YCskEwoluYob6kSZw5KW3Hsr5ZIf4qAsy9RRsQmAv2t03l20k9OdlRd7uNSCMRJjIKCBjziDG1ykck6a2TU7kdhB+zjJPzy2Vq2gs8PhCTN91Gotni2Arxn9gfXR6/jaj1WXb4Uc0LVgeZcuYxAgdX4F0FGP+6awRL6di2In929VPDYE/nyvRIxpPcei2myaDE29sIqE0Y4Y7q4f6AgxFVo2XICYwqmuRdik8MPotzIWYOpdEApjS+Oaw2XWG8OhTUhxDkmMB++rjKH04L8F7ljaki0bY5vkiDd3DZ8V9NE3XaK6N0bdTtdF2h17KzdvJpzxOmdjynBi6o9bLphY1ca+Owp5b27zuaD3twYoC+scpawbakL8hTwK4cWJle8sC/kJX8zBvZogU+zDylzhRuHqFMt0Tr+Byx1HnbcX92RK4yQZhIndut6Ngn9hf5Ef4ru2tgLKX4hsjV+NYeK6motMO3yDM+MD4/dT5L00/9E4GRscNDTJktLnu7TIhoZNM8rEFha60R6rdbVM8QocqLmNKYVpz/kK7AbAkj3Wm9t+cuOv91w4mjebt0JtzwbkZXErv0+KiQ0UN6/ETFApb+STki89K9FpVWdinLgBCjSQYNtc+shXtGzmK6AtqSVTHwu8eo5/wgvLfdHCbpEqs87/FsMBp/Ur4AeyRjBVdnWWA3XkQpb0m9AWe0DuMmpXMWZ6FxmfHM1tC7SA5RFQSWXx6v76gMWk4pji3bCPo5aOiil5JqM+MOt4RP6mdMG/dPaWqNcYODQruJ636nKmLM9+S7Gk7quJhUSog2ARzg1WYUbHv8cM5pL7ltdK+nFGDHs7WgUqVfYFMA37Z+bwLYBiIFyAhOO4Xy0nzhhFUIu+9pp88vOh27UqxPtbSn2qHhl/U4RBpax2i3GCrvOLNpTRd+RtMdyXPhCoxvWYvd9BY5+0qCzSaNG33xglxulZnwS2JxcAP3VCc0M3SE/HGFJmveUBtxdERWf/xH+Y/lfP2tw1jzBVnu8LpRHqkpC40hOjGrDW8abYWoqBRuJ/2RFVuGuLZZRtC5wn2azRM8Vqh0BafzFxKOcMizy2KjPAWOo47p9KwAxn+rI+KEACVCg7bBdBWH7MGwJkyTOsWg1QYnbt0UCSiE2gjf3boAEsk7tK73+VzyshR/UwPFeIwgfZyQgR7RUe2Cmexjf/HQhiO6IZNeRrHDF8gvsBQUiOsG4QprBwLfsl7idBhLZqudBn8l3m7loACjU/zHqOapOi4XphMdzc9Cck+2ZYUZUcwGQHOfk7WOEOpJajTj1ayEQP6ySdVLK4izW5EhVn9vHepjlR2MEQULVGhGzPwfishf/AgMRxZGcl9rHN00D/KnLg2vtbv+m9Wp2VFIDWQcUEKUeE/uqZOWlvj5O3hLRMUIBjV8UuMoj8lVe39i9AYwOAevToAcS6o4ZJb9WWVccreQD0X+SNFOz5KTiqCbXplOq9ldiuSscWQrDAsoHfS4gRR2qWRR8oTFZ2itJyzrZ6Qeib+RBuXpRkXq/ewEyVaTnriAJyFB0Fvffl5GfWrqh2K43L0GF2AEW+rn6ic7Oz5fFjgPpW0EDzI5x9+7o2oyAgBp3piyex+STcsEM9UHl0SmCdhB+/CgfznQtkx5PHqaXe11SRuVRFklGTV7Z4Lb1vQA0swh+v79lH8BeAOpyD5dQYB3QG3LsL2qoE37aMGjNU8dnlvtI/3sU/cuZxNdUtAw39qW3i4SuWfEsUNshywHGkKoslJPYVHO+Lxe9TdvuCkb/BEBeBmXwdqtQN85Xxm9Lqz2yUa+y9BTTFtvB/YfbIbaWDL35Yo/1ZDlkWjmbHv8g1VOrNtMufOOilGJCAwE5R7thprlxU9zEnSe4/5L+k8O6zeerbpG8u1KAuSMiRBIneEKicrcDOFr5P4Pohzi/La3oLWv7JtmWOpl3PHx+i6ZACPLflD746qJXb5A42nu1+UjGUaIy7KSSX8dCO2F6kmregKsoRcCDJUor380a4buAk7WXUGho2/pSiIGFphTXrym4WSAHKgJuUO5TUy+A0NXG/Zgyd5Y0eouCX5MpuaC/dzXGcQPA8C3bjRjqd74yZHFZB/K/lRfcX0vOHI0MvhmEAVNEQGnaSA8T+NG6ePpMcvS42wbgpNXH8c2p51paeN2qSP8qUiAxAPZ900PZ/ECn/vheBqK4XUmMd5nPa1LT2uHZfYB19UFbju24pyotEhmfGAj3nAIZlxk6tgdJV6ePMiyNCfYprpRShORtoLeecEv+f6oKEaQTHl4ttZaNdovIcyUSIGdIel+44iwzTKgijvqWHJEmbQy+rWA5H3vmycIrauf0mjG48+cWw3dv2TzKdMqxrBPyjyrZeK1aFYKF+3afk3leOUcL1zsOZD+WQjInnr0XfXVvyIjS+hkWoZRG1alw9xyahFcJBmEfw4ebVuZXo6R2DzHC1jSJ7eJCb30a5dkvxKSHx9GaQAKDBDaJfQAvBTt1GhdMf9mBOL/a1fxvHjXlcORPPzCyoPCgSwZ6w6dB9guF/Cc30au9AjQZYyfxvi/aW3FyMXXgq6ilk9NiWj05q+qTOx61ZfW31k5hbgXzqBpDCzTFEQtlyI6kROD7hB46Idmy0doOgZ0k6R8bBzdaA/Ym/wiPnm0f9TUKdKoNVY1rGG1q+AWaoFijGZP9Th7q/cDia7TeEpuBq6CbbcWjxXNt+/4zQWJrlltl5xY7m/JeyIffeiZ6msx6YAzRPbHJJXzl3/Kthql97ZCOGCVoXk2Jy/K8w66I24sTwgsvMCML8sGsTYY1m7Wu32HgBTiCJGzbQJ741YNIzIKxFAEp14lNruDurHQG+8ygFxK6aB+w3m/TAl2jrqORqErR3ndOufOYxWTghSbirEZbVnjaQdftF39qCogp//2VIteOhU4QOcpoKZmhzu4aDpwIHl0uCEtJ0tZm8KjhG8HGCcydGpe0BzajlpTzcZ7ZqlsTCjvKVRpvCg1mNycWmoaNdhzz/3LyTbDnfbKl6xmG100Sd/g0MfptymETXyyo2SdgMoj+BZN1wIsR0lLyUdc/7OgQTEfWjvm9fyu9H9EYguvc+nSQQEHN9PqR4qfhJC0rSyXGRrlglCMQiJAZEqR1SKI8KMN7bYHM821jkm6d8l0j1bsIswSQHyCnGyy7bWMkv1DKMD4OPxgBXFrIIS0eQMqzxLo+YK0F5WYh+L+WHpvGYCZFTBxA/x4bK841O3p9b1nxTPmVkm66XyZZ6VF9N7YBnAL5JOmRwearhrW7SKEGXAV0/BJlN54gDoNuWtdy8MHOZYhkaogZVzuHhb8XUzbMORXPigmWBrkyiQAgNlZYgkALXB4dAS+uZi1IGvOi8YJ+Ee2RDD/qdk8O+eVdkCv9Yq6FLW4eHvFc5svjgzFp5lEMsQjPtk6r+8CdX7Zh1t5uh7KrTowIyRjWFC9p5OVp6Y2LosGNxOn2b5xjD5/87S+KNmVNG3m2I9Or9l+8NvHhrNpHpFK+3C8rZggEqtGP5LqzGTvro1kTUCOL+fzrwpxZVJqWlG2n4rPiC7TUNulohNER51kjWc0dOPdC60l9pzLC1KyiT0oMdy2tIRp/dGeG+2HuCDAPPQw+pzSrcOpbReVpmv4VVKM0qGVZPUFfmf4EmlAxgciLPpQFIreWiCtXH5Tv+ie8J9s8/foZWJZ4msP+2x0CwvinrGY3vDolu3xKbPv2I+2QZwzaZl8+8xE0vbxp34OKzgKd7t3OMAdll+myx/trB9Wl1w/TnJ/RYnkDSh63StsXcqB+Nv6k8onEJ7FnonkEeLvU65UZummQ2zPa/rgFB/UToTOJlmyktthfViwoEBUy93oIuzr7DGtKX2eHTK3cMfcbA7uE7Qs8bQzZhWe4t5o+nYAAVKZJloFOw+TTowEMuWTpooEHgNhyznDafy9AvYNRJ0XTnQ31xacRhDZrG8aEDSWDZVNYhy6Nk0YzEs1YVnlpXeZVW1la6L/3r9PMghbHRx11zGbMBwKZScBRZCjEqVKobDm6iN2PG3+zpwiTjchooiF+dfWOdUvhgnfFty1JIWCygBeWbL0CJsX9VvRWzC+LyprgUZ/WjjcxiXboTloMUREjm5U8FKljQ66KNCz/Vx0BENOCfyrUAs92cdQ2EF0bgTNnPPX3C+DRfK1suGIHPk6OkpehpSpEUT88haW+U+I1BfTHMBD2zlZwBqy70loA/syjRTyGO5Fd8ldZPI0/jetatUt8zJauC/E7h350LYByzxdqu5Zdr+n1W5hgk25x8jLRaHXg3czhyAWScFPAXpg9Z3xLFPYR9eOTaSrhv1mCBHVgq+QFoj5fVakqOn+fRoGKPPsGkL/pn01xrvzkuJ0q10lvO4btliiiubfvNTPkDfSgg9+Au36DFfzcec8lxrcRgHQOGgmkQ+oU7cVSj3Xs8z4aOATQdBC2N9+xWfCKppy8mYSuXokIgiMOc7Oq/w/Mz56PpEE8IkY7YE61flaYGzZYuaTrsksm8MfltQs8ay+REx3gab8PBXPxmq3CKZLou1Q0roRWqpvNjR7WwoO4gqA/jeLEOel+Nhvtwg/AuEhyZw4uFblj3+ocgAUQnKkXTk5qyLC+PazaU05GPeSQTBmPz+JH4zGse9bnMaSeb0qd/SCem7HCf+L7HtJBnQbbD3kPJ3UFnl+k/g0g8lMDn72F50ABAve8k+gfiqT86hj0nFscWSo4LC/cHdbb3+HYHMRTYIzT2SBeZDtdZsviQCvC+ZqFDnwL3zeV+DJ3RMzdga7zLwssgpLUuYA/J8gTwquKrNE81qO3HXRSwpRj4utUmGOSZwzPQWInnMvXPpn8Q1YmzLBbNzDALJR/TumnSp21duYp4G3sELMtAmOeazZJYClVIPDXEyh1Q2EwUtw0Z6WCFhZSaHj7FoRsqYVlhQjxYAcefP+AAA1rY7swUhkeM56PKa7PYw58YQZnkA5rPCEkHRzAqu+nB+Zt431hjhuSaXup9tlm21HymT0PDsjDmBB7klJB0z6r0Qv5jin8nNjbNltZfUHtYNLMNhe515W4g+PNNQ3kYkL7oyDwMjW8EkRnteeAQYOB9RUsycjY1ncQ9BkLqUJXgpCABLSCGWKQNupmdkXtAD0UWhRDvayEiDcLFAEQY4WbVurbqmR2wt3NV4+9LQTzG+XS5nkSg+FtVAITdfMXDZ1MUnDV3TnM0VtVwu+9t3iUFzLGDeI2B2k8yOJ+l6zrwLchLg1IZ+hQf2NX+K6k9HhZAu+H5g4imCrNcD/eFxa38zFpIMC7oDEi8nlAOOWdx5SbZqnB6oa8akadhhKYQHot7A0GQSZdxrMS59uDf/VOBzfRNsyv3RAxvLFqFOUnaztOWV43Ixs2MZhnWBRnB69yKRAiv6mmKxgpF4QWmb9VXhSVvt8X4WVnpzF+X97XYw2pjGix4NGvZRyAPcUo1/6i7OTTVjKRQTVaNoG4FhyhbzMYRibBFs6WH9x0iTA59u+Zluwl0DIKibSsjaXOE6HNXa56ctbDumzF3KFnHv/Yf05Yh17wRge9NnhLaysobooWr55F1DLySg1DQmrLRhInJ2s9b6OoJ5YruQD3fFklt80QTgCkL9yqNBQKP/Ad0z4cTugjkBOdLtFAgA7nwdzL+k3/3zxO/jBpuofy0KvTIhuAGLuX1ArZHsfnbb8n4XUJdhkZVEEUu+xK9vWnaBYdc1Pp/hPn8/P1qBoBJ6rtszGshCB59mNQGJGCWUJOFK8dB4ySC0Sw8vHy7WvRxYQfZCBm6cYjmFyo954rrDCkjHBS2VZKHiXIOAOvYtYNaCpI1PrlDo//Ghrh3r6Br3eAARoN00iVEFpUSYjntof5leeH8KZfFAjJCpzvVe2aInLtr10Gdv5FsXAxjh3xwLcnRZQorCqTWJZ1mKz2kfwJgVKNuzsNRRIaiCt6Llsarah36WMkD6S8JCwqjzootheQ316MmHrdhHLAkti0fKTrvyl6fMsVKQl8Lwtni7f2vw7zmYdNoe6PDdImDvw9CbJNsHz/tjXrsVAiDRFFAwuD/vwxm5dboSSZLj8391DkzDvc4eDJQO7EUXjlqUrxFGIb19i7L06rWOQ60gPIiUyec3kGeZmq6NJXAbvIhKU77Pbp6TXjRXfGJUfdhZOMx8cxTWBA+sMzMjpiQBlldUPX2n+nMV2CkVvrs7AvZdoM8z01VU32BydWAMiN04v7g3DVRqFYoHmNYHxp3mFLU5JB4OSCFJ/P9fC4YKiU0B8+qc4MqEDms3QuZzzSDtaI6oTmUDJnTEYAh6Rg9dItZTIaBt0i7mfPOTcCDwaLoJQyIdtPbpYIShoBg3yzdFrNQg9ouXc7KbpSXKzXbbxCqr1HX2EOAZ1O5/eRj+4dUAfFIfY82guhTEMYbSdDsZ5VcilakdEHyLeWHoO8ibZcee/uBPmXKL7MB1ZdCmZNQDUp63ORkh4AIAEc0lafSlO1WYF04NTv7RavRYncqsbl4CxIo8BAAAAAAA';
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：[多亮, 谁的颜色, 花纹错开, 多暗] ——
const BI={tod:0,hed:1,mth:2,eye:3,lid:4,ton:5,coi:6,plt:7,rok:8,lot:9,bud:10,lef:11,ree:12,crw:13,ing:14};
// 每个人的颜色：没有红色
const PCOL=[[.05,.05,.05],[.020,.400,.190],[.640,.640,.600],[.030,.190,.620],[.900,.300,.020],[.360,.090,.560],[.030,.520,.560],[.860,.600,.030],[.820,.240,.420],[.380,.560,.050],[.170,.160,.190]],PLU=new Float32Array(PCOL.flat());
// 金蟾鼓起来：两边脸颊、喉咙、肚子、咽下去的那一包。uBu 球心和大小，uBa 鼓多高
const BUL=`uniform vec4 uBu[5];uniform float uBa[5];
void bulge(inout vec3 p,inout vec3 n){vec3 q=p,m=n;for(int i=0;i<5;i++){float a=uBa[i];if(abs(a)<.0005)continue;vec3 e=q-uBu[i].xyz;float R=uBu[i].w*uBu[i].w,k=1.-dot(e,e)/R;if(k<=0.)continue;float r=max(length(e),1e-4),A=a*k*k,t=1.+A/r,d=max(1.-4.*a*k*r/R,.08);vec3 u=e/r;p+=u*A;m=m/t+u*dot(u,m)*(1./d-1./t);}n=normalize(m);}   // 从球心往外推，上下唇一起动，嘴线干净
`;
const VBE=f=>HEAD+OCD+BUL+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec3 p=aP,n=octd(aN);int b=int(aC.z*255.+.5);if(b<3){bulge(p,n);if(b==1&&floor(floor(aC.y*255.+.5)/32.)==2.){vec3 c=vec3(p.x<0.?-.62:.62,1.905,.30),e=p-c;p=c+e*max(1.,.49/max(length(e),1e-4));}}
 vec4 l=vec4(p,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=b;vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 舌头：湿湿的，光照得进去一点
const TNG=`vec3 tng(vec3 N,vec3 V,vec3 w,vec3 S,float A,vec2 q){float a=texture(uNz,q*1.7).w,b=texture(uNz,q*6.).x;Sf s;s.alb=mix(vec3(.185,.0070,.0080),vec3(.300,.0190,.0160),a)*(.45+.55*A);s.F0=vec3(.026);s.em=vec3(.034,.0012,.0012)*(.5+A);s.N=normalize(N+(texture(uNz,q*9.).xyz-.5)*.10+(texture(uNz,q*2.3).xyz-.5)*.16);s.ro=.30+.14*b;s.ao=A;vec3 c=lit(s,w,S,1.6);float r=pow(1.-max(dot(N,V),0.),2.5);vec3 h=max(c-.80,0.);c=min(c,.80)*vec3(.58,.165,.150)+h*vec3(.75,.58,.54);return c+vec3(.13,.0060,.0050)*r*uAmb*.5;}
`;
// 材质：0 老青铜 1 鎏金 2 黑漆 3 石头 4 荷花瓣（白玉带粉） 5 宝石 6 眼睛 7 绿玉
const FBE=HEAD+ENV+SHD+GLD+TW+TNG+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uFg;uniform vec3 uPl[11];uniform float uGl,uEy;   // uMr 倒影那一遍；uFg 远的地方多雾；uGl 肚子里的金光；uEy 眼睛多亮
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
float gR=0.;vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx,float od){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.15+cc*1.2+od*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.055,.024,.0095),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,gR+mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
// 老铜：底是黑褐色的氧化层，凸的地方磨得发金，凹的地方黑垢加一点铜绿
vec3 brz(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx){vec3 P=vL*1.35+vG.z*.37;float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5;
  float rub=smoothstep(.10,.72,clamp(.95*cx+.80*smoothstep(.47,.62,a)*.45+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10,0.,1.)),gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.);
  vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),rub);F0=mix(F0,vec3(.030,.022,.012),smoothstep(.25,.85,gr)*.9);gK=vec3(.020,.0085,.0035);gE=vec3(.95,.72,.42);return gold(toW(normalize(B+f1*.07)),V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),gw=vG.x;int m=int(vM+.5);float pr=length(vL.xz);if(vB==7&&pr<1.47&&m==2){B=normalize(vec3(-.1141*vL.x,1.,-.1141*vL.z));N=toW(B);nv=max(dot(N,V),.03);fr=pow(1.-nv,5.);w3=vec3(0.,1.,0.);A=mix(.92,A,smoothstep(1.40,1.47,pr));}
 if(vB==5)c=tng(N,V,vW,vS,A,vL.xz*1.6);
 else if(m==0)c=brz(B,V,w3,A,cc,cx);
 else if(m==1){float k=vB<5?1.05:vB==13?2.6:vB==8?1.5:1.7;c=gld(B,V,w3,vL*k+vG.z*.3,A,cc,cx,vB<5?.26:.42);if(vB==7)c*=mix(.34,1.,smoothstep(1.40,1.52,pr));if(vB<5&&uGl>.002)c=c*(1.+.45*uGl)+vec3(1.,.42,.070)*uGl*(.020+.55*smoothstep(.02,.55,(1.-A)*.8+cc)+.42*pow(1.-nv,3.));}
 else if(m==2){float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0062,.0050,.0046)*(.7+.6*b);s.F0=vec3(.055);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.04));s.ro=vB<3?.46:.17+.12*b;s.ao=A;if(vB==7)gD=0.;c=lit(s,vW,vS,1.7);if(vB==7){vec3 R=reflect(-V,s.N);c*=mix(vec3(.46,.40,.34),vec3(.085,.070,.056),smoothstep(.05,-.42,R.z)*smoothstep(1.,.55,R.y));}
  if(vB<3){float d=smoothstep(-.75,.95,vL.z);c=mix(vec3(.0040,.0010,.0009),c*vec3(.16,.060,.050)+vec3(.022,.0034,.0026)*A,d*d);c+=vec3(1.,.42,.085)*uGl*mix(.95,.025,d)*(.15+.85*A*A)*(.55+.9*pow(nv,1.5));}}
 else if(m==3){vec3 P=vW*.6;float a=tw(P*.55,w3),b=tw(P*1.9+a*.3,w3),g=tw(P*6.7,w3);vec3 f=tri(P*3.1,w3)-.5;Sf s;s.alb=mix(vec3(.040,.040,.038),vec3(.170,.165,.150),clamp(.5+2.2*(a-.5)+1.3*(b-.5)+.6*(g-.5),0.,1.))*(1.-.6*cc)*(1.+.35*cx);s.F0=vec3(.040);s.em=vec3(0.);float wt=smoothstep(.22,.02,vW.y);s.alb*=1.-.6*wt;s.N=toW(normalize(B+f*.32+trs(P*1.3,w3)*.25));s.ro=mix(.42,.16,wt);s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 荷花瓣：越外面越粉，里面点着一盏灯，光从花瓣透出来
  float a=tw(vL*3.1,w3),y=clamp(vL.y*2.6,0.,1.),pk=smoothstep(.10,.95,y)*(.75+.5*(a-.5));Sf s;s.alb=mix(vec3(.66,.60,.46),vec3(.62,.22,.26),pk)*(1.-.55*cc)*(.45+.55*A);s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.,w3)*.05));s.ro=.34;s.ao=A;c=lit(s,vW,vS,1.7)+s.alb*vec3(.10,.085,.080)*A;c+=mix(vec3(1.,.60,.26),vec3(1.,.34,.22),pk)*uFc.r*gw*(.16+.55*pow(1.-y,2.)+.22*pow(1.-nv,2.));}
 else if(m==5){vec3 C=uPl[int(vG.y+.5)],n=N,R=reflect(-V,n),T=normalize(-V*.75-n*.66);float in2=pow(max(dot(n,V),0.),1.4),fc=mix(tw(vL*6.+n*.30,w3),tw(vL*2.+n*.22,w3),.45);
  c=C*(env(T,.10)*1.5+env(vec3(-T.x,T.y,T.z),.02)*.8+dif(vW,n)*1.1+uKeyC*max(dot(n,uKey),0.)*.16+vec3(.055)*uAmb)*(.35+.9*fc)*(.4+.6*A);c+=env(R,.012)*(.055+.95*fr)*A+lan(vW,R,.06)*.30+C*(.35+.9*in2)*.5;}
 else if(m==6){ // 眼睛：琥珀，一丝一丝往瞳孔收；瞳孔是黑的；外面一层很亮的水
  vec3 L=normalize(vL+1e-5);float r=length(vec2(vL.x*.72,vL.y*1.5))/.27,q=atan(vL.y,vL.x),st=texture(uNz,vec2(q*.9,r*.16)).x*.6+texture(uNz,vec2(q*2.3,r*.3+.4)).y*.4,pu=bq<-.5?1.:0.;vec3 am=mix(vec3(1.,.52,.080),vec3(.52,.130,.012),smoothstep(.45,1.15,r+.5*(st-.5)))*(.55+1.0*st);
  c=am*(uAmb*.30+uKeyC*max(dot(N,uKey),0.)*.40+dif(vW,N)*.9+uEy*1.3)*(.35+.65*A)*smoothstep(-.35,.35,L.z+.10);c=mix(c,vec3(.0016,.0010,.0008),pu);c+=env(reflect(-V,N),.02)*(.040+.96*fr)+lan(vW,reflect(-V,N),.05)*.12;}
 else{ // 绿玉的叶子
  float a=tw(vL*1.7,w3),b=tw(vL*5.3,w3);Sf s;s.alb=mix(vec3(.0060,.0290,.0165),vec3(.0230,.0780,.0360),clamp(.5+1.8*(a-.5)+.9*(b-.5),0.,1.))*(1.-.5*cc)*(.5+.5*A);s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.1,w3)*.10));s.ro=.26+.14*b;s.ao=A;c=lit(s,vW,vS,1.7);}
 {float k=pow(1.-nv,3.)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(vec3(.150,.190,.270)*uAmb+uFc*vec3(1.,.62,.24)*.10)*k*(.20+.50*A)*(vB<3&&m==2?.04:m==3||m==5||m==6||vB==5?.25:.85);}   // 背后的月光勾出来的边
 c*=mix(1.,.06,vG.w);{float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);c=mix(c,uFg.z*vec3(.0075,.0110,.0150),f);}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 金币：身上的字和花纹开机的时候照细的模型拍成一张（左边正面、右边背面） ——
const VBK=HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC;uniform float uSd;out vec3 vN;out vec2 vC;void main(){vec3 n=octd(aN);float q=floor(aC.y*255.+.5),s=uSd;vN=vec3(n.x*s,n.y*s,n.z);vC=vec2(aC.x,(q-floor(q/32.)*32.-16.)/15.);gl_Position=vec4(aP.x*s/.1625,aP.z/.1625,-aP.y*s*12.,1.);}`;
const FBK=HEAD+`in vec3 vN;in vec2 vC;out vec4 o;void main(){vec3 n=normalize(vN);o=vec4(n.xz*.5+.5,vC.x,clamp(vC.y*.5+.5,0.,1.));}`;
// aD [在哪里, 多大]，aE 转向，aF [多亮, 每一枚不一样, 多暗, 0]
const VCN=f=>HEAD+`in vec3 aP,aN;in vec4 aD,aE,aF;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vM,vW,vS,vN;flat out vec4 vQ,vF;'}vec3 rq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 w=aD.xyz+rq(aE,aP*aD.w);${f?'':'vL=aP;vM=aN;vW=w;vN=rq(aE,aN);vQ=aE;vF=aF;vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;'}gl_Position=uVP*vec4(w,1.);}`;
const COINF=`uniform sampler2D uCo;
// 一枚金币的面：q 是面上的位置（−1 到 1），sd 1 正面、−1 背面。回来 [法线 x z, 遮蔽, 凹凸]
vec4 face(vec2 q,float sd){vec2 u=clamp(q*.4923+.5,.004,.996);return texture(uCo,vec2(u.x*.5+(sd<0.?.5:0.),u.y));}`;
const FCN=HEAD+ENV+SHD+GLD+COINF+`in vec3 vL,vM,vW,vS,vN;flat in vec4 vQ,vF;out vec4 o;uniform vec4 uMr,uBx;vec3 rq(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);float A=1.,bq=.35;if(abs(vM.y)>.9){if(max(abs(vL.x),abs(vL.z))<.0360)discard;float s=vM.y>0.?1.:-1.;vec4 t=face(vec2(vL.x*s,vL.z)/.16,s);vec2 g=(t.xy-.5)*2.;N=normalize(rq(vQ,vec3(g.x*s,s*sqrt(max(1.-dot(g,g),.04)),g.y)));A=t.z;bq=t.w*2.-1.;}
 {float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}float nv=max(dot(N,V),.03),cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),n1=texture(uNz,vL.xz*2.1+vF.y*7.).w,n2=texture(uNz,vL.xz*9.+vF.y*3.).w;
 float pat=clamp((1.-A)*1.5+cc*1.1+.35*smoothstep(.50,.75,n1)-.5*cx-.10+.22*vF.z,0.,1.);vec3 hi=mix(vec3(1.,.620,.180),vec3(1.,.560,.130),fract(vF.y*5.3)),F0=mix(hi,vec3(.110,.046,.014),pat);gK=vec3(.030,.0085,.0016);
 vec3 c=gold(N,V,vW,vS,F0,mix(.17,.42,pat)+.16*(n2-.5),A*mix(1.,.62,vF.z),1.3)*(1.+.42*cx)*mix(1.,.72,vF.z)+vec3(1.,.52,.14)*vF.x*(.14+.5*pow(1.-nv,2.));if(uBx.w>.001){vec3 R=reflect(-V,N);float bx=smoothstep(.55,.995,dot(R,uBx.xyz));c+=mix(F0,F0*F0,.45)*uBx.w*(.04+.80*bx*bx+.34*smoothstep(.10,.9,cx))*A*A*mix(1.,.55,vF.z)*(.80+.34*fract(vF.y*3.7))*vec3(1.,.90,.74);}o=vec4(keep(c)*uDim,1.);}`;
// —— 天：半夜，一轮大月亮、薄薄的云、远山、对岸几点灯火。月亮本身另外画（要很清楚） ——
const HIL=`uniform sampler2D uNz;vec2 hil(float az){float a=texture(uNz,vec2(az*.36+.3,.37)).w,b=texture(uNz,vec2(az*1.3+.1,.71)).w,c=texture(uNz,vec2(az*.62+.6,.13)).w,d=texture(uNz,vec2(az*2.9+.2,.53)).w;return vec2(.022+.085*max(a-.30,0.)+.014*b,.010+.055*max(c-.34,0.)+.010*d);}
`;
const FSK=HEAD+HIL+`in vec2 u;out vec4 o;uniform vec3 uF,uR,uU;uniform vec4 uPj,uMd;uniform float uT,uFl,uK,uSt,uMg;   // uMd 月亮在哪个方向、多大；uSt 星星多亮；uMg 月亮变成金的
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 sl(vec2 g,float th,float sz){vec2 i=floor(g),f=fract(g)-.5;float h=h2(i),r=length(f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.7);return mix(vec3(.72,.82,1.),vec3(1.,.86,.62),fract(h*53.1))*step(th,h)*smoothstep(sz,0.,r)*(.35+1.3*pow(fract(h*17.3),3.))*(.65+.35*sin(uT*(.8+h*2.6)+h*40.));}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl>.5)d.y=-d.y;float el=d.y,az=atan(d.x,-d.z),an=acos(clamp(dot(d,uMd.xyz),-1.,1.)),h=max(an-atan(uMd.w),0.);vec3 mc=mix(vec3(1.,.86,.62),vec3(1.,.62,.20)*1.5,uMg);
 vec3 c=mix(vec3(.0070,.0125,.0190),vec3(.0014,.0030,.0080),smoothstep(-.02,.50,el));c+=mix(vec3(1.,.66,.30),mc,uMg)*(.100*exp(-h*16.)+.017*exp(-h*4.))*smoothstep(-.10,.06,el+.05);
 if(el>-.03){vec2 g=vec2(az,asin(clamp(d.y,-1.,1.)))*vec2(max(cos(asin(clamp(d.y,-1.,1.))),.25),1.);float fd=smoothstep(.02,.40,el)*smoothstep(.02,.30,h);c+=(sl(g*24.,.84,.10)*.36+sl(g*44.+7.,.78,.13)*.17)*fd*uSt;
  float n=texture(uNz,vec2(az*.34+uT*.0011,el*1.9+.3)).w*.62+texture(uNz,vec2(az*.95-uT*.0016,el*5.2+.1)).w*.38,cl=smoothstep(.47,.70,n)*smoothstep(.0,.10,el)*smoothstep(.75,.25,el);c=mix(c,mix(vec3(1.,.72,.42),mc,uMg)*(.008+.13*exp(-h*6.)+.016*exp(-h*1.6)),cl*.60);}
 {vec2 m=hil(az);vec3 ms=vec3(.0085,.0125,.0170)+vec3(1.,.70,.40)*.045*exp(-h*4.5);float w=.0022;c=mix(c,mix(ms,vec3(.0026,.0040,.0062),smoothstep(.0,.085,el)),smoothstep(-w,w,m.x-el));c=mix(c,mix(ms*.9,vec3(.0012,.0019,.0030),smoothstep(-.005,.040,el)),smoothstep(-w,w,m.y-el));
  vec2 g=vec2(az*52.,(el-.004)*120.),i=floor(g),f=fract(g)-.5;float k=h2(vec2(i.x,3.));if(i.y==0.||i.y==1.)c+=vec3(1.,.56,.20)*step(.72,h2(i+5.))*smoothstep(.22,.03,length(f*vec2(1.,.8)))*(.35+.5*k)*(.85+.15*sin(uT*(1.+k*3.)+k*50.));}
 if(el<.004)c=mix(c,vec3(.0075,.0110,.0150)*.9+vec3(1.,.70,.40)*.022*exp(-h*4.),smoothstep(.004,-.004,el));
 o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform float uK;void main(){o=vec4(textureLod(uS,u,0.).rgb*uK,0.);}`;
// —— 月亮：数字刻在上面，深色的字、金色的边。全中的时候翻过来，变成一枚大金币 ——
const VMN=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uMd;out vec2 u;out vec3 d;void main(){u=(aP*2.-1.)*1.03;vec3 r=normalize(cross(uMd.xyz,vec3(0.,1.,0.))),t=cross(r,uMd.xyz);d=uMd.xyz+(r*u.x+t*u.y)*uMd.w;gl_Position=uVP*vec4(uCam+d*60.,1.);}`;
const FMN=HEAD+HIL+COINF+`in vec2 u;in vec3 d;out vec4 o;uniform sampler2D uNm;uniform vec4 uMo,uMn;uniform float uDim,uT;   // uMo [翻到几度, 字多亮, 字跳多大, 月亮多亮]，uMn [十位, 个位, 几个字, 0]
vec4 dg(float g,vec2 p,vec2 dx,vec2 dy){vec2 q=vec2(p.x/.8889+.5,.5-p.y);if(g<0.||q.x<.01||q.x>.99||q.y<.01||q.y>.99)return vec4(.5,.5,0.,0.);vec4 t=textureGrad(uNm,(vec2(mod(g,4.),floor(g/4.))+q)*vec2(.25,.33333),dx*vec2(.28125,-.33333),dy*vec2(.28125,-.33333));vec2 e=smoothstep(vec2(.01),vec2(.09),min(q,1.-q));return mix(vec4(.5,.5,0.,0.),t,min(e.x,e.y));}
void main(){vec3 D=normalize(d);float el=D.y,az=atan(D.x,-D.z);{vec2 m=hil(az);if(el<max(m.x,m.y))discard;}
 float ca=cos(uMo.x),sd=ca>0.?1.:-1.,aw=max(fwidth(u.y),.002);vec2 p=vec2(u.x/max(abs(ca),.02),u.y);float r=length(p),e=smoothstep(1.+aw*(1.+1./max(abs(ca),.05))*.5,1.-aw*(1.+1./max(abs(ca),.05))*.5,r);if(e<=0.)discard;
 float z=sqrt(max(1.-r*r,0.));vec3 c;
 // 字
 vec2 g=p/(uMo.z*(uMn.z>1.5?.94:1.12));vec4 t=vec4(.5,.5,0.,0.);vec2 gx=dFdx(g),gy=dFdy(g);if(uMn.z>1.5){t=dg(g.x<0.?uMn.x:uMn.y,g-vec2(g.x<0.?-.385:.385,0.),gx,gy);}else if(uMn.z>.5)t=dg(uMn.y,g,gx,gy);
 float w=max(fwidth(g.y)*2.6,.035),tx=smoothstep(.47-w,.47+w,t.b),bv=dot(t.rg-.5,vec2(-1.,1.));
 if(sd>0.){ // 月面：深一块浅一块的海、小小的坑
  vec2 s=p*(.5+.18*(1.-z));float a=texture(uNz,s*.42+vec2(.13,.52)).w,b=texture(uNz,s*1.05+vec2(.61,.22)).w,q=texture(uNz,s*2.9+.3).w,k=texture(uNz,s*2.9+.3+vec2(.006,-.006)).w-q;float mr=smoothstep(.44,.66,a*.72+b*.28);
  c=mix(vec3(1.16,.945,.600),vec3(.70,.500,.270),mr*.86)*(.92+.42*(b-.5)+.26*(q-.5))*(1.+k*3.);c*=(.74+.26*z);c=mix(c,vec3(1.25,1.02,.66),smoothstep(.945,.995,r)*.45);c*=uMo.w;
  vec3 ink=vec3(.0300,.0135,.0050)+vec3(1.,.56,.16)*.10*uMo.y*0.;float ed=smoothstep(.10,.30,t.b)*(1.-tx);c=mix(c*(1.-.40*smoothstep(.05,.6,t.a)*(1.-tx)),vec3(1.,.70,.26)*(.55+1.5*max(bv,0.)),ed*.85);c=mix(c,ink+vec3(1.,.60,.20)*.40*max(-bv,0.),tx);}
 else{ // 金币那一面：一圈边、一圈小珠、中间放字
  float a=texture(uNz,p*.6+.2).w,b=texture(uNz,p*2.6).w,q=atan(p.y,p.x),rim=smoothstep(.905,.925,r),bead=smoothstep(.34,.16,length(vec2((fract(q*11.4592)-.5)*.0873*r*11.5,(r-.845)*11.5)));vec2 n=p/max(r,.01)*(smoothstep(.885,.905,r)*smoothstep(.93,.905,r)*-1.2+smoothstep(.97,1.,r)*1.3);n+=(t.rg-.5)*vec2(2.6,2.6)+(vec2(texture(uNz,p*1.7).x,texture(uNz,p*1.7).y)-.5)*.30;
  float L=.42+.55*smoothstep(-.6,1.4,dot(n,vec2(-.55,.83))+.5*p.y-.30*p.x+.35)+.5*pow(max(0.,1.-abs(dot(p,vec2(.55,.83))-.18-.5*sin(uT*.9))*2.6),2.)*.55;c=mix(vec3(.62,.285,.040),vec3(1.25,.80,.30),clamp(L,0.,1.2))*(.82+.34*(a-.5)+.3*(b-.5));c=mix(c,vec3(1.35,.92,.40)*L*1.15,max(rim,bead)*.7);
  float ed=smoothstep(.10,.30,t.b)*(1.-tx);c=mix(c*(1.-.35*smoothstep(.05,.6,t.a)*(1.-tx)),vec3(1.55,1.10,.50)*(.50+1.3*max(bv,0.)),ed*.85);c=mix(c,vec3(.040,.0150,.0040)+vec3(1.,.60,.20)*.34*max(-bv,0.),tx);}
 float hz=smoothstep(.0,.075,el-hil(az).x);c=mix(vec3(.040,.046,.052)+c*.45,c,hz);o=vec4(c*uDim*e,e);}`;
// —— 水面：很静，一点点波。照得出月亮和金蟾；全中的时候，水面整片变成金币 ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;uniform float uGd;out vec3 vW,vS;uniform mat4 uSM;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),uGd*.10,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+SHD+GLD+COINF+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[12],uFg;uniform vec2 uRs;uniform float uGd;uniform vec4 uKo[3];   // uRp 一圈一圈的波 x z 多久 多大；uGd 金币海铺到哪里；uKo 三条鱼 [x, z, 头朝哪里, 摆尾]
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
// 金币铺成的海：三层，每一格一枚，歪来歪去，最高的盖住低的
vec3 sea(vec2 p,vec3 V,float D){float bz=-9.,sd=1.,se=0.;vec2 be=vec2(0.),bt=vec2(0.);for(int l=0;l<3;l++){float fl=float(l),ca=cos(fl*1.1),sa=sin(fl*1.1);vec2 q=mat2(ca,sa,-sa,ca)*p/.265+fl*3.7,i=floor(q);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y),h=h22(c+fl*17.),e=q-c-.5-(h-.5)*.7;float r=dot(e,e);if(r>.36)continue;vec2 k=(h22(c*1.7+fl*5.+9.)-.5)*1.15;float z=h.x*.5+fl*.24+dot(e,k)*.9;if(z>bz){bz=z;float a=h.y*6.2832,co=cos(a),si=sin(a);be=mat2(co,si,-si,co)*e/.6;bt=mat2(ca,-sa,sa,ca)*k;sd=h.x>.35?1.:-1.;se=h.y+h.x;}}}
  if(bz<-8.)return vec3(.020,.008,.002);float r=length(be),hl=step(max(abs(be.x),abs(be.y)),.225);vec4 t=face(be,sd);vec2 g=(t.xy-.5)*2.*smoothstep(26.,8.,D);vec3 N=normalize(vec3(bt.x*-.55+g.x*.8,1.,bt.y*-.55+g.y*.8)),w=vW;float A=mix(1.,t.z,smoothstep(26.,8.,D))*smoothstep(1.02,.90,r)*(.55+.45*smoothstep(-.1,.9,bz));{float k=dot(N,V);if(k<.05)N=normalize(N+V*(.05-k));}
  float pat=clamp((1.-A)*1.1+(1.-t.w*2.)*.5,0.,1.);gK=vec3(.050,.016,.003);vec3 c=gold(N,V,w,vS,mix(vec3(1.,.62,.18),vec3(.20,.085,.024),pat),.24+.08*fract(se*7.),A,1.5);return keep(mix(c,vec3(.012,.004,.001),hl));}
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;float fd=1./(1.+D*D*.004),t=uT;
 vec2 g=((texture(uNz,p*.085+vec2(t*.0040,t*.0026)).xy-.5)*.105+(texture(uNz,p*.31+vec2(-t*.0072,t*.0050)).xy-.5)*.070+(texture(uNz,p*.98+vec2(t*.011,-t*.013)).xy-.5)*.040*fd)*.75,g0=vec2(0.);
 for(int i=0;i<12;i++){vec4 rr=uRp[i];if(rr.w<=0.)continue;vec2 e=p-rr.xy;float d=length(e)+1e-3,x=d-rr.z*1.35,k=rr.w*exp(-rr.z*1.5)*exp(-x*x*14.)*(1.-exp(-d*6.));g0+=e/d*cos(x*21.)*k*.34;}g+=g0;
 vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),fr=.022+.978*pow(1.-nv,5.);vec2 uv=gl_FragCoord.xy/uRs,s0=uv+vec2(N.x,-abs(N.z)*.25+N.z*.55)*vec2(.22,.55)*min(1.,3./D+.10);
 float fw=smoothstep(4.5,15.,D);vec4 bw=texture(uNz,vec2(p.x*.055+t*.004,p.y*.30-t*.012)),bv=texture(uNz,vec2(p.x*.17-t*.007,p.y*.85+t*.021));float bn=bw.w*.55+bv.x*.45;s0.x+=((bw.x-.5)*.16+(bv.y-.5)*.13)*fw;
 vec3 rf=vec3(0.);float W=0.,sp=.010+.040*smoothstep(3.,26.,D);for(int i=0;i<9;i++){float z=float(i)/8.-.5,k=1.-abs(z)*1.2;rf+=textureLod(uRf,clamp(s0+vec2(N.x*.05*z+(fract(float(i)*.618+bv.z)-.5)*.17*fw,z*sp*2.),vec2(.003),vec2(.997)),.6).rgb*k;W+=k;}rf/=W;rf*=mix(1.,.10+1.55*smoothstep(.40,.62,bn),fw*.80);rf*=1.-.86*smoothstep(4.3,5.6,p.y)*(1.-uGd);
 // 水里：墨绿，越深越黑；几条金鲤慢慢游
 float n1=texture(uNz,p*.13+.2).w,n2=texture(uNz,p*.52+g*1.2).w,sh=shadow(vS,.003,2.2);vec3 al=mix(vec3(.0012,.0040,.0046),vec3(.0036,.0120,.0112),clamp(.5+1.8*(n1-.5)+1.0*(n2-.5),0.,1.));
 for(int i=0;i<3;i++){vec4 k=uKo[i];vec2 e=p+g*.9-k.xy;if(dot(e,e)>1.2)continue;float ca=cos(k.z),sa=sin(k.z);vec2 q=mat2(ca,-sa,sa,ca)*e;float x=q.y/.46;q.x+=.055*sin(k.w-x*2.6)*(1.-x)*.5*smoothstep(-1.3,.6,-x+.2);float bw=.088*sqrt(max(1.-x*x,0.))*(1.+.35*x),b=smoothstep(.018,-.018,abs(q.x)-bw),tl=smoothstep(.02,-.02,abs(q.x)-(-x-.86)*.16)*step(x,-.86)*smoothstep(-1.62,-1.42,x),fi=smoothstep(.02,-.02,length((vec2(abs(q.x)-.115,q.y-.10))*vec2(1.,.75))-.060);float pt=smoothstep(.50,.56,texture(uNz,q*.8+float(i)*.37).w);
  float sd=.55+.45*smoothstep(1.,.1,abs(q.x)/max(bw,.01));al=mix(al,mix(vec3(.62,.250,.030),vec3(.50,.42,.29),pt)*.085*sd,clamp(b+.45*tl+.30*fi,0.,1.)*.80);}
 vec3 c=al*(vec3(.60,.72,.80)*uAmb*.9+dif(vW,N)*7.+uKeyC*max(dot(N,uKey),0.)*sh*1.5);c+=rf*(fr*1.0+.050)*mix(.95,1.,fr);c+=lan(vW,reflect(-V,N),.10)*(.04+.96*fr)*.7;c+=vec3(.55,.62,.70)*max(length(g0)*2.2-.02,0.)*.05*uAmb;
 if(uGd>.002){float R=uGd*17.,r=length(p-vec2(0.,1.2))+1.4*(texture(uNz,p*.10).w-.5)*2.,k=smoothstep(R,R-.9,r);if(k>.003)c=mix(c,sea(p,V,D)+vec3(1.,.55,.16)*.9*smoothstep(1.4,0.,abs(r-R+.5))*(1.-uGd),k);}
 float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,mix(vec3(.0075,.0110,.0150)*uFg.z,rf*.9,.55),fg);o=vec4(c*uDim,1.);}`;
// —— 舌头的身子：一条弯弯的扁管子。uTa 嘴里、uTb 中间往哪里弯、uTc 尖，uTw [半宽, 半厚, 抖多大, 0] ——
const VTG=HEAD+`in vec2 aP;uniform mat4 uVP,uSM;uniform vec3 uTa,uTb,uTc;uniform vec4 uTw;uniform float uT;out vec3 vW,vS,vN;out vec2 vU;void main(){float t=aP.y,a=aP.x*6.28319;vec3 B=mix(mix(uTa,uTb,t),mix(uTb,uTc,t),t),T=normalize(mix(uTb-uTa,uTc-uTb,t)),X=normalize(cross(vec3(0.,1.,0.),T)),Y=cross(T,X);B+=(X*sin(t*9.-uT*46.)+Y*.6*sin(t*7.-uT*39.))*uTw.z*t*(1.-t)*4.;float w=uTw.x*(1.-.34*sin(t*3.1416))*(.85+.35*t),h=uTw.y*(1.-.25*sin(t*3.1416));vec2 e=vec2(cos(a),sin(a));float gr=e.y>0.?.42*exp(-e.x*e.x*9.):0.;vW=B+X*e.x*w+Y*(e.y-gr)*h;vN=normalize(X*e.x/w+Y*e.y/h+X*(e.y>0.?-e.x*3.6*exp(-e.x*e.x*9.)/w:0.)*-1.);vU=vec2(e.x*w,t*length(uTc-uTa)*.4);vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FTG=HEAD+ENV+SHD+TNG+`in vec3 vW,vS,vN;in vec2 vU;out vec4 o;void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;o=vec4(tng(N,V,vW,vS,1.,vU)*uDim,1.);}`;
// —— 光线：aD aE：两头 [x y z 半宽]，aF 颜色和多亮，aG：[多利, 尾巴淡掉多少, 1 有灰尘, 0] ——
const VLN=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform vec3 uCam;out vec2 u;flat out vec4 c,k;void main(){u=aP;c=aF;k=aG;vec3 p=mix(aD.xyz,aE.xyz,aP.y),d=normalize(aE.xyz-aD.xyz+1e-5),s=normalize(cross(d,uCam-p)+1e-6);gl_Position=uVP*vec4(p+s*(aP.x*2.-1.)*mix(aD.w,aE.w,aP.y),1.);}`;
const FLN=HEAD+`in vec2 u;flat in vec4 c,k;out vec4 o;uniform sampler2D uNz;uniform float uT;void main(){float x=u.x*2.-1.,a=(exp(-x*x*k.x)-exp(-k.x))/(1.-exp(-k.x))*mix(1.,1.-u.y,k.y);if(k.z>.5){float n=texture(uNz,vec2(x*.31+.2,u.y*.7-uT*.05)).w*.6+texture(uNz,vec2(x*.83,u.y*1.9-uT*.11)).w*.4;a*=.45+1.2*smoothstep(.35,.70,n);}o=vec4(c.rgb*c.a*a,0.);}`;
// ===== 一堆金币怎么躺：一枚一枚落下来，后面的靠在前面的上面 =====
// 盘面的高低（跟模型说好的公式）；CR 一枚多大（半径）、CH 半厚；CX 盘子在哪里
const plateH=r=>.10+.12*(r/1.45)*(r/1.45),CR=.150,CH=.0141,PLZ=3.25,PGN=132,PGS=1.52;   // PGN 格子数，PGS 半宽
// 一枚圆片轻轻放下去会停在哪里：找最低的一个平面，四周的点都不穿过它，重心在三个支点里面
function restOf(Px,Pz,Ph,n){let T=[-1,-1,-1];
 // 先找三个包住圆心的点
 {let a=0,b=0,c=0,A=-9,B=-9,C=-9;for(let i=0;i<n;i++){const x=Px[i],z=Pz[i],u=x,v=-.5*x+.866*z,w=-.5*x-.866*z;if(u>A){A=u;a=i}if(v>B){B=v;b=i}if(w>C){C=w;c=i}}T=[a,b,c]}
 let p=[0,0,0];
 for(let k=0;k<40;k++){const[a,b,c]=T,x1=Px[b]-Px[a],z1=Pz[b]-Pz[a],h1=Ph[b]-Ph[a],x2=Px[c]-Px[a],z2=Pz[c]-Pz[a],h2=Ph[c]-Ph[a],D=x1*z2-x2*z1;if(Math.abs(D)<1e-9)break;const sx=(h1*z2-h2*z1)/D,sz=(x1*h2-x2*h1)/D,h0=Ph[a]-sx*Px[a]-sz*Pz[a];p=[h0,sx,sz];
  let m=1e-5,q=-1;for(let i=0;i<n;i++){const d=Ph[i]-(h0+sx*Px[i]+sz*Pz[i]);if(d>m){m=d;q=i}}if(q<0)break;
  // 换掉一个，圆心还要在里面
  let done=false;for(let j=0;j<3&&!done;j++){const t=T.slice();t[j]=q;const[u,v,w]=t,s=(i,l)=>Px[i]*Pz[l]-Px[l]*Pz[i],e1=s(u,v),e2=s(v,w),e3=s(w,u),g=1e-7;if((e1>=-g&&e2>=-g&&e3>=-g)||(e1<=g&&e2<=g&&e3<=g)){T=t;done=true}}if(!done)break}
 return p}
// n 枚的一整堆。每一枚都要看得到一半左右（最少的那枚露出多少写在 vis）。rnd 是 0–1 的随机数
function pile(n,rnd=Math.random,try1=0){const N=PGN,cell=2*PGS/N,H=new Float32Array(N*N),ID=new Int16Array(N*N).fill(-1),full=[],see=[],L=[],Px=new Float32Array(260),Pz=new Float32Array(260),Ph=new Float32Array(260);
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5)*cell-PGS,z=(j+.5)*cell-PGS;H[j*N+i]=plateH(Math.min(1.5,Math.hypot(x,z)))}
 const RM=1.45-CR*.92,cells=(x,z,f,r=CR)=>{const i0=Math.max(0,Math.floor((x-r+PGS)/cell)),i1=Math.min(N-1,Math.floor((x+r+PGS)/cell)),j0=Math.max(0,Math.floor((z-r+PGS)/cell)),j1=Math.min(N-1,Math.floor((z+r+PGS)/cell));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const dx=(i+.5)*cell-PGS-x,dz=(j+.5)*cell-PGS-z;if(dx*dx+dz*dz<=r*r)f(j*N+i,dx,dz)}};
 const spread=Math.min(1,Math.sqrt(n/64)*.80+.18),hit=new Int32Array(n+1);
 for(let k=0;k<n;k++){let best=null,bs=1e9;const tries=k<4?3:26;
  for(let t=0;t<tries;t++){const a=rnd()*TAU,r=RM*Math.sqrt(rnd())*spread*(t<8?.94:1),x=Math.cos(a)*r,z=Math.sin(a)*r;hit.fill(0);let c=0,cov=0,top=0;cells(x,z,q=>{c++;const o=ID[q];if(o>=0){hit[o]++;cov++}if(H[q]>top)top=H[q]});
   let bad=0,lo=1;for(let o=0;o<k;o++)if(hit[o]){const v=(see[o]-hit[o])/full[o];lo=Math.min(lo,v);bad+=v<.60?(.60-v)*9:0;if(v<.50)bad+=40}
   const s=bad+(cov/c)*(n>50?.55:.25)+top*.9+rnd()*.42;if(s<bs){bs=s;best=[x,z]}}
  const[x,z]=best;let m=0;cells(x,z,(q,dx,dz)=>{if(m<260){Px[m]=dx;Pz[m]=dz;Ph[m]=H[q];m++}},CR*.99);const[h0,sx,sz]=restOf(Px,Pz,Ph,m),l=Math.hypot(sx,1,sz),nn=[-sx/l,1/l,-sz/l];
  L.push({x,y:h0+CH*l,z,n:nn,a:rnd()*TAU});let c=0;cells(x,z,(q,dx,dz)=>{const h=h0+sx*dx+sz*dz+2*CH*l,o=ID[q];if(o>=0)see[o]--;ID[q]=k;H[q]=h;c++},CR*Math.min(1,.5+.5/l));full.push(c);see.push(c)}
 let vis=1,til=0;for(let k=0;k<n;k++){vis=Math.min(vis,see[k]/full[k]);til=Math.max(til,Math.acos(L[k].n[1]))}
 if((vis<.42||til>.62)&&try1<14)return pile(n,rnd,try1+1);L.vis=vis;L.til=til;L.tries=try1;return L}
// ===== 画面 3：摆在哪里、金蟾怎么动、金币怎么飞、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,2,9],tgt:[0,2,0],fov:1.1,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.075,rad:0,rc:[.5,.4],ca:0,vig:.40,sat:1.05,wv:[0,0,0,0],vp:null,fg:.010,
 num:-1,np:0,nl:1,mg:0,gd:0,gl:0,st:.6,md:[0,.3,-.95],mr:.2,solo:''};   // num 月亮上的数字（-1 没有）、np 跳一下、nl 多亮；mg 月亮翻成金币 0–1；gd 金币海铺到哪里 0–1；gl 肚子里的金光；st 星星；md mr 月亮在哪个方向、多大；solo 只拍一样东西
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
let MK={jaw:[1.62,-.2],eyL:[-.63,1.9,.28],eyR:[.63,1.9,.28],chk:[1.02,1.4,.34,.42],thr:[0,1.12,.52,.5],bel:[0,.92,.36,.72],lip:[1.38,.98],crw:[0,1.96,.02]};
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>12)RPL.shift()}
const FLK=Array.from({length:64},(_,i)=>[i*1.7%6.28,3.1+i*.37%2.3,7.3+i*.61%3.1]),flick=(i,t)=>{const f=FLK[i&63];return .90+.05*Math.sin(t*f[1]*.6+f[0])+.04*Math.sin(t*f[2]*.5+f[0]*2.)};
// 荷花 [x, z, 多大, 转多少, 灯多亮]、花苞、荷叶、芦苇
const LOT=[[-2.02,1.50,1.20,.3,1],[2.20,.55,1.05,1.4,1],[-3.5,-2.3,1.5,2.1,.7],[3.25,-3.3,1.6,.7,.7],[-1.75,-5.4,1.5,1.1,.5],[5.6,-7.6,1.9,2.6,.5],[-6.4,-8.2,2,0,.5],[2.3,5.9,.9,.5,.9]],
 BUD=[[-2.62,.30,1.0,.2],[2.72,1.75,.80,1.3],[1.85,-2.3,1.15,2.2],[-4.4,-4.2,1.5,.4],[4.7,-4.6,1.6,1.9]],
 LEF=[[-2.45,2.75,1.05,.4],[2.55,2.55,1.0,2.9],[-2.9,-.45,1.3,1.2],[2.9,-1.0,1.35,4.1],[-1.6,-2.7,1.3,5.2],[1.0,-3.7,1.5,.9],[-4.3,1.1,1.5,2.2],[4.2,1.0,1.4,3.6],[-5.2,-3.1,1.8,.1],[5.3,-2.4,1.7,1.7],[-3.2,-6.4,1.9,2.6],[3.4,-6.6,1.9,5.5],[.2,-7.8,1.9,3.1],[-2.1,5.4,1.0,1.1],[1.55,6.9,1.0,4.6],[-7.2,-5.6,2.2,.7],[7.4,-6,2.2,2.0]],
 REE=[[-3.45,-3.0,.84,.3],[4.9,-2.4,1.3,1.2],[-11.0,-4.0,1.6,2.2],[6.6,-5.2,1.6,.1],[11.5,-6.5,1.8,1.6],[8.9,-8.6,2,2.7]];
const LNS=[],MAXL=80,LB=new Float32Array(MAXL*16),line=(a,wa,b,wb,c,al,soft=4,fd=0,du=0)=>{if(LNS.length<MAXL)LNS.push([...a,wa,...b,wb,...c,al,soft,fd,du,0])};
// —— 金蟾：每一样都是一条弹簧。jaw 嘴张多大、ck 两颊、bl 肚子、ey ex 眼睛看哪里（上下、左右）、es 眼睛多大、ld 眼皮、ln 往前弯、sq 压扁、sc 整只多大、th 喉咙 ——
const spr=(k,c,d=0)=>({x:d,v:0,to:d,k,c,d}),TD={jaw:spr(560,30),ck:spr(230,15),bl:spr(130,14),ey:spr(190,23),ex:spr(210,23),es:spr(260,18,1),ld:spr(520,38,.10),ln:spr(130,15),sq:spr(300,14),sc:spr(95,10,1),th:spr(330,14),bu:-1,wk:0,sh:0,bt:2,bp:1,gx:0,gy:0,gt:0},SPK=Object.keys(TD).filter(k=>TD[k]&&TD[k].k);
function toadSet(o,now){for(const k in o){TD[k].to=o[k];if(now){TD[k].x=o[k];TD[k].v=0}}}
function toadRest(){for(const k of SPK)Object.assign(TD[k],{x:TD[k].d,v:0,to:TD[k].d});Object.assign(TD,{bu:-1,wk:0,sh:0,gx:0,gy:0})}
function toadStep(dt){const n=Math.max(1,Math.ceil(dt/.005)),h=dt/n;for(let i=0;i<n;i++)for(const k of SPK){const s=TD[k];s.v+=((s.to-s.x)*s.k-s.v*s.c)*h;s.x+=s.v*h}
 if(TD.jaw.x<0){TD.jaw.x=0;TD.jaw.v=Math.max(0,-TD.jaw.v*.15)}TD.jaw.x=Math.min(TD.jaw.x,1.18);if(TD.bu>=0&&(TD.bu+=dt/.60)>=1)TD.bu=-1;TD.wk=Math.max(0,TD.wk-dt);TD.bp+=dt/.19;TD.bt-=dt;if(TD.bt<=0){TD.bt=R(2.0,4.8);TD.bp=0;if(Math.random()<.2)TD.bt=.32}TD.gt-=dt;if(TD.gt<=0){TD.gt=R(.9,2.6);TD.gx=R(-.28,.28);TD.gy=R(-.12,.10)}}
const TBY=.55,JAW=.84;
function toadM(){const q=TD.sq.x*.055,s=TD.sc.x,t=V.t,h=TD.sh,br=.0055*Math.sin(t*1.9);return M4.chain(M4.T(h*Math.sin(t*91),TBY+h*.5*Math.cos(t*77),h*.6*Math.sin(t*83)),M4.X(TD.ln.x),M4.S(s*(1+q*.6-br*.4),s*(1-q+br),s*(1+q*.6-br*.4)),M4.T(0,-TBY,0))}
const headM=m=>M4.chain(m,M4.T(0,MK.jaw[0],MK.jaw[1]),M4.X(-TD.jaw.x*JAW),M4.T(0,-MK.jaw[0],-MK.jaw[1]));
// 舌头：TG 在玩法里。tgM 舌尖摆哪里，TGB 舌身的三个点
const TGB=[[0,0,0],[0,0,0],[0,0,0]];let tgM=null;
function tongueAt(m){tgM=null;if(!TG.on||TG.k<=.001)return;const k=TG.k,a=M4.pt(m,[0,MK.lip[0]-.14,MK.lip[1]-.62]),f=V.f,r=V.r,u=V3.x(r,f),tf=Math.tan(V.fov/2),W=G.cw,H=G.ch,D=1.75,X=((TG.sx??W/2)/W*2-1-V.sx)*tf*W/H*D,Y=(1-(TG.sy??H*.5)/H*2-V.sy)*tf*D,e=V3.add(V3.add(V3.add(V.eye,f,D),r,X),u,Y),q=V3.mix(a,e,k);q[1]+=Math.sin(k*PI)*.30;TG.tip=q;
 const c=V3.mix(a,q,.55);c[1]-=.10+.30*(1-k)+.12*k;TGB[0]=a;TGB[1]=c;TGB[2]=q;const z=V3.nz(V3.sub(q,c)),st=TG.s>=3&&TG.s<4?1:0;TG.fl=mix(TG.fl||0,st,.55);const n=V3.nz(V3.mix(z,V3.mix([0,0,0],f,-1),TG.fl)),x=V3.nz(V3.x([0,1,0],n)),y=V3.x(n,x),g=.66+.10*TG.fl+.20*TG.hit,h=.9-.45*TG.fl-.2*TG.hit,b=V3.add(q,n,-.10*h);tgM=new Float32Array([x[0]*g,x[1]*g,x[2]*g,0,y[0]*(TG.fl>.5?1.25:1),y[1]*(TG.fl>.5?1.25:1),y[2]*(TG.fl>.5?1.25:1),0,n[0]*h,n[1]*h,n[2]*h,0,...b,1])}
// —— 金币 ——
// CN 盘子上和正在飞的：k fall 从天上掉下来、fly 从嘴里吐出来、rest 躺着、suck 被吸回去；FO 喷上天的，不留在盘子里
const CN=[],FO=[],CSZ=CR/.16;let CT=0;
const uv3=()=>{const a=R(0,TAU),z=R(-1,1),s=Math.sqrt(1-z*z);return[s*Math.cos(a),z,s*Math.sin(a)]},hax=()=>{const a=R(0,TAU);return[Math.cos(a),0,Math.sin(a)]};
function mkCoin(c,k,t){const q=Q.mul(Q.up(c.n),Q.ax([0,1,0],c.a));return{k,x:c.x,y:c.y,z:c.z,q,t,ax:uv3(),h2:hax(),w:R(5,12)*(Math.random()<.5?-1:1),se:Math.random(),dk:c.dk||0,dx:R(-.5,.5),dz:R(-.5,.5),bo:R(.6,1.2),p:[c.x,c.y,PLZ+c.z],qr:q,s:1,on:k==='rest',g:0,rp:0}}
// 刚落到的时候：小小地弹两下，边上晃一晃
function settle(c,u){const P=[c.x,c.y,PLZ+c.z];if(u>.62){c.k='rest';c.p=P;c.qr=c.q;c.g=0;return}let h=0;if(u<.17){const k=u/.17;h=.075*c.bo*4*k*(1-k)}else if(u<.27){const k=(u-.17)/.10;h=.020*c.bo*4*k*(1-k)}P[1]+=h;c.p=P;c.g=.9*Math.exp(-u*11);const a=(.55*Math.exp(-u*9))*Math.sin(u*(34+c.se*14))*c.bo;c.qr=Q.mul(Q.ax(c.h2,a),c.q);P[1]+=Math.abs(a)*CR*.55}
function coinStep(dt){for(let i=CN.length-1;i>=0;i--){const c=CN[i];if(c.k==='rest'){c.on=true;continue}
  if(c.k==='fall'){const s=c.t-CT,g=15,v=15.6;if(s>1.04){c.on=false;continue}c.on=true;if(s>0){c.p=[c.x+c.dx*s,c.y+v*s-.5*g*s*s,PLZ+c.z+c.dz*s];c.qr=Q.mul(Q.ax(c.ax,c.w*s*1.3),c.q)}else{if(!c.rp){c.rp=1;if(i%9===0)ripple(c.x*1.25,PLZ+c.z*1.25,.55)}settle(c,-s)}}
  else if(c.k==='fly'){const u=(CT-c.tL)/c.F;if(u<0){c.on=false;continue}c.on=true;if(u<1){const e=u,b=c.p0,P=[c.x,c.y,PLZ+c.z],o=Math.sin(PI*u);c.p=[0,1,2].map(j=>mix(b[j],P[j],e));c.p[1]+=4*c.h*u*(1-u);c.p[0]+=c.sd*o;if(c.nc){const k=o*o;for(let j=0;j<3;j++)c.p[j]+=c.nc[j]*k}c.s=.55+.45*Math.min(1,u*4);c.qr=Q.mul(Q.ax(c.ax,c.w*(1-u)*1.1),c.q);c.g=.5*(1-u)}else{c.s=1;settle(c,(u-1)*c.F)}}
  else if(c.k==='suck'){const u=(CT-c.ts)/c.d;if(u<=0){c.p=[c.x,c.y,PLZ+c.z];c.p[0]+=.004*Math.sin(CT*90+c.se*9)*clamp(1+u*3);continue}if(u>=1){CN.splice(i,1);continue}const e=u*u*(1.6-.6*u),L=lipW(),b=[c.x,c.y,PLZ+c.z];L[2]-=.12;const o=Math.sin(PI*Math.pow(u,.8));c.p=[0,1,2].map(j=>mix(b[j],L[j],e));c.p[1]+=c.up*o*.55;c.p[0]+=c.sw*o*(1-u);c.s=1-.35*e;c.qr=Q.mul(Q.ax(c.ax,c.w*u*u),c.q);c.g=.35*u}}
 for(let i=FO.length-1;i>=0;i--){const c=FO[i];c.l+=dt;if(c.l<0)continue;c.v[1]-=9.2*dt;for(let j=0;j<3;j++)c.p[j]+=c.v[j]*dt;c.a+=c.w*dt;const r=Math.hypot(c.p[0],c.p[2]-PLZ),fl=r<1.5?.26:V.gd>.25&&Math.hypot(c.p[0],c.p[2]-1.2)<V.gd*16?.13:-.05;
  if(c.p[1]<fl&&c.v[1]<0){if(fl<0||c.b>1){if(fl<0&&Math.random()<.10&&c.p[2]>-6)ripple(c.p[0],c.p[2],.5);if(fl<0&&!calm.matches&&PT.length<520)for(let k=0;k<2;k++)emit({k:3,x:c.p[0],y:.03,z:c.p[2],vx:R(-.5,.5),vy:R(1.2,2.6),vz:R(-.5,.5),g:7,dr:.4,s:R(.006,.012),c:[.8,.85,.8],a:.6,L:R(.25,.5),st:1.4,fi:.01,fo:.2,fl:-1});if(fl<0||c.l>c.L){FO.splice(i,1);continue}c.p[1]=fl;c.v=[0,0,0];c.w=0;c.a=0;c.ax=c.h2;c.l=Math.max(c.l,c.L-.8)}else{c.b++;c.p[1]=fl;c.v[1]*=-.34;c.v[0]*=.5;c.v[2]*=.5;c.w*=.5}}if(c.l>c.L+.4)FO.splice(i,1)}
 V.np*=Math.exp(-dt*15)}
// 从嘴里往上喷 n 枚，v 多快；vol 秒里慢慢放完
const spout=(v,sp=1,l=0)=>{if(FO.length>=900)return;const p=lipW(),a=R(0,TAU),q=Math.sqrt(Math.random())*.55*sp;FO.push({p:[p[0]+R(-.35,.35),p[1]+R(-.05,.12),p[2]+R(-.1,.1)],v:[Math.cos(a)*q*v*.62,v*R(.78,1.06),v*.13+Math.sin(a)*q*v*.45],a:R(0,TAU),w:(sp>1?R(2.2,7):R(5,14))*(Math.random()<.5?-1:1),ax:uv3(),h2:hax(),se:Math.random(),l:-l,L:R(4,6),b:0})};
function fountain(n,v){for(let i=0;i<n;i++)spout(v,1,(i/n)**1.4*.62)}
function volcano(dt){A.vq=(A.vq||0)+dt*270;while(A.vq>=1){A.vq--;spout(R(6.4,9.2),1.35)}}
function stepG(dt){for(const r of RPL)r.t+=dt;if(!calm.matches&&Math.random()<dt*3.2)emit({k:0,x:R(-3.4,3.4),y:R(.2,2.6),z:R(-3.5,4),vx:R(-.10,.10),vy:R(-.03,.08),vz:R(-.08,.08),dr:.05,s:R(.010,.020),c:[1.35,1.05,.40],a:.75,L:R(3,6),fi:1.2,fo:1.6,fl:-9})}
const KEY0=V3.nz([-.42,.74,.62]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,13,27),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

const NIN=72,IA=new Float32Array(NIN*16),MAXC=1100,CB=new Float32Array(MAXC*12);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}

async function numIm(){const i=new Image();i.src=NUMI;try{await i.decode();return i}catch(e){const[c,k]=cv2(640,540);k.textAlign='center';k.textBaseline='middle';k.font='900 170px Georgia,serif';[...'0123456789.'].forEach((g,j)=>k.fillText(g,(j%4)*160+80,Math.floor(j/4)*180+92));return c}}
// 金币的样子：外圈倒角、中间方孔。hole 要不要真的挖洞
function coinGeo(n,hole){const P=[],I=[],R0=.16,R1=.1545,H=.0150,H1=.0110,h=.036,v=(x,y,z,a,b,c)=>{P.push(x,y,z,a,b,c);return P.length/6-1},ring=(r,y,nr,ny)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU,c=Math.cos(a),s=Math.sin(a);return v(c*r,y,s*r,c*nr,ny,s*nr)}),band=(a,b)=>{for(let i=0;i<n;i++){const j=(i+1)%n;I.push(a[i],b[i],a[j],a[j],b[i],b[j])}};
 const A0=ring(R0,H1,1,0),A1=ring(R0,-H1,1,0);band(A0,A1);const C0=ring(R1,H,.7,.7),C1=ring(R0,H1,.7,.7);band(C0,C1);const E0=ring(R0,-H1,.7,-.7),E1=ring(R1,-H,.7,-.7);band(E0,E1);
 for(const s of[1,-1]){const T=ring(R1,s*H,0,s);if(hole){const K=Array.from({length:n},(_,i)=>{const a=i/n*TAU,c=Math.cos(a),q=Math.sin(a),m=h/Math.max(Math.abs(c),Math.abs(q));return v(c*m,s*(H-.002),q*m,0,s,0)});for(let i=0;i<n;i++){const j=(i+1)%n;s>0?I.push(K[i],T[i],K[j],K[j],T[i],T[j]):I.push(K[i],K[j],T[i],K[j],T[j],T[i])}}else{const o=v(0,s*H,0,0,s,0);for(let i=0;i<n;i++){const j=(i+1)%n;s>0?I.push(o,T[i],T[j]):I.push(o,T[j],T[i])}}}
 if(hole)for(let k=0;k<4;k++){const a=k*PI/2,c=Math.round(Math.cos(a)),s=Math.round(Math.sin(a)),q=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([t,y])=>v(c*h-s*t*h,y*(H-.002),s*h+c*t*h,-c,0,-s));I.push(q[0],q[1],q[2],q[0],q[2],q[3])}
 const vb=buf(new Float32Array(P)),vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,o]of[[0,0],[1,12]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,24,o)}for(let i=0;i<3;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribDivisor(3+i,1)}buf(new Uint16Array(I),0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{v:vo,n:I.length}}
// 金币的面拍成一张：左半正面、右半背面
function bakeCoin(M){const r=M.rg.coi;if(!r)return;const w=1024,h=512;if(!G.ct){G.ct=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.ct);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,w,h)}const f=fboT(G.ct),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.viewport(0,0,w,h);gl.clearColor(.5,.5,1,.5);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(G.pbk.p);gl.bindVertexArray(M.v);for(const s of[1,-1]){gl.viewport(s>0?0:h,0,h,h);gl.uniform1f(G.pbk.u.uSd,s);gl.drawElements(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4)}gl.bindVertexArray(null);gl.clearColor(0,0,0,0);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);gl.deleteRenderbuffer(d);gl.bindTexture(gl.TEXTURE_2D,G.ct);gl.generateMipmap(gl.TEXTURE_2D);mip(G.ct,gl.CLAMP_TO_EDGE);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4)}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./jinchan-v1',k=>{pg[0]=k;tell()}),d2=numIm();d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.pcn=P(VCN(0),FCN);G.scn=P(VCN(1),FS0);G.pbk=P(VBK,FBK);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pmn=P(VMN,FMN);G.pwt=P(VWT,FWT);G.ptg=P(VTG,FTG);G.pln=P(VLN,FLN);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full);bakeCoin(G.mf)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 {const im=await d2,[c,k]=cv2(640,540);k.drawImage(im,0,0);G.nm=relief(c,640,540,2.4,gl.CLAMP_TO_EDGE,G.prl)}bakeCoin(G.ml);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap,b0=qb)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b0);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);[G.lv,G.lvb]=qv(4,LB.byteLength);
 G.cg=coinGeo(28,true);G.cl=coinGeo(12,false);G.cbb=buf(CB.byteLength,gl.DYNAMIC_DRAW);
 {const na=20,nt=26,p=[],x=[];for(let j=0;j<=nt;j++)for(let i=0;i<=na;i++)p.push(i/na,j/nt);for(let j=0;j<nt;j++)for(let i=0;i<na;i++){const a=j*(na+1)+i,b=a+na+1;x.push(a,a+1,b,b,a+1,b+1)}const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Float32Array(p));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buf(new Uint16Array(x),0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);G.tv=[v,x.length]}
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},SOZ=60,BUA=new Float32Array(20),BAA=new Float32Array(5),KOI=new Float32Array(12);
const G0=[0,0,0,0];
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[1.95*ky,1.62*ky,1.22*ky],pr=M4.persp(V.fov,W/Hh,.06,400);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],ez=V.eye[2],solo=V.solo;skyT(W,Hh);
 const fi=1.05*clamp(V.bk,0,2)*(.96+.04*flick(3,t)),FC=[1*fi*.70,.62*fi*.70,.30*fi*.70];ST.dc=ST.tri=0;
 const sc=Math.max(1,TD.sc.x),SM=fitSM([...boxQ(-1.65*sc,1.65*sc,0,.55+1.85*sc,-1.6,1.25*sc),...boxQ(-1.8,1.8,0,.8,1.5,5.02)],[0,1,1.6],.05);
 // 两盏荷花灯照到旁边
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{if(l.i>.005){LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3);return}if(j<2||solo)return;const p=LOT[j-2],k=flick(j,t)*V.bk*4.2;LP.set([p[0],.42,p[1],.15],j*4);LC.set([k,k*.58,k*.25],j*3)});
 const TM=toadM(),HM=headM(TM);tongueAt(TM);
 {const c=MK.chk,h=MK.thr,b=MK.bel,u=TD.bu,k=u>=0?u:0,m=TD.ck.x*.30;BUA.set([c[0],c[1],c[2],c[3]*1.62,-c[0],c[1],c[2],c[3]*1.62,h[0],h[1],h[2],h[3]*1.35,b[0],b[1],b[2],b[3]*1.45,0,mix(h[1]+.10,b[1]-.10,k),mix(h[2]+.10,b[2]+.18,k),.50]);BAA.set([m,m,TD.th.x*.10+Math.max(0,TD.ck.x)*.05,TD.bl.x*.20,u>=0?.26*S(Math.min(1,k*1.05)*PI):0]);for(let i=0;i<5;i++)BAA[i]=clamp(BAA[i],-.3*BUA[i*4+3],.58*BUA[i*4+3])}
 for(let i=0;i<3;i++){const w=[.115,-.082,.095][i],a=t*w+i*2.3,rx=[2.15,2.75,3.3][i],rz=[2.35,2.0,2.7][i],x=Math.cos(a)*rx,z=PLZ-.3+S(a)*rz,dx=-S(a)*rx*w,dz=Math.cos(a)*rz*w;KOI.set([x,z,Math.atan2(-dx,dz),t*(4.2+i)],i*4)}
 let ni=0;const IS={},put=(m,g)=>{if(ni>=NIN)return;const o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=g[0];IA[o+13]=g[1];IA[o+14]=g[2];IA[o+15]=g[3]},grp=(n,f)=>{const a=ni;f();IS[n]=[a,ni-a]},Z0=[0,0,0,0];
 if(solo)grp(solo,()=>put(M4.chain(M4.T(0,0,SOZ),M4.Y(V.ry||0),M4.X(V.rx||0)),[.2,1,.3,0]));
 else{grp('tod',()=>put(TM,Z0));grp('hed',()=>put(HM,Z0));grp('mth',()=>put(TM,Z0));
  const bk=TD.bp<1?S(PI*clamp(TD.bp)):0,idl=mode==='home'||mode==='guess'||mode==='over'?1:0,gx=clamp(TD.ex.x+TD.gx*idl,-1,1)*.62,gy=clamp(TD.ey.x+TD.gy*idl,-1,1)*.50;
  grp('eye',()=>{for(const e of[MK.eyL,MK.eyR])put(M4.chain(HM,M4.T(...e),M4.Y(gx),M4.X(-gy),M4.S(TD.es.x)),Z0)});
  grp('lid',()=>{[MK.eyL,MK.eyR].forEach((e,i)=>{const c=Math.max(clamp(TD.ld.x,0,1.02),bk,i===0?clamp(TD.wk*9):0);put(M4.chain(HM,M4.T(...e),M4.X(mix(.31*(1-clamp((TD.es.x-1)/.18)),1.745,c)),M4.S(Math.max(1,TD.es.x)*1.004)),Z0)})});
  if(tgM)grp('ton',()=>put(tgM,Z0));grp('plt',()=>put(M4.T(0,0,PLZ),[0,0,.7,0]));grp('rok',()=>put(M4.I(),[0,0,.2,0]));
  grp('lot',()=>LOT.forEach(([x,z,s,a,g],i)=>put(M4.chain(M4.T(x,-.02+.012*S(t*.9+i*1.7),z),M4.Z(.03*S(t*.7+i)),M4.Y(a),M4.S(s)),[g*flick(i+2,t),0,i*.37,0])));
  grp('bud',()=>BUD.forEach(([x,z,s,a],i)=>put(M4.chain(M4.T(x,-.06,z),M4.Z(.045*S(t*.8+i*2.1)),M4.X(.03*S(t*.63+i)),M4.Y(a),M4.S(s)),[.25,0,i*.5,0])));
  grp('lef',()=>LEF.forEach(([x,z,s,a],i)=>put(M4.chain(M4.T(x,.004+.007*S(t*.8+i*1.3),z),M4.Z(.018*S(t*.6+i*.9)),M4.Y(a),M4.S(s)),[0,0,i*.7,0])));
  grp('ree',()=>REE.forEach(([x,z,s,a],i)=>put(M4.chain(M4.T(x,-.05,z),M4.Z(.035*S(t*.7+i*1.1)),M4.Y(a),M4.S(s)),[0,0,i*.4,0])))}
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}
 // 金币：先放盘子上的（细的），再放喷上天的（省的）
 let nA=0,nB=0;if(!solo){let o=0;for(const c of CN){if(!c.on||nA>=MAXC)continue;CB[o]=c.p[0];CB[o+1]=c.p[1];CB[o+2]=c.p[2];CB[o+3]=CSZ*c.s;CB.set(c.qr,o+4);CB[o+8]=c.g+V.gl*.5;CB[o+9]=c.se;CB[o+10]=c.dk;CB[o+11]=0;o+=12;nA++}for(const c of FO){if(c.l<0||nA+nB>=MAXC)continue;const s=clamp((c.L+.4-c.l)*4),h=c.a/2,k=S(h);CB[o]=c.p[0];CB[o+1]=c.p[1];CB[o+2]=c.p[2];CB[o+3]=CSZ*1.12*s;CB[o+4]=c.ax[0]*k;CB[o+5]=c.ax[1]*k;CB[o+6]=c.ax[2]*k;CB[o+7]=Math.cos(h);CB[o+8]=.35;CB[o+9]=c.se;CB[o+10]=0;CB[o+11]=0;o+=12;nB++}if(o){gl.bindBuffer(gl.ARRAY_BUFFER,G.cbb);gl.bufferSubData(gl.ARRAY_BUFFER,0,CB,0,o)}}
 const bxd=V3.nz(V3.sub(V.eye,[0,.2,PLZ]));
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.rg||0),Math.sin(V.rg||0));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh||solo?1:0);u.uBx&&gl.uniform4f(u.uBx,-bxd[0],bxd[1],-bxd[2],(V.bx||0)*am);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uNm&&bindT(p,'uNm',5,G.nm);u.uCo&&bindT(p,'uCo',6,G.ct);u.uPl&&gl.uniform3fv(u.uPl,PLU);u.uBu&&gl.uniform4fv(u.uBu,BUA);u.uBa&&gl.uniform1fv(u.uBa,BAA);u.uGl&&gl.uniform1f(u.uGl,V.gl);u.uEy&&gl.uniform1f(u.uEy,.05+V.gl*.6);u.uFg&&gl.uniform4f(u.uFg,11,V.fg,1,0);u.uGd&&gl.uniform1f(u.uGd,V.gd);u.uMd&&gl.uniform4f(u.uMd,...V.md,V.mr);u.uMg&&gl.uniform1f(u.uMg,V.mg);return u};
 const inst=(m,n,k=n)=>{const[a,c]=IS[k]||[0,0],r=m.rg[n];if(!c||!r)return;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c};
 const men=m=>{gl.bindVertexArray(m.vi);for(const n of['tod','hed','mth','eye','lid','ton','plt','rok'])inst(m,n)},room=m=>{gl.bindVertexArray(m.vi);for(const n of['lot','bud','lef','ree'])inst(m,n)};
 const cset=(g,a,n)=>{if(!n)return;gl.bindVertexArray(g.v);gl.bindBuffer(gl.ARRAY_BUFFER,G.cbb);for(let i=0;i<3;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,48,a*48+i*16);gl.drawElementsInstanced(gl.TRIANGLES,g.n,gl.UNSIGNED_SHORT,0,n);ST.dc++;ST.tri+=g.n/3*n},coins=(v,e,lo)=>{if(solo||!(nA+nB))return;com(G.pcn,v,e);cset(lo?G.cl:G.cg,0,nA);cset(G.cl,nA,nB)};
 const tong=(v,e)=>{if(!tgM)return;const u=com(G.ptg,v,e);gl.uniform3fv(u.uTa,TGB[0]);gl.uniform3fv(u.uTb,TGB[1]);gl.uniform3fv(u.uTc,TGB[2]);gl.uniform4f(u.uTw,.205,.062,TG.wv||0,0);gl.bindVertexArray(G.tv[0]);gl.drawElements(gl.TRIANGLES,G.tv[1],gl.UNSIGNED_SHORT,0);ST.dc++};
 const moon=(v,e)=>{if(solo||V.mr<=0)return;const u=com(G.pmn,v,e),n=Math.max(-1,Math.round(V.num)),q=n<0||V.nh?0:n>9?2:1,fl=V.mg*PI*3;gl.uniform4f(u.uMo,fl,V.nl,1+.10*V.np,1.02+.10*V.np+(V.nl-1)*.12);gl.uniform4f(u.uMn,Math.floor(n/10)%10,((n%10)+10)%10,q,0);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);quad();ST.dc++;gl.disable(gl.BLEND)};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+4)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}
 if(!solo)LOT.forEach((p,i)=>{if(p[4]<.6)return;const k=V.bk*.42*p[4]*flick(i+2,t);PA.set([p[0],.36*p[2],p[1],.52*p[2],1.0*k,.50*k,.20*k,.55,0,0,0,0,0,0,1,.3],pn*16);pn++});if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const nl=solo?0:LNS.length;if(nl){for(let i=0;i<nl;i++)LB.set(LNS[i],i*16);gl.bindBuffer(gl.ARRAY_BUFFER,G.lvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,LB,0,nl*16)}LNS.length=0;
 const lines=(v,e)=>{if(!nl)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.depthMask(false);com(G.pln,v,e);gl.bindVertexArray(G.lv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=fl=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);u.uFc&&gl.uniform3fv(u.uFc,FC);gl.uniform4fv(u.uPj,PJ);gl.uniform4f(u.uMd,...V.md,V.mr);gl.uniform1f(u.uMg,V.mg);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uSt,V.st);gl.uniform1f(u.uK,solo?0:1);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh&&!solo){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.1,1.5);com(G.sbe,SM);men(G.ml);if(nA){com(G.scn,SM);cset(G.cl,0,nA)}gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
 if(!solo){const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);moon(vq,em);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);men(G.ml);room(G.ml);coins(vq,em,1);lines(vq,em);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);if(solo){gl.bindVertexArray(G.mf.vi);inst(G.mf,solo)}else{men(M);gl.disable(gl.CULL_FACE);room(M);tong(vp,V.eye);coins(vp,V.eye,0)}gl.disable(gl.CULL_FACE);
 if(!solo){const u=com(G.pwt,vp);gl.uniform4f(u.uWr,Math.max(60,V.eye[1]*8),0,ez+4,-390);const R8=new Float32Array(48);RPL.forEach((r,i)=>R8.set([r.x,r.z,r.t,r.a],i*4));gl.uniform4fv(u.uRp,R8);u.uKo&&gl.uniform4fv(u.uKo,KOI);gl.uniform2f(u.uRs,W,Hh);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;moon(vp,V.eye);gl.depthMask(true);gl.depthRange(0,1)}
 lines(vp,V.eye);flat(vp,V.eye);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);bindT(G.pc,'uCk',2,G.nz);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));c.uCr&&gl.uniform4f(c.uCr,0,0,.5,.5);c.uKn&&gl.uniform1f(c.uKn,0);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// 拍一样东西放在画面上（皇冠、金币），黑的地方变透明
const PCT={};
function partPic(n,o={}){if(PCT[n])return PCT[n];const v=Object.assign({},V),k=CM.k,w=CM.v,L=LA.map(l=>Object.assign({},l)),pt=PT.splice(0);LA.forEach(l=>l.i=0);lamp(0,[-1.1,1.3,SOZ+1.7],[1,.86,.62],2.6,.42);lamp(1,[1.3,-.5,SOZ+1.2],[1,.60,.28],1.3,.4);Object.assign(V,{solo:n,fade:1,dim:1,key:1.2,amb:1.15,bk:.4,vig:0,rad:0,ca:0,roll:0,sh:[0,0],wv:[0,0,0,0],rx:o.rx||0,ry:o.ry||0,gr:0});SK[0]=SK[1]=0;
 const z=Math.min(G.cw,G.ch,320),x0=(G.cw-z)/2,y0=(G.ch-z)/2,b=o.b||[-.34,.34,-.02,.36];camTo(fitCam({el:o.el??.16,az:0,tgt:[0,(b[2]+b[3])/2,SOZ],fov:.30,pts:[[b[0],b[2],SOZ],[b[1],b[2],SOZ],[b[0],b[3],SOZ],[b[1],b[3],SOZ]],box:[x0+3,y0+3,x0+z-3,y0+z-3]}),0);draw();const m=260,cn=document.createElement('canvas');cn.width=cn.height=m;const x=cn.getContext('2d',{willReadFrequently:true}),q=cv.width/G.cw;x.imageSmoothingQuality='high';x.drawImage(cv,x0*q,y0*q,z*q,z*q,0,0,m,m);{const d=x.getImageData(0,0,m,m),a=d.data;for(let i=0;i<a.length;i+=4){const h=Math.max(a[i],a[i+1],a[i+2]),l=Math.min(1,h/70);a[i+3]=Math.round(255*l);if(l>0&&l<1)for(let j=0;j<3;j++)a[i+j]=Math.min(255,a[i+j]/l)}x.putImageData(d,0,0)}
 PT.push(...pt);Object.assign(V,v);V.gr=v.gr;LA.forEach((l,i)=>Object.assign(l,L[i]));CM.k=k;CM.v=w;return PCT[n]=cn}
// —— 镜头：[抬多高, 转多少, 多远, 看哪里 x y z, 视角, 往右往上移多少, 歪多少, 月亮在哪个方向 左右 上下, 多大] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 月亮要在画面的哪里（像素）、多大 → 天上的哪个方向
function moonDir(c,px,py,pr){const W=G.cw,H=G.ch,tf=Math.tan(c[6]/2),ce=Math.cos(c[0]),f=[-Math.sin(c[1])*ce,-Math.sin(c[0]),-Math.cos(c[1])*ce],r=[Math.cos(c[1]),0,-Math.sin(c[1])],u=V3.x(r,f),X=(px/W*2-1-c[7])*tf*W/H,Y=(1-py/H*2-c[8])*tf,d=V3.nz(V3.add(V3.add(f,r,X),u,Y));return[Math.atan2(d[0],-d[2]),Math.asin(clamp(d[1],-1,1)),pr/(H/2)*tf/Math.sqrt(1+X*X+Y*Y)]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){if(c.length<13)c.push(0,.3,.0);CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(!V.solo&&V.eye[1]<.30)V.eye[1]=.30;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1];const m=Math.cos(k[11]);V.md=[Math.sin(k[10])*m,Math.sin(k[11]),-Math.cos(k[10])*m];V.mr=k[12]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
/* 金蟾吐钱的声音。全部当场算出来，没有录音档。
   半夜的荷塘，一只又重又好笑的金蟾：肚子是空心的铜，叫起来「呱」，吐钱「噗」嘴唇会抖。
   钱是真的方孔铜钱（qian）：每一枚的泛音、尾音、弹几下都不一样；一大片钱声也是同一批钱一枚一枚叠出来的，不用噪声假装。
   HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag() */
class CSnd{
  static HIT={ui:.004,card:.006,swish:.1,tick:.002,draw:.006,look:.002,rain:.06,gulp:1.15,croak:.012,turn:.006,ok:.004,hush2:.01,spit:.004,coin:.005,crown:.003,meet:.007,stopf:.01,more:.005,slow:.004,burp:.01,win:.5,exact:1.6,far:.22,bad:.02,nice:.004,rec:.004};
  /* 宫商角徵羽，几倍 */
  static F5=[1,9/8,5/4,3/2,5/3];
  /* 每样东西多大声 */
  static G={tk:.42,cd:.5,sh:.17,tt:.5,dw:.4,cn:.66,ck:.38,tl:.85,sp:.7,gp:.9,cr:.62,bu:.5,cw:.22,zz:.3,lk:.6,tr:.45,pa:.32,pb:.27,dl:.7,mt:.32,sf:.3,mo:.5,wn:.38,wc:.42,xb:.6,xa:.56,xc:.49,fa:.72,bd:.5,nc:.36,rr:.25,wa:.05,ch:.03,ca:.05};
  /* 好几个版本并排：[几个, 每个几秒] */
  static SL={tk:[4,.12],tt:[6,.1],cd:[2,.4],cn:[14,.6],ck:[10,.22],tl:[10,.4],sp:[14,.17],cr:[6,.62],zz:[3,.7],cw:[3,.7],lk:[3,.25],tr:[3,.3],pa:[4,.22],pb:[2,.8],dl:[3,.9],sf:[2,1.05],rr:[2,.7]};
  static SR={wa:24000,ch:32000,ca:24000,sh:32000};
  static SE={};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.md=0;this.qf=-9;this.cv=[];this.bg={};this.gu={};this.pj=3;
    this.q=['tk','cn','ck','tl','sp','cr','gp','bu','cw','zz','ir','lk','tr','tt','pa','pb','ca','wa','ch','dl','sf','mo','mt','sh','fa','bd','wn','wc','xb','xa','xc','nc','dw','cd','rr'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0()||this.B.ir&&!this.rv.z)}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);return}if(this.B.ir&&!this.rv.z)return this._ir();  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||CSnd.MK[j.k](CSnd.kit(CSnd.SE[j.k]||7,CSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 还没算好先顶着：一口沙沙的气过两个滤波器（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1700,1300,2,1.6],sh:[.26,.08,2600,1600,.8,.9],tt:[.02,.0004,3200,2600,3,1.8],cd:[.08,.001,700,420,1.2,2],dw:[.3,.001,1200,900,1.4,1.6],cn:[.12,.0004,3100,3000,9,2.6],ck:[.05,.0004,4300,4200,8,2.4],tl:[.05,.0008,480,360,2,2.4],sp:[.08,.002,520,430,2.4,2.4],gp:[1.2,1.1,500,2400,1.4,1.4],cr:[.35,.03,700,560,3,2.6],bu:[1.1,.03,420,260,3,2.8],cw:[.3,.001,3300,3200,12,2.4],zz:[.5,.001,3100,3000,8,1.6],lk:[.05,.0006,900,880,6,2.6],tr:[.08,.001,1500,1100,2,1.6],pa:[.08,.001,800,500,1.4,2.4],pb:[.3,.001,1800,1790,12,1.8],dl:[.4,.002,220,120,.9,3],sf:[.8,.02,500,300,3,1.6],mo:[.3,.02,900,600,3,2.6],mt:[.5,.001,1900,1890,14,2.4],
    wn:[2.2,.004,700,220,.5,3.6],wc:[1.6,.05,3600,3000,1.2,1],xb:[1.4,1.3,300,900,1,1.4],xa:[3,.004,520,160,.5,3.8],xc:[4,1.2,3600,2600,1.2,1],fa:[.4,.2,900,400,1,2.6],bd:[.4,.01,300,200,1.4,2.4],nc:[.6,.001,700,680,7,2.4],rr:[.3,.001,2100,2000,4,1.6]};
  _fb(k,o){const p=CSnd.FB[k];if(!p)return CSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:CSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||CSnd.MK[k](CSnd.kit(CSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 钱、嘴唇、小东西：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 金蟾的喉咙、大锣大鼓、瀑布走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：水、虫、很远的蛙
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){const v=this.rv;if(v&&!v.z&&this._has('ir')){v.z=1;try{v.buffer=this.buf('ir')}catch(e){}}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下；P 盘子上左到右七个地方（钱落在那里） */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of CSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...CSnd.BK].map(k=>b[k]);const q=c.createGain();q.gain.value=.11;q.connect(b.w);b.ns.push(q);b.P=[-.66,-.44,-.22,0,.22,.44,.66].map(p=>{const n=c.createStereoPanner?c.createStereoPanner():c.createGain();if(n.pan)n.pan.value=p;n.connect(b.h);n.connect(q);b.ns.push(n);return n});return this.b=b}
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
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.as=null;this.gp={};this.cl=this.ax0=false;this.qf=-9;this.cv=[];this.md=0;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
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
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、pp 左右会动 [从哪里, 第几秒, 到哪里…]、f 低通、i 第几个版本、o 跳过几秒、e 最多响几秒 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=CSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=(o.g==null?.5:o.g)/(1+(o.p&&s.buffer.numberOfChannels>1?.48*Math.abs(o.p):0));  // 双声道的往旁边放会变大声，补回来
    v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    if(o.e&&o.e<end){end=o.e;f.gain.setTargetAtTime(0,t+end*.45,end*.13)}s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：很远的蛙声、虫声、水。只是滑到新的大小，不重开，每一格都叫也可以。md：0 平常，1 只剩水。_am：几秒滑过去、隔多久才开始、z 先全部静下来 */
  amb(v=0){v=this._k(v);if(this.want&&this.as&&!this.ax0&&!this.qt&&Math.abs(v-this.ak)<.02)return;this.ak=v;this.want=true;if(this._big())this._am(.6)}
  _am(d=.5,w=0,z=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=CSnd.G,k=this.ak,m=this.md,K=['wa','ch','ca'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,g=[G.wa*(.7+.3*k)*[1,.9][m],G.ch*(.5+.5*k)*(m?0:1),G.ca*(.3+.7*k)*(m?0:1)];if(this.ax0){this.ax0=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain;p.cancelScheduledValues(t);if(z)p.setTargetAtTime(0,t,z);p.setTargetAtTime(g[i],t+w,i&&m?.08:d)})}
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
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,S='s',a=1){const id=this.wn,t=this.t,B=CSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  _n(){return this.o.ctx?this.t:this.c.currentTime}
  /* 一枚钱落下。q 盘里堆了多少（0 空盘：闷闷的「笃」；1 满满的钱：「锵」，旁边几枚跟着碰），h 多重。
     不是慢慢换声音，是跟真的一样：钱越多，越容易砸到钱、越少砸到盘。每一枚从洗好的牌里抽一种，不会连着两枚一样；前面几枚的尾音让路。快的时候大小差得多一点、早晚差几毫秒，真的一串钱不会像打字机 */
  coin(q=1,h=.5){if(!this._big())return;const t=this._n(),L=this.cv=this.cv.filter(a=>!a[0].x&&a[0].end>t);L.forEach((a,i)=>{const n=L.length-i;for(const v of a)if(v.f)n>5?v.stop(.05):v.f.gain.setTargetAtTime(Math.pow(.55,n),t,.022)});L.push(this._qian(t+(h<.78?Math.random()*.005:0),this._k(q),this._k(h),1,'c'))}
  _qian(t,q,h,a,S,e){const G=CSnd.G,R=Math.random,P=this.b.P,j=this.pj=(this.pj+1+(R()*6|0))%7,g=a*(.6+.7*h)*(h<.78?Math.pow(2,R()*.75-.42):this._r(.92,1.08)),r=1.06-.13*h,V=[],y=1-Math.exp(-3.4*q),on=R()<y,v=(k,g,r,d,to)=>{const i=this._bag(k);V.push(this._p(k,G[k]*g,S,{t:t+d,r:r*this._hi(k,i,.96,1.04),i,to:P[to],w:0,e}))};
    if(on){v('cn',g*(.86+.14*q),r,0,j);if(R()<.35+.6*q)v('ck',g*this._r(.35,.95)*(.4+.6*q),this._r(.97,1.03),this._r(.003,.022),(j+1+(R()*2|0)*5)%7)}else v('tl',g,r,0,j);return V}
  /* 洗牌：一种都抽过才重新洗，刚用过的不会马上再来 */
  _bag(k){const n=CSnd.SL[k][0];let b=this.bg[k];if(!b||!b.length){const l=b&&b.l;b=this.bg[k]=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.random()*(i+1)|0;[b[i],b[j]]=[b[j],b[i]]}if(b[n-1]===l)b.unshift(b.pop())}const i=b.pop();b.l=i;return i}
  /* 同一种再抽到的时候，音高一定跟上一次差得开（每次走黄金比例那么远） */
  _hi(k,i,a,b){const n=k+i,u=this.gu[n]=((this.gu[n]==null?Math.random():this.gu[n])+.618)%1;return a+(b-a)*u}
  /* 吐一枚「噗」，k 多快：越快越短、越高。前面那一口马上收，嘴唇要先合上才吐得出下一枚 */
  spit(k=0){if(!this._big())return;k=this._k(k);const t=this._n();for(const v of this.V)if(v.S==='z'&&!v.x)v.stop(.018);const i=this._bag('sp'),v=this._p('sp',CSnd.G.sp*this._r(.86,1.08),'z',{t,i,r:(1+.2*k)*this._hi('sp',i,.89,1.13),p:this._r(-.08,.08),w:.05});if(k>.4&&v.f)v.f.gain.setTargetAtTime(0,t+.085-.06*k,.016-.009*k)}
  /* n 枚钱一起落进盘子，跟画面同一个走法：第 i 枚在第一枚以后 (i/(n-1))^.85 秒，一秒刚好落完；最后两三枚在盘上转一下才停 */
  rain(n=50){if(!this._big()||this._gap('ra',.3))return;n=this._i(n,1,200);this.wn++;const t=this._n()+CSnd.HIT.rain,L=[],R=Math.random,X=i=>Math.pow(Math.max(0,Math.min(n-1,i+(i&&i<n-1?R()*.6-.3:0)))/Math.max(1,n-1),.85),g=1.5*(.43+.57*Math.min(1,16/n));
    for(let i=0;i<n;i++){const x=X(i);L.push([x,()=>this._qian(t+x,Math.min(1,i/34),this._r(.1,.9),g*(i?this._r(.6,1.05):1.1),'r',i<n-7?.36:0)])}/* 压在下面的响不久 */const z=n>1?1:0;for(let i=0,m=Math.min(3,n);i<m;i++)L.push([z-.1+.13*i,()=>this._p('zz',CSnd.G.zz*(1-.22*i),'r',{t:t+z-.1+.13*i,i,r:this._r(.95,1.06),to:this.b.P[[1,5,3][i]],w:0})]);const id=this.wn;this._song(L,t,()=>this.wn===id)}
  look(k=0){if(this._no('lk',.1))return;k=this._i(k,0,2);this._p('lk',CSnd.G.lk*[.9,.95,1.1][k],'k',{t:this._n(),i:k,r:[1,1,1.335][k],w:.14})}
  gulp(){if(!this._big()||this._gap('gp',.5))return;this.wn++;this._off('cr',.15);this._p('gp',CSnd.G.gp,'g',{t:this._n(),to:this.b.e,w:.1})}
  croak(k=0){if(this._no('cr',.12))return;k=this._i(k,0,2);this._p('cr',CSnd.G.cr*[1.26,1,1][k],'v',{t:this._n(),i:k*2+this._nx('cr'+k,2),r:this._r(.96,1.04),to:this.b.e,w:.18})}
  turn(){if(this._no('tr',.05))return;this._p('tr',CSnd.G.tr,'t',{r:this._r(.96,1.05),w:.08})}
  tick(k=0){if(this._no('ti',.012))return;k=this._k(k);this._p('tt',CSnd.G.tt*(.6+.4*k)*this._r(.85,1.1),'t',{r:(1+.2*k)*this._r(.95,1.05),w:.03})}
  ok(i=0){if(this._no('ok',.05))return;i=this._i(i,0,1e9)%10;const G=CSnd.G,t=this._n(),p=(i-4.5)*.08;this._p('pa',G.pa,'k',{t,r:.94+.02*i,p,to:this.b.e,w:.1});this._p('pb',G.pb,'k',{t,r:CSnd.F5[i%5]*(i>4?1:.5)*1.12,p,w:.2})}
  hush2(){this._ck();this.wn++;this.hop=0;this._off('crgvkt',.25);if(!this._big())return;this._md(1,.18);this._p('dl',CSnd.G.dl*.8,'d',{t:this._n(),i:0,w:.2})}
  /* k 0 到 1 是现在多慢；给整数（第几块名牌）也行：吐到现在跳了几次，跳一次亮一点 */
  crown(k=0){if(this._no('cw',.03))return;const n=this.hop=(this.hop||0)+1;k=k>0&&k<1?k:Math.min(1,.1+n*.16);this._p('cw',CSnd.G.cw*(.7+.4*k),'k',{r:(.94+.26*k)*this._r(.99,1.01),f:3500+14e3*k,p:this._r(-.3,.3),w:.12+.1*k})}
  meet(){if(this._no('mt',.08))return;this._p('mt',CSnd.G.mt,'k',{w:.2})}
  stopf(){if(this._no('sf',.3))return;this._off('cz',.07);this._p('sf',CSnd.G.sf,'s',{t:this._n(),w:.1})}
  more(){if(this._no('mo',.15))return;this._off('s',.04);this._p('mo',CSnd.G.mo,'v',{t:this._n(),r:this._r(.98,1.04),to:this.b.e,w:.12})}
  slow(k=0){if(this._no('sl',.04))return;k=this._k(k);this._p('dl',CSnd.G.dl*(.55+.45*k),'d',{t:this._n(),i:1+(k>.5?1:0),r:1.12-.2*k,w:.12+.08*k})}
  burp(){if(!this._big()||this._gap('bu',.5))return;this._off('sczd',.04);this._md(0,1.2,1.5);this._p('bu',CSnd.G.bu,'v',{t:this._n(),to:this.b.e,w:.2})}
  win(k=0){if(!this._big()||this._gap('wi',1))return;k=this._k(k)>.5?1:0;this.wn++;this._off('crgskd',.2);const e=this.b.e,H=CSnd.HIT.win,L=[[0,'dl',.7,{i:0}],[.16,'dl',.6,{i:1}],[.3,'dl',.7,{i:1}],[.4,'dl',.8,{i:2}],[H-.002,'wn',.9+.1*k,{to:e,w:.2}],[H+.01,'wc',.9+.1*k,{w:.2}]];if(k)L.push([H+.9,'wn',.5,{r:1.12,to:e,w:.25}],[H+.95,'pb',.8,{r:1.5,w:.3}]);this._pu(L)}
  exact(){if(!this._big()||this._gap('ex',1))return;this.wn++;this._off('',.12);const e=this.b.e,H=CSnd.HIT.exact,t=this.t,q=this.rg.gain;this.qf=t+2.2;q.cancelScheduledValues(t);q.setValueAtTime(1,t);q.setTargetAtTime(0,t+H-.4,.05);q.setValueAtTime(1,t+H-.004);/* 前面的回音也要静，爆开才吓得到人 */this._pu([[0,'xb',1,{to:e,w:0}],[H-.002,'xa',1,{to:e,w:.12}],[H+.02,'xc',1,{to:e,w:.12}]],'x');this.md=0;this._am(1.5,7,.05)}
  far(){if(!this._big()||this._gap('fa',.5))return;this._p('fa',CSnd.G.fa,'f',{t:this._n(),to:this.b.e,w:.08})}
  bad(){if(this._no('bd',.3))return;this._p('bd',CSnd.G.bd,'b',{w:.08})}
  nice(k=0){if(this._no('nc',.3))return;k=this._k(k)>.5?1:0;const e=this.b.e;this._pu(k?[[0,'nc',.9,{to:e,w:.24}],[.13,'nc',1,{r:1.5,to:e,w:.28}]]:[[0,'nc',1,{to:e,w:.2}]])}
  rec(){if(!this._big()||this._gap('rq',1))return;this.wn++;const L=[];[0,2,4,7,9,12].forEach((n,i)=>L.push([[0,.08,.16,.24,.32,.46][i],'rr',.8+.08*i,{i:i>4?1:0,r:Math.pow(2,n/12)*.891,p:-.3+.12*i,to:this.b.e,w:.3}]));this._pu(L,'s')}
  ui(){if(this._no('ui',.03))return;this._p('tk',CSnd.G.tk,'t',{r:this._r(.96,1.04),w:.05})}
  card(){if(this._no('cd',.05))return;this._p('cd',CSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  swish(){if(this._no('si',.05))return;this.wn++;this._off('crgvskdxfb',.4);this._md(0,.6);this._p('sh',CSnd.G.sh,'t',{r:this._r(.96,1.05),w:.08})}
  draw(){if(this._no('dw',.1))return;this._off('t',.05);this._p('dw',CSnd.G.dw,'t',{to:this.b.e,w:.24})}
  /* 所有还在响的长音收掉（底不管） */
  rest(){this._ck();this.wn++;this._off('crgvzskdxfb',.06);this._md(0,.5)}
  halt(){this._halt()}
  _halt(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of CSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.md=0;clearTimeout(this.tw)}
  /* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，最重的那一下会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of CSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.3);if(this.want&&this.ax0)this._am(1.2)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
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
    /* 一样硬东西被碰好几下（钱、铃、铜片）：M=[[赫兹, 多大, 几秒散完, 左右]…]，H=[[第几秒, 多重, 多硬（几赫以上就碰不太出来）]…]。
       每再碰一下，前面的音先被闷掉一点（mu），每个音重新分到的力气都不一样，所以两下永远不会一样 */
    ling=(d,t,M,H,mu=.55)=>{const A=d[0],B=d[1],N=A.length,i0=t*SR|0;for(const[f,a,T,p=0]of M){if(f>SR*.42)continue;const r=exp(-6.9/(T*SR)),w=6.28318*f/SR,c=cos(w)*r,s=sin(w)*r,gl=min(1,1-p),gr=min(1,1+p);let x=0,y=0;
        for(let h=0;h<H.length;h++){const b=i0+(H[h][0]*SR|0),e=min(N,h+1<H.length?i0+(H[h+1][0]*SR|0):b+(T*1.1*SR|0)),q=f/H[h][2],g=a*H[h][1]/(1+q*q)*U(.45,1.3)*(rn()<0?-1:1),j=U(-1.1,1.1);x=x*mu+g*cos(j);y=y*mu+g*sin(j)*.5;
          for(let i=b;i<e;i++){const z=c*x-s*y;y=s*x+c*y;x=z;A[i]+=y*gl;if(B)B[i]+=y*gr}}}},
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
    ev=function*(K,ch,fd,q,f){const[N,L]=CSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s[0].length?s[h]||s[0]:s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    return{SR,rn,U,buf,flt,mode,ling,bank,burst,nw,skin,stick,sub,lvl,lim,end,cut,ev,thud,seg,roam,hall,add}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 收尾：加很大的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*CSnd.fin(k,d,fd,q,th)}
  /* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
  static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=CSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=CSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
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
  static*zh(k,d,t,f,L=1,g=1,bt=1){const T0=2.15*Math.pow(220/f,.5)*L,M=[],w=1.05*Math.pow(f/220,.35)*bt;for(const[r,a,T]of CSnd.PT){const h=f*r,z=g*a*(r>2.2?.72:1)*(r>1.5?Math.pow(f/220,.42):1)*Math.exp(-h*h/6.2e7)*k.U(.96,1.04),q=w*(r<1.5?1:k.U(1.4,3)),s=.00015+.0004/r;M.push([h-q/2,z,T0*T,s,-.34,0,0],[h+q/2,z*.62*Math.pow(220/f,.35),T0*T*.96,s,.34,0,0])}yield*k.bank(d,t,M,.007,.03)}
  /* 一枚方孔铜钱（直径五公分，边厚，中间方孔）的共振：[是主音的几倍, 多大, 比主音短多少, 裂开多少]。圆片往下弯的音不成倍数；
     方孔是四边形，把 1、4.11 那几个音裂得比较开（粗），2.33、6.3 那几个只裂开一点点（慢慢打架） */
  static QM=[[1,.5,.9,.0042],[1.73,.6,.76,0],[2.33,.72,.95,.0011],[3.91,.48,.6,.003],[4.11,.56,.7,.0036],[6.3,.44,.5,.0009],[6.71,.3,.38,.002],[7.34,.22,.3,0],[8.95,.25,.28,.0028],[10.1,.16,.2,.001]];
  /* 照上面的单子配一枚：f 主音几赫，T 主音几秒散完，br 多亮，p 左右。刚碰上去还贴着别的钱，大半的力气一下就没了（快的那一份）；剩下的才慢慢散，两个很近的频率打架 */
  static qm(k,f,T,br=1,p=0){const M=[],U=k.U;for(const[r,a,s,w]of CSnd.QM){const F=f*r*U(.985,1.015),A=a*(r>3?br:1)*U(.62,1.2)*.5,Q=T*s*U(.75,1.25)/(1+F/14e3),z=F*w*U(.5,1.5);if(F>15500)continue;M.push([F,A*.95,Math.min(.07,Q*.2+.008),p]);if(z)M.push([F-z,A*.42,Q,p],[F+z,A*U(.26,.4),Q*U(.8,1),p]);else M.push([F,A*.36,Q,p])}return M}
  /* 一枚钱掉下去：先敲一下（金属碰金属只有几万分之一秒），再小小地弹几下，越弹越小越密。hd 碰到的东西多硬，n 弹几下，h0 第一下弹多久，bo 整个钱自己「喀」一下有多重 */
  static qian(k,d,t,f,T,br=1,g=1,{p=0,hd=11e3,n=2,h0=.06,e=.5,bo=1,mu=.55}={}){const U=k.U,H=[[0,g,hd]];let u=0,h=h0*U(.8,1.2),v=g;for(let i=0;i<n;i++){u+=h;v*=e*U(.7,1.25);H.push([u,v,hd*U(.7,1)]);h*=U(.45,.72)}k.ling(d,t,CSnd.qm(k,f,T,br,p),H,mu);
    for(const[u,v]of H){k.nw(d,t+u,.00004,.22*v*br,{p});k.burst(d,t+u,.0016,min(hd,9e3),5200,.8,.3*v*br,{a:.00004,p})}if(bo)k.ling(d,t,[[U(430,560),.3*bo,.03,p],[U(720,900),.36*bo,.028,p],[U(1050,1300),.34*bo,.026,p],[U(1500,1900),.26*bo,.03,p]],H,.4);function min(a,b){return a<b?a:b}}
  /* 把 L 里从 a 开始 n 个取样，用 r 倍速度加进 d */
  static mix(d,t,L,a,n,r,g,p){const i0=t*48000|0,N=Math.min(d[0].length-i0,(n-2)/r|0),gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];for(let i=0,x=a;i<N;i++,x+=r){const j=x|0,f=x-j,z=N-i,y=(L[j]+(L[j+1]-L[j])*f)*(z<400?z/400:1);A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}}
  /* 一袋钱：二十六枚各不相同的（前八枚砸得重、有肚子，中间是普通的，最后六枚清清楚楚一声「叮」），叠一大片的时候从这里抓 */
  static*dai(){if(CSnd._d)return CSnd._d;const k=CSnd.kit(99),N=26,M=.32*48000|0,L=new Float32Array(N*M);for(let i=0;i<N;i++){const b=[new Float32Array(M)],h=i<8,c=i>19;CSnd.qian(k,b,.0005,(h?1350:c?2100:1650)*Math.pow(1.7,k.U(0,1)),c?k.U(.3,.42):k.U(.1,.24),h?.75:k.U(.85,1.15),1,{n:c?0:1+i%3,h0:k.U(.025,.055),bo:h?2.6:c?.5:1.1});yield*k.lvl(b,0,M,.03*48000|0,.8,1.1);L.set(b[0],i*M);yield}return CSnd._d={L,N,M}}
  /* 倒钱：从 t0 到 t1 秒，rate(x) 一秒几枚，gain(x) 多大，pit(x) 高低，w 左右多宽，A B 抓袋子里的第几枚到第几枚 */
  static*dao(k,d,t0,t1,rate,gain,pit=()=>1,w=.9,A=0,B=26){const S=yield*CSnd.dai(),U=k.U;let t=t0,z=0,l=-1;while(t<t1){const x=(t-t0)/(t1-t0);let n=A+(U(0,B-A)|0);if(n===l)n=A+(n-A+1)%(B-A);l=n;CSnd.mix(d,t,S.L,n*S.M,S.M,pit(x)*U(.84,1.19),gain(x)*(.3+.7*Math.pow(U(0,1),1.5)),U(-w,w));t+=U(.2,1.8)/rate(x);if(++z%5===0)yield}}
  /* 几千枚钱的厚度：先一枚一枚叠好一片 D 秒、N 枚的（头尾接得起来），再用几种快慢铺上去：算的是几百枚，听到的是几千枚；快慢一直微微在变，绕回来的时候听不出是同一片 */
  static*hai(k,D,N){const S=yield*CSnd.dai(),U=k.U,n=D*48000|0,d=k.buf(D+.35,2);for(let i=0;i<N;i++){CSnd.mix(d,D*(i+U(0,1))/N,S.L,(U(0,S.N-6)|0)*S.M,S.M*.5,U(.72,1.5),.12+.5*Math.pow(U(0,1),2.4),U(-.95,.95));if(i%8===7)yield}for(const c of d)for(let i=n;i<c.length;i++)c[i-n]+=c[i];yield;return d.map(c=>c.subarray(0,n))}
  static*pu(k,d,t0,t1,s,r,e,sw){const R=r,n=s[0].length,i0=t0*48000|0,N=Math.min(d[0].length-i0,(t1-t0)*48000|0);for(const h of[0,1]){const D=d[h],S=s[sw?1-h:h];let x=k.U(0,n-2),g=0,v=0;for(let i=0;i<N;i++){if((i&127)===0){const a=e(i/N);v=(a-g)/128;r=R*(1+.05*Math.sin(i*4e-5*R+R*9+h))}g+=v;const j=x|0,f=x-j;D[i0+i]+=(S[j]+(S[j+1<n?j+1:0]-S[j])*f)*g;x+=r;if(x>=n)x-=n;if((i&8191)===8191)yield}yield}}
  /* 喉咙。声带一开一合（fo(t) 几赫），整个喉咙再一下一下地抖（ra(t) 一秒几下，dp 抖多深），经过几个会动的共鸣 F=[[共鸣(t), 多窄, 多大]…]，e(t) 多大，no 多少气。
     抖那一下喉咙会鼓一鼓，音高也跟着高一点点 */
  static*hou(k,T,fo,ra,F,e,{no=.18,dp=.94,ti=1500,sb=.12,lo=.55}={}){const SR=k.SR,n=T*SR|0,o=new Float32Array(n),W=k.flt(),B=F.map(()=>k.flt()),{exp,min,max,sin}=Math,J=k.roam(14),q=1-exp(-6.28318*ti/SR);let ph=.98,pg=.9,en=0,am=0,jt=1,r=1,f=100,E=0,im=0,a=0,b=0,od=1,cg=1,td=0;W.set(235,1.1);
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;r=ra(t);f=fo(t)*(1+.022*J());E=e(t);td=exp(-r*3.4/SR);for(let z=0;z<B.length;z++)B[z].set(F[z][0](t)*(1+.05*(am-.4)),F[z][1]);if((i&1023)===992)yield}
      ph+=r*jt/SR;if(ph>=1){ph-=1;jt=1+.14*k.rn();en=k.U(.78,1.1)}en*=td;am+=(en-am)*.02;
      pg+=f*(1+.07*am)/SR;if(pg>=1){pg-=1;od=-od;cg=k.U(.86,1.08)*(1+sb*od);im+=cg*9}const w=pg<.62?sin(5.067*pg):0,g=w*w;a+=(im-a)*q;im*=.55;b+=(a-b)*q;
      const x=(b*.8+g*.5-.16+k.rn()*no*(.25+g))*(1-dp+dp*am);let y=W.bp(x)*lo;for(let z=0;z<B.length;z++)y+=B[z].bp(x)*F[z][2];o[i]=y*E}return o}
  /* 空心的大铜肚子：声音在里面来回撞（D 几毫秒一趟，fb 撞得多久），铜皮跟着响一点，停了以后还「嗡」一下 */
  static*du(k,m,d,g,{D=[3.1,3.9],fb=.6,ri=.5,L=[[151,22],[214,26],[297,30],[389,34],[533,38],[702,40],[941,44],[1290,50],[1760,56]],lp=1700}={}){const SR=k.SR,C=D.map(v=>({b:new Float32Array(v*SR/1000|0),i:0,z:0})),q=1-Math.exp(-6.28318*lp/SR),F=L.map(([f,Q],i)=>{const x=k.flt();x.set(f*k.U(.985,1.015),Q);return[x,(i&1?1:-1)*.9,f<420?1.7:.5]}),n=d[0].length,A=d[0],B=d[1];let mx=0;
    for(let i=0;i<n;i++){const x=i<m.length?m[i]:0;let h=0;for(const c of C){const v=c.b[c.i];c.z+=(v-c.z)*q;c.b[c.i]=x+c.z*fb;if(++c.i>=c.b.length)c.i=0;h+=v}const u=x*.55+h*.38;let s=0,t=0;for(const[X,w,g]of F){const v=X.bp(u)*g;s+=v;t+=v*w}A[i]+=(u*.8+(s+t*.45)*ri)*g;B[i]+=(u*.8+(s-t*.45)*ri)*g;if((i&1023)===1023)yield}}
  /* 「咕」：一大口东西滑下去，像一颗大水泡，音高从 f0 到 f1 */
  static gd(k,d,t,f0,f1,T,g,{p=0,h=[1,.75,.5,.28,.14],w=.4}={}){const SR=k.SR,n=T*SR|0,i0=t*SR|0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),r=f1/f0,{sin,pow}=Math;let ph=0;for(let i=0;i<n&&i0+i<d[0].length;i++){const u=i/n;ph+=6.28318*f0*pow(r,u)/SR;let y=0;for(let j=0;j<h.length;j++)y+=h[j]*sin(ph*(j+1)+j*.7);y*=pow(sin(3.14159*pow(u,w)),1.2)*.5;d[0][i0+i]+=y*gl;if(d[1])d[1][i0+i]+=y*gr}}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 露天的荷塘：近近的水面、木台，再远是对岸 */
    *ir(k){const sr=k.SR,T=1.5,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3600/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q;a+=(b-a)*p;c[i]=(b-a)*exp(-t*3.6)*(1-exp(-t/.06))*.3;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.0131,.7],[.0237,.4],[.0391,.35],[.231,.3],[.347,.2]]:[[.0113,.7],[.0271,.4],[.0427,.3],[.207,.32],[.381,.18]]){const i0=t*sr|0,w=sr*(t>.1?.006:.001);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.1?.2:.5);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 一枚一枚的钱。十四枚都不一样：有的敲在边上，清清一声「叮」拖得长；有的平平拍下去，几枚一起「锵」；有的弹两三下「叮铃」 */
    *cn(k){const U=k.U;return yield*k.ev('cn',1,.14,1.5,function*(d,t,s){const w=s%4,f=1560*pow(1.86,((s*5)%14+U(.15,.85))/14);if(w===1){CSnd.qian(k,d,t,f,.3,1,.85,{n:3,h0:.024,e:.7,bo:1.4});yield;CSnd.qian(k,d,t+U(.0015,.004),f*U(1.13,1.32),.36,.9,.75,{n:2,h0:.04})}else if(w===2)CSnd.qian(k,d,t,f,.4,1.05,1,{n:3,h0:.075,e:.56});else if(w===3){CSnd.qian(k,d,t,f*.92,.24,.85,1,{n:2,h0:.05,e:.45,bo:1.7});yield;CSnd.qian(k,d,t+U(.012,.02),f*U(1.4,1.6),.2,.8,.4,{n:1,h0:.03})}else CSnd.qian(k,d,t,f,.62,.9,1,{n:1,h0:.09,e:.3,bo:.8});yield})},
    /* 旁边几枚跟着碰 */
    *ck(k){const U=k.U;return yield*k.ev('ck',1,.03,1.1,function*(d,t,s){let u=0;for(let i=0;i<2+s%3;i++){CSnd.qian(k,d,t+u,1900*pow(1.75,U(0,1)),U(.05,.13),1.1,i?U(.25,.7):1,{n:1+(i&1),h0:.018,bo:.7});u+=U(.007,.03);yield}})},
    /* 钱掉在漆盘上：盘子是厚木头上了很多层漆，「笃」；木头软，钱自己只短短响一下，再弹两下 */
    *tl(k){const U=k.U;return yield*k.ev('tl',1,.08,1.6,function*(d,t,s){const r=U(.9,1.12),H=[[0,1,4200]];let u=0,h=U(.045,.085),g=1;for(let i=0;i<1+s%3;i++){u+=h;g*=U(.3,.5);H.push([u,g,3600]);h*=U(.45,.65)}for(const[u,g]of H){k.nw(d,t+u,.00035,.45*g);k.burst(d,t+u,.009,1500,760,.8,.6*g,{a:.0002})}
        k.ling(d,t,[[168,.42,.1],[243,.85,.085],[352,1,.07],[497,.9,.055],[715,.7,.04],[1020,.45,.028],[1490,.28,.02]].map(([f,a,T])=>[f*r*U(.97,1.03),a*.58,T]),H,.3);yield;k.ling(d,t,CSnd.qm(k,1620*pow(1.75,((s*3)%10+U(0,1))/10),U(.17,.3),.8).map(([f,a,T])=>[f,a,T]),H,.45);yield})},
    /* 嘴唇「噗」：两片厚厚的铜嘴唇闭着，里面一口气顶开，抖三五下，越抖越慢。十四种嘴形 */
    *sp(k){const U=k.U,SR=k.SR;return yield*k.ev('sp',1,.016,1.7,function*(d,t,s){const A=d[0],i0=t*SR|0,T=[.092,.115,.078,.135][s&3]*U(.92,1.08),n=T*SR|0,r=50*pow(1.75,((s*5)%14+U(0,1))/14),a=U(370,560),X=k.flt(),Y=k.flt(),Z=k.flt();let ph=.18,g0=0,cg=1.25;k.nw(d,t,.0005,.3);k.mode(d,t,U(150,190),.34,.04,{gl:.7,gt:.012,a:.0007});k.mode(d,t,U(290,350),.36,.03,{gl:.5,gt:.012,a:.0007});k.burst(d,t,.007,1000,560,.9,.6,{a:.0003});
        for(let i=0;i<n;i++){const u=i/n;if((i&15)===0){X.set(a*(1.22-.4*u),4);Y.set(a*(2.7-.7*u),4.5);Z.set(3100,1.1)}ph+=r*(1.3-.62*u)/SR;if(ph>=1){ph-=1;cg=U(.75,1.15)}const o=ph<.55?sin(5.712*ph):0,g=o*o*cg,x=(g-g0)*30+k.rn()*(g*1.3+.06),w=min(1,i/50)*pow(1-u,.62);g0=g;A[i0+i]+=(X.bp(x)*2.4+Y.bp(x)*1.5+Z.bp(x)*.5)*w}yield;
        for(let i=0;i<1+s%2;i++)k.mode(d,t+T*U(.35,.9),U(1100,2100),U(.1,.2),.016,{gl:-.35,gt:.012,a:.0015});for(const[f,g]of[[1180,.07],[1760,.06],[2610,.05]])k.mode(d,t+.002,f*U(.95,1.05),g,.035,{a:.0004})})},
    /* 一枚钱在盘上打转：一边高一边低贴着漆面滚，越转越快、越贴越低，「嗒」平平躺下 */
    *zz(k){const U=k.U,SR=k.SR;return yield*k.ev('zz',1,.02,1.2,function*(d,t,s){const T=[.46,.58,.4][s],f=[1930,2240,1720][s],n=T*SR|0,i0=t*SR|0,A=d[0],R=[...CSnd.QM.slice(0,8).map(([r,a])=>[f*r*U(.99,1.01),a*(r>3?1.3:1),.055/(1+r*.1)]),[243,.22,.045],[371,.34,.04],[588,.34,.035],[905,.3,.03]].map(([F,a,D])=>{const r=exp(-6.9/(D*SR)),w=6.28318*F/SR;return{x:0,y:0,c:cos(w)*r,s:sin(w)*r,g:a*(1-r)*40}});let ph=0,la=0,im=0,i1=0;
        for(let i=0;i<n;i++){const u=i/n,w=min(54,8.5*pow(max(1e-3,1-u),-.44));ph+=w/SR;if((ph|0)!==la){la=ph|0;im+=U(.7,1.1)}im*=.97;const c=.5+.5*cos(6.28318*ph),z=(k.rn()*c*c*c*.42+(im-i1)*7)*min(1,i/900)*(1-.35*u);i1=im;let y=0;for(const r of R){r.x+=z*r.g;const v=r.c*r.x-r.s*r.y;r.y=r.s*r.x+r.c*r.y;r.x=v;y+=r.y}A[i0+i]+=y;if((i&2047)===2047)yield}
        const e=t+T;for(let i=e*SR|0;i<A.length;i++)A[i]*=.2;k.nw(d,e,.0003,.3);CSnd.qian(k,d,e,f,.07,.8,.4,{n:1,h0:.012});for(const[F,a,D]of[[243,.5,.06],[371,.5,.05],[588,.35,.035]])k.mode(d,e,F,a*.4,D,{a:.0004})})},
    /* 吸进去：风越吸越急，钱一枚一枚被卷起来，越来越密、越来越高、往中间挤；1.02 秒嘴巴「啪」合上；1.09「咕」、1.15「咚」一大口下肚；肚子里的钱闷闷地晃两下 */
    *gp(k){const U=k.U,d=k.buf(2,2),H=CSnd.HIT.gulp-.003,S=yield*CSnd.dai();for(const p of[-.45,.45])yield*CSnd.feng(k,d,0,1.03,[[300,1500,2.4,.26],[760,3400,2,.15],[2200,6500,1.2,.05]],x=>pow(x,1.4)*min(1,(1-x)*40),p);
      {let t=.03,z=0;while(t<1.015){const x=t/1.02;CSnd.mix(d,t,S.L,(U(0,S.N)|0)*S.M,S.M*(1-.5*x),(.82+.75*x*x)*U(.85,1.2),(.2+.62*pow(x,1.2))*U(.4,1),U(-1,1)*(1-.75*x));t+=U(.3,1.7)/(24+150*x*x);if(++z%6===0)yield}}
      const c=1.022;for(const h of d){const a=c*k.SR|0,b=a+2400;for(let i=a;i<b;i++)h[i]*=exp((a-i)/190);h.fill(0,b)}yield;k.nw(d,c,.0004,1.3);k.burst(d,c,.012,2400,1300,.7,1.3,{a:.0002});k.burst(d,c,.03,900,560,.8,1.3,{a:.0004});for(const[f,a,T]of[[312,.6,.09],[468,.6,.08],[705,.5,.07],[1090,.4,.06],[1630,.3,.05]])k.mode(d,c,f*U(.98,1.02),a*.8,T,{a:.0004,p:U(-.3,.3)});yield;
      {const g=k.buf(.6),e=k.buf(.7,2);CSnd.gd(k,g,.001,170,330,.06,.8,{h:[1,.55,.25,.1]});yield;CSnd.gd(k,g,.065,280,112,.2,1.5,{w:.26,h:[1,.6,.3,.12]});yield;k.thud(g,.066,1.1,1.05,.13);yield;k.burst(g,.066,.05,640,330,.9,1.4,{a:.0008});k.burst(g,.001,.05,500,900,3,.5,{a:.004});yield;yield*CSnd.du(k,g[0],e,.8,{D:[4.7,5.9],fb:.62,ri:.6});yield*k.add(d,e,H-.066,1);k.nw(d,H,.0016,1);yield;k.thud(d,H,.8,1,.16);yield;yield*k.sub(d,H,.42,52,48,.05,1.8,.13,.002,.5)}
      const e=k.buf(.68,2),m=new Float32Array(.68*k.SR|0);for(const[a,b,r,g]of[[0,.2,95,1],[.24,.42,60,.55]]){let t=a,z=0;while(t<b){const x=(t-a)/(b-a);CSnd.mix([m],t,S.L,(U(0,S.N)|0)*S.M,S.M*.7,U(.5,.72),g*sin(3.1416*pow(x,.6))*U(.3,1),0);t+=U(.3,1.7)/r;if(++z%6===0)yield}}
      const F=k.flt(),G=k.flt();F.set(1700,.8);G.set(430,.9);for(let i=0;i<m.length;i++){const x=m[i];m[i]=F.lp(x)*1.1+G.bp(x)*1.2;if((i&4095)===4095)yield}yield*CSnd.du(k,m,e,.55,{D:[5.3,6.6],fb:.6,ri:.3,lp:2200});yield*k.add(d,e,H+.17,1);return yield*CSnd.fin(k,d,.25,1.6,.62)},
    /* 「呱」：空心的大铜蟾。得意的往下、疑问的往上、高兴的两声，每一种两个样子 */
    *cr(k){const S=k.seg;return yield*k.ev('cr',2,.06,1.15,function*(d,t,s){const w=s>>1,z=s&1?1.06:1,[T,fo,ra,e,f1,f2]=[
        ()=>[.46,S([[0,118*z],[.07,142*z],[.18,136*z],[.46,74*z]]),S([[0,42],[.46,26]]),S([[0,0],[.012,1],[.2,.95],[.36,.6],[.46,0]]),S([[0,300],[.075,790],[.24,740],[.46,470]]),S([[0,680],[.08,1230],[.24,1160],[.46,820]])],
        ()=>[.42,S([[0,112*z],[.1,104*z],[.2,118*z],[.42,206*z]]),S([[0,34],[.42,45]]),S([[0,0],[.012,.9],[.12,.8],[.34,1],[.4,.8],[.42,0]]),S([[0,300],[.08,700],[.42,880]]),S([[0,690],[.09,1130],[.42,1420]])],
        ()=>[.5,S([[0,140*z],[.06,166*z],[.17,140*z],[.2,150*z],[.27,192*z],[.5,140*z]]),S([[0,45],[.5,34]]),S([[0,0],[.01,.9],[.1,.8],[.165,.1],[.19,.06],[.205,1],[.34,.9],[.5,0]]),S([[0,310],[.05,800],[.16,560],[.2,330],[.26,860],[.5,680]]),S([[0,700],[.055,1260],[.16,900],[.2,720],[.265,1360],[.5,1130]])]][w]();
        const m=yield*CSnd.hou(k,T,fo,ra,[[f1,5.5,1],[f2,7,.75],[()=>2450,6,.26],[()=>3400,6,.12]],e);k.burst(d,t,.012,1500,1100,1.6,.12,{a:.0006});yield*CSnd.du(k,m,d,1.6,{fb:.5,ri:.24})})},
    /* 「嗝——————」：肚子空了，又长又空。喉咙先「g」一下顶开，一路往下滑，快停的时候抖两下（一秒以内讲完笑话）；后面是荷塘对岸弹回来的 */
    *bu(k){const S=k.seg,d=k.buf(2.5,2),T=1.07,q=x=>x<.72?0:sin((x-.72)*54)*min(1,(x-.72)*12)*.15,fa=S([[0,96],[.06,122],[.25,107],[.5,91],[.72,62],[.85,53],[1.07,46]]),m=yield*CSnd.hou(k,T,t=>fa(t)*(1+q(t)),S([[0,40],[.12,31],[.6,24],[1.07,16]]),[[S([[0,330],[.06,600],[.4,545],[.72,430],[1.07,330]]),5,1],[S([[0,980],[.08,1200],[.45,1070],[.76,820],[1.07,640]]),6.5,.7],[()=>2350,6,.22],[()=>3300,6,.09]],S([[0,0],[.01,1],[.4,.92],[.68,.74],[.76,.46],[.84,.64],[.91,.32],[.98,.4],[1.07,0]]),{no:.3,dp:.93,sb:.3});
      k.burst([m],.002,.014,1250,900,1.6,.25,{a:.0006});yield*CSnd.du(k,m,d,1.5,{D:[6.1,7.6],fb:.58,ri:.28});yield*k.lvl(d,0,d[0].length,0,1,.8);yield*CSnd.shan(k,d,[[.27,.26,-.55],[.46,.17,.6],[.71,.1,-.2]],1500);return yield*CSnd.fin(k,d,.7,.8,.66)},
    /* 皇冠上的小金铃「铃」 */
    *cw(k){return yield*k.ev('cw',2,.2,1.1,function*(d,t,s){const f=[2350,2380,2330][s];for(const[r,a,T]of[[1,.8,.6],[1.004,.6,.55],[1.52,.3,.3],[2.02,.4,.35],[2.74,.5,.3],[4.1,.3,.16]])k.mode(d,t,f*r*k.U(.997,1.003),a*.5,T,{a:.0003,p:k.U(-.4,.4)});k.nw(d,t,.0001,.4);yield})},
    /* 木鱼「笃」 */
    *lk(k){return yield*k.ev('lk',1,.04,1.2,function*(d,t){k.nw(d,t,.0003,.7);k.burst(d,t,.008,1700,1000,.8,.6,{a:.0002});for(const[f,a,T]of[[620,1,.08],[655,.6,.07],[1180,.5,.04],[1890,.25,.02],[310,.5,.05]])k.mode(d,t,f*k.U(.995,1.005),a*.6,T,{a:.0004})})},
    /* 名牌翻过来：木片「喀、嗒」 */
    *tr(k){return yield*k.ev('tr',1,.04,1.2,function*(d,t){for(const[u,g]of[[0,.4],[.07,1]]){k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.01,2100,1100,.7,.8*g,{a:.0002});for(const[f,a,T]of[[470,.8,.04],[780,.9,.04],[1290,.6,.035],[2300,.35,.05]])k.mode(d,t+u,f*k.U(.97,1.03),a*g*.5,T,{a:.0004})}})},
    /* 铜齿轮，一格一下 */
    *tt(k){return yield*k.ev('tt',1,.015,1.2,function*(d,t){k.nw(d,t,.0001,.8);k.burst(d,t,.003,4300,3000,.8,.6,{a:.00005});for(const[f,a,T]of[[920,.5,.014],[1690,.7,.02],[2750,.8,.024],[4180,.6,.018],[6100,.3,.01]])k.mode(d,t,f*k.U(.97,1.03),a*.42,T,{a:.0001})})},
    /* 名牌「啪」钉在木板上 */
    *pa(k){return yield*k.ev('pa',2,.04,1.7,function*(d,t){k.nw(d,t,.0004,1);k.burst(d,t,.01,2600,1300,.7,1,{a:.0002});k.burst(d,t,.04,700,420,.8,1.2,{a:.0004});k.thud(d,t,1,1.35,.07);yield})},
    /* 钉好以后后面那一点亮 */
    *pb(k){return yield*k.ev('pb',2,.2,1.1,function*(d,t){for(const[r,a,T]of[[1,.7,.7],[1.003,.5,.65],[2.76,.5,.35],[5.4,.25,.16],[2.02,.2,.3]])k.mode(d,t,1046*r*k.U(.998,1.002),a*.5,T,{a:.0012,p:k.U(-.4,.4)});yield})},
    /* 低低的一下鼓：第一个是静下来那一声，后两个给慢慢吐的时候 */
    *dl(k){return yield*k.ev('dl',2,.15,1.6,function*(d,t,s){yield*CSnd.gu(k,d,t,[58,68,60][s],[.12,.2,.14][s],[1,.8,1][s],[1.1,.8,1][s])})},
    /* 停住了：声音忽然被吸进去；肚子里剩一枚钱，贴着铜肚子滚一圈，越滚越慢，倒下；喉咙「咕噜」。.7 秒以内全部演完，后面留给安静。真的完和装的都叫这一个 */
    *sf(k){const U=k.U,SR=k.SR;return yield*k.ev('sf',2,.2,1.4,function*(d,t,s){for(const p of[-.4,.4])yield*CSnd.feng(k,d,0,.1,[[1900,420,1.6,.45],[4200,1300,1.2,.18]],x=>pow(1-x,1.3)*min(1,x*30),p);
        const T=.4,n=T*SR|0,m=new Float32Array(.62*SR|0),R=[[1480,.5,.1],[1510,.4,.09],[2610,.5,.07],[3460,.42,.06],[5800,.2,.04],[640,.3,.05]].map(([f,a,D])=>{const r=exp(-6.9/(D*SR)),w=6.28318*f*(1+.06*s)/SR;return{x:0,y:0,c:cos(w)*r,s:sin(w)*r,g:a*(1-r)*40}});let ph=.3,la=0,im=0,i1=0;for(let i=0;i<n;i++){const u=i/n,w=(25-13*u)*(1+.12*sin(u*9));ph+=w/SR;if((ph|0)!==la){la=ph|0;im+=U(.6,1.1)}im*=.96;const z=(k.rn()*.14*(.5+.5*cos(6.28318*ph))+(im-i1)*5)*min(1,u*8)*(1-.35*u);i1=im;let y=0;for(const r of R){r.x+=z*r.g;const v=r.c*r.x-r.s*r.y;r.y=r.s*r.x+r.c*r.y;r.x=v;y+=r.y}m[i]=y;if((i&2047)===2047)yield}
        yield;CSnd.qian(k,[m],T+.005,1900+90*s,.13,.8,.9,{n:2,h0:.035});yield;yield*CSnd.du(k,m,d.map(c=>c.subarray(.055*SR|0)),.95,{D:[4.9,6.1],fb:.7,ri:.5,lp:2600});
        const g=k.buf(.4),e=d.map(c=>c.subarray((.5+.02*s)*SR|0)),h=[1,.5,.2,.08];yield;CSnd.gd(k,g,.001,150,300,.075,1,{h});yield;CSnd.gd(k,g,.078,205,345,.055,.8,{h});CSnd.gd(k,g,.136,250,160,.1,.7,{h});yield;yield*CSnd.du(k,g[0],e,.95,{D:[4.7,5.9],fb:.6,ri:.4})})},
    /* 「呱哈！」：先一声短的，马上张大嘴笑一声，更高 */
    *mo(k){const S=k.seg,d=k.buf(.62,2),T=.33,m=yield*CSnd.hou(k,T,S([[0,148],[.05,172],[.1,150],[.13,205],[.19,232],[.33,168]]),S([[0,46],[.33,38]]),[[S([[0,320],[.045,800],[.1,640],[.125,900],[.33,780]]),5.5,1],[S([[0,740],[.05,1260],[.1,1120],[.13,1480],[.33,1300]]),7,.8],[()=>2600,6,.3],[()=>3500,6,.12]],S([[0,0],[.01,1],[.075,.75],[.1,.1],[.12,.55],[.145,1],[.25,.7],[.33,0]]),{no:.3,dp:.9});k.burst(d,.002,.01,1500,1100,1.6,.12,{a:.0006});yield*CSnd.du(k,m,d,1.6,{fb:.5,ri:.24});return yield*CSnd.fin(k,d,.16,1.1,.64)},
    /* 磬：刚好走到某个人猜的数字 */
    *mt(k){const d=k.buf(1.2,2);yield*CSnd.zh(k,d,.001,1318.5,.7,1,1.1);k.nw(d,.001,.0002,.4);return yield*k.end(d,.4,1.1)},
    /* 「锵——」：大锣、铜钹、鼓同一下 */
    *wn(k){const d=k.buf(3.6,2);yield*k.bank(d,.001,CSnd.luo(k,1.15,{B:.5,L:.5,n:110,br:1.3}),.02,.1,.012,.2);yield*CSnd.gu(k,d,.001,58,.12,1.2,1.1);yield;for(let i=0;i<50;i++){k.mode(d,.001,4200*pow(2.8,i/50)*k.U(.98,1.02),.12,k.U(.5,1.3),{a:.001,p:k.U(-.7,.7)});if(i%2)yield}k.burst(d,.001,.05,4200,2000,.6,1.6,{a:.0002});return yield*CSnd.dian(k,d,.14,2.2,1.3,2,.56)},
    /* 赢：一两百枚钱喷上去，再哗啦啦落下来 */
    *wc(k){const d=k.buf(3.6,2),s=yield*CSnd.hai(k,1.1,260);for(const p of[-.5,.5])yield*CSnd.feng(k,d,0,.5,[[420,2600,1.6,.2],[1800,6000,1.2,.1]],x=>min(1,x*30)*pow(1-x,1.4),p);yield*CSnd.dao(k,d,0,.55,x=>260*pow(1-x,1.6)+40,x=>.6*(1-.8*x)+.05,x=>.85+.6*x,.7);yield*CSnd.dao(k,d,.5,.85,x=>26,x=>.2,()=>1.3,.95,20,26);
      yield*CSnd.pu(k,d,.72,3,s,1,x=>.62*pow(sin(3.1416*pow(x,.36)),1.6));yield*CSnd.dao(k,d,.78,3.1,x=>x<.1?90:130*pow(1-x,1.7)+5,x=>.75*(1-.5*x),()=>1,.92);yield*CSnd.dao(k,d,1.6,3.25,x=>7*(1-x)+3,x=>.5*(1-.5*x),()=>1.05,.8,18,26);return yield*CSnd.fin(k,d,.4,1.5,.6)},
    /* 肚子越胀越大：铜皮绷紧「嘎——吱」一声比一声高、一声比一声赶；里面的钱越震越响、越挤越高；1.45 秒忽然什么都没有 */
    *xb(k){const U=k.U,SR=k.SR,d=k.buf(1.6,2),T=1.45,e=k.buf(T,2);for(const[a,b,f]of[[.02,.3,1],[.33,.27,1.18],[.61,.24,1.4],[.85,.21,1.66],[1.06,.19,1.97],[1.24,.2,2.35]])yield*k.stick(e,a,b,x=>(26+58*x)*pow(f,.7),x=>(3+5.5*f*f)*min(1,x*10)*min(1,(1-x)*7),CSnd.zuo(k,12,210*f,2500*pow(f,.6),11),{j:.22,up:1.38,p:U(-.35,.35)});
      const m=k.buf(T,2);yield*CSnd.dao(k,m,0,T-.02,x=>34+330*x*x,x=>.16+.62*pow(x,1.4),x=>.6+.55*x*x,.5);for(const c of m){const F=k.flt(),n=c.length;let v=0;for(let i=0;i<n;i++){const x=i/n;if((i&63)===0)F.set(1100+6200*x*x,.7);v+=6.28318*(13+19*x)/SR;c[i]=F.lp(c[i])*(1-.6*x*(.5+.5*sin(v)));if((i&4095)===4095)yield}}
      const h=new Float32Array(T*SR|0);for(let i=0;i<h.length;i++)h[i]=(m[0][i]+m[1][i])*.5;yield;yield*k.add(d,m,0,.7);yield*CSnd.du(k,h,d,.5,{D:[4.9,6.1],fb:.68,ri:.6,lp:2600});yield*k.add(d,e,0,.42);
      yield*k.stick(d,.1,T-.1,x=>19+34*x*x,x=>9*pow(x,1.6)*min(1,(1-x)*30),[[96,3,1],[188,4,1],[305,5,.8],[460,6,.5]],{j:.1,up:1.7});
      const z=T*SR|0;for(const c of d)for(let i=z-300;i<c.length;i++)c[i]*=max(0,1-(i-z+300)/300);yield;yield*k.lvl(d,0,d[0].length,0,1,1.5);yield*k.lim(d,.6,.12);return yield*k.end(d,.01)},
    /* 「轰————」：大鼓先把地打穿，大钟、大锣、铜钹同一下，低、亮、宽 */
    *xa(k){const U=k.U,SR=k.SR,d=k.buf(5.2,2),e=k.buf(1.6,2),M=[];yield*CSnd.gu(k,e,.001,55,.1,1.3,1.2);k.thud(e,.001,2,.95,.22);for(const[u,w,a]of[[0,.0008,2],[.0013,.0005,1.5],[.0036,.0014,1.7],[.0074,.0021,1.4]])k.nw(e,.001+u,w,a);for(const p of[-.35,.35]){k.burst(e,.001,.05,3600,1800,.55,2.4,{a:.0002,p});k.burst(e,.001,.2,1250,600,.55,4,{a:.0005,p})}yield*k.lvl(e,0,e[0].length,.4*SR|0,.95,2.6);yield*k.end(e,1);
      for(const[f,a,T,w]of[[65.4,.7,3.6,.29],[98,.95,3.5,.41],[130.8,1.2,3.4,.5],[196,1.35,3.2,.62],[261.6,1.45,3,.74],[392,1.3,2.7,.95],[523.3,1.15,2.4,1.2],[587.3,.5,2.1,1.3],[784,.9,1.9,1.6],[1046.5,.72,1.6,2],[1174.7,.36,1.4,2.2],[1568,.46,1.2,2.8],[2093,.34,1,3.4]])M.push([f-w/2,a*.45,T,.003+.012*exp(-f/180),-.6,0,0],[f+w/2,a*.36,T*.96,.004+.012*exp(-f/180),.6,0,0]);for(const m of CSnd.luo(k,.98,{B:.8,L:.42,n:130,br:1.35}))M.push([m[0],m[1]*.46,...m.slice(2)]);for(let i=0;i<46;i++)M.push([3600*pow(3.4,(i+U(0,1))/46),U(.08,.2),U(.5,1.5),.0006+.002*U(0,1),U(-.8,.8),U(8,30),U(.1,.4)]);yield*k.bank(d,.001,M,.012,.08,.012,.2);yield*k.lvl(d,0,d[0].length,0,.8);yield*k.add(d,e,0,.85);yield*k.sub(d,.001,1.6,40,60,.07,2,.32,.0015,.26);return yield*CSnd.dian(k,d,.18,2.9,1.8,2.1,.56)},
    /* 几千枚金币。0 秒冲上天，越飞越高越稀；半空中只有几枚清清楚楚地「叮」；1.2 秒像瀑布倒下来：
       近的一枚一枚听得见（重的、亮的），中间一片，后面几千枚叠成厚厚一层；底下是一整堆钱压下来的重量，砸进水里溅起来；四秒以后越来越稀，最后几枚零零落落 */
    *xc(k){const U=k.U,SR=k.SR,d=k.buf(6.8,2),s=yield*CSnd.hai(k,1.6,820);for(const p of[-.6,.6])yield*CSnd.feng(k,d,0,1,[[260,1900,1.8,.4],[900,5200,1.4,.2]],x=>min(1,x*40)*pow(1-x,1.7),p);
      yield*CSnd.pu(k,d,0,.9,s,1.18,x=>1.7*pow(1-x,1.4));yield*CSnd.dao(k,d,0,.85,x=>330*pow(1-x,1.5)+30,x=>1.35*(1-.75*x),x=>.9+.75*x,.8);yield*CSnd.dao(k,d,.55,1.2,()=>13,()=>.45,()=>1.35,.95,20,26);
      const w=k.seg([[0,0],[.02,.1],[.05,.32],[.11,1],[.36,.95],[.6,.52],[.8,.17],[1,0]]),n=4.3*SR|0,i0=1.17*SR|0,F=[92,178,300].map((f,i)=>{const F=k.flt();F.set(f,.9+.15*i);return F}),N=CSnd.li(k,60,3),M=CSnd.li(k,60,3);let a=0;for(let i=0;i<n;i++){if((i&63)===0)a=w(i/n)*.5;const x=k.rn()*N()*a,y=k.rn()*M()*a,l=F[0].bp(x)*9+F[1].bp(x)*8+F[2].bp(y)*7;d[0][i0+i]+=l;d[1][i0+i]+=l;if((i&2047)===2047)yield}
      yield*CSnd.pu(k,d,1.12,5.5,s,.9,x=>1.15*w(x));yield*CSnd.pu(k,d,1.16,5.4,s,1.07,x=>1.05*w(x),1);yield*CSnd.pu(k,d,1.2,5.2,s,1.33,x=>.9*w(x));
      yield*CSnd.dao(k,d,1.17,4.9,x=>x<.1?50+1900*x:220*pow(1-x,1.2)+13,x=>1.25*(1-.5*x),()=>1.04,.95,8,26);yield*CSnd.dao(k,d,1.2,4.5,x=>44*(1-.75*x),x=>1.5*(1-.5*x),()=>.88,.8,0,8);yield*CSnd.dao(k,d,4.6,5.8,x=>14*pow(1-x,1.3)+2,x=>.62*(1-.4*x),()=>1.02,.85,8,26);
      for(const p of[-.7,0,.7])yield*CSnd.feng(k,d,1.2,3.6,[[1500,900,.8,.22,2.2],[3400,2400,.9,.13,2.6]],x=>pow(sin(3.1416*pow(x,.4)),1.4),p);for(let i=0;i<60;i++){const t=1.25+3.6*pow(U(0,1),1.3),f=U(380,1300);k.mode(d,t,f,U(.1,.32)*(1-.5*(t-1.25)/3.6),U(.03,.08),{gl:-.3,gt:.03,a:.003,p:U(-.9,.9)});if(i%6===5)yield}
      for(const[t,f,p]of[[5.32,2050,-.4],[5.66,1780,.35],[5.98,2320,-.1]]){CSnd.qian(k,d,t,f,.6,.9,.5,{n:2,h0:.09,e:.5,p});yield}return yield*CSnd.fin(k,d,.3,1.7,.58)},
    /* 舌头：「咻」一声越甩越快，.22 秒「啪」湿湿地拍在屏幕上，黏住抖两下；.5 秒后「啵」拔开，「嗖」缩回去；.96 秒嘴巴合上「咕噜」，连名牌一起吞掉 */
    *fa(k){const U=k.U,SR=k.SR,d=k.buf(1.7,2),H=CSnd.HIT.far-.001;for(const p of[-.3,.3])yield*CSnd.feng(k,d,0,H,[[420,3200,4,.22],[900,5200,3,.13],[1800,7600,1.4,.075]],x=>pow(x,1.9)*min(1,(1-x)*30),p);{const n=H*SR|0,F=k.flt();let ph=0;for(let i=0;i<n;i++){const u=i/n,w=150*pow(4.6,u*u);if((i&31)===0)F.set(w*2.6,3);ph+=6.28318*w*(1+.16*sin(i/SR*6.28*47))/SR;const y=F.bp((ph%6.28318)/3.14159-1+k.rn()*.5)*pow(u,2)*min(1,(1-u)*20)*.18;d[0][i]+=y;d[1][i]+=y;if((i&2047)===2047)yield}}yield;
      const e=k.buf(.5,2);k.nw(e,0,.00025,1.7);k.nw(e,.0012,.0011,1.4);for(const p of[-.35,.35]){k.burst(e,0,.012,4200,2300,.6,2,{a:.0001,p});k.burst(e,.001,.05,1500,700,.7,2.4,{a:.0004,p});yield}k.thud(e,0,1.5,1.25,.11);yield;for(const[f,a,T]of[[186,.8,.11],[318,1,.1],[447,.9,.085],[690,.7,.06],[1130,.5,.045],[1910,.35,.03]])k.mode(e,0,f*U(.98,1.02),a*.8,T,{a:.0003,gl:.06,gt:.01,p:U(-.3,.3)});for(let i=0;i<13;i++){const u=.012+.13*pow(U(0,1),1.4);k.mode(e,u,U(700,2300),U(.3,.8)*exp(-u*7),U(.012,.03),{gl:-.4,gt:.012,a:.0012,p:U(-.6,.6)});k.burst(e,u,.006,U(1400,3600),1100,1.2,.7*U(.3,1),{a:.0008,p:U(-.6,.6)});if(i%3===2)yield}yield;yield*k.lvl(e,0,e[0].length,.1*SR|0,.95,2.2);yield*k.add(d,e,H,1.45);
      const t=H+.5;for(const p of[-.25,.25])k.burst(d,t-.045,.05,900,2600,3,.4,{a:.04,p});yield;k.mode(d,t,300,.62,.075,{gl:-.5,gt:.02,a:.0012});k.mode(d,t,610,.42,.06,{gl:-.5,gt:.02,a:.0012});k.mode(d,t,925,.2,.045,{gl:-.5,gt:.02,a:.0012});yield;k.nw(d,t,.0004,.9);k.burst(d,t,.008,1900,1100,.8,.9,{a:.0002});yield;for(const p of[-.3,.3])yield*CSnd.feng(k,d,t+.012,.2,[[3200,560,3,.34],[5200,1500,1.6,.14]],x=>pow(sin(3.1416*pow(x,.5)),1.3),p);
      const g=k.buf(.5),q=k.buf(.72,2),h=[1,.6,.3,.12];CSnd.gd(k,g,.001,160,320,.075,.9,{h});yield;CSnd.gd(k,g,.082,275,110,.19,1.5,{w:.28,h});yield;k.thud(g,.083,.9,1.1,.12);yield;k.burst(g,.083,.04,620,340,.9,1,{a:.0008});k.burst(g,.001,.02,1300,700,1,.7,{a:.0004});yield;yield*CSnd.du(k,g[0],q,.95,{D:[4.7,5.9],fb:.62,ri:.6});yield*k.add(d,q,t+.24,.4);return yield*CSnd.fin(k,d,.2,1.5,.62)},
    /* 闷锣：盖章的时候音往下掉，「哐——」 */
    *bd(k){const U=k.U,d=k.buf(1,2),M=[];for(const[f,a]of[[142,1],[183,.9],[226,1],[279,.95],[338,.9],[411,.8],[503,.6],[640,.45],[810,.3]])M.push([f,a*.6,.6,.002,U(-.3,.3),U(3,6),.3]);yield*k.bank(d,.016,M,.42,.16);k.nw(d,.016,.0012,.8);k.burst(d,.016,.03,1500,800,.7,1.3,{a:.0004});k.thud(d,.016,1,.95,.12);return yield*CSnd.fin(k,d,.3,1.6,.58)},
    /* 一口小钟，干干净净收尾 */
    *nc(k){const d=k.buf(1.7,2);yield*CSnd.zh(k,d,.001,523.3,.8,1,1.1);k.nw(d,.001,.0002,.4);k.thud(d,.001,.35,1.7,.05);return yield*k.end(d,.6,1.15)},
    /* 新纪录：一枚一枚往上敲 */
    *rr(k){return yield*k.ev('rr',2,.2,1.2,function*(d,t){for(const[r,a,T]of[[1,.8,.5],[1.004,.6,.48],[2.09,.5,.3],[2.74,.4,.24],[4.18,.25,.12]])k.mode(d,t,1174.7*r*k.U(.998,1.002),a*.5,T,{a:.0003,p:k.U(-.4,.4)});k.nw(d,t,.00012,.5);yield})},
    /* 按钮：小小一下铜片 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.6);k.burst(d,t,.004,3600,2400,.8,.6,{a:.0001});for(const[f,a,T]of[[980,.7,.03],[1540,.8,.036],[2330,.8,.034],[3620,.55,.026],[5200,.3,.016]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0002});k.burst(d,t,.012,640,420,.9,.5,{a:.0004})})},
    /* 卡片放在木桌上 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.05,.07),.35]]){k.thud(d,t+u,.6*g,1.4,.055);k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.01,1900,1000,.7,.8*g,{a:.0002});for(const[f,a,T]of[[306,.9,.06],[481,1,.05],[752,.9,.045],[1190,.6,.035]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0004});yield}})},
    /* 结果图画好了 */
    *dw(k){const d=k.buf(1.4,2);k.nw(d,.001,.0003,1);k.burst(d,.001,.02,1700,900,.8,1,{a:.0003});k.thud(d,.001,.8,1.4,.08);yield*CSnd.zh(k,d,.004,659.3,.6,.8,1.4);return yield*CSnd.fin(k,d,.5,1.4,.6)},
    /* 换画面：荷塘上吹过一口风 */
    *sh(k){const d=k.buf(.75,2),R=k.roam(30);for(const p of[-.4,.4])yield*CSnd.feng(k,d,0,.52,[[380,1050,.9,.65],[1500,3000,.8,.42]],x=>pow(sin(3.1416*pow(x,.65)),1.7)*exp(.35*R()),p);return yield*k.end(d,.08)},
    /* 水：一颗一颗小小的水泡 */
    *wa(k){const D=8.3,d=yield*CSnd.kong(k,9,[[260,1,1,.2,.6],[620,1.4,.5,.25,.5],[1400,1.5,.2,.3,.6]],.6);return yield*CSnd.quan(k,d,D)},
    /* 虫：很细很远的「唧唧、唧唧」。翅膀刮出来的，不是一条直直的音：每一下都沙一点、高低差一点点 */
    *ch(k){const U=k.U,SR=k.SR,D=7.1,d=k.buf(7.7,2),n=d[0].length;for(const[f,p,h,g,m]of[[4350,-.6,1.1,.5,4],[5200,.7,.8,.32,3],[3650,.15,1.7,.36,6]]){const c=new Float32Array(n);let t=U(0,.5);while(t<7.5){const q=f*U(.985,1.015),z=m+(U(0,2)|0);for(let i=0;i<z;i++){const i0=(t+i*.034)*SR|0,w=.024*SR|0,X=k.flt();X.set(q*U(.994,1.006),24);for(let j=0;j<w&&i0+j<n;j++){const u=j/w;c[i0+j]+=X.bp(k.rn()*(j%7===0?4:.6))*sin(3.1416*u)*sin(3.1416*(i+1)/(z+1))*g*3}}t+=h*U(.6,1.5);yield}for(let i=0;i<n;i++){d[0][i]+=c[i]*min(1,1-p);d[1][i]+=c[i]*min(1,1+p)}yield}return yield*CSnd.quan(k,d,D)},
    /* 很远的蛙声：同一副喉咙，小很多只，隔着整个荷塘，一只叫了另一只才答 */
    *ca(k){const U=k.U,D=9.7,d=k.buf(10.3,2),m=new Float32Array(d[0].length);let t=.3;while(t<9.6){const p=U(-.9,.9),f=U(150,300),g=U(.3,1),n=round(U(2,6)),h=U(.13,.2),a=U(620,1050),x=k.buf(.12,1);for(let i=0;i<n;i++){const o=yield*CSnd.hou(k,.1,()=>f*(1+.06*i/n),()=>U(70,90),[[()=>a,6,1],[()=>a*2.3,8,.6]],u=>min(1,u/.012)*min(1,(.1-u)/.04),{no:.3,dp:.6}),v=g*sin((i+1)/(n+1)*3.1416),z=(t+i*h)*k.SR|0;for(let j=0;j<o.length&&z+j<m.length;j++){d[0][z+j]+=o[j]*v*min(1,1-p);d[1][z+j]+=o[j]*v*min(1,1+p);m[z+j]+=o[j]*v}}t+=n*h+U(.2,1.1);yield}yield*k.add(d,yield*k.hall(m,m.length/k.SR,1.9,.5),0,.9);return yield*CSnd.quan(k,d,D)},
  }})();
}
// ===== 玩法：金币只给看三秒，金蟾一口吞掉；大家猜有几枚；它一枚一枚吐出来，最接近的赢 =====
const KEY='jc1',NMIN=1,NMAX=10,LO=18,HI=88,SEE=3;
const S={n:4,nm:[],snd:1,g:null,end:0,sn:0,bt:[],ls:-1,best:-1,rn:0,hm:0,ok:0};   // bt 这一桌每个人最准过几次；ls 上一局差最远的是谁；best 一个人玩最少差几枚（-1 还没有）；rn 连续几次差 5 枚以内；ok 玩过几局
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
// —— 一局：N 有几枚；od 谁先猜；gs 每个人猜几枚（0 还没猜）；k 轮到第几个；pz 吐到第几枚装作吐完了；rk 名次；ph look 看、guess 猜、spit 吐、over 看名单；nw 1 是新纪录 ——
// 装几次：0、1、2 次的机会是 1/4、1/2、1/4，停在哪里随机，跟谁猜什么没有关系
function stops(N){const r=fair(4),k=r===0?0:r<3?1:2,a=[],lo=6,hi=N-9;if(hi<lo)return a;for(let t=0;a.length<k&&t<40;t++){const p=lo+fair(hi-lo+1);if(a.every(x=>Math.abs(x-p)>=9))a.push(p)}return a.sort((x,y)=>x-y)}
function newGame(n){const od=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=fair(i+1);[od[i],od[j]]=[od[j],od[i]]}if(n>1&&S.sn===n&&isInt(S.ls,0,n-1)){od.splice(od.indexOf(S.ls),1);od.push(S.ls)}   // 上一局差最远的最后猜
 const N=LO+fair(HI-LO+1);return{n,N,od,gs:Array(n).fill(0),k:0,pz:stops(N),rk:[],ph:'look',nw:0}}
const turn=g=>g.od[g.k],dOf=(g,i)=>g.gs[i]-g.N,byWho=(g,v)=>g.gs.indexOf(v);
function guess(g,v){if(g.ph!=='guess'||!isInt(v,LO,HI)||byWho(g,v)>=0)return false;g.gs[turn(g)]=v;g.k++;if(g.k>=g.n){g.ph='spit';finish(g)}return true}
// 名次：离答案多近；一样近，猜少的在前（没有超过）
function finish(g){const d=i=>Math.abs(dOf(g,i));g.rk=g.gs.map((_,i)=>i).sort((x,y)=>d(x)-d(y)||g.gs[x]-g.gs[y]);
 if(g.n===1){const a=d(0);g.nw=S.best<0||a<S.best?1:0;if(g.nw)S.best=a;S.rn=a<=5?Math.min(999,S.rn+1):0;return}
 if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[g.rk[0]]++;S.ls=g.rk[g.n-1]}
// 数到 c 的时候谁最接近（一样近是猜少的那个）；L 是照猜的数字从小到大排好的人
const line1=g=>g.gs.map((_,i)=>i).sort((x,y)=>g.gs[x]-g.gs[y]),nearAt=(g,L,c)=>{let b=0;for(let i=1;i<L.length;i++)if(Math.abs(g.gs[L[i]]-c)<Math.abs(g.gs[L[b]]-c))b=i;return b};
function okGame(g){try{const n=g.n,set=(a,l)=>Array.isArray(a)&&a.length===l&&a.every(v=>isInt(v,0,n-1))&&new Set(a).size===l;if(!isInt(n,NMIN,NMAX)||!isInt(g.N,LO,HI)||!set(g.od,n)||!isInt(g.k,0,n)||!['look','guess','spit','over'].includes(g.ph)||!Array.isArray(g.gs)||g.gs.length!==n||!Array.isArray(g.pz)||g.pz.length>2||!g.pz.every((p,i)=>isInt(p,6,g.N-9)&&(!i||p-g.pz[i-1]>=9))||!Array.isArray(g.rk))return null;
  const all=g.ph==='spit'||g.ph==='over';if(all?g.k!==n:g.k>=n||g.ph==='look'&&g.k)return null;const dn=new Set(g.od.slice(0,g.k));if(!g.gs.every((v,i)=>dn.has(i)?isInt(v,LO,HI):v===0)||new Set(g.gs.filter(v=>v)).size!==g.k)return null;if(all?!set(g.rk,n):g.rk.length)return null;return JSON.parse(JSON.stringify({n,N:g.N,od:g.od,gs:g.gs,k:g.k,pz:g.pz,rk:g.rk,ph:g.ph,nw:g.nw===1?1:0}))}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,-1,99)?o.best:-1;S.rn=isInt(o.rn,0,999)?o.rn:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,99)?o.ok:0;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice();S.ls=isInt(o.ls,0,o.sn-1)?o.ls:-1}else{S.sn=0;S.bt=[];S.ls=-1}S.g=okGame(o.g)})();

// —— 现在演到哪里 —— mode：home 首页，look 看金币，guess 猜，spit 吐，win 最准，far 差最远，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(Math.max(0,t),f);
const A={shake:0,shT:0,wt:0,tk:0,di:0,cam:'',lk:0,push:0,bm:0,ex:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),.36*a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof CSnd!=='undefined'&&CSnd.HIT&&CSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const oneOf=a=>a[Math.floor(Math.random()*a.length)],shk=v=>{if(!calm.matches)A.shake=Math.max(A.shake,v)};
const alive=()=>{const t=A.tk;return f=>()=>{if(t===A.tk)f()}};
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;LNS.length=0;CN.length=0;FO.length=0;CT=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,cam:'',push:0,bm:0,ex:0});Object.assign(V,{fade:1,dim:1,rad:0,ca:0,num:-1,np:0,nl:1,mg:0,gd:0,gl:0,st:.6});V.wv[3]=0;SP.on=false;TG.on=false;toadRest();CM.k=null}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
// 看到一半关掉再打开：换一堆新的，不给看两次
function enter(){const g=S.g;if(!g){goHome();return}awake(true);if(g.ph==='look'){S.g=newGame(g.n);S.g.od=g.od;save()}({look:toLook,guess:()=>toGuess(1),spit:()=>toSpit(1),over:toOver})[S.g.ph]()}
const colP=p=>p%10+1;
// ===== 看三秒 =====
const LK={t0:1.05,D:1.0,sit:.45};
function toLook(){const g=S.g,L=pile(g.N);fresh();mood(1.05,1.1,1);setM('look');sfx.amb(.4);busy=true;const ok=alive();toadSet({jaw:.10,ey:-.85,es:1.06});
 L.forEach((c,i)=>CN.push(mkCoin(c,'fall',LK.t0+LK.D*Math.pow(i/Math.max(1,g.N-1),.85))));later(LK.t0-hitOf('rain',.02)-spk(),ok(()=>sfx.rain(g.N)));later(LK.t0,ok(()=>{haptic(20);shk(.010)}));
 const T=LK.t0+LK.D+LK.sit;for(let k=0;k<SEE;k++){later(T+k-spk(),ok(()=>sfx.look(k)));later(T+k,ok(()=>ui.pip(k)))}later(T+SEE,ok(suck))}
// 一口气全部吸进去，咕咚
function suck(){const g=S.g,ok=alive(),HG=hitOf('gulp',1.15);ui.pip(9);A.cam='gulp';sfx.gulp();haptic([20,60,20,60,20,60,30]);toadSet({jaw:.95,es:1.22,ln:.10,ey:-.5});inhale(HG-.13);
 later(HG-.13,ok(()=>{toadSet({jaw:0,ck:1.15,es:1.1,ln:0,ey:0});TD.sq.v+=2.2;shk(.02);haptic(40)}));
 later(HG,ok(()=>{TD.bu=0;toadSet({ck:.42,bl:.62,ld:.72});TD.sq.v-=2.6;shk(.012);haptic(30)}));
 later(HG+.52,ok(()=>{toadSet({ld:0,ck:.5});sfx.croak(0);TD.th.v+=9;TD.sq.v+=1.4;ripple(0,1.7,.8)}));
 later(HG+1.05,ok(()=>{g.ph='guess';save();toGuess()}))}
// 全部金币在 T 秒内飞进嘴里：近的先进去
function inhale(T){const lip=lipW();CN.forEach(c=>{const f=clamp((c.z+1.5)/3);c.k='suck';c.d=R(.30,.40);c.ts=CT+.05+(T-.52)*(f*.75+R(0,.25));c.sw=R(-.55,.55);c.up=R(.35,1.0);c.w=R(6,16)*(Math.random()<.5?-1:1)});if(calm.matches)return;
 for(let i=0;i<46;i++){const a=R(0,TAU),r=R(.5,2.2),p=[Math.cos(a)*r,R(.2,.8),PLZ+Math.sin(a)*r],t=R(.28,.5);emit({k:3,x:p[0],y:p[1],z:p[2],vx:(lip[0]-p[0])/t,vy:(lip[1]-p[1])/t,vz:(lip[2]-p[2])/t,g:0,dr:0,s:R(.006,.013),c:[1.1,.80,.42],a:.55,l:-R(0,T-.35),L:t,st:2.2,fi:.10,fo:.06,fl:-9})}}
// ===== 猜 =====
function toGuess(cold){if(cold){fresh();sfx.amb(.4);toadSet({ck:.5,bl:.62},1)}mood(1,1.05,1);A.cam='';toadSet({jaw:0,ck:.5,bl:.62,ey:-.12,ex:0,es:1});setM('guess');busy=false}
function doGuess(v){const g=S.g;if(busy||mode!=='guess')return;const p=turn(g);if(!guess(g,v)){ui.no();return}save();haptic(28);sfx.ok(g.k-1);TD.sq.v+=1.1;TD.wk=.34;ui.nail(p,v);busy=true;const ok=alive();if(g.ph==='spit')later(.62,ok(()=>{ui.hide();toSpit()}));else later(.34,ok(()=>{if(g.k>=g.n)return;busy=false;sfx.turn();ui.turn()}))}
// ===== 吐 =====
// SP：L 每一枚 [几秒落地, 飞多久, 慢多少]，E 停下来的地方 [几秒, 停多久, 1 真的完了]；i 吐了几枚，j 落了几枚，a b 声音叫到第几枚
const SP={on:false,t:0,L:[],E:[],i:0,j:0,a:0,b:0,e:0,es:0,q:[],w:0,hp:0};
function planSpit(g){const L=[],E=[];let t=1.55,c=0;for(const s of[...g.pz,g.N]){const n=s-c,sl=Math.min(4+Math.floor(Math.random()*4),n-3);let gap=.36;for(let i=1;i<=n;i++){const left=n-i,k=left<sl?(sl-left)/sl:0;gap=k?.17+.62*k*k:Math.max(.056,gap*.80);t+=gap;L.push([t,.44+.17*k,k,clamp((.36-gap)/.30)])}const w=.80+Math.random()*.75;E.push([t,w,s===g.N?1:0]);t+=w+.62;c=s}return{L,E}}
function toSpit(cold){const g=S.g;if(cold){fresh();sfx.amb(.4);toadSet({ck:.5,bl:.62},1)}const L=pile(g.N),P=planSpit(g);Object.assign(SP,{on:true,t:0,L:P.L,E:P.E,i:0,j:0,a:0,b:0,e:0,es:0,q:L,w:0,hp:0,ln:line1(g),nw:0});busy=true;A.cam='';mood(.92,1,.95);V.num=0;V.np=1;V.nl=1;setS('spit');sfx.hush2();ui.belt();toadSet({ck:.9,ey:-.25,es:1.05})}
const lipW=()=>M4.pt(toadM(),[0,MK.lip[0],MK.lip[1]]);
function launch(i){const[t,F,k]=SP.L[i],c=mkCoin(SP.q[i],'fly',0);c.tL=t-F-SP.t+CT;c.F=F;c.p0=lipW();c.h=R(.45,.95)+.35*k;c.sd=R(-.30,.30);c.nc=!k&&Math.random()<.13?[R(.5,1)*(Math.random()<.5?-1:1),R(.1,.6),R(1.6,2.6)]:null;c.w=R(5,13)*(k?.7:1)*(Math.random()<.5?-1:1);CN.push(c);
 TD.jaw.x=Math.max(TD.jaw.x,.20+.24*k);TD.jaw.v+=k?4.5:2.6;TD.ck.v-=k?6:2.4;TD.sq.v-=k?1.5:.45;TD.ln.v-=k?1.5:.35;if(!calm.matches&&(k||i%3===0)){const p=c.p0;for(let j=0;j<(k?7:2);j++)emit({k:3,x:p[0]+R(-.2,.2),y:p[1],z:p[2]+.05,vx:R(-1,1),vy:R(0,1.6),vz:R(1,3),g:4,dr:1.4,s:R(.006,.013),c:[2.0,1.2,.45],a:.9,L:R(.2,.5),st:1.8,fi:.004,fo:.2,fl:.02})}}
function landed(j){const g=S.g,[,,k]=SP.L[j],c=j+1;V.num=c;V.np=1;const q=SP.q[j];if(!calm.matches)for(let i=0;i<(k?6:2);i++)emit({k:3,x:q.x,y:q.y+.03,z:PLZ+q.z,vx:R(-1,1),vy:R(.6,1.9),vz:R(-1,1),g:6,dr:1,s:R(.005,.011),c:[2.4,1.5,.55],a:1,L:R(.18,.42),st:1.6,fi:.003,fo:.2,fl:.12});
 if(k){haptic(12+Math.round(14*k));shk(.003+.005*k)}else if(NOW-SP.hp>110){SP.hp=NOW;haptic(8)}const b=nearAt(g,SP.ln,c);ui.count(c,b,k);if(byWho(g,c)>=0)sfx.meet()}
function spitStep(dt){if(!SP.on)return;SP.t+=dt;const t=SP.t,L=SP.L,n=L.length,ld=spk(),hs=hitOf('spit',.01),hc=hitOf('coin',.004);
 while(SP.a<n&&t+ld+hs>=L[SP.a][0]-L[SP.a][1]){const[,,k,v]=L[SP.a++];if(k)sfx.slow(k);sfx.spit(k?.0:v)}
 while(SP.b<n&&t+ld+hc>=L[SP.b][0]){const k=L[SP.b][2];sfx.coin(SP.b/60>1?1:SP.b/60,k?.8+.2*k:R(.35,.7));SP.b++}
 while(SP.i<n&&t>=L[SP.i][0]-L[SP.i][1])launch(SP.i++);while(SP.j<n&&t>=L[SP.j][0])landed(SP.j++);
 const fl=L[Math.min(SP.i,n-1)],E=SP.E[SP.e],run=SP.i<n&&!SP.es;A.push=mix(A.push,E&&t>E[0]-2.2&&t<E[0]+E[1]?1:0,1-Math.exp(-dt*2.2));
 if(run){const v=fl[3];TD.jaw.to=.16+.16*v+.05*Math.sin(t*61);TD.ck.to=.75-.45*clamp(SP.i/n);TD.bl.to=.62*(1-SP.i/n)+.05;TD.ey.to=-.35;TD.ex.to=.25*Math.sin(t*2.3)}
 if(!E)return;const u=t-E[0];if(!SP.es&&u>=.10-ld){SP.es=1;sfx.stopf();toadSet({jaw:0,ck:.62,ey:.05,es:1.15});TD.sq.v+=.8}
 if(SP.es===1&&u>.10){const w=E[1],x=(u-.10)/(w-.10);TD.ex.to=x<.42?-.95:x<.84?.95:0;TD.ld.to=0;if(u>=w-ld-(E[2]?hitOf('burp',.02):0)&&!SP.nw){SP.nw=1;E[2]?sfx.burp():sfx.more()}if(u>=w){SP.es=0;SP.nw=0;SP.e++;if(E[2]){SP.on=false;burp()}else{toadSet({jaw:.5,ld:0,es:1});TD.sq.v-=2;TD.ck.v+=4;shk(.008)}}}}
// 「嗝——」真的没有了
function burp(){const g=S.g,ok=alive();g.ph='over';if(S.ok<99)S.ok++;save();toadSet({jaw:.62,ck:.15,bl:0,ld:.62,ln:-.10,es:.95,ey:.35});TD.th.v+=14;TD.sq.v-=2.2;shk(.012);haptic([30,30,60]);const p=lipW();if(!calm.matches)for(let i=0;i<14;i++)emit({k:2,x:p[0]+R(-.2,.2),y:p[1],z:p[2]+.1,vx:R(-.4,.4),vy:R(.3,.9),vz:R(.6,1.8),dr:1.6,s:R(.08,.16),gr:.55,gd:1,c:[.55,.48,.36],a:.12,L:R(.7,1.4),r:R(0,6),w:R(-1,1),fi:.04,fo:.8,fl:-9});
 ui.done();later(.62,ok(()=>toadSet({jaw:0,ld:0,ey:0,ln:0,es:1})));later(1.05,ok(result))}
function result(){const g=S.g,d=Math.abs(dOf(g,g.rk[0]));if(!d)exactShow();else if(g.n>1||d<=5)toWin();else{sfx.nice(d<=12?1:0);later(.25,()=>toOver(1))}}
const afterWin=()=>{if(S.g.n>1)toFar();else toOver(1)};
// ===== 最准：金币喷上去再落下来 =====
function toWin(){const g=S.g,p=g.rk[0],d=Math.abs(dOf(g,p)),k=d===1?1:0,HW=hitOf('win',.5),T=spk()+HW,cl=calm.matches;A.tk++;const ok=alive();busy=true;SP.on=false;setS('win');A.cam='win';ui.hide();mood(.55,.62,.6,7);toadSet({ck:1.1,bl:.35,jaw:0,es:1.12,sq:.06});sfx.win(k);
 later(T,ok(()=>{toadSet({jaw:.9,ck:.35,bl:.1,sq:0,ln:-.16,ey:.4});TD.sq.v-=3;shk(.045);haptic([110,40,70]);mood(1.2,1.25,1.35,8);V.rad=cl?0:.05;{const q=proj(lipW());V.rc=[q[0],1-q[1]];wave(q[0],q[1],.030,.9)}fountain(cl?40:k?150:90,k?6.8:6.0);seq().tw(0,.4,e=>{V.nl=1+1.2*e});ripple(0,1.2,1.2)}));
 later(T+.06,ok(()=>ui.win(p,k)));later(T+.75,ok(()=>{toadSet({jaw:.25,ln:0,ck:.2});A.jump=1}));later(T+1.4,ok(()=>{busy=false;A.wt=0}));later(T+3.9+k*.6,ok(()=>{if(mode==='win')afterWin()}))}
// ===== 一枚不差：月亮翻成一枚大金币，金币像火山一样喷满荷塘 =====
function exactShow(){const g=S.g,p=g.rk[0],HE=hitOf('exact',1.6),T=spk()+HE,cl=calm.matches;A.tk++;const ok=alive();busy=true;SP.on=false;setS('win');A.cam='ex0';ui.hide();mood(.40,.45,.40,4);sfx.exact();toadSet({jaw:0,ck:1.4,es:1.3,ey:0,ld:0});
 seq().tw(0,HE-.12+spk(),k=>{TD.bl.to=.4+1.9*k*k;TD.ck.to=1.2+.5*k;TD.sc.to=1+.42*k*k;TD.sh=.004+.022*k*k;V.gl=k*k;if(!cl)A.shake=Math.max(A.shake,.004+.012*k*k)});for(let i=0;i<9;i++)later(.12+(HE-.3)*Math.sqrt(i/9),ok(()=>{TD.sq.v+=(i%2?-1:1)*(1+i*.25);haptic(10+i*4)}));
 later(T,ok(()=>{A.cam='ex';A.ex=1;TD.sh=0;TD.sc.to=1.18;TD.sc.v+=5;toadSet({jaw:1.05,bl:.3,ck:.5,ln:-.24,ey:.6,es:1.25});TD.sq.v-=4;shk(.085);haptic([160,40,110,40,160,60,60]);mood(1.35,1.4,1.5,9);V.rad=cl?0:.10;{const q=proj(lipW());V.rc=[q[0],1-q[1]];wave(q[0],q[1],.050,1.1)}V.gl=1;ripple(0,1.2,1.5);ripple(0,-1,1.3);A.vol=cl?.8:2.6;
  seq().tw(0,.9,k=>{V.mg=k},EZ.io).tw(.55,3.6,k=>{V.gd=k},EZ.out2).tw(0,4,k=>{V.gl=1-.6*k})}));
 later(T+.42,ok(()=>ui.win(p,2)));later(T+2.7,ok(()=>{toadSet({jaw:.3,ln:0,ck:.3});TD.sc.to=1.06;A.jump=1}));later(T+3.0,ok(()=>{busy=false;A.wt=0}));later(T+6.2,ok(()=>{if(mode==='win')afterWin()}))}
// ===== 差最远：舌头弹出来，把他的名牌卷走吞掉 =====
// TG：t 演了几秒；k 舌头伸多长 0–1
const TG={on:false,t:0,s:0,k:0,p:0,hit:0,tip:[0,0,0]},TT={go:1.0,h:.22,st:.50,bk:.24};
function toFar(){const g=S.g,p=g.rk[g.n-1];A.tk++;for(const q of PT)if(q.k===1)q.L=Math.min(q.L,q.l+.3);busy=true;setS('far');ui.hide();A.cam='far';A.jump=0;V.nl=1;V.num=-1;mood(.95,1,.95,6);toadSet({jaw:0,ck:.12,bl:.05,ey:-.30,ex:0,es:1.12,ld:.20,ln:0,sc:1});Object.assign(TG,{on:true,t:0,s:0,k:0,p,hit:0});ui.plate(p);sfx.swish()}
function farStep(dt){if(!TG.on)return;TG.t+=dt;const t=TG.t,T=TT.go,HF=hitOf('far',TT.h);if(TG.s<1&&t>=T-spk()-HF+TT.h){TG.s=1;sfx.far()}if(TG.s<2&&t>=T){TG.s=2;toadSet({jaw:.70,ld:0,es:1.3,ln:.05});TD.jaw.v+=8}
 const u=t-T;TG.k=u<0?0:u<TT.h?EZ.in2(u/TT.h):u<TT.h+TT.st?1:u<TT.h+TT.st+TT.bk?1-EZ.in2((u-TT.h-TT.st)/TT.bk):0;
 if(TG.s<3&&u>=TT.h){TG.s=3;TG.hit=1;shk(.055);haptic([70,20,40]);ui.splat();if(!calm.matches){const q=proj(TG.tip);wave(q[0],q[1],.040,.6)}}TG.hit*=Math.exp(-dt*7);
 if(TG.s<4&&u>=TT.h+TT.st){TG.s=4;ui.pull()}
 if(TG.s<5&&u>=TT.h+TT.st+TT.bk){TG.s=5;ui.eaten();toadSet({jaw:0,ck:.8,ld:.75,es:1});TD.bu=0;TD.sq.v+=2.4;shk(.014);haptic(30);const ok=alive();later(.42,ok(()=>{toadSet({ck:.1,ld:0});TD.sq.v-=1.2}));later(.50,ok(()=>{sfx.bad();ui.far(TG.p);A.jump=1}));later(1.35,ok(()=>{busy=false;A.wt=0}));later(3.5,ok(()=>{if(mode==='far')toList()}))}
 if(TG.s>=2&&TG.s<5){tongueAt(toadM());ui.stick()}}
const toList=()=>cutTo(()=>{ui.hide();toOver()});
// 名单。stay：一个人玩，画面不切，直接出结果，好再来一次
function toOver(stay){const g=S.g,p=g.rk[0],d=Math.abs(dOf(g,p));if(!stay){fresh();sfx.amb(.35);pile(g.N).forEach(c=>CN.push(mkCoin(c,'rest',0)));if(!d){V.gd=1;V.mg=1}V.num=g.N;toadSet({ck:.12},1)}else{ui.hide();busy=false;A.cam='';A.jump=0;toadSet({jaw:0,ck:.12,bl:.05,ld:0,ln:0,ey:-.1,ex:0,es:1,sc:1})}TG.on=false;mood(1,1.05,1);A.push=0;setM('over');if(g.n===1&&g.nw){g.nw=0;save();sfx.rec()}}
// ===== 首页：自己演一遍，吐一堆，再吸回去 =====
const HD={n:26,L:null,i:0};
function homeStep(dt){const u=A.hu=(A.hu||0)+dt,n=HD.n;if(!HD.L){HD.L=pile(n);HD.i=0;V.num=0;V.np=1;HD.T=[];let t=1.0,g=.34;for(let i=0;i<n;i++){g=i>n-5?g+.09:Math.max(.085,g*.82);t+=g;HD.T.push(t)}toadSet({ck:.7,bl:.5,ey:-.3})}
 const T=HD.T,end=T[n-1];while(HD.i<n&&u>=T[HD.i]-.46){const c=mkCoin(HD.L[HD.i],'fly',0);c.tL=CT;c.F=.46;c.p0=lipW();c.h=R(.45,.95);c.sd=R(-.3,.3);c.w=R(5,12)*(Math.random()<.5?-1:1);CN.push(c);HD.i++;TD.jaw.x=Math.max(TD.jaw.x,.2);TD.jaw.v+=3;TD.sq.v-=.6}
 let c=0;while(c<n&&u>=T[c])c++;if(u<end+2.2&&V.num!==c){V.num=c;V.np=1}if(u<end-.4){TD.jaw.to=.20;TD.ck.to=.7-.5*c/n;TD.bl.to=.5*(1-c/n)}else if(u<end+2.0){TD.jaw.to=0;TD.ck.to=.1;TD.ex.to=u<end+.8?-.8:u<end+1.5?.8:0;TD.ey.to=-.1}
 else if(HD.s!==1){HD.s=1;toadSet({jaw:.95,es:1.2,ln:.10,ey:-.5,ex:0});inhale(1.0)}else if(u>end+3.05&&HD.s===1&&TD.jaw.to>0){toadSet({jaw:0,ck:1.1,ln:0,es:1});TD.sq.v+=2;TD.bu=0;V.num=-1}else if(u>end+4.4){A.hu=0;HD.L=null;HD.s=0;CN.length=0}}
// —— 每一格 ——
function sceneStep(dt){CT+=dt;spitStep(dt);farStep(dt);if(mode==='home')homeStep(dt);toadStep(dt);coinStep(dt);if(A.vol>0){A.vol-=dt;volcano(dt)}if(mode==='win'&&A.jump&&!calm.matches)goldRain(dt)}
function goldRain(dt){A.di-=dt;if(A.di<=0&&PT.length<360){A.di=.07;emit({k:1,x:R(-2.6,2.6),y:R(5,6.5),z:R(-1,4),vx:R(-.3,.3),vy:R(-.8,-.2),vz:R(-.2,.2),g:.7,dr:.8,s:R(.014,.032),c:[1.25,.86,.34],a:1,L:R(3,5),r:R(0,6),w:R(-7,7),fi:.2,fo:.8,fl:.01})}}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('tgN'),18);for(const e of document.querySelectorAll('.bp b'))fit(e,11);for(const e of document.querySelectorAll('.who h2'))fit(e,18);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两'),me=i=>S.g.n===1?'你':nameOf(i);
// 差几枚：还差 3 枚、多了 2 枚、刚刚好
const dt1=d=>d===0?'刚刚好':d>0?'猜多了 '+d+' 枚':'猜少了 '+-d+' 枚';
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const hue=i=>'rgb('+PCOL[colP(i)].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
// —— 刻度尺：左右拖，一格一枚。RU：v 停在几、p 现在滑到哪里、vel 滑多快 ——
const RU={v:50,p:50,vel:0,dr:null,c:null,k:null,w:0,h:0,dirty:true,rep:0,lt:0,nm:null},SPX=15;
const free=v=>S.g&&byWho(S.g,v)<0,nearFree=v=>{for(let d=0;d<80;d++)for(const x of[v-d,v+d])if(isInt(x,LO,HI)&&free(x))return x;return LO};
function rulSet(p,now){if(!Number.isFinite(p))p=RU.v;RU.p=clamp(p,LO-1.2,HI+1.2);RU.dirty=true;const v=clamp(Math.round(RU.p),LO,HI);if(v!==RU.v){RU.v=v;if(!now){sfx.tick((v-LO)/(HI-LO));haptic(5)}rulTxt()}TD.ex.to=clamp((RU.p-53)/35,-1,1)*.9;TD.ey.to=-.55}
function rulTxt(){const v=RU.v,b=S.g?byWho(S.g,v):-1;txt('gN',String(v));const p=$('gB');if(!p)return;p.classList.toggle('off',b>=0);p.disabled=b>=0;txt(p,b>=0?nameOf(b)+' 猜走了 '+v:'就猜 '+v+' 枚');fits()}
function rulDraw(){const c=RU.c,k=RU.k;if(!c||!c.isConnected)return;const w=c.clientWidth,h=c.clientHeight,d=Math.min(3,devicePixelRatio||1);if(!w)return;if(RU.w!==w||RU.h!==h||c.width!==Math.round(w*d)){RU.w=w;RU.h=h;c.width=Math.round(w*d);c.height=Math.round(h*d)}k.setTransform(d,0,0,d,0,0);k.clearRect(0,0,w,h);
 const g=k.createLinearGradient(0,0,w,0);g.addColorStop(0,'#0b0906');g.addColorStop(.5,'#2a2113');g.addColorStop(1,'#0b0906');k.fillStyle=g;k.fillRect(0,18,w,h-18);k.fillStyle='rgba(233,196,106,.55)';k.fillRect(0,18,w,1);k.fillRect(0,h-1,w,1);
 const Rw=w*.60,X=v=>{const a=(v-RU.p)*SPX/Rw;return Math.abs(a)>1.5?null:[w/2+Rw*Math.sin(a),Math.cos(a)]};k.textAlign='center';k.textBaseline='alphabetic';
 for(let v=LO;v<=HI;v++){const q=X(v);if(!q)continue;const[x,a]=q,t10=v%10===0,t5=v%5===0||v===LO||v===HI,H=t10?21:t5?15:9;k.globalAlpha=Math.max(0,a*1.25-.25);k.fillStyle=t10?'#f6dc98':'#b9ab8c';k.fillRect(x-(t10?1.1:.7),19,t10?2.2:1.4,H);if(t10||v===LO||v===HI){k.fillStyle=Math.abs(x-w/2)<14?'#fff3cf':k.fillStyle;k.font='600 '+(t10?17:14)+'px -apple-system,"PingFang SC",sans-serif';k.fillText(v,x,h-9)}}
 if(S.g)S.g.gs.forEach((v,i)=>{if(!v)return;const q=X(v);if(!q)return;const[x,a]=q;k.globalAlpha=Math.max(0,a*1.3-.3);k.fillStyle=hue(i);k.fillRect(x-1.7,14,3.4,30);k.font='600 12px -apple-system,"PingFang SC",sans-serif';const t=[...nameOf(i)].slice(0,4).join(''),m=k.measureText(t).width/2+5;k.beginPath();k.roundRect?k.roundRect(x-m,0,m*2,17,4):k.rect(x-m,0,m*2,17);k.fill();k.fillStyle='#fff';k.fillText(t,x,13)});
 k.globalAlpha=1;k.fillStyle='#fff3cf';k.fillRect(w/2-1.25,18,2.5,28);k.beginPath();k.moveTo(w/2-8,18);k.lineTo(w/2+8,18);k.lineTo(w/2,29);k.fill()}
function rulStep(dt){if(!RU.c)return;if(RU.rep){RU.lt-=dt;if(RU.lt<=0){RU.lt=.075;nudge(RU.rep)}}if(!RU.dr){if(Math.abs(RU.vel)>.05&&RU.p>LO&&RU.p<HI){const v=RU.vel;RU.vel*=Math.exp(-dt*3.6);if(Math.abs(RU.vel)<2.2)RU.vel=0;rulSet(RU.p+v*dt)}else{RU.vel=0;const t=RU.to??RU.v,d=t-RU.p;if(Math.abs(d)>.002)rulSet(Math.abs(d)<.004?t:RU.p+d*(1-Math.exp(-dt*(RU.to!=null?13:18))));else if(RU.to!=null){RU.to=null}}}if(RU.dirty){RU.dirty=false;rulDraw()}}
const nudge=s=>{if(busy||mode!=='guess')return;RU.vel=0;RU.to=clamp((RU.to??RU.v)+s,LO,HI);RU.dirty=true};
function rulBind(c){c.onpointerdown=e=>{if(busy)return;audioOn();e.preventDefault();try{c.setPointerCapture(e.pointerId)}catch(z){}RU.to=null;RU.vel=0;RU.dr={id:e.pointerId,x:e.clientX,p:RU.p,t:e.timeStamp,mv:0,h:[[e.timeStamp,RU.p]]}};
 c.onpointermove=e=>{const d=RU.dr;if(!d||d.id!==e.pointerId)return;const x=e.clientX-d.x;d.mv=Math.max(d.mv,Math.abs(x));rulSet(d.p-x/SPX);d.h.push([e.timeStamp,RU.p]);if(d.h.length>8)d.h.shift()};
 const up=e=>{const d=RU.dr;if(!d||d.id!==e.pointerId)return;RU.dr=null;if(d.mv<7&&e.type==='pointerup'){const b=c.getBoundingClientRect(),Rw=b.width*.60,a=Math.asin(clamp((e.clientX-b.left-b.width/2)/Rw,-1,1))*Rw/SPX;RU.to=clamp(Math.round(RU.p+a),LO,HI);return}const h=d.h.filter(q=>e.timeStamp-q[0]<110),a=h[0],b=h[h.length-1];RU.vel=h.length>1&&b[0]>a[0]?clamp((b[1]-a[1])/(b[0]-a[0])*1000,-70,70):0;if(Math.abs(RU.vel)<4)RU.vel=0;RU.dirty=true};c.onpointerup=up;c.onpointercancel=up}
const hold=(b,s)=>{const off=()=>{RU.rep=0};b.onclick=e=>{if(e.detail===0)nudge(s)};b.onpointerdown=e=>{audioOn();if(e.button)return;nudge(s);RU.rep=s;RU.lt=.38};for(const k of['pointerup','pointercancel','pointerleave'])b.addEventListener(k,off);return b};
const BP=[];let bpI=-1;
const ui={
 hide(){for(const k of['stp','tag','pip'])$(k).className='';$('blt').hidden=true;$('bw').replaceChildren();BP.length=0;bpI=-1;RU.c=null;RU.rep=0;delete B.dataset.x},
 // 看三秒：3、2、1
 pip(k){const e=$('pip');if(k>SEE){e.className='';return}txt('ppN',String(SEE-k));e.className='';void e.offsetWidth;e.className='on'},
 turn(){const g=S.g,p=turn(g),h=$('gW'),q=$('gT');if(!h)return;h.replaceChildren(chip(p),document.createTextNode(g.n===1?'有几枚？':nameOf(p)));txt(q,g.n===1?(S.best>=0?'最准一次，差 '+S.best+' 枚':'凭刚才看到的，猜一个数字'):g.k===0?'第一个猜，有几枚？':g.k===g.n-1?'最后一个猜，有几枚？':'第 '+(g.k+1)+' 个猜，有几枚？');const v=nearFree(50);RU.to=null;RU.vel=0;RU.p=v;RU.v=v;rulTxt();rulSet(v,1);const w=$('panel').querySelector('.who');w.classList.remove('in');void w.offsetWidth;w.classList.add('in');fits()},
 no(){toast('这个数字有人猜了，换一个')},
 nail(p,v){const n=$('gN');n.classList.remove('ok');void n.offsetWidth;n.classList.add('ok');RU.dirty=true;const b=$('gB');if(b){b.disabled=true}},
 // 一排名牌，照猜的数字从小到大；皇冠永远在中间，名牌自己滑过来
 belt(){const g=S.g,w=$('bw');w.replaceChildren();BP.length=0;bpI=-1;for(const p of SP.ln){const b=el('div','bp'),n=el('b',null,me(p)),v=el('strong',null,String(g.gs[p]));b.style.setProperty('--c',hue(p));b.append(n,v);w.append(b);BP.push(b)}const c=$('crn');if(!c.firstChild)c.append(partPic('crw',{rx:.10}));$('blt').hidden=false;$('blt').dataset.n=g.n===1?1:2;ui.count(0,nearAt(g,SP.ln,0),0);fits()},
 slide(i,cold){const w=$('bw'),b=BP[i];if(!b)return;w.style.transition=cold?'none':'';w.style.transform='translateX('+(-(b.offsetLeft+b.offsetWidth/2)).toFixed(1)+'px)'},
 count(c,b,k){const g=S.g,p=SP.ln[b],v=g.gs[p],d=v-c;if(b!==bpI){BP.forEach((q,i)=>q.classList.toggle('on',i===b));ui.slide(b,bpI<0);if(bpI>=0){sfx.crown(b);const e=$('crn');e.classList.remove('hop');void e.offsetWidth;e.classList.add('hop')}bpI=b}BP.forEach((q,i)=>q.classList.toggle('hit',g.gs[SP.ln[i]]===c));txt('bsT',c===0?'等它吐钱……':d>0?'还差 '+d+' 枚':d===0?'刚刚好！':'多出 '+-d+' 枚')},
 done(){const g=S.g,q=BP[bpI];$('blt').classList.add('end');if(q)q.classList.add('fin');txt('bsT','真的没有了，一共 '+g.N+' 枚')},
 win(p,k){const g=S.g,d=dOf(g,p),v=g.gs[p],one=g.n===1;$('blt').hidden=true;stamp(k===2?'yb':k===1?'sy':one?'zz':'zj',k===2?'一枚不差':k===1?'神眼':one?'真准':'最准',one?'猜 '+v+' 枚':nameOf(p),(one?'':'猜 '+v+'，')+(d?'一共 '+g.N+' 枚，'+(Math.abs(d)<=3?'只差 ':'差 ')+Math.abs(d):'刚好 '+g.N+' 枚，一枚都没差！'),'w')},
 // 差最远的那一位：名牌先挂出来，舌头「啪」一下贴上去，卷走
 plate(p){const g=S.g,e=$('tag');txt('tgN',nameOf(p));txt('tgT','猜 '+g.gs[p]+'，一共 '+g.N+' 枚');e.style.cssText='';e.className='on';fits();TG.sx=e.offsetLeft;TG.sy=e.offsetTop},
 splat(){$('tag').classList.add('hit')},
 pull(){const e=$('tag');e.classList.add('go')},
 stick(){if(TG.s<4)return;const e=$('tag'),q=scr2(TG.tip),z=V3.dot(V3.sub(TG.tip,V.eye),V.f),s=clamp(1.75/Math.max(z,.2),.03,1.1);e.style.transform='translate(-50%,-50%) translate('+(q[0]-TG.sx).toFixed(1)+'px,'+(q[1]-TG.sy).toFixed(1)+'px) scale('+s.toFixed(3)+') rotate('+((1-s)*24).toFixed(1)+'deg)'},
 eaten(){$('tag').className=''},
 far(p){const g=S.g;stamp('cy','差最远',nameOf(p),'猜 '+g.gs[p]+'，差了 '+Math.abs(dOf(g,p))+' 枚','l')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(chip(i),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人玩':two(S.n)+'个人，开始';measure()};
  ld.append(...['金币只给看三秒，','金蟾一口吞掉！','大家猜有几枚，','它再一枚一枚吐出来，','最接近的赢。'].map(t=>el('span','nb',t)));
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 look(p){p.append(el('p','lk','看清楚，一共有几枚'))},
 guess(p){const w=el('div','who');const h=el('h2');h.id='gW';const q=el('p');q.id='gT';w.append(h,q);const r=el('div','gr'),n=el('p','gn'),s=el('strong');s.id='gN';n.append(s,el('span',null,'枚'));r.append(hold(el('button','rb','−'),-1),n,hold(el('button','rb','＋'),1));r.firstChild.type=r.lastChild.type='button';r.firstChild.setAttribute('aria-label','少一枚');r.lastChild.setAttribute('aria-label','多一枚');const c=el('canvas','rul');c.setAttribute('role','slider');c.setAttribute('aria-label','猜几枚');c.setAttribute('aria-valuemin',LO);c.setAttribute('aria-valuemax',HI);RU.c=c;RU.k=c.getContext('2d');RU.w=0;rulBind(c);const b=btn('','pri',()=>doGuess(RU.v));b.id='gB';p.append(w,r,c,b);ui.turn()},
 over(p){const g=S.g,d=i=>dOf(g,i),a=i=>Math.abs(d(i));if(g.n===1)p.append(head(d(0)?'差 '+a(0)+' 枚':'一枚不差',"一共 "+g.N+' 枚，你猜 '+g.gs[0]),el('p','bst',(g.nw||S.best<0?'这是最准的一次！':'最准的一次，差 '+S.best+' 枚')+(S.rn>1?'，连续 '+S.rn+' 次差 5 枚以内':'')));else{const l=el('div','lst'),w=g.rk[0],z=g.rk[g.n-1];g.rk.forEach(i=>{const q=el('p',i===w?'wn':i===z?'hi':'');q.append(chip(i),el('b',null,nameOf(i)),el('i',null,i===w?'最准':i===z?'差最远':''),el('span',null,d(i)===0?'刚好':(d(i)>0?'多 ':'少 ')+a(i)),el('strong',null,String(g.gs[i])));l.append(q)});l.onscroll=()=>more(l);p.append(head(nameOf(w)+(a(w)===0?' 一枚不差':a(w)===1?' 神眼':' 最准'),'一共 '+g.N+' 枚，猜 '+g.gs[w]+(a(w)?(a(w)<=3?'，只差 ':'，差 ')+a(w):'，刚刚好')),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚最准最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn(g.n===1?'再来一次':'再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();mood(1,1.05,1);A.hu=0;HD.L=null;HD.s=0}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure()}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),2300)}
// —— 镜头 ——
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
// 盖章在下面的时候，字从哪里开始
const stT=()=>{const h=innerHeight;return Math.min(h*.72,h*.97-IN[2]-(h<641?88:102)-Math.min(140,h*.16)-6)};
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0,lw=low();BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?50:($('ttl').getBoundingClientRect().bottom||60)):(mode==='guess'||mode==='over'?54:8)+IN[0];BX[3]=h-10-IN[2];
 if(mode==='spit'){const q=$('blt').getBoundingClientRect();BX[3]=wide()?h-4-IN[2]:(q.height?q.top:h-150)}else if(mode==='win'){BX[1]=IN[0];BX[3]=stT();if(wide()){BX[0]=w*.36;BX[3]=h*.98}}else if(mode==='far'){if(wide())BX[0]=w*.36}else if(has){if(wide()&&mode==='look')BX[2]=p.left-14;else if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(mode==='look'?0:h<641?14:22)}if(BX[3]-BX[1]<120)BX[1]=Math.max(0,BX[3]-120);
 if(bpI>=0)ui.slide(bpI,1);RU.dirty=true}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const RIM=(r,y)=>Array.from({length:10},(_,i)=>[Math.cos(i*TAU/10)*r,y,PLZ+Math.sin(i*TAU/10)*r]);
function shotOf(){V.nh=0;const W=G.cw,H=G.ch,t=V.t,q=calm.matches?0:1,tall=W<H,w=BX[2]-BX[0],h=BX[3]-BX[1],X=BX[0],Y=BX[1],cx=X+w/2,sw=(a,f,s=0)=>a*q*Math.sin(t*f+s),out=(o,mx,my,mr)=>{let c=fitCam(o);if(o.ey)for(let i=0;i<4;i++){o.el=Math.asin(clamp((o.ey-o.tgt[1])/c[2],-.4,.9));c=fitCam(o)}const hy=(1-Math.tan(c[0])/Math.tan(c[6]/2)-c[8])*H/2;if(my!==undefined&&V.num>=0&&A.cam!=='ex0'&&mode!=='far'&&mode!=='look')my=Math.max(Math.min(my,Y+.42*mr),Math.min(my,hy-.058/Math.tan(c[6]/2)*H/2-.36*mr-3));/* 数字要在远山上面 */if(my===undefined){const top=Y+3,m=Math.min(mr,(hy-top)/1.96);my=Math.max(top+m,hy-m*1.0);mr=m}return c.concat(moonDir(c,mx,my,mr))},toad=(x,y0,y1)=>[[-x,y0,.6],[x,y0,.6],[-x*.7,y1,.2],[x*.7,y1,.2]];
 if(mode==='look'){if(A.cam==='gulp')return out({el:.40+sw(.01,.5),az:sw(.02,.4),tgt:[0,1.0,1.6],fov:.90,pts:[...RIM(1.50,.3),...toad(1.2,.6,2.35)],box:[X+4,Y+h*(tall?.16:.02),X+w-4,Y+h*(tall?.92:1)]},cx,Y+h*.10,Math.min(w*.30,h*.17));
  return out({el:tall?1.02:.92,az:sw(.02,.3),tgt:[0,.6,2.4],fov:.86,pts:low()?[...RIM(1.50,.3),[0,1.25,1.0]]:[...RIM(1.52,.3),[-.8,2.12,.30],[.8,2.12,.30]],box:[X+6,Y+2,X+w-6,Y+h-(tall?10:2)]},cx,-H*.2,W*.3)}
 if(mode==='guess')return out({el:.10+sw(.008,.31),az:sw(.045,.23),tgt:[0,1.4,.2],fov:tall?.66:.60,pts:toad(1.42,.40,2.24),box:[X+4,Y+h*(tall?.34:.22),X+w-4,Y+h-2]},cx+w*.02,Y+h*(tall?.33:.36),tall?Math.min(w*.40,h*.36):h*.40);
 if(mode==='spit'){const k=A.push;if(tall){const r=Math.min(w*.385,H*.172);return out({el:.155+sw(.006,.31),az:sw(.022,.23),tgt:[0,1,1.7],fov:.86,pts:[[-1.46+k*.10,.35,PLZ],[1.46-k*.10,.35,PLZ],[0,.06,PLZ+1.62-k*.5],[0,2.26,.1]],box:[X+2,Y+r*2+4,X+w-2,Y+h-2]},cx,Y+r+4,r)}
  return out({el:.11,ey:1.30+sw(.03,.31),az:sw(.022,.23),tgt:[0,1,1.7],fov:.60,pts:[...RIM(1.52-k*.1,.3),[0,2.3,.1]],box:[X+w*.43,Y+h*.27,X+w-8,Y+h-2]},X+w*.195,undefined,h*.30)}
 if(mode==='win'){if(A.cam==='ex0')return out({el:.05,az:sw(.02,.3),tgt:[0,1.5,.3],fov:.72,pts:toad(1.75,.35,2.75),box:[X+4,Y+h*.18,X+w-4,Y+h-4]},cx,Y+h*.24,Math.min(w*.42,h*.36));
  if(A.cam==='ex')return out({el:.13+sw(.01,.3),az:sw(.06,.27),tgt:[0,2,.6],fov:1.02,pts:[[-2.2,.1,1.6],[2.2,.1,1.6],[0,5.4,0],[0,.1,4.6]],box:[X+2,Y+2,X+w-2,Y+h-2]},cx,Y+h*.27,tall?Math.min(w*.27,h*.20):Math.min(w*.36,h*.26));
  return out({el:.12+sw(.010,.4),az:sw(.05,.27),tgt:[0,1.6,.6],fov:.90,pts:[[-1.75,.1,1.2],[1.75,.1,1.2],[0,4.4,0],[0,.1,4.2]],box:[X+2,Y+2,X+w-2,Y+h-2]},cx,Y+h*.25,tall?Math.min(w*.27,h*.20):Math.min(w*.35,h*.25))}
 if(mode==='far')return out({el:.06+sw(.006,.4),az:.02+sw(.03,.31),tgt:[0,1.4,.3],fov:.74,pts:toad(1.36,.45,2.3),box:tall?[W*.05,H*.20,W*.95,H*.60]:[X+w*.04,H*.10,X+w*.96,H*.80]},cx,tall?H*.22:H*.32,tall?W*.40:H*.36);
 if(mode==='over'){const r=tall?Math.min(w*.25,h*.235):h*.25;V.nh=tall&&r<32?1:0;return out({el:.17,ey:(tall?2.2:1.75)+sw(.04,.3),az:sw(.05,.21),tgt:[0,1.2,.8],fov:.70,pts:[...toad(1.30,.35,2.26),...(tall?[]:RIM(1.5,.3))],box:[X+4,Y+(tall?r*1.93:h*.22),X+w-4,Y+h+(tall?h*.04:-2)]},tall?cx:X+w*.24,tall?Y+r:undefined,tall?r:h*.21)}
 {const r=tall?Math.min(w*.225,h*.205):h*.27;return out({el:.20,ey:(tall?2.42:1.95)+sw(.05,.27),az:sw(.07,.19),tgt:[0,1.1,1.5],fov:tall?.86:.74,pts:[...RIM(tall?1.34:1.62,.3),[0,2.26,.1]],box:[X+2,Y+(tall?r*1.96:h*.24),X+w-2,Y+h+(tall?h*.05:-2)]},tall?cx:X+w*.27,tall?Y+r*.86:undefined,tall?r:h*.23)}}
function camera(dt){const T=mode==='look'&&A.cam==='gulp'?.62:A.cam==='ex'?.40:mode==='far'?.42:mode==='win'?.50:mode==='spit'?.60:.55,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:T,dt);A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);V.bx=mix(V.bx||0,mode==='look'?1.25:0,1-Math.exp(-dt*4));if((mode==='win'||mode==='far')&&!busy)A.wt+=dt;V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;sceneStep(dt);stepG(dt);stepP(dt);camera(dt);if(mode==='guess')rulStep(dt)}
let last=0,fake=false;const CALM=['home','guess','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();pace(raw)}}
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;if(e.target!==cv||busy)return;if(mode==='win'&&A.wt>.4)afterWin();else if(mode==='far'&&A.wt>.3)toList()});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.target===RU.c||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof CSnd!=='undefined'?new CSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;A.lk=NOW+350;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();if(!busy)goHome(true)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||mode!=='guess'||busy||e.target.tagName==='INPUT')return;const s={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,PageDown:-10,PageUp:10}[e.key];if(s){e.preventDefault();audioOn();nudge(s)}else if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();audioOn();doGuess(RU.to??RU.v)}});
addEventListener('blur',()=>{RU.rep=0;RU.dr=null});
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 正在看的时候切出去：回来换一堆新的，不给多看
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){save();RU.rep=0}else if(mode==='look'&&S.g&&S.g.ph==='look'&&!A.lkd){toast('刚才切出去了，换一堆新的');ui.hide();enter()}});
function warm(){fresh();const g=S.g;mode='win';V.num=47;V.mg=.5;V.gd=.5;V.gl=.3;pile(12).forEach(c=>CN.push(mkCoin(c,'rest',0)));CN.forEach(c=>c.on=true);fountain(6,3);FO.forEach(c=>c.l=.1);Object.assign(TG,{on:true,k:.5,s:2,hit:0});V.rad=.01;V.wv=[.5,.5,.2,.01];lamp(0,[0,2,1],[1,1,1],.1);for(let j=0;j<6;j++)emit({k:j,x:0,y:1,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});line([0,1,0],.1,[0,2,0],.1,[1,1,1],.01);measure();camTo(shotOf(),0);stepG(.02);draw();draw();TG.on=false;partPic('crw',{rx:.10});fresh();mode='boot';CM.k=null;S.g=g}
const PIC=[];
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['zj','sy','cy','yb','zz']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message+(e.stack||'').slice(0,300))}
 {const t=$('stp'),r=$('tag'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});pic(t.firstElementChild,'zj','');t.className='on w';r.className='on';const d=el('div','acts');d.append(btn('换人数','',()=>{}));p.append(btn('再来一局','pri',()=>{}),d);await fr();await fr();t.className=r.className='';p.replaceChildren()}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
