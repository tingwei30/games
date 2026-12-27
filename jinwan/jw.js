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
// ===== 画面 1：底子（从「十秒」搬来）：光、影子、金子的反光、粒子、最后合成 =====
// 坐标：x 向右，y 向上，z 朝镜头；地面 y=0。碗口在 y=BY，内半径 1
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
// 四周的灯：开机时算一次，存成一张图。半夜的观星台：两边铜鹤的灯（存在 A，会一闪一闪）、正面一大片暖光、头顶一点冷冷的星光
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
// —— 小东西：0 光点 1 金箔 2 烟 3 火花（顺着飞的方向拉长） 4 火团 5 光圈 6 熔金的水珠 ——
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
 else if(t<5.5){float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}
 else{float z=sqrt(max(1.-d,0.)),a=smoothstep(1.,.86,d)*c.a;vec3 n=vec3(u,z);float s=pow(max(dot(n,normalize(vec3(-.45,.62,.65))),0.),26.);o=vec4((c.rgb*(.18+.95*z*z)+vec3(1.,.62,.20)*s*1.5)*a,a);}}`;
// —— 最后合成 ——
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uWv,uCr;uniform sampler2D uCk;uniform vec2 uRc,uKp[6];uniform float uFd,uKn;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.62*smoothstep(1.7,8.5,m));return mix(aces(c),h,.72);}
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
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PRD=[2,4,6,1,5,0,3];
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
// ===== 画面 2：每样东西长什么样子：碗、龙、熔金、倒下来的金水、黑石桌、洒出来盖满屏幕的金水、铸出来的名字 =====
const cv2=(w,h,bg='#000')=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d',{willReadFrequently:true});if(bg){k.fillStyle=bg;k.fillRect(0,0,w,h)}k.fillStyle=k.strokeStyle='#fff';k.lineCap='round';k.lineJoin='round';return[c,k]};
const KEEP=GLD.slice(GLD.indexOf('// 太亮的地方'),GLD.indexOf('float hA('));
const BY=1.30,BI={wan:0,zuo:1,sha:2,prl:3};   // BY 碗口多高（地面是 0）
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec4 l=vec4(aP,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`vec3 n=octd(aN);float q=floor(aC.y*255.+.5),m=floor(q/32.);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=int(aC.z*255.+.5);vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 熔金的颜色：T 0 暗红 → .4 橘红 → .7 金橘 → 1 亮金。只有刚倒出来、刚裂开的地方才到 1 以上
const HOT=`vec3 heat(float t){t=max(t,0.);vec3 c=mix(vec3(.050,.0026,.0002),vec3(.62,.066,.0038),smoothstep(.04,.38,t));c=mix(c,vec3(1.50,.330,.0200),smoothstep(.32,.66,t));c=mix(c,vec3(2.55,.98,.110),smoothstep(.62,.98,t));return mix(c,vec3(4.0,2.35,.62),smoothstep(.98,1.5,t));}
`;
// 材质：0 老青铜 1 鎏金 2 黑漆 4 白玉（牙、珠子） 5 宝石 6 龙眼。uGl 熔金照到碗里面：[多高, 多亮, 碗口亮到哪里 0–1, 碗口多亮]
const FBE=HEAD+ENV+SHD+GLD+TW+HOT+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uFg,uGl;uniform float uEy,uDg;
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
float gR=0.;vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.15+cc*1.2+.42*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.055,.024,.0095),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,gR+mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
// 老铜：底是黑褐色的氧化层，凸的地方磨得发金，凹的地方黑垢加一点铜绿
vec3 brz(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx){vec3 P=vL*1.35+vG.z*.37;float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5,f2=trs(P*.7,w3);
  float rub=clamp(.95*cx+.80*smoothstep(.47,.62,a)*.45+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10,0.,1.);rub=smoothstep(.10,.72,rub);float gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.),pt=smoothstep(.46,.80,gr*(.45+1.1*tw(P*1.1+.6,w3)));
  vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),rub);F0=mix(F0,vec3(.030,.017,.010),smoothstep(.25,.85,gr)*.9);vec3 n=toW(normalize(B+f1*.050+f2*.055));gK=vec3(.020,.0085,.0035);gE=vec3(.95,.72,.42);
  vec3 q=gold(n,V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);if(pt>.01){Sf s;s.alb=vec3(.050,.115,.082);s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=.66;s.ao=A;q=mix(q,lit(s,vW,vS,1.6),pt*.55);}return q;}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),gw=vG.x;int m=int(vM+.5);float rr=length(vL.xz),ins=vB==0&&vL.y<.02&&rr<sqrt(max(1.-pow(min(abs(min(vL.y,0.))/.74,1.),2.25),0.))+.026?1.:0.;
 if(m==0)c=brz(B,V,w3,A,cc,cx);
 else if(m==1){c=gld(B,V,w3,vL*(vB==0?1.15:1.4)+vG.z*.3,A,cc,cx);}
 else if(m==2){float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0066,.0050,.0043)*(.7+.6*b);s.F0=vec3(.055);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.04));s.ro=.17+.12*b;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){float a=tw(vL*2.1,w3),b=tw(vL*7.,w3);Sf s;s.alb=mix(vec3(.62,.50,.33),vec3(.80,.72,.58),clamp(.5+1.6*(a-.5)+.6*(b-.5),0.,1.))*(1.-.65*cc)*(.45+.55*A);s.F0=vec3(.05);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.,w3)*.03));s.ro=.18;s.ao=A;c=lit(s,vW,vS,1.7)+s.alb*vec3(.10,.075,.045)*A;
  if(vB==3){vec3 g=mix(vec3(1.,.60,.22),vec3(1.,.10,.030),uDg);c=mix(c,c*g,.6*uDg)+g*gw*(.35+1.3*nv*nv)+mix(vec3(1.,.72,.36),vec3(1.,.20,.08),uDg)*gw*.5*fr;}}
 else if(m==5){vec3 C=vec3(.018,.36,.150),n=toW(normalize(B+(tri(vL*1.3,w3)-.5)*.07)),R=reflect(-V,n),T=normalize(-V*.75-n*.66);float fc=mix(tw(vL*5.7+n*.30,w3),tw(vL*2.3+n*.22,w3),.45);
  c=C*(env(T,.10)*1.5+dif(vW,n)*1.1+uKeyC*max(dot(n,uKey),0.)*.16+vec3(.055)*uAmb)*(.35+.9*fc)*(.4+.6*A);c+=env(R,.012)*(.055+.95*fr)*A+lan(vW,R,.06)*.30+C*.10;}
 else if(m==6){float b=tw(vL*5.,w3);vec3 g=mix(vec3(1.,.48,.10),vec3(1.,.10,.02),uDg);c=g*(.12+2.6*uEy)*(.35+.9*pow(nv,1.5))*(.7+.5*b)+env(reflect(-V,N),.02)*(.05+.9*fr);}
 else c=vec3(1.,.5,.16)*gw;
 // 熔金的光：从下面照上来。碗里面的壁、碗唇、龙的下巴
 if(vB==0){float h=vL.y-uGl.x;if(ins>.5){float k=exp(-max(h,0.)*5.5)*uGl.y;vec3 g=heat(.60)*k;c+=g*(m==1?vec3(1.,.70,.30)*.62:vec3(.30))*(.55+.45*A);c*=mix(1.,.55,smoothstep(.05,-.10,h));}
  else{vec3 L=vec3(0.,uGl.x,0.)-vL;float D=length(L);L/=D;float k=max(dot(B,L)*.75+.25,0.)*step(1.,rr+max(vL.y,0.)*3.)*uGl.y/(1.+D*D*1.4);if(vL.y>-.02)c+=heat(.56)*k*(m==1?vec3(1.,.66,.28)*.60:vec3(.16))*(.35+.65*A);}
  // 端稳了多久：碗口一圈金光往前跑
  if(uGl.w>.002&&m==1&&rr>1.012&&rr<1.094&&vL.y>-.010&&vL.y<.0385&&B.y>.2){float a=fract(atan(vL.x,vL.z)/6.2831853+1.),on=smoothstep(uGl.z+.004,uGl.z-.004,a),hd=exp(-abs(uGl.z-a)*46.);float w=smoothstep(1.018,1.032,rr)*smoothstep(1.088,1.074,rr);c=c*(1.-.45*on*w*uGl.w)+(vec3(1.30,.80,.22)*on*.95+vec3(2.6,1.7,.62)*hd)*w*uGl.w;}}
 {float k=pow(1.-nv,3.4)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(uFc*vec3(1.,.62,.24)*.42+vec3(.10,.14,.22)*uAmb)*k*(.20+.50*A)*(m==5?.25:.75);}
 c*=mix(1.,.06,vG.w);{float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);c=mix(c,vec3(.0060,.0050,.0046),f);}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 熔金的表面：一张圆网，照「多满、往哪边歪、涟漪」现场算高低；漫过碗口的时候边上鼓起来、压在碗唇上 ——
// uLq：[中间多高, 往右歪, 往前歪, 多晃]；uRp：涟漪 [x, z, 多久, 多大]；RT 碗唇顶、TEN 再鼓多高就破
const LQF=`uniform vec4 uLq,uRp[8];uniform float uT;const float RT=.037,TEN=.034;
float wallR(float y){float k=min(abs(min(y,0.))/.74,1.);return sqrt(max(1.-pow(k,2.25),.0004));}
float wav(vec2 p){float h=0.;for(int i=0;i<8;i++){vec4 r=uRp[i];if(r.w<=0.)continue;float d=length(p-r.xy),x=d-r.z*1.15;h+=r.w*exp(-r.z*2.1)*exp(-x*x*20.)*cos(x*24.);}
 return h+uLq.w*(.0065*sin(dot(p,vec2(5.1,3.3))+uT*6.1)+.0055*sin(dot(p,vec2(-4.2,6.4))-uT*7.3)+.0040*sin(dot(p,vec2(9.3,-2.7))+uT*9.7));}
float pl(vec2 p){return uLq.x+dot(p,uLq.yz)+wav(p);}
float bR(vec2 d){float r=.98;for(int i=0;i<4;i++)r=wallR(uLq.x+dot(d*r,uLq.yz))+.006;float h=uLq.x+dot(d,uLq.yz);return r+.048*smoothstep(-.006,RT,h)+.046*smoothstep(RT,RT+TEN,h);}
float lipY(float r){float q=r-1.05;return -.012+sqrt(max(.0024-q*q,0.));}
vec3 pos(float k,float a){vec2 d=vec2(sin(a),cos(a));float rb=bR(d),r=k*rb;vec2 p=d*r;float h=pl(p),hb=pl(d*rb),ov=smoothstep(-.006,.022,uLq.x+dot(d,uLq.yz)),w=mix(.055,.095,ov),dl=mix(.016,max(hb-lipY(rb)+.004,.012),ov),t=1.-clamp((rb-r)/w,0.,1.);return vec3(p.x,h-dl*(1.-sqrt(max(1.-t*t,0.))),p.y);}
`;
const VLQ=HEAD+LQF+`in vec2 aP;uniform mat4 uVP,uSM;uniform float uBh;out vec3 vW,vN,vS;out vec3 vQ;void main(){float k=aP.x,a=aP.y*6.2831853,q=max(k,.03);vec3 p=pos(k,a),u=pos(min(q+.006,1.),a)-pos(q-.006,a),v=pos(q,a+.025)-pos(q,a-.025),n=normalize(cross(u,v));if(n.y<0.)n=-n;vN=n;vec2 d=vec2(sin(a),cos(a));vQ=vec3(p.xz,bR(d)*(1.-k));vW=p+vec3(0.,uBh,0.);vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FLQ=HEAD+ENV+SHD+HOT+KEEP+`in vec3 vW,vN,vS,vQ;out vec4 o;uniform vec4 uMr,uHt;uniform vec2 uFo;   // uHt：[多热, 皮多厚, 边上多亮, 0]；uFo 流到哪里
void main(){if(uMr.x>.5)discard;vec3 V=normalize(uCam-vW);vec2 p=vQ.xy;float r2=dot(p,p),an=.9*sin(uT*.11)+1.1*(1.-r2)*sin(uT*.073+1.);vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*p+uFo;
 vec2 w1=texture(uNz,q*.27+vec2(uT*.0090,-uT*.0065)).xy-.5,w2=texture(uNz,q*.71+w1*.6+vec2(-uT*.015,uT*.011)).yz-.5,s=q+w1*1.05+w2*.42;
 float n1=texture(uNz,s*.27).w,n2=texture(uNz,s*.66+.3).x,n3=texture(uNz,s*1.75+.7).y,rg=1.-abs(2.*texture(uNz,s*.40+.11).z-1.),r3=1.-abs(2.*texture(uNz,s*.92+.51).x-1.);
 float sk=smoothstep(.485,.60,n1*.62+n2*.34+.04*n3+uHt.y),cr=pow(smoothstep(.80,1.,rg),2.2)+.45*pow(smoothstep(.87,1.,r3),2.);
 float T=uHt.x+.30*(n2-.5)+.10*(n3-.5)-.20*sk+.34*cr*(1.-.30*sk)-.16*smoothstep(.085,.0,vQ.z)*(1.-uHt.z)+uHt.z*.36*smoothstep(.18,.02,vQ.z);
 vec2 g=(texture(uNz,s*.50).xy-.5)*.230*(1.-.25*sk)+(texture(uNz,s*1.4+.2).yz-.5)*mix(.050,.125,sk);vec3 N=normalize(normalize(vN)+vec3(g.x,0.,g.y));float nv=max(dot(N,V),.04),fr=pow(1.-nv,5.),ro=mix(.07,.30,sk);
 vec3 R=reflect(-V,N),F0=mix(vec3(1.,.60,.20),vec3(.34,.140,.040),sk),H=normalize(V+uKey);float sh=shadow(vS,.004,2.2);
 vec3 c=heat(T)*(.70+.30*nv)+F0*(max(env(R,ro*.6)-.12,0.)*(.30+.8*fr)+lan(vW,R,ro)*1.1)+uKeyC*sh*F0*ggx(max(dot(N,H),0.),ro+.07)*max(dot(N,uKey),0.)*.20;
 o=vec4(keep(c)*uDim,1.);}`;
// —— 一条一条流下来的金水。uSa [起点 xyz, 粗]、uSb [速度 xyz, 细]、uSc [从几秒, 到几秒, 多热, 花纹错开]；头是圆的 ——
const VSM_=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uSa[12],uSb[12],uSc[12];uniform float uT,uBh;out vec3 vP,vA,vW;out vec4 vK;void main(){vec4 a=uSa[gl_InstanceID],b=uSb[gl_InstanceID],c=uSc[gl_InstanceID];float t=mix(c.x,c.y,aP.y);vec3 p=a.xyz+b.xyz*t-vec3(0.,3.6*t*t,0.),d=normalize(b.xyz-vec3(0.,7.2*t,0.)),e=normalize(uCam-p-vec3(0.,uBh,0.)),s=normalize(cross(d,e)+1e-5);
 float x=aP.x*2.-1.,k=(aP.y-.88)/.12,z=mix(a.w,b.w,smoothstep(0.,1.,t*1.9))*(1.+(c.z<.73?.25:1.)*(.10*sin(t*19.-uT*21.+c.w*7.)+.07*sin(t*41.-uT*33.+c.w)))*(k>0.?sqrt(max(1.-k*k,0.)):1.)*(k>0.?1.12:1.)*smoothstep(-.04,.10,aP.y+.02);
 vA=s;vW=p+vec3(0.,uBh,0.)+s*x*z;vP=vec3(x,t,z);vK=c;gl_Position=uVP*vec4(vW,1.);}`;
const FSM_=HEAD+ENV+HOT+KEEP+`in vec3 vP,vA,vW;in vec4 vK;out vec4 o;uniform vec4 uMr;void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;float x=vP.x;float fl=vK.z<.73?.40:1.;x*=fl;vec3 V=normalize(uCam-vW),N=normalize(vA*x+V*sqrt(max(1.-x*x,0.)));vec2 q=fl<.9?vec2(x*.16+vK.w*.075,vP.y*.95-uT*1.1):vec2(x*.10+vK.w*.37,vP.y*1.35-uT*1.5);float n=texture(uNz,q).w,m=texture(uNz,q*vec2(2.3,1.9)+.3).x;N=normalize(N+vA*(m-.5)*.5+vec3(0.,(n-.5)*.4,0.));
 vec3 R=reflect(-V,N);float nv=max(dot(N,V),.04);vec3 c=heat(vK.z+.40*(n-.5)+.26*(m-.5)-.20*x*x)*(.70+.30*nv)+vec3(1.,.68,.28)*(max(env(R,.10)-.06,0.)*.7+lan(vW,R,.12)*.6);o=vec4(keep(c)*uDim,1.);}`;
// —— 背景：黑黑的大堂，远处几盏糊掉的灯 ——
const FSK=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uF,uR,uU,uFc;uniform vec4 uPj;uniform float uT,uFl,uK;
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl>.5)d.y=-d.y;float el=d.y,az=atan(d.x,-d.z);vec3 c=mix(vec3(.0080,.0062,.0052),vec3(.0022,.0020,.0024),smoothstep(-.05,.7,el));
 for(int i=0;i<9;i++){float f=float(i),h=fract(sin(f*12.9898)*43758.5453),a=(f-4.)*.31+(h-.5)*.12,e=.10+.20*fract(h*7.3),s=.030+.022*fract(h*13.7);float r=length(vec2((az-a)*cos(e),el-e))/s;c+=uFc*vec3(1.,.50,.16)*(.20+.26*h)*smoothstep(1.,.82,r)*(.72+.28*smoothstep(.55,.95,r))*(.85+.15*sin(uT*(1.3+h*2.)+h*40.));c+=uFc*vec3(1.,.45,.14)*.020*exp(-r*.9);}
 o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform float uK;void main(){o=vec4(textureLod(uS,u,0.).rgb*uK,0.);}`;
// —— 桌面：磨亮的黑石，嵌着金线的云雷纹圆圈，照得出倒影。uPo：洒在桌上的金水 [x, z, 多大, 多热] ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW,vS;uniform mat4 uSM;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),0.,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+SHD+HOT+KEEP+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uFg,uPo;uniform vec2 uRs;uniform float uGw;
float ln(float d,float w){float e=max(fwidth(d),.0015);return smoothstep(w+e,w-e*.2,abs(d))*min(1.,w/e+.35);}
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;float n1=texture(uNz,p*.21).w,n2=texture(uNz,p*.73).x,n3=texture(uNz,p*2.3).y,pd=.72+.28*smoothstep(.40,.56,texture(uNz,p*.13+.31).w*.7+n1*.3),fd=1./(1.+D*D*.02),r=length(p),an=atan(p.x,p.y),gi=0.;
 gi=max(gi,ln(r-1.36,.010));gi=max(gi,ln(r-1.43,.0035));gi=max(gi,ln(r-2.06,.0035));gi=max(gi,ln(r-2.13,.012));
 {float k=30./6.2832,a=fract(an*k)-.5,y=(r-1.745)/.30;vec2 q=vec2(a*2.05,y*1.0);float e=0.;vec2 c1=q-vec2(-.42,.10);float R=length(c1),th=atan(c1.y,c1.x),sp=abs(fract(R*4.6-th/6.2832)-.5)*.217;e=max(e,smoothstep(.012+fwidth(R),.012,sp-.030)*step(R,.44)*step(.02,R));vec2 c2=q-vec2(.50,-.34);R=length(c2);th=atan(c2.y,-c2.x);sp=abs(fract(R*5.6-th/6.2832)-.5)*.178;e=max(e,smoothstep(.012+fwidth(R),.012,sp-.024)*step(R,.34)*step(.02,R));gi=max(gi,e*step(1.47,r)*step(r,2.02));}
 vec2 g=(texture(uNz,p*.9).xy-.5)*.20*(1.-pd)*fd+(texture(uNz,p*.6).xy-.5)*.016;vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),fr=pow(1.-nv,5.),ro=mix(.42,.05,pd);vec2 s0=gl_FragCoord.xy/uRs+vec2(N.x,-abs(N.z)*.25+N.z*.55)*vec2(.16,.42)*min(1.,2.2/D+.05);
 vec3 rf=vec3(0.);float W=0.,sp=mix(.060,.010,pd)*min(1.,D*.22+.25);for(int i=0;i<9;i++){float z=float(i)/8.-.5,k=1.-abs(z)*1.2;rf+=textureLod(uRf,clamp(s0+vec2(N.x*.05*z,z*sp*2.),vec2(.003),vec2(.997)),mix(2.4,.6,pd)).rgb*k;W+=k;}rf/=W;
 vec3 al=mix(vec3(.012,.0112,.0112),vec3(.036,.032,.031),clamp(.5+1.3*(n1-.5)+1.1*(n2-.5)+.7*(n3-.5),0.,1.))*mix(1.,.45,pd);float nl=max(dot(N,uKey),0.),sh=shadow(vS,.003,1.8);
 vec3 c=al*(vec3(.056,.046,.048)*uAmb*1.2+dif(vW,N)*1.25+uKeyC*nl*sh*.32);c+=rf*(.085+.90*fr+.26*pd)*mix(.70,1.,pd);c+=lan(vW,reflect(-V,N),ro)*(.05+.95*fr)*.6;
 {vec3 R=reflect(-V,N),gc=vec3(1.,.62,.20)*(env(R,.30)*.55+dif(vW,N)*1.0+uKeyC*nl*sh*.12+rf*.55+vec3(.020)*uAmb);c=mix(c,gc,gi*.88);}
 c+=vec3(1.,.40,.10)*uGw*.030*exp(-r*.55)*(1.-.6*gi);
 // 洒在桌上：往外漫开的金水，边上烧焦、冒火
 if(uPo.z>.001){vec2 e=p-uPo.xy;float d=length(e),a=atan(e.y,e.x),f=uPo.z*(.72+.55*texture(uNz,vec2(a*.35,.21+uPo.z*.03)).w+.22*texture(uNz,e*.7+.4).x)-d,in1=smoothstep(0.,.035,f);vec2 q=e*.62-normalize(e+1e-4)*uT*.05;float m=texture(uNz,q+(texture(uNz,q*.6).xy-.5)*.7).w,k=1.-abs(2.*texture(uNz,q*1.4+.2).x-1.);
  float ed=1.-exp(-max(f,0.)*7.);vec3 n=normalize(vec3(normalize(e+1e-4)*(1.-ed)*1.5,1.6)).xzy,R=reflect(-V,normalize(n+vec3(m-.5,0.,k-.5)*.3));vec3 L=heat(uPo.w+.30*(m-.5)+.20*pow(k,6.)-.26*(1.-ed))+vec3(1.,.66,.26)*env(R,.16)*.7;
  c*=1.-.9*smoothstep(.20,.0,-f)*(1.-in1);c+=vec3(1.,.34,.05)*exp(-max(-f,0.)*5.)*(1.-in1)*.35*uPo.w;c=mix(c,L,in1);}
 float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,vec3(.0060,.0050,.0046),fg);o=vec4(keep(c)*uDim,1.);}`;
// —— 洒出来，盖满整个屏幕：很厚的金水从洒的那一边漫过来，前面一根一根流得快；盖满以后变冷、结皮、裂开，最后是一块纯金牌子，名字是凸出来的 ——
// uFd：[漫到哪里 0–1, 多冷 0–1, 名字浮出来多少 0–1, 一道光扫到哪里]；uDr：从哪一边来（屏幕上的方向）；uBx：名字放在屏幕哪里（左下 x y、宽 高）；uTl：手机歪一歪，牌子上的反光跟着走
const FFL=HEAD+ENV+HOT+KEEP+`in vec2 u;out vec4 o;uniform sampler2D uNm;uniform vec4 uFd,uBx;uniform vec2 uDr,uTl;uniform float uAs;
float A1(float x){return texture(uNz,vec2(x*.37+.1,.13)).w*.46+texture(uNz,vec2(x*.93,.57)).x*.34+texture(uNz,vec2(x*2.2,.83)).y*.20;}
vec4 nmT(vec2 p){vec2 q=(p-uBx.xy)/uBx.zw;return q.x<0.||q.y<0.||q.x>1.||q.y>1.?vec4(.502,.502,0.,0.):texture(uNm,vec2(q.x,1.-q.y));}
void main(){vec2 p=(u-.5)*vec2(uAs,1.),f=-normalize(uDr+1e-4),sd=vec2(-f.y,f.x);float L=.5*(abs(f.x)*uAs+abs(f.y)),s=dot(p,f)+L,x=dot(p,sd),a=A1(x),pr=uFd.x*(2.*L+1.15),fr=pr-(1.-a)*.95-s,cool=uFd.y;if(fr<0.)discard;
 float ed=1.-exp(-fr*13.);vec2 e=vec2(.004,0.);float da=(A1(x+.006)-A1(x-.006))/.012*.95;vec2 gE=(sd*da-f)*exp(-fr*13.)*1.5;   // 边上圆圆鼓起来
 float t=uT*(1.-.92*cool);vec2 fl=p*.92-f*t*.13*(1.-cool),w=texture(uNz,fl*.55).xy-.5,q=fl+w*.55;float n1=texture(uNz,q*.42).w,n2=texture(uNz,q*.98+.3).x,n3=texture(uNz,q*2.7+.6).y,k=1.-abs(2.*texture(uNz,q*.62+.17).z-1.),k2=1.-abs(2.*texture(uNz,p*2.1+w*.3+.4).x-1.);
 vec2 gN=(texture(uNz,q*.62).xy-.5)*1.9+(texture(uNz,q*1.7+.1).yz-.5)*.75;
 float cr=pow(smoothstep(.80,1.,k),2.)+.6*pow(smoothstep(.86,1.,k2),2.),sk=smoothstep(.46,.62,n1*.62+n2*.38-.10+.34*cool);
 float T=mix(.50,.12,smoothstep(0.,.85,cool))+.55*(n1-.5)*(1.-cool)+.24*(n2-.5)-.20*sk*(1.-cool)+cr*mix(.17,.50,smoothstep(0.,.35,cool))*(1.-smoothstep(.55,1.,cool))-.35*(1.-ed)*(1.-cool);
 vec4 nm=nmT(u);float up=uFd.z,tx=smoothstep(.34,.56,nm.b)*up;vec2 gT=(nm.rg-.502)*vec2(-1.,1.)*3.4*up;
 vec3 N=normalize(vec3(gE*(1.-cool)+gN*mix(.62,.34,cool)*(1.-.80*tx)+gT,1.)),V=vec3(0.,0.,1.),R=reflect(-V,N);R=normalize(R+vec3(uTl*1.1,0.)+vec3(p*.55,0.));
 float so=smoothstep(.45,1.,cool);vec3 F1=mix(vec3(1.,.66,.26),mix(vec3(.42,.215,.058)*(.55+.80*n2),mix(vec3(1.,.50,.105),vec3(1.,.78,.36),clamp((u.y-uBx.y)/uBx.w,0.,1.)),tx),so);float ro=mix(.14,mix(.36+.25*(n3-.5),.15,tx),so);
 vec3 c=heat(T)*(1.-so*.96)+F1*env(R,ro*.7)*mix(.80,mix(1.05,2.6,tx),so)+F1*pow(max(dot(N,normalize(vec3(-.40+uTl.x*.6,.62+uTl.y*.6,.68))),0.),mix(40.,22.,so))*mix(1.1,1.5,so);
 c+=mix(vec3(.62,.255,.040),vec3(1.10,.72,.26),clamp((u.y-uBx.y)/uBx.w*1.1-.05+(n2-.5)*.5,0.,1.))*so*tx*(.34+.30*N.y);c*=1.-.86*smoothstep(.02,.34,nm.a)*(1.-tx)*so*up;c+=vec3(1.,.17,.012)*cr*so*(1.-tx)*(.10+.07*sin(uT*1.7+p.x*5.));                       // 字旁边凹下去
 {float d=dot(p,normalize(vec2(.86,-.5)))-uFd.w;c+=vec3(1.,.80,.42)*exp(-d*d*90.)*so*(.05+1.15*tx);}   // 一道光扫过去
 o=vec4(keep(c)*uDim,1.);}`;
// ===== 画面 3：摆在哪里、熔金怎么晃、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,4,4],tgt:[0,1,0],fov:.6,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.075,rad:0,rc:[.5,.4],ca:0,vig:.42,sat:1.05,wv:[0,0,0,0],vp:null,fg:.045,
 gl:1,gp:0,gw:0,ey:.35,dg:0,pg:.35,pz:1.15,po:[0,0,0,.8],fd:[0,0,0,-2],dr:[0,-1],bx:[.08,.50,.84,.24],tl:[0,0]};   // gl 熔金照出来多亮；gp gw 碗口那一圈；ey 龙眼；dg 危险；pg 火珠；po 桌上的金水；fd dr bx tl 盖满屏幕的金水
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
// 熔金：lv 中间多高（碗口 0，碗唇顶 RT）；sx sz 往右、往前歪（斜率）；ag 多晃；fx fz 流到哪里；ht 多热；sk 皮；ed 边上多亮
const RT=.037,TEN=.034,LI={lv:-.55,sx:0,sz:0,ag:0,fx:0,fz:0,ht:.50,sk:0,ed:0};
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>8)RPL.shift()}
// 金水：a 起点、v 速度、r0 r1 粗细、t0 t1 从几秒流到几秒、h 多热。每一格自己放，画完就清掉
const STS=[],SBA=new Float32Array(48),SBB=new Float32Array(48),SBC=new Float32Array(48);
function pour(a,v,r0,r1,t0,t1,h=.95,sd=0){if(STS.length<12&&t1>t0+.004)STS.push([a,v,r0,r1,t0,t1,h,sd])}
const fallT=(y0,vy,y1)=>{const q=vy*vy+14.4*(y0-y1);return q<0?0:(vy+Math.sqrt(q))/7.2};                // 从 y0 掉到 y1 要几秒（跟着色器里的 3.6t² 一样）
const SHA={on:false,p:[0,0,0],a:0,y:0,h:0};                                   // 勺子：嘴尖在哪里、歪几度、转到哪边
let MK={prl:[0,.52,-1.16],eye:[.8,.3,-.7,.6,.3,-.7]};
const FLK=[[0,3.1,7.3],[1.7,3.5,7.9],[3.4,3.9,8.5],[5.1,4.2,9.1]],flick=(i,t)=>{const f=FLK[i&3];return .90+.05*Math.sin(t*f[1]*.6+f[0])+.04*Math.sin(t*f[2]*.5+f[0]*2.)};
function stepG(dt){for(const r of RPL)r.t+=dt;if(!calm.matches&&Math.random()<dt*7){const a=R1(0,TAU),r=R1(.1,.9);emit({k:0,x:Math.sin(a)*r,y:BY+LI.lv+.05,z:Math.cos(a)*r,vx:R1(-.05,.05),vy:R1(.22,.55),vz:R1(-.05,.05),dr:.25,s:R1(.004,.010),c:[2.4,1.0,.22],a:.8,L:R1(1.2,2.6),fi:.2,fo:.9,fl:-9})}}
const KEY0=V3.nz([-.42,.74,.62]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,40),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

const NIN=8,IA=new Float32Array(NIN*16);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}

async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./jinwan-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.plq=P(VLQ,FLQ);G.pst=P(VSM_,FSM_);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pwt=P(VWT,FWT);G.pfl=P(VQ,FFL);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),sb=buf(new Float32Array(Array.from({length:34},(_,j)=>[0,j/33,1,j/33]).flat())),qv=(n,cap,b0=qb)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b0);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);let b=null;if(n){b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);[G.sv]=qv(0,0,sb);
 // 熔金的圆网：越靠边越密
 {const K=34,N=112,P=new Float32Array((K+1)*(N+1)*2),I=new Uint16Array(K*N*6);let i=0;for(let a=0;a<=K;a++)for(let b=0;b<=N;b++){P[i++]=1-Math.pow(1-a/K,1.9);P[i++]=b/N}i=0;for(let a=0;a<K;a++)for(let b=0;b<N;b++){const q=a*(N+1)+b,w=q+N+1;I[i++]=q;I[i++]=w;I[i++]=w+1;I[i++]=q;I[i++]=w+1;I[i++]=q+1}G.lqv=gl.createVertexArray();const vb=buf(P);gl.bindVertexArray(G.lqv);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);G.lqn=I.length}
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// 铸在金牌上的字：一大行名字、一小行，画成黑白图再变成浮雕
function plate(a,b){const W=1024,H=640,[c,k]=cv2(W,H);k.textAlign='center';k.textBaseline='alphabetic';const F='"Songti SC",STSong,"Noto Serif SC","Source Han Serif SC","SimSun",serif',sz=(s,z,w)=>{do{k.font='900 '+z+'px '+F;z-=4}while(k.measureText(s).width>w&&z>40);return z+4},put=(s,y,z)=>{k.font='900 '+z+'px '+F;k.lineWidth=z*.020;k.strokeText(s,W/2,y+z*.36);k.fillText(s,W/2,y+z*.36)},v=sz(a,400,W*.96),u=sz(b,Math.min(180,v*.8),W*.8),t=(H-v-u-24)/2;put(a,t+v/2,v);put(b,t+v+24+u/2,u);if(G.nm)gl.deleteTexture(G.nm);G.nm=relief(c,W,H,4.6,gl.CLAMP_TO_EDGE,G.prl)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SHK=[0,0],ST={dc:0,tri:0},RB=new Float32Array(32);
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SHK[i]+=(V.sh[i]*1.05-SHK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[1.95*ky,1.62*ky,1.22*ky],pr=M4.persp(V.fov,W/Hh,.06,90);pr[8]=-V.sx-SHK[0];pr[9]=-V.sy-SHK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,I0=M4.T(0,BY,0),X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SHK[0],V.sy+SHK[1]],ez=V.eye[2],full=V.fd[0]>=.999;skyT(W,Hh);
 const fi=1.05*clamp(V.bk,0,2)*(.96+.04*flick(3,t)),FC=[1*fi*.70,.62*fi*.70,.30*fi*.70];ST.dc=ST.tri=0;
 const SM=fitSM(boxQ(-1.30,1.30,0,2.35,-1.55,1.12),[0,1.1,0],.05),PW=[MK.prl[0],BY+MK.prl[1],MK.prl[2]];
 // 灯：0 熔金、1 火珠，2 3 有需要才开
 lamp(0,[0,BY+LI.lv+.16,0],[1,.44,.115],V.gl*(.96+.04*flick(1,t))*1.7,-.4);lamp(1,PW,V3.mix([1,.62,.26],[1,.12,.04],V.dg),V.pg*.62,.15);
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{if(l.i<=.005)return;LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});
 let ni=0;const IS={},put=(n,m,g)=>{const o=ni*16;IS[n]=ni++;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA.set(g,o+12)};
 put('wan',I0,[0,0,0,0]);put('zuo',I0,[0,0,.6,0]);put('prl',M4.chain(M4.T(PW[0],PW[1]+.016*S(t*1.7),PW[2]),M4.Y(S(t*.9)*.25),M4.S(V.pz)),[V.pg,0,0,0]);if(SHA.on)put('sha',M4.chain(M4.T(...SHA.p),M4.Y(SHA.y),M4.Z(SHA.a)),[0,0,.4,0]);
 gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16);
 RB.fill(0);RPL.forEach((r,i)=>RB.set([r.x,r.z,r.t,r.a],i*4));const ns=STS.length;STS.forEach(([a,v,r0,r1,t0,t1,h,sd],i)=>{SBA.set([...a,r0],i*4);SBB.set([...v,r1],i*4);SBC.set([t0,t1,h,sd],i*4)});STS.length=0;
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.rg||0),Math.sin(V.rg||0));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uEy&&gl.uniform1f(u.uEy,V.ey);u.uDg&&gl.uniform1f(u.uDg,V.dg);u.uGl&&gl.uniform4f(u.uGl,LI.lv,V.gl,V.gp,V.gw);u.uFg&&gl.uniform4f(u.uFg,7,V.fg,0,0);u.uBh&&gl.uniform1f(u.uBh,BY);u.uLq&&gl.uniform4f(u.uLq,LI.lv,LI.sx,LI.sz,calm.matches?0:LI.ag);u.uRp&&gl.uniform4fv(u.uRp,RB);u.uHt&&gl.uniform4f(u.uHt,LI.ht,LI.sk,LI.ed,0);u.uFo&&gl.uniform2f(u.uFo,LI.fx,LI.fz);u.uPo&&gl.uniform4fv(u.uPo,V.po);u.uGw&&gl.uniform1f(u.uGw,V.gl);if(u.uSa){gl.uniform4fv(u.uSa,SBA);gl.uniform4fv(u.uSb,SBB);gl.uniform4fv(u.uSc,SBC)}return u};
 const all=m=>{gl.bindVertexArray(m.vi);gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(const n in IS){const r=m.rg[n];if(!r)continue;for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,IS[n]*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,1);ST.dc++;ST.tri+=r[1]/3}};
 const gold=(v,e)=>{com(G.plq,v,e);gl.bindVertexArray(G.lqv);gl.drawElements(gl.TRIANGLES,G.lqn,gl.UNSIGNED_SHORT,0);ST.dc++;ST.tri+=G.lqn/3},rivers=(v,e)=>{if(!ns)return;com(G.pst,v,e);gl.bindVertexArray(G.sv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,68,ns);ST.dc++};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+4)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}
 if(V.pg>.02){const k=Math.min(V.pg,2),c=V3.mix([1,.60,.24],[1,.13,.04],V.dg);PA.set([...PW,.40+.28*k,c[0]*k*.9,c[1]*k*.9,c[2]*k*.9,.55,0,0,0,0,0,0,1,.15],pn*16);pn++}
 if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=fl=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform3fv(u.uFc,FC);gl.uniform4fv(u.uPj,PJ);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uK,1);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!full){gl.enable(gl.DEPTH_TEST);if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);all(G.ml);gl.disable(gl.POLYGON_OFFSET_FILL)}
  {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
  {const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);all(G.ml);rivers(vq,em);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(!full){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);all(M);gl.disable(gl.CULL_FACE);gold(vp);rivers(vp);
  {const u=com(G.pwt,vp);gl.uniform4f(u.uWr,40,0,Math.max(ez+3,8),-30);gl.uniform2f(u.uRs,W,Hh);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
  {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}flat(vp)}
 // 盖满屏幕的金水
 if(V.fd[0]>.001){gl.disable(gl.DEPTH_TEST);const u=com(G.pfl,vp);gl.uniform4fv(u.uFd,V.fd);gl.uniform2fv(u.uDr,V.dr);gl.uniform4fv(u.uBx,V.bx);gl.uniform2fv(u.uTl,V.tl);gl.uniform1f(u.uAs,W/Hh);bindT(G.pfl,'uNm',5,G.nm||G.nz);quad();ST.dc++}
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);bindT(G.pc,'uCk',2,G.nz);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,.012*Math.min(1,V.fade*4));gl.uniform4f(c.uCr,0,0,.5,.5);gl.uniform1f(c.uKn,0);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0)}
// —— 镜头 ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(V.eye[1]<.30)V.eye[1]=.30;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：全部现场算，没有录音档。底子从「金蟾吐钱」搬来 =====
/* HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag() */
class JSnd{
  static HIT={ui:.004,swish:.1,tick:.002,take:.004,pour:.05,done:.004,spill:.006,cool:.03,cast:.005,win:.5};
  /* 宫商角徵羽，几倍 */
  static F5=[1,9/8,5/4,3/2,5/3];
  /* 每样东西多大声 */
  static G={tk:.42,gr:.62,sh:.17,po:.62,hb:.85,nc:.40,cd:.6,xa:.60,fl:.55,fz:.34,wn:.40,dl:.7,sk:.26,si:.34,bw:.30,wa:.05,fu:.06};
  /* 好几个版本并排：[几个, 每个几秒] */
  static SL={tk:[4,.12],gr:[3,.5],hb:[2,.42],cd:[2,.4],dl:[3,.9]};
  static SR={wa:24000,fu:24000,sh:32000};
  static SE={};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.md=0;this.qf=-9;this.cv=[];this.bg={};this.gu={};this.pj=3;
    this.q=['tk','gr','sh','po','hb','si','bw','nc','ir','wa','fu','xa','fl','fz','wn','cd','dl','sk'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0()||this.B.ir&&!this.rv.z)}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);return}if(this.B.ir&&!this.rv.z)return this._ir();  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||JSnd.MK[j.k](JSnd.kit(JSnd.SE[j.k]||7,JSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 还没算好先顶着：一口沙沙的气过两个滤波器（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1700,1300,2,1.6],sh:[.26,.08,2600,1600,.8,.9],gr:[.12,.001,420,260,1.6,2.4],po:[1.0,.08,700,380,.9,2],hb:[.12,.004,110,70,1,3],nc:[.6,.001,700,680,7,2.4],cd:[.08,.001,700,420,1.2,2],xa:[3,.004,520,160,.5,3.8],fl:[2.2,.03,500,160,.6,3],fz:[1.4,.03,5000,1700,.8,1.4],wn:[2.2,.004,700,220,.5,3.6],dl:[.4,.002,220,120,.9,3],sk:[1.6,.02,5200,4200,1.2,.8]};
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
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 钱、嘴唇、小东西：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 金蟾的喉咙、大锣大鼓、瀑布走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：水、虫、很远的蛙
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){const v=this.rv;if(v&&!v.z&&this._has('ir')){v.z=1;try{v.buffer=this.buf('ir')}catch(e){}}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下；P 盘子上左到右七个地方（钱落在那里） */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of JSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...JSnd.BK].map(k=>b[k]);const q=c.createGain();q.gain.value=.11;q.connect(b.w);b.ns.push(q);b.P=[-.66,-.44,-.22,0,.22,.44,.66].map(p=>{const n=c.createStereoPanner?c.createStereoPanner():c.createGain();if(n.pan)n.pan.value=p;n.connect(b.h);n.connect(q);b.ns.push(n);return n});return this.b=b}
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
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.as=null;this.tt=null;this.tz=[0,0];this.gp={};this.cl=this.ax0=false;this.qf=-9;this.cv=[];this.md=0;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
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
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=JSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=(o.g==null?.5:o.g)/(1+(o.p&&s.buffer.numberOfChannels>1?.48*Math.abs(o.p):0));  // 双声道的往旁边放会变大声，补回来
    v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    if(o.e&&o.e<end){end=o.e;f.gain.setTargetAtTime(0,t+end*.45,end*.13)}s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：空空的大殿、炉火很低很慢地呼吸。只是滑到新的大小，不重开，每一格都叫也可以。_am：几秒滑过去、隔多久才开始、z 先全部静下来 */
  amb(v=0){v=this._k(v);if(this.want&&this.as&&!this.ax0&&!this.qt&&Math.abs(v-this.ak)<.02)return;this.ak=v;this.want=true;if(this._big())this._am(.6)}
  _am(d=.5,w=0,z=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=JSnd.G,k=this.ak,m=this.md,K=['wa','fu'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,g=[G.wa*(.7+.3*k),G.fu*(.5+.5*k)];if(this.ax0){this.ax0=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain;p.cancelScheduledValues(t);if(z)p.setTargetAtTime(0,t,z);p.setTargetAtTime(g[i],t+w,i&&m?.08:d)})}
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
  _pu(L,S='s',a=1){const id=this.wn,t=this.t,B=JSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  _n(){return this.o.ctx?this.t:this.c.currentTime}
  /* 按钮、换画面 */
  ui(){if(this._no('ui',.03))return;this._p('tk',JSnd.G.tk,'t',{r:this._r(.96,1.04),w:.05})}
  swish(){if(this._no('si',.05))return;this.wn++;this._off('xpdc',.4);this._p('sh',JSnd.G.sh,'t',{r:this._r(.96,1.05),w:.08})}
  /* 最后三秒，一下比一下紧 */
  tick(k=0){if(this._no('ti',.05))return;this._p('tk',JSnd.G.tk*(1+.25*k),'t',{r:.86+.10*k,w:.10})}
  /* 两只手接住一只很重的金碗 */
  take(){if(this._no('gr',.1))return;this._p('gr',JSnd.G.gr,'t',{w:.12})}
  /* 倒一勺 */
  pour(){if(this._no('po',.3))return;this._p('po',JSnd.G.po,'p',{to:this.b.d,w:.16})}
  /* 端稳了：碗自己「当——」响一声，越后面越高 */
  done(v=0){if(this._no('dn',.2))return;const r=1+.30*this._k(v);this._tx(.10);this._pu([[0,'nc',1,{r}],[.10,'nc',.75,{r:r*1.5}]],'d')}
  heart(v=0){if(this._no('hb',.12))return;v=this._k(v);this._p('hb',JSnd.G.hb*(.30+.70*v),'t',{r:.94+.12*v})}
  /* 越来越险：金水滋滋响、整只碗嗡起来。每一格都叫。x 歪到几成（1 = 到顶），b 鼓出碗唇多少 */
  ten(x=0,b=0){if(!this.c||this.qt||!this.live(1))return;const G=JSnd.G,t=this.t;x=Math.max(0,+x||0);b=this._k(b);if(!this.tt){if(x<.3&&!b||!this._has('si')||!this._has('bw'))return;const c=this.c;this.tt=['si','bw'].map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.m);s.start(t,Math.random()*2);return[s,q]});this.tz=[0,0]}
    const a=G.si*(Math.pow(this._k((x-.35)/.65),1.6)*.55+.45*b),w=G.bw*(Math.pow(this._k((x-.55)/.45),2)*.5+.5*b);if(Math.abs(a-this.tz[0])+Math.abs(w-this.tz[1])<.002)return;this.tz=[a,w];for(const[i,g]of[[0,a],[1,w]]){const p=this.tt[i][1].gain;p.cancelScheduledValues(t);p.setTargetAtTime(g,t,.07)}this.tt[1][0].playbackRate.setTargetAtTime(1+.14*b+.05*this._k(x),t,.09)}
  _tx(d=.04){if(!this.c)return;const t=this.t;if(this.tt)for(const[,q]of this.tt){q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,d)}this.tz=[0,0]}
  /* 洒了：最大的一面锣、大鼓，跟着一大股金水涌过来 */
  spill(){if(!this._big()||this._gap('sp',1))return;this.wn++;this._off('',.08);this._tx(.02);const e=this.b.e;this._pu([[0,'xa',1,{r:.92,to:e,w:.14}],[.012,'fl',1,{to:e,w:.06}]],'x');this._am(1.5,3,.05)}
  /* 变冷：滋——、叮叮咔咔地裂 */
  cool(){if(this._no('fz',.5))return;this._p('fz',JSnd.G.fz,'c',{to:this.b.d,w:.14})}
  /* 名字浮出来：整块金牌「咣」一声 */
  cast(){if(!this._big()||this._gap('ct',.5))return;const e=this.b.e;this._pu([[0,'wn',1,{r:.80,to:e,w:.2}],[0,'cd',1,{r:.62}]],'c')}
  win(){if(!this._big()||this._gap('wi',1))return;this.wn++;this._off('xcd',.3);const e=this.b.e,H=JSnd.HIT.win;this._pu([[0,'dl',.7,{i:0}],[.16,'dl',.6,{i:1}],[.3,'dl',.7,{i:1}],[.4,'dl',.8,{i:2}],[H-.002,'wn',1,{to:e,w:.2}],[H+.01,'sk',1,{w:.24}],[H+.95,'wn',.45,{r:1.12,to:e,w:.25}]],'w')}
  /* 所有还在响的长音收掉（底不管） */
  rest(){this._ck();this.wn++;this._off('crgvzskdxfb',.06);this._md(0,.5)}
  halt(){this._halt()}
  _halt(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of JSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.md=0;clearTimeout(this.tw)}
  /* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，最重的那一下会比静还早叫：那就不要把它切掉
    this.qt=true;this.tz=[0,0];if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of JSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this._tx(.01);this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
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
    ev=function*(K,ch,fd,q,f){const[N,L]=JSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
  /* 墙、地弹回来的：L=[[几秒以后, 多大, 左右]…]，远的闷 */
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
  static*zh(k,d,t,f,L=1,g=1,bt=1){const T0=2.15*Math.pow(220/f,.5)*L,M=[],w=1.05*Math.pow(f/220,.35)*bt;for(const[r,a,T]of JSnd.PT){const h=f*r,z=g*a*(r>2.2?.72:1)*(r>1.5?Math.pow(f/220,.42):1)*Math.exp(-h*h/6.2e7)*k.U(.96,1.04),q=w*(r<1.5?1:k.U(1.4,3)),s=.00015+.0004/r;M.push([h-q/2,z,T0*T,s,-.34,0,0],[h+q/2,z*.62*Math.pow(220/f,.35),T0*T*.96,s,.34,0,0])}yield*k.bank(d,t,M,.007,.03)}
  /* 一枚方孔铜钱（直径五公分，边厚，中间方孔）的共振：[是主音的几倍, 多大, 比主音短多少, 裂开多少]。圆片往下弯的音不成倍数；
     方孔是四边形，把 1、4.11 那几个音裂得比较开（粗），2.33、6.3 那几个只裂开一点点（慢慢打架） */
  /* 照上面的单子配一枚：f 主音几赫，T 主音几秒散完，br 多亮，p 左右。刚碰上去还贴着别的钱，大半的力气一下就没了（快的那一份）；剩下的才慢慢散，两个很近的频率打架 */
  /* 一枚钱掉下去：先敲一下（金属碰金属只有几万分之一秒），再小小地弹几下，越弹越小越密。hd 碰到的东西多硬，n 弹几下，h0 第一下弹多久，bo 整个钱自己「喀」一下有多重 */
  /* 把 L 里从 a 开始 n 个取样，用 r 倍速度加进 d */
  /* 一袋钱：二十六枚各不相同的（前八枚砸得重、有肚子，中间是普通的，最后六枚清清楚楚一声「叮」），叠一大片的时候从这里抓 */
  /* 倒钱：从 t0 到 t1 秒，rate(x) 一秒几枚，gain(x) 多大，pit(x) 高低，w 左右多宽，A B 抓袋子里的第几枚到第几枚 */
  /* 几千枚钱的厚度：先一枚一枚叠好一片 D 秒、N 枚的（头尾接得起来），再用几种快慢铺上去：算的是几百枚，听到的是几千枚；快慢一直微微在变，绕回来的时候听不出是同一片 */
  /* 喉咙。声带一开一合（fo(t) 几赫），整个喉咙再一下一下地抖（ra(t) 一秒几下，dp 抖多深），经过几个会动的共鸣 F=[[共鸣(t), 多窄, 多大]…]，e(t) 多大，no 多少气。
     抖那一下喉咙会鼓一鼓，音高也跟着高一点点 */
  /* 空心的大铜肚子：声音在里面来回撞（D 几毫秒一趟，fb 撞得多久），铜皮跟着响一点，停了以后还「嗡」一下 */
  /* 「咕」：一大口东西滑下去，像一颗大水泡，音高从 f0 到 f1 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    *ir(k){const sr=k.SR,T=1.5,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3600/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q;a+=(b-a)*p;c[i]=(b-a)*exp(-t*3.6)*(1-exp(-t/.06))*.3;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.0131,.7],[.0237,.4],[.0391,.35],[.231,.3],[.347,.2]]:[[.0113,.7],[.0271,.4],[.0427,.3],[.207,.32],[.381,.18]]){const i0=t*sr|0,w=sr*(t>.1?.006:.001);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.1?.2:.5);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    *wa(k){const D=8.3,d=yield*JSnd.kong(k,9,[[260,1,1,.2,.6],[620,1.4,.5,.25,.5],[1400,1.5,.2,.3,.6]],.6);return yield*JSnd.quan(k,d,D)},
    *xa(k){const U=k.U,SR=k.SR,d=k.buf(5.2,2),e=k.buf(1.6,2),M=[];yield*JSnd.gu(k,e,.001,55,.1,1.3,1.2);k.thud(e,.001,2,.95,.22);for(const[u,w,a]of[[0,.0008,2],[.0013,.0005,1.5],[.0036,.0014,1.7],[.0074,.0021,1.4]])k.nw(e,.001+u,w,a);for(const p of[-.35,.35]){k.burst(e,.001,.05,3600,1800,.55,2.4,{a:.0002,p});k.burst(e,.001,.2,1250,600,.55,4,{a:.0005,p})}yield*k.lvl(e,0,e[0].length,.4*SR|0,.95,2.6);yield*k.end(e,1);
      for(const[f,a,T,w]of[[65.4,.7,3.6,.29],[98,.95,3.5,.41],[130.8,1.2,3.4,.5],[196,1.35,3.2,.62],[261.6,1.45,3,.74],[392,1.3,2.7,.95],[523.3,1.15,2.4,1.2],[587.3,.5,2.1,1.3],[784,.9,1.9,1.6],[1046.5,.72,1.6,2],[1174.7,.36,1.4,2.2],[1568,.46,1.2,2.8],[2093,.34,1,3.4]])M.push([f-w/2,a*.45,T,.003+.012*exp(-f/180),-.6,0,0],[f+w/2,a*.36,T*.96,.004+.012*exp(-f/180),.6,0,0]);for(const m of JSnd.luo(k,.98,{B:.8,L:.42,n:130,br:1.35}))M.push([m[0],m[1]*.46,...m.slice(2)]);for(let i=0;i<46;i++)M.push([3600*pow(3.4,(i+U(0,1))/46),U(.08,.2),U(.5,1.5),.0006+.002*U(0,1),U(-.8,.8),U(8,30),U(.1,.4)]);yield*k.bank(d,.001,M,.012,.08,.012,.2);yield*k.lvl(d,0,d[0].length,0,.8);yield*k.add(d,e,0,.85);yield*k.sub(d,.001,1.6,40,60,.07,2,.32,.0015,.26);return yield*JSnd.dian(k,d,.18,2.9,1.8,2.1,.56)},
    *wn(k){const d=k.buf(3.6,2);yield*k.bank(d,.001,JSnd.luo(k,1.15,{B:.5,L:.5,n:110,br:1.3}),.02,.1,.012,.2);yield*JSnd.gu(k,d,.001,58,.12,1.2,1.1);yield;for(let i=0;i<50;i++){k.mode(d,.001,4200*pow(2.8,i/50)*k.U(.98,1.02),.12,k.U(.5,1.3),{a:.001,p:k.U(-.7,.7)});if(i%2)yield}k.burst(d,.001,.05,4200,2000,.6,1.6,{a:.0002});return yield*JSnd.dian(k,d,.14,2.2,1.3,2,.56)},
    *dl(k){return yield*k.ev('dl',2,.15,1.6,function*(d,t,s){yield*JSnd.gu(k,d,t,[58,68,60][s],[.12,.2,.14][s],[1,.8,1][s],[1.1,.8,1][s])})},
    *nc(k){const d=k.buf(1.7,2);yield*JSnd.zh(k,d,.001,523.3,.8,1,1.1);k.nw(d,.001,.0002,.4);k.thud(d,.001,.35,1.7,.05);return yield*k.end(d,.6,1.15)},
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.6);k.burst(d,t,.004,3600,2400,.8,.6,{a:.0001});for(const[f,a,T]of[[980,.7,.03],[1540,.8,.036],[2330,.8,.034],[3620,.55,.026],[5200,.3,.016]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0002});k.burst(d,t,.012,640,420,.9,.5,{a:.0004})})},
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.05,.07),.35]]){k.thud(d,t+u,.6*g,1.4,.055);k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.01,1900,1000,.7,.8*g,{a:.0002});for(const[f,a,T]of[[306,.9,.06],[481,1,.05],[752,.9,.045],[1190,.6,.035]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0004});yield}})},
    *sh(k){const d=k.buf(.75,2),R=k.roam(30);for(const p of[-.4,.4])yield*JSnd.feng(k,d,0,.52,[[380,1050,.9,.65],[1500,3000,.8,.42]],x=>pow(sin(3.1416*pow(x,.65)),1.7)*exp(.35*R()),p);return yield*k.end(d,.08)},
    *gr(k){const U=k.U;return yield*k.ev('gr',1,.12,1.4,function*(d,t){k.thud(d,t,1,1.1,.09);k.burst(d,t,.012,900,500,.9,.7,{a:.0006});for(const[f,a,T]of[[174.6,.5,.34],[473,.34,.26],[905,.18,.18],[1431,.08,.12]])k.mode(d,t+.004,f*U(.995,1.005),a,T,{a:.002});yield})},
    *hb(k){return yield*k.ev('hb',1,.06,1.4,function*(d,t){k.thud(d,t,1,.82,.10);k.thud(d,t+.15,.62,.74,.09);yield})},
    /* 很稠、很重的一股，砸进金水里咕咚咕咚，碗跟着嗡一声，最后滋滋收掉 */
    *po(k){const U=k.U,d=k.buf(1.7,2);for(const p of[-.3,.3])yield*JSnd.feng(k,d,0,1.15,[[210,360,1.3,.55],[620,980,1,.34],[2400,3900,.8,.16]],x=>min(1,x*9)*pow(1-x,.55)*(.8+.2*sin(x*61)),p);for(let t=.10,i=0;t<1;t+=U(.045,.10),i++){k.thud(d,t,U(.22,.5),U(1.2,1.8),.07);k.mode(d,t,U(210,330)*(1+.5*t),U(.15,.35),.09,{gl:.5,gt:.03,a:.004,p:U(-.4,.4)});if(i%3===0)yield}for(const[f,a,T]of[[174.6,.34,1.3],[473,.20,1],[905,.10,.7]])k.mode(d,.12,f,a,T,{a:.05});yield;for(let i=0;i<46;i++){k.burst(d,.25+1.15*pow(U(0,1),.8),U(.003,.010),U(3200,7600),U(2400,5200),1.2,U(.05,.22),{a:.0002,p:U(-.8,.8)});if(i%8===7)yield}return yield*k.end(d,.35)},
    /* 金水贴着碗边滋滋响，一圈一圈放 */
    *si(k){const U=k.U,D=3.2,d=k.buf(D+.5,2);for(const p of[-.5,.5])yield*JSnd.feng(k,d,0,D+.5,[[2600,3000,.7,.16],[6200,6800,.9,.12],[420,460,1,.10]],()=>1,p);for(let i=0;i<300;i++){const t=U(.01,D+.44);k.burst(d,t,U(.002,.009),U(3000,9000),U(2200,6000),1.3,.05+.34*pow(U(0,1),3),{a:.0002,p:U(-.9,.9)});if(i%5===0)k.mode(d,t,U(1800,5200),U(.02,.07),U(.01,.04),{p:U(-.8,.8)});if(i%12===11)yield}return yield*JSnd.quan(k,d,D)},
    /* 手指沿着碗口转，整只碗唱起来：两个很近的音一起响，会慢慢一亮一暗 */
    *bw(k){const SR=k.SR,d=k.buf(4,2),n=d[0].length;let z=0;for(const[f,a,w]of[[87.25,.5,.25],[174.5,1,.5],[175.25,.8,.5],[473.5,.62,.75],[474.75,.5,.75],[905,.26,1],[906.5,.2,1],[1431,.10,1.25]]){const u=k.U(0,6.28),v=k.U(0,6.28),h=.4*k.U(-1,1);for(let i=0;i<n;i++){const t=i/SR,y=a*sin(6.283185*f*t+u)*(.78+.22*sin(6.283185*w*t+v));d[0][i]+=y*(1-h);d[1][i]+=y*(1+h);if((i&16383)===16383)yield}yield}return yield*k.lvl(d,0,n,0,.9)},
    /* 炉火很低很慢地呼吸 */
    *fu(k){const D=6,d=k.buf(D+.7,2);for(const p of[-.5,.5])yield*JSnd.feng(k,d,0,D+.7,[[90,100,.9,1],[240,260,.8,.5],[900,1000,.7,.12]],x=>.7+.3*sin(x*12.6),p);return yield*JSnd.quan(k,d,D)},
    /* 一大股熔金涌过来 */
    *fl(k){const U=k.U,d=k.buf(2.8,2);for(const p of[-.55,.55])yield*JSnd.feng(k,d,0,2.6,[[130,90,.9,1.2],[330,190,.9,.9],[820,420,.8,.55],[2600,1300,.7,.28]],x=>min(1,x*26)*(x<.42?1:pow(1-(x-.42)/.58,1.7)),p);for(let i=0;i<26;i++){const t=1.5*pow(U(0,1),1.4);k.burst(d,t,U(.03,.11),U(500,1500),U(180,420),.9,U(.3,1.1)*(1-t/2),{a:.004,p:U(-.8,.8)});if(i%4===3)yield}for(let i=0;i<120;i++){const t=.1+2.2*U(0,1);k.burst(d,t,U(.003,.012),U(2600,8000),U(2000,5000),1.2,U(.05,.3)*(1-t/2.9),{a:.0002,p:U(-.9,.9)});if(i%12===11)yield}yield*k.sub(d,.001,2.2,34,26,.2,1.6,1.1,.02,.5);return yield*k.end(d,.6,1.3)},
    /* 变冷：一口长长的气，越来越低；金属缩起来，叮叮咔咔 */
    *fz(k){const U=k.U,d=k.buf(2.3,2);for(const p of[-.5,.5])yield*JSnd.feng(k,d,0,1.9,[[5200,1700,.7,.5],[1500,520,.9,.28]],x=>min(1,x*14)*pow(1-x,2.2),p);for(let i=0;i<70;i++){const t=.05+1.8*pow(U(0,1),.8),f=U(1700,6200),g=U(.06,.34)*(1-t/2.6);k.nw(d,t,.00012,g*.7,{p:U(-.7,.7)});for(const[r,a]of[[1,1],[1.51,.6],[2.3,.4]])k.mode(d,t,f*r,g*a*.5,U(.02,.07),{gl:-.06,gt:.02,p:U(-.7,.7)});if(i%6===5)yield}for(const[t,f]of[[.42,310],[.95,262],[1.42,221]]){k.mode(d,t,f,.35,.35,{gl:.25,gt:.06,a:.001});k.mode(d,t,f*2.76,.2,.2,{gl:.2,gt:.05,a:.0006});yield}return yield*k.end(d,.5)},
    /* 金箔、金星落下来 */
    *sk(k){const U=k.U,d=k.buf(3,2);for(let i=0;i<150;i++){const t=.02+2.5*pow(U(0,1),1.5);k.mode(d,t,U(2200,7800),U(.04,.2)*(1-t/3),U(.12,.5),{a:.0003,p:U(-.9,.9)});if(i%5===4)yield}return yield*k.end(d,.6)}
  }})();
}
// 第二圈开始，端着的人还要一边做一件事：[做什么, 1 = 要旁边有人]。不可以叫人走动、单脚站、闭着眼睛动、喝酒、讲钱、讲身体
const CMD=[['站起来，再坐下'],['慢慢转一圈'],['只用一只手端'],['举到头上，再放下来'],['闭上眼睛端'],['大声唱一句歌'],['跟旁边的人击个掌',1],['抬头看天花板'],['两只手伸到最直'],['大笑三声'],['学一声猫叫'],['学一声狗叫'],['学一声公鸡叫'],['换另一只手端'],['说出三种水果'],['从十倒数到一'],['跟旁边的人握个手',1],['对左边的人眨眨眼',1],['说一句马来话'],['摇头摇三下'],['点头点五下'],['深深吸一口气，再吐出来'],['蹲下去，再站起来'],['大声喊自己的名字'],['夸一夸右边的人',1],['耸肩膀三下'],['扭一扭腰'],['大声说：我手很稳'],['原地踏步六下'],['吹一声口哨'],['说：四是四，十是十'],['假装打一个喷嚏'],['假装很烫，喊一声烫'],['慢动作挥手说再见']];
// ===== 玩法：手机就是一碗熔金。端稳，传给下一个人，每传一次多倒一勺；手一歪，金水漫过碗边，洒在谁手上谁输 =====
const KEY='jw1',NMAX=10,HOLD=4,HOLDK=6,PASS=8,POUR=1.25,D2R=PI/180;
const S={n:4,nm:[],snd:1,best:0,g:null,end:0,hm:0,ok:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
const SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter():null,cutN=(v,n)=>{if(typeof v!=='string')return'';if(!SEG)return cut(v,n);let o='',k=0;for(const s of SEG.segment(v)){if(k++>=n)break;o+=s.segment}return o.length>n*8?cut(v,n):o};
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
// —— 规则 ——：第 c 勺（从 0 数）最多可以歪几度（端着不动的时候）；换成碗里多高。RT 碗唇顶、TEN 金水鼓在碗唇上还不会破的那一点点，都在 2c-draw.js
const sdOf=c=>Math.max(2.5,2.2+13.8*Math.exp(-.155*c)),lvOf=c=>RT+TEN-Math.tan(sdOf(c)*D2R),needOf=g=>g.k<0?HOLD:HOLDK;
const degT=c=>{const d=sdOf(c);return d<9.95?d.toFixed(1).replace(/\.0$/,''):String(Math.round(d))};
// —— 一局 ——：at 在谁手上；pv 上一个端住、传出来的人（−1 还没有）；c 第几勺；k 要做的事（−1 只要端稳）；us 用过的事；sc 每个人洒过几次；rd 第几局；ls 谁洒了、wi 谁最稳
function newGame(n){return{n,at:fair(n),pv:-1,c:0,k:-1,us:[],sc:Array(n).fill(0),rd:1,ph:'ready',ls:-1,wi:-1}}
// 每一局都重新抽谁先端：大概在第几勺会洒差不多是固定的，如果固定由洒的人先端，隔他几个位子的人就一直吃亏（test/sim.mjs）
function nextRound(g){Object.assign(g,{at:fair(g.n),pv:-1,c:0,k:-1,rd:g.rd+1,ph:'ready',ls:-1,wi:-1})}
const nextOf=g=>(g.at+1)%g.n;
function drawCmd(g){if(g.n===1?g.c<3||g.c%2===0:g.c<g.n)return-1;const ok=i=>g.n>1||!CMD[i][1];let a=CMD.map((_,i)=>i).filter(i=>ok(i)&&!g.us.includes(i));if(!a.length){const l=g.us[g.us.length-1];g.us=[];a=CMD.map((_,i)=>i).filter(i=>ok(i)&&i!==l)}const i=a[fair(a.length)];g.us.push(i);return i}
function take(g){if(g.n>1){g.pv=g.at;g.at=nextOf(g)}g.c++;g.k=drawCmd(g);g.ph='act'}
function spillOn(g){g.ls=g.at;g.wi=g.n===1?-1:g.pv>=0?g.pv:g.n===2?1-g.at:-1;g.sc[g.ls]++;g.ph='over';if(g.n===1)S.best=Math.max(S.best,g.c)}
function okGame(g){try{const n=g.n;if(!isInt(n,1,NMAX)||!isInt(g.at,0,n-1)||!isInt(g.pv,-1,n-1)||!isInt(g.c,0,9999)||!isInt(g.k,-1,CMD.length-1)||!isInt(g.rd,1,99999)||!isInt(g.ls,-1,n-1)||!isInt(g.wi,-1,n-1)||!['ready','act','pass','over'].includes(g.ph))return null;if(!Array.isArray(g.sc)||g.sc.length!==n||!g.sc.every(v=>isInt(v,0,99999))||!Array.isArray(g.us)||!g.us.every(v=>isInt(v,0,CMD.length-1)))return null;if((g.ph==='over')!==(g.ls>=0))return null;
 return{n,at:g.at,pv:g.pv,c:g.c,k:g.k,us:g.us.slice(-CMD.length),sc:g.sc.slice(),rd:g.rd,ph:g.ph==='over'?'over':'ready',ls:g.ls,wi:g.wi}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,1,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cutN(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,9999)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,9999)?o.ok:0;S.g=okGame(o.g)})();

// —— 现在演到哪里 ——：home 首页，ready 等人端起来，act 倒金、端稳，pass 递给下一个人（还是算在给的人头上），spill 洒了，win 最稳的人，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(Math.max(0,t),f);
const A={ts:1,shake:0,shT:0,tk:0,wt:0,t:0,hd:0,pw:0,bu:0,dg:0,hb:0,sec:-1,th:0,flat:0,sq:-1,dir:[0,1],pr:-1,l0:-.55,l1:-.55,fo:0,rp:0,nx:0,cs:0,off:0,rk:0};
const LT={amb:1,key:1,bk:1,gl:1,ht:.50,sk:0,r:4},mood=(amb,key,gl=1,ht=.50,sk=0,r=4)=>Object.assign(LT,{amb,key,gl,ht,sk,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),.36*a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const HT=(typeof JSnd!=='undefined'&&JSnd.HIT)||{};
const shk=v=>{if(!calm.matches)A.shake=Math.max(A.shake,v)};
const alive=()=>{const t=A.tk;return f=>()=>{if(t===A.tk)f()}};
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;Object.assign(A,{ts:1,shake:0,wt:0,bu:0,dg:0,sq:-1,pr:-1,fo:0,nx:0,off:0});for(const l of LA)l.i=0;Object.assign(V,{fade:1,dim:1,rad:0,ca:0,gp:0,gw:0,dg:0});V.wv[3]=0;V.po[2]=0;V.fd=[0,0,0,-2];SHA.on=false}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 手机歪多少 ——：动作感应给的是「撑住手机的力」，方向就是真正的上面；手猛一甩，也算进去，跟真的碗一样
// up 是照画面看的「上面」：x 右、y 上、z 从屏幕出来。苹果跟安卓正负相反，sg 是正负
const TS={ask:null,no:false,sg:0,am:null,up:[0,0,1],ue:-1e9,oe:-1e9,or:null,id:null,o:[0,0],dr:[0,0],sd:[0,0,0,0]};
const toScr=v=>{const q=screen.orientation&&typeof screen.orientation.angle==='number'?screen.orientation.angle:+window.orientation||0,a=q*D2R,c=Math.cos(a),s=Math.sin(a);return[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]]};
function onMo(e){const a=e.accelerationIncludingGravity;if(!a||a.x==null||a.y==null||a.z==null)return;const l=Math.hypot(a.x,a.y,a.z);if(!(l>1.5))return;const v=[a.x/l,a.y/l,a.z/l],n=performance.now();if(TS.or&&n-TS.oe<400){const d=V3.dot(v,TS.or);if(Math.abs(d)>.5)TS.sg=Math.sign(d)}else if(!TS.sg){if(Math.abs(v[2])<.3)return;TS.sg=Math.sign(v[2])}if(!TS.sg)return;TS.up=toScr(v.map(x=>x*TS.sg));TS.ue=n}
function onOr(e){if(e.beta==null||e.gamma==null)return;const b=e.beta*D2R,g=e.gamma*D2R,n=performance.now();TS.or=[-Math.cos(b)*Math.sin(g),Math.sin(b),Math.cos(b)*Math.cos(g)];TS.oe=n;if(n-TS.ue>500)TS.up=toScr(TS.or)}
const sens=()=>{const n=performance.now();return n-TS.ue<700||n-TS.oe<700};
// 苹果手机要在按下按钮的那一刻问。没有允许，下次按还会再问
function askMotion(){if(TS.ask)return TS.ask;const P=[];for(const X of[window.DeviceMotionEvent,window.DeviceOrientationEvent])if(X&&typeof X.requestPermission==='function')try{P.push(X.requestPermission().catch(()=>'denied'))}catch(e){}
 if(!TS.hk){TS.hk=1;addEventListener('devicemotion',onMo);addEventListener('deviceorientation',onOr)}return TS.ask=(P.length?Promise.all(P):Promise.resolve([])).then(r=>{TS.no=P.length>0&&!r.includes('granted');if(TS.no)TS.ask=null})}
// 没有感应的时候：碗自己慢慢晃，手指拖着把金子拉回中间。晃多大跟着碗多满，一定要扶才端得住
function sway(c){const t=A.rk,q=TS.sd,a=(sdOf(c)*.62+3.2)*Math.min(1,A.th/1.4)*(mode==='pass'?.45:1);return[a*(.62*Math.sin(t*1.31+q[0])+.38*Math.sin(t*2.23+q[1])),a*(.62*Math.sin(t*1.13+q[2])+.38*Math.sin(t*2.51+q[3]))]}
function aim(){if(mode==='act'||mode==='pass'||mode==='ready'){if(sens()){const u=TS.up;if(u[2]<.2){const l=Math.hypot(u[0],u[1])||1;return[-u[0]/l*4,u[1]/l*4]}return[-u[0]/u[2],u[1]/u[2]]}if(mode==='ready')return[.03*Math.sin(A.rk*1.1),.03*Math.cos(A.rk*.9)];const s=sway(S.g.c);return[Math.tan(clamp(s[0]+TS.dr[0],-60,60)*D2R),Math.tan(clamp(s[1]+TS.dr[1],-60,60)*D2R)]}return[.045*Math.sin(A.rk*.8),.040*Math.sin(A.rk*.63+1)]}
// —— 金水怎么晃 ——：像真的碗，歪过去会晃过头，再慢慢停。一小步 1/240 秒，手机快慢都一样
const WQ=58,WC=3.05,WV=[0,0];let acc=0;
function slosh(dt){acc=Math.min(acc+dt,.1);const h=1/240,g=aim();while(acc>=h){acc-=h;WV[0]+=((g[0]-LI.sx)*WQ-WV[0]*WC)*h;LI.sx+=WV[0]*h;WV[1]+=((g[1]-LI.sz)*WQ-WV[1]*WC)*h;LI.sz+=WV[1]*h;const l=Math.hypot(LI.sx,LI.sz);if((mode==='act'||mode==='pass')&&LI.lv+l>=RT+TEN){breakNow();return}if(l>.30&&mode!=='spill'){const k=.30/l;LI.sx*=k;LI.sz*=k}}}
const stillW=()=>{WV[0]=WV[1]=LI.sx=LI.sz=0};

// —— 开始 ——
function start(n){S.n=n;S.hm=0;const f=()=>{S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})};busy=true;let z=0;const go=()=>{if(z++)return;f()};askMotion().then(go,go)}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);if(g.ph==='over'){toOver(1);return}toReady()}
function toReady(){const g=S.g;fresh();g.ph='ready';save();stillW();A.flat=0;A.rk=Math.random()*9;TS.dr=[0,0];LI.lv=g.c?lvOf(g.c):-.42;A.l0=A.l1=LI.lv;mood(1,1,.9,.47,0);sfx.amb(.4);setM('ready')}
// 倒一勺，开始端。first：这一勺还没倒过（第一勺）；重新端同一勺就不再倒
function toAct(){const g=S.g;busy=false;g.ph='act';save();A.tk++;const same=Math.abs(LI.lv-lvOf(g.c))<1e-4;Object.assign(A,{t:same?POUR-.5:0,hd:0,sec:-1,th:0,l0:LI.lv,l1:lvOf(g.c),pr:same?-1:0,bu:0,nx:0});if(!sens()){TS.dr=[0,0];TS.sd=Array.from({length:4},()=>Math.random()*TAU);A.rk=0}mood(1,1.02,1.05,.50,0);setM('act');sfx.swish();const ok=alive();if(!same)later(Math.max(0,.36-spk()),ok(()=>sfx.pour()))}
function begin(){if(mode!=='ready'||busy)return;if(A.off>.0){sfx.ui();haptic([12,30,12]);return}haptic(16);sfx.take();toAct()}
function held(){const g=S.g;sfx.done(Math.min(1,g.c/12));haptic([20,24,40]);V.gw=1.6;for(let i=0;i<30;i++){const a=i/30*TAU;emit({k:3,x:Math.sin(a)*1.06,y:BY+.05,z:Math.cos(a)*1.06,vx:Math.sin(a)*.5,vy:R(.5,1.3),vz:Math.cos(a)*.5,g:2.6,dr:1.2,s:R(.006,.012),c:[2.6,1.7,.6],a:1,L:R(.35,.8),st:1.6,fi:.01,fo:.3,fl:-9})}
 if(g.n===1){take(g);S.best=Math.max(S.best,g.c);toAct();return}g.ph='pass';save();A.pw=0;A.sec=-1;setM('pass')}
function accept(auto){const g=S.g;if(mode!=='pass'||busy)return;take(g);sfx.take();haptic(auto?[60,30,60]:18);if(auto)toast('时间到，算 '+nameOf(g.at)+' 的');toAct()}
// 每一格：倒金、时间、危险
function play(dt){const g=S.g;if(mode!=='act'&&mode!=='pass')return;A.th+=dt;const l=Math.hypot(LI.sx,LI.sz),lim=Math.tan(sdOf(g.c)*D2R),x=l/lim;A.bu=clamp((LI.lv+l-RT)/TEN);A.dg+=(Math.max(ss(.62,.98,x),A.bu>0?.35+.65*A.bu:0)-A.dg)*(1-Math.exp(-dt*14));sfx.ten(x,A.bu);
 if(A.dg>.25){A.hb-=dt;if(A.hb<=0){A.hb=mix(.78,.30,A.dg);sfx.heart(A.dg);haptic(8+18*A.dg);A.bt=1}}else A.hb=0;
 if(mode==='act'){A.t+=dt;if(A.t>=POUR&&A.bu<=0)A.hd+=dt;const N=needOf(g),s=Math.ceil(N-A.hd-1e-6);V.gp=clamp(A.hd/N);V.gw+=((A.t>=POUR?1:0)-V.gw)*(1-Math.exp(-dt*7));if(A.t>=POUR&&s!==A.sec){A.sec=s;if(s>0&&s<=3)sfx.tick(3-s)}ui.clock(A.hd/N,A.t<POUR?N:Math.max(0,s));if(A.hd>=N)held()}
 else{A.pw+=dt;V.gw*=Math.exp(-dt*3);const s=Math.ceil(PASS-A.pw);if(s!==A.sec){A.sec=s;if(s<=3&&s>0)sfx.tick(3-s)}ui.clock(1-A.pw/PASS,s);if(A.pw>=PASS)accept(1)}}
// 勺子：飞进来、一歪、倒、收回去
const LAD=[.10,.66,.05];
function ladle(dt){if(A.pr<0){if(SHA.on)SHA.on=false;return}A.pr+=dt;const t=A.pr,q=ss(0,.30,t)*(1-ss(1.12,1.46,t)),b=BY,tl=ss(.24,.40,t)*(1-ss(.98,1.16,t));SHA.on=t<1.48;SHA.p=[LAD[0]+1.5*(1-q),b+LAD[1]+1.25*(1-q),LAD[2]+.25*(1-q)];SHA.y=-.42;SHA.a=mix(-.12,.86,tl);const s0=.36,s1=1.00,tf=fallT(LAD[1]-.03,-.05,LI.lv);if(t>s0&&t<s1+tf){pour([LAD[0]-.01,LAD[1]-.03,LAD[2]],[-.42,-.05,.10],.062,.036,Math.max(0,t-s1),Math.min(t-s0,tf),.80,1);const hx=LAD[0]-.42*tf,hz=LAD[2]+.10*tf;if(t>s0+tf){A.rp-=dt;LI.ag=Math.min(1,LI.ag+dt*4);LI.ht+=dt*.18;if(A.rp<=0){A.rp=.085;ripple(hx+R(-.03,.03),hz+R(-.03,.03),R(.010,.017));for(let i=0;i<5;i++)emit({k:i<2?6:3,x:hx,y:b+LI.lv+.03,z:hz,vx:R(-.9,.9),vy:R(.7,1.9),vz:R(-.9,.9),g:6,dr:.5,s:i<2?R(.010,.020):R(.006,.011),c:i<2?[2.0,.62,.06]:[3,1.3,.25],a:1,L:R(.25,.5),st:1.5,fi:.01,fo:.15,fl:b+LI.lv,bo:3})}}}
 if(t<1.3)LI.lv=mix(A.l0,A.l1,ss(s0+tf*.6,1.22,t));else LI.lv=A.l1;if(t>1.5)A.pr=-1}

// —— 洒了 ——：0 鼓起来的边破了，整个世界慢下来、没有声音，一条金舌头翻过碗边 → TB 砸到桌面，大锣，金水往镜头涌过来 → 盖满整个屏幕 → 变冷、结皮、裂 → 名字浮出来，变成一块金牌
const TB=.66,GS={fl:.10,flT:.95,cool:1.05,coT:1.30,nm:1.92,nx:3.0,auto:5.4};
function breakNow(){const g=S.g,l=Math.hypot(LI.sx,LI.sz)||1;if(mode==='spill')return;A.dir=[LI.sx/l,LI.sz/l];spillOn(g);if(S.ok<9999)S.ok++;save();const solo=g.n===1;A.tk++;const ok=alive(),lg=spk();busy=true;A.pr=-1;SHA.on=false;A.sq=0;A.wt=0;WV[0]=WV[1]=0;const s0=[LI.sx,LI.sz],lim=RT+TEN-LI.lv;LI.sx=A.dir[0]*lim;LI.sz=A.dir[1]*lim;setM('spill');sfx.hush();haptic(10);plate(solo?'第 '+g.c+' 勺':nameOf(g.ls),'洒了');V.bx=plateBox();V.dr=[A.dir[0],-A.dir[1]];
 const D=A.dir,P=[D[0]*1.52,D[1]*1.52];
 seq().tw(0,TB*.62,k=>{A.sq=.20*k;V.dim=mix(1,.80,k)},EZ.out2).tw(TB*.62,TB*.38,k=>{A.sq=mix(.20,.626,k);V.dim=mix(.80,1,k)},EZ.in2)
  .at(Math.max(0,TB-lg),ok(()=>sfx.spill())).at(TB,ok(()=>{A.dg=0;boomAt(P)})).tw(TB,1.3,k=>{V.po=[P[0],P[1],7*EZ.out2(k),mix(.80,.56,k)]})
  .tw(TB+GS.fl,GS.flT,k=>{V.fd[0]=k},t=>t<.5?1.7*t*t+.15*t:1-(1-t)*(1-t)*2).at(TB+GS.fl+GS.flT,()=>{V.fd[0]=1;PT.length=0})
  .at(TB+GS.cool-.1,ok(()=>sfx.cool())).tw(TB+GS.cool,GS.coT,k=>{V.fd[1]=k},EZ.io)
  .at(Math.max(0,TB+GS.nm+.02-lg),ok(()=>sfx.cast())).tw(TB+GS.nm,.20,k=>{V.fd[2]=EZ.back(k)}).at(TB+GS.nm+.03,ok(()=>{shk(.03);haptic([90,30,60]);wave(.5,.62,.035,.8);ui.say()}))
  .tw(TB+GS.nm+.12,1.0,k=>{V.fd[3]=mix(-1.1,1.1,k)}).at(TB+GS.nx,ok(()=>{busy=false;A.wt=0;A.nx=1;ui.next()})).at(TB+GS.auto,ok(()=>{if(mode==='spill')goNext()}))}
function boomAt(P){const cl=calm.matches;shk(.085);haptic([180,30,110]);lamp(2,[P[0],.55,P[1]],[1,.42,.10],4.2,.5);A.l2=1;V.rad=.8;{const q=proj([P[0],.2,P[1]]);V.rc=[clamp(q[0]),clamp(q[1])];wave(q[0],q[1],.055,.8,1.6)}if(cl)return;
 for(let i=0;i<170;i++){const a=R(0,TAU),q=R(.4,1)*4.6,u=R(1.2,6.5);emit({k:3,x:P[0],y:.12,z:P[1],vx:Math.sin(a)*q*.62+P[0]*.6,vy:u,vz:Math.cos(a)*q*.62+P[1]*.6+1.2,g:7.5,dr:.7,s:R(.008,.020),c:[R(2.8,4),R(1.2,1.9),R(.25,.5)],a:1,L:R(.5,1.5),st:2,fi:.004,fo:.4,fl:.01})}
 for(let i=0;i<110;i++){const a=R(0,TAU),q=R(.3,1)*3.4,u=R(1.5,5.2);emit({k:6,x:P[0],y:.12,z:P[1],vx:Math.sin(a)*q*.6+P[0]*.5,vy:u,vz:Math.cos(a)*q*.6+P[1]*.5+1.6,g:7.5,dr:.3,s:R(.007,.024),c:[R(1.7,2.6),R(.42,.85),R(.025,.10)],a:1,L:R(.6,1.4),fi:.004,fo:.2,fl:.01,bo:2})}
 for(let i=0;i<14;i++)emit({k:4,x:P[0]+R(-.4,.4),y:R(.05,.3),z:P[1]+R(-.4,.4),vx:R(-.6,.6),vy:R(.8,2.0),vz:R(-.3,.9),dr:1.5,s:R(.16,.34),gr:.5,c:[1.1,0,0],a:.9,L:R(.6,1.1),r:R(0,6),w:R(-1,1),fi:.03,fo:.4,fl:-9})}
// 从碗边翻出来的那一片：七条并在一起
function tongue(){if(A.sq<0||mode!=='spill'||V.fd[0]>=1)return;const a0=Math.atan2(A.dir[0],A.dir[1]);for(let i=0;i<9;i++){const k=(i-4)/4,a=a0+k*.40,w=1-.62*k*k,dl=.05*k*k+.012*(i%2),t1=Math.min(A.sq-dl,.626);if(t1<=.01)continue;const s=Math.sin(a),c=Math.cos(a),v=.80-.22*k*k;pour([s*1.045,.050-.020*k*k,c*1.045],[s*v,.22,c*v],.135*w+.05,.105*w+.03,0,t1,.66,i)}}
function goNext(){if(mode!=='spill'||!A.nx)return;A.nx=0;sfx.swish();cutTo(()=>{ui.hide();S.g.wi>=0?toWin():toOver(1)})}
// —— 最稳的人 ——：两条龙对着金碗吐金水，火珠升起来，满天金箔
function base(){fresh();stillW();LI.lv=-.02;A.l0=A.l1=LI.lv;A.fo=1}
function toWin(){base();const ok=alive();mood(1.2,1.2,1.25,.60,-.03,6);V.pg=.5;busy=true;setM('win');sfx.amb(.4);const H=HT.win||.5,t=spk()+H;sfx.win();seq().tw(0,t,k=>{V.pg=.5+1.2*k});later(t,ok(()=>{ui.champ();shk(.05);haptic([110,40,70]);V.pg=2;A.foil=4.5;const v=proj([0,BY+.4,0]);wave(v[0],v[1],.045,.9);for(let i=0;i<90;i++){const a=R(0,TAU),q=R(.4,2.2);emit({k:i%3?3:1,x:Math.sin(a)*.5,y:BY+.1,z:Math.cos(a)*.5,vx:Math.sin(a)*q,vy:R(1.6,4.6),vz:Math.cos(a)*q,g:4.2,dr:.9,s:i%3?R(.007,.015):R(.014,.030),c:i%3?[2.8,1.6,.5]:[1.3,.9,.36],a:1,L:R(.8,2),r:R(0,6),w:R(-8,8),st:1.8,fi:.01,fo:.5,fl:.02})}}));later(t+.9,ok(()=>{busy=false;A.wt=0;A.nx=1}));later(t+3.6,ok(()=>{if(mode==='win')toOver()}))}
function toOver(cold){if(cold){base();sfx.amb(.4)}else{A.tk++;busy=false}A.nx=0;mood(1.05,1.1,1.1,.54,0);setM('over')}
function again(){if(busy)return;const g=S.g;askMotion();nextRound(g);save();sfx.swish();cutTo(()=>{ui.hide();enter()})}
// 切出去、来电话：这一勺重新端，不算洒
function pauseIt(){if(mode!=='act'&&mode!=='pass')return;sfx.ten(0,0);toReady();toast('这一勺重新端')}
// —— 每一格 ——
function sceneStep(dt){A.rk+=dt;V.tl[0]+=(LI.sx-V.tl[0])*.1;V.tl[1]+=(-LI.sz-V.tl[1])*.1;if(mode==='spill'){tongue();if(V.fd[0]>=1&&sens()){const g=[clamp(-TS.up[0],-.5,.5),clamp(TS.up[1],-.5,.5)];V.tl[0]+=(g[0]-V.tl[0])*.08;V.tl[1]+=(-g[1]-V.tl[1])*.08}}else slosh(dt);play(dt);ladle(dt);
 if(mode==='ready'){const u=sens()?Math.hypot(LI.sx,LI.sz):0;A.off=u>Math.tan(Math.min(9,sdOf(S.g.c)*.7)*D2R)?1:0;ui.flat(A.off)}
 const v=Math.hypot(WV[0],WV[1]);LI.ag+=(clamp(v*1.1+(mode==='spill'?.5:.05))-LI.ag)*(1-Math.exp(-dt*3));LI.fx+=WV[0]*dt*.5+dt*.010;LI.fz+=WV[1]*dt*.5+dt*.006;LI.ed+=(clamp(A.bu*1.1+(mode==='spill'?1:0))-LI.ed)*(1-Math.exp(-dt*12));
 A.bt=(A.bt||0)*Math.exp(-dt*7);V.dg+=(clamp(A.dg*1.1)-V.dg)*(1-Math.exp(-dt*9));V.ey=.35+.25*Math.sin(V.t*1.3)*.4+A.dg*(.5+.6*A.bt)+(mode==='win'?.6:0);if(mode!=='win')V.pg+=((.35+A.dg*(.5+.9*A.bt))-V.pg)*(1-Math.exp(-dt*10));
 if(A.l2>0){A.l2-=dt*1.4;LA[2].i=4.2*Math.max(0,A.l2)}
 // 漫到碗唇上：滋滋冒火星
 if(A.bu>.05&&!calm.matches&&Math.random()<dt*46*A.bu){const l=Math.hypot(LI.sx,LI.sz)||1,a=Math.atan2(LI.sx/l,LI.sz/l)+R(-.35,.35);emit({k:3,x:Math.sin(a)*1.06,y:BY+.06,z:Math.cos(a)*1.06,vx:Math.sin(a)*R(.2,.9),vy:R(.4,1.4),vz:Math.cos(a)*R(.2,.9),g:3.4,dr:.8,s:R(.005,.010),c:[3,1.4,.3],a:1,L:R(.25,.6),st:1.6,fi:.004,fo:.2,fl:-9})}
 // 两条龙吐金水
 if(A.fo>0){A.fo=Math.min(1,A.fo+dt);const m=MK.mou||[.4,.2,-.5];for(const s of[1,-1]){const T=.40,p=[m[0]*s,m[1],m[2]],q=[.10*s,LI.lv,.12];pour(p,[(q[0]-p[0])/T,(q[1]-p[1]+3.6*T*T)/T,(q[2]-p[2])/T],.030,.040,0,T,.78,s+2)}A.rp-=dt;LI.ag=Math.max(LI.ag,.30);if(A.rp<=0){A.rp=.11;const s=Math.random()<.5?1:-1;ripple(.10*s,.12,R(.006,.011));if(!calm.matches)for(let i=0;i<3;i++)emit({k:3,x:.10*s,y:BY+LI.lv+.03,z:.12,vx:R(-.8,.8),vy:R(.5,1.6),vz:R(-.5,.9),g:5,dr:.5,s:R(.005,.010),c:[3,1.5,.4],a:1,L:R(.25,.5),st:1.5,fi:.01,fo:.15,fl:BY+LI.lv,bo:3})}}
 if(A.foil>0&&!calm.matches){A.foil-=dt;A.fr=(A.fr||0)-dt;while(A.fr<=0&&PT.length<420){A.fr+=.030;emit({k:1,x:R(-2.2,2.2),y:BY+R(2,2.9),z:R(-1.4,1.8),vx:R(-.3,.3),vy:R(-.9,-.3),vz:R(-.2,.2),g:.5,dr:.8,s:R(.012,.026),c:[1.30,.90,.36],a:1,L:R(2.6,4.4),r:R(0,6),w:R(-7,7),fi:.2,fo:.7,fl:.02})}}
 stepG(dt*A.ts)}
// ===== 界面、按钮、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('hN'),15);fit($('hA'),16);fit($('padT'),15);for(const[q,m]of[['.big',22],['.pri',14],['.ph h2',20]])for(const e of document.querySelectorAll(q))fit(e,m)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e&&e.textContent!==t)e.textContent=t};
const parts=(e,L)=>{if(typeof e==='string')e=$(e);if(!e)return;L=L.filter(t=>t);const k=L.join('\u0001');if(e.dataset.k===k)return;e.dataset.k=k;e.replaceChildren(...L.map(t=>el('span','nb',t)))};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
// 每个人一个颜色，没有红色（红的留给洒了）
const PCOL=[[.020,.400,.190],[.640,.640,.600],[.030,.190,.620],[.900,.300,.020],[.360,.090,.560],[.030,.520,.560],[.860,.600,.030],[.820,.240,.420],[.380,.560,.050],[.170,.160,.190]];
const hue=i=>'rgb('+PCOL[i%10].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
const ladN=c=>'第 '+(c+1)+' 勺',ruleT=c=>'歪 '+degT(c)+' 度就洒';
const ui={
 hide(){B.classList.remove('dz');$('say').textContent=''},
 clock(k,s){$('hB').firstElementChild.style.transform='scaleX('+clamp(k).toFixed(3)+')';txt('hS',String(s));B.classList.toggle('dz',A.dg>.45)},
 flat(off){const p=$('pad');if(p.classList.contains('off')===!!off&&p.dataset.k)return;p.dataset.k=1;p.classList.toggle('off',!!off);txt('padT',off?'先把手机放平':S.g.c?'按住，接着端':'按住，倒金')},
 say(){const g=S.g;txt('say',g.n===1?'端住 '+g.c+' 勺，洒了':nameOf(g.ls)+' 洒了')},
 next(){for(const e of $('panel').querySelectorAll('.wt'))e.classList.remove('wt')},
 champ(){const i=$('stI');if(!i)return;i.classList.add('on');$('panel').querySelector('.plt').classList.add('on');fits()}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=64;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';const fx=e=>{const v=cutN(q.value,8);if(v!==q.value&&!(e&&e.isComposing))q.value=v;S.nm[i]=v;save()};q.oninput=fx;q.addEventListener('compositionend',()=>fx());q.onchange=()=>fx();q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(chip(i),q);w.append(l)}return w}
const lastT=g=>g.wi>=0?nameOf(g.wi)+' 最稳':g.n===1?'端住 '+g.c+' 勺':'第一碗就洒了';
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));tg.textContent=showNm?'收起名字':'照座位写名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人端端看':two(S.n)+'个人，开始';measure()};
  ld.append(...['手机放平，就是一碗熔金。','端稳，传给下一个人，','每传一次，多倒一勺。','洒在谁手上，谁输！'].map(t=>el('span','nb',t)));
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);
  if(go2){const q=btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;busy=true;let z=0;const f=()=>{if(z++)return;cutTo(()=>{ui.hide();enter()})};askMotion().then(f,f)});p.append(q,acts(st));st.className=''}else p.append(st);re()},
 ready(){const g=S.g;txt('hT',(g.n===1?(S.best?'最高 '+S.best+' 勺，':''):g.rd>1?'第 '+g.rd+' 局，':'')+ruleT(g.c));txt('hN',g.n===1?(g.c?ladN(g.c):'端好这一碗'):nameOf(g.at)+(g.c?' 接着端':' 先端'));txt('hA',sens()?'屏幕朝上，双手捧着':TS.no?'没有允许动作感应，用手指拖':'按住画面拖，把金子拉回中间');delete $('pad').dataset.k;ui.flat(0)},
 act(){const g=S.g;txt('hT',ladN(g.c)+'，'+ruleT(g.c));txt('hN',g.n===1?'端稳':nameOf(g.at));txt('hA',g.k<0?(g.n===1?'别让金水漫过碗边':'端稳，别洒'):CMD[g.k][0]);ui.clock(0,needOf(g))},
 pass(){const g=S.g;txt('hT','还在 '+nameOf(g.at)+' 手上，洒了算 '+nameOf(g.at)+' 的');txt('hN','传给 '+nameOf(nextOf(g)));txt('hA','拿稳了，再按住下面');txt('padT',nameOf(nextOf(g))+' 接住了');$('pad').classList.remove('off');ui.clock(1,PASS)},
 spill(p){const g=S.g;p.append(btn(g.wi>=0?'看谁最稳':'看成绩','pri wt',goNext))},
 win(p){const g=S.g,w=el('div','stb'),i=el('img','stm'),q=el('div','plt'),b=el('b','big',nameOf(g.wi)),s=el('span','sub');i.id='stI';i.src='./wen.webp';i.alt='最稳';parts(s,['端过最满的一碗，',ruleT(Math.max(0,g.c-(g.pv>=0?1:0)))]);q.append(b,s);w.append(i,q);p.append(w)},
 over(p){const g=S.g,solo=g.n===1;p.append(head(lastT(g),solo?(g.c&&g.c>=S.best?'最高纪录':'最高 '+S.best+' 勺'):nameOf(g.ls)+' 在第 '+(g.c+1)+' 勺洒了',g.wi<0&&!solo?'bad':''));
  if(!solo&&g.rd>1){const l=el('div','lst');g.sc.map((v,i)=>[v,i]).sort((a,b)=>b[0]-a[0]||a[1]-b[1]).forEach(([v,i])=>{const e=el('p',v?'':'wn');e.append(chip(i),el('b',null,nameOf(i)),el('strong',null,v?'洒了 '+v+' 次':'没有洒过'));l.append(e)});l.onscroll=()=>more(l);p.append(l)}
  p.append(btn('再来一局','pri',again),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy&&!end)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.ten(0,0);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){base();LI.lv=-.10;mood(1,1.05,1.05,.52,0)}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}if(m!=='act'&&m!=='pass')B.classList.remove('dz');padOff();const p=$('panel');p.replaceChildren();p.className='panel';VIEW[m]&&VIEW[m](p);if(m!==uiKey){void p.offsetWidth;p.classList.add('in');if(m==='act'||m==='pass'){const h=$('hud');h.classList.remove('in');void h.offsetWidth;h.classList.add('in')}}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),2300)}
// —— 按住 .45 秒才算的大按钮：接碗的时候手会碰到屏幕，一碰就算会冤枉人 ——
const PADT=.45;let padI=null,padK=0;
const padOff=()=>{padI=null;padK=0;const p=$('pad');p.classList.remove('hold')};
$('pad').addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button||padI!==null)return;e.preventDefault();audioOn();padI=e.pointerId;padK=0;$('pad').classList.add('hold');sfx.ui()});
for(const k of['pointerup','pointercancel'])addEventListener(k,e=>{if(e.pointerId===padI)padOff()});
$('pad').addEventListener('click',e=>{if(e.detail===0){audioOn();padGo()}});
function padGo(){padOff();if(mode==='ready')begin();else if(mode==='pass')accept()}
// —— 没有感应：手指拖着金子 ——
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;if(mode==='spill'){if(A.nx&&A.wt>.3)goNext();return}if(mode==='win'){if(A.nx&&A.wt>.3)toOver();return}if((mode!=='act'&&mode!=='pass')||TS.id!==null)return;TS.id=e.pointerId;TS.o=[e.clientX,e.clientY];try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(e.pointerId!==TS.id)return;const k=46/Math.min(innerWidth,innerHeight,560);TS.dr=[clamp(TS.dr[0]+(e.clientX-TS.o[0])*k,-45,45),clamp(TS.dr[1]+(e.clientY-TS.o[1])*k,-45,45)];TS.o=[e.clientX,e.clientY]});
for(const k of['pointerup','pointercancel'])addEventListener(k,e=>{if(e.pointerId===TS.id)TS.id=null});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{const t=e.target;if((t===cv||t.closest&&t.closest('#pad')||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 镜头 ——：碗跟手机是一起的，所以碗不动；手机歪了，眼睛看过去的角度也跟着变一点
const BX=[0,0,1,1],insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),wd=wide(),hud=$('hud').getBoundingClientRect(),pad=$('pad').getBoundingClientRect(),tr=getComputedStyle(pe).transform,my=tr&&tr!=='none'?new DOMMatrixReadOnly(tr).m42:0,r=pe.getBoundingClientRect(),cs=getComputedStyle(pe),has=pe.children.length>0;
 BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wd?46:$('ttl').getBoundingClientRect().bottom||60):hud.height&&!wd?hud.bottom-14:mode==='over'?52+IN[0]:6+IN[0];BX[3]=h-8-IN[2];
 if(wd){if(hud.height)BX[0]=Math.max(BX[0],hud.right-20);if(pad.height)BX[2]=pad.left-8;if(has&&r.width<w*.8)BX[2]=r.left+(parseFloat(cs.paddingLeft)||40)-14}else{if(pad.height)BX[3]=pad.top-4;if(has)BX[3]=r.top-my+(parseFloat(cs.paddingTop)||0)-4}if(BX[3]-BX[1]<120)BX[1]=Math.max(0,BX[3]-120);if(mode==='spill')V.bx=plateBox()}
function plateBox(){const w=innerWidth,h=innerHeight,wd=wide(),W=wd?Math.min(w*.56,h*1.5):Math.min(w*.92,h*.9),H=W*.625,x=(w-W)/2,y=wd?h*.46-H/2:h*.40-H/2;return[x/w,1-(y+H)/h,W/w,H/h]}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const PTS=[[-1.28,BY,0],[1.28,BY,0],[-1.12,BY+.92,-1.05],[1.12,BY+.92,-1.05],[-1.34,BY+.50,-1.15],[1.34,BY+.50,-1.15],[0,BY-.02,1.12],[-.95,.12,.62],[.95,.12,.62],[0,.12,1.08]];
function shotOf(){const t=V.t,q=calm.matches?0:1,sw=(a,f,s=0)=>a*q*Math.sin(t*f+s),b=[BX[0]+6,BX[1]+4,BX[2]-6,BX[3]-4],f=(el,az,tgt,pts=PTS,fov=.52,box=b)=>fitCam({el,az,tgt,fov,pts,box});
 if(mode==='act'||mode==='pass'||mode==='ready'){const z=A.dg*24;return f(.90+clamp(LI.sz,-.3,.3)*.55,-clamp(LI.sx,-.3,.3)*.55+sw(.02,.5),[0,BY-.3,0],PTS,.52,[b[0]-z,b[1]-z,b[2]+z,b[3]+z])}
 if(mode==='spill'){const D=A.dir,k=ss(0,.5,A.wt),R1=[D[0]*1.05,BY,D[1]*1.05];return f(mix(.90,.56,k),D[0]*-.30*k,[D[0]*.5,BY-.35,D[1]*.5],[[R1[0]-.85,BY+.2,R1[2]-.5],[R1[0]+.85,BY+.2,R1[2]-.5],[R1[0],BY-.9,R1[2]+.35],[0,BY+.5,-.7]],.60,[8,innerHeight*.10,innerWidth-8,innerHeight*.90])}
 if(mode==='win')return f(.50,sw(.30,.45),[0,BY,0],PTS.concat([[0,BY+1.05,-1]]),.55);
 if(mode==='over')return f(.60,sw(.34,.22),[0,BY-.1,0]);
 return f(.62+sw(.05,.23),sw(.40,.19)+.06,[0,BY-.2,0])}
function camera(dt){const T=mode==='spill'?.26:mode==='act'||mode==='pass'?.34:mode==='win'?.5:.8,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:T,dt);A.shake*=Math.exp(-dt*5.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;if(mode==='spill'&&A.wt<TB)A.ts=.16;else A.ts=1;V.t+=dt*A.ts;A.wt+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.gl=mix(V.gl,LT.gl,e);LI.ht=mix(LI.ht,LT.ht,e);LI.sk=mix(LI.sk,LT.sk,e);V.rad*=Math.exp(-dt*4.5);if(V.rad<.002)V.rad=0;
 if(padI!==null){padK+=dt/PADT;if(mode==='ready'&&A.off)padK=0;$('pad').style.setProperty('--k',clamp(padK).toFixed(3));if(padK>=1)padGo()}else if($('pad').style.getPropertyValue('--k')!=='0')$('pad').style.setProperty('--k','0');
 sceneStep(dt);stepP(dt*A.ts);camera(dt)}
// 画不动就把画布缩小一点。缩了也没有变快，就是手机在省电、锁住一秒三十格，不是画不动：改回清楚的
const PQ={s:0,n:0,b:0,o:1,off:0,g:0,r:0};   // 一时忙完又快了，六秒以后调回清楚一级，最多两次
function paceQ(raw){if(raw>.2||document.hidden)return;raw=Math.min(raw,.045);PQ.s=mix(PQ.s||raw,raw,.05);if(++PQ.n<90)return;PQ.n=0;if(PQ.s<=.0205){PQ.b=0;if(PQ.s<.0182&&G.scale<1&&PQ.r<2&&++PQ.g>3){PQ.g=0;PQ.r++;G.scale=Math.min(1,G.scale/.8)}return}PQ.g=0;if(PQ.off){if(PQ.s>.038)PQ.off=PQ.b=0;return}if(PQ.b&&PQ.s>PQ.b*.93){G.scale=PQ.o;PQ.off=1;PQ.s=0;return}if(G.scale>.5){PQ.b=PQ.s;PQ.o=G.scale;G.scale=Math.max(.5,G.scale*.80);PQ.s=0}}
let last=0;const CALM=['home','ready','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl||gl.isContextLost())return;const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();paceQ(raw)}
// —— 声音、规则、键盘 ——
const sndS=typeof JSnd!=='undefined'?new JSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
$('bSnd').onclick=()=>{S.snd=S.snd?0:1;save();sndBtn();audioOn();if(sndS)sndS.set(!!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();goHome(true)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.repeat||e.target.tagName==='INPUT'||e.target.tagName==='BUTTON')return;const k={ArrowLeft:[-3,0],ArrowRight:[3,0],ArrowUp:[0,-3],ArrowDown:[0,3]}[e.key];if(k&&(mode==='act'||mode==='pass')){e.preventDefault();TS.dr=[clamp(TS.dr[0]+k[0],-45,45),clamp(TS.dr[1]+k[1],-45,45)];return}if(e.key==='Enter'||e.key===' '){e.preventDefault();audioOn();if(mode==='ready'||mode==='pass')padGo();else if(mode==='spill')goNext();else if(mode==='win'&&A.nx)toOver()}});
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){pauseIt();save()}});
// 开机先把每一种东西都画一次，第一次洒的时候才不会卡
function warm(){const g=S.g;fresh();plate('金碗','洒了');SHA.on=true;SHA.p=[0,BY+.6,0];LI.lv=-.05;pour([0,.5,0],[0,0,.2],.05,.03,0,.3);V.po=[1,1,.5,.9];V.rad=.01;V.wv=[.5,.5,.2,.01];V.gw=.5;V.gp=.5;for(let j=0;j<7;j++)emit({k:j,x:0,y:BY,z:.4,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});ripple(0,0,.001);V.fd=[.4,.4,.5,0];measure();step(.016);V.fd=[.4,.4,.5,0];draw();fresh();mode='boot';CM.k=null;S.g=g}
const PIC=[],redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 {const i=new Image();i.onerror=redo;i.src='./wen.webp';PIC.push(i)}picZ(PIC);resize();try{warm()}catch(e){console.error('热身：'+e.message+(e.stack||'').slice(0,300))}
 // 洒了以后关掉再开，赖不掉：直接看到名单
 if(S.g&&S.g.ph==='over'&&!S.hm&&Date.now()-S.end<9e5&&Date.now()>=S.end-6e4)toOver(1);else{homeSet();setM('home')}CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
