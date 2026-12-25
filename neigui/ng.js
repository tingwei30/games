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
// ===== 画面 1：底子（从「猜拳擂台」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具、载模型 =====
// 坐标：x 向右，y 向上，z 朝镜头。墙在 z=−.25，面具挂在 z=0，拿到眼前的那一张在 z=4.2
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（炸开的光、鬼脸喉咙里的火……） ——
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
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。镜头是平视的，面具朝着镜头：正对着镜头的地方照到的是镜头后面，那里是暗的；左上一大面柔光、右边一条细灯、头顶一条，两边后面各一条轮廓光，面具一晃亮光就滑过去
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec3 env0(vec3 d,float f){
 vec3 L=mix(vec3(.034,.0145,.0060),vec3(.0110,.0080,.0068),smoothstep(-.8,.45,d.y))+vec3(.016,.0075,.0036)*smoothstep(.2,-.9,d.z);
 L+=vec3(1.,.91,.76)*3.0*bx(d,-41.,39.,vec2(.30,.27),.05+f);          // 左上：一大面柔光
 L+=vec3(1.,.90,.72)*.60*bx(d,-24.,8.,vec2(.13,.40),.10+f);           // 它底下淡淡的一片
 L+=vec3(1.,.95,.87)*4.0*bx(d,46.,10.,vec2(.045,.60),.03+f);          // 右边一条细的
 L+=vec3(1.,.88,.68)*2.9*bx(d,8.,64.,vec2(.55,.075),.04+f);           // 头顶那盏小灯
 L+=vec3(1.,.80,.50)*1.2*bx(d,-74.,-4.,vec2(.065,.55),.05+f);
 L+=vec3(1.,.86,.62)*3.6*bx(d,-113.,14.,vec2(.10,.60),.05+f);         // 左后、右后：轮廓光
 L+=vec3(1.,.90,.72)*3.2*bx(d,109.,18.,vec2(.11,.60),.05+f);
 L+=vec3(1.,.72,.40)*.90*bx(d,72.,-20.,vec2(.10,.40),.06+f);
 L+=vec3(1.,.60,.26)*.80*bx(d,-6.,-50.,vec2(.60,.13),.10+f);          // 桌上的灯火从下面照上来
 // 化妆镜旁边的小灯泡：金子一转就闪一下
 for(int i=0;i<10;i++){float q=float(i),sd=i<5?-1.:1.,az=sd*.46+.02*sin(q*4.),e=-.62+.26*mod(q,5.);vec3 c=vec3(sin(az)*cos(e),sin(e),cos(az)*cos(e));float w=.026+f*.9;L+=vec3(1.,.86,.62)*7.5*exp(-dot(d-c,d-c)/(w*w))*(.026*.026)/(w*w);}
 return L;}
void main(){vec2 p=u*2.-1.;float z=1.-abs(p.x)-abs(p.y);if(z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=vec4(env0(normalize(vec3(p.x,p.y,z)),uF)*.25,1.);}`;
// 影子图左右两半：左边是墙上那一群，右边是眼前那一群。uSx 用哪一半
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh,uSx;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.006||s.y<.004||s.x>.994||s.y>.996||s.z>.999)return 1.;s.z-=b;s.x=(s.x+uSx)*.5;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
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
 else if(t>5.5){e.y*=aG.z;k.z=q.x>0.?-1.:1.;}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5||t>3.5&&t<4.5)k.z=(aD.y+S*dot(e,uBy)+.01)/(S*.8*(abs(uBy.x)+abs(uBy.y))+.02);
 q.xy+=e*S*vec2(uAs,1.);if(aG.w>0.){vec4 z=uVP*vec4(aD.xyz-vec3(uVP[0][3],uVP[1][3],uVP[2][3])*aG.w,1.);if(z.w>.3)q.z=z.z/z.w*q.w;}gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5||t>5.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5){float s=k.y,an=atan(u.y,u.x),r=max(abs(u.x*.96+u.y*.22),abs(u.y*.90-u.x*.26))+.07*sin(an*3.+s*5.)+.05*sin(an*7.+s*9.),a=smoothstep(.80,.72,r)*c.a,q=u.x*cos(s*3.)+u.y*sin(s*3.),w=u.x*sin(s*2.3)-u.y*cos(s*2.3),g=abs(fract(q*.8+.22*sin(w*3.+s*4.)+s)-.5)*2.;o=vec4(c.rgb*(mix(vec3(.10,.050,.014),vec3(.78,.50,.17),g*g)+vec3(.55,.44,.24)*smoothstep(.80,1.,g))*a,a);}
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.42);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x)*.62;o=vec4(c.rgb*c.a*a,0.);}
 else if(t<4.5){float T=c.r;vec2 v=u*(1.+.25*T);float n=texture(uNz,v*.23+k.y+vec2(0.,T*.06)).w*.56+texture(uNz,v*.61-k.y*1.7).w*.30+texture(uNz,v*1.5+k.y*2.3).w*.14;float a=smoothstep(1.,.18,d)*smoothstep(.34,.58,n+.40*(1.-d)*(.40+T*.60)-.10)*c.a*smoothstep(0.,.6,k.z);float h=clamp(T*(1.18-.62*d)*(.16+1.62*smoothstep(.30,.72,n)),0.,1.25);vec3 e=vec3(3.5*h*h+.25*h,1.62*h*h*h,.50*pow(h,5.));o=vec4((e+vec3(.020,.015,.013)*(1.-T))*a,a*mix(.94,.86,T));}
 else if(t>5.5){float s=k.y,ca=cos(s),sa=sin(s);vec2 v=mat2(ca,sa,-sa,ca)*u;float r=max(max(abs(v.x*.92+v.y*.24),abs(v.y*1.06-v.x*.35)),abs(v.x*.72+v.y*.80)*1.02),n=texture(uNz,u*vec2(.35,.10)+s).w-.5,a=smoothstep(.98,.52,r+n*.22)*smoothstep(1.,.62,abs(u.y))*c.a,e=smoothstep(.0,.55,a)*smoothstep(1.02,.45,a)*smoothstep(-.35,.85,u.x*k.z);o=vec4((vec3(.0085,.0058,.0036)*(1.+2.*n)+c.rgb*e)*a,a);}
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
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0,pl:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
// —— 开机 ——
const SHW=3072,SHH=1536;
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
// —— 用程序做的小模型：油灯、金牌、幕布 ——
// 小油灯：墙上伸出来一条弯弯的金臂，托着一个小金碟。灯芯在 (0,0,0)。材质 0 金 1 灯油
function lampMesh(){const M=new Mesh();M.lathe([[.004,-.082,0,.5],[.016,-.078,0,.7],[.020,-.068,0,1],[.012,-.056,0,.5],[.014,-.048,0,.6],[.052,-.036,0,1],[.066,-.018,0,1],[.070,-.006,0,1],[.066,0,0,1],[.058,-.004,0,.6],[.050,-.014,1,.6],[.001,-.012,1,.8]],20,{cr:.6});M.lathe([[.006,-.014,0,.5],[.007,.010,0,.8],[.001,.012,0,.8]],8);
 M.add(tube(Array.from({length:9},(_,i)=>{const t=i/8;return[0,-.074-.085*Math.sin(t*PI*.92),-.235*t]}),t=>.011+.006*t,8,9,0),M4.I());M.add(new Mesh().lathe([[.036,0,0,.5],[.040,.006,0,1],[.026,.014,0,1],[.012,.020,0,.7],[.002,.022,0,.8]],16,{cr:.4}),M4.mul(M4.T(0,-.09,-.236),M4.X(PI/2)));return M}
// 金牌：四个角往里凹的厚金板，宽 1 高 .84，厚 .06。u v 就是 x y；材质 0
function plateMesh(){const W=.5,H=.42,r=.085,nc=9,cs=[[W,H,PI*1.5,PI],[-W,H,TAU,PI*1.5],[-W,-H,PI/2,0],[W,-H,PI,PI/2]];
 // 外框一圈：每个角是一段往里凹的圆弧；d 往里缩多少
 const ring=d=>{const P=[];for(const[x,y,a,b]of cs)for(let i=0;i<nc;i++){const q=a+(b-a)*i/(nc-1),R=r+d;P.push([clamp(x+Math.cos(q)*R,-(W-d),W-d),clamp(y+Math.sin(q)*R,-(H-d),H-d)])}return P};
 const L=[[.012,-.030],[.002,-.026],[0,-.018],[0,.012],[.003,.021],[.010,.027],[.018,.029],[.066,.029],[.071,.026],[.076,.014],[.080,.011],[.12,.011],[.24,.011]],F=L.map(([d,z])=>ring(d).map(p=>[p[0],p[1],z])),n=nc*4;
 const M=rings(n,L.length,(a,j,i)=>F[j][i],(a,j,p)=>[p[0]+.5,p[1]/.84+.5,0,j===9?.55:j===10?.7:1]);
 {const c=M.vt([0,0,.011],[0,0,1],.5,.5,0,1),b=(L.length-1)*(n+1);for(let i=0;i<n;i++)M.i.push(c,b+i,b+i+1);const o=M.vt([0,0,-.030],[0,0,-1],.5,.5,0,.6);for(let i=0;i<n;i++)M.i.push(o,i+1,i)}return M}
// 幕布：一张很密的格子，形状在显卡里算（u 从里往外，v 从上往下）
function drapeMesh(nu,nv){const M=new Mesh();for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)M.vt([i/nu,j/nv,0],[0,0,1],i/nu,j/nv,0,1);for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;M.q(a,a+1,a+nu+1,a+nu+2)}return M}
// 卷云：墙板上淡淡的描金、金牌的边
const spiral=(k,x,y,r,t,d,a0,w)=>{k.beginPath();for(let i=0;i<=54;i++){const q=i/54,a=a0+d*q*t*TAU,R=r*(1-q*.90);k[i?'lineTo':'moveTo'](x+Math.cos(a)*R,y+Math.sin(a)*R)}k.lineWidth=w;k.stroke()};
function cloudOn(k,x,y,s,d,w=1){const f=v=>x+v*s*d,sp=(X,Y,r,t,e,a,l)=>spiral(k,X,Y,r,t,e,a,l*w);sp(f(-62),y+18*s,62*s,1.65,d,d>0?PI:0,20*s);sp(f(62),y+18*s,62*s,1.65,-d,d>0?0:PI,20*s);sp(f(0),y-62*s,74*s,1.75,d,PI/2,22*s);k.lineWidth=20*s*w;k.beginPath();k.moveTo(f(-124),y+18*s);k.bezierCurveTo(f(-126),y+92*s,f(-60),y+112*s,f(0),y+92*s);k.bezierCurveTo(f(60),y+112*s,f(126),y+92*s,f(124),y+18*s);k.stroke();
 k.lineWidth=14*s*w;k.beginPath();k.moveTo(f(0),y+92*s);k.bezierCurveTo(f(30),y+150*s,f(120),y+160*s,f(210),y+118*s);k.bezierCurveTo(f(250),y+100*s,f(262),y+60*s,f(236),y+40*s);k.stroke()}
const cv2=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d',{willReadFrequently:true});k.fillStyle='#000';k.fillRect(0,0,w,h);k.fillStyle=k.strokeStyle='#fff';k.lineCap='round';k.lineJoin='round';return[c,k]};
// 墙板上描的画：一格一张，上面下面各几朵云，中间留空（面具挂在那里）
function wallCv(){const[c,k]=cv2(512,800);cloudOn(k,150,120,.62,1);cloudOn(k,372,86,.44,-1);cloudOn(k,256,686,.70,1);cloudOn(k,96,628,.40,1);cloudOn(k,424,610,.42,-1);for(const[x,y,r]of[[256,196,26],[70,214,20],[440,190,24],[180,748,20],[398,742,24]])spiral(k,x,y,r,1.4,1,.6,9);return c}
// 漆底下的金胎刻的花：一片叠一片的鳞，每一片里面一道一道的细线。上下左右接得起来
function tileCv(){const[c,k]=cv2(512,512),n=4,w=512/n,h=512/8;for(let j=9;j>=-1;j--)for(let i=-1;i<=n;i++){const x=(i+(j&1?.5:0)+.5)*w,y=j*h,r=w*.56;k.save();k.beginPath();k.arc(x,y,r,0,TAU);k.clip();const g=k.createRadialGradient(x,y,r*.1,x,y,r);g.addColorStop(0,'#8a8a8a');g.addColorStop(.80,'#4a4a4a');g.addColorStop(.86,'#ffffff');g.addColorStop(.97,'#e8e8e8');g.addColorStop(1,'#000000');k.fillStyle=g;k.fillRect(x-r,y-r,r*2,r*2);k.strokeStyle='rgba(0,0,0,.55)';k.lineWidth=3;for(let q=0;q<9;q++){const a=PI*(.10+.10*q);k.beginPath();k.moveTo(x+Math.cos(a)*r*.18,y+Math.sin(a)*r*.18);k.lineTo(x+Math.cos(a)*r*.80,y+Math.sin(a)*r*.80);k.stroke()}k.restore()}return c}
// 锤痕：一个一个叠着的浅浅的圆坑。上下左右接得起来
function hamCv(){const[c,k]=cv2(512,512);k.fillStyle='#fff';k.fillRect(0,0,512,512);k.globalCompositeOperation='darken';let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<230;i++){const x=r()*512,y=r()*512,R=26+r()*24;for(const a of[-512,0,512])for(const b of[-512,0,512]){if(x+a+R<0||x+a-R>512||y+b+R<0||y+b-R>512)continue;const g=k.createRadialGradient(x+a,y+b,0,x+a,y+b,R);for(let q=0;q<=6;q++){const t=q/6,v=Math.round(60+195*t*t);g.addColorStop(t,`rgb(${v},${v},${v})`)}k.fillStyle=g;k.beginPath();k.arc(x+a,y+b,R,0,TAU);k.fill()}}return c}
// 金牌的边：一道一道回纹卷云，里面一条细线
function plateCv(){const W=1024,H=860,[c,k]=cv2(W,H),b=43;                                    // 边的正中间离外沿多远
 const sc=(x,y,a,s)=>{k.save();k.translate(x,y);k.rotate(a);k.scale(s,s);for(const d of[1,-1]){k.save();k.scale(d,1);spiral(k,17,1,14,1.45,1,PI,5);k.beginPath();k.moveTo(3,1);k.bezierCurveTo(4,-16,0,-18,0,-18);k.lineWidth=5;k.stroke();k.restore()}k.restore()};
 for(let i=0;i<10;i++){const x=W*.5+(i-4.5)*78;sc(x,b,0,1);sc(x,H-b,PI,1)}for(let i=0;i<8;i++){const y=H*.5+(i-3.5)*78;sc(b,y,-PI/2,1);sc(W-b,y,PI/2,1)}
 for(let i=0;i<=10;i++){const x=W*.5+(i-5)*78;for(const y of[b,H-b]){k.beginPath();k.arc(x,y,4.5,0,TAU);k.fill()}}for(let i=0;i<=8;i++){const y=H*.5+(i-4)*78;for(const x of[b,W-b]){k.beginPath();k.arc(x,y,4.5,0,TAU);k.fill()}}
 k.lineWidth=5;const q=98,r=62;k.beginPath();k.moveTo(q+r,q);k.lineTo(W-q-r,q);k.arc(W-q,q,r,PI,PI/2,true);k.lineTo(W-q,H-q-r);k.arc(W-q,H-q,r,PI*1.5,PI,true);k.lineTo(q+r,H-q);k.arc(q,H-q,r,TAU,PI*1.5,true);k.lineTo(q,q+r);k.arc(q,q,r,PI/2,0,true);k.closePath();k.stroke();return c}
// 金牌上的字：一到五个字，自动缩小；字多的时候写得瘦长一点
function wordCv(t){const W=1024,H=860,[c,k]=cv2(W,H),a=[...t],n=a.length||1,mw=n>3?808:770;k.textAlign='center';k.textBaseline='alphabetic';const sz=Math.min(n<2?470:392,mw/n*1.02),fy=Math.min(1.42,Math.max(1,344/sz));k.font='900 '+sz.toFixed(1)+'px "Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
 // 照真的笔画量高低，字一定在正中间
 let up=0,dn=0;for(const x of a){const m=k.measureText(x);up=Math.max(up,m.actualBoundingBoxAscent||sz*.86);dn=Math.max(dn,m.actualBoundingBoxDescent||sz*.10)}
 const st=Math.min(sz*1.02,mw/n);k.lineWidth=sz*(n>3?.004:.016);a.forEach((x,i)=>{k.save();k.translate(W/2+(i-(n-1)/2)*st,H/2);k.scale(Math.min(1,st/sz),fy);k.fillText(x,0,(up-dn)/2);k.strokeText(x,0,(up-dn)/2);k.restore()});return c}

// —— 上色 ——
const GF=`vec3(1.,.690,.262)`,OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// 十二种漆（线性的颜色），宝石跟漆配
const LCQ=`const vec3 LC[12]=vec3[12](vec3(.78,.40,.035),vec3(.56,.026,.012),vec3(.012,.098,.40),vec3(.80,.72,.575),vec3(.010,.205,.085),vec3(.185,.030,.34),vec3(.74,.185,.010),vec3(.0135,.0135,.0165),vec3(.72,.225,.31),vec3(.060,.38,.44),vec3(.27,.36,.018),vec3(.150,.042,.012));
const vec3 GC[12]=vec3[12](vec3(.010,.52,.16),vec3(.010,.52,.16),vec3(.95,.36,.02),vec3(.70,.012,.020),vec3(.95,.36,.02),vec3(.010,.52,.20),vec3(.010,.34,.44),vec3(.70,.012,.020),vec3(.010,.42,.20),vec3(.72,.10,.02),vec3(.62,.012,.06),vec3(.010,.46,.36));
`;
// 四张面具正面的法线，开机时各拍一张（2×2 排在一起），漆面抹平：三角形再少，亮漆上的倒影也是一整条，不会碎。省的那一份在墙上也借这张，刻痕都还在
const VNM=HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC;uniform vec3 uBmin,uBsz;uniform vec2 uCl;out vec3 vN;out float vZ;flat out float vM;void main(){vec3 p=uBmin+aP*uBsz;vN=octd(aN);vZ=p.z;vM=floor(floor(aC.y*255.+.5)/32.);gl_Position=vec4(p.xy/vec2(1.04,1.456)+uCl,-p.z*.8,1.);}`;
const FNM=HEAD+`in vec3 vN;in float vZ;flat in float vM;out vec4 o;void main(){vec3 n=normalize(vN);o=vec4(n.xy,vZ,vM<.5?1.:.5);}`;
// 抹平：先各糊一点、糊多一点，再看每个地方本来弯得多急来决定用哪一份：平缓的脸颊用糊得多的，鼻子、眼皮照原来的，中间慢慢过渡
const FNF=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uR;vec3 dn(vec4 c){return vec3(c.xy,sqrt(max(1.-dot(c.xy,c.xy),0.)));}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uS,p,0);o=c;if(c.w<.9)return;vec3 a=dn(c)*6.;for(int i=-2;i<=2;i++){if(i==0)continue;ivec2 d=ivec2(uR)*i,r=p+d;if(r.x/512!=p.x/512||r.y/720!=p.y/720)continue;vec4 q=texelFetch(uS,r,0);if(q.w<.9)continue;a+=dn(q)*(abs(i)==1?4.:1.)*smoothstep(2.,1.,abs(q.z-c.z)/(length(vec2(d))/493.*1.6+.006));}o=vec4(normalize(a).xy,c.zw);}`;
const FNJ=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS,uA,uB;vec3 dn(vec4 c){return vec3(c.xy,sqrt(max(1.-dot(c.xy,c.xy),0.)));}vec3 g(ivec2 p,ivec2 d,vec3 n){vec4 q=texelFetch(uA,p+d,0);return q.w<.9?n:dn(q);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uS,p,0);o=c;if(c.w<.9)return;vec3 n=dn(texelFetch(uA,p,0));float k=length(vec2(length(g(p,ivec2(4,0),n)-g(p,ivec2(-4,0),n)),length(g(p,ivec2(0,4),n)-g(p,ivec2(0,-4),n))))*61.6;
 vec3 r=mix(dn(c),n,1.-smoothstep(9.,24.,k));r=mix(r,dn(texelFetch(uB,p,0)),1.-smoothstep(3.,9.,k));o=vec4(normalize(r).xy,c.zw);}`;
// 面具：aD aE aF 是这一张的三行矩阵，aG = (第几种漆, 灯多亮, 裂到哪里, 缝里多烫)。墙上的一次画好几张，眼前的、碎块一张一张画
const VM=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC;in vec4 aD,aE,aF,aG;uniform mat4 uVP,uSM;uniform vec3 uBmin,uBsz;${f?'':'out vec3 vL,vW,vS;centroid out vec3 vN;centroid out vec4 vC;flat out float vM;flat out vec4 vK;flat out mat3 vR;'}
void main(){vec4 q=vec4(uBmin+aP*uBsz,1.);vec3 w=vec3(dot(aD,q),dot(aE,q),dot(aF,q));${f?'':`vec3 n=octd(aN);vL=q.xyz;vW=w;vN=vec3(dot(aD.xyz,n),dot(aE.xyz,n),dot(aF.xyz,n));vR=mat3(aD.x,aE.x,aF.x,aD.y,aE.y,aF.y,aD.z,aE.z,aF.z)/length(aD.xyz);float k=floor(aC.y*255.+.5);vM=floor(k/32.);vC=vec4(aC.x,(k-vM*32.-16.)/15.,aC.z,aC.w);vK=aG;vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
const FM=HEAD+ENV+SHD+GLD+TW+LCQ+`in vec3 vL,vW,vS;centroid in vec3 vN;centroid in vec4 vC;flat in float vM;flat in vec4 vK;flat in mat3 vR;out vec4 o;uniform float uHi,uLt;uniform sampler2D uTl,uNm,uHm;
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.&&vM>3.5)N=-N;vec3 B=N*vR;{float j=mod(floor(vK.x+.5),4.);vec4 z=texture(uNm,(vL.xy/vec2(1.04,1.456)+.5+vec2(mod(j,2.),floor(j*.5)))*.5);float g=smoothstep(.20,.45,B.z)*(uLt<.5?(vM<.5?smoothstep(.60,.96,z.w)*step(abs(z.z-vL.z),.022):0.):vM<3.5?step(.40,z.w)*step(abs(z.z-vL.z),.045):0.);if(g>0.){N=normalize(mix(N,vR*vec3(z.xy,sqrt(max(1.-dot(z.xy,z.xy),.0004))),g));B=N*vR;}}vec3 w3=trw(B);float m=vM,A=vC.x,cc=clamp(-vC.y,0.,1.),cx=clamp(vC.y,0.,1.);int k=int(vK.x+.5);vec3 f1=tri(vL*2.3,w3)-.5,f2=trs(vL*.66,w3),c;
 // 裂缝爬到这里没有：先一条细线，越久越宽
 float on=0.,gl=0.,cw=0.,chp=0.;if(vK.z>.001){float ag=clamp((vK.z*330.-40.-vC.w*255.)/60.,0.,1.);if(ag>0.){float z1=texture(uNz,vL.xy*2.1+vL.z).x-.5,z2=texture(uNz,vL.xy*6.7+vL.z*2.).y-.5,e=vC.z+(z1*.20+z2*.22)*smoothstep(.2,.7,vC.z),t=1.14-.60*ag;on=smoothstep(t,t+.05,e);cw=smoothstep(t+.07,max(t+.20,.95),e);chp=min(1.,ag*3.)*smoothstep(t-.17,t-.13,e+z2*.24)*(1.-on);gl=ag*smoothstep(t-.62,t,e)*(1.-on);}if(m>4.5)on=gl=chp=0.;}
 if(m<.5){ // 珐琅漆：底下是刻了鳞纹的金胎，上面一层很厚、很亮的透明漆。光穿过漆、照在金上、再穿出来，所以颜色是「里面亮」的，斜着看更深
  vec3 al=LC[k];float pat=clamp(cc*1.15+.75*(1.-A)*(1.-A),0.,1.),n=tw(vL*.9+float(k)*.13,w3),n2=tw(vL*3.7+.3,w3),bk=k==7?1.:0.,wt=k==3?1.:0.,gd=k==0?1.:0.;
  float nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);al*=.84+.32*n;al=mix(al,al*al*1.1,.35*pat*wt);
  vec4 tl=texture(uTl,vL.xy*2.6);float tk=uHi*w3.z*(1.-pat);vec3 Nc=N,Nb=normalize(N+f1*.10+f2*.10+vR*vec3((tl.xy*2.-1.)*vec2(-1.,1.),0.)*.26*tk);float nl=max(dot(Nc,uKey),0.),sh=shadow(vS,.0012+.0020*(1.-nl),1.8);
  vec3 H=normalize(V+uKey),R=reflect(-V,Nc),tc=pow(al,vec3(mix(.66,1.10,1.-nv)))*mix(1.,.20,pat),ad=pow(al,vec3(1.+.45*(1.-nv)))*mix(1.,.22,pat);float so=clamp(pow(nv+A,exp2(-16.*.08-1.))-1.+A,0.,1.);
  c=ad*(uKeyC*nl*mix(.05,1.,sh)*mix(.165,.30,wt)+mix(vec3(.13,.065,.035),vec3(.17,.15,.13),N.y*.5+.5)*uAmb*A*(1.+.35*wt)+dif(vW,N)*1.2)*mix(1.,.55,gd);
  c+=tc*(1.-bk*.8)*vec3(1.,.90,.70)*(env(reflect(-V,Nb),.30)*mix(.95,1.10,gd)*so+uKeyC*sh*nl*ggx(max(dot(Nb,H),0.),.42)*mix(.105,.12,gd))*mix(1.,.16,wt)*mix(1.,.88+.24*tl.z,tk);      // 透过漆看到的刻花的金
  float F=.045+.955*fr;vec3 ct=env(R,.010)*2.0*so+lan(vW,R,.07)*1.5+uKeyC*sh*nl*min(ggx(max(dot(Nc,H),0.),.10),26.)*.16/(nv*.75+.25);c=c*(1.-F)+F*ct*(1.-.75*pat);
  // 凸出来的地方磨掉一点，露出底下的金
  float we=smoothstep(.58,.80,cx*.95+(n2-.5)*.75)*uHi;if(we>.01)c=mix(c,gold(N,V,vW,vS,${GF}*.72,.30,A,1.8),we*.85);}
 else if(m<1.5){vec3 F0=vec3(1.,.672,.235);float n0=tw(vL*1.3,w3);N=normalize(N+(f2*.045+f1*.022));float pat=clamp(cc*1.10+.85*(1.-A)*(1.-A)+f1.z*.08,0.,1.);F0=mix(F0,F0*vec3(.20,.110,.050),pat);float ro=mix(.135+.06*smoothstep(.35,.75,n0),.50,pat*.8);ro=mix(ro,.11,cx*.8)+f1.x*.03;c=gold(N,V,vW,vS,F0,ro,A,1.8)*(1.+.45*cx);}
 else if(m<2.5){Sf s;s.alb=vec3(.0065,.0045,.0040);s.F0=vec3(.045);s.em=vec3(0.);s.N=N;s.ro=.22;s.ao=A;c=lit(s,vW,vS,1.6);}
 else if(m<3.5){ // 小宝石：磨圆的，光从一边进去，在另一边聚成一弯
  vec3 g=GC[k];float nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),nl=max(dot(N,uKey),0.),sh=shadow(vS,.002,1.6);vec3 kt=normalize(uKey-V*dot(uKey,V)),nt=N-V*nv;float cr=pow(clamp(dot(nt,-kt)*1.15,0.,1.),2.2),cq=pow(clamp(dot(nt,-kt)*.75+.42,0.,1.),2.6);
  c=g*(.03+.10*nv)*uAmb+g*uKeyC*(cr*.62+cq*.18+.02*nl)*mix(.35,1.,sh)+pow(g,vec3(.55))*cr*cr*cr*.6*uKeyC.x*.35;c*=mix(.35,1.,smoothstep(.10,.60,nv));c+=(.07+.93*fr)*env(reflect(-V,N),.03)*1.9+uKeyC*sh*nl*min(ggx(max(dot(N,normalize(V+uKey)),0.),.13),20.)*.03;}
 else if(m<4.5){ // 背面：没有鎏金的铜，一锤一锤打出来的
  float n=tw(vL*1.1,w3),n2=tw(vL*4.3+.2,w3);vec4 hm=texture(uHm,vL.xy*2.1);float pat=clamp(cc*.9+.55*(1.-A)*(1.-A)+.30*smoothstep(.45,.70,n)+.35*(1.-hm.z),0.,1.);vec3 F0=mix(vec3(.66,.330,.150),vec3(.200,.085,.038),pat);N=normalize(N+f1*.08+vR*vec3((hm.xy*2.-1.)*vec2(-1.,1.),0.)*.95);gK=vec3(.030,.011,.0040);gE=vec3(.90,.62,.40);c=gold(N,V,vW,vS,F0,.32+.12*n2,A,1.8);
  for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-vW;float r2=dot(d,d)+.10;d*=inversesqrt(r2);float q=max(dot(N,d),0.);c+=uLc[i]*F0*q/r2*(ggx(max(dot(N,normalize(d+V)),0.),.36)*.46+.17)*mix(A,1.,.4);}}
 else{ // 断面：烧红的，慢慢冷成粗粗的一层
  float n=tw(vL*2.4,w3),n2=tw(vL*7.1+.3,w3),rg=abs(tw(vL*3.3+.17,w3)-.5),h=vK.w*clamp(.10+1.0*smoothstep(.10,.0,rg)*(.45+.8*n)+.50*smoothstep(.55,.95,A)*n+.35*smoothstep(.60,.30,n2),0.,1.25)*(.45+.55*A);N=normalize(N+f1*.55+(tri(vL*6.1,w3)-.5)*.5);c=gold(N,V,vW,vS,vec3(.86,.55,.18)*(.40+.6*n2),.46,A,1.6)*(1.-.55*clamp(h,0.,1.));c+=vec3(1.,.15,.010)*h*.85+vec3(1.,.42,.060)*h*h*h*1.6+vec3(1.,.77,.38)*pow(h,7.)*.7;}
 if(uSx<.5){vec3 ld=vec3(0.,1.02,.50)-vL;float lr=dot(ld,ld),ln=max(dot(B,ld)*inversesqrt(lr),0.);vec3 lc=vec3(1.,.62,.28)*uAmb*A/(lr+.22);
  c*=mix(.58,1.16,smoothstep(-.78,.48,vL.y));c+=m<.5?LC[k]*lc*ln*.62:m<1.5?vec3(1.,.64,.22)*lc*(ln*.16+pow(max(dot(N,normalize(V+vR*normalize(ld))),0.),24.)*.62):vec3(0.);}
 if(chp>.01){vec3 Nq=normalize(N+(tri(vL*7.3,w3)-.5)*1.1);c=mix(c,gold(Nq,V,vW,vS,vec3(1.,.66,.22)*.80,.36,A,1.8)*1.15,chp*.9);}
 float lt=vK.y,lk=pow(max(lt,0.),1.25);c*=lk;
 // 灯快灭的时候，边上还留一条轮廓
 {float nv=max(dot(N,V),0.),rm=pow(1.-nv,3.2)*(.45+.55*N.y)*(.6+.4*A);c+=vec3(.060,.036,.020)*rm*(1.-smoothstep(.0,.6,lt))*(m<.5?LC[k]*.8+.25:vec3(1.));}
 // 裂缝里面：没有掰的时候是黑的一条，越掰越透出白金色的光（看不出里面是什么）
 if(on>.001||gl>.001){float h=clamp(vK.w,0.,1.3),n=clamp(texture(uNz,vL.xy*2.9+vec2(0.,uT*.12)).w*4.4-1.75,.0,1.),q=.34+.90*n;c*=1.-.985*on;c+=(vec3(1.,.46,.14)*cw*(.22+.45*q)+vec3(1.,.72,.38)*cw*cw*q*1.15+vec3(1.,.88,.66)*pow(cw,4.)*q*3.1+vec3(1.,.54,.22)*gl*gl*(.13+.40*q))*h*h;}
 o=vec4(keep(c)*uDim,1.);}`;

// 鬼脸、玉娃娃：aD.x = 1 跟着下巴动，aD.y 是第几块。uKd 1 鬼 2 娃娃；uGx = (眼睛多亮, 嘴张多大, 慢慢出现, 眼泪流到哪里)
const VG=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD;uniform mat4 uVP,uSM,uMw,uJw;uniform vec3 uBmin,uBsz;${f?'':'out vec3 vL,vW,vS;centroid out vec3 vN;centroid out vec4 vC;flat out vec2 vM;out vec3 vP;'}
void main(){vec3 p=uBmin+aP*uBsz,n=octd(aN),q=p;if(aD.x*255.>.5){q=(uJw*vec4(p,1.)).xyz;n=mat3(uJw)*n;}vec3 w=(uMw*vec4(q,1.)).xyz;${f?'':`vL=p;vP=q;vW=w;vN=mat3(uMw)*n;float k=floor(aC.y*255.+.5),mt=floor(k/32.);vM=vec2(mt,floor(aD.y*255.+.5));vC=vec4(aC.x,(k-mt*32.-16.)/15.,q.z,q.y);vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
const FG=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS;centroid in vec3 vN;centroid in vec4 vC;flat in vec2 vM;in vec3 vP;out vec4 o;uniform float uKd;uniform vec4 uGx,uGl;uniform vec3 uTh;uniform mat4 uMw;uniform vec3 uEy[2];
// 从下面照上来的火光：嘴里、下巴底下
vec3 und(vec3 N,vec3 V,vec3 F0,float ro,vec3 al,float A){vec3 d=uGl.xyz-vW;float r2=dot(d,d)+.12;d*=inversesqrt(r2);float nl=max(dot(N,d),0.);return vec3(1.,.34,.07)*uGl.w/r2*(al*(nl*.8+.10)+F0*nl*ggx(max(dot(N,normalize(d+V)),0.),max(ro,.3))*.30)*A;}
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float m=vM.x,A=vC.x,cc=clamp(-vC.y,0.,1.),cx=clamp(vC.y,0.,1.);vec3 B=normalize(N*mat3(uMw)),w3=trw(B),f1=tri(vL*1.9,w3)-.5,f2=trs(vL*.60,w3),c;float nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);
 if(m>.5&&m<1.5){vec3 F0=uKd<1.5?vec3(1.,.62,.200):vec3(1.,.672,.235);N=normalize(N+f2*.12+f1*.05);float pat=clamp(cc*1.15+.85*(1.-A)*(1.-A),0.,1.);F0=mix(F0,F0*vec3(.20,.110,.050),pat);float ro=mix(.17,.50,pat*.8);c=gold(N,V,vW,vS,F0,ro,A,1.8)*(1.+.45*cx);if(uKd<1.5)c+=und(N,V,F0,.3,vec3(0.),A);}
 else if(m>1.5&&m<2.5&&abs(vM.y-3.)<.5&&uKd<1.5){c=vec3(.0030,.0008,.0005);}
 else if(m>1.5&&m<2.5){Sf s;s.alb=uKd<1.5?vec3(.006,.004,.004):vec3(.010,.024,.017);s.F0=vec3(.05);s.em=vec3(0.);s.N=N;s.ro=.24;s.ao=A;c=lit(s,vW,vS,1.6);}
 else if(uKd<1.5){
  if(m<.5){ // 黑铁：打过、烧过，棱上磨亮
   float r=tw(vL*.9,w3),s=tw(vL*vec3(2.7,2.7,1.1)+.3,w3),e=clamp(cx*1.5+.35*smoothstep(.55,.75,r)-.20,0.,1.);vec3 F0=mix(vec3(.105,.098,.096),vec3(.50,.46,.42),e);F0=mix(F0,vec3(.050,.022,.014),clamp(cc*1.2+.6*(1.-A)*(1.-A)+.35*smoothstep(.60,.42,r)-.12,0.,.88));float ro=mix(.36,.22,e)+.18*(s-.5);gK=vec3(.030,.010,.004);gE=vec3(.86,.72,.62);N=normalize(N+f1*.13+f2*.12);c=gold(N,V,vW,vS,F0,ro,A,1.8)+und(N,V,F0*1.6,ro,vec3(.030,.018,.014),A);}
  else if(m<3.5){ // 眼睛：烧红的炭，正中间一点黑
   float bl=uGx.x;int i=vL.x<0.?0:1;vec2 p=(vL.xy-uEy[i].xy)/.121;float r=length(p),q=.175*max(1.-pow(abs(p.y)/.50,2.),0.),d=abs(p.x)-q,pu=smoothstep(-.012,.028,d+.05*step(.50,abs(p.y))),an=atan(p.x,p.y),n=texture(uNz,p*.23+vec2(uT*.03,-uT*.05)).w,ir=texture(uNz,vec2(an*.42,r*.10-uT*.02)).x;
   float h=(.30+.86*exp(-r*r*2.3)+.40*(n-.5)+.42*(ir-.5)*smoothstep(.1,.5,r))*mix(.65,1.,nv),rg=exp(-pow((d-.050)/.034,2.))*step(abs(p.y),.56);vec3 em=vec3(1.,.050,.004)*h*1.25+vec3(1.,.24,.018)*h*h*h*.80+vec3(1.,.56,.12)*pow(h*.80,6.)*.40+vec3(1.,.44,.060)*rg*.80;c=em*bl*pu*mix(.45,1.,A)+(.05+.95*fr)*env(reflect(-V,N),.03)*1.4*pu;}
  else if(m<4.5){Sf s;vec3 tq=uTh-vP;float tr=dot(tq,tq)+.012,n=tw(vL*vec3(4.,1.2,4.),w3);s.alb=mix(vec3(.66,.52,.30),vec3(.20,.080,.024),clamp(cc*1.1+.9*(1.-A)+.25*(n-.4),0.,1.));s.F0=vec3(.055);s.em=vec3(0.);s.N=normalize(N+f1*.04);s.ro=.17;s.ao=A;c=lit(s,vW,vS,1.6)*1.1+s.alb*vec3(.30,.25,.20)*uAmb*A+und(N,V,vec3(.05),.25,s.alb,A)*.7+vec3(1.,.30,.05)*s.alb*(max(dot(B,tq)*inversesqrt(tr),0.)+.10)*(.030+.11*uGx.y)/tr;}
  else if(m<5.5){ // 舌头、喉咙：越里面越黑，一圈一圈往里收的肉褶，褶子里有几条烧着的裂缝
   bool tg=vM.y>8.5&&dot(vec2(vL.x/.238,(vL.z-.08)/.335),vec2(vL.x/.238,(vL.z-.08)/.335))<1.&&vL.y>-.442+min(vL.z,0.)*.45;float dz=clamp((.34-vP.z)/.84,0.,1.),j=uGx.y;vec2 ax=vP.xy-uTh.xy-vec2(0.,.04);float an=atan(ax.x,ax.y),n=tw(vL*1.5+vec3(0.,-uT*.050,0.),w3),nb=tw(vL*4.3+vec3(0.,-uT*.11,.3),w3),ck=smoothstep(.026,.003,abs(n-.50+(nb-.5)*.14)),fz=vP.z*44.+(texture(uNz,vec2(an*.16,vP.z*.5)).x-.5)*5.+sin(an*2.+1.)*1.1,fd=tg?.0:sin(fz);mat3 Mw=mat3(uMw);
   Sf s;s.alb=mix(vec3(.30,.017,.012),vec3(.050,.0026,.0018),clamp(cc*.8+.7*(1.-A)+dz*.55-fd*.22,0.,1.));if(tg){float gv=exp(-pow(vP.x/.020,2.));N=normalize(N-Mw*vec3(sign(vP.x)*exp(-pow((abs(vP.x)-.020)/.020,2.))*.55,0.,0.)+(tri(vL*5.,w3)-.5)*.10);s.alb*=1.-.72*gv;s.alb*=vec3(1.5,1.5,1.4);}else N=normalize(N+Mw*vec3(0.,0.,1.)*cos(fz)*.85);
   s.F0=tg?vec3(.032,.015,.013):vec3(.026,.008,.006);s.em=vec3(0.);s.N=N;s.ro=tg?.13:.40;s.ao=A;float dk=mix(1.,.035,pow(dz,.85))*(tg?1.05:.62);c=lit(s,vW,vS,1.6)*dk;
   if(tg){float w=max(dot(N,normalize(V+normalize(vec3(-.30,.80,.55)))),0.);c+=vec3(1.,.72,.52)*(pow(w,90.)*.55+pow(w,16.)*.014)*smoothstep(.0,.30,vP.z+.10);}
   float wi=smoothstep(.12,.42,dz)*smoothstep(1.02,.66,dz)*(.35+.95*j)*(tg?.55*smoothstep(.30,.62,dz):1.),pl=.75+.35*sin(uT*2.1+vP.z*9.);
   c+=vec3(1.,.105,.008)*ck*wi*1.35*pl+vec3(1.,.44,.070)*ck*ck*ck*wi*1.25*pl+vec3(1.,.070,.005)*pow(.5-.5*fd,2.5)*wi*.24*(.15+1.3*nb)*(tg?.0:1.)+vec3(1.,.09,.008)*smoothstep(.45,.72,n)*wi*.035;}
  else{ // 火一样的头发：从根里往外烧，火往上跑
   float y=clamp((vL.y-.12)/1.05,0.,1.),n=texture(uNz,vec2(vL.x*.95+vL.z*.7,vL.y*.42-uT*.21)).w,n2=texture(uNz,vec2(vL.x*2.3-vL.z,vL.y*1.0-uT*.42)).x,n3=texture(uNz,vec2(vL.x*4.6+vL.z*2.,vL.y*1.9-uT*.72)).y;float f=n*.95+n2*.62+n3*.30-.92;if(f<mix(-1.,-.02,smoothstep(.55,1.05,y+.10*(1.-nv))))discard;
   float h=clamp(.62+1.15*f+.55*cc-.30*cx-y*.62+.10*pow(1.-nv,2.),0.,1.25)*mix(.80,1.,min(uGx.x,1.2)),dm=mix(1.,mix(1.,.20,smoothstep(.18,.72,y)),uGx.w);
   c=vec3(.060,.0075,.0022)*(.5+uAmb*.8)*(.4+nv)+vec3(1.,.075,.004)*h*.95+vec3(1.,.30,.026)*h*h*h*1.30+vec3(1.,.68,.24)*pow(h,7.)*.85+(.04+.96*fr)*env(reflect(-V,N),.12)*.35;c*=dm*(.35+.65*A);}
 }else{
  if(m<.5){ // 青玉：里面有云，光会透进去一点，边上更亮，外面一层像玻璃
   vec3 vb=V*mat3(uMw)/length(uMw[0].xyz),rf=refract(-vb,B,.62),q1=vL+rf*.05,q2=vL+rf*.15;float a=tw(q1*.62,w3),b=tw(q2*.36+.37,w3),r=abs(tw(q1*.44+.71,w3)-.5),cl=smoothstep(.40,.66,a*.50+b*.50+(tw(q1*1.9,w3)-.5)*.22),wi=smoothstep(.050,.004,r)*smoothstep(.36,.60,b);
   float nl=dot(N,uKey),sh=shadow(vS,.0022,2.2),wr=max((nl+.45)/1.45,0.);wr*=wr;vec3 al=mix(vec3(.270,.530,.370),vec3(.022,.265,.105),cl);al=mix(al,vec3(.004,.140,.048),clamp(wi*.60+smoothstep(.54,.74,b)*cl*.85,0.,.88));float dk=clamp(cc*1.1+.45*(1.-A),0.,1.);al=mix(al,al*al*vec3(.50,.95,.60),dk*.85);
   vec3 R=reflect(-V,N);float so=clamp(pow(nv+A,exp2(-16.*.10-1.))-1.+A,0.,1.);vec3 tk=pow(al,vec3(1.45)),bl=pow(clamp(dot(V,-normalize(uKey+N*.35))*.5+.5,0.,1.),2.)*vec3(1.);c=al*uKeyC*wr*mix(.25,1.,sh)*.265+tk*uKeyC*(1.-wr)*.080*mix(.4,1.,A)+al*vec3(.27,.28,.25)*uAmb*(.50+.50*N.y)*A+al*dif(vW,N)*1.2+pow(al,vec3(.75))*vec3(.62,1.,.70)*pow(1.-nv,2.2)*.30*(.4+.6*A)*uAmb*(.55+.45*N.y)+tk*bl*.30*A;
   vec3 H=normalize(V+uKey);float F=.052+.95*fr;c+=F*(env(R,.035)*1.75*mix(1.,.40,cx)+env(R,.40)*1.1+lan(vW,R,.10)*1.5)*so+uKeyC*max(nl,0.)*sh*F*(min(ggx(max(dot(N,H),0.),.11),26.)*.42+ggx(max(dot(N,H),0.),.36)*.34)/(nv*.75+.25);}
  else if(m<3.5){Sf s;s.alb=vec3(.42,.012,.012)*mix(1.,.3,cc);s.F0=vec3(.04);s.em=vec3(0.);s.N=normalize(N+f1*.10);s.ro=.42;s.ao=A;c=lit(s,vW,vS,1.6)*1.3;}
  else{ // 眼泪：水晶，亮的地方一直往下流
   float y=vL.y,e=uGx.w,fl=smoothstep(e-.02,e+.05,y);if(fl<.02)discard;float w=texture(uNz,vec2(vL.x*1.4,y*.75+uT*.22)).x-.5;N=normalize(N+vec3(w*.35,w*.8,0.));nv=max(dot(N,V),.03);vec3 R=reflect(-V,N),T=refract(-V,N,.72);float eg=pow(1.-nv,1.6),ku=max(dot(N,normalize(V+uKey)),0.);c=mix(vec3(.040,.235,.165),vec3(.66,.88,.92),clamp(.05+eg*1.25,0.,1.))*(.42+.45*uAmb)+env(T,.06)*vec3(.80,.97,1.)*.9+(.07+.93*pow(1.-nv,4.))*env(R,.02)*2.4+uKeyC*(pow(ku,220.)*2.0+pow(ku,24.)*.10)+vec3(.70,.93,1.)*smoothstep(.06,.26,w)*.70;c*=fl;}
  if(uGx.z<.995){if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>uGx.z*1.02)discard;c*=mix(.45,1.,uGx.z);}}
 o=vec4(keep(c)*uDim,1.);}`;

// 金牌、油灯：一般的小模型。uKd 0 金牌 1 油灯。金牌的浮雕 uPf（边上的云纹）、uPl（刻下去的字）
const VPR=f=>HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE;uniform mat4 uVP,uSM,uMw;uniform float uKd;${f?'':'out vec3 vL,vW,vN,vS;out vec4 vC;flat out vec4 vF;'}void main(){vec3 w=uKd<.5?(uMw*vec4(aP,1.)).xyz:aD.xyz+aP*aD.w;${f?'':'vL=aP;vW=w;vN=uKd<.5?mat3(uMw)*aN:aN;vC=aC;vF=aE;vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;'}gl_Position=uVP*vec4(w,1.);}`;
const FPR=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vN,vS;in vec4 vC;flat in vec4 vF;out vec4 o;uniform float uKd;uniform mat4 uMw;uniform sampler2D uPf,uPl,uHm;uniform vec4 uPk;
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float A=vC.w;vec3 c,w3=trw(N);
 if(uKd<.5){ // 金牌：边是抛光的，中间是一丝一丝拉过的金面，字刻下去、填黑漆。uPk x 掀开多少 y 光照到哪里 z 多亮
  vec2 q=vec2(vC.x,1.-vC.y),ab=abs(vL.xy);vec4 z=texture(uPf,q),t=texture(uPl,q);float in0=step(ab.x,.424)*step(ab.y,.344)*step(.161,length(ab-vec2(.5,.42))),lt=smoothstep(.02,.20,uPk.x);vec3 X=normalize(mat3(uMw)*vec3(1.,0.,0.)),Y=normalize(mat3(uMw)*vec3(0.,1.,0.));
  vec2 e=(z.xy*2.-1.)*vec2(1.,-1.)*smoothstep(.0,.25,z.a),g=(t.xy*2.-1.)*vec2(1.,-1.)*lt;vec4 hm=texture(uHm,q*vec2(1.9,1.6));float br2=texture(uNz,q*1.7).w-.5,ink=smoothstep(.40,.60,t.z)*lt,rm=smoothstep(.10,.34,t.a)*(1.-ink)*lt;
  N=normalize(N-(X*e.x+Y*e.y)*1.25+(X*g.x+Y*g.y)*1.05*(1.-ink*.55)+(X*(hm.x*2.-1.)-Y*(hm.y*2.-1.))*.21*in0*(1.-ink)*(1.-smoothstep(.0,.5,t.a)*.6)+(X+Y)*br2*.05);
  vec3 F0=mix(vec3(1.,.70,.27),vec3(1.,.655,.205),in0);float pat=clamp((1.-in0)*(1.-z.z)*.62+(1.-A)*.8+rm*.25,0.,1.);F0=mix(F0,F0*vec3(.26,.140,.060),pat);
  // 光从掀开的底下照进来：字一定是亮的，上面还盖着的地方是暗的
  float ed=smoothstep(uPk.y+.16,uPk.y-.10,vL.y),nv=max(dot(N,V),.03);vec3 kf=normalize(vec3(-.22,.30,1.));
  c=gold(N,V,vW,vS,F0,mix(.20,.27,in0)+.18*pat,A,1.8)*mix(1.,.72,in0);
  float sl=vL.x*.62+vL.y+br2*.10,gl=.62+.70*smoothstep(.30,.0,abs(sl-.18))+.26*smoothstep(.12,.0,abs(sl+.34))-.26*smoothstep(.15,.62,length(vL.xy*vec2(.8,1.)));c+=mix(F0*vec3(.98,.80,.52),F0,clamp(gl*1.25-.45,0.,1.))*(1.-ink)*(vec3(1.,.93,.80)*(.20+.40*pow(max(dot(N,normalize(kf+V)),0.),26.)+.34*pow(max(dot(N,normalize(kf+V+vec3(.10,.06,0.))),0.),190.)+.12*max(dot(N,kf),0.))*gl*(1.-.45*pat))*in0*ed*uPk.z;
  {vec3 R=reflect(-V,N);float f=.05+.95*pow(1.-nv,5.);vec3 k=vec3(.0055,.0038,.0032)*(uKeyC*.2+uAmb)+f*env(R,.05)*.9;c=mix(c,k,ink*.985);}
  c*=mix(.030,1.,max(ed,.10*lt))*mix(.55,1.,lt);}
 else{vec3 f1=tri(vL*4.,w3)-.5;if(vC.z<.5){N=normalize(N+f1*.05);c=gold(N,V,vW,vS,${GF}*mix(.35,1.,A),.24,A,1.5);c+=${GF}*vec3(1.,.62,.28)*vF.x*(.35*max(N.y,0.)+.10)*smoothstep(-.10,.0,vL.y);}else c=vec3(.05,.022,.005)+vec3(1.,.42,.08)*vF.x*.30;c*=mix(.05,1.,min(vF.x*1.2+.12,1.))*vF.z;}
 o=vec4(keep(c)*uDim,1.);}`;
// 火苗：一片对着镜头的小方块。aD 位置、大小；aE = (多亮, 种子, 0, 0)
const VFL=HEAD+`in vec2 aP;in vec4 aD,aE;uniform mat4 uVP;uniform vec3 uX,uY;out vec2 u;flat out vec4 vF;void main(){u=vec2(aP.x*2.-1.,aP.y);vF=aE;vec3 w=aD.xyz+(uX*u.x*.42+uY*(u.y*1.25-.16))*aD.w;gl_Position=uVP*vec4(w,1.);}`;
const FFL=HEAD+`in vec2 u;flat in vec4 vF;out vec4 o;uniform sampler2D uNz;uniform float uT,uDim,uBo;void main(){float t=uT*1.7+vF.y*7.,y=u.y,n=texture(uNz,vec2(vF.y*.37+u.x*.05,y*.22-t*.11)).x-.5,x=u.x+n*.55*y*y+.10*sin(t*1.9)*y*y;y=(y-.10)/.86;
 float w=.50*pow(max(1.-y,0.),.75)*smoothstep(-.02,.30,y)+.02,d=abs(x)/w,a=y<0.||y>1.?0.:smoothstep(1.,.35,d)*smoothstep(1.,.80,y);float co=smoothstep(.85,.1,d)*smoothstep(-.02,.22,y)*(1.-smoothstep(.45,.95,y));
 vec3 c=mix(vec3(1.,.26,.030)*.9,vec3(1.,.66,.24)*2.4,co)*a;c=mix(c,vec3(.05,.12,.42)*a*.8,smoothstep(.16,.02,y));c+=vec3(1.,.40,.10)*exp(-dot(vec2(u.x,(u.y-.45)*1.1),vec2(u.x,(u.y-.45)*1.1))*4.2)*.050*smoothstep(1.,.6,abs(u.x))*smoothstep(0.,.2,u.y)*smoothstep(1.,.75,u.y);o=vec4(c*vF.x*uBo*uDim,0.);}`;
// 墙：黑漆木板，一格一格用金线压边，格子里淡淡描着云。uLm 每盏灯 (x, y, 多亮, 底下挂着面具没有)；uGw = (每排的相位, 上面几排错开, 最下面一排错开, 最下面一排是第几排)
const VW=HEAD+`in vec2 aP;uniform mat4 uVP,uSM;out vec3 vW,vS;void main(){vW=vec3((aP*2.-1.)*vec2(12.,9.),-.25);vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FW=HEAD+ENV+SHD+GLD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uZi;uniform vec4 uLm[12],uGw;uniform float uK;
void main(){vec2 P=vW.xy;float px=max(length(vec2(length(dFdx(P)),length(dFdy(P))))*.72,1e-4);vec3 V=normalize(uCam-vW);
 float ry=(P.y-uGw.x)/1.92,r=floor(ry+.5),rx=P.x/1.24-(r<=uGw.w+.01?uGw.z:uGw.y),q=floor(rx+.5);vec2 c=vec2((rx-q)*1.24,(ry-r)*1.92),b=vec2(.62,.96)-vec2(.062),a=abs(c),sg=vec2(c.x<0.?-1.:1.,c.y<0.?-1.:1.);
 float bd=max(a.x-b.x,a.y-b.y),cd=.085-length(a-b),d=max(bd,cd);vec2 g=cd>bd?-(a-b)/max(length(a-b),1e-4):(a.x-b.x>a.y-b.y?vec2(1.,0.):vec2(0.,1.));g*=sg;      // 每一格的边：四个角往里凹
 float bz=clamp(d/.0125,-1.,1.),be=clamp((.0125-abs(d))/px+.5,0.,1.),l2=clamp((.0030-abs(d+.036))/px+.5,0.,1.),inn=smoothstep(px,-px,d);
 vec4 z=texture(uZi,vec2(c.x/1.10+.5,.5-c.y/1.76));float pa=inn*smoothstep(.36,.64,z.z)*step(abs(c.x),.55)*step(abs(c.y),.88);vec4 n1=texture(uNz,P*vec2(.55,.09)+q*.17),n2=texture(uNz,P*vec2(3.1,.42));
 vec3 N=normalize(vec3(g*bz*be*1.15+(vec2(n1.x,n1.y)-.5)*vec2(.05,.02)+(z.xy*2.-1.)*vec2(-1.,1.)*.35*pa,1.));
 // 灯：每盏灯照亮自己底下那一片；面具挡住的地方是暗的
 vec3 R=reflect(-V,N),sp=vec3(0.);float oc=0.,ld=0.;vec2 dr=vec2(0.);for(int i=0;i<12;i++){vec4 L=uLm[i];if(L.w<.5)continue;vec2 e=L.xy-P;float r2=dot(e,e);if(r2>9.)continue;float w=L.z/((1.+r2*7.)*(1.+r2*1.3));ld+=w;dr+=e*w;vec3 D=vec3(L.xy+vec2(0.,.05),-.02)-vW;float t=max(dot(D,R),0.);vec3 h=D-R*t;sp+=L.z*(exp(-dot(h,h)*90.)*.9+exp(-dot(h,h)*9.)*.05);
  if(L.w>1.){vec2 m=(P-L.xy+vec2(0.,.86))/vec2(.50,.74);oc=max(oc,(1.-smoothstep(.70,1.32,length(m)))*min(L.w-1.,1.));}}
 vec3 Ld=normalize(vec3(dr/max(ld,1e-4),.30));float nl=max(dot(N,Ld),0.),kl=max(dot(N,uKey),0.),sh=shadow(vS,.0010,3.2),dk=1.-.78*oc;
 vec3 alb=mix(vec3(.0200,.0098,.0066),vec3(.0125,.0082,.0066),inn)*(.70+.60*n1.w)*(.85+.3*n2.x),lp=vec3(1.,.62,.29);float nv=max(dot(N,V),.03);
 vec3 c0=alb*(lp*ld*nl*4.6*dk+uKeyC*kl*sh*.60*dk+vec3(.16,.12,.10)*uAmb)+(.045+.9*pow(1.-nv,5.))*(env(R,.10)*.75*dk+lp*sp*2.2*dk)+.045*lan(vW,R,.2);
 c0*=1.-.55*exp(-max(-d,0.)*26.)*inn;                                      // 金线压着的地方有一点阴影
 float mt=max(max(be,l2),pa*.60);if(mt>.004){vec3 F0=vec3(.90,.53,.165),gc=F0*(env(R,.26)*.85+lp*ld*(nl*.85+.12)*1.9+uKeyC*kl*sh*.28)*dk;c0=mix(c0,gc*mix(.50,1.,be)*(1.-.35*(n2.x-.5)),mt*mix(.72,1.,be));}
 c0*=smoothstep(8.5,3.2,length(P*vec2(1.,.9)));o=vec4(keep(c0)*uK*uDim,1.);}`;
// 红幕布：两边垂下来的丝绒，上面往中间收。uCx = (里面那一边在哪里, 外面那一边, 最上面 y, 最下面 y)，uCy = (上面往中间伸多少, 从哪里开始收, 哪一边, 挂在多前面)
const VCU=HEAD+`in vec3 aP;uniform mat4 uVP,uSM;uniform vec4 uCx,uCy;uniform float uT;out vec3 vW,vS,vN,vU;
float fz(float s,float v){float q=s+.012*sin(v*3.7+s*3.)+.03*v*s;return (.052*sin(q*31.+.7*sin(q*6.3+v*1.3))+.020*sin(q*67.+1.3+v*1.7)+.008*sin(q*121.+v*3.))*smoothstep(.035,.16,s);}
void main(){float u=aP.x,v=aP.y,y=mix(uCx.z,uCx.w,v),t=clamp((y-uCy.y)/max(uCx.z-uCy.y,.01),0.,1.),x0=uCx.x-uCy.x*t*t*(1.+.25*t),x1=uCx.y,x=mix(x0,x1,u),s=u*max(x1-x0,.1),sw=.014*sin(uT*.55+v*3.)*(1.-u);
 float z=fz(s,v),e=.004,dz=(fz(s+e,v)-z)/e,dy=(fz(s,v+e)-z)/e/(uCx.w-uCx.z);x+=sw;vec3 w=vec3(uCy.z*x,y,uCy.w+z);vW=w;vU=vec3(u*max(x1-x0,.1),v,z);vN=vec3(-dz*uCy.z,-dy,1.);vec4 q=uSM*vec4(w,1.);vS=q.xyz*.5+.5;gl_Position=uVP*vec4(w,1.);}`;
const FCU=HEAD+ENV+SHD+GLD+`in vec3 vW,vS,vN,vU;out vec4 o;uniform float uK;void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);float nv=max(dot(N,V),.03),n=texture(uNz,vW.xy*vec2(2.3,.5)).x,n2=texture(uNz,vW.xy*9.).y,ed=vU.x;
 float wr=max((dot(N,uKey)+.15)/1.15,0.);vec3 al=vec3(.150,.0055,.0052)*(.70+.6*n);vec3 c=al*(uKeyC*wr*wr*.30+vec3(.14,.10,.08)*uAmb)+vec3(.42,.034,.020)*pow(1.-nv,1.8)*(.30*uAmb+.16*uKeyC*wr)*(.7+.6*n2)+al*env(N,.9)*.8;c*=mix(.10,1.,smoothstep(-.070,.045,vU.z));
 // 金边：一条细细的流苏
 float g=smoothstep(.066,.062,ed);if(g>.01){float rp=vW.y*62.+ed*52.,s=.5+.5*sin(rp),bd=ed<.044?1.:0.;s=mix(1.,s,bd)*mix(1.,.35,smoothstep(.040,.044,ed)*smoothstep(.050,.046,ed));N=normalize(vec3((ed-.022)/.03*bd,-cos(rp)*.55*bd,1.));c=mix(c,vec3(1.,.62,.20)*(env(reflect(-V,N),.26)*.8+uKeyC*max(dot(N,uKey),0.)*.13+.010)*(.25+.75*s),g);}
 c*=smoothstep(6.5,2.0,abs(vW.y)*.75+max(abs(vW.x)-2.,0.)*.5);o=vec4(keep(c)*uK*uDim,1.);}`;
// 后面那一群拍下来、糊掉：一圈一圈取样，亮的火苗会变成一颗一颗圆圆的光
const FBL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uR,uLv;void main(){vec3 c=vec3(0.);float W=0.,j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2831;for(int i=0;i<22;i++){float f=(float(i)+.5)/22.,r=sqrt(f),a=float(i)*2.39996+j;vec3 q=min(textureLod(uS,u+vec2(cos(a),sin(a))*r*uR*uP,uLv).rgb,vec3(6.));float w=1.+.6*r;c+=q*w;W+=w;}o=vec4(c/W,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(uS,u+vec2(x,y)*uP).rgb*(2.-abs(float(x)))*(2.-abs(float(y)));o=vec4(c/16.*uK,1.);}`;
const FS1=HEAD+`void main(){}`;
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
// ——— 给 4-game.js、5-ui.js 用的（说明在 画面.md） ———
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,0,16],tgt:[0,0,0],fov:.5,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.12,fade:1,bl:.085,rad:0,rc:[.5,.5],ca:0,vig:.46,sat:1.05,ray:0,rayP:null,rayC:[1,.60,.24],wv:[0,0,0,0],dg:0,vp:null,rg:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const MK=Array.from({length:12},(_,i)=>({on:false,dead:0,k:i,p:[0,0,0],s:1,yaw:0,pit:0,rol:0,lift:0,cr:0,hot:0,lit:.6,of:[0,0,0]}));
const PL={on:false,p:[0,0,0],s:1,k:1},GH={on:false,p:[0,0,0],s:1,yaw:0,pit:0,jaw:0,eye:1,k:1,t:0},BB={on:false,p:[0,0,0],s:1,yaw:0,pit:0,cry:0,k:1,t:0};
let PLT=null;function plateText(t){if(PLT===t&&G.pl)return;PLT=t;if(!G.frl)return;const o=G.pl;G.pl=relief(wordCv(t),1024,860,2.2,gl.CLAMP_TO_EDGE,G.frl);if(o)gl.deleteTexture(o)}
const pick=a=>a[Math.floor(Math.random()*a.length)];
// —— 面具：掀起来是绕额头那条轴往上翻，整张再往上让一点 ——
const maskM=m=>{const o=m.of||[0,0,0],L=clamp(m.lift||0,0,1.15);let M=M4.chain(M4.T(m.p[0],m.p[1]+L*.10*m.s,m.p[2]),M4.Y(m.yaw+o[0]),M4.X(m.pit+o[1]),M4.Z(m.rol+o[2]),M4.S(m.s,m.s,m.s));return L>0?M4.chain(M,M4.T(0,.62,-.10),M4.X(-L*1.94),M4.T(0,-.62,.10)):M};
const quatM=(m,s)=>{const a=m[0]/s,b=m[5]/s,c=m[10]/s,t=a+b+c;let q;if(t>0){const k=Math.sqrt(t+1)*2;q=[(m[6]-m[9])/s/k,(m[8]-m[2])/s/k,(m[1]-m[4])/s/k,k/4]}else if(a>b&&a>c){const k=Math.sqrt(1+a-b-c)*2;q=[k/4,(m[4]+m[1])/s/k,(m[8]+m[2])/s/k,(m[6]-m[9])/s/k]}else if(b>c){const k=Math.sqrt(1+b-a-c)*2;q=[(m[4]+m[1])/s/k,k/4,(m[9]+m[6])/s/k,(m[8]-m[2])/s/k]}else{const k=Math.sqrt(1+c-a-b)*2;q=[(m[8]+m[2])/s/k,(m[9]+m[6])/s/k,k/4,(m[1]-m[4])/s/k]}const l=Math.hypot(...q)||1;return q.map(x=>x/l)};
// —— 裂开：左右两大半往两边飞，边走边转；十四片小的往外崩 ——
const SPC=[];                                                   // {c 第几种雕法, k 第几种漆, j 第几块, p 重心, q 转向, v, w 转速, s, t}
const crackAt=(i,o)=>{const L=G.mm[MK[i].k%4].ck;let b=L[0];for(const q of L)if(Math.abs(q[2]-o)<Math.abs(b[2]-o))b=q;return[b[0],b[1],.17]};
function split(i,x=1){if(!G.mm)return;const m=MK[i],c=m.k%4,M=maskM(m),q0=quatM(M,m.s),o=[m.p[0],m.p[1],m.p[2]],qt=calm.matches?.35:1;
 G.mm[c].full.pc.forEach((p,j)=>{const w=M4.pt(M,p.c),d=p.side,b=!!p.big,e=V3.sub(w,o);
  SPC.push({c,k:m.k,j,p:w,q:q0.slice(),s:m.s,t:0,v:b?[d*R(1.75,2.1)*x,R(.35,.75),R(.55,.95)]:[(e[0]*R(2.5,6)+R(-1.4,1.4))*x,(e[1]*R(1.5,3.5)+R(.4,2.8))*x,R(.8,4.2)*x],w:b?[R(-.35,.35),d*R(1.7,2.2),-d*R(.35,.75)]:[R(-9,9),R(-9,9),R(-7,7)]})});
 // 缝里喷出来的火星、火、烟
 const L=G.mm[c].ck;for(let n=0;n<Math.round(46*qt);n++){const q=pick(L),w=M4.pt(M,[q[0],q[1],.16]),a=(Math.random()<.5?-1:1),v=R(1.6,6.5)*x;emit({k:3,x:w[0],y:w[1],z:w[2],vx:a*v,vy:R(-1.2,2.2),vz:R(.2,3.2),g:5,dr:1.5,s:R(.007,.0145),st:R(1,2),c:pick([[3.6,2.2,.85],[3.2,1.5,.34],[2.6,.95,.15]]),L:R(.25,.9),fo:.4,fi:.006,fl:-9})}
 for(let n=0;n<Math.round(11*qt);n++){const q=pick(L),w=M4.pt(M,[q[0],q[1],.05]);emit({k:4,x:w[0],y:w[1],z:w[2],vx:R(-1.8,1.8),vy:R(-.2,.9),vz:R(.2,1.2),dr:3.6,s:R(.07,.13),gr:R(.7,1.3),gd:4,c:[R(.80,1.0),0,0],a:.62,L:R(.20,.38),fi:.01,fo:.16,tp:1.1})}
 for(let n=0;n<Math.round(9*qt);n++)emit({k:2,x:o[0]+R(-.35,.35),y:o[1]+R(-.5,.5),z:o[2]+R(-.2,.3),vx:R(-.8,.8),vy:R(.1,.7),vz:R(-.2,.5),dr:1.4,s:R(.16,.28),gr:R(.5,.9),c:[.070,.050,.036],a:.24,L:R(.9,1.9),fi:.08,fo:1.1})}
// 掰的时候从缝边上崩掉几粒
function chip(i,x=.5){if(!G.mm)return;const m=MK[i],c=m.k%4,M=maskM(m),q0=quatM(M,m.s),n=3;for(let j=0;j<n;j++){if(SPC.length>=60)SPC.shift();const o=R(30,40+215*clamp(x)),w=M4.pt(M,crackAt(i,o)),d=Math.random()<.5?-1:1;SPC.push({c,k:m.k,j:2+Math.floor(Math.random()*(G.mm[c].full.pc.length-2)),p:w,q:q0.slice(),s:m.s*R(.20,.42),t:0,v:[d*R(.3,1.3),R(.3,1.5),R(.7,1.7)],w:[R(-11,11),R(-11,11),R(-9,9)]})}
 for(let j=0;j<9;j++){const w=M4.pt(M,crackAt(i,R(0,40+215*clamp(x))));emit({k:3,x:w[0],y:w[1],z:w[2],vx:R(-1.6,1.6),vy:R(-.2,1.6),vz:R(.3,1.6),g:6,dr:1,s:R(.005,.0095),c:[2.6,1.75,.85],L:R(.15,.5),st:1,fo:.2,fl:-9})}}
function sweep(){SPC.length=0}
function stepG(dt){if(!(dt>0))return;const h=dt*.5;for(let i=SPC.length-1;i>=0;i--){const s=SPC[i];s.t+=dt;s.v[1]-=6.2*dt;for(let j=0;j<3;j++)s.p[j]+=s.v[j]*dt;const[a,b,c,d]=s.q,[x,y,z]=s.w,p=a+h*(x*d+y*c-z*b),q=b+h*(y*d+z*a-x*c),r=c+h*(z*d+x*b-y*a),t=d-h*(x*a+y*b+z*c),l=1/Math.sqrt(p*p+q*q+r*r+t*t);s.q=[p*l,q*l,r*l,t*l];if(s.p[1]<-7||s.t>6)SPC.splice(i,1)}}
// —— 开机 ——
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const at12=nb=>{for(const[l,n,t,o]of[[0,3,gl.UNSIGNED_SHORT,0],[2,4,gl.UNSIGNED_BYTE,8]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,12,o)}gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.SHORT,true,4,0)};
// 法线：档案里只有 8 位，亮漆照着灯的时候看得出一格一格。开机时照邻居抹平一点（弯得急的地方不抹，棱和刻痕都还在），存成 16 位
function*normsG(b,o,q,I,it=6){const n=q.nv,d=new DataView(b,o,n*12),N=new Float32Array(n*3),P=new Float32Array(n*3),M=new Uint8Array(n),z=q.bmax.map((v,k)=>(v-q.bmin[k])/65535);
 for(let i=0,e=0,k=0;i<n;i++,e+=12,k+=3){const u=Math.max(-1,d.getInt8(e+6)/127),v=Math.max(-1,d.getInt8(e+7)/127);let c=1-Math.abs(u)-Math.abs(v),t=Math.max(-c,0),x=u+(u>=0?-t:t),y=v+(v>=0?-t:t);const l=1/Math.hypot(x,y,c);N[k]=x*l;N[k+1]=y*l;N[k+2]=c*l;for(let j=0;j<3;j++)P[k+j]=q.bmin[j]+d.getUint16(e+j*2,true)*z[j];M[i]=d.getUint8(e+9)>>5;if(i%4000===3999)yield}yield;
 const m=q.ni,A=new Float32Array(n*3),L=new Float32Array(m);for(let t=0;t<m;t++){const p=I[t]*3,r=I[t%3===2?t-2:t+1]*3;L[t]=1/(Math.hypot(P[p]-P[r],P[p+1]-P[r+1],P[p+2]-P[r+2])+.003)}yield;
 for(let k=0;k<it;k++){A.set(N);for(let t=0;t<m;t++){if(t%24000===23999)yield;const p=I[t]*3,r=I[t%3===2?t-2:t+1]*3,c=N[p]*N[r]+N[p+1]*N[r+1]+N[p+2]*N[r+2];if(c<.9)continue;const w=clamp((8-Math.sqrt(Math.max(0,2-2*c))*L[t])*.2)*.5;if(w<=0)continue;for(let j=0;j<3;j++){A[p+j]+=N[r+j]*w;A[r+j]+=N[p+j]*w}}for(let i=0;i<n*3;i+=3){const l=1/(Math.hypot(A[i],A[i+1],A[i+2])||1);N[i]=A[i]*l;N[i+1]=A[i+1]*l;N[i+2]=A[i+2]*l}yield}return{n,N,P,M}}
// 省的那一份三角形少，自己的法线太粗：每个点跟细的那一份最近的地方借
function*lendG(a,f){const C=.05,G2=new Map(),K=(x,y,z)=>(Math.floor(x/C)+64)*16384+(Math.floor(y/C)+64)*128+Math.floor(z/C)+64;for(let i=0;i<f.n;i++){const k=K(f.P[i*3],f.P[i*3+1],f.P[i*3+2]),L=G2.get(k);L?L.push(i):G2.set(k,[i]);if(i%4000===3999)yield}yield;
 for(let i=0;i<a.n;i++){if(i%500===499)yield;const e=i*3,x=a.P[e],y=a.P[e+1],z=a.P[e+2];let sx=0,sy=0,sz=0,sw=0;for(let q=-1;q<2;q++)for(let r=-1;r<2;r++)for(let s=-1;s<2;s++){const L=G2.get(K(x+q*C,y+r*C,z+s*C));if(L)for(const j of L){if(f.M[j]!==a.M[i])continue;const p=j*3,c=f.N[p]*a.N[e]+f.N[p+1]*a.N[e+1]+f.N[p+2]*a.N[e+2];if(c<.35)continue;const d=(f.P[p]-x)**2+(f.P[p+1]-y)**2+(f.P[p+2]-z)**2,w=c/(d*d+1e-8);sx+=f.N[p]*w;sy+=f.N[p+1]*w;sz+=f.N[p+2]*w;sw+=w}}if(sw>0){const l=1/(Math.hypot(sx,sy,sz)||1);a.N[e]=sx*l;a.N[e+1]=sy*l;a.N[e+2]=sz*l}}return a}
const oct16=o=>{const R=new Int16Array(o.n*2);for(let i=0;i<o.n;i++){const x=o.N[i*3],y=o.N[i*3+1],z=o.N[i*3+2],s=1/(Math.abs(x)+Math.abs(y)+Math.abs(z)||1);let u=x*s,v=y*s;if(z<0){const a=(1-Math.abs(v))*(u>=0?1:-1),b=(1-Math.abs(u))*(v>=0?1:-1);u=a;v=b}R[i*2]=Math.round(u*32767);R[i*2+1]=Math.round(v*32767)}return R};
// 四张面具：每张细的、省的各一份。vi 一次画好几张（墙上），v1 一张一张画（眼前的、碎块）
const MI=12,IA=new Float32Array(4*MI*16),IC=[0,0,0,0];
function*upMask({H,b,D0},KS,c){const m=H.masks[c],o={ck:m.crack.filter(q=>q[1]<.66&&q[1]>-.68)};let nf=null;for(const[k,l]of KS){const q=m[k],L=m[l];let end=q.io+q.ni*2;for(const p of L)end=Math.max(end,p.io+p.ni*2,p.wo+p.wn*2);
  const ix=new Uint16Array(b.slice(D0+q.io,D0+end)),nr=yield*normsG(b,D0+q.vo,q,ix,nf?1:6);if(nf)yield*lendG(nr,nf);else nf=nr;yield;const vb=buf(new Uint8Array(b,D0+q.vo,q.nv*12)),nb=buf(oct16(nr)),va=()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,vb);at12(nb);return v},v1=va(),eb=buf(ix,0,gl.ELEMENT_ARRAY_BUFFER),vi=va();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,c*MI*64+i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);
  o[k]={v1,vi,n:q.ni,lo:q.bmin,sz:q.bmax.map((v,i)=>v-q.bmin[i]),pc:L.map(p=>({c:p.c,side:p.side,big:p.big,a:p.io-q.io,n:p.ni,wa:p.wo-q.io,wn:p.wn}))};yield}o.full=o.full||o.lite;G.mm[c]=o}
// 鬼脸、玉娃娃：很多零件合成一份，每个顶点记住自己跟不跟着下巴动、是哪一块
function*upFace({H,b,D0},fu){const mg=function*(L,jw){const lo=[9,9,9],hi=[-9,-9,-9];let nv=0,ni=0;for(const p of L){nv+=p.nv;ni+=p.ni;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.bmin[k]);hi[k]=Math.max(hi[k],p.bmax[k])}}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),sz=hi.map((v,k)=>v-lo[k]);let o=0,bs=0,q=0;
  for(const p of L){const s=new DataView(b,D0+p.vo,p.nv*12),x=new Uint16Array(b.slice(D0+p.io,D0+p.io+p.ni*2)),z=p.bmax.map((v,k)=>(v-p.bmin[k])/65535),J=jw.includes(p.name)?1:0,O=oct16(yield*normsG(b,D0+p.vo,p,x,4));yield;for(let i=0;i<p.nv;i++,o+=20){const e=i*12;for(let k=0;k<3;k++)d.setUint16(o+k*2,Math.round((p.bmin[k]+s.getUint16(e+k*2,true)*z[k]-lo[k])/sz[k]*65535),true);d.setInt16(o+8,O[i*2],true);d.setInt16(o+10,O[i*2+1],true);for(let k=8;k<12;k++)d.setUint8(o+k+4,s.getUint8(e+k));d.setUint8(o+16,J);d.setUint8(o+17,{eye:3,gum:4,tongue:9}[p.name]||0)}for(let i=0;i<p.ni;i++)I[q++]=x[i]+bs;bs+=p.nv;yield}
  const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Uint8Array(B));for(const[l,n,t,a]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.SHORT,8],[2,4,gl.UNSIGNED_BYTE,12],[3,4,gl.UNSIGNED_BYTE,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,20,a)}buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{v,n:ni,lo,sz}};
 const j=H.ghost.jaw;const gh={full:fu&&(yield*mg(H.ghost.full,j.parts)),lite:yield*mg(H.ghost.lite,j.parts),pv:j.pivot,mx:j.max,ey:new Float32Array(H.ghost.eyes.flat()),th:new Float32Array(H.ghost.throat||[0,-.436,-.338])},bb={full:fu&&(yield*mg(H.doll.full,[])),lite:yield*mg(H.doll.lite,[])};for(const o of[gh,bb])o.full=o.full||o.lite;G.gh=gh;G.bb=bb}
// 四张正面的法线图：拍一次，漆面抹平，最后做成一层一层缩小的
function noMap(pr,pf,pj){const W=1024,H=1440,F=G.f16?gl.RGBA16F:gl.RGBA8,mk=l=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,l,F,W,H);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,l>1?gl.LINEAR_MIPMAP_LINEAR:gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return{t,f:fboT(t)}};
 const a=mk(1),X=[mk(1),mk(1),mk(1)],z=mk(11),d=gl.createRenderbuffer();gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);if(G.f16){gl.bindFramebuffer(gl.FRAMEBUFFER,a.f);gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,W,H);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(pr.p);G.mm.forEach((o,c)=>{const m=o.full;gl.uniform3fv(pr.u.uBmin,m.lo);gl.uniform3fv(pr.u.uBsz,m.sz);gl.uniform2f(pr.u.uCl,(c&1)-.5,(c>>1)-.5);gl.bindVertexArray(m.v1);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0)});gl.disable(gl.DEPTH_TEST);
  gl.useProgram(pf.p);const go=(s,d,x,y)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);bindT(pf,'uS',0,s.t);gl.uniform2f(pf.u.uR,x,y);quad()};let s=a;for(const r of[8,4,2,1]){go(s,X[2],r,0);go(X[2],X[0],0,r);s=X[0]}for(const r of[16,8,4,2,1]){go(s,X[2],r,0);go(X[2],X[1],0,r);s=X[1]}
  gl.useProgram(pj.p);gl.bindFramebuffer(gl.FRAMEBUFFER,z.f);bindT(pj,'uS',0,a.t);bindT(pj,'uA',1,X[0].t);bindT(pj,'uB',2,X[1].t);quad()}else{gl.bindFramebuffer(gl.FRAMEBUFFER,z.f);gl.clear(gl.COLOR_BUFFER_BIT)}
 gl.bindTexture(gl.TEXTURE_2D,z.t);gl.generateMipmap(gl.TEXTURE_2D);for(const o of[a,...X]){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f)}gl.deleteFramebuffer(z.f);gl.deleteRenderbuffer(d);G.nm=z.t}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const LMA=new Float32Array(MI*8);                               // 油灯：位置、大小｜多亮、种子、明暗、0
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0,0],tell=()=>on&&on(clamp(.04+pg[0]*.44+pg[2]*.18+pg[1]*.32)),d1=getZ('./mask-v2',k=>{pg[0]=k;tell()}),d2=getZ('./face-v2',k=>{pg[2]=k;tell()});d1.catch(()=>0);d2.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pm=P(VM(0),FM);G.sm=P(VM(1),FS1);G.pg=P(VG(0),FG);G.sg=P(VG(1),FS1);G.ppr=P(VPR(0),FPR);G.spr=P(VPR(1),FS1);G.pw=P(VW,FW);G.pcu=P(VCU,FCU);G.pfl=P(VFL,FFL);G.pbl=P(VQ,FBL);G.pbg=P(VQ,FBG);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.frl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV),pnm=P(VNM,FNM),pnf=P(VQ,FNF),pnj=P(VQ,FNJ);gl.flush();
 await new Promise(r=>setTimeout(r,0));const lm=lampMesh().up(),pm=plateMesh().up(),dm=drapeMesh(72,30).up();G.plv={v:pm.vao,n:pm.n};G.drv={v:dm.vao,n:dm.n};await progW(L,k=>{pg[1]=k*.9;tell()});gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.tl=relief(tileCv(),512,512,2.0,gl.REPEAT,G.frl);G.hm=relief(hamCv(),512,512,3.2,gl.REPEAT,G.frl);G.zi=relief(wallCv(),512,800,1.6,gl.CLAMP_TO_EDGE,G.frl);G.pf=relief(plateCv(),1024,860,1.6,gl.CLAMP_TO_EDGE,G.frl);PLT=null;plateText('');
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 // 油灯、火苗：一份模型，很多盏
 G.lb=buf(LMA.byteLength,gl.DYNAMIC_DRAW);const ins=()=>{gl.bindBuffer(gl.ARRAY_BUFFER,G.lb);for(const[l,o]of[[3,0],[4,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)};
 {const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,lm.b);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,lm.e);ins();G.lmv={v,n:lm.n}}
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1]));{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);ins();G.flv=v}
 {const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pv=v;G.pvb=buf(PA.byteLength,gl.DYNAMIC_DRAW);for(const[l,o]of[[3,0],[4,16],[5,32],[6,48]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,64,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)}
 const M1=await d1,M2=await d2,KF=['full','pieces'],KL=['lite','lpieces'];G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);G.mm=[];for(let c=0;c<4;c++)runZ(upMask(M1,[KL],c));runZ(upFace(M2));noMap(pnm,pnf,pnj);for(const o of[fn,fev])gl.deleteProgram(o.p);
 fin=laterZ([[M1],...[0,1,2,3].map(c=>()=>upMask(M1,[KF,KL],c)),()=>{gl.deleteTexture(G.nm);noMap(pnm,pnf,pnj);for(const o of[pnm,pnf,pnj])gl.deleteProgram(o.p)}],[[M2],()=>upFace(M2,1)]);
 pg[0]=pg[1]=pg[2]=1;await fin();on&&on(1);G.wm=0;G.ok=true;return true}
// 后面那一群的小画布：一半大，拍完糊到四分之一
function soft(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.wb&&G.wb.w===w&&G.wb.h===h)return;if(G.wb){gl.deleteTexture(G.wb.t);gl.deleteFramebuffer(G.wb.f);gl.deleteRenderbuffer(G.wb.d);gl.deleteTexture(G.wc.t);gl.deleteFramebuffer(G.wc.f)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:gl.LINEAR_MIPMAP_LINEAR}),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);G.wb={w,h,t,f,d};const a=Math.max(2,w>>1),b=Math.max(2,h>>1),c=tex2(a,b,F,gl.RGBA,T);G.wc={w:a,h:b,t:c,f:fboT(c)}}
// —— 把这一格要画的东西排好 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定
let LQ=0,lastT=0,DF=0,skT=0,LMN=0;const LQMIN=.65,SK=[0,0],WD=[],FR=[],LMU=new Float32Array(48),GWU=[0,0,0,0],ST={dc:0,tri:0},LAY=.745;
// 出局的：裂成两半，各自歪歪地挂在自己那根钉子上
const DEAD=[[-.20,.56,-.085,-.035,.10],[.20,.56,.150,-.105,-.14]].map(([x,y,a,d,t])=>M4.chain(M4.T(x*.94,y+d,0),M4.Z(a),M4.Y(t),M4.S(.94,.94,.94),M4.T(-x,-y,0)));
const FRONT=1.6;                                                // 比这个更前面的，算「眼前那一群」
function fill(){const dt=clamp(V.t-lastT,0,.1);lastT=V.t;const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);IC.fill(0);WD.length=FR.length=0;let zf=GH.on||BB.on||PL.on||SPC.some(s=>s.p[2]>2)?1:0;
 for(const m of MK){if(!m.on)continue;const M=maskM(m);if(m.p[2]>FRONT){FR.push([m,M]);zf=Math.max(zf,ss(.22,.80,m.p[2]/4.2));continue}zf=Math.max(zf,ss(.22,.80,m.p[2]/4.2));if(m.dead){WD.push([m,M]);continue}const c=m.k%4;if(IC[c]>=MI)continue;const o=(c*MI+IC[c]++)*16;for(let r=0;r<3;r++)for(let j=0;j<4;j++)IA[o+r*4+j]=M[j*4+r];IA[o+12]=m.k;IA[o+13]=m.lit;IA[o+14]=m.cr;IA[o+15]=m.hot}
 DF=dt<=0||dt>.09||V.fade<.03?zf:DF+(zf-DF)*(1-Math.exp(-dt*9));if(Math.abs(DF-zf)<.004)DF=zf;
 gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA);
 // 每一格上面一盏灯；面具拿走了，灯还在，暗一点
 LMU.fill(0);LMN=0;const n=S.g?S.g.n:S.n,c=GR.c,r=GR.r;for(let i=0;i<Math.min(n,MI);i++){const m=MK[i],s=slotP(i,n),aw=m.on?clamp(m.p[2]/1.6):1,l=m.on?(m.dead?.07:mix(m.lit,Math.min(m.lit,.24),aw)):.05,fl=m.dead?0:ss(.045,.40,l)*(.55+.45*l),fk=1+.10*Math.sin(V.t*7.3+i*2.1)*Math.sin(V.t*3.1+i),o=LMN*8,y=s[1]+LAY;LMA.set([s[0],y,-.015,.82,fl*fk,i*1.37,V.amb,0],o);LMU.set([s[0],y,l*fk,1+(m.on?1-aw:0)],LMN*4);LMN++}
 {const m=n-c*(r-1);GWU[0]=(((r-1)/2)%1)*1.92+0;GWU[1]=c%2?0:.5;GWU[2]=m%2?0:.5;GWU[3]=Math.round((-(r-1)/2*1.92-GWU[0])/1.92)}
 gl.bindBuffer(gl.ARRAY_BUFFER,G.lb);gl.bufferSubData(gl.ARRAY_BUFFER,0,LMA)}
// 影子要照到多大一块：只包住有东西的地方，格子大小固定几种，边才不会抖
const KEY0=V3.nz([-.40,.74,.60]);
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,12),ct),a=[9,9],b=[-9,-9];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,20),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}
const boxP=(M,x,y,z0,z1)=>{const P=[];for(const a of[-x,x])for(const b of[-y,y])for(const c of[z0,z1])P.push(M?M4.pt(M,[a,b,c]):[a,b,c]);return P};
// —— 画一格 ——
function draw(){resize();{const d=clamp(V.t-skT,0,.1),e=d>0?1-Math.exp(-d*34):0;skT=V.t;for(const i of[0,1])SK[i]+=(V.sh[i]*1.35-SK[i])*e}const W=cv.width,Hh=cv.height;fill();const tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.90*ky,2.42*ky,1.80*ky],pr=M4.persp(V.fov,W/Hh,.3,60);
 pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;const li=LQ>.5,X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 // 两张影子：墙上的、眼前的
 const pw=[];for(const m of MK)if(m.on&&m.p[2]<=FRONT)for(const q of boxP(null,.58,.80,-.12,.30))pw.push([q[0]+m.p[0],q[1]+m.p[1],q[2]+m.p[2]]);if(!pw.length)pw.push([-.5,-.5,0],[.5,.5,0]);
 const pf=[];for(const[m,M]of FR)pf.push(...boxP(M,.56,.74,-.14,.26));if(PL.on)pf.push(...boxP(M4.T(...PL.p),.52,.44,-.04,.04));if(GH.on)pf.push(...boxP(M4.T(...GH.p),.8*GH.s,1.2*GH.s,-.8,.65));if(BB.on)pf.push(...boxP(M4.T(...BB.p),.64*BB.s,.72*BB.s,-.6,.55));if(SPC.length)pf.push(...boxP(M4.T(0,0,4.2),1.6,1.5,-1,1.6));if(!pf.length)pf.push([-.5,-.5,4],[.5,.5,4.4]);
 const SMS=[fitSM(pw,[0,0,0],.5),fitSM(pf,[0,0,4.2],.25)];
 // 会照人的光：4-game 给的那几颗，再加鬼脸嘴里的火
 if(GH.on)lamp(1,[GH.p[0],GH.p[1]-.42*GH.s,GH.p[2]+.75*GH.s],[1,.30,.06],(.25+.9*GH.jaw)*GH.k,.16);else LA[1].i=0;{const m=FR.length&&PL.on?FR[0][0]:null,l=m?ss(.12,.75,m.lift):0;if(l>0)lamp(2,[PL.p[0]-.30,PL.p[1]+.10,PL.p[2]+.95],[1,.72,.40],.95*l*PL.k,.05);else LA[2].i=0}
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{LP.set([l.p[0],l.p[1],l.p[2],l.i>.005?l.r:0],j*4);const k=(l.i>2?2+(l.i-2)*.30:l.i)*.46;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});const bk=clamp(V.bk,0,2.2);ST.dc=ST.tri=0;
 // g 0 墙上那一群 1 眼前那一群
 const com=(p,v,g=1)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SMS[g]);u.uSx&&gl.uniform1f(u.uSx,g);u.uCam&&gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uRg&&gl.uniform2f(u.uRg,1,0);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uK&&gl.uniform1f(u.uK,bk);u.uHi&&gl.uniform1f(u.uHi,li?0:1);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTl&&bindT(p,'uTl',3,G.tl);u.uHm&&bindT(p,'uHm',7,G.hm);u.uNm&&bindT(p,'uNm',8,G.nm);u.uPf&&bindT(p,'uPf',5,G.pf);u.uPl&&bindT(p,'uPl',6,G.pl);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);return u};
 const el=(v,n,i,t=gl.UNSIGNED_INT)=>{gl.bindVertexArray(v);if(i)gl.drawElementsInstanced(gl.TRIANGLES,n,t,0,i);else gl.drawElements(gl.TRIANGLES,n,t,0);ST.dc++;ST.tri+=n/3*(i||1)};
 const bx=(u,q)=>{gl.uniform3fv(u.uBmin,q.lo);gl.uniform3fv(u.uBsz,q.sz)},rowA=(M,a,b,c,d)=>{for(let r=0;r<3;r++)gl.vertexAttrib4f(3+r,M[r],M[4+r],M[8+r],M[12+r]);gl.vertexAttrib4f(6,a,b,c,d)},rg=(a,n)=>{if(n){gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,a);ST.dc++;ST.tri+=n/3}};
 // 墙上的面具（挂着的、出局的）
 const lt=(u,q)=>u.uLt&&gl.uniform1f(u.uLt,q==='lite'?1:0),wallM=(u,q)=>{lt(u,q);for(let c=0;c<4;c++)if(IC[c]){const m=G.mm[c][q];bx(u,m);el(m.vi,m.n,IC[c],gl.UNSIGNED_SHORT)}if(WD.length)lt(u,'lite');for(const[m,M]of WD){const g=G.mm[m.k%4].lite;bx(u,g);gl.bindVertexArray(g.v1);for(const j of[0,1]){const p=g.pc[j];rowA(M4.mul(M,DEAD[j]),m.k,m.lit,1,0);rg(p.a,p.n);rg(p.wa,p.wn)}}};
 // 眼前的面具、碎块
 const frontM=(u,q)=>{lt(u,q);for(const[m,M]of FR){const g=G.mm[m.k%4][q];bx(u,g);gl.bindVertexArray(g.v1);rowA(M,m.k,m.lit,m.cr,m.hot);rg(0,g.n)}for(const s of SPC){const b=s.j<2,g=G.mm[s.c][b?q:'full'],p=g.pc[s.j];lt(u,b?q:'full');const[x,y,z,w]=s.q,k=s.s,M=new Float32Array(16);M[0]=(1-2*(y*y+z*z))*k;M[1]=2*(x*y+z*w)*k;M[2]=2*(x*z-y*w)*k;M[4]=2*(x*y-z*w)*k;M[5]=(1-2*(x*x+z*z))*k;M[6]=2*(y*z+x*w)*k;M[8]=2*(x*z+y*w)*k;M[9]=2*(y*z-x*w)*k;M[10]=(1-2*(x*x+y*y))*k;for(let i=0;i<3;i++)M[12+i]=s.p[i]-M[i]*p.c[0]-M[4+i]*p.c[1]-M[8+i]*p.c[2];M[15]=1;bx(u,g);gl.bindVertexArray(g.v1);rowA(M,s.k,1,1,1.25*Math.exp(-s.t*(b?.85:1.5)));rg(p.a,p.n);rg(p.wa,p.wn)}};
 const faceM=(F,x=0)=>M4.chain(M4.T(...F.p),M4.Y(F.yaw),M4.X(F.pit),M4.Z(x),M4.S(F.s,F.s,F.s));
 const faces=(u,q,full)=>{if(GH.on){const g=G.gh,m=g[q],s=Math.min(1,Math.max(0,GH.t-1.1)*1.6),M=faceM(GH,s*(.055+.035*Math.sin(GH.t*1.7)));bx(u,m);gl.uniformMatrix4fv(u.uMw,false,M);gl.uniformMatrix4fv(u.uJw,false,M4.chain(M4.T(...g.pv),M4.Z(-.05*s),M4.X(clamp(GH.jaw,0,1.1)*g.mx),M4.T(-g.pv[0],-g.pv[1],-g.pv[2])));if(full){gl.uniform1f(u.uKd,1);gl.uniform3fv(u.uEy,g.ey);gl.uniform3fv(u.uTh,g.th);gl.uniform4f(u.uGx,GH.eye,GH.jaw,GH.k,ss(.75,1.5,GH.t));gl.uniform4f(u.uGl,GH.p[0],GH.p[1]-1.0*GH.s,GH.p[2]+.95*GH.s,(.30+.75*GH.jaw)*GH.k)}el(m.v,m.n)}
  if(BB.on){const m=G.bb[q],M=faceM(BB,.05*Math.sin(BB.t*2.2+1));bx(u,m);gl.uniformMatrix4fv(u.uMw,false,M);gl.uniformMatrix4fv(u.uJw,false,M4.I());if(full){gl.uniform1f(u.uKd,2);gl.uniform3fv(u.uEy,G.gh.ey);gl.uniform4f(u.uGx,0,0,clamp(BB.k),mix(.06,-.56,clamp(BB.cry)));gl.uniform4f(u.uGl,0,0,0,0)}el(m.v,m.n)}};
 // 金牌：盖着的时候缩小一点、藏在面具后面，字也没有
 let pl=0;if(PL.on)for(const[m]of FR)if(Math.abs(m.p[0]-PL.p[0])<.5&&Math.abs(m.p[1]-PL.p[1])<.5)pl=Math.max(pl,clamp(m.lift));const plate=(u,full)=>{if(!PL.on)return;const s=PL.s*mix(.70,1,ss(0,.35,pl));gl.uniform1f(u.uKd,0);gl.uniformMatrix4fv(u.uMw,false,M4.mul(M4.T(PL.p[0],PL.p[1]+.05*(1-ss(0,.35,pl)),PL.p[2]),M4.S(s,s,s)));if(full)gl.uniform4f(u.uPk,pl,mix(-.60,.62,ss(.03,.80,pl)),1.15*PL.k,0);el(G.plv.v,G.plv.n)};
 const lamps=u=>{if(!LMN)return;gl.uniform1f(u.uKd,1);gl.uniformMatrix4fv(u.uMw,false,M4.I());el(G.lmv.v,G.lmv.n,LMN)};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);const h=SHW>>1;gl.viewport(0,0,h,SHH);{let u=com(G.sm,SMS[0],0);wallM(u,'lite');u=com(G.spr,SMS[0],0);lamps(u)}
  if(FR.length||SPC.length||GH.on||BB.on||PL.on){gl.viewport(h,0,h,SHH);let u=com(G.sm,SMS[1]);frontM(u,'lite');if(GH.on||BB.on){u=com(G.sg,SMS[1]);faces(u,'lite',0)}if(PL.on){u=com(G.spr,SMS[1]);plate(u,0)}}gl.disable(gl.POLYGON_OFFSET_FILL)}
 // 墙上那一群：墙、面具、灯、幕布、火苗
 const wall=bo=>{let u=com(G.pw,vp,0);gl.uniform4fv(u.uLm,LMU);gl.uniform4fv(u.uGw,GWU);gl.bindVertexArray(G.q);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);ST.dc++;ST.tri+=2;u=com(G.pm,vp,0);wallM(u,li||DF>.12||MK.reduce((a,m)=>a+(m.on?1:0),0)>6?'lite':'full');u=com(G.ppr,vp,0);lamps(u);
  // 幕布：跟着画面的宽窄放，不挡面具；拿到眼前看的时候往中间收一点
  {const zc=.62,D0=V.eye[2],D=D0-zc,at=(a,b)=>{const p=(a-V.sx)*tf*W/Hh,q=(b-V.sy)*tf,d=[0,1,2].map(i=>-vm[i*4+2]+X[i]*p+Y[i]*q),t=(zc-D0)/d[2];return[V.eye[0]+d[0]*t,V.eye[1]+d[1]*t]},c4=[at(-1,1),at(1,1),at(-1,-1),at(1,-1)],gx=(GR.c*1.24/2-.12)*(D/D0)+.02,yT=Math.max(c4[0][1],c4[1][1])+.25,yB=Math.min(c4[2][1],c4[3][1])-.35,y0=((GR.r-1)/2*1.92+.20+1.0)*(D/D0);u=com(G.pcu,vp,0);const rm=clamp((yT-y0)/1.3);
   for(const s of[-1,1]){const ed=Math.max(.3,Math.max(s*c4[s<0?0:1][0],s*c4[s<0?2:3][0])),fr=ed-gx,x0=mix(gx+(fr>.35?clamp(fr*.42,0,2.4):0),ed*.80,DF);gl.uniform4f(u.uCx,x0,ed+.35,yT,yB);gl.uniform4f(u.uCy,Math.min(1.0,x0*.50)*rm,mix(y0,V.eye[1],DF),s,zc);el(G.drv.v,G.drv.n)}}
  if(LMN){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);u=com(G.pfl,vp,0);gl.uniform1f(u.uBo,bo);gl.uniform3fv(u.uX,X);gl.uniform3fv(u.uY,Y);LFS();gl.bindVertexArray(G.flv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,LMN);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)}};
 const LFS=()=>{for(let i=0;i<LMN;i++)LMA[i*8+3]=.115;gl.bindBuffer(gl.ARRAY_BUFFER,G.lb);gl.bufferSubData(gl.ARRAY_BUFFER,0,LMA)};
 let pn=0;const pq=(x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl=0)=>{PA.set([x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl],pn*16);pn++};
 for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:k===3&&q.s>.015?.42:1),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;pq(q.x,q.y,q.z,k===3&&q.s>.015?q.s*.62:q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl)}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=()=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 // 有东西在眼前的时候，后面那一群先拍到小画布上、糊掉
 const far=DF>.10,wm=G.wm<2;if(far||wm){soft(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,G.wb.f);gl.viewport(0,0,G.wb.w,G.wb.h);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);wall(1+5*DF);gl.disable(gl.DEPTH_TEST);const r=DF*Hh*.0085;gl.bindTexture(gl.TEXTURE_2D,G.wb.t);gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindFramebuffer(gl.FRAMEBUFFER,G.wc.f);gl.viewport(0,0,G.wc.w,G.wc.h);gl.useProgram(G.pbl.p);bindT(G.pbl,'uS',0,G.wb.t);gl.uniform2f(G.pbl.u.uP,1/G.wb.w,1/G.wb.h);gl.uniform1f(G.pbl.u.uR,r);gl.uniform1f(G.pbl.u.uLv,clamp(Math.log2(Math.max(1,r*.42)),0,4));quad()}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(!far||wm){gl.enable(gl.DEPTH_TEST);wall(1)}if(far){gl.disable(gl.DEPTH_TEST);gl.useProgram(G.pbg.p);bindT(G.pbg,'uS',0,G.wc.t);gl.uniform2f(G.pbg.u.uP,1/G.wc.w,1/G.wc.h);gl.uniform1f(G.pbg.u.uK,mix(1,.80,DF));quad();if(wm)gl.clear(gl.DEPTH_BUFFER_BIT)}gl.enable(gl.DEPTH_TEST);
 {const q=li?'lite':'full';if(PL.on)plate(com(G.ppr,vp),1);if(FR.length||SPC.length)frontM(com(G.pm,vp),q);if(GH.on||BB.on)faces(com(G.pg,vp),'full',1)}if(G.wm<9)G.wm++;
 flat();
 resolveBloom(1.45,.88); gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP||[0,1,0]);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}gl.uniform1f(c.uDg,V.dg);quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：掀面具、盖面具、掰铜、一刀全静、炸成两半、鬼吼鬼笑、玉娃娃哭、锣鼓唢呐、戏台后面。全部当场算出来，没有录音 =====
class NSnd{
  /* 最重的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={swing:.2,lift:.004,drop:.004,pass:.24,turn:.004,pick:.004,count:.004,point:.13,grip:.008,snap:.004,close:.01,burst:.004,ghost:.02,wrong:.05,win:.56,off:.012,lose:.02,ui:.01,swish:.075};
  /* 每样东西放多大 */
  static G={amb:.032,swing:.68,lift:.62,drop:1.05,pass:.95,turn:.6,pick:1,count:[.62,.8,.98],dl:.55,point:.95,fw:.5,grip:.8,gn:1.6,sq:1.4,hb:.62,tk:.26,snap:1.5,close:.6,burst:1,db:.34,ghost:.52,hn:.46,wrong:.2,win:.95,sz:.34,lg:.45,xl:.4,cha:.3,jp:.25,off:.7,lose:.5,ui:.42,swish:.175};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={lf:[3,.66],dp:[3,.6],sw:[3,.62],ps:[2,.42],tu:[2,.8],pk:[3,.45],hb:[6,.3],tk:[8,.07],sn:[8,.46],pf:[3,.36],xl:[2,.8],zg:[4,.5],ke:[4,.14],fang:[4,.24]};
  static SR={wu:16000,dl:16000,d0:32000,d1:32000,d2:32000,gn:32000,hb:16000,bu:32000,lg:32000,fw:24000,gh:24000,hn:24000,wr:32000,wi:32000,pf:24000,cha:32000,sz:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.qs=0;this.hv=1;this.st=null;
    this.q=['ir','ke','fang','silk','lf','dp','sw','ps','tu','pk','gp','hb','tk','gn','sq','sn','cl','d0','d1','d2','dl','fw','lg','bu','db','gh','hn','wr','wu','pf','xl','zg','cha','wi','sz','jp'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||NSnd.MK[j.k](NSnd.kit(0,NSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={ke:[.03,.0006,1500,1200,2,1.6],fang:[.03,.0006,1100,950,3,1.8],silk:[.26,.08,2600,4600,.8,.9],lf:[.22,.06,2300,3400,1.2,1],dp:[.09,.0008,900,500,1.1,2.2],sw:[.26,.2,1100,1500,2,.8],ps:[.26,.22,700,1100,1.4,1.1],tu:[.12,.0006,3800,3300,2,1.1],pk:[.1,.0008,900,640,1.6,1.8],gp:[.07,.004,620,380,1.1,1.8],hb:[.12,.006,110,70,1.2,2.6],tk:[.012,.0004,3600,3000,2,1],sn:[.08,.0006,2600,1300,.8,1.8],cl:[.1,.001,3600,3300,3,.8],
    d0:[.3,.002,190,90,1.3,2.6],d1:[.3,.002,180,85,1.3,2.7],d2:[.4,.002,170,80,1.2,2.8],dl:[.3,.004,90,60,1.2,2.4],fw:[.3,.12,420,1300,.7,1.6],lg:[1.2,.004,560,430,.7,1.6],bu:[1.2,.003,620,120,.5,3],db:[.6,.2,3200,2200,1,.6],gh:[.95,.12,230,150,.8,2.6],hn:[.8,.05,300,240,1.4,1.4],wr:[.8,.06,620,330,6,1.6],pf:[.12,.012,420,240,.8,2],xl:[.25,.001,1500,1700,2,1.1],zg:[.12,.001,420,300,1.6,1.8],cha:[.3,.002,5200,4200,.6,.8],wi:[1.2,.56,240,110,.7,2.4],sz:[1,.05,1500,1700,1.2,1.1]};
  _fb(k,o){const p=NSnd.FB[k];if(!p)return NSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:NSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||NSnd.MK[k](NSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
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
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 鼓、锣、炸开、鬼吼走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of NSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...NSnd.BK].map(k=>b[k]);return this.b=b}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(w){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<(w?1700:700)))}
  /* 能不能出声。静了 1.2 秒，自己醒 */
  _ok(){this._ck();if(this.qt&&this.c&&this.c.currentTime-this.qs>1.2)this.wake();return !this.qt&&this.live()}
  /* 打开总闸。回音隔 w 秒才开，等静之前的尾巴散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  /* 隔不到 d 秒又叫：不理 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  _no(k,d){return !this._ok()||this._gap(k,d)}
  /* 喇叭还要慢多少秒（蓝牙会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;this._ck();if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running'){c.resume().catch(()=>{});if(!this.tk)this.tk=setTimeout(()=>{this.tk=0;if(this.c===c&&c.state!=='running')this.wake(500)},700)}  // 碰了还叫不醒，就在这一碰里面另外开一个（iPhone 要有人碰屏幕才准响，一秒内都算），两个一起等，谁先醒用谁
   
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this.amb(true)}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.ra=this.as=null;this.gp={};this.cl=this.still=false;this.nb=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);this.wake()}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、hs 几赫兹以上可以另外调（V.hs）、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=NSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}let hs;if(o.hs){hs=this._bq('highshelf',.7,o.hs);x.connect(hs);x=hs;ns.push(hs)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;V.hs=hs;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 戏台后面：很远的锣鼓点、油灯噼啪 ---------- */
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._has('wu')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},150);return}if(!this.as)this.as=[[1,1]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('wu');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(NSnd.G.amb*this.hv,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?NSnd.G.amb*this.hv:0,t+w,d)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 大事要来：正在静也放行；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);this._wake(1);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 戏台后面剩几成：发词的时候轻一点，掰面具的时候几乎没有 */
  _hu(v,d,w=0,k=0){this.hv=v;if(!this.c||!this.as||this.still)return;const t=this.t,g=this.ag.gain;if(!k)g.cancelScheduledValues(t);g.setTargetAtTime(NSnd.G.amb*v,t+w,d)}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  /* ---------- 发词：面具荡过来、掀开、盖回去、传给下一个 ---------- */
  swing(){if(!this._big()||this._gap('sw',.1))return;this._hu(.5,.5);this.play('sw',{g:NSnd.G.swing,r:this._r(.97,1.04),p:-.12,to:this.b.h,w:.12}).S='f'}
  /* 掀：手一按就要有声音；放手盖回去，还在滑的那一声马上收掉 */
  lift(){if(!this._ok())return;this._off('f',.03);const v=this.play('lf',{g:NSnd.G.lift,r:this._r(.97,1.05),to:this.b.h,w:.05});v.S='f'}
  drop(){if(this._no('dp',.05))return;this._off('f',.02);this.play('dp',{g:NSnd.G.drop*this._r(.95,1.04),r:this._r(.97,1.03),to:this.b.e,w:.05}).S='c'}
  pass(){if(this._no('ps',.1))return;this.play('ps',{g:NSnd.G.pass,r:this._r(.99,1.02),p:.1,to:this.b.h,w:.12}).S='c'}
  /* ---------- 轮到下一个人：小锣边轻轻一点，越后面高一点点 ---------- */
  turn(i=0){if(this._no('tu',.05))return;this._hu(1,.6);i=this._i(i,0,14);this._off('t',.12);this.play('tu',{g:NSnd.G.turn,r:Math.pow(1.022,i),p:this._r(-.12,.12),to:this.b.h,w:.1}).S='t'}
  pick(){if(this._no('pk',.05))return;this.play('pk',{g:NSnd.G.pick,r:this._r(.97,1.04),to:this.b.h,w:.1}).S='c'}
  /* ---------- 数三下：大鼓，一下比一下重；「指！」大锣加大鼓，一阵风 ---------- */
  count(i=0){if(!this._big()||this._gap('co',.12))return;i=this._i(i,0,2);const G=NSnd.G,e=this.b.e;this._hu([.5,.25,.08][i],.2);this.play('d'+i,{g:G.count[i],r:[.92,.88,.84][i],to:e}).S='u';if(i)this.play('dl',{g:G.dl*[0,.6,1][i],r:[1,.98,.9][i],to:e}).S='u'}
  point(){if(!this._big()||this._gap('po',.3))return;const G=NSnd.G,b=this.b,t=this.t,T=t+NSnd.HIT.point;this._hu(1,.8,.8);this.play('fw',{t,g:G.fw,to:b.h,w:.08}).S='u';this.play('d2',{t:T,g:G.point,r:.8,to:b.e}).S='u';this.play('dl',{t:T,g:G.dl,r:.85,to:b.e}).S='u';this.play('lg',{t:T,g:G.point*.62,D:[.9,.35],to:b.e}).S='u'}
  /* ---------- 掰开面具 ---------- */
  grip(){if(!this._ok())return;this._hu(.1,.2);this.play('gp',{g:NSnd.G.grip,r:this._r(.96,1.04),to:this.b.h,w:.06}).S='c'}
  /* 一直转的一段，大小从零开始 */
  _lp(k,r,to,p=0){const c=this.c,t=this.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f];s.buffer=this.buf(k);s.loop=true;s.playbackRate.value=r;v.gain.value=0;s.connect(v);v.connect(f);let x=f;if(p&&c.createStereoPanner){const q=c.createStereoPanner();q.pan.value=p;f.connect(q);x=q;ns.push(q)}x.connect(to);s.start(t,Math.random()*s.buffer.duration*.6);const V=this._go([s],ns,1e9,k);V.f=f;V.v=v;V.s=s;V.S='s';return V}
  /* 每一格都叫，x 从 0 到 1，0 就停。铜越绷越紧：嘎的一声声连成吱，越来越高；底下心跳越来越快。声音跟着 x 走，放手就松掉 */
  strain(x=0){x=this._k(x);if(x<=0)return this._sr();if(!this._ok())return;const G=NSnd.G,b=this.b,t=this.t;let S=this.st;
    if(!S||S.b!==b){if(S)this._sz();if(!this._rd('gn','sq','hb','tk'))return void(this._gap('fs',.12)||this._fb('tk',{g:.2+.3*x,to:b.h}));this._hu(.06,.15);S=this.st={b,n:this._lp('gn',.8,b.h,-.08),s:this._lp('sq',.8,b.h,.1),h:t+.02,u:-1,d:0,e:t+.1,x}}
    S.x=x;clearTimeout(this.sw);if(!this.o.ctx)this.sw=setTimeout(()=>this._sr(),900);  // 忘了叫停（切走、中断）也不会一直响
    if(t-S.u>.028){S.u=t;const k=1+Math.max(0,x-.82)*1.6,y=Math.max(0,(x-.18)/.82),P=(p,v,q)=>p.setTargetAtTime(v,t,q);P(S.n.v.gain,G.gn*(.2+.8*Math.pow(x,1.25))*k,.035);P(S.s.v.gain,G.sq*Math.pow(y,1.5)*k,.035);P(S.n.s.playbackRate,.78+.8*x+.3*x*x*x*x,.03);P(S.s.s.playbackRate,.74+.72*x+.2*x*x*x*x,.03)}
    /* 心跳：扑通、扑通，一下比一下快 */
    if(S.h<t-.4)S.h=t;while(S.h<t+.05){const d=.46-.25*x,g=G.hb*(.6+.4*x),r=1+.22*x,j=2*((S.c=(S.c|0)+1)%3);for(const[u,i,a]of[[0,0,1],[Math.min(.15,d*.36),1,.72]])this.play('hb',{t:S.h+u,i:i+j,g:g*a,r,to:b.h}).S='s';S.h+=d}
    /* 铜里面细细的崩裂声，越来越密 */
    while(S.e<t+.03){this.play('tk',{t:Math.max(t,S.e),g:G.tk*(.3+.7*x)*this._r(.25,1),r:this._r(.8,1.15)*(1+.25*x),p:this._r(-.5,.5),to:b.h}).S='s';S.e=Math.max(S.e,t-.02)+(-Math.log(1-Math.random()*.98))/(4+38*x*x)}}
  /* 松手：铜「呜」一下弹回去，心跳停 */
  _sr(){const S=this.st;if(!S)return;this._sz();const t=this.t;for(const v of[S.n,S.s]){if(v.x)continue;v.s.playbackRate.cancelScheduledValues(t);v.s.playbackRate.setTargetAtTime(.45,t,.07);v.stop(.22)}this._hu(.5,.5,.3)}
  _sz(){clearTimeout(this.sw);this.st=null}
  /* 裂缝往下爬一段：一次比一次大。裂了一下，铜松一点点再绷紧。最后一下（x=1）就是全静的那一刀，不出声 */
  snap(x=.5){x=this._k(x);if(x>=.995||!this._ok()||this._gap('sn',.05))return;const i=Math.min(7,Math.max(0,Math.round(x*9)-1)),S=this.st,b=this.b,t=this.t;this.play('sn',{i,g:NSnd.G.snap*(.42+.58*x),r:this._r(.97,1.03),p:this._r(-.25,.25),to:b.e,w:.1}).S='n';if(S&&S.b===b)for(const v of[S.n,S.s]){v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(.3,t,.005);v.f.gain.setTargetAtTime(1,t+.07,.045)}}
  close(){if(this._no('cl',.1))return;this.play('cl',{g:NSnd.G.close,r:this._r(.98,1.03),to:this.b.h,w:.12}).S='c'}
  /* ---------- 炸成两半。是鬼：尾巴收短，让鬼吼出来；是好人：更快收干净，留给二胡 ---------- */
  burst(spy=false){if(!this._big()||this._gap('bu',.4))return;this._sz();this.wn++;const G=NSnd.G,b=this.b,t=this.t;this.play('bu',{g:G.burst,D:spy?[.34,.2]:[.3,.14],to:b.e}).S='b';this.play('db',{t,g:G.db*(spy?.8:.6),to:b.h}).S='b';this._hu(0,.05)}
  /* 鬼脸冲出来：吼 .95 秒，咧嘴笑的时候「哼、哼、哼」 */
  ghost(){if(!this._big()||this._gap('gh',.5))return;const G=NSnd.G,b=this.b,t=this.t;this.play('gh',{g:G.ghost,to:b.e}).S='g';this.play('hn',{t:t+1.08,g:G.hn,to:b.h,w:.12}).S='g';this._hu(1,1,2.4,1)}
  /* 指错了：二胡往下滑一声，抽抽搭搭 */
  wrong(){if(!this._big()||this._gap('wr',.5))return;this.play('wr',{g:NSnd.G.wrong,to:this.b.h,w:.12}).S='r';this._hu(1,1,2,1)}
  /* ---------- 大家赢：小鼓滚起来，.56 秒盖章，大锣一声，唢呐吹、锣鼓跟着打，金片落下来 ---------- */
  win(){if(!this._big()||this._gap('wi',1.5))return;const id=++this.wn;for(const s of'bgrlu')this._off(s,.3);const G=NSnd.G,b=this.b,t=this.t,T=NSnd.HIT.win,L=[],s=(d,k,g,o)=>L.push([d,()=>{const v=this.play(k,Object.assign({t:t+d,g,to:b.h,w:.12},o));v.S='w'}]);
    s(0,'wi',G.win,{to:b.e,w:0});s(T,'lg',G.lg*1.2,{D:[.5,.25],to:b.e,w:0});s(T+.12,'sz',G.sz,{p:.12});s(T+.35,'jp',G.jp,{w:.1});
    [.36,.72,1.08,1.44,1.8].forEach((d,j)=>{s(T+d,'lg',G.lg*.62,{D:[.12,.05],r:1});s(T+d,'zg',.42,{r:.8});if(j<4){s(T+d+.18,j&1?'xl':'cha',j&1?G.xl:G.cha,j&1?{p:-.25,D:[.12,.08]}:{D:[.06,.05],p:.25})}});
    s(T+2.0,'lg',G.lg*1.1,{D:[1,.4]});s(T+2.0,'d0',.7,{to:b.e});s(T+2.0,'cha',G.cha*1.2,{D:[.4,.3]});this._song(L,t,()=>this.wn===id)}
  /* ---------- 内鬼赢：灯一盏一盏灭，「噗」一声，鼓一次比一次闷 ---------- */
  off(k=0,n=1){if(!this._big()||this._gap('of',.08))return;k=this._i(k,0,12);n=this._i(n,1,12);const G=NSnd.G,x=n>1?k/(n-1):1,b=this.b;this._hu(1-.9*x,.3);this.play('pf',{g:G.off,r:1-.12*x,f:4200-2600*x,p:this._r(-.4,.4),to:b.h,w:.12}).S='l';this.play('d0',{g:G.count[0]*(.8+.25*x),r:.86-.16*x,f:1000*Math.pow(.46,x),to:b.e}).S='l'}
  /* 盖「内鬼赢了」：很低的锣；鬼一边笑一边走远 */
  lose(){if(!this._big()||this._gap('lo',1))return;const id=++this.wn,G=NSnd.G,b=this.b,t=this.t,L=[];this._hu(0,.3);this.play('lg',{g:G.lose,r:.46,D:[1.2,.6],to:b.e}).S='l';this.play('dl',{g:G.dl*.9,r:.8,to:b.e}).S='l';for(const[d,g,r,f,w]of[[1.8,.8,.95,2800,.25],[2.95,.42,.92,1500,.4],[3.95,.2,.89,850,.5]])L.push([d,()=>{this.play('hn',{t:t+d,g:G.hn*g,r,f,w,to:b.h,p:.1+.12*d}).S='l'}]);this._song(L,t,()=>this.wn===id);this._hu(1,1.2,4.4,1)}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=NSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  /* 换画面：上一个画面还在响的慢慢收掉 */
  swish(){if(this._no('si',.05))return;this.wn++;this._sr();for(const s of'bgrwlutn')this._off(s,.35);this.play('silk',{g:NSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 停：五十毫秒内连底下的环境声、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） ---------- */
  stop(){this._sz();this.wn++;this.want=false;clearTimeout(this.tw);const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of NSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.cl=true;this.still=false;this.hv=1;b.X=1;for(const v of[...this.V])v.stop(.03);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* ---------- 一刀切断：掰的声音、心跳、回音、戏台后面，四十毫秒内全部到零。小声的要等 wake() 或 1.2 秒后才准出声；炸开、鬼、唢呐照样放行 ---------- */
  hush(){this._sz();this.wn++;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of NSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.5);this._wake(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
    const f=()=>{if(this.wk!==id||!this.on||this.hid)return bye();let c=this.c;const p=performance.now(),mv=c.currentTime!==T,run=c.state==='running';if(run&&mv){z=0;bye();if(this.want&&!this.as&&!this.qt)this.amb(true)}
      else if(!run){z=0;if(c.state!=='closed')up(c)}else if(p-P>40&&++z>2){z=0;sk++;c.suspend().then(()=>up(c)).catch(()=>{})}
      if(!(run&&mv)&&(c.state==='closed'||p-t0>480&&(!run||sk))){if(!c1){c1=this._ctx();if(c1)up(c1)}else if(c1.state==='running'&&c1.currentTime>0){this._new(c1);c1=null;c=this.c;if(this.want)this.amb(true)}else up(c1)}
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
    ev=function*(K,ch,fd,q,f){const[N,L]=NSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){yield*f(d,s*L+.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 把算好的一小段 s（m0 开始，长 m）贴进去：r 快慢 */
    mix=(d,t,s,m0,m,r,g,p=0)=>{const i0=t*SR|0,n=min(d[0].length-i0,(m-2)/r|0),A=d[0],B=d[1],gl=g*min(1,1-p),gr=g*min(1,1+p);for(let i=0;i<n;i++){const x=i*r,j=x|0,f=x-j,y=s[m0+j]*(1-f)+s[m0+j+1]*f;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
    /* 一个人的嗓子：气把两片声带吹开又吸回来（每片上下两块肉），再经过喉咙到嘴，一节一节的共振。T 几秒；f 音高 [[第几秒, 几赫]…]，v 嘴巴 [[第几秒, 第一个共振, 第二个共振]…]，a 大小；m 喉咙多短，Q 两片差多少（越小越粗），ps 多用力，a0 漏多少气，nz 气声，tl 高音从几赫开始少，hi 多亮 */
    man=function*(T,c){const n=T*SR|0,H=SR/1000|0,y=new Float32Array(n),w1=roam(7),w2=roam(24),w3=roam(2),w4=roam(11),F=seg(c.f),V1=seg(c.v),V2=seg(c.v.map(q=>[q[0],q[2]])),A=seg(c.a),m=c.m,ps=c.ps,Q=c.Q,m1=.125,m2=.025,l=1.4,Q1=Q/m1,Q2=Q/m2,P=.008*ps,s=sqrt(ps);let x1=.01,x2=0,x3=0,x4=0,v1=0,v2=0,v3=0,v4=0,fm=1e-9;
      for(let b=0;b<n;b+=H){const t=b/SR,f=F(t)*(1+.02*w1()+.012*w2()+.006*sin(33*t+m*9)),a0=c.a0+(A(t)<.3?.05:0),d0=8*f/SR,st=max(2,Math.ceil(d0/.024)),h=d0/st*.88;
        for(let i=b,e=min(n,b+H);i<e;i++){let w=0;for(let o=0;o<st;o++){const a1=a0+l*(x1+x3),a2=a0+l*(x2+x4),z=a0/2,am=max(0,min(z+l*x1,z+l*x2)+min(z+l*x3,z+l*x4)),r=am/a1,q=a1>0?.35*P*(1-r*r):0,d=.025*(x1-x2),g=.025*(x3-x4);
            v1+=(q-.02*v1-.08*x1-(a1<0?.0857*a1:0)-d)/m1*h;v2+=(-.02*v2-.008*x2-(a2<0?.00857*a2:0)+d)/m2*h;v3+=(q-.02*v3-Q*(.08*x3+(a1<0?.0857*a1:0)+g))*Q1*h;v4+=(-.02*v4-Q*(.008*x4+(a2<0?.00857*a2:0)-g))*Q2*h;x1+=v1*h;x2+=v2*h;x3+=v3*h;x4+=v4*h;w+=s*am}
          y[i]=w/=st;if(w>fm)fm=w}if(b/H%14===13)yield}
      let gm=1e-9,q=0;for(let i=0;i<n;i++){const g=abs(y[i]-q);q=y[i];if(g>gm)gm=g}yield;
      const X=[0,0,2620*m,3560*m,4550*m,5700*m].filter(f=>f<SR*.44),N=X.length,R=X.map(()=>[0,0,0,0,0]),W=[95,130,200,290,400,580],tl=1-exp(-6.28318*c.tl/SR),hp=1-exp(-6.28318*110/SR),bq=1-exp(-6.28318*1100*m/SR);let n1=0,am=0,z=0,lo=0,bl=0;q=0;
      for(let b=0;b<n;b+=H){const t=b/SR,da=(A(t)*(1+.1*w4())-am)/H;X[0]=V1(t)*m*(1+.04*w3());X[1]=V2(t)*m;for(let j=0;j<N;j++){const k=R[j],r=exp(-3.14159*W[j]*1.2/SR);k[2]=-r*r;k[1]=2*r*cos(6.28318*X[j]/SR);k[0]=1-k[1]-k[2]}
        for(let i=b,e=min(n,b+H);i<e;i++){const u=y[i];n1+=(rn()-n1)*.62;am+=da;let v=((u-q)/gm+c.nz*n1*(.1+pow(u/fm,1.2))*.55)*am;q=u;for(let j=0;j<N;j++){const k=R[j],o=k[0]*v+k[1]*k[3]+k[2]*k[4];k[4]=k[3];k[3]=o;v=o}bl+=(v-bl)*bq;v+=c.hi*(v-bl);z+=(v-z)*tl;lo+=(z-lo)*hp;y[i]=z-lo}if(b/H%30===29)yield}
      let M=1e-9;for(let i=0;i<n;i++)M=max(M,abs(y[i]));for(let i=0;i<n;i++)y[i]*=min(1,(n-i)/(.02*SR))/M;return y},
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
    const wrap=(d,D)=>{const m=D*SR|0;return d.map(c=>{for(let i=m;i<c.length;i++)c[i-m]+=c[i];return c.slice(0,m)})};
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,lim,end,cut,ev,thud,mix,seg,man,fold,put,roam,hall,add,wrap}}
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
    const m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,sec,.75,.5),0,wet);return yield*NSnd.fin(k,d,.3,q,.55)}
  /* 一股风：B=[从几赫, 到几赫, 多窄, 多大]，越来越近，第 h 秒碰到就断；fl 抖多少（布、手掌）；cu 断得多快；左右两边不一样才宽 */
  static*feng(k,d,h,pw,B,fl=0,t0=0,cu=18){const SR=k.SR,n=h*SR|0,i0=t0*SR|0,w=k.wob(3,8,4);for(const[f0,f1,q,g]of B){const cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q));for(const c of d){const F=k.flt();let e=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x*x),q);e=g*cm*Math.pow(x,pw)*Math.min(1,(1-x)*cu)*(1+fl*w(x))}c[i0+i]+=F.bp(k.rn())*e}yield}}}
  /* 一片金甲：薄薄弯弯的，共振又多又密，不成倍数；碰在哪里，响的就不一样。f 最低那个音，T 几秒散完，h 多硬 */
  static pian(k,f,n=12){const U=k.U,Y=k.SR*.43;return Array.from({length:n},(_,i)=>[f*(1+.33*(i+U(-.35,.35))),U(.5,1)/Math.pow(1+i*.5,.35)]).filter(m=>m[0]<Y)}
  static jia(k,d,t,M,g,T,p=0,h=1){if(!M.length)M=NSnd.pian(k,M);const U=k.U;k.nw(d,t,.00005/h,g*1.3,{p});k.burst(d,t,.006,U(4500,7500)*h,3200*h,.6,g*1.6,{a:.00005,p});for(const[f,a]of M)k.mode(d,t,f,g*a*U(.1,1)*.42,T*.5*Math.pow(M[0][0]/f,.45)*U(.7,1.2),{a:.0001,p,c:U(0,1)<.5})}
  /* 刀刃贴着刀刃刮过去：一路细细密密地跳（一秒一千到三千下），把两片刀都刮响。L=[[几赫, 多大, 多窄]…]，up 刮到刀尖高几成，e(x) 力气 */
  static*gua(k,d,t0,T,L,g,up,e){const SR=k.SR,n=T*SR|0,i0=t0*SR|0;for(const c of d){const F=L.map(k.flt);let z=0,q=0,am=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;L.forEach(([f,,Q],j)=>F[j].set(f*(1+(up-1)*x),Q));am=g*e(x);if((i&511)===480)yield}
      if(--z<=0){z=SR/(1100+1900*i/n)*(.35-Math.log(.5005+.4995*k.rn()));q=(.35+Math.abs(k.rn()))*(k.rn()<0?-1:1)*7}const r=k.rn()*.3+q;q*=.35;let v=0;for(let j=0;j<L.length;j++)v+=F[j].bp(r)*L[j][1];c[i0+i]+=v*am}yield}}
  /* 铁皮被捏皱：一块一块折过去，每折一下「啪」一声；少数几下很重，大多很轻。t(x) 第几秒，a(x) 多大，f(x) 那一块多高 */
  static*zhou(k,d,n,t,a,f,T,h,N=10){const U=k.U;for(let i=0;i<n;i++){const x=(i+U(0,1))/n;NSnd.jia(k,d,t(x),NSnd.pian(k,f(x)*U(.75,1.3),N),a(x)*(.12+Math.pow(U(0,1),2.4)),T*U(.6,1.4),U(-.5,.5),h);if(i%3===2)yield}}
  /* 一块碎片掉在大理石上，弹 n 下，一下比一下快、轻；每一下都是边边角角连着碰两三次，不会像铃声 */
  static*diao(k,d,t,f,g,T,p,n,dt,N=12){const U=k.U,e=d[0].length/k.SR-.05,M=NSnd.pian(k,f,N);for(let i=0;i<n&&t<e;i++){let u=t;for(let j=U(2,5)|0;j--;){NSnd.jia(k,d,u,M,g*(u===t?1:U(.25,.8)),T,p);u+=U(.003,.013)}k.burst(d,t,.014,U(900,1700),700,.8,g*.8,{a:.0003,p});t+=dt;dt*=U(.5,.72);g*=U(.42,.62);yield}}
  /* 撞下去的那一刻：几道冲击波、几十公斤的重量、最低的一层 */
  static*zhuang(k,d,t,g,r,T,lo){const U=k.U;for(const[u,w,a]of[[0,.0009,1.7],[.0013,.0004,1.3],[.0037,.0012,1.1],[.0076,.0014,.8]])k.nw(d,t+u,w,a*g,{p:U(-.15,.15)});k.thud(d,t,1.6*g,r,T);k.burst(d,t,.13,640,240,.6,1.1*g,{a:.0008});yield;if(lo)yield*k.sub(d,t,.7,40*r+6,64,.04,2,.14,.0015,lo*g)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*NSnd.fin(k,d,fd,q,th)}
  /* 鬼吼：大猫那样的两片声带，气把它撕开，一路涨到最大再掉下来。T 吼多久，tb 先咕噜多久才撕开，p 嗓子 */
  static*hou(k,sec,T,tb,p){const{min,max,exp,abs,tanh}=Math,SR=k.SR,S=k.seg,d=k.buf(sec,2),N=d[0].length,n=min(N,(T+.4)*SR|0),[L,R]=d,D=T-tb,tp=tb+p.tp,f1=p.fp*p.f1,f2=p.fp*p.f2,a=[k.roam(3),k.roam(9),k.roam(28)],op=(c,u)=>S([[0,c+(u-c)*.3],[tb,c+(u-c)*.35],[tb+.04,c+(u-c)*.8],[tp,u],[tb+.7*D,u*.95+c*.05],[T,c+(u-c)*.3],[T+.2,c]]);
    const c={f:S([[0,f1],[tb,f1*1.1],[tb+.03,f1+(p.fp-f1)*.7],[tp,p.fp],[tb+.6*D,p.fp*.94],[T,f2],[T+.3,f2*.8]]),w:()=>p.fl*(a[0]()+.7*a[1]()+.8*a[2]()),Q:S([[0,p.Q0],[tb,p.Q0],[tp,p.Qp],[T,p.Q2]]),ps:S([[0,p.p0],[tb,p.p0],[tb+.04,p.pp*.85],[tp,p.pp],[tb+.65*D,p.pp*.85],[T,1.4],[T+.2,.6]]),a0:p.a0,nz:()=>p.nz,
      a:S([[0,0],[.012,p.gr],[tb*.8,p.gr*1.4],[tb,p.gr],[tb+.015,p.te],[tp,1],[tb+.7*D,p.su],[T,.12],[T+.12,.03],[T+.2,0]]),F:[[op(300*p.m,p.F1*p.m),90*p.bw],[op(800*p.m,p.F2*p.m),130*p.bw],[2150*p.m,200*p.bw],[2950*p.m,260*p.bw],[3900*p.m,350*p.bw],[5100*p.m,500*p.bw]]};
    const y=yield*k.fold(n,c),E=c.e;let q=1e-9;for(let i=0;i<n;i++)q=max(q,abs(y[i]));q=1.5*p.dr/q;yield;{let z=0;const g=1-exp(-6.28318*p.lp/SR);for(let i=0;i<n;i++){z+=(tanh(y[i]*q)-z)*g;y[i]=z;if((i&2047)===2047)yield}}
    for(const[t,l,r]of[[0,1,1],[.0113,.22,.05],[.0171,.05,.22],[.0247,-.14,.09],[.0319,.08,-.13]]){const i0=t*SR|0,e=min(n,N-i0);for(let i=0;i<e;i++){L[i0+i]+=y[i]*l;R[i0+i]+=y[i]*r}yield}
    let ph=0,st=0,r=0,z=0;const f=S([[0,78],[tb,52],[tb+.03,82],[tp,60],[T,40]]);for(let i=0;i<n;i++){if((i&31)===0){st=f(i/SR)/SR;z+=((E[i>>5]||0)-z)*.12;r=z*p.gs;if((i&2047)===2016)yield}ph+=st;const s=tanh(Math.sin(6.28318*ph)*2.4)*r;L[i]+=s;R[i]+=s}yield;  // 胸口那一层，压厚了手机也有影子
    k.burst(d,tb,.09,2100,800,.5,p.gn,{a:.006});yield;const h=yield*k.hall(y,sec,1.3);yield*k.add(d,h,0,p.wet);return d}
  /* 二胡：真的拉一根弦。弓毛黏住弦、滑掉、又黏住；弦分两段，弓的这边和那边，波在里面来回跑；再过琴筒。f 音高、a 多用力，vb 揉弦多深 */
  static*hu(k,T,F0,A0,vb=.022){const SR=k.SR,{abs,min,max,sin,pow}=Math,N=4095,n=T*SR|0,o=new Float32Array(n),f=k.seg(F0),a=k.seg(A0),w=k.roam(9),A=new Float32Array(N+1),B=new Float32Array(N+1),Q=[[470,3,1],[900,3,1],[1500,4,.9],[2700,3.5,.7],[4200,3,.35]].map(([w,q,g])=>{const x=k.flt();x.set(w,q);return[x,g]}),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z};let p=0,lp=0,v0=0,F=392,e=0,E=0;
    for(let i=0;i<n;i++){if(i%(SR/1000|0)===0){const t=i/SR;v0+=6.28318*(5.2+.8*t)/1000;F=f(t)*(1+(.004+vb*min(1,max(0,t-.12)/.4))*sin(v0)+.004*w());E=a(t);if((i&1023)<(SR/1000|0))yield}
      e+=(E-e)*.002;const L=SR/F-2,br=-(lp=lp*.55+rd(B,p-L*.127+8192)*.43),nu=-rd(A,p-L*.873+8192),v=(.03+.2*E)*min(1,e*4)*(1+.06*k.rn())-br-nu,u=e>.004?v*min(.98,pow(abs((v+.001)*4)+.75,-4)):0;A[p]=br+u;B[p]=nu+u;p=(p+1)&N;const y=br*e;let z=y*.25;for(const[x,g]of Q)z+=x.bp(y)*g;o[i]=z}return o}
  /* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…]；q 这个人的音准，bd 滑音多慢 */
  static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[1080,2,1],[1720,3,.7],[2650,2.6,1.1],[3650,3,.8],[5600,2.2,.35]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=u<0||u>D?0:a*min(1,u/.01)*min(1,(D-u)/.025)*(1+.12*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
      e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* ---------- 掀开：卡榫「嗒」松开，薄薄的铜面具沿着铰链滑上去（越快越亮），到顶轻轻碰一下。快慢照画面那根弹簧 ---------- */
    *lf(k){const U=k.U,SR=k.SR,v=u=>max(0,exp(-9.5*u)*sin(7.73*u)/.274);return yield*k.ev('lf',1,.12,1.6,function*(d,t,s){const r=[1,1.05,.96][s],M=NSnd.pian(k,1080*r,14),A=d[0],i0=t*SR|0,n=.36*SR|0;for(const[u,g]of[[0,1],[.0024,.75],[.0069,.45]])NSnd.jia(k,d,t+u,M,g*1.1,.1);k.burst(d,t,.016,2300,1200,.6,.9,{a:.0002});k.ms(d,t,r,.02,.5,[[330,1,.045],[470,.9,.04],[655,.8,.032]],{a:.0005});yield;
      yield*NSnd.gua(k,d,t+.006,.32,[[690,.7,14],[1010,.9,18],[1390,1,20],[1865,1,24],[2440,.95,26],[3170,.8,26],[4090,.6,24],[5260,.4,22],[6700,.22,18]].map(([f,a,q])=>[f*r,a,q]),.3,1.17,x=>pow(v(.006+.32*x),1.2)*min(1,(1-x)*8));
      const F=[[820,2,.5],[1650,1.8,.55],[3100,1.4,.28],[5200,1.3,.1]].map(([f,q,g])=>[k.flt(),f*r,q,g]),w=k.wob(14,40,9);let e=0;for(let i=0;i<n;i++){if((i&31)===0){const u=i/SR,q=v(u);for(const f of F)f[0].set(min(SR*.44,f[1]*(.72+.42*q)),f[2]);e=pow(q,1.35)*(1+.35*w(i/n))*min(1,u/.012);if((i&2047)===2016)yield}const x=k.rn();let y=0;for(const f of F)y+=f[0].bp(x)*f[3];A[i0+i]+=y*e*.6}yield;
      for(const[u,f,g,T]of[[.312,1290,.34,.42],[.3163,1880,.26,.34],[.3235,1290,.14,.3]]){NSnd.jia(k,d,t+u,NSnd.pian(k,f*r,12),g,T,0,1);yield}k.burst(d,t+.312,.014,1700,900,.7,.3,{a:.0003})})},
    /* ---------- 盖回去：厚厚的铜面具「喀」一声撞上去，轻轻弹一下，卡榫「嗒」扣住 ---------- */
    *dp(k){const U=k.U;return yield*k.ev('dp',1,.12,3,function*(d,t,s){const r=[1,.95,1.05][s];k.nw(d,t,.0005,1.8);k.nw(d,t,.00006,1.8);k.ms(d,t,r,.012,1.5,[[128,.6,.13],[176,1,.125],[243,1.1,.115],[334,1.2,.1],[452,1.3,.085],[618,1.2,.066],[850,.95,.048]],{a:.0006,gl:.16,gt:.012});yield;k.burst(d,t,.026,1700,820,.55,2.6,{a:.0002});k.burst(d,t,.008,5200,3200,.6,1.5,{a:.00005});k.burst(d,t,.09,560,260,.6,1.2,{a:.0008});yield;
      for(const[u,f,g,T]of[[0,560,1.5,.3],[.0033,790,1.15,.24],[.0094,680,.65,.2],[.0168,1080,.4,.14]]){NSnd.jia(k,d,t+u,NSnd.pian(k,f*r,20),g,T,0,.9);yield}yield;for(let i=0;i<26;i++){k.mode(d,t+.002,r*430*pow(8.5,(i+U(.05,.95))/26),U(.05,.13),.34*U(.6,1.2)*pow(.75,i/9),{a:.003,c:i&1});if(i%5===4)yield}
      const q=t+.044;NSnd.jia(k,d,q,NSnd.pian(k,1500*r,12),1,.08);NSnd.jia(k,d,q+.0027,NSnd.pian(k,2200*r,9),.6,.06);k.burst(d,q,.012,3300,1900,.6,1.2,{a:.0001});k.ms(d,q,r,.02,.7,[[318,1,.05],[455,1,.04],[640,.8,.03]],{a:.0004})})},
    /* ---------- 新面具荡过来：绳子吱一声，.2 秒铜面具轻轻碰一下，绳子再慢慢荡回去 ---------- */
    *sw(k){const U=k.U,h=NSnd.HIT.swing;return yield*k.ev('sw',1,.08,1.2,function*(d,t,s){const B=[[540,4,.8],[910,5,1],[1430,5,1],[2150,5,.8],[3100,5,.55],[4600,4,.3]],w=k.wob(3,9,4);yield*k.stick(d,t,h-.012,x=>[70,92,60][s]*(1.5-.8*x)*(1+.25*w(x)),x=>.7*max(0,sin(3.1416*pow(x,.7)))*(.7+.3*w(1-x)),B,{up:[1.15,.88,1.1][s],j:.65});k.burst(d,t+.02,.17,1100,2300,.6,.16,{a:.12});yield;
      for(const[u,g]of[[0,1],[.0041,.6],[.0118,.35],[.031,.16]]){NSnd.jia(k,d,t+h+u,NSnd.pian(k,[720,670,780][s],20),g*.75,.16);yield}k.burst(d,t+h,.02,1300,700,.6,.8,{a:.0004});k.ms(d,t+h,1,.02,.36,[[236,1,.07],[352,.8,.06],[517,.7,.05]],{a:.0012});yield*k.stick(d,t+h+.1,.22,x=>[46,55,40][s]*(1-.35*x),x=>.2*sin(3.1416*x),B,{up:.84,j:.6})})},
    /* ---------- 传给下一个：木托盘在漆过的桌面上滑过去，梆子「笃」轻轻一下 ---------- */
    *ps(k){const U=k.U,SR=k.SR,h=NSnd.HIT.pass;return yield*k.ev('ps',1,.03,1.3,function*(d,t,s){const A=d[0],i0=t*SR|0,n=(h-.006)*SR|0,F=[[310,3,.8],[540,4,1],[930,4,.9],[1550,3,.6],[2600,1.2,.35]].map(([f,q,g])=>[k.flt(),f*[1,1.08][s],q,g]),w=k.wob(9,30,9);let e=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;for(const f of F)f[0].set(f[1]*(.85+.4*x),f[2]);e=.5*pow(x,.55)*min(1,x*30)*min(1,(1-x)*7)*(1+.4*w(x));if((i&2047)===2016)yield}const x=k.rn();let y=0;for(const f of F)y+=f[0].bp(x)*f[3];A[i0+i]+=y*e}yield;k.burst(d,t,.012,900,500,.8,.35,{a:.001});
      const q=t+h-.004;k.nw(d,q,.00012,.7);k.burst(d,q,.006,3000,1900,.7,.9,{a:.0001});k.burst(d,q,.03,1150,900,1.1,1,{a:.0003});k.ms(d,q,[1,1.06][s],.012,.7,[[870,1,.045],[905,.6,.04],[1490,.7,.032],[2280,.5,.022],[3350,.3,.014],[430,.4,.04]],{a:.0003});k.ms(d,q,1,.02,.35,[[190,1,.05],[278,.8,.04]],{a:.001})})},
    /* ---------- 小锣的边：细细一根竹签轻轻一点。锣边硬，音又多又薄，一下就散 ---------- */
    *tu(k){const U=k.U;return yield*k.ev('tu',1,.2,1,function*(d,t,s){k.nw(d,t,.00005,1.4);k.burst(d,t,.006,5600,3400,.6,1.4,{a:.00005});k.burst(d,t,.03,2500,1500,.6,.7,{a:.0002});for(const[u,g]of[[0,1],[.0021,.6],[.0063,.35]]){for(let j=0;j<54;j++){const f=[1150,1190][s]*pow(6.2,(j+U(.05,.95))/54);k.mode(d,t+u,f,g*U(.12,.5)/pow(f/1200,.35),.3*U(.45,1.25)*pow(1200/f,.5),{a:.0002,c:j&1});if(j%9===8)yield}}})},
    /* ---------- 指节敲铜面具：骨头包着肉，闷一点；面具是空的，里面「咚」一下 ---------- */
    *pk(k){const U=k.U;return yield*k.ev('pk',1,.08,2.2,function*(d,t,s){const r=[1,1.05,.95][s];for(const[u,g]of[[0,1],[.0142,.5]]){k.nw(d,t+u,.0004,1.3*g);k.burst(d,t+u,.012,2300,1200,.6,1.7*g,{a:.0002});k.burst(d,t+u,.05,900,480,.6,1.3*g,{a:.0006});k.burst(d,t+u,.09,360,210,.7,.8*g,{a:.0015});NSnd.jia(k,d,t+u,NSnd.pian(k,395*r,24),.95*g,.17,0,.6);yield;NSnd.jia(k,d,t+u+.0031,NSnd.pian(k,520*r,18),.5*g,.12,0,.6);yield}})},
    /* 手掌贴住金属，轻轻一压 */
    *gp(k){const U=k.U,d=k.buf(.34);k.burst(d,0,.05,520,280,.6,1.2,{k:'l',a:.003});k.burst(d,.002,.03,1500,800,.7,.5,{a:.002});k.ms(d,0,1,.02,.6,[[176,1,.06],[262,.9,.055],[391,.7,.045],[587,.4,.03]],{a:.002});yield;for(let i=0;i<5;i++)NSnd.jia(k,d,.012+.02*i+U(0,.008),NSnd.pian(k,U(900,1700),10),.12-.015*i,.04,0,.6);yield;yield*k.stick(d,.06,.2,x=>70+60*x,x=>.22*sin(3.1416*x),[[520,10,1],[910,12,.8],[1480,12,.5]],{up:1.15,j:.3});return yield*k.end(d,.06,1.4)},
    /* 心：扑、通。瓣膜一关，整个胸口跟着震；手机喇叭靠 100 到 300 赫那一层 */
    *hb(k){const U=k.U;return yield*k.ev('hb',1,.05,2,function*(d,t,s){const r=[1,1.25][s&1]*U(.95,1.05),q=[1,.72][s&1];k.burst(d,t,.16*q,170*r,70*r,.7,3.4,{k:'l',a:.008});k.burst(d,t+.001,.1*q,420*r,190*r,.6,3,{a:.005});k.burst(d,t+.002,.06*q,820*r,360*r,.55,1.4,{a:.0035})})},
    /* 铜里面细细的崩裂 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.01,0,function*(d,t,s){NSnd.jia(k,d,t,NSnd.pian(k,U(1700,3900),9),1,.03);if(s&1)NSnd.jia(k,d,t+U(.003,.01),NSnd.pian(k,U(2100,4200),8),.5,.025);k.burst(d,t,.006,U(1800,3200),1400,.8,.7,{a:.0001})})},
    /* ---------- 铜被掰弯的吱嘎（转圈放，快慢跟着手走）：黏住、滑开、又黏住，每滑一下整张面具都响。gn 低的「嘎——」，sq 高的「吱——」 ---------- */
    *gn(k){const U=k.U,D=2.3,Z=D+.3,d=k.buf(Z),w=k.wob(2,7,5),w2=k.wob(3,11,5),E=x=>min(1,x*Z/.3)*min(1,(1-x)*Z/.3);yield*k.stick(d,0,Z,x=>31*(1+.42*w(x*Z/D)),x=>pow(E(x),.7)*max(.12,.6+.5*w2(x*Z/D)),[[205,4,.9],[298,5,1],[431,5,1],[612,6,1],[874,6,.95],[1230,7,.9],[1760,7,.75],[2490,7,.6],[3500,6,.42],[4900,5,.28]],{j:.6});yield*k.norm(d,.8);
      for(let i=0;i<150;i++){const t=(i+U(0,1))/150*D,a=.05+.6*pow(U(0,1),3.2);NSnd.jia(k,d,t,NSnd.pian(k,U(280,980),13),a,U(.03,.09),0,.75);if(i%3===2)yield}const o=k.wrap(d,D);return yield*k.lvl(o,0,o[0].length,0,.9,3.2)},
    *sq(k){const U=k.U,D=1.9,Z=D+.4,d=k.buf(Z);for(let i=0;i<19;i++){const t=(i+U(0,1))/19*D,T=U(.07,.3),f=U(120,330),u=U(1.15,1.7),r=U(.85,1.2),g=U(.3,1);yield*k.stick(d,t,T,x=>f*(1+(u-1)*x),x=>g*pow(sin(3.1416*pow(x,.8)),.8),[[780*r,6,.7],[1310*r,8,1],[2060*r,9,1],[2950*r,9,.9],[4300*r,8,.7],[6200,6,.45]],{up:U(1.02,1.16),j:.4})}const o=k.wrap(d,D);return yield*k.lvl(o,0,o[0].length,0,.9,2.4)},
    /* ---------- 裂缝往下爬一段：「啪」。第 s 次，一次比一次深，裂开的铜皮越来越大片 ---------- */
    *sn(k){const U=k.U;return yield*k.ev('sn',1,.06,2.4,function*(d,t,s){const z=s/7;k.nw(d,t,.00005,2.4);k.nw(d,t,.0003+.0008*z,.6+1.3*z);k.burst(d,t,.007,6000,3600,.6,2,{a:.00004});k.burst(d,t,.024+.035*z,2700,1150,.5,2.2,{a:.0001});k.burst(d,t,.05+.06*z,900,380,.6,.5+1.3*z,{a:.0004});if(z>.1)k.thud(d,t,.8*z,1.6-.7*z,.06+.05*z);yield;for(const[u,g]of[[0,1],[.0019,.8],[.0051,.65],[.0113,.45],[.0205,.3],[.034,.16]]){NSnd.jia(k,d,t+u,NSnd.pian(k,(1500-800*z)*U(.8,1.25),14+9*z|0),g,.05+.08*z);yield}
      yield*NSnd.zhou(k,d,8+14*z|0,x=>t+.012+(.09+.13*z)*pow(x,1.4),x=>.55*(1-x),x=>1900-700*z,.05,.9,9)})},
    /* 裂缝合回去：很薄的铜边轻轻碰在一起 */
    *cl(k){const U=k.U,d=k.buf(.5);for(const[t,g,f]of[[0,.3,1700],[.018,.5,2050],[.0212,.35,2700],[.0262,1,1850],[.0291,.55,2500],[.0368,.35,2050],[.0455,.18,2300]]){NSnd.jia(k,d,t,NSnd.pian(k,f*U(.97,1.03),30),g,.32,0,1);k.burst(d,t,.012,4200,2300,.55,.7*g,{a:.00008});k.burst(d,t,.022,1500,900,.7,.5*g,{a:.0003});yield}return yield*k.end(d,.1)},
    /* ---------- 三下大鼓 ---------- */
    *d0(k){return yield*NSnd.gu(k,1.15,[[0,64,.2,1,1.05,680]],{sb:.36,f0:48,wet:.3,q:2.6})},
    *d1(k){return yield*NSnd.gu(k,1.2,[[0,58,.17,1,1.1,740],[.004,80,.3,.45,.85,800,.3]],{sb:.5,f0:45,nw:.7,pi:.6,wet:.32,q:3})},
    *d2(k){return yield*NSnd.gu(k,1.5,[[0,53,.14,1,1.25,820],[.003,71,.22,.85,1.05,880,-.35],[.007,90,.3,.6,.85,880,.35]],{sb:.7,f0:41,nw:1,pi:.85,cha:.7,wet:.38,q:3.6})},
    /* 再低一层的大鼓，手机放不出最低的，所以也有它的泛音 */
    *dl(k){const d=k.buf(.8);yield*k.skin(d,0,41,.12,1,.5,300,{b:.3});yield*k.sub(d,0,.6,38,34,.03,2.6,.12,.003,.8);k.ms(d,0,1,.01,.6,[[82,1,.4],[123,.9,.34],[164,.6,.28],[205,.42,.22]],{gl:.2,gt:.03,a:.003});return yield*k.end(d,.25,1.8)},
    /* 大家一起伸手指出去的那一阵风 */
    *fw(k){const d=k.buf(.5,2);yield*NSnd.feng(k,d,NSnd.HIT.point+.03,1.4,[[260,900,.6,.8],[900,2600,.7,.6],[3000,5600,.8,.25]],.35,0,9);for(let i=0;i<5;i++)k.burst(d,.03+.018*i,.05,U(700,1500),500,.7,.2,{a:.02,p:-.6+.3*i});yield;return yield*k.end(d,.08,1.2);function U(a,b){return k.U(a,b)}},
    /* 大锣：「仓——」 */
    *lg(k){const d=k.buf(4.4,2);yield*k.bank(d,0,NSnd.gong(k,1,{br:2.2,lo:2}),.04,.22,.012);return yield*k.end(d,2,1.5)},
    /* 小锣：「台」，音往上翘 */
    *xl(k){const U=k.U;return yield*k.ev('xl',1,.15,1.5,function*(d,t,s){k.nw(d,t,.0002,1.2);k.burst(d,t,.014,3400,1900,.6,1.8,{a:.0001});k.burst(d,t,.07,1700,1000,.55,1.2,{a:.0004});for(let i=0;i<78;i++){const f=[610,660][s]*pow(13,(i+U(.02,.98))/78);k.mode(d,t,f,U(.08,.4)/pow(f/600,.25),.42*pow(600/f,.4)*U(.4,1.2),{gl:-.13,gt:.055,a:.0004,c:i&1});if(i%6===5)yield}})},
    /* ---------- 面具炸成两半：全场最响。铜皮从中间撕开，一声巨响，胸口一震 ---------- */
    *bu(k){const U=k.U,SR=k.SR,d=k.buf(2.4,2),e=k.buf(1.5,2);yield*NSnd.zhuang(k,e,0,1.35,.68,.3,.8);k.nw(e,0,.002,2.2);yield*k.sub(e,0,1.2,33,70,.06,2.6,.2,.0015,.7);for(const[t,f,x,g,p]of[[0,49,.14,1,0],[.004,63,.2,.75,-.4]]){yield*k.skin(e,t,f,x,g,.9,700,{p,b:1.8});yield}
      k.burst(e,0,.6,520,130,.5,2.8,{a:.0008});yield;k.burst(e,0,.3,2100,620,.5,3.4,{a:.0003});k.burst(e,0,.13,4600,1800,.5,3.4,{a:.00008});yield;for(const[t,f,g]of[[0,176,2.3],[.0031,243,2.1],[.0088,329,2],[.017,447,1.7],[.026,610,1.3]]){NSnd.jia(k,e,t,NSnd.pian(k,f*1.8,36),g*3.4,.9,U(-.4,.4),.9);yield}
      yield*NSnd.zhou(k,e,54,x=>.001+.3*x*x,x=>4.6*pow(1-x,.8),x=>1250-560*x,.2,.95,14);yield*k.lvl(e,0,e[0].length,.3*SR|0,1,3.4);yield*k.add(d,e,0,1);return yield*NSnd.dian(k,d,.42,1.2,.6,3,.5)},
    /* 碎片：先一阵细碎的，再几块大的，一块一块落在地上，叮叮当当弹两三下（前半秒是慢动作，所以晚一点才落地） */
    *db(k){const U=k.U,r=k.buf(3.1,2),d=k.buf(3.1,2);for(let i=0;i<26;i++){const x=(i+U(0,1))/26,t=.12+1.9*pow(x,.9);yield*NSnd.diao(k,r,t,U(1300,3600),(.1+.12*sin(3.1416*x))*U(.4,1),U(.03,.08),U(-.95,.95),2,U(.05,.11),8);yield}
      for(const[t,f,g,p]of[[.72,620,.5,-.45],[.93,1150,.4,.55],[1.1,800,.48,.1],[1.31,1500,.36,-.75],[1.5,540,.5,.35],[1.72,1000,.36,-.2],[1.98,1300,.24,.7],[2.25,760,.2,-.5]]){k.thud(r,t,g*.5,U(1.4,2),.05,p);yield*NSnd.diao(k,r,t,f,g*1.15,U(.09,.16),p,3,U(.085,.13),17);yield}yield*k.lvl(r,0,r[0].length,0,.72,1.5);yield*k.add(d,r,0,1);return yield*NSnd.dian(k,d,.34,1,.5,1.3)},
    /* ---------- 鬼：吼（永远同一副嗓子）、「哼、哼、哼」 ---------- */
    *gh(k){k=NSnd.kit(23,k.SR);const d=yield*NSnd.hou(k,1.55,.9,.07,{fp:110,f1:.55,f2:.42,tp:.15,Q0:.71,Qp:.8,Q2:.55,p0:1.8,pp:5,a0:.08,fl:.08,nz:.7,m:.78,F1:800,F2:1300,bw:1,gr:.35,te:.7,su:.95,lp:4500,dr:3.4,gs:.05,gn:.3,wet:.18});return yield*NSnd.fin(k,d,.4,1.6)},
    *hn(k){const U=k.U,T=1.5,H=160,o=[780,1350],c=[600,1200],d=k.buf(1.9,2),f=[[0,H*.9]],v=[[0,...o]],a=[[0,0]],P=[[.03,.12,1.05,.8],[.21,.12,1.22,.95],[.385,.11,1.14,.9],[.55,.11,1.02,.9],[.715,.1,.94,.8],[.88,.42,.88,.95]];for(const[t,D,h,g]of P){const F=H*h;f.push([t,F*.9],[t+.03,F*1.15],[t+D*.6,F*.98],[t+D,F*.74]);v.push([t,...o],[t+D*.35,...o],[t+D,...c]);a.push([t,0],[t+.012,.35*g],[t+.035,g],[t+D*.55,g*.75],[t+D,0])}f.push([T,H*.6]);v.push([T,...c]);a.push([T,0]);
      const y=yield*k.man(T,{f,v,a,m:.84,Q:.85,ps:2.8,a0:.055,nz:.8,tl:4500,hi:1.8});k.put(d,y,.004,1,1,0,1);yield;for(const[t,D,h,g]of P)k.burst(d,max(0,t-.03),.06,1300,900,.8,.22*g,{a:.022});yield;return yield*NSnd.dian(k,d,.14,1,.3,1.4)},
    /* ---------- 冤枉：二胡「呜～～」往下滑，再抽、抽、抽；玉娃娃小小声跟着吸鼻子 ---------- */
    *wr(k){const U=k.U,d=k.buf(2.5,2),y=yield*NSnd.hu(k,2.2,[[0,415],[.06,494],[.22,487],[.42,440],[.66,349],[.86,277],[.96,262],[1.03,262],[1.06,370],[1.16,349],[1.24,311],[1.30,311],[1.33,349],[1.42,330],[1.52,294],[1.60,294],[1.64,311],[1.78,277],[2.1,185]],[[0,0],[.035,.9],[.14,1],[.6,.9],[.86,.55],[.98,.04],[1.04,.06],[1.075,.75],[1.15,.5],[1.24,.03],[1.31,.05],[1.345,.7],[1.43,.45],[1.53,.03],[1.62,.05],[1.67,.55],[1.8,.45],[2.1,0]],.02);yield;for(let i=0;i<y.length;i++){d[0][i]+=y[i];d[1][i]+=y[i]*.86}yield*k.lvl(d,0,d[0].length,0,.8);
      const w=yield*k.man(1.3,{f:[[0,430],[.05,520],[.17,450],[.3,430],[.34,540],[.46,440],[.6,420],[.66,500],[.95,330],[1.3,300]],v:[[0,380,820],[.6,420,900],[1.3,340,780]],a:[[0,0],[.04,.8],[.15,.25],[.18,0],[.31,0],[.35,.75],[.45,.2],[.48,0],[.63,0],[.68,.8],[.9,.5],[1.1,0],[1.3,0]],m:1.38,Q:.94,ps:2,a0:.07,nz:.35,tl:5200,hi:1.6});k.put(d,w,1.02,1,.3,.05,1);yield;for(const[t,D]of[[.99,.07],[1.27,.07],[2.12,.16]])k.burst(d,t,D,1900,3400,.7,.22,{a:D*.7});yield;return yield*NSnd.dian(k,d,.16,.8,.3,1.2)},
    /* ---------- 盖章：小鼓、小锣越滚越密，.56 秒一枚大铜章砸下来 ---------- */
    *wi(k){const U=k.U,h=NSnd.HIT.win,d=k.buf(2.2,2),e=k.buf(1.2,2);yield*NSnd.feng(k,d,h,1.7,[[120,560,.7,.26],[480,1900,.8,.15]],.2);for(const[t,g]of[[0,.1],[.12,.13],[.22,.17],[.3,.21],[.37,.25],[.43,.3],[.48,.35],[.52,.4]]){yield*k.skin(d,t,118,.3,g*.8,.22,1100,{p:U(-.25,.25)});k.burst(d,t,.04,1300,700,.6,g,{a:.0005});yield}
      yield*NSnd.zhuang(k,e,0,1.15,.8,.18,.8);for(const[t,f,x,g,p]of[[0,54,.14,1.1,0],[.003,71,.2,.8,-.35]]){yield*k.skin(e,t,f,x,g,.9,780,{p,b:1.6});yield}k.burst(e,0,.03,3400,1500,.55,1.5,{a:.0001});for(const[t,f,g]of[[0,268,1.1],[.0036,371,.9]]){NSnd.jia(k,e,t,NSnd.pian(k,f,22),g,.4,U(-.3,.3),.8);yield}yield*k.lvl(e,0,e[0].length,.3*k.SR|0,1,2.4);yield*k.add(d,e,h,1);return yield*NSnd.dian(k,d,.34,1,.6,1.5)},
    /* 唢呐：一句热闹的 */
    *sz(k){const d=k.buf(3.5,2),A=440,D=587.3,E=659.3,F=740,a=880,b=987.8,e=1174.7,L=[[0,.17,A,D*.62,.9],[.2,.08,D,D,.9],[.3,.08,E,E,.9],[.4,.33,F,E*.94],[.76,.085,a,F],[.86,.085,b],[.96,.085,a],[1.06,.085,F],[1.16,.085,E],[1.26,.085,F],[1.36,.29,a,F*.95],[1.68,.075,b],[1.77,.075,a],[1.86,1.15,e,a*.9,1.05,.55]],P=[[1,0,1,.022,-.22],[1.0085,.017,.86,.034,.3]];
      for(const[q,dt,g,bd,p]of P){const y=yield*NSnd.suo(k,3.2,L.map(n=>[n[0]+dt*k.U(.6,1.4),...n.slice(1)]),q,bd);let m=1e-9;for(let i=0;i<y.length;i++)m=max(m,abs(y[i]));yield;k.put(d,y,0,1,g/m,p,1);yield}return yield*NSnd.dian(k,d,.24,1,.4,1.3,.66)},
    /* 金片落下来：很薄很轻，一片一片 */
    *jp(k){const U=k.U,r=k.buf(3,2);for(let i=0;i<34;i++){const x=(i+U(0,1))/34;yield*NSnd.diao(k,r,.02+2.6*pow(x,.85),U(2300,5200),U(.15,.6)*(1-.6*x),U(.06,.16),U(-.95,.95),2,U(.04,.09),7);yield}return yield*NSnd.dian(k,r,.25,1,.4,1.1,.7)},
    /* 灯灭：「噗」一口气 */
    *pf(k){const U=k.U;return yield*k.ev('pf',1,.05,1.3,function*(d,t,s){k.burst(d,t,.1,U(420,520),210,.6,1.3,{k:'l',a:.007});k.burst(d,t,.06,U(900,1300),420,.6,.7,{a:.005});k.burst(d,t+.05,.2,2600,1500,.7,.09,{a:.03});for(let i=0;i<3;i++)k.burst(d,t+.05+U(0,.12),.004,U(2500,4500),2000,1,U(.05,.16),{a:.0002})})},
    /* ---------- 戏台后面：隔着厚厚的布幕，很远的一班锣鼓在走台；近一点有油灯噼啪 ---------- */
    *wu(k){const U=k.U,SR=k.SR,D=13,X=3.2,N=D*SR|0,d=k.buf(D,2),far=k.buf(D+X),L=k.buf(1.9,2),S=k.buf(.7),C=k.buf(.6),G=k.buf(.4);
      yield*k.bank(L,0,NSnd.gong(k,1.9,{n:130,L:.17,br:2.6,lo:.7,top:6000}),.07,.12,.012);k.burst(L,0,.05,1500,800,.6,.6,{a:.0004});yield*k.end(L,.7);for(let i=0;i<54;i++){const f=700*pow(7,(i+U(0,1))/54);k.mode(S,0,f,U(.1,.45)/pow(f/600,.3),.34*pow(600/f,.4)*U(.5,1.1),{gl:-.13,gt:.055,a:.0004,c:i&1})}k.burst(S,0,.03,2400,1500,.6,.9,{a:.0002});yield;
      for(let i=0;i<60;i++){k.mode(C,0,pow(U(0,1),.8)*5200+700,U(.02,.1),U(.1,.35),{a:U(.0004,.006),c:i&1});if(i%12===11)yield}k.burst(C,0,.26,2600,1500,.5,.9,{a:.001});yield;yield*k.skin(G,0,170,.35,1,.2,900,{b:1.4});k.burst(G,0,.03,1300,700,.7,.6,{a:.0004});for(const b of[L,S,C,G])yield*k.norm(b,1);
      const P=(s,t,g,r=1)=>k.mix(far,t,s[0],0,s[0].length,r*U(.99,1.01),g*U(.8,1.1));for(const[t,q]of[[.9,'g'],[1.12,'g'],[1.3,'c'],[1.7,'x'],[2.1,'t'],[2.5,'x'],[2.9,'c'],[4.3,'g'],[4.52,'g'],[4.7,'g'],[4.84,'g'],[4.96,'g'],[5.08,'g'],[5.22,'c'],[5.62,'x'],[5.82,'t'],[6.02,'x'],[6.22,'c'],[8.3,'t'],[8.72,'t'],[9,'t'],[9.3,'c'],[10.5,'g'],[10.68,'g'],[10.9,'t'],[11.3,'x'],[11.7,'c']]){if(q==='c'){P(L,t,.62);P(G,t,.3,.8)}else if(q==='t')P(S,t,.42);else if(q==='x')P(C,t,.4);else P(G,t,.5);yield}
      {const F=k.flt(),H=k.flt();F.set(1700,.6);H.set(2100,.6);const m=far[0];for(let i=0;i<m.length;i++){m[i]=H.lp(F.lp(m[i]));if((i&4095)===4095)yield}}const h=yield*k.hall(far[0],D+X,1.3,.4),q=[0,1].map(()=>new Float32Array(N));for(let c=0;c<2;c++)for(let i=0;i<far[0].length;i++){q[c][i%N]+=h[c][i]*.8+far[0][i]*.4;if((i&8191)===8191)yield}yield*k.add(d,q,0,1);yield*k.norm(d,.9);   // 超出去的尾巴折回开头，一圈接一圈听不到接口
      const o=k.buf(D,2);yield*k.lop(o,[[110,.8,.5,1,5,.5,.12],[260,.9,.35,2,9,.7,.2],[700,.9,.1,2,9,.8,.2]]);yield*k.norm(o,.05);yield*k.add(d,o,0,1);
      for(let i=0;i<46;i++){const c=U(0,D-.3),n=U(1,4)|0,p=U(-.7,.7);for(let j=0;j<n;j++){const t=c+j*U(.008,.06),a=U(.03,.16);k.nw(d,t,U(.00006,.0002),a,{p});k.burst(d,t,U(.002,.007),U(1800,5200),1500,.9,a,{a:.00006,p})}if(i%8===7)yield}return yield*k.norm(d,.95)},
    *ir(k){const sr=k.SR,T=1.7,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3000/sr),p=1-exp(-6.28*230/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;if(t>.013)c[i]=((b-a)*exp(-t*3.7)+a*.5*exp(-t*3.1)+(x-b)*.3*exp(-t*9.5))*(1-exp(-(t-.013)/.045))*.42;if((i&4095)===0)yield}
        for(const[t,g,f]of h?[[.0121,.8,1],[.0207,.66,.9],[.0334,.56,.75],[.0491,.46,.62],[.0713,.38,.52],[.1087,.28,.42]]:[[.0109,.82,1],[.0229,.64,.9],[.0311,.58,.75],[.0523,.44,.62],[.0679,.4,.52],[.1153,.27,.42]]){const i0=t*sr|0,m=sr*.0008/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *zg(k){return yield*k.ev('zg',1,.04,1.6,function*(d,t,s){yield*k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.3,[1050,1200,950,1300][s]);k.nw(d,t,.0008,.6);k.burst(d,t,.014,2700,1500,.7,.7,{a:.0002});k.burst(d,t,.05,1300,700,.6,.6,{a:.0005});k.burst(d,t,.17,640,300,.45,1.5,{a:.001})})},  // 小鼓：皮的沙沙声要比音高重，不然像电子鼓
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
  }})();
}
// ===== 词库：每一对都很像，又说得出不一样。自己写的，没有牌子、没有喝酒、没有赌钱 =====
const WP=`饺子,馄饨|包子,馒头|油条,麻花|豆浆,牛奶|豆腐,豆干|面包,蛋糕|月饼,汤圆|粽子,饭团|火锅,麻辣烫|炒饭,炒面|云吞面,板面|叻沙,咖喱面|椰浆饭,鸡饭|肉骨茶,药材汤|沙爹,烤串|印度煎饼,葱油饼|薄饼,春卷|炒粿条,炒米粉|酿豆腐,鱼丸|咖喱鸡,红烧鸡|烧鸭,烧鸡|叉烧,烧肉|寿司,饭卷|拉面,泡面|汉堡,三明治|薯条,薯片|披萨,馅饼|炸鸡,烤鸡|热狗,香肠|爆米花,棉花糖|巧克力,牛奶糖|口香糖,薄荷糖|果冻,布丁|雪糕,冰棒|煎蕊,红豆冰|椰糖,蜂蜜|榴莲,波罗蜜|西瓜,哈密瓜|苹果,梨子|橙子,柚子|葡萄,樱桃|山竹,红毛丹|香蕉,芒果|草莓,番茄|椰子,木瓜|花生,瓜子|辣椒,胡椒|大蒜,洋葱|马铃薯,番薯|玉米,甘蔗|酱油,蚝油|白粥,麦片|鸡蛋,鸭蛋|奶茶,拉茶|咖啡,可可|白开水,矿泉水|果汁,汽水|绿茶,乌龙茶|柠檬茶,蜂蜜水|椰水,甘蔗水|豆花,凉粉|燕窝,银耳|臭豆腐,榴莲|饼干,威化饼|年糕,发糕|糖葫芦,棒棒糖
|老虎,狮子|小猫,小狗|兔子,松鼠|老鼠,仓鼠|大象,河马|长颈鹿,斑马|猴子,猩猩|熊猫,北极熊|鳄鱼,蜥蜴|壁虎,变色龙|蛇,蚯蚓|乌龟,蜗牛|青蛙,蟾蜍|蝴蝶,飞蛾|蜜蜂,黄蜂|蚊子,苍蝇|蟑螂,老鼠|蚂蚁,白蚁|企鹅,鸭子|公鸡,孔雀|鹦鹉,八哥|老鹰,猫头鹰|鲨鱼,鲸鱼|海豚,海狮|螃蟹,龙虾|章鱼,水母|金鱼,锦鲤|水牛,山羊|骏马,骆驼|恐龙,鳄鱼|刺猬,豪猪|蝙蝠,燕子
|牙刷,牙膏|梳子,镜子|毛巾,浴巾|肥皂,洗发水|雨伞,雨衣|枕头,抱枕|被子,毯子|拖鞋,凉鞋|袜子,手套|帽子,头盔|眼镜,墨镜|手表,闹钟|戒指,耳环|项链,手链|口红,指甲油|香水,精油|风扇,冷气|冰箱,洗衣机|微波炉,烤箱|电饭锅,电水壶|吸尘器,扫把|剪刀,菜刀|筷子,叉子|汤匙,铲子|杯子,碗|蜡烛,油灯|灯泡,手电筒|打火机,火柴|钥匙,门锁|钱包,书包|行李箱,背包|纸巾,湿纸巾|垃圾桶,水桶|电梯,扶梯|窗帘,屏风|沙发,按摩椅|床垫,吊床|高跟鞋,运动鞋|旗袍,和服|领带,围巾|皮带,吊带|牙签,棉花棒|熨斗,吹风机|锤子,螺丝刀|胶水,胶带
|手机,平板|电脑,电视|耳机,音响|键盘,钢琴|充电宝,插座|照相机,望远镜|遥控器,鼠标|自拍,合照|短信,电邮|朋友圈,日记|直播,电视剧|二维码,条形码|密码,指纹|打字,写字|闹钟,门铃
|摩托车,脚踏车|巴士,轻快铁|德士,电召车|飞机,直升机|火车,地铁|轮船,快艇|救护车,消防车|罗里,拖拉机|滑板,溜冰鞋|红绿灯,斑马线|高速公路,天桥|停车场,加油站|塞车,排队|机场,火车站|热气球,降落伞
|医生,护士|老师,教练|警察,保安|厨师,小贩|司机,外卖员|理发师,化妆师|歌手,演员|魔术师,小丑|律师,法官|记者,作家|画家,摄影师|渔夫,农夫|老板,经理|牙医,兽医|消防员,救生员|空姐,导游|新郎,伴郎|新娘,伴娘|外婆,奶奶|双胞胎,兄弟|初恋,暗恋|情侣,夫妻|朋友,同事|邻居,室友|岳母,婆婆
|电影院,剧场|超市,便利店|夜市,巴刹|图书馆,书店|医院,诊所|学校,补习班|民宿,旅馆|海边,游泳池|动物园,水族馆|公园,游乐园|沙漠,沙滩|山洞,隧道|瀑布,喷泉|双峰塔,吉隆坡塔|槟城,马六甲|云顶,金马仑|吉隆坡,新加坡|长城,故宫|阳台,屋顶|厨房,厕所|井,水池
|春节,中秋节|元宵节,七夕|生日,结婚纪念日|情人节,圣诞节|红包,礼物|鞭炮,烟花|舞狮,舞龙|灯笼,孔明灯|捞生,沙拉|拜年,探病|婚礼,毕业典礼|象棋,围棋|猜拳,掰手腕|捉迷藏,木头人|卡拉OK,演唱会|钓鱼,捞鱼|跑步,散步|游泳,潜水|瑜伽,体操|篮球,排球|羽毛球,网球|足球,橄榄球|乒乓球,桌球|跳绳,呼啦圈|拔河,划船|爬山,攀岩|减肥,健身|打瞌睡,发呆|打喷嚏,打嗝|流鼻涕,流眼泪|打呼,磨牙|迟到,早退|加班,熬夜|请假,逃课|面试,相亲|求婚,表白|吵架,冷战|拥抱,握手|搬家,大扫除|理发,修指甲|露营,野餐|风筝,纸飞机|秋千,跷跷板|拼图,积木
|吉他,二胡|钢琴,电子琴|笛子,唢呐|大鼓,铜锣|小提琴,琵琶|口哨,口琴
|孙悟空,猪八戒|白雪公主,灰姑娘|嫦娥,织女|诸葛亮,曹操|圣诞老人,财神爷|吸血鬼,僵尸|外星人,机器人|天使,仙女|凤凰,孔雀|神灯,许愿池|武松,鲁智深|忍者,武士|海盗,强盗|皇帝,太监
|太阳,月亮|星星,流星|彩虹,晚霞|打雷,闪电|下雨,冰雹|台风,龙卷风|地震,火山|雪人,稻草人|白云,大雾|玫瑰,牡丹|兰花,荷花|向日葵,蒲公英|仙人掌,榴莲|竹子,甘蔗|椰子树,棕榈树|影子,倒影
|铅笔,钢笔|橡皮,涂改液|字典,地图|直尺,圆规|黑板,白板|信封,明信片|身份证,驾照|护照,签证|车票,门票|存钱罐,保险箱|金子,银子|书签,便条纸
|眉毛,睫毛|胡子,刘海|膝盖,手肘|牙齿,指甲|痘痘,蚊子包|黑眼圈,皱纹|光头,平头|假发,假牙|感冒,发烧|打针,抽血|拔牙,掏耳朵`.replace(/\n/g,'').split('|').map(p=>p.split(','));
// ===== 玩法：每人偷看一个词，内鬼的词不一样；轮流形容，数三下一起指，把面具掰开 =====
const KEY='ng1',NMIN=3,NMAX=12;
const S={n:5,nm:[],sp:0,snd:1,g:null,end:0,sc:[],sn:0,used:[],hm:0,ok:0};     // sp 内鬼几个（0 照人数）；sc 每个人几分（sn 个人的时候记的）；used 出过的词；ok 知道怎么看词了
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
const spyMax=n=>n<7?1:n<10?2:3,spyN=(n,sp)=>isInt(sp,1,spyMax(n))?sp:spyMax(n);   // 内鬼几个：六个人以下一个，七个人以上两个，十个人以上三个；可以自己改少
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
// 抽一对没出过的词；全部出完了，除了最近五十对，重新来
function pickPair(){let l=[];const all=()=>{l=[];for(let i=0;i<WP.length;i++)if(!S.used.includes(i))l.push(i)};all();if(!l.length){S.used=S.used.slice(-50);all()}const k=l[fair(l.length)];S.used.push(k);return k}
// —— 一局：wd [大家的词, 内鬼的词]，sy 谁是内鬼，al 还在的人（照座位），i 发到第几个，st 这一圈从谁开始，t 说到第几个，sl 被指的人，out 出局先后，win ''/'c' 大家赢/'s' 内鬼赢 ——
function newGame(n){const p=WP[pickPair()],f=fair(2);return{n,wd:[p[f],p[1-f]],sy:shuffle(Array.from({length:n},(_,i)=>i)).slice(0,spyN(n,S.sp)).sort((a,b)=>a-b),al:Array.from({length:n},(_,i)=>i),i:0,ph:'deal',rd:1,st:fair(n),t:0,sl:-1,out:[],win:''}}
const isSpy=(g,p)=>g.sy.includes(p),wordOf=(g,p)=>g.wd[isSpy(g,p)?1:0];
const spiesIn=g=>g.al.filter(p=>isSpy(g,p));
// 这一圈的先后：从 st 开始，照座位往下轮
const orderOf=g=>{const k=g.al.findIndex(p=>p>=g.st),j=k<0?0:k;return g.al.slice(j).concat(g.al.slice(0,j))};
// 还剩几次可以指错（指错到只剩一样多，内鬼就赢）
const outcome=g=>{const s=spiesIn(g).length;return!s?'c':g.al.length-s<=s?'s':''};
// 掰开：这个人出局，看有没有分出胜负；记分只记一次
function reveal(g){if(g.ph!=='crack'||!g.al.includes(g.sl))return;const p=g.sl;g.al=g.al.filter(x=>x!==p);g.out.push(p);g.st=(p+1)%g.n;g.ph='show';g.win=outcome(g);if(g.win){if(S.sn!==g.n){S.sn=g.n;S.sc=Array(g.n).fill(0)}for(let i=0;i<g.n;i++)if(g.win==='c'&&!isSpy(g,i))S.sc[i]+=1;else if(g.win==='s'&&isSpy(g,i))S.sc[i]+=3}}
// 再说一圈（指错了，或者一样多）
function again(g){g.ph='talk';g.t=0;g.rd++;g.sl=-1}
// —— 存档 ——
function okGame(g){try{const n=g.n,id=a=>Array.isArray(a)&&a.every(x=>isInt(x,0,n-1))&&new Set(a).size===a.length;if(!isInt(n,NMIN,NMAX)||!Array.isArray(g.wd)||g.wd.length!==2||!g.wd.every(w=>typeof w==='string'&&w&&[...w].length<=8)||g.wd[0]===g.wd[1]||!id(g.sy)||!isInt(g.sy.length,1,spyMax(n))||!id(g.al)||!id(g.out)||g.al.length+g.out.length!==n||g.al.some(x=>g.out.includes(x))||g.al.some((x,i)=>i&&x<g.al[i-1]))return null;
 if(!['deal','talk','vote','crack','show','over'].includes(g.ph)||!isInt(g.i,0,n)||!isInt(g.rd,1,99)||!isInt(g.st,0,n-1)||!isInt(g.t,0,g.al.length)||!isInt(g.sl,-1,n-1)||!['','c','s'].includes(g.win))return null;if(g.ph==='deal'&&(g.i>=n||g.out.length))return null;if(g.ph!=='deal'&&g.i<n)return null;if(g.ph==='talk'&&g.t>=g.al.length)return null;if(g.ph==='crack'&&!g.al.includes(g.sl))return null;if((g.ph==='show'||g.ph==='over')&&(!g.out.length||g.sl!==g.out[g.out.length-1]))return null;
 const w=outcome(g);if(g.win!==(g.out.length?w:'')||g.ph==='over'&&!g.win||g.ph!=='show'&&g.ph!=='over'&&(g.win||w))return null;return{n,wd:g.wd.slice(),sy:g.sy.slice(),al:g.al.slice(),i:g.i,ph:g.ph,rd:g.rd,st:g.st,t:g.t,sl:g.sl,out:g.out.slice(),win:g.win}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:5;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.sp=isInt(o.sp,0,3)?o.sp:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=o.ok===1?1:0;S.used=Array.isArray(o.used)?[...new Set(o.used.filter(x=>isInt(x,0,WP.length-1)))]:[];if(isInt(o.sn,NMIN,NMAX)&&Array.isArray(o.sc)&&o.sc.length===o.sn&&o.sc.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.sc=o.sc.slice()}else{S.sn=0;S.sc=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，deal 发词，talk 形容，peek 再看一次词，vote 一起指，crack 掰开，show 揭晓，win 大家赢，lose 内鬼赢了，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,push:0,hold:false,open:0,seen:false,st:0,cr:0,hb:0,pw:-1,vs:'',cn:0,done:false,sp:-1,fx:0,fy:0,tm:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const spk=()=>{const l=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return clamp(l||0,0,.30)},hitOf=(n,d)=>{const h=sndS&&typeof NSnd!=='undefined'&&NSnd.HIT&&NSnd.HIT[n];return typeof h==='number'?h:d};
// —— 面具挂在哪里：照人数和画面的空位排成几行，越大越好。FZ 拿到眼前那一张离墙多远 ——
const FZ=4.2,SX=1.24,SY=1.92;let GR={c:1,r:1};
function grid(n,as){let b=null;for(let c=1;c<=n;c++){const r=Math.ceil(n/c),k=Math.min(as/(c*SX),1/(r*SY))-(r*c-n)*1e-4;if(!b||k>b.k)b={k,c,r}}return b}
const gridSet=()=>{GR=grid(S.g?S.g.n:S.n,mode==='over'?(BX[2]-BX[0])/Math.max(80,BX[3]-BX[1]-32):wide()?(innerWidth-Math.min(486,innerWidth*.48))/(innerHeight-70):innerWidth/Math.max(200,innerHeight-(innerHeight<641?270:330)))};
const slotP=(i,n)=>{const{c,r}=GR,y=Math.floor(i/c),m=y===r-1?n-c*(r-1):c;return[(i-y*c-(m-1)/2)*SX,((r-1)/2-y)*SY+.20,0]};
const HO=Array(NMAX).fill(null);
function go(i,o,t,ez=EZ.io){const m=MK[i];if(HO[i])HO[i].kill();const a={p:m.p.slice(),s:m.s,yaw:m.yaw,pit:m.pit,rol:m.rol,lit:m.lit},f=k=>{const e=ez(k);if(o.p)for(let j=0;j<3;j++)m.p[j]=mix(a.p[j],o.p[j],e);for(const n of['s','yaw','pit','rol','lit'])if(o[n]!==undefined)m[n]=mix(a[n],o[n],e)};if(t<=0){f(1);HO[i]=null;return null}const q=seq();HO[i]=q;q.tw(0,t,f);return q}
// 全部挂回墙上：还在的亮着，出局的只剩两半
function hang(lit=.6,t=0){gridSet();const g=S.g,n=g?g.n:S.n;for(let i=0;i<NMAX;i++){const m=MK[i],on=i<n;if(!on){m.on=false;continue}const dead=!!g&&g.out.includes(i);m.on=true;m.dead=dead?1:0;m.cr=0;m.hot=0;if(!t)m.lift=0;go(i,{p:slotP(i,n),s:1,yaw:0,pit:0,rol:0,lit:dead?.18:lit},t)}}
// 什么都收干净
function fresh(){for(const q of RUN)q.kill();RUN.clear();HO.fill(null);busy=false;A.tk++;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,push:0,hold:false,open:0,seen:false,cr:0,hb:0,done:false,tm:0,fc:0,who:-1,pw:-1,sp:-1,vs:'',hi:-1,ht:0,nx:null,yo:0,up:0});LFT.set(0);V.fade=1;V.dim=1;V.wv[3]=0;V.rad=0;V.ca=0;PL.on=false;GH.on=false;BB.on=false;sweep();for(const m of MK){m.on=false;m.dead=0;m.lift=0;m.cr=0;m.hot=0}}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}
const LFT=new Spr(0,210,21);                                    // 面具掀起来：弹簧，0 盖着，1 掀开

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);if(g.ph==='show'){if(g.win)g.ph='over';else again(g);save()}if(g.ph==='crack')g.ph='vote';({deal:toDeal,talk:toTalk,vote:toVote,over:toOver})[g.ph]()}
// —— 发词：一个人一张面具，按住才掀得开，放手就盖回去 ——
// 首页：一张面具拿到眼前，过几秒换下一张；其他挂在后面的墙上
function hero(i,first){const n=S.n,o=A.hi;A.hi=i%n;if(o>=0&&o<n&&o!==A.hi&&MK[o].on)go(o,{p:slotP(o,n),lit:.30,yaw:0},.9,EZ.io);const m=MK[A.hi];m.on=true;if(first)go(A.hi,{p:[0,0,FZ],lit:1,yaw:0},0);else go(A.hi,{p:[0,0,FZ],lit:1,yaw:0},1.0,EZ.io);A.ht=0}
function heroStep(dt){if(mode!=='home'||busy)return;A.ht+=dt;if(A.ht>5.2&&!calm.matches)hero(A.hi+1)}
function toDeal(){const g=S.g;fresh();mood(.62,.95,.55);hang(.10);for(let i=g.i;i<g.n;i++)MK[i].on=false;setM('deal');sfx.amb(true);bring(g.i)}
// 第 i 个人的面具荡到眼前
function bring(i){const m=MK[i];Object.assign(m,{on:true,dead:0,p:[-3.4,.5,FZ],s:1,yaw:.9,pit:0,rol:.22,lift:0,cr:0,hot:0,lit:1});A.hold=false;A.seen=false;A.open=0;A.who=i;LFT.set(0);plateText(wordOf(S.g,i));PL.on=true;PL.k=1;busy=true;later(Math.max(0,.34-hitOf('swing',.02)),()=>sfx.swing());go(i,{p:[0,0,FZ],yaw:0,rol:0},.52,EZ.back);PL.p=[-3.4,.4,FZ-.18];seq().tw(0,.52,k=>{const e=EZ.back(k);PL.p=[mix(-3.4,0,e),mix(.4,0,e),FZ-.18]}).at(.50,()=>{busy=false;ui.deal()});ui.deal()}
// 手指会盖住字：按在哪里，面具和金牌就一起往上让，字一定露在手指上面。liftAt 掀到多高
const thumbY=()=>{const a=scr2([0,0,FZ])[1],b=scr2([0,1,FZ])[1];return clamp((A.fy-a)/(b-a),-.9,.9)},yoOf=()=>clamp(thumbY()+.42,0,.72);
function liftAt(v){const m=MK[A.who];if(!m)return;m.lift=v;const u=v>0?A.yo*v:0;if(u||A.up){m.p[1]=u;PL.p[1]=u;A.up=u}}
const canHold=()=>!busy&&(mode==='deal'||mode==='peek'&&A.pw>=0||mode==='crack'&&!A.done);
function press(x,y){if(!canHold())return false;A.hold=true;A.nx=null;A.fx=x;A.fy=y;if(mode==='crack'){sfx.grip();haptic(12)}else{A.yo=yoOf();sfx.lift();haptic(8)}ui.held(true);return true}
function release(){if(!A.hold)return;A.hold=false;ui.held(false);if(mode==='crack')sfx.strain(0)}
// 每一格：掀开、盖回去；掰面具
function holdStep(dt){const f=mode==='deal'||mode==='peek';if(f&&A.who>=0){LFT.to=A.hold?1:0;LFT.k=A.hold?150:330;LFT.c=A.hold?19:24;const o=LFT.x;let v=LFT.step(dt);if(v<0){if(LFT.v<-1.2){sfx.drop();haptic(16);A.shake=Math.max(A.shake,.004)}LFT.set(0);v=0}if(A.hold)A.yo=mix(A.yo,yoOf(),1-Math.exp(-dt*12));liftAt(v);if(A.nx&&!A.hold&&v<=.03){const f=A.nx;A.nx=null;f();return}if(v>.75){A.open+=dt;if(!A.seen&&A.open>.30){A.seen=true;if(!S.ok){S.ok=1;save()}ui.deal()}}}
 if(mode==='crack'&&!busy&&!A.done){const r=calm.matches?.8:1,x=A.cr;A.cr=clamp(A.cr+(A.hold?dt/CRT:-dt/.55));const m=MK[S.g.sl];m.cr=A.cr;m.hot=mix(m.hot,A.hold?.35+.65*A.cr:0,1-Math.exp(-dt*7));const j=A.cr*A.cr*(A.hold?1:.3)*r;m.p[0]=.018*j*Math.sin(V.t*61);m.p[1]=.014*j*Math.sin(V.t*53+1);m.rol=.012*j*Math.sin(V.t*47);
  if(A.hold){sfx.strain(A.cr);const s=Math.floor(A.cr*9);if(s!==A.hb){if(s>A.hb){sfx.snap(A.cr);haptic(8+s*2);A.shake=Math.max(A.shake,.002+.004*A.cr);chip(S.g.sl,A.cr)}A.hb=s}if(A.cr>=1)burst()}else{A.hb=Math.floor(A.cr*9);if(x>0&&A.cr<=0)sfx.close()}}}
const CRT=1.7;                                                  // 按住多久会裂开
function nextDeal(){const g=S.g;if(mode!=='deal'||busy||!A.seen||A.hold)return;if(LFT.x>.03){A.nx=nextDeal;return}const i=g.i;busy=true;g.i++;const last=g.i>=g.n;if(last)g.ph='talk';save();sfx.pass();haptic(10);go(i,{p:slotP(i,g.n),lit:.10,yaw:0},.46,EZ.io);seq().tw(0,.30,k=>{PL.p=[mix(0,3.6,EZ.in2(k)),0,FZ-.18]}).at(.30,()=>{if(A.who===i)PL.on=false});const tk=A.tk;later(last?.50:.31,()=>{if(tk!==A.tk)return;busy=false;if(last)cutTo(()=>{ui.hide();enter()});else bring(g.i)})}
// —— 形容：轮到谁，谁的面具往前一步 ——
function toTalk(){const g=S.g;fresh();mood(.72,.95,.7);hang(.34);setM('talk');sfx.amb(true);speak(0)}
function speak(d=.3){const g=S.g,o=orderOf(g),p=o[g.t];A.sp=p;for(const i of g.al)if(i!==p){const s=slotP(i,g.n);go(i,{p:s,s:1,lit:o.indexOf(i)<g.t?.22:.40},d)}const s=slotP(p,g.n);go(p,{p:[s[0]*.90,s[1],.95],s:1.06,lit:1},Math.max(.01,d*1.2),EZ.back);if(d)sfx.turn(g.t);ui.talk()}
function nextTalk(){const g=S.g;if(busy||mode!=='talk')return;g.t++;haptic(8);if(g.t>=g.al.length){g.t=0;g.ph='vote';save();A.sp=-1;sfx.pass();toVote(.4);return}save();speak(.3)}
// 忘了自己的词：点自己的面具，拿到眼前再看一次
function toPeek(){if(busy||mode!=='talk')return;sfx.ui();A.pw=-1;A.who=-1;A.sp=-1;for(const i of S.g.al)go(i,{p:slotP(i,S.g.n),s:1,lit:.62},.3);setM('peek')}
function peekAt(i){if(mode!=='peek'||busy||A.pw>=0||!S.g.al.includes(i))return;A.pw=i;A.who=i;A.hold=false;A.seen=false;A.open=0;LFT.set(0);busy=true;sfx.pick();haptic(10);plateText(wordOf(S.g,i));for(const j of S.g.al)if(j!==i)go(j,{lit:.10},.3);go(i,{p:[0,0,FZ],lit:1},.46,EZ.io);PL.on=false;PL.k=1;PL.p=[0,0,FZ-.18];ui.peek();later(.47,()=>{PL.on=true;busy=false;ui.peek()})}
function endPeek(){if(mode!=='peek'||busy||A.hold)return;if(LFT.x>.03){A.nx=endPeek;return}sfx.pass();PL.on=false;A.pw=-1;A.who=-1;setM('talk');speak(.34)}
// —— 一起指：数三下 ——
function toVote(t=0){const g=S.g;if(!t){fresh();mood(.8,.95,.75);hang(.62)}else{mood(.8,.95,.75);hang(.62,t)}A.vs='go';A.sp=-1;setM('vote');sfx.amb(true)}
const CNT=.86;
function count(){if(mode!=='vote'||busy||A.vs!=='go')return;busy=true;A.vs='cnt';ui.vote();const T=seq(),dl=hitOf('count',.02)+spk();mood(.5,.9,.45,6);for(let i=0;i<4;i++){const t=.45+i*CNT;T.at(Math.max(0,t-(i<3?dl:hitOf('point',.02)+spk())),()=>i<3?sfx.count(i):sfx.point());T.at(t,()=>{ui.count(i);haptic(i<3?14:[40,20,40]);A.shake=Math.max(A.shake,i<3?.004+.002*i:.018);A.push=i<3?.015+.01*i:.06;if(i===3){mood(.95,1,.85,12);for(const j of S.g.al)MK[j].hot=0}})}T.at(.45+3*CNT+.95,()=>{busy=false;A.vs='pick';ui.vote()})}
function tie(){if(mode!=='vote'||busy||A.vs!=='pick')return;const g=S.g;again(g);save();sfx.swish();mood(.72,.95,.7);setM('talk');speak(.34)}
function pickMask(i){const g=S.g;if(mode!=='vote'||busy||A.vs!=='pick'||!g.al.includes(i))return;g.sl=i;g.ph='crack';save();sfx.pick();haptic(16);toCrack(i)}
// —— 掰开：按住，裂缝慢慢爬；放手就合回去 ——
function toCrack(i){mood(.42,1,.30,3);A.cr=0;A.hb=0;A.done=false;A.hold=false;A.who=-1;busy=true;for(const j of S.g.al)if(j!==i)go(j,{lit:.06},.4);setM('crack');go(i,{p:[0,0,FZ],s:1,lit:1},.62,EZ.io);const tk=A.tk;later(.62,()=>{if(tk===A.tk)busy=false})}
function wrongOne(){const g=S.g;if(mode!=='crack'||busy||A.hold)return;g.ph='vote';g.sl=-1;save();sfx.swish();mood(.8,.95,.75);hang(.62,.4);A.vs='pick';setM('vote')}
// —— 揭晓：全黑、全静半秒，面具炸成两半 ——
function burst(){const g=S.g,p=g.sl,spy=isSpy(g,p),tk=A.tk;busy=true;A.done=true;A.hold=false;ui.held(false);reveal(g);save();setM('show');sfx.hush();seq().tw(0,.06,k=>{V.fade=1-k});A.shake=0;const H=.62,q=hitOf('burst',.01)+spk();later(Math.max(0,H-q),()=>{if(tk===A.tk)sfx.burst(spy)});
 later(H,()=>{if(tk!==A.tk)return;V.fade=1;MK[p].on=false;split(p,1);A.ts=.30;seq().tw(.30,.50,k=>{A.ts=mix(.30,1,k)});A.shake=.045;wave([0,0,FZ],.034,.9,1.6);V.rad=calm.matches?0:.24;haptic([90,30,60]);sparks([0,.1,FZ+.1],46,4.2);boom3([0,.2,FZ],1);spy?ghostIn():dollIn()});
 later(H+(spy?.50:.95),()=>{if(tk===A.tk)ui.show(p,spy)});later(H+3.1,()=>{if(tk!==A.tk)return;busy=false;if(g.win)g.win==='c'?toWin():toLose();else ui.after(p,spy)})}
function boom3(p,x){lamp(0,[p[0],p[1]+.5,p[2]+1.2],[1,.68,.30],2.6*x,.8);seq().tw(0,.6,k=>{LA[0].i=2.6*x*(1-k)*(1-k)})}
// 鬼脸从里面冲出来：张嘴、停住、咧嘴笑
function ghostIn(){Object.assign(GH,{on:true,p:[0,-.05,FZ-.9],s:.9,yaw:0,pit:.12,jaw:0,eye:.2,t:0,k:1});mood(.55,1,.5,9);later(Math.max(0,.10-hitOf('ghost',.02)),()=>sfx.ghost());const x=calm.matches?.5:1;seq().tw(0,.26,k=>{const e=EZ.in2(k);GH.p[2]=mix(FZ-.9,FZ+1.15*x,e);GH.s=mix(.9,1.12,e)}).tw(.04,.20,k=>{GH.jaw=k;GH.eye=mix(.2,1.7,k)}).at(.26,()=>{A.shake=.05}).tw(.95,.55,k=>{const e=EZ.io(k);GH.p[2]=mix(FZ+1.15*x,FZ+.15,e);GH.s=mix(1.12,1,e);GH.jaw=mix(1,.34,e);GH.eye=mix(1.7,1.1,e);GH.pit=mix(.12,0,e)});embers([0,-.6,FZ],40)}
// 玉娃娃慢慢升上来，扁着嘴掉眼泪
function dollIn(){Object.assign(BB,{on:true,p:[0,-.9,FZ-.4],s:.9,yaw:0,pit:.1,cry:0,t:0,k:0});mood(.70,.8,.5,5);later(Math.max(0,.55-hitOf('wrong',.05)),()=>sfx.wrong());seq().tw(.05,.55,k=>{const e=EZ.back(k);BB.p=[0,mix(-.9,-.05,e),mix(FZ-.4,FZ+.1,e)];BB.k=clamp(k*2);BB.pit=mix(.1,0,k)}).tw(.45,.5,k=>{BB.cry=k})}
function afterShow(){const g=S.g;if(busy||mode!=='show'||g.win)return;again(g);save();sfx.swish();cutTo(()=>{ui.hide();enter()})}
// —— 大家赢 ——
function toWin(){cutTo(()=>{const g=S.g;ui.hide();fresh();busy=true;A.wt=0;mood(.95,1,1.05,7);hang(.12);setM('win');const tk=A.tk,q=hitOf('win',.56);later(Math.max(0,.62-q),()=>sfx.win());g.al.forEach((i,k)=>go(i,{lit:1},.55+.05*k));later(.47,()=>ui.win());later(.62,()=>{A.shake=.022;wave([0,0,0],.020,.9,1.6);gold(80);haptic([60,30,40]);for(const i of g.al){const s=slotP(i,g.n);go(i,{p:[s[0],s[1],.7],lit:1.25,s:1.05},.22,EZ.out3);later(.24,()=>go(i,{p:[s[0],s[1],.25],s:1},.5))}busy=false});later(4.6,()=>{if(tk===A.tk&&mode==='win')toOver2()})})}
function gold(n){for(let i=0;i<n;i++)emit({k:1,x:R(-3,3),y:R(1.6,4.4),z:R(.4,3.4),vx:R(-.25,.25),vy:R(-.3,0),vz:R(-.2,.2),g:.8,dr:1.1,w:R(-6,6),s:R(.02,.045),c:[1.5,.95,.35],L:R(1.8,3.6),fi:.1,fo:1,fl:-6})}
function sparks(p,n,v){for(let i=0;i<n;i++){const a=R(0,TAU),q=v*R(.3,1);emit({k:3,x:p[0],y:p[1],z:p[2],vx:Math.cos(a)*q,vy:Math.sin(a)*q+.6,vz:R(.2,1.4)*v*.4,g:4,dr:1.1,s:R(.008,.02),st:R(.5,1.1),c:[1.9,1.05,.35],L:R(.25,.8),fo:1,fl:-6})}}
function embers(p,n){for(let i=0;i<n;i++)emit({k:0,x:p[0]+R(-.8,.8),y:p[1]+R(-.5,.4),z:p[2]+R(-.4,.8),vx:R(-.2,.2),vy:R(.4,1.4),vz:R(-.1,.3),dr:.5,s:R(.008,.02),c:[2.2,.62,.16],a:.8,L:R(.8,2.2),fi:.1,fo:1.2,fl:-6})}
// —— 内鬼赢了：灯一盏一盏灭，剩下那一张自己裂开 ——
function toLose(){cutTo(()=>{const g=S.g,sp=spiesIn(g),ot=shuffle(g.al.filter(i=>!isSpy(g,i))),b=sp[0];ui.hide();fresh();busy=true;A.wt=0;A.ll=b;mood(.62,.95,.45,7);hang(.70);setM('lose');const tk=A.tk,T=seq();let t=.70;ot.forEach((i,k)=>{T.at(Math.max(0,t-hitOf('off',.01)),()=>sfx.off(k,ot.length));T.at(t,()=>{go(i,{lit:.05},.10);haptic(12);A.shake=Math.max(A.shake,.004)});t+=Math.max(.26,.52*Math.pow(.86,k))});t+=.30;
 T.at(t,()=>{sfx.strain(.5);for(const i of sp)if(i!==b)go(i,{lit:.4},.3);A.fc=1;tags();go(b,{p:[0,0,FZ],lit:1},.62,EZ.io);mood(.40,1,.25,4)});T.tw(t+.62,.95,k=>{MK[b].cr=k;MK[b].hot=.3+.7*k;sfx.strain(k);const j=k*k;MK[b].p[0]=.018*j*Math.sin(V.t*61);MK[b].p[1]=.014*j*Math.sin(V.t*53)});t+=1.57;T.at(t,()=>{sfx.hush();V.fade=0});t+=.45;const q=hitOf('burst',.01)+spk();T.at(t-q,()=>sfx.burst(true));
 T.at(t,()=>{V.fade=1;MK[b].on=false;split(b,1);A.ts=.30;seq().tw(.30,.50,k=>{A.ts=mix(.30,1,k)});A.shake=.05;wave([0,0,FZ],.034,.9,1.6);V.rad=calm.matches?0:.24;haptic([90,30,60]);sparks([0,.1,FZ+.1],46,4.2);boom3([0,.2,FZ],1);ghostIn()});later(t+.75,()=>{if(tk===A.tk){ui.lose();sfx.lose();haptic(30)}});later(t+1.2,()=>{busy=false;A.wt=0});later(t+5.2,()=>{if(tk===A.tk&&mode==='lose')toOver2()})})}
const toOver2=()=>{const g=S.g;g.ph='over';save();cutTo(()=>{ui.hide();toOver()})};
function toOver(){const g=S.g;fresh();mood(.72,.85,.75);setM('over');hang(.5);for(const i of g.al)MK[i].lit=.55}   // 名单：空位跟前面不一样大，重新排
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;   // low 手机横着拿：字在右边，面具在左边
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);for(const e of document.querySelectorAll('.who h2'))fit(e,22)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
const kick=(e,a,ms,o={})=>e.animate&&e.animate(a,{duration:ms,easing:'cubic-bezier(.2,.8,.3,1)',...o});
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const names2=l=>l.map(nameOf).join('、');
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const ui={
 hide(){$('stp').className='';$('cnt').className='';ui.held(false)},
 held(on){B.classList.toggle('held',!!on)},
 deal(){if(mode==='deal')VIEW.deal($('panel'),1)},peek(){if(mode==='peek'){$('panel').replaceChildren();VIEW.peek($('panel'));measure();tags();fits()}},
 talk(){if(mode==='talk'){VIEW.talk($('panel'),1);measure();tags();fits()}},
 vote(){if(mode==='vote'){const p=$('panel');if(A.vs==='cnt'){p.classList.add('mute');return}p.classList.remove('mute');p.replaceChildren();VIEW.vote(p);measure();tags()}},
 count(i){const e=$('cnt');pic(e.firstElementChild,['c3','c2','c1','pt'][i],['三','二','一','指！'][i]);e.className='';void e.offsetWidth;e.className='on'+(i===3?' last':'')},
 show(p,spy){const g=S.g;stamp(spy?'spy':'inn',spy?'内鬼！':'冤枉！',nameOf(p),spy?'他的词是「'+wordOf(g,p)+'」':'他是好人',spy?'w':'l')},
 after(){if(mode==='show'){$('stp').className='on still '+(isSpy(S.g,S.g.sl)?'w':'l');VIEW.show($('panel'));measure()}},
 win(){const g=S.g;stamp('win','大家赢','内鬼是'+names2(g.sy),g.sy.length>1?'全部揪出来了':'揪出来了','w')},
 lose(){const g=S.g;stamp('los','内鬼赢了','内鬼是'+names2(g.sy),'一直没有被发现','l')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
// 轮到谁：小字在上，名字很大
const who=(s,n,t)=>{const h=el('div','ph who');h.append(el('p','sm',s),el('h2',null,n),el('p',null,t));return h};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const endB=()=>btn('结束','',()=>{sfx.ui();goHome(true)});
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const s2=el('div','sp2');s2.setAttribute('role','group');s2.setAttribute('aria-label','几个内鬼');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;s2.hidden=S.n<7||showNm;[...s2.children].forEach((b,i)=>{if(!i)return;b.hidden=i>spyMax(S.n);b.setAttribute('aria-pressed',spyN(S.n,S.sp)===i)});st.textContent=two(S.n)+'个人开始';hang(.30);hero(A.hi<0?0:A.hi%S.n,true);measure()};
  ld.textContent='每人偷看一个词，只有内鬼的词不一样，他自己也不知道。轮流用一句话形容，再一起指出内鬼，掰开他的面具。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));s2.append(el('span','sl','内鬼'));for(const k of[1,2,3])s2.append(btn(two(k)+'个','',()=>{S.sp=k;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg,s2);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 deal(p,up){const g=S.g,i=g.i,last=i>=g.n-1;let h=p.firstElementChild;if(!up||!h||h.dataset.i!=='d'+i){p.replaceChildren();h=who('把手机交给',nameOf(i),'按住面具偷看你的词，放手就盖回去，别让别人看到。');h.dataset.i='d'+i;p.append(h,btn('','pri',nextDeal),el('p','cn',(i+1)+' / '+g.n));fits()}const b=p.children[1];b.textContent=A.seen?last?'记住了，大家一起开始':'记住了，传给下一个':'先按住面具看一看';b.classList.toggle('off',!A.seen);b.disabled=!A.seen},
 talk(p){const g=S.g;if(A.sp<0)return;p.replaceChildren(who('第'+CJK[g.rd-1]+'圈，轮到',nameOf(A.sp),'用一句话形容你的词，不能说出里面的字。'),btn(g.t>=g.al.length-1?'说完了，一起指':'说完了','pri',nextTalk),acts(btn('忘了自己的词','',toPeek),endB()))},
 peek(p){if(A.pw<0)p.append(head('谁忘了？','点自己的面具，其他人不要看。'),acts(btn('不看了','',()=>{if(busy)return;sfx.ui();setM('talk');speak(.3)})));else p.append(who('只给他看',nameOf(A.pw),'按住面具看你的词，一放手就盖回去。'),btn('看好了','pri',endPeek))},
 vote(p){if(A.vs==='pick')p.append(head('谁被指最多？','点他的面具。'),acts(btn('一样多，再说一圈','',tie)));else p.append(head('大家都说完了','数到「指！」，大家同时用手指一个人。'),btn('开始数','pri',count),acts(btn('再说一圈','',()=>{if(busy)return;const g=S.g;again(g);save();sfx.swish();mood(.72,.95,.7);setM('talk');speak(.34)}),endB()))},
 crack(p){p.append(who('把手机给',nameOf(S.g.sl),'自己按住面具，不要放手，直到它裂开。'),acts(btn('点错了，换人','',wrongOne)))},
 show(p){const g=S.g;if(!A.done||busy||g.win)return;const s=spiesIn(g).length,k=g.al.length-2*s;p.append(head(s>1?'还有'+two(s)+'个内鬼':'内鬼还在里面',k===1?'再指错一次，内鬼就赢。':'还可以指错'+two(k-1)+'次。'),btn('再说一圈','pri',afterShow))},
 over(p){const g=S.g,w=g.win==='c';p.append(head(w?'大家赢':'内鬼赢了',w?names2(g.sy)+(g.sy.length>1?'都被揪出来了':'被揪出来了'):names2(g.sy)+'骗过了大家',w?'':'bad'));const d=el('div','wds');for(const[k,t]of[[0,'大家的词'],[1,'内鬼的词']]){const c=el('p',k?'sy':'');c.append(el('span',null,t),el('b',null,g.wd[k]));d.append(c)}p.append(d);
  if(S.sn===g.n&&S.sc.some(v=>v>0)){const l=el('div','lst');S.sc.map((v,i)=>[i,v]).sort((a,b)=>b[1]-a[1]||a[0]-b[0]).forEach(([i,v],k)=>{const r=el('p',isSpy(g,i)?'hi':k===0?'wn':'');r.append(el('b',null,nameOf(i)),el('i',null,isSpy(g,i)?'内鬼':''),el('strong',null,v+' 分'));l.append(r)});l.onscroll=()=>more(l);p.append(l)}
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(true)})}
function homeSet(){const g=S.g;S.g=null;fresh();S.g=g;mood(.9,1,.95)}
const PLAY=['crack','show','win','lose'];
function setM(m){mode=m;B.dataset.m=m;if(m!=='vote')$('cnt').className='';if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.classList.remove('mute');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();tags();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 面具底下的名字：跟着面具走；点名字也等于点面具（键盘、读屏幕的人用） ——
const TG=Array.from({length:NMAX},(_,i)=>{const b=el('button','tg');b.type='button';b.onclick=()=>{audioOn();mode==='peek'?peekAt(i):pickMask(i)};b.append(el('b'),el('i'));$('tags').append(b);return b});
const gridM=()=>['talk','vote','win','over'].includes(mode)||mode==='peek'&&A.pw<0||mode==='lose'&&!A.fc;
function tags(){const g=S.g,on=!!g&&gridM(),pk=mode==='vote'&&A.vs==='pick'||mode==='peek'&&A.pw<0;$('tags').className=on?'on':'';if(!on)return;const o=orderOf(g);TG.forEach((b,i)=>{const u=i<g.n;b.hidden=!u;if(!u)return;const out=g.out.includes(i),spy=isSpy(g,i),sh=mode==='over'||mode==='win';txt(b.firstChild,nameOf(i));txt(b.lastChild,out||sh&&spy?spy?'内鬼':'好人':'');b.className='tg'+(out?' out':'')+(spy&&(out||sh)?' spy':'')+(mode==='talk'&&A.sp===i?' now':'')+(mode==='talk'&&!out&&o.indexOf(i)<g.t?' done':'');b.tabIndex=pk&&!out?0:-1;b.disabled=out||!pk})}
function tagsAt(){if(!gridM()||!S.g)return;const n=S.g.n,a=scr2([0,0,0]),b=scr2([SX,0,0]),w=Math.max(40,Math.min(150,b[0]-a[0]-4));for(let i=0;i<n;i++){const s=slotP(i,n),q=scr2([s[0],s[1]-.76,0]),e=TG[i],t='translate('+(q[0]-w/2).toFixed(1)+'px,'+q[1].toFixed(1)+'px)';if(e.at!==t){e.at=t;e.style.transform=t}if(e.w!==w){e.w=w;e.style.width=w.toFixed(1)+'px'}}}
// 手指点在哪一张面具上：一格一格的，点到那一格就算
function maskAt(x,y){const n=S.g.n;for(let i=0;i<n;i++){const s=slotP(i,n),a=scr2([s[0]-SX/2,s[1]+.80,0]),b=scr2([s[0]+SX/2,s[1]-1.10,0]);if(x>=a[0]&&x<=b[0]&&y>=a[1]&&y<=b[1])return i}return-1}
// —— 镜头 ——
const BX=[0,0,1,1];                                             // 面板以外的空位
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const focus=()=>mode==='home'||mode==='deal'||mode==='crack'||mode==='show'||mode==='peek'&&A.pw>=0||mode==='lose'&&!!A.fc;
function shotOf(){const W=G.cw,H=G.ch,w=wide(),t=V.t,q=calm.matches?0:1,sw=q*Math.sin(t*.23);
 if(focus()){const sh=mode==='show'||mode==='lose',b=sh?(low()?[W*.03,H*.05,W*.49,H*.96]:w?[W*.10,H*.30,W*.90,H*.98]:[W*.10,H*.30,W*.90,H*.80]):BX.slice(),z=mode==='crack'?.10*A.cr:0;if(mode==='home')return fitCam({el:.05+.03*q*Math.sin(t*.31),az:.16*q*Math.sin(t*.37),tgt:[0,0,FZ],fov:.60,pts:[[-.56,-.76,FZ],[.56,-.76,FZ],[-.56,.76,FZ],[.56,.76,FZ]],box:[BX[0]+6,BX[1]+6,BX[2]-6,BX[3]-4]});return fitCam({el:.03,az:.05*sw,tgt:[0,0,FZ],fov:.60,pts:sh?[[-.62,-.78,FZ],[.62,-.78,FZ],[-.62,.80,FZ],[.62,.80,FZ]]:[[-.60+z,-.86+z,FZ],[.60-z,-.86+z,FZ],[-.60+z,mode==='crack'?.84-z:1.12,FZ],[.60-z,mode==='crack'?.84-z:1.12,FZ]],box:[b[0]+6,b[1]+2,b[2]-6,b[3]-2]})}
 const g=GR,x=g.c*SX/2,y=g.r*SY/2,b=mode==='win'||mode==='lose'?(low()?[W*.02,H*.05,W*.49,H*.90]:w?[W*.03,H*.36,W*.97,H*.97]:[W*.02,H*.33,W*.98,H*.95]):[BX[0]+4,BX[1]+2,BX[2]-4,BX[3]-30];
 const u=(x-SX/2)*.9+.60,fr=mode==='talk'?[[-u,0,.95],[u,0,.95],[0,(g.r-1)/2*SY+.20+.80,.95]]:[];   // 轮到的那一张往前一步，也要放得下
 return fitCam({el:.02+.02*q*Math.sin(t*.17),az:.07*sw,tgt:[0,0,0],fov:.50,pts:[[-x,-y+.06,0],[x,-y+.06,0],[-x,y,0],[x,y,0],...fr],box:b})}
function camera(dt){const t=mode==='crack'?.42:mode==='show'?.30:mode==='deal'?.40:mode==='lose'?.5:mode==='home'?.3:.45;camTo(shotOf(),CM.k?t:0,dt);
 const am0=calm.matches?0:A.push;V.eye=V3.mix(V.eye,V.tgt,am0);A.push*=Math.exp(-dt*5);
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<200){A.di=.14;const f=focus()?FZ:0;emit({x:R(-3,3),y:R(-2.4,2.4),z:f+R(-1.5,2.4),vx:R(-.05,.05),vy:R(-.02,.08),vz:R(-.05,.05),k:0,s:R(.006,.014),c:[.95,.60,.26],a:.36*Math.min(1,V.amb*1.3),L:R(4,7),dr:.1,fi:1.5,fo:2,fl:-9})}}
// —— 每一格 ——
function maskStep(dt){const t=V.t,q=calm.matches?.3:1;for(let i=0;i<NMAX;i++){const m=MK[i];if(!m.on)continue;const sp=mode==='talk'&&A.sp===i?1:0,h=A.hold?.2:1;m.of=[.05*Math.sin(t*.8+i*1.9)*q*h+(sp?.10*Math.sin(t*2.1)*q:0),(sp?.05*Math.sin(t*4.2)*q:0),.018*Math.sin(t*.9+i*2.7)*q*h]}
 if(GH.on){GH.t+=dt;GH.yaw=.10*Math.sin(GH.t*1.3)*q}if(BB.on){BB.t+=dt;BB.yaw=.12*Math.sin(BB.t*2.2)*q}}
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if(mode==='win'||mode==='lose')A.wt+=dt;
 V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;const d=dt*A.ts;heroStep(dt);holdStep(dt);maskStep(dt);stepG(d);stepP(d);dustIdle(dt);camera(dt)}
let last=0;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','deal','talk','vote','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();tagsAt();pace(raw)}}
// —— 手指：按住面具；墙上点哪一张就是哪一张 ——
let pid=null,dnA=null;
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();const x=e.clientX,y=e.clientY;
 if(canHold()){if(pid===null&&press(x,y)){pid=e.pointerId;try{cv.setPointerCapture(pid)}catch(_){}}return}
 if(busy)return;if(mode==='win'&&A.wt>1.4||mode==='lose'&&A.wt>1.4){skipTo(toOver2);return}
 if(mode==='vote'&&A.vs==='pick'||mode==='peek'&&A.pw<0){const i=maskAt(x,y);if(i>=0&&S.g.al.includes(i))dnA={id:e.pointerId,i,x,y}}});
addEventListener('pointermove',e=>{if(e.pointerId===pid){A.fx=e.clientX;A.fy=e.clientY}});
const pup=(e,c)=>{if(e.pointerId===pid){pid=null;release()}if(dnA&&dnA.id===e.pointerId){const d=dnA;dnA=null;if(!c&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<24)mode==='peek'?peekAt(d.i):pickMask(d.i)}};addEventListener('pointerup',e=>pup(e));addEventListener('pointercancel',e=>pup(e,1));addEventListener('blur',()=>{pid=null;release()});
function skipTo(f){for(const q of RUN)q.kill();RUN.clear();A.tk++;f()}
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof NSnd!=='undefined'?new NSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();release();pid=null;$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：空格键按住面具
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(e.code!=='Space'||!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input,button,a'))return;if(!focus()||['show','lose','home'].includes(mode))return;e.preventDefault();if(!e.repeat&&pid===null){audioOn();if(press(innerWidth/2,innerHeight))pid='kb'}});
addEventListener('keyup',e=>{if(e.code==='Space'&&pid==='kb'){pid=null;release()}});
addEventListener('resize',()=>{resize();IN=insets();const o=GR.c;measure();gridSet();if(GR.c!==o)regrid();measure();fits();CM.k=null});
// 转手机：墙上的面具重新排
function regrid(){const n=S.g&&mode!=='home'?S.g.n:S.n;for(let i=0;i<n;i++){const m=MK[i];if(!m.on||m.p[2]>.99)continue;const s=slotP(i,n);go(i,{p:mode==='talk'&&A.sp===i?[s[0]*.90,s[1],.95]:s},0)}}
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：面具马上盖回去；数到一半的重新数
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){pid=null;dnA=null;release();if((mode==='deal'||mode==='peek')&&A.who>=0){LFT.set(0);liftAt(0);draw()}if(mode==='vote'&&A.vs==='cnt'){for(const q of RUN)q.kill();RUN.clear();A.tk++;busy=false;sfx.stop();$('cnt').className='';mood(.8,.95,.75);A.vs='go';ui.vote();A.away=true}save()}else if(A.away){A.away=false;toast('刚才离开了，重新数一次')}});
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){const g=S.g;S.g=null;fresh();gridSet();mode='home';for(let i=0;i<NMAX;i++)Object.assign(MK[i],{on:true,dead:i===1?1:0,p:slotP(i,NMAX),s:1,lift:i===2?.6:0,cr:i===3?.7:0,hot:i===3?1:0,lit:.6,yaw:0,pit:0,rol:0});V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,3,2],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,x:0,y:1,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});plateText('饺子');Object.assign(PL,{on:true,p:[0,0,FZ],k:1,s:1});Object.assign(GH,{on:true,p:[-1,0,FZ],s:.6,jaw:1,eye:1.5,k:1,t:0,yaw:0,pit:0});Object.assign(BB,{on:true,p:[1,0,FZ],s:.6,cry:1,k:1,t:0,yaw:0,pit:0});camTo(shotOf(),0);stepG(.02);draw();split(4,1);MK[4].on=false;chip(3,.5);stepG(.02);draw();fresh();S.g=g;mode='boot';V.ray=0;CM.k=null}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['c3','c2','c1','pt','spy','inn','win','los']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
