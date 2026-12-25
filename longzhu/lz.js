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
// ===== 画面：金龙、龙珠、龙眼、长须、雾、金屑 =====
// 光的道理（《山海经》的烛龙）：睡着是黑夜，只有龙珠的白光和头顶一道冷月光；醒来是白昼，满天金光
const NP=12,JP=[0,-.10,-.85];
const ENV=`
uniform float uDay,uMoon;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.50*g.x*g.x)*(1.-.72*g.y*g.y);}
vec3 envN(vec3 d,float f){float up=d.y;vec3 L=mix(vec3(.0040,.0034,.0032),vec3(.030,.030,.032),smoothstep(-.6,1.,up));
 L+=vec3(1.,.90,.76)*1.12*bx(d,normalize(vec3(.12,.93,-.30)),vec3(1.,0.,0.),vec2(.70,.42),.14+f);
 L+=vec3(.92,.90,.88)*.34*bx(d,normalize(vec3(-.12,.60,.80)),vec3(1.,0.,0.),vec2(.95,.12),.12+f);
 L+=vec3(1.,.66,.32)*.95*bx(d,normalize(vec3(-.95,.10,.26)),normalize(vec3(.26,0.,.96)),vec2(.17,1.0),.10+f);
 L+=vec3(1.,.66,.32)*.60*bx(d,normalize(vec3(.95,.04,.20)),normalize(vec3(-.20,0.,.97)),vec2(.12,.8),.10+f);
 L+=vec3(.42,.60,.95)*.26*bx(d,normalize(vec3(0.,.30,-1.)),vec3(1.,0.,0.),vec2(1.2,.35),.25+f);
 L+=vec3(1.,.70,.40)*.070*bx(d,normalize(vec3(0.,-.10,1.)),vec3(1.,0.,0.),vec2(1.0,.75),.40+f);
 return L;}
vec3 envD(vec3 d,float f){float up=d.y;vec3 L=mix(vec3(.012,.0038,.0012),vec3(.150,.062,.016),smoothstep(-.5,1.,up-.35*d.z));
 L+=vec3(1.,.74,.38)*3.3*bx(d,normalize(vec3(-.12,.86,-.10)),vec3(1.,0.,0.),vec2(.80,.20),.06+f);
 L+=vec3(1.,.66,.28)*3.4*bx(d,normalize(vec3(.95,.26,-.10)),normalize(vec3(.10,0.,.99)),vec2(.13,.95),.05+f);
 L+=vec3(1.,.60,.24)*3.0*bx(d,normalize(vec3(-.95,.20,-.06)),normalize(vec3(-.06,0.,.99)),vec2(.11,.9),.05+f);
 L+=vec3(1.,.82,.55)*.85*bx(d,normalize(vec3(-.30,.52,.80)),normalize(vec3(.93,0.,.35)),vec2(.34,.085),.05+f);
 L+=vec3(1.,.36,.10)*.9*bx(d,normalize(vec3(0.,-.60,.80)),vec3(1.,0.,0.),vec2(.9,.10),.07+f);
 return L;}
vec3 env(vec3 d,float f){return mix(envN(d,f)*uMoon,envD(d,f),uDay);}`;
// 十二颗龙珠照在龙身上的光：在顶点上算（网格够密），拿走一颗就真的暗一点
const PLV=`uniform vec4 uPl[12];uniform vec3 uPc;uniform vec4 uTh;
void pearls(vec3 w,vec3 n,float vis,out vec4 L){vec3 D=vec3(0.);float E=0.;for(int i=0;i<12;i++){vec3 d=uPl[i].xyz-w;float r2=dot(d,d)+.012;float a=uPl[i].w/(r2*(1.+r2*.55));vec3 l=d*inversesqrt(r2);D+=l*a;E+=a*max(dot(n,l)*.82+.18,0.);}
 L=vec4(D,E)*vis;}`;
const VM=HEAD+`in vec3 aP;in vec2 aN;in vec4 aC;in vec4 aD;uniform mat4 uVP,uM,uSM;uniform vec3 uB0,uB1;uniform float uT,uSway,uFlare,uMir;uniform vec3 uNo;
`+PLV+`
uniform vec4 uEy[2];
out vec3 vL,vW,vN,vS;out vec4 vC,vPL;out vec3 vTh;
void main(){vec3 p=mix(uB0,uB1,aP);vTh.z=smoothstep(.0,.12,aD.x);vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);n=normalize(n);
 vL=p;float sw=aD.x*uSway;p+=vec3(sin(uT*1.3+p.y*2.1+p.z*1.7)*.9,cos(uT*1.05+p.x*2.3)*.6,sin(uT*.9+p.y*1.9))*sw*.075;
 if(uFlare!=0.){for(int k=0;k<2;k++){vec3 q=p-vec3(k==0?uNo.x:-uNo.x,uNo.yz);p+=n*uFlare*.034*exp(-dot(q,q)*26.);}}
 p.x*=uMir;n.x*=uMir;vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*n;vC=vec4(aC.x,aC.y*2.-1.004,aC.z,aD.y);vec4 s=uSM*w;vS=s.xyz*.5+.5;
 pearls(vW,normalize(vN),aD.y,vPL);vec3 t=uTh.xyz-vW;float r2=dot(t,t)+.05;vTh.x=uTh.w/(r2)*max(dot(normalize(vN),t*inversesqrt(r2))*.6+.4,0.);vTh.y=0.;for(int k=0;k<2;k++){vec3 e=uEy[k].xyz-vW;float q2=dot(e,e)+.03;vTh.y+=uEy[k].w/(q2*(1.+q2*1.6))*max(dot(normalize(vN),e*inversesqrt(q2))*.75+.25,0.);}gl_Position=uVP*w;}`;
const FM=HEAD+ENV+`
in vec3 vL,vW,vN,vS;in vec4 vC,vPL;in vec3 vTh;out vec4 o;
uniform vec3 uCam,uKey,uKeyC,uPc;uniform vec4 uHl;uniform sampler2D uNz;uniform sampler2DShadow uSh;uniform float uMat,uNoSh,uDim,uFogZ,uGlowE,uAE;
float shadow(vec3 n){if(uNoSh>.5)return 1.;vec3 p=vS;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.)return 1.;p.z-=.0022+.004*(1.-max(dot(n,uKey),0.));float s=0.;vec2 e=vec2(1./1024.);
 s+=texture(uSh,p);s+=texture(uSh,p+vec3(e.x*1.7,e.y*.6,0.));s+=texture(uSh,p+vec3(-e.x*.6,e.y*1.7,0.));s+=texture(uSh,p+vec3(-e.x*1.7,-e.y*.6,0.));s+=texture(uSh,p+vec3(e.x*.6,-e.y*1.7,0.));return s*.2;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);float ao=vC.x*vC.x*.35+vC.x*.65,cv=vC.y;
 vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 q1=tri(vL*1.9,aw)-.5,q2=tri(vL*6.3+.37,aw)-.5;
 float m=uMat;vec3 alb=vec3(0.),F0=vec3(.045);float ro=.3,met=0.,trans=0.,bump=.0;
 if(m<1.5){met=1.;bump=(m<.5?.030:.035)*(1.-vTh.z);ro=(m<.5?.25:.34)+q1.z*.07+.10*vTh.z;
  vec3 g=m<.5?vec3(1.,.705,.285):vec3(.93,.52,.17);
  float gr=smoothstep(-.02,-.42,cv),ed=smoothstep(.04,.5,cv);
  F0=g*mix(1.,.16,gr);F0=mix(F0,F0*vec3(.72,.55,.42),gr);F0=mix(F0,vec3(1.,.80,.42),ed*.55);ro=mix(ro,.52,gr);ro=mix(ro,.15,ed*.7);}
 else if(m<2.5){float r=clamp(ao*1.2,0.,1.);alb=mix(vec3(.50,.36,.17),vec3(.86,.80,.66),r);alb*=.9+.2*q2.x;ro=.20+q1.z*.1;F0=vec3(.055);trans=.55;bump=.03;}
 else if(m<3.5){alb=vec3(.115,.0095,.0075)*(1.2+.6*q1.x);ro=.20;F0=vec3(.05);trans=.12;bump=.04;}
 else{alb=vec3(.215,.020,.014)*(.80+.6*q2.x);ro=.21+q1.z*.05;F0=vec3(.045);trans=.22;bump=.045;}
 {vec3 dx=dFdx(N),dy=dFdy(N);float kr=min(.55*(dot(dx,dx)+dot(dy,dy)),.20);ro=pow(ro*ro*ro*ro+kr,.25);}
 N=normalize(N+(q1*.6+q2*.75)*bump*2.);
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(N);vec3 Rf=reflect(-V,N),H=normalize(V+uKey);
 // 环境反射
 float fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*fr;float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);so*=mix(1.,smoothstep(-.6,.35,Rf.y+ao*.9),.6);
 vec3 col=F*env(Rf,ro*.62)*so*(m>2.5?mix(.55,.22,uDay):1.);
 vec3 irr=mix(mix(vec3(.004,.004,.005),vec3(.020,.024,.030),N.y*.5+.5)*uMoon,mix(vec3(.06,.022,.007),vec3(.27,.145,.052),N.y*.5+.5),uDay)*ao;
 col+=alb*irr*(m>1.5&&m<2.5?mix(vec3(9.,7.2,4.9),vec3(1.9,2.7,4.3),uDay):vec3(1.));
 // 主光（夜里是月光，白昼是金光）
 float a2=ro*ro;a2*=a2;float nh=max(dot(N,H),0.),dn=nh*nh*(a2-1.)+1.;float D=min(a2/(3.1416*dn*dn),40.);
 col+=uKeyC*nl*sh*(alb*.32+F*D*.25/(nv*.75+.25))*mix(ao,1.,.5);
 // 龙珠的光：一大片柔光 + 朝着光来的方向的亮面
 float E=vPL.w,Dl=length(vPL.xyz);vec3 Ld=vPL.xyz/(Dl+1e-4);float pn=dot(N,Ld);vec3 Hp=normalize(V+Ld);float ph=max(dot(N,Hp),0.);
 vec3 diff=met>.5?F0*.50:alb;float occ=mix(ao,1.,.45);
 float nm=max(pn*(1.-trans*.5)+trans*.5,0.);
 col+=uPc*occ*(diff*(E*.45+Dl*nm*.55)+F0*Dl*(pow(ph,met>.5?22.:46.)*(met>.5?1.9:2.6))*smoothstep(-.1,.3,pn));
 if(trans>0.)col+=uPc*alb*trans*Dl*.35*smoothstep(1.,.2,vC.x);
 // 手里拿着的那一颗：逐点算，移动的时候牙齿、嘴唇的光跟着走
 if(uHl.w>.001){vec3 d=uHl.xyz-vW;float r2=dot(d,d)+.02;vec3 l=d*inversesqrt(r2);float a=uHl.w/(r2*(1.+r2*.5));float n1=dot(N,l);vec3 Hh=normalize(V+l);col+=uPc*a*(diff*max(n1*.85+.15,0.)*occ+F0*pow(max(dot(N,Hh),0.),met>.5?26.:60.)*2.2*smoothstep(0.,.25,n1)*occ);}
 // 嘴越往里越黑，舌根和喉咙口沉进去
 float dp=m<2.5?1.:m>3.5?smoothstep(.10,1.02,vL.z):smoothstep(-.55,.95,vL.z);col*=mix(1.,dp,.93);
 // 喉咙里的火
 col+=vec3(1.,.36,.08)*vTh.x*(diff*.9+F0*.5)*mix(ao,1.,.35)*mix(1.,dp,.86)+vec3(1.,.50,.11)*vTh.y*(diff*.8+F0*.45)*ao;
 // 洞里的雾：越往后越沉进黑里
 float fz=smoothstep(uFogZ,uFogZ-2.6,vW.z);vec3 fog=mix(vec3(.0016,.0019,.0026)*uMoon,vec3(.040,.0125,.0028),uDay);col=mix(col,fog,fz*mix(.95,.80,uDay));
 o=vec4(col*uDim,1.);}`;
const VS=HEAD+`in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uB0,uB1;uniform float uMir;void main(){vec3 p=mix(uB0,uB1,aP);p.x*=uMir;gl_Position=uVP*uM*vec4(p,1.);}`,FS=HEAD+`void main(){}`;
// —— 龙珠：里面有云在动的发光玉球 ——
const VB=HEAD+`in vec3 aP;in vec4 aD,aE,aF;uniform mat4 uVP;out vec3 vN,vW;out vec4 vA;out vec3 vC;void main(){vN=aP;vec3 w=aP*aD.w+aD.xyz;vW=w;vA=aE;vC=aF.xyz;gl_Position=uVP*vec4(w,1.);}`;
const FB=HEAD+ENV+NOI+`in vec3 vN,vW;in vec4 vA;in vec3 vC;out vec4 o;uniform vec3 uCam;uniform float uT;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);float nv=max(dot(N,V),0.);float I=vA.x,sd=vA.y,dk=vA.z,ck=vA.w;
 // 往里折进去一点再取云，看起来是在珠子里面，不是贴在皮上
 vec3 r=refract(-V,N,.72);vec3 q=N*.62+r*.85;float t=uT*.11+sd*17.;float s=sin(t),c=cos(t);q.xz=mat2(c,s,-s,c)*q.xz;
 float n=fbm(q.xy*1.8+sd*31.)*.6+fbm(q.yz*2.6-sd*13.)*.4;float v=smoothstep(.32,.68,n),v2=smoothstep(.48,.72,fbm(q.zx*3.3+sd*7.));
 // 光藏在珠心：中间暖白最亮，往外一圈圈变深，变成青玉色，最边上薄的一圈又透一点光
 vec3 vx=normalize(cross(vec3(0.,1.,0.),V)),vy=cross(V,vx);vec2 cq=vec2(dot(N,vx),dot(N,vy))-vec2(.12*sin(sd*40.),-.18+.08*cos(sd*23.));float dc=dot(cq,cq)*(1.+.5*(v-.5)),core=exp(-dc*5.6),halo=exp(-dc*2.1),rim=pow(1.-nv,2.6);
 float gk=clamp((vC.x-vC.z)*1.5,0.,1.);vec3 deep=mix(vC*vec3(.010,.040,.044),vec3(.120,.040,.004),gk),mid=mix(vC*vec3(.115,.235,.215),vec3(.60,.27,.040),gk),hot=vC*vec3(1.95,1.48,.88);
 vec3 body=mix(deep,mid,halo*(.55+.65*v));body=mix(body,hot,clamp(core*(.62+.55*v),0.,1.));body*=1.-.42*v2*(1.-core);body+=mix(vC*vec3(.050,.125,.122),vec3(.42,.20,.035),gk)*rim;body*=I;
 // 珠光：斜着看有一点点粉、绿
 vec3 ir=.5+.5*cos(6.2831*(nv*1.25+vec3(.0,.33,.67)+n*.35));body*=mix(vec3(1.),.70+.60*ir,.34*(1.-core));
 vec3 base=mix(vec3(.52,.55,.50),ir,.22*(1.-uDay))*mix(vec3(.010*uMoon),vec3(1.30,.90,.54)*(.03+.92*pow(max(dot(N,normalize(vec3(-.30,.74,.50)))*.5+.5,0.),3.4))+vec3(.42,.050,.022)*pow(.5-.5*N.y,2.),uDay);
 float fr=.04+.96*pow(1.-nv,5.);vec3 Rf=reflect(-V,N);vec3 col=body+base*(N.y*.38+.62)*(1.-dk)+env(Rf,.03)*(fr*.9+.06);
 // 一点硬的高光，玻璃一样的皮；旁边再有一小片柔的，看得出是圆的
 vec3 H=normalize(V+normalize(vec3(-.40,.78,.48)));float hn=max(dot(N,H),0.);col+=vec3(1.,.98,.94)*(pow(hn,420.)*(1.6*uMoon+1.8*uDay)+pow(hn,38.)*(.085*uMoon+.10*uDay))*(1.-dk*.6);
 col*=1.-dk*.90;
 // 惊醒那一颗：整颗裂开，光从裂缝里灭掉
 if(ck>0.){vec2 a=vec2(atan(N.x,N.z)*1.6,N.y*2.6)+sd;float e=abs(fbm(a*1.7)-.5);col=mix(col,vec3(1.,.42,.10)*2.2*ck,smoothstep(.035,.0,e)*ck);}
 o=vec4(col,1.);}`;
// —— 龙眼：竖瞳、金色虹膜、湿亮的角膜 ——
const FE=HEAD+ENV+NOI+`in vec3 vN,vW;in vec4 vA;in vec3 vC;out vec4 o;uniform vec3 uCam,uKey,uKeyC;uniform mat3 uLook;uniform float uE,uPup,uT,uSide;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);float nv=max(dot(N,V),0.);
 // 角膜在前面，虹膜沉在里面：用折射后的方向去取
 vec3 r=refract(-V,N,.75);vec3 q=normalize(N*.86+r*-.10);vec3 e=transpose(uLook)*q;float a=atan(e.x,e.y),d=length(e.xy);float fz=e.z;
 float R0=.74;vec2 p=e.xy;float w=mix(.055,.30,uPup);float sl=length(vec2(p.x/w,p.y/.60));float pu=smoothstep(1.06,.88,sl);
 float k=clamp(d/R0,0.,1.);float fi=vn(vec2(a*17.,d*3.+2.))*.55+vn(vec2(a*46.,d*7.))*.45;float fi2=vn(vec2(a*9.+4.,d*13.));
 vec3 ir=mix(vec3(1.,.80,.28),vec3(.86,.30,.035),smoothstep(.28,1.,k));ir*=.42+.95*fi;ir=mix(ir,vec3(1.,.90,.50),smoothstep(.55,.15,abs(sl-1.25))*.75);ir*=.75+.5*fi2;
 float lim=smoothstep(.80,1.02,k);ir*=1.-lim*.9;
 vec3 scl=mix(vec3(.30,.13,.035),vec3(.055,.018,.006),smoothstep(.70,1.,d));float vs=smoothstep(.60,.68,fbm(vec2(a*5.,d*9.)));scl=mix(scl,vec3(.26,.02,.01),vs*.55);
 float inI=smoothstep(R0+.012,R0-.012,d)*step(0.,fz);vec3 c=mix(scl,ir,inI);c=mix(c,vec3(.004,.002,.001),pu*inI);
 float nl=max(dot(N,uKey),0.);vec3 lit=mix(vec3(.02,.022,.026),vec3(.42,.30,.16),uDay)*(N.y*.4+.6)+uKeyC*nl*.10;
 vec3 col=c*lit*1.4;
 // 自己发光：越靠近瞳孔越亮
 col+=c*inI*uE*mix(3.4,.7,smoothstep(.1,.95,k))*(1.-pu);
 float fr=.03+.97*pow(1.-nv,5.);col+=env(reflect(-V,N),.012)*(fr*.8+.045);
 vec3 H=normalize(V+normalize(vec3(-.35,.75,.55)));col+=vec3(1.,.93,.80)*pow(max(dot(N,H),0.),420.)*mix(.8,3.2,max(uDay,uE*.3));
 // 眼皮的影子
 col*=mix(1.,.35,smoothstep(.42,.95,N.y));o=vec4(col,1.);}`;
// —— 背景：黑洞、一道从上面斜下来的月光、远处一点一点的金光 ——
const FG=HEAD+NOI+`in vec2 u;out vec4 o;uniform float uDay,uMoon,uT,uAs,uDim;uniform vec2 uC;
void main(){vec2 p=(u-uC)*vec2(uAs,1.);float d=length(p*vec2(1.,.86));
 vec3 n=mix(vec3(.0040,.0050,.0068),vec3(.0010,.0009,.0010),smoothstep(.0,.62,d));
 float bx=p.x+(u.y-uC.y)*.10;float w=mix(.10,.34,smoothstep(1.,-.1,u.y));float sh=exp(-bx*bx/(w*w))*smoothstep(-.15,1.05,u.y);float f=fbm(vec2(p.x*6.+uT*.03,u.y*2.2-uT*.05));
 n+=vec3(.026,.036,.049)*sh*(.15+1.15*f*f*1.8);
 float r=fbm(p*3.1+7.);n+=vec3(.0055,.0042,.003)*smoothstep(.45,.75,r)*smoothstep(.1,.5,d);n*=uMoon;
 vec2 g=p*46.;vec2 id=floor(g);float h=h21(id+3.7);vec2 q=fract(g)-.5-(vec2(h21(id+9.1),h21(id+1.3))-.5)*.6;float tw=pow(.5+.5*sin(uT*(.6+h*1.7)+h*60.),6.);n+=vec3(1.,.62,.22)*step(.978,h)*smoothstep(.15,.0,length(q))*tw*.30*smoothstep(.75,.15,u.y+.25*sin(p.x*4.))*(.3+.7*uMoon);
 float a=atan(p.y,p.x);float ry=vn(vec2(a*7.+uT*.2,uT*.25))*.6+vn(vec2(a*17.-uT*.3,4.))*.4;float rr=smoothstep(.36,.86,ry);
 vec3 y=mix(vec3(.62,.24,.055),vec3(.155,.045,.0072),smoothstep(.0,.26,d));y=mix(y,vec3(.010,.0026,.0007),smoothstep(.15,.70,d));y*=.28+1.75*rr*smoothstep(.03,.30,d);
 o=vec4(mix(n,y,uDay)*uDim,1.);}`;
// —— 小东西：k 0 光点 1 金箔 2 雾 3 火花（顺着飞的方向拉长） 4 碎片 ——
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF;uniform mat4 uVP;uniform float uAs;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aF.z,aD.w);vec4 q=uVP*vec4(aD.xyz,1.);vec2 e=u;float t=aF.w;
 if(t>.5&&t<1.5||t>3.5)e.y*=abs(cos(aF.y))*.8+.08;if(t>2.5&&t<3.5){e.x*=aF.y;}float s=sin(aF.x),co=cos(aF.x);e=mat2(co,s,-s,co)*e;q.xy+=e*aD.w*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x;float d=dot(u,u);
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5){o=vec4(c.rgb*c.a,c.a);}
 else if(t<2.5){float n=texture(uNz,u*.23+k.y).w*.62+texture(uNz,u*.51-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.22*(1.-d))*c.a;o=vec4(c.rgb*a,a*.55);}
 else if(t<3.5){float a=exp(-u.y*u.y*7.)*smoothstep(1.,.2,abs(u.x));o=vec4(c.rgb*c.a*a,0.);}
 else{vec2 q=u;q.x+=.35*q.y;float e=max(max(q.y*.9+abs(q.x)*(1.1+.5*sin(k.y*7.)),-q.y*(1.3+.4*sin(k.y*3.))),abs(q.x+.2*sin(k.y*5.))*1.25);if(e>.86)discard;float l=.45+.55*smoothstep(-.7,.8,u.y-u.x*.6);o=vec4(c.rgb*l*c.a,c.a);}}`;
// —— 最后合成 ——
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uDay,uVig,uExp,uSat,uGr;uniform vec4 uE1,uE2,uWv;uniform vec2 uRc;uniform vec3 uRy;uniform sampler2D uCk;uniform vec4 uCr;uniform float uTop;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p),a=atan(p.y,p.x);float k=vn(vec2(a*5.+uT*.35,uT*.5))*.6+vn(vec2(a*13.-uT*.6,3.))*.4;k=pow(smoothstep(.38,.95,k),1.7);return e.z*(k*.46*exp(-d*e.w*1.7)+.26*exp(-d*e.w*5.2))*smoothstep(.0,.06,d+.015);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.085;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.;}float cb=0.,cd=0.,ct=0.;if(uCr.x>.002){float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.085*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
 if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;c+=uRy*(rays(uE1)+rays(uE2));
 vec2 q=(u-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.28,1.0,length(q));c*=(1.-uVig*v)*(1.-uTop*smoothstep(.66,.97,u0.y))*uExp;
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=aces(c);c=pow(c,vec3(1./2.2));
 c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*mix(vec3(.05,.065,.085),vec3(.34,.235,.11),uDay);c*=1.-.72*cd;c+=cb*mix(vec3(.30,.36,.44),vec3(1.,.86,.60),uDay)*mix(.42,.92,uDay)*(1.-.5*c);
 c=mix(c,c*c*(3.-2.*c),.16);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
// 细纹：开机时算一次，R G B 高低起伏，A 云雾；四边接得起来
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

// —— 模型档 ——
const DR={ok:false,P:{},slots:[],eye:{c:[.58,.92,.42],r:.24},jaw:{pivot:JP,play:.7,max:.95},nostril:[.2,.62,1.2],whisker:[[.45,.35,1.15],[1,.2,.4]]};
function upDragon({b,D0},L){for(const q of L){const o={mat:q.mat,b0:q.bmin,b1:q.bmax,pv:q.pivot||[0,0,0],n:q.ni,it:q.it==='u32'?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,vao:gl.createVertexArray()};gl.bindVertexArray(o.vao);const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(b,D0+q.vo,q.nv*12),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,true,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.BYTE,true,12,6);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.UNSIGNED_BYTE,true,12,8);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.UNSIGNED_BYTE,true,12,10);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(b,D0+q.io,q.ni*(q.it==='u32'?4:2)),gl.STATIC_DRAW);gl.bindVertexArray(null);DR.P[q.name]=o}}
async function loadDragon(on){const Z=await getZ('./dragon-v2',on),H=Z.H;upDragon(Z,H.lite);DR.slots=H.slots;for(const k of['eye','jaw','nostril','whisker'])if(H[k])DR[k]=H[k];DR.ok=true;return laterZ([[Z],()=>upDragon(Z,H.parts)])}
// —— 程序画的模型：球、长须、身体 ——
function fMesh(v,i,sz){const g={vao:gl.createVertexArray(),vb:gl.createBuffer(),n:i.length};gl.bindVertexArray(g.vao);gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,sz*4,0);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(i),gl.STATIC_DRAW);return g}
function sphere(a,b){const v=[],i=[];for(let y=0;y<=b;y++)for(let x=0;x<=a;x++){const t=y/b*PI,p=x/a*TAU;v.push(Math.sin(t)*Math.sin(p),Math.cos(t),Math.sin(t)*Math.cos(p))}for(let y=0;y<b;y++)for(let x=0;x<a;x++){const k=y*(a+1)+x;i.push(k,k+a+1,k+1,k+1,k+a+1,k+a+2)}return fMesh(v,i,3)}
// 长须、身体共用一种管子：每点 位置3 法线3 沿长度 绕一圈 粗细
const VTB=HEAD+`in vec3 aP;in vec3 aN;in vec3 aC;uniform mat4 uVP,uM;`+PLV+`out vec3 vW,vN,vC;out vec4 vPL;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;vC=aC;pearls(vW,normalize(vN),.55,vPL);gl_Position=uVP*w;}`;
const FTB=HEAD+ENV+NOI+`in vec3 vW,vN,vC;in vec4 vPL;out vec4 o;uniform vec3 uCam,uKey,uKeyC,uPc;uniform vec4 uHl;uniform float uBody,uDim,uFogZ,uT;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vW);float ro=.24,ao=1.;vec3 F0=vec3(1.,.70,.28);
 if(uBody>.5){const float NA=18.;vec2 q=vec2(vC.x*uBody,vC.y*NA);float row=floor(q.x);
  // 一片一片叠着的龙鳞：半圆的边、中间一道脊，后一排压在前一排下面
  vec2 g=vec2(0.);float ed=1.;for(int k=0;k<2;k++){float r=row-float(k);vec2 z=vec2(q.x-r,fract(vC.y*NA+.5*mod(r,2.))-.5);float d=length(vec2(z.x*.84,z.y*1.36));if(d<.98){g=vec2(z.x*.8,z.y);ed=d;break;}}
  vec3 up=normalize(cross(N,vec3(0.,0.,1.))+1e-4),sd=cross(up,N);float keel=exp(-g.y*g.y*190.);N=normalize(N+up*(g.y*1.15-sign(g.y)*keel*.34)*(1.-.35*ed)+sd*(g.x-.42)*.62);
  float rim=smoothstep(.70,.80,ed)*smoothstep(.97,.88,ed);ao=mix(1.,.05,smoothstep(.84,.98,ed))*mix(.55,1.,smoothstep(.0,.55,g.x));ro=mix(.27,.17,rim);F0=mix(vec3(.86,.50,.155),vec3(1.,.80,.40),max(rim,keel*.6));}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.);vec3 Rf=reflect(-V,N),H=normalize(V+uKey);float fr=pow(1.-nv,5.);vec3 F=F0+(1.-F0)*fr*.6;
 vec3 col=F*env(Rf,ro*.62)*ao;float a2=ro*ro;a2*=a2;float nh=max(dot(N,H),0.),dn=nh*nh*(a2-1.)+1.;col+=uKeyC*nl*F*min(a2/(3.1416*dn*dn),40.)*.25*ao;
 float E=vPL.w,Dl=length(vPL.xyz);vec3 Ld=vPL.xyz/(Dl+1e-4);if(uBody<.1)col+=uPc*F0*(E*.35+Dl*pow(max(dot(N,normalize(V+Ld)),0.),24.)*1.4);
 float fz=smoothstep(uFogZ,uFogZ-(uBody>.1?4.2:2.6),vW.z);vec3 fog=mix(vec3(.0016,.0019,.0026)*uMoon,vec3(.034,.0105,.0024),uDay);col=mix(col,fog,fz*mix(.97,.88,uDay));o=vec4(col*uDim,1.);}`;
const WN=44,WS=8,WV=new Float32Array(2*(WN+1)*(WS+1)*9);
function tubeIdx(n,s,k,off=0,out=[]){for(let j=0;j<k;j++)for(let i=0;i<n;i++)for(let c=0;c<s;c++){const a=off+j*(n+1)*(s+1)+i*(s+1)+c,b=a+s+1;out.push(a,b,a+1,a+1,b,b+1)}return out}
function tubeVAO(vb,idx){const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);[[0,0],[1,12],[2,24]].forEach(([l,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,36,o)});const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);gl.bindVertexArray(null);return vao}
// 沿着一串点做管子：C 点，rad(t) 粗细
function tube(out,o,C,n,s,rad,len){let U=[0,1,0];for(let i=0;i<=n;i++){const p=C[i],a=C[Math.max(0,i-1)],b=C[Math.min(n,i+1)],T=V3.nz(V3.sub(b,a));let S=V3.x(T,U);if(V3.len(S)<1e-3)S=V3.x(T,[1,0,0]);S=V3.nz(S);U=V3.nz(V3.x(S,T));const r=rad(i/n);for(let c=0;c<=s;c++){const t=c/s*TAU,x=Math.cos(t),y=Math.sin(t);for(let k=0;k<3;k++){const nn=S[k]*x+U[k]*y;out[o+k]=p[k]+nn*r;out[o+3+k]=nn}out[o+6]=len?len[i]:i/n;out[o+7]=c/s;out[o+8]=r;o+=9}}return o}
// 背上一排火焰一样往后倒的鳍
function fins(C,L,rad){const n=C.length-1,F=[];let U=[0,1,0];for(let i=0;i<=n;i++){const T=V3.nz(V3.sub(C[Math.min(n,i+1)],C[Math.max(0,i-1)]));let S=V3.nz(V3.x(T,U));U=V3.nz(V3.x(S,T));F.push([T,S,U])}
 const v=[],ix=[],K=7;let at=.5,m=0;for(let i=1;i<=n;i++)while(at<L[i]){const k=(at-L[i-1])/(L[i]-L[i-1]),p=V3.mix(C[i-1],C[i],k),[T,S,U]=F[i],r=rad(i/n),big=m%2?.72:1,h=r*.62*big,l=r*.30*big,b0=v.length/9;
  for(let j=0;j<=K;j++){const q=j/K,w=Math.pow(1-q,.72)*(1+.25*Math.sin(q*PI)),c=V3.add(V3.add(p,U,r*.93+h*q),T,h*(.15*q+.85*Math.pow(q,1.9)));for(let e=0;e<4;e++){const a=e*PI/2,x=Math.cos(a),y=Math.sin(a),P=V3.add(V3.add(c,T,l*w*x),S,r*.055*w*y),N=V3.nz(V3.add(V3.add([0,0,0],T,x*.8),S,y*1.4));v.push(...P,...N,at,.25,r)}}
  for(let j=0;j<K;j++)for(let e=0;e<4;e++){const a=b0+j*4+e,b=b0+j*4+(e+1)%4;ix.push(a,b,a+4,b,b+4,a+4)}at+=r*.42;m++}
 const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);G.fn=ix.length;G.fv=tubeVAO(vb,ix)}
// —— 开机 ——
const SW=1024,MAXP=360,PA=new Float32Array(MAXP*12),BL=new Float32Array(26*12);
async function glStart(on){if(!glBase())return false;
 G.pm=prog(VM,FM);G.ps=prog(VS,FS);G.pb=prog(VB,FB);G.pe=prog(VB,FE);G.pg=prog(VQ,FG);G.pp=prog(VP,FP);G.pc=prog(VQ,FC);G.pt=prog(VTB,FTB);
 // 细纹
 const NS=512;G.nz=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.nz);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,NS,NS);const f=fboT(G.nz),pn=prog(VQ,FN);gl.viewport(0,0,NS,NS);gl.useProgram(pn.p);quad();gl.deleteFramebuffer(f);gl.deleteProgram(pn.p);gl.bindTexture(gl.TEXTURE_2D,G.nz);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);
 // 影子
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SW,SW);for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 // 珠子、眼睛：同一颗球画很多次
 G.sph=sphere(40,26);gl.bindVertexArray(G.sph.vao);G.blb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.blb);gl.bufferData(gl.ARRAY_BUFFER,BL.byteLength,gl.DYNAMIC_DRAW);[[3,0],[4,16],[5,32]].forEach(([l,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o);gl.vertexAttribDivisor(l,1)});
 // 粒子
 G.pv=gl.createVertexArray();gl.bindVertexArray(G.pv);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);[[3,0],[4,16],[5,32]].forEach(([l,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o);gl.vertexAttribDivisor(l,1)});
 // 长须
 G.wb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.wb);gl.bufferData(gl.ARRAY_BUFFER,WV.byteLength,gl.DYNAMIC_DRAW);const wi=tubeIdx(WN,WS,2);G.wn=wi.length;G.wv=tubeVAO(G.wb,wi);
 // 身体：在头后面盘一大圈
 {const n=220,s=26,C=[],L=[0];for(let i=0;i<=n;i++){const t=i/n;C.push(bodyAt(t))}for(let i=1;i<=n;i++)L.push(L[i-1]+V3.len(V3.sub(C[i],C[i-1])));const v=new Float32Array((n+1)*(s+1)*9);tube(v,0,C,n,s,t=>mix(.80,.50,ss(.10,1,t))*(1-.22*Math.exp(-t*26)),L);const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);const ix=tubeIdx(n,s,1);G.bn=ix.length;G.bv=tubeVAO(vb,ix);fins(C,L,t=>mix(.80,.50,ss(.10,1,t))*(1-.22*Math.exp(-t*26)))}
 gl.bindVertexArray(null);const fin=await loadDragon(on);await fin();G.ok=true;return true}
const BP=[[0,-.02,-.9],[0,.02,-1.55],[.22,.40,-2.45],[1.25,1.25,-3.3],[2.75,1.05,-4.1],[3.15,-.55,-4.7],[1.55,-1.75,-5.1],[-1.05,-1.70,-5.4],[-3.05,-.65,-5.7],[-3.25,1.05,-6.2],[-1.55,2.25,-6.9],[1.0,2.45,-7.7],[3.3,1.9,-8.6],[4.6,.4,-9.6]];
function bodyAt(t){const f=t*(BP.length-3),i=Math.min(BP.length-4,Math.floor(f)),k=f-i,q=[0,0,0];for(let c=0;c<3;c++){const a=BP[i][c],b=BP[i+1][c],d=BP[i+2][c],e=BP[i+3][c];q[c]=.5*(2*b+(d-a)*k+(2*a-5*b+4*d-e)*k*k+(3*b-a-3*d+e)*k*k*k)}return q}
// —— 粒子 ——
const PT=[];function emit(o){if(PT.length<MAXP)PT.push(Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,r2:0,w:0,w2:0,dr:1,g:0,gr:0,fi:.08,fo:.5,st:1},o))}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vy=p.vy*d-p.g*dt;p.vz*=d;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.r2+=p.w2*dt;p.s+=p.gr*dt}}
// —— 画一格 ——
// V：镜头和光；D：龙现在的姿势；PL：十二颗珠；HL：手上那颗
const V={eye:[0,1.15,5.6],tgt:[0,.15,.3],fov:.72,roll:0,sx:0,sy:0,t:0,day:0,dim:1,exp:1,bl:.085,wv:[.5,.5,0,0],ck:0,ckr:0,ckc:[.5,.5],top:0,eyL:0,vig:.62,rad:0,rc:[.5,.5],ca:0,sat:1,ray:0,rayC:[1,.66,.25],moon:1,fogZ:-.35,fire:0,sh:[0,0]};
const D={pos:[0,0,0],pitch:0,yaw:0,roll:0,jaw:.7,lid:0,lidL:0,eyeE:0,pup:.25,look:[0,.2,6],flare:0,sway:1,body:1,H:M4.I(),J:M4.I()};
const PL=Array.from({length:NP},(_,i)=>({on:true,p:[0,0,0],r:.115,I:1,sd:Math.random(),dk:0,ck:0,c:[.86,.95,1],dy:0})),HL={on:false,p:[0,0,0],r:.115,I:1,sd:0,dk:0,ck:0,c:[.86,.95,1]},XB=[];
const PCOL=[.80,.92,1.];
function pose(){const nk=[0,.1,-1.9];D.H=M4.chain(M4.T(nk[0]+D.pos[0],nk[1]+D.pos[1],nk[2]+D.pos[2]),M4.Y(D.yaw),M4.X(D.pitch),M4.Z(D.roll),M4.T(-nk[0],-nk[1],-nk[2]));const p=DR.jaw.pivot;D.J=M4.chain(D.H,M4.T(p[0],p[1],p[2]),M4.X(D.jaw));for(let i=0;i<NP;i++){const q=PL[i],s=DR.slots[i];if(q.on&&!q.free)q.p=M4.pt(D.J,[s[0],s[1]+q.dy,s[2]])}}
function whiskers(){const w=DR.whisker,t=V.t,k=D.flare;let o=0;for(const sd of[1,-1]){const a=w[0],d=V3.nz(w[1]),C=[];for(let i=0;i<=WN;i++){const q=i/WN,L=2.3*q;const sw=q*q*(.20+.10*k);C.push([sd*(a[0]+d[0]*L*(1-.35*q)+Math.sin(t*.8+q*4.2+sd)*sw+.10*Math.sin(q*7)*q),a[1]+d[1]*L+.62*Math.sin(q*2.7)-.95*q*q+Math.sin(t*1.05+q*5.1)*sw*.8,a[2]+d[2]*L*(1-q*.9)-.7*q*q+Math.cos(t*.7+q*3.7)*sw*.7])}o=tube(WV,o,C,WN,WS,q=>.034*Math.pow(1-q,.72)+.0035)}}
const PU=new Float32Array(48);
function draw(){resize();const W=cv.width,H=cv.height;pose();
 // 珠光
 let pc=0;for(let i=0;i<NP;i++){const q=PL[i],I=q.on?q.I*(1-q.dk):0;PU[i*4]=q.p[0];PU[i*4+1]=q.p[1];PU[i*4+2]=q.p[2];PU[i*4+3]=I*.046;pc+=I}
 const day=V.day,key=V3.nz(V3.mix([.16,.90,-.42],[-.22,.88,-.16],ss(0,.6,day))),kc=V3.mix([.34*V.moon,.47*V.moon,.66*V.moon],[3.5,2.1,.86],day);
 const SM=M4.mul(M4.ortho(2.15,.5,9),M4.look(V3.add([0,.1,0],key,4.5),[0,.1,0]));
 const parts=(p,sh)=>{const u=p.u;for(const n in DR.P){const o=DR.P[n];if(sh&&(n==='mane'||n==='palate'||n==='gum'))continue;let m=D.H;const lid=n==='lidU'||n==='lidD';if(n==='jaw'||n==='gum'||n==='tongue'||n==='teethL')m=D.J;
   gl.uniform3fv(u.uB0,o.b0);gl.uniform3fv(u.uB1,o.b1);if(!sh)gl.uniform1f(u.uMat,o.mat);gl.bindVertexArray(o.vao);
   if(lid){const e=DR.eye.c;for(const s of[1,-1]){const L=s>0?D.lid:D.lidL||D.lid;const x=DR.eye.axis||[1,0,0],a=L*(DR.eye.open||[-1.12,.52])[n==='lidU'?0:1];gl.uniformMatrix4fv(u.uM,false,M4.chain(D.H,M4.T(s*e[0],e[1],e[2]),M4.A(s>0?x:[x[0],-x[1],-x[2]],a)));gl.uniform1f(u.uMir,s);if(!sh)gl.uniform1f(u.uFlare,0);gl.drawElements(gl.TRIANGLES,o.n,o.it,0)}continue}
   gl.uniform1f(u.uMir,1);gl.uniformMatrix4fv(u.uM,false,m);if(!sh){gl.uniform1f(u.uFlare,n==='skull'?D.flare:0);gl.uniform1f(u.uSway,D.sway)}gl.drawElements(gl.TRIANGLES,o.n,o.it,0)}};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SW,SW);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(G.ps.p);gl.uniformMatrix4fv(G.ps.u.uVP,false,SM);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);parts(G.ps,true);gl.disable(gl.POLYGON_OFFSET_FILL)}
 const pr=M4.persp(V.fov,W/H,.12,60);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vp=M4.mul(pr,M4.look(V.eye,V.tgt,V.roll));V.vp=vp;
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);
 // 背景
 gl.disable(gl.DEPTH_TEST);gl.useProgram(G.pg.p);const gu=G.pg.u,hc=proj(M4.pt(D.H,[0,.8,-.4]));gl.uniform1f(gu.uDay,day);gl.uniform1f(gu.uT,V.t%900);gl.uniform1f(gu.uAs,W/H);gl.uniform1f(gu.uDim,V.dim);gl.uniform1f(gu.uMoon,V.moon);gl.uniform2f(gu.uC,hc[0],hc[1]);quad();gl.enable(gl.DEPTH_TEST);
 const th=M4.pt(D.H,[0,-.28,-1.0]);
 const com=p=>{const u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uPc&&gl.uniform3fv(u.uPc,PCOL);u.uPl&&gl.uniform4fv(u.uPl,PU);u.uHl&&gl.uniform4f(u.uHl,HL.p[0],HL.p[1],HL.p[2],HL.on?HL.I*(1-HL.dk)*.10:0);gl.uniform1f(u.uDay,day);u.uMoon&&gl.uniform1f(u.uMoon,V.moon);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uFogZ&&gl.uniform1f(u.uFogZ,V.fogZ);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uTh&&gl.uniform4f(u.uTh,th[0],th[1],th[2],V.fire)};
 // 龙头
 com(G.pm);const u=G.pm.u;gl.uniformMatrix4fv(u.uSM,false,SM);gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uNo&&gl.uniform3fv(u.uNo,DR.nostril);{const e=DR.eye.c,a=M4.pt(D.H,[e[0],e[1],e[2]+DR.eye.r*1.25]),b=M4.pt(D.H,[-e[0],e[1],e[2]+DR.eye.r*1.25]),k=D.eyeE*.10;gl.uniform4fv(u.uEy,[a[0],a[1],a[2],k*Math.min(1,D.lid*1.4),b[0],b[1],b[2],k*Math.min(1,(D.lidL||D.lid)*1.4)])}bindT(G.pm,'uNz',0,G.nz);bindT(G.pm,'uSh',1,G.st);parts(G.pm,false);
 // 长须、身体
 whiskers();gl.bindBuffer(gl.ARRAY_BUFFER,G.wb);gl.bufferSubData(gl.ARRAY_BUFFER,0,WV);com(G.pt);const tu=G.pt.u;gl.uniformMatrix4fv(tu.uM,false,D.H);gl.uniform1f(tu.uBody,0);gl.bindVertexArray(G.wv);gl.drawElements(gl.TRIANGLES,G.wn,gl.UNSIGNED_SHORT,0);
 if(D.body){const br=1+.012*Math.sin(V.t*1.35);gl.uniformMatrix4fv(tu.uM,false,M4.S(br));gl.uniform1f(tu.uBody,3.7);gl.bindVertexArray(G.bv);gl.drawElements(gl.TRIANGLES,G.bn,gl.UNSIGNED_SHORT,0);gl.uniform1f(tu.uBody,.25);gl.bindVertexArray(G.fv);gl.drawElements(gl.TRIANGLES,G.fn,gl.UNSIGNED_SHORT,0)}
 // 眼睛
 gl.bindVertexArray(G.sph.vao);const one=(o,q)=>{BL.set([q.p[0],q.p[1],q.p[2],q.r,q.I,q.sd,q.dk,q.ck,q.c[0],q.c[1],q.c[2],0],o*12)};
 if(D.lid>.01||D.lidL>.01){com(G.pe);const eu=G.pe.u;gl.uniform1f(eu.uE,D.eyeE);gl.uniform1f(eu.uPup,D.pup);let k=0;const e=DR.eye;for(const s of[1,-1]){const c=M4.pt(D.H,[s*e.c[0],e.c[1],e.c[2]]);const z=V3.nz(V3.sub(D.look,c)),x=V3.nz(V3.x([0,1,0],z)),y=V3.x(z,x);gl.uniformMatrix3fv(eu.uLook,false,new Float32Array([...x,...y,...z]));one(0,{p:c,r:e.r*.985,I:0,sd:s,dk:0,ck:0,c:[1,1,1]});gl.bindBuffer(gl.ARRAY_BUFFER,G.blb);gl.bufferSubData(gl.ARRAY_BUFFER,0,BL,0,12);gl.drawElementsInstanced(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0,1)}}
 // 龙珠
 {let k=0;for(const q of PL)if(q.on&&q.r>.001)one(k++,q);for(const q of XB)if(k<25)one(k++,q);const nk=k;if(HL.on)one(k++,HL);if(k){com(G.pb);gl.bindBuffer(gl.ARRAY_BUFFER,G.blb);gl.bufferSubData(gl.ARRAY_BUFFER,0,BL,0,k*12);gl.drawElementsInstanced(gl.TRIANGLES,G.sph.n,gl.UNSIGNED_SHORT,0,k)}}
 // 小东西
 if(PT.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);let i=0;for(const q of PT){if(q.l<0)continue;const f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo);const fl=q.k===1||q.k===4?.45+2.6*Math.pow(Math.abs(Math.sin(q.r2*1.3+q.r)),12):1;PA.set([q.x,q.y,q.z,q.s*2,q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.r,q.k===3?q.st:q.r2,q.r2,q.k],i*12);i++}gl.useProgram(G.pp.p);gl.uniformMatrix4fv(G.pp.u.uVP,false,vp);gl.uniform1f(G.pp.u.uAs,H/W);bindT(G.pp,'uNz',0,G.nz);gl.bindVertexArray(G.pv);gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,i*12);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,i);gl.depthMask(true);gl.disable(gl.BLEND)}
 resolveBloom(.85,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const E=s=>{const q=proj(M4.pt(D.H,[s*DR.eye.c[0],DR.eye.c[1],DR.eye.c[2]+DR.eye.r]));return q},e1=E(1),e2=E(-1);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/H);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uDay,day);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,.014);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,2.1);gl.uniform4f(c.uE2,e2[0],e2[1],V.ray,2.1);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);if(G.ck)bindT(G.pc,'uCk',2,G.ck);gl.uniform1f(c.uTop,V.top);gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);quad();gl.activeTexture(gl.TEXTURE0)}
// —— 玻璃裂痕：咬合那一下，手机屏幕像被牙咬裂。红、绿＝每一块玻璃把画面推歪多少，蓝＝裂缝 ——
function crack(y0=.5){const w=Math.min(1150,Math.round(G.cw*2.2)),h=Math.round(w*G.ch/G.cw),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),D0=Math.hypot(w,h),u=Math.min(w,h*.7);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';
 const ln=(p,q,wd,b,bend=.03)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+q[0])/2+R(-l,l),(p[1]+q[1])/2+R(-l,l));x.lineTo(q[0],q[1]);x.stroke()};
 // 一个牙尖顶出来的裂痕：直直的长裂缝往外跑，近的地方一圈圈断开，每一块歪的方向都不一样
 const web=(cx,cy,rad,n,r0,lw,K)=>{const V=[],a0=R(0,TAU);let a=a0;for(let i=0;i<n;i++){a=a0+(i+R(-.38,.38))/n*TAU;const c=[],dr=R(-.05,.05);c.L=i%3===0?1:R(.34,.95);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),q=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(q)*r,cy+Math.sin(q)*r])}V.push(c)}
  x.globalCompositeOperation='source-over';for(let i=0;i<n;i++){const A=V[i],B=V[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=7+106*Math.pow(f,1.7);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
  x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=V[i],B=V[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05);
    if(on&&k>1&&Math.random()<.34){const t=R(.25,.8),q=[mix(A[k][0],mix(A[k+1][0],B[k+1][0],t),R(.5,1)),mix(A[k][1],mix(A[k+1][1],B[k+1][1],t),R(.5,1))];ln(A[k],q,lw*.34,60+90*f)}}}
  // 牙尖顶到的那一点碎成粉
  const nb=Math.round(70+r0*2);for(let i=0;i<nb;i++){const q=R(0,TAU),r=r0*1.5*Math.pow(Math.random(),.75),p=[cx+Math.cos(q)*r,cy+Math.sin(q)*r],l=r0*R(.12,.5),z=R(0,TAU);ln(p,[p[0]+Math.cos(z)*l,p[1]+Math.sin(z)*l],lw*R(.3,.9),R(60,210)*(1-r/(r0*1.9)))}};
 const mx=w*R(.40,.60),my=h*(1-y0)+u*R(-.02,.02),sd=Math.random()<.5?1:-1;web(mx,my,D0*.86,16,u*.034,u*.0044,10);web(w*.5+sd*u*R(.30,.37),my+u*R(.05,.11),u*.46,9,u*.017,u*.0030,6);web(w*.5-sd*u*R(.29,.36),my-u*R(.07,.13),u*.52,10,u*.020,u*.0032,6);web(w*.5-sd*u*R(.06,.14),my+u*R(.17,.24),u*.28,8,u*.010,u*.0025,5);
 if(!G.ck)G.ck=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);V.ckc=[mx/w,1-my/h]}
function proj(p,m=V.vp){if(!m)return[.5,.6,1];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5,w]}
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch,q[2]]};
// 屏幕上一点、离镜头多深 → 空间里的位置
function unproj(x,y,depth){const nx=(x/G.cw)*2-1-V.sx,ny=1-(y/G.ch)*2-V.sy,t=Math.tan(V.fov/2),as=G.cw/G.ch,z=V3.nz(V3.sub(V.eye,V.tgt)),X=V3.nz(V3.x([0,1,0],z)),Y=V3.x(z,X);return V3.add(V3.add(V3.add(V.eye,z,-depth),X,nx*t*as*depth),Y,ny*t*depth)}
// ===== 声音：石洞、巨龙、夜明珠。全部是程序当场算出来的，没有录音 =====
class LSnd{
  /* ---------- 每个声音最重的那一下，离叫它多少秒（量出来的，画面照这个对；里面 16 毫秒是限幅要先看一眼。喇叭自己慢多少另外看 lag()） ---------- */
  static HIT={bite:.056,glass:.017,eye:.34,roar:.017,take:.017,tray:.017,turn:.017,lose:.017,win:.017};
  /* 每样东西放多大：全部量过再定 */
  static G={amb:.028,drip:.055,in:.07,out:.1,pur:.05,flut:.07,heart:.75,growl:.45,touch:.27,hum:.095,still:.055,take:.24,tray:.25,pass:.19,turn:.8,tap:.2,swish:.15,eye:.46,roar:.7,rush:.3,bite:1.2,glass:.6,lose:.62,win:.6};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.nv=0;
    this.q=['ir','jade','ban','gu','lub','amb','air','purr','flut','drip','crys','hum','bowl','zhong','silk','eye','roar','bite','glass','xluo','luo','cha','crowd'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),500)}
  /* 有空就先算一点，一次最多四毫秒，画面不会卡。载入后自己会开始；这里不开声音，还没碰过屏幕也没关系 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);this.tm=setTimeout(()=>{const k=D(),t0=performance.now();if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}                          // 算好的先装好，真的要响的那一刻就不用搬
    else while(this.q.length&&performance.now()-t0<4){const j=this.q[0];j.g=j.g||LSnd.MK[j.k](LSnd.kit(),48000);const r=j.g.next();if(r.done){this.q.shift();this.D[j.k]=r.value;delete this.B[j.k];if(this.c)break}}this.warm()},this.lazy?40:14)}
  /* 长的那几样还没算好：排到最前面去，这一次先不出声。宁可少一口气，也不要卡住画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的声音；还没轮到它就当场算完 */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:k==='amb'?16000:48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];                 // 44.1k 的机器直接用同一份回音，洞大一点点而已
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||LSnd.MK[k](LSnd.kit(this.o.seed),sr);let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _again(k){if(!this.q.some(j=>j.k===k))this.q.push({k});if(this.o.ctx)return;clearTimeout(this.ta);this.ta=setTimeout(()=>{this.lazy=1;this.warm()},5000)}      // 吼和咬用过一次就重新算一份，下一次不会一模一样
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;                                    // 轻轻粘在一起
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;                                       // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}                                       // 浏览器的压缩器刚开机会先把声音整个压住半秒，这样第一下点屏幕就是正常大小
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.8?a:.8+.17*Math.tanh((a-.8)/.17))}sh.curve=cv;   // 最后一道保险：再大也到不了 0.97，不会破音
    m.connect(cp);cp.connect(lm);lm.connect(sh);sh.connect(c.destination);
    this.ag=G(0);this.ag.connect(m);                                                                                                         // 石洞的底噪走自己的路
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}                                                                     // 回音还没算好就先没有回音，算好了下一声就有
  _bus(){const c=this.c,b={d:c.createGain(),w:c.createGain(),n:0};b.d.connect(this.m);b.w.connect(this.rv);return this.b=b}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
  /* 这台机器的喇叭还要慢多少秒（蓝牙耳机会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;const c0=this.c;if(c0&&c0.state!=='closed'){if(!this.hid&&c0.state!=='running')c0.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);return}
    try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=new X({latencyHint:'interactive'});this._init(c);
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}                                                        // iPhone 拨到静音也放得出来
      c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}   // 来电、Siri 打断之后，下一次点屏幕就接回来
      if(this.want)this.amb(true)}catch(e){this.c=null}}
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){this.m.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;this.m.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
  /* ---------- 发声：每个声部记住自己用过的零件，响完全部拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x)return;v.x=1;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.x){b.d.disconnect();b.w.disconnect()}};return v}
  _open(){this._ir();if(this.shut){this.shut=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：频率每 128 个取样才重算一次，省电；慢慢扫听不出分别 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  /* 放一段算好的：g 多大、r 快慢（也就是高低）、w 多少回音、p 左右、f 低通、D=[几秒后, 多快] 手按住让它停 */
  play(k,o={}){const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),ns=[s,v];s.buffer=this.buf(k);const r=o.r||1;s.playbackRate.value=r;let x=s,end=s.buffer.duration/r-(o.off||0);
    if(o.f){const f=this._bq('lowpass',o.q||.6,o.f);x.connect(f);x=f;ns.push(f)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    const f=c.createGain();v.connect(f);ns.push(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,o.off||0);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 一小段当场搭的声音：f 扫到 f1，给水滴、火星、小动作用 */
  bit(o){if(o.k&&!this._rd('air'))return;const c=this.c,t=o.t==null?this.t:o.t,T=o.T||.05,v=c.createGain(),f=c.createGain(),ns=[v,f];let s;
    if(o.k){s=c.createBufferSource();s.buffer=this.buf('air');s.loop=true;const q=this._bq(o.k,o.q||1,o.f);q.frequency.setValueAtTime(o.f,t);if(o.f1)q.frequency.exponentialRampToValueAtTime(o.f1,t+T);s.connect(q);q.connect(v);ns.push(q);s.start(t,Math.random()*3)}
    else{s=c.createOscillator();s.type=o.y||'sine';s.frequency.setValueAtTime(o.f,t);if(o.f1)s.frequency.exponentialRampToValueAtTime(o.f1,t+(o.sl||T));s.connect(v);s.start(t)}
    ns.push(s);v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(o.g,t+(o.a||.001));v.gain.setTargetAtTime(0,t+(o.a||.001),T/5);v.connect(f);let x=f;if(o.p&&c.createStereoPanner){x=c.createStereoPanner();x.pan.value=o.p;f.connect(x);ns.push(x)}
    if(o.d!==0)x.connect(this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}const e=T*1.7+(o.a||.001);s.stop(t+e);const V=this._go([s],ns,t+e,'bit');V.f=f;return V}
  /* ---------- 石洞 ---------- */
  amb(on){this.want=!!on;if(!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('amb')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},120);return}if(!this.as)this.as=[[1,1],[.79,.75]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('amb');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*3.1);return[s,q]});
      this.still=false;g.setTargetAtTime(LSnd.G.amb,t,.9);this._drip()}
    else{clearTimeout(this.td);g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _drip(){clearTimeout(this.td);if(this.o.ctx||!this.want)return;this.td=setTimeout(()=>{if(this.live()&&this.as&&!this.still)Math.random()<.6?this.drop():this.ember();this._drip()},2600+Math.random()*7000)}
  drop(){if(!this.live()||!this._rd('drip'))return;this.play('drip',{g:LSnd.G.drip*this._r(.45,1),r:this._r(.72,1.35),p:this._r(-.6,.6)})}
  ember(){if(!this.live())return;let t=this.t;const p=this._r(-.6,.6);for(let i=0,n=2+Math.random()*3|0;i<n;i++){const f=this._r(1500,4200);this.bit({t,k:'bandpass',f,f1:f*.7,q:2.2,T:this._r(.007,.02),g:this._r(.2,.6),p});t+=this._r(.012,.09)}}          // 一点火星爆开
  /* 刚才全世界停住了，现在慢慢回来 */
  _wake(d){if(!this.still)return;this.still=false;const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?LSnd.G.amb:0,t,d)}
  /* ---------- 巨龙的呼吸：气流越急越响也越亮，鼻孔的共振跟着走；dur 秒刚好走完。就在你面前，所以不经过石洞的回音（平常回音闲着，也省电） ---------- */
  breathIn(dur,ten){this._breath(dur,ten,0)}
  breathOut(dur,ten){this._breath(dur,ten,1)}
  _breath(dur,ten,out){if(!this.live())return;dur=dur>.2?+dur:2.4;ten=this._k(ten);this._wake(.6);for(const v of this.bk||[])v.stop(.05);if(!this._rd('air','purr'))return;
    const c=this.c,t=this.t,N=72,R=this._r,G=LSnd.G,cu=f=>{const a=new Float32Array(N);for(let i=0;i<N;i++)a[i]=f(i/(N-1));return a},h=Array.from({length:4},()=>[R(2,7),R(0,6.3)]),cx=R(.34,.62),cd=ten>.45&&Math.random()<ten?R(.35,.7):0,
      E0=out?x=>Math.pow(x*4,1.6)*Math.exp(1.6*(1-x*4))*(1-x**5):x=>Math.pow(Math.max(0,Math.sin(Math.PI*Math.pow(x,1.38))),.9),                                           // 吐气：四分之一处最大；吸气：六成多才最大，然后很快收住
      E=x=>{let j=0;for(const[a,b]of h)j+=Math.cos(a*6.283*x+b);return E0(x)*Math.max(.1,1+(.05+.16*ten)*j*.6-cd*Math.exp(-(((x-cx)/.045)**2)))},                                    // 越不安越不匀，偶尔噎一下
      src=c.createBufferSource(),lp=this._bq('lowpass',.4),pk=[0,1,2].map(()=>this._bq('peaking',1)),v=c.createGain(),f=c.createGain(),ns=[src,lp,...pk,v,f],up=1+.14*ten,
      F=out?[[255,-70,2.2,14],[585,-160,2.8,11],[1290,-380,3.2,9]]:[[290,90,2.4,12],[740,260,3,11],[1750,600,3.2,9]];
    src.buffer=this.buf('air');src.loop=true;src.playbackRate.value=R(.93,1.06);lp.frequency.setValueCurveAtTime(cu(x=>(out?420:620)+(out?1500:2100)*E(x)*(1+.9*ten)),t,dur);src.connect(lp);let n=lp;
    pk.forEach((q,i)=>{const[a,b,Q,g]=F[i];q.Q.value=Q;q.gain.value=g;q.frequency.setValueCurveAtTime(cu(x=>(a+b*x)*(.84+.24*E0(x))*up),t,dur);n.connect(q);n=q});
    n.connect(v);v.gain.setValueCurveAtTime(cu(x=>x<=0||x>=1?0:(out?G.out:G.in)*Math.pow(E(x),1.5)*(1+.75*ten)),t,dur);v.connect(f);f.connect(this.b.d);
    /* 藏在气里面的喉音：睡着时是轻轻的呼噜，越不安越像在低吼 */
    const s2=c.createBufferSource(),l2=this._bq('lowpass',.7),v2=c.createGain();s2.buffer=this.buf('purr');s2.loop=true;s2.playbackRate.value=(out?.66:.74)+.26*ten+R(-.04,.04);l2.frequency.setValueCurveAtTime(cu(x=>330+(260+1500*ten)*E0(x)),t,dur);
    v2.gain.setValueCurveAtTime(cu(x=>x<=0||x>=1?0:(out?G.pur:G.pur*.6)*(.3+1.7*ten*ten+.5*ten)*Math.pow(E(x),1.2)),t,dur);s2.connect(l2);l2.connect(v2);v2.connect(f);ns.push(s2,l2,v2);
    src.start(t,Math.random()*3);s2.start(t,Math.random()*2.9);src.stop(t+dur+.02);s2.stop(t+dur+.02);const V=this._go([src,s2],ns,t+dur,'br');V.f=f;this.bk=[V];
    if(out&&Math.random()<.75){const r=Math.max(.7,Math.min(1.7,.7/(dur*.3)))*R(.92,1.14),o=R(0,.22);this.bk.push(this.play('flut',{t:t+dur*.985-(.7-o)/r,r,off:o,g:G.flut*(1-.35*ten)*R(.6,1),f:1500}))}}                                                         // 最后嘴唇抖一下
  /* ---------- 心跳、低吼 ---------- */
  heart(lv,ten){if(!this.live())return;lv=lv==null?.6:this._k(lv);ten=this._k(ten);const t=this.t,g=LSnd.G.heart*(.25+.75*lv),d=.3-.12*ten;this.play('lub',{t,g,r:.96+.08*ten});this.play('lub',{t:t+d,g:g*.66,r:1.24+.1*ten})}
  growl(lv,dur){if(!this.live()||!this._rd('purr'))return;lv=lv==null?.6:this._k(lv);dur=dur>.15?+dur:1.2;const c=this.c,t=this.t,R=this._r,N=64,cu=f=>{const a=new Float32Array(N);for(let i=0;i<N;i++)a[i]=f(i/(N-1));return a},s=c.createBufferSource(),p1=this._bq('peaking',2.2),p2=this._bq('peaking',2.6),lp=this._bq('lowpass',.5),v=c.createGain(),f=c.createGain();
    if(this.gw)this.gw.stop(.08);const r0=R(.78,.94)+.14*lv,pk=R(.28,.5),a=R(.5,1.5),b=R(0,6),E=x=>(x<pk?Math.pow(x/pk,.8):Math.pow((1-x)/(1-pk),1.1))*(1+.22*Math.cos(x*a*12+b)*Math.min(1,x*6)*Math.min(1,(1-x)*6));
    s.buffer=this.buf('purr');s.loop=true;s.playbackRate.setValueCurveAtTime(cu(x=>r0*(1+(.16+.1*lv)*E(x)-.1*x+.03*Math.cos(x*17+b))),t,dur);p1.gain.value=8;p2.gain.value=7;
    p1.frequency.setValueCurveAtTime(cu(x=>330+(150+170*lv)*E(x)),t,dur);p2.frequency.setValueCurveAtTime(cu(x=>820+(300+420*lv)*E(x)-120*x),t,dur);lp.frequency.setValueCurveAtTime(cu(x=>700+(900+2600*lv)*E(x)),t,dur);
    v.gain.setValueCurveAtTime(cu(x=>x<=0||x>=1?0:LSnd.G.growl*(.3+.7*lv)*E(x)),t,dur);s.connect(p1);p1.connect(p2);p2.connect(lp);lp.connect(v);v.connect(f);f.connect(this.b.d);s.start(t,Math.random()*2.9);s.stop(t+dur+.02);this.gw=this._go([s],[s,p1,p2,lp,v,f],t+dur,'gw');this.gw.f=f}
  /* ---------- 摸珠子、拖珠子 ---------- */
  touch(i){if(!this.live())return;i=(i|0)%12;const c=this.c,t=this.t,G=LSnd.G,k=[0,2,4,7,9,12][(i*5)%6],r=Math.pow(2,k/12);this._hEnd(.05);this.tc=1;this.play('jade',{t,g:G.touch,r:this._r(.94,1.06)*(1+.012*i),w:.2});this.play('crys',{t,g:G.touch*.3,r:r*.5,w:.3,D:[.05,.3]});if(!this._rd('hum'))return;
    /* 里面在嗡的那一层，一直响到 release */
    const s=c.createBufferSource(),sp=c.createChannelSplitter(2),a=c.createGain(),b=c.createGain(),lp=this._bq('lowpass',.5,900),f=c.createGain(),w=c.createGain();s.buffer=this.buf('hum');s.loop=true;s.playbackRate.value=r;s.connect(sp);sp.connect(a,0);sp.connect(b,1);a.connect(lp);b.connect(lp);lp.connect(f);f.connect(this.b.d);w.gain.value=.3;f.connect(w);w.connect(this.b.w);this._open();
    a.gain.setValueAtTime(0,t);a.gain.setTargetAtTime(G.hum*.35,t,.09);b.gain.value=0;s.start(t,Math.random()*3.9);const V=this._go([s],[s,sp,a,b,lp,f,w],1e9,'hum');V.f=f;this.h={V,a,b,lp,s,r,k:-1}}
  hold(k){const h=this.h;if(!h||!this.live())return;k=this._k(k);if(Math.abs(k-h.k)<.004)return;h.k=k;const t=this.t,G=LSnd.G;h.a.gain.setTargetAtTime(G.hum*(.35+.65*k),t,.05);h.b.gain.setTargetAtTime(G.hum*1.25*k*k,t,.05);h.lp.frequency.setTargetAtTime(900+3600*k,t,.06);h.s.playbackRate.setTargetAtTime(h.r*(1+.14*k*k),t,.07)}
  _hEnd(d){const h=this.h;if(h){this.h=null;h.V.stop(d)}return h}
  release(back){const h=this._hEnd(back?.3:.16),on=this.tc;this.tc=0;if(!on||!this.live())return;const t=this.t,G=LSnd.G;if(back){if(h)h.s.playbackRate.setTargetAtTime(h.r*.72,t,.12);this.play('jade',{t:t+.07,g:G.touch*.75,r:.8,w:.25});this.play('jade',{t:t+.135,g:G.touch*.4,r:.9,w:.25});this.play('lub',{t:t+.06,g:G.touch*.8,r:1.9,w:.2})}   // 滑回去：碰到别的珠子，落在软软的舌头上
    else{if(h)h.s.playbackRate.setTargetAtTime(h.r*1.3,t,.08);this.play('jade',{t,g:G.touch*.6,r:1.32,w:.4});this.bit({t,k:'bandpass',f:900,f1:2600,q:.9,T:.12,g:G.touch*.5,a:.02,w:.2})}}
  /* ---------- 半拍：80 毫秒之内什么都没有了，只剩石洞自己很轻很低的一下 ---------- */
  hush(){if(!this.live())return;const t=this.t,b=this.b,F=(g,v)=>{g.cancelScheduledValues(t);g.setTargetAtTime(v,t,.013)};this.h=null;this.gw=null;this.bk=null;this.rw=this.ey=this.ru=null;this.tc=0;F(b.d.gain,0);F(b.w.gain,0);F(this.rg.gain,0);F(this.ag.gain,0);this.still=true;this.shut=true;b.x=1;for(const v of[...this.V])v.stop(.09);this._bus();
    this.play('lub',{t:t+.3,g:LSnd.G.still,r:.7,f:420})}
  /* ---------- 平安！水晶铃沿着五声音阶一路往上；越到后面越危险，和声就越满、越威风 ---------- */
  take(n){if(!this.live())return;n=Math.max(0,Math.min(11,n|0));this._wake(.8);this._hEnd(.05);const t=this.t,x=n/11,G=LSnd.G.take*(.95+.5*x),R=this._r,F=k=>587.33*Math.pow(2,([0,2,4,7,9][k%5]+12*(k/5|0))/12),C=(k,dt,g,w,p)=>{let r=F(k)/1175;while(r>3.4)r/=2;this.play('crys',{t:t+dt,r,g:G*g,w:w||.3,p})};
    C(n,0,1);this.play('zhong',{t,r:F(n)/880,g:G*(.4+.25*x),w:.25});const m=2+Math.round(x*4);for(let i=1;i<m&&n+i+(i>2?1:0)<15;i++)C(n+i+(i>2?1:0),.05*i+R(0,.004),.62-.05*i,.35,(i&1?-1:1)*.3);                                   // 往上跳一小串：六十毫秒之内就听得出"赢了"
    for(const[r,g]of n<3?[[.5,.7],[.75,.5]]:n<7?[[.5,.8],[.75,.6],[1.26,.4]]:[[.5,.9],[.75,.7],[1,.5],[1.26,.5],[1.5,.4]]){const v=this.play('hum',{t:t+.015,r,g:0,f:1500,w:.25,D:[.35+.4*x,.3+.15*x]});v.v.gain.cancelScheduledValues(0);v.v.gain.setValueAtTime(0,t+.015);v.v.gain.linearRampToValueAtTime(G*g*.16*(1+x),t+.09);v.v.gain.setTargetAtTime(0,t+.3+.4*x,.26+.16*x)}   // 底下暖暖地托一把
    for(let i=0,q=5+Math.round(x*12);i<q;i++)C(n+5+(R(0,5)|0),.1+R(0,.5+.5*x),R(.05,.13),.55,R(-.8,.8));
    if(n>=4)this.play('gu',{t,g:G*(.5+.6*x),r:1.25,w:.12});if(n>=7){this.play('zhong',{t:t+.02,r:F(0)/880,g:G*.5,w:.3});this.play('xluo',{t:t+.1,g:G*.25*x,r:1,w:.2})}if(n>=9){this.play('gu',{t:t+.16,g:G*.8,r:1,w:.14});this.play('cha',{t:t+.16,g:G*.35,w:.2})}}
  /* 珠子掉进金碗：弹三下，碰到前面那 n 颗。碗越满，声音越短越实 */
  tray(n){if(!this.live())return;n=Math.max(0,n|0);const t=this.t,G=LSnd.G.tray,R=this._r,q=.75/(1+.28*n);[[0,1],[.104,.5],[.169,.3],[.208,.17],[.232,.1]].forEach(([d,g],i)=>{this.play('bowl',{t:t+d,g:G*g,r:R(.985,1.015)*(1+i*.004),w:.22,D:[.03,q]});this.play('jade',{t:t+d,g:G*g*.5,r:R(1.1,1.25),w:.15})});
    for(let i=0,m=Math.min(6,n);i<m;i++)this.play('jade',{t:t+.02+R(0,.26),g:G*R(.12,.34),r:R(.95,1.35),w:.15,p:R(-.4,.4)})}
  /* ---------- 传给下一个 ---------- */
  pass(){if(!this.live())return;this._wake(.5);this._hEnd(.1);const t=this.t,G=LSnd.G.pass;this.play('silk',{t,g:G,r:.72,w:.14});this.play('ban',{t:t+.2,g:G*.5,r:.5,f:1600,w:.2});this.play('zhong',{t:t+.27,g:G*.62,r:1,f:2400,w:.35});this.play('zhong',{t:t+.39,g:G*.42,r:1.335,f:2400,w:.35})}
  turn(){if(!this.live())return;this._wake(.5);const t=this.t,G=LSnd.G.turn;this.play('gu',{t,g:G,r:.94,w:.16,D:[.11,.06]});this.play('gu',{t,g:G*.3,r:1.9,w:.12,D:[.05,.03]});this.play('ban',{t,g:G*.1,r:.55,f:1500,w:.15})}
  tap(){if(!this.live())return;const t=this.t,G=LSnd.G.tap;this.play('jade',{t,g:G,r:this._r(.6,.64)});this.play('ban',{t,g:G*.4,r:.8})}
  swish(){if(!this.live())return;this.play('silk',{g:LSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 醒了：睁眼 → 吼 → 咬 ---------- */
  eye(){if(!this.live())return;this.ey=this.play('eye',{g:LSnd.G.eye,w:.22});this._again('eye')}
  /* 短的吼不能只是放快：放快了龙就变小了。所以最多快一成多，剩下的让喉咙自己松掉，又低又弱地收 */
  roar(dur){if(!this.live())return;dur=dur>.4?+dur:1.8;const t=this.t,r=Math.max(.75,Math.min(1.14,1.8/dur)),m=this._k((1.72-dur*r)/.6);this._hEnd(.04);for(const v of this.bk||[])v.stop(.05);this.bk=null;if(this.ey)this.ey.f.gain.setTargetAtTime(.28,t+.03,.1);const V=this.rw=this.play('roar',{t,g:LSnd.G.roar,r,w:.26,D:m>.02?[dur-.31,.085/m]:null});if(m>.02)V.s.playbackRate.setTargetAtTime(r*(1-.32*m),t+dur-.36,.15);this._again('roar')}
  /* 扑过来（可以不用）：整个头推着空气冲到面前，喉咙跟着拉高。最后五十毫秒收住，留一个空，合嘴那一下才重 */
  rush(dur){if(!this.live()||!this._rd('air','purr'))return;dur=dur>.12?+dur:.3;const c=this.c,t=this.t,N=48,G=LSnd.G.rush,p=1-.055/dur,cu=f=>{const a=new Float32Array(N);for(let i=0;i<N;i++)a[i]=f(i/(N-1));return a},E=x=>x<p?.04+.96*Math.pow(x/p,2.3):Math.pow((1-x)/(1-p),1.6),s=c.createBufferSource(),q=this._bq('peaking',1.1),l=this._bq('lowpass',.5),v=c.createGain(),s2=c.createBufferSource(),v2=c.createGain(),f=c.createGain();
    s.buffer=this.buf('air');s2.buffer=this.buf('purr');s.loop=s2.loop=true;q.gain.value=15;q.frequency.setValueCurveAtTime(cu(x=>170*Math.pow(6.2,x)),t,dur);l.frequency.setValueCurveAtTime(cu(x=>380*Math.pow(9,x)),t,dur);
    v.gain.setValueCurveAtTime(cu(x=>G*E(x)),t,dur);v2.gain.setValueCurveAtTime(cu(x=>G*1.5*E(x)),t,dur);s2.playbackRate.setValueCurveAtTime(cu(x=>1.05+1.25*x*x),t,dur);s.connect(q);q.connect(l);l.connect(v);v.connect(f);s2.connect(v2);v2.connect(f);f.connect(this.b.d);
    s.start(t,Math.random()*3);s2.start(t,Math.random()*2.9);s.stop(t+dur+.02);s2.stop(t+dur+.02);this.ru=this._go([s,s2],[s,s2,q,l,v,v2,f],t+dur,'rush');this.ru.f=f}
  bite(){if(!this.live())return;const t=this.t;for(const v of[this.rw,this.ey,this.ru])if(v){const g=v.f.gain;g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.009)}this.rw=this.ey=this.ru=null;const q=this.rg.gain;q.cancelScheduledValues(t);q.setTargetAtTime(.12,t,.008);q.setTargetAtTime(1,t+.037,.002);if(this.gw)this.gw.stop(.04);this._hEnd(.03);                     // 嘴一合上，吼声就断在里面
    this.play('bite',{t,g:LSnd.G.bite,w:.55});this._again('bite')}
  /* 手机的玻璃裂开，贴着耳朵的那种：跟 bite 同一刻，叠在上面，不抢底下那一沉。v 多用力 0 到 1 */
  glass(v){if(!this.live())return;const g=LSnd.G.glass*(v==null?1:this._k(v));if(!g)return;this.play('glass',{g,r:this._r(.95,1.06)});this._again('glass')}
  /* 被咬的人盖章：闷鼓加低锣，锣往下一沉，再来一声小锣"台"：好笑多过难过 */
  lose(){if(!this.live())return;this._wake(1.2);const t=this.t,G=LSnd.G.lose,s=(d,k,g,r,o)=>this.play(k,Object.assign({t:t+d,g:G*g,r,w:.18},o));s(0,'gu',1,.86,{D:[.12,.07]});s(0,'luo',.8,.5);s(0,'zhong',.2,.25,{D:[1.2,.5]});s(.4,'gu',.5,1.5,{D:[.05,.04]});s(.53,'gu',.6,1.2,{D:[.05,.05]});s(.68,'xluo',.5,.84);s(.68,'cha',.16,1,{D:[.03,.03]})}
  /* 赢：大鼓、小锣、青铜钟一路往上，桌边的人一起喊好。level 0 轻轻一下，3 最热闹 */
  win(level){if(!this.live())return;this._wake(1.4);const lv=Math.max(0,Math.min(3,level|0)),t=this.t,G=LSnd.G.win*[.95,1.05,1.02,1.05][lv],q=.109,R=this._r,s=(i,k,g,r,o)=>this.play(k,Object.assign({t:t+i*q+R(0,.004),g:G*g,r,w:.16},o)),F=k=>293.66*Math.pow(2,([0,2,4,7,9][k%5]+12*(k/5|0))/12)/440,be=(i,k,g)=>s(i,'zhong',g||.42,F(k),{w:.28}),hit=(i,g)=>{s(i,'gu',g,.95,{w:.2});s(i,'gu',g*.45,1.6);s(i,'luo',g*.34,1);s(i,'cha',g*.34,1)};
    if(!lv){s(0,'gu',.7,1);be(0,5,.5);be(1.6,7,.4);be(3.2,8,.42);be(4.8,10,.5);s(4.8,'xluo',.3,1);s(4.8,'gu',.6,1.2);return}
    const roll=(i,n,g)=>{for(let j=0;j<n;j++)s(i+j*.5,'ban',g*(.4+.6*j/n),1)};hit(0,.9);be(0,5);roll(1,4,.2);s(3,'gu',.5,1.4);s(4,'gu',.55,1.4);s(4,'xluo',.34,1);const run=lv<2?[7,8,10]:lv<3?[7,8,10,11,13]:[5,7,8,10,11,13,15];run.forEach((k,j)=>be(4+j*(lv>2?1:1.5),k,.36+.03*j));
    const e=lv<2?9:lv<3?12:12;roll(e-4,8,.2);hit(e,1.05);for(const k of lv<2?[5,8,10]:[5,7,8,10,13])be(e,k,.3);if(lv>1){s(e+2,'xluo',.36,1);s(e+3,'cha',.3,1.1,{D:[.04,.03]});hit(e+4,.95);be(e+4,15,.4)}if(lv>2){roll(e+5,14,.2);[8,10,11,13,15].forEach((k,j)=>be(e+6+j,k,.36));hit(e+12,1.15);for(const k of[5,8,10,13,15])be(e+12,k,.34)}
    s(1.2,'crowd',[0,.3,.46,.62][lv],1,{w:.16,p:-.2});if(lv>1)s(e+1,'crowd',.4+.1*lv,.94,{w:.16,p:.25});if(lv>2)s(e+11,'crowd',.75,1.05,{w:.16})}
  /* ---------- 工具箱：随机数、走势、滤波、敲击、气流、声带。都是一个个取样算，不靠浏览器的发声零件，每台手机出来的都一样 ---------- */
  static kit(seed){
    const SR=48000;let s=(seed||Math.random()*4e9)|0||1;
    const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
    buf=(sec,ch=1,sr=SR)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*sr))),
    /* 几个点连成一条圆滑的走势 */
    seg=p=>t=>{if(t<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(t<p[i][0]){const a=p[i-1],b=p[i],k=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*k*k*(3-2*k)}return p[p.length-1][1]},
    /* 首尾相接的随机起伏：x 从 0 到 1 刚好一圈，拿来做不断的循环 */
    wob=(h0,h1,k)=>{const a=Array.from({length:k},()=>[Math.round(U(h0,h1)),U(0,6.283),U(.5,1)/Math.sqrt(k*.5)]);return x=>{let y=0;for(const h of a)y+=h[2]*Math.cos(6.28318*h[0]*x+h[1]);return y}},
    /* 会动的滤波器：低通、带通、高通 */
    flt=()=>{let a=0,b=0,k=1,g1=0,g2=0,g3=0;return{set(f,q){const g=Math.tan(Math.PI*Math.min(.45,f/SR));k=1/q;g1=1/(1+g*(g+k));g2=g*g1;g3=g*g2},
      bp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return k*p},lp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return l},hp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return x-k*p-l}}},
    /* 敲响一个分音：g 多大、T 几秒衰减到听不见、gl 一开始音高偏多少 */
    mode=(d,t,f,g,T,o={})=>{const i0=t*SR|0,n=Math.min(d[0].length-i0,T*1.15*SR|0),r=Math.exp(-6.9/(T*SR)),at=(o.a||.0004)*SR,p=o.p||0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];let x=o.c?0:1,y=o.c?1:0,c=0,q=0;
      for(let i=0;i<n;i++){if((i&63)===0){const w=6.28318*f*(1+(o.gl?o.gl*Math.exp(-i/SR/(o.gt||.05)):0))/SR;c=Math.cos(w)*r;q=Math.sin(w)*r}const z=c*x-q*y;y=q*x+c*y;x=z;const v=i<at?y*i/at:y;A[i0+i]+=v*gl;if(B)B[i0+i]+=v*gr}},
    /* 一口噪声：从 f 扫到 f1；音量已经按频宽补过，g 就是听起来多大 */
    burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=Math.min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=Math.exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
      for(let i=0;i<n;i++){if((i&31)===0){const h=f*Math.pow(f1/f,Math.min(1,i/n*1.5));F.set(h,q);cm=.62*Math.sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 声带：左右不对称的双质量块（狮子、老虎真的是这样发声），力气一大就自己分频、发抖、变乱。回传每一刻流过喉咙的气 */
    folds=function*(n,f0,Ps,Q,jit){const u=new Float32Array(n);let x1=0,v1=0,x2=0,v2=0,y1=.01,w1=0,y2=0,w2=0,nz=0,nf=0,dt=0,q=1,ps=0,ji=0,mx=1e-6;
      for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;dt=1000/SR*f0(t)/138;q=Q(t);ps=Ps(t);ji=jit(t);if((i&8191)===0)yield}
        nz+=(rn()-nz)*.02;nf+=(rn()-nf)*.003;const p=ps*(1+nz*1.2),dd=dt*(1+nf*ji),a1=.05+1.4*(x1+y1),a2=.05+1.4*(x2+y2),am=a1<a2?(a1>0?a1:0):(a2>0?a2:0),F=a1>0?.35*p*(1-am*am/a1/a1):0,c1=a1<0?a1*.0857:0,c2=a2<0?a2*.00857:0,k1=.025*(x1-x2),k2=.025*(y1-y2);
        v1+=dd*8*(F-.02*v1-.08*x1-c1-k1);v2+=dd*40*(-.02*v2-.008*x2-c2+k1);w1+=dd*q*8*(F-.02*w1-q*(.08*y1+c1+k2));w2+=dd*q*40*(-.02*w2-q*(.008*y2+c2-k2));
        x1+=dd*v1;x2+=dd*v2;y1+=dd*w1;y2+=dd*w2;const z=Math.sqrt(p>0?p*1770:0)*am;u[i]=z;if(z>mx)mx=z}
      for(let i=0;i<n;i++)u[i]/=mx;return u},
    /* 一整条喉咙：主声带 + 假声带（又慢又乱，把声音一下一下地压住，这就是"粗"）+ 撕开的那一层尖声 → 长长的嗓管 → 会动的共振峰（从"啊"到"哦"）。
       每一层先量成一样大，再照 c 里的分量混 */
    lev=a=>{let e=0,p=0;for(let i=0;i<a.length;i++){const v=a[i]-p;p=a[i];e+=v*v}return 1/Math.sqrt(e/a.length+1e-12)},
    throat=function*(n,c){const u=yield*folds(n,c.f,c.P,c.Q,c.j),v=yield*folds(n,c.vf,()=>.03,()=>.8,()=>5),X=[];for(const e of c.X||[]){const w=yield*folds(n,t=>c.f(t)*e[0](t),c.P,()=>e[2],e[3]);X.push([w,lev(w),e[1],0])}
      const ku=lev(u),o=new Float32Array(n),W=new Float32Array(1024),K=c.F.length,F=c.F.map(flt),low=flt(),lo2=flt();let wp=0,lz=0,u1=0,D=0,E=0,hs=0,vd=0,um=0;low.set(c.lo,.9);lo2.set(38,.7);
      for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR,m=c.m(t);for(let q=0;q<K;q++){const a=c.F[q];F[q].set(a[0]+(a[1]-a[0])*m,a[2])}D=2*(c.L[0]+(c.L[1]-c.L[0])*m)/350*SR;E=c.E(t);for(const e of X)e[3]=e[2](t)*e[1];vd=c.vd(t);if((i&4095)===0)yield}
        const x=rn()*1.73,g=1-vd+vd*1.9*v[i],U1=u[i];um+=(U1-um)*.002;let y=((U1-u1)*ku+x*c.nz*(.18+U1))*g;u1=U1;if(i)for(let e=0;e<X.length;e++){const w=X[e][0];y+=(w[i]-w[i-1])*X[e][3]*(.25+.75*U1)*g}
        y=Math.tanh(y*.55);let h=wp-D;if(h<0)h+=1024;const j=h|0,z=W[j]+(W[(j+1)&1023]-W[j])*(h-j);lz+=(z-lz)*.5;y-=c.r*lz;W[wp]=y;wp=(wp+1)&1023;
        let q=low.bp((U1-um)*g)*c.lg;for(let b=0;b<K;b++)q+=(b&1?-1:1)*c.F[b][3]*F[b].bp(y);hs+=(x-hs)*.4;q=(q+(x-hs)*c.hs*(.2+U1)*g)*E;o[i]=Math.tanh(lo2.hp(q)*c.dr)}
      return o},
    norm=(d,p=.95)=>{let m=0;for(const c of d)for(let i=0;i<c.length;i++){const v=c[i]<0?-c[i]:c[i];if(v>m)m=v}m=p/(m||1);for(const c of d)for(let i=0;i<c.length;i++)c[i]*=m;return d},
    fade=(d,sec)=>{const n=sec*SR|0;for(const c of d)for(let i=0;i<n;i++)c[c.length-1-i]*=i/n;return d},
    /* 尾巴叠回开头，变成一圈听不出接缝的循环 */
    wrap=(c,x)=>{const n=c.length-x;for(let i=0;i<x;i++){const k=i/x*1.5708;c[i]=c[i]*Math.sin(k)+c[n+i]*Math.cos(k)}return c.slice(0,n)};
    return{SR,rn,U,buf,seg,wob,flt,mode,burst,folds,throat,norm,fade,wrap}}
  /* ---------- 每一样东西的声音怎么算。函数里的 yield 是让画面喘口气：每次只算几毫秒 ---------- */
  static MK={
    /* 石洞的回音：几面石壁先清清楚楚地弹回来，再糊成一片，高音先死；0.3 秒和 0.6 秒，洞的另一头各应一声 */
    *ir(k,sr){const T=2.3,n=T*sr|0,d=k.buf(T,2,sr),p=1-Math.exp(-6.28*320/sr),q=1-Math.exp(-6.28*2600/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;const bu=(t,w)=>Math.exp(-t*t/w/w);
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;const e=(1-Math.exp(-t/.05))*(1+1.3*bu(t-.31-.017*h,.016)+1*bu(t-.615+.021*h,.024));c[i]=(a*1.3*Math.exp(-t*2.1)+(b-a)*Math.exp(-t*2.9)+(x-b)*.55*Math.exp(-t*6.5))*e;if((i&16383)===0)yield}
        for(const[t,g]of h?[[.0165,.8],[.027,.62],[.0425,.5],[.064,.36],[.091,.26]]:[[.0125,.85],[.0215,.66],[.0355,.5],[.053,.4],[.078,.3]]){const i0=t*sr|0,m=sr*.0012|0;for(let i=0;i<m*4;i++)c[i0+i]+=k.rn()*g*1.5*Math.exp(-i/m)}let E=0;for(let i=0,m=sr*.25|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/Math.sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 气：白噪声压暗一点，带一阵一阵的乱流 */
    *air(k){const n=k.SR*3.2|0,d=k.buf(3.2,2);for(const c of d){const w=k.wob(14,95,10),x=new Float32Array(n);let a=0,b=0,m=1;for(let i=0;i<n;i++)x[i]=k.rn();
      for(let j=-9600;j<n;j++){const i=j<0?j+n:j;if((j&31)===0){m=Math.exp(.42*w(i/n));if((j&16383)===0)yield}a+=(x[i]-a)*.06;b+=(x[i]-b)*.35;if(j>=0)c[j]=(a*2.2+b*.8+x[i]*.22)*m}}return k.norm(d)},
    /* 石洞：低低的风、几个地方在共鸣。一圈八秒，另一层用别的速度放，就不会听出重复 */
    *amb(k){const S=16000,n=S*8,d=k.buf(8,2,S);for(const c of d){const x=new Float32Array(n);for(let i=0;i<n;i++){x[i]=k.rn();if((i&65535)===0)yield}
      for(const[f,q,g,m]of[[150,.6,1.3,'l'],[98,20,1.4],[147,24,1.2],[221,22,.9],[331,18,.75],[640,2.2,.24],[1500,.8,.07]]){const F=k.flt(),w=k.wob(1,6,4);F.set(f*3,q);let e=1;const cm=Math.sqrt(q/f)*7;
        for(let j=-12800;j<n;j++){const i=j<0?j+n:j;if((j&63)===0){e=Math.exp(.75*w(i/n))*g*cm;if((j&16383)===0)yield}const y=(m?F.lp(x[i]):F.bp(x[i]))*e;if(j>=0)c[j]+=y}}}return k.norm(d)},
    /* 一滴水掉进潭里：气泡"咚"地往上翘，后面几百面石壁一下下应它。连回音一起先算好 */
    *drip(k){const SR=k.SR,d=k.buf(2.1,2),a=k.buf(.2),b=k.buf(.2),F=k.flt();k.mode(a,0,1180,1,.09,{gl:-.42,gt:.013,a:.0015});k.burst(a,0,.007,3300,2600,1.4,.5);k.mode(a,.1,1560,.42,.06,{gl:-.4,gt:.01,a:.0015});yield;F.set(1500,.7);const n=a[0].length;for(let i=0;i<n;i++)b[0][i]=F.lp(a[0][i]);
      const hit=(c,t,g,s)=>{const i0=t*SR|0,m=Math.min(n,c.length-i0);for(let i=0;i<m;i++)c[i0+i]+=s[i]*g};for(const c of d){hit(c,0,.8,a[0]);for(let i=0;i<520;i++){const x=(i+k.U(0,1))/520,t=.018+1.75*Math.pow(x,1.35);hit(c,t,(k.rn()<0?-1:1)*.15*Math.exp(-2.9*t)*(t>.27&&t<.33?2.2:1),t<.12?a[0]:b[0]);if(i%60===59)yield}}return k.norm(k.fade(d,.2))},
    /* 玉石和水晶碰一下 */
    *jade(k){const d=k.buf(.32);for(const[m,g,T]of[[1,1,.13],[1.53,.8,.1],[2.42,.6,.075],[3.66,.42,.055],[5.2,.25,.035]])k.mode(d,0,1480*m,g,T);k.burst(d,0,.006,3600,2600,.8,.7,{a:.0002});k.mode(d,0,620,.35,.05);return k.norm(d)},
    /* 水晶铃：低半度的托底、两条差一点点的主音（所以余音会一明一暗）、往上越来越短的分音 */
    *crys(k){const d=k.buf(2.7);for(const[m,g,T]of[[.5,.2,2.1],[1,1,2.2],[1.0023,.55,1.8],[2.003,.34,1.2],[2.013,.2,1],[2.756,.2,.75],[2.774,.15,.62],[3.012,.16,.8],[4.18,.13,.46],[4.21,.08,.4],[5.43,.1,.3],[6.79,.075,.2],[8.6,.06,.12],[10.7,.04,.07]]){k.mode(d,0,1175*m,g,T,{a:.0009,c:m>2.5&&k.rn()>0});yield}k.burst(d,0,.007,6200,4400,.7,.5,{a:.0002});k.burst(d,0,.05,2500,1900,1.1,.12,{a:.0004});return k.norm(k.fade(d,.1))},
    /* 青铜钟 */
    *zhong(k){const d=k.buf(2.8);for(const[m,g,T]of[[1,1,2.3],[1.0045,.45,2],[2.08,.55,1.4],[2.092,.2,1.2],[2.92,.38,.9],[4.1,.24,.6],[5.36,.15,.42],[6.71,.1,.3],[8.3,.06,.2]]){k.mode(d,0,440*m,g,T,{a:.0008});yield}k.burst(d,0,.03,2400,1500,1.2,.3,{a:.0003});k.mode(d,0,205,.25,.09);return k.norm(k.fade(d,.1))},
    /* 金碗被珠子敲到 */
    *bowl(k){const d=k.buf(1.7);for(const[m,g,T]of[[1,1,1.5],[1.0056,.6,1.35],[2.71,.75,.85],[2.728,.4,.8],[5.03,.42,.45],[7.85,.24,.26],[11.2,.13,.16]]){k.mode(d,0,655*m,g,T,{a:.0004});yield}k.burst(d,0,.008,4400,3000,.8,.4,{a:.0002});return k.norm(k.fade(d,.08))},
    /* 大鼓：鼓皮的分音不成倍数，刚敲下去绷紧一点所以先高后低；再加木头鼓身和鼓槌 */
    *gu(k){const d=k.buf(1.5);for(const[m,g,T]of[[1,.85,.95],[1.59,.42,.5],[2.14,.34,.4],[2.3,.24,.34],[2.65,.24,.32],[2.92,.2,.27],[3.5,.2,.22],[4.1,.18,.18]])k.mode(d,0,76*m,g,T,{gl:.32,gt:.04,a:.0015});yield;
      for(const[f,g,T]of[[236,.85,.2],[352,.8,.15],[508,.62,.11],[760,.4,.07]])k.mode(d,0,f,g,T,{gl:.08,gt:.03,a:.001});k.burst(d,0,.1,900,300,.6,.45,{k:'l'});k.burst(d,0,.09,640,420,.9,1.2);k.burst(d,0,.018,2300,1500,.8,.6,{a:.0003});return k.norm(k.fade(d,.1))},
    /* 心跳的一下：闷，但是 150 到 600 之间有东西，手机的小喇叭才放得出来 */
    *lub(k){const d=k.buf(.36);k.mode(d,0,58,1,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.55,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,.6,.12,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,.64,.1,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,.45,.07,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.5,{a:.004});return k.norm(k.fade(d,.03))},
    /* 板鼓、木头 */
    *ban(k){const d=k.buf(.2);for(const[f,g,T]of[[1180,1,.035],[1790,.7,.026],[2660,.42,.018],[640,.4,.045]])k.mode(d,0,f,g,T,{gl:.05,gt:.006});k.burst(d,0,.007,3600,2400,.9,.6,{a:.0002});return k.norm(d)},
    /* 大锣：敲下去音往下沉，高的那一片慢半拍才涌上来 */
    *luo(k){const d=k.buf(2.8);for(const[m,g,T]of[[1,1,2.3],[1.007,.5,2.1],[1.48,.7,1.7],[2,.55,1.4],[2.63,.46,1.1],[3.31,.34,.9],[4.22,.24,.7],[5.4,.16,.55]]){k.mode(d,0,328*m,g,T,{gl:.24,gt:.34,a:.0015});yield}
      for(let i=0;i<14;i++){k.mode(d,0,k.U(1900,6400),k.U(.03,.09),k.U(.5,1.1),{a:k.U(.02,.09),gl:.05,gt:.3});if(i%5===4)yield}k.burst(d,0,.4,1500,700,.7,.3,{a:.001});yield;k.burst(d,0,1,4200,3000,.6,.09,{a:.05});yield;return k.norm(k.fade(d,.12))},
    /* 小锣：音往上翘，"台" */
    *xluo(k){const d=k.buf(1.1);for(const[m,g,T]of[[1,1,.9],[1.52,.55,.6],[2.03,.45,.5],[2.71,.32,.36],[3.43,.2,.26],[4.6,.12,.18]])k.mode(d,0,790*m,g,T,{gl:-.2,gt:.07,a:.001});k.burst(d,0,.09,3200,2300,.8,.25);return k.norm(k.fade(d,.08))},
    /* 铙钹 */
    *cha(k){const d=k.buf(1.3,2);for(let i=0;i<34;i++){k.mode(d,0,Math.pow(k.U(0,1),.8)*7200+1700,k.U(.04,.14),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.9,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return k.norm(k.fade(d,.1))},
    /* 丝绸、衣袖：一根根纤维擦过去，不是一片均匀的沙沙声 */
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<70;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*Math.sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return k.norm(k.fade(d,.04))},
    /* 手指擦着夜明珠、它里面在嗡：像沾水的手指磨玻璃杯口。四秒一圈 */
    *hum(k){const T=4,n=T*k.SR,d=k.buf(T,2),W=2*Math.PI/k.SR,F=f=>Math.round(f*T)/T,dr=k.wob(2,8,5),fm=new Float32Array(n/64+1);for(let i=0;i<fm.length;i++)fm[i]=1.3*(dr((i+1)*64/n)-dr(i*64/n))/64;                 // 手指的快慢不会一样，所以整个音高一直轻轻地晃
      /* 左声道是底，右声道不是右边、是另一层：拖得越远越听得见的、又急又紧的高分音。每个分音都是差一点点的两条，自己会一明一暗 */
      for(const[c,h0,h1,dep,m,g,df,g2]of[[0,3,26,.42,1,1,.75,.6],[0,3,26,.42,2.003,.42,1.25,.6],[0,3,26,.42,3.015,.2,2,.6],[0,3,26,.42,4.2,.08,2.5,.6],[1,20,60,.5,2.71,1,6.5,.8],[1,20,60,.5,4.98,.5,9.25,.8],[1,20,60,.5,7.8,.2,13,.8]]){
        const w=k.wob(h0,h1,8),o=d[c],a=F(294*m)*W,b=F(294*m+df)*W;let p=k.U(0,6),q=k.U(0,6),e=1,v=0;for(let i=0;i<n;i++){if((i&63)===0){e=g*Math.exp(dep*w(i/n));v=fm[i>>6]*m;if((i&8191)===0)yield}o[i]+=(Math.sin(p)+g2*Math.sin(q))*e;p+=a+v;q+=b+v}}
      yield;const x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=k.rn();for(const[c,f,q,g]of[[0,294,24,2.4],[0,1700,1,.07],[1,797,30,1.8],[1,2600,1.2,.11]]){const L=k.flt();L.set(f,q);for(let j=-19200;j<n;j++){if((j&32767)===0)yield;const i=j<0?j+n:j,y=L.bp(x[i]);if(j>=0)d[c][j]+=y*g*Math.sqrt(q)*.9}yield}
      return[k.norm([d[0]])[0],k.norm([d[1]])[0]]},
    /* 喉咙深处的低吼（也是打呼的底子）：每秒 25 到 45 下，快慢强弱都不整齐，所以不会像引擎 */
    *purr(k){const T=3,x=.35,n=(T+x)*k.SR|0,w=k.wob(1,4,3),w2=k.wob(3,12,5),w3=k.wob(2,9,4),q=t=>t/(T+x),a=yield*k.throat(n,{f:t=>60*(1+.16*w(q(t))+.08*w2(q(t))),P:t=>.035*(1+.2*w3(q(t))),Q:t=>.6+.07*w3(q(t)),j:()=>9,vf:t=>33*(1+.22*w2(q(t))),vd:()=>.62,m:t=>.45+.45*w3(q(t)),L:[.8,.56],r:.42,lo:95,lg:.7,nz:.9,hs:.02,dr:1.6,E:t=>Math.exp(.22*w2(q(t))),
      F:[[150,200,2.2,.8],[290,390,2.6,1],[520,690,3.2,.9],[880,1150,3.6,.6],[1500,1900,4,.3],[2500,3000,3,.12]]});return k.norm([k.wrap(a,x*k.SR|0)])},
    /* 吼：先是一口气冲出来，十几毫秒就满了，再绽开、变乱、往下掉；石洞在后面应它 */
    *roar(k){const SR=k.SR,D=1.8,n=(D+.12)*SR|0,p=k.U(.93,1.08),br=k.U(.11,.16),S=k.seg,w=k.wob(3,14,6),w2=k.wob(9,40,8),w3=k.wob(5,24,6),
      c={f:S([[0,64*p],[.04,94*p],[br,110*p],[br+.02,144*p],[.42,156*p],[.75,140*p],[1.05,114*p],[1.3,86*p],[1.5,66*p],[1.7,48*p],[1.8,38*p]]),P:S([[0,.05],[.05,.065],[.4,.075],[1,.065],[1.4,.045],[1.8,.02]]),Q:t=>S([[0,1],[.14,.8],[.26,.64],[.45,.56],[.65,.64],[.9,.53],[1.15,.6],[1.4,.5],[1.8,.66]])(t)+.03*w(t/2),j:S([[0,.5],[.3,.8],[.55,2],[.9,3.2],[1.8,6]]),
        vf:S([[0,40],[.3,70],[.8,62],[1.3,48],[1.8,30]]),vd:S([[0,.2],[.2,.45],[.6,.7],[1.2,.75],[1.8,.9]]),
        X:[[()=>3.02,S([[0,.2],[.1,.4],[.35,.62],[.8,.75],[1.15,.4],[1.4,.08],[1.8,0]]),.54,()=>3],[t=>6.4+.22*w3(t/2),S([[0,.1],[.12,.3],[.3,.7],[.62,.62],[.95,.3],[1.2,.05],[1.8,0]]),.6,()=>1.6]],
        m:t=>S([[0,.35],[.06,.62],[.25,1],[.75,.92],[1.1,.45],[1.4,.12],[1.8,0]])(t)+.05*w2(t/2),L:[.74,.5],r:.55,lo:100,lg:.75,nz:.55,hs:.03,dr:1.8,E:t=>S([[0,0],[.008,.8],[.03,1.05],[.09,.9],[.24,1.05],[.42,1.12],[.8,1.12],[1.1,1.25],[1.35,1.2],[1.56,.75],[1.72,.25],[1.84,0]])(t)*(1+.1*w2(t/2)),
        F:[[210,270,2,.9],[330,540,2.8,1.15],[540,940,3,1.1],[1060,1420,3.6,.8],[1800,2250,4,.6],[2650,3100,4,.42],[3600,4200,3.4,.24]]},
      a=yield*k.throat(n,c),d=k.buf(D+1.3,2),N=d[0].length;
      k.burst(d,0,.34,760,380,.6,.6,{a:.003});k.burst(d,0,.2,2300,1200,.7,.42,{a:.002});k.burst(d,.002,.4,4600,3400,.6,.15,{a:.006});k.mode(d,0,72,.5,.3,{gl:.5,gt:.05,a:.004});yield;
      for(const[t,l,r,f]of[[0,.8,.8,1],[.0071,.2,0,.6],[.0097,0,.2,.6],[.0133,-.16,.06,.5],[.0179,.05,-.16,.5],[.041,.13,.03,.3],[.057,.02,.13,.3]]){const i0=t*SR|0;let y=0;for(let i=0;i<n&&i+i0<N;i++){y+=(a[i]-y)*f;const z=f===1?a[i]:y;d[0][i+i0]+=z*l;d[1][i+i0]+=z*r}yield}
      return k.norm(k.fade(d,.1))},
    /* 出气到最后，两片大嘴唇"噗噜噜"地抖：越来越慢，一下比一下轻 */
    *flut(k){const d=k.buf(.8);let t=.01,i=0;while(t<.66){const x=t/.66,g=Math.sin(Math.min(1,(x+.12)*1.5)*1.57)*(1-x*.75)*k.U(.65,1.1);k.burst(d,t,.045,k.U(300,430),190,.9,.8*g,{a:.004});k.burst(d,t,.02,k.U(900,1300),700,1,.22*g,{a:.002});k.mode(d,t,k.U(88,104),.55*g,.05,{gl:.4,gt:.012,a:.004});t+=1/(23-10*x)*k.U(.82,1.2);if(i++%4===3)yield}return k.norm(d)},
    /* 眼睛睁开：石头和老皮摩擦 → 眼皮黏着的地方"嗤"地分开 → 青铜一样的嗡，涨到 0.34 秒最满 */
    *eye(k){const d=k.buf(2.1,2),U=k.U;let t=0,y=0;while(t<.47){const x=t/.47,g=(.3+.7*Math.sin(Math.min(1,x*1.1)*3))*(1-Math.pow(x,5))*U(.5,1.1);for(const[f,a,T]of[[238,.5,.05],[415,.55,.04],[730,.42,.03],[1240,.26,.02],[2050,.12,.012]])k.mode(d,t,f*U(.93,1.07)*(1+.12*x),a*g*.55,T,{p:U(-.4,.4),a:.0012});k.burst(d,t,.026,U(500,1100),700,1.1,.46*g,{a:.0015,p:U(-.4,.4)});t+=1/(38+46*Math.sin(x*3))*U(.7,1.35);if(++y%6===0)yield}yield;
      k.burst(d,0,.6,420,760,.8,.22,{a:.2});k.burst(d,.05,.5,1900,1200,.9,.08,{a:.18});for(let i=0;i<15;i++){const u=.085+.1*Math.pow(U(0,1),1.3),f=U(520,1700);k.mode(d,u,f*1.35,U(.12,.34),U(.012,.03),{gl:-.38,gt:.007,a:.001,p:U(-.5,.5)})}k.burst(d,.085,.09,900,3300,1.3,.42,{a:.02});k.burst(d,.13,.07,2600,1400,1.2,.2,{a:.004});yield;
      const n=d[0].length,SR=k.SR;for(const[f,g]of[[73.4,.45],[103.8,.3],[147,.55],[148.6,.4],[176,.22],[207.7,.5],[209.6,.36],[251,.24],[293.7,.42],[312,.34],[357,.2],[415.3,.34],[419,.24],[486,.2],[587,.2],[623,.18],[742,.14],[880,.13],[1049,.09],[1245,.08],[1520,.05],[1830,.035]]){
        const w=k.wob(4,30,6),w2=k.wob(3,16,4),p=U(-.45,.45),pk=.3+.09*Math.min(1,f/1200)+U(-.03,.04),dc=U(.28,.5)/Math.pow(f/150,.35);let ph=U(0,6.28),e=0,st=0;for(let i=0;i<n;i++){if((i&16383)===16383)yield;if((i&63)===0){const t=i/SR,x=t<pk?Math.pow(t/pk,2.6):Math.exp(-(t-pk)/dc);e=x*g*.4*Math.exp(.32*w(t/2.1));st=6.28318*f*(1+.05*(1-Math.min(1,t/pk))*-1-.014*Math.max(0,t-pk)+.0035*w2(t/2.1))/SR}ph+=st;const y=Math.sin(ph)*e;d[0][i]+=y*(1-p);d[1][i]+=y*(1+p)}yield}
      k.burst(d,.02,1.3,310,250,5,.16,{a:.3});yield;k.burst(d,.02,1.1,640,520,4,.09,{a:.3});yield;k.mode(d,.085,52,.5,.5,{gl:.5,gt:.08,a:.02});k.mode(d,.085,156,.22,.3,{gl:.4,gt:.08,a:.02});return k.norm(k.fade(d,.12))},
    /* 咬：40 毫秒空气被两排牙挤出去 → 牙先合上，头骨和金跟着撞，再过 65 毫秒整个头的重量压下来 → 牙磨几下，碎石掉一地 */
    *bite(k){const d=k.buf(2.6,2),h=.04,U=k.U,SR=k.SR;
      {const n=(h-.0015)*SR|0,F=k.flt(),G=k.flt();for(let i=0;i<n;i++){const x=i/n;if((i&31)===0){F.set(260*Math.pow(9,x),.8);G.set(1400*Math.pow(3.4,x),.9)}const e=Math.pow(x,1.7)*Math.min(1,(1-x)*18),y=(F.bp(k.rn())*1.9+G.bp(k.rn())*.9)*e;d[0][i]+=y*.5;d[1][i]+=y*.5}}
      for(const[t,g]of[[0,1],[.0021,.55],[.0046,.7],[.0072,.4],[.0113,.5]]){k.burst(d,h+t,.026,3000,1500,.55,1.5*g,{a:.00025,p:U(-.3,.3)});k.burst(d,h+t,.01,6200,4200,.6,.6*g,{a:.0002,p:U(-.4,.4)})}yield;                  // 一排牙不是同一刻碰到的
      for(let i=0;i<16;i++){const t=h+(i<5?0:U(0,.017)),f=U(620,1500),g=U(.2,.5)*(i<5?1.2:.8),p=U(-.7,.7);k.mode(d,t,f,g,U(.03,.07),{p});k.mode(d,t,f*2.31,g*.55,U(.014,.03),{p});k.mode(d,t,f*3.9,g*.28,.01,{p})}yield;                               // 牙：象牙那种又硬又短的"嗒"
      for(const[t,G]of[[0,1],[.065,.85]]){for(const[f,g,T]of[[138,.55,.42],[203,.8,.42],[291,1,.42],[407,1,.38],[566,.9,.32],[787,.75,.26],[1103,.52,.19],[1490,.34,.13]])k.mode(d,h+t,f*(t?.84:1)*U(.98,1.02),g*G,T,{gl:.12,gt:.018,a:t?.002:.0004,p:U(-.2,.2)});yield}      // 头骨撞头骨，两下
      for(const[f,g,T]of[[233,.3,1.1],[349,.36,1],[352.4,.24,.95],[517,.38,.85],[689,.32,.75],[931,.3,.62],[1277,.25,.5],[1723,.2,.42],[2390,.15,.32],[3170,.1,.24],[4270,.07,.18]]){k.mode(d,h,f,g*.5,T,{gl:.02,gt:.06,p:U(-.5,.5)})}yield;                              // 金
      {const n=.7*SR|0,i0=h*SR|0;let ph=0;for(let i=0;i<n;i++){const t=i/SR,f=41+70*Math.exp(-t/.04);ph+=6.28318*f/SR;const y=Math.tanh(Math.sin(ph)*3)*Math.exp(-t/.12)*Math.min(1,t/.0012)*.62;d[0][i0+i]+=y;d[1][i0+i]+=y}}yield;                     // 最底下那一沉（压过的，所以上面带着泛音）
      k.burst(d,h,.62,760,330,.5,1.7,{a:.0008});yield;k.burst(d,h+.002,.42,1700,800,.6,.85,{a:.002});yield;k.burst(d,h+.065,.62,560,300,.55,1.4,{a:.003});k.burst(d,h,.5,300,140,.6,.24,{k:'l',a:.002});yield;
      for(const c of d){const F=k.flt();for(let i=(h+.006)*SR|0,i0=i,n=c.length;i<n;i++){const t=(i-i0)/SR;if((i&31)===0)F.set(1300+11000*Math.exp(-t/.022)+1500*Math.exp(-t/.16),.6);c[i]=F.lp(c[i])}yield}                                        // 高音先死，低的留着：让出位置给牙、碎石和裂开的玻璃
      for(const[t,g,p]of[[.011,.45,-.8],[.0165,.42,.8],[.027,.36,-.6],[.0395,.34,.7],[.058,.28,-.9],[.083,.24,.9],[.121,.18,-.7],[.163,.15,.7]]){k.burst(d,h+t,.03,1500-t*4000,700,.7,g*1.2,{a:.0008,p});k.mode(d,h+t,310-t*600,g*.4,.05,{p})}yield;                   // 石壁把它一下下弹回来
      let t=h+.075,j=0;while(t<h+.4){const x=(t-h-.075)/.325,g=(1-x*.7)*U(.4,1);for(const f of[540,905,1460,2380])k.mode(d,t,f*U(.95,1.05)*(1-.1*x),g*.44*(f>2e3?.55:1),.024,{p:U(-.4,.4)});k.burst(d,t,.018,U(1300,2600),1500,1.2,.55*g,{p:U(-.4,.4)});t+=1/(88-50*x)*U(.65,1.4);if(++j%8===0)yield}yield;                    // 牙磨牙
      for(let i=0;i<44;i++){const x=Math.pow(U(0,1),1.5),t=h+.14+x*1.5,f=U(780,3400)*(1-.25*x),g=U(.1,.44)*Math.pow(1-x,1.2)+.02,p=U(-.9,.9);k.mode(d,t,f,g,U(.012,.045),{p});k.mode(d,t,f*1.72,g*.5,.014,{p});k.burst(d,t,.012,f*1.4,f,1.2,g*.8,{p});if(U(0,1)<.4){k.mode(d,t+U(.05,.09),f*1.03,g*.45,.02,{p});k.burst(d,t+.07,.008,f*1.5,f,1.2,g*.3,{p})}if(i%12===11)yield}      // 碎石
      k.burst(d,h+.05,1.6,2600,1600,.5,.04,{a:.1});yield;for(const[f,g,T]of[[55,.12,1.5],[82,.13,1.4],[123,.14,1.3],[185,.12,1.2],[277,.09,1]])k.mode(d,h+.01,f,g,T,{a:.05,p:U(-.4,.4)});yield;
      k.norm(d,1);yield;for(const c of d)for(let i=0;i<c.length;i++)c[i]=Math.tanh(c[i]*1.9);yield;return k.norm(k.fade(d,.2))},                                    // 整个压实
    /* 玻璃裂开（不碎、不掉）：先"啪"一下又硬又干 → 裂纹往两边跑，十几二十下细碎的"嗒"，越来越疏 → 两三声很短很轻的玻璃响 → 之后零零星星再裂几下 */
    *glass(k){const d=k.buf(1.25,2),U=k.U,tk=(t,g,p,f,T)=>{k.burst(d,t,T,f,f*U(.75,.95),1.5,g,{a:.00012,p});k.mode(d,t,f*U(.96,1.04),g*.42,T*1.3,{a:.0001,p,c:k.rn()>0});k.mode(d,t,f*U(1.38,1.72),g*.24,T*.8,{a:.0001,p:p*.6})};
      k.burst(d,0,.006,5600,3600,.75,1.5,{a:.0001});k.burst(d,.0004,.004,4200,3100,1.1,.9,{a:.0001,p:U(-.3,.3)});k.burst(d,.0011,.005,6900,5200,1.2,.6,{a:.0001,p:U(-.5,.5)});for(const f of[2380,3270,4460,6120])k.mode(d,0,f*U(.94,1.06),.34,U(.004,.009),{a:.0001,p:U(-.4,.4)});yield;
      for(let i=0,n=Math.round(U(14,22));i<n;i++){const x=Math.min(1,Math.pow((i+U(.1,.9))/n,1.55)),s=k.rn()<0?-1:1;tk(.005+.115*x,(1.05*Math.pow(1-x,.8)+.12)*U(.5,1),s*Math.min(.95,U(.15,.45)+.6*x),Math.exp(U(Math.log(2500),Math.log(9000))),U(.002,.006))}yield;
      for(let i=0,n=2+(k.rn()>0?1:0);i<n;i++){const t=[.006,.031,.068][i]*U(.8,1.25),dt=U(.95,1.05),p=U(-.7,.7),g=.13*U(.7,1)*(1-.2*i);for(const[f,a,T]of[[2100,.8,.14],[3400,1,.115],[5200,.75,.085],[7900,.5,.06]])if(k.rn()>-.75)for(const e of[1,1+U(.004,.013)])k.mode(d,t,f*dt*U(.985,1.015)*e,g*a*(e>1?.6:1),T*U(.75,1),{a:.0002,p,c:k.rn()>0});k.burst(d,t,.003,6800,5200,1,g*1.6,{a:.0001,p})}yield;
      for(let i=0,n=Math.round(U(3,6));i<n;i++){const t=.25+.85*(i+U(.05,.95))/n,p=U(-.9,.9),f=U(2800,7600);tk(t,U(.16,.36)*(1.15-t*.7),p,f,U(.002,.006));if(k.rn()>.35)tk(t+U(.011,.034),U(.08,.16),p*.8,f*U(1.05,1.3),.003)}k.norm(d,2);for(const c of d)for(let i=0;i<c.length;i++)c[i]=Math.tanh(c[i]);return k.norm(d)},
    /* 十几个人围着桌子一起喊"好——！"，再拍几下手：每个人的嗓子、快慢、喊的字都不一样 */
    *crowd(k){const d=k.buf(2.2,2),U=k.U,SR=k.SR,VW={a:[760,1180,2500],o:[480,820,2450],u:[360,780,2300],e:[520,1850,2500],i:[330,2150,2900]},wd=['ao','ao','ao','oa','au','ei','ao','wa','ei','ao','oa','au','ao'];VW.w=VW.u;
      for(let v=0;v<13;v++){const fem=v%2,b=(fem?U(250,340):U(135,195)),t0=v<4?U(0,.05):U(.03,.32),T=U(.75,1.5),A=VW[wd[v][0]],B=VW[wd[v][1]],sc=fem?1.12:U(.94,1.02),p=U(-.75,.75),n=T*SR|0,i0=t0*SR|0,F=[k.flt(),k.flt(),k.flt()],f0=k.seg([[0,b*1.05],[.22*T,b*U(1.45,1.8)],[.55*T,b*U(1.2,1.5)],[T,b*.82]]),g=U(.6,1),w=k.wob(3,9,4);let ph=0,f=b,e=0,jt=0,lp=0;
        for(let i=0;i<n;i++){const t=i/SR;if((i&8191)===8191)yield;if((i&63)===0){const x=t/T,m=Math.min(1,Math.max(0,(x-.25)/.45));for(let q=0;q<3;q++)F[q].set((A[q]+(B[q]-A[q])*m)*sc,[5,7,8][q]);f=f0(t)*(1+.014*w(x));e=Math.min(1,t/.05)*Math.pow(Math.min(1,(1-x)/.55),1.4)*g}jt+=(k.rn()-jt)*.01;ph+=f*(1+jt*.5)/SR;if(ph>=1)ph-=1;const s=ph<.6?Math.sin(ph/.6*3.1416)*ph:0,y=(s-lp)*7+k.rn()*.05*(t<.07?4:1);lp=s;const o=(F[0].bp(y)+F[1].bp(y)*.7+F[2].bp(y)*.35)*e;d[0][i0+i]+=o*(1-p*.6);d[1][i0+i]+=o*(1+p*.6)}yield}
      for(let i=0;i<46;i++){const t=.18+U(0,1)*1.75,f=U(850,2100);k.burst(d,t,U(.014,.03),f,f*.8,1.6,U(.1,.34)*(1-Math.max(0,t-1)*.75),{p:U(-.8,.8)});if(i%16===15)yield}return k.norm(k.fade(d,.25))}
  };
}
// ===== 玩法和动作 =====
const KEY='lz1',NMAX=10;
const S={n:4,nm:[],snd:1,best:0,win:[],bit:[],g:null,seen:0,end:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();
 S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,8)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,NP)?o.best:0;S.seen=o.seen?1:0;S.end=isInt(o.end,0,9e15)?o.end:0;
 for(const q of['win','bit'])S[q]=Array.from({length:NMAX},(_,i)=>Array.isArray(o[q])&&isInt(o[q][i],0,9999)?o[q][i]:0);if(!(Date.now()-S.end<216e5)){S.win.fill(0);S.bit.fill(0)}S.g=okGame(o.g)})();      // 隔了六个钟头，算是另外一场聚会，赢几次、被咬几次重新算
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
// 一局：w 哪一颗会惊醒它（开局就抽好）；seq 按顺序记谁拿了哪一颗；其他都从这两样算出来，存档坏了就不接
function okGame(g){try{if(!g||!isInt(g.n,1,NMAX)||!isInt(g.w,0,NP-1)||!isInt(g.cur,0,g.n-1)||!isInt(g.got,0,NP)||!['turn','play','res'].includes(g.ph)||!Array.isArray(g.seq)||g.seq.length>NP)return null;const u=new Set();for(let i=0;i<g.seq.length;i++){const q=g.seq[i];if(!Array.isArray(q)||!isInt(q[0],0,NP-1)||!isInt(q[1],0,g.n-1)||u.has(q[0]))return null;u.add(q[0]);if(q[0]===g.w&&i!==g.seq.length-1)return null}
 const hit=g.seq.length&&g.seq[g.seq.length-1][0]===g.w;if(g.ph==='res'?!hit&&g.n>1:hit)return null;return{n:g.n,w:g.w,cur:g.cur,got:g.got,ph:g.ph,seq:g.seq.map(q=>[q[0],q[1]]),done:!!g.done}}catch(e){return null}}
const left=g=>NP-g.seq.length,bitten=g=>{const q=g.seq[g.seq.length-1];return q&&q[0]===g.w?q[1]:-1};
const count=(g,i)=>g.seq.reduce((a,q)=>a+(q[1]===i&&q[0]!==g.w?1:0),0);
// 被咬的人珠子全没；其他人里最多的赢，同样多就并列；大家都是 0 就没有赢家
function result(g){const b=bitten(g),c=Array.from({length:g.n},(_,i)=>i===b?0:count(g,i)),top=Math.max(0,...c.filter((_,i)=>i!==b));return{b,c,top,win:top>0?c.map((_,i)=>i).filter(i=>i!==b&&c[i]===top):[]}}
const tenOf=g=>g&&g.ph!=='res'?Math.pow(1-(left(g)-1)/(NP-1),1.15):0;
let busy=false,mode='boot';const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const A={x:0,y:0,z:0,p:0,yw:0,ro:0,jaw:null,jawV:0,lid:0,look:null,still:0,clo:0,push:0,fov:0,shake:0,shT:0,roll:0,ts:1,day:0,dim:1,plI:1,hand:0,moon:1};
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const shake=(a)=>{if(calm.matches)a*=.3;A.shake=Math.max(A.shake,a)};
// 不管上一局演到哪里（还瞪着眼、天还亮着），都顺顺地回到睡着的样子
const REST={x:0,y:0,z:0,p:0,yw:0,ro:0,lid:0,push:0,fov:0,day:0,dim:1,plI:1,hand:0,moon:1,fire:0};
function settle(){for(const q of RUN)q.kill();RUN.clear();const a={},e=D.eyeE||0,r=V.ray||0,c=V.ck;for(const k in REST)a[k]=A[k]||0;Object.assign(A,{still:0,ts:1,jaw:null,look:null,lidL:null,shake:0});V.rad=0;V.ca=0;V.wv[3]=0;GR.on=false;HL.on=false;for(const p of PT)p.L=Math.min(p.L,(p.l>0?p.l:0)+.45);
 seq().tw(0,.8,k=>{for(const q in REST)A[q]=mix(a[q],REST[q],k);D.eyeE=e*(1-k);V.ray=r*(1-k);V.ck=c*(1-ss(0,.7,k))},EZ.io)}
// —— 开局 ——
function newRound(first){settle();S.g={n:S.n,w:fair(NP),seq:[],cur:clamp(first|0,0,S.n-1),got:0,ph:'turn',done:false};save();XB.length=0;awake(true);
 busy=true;setM('deal');A.clo=0;const T=seq();T.tw(0,.75,k=>{A.jawV=.24*Math.sin(k*PI)});sfx.growl(.25,.7);
 PL.forEach((p,i)=>{p.on=false;p.free=false;p.sd=Math.random();p.dk=0;p.ck=0;p.c=PCOL.slice();p.r=DR.r||.115;p.I=1});const o=[...PL.keys()].sort(()=>Math.random()-.5);
 o.forEach((i,k)=>{const t=.42+k*.062;T.at(t,()=>{PL[i].on=true;if(k%2===0)sfx.tray(k)}).tw(t,.34,e=>{const p=PL[i];p.dy=mix(.85,0,e*e);p.I=mix(2.2,1,e)}).tw(t+.34,.16,e=>{PL[i].dy=.045*Math.sin(e*PI)})});
 T.at(1.42,()=>{PL.forEach(p=>p.dy=0);busy=false;setM('turn')})}
function syncPearls(g){PL.forEach((p,i)=>{p.on=!g||!g.seq.some(q=>q[0]===i);p.free=false;p.dy=0;p.dk=0;p.ck=0;p.I=1;p.r=DR.r||.115;p.c=PCOL.slice()})}
function ready(){const g=S.g;if(!g||busy)return;g.ph='play';save();sfx.turn();haptic(14);setM('play')}
function pass(){const g=S.g;if(!g||busy||g.ph!=='play'||!g.got)return;if(g.n===1){bank();return}sfx.pass();g.cur=(g.cur+1)%g.n;g.got=0;g.ph='turn';save();setM('turn')}
// 一个人玩：见好就收
function bank(){const g=S.g,c=count(g,0);g.ph='res';g.done=true;const rec=c>S.best;if(rec)S.best=c;g.rec=rec;save();sfx.win(rec?2:c>6?1:0);if(c>2)rain(rec?70:30);awake(false);setM('res')}
// —— 手：按住一颗，往外拉 ——
const GR={on:false,i:-1,id:null,x0:0,y0:0,x:0,y:0,ox:0,oy:0,k:0,free:false,t:0,sx:new Spr(0,260,26),sy:new Spr(0,260,26),dep:new Spr(5,150,22),d0:5,lk:0};
const reach=()=>clamp(Math.min(G.cw,G.ch)*.26,84,130);
function pick(x,y){let b=-1,bd=1e9;for(let i=0;i<NP;i++){const p=PL[i];if(!p.on)continue;const q=scr2(p.p),rr=Math.abs(scr2(V3.add(p.p,[p.r,0,0]))[0]-q[0]),d=Math.hypot(x-q[0],y-q[1]);if(d<Math.max(30,rr*1.35)&&d<bd){bd=d;b=i}}return b}
function grab(i,x,y,id){const p=PL[i],q=scr2(p.p);Object.assign(GR,{on:true,i,id,x0:x,y0:y,x,y,ox:q[0]-x,oy:q[1]-y,k:0,free:false,t:0,d0:q[2],lk:0});GR.sx.set(q[0]);GR.sy.set(q[1]);GR.dep.set(q[2]);Object.assign(HL,{on:true,p:p.p.slice(),r:p.r,I:1.15,sd:p.sd,dk:0,ck:0,c:p.c.slice()});p.on=false;sfx.touch(i);haptic(9);ui.hint('')}
function dragStep(dt){if(!GR.on)return;GR.t+=dt;const dx=GR.x-GR.x0,dy=GR.y-GR.y0,tr=Math.hypot(dx,dy),T=reach();const st=22;
 if(!GR.free&&tr>st){GR.free=true;haptic(7);A.jawV-=.05}
 const e=GR.free?1:.28,lift=GR.free?ss(st,T,tr)*Math.min(54,G.ch*.07):0;GR.sx.to=GR.x0+GR.ox+dx*e;GR.sy.to=GR.y0+GR.oy+dy*e-lift;GR.k=clamp((tr-st*.4)/(T-st*.4));
 const near=GR.d0*.52;GR.dep.to=GR.free?mix(GR.d0-.9,near,ss(0,1,GR.k)):GR.d0-.28;GR.sx.step(dt);GR.sy.step(dt);GR.dep.step(dt);HL.p=unproj(GR.sx.x,GR.sy.x,Math.max(1.1,GR.dep.x));HL.I=1.15+.35*GR.k;sfx.hold(GR.k);A.hand=GR.k;if(GR.k>=1)commit(GR.i)}
function letBack(){const i=GR.i,p0=HL.p.slice(),p=PL[i];GR.on=false;sfx.release(true);const T=seq();busy=true;T.tw(0,.26,k=>{const q=M4.pt(D.J,DR.slots[i]);HL.p=V3.mix(p0,q,k);HL.p[1]+=.10*Math.sin(k*PI);HL.I=mix(1.4,1,k)},EZ.io).at(.26,()=>{HL.on=false;p.on=true;busy=false})}
// 轻轻点一下：自动提出来
function autoPull(){const i=GR.i;GR.on=false;busy=true;const x=GR.sx.x,y=GR.sy.x,d0=GR.d0,T=seq(),tx=mix(x,G.cw/2,.35)+(FR.x+FR.w/2-G.cw/2)*.35,ty=y+reach()*.62;let pop=false;
 T.tw(0,.46,k=>{const e=EZ.io(k);if(k>.22&&!pop){pop=true;haptic(7)}HL.p=unproj(mix(x,tx,e),mix(y,ty,e)-26*Math.sin(k*PI),mix(d0-.2,d0*.52,EZ.io(k)));HL.I=1.15+.35*k;A.hand=k;sfx.hold(k)}).at(.47,()=>commit(i))}
// —— 拿出来了：停住，等结果。每一颗都一样停，不给假暗示 ——
function commit(i){const g=S.g;GR.on=false;GR.i=-1;busy=true;const safe=i!==g.w,who=g.cur;g.seq.push([i,who]);g.got++;if(!safe){g.ph='res';g.done=true;S.end=Date.now();S.bit[who]++;const r=result(g);r.win.forEach(j=>S.win[j]++)}save();
 setM('hold');sfx.release(false);sfx.hush();A.still=1;const T=seq(),p0=HL.p.slice(),c=holdSpot(),H=.86+.30*tenOf(g);haptic(16);
 T.tw(0,.30,k=>{HL.p=V3.mix(p0,c,k);HL.I=mix(1.5,1.05,k)},EZ.io).tw(0,.30,k=>{A.dim=mix(1,.60,k);A.plI=mix(1,.34,k);A.push=.07*k;A.hand=1-k},EZ.io)
  .tw(.30,H-.30,k=>{HL.p=V3.add(c,[0,.012*Math.sin(k*9),0]);HL.I=1.05+.5*Math.exp(-Math.pow((k-.45)*9,2))+.12*k;A.push=.07+.05*k})
  .at(H,()=>{T.kill();safe?safeFx(g):wakeFx(g,who)})}
function holdSpot(){const x=FR.x+FR.w/2,y=FR.y+FR.h*.60;return unproj(x,y,Math.max(2.1,V3.len(V3.sub(V.eye,V.tgt))*.50))}
// —— 平安：由白变金，落进手里 ——
const GOLDC=[1,.72,.30];
function safeFx(g){const n=g.seq.length-1,T=seq(),p0=HL.p.slice(),st=g.got;A.still=0;sfx.take(n);haptic(st>2?[14,30,22]:18);shake(.004);burst(p0,34+st*12,GOLDC,1.7);wave(p0,.006+.004*Math.min(st,5),.5,.5);ui.pop(st>1?'连拿'+(st===2?'两':CJK[st-1])+'颗':'平安');
 BR.go('out',1.5);
 T.tw(0,.12,k=>{HL.I=mix(1.2,4.2,k);HL.c=V3.mix(PCOL,[1,.80,.42],k)}).tw(.12,.3,k=>{HL.I=mix(4.2,1.5,k)},EZ.out3).tw(0,.35,k=>{A.dim=mix(.60,1,k);A.plI=mix(.34,1,k);A.push=.12*(1-k)},EZ.out2);
 const d0=V3.len(V3.sub(p0,V.eye));T.tw(.34,.42,k=>{const t=ui.trayAt(),q=scr2(p0),e=EZ.in2(k);HL.p=unproj(mix(q[0],t[0],e),mix(q[1],t[1],e)-46*Math.sin(k*PI),mix(d0,d0*.92,k));HL.r=(DR.r||.115)*mix(1,.42,EZ.in2(k))})
  .at(.76,()=>{HL.on=false;sfx.tray(count(g,g.cur)-1);haptic(6);ui.tray(true)}).at(.84,()=>{busy=false;if(!S.seen){S.seen=1;save()}setM('play')})}
// —— 惊醒：全黑 → 睁眼 → 天亮、大吼 → 扑过来咬合 ——
const BT=(typeof LSnd!=='undefined'&&LSnd.HIT)||{},T_BITE=BT.bite??.04,T_EYE=BT.eye??.34,T_HIT=BT.roar??.017;
// 喇叭自己慢多少（接蓝牙音箱会慢一两百毫秒）：声音提早这么多叫，听到的那一刻才跟画面同一格
const spk=()=>{const v=sfx.lag();return typeof v==='number'&&v>0?v:0};
// 三种醒法轮着来，不会连着两次一样：e 睁眼，r 大吼，l 扑过来（都从珠子熄灭那一刻算起）
// 0 猛地睁眼、长长一吼；1 装作没事，还打了一声呼噜，突然扑过来；2 先睁一只眼，左看右看，再盯住你
const WK=[{e:1.10,r:1.92,l:3.20},{e:2.62,r:2.80,l:3.50},{e:1.05,r:3.05,l:4.20}];let wkL=-1;
function wakeFx(g,who){const vs=wkL<0?[0]:[0,1,2].filter(q=>q!==wkL),v=A.wk??vs[Math.floor(Math.random()*vs.length)],K=WK[v],T=seq(),p0=HL.p.slice(),rr=R(.05,.13)*(Math.random()<.5?1:-1);wkL=v;ui.pop('');setM('wake');awake(true);const lg=spk();
 // 龙珠一颗颗灭掉
 T.tw(0,.16,k=>{HL.ck=k;HL.I=mix(1.2,.5,k)}).tw(.10,.34,k=>{HL.dk=k;HL.I=.5*(1-k);HL.ck=1-k*.85},EZ.io).tw(0,.42,k=>{A.plI=.34*(1-k);A.dim=mix(.60,.80,k);A.moon=mix(1,.10,k)},EZ.io).at(.02,()=>{haptic(20)})
  .at(.44,()=>{burst(p0,16,[1,.34,.08],.7,3);HL.on=false}).at(.52,()=>sfx.heart(.7,1)).at(.60,()=>crack(BITE.at));
 // 睁眼
 const eyes=(t,d,f)=>T.at(t-T_EYE+.10-lg,()=>sfx.eye()).at(t+.04,()=>haptic(30)).tw(t,d,k=>{A.lid=mix(f,1,k);A.lidL=null},EZ.out3).tw(t-.02,Math.max(.12,d*1.5),k=>{D.eyeE=mix(f?.9:0,1.5,k);D.pup=mix(f?.42:1,.10,EZ.out3(k))});
 if(v===0)eyes(K.e,.30,0);
 else if(v===1){T.tw(.85,.5,k=>{A.moon=mix(.10,.42,k)},EZ.io).at(.92,()=>{sfx.breathIn(.62,.15);FLR.to=.9}).tw(.92,.62,k=>{A.z=.05*k;A.p=-.03*k},EZ.io).at(1.62,()=>{sfx.breathOut(.8,.15);FLR.to=.3}).tw(1.62,.8,k=>{A.z=.05*(1-k);A.p=-.03*(1-k)},EZ.io);eyes(K.e,.09,0)}
 else{T.at(K.e,()=>sfx.growl(.35,.8)).tw(K.e,.55,k=>{A.lidL=.46*k;D.eyeE=.9*k;D.pup=mix(.8,.42,k)},EZ.io).at(K.e,()=>{A.look=[-.4,.5,4.5]});const lk=(t,d,a,b)=>T.tw(t,d,k=>{A.look=V3.mix(a,b,k)},EZ.io),q=[[-.4,.5,4.5],[-3.4,.1,3.6],[3.2,.2,3.6]];lk(K.e+.50,.22,q[0],q[1]);T.tw(K.e+.72,.30,k=>{A.lid=.50*k},EZ.io);lk(K.e+1.02,.30,q[1],q[2]);T.tw(K.e+1.40,.12,k=>{A.look=V3.mix(q[2],V.eye,k);if(k>=1)A.look=null},EZ.io);eyes(K.e+1.46,.14,.5)}
 T.tw(.98,Math.max(.4,K.r-.98),k=>{A.push=mix(.12,.20,k)},EZ.io)
 // 天亮
  .at(K.r+.03-T_HIT-lg,()=>sfx.roar(K.l-K.r+.27)).at(K.r,()=>{haptic([60,30,120]);A.still=2;shake(.022);roarFx();wave(M4.pt(D.H,[0,-.3,.9]),.075,.8,1.4)}).tw(K.r,.30,k=>{A.day=k;A.dim=mix(.80,1,k);V.ray=.48*k;A.fire=k;A.moon=mix(.10,1,k)},EZ.out2)
  .tw(K.r-.02,.34,k=>{A.z=-.62*k;A.p=-.20*k;A.y=.16*k;A.jaw=mix(DR.jaw.play,DR.jaw.max,k);A.fov=.05*k;A.push=mix(.20,0,k);A.ro=-rr*.6*k},EZ.out3)
  .tw(K.r+.32,K.l-K.r-.30,k=>{const j=(1-k*.4);A.jaw=DR.jaw.max-.10*Math.abs(Math.sin(k*(K.l-K.r-.30)*23.5))*j;shake(.013*j);V.rad=.022*Math.max(0,1-k*4);V.ray=.48-.12*k});
 // 扑、咬
 const t0=K.l,tL=.30,tB=t0+tL;T.at(t0+tL*.62,()=>PL.forEach(p=>{p.on=false}));T.at(tB-T_BITE-lg,()=>sfx.bite()).at(tB+.02-T_HIT-lg,()=>sfx.glass(1)).tw(t0,tL,k=>{const e=EZ.in3(k),q=biteSpot();A.x=mix(0,q[0],e);A.y=mix(.16,q[1],e);A.z=mix(-.62,q[2],e);A.p=mix(-.20,q[3],e);A.ro=mix(-rr*.6,rr,e);A.fov=mix(.05,.52,e);V.rad=.40*e;A.jaw=mix(DR.jaw.max-.06,DR.jaw.max+.06,ss(0,.5,k))})
  .tw(tB-.055,.075,k=>{A.jaw=mix(DR.jaw.max+.06,-.005,k)},EZ.in2)
  .at(tB+.02,()=>{haptic([110,30,60]);shake(.075);A.ts=.22;V.rad=.0;V.ca=.016;V.ck=1;biteFx();wave(V3.add(V.eye,V3.nz(V3.sub(V.tgt,V.eye)),1.1),.06,.45,1.2)}).tw(tB+.02,.10,k=>{A.dim=mix(1,.34,k);V.ray=.6*(1-k)}).tw(tB+.12,.40,k=>{A.dim=mix(.34,.80,k);V.ca=.016*(1-k)},EZ.out2)
  .tw(tB+.02,.13,k=>{V.ckr=.06+2.1*k},EZ.out2).tw(tB+.03,.5,k=>{A.jaw=.045*Math.sin(k*PI*3)*(1-k)})
  .at(tB+.09,()=>{A.ts=1}).at(tB+.52,()=>{ui.big(g.n>1?nameOf(who):'');sfx.lose();haptic([30,40,30])})
 // 退回去，瞪着你，喷一口气
  .tw(tB+.62,.95,k=>{const q=biteSpot(),e=1-k;A.x=q[0]*e;A.y=q[1]*e;A.z=mix(.35,q[2],e);A.p=q[3]*e;A.ro=rr*e;A.fov=.52*e;A.day=mix(.42,1,e);A.fire=e;D.eyeE=mix(1.1,1.5,e)},EZ.io).tw(tB+.8,.8,k=>{A.lid=mix(1,.52,k)},EZ.io)
  .at(tB+1.15,()=>snort()).at(tB+1.45,()=>{A.still=0;A.clo=1;A.jaw=null;endRound()}).tw(tB+3.1,1.7,k=>{A.lid=.52*(1-k);A.day=.42*(1-k);A.z=.35*(1-k);D.eyeE=1.1*(1-k)},EZ.io)}
// 嘴的正中间刚好贴到镜头前：d 离镜头多远（越近，牙越大），y 上下挪，让咬合的那条线在画面中间
const BITE={d:.9,y:-.10,at:.44};
function biteSpot(){const f=V3.nz(V3.sub(V.tgt,CB.eye)),pt=-Math.asin(clamp(f[1],-.6,.6))*-1,d=BITE.d*clamp(.66/(Math.tan((FV+.52)/2)*(G.cw||innerWidth)/(G.ch||innerHeight)),.95,2.05),t=V3.add(CB.eye,f,d);const a=-Math.asin(clamp(-f[1],-.6,.6));const mL=[0,-.12,1.12],nk=[0,.1,-1.9],R=M4.X(a),q=V3.add(nk,M4.dir(R,V3.sub(mL,nk)));return[t[0]-q[0],t[1]-q[1]+BITE.y,t[2]-q[2],a]}
function endRound(){const g=S.g;busy=false;const r=result(g);setM('res');if(g.n===1){S.best=Math.max(S.best,0);save();return}if(r.win.length){sfx.win(r.top>=5?3:r.top>=3?2:1);rain(24+r.top*12)}else sfx.win(0);awake(false)}
// —— 碎光、雾、金雨 ——
function burst(p,n,c,sp,k=1){for(let i=0;i<n;i++){const a=R(0,TAU),b=Math.acos(R(-1,1)),v=sp*Math.pow(Math.random(),.6),fl=k===1&&i%3===0;emit({x:p[0],y:p[1],z:p[2],vx:Math.sin(b)*Math.cos(a)*v,vy:Math.cos(b)*v+.35,vz:Math.sin(b)*Math.sin(a)*v*.6+.25,k:fl?1:k===3?3:0,s:fl?R(.008,.02):k===3?R(.005,.009):R(.010,.030),c:c.map(x=>x*(fl?1.4:k===3?4:1.7)),L:fl?R(1.1,2.1):R(.4,.95),g:fl?1.2:.5,dr:fl?2.2:2.8,r:R(0,TAU),r2:R(0,TAU),w:R(-5,5),w2:R(5,13),fi:.02,fo:.35,st:R(3,7)})}}
function puff(p,v,n,c,a,s0=.07,gr=.34,L=2){for(let i=0;i<n;i++)emit({x:p[0]+R(-.03,.03),y:p[1]+R(-.02,.02),z:p[2]+R(0,.05),vx:v[0]+R(-.09,.09),vy:v[1]+R(-.07,.07),vz:v[2]+R(-.1,.1),k:2,s:s0*R(.7,1.3),gr:gr*R(.7,1.2),c,a:a*R(.7,1.2),L:L*R(.7,1.2),dr:1.15,g:-.05,r:R(0,TAU),r2:R(0,9),w:R(-.35,.35),fi:.18,fo:L*.6})}
function roarFx(){const m=M4.pt(D.H,[0,-.35,.9]);for(let i=0;i<14;i++)puff([m[0]+R(-.5,.5),m[1]+R(-.45,.15),m[2]],[R(-1.7,1.7),R(-1.2,.2),R(2.2,4.4)],1,[.22,.095,.028],.09,.13,.8,.7);for(let i=0;i<70;i++)emit({x:m[0]+R(-.45,.45),y:m[1]+R(-.35,.2),z:m[2],vx:R(-2.2,2.2),vy:R(-.8,2.4),vz:R(1.5,5),k:i%3?0:3,st:R(3,6),r:R(0,TAU),s:i%3?R(.006,.017):R(.004,.007),c:[4.2,1.7,.40],L:R(.5,1.6),dr:1.2,g:.3,fi:.03,fo:.4})}
function biteFx(){const e=V.eye,f=V3.nz(V3.sub(V.tgt,V.eye)),c=V3.add(e,f,1.02);for(let i=0;i<70;i++){const x=R(-.62,.62),a=R(-1,1);emit({x:c[0]+x,y:c[1]+R(-.03,.03),z:c[2]+R(0,.1),vx:x*2.2+R(-.6,.6),vy:a*R(.6,2.6),vz:R(.2,1.6),k:3,s:R(.004,.009),st:R(4,11),r:Math.atan2(a,x+R(-.4,.4)),c:[5,2.6,.9],L:R(.22,.7),dr:2.2,g:2.2,fi:.01,fo:.3})}
 for(let i=0;i<26;i++)emit({x:c[0]+R(-.55,.55),y:c[1]+R(-.05,.05),z:c[2]+R(0,.1),vx:R(-1.2,1.2),vy:R(-.6,1.8),vz:R(.1,1.1),k:4,s:R(.004,.0115),c:[.66,.55,.36],L:R(.7,1.5),dr:.8,g:3.4,r:R(0,TAU),r2:R(0,TAU),w:R(-9,9),w2:R(6,16),fi:.01,fo:.3});puff([c[0]-.4,c[1],c[2]],[-.7,.1,.6],7,[.30,.17,.075],.16,.12,.7,1.1);puff([c[0]+.4,c[1],c[2]],[.7,.1,.6],7,[.30,.17,.075],.16,.12,.7,1.1)}
function snort(){for(const s of[1,-1]){const q=M4.pt(D.H,[s*DR.nostril[0],DR.nostril[1],DR.nostril[2]+.1]);puff(q,[s*.55,-.25,1.7],10,[.80,.56,.34],.20,.07,.55,1.3)}sfx.breathOut(.9,.8);FLR.to=1;setTimeout(()=>FLR.to=0,350)}
function rain(n){for(let i=0;i<n;i++)emit({x:R(-1.5,1.5),y:R(1.9,3.4),z:R(.6,2.6),vx:R(-.1,.1),vy:R(-.5,-.1),vz:R(-.05,.05),k:1,s:R(.010,.024),c:[1.35,.92,.38],L:R(3.5,6),l:-R(0,1.6),dr:1.1,g:.42,r:R(0,TAU),r2:R(0,TAU),w:R(-2,2),w2:R(3,8),fi:.2,fo:1})}
// —— 睡着的龙：呼吸、心跳、越来越不安（只跟剩几颗有关，跟你碰哪一颗无关） ——
const FLR=new Spr(0,60,13);
const BR={ph:'h2',t:0,d:.6,v:0,from:0,em:0,go(p,d){this.ph=p;this.t=0;this.d=d;this.from=this.v;const n=TEN.x;if(p==='in'){sfx.breathIn(d,n);FLR.to=.9}else if(p==='out'){sfx.breathOut(d,n);FLR.to=.45}else FLR.to=0},
 step(dt){if(A.still){FLR.to=A.still===2?1:0;return}this.t+=dt;const k=clamp(this.t/this.d),n=TEN.x,per=mix(4.7,2.5,n);if(this.ph==='in')this.v=mix(this.from,1,EZ.io(k));else if(this.ph==='out')this.v=mix(this.from,0,EZ.out2(k));
  if(this.ph==='out'&&mode!=='boot'){const e=Math.exp(-Math.pow((k-.22)/.22,2));this.em+=dt*e*(13+9*n);while(this.em>1){this.em--;const s=Math.random()<.5?1:-1,q=M4.pt(D.H,[s*DR.nostril[0],DR.nostril[1]-.02,DR.nostril[2]+.05]);puff(q,[s*R(.16,.42),R(-.42,-.12),R(.55,1.05)*(1+.5*n)],1,mistC(),.13+.05*n,.055,.30,1.9)}}
  if(this.t>=this.d){const J=R(.92,1.1+.25*n);if(this.ph==='in')this.go('h1',per*.05);else if(this.ph==='h1')this.go('out',per*.46*J);else if(this.ph==='out')this.go('h2',per*mix(.12,.03,n)*J);else this.go('in',per*.37*J)}}};
const mistC=()=>V3.mix([.20,.25,.31],[.9,.55,.24],V.day);
const TEN=new Spr(0,14,7.5),HB={t:0,p:0},NV={t:5,k:0,a:0};
const JAW=new Spr(.7,120,17);
function life(dt){const g=S.g,playing=g&&(mode==='turn'||mode==='play'||mode==='hold'||mode==='deal');TEN.to=playing?tenOf(g):0;TEN.step(dt);const n=TEN.x,t=V.t;BR.step(dt);FLR.step(dt);D.flare=FLR.x;
 // 心跳
 if(playing&&!A.still){HB.t-=dt;if(HB.t<=0){HB.t=mix(1.25,.60,n);HB.p=1;sfx.heart(mix(.40,.88,n),n)}}HB.p*=Math.exp(-dt*5.5);
 // 不安：时间是随机的，跟碰哪一颗没有关系
 if(playing&&!A.still&&n>.30){NV.t-=dt;if(NV.t<=0){NV.t=R(3.2,7)*mix(1.4,.65,n);NV.k=1;NV.a=n;sfx.growl(mix(.25,.75,n),R(.7,1.3))}}NV.k=Math.max(0,NV.k-dt/1.1);const nv=Math.sin(NV.k*PI)*NV.a;
 const b=BR.v,closed=A.clo?1:0;const base=A.jaw!=null?A.jaw:closed?.0+.012*b:DR.jaw.play+.030*b-.085*A.hand*(.5+.5*n)-nv*.05+nv*.022*Math.sin(t*46)+A.jawV;A.jawV*=Math.exp(-dt*7);
 if(A.jaw!=null){D.jaw=A.jaw;JAW.set(A.jaw)}else{JAW.to=base;D.jaw=JAW.step(dt)}
 D.pos=[A.x+.010*Math.sin(t*.43),A.y+.028*b+.006*Math.sin(t*.61)+nv*.012*Math.sin(t*37),A.z+.030*b];D.pitch=A.p-.020*b+.006*Math.sin(t*.37)-nv*.02;D.yaw=A.yw+.012*Math.sin(t*.29)+nv*.02;D.roll=A.ro+.008*Math.sin(t*.33);
 const pk=nv>.35?(nv-.35)*.42:0;D.lid=Math.max(A.lid,pk);D.lidL=Math.max(A.lidL??A.lid,pk*.75);if(!A.lid&&!A.lidL&&A.day<.02&&mode!=='wake'){D.eyeE=pk>0?1.1:0;D.pup=.2}D.look=A.look||V.eye.slice();D.sway=1+1.5*(A.still===2?1:0)+.3*b;
 V.moon=A.moon;V.day=A.day;V.fire=(A.fire||0)*1.5;V.dim=A.dim;PL.forEach((p,i)=>{if(p.dk<1)p.I=(p.I0||1)*A.plI*(1+.07*Math.sin(t*1.25+p.sd*40)+.16*HB.p*(.4+n))});
 // 漂着的微尘
 if(Math.random()<dt*9&&PT.length<220)emit({x:R(-1.5,1.5),y:R(-1.2,1.7),z:R(.4,3.4),vx:R(-.05,.05),vy:R(.01,.09),vz:R(-.03,.05),k:0,s:R(.003,.010),c:V.day>.3?[1.3,.75,.28]:[.42,.50,.60],a:R(.3,1),L:R(3,6),dr:.1,fi:1,fo:1.4});
 if(!A.clo&&!A.still&&Math.random()<dt*2.6){const q=M4.pt(D.J,[R(-.5,.5),.30,R(1.0,1.9)]);puff(q,[R(-.05,.05),R(.02,.08),R(.05,.18)],1,[.24*A.plI,.29*A.plI,.35*A.plI],.10,.14,.10,3.4)}}
// ===== 界面、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const FR={x:0,y:0,w:1,h:1},CB={eye:[0,1.1,5.6],tgt:[0,.1,.5],d:7,W:2.7,H:3,c:[0,.4,.3],p:.1,sx:0,sy:0,ok:false};
let uiKey='';
const ui={
 hint(t){const e=$('hint');if(t)e.textContent=t;e.setAttribute('aria-hidden',!t);e.classList.toggle('on',!!t)},
 pop(t){const e=$('pop');e.classList.remove('on');if(!t){e.replaceChildren();return}e.replaceChildren(el('span',null,t));void e.offsetWidth;e.classList.add('on')},
 big(a){const e=$('big');$('bigA').textContent=a;e.classList.remove('on');void e.offsetWidth;e.classList.add('on')},
 bigOff(){$('big').classList.remove('on')},
 // 上面一排：每个人手上几颗
 stat(){const g=S.g,c=$('chips');if(!g||g.n<2||!['turn','play','hold','deal'].includes(mode)){c.replaceChildren();c.hidden=true;return}c.hidden=false;c.dataset.n=g.n>5?'many':'few';c.replaceChildren(...Array.from({length:g.n},(_,i)=>{const d=el('span','chip'+(i===g.cur?' now':''));d.append(el('b',null,g.n>5?[...nameOf(i)].slice(0,2).join(''):nameOf(i)),el('i',null,count(g,i)));return d}))},
 // 手上的珠子
 tray(pop){const g=S.g,t=$('tray');if(!t||!g)return;const n=count(g,g.cur);t.setAttribute('aria-label','手上 '+n+' 颗');t.replaceChildren(...Array.from({length:n},(_,i)=>el('i','pl'+(pop&&i===n-1?' new':''))));if(!n)t.append(el('span','none','还没拿'));const c=$('cnt');if(c)c.textContent=n;this.stat();this.risk()},
 trayAt(){const t=$('tray');if(!t)return[G.cw/2,G.ch-90];const r=t.getBoundingClientRect(),l=t.querySelectorAll('.pl');if(l.length){const q=l[l.length-1].getBoundingClientRect();return[Math.min(q.right+10,r.right-8),q.top+q.height/2]}return[r.left+12,r.top+r.height/2]},
 risk(){const g=S.g,r=$('risk');if(!r||!g)return;const n=left(g);r.className='risk'+(n<=3?' hot':'');r.replaceChildren(el('b',null,'1/'+n),el('span',null,n===1?'一定会醒':'会惊醒它'))}};
const head=(t,s)=>{const h=el('div','ph');h.append(el('h2',null,t));if(s)h.append(el('p',null,s));return h};
const acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
let showNm=false;
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g&&!S.g.done?S.g:null;const t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';t2.width=1112;t2.height=303;p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.tap();re()});
  const re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));st.textContent=S.n===1?'一个人练胆':S.n+' 个人开始';measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.tap();re()}));const st=btn('','pri',()=>{sfx.turn();newRound(S.lose|0)});
  p.append(el('p','lead','龙睡着了，嘴里含着十二颗夜明珠，其中一颗会惊醒它。轮流伸手拿，拿得最多的赢，惊醒它的被咬。'));const row=el('div','set');row.append(el('span','sl','几个人'),sg);p.append(row,tg,nm);if(g)p.append(btn('接着玩上一局','pri',()=>{sfx.turn();resume()}),acts(st));else p.append(st);if(g)st.className='';re()},
 deal(p){},
 turn(p){const g=S.g,f=!g.seq.length;p.append(head((g.n>1?'轮到':'')+(g.n>1?nameOf(g.cur):'准备好了吗'),g.n>1?(f?'至少拿一颗，之后可以收手，也可以贪心再拿':left(g)===1?'只剩最后一颗，一定会醒':'龙嘴里还有 '+left(g)+' 颗，一颗会惊醒它'):'拿到你觉得够了，就收手。惊醒它，全部没有'),btn('伸手','pri big',()=>ready()))},
 play(p){const g=S.g,a=el('div','hand'),l=el('div','me');l.append(el('b',null,g.n>1?nameOf(g.cur):'手上'),el('div','tray'));l.lastChild.id='tray';const r=el('div','risk');r.id='risk';a.append(l,r);p.append(a);
  const b=btn(g.n>1?'收手，传给'+nameOf((g.cur+1)%g.n):'收手','pri',()=>pass());b.id='bPass';p.append(b)},
 wake(p){},
 res(p){const g=S.g,r=result(g);if(g.n===1){const c=count(g,0),b=r.b===0;p.append(head(b?'你被咬了':'拿到 '+c+' 颗',b?'惊醒它之前拿了 '+c+' 颗，全部没有了':g.rec?'新纪录':'最高纪录 '+S.best+' 颗'));if(b)p.firstChild.classList.add('bad')}
  else{const w=r.win.map(nameOf);p.append(head(w.length?w.join('、')+(w.length>1?'并列第一':'赢了'):'没有人拿到珠子',w.length?'手上 '+r.top+' 颗龙珠':g.seq.length===1?'第一颗就惊醒了它':'珠子都在被咬的人手上，全没了'));const l=el('div','list');const o=r.c.map((c,i)=>i).sort((a,b)=>(a===r.b)-(b===r.b)||r.c[b]-r.c[a]);
   for(const i of o){const e=el('p','row'+(r.win.includes(i)?' hit':'')+(i===r.b?' bad':''));e.append(el('b',null,nameOf(i)));const t=el('span','tot');if(S.win[i])t.append(el('i',null,'赢 '+S.win[i]));if(S.bit[i])t.append(el('i',null,'被咬 '+S.bit[i]));e.append(t,el('strong',null,i===r.b?'被咬':r.c[i]+' 颗'));l.append(e)}p.append(l);const up=()=>l.classList.toggle('more',l.scrollTop+l.clientHeight<l.scrollHeight-4);l.addEventListener('scroll',up,{passive:true});requestAnimationFrame(up);setTimeout(up,400)}
  p.append(btn('再来一局','pri',()=>{sfx.turn();ui.bigOff();newRound(r.b>=0?r.b:0)}),acts(btn('换人数','',()=>{sfx.tap();goHome()})))}};
VIEW.hold=VIEW.play;
function goHome(){ui.bigOff();settle();S.g=null;save();awake(false);A.clo=0;syncPearls(null);setM('home')}
function resume(){const g=S.g;if(!g||g.done){goHome();return}syncPearls(g);A.clo=0;awake(true);setM(g.ph==='play'?'play':'turn')}
function setM(m){const pm=mode;mode=m;B.dataset.m=m;const p=$('panel'),keep=(m==='hold'&&pm==='play')||(m==='play'&&pm==='hold');
 if(!keep||!p.children.length){p.replaceChildren();p.dataset.k=m==='hold'?'play':m;VIEW[m]&&VIEW[m](p);const k=m+(S.g?S.g.cur:'');if(k!==uiKey){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=k}
 if(m==='hold'){const b=$('bPass');if(b)b.disabled=true}else ui.stat();                       // 停住等结果的时候，数字先不动，不然会提早看出来
 if(m==='play'){ui.tray();const b=$('bPass'),g=S.g;if(b){b.disabled=!g.got;b.classList.toggle('off',!g.got);b.textContent=!g.got?'先拿一颗':g.n>1?'收手，传给'+nameOf((g.cur+1)%g.n):'收手'}}
 ui.hint(m==='play'&&!S.seen?'按住一颗龙珠，往外拉':'');if(m!=='res'&&m!=='wake')ui.bigOff();measure()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1800)}
// —— 镜头：量出面板和上面一排以外的空位，把龙嘴放在空位正中 ——
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
function measure(){const w=innerWidth,h=innerHeight,p=$('panel').getBoundingClientRect(),c=$('chips');document.documentElement.style.setProperty('--ph',(w>=640&&w>h?18:Math.max(0,h-p.top))+'px');const top=c.hidden?($('ttl').offsetParent&&mode==='home'?$('ttl').getBoundingClientRect().bottom+4:60):c.getBoundingClientRect().bottom+4;
 if(mode==='wake'||mode==='boot'){FR.x=0;FR.y=0;FR.w=w;FR.h=h}else if(wide()){FR.x=0;FR.w=$('panel').children.length?p.left:w;FR.y=mode==='home'?0:44;FR.h=h-FR.y}else{const b=$('panel').children.length?Math.max(top+140,p.top+14):h-40;FR.x=0;FR.w=w;FR.y=top;FR.h=b-top}}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const FV=.70;
function camera(dt){const w=G.cw||innerWidth,h=G.ch||innerHeight,as=w/h;let W=1.88,H=2.34,c=[0,.10,.55],p=.20,k=3.2;
 if(mode==='home'||mode==='boot'){W=2.55;H=2.75;c=[0,.40,.35];p=.11;k=2.2}else if(mode==='deal'||mode==='turn'){W=2.02;H=2.5;c=[0,.14,.5];p=.17}else if(mode==='res'){W=2.25;H=2.5;c=[0,.42,.5];p=.07;k=2.4}else if(mode==='wake'){W=2.05;H=2.7;c=[0,.30,.5];p=.13;k=2.6}
 if(wide()||FR.h/FR.w<1.3){if(mode==='home'||mode==='boot'){H=3.35;c=[0,-.02,.45]}else if(mode==='deal'||mode==='turn'){H=3.05;c=[0,-.06,.5]}else if(mode==='res'){H=2.75;c=[0,.40,.5]}else if(mode==='wake'){H=3.35;c=[0,.30,.5]}else{H=2.92;c=[0,-.12,.55]}}      // 横着的、比较矮的画面：从眉毛到最前面一排珠子都要看得到
 const tf=Math.tan(FV/2),d=Math.max(W/2/(tf*as*FR.w/w),H/2/(tf*FR.h/h)),sx=(FR.x+FR.w/2)/w*2-1,sy=1-(FR.y+FR.h/2)/h*2,e=CB.ok?1-Math.exp(-k*dt):1;CB.ok=true;CB.d=mix(CB.d,d,e);CB.p=mix(CB.p,p,e);CB.sx=mix(CB.sx,sx,e);CB.sy=mix(CB.sy,sy,e);for(let i=0;i<3;i++)CB.c[i]=mix(CB.c[i],c[i],e);
 const q=calm.matches?0:1,yw=(mode==='home'?.10:.028)*Math.sin(V.t*.19)*q,pp=CB.p+.014*Math.sin(V.t*.23)*q,cp=Math.cos(pp);CB.tgt=CB.c.slice();CB.eye=[CB.c[0]+Math.sin(yw)*cp*CB.d,CB.c[1]+Math.sin(pp)*CB.d,CB.c[2]+Math.cos(yw)*cp*CB.d];
 V.tgt=CB.tgt;V.eye=V3.mix(CB.eye,CB.tgt,A.push);V.fov=FV+A.fov;V.sx=CB.sx;V.sy=CB.sy;A.shake*=Math.exp(-dt*6.5);A.shT+=dt*26;V.sh=[nz1(A.shT,1)*A.shake,nz1(A.shT*1.13,7)*A.shake*(w/h)];V.roll=nz1(A.shT*.7,3)*A.shake*.5;V.fogZ=-.55;V.vig=mode==='wake'?.75:.60;V.top=mix(V.top,mode==='wake'||mode==='boot'?0:.66,1-Math.exp(-dt*4));
 if(GR.on){V.eye=V3.add(V.eye,V3.sub(HL.p,V.eye),.035*GR.k)}}
let last=0;
function step(dt){V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}dragStep(dt);life(dt);stepP(dt*A.ts);camera(dt)}
// 细的龙到了，等到这几个不赶时间的画面才换上
const CALM=['home','turn','res'];
function frame(t){const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));step(dt);draw();pace(raw)}requestAnimationFrame(frame)}
// —— 手指 ——
let ptId=null,ptT=0;
cv.addEventListener('pointerdown',e=>{audioOn();if(mode!=='play'||busy||GR.on||ptId!=null||(e.pointerType==='mouse'&&e.button))return;const i=pick(e.clientX,e.clientY);if(i<0)return;e.preventDefault();ptId=e.pointerId;ptT=performance.now();try{cv.setPointerCapture(ptId)}catch(_){}grab(i,e.clientX,e.clientY,ptId)});
cv.addEventListener('pointermove',e=>{if(!GR.on||e.pointerId!==ptId)return;GR.x=e.clientX;GR.y=e.clientY});
cv.addEventListener('pointerup',e=>{if(e.pointerId!==ptId)return;ptId=null;if(!GR.on)return;const m=Math.hypot(e.clientX-GR.x0,e.clientY-GR.y0);if(m<14&&performance.now()-ptT<450)autoPull();else if(m>=reach()*.9)commit(GR.i);else letBack()});    // 甩得很快、放手时已经在外面，也算拿出来
cv.addEventListener('pointercancel',e=>{if(e.pointerId!==ptId)return;ptId=null;if(GR.on)letBack()});     // 被系统打断：放回去，不算
for(const k of['touchstart','touchmove','gesturestart'])document.addEventListener(k,e=>{if(e.target===cv&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof LSnd!=='undefined'?new LSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function setSnd(on){S.snd=on?1:0;save();const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关');audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.tap()};
$('bRule').onclick=()=>{audioOn();sfx.tap();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：左右选一颗，回车拿，空格收手
let kb=-1;addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.target.closest&&e.target.closest('input,a,button'))return;if(mode==='turn'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();audioOn();ready();return}if(mode!=='play'||busy||GR.on)return;const o=PL.map((p,i)=>i).filter(i=>PL[i].on).sort((a,b)=>PL[a].p[0]-PL[b].p[0]);if(!o.length)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){let k=o.indexOf(kb);k=k<0?o.length>>1:clamp(k+(e.key==='ArrowLeft'?-1:1),0,o.length-1);kb=o[k];PL.forEach((p,i)=>p.I0=i===kb?1.7:1)}else if(e.key==='Enter'&&kb>=0&&PL[kb].on){e.preventDefault();audioOn();const q=scr2(PL[kb].p);PL[kb].I0=1;grab(kb,q[0],q[1],'k');autoPull();kb=-1}else if(e.key===' '){e.preventDefault();pass()}});
addEventListener('resize',()=>measure());cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now()});
async function boot(){$('bSnd').setAttribute('aria-pressed',!!S.snd);const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 picZ([]);
 const g=S.g;syncPearls(g&&!g.done?g:null);if(g&&g.done&&Date.now()-S.end<6e5&&Date.now()>=S.end){                       // 刚被咬就关掉重开：直接看到结果，赖不掉；隔久了才回到开头
  A.clo=1;D.jaw=0;setM('res')}else setM('home');requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
