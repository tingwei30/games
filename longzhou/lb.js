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
// ===== 画面 1：底子（从「飞刀」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具 =====
// 坐标：x 向右，y 向上，z 朝镜头；水面 y=0，1 个单位 1 米。船头朝 +z，船不动，江水和两岸往后退
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（半径写负的 = 只照亮，不留倒影）；uFc：两岸灯火现在的颜色 × 多亮 ——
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
// 四周的灯：开机时算一次，存成一张图。端午夜的江上：两岸一排排灯火（存在 A，会跟着鼓点亮一下），头顶一串串灯笼，水里一条条倒影，天是黑的
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec4 env0(vec3 d,float f){
 vec3 L=mix(vec3(.0150,.0090,.0055),vec3(.0062,.0070,.0092),smoothstep(-.45,.35,d.y));
 L+=vec3(1.,.74,.46)*.040*bx(d,-6.,12.,vec2(1.15,.75),.55+f);
 L+=vec3(1.,.86,.62)*5.0*bx(d,-34.,44.,vec2(.26,.17),.045+f);              // 左上最大的一盏
 L+=vec3(1.,.80,.52)*1.5*bx(d,-16.,8.,vec2(.045,.22),.05+f)+vec3(1.,.78,.50)*1.0*bx(d,13.,-5.,vec2(.028,.26),.04+f)+vec3(1.,.82,.56)*1.3*bx(d,2.,26.,vec2(.22,.035),.04+f);
 L+=vec3(1.,.93,.80)*3.0*bx(d,38.,28.,vec2(.030,.40),.025+f);
 L+=vec3(1.,.86,.62)*2.4*bx(d,-4.,60.,vec2(.50,.042),.03+f)+vec3(1.,.88,.68)*2.8*bx(d,3.,78.,vec2(.80,.060),.035+f);
 L+=vec3(.42,.58,.90)*1.0*bx(d,-150.,40.,vec2(.10,.40),.08+f)+vec3(.42,.58,.90)*1.0*bx(d,150.,40.,vec2(.10,.40),.08+f);   // 背后一点冷的天光，勾出边
 // 两岸的灯火：很多小灯排成几行，越远越密
 float h=0.;for(int s=0;s<2;s++){float sg=s==0?-1.:1.;for(int i=0;i<9;i++){float fi=float(i),az=sg*(38.+13.*fi),el=3.+7.*fract(fi*.618)+2.*sin(fi*3.);h+=(1.5+1.3*fract(fi*.377))*bx(d,az,el,vec2(.030+.020*fract(fi*.73),.045),.03+f)+(.6+.5*fract(fi*.531))*bx(d,az+5.,el+9.,vec2(.05,.018),.03+f);h+=(.55+.45*fract(fi*.377))*bx(d,az,-el-9.,vec2(.028,.16),.05+f);}h+=.34*bx(d,sg*86.,5.,vec2(1.0,.10),.16+f);}
 h+=.55*bx(d,180.,5.,vec2(.55,.05),.10+f)+.35*bx(d,180.,-14.,vec2(.40,.12),.12+f);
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
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uWv,uWt;uniform vec2 uRc;uniform float uFd;   // uWt 镜头上的水珠：多少、哪一种排法、过了几秒

vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
 // 水花溅到镜头上：一颗颗水珠，把后面的画面折过来，慢慢往下滑、变小
 float dl=0.;if(uWt.x>.003){vec2 z=vec2(0.);
  // 刚泼上来：一层水从镜头上流过去
  {float s=uWt.x*exp(-uWt.z*3.6);if(s>.01){vec2 p=u0*vec2(uAs,1.);float a=vn(p*2.4+vec2(uWt.y,uWt.z*2.6)),b=vn(p*5.1+vec2(-uWt.y,uWt.z*4.1)),e=vn(p*1.3+vec2(uWt.y*.7,uWt.z*1.5));z+=(vec2(a,b)-.5)*vec2(.10,.16)*s+vec2(0.,(e-.5)*.10*s);dl+=(smoothstep(.60,.84,a*.6+b*.4)*.55-smoothstep(.42,.20,a*.6+b*.4)*.30)*s;}}
  for(int L=0;L<3;L++){float n=L==0?7.:L==1?15.:33.,pr=uWt.x*(L==0?.16:L==1?.26:.40);vec2 p=u0*vec2(uAs,1.)*n+float(L)*17.3+uWt.y,i,f;p.y+=uWt.z*uWt.z*(L==0?.10:.03)*n*.10;i=floor(p);f=fract(p)-.5;float h=h21(i+3.7);if(h>pr)continue;
   float q=smoothstep(0.,.5,(pr-h)/pr),r=(.10+.26*h21(i+1.9)*h21(i+5.3))*(.45+.55*q);vec2 c=(vec2(h21(i+7.1),h21(i+13.7))-.5)*(1.-2.4*r),e=(f-c)*vec2(1.,.82);float d=length(e)/r;if(d>=1.)continue;float k=sqrt(1.-d*d);z=-e/n/vec2(uAs,1.)*(1.7*k+.5);dl=smoothstep(.50,.08,length(e/r-vec2(-.34,.42)))*.55+.30*smoothstep(.72,1.,d)*step(0.,e.y)-.14*smoothstep(.72,1.,d)*step(e.y,0.);}u+=z;}
 if(uRad>.001){vec2 d=(u-uRc)*uRad*smoothstep(.10,.55,length((u-uRc)*vec2(uAs,1.))/max(uAs,1.));float j=h21(gl_FragCoord.xy+fract(uT*7.)*83.),W=0.;c=vec3(0.);for(int i=0;i<22;i++){float f=(float(i)+j)/22.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=tm(c);{float y=max(c.r,max(c.g,c.b)),w=smoothstep(.02,.30,(c.r-c.b)/(y+.02))*step(c.b,c.g)*(1.-smoothstep(.04,.55,y));c*=mix(vec3(1.),vec3(1.05,.875,.70),w);}c=pow(c,vec3(1./2.2));
 c=clamp(c*(1.+.5*dl)+max(dl,0.)*vec3(.30,.25,.17),0.,1.);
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
// 牌楼匾上的字
function plaqCv(t){const[c,k]=cv2(768,256);k.textAlign='center';k.textBaseline='middle';const A=[...t],z=Math.min(200,700/A.length);k.font='900 '+z+'px '+FNT;k.lineWidth=z*.03;A.forEach((g,i)=>{const x=384+(i-(A.length-1)/2)*z*1.12;k.strokeText(g,x,132);k.fillText(g,x,132)});return c}

const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：[哪一队 0 金 1 玉, 发多亮, 变多金, 湿不湿] ——
const BI={hed:0,jaw:1,hul:2,tal:3,drm:4,stk:5,pad:6,gat:7,lan:8};
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec4 l=vec4(aP,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);vec3 n=octd(aN);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=int(aC.z*255.+.5);vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 船的皮（金龙黑漆贴金、玉龙翡翠包金） 1 真的金 2 黑漆 3 深红 4 龙眼 5 木头 6 象牙 7 鼓皮、灯罩
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uPq,uFg;uniform vec4 uEy[2];uniform vec3 uTh;uniform sampler2D uTx;   // uMr 倒影那一遍；uPq 匾的中心 y、宽、高、前面在哪里；uFg 远的地方多雾；uTh 喉咙
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
vec3 amb(vec3 N){return mix(vec3(.066,.038,.022),vec3(.052,.054,.062),N.y*.5+.5)*uAmb;}
vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx,float k){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.15+cc*1.2*k+.42*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.055,.024,.0095),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vM+.5);vec3 P=vL*(vB==6||vB==8?2.4:1.15);float jd=m==0?vG.x:0.;
 if(m==1||m==0&&jd<.5){c=gld(B,V,w3,P,A,cc,cx,m==0?1.35:1.);}
 else if(m==0){ // 翡翠：浓的绿，里面有云絮，凸的棱包金
  vec3 rl=refract(-toL(V),B,.66);float n1=tw((vL+rl*.05)*.95+.23,w3),n2=tw((vL+rl*.12)*2.3+.4,w3),n3=tw((vL+rl*.03)*.55+vec3(.4,.1,.7),w3),cl=smoothstep(.26,.78,n1*.74+n2*.26),v2=smoothstep(.060,.0,abs(n3-.5))*.5;
  vec3 bs=mix(vec3(.0030,.070,.036),vec3(.024,.255,.125),cl);bs=mix(bs,vec3(.22,.58,.37),v2*cl)*(1.-.75*cc)*(.30+.70*A);vec3 n=toW(normalize(B+trs(vL*1.2,w3)*.035)),R=reflect(-V,n);float nl=max(dot(n,uKey),0.),sh=shadow(vS,.0022+.003*(1.-nl),1.8),wr=max((dot(n,uKey)+.45)/1.45,0.);
  c=bs*(uKeyC*wr*mix(.28,1.,sh)*.46+amb(n)*1.6+dif(vW,n)*1.1+uFc*.10);c+=vec3(.05,.46,.24)*pow(1.-nv,2.2)*(.05*uAmb+.03)*(.4+.6*A);c+=(.050+.70*fr)*(env(R,.05)*1.5+lan(vW,R,.08)*1.6)*A+uKeyC*nl*sh*min(ggx(max(dot(n,normalize(V+uKey)),0.),.12),24.)*.06;
  float g=smoothstep(.30,.62,cx+.10*(n2-.5));if(g>.01)c=mix(c,gld(B,V,w3,P,A,0.,cx,1.),g*.92);}
 else if(m==2){ // 黑漆：匾上有字
  float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0062,.0046,.0038)*(.7+.6*b);s.F0=vec3(.052);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.03));s.ro=.14+.10*b;s.ao=A;c=lit(s,vW,vS,1.7);
  if(vB==7&&B.z>.7){vec2 q=vec2(vL.x/uPq.y+.5,.5-(vL.y-uPq.x)/uPq.z);if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){vec4 t=texture(uTx,q);float tx=smoothstep(.40,.60,t.b);vec3 g1=toW(normalize(B+vec3(t.rg-.5,0.)*vec3(2.2,-2.2,0.)));gK=vec3(.05,.018,.003);c=mix(c,gold(g1,V,vW,vS,vec3(1.,.640,.190),.18,1.,1.6)*1.5+vec3(.40,.20,.04)*.5,tx);}}}
 else if(m==3){float b=tw(vL*3.1,w3);Sf s;s.alb=mix(vec3(.090,.0040,.0040),vec3(.32,.020,.014),smoothstep(.35,.68,b))*(1.-.6*cc)*(.25+.75*A);s.F0=vec3(.055);s.em=vec3(1.,.30,.05)*vG.y*.62*smoothstep(.62,.05,length(vL-uTh))*(.10+.90*A*A)*(1.-.85*cc)*(.55+.9*cx);s.N=toW(normalize(B+trs(vL*3.,w3)*.10));s.ro=.17;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 龙眼
  int i=vL.x>0.?1:0;vec3 q=(vL-uEy[i].xyz)/uEy[i].w;q.z*=.4;float r=length(q),a=atan(q.y,q.z),st=texture(uNz,vec2(a/6.28318*7.,r*.32)).x;vec3 ir=mix(vec3(1.,.66,.14),vec3(.70,.18,.016),smoothstep(.15,1.,r+.3*(st-.5)));Sf s;s.alb=ir*.42;s.F0=vec3(.05);s.em=ir*(.16+2.4*vG.y*vG.y)*(.6+.8*st)*(.4+.6*A);s.N=N;s.ro=.09;s.ao=A;c=lit(s,vW,vS,1.6);}
 else if(m==5){ // 木头：老杉木，顺着长的方向
  vec3 q=vB==6?vL.xzy:vB==2?vL.zyx:vL.xzy;float g1=texture(uNz,vec2(q.x*2.6+q.y*1.7,q.z*.18)).x,g2=texture(uNz,vec2(q.x*9.+q.y*6.,q.z*.5+.3)).y,gr=clamp(.5+1.9*(g1-.5)+1.2*(g2-.5),0.,1.);Sf s;s.alb=mix(vec3(.030,.0125,.0060),vec3(.215,.100,.044),gr)*(1.-.5*cc)*(1.-.45*vG.w);s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.2,w3)*.10));s.ro=mix(.42,.20,vG.w)+.10*(g2-.5);s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==6){float b=tw(vL*2.2,w3);Sf s;s.alb=mix(vec3(.50,.36,.20),vec3(.80,.73,.60),clamp(A*1.25-.15+.5*(b-.5),0.,1.));s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*vec3(2.,1.,2.),w3)*.10));s.ro=.24;s.ao=A;c=lit(s,vW,vS,1.7);}
 else{ // 鼓皮、灯罩：后面的光透过来
  float b=tw(vL*1.7,w3),lp=vB==8?1.:0.;Sf s;s.alb=mix(vec3(.46,.34,.20),vec3(.62,.50,.33),b)*(.5+.5*A);s.F0=vec3(.04);s.em=vec3(1.,.55,.17)*(lp*(.55+.75*b)*(.35+.65*nv)*(.9+.6*vG.y)+(1.-lp)*vG.y*.55);s.N=toW(normalize(B+trs(vL*2.,w3)*.05));s.ro=.5;s.ao=A;c=lit(s,vW,vS,1.7);}
 {float k=pow(1.-nv,3.6)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(uFc*.8+vec3(.10,.13,.18)*uAmb)*k*(.20+.50*A)*(m==1||m==0&&jd<.5?vec3(1.05,.60,.18):m==0?vec3(.35,.80,.52):vec3(m==3||m==5?.35:m==2?.55:1.));}   // 背后灯火勾出来的边
 c+=(m==0&&jd>.5?vec3(.10,.95,.50)*(.35+.65*A)*1.3:vec3(1.,.62,.20)*(m<2?1.:.2))*vG.z*.05*uAmb;
 {float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);c=mix(c,uFc*.030+vec3(.006,.0052,.0050),f);}
 c*=mix(.55,1.,smoothstep(-.02,.28,vW.y));
 o=vec4(keep(c)*uDim,1.);}`;
// —— 两岸：一排排点着灯的老房子，贴在左右两道墙上，照距离往后退；天、远山、星星。画在小张里，再糊一次就是失焦的灯火 ——
const FSK=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uCam,uF,uR,uU,uFc;uniform vec4 uPj;uniform float uT,uFl,uK,uS,uFw;   // uS 划了几米；uFl 1 = 倒影；uFw 烟火把天照亮多少
float h1(float n){return fract(sin(n*127.1)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 bank(vec2 p,float sd,float D){ // p.x 沿着岸几米，p.y 多高
 vec3 c=vec3(0.);float al=0.;
 {float W=21.,id=floor(p.x/W+sd*.27),x=(fract(p.x/W+sd*.27)-.5)*W+4.*(h1(id+3.)-.5),y=p.y;const float T=1.35;float fl=floor(y/T),fy=fract(y/T),w=2.05-.26*fl,ax=abs(x);if(fl<6.&&h1(id*1.3+sd)>.25){float wl=step(ax,w*.62)*step(fy,.70),rf=step(ax,(w+.42*pow(clamp((ax-w*.5)/w,0.,1.),2.))*(1.-.62*smoothstep(.66,1.,fy)))*step(.62,fy),a=max(wl,rf);vec3 b=vec3(.0060,.0046,.0040);float cx=abs(fract(x/(w*.62)*1.5+.5)-.5);b+=vec3(1.,.55,.18)*uFc*wl*smoothstep(.36,.28,cx)*smoothstep(.05,.12,fy)*smoothstep(.62,.55,fy)*1.05;{vec2 e=vec2(ax-w*.98,(fy-.60)*T);b+=vec3(1.,.46,.11)*uFc*2.6*smoothstep(.17,.10,length(e));a=max(a,smoothstep(.17,.10,length(e)));}float top=step(ax,.07)*step(5.,fl);c=mix(vec3(.011,.0080,.0062)*uFc*1.1,b,exp(-D*.012));al=max(a,top);c*=al;}}   // 塔
 const float W=5.2;for(int L=1;L>=0;L--){float off=float(L)*37.+sd*11.,sc=L==1?1.45:1.;vec2 q=vec2(p.x/sc+off,p.y/sc-(L==1?.4:0.));float id=floor(q.x/W),x=fract(q.x/W)*W-W*.5,r=h1(id+off*3.),r2=h1(id*1.7+off+9.),two=step(.55,r),hh=1.75+1.35*two+.35*r2,wd=W*.5-.42-.30*r2,ax=abs(x);
  float ed=smoothstep(wd*.55,wd+.55,ax),ev=hh+.42*ed*ed,rf=ev+.10+.92*(1.-smoothstep(.0,wd*1.02,ax))*(.75+.25*r2),in0=step(ax,wd)*step(q.y,hh),inr=step(ax,wd+.50)*step(ev-.06,q.y)*step(q.y,rf);
  vec3 b=vec3(.0065,.0048,.0040);
  if(in0>.5){float n=3.+2.*floor(r2*1.99),wx=(x/wd*.5+.5)*n,cx=fract(wx)-.5,wi=floor(wx),fl=floor(q.y/1.55),fy=fract(q.y/1.55),k=h2(vec2(wi+id*7.,fl+off)),on=step(.42,k),pn=smoothstep(.46,.41,abs(cx))*smoothstep(.10,.15,fy)*smoothstep(.80,.74,fy),br=.45+.55*smoothstep(.02,.07,abs(fract(cx*4.)-.5))*smoothstep(.02,.06,abs(fract(fy*4.)-.5));vec3 lc=mix(vec3(1.,.46,.12),vec3(1.,.64,.26),k);b+=lc*uFc*pn*br*on*(.16+.75*k*k)*(.94+.06*sin(uT*(1.+3.*k)+k*40.));b+=vec3(1.,.42,.10)*uFc*.035*smoothstep(0.,1.2,q.y);}
  // 屋檐下一排灯笼，大小不一样
  {float lx=fract(q.x/.92)-.5,li=floor(q.x/.92),k=h1(li+off),sw=.05*sin(uT*1.1+li*2.1),R=.13+.06*h1(li*3.1+off);vec2 e=vec2(lx*.92-sw,q.y-(hh-.34-.10*h1(li*1.7)));float d=length(e*vec2(1.,.84));b+=vec3(1.,.44,.10)*uFc*(3.0*smoothstep(R,R*.6,d)+.16*exp(-d*4.2))*step(ax,wd+.25)*step(.18,k);}
  float a=max(max(in0,inr),step(q.y,.26));float fg=exp(-D*(L==1?.020:.014));b=mix(vec3(.011,.0080,.0062)*uFc*1.1,b,fg);c=mix(c,b,a);al=max(al,a);}
 return al>0.?max(c,vec3(.0003)):vec3(0.);}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y),e=uCam;if(uFl>.5){d.y=-d.y;e.y=-e.y;}
 vec3 c=mix(vec3(.0085,.0070,.0062),vec3(.0032,.0034,.0046),smoothstep(0.,.55,d.y))+uFc*.020*exp(-max(d.y,0.)*6.5);
 if(d.y>.05&&uFl<.5){vec2 g=d.xy/(1.-d.z)*52.,i=floor(g),f=fract(g)-.5;float h=h2(i);c+=vec3(1.,.93,.82)*.30*step(.945,h)*smoothstep(.10,.0,length(f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.7))*(.6+.4*sin(uT*(1.+h*3.)+h*40.));}
 c+=vec3(1.,.62,.24)*uFw*.045*smoothstep(-.1,.7,d.y);
 // 远山
 {float az=d.x/max(abs(d.z),.02),m=.055+.16*pow(texture(uNz,vec2(az*.10+.2,.31)).x,1.6);c=mix(c,vec3(.0048,.0042,.0040)+uFc*.004,smoothstep(m+.004,m-.004,d.y/max(length(d.xz),.05)));}
 // 两岸
 if(abs(d.x)>1e-3){float sd=d.x>0.?1.:-1.,t=(sd*11.5-e.x)/d.x;if(t>0.){vec3 w=e+d*t;float D=t;if(D<230.&&w.y<10.&&w.y>-.6){vec3 b=bank(vec2((w.z+uS)*(sd>0.?1.:1.),max(w.y,0.)),sd,D);float a=step(.0001,b.r)*smoothstep(230.,120.,D);c=mix(c,b,a);}c+=vec3(1.,.50,.16)*uFc*.020*exp(-abs(w.y-1.2)*.55)*exp(-D*.010);}}
 o=vec4(max(c,0.)*uK,1.);}`;
const FBL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uR;void main(){vec3 c=min(textureLod(uS,u,0.).rgb,vec3(6.))*.7;float w=.7;for(int i=0;i<22;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.6)/22.)*uR;vec3 s=min(textureLod(uS,u+vec2(cos(a),sin(a))*r*uP,.8).rgb,vec3(6.));float k=.6+min(max(s.r,s.g),2.);c+=s*k;w+=k;}o=vec4(c/w,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK;void main(){vec2 s=u/uP,c=floor(s),f=s-c-.5,w0=.5*(.5-f)*(.5-f),w2=.5*(.5+f)*(.5+f),w1=(1.-w0-w2)*.5,a=w0+w1,b=w1+w2,p=(c+.5-w0/a)*uP,q=(c+.5+w2/b)*uP;
 o=vec4((textureLod(uS,p,0.).rgb*a.x*a.y+textureLod(uS,vec2(q.x,p.y),0.).rgb*b.x*a.y+textureLod(uS,vec2(p.x,q.y),0.).rgb*a.x*b.y+textureLod(uS,q,0.).rgb*b.x*b.y)*uK,0.);}`;
// —— 江水：往后流；船边、船尾有白沫，船头推开两道浪；东西打下去有涟漪 ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW;void main(){float t=aP.y*aP.y;vW=vec3((aP.x*2.-1.)*mix(14.,uWr.x,t),0.,mix(uWr.z,uWr.w,t));gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+`in vec3 vW;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[12],uBt[2];uniform vec2 uRs;uniform float uS,uGl;uniform vec3 uKeyC2;   // uRp 涟漪 x z 多久 多大；uBt 两条船 x z 多快 有没有
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz,w=p+vec2(0.,uS);float fd=1./(1.+D*D*.010),sp=max(uBt[0].z*uBt[0].w,uBt[1].z*uBt[1].w);
 vec2 a=texture(uNz,w*.050+vec2(uT*.008,uT*.006)).xy-.5,b=texture(uNz,w*.145-vec2(uT*.016,uT*.010)).xy-.5,c=texture(uNz,w*.43+vec2(-uT*.03,uT*.034)).xy-.5;vec2 g=a*.42+b*.32*fd+c*.13*fd*fd;
 float fo=0.,n1=texture(uNz,w*.21+vec2(0.,uT*.02)).w,n2=texture(uNz,w*.73-vec2(uT*.02,0.)).x,n3=texture(uNz,w*1.9).y;
 for(int i=0;i<2;i++){vec4 k=uBt[i];if(k.w<.01)continue;vec2 q=p-k.xy;float v=k.z*k.w,z=q.y,ax=abs(q.x),hf=.52*sqrt(max(1.-pow(abs(z+.3)/2.6,2.2),0.)),e=ax-hf;
  // 船边一条、船尾一道
  fo+=v*smoothstep(2.4,1.4,z)*smoothstep(-3.4,-2.2,z)*exp(-max(e,0.)*7.)*(.35+.65*smoothstep(1.6,-1.8,z));
  float bk=-2.7-z;if(bk>-.4){float wk=.40+.055*max(bk,0.);fo+=v*smoothstep(-.4,.5,bk)*exp(-max(bk,0.)*.095)*(smoothstep(wk,wk*.35,ax)*.75+.6*exp(-pow((ax-wk)*5.,2.)));}
  // 船头推开的两道浪
  float fw=1.95-z;if(fw>-.1){float ln=.16+fw*.36,d=(ax-ln)*(3.4-.18*min(fw,8.)),s=exp(-d*d)*exp(-max(fw,0.)*.16)*smoothstep(-.1,.5,fw)*v;g+=vec2(sign(q.x)*.9,.35)*s*(.5-.9*d)*.9;fo+=s*.55*smoothstep(.40,.65,n2);}}
 float cr=0.;for(int i=0;i<12;i++){vec4 r=uRp[i];if(r.w<=0.)continue;vec2 e=p-r.xy;float d=length(e)+1e-3,x=d-r.z*1.5,k=r.w*exp(-r.z*1.9)*exp(-x*x*22.)*(1.-exp(-d*7.));g+=e/d*cos(x*20.)*k;fo+=r.w*1.5*exp(-r.z*1.7)*smoothstep(.55*r.w+.30+r.z*.55,.05,d)*.9;}
 vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),F=.045+.955*pow(1.-nv,5.);F=mix(F,1.,.16);vec2 uv=gl_FragCoord.xy/uRs,k=vec2(.20,.62)*min(1.,2.6/D+.04),q=uv+vec2(N.x,-abs(N.z)*.30+N.z*.65)*k;
 vec3 s=vec3(0.);float W=0.;for(int i=0;i<9;i++){float f=float(i)/8.-.5,z=1.-abs(f)*1.2;s+=textureLod(uRf,clamp(q+vec2(N.x*.04*f,f*.080*min(1.,D*.16)),vec2(.003),vec2(.997)),1.6+.9*smoothstep(8.,40.,D)).rgb*z;W+=z;}s/=W;
 vec3 co=vec3(.0016,.0019,.0021)+s*F*mix(.72,1.,smoothstep(4.,18.,D));
 {vec2 q2=w*vec2(.55,1.5),h=(texture(uNz,q2*.55+vec2(uT*.035,-uT*.05)).xy-.5)*1.5+(texture(uNz,q2*1.45-vec2(uT*.05,uT*.07)).yz-.5)*1.15*mix(1.,.35,smoothstep(3.,14.,D));vec3 N2=normalize(vec3(-(g.x+h.x),1.,-(g.y+h.y)));float n2v=max(dot(N2,V),.03),F2=.035+.965*pow(1.-n2v,5.);vec3 R2=reflect(-V,N2);float el=R2.y,cl=.30+1.5*smoothstep(.50,.64,texture(uNz,vec2(R2.x/max(abs(R2.z),.25)*.42+.3,.17)).x);
  co+=uFc*vec3(1.,.88,.70)*F2*cl*smoothstep(.0,.05,el)*smoothstep(.36,.15,el)*2.1*uGl*smoothstep(30.,10.,D);}
 fo=clamp(fo,0.,1.6)*(.25+.95*smoothstep(.40,.66,n1*.45+n2*.35+n3*.20));float fa=smoothstep(.18,.85,fo+.30*(n2-.5)+.35*(n3-.5)*fo);vec3 fc=(uKeyC2*.16+uFc*.13+vec3(.03,.032,.036))*(.55+.75*n3)+dif(vW,vec3(0.,1.,0.))*.8;co=mix(co,fc,fa*.86);
 o=vec4(co*uDim,1.);}`;
// —— 绸带（桨叶上、终点的金绸）——
const VRB=HEAD+`in vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP,uSM;out vec3 vW,vN,vS;out vec4 vC;void main(){vW=aP;vN=aN;vC=aC;vec4 s=uSM*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
const FRB=HEAD+ENV+SHD+GLD+`in vec3 vW,vN,vS;in vec4 vC;out vec4 o;uniform vec3 uPl[12];uniform vec4 uMr;
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;float x=vC.x,t=vC.y;if(vC.w<.5&&t>.90){float f=fract(x*4.5+.5)-.5;if(abs(f)>.30-.9*(t-.90))discard;}
 vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),.04),th=texture(uNz,vec2(x*.9,t*3.1)).x;if(vC.w>.5){float fy=x*7.+2.2*sin(t*9.)+3.*(texture(uNz,vec2(t*1.3,x*.12)).x-.5),fz=t*26.+3.*texture(uNz,vec2(t*.7,.3)).y;N=normalize(N+vec3(0.,1.,0.)*cos(fy)*.85+vec3(1.,0.,0.)*cos(fz)*.42);if(dot(N,V)<0.)N=-N;nv=max(dot(N,V),.04);}vec3 al=uPl[int(vC.z+.5)];float nl=dot(N,uKey),sh=shadow(vS,.004,1.8),wr=max((nl+.5)/1.5,0.);vec3 H=normalize(V+uKey);
 vec3 c=al*(uKeyC*wr*mix(.30,1.,sh)*.40+mix(vec3(.050,.034,.024),vec3(.060,.060,.064),N.y*.5+.5)*uAmb*1.6+dif(vW,N)*1.2+uFc*.14);c+=(al*.8+.05)*uKeyC*pow(max(dot(N,H),0.),14.)*.12*mix(.4,1.,sh)+(al+.04)*env(reflect(-V,N),.45)*(.25+.75*pow(1.-nv,2.))*.8;c*=.80+.40*th;if(vC.w>.5)c=c*(.55+.45*smoothstep(-1.,1.,cos(x*7.+2.2*sin(t*9.)+3.*(texture(uNz,vec2(t*1.3,x*.12)).x-.5))))+al*env(reflect(-V,N),.22)*.9*smoothstep(1.,.86,abs(x));
 o=vec4(keep(c)*uDim,1.);}`;
// ===== 画面 3：船怎么走、桨怎么划、水花、牌楼、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,1.6,8],tgt:[0,1,0],fov:.8,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.4],ca:0,vig:.42,sat:1.05,wv:[0,0,0,0],wt:[0,0,0],vp:null,rg:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
// ——— 给 4-game.js、5-ui.js 用的 ———
// 船 BT[0] 金龙、BT[1] 玉龙：x 左右，z 比镜头前面那条快几米，v 多快 0–1，bob/pit/rol 上下、船头翘、左右歪，hd 龙头抬多高，jaw、eye，gold 变多金，flip 翻船 0–1，dm 鼓被打了，on
// 桨 P[i]（五个人，左右各一支）：on 有没有人、ph 划到哪里（0 吃水、.42 出水、1 举到最前面等着）、c 谁的颜色、bad 这一下多乱
const mkB=i=>({i,on:true,x:0,z:0,v:0,y:0,bob:0,pit:0,rol:0,hd:0,jaw:.15,eye:.4,gold:0,flip:0,dm:0,wet:0,kv:0,kx:0,P:Array.from({length:5},(_,j)=>({on:true,ph:1,c:j+1,bad:0,wb:0,sp:0,rb:null}))});
const BT=[mkB(0),mkB(1)],RV={s:0,v:0,t:0},GT={on:false,z:20,txt:'终点',rib:1,cut:-1},LF={fire:1,pulse:0,fw:0};
const PCOL=[[.035,.030,.028],[.030,.360,.205],[.700,.690,.620],[.045,.190,.470],[.860,.360,.045],[.330,.150,.440],[.085,.520,.520],[.830,.640,.110],[.800,.330,.450],[.400,.520,.110],[.210,.205,.200],[.62,.335,.060]],PLU=new Float32Array(PCOL.flat());
// 涟漪和白沫（跟着江水往后退）
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>12)RPL.shift()}
// 水花：x z 在哪里，v 多大，dx 往哪一边飞，cl 干净 1 还是乱 0
function splash(x,z,v,dx=0,cl=1,vz=0){ripple(x,z,.25+.55*v);const n=Math.round((cl>.5?16:22)*(.4+v));for(let i=0;i<n;i++){const a=R1(0,TAU),u=R1(.3,1)*v,s=cl>.5?.45:1;emit({k:i%3===0?3:0,x:x+R1(-.10,.10),y:.02,z:z+R1(-.16,.16),vx:Math.cos(a)*u*1.5*s+dx*R1(.5,2.4)*v,vy:R1(1.2,cl>.5?4.4:3.2)*(.4+.65*v),vz:Math.sin(a)*u*1.5*s+vz*R1(.2,1),g:8.6,dr:.35,s:R1(.010,.030)*(cl>.5?1:.85),c:[.74,.60,.42],a:.62,L:R1(.45,1.05),st:1.2,fi:.01,fo:.3,fl:-.03})}
 for(let i=0;i<3;i++)emit({k:2,x:x+R1(-.1,.1),y:.10,z:z+R1(-.1,.1),vx:dx*R1(.2,1.2),vy:R1(.3,1.1)*v,vz:R1(-.2,.6)+vz*.4,dr:2.6,s:R1(.07,.14)*(.5+v*.7),gr:R1(.4,.9),gd:2.4,c:[.52,.46,.38],a:.20,L:R1(.35,.75),r:R1(0,6),w:R1(-1,1),fi:.03,fo:.5,fl:-9})}
const lensWet=(v)=>{if(calm.matches)return;V.wt=[Math.max(V.wt[0],v),Math.random()*40,0]};

// —— 桨：角度照划到哪里算。sd −1 左边（镜头看是左）、1 右边 ——
const MK={eye:[{c:[-.24,1.62,2.72],r:.075},{c:[.24,1.62,2.72],r:.075}],throat:[0,1.36,2.45],hand:null,plq:{c:[0,4.05,.2],w:1.5,h:.5},skin:{c:[0,1.1,1.2],n:[0,.7,-.7]},nose:[0,1.45,3.15]},PV={jaw:[0,1.32,2.35]},LM={jaw:.5};
const handOf=(j,sd)=>{const h=MK.hand;if(h&&h.length>=10){const L=h.filter(p=>p[0]*sd>0).sort((a,b)=>b[2]-a[2]);if(L[j])return L[j]}return[sd*[.50,.55,.57,.56,.50][j],.66,.62-j*.62]};
const strokeA=ph=>{ // 回传 [前后角度, 抬多高, 往外斜]
 if(ph<.42){const u=ph/.42;return[mix(.62,-.66,EZ.io(u)),-.10*Math.sin(u*PI),.30]}if(ph<.56){const u=(ph-.42)/.14;return[mix(-.66,-.72,u),.30*EZ.out2(u),mix(.30,.62,u)]}const u=EZ.io(clamp((ph-.56)/.44));return[mix(-.72,.70,u),mix(.30,.40,Math.sin(u*PI*.5)),mix(.62,.40,u)]};
function padM(b,j,sd,X){const p=b.P[j],h=handOf(j,sd),[a,up,out]=strokeA(clamp(p.ph)),w=p.wb*Math.sin(V.t*31+j*2+sd);return M4.chain(X,M4.T(h[0]+sd*.05,h[1]+up,h[2]+.10*a),M4.Z(sd*(out*(b.inn===sd?.48:1)+.18*w)),M4.X(-a+.25*w),M4.Y(sd*.12))}
const boatM=b=>M4.chain(M4.T(b.x,b.y+b.bob,b.z),M4.Z(b.rol),M4.T(0,0,-1.2),M4.X(-b.pit),M4.T(0,0,1.2));
const headM=(b,X)=>M4.chain(X,M4.T(0,.7,1.8),M4.X(-b.hd*.34+.03*Math.sin(V.t*1.7+b.i)),M4.T(0,-.7,-1.8));

// —— 绸带：桨柄上的、牌楼下面那一条金的 ——
const RN=6,RSB=2,RM=(RN-1)*RSB+1,RVN=RM*2,RBN=24,RVB=new Float32Array(RBN*RVN*10);let nRb=0;
const cr=(a,b,c,d,t)=>[0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t));
function rbStep(o,A,dt,L,wz){if(!o.P||V3.len(V3.sub(A,o.P[0]))>2.5){o.P=[];o.W=[];for(let i=0;i<RN;i++){o.P.push([A[0],A[1]-L/(RN-1)*i,A[2]]);o.W.push([0,0,0])}o.A=A;o.sd=Math.random()*9}if(dt<=0)return;const n=Math.max(1,Math.min(6,Math.ceil(dt/.011))),h=dt/n,g=L/(RN-1),P=o.P,W=o.W,A0=o.A;
 for(let q=1;q<=n;q++){const f=q/n,O=P.map(p=>p.slice()),dm=Math.exp(-h*3.4);for(let i=1;i<RN;i++){const p=P[i],v=W[i],wx=.6*Math.sin(V.t*2.1+o.sd+i*.4);v[0]=(v[0]-wx)*dm+wx;v[1]=v[1]*dm-6*h;v[2]=(v[2]-wz)*dm+wz;for(let j=0;j<3;j++)p[j]+=v[j]*h}for(let j=0;j<3;j++)P[0][j]=mix(A0[j],A[j],f);
  for(let c=0;c<4;c++)for(let i=1;i<RN;i++){const a=P[i-1],b=P[i],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6,e=(l-g)/l,z=i===1?1:.5;if(i>1){a[0]+=dx*e*.5;a[1]+=dy*e*.5;a[2]+=dz*e*.5}b[0]-=dx*e*z;b[1]-=dy*e*z;b[2]-=dz*e*z}
  for(let i=1;i<RN;i++){if(P[i][1]<.02)P[i][1]=.02;for(let j=0;j<3;j++)W[i][j]=clamp((P[i][j]-O[i][j])/h,-25,25)}}o.A=A}
function rbPut(P,w0,col,end){if(nRb>=RBN)return;const C=[];for(let i=0;i<RN-1;i++)for(let q=0;q<RSB;q++)C.push(cr(P[Math.max(0,i-1)],P[i],P[i+1],P[Math.min(RN-1,i+2)],q/RSB));C.push(P[RN-1]);let U=end?[0,1,.05]:[1,0,.2];const o=nRb*RVN*10;for(let i=0;i<RM;i++){const a=C[Math.max(0,i-1)],b=C[Math.min(RM-1,i+1)],T=V3.nz(V3.sub(b,a)),t=i/(RM-1),d=V3.dot(U,T);U=V3.nz([U[0]-T[0]*d,U[1]-T[1]*d,U[2]-T[2]*d]);const N=V3.x(T,U),an=end?0:1.1*Math.sin(t*5+V.t*1.3)*t,ca=Math.cos(an),sa=Math.sin(an),X=[0,1,2].map(j=>U[j]*ca+N[j]*sa),Z=[0,1,2].map(j=>N[j]*ca-U[j]*sa);for(let s=0;s<2;s++){const q=o+(i*2+s)*10,e=s?1:-1;for(let j=0;j<3;j++){RVB[q+j]=C[i][j]+X[j]*w0*e;RVB[q+3+j]=Z[j]+X[j]*e*.25}RVB[q+6]=e;RVB[q+7]=t;RVB[q+8]=col;RVB[q+9]=end?1:0}}nRb++}
// 终点的金绸：平常绷直，被冲断以后两边飘开
const GR=[{},{}];
const RZ=.45,pushAt=x=>{let z=0;for(const b of BT){if(!b.on||b.flip>.1)continue;const p=b.z+(MK.nose?MK.nose[2]:3.15)-.22-(GT.z-RZ);if(p>0){const r=3.1-Math.abs(b.x),d=x>b.x?3.1-b.x:3.1+b.x;z=Math.max(z,p*Math.max(0,1-Math.abs(x-b.x)/Math.max(.3,d)))}}return Math.min(z,1.2)};
function gateRib(dt){if(!GT.on||GT.rib<=0)return;for(const[i,sd]of[[0,-1],[1,1]]){const o=GR[i],A=[sd*3.1,1.30,GT.z-RZ];if(GT.cut<0){o.P=Array.from({length:RN},(_,k)=>{const x=k/(RN-1),X=sd*3.1*(1-x),z=pushAt(X);return[X,1.30-.20*Math.sin(x*PI/2)*(1-clamp(z/.25)*.6)+.012*Math.sin(V.t*3+k*1.3),GT.z-RZ+z]});o.W=o.P.map(()=>[0,0,0]);o.A=A;o.sd=i*4}else rbStep(o,A,dt,3.1,5.5+2*Math.sin(V.t*4+i))}}

// —— 每一格 ——
function stepG(dt){RV.t+=dt;LF.pulse*=Math.exp(-dt*5);LF.fw*=Math.exp(-dt*1.6);if(V.wt[0]>0){V.wt[2]+=dt;V.wt[0]=Math.max(0,V.wt[0]-dt*.42)}
 for(const r of RPL){r.t+=dt;r.z-=RV.v*dt}for(const q of PT)if(q.z!==undefined&&q.k!==3)q.z-=RV.v*dt*(q.y<.4&&q.dw?1:.25);
 for(const b of BT){if(!b.on)continue;const t=V.t+b.i*2.3;b.bob=.030*Math.sin(t*1.9)+.016*Math.sin(t*3.7)-.02*b.v+b.kx*.10;b.kv+=(-90*b.kx-9*b.kv)*dt;b.kx+=b.kv*dt;b.dm*=Math.exp(-dt*9);for(const p of b.P)p.wb*=Math.exp(-dt*3.2);
  // 船头推开水：速度快就有水沫
  if(b.v>.12&&b.flip<.2){b.sa=(b.sa||0)+dt*26*b.v;while(b.sa>1){b.sa--;const s=Math.random()<.5?-1:1;emit({k:Math.random()<.3?2:0,x:b.x+s*R1(.10,.22),y:R1(.02,.18),z:b.z+R1(1.7,2.0),vx:s*R1(.6,1.7)*(.5+b.v),vy:R1(.4,1.8)*(.4+b.v),vz:R1(-1.5,.4),g:6,dr:.8,s:R1(.008,.022),c:[.70,.58,.42],a:.5,L:R1(.3,.7),gr:.05,fi:.02,fo:.3,fl:-.03})}}
  const X=boatM(b);b.M=X;for(let j=0;j<5;j++){const p=b.P[j];if(!p.on)continue;for(const sd of[-1,1]){const m=padM(b,j,sd,X),k=sd<0?'rl':'rr';p[k]=p[k]||{};rbStep(p[k],M4.pt(m,[0,.30,0]),dt,.46,-RV.v*.55)}}}
 gateRib(dt)}

const KEY0=V3.nz([-.50,.72,.66]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,40),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

// —— 开机 ——
let EYU=new Float32Array(8);const NIN=90,IA=new Float32Array(NIN*16);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./longzhou-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.psk=P(VQ,FSK);G.pbl=P(VQ,FBL);G.pbg=P(VQ,FBG);G.pwt=P(VWT,FWT);G.prb=P(VRB,FRB);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];EYU=new Float32Array([...MK.eye].sort((a,b)=>a.c[0]-b.c[0]).flatMap(e=>[...e.c,e.r]));for(const p of H.parts)PV[p.name]=p.pivot;Object.assign(LM,H.lim||{});fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.tx=relief(plaqCv('终点'),768,256,2,gl.CLAMP_TO_EDGE,G.prl);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);
 {const v=gl.createVertexArray();gl.bindVertexArray(v);G.rvb=buf(RVB.byteLength,gl.DYNAMIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}const I=[];for(let r=0;r<RBN;r++)for(let i=0;i<RM-1;i++){const a=r*RVN+i*2;I.push(a,a+1,a+2,a+2,a+1,a+3)}buf(new Uint16Array(I),0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);G.rv=v;G.rin=(RM-1)*6}
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2.4)),h=Math.max(2,Math.round(H/2.4));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.bk2,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,1);G.bk2=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0};
const G0=[0,0,0,0],putM=(M,g=G0)=>{gl.vertexAttrib4f(3,M[0],M[4],M[8],M[12]);gl.vertexAttrib4f(4,M[1],M[5],M[9],M[13]);gl.vertexAttrib4f(5,M[2],M[6],M[10],M[14]);gl.vertexAttrib4f(6,g[0],g[1],g[2],g[3])};
const LANE=5.2;   // 水灯隔几米一盏
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*21):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.75*ky,2.28*ky,1.68*ky],pr=M4.persp(V.fov,W/Hh,.12,160);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,I0=M4.I(),X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]];skyT(W,Hh);
 const bs=BT.filter(b=>b.on),x0=Math.min(...bs.map(b=>b.x),0)-1.7,x1=Math.max(...bs.map(b=>b.x),0)+1.7,z0=Math.min(...bs.map(b=>b.z),0)-3.2,z1=Math.max(...bs.map(b=>b.z),0)+3.4,SM=fitSM(boxQ(x0,x1,-.2,2.4,Math.max(z0,-9),z1),[(x0+x1)/2,.8,(z0+z1)/2],.05);
 const fi=LF.fire*(1+.22*LF.pulse)*clamp(V.bk,0,2),FC=[1*fi*.62,.60*fi*.62,.26*fi*.62],rg=[Math.cos(V.rg),Math.sin(V.rg)];ST.dc=ST.tri=0;
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{const z=l.i;LP.set([l.p[0],l.p[1],l.p[2],z>.005?l.r:0],j*4);const k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});
 // 排好：每条船的零件、桨、鼓槌、水灯
 let ni=0;const IS={},put=(n,m,g)=>{if(ni>=NIN)return;const o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=g[0];IA[o+13]=g[1];IA[o+14]=g[2];IA[o+15]=g[3]},grp=(n,f)=>{const a=ni;f();IS[n]=[a,ni-a]};const gOf=b=>[b.i,b.eye,b.gold,.5+.5*b.v];for(const b of bs){b.M=boatM(b);b.H=headM(b,b.M)}
 grp('hul',()=>bs.forEach(b=>put(0,b.M,gOf(b))));grp('tal',()=>bs.forEach(b=>put(0,M4.chain(b.M,M4.T(0,.6,-2.5),M4.Y(.05*S(t*2.1+b.i)),M4.X(.04*S(t*1.6)),M4.T(0,-.6,2.5)),gOf(b))));grp('hed',()=>bs.forEach(b=>put(0,b.H,gOf(b))));grp('jaw',()=>{const p=PV.jaw;bs.forEach(b=>put(0,M4.chain(b.H,M4.T(p[0],p[1],p[2]),M4.X(clamp(b.jaw,0,1.05)*(LM.jaw||.5)),M4.T(-p[0],-p[1],-p[2])),gOf(b)))});grp('drm',()=>bs.forEach(b=>put(0,b.M,[b.i,b.dm,b.gold,0])));
 grp('stk',()=>bs.forEach(b=>{const c=MK.skin.c;for(const s of[-1,1]){const h=(b.st||0)%2===(s>0?1:0)?b.dm:0,q=1-h;put(0,M4.chain(b.M,M4.T(c[0]+s*.34,c[1]+.42,c[2]-.38),M4.Y(-s*.42),M4.X(.95-1.25*q+.0)),[b.i,0,0,0])}}));
 grp('pad',()=>bs.forEach(b=>{if(b.flip>.9)return;b.P.forEach((p,j)=>{if(p.on)for(const sd of[-1,1])put(0,padM(b,j,sd,b.M),[b.i,0,0,.8])})}));
 grp('lan',()=>{const o=((RV.s%LANE)+LANE)%LANE;for(let k=0;k<9;k++)for(const s of[-1,1]){const z=9-o-k*LANE;if(ni<NIN-2)put(0,M4.chain(M4.T(s*(V.ln||3.1)+.10*S(k*7.3+Math.floor(RV.s/LANE)*1.7),.02+.025*S(t*2+z),z),M4.Y(z+s),M4.S(.95)),[0,LF.pulse,0,0])}});
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}
 nRb=0;for(const b of bs)if(b.flip<.5)for(const p of b.P)if(p.on)for(const k of['rl','rr'])if(p[k]&&p[k].P)rbPut(p[k].P,.030,p.c,0);if(GT.on&&GT.rib>0)for(const o of GR)if(o.P)rbPut(o.P,.085,11,1);if(nRb){gl.bindBuffer(gl.ARRAY_BUFFER,G.rvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,RVB,0,nRb*RVN*10)}
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uKeyC2&&gl.uniform3fv(u.uKeyC2,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,rg[0],rg[1]);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,0,0,0);u.uPl&&gl.uniform3fv(u.uPl,PLU);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx||G.nz);
  if(u.uEy){gl.uniform4fv(u.uEy,EYU);gl.uniform3fv(u.uTh,MK.throat);gl.uniform4f(u.uPq,MK.plq.c[1],MK.plq.w,MK.plq.h,MK.plq.c[2]);gl.uniform4f(u.uFg,9,.028,0,0)}return u};
 const inst=(m,n)=>{const[a,c]=IS[n]||[0,0],r=m.rg[n];if(!c||!r)return;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c};
 const fore=(m,sh)=>{gl.bindVertexArray(m.vi);for(const n of['hed','jaw','hul','drm','stk','pad','tal'])inst(m,n);if(!sh){gl.bindVertexArray(G.ml.vi);inst(G.ml,'lan');if(GT.on){gl.bindVertexArray(m.v);putM(M4.T(0,0,GT.z),[0,.6,0,0]);const r=m.rg.gat;if(r){gl.drawElements(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4);ST.dc++;ST.tri+=r[1]/3}}}},silk=()=>{if(!nRb)return;gl.bindVertexArray(G.rv);gl.drawElements(gl.TRIANGLES,nRb*G.rin,gl.UNSIGNED_SHORT,0);ST.dc++};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=(fl)=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uCam,V.eye);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform3f(u.uFc,1.0*fi,.92*fi,.78*fi);gl.uniform4fv(u.uPj,PJ);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uS,RV.s);gl.uniform1f(u.uFw,LF.fw);gl.uniform1f(u.uK,1);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);fore(G.ml,1);gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D);gl.bindFramebuffer(gl.FRAMEBUFFER,G.bk2.f);gl.useProgram(G.pbl.p);bindT(G.pbl,'uS',0,B.t);gl.uniform2f(G.pbl.u.uP,1/B.w,1/B.h);gl.uniform1f(G.pbl.u.uR,2.2*(V.br||1));quad();ST.dc++;gl.enable(gl.DEPTH_TEST)}
 {const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);fore(G.ml);com(G.prb,vq,em);silk();flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);fore(M);gl.disable(gl.CULL_FACE);com(G.prb,vp);silk();
 {const u=com(G.pwt,vp);gl.uniform4f(u.uWr,90,0,V.eye[2]+3,-150);const R8=new Float32Array(48);RPL.forEach((r,i)=>R8.set([r.x,r.z,r.t,r.a],i*4));gl.uniform4fv(u.uRp,R8);gl.uniform4fv(u.uBt,new Float32Array(BT.flatMap(b=>[b.x,b.z,b.v,b.on?1-clamp(b.flip*1.5):0])));gl.uniform1f(u.uS,RV.s);gl.uniform1f(u.uGl,V.gl??1);gl.uniform2f(u.uRs,W,Hh);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk2.t);gl.uniform2f(u.uP,1/G.bk.w,1/G.bk.h);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 flat(vp,V.eye);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uWt,V.wt[0],V.wt[1],V.wt[2],0);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头 ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(V.eye[1]<.32)V.eye[1]=.32;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：龙舟。夜里的大江、大鼓越打越快、十几支桨一起吃水、岸上几百个人在喊、龙抬头长吟、冲线那一下整片江水掀起来加一声大锣。全部当场算出来，没有录音 =====
class LSnd{
  /* 最响的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={ui:.01,card:.01,swish:.18,tick:.01,draw:.012,team:.01,pad:.002,row:.03,clk:.012,qi:.012,lift:.3,ready:.29,slo:.02,cross:.05,win:.1,flip:.86,bad:.036,rec:.01};
  /* 每样东西放多大 */
  static G={wi:.018,wv:.042,rm:.05,rh:.09,ru:.28,rs:.16,dg:.88,tg:.45,rk:1.45,pd:.46,ry:.74,rl:.5,ck:.9,qi:.39,lf:.215,rd:.25,sl:.4,cr:.95,yh:.3,tm:.85,fl:.62,bd:.36,tk:.55,cd:.7,sw:.21,tt:1.1,dw:.85,lg:.6,sn:.4,yl:.35,fw:.3};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={dg:[8,.8],tg:[6,.34],rk:[5,.16],pd:[15,.18],ry:[4,.5],rl:[4,.5],ck:[4,.32],qi:[4,.8],tm:[4,.5],tk:[4,.14],cd:[2,.45],tt:[4,.16],fw:[3,1.4]};
  static SR={wi:24000,wv:32000,rm:24000,rh:24000,yh:24000,ru:32000,rs:32000,lf:32000,sl:32000,bd:32000,lg:32000,sn:32000,yl:32000,fw:24000};
  static SE={dg:23757,tg:47514,pd:15838,rk:10875,ck:95028};  // 每样东西用固定的一串随机数：这几份量过最好（没有哪个音太突出、大小一样）
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.sn=null;this.sv=null;this.bt=null;this.pn=[];this.tl=-9;this.qf=-9;
    this.q=['tk','sw','pd','dg','tg','rk','tm','dw','rd','ry','rl','ru','wi','wv','rm','rs','ir','ck','qi','rh','sl','cr','lf','yh','cd','tt','fl','bd','lg','sn','fw','yl'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||LSnd.MK[j.k](LSnd.kit(LSnd.SE[j.k]||7,LSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={dg:[.4,.002,260,120,.9,3],tg:[.16,.001,420,220,1.2,2.4],rk:[.04,.0006,1300,1000,2,2],pd:[.07,.0006,620,420,1.6,2.4],tk:[.03,.0006,1500,1200,2,1.6],tt:[.04,.0004,1300,900,2,1.8],dw:[.3,.001,1200,900,1.4,1.6],sw:[.26,.08,2600,1600,.8,.9],cd:[.08,.001,700,420,1.2,2],tm:[.12,.001,620,380,1.6,2.4],rd:[.36,.33,600,1700,.8,1.6],ry:[.24,.012,1800,1100,.6,1.6],rl:[.24,.03,2200,1500,.6,1],ck:[.06,.0008,1100,800,1.6,2.2],qi:[.4,.001,5200,4600,.8,1.2],
    lf:[1.2,.3,420,760,.8,1.8],sl:[.4,.03,420,110,1,2],cr:[1.6,.047,900,420,.4,3.2],fl:[1.6,.85,500,900,.6,1.8],bd:[.8,.01,320,200,1.4,2.4],lg:[1.2,.004,900,640,.6,2]};
  _fb(k,o){const p=LSnd.FB[k];if(!p)return LSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:LSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||LSnd.MK[k](LSnd.kit(LSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 桨、水、手上的动作：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 大鼓、手拍的小鼓、冲线走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：风、江水、岸上的人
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
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.cl=this.still=false;this.qf=-9;this.sn=this.sv=null;this.tl=-9;this.nb=null;this.lz=null;if(this.bt)Object.assign(this.bt,{T:null,o:null,v:[]});const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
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
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=LSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s;const end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=o.g==null?.5:o.g;
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：夜里的江水、风、岸上远远的人声。amb(v) 只是滑到新的大小，从来不重开：0 很安静，.5 岸上的人聚过来，1 是最后二十几米，两岸几百个人一起喊 */
  amb(v=0){this.ak=this._k(v);this.want=true;if(this._big()&&!this.sv)this._am(.5)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=LSnd.G,k=this.ak,K=['wi','wv','rm','rh'],P=Math.pow;
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,g=[G.wi,G.wv*(1-.6*k),G.rm*(.12+.88*P(k,.8)),G.rh*P(Math.max(0,k-.35)/.65,1.5)];if(this.still){this.still=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain,r=s.playbackRate;p.cancelScheduledValues(t);p.setTargetAtTime(g[i],t+w,d);r.cancelScheduledValues(t);r.setTargetAtTime(i>1?.96+.1*k:1,t+w*.5,.08)})}
  /* 底先静下来：循环照跑，只是没有声音 */
  _ax(){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setValueAtTime(0,t+.05)}this.still=true}
  /* 船破水「哗——」：底下是水在船头分开，上面是飞起来的水花。每一格都叫，w 只是滑到新的样子；0 就停，.3 秒没有人叫也自己收掉 */
  rush(w=0){w=this._k(w);if(w<.01){this._sx(.3);return}this._ck();if(this.qt||this.sv||!this.live(1))return;const c=this.c,t=this.t,G=LSnd.G,P=Math.pow;if(t<this.tl)return;if(this.cl)this._gate(.12);clearTimeout(this.tz);if(!this.o.ctx)this.tz=setTimeout(()=>this._sx(.2),300);
    if(!this.sn){if(!this._has('ru')||!this._has('rs')){this.warm();return}const f=c.createGain(),M=n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(f);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]},[a,p]=M('ru'),[b,q]=M('rs');f.connect(this.b.h);const V=this._go([a,b],[a,b,p,q,f],t+999,'ru');V.f=f;V.S='n';this.sn={V,a,b,p,q,at:-9}}
    const N=this.sn;if(t-N.at<.03)return;const s=N.at<0?.15:.08;N.at=t;N.a.playbackRate.setTargetAtTime(.85+.35*w,t,s);N.b.playbackRate.setTargetAtTime(.82+.4*w,t,s);N.p.gain.setTargetAtTime(G.ru*(.1+.9*P(w,1.2)),t,s);N.q.gain.setTargetAtTime(G.rs*P(w,1.9),t,s)}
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
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,S='w',a=1){const id=this.wn,t=this.t,B=LSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  /* ===== 鼓。list=[[第几秒, d 大鼓 r 鼓边 t 小鼓, 多重 0–1]…]，第一下大鼓是 0 秒，预备是负的；现在离第一下还有 lead 秒。
     照声音的钟排，一次只排往后 1.2 秒，准到取样。没有声音的时候只记着，打开了从该到的地方接上 ===== */
  beatStart(list,lead=2.3){this.beatStop();if(!Array.isArray(list)||!list.length)return;const L=list.filter(e=>e&&isFinite(e[0])&&/^[drt]$/.test(e[1])).map(e=>[+e[0],e[1],this._k(e[2]==null?1:e[2])]).sort((a,b)=>a[0]-b[0]);if(!L.length)return;lead=+lead||0;
    /* 每一下大鼓离下一下几秒；过门是第几个、里面第几下 */let nx=1e9,fi=0,last=-9;for(let i=L.length-1;i>=0;i--){L[i][3]=nx-L[i][0];if(L[i][1]==='d')nx=L[i][0]}let m=0;for(const e of L)if(e[1]==='t'){if(e[0]-last>1){fi++;m=0}e[4]=fi;e[5]=m++;last=e[0]}
    this.bt={L,P:performance.now()/1e3+lead,T:null,i:0,v:[],o:null,la:null,ln:0,fk:Math.random()*3|0};if(this.o.ctx)this.bt.T=this.c.currentTime+lead;this._big();this._rd('tg','dg','rk');this._bl()}
  _bl(){const g=this.bt;clearTimeout(this.tb);if(!g)return;const c=this.c,of=this.o.ctx;if(!of){this.tb=setTimeout(()=>this._bl(),g.T==null?50:160);if(!c||!this.live()||c.state!=='running'){if(g.T!=null){this._bx();g.T=g.o=null}return}
      /* 现在该听到第几秒，声音的钟就对到哪里；喇叭被停过、换过就重新对 */const n=performance.now()/1e3-g.P,x=this._he()-n;if(g.T==null||Math.abs(x-g.T)>(n<-1.9?.05:.3)){this._bx();g.T=x;g.o=null}
    }
    const s=this.t-g.T,e=of?1e9:c.currentTime+1.2-g.T;while(g.i<g.L.length&&g.L[g.i][0]<s)g.i++;while(g.i<g.L.length&&g.L[g.i][0]<e)this._bh(g,g.L[g.i++]);const n=c.currentTime;g.v=g.v.filter(v=>v.end>n)}
  /* 一下。大鼓八份，每四下第一下用最重的三份，别的轮着来；下一下大鼓来之前把皮按住，再快也一下一下分得开 */
  _bh(g,[u,k,a,nx,fi,m]){const G=LSnd.G,R=this._r,e=this.b.e,t=g.T+u-.0018;let v;if(k==='d'){const ac=a>.95;v=this.play('dg',{t,i:ac?this._nx('da',3):3+this._nx('db',5),g:G.dg*a*R(.97,1.02),r:R(.99,1.01),to:e});if(v.f&&nx<.7){const p=v.f.gain;p.setValueAtTime(1,t+nx-.05);p.setTargetAtTime(0,t+nx-.05,.02)}}
    else if(k==='r')v=this.play('rk',{t,g:G.rk*a*R(.9,1.05),p:R(-.35,.35),to:e});
    else{/* 预备：四下，后两下紧一点、高一点；过门：小鼓往上爬、鼓边「嗒嗒嗒」、小鼓往下滚，三种轮着来 */const y=u<0?3:(g.fk+fi)%3,rim=y===1;v=this.play(rim?'rk':'tg',{t,g:(rim?G.rk*1.25:G.tg)*a,r:[[.9,1,1.12],[.94,1,1.08],[1.2,1.05,.92],[1,1,1.06,1.12]][y][Math.min(m,y>2?3:2)],p:u<0?0:[-.3,0,.3][m%3],to:e})}
    if(v.x)return;v.t0=t;g.v.push(v)}
  /* 排了的鼓全部收掉：响着的 .02 秒收完，还没响的直接拆 */
  _bx(){const g=this.bt;if(!g||!this.c)return;const n=this.c.currentTime;for(const v of g.v){if(v.t0>n+.001)v.end=0;v.stop(v.t0>n?.001:.02)}g.v=[]}
  beatStop(){clearTimeout(this.tb);this._bx();this.bt=null}
  /* 现在耳朵听到第几秒（第一下大鼓是 0，预备是负的），喇叭慢的时间已经扣掉。没有鼓、没有声音就回 undefined。
     电脑的钟走得最平，声音的钟一格一格跳，所以用电脑的钟走、差多少慢慢补；不会倒退 */
  at(){const g=this.bt,c=this.c;if(!g||g.T==null||!this.live())return;if(this.o.ctx)return c.currentTime-g.T;if(c.state!=='running')return;const n=performance.now()/1e3,s=this._he()-g.T-n;if(g.o==null||Math.abs(s-g.o)>.08)g.o=s;else g.o+=(s-g.o)*.06;let v=n+g.o;if(g.la!=null&&v<g.la)v=g.la+Math.min(.004,Math.max(0,n-g.ln)*.2);g.la=v;g.ln=n;g.P=n-v;return v}
  /* 自己那一块鼓：手指碰到马上响。五块五个高低，每块三个版本；几个人几乎同时拍，后面的小一点，加起来不会盖过大鼓、不会破 */
  pad(i=0){if(!this._big())return;i=this._i(i,0,4);const t=this.o.ctx?this.t:this.c.currentTime+.001;if(this._gap('p'+i,.03))return;this.pn=this.pn.filter(x=>t-x<.06);const n=this.pn.push(t),R=this._r;this._p('pd',LSnd.G.pd*[1,.7,.56,.48,.42][Math.min(4,n-1)]*R(.93,1.04),'p',{t,i:i*3+this._nx('q'+i,3),r:R(.99,1.01),p:(i-2)*.22,to:this.b.e,w:.04})}
  /* 桨吃水：k 1 十几支一起「唰！」，0 零零碎碎、劈劈啪啪；慢动作里叫（影子船先到）就是水底下听到的一大片水花，又慢又闷 */
  row(k=.5){if(!this._big()||this._gap('ro',.08))return;k=this._k(k);const t=this.t,G=LSnd.G,R=this._r;if(this.sv){this._p('ry',G.ry*.45*k,'o',{t,r:.36,w:.1});return}if(k>.12)this._p('ry',G.ry*Math.pow(k,.85)*R(.94,1.05),'o',{t,r:R(.95,1.05)*(1.06-.08*k),p:R(-.1,.1),w:.08});if(k<.92)this._p('rl',G.rl*Math.pow(1-k,.6)*R(.9,1.05),'o',{t,r:R(.92,1.1),p:R(-.2,.2),w:.08})}
  /* 桨打架：木头「喀啦」 */
  clk(){if(this._no('ck',.08))return;this._p('ck',LSnd.G.ck*this._r(.9,1.05),'o',{r:this._r(.93,1.07),p:this._r(-.5,.5),w:.08})}
  /* 「齐！」：小铜钹，连得越多越亮、越高 */
  qi(n=1){if(this._no('qi',.1))return;n=this._i(n,1,99);const m=n<9?(n-1)/7:.55+.45*((n-1)%8)/7;this._p('qi',LSnd.G.qi*(.6+.4*m),'t',{i:Math.min(3,m*3.99|0),r:.94+.16*m,p:.15,w:.14})}
  /* 龙抬头：长吟一声，水花跟着冲起来 */
  lift(){if(!this._big()||this._gap('lf',.4))return;this._p('lf',LSnd.G.lf,'l',{r:[1,.93,1.06][this._nx('lr',3)]*this._r(.99,1.01),w:.25})}
  /* 全部按好了：「呼——」一口气吸住 */
  ready(){if(this._no('rd',.3))return;this._p('rd',LSnd.G.rd,'t',{w:.05})}
  /* 冲线前的慢动作：鼓、水、人声全部往下沉「呜——」，只剩水底下闷闷的水声和一下一下的心跳；等 cross 来切断。四秒没有人来就自己放开 */
  slo(){if(!this._big()||this._gap('sl',.2))return;this._us(.03);const t=this.t;for(const v of[...this.V]){if(v.x||v.t0>t)continue;const N=v.S==='n'?this.sn:0;for(const s of N?[N.a,N.b]:v.s?[v.s]:[]){const p=s.playbackRate,r=p.value;p.cancelScheduledValues(t);p.setTargetAtTime(r*.3,t,.12)}v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,.08)}
    for(const[s,q]of this.as||[]){s.playbackRate.cancelScheduledValues(t);s.playbackRate.setTargetAtTime(.35,t,.13);q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,.09)}this.rg.gain.cancelScheduledValues(t);this.rg.gain.setTargetAtTime(.05,t,.1);
    this.sv=this._p('sl',LSnd.G.sl,'s',{t,w:0});if(!this.o.ctx)this.ts=setTimeout(()=>this._us(.2,.1,.5),4200)}
  /* 慢动作结束：那一层 d 秒内切断；底隔 w 秒才回来 */
  _us(d=.02,w=.25,q=.5){const v=this.sv;if(!v)return;this.sv=null;clearTimeout(this.ts);v.stop(d);this._sx(d);const t=this.t;this.rg.gain.cancelScheduledValues(t);this.rg.gain.setValueAtTime(1,t+d);this._am(q,w)}
  /* 过终点：全场最重。整片江水掀起来打在镜头上，一声大锣；v 越激烈，岸上的人喊得越大声 */
  cross(v=1){if(!this._big()||this._gap('cr',.3))return;v=this._k(v);this.wn++;this.beatStop();this._us(.016,.5,.5);this._qs(.6);this._sx(.016);for(const s of'tolpwb')this._off(s,.016);const t=this.t;this.tl=t+1.3;this.qf=t+.5;this._p('cr',LSnd.G.cr,'b',{t,to:this.b.e,w:0});this._p('yh',LSnd.G.yh*(.45+.55*v),'b',{t:t+.16,w:.12,to:this.b.d})}
  /* 名字飞进队里：「笃」。0 金龙队低一点，木头加铜；1 玉龙队高一点，木头加玉 */
  team(i=0){if(this._no('tm',.06))return;i=this._i(i,0,1);this._p('tm',LSnd.G.tm*(i?1:1.2)*this._r(.93,1.05),'t',{i:i*2+this._nx('tm'+i,2),r:this._r(.98,1.02),p:i?.25:-.25,w:.12})}
  /* 按钮、牌子、换场、抽签、抽到 */
  ui(){if(this._no('ui',.03))return;this._p('tk',LSnd.G.tk,'t',{r:this._r(.96,1.04),w:0})}
  card(){if(this._no('cd',.05))return;this._p('cd',LSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  swish(){if(this._no('si',.05))return;this.wn++;this._us(.1,.1);this._sx(.25);for(const s of'tolpbw')this._off(s,.35);this._p('sw',LSnd.G.sw,'t',{r:this._r(.96,1.05),w:.06})}
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tt',LSnd.G.tt*(.6+.4*k)*this._r(.9,1.08),'t',{r:this._r(.97,1.03)*(1+.1*k),p:this._r(-.35,.35),w:.06})}
  draw(){if(this._no('dr',.1))return;this._off('t',.05);this._p('dw',LSnd.G.dw,'t',{w:.14})}
  /* 赢：大鼓大锣一声，龙头仰天长吟，岸上轰地喊起来；接着唢呐亮亮地吹一句往上走，鼓越擂越密，最后再一声大锣。烟花在远处的天上「嘭……噼里啪啦」（跟画面一样，每 .42 秒一朵） */
  win(){if(!this._big()||this._gap('wi',1))return;this._us();this._qs();this._sx(.2);for(const s of'tolpb')this._off(s,.2);this.wn++;const e=this.b.e,H=LSnd.HIT.win-.004,b=.4583,L=[[H,'lg',1,{to:e}],[H,'qi',1.3,{i:3}],[H+.06,'yh',1,{to:this.b.d}],[H+.14,'lf',2.2,{r:.92,w:.25}],[H+b*1.98,'sn',1,{w:.2}],[H,'ry',.9,{r:.8}],[H+1.33,'ry',1.4,{r:.7,w:.12}]];
    [[0,1.15,0],[1.5,.5,5],[2,1.05,1],[3,.7,3],[3.5,.55,6],[4,1.05,2],[5,.7,4],[5.5,.95,0],[6,.6,5],[6.25,.5,3],[6.5,.6,6],[6.75,.6,4],[7,.7,7],[7.25,.75,5],[7.5,.85,3],[7.75,.95,6],[8,1.25,0]].forEach(([u,g,i])=>L.push([H+u*b,'dg',g,{i,to:e,r:i<3?.95:1}]));L.push([H+4*b,'qi',1,{i:2}],[H+5.5*b,'qi',1.2,{i:3}],[H+8*b,'lg',.85,{to:e,r:1.06}],[H+8*b,'qi',1.3,{i:3}]);for(let i=1;i<9;i++)L.push([H+.1+i*.42,'fw',this._r(.7,1.1),{r:this._r(.9,1.12),p:this._r(-.7,.7),w:.2}]);this._pu(L,'w',.55)}
  /* 翻船：木头吱嘎晃两下，「哗啦」整条翻过去，咕噜咕噜冒泡 */
  flip(){if(!this._big()||this._gap('fl',.5))return;this._p('fl',LSnd.G.fl,'b',{w:.12})}
  /* 「翻船了！」：一面锣一边响一边沉进水里，音往下滑，有一点好笑 */
  bad(){if(!this._big()||this._gap('bd',.3))return;this._p('bd',LSnd.G.bd,'b',{w:.1})}
  /* 一个人划破纪录：一排小云锣往上一串 */
  rec(){if(!this._big()||this._gap('rc',1))return;this.wn++;const L=[];[1,1.122,1.26,1.5,1.682,2,2.52].forEach((r,i)=>L.push([[0,.085,.17,.255,.34,.47,.6][i],'yl',.7+.06*i,{r,p:.25-.08*i,w:.2}]));L.push([.47,'dg',.8,{i:1}],[.47,'qi',1,{i:3}]);for(let i=0;i<5;i++)L.push([.32+i*.3,'fw',1.2,{r:this._r(.9,1.12),p:this._r(-.7,.7),w:.2}]);this._pu(L,'w',.5)}
  /* 所有还在响的长音收掉：鼓、船的水声、慢动作（底不管） */
  rest(){this._ck();this.beatStop();this._us(.06,.05);this._sx(.08);for(const s of'sl')this._off(s,.06)}
  /* 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） */
  stop(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of LSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.beatStop();this.sv=null;clearTimeout(this.ts);this._sx(.045);clearTimeout(this.tw)}
  /* 全静：鼓、水、底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，冲线会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of LSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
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
    ev=function*(K,ch,fd,q,f){const[N,L]=LSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
  /* 收尾：加大江两岸的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*LSnd.fin(k,d,fd,q,th)}
  /* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
  static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=LSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=LSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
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
  /* 龙舟鼓：水牛皮绷在整段樟木挖的桶上，粗木槌抡下去。先是木槌「嗒」，皮和桶里的空气跟着「咚」；f 皮最低那个音，x 敲在哪里（0 正中 1 鼓边），h 多用力，T 几秒散完。
     手机放不出低音，所以 300 到 900 赫那一声「咚」要够厚：桶身、桶里的空气自己的共振写在后面 */
  static*gu(k,d,t,f,x,h,T,p=0){const U=k.U,r=Math.pow(f/68,.4);yield*k.skin(d,t,f,x,h*(f<68?.8:f<99?.64:.22),T,560+280*h,{b:1.8,p});k.nw(d,t,.00025,.8*h,{p});k.nw(d,t+.0009,.0011,1.4*h,{p});k.nw(d,t+.0031,.0017,1*h,{p});k.burst(d,t,.005,3400,2000,.7,.9*h,{a:.0001,p});k.burst(d,t,.018,1600,900,.7,1.3*h,{a:.0002,p});k.burst(d,t,.06,720,420,.7,2*h,{a:.0005,p});yield;
    for(const[F,a,D]of[[171,.85,.26],[232,1,.24],[309,1.6,.23],[402,2.05,.21],[497,2.1,.18],[612,1.9,.15],[748,1.55,.12],[905,1.15,.09],[1130,.62,.06],[1480,.34,.04]])k.mode(d,t,F*r*U(.965,1.035),a*h*.72,D*Math.min(1.35,T/.62),{gl:.12,gt:.014,a:.0006,p:p+U(-.08,.08),c:U(0,1)<.3});yield}
  /* 一个人扯开嗓子喊一声：声带一下下开合，每一下大小都不一样；嘴巴四个共振，从 A 变到 B。b 几赫、f(x) 音高怎么走、s 高矮、h 多沙哑 */
  static VW={a:[800,1250,2600,3500],o:[520,900,2450,3300],e:[600,1700,2550,3400],w:[400,800,2300,3200]};
  static*han(k,T,b,A,B,s,h,f){const SR=k.SR,{sin,min,max,pow}=Math,n=T*SR|0,o=new Float32Array(n),F=[0,1,2,3].map(()=>k.flt()),w=k.roam(6);let ph=0,sb=1,z0=0,st=0,e=0,jt=0;for(let i=0;i<n;i++){const x=i/n;if((i&31)===0){const m=min(1,max(0,(x-.15)/.5));for(let q=0;q<4;q++)F[q].set((A[q]+(B[q]-A[q])*m)*s,[3.2,5,6.5,7][q]);st=b*f(x)*(1+.02*w())/SR;e=min(1,x*T/.05)*pow(min(1,(1-x)*2.2),1.3);if((i&1023)===992)yield}
      jt+=(k.rn()-jt)*.01;ph+=st*(1+jt*.8);if(ph>=1){ph-=1;sb=1-h*k.U(0,1)}const z=ph<.54?sin(ph/.54*3.1416)*ph*sb:0,y=(z-z0)*6.5*SR/48e3+k.rn()*.07;z0=z;o[i]=(F[0].bp(y)+F[1].bp(y)*1.1+F[2].bp(y)*.8+F[3].bp(y)*.45)*e}return o}
  /* 先请十四个人各喊一声，嗓子、高矮、喊的嘴形都不一样，岸上几百个人都拿他们再叠出来 */
  static*mob(k){if(LSnd.VO)return LSnd.VO;const V=LSnd.VW,o=[],K=LSnd.kit(77,24000);for(const[i,w]of['aa','ao','oa','ae','ao','aa','oo','ea','aw','oa','ao','aa','eo','oa'].entries()){const g=i%4===3,T=K.U(1.1,2.1),h=K.U(1.2,1.55),y=yield*LSnd.han(K,T,(g?K.U(250,330):K.U(150,215)),V[w[0]],V[w[1]],g?1.15:K.U(.92,1.04),K.U(.3,.7),x=>x<.12?.8+x*(h-.8)/.12:h-(h-.78)*Math.pow((x-.12)/.88,1.6));let m=1e-9;for(const v of y)m=Math.max(m,Math.abs(v));for(let j=0;j<y.length;j++)y[j]/=m;o.push(y);yield}return LSnd.VO=o}
  /* 把一个人放进人群里：t 几秒、r 快慢、g 多大、p 左右、f 远近（远的闷）；wr 就绕回开头，做一直转的；sy 一秒讲几个字（没写就是一口气长长地喊） */
  static put(k,d,x,t,r,g,p,f,wr,sy){const SR=k.SR,q=r*24000/SR,N=d[0].length,i0=t*SR|0,n=(x.length-1)/q|0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];const ph=k.U(0,3);let y=0,y2=0,s=1,S=1;for(let i=0;i<n;i++){let j=i0+i;if(sy&&(i&31)===0)S=.08+1.5*Math.pow(Math.abs(Math.sin(ph+3.1416*sy*i/SR)),1.6);s+=(S-s)*.02;if(j>=N){if(!wr)break;j%=N}const a=i*q,h=a|0,z=(x[h]+(x[h+1]-x[h])*(a-h))*s;y+=(z-y)*f;y2+=(y-y2)*Math.min(1,f*1.6);A[j]+=y2*gl;B[j]+=y2*gr}}
  /* 一大片水花掉回水里：大大小小的水珠、气泡，越来越稀。T 几秒，n 几颗，z 多大（越大越低） */
  static*zhu(k,d,t,T,n,g,z=.5){const U=k.U,{pow}=Math;for(let i=0;i<n;i++){const x=(i+U(0,1))/n,v=t+T*pow(x,1.5)+U(0,.02),a=g*(1-.85*x)*(.12+pow(U(0,1),2.4)),p=U(-.9,.9);if(i%3)k.burst(d,v,U(.003,.016),U(1500,7600)*(1.2-.5*z),1500,.8,a,{a:.0005,p});else LSnd.pao(k,d,v,U(420,2800)*(1.25-.6*z),.8*a,U(.01,.035),p);if(i%10===9)yield}}
  /* 大锣的共振：低的一个一个写，往上密密一片；越高的越晚才涌出来，也越快散掉。F 大小，L 散得多慢，B 涌得多慢，n 上面几个 */
  static luo(k,F,{B=1,L=1,n=130,br=1}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*9/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[58,.4],[86,.6],[111,.8],[134,1],[163,.9],[189,.8],[211,1],[243,.8],[274,.95],[301,.7],[337,.9],[374,.75],[409,.8],[451,.7],[498,.75],[543,.65]])add(f*F,a);for(let i=0;i<n;i++){const f=570*pow(21,(i+U(0,1))/n)*F,o=Math.log2(f/2600)/1.1;add(f,br*.5*(1+.5*Math.exp(-o*o))/(1+pow(f/9000,2)))}return M}
  /* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…]，两个音中间气不断，短的音才吹得响；q 这个人的音准，bd 滑音多慢 */
  static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[1080,2,1],[1720,3,.7],[2650,2.6,1.1],[3650,3,.8],[5600,2.2,.35]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=a*(u<0?0:u>D?max(0,1-(u-D)/.05)*.7:min(1,.7+u/.02))*(1+.3*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
      e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 大江：很宽，水面先弹一下，两岸的山过一会儿才应 */
    *ir(k){const sr=k.SR,T=1.9,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*2400/sr),p=1-exp(-6.28*250/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*4)+a*.5*exp(-t*3.4)+(x-b)*.25*exp(-t*10))*(1-exp(-t/.06))*.5;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.013,1],[.023,.6],[.041,.4],[.27,.4]]:[[.0115,1],[.026,.6],[.038,.4],[.285,.4]]){const i0=t*sr|0,w=sr*(t>.2?.004:.0006);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.2?.2:.6);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 江上的风，很低 */
    *wi(k){const D=8,d=yield*LSnd.kong(k,8.8,[[100,.8,1,.2,1.5],[215,1,.8,.25,2.5],[470,1.4,.3,.3,4],[1100,1.6,.03,.35,6]],.5);return yield*LSnd.quan(k,d,D)},
    /* 江水：一直在流，一股一股漫过去，里面咕噜咕噜的气泡 */
    *wv(k){const U=k.U,D=9.3,d=yield*LSnd.kong(k,9.9,[[330,.9,.5,.3,2,1.6],[760,1,.3,.3,3,.9],[1700,.9,.08,.35,5,.6]],.6);let t=.1;while(t<D){const g=U(.3,1),p=U(-.8,.8);yield*LSnd.feng(k,d,t,U(.6,1.1),[[280,470,1.1,.3*g,1.5],[760,1200,1.1,.15*g,.9]],x=>pow(sin(3.1416*pow(x,.6)),2),p);for(let i=0;i<12;i++)LSnd.pao(k,d,t+U(.05,1),U(300,1100),(.06+.45*pow(U(0,1),2.5))*g,U(.025,.06),p+U(-.3,.3));yield;t+=U(.5,1.3)}return yield*LSnd.quan(k,d,D)},
    /* 岸上的人：远远的，几十个人在说话、招呼，听不出在说什么 */
    *rm(k){const U=k.U,V=yield*LSnd.mob(k),D=8.2,d=k.buf(8.8,2);for(let i=0;i<120;i++){LSnd.put(k,d,V[i%V.length],U(0,8.8),U(.62,.9),.25*pow(U(.3,1),2),U(-.95,.95),U(.14,.34),1,U(3.4,5.6));if(i&1)yield}const m=new Float32Array(d[0].length);for(let i=0;i<m.length;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,m.length/k.SR,1.6,.35),0,1.2);return yield*LSnd.quan(k,d,D)},
    /* 最后二十几米：两岸几百个人扯开嗓子喊，混成一大片「哗——」，一浪一浪 */
    *rh(k){const U=k.U,V=yield*LSnd.mob(k),D=7.1,d=yield*LSnd.kong(k,7.7,[[620,1.2,.35,.2,2.5],[1150,1.3,.3,.2,3],[2500,1.2,.1,.25,4]],.4);for(const c of d){for(let i=0;i<c.length;i++)c[i]*=.35;yield}for(let i=0;i<260;i++){LSnd.put(k,d,V[(i*5+3)%V.length],U(0,7.7),U(.9,1.35),.22*pow(U(.35,1),1.6),U(-.95,.95),U(.28,.7),1,i%3?0:U(2.2,3.8));if(i&1)yield}const m=new Float32Array(d[0].length);for(let i=0;i<m.length;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,m.length/k.SR,1.5,.3),0,.9);return yield*LSnd.quan(k,d,D)},
    /* 冲过去那一下，岸上轰地喊起来 */
    *yh(k){const U=k.U,V=yield*LSnd.mob(k),d=k.buf(3.2,2);for(let i=0;i<190;i++){const x=pow(U(0,1),1.6);LSnd.put(k,d,V[(i*3+1)%V.length],.02+1.1*x,U(.95,1.45),.3*pow(U(.35,1),1.5)*(1-.4*x),U(-.95,.95),U(.3,.75));if(i&1)yield}yield*LSnd.feng(k,d,0,2.9,[[640,560,1.1,.5],[1200,1050,1.2,.4],[2600,2200,1.1,.16]],x=>min(1,x*9)*pow(1-x,1.3));LSnd.VO=null;return yield*LSnd.dian(k,d,.5,1.7,1,1.3,.6)},
    /* 船头分开水：厚厚的一股一直在翻，里面全是气泡 */
    *ru(k){const U=k.U,D=6.3,d=yield*LSnd.kong(k,6.9,[[240,.8,1,.2,4,3],[560,.8,.9,.25,6,1.3],[1250,.8,.55,.25,9,.9],[2600,.8,.2,.3,12,.7]],.55);for(let i=0;i<900;i++){LSnd.pao(k,d,U(0,6.8),U(260,900)*U(1,2.6),.8*pow(U(.2,1),2.4),U(.015,.05),U(-.8,.8));if(i%16===15)yield}return yield*LSnd.quan(k,d,D)},
    /* 飞起来的水花：细细碎碎的「嘶」 */
    *rs(k){const U=k.U,D=5.1,d=yield*LSnd.kong(k,5.7,[[2700,.8,.5,.2,9,1],[5200,.8,.5,.2,14,1],[8600,.8,.25,.2,18,.9]],.7);for(let i=0;i<520;i++){k.burst(d,U(0,5.65),U(.002,.01),U(2200,8200),2600,.9,.5*pow(U(.2,1),2.6),{a:.0005,p:U(-.9,.9)});if(i%14===13)yield}return yield*LSnd.quan(k,d,D)},
    /* 龙舟鼓八份：前三份最重（敲正中间），后五份轮着来，敲的地方、轻重都不一样 */
    *dg(k){return yield*k.ev('dg',2,.12,1.5,function*(d,t,s){const[f,x,h,T]=[[63,.1,1.15,1.05],[61,.17,1.1,1],[65,.13,1.2,1.05],[74,.24,.95,.8],[70,.33,.9,.76],[77,.27,1,.8],[72,.18,.9,.78],[75,.38,.95,.74]][s];yield*LSnd.gu(k,d,t,f,x,h,T);if(s<3)yield*k.sub(d,t,.45,48,60,.03,1.8,.1,.0012,.42);yield*LSnd.shan(k,d,[[.019,.15,-.4],[.033,.11,.5],[.058,.06,-.2]],1700);yield*k.lvl(d,0,d[0].length,0,.95,2.1);yield*k.lim(d,.5,.015)})},
    /* 小堂鼓：预备、过门 */
    *tg(k){return yield*k.ev('tg',2,.05,1.6,function*(d,t,s){yield*LSnd.gu(k,d,t,[148,152,146,160,143,155][s],[.24,.36,.3,.42,.2,.33][s],1,.34);yield*k.lim(d,.6,.015)})},
    /* 鼓边：槌子敲在木桶边上「嗒」 */
    *rk(k){const U=k.U;return yield*k.ev('rk',2,.02,1.2,function*(d,t){k.nw(d,t,.00012,.9);k.burst(d,t,.006,3400,2100,.8,.9,{a:.0001});k.burst(d,t,.02,1300,800,.8,.6,{a:.0003});for(const[f,a,T]of[[431,.6,.06],[768,1,.05],[1015,.8,.042],[1390,.9,.034],[1885,.55,.026],[2650,.35,.018],[3700,.2,.012]])k.mode(d,t,f*U(.96,1.04),a*.55,T,{a:.0002,gl:.04,gt:.006,c:U(0,1)<.5})})},
    /* 手拍的五块小鼓：一块比一块高，每块三个版本。手指一碰就响，又短又脆 */
    *pd(k){const U=k.U;return yield*k.ev('pd',2,.03,1.4,function*(d,t,s){const f=196*[1,1.122,1.26,1.5,1.682][s/3|0],x=[.3,.4,.22][s%3];k.nw(d,t,.0002,.45);k.burst(d,t,.005,2900,1700,.8,.6,{a:.00008});k.burst(d,t,.02,1250,760,.8,.8,{a:.0002});for(const[m,a,T]of[[1,.72,.095],[1.594,1.05*x*2.4,.1],[2.136,.95*x*2.4,.09],[2.296,.8,.082],[2.653,.85,.072],[2.918,.75,.064],[3.6,.6,.052],[4.35,.45,.042],[5.4,.32,.032],[7.1,.2,.022]])k.mode(d,t,f*m*U(.99,1.01),a*.7,T,{gl:.09,gt:.01,a:.0005,c:U(0,1)<.4});yield*k.lvl(d,0,d[0].length,0,.95,1.8);yield*k.lim(d,.45,.01)})},
    /* 十几支桨一起吃水「唰！」：先「噗」地一起插进去，再一大片水翻上来 */
    *ry(k){const U=k.U;return yield*k.ev('ry',2,.15,1.4,function*(d,t){for(let i=0;i<9;i++){const u=t+U(0,.009),p=(i&1?1:-1)*U(.15,.8),a=U(.6,1);k.nw(d,u,U(.0004,.0011),.7*a,{p});k.burst(d,u,.03,U(620,1000),380,.7,.9*a,{a:.0012,p});LSnd.pao(k,d,u+U(.012,.03),U(150,260),.8*a,.06,p)}yield;
      for(const p of[-.4,.4]){yield*LSnd.feng(k,d,t+.002,.42,[[820,560,.7,1,1.4],[1900,1200,.7,.85,1.1]],x=>min(1,x*26)*pow(1-x,2),p);yield*LSnd.feng(k,d,t+.002,.32,[[3600,2700,.7,.8,1],[7600,5200,.7,.5,.9]],x=>min(1,x*20)*pow(1-x,2.2),p)}
      for(let i=0;i<70;i++){const x=pow(U(0,1),1.4);LSnd.pao(k,d,t+.012+.33*x,U(380,900)*U(1,4),.5*(1-.7*x)*pow(U(.15,1),2),U(.012,.035),U(-.8,.8));if(i%10===9)yield}yield*LSnd.zhu(k,d,t+.07,.34,50,.6,.45)})},
    /* 乱的时候：有早有晚，劈劈啪啪、零零碎碎 */
    *rl(k){const U=k.U;return yield*k.ev('rl',2,.12,1.4,function*(d,t){let u=t;for(let i=0;i<6;i++){const p=U(-.85,.85),a=U(.35,1);k.nw(d,u,U(.0001,.0004),a,{p});k.burst(d,u,.014,U(1500,2900),900,.7,1.1*a,{a:.0004,p});k.burst(d,u,.04,U(500,900),320,.7,.6*a,{a:.002,p});yield*LSnd.feng(k,d,u,.12,[[1700,1100,.8,.5*a],[4200,2700,.8,.35*a]],x=>min(1,x*9)*pow(1-x,2),p);if(i&1)LSnd.pao(k,d,u+.02,U(260,520),.6*a,.05,p);u+=U(.015,.07)}yield*LSnd.zhu(k,d,t+.06,.32,40,.5,.3)})},
    /* 桨打架「喀啦」 */
    *ck(k){const U=k.U;return yield*k.ev('ck',2,.06,1.5,function*(d,t){let u=t;for(const g of[1,.75,.45,.3]){const r=U(.9,1.12),p=U(-.3,.3);k.nw(d,u,.0002,.9*g,{p});k.burst(d,u,.01,2100,1200,.8,.9*g,{a:.0002,p});k.burst(d,u,.03,760,460,.8,.9*g,{a:.0006,p});for(const[f,a,T]of[[312,.7,.07],[498,1,.06],[735,1,.05],[1090,.8,.04],[1620,.5,.028],[2400,.3,.018]])k.mode(d,u,f*r*U(.97,1.03),a*g*.5,T,{a:.0004,p,c:U(0,1)<.5});u+=U(.018,.05);yield}})},
    /* 小铜钹「锵」，四份，一份比一份亮 */
    *qi(k){const U=k.U;return yield*k.ev('qi',2,.25,1.2,function*(d,t,s){const M=[];for(let i=0;i<100;i++){const f=1050*pow(12.5,(i+U(0,1))/100),h=f/1000;M.push([f,U(.4,1)*.12*(h<2.4?.6:1)/(1+pow(h/[3.4,4.6,6.4,9][s],2.4)),(.42+.1*s)*U(.6,1.3)/(1+pow(h/7,1.6)),.0006+.002*U(0,1),U(-.6,.6),U(8,30),U(.1,.5)])}yield*k.bank(d,t,M,.01,.05);for(const[u,g]of[[0,1],[U(.004,.007),.6],[U(.011,.017),.35]]){k.nw(d,t+u,.00004,.8*g);k.burst(d,t+u,.02,6500,4600,.6,.9*g,{a:.0001})}})},
    /* 全部按好：几个人一起吸一口气「呼——」，吸到顶就屏住 */
    *rd(k){const U=k.U,d=k.buf(.5,2);for(let i=0;i<6;i++){const p=-.75+.3*i,r=U(.85,1.2),T=.355+U(-.012,.012);yield*LSnd.feng(k,d,U(0,.02),T,[[430*r,1000*r,1.6,.6],[1150*r,2300*r,1.6,.5],[2700*r,4300*r,1.3,.22]],x=>pow(x,1.5)*min(1,(1-x)*14),p)}return yield*k.end(d,.03,1.2)},
    /* 慢动作：全部沉到水底下「呜——」，闷闷的水声，一下一下的心跳 */
    *sl(k){const U=k.U,SR=k.SR,d=k.buf(4.4,2),n=d[0].length;for(const c of[0,1]){const F=[[1,5,3],[2.03,6,2],[3.1,6,1.3],[5.2,3,.7]].map(([m,q,g])=>[k.flt(),m,q,g]),x=d[c],w=k.roam(5);let g0=1;for(let i=0;i<.9*SR;i++){const t=i/SR;if((i&31)===0){const f=(60+340*exp(-t/.13))*(1+.02*w());for(const[X,m,q]of F)X.set(f*m,q);g0=sqrt(SR/2/(1.57*f/5))*.2}const e=min(1,t/.012)*exp(-t/.13)*g0;let y=0;for(const[X,,,g]of F)y+=X.bp(k.rn())*g;x[i]+=y*e;if((i&1023)===1023)yield}}yield*k.sub(d,.01,.6,38,72,.13,1.4,.14,.03,.5);
      const w=yield*LSnd.kong(k,4.4,[[170,1.6,.045,.2,3],[330,2,.028,.25,4],[620,2.4,.011,.3,5]],.7);for(const h of[0,1])for(let i=0;i<n;i++){d[h][i]+=w[h][i]*min(1,max(0,(i/SR-.12)/.3));if((i&8191)===8191)yield}for(let i=0;i<42;i++){LSnd.pao(k,d,U(.35,4.2),U(170,520),.05*pow(U(.3,1),2),U(.04,.09),U(-.7,.7));if(i%8===7)yield}
      for(const t of[.34,1.1,1.84,2.56,3.27,3.96])for(const[u,g,r]of[[0,1,1],[.17,.7,1.16]]){for(const[f,a,T]of[[57,.8,.22],[116,.65,.17],[181,.85,.13],[268,.95,.11],[392,.75,.075]])k.mode(d,t+u,f*r,a*g*.36,T/r,{gl:.45,gt:.025,a:.006});k.burst(d,t+u,.05,560*r,320*r,.9,.6*g,{a:.006});yield}return yield*k.end(d,.3)},
    /* 冲线：整片江水掀起来打在镜头上，一声大锣。先是「砰」地一整面水墙拍上来，再「哗——」地落回去，锣在里面越涌越亮 */
    *cr(k){const U=k.U,SR=k.SR,H=LSnd.HIT.cross-.004,d=k.buf(4.6,2),e=k.buf(4.5,2);for(const[u,w,a]of[[0,.0008,2],[.0012,.0004,1.6],[.0034,.0013,1.7],[.0072,.0018,1.3],[.0125,.002,1]])k.nw(e,u,w,a,{p:U(-.2,.2)});for(const p of[-.35,.35]){k.burst(e,0,.05,3600,1700,.5,2.2,{a:.0002,p});k.burst(e,0,.14,1500,620,.5,2.4,{a:.0004,p});k.burst(e,.001,.28,560,240,.5,2.4,{a:.001,p});yield}k.thud(e,0,1.8,.78,.24);yield*k.lvl(e,0,e[0].length,.3*SR|0,.95,1.8);
      {const g=k.buf(4.5,2);yield*k.bank(g,0,LSnd.luo(k,.92,{B:.55,L:.62,n:150,br:1.5}),.035,.25,.012);k.burst(g,0,.03,2300,1100,.6,2.4,{a:.0003});k.burst(g,0,.09,620,300,.6,2.6,{a:.0008});yield*k.lvl(g,0,g[0].length,SR,.8,1.5);yield*k.add(e,g,.004,1.15)}
      {const w=k.buf(4.4,2),R=k.roam(30),S=k.roam(3);for(const p of[-.55,0,.55])yield*LSnd.feng(k,w,0,3,[[520,300,.7,1,4],[1300,760,.6,1.1,2.2],[3100,1900,.6,.95,1.5],[7000,4300,.7,.5,1.2]],x=>min(1,x*30)*(.17*pow(1-x,1.5)+.83*exp(-x*8))*exp(.35*R()+.25*S()),p);yield*LSnd.zhu(k,w,.1,3,620,3,.55);yield*k.lvl(w,0,w[0].length,SR*.5|0,.95,1.5);yield*k.add(e,w,0,.7)}
      yield*k.sub(e,0,1,36,66,.055,2,.2,.0015,.75);yield*k.lim(e,.5,.08);yield*k.add(d,e,H,1);yield*LSnd.dian(k,d,.16,2,1.2,2.1,.42);for(const c of d)for(let i=0,n=c.length;i<n;i++){const u=i/SR-H;if(u>.06)c[i]*=.55+.45*exp(-(u-.06)/.22);if((i&8191)===8191)yield}return d},
    /* 龙抬头：一声长长的龙吟「昂——」从低往上扬，底下跟着一个更大的喉咙；水花冲起来再落下去 */
    *lf(k){const SR=k.SR,S=k.seg,sec=2.3,d=k.buf(sec,2),n=1.42*SR|0;for(const[r,g,p,dr]of[[1.32,1,.12,3.4],[.66,.7,-.12,2.6]]){const a=[k.roam(3),k.roam(8)],y=yield*k.fold(n,{f:S([[0,84*r],[.1,116*r],[.3,182*r],[.55,200*r],[.85,176*r],[1.15,128*r],[1.42,94*r]]),w:()=>.014*(a[0]()+.7*a[1]()),Q:S([[0,.95],[.3,.985],[.8,.965],[1.3,.86]]),ps:S([[0,1.5],[.15,2.6],[.6,2.9],[1,2],[1.4,.8]]),a0:.045,nz:()=>.18,nb:()=>.004,a:S([[0,0],[.045,.4],[.26,1],[.7,.95],[1.05,.55],[1.3,.16],[1.42,0]]),
        F:[[S([[0,320],[.28,690],[.7,620],[1.35,340]]),75],[S([[0,820],[.28,1240],[.7,1090],[1.35,740]]),100],[S([[0,2000],[.28,2550],[1.35,2000]]),150],[3300,200],[4500,300]]});let q=1e-9,z=0;for(let i=0;i<n;i++){const v=y[i]+(y[i]-z)*2.2;z=y[i];y[i]=v;q=max(q,abs(v));if((i&8191)===8191)yield}q=dr/q;
        /* 一边吟一边慢慢地颤 */for(let i=0;i<n;i++){const t=i/SR,v=tanh(y[i]*q)*g*(1-.2*min(1,max(0,t-.3)*4)*(.5+.5*sin(36*t)));d[0][i]+=v*(1-p);d[1][i]+=v*(1+p);if((i&4095)===4095)yield}}
      const m=new Float32Array(d[0].length);for(let i=0;i<m.length;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,sec,2.2),0,.5);yield*k.lvl(d,0,d[0].length,0,.85);for(const p of[-.4,.4])yield*LSnd.feng(k,d,.1,1.5,[[700,900,.7,.24,1.2],[2100,2600,.7,.2,.9],[5600,4600,.7,.1,.8]],x=>pow(sin(3.1416*pow(x,.5)),2),p);yield*LSnd.zhu(k,d,.45,1.2,150,.4,.4);return yield*LSnd.fin(k,d,.5,1.4,.6)},
    /* 名字飞进队里「笃」：0、1 金龙队，木头加一点铜；2、3 玉龙队，高一点，木头加玉 */
    *tm(k){const U=k.U;return yield*k.ev('tm',2,.12,1.4,function*(d,t,s){const j=s>1,r=j?1.42:1;k.thud(d,t,.5,1.3*r,.06);k.nw(d,t,.0003,.7);k.burst(d,t,.012,2100*r,1100*r,.7,.8,{a:.0003});for(const[f,a,T]of[[262,.8,.1],[352,1,.09],[498,1,.075],[690,.8,.06],[960,.55,.045],[1400,.35,.03]])k.mode(d,t,f*r*U(.98,1.02),a*.5,T,{a:.0005,c:U(0,1)<.5});for(const[f,a,T]of j?[[2093,.32,.3],[2101,.2,.28],[3920,.3,.18],[5830,.2,.12],[8100,.1,.07]]:[[1046,.24,.34],[1053,.18,.3],[1920,.26,.24],[2870,.22,.18],[4150,.16,.12],[5900,.1,.08]])k.mode(d,t+.001,f*U(.997,1.003),a*.7,T,{a:.0004,p:U(-.3,.3)});yield})},
    /* 按钮：竹片碰一下 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.7);k.burst(d,t,.004,3600,2300,.8,.6,{a:.0001});for(const[f,a,T]of[[880,1,.03],[1320,.8,.026],[2010,.6,.02],[3100,.35,.013]])k.mode(d,t,f*U(.96,1.04),a*.5,T,{a:.0002,c:U(0,1)<.5});k.burst(d,t,.014,1200,760,.9,.5,{a:.0004})})},
    /* 抽签：小竹板 */
    *tt(k){const U=k.U;return yield*k.ev('tt',1,.02,1.3,function*(d,t){for(const[u,g]of[[0,1],[.007,.5]]){k.nw(d,t+u,.0001,.8*g);k.burst(d,t+u,.007,2900,1700,.8,.8*g,{a:.0001});for(const[f,a,T]of[[640,1,.045],[985,.9,.038],[1490,.7,.028],[2300,.4,.018]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0003})}})},
    /* 分好了：鼓加小锣「咚台」 */
    *dw(k){const U=k.U,d=k.buf(1.2,2);yield*LSnd.gu(k,d,.001,74,.2,1,.6);for(const[x,g,T]of[[1,1,.6],[1.004,.5,.55],[1.52,.5,.4],[2.05,.6,.4],[2.66,.45,.32],[3.31,.36,.26],[4.2,.28,.2],[5.3,.2,.15],[6.9,.12,.1]])k.mode(d,.002,690*x,g*.42,T,{gl:-.12,gt:.06,a:.0006,p:U(-.25,.25)});k.burst(d,.001,.03,3600,2200,.7,.6,{a:.0002});return yield*LSnd.fin(k,d,.4,1.5,.6)},
    /* 换画面：桨划过水面 */
    *sw(k){const d=k.buf(.7,2);yield*LSnd.feng(k,d,0,.55,[[420,900,.8,.6,1.6],[1200,2600,.8,.5,1],[3200,4800,.9,.2,.9]],x=>pow(sin(3.1416*pow(x,.6)),1.6));yield*LSnd.zhu(k,d,.12,.42,50,.35,.3);return yield*k.end(d,.08)},
    /* 牌子：桨往木板上一放，滴两滴水 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.045,.065),.35]]){k.thud(d,t+u,.6*g,1.35,.07);k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.012,2000,1050,.7,.7*g,{a:.0004});for(const[f,a,T]of[[248,.9,.1],[331,1,.09],[446,1,.08],[603,.8,.07],[812,.7,.055],[1130,.45,.04]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0005,c:U(0,1)<.5});yield}for(const u of[.13,.21])LSnd.pao(k,d,t+u,U(900,1500),.16,.03,U(-.4,.4))})},
    /* 翻船：木头吱——嘎——晃两下，越晃越歪，「哗啦」整条拍进水里，再咕噜咕噜、咕噜，最后「啵」一声 */
    *fl(k){const U=k.U,SR=k.SR,H=LSnd.HIT.flip-.004,d=k.buf(3.6,2);yield*k.stick(d,.02,.34,x=>62+46*sin(3.1416*x),x=>15*pow(sin(3.1416*pow(x,.7)),.8),LSnd.zuo(k,11,230,2300,11),{j:.25,up:1.25,p:-.3});yield*k.stick(d,.4,.44,x=>52+80*x*x,x=>17*pow(x,.5)*min(1,(1-x)*9),LSnd.zuo(k,11,200,2100,11),{j:.28,up:.72,p:.3});yield*LSnd.feng(k,d,.5,.38,[[320,620,.9,.5],[900,1500,.9,.3]],x=>pow(x,1.6)*min(1,(1-x)*12));yield*k.lvl(d,0,d[0].length,0,.5);
      const e=k.buf(1.9,2);k.nw(e,0,.0012,1.6);k.thud(e,0,1.4,.95,.2);for(const p of[-.35,.35]){k.burst(e,0,.05,2600,1200,.55,1.6,{a:.0005,p});k.burst(e,0,.18,900,380,.55,1.9,{a:.001,p});yield}for(const p of[-.5,.5])yield*LSnd.feng(k,e,.01,1.1,[[620,380,.7,.8],[1700,1000,.7,.7],[4300,2700,.7,.35]],x=>min(1,x*18)*pow(1-x,2),p);yield*LSnd.zhu(k,e,.08,1.2,170,.9,.6);for(const[u,f]of[[.09,150],[.13,210]])k.mode(e,u,f,1.2,.2,{gl:-.4,gt:.06,a:.01});yield*k.lvl(e,0,e[0].length,.4*SR|0,.95,1.5);yield*k.add(d,e,H,1);
      let t=1.55,j=0;while(t<2.95){const x=(t-1.55)/1.4,f=(j%2?200:150)*(1+.5*x)*U(.94,1.06),g=.8*(1-.5*x);for(const[q,a]of[[1,1],[1.9,.4],[2.8,.2]])k.mode(d,t,f*q,g*a*.7,.1,{gl:-.42,gt:.04,a:.008,p:U(-.3,.3)});k.burst(d,t,.05,500,900,1,.2*g,{a:.01});t+=(j%4===3?.24:.105)*(1+.35*x);j++;if(j%3===0)yield}k.mode(d,3.2,330,.6,.09,{gl:-.5,gt:.03,a:.004});k.burst(d,3.2,.012,1600,900,.9,.3,{a:.001});return yield*k.end(d,.2,1.2)},
    /* 一面锣响着响着沉进水里：音一路往下滑，咕噜两声 */
    *bd(k){const U=k.U,d=k.buf(1.7,2),M=[];for(const[f,a]of[[147,1],[169,.7],[201,.9],[233,1],[268,.7],[309,.9],[356,.8],[412,.6]])M.push([f,a*.5,1.4,.01,U(-.3,.3),5.5,.45]);for(let i=0;i<70;i++){const f=450*pow(8,(i+U(0,1))/70),h=f/1000;M.push([f,U(.5,1)*.3/(1+pow(h/1.1,1.3)),1.3/(1+h),.003+.02*h,U(-.5,.5),U(4,9),U(.2,.6)])}yield*k.bank(d,.002,M,.55,.34);k.burst(d,.002,.04,900,420,.7,1.6,{a:.0006});yield;for(const x of d){const F=k.flt();for(let i=0;i<x.length;i++){if((i&63)===0)F.set(6000*pow(.1,min(1,max(0,(i/k.SR-.12)/.7))),.9);x[i]=F.lp(x[i]);if((i&4095)===4095)yield}}yield*k.lvl(d,0,d[0].length,0,.9);for(const[t,f]of[[.72,210],[.84,170],[.98,240]])k.mode(d,t,f,.34,.1,{gl:-.42,gt:.04,a:.008});return yield*k.end(d,.3,1.4)},
    /* 赢的大锣：亮，涌得快 */
    *lg(k){const d=k.buf(3.4,2);yield*k.bank(d,0,LSnd.luo(k,1.18,{B:.45,L:.5,n:130,br:1.6}),.03,.2,.01);k.burst(d,0,.03,2600,1300,.6,2.6,{a:.0003});k.burst(d,0,.1,700,330,.6,2.6,{a:.0008});yield;yield*k.skin(d,0,60,.15,1.6,1.2,700,{b:1.6});return yield*LSnd.fin(k,d,1.2,1.9,.55)},
    /* 唢呐：一句往上走的，最后一个长音 */
    *sn(k){const q=.4583,L=[[0,.2,784,700],[.5*q,.2,880,784],[q,.42,987.8,880],[2*q,.21,1174.7,988],[2.5*q,.21,987.8,1174],[3*q,.22,1318.5,1174],[3.5*q,1.25,1174.7,1318,1.1,.3]],y=yield*LSnd.suo(k,3.1,L),d=k.buf(3.3,2);let m=1e-9;for(let i=0;i<y.length;i++){m=max(m,abs(y[i]));if((i&8191)===8191)yield}for(const[t,l,r]of[[.002,1,.8],[.0137,.3,.55]]){const i0=t*k.SR|0;for(let i=0;i<y.length&&i0+i<d[0].length;i++){d[0][i0+i]+=y[i]/m*l;d[1][i0+i]+=y[i]/m*r}yield}return yield*LSnd.dian(k,d,.22,1.6,.4,1.3,.66)},
    /* 很远的烟花：低低的「嘭」，过一会儿一小片「噼里啪啦」 */
    *fw(k){const U=k.U;return yield*k.ev('fw',2,.3,1.3,function*(d,t){for(const[f,a,T]of[[54,.8,.5],[83,1,.42],[127,.9,.32],[190,.6,.22],[281,.35,.14]])k.mode(d,t,f*U(.95,1.05),a*.6,T,{gl:.25,gt:.04,a:.006,c:U(0,1)<.5});k.burst(d,t,.35,420,140,.6,1.2,{k:'l',a:.004});yield;const n=46;for(let i=0;i<n;i++){const x=(i+U(0,1))/n;k.burst(d,t+.2+.85*x,U(.004,.014),U(900,3400),800,.8,.3*sin(3.1416*pow(x,.6))*U(.2,1),{a:.0008,p:U(-.6,.6)});if(i%8===7)yield}})},
    /* 小云锣：一面一个音，清亮，很快就散 */
    *yl(k){const U=k.U,d=k.buf(1.4,2);for(const[x,g,T]of[[1,1,.9],[1.0035,.45,.8],[1.52,.22,.45],[2.03,.4,.5],[2.74,.42,.4],[3.62,.3,.3],[4.7,.24,.22],[6.1,.16,.15],[8.2,.09,.09]]){k.mode(d,0,784*x,g*.6,T,{a:.0005,p:U(-.3,.3),c:U(0,1)<.5});yield}k.nw(d,0,.0001,.4);k.burst(d,0,.01,4200,2600,.8,.5,{a:.0002});return yield*k.end(d,.3)},
  }})();
}
// ===== 玩法：分两队，轮流上船；鼓响一下，全队一起拍一下，拍得越齐船越快，先到终点的赢 =====
const KEY='lz2',NMIN=1,NMAX=10,TEAM=['金龙队','玉龙队'];
const S={n:4,nm:[],snd:1,g:null,end:0,sn:0,wk:[],best:0,bt:null,hm:0,of:0,ok:0};   // wk 这一桌每个人当过几次乱桨（sn 个人的时候记的）；best 一个人划最快几毫秒，bt 那一次怎么划的（影子船）；of 上一次量到喇叭慢几毫秒；ok 划过几次了
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
const LEN=200,NOSE=3.15,TMAX=75,LX=1.12;                     // 划几米；船头到船中间几米；最多划几秒（再慢也到得了）
// —— 鼓点：越打越快，两队一模一样。每一段 [几下, 隔几秒] ——
const SEC=[[8,.62],[12,.56],[14,.49],[16,.43],[200,.38]];
const BEAT=(()=>{const L=[];let t=0;for(const[n,d]of SEC)for(let i=0;i<n&&t<TMAX+2;i++){L.push(t);t+=d}return L})(),gapOf=j=>j+1<BEAT.length?BEAT[j+1]-BEAT[j]:.38;
const winOf=j=>Math.min(.21,Math.min(gapOf(j),j?gapOf(j-1):.62)*.5);        // 离鼓点多近才算这一下
const FULL=.040,ZERO=.165,qiOf=n=>.052+.006*n;                                          // 差 40 毫秒以内满分，165 毫秒以上 0 分；全部人都够准叫「齐」：人越多越难齐，所以放宽一点（一个人 58 毫秒，五个人 82 毫秒），两队差一个人也公平
const scoreOf=e=>clamp(1-(Math.abs(e)-FULL)/(ZERO-FULL));
// 船多快（一秒几米）：全队平均多准，加上鼓打多快
const spdOf=(p,gap)=>(5.4+2.4*p)*Math.pow(.62/gap,.33),LIFT=1.15,LIFT_T=2.6,LIFT_N=8;
// —— 一局：T 两队各有谁、f 哪一队先划、r 每一队划完的结果 {ms 几毫秒, tr 每 0.1 秒到了几厘米, q 齐了几次}、er 每个人差的总和（毫秒）、hit 拍到几下、ms 漏几下 ——
function split(n,f){const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}const big=n%2?fair(2):0,k=n%2?(big?(n-1)/2:(n+1)/2):n/2,T=[a.slice(0,k).sort((x,y)=>x-y),a.slice(k).sort((x,y)=>x-y)];return T}
function newGame(n,T=null,f=-1){const z=()=>Array(n).fill(0);return{n,T:n===1?[[0],[]]:T||split(n),f:n===1?0:f>=0?f:fair(2),k:0,r:[null,null],er:z(),hit:z(),miss:z(),ph:n===1||T?'board':'split',win:-1,ace:-1,bad:-1,nw:0}}
const teamOf=g=>g.k?1-g.f:g.f,crewOf=g=>g.T[teamOf(g)];
// 划完一趟
function endRun(g,o){if(g.ph!=='board')return null;const t=teamOf(g);g.r[t]={ms:clamp(Math.round(o.ms),1,TMAX*1000),tr:o.tr.map(v=>Math.round(v)),q:o.q|0};crewOf(g).forEach((p,i)=>{g.er[p]=Math.round(o.er[i]);g.hit[p]=o.hit[i];g.miss[p]=o.miss[i]});if(g.n===1||g.k){g.ph='over';finish(g)}else g.k=1;return g.r[t]}
const errOf=(g,p)=>g.hit[p]+g.miss[p]?(g.er[p]+g.miss[p]*200)/(g.hit[p]+g.miss[p]):999;   // 平均差几毫秒，漏一下当 200
function finish(g){if(g.n===1){const m=g.r[0].ms;g.nw=!S.best||m<S.best?1:0;if(g.nw){S.best=m;S.bt=g.r[0].tr}return}const[a,b]=g.r;g.win=a.ms===b.ms?(a.q===b.q?fair(2):a.q>b.q?0:1):a.ms<b.ms?0:1;const L=Array.from({length:g.n},(_,i)=>i).sort((x,y)=>errOf(g,x)-errOf(g,y)||x-y);g.ace=L[0];g.bad=L[g.n-1];if(S.sn!==g.n){S.sn=g.n;S.wk=Array(g.n).fill(0)}S.wk[g.bad]++}
const rankOf=g=>Array.from({length:g.n},(_,i)=>i).sort((x,y)=>errOf(g,x)-errOf(g,y)||x-y);
// 影子船：第 t 秒在哪里（米）。划完以后照最后的速度再滑一段
function distAt(r,t){if(!r)return 0;const T=r.tr,x=Math.max(0,t*10),i=Math.floor(x);if(i+1<T.length)return(T[i]+(T[i+1]-T[i])*(x-i))/100;const n=T.length,v=n>8?(T[n-1]-T[n-8])/.7/100:6,u=t-(n-1)/10;return T[n-1]/100+v*1.6*(1-Math.exp(-u/1.6))}
// —— 存档 ——
function okGame(g){try{const n=g.n,arr=(a,l,x,y)=>Array.isArray(a)&&a.length===l&&a.every(v=>isInt(v,x,y));if(!isInt(n,NMIN,NMAX)||!Array.isArray(g.T)||g.T.length!==2||!g.T.every(Array.isArray)||!isInt(g.f,0,1)||!isInt(g.k,0,1)||!['split','board','over'].includes(g.ph)||!isInt(g.win,-1,1)||!isInt(g.ace,-1,n-1)||!isInt(g.bad,-1,n-1))return null;const L=[...g.T[0],...g.T[1]];if(L.length!==n||new Set(L).size!==n||!L.every(v=>isInt(v,0,n-1))||n>1&&Math.abs(g.T[0].length-g.T[1].length)>1||n===1&&g.T[0].length!==1)return null;if(!arr(g.er,n,0,1e6)||!arr(g.hit,n,0,400)||!arr(g.miss,n,0,400)||!Array.isArray(g.r)||g.r.length!==2)return null;
 const R2=g.r.map(r=>r===null?null:r&&isInt(r.ms,1,TMAX*1000)&&Array.isArray(r.tr)&&r.tr.length>5&&r.tr.length<TMAX*10+20&&r.tr.every((v,i)=>isInt(v,0,60000)&&(!i||v>=r.tr[i-1]))&&isInt(r.q,0,400)?{ms:r.ms,tr:r.tr.slice(),q:r.q}:0);if(R2.includes(0))return null;const d=R2.filter(Boolean).length;if(g.ph==='split'&&(d||g.k||n<2)||g.ph==='board'&&(n===1?d!==0||g.k:d!==g.k||g.k&&!R2[g.f])||g.ph==='over'&&(n===1?d!==1:d!==2||g.win<0||g.ace<0||g.bad<0))return null;return{n,T:g.T.map(a=>a.slice()),f:g.f,k:g.k,r:R2,er:g.er.slice(),hit:g.hit.slice(),miss:g.miss.slice(),ph:g.ph,win:g.win,ace:g.ace,bad:g.bad,nw:g.nw===1?1:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,TMAX*1000)?o.best:0;S.bt=S.best&&Array.isArray(o.bt)&&o.bt.length>5&&o.bt.length<TMAX*10+20&&o.bt.every(v=>isInt(v,0,60000))?o.bt:null;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.of=isInt(o.of,-160,160)?o.of:0;S.ok=isInt(o.ok,0,9)?o.ok:0;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.wk)&&o.wk.length===o.sn&&o.wk.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.wk=o.wk.slice()}else{S.sn=0;S.wk=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，split 分队，board 上船（等大家按住），count 预备，row 划，fin 过了终点，rest 换队，win 赢，flip 翻船，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,cam:'',hold:0,lk:0,o:null,di:0,gapz:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof LSnd!=='undefined'&&LSnd.HIT&&LSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
function resetB(){for(const b of BT){Object.assign(b,{on:false,x:0,z:0,v:0,y:0,pit:0,rol:0,hd:0,jaw:.15,eye:.4,gold:0,flip:0,dm:0,kv:0,kx:0,st:0,inn:0,cut:0});b.P.forEach((p,j)=>Object.assign(p,{on:true,ph:1,bad:0,wb:0,c:j+1,go:0}))}}
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,cam:'',hold:0,gapz:0});Object.assign(V,{fade:1,dim:1,rad:0,ca:0,wt:[0,0,0],ln:3.1,br:1});V.wv[3]=0;resetB();Object.assign(GT,{on:false,rib:1,cut:-1});Object.assign(LF,{fire:1,pulse:0,fw:0});RV.v=0;RW.on=false;sfx.beatStop();delete B.dataset.s}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}
const colP=p=>p%10+1;
// 船上坐谁：每个人一排（左右各一支桨）
function seat(b,crew){b.P.forEach((p,j)=>{p.on=j<Math.max(1,crew.length);p.c=j<crew.length?colP(crew[j]):0;p.ph=1})}

// —— 开局 ——
function start(n,T,f){S.n=n;S.hm=0;S.g=newGame(n,T,f);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({split:toSplit,board:toBoard,over:()=>g.n===1?toOver():toOver()})[g.ph]()}
// 分队：名字一个一个飞进两条船
function toSplit(){const g=S.g;fresh();mood(.95,1,1);BT.forEach((b,i)=>{b.on=true;b.x=i?1.25:-1.25;b.inn=i?-1:1;b.v=.12;seat(b,g.T[i])});for(const b of BT)b.P.forEach(p=>p.on=false);RV.v=.5;V.ln=3.6;busy=true;setM('split');sfx.amb(.2);const L=[];for(let j=0;j<5;j++)for(const t of g.f?[1,0]:[0,1])if(g.T[t][j]!==undefined)L.push([g.T[t][j],t,j]);let t=.5;L.forEach(([p,w,j],k)=>{later(t,()=>{sfx.team(w);haptic(14);ui.join(p,w);const b=BT[w],q=b.P[j];q.on=true;q.ph=1;b.kv+=.5;b.dm=1;b.st++;splash(b.x+(w?.8:-.8),.6-j*.6,.35,w?1:-1)});t+=.42-.02*Math.min(k,8)});later(t+.25,()=>{busy=false;sfx.draw();ui.splitDone()})}
function endSplit(){const g=S.g;if(busy||mode!=='split')return;g.ph='board';save();sfx.swish();cutTo(()=>{ui.hide();toBoard()})}

// —— 上船：每个人按住自己的鼓面，全部按好就开始 ——
const RW={o0:0,on:false,t:0,p0:0,pt:0,d:0,v:0,pm:.5,pl:0,j:0,dj:0,sl:0,cs:0,near:0,ft:0,cr:[],tp:[],of:0,OF:[],q:0,sq:0,lift:0,er:[],hit:[],miss:[],tr:[],gh:null,fin:0,al:0,la:null,lw:0,ex:[]};
function toBoard(){const g=S.g,t=teamOf(g),c=crewOf(g);fresh();mood(.95,1,1);const me=BT[t],ot=BT[1-t];me.on=true;seat(me,c);me.v=.05;const gh=g.n===1?(S.bt?{ms:S.best,tr:S.bt}:null):g.k?g.r[g.f]:null;if(gh){ot.on=true;seat(ot,g.n===1?[0]:g.T[1-t]);ot.x=t?-LX:LX;me.x=-ot.x;me.inn=me.x<0?1:-1;ot.inn=-me.inn;V.ln=3.9}else{me.x=0;V.ln=2.6}
 Object.assign(RW,{on:false,t:0,pt:0,d:0,v:0,pm:.5,pl:0,j:0,dj:0,sl:0,cs:0,near:0,ft:0,cr:c.slice(),tp:c.map(()=>[]),of:S.of/1000,OF:[],q:0,sq:0,lift:0,er:c.map(()=>0),hit:c.map(()=>0),miss:c.map(()=>0),tr:[0],gh,fin:0,al:0,la:null,lw:0,ex:c.map(()=>0),dn:c.map(()=>0)});setM('board');sfx.amb(.25);A.hold=0;ui.pads();A.lk=NOW+350}
// 全部按住半秒 → 预备
function boardStep(dt){if(mode!=='board'||busy)return;const all=RW.dn.length&&RW.dn.every(v=>v>0)&&NOW>A.lk;A.hold=all?A.hold+dt:Math.max(0,A.hold-dt*3);BT[teamOf(S.g)].hd=mix(BT[teamOf(S.g)].hd,all?.25:0,1-Math.exp(-dt*5));if(A.hold>=.5)toCount()}
const LEAD=2.3;             // 预备几秒以后第一下鼓
// 整趟的鼓谱：预备四下，大鼓、中间的鼓边、每一段变快以前的过门
function beatL(){const L=[];for(const[t,k,v]of[[-1.86,'t',.7],[-1.24,'t',.8],[-.62,'t',.9],[-.31,'t',1]])L.push([t,k,v]);let s=0,n=0;BEAT.forEach((t,j)=>{while(j>=n+SEC[s][0]){n+=SEC[s][0];s++}const w=(j-n)%4===0;L.push([t,'d',w?1:.82]);if(s>0)L.push([t+gapOf(j)/2,'r',.35+.1*s]);if(j===n&&s)for(let q=1;q<=3;q++)L.push([t-gapOf(j-1)*q/4,'t',.9-.12*q])});return L.sort((a,b)=>a[0]-b[0])}
function toCount(){const g=S.g;setS('count');A.hold=0;sfx.ready();haptic([20,40,20]);RW.on=true;RW.t=-LEAD;RW.p0=clkS()+LEAD;RW.o0=0;sfx.beatStart(beatL(),LEAD);sfx.amb(.55);mood(.9,1.05,1);ui.count(3);later(LEAD-1.24,()=>ui.count(2));later(LEAD-.62,()=>ui.count(1))}
const clkS=()=>performance.now()/1000;
// 画面的钟跟着喇叭走：差一点点就慢慢追，差很多就跳
function clockStep(dt){if(!RW.on)return;let t=clkS()-RW.p0;const a=sfx.at();if(typeof a==='number'&&isFinite(a)&&mode!=='fin'){const d=a+RW.o0-t;if(Math.abs(d)>.12)RW.p0-=d;else RW.p0-=d*Math.min(1,dt*1.5);t=clkS()-RW.p0}RW.t=t}
// —— 划：拍一下 ——
function tapPad(i,ts){if(mode==='board'){RW.dn[i]=1;sfx.pad(i);haptic(8);ui.dn(i,1);return}if(mode!=='count'&&mode!=='row'||i>=RW.cr.length)return;const t=ts/1000-RW.p0;sfx.pad(i);haptic(9);ui.hit(i);
 let j=RW.j;while(j+1<BEAT.length&&Math.abs(BEAT[j+1]+RW.of-t)<Math.abs(BEAT[j]+RW.of-t))j++;const e=t-BEAT[j];RW.tp[i].push([j,e]);const b=BT[teamOf(S.g)],p=b.P[i];catchW(b,p,i,scoreOf(e-RW.of));if(Math.abs(e)<.24&&mode==='row'){RW.OF.push(e);if(RW.OF.length>40)RW.OF.shift();if(RW.OF.length>=Math.max(4,RW.cr.length*2)){const s=RW.OF.slice().sort((x,y)=>x-y);RW.of=mix(RW.of,clamp(s[s.length>>1],-.16,.16),.22)}}}
const liftPad=i=>{if(i<RW.dn.length)RW.dn[i]=0;if(mode==='board')ui.dn(i,0)};
// 桨吃水
function catchW(b,p,i,s){p.ph=0;p.go=1;p.sc=s;p.T=clamp(gapOf(Math.max(0,RW.j-1)),.36,.62);if(s<.35)p.wb=1;b.kv+=.25*s;const X=b.M||boatM(b);for(const sd of[-1,1]){const m=padM(b,i,sd,X),q=M4.pt(m,[0,-.85,0]);splash(q[0],q[2],.22+.42*s,sd*.6,s>.5?1:0,-RV.v*.12)}}
// 这一下鼓点过去了：算全队多齐
function beatEnd(j){const b=BT[teamOf(S.g)],n=RW.cr.length,QI=qiOf(n);let P=0,all=true;for(let i=0;i<n;i++){const L=RW.tp[i].filter(q=>q[0]===j);let e=null;for(const q of L)if(e===null||Math.abs(q[1]-RW.of)<Math.abs(e))e=q[1]-RW.of;if(e===null||Math.abs(e)>winOf(j)+.03){all=false;RW.miss[i]++;b.P[i].wb=.8;ui.mark(i,'漏',0)}else{let s=scoreOf(e);if(L.length>1)s*=.6;P+=s;RW.er[i]+=Math.abs(e)*1000;RW.hit[i]++;if(Math.abs(e)>QI||L.length>1)all=false;ui.mark(i,Math.abs(e)<=QI?'准':e<0?'早':'晚',s)}RW.tp[i]=RW.tp[i].filter(q=>q[0]>j)}
 P/=n;RW.pm=mix(RW.pm,P,j<3?.6:.38);RW.pl=P;sfx.row(P);if(P<.35){sfx.clk();b.kv-=.5;A.shake=Math.max(A.shake,.006)}if(all){RW.sq++;RW.q++;sfx.qi(RW.sq);ui.qi(RW.sq);b.eye=1;LF.pulse=1.2;if(RW.sq%LIFT_N===0)lift()}else{RW.sq=0;ui.qi(0)}}
// 龙抬头：连续八下都齐，冲一段
function lift(){const b=BT[teamOf(S.g)];RW.lift=LIFT_T;sfx.lift();haptic([30,30,60]);A.shake=Math.max(A.shake,.016);ui.lift();seq().tw(0,.35,k=>{b.hd=k;b.jaw=mix(.15,1,k)},EZ.out2).tw(LIFT_T-.5,.6,k=>{b.hd=1-k;b.jaw=mix(1,.2,k)});for(let i=0;i<30;i++)splash(b.x+R(-.7,.7),b.z+R(1.2,2.4),R(.4,1),R(-1,1),1,R(0,1));lensWet(.45)}
// 船走多远一小步一小步照鼓的钟算：手机卡一下，船也不会少走，两队才公平
function rowStep(dt){if(!RW.on)return;if(RW.sl)RW.t+=dt*A.ts;else clockStep(dt);const g=S.g,b=BT[teamOf(g)],t=RW.t;if(mode==='count'&&t>=-.20)setS('row'),ui.go();if(mode!=='row'&&mode!=='count')return;
 // 鼓槌跟着鼓点打
 while(!RW.sl&&RW.dj<BEAT.length&&t+.02>=BEAT[RW.dj]){for(const q of BT)if(q.on){q.dm=1;q.st++}LF.pulse=Math.max(LF.pulse,.8);A.shake=Math.max(A.shake,.0035);const o=BT[1-teamOf(g)];if(o.on)ghostRow(o,RW.dj);RW.dj++}
 let u=RW.pt;while(u<t){const h=Math.min(1/120,t-u);u+=h;while(!RW.sl&&RW.j<BEAT.length&&u-RW.of>=BEAT[RW.j]+winOf(RW.j)){beatEnd(RW.j);RW.j++}
  RW.lift=Math.max(0,RW.lift-h);const vt=spdOf(RW.pm,gapOf(Math.min(RW.j,BEAT.length-2)))+(RW.lift>0?LIFT:0);RW.v+=(vt-RW.v)*(1-Math.exp(-h*1.35));RW.d+=RW.v*h;while(RW.tr.length*100<=u*1000&&RW.tr.length<TMAX*10)RW.tr.push(Math.round(RW.d*100));
  if(RW.sl&&!RW.cs&&(LEN-RW.d)/Math.max(.1,RW.v)/A.ts<=hitOf('cross',.05)+spk()){RW.cs=1;sfx.cross(RW.near?1:.7)}
  if(RW.d>=LEN){RW.t=RW.pt=u;cross(u-(RW.d-LEN)/Math.max(.1,RW.v));return}
  if(!RW.sl&&LEN-RW.d<2.6){RW.t=RW.pt=u;RW.sl=1;closeGo();return}}
 RW.pt=Math.max(RW.pt,t);ghostIn(t);if(!GT.on&&LEN-RW.d<26){GT.on=true;GT.rib=1;GT.cut=-1;sfx.amb(1)}}
// 影子船先到终点：绸子被它冲断，水花掀起来（小一点，最重的留给自己）
function ghostIn(t){const o=BT[1-teamOf(S.g)];if(!RW.gh||!o.on||o.cut||distAt(RW.gh,t)<LEN)return;o.cut=1;if(GT.cut<0)GT.cut=0;o.jaw=1;o.eye=1;seq().tw(0,.3,e=>{o.hd=e}).tw(1.6,.8,e=>{o.hd=1-e;o.jaw=mix(1,.15,e)});wall(o,.6);sfx.row(1)}
// 影子船照鼓点划
function ghostRow(o,j){for(const p of o.P)if(p.on){p.ph=0;p.go=1;p.T=clamp(gapOf(j),.36,.62)}if(Math.random()<.8)for(const sd of[-1,1])splash(o.x+sd*.95,o.z+.4-Math.random()*1.8,.34,sd*.6,1,-RV.v*.12)}
// 快到终点：两条船很近，就慢动作，看谁先到
function closeGo(){const gh=RW.gh,near=gh&&Math.abs(distAt(gh,RW.t)-RW.d)<2.4;RW.near=near;if(calm.matches)return;A.ts=near?.16:.40;sfx.slo();sfx.beatStop();A.cam='line';mood(.75,1.05,.8,12);B.dataset.s='slow'}
function cross(t){const g=S.g,k=teamOf(g),b=BT[k],tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()};RW.on=false;RW.fin=1;RW.ft=t;while(RW.tr.length*100<t*1000)RW.tr.push(Math.round(RW.d*100));RW.tr.push(LEN*100);const solo=g.n===1,old=S.best,r=endRun(g,{ms:t*1000,tr:RW.tr,q:RW.q,er:RW.er,hit:RW.hit,miss:RW.miss});S.of=Math.round(clamp(RW.of,-.16,.16)*1000);if(S.ok<9)S.ok++;save();A.o={k,r,old};busy=true;setS('fin');delete B.dataset.s;sfx.beatStop();
 GT.cut=1;ui.qi(0);seq().tw(1.4,.8,e=>{GT.rib=1-e});A.ts=RW.near?.22:.55;seq().tw(RW.near?.75:.25,.5,e=>{A.ts=mix(RW.near?.22:.55,1,e)});haptic([200,40,90]);A.shake=.06;V.rad=calm.matches?0:.05;V.rc=proj([b.x,1,b.z+2.6]);mood(1.05,1.2,1.15,8);b.jaw=1;b.eye=1;seq().tw(0,.3,e=>{b.hd=e});wall(b);lensWet(1);wave([b.x,.8,b.z+2.8],.03,.8,1.4);LF.pulse=2;later(.95,ok(()=>ui.time(A.o)));later(2.2,ok(()=>{seq().tw(0,.8,e=>{b.hd=1-e;b.jaw=mix(1,.15,e)})}));later(RW.near?2.4:2.0,ok(()=>{busy=false;A.wt=0;ui.next()}))}
// 过线的时候整片水花掀起来
function wall(b,k=1){for(const sd of[-1,1])for(let i=0;i<46*k;i++){const u=Math.random();emit({k:i%4===0?3:0,x:b.x+sd*(.35+.5*u),y:.03,z:b.z+3.1-u*2.6,vx:sd*R(1,5.2),vy:R(2.4,7.2),vz:R(.5,5.5),g:8.5,dr:.3,s:R(.014,.040),c:[.80,.64,.42],a:.7,L:R(.9,1.9),st:1.4,fi:.01,fo:.4,fl:-.05})}for(let i=0;i<16;i++)emit({k:2,x:b.x+R(-1.4,1.4),y:R(.1,.6),z:b.z+R(1.6,3.4),vx:R(-1.6,1.6),vy:R(.8,3),vz:R(.6,2.6),dr:1.8,s:R(.14,.30),gr:R(.8,1.8),gd:2,c:[.60,.52,.42],a:.24,L:R(.9,1.8),r:R(0,6),w:R(-1,1),fi:.04,fo:1,fl:-9});for(let i=0;i<4;i++)ripple(b.x+R(-1,1),b.z+R(1,3),.8)}
function next(){const g=S.g;if(busy||mode!=='fin')return;sfx.swish();cutTo(()=>{ui.hide();g.ph==='over'?(g.n===1?toOver():toWin()):toBoard()})}

// ===== 赢、翻船 =====
function toWin(){const g=S.g,w=g.win,b=(fresh(),BT[w]),tk0=A.tk,ok=f=>()=>{if(tk0===A.tk)f()};b.on=true;seat(b,g.T[w]);RV.v=1.4;b.v=.3;V.ln=2.8;V.br=2.2;busy=true;mood(1.05,1.15,1.1);setM('win');A.cam='win';sfx.amb(.6);later(Math.max(0,.45-hitOf('win',.10)-spk()),ok(()=>sfx.win()));later(.45,ok(()=>{haptic([80,40,60]);A.shake=.04;V.rad=calm.matches?0:.06;V.rc=proj([0,1.4,2.6]);seq().tw(0,.35,e=>{b.hd=e;b.jaw=e;b.eye=e;b.gold=e},EZ.out2).tw(0,.42,e=>{b.pit=.15*e;b.y=.10*e},EZ.out2).tw(.55,1.3,e=>{b.pit=.15-.10*e;b.y=.10*(1-e)-.05*Math.sin(e*PI)},EZ.in2).at(1.35,()=>{for(const s of[-1,1])for(let i=0;i<5;i++)splash(b.x+s*R(.2,.6),b.z+R(1.2,2.4),R(.6,1),s,1);A.shake=Math.max(A.shake,.02)});wall(b);lensWet(.55);lamp(0,[0,2.2,4.2],[1,.78,.40],2.6,-1);fire(0);ui.win(w)}));for(let i=1;i<9;i++)later(.45+i*.42,ok(()=>fire(i)));for(let i=0;i<4;i++)later(.5+i*.9,ok(()=>{b.dm=1;b.st++;b.P.forEach((p,j)=>{if(p.on){p.ph=0;p.go=1;p.T=.62}})}));later(1.6,ok(()=>{busy=false;A.wt=0}));later(5.4,ok(()=>{if(mode==='win')toFlipCut()}))}
// 烟火：远处天上炸开一朵金的
function fire(i){const D=R(17,23),tf=Math.tan(V.fov/2),as=G.cw/G.ch,sx=(i%2?1:-1)*R(.25,.85),sy=R(.02,.42),U=V3.x(V.r,V.f),q0=V3.add(V3.add(V3.add(V.eye,V.f,D),V.r,(sx-V.sx)*tf*as*D),U,(sy-V.sy)*tf*D),x=q0[0],y=Math.max(4,q0[1]),z=q0[2],c=oneOf([[2.6,1.6,.55],[2.4,1.25,.34],[2.2,1.8,1.0],[1.0,2.0,1.1]]);LF.fw=1;for(let k=0;k<72;k++){const a=R(0,TAU),e=Math.asin(R(-1,1)),s=R(3.4,6.2),q=Math.cos(e);emit({k:3,x,y,z,vx:Math.cos(a)*q*s,vy:Math.sin(e)*s,vz:Math.sin(a)*q*s,g:1.5,dr:1.1,s:R(.05,.10),c,a:1,L:R(.9,1.8),st:R(2.4,4.6),fi:.01,fo:.8,fl:-99})}for(let k=0;k<16;k++){const a=R(0,TAU),e=Math.asin(R(-1,1)),q=Math.cos(e),s=R(.6,2.6);emit({k:3,x,y,z,vx:Math.cos(a)*q*s,vy:Math.sin(e)*s,vz:Math.sin(a)*q*s,g:1.2,dr:.9,s:R(.07,.13),c:[3.2,2.6,1.7],a:1,L:R(.5,1.2),st:1.4,fi:.01,fo:.6,fl:-99})}}
const toFlipCut=()=>cutTo(()=>{ui.hide();toFlip()});
function toFlip(){const g=S.g,l=1-g.win,b=(fresh(),BT[l]),tk0=A.tk,ok=f=>()=>{if(tk0===A.tk)f()};b.on=true;seat(b,g.T[l]);RV.v=.5;b.v=.1;V.ln=2.8;V.br=1.8;busy=true;mood(.85,1,.85);setM('flip');A.cam='flip';b.eye=.2;later(Math.max(0,.5-spk()),ok(()=>sfx.flip()));seq().tw(.35,.55,e=>{b.rol=.34*Math.sin(e*PI*2)*(1-.2*e)},EZ.lin).tw(.95,.62,e=>{b.rol=mix(0,PI*.98,e);b.y=.30*e+.35*Math.sin(e*PI);b.flip=e},EZ.in2).at(1.36,()=>{haptic([120,40,60]);A.shake=.05;for(const s of[-1,1])for(let i=0;i<7;i++)splash(b.x+s*R(.3,1.2),b.z+R(-2.2,2.4),R(.7,1.2),s,0);wall(b);lensWet(.8)}).tw(1.62,3,e=>{b.rol=PI*.98+.10*Math.sin(e*9)*(1-e);b.y=.30-.06*e+.05*Math.sin(e*12)*(1-e)});for(let i=0;i<9;i++)later(2+i*.3,ok(()=>{ripple(b.x+R(-.8,.8),b.z+R(-1.6,1.8),.25);emit({k:0,x:b.x+R(-.6,.6),y:.03,z:b.z+R(-1.5,1.6),vx:0,vy:R(.4,1),vz:0,g:4,dr:.3,s:R(.02,.05),c:[.7,.6,.45],a:.6,L:.4,fi:.02,fo:.2,fl:-.05})}));later(1.75,ok(()=>{ui.flip(l);sfx.bad()}));later(2.7,ok(()=>{busy=false;A.wt=0}));later(6.0,ok(()=>{if(mode==='flip')toList()}))}
const toList=()=>cutTo(()=>{ui.hide();toOver()});
function goldRain(dt){A.di-=dt;if(A.di<=0&&PT.length<420){A.di=.045;emit({k:1,x:R(-4,4),y:R(3.6,5.2),z:R(-3,5),vx:R(-.3,.3),vy:R(-.6,-.1),vz:R(-.2,.2),g:.55,dr:.8,s:R(.018,.040),c:[1.25,.86,.34],a:1,L:R(3,5),r:R(0,6),w:R(-7,7),fi:.2,fo:.8,fl:0})}}
function toOver(){const g=S.g;fresh();const w=g.n===1?0:g.win,b=BT[w];b.on=true;seat(b,g.n===1?[0]:g.T[w]);b.gold=g.n>1||g.nw?.7:0;RV.v=1.2;b.v=.28;V.ln=2.8;mood(.95,1,1);setM('over');sfx.amb(.1);if(g.n===1&&g.nw){g.nw=0;sfx.rec();for(let i=0;i<5;i++)later(.2+i*.3,()=>fire(i))}}
// —— 每一格 ——
// 桨：划一下的动作，照这一下鼓隔多久来走
function padStep(b,dt){for(const p of b.P){if(!p.on||!p.go)continue;const T=(p.T||.5)*.86,r=p.ph<.42?.42/(T*.44):p.ph<.56?.14/(T*.12):.44/(T*.44);p.ph+=dt*r;if(p.ph>=1){p.ph=1;p.go=0}}}
function sceneStep(dt,d){boardStep(dt);if(mode==='split')for(const b of BT)b.x=(b.i?1:-1)*(wide()?3.6:1.25);rowStep(dt);const g=S.g,me=g?BT[teamOf(g)]:null;for(const b of BT)if(b.on){padStep(b,d);if(mode!=='win'&&mode!=='flip'&&mode!=='over')b.eye=mix(b.eye,mode==='row'?.45+.4*RW.pm:.4,1-Math.exp(-dt*2))}
 if((mode==='row'||mode==='count'||mode==='fin')&&me){const v=mode==='fin'?(RW.v*=Math.exp(-d*.55)):Math.max(0,RW.v);RV.v=v*(mode==='fin'?1:1);if(mode==='fin')RW.d+=v*d;me.v=clamp(v/8.5);const pt=.02+.055*me.v+(RW.lift>0?.10:0);me.pit=mix(me.pit,pt,1-Math.exp(-dt*3));RV.s+=v*d*(mode==='fin'?1:1);GT.z=NOSE+LEN-RW.d;const o=BT[1-teamOf(g)];if(o.on&&RW.gh){const t=mode==='fin'?RW.ft+(A.ft=(A.ft||0)+d):Math.max(0,RW.t),dz=distAt(RW.gh,t)-RW.d;A.gapz=dz;if(mode==='fin')ghostIn(t);o.z=dz>0?2.7*Math.tanh(dz/2.7):Math.max(-26,dz);o.v=me.v;o.pit=me.pit}}
 else{RV.s+=RV.v*d;A.ft=0}
 if(['home','split','board','win','over'].includes(mode)&&!calm.matches){for(const b of BT)if(b.on&&b.v>0&&mode!=='win'&&mode!=='board'){b.ic=(b.ic||0)-dt;if(b.ic<=0){b.ic=1.5;b.dm=1;b.st++;b.P.forEach((p,j)=>{if(p.on){p.ph=0;p.go=1;p.T=1.1;const X=b.M||boatM(b);for(const sd of[-1,1]){const q=M4.pt(padM(b,j,sd,X),[0,-.85,0]);splash(q[0],q[2],.20,sd*.5,1)}}})}}}
 if(mode==='win'||mode==='over'&&(S.g&&(S.g.n>1||BT[0].gold>0)))goldRain(dt);sfx.rush(mode==='row'||mode==='fin'?clamp(RW.v/9):.08)}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520,TOUCH=matchMedia('(pointer:coarse)');
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),13);for(const e of document.querySelectorAll('.pd b'))fit(e,11);for(const e of document.querySelectorAll('.tm b'))fit(e,12);for(const e of document.querySelectorAll('.who h2'))fit(e,22);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两'),sec2=ms=>(Math.floor(ms/10)/100).toFixed(2)+' 秒',dif=ms=>(ms/1000).toFixed(ms<100?3:2)+' 秒';   // 差不到 0.1 秒就写到千分之一
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const hue=i=>'rgb('+PCOL[colP(i)].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
const PD=[];
const ui={
 hide(){$('stp').className='';$('tm').className='';$('qi').className='';$('cnt').className='';$('pads').replaceChildren();PD.length=0},
 // 分队
 join(p,w){const c=document.querySelector('.tms .t'+w);if(!c)return;const q=el('p');q.append(chip(p),el('b',null,nameOf(p)));c.append(q);measure()},
 splitDone(){const g=S.g,p=$('panel');p.append(btn(TEAM[g.f]+'先划，上船','pri',endSplit));p.classList.remove('in');measure();fits()},
 // 每个人的鼓面
 pads(){const g=S.g,c=crewOf(g),w=$('pads');w.replaceChildren();PD.length=0;w.dataset.k=c.length;c.forEach((p,i)=>{const b=el('button','pd');b.type='button';b.tabIndex=-1;b.style.setProperty('--c',hue(p));const r=el('i');r.className='rg';b.append(r,el('b',null,g.n===1?'拍这里':nameOf(p)),el('em'));w.append(b);PD.push({b,r,m:b.lastChild,s:-1})});txt('hdN',g.n===1?'一个人划':TEAM[teamOf(g)]);txt('hdT',g.n===1?(S.best?'最快 '+sec2(S.best):'两百米'):g.k?'要追 '+sec2(g.r[g.f].ms):'两百米');txt('tpT',TOUCH.matches?(c.length>1?'每个人按住自己的鼓面，全部按好就开始':'按住鼓面，就开始'):(c.length>1?'按键盘 1 到 '+c.length+'，每个人一颗':'按空格键，跟着鼓点拍'));$('panel').replaceChildren(...(TOUCH.matches?[]:[btn('准备好了，开始','pri',()=>{if(mode==='board'&&!busy)toCount()})]));hk='';for(const k of['pgA','pgB'])$(k).style.transform='translateX(0)';$('pgF').style.transform='scaleX(0)';$('gap').className='';measure();fits();CM.cut=1},
 dn(i,v){const q=PD[i];if(q)q.b.classList.toggle('dn',!!v)},
 hit(i){const q=PD[i];if(!q)return;q.b.classList.add('hit');clearTimeout(q.h);q.h=setTimeout(()=>q.b.classList.remove('hit'),90)},
 mark(i,t,s){const q=PD[i];if(!q)return;q.m.textContent=t;q.m.className='';void q.m.offsetWidth;q.m.className='on'+(t==='准'?' g':'')},
 count(n){const e=$('cnt');e.textContent=n;e.className='';void e.offsetWidth;e.className='on'},
 go(){ui.count('划！')},
 qi(n){const e=$('qi');if(!n){e.className='';return}$('cnt').className='';e.firstElementChild.textContent='齐！';e.lastElementChild.textContent=n>1?'连续 '+n+' 下':'';e.className='';void e.offsetWidth;e.className='on'},
 lift(){const e=$('qi');e.firstElementChild.textContent='龙抬头！';e.lastElementChild.textContent='冲啊！';e.className='';void e.offsetWidth;e.className='on big'},
 time(o){const g=S.g,e=$('tm');$('qi').className='';e.firstElementChild.textContent=sec2(o.r.ms);const d=g.n===1?(o.old?(o.r.ms<o.old?'破纪录！快 '+dif(o.old-o.r.ms):'比最快的慢 '+dif(o.r.ms-o.old)):'第一次，这就是纪录'):g.ph==='over'?(g.r[0].ms===g.r[1].ms?'一样快！看谁齐的次数多':(o.k===g.win?'快 ':'慢 ')+dif(Math.abs(g.r[0].ms-g.r[1].ms))):TEAM[o.k]+'，齐了 '+o.r.q+' 下';e.lastElementChild.textContent=d;e.className='on'+(g.ph==='over'&&g.n>1&&o.k!==g.win?'':' g')},
 next(){const g=S.g,p=$('panel');if(mode!=='fin')return;$('pads').replaceChildren();PD.length=0;p.replaceChildren(btn(g.ph==='over'?(g.n===1?'看结果':'看谁赢'):TEAM[teamOf(g)]+'上船','pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 win(w){const g=S.g,d=Math.abs(g.r[0].ms-g.r[1].ms);stamp('yl','赢了！',TEAM[w],d?'快 '+dif(d):'一样快，齐的次数比较多','w')},
 flip(l){stamp('fc','翻船了！',TEAM[l],S.g.T[l].map(nameOf).join('、'),'l')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(chip(i),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人划':two(S.n)+'个人，抽签分队';measure()};
  ld.textContent='分两队，轮流上船。鼓响一下，全队一起拍一下，拍得越齐，船越快。先到终点的赢，慢的翻船。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 split(p){const d=el('div','tms');for(const w of[0,1]){const c=el('div','t'+w);c.append(el('h3',null,TEAM[w]));d.append(c)}p.append(d)},
 over(p){const g=S.g;if(g.n===1){p.append(head(sec2(g.r[0].ms),g.r[0].ms<=S.best?'这是最快的一次':'最快 '+sec2(S.best)),el('p','bst','平均差 '+Math.round(errOf(g,0))+' 毫秒，漏了 '+g.miss[0]+' 下'))}else{const l=el('div','lst'),r=rankOf(g);r.forEach(i=>{const w=g.T[0].includes(i)?0:1,q=el('p',i===g.ace?'wn':i===g.bad?'hi':'');q.append(chip(i),el('b',null,nameOf(i)),el('span',null,w?'玉龙':'金龙'),el('i',null,i===g.ace?'船王':i===g.bad?'乱桨':''),el('strong',null,'差 '+Math.min(999,Math.round(errOf(g,i)))+' 毫秒'));l.append(q)});l.onscroll=()=>more(l);const d=Math.abs(g.r[0].ms-g.r[1].ms);p.append(head(TEAM[g.win]+'赢了',TEAM[g.win]+' '+sec2(g.r[g.win].ms)+'，'+TEAM[1-g.win]+' '+sec2(g.r[1-g.win].ms)),l);const m=Math.max(...S.wk);if(S.sn===g.n&&S.wk.reduce((a,b)=>a+b,0)>1&&S.wk.filter(v=>v===m).length===1)p.append(el('p','bst','今晚乱桨最多次：'+nameOf(S.wk.indexOf(m))+'，'+m+' 次'))}
  p.append(btn(g.n===1?'再划一次':'再比一次','pri',()=>{if(busy)return;sfx.swish();start(g.n,g.n===1?null:g.T.map(a=>a.slice()),1-g.f)}),acts(...(g.n>2?[btn('重新分队','',()=>{if(busy)return;sfx.swish();start(g.n)})]:[]),btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();mood(1,1.05,1);const b=BT[0];b.on=true;seat(b,[0,1,2,3,4]);b.v=.22;RV.v=1.1;V.ln=2.7}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure()}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1],ROW=['board','count','row','fin'];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0,lw=low();BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];
 if(ROW.includes(mode)){const q=$('pads').getBoundingClientRect();BX[1]=IN[0]+(lw?44:h<641?84:104);BX[3]=(q.height?q.top:h-(lw?120:h<641?130:170))-(lw?0:6)}else if(mode==='win'||mode==='flip'){if(lw){BX[0]=IN[3]+w*.36;BX[1]=6;BX[3]=h*.97}else{BX[1]=h*(wide()?.22:.27);BX[3]=h*(wide()?.96:.86)}}else if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const one=(x=0,z=0,w=1.35,hd=0)=>[[x-w,0,z+1.2],[x+w,0,z+1.2],[x,2.32+.55*hd,z+2.45-.4*hd],[x,-.05,z+3.3],[x-.5,1.7,z-3],[x+.5,1.7,z-3]];
function shotOf(){const W=G.cw,H=G.ch,t=V.t,q=calm.matches?0:1,tall=W<H,b=BT.find(x=>x.on)||BT[0],bx=(a=4,c=2)=>[BX[0]+a,BX[1]+c,BX[2]-a,BX[3]-c],fv=tall?.80:.62;
 if(ROW.includes(mode)){const me=BT[teamOf(S.g)],pair=BT[0].on&&BT[1].on,v=clamp(RW.v/8.5),mx=me.x;
  const w1=tall?1.14:1.3,w2=tall?1.95:2.3;
  // 快到终点：两条船很近就从自己那一边的旁边看，两个龙鼻子谁先碰到绸子；不然从正前面
  if(A.cam==='line'||mode==='fin'){const z=GT.z;if(RW.near&&pair){const s=mx<0?-1:1;return fitCam({el:.13,az:s*(mode==='fin'?.42:.58)+.02*q*Math.sin(t*.5),tgt:[0,1.1,2],fov:fv+.06,pts:[[mx,-.05,3.4],[mx,2.45,2.4],[-mx,2.45,2.4],[-mx,0,3.4],[mx*1.6,.9,1.2],[-mx*1.6,.9,1.2]],box:bx(4,2)})}
   return fitCam({el:.075,az:.20*(pair?1:.6)+.03*q*Math.sin(t*.5),tgt:[pair?0:mx,1.1,1.6],fov:fv+.10,pts:pair?[[-w2,0,1.4],[w2,0,1.4],[mx,2.3+.55*me.hd,2.6-.4*me.hd],[0,.0,3.6]]:one(mx,0,w1,me.hd),box:bx(2,2)})}
  if(pair)return fitCam({el:.17,az:.05*q*Math.sin(t*.33)+(mx<0?.07:-.07),tgt:[0,.8,1],fov:fv+.04*v,pts:[[-w2,0,1.3],[w2,0,1.3],[mx,2.3+.55*me.hd,2.5-.4*me.hd],[mx,-.05,3.4],[-mx,1.7,-3],[-mx,2.2,2.5+clamp(BT[1-teamOf(S.g)].z,0,2.7)]],box:bx(2,2)});
  return fitCam({el:.17,az:.16*q*Math.sin(t*.29),tgt:[0,.9,.8],fov:fv+.06*v,pts:one(0,0,w1,me.hd),box:bx(4,2)})}
 if(mode==='split'&&wide())return fitCam({el:.16,az:.03*q*Math.sin(t*.3),tgt:[0,.8,.6],fov:fv,pts:[[-4.75,0,1.2],[4.75,0,1.2],[-3.6,2.3,2.5],[3.6,2.3,2.5],[3.6,-.05,3.3]],box:[IN[3]+4,58,W-IN[1]-4,H*.96]});
 if(mode==='split')return fitCam({el:.20,az:.05*q*Math.sin(t*.3),tgt:[0,.8,.6],fov:fv,pts:[[-2.2,0,1.2],[2.2,0,1.2],[-1.25,2.3,2.5],[1.25,2.3,2.5],[0,-.05,3.3]],box:bx(4,2)});
 if(mode==='win')return fitCam({el:.09+.03*q*Math.sin(t*.4),az:-.52+.20*q*Math.sin(t*.27),tgt:[0,1.2,2.1],fov:fv-.08,pts:[[-.95,.1,2.6],[.95,.1,2.6],[0,3.05,2.4],[0,.5,3.4],[0,1.6,.4]],box:bx(4,2)});
 if(mode==='flip')return fitCam({el:.20,az:.62+.05*q*Math.sin(t*.4),tgt:[0,.5,0],fov:fv,pts:[[0,.2,2.7],[0,.6,-2.9],[-.8,0,0],[.8,0,0],[0,1.9,2.2]],box:bx(4,2)});
 if(mode==='over')return fitCam({el:.12,az:-.30+.18*q*Math.sin(t*.21),tgt:[0,1,1.2],fov:fv,pts:one(),box:bx(6,2)});
 return fitCam({el:.13+.02*q*Math.sin(t*.27),az:.34+.16*q*Math.sin(t*.21),tgt:[0,1,1.1],fov:fv,pts:one(),box:bx(6,2)})}
function camera(dt){const t=A.cam==='line'?.42:mode==='fin'?.6:mode==='row'?.45:.5,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:t,dt);A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake+(mode==='row'?.0022*clamp(RW.v/8):0);V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if((mode==='win'||mode==='flip')&&!busy)A.wt+=dt;V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;const d=dt*A.ts;sceneStep(dt,d);stepG(d);stepP(d);camera(dt)}
let last=0,hk='';
const CALM=['home','split','board','over'];
// 鼓面外面的圈：缩到刚好的时候拍下去；上面的米数、秒数、领先多少
function hudStep(){if(mode==='row'||mode==='count'){const t=RW.t;let j=RW.j;   // 圈圈只照鼓的钟，不跟着「补几毫秒」走，不然会越拍越慢
 while(j<BEAT.length&&BEAT[j]<t)j++;const g=j?BEAT[j]-BEAT[j-1]:.62,x=clamp((BEAT[j]-t)/g,0,1.6),s=(1+(PD.length>3?.34:.60)*x).toFixed(3),o=(x>1.2?0:1-.55*x).toFixed(2);for(const q of PD){q.r.style.transform='scale('+s+')';q.r.style.opacity=o}}
 if(mode==='row'||mode==='fin'){const d=Math.min(LEN,RW.d),k=mode+Math.floor(d)+'|'+Math.floor(Math.max(0,RW.t)*10);if(k!==hk){hk=k;const w=100*d/LEN;$('pgA').style.transform='translateX('+w+'cqw)';$('pgF').style.transform='scaleX('+(w/100)+')';if(mode==='row')txt('hdT',Math.floor(d)+' 米　'+Math.max(0,RW.t).toFixed(1)+' 秒');const pr=RW.gh&&mode==='row'&&RW.t>.8;$('gap').className=pr?'on'+(A.gapz<0?' g':''):'';if(RW.gh){$('pgB').style.transform='translateX('+Math.min(100,100*Math.max(0,distAt(RW.gh,Math.max(0,RW.t)))/LEN)+'cqw)';if(pr)txt('gap',Math.abs(A.gapz)<.25?'并排！':(A.gapz<0?'领先 ':'落后 ')+Math.abs(A.gapz).toFixed(1)+' 米')}}}
 if(mode==='board'){const k='b'+(A.hold*40|0);if(k!==hk){hk=k;$('pads').style.setProperty('--h',clamp(A.hold/.5).toFixed(2))}}}
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();hudStep();pace(raw)}}
// —— 手指：一个人一块鼓面；照手指碰到的那一刻算 ——
const whenOf=e=>{const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<1500?t:n},FG=new Map();
const padAt=(x,y)=>{if(!PD.length)return-1;const r=$('pads').getBoundingClientRect();if(y<r.top-innerHeight*.10)return-1;let b=-1,m=1e9;PD.forEach((q,i)=>{const z=q.b.getBoundingClientRect(),d=Math.abs(x-(z.left+z.width/2));if(d<m){m=d;b=i}});return b};
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;if(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.panel a'))return;
 if(['board','count','row'].includes(mode)){const i=padAt(e.clientX,e.clientY);if(i>=0){if(e.cancelable)e.preventDefault();try{e.target.releasePointerCapture&&e.target.hasPointerCapture(e.pointerId)&&e.target.releasePointerCapture(e.pointerId)}catch(z){}FG.set(e.pointerId,i);tapPad(i,whenOf(e))}return}
 if(e.target!==cv||busy)return;if(mode==='win'&&A.wt>.5)toFlipCut();else if(mode==='flip'&&A.wt>.5)toList()});
for(const k of['pointerup','pointercancel'])addEventListener(k,e=>{if(FG.has(e.pointerId)){const i=FG.get(e.pointerId);FG.delete(e.pointerId);if(![...FG.values()].includes(i))liftPad(i)}});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||ROW.includes(mode)&&!(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.sheet'))||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof LSnd!=='undefined'?new LSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;A.lk=NOW+350;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();if(!busy)goHome(true)};
const KEYS={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Digit5:4,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3,Numpad5:4,Space:0};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.repeat||!(e.code in KEYS)||e.target.tagName==='INPUT')return;if(['board','count','row'].includes(mode)){const i=KEYS[e.code];if(i<PD.length){e.preventDefault();audioOn();tapPad(i,whenOf(e))}}});
addEventListener('keyup',e=>{if(e.code in KEYS)liftPad(KEYS[e.code])});
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：划到一半的那一趟重新来
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();FG.clear();if(document.hidden){save();if(mode==='count'||mode==='row'){sfx.beatStop();ui.hide();toBoard();toast('刚才切出去了，这一趟重新划')}else if(mode==='board')RW.dn.fill(0),PD.forEach((_,i)=>ui.dn(i,0))}});
function warm(){fresh();mode='win';BT.forEach((b,i)=>{b.on=true;b.x=i?1.4:-1.4;seat(b,[i,i+1,i+2])});GT.on=true;GT.z=6;V.wt=[.6,1,.1];LF.fw=.3;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,2,3],[1,1,1],.1);for(let j=0;j<6;j++)emit({k:j,x:0,y:1,z:3,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});measure();camTo(shotOf(),0);stepG(.02);draw();draw();fresh();mode='boot';CM.k=null}
const PIC=[];
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['yl','fc']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 {const t=$('stp'),m=$('tm'),q=$('qi'),c=$('cnt'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});pic(t.firstElementChild,'yl','');t.className='on w';m.firstElementChild.textContent='31.42 秒';m.className='on g';q.firstElementChild.textContent='齐！';q.className='on';c.textContent='3';c.className='on';const d=el('div','acts');d.append(btn('换人数','',()=>{}));p.append(btn('看谁赢','pri',()=>{}),d);await fr();await fr();t.className=m.className=q.className=c.className='';p.replaceChildren()}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
