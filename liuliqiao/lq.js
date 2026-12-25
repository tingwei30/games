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
// ===== 画面 1：底子（从「谁是内鬼」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具、载模型 =====
// 坐标：x 向右，y 向上，z 朝镜头；桥往 −z 走，桥面 y=0，云海 y=−7.5
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（炸开的光、宫门里的光……） ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform vec2 uRg;uniform sampler2D uNz,uEv;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xy;if(d.z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.5+.5;}
vec3 env(vec3 d,float f){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;return textureLod(uEv,oc(d),min(log2(1.+f*50.),5.)).rgb*4.*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.3;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
vec2 sm(vec2 p){return textureLod(uNz,p,2.8).xy-.5;}
vec3 trs(vec3 p,vec3 w){return textureLod(uNz,p.yz,2.8).xyz*w.x+textureLod(uNz,p.zx,2.8).xyz*w.y+textureLod(uNz,p.xy,2.8).xyz*w.z-.5;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。左上一大面月光一样的柔光、右边一条细灯、头顶一条、两边后面各一条轮廓光；底下是云海透上来的暖光，两边各一排灯笼
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec3 env0(vec3 d,float f){
 vec3 L=mix(vec3(.130,.060,.020),vec3(.0055,.0068,.0125),smoothstep(-.60,.12,d.y));
 L+=vec3(1.,.87,.64)*1.15*bx(d,180.,41.,vec2(.62,.085),.07+f)+vec3(.80,.88,1.)*.30*bx(d,172.,58.,vec2(.55,.10),.09+f);   // 正前方天上：朝上的面照到它
 L+=vec3(1.,.60,.24)*(.36*exp(-pow((d.y+.02)/(.055+f),2.))*smoothstep(.35,-.75,d.z)+.10*exp(-pow((d.y+.02)/(.10+f),2.)))*min(1.,(.055+.02)/(.055+f*.6));   // 前面天边那一条暖光
 L+=vec3(1.,.62,.26)*.55*bx(d,150.,-38.,vec2(.45,.28),.22+f)+vec3(1.,.62,.26)*.42*bx(d,-40.,-52.,vec2(.55,.25),.22+f);      // 云底下透上来的光，一块一块
 L+=vec3(.95,.94,.90)*3.0*bx(d,-41.,42.,vec2(.30,.27),.05+f);          // 左上：一大面柔光
 L+=vec3(1.,.90,.72)*.60*bx(d,-24.,8.,vec2(.13,.40),.10+f);           // 它底下淡淡的一片
 L+=vec3(1.,.95,.87)*4.0*bx(d,46.,10.,vec2(.045,.60),.03+f);          // 右边一条细的
 L+=vec3(1.,.88,.68)*2.9*bx(d,8.,64.,vec2(.55,.075),.04+f);           // 头顶那盏小灯
 L+=vec3(1.,.80,.50)*1.2*bx(d,-74.,-4.,vec2(.065,.55),.05+f);
 L+=vec3(1.,.86,.62)*3.6*bx(d,-113.,14.,vec2(.10,.60),.05+f);         // 左后、右后：轮廓光
 L+=vec3(1.,.90,.72)*3.2*bx(d,109.,18.,vec2(.11,.60),.05+f);
 // 栏杆上的灯笼：左右各一排，越远越密
 for(int i=0;i<10;i++){float q=float(i),sd=i<5?-1.:1.,k=mod(q,5.);vec3 c=normalize(vec3(sd*1.75,-.55+.02*sin(q*4.),1.6-1.62*k));float w=.040+f*.9;L+=vec3(1.,.72,.36)*6.0*exp(-dot(d-c,d-c)/(w*w))*(.040*.040)/(w*w);}
 return L;}
void main(){vec2 p=u*2.-1.;float z=1.-abs(p.x)-abs(p.y);if(z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=vec4(env0(normalize(vec3(p.x,p.y,z)),uF)*.25,1.);}`;
// 影子：一张，只包住看得到的那一小块
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.006||s.y<.004||s.x>.994||s.y>.996||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(S,.0020+.0030*(1.-nl),sf);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1)*so;
 c+=s.alb*(mix(vec3(.120,.062,.036),vec3(.150,.132,.118),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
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
 else if(t>5.5){if(dot(aF.xyz,aF.xyz)>1e-4){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.05,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));k.z=atan(d.y,d.x+1e-6)+10.;}}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5||t>3.5&&t<4.5)k.z=(aD.y+S*dot(e,uBy)+.01)/(S*.8*(abs(uBy.x)+abs(uBy.y))+.02);
 q.xy+=e*S*vec2(uAs,1.);if(aG.w>0.){vec4 z=uVP*vec4(aD.xyz-vec3(uVP[0][3],uVP[1][3],uVP[2][3])*aG.w,1.);if(z.w>.3)q.z=z.z/z.w*q.w;}gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;uniform vec2 uBy;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5){float s=k.y,an=atan(u.y,u.x),r=max(abs(u.x*.96+u.y*.22),abs(u.y*.90-u.x*.26))+.07*sin(an*3.+s*5.)+.05*sin(an*7.+s*9.),a=smoothstep(.80,.72,r)*c.a,q=u.x*cos(s*3.)+u.y*sin(s*3.),w=u.x*sin(s*2.3)-u.y*cos(s*2.3),g=abs(fract(q*.8+.22*sin(w*3.+s*4.)+s)-.5)*2.;o=vec4(c.rgb*(mix(vec3(.10,.050,.014),vec3(.78,.50,.17),g*g)+vec3(.55,.44,.24)*smoothstep(.80,1.,g))*a,a);}
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.42);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x)*.62;o=vec4(c.rgb*c.a*a,0.);}
 else if(t<4.5){float T=c.r;vec2 v=u*(1.+.25*T);float n=texture(uNz,v*.23+k.y+vec2(0.,T*.06)).w*.56+texture(uNz,v*.61-k.y*1.7).w*.30+texture(uNz,v*1.5+k.y*2.3).w*.14;float a=smoothstep(1.,.18,d)*smoothstep(.34,.58,n+.40*(1.-d)*(.40+T*.60)-.10)*c.a*smoothstep(0.,.6,k.z);float h=clamp(T*(1.18-.62*d)*(.16+1.62*smoothstep(.30,.72,n)),0.,1.25);vec3 e=vec3(3.5*h*h+.25*h,1.62*h*h*h,.50*pow(h,5.));o=vec4((e+vec3(.020,.015,.013)*(1.-T))*a,a*mix(.94,.86,T));}
 else if(t>5.5){ // 一小团云：当成一颗圆圆的球来打光，上面凉凉的月光，底下透出暖光
  float s=k.y,n=texture(uNz,u*.17+s).w*.52+texture(uNz,u*.41-s*1.7).w*.31+texture(uNz,u*.93+s*2.3).w*.17,a=smoothstep(.02,.62,(1.-d)*1.05+(n-.5)*2.5-.10)*smoothstep(1.,.80,d)*c.a;vec3 m=vec3(u+(vec2(texture(uNz,u*.33+s).x,texture(uNz,u*.33+s+.4).y)-.5)*1.1,0.);m.z=sqrt(max(1.-dot(m.xy,m.xy),0.));vec2 b=normalize(uBy+vec2(0.,1e-4));float y=dot(m.xy,b)*length(uBy)/max(length(uBy),.2),l=clamp(dot(m,normalize(vec3(-.45,.55,.62)))*.5+.5,0.,1.);
  o=vec4(c.rgb*(vec3(.150,.152,.180)*l*l*l*1.75+vec3(.012,.013,.020)+vec3(1.,.44,.105)*(k.z>1.?.020+.62*pow(clamp(.56-.60*dot(m.xy,vec2(cos(k.z-10.),sin(k.z-10.)))-.16*m.z,0.,1.),2.2):.012+.40*pow(clamp(.5-.62*y,0.,1.),2.6))*(.5+1.0*n))*a,a);}
 else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
// —— 最后合成 ——
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv;uniform vec2 uRc;uniform vec3 uRy;uniform float uDg,uFd;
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
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[6,2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0,pl:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
// —— 开机 ——
const SHW=2048,SHH=2048;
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
// —— 画在小画布上的花纹（开机时变成浮雕） ——
const cv2=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d',{willReadFrequently:true});k.fillStyle='#000';k.fillRect(0,0,w,h);k.fillStyle=k.strokeStyle='#fff';k.lineCap='round';k.lineJoin='round';return[c,k]};
const spiral=(k,x,y,r,t,d,a0,w)=>{k.beginPath();for(let i=0;i<=54;i++){const q=i/54,a=a0+d*q*t*TAU,R=r*(1-q*.90);k[i?'lineTo':'moveTo'](x+Math.cos(a)*R,y+Math.sin(a)*R)}k.lineWidth=w;k.stroke()};
// 琉璃块金框上的云纹：一条带子，左右接得起来（u 走一圈，v 0..1 是宽）
function bandCv(){const[c,k]=cv2(512,64),w=128;for(let i=-1;i<=4;i++){const x=i*w+w/2;for(const d of[1,-1]){k.save();k.translate(x,32);k.scale(d,1);spiral(k,27,2,17,1.35,1,PI,6.5);k.beginPath();k.moveTo(9,2);k.bezierCurveTo(12,-20,0,-22,0,-22);k.lineWidth=6;k.stroke();k.beginPath();k.moveTo(40,12);k.bezierCurveTo(52,24,62,16,64,6);k.lineWidth=6;k.stroke();k.restore()}k.beginPath();k.arc(x,18,5,0,TAU);k.fill();k.beginPath();k.arc(x-w/2,8,5,0,TAU);k.fill()}k.lineWidth=4;for(const y of[3,61]){k.beginPath();k.moveTo(0,y);k.lineTo(512,y);k.stroke()}return c}
// 玻璃里的气泡：大大小小，四边接得起来
function bubCv(){const[c,k]=cv2(512,512),r=sdr(77);for(let i=0;i<44;i++){const q=r(),R=q<.55?2.6+r()*3:q<.88?5+r()*7:12+r()*9,x=r()*512,y=r()*512;for(const a of[-512,0,512])for(const b of[-512,0,512]){if(x+a+R<0||x+a-R>512||y+b+R<0||y+b-R>512)continue;const g=k.createRadialGradient(x+a,y+b,0,x+a,y+b,R);for(let j=0;j<=6;j++){const t=j/6,v=Math.round(255*Math.sqrt(1-t*t));g.addColorStop(t,`rgb(${v},${v},${v})`)}k.fillStyle=g;k.beginPath();k.arc(x+a,y+b,R,0,TAU);k.fill()}}return c}
// 封在玻璃里的金箔：一片一片，灰度不一样 = 歪的方向不一样
function foilCv(){const[c,k]=cv2(512,512),r=sdr(311);for(let i=0;i<150;i++){const R=2.5+Math.pow(r(),2.2)*17,x=r()*512,y=r()*512,n=5+Math.floor(r()*3),g=Math.round(95+160*r()),P=Array.from({length:n},(_,j)=>{const a=(j+r()*.7)/n*TAU,q=R*(.45+.75*r());return[Math.cos(a)*q,Math.sin(a)*q]});k.fillStyle=`rgb(${g},${g},${g})`;for(const a of[-512,0,512])for(const b of[-512,0,512]){if(x+a+R*1.3<0||x+a-R*1.3>512||y+b+R*1.3<0||y+b-R*1.3>512)continue;k.beginPath();P.forEach((p,j)=>k[j?'lineTo':'moveTo'](x+a+p[0],y+b+p[1]));k.closePath();k.fill()}}return c}
// 压力纹：从脚底往外爬的细线，一条分成两条，中间几圈断断续续的弧
function crkCv(){const[c,k]=cv2(768,768),r=sdr(97),C=384,go=(x,y,a,l,w,d)=>{k.lineWidth=w;k.beginPath();k.moveTo(x,y);const n=Math.max(3,Math.round(l/16));for(let i=0;i<n;i++){a+=(r()-.5)*.62;x+=Math.cos(a)*l/n;y+=Math.sin(a)*l/n;k.lineTo(x,y);if(d>0&&i>0&&r()<.34){k.stroke();go(x,y,a+(r()<.5?-1:1)*(.45+r()*.6),l*(.34+r()*.30),w*.66,d-1);k.lineWidth=w;k.beginPath();k.moveTo(x,y)}}k.stroke()};
 for(let i=0;i<9;i++){const a=(i+r()*.7)/9*TAU;go(C+Math.cos(a)*14,C+Math.sin(a)*14,a,300+r()*90,6.2,2)}for(let q=0;q<5;q++){const R=34+q*52;for(let i=0;i<4;i++){const a=r()*TAU,l=.25+r()*.5;k.lineWidth=2.6;k.beginPath();for(let j=0;j<=6;j++){const b=a+l*j/6,z=R*(1+.10*Math.sin(j*2.1+q));k[j?'lineTo':'moveTo'](C+Math.cos(b)*z,C+Math.sin(b)*z)}k.stroke()}}return c}
// 平台上面镶的金：双线边、四角卷云、正中间一圈一圈的团花。宽 4.2 深 2.3
function medCv(){const W=1536,H=840,[c,k]=cv2(W,H),X=W/2,Y=H/2,ring=(r,w)=>{k.lineWidth=w;k.beginPath();k.arc(X,Y,r,0,TAU);k.stroke()},rr=(q,r,w)=>{k.lineWidth=w;k.beginPath();k.moveTo(q+r,q);k.lineTo(W-q-r,q);k.arc(W-q,q,r,PI,PI/2,true);k.lineTo(W-q,H-q-r);k.arc(W-q,H-q,r,PI*1.5,PI,true);k.lineTo(q+r,H-q);k.arc(q,H-q,r,TAU,PI*1.5,true);k.lineTo(q,q+r);k.arc(q,q,r,PI/2,0,true);k.closePath();k.stroke()};
 k.lineWidth=16;k.strokeRect(26,26,W-52,H-52);rr(62,74,6);ring(318,14);ring(292,5);ring(214,5);ring(196,10);ring(84,8);
 for(let i=0;i<16;i++){k.save();k.translate(X,Y);k.rotate(i/16*TAU);for(const d of[1,-1]){k.save();k.scale(d,1);spiral(k,21,-253,16,1.35,1,PI,6);k.beginPath();k.moveTo(5,-253);k.bezierCurveTo(7,-276,0,-278,0,-278);k.lineWidth=6;k.stroke();k.restore()}k.restore()}
 for(let i=0;i<12;i++){k.save();k.translate(X,Y);k.rotate(i/12*TAU);k.lineWidth=7;k.beginPath();k.moveTo(0,-92);k.bezierCurveTo(-36,-122,-30,-160,0,-186);k.bezierCurveTo(30,-160,36,-122,0,-92);k.stroke();k.lineWidth=4;k.beginPath();k.moveTo(0,-112);k.lineTo(0,-160);k.stroke();k.restore()}
 for(let i=0;i<8;i++){k.save();k.translate(X,Y);k.rotate(i/8*TAU);k.beginPath();k.ellipse(0,-46,14,28,0,0,TAU);k.lineWidth=7;k.stroke();k.restore()}k.beginPath();k.arc(X,Y,14,0,TAU);k.fill();
 for(const[a,b]of[[1,1],[-1,1],[1,-1],[-1,-1]]){k.save();k.translate(X+a*(X-190),Y+b*(Y-170));k.scale(a,b);spiral(k,0,0,58,1.6,1,PI,12);spiral(k,-104,34,44,1.5,-1,0,10);spiral(k,34,-96,38,1.5,1,PI/2,9);k.lineWidth=10;k.beginPath();k.moveTo(-58,0);k.bezierCurveTo(-60,60,-150,96,-250,58);k.stroke();k.beginPath();k.moveTo(8,58);k.bezierCurveTo(70,40,84,-60,72,-128);k.stroke();k.restore()}return c}

// —— 上色 ——
const GF=`vec3(1.,.690,.262)`,OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// 两排灯笼照下来的光；离镜头远的蒙一层薄雾；快掉到云海的慢慢没进云里
const AIR=`uniform sampler2D uBk;uniform vec2 uPx;uniform vec4 uLk;
vec3 lan2(vec3 w,vec3 N){if(uLk.x<=0.)return vec3(0.);float o=0.,q=clamp((uLk.y-w.z)/1.62,0.,uLk.z),z=floor(min(q,uLk.z-1.));for(int i=0;i<4;i++){vec3 d=vec3(i<2?-uLk.w:uLk.w,.66,uLk.y-1.62*(z+float(i&1)))-w;float r=dot(d,d)+.06;o+=max(dot(N,d)*inversesqrt(r)*.85+.15,0.)/r;}return vec3(1.,.56,.22)*o*uLk.x*.085;}
// 宫门打开以后照过来的一大片光：(z, 多亮, 半宽, 高)
uniform vec4 uGd;vec3 gat(vec3 w,vec3 N){if(uGd.y<=.001)return vec3(0.);vec3 d=vec3(clamp(w.x*.5,-uGd.z,uGd.z),clamp(w.y+.5,.5,uGd.w),uGd.x)-w;float r=length(d);return vec3(1.,.585,.215)*uGd.y*max(dot(N,d)/r*.78+.22,0.)/(1.+r*r*.040);}
vec3 air(vec3 c,vec3 w){vec2 q=gl_FragCoord.xy*uPx;float d=length(uCam-w),h=1.-exp(-max(d-8.,0.)*.016);c*=mix(.38,1.,smoothstep(.7,2.7,d));c=mix(c,textureLod(uBk,q,4.).rgb,h);float y=smoothstep(-6.1,-7.7,w.y);if(y>0.)c=mix(c,textureLod(uBk,q,1.5).rgb*1.05,y);return c;}
`;
// 云海、山、天：先拍在一张小图上（三分之一大），很多东西都要用它：背景、玻璃透过去看到的、远处的雾
const FCL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uCam,uF,uR,uU;uniform vec4 uPj,uPf[4];uniform vec2 uWo;uniform float uT,uK,uStp,uGl;
float n1(float x,float s){return textureLod(uNz,vec2(x,s),0.).x*.60+textureLod(uNz,vec2(x*2.7,s+.31),0.).y*.28+textureLod(uNz,vec2(x*7.3,s+.63),0.).z*.12;}
// 云顶有多高 0..1（x），离云缝多近（y）：大团、一颗一颗鼓起来的小团，中间几条弯弯的缝
vec2 H(vec2 p,float l){vec2 w=uWo;float a=textureLod(uNz,p*.0105+w*.010,l).w,m=textureLod(uNz,p*.0076+w*.0072+vec2(a*.16,.31),2.6+l*.4).x,b=abs(textureLod(uNz,p*.031+w*.031+a*.06,l).y*2.-1.),d=abs(textureLod(uNz,p*.083+w*.090+b*.03,l).x*2.-1.);
 float q=abs(m-.5),wd=mix(.0045,.026,smoothstep(.60,.40,a)),h=(.24+.58*smoothstep(.26,.70,a)+b*.40+d*.17-.14)*mix(.03,1.,smoothstep(.15,1.6,q/wd)),g=exp(-q/wd*.70);
 for(int i=0;i<4;i++){if(uPf[i].w<=0.)continue;float r=length(p-uPf[i].xy),t=uPf[i].z;h+=uPf[i].w*(exp(-pow((r-t*2.3-.35)/.55,2.))*.55-exp(-r*r/(.5+t*t*3.))*.50);g+=uPf[i].w*exp(-r*r/(.6+t*t*2.))*.8;}return vec2(h,g);}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);const float Y0=-9.05,HT=2.35;const vec3 GD=vec3(1.,.50,.150);
 float e=d.y,az=atan(d.x,-d.z);vec3 fc=vec3(.0044,.0060,.0125)+GD*.0060*uGl,sky=mix(vec3(.0008,.0012,.0036),vec3(.0042,.0060,.0148),exp(-max(e,0.)*6.))+GD*(.050*exp(-max(e,0.)*26.)+.010*exp(-max(e,0.)*7.))*(.55+.45*cos(az))*uGl;
 vec3 c=sky;if(e<.30&&e>-.12){for(int i=0;i<3;i++){float f=float(i),r=.150-.040*f,h=r*(.26+1.15*pow(n1(az*(.17+.06*f)+f*.37,.13+f*.21),1.35)*1.55)-.012;float m=smoothstep(h+.0035,h-.0035,e),ft=clamp(1.-e/max(h+.004,.004),0.,1.);c=mix(c,mix(mix(vec3(.0036,.0050,.0112),vec3(.0010,.0014,.0034),f*.5),fc*1.25,ft*ft*.9),m);}}
 // 云海
 if(e<-.004){float t0=max((Y0+HT-uCam.y)/e,0.),t1=(Y0-uCam.y)/e,far=t0;t1=min(t1,t0+min(15.,3.+t0*.55));if(uCam.y<Y0+HT)t0=0.;float n=uStp,j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),st=(t1-t0)/n,T=1.,l=clamp(log2(max(t0,1.)*.055),0.,4.);vec3 a=vec3(0.);
  for(float i=0.;i<n;i++){float t=t0+(i+j)*st;vec3 p=uCam+d*t;float v=(p.y-Y0)/HT;vec2 h=H(p.xz,l);float k=(h.x-v)*8.;if(k<=0.)continue;float al=1.-exp(-k*st*2.6);
   float h2=H(p.xz+vec2(-.62,-.34),l+.5).x,lt=clamp(.30+(h.x-h2)*3.4,0.,1.);
   vec3 s=GD*vec3(1.,.82,.52)*(.80*exp(-v*8.5)*smoothstep(.0,.35,h.y)+.22*h.y*h.y*exp(-v*2.4))*uGl+mix(vec3(.0014,.0021,.0054),vec3(.066,.082,.128),lt*lt*lt)*(.12+.88*smoothstep(.10,.90,v));a+=s*al*T;T*=1.-al;if(T<.02)break;}
  vec2 fp=(uCam+d*t1).xz;float fn=textureLod(uNz,fp*.031+uWo*.02,l).w*.6+textureLod(uNz,fp*.094-uWo*.03,l).w*.4;a+=T*GD*vec3(1.,.86,.62)*(.10+1.05*smoothstep(.30,.72,fn))*(.62+.30*exp(-far*.03))*uGl;
  float fg=1.-exp(-max(far-11.,0.)*.026);c=mix(a,fc,max(fg,smoothstep(-.05,-.004,e)));}
 o=vec4(max(c,0.)*uK,1.);}`;
// 把那张小图铺到画面上：九点抹平，天上补几颗很小的星
const FBG=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uNz;uniform vec2 uP,uWo;uniform float uP2;uniform vec3 uCam,uF,uR,uU;uniform vec4 uPj;uniform float uK,uT;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(uS,u+vec2(x,y)*uP*.85).rgb*(2.-abs(float(x)))*(2.-abs(float(y)));c/=16.;
 vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);
 // 往下看：小图放大会糊，再加一层细细的云丝
 if(d.y<-.10){float t=(-7.75-uCam.y)/d.y;if(t>0.){vec2 p=(uCam+d*t).xz,w=uWo;float l=log2(max(t*uP2/.0040,1.)),a=textureLod(uNz,p*.215+w*.2,l).w,b=textureLod(uNz,p*.56+w*.47+a*.10,l+1.4).y;float e=textureLod(uNz,p*1.31-w*.3+b*.12,l+2.2).w,k=(a-.5)*1.7+(b-.5)*.85+(e-.5)*.75;c*=clamp(1.+k*smoothstep(.10,.34,-d.y)*exp(-max(t-9.,0.)*.09),.30,1.8);}}
 if(d.y>.06){vec2 p=vec2(atan(d.x,-d.z),d.y)*46.,i=floor(p),f=fract(p)-.5;float h=h21(i+7.3),s=h21(i*1.7+3.1);vec2 g=(vec2(h21(i+2.2),h21(i+9.7))-.5)*.7;c+=vec3(.85,.90,1.)*exp(-dot(f-g,f-g)*(260.+900.*s))*step(.80,h)*(.10+.5*s*s)*(.75+.25*sin(uT*(1.+2.*s)+h*40.))*smoothstep(.06,.22,d.y);}
 o=vec4(c*uK,1.);}`;

// —— 架子、柱子、灯笼、平台、宫门、琉璃块的金框：一份模型很多个。aD 位置、大小；aE = (转角, 前后晃, 左右晃, 多亮)；aF = (第几种, 种子, 0, 0) ——
const VS0=f=>HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE,aF;uniform mat4 uVP,uSM;uniform float uMir;uniform vec3 uPv;${f?'':'out vec3 vL,vW,vS,vN;out vec4 vC;flat out vec4 vK;flat out mat3 vR;'}
mat3 rt(vec3 a){float c=cos(a.x),s=sin(a.x),e=cos(a.y),f=sin(a.y),g=cos(a.z),h=sin(a.z);return mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,e,f,0.,-f,e)*mat3(g,h,0.,-h,g,0.,0.,0.,1.);}
void main(){mat3 M=rt(aE.xyz);vec3 w=aD.xyz+M*((aP-uPv)*aD.w);${f?'':'vL=aP;vW=w;vN=M*aN;vC=aC;vK=vec4(aE.w,aF.xyz);vR=M;vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;'}gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.);}`;
const FSO=HEAD+ENV+SHD+GLD+TW+AIR+`in vec3 vL,vW,vS,vN;in vec4 vC;flat in vec4 vK;flat in mat3 vR;out vec4 o;uniform float uKd,uMir;uniform sampler2D uBd,uMd,uRf;uniform vec4 uFt[8];
const vec3 GCL[5]=vec3[5](vec3(.02,.42,.20),vec3(.95,.42,.05),vec3(.02,.13,.62),vec3(.30,.06,.60),vec3(.62,.74,.86));
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 B=N*vR,w3=trw(B),c;float A=vC.w,nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vC.z+.5);vec3 f1=tri(vL*2.1,w3)-.5,f2=trs(vL*.7,w3);
 float ft=1.;for(int i=0;i<8;i++){if(uFt[i].w<=0.)continue;vec2 e=vW.xz-uFt[i].xz;float h=max(uFt[i].y-vW.y,0.);ft*=1.-.80*exp(-dot(e,e)/(uFt[i].w*(1.+h*3.)))*exp(-h*2.6)*step(vW.y,uFt[i].y+.05);}
 float bq=vC.y<-8.?vC.x:0.;   // 雕刻的档案带着凹凸：沟里暗、棱上亮
 if(m==1||m==9){ // 金：9 有云纹
  float cx=0.;if(m==9){vec4 z=texture(uBd,vC.xy);vec3 T=normalize(cross(abs(B.y)>.6?vec3(0.,0.,1.):vec3(0.,1.,0.),B)+1e-4),U=cross(B,T);if(uKd>.5&&uKd<1.5){T=normalize(vec3(-vL.z,0.,vL.x)+vec3(1e-4));if(abs(vL.x)/.72>abs(vL.z)/.66)T=vec3(0.,0.,sign(vL.x));else T=vec3(-sign(vL.z),0.,0.);U=cross(B,T);}
    N=normalize(N-(vR*T*(z.x*2.-1.)-vR*U*(z.y*2.-1.))*.95);A*=mix(.42,1.,z.z);cx=z.z;}
  N=normalize(N+f2*.035+f1*.018);vec3 F0=vec3(1.,.672,.235);float pat=clamp((1.-A)*1.1+(m==9?(1.-cx)*.35:0.)+max(-bq,0.)*1.05,0.,1.);F0=mix(F0,F0*vec3(.22,.12,.055),pat);c=gold(N,V,vW,vS,F0,mix(.16,.42,pat),A,1.6);vec3 l=lan2(vW,N);c*=1.+.40*max(bq,0.);c+=F0*(l*(.55+1.6*pow(nv,3.))+gat(vW,N)*.85)*A;
  if(uKd>.5&&uKd<1.5){float in0=smoothstep(.040,.062,.72-max(abs(vL.x),abs(vL.z)+.06));c+=mix(GCL[int(vK.y+.5)],vec3(1.,.54,.15),.94)*vK.x*(in0*1.1+.14*smoothstep(-.17,.0,vL.y));}}
 else if(m==0||m==4){ // 黑漆
  Sf s;s.alb=m==4?vec3(.052,.026,.0135)*(.75+.5*texture(uNz,vec2(vL.x*2.3,vL.y*.11)).w):vec3(.0125,.0085,.0072);s.alb*=(.7+.6*tw(vL*vec3(1.1,.4,1.1),w3))*(1.-.55*max(-bq,0.));s.F0=vec3(.05);s.em=vec3(0.);s.N=normalize(N+f2*.05);s.ro=.13;s.ao=A;c=lit(s,vW,vS,1.6)+s.alb*(lan2(vW,N)*3.+gat(vW,N)*4.);}
 else if(m==2){c=vec3(.004,.003,.0026)*uAmb+.03*env(reflect(-V,N),.3);}
 else if(m==3){ // 琉璃瓦
  vec3 al=mix(vec3(.018,.19,.125),vec3(.010,.105,.090),tw(vL*1.3,w3));Sf s;s.alb=al;s.F0=vec3(.06);s.em=vec3(0.);s.N=normalize(N+f1*.06);s.ro=.12;s.ao=A;c=lit(s,vW,vS,1.6)+al*lan2(vW,N)*1.2;}
 else if(m==5){ // 灯罩：绢一样的琉璃，里面点着灯
  float n=tw(vL*3.,w3),k=vK.x,y=vL.y*2.;float h=(.22+.92*pow(nv,1.7))*(1.-.42*y)*(.82+.36*n)*mix(.5,1.,A);c=(vec3(1.,.300,.040)*h*.95+vec3(1.,.60,.190)*pow(h,3.)*.80)*k+vec3(.06,.024,.008)*uAmb+(.045+.9*fr)*env(reflect(-V,N),.05)*1.3;}
 else if(m==6){float n=texture(uNz,vec2(atan(vL.x,vL.z)*1.1,vL.y*.35)).x;vec3 F0=vec3(1.,.60,.20);c=F0*(env(reflect(-V,normalize(N+vec3((n-.5)*1.4,0.,0.)*.8)),.5)*.7+uKeyC*max(dot(N,uKey),0.)*.12+.03*uAmb)*(.4+1.1*n)*A+F0*lan2(vW,N)*.6+vec3(1.,.42,.10)*vK.x*.10*smoothstep(-.6,-.2,vL.y);}
 else{ // 平台：7 旁边的石头 8 上面的黑玉，镶金线，亮得照得出人
  float g=0.;vec4 z=vec4(.5,.5,0.,0.);if(m==8){vec2 q=vec2(vL.x/4.2+.5,.5+vL.z/2.3);z=texture(uMd,q);g=smoothstep(.35,.62,z.z);}else{vec4 b=texture(uBd,vC.xy);g=step(.02,vC.y)*step(vC.y,.98)*smoothstep(.35,.62,b.z);z=vec4(b.xyz,b.w);}
  float n=tw(vL*.55+.3,w3),n2=tw(vL*2.1,w3),ve=smoothstep(.030,.004,abs(tw(vL*.38+.11,w3)-.5+(n2-.5)*.10))*smoothstep(.45,.62,n);vec3 al=mix(vec3(.0125,.0115,.0125),vec3(.034,.031,.031),smoothstep(.35,.7,n))+vec3(.24,.19,.13)*ve*.5;
  vec3 Nn=m==8?normalize(N+vec3(-(z.x*2.-1.),0.,(z.y*2.-1.))*.32*(1.-smoothstep(.2,.5,abs(z.z-.5))*.6)+f2*.012):normalize(N+f1*.05),R=reflect(-V,Nn);nv=max(dot(Nn,V),.03);fr=pow(1.-nv,5.);float nl=max(dot(Nn,uKey),0.),sh=shadow(vS,.0015,2.6);
  vec4 rf=vec4(0.);if(m==8&&uMir>0.)rf=textureLod(uRf,gl_FragCoord.xy*uPx+Nn.xz*vec2(.06,-.06),mix(.6,2.4,g));vec3 rl=rf.rgb+env(R,.03)*(1.-rf.a);
  vec3 ld=lan2(vW,Nn)+gat(vW,Nn)*1.2;c=al*(uKeyC*nl*sh*.30+vec3(.16,.15,.17)*uAmb*A+dif(vW,Nn)+ld*1.6)*ft+(.055+.94*fr)*rl*1.45*mix(ft,1.,.35)+uKeyC*sh*nl*min(ggx(max(dot(Nn,normalize(V+uKey)),0.),.10),20.)*.010;
  if(g>.003){vec3 F0=vec3(1.,.655,.225);vec3 Ng=normalize(N+(m==8?vec3(-(z.x*2.-1.),0.,(z.y*2.-1.)):vec3(0.))*.75+f1*.05);vec3 cg=F0*(rf.rgb*.85+env(reflect(-V,Ng),.16)*(1.-rf.a*.8)*1.05+uKeyC*max(dot(Ng,uKey),0.)*sh*(.10+ggx(max(dot(Ng,normalize(V+uKey)),0.),.30)*.10)+ld*.75+dif(vW,Ng)*.5)*mix(ft,1.,.2)*A;c=mix(c,cg,g);}
  if(m==7)c*=mix(.10,1.,smoothstep(-5.,-.3,vW.y));}
 if(uMir>0.)c=air(c,vW);o=vec4(keep(c)*uDim,1.);}`;

// —— 琉璃 ——
// 一整块：aD 位置、大小；aE 转向；aF = (第几色, 里面多亮, 压力纹爬到哪里, 种子)。碎片：uPc 每片两格（位置＋大小、转向），aC.xy 是这片在原来那块上的中心
const GVO=`out vec3 vL,vW,vS,vN;flat out vec4 vK;flat out mat3 vR;flat out vec3 vM;`,GVM=`mat3 qm(vec4 q){vec3 a=q.xyz*2.,b=q.xyz*a;float xy=q.x*a.y,xz=q.x*a.z,yz=q.y*a.z;vec3 w=q.w*a;return mat3(1.-b.y-b.z,xy+w.z,xz-w.y,xy-w.z,1.-b.x-b.z,yz+w.x,xz+w.y,yz-w.x,1.-b.x-b.y);}`;
const VGL=f=>HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE,aF;uniform mat4 uVP,uSM;${f?'':GVO}${GVM}
void main(){mat3 M=qm(aE);vec3 w=aD.xyz+M*(aP*aD.w);${f?'':'vL=aP+vec3(aC.x,0.,aC.y);vW=w;vN=M*aN;vR=M;vK=aF;vM=vec3(aC.z,aC.w,aD.w);vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;'}gl_Position=uVP*vec4(w,1.);}`;
const NPC=40,VGS=f=>HEAD+`in vec3 aP,aN;in vec4 aC;uniform mat4 uVP,uSM;uniform vec4 uPc[${NPC*2}],uKk;${f?'':GVO}${GVM}
void main(){float j=floor(aC.z/8.+.001);int i=int(j+.5)*2;mat3 M=qm(uPc[i+1]);vec3 w=uPc[i].xyz+M*(aP*uPc[i].w);${f?'':'vL=aP+vec3(aC.x,0.,aC.y);vW=w;vN=M*aN;vR=M;vK=uKk;vM=vec3(aC.z-j*8.,aC.w,2.);vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;'}gl_Position=uVP*vec4(w,1.);}`;
const FGL=HEAD+ENV+SHD+TW+AIR+`in vec3 vL,vW,vS,vN;flat in vec4 vK;flat in mat3 vR;flat in vec3 vM;out vec4 o;uniform sampler2D uUn,uRf,uBb,uCk,uFo,uMd;uniform vec3 uX,uY;uniform vec4 uFt[8];uniform float uHi;
const vec3 TC[5]=vec3[5](vec3(.008,.300,.115),vec3(.840,.255,.014),vec3(.008,.070,.500),vec3(.135,.020,.400),vec3(.330,.500,.700));
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 v=V*vR,n=N*vR;int k=int(vK.x+.5);vec3 tc=TC[k],t1=pow(tc,vec3(.60)),t2=pow(tc,vec3(.82));float sd=vK.w*.37,pc=step(1.5,vM.z);bool brk=vM.x>.5;const vec2 HS=vec2(.665,.605);vec2 uv=gl_FragCoord.xy*uPx;
 // 上面微微鼓起来，靠边圆下去；浇出来的玻璃不会完全平
 if(!brk&&abs(n.y)>.5){vec2 e=HS-abs(vL.xz);n.xz+=sign(vL.xz)*(1.-smoothstep(.0,.055,e))*.75*(1.-pc);n.xz+=(texture(uNz,vL.xz*.42+sd).xy-.5)*.070;n=normalize(n);}
 else if(brk){vec3 w=trw(n);n=normalize(n+(tri(vL*2.6+sd,w)-.5)*.75+(tri(vL*7.+sd,w)-.5)*.35);}N=vR*n;
 float nv=max(dot(n,v),.04),fr=pow(1.-nv,5.);vec3 T=refract(-v,n,.66);if(dot(T,T)<.1)T=-v;
 // 光走进去，从哪里出来：底下，还是碰到旁边（碰到旁边就是看到那条特别亮的边）
 float tb=max((T.y<0.?vL.y+.16:-vL.y)/max(abs(T.y),.06),.012);vec2 tz=vec2(abs(T.x)<1e-3?1e-3:T.x,abs(T.z)<1e-3?1e-3:T.z),q2=(sign(tz)*HS-vL.xz)/tz;float ts=pc>.5?9.:max(min(q2.x,q2.y),0.),t=min(min(tb,ts),pc>.5?.30:3.),hs=smoothstep(-.006,.006,tb-ts);
 vec3 P1=vL+T*t*.30,P2=vL+T*t*.78,Q=vL+T*t;
 // 流纹：两层，深浅不一样，像颜料在水里拉开
 vec2 wp=(texture(uNz,P1.xz*.19+sd).xy-.5)*.75;float ca=cos(sd*9.),sa=sin(sd*9.);mat2 r2=mat2(ca,sa,-sa,ca);float f1=texture(uNz,(r2*P1.xz+wp)*vec2(.50,.13)+sd).w,f2=texture(uNz,(r2*P2.xz-wp*.8)*vec2(.42,.11)-sd*1.7).w,sw=smoothstep(.32,.68,f1*.5+f2*.5),dn=mix(.40,2.0,sw),vn2=smoothstep(.034,.002,abs(f2-.52))*.9+smoothstep(.020,.001,abs(f1-.47))*.45;
 vec3 tr=pow(tc,vec3(min(t/.16,4.)*.38*dn)),dv=vR*T+V;vec2 of=vec2(dot(uX,dv),dot(uY,dv))*.20+(texture(uNz,Q.xz*.9+sd).xy-.5)*.06;vec3 bg=max(textureLod(uUn,uv+of,1.).rgb,0.),gw=max(textureLod(uBk,uv+of,4.6).rgb,0.);{float ds=k==3?.88:.50;bg=mix(bg,vec3(dot(bg,vec3(.42,.46,.12))),ds);gw=mix(gw,vec3(dot(gw,vec3(.42,.46,.12))),ds*.8);bg/=1.+dot(bg,vec3(.35,.5,.15))*(k==4?7.5:3.2);}
 float nl=max(dot(N,uKey),0.),sh=shadow(vS,.0018,2.4),ft=1.;for(int i=0;i<8;i++){if(uFt[i].w<=0.)continue;vec2 e=vW.xz-uFt[i].xz;float h=max(uFt[i].y-vW.y,0.);ft*=1.-.62*exp(-dot(e,e)/(uFt[i].w*(1.+h*3.)))*exp(-h*2.6);}
 vec3 la=lan2(vW,vec3(0.,1.,0.))+gat(vW,vec3(0.,1.,0.))*1.5,df=dif(vW,N*.3),Lb=gw*1.2+vec3(.034,.040,.056)*uAmb+uKeyC*mix(.30,1.,sh)*.024*ft+la*.34+df*1.5;
 float edq=min(HS.x-abs(Q.x),HS.y-abs(Q.z)),eg=exp(-max(edq,0.)*9.)*(1.-pc);
 vec3 c=bg*tr*1.6+t2*Lb*(1.-exp(-t*7.))*(.20+.80*(1.-sw))+t1*Lb*(vn2*.65+eg*.70);
 // 旁边那一条：玻璃的断面把四周的光都收在一起
 c=mix(c,t1*(Lb*2.3+vec3(.010))*(.35+.95*smoothstep(-.16,.0,Q.y))+vec3(1.,.60,.20)*la*.30,hs);
 // 底面刻的团花：隔着玻璃看，镜头一动就错开
 float en=0.;vec2 ge=vec2(0.);if(pc<.5&&n.y>.5){vec4 z=texture(uMd,vec2(.5)+vec2(Q.x*.405,Q.z*.741));float ot=(1.-smoothstep(.485,.505,length(Q.xz)))*smoothstep(.02,.07,min(HS.x-abs(vL.x),HS.y-abs(vL.z)));en=smoothstep(.30,.60,z.z)*(1.-hs)*ot;vec2 g=(z.xy*2.-1.)*ot;ge=g;float e=dot(g,vec2(-.66,.66))*(1.-hs);c=c*(1.-.30*max(-e,0.)-.10*en)+t1*Lb*(en*.22+max(e,0.)*.85);}
 // 气泡：很少，深深浅浅
 float bs=0.;if(uHi>.5||pc>.5)for(int i=0;i<2;i++){float dp=.045+.060*float(i);vec3 p=vL+T*(dp/max(abs(T.y),.12));if(any(greaterThan(abs(p.xz),HS)))continue;vec4 z=texture(uBb,p.xz*(.90+.25*float(i))+sd*vec2(3.1,1.7)+float(i)*.37);float m=smoothstep(.10,.50,z.z);if(m<=.0)continue;vec2 g=(z.xy*2.-1.);float hi=pow(clamp(dot(g,vec2(-.75,.62))+.05,0.,1.),1.5),lo=pow(clamp(dot(g,vec2(.70,-.66))+.1,0.,1.),2.),ri=smoothstep(.25,.85,length(g));bs+=m*(hi*1.4+lo*.7+ri*.25)*(1.-.35*float(i));}
 c+=(pow(tc,vec3(.34))*Lb*2.0+vec3(.004))*bs;
 // 金箔：几小撮
 {vec3 p=vL+T*(.055/max(abs(T.y),.12));vec4 z=texture(uFo,p.xz*.72+sd*2.3);float a=smoothstep(.24,.34,z.z)*smoothstep(.52,.62,texture(uNz,p.xz*.31+sd*1.3).w)*step(abs(p.x),HS.x)*step(abs(p.z),HS.y)*(1.-hs);if(a>.01){float id=floor(z.z*24.);vec3 nf=normalize(vec3(fract(id*.618)-.5,1.05,fract(id*.377)-.5));c=mix(c,vec3(1.,.66,.24)*mix(vec3(1.),t1,.45)*(env(reflect(-V,vR*nf),.18)*1.0+Lb*.7+uKeyC*sh*.04+vec3(1.,.6,.25)*vK.y*.5),a*.85);}}
 // 亮起来：里面点了一盏灯，刻的花变成金的，边上一圈最亮
 if(vK.y>.002){vec2 g=(vL+T*t*.55).xz/HS;float rr=dot(g,g),h=exp(-rr*1.5);vec3 lc=k==4?vec3(.80,.52,.25):t2*1.35+vec3(1.,.46,.09)*(k==1?.40:.030);float eb=.72+.75*clamp(dot(vec2(0.)+ge,vec2(-.66,.66)),-.6,1.);c*=mix(vec3(1.),k==4?vec3(.66,.42,.19):vec3(.62,.52,.42),vK.y);c+=vK.y*(lc*(h*.40+.045)*(.30+1.20*(1.-sw))+vec3(1.,.60,.20)*pow(h,5.)*(k==2||k==3?.05:.16)+lc*bs*.4+vec3(1.,.62,.24)*vn2*h*.30);c=mix(c,vec3(1.,.50,.115)*.80,hs*.85*vK.y);{float ed=pow(clamp(eg*1.04,0.,1.),1.7)*vK.y*(1.-hs);c=c*mix(vec3(1.),vec3(.95,.60,.20),smoothstep(.0,.5,ed))*(1.-ed)*(1.-ed*.5)+vec3(1.,.50,.115)*ed*ed*(.70+.35*h)+vec3(1.,.70,.32)*pow(ed,5.)*.55;}c=mix(c,vec3(1.,.585,.165)*eb*(.95+1.0*h),en*.90*vK.y);}
 // 压力纹
 if(vK.z>.002){float rr=length(vL.xz)/.66,fn=vK.z*1.18-rr-(texture(uNz,vL.xz*.8+sd).w-.5)*.45,rv=smoothstep(0.,.16,fn);if(rv>0.){float a=texture(uCk,vL.xz*.70+.5).z,b=texture(uCk,(vL+T*(.07/max(abs(T.y),.15))).xz*.66+.5).z,e=exp(-max(fn-.02,0.)*9.);c+=(vec3(.90,.95,1.)*(smoothstep(.22,.62,a)*.80+smoothstep(.22,.62,b)*.34)*(.62+.9*e)+pow(tc,vec3(.4))*.05)*rv*smoothstep(0.,.10,vK.z);}}
 // 断口：亮的是棱，不是整面；里面还是深的
 if(brk){float cr=step(1.5,vM.x);vec3 dl=dif(vW,N);c=mix(c,t1*(Lb*1.5+dl*3.0+vec3(.006)),.45)+(vec3(.80,.90,1.)*(Lb*1.5+uKeyC*.035)+dl*3.0)*cr;}
 // 表面：照出人、灯笼、宫门
 vec3 R=reflect(-V,N);float F=.045+.955*fr;vec4 rf=pc<.5&&n.y>.5?textureLod(uRf,uv+n.xz*vec2(.055,-.055),.7):vec4(0.);
 c=c*(1.-F)*mix(1.,ft,.85)+F*((rf.rgb*1.75+env(R,.014)*(1.-rf.a)*mix(.62,1.75,max(pc,1.-step(.5,n.y))))+lan(vW,R,.06)*1.3)+uKeyC*sh*nl*min(ggx(max(dot(N,normalize(V+uKey)),0.),.085),30.)*.0135/(nv*.75+.25);
 c=air(c,vW);float mx=max(c.r,max(c.g,c.b));c/=1.+max(mx-1.5,0.)*.30;o=vec4(c*uDim,1.);}`;

// —— 小金人：每个零件一根骨头（uBn 每根三行），四张脸只显示一张 ——
const LCS='const vec3 LC[8]=vec3[8](vec3(.82,.43,.045),vec3(.012,.230,.095),vec3(.014,.100,.46),vec3(.200,.036,.37),vec3(.80,.205,.014),vec3(.66,.70,.76),vec3(.030,.34,.40),vec3(.78,.245,.34));';
const NBN=18,VMN=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD;uniform mat4 uVP,uSM;uniform vec4 uBn[${NBN*3}];uniform float uFc,uMir;${f?'':'out vec3 vL,vW,vS;centroid out vec3 vN;centroid out vec4 vC;flat out vec2 vM;flat out mat3 vR;'}
void main(){int b=int(aD.x*255.+.5)*3;float fc=floor(aD.y*255.+.5);vec4 q=vec4(aP,1.);vec3 w=vec3(dot(uBn[b],q),dot(uBn[b+1],q),dot(uBn[b+2],q));${f?'':`vec3 n=octd(aN);mat3 R=transpose(mat3(uBn[b].xyz,uBn[b+1].xyz,uBn[b+2].xyz));vL=aP;vW=w;vN=R*n;vR=R/length(R[0]);float k=floor(aC.y*255.+.5),mt=floor(k/32.);vM=vec2(mt,aD.x*255.);vC=vec4(aC.x,(k-mt*32.-16.)/15.,aC.z,aC.w);vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;`}gl_Position=fc>.5&&abs(fc-1.-uFc)>.5?vec4(2.,2.,2.,1.):uVP*vec4(w.x,w.y*uMir,w.z,1.);}`;
const FMN=HEAD+ENV+SHD+GLD+TW+AIR+`in vec3 vL,vW,vS;centroid in vec3 vN;centroid in vec4 vC;flat in vec2 vM;flat in mat3 vR;out vec4 o;uniform float uMir;uniform vec4 uMc;uniform vec4 uUl;uniform sampler2D uMd;
${LCS}
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 B=N*vR,w3=trw(B),c;float m=vM.x,A=vC.x,cc=clamp(-vC.y,0.,1.),cx=clamp(vC.y,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int k=int(uMc.x+.5);vec3 f1=tri(vL*2.7,w3)-.5,f2=trs(vL*.9,w3);float px=length(dFdx(vL))+length(dFdy(vL)),en=0.;
 // 棉袄上的暗花：一朵一朵的小团花，织在里面，带一点金线
 if(vC.z>.5&&m<.5){vec2 g=vM.y<.5?vec2(atan(vL.x,vL.z)*2.3873,vL.y*8.85):vL.xy*8.85;vec2 q=vec2(fract(g.x+.5*mod(floor(g.y),2.))-.5,fract(g.y)-.5);vec4 z=textureLod(uMd,.5+q*vec2(.452,.833),clamp(log2(px*5200.),0.,7.));en=smoothstep(.26,.58,z.z)*(1.-smoothstep(.006,.014,px))*mix(.35,1.,A);vec2 e=(z.xy*2.-1.)*en;N=normalize(N+(vM.y<.5?normalize(vR*vec3(vL.z,0.,-vL.x)):vR*vec3(1.,0.,0.))*e.x*.22+vR*vec3(0.,1.,0.)*e.y*.22);}
 float nl=max(dot(N,uKey),0.),sh=shadow(vS,.0014+.0022*(1.-nl),1.8);vec3 ul=vec3(1.,.62,.24)*uUl.x*exp(-max(vW.y-uUl.y,0.)*2.3)*max(-N.y*.62+.42,0.)*1.5,la=lan2(vW,N)+gat(vW,N)*.8,amb=mix(vec3(.170,.100,.052),vec3(.150,.150,.175),N.y*.5+.5)*uAmb;
 if(m<.5||m>1.5&&m<2.5||m>2.5&&m<4.5||m>5.5){ // 釉面瓷：0 衣服帽子 2 深色线 3 脸和手 4 腮红 6 嘴里
  float n=tw(vL*.8+uMc.x*.13,w3);vec3 al=m<.5?LC[k]*(.88+.24*n):m<2.5?vec3(.0085,.0055,.0050):m<3.5?vec3(.90,.775,.665):m<4.5?vec3(.86,.36,.29):vec3(.26,.020,.018);float pat=clamp(cc*1.0+.55*(1.-A)*(1.-A),0.,1.);al=mix(al,al*al*vec3(.9,.8,.75),pat*.7);al=mix(al,al*1.25+vec3(.105,.062,.012),en*.85);
  float wr=max((dot(N,uKey)+.30)/1.30,0.);wr*=wr;c=al*(uKeyC*(nl*mix(.06,1.,sh)*.20+wr*.050)+amb*A+dif(vW,N)*1.15+la*1.25+ul*1.35);
  if(m<.5)c+=pow(al,vec3(.7))*(env(R3(V,N),.5)*.16*A);
  vec3 R=reflect(-V,N);float so=clamp(pow(nv+A,exp2(-16.*.08-1.))-1.+A,0.,1.),F=.048+.952*fr;c=c*(1.-F)+F*(env(R,.012)*2.0*so+lan(vW,R,.07)*1.5+uKeyC*sh*nl*min(ggx(max(dot(N,normalize(V+uKey)),0.),.10),26.)*.16/(nv*.75+.25))*(1.-.7*pat)*(m>1.5&&m<2.5?mix(1.,.22,smoothstep(.10,.55,abs(vC.y))):1.);if(en>0.)c+=vec3(1.,.655,.225)*env(reflect(-V,N),.30)*en*.34;}
 else if(m<1.5){vec3 F0=vec3(1.,.672,.235);N=normalize(N+f2*.05+f1*.022);float pat=clamp(cc*1.10+.85*(1.-A)*(1.-A),0.,1.);F0=mix(F0,F0*vec3(.20,.110,.050),pat);c=gold(N,V,vW,vS,F0,mix(.15,.46,pat*.8),A,1.8)*(1.+.35*cx)+F0*(la*.8+ul*.9);}
 else{ // 毛边：一根一根短短的白毛，边上透光
  float n=tw(vL*7.,w3),n2=tw(vL*vec3(31.,17.,31.)+.3,w3),n3=tw(vL*vec3(53.,29.,53.)-.2,w3),hr=n2*.6+n3*.4;N=normalize(N+(tri(vL*19.,w3)-.5)*.95);float wr=max((dot(N,uKey)+.60)/1.60,0.);vec3 al=vec3(.97,.925,.855)*(.60+.72*hr)*mix(vec3(.70,.56,.44),vec3(1.),smoothstep(.15,.85,A));c=al*(uKeyC*wr*mix(.45,1.,sh)*.215+amb*1.35*mix(.6,1.,A)+dif(vW,N)*1.15+la*1.3+ul*1.3)+vec3(1.,.93,.80)*pow(1.-nv,1.8)*(.12*uAmb+.055*uKeyC*wr)*(.35+1.3*hr);}
 c*=pow(max(uMc.y,0.),1.2);c+=vec3(.045,.038,.032)*pow(1.-nv,3.)*(.5+.5*N.y)*(1.-smoothstep(0.,.6,uMc.y))*(m<.5?LC[k]*.8+.25:vec3(1.));
 if(uMir>0.)c=air(c,vW);o=vec4(keep(c)*uDim,1.);}`.replace('void main(){','vec3 R3(vec3 V,vec3 N){return reflect(-V,N);}\nvoid main(){');
// —— 倒影用的简单上色：糊糊的，看不出纹路，所以不算纹路和影子。桥面以下的不要（只有这里丢掉像素；上面真的那几个不丢，手机的显卡才会先挡后画） ——
const FR0=`float nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),nl=dot(N,uKey);vec3 R=reflect(-V,N),la=lan2(vW,N)+gat(vW,N),am=mix(vec3(.170,.100,.052),vec3(.150,.150,.175),N.y*.5+.5)*uAmb,c;`,
 FRS=HEAD+ENV+SHD+GLD+AIR+`in vec3 vL,vW,vN;in vec4 vC;flat in vec4 vK;out vec4 o;
void main(){if(vW.y<.004)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float A=vC.w,bq=vC.y<-8.?vC.x:0.;int m=int(vC.z+.5);${FR0}
 if(m==1||m==9){vec3 F0=vec3(1.,.672,.235);F0=mix(F0,F0*vec3(.22,.12,.055),clamp((1.-A)*1.1+max(-bq,0.)*1.05,0.,1.));c=F0*(env(R,.12)*A+lan(vW,R,.2)*2.*A+uKeyC*max(nl,0.)*.03+la*(.55+1.6*nv*nv*nv)*A);}
 else if(m==5){float h=(.22+.92*pow(nv,1.7))*(1.-.84*vL.y);c=(vec3(1.,.300,.040)*h*.95+vec3(1.,.60,.190)*pow(h,3.)*.80)*vK.x;}
 else if(m==6)c=vec3(1.,.60,.20)*(.05*uAmb+la*.6+uKeyC*max(nl,0.)*.10)*A+vec3(1.,.42,.10)*vK.x*.10*smoothstep(-.6,-.2,vL.y);
 else{vec3 al=m==3?vec3(.014,.150,.108):m==4?vec3(.052,.026,.0135):vec3(.0125,.0085,.0072);c=al*(uKeyC*max(nl,0.)*.32+am*A+dif(vW,N)+la*(m==3?1.2:3.))+(.05+.87*fr)*(env(R,.08)+lan(vW,R,.13)*2.1)*A;}
 o=vec4(keep(c)*uDim,1.);}`,
 FRM=HEAD+ENV+SHD+GLD+AIR+`in vec3 vW;centroid in vec3 vN;centroid in vec4 vC;flat in vec2 vM;out vec4 o;uniform vec4 uMc;${LCS}
void main(){if(vW.y<.002)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float m=vM.x,A=vC.x;${FR0}
 if(m>.5&&m<1.5)c=vec3(1.,.672,.235)*(env(R,.12)*A+uKeyC*max(nl,0.)*.03+la*.8);
 else{vec3 al=m<.5?LC[int(uMc.x+.5)]:m<2.5?vec3(.0085,.0055,.0050):m<3.5?vec3(.90,.775,.665):m<4.5?vec3(.86,.36,.29):m<5.5?vec3(.93,.885,.82):vec3(.26,.020,.018);float wr=max((nl+.30)/1.30,0.);wr*=wr;c=al*(uKeyC*(max(nl,0.)*.14+wr*.050)+am*A+dif(vW,N)*1.15+la*1.25);if(m<4.5)c+=(.048+.95*fr)*(env(R,.012)*2.+lan(vW,R,.07)*1.5)*A;}
 c*=pow(max(uMc.y,0.),1.2);o=vec4(keep(c)*uDim,1.);}`;

// —— 发光的面：0 宫门里的光 1 孔明灯。aD 位置、大小；aE = (宽, 高, 多亮, 种子) ——
const VGW=HEAD+`in vec2 aP;in vec4 aD,aE;uniform mat4 uVP;uniform vec3 uX,uY;uniform float uKd,uMir;out vec2 u;out vec3 vW;flat out vec4 vF;void main(){u=vec2(aP.x*2.-1.,aP.y);vF=aE;vec3 w=aD.xyz+(uKd<.5?vec3(u.x*aE.x,u.y*aE.y,0.):uX*u.x*aE.x+uY*(u.y*2.-1.)*aE.y);vW=w;gl_Position=uVP*vec4(w.x,w.y*uMir,w.z,1.);}`;
const FGW=HEAD+`in vec2 u;in vec3 vW;flat in vec4 vF;out vec4 o;uniform sampler2D uNz;uniform vec3 uCam;uniform float uKd,uT,uDim;
void main(){if(uKd<.5){ // 门里面：一条金殿，一个金框接一个金框退到很里面，尽头最亮。光线碰到哪里就画哪里
  vec3 d=normalize(vW-uCam);vec2 k=d.xy/max(-d.z,.2),S=vec2(vF.x,vF.y*.58),p=vec2(u.x*vF.x,(u.y-.42)*vF.y);k=vec2(abs(k.x)<1e-3?1e-3:k.x,abs(k.y)<1e-3?1e-3:k.y);float pw=length(vec2(fwidth(p.x),fwidth(p.y)))/S.x+.003,T=1.;vec2 zz=(sign(k)*S-p)/k;float zw=clamp(min(zz.x,zz.y),0.,7.);vec3 c=vec3(0.);
  vec2 hp=p+k*zw;bool fl=zz.y<zz.x&&k.y<0.;float ln=zz.y<zz.x?hp.x/S.x:hp.y/S.y,pn=smoothstep(.80,.84,abs(ln))*smoothstep(.93,.89,abs(ln));vec3 wc=vec3(1.,.43,.10)*(.035+.030*zw+.006*zw*zw)*(1.+.9*pn);if(fl)wc=wc*.6+vec3(1.,.56,.18)*exp(-hp.x*hp.x*5.)*(.06+.07*zw);
  for(int i=0;i<7;i++){float fi=float(i),z=.26+fi*.86,e;vec2 a=abs(p+k*z)/S;e=max(a.x,a.y);float cv=smoothstep(.86-pw,.86+pw,e);if(cv<=0.)continue;float g=clamp((e-.86)/.14,0.,1.),r=exp(-pow((g-.16)/.10,2.))+exp(-pow((g-.55)/.16,2.))*.55+exp(-pow((g-.92)/.07,2.))*.8,li=.30+.15*fi;
   vec3 fc=vec3(1.,.50,.125)*(.030+.42*r)*li+vec3(1.,.66,.27)*exp(-g*26.)*(.35+.22*fi);c+=T*cv*mix(fc,wc,smoothstep(1.-pw,1.+pw,e));T*=1.-cv;}
  vec2 q=p+k*6.3;float r=length(q*vec2(1.,.72));c+=T*(vec3(1.,.52,.145)*(.55+.55*exp(-r*r*.9))+vec3(1.,.72,.35)*exp(-r*r*4.2)*.62);float n=texture(uNz,vec2(u.x*.16+uT*.006,u.y*.22-uT*.012)).w;c=c*(.86+.28*n)+vec3(1.,.50,.14)*exp(-dot(p,p)*.55)*.10;o=vec4(c*vF.z*uDim,1.);}
 else{ // 孔明灯：上面宽下面窄的纸灯，火在底下，越上面越暗
  vec2 p=vec2(u.x,u.y*2.-1.);float w=mix(.40,.66,smoothstep(-.70,.30,p.y))*sqrt(max(1.-pow(max(p.y-.15,0.)/.62,2.),0.)),a=smoothstep(w+.10,w-.10,abs(p.x))*smoothstep(-.80,-.68,p.y);float h=mix(1.25,.42,smoothstep(-.7,.7,p.y))*(1.-.35*pow(abs(p.x)/max(w,.05),2.));vec3 c=(vec3(1.,.34,.060)*h+vec3(1.,.66,.26)*h*h*.55)*a+vec3(1.,.40,.10)*exp(-dot(p,p)*3.2)*.11*smoothstep(1.,.5,length(p));o=vec4(c*vF.z*uDim,0.);}}`;
const FS1=HEAD+`void main(){}`;
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
// ——— 给 4-game.js、5-ui.js 用的（说明在 画面.md） ———
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,4,9],tgt:[0,0,-3],fov:.7,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.12,fade:1,bl:.085,rad:0,rc:[.5,.5],ca:0,vig:.42,sat:1.06,ray:0,rayP:null,rayC:[1,.62,.26],wv:[0,0,0,0],wind:.12,dg:0,vp:null,rg:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const PX=.84,RZ=r=>-(2.05+(r-1)*1.62),cloudY=-7.5;let RN=9;
const PN=Array.from({length:13},()=>[0,1].map(()=>({on:0,st:0,lit:0,hot:0,dip:0,c:0})));
const MN=Array.from({length:8},(_,i)=>({on:false,p:[0,0,0],yaw:0,pit:0,rol:0,s:1,c:i,w:{stand:1,crouch:0,air:0,land:0,teeter:0,fall:0,cheer:0,sit:0},wob:0,look:[0,0],face:0,sq:0,lit:1,lo:0,t:i*1.7}));
const GT={open:0,lit:0},LK={k:1},CSEAT={on:false,p:[0,0,0]};
function setBridge(R){RN=R}
const LGC=[[.10,.95,.50],[1,.58,.16],[.16,.42,1],[.60,.26,1],[.80,.92,1]];   // 琉璃碎屑的颜色
// —— 一整块玻璃怎么裂：脚底下的小、外面的大。先撒点，再照最近的点切开 ——
const HX=.665,HZ=.605,TH=.16;
const clipP=(P,a,b,c)=>{const o=[];for(let i=0;i<P.length;i++){const p=P[i],q=P[(i+1)%P.length],d=a*p[0]+b*p[1]-c,e=a*q[0]+b*q[1]-c;if(d<=0)o.push(p);if(d<0&&e>0||d>0&&e<0){const t=d/(d-e);o.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])}}return o};
function cutPane(sd){const r=sdr(sd),S=[],ring=(k,n,j)=>{for(let i=0;i<n;i++){const a=(i+r()*j)/n*TAU,c=Math.cos(a),s=Math.sin(a),m=Math.max(Math.abs(c),Math.abs(s)),q=k*(.86+.28*r());S.push([c/mix(1,m,k*k)*q*HX,s/mix(1,m,k*k)*q*HZ])}};ring(.09,3,.8);ring(.27,6,.9);ring(.60,8,.9);ring(.96,11,.8);for(let i=0;i<7;i++)S.push([(r()*2-1)*HX*.8,(r()*2-1)*HZ*.8]);
 return S.map(([x,z])=>{let P=[[-HX,-HZ],[HX,-HZ],[HX,HZ],[-HX,HZ]];for(const[u,w]of S)if(u!==x||w!==z)P=clipP(P,u-x,w-z,(u*u+w*w-x*x-z*z)/2);if(P.length<3)return null;let A=0,cx=0,cz=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length],k=p[0]*q[1]-q[0]*p[1];A+=k;cx+=(p[0]+q[0])*k;cz+=(p[1]+q[1])*k});return{P,c:[cx/(3*A),cz/(3*A)],a:Math.abs(A/2)}}).filter(p=>p&&p.a>.002).slice(0,NPC)}
// 一片有厚度的玻璃：上下两面、断面、棱上一条细细的倒角。aC = (这片的中心 x, z, 材质＋8×第几片, 遮蔽)
function prism(M,P,cx,cz,j,y0,y1,bv,P2=P){const n=P.length,add=(p,y,N,m)=>M.vt([p[0]-cx,y,p[1]-cz],N,cx,cz,m+8*j,1),ins=A=>{const g=[0,1].map(k=>A.reduce((a,p)=>a+p[k]/n,0));return A.map(p=>{const d=[p[0]-g[0],p[1]-g[1]],l=Math.hypot(...d)||1,k=Math.max(.2,1-bv/l);return[g[0]+d[0]*k,g[1]+d[1]*k]})},q=ins(P),q2=ins(P2),g=[0,1].map(k=>P.reduce((a,p)=>a+p[k]/n,0));
 for(const[A,y,s]of[[q,y0,1],[q2,y1,-1]]){const b=A.map(p=>add(p,y,[0,s,0],0));for(let i=1;i<n-1;i++)M.i.push(b[0],b[i],b[i+1])}
 for(let i=0;i<n;i++){const k=(i+1)%n,a=P[i],b=P[k],a2=P2[i],b2=P2[k];let N=V3.x([b[0]-a[0],0,b[1]-a[1]],[(a2[0]+b2[0]-a[0]-b[0])/2,y1-y0,(a2[1]+b2[1]-a[1]-b[1])/2]);if(N[0]*((a[0]+b[0])/2-g[0])+N[2]*((a[1]+b[1])/2-g[1])<0)N=N.map(v=>-v);N=V3.nz(N);const u=V3.nz([N[0],N[1]+1,N[2]]),w=V3.nz([N[0],N[1]-1,N[2]]);M.q(add(q[i],y0,u,2),add(q[k],y0,u,2),add(a,y0-bv,u,2),add(b,y0-bv,u,2));M.q(add(a,y0-bv,N,1),add(b,y0-bv,N,1),add(a2,y1+bv,N,1),add(b2,y1+bv,N,1));M.q(add(a2,y1+bv,w,2),add(b2,y1+bv,w,2),add(q2[i],y1,w,2),add(q2[k],y1,w,2))}}
// 底下那一面：缩小、挪开一点，断口就是斜的
const slant=(P,r,lo,hi,sh)=>{const n=P.length,g=[0,1].map(k=>P.reduce((a,p)=>a+p[k]/n,0)),d=Math.sqrt(P.reduce((a,p)=>a+Math.hypot(p[0]-g[0],p[1]-g[1]),0)/n),o=[(r()-.5)*sh*d*.4,(r()-.5)*sh*d*.4];return P.map(p=>{const k=lo+(hi-lo)*r();return[g[0]+(p[0]-g[0])*k+o[0],g[1]+(p[1]-g[1])*k+o[1]]})};
// 破掉以后留在框上的那一圈尖牙
function teeth(sd){const M=new Mesh(),r=sdr(sd),E=[[[-HX,HZ],[1,0],HX*2,[0,-1]],[[HX,HZ],[0,-1],HZ*2,[-1,0]],[[HX,-HZ],[-1,0],HX*2,[0,1]],[[-HX,-HZ],[0,1],HZ*2,[1,0]]];for(const[o,d,L,n]of E){let x=0;while(x<L-.01){let w=.05+.17*r();if(x+w>L-.04)w=L-x;const k=r(),h=(k<.22?.035:k<.70?.09+.09*r():.20+.17*r())*Math.min(1,.4+w*4.5),t=x+w*(.18+.64*r()),e=.022*w,p=(s,y)=>[o[0]+d[0]*s+n[0]*y,o[1]+d[1]*s+n[1]*y];const P=[p(x,-.004),p(x+w,-.004),p(Math.min(L,t+e),h),p(Math.max(0,t-e),h*(.90+.08*r()))],kk=.45+.40*r(),P2=[P[0],P[1],p(Math.min(L,t+e+(r()-.5)*w*.3),h*kk),p(Math.max(0,t-e),h*kk*.94)];prism(M,P,P.reduce((a,q)=>a+q[0]/4,0),P.reduce((a,q)=>a+q[1]/4,0),0,-.002-.012*r(),-TH+.004+.03*r(),.005,P2);x+=w}}
 // 尖牙不会自己动：中心并回原来那一块的坐标
 for(let i=0;i<M.v.length;i+=10){M.v[i]+=M.v[i+6];M.v[i+2]+=M.v[i+7];M.v[i+6]=M.v[i+7]=0}return M}
// —— 炸碎：大块三十几片，碎粒七十几颗 ——
const CRS=[],CHP=[],PUF=[],WO=[0,0];let CHN=0;
const qEul=(a,b,c)=>Q.mul(Q.mul(Q.ax([0,1,0],a),Q.ax([1,0,0],b)),Q.ax([0,0,1],c));
function crash(r,s,x=1){if(!G.cut)return;const q=PN[r][s],k=(r*2+s)%G.cut.length,X=s?PX:-PX,Z=RZ(r),qt=calm.matches?.4:1,ey=V3.nz(V3.sub(V.eye,[X,0,Z]));if(CRS.length>1)CRS.shift();
 CRS.push({k,c:q.c,lit:0,t:0,sd:r*2+s,P:G.cut[k].map((p,i)=>{const d=[p.c[0]/HX,p.c[1]/HZ],l=Math.hypot(...d),big=p.a>.035,cam=l>.26&&Math.random()<.42*qt,v=[d[0]*R(1.5,3.6)*x+R(-.4,.4),l<.26?R(-2.2,-.4):R(.9,3.5)*x,d[1]*R(1.3,3.2)*x+R(-.4,.4)];if(cam){const e=R(2.4,5.6)*x;for(let j=0;j<3;j++)v[j]=v[j]*.55+ey[j]*e+R(-.8,.8)}return{p:[X+p.c[0],-.06*q.dip,Z+p.c[1]],q:[0,0,0,1],v,w:[0,1,2].map(()=>R(-1,1)*(big?4.2:8)),s:1,d:R(.10,.35)}})});
 for(let i=0;i<Math.round(96*qt);i++){if(CHP.length>=190)CHP.shift();const a=R(0,TAU),l=Math.sqrt(Math.random()),e=Math.random()<.38?R(1.8,6.5)*x:0,v=R(.8,4.6)*x;CHP.push({c:q.c,p:[X+Math.cos(a)*l*HX,R(-.12,.02),Z+Math.sin(a)*l*HZ],q:qEul(R(0,6),R(0,6),R(0,6)),v:[Math.cos(a)*v*l+ey[0]*e,R(-.6,4.4)*x+ey[1]*e,Math.sin(a)*v*l+ey[2]*e],w:[R(-14,14),R(-14,14),R(-14,14)],s:Math.pow(Math.random(),1.8)*.085+.022,sd:Math.random()*9,d:R(.2,.7)})}
 const gc=LGC[q.c];
 for(const[q,l]of[[.95,.75],[.55,.45]])emit({k:0,x:X,y:-.35,z:Z,s:q,c:[.62*qt,.32*qt,.10*qt],a:.55,L:l,fi:.03,fo:l*.8,dr:0,fl:-99});
 // 玻璃粉：闪一下就没有的小亮点，一条一条的细光
 for(let i=0;i<Math.round(90*qt);i++){const a=R(0,TAU),l=Math.sqrt(Math.random()),v=R(.5,4.2)*x,w=Math.random();emit({k:w<.55?0:3,x:X+Math.cos(a)*l*HX,y:R(-.15,.02),z:Z+Math.sin(a)*l*HZ,vx:Math.cos(a)*v*(.4+l*.6),vy:R(-.8,3.6)*x,vz:Math.sin(a)*v*(.4+l*.6),g:4.6,dr:1.0,s:w<.55?R(.008,.020):R(.006,.011),st:R(.8,1.8),c:gc.map(c=>mix(c,1,.45)*(w<.55?1.5:1.9)),L:R(.4,1.5),fi:.01,fo:.5,fl:-99})}
 for(let i=0;i<Math.round(8*qt);i++)emit({k:2,x:X+R(-.4,.4),y:R(-.3,0),z:Z+R(-.4,.4),vx:R(-.7,.7),vy:R(-.3,.7),vz:R(-.6,.6),dr:1.6,s:R(.18,.34),gr:R(.6,1.1),gd:1,c:gc.map(c=>.030+c*.035),a:.20,L:R(.6,1.3),fi:.05,fo:.9})}
// 掉进云里：一圈云往外翻起来，云面跟着凹下去再涌回来
function puff(p,x=1){if(PUF.length>3)PUF.shift();PUF.push({x:p[0],z:p[2],l:0,k:x});for(let i=0;i<30;i++){const a=(i+Math.random())/30*TAU,j=i%3,v=(j?R(2.3,3.6):R(1.2,2.0))*x;emit({k:6,x:p[0]+Math.cos(a)*.42,y:p[1]+R(-.30,-.05),z:p[2]+Math.sin(a)*.42,vx:Math.cos(a)*v,vy:(j?R(1.5,2.9):R(.4,1.0))*x,vz:Math.sin(a)*v,dr:1.35,g:2.2,s:R(.15,.30),gr:R(.45,.85),gd:.9,c:[1,1,1],a:.88,L:R(1.0,1.8),fi:.05,fo:.9,fl:-99})}
 for(let i=0;i<8;i++){const q=i/7;emit({k:6,x:p[0]+R(-.14,.14),y:p[1]+R(-.2,0),z:p[2]+R(-.14,.14),vx:R(-.35,.35),vy:mix(1.6,4.6,q)*x,vz:R(-.35,.35),dr:1.1,g:3.4,s:mix(.30,.15,q),gr:R(.30,.55),gd:1,c:[1.12,1.08,1],a:.9,L:R(.9,1.5),fi:.04,fo:.7,fl:-99})}
 emit({k:0,x:p[0],y:p[1]-.2,z:p[2],s:1.5,c:[.55,.27,.08],a:.5,L:.9,fi:.04,fo:.75,dr:0,fl:-99});
 for(let i=0;i<30;i++){const a=R(0,TAU),v=R(.8,3.4)*x;emit({k:0,x:p[0]+Math.cos(a)*.3,y:p[1]+.1,z:p[2]+Math.sin(a)*.3,vx:Math.cos(a)*v,vy:R(1.4,4.4)*x,vz:Math.sin(a)*v,g:3,dr:.9,s:R(.014,.030),c:[1.4,.86,.32],L:R(.6,1.5),fo:.6,fl:-99})}}
function sweep(){CRS.length=CHP.length=PUF.length=0}
const spin=(s,dt)=>{const h=dt*.5,[a,b,c,d]=s.q,[x,y,z]=s.w,p=a+h*(x*d+y*c-z*b),q=b+h*(y*d+z*a-x*c),r=c+h*(z*d+x*b-y*a),t=d-h*(x*a+y*b+z*c),l=1/Math.sqrt(p*p+q*q+r*r+t*t);s.q=[p*l,q*l,r*l,t*l]},movS=(s,dt)=>{const f=Math.exp(-s.d*dt);s.v[0]*=f;s.v[2]*=f;s.v[1]=s.v[1]*f-7.2*dt;for(let j=0;j<3;j++)s.p[j]+=s.v[j]*dt;spin(s,dt);return s.p[1]<cloudY-.5};
let WND=0;
function stepG(dt){if(!(dt>0))return;for(const m of MN)if(m.on)m.t+=dt;for(let i=CRS.length-1;i>=0;i--){const c=CRS[i];c.t+=dt;let n=0;for(const s of c.P)if(s.s>0){if(movS(s,dt))s.s=0;else n++}if(!n)CRS.splice(i,1)}for(let i=CHP.length-1;i>=0;i--)if(movS(CHP[i],dt))CHP.splice(i,1);for(let i=PUF.length-1;i>=0;i--)if((PUF[i].l+=dt)>3.2)PUF.splice(i,1);
 // 风大：一条一条的细线横着飞过去
 WND+=dt*Math.max(0,V.wind-.32)*46;while(WND>1){WND--;const e=V.tgt;emit({k:3,x:e[0]-R(1.5,5),y:e[1]+R(-1.4,2.8),z:e[2]+R(-3,3.4),vx:R(7,13)*Math.min(1.2,.5+V.wind*.6),vy:R(-.3,.5),vz:R(-.4,.4),dr:.05,s:R(.0035,.007),st:26,c:[.75,.72,.66],a:.34,L:R(.35,.7),fi:.12,fo:.25,fl:-99})}}
// —— 小金人的姿势：每种姿势每个关节转多少（弧度），按 w 的比例混在一起 ——
// by 身体高低 bx 身体前倾 hx 头低 ar 手往旁边抬 as 手往前 fb 手肘弯 lx 腿往前 lz 腿打开 ft 脚尖
const POSE={stand:{by:0,bx:0,hx:0,ar:.16,as:.05,fb:.28,lx:0,lz:.02,ft:0},crouch:{by:-.075,bx:.34,hx:-.20,ar:.40,as:-.80,fb:.30,lx:.55,lz:.10,ft:-.50},air:{by:.01,bx:-.05,hx:-.12,ar:2.05,as:.30,fb:.45,lx:.80,lz:.20,ft:.40},land:{by:-.085,bx:.24,hx:.04,ar:1.10,as:.12,fb:.45,lx:.45,lz:.20,ft:-.42},teeter:{by:0,bx:.02,hx:0,ar:1.42,as:.05,fb:.18,lx:0,lz:.10,ft:0},fall:{by:0,bx:-.12,hx:-.28,ar:1.85,as:.20,fb:.45,lx:.35,lz:.42,ft:.30},cheer:{by:0,bx:-.07,hx:-.18,ar:2.06,as:.22,fb:.42,lx:0,lz:.07,ft:0},sit:{by:-.15,bx:-.05,hx:.08,ar:.46,as:.38,fb:.55,lx:1.42,lz:.24,ft:-.05}},PK=['by','bx','hx','ar','as','fb','lx','lz','ft'];
const MST=Array.from({length:8},()=>({p:null,v:[0,0,0],t:-1,B:new Float32Array(NBN*12)}));
function bones(i,dt){const m=MN[i],k=MST[i],J=G.man.J,o={};for(const n of PK)o[n]=0;let W=0;for(const n in POSE){const w=m.w[n]||0;if(!w)continue;W+=w;for(const q of PK)o[q]+=POSE[n][q]*w}if(W>0)for(const q of PK)o[q]/=W;
 // 走多快：腰带、帽尾跟着往后飘
 if(!k.p||dt<=0||Math.hypot(m.p[0]-k.p[0],m.p[1]-k.p[1],m.p[2]-k.p[2])>1.2)k.v=[0,0,0];else{const e=1-Math.exp(-dt*9);for(let j=0;j<3;j++)k.v[j]+=((m.p[j]-k.p[j])/Math.max(dt,.004)-k.v[j])*e}k.p=m.p.slice();
 const t=m.t,f=m.w.fall||0,ch=m.w.cheer||0,tt=clamp((m.w.teeter||0)*.9+m.wob*.75),S=Math.sin,rt=tt*.13*S(t*6.6)+tt*.05*S(t*11.3+1),wd=clamp(V.wind,0,1.5),fw=k.v[0]*S(m.yaw)+k.v[2]*Math.cos(m.yaw),sq=clamp(m.sq,-.4,.4),h=.55*m.s*clamp(f);
 const M0=M4.chain(M4.T(m.p[0],m.p[1]+h,m.p[2]),M4.Z(m.rol+rt),M4.Y(m.yaw),M4.X(m.pit),M4.T(0,-h,0),M4.S(m.s*(1-sq*.45),m.s*(1+sq),m.s*(1-sq*.45))),X={};
 const jt=(n,pa,...R)=>{const j=J[n];if(!j){X[n]=X[pa]||M0;return X[n]}const p=j.pv;return X[n]=M4.chain(X[pa]||M0,M4.T(p[0],p[1],p[2]),...R,M4.T(-p[0],-p[1],-p[2]))};
 {const j=J.body,p=j?j.pv:[0,.2,0];X.body=M4.chain(M0,M4.T(p[0],p[1]+o.by+.004*S(t*2.3),p[2]),M4.X(o.bx+tt*.05*S(t*5.1)),M4.Z(-rt*.5+f*.12*S(t*11)),M4.T(-p[0],-p[1],-p[2]))}
 jt('head','body',M4.Y(m.look[0]),M4.X(m.look[1]+o.hx-o.bx*.5),M4.Z(.025*S(t*1.4)-rt*.9+f*.14*S(t*12+1)));
 for(const s of['L','R']){const a=J['arm'+s],e=a?Math.sign(a.pv[0])||1:1,q=e>0?0:2.1,ar=o.ar+f*.55*S(t*15+q*1.7)+tt*.32*S(t*6.6+(e>0?0:PI))+ch*.20*S(t*9+q),as=o.as+f*.85*S(t*13+q*2.3)+ch*.14*S(t*9+q+1);jt('arm'+s,'body',M4.Z(e*ar),M4.X(-as));jt('fore'+s,'arm'+s,M4.X(-o.fb-f*.4*S(t*17+q)));
  jt('leg'+s,'body',M4.Z(e*(o.lz+tt*.05)),M4.X(-o.lx-f*.70*S(t*14+(e>0?0:PI))));jt('foot'+s,'leg'+s,M4.X(-o.ft+f*.4*S(t*14+q)))}
 // 腰带两条、帽后的小尾巴
 const lf=clamp(.10+wd*.62+Math.max(0,fw)*.16+Math.max(0,-k.v[1])*.30,0,2.3);for(const[c,ph,sd]of[['A',0,-1],['B',1.4,1]])for(let j=0;j<3;j++)jt('sash'+c+j,j?'sash'+c+(j-1):'body',M4.X((j?.42:.60)*lf+(.05+.16*wd)*S(t*(4.2+wd*3.5)-j*1.1+ph)),M4.Z(sd*.04+(.03+.12*wd)*S(t*(3.1+wd*3)-j*.9+ph)));
 jt('tail','head',M4.X(.10+.27*lf+(.05+.10*wd)*S(t*3.7)),M4.Z((.10+.10*wd)*S(t*2.9+1)));
 G.man.bn.forEach((n,b)=>{const M=X[n]||X.body,o=b*12;for(let r=0;r<3;r++)for(let c=0;c<4;c++)k.B[o+r*4+c]=M[c*4+r]});return k.B}
// —— 用程序做的模型：架子、金框、琉璃、平台（小金人、柱子、灯笼、宫门是雕好的档案）——
const ellip=(c,r,m,o={})=>{const n=o.n||20,k=o.k||13;return rings(n,k,(a,j)=>{const e=-PI/2+j/(k-1)*PI,q=Math.max(Math.cos(e),.004);let p=[Math.sin(a)*q*r[0],Math.sin(e)*r[1],Math.cos(a)*q*r[2]];if(o.f)p=o.f(p);return[c[0]+p[0],c[1]+p[1],c[2]+p[2]]},()=>[0,0,m,1])};
// 一格的架子：两边的梁、栏杆，中间的骨架。原点在这一格的正中间
function bayMesh(){const M=new Mesh(),h=.81;for(const s of[-1,1]){const x=s*1.66;M.box([x-.06,-.30,-h],[x+.06,-.05,h],0,.012);for(const y of[-.285,-.065])M.box([x-.066,y-.009,-h],[x+.066,y+.009,h],1,.005);
  M.box([x-.036,.70,-h],[x+.036,.755,h],0,.014);M.box([x-.040,.690,-h],[x+.040,.703,h],1,.004);M.box([x-.022,.11,-h],[x+.022,.145,h],1,.008);M.box([x-.016,.52,-h],[x+.016,.545,h],1,.006);
  for(let i=0;i<7;i++){const z=-.60+i*.20;M.add(tube(Array.from({length:7},(_,j)=>[x,.145+.375*j/6,z+.030*Math.sin(j/6*TAU)*(i&1?1:-1)]),()=>.0085,5,0,1),M4.I())}for(const z of[-.42,0,.42])M.add(ellip([x,.615,z],[.014,.055,.10],1,{n:12,k:7}),M4.I())}
 M.box([-1.6,-.30,h-.045],[1.6,-.195,h+.045],0,.010);for(const e of[-1,1])M.box([-1.6,-.206,h+e*.046-.007],[1.6,-.194,h+e*.046+.007],1,.003);M.box([-.045,-.29,-h],[.045,-.195,h],0,.010);for(const e of[-1,1])M.box([e*.046-.006,-.206,-h],[e*.046+.006,-.194,h],1,.003);return M}
// 琉璃块的金框：上面一圈、底下一圈，四个角包住，中间露出玻璃的侧边
function frameMesh(){const M=new Mesh(),W=.72,H=.66,r=.030,nc=5,ring=(d,y)=>{const P=[];for(const[x,z,k]of[[1,1,0],[1,-1,1],[-1,-1,2],[-1,1,3]])for(let i=0;i<nc;i++){const a=PI/2*(1-i/(nc-1))-k*PI/2,R=r-d;P.push(R>0?[x*(W-r)+Math.cos(a)*R,y,z*(H-r)+Math.sin(a)*R]:[x*(W-d),y,z*(H-d)])}return P};
 const sweep2=(L)=>{const F=L.map(q=>ring(q[0],q[1])),n=nc*4,len=[0];for(let i=0;i<n;i++){const a=F[0][i],b=F[0][(i+1)%n];len.push(len[i]+Math.hypot(b[0]-a[0],b[2]-a[2]))}for(let j=0;j<L.length-1;j++){const A=[],q=L[j],w=L[j+1],dy=w[1]-q[1],dd=w[0]-q[0],l=Math.hypot(dy,dd)||1;for(let i=0;i<=n;i++){const p=F[j][i%n],b=F[j+1][i%n],e=F[j][(i+1)%n],g=F[j][(i+n-1)%n],t=V3.nz([e[0]-g[0],0,e[2]-g[2]]),o=[-t[2],0,t[0]],s=o[0]*p[0]+o[2]*p[2]>0?1:-1,N=V3.nz([s*o[0]*(-dy/l),-dd/l,s*o[2]*(-dy/l)]),u=len[i]/.42;A.push([M.vt(p,N,u,q[3]??0,q[2],1),M.vt(b,N,u,w[3]??1,q[2],1)])}for(let i=0;i<n;i++)M.q(A[i][0],A[i+1][0],A[i][1],A[i+1][1])}};
 // [往里多少, 高, 材质, 花纹的 v]
 sweep2([[.062,-.030,1],[.060,.004,1],[.055,.011,9,0],[.010,.011,1,1],[.002,.005,1],[0,-.002,9,0],[0,-.050,1,1],[.004,-.055,1],[.020,-.058,1]]);sweep2([[.020,-.112,1],[.004,-.115,1],[0,-.120,9,0],[0,-.168,1,1],[.006,-.175,1],[.062,-.175,1],[.062,-.140,1]]);
 for(const x of[-1,1])for(const z of[-1,1]){const a=[x*.655,-.165,z*.595],b=[x*.722,-.01,z*.662];M.box([Math.min(a[0],b[0]),a[1],Math.min(a[2],b[2])],[Math.max(a[0],b[0]),b[1],Math.max(a[2],b[2])],1,.010);M.add(ellip([x*.715,-.085,z*.655],[.030,.036,.030],1,{n:12,k:7}),M4.I())}return M}
// 琉璃本身：上下两面，加上露出来的侧边
function paneMesh(){const M=new Mesh(),n=6;for(const[y,s]of[[0,1],[-TH,-1]]){const b=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)b.push(M.vt([mix(-HX,HX,i/n),y,mix(-HZ,HZ,j/n)],[0,s,0],0,0,0,1));for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;M.q(b[a],b[a+1],b[a+n+1],b[a+n+2])}}
 const X=HX+.040,Z=HZ+.040;for(const[a,b,N]of[[[-X,Z],[X,Z],[0,0,1]],[[X,Z],[X,-Z],[1,0,0]],[[X,-Z],[-X,-Z],[0,0,-1]],[[-X,-Z],[-X,Z],[-1,0,0]]])M.q(M.vt([a[0],-.052,a[1]],N,0,0,0,1),M.vt([b[0],-.052,b[1]],N,0,0,0,1),M.vt([a[0],-.118,a[1]],N,0,0,0,1),M.vt([b[0],-.118,b[1]],N,0,0,0,1));return M}
// 平台：上面黑玉镶金，旁边一圈石头和金线，底下一根很粗的石柱一直伸进云里
function platMesh(){const M=new Mesh(),X=2.1,Z=1.15,b=.035;{const n=10,m=6,q=[];for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)q.push(M.vt([mix(-X+b,X-b,i/n),0,mix(-Z+b,Z-b,j/m)],[0,1,0],i/n,j/m,8,1));for(let j=0;j<m;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;M.q(q[a],q[a+1],q[a+n+1],q[a+n+2])}}
 const L=[[b,0,1,0],[.010,-.004,1,0],[0,-.016,1,0],[0,-.060,1,0],[.010,-.068,7,.02],[.030,-.075,7,.02],[.030,-.300,1,.98],[.010,-.306,1,0],[0,-.316,1,0],[0,-.385,1,0],[.030,-.400,7,0],[.40,-.52,7,0],[.75,-.80,7,0]],P=d=>[[X-d,Z-d],[X-d,-Z+d],[-X+d,-Z+d],[-X+d,Z-d]];
 for(let j=0;j<L.length-1;j++){const A=P(L[j][0]),B=P(L[j+1][0]),dy=L[j+1][1]-L[j][1],dd=L[j+1][0]-L[j][0],l=Math.hypot(dy,dd)||1;for(let i=0;i<4;i++){const k=(i+1)%4,N0=[[1,0],[0,-1],[-1,0],[0,1]][i],N=[N0[0]*(-dy/l),-dd/l,N0[1]*(-dy/l)],w=(i&1?X:Z)*2/.85,v0=L[j][3],v1=L[j+1][3],ao=L[j][1]<-.39?.5:1;M.q(M.vt([A[i][0],L[j][1],A[i][1]],N,0,v0,L[j][2],ao),M.vt([A[k][0],L[j][1],A[k][1]],N,w,v0,L[j][2],ao),M.vt([B[i][0],L[j+1][1],B[i][1]],N,0,v1,L[j][2],ao),M.vt([B[k][0],L[j+1][1],B[k][1]],N,w,v1,L[j][2],ao))}}
 M.lathe([[1.15,-9.5,7,.5],[.86,-6,7,.6],[.70,-3,7,.7],[.66,-1.35,7,.8],[.80,-1.10,7,.8],[1.2,-.80,7,.5]],28);for(const y of[-1.55,-3.4])M.lathe([[.70,y-.07,1],[.78,y-.05,1],[.78,y+.05,1],[.70,y+.07,1]],28);return M}
// —— 开机 ——
const SET={lp:[0,.31,0],hk:[0,1.02,.235],dl:[0,0,0],dr:[0,0,0],al:[-1.13,0,-.02],ar:[1.13,0,-.02],gw:[1.15,2.70,-.12]};
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
// 一份模型很多个：m 是 Mesh.up() 的结果，cap 最多几个。每个 12 个数：位置大小、转向多亮、颜色种子
function inst(m,cap,m2){const a=new Float32Array(cap*12),b=buf(a.byteLength,gl.DYNAMIC_DRAW),va=m=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const[l,o]of[[3,0],[4,16],[5,32]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return v};const v=va(m),n=m.n;return{v,n,v2:m2?va(m2):v,n2:m2?m2.n:n,a,b,cap,c:0}}
const put12=(q,...x)=>{if(q.c<q.cap){q.a.set(x,q.c*12);q.c++}},sendI=q=>{if(q.c){gl.bindBuffer(gl.ARRAY_BUFFER,q.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,q.a,0,q.c*12)}};
const octS=(x,y,z)=>{const s=1/(Math.abs(x)+Math.abs(y)+Math.abs(z)||1);let u=x*s,v=y*s;if(z<0){const a=(1-Math.abs(v))*(u>=0?1:-1),b=(1-Math.abs(u))*(v>=0?1:-1);u=a;v=b}return[Math.round(u*32767),Math.round(v*32767)]};
// 小金人合成一份：每个顶点 24 字节：位置、法线、（遮蔽 材质凹凸 0 0）、（第几根骨头 第几张脸 0 0）
function packMan(L){let nv=0,ni=0;for(const p of L){nv+=p.nv;ni+=p.I.length}const B=new ArrayBuffer(nv*24),d=new DataView(B),I=new Uint32Array(ni);let o=0,bs=0,q=0;for(const p of L){for(let i=0;i<p.nv;i++,o+=24){for(let k=0;k<3;k++)d.setFloat32(o+k*4,p.P[i*3+k],true);const n=octS(p.N[i*3],p.N[i*3+1],p.N[i*3+2]);d.setInt16(o+12,n[0],true);d.setInt16(o+14,n[1],true);d.setUint8(o+16,p.A?p.A[i]:255);d.setUint8(o+17,p.C[i]);d.setUint8(o+18,/^(body|arm|fore)/.test(p.name||'')?255:0);d.setUint8(o+20,p.b);d.setUint8(o+21,p.f)}for(const i of p.I)I[q++]=i+bs;bs+=p.nv}
 const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Uint8Array(B));for(const[l,n,t,z,a]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16],[3,4,gl.UNSIGNED_BYTE,true,20]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,z,24,a)}buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{v,n:ni}}
// 法线：档案里只有 8 位，亮漆照着灯的时候看得出一格一格。开机时照邻居抹平一点（弯得急的地方不抹，棱和刻痕都还在），存成 16 位
function*normsG(b,o,q,I,it=6){const n=q.nv,d=new DataView(b,o,n*12),N=new Float32Array(n*3),P=new Float32Array(n*3),M=new Uint8Array(n),z=q.bmax.map((v,k)=>(v-q.bmin[k])/65535);
 for(let i=0,e=0,k=0;i<n;i++,e+=12,k+=3){const u=Math.max(-1,d.getInt8(e+6)/127),v=Math.max(-1,d.getInt8(e+7)/127);let c=1-Math.abs(u)-Math.abs(v),t=Math.max(-c,0),x=u+(u>=0?-t:t),y=v+(v>=0?-t:t);const l=1/Math.hypot(x,y,c);N[k]=x*l;N[k+1]=y*l;N[k+2]=c*l;for(let j=0;j<3;j++)P[k+j]=q.bmin[j]+d.getUint16(e+j*2,true)*z[j];M[i]=d.getUint8(e+9)>>5;if(i%4000===3999)yield}
 const m=q.ni,A=new Float32Array(n*3),L=new Float32Array(m);for(let t=0;t<m;t++){const p=I[t]*3,r=I[t%3===2?t-2:t+1]*3;L[t]=1/(Math.hypot(P[p]-P[r],P[p+1]-P[r+1],P[p+2]-P[r+2])+.003)}if(m>9e3)yield;
 for(let k=0;k<it;k++){A.set(N);for(let t=0;t<m;t++){if(t%24000===23999)yield;const p=I[t]*3,r=I[t%3===2?t-2:t+1]*3,c=N[p]*N[r]+N[p+1]*N[r+1]+N[p+2]*N[r+2];if(c<.9)continue;const w=clamp((8-Math.sqrt(Math.max(0,2-2*c))*L[t])*.2)*.5;if(w<=0)continue;for(let j=0;j<3;j++){A[p+j]+=N[r+j]*w;A[r+j]+=N[p+j]*w}}for(let i=0;i<n*3;i+=3){const l=1/(Math.hypot(A[i],A[i+1],A[i+2])||1);N[i]=A[i]*l;N[i+1]=A[i+1]*l;N[i+2]=A[i+2]*l}if(m>9e3)yield}return{n,N,P,M}}
// 省的那一份三角形少，自己的法线太粗：每个点跟细的那一份最近的地方借
function*lendG(a,f){const C=.05,G2=new Map(),K=(x,y,z)=>(Math.floor(x/C)+64)*16384+(Math.floor(y/C)+64)*128+Math.floor(z/C)+64;for(let i=0;i<f.n;i++){const k=K(f.P[i*3],f.P[i*3+1],f.P[i*3+2]),L=G2.get(k);L?L.push(i):G2.set(k,[i]);if(i%4000===3999)yield}
 for(let i=0;i<a.n;i++){if(i%500===499)yield;const e=i*3,x=a.P[e],y=a.P[e+1],z=a.P[e+2];let sx=0,sy=0,sz=0,sw=0;for(let q=-1;q<2;q++)for(let r=-1;r<2;r++)for(let s=-1;s<2;s++){const L=G2.get(K(x+q*C,y+r*C,z+s*C));if(L)for(const j of L){if(f.M[j]!==a.M[i])continue;const p=j*3,c=f.N[p]*a.N[e]+f.N[p+1]*a.N[e+1]+f.N[p+2]*a.N[e+2];if(c<.35)continue;const d=(f.P[p]-x)**2+(f.P[p+1]-y)**2+(f.P[p+2]-z)**2,w=c/(d*d+1e-8);sx+=f.N[p]*w;sy+=f.N[p+1]*w;sz+=f.N[p+2]*w;sw+=w}}if(sw>0){const l=1/(Math.hypot(sx,sy,sz)||1);a.N[e]=sx*l;a.N[e+1]=sy*l;a.N[e+2]=sz*l}}return a}
// 档案里的一块网格拆开来：位置、法线（抹平过）、遮蔽、材质凹凸
const unp=(...a)=>runZ(unpG(...a));
function*unpG(D,q,it=5,nf){const I=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),o=yield*normsG(D.b,D.D0+q.vo,q,I,it),d=new DataView(D.b,D.D0+q.vo,q.nv*12),A=new Uint8Array(q.nv),C=new Uint8Array(q.nv);for(let i=0;i<q.nv;i++){A[i]=d.getUint8(i*12+8);C[i]=d.getUint8(i*12+9)}if(nf&&nf.n)yield*lendG(o,nf);return{nv:q.nv,I,P:o.P,N:o.N,A,C,o,name:q.name,bone:q.bone}}
const lst=v=>!v?[]:Array.isArray(v)?v:[v];
// 雕刻的小金人：没写骨头的就看名字；不认得的跟着它的上一节
const unpMG=(D,q,nf)=>unpG(D,q,q.ni>9e3?5:4,nf),unpM=(...a)=>runZ(unpMG(...a));
function manBin(D,ks){const H=D.H,J={},bn=[],pa={};for(const p of H.parts){pa[p.name]=p.parent;if(MBN.includes(p.name)){J[p.name]={pv:p.pivot};bn.push(p.name)}}if(!J.body){J.body={pv:[0,.24,0]};bn.push('body')}const bo=n=>{let k=0;while(n&&!bn.includes(n)&&k++<9)n=pa[n];return Math.max(0,bn.indexOf(n||'body'))},T={};
 for(const k of ks){const L=lst(H[k]);T[k]=packMan(L.map(q=>{const m=/^face(\d)/.exec(q.name||''),f=m?+m[1]+1:0,nf=k==='lite'&&T.fo&&T.fo[q.name],u=useZ(q,()=>unpM(D,q,nf));if(k==='full')(T.fo=T.fo||{})[q.name]=u.o;u.b=bo(f?'head':q.bone||q.name);u.f=f;return u}))}G.man={J,bn,full:T.full||T.lite,lite:T.lite}}
const MBN=['body','head','armL','armR','foreL','foreR','legL','legR','footL','footR','sashA0','sashA1','sashA2','sashB0','sashB1','sashB2','tail'];
// 雕刻的柱子、灯笼、宫门：合成一份；aC = (凹凸, −9, 材质, 遮蔽)。mt 把档案里的材质号码换成画面用的
function*setBin(D,L,mt,nf){let nv=0,ni=0,j=0;const U=[];for(const q of lst(L)){U.push(yield*unpG(D,q,4,nf&&nf[j++]));yield}for(const u of U){nv+=u.nv;ni+=u.I.length}const v=new Float32Array(nv*10),I=new Uint32Array(ni);let o=0,bs=0,q=0;for(const u of U){for(let i=0;i<u.nv;i++,o+=10){for(let k=0;k<3;k++){v[o+k]=u.P[i*3+k];v[o+3+k]=u.N[i*3+k]}const c=u.C[i],m=c>>5;v[o+6]=((c&31)-16)/15;v[o+7]=-9;v[o+8]=mt[m]??m;v[o+9]=u.A[i]/255}for(const i of u.I)I[q++]=i+bs;bs+=u.nv;yield}return{b:buf(v),e:buf(I,0,gl.ELEMENT_ARRAY_BUFFER),n:ni,o:U.map(u=>u.o),lo:lst(L).reduce((a,q)=>a.map((x,k)=>Math.min(x,q.bmin[k])),[9,9,9]),hi:lst(L).reduce((a,q)=>a.map((x,k)=>Math.max(x,q.bmax[k])),[-9,-9,-9])}}
// —— 每样东西最多几个：柱子、灯笼 26，架子 12，琉璃 24 ——
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0,0],tell=()=>on&&on(clamp(.04+pg[0]*.34+pg[2]*.30+pg[1]*.32));
 const d1=getZ('./man-v2',k=>{pg[0]=k;tell()}),d2=getZ('./set-v2',k=>{pg[2]=k;tell()});d1.catch(()=>0);d2.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pso=P(VS0(0),FSO);G.sso=P(VS0(1),FS1);G.pgl=P(VGL(0),FGL);G.sgl=P(VGL(1),FS1);G.pgs=P(VGS(0),FGL);G.sgs=P(VGS(1),FS1);G.pmn=P(VMN(0),FMN);G.smn=P(VMN(1),FS1);G.prs=P(VS0(0),FRS);G.prm=P(VMN(0),FRM);G.pcl=P(VQ,FCL);G.pbg=P(VQ,FBG);G.pgw=P(VGW,FGW);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.frl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));
 // 模型
 const up=(m,c)=>inst(m.up(),c);G.I={bay:up(bayMesh(),12),bayS:up(bayMesh(),12),frame:up(frameMesh(),24),pane:up(paneMesh(),24),plat:up(platMesh(),2)};
 G.I.t0=up(teeth(5),12);G.I.t1=up(teeth(23),12);G.I.t2=up(teeth(71),12);{const M=new Mesh(),r=sdr(9),n=5,Q0=Array.from({length:n},(_,i)=>{const a=(i+r()*.8)/n*TAU,q=.6+.6*r();return[Math.cos(a)*q,Math.sin(a)*q*.8]});prism(M,Q0,0,0,0,.34,-.34,.10);G.I.chip=up(M,190)}
 G.cut=[3,41,97].map(cutPane);G.cv=G.cut.map((P,z)=>{const M=new Mesh(),r=sdr(61+z*13);P.forEach((p,j)=>{const k=r(),y0=k<.3?-.03*r():0,y1=k<.3?-TH:k<.6?-TH*(.45+.3*r()):-TH;prism(M,p.P,p.c[0],p.c[1],j,y0,y1,.006,slant(p.P,r,.42,1.05,1))});const m=M.up();return{v:m.vao,n:m.n}});
 await progW(L,k=>{pg[1]=k*.9;tell()});
 {const M1=await d1,M2=await d2;manBin(M1,['lite']);const I=G.I;
  const sets=function*(full){const H=M2.H,g=H.gate,two=function*(o,mt,c,a,b){const li=lst(o.lite).length,f=full||!li?yield*setBin(M2,o.full,mt):null,e=li?yield*setBin(M2,o.lite,mt,f&&f.o):f;yield;I[a]=inst(f||e,c,e);if(b){I[b]=inst(e,c);I[a+'S']=inst(e,c)}return f||e};yield*two(H.post,{},28,'post','post2');yield*two(H.lamp,{0:5,1:1,2:6},28,'lamp','lamp2');yield*two(g,{},1,'gate');const l=yield*two(g.doorL,{},1,'dl'),q=yield*two(g.doorR,{},1,'dr');SET.lp=H.lamp.pivot||SET.lp;SET.hk=H.post.hook||SET.hk;SET.dl=SET.al=g.doorL.pivot;SET.dr=SET.ar=g.doorR.pivot;SET.gw=[q.hi[0]+.02,Math.max(l.hi[1],q.hi[1])+.02,Math.min(l.lo[2],q.lo[2])-.06]};runZ(sets());const fo={},pre=(L,f)=>lst(L).map(q=>function*(){const u=yield*preG(q,unpMG(M1,q,f&&f[q.name]));if(!f)fo[q.name]=u.o});fin=laterZ([[M1],...pre(M1.H.full),...pre(M1.H.lite,fo),()=>manBin(M1,['full','lite'])],[[M2],()=>sets(1)])}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.bd=relief(bandCv(),512,64,1.3,gl.REPEAT,G.frl);G.bb=relief(bubCv(),512,512,1.1,gl.REPEAT,G.frl);G.fo=relief(foilCv(),512,512,.6,gl.REPEAT,G.frl);G.ck=relief(crkCv(),768,768,1.0,gl.CLAMP_TO_EDGE,G.frl);G.md=relief(medCv(),1536,840,1.6,gl.CLAMP_TO_EDGE,G.frl);
 G.nul=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.nul);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,1,1);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};
 [G.pv,G.pvb]=qv(4,PA.byteLength);[G.gwv,G.gwb]=qv(2,12*32);
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg[0]=pg[1]=pg[2]=1;await fin();on&&on(1);G.wm=0;G.ok=true;return true}
// 云海的小画布（三分之一大），掉下去的时候再多一张：云海上面加上桥底下的东西，玻璃透过去看得到
const mkT=(w,h,dep)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:gl.LINEAR_MIPMAP_LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/3)),h=Math.max(2,Math.round(H/3));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.un])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h);G.un=mkT(w,h,1)}
// —— 把这一格要画的东西排好 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定
let LQ=0,lastT=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},FTU=new Float32Array(32),GWA=new Float32Array(12*8),PCU=new Float32Array(NPC*8),MB=[];
const gateZ=()=>RZ(RN)-3.40;
const SKL=Array.from({length:9},(_,i)=>{const r=sdr(50+i*7);r();return{x:(i&1?1:-1)*(5+r()*15),y:-1.5+r()*8.5,z:-9-r()*34,s:.22+.16*r(),p:r()*9}});   // 孔明灯
function fill(){const dt=clamp(V.t-lastT,0,.1);lastT=V.t;const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const sp=.16+V.wind*1.5;WO[0]+=dt*sp;WO[1]+=dt*sp*.30;const I=G.I;for(const k in I)I[k].c=0;const S=Math.sin,t=V.t,wd=clamp(V.wind,0,1.5);let zm=0,nm=0;for(const m of MN)if(m.on){zm+=m.p[2];nm++}zm/=nm||1;const nS=z=>Math.abs(z-zm)<3.4;
 put12(I.plat,0,0,0,1,0,0,0,1,0,1,0,0);put12(I.plat,0,0,RZ(RN)-2.2,1,0,0,0,1,0,2,0,0);const gz=gateZ();put12(I.gate,0,0,gz,1,0,0,0,1,0,3,0,0);const op=clamp(GT.open)*1.75;{const a=SET.al,b=SET.ar;put12(I.dl,a[0],a[1],gz+a[2],1,op,0,0,1,0,4,0,0);put12(I.dr,b[0],b[1],gz+b[2],1,-op,0,0,1,0,4,0,0)}
 for(let r=1;r<=RN;r++){put12(I.bay,0,0,RZ(r),1,0,0,0,1,0,r,0,0);if(nS(RZ(r)))put12(I.bayS,0,0,RZ(r),1,0,0,0,1,0,r,0,0)}
 for(let j=0;j<=RN;j++)for(const s of[-1,1]){const z=-1.24-1.62*j,x=s*1.66,k=j*2+(s>0?1:0);const nr=!lo&&Math.hypot(x-V.eye[0],.8-V.eye[1],z-V.eye[2])<3.9;const a=t*(1.6+wd*2.4)+k*1.9,fl=1+.07*S(t*7.1+k*2.3)*S(t*3.3+k);for(const[p,l]of nS(z)?[[nr?I.post:I.post2,nr?I.lamp:I.lamp2],[I.postS,I.lampS]]:[[nr?I.post:I.post2,nr?I.lamp:I.lamp2]]){put12(p,x,0,z,1,s*PI/2,0,0,1,0,k,0,0);put12(l,x+s*SET.hk[2],SET.hk[1],z,1,k*.7,.05*S(a)+wd*.05*S(a*2.1),-(.03*S(a*.8+1)+wd*(.42+.16*S(a*1.3))),LK.k*fl,0,k,0,0)}}
 for(let r=1;r<=RN;r++)for(const s of[0,1]){const q=PN[r][s];if(!q.on)continue;const x=s?PX:-PX,y=-.05*q.dip,z=RZ(r),sd=r*2+s;put12(I.frame,x,y,z,1,0,0,0,q.st?0:q.lit,q.c,sd,0,0);if(q.st){const f=sd%3,m=I['t'+f],a=(sd&1)*PI;put12(m,x,y,z,1,0,S(a/2),0,Math.cos(a/2),q.c,0,0,sd)}else put12(I.pane,x,y,z,1,0,0,0,1,q.c,q.lit,q.hot,sd)}
 for(const c of CHP)put12(I.chip,c.p[0],c.p[1],c.p[2],c.s,c.q[0],c.q[1],c.q[2],c.q[3],c.c,.0,0,c.sd);
 for(const k in I)sendI(I[k]);
 FTU.fill(0);MB.length=0;MN.forEach((m,i)=>{if(!m.on)return;MB.push([i,m,bones(i,dt)]);const y=m.p[1],up=clamp(m.w.fall||0);FTU.set([m.p[0],y+up*.2,m.p[2],.050*m.s*m.s],i*4)})}
const KEY0=V3.nz([-.46,.80,.40]);
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,16),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,30),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
// —— 画一格 ——
const SPE={e:[0,999,0],k:0};
function draw(){resize();{const d0=V.t-skT,d=clamp(d0,0,.1),e=d>0?1-Math.exp(-d*34):0;skT=V.t;
 // 镜头冲得快：四周拉成一条一条的线
 if(d>0){const m=V3.sub(V.eye,SPE.e),l=Math.hypot(...m)/d,g=d0<.12&&l<40?clamp((l-3.4)*.011,0,.062):0;SPE.k=d0<.12?SPE.k+(g-SPE.k)*(1-Math.exp(-d*16)):0;SPE.e=V.eye.slice()}for(const i of[0,1])SK[i]+=(V.sh[i]*1.35-SK[i])*e}const W=cv.width,Hh=cv.height;fill();const tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.62*ky,2.40*ky,2.02*ky],pr=M4.persp(V.fov,W/Hh,.12,90);
 pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;const li=LQ>.5,X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],gz=gateZ(),I=G.I;skyT(W,Hh);const rf=refl(W,Hh);
 // 影子照到哪里：看得到的人附近
 const near=MB.length?MB.map(m=>m[1].p):[[0,0,0]],zc=near.reduce((a,p)=>a+p[2],0)/near.length,sp=[];for(const p of near)sp.push(...boxQ(p[0]-.55,p[0]+.55,Math.min(-.2,p[1]),Math.max(p[1],0)+1.45,p[2]-.55,p[2]+.55));if(zc>-1.2&&zc<1.4)sp.push(...boxQ(-2,2,-.2,.9,-2.6,1.1));else if(zc<gz+4)sp.push(...boxQ(-2.4,2.4,0,3.4,gz-.6,gz+2.4));else sp.push(...boxQ(-1.7,1.7,-.2,.9,zc-2.1,zc+.9));const SM=fitSM(sp,[0,0,zc],.5);
 // 会照人的光：4-game 给的那几颗；宫门里的光
 const zm0=zc,gf=Math.hypot(V.eye[0],V.eye[1]-2,V.eye[2]-gz)<11,go=clamp(GT.open),gl0=GT.lit*(.15+.85*go);lamp(3,[0,1.35,gz+.15],[1,.68,.32],1.9*gl0,.75);
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{LP.set([l.p[0],l.p[1],l.p[2],l.i>.005?l.r:0],j*4);const k=(l.i>2?2+(l.i-2)*.30:l.i)*(j===3?.62:.46);LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});const bk=clamp(V.bk,0,2.2);ST.dc=ST.tri=0;let rfT=G.nul;
 const com=(p,v,ey=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,ey);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim*(p===G.pmn||p===G.prm?1:1-.68*clamp((SPE.k-.011)/.027)));u.uT&&gl.uniform1f(u.uT,V.t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.rg),Math.sin(V.rg));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uK&&gl.uniform1f(u.uK,bk);u.uHi&&gl.uniform1f(u.uHi,li?0:1);u.uX&&gl.uniform3fv(u.uX,X);u.uY&&gl.uniform3fv(u.uY,Y);u.uPx&&gl.uniform2f(u.uPx,1/W,1/Hh);u.uLk&&gl.uniform4f(u.uLk,LK.k,-1.24,RN,1.90);u.uFt&&gl.uniform4fv(u.uFt,FTU);u.uGd&&gl.uniform4f(u.uGd,gz+.1,1.25*GT.lit*go,SET.gw[0]*.9,SET.gw[1]);u.uMir&&gl.uniform1f(u.uMir,1);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uPv&&gl.uniform3f(u.uPv,0,0,0);
  u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uBk&&bindT(p,'uBk',2,G.bk.t);u.uRf&&bindT(p,'uRf',3,rfT);u.uEv&&bindT(p,'uEv',4,G.ev);u.uBd&&bindT(p,'uBd',5,G.bd);u.uBb&&bindT(p,'uBb',6,G.bb);u.uCk&&bindT(p,'uCk',7,G.ck);u.uFo&&bindT(p,'uFo',8,G.fo);u.uMd&&bindT(p,'uMd',9,G.md);u.uUn&&bindT(p,'uUn',10,low2?G.un.t:G.bk.t);return u};
 const el=(v,n,i,t=gl.UNSIGNED_INT)=>{gl.bindVertexArray(v);if(i)gl.drawElementsInstanced(gl.TRIANGLES,n,t,0,i);else gl.drawElements(gl.TRIANGLES,n,t,0);ST.dc++;ST.tri+=n/3*(i||1)},di=(q,l)=>{if(q.c)el(l?q.v2:q.v,l?q.n2:q.n,q.c)};
 const doors=(u,l,q=l)=>{di(I.gate,l);gl.uniform3fv(u.uPv,SET.dl);di(I.dl,q);gl.uniform3fv(u.uPv,SET.dr);di(I.dr,q);gl.uniform3f(u.uPv,0,0,0)};
 // 架子：m −1 倒影 1 真的 0 影子
 const setK=(u,k)=>u.uKd&&gl.uniform1f(u.uKd,k),struct=(u,m)=>{if(m)u.uMir&&gl.uniform1f(u.uMir,m);setK(u,0);const l=m<=0||li;const mk=k=>{};if(m>0){mk('平台');di(I.plat)}mk('宫门');doors(u,l,l||!gf);mk('桥架');di(I.bay);mk('柱子');di(I.post,l);di(I.post2);mk('灯笼');gl.uniform3fv(u.uPv,SET.lp);di(I.lamp,l);di(I.lamp2);gl.uniform3f(u.uPv,0,0,0);if(m>0){mk('金框');setK(u,1);di(I.frame);setK(u,0)}};
 const men=(u,m,q)=>{if(m)u.uMir&&gl.uniform1f(u.uMir,m);for(const[i,n,B]of MB){if(m<0&&n.p[1]<-.3)continue;gl.uniform4fv(u.uBn,B);gl.uniform1f(u.uFc,n.face|0);if(u.uMc)gl.uniform4f(u.uMc,n.c%8,n.lit,0,0);if(u.uUl){let l=0;for(let r=1;r<=RN;r++)for(const s of[0,1]){const p=PN[r][s];if(p.on&&!p.st&&p.lit>0&&n.p[1]>-.1){const dx=Math.max(0,Math.abs(n.p[0]-(s?PX:-PX))-.4),dz=Math.max(0,Math.abs(n.p[2]-RZ(r))-.4);l=Math.max(l,p.lit*clamp(1-Math.hypot(dx,dz)*1.6))}}gl.uniform4f(u.uUl,l,0,0,0)}const g=G.man[n.lo||li||q?'lite':'full'];el(g.v,g.n)}};
 const glass=(u)=>{di(I.pane);for(const k of['t0','t1','t2'])di(I[k])},bits=(p,q)=>{if(!CRS.length)return;const u=com(p,q);for(const c of CRS){PCU.fill(0);c.P.forEach((s,j)=>{PCU.set([s.p[0],s.p[1],s.p[2],s.s,...s.q],j*8)});gl.uniform4fv(u.uPc,PCU);u.uKk&&gl.uniform4f(u.uKk,c.c,.0,0,c.sd);const g=G.cv[c.k];el(g.v,g.n)}};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);let low2=false;
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);let u=com(G.sso,SM);gl.uniform1f(u.uMir,1);if(zm0<gz+7)doors(u,1);di(I.bayS);di(I.postS);gl.uniform3fv(u.uPv,SET.lp);di(I.lampS);u=com(G.smn,SM);men(u,1,1);if(CHP.length||CRS.length){u=com(G.sgl,SM);di(I.chip);bits(G.sgs,SM)}gl.disable(gl.POLYGON_OFFSET_FILL)}
 // 云海、山、天、孔明灯
 {gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,G.bk.f);gl.viewport(0,0,G.bk.w,G.bk.h);const p=G.pcl,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uCam,V.eye);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform2f(u.uWo,WO[0],WO[1]);gl.uniform1f(u.uT,V.t%900);gl.uniform1f(u.uK,bk);gl.uniform1f(u.uStp,li?9:17);gl.uniform1f(u.uGl,1);const a=new Float32Array(16);PUF.forEach((q,i)=>a.set([q.x,q.z,q.l,q.k*Math.min(1,q.l*6)*Math.max(0,1-q.l/3.2)],i*4));gl.uniform4fv(u.uPf,a);quad();ST.dc++;
  let n=0;for(const s of SKL){const y=s.y+.25*Math.sin(V.t*.21+s.p),x=s.x+.5*Math.sin(V.t*.13+s.p*2);GWA.set([x,y,s.z,1,s.s,s.s*1.3,1.5*(1+.10*Math.sin(V.t*3.1+s.p*5)),s.p],n*8);n++}gl.bindBuffer(gl.ARRAY_BUFFER,G.gwb);gl.bufferSubData(gl.ARRAY_BUFFER,0,GWA);const w=com(G.pgw,vp);gl.uniform1f(w.uKd,1);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.bindVertexArray(G.gwv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);ST.dc++;gl.disable(gl.BLEND);gl.bindTexture(gl.TEXTURE_2D,G.bk.t);gl.generateMipmap(gl.TEXTURE_2D);gl.enable(gl.DEPTH_TEST)}
 // 倒影：小金人、灯笼、柱子、宫门翻过来画一次
 const gate=(v,m,ey)=>{const u=com(G.pgw,v,ey);gl.uniform1f(u.uKd,0);u.uMir&&gl.uniform1f(u.uMir,m);GWA.set([0,.02,gz+SET.gw[2],1,SET.gw[0],SET.gw[1],.10+1.15*GT.lit*(.25+.75*go),0],0);gl.bindBuffer(gl.ARRAY_BUFFER,G.gwb);gl.bufferSubData(gl.ARRAY_BUFFER,0,GWA,0,8);gl.bindVertexArray(G.gwv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);ST.dc++};
 {gl.bindFramebuffer(gl.FRAMEBUFFER,rf.f);gl.viewport(0,0,rf.w,rf.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);if(V.eye[1]>.05){const e=[V.eye[0],-V.eye[1],V.eye[2]];gate(vp,-1,e);struct(com(G.prs,vp,e),-1);men(com(G.prm,vp,e),-1,1)}gl.bindTexture(gl.TEXTURE_2D,rf.t);gl.generateMipmap(gl.TEXTURE_2D);rfT=rf.t}
 // 桥底下有东西（人、碎片）：先拍一张给玻璃透过去看
 const dn=MB.some(m=>m[1].p[1]<-.12)||CRS.length>0||G.wm<2;if(dn){gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,G.un.f);gl.viewport(0,0,G.un.w,G.un.h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);bgQ(1,G.un.w,G.un.h);gl.enable(gl.DEPTH_TEST);{const L=MB.filter(m=>m[1].p[1]<-.12);if(L.length){const s=MB.splice(0);MB.push(...L);const u=com(G.pmn,vp);gl.uniform2f(u.uPx,1/G.un.w,1/G.un.h);men(u,1,1);MB.length=0;MB.push(...s)}}if(CRS.length||CHP.length){const u=com(G.pgl,vp);gl.uniform2f(u.uPx,1/G.un.w,1/G.un.h);di(I.chip);bits(G.pgs,vp)}gl.bindTexture(gl.TEXTURE_2D,G.un.t);gl.generateMipmap(gl.TEXTURE_2D);low2=true}
 function bgQ(k,w=W,h=Hh){const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);bindT(p,'uNz',1,G.nz);gl.uniform3fv(u.uCam,V.eye);gl.uniform2f(u.uWo,WO[0],WO[1]);gl.uniform1f(u.uP2,2*tf/h);gl.uniform2f(u.uP,1/G.bk.w,1/G.bk.h);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform1f(u.uK,k);gl.uniform1f(u.uT,V.t%900);quad();ST.dc++}
 // 粒子
 let pn=0;const pq=(x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl=0)=>{PA.set([x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl],pn*16);pn++};const dz=q=>(q.x-V.eye[0])*F[0]+(q.y-V.eye[1])*F[1]+(q.z-V.eye[2])*F[2],cl=PT.filter(q=>q.k===6&&q.l>=0).map(q=>({q,d:dz(q)}));
 // 坐的那朵云：很多小团叠起来
 if(CSEAT.on)for(let i=0;i<34;i++){const a=i*2.399,r=Math.sqrt((i+.5)/34),h=(1-r*r),q={x:CSEAT.p[0]+Math.cos(a)*r*1.02,y:CSEAT.p[1]-.05+h*.10-.26*(i%3)*.5+.012*Math.sin(V.t*1.1+i),z:CSEAT.p[2]+Math.sin(a)*r*.62,s:.30+.13*((i*7)%5)/4,sd:i*1.37,c:[1.15,1.1,1.05]};cl.push({q,d:dz(q),k:.92})}
 cl.sort((a,b)=>b.d-a.d);for(const{q,k}of cl){if(pn>=MAXP+36)break;const f=k||Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*q.a;pq(q.x,q.y,q.z,q.s,q.c[0]*am,q.c[1]*am,q.c[2]*am,f,q.vx||0,0,q.vz||0,6,0,q.sd,1,0)}
 for(const k of PO)if(k!==6)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:k===3&&q.s>.015?.42:1),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;pq(q.x,q.y,q.z,k===3&&q.s>.015?q.s*.62:q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl)}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=()=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);men(com(G.pmn,vp),1,0);gate(vp,1);struct(com(G.pso,vp),1);{const u=com(G.pgl,vp);glass(u);di(I.chip);bits(G.pgs,vp)}if(G.wm<9)G.wm++;
 // 天和云最后画，只画没有东西挡住的地方
 gl.depthRange(1,1);gl.depthMask(false);bgQ(1);gl.depthMask(true);gl.depthRange(0,1);
 flat();
 resolveBloom(1.45,.88); gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP||[0,1.4,gz]);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);{const a=.17*(1-Math.exp(-V.rad*5)),b=SPE.k,q=b>a?proj(V.tgt):V.rc;gl.uniform1f(c.uRad,calm.matches?0:Math.max(a,b));gl.uniform2f(c.uRc,q[0],q[1])}gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}gl.uniform1f(c.uDg,V.dg);quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：高空的风、竹签、靴子、吱……、全静、整块琉璃炸碎、水晶磬、竹笛滑下去、噗、宫门、到岸、铺路石。全部当场算出来，没有录音 =====
class LSnd{
  /* 最响的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={tick:.004,draw:.004,pass:.004,up:.63,jump:.09,land:.004,safe:.004,crash:.004,fall:.05,puff:.07,blow:.38,last:.25,gate:1.5,run:.14,win:.5,lose:.05,record:.42,ui:.01,swish:.05,big:.004};
  /* 每样东西放多大 */
  static G={wa:.15,wb:.085,tick:.65,cq:.6,xl:.5,up:.65,jump:.34,land:.8,ck:.78,hb:.46,crash:.94,cs:.4,q:.34,qf:.31,gl:.24,fall:.15,puff:.6,lx:.25,gf:.5,d0:.62,mz:.6,win:1.1,lg:.45,sz:.5,cha:.3,jp:.25,my:1,ui:.42,swish:.175};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={tq:[6,.12],bt:[4,.42],jy:[3,.4],ld:[4,.5],ck:[3,1.75],hb:[6,.3],pu:[3,.6],lx:[3,1],d0:[2,1],my:[3,.4],xl:[2,.8],zg:[4,.5],ke:[4,.14],fang:[4,.24]};
  static SR={wa:16000,wb:16000,ck:40000,hb:16000,cr:44100,cs:44100,dz:32000,pu:24000,gf:24000,d0:32000,mz:24000,wi:32000,lg:32000,cha:32000,sz:32000};
  /* 水晶磬的音：宫调五声，一格一个音，十二格两个多八度（跟唢呐同一个调）；QZ 四块水晶各放多大，听起来才一样 */
  static QZ=[1.4,1.15,1.05,1.05];
  static N=[587.3,659.3,740,880,987.8,1174.7,1318.5,1480,1760,1975.5,2349.3,2637];
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.cn=0;this.qt=false;this.qs=0;this.hv=1;this.wv=.12;
    this.q=['ir','ke','fang','silk','wa','wb','tq','cq','xl','bt','jy','ld','ck','hb','q0','cr','cs','dz','pu','lx','q1','gl','d0','q2','gf','q3','mz','wi','lg','sz','jp','cha','zg','my'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||LSnd.MK[j.k](LSnd.kit(0,LSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={ke:[.03,.0006,1500,1200,2,1.6],fang:[.03,.0006,1100,950,3,1.8],silk:[.26,.08,2600,4600,.8,.9],tq:[.02,.0004,2600,2100,3,1.6],cq:[.16,.03,2400,3200,1.2,.8],xl:[.25,.001,1500,1700,2,1.1],bt:[.09,.0008,700,300,1,2.2],jy:[.2,.06,900,1700,.9,1],ld:[.12,.0006,1100,700,1.4,2],hb:[.12,.006,110,70,1.2,2.6],ck:[1.3,.5,1500,3200,2,1.2],
    q0:[.4,.001,1320,1300,14,3],q1:[.4,.001,1975,1960,14,3],q2:[.35,.001,2960,2940,14,3],q3:[.3,.001,4700,4660,12,2.6],cr:[1.1,.002,1500,3600,.4,3],cs:[1.4,.2,4200,2400,.8,.7],gl:[.5,.02,6000,7600,1,.6],dz:[1.4,.05,1500,330,9,2.4],pu:[.22,.016,360,170,.8,2.4],lx:[.4,.001,3500,3450,12,2],gf:[1.2,.38,380,900,.7,1.6],d0:[.3,.002,190,90,1.3,2.6],mz:[1.8,1.2,120,190,.8,2.4],wi:[1.2,.5,240,110,.7,2.4],lg:[1.2,.004,560,430,.7,1.6],sz:[1,.05,1500,1700,1.2,1.1],cha:[.3,.002,5200,4200,.6,.8],zg:[.12,.001,420,300,1.6,1.8],my:[.12,.0008,420,380,5,2.4]};
  _fb(k,o){const p=LSnd.FB[k];if(!p)return LSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:LSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||LSnd.MK[k](LSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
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
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 炸碎、大鼓、大锣走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of LSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...LSnd.BK].map(k=>b[k]);return this.b=b}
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
   
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this._am(true)}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.ra=this.as=null;this.gp={};this.cl=this.still=false;this.nb=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this._am(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().then(()=>{if(this.on)this.start()}).catch(()=>{})},300)}}  // 还没睡着又打开的话，睡着以后马上叫醒
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){c.resume().catch(()=>{});if(this.want&&!this.as)this._am(true);this.wake()}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、hs 几赫兹以上可以另外调（V.hs）、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=LSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}let hs;if(o.hs){hs=this._bq('highshelf',.7,o.hs);x.connect(hs);x=hs;ns.push(hs)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;V.hs=hs;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 高空的风：一直在，很轻。wind(k) 只是把它滑到新的大小和快慢，从来不重开；风越急，声音越大、音越高，还会吹出哨音 ---------- */
  wind(k=.12){this.wv=k=Math.min(1.4,Math.max(0,+k||0));if(!this.want)return this._am(true);if(!this.qt&&this.as&&this.live())this._wd(.14)}
  _wd(d){const k=this.wv,A=this.as,t=this.t;if(!A||this.wl!=null&&Math.abs(this.wl-k)<.004)return;this.wl=k;const G=LSnd.G,h=Math.max(0,k-.22),P=(p,v)=>p.setTargetAtTime(v,t,d);P(A[0][1].gain,G.wa*(.1+k*(.5+.42*k)));P(A[1][1].gain,G.wb*Math.pow(h,1.35));P(A[0][0].playbackRate,.86+.36*k);P(A[1][0].playbackRate,.74+.4*k)}
  /* 首页：同一阵风，最轻 */
  amb(on){this.wv=.12;this._am(on)}
  _am(on,d=.5){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;
    if(on){if(!this.as){if(!this._rd('wa','wb')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this._am(true)},120);return}g.cancelScheduledValues(t);g.setValueAtTime(0,t);this.wl=null;
        this.as=['wa','wb'].map(k=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(k);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]});this._wd(.004)}
      this.still=false;g.setTargetAtTime(this.hv,t,d);this._wd(.2)}
    else{g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.3);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+2.4)}this.as=null}}
  /* 静过之后，过 w 秒风才慢慢回来 */
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this._am(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?this.hv:0,t+w,d);this._wd(.2)}
  /* 风剩几成：踩下去的时候几乎没有 */
  _hu(v,d,w=0){this.hv=v;if(!this.c||!this.as||this.still)return;const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(v,t+w,d)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 能不能出声。正在静的话，下一个声音来了就打开，风过 w 秒才慢慢回来；刚叫醒、声音还没真的开也先排着 */
  _big(d=.8,w=.3){this._ck();this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);this._wake(d,w);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  /* ---------- 抽签：光一跳，竹签响一下，越慢越重；停下来，从签筒里抽出一支，小锣「台」 ---------- */
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this.play('tq',{g:LSnd.G.tick*(.6+.4*k)*this._r(.9,1.08),r:this._r(.97,1.03)*(.95+.13*k),p:this._r(-.35,.35),to:this.b.h,w:.07}).S='t'}
  draw(){if(this._no('dr',.1))return;const t=this.t,b=this.b,G=LSnd.G;this._off('t',.05);this.play('cq',{t,g:G.cq,p:-.12,to:b.h,w:.06}).S='t';this.play('xl',{t,g:G.xl,i:0,p:.08,to:b.h,w:.16}).S='t'}
  /* 换人：小锣轻轻一下 */
  pass(){if(this._no('ps',.1))return;this.play('xl',{g:LSnd.G.xl*.75,i:1,r:1.1,D:[.14,.1],to:this.b.h,w:.14}).S='t'}
  /* 站上去：衣服一动，.63 秒靴子踏上石台 */
  up(){if(this._no('up',.2))return;const t=this.t,b=this.b,G=LSnd.G;this.play('jy',{t:t+.12,g:G.jump*.5,r:.94,to:b.h,w:.04}).S='u';this.play('bt',{t:t+LSnd.HIT.up-.004,g:G.up,to:b.h,w:.1}).S='u'}
  /* ---------- 跳：衣服一甩、靴子一蹬；落在琉璃上：「笃」，又硬又空 ---------- */
  jump(){if(this._no('ju',.05))return;this.play('jy',{g:LSnd.G.jump,r:this._r(.97,1.04),to:this.b.h,w:.05}).S='u'}
  land(r=1){if(this._no('ld',.05))return;r=this._i(r,1,13);this._off('u',.05);this.play('ld',{g:LSnd.G.land,r:this._r(.985,1.015)*(.93+.012*r),to:this.b.h,w:.12}).S='c'}
  /* ---------- 吱……：d 秒里琉璃越绷越紧。只知道几秒，不知道厚薄，两边一模一样。风压下去，心跳越来越快，细细的裂声越来越密；到了 d 就停在最紧的地方，等 hush() 一刀切断 ---------- */
  creak(d=.8){d=Math.min(2.5,Math.max(.2,+d||.8));if(!this._big()||this._gap('ck',.15))return;const G=LSnd.G,b=this.b,t=this.t,id=++this.cn,L=[],X=x=>.14+.86*Math.pow(Math.min(1,x),1.3),P=(u,k,o)=>L.push([u,()=>{this.play(k,Object.assign({t:t+u,to:b.h},o)).S='s'}]);for(const s of'ks')this._off(s,.1);this._hu(.08,.1);
    {const Z=1.5,v=this.play('ck',{t,g:0,o:Math.max(0,Z-d),r:Math.min(1,Z/d),to:b.h,w:.06}),A=v.v.gain;v.S='s';A.setValueAtTime(0,t);A.linearRampToValueAtTime(G.ck*.45,t+.035);A.linearRampToValueAtTime(G.ck,t+d);A.setTargetAtTime(0,t+d+.12,.03)}  // 没有人叫停也会自己停
    for(let u=.05,n=0;u<d+.03&&n<12;n++){const q=X(u/d),e=.45-.2*q,j=2*(n%3),g=G.hb*(.6+.4*q),r=1+.22*q;P(u,'hb',{i:j,g,r});P(u+Math.min(.15,e*.36),'hb',{i:j+1,g:g*.72,r});u+=e}
    if(!this.o.ctx){clearTimeout(this.sw);this.sw=setTimeout(()=>{if(this.cn===id&&!this.qt)this._hu(1,.6)},(d+.3)*1e3)}
    this._song(L,t,()=>this.cn===id&&!this.qt)}
  /* ---------- 稳了：水晶磬「叮——」。一格一个音往上爬，后一声来了前一声就让开，走得快也不糊；第一次踩出来的更满：底下加低八度，上面洒一把亮的 ---------- */
  _ch(f,o){const N=LSnd.N;let z=0,m=9;for(let i=0;i<4;i++){const q=Math.abs(Math.log(f/N[i*3+1]));if(q<m){m=q;z=i}}o=Object.assign({r:f/N[z*3+1],to:this.b.h,w:.2},o);o.g*=LSnd.QZ[z];return this.play('q'+z,o)}
  safe(r=1,first=false){if(!this._big(.7,.2)||this._gap('sa',.05))return;r=this._i(r,1,12);this._hu(1,.7,.15);this._off('q',.2);const t=this.t,G=LSnd.G,f=LSnd.N[r-1],Q=(f,o)=>{this._ch(f,o).S='q'};
    if(!first)return void Q(f,{t,g:G.q,D:[.42,.34]});Q(f,{t,g:G.qf});Q(f/2,{t:t+.002,g:G.qf*.6,w:.12});this.play('gl',{t:t+.03,g:G.gl,r:.82+.03*r,w:.2}).S='q'}
  /* 还差两格：低的鼓；最后一格：高的鼓，更急 */
  last(n=2){n=this._i(n,1,2);if(!this._big()||this._gap('la',.3))return;const G=LSnd.G.d0,b=this.b,t=this.t,id=++this.cn,hi=n===1;this._song((hi?[[.25,.4],[.53,.5],[.77,.62],[.97,.76],[1.13,.9],[1.26,1]]:[[.25,.55],[.68,.72],[1.06,1]]).map(([u,g],i)=>[u,()=>{this.play('d0',{t:t+u,i:i&1,g:G*g,r:hi?1.42:.9,D:[hi?.3:.6,.12],to:b.e,w:.06}).S='k'}]),t,()=>this.cn===id)}
  /* ---------- 全场最响：整块厚琉璃炸碎。先一记很低的撞，再哗啦一大片，碎片往下掉，越来越远。风等一下才回来 ---------- */
  crash(x=1){if(!this._big(.9,.9)||this._gap('cr',.3))return;x=x==null||!(x>0)?1:Math.min(1,x);this.cn++;this.wn++;for(const s of'qkcsut')this._off(s,.04);const t=this.t,b=this.b,G=LSnd.G;this.play('cr',{t,g:G.crash*(.6+.4*x),to:b.e}).S='b';this.play('cs',{t,g:G.cs*(.5+.5*x),to:b.h}).S='b';this._hu(.8,.5,.9)}
  /* 人掉下去：竹笛从高滑到低；掉进云里：「噗」，一个小铃，笛子就停 */
  fall(){if(!this._big()||this._gap('fa',.3))return;this._off('f',.03);this.play('dz',{g:LSnd.G.fall,to:this.b.h,w:.16}).S='f'}
  puff(){if(!this._big()||this._gap('pu',.15))return;this._off('f',.03);const t=this.t,b=this.b,G=LSnd.G;this.play('pu',{t,g:G.puff,to:b.h,w:.14}).S='f';this.play('lx',{t:t+.09,g:G.lx,p:.15,to:b.h,w:.2}).S='f'}
  /* 站太久：一阵大风把人掀起来 */
  blow(){if(!this._big()||this._gap('bl',.3))return;this.cn++;for(const s of'qk')this._off(s,.2);this.play('gf',{g:LSnd.G.gf,to:this.b.h,w:.06}).S='b'}
  /* ---------- 宫门：很重的门轴，低音慢慢推上来 ---------- */
  gate(){if(!this._big()||this._gap('ga',.5))return;for(const s of'kc')this._off(s,.2);this._hu(.4,.6);this.play('mz',{g:LSnd.G.mz,to:this.b.h,w:.06}).S='g'}
  /* 走过的路从头亮到尾：R 声水晶磬，第 r 声在 .05+.09r 秒 */
  run(R=6){R=this._i(R,1,12);if(!this._big()||this._gap('rn',.3))return;const id=this.rn=(this.rn||0)+1,G=LSnd.G,t=this.t,b=this.b,L=[];for(let r=1;r<=R;r++)L.push([.05+.09*r,()=>{const T=t+.046+.09*r+this._r(-.004,.004),p=-.5+r/R,k=.24+.2*r/R;this._ch(LSnd.N[r-1],{t:T,g:G.q*k*.8*this._r(.9,1.1),D:[.5,.5],p,w:.22}).S='r';this.play('gl',{t:T,g:G.gl*k*2.8,r:.6+.03*r,p,D:[.4,.3],w:.2,to:b.h}).S='r';this.play('ld',{t:T,g:G.land*k*.63,r:1.3+.05*r,p,D:[.05,.03],to:b.h}).S='r'}]);this._song(L,t,()=>this.rn===id)}
  /* ---------- 到岸：鼓滚起来，.5 秒大锣大鼓一起落下，唢呐吹、锣鼓跟着打，金片落下来 ---------- */
  win(){if(!this._big()||this._gap('wi',1.5))return;const id=++this.wn;for(const s of'qkcf')this._off(s,.3);this._hu(.4,.5);const G=LSnd.G,b=this.b,t=this.t,T=LSnd.HIT.win,L=[],s=(d,k,g,o)=>L.push([d,()=>{const v=this.play(k,Object.assign({t:t+d,g,to:b.h,w:.12},o));v.S='w'}]);
    s(0,'wi',G.win,{to:b.e,w:0});s(T,'lg',G.lg*1.2,{D:[.5,.25],to:b.e,w:0});s(T+.12,'sz',G.sz,{p:.12});s(T+.35,'jp',G.jp,{w:.1});
    [.36,.72,1.08,1.44,1.8].forEach((d,j)=>{s(T+d,'lg',G.lg*.62,{D:[.12,.05]});s(T+d,'zg',.42,{r:.8});if(j<4){s(T+d+.18,j&1?'xl':'cha',j&1?G.xl*.8:G.cha,j&1?{p:-.25,D:[.12,.08]}:{D:[.06,.05],p:.25})}});
    s(T+2.0,'lg',G.lg*1.1,{D:[1,.4]});s(T+2.0,'d0',.8,{to:b.e});s(T+2.0,'cha',G.cha*1.2,{D:[.4,.3]});this._song(L,t,()=>this.wn===id)}
  /* ---------- 铺路石：低音木鱼「咚、笃笃、笃——」，两个小铃绕着头转两圈 ---------- */
  lose(){if(!this._big()||this._gap('lo',1))return;const id=++this.wn,G=LSnd.G,b=this.b,t=this.t,L=[],s=(d,k,g,o)=>L.push([d,()=>{const v=this.play(k,Object.assign({t:t+d,g,to:b.h,w:.1},o));v.S='l'}]);for(const q of'wbgrfkq')this._off(q,.4);const T=LSnd.HIT.lose-.004;
    s(T,'my',G.my,{i:0,r:.8});s(T+.42,'my',G.my*.6,{i:1,r:1.12});s(T+.57,'my',G.my*.6,{i:2,r:1.12});s(T+.84,'my',G.my*.85,{i:0,r:.68});
    for(let j=0;j<18;j++){const a=j/9*6.283;s(T+.5+j*.159,'lx',G.lx*(.55+.3*Math.sin(a))*(j&1?.6:1)*this._r(.85,1.1)*(1-j/40),{p:.85*Math.cos(a),r:(j&1?1.12:1)*this._r(.99,1.01),D:[.09,.09],w:.14,f:5200+4200*Math.sin(a)})}this._song(L,t,()=>this.wn===id)}
  /* 破纪录：四声水晶磬一路上去，小锣、铙钹一齐 */
  record(){if(!this._big()||this._gap('rc',1))return;const id=++this.wn,G=LSnd.G,b=this.b,t=this.t,N=LSnd.N,L=[],s=(d,f)=>L.push([d,()=>{f(t+d).S='w'}]);[3,5,7,8].forEach((n,j)=>{const p=-.3+.2*j;s(j*.11,t=>this._ch(N[n],{t,g:G.q*(.34+.07*j),D:[.4,.5],p}));s(j*.11,t=>this.play('gl',{t,g:G.gl*(.9+.1*j),r:.6+.07*j,p,D:[.4,.3],to:b.h,w:.2}))});
    s(.42,t=>this._ch(N[10],{t,g:G.qf*.7}));s(.42,t=>this._ch(N[5],{t,g:G.qf*.65}));s(.42,t=>this.play('xl',{t,g:G.xl,p:-.15,to:b.h,w:.14}));s(.42,t=>this.play('cha',{t,g:G.cha*.6,p:.2,to:b.h,w:.12}));s(.42,t=>this.play('d0',{t,g:G.d0*.62,to:b.e}));s(.5,t=>this.play('gl',{t,g:G.gl,to:b.h,w:.2}));this._song(L,t,()=>this.wn===id)}
  /* 大场面的一记：大鼓加大锣 */
  big(x=1){if(!this._big()||this._gap('bg',.15))return;x=.35+.65*this._k(x==null?1:x);const t=this.t,b=this.b,G=LSnd.G;this.play('d0',{t,g:G.d0*x,to:b.e,w:.08}).S='w';this.play('lg',{t,g:G.lg*.7*x,D:[.35,.25],to:b.e}).S='w'}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=LSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  /* 换画面：上一个画面还在响的慢慢收掉 */
  swish(){if(this._no('si',.05))return;this.wn++;this.cn++;this.rn=(this.rn||0)+1;this._hu(1,.8);for(const s of'tuckqfbgrwl')this._off(s,.35);this.play('silk',{g:LSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 停：五十毫秒内连风、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） ---------- */
  stop(){this._sz();this.want=false;clearTimeout(this.tw);const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of LSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.cl=true;this.still=false;this.hv=1;b.X=1;for(const v of[...this.V])v.stop(.03);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.cn++;this.rn=(this.rn||0)+1;clearTimeout(this.sw)}
  /* ---------- 一刀切断：吱声、心跳、回音、风，十毫秒内全部到零，直到下一个声音 ---------- */
  hush(){this._sz();if(this.qt)return;this.qt=true;if(!this.live())return;const t=this.t,b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.006)};F(this.gt.gain,1);for(const k of LSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this.ag.gain.cancelScheduledValues(t);this.ag.gain.setTargetAtTime(0,t,.003);this.ag.gain.setValueAtTime(0,t+.03);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.3);this._wake(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
    const f=()=>{if(this.wk!==id||!this.on||this.hid)return bye();let c=this.c;const p=performance.now(),mv=c.currentTime!==T,run=c.state==='running';if(run&&mv){z=0;bye();if(this.want&&!this.as&&!this.qt)this._am(true)}
      else if(!run){z=0;if(c.state!=='closed')up(c)}else if(p-P>40&&++z>2){z=0;sk++;c.suspend().then(()=>up(c)).catch(()=>{})}
      if(!(run&&mv)&&(c.state==='closed'||p-t0>480&&(!run||sk))){if(!c1){c1=this._ctx();if(c1)up(c1)}else if(c1.state==='running'&&c1.currentTime>0){this._new(c1);c1=null;c=this.c;if(this.want)this._am(true)}else up(c1)}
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
    bank=function*(d,t0,M,gl=0,gt=.2,ch=0,ct=.4){const H=128,i0=t0*SR|0,N=d[0].length-i0,A=d[0],B=d[1]||new Float32Array(A.length);let z=0;for(const[f,a,T,ri,p,bf,bd]of M){if(f>SR*.45)continue;const n=min(N,T*1.6*SR|0),kd=exp(-6.9/T*H/SR),k2=exp(-2.8/T*H/SR),kr=exp(-H/SR/ri),jt=ch*min(1,f/1600),cn=max(gl?gt*6:0,ch?ct*5:0)*SR,q0=U(0,6.283),ph=U(0,6.283),g0=min(1,1-p),g1=min(1,1+p),cq=cos(p*1.2)*g1,sq=sin(p*1.2)*g1;let e=a*1e-3,x=cos(ph)*e,y=sin(ph)*e,D=.66,E=.34,K=1,c=0,s=0;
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
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=LSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){yield*f(d,s*L+.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
    /* 把一个人放进人群里：t 几秒、r 快慢、g 多大、p 左右、f 远近（远的闷）；wr 就绕回开头，做一直转的 */
    put=(d,x,t,r,g,p,f,wr)=>{const N=d[0].length,i0=t*SR|0,n=x.length/r|0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let y=0;for(let i=0;i<n;i++){let j=i0+i;if(j>=N){if(!wr)break;j%=N}const a=i*r,h=a|0,z=x[h]+((x[h+1]||0)-x[h])*(a-h);y+=(z-y)*f;A[j]+=y*gl;B[j]+=y*gr}},
    /* 慢慢乱走，不会重复的抖：f 几赫以下 */
    roam=f=>{let a=0,b=0;const q=1-exp(-6.28318*f/1000),g=1.44/sqrt(q);return()=>{a+=(rn()-a)*q;b+=(a-b)*q;return b*g}},
    /* 石头大殿：声音在八条长短不同的路上来回撞，高音先被吃掉。rt 几秒散完，dm 高音吃掉多少 */
    hall=function*(s,sec,rt,dm=.24){const n=sec*SR|0,o=buf(sec,2),X=[1103,1361,1699,2039,2503,3001,3571,4177].map(v=>v*SR/32000|0),B=X.map(v=>new Float32Array(v)),p=new Int32Array(8),z=new Float32Array(8),w=new Float32Array(8),g=X.map(v=>pow(10,-3*v/SR/rt)),A=[[113,.6],[241,.6],[373,.58],[557,.56]].map(([v,q])=>({b:new Float32Array(v*SR/32000|0),i:0,q})),[L,Q]=o,m=s.length;
      for(let i=0;i<n;i++){let x=i<m?s[i]:0;for(let k=0;k<4;k++){const a=A[k],b=a.b,v=b[a.i],y=v-a.q*x;b[a.i]=x+a.q*y;if(++a.i>=b.length)a.i=0;x=y}let S=0;for(let k=0;k<8;k++){z[k]+=(B[k][p[k]]-z[k])*(1-dm);S+=w[k]=z[k]*g[k]}S*=.25;x*=.35;for(let k=0;k<8;k++){B[k][p[k]]=w[k]-S+x;if(++p[k]>=X[k])p[k]=0}
        L[i]=w[0]-w[2]+w[4]-w[6];Q[i]=w[1]-w[3]+w[5]-w[7];if((i&511)===511)yield}return o},
    /* 把 s 加进 d：从第 t 秒开始，左右各多大 */
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>1?s[h]:s[0]||s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    const wrap=(d,D)=>{const m=D*SR|0;return d.map(c=>{for(let i=m;i<c.length;i++)c[i-m]+=c[i];return c.slice(0,m)})};
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,lim,end,cut,ev,thud,seg,put,roam,hall,add,wrap}}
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
    const m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,sec,.75,.5),0,wet);return yield*LSnd.fin(k,d,.3,q,.55)}
  /* 一股风：B=[从几赫, 到几赫, 多窄, 多大]，越来越近，第 h 秒碰到就断；fl 抖多少（布、手掌）；cu 断得多快；左右两边不一样才宽 */
  static*feng(k,d,h,pw,B,fl=0,t0=0,cu=18){const SR=k.SR,n=h*SR|0,i0=t0*SR|0,w=k.wob(3,8,4);for(const[f0,f1,q,g]of B){const cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q));for(const c of d){const F=k.flt();let e=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x*x),q);e=g*cm*Math.pow(x,pw)*Math.min(1,(1-x)*cu)*(1+fl*w(x))}c[i0+i]+=F.bp(k.rn())*e}yield}}}
  /* 一片金甲：薄薄弯弯的，共振又多又密，不成倍数；碰在哪里，响的就不一样。f 最低那个音，T 几秒散完，h 多硬 */
  static pian(k,f,n=12){const U=k.U,Y=k.SR*.43;return Array.from({length:n},(_,i)=>[f*(1+.33*(i+U(-.35,.35))),U(.5,1)/Math.pow(1+i*.5,.35)]).filter(m=>m[0]<Y)}
  static jia(k,d,t,M,g,T,p=0,h=1){if(!M.length)M=LSnd.pian(k,M);const U=k.U;k.nw(d,t,.00005/h,g*1.3,{p});k.burst(d,t,.006,U(4500,7500)*h,3200*h,.6,g*1.6,{a:.00005,p});for(const[f,a]of M)k.mode(d,t,f,g*a*U(.1,1)*.42,T*.5*Math.pow(M[0][0]/f,.45)*U(.7,1.2),{a:.0001,p,c:U(0,1)<.5})}
  /* 铁皮被捏皱：一块一块折过去，每折一下「啪」一声；少数几下很重，大多很轻。t(x) 第几秒，a(x) 多大，f(x) 那一块多高 */
  static*zhou(k,d,n,t,a,f,T,h,N=10){const U=k.U;for(let i=0;i<n;i++){const x=(i+U(0,1))/n;LSnd.jia(k,d,t(x),LSnd.pian(k,f(x)*U(.75,1.3),N),a(x)*(.12+Math.pow(U(0,1),2.4)),T*U(.6,1.4),U(-.5,.5),h);if(i%3===2)yield}}
  /* 一块碎片掉在大理石上，弹 n 下，一下比一下快、轻；每一下都是边边角角连着碰两三次，不会像铃声 */
  static*diao(k,d,t,f,g,T,p,n,dt,N=12){const U=k.U,e=d[0].length/k.SR-.05,M=LSnd.pian(k,f,N);for(let i=0;i<n&&t<e;i++){let u=t;for(let j=U(2,5)|0;j--;){LSnd.jia(k,d,u,M,g*(u===t?1:U(.25,.8)),T,p);u+=U(.003,.013)}k.burst(d,t,.014,U(900,1700),700,.8,g*.8,{a:.0003,p});t+=dt;dt*=U(.5,.72);g*=U(.42,.62);yield}}
  /* 撞下去的那一刻：几道冲击波、几十公斤的重量、最低的一层 */
  static*zhuang(k,d,t,g,r,T,lo){const U=k.U;for(const[u,w,a]of[[0,.0009,1.7],[.0013,.0004,1.3],[.0037,.0012,1.1],[.0076,.0014,.8]])k.nw(d,t+u,w,a*g,{p:U(-.15,.15)});k.thud(d,t,1.6*g,r,T);k.burst(d,t,.13,640,240,.6,1.1*g,{a:.0008});yield;if(lo)yield*k.sub(d,t,.7,40*r+6,64,.04,2,.14,.0015,lo*g)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*LSnd.fin(k,d,fd,q,th)}
  /* 风：一条条气流绕过桥边、铁链、屋角，每一条自己忽高忽低、忽大忽小。B=[几赫, 多窄, 多大, 音高飘多少, 一秒抖几下]，bu 抖多深，sp(t) 风速：越快越高、越响 */
  static*qi(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu]of B){const X=k.flt(),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn())*a;if((i&1023)===1023)yield}}return d}
  /* 头尾叠在一起，转圈放听不出接口 */
  static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0);for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=k.wrap(d,D);yield;return yield*k.lvl(o,0,o[0].length,0,.9,1.2)}
  /* 一块琉璃的共振：板子往两个方向弯，音不成倍数；越高散得越快。f 最低那个音，n 几个，T 最低那个几秒散完。回传 [[几赫, 多大, 几秒]…] */
  static boli(k,f,n=14,T=.2){const U=k.U,r=U(.42,.9),L=[];for(let a=0;a<8;a++)for(let b=0;b<8;b++)if(a+b>1)L.push(a*a+b*b*r+a*b*.6);L.sort((a,b)=>a-b);const Y=k.SR*.44;return L.slice(0,n).map((v,i)=>{const h=f*v/L[0]*U(.97,1.03);return[h,U(.35,1)/Math.pow(1+i,.18),T*Math.pow(f/h,.55)*U(.6,1.3)]}).filter(m=>m[0]<Y)}
  /* 碰一下琉璃：硬，所以那一下又短又尖；同一块碰在哪里，响的不一样。g 多大，h 多硬，p 左右 */
  static peng(k,d,t,M,g,p=0,h=1){const U=k.U;k.nw(d,t,.00003/h,g*1.1,{p});k.burst(d,t,.0035,U(6000,9500)*h,5200*h,.7,g*1.2,{a:.00003,p});for(const[f,a,T]of M)k.mode(d,t,f,g*a*U(.15,1)*.4,T,{a:.00006,p,c:U(0,1)<.5})}
  /* 一小片掉下来，跟别片碰 n 下，越碰越轻；每一下都是边边角角连着两三次 */
  static*sui(k,d,t,f,g,T,p,n,dt,N=7){const U=k.U,e=d[0].length/k.SR-.04,M=LSnd.boli(k,f,N,T);for(let i=0;i<n&&t<e;i++){let u=t;for(let j=U(1.4,4)|0;j--;){LSnd.peng(k,d,u,M,g*(u===t?1:U(.25,.8)),p);u+=U(.002,.012)}t+=dt;dt*=U(.55,1.1);g*=U(.4,.75);yield}}
  /* 竹笛：一口气吹过孔边，气流自己摆来摆去（走到对边要一点时间），推着竹管里的空气来回跑；孔上贴着薄薄的笛膜，会沙沙地跟着抖。F(t) 几赫，A(t) 多用力 */
  static*di(k,T,F,A,{br=.2,mo=.4}={}){const SR=k.SR,N=4095,n=T*SR|0,o=new Float32Array(n),B=new Float32Array(N+1),J=new Float32Array(N+1),w1=k.roam(14),w2=k.roam(3),q=.7-.1*22050/SR,X=k.flt(),Y=k.flt();let lp=0,x1=0,y1=0,s1=0,o1=0,D=100,Jd=30,a=0,z=0,z1=0,nz=0;X.set(3300,.8);Y.set(5200,.9);
    const rd=(b,i,D)=>{const x=i-D,j=Math.floor(x),f=x-j;return b[j&N]*(1-f)+b[j+1&N]*f};
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR,f=F(t)*(1+.006*w1()+.008*w2())*.66666;D=Math.max(6,SR/f-q/(1-q)*.9-1);Jd=D*.32;a=A(t)*(1+.08*w1());if((i&2047)===2016)yield}
      nz+=(k.rn()-nz)*.6;const e=rd(B,i,D);lp=lp*q-(1-q)*e;const y=lp-x1+.995*y1;x1=lp;y1=y;J[i&N]=a*(1+br*nz)-.5*y;let v=rd(J,i,Jd);v=v*(v*v-1);v=v>1?1:v<-1?-1:v;B[i&N]=v+.5*y;const s=.3*e;z=Math.tanh(s*5)*Math.abs(Math.tanh(s*5));o1=s-s1+.995*o1;s1=s;o[i]=o1+mo*(X.bp(z)+.7*Y.bp(z+nz*a*.05))*.3+nz*a*.004}return o}
  /* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…]，两个音中间气不断，短的音才吹得响；q 这个人的音准，bd 滑音多慢 */
  static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[1080,2,1],[1720,3,.7],[2650,2.6,1.1],[3650,3,.8],[5600,2.2,.35]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=a*(u<0?0:u>D?max(0,1-(u-D)/.05)*.7:min(1,.7+u/.02))*(1+.3*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
      e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 高空的回音：没有墙，只有云。慢慢涌上来，长长地散掉，越来越暗 */
    *ir(k){const sr=k.SR,T=2.4,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*4200/sr),p=1-exp(-6.28*260/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;if(t>.009)c[i]=((b-a)*.7*exp(-t*2.9)+a*.3*exp(-t*2.5)+(x-b)*.8*exp(-t*4.6))*(1-exp(-(t-.009)/.055));if((i&4095)===0)yield}
        for(let j=0;j<9;j++){const i0=(.011+.013*j*j*.5+k.U(0,.008))*sr|0;for(let i=0;i<60;i++)c[i0+i]+=k.rn()*exp(-i/14)*1.5/(1+j*.6)}for(let i=0,m=sr*.6|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* ---------- 高空的风（转圈放）。wa 是风本身：低低的一大片，一阵一阵；wb 是吹过桥边、铁链、屋角的哨音 ---------- */
    *wa(k){return yield*LSnd.quan(k,yield*LSnd.qi(k,8,[[110,.7,1,.15,3],[240,.8,1,.2,4],[520,.9,.4,.25,6]]),7.4)},
    *wb(k){return yield*LSnd.quan(k,yield*LSnd.qi(k,6.5,[[470,5,.9,.25,3],[760,8,.75,.3,3],[1130,10,.45,.28,4],[1500,1,.1,.3,9]]),5.9)},
    /* ---------- 抽签：竹签敲在竹签上，竹子是空的，又脆又短 ---------- */
    *tq(k){const U=k.U;return yield*k.ev('tq',1,.02,1.4,function*(d,t,s){const f=U(1180,1420);for(const[u,g]of[[0,1],[U(.004,.009),U(.3,.6)]]){k.nw(d,t+u,.00007,1.1*g);k.burst(d,t+u,.006,3600,2300,.7,1.6*g,{a:.0001});k.burst(d,t+u,.03,1500,1000,1.1,.7*g,{a:.0003});for(const[x,a,T]of[[.46,.5,.03],[1,1,.034],[1.62,.6,.026],[2.42,.75,.022],[3.3,.5,.016],[4.6,.35,.012],[6.1,.2,.008]])k.mode(d,t+u,f*x*U(.96,1.04),a*g*U(.6,1.2),T*U(.8,1.2),{a:.0001})}})},
    /* 从签筒里抽出一支：别的竹签哗啦让开，最后「嗒」一声 */
    *cq(k){const U=k.U,d=k.buf(.42,2),J=(t,g,p)=>{const f=U(1100,1900);k.nw(d,t,.00006,.7*g,{p});k.burst(d,t,.006,U(2800,4600),2200,.8,1.2*g,{a:.0001,p});for(const[x,a,T]of[[1,.8,.026],[1.7,.5,.02],[2.5,.6,.016],[3.6,.35,.01]])k.mode(d,t,f*x*U(.95,1.05),a*g*U(.4,1.1),T,{a:.0001,p})};for(let i=0;i<30;i++){const x=(i+U(0,1))/30;J(.004+.2*x,(.16+.5*sin(3.14*pow(x,.7)))*U(.3,1),U(-.5,.5));if(i%4===3)yield}k.burst(d,0,.17,1700,3600,1,.42,{a:.05});J(.232,1,0);J(.239,.5,.1);return yield*k.end(d,.08,1.3)},
    /* ---------- 靴子踏上石台：皮底厚厚一下，后跟先到、前掌再到，底下是石头 ---------- */
    *bt(k){const U=k.U;return yield*k.ev('bt',1,.08,1.5,function*(d,t,s){for(const[u,g]of[[0,1],[U(.03,.045),.7]]){k.nw(d,t+u,.0005,.6*g);k.thud(d,t+u,.8*g,U(1.15,1.35),.07);k.burst(d,t+u,.03,1300,600,.6,1.1*g,{a:.0009});k.burst(d,t+u,.07,520,240,.7,1.4*g,{a:.0015});k.burst(d,t+u,.012,3400,2100,.7,.35*g,{a:.0004});yield}k.burst(d,t+.04,.13,2400,1400,.7,.2,{a:.03});k.burst(d,t+.05,.1,900,600,.8,.25,{a:.03})})},
    /* ---------- 跳：先蹲（衣服一沉），.09 秒靴子一蹬，袍子甩起来 ---------- */
    *jy(k){const U=k.U;return yield*k.ev('jy',2,.08,1.3,function*(d,t,s){const T=t+LSnd.HIT.jump-.004;k.burst(d,t,.12,700,1300,.9,.45,{a:.05,p:-.1});k.thud(d,T,.42,1.5,.05);k.burst(d,T-.003,.035,1200,560,.6,.8,{a:.003});k.burst(d,T-.014,.05,2900,1900,.7,.4,{a:.014});yield;k.burst(d,T+.004,.26,800,2300,.6,.95,{a:.04,p:-.3});k.burst(d,T+.02,.24,1400,3000,.7,.7,{a:.055,p:.3});yield;for(let i=0;i<9;i++)k.burst(d,T+.02+U(0,.16),U(.01,.025),U(1200,3800),1800,1.4,U(.12,.36),{a:.005,p:U(-.5,.5)})})},
    /* ---------- 落在琉璃上：「笃」。靴底是软的皮，琉璃又厚又硬，底下是空的 ---------- */
    *ld(k){const U=k.U;return yield*k.ev('ld',2,.12,1.7,function*(d,t,s){const f=[402,418,390,410][s],M=LSnd.boli(k,f,22,.12);for(const[u,g,p]of[[0,1,-.08],[U(.017,.03),.55,.1]]){k.nw(d,t+u,.00025,1*g,{p});k.nw(d,t+u,.00005,.7*g,{p});k.thud(d,t+u,.85*g,U(1.2,1.35),.06,p);k.burst(d,t+u,.014,2600,1200,.6,1.5*g,{a:.0002,p});k.burst(d,t+u,.05,760,360,.7,1.3*g,{a:.0008,p});k.burst(d,t+u,.1,250,190,2.2,.9*g,{a:.002,p});yield;for(const[h,a,T]of M)k.mode(d,t+u,h,g*a*U(.35,1)*.62,T,{a:.0003,p:p+U(-.3,.3),c:U(0,1)<.5});yield}
        for(let i=0;i<5;i++)LSnd.peng(k,d,t+U(.004,.05),LSnd.boli(k,U(1900,3400),6,.04),U(.06,.2),U(-.4,.4))})},
    /* ---------- 吱……：厚厚的琉璃被压弯，边上卡住、滑开、又卡住。先是一下一下的「嘎」，越来越密、越来越高，最后连成一声「吱——」；1.5 秒的地方是最紧的那一刻，不管压几秒，都是放它最后那一段 ---------- */
    *ck(k){const U=k.U,SR=k.SR,X=1.5,Z=LSnd.SL.ck[1],d=k.buf(3*Z,2),A=x=>.1+.9*pow(min(1,x),1.5);for(let s=0;s<3;s++){const e=k.buf(Z,2),H=[0,1,2].map(i=>[(i+U(.25,.85))/3*X,U(.03,.09)]);  // H：卡住的那几下，一停，再滑得更大
        yield*k.stick(e,0,Z,q=>24*pow(18,pow(min(1,q*Z/X),1.2)),q=>{const t=q*Z;let a=1;for(const[h,w]of H)a=t>h&&t<h+w?.03:t>=h+w&&t<h+w+.07?1.7:a;return A(t/X)*a},LSnd.boli(k,[420,452,396][s],14,1).map(([h,a])=>[h,U(.7,1.4)*14,a]),{j:.5,p:U(-.12,.12),up:1.06});yield*k.norm(e,.8);
        const w=k.roam(17);for(const c of e){const F=k.flt(),G=k.flt();let q=0;F.set(2600,.8);G.set(6200,.9);for(let i=0;i<c.length;i++){if(i%40===0)q=.035*A(i/SR/X)*exp(1.6*w());const v=k.rn();c[i]+=(F.bp(v)+.7*G.bp(v))*q;if((i&2047)===2047)yield}}  // 沙沙的磨
        for(let t=.01;t<Z-.02;){const x=min(1,t/X),a=.45*A(x)*(.12+.8*pow(U(0,1),2.6)),p=U(-.5,.5);k.burst(e,t,U(.004,.016),U(1800,5200),1500,.7,a*1.5,{a:.00008,p});LSnd.peng(k,e,t,LSnd.boli(k,U(700,2600),9,U(.006,.03)),a*.8,p,.85);t+=-Math.log(1-U(0,1)*.97)/(9+51*x*x);yield}  // 细细的裂，越来越密
        let m=0;for(const c of e)for(let i=1.12*SR|0;i<X*SR;i++)m+=c[i]*c[i];m=.2/sqrt(m/(.76*SR));yield;  // 三份断掉以前一样响
        const i0=(s*Z+.001)*SR|0;for(let h=0;h<2;h++)for(let i=0;i<e[h].length&&i0+i<d[h].length;i++)d[h][i0+i]+=e[h][i]*m;yield}return yield*k.lvl(d,0,d[0].length,.015*SR|0,.95,2)},
    /* ---------- 水晶磬：一块厚水晶，用小木槌敲。最低那个音清楚，上面密密一片不成倍数的很快就散；槌子会在上面弹两三下，左右两面的音差一点点，所以会微微地晃 ---------- */
    ...Object.fromEntries([1,4,7,10].map((n,z)=>['q'+z,function*(k){const U=k.U,F=LSnd.N[n],d=k.buf([2.2,2,1.7,1.4][z],2),T=[2.1,1.8,1.5,1.2][z],hd=[5200,6200,7600,9000][z];
      for(const[u,g]of[[0,1],[U(.0028,.0042),.42],[U(.0085,.0125),.2],[U(.02,.03),.12]]){k.nw(d,u,.00006,.85*g);k.burst(d,u,.005,hd,hd*.7,.7,1.25*g,{a:.0001});k.burst(d,u,.02,1900,1200,.8,.85*g,{a:.0003});
        for(const[x,a,t]of[[1,1,1],[2.71,.5,.45],[5.15,.4,.25],[8.43,.25,.12]])if(F*x<k.SR*.42)for(const[q,b]of[[1,-1],[1+U(.003,.007),1]]){k.mode(d,u,F*x*q,a*g*U(.33,.48),T*t*U(.85,1.15),{a:.0003,p:b*U(.15,.5),c:b>0});yield}
        for(let i=0;i<60;i++){const f=F*1.2*pow(min(11.7,17000/F/1.2),(i+U(.05,.95))/60);k.mode(d,u,f,g*U(.05,.2),T*U(.03,.16)*pow(F*1.2/f,.35),{a:.0002,p:U(-.7,.7),c:i&1});if(i%4===3)yield}}
      return yield*k.end(d,.4,1.1)}])),
    /* 洒一把亮的：很小很小的琉璃珠碰在一起，越来越高 */
    *gl(k){const U=k.U,d=k.buf(1.3,2);for(let i=0;i<60;i++){const x=(i+U(0,1))/60;LSnd.peng(k,d,.006+.75*pow(x,1.3),LSnd.boli(k,U(2600,5200)*(1+.5*x),7,U(.03,.12)),(.25+.75*U(0,1))*(1-.75*x),U(-.85,.85));if(i%5===4)yield}return yield*k.end(d,.3,1.1)},
    /* ---------- 整块厚琉璃炸碎：全场最响。很低的一记撞，好几道裂缝一起跑过去，整块变成一片白，大块小块哗啦散开 ---------- */
    *cr(k){const U=k.U,SR=k.SR,d=k.buf(2.3,2),e=k.buf(1.7,2);yield*LSnd.zhuang(k,e,0,1.5,.62,.34,.95);k.nw(e,0,.0022,2.4);yield*k.sub(e,0,1.3,31,74,.06,2.6,.22,.0015,.8);yield*k.skin(e,0,47,.14,1,.8,620,{b:1.8});yield;
      k.burst(e,0,.4,480,130,.5,2.4,{a:.0008});yield;k.burst(e,0,.2,1900,700,.5,2.6,{a:.0002});for(let i=0;i<26;i++){const t=.0004+.05*pow(U(0,1),1.6),p=U(-.6,.6);k.nw(e,t,U(.00003,.00016),U(.8,2.2),{p});LSnd.peng(k,e,t,LSnd.boli(k,U(420,1500),13,U(.12,.34)),U(.7,1.7),p);if(i%2)yield}
      for(const[t,f,T,g]of[[0,7200,.42,3],[.012,4300,.3,2.6],[.03,9800,.6,1.8]]){k.burst(e,t,T,f,f*.6,.5,g,{a:.0015});yield}
      for(let i=0;i<620;i++){const x=(i+U(0,1))/620,t=.004+.95*pow(x,2.1),f=U(1800,8800)*(1-.25*x),g=(.35+pow(U(0,1),3)*1.6)*pow(1-x,.9)*1.5,p=U(-.95,.95);k.nw(e,t,.00003,g*.8,{p});for(let j=0;j<3;j++)k.mode(e,t+U(0,.002),f*[1,1.71,2.63][j]*U(.94,1.06),g*U(.12,.5),U(.012,.07)*(1+x),{a:.0001,p,c:j&1});if(i%10===9)yield}
      yield*k.lvl(e,0,e[0].length,.4*SR|0,1,3);yield*k.add(d,e,0,1);return yield*LSnd.dian(k,d,.34,1.5,.7,2.6,.52)},
    /* 碎片往下掉：先一大把，再稀稀落落，互相碰着，越来越远、越来越闷，只剩回音 */
    *cs(k){const U=k.U,SR=k.SR,r=k.buf(3.6,2),d=k.buf(3.6,2);for(let i=0;i<124;i++){const x=(i+U(0,1))/124,t=.05+2.9*pow(x,1.5);yield*LSnd.sui(k,r,t,U(2200,6500)*(1-.25*x),(.25+.75*pow(U(0,1),2))*(1-.72*x)*(.6+.8*exp(-pow((t-.62)/.3,2))),U(.015,.06),U(-.95,.95)*(1-.6*x),U(1.5,3.6)|0,U(.03,.09),7)}
      for(let i=0;i<9;i++){const x=i/9;yield*LSnd.sui(k,r,.16+2*x+U(0,.12),U(900,1700),(1.1-.7*x)*U(.6,1),U(.05,.1),U(-.7,.7),2,U(.06,.12),12)}
      const F=[0,1].map(()=>k.flt());for(let h=0;h<2;h++){const c=r[h];for(let i=0;i<c.length;i++){if((i&63)===0){const x=i/c.length;F[h].set(15000*pow(.13,x),.6)}c[i]=F[h].lp(c[i]);if((i&4095)===4095)yield}}yield*k.add(d,r,0,1);return yield*LSnd.dian(k,d,.62,2.2,.9,1.5,.62)},
    /* ---------- 人掉下去：竹笛一个音一个音地从高处滚下来，每个音都往下溜一点，最后一声软软地滑到底（好笑的，不是惨叫） ---------- */
    *dz(k){const T=1.52,h=.16,d=k.buf(T+.5,2),L=[];[1480,1318.5,1174.7,987.8,880,740,659.3,587.3,493.9].forEach((f,i)=>L.push([i*h,f*.97],[i*h+.012,f],[i*h+h-.02,f*(i<8?.97:.99)]));L.push([T+.01,320]);const f=k.seg(L),q=t=>{const u=t%h,j=t/h|0;return j<8&&u>h-.03?.2:j&&j<9&&u<.014?.2+.8*u/.014:1};
      const y=yield*LSnd.di(k,T,t=>f(t)*(1+(.012+.02*max(0,t-1.28)/.24)*sin(6.283*7*t)),t=>min(1,t/.03)*(1.28-.16*t)*min(1,(T-t)/.12)*q(t),{br:.5,mo:.25});let m=1e-9;for(let i=0;i<y.length;i++)m=max(m,abs(y[i]));yield;k.put(d,y.map((v,i)=>v*(1-.45*i/y.length)),.001,1,1/m,0,1);yield;return yield*LSnd.dian(k,d,.3,1.6,.3,1.2,.7)},
    /* ---------- 掉进云里：「噗」，软软的，云被压开又合起来 ---------- */
    *pu(k){const U=k.U;return yield*k.ev('pu',2,.12,1.3,function*(d,t,s){k.burst(d,t,.28,U(310,370),200,.5,1.2,{k:'l',a:.085});k.burst(d,t,.27,U(690,790),370,.5,1.5,{a:.075});yield;k.burst(d,t+.02,.24,1700,900,.6,.75,{a:.075});k.burst(d,t+.1,.46,900,1700,.7,.46,{a:.14,p:-.4});yield;k.burst(d,t+.12,.44,1500,900,.7,.38,{a:.14,p:.4})})},
    /* 小铃：薄薄的铜，里面一颗小珠子碰两三下 */
    *lx(k){const U=k.U;return yield*k.ev('lx',1,.2,1.1,function*(d,t,s){const F=[2349,2362,2338][s];for(const[u,g]of[[0,1],[U(.006,.011),.55],[U(.021,.034),.3]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.005,7600,5200,.7,.7*g,{a:.00005});for(const[x,a,T]of[[1,1,.75],[1.0045,.6,.7],[1.52,.45,.42],[2.03,.4,.36],[2.71,.5,.26],[3.4,.3,.18],[4.3,.22,.12]])k.mode(d,t+u,F*x*U(.997,1.003),a*g*.5,T*U(.85,1.15),{a:.0001,c:x>1.5});for(let i=0;i<22;i++)k.mode(d,t+u,F*1.2*pow(6,(i+U(0,1))/22),g*U(.03,.16),U(.03,.16),{a:.0001,c:i&1});yield}})},
    /* ---------- 一阵大风：从远处扑过来，.38 秒最猛，把人掀起来，再呼呼地过去 ---------- */
    *gf(k){const d=yield*LSnd.qi(k,2,[[110,.7,1,.15,6],[240,.8,1,.2,9],[430,6,.8,.12,3],[700,8,.7,.12,3],[1100,1.1,.4,.3,14],[2300,1,.08,.3,14]],.45,k.seg([[0,.26],[.38,1.25],[.6,1.15],[1.3,.6],[2,.2]]));for(const c of d)for(let i=0;i<c.length;i++)c[i]*=min(1,i/k.SR/.03);yield;yield*k.lvl(d,0,d[0].length,.3*k.SR|0,.95,1.6);return d},
    /* ---------- 鼓：还差两格、最后一格 ---------- */
    *d0(k){const U=k.U,d=k.buf(2,2);for(let s=0;s<2;s++){const t=s+.0005;yield*k.skin(d,t,[69,71][s],[.2,.26][s],1,.6,760,{b:1.7});k.nw(d,t,.001,.7);k.burst(d,t,.018,2300,1300,.7,.6,{a:.0002});k.burst(d,t,.05,1100,620,.7,.6,{a:.0005});k.burst(d,t,.24,420,170,.45,1.7,{a:.001});yield*k.sub(d,t,.6,47,60,.03,2.2,.12,.002,.4)}return yield*k.cut(d,[2,1],.25,2.4)},
    /* ---------- 宫门：几千斤的铜门。门轴「嘎——」地转，石头在底下磨，大鼓轻轻滚着，大锣从很低的地方慢慢涌上来；1.5 秒开到底，「咚」 ---------- */
    *mz(k){const U=k.U,SR=k.SR,H=LSnd.HIT.gate-.004,d=k.buf(3.4,2),e=k.buf(3.4,2),v=x=>x>=1?0:sin(3.1415*pow(x,.9));yield*k.lop(e,[[62,.8,.8,9,60,.5,.1],[130,.8,1,11,80,.6,.1],[290,.9,.7,13,90,.7,.1],[640,1,.3,15,120,.8,.1]]);for(const c of e){for(let i=0;i<c.length;i++){c[i]*=.55*pow(v(i/SR/H),1.1)*(i/SR<H?1:0);if((i&4095)===4095)yield}}
      const w=k.wob(2,6,4),w2=k.wob(2,17,4),S=[[.05,.34],[.42,.26],[.71,.36],[1.1,.3]],at=t=>{for(const[a,b]of S)if(t>=a&&t<a+b)return(t-a)/b;return 0},hj=(n,f0,f1)=>Array.from({length:n},(_,i)=>[f0*pow(f1/f0,(i+U(.2,.8))/n),9*U(.7,1.4),U(.5,1.2)*pow(1-i/n*.75,1.2)]);
      for(const[lo,hi,dt,B,p,g]of[[38,120,0,hj(16,130,2600),-.3,1],[66,195,.03,hj(18,160,3200),.35,.62]])yield*k.stick(e,.05+dt,H-.1-dt,x=>{const u=at(x*(H-.1)+.05);return(lo+(hi-lo)*pow(max(0,sin(3.1415*u)),.7)*(.6+.6*x))*(1+.22*w(x)+.12*w2(x))},x=>{const u=at(x*(H-.1)+.05);return u?g*3*pow(max(0,sin(3.1415*pow(u,.7))),.6)*(.7+.5*x):.02},B,{j:.35,up:1.2,p});
      yield*k.bank(e,0,LSnd.gong(k,.92,{n:60,B:9,L:.36,br:.5,lo:1.7,top:3800}).map(m=>[m[0],m[1]*.08,m[2]*2,.5+.3*U(0,1),m[4],m[5],m[6]]));
      for(let i=0;i<16;i++){const x=(i+.5)/16;yield*k.skin(e,.12+(H-.2)*x,58,.35,.5*pow(x,1.6),.4,360,{p:U(-.3,.3),b:1.4})}
      yield*LSnd.zhuang(k,e,H,.7,.62,.3,.6);yield*k.skin(e,H,46,.15,.8,.9,480,{b:1.6});yield*k.lvl(e,0,e[0].length,.6*SR|0,1,1.5);yield*k.add(d,e,0,1);return yield*LSnd.dian(k,d,.45,1.7,.9,1.5,.6)},
    /* ---------- 到岸：小鼓越滚越密，风往上冲，.5 秒大鼓、大门、大锣一起落下 ---------- */
    *wi(k){const U=k.U,h=LSnd.HIT.win-.004,d=k.buf(2.2,2),e=k.buf(1.3,2);yield*LSnd.feng(k,d,h,1.7,[[120,560,.7,.26],[480,1900,.8,.15]],.2);for(const[t,g]of[[0,.12],[.1,.15],[.19,.19],[.265,.23],[.33,.28],[.385,.33],[.43,.38],[.465,.43]]){yield*k.skin(d,t,118,.3,g*.8,.22,1100,{p:U(-.25,.25)});k.burst(d,t,.04,1300,700,.6,g,{a:.0005});yield}
      yield*LSnd.zhuang(k,e,0,1.25,.8,.2,.85);for(const[t,f,x,g,p]of[[0,52,.14,1.15,0],[.003,69,.2,.85,-.35],[.006,88,.28,.6,.35]]){yield*k.skin(e,t,f,x,g,.95,820,{p,b:1.7});yield}k.burst(e,0,.03,3400,1500,.55,1.6,{a:.0001});for(const[t,f,g]of[[0,268,1.1],[.0036,371,.9]]){LSnd.jia(k,e,t,LSnd.pian(k,f,22),g,.4,U(-.3,.3),.8);yield}yield*k.lvl(e,0,e[0].length,.3*k.SR|0,1,2.6);yield*k.add(d,e,h,1);return yield*LSnd.dian(k,d,.36,1.2,.6,1.6)},
    *lg(k){const d=k.buf(4.4,2);yield*k.bank(d,0,LSnd.gong(k,1,{br:2.2,lo:2}),.04,.22,.012);return yield*k.end(d,2,1.5)},
    /* 唢呐：一句到岸的，最后一声吹得高高的 */
    *sz(k){const d=k.buf(3.5,2),A=440,D=587.3,E=659.3,F=740,a=880,L=[[0,.17,A,A*.9,1],[.2,.17,D,D*.95,1],[.4,.32,E,E*.95],[.76,.12,F,E],[.9,.12,E],[1.04,.12,D],[1.18,.3,E,E*.95],[1.52,.14,D,D],[1.68,.17,E,E],[1.88,1.15,a,E*.94,1.05,.55]],P=[[1,0,1,.022,-.22],[1.0085,.017,.86,.034,.3]];
      for(const[q,dt,g,bd,p]of P){const y=yield*LSnd.suo(k,3.2,L.map(n=>[n[0]+dt*k.U(.6,1.4),...n.slice(1)]),q,bd);let m=1e-9;for(let i=0;i<y.length;i++)m=max(m,abs(y[i]));yield;k.put(d,y,0,1,g/m,p,1);yield}return yield*LSnd.dian(k,d,.24,1,.4,1.3,.66)},
    /* ---------- 铺路石：大木鱼。挖空的一大块木头，「咚」，里面的空气跟着响 ---------- */
    *my(k){const U=k.U;return yield*k.ev('my',1,.06,5,function*(d,t,s){const f=[212,218,207][s];for(const[u,g]of[[0,1],[U(.0022,.004),.4]]){k.nw(d,t+u,.0004,1.1*g);k.burst(d,t+u,.008,2100,1200,.7,1.2*g,{a:.0002});k.burst(d,t+u,.05,560,330,1,1.1*g,{a:.0006});for(const[x,a,T]of[[1,1.1,.09],[1.24,.7,.075],[1.47,.6,.06],[2.08,.9,.06],[2.74,.6,.04]])k.mode(d,t+u,f*x*U(.98,1.02),a*g*U(.8,1.1),T,{a:.0004});for(let i=0;i<30;i++)k.mode(d,t+u,f*2.4*pow(8,(i+U(0,1))/30),g*U(.12,.6),U(.015,.055)*pow(8,-.4*i/30),{a:.0002})}})},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
    *xl(k){const U=k.U;return yield*k.ev('xl',1,.15,1.5,function*(d,t,s){k.nw(d,t,.0002,1.2);k.burst(d,t,.014,3400,1900,.6,1.8,{a:.0001});k.burst(d,t,.07,1700,1000,.55,1.2,{a:.0004});for(let i=0;i<78;i++){const f=[610,660][s]*pow(13,(i+U(.02,.98))/78);k.mode(d,t,f,U(.08,.4)/pow(f/600,.25),.42*pow(600/f,.4)*U(.4,1.2),{gl:-.13,gt:.055,a:.0004,c:i&1});if(i%6===5)yield}})},
    *hb(k){const U=k.U;return yield*k.ev('hb',1,.05,2,function*(d,t,s){const r=[1,1.25][s&1]*U(.95,1.05),q=[1,.72][s&1];k.burst(d,t,.16*q,170*r,70*r,.7,3.4,{k:'l',a:.008});k.burst(d,t+.001,.1*q,420*r,190*r,.6,3,{a:.005});k.burst(d,t+.002,.06*q,820*r,360*r,.55,1.4,{a:.0035})})},
    *zg(k){return yield*k.ev('zg',1,.04,1.6,function*(d,t,s){yield*k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.3,[1050,1200,950,1300][s]);k.nw(d,t,.0008,.6);k.burst(d,t,.014,2700,1500,.7,.7,{a:.0002});k.burst(d,t,.05,1300,700,.6,.6,{a:.0005});k.burst(d,t,.17,640,300,.45,1.5,{a:.001})})},  // 小鼓：皮的沙沙声要比音高重，不然像电子鼓
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    *jp(k){const U=k.U,r=k.buf(3,2);for(let i=0;i<34;i++){const x=(i+U(0,1))/34;yield*LSnd.diao(k,r,.02+2.6*pow(x,.85),U(2300,5200),U(.15,.6)*(1-.6*x),U(.06,.16),U(-.95,.95),2,U(.04,.09),7);yield}return yield*LSnd.dian(k,r,.25,1,.4,1.1,.7)},
  }})();
}
// ===== 玩法：云海上的琉璃桥，每一格两块选一块；踩到薄的整块炸碎，换下一个人从头走；先走到对岸的赢 =====
const KEY='lq1',NMIN=1,NMAX=8,RMAX=12;
const S={n:4,nm:[],snd:1,g:null,end:0,sc:[],sn:0,best:0,hm:0,ok:0};           // sc 每个人到岸几次（sn 个人的时候记的）；best 一个人玩最少掉几次，存的时候加一（0 没有）；ok 跳过几下了
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
const rowsOf=n=>n===1?10:Math.min(RMAX,n+5);                     // 桥有几格
// —— 一局：th 每一格哪一块是薄的（0 左 1 右），bk 薄的那块破了没有，kn 有没有人踩过这一格，od 先后（抽到谁先走，后面照座位轮），k 第几次上桥，r 现在站在第几格（0 岸边，不存），far 最远走到第几格，fl 掉几次，lt 最后一次掉是第几次上桥，win 谁到岸 ——
function newGame(n){const r=rowsOf(n),f=fair(n),z=()=>Array(n).fill(0);return{n,R:r,th:Array.from({length:r},()=>fair(2)),bk:Array(r).fill(0),kn:Array(r).fill(0),od:Array.from({length:n},(_,i)=>(f+i)%n),k:0,r:0,far:z(),fl:z(),lt:Array(n).fill(-1),ph:n>1?'draw':'ready',win:-1,by:''}}
const whoOf=g=>g.od[g.k%g.n];
// 跳到第 r+1 格的 s 那一边：hole 那里已经破了不能跳；ok 稳不稳；first 是不是第一次有人踩这一格。马上记下来，重开网页也赖不掉
function hop(g,s){const r=g.r,p=whoOf(g);if(g.ph!=='ready'||r>=g.R)return null;const thin=s===g.th[r];if(thin&&g.bk[r])return{hole:true};const o={r,s,p,ok:!thin,first:!g.kn[r],win:false};g.kn[r]=1;if(thin){g.bk[r]=1;drop(g,'')}else{g.r=r+1;g.far[p]=Math.max(g.far[p],g.r);if(g.r===g.R){g.win=p;g.ph='over';o.win=true;tally(g)}}return o}
// 掉下去：记一次，换下一个人。by 'w' 是被风吹的
function drop(g,by){const p=whoOf(g);g.fl[p]++;g.lt[p]=g.k;g.by=by;g.k++;g.r=0}
function tally(g){if(g.n===1){const v=g.fl[0]+1;g.nw=!S.best||v<S.best?1:0;if(g.nw)S.best=v;return}if(S.sn!==g.n){S.sn=g.n;S.sc=Array(g.n).fill(0)}S.sc[g.win]++}
// 铺路石：掉最多次；一样多看谁走得近；再一样看谁最后掉
function loserOf(g){let b=-1;for(let i=0;i<g.n;i++){if(i===g.win||!g.fl[i])continue;if(b<0){b=i;continue}const d=g.fl[i]-g.fl[b]||g.far[b]-g.far[i]||g.lt[i]-g.lt[b];if(d>0)b=i}return b}
function rankOf(g){const L=loserOf(g),c=i=>i===g.win?0:i===L?3:g.fl[i]?1:2;return Array.from({length:g.n},(_,i)=>i).sort((a,b)=>c(a)-c(b)||g.far[b]-g.far[a]||g.fl[a]-g.fl[b]||a-b)}
// —— 存档 ——
function okGame(g){try{const n=g.n,q=g.R,bit=(a,l)=>Array.isArray(a)&&a.length===l&&a.every(v=>v===0||v===1),num=(a,m)=>Array.isArray(a)&&a.length===n&&a.every(v=>isInt(v,0,m));if(!isInt(n,NMIN,NMAX)||q!==rowsOf(n)||!bit(g.th,q)||!bit(g.bk,q)||!bit(g.kn,q)||g.bk.some((v,i)=>v&&!g.kn[i])||!Array.isArray(g.od)||g.od.length!==n||!g.od.every(x=>isInt(x,0,n-1))||new Set(g.od).size!==n||!isInt(g.k,0,9999)||!num(g.far,q)||!num(g.fl,9999)||!Array.isArray(g.lt)||g.lt.length!==n||!g.lt.every(v=>isInt(v,-1,9999)))return null;
 if(!['draw','ready','over'].includes(g.ph)||!isInt(g.win,-1,n-1)||(g.ph==='over')!==(g.win>=0)||g.ph==='draw'&&(n<2||g.k)||g.win>=0&&g.far[g.win]!==q||g.win<0&&g.far.some(v=>v>=q))return null;if(g.fl.reduce((a,b)=>a+b,0)!==g.k)return null;return{n,R:q,th:g.th.slice(),bk:g.bk.slice(),kn:g.kn.slice(),od:g.od.slice(),k:g.k,r:g.ph==='over'?q:0,far:g.far.slice(),fl:g.fl.slice(),lt:g.lt.slice(),ph:g.ph,win:g.win,by:'',nw:g.nw===1?1:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,9999)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,9)?o.ok:0;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.sc)&&o.sc.length===o.sn&&o.sc.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.sc=o.sc.slice()}else{S.sn=0;S.sc=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，draw 抽签，ready 轮到谁，walk 等他选，jump 在空中，land 吱……，fall 掉下去，win 到岸，lose 铺路石，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,push:0,who:0,cz:0,cy:0,wd:.12,fv:0,fr:null,sv:0,b:0,hi:-1,ck:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const spk=()=>{const l=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return clamp(l||0,0,.30)},hitOf=(n,d)=>{const h=sndS&&typeof LSnd!=='undefined'&&LSnd.HIT&&LSnd.HIT[n];return typeof h==='number'?h:d};
const WAIT=9,GUST=3;                                            // 站太久：几秒起风、几秒吹下去
// —— 小金人 ——
const POS=['stand','crouch','air','land','teeter','fall','cheer','sit'],MO=Array(NMAX).fill(null);
const pose=(i,k,t=.12)=>{const m=MN[i],a={...m.w};if(t<=0){for(const p of POS)m.w[p]=+(p===k);return}seq().tw(0,t,e=>{for(const p of POS)m.w[p]=mix(a[p]||0,+(p===k),EZ.io(e))})};
function put(i,o){Object.assign(MN[i],{on:true,p:[0,0,0],yaw:0,pit:0,rol:0,s:1,c:i,wob:0,look:[0,0],face:0,sq:0,lit:1,lo:0},o);pose(i,'stand',0);return MN[i]}
function go(i,o,t,ez=EZ.io){const m=MN[i];if(MO[i])MO[i].kill();const a={p:m.p.slice(),yaw:m.yaw,pit:m.pit,rol:m.rol,lit:m.lit,s:m.s};const f=k=>{const e=ez(k);if(o.p)for(let j=0;j<3;j++)m.p[j]=mix(a.p[j],o.p[j],e);for(const n of['yaw','pit','rol','lit','s'])if(o[n]!==undefined)m[n]=mix(a[n],o[n],e)};if(t<=0){f(1);return null}const q=seq();MO[i]=q;q.tw(0,t,f);return q}
// 跳一下：从 p 到 b，h 多高；落地压扁一点再弹回来
function leap(i,b,t,h,f){const m=MN[i],a=m.p.slice();if(MO[i])MO[i].kill();const q=seq();MO[i]=q;pose(i,'crouch',.07);m.sq=-.10;q.tw(.09,t,k=>{for(let j=0;j<3;j+=2)m.p[j]=mix(a[j],b[j],k);m.p[1]=mix(a[1],b[1],k)+h*4*k*(1-k);m.sq=.10*Math.sin(k*PI)}).at(.09,()=>pose(i,'air',.10)).at(.09+t*.80,()=>pose(i,'land',.07)).at(.09+t,()=>{m.p=b.slice();squash(i);f&&f()})}
function squash(i,x=1){const m=MN[i];seq().tw(0,.34,k=>{m.sq=-.20*x*Math.cos(k*7.5)*(1-k)*(1-k)}).at(.16,()=>{if(m.w.land>.3)pose(i,'stand',.20)})}
// 站位：前面一排、后面一排，一到八个人
const lineP=(i,n)=>{const f=n<=4?n:Math.ceil(n/2),b=n-f,k=i<f;const m=k?f:b,j=k?i:i-f;return[(j-(m-1)/2)*(m>3?.86:.98),0,k?.62:-.22]};
const lineUp=(n,o={})=>{for(let i=0;i<NMAX;i++){if(i<n)put(i,{p:lineP(i,n),yaw:-lineP(i,n)[0]*.10,lo:n>4?1:0,...o});else MN[i].on=false}};
// 琉璃块的位子：第 r 格（1 起）
const at=(r,s)=>r<=0?[0,0,-.92]:[s?PX:-PX,0,RZ(r)];
// 桥照这一局摆好：破掉的留洞；path 走过的亮不亮
function layBridge(g,path){const q=g?g.R:rowsOf(S.n);setBridge(q);for(let r=1;r<=RMAX;r++)for(const s of[0,1])Object.assign(PN[r][s],{on:r<=q?1:0,st:g&&g.bk[r-1]&&g.th[r-1]===s?1:0,lit:path&&g&&g.th[r-1]!==s&&r<=g.r?1:0,hot:0,dip:0,c:(r-1)%5})}
// 什么都收干净
function fresh(){for(const q of RUN)q.kill();RUN.clear();MO.fill(null);busy=false;A.tk++;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,push:0,wd:.12,fr:null,b:0,hi:-1,ck:0,cy:0,cut:0,sd:0,nx:null,tn:0,tj:0,ln:0,fx:0,fz:0,fs:0,by:''});V.fade=1;V.dim=1;V.wv[3]=0;V.rad=0;V.ca=0;V.wind=.12;GT.open=0;GT.lit=.25;LK.k=1;CSEAT.on=false;sweep();for(const m of MN)m.on=false}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({draw:toDraw,ready:toReady,over:toOver})[g.ph]()}
// 首页：大家在岸边站成一排，隔一阵子有人跳一下
function heroStep(dt){if(mode!=='home'||busy||calm.matches)return;A.wt+=dt;if(A.wt>1.5){A.wt=0;let i=fair(S.n);if(i===A.hi&&S.n>1)i=(i+1)%S.n;A.hi=i;const m=MN[i];if(!m.on)return;leap(i,m.p.slice(),.42,.42);m.face=3;later(1.1,()=>{m.face=0})}}
// —— 抽签：光在小金人头上跳来跳去，停在谁那里谁先走 ——
function toDraw(){const g=S.g,n=g.n;fresh();layBridge(g);mood(.55,.6,.8);lineUp(n,{lit:.30});busy=true;setM('draw');sfx.wind(.12);const f=whoOf(g),L=[],N=n*2+fair(n)+3;for(let i=N;i>=0;i--)L.push(((f-i)%n+n*9)%n);let t=.35;L.forEach((i,j)=>{const last=j===L.length-1;later(t,()=>{for(let k=0;k<n;k++)MN[k].lit=k===i?1.15:.30;sfx.tick(j/L.length);if(last){sfx.draw();haptic(24);const m=MN[i];leap(i,[m.p[0],0,m.p[2]+.30],.44,.55);m.face=1;busy=false;ui.drawn()}});t+=.075+.30*Math.pow(j/L.length,4)})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='ready';save();sfx.swish();cutTo(()=>{ui.hide();toReady()})}
// —— 轮到谁：站在岸边，回头看你 ——
function toReady(){const g=S.g,p=whoOf(g);fresh();g.r=0;layBridge(g);mood(.85,1,.95);A.who=p;put(p,{p:[.10,0,.30],yaw:.32,face:g.fl[p]?1:0});setM('ready');sfx.wind(.14);later(.30,()=>{if(mode==='ready'&&!busy){sfx.pass();leap(p,[.10,0,.30],.36,.30)}})}
function stepUp(){const g=S.g,p=A.who;if(busy||mode!=='ready')return;busy=true;sfx.up();haptic(12);const m=MN[p];m.face=0;m.look=[0,0];go(p,{yaw:PI},.34);later(.20,()=>leap(p,at(0),.34,.22,()=>{busy=false;A.wt=0;ui.pads()}));setM('walk')}
// —— 选一边跳过去 ——
function tap(s){const g=S.g;if(mode!=='walk'||busy||V.fade<.6)return false;const p=A.who,o=hop(g,s);if(!o)return false;if(o.hole){lean(p,s);return false}save();if(S.ok<9){S.ok++}
 const r=o.r+1,b=at(r,s),m=MN[p],q=PN[r][s],tk=A.tk,known=!o.first;A.wt=0;m.wob=0;m.look=[0,0];m.face=known?0:1;A.b=r;A.sd=s;A.tj=NOW;A.nx=null;mode='jump';B.dataset.m='jump';ui.hud();ui.hint('');ui.pads();sfx.jump();const dx=b[0]-m.p[0],dz=b[2]-m.p[2],y=PI-Math.atan2(dx,-dz)*.55;seq().tw(0,.16,k=>{m.yaw=mix(m.yaw,y,k)});
 leap(p,b,known?.36:.46,known?.46:.66,()=>{if(tk!==A.tk)return;mode='land';B.dataset.m='land';sfx.land(r);haptic(10);A.shake=Math.max(A.shake,.004);seq().tw(0,.5,k=>{q.dip=Math.sin(Math.min(1,k*3)*PI/2)*(1-k*.5)});seq().tw(0,.2,k=>{m.yaw=mix(m.yaw,PI,k)});
  if(known){later(o.ok?.02:.26,()=>{if(tk===A.tk)o.ok?safe(o):crack2(o)});return}
  // 第一次有人踩：吱……。厚的薄的一样长、一样的样子，越后面越久
  const d=.42+.055*o.r+fair(100)/100*.34;A.ck=d;sfx.creak(d);seq().tw(0,d,k=>{q.hot=k;m.wob=.35*k});mood(.42,.72,.5,6);later(d,()=>{if(tk!==A.tk)return;sfx.hush();A.cs=0;if(!o.ok)later(Math.max(0,.10-spk()),()=>{if(tk===A.tk){A.cs=1;sfx.crash(1)}});later(.10,()=>{if(tk===A.tk)o.ok?safe(o):crack2(o)})})});return true}
// 想跳去洞那里：身体往那边探一下，缩回来
function lean(p,s){const m=MN[p];if(A.ln&&NOW-A.ln<500)return;A.ln=NOW;sfx.ui();haptic(8);ui.hint('那一块已经破了');seq().tw(0,.42,k=>{const e=Math.sin(k*PI);m.rol=(s?-1:1)*.16*e;m.look=[(s?-1:1)*.5*e,.3*e]})}
// 稳了：里面亮起来
function safe(o){const g=S.g,r=o.r+1,q=PN[r][o.s],m=MN[o.p],a=q.hot;mood(.85,1,.95);sfx.safe(r,o.first);haptic(o.first?[14,20,14]:8);m.wob=0;m.face=o.first?3:0;if(o.first&&!o.win)ui.wen();seq().tw(0,.18,k=>{q.lit=EZ.out2(k);q.hot=a*(1-k)});const p=m.p.slice();if(o.first){sparks([p[0],.06,p[2]],16,1.7);seq().tw(0,.5,k=>{LA[0].i=1.5*(1-k)});lamp(0,[p[0],.5,p[2]],[1,.80,.42],1.5,.7)}
 if(o.win){busy=true;later(.45,toWin);return}
 A.b=r;A.wt=0;A.tn=o.first?NOW:NOW-999;mode='walk';B.dataset.m='walk';const left=g.R-r;ui.hud();ui.pads();if(left<=2&&!g.kn[r]){ui.hint(left===1?'最后一格':'还差两格');sfx.last(left)}later(.5,()=>{if(mode==='walk'&&A.b===r)m.face=0});if(A.nx&&!o.first&&g.kn[r]&&NOW-A.nx[1]<420){const s=A.nx[0];later(.03,()=>{if(mode==='walk'&&A.b===r)tap(s)})}A.nx=null}
// —— 炸碎，掉下去 ——
const FALLT=2.75;
function crack2(o){const r=o.r+1,q=PN[r][o.s],p=o.p,m=MN[p],c=at(r,o.s);busy=true;A.fx=c[0];A.fz=c[2];A.fs=o.s?1:-1;A.by='';setM('fall');mood(.95,1.15,1.1,12);q.st=1;q.hot=0;q.dip=0;A.ts=.22;crash(r,o.s,1);if(!A.cs)sfx.crash(1);A.cs=0;/* 声音先叫，喇叭慢多少就早多少 */A.shake=.050;V.rad=calm.matches?0:.22;haptic([90,30,60,20,40]);wave([c[0],0,c[2]],.030,.9,1.5);lamp(0,[c[0],-1.6,c[2]],[1,.70,.34],2.6,1.2);seq().tw(0,1.1,k=>{LA[0].i=2.6*(1-k)*(1-k)}).tw(.38,.5,k=>{A.ts=mix(.22,1,k)});m.face=1;m.wob=0;back(p,o.s?-1:1,.10);pose(p,'fall',.10);later(.20,()=>sfx.fall());tumble(p,[c[0]*.12,.9,.25],.22);later(.62,()=>ui.fall(p,r));endFall()}
// 站太久：一阵大风
function blow(){const g=S.g,p=A.who,m=MN[p],s=m.p[0]>0?1:m.p[0]<0?-1:fair(2)*2-1,r=g.r;if(mode!=='walk'||busy)return;drop(g,'w');save();busy=true;ui.hint('');A.fx=m.p[0];A.fz=m.p[2];A.fs=s;A.by='w';setM('fall');A.wd=1.4;sfx.blow();haptic([40,30,60]);m.face=1;back(p,-s,.25);pose(p,'fall',.18);A.b=r;tumble(p,[s*3.4,2.0,.3],.10);later(.45,()=>sfx.fall());later(.75,()=>ui.fall(p,-1));later(1.0,()=>{A.wd=.3});endFall()}
// 脚下空了：先低头看一眼，再回头看着你，然后才掉下去
function back(p,s,w){const m=MN[p],y=m.yaw,z=y>PI*.5&&s<0?TAU+.22*s:.22*s;seq().tw(0,w,k=>{m.look=[0,.7*k]}).tw(w+.04,.24,k=>{const e=EZ.out2(k);m.yaw=mix(y,z,e);m.look=[0,mix(.7,-.55,e)]})}
// 人往下掉：自己算重力，掉进云里就噗一声
function tumble(p,v,hold){const m=MN[p];if(MO[p])MO[p].kill();A.fr={p,v:v.slice(),w:[R(1.6,2.6)*(fair(2)?1:-1),R(-1.5,1.5)],t:-hold};A.cy=0}
function fallStep(dt){const f=A.fr;if(!f)return;f.t+=dt;if(f.t<0)return;const m=MN[f.p];f.v[1]-=7.6*dt;for(let j=0;j<3;j++)m.p[j]+=f.v[j]*dt;m.pit=mix(m.pit,-1.15,1-Math.exp(-dt*2.2));m.rol+=f.w[1]*dt*.5;if(m.p[1]<cloudY+.4){puff([m.p[0],cloudY,m.p[2]],1);sfx.puff();haptic(16);m.on=false;A.fr=null}}
function endFall(){const tk=A.tk,g=S.g;later(FALLT,()=>{if(tk!==A.tk||mode!=='fall')return;nextTurn()})}
function nextTurn(){busy=false;cutTo(()=>{ui.hide();toReady()})}
// —— 到岸：宫门打开，走过的路从头亮到尾，换到对面看回来 ——
function toWin(){const g=S.g,p=g.win,m=MN[p],z=RZ(g.R)-2.2,tk=A.tk;busy=true;setM('win');A.cut=0;m.face=3;m.look=[0,0];sfx.jump();leap(p,[0,0,z],.52,.8,()=>{if(tk!==A.tk)return;sfx.land(g.R+1);A.shake=.006});mood(1,1.1,1.15);
 later(.45,()=>{sfx.gate();seq().tw(0,1.5,k=>{GT.open=EZ.io(k);GT.lit=.25+.95*EZ.io(k)})});
 later(1.75,()=>{if(tk!==A.tk)return;A.cut=1;CM.k=null;m.yaw=PI*2-.0;pose(p,'stand',0);m.p=[0,0,z];go(p,{p:[0,0,z+.55]},.4);const N=g.R;for(let r=1;r<=N;r++)for(const s of[0,1])PN[r][s].lit=0;sfx.run(N);for(let r=1;r<=N;r++)later(.05+.09*r,()=>{const s=1-g.th[r-1],q=PN[r][s];seq().tw(0,.20,k=>{q.lit=EZ.out2(k)})});
  const T=.05+.09*N+.28;later(Math.max(0,T-hitOf('win',.5)),()=>sfx.win());later(T-.12,()=>ui.win(p));later(T,()=>{if(tk!==A.tk)return;A.cut=2;CM.k=null;leap(p,[0,0,z+.55],.5,.75,()=>pose(p,'cheer',.12));pose(p,'cheer',.12);A.shake=.024;wave([0,.8,z],.022,.9,1.6);gold(80,z);haptic([60,30,40,20,60]);busy=false;A.wt=0});later(T+3.6,()=>{if(tk===A.tk&&mode==='win')afterWin()})})}
function sparks(p,n,v){for(let i=0;i<n;i++){const a=R(0,TAU),q=v*R(.3,1);emit({k:3,x:p[0]+Math.cos(a)*.2,y:p[1],z:p[2]+Math.sin(a)*.2,vx:Math.cos(a)*q*.8,vy:R(.6,1.6)*v*.8,vz:Math.sin(a)*q*.8,g:4,dr:1.1,s:R(.006,.013),c:[2.2,1.35,.5],a:1,L:R(.3,.8),st:R(1.5,3),fi:.01,fo:.3,fl:-99})}}
function gold(n,z){for(let i=0;i<n;i++)emit({k:1,x:R(-2.2,2.2),y:R(2.4,6),z:z+R(-2,1.8),vx:R(-.25,.25),vy:R(-.3,0),vz:R(-.25,.25),g:.8,dr:1.1,w:R(-6,6),s:R(.02,.045),c:[1.5,.95,.35],L:R(1.8,3.6),fi:.1,fo:1,fl:-9})}
function afterWin(){const g=S.g;cutTo(()=>{ui.hide();loserOf(g)>=0?toLose():toOver()})}
// —— 铺路石：坐在一小朵云上，头晕 ——
function toLose(){const g=S.g,l=loserOf(g);fresh();layBridge(g);busy=true;mood(.8,.95,.8);A.who=l;CSEAT.on=true;CSEAT.p=[0,-3.2,3.2];put(l,{p:[0,-2.95,3.2],yaw:.15,face:2});pose(l,'sit',0);setM('lose');const tk=A.tk,q=hitOf('lose',.05);later(Math.max(0,.55-q),()=>sfx.lose());later(.62,()=>{ui.lose(l);A.shake=.012;haptic(24);busy=false;A.wt=0});later(4.6,()=>{if(tk===A.tk&&mode==='lose')cutTo(()=>{ui.hide();toOver()})})}
// 头上几颗小星星绕圈
function dizzy(dt){if(mode!=='lose'||calm.matches)return;A.dz=(A.dz||0)-dt;if(A.dz>0)return;A.dz=.07;const m=MN[A.who],a=V.t*4.4;for(const o of[0,PI])emit({k:0,x:m.p[0]+Math.cos(a+o)*.50,y:m.p[1]+1.22+.05*Math.sin(a*2),z:m.p[2]+Math.sin(a+o)*.34,s:.026,c:[1.5,1.05,.42],a:.95,L:.42,dr:0,fi:.02,fo:.38,fl:-99})}
function toOver(){const g=S.g,p=g.win,z=RZ(g.R)-2.2;fresh();layBridge(g,true);mood(.95,1,1.05);GT.open=1;GT.lit=1;put(p,{p:[0,0,z+.55],yaw:0,face:3});pose(p,'cheer',0);later(1.2,()=>pose(p,'stand',.4));A.cut=2;setM('over');if(g.n===1&&g.nw){g.nw=0;sfx.record()}}
// —— 等他选：起风、晃、吹下去 ——
function walkStep(dt){if(mode!=='walk'||busy)return;const hid=!$('sheet').hidden;if(hid)return;A.wt+=dt;const m=MN[A.who],k=clamp((A.wt-GUST)/(WAIT-GUST));A.wd=.14+1.15*Math.pow(k,1.4);m.wob=k;if(k>0&&m.w.teeter<.5&&A.wt>GUST+.2)pose(A.who,'teeter',.5);if(k<=0&&A.wt>1.6&&A.wt-dt<=1.6)seq().tw(0,1.1,q=>{m.look=[.95*Math.sin(q*PI),.12*Math.sin(q*PI)]});if(k>.33){m.face=1;if(A.wt-dt<=GUST+.33*(WAIT-GUST))ui.hint('快选，要被风吹下去了')}if(A.wt>=WAIT)blow()}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;   // low 手机横着拿
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),14);for(const e of document.querySelectorAll('.who h2'))fit(e,22)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const WALK=['walk','jump','land'];
const ui={
 hide(){$('stp').className='';$('hint').className='';$('wen').className=''},
 drawn(){if(mode==='draw'){VIEW.draw($('panel'));measure();fits()}},
 hint(t){const e=$('hint');if(!t){e.className='';return}txt(e,t);e.className='on'},
 // 现在走的人、走到第几格
 hud(){const g=S.g,on=!!g&&WALK.includes(mode);$('hud').className=on?'on':'';if(!on)return;txt('hdN',nameOf(A.who));txt('hdT',A.b?'第 '+A.b+' 格，还有 '+(g.R-A.b)+' 格':'一共 '+g.R+' 格');const d=$('hdD');while(d.children.length<g.R)d.append(el('i'));while(d.children.length>g.R)d.lastChild.remove();[...d.children].forEach((e,i)=>{e.className=i<A.b-(mode==='walk'?0:1)?'ok':g.bk[i]?'hole':''})},
 // 左右两颗大按钮：破掉的那一边写明白
 pads(){const g=S.g,on=!!g&&WALK.includes(mode);$('pads').className=on?'on':'';if(!on)return;const r=mode==='walk'?A.b:g.r,n=r<g.R&&g.bk[r];[$('pL'),$('pR')].forEach((b,s)=>{const x=!!n&&g.th[r]===s;b.classList.toggle('hole',x);b.classList.toggle('go',mode==='walk'&&!x&&!busy);txt(b.lastElementChild,x?'破了':s?'右':'左');b.setAttribute('aria-label',(s?'跳右边':'跳左边')+(x?'，已经破了':''))})},
 fall(p,r){const g=S.g;r>0?stamp('cra','碎了',nameOf(p),r===1?'第 1 格就掉下去了':'碎在第 '+r+' 格','l'):stamp('blo','吹走了',nameOf(p),'站太久，被风吹下去了','l')},
 // 第一次有人踩、踩对了：「稳！」跳一下
 wen(){const e=$('wen');e.className='';void e.offsetWidth;e.className='on'},
 win(p){const g=S.g;stamp('win','到岸',nameOf(p),g.n===1?(g.fl[0]?'掉了 '+g.fl[0]+' 次'+(g.nw?'，最好的一次':''):'一次都没掉'):g.fl[p]?'掉了 '+g.fl[p]+' 次，第一个走到':'一次都没掉，直接走到','w')},
 lose(p){const g=S.g;stamp('los','铺路石',nameOf(p),'掉了 '+g.fl[p]+' 次，路是他铺出来的','l')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
const who=(s,n,t)=>{const h=el('div','ph who');h.append(el('p','sm',s),el('h2',null,n),el('p',null,t));return h};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const endB=()=>btn('结束','',()=>{sfx.ui();goHome(true)});
const holes=g=>g.bk.reduce((a,b)=>a+b,0);
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead'),bs=el('p','bst');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.hidden=S.n<2;if(S.n<2)showNm=false;tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;bs.hidden=S.n>1||!S.best;bs.textContent=S.best===1?'最好的一次：一次都没掉':'最好的一次：掉 '+(S.best-1)+' 次就到岸';st.textContent=S.n>1?two(S.n)+'个人开始':'自己走走看';const h=S.g;S.g=null;layBridge(null);S.g=h;lineUp(S.n,{yaw:0});measure()};
  ld.textContent='每一格左右两块，一块厚，一块薄。点左边或右边跳过去，踩到薄的就整块炸碎，换下一个人从头走。先到对岸的赢。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm,bs);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){const g=S.g;p.replaceChildren();if(busy)p.append(who('抽签','谁先走？','光停在谁那里，谁先走。'));else p.append(who('抽到了',nameOf(whoOf(g))+'先走','后面照着座位轮，掉下去就换人。'),btn('开始','pri',endDraw))},
 ready(p){const g=S.g,i=whoOf(g),h=holes(g),f=g.fl[i];p.append(who(g.n>1?'把手机交给':f?'第 '+(g.k+1)+' 次':'准备好了吗',g.n>1?nameOf(i):f?'再来一次':'从岸边出发',!g.k?'厚的会亮，薄的会炸碎。站太久会被风吹下去。':h?'桥上破了 '+h+' 个洞。没有破的那几格，要靠记。':'走过的路不会亮着，要靠记。'),btn('站上去','pri',stepUp),acts(endB()))},
 over(p){const g=S.g,L=loserOf(g);p.append(head(g.n>1?nameOf(g.win)+'到岸':'到岸了',g.n>1?'':g.fl[0]?'掉了 '+g.fl[0]+' 次':'一次都没掉'));
  if(g.n>1){const l=el('div','lst'),tl=S.sn===g.n&&S.sc.some(v=>v>1)||S.sn===g.n&&S.sc.filter(v=>v>0).length>1;rankOf(g).forEach(i=>{const w=i===g.win,r=el('p',w?'wn':i===L?'hi':'');r.append(el('b',null,nameOf(i)),el('i',null,w?'到岸':i===L?'铺路石':''),el('span',null,w?'':g.far[i]?'到第 '+g.far[i]+' 格':g.fl[i]?'第 1 格就掉':'还没轮到'),el('strong',null,tl?'到岸 '+S.sc[i]+' 次':g.fl[i]?'掉 '+g.fl[i]+' 次':''));l.append(r)});l.onscroll=()=>more(l);p.append(l)}else p.append(el('p','bst',S.best===1?'最好的一次：一次都没掉':'最好的一次：掉 '+(S.best-1)+' 次'));
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(true)})}
function homeSet(){const g=S.g;S.g=null;fresh();layBridge(null);lineUp(S.n,{yaw:0});S.g=g;mood(.95,1.05,1);A.wt=.4}
function setM(m){mode=m;B.dataset.m=m;ui.hint('');$('wen').className='';if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;ui.hud();ui.pads();measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1];                                             // 面板以外的空位
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(WALK.includes(mode)){BX[1]=56+IN[0];BX[3]=h-IN[2]-(wide()?low()?18:30:Math.min(170,h*.2))}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 把 p 这一点钉在画面高度 y（0 顶 1 底）那里
function pin(c,p,y){const ce=Math.cos(c[0]),f=[-Math.sin(c[1])*ce,-Math.sin(c[0]),-Math.cos(c[1])*ce],u=V3.x([Math.cos(c[1]),0,-Math.sin(c[1])],f),q=V3.add(V3.sub(p,[c[3],c[4],c[5]]),f,c[2]);c[8]=1-2*y-V3.dot(q,u)/(V3.dot(q,f)*Math.tan(c[6]/2));return c}
// 看哪里：每一种场面的镜头。人走一格，镜头跟一格；炸碎的时候往下看着他掉
function shotOf(){const W=G.cw,H=G.ch,w=wide(),t=V.t,q=calm.matches?0:1,sw=q*Math.sin(t*.23),g=S.g,m=MN[A.who]||MN[0],bx=[BX[0]+6,BX[1]+4,BX[2]-6,BX[3]-4];
 if(mode==='home'||mode==='draw'){const n=mode==='draw'&&g?g.n:S.n,x=n>4?1.75:n>1?.5+.49*(n-1):.75;return fitCam({el:.16+.02*q*Math.sin(t*.31),az:.13*q*Math.sin(t*.27),tgt:[0,.7,0],fov:.74,pts:[[-x-.1,0,.9],[x+.1,0,.9],[-x-.1,1.55,.2],[x+.1,1.55,.2],...(mode==='home'?[[0,2.1,0]]:[])],box:bx})}
 if(mode==='ready')return fitCam({el:.17,az:-.17+.05*sw,tgt:[.1,.6,.3],fov:.70,pts:[[-.62,0,.5],[.85,0,.5],[-.62,1.62,.3],[.85,1.62,.3]],box:bx});
 // 掉下去：碎的时候从上面看着那个洞；人往下掉，镜头跟着他一起钻过那个洞，掉进云里。被风吹的在桥旁边掉，镜头跟出去
 if(mode==='fall'){const p=m.p,y=m.on?p[1]:cloudY+.4,d=clamp(-y/6.8),c=calm.matches;if(A.by==='w')return[mix(.62,1.12,d),A.fs*(.10+.22*d),w?6.4:7.4,p[0]*.92,y*.50+.2,A.fz-.1,.80,0,w?-.10:-.06,.05*q*A.fs*d];const e=clamp(d*3.2);return[mix(.86,c?1.30:1.485,e),A.fs*.05*(1-e),mix(w?4.9:5.6,c?6:4.7,e),mix(A.fx,p[0],.5),c?-.4:Math.min(0,y+.4)*.80,A.fz-.18*(1-e),.86,0,w?-.10:-.14*(1-d*.5),.10*q*A.fs*d]}
 if(mode==='win'){const R0=g.R,z=RZ(R0)-2.2;if(!A.cut)return fitCam({el:.30,az:.06*sw,tgt:[0,.6,z],fov:.72,pts:[[-1.4,0,z+1.2],[1.4,0,z+1.2],[-1.5,2.7,z-1.2],[1.5,2.7,z-1.2]],box:[W*.05,H*.14,W*.95,H*.92]});// 走过的路从头亮到尾：镜头停在高处，看得到整座桥；最后那一下直接切到人
  if(A.cut===1)return fitCam({el:w?.50:.74,az:.10,tgt:[0,0,z/2],fov:.62,pts:[[-1.7,0,-1.2],[1.7,0,-1.2],[-1.7,0,z],[1.7,0,z],[0,2.9,z-1.2]],box:[W*.04,H*(w?.06:.10),W*.96,H*.96]});
  return fitCam({el:.10+.02*q*Math.sin(t*.4),az:.16*q*Math.sin(t*.33),tgt:[0,.8,z+.5],fov:.66,pts:[[-.85,0,z+.9],[.85,0,z+.9],[-.85,1.75,z+.5],[.85,1.75,z+.5]],box:low()?[W*.03,H*.10,W*.49,H*.96]:w?[W*.2,H*.40,W*.8,H*.97]:[W*.06,H*(H<641?.44:.40),W*.94,H*.92]})}
 if(mode==='lose')return fitCam({el:.10,az:.12*sw,tgt:[0,-2.4,3.2],fov:.66,pts:[[-1.05,-3.6,3.5],[1.05,-3.6,3.5],[-1.05,-1.45,3.3],[1.05,-1.45,3.3]],box:low()?[W*.03,H*.10,W*.49,H*.96]:w?[W*.2,H*.38,W*.8,H*.97]:[W*.06,H*(H<641?.44:.40),W*.94,H*.90]});
 if(mode==='over'){const z=RZ(g.R)-2.2;return fitCam({el:.13,az:.14*q*Math.sin(t*.29),tgt:[0,.9,z],fov:.70,pts:[[-1.2,-.1,z+.9],[1.2,-.1,z+.9],[-1.2,2.5,z-1],[1.2,2.5,z-1]],box:bx})}
 // 走的时候：人在画面下面三分之一，前面三格看得清楚，最上面看得到宫门
 const r=A.b,p=at(r,A.sd||0),z=p[2],n=Math.min(g.R+1.4,r+3.2),zz=r<=0?-.92:z,lk=mode==='land'?.09:0,f=RZ(Math.max(1,n));
 const x=w?2.5:1.62;return pin(fitCam({el:(w?.60:.55)-lk*.5,az:(p[0]*-.045)+.02*sw,tgt:[p[0]*.22,0,zz-1.6],fov:.84-lk,pts:[[-x,0,zz+.3],[x,0,zz+.3],[-x,0,f],[x,0,f],[p[0],1.35,zz]],box:bx}),[p[0]*.3,0,zz],low()?.82:w?.78:.71)}
function camera(dt){const t=mode==='fall'?.16:mode==='jump'?.30:mode==='land'?.38:mode==='walk'?.36:mode==='win'?(A.cut?.34:.42):.45;camTo(shotOf(),CM.k?t:0,dt);
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake,wd=calm.matches?0:Math.max(0,V.wind-.3)*.006;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8+nz1(V.t*2.3,3)*wd,nz1(A.shT*1.13,7)*am+nz1(V.t*1.9,5)*wd];V.roll+=nz1(A.shT*.7,3)*am*.4+nz1(V.t*1.3,2)*wd*.8}
// 空中飘的金粉，风大就横着飞
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<220){A.di=mix(.12,.03,clamp(V.wind));const e=V.tgt,k=V.wind;emit({x:e[0]+R(-3.5,3.5)-k*2,y:e[1]+R(-1,2.6),z:e[2]+R(-2.5,3),vx:R(-.05,.05)+k*R(1.2,3.4),vy:R(-.02,.08),vz:R(-.05,.05),k:0,s:R(.006,.014),c:[.95,.66,.30],a:.42,L:R(1.6,4)/(1+k),dr:.1,fi:.5,fo:.8,fl:-99})}}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if(mode==='win'||mode==='lose')A.wt+=dt;
 V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;const d=dt*A.ts;heroStep(dt);walkStep(dt);fallStep(d);dizzy(dt);if(mode!=='walk'&&mode!=='fall')A.wd=mix(A.wd,.14,1-Math.exp(-dt*3));const w0=V.wind;V.wind=mix(V.wind,A.wd,1-Math.exp(-dt*(A.wd>V.wind?2.2:3.4)));if(mode==='walk'||mode==='fall'){A.wn=(A.wn||0)-dt;if(A.wn<=0){A.wn=.1;sfx.wind(V.wind)}}stepG(d);stepP(d);dustIdle(dt);camera(dt)}
let last=0;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','ready','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();pace(raw)}}
// —— 手指：左半边跳左，右半边跳右。跳到一半先点的，知道答案的那几格会接着跳 ——
function side(s){if(mode==='walk'){if(NOW-(A.tn||0)<140)return;tap(s)}else if(mode==='jump'||mode==='land'){if(NOW-(A.tj||0)>170)A.nx=[s,NOW]}}
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();if(WALK.includes(mode)){side(e.clientX>innerWidth/2?1:0);return}
 if(busy)return;if(mode==='win'&&A.wt>1.4){skipTo(afterWin);return}if(mode==='lose'&&A.wt>1.4)skipTo(()=>cutTo(()=>{ui.hide();toOver()}))});
for(const[i,s]of[['pL',0],['pR',1]]){const b=$(i);b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();audioOn();b.dn=NOW;side(s)});b.onclick=e=>{if(e.detail===0||b.dn===undefined){audioOn();side(s)}b.dn=undefined}}
function skipTo(f){for(const q of RUN)q.kill();RUN.clear();A.tk++;f()}
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.target.closest&&e.target.closest('#pads')||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof LSnd!=='undefined'?new LSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.wind&&sndS.wind(.12)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;A.wt=0;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：左右方向键（或者 A、D）跳，空格键、回车键按那颗金色按钮
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.closest&&e.target.closest('input'))return;const s={ArrowLeft:0,KeyA:0,ArrowRight:1,KeyD:1}[e.code];if(s!==undefined&&WALK.includes(mode)){e.preventDefault();audioOn();side(s);return}if((e.code==='Space'||e.code==='Enter')&&!(e.target.closest&&e.target.closest('button,a'))){const b=$('panel').querySelector('.pri');if(b){e.preventDefault();b.click()}}});
addEventListener('resize',()=>{resize();IN=insets();measure();fits();CM.k=null});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：风停下来，回来重新算
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){if(mode==='walk'){A.wt=0;A.wd=.14;MN[A.who].wob=0;pose(A.who,'stand',0);ui.hint('')}save()}});
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){const g=S.g;S.g=null;fresh();mode='home';setBridge(RMAX);for(let r=1;r<=RMAX;r++)for(const s of[0,1])Object.assign(PN[r][s],{on:1,st:r===2&&s?1:0,lit:r===1?1:0,hot:r===3?.6:0,dip:0,c:(r-1)%5});lineUp(NMAX);MN[0].face=1;MN[1].face=2;MN[2].face=3;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.wind=1;GT.open=.5;GT.lit=1;CSEAT.on=true;CSEAT.p=[0,-1,2];lamp(0,[0,2,1],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,x:0,y:1,z:0,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});camTo(shotOf(),0);stepG(.02);draw();crash(2,1,1);puff([0,-1,0],1);stepG(.05);draw();fresh();S.g=g;mode='boot';CM.k=null}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['win','cra','blo','los','wen']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
