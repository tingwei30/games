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
// ===== 听你吼多大声。只在这支手机里量大小：不录音，不存声音，不传出去 =====
// VC.many：很多人一起吼，不看像不像一个人的声音
// VC.st：off 关着，ask 等他按「允许」，on 开着，bad 开不了（VC.err：no 不给用，none 没有麦克风，busy 别的程式在用，old 这个浏览器没有，mute 开了但是没有声音）
const VC={st:'off',err:'',db:-99,p:0,ck:0,lo:-42,hi:-5,nz:-99,mx:-99,rec:null,vo:0,many:0,ctx:null,ms:null,a:null,r:null,bf:null,bu:null,zt:0,id:0};
const dbOf=x=>x>1e-6?20*Math.log10(x):-120;
// 尺：这一场用多大的声音算满。第一次玩还不知道这支手机的麦克风多灵，先用 -9（拼命吼就到得了顶）；之后照听过的最大声来定，最严 -5，最松 -20。一场里面不改
const HI0=-9;function rulerOf(mx){return mx>-60?clamp(mx+.5,-20,-5):HI0}
// iPhone：平常是「只放声音」那一档（拨到静音也放得出来），那一档不准开麦克风。开之前换成「又放又录」，关掉马上换回来，喇叭才会回到大声
const asn=t=>{try{const a=navigator.audioSession;if(a&&a.type!==t)a.type=t}catch(e){}};
async function micOn(){micOff(1);const id=++VC.id;VC.st='ask';VC.err='';asn('play-and-record');const md=navigator.mediaDevices;if(!md||!md.getUserMedia){micOff();VC.st='bad';VC.err='old';return false}
 let ms=null;try{ms=await md.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}catch(e){if(e&&(e.name==='OverconstrainedError'||e.name==='TypeError'))try{ms=await md.getUserMedia({audio:true})}catch(q){e=q}if(!ms){if(id===VC.id){micOff();VC.st='bad';VC.err=e&&(e.name==='NotFoundError'||e.name==='DevicesNotFoundError')?'none':e&&(e.name==='NotReadableError'||e.name==='AbortError')?'busy':'no'}return false}}
 if(id!==VC.id){for(const t of ms.getTracks())t.stop();return false}
 try{const AC=window.AudioContext||window.webkitAudioContext,c=VC.ctx=new AC();if(c.state!=='running')c.resume().catch(()=>{});const s=c.createMediaStreamSource(ms),h1=c.createBiquadFilter(),h2=c.createBiquadFilter(),lp=c.createBiquadFilter(),a=c.createAnalyser(),r=c.createAnalyser(),z=c.createGain();
  h1.type=h2.type='highpass';h1.frequency.value=h2.frequency.value=350;h1.Q.value=.54;h2.Q.value=1.31;lp.type='lowpass';lp.frequency.value=6000;a.fftSize=r.fftSize=2048;z.gain.value=0;s.connect(h1);h1.connect(h2);h2.connect(lp);lp.connect(a);s.connect(r);a.connect(z);r.connect(z);z.connect(c.destination);
  Object.assign(VC,{ms,a,r,bf:new Float32Array(2048),bu:new Uint8Array(2048),db:-99,p:0,ck:0,nz:-99,zt:0,vo:0,st:'on',s});return true}catch(e){for(const t of ms.getTracks())t.stop();micOff();VC.st='bad';VC.err='old';return false}}
// k=1：马上又要开，先不要换档
function micOff(k){VC.id++;VC.rec=null;if(VC.ms)for(const t of VC.ms.getTracks())try{t.stop()}catch(e){}if(VC.ctx)try{VC.ctx.close().catch(()=>{})}catch(e){}Object.assign(VC,{ms:null,ctx:null,a:null,r:null,s:null,db:-99,p:0,ck:0});if(VC.st!=='bad')VC.st='off';if(!k)asn('playback')}
// 像不像人的声音：喊叫有固定的高低（一圈一圈重复），吹气没有。0 到 1
const AC4=new Float32Array(512);
function voiced(f){for(let i=0;i<512;i++){const j=i*4;AC4[i]=(f[j]+f[j+1]+f[j+2]+f[j+3])*.25}let e=0;for(let i=0;i<384;i++)e+=AC4[i]*AC4[i];if(e<1e-7)return 0;let b=0;for(let l=10;l<=110;l++){let c=0,q=0;for(let i=0;i<384;i++){const y=AC4[i+l];c+=AC4[i]*y;q+=y*y}c/=Math.sqrt(e*q)+1e-9;if(c>b)b=c}return ss(.28,.62,b)}
const wav=(an)=>{const f=VC.bf;if(an.getFloatTimeDomainData)an.getFloatTimeDomainData(f);else{an.getByteTimeDomainData(VC.bu);for(let i=0;i<2048;i++)f[i]=(VC.bu[i]-128)/128}return f};
// 每一格叫一次。只看最近 21 毫秒
function micTick(dt){if(VC.st!=='on'||!VC.a)return;if(VC.ctx.state!=='running'){VC.ctx.resume&&VC.ctx.resume().catch(()=>{});VC.zt+=dt;return}
 const n=1024;let f=wav(VC.r),pk=0,cl=0;for(let i=1024;i<2048;i++){const x=Math.abs(f[i]);if(x>pk)pk=x;if(x>.985)cl++}VC.zt=pk<1e-5?VC.zt+dt:0;
 f=wav(VC.a);let e=0;for(let i=1024;i<2048;i++)e+=f[i]*f[i];const d=dbOf(Math.sqrt(e/n));VC.db=d;VC.ck=cl/n;
 // 安静的时候有多吵：慢慢跟着最小声的走
 if(!VC.rec){VC.nz=VC.nz<-98?d:d<VC.nz?mix(VC.nz,d,.25):Math.min(-24,VC.nz+dt*3)}
 const lo=Math.max(VC.lo,Math.min(-26,VC.nz+6));VC.vo+=(voiced(f)-VC.vo)*(1-Math.exp(-dt/.09));VC.p=clamp((d-lo)/(VC.hi-lo))+Math.min(.10,VC.ck*.8);if(!VC.many)VC.p*=mix(.66,1,VC.vo);if(VC.rec)recAdd(VC.rec,dt,VC.p,d)}
// —— 三秒的账 ——
// t 量了多久，a 每 10 毫秒一格的力道
function recStart(T){VC.rec={T,t:0,a:[],pk:0,s8:0,db:-99,q:0,sm:0};return VC.rec}
function recAdd(r,dt,p,d){if(r.t>=r.T)return;dt=Math.min(dt,r.T-r.t);r.t+=dt;r.q+=dt*100;while(r.q>=1){r.q--;r.a.push(p)}r.s8+=(p-r.s8)*(1-Math.exp(-dt/.05));if(r.t>.1)r.pk=Math.max(r.pk,r.s8);r.db=Math.max(r.db,d);r.sm+=p*dt}
// 到现在为止有几成力（0 到 1，画面用：越来越亮）
const recNow=r=>r?clamp(r.sm/r.T/.82):0;
// 三秒平均 .55、最好的一秒 .25、最大那一下 .20，再走一条曲线：平常讲话一百多，用力喊五百，拼命吼八百以上
function recEnd(){const r=VC.rec;VC.rec=null;if(!r)return{v:0,m:0,b:0,k:0,db:-99};const n=Math.round(r.T*100),a=r.a.slice(0,n);while(a.length<n)a.push(0);let m=0,s=0,b=0;const w=100;for(let i=0;i<n;i++){m+=a[i];s+=a[i];if(i>=w)s-=a[i-w];if(i>=w-1)b=Math.max(b,s/w)}m/=n;const x=.55*m+.25*b+.20*r.pk;VC.mx=Math.max(VC.mx,r.db);return{v:Math.min(999,Math.round(999*Math.pow(clamp(x/1.05),2.2))),m,b,k:r.pk,db:r.db}}
// ===== 画面 1：底子（从「接元宝」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具、载模型 =====
// 坐标：x 向右，y 向上，z 朝镜头。地板 y=0，金狮坐在 (0,0,0)
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（爆开的光、两盏灯笼、面前那一盏） ——
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform vec2 uRg;uniform sampler2D uNz,uEv;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xz;if(d.y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.5+.5;}
vec3 env(vec3 d,float f){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;return textureLod(uEv,oc(d),min(log2(1.+f*50.),5.)).rgb*4.*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.3;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
vec2 sm(vec2 p){return textureLod(uNz,p,2.8).xy-.5;}
vec3 trs(vec3 p,vec3 w){return textureLod(uNz,p.yz,2.8).xyz*w.x+textureLod(uNz,p.zx,2.8).xyz*w.y+textureLod(uNz,p.xy,2.8).xyz*w.z-.5;}
uniform vec4 uHl,uSp;   // uHl：圆光多亮、转到哪里、四周背景多亮；uSp：一圈灯照哪里 xz、多大、有没有
vec3 hal(vec3 w,vec3 R,float ro){if(uHl.x<.004||R.z>-.03)return vec3(0.);float t=(-1.80-w.z)/R.z;if(t<=0.)return vec3(0.);float r=length(w.xy+R.xy*t-vec2(0.,2.95));return vec3(1.,.40,.085)*uHl.x*smoothstep(3.2+ro,2.5-ro,r)*(.30+1.0*smoothstep(1.2,2.3,r))*.95;}
float stg(vec3 w){vec2 q=(w.xy-vec2(-.18,2.42))/vec2(1.50,1.62);return mix(.30,1.16,exp(-dot(q,q)*1.05));}
float vis(vec3 w,float lo){return uSp.w<.5?1.:mix(lo,1.,smoothstep(uSp.z,uSp.z*.42,length(w.xz-uSp.xy)));}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
// 二十四盏琉璃灯照在东西上的颜色：在顶点上加起来，画的时候直接用
const LMV=`uniform vec4 uLm[24];uniform vec3 uLmC[24];vec3 lmp(vec3 w,vec3 N,vec3 E){vec3 R=reflect(normalize(w-E),N),o=vec3(0.);for(int i=0;i<24;i++){float k=uLm[i].w;if(k<=0.)continue;vec3 d=uLm[i].xyz-w;float r2=dot(d,d)+.04;d*=inversesqrt(r2);float s=max(dot(R,d),0.);s*=s;s*=s;s*=s;s*=s;o+=uLmC[i]*k*(max(dot(N,d)*.85+.15,0.)*.026+s*.85)/(r2+.22);}return o;}`;
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。像拍金条广告的摄影棚：几面大柔光、几条很细的灯，中间留黑，转塔的时候亮光会从金砖上滑过去。灯跟着人走
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是人站的这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5));}
vec3 env0(vec3 d,float f){float dn=-d.y,k=1.;vec3 gl=vec3(0.);if(dn>0.){k=mix(.70,.10,smoothstep(.0,.60,dn));gl=vec3(.050,.022,.0075)*smoothstep(-.05,.50,dn)*smoothstep(1.15,.35,dn);d.y=-d.y;}
 vec3 L=mix(vec3(.0135,.0060,.0026),vec3(.0045,.0032,.0030),smoothstep(0.,.50,d.y));
 L+=vec3(1.,.90,.72)*2.35*bx(d,-54.,34.,vec2(.22,.46),.05+f);
 L+=vec3(1.,.95,.84)*4.6*bx(d,58.,26.,vec2(.075,.62),.03+f);
 L+=vec3(1.,.78,.46)*.60*bx(d,12.,7.,vec2(.34,.050),.06+f);
 L+=vec3(1.,.72,.38)*1.25*bx(d,100.,24.,vec2(.18,.46),.06+f);
 L+=vec3(1.,.88,.66)*3.6*bx(d,-98.,22.,vec2(.09,.60),.04+f);
 L+=vec3(1.,.72,.38)*2.4*bx(d,-139.,20.,vec2(.085,.46),.04+f);
 L+=vec3(1.,.68,.32)*1.3*bx(d,-161.,22.,vec2(.055,.40),.04+f);
 L+=vec3(1.,.93,.78)*2.9*bx(d,160.,30.,vec2(.12,.56),.05+f);
 // 头顶一圈灯
 {vec3 c=normalize(vec3(-.04,.98,.10));float z=dot(d,c);if(z>.05){float r=length(d-c*z)/z;L+=vec3(1.,.90,.72)*1.45*smoothstep(.070+f,.022-f*.4,abs(r-.40))*(1./(1.+f*3.));}}
 // 水晶灯：两圈小灯泡，金子一转就闪一下
 for(int i=0;i<18;i++){float q=float(i),a=q*(q<7.?.8976:.5712)+.4,e=q<7.?.80:.42+.10*sin(q*2.7);vec3 c=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));float w=.030+f*.9;L+=vec3(1.,.86,.62)*13.*exp(-dot(d-c,d-c)/(w*w))*(.030*.030)/(w*w)*(.7+.6*fract(q*.618));}
 return L*k+gl;}
void main(){vec2 p=u*2.-1.;float y=1.-abs(p.x)-abs(p.y);if(y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=vec4(env0(normalize(vec3(p.x,y,p.y)),uF)*.25,1.);}`;
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.002||s.y<.002||s.x>.998||s.y>.998||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(S,.0020+.0030*(1.-nl),sf);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1+hal(w,R,ro))*so;
 c+=s.alb*(mix(vec3(.150,.048,.024),vec3(.120,.112,.122),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
 c+=uKeyC*nl*sh*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.5);
 return c+s.em;}`;
// 金子：四周的灯、主光、灯笼。角落里照到的是别的金子，不是黑，是暗暗的橘红。ao 遮蔽，sf 影子多糊
const GLD=`vec3 gO=vec3(0.);   // 往外是哪一边；0 = 四面都空
vec3 gold(vec3 N,vec3 V,vec3 w,vec3 S,vec3 F0,float ro,float ao,float sf){ro=clamp(ro,.07,.75);{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=nl>0.?shadow(S,.0010+.0018*(1.-nl),sf):0.;vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.,.80,.46)*(1.-ro),F0)-F0)*fr*.8;
 float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);vec3 dk=vec3(.050,.0150,.0022)*uAmb;if(dot(gO,gO)>.1){float k=dot(R,gO);so*=mix(.08,1.,smoothstep(-.35,.50,k));dk=dk*.55+env(R-gO*2.*min(k,0.),.34)*F0*mix(F0,vec3(.86,.72,.50),.45)*.29;}vec3 E=mix(dk,env(R,ro*.62),so);
 vec3 c=F*(E+(lan(w,R,ro)*2.1+hal(w,R,ro))*ao)+F*dif(w,N)*.20*ao;return c+uKeyC*nl*sh*F*(ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25)+.014)*mix(ao,1.,.35);}
// 太亮的地方压一压，留住金色，不要变成白的
vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),hb=smoothstep(.30,1.2,mx)*smoothstep(6.,3.,mx);c*=vec3(1.,mix(1.,.93,hb),mix(1.,.80,hb));return c/(1.+max(mx-1.4,0.)*.16);}
float hA(float y){return .5+.5*exp(-max(y,0.)*.5);}`;
const FS0=HEAD+`void main(){}`;
// —— 小东西：0 光点 1 金箔 2 烟 3 火花（顺着飞的方向拉长） 4 火团 5 光圈 ——
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;uniform vec2 uBy;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=aF.w>2.5&&aF.w<3.5?smoothstep(1.6,5.2,q.w):smoothstep(.35,1.3,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
 if(t>2.5&&t<3.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(S/q.w+1e-5),1.,11.);e.x*=st;e.y*=.55;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
 else if(t>5.5){e.y*=aG.z;k.z=q.x>0.?-1.:1.;}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5||t>3.5&&t<4.5)k.z=(aD.y+S*dot(e,uBy)+.01)/(S*.8*(abs(uBy.x)+abs(uBy.y))+.02);
 q.xy+=e*S*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5||t>5.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5){float s=k.y,an=atan(u.y,u.x),r=max(abs(u.x*.96+u.y*.22),abs(u.y*.90-u.x*.26))+.07*sin(an*3.+s*5.)+.05*sin(an*7.+s*9.),a=smoothstep(.80,.72,r)*c.a,q=u.x*cos(s*3.)+u.y*sin(s*3.),w=u.x*sin(s*2.3)-u.y*cos(s*2.3),g=abs(fract(q*.8+.22*sin(w*3.+s*4.)+s)-.5)*2.;o=vec4(c.rgb*(mix(vec3(.10,.050,.014),vec3(.78,.50,.17),g*g)+vec3(.55,.44,.24)*smoothstep(.80,1.,g))*a,a);}
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.42);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x)*.62;o=vec4(c.rgb*c.a*a,0.);}
 else if(t<4.5){float T=c.r;vec2 v=u*(1.+.25*T);float n=texture(uNz,v*.23+k.y+vec2(0.,T*.06)).w*.56+texture(uNz,v*.61-k.y*1.7).w*.30+texture(uNz,v*1.5+k.y*2.3).w*.14;float a=smoothstep(1.,.18,d)*smoothstep(.34,.58,n+.40*(1.-d)*(.40+T*.60)-.10)*c.a*smoothstep(0.,.6,k.z);float h=clamp(T*(1.18-.62*d)*(.16+1.62*smoothstep(.30,.72,n)),0.,1.25);vec3 e=vec3(3.5*h*h+.25*h,1.62*h*h*h,.50*pow(h,5.));o=vec4((e+vec3(.020,.015,.013)*(1.-T))*a,a*mix(.94,.86,T));}
 else if(t>5.5){float s=k.y,ca=cos(s),sa=sin(s);vec2 v=mat2(ca,sa,-sa,ca)*u;float r=max(max(abs(v.x*.92+v.y*.24),abs(v.y*1.06-v.x*.35)),abs(v.x*.72+v.y*.80)*1.02),n=texture(uNz,u*vec2(.35,.10)+s).w-.5,a=smoothstep(.98,.52,r+n*.22)*smoothstep(1.,.62,abs(u.y))*c.a,e=smoothstep(.0,.55,a)*smoothstep(1.02,.45,a)*smoothstep(-.35,.85,u.x*k.z);o=vec4((vec3(.0085,.0058,.0036)*(1.+2.*n)+c.rgb*e)*a,a);}
 else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
// —— 最后合成 ——
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB,uCk;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv,uCr;uniform vec2 uRc;uniform vec3 uRy;uniform float uDg;uniform vec4 uSw[6];uniform int uSn;vec2 qd=vec2(0.);
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.&&uSn<1)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa+qd;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
 float rim=0.;for(int i=0;i<uSn;i++){vec4 s=uSw[i];vec2 e=(u0-s.xy)*vec2(uAs,1.);float r=length(e)+1e-4;vec2 n=e/r;float w=s.z*.20+.016,j=vn(n*3.+vec2(float(i)*7.3,uT*.7))-.5,k=(r-s.z*(1.+.05*j))/w,g=exp(-k*k);float am=s.w*smoothstep(.10,.55,s.z);u-=n/vec2(uAs,1.)*am*k*g*.064;qd+=n/vec2(uAs,1.)*am*g*.0022;float q=(r-s.z*(1.+.05*j)-w*.42)/(.0022+.0065*s.z);float q2=q+2.6;rim+=s.w*(exp(-q*q)*(.45+.75*vn(n*9.+vec2(uT*2.,float(i)*3.)))-.30*exp(-q2*q2*.30)+g*.05);}
 float cb=0.,cd=0.,ct=0.;if(uCr.x>.002){float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.075*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
 if(uRad>.001){vec2 d=(u-uRc)*uRad*smoothstep(.16,.62,length((u-uRc)*vec2(uAs,1.)));float j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))),W=0.;c=vec3(0.);for(int i=0;i<14;i++){float f=(float(i)+j)/14.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;c=max(c+vec3(1.,.82,.56)*rim*.62*(.27+c),0.);if(uE1.z>.001)c+=uRy*rays(uE1);
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 if(uDg>.001){vec2 z=abs(u0-.5)*2.;float e=pow(max(z.x,z.y),3.)*.6+smoothstep(.75,1.5,length(z))*.7;c=mix(c,c*vec3(1.05,.34,.24)+vec3(.12,.006,.002),clamp(e*uDg,0.,1.)*.8);}
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=tm(c);{float y=max(c.r,max(c.g,c.b)),w=smoothstep(.02,.30,(c.r-c.b)/(y+.02))*step(c.b,c.g)*(1.-smoothstep(.04,.55,y));c*=mix(vec3(1.),vec3(1.05,.875,.70),w);}c=pow(c,vec3(1./2.2));
 c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*vec3(.20,.145,.075);c*=1.-.72*cd;c+=cb*vec3(.95,.80,.55)*.62*(1.-.5*c);
 c=mix(c,c*c*(3.-2.*c),.30);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
// 细纹：开机时算一次，R G B 高低起伏，A 云雾；四边接得起来
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

// 浮雕：把字和花纹的图变成 RG 斜度、B 高低、A 抹开的高低（凹下去的地方要暗一点）
const FRL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uG;void main(){vec3 r=vec3(0.);vec2 k=vec2(0.);float w=0.,b=0.,v=0.;for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){vec2 d=vec2(x,y);float g=exp(-dot(d,d)*uG),s=texture(uS,u+d*uP).r;r+=vec3(s*d,s)*g;w+=g;g=exp(-dot(d,d)*.09);s=texture(uS,u+d*uP*2.).r;b+=s*g;k+=s*d*g;v+=g;}
 r/=w;o=vec4(clamp((r.xy*uG*2.*4.*.72+k/v*.09*2.*4.*1.1)*.5+.5,0.,1.),r.z,b/v);}`;
function relief(src,w,h,sg,wrap,p){const s=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,s);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,gl.RGBA8,w,h);const f=fboT(t);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,w,h);gl.useProgram(p.p);bindT(p,'uS',0,s);gl.uniform2f(p.u.uP,1/w,1/h);gl.uniform1f(p.u.uG,.5/(sg*sg));quad();gl.deleteFramebuffer(f);gl.deleteTexture(s);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return t}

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
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
// —— 开机 ——
const SHW=1536,SHH=1536;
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
const HC=[0,2.95,-1.8],HR=2.45;                      // 后面那一面圆光：中心、半径（外面的火舌不算）
const GEMS=[[.018,.80,.235],[.030,.135,1.],[1.,.43,.035],[.92,.028,.020]];      // 翡翠绿、宝石蓝、琥珀、红宝石：光穿过去剩下的颜色
const LH={r:.116,y0:-.145,y1:-.365,pv:.18};          // 灯身：六角的半径、琉璃上下边、摇的时候绕着上面多高的一点
// 一张弯弯的面：P(u,v) 给位置，方向自己平均出来
function sheet(M,nu,nv,P,A){const p=[],N=[],w=nu+1;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){p.push(P(i/nu,j/nv));N.push([0,0,0])}const T=(a,b,c)=>{const x=V3.x(V3.sub(p[b],p[a]),V3.sub(p[c],p[a]));for(const k of[a,b,c])for(let d=0;d<3;d++)N[k][d]+=x[d]},I=[];
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*w+i;T(a,a+1,a+w);T(a+w,a+1,a+w+1);I.push(a,a+1,a+w,a+w,a+1,a+w+1)}const b=M.v.length/10;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const k=j*w+i,q=A?A(i/nu,j/nv):[0,0,0,1];M.vt(p[k],V3.nz(N[k]),q[0],q[1],q[2],q[3])}for(const i of I)M.i.push(b+i);return M}
// —— 圆光：一圈一圈的线脚，中间两圈浮雕（卷云、火焰），最外面一圈火舌。材质 0 素金 1 浮雕 3 火舌 ——
function haloMesh(n,tg){const M=new Mesh(),P=[[2.46,-.07,0,.5],[2.50,-.01,0,.7],[2.485,.070,0,1],[2.44,.092,0,1],[2.39,.080,0,1],[2.365,.028,0,.6],[2.350,.018,1,.8],[2.02,.018,1,.8],[2.005,.030,0,.6],[1.975,.078,0,1],[1.93,.094,0,1],[1.885,.078,0,1],[1.86,.028,0,.6],[1.845,.016,1,.8],[1.32,.016,1,.8],[1.30,.030,0,.6],[1.265,.075,0,1],[1.21,.080,0,1],[1.17,.030,0,.7],[1.10,.0,0,.5],[.02,0,0,.4]];
 M.add(new Mesh().lathe(P,n,{cr:.55}),M4.X(PI/2));
 // 一条火舌：先往一边鼓，尖上往另一边卷。a0 在哪个角度，L 多长，W 根部半宽，z0 前后，dt dr 从根部偏开多少，k 往哪一边
 const flame=(a0,L,W,z0,dt,dr,k,nu,nv,ao)=>{const S=Math.sin(a0),C=Math.cos(a0),cl=v=>[dt+k*L*(-.30*Math.sin(v*2.5)+.62*v*v*v),dr+L*(v-.10*v*v*v)];
  sheet(M,nu,nv,(u,v)=>{const s=(u*2-1)*k,c=cl(v),e=cl(v+.01),d=cl(Math.max(0,v-.01)),x=e[0]-d[0],y=e[1]-d[1],l=Math.hypot(x,y),w=W*Math.pow(1-v,.62)*(1+.38*Math.sin(Math.min(1,v*1.9)*PI))*s,t=c[0]+y/l*w,r=2.40+c[1]-x/l*w*mix(.2,1,Math.min(1,v*3));return[S*r+C*t,C*r-S*t,z0+.095*Math.sqrt(Math.max(0,1-s*s))*(1-.80*v)*Math.min(1,L*2.4)+.08*v*v]},(u,v)=>[(u*2-1),v,3,mix(ao,1,Math.min(1,v*1.8))])};
 const hi=tg>30;for(let l=0;l<2;l++)for(let k=0;k<tg;k++){const a0=(k+l*.5)/tg*TAU,b=(k+l)%2,L=(l?.56:.40)*(b?.76:1.06)*(1+.10*Math.sin(k*4.1+l*2)),W=TAU*2.42/tg*.56;flame(a0,L,W,l?-.055:.015,0,0,1,hi?6:4,hi?9:6,l?.35:.55);if(!l||hi)flame(a0,L*.52,W*.46,l?-.045:.030,W*.62,L*.10,-1,hi?4:2,hi?6:4,.6)}
 return M}
// 圆光的浮雕：一格 45 度，横着接得起来；上半是火焰纹（外圈），下半是卷云（内圈）
function haloCv(){const S=1024,c=document.createElement('canvas');c.width=c.height=S;const k=c.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,S,S);k.strokeStyle=k.fillStyle='#fff';k.lineCap='round';k.lineJoin='round';
 const wr=f=>{for(const o of[-S,0,S]){k.save();k.translate(o,0);f();k.restore()}},sp=(x,y,r,t,d,a0,w)=>{k.beginPath();for(let i=0;i<=60;i++){const q=i/60,a=a0+d*q*t*TAU,R=r*(1-q*.90);k[i?'lineTo':'moveTo'](x+Math.cos(a)*R,y+Math.sin(a)*R)}k.lineWidth=w;k.stroke()},
 cur=(w,...p)=>{k.lineWidth=w;k.beginPath();k.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=6)k.bezierCurveTo(...p.slice(i,i+6));k.stroke()};
 // 卷云：y 512..1024（内圈），一格两朵，一大一小，尾巴连过去
 const cl=(x,y,s,d)=>{const f=v=>x+v*s*d;sp(f(-62),y+18*s,62*s,1.65,d,d>0?PI:0,17*s);sp(f(62),y+18*s,62*s,1.65,-d,d>0?0:PI,17*s);sp(f(0),y-62*s,74*s,1.75,d,PI/2,19*s);cur(17*s,f(-124),y+18*s,f(-126),y+92*s,f(-60),y+112*s,f(0),y+92*s,f(60),y+112*s,f(126),y+92*s,f(124),y+18*s);cur(13*s,f(0),y+92*s,f(30),y+150*s,f(120),y+160*s,f(210),y+118*s,f(250),y+100*s,f(262),y+60*s,f(236),y+40*s);cur(9*s,f(24),y+118*s,f(80),y+190*s,f(170),y+196*s,f(262),y+150*s)};
 wr(()=>{cl(230,730,1.12,1);cl(742,792,1.02,-1);for(const[x,y,r]of[[486,622,40],[1000,640,46],[480,936,36],[960,952,30],[20,900,34]])sp(x,y,r,1.5,1,.6,12);
  for(let i=0;i<32;i++){k.beginPath();k.arc(i*32+16,1003,9,0,TAU);k.fill()}k.fillRect(0,524,S,7)});
 // 火焰：y 0..512（外圈），八朵往同一边卷的火，里面一条一条线
 const fl=(x,h,w)=>{const y0=500;for(const[s,lw]of[[1,17],[.62,12],[.30,10]]){const a=w*s,t=y0-h*(.36+.64*s),q=x+w*.62;k.lineWidth=lw;k.beginPath();k.moveTo(x-a,y0);k.bezierCurveTo(x-a*1.25,y0-h*.42*s,x-a*.10,y0-h*.52*s,q-w*.55*(1-s),t);k.bezierCurveTo(q+w*.10,t+h*.34*s,x+a*.62,t+h*.36*s,x+a*.96,y0-h*.26*s);k.quadraticCurveTo(x+a*1.04,y0-h*.10,x+a*.80,y0);k.stroke()}};
 wr(()=>{for(let i=0;i<4;i++){const x=128+i*256;fl(x-30,430-(i%2)*26,88);fl(x+100,250,44)}for(let i=0;i<4;i++)sp(i*256+4,150,42,1.5,1,1,13);k.fillRect(0,503,S,6)});
 return c}
// —— 盘龙金柱：底下莲花座，黑漆柱身，一条金龙绕上去。材质 0 金 5 黑漆 6 龙鳞 ——
function pillarMesh(q){const hi=q>1,n=hi?28:14,M=new Mesh().lathe([[.62,0,0,.5],[.64,.10,0,.8],[.60,.16,0,1],[.50,.20,0,.6],[.56,.30,0,1],[.58,.38,0,1],[.47,.50,0,.7],[.43,.56,0,.6],[.45,.60,0,1],[.40,.66,0,.6],[.365,.72,5,.7],[.355,7.6,5,1]],n,{f:(a,y)=>y>.18&&y<.52?1+.05*Math.abs(Math.cos(a*6)):1});
 const m=hi?150:64,TT=2.75,c=t=>{const a=t*TT*TAU+.9,r=.475+.075*Math.sin(t*TAU*4.6+1.)+(t>.93?(t-.93)*3.4:0);return[Math.sin(a)*r,.80+t*5.3+.12*Math.sin(t*TAU*4.6),Math.cos(a)*r]},C=Array.from({length:m+1},(_,i)=>c(i/m)),R0=t=>.030+.118*Math.pow(Math.sin(Math.min(1,t*2.5+.03)*PI/2),1.1)-(t>.9?(t-.9)*.35:0);
 M.add(tube(C,(t,a)=>R0(t),hi?12:7,m+1,6,(p,t)=>clamp(.45+.75*(Math.hypot(p[0],p[2])-.36)/.24)),M4.I());
 // 背上的鳍
 {const e=hi?m:m;for(let i=2;i<e-4;i++){const t=i/m,p=C[i],b=C[i+1],o=V3.nz([p[0],0,p[2]]),r=R0(t),h=r*.92+.055*(i%2?1:.35),z=V3.nz(V3.sub(b,p)),nn=V3.x(o,z),A=V3.add(p,o,r*.86),B=V3.add(b,o,r*.86),D=V3.add(p,V3.nz(V3.add(o,[0,.45,0])),h+r*.25);const a=M.vt(A,nn,0,0,0,.7),d=M.vt(B,nn,0,0,0,.7),f=M.vt(D,nn,0,0,0,1);M.i.push(a,d,f)}}
 // 龙头：朝外看，张着嘴
 {const p=c(1),a=Math.atan2(p[0],p[2]),H=M4.chain(M4.T(p[0],p[1]+.02,p[2]),M4.Y(a+.55),M4.X(.10)),el=(x,y,z,rx,ry,rz,r=0)=>M.add(ball(1,hi?12:8),M4.chain(H,M4.T(x,y,z),M4.X(r),M4.S(rx,ry,rz)));el(0,.03,.02,.135,.125,.17);el(0,.045,.20,.092,.058,.17,-.10);el(0,-.065,.16,.075,.032,.15,.32);for(const s of[-1,1]){el(s*.075,.115,.10,.036,.036,.036);el(s*.05,.085,.345,.034,.03,.034);M.add(tube(Array.from({length:7},(_,i)=>{const t=i/6;return[s*(.06+.10*t),.12+.17*t,-.02-.30*t+.10*t*t]}),t=>.024*(1-t*.85),5,7,0),H);M.add(tube(Array.from({length:8},(_,i)=>{const t=i/7;return[s*(.07+.17*t),.05-.05*t+.09*Math.sin(t*4),.32+.10*Math.sin(t*3)-.12*t]}),t=>.011*(1-t*.8),4,8,0),H)}
  for(let i=0;i<7;i++){const g=-1.3+i*.43;M.add(tube(Array.from({length:5},(_,j)=>{const t=j/4;return[Math.sin(g)*(.11+.12*t),.04+Math.cos(g)*(.10+.10*t),-.06-.26*t+.05*Math.sin(t*4+i)]}),t=>.036*(1-t*.9),4,5,0),H)}}
 return M}
// —— 琉璃宫灯。y=0 是灯的顶。材质 0 金 1 琉璃 2 流苏 3 链子 4 琉璃珠；v 通道：1 = 碎了以后还挂着的（顶盖、链子） ——
const hexP=(r,i,y)=>{const a=i*PI/3;return[Math.sin(a)*r,y,Math.cos(a)*r]};
function lampMesh(only){const M=new Mesh(),K=1,keep=(m,T,k,mt)=>{const b=M.v.length/10;M.add(m,T);for(let i=b;i<M.v.length/10;i++){M.v[i*10+7]=k;if(mt!=null)M.v[i*10+8]=mt}},
 hex=(P,k,m=0)=>{for(let s=0;s<6;s++)for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],A=hexP(a[0],s,a[1]),B=hexP(a[0],s+1,a[1]),C=hexP(b[0],s,b[1]),D=hexP(b[0],s+1,b[1]);const n=V3.nz(V3.x(V3.sub(B,A),V3.sub(C,A)));M.q(M.vt(A,n,0,k,m,a[2]??1),M.vt(B,n,0,k,m,a[2]??1),M.vt(C,n,0,k,m,b[2]??1),M.vt(D,n,0,k,m,b[2]??1))}};
 // 链子：两片交叉的细带
 for(const s of[0,1]){const x=s?.0085:0,z=s?0:.0085,n=[z?1:0,0,x?1:0],g=[];for(let i=0;i<=12;i++){const y=7*Math.pow(i/12,1.25);g.push(M.vt([-x,y,-z],n,-1,1,3,1),M.vt([x,y,z],n,1,1,3,1))}for(let i=0;i<24;i+=2)M.q(g[i],g[i+1],g[i+2],g[i+3])}
 keep(new Mesh().lathe([[.001,-.070,0,.5],[.034,-.066,0,.7],[.030,-.056,0,1],[.012,-.050,0,.6],[.010,-.044,0,.7],[.021,-.034,0,1],[.019,-.022,0,1],[.007,-.013,0,.9],[.012,-.006,0,1],[.001,.004,0,1]],10,{cr:.2}),M4.I(),1);
 if(only)return M;
 // 六角翘起来的顶（碎的时候一起碎）
 sheet(M,24,4,(u,v)=>{const a=u*TAU,s=u*6,f=Math.abs(s-Math.round(s))*2,c=1-f,hx=Math.cos(PI/6)/Math.cos((f<1?(1-f):0)*PI/6),r=mix(.030,.140,v)*mix(1,hx,clamp(v*1.6))*(1+.10*Math.pow(c,6)*v*v),y=-.062-.058*Math.pow(v,.62)+.020*Math.pow(c,5)*v*v*v;return[Math.sin(a)*r,y,Math.cos(a)*r]},(u,v)=>{const s=u*6;return[Math.abs(s-Math.round(s))*2,0,0,.75+.25*v]});
 hex([[.040,-.126,.3],[.112,-.128,.4],[.136,-.121,.8]].reverse(),0);
 for(let i=0;i<6;i++)keep(new Mesh().lathe([[.001,-.040,0,1],[.0085,-.030,0,1],[.0075,-.021,0,1],[.0016,-.014,0,1],[.0016,0,0,1]],5,{cr:-1}),M4.T(...hexP(.150,i,-.102)),0);
 // 上下两圈框、六根柱
 hex([[.108,-.127,.5],[.127,-.129],[.127,-.143],[.119,-.146],[.112,-.150,.6]].reverse(),0);hex([[.112,-.360,.6],[.119,-.364],[.129,-.368],[.129,-.384],[.106,-.392],[.060,-.404,.8],[.030,-.408,.6]].reverse(),0);
 for(let i=0;i<6;i++){const a=i*PI/3,o=[Math.sin(a),0,Math.cos(a)],t=[Math.cos(a),0,-Math.sin(a)],w=.0085,b=.0065,q=(s,y)=>[o[0]*(.1185-(s?b:0))+t[0]*s*w,y,o[2]*(.1185-(s?b:0))+t[2]*s*w];for(const s of[-1,1]){const n=V3.nz([o[0]*.8+t[0]*s*.6,0,o[2]*.8+t[2]*s*.6]),P=[q(0,-.148),q(s,-.148),q(0,-.362),q(s,-.362)].map(p=>M.vt(p,n,0,0,0,1));s>0?M.q(P[0],P[1],P[2],P[3]):M.q(P[1],P[0],P[3],P[2])}}
 // 琉璃六面：u 横 -1..1，ao 记第几面
 for(let i=0;i<6;i++){const a=(i+.5)*PI/3,n=[Math.sin(a),0,Math.cos(a)],A=hexP(LH.r-.003,i,LH.y0),B=hexP(LH.r-.003,i+1,LH.y0),C=hexP(LH.r-.003,i,LH.y1),D=hexP(LH.r-.003,i+1,LH.y1);M.q(M.vt(C,n,-1,0,1,i),M.vt(D,n,1,0,1,i),M.vt(A,n,-1,0,1,i),M.vt(B,n,1,0,1,i))}
 // 底下：一颗琉璃珠、金帽、流苏
 keep(new Mesh().lathe([[.004,-.452,4,1],[.017,-.443,4,1],[.021,-.430,4,1],[.017,-.417,4,1],[.004,-.408,4,1]],8,{cr:-1}),M4.I(),0);keep(new Mesh().lathe([[.018,-.474,0,.8],[.021,-.468,0,1],[.012,-.456,0,1],[.005,-.450,0,.8]],8,{cr:.2}),M4.I(),0);
 keep(new Mesh().lathe([[.020,-.620,2,.75],[.023,-.585,2,.9],[.019,-.520,2,1],[.015,-.474,2,.7]],10,{cr:-1}),M4.I(),0);return M}
// 碎掉的一盏：六面琉璃从中间往外裂成小块（有厚度），加上断开的金骨架。u 第几块、v 是不是断边、材质 0 金 1 琉璃 2 流苏。PCE：每一块的中心、多大、薄的那一边朝哪里
const PCE=[];function shardMesh(){const MG=new Mesh(),MA=new Mesh(),F=sdr(8831),J=a=>(F()-.5)*2*a,H=.5*(LH.y0-LH.y1),Y=(LH.y0+LH.y1)/2,W=LH.r*.5-.003;
 const piece=(P,n,th,m)=>{const M=m===1?MA:MG,id=PCE.length,k=P.length,c=P.reduce((s,p)=>V3.add(s,p,1/k),[0,0,0]);let r=0;for(const p of P)r=Math.max(r,V3.len(V3.sub(p,c)));PCE.push({c,r,n,m});const f=(q,s)=>V3.add(V3.sub(q,c),n,s*th*.5),t=k=>V3.nz(V3.add(V3.sub(P[k],c),n,0)),b=.10;
  for(const s of[1,-1]){const I=P.map((p,j)=>{const d=t(j);return M.vt(V3.add(f(p,s),d,-r*b),V3.nz(V3.add([n[0]*s,n[1]*s,n[2]*s],d,.10)),id,0,m,1)});for(let j=1;j<k-1;j++)s>0?M.i.push(I[0],I[j],I[j+1]):M.i.push(I[0],I[j+1],I[j]);
   for(let j=0;j<k;j++){const e=(j+1)%k,d=V3.nz(V3.add(t(j),t(e))),nn=V3.nz(V3.add([n[0]*s*.6,n[1]*s*.6,n[2]*s*.6],d)),a=M.vt(V3.add(f(P[j],s),t(j),-r*b),nn,id,.6,m,1),g=M.vt(V3.add(f(P[e],s),t(e),-r*b),nn,id,.6,m,1),h=M.vt(f(P[j],s*.35),d,id,1,m,1),i=M.vt(f(P[e],s*.35),d,id,1,m,1);M.q(a,g,h,i)}}};
 for(let i=0;i<6;i++){const a=(i+.5)*PI/3,n=[Math.sin(a),0,Math.cos(a)],t=[Math.cos(a),0,-Math.sin(a)],ap=(LH.r-.003)*Math.cos(PI/6),at=(x,y)=>[n[0]*ap+t[0]*x,Y+y,n[2]*ap+t[2]*x],cx=J(.020),cy=J(.035);
  // 边上取七点（四个角一定在里面），从中间一点往外裂；最里面留一小块
  const B=[[-W,-H],[W*J(.4),-H],[W,-H],[W,J(.05)],[W,H],[-W,H],[-W,J(.05)]],I=B.map(p=>{const k=.24+F()*.20;return[mix(cx,p[0],k),mix(cy,p[1],k)]});
  for(let j=0;j<7;j++){const e=(j+1)%7;piece([at(...I[j]),at(...B[j]),at(...B[e]),at(...I[e])],n,.015,1)}piece(I.map(p=>at(...p)),n,.015,1)}
 // 金骨架：柱子六根、上下框各三段、底座、流苏
 const bar=(p,q,w,d,m=0)=>{const z=V3.nz(V3.sub(q,p)),o=V3.nz([(p[0]+q[0])/2,0,(p[2]+q[2])/2]),x=V3.nz(V3.x(o,z));piece([V3.add(p,x,-w),V3.add(p,x,w),V3.add(q,x,w),V3.add(q,x,-w)],o,d,m)};
 for(const i of[0,1,3,4])bar(hexP(.118,i,-.150),hexP(.118,i,-.360),.0085,.014);for(const i of[0,2,4])bar(hexP(.124,i,-.376),hexP(.124,i+1,-.376),.011,.015);
 for(const i of[0,2,4])piece([hexP(.030,i,-.066),hexP(.030,i+2,-.066),hexP(.138,i+2,-.117),hexP(.138,i+1,-.117),hexP(.138,i,-.117)],V3.nz([Math.sin((i+1)*PI/3)*.5,.86,Math.cos((i+1)*PI/3)*.5]),.010,0);
 piece([[-.075,-.395,-.04],[.02,-.395,-.085],[.08,-.395,-.01],[.03,-.395,.075],[-.055,-.395,.06]],[0,1,0],.018,0);piece([[-.016,-.46,0],[.016,-.46,0],[.022,-.61,0],[-.022,-.61,0]],[0,0,1],.030,2);return[MG,MA]}
// —— 震塌的时候掉下来的：石头、金瓦、断梁。材质 7 石头 0 金 8 漆木 ——
function rockMesh(){const F=sdr(4417),M=new Mesh(),S=4,K={},PO=[1,3,4],hs=k=>K[k]||(K[k]=[F()-.5,F()-.5,F()-.5,F()]);
 // g 是方块上的格子（-S..S）；磨亮的那一面不动，只有断口那几面凹凸不平
 const pos=g=>{const n=hs(g.join()),q=g.map(x=>x/S);let b=0;for(let d=0;d<3;d++)if(Math.abs(g[d])===S&&!PO.includes(d*2+(g[d]>0?1:0)))b++;if(b)for(let d=0;d<3;d++){const fx=Math.abs(g[d])===S&&PO.includes(d*2+(g[d]>0?1:0));if(!fx){const s=Math.abs(g[d])===S;q[d]=q[d]*(s?.80-.10*b:1)+n[d]*(s?.42:.26)}}return q};
 for(let f=0;f<6;f++){const ax=f>>1,s=f&1?1:-1,u=(ax+1)%3,v=(ax+2)%3,po=PO.includes(f)?1:0,at=(i,j)=>{const g=[0,0,0];g[ax]=s*S;g[u]=i*2-S;g[v]=j*2-S;return{p:pos(g),e:i===0||j===0||i===S||j===S?1:0,g}};
  for(let i=0;i<S;i++)for(let j=0;j<S;j++){const P=[at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1)];for(const T of((i+j)&1?[[0,1,2],[2,1,3]]:[[0,1,3],[0,3,2]])){let[a,b,c]=T.map(k=>P[k]);let n=V3.nz(V3.x(V3.sub(b.p,a.p),V3.sub(c.p,a.p)));if(V3.dot(n,V3.add(V3.add(a.p,b.p),c.p))<0){[b,c]=[c,b];n=n.map(x=>-x)}M.i.push(...[a,b,c].map(q=>M.vt(q.p,n,q.e,po,7,1)))}}}return M}
function tileMesh(){const M=new Mesh();for(const r of[1,.84])sheet(M,8,2,(u,v)=>{const a=(r>.9?u:1-u)*PI-PI/2;return[Math.sin(a)*r*.55,Math.cos(a)*r*.55-.25,v*2-1]},()=>[0,0,0,r>.9?1:.6]);M.add(new Mesh().lathe([[.60,0,0,1],[.60,.10,0,1],[.50,.13,0,1],[.46,.08,0,.6],[.20,.08,0,.8],[.12,.16,0,1],[.001,.18,0,1]],12,{cr:.6}),M4.chain(M4.T(0,-.10,1),M4.X(PI/2)));return M}
function beamMesh(){const M=new Mesh(),F=sdr(93),e=[0,1].map(()=>Array.from({length:4},()=>F()*.34));M.box([-.30,-.30,-1.5],[.30,.30,1.5],8,.035);for(let i=0;i<M.v.length;i+=10){const z=M.v[i+2],n=[M.v[i+3],M.v[i+4],M.v[i+5]].map(Math.abs);if(Math.abs(z)>1.3)M.v[i+2]=z-Math.sign(z)*e[z>0?1:0][(M.v[i]>0?1:0)+(M.v[i+1]>0?2:0)];M.v[i+6]=n[2]>.6?9:(n[0]>n[1]?M.v[i+1]:M.v[i])/.30;M.v[i+7]=z/1.5}for(const z of[-1.02,1.02]){const b=M.v.length;M.box([-.335,-.335,z-.16],[.335,.335,z+.16],0,.03);for(let i=b;i<M.v.length;i+=10){const n=[M.v[i+3],M.v[i+4],M.v[i+5]].map(Math.abs);if(n[2]>.6)continue;M.v[i+6]=2+(n[0]>n[1]?M.v[i+1]:M.v[i])/.335;M.v[i+7]=(M.v[i+2]-z)/.16}}for(const z of[-1.21,-.83,.83,1.21])M.box([-.355,-.355,z-.03],[.355,.355,z+.03],0,.012);return M}
function chunkMesh(){const F=sdr(615),J=Array.from({length:24},()=>F()-.5),M=new Mesh().lathe([[.02,-.60,7,.7],[.35,-.62,7,.8],[.355,-.58,5,1],[.355,.58,5,1],[.35,.62,7,.8],[.02,.56,7,.7]],16,{cr:.6});for(let i=0;i<M.v.length;i+=10)if(Math.abs(M.v[i+1])>.55){const a=(Math.atan2(M.v[i],M.v[i+2])/TAU+1)%1*24;M.v[i+1]+=J[Math.floor(a)]*.22+J[(Math.floor(a*.5)+7)%24]*.14}
 const P=Array.from({length:29},(_,i)=>{const t=i/28,a=t*TAU*1.25+.4;return[Math.sin(a)*.45,-.56+t*1.14,Math.cos(a)*.45]});M.add(tube(P,t=>.118*Math.min(1,.55+Math.min(t,1-t)*6),8,29,6,(p,t)=>clamp(.45+.75*(Math.hypot(p[0],p[2])-.36)/.24)),M4.I());return M}
// 猫的模型还没到之前，先用几个圆的东西代替
function catToy(){const M=new Mesh(),e=(x,y,z,a,b,c,m=0,r=0)=>M.add(ball(1,18,m),M4.chain(M4.T(x,y,z),M4.X(r),M4.S(a,b,c)));e(0,.20,0,.19,.22,.19);e(0,.50,.05,.20,.175,.175);for(const s of[-1,1]){e(s*.12,.66,.04,.055,.10,.03,0);e(s*.075,.52,.205,.028,.038,.02,4);e(s*.09,.05,.15,.06,.045,.08)}e(0,.465,.215,.02,.014,.02,4);M.add(tube(Array.from({length:12},(_,i)=>{const t=i/11,a=t*3.2;return[.20*Math.cos(a)+.05,.05+.02*Math.sin(t*3),-.12+.22*Math.sin(a+.6)]}),t=>.036,8,12,0),M4.I());return M}

// —— 上色 ——
const INP=`in vec3 vL,vW,vN,vS,vG;in vec4 vC;flat in vec4 vF;out vec4 o;`,GF=`vec3(1.,.690,.262)`;
const GEM3=`vec3 gem(float c){return c<.5?vec3(${GEMS[0]}):c<1.5?vec3(${GEMS[1]}):c<2.5?vec3(${GEMS[2]}):vec3(${GEMS[3]});}
`.replace(/vec3\(([^)]+)\)/g,(m,a)=>'vec3('+a.split(',').map(v=>/\./.test(v)?v:v+'.').join(',')+')');
// 金狮（SH01 的顶点：位置、八面体方向、遮蔽 材质凹凸 金缝 鬃毛）
const VLI=f=>HEAD+(f?'':LMV)+`in vec3 aP;in vec2 aN;in vec4 aC;uniform mat4 uVP,uSM,uM;uniform vec3 uBmin,uBsz${f?'':',uCam'};uniform float uMane,uPuf,uT,uMG;uniform vec4 uMC,uPC;out vec3 vL,vW,vN,vS,vG;out vec4 vC;flat out float vM;
vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
void main(){vec3 p=uBmin+aP*uBsz,n=octd(aN);vL=p;float a=floor(aC.y*255.+.5),mt=floor(a/32.),w=aC.w;
 if(uMane!=0.&&w>0.){vec3 d=p-uMC.xyz;float an=atan(d.x,d.y);vec2 o=normalize(d.xy+vec2(0.,1e-4));float k=uMane*w*uMC.w*(1.+.35*sin(an*9.+uT*23.)*uMane+.22*sin(an*17.-uT*31.)*uMane),c=cos(k),s=sin(k),r=dot(d.xy,o),r1=r*(1.+uMG*uMane*w);p.xy=uMC.xy+o*c*r1;p.z=uMC.z+d.z-s*r1;float nr=dot(n.xy,o);vec2 nt=n.xy-o*nr;n=vec3(nt+o*(c*nr+s*n.z),-s*nr+c*n.z);}
 if(uPuf!=0.){vec3 d=p-uPC.xyz;p+=normalize(d+vec3(0.,.02,.05))*exp(-dot(d,d)/(uPC.w*uPC.w))*uPuf*vec3(1.,.55,1.);}
 vec4 q=uM*vec4(p,1.);vW=q.xyz;vN=mat3(uM)*n;vM=mt;vC=vec4(aC.x,(a-mt*32.-16.)/15.,aC.z,w);vec4 e=uSM*q;vS=e.xyz*.5+.5;vG=${f?'vec3(0.)':'lmp(vW,normalize(vN),uCam)'};gl_Position=uVP*q;}`;
const FLI=HEAD+ENV+SHD+GLD+`in vec3 vL,vW,vN,vS,vG;in vec4 vC;flat in float vM;out vec4 o;uniform vec4 uGw,uEye;uniform vec3 uThr,uGz;uniform vec2 uIr;
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);float cav=vC.y,cc=clamp(-cav,0.,1.),cx=clamp(cav,0.,1.),A=vC.x,m=vM;vec3 al=vec3(0.),em=vec3(0.),F0=${GF};float ro=.20;
 vec3 w3=abs(N);w3*=w3;w3*=w3;w3/=w3.x+w3.y+w3.z;vec3 f1=tri(vL*1.9,w3)-.5,f2=trs(vL*.55,w3);
 float me=1.,la=0.;
 if(m<1.5){N=normalize(N+(f2*.10+f1*.030)*(m<.5?1.-.86*smoothstep(.96,.998,N.y)*step(vL.y,.875):.5));
  if(m>.5)F0=vec3(.60,.35,.15);
  float pat=clamp(cc*1.15+.46*(1.-A)*(1.-A)+f1.z*.10,0.,1.);F0=mix(F0,F0*vec3(.30,.185,.10),pat);ro=mix(m<.5?.205:.30,.52,pat*.8);ro=mix(ro,.125,cx*.8)+f1.x*.05;}
 else if(m>2.5&&m<4.5){me=0.;la=1.;al=(m<3.5?vec3(.150,.0100,.0065):vec3(.62,.046,.030))*mix(1.,.30,clamp(cc*.8+.6*(1.-A)*(1.-A),0.,1.));N=normalize(N+f1*.05);}
 else if(m<2.5){me=0.;al=vec3(.93,.85,.68)*mix(vec3(1.),vec3(.60,.38,.20),clamp(cc+(1.-A)*.55,0.,1.));}
 else{vec3 e=vL-vec3(vL.x<0.?-uEye.x:uEye.x,uEye.yz),g=vec3(vL.x<0.?-uGz.x:uGz.x,uGz.yz);float k=acos(clamp(dot(normalize(e),g),-1.,1.)),pu=smoothstep(uIr.y+.02,uIr.y-.03,k),ir=smoothstep(uIr.x+.03,uIr.x-.03,k),rg=exp(-pow((k-uIr.x)/.05,2.));
  // 眼睛：金的眼白，琥珀的虹膜，黑的瞳孔；亮起来的时候虹膜像烧着
  F0=mix(F0,vec3(.42,.17,.030),ir);F0=mix(F0,vec3(.012,.006,.003),max(pu,rg*.8));ro=mix(.15,.07,ir);float fi=.65+.35*sin(atan(e.x-g.x*.23,e.y-g.y*.23)*22.);em=vec3(1.,.36,.045)*uGw.w*(ir*(1.-pu)*(.35+2.4*smoothstep(uIr.x,uIr.y,k)*fi)+.10*(1.-ir))*(1.-rg*.7);}
 vec3 c;if(me>.5)c=gold(N,V,vW,vS,F0,ro,A,1.5)*(1.+.35*cx);
 else if(la>.5){Sf s;s.alb=al;s.F0=vec3(.055);s.em=vec3(0.);s.N=N;s.ro=.20;s.ao=A;c=lit(s,vW,vS,1.5)*1.15+al*vec3(.34,.29,.25)*(.35+.65*max(dot(N,normalize(vec3(-.30,.55,.78))),0.))*A*(.5+.5*uAmb)+al*vG*1.3*A;F0=vec3(.05);}
 else{Sf s;s.alb=al;s.F0=vec3(.05);s.em=vec3(0.);s.N=N;s.ro=.17;s.ao=A;s.alb*=.72;s.ro=.10;s.F0=vec3(.085);c=lit(s,vW,vS,1.5)*1.25+al*vec3(.30,.240,.150)*(.25+.75*max(dot(N,normalize(vec3(-.30,.45,.84))),0.))*A*(.35+.65*A)*(.55+.45*uAmb);}
 c*=mix(1.,stg(vW),step(uSp.w,.5)*(me>.5?1.:.40));c+=F0*vG*A*(me>.5?1.:.5)*(.35+.65*(1.-cc));c*=vis(vW,.012);
 // 喉咙里的光：照得到牙齿、舌头、下巴；牙齿会透一点光
 if(uGw.z>.002){vec3 L=uThr-vW;float d2=dot(L,L);L*=inversesqrt(d2);float nl=max(dot(N,L)*.75+.25,0.),h=max(dot(N,normalize(V+L)),0.),in0=m>1.5&&m<4.5?1.:smoothstep(1.5,.55,sqrt(d2));vec3 k=vec3(1.,.40,.085)*uGw.z/(.10+d2)*(.30+.70*A)*in0;c+=k*(nl*(al*.62+F0*(me>.5?.34:0.))+F0*pow(h,24.)*.9);if(m>1.5&&m<2.5)c+=k*.13*vec3(1.,.55,.22)*(.4+1.2*pow(1.-max(dot(N,V),0.),2.));}
 if(m>2.5&&m<3.5||m>3.5&&vL.y>1.05){vec3 dd=vW-uThr-vec3(0.,.03,0.);dd.z=max(dd.z,0.)*.80;float q=length(dd*vec3(1.,1.08,1.)),tg=step(3.5,m),n=texture(uNz,vW.xy*.55+vec2(0.,-uT*.16)).w*.6+texture(uNz,vW.xy*1.4+vec2(uT*.07,-uT*.34)).w*.4,fi=.66+.72*smoothstep(.34,.66,n),z=min(uGw.z,1.35),h=z*exp(-q*q*mix(7.0,8.,tg))*mix(fi,1.,.3),k=z*exp(-q*q*mix(2.1,2.6,tg))*(.12+.88*A*A);c*=mix(1.,mix(.34,.70,tg),clamp(z*1.6,0.,1.));c+=vec3(1.,.150,.012)*k*k*mix(.85,.42,tg)+vec3(1.,.27,.030)*h*1.9+vec3(1.,.62,.20)*h*h*3.6;}
 // 裂开的金缝：烧红的金水，从胸口一路亮到喉咙
 float g=vC.z*uGw.y*smoothstep(uGw.x+.12,uGw.x-.12,vW.y);if(g>.002){float n=.75+.5*texture(uNz,vL.xy*.9+vec2(0.,-uT*.11)).w;g*=n;c=mix(c,c*.55,smoothstep(.02,.25,g));c+=vec3(1.,.20,.022)*g*g*3.4+vec3(1.,.55,.14)*pow(g,5.)*3.6;}
 if(uSp.w>.5&&vW.y<.868&&N.y>.6){vec2 q=(vW.xz-uSp.xy-vec2(.02,-.02))*vec2(1.,1.15);c*=1.-.80*exp(-pow(dot(q,q)*13.,1.6));}
 o=vec4(keep(c)*uDim+em*uDim,hA(vW.y));}`;
// 一般的东西：一份网格，很多份位置。aD 位置、大小；aE 转向；aF 随便用
const VPR=f=>HEAD+ROT+(f?'':LMV)+`in vec3 aP,aN;in vec4 aC,aD,aE,aF;uniform mat4 uVP,uSM;${f?'':'uniform vec3 uCam;'}out vec3 vL,vW,vN,vS,vG;out vec4 vC;flat out vec4 vF;void main(){vec3 s=aF.x>0.?vec3(1.,aF.x,aF.y):vec3(1.);vec3 p=aP*s;if(aF.z>.5&&aF.y>.5){float an=atan(aP.x,aP.z),ct=1.30+.13*sin(an*3.+aF.w)+.07*sin(an*7.+1.),r=length(aP.xz);if(aF.y<1.5){if(p.y<ct)p=p.y<.70||r>.42?vec3(0.,1.22,0.):vec3(p.x,ct,p.z);p.y-=1.30;}else if(p.y>ct)p=r>.42?vec3(0.,1.1,0.):vec3(p.x,ct,p.z);}vL=p*(aF.x>0.?aD.w:1.);vec3 w=aD.xyz+rot(aE,p*aD.w);vW=w;vN=rot(aE,aN/s);vC=aC;vF=aF;vec4 e=uSM*vec4(w,1.);vS=e.xyz*.5+.5;vG=${f?'vec3(0.)':'lmp(w,normalize(vN),uCam)'};gl_Position=uVP*vec4(w,1.);}`;
const FPR=HEAD+ENV+SHD+GLD+INP+`void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(!gl_FrontFacing&&vC.z<.5)N=dot(N,V)<0.?-N:N;float m=vC.z,A=vC.w;vec3 w3=abs(N);w3*=w3;w3/=w3.x+w3.y+w3.z;vec3 f1=tri(vL*1.3,w3)-.5,c,F0=${GF};float fg=exp(-max(length(vW-uCam)-10.,0.)*.13);
 if(m<.5){if(vC.x>.5){vec2 q=vec2(vC.x-2.,vC.y);float bx=max(abs(q.x)*2.1-1.1,abs(q.y)),dm=abs(q.x)*2.1+abs(q.y),g1=max(max(smoothstep(.07,.02,abs(bx-.74)),smoothstep(.07,.02,abs(dm-.52))),smoothstep(.10,.03,abs(dm-.12)));A*=1.-.62*g1;F0*=mix(vec3(1.),vec3(.42,.26,.14),g1);}N=normalize(N+trs(vL*.6,w3)*.10+f1*.03);c=gold(N,V,vW,vS,F0*mix(.55,1.,A),.22+f1.y*.08,A,1.5)+F0*vG*A;}
 else if(m>5.5&&m<6.5){ // 龙鳞：一片叠一片
  vec2 q=vec2(vC.x*16.,vC.y*13.);float r=floor(q.y);q.x+=.5*mod(r,2.);vec2 f=vec2(fract(q.x)-.5,fract(q.y));float d=length(vec2(f.x*1.05,f.y-.10)),e=smoothstep(.56,.40,d);vec3 T=normalize(cross(N,vec3(0.,1.,.01))),B=cross(N,T);float px=fwidth(q.x)+fwidth(q.y),k=smoothstep(1.4,.35,px);N=normalize(N+(T*f.x*1.3+B*(f.y-.35)*.9)*k);A*=mix(1.,.45+.55*e,k);c=gold(N,V,vW,vS,F0*mix(vec3(1.),vec3(.55,.38,.24),(1.-e)*k),.20,A,1.5)+F0*vG*A;}
 else if(m>4.5&&m<5.5){Sf s;s.alb=vec3(.010,.0065,.005);s.F0=vec3(.05);s.em=vec3(0.);s.N=N;s.ro=.14;s.ao=A;c=lit(s,vW,vS,1.5)+.10*vG;}
 else if(m>6.5&&m<7.5){ // 黑大理石：磨亮的面里有金丝、镶一圈金线，断口是粗的，边上崩了一圈
  vec3 f=tri(vL*.9,w3)-.5,f4=tri(vL*3.7,w3)-.5;float dn=f.x*.6+f4.y*.4,po=step(.5,vC.y),ch=smoothstep(.78,.93,vC.x+dn*.42)*po;po*=1.-ch;N=normalize(N+(f*.80+f4*.60)*mix(1.,.03,po));Sf s;
  float v=texture(uNz,vL.xy*.34+vL.z*.27+vF.w).w,vn1=smoothstep(.034,.004,abs(texture(uNz,(vL.yz+vL.x*.7)*.30+vF.w*.37).w-.5))+.6*smoothstep(.018,.003,abs(texture(uNz,(vL.xz-vL.y*.6)*.55+vF.w).w-.47));vn1=min(vn1,1.);
  float px=fwidth(vC.x)+1e-4,ln1=po*smoothstep(.045+px,.045-px*.2,abs(vC.x-.56))*step(px,.5),gd=max(ln1,vn1*(.18+.62*po));
  s.alb=mix(mix(vec3(.0085,.0070,.0058),vec3(.044,.034,.0245),clamp(v*1.8-.55+dn*1.0+ch*.45,0.,1.)),vec3(.0045,.0038,.0034),po);s.F0=mix(vec3(mix(.03,.055,po)),vec3(1.,.69,.28)*.92,gd);s.em=vec3(0.);s.N=N;s.ro=mix(mix(.58,.10,po),.22,ln1);s.ao=A*mix(1.,.55+.9*clamp(v+f.z,0.,1.),1.-po);c=lit(s,vW,vS,1.5)+(s.alb*2.4+s.F0*.30)*vG;}
 else if(m>7.5){ // 大梁：红黑漆，描金的边和菱花
  float au=abs(vC.x),v=vC.y*6.,d1=abs(au-.80)-.045,f=abs(fract(v)-.5),dm=abs(au*.62+f*1.25-.40)-.035,g=au>5.?0.:clamp(max(smoothstep(.03,-.01,d1),smoothstep(.035,-.01,dm)*step(au,.76)),0.,1.);float n=texture(uNz,vec2(vL.x+vL.y,vL.z*.12)*1.2).x;
  Sf s;s.alb=au>5.?vec3(.060,.030,.014)*(.5+n):mix(vec3(.030,.0050,.0030),vec3(.0075,.0035,.0025),step(au*.62+f*1.25,.40));s.F0=vec3(.045);s.em=vec3(0.);s.N=normalize(N+f1*.10);s.ro=au>5.?.6:.20;s.ao=A;c=lit(s,vW,vS,1.5)+s.alb*vG*2.;if(g>.01)c=mix(c,gold(N,V,vW,vS,F0,.26,A,1.5)+F0*vG*A,g);}
 else{Sf s;s.alb=vec3(.004);s.F0=vec3(.05);s.em=vec3(0.);s.N=N;s.ro=.08;s.ao=A;c=lit(s,vW,vS,1.5);}
 o=vec4(keep(c)*vis(vW,.012)*uDim*fg*mix(1.,uHl.z,step(.5,vF.z)),hA(vW.y));}`;
// 圆光：浮雕的金盘，慢慢转；亮起来的时候，火从花纹的缝里透出来
const VHA=HEAD+`in vec3 aP,aN;in vec4 aC;uniform mat4 uVP,uSM;uniform vec4 uHl,uHt;uniform vec3 uHc;out vec3 vL,vW,vN,vS,vG;out vec4 vC;flat out vec4 vF;void main(){float c=cos(uHl.y),s=sin(uHl.y);mat2 r=mat2(c,s,-s,c);vL=aP;vec3 w=vec3(r*aP.xy,aP.z);vN=vec3(r*aN.xy,aN.z);if(uHt.z!=0.){float a=cos(uHt.y),b=sin(uHt.y);mat2 t=mat2(a,b,-b,a);vec2 pv=vec2(0.,-2.2);w.xy=t*(w.xy-pv)+pv;vN.xy=t*vN.xy;w.y-=uHt.x;w.z-=(w.y+2.4)*.16*min(1.,uHt.x*2.);}w+=uHc;vW=w;vC=aC;vF=vec4(0.);vG=vec3(0.);vec4 e=uSM*vec4(w,1.);vS=e.xyz*.5+.5;gl_Position=uVP*vec4(w,1.);}`;
const FHA=HEAD+ENV+SHD+GLD+INP+`uniform sampler2D uZi;uniform vec4 uHt;void main(){if(vW.y<.0)discard;float bk=0.;if(uHt.z!=0.){float c0=cos(uHl.y),s0=sin(uHl.y);vec2 q=vec2(c0*vL.x-s0*vL.y,s0*vL.x+c0*vL.y);float zg=.20*(abs(fract(q.y*.62+.2)-.5)-.25)+.13*(abs(fract(q.y*1.7+.6)-.5)-.25)+.05*(abs(fract(q.y*4.3)-.5)-.25),d=q.x-.42-.17*q.y-zg*1.6;if(d*uHt.z<0.)discard;bk=exp(-abs(d)*11.)+.35*exp(-abs(d)*3.);vec2 e=q-vec2(-.55,1.15);float d2=abs(e.y-.42*e.x-.22*(abs(fract(e.x*1.9)-.5)-.25)-.07*(abs(fract(e.x*5.3)-.5)-.25));bk=max(bk,exp(-d2*26.)*step(q.x,.42+.17*q.y)*smoothstep(-2.6,-1.6,q.x));}vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float R=length(vL.xy),a=atan(vL.x,vL.y),m=vC.z,A=vC.w,g=uHl.x,cs=cos(uHl.y),sn=sin(uHl.y);vec3 F0=${GF};vec2 rd=vL.xy/max(R,1e-3);vec3 er=vec3(cs*rd.x-sn*rd.y,sn*rd.x+cs*rd.y,0.),et=vec3(er.y,-er.x,0.);float hot=0.,ro=.22;
 vec3 n1=textureLod(uNz,vL.xy*.55,1.).xyz-.5;N=normalize(N+n1*.10);
 if(m>.5&&m<1.5){float ou=step(1.95,R),v=ou>.5?(2.35-R)/.33*.48+.01:.515+(1.845-R)/.525*.48,k=ou>.5?.33/.48:.525/.48;vec2 q=vec2(a/6.2831853*8.,v),dx=dFdx(vL.xy),dy=dFdy(vL.xy);float px=sqrt(max(dot(dx,dx),dot(dy,dy)));vec4 z=textureLod(uZi,q,log2(max(px/k*1024.,1.)));vec2 s=z.xy*2.-1.;N=normalize(N-et*s.x*1.05-er*(-s.y)*1.05);float h=z.z;A*=mix(.42,1.,clamp(h*.6+z.w*.7,0.,1.));F0*=mix(vec3(.42,.28,.17),vec3(1.),smoothstep(.10,.62,h));ro=mix(.42,.17,smoothstep(.1,.7,h));hot=(1.-smoothstep(.05,.42,h))*(.045+2.6*z.w*z.w+.55*z.w);}
 else if(m>2.5){float e=abs(vC.x),v=vC.y,q=vC.x*2.35,f=fract(q)-.5,px=fwidth(q),k=smoothstep(.9,.2,px)*(1.-v*.5);N=normalize(N+et*f*1.5*k*step(e,.95));float gv=smoothstep(.30,.50,abs(f))*k;A*=mix(1.,.28,gv)*mix(1.,.40,smoothstep(.62,1.,e)*(1.-v*.6))*mix(.45,1.,smoothstep(0.,.45,v));F0*=mix(vec3(1.),vec3(.40,.24,.13),max(gv*.85,.7*smoothstep(.70,1.,e)))*mix(.62,1.,smoothstep(0.,.55,v));ro=.24;hot=(gv*.9+.5*smoothstep(.75,1.,e))*(1.-.85*v);}
 // 一圈小珠
 else if(R>1.88&&R<1.98){float n=96.,x=(fract(a/6.2831853*n)-.5)*6.2831853*1.93/n,y=R-1.93;vec2 d=vec2(x,y)/.050;float q=1.-dot(d,d);if(q>0.){N=normalize(et*d.x+er*d.y+vec3(0.,0.,sqrt(q)+.05));}else A*=.35;}
 vec3 c=gold(N,V,vW,vS,F0,ro,A,2.4)*uHl.z*mix(.20,.95,smoothstep(1.55,2.42,R))*mix(1.,.50,smoothstep(2.42,2.66,R));
 if(g>.003){vec2 p=vL.xy*.42;float t=uT*.34,f=texture(uNz,p*1.1+er.xy*(-t*.22)+n1.xy*.12).w*.6+texture(uNz,p*2.7-er.xy*t*.42).w*.4;f=smoothstep(.36,.66,f);float k=hot*g*(.50+.95*f);c+=vec3(1.,.180,.014)*k*1.45+vec3(1.,.50,.10)*k*k*1.5;c+=F0*vec3(1.,.40,.11)*g*.05*A;}
 if(bk>.003){float k=bk*uHt.w;c+=vec3(1.,.21,.020)*k*1.5+vec3(1.,.60,.18)*k*k*k*2.6;}
 o=vec4(keep(c)*uDim*uSp0(vW),hA(vW.y));}`.replace('uSp0(vW)','vis(vW,0.)');
// 宫灯
const VLN=HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE,aF;uniform mat4 uVP,uSM;out vec3 vL,vW,vN,vS,vG,vV;out vec4 vC;flat out vec4 vF;flat out vec3 vH;uniform vec3 uCam;uniform float uT;
void main(){vec3 p=aP*aD.w,n=aN;float k=1.;if(aF.x>1.5&&aC.y<.5)k=0.;float cx=cos(aE.x),sx=sin(aE.x),cz=cos(aE.y),sz=sin(aE.y);mat3 M=mat3(cx,sx,0.,-sx,cx,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cz,-sz,0.,sz,cz);vec3 pv=vec3(0.,${LH.pv},0.);
 float tw=aF.z+aE.x*.35;mat3 Y=mat3(cos(tw),0.,-sin(tw),0.,1.,0.,sin(tw),0.,cos(tw));mat3 R=M*Y;vec3 w=p;if(p.y<pv.y)w=M*(Y*p-pv)+pv;else R=mat3(1.);if(aF.w>0.){float y=max(p.y-pv.y,0.),e=smoothstep(7.2,0.,y)*aF.w;w.xz+=e*vec2(sin(y*1.55+uT*9.+aF.z*3.)+.45*sin(y*3.7+uT*15.+aF.z*7.),.7*sin(y*1.25+uT*7.3+aF.z*5.));}w=w*k+aD.xyz;vL=aP;vW=w;vN=R*n;vC=aC;vF=vec4(aE.z,aE.w,aF.y,aF.z);vH=aD.xyz;vV=transpose(R)*(w-uCam)/aD.w;vG=transpose(R)*vec3(0.,1.,0.);vec4 e=uSM*vec4(w,1.);vS=e.xyz*.5+.5;gl_Position=uVP*vec4(w,1.);}`;
const FLN=HEAD+ENV+SHD+GLD+GEM3+INP+`in vec3 vV;flat in vec3 vH;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
const float AP=${((LH.r-.003)*Math.cos(Math.PI/6)).toFixed(5)},HW=${((LH.r-.003)/2).toFixed(5)},YC=${((LH.y0+LH.y1)/2).toFixed(4)},HH=${((LH.y0-LH.y1)/2).toFixed(4)};
// 灯里面往外看：下一面墙在哪里
float hx(vec3 p,vec3 d,out vec3 n){float t=9.;n=vec3(0.,0.,1.);for(int i=0;i<6;i++){float a=(float(i)+.5)*1.0471976;vec3 m=vec3(sin(a),0.,cos(a));float k=dot(d,m);if(k>1e-3){float q=(AP-dot(p,m))/k;if(q<t){t=q;n=m;}}}return t;}
// 金花格：q 一面的横直位置，回 0..1 是不是金线。上面一条横档、中间一个开光
float lat(vec2 q,float px){float a=abs(q.x),y=q.y;float d=min(abs(y-HH*.62),abs(y+HH*.70))-.0032;d=min(d,max(abs(a-HW*.46)-.0026,HH*.62-y));d=min(d,max(abs(a-HW*.46)-.0026,y+HH*.70));vec2 b=abs(vec2(a,y+HH*.04))-vec2(HW*.80,HH*.575);float r=length(max(b+.018,0.))+min(max(b.x,b.y)+.018,0.)-.018;d=min(d,abs(r)-.0024);return smoothstep(px,-px,d);}
// 裂纹：从中间往外跑
float crk(vec2 q,float sd,float ck,float px){float o=0.;vec2 c=vec2(h2(vec2(sd,1.))-.5,h2(vec2(sd,2.))-.5)*.03;vec2 e=q-c;float r=length(e),a=atan(e.x,e.y);for(int i=0;i<9;i++){float f=float(i),b=(f+h2(vec2(sd,f+3.))*.8)*.698-3.1416,w=.10*sin(r*70.+f*3.)+.05*sin(r*190.+f*7.),d=abs(sin(clamp(a-b-w,-1.57,1.57)))*r;d+=step(1.57,abs(a-b-w))*9.;o=max(o,smoothstep(px+.0016,px*.3,d)*step(r,ck*(.05+.13*h2(vec2(f,sd+9.)))));}float k=abs(r-.034-.010*sin(a*5.+sd))-.0004;o=max(o,smoothstep(px+.0010,0.,k)*step(.45,ck)*step(.4,h2(vec2(floor(a*2.2),sd))));return o;}
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float m=vC.z,A=vC.w,lt=vF.x,sd=vF.w;vec3 F0=${GF},g=gem(vF.y),c;float fl=lt*(.90+.10*sin(uT*13.+sd*7.)+.06*sin(uT*29.+sd*3.));vec3 fire=vec3(1.,.72,.50);
 vec3 gl=mix(vec3(1.,.70,.40),g,.75)*fl;          // 自己的光照在自己的金骨架上
 if(m<.5){N=normalize(N+(textureLod(uNz,vL.xz*3.+vL.y*2.,1.).xyz-.5)*.12);c=gold(N,V,vW,vS,F0,.22,A,1.5);float d=length(vL.xz);c+=F0*gl*(.10+.55*smoothstep(-.10,-.13,vL.y)*step(vL.y,-.12))*max(.25,dot(normalize(vN),vec3(0.,vL.y>-.25?-1.:1.,0.)))*step(d,.2);}
 else if(m<1.5){int i=int(vC.w+.5);float a=(float(i)+.5)*1.0471976;vec3 n=vec3(sin(a),0.,cos(a)),t=vec3(cos(a),0.,-sin(a)),v=normalize(vV);if(dot(v,n)>0.){n=-n;}vec2 q=vec2(dot(vL,t),vL.y-YC);float px=max(fwidth(q.x),fwidth(q.y))*.75;
  vec2 bd=vec2(HW,HH)-abs(q);float be=smoothstep(.013,.002,min(bd.x,bd.y)),w1=textureLod(uNz,q*4.+sd,1.5).x-.5,w2=textureLod(uNz,q*4.+sd+.37,1.5).x-.5;
  vec3 nb=normalize(n+t*(w1*.30+sign(q.x)*be*.55*step(bd.x,bd.y))+vec3(0.,1.,0.)*(w2*.30+sign(q.y)*be*.55*step(bd.y,bd.x)));
  vec3 d=refract(v,nb,.66),r=normalize(mix(v,d,.45));float path=1./max(-dot(d,n),.25);
  vec3 fp=vec3(.0035*sin(uT*7.+sd*5.),-.258,.0035*sin(uT*9.+sd));float k=dot(r.xz,r.xz),tt=-dot(vL.xz-fp.xz,r.xz)/max(k,1e-3);vec3 cp=vL+r*tt;float yy=clamp(cp.y,-.292,-.226),dd=length(vec2(length(cp.xz-fp.xz),(cp.y-yy))),tp=smoothstep(-.232,-.285,cp.y),co=exp(-dd*dd/pow(mix(.0045,.0115,tp),2.)),ha=.00040/(dd*dd+.00055);
  vec3 bn;float tb=hx(vL-n*.001,r,bn);vec3 b=vL+r*tb;vec2 bq=vec2(dot(b,vec3(bn.z,0.,-bn.x)),b.y-YC);float ins=step(abs(bq.y),HH),bl=ins*(1.-lat(bq,.0016))*smoothstep(HW,HW-.006,abs(bq.x));
  float s0=.0118/(dot(vL-fp,vL-fp)+.0004);s0=s0*s0*s0*s0*.36;float s1=.0118/(dot(b-fp,b-fp)+.0004);s1=s1*s1*s1*s1*.36;float mk=.40+1.2*textureLod(uNz,q*2.2+sd*.7,1.).w;
  vec3 ab=pow(g,vec3(.60*path*(1.+1.1*be))),dp=pow(g,vec3(1.35));
  c=(ab*(s0*mk*1.15+ha*1.0+s1*bl*.55*mix(vec3(1.),g,.6))*fire*1.75+(mix(ab,vec3(1.),.35))*co*vec3(1.,.72,.38)*8.5)*fl;
  c+=ab*be*fire*fl*.85*smoothstep(.35,.95,abs(dot(nb,normalize(fp-vL))));                 // 斜边折过来的亮线
  c+=dp*(env(-N,.3)*.10+.010*uAmb);
  float lc=vF.z>0.?crk(q,sd+float(i)*3.7,vF.z,px):0.;c=c*(1.-.30*lc)+(ab*.5+.5)*lc*(fl*2.2+.25);
  float nv=max(dot(N,V),.03),fr=.045+.955*pow(1.-nv,5.);vec3 Nw=normalize(N+(vN-N)*0.),R=reflect(-V,normalize(Nw+vec3(w1,w2,w1)*.10));c+=fr*env(R,.03)*.9+uKeyC*ggx(max(dot(N,normalize(V+uKey)),0.),.10)*.010;
  float la=lat(q,px);if(la>.003){float h0=lat(q+vec2(.0016,0.),px)-lat(q-vec2(.0016,0.),px),h1=lat(q+vec2(0.,.0016),px)-lat(q-vec2(0.,.0016),px);vec3 tw=normalize(cross(vec3(0.,1.,0.),N)),Nl=normalize(N-tw*h0*.8-vec3(0.,1.,0.)*h1*.8);vec3 gc=gold(Nl,V,vW,vS,F0,.20,1.,1.5)+F0*gl*.16;c=mix(c,gc,la);}}
 else if(m<2.5){float st=.5+.5*sin(atan(vL.x,vL.z)*26.+vL.y*30.);Sf s;s.alb=vec3(.34,.175,.040)*(.35+.65*st);s.F0=vec3(.12,.08,.03);s.em=vec3(0.);s.N=normalize(N+vec3(st-.5,0.,.5-st)*.5);s.ro=.42;s.ao=A;c=lit(s,vW,vS,1.5)+s.alb*gl*.55*smoothstep(-.62,-.45,vL.y);}
 else if(m<3.5){float y=vL.y*36.,f=fract(y),odd=step(.5,fract(y*.5)),x=vC.x,q=mix(abs(x),abs(abs(x)-.62)*2.2+smoothstep(.25,.5,abs(f-.5))*0.,odd);if(q>.72+.2*odd)discard;N=normalize(N+vec3(x*.8,(f-.5)*1.2,x*.4));c=gold(N,V,vW,vS,F0*(.5+.5*smoothstep(.5,.25,abs(f-.5))),.24,1.,1.5)*exp(-max(vL.y-.6,0.)*.62);c+=F0*gl*.10*exp(-vL.y*5.);}
 else{float nv=max(dot(N,V),.03);c=g*(env(refract(-V,N,.66),.1)*.8+gl*.55+.05)+(.05+.95*pow(1.-nv,5.))*env(reflect(-V,N),.03);}
 float fg=exp(-max(vW.z-uCam.z+1.2,0.)*3.);o=vec4(keep(c)*uDim*vis(vW,0.),hA(vW.y));}`;
// 碎片：每一块在哪里、转到哪里，放在一张图里（一盏一行，一块两格）
const VSH=HEAD+ROT+`precision highp sampler2D;in vec3 aP,aN;in vec4 aC,aD;uniform sampler2D uPc;uniform mat4 uVP,uSM;out vec3 vL,vW,vN,vS,vG;out vec4 vC;flat out vec4 vF;void main(){int i=int(aC.x+.5)*2,r=int(aD.x+.5);vec4 a=texelFetch(uPc,ivec2(i,r),0),q=texelFetch(uPc,ivec2(i+1,r),0);float lt=length(q);q/=max(lt,.001);vec3 w=a.xyz+rot(q,aP*a.w);vL=aP;vW=w;vN=rot(q,aN);vC=aC;vF=vec4(aD.y,a.w,float(i)*.37+float(r)*1.7,clamp(lt-1.,0.,1.));vG=vec3(0.);vec4 e=uSM*vec4(w,1.);vS=e.xyz*.5+.5;gl_Position=a.w<=0.?vec4(2.,2.,2.,1.):uVP*vec4(w,1.);}`;
const FSH=HEAD+ENV+SHD+GLD+GEM3+INP+`uniform float uMul;void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 F0=${GF},c,g=gem(vF.x);float m=vC.z,e=vC.y;
 float L=vF.w,nr=mix(1.,smoothstep(.45,2.3,length(uCam-vW)),1.-L);
 if(m<.5)c=gold(N,V,vW,vS,F0*.85,.26,1.,1.5)*mix(.45,1.,L)+F0*.035*uAmb;
 else if(m>1.5){float s=.5+.5*sin(vL.x*900.);Sf f;f.alb=vec3(.34,.175,.040)*(.4+.6*s);f.F0=vec3(.10,.07,.03);f.em=vec3(0.);f.N=N;f.ro=.4;f.ao=1.;c=lit(f,vW,vS,1.5)*mix(.4,1.,L);}
 else if(uMul>.5){float nv=max(dot(N,V),.03);o=vec4(mix(vec3(1.),mix(pow(g,vec3(.50/max(nv,.4))),vec3(1.),.10)*(1.-.75*pow(1.-nv,4.)),mix(.17,1.,L)*nr),1.);return;}
 else{ // 厚琉璃：后面的东西透过来染成颜色（uMul 那一次先乘），光从背面穿过来，断边最亮，正面像镜子
  vec3 n=normalize(N+(textureLod(uNz,vL.xy*5.+vL.z*4.+vF.z,1.).xyz-.5)*mix(.10,.26,L));float nv=max(dot(n,V),.03),fr=.05+.95*pow(1.-nv,5.);vec3 T=refract(-V,n,.66),R=reflect(-V,n),T2=reflect(T,vec3(0.,1.,0.));vec3 ab=pow(g,vec3(mix(.95,.62,e)/max(nv,.45)));
  vec3 in0=env(T,.10)*.80+env(T2,.16)*.45+dif(vW,-n)*1.3+dif(vW,n)*.8+vec3(.030,.026,.022)*uAmb+hal(vW,T,.2)*.6;c=ab*in0*(.75+1.9*e)+g*(.018+.050*e)*uAmb;
  c*=1.15/(1.+max(c.r,max(c.g,c.b))*.95);c*=mix(.17,1.,L)*nr;
  c+=nr*mix(.35,1.,L)*min(fr*(env(R,.02)*1.25+hal(vW,R,.05)),vec3(1.6))+lan(vW,R,.06)*(.10+.5*fr)+lan(vW,T,.10)*ab*.45;c+=uKeyC*shadow(vS,.002,1.5)*(ggx(max(dot(n,normalize(V+uKey)),0.),.12)*.030+ab*.10*max(dot(-n,uKey),0.));}
 o=vec4(keep(c)*uDim,hA(vW.y));}`;
// 地板：黑色大理石，磨得像镜子；细细的金缝，一圈镶金
const VT=HEAD+`in vec3 aP;uniform mat4 uVP,uSM;out vec3 vW,vS;void main(){vW=aP;vec4 s=uSM*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
// 小猫头上那一道光柱（后面和地板都要画，才不会断掉）
const CONE=`vec3 cone(vec3 e0,vec3 d,vec4 sp,float t){if(sp.w<.5)return vec3(0.);float tk=(sp.y-e0.z)/min(d.z,-.02),h=e0.y+d.y*tk-.85,x=e0.x+d.x*tk-sp.x,w=mix(.92,.10,clamp(h/5.2,0.,1.)),e=abs(x)/w,m=.60+.55*vn(vec2(x*1.5+3.,h*.55-t*.06))+.30*vn(vec2(x*4.+t*.05,h*1.5-t*.11));return vec3(.105,.062,.026)*(exp(-e*e*3.)*.62+smoothstep(1.02,.84,e)*.12)*m*smoothstep(-.10,.55,h)*(.30+.70*smoothstep(0.,5.,h))*sp.z*.45;}
`;
const FT=HEAD+ENV+SHD+(ENV.includes('float vn(')?'':NOI)+CONE+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRef;uniform vec2 uRes;uniform float uFl;
vec2 vein(vec2 p,float k){vec4 a=texture(uNz,p*.31+k);vec2 q=p+(a.xy-.5)*1.05+(texture(uNz,p*1.3-k).xy-.5)*.16;return vec2(abs(texture(uNz,q*.43+k*1.7).w-.5),smoothstep(.46,.68,texture(uNz,p*.47+k*.7+.31).w));}
float vl(vec2 v,float w){return smoothstep(w,w*.12,v.x)*v.y;}float ln(float d,float w,float e){return clamp((w-abs(d))/e+.5,0.,1.);}
void main(){vec3 V=normalize(uCam-vW),N=vec3(0.,1.,0.);float R=length(vW.xz);vec2 p=vW.xz*.060;vec4 n1=texture(uNz,p*1.7),n2=texture(uNz,p*9.);N=normalize(N+vec3((n1.x-.5)*.007+(n2.x-.5)*.004,0.,(n1.y-.5)*.007+(n2.y-.5)*.004));
 vec2 v=vein(p,.13);float v0=vl(v,.030),v1=vl(v,.0095)*.8,v3=vl(vein(p*1.3+.9,.31),.008);
 // 石板的缝：镶一条很细的铜
 vec2 ex=max(vec2(fwidth(vW.x),fwidth(vW.z)),1e-4),gd=abs(fract(vec2(vW.x/2.6+.5,(vW.z-.2)/2.6))-.5)*2.6;float sm0=max(ln(gd.x-1.3,.0055,ex.x),ln(gd.y-1.3,.0055,ex.y))*smoothstep(.10,.02,max(ex.x,ex.y));sm0=0.;float gx=abs(abs(fract(vW.x/2.6)-.5)-.0)*2.6,gz=abs(fract((vW.z-.3)/2.6)-.5)*2.6;sm0=max(ln(gx,.006,ex.x)*smoothstep(.12,.02,ex.x),ln(gz,.006,ex.y)*smoothstep(.12,.02,ex.y))*step(2.62,R);
 float px=max(fwidth(R),1e-4),an=atan(vW.x,vW.z)/6.2831853,mt=max(ln(R-2.62,.013,px),ln(R-2.30,.013,px));if(R>2.3&&R<2.62){float n=36.,x=(fract(an*n)-.5)*6.2831853*R/n,y=R-2.46,d=abs(x)*.80+abs(y)*1.25-.115;mt=max(mt,max(ln(d,.006,px),smoothstep(px,-px,d+.055)));float q=length(vec2((fract(an*n+.5)-.5)*6.2831853*R/n,y))-.020;mt=max(mt,smoothstep(px,-px,q));}mt=max(mt*smoothstep(.09,.02,px),sm0*.45);
 float bx=length(max(abs(vW.xz)-vec2(1.30,1.10),0.))-.24,A=mix(.18,1.,smoothstep(-.02,.75,bx));
 vec3 alb=vec3(.0046,.0041,.0041)*(.6+.9*n1.w)+vec3(.0110,.0058,.0024)*v0*(.4+.9*n2.w)+vec3(.026,.021,.017)*v3;float vg=min(v1*(.30+1.1*n2.x),1.);vec3 F0=vec3(.040)+vec3(.80,.52,.19)*vg;float ro=.070+.05*(n1.z-.5)+.09*v1;
 alb=mix(alb,vec3(.004,.002,.0005),mt);F0=mix(F0,vec3(1.,.70,.29)*.85,mt);ro=mix(ro,.24+.1*(n2.z-.5),mt);
 float nv=max(dot(N,V),.03),nl=uKey.y,sh=shadow(vS,.0012,2.4);vec3 H=normalize(V+uKey),Rv=reflect(-V,N);vec3 F=F0+(max(mix(vec3(1.),vec3(1.,.74,.36),mt)*(1.-ro),F0)-F0)*pow(1.-nv,5.)*mix(1.,.6,mt);F*=mix(1.,.62,mt);
 vec3 E=vec3(0.);float gm=max(mt,vg*.2);if(gm>.002)E=env(Rv,ro*.7)*.75*gm;
 {vec2 k0=gl_FragCoord.xy/uRes+N.xz*vec2(.9,-.7),tx=1./vec2(textureSize(uRef,0));float a0=textureLod(uRef,k0,1.).a,h=a0>.5?-2.*log(max(a0*2.-1.,.02)):2.,lv=clamp(-.5+h*.50,0.,2.4)+1.2*mt;vec2 w=tx*(1.+1.7*lv);vec4 r=textureLod(uRef,k0,lv)*.28;for(int i=0;i<6;i++){float g=float(i)*1.0472+.4;r+=textureLod(uRef,k0+vec2(cos(g),sin(g))*w,lv)*.12;}float cv=smoothstep(.04,.50,r.a);E=mix(E+r.rgb*1.5,r.rgb*(.60+.40*exp(-h*.16)),cv);}
 float pool=exp(-R*R*.030);vec3 c=F*E*mix(A,1.,.55)*1.35+alb*(vec3(.30,.25,.20)*uAmb*(.35+pool)+dif(vW,N)*1.8)*A;c+=uKeyC*nl*sh*(alb*.40+vec3(.0016,.0011,.0007)*pool+F*ggx(max(dot(N,H),0.),max(ro,.10))*.18)*mix(A,1.,.5);
 c+=vec3(1.,.42,.10)*uHl.x*.020*exp(-pow((R-2.0)/1.6,2.))*mt*4.;
 if(uFl>.001){float fr=uFl*7.5,a=an*9.+.31+1.5*(texture(uNz,vec2(.13,R*.085)).x-.5),id=floor(a),o1=.62*(texture(uNz,vec2(id*.173+.05,R*.12)).x-.5)+.16*(texture(uNz,vec2(id*.31,R*.47)).y-.5),d=abs(fract(a)-.5-o1)/9.*6.2831853*R,ln1=fr*(.55+.45*fract(id*.618+.2)),w=.034*max(1.-R/ln1,0.)+.0035,b=max(abs(vW.x)-1.55,abs(vW.z)-1.35),on=step(R,ln1)*smoothstep(0.,.05,b);c=mix(c,c*.25,smoothstep(w*2.6,w,d)*on);float gw=exp(-d*8.)*on*(1.-R/ln1);c+=vec3(1.,.22,.024)*gw*.42+vec3(1.,.52,.15)*smoothstep(w,w*.25,d)*on*1.1*(1.-.6*R/ln1);}
 c*=smoothstep(26.,9.,R)*vis(vW,.0);o=vec4(c*uDim+cone(uCam,-V,uSp,uT),1.);}`;
// 后面：黑的大殿，远远一点暖，几道斜斜的光柱
const FBG=HEAD+NOI+CONE+`in vec2 u;out vec4 o;uniform mat4 uIV;uniform vec3 uCam;uniform float uK,uT,uFl;uniform vec4 uHl,uSp;void main(){vec4 p=uIV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam);float t=(-16.-uCam.z)/min(d.z,-.02);vec2 q=uCam.xy+d.xy*t;vec3 c=vec3(.0052,.0030,.0019)*exp(-max(q.y,0.)*.16)+vec3(.020,.0085,.0030)*exp(-dot((q-vec2(0.,2.2))*vec2(.10,.17),(q-vec2(0.,2.2))*vec2(.10,.17)))*(.55+2.2*uHl.x);
 // 远远的一排金格子门，很暗
 {vec2 g=vec2(abs(fract(q.x/2.4)-.5)*2.4,q.y);float fr=smoothstep(.16,.10,g.x)+smoothstep(.06,.02,abs(fract(q.y/3.1)-.5)*3.1)*.6;vec2 l=abs(fract(q*vec2(2.6,2.6)+vec2(0.,floor(q.x*2.6)*.5))-.5);float la=smoothstep(.10,.04,abs(l.x-l.y));c+=vec3(.030,.0135,.0042)*(fr*.9+la*.26)*exp(-abs(q.x)*.055)*smoothstep(9.5,2.,q.y)*step(0.,q.y)*(.35+1.3*uHl.x);}
 float b=0.;for(int i=0;i<4;i++){float f=float(i),s=mod(f,2.)*2.-1.,x=(q.x-s*(3.2+f*1.1))+s*(q.y-9.)*(.30+.05*f),w=.42+.13*f+.05*max(9.-q.y,0.);b+=exp(-x*x/(w*w))*(.62+.38*vn(vec2(x*2.2+f*7.,q.y*.25-uT*.05)))*smoothstep(-2.,7.,q.y)*(.7+.3*sin(uT*.21+f*2.));}
 c+=vec3(.050,.032,.0165)*b*(.55+.6*uHl.x);
 if(uFl>.01){float s=0.;for(int i=0;i<5;i++){float f=float(i),x=(f-2.)*3.1+1.3*sin(f*2.3),w=.16+.09*f*.5+.045*max(12.-q.y,0.)*.5;float e=(q.x-x)/w;s+=exp(-e*e)*(.35+.95*vn(vec2(q.x*2.6+f*9.,q.y*.75+uT*(4.2+f*.5))))*smoothstep(-1.,5.,q.y);}c+=vec3(.060,.040,.0235)*s*min(uFl*3.,1.);}c*=uK;
 c+=cone(uCam,d,uSp,uT);
 o=vec4(c,0.);}`;
const FS1=HEAD+`void main(){}`;
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
const inv4=m=>{const o=new Float32Array(16),a=m,b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]],d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
 o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o};
// ——— 给 4-game.js、5-ui.js 用的（说明在 设计.md 的「画面接口」） ———
const LI={on:true,p:[0,0,0],s:1,yaw:0,pit:0,rol:0,mo:0,br:0,th:0,ey:.3,mn:0,sh:0,puf:0,m:[0,1.85,1.06]},KT={on:false,p:[0,.85,.3],s:1,mo:0,yaw:0,rol:0,g:0,sq:0};
const HANG=Array.from({length:24},()=>[0,9,0]),LM=HANG.map((_,i)=>({on:true,st:0,ck:0,sw:[0,0],lt:1,c:i%4,s:1})),SW=[],HALO={gl:0,sp:0},FALL={on:false,t:0};   // FALL：整座殿塌下来。开始的时候 on=true、t=0；sweep() 会收好
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,2,9],tgt:[0,2.3,0],fov:.8,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.10,rad:0,rc:[.5,.5],ca:0,vig:.46,sat:1.06,ray:0,rayP:null,rayC:[1,.60,.24],wv:[0,0,0,0],dg:0,vp:null,rg:0,kl:1,ck:0,ckr:0,ckc:[.5,.5]};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const KEYD=V3.nz([-.46,.76,.52]);                      // 主光：左前上方
// 这一格要画的清单：灯、碎片、石头、金瓦、断梁、柱子
const mkA=n=>({a:new Float32Array(n*12),n:0,m:n}),AR={ln:mkA(24),lb:mkA(24),sh:mkA(24),rk:mkA(90),tl:mkA(90),bm:mkA(40),cy:mkA(8),ph:mkA(4),pl:mkA(12),ct:mkA(1)},LOD={ln:'lamp',lb:'chn',sh:'shG',rk:'rock',tl:'tile',bm:'beam',cy:'chunk',ph:'pilH',pl:'pilL',ct:'cat'},MD={};
const put=(A,x,y,z,s,q,a,b,c,d)=>{if(A.n>=A.m)return;const o=A.n++*12,F=A.a;F[o]=x;F[o+1]=y;F[o+2]=z;F[o+3]=s;F[o+4]=q[0];F[o+5]=q[1];F[o+6]=q[2];F[o+7]=q[3];F[o+8]=a;F[o+9]=b;F[o+10]=c;F[o+11]=d};
function models(){MD.haloH=haloMesh(150,40);MD.haloL=haloMesh(72,28);MD.pilH=pillarMesh(2);MD.pilL=pillarMesh(1);MD.lamp=lampMesh();MD.chn=lampMesh(1);[MD.shG,MD.shA]=shardMesh();MD.rock=rockMesh();MD.tile=tileMesh();MD.beam=beamMesh();MD.chunk=chunkMesh();MD.cat=catToy();
 {const M=new Mesh(),n=12,g=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const f=t=>{const s=t/n*2-1;return Math.sign(s)*Math.pow(Math.abs(s),1.7)*30};g.push(M.vt([f(i),0,f(j)],[0,1,0]))}for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;M.q(g[a],g[a+1],g[a+n+1],g[a+n+2])}MD.floor=M}
 for(const k in MD)MD[k]=MD[k].up()}
// —— 碎片、石头：照物理飞、弹、滑、停 ——
// 一块东西十六格：位置、大小｜转向｜速度、半径｜转速、厚度。全部排在一条长数组里，每一格不产生垃圾
const GR=10.5,NB=16,SB=LM.map(()=>({on:false,up:false,t:0,live:0})),RB=[],RQ=new Float32Array(110*NB),RN=[],RBM=110;let NP=0,QB=null,QZ=null,QL=null,QG=null,PCT=null,HS=0,CKK='',BZ=false,DRG=1;
const pick=a=>a[Math.floor(Math.random()*a.length)];
// 走一格。A 数组、o 从哪里开始、n 薄的那一边、e 弹性。回传这一格撞得多重；BZ = 停下来了
function bodyStep(A,o,n,e,dt,lion){let x=A[o],y=A[o+1],z=A[o+2],a=A[o+4],b=A[o+5],c=A[o+6],d=A[o+7],vx=A[o+8]*DRG,vy=(A[o+9]-GR*dt)*DRG,vz=A[o+10]*DRG,wx=A[o+12],wy=A[o+13],wz=A[o+14],hit=0;const r=A[o+11],th=A[o+15],h2=dt*.5;BZ=false;x+=vx*dt;y+=vy*dt;z+=vz*dt;
 {const p=a+h2*(wx*d+wy*c-wz*b),q=b+h2*(wy*d+wz*a-wx*c),s=c+h2*(wz*d+wx*b-wy*a),t=d-h2*(wx*a+wy*b+wz*c),l=1/Math.sqrt(p*p+q*q+s*s+t*t);a=p*l;b=q*l;c=s*l;d=t*l}
 const t0=2*(b*n[2]-c*n[1]),t1=2*(c*n[0]-a*n[2]),t2=2*(a*n[1]-b*n[0]),nx=n[0]+d*t0+b*t2-c*t1,ny=n[1]+d*t1+c*t0-a*t2,nz=n[2]+d*t2+a*t1-b*t0,fl=Math.sqrt(Math.max(0,1-ny*ny)),h=th*.5+r*fl*.8;
 if(lion&&y>.9&&y<4.6){const p=x/1.55,q=(y-2.5)/1.68,s=(z+.1)/1.35,l2=p*p+q*q+s*s;if(l2<1){const l=Math.sqrt(l2)||1,gx=p/1.55,gy=q/1.68,gz=s/1.35,g=1/(Math.hypot(gx,gy,gz)||1),k=(gx*vx+gy*vy+gz*vz)*g;x=p/l*1.55;y=2.5+q/l*1.68;z=s/l*1.35-.1;if(k<0){hit=-k;vx-=1.35*k*gx*g;vy-=1.35*k*gy*g;vz-=1.35*k*gz*g;wx+=R(-6,6);wz+=R(-6,6)}}}
 // 不要穿进狮子的座
 if(y<.80){const ax=x<0?-x:x,az=z<0?-z:z;if(ax<1.62&&az<1.42){const gx=x<0?-1:1,gz=z<0?-1:1;if(1.62-ax<1.42-az){x=gx*1.62;vx=gx*Math.abs(vx)*.4}else{z=gz*1.42;vz=gz*Math.abs(vz)*.4}}}
 if(y<=h){y=h;if(vy<-.9){hit=-vy;vy=hit*e*R(.7,1.2);vx*=.74;vz*=.74;const s=Math.min(1,.10/r);wx=wx*.55+vz*R(2,9)*s;wz=wz*.55-vx*R(2,9)*s;wy=wy*.6+R(-7,7)*s*Math.min(1,hit*.4)}
  else{vy=0;const f=Math.exp(-(1.8+4*fl)*dt),g=Math.exp(-7*dt);vx*=f;vz*=f;wx*=g;wz*=g;wy*=Math.exp(-2.6*dt);
   // 站不住，慢慢躺平
   if(fl>.02){const s=ny<0?-1:1,q=Math.asin(fl)*(1-Math.exp(-dt*(7+11*(1-fl))))*.5,k=Math.sin(q)/fl*s,ex=-nz*k,ez=nx*k,ew=Math.cos(q),p0=ex*d+ew*a-ez*b,p1=ew*b+ez*a-ex*c,p2=ez*d+ew*c+ex*b,p3=ew*d-ex*a-ez*c;a=p0;b=p1;c=p2;d=p3}
   if(fl<.06&&vx*vx+vz*vz<.0025&&wy<.25&&wy>-.25)BZ=true}}
 A[o]=x;A[o+1]=y;A[o+2]=z;A[o+4]=a;A[o+5]=b;A[o+6]=c;A[o+7]=d;A[o+8]=vx;A[o+9]=vy;A[o+10]=vz;A[o+12]=wx;A[o+13]=wy;A[o+14]=wz;return hit}
// 一盏灯碎掉。碎片分两种：一种跟着气浪往外冲，很快飞出画面；一种往下掉，躺满一地。脸前面不留东西
function smash(i,dir=[0,.1,1],pow=.7){const h=HANG[i],l=LM[i],b=SB[i];if(!h||!l||!QB)return;l.st=2;l.ck=1;const s=l.s||1,sw=l.sw,qm=Q.mul(Q.ax([0,0,1],sw[0]),Q.ax([1,0,0],-sw[1])),qa=Q.mul(qm,Q.ax([0,1,0],i*.9+sw[0]*.35)),pv=[0,LH.pv,0],at=c=>V3.add(V3.add(h,pv),V3.sub(Q.rot(qa,c),Q.rot(qm,pv)),s),mid=at([0,-.255,0]);
 b.on=b.up=true;b.t=0;b.live=1;
 // 从嘴巴往外的方向（在画面上算）：碎片顺着它出画面
 const f=V.f,r=V.r,u=V3.x(r,f),tf=Math.tan(V.fov/2),as=G.cw/G.ch,D=V3.sub(mid,V.eye),z0=Math.max(1.5,V3.dot(D,f)),nx=V3.dot(D,r)/(z0*tf*as)+V.sx,ny=V3.dot(D,u)/(z0*tf)+V.sy,E=V3.sub(LI.m,V.eye),ez=Math.max(1.5,V3.dot(E,f)),a0=Math.atan2(ny-V3.dot(E,u)/(ez*tf)-V.sy-.12,(nx-V3.dot(E,r)/(ez*tf*as)-V.sx)*as);
 const out=(p,z,T,sp,q)=>{const a=a0+R(-sp,sp),cx=Math.cos(a)/as,cy=Math.sin(a),k=Math.min(Math.abs(cx)<1e-3?9:((cx>0?1.3:-1.3)-nx)/cx,Math.abs(cy)<1e-3?9:((cy>0?1.3:-1.3)-ny)/cy),X=nx+cx*Math.max(.2,k)-V.sx,Y=ny+cy*Math.max(.2,k)-V.sy;for(let d=0;d<3;d++)QB[q+8+d]=(V.eye[d]+f[d]*z+r[d]*X*z*tf*as+u[d]*Y*z*tf-p[d])/T;QB[q+9]+=GR*T*.5};
 const gone=.46+.45*clamp((1.35-Math.abs(h[0]))/.8),hw=Math.min(4.2,Math.max(1.3,as*2.6)),fz=Math.min(V.eye[2]-1.6,6),near=!calm.matches&&(i%5===1||i%5===3)?i%5*3+(i%6)*8:-1,eg=clamp((Math.hypot(nx*.9,ny*.75)-.35)/.5),near2=!calm.matches&&eg>.55&&i%3!==1?(i%6)*8+5:-1;
 for(let k=0;k<NP;k++){const c=PCE[k],p=at(c.c),j=i*NP+k,q=j*NB,g=c.m===1;QB[q]=p[0];QB[q+1]=p[1];QB[q+2]=p[2];QB[q+3]=s*(g?1.10:1);QB[q+4]=qa[0];QB[q+5]=qa[1];QB[q+6]=qa[2];QB[q+7]=qa[3];QB[q+11]=c.r*s;QB[q+15]=(g?.015:.020)*s;for(let d=12;d<15;d++)QB[q+d]=R(-13,13)*(.35+.8*pow);QZ[j]=0;QL[j]=.72;if(!g){QB[q+3]=s*.86;if(Math.random()<.5){QZ[j]=2;QB[q+3]=0;continue}}
  if(k===near||k===near2){QG[j]=2;QB[q+3]*=k===near?1.35:1.2;out(p,z0*.16,R(.34,.46),.25,q)}
  else if(g&&Math.random()<gone*(.6+.4*pow)){QG[j]=1;if(Math.random()<.45-.33*eg){QZ[j]=2;QB[q+3]=0;continue}out(p,z0*R(.42-.14*eg,.80),R(.24,.44)/(.55+.45*pow),.55,q)}
  else{QG[j]=0;const vy=g?R(-2.8,1.1)*(.5+.5*pow):R(-4,-1),T=(vy+Math.sqrt(vy*vy+2*GR*Math.max(.2,p[1])))/GR,low=h[1]<2.7,side=Math.sign(h[0])||1,tz=R(1.55,fz),w=hw*(.75+.25*(V.eye[2]-tz)/8),tx=low?R(-1,1)*w:side*R(.30,1.1)*w;QB[q+8]=(tx-p[0])/T*.88;QB[q+9]=vy;QB[q+10]=(tz-p[2])/T*.88}}
 // 碎的那一下：一小口火、玻璃粉、一点点烟
 const c=GEMS[l.c&3];emit({k:4,x:mid[0],y:mid[1],z:mid[2],vx:R(-.3,.3),vy:R(.2,.8),vz:R(.4,1.4)*pow,dr:3,s:R(.045,.07),gr:R(.35,.55),gd:4,c:[R(.8,.95),0,0],a:.7,L:R(.20,.32),fi:.02,fo:.14,tp:1});
 for(let k=0;k<6;k++){const a=a0+R(-.7,.7),w=R(1.5,5)*(.4+.6*pow);emit({k:3,x:mid[0],y:mid[1],z:mid[2],vx:(r[0]*Math.cos(a)+u[0]*Math.sin(a))*w,vy:(r[1]*Math.cos(a)+u[1]*Math.sin(a))*w,vz:R(1,4)*pow,g:7,dr:.8,s:R(.004,.007),c:k%3?[.2+c[0]*1.5,.2+c[1]*1.5,.2+c[2]*1.5]:[1.7,1.1,.5],a:.8,L:R(.28,.55),st:.8})}
 emit({k:2,x:mid[0],y:mid[1],z:mid[2],vx:R(-.4,.4),vy:R(.2,.7),vz:R(.2,1.2)*pow,dr:1.6,s:R(.08,.14),gr:R(.3,.6),c:[.040+c[0]*.02,.032+c[1]*.02,.028+c[2]*.02],a:.25,L:R(.6,1.0),fi:.05,fo:.6})}
function sweep(){for(const b of SB){b.on=false;b.live=0}RB.length=RN.length=0;FALL.on=false;FALL.t=0;for(const l of LM){l.st=0;l.ck=0}}
// 塌下来一波：黑大理石、金瓦、大梁、一截盘龙柱。可以连着叫很多次；躺下来就不再算
const wide2=z=>Math.min(4.7,Math.max(1.2,Math.tan(V.fov/2)*G.cw/G.ch*(V.eye[2]-z)));
function rubble(n=16){const wd=G.cw>G.ch;for(let j=0;j<n&&RB.length<RBM;j++){const u=Math.random(),cy=RB.filter(b=>b.k===3).length,k=u<.05&&cy<3&&j<2?3:u<.15?2:u<.60?1:0,big=k>1||(k===0&&Math.random()<.26),o=RB.length*NB,q=[R(-1,1),R(-1,1),R(-1,1),R(-1,1)],l=Math.hypot(...q)||1,ax=k===0?[R(.55,1),R(.7,1.25)]:k===2?[R(.8,1),R(1.35,1.95)]:[1,k===1?R(.8,1.1):1];
  // 掉在看得到的地方：前面的地板、狮子和圆光中间、两边。大的不可以从脸前面过，也不可以停在字那里（画面 64% 以下的正中间）
  const bk=Math.random()<(big?.30:.22);let z=bk?R(-3.2,-1.5):big?R(1.62,wd?3.4:2.3):R(-.6,4.4),w=wide2(z),x=R(-1,1)*w*1.08;
  if(!bk){if(big){const m=wd?(z>2.4?2.5:1.75):w*.70;if(Math.abs(x)<m)x=(x<0?-1:1)*R(m,Math.max(m+.1,w*1.08))}else if(k!==1&&z<1.7&&Math.abs(x)<1.7)x=(x<0?-1:1)*R(1.0,Math.max(1.8,w));else if(z>1.5&&Math.abs(x)<.75)x=(x<0?-1:1)*R(.75,Math.max(1.3,w))}
  const nr=bk?1:mix(1,.60,clamp((z-1.7)/2.4)),s=(k===3?R(.78,.95):k===2?R(.28,.38):k===1?R(.14,.23):big?R(.26,.38):R(.07,.19))*nr;
  RQ.set([x,R(6.4,9.8),z,s,q[0]/l,q[1]/l,q[2]/l,q[3]/l,R(-.6,.6),R(-9,-5),R(-.2,.8),k===3?.62*s:k===2?1.5*s*ax[1]:s*.9,R(-4,4),R(-3,3),R(-4,4),k===3?.90*s:k===2?.6*s*ax[0]:s*(k===1?.7:1.25)],o);
  RB.push({k,o,s,big,nl:k===3?[1,0,0]:k===2?[0,1,0]:pick([[1,0,0],[0,1,0],[0,0,1]]),ax,sd:R(0,9),z:false})}
 // 镜头前面擦过去的大黑影：没有对焦，只走画面的两边
 if(!calm.matches)for(let j=0;j<(n>15?2:1);j++){const s=RN.length%2?1:-1;RN.push({t:-R(.05,.40)*(j+.3),x:s*R(.96,1.18),y:1.9,v:-R(1.2,2.2),s:R(.19,.32),sd:R(0,6),st:R(1.5,2.1)})}
 // 贴着地板往外滚的一圈灰
 for(let j=0;j<Math.min(16,n);j++){if(PT.length>800)break;const a=R(0,TAU),c=Math.sin(a),d=Math.cos(a),w=R(2.6,5.2);emit({k:2,x:c*1.9,y:R(.06,.22),z:d*1.7,vx:c*w,vy:R(.05,.45),vz:d*w,dr:1.5,s:R(.22,.42),gr:R(.7,1.4),gd:.8,c:[.170,.102,.050],a:.42,L:R(1.1,2),fi:.08,fo:1.1,w:R(-.6,.6)})}}
const qn=q=>{const l=Math.hypot(q[0],q[1],q[2],q[3])||1;return q.map(x=>x/l)};
// 塌的时候，每一格：天花板漏灰、还没碎的灯掉下来、圆光、柱子（位置在 fill 和 draw 里照 FALL.t 算）
const HB={k:0,a:0},bounce=x=>{x=clamp(x);return x<.42?(x/.42)**2:x<.74?1-.16*(1-((x-.58)/.16)**2):x<.9?1-.05*(1-((x-.82)/.08)**2):1};
const burst=(x,y,z,m)=>{for(let i=0;i<9*m;i++)emit({k:2,x:x+R(-.2,.2),y:y+R(0,.15),z:z+R(-.1,.25),vx:R(-2.4,2.4)*m,vy:R(.2,1.7),vz:R(-.4,2.4),dr:2.1,s:R(.13,.26),gr:R(.8,1.6),gd:1.1,c:[.165,.098,.047],a:.36,L:R(.9,1.8),fi:.04,fo:1});for(let i=0;i<16*m;i++)emit({k:i%3?1:3,x,y,z,vx:R(-3,3),vy:R(.6,4),vz:R(-.5,3.4),g:9,dr:.5,s:i%3?R(.012,.030):R(.004,.008),w:R(-9,9),c:i%3?[1.2,.80,.30]:[2.2,1.2,.4],a:.95,L:R(.6,1.4),st:1})};
function stepFall(dt){const a=FALL.t;FALL.t+=dt;const t=FALL.t,at=x=>a<x&&t>=x;HB.k=bounce((t-.95)/.62);
 if(t<3.1)for(let i=0;i<7;i++)if(Math.random()<dt*13&&PT.length<820){const x=(i-3)*1.35+.4*Math.sin(i*5.1);emit({k:2,x:x+R(-.06,.06),y:R(6,6.8),z:R(-1.2,-.4)+(i%3)*1.35+(Math.abs(x)>1.6?.6:-1),vx:R(-.1,.1),vy:R(-4.6,-3),vz:R(-.1,.2),dr:.25,s:R(.07,.13),gr:R(.10,.22),c:[.125,.090,.058],a:.40,L:R(1.1,1.6),fi:.12,fo:.5})}
 for(let i=0;i<24;i++)if(LM[i].on&&LM[i].st<2&&at(.45+i*.055))smash(i,[0,-.4,.3],.35);
 for(const h of HERO)for(const[w,p,m]of[[h.t,h.a,1],[h.t+h.T,h.q,1.4]])if(at(w))burst(p[0],p[1]+.05,p[2]+.1,m);
 if(at(1.68))burst(-1.9,4.7,-1.1,1.8);
 if(t>.9&&t<3.6&&Math.random()<dt*46&&PT.length<900){const z=R(-1.4,3.2);emit({k:3,x:R(-1,1)*wide2(z),y:R(2.6,5.8),z,vx:R(-.25,.25),vy:R(-.9,-.3),vz:R(-.1,.3),g:.55,dr:.35,s:R(.0032,.0062),c:pick([[2.1,.95,.22],[1.8,.70,.12],[1.9,1.25,.5]]),a:R(.5,.95),L:R(1.1,2.1),fi:.2,fo:.7,st:.5})}
 if(at(1.15))for(let i=0;i<26;i++){const c=R(-1,1);emit({k:i%3?1:3,x:c*2.2,y:HC[1]+2.2*Math.sqrt(1-c*c*.9)-.4,z:-1.5,vx:R(-2,2),vy:R(-1,2.5),vz:R(.5,3),g:7,dr:.6,s:i%3?R(.014,.032):R(.006,.011),w:R(-9,9),c:i%3?[1.2,.80,.30]:[2.2,1.2,.4],a:.9,L:R(.6,1.3),st:1})}}
let ktN=false;const mote=l=>{const h=R(.05,2.6),w=mix(.70,.30,h/2.6),a=R(0,TAU),r=w*Math.sqrt(Math.random());emit({k:0,x:KT.p[0]+Math.sin(a)*r,y:.85+h,z:KT.p[2]+Math.cos(a)*r,vx:R(-.03,.03),vy:R(-.05,.03),vz:R(-.03,.03),dr:.05,s:R(.006,.015),c:[1.25,.82,.40],a:R(.25,.75),L:R(3,5.5),l,fi:.9,fo:1.6})};
function stepG(dt){{const n=KT.on&&!LI.on;if(n&&!ktN)for(let i=0;i<34;i++)mote(R(0,2));if(n&&Math.random()<dt*9&&PT.length<200)mote(0);ktN=n}
 if(FALL.on)stepFall(dt);else{FALL.t=0;HB.k=0}HS=(HS+HALO.sp/(1+HALO.sp*2.2)*dt*(FALL.on?Math.max(0,1-FALL.t/.9):1))%TAU;if(V.ck>0)V.ckr=Math.min(3,V.ckr+dt*11);DRG=Math.exp(-.25*dt);
 const f=V.f,r=V.r,ex=V.eye[0],ey=V.eye[1],ez=V.eye[2],wd=Math.tan(V.fov/2)*G.cw/G.ch*1.25;
 for(let i=0;i<24;i++){const b=SB[i];if(!b.on)continue;b.t+=dt;if(!b.live)continue;let live=0;
  for(let k=0,j=i*NP;k<NP;k++,j++){const st=QZ[j];if(st===2)continue;if(st===1){if(QL[j]<1){QL[j]=Math.min(1,QL[j]+dt*3.5);live++}continue}
   const q=j*NB,g=QG[j];bodyStep(QB,q,PCE[k].n,PCE[k].m===1?.24:.30,dt);live++;
   // 刚碎的一下是亮的，飞的时候暗，躺平了再亮起来
   const lo=QB[q+1]<.12&&b.t>.25?1:b.t<.09?.72:0;QL[j]+=(lo-QL[j])*(1-Math.exp(-dt*(lo?5:17)));
   if(g){const X=QB[q]-ex,Y=QB[q+1]-ey,Z=QB[q+2]-ez,w=X*f[0]+Y*f[1]+Z*f[2],h=X*r[0]+Y*r[1]+Z*r[2];if(w<.12||(h<0?-h:h)>w*wd+.05||b.t>.9){QZ[j]=2;QB[q+3]=0;continue}}
   if(BZ||b.t>5)QZ[j]=1}
  b.live=live;b.up=true}
 // 气浪扫过去：地上的往前滑、轻轻跳
 for(const w of SW)if(w.a>.10&&w.z<8)for(let i=0;i<24;i++){const b=SB[i];if(!b.on)continue;for(let k=0,j=i*NP;k<NP;k++,j++){if(QZ[j]===2)continue;const q=j*NB;if(QB[q+1]<.3&&Math.abs(QB[q+2]-w.z)<.30&&Math.random()<dt*9){QZ[j]=0;QG[j]=0;QB[q+8]+=(QB[q]<0?-1:1)*R(.1,.8)*w.a;QB[q+9]=R(.3,1.3)*w.a;QB[q+10]+=R(.8,3)*w.a;for(let d=12;d<15;d++)QB[q+d]=R(-6,6);b.live=1}}}
 for(const b of RB){if(b.z)continue;const o=b.o,y0=RQ[o+1],h=bodyStep(RQ,o,b.nl,b.big?.10:.18,dt,!b.big),x=RQ[o],y=RQ[o+1],z=RQ[o+2];b.z=BZ;b.n=(b.n||0)+(h>1.6);if(h>1.6&&b.n<4&&PT.length<860){const m=b.big?1:.5,fy=y>.95?y:.08;
   for(let i=0;i<(b.big?4:1);i++)emit({k:2,x:x+R(-.3,.3)*m,y:fy,z:z+R(-.2,.2),vx:R(-1.8,1.8),vy:R(.3,1.3)*m,vz:R(-1,1.6),dr:2,s:R(.12,.26)*(.6+.6*m),gr:R(.7,1.5),gd:1.1,c:[.120,.076,.040],a:.28,L:R(.8,1.7),fi:.05,fo:1});
   for(let i=0;i<(b.big?5:b.k===1?3:2);i++)emit({k:1,x,y:fy+.05,z,vx:R(-2.6,2.6),vy:R(1.2,3.8),vz:R(-1.5,2.6),g:9,s:R(.010,.026),w:R(-9,9),c:b.k===0?[.40,.30,.20]:[1.15,.76,.28],a:1,L:R(.6,1.3)});
   if(b.k===1||b.big)for(let i=0;i<3;i++)emit({k:3,x,y:fy+.04,z,vx:R(-3,3),vy:R(.8,3),vz:R(-1,3),g:8,dr:.8,s:R(.004,.008),c:[2.1,1.2,.42],a:.8,L:R(.2,.45),st:1})}}
 for(let i=RN.length-1;i>=0;i--){const b=RN[i];b.t+=dt;if(b.t<0)continue;b.v-=3.6*dt;b.y+=b.v*dt;if(b.y<-2.2)RN.splice(i,1)}
 // 气浪经过的地方，灰尘飞起来
 for(const w of SW)if(w.a>.10&&w.z<9&&Math.random()<dt*50*w.a&&PT.length<700){const a=R(-1,1);emit({k:2,x:a*w.r*.9,y:R(.04,.3),z:w.z+R(-.2,.3),vx:a*R(1,3),vy:R(.3,1.3),vz:R(2,6)*w.a,dr:2.2,s:R(.08,.2),gr:R(.6,1.5),gd:1,c:[.10,.075,.050],a:.22,L:R(.6,1.2),fi:.05,fo:.6})}}
// 手机屏幕裂开（从「咬龙珠」搬来）：从中间一点往外裂；红、绿＝每一块玻璃把画面推歪多少，蓝＝裂缝
function crack(k=1){if(!(k>0)){V.ck=0;return}if(!V.ck)V.ckr=k<.1?3:.05;V.ck=k;const key=G.cw+'x'+G.ch;if(G.ck&&CKK===key)return;CKK=key;
 const w=Math.min(1000,Math.round(G.cw*2)),h=Math.round(w*G.ch/G.cw),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),D0=Math.hypot(w,h),u=Math.min(w,h*.7);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';
 const ln=(p,q,wd,b,bend=.03)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+q[0])/2+R(-l,l),(p[1]+q[1])/2+R(-l,l));x.lineTo(q[0],q[1]);x.stroke()};
 const web=(cx,cy,rad,n,r0,lw,K)=>{const V=[],a0=R(0,TAU);let a=a0;for(let i=0;i<n;i++){a=a0+(i+R(-.38,.38))/n*TAU;const c=[],dr=R(-.05,.05);c.L=i%3===0?1:R(.34,.95);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),q=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(q)*r,cy+Math.sin(q)*r])}V.push(c)}
  x.globalCompositeOperation='source-over';for(let i=0;i<n;i++){const A=V[i],B=V[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=5+58*Math.pow(f,1.7);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
  x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=V[i],B=V[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05);
    if(on&&k>1&&Math.random()<.34){const t=R(.25,.8),q=[mix(A[k][0],mix(A[k+1][0],B[k+1][0],t),R(.5,1)),mix(A[k][1],mix(A[k+1][1],B[k+1][1],t),R(.5,1))];ln(A[k],q,lw*.34,60+90*f)}}}
  const nb=Math.round(70+r0*2);for(let i=0;i<nb;i++){const q=R(0,TAU),r=r0*1.5*Math.pow(Math.random(),.75),p=[cx+Math.cos(q)*r,cy+Math.sin(q)*r],l=r0*R(.12,.5),z=R(0,TAU);ln(p,[p[0]+Math.cos(z)*l,p[1]+Math.sin(z)*l],lw*R(.3,.9),R(60,210)*(1-r/(r0*1.9)))}};
 const sd=Math.random()<.5?1:-1,mx=w*.5+sd*w*R(.27,.33),my=h*R(.17,.22);web(mx,my,D0*.98,17,u*.034,u*.0044,11);web(w*.5-sd*w*R(.34,.40),h*R(.60,.66),u*.52,10,u*.018,u*.0031,6);
 if(!G.ck)G.ck=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);V.ckc=[mx/w,1-my/h]}
// —— 开机 ——
const buf=(a,u)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,u);return b};
const inst=(m,b,st,at)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return{v,n:m.n}};
const VA=(m,k)=>G.v[m+'/'+k]||(G.v[m+'/'+k]=inst(MD[m],AR[k].b,48,[[3,0],[4,16],[5,32]]));
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
// 模型档接上显卡
function upSH(Z,L){for(const p of L){const vb=new Uint8Array(Z.b,Z.D0+p.vo,p.nv*12),ib=new Uint16Array(Z.b,Z.D0+p.io,p.ni);p.vao=gl.createVertexArray();gl.bindVertexArray(p.vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,vb,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,true,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.BYTE,true,12,6);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,true,12,8);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ib,gl.STATIC_DRAW);p.sz=p.bmax.map((v,i)=>v-p.bmin[i])}gl.bindVertexArray(null);return L}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0,0],tell=()=>on&&on(clamp(.04+pg[0]*.56+pg[1]*.10+pg[2]*.28)),dl=[getZ('./lion-v2',k=>{pg[0]=k;tell()}),getZ('./cat-v2',k=>{pg[1]=k;tell()})];for(const d of dl)d.catch(()=>0);
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pli=P(VLI(0),FLI);G.pln=P(VLN,FLN);G.psh=P(VSH,FSH);G.ppr=P(VPR(0),FPR);G.pha=P(VHA,FHA);G.pt=P(VT,FT);G.pr=P(VQ,FBG);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.sli=P(VLI(1),FS1);G.spr=P(VPR(1),FS1);const frl=P(VQ,FRL),fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));models();await progW(L,k=>{pg[2]=k*.9;tell()});
 const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.zi=relief(haloCv(),1024,1024,2.0,gl.REPEAT,frl);for(const o of[frl,fn,fev])gl.deleteProgram(o.p);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 for(const k in AR)AR[k].b=buf(AR[k].a.byteLength,gl.DYNAMIC_DRAW);G.v={};
 // 碎片在哪里：一盏一行，一块两格
 NP=PCE.length;QB=new Float32Array(24*NP*NB);QZ=new Uint8Array(24*NP);QL=new Float32Array(24*NP);QG=new Uint8Array(24*NP);PCT=new Float32Array(24*NP*8);G.pcx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.pcx);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,PCE.length*2,24);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 {const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pv=v;G.pvb=buf(PA.byteLength,gl.DYNAMIC_DRAW);for(const[l,o]of[[3,0],[4,16],[5,32],[6,48]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,64,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)}
 const ZL=await dl[0],ZC=await dl[1],up=[];for(const[k,Z]of[['lion',ZL],['cat',ZC]]){const D=G[k]=Z.H,F=D.parts;D.parts=upSH(Z,D.lite);up.push([[Z],()=>{D.parts=upSH(Z,F)}])}const fin=laterZ(...up);pg[0]=pg[1]=pg[2]=1;await fin();on&&on(1);G.ok=true;return true}
// —— 狮子、猫的骨架：头、下颌绕着自己的轴转 ——
const about=(p,m)=>M4.chain(M4.T(p[0],p[1],p[2]),m,M4.T(-p[0],-p[1],-p[2]));
function rig(D,p,sc,o){const tl=o.tl,B=M4.chain(M4.T(...p),tl?M4.chain(M4.T(0,tl[1],0),M4.Z(tl[0]),M4.X(tl[2])):M4.Y(o.by||0),M4.S(...(Array.isArray(sc)?sc:[sc]))),n=(D.neck||{pivot:[0,1.6,-.6]}).pivot,t=V.t,j=o.sh||0,H=M4.mul(B,about(n,M4.chain(M4.Y((o.yaw||0)+j*.022*Math.sin(t*67)),M4.X((o.pit||0)+j*.017*Math.sin(t*83+1)),M4.Z((o.rol||0)+j*.019*Math.sin(t*59+2))))),J=D.jaw?M4.mul(H,about(D.jaw.pivot,M4.X((o.mo||0)*D.jaw.max+j*.012*Math.sin(t*97)*(o.mo||0)))):H;return{base:B,body:B,head:H,jaw:J}}
// —— 把这一格要画的东西排成清单 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定。LQ 0..1 花 .7 秒换过去
const ZQ=[0,0,0,0];let LQ=0,lastT=0,HG=0;const LQMIN=.65,PIL=[-1.6,-5.8,-10,-14.5,-19].flatMap((z,i)=>[[-4.5,z,i],[4.5,z,i]]),LGL=[[.10,.80,.28],[.14,.34,1.05],[1,.52,.13],[.90,.17,.10]],LEAN={0:[.55,1.12,-.66,.07],3:[1.15,1.1,.30,.02],2:[1.75,.95,-.15,0]},HERO=[{t:.64,T:.40,a:[.92,.11,2.95],q:[1.50,1.00,1.34],L:2.45,s:.40,r:.35},{t:1.30,T:.36,a:[-.60,.12,2.70],q:[-1.44,1.01,1.36],L:2.75,s:.44,r:-.25}].map(h=>{h.d1=V3.nz(V3.sub(h.q,h.a));h.d0=V3.nz(V3.mix(h.d1,[0,1,0],.80));return h}),LMP=new Float32Array(96),LMQ=new Float32Array(72);
function fill(){const dt=clamp(V.t-lastT,0,.1);lastT=V.t;for(const k in AR)AR[k].n=0;const on=G.lite||G.scale<=LQMIN;LQ=dt<=0?+on:clamp(LQ+(on?dt:-dt)/.7);HG=dt<=0?HALO.gl:HG+(HALO.gl-HG)*(1-Math.exp(-dt*(HALO.gl>HG?4.5:14)));
 for(let i=0;i<24;i++){const l=LM[i],h=HANG[i],s=l.s||1,k=l.on&&l.st<2?Math.max(0,l.lt):0;LMP.set([h[0]+l.sw[0]*.43,h[1]-.26*s,h[2]+l.sw[1]*.43,k*s*V.kl*(1+.9*(l.st===1?l.ck:0))],i*4);LMQ.set(LGL[l.c&3],i*3);if(l.on){const b=SB[i],ft=FALL.on&&i%4===1?Math.max(0,FALL.t-.55-i*.045):0,dy=.5*GR*ft*ft;if(dy<9.5)put(l.st>1?AR.lb:AR.ln,h[0],h[1]-dy,h[2],s,[l.sw[0],l.sw[1],l.st<2?l.lt:0,l.c&3],l.st,l.ck||0,i*.9,Math.max(FALL.on?.30*clamp(FALL.t*3)*Math.exp(-Math.max(0,FALL.t-1.7)*.75):0,b.on?.07*Math.exp(-b.t*1.8):0)*(calm.matches?.2:1))}}
 // 碎片：有动的那几盏一次送上去
 {let lo=24,hi=-1;for(let i=0;i<24;i++){const b=SB[i];if(!b.on)continue;if(b.up){b.up=false;if(i<lo)lo=i;hi=i;for(let j=i*NP,e=j+NP;j<e;j++){const q=j*NB,o=j*8,k=1+QL[j];PCT[o]=QB[q];PCT[o+1]=QB[q+1];PCT[o+2]=QB[q+2];PCT[o+3]=QB[q+3];PCT[o+4]=QB[q+4]*k;PCT[o+5]=QB[q+5]*k;PCT[o+6]=QB[q+6]*k;PCT[o+7]=QB[q+7]*k}}put(AR.sh,i,LM[i].c&3,0,0,ZQ,0,0,0,0)}
  if(hi>=0){gl.activeTexture(gl.TEXTURE6);gl.bindTexture(gl.TEXTURE_2D,G.pcx);gl.texSubImage2D(gl.TEXTURE_2D,0,0,lo,NP*2,hi-lo+1,gl.RGBA,gl.FLOAT,PCT,lo*NP*8)}}
 for(const b of RB){const o=b.o;put(b.k===3?AR.cy:b.k===2?AR.bm:b.k?AR.tl:AR.rk,RQ[o],RQ[o+1],RQ[o+2],b.s,[RQ[o+4],RQ[o+5],RQ[o+6],RQ[o+7]],b.ax[0],b.ax[1],0,b.sd)}
 // 两根大梁：一头先砸在地上，另一头倒下来，靠在座子的角上
 if(FALL.on)for(const h of HERO){const t=FALL.t-h.t;if(t<-.85)continue;const u=t/h.T,e=u<0?0:u<1?u*u:u<1.5?1-.16*(1-((u-1.25)/.25)**2):u<1.8?1-.05*(1-((u-1.65)/.15)**2):1,d=V3.nz(V3.mix(h.d0,h.d1,e)),y=t<0?-t*10.5-4.6*t*t:0,c=V3.add(h.a,d,h.L/2),l=Math.hypot(-d[1],d[0],1+d[2])||1,q=Q.mul([-d[1]/l,d[0]/l,0,(1+d[2])/l],Q.ax([0,0,1],h.r));put(AR.bm,c[0],c[1]+y,c[2],h.s,q,1,h.L/(3*h.s),0,0)}
 const m=V.vp;if(LI.on||!KT.on)PIL.forEach(([x,z,i],j)=>{let lo=9,hi=-9;for(const y of[0,7])for(const o of[-.7,.7]){const w=m[3]*(x+o)+m[7]*y+m[11]*z+m[15],q=(m[0]*(x+o)+m[4]*y+m[8]*z+m[12])/Math.max(w,.1);lo=Math.min(lo,q);hi=Math.max(hi,q)}const ln=FALL.on&&LEAN[j]&&FALL.t>LEAN[j][0]?LEAN[j]:0;if(!ln&&(lo>1.03||hi<-1.03)||V.bk*V.dim<.004)return;const s=x<0?1:-1,a=(j*1.7+(s>0?.4:2.2));const P=i<1&&LQ<=0?AR.ph:AR.pl,q=[0,Math.sin(a/2),0,Math.cos(a/2)];if(!ln)return put(P,x,0,z,1,q,0,0,1,j);
  // 断成两截：桩留着，上半截倒过来
  const k=(FALL.t-ln[0])/ln[1],g=k<1?k*k*k*.6+k*k*.4:k<1.35?1-.045*(1-((k-1.175)/.175)**2):1,e=Math.min(1,k*3);put(P,x,0,z,1,q,0,2,1,j);put(P,x-Math.sign(ln[2])*.10*g*-1,1.30-.16*e*Math.min(1,g*3),z+.12*g,1,Q.mul(Q.mul(Q.ax([1,0,0],ln[3]*g),Q.ax([0,0,1],ln[2]*g)),q),0,1,1,j)});
 if(KT.on&&!G.cat){const q=Q.mul(Q.ax([0,1,0],KT.yaw),Q.ax([0,0,1],KT.rol));put(AR.ct,KT.p[0],KT.p[1]-.05,KT.p[2],KT.s*1.1,q,1-KT.sq*.8,1,0,0)}
 for(const k in AR){const A=AR[k];if(A.n){gl.bindBuffer(gl.ARRAY_BUFFER,A.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,A.a,0,A.n*12)}}}
// —— 画一格 ——
const LIT={},sink=()=>{const h=(t,a,w)=>t<=0?0:a*(1-Math.exp(-5.5*t)*Math.cos(w*t)),A=h(FALL.t-.95,.024,15),B=h(FALL.t-1.68,.013,17);return[-(A+B),-(A+B)*1.45,(A-B)*.35]};
const ST={dc:0,tri:0},SWU=new Float32Array(24);
const SK=[0,0];let skT=0;
function draw(){resize();{const d=clamp(V.t-skT,0,.1),e=d>0?1-Math.exp(-d*34):0;skT=V.t;for(const i of[0,1]){SK[i]+=(V.sh[i]*1.35-SK[i])*e}}const W=cv.width,Hh=cv.height,cr=Math.cos(V.rg),sr=Math.sin(V.rg),key=[KEYD[0]*cr+KEYD[2]*sr,KEYD[1],-KEYD[0]*sr+KEYD[2]*cr],hot=clamp(LI.th*.55+LI.br*.45)*(LI.on?1:0),tame=v=>v>1?1+(v-1)*.35:v,am=tame(V.amb)*(1-.60*hot),ky=tame(V.key)*(1-.52*hot),kc=[2.90*ky,2.45*ky,1.85*ky],zn=.14,zf=60;
 const lm=M4.look(V3.add([0,2,0],key,14),[0,2,0]);let mx=0,my=0;for(const x of[-1.75,1.75])for(const y of[0,4.2])for(const z of[-1.6,1.6]){const q=M4.pt(lm,[x,y,z]);mx=Math.max(mx,Math.abs(q[0]));my=Math.max(my,Math.abs(q[1]))}const SM=M4.mul(orthoXY(mx,my,9,19),lm);
 const pr=M4.persp(V.fov,W/Hh,zn,zf);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;fill();const vpm=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]],iv=inv4(vp),li=LQ>.5;
 // 骨架、嘴巴中心
 const D=G.lion,RL=rig(D,LI.p,LI.s,FALL.on?Object.assign(LIT,LI,{tl:sink()}):LI),mo=D.mouth||{closed:[0,1.865,1.06],open:[0,1.533,.93]},mp=M4.pt(RL.head,V3.mix(mo.closed,mo.open,clamp(LI.mo)));LI.m[0]=mp[0];LI.m[1]=mp[1];LI.m[2]=mp[2];const th=M4.pt(RL.head,(D.throat||{c:[0,1.68,-.6]}).c),C=G.cat,sq=KT.sq||0,RC=C&&KT.on?rig(C,KT.p,[KT.s*(1+sq*.35),KT.s*(1-sq),KT.s*(1+sq*.35)],{by:0,yaw:KT.yaw,rol:KT.rol,mo:KT.mo}):null;
 const lp=[],lc=[];for(const[j,l]of LA.entries()){const mt=j<1&&LI.on&&LI.th>.05&&Math.hypot(l.p[0]-LI.m[0],l.p[1]-LI.m[1])<.5?clamp(LI.th*2):0;lp.push(l.p[0],l.p[1],l.p[2]-.70*mt,l.i>.005?l.r*(1-.45*mt):0);{const k=(l.i>2?2+(l.i-2)*.30:l.i)*(j?.26:.46)*(1-.30*mt);lc.push(l.c[0]*k,l.c[1]*k,l.c[2]*k)}}const LP=new Float32Array(lp),LC=new Float32Array(lc),bk=clamp(V.bk,0,2.2)*V.dim,HL=[HG*V.dim,HS,.16+.84*clamp(V.bk,0,1.4)],lone=!LI.on&&KT.on;ST.dc=ST.tri=0;
 const com=(p,v,cam)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uRg&&gl.uniform2f(u.uRg,cr,sr);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uHl&&gl.uniform4f(u.uHl,HL[0],HL[1],HL[2],0);u.uHc&&gl.uniform3fv(u.uHc,HC);u.uSp&&gl.uniform4f(u.uSp,KT.p[0],KT.p[2],1.75+.5*KT.g,lone?1:0);if(u.uLm){gl.uniform4fv(u.uLm,LMP);gl.uniform3fv(u.uLmC,LMQ)}u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uEv&&bindT(p,'uEv',4,G.ev);u.uPc&&bindT(p,'uPc',6,G.pcx);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uRes&&gl.uniform2f(u.uRes,W,Hh);return u};
 const go=(m,n)=>{if(n<=0)return;gl.bindVertexArray(m.v);gl.drawElementsInstanced(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0,n);ST.dc++;ST.tri+=m.n/3*n},one=m=>{gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0);ST.dc++;ST.tri+=m.n/3},gv=k=>AR[k].n&&go(VA(LOD[k],k),AR[k].n);
 // 一个 SH01 模型
 const beast=(D,X,u,lt,o)=>{const mc=D.mane||{c:[0,2.3,-.1],k:.6},pc=D.puff||{c:[0,.95,.35],r:.75,k:.10};gl.uniform4f(u.uMC,...mc.c,mc.k);gl.uniform1f(u.uMG,mc.g??.12);u.uT&&gl.uniform1f(u.uT,V.t%900);gl.uniform4f(u.uPC,...pc.c,pc.r);if(u.uEye){const e=D.eye||{c:[0,0,0],r:0,dir:[0,0,1]};gl.uniform4f(u.uEye,...e.c,e.r);gl.uniform3fv(u.uGz,e.dir||[0,0,1]);gl.uniform2f(u.uIr,e.iris||.52,e.pupil||.19);gl.uniform4f(u.uGw,o.br>0?mix(.75,3.5,clamp(o.br)):-1,o.br||0,o.th||0,o.ey||0);gl.uniform3fv(u.uThr,o.thr||[0,0,0])}
  for(const p of(lt?D.lite:D.parts)){if(o.only&&p.name!==o.only)continue;gl.uniform3fv(u.uBmin,p.bmin);gl.uniform3fv(u.uBsz,p.sz);gl.uniformMatrix4fv(u.uM,false,X[p.name]||X.base);gl.uniform1f(u.uMane,p.name==='head'||p.name==='jaw'?o.mn||0:0);gl.uniform1f(u.uPuf,p.name==='body'?(o.puf||0)*(pc.k||.10):0);gl.bindVertexArray(p.vao);gl.drawElements(gl.TRIANGLES,p.ni,gl.UNSIGNED_SHORT,0);ST.dc++;ST.tri+=p.ni/3}};
 const LO={mn:LI.mn,puf:LI.puf,br:LI.br,th:LI.th,ey:LI.ey,thr:th,only:LI.on?null:'base'};
 // 全部东西画一遍。lv：0 影子 1 倒影 2 看到的
 const all=(vp,cam,lv)=>{const lt=lv<2||li;{const u=com(lv?G.pli:G.sli,vp,cam);beast(D,RL,u,lt,LO);if(RC)beast(C,RC,u,lt&&C.lite.length>0,{ey:.35,mn:0,br:0,th:0})}
  if(lv&&!lone){const u=com(G.pha,vp,cam),m=lv>1&&!li?MD.haloH:MD.haloL,k=HB.k;if(k<=0){gl.uniform4f(u.uHt,0,0,0,0);one(m)}else for(const s of[-1,1]){gl.uniform4f(u.uHt,k*(s>0?.62:.34),k*(s>0?-.165:.055),s,(.55+.45*Math.exp(-Math.max(0,FALL.t-1.2)*.9))*V.dim);one(m)}}
  if(AR.rk.n+AR.tl.n+AR.bm.n+AR.cy.n+AR.ct.n+AR.ph.n+AR.pl.n){com(lv?G.ppr:G.spr,vp,cam);for(const k of li&&lv<2?['bm','ct']:['rk','tl','bm','cy','ct'])gv(k);if(lv){if(AR.ph.n)go(VA(lv>1?'pilH':'pilL','ph'),AR.ph.n);gv('pl')}}
  if(lv){if(AR.ln.n+AR.lb.n){com(G.pln,vp,cam);gv('ln');gv('lb')}if(AR.sh.n){const u=com(G.psh,vp,cam),n=AR.sh.n;gl.uniform1f(u.uMul,0);go(VA('shG','sh'),n);if(lv<2&&!li){go(VA('shA','sh'),n)}}}},
 // 琉璃碎片：先把后面的颜色乘上琉璃的颜色，再加上自己的光；不用管谁前谁后
 glass=()=>{if(!AR.sh.n)return;const u=com(G.psh,vp,V.eye),m=VA('shA','sh');gl.enable(gl.BLEND);gl.depthMask(false);gl.uniform1f(u.uMul,1);gl.blendFunc(gl.ZERO,gl.SRC_COLOR);go(m,AR.sh.n);gl.uniform1f(u.uMul,0);gl.blendFunc(gl.ONE,gl.ONE);go(m,AR.sh.n);gl.depthMask(true);gl.disable(gl.BLEND)};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);all(SM,null,0);gl.disable(gl.POLYGON_OFFSET_FILL)}
 let pn=0;const pq=(x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st)=>{PA.set([x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,0],pn*16);pn++};
 // 喉咙深处的一团光；猫旁边那一圈小小的光
 if(LI.on&&LI.th>.01){const k=LI.th*(.35+.65*LI.mo),q=M4.pt(RL.head,[0,1.70,.05]);pq(q[0],q[1]-.10*LI.mo,q[2]+.25,.56*LI.s,.80*k,.27*k,.050*k,.60,0,0,0,0,0,0,0);pq(q[0],q[1]-.14*LI.mo,q[2]+1.20,1.25*LI.s,.15*k,.045*k,.008*k,.40*clamp(LI.mo*1.4),0,0,0,0,0,0,0)}
 if(KT.on&&KT.g>.01)pq(KT.p[0],KT.p[1]+.35,KT.p[2]+.1,1.1,.55*KT.g,.33*KT.g,.12*KT.g,.5,0,0,0,0,0,0,0);
 for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:k===3&&q.s>.015?.42:1),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;pq(q.x,q.y,q.z,k===3&&q.s>.015?q.s*.62:q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st)}for(const b of RN){if(b.t<0||pn>=MAXP+38)continue;const z=2,h=Math.tan(V.fov/2)*z,f=V.f,r=V.r,u=V3.x(r,f),e=V.eye,X=(b.x-V.sx-SK[0])*h*G.cw/G.ch,Y=(b.y-V.sy-SK[1])*h;pq(e[0]+f[0]*z+r[0]*X+u[0]*Y,e[1]+f[1]*z+r[1]*X+u[1]*Y,e[2]+f[2]*z+r[2]*X+u[2]*Y,b.s*h*Math.min(1,G.cw/G.ch*1.6),.17,.060,.013,.96,0,0,0,6,0,b.sd,b.st)}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const flat=()=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const back=(m,e)=>{gl.depthRange(1,1);const u=com(G.pr,vp,e);gl.uniformMatrix4fv(u.uIV,false,m);gl.uniform1f(u.uK,lone?0:bk);gl.uniform1f(u.uFl,FALL.on?clamp(FALL.t*1.4)*clamp((4.2-FALL.t)*.8):0);quad();gl.depthRange(0,1)};
 {const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);all(vpm,em,1);back(inv4(vpm),em);gl.bindTexture(gl.TEXTURE_2D,r.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);all(vp,V.eye,2);
 {const u=com(G.pt,vp,V.eye);gl.uniform1f(u.uFl,FALL.on?1-Math.exp(-Math.max(0,FALL.t-.12)*1.5):0);bindT(G.pt,'uRef',3,G.rf.t);one(MD.floor)}
 back(iv,V.eye);glass();flat();
 resolveBloom(.95,.88); // 气浪：每一圈在画面上的哪里、多大
 let sn=0;for(const w of SW){if(w.a<=.004||sn>5)continue;const p=[LI.m[0]*.6,mix(LI.m[1],V.eye[1],clamp(w.z/9)),w.z],z=V3.dot(V3.sub(p,V.eye),V.f);if(z<.35)continue;const q=proj(p);SWU.set([q[0],q[1],Math.min(3,w.r/(z*tf*2)),w.a*clamp((z-.35)/1.2)*(calm.matches?.25:1)],sn*4);sn++}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);if(c.uCk)bindT(G.pc,'uCk',2,G.ck||G.nz);const e1=proj(V.rayP||LI.m);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,V.gr??.012);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform1f(c.uDg,V.dg);gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);gl.uniform4fv(c.uSw,SWU);gl.uniform1i(c.uSn,sn);quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：金狮吸气、吼回来、琉璃灯一盏一盏炸开、盖章、狮王的锣鼓、小猫一声「喵」。全部当场算出来，没有录音 =====
class SSnd{
  /* 最重的那一下离叫它多少秒（量出来的，check.mjs sync）。喇叭自己慢多少看 lag()。inhale 是吸到最满断掉的那一刻，roar 是喉咙撕开的那一刻，meow 是嘴巴张开的那一刻，allroar 是第一下重击 */
  static HIT={inhale:2.54,count:.011,go:.011,roar:.13,lampx:.011,tick:.01,stamp:.16,crackx:.005,win:.56,record:.56,meow:.075,flop:.011,allroar:.25,ui:.01,no:.01,swish:.075,flip:.077,pick:.01,step:.02};
  /* 每样东西放多大。roar 五种大小、stamp 六种叫法 */
  static G={amb:.03,inh:.15,count:.5,go:.62,roar:[.203,.292,.428,.79,.8],lamp:.62,tick:.34,stamp:[.3,.37,.8,.66,.75,.84],crack:.66,meow:.46,flop:.8,all:.75,win:.56,rec:.54,ui:.42,no:.62,swish:.175,flip:.275,pick:.65,step:.57};
  /* 五种大小的狮吼，x 是多少 */
  static LI=[.1,.3,.55,.8,1];
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={lp:[24,.56],ti:[6,.05],dr:[3,.3],gu:[3,1.2],zg:[4,.5],fang:[4,.24],zhu:[4,.14],ke:[4,.14],fan:[3,.34]};
  static SR={wu:16000,r0:32000,r1:32000,r2:32000,r3:32000,r4:32000,aw:32000,xi:32000,lp:32000,mw:32000,fp:32000,s0:32000,s1:32000,s2:32000,s3:32000,s4:32000,s5:32000,luo:32000,suo:24000,gu:32000,cha:32000,zl:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.lv=[];this.wn=0;this.qt=false;this.qs=0;
    this.q=['ir','xi','dr','go','ke','fang','silk','r4','r2','lp','cx','ti','s2','s1','s0','s5','r3','s4','r0','r1','s3','mw','fp','fan','mu','zhu','wu','gu','zg','zhen','cha','luo','suo','zh','zl','aw'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(SSnd.SE[j.k]||0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={xi:[2.5,2.3,420,1050,.7,.9],dr:[.2,.002,210,130,1.6,2.4],go:[.07,.001,950,800,4,2.6],lp:[.12,.0006,3900,2600,1.6,1.3],ti:[.025,.0005,7000,6500,2,.8],cx:[.3,.0006,4600,2400,.6,1.5],fp:[.3,.002,180,110,1.4,2.6],ke:[.03,.0006,1500,1200,2,1.6],fang:[.03,.0006,1100,950,3,1.8],zhu:[.04,.0006,1300,1000,3,1.6],mu:[.07,.001,420,330,3,2.2],silk:[.26,.08,2600,4600,.8,.9],fan:[.2,.07,3200,5200,.9,.9],gu:[.25,.002,170,100,1.4,2.4],zg:[.12,.001,420,300,1.6,1.8],zhen:[.3,.002,160,90,1.2,2.6],cha:[.3,.002,5200,4200,.6,.8],luo:[1.1,.004,520,430,.7,1.2]};
  _fb(k,o){const p=SSnd.FB[k]||(k[0]==='s'&&k[1]<9?[k[1]>2?1:.3,.003,200,110,1.1,2.8]:k[0]==='r'||k==='aw'?[2.3,.14,520,230,.6,2.2]:0);if(!p)return SSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t)+(k[0]==='s'&&k[1]<9?.156:0),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);if(k==='xi')v.gain.linearRampToValueAtTime(0,t+D+.03);else v.gain.setTargetAtTime(0,t+p[1],D/4.5);s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(SSnd.SE[k]||this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 灯、鼓、手上的动作：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 狮吼、大铜章走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下（狮吼、盖章），c 琉璃灯和数字；P 是左到右五条线，轻便的声音公用 */
  static BK='dwhec';
  _bus(){const c=this.c,b={n:0};for(const k of SSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.c.connect(b.h);const w=c.createGain();w.gain.value=.17;b.c.connect(w);w.connect(b.w);
    b.P=[-.75,-.38,0,.38,.75].map(x=>{const n=c.createStereoPanner?c.createStereoPanner():c.createGain();if(n.pan)n.pan.value=x;n.connect(b.c);return n});b.ns=[...b.P,w,...[...SSnd.BK].map(k=>b[k])];return this.b=b}
  /* 让一让：n 降到 a，h 秒后回来 */
  _dk(n,a,h,q=.09,at=.004){const g=this.b[n].gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,at);g.setTargetAtTime(1,t+h,q)}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(w){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<(w?1700:700)))}
  /* 能不能出声。静了 1.2 秒，自己醒 */
  _ok(){if(this.qt&&this.c&&this.c.currentTime-this.qs>1.2)this.wake();return !this.qt&&this.live()}
  /* 打开总闸。回音隔 w 秒才开，等静之前的尾巴散掉 */
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  /* 隔不到 d 秒又叫：不理 */
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  _no(k,d){return !this._ok()||this._gap(k,d)}
  /* 喇叭还要慢多少秒（蓝牙会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running')c.resume().catch(()=>{});
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this.amb(true)}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.ra=this.as=null;this.gp={};this.cl=this.still=false;this.nb=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来。只设这一次：麦克风要用另一档，由 2v-voice.js 换来换去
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
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}let hs;if(o.hs){hs=this._bq('highshelf',.7,o.hs);x.connect(hs);x=hs;ns.push(hs)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;V.hs=hs;return V}
  /* 一直转的一段：g 从 0 慢慢开到 */
  _loop(k,to,S,o=0,ns=[]){const c=this.c,t=this.t,s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,o);const v=this._go([s],[s,g,...ns],1e9,k);v.f=g;v.s=s;v.S=S;return v}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _p(x){x=+x||0;return x<-1?-1:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 房间：一层低低的空气、一层更慢的 ---------- */
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._has('wu')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},150);return}if(!this.as)this.as=[[1,1],[.79,.75]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('wu');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 大事要来：正在静也放行；刚叫醒、声音还没真的开也先排着 */
  _big(){this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);this._wake(1);return true}
  /* 轻便的一声（铜钱、元宝用）：只有两个零件，左右走公用的五条线。i 第几个版本 */
  _q(k,t,g,r,p,i,S){if(!this._rd(k))return SSnd.NV;const c=this.c,s=c.createBufferSource(),f=c.createGain(),L=SSnd.SL[k],n=i==null?this._nx(k,L[0]):i;s.buffer=this.buf(k);s.playbackRate.value=r;f.gain.value=g;s.connect(f);f.connect(this.b.P[Math.round((p+1)*2)]);s.start(t,n*L[1],L[1]-.001);const v=this._go([s],[s,f],t+L[1]/r,k);v.f=f;v.g=g;v.t=t;v.S=S;return v}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* ---------- 金狮吸一大口气：越吸越低、越满，刚好接着吼。麦克风开着，所以小小声，也不要回音 ---------- */
  inhale(d=2.57){if(!this._big()||this._gap('in',.3))return;d=+d>.5?+d:2.57;this._off('i',.03);for(const s of'wrplmt')this._off(s,.25);this.play('xi',{g:SSnd.G.inh,r:Math.max(.5,Math.min(3,2.57/d)),to:this.b.h}).S='i'}
  /* 三、二、一：轻轻的一声鼓，短，收得快 */
  count(k=1){if(!this._big()||this._gap('co',.1))return;k=k|0;k=k<1?1:k>3?3:k;this.play('dr',{i:3-k,g:SSnd.G.count*[1,.86,.74][k-1],to:this.b.h}).S='i'}
  /* 「吼！」很短一声木头。0.12 秒以后一点声音都没有，让人吼 */
  go(){if(!this._big()||this._gap('go',.2))return;this._off('i',.02);this._off('w',.04);this.play('go',{g:SSnd.G.go,to:this.b.h}).S='i'}
  /* ---------- 金狮吼回来。先挑大小最近的一份，再把长短调到刚好（T 可以自己给，不给就照 x 算） ---------- */
  roar(x=.5,T){if(!this._big()||this._gap('ro',.3))return;x=this._k(x);T=+T>.4?+T:.95+1.75*x;const L=SSnd.LI,H=j=>this._has('r'+j);let j=-1;for(let i=0;i<5;i++)if(H(i)&&(j<0||Math.abs(L[i]-x)<Math.abs(L[j]-x)))j=i;if(j<0)j=2;
    if(!this.o.ctx)this.lb=[[x,T],performance.now(),this.c.currentTime];this._off('r',.05);this._off('w',.1);this._off('i',.02);this._e1();const V=this.play('r'+j,{g:SSnd.G.roar[j]*Math.pow(10,(SSnd.lu(x)-SSnd.lu(L[j]))/20),r:Math.max(.72,Math.min(1.3,(.95+1.75*L[j])/T)),to:this.b.e,hs:2300});V.S='r';this.ra=V}
  /* 吼多大力就多响（400 毫秒，分贝） */
  static lu(x){const L=[[0,-19],[.15,-17],[.3,-14],[.55,-10],[.8,-7.6],[1,-6]];let i=0;while(i<4&&x>L[i+1][0])i++;const[a,b]=[L[i],L[i+1]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}
  /* 声部快满了：小声的就不放了 */
  _fu(n=19){return this.V.size>=n}
  /* 最重的那条线：开到满 */
  _e1(){const g=this.b.e.gain,t=this.t;g.cancelScheduledValues(t);g.setValueAtTime(1,t)}
  /* ---------- 一盏琉璃灯炸开。i 第几盏（一盏一个音，越后面越高），p 左右，x 吼多大。同时最多九盏，多了先收最早的；吼声的高音让出来，玻璃才听得清楚 ---------- */
  lampx(i=0,p=0,x=.5){if(!this._ok())return;i=Math.max(0,Math.min(23,Math.round(+i||0)));x=this._k(x);const c=this.c,L=this.lv=this.lv.filter(v=>!v.x&&v.end>c.currentTime);while(L.length>8)L.shift().stop(.03);const v=this._q('lp',this.t,SSnd.G.lamp*(.66+.34*x),this._r(.994,1.006),this._p(p)*.95,i,'l');if(!v.f)return;L.push(v);const V=this.ra;if(V&&V.hs&&!V.x&&!this._gap('ld',.03)){const t=this.t,h=V.hs.gain,e=this.b.e.gain;h.cancelScheduledValues(t);h.setTargetAtTime(-6-3*x,t,.012);h.setTargetAtTime(0,t+.11,.06);e.cancelScheduledValues(t);e.setTargetAtTime(.94,t,.008);e.setTargetAtTime(1,t+.07,.06)}}
  /* 分数往上跳：很细很快的一串金属声，越高越尖。每一格都叫也没关系，自己会挑 */
  tick(q=0){if(!this._ok()||this._fu(20)||this._gap('tk',.036))return;q=this._k(q);this._q('ti',this.t,SSnd.G.tick*(.8+.4*q),.72*Math.pow(2,1.15*q),this._r(-.35,.35),null,'t')}
  /* 盖章每一级多响（400 毫秒，分贝） */
  static SU=[-21,-19.4,-16.5,-11.6,-9.3,-7.3];
  /* ---------- 盖章。0 蚊子叫、1 小猫叫：闷闷的一下，漏气；2 公鸡啼；3 老虎吼；4 狮子吼；5 狮吼功：大铜章砸下来，加锣。章先带着风下来，0.16 秒落地 ---------- */
  stamp(k=0){if(!this._big()||this._gap('sp',.2))return;k=Math.max(0,Math.min(5,Math.round(+k||0)));const t=this.t;for(const v of this.V)if(v.S==='r')v.f.gain.setTargetAtTime(.42,t+.08,.05);this._e1();let j=k;if(!this._has('s'+k)){this._rd('s'+k);for(let i=0,b=9;i<6;i++){const q=Math.abs(i-k)+(i<k?.5:0);if(q<b&&this._has('s'+i)){b=q;j=i}}}this.play('s'+j,{t,g:SSnd.G.stamp[j]*Math.pow(10,(SSnd.SU[k]-SSnd.SU[j])/20),to:k>2?this.b.e:this.b.h,w:[.03,.03,.06,.1,.12,.12][k],hs:k>4?1500:0}).S='p'}
  /* 手机屏幕裂开：近在耳边的一声厚玻璃 */
  crackx(){if(!this._big()||this._gap('cx',.2))return;const t=this.t;for(const v of this.V)if(v.k==='s5'&&!v.x&&v.hs){const h=v.hs.gain,p=v.f.gain;h.setTargetAtTime(-13,t+.012,.012);h.setTargetAtTime(0,t+.5,.14);p.setTargetAtTime(.84,t+.02,.02);p.setTargetAtTime(1,t+.45,.12)}  // 章的高音让出来，裂缝一路跑开才听得清楚
    this.play('cx',{g:SSnd.G.crack,to:this.b.e,w:.03}).S='p'}
  /* ---------- 小猫「喵～」。嘴巴在 HIT.meow 张开。前面还在响的先收掉 ---------- */
  meow(){if(!this._big()||this._gap('mw',.2))return;for(const s of'wrpl')this._off(s,.06);if(!this._rd('mw')){const t=performance.now(),f=()=>{if(this._has('mw')){this.gp.mw=-9;this.meow()}else if(performance.now()-t<500)setTimeout(f,25)};f();return}this.play('mw',{g:SSnd.G.meow,to:this.b.h,w:.05}).S='m'}
  /* 「小猫」盖章：低低的「嘭」，一枚小铃铛滚两下 */
  flop(){if(!this._big()||this._gap('fl',.2))return;this.play('fp',{g:SSnd.G.flop,to:this.b.h,w:.07}).S='p'}
  /* ---------- 大家一起吼，整座殿震塌：三次重击在 .25、.75、1.25 秒 ---------- */
  allroar(){if(!this._big()||this._gap('ar',.5))return;this._off('r',.16);this._e1();if(!this.o.ctx&&!this.B.aw&&!this.D.aw){this._rd('aw');this.gp.ro=-9;this.roar(1);this.play('s5',{g:SSnd.G.stamp[5]*.8,t:this.t+.09,to:this.b.e}).S='p';return}this.play('aw',{g:SSnd.G.all,to:this.b.e}).S='r'}
  /* ---------- 狮王：小鼓滚起来，.56 秒大鼓大锣一声、金狮又吼一声；唢呐四句，鼓打狮子舞的点子，3.3 秒最后一声大的，收 ---------- */
  static W=(()=>{const q=.172,O=.552,b=O+8*q,e=b+8*q;return{q,O,b,e,N:[[O,2.7*q,79],[O+3*q,.9*q,81],[O+4*q,1.8*q,84],[O+6*q,1.9*q,86],[b,2.7*q,88],[b+3*q,.9*q,86],[b+4*q,.88*q,84],[b+5*q,.88*q,86],[b+6*q,.88*q,88],[b+7*q,.9*q,91],[e,.86,91]]}})();
  /* 赢和破纪录共用：s 放一样，Z 编钟，C 仓（一排鼓、镲一起），H 一声短的狮吼 */
  _band(t,G){const R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+(k==='suo'?0:R(0,.002)),g:G*g,r:r||1,w:.14},o));v.S='w';return v},Z=(d,g,...F)=>{for(const f of F)s(d,f>470?'zh':'zl',g,f/(f>470?880:220),{D:[.6,.22],w:.2})},C=(d,g,D,to)=>{s(d,'zhen',g,1,{D,to});s(d,'cha',g*.42,1,{D:D||[.4,.24],to})},H=(d,g,T)=>s(d,'r3',g,1.04,{o:SSnd.HIT.roar-.01,D:[T,.13],to:this.b.h,w:0});return{s,Z,C,H}}
  win(){if(!this._big()||this._gap('wi',2))return;this._off('w',.2);this._off('r',.3);this._off('p',.3);const{q,O,b,e}=SSnd.W,t=this.t,id=++this.wn,L=[],{s,Z,C,H}=this._band(t,SSnd.G.win),A=(d,f)=>L.push([d,f]);
    A(0,()=>s(0,'suo',.62,1,{t,w:.18}));[0,.1,.19,.27,.335,.39,.435,.475,.51].forEach((d,j)=>A(d,()=>{s(d,'zg',.2+.06*j,.92+.02*j,{p:j&1?.3:-.3});if(j&1)s(d+.004,'cha',.08+.02*j,1.05,{D:[.05,.02],p:-.2})}));
    A(O,()=>C(O,1.5,null,this.b.h));A(O,()=>{s(O,'luo',.6,.84,{D:[.9,.4]});H(O,1.05,.74)});A(O,()=>Z(O,.22,196,392,587.33,783.99));
    /* 狮子舞的鼓点：咚、咚咚、锵；咚咚咚咚、锵；最后七星鼓一路滚到底 */
    const bar=(x,P)=>P.forEach(([i,k,g],j)=>A(x+i*q,()=>{const d=x+i*q;if(k){s(d,'cha',.28*g,1.04,{D:[.1,.06],p:.15});s(d,'zhen',.34*g,1.1,{D:[.12,.05]})}else s(d,'gu',.66*g,1+.02*(j%3),{D:[.2,.1]})}));
    bar(O,[[2,0,.6],[3,0,.7],[4,1,1],[5,0,.6],[5.5,0,.6],[6,0,.9],[7,1,.9]]);A(b,()=>{C(b,.7,[.5,.3]);s(b,'luo',.42,1.02,{D:[.6,.3]});Z(b,.2,261.63,392,659.25)});bar(b,[[1,0,.7],[1.5,0,.7],[2,1,1],[3,0,.8]]);
    for(const[x,...F]of[[O+4*q,261.63,523.25],[O+6*q,293.66,587.33],[b+4*q,261.63,523.25],[b+6*q,329.63,659.25]])A(x,()=>Z(x,.16,...F));
    for(let j=0;j<14;j++){const d=b+4*q+j*4*q/14;A(d,()=>{s(d,'zg',.2+.05*j,1+.015*j,{p:j&1?.3:-.3});if(j%3===0)s(d,'cha',.1+.02*j,1.05,{D:[.07,.03]})})}
    A(e,()=>{C(e,1.25,[.5,.2],this.b.h);s(e,'luo',.8,.8,{D:[.42,.2]})});A(e,()=>{Z(e,.24,196,392,587.33);Z(e,.2,783.99,1174.66);H(e,.5,.3)});this._song(L,t,()=>this.wn===id)}
  /* ---------- 一个人破纪录：小鼓滚起来，.56 秒一声大的，金狮吼一声，三下往上，再一声 ---------- */
  record(){if(!this._big()||this._gap('rc',1))return;this._off('w',.1);this._off('r',.3);const t=this.t,id=++this.wn,L=[],{s,Z,C,H}=this._band(t,SSnd.G.rec),A=(d,f)=>L.push([d,f]),T=.552;[0,.13,.24,.33,.4,.46,.505].forEach((d,j)=>A(d,()=>s(d,'zg',.3+.09*j,.98+.03*j,{p:j&1?.3:-.3})));A(T,()=>C(T,1.5,[.6,.26],this.b.h));A(T,()=>{s(T,'luo',.62,.92,{D:[1,.4]});H(T,1.05,.7)});A(T,()=>Z(T,.22,196,392,587.33));
    [587.33,783.99,1174.66].forEach((f,j)=>{const d=T+.688+.172*j;A(d,()=>{Z(d,.22,f/2,f);s(d,'gu',.55+.1*j);s(d,'zg',.4,1.05+.05*j)})});const z=T+.688+.172*4;A(z,()=>C(z,1.05,[.5,.26],this.b.h));A(z,()=>{s(z,'luo',.5,1.1,{D:[.7,.3]});Z(z,.24,392,783.99,1567.98)});this._song(L,t,()=>this.wn===id)}
  /* 要提早离开那个画面：赢的音乐慢一点收 */
  stopg(){this.wn++;this._off('w',.4)}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
  /* 换画面：上一个画面还在响的慢慢收掉 */
  swish(){if(this._no('si',.05))return;this.wn++;for(const s of'wrpm')this._off(s,.4);this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  flip(){if(this._no('fp',.06))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
  pick(){if(this._no('pi',.03))return;this.play('fang',{g:SSnd.G.pick,r:this._r(.95,1.06),to:this.b.h,w:.06})}
  step(){if(this._no('st',.025))return;this.play('zhu',{g:SSnd.G.step,r:this._r(.96,1.05),to:this.b.h,w:.04})}
  /* ---------- 停：五十毫秒内连底下的环境声、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） ---------- */
  stop(){this.wn++;this.want=false;clearTimeout(this.tw);const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of SSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.cl=true;this.still=false;b.X=1;for(const v of[...this.V])v.stop(.03);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* ---------- 静：跟 stop 一样快，但是小声的要等 wake() 或 1.2 秒后才准出声；大事照样放行 ---------- */
  hush(){this.wn++;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of SSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。麦克风一开一关，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢）。换了新的，刚才那一声狮吼如果没响过就从头再来 */
  wake(){if(this.qt){this.qt=false;if(this.c){this._gate(.5);this._wake(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
    const f=()=>{if(this.wk!==id||!this.on||this.hid)return bye();let c=this.c;const p=performance.now(),mv=c.currentTime!==T,run=c.state==='running';if(run&&mv){z=0;bye();if(this.want&&!this.as&&!this.qt)this.amb(true)}
      else if(!run){z=0;if(c.state!=='closed')up(c)}else if(p-P>40&&++z>2){z=0;sk++;c.suspend().then(()=>up(c)).catch(()=>{})}
      if(!(run&&mv)&&(c.state==='closed'||p-t0>480&&(!run||sk))){if(!c1){c1=this._ctx();if(c1)up(c1)}else if(c1.state==='running'&&c1.currentTime>0){const l=this.lb,h=l&&p-l[1]<2600&&c.currentTime<l[2]+.03;this._new(c1);c1=null;c=this.c;if(this.want)this.amb(true);if(h)this.roar(...l[0])}else up(c1)}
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
    bank=function*(d,t0,M,gl=0,gt=.2,ch=0,ct=.4){const H=128,i0=t0*SR|0,N=d[0].length-i0,A=d[0],B=d[1];let z=0;for(const[f,a,T,ri,p,bf,bd]of M){if(f>SR*.45)continue;const n=min(N,T*1.6*SR|0),kd=exp(-6.9/T*H/SR),k2=exp(-2.8/T*H/SR),kr=exp(-H/SR/ri),jt=ch*min(1,f/1600),cn=max(gl?gt*6:0,ch?ct*5:0)*SR,q0=U(0,6.283),ph=U(0,6.283),g0=min(1,1-p),g1=min(1,1+p),cq=cos(p*1.2)*g1,sq=sin(p*1.2)*g1;let e=a*1e-3,x=cos(ph)*e,y=sin(ph)*e,D=.66,E=.34,K=1,c=0,s=0;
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
    /* 并排的几个版本弄成听起来一样大声（看前 .2 秒的力气；高音耳朵比较灵，压一点） */
    eq=function*(d,[N,L],w=.2){const E=[];for(let s=0;s<N;s++){let e=1e-9,y=0;const a=round(s*L*SR),n=min(w,L)*SR|0,q=1-exp(-6.28*1500/SR);for(const c of d)for(let i=0;i<n;i++){const x=c[a+i];y+=(x-y)*q;const h=x+(x-y)*.7;e+=h*h}E.push(sqrt(e));if(s%4===3)yield}const m=min(...E);for(let s=0;s<N;s++){const g=m/E[s],a=round(s*L*SR),b=min(d[0].length,round((s+1)*L*SR));for(const c of d)for(let i=a;i<b;i++)c[i]*=g;if(s%6===5)yield}return d},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=SSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){yield*f(d,s*L+.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    /* 一块金砖自己的共振：长方块，不成倍数，越高散得越快。f 最低那个音，T 几秒散完，br 多亮（1 平常），n 只要前几个 */
    const BAR=[[1,1,1],[1.49,.5,.8],[1.93,.55,.72],[2.63,.85,.6],[3.28,.42,.5],[4.12,.5,.4],[5.05,.42,.32],[6.43,.3,.24],[7.9,.2,.17]],
    bar=(d,t,f,g,T,br=1,p=0,n=9)=>{const e=Math.log2(br);for(let i=0;i<n;i++){const[x,a,s]=BAR[i];mode(d,t,f*x*U(.985,1.015),g*a*pow(x,e),T*s,{a:.00025,p:p+(d[1]?U(-.12,.12):0),c:i&1})}},
    /* 碰到的那一下：h 多硬（1 是金属碰金属） */
    tap=(d,t,g,h=1,p=0)=>{nw(d,t,.00012/h,g*1.1,{p});burst(d,t,.005,4200*h,2600*h,.8,g*.9,{a:.00008,p});burst(d,t,.022,1500*h,800*h,.8,g*.75,{a:.0003,p})},
    /* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
    thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
    /* 把算好的一小段 s（m0 开始，长 m）贴进去：r 快慢 */
    mix=(d,t,s,m0,m,r,g,p=0)=>{const i0=t*SR|0,n=min(d[0].length-i0,(m-2)/r|0),A=d[0],B=d[1],gl=g*min(1,1-p),gr=g*min(1,1+p);for(let i=0;i<n;i++){const x=i*r,j=x|0,f=x-j,y=s[m0+j]*(1-f)+s[m0+j+1]*f;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
    seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
    /* 嗓子。声带一下一下开合：f 一秒几下、oq 打开多久、j 快慢多不整齐、sh 大小多不整齐、sb 一下大一下小（低八度的粗声）。
       粗：大猫的声带是一股一股冲开的，每一股头一下最重、后面几下越来越弱，rf 一秒几股、rd 弱多少、kn 每一股冲开时撕出来的气；
       nz 跟着声带喷的气、nb 一直漏的气；再经过嘴巴 F=[[共振在哪里, 多尖, 多大]…]，最后 dr 撕开。c.e 记下每一毫秒多用力，别的层照着它走 */
    vox=function*(n,c){const y=new Float32Array(n),H=32,dt=H/SR,z=(f,T)=>{let v=f(0);const q=1-exp(-dt/T);return t=>v+=(f(t)-v)*q},_=()=>0,f=z(c.f,c.ft||.006),a=z(c.a,.002),oq=z(c.oq,.01),sb=z(c.sb||_,.01),rd=z(c.rd||_,.01),nz=z(c.nz||_,.008),nb=z(c.nb||_,.006),kn=z(c.kn||_,.008),dr=z(c.dr||_,.01),R=c.F.map(()=>flt()),M=c.F.map(q=>typeof q[0]==='function'?z(q[0],.011):null),Q=c.F.map(q=>typeof q[2]==='function'?z(q[2],.011):null),G=c.F.map((q,i)=>Q[i]?0:q[2]*(i&1?-1:1)),N=R.length,E=c.e=new Float32Array((n/H|0)+2),kd=exp(-1/(SR*(c.kt||.0035)));c.F.forEach((q,i)=>{if(!M[i])R[i].set(q[0],q[1])});
      let ph=.99,rate=1,A=1,cy=0,gi=0,gn=1,re=1,GA=1,ga=1,kk=0,am=0,O=.5,o=.5;
      for(let b=0;b<n;b+=H){const t=b/SR,F0=f(t)*(c.w?1+c.w(t):1),st=F0/SR,a0=a(t),j=c.j(t),s=c.sh(t),B=sb(t),D=rd(t),Z=nz(t),W=nb(t),K=kn(t),q=dr(t),e=min(n,b+H),da=(a0-am)/H;o=oq(t);for(let i=0;i<N;i++){if(M[i])R[i].set(M[i](t),c.F[i][1]);if(Q[i])G[i]=Q[i](t)*(i&1?-1:1)}
        for(let i=b;i<e;i++){am+=da;ph+=st*rate;if(ph>=1){ph-=1;cy^=1;if(++gi>=gn){gi=0;gn=c.rf?max(1,round(F0/c.rf(t)*U(.74,1.28))):1;re=U(.7,1.12);kk=1}const p=gn>1?gi/(gn-1):0;GA=max(.03,1-D*re*pow(p,.7));rate=1+j*rn()+(cy?-.12:.12)*B+.09*D*(.45-p);A=(1+s*rn())*(cy?1-B:1)*GA;O=o*(1+.12*rn())}
          const x=ph/O,r=rn();let g=0,u=0;if(x<1){g=x*(2-3*x)*A;u=x*x*(1-x)*6.75*A}ga+=(GA-ga)*.02;kk*=kd;const v=(g+r*(u*Z+kk*K))*am+r*W*ga;let w=0;for(let m=0;m<N;m++)w+=R[m].bp(v)*G[m];y[i]=q>.01?tanh(w*q)/q:w}
        E[b/H]=am*ga;if((b&255)===224)yield}return y},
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
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>1?s[h]:s[0]||s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}},
    /* 尾巴接回头上，变成一圈：只留前 D 秒 */
    wrap=(d,D)=>{const m=D*SR|0;return d.map(c=>{for(let i=m;i<c.length;i++)c[i-m]+=c[i];return c.slice(0,m)})};
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,lim,end,cut,eq,ev,tap,thud,bar,mix,wrap,seg,vox,fold,roam,hall,add}}
  /* 一面大铜锣的共振。低的一个一个写，往上密密一片；越高的越晚才涌出来（力气从低的一层一层传上去），也越快散掉。F 大小，B 涌得多慢，L 散得多慢，n 上面几个，br 多亮 */
  static gong(k,F,{B=1,L=1,n=300,br=1,lo=1,top=12500}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*12/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[41,.2],[62,.35],[88,.5],[107,.65],[131,.85],[162,1],[183,.7],[203,.95],[235,.75],[262,1],[285,.65],[303,.95],[338,.75],[371,.8],[404,.7],[446,.8],[489,.65],[531,.7]])add(f*F,a*lo);
    for(let i=0;i<26;i++)add((235+(i+U(0,1))*14.5)*F,.2*(lo+br));  // 中间补密，跟上面那一片接得起来
    for(let i=0;i<n;i++){const f=560*pow(top/560,(i+U(0,1))/n)*F,o=Math.log2(f/3400)/.95;add(f,br*.5*(1-.3*Math.exp((560-f/F)/300))*(1+.5*Math.exp(-o*o))/(1+pow(f/12000,2)))}return M}
  /* 五种大小的嗓子（r0 到 r4）。fp 最高那一刻几赫、f1 f2 开头收尾是它的几成、tp 什么时候最高；Q0 Qp Q2 两片声带差多少（越小越乱）；p0 pp 多用力；m 喉咙多短（大狮子长，所以小）；
     o0 低吼的时候嘴开多少、F1 F2 嘴张最大时的共振、bw 多糊；gr 低吼多大、te 撕开那一下多大、at 什么时候最大、su re 怎么收；lp 高音从哪里开始少、dr 撕裂；gs 推胸口的低频、gn 撕开那一下的气 */
  /* 这么大的吼，吼到 T 的几成会再撕开一次（画面可以跟着再震一下） */
  static surge(x){let j=0;for(let i=1;i<5;i++)if(Math.abs(SSnd.LI[i]-x)<Math.abs(SSnd.LI[j]-x))j=i;return(SSnd.LV[j].bt||[]).map(b=>b[0])}
  static SE={r0:707,r1:404,r2:202,r3:404,r4:101,aw:101};  // 狮吼每次都用同一串随机数：这几份量过最像狮子
  static LV=[
    {fp:150,f1:.7,f2:.5,tp:.34,Q0:.8,Qp:.97,Q2:.7,p0:1.8,pp:2.8,a0:.07,flu:.03,fl3:1.6,nz:.3,m:1.35,o0:.6,F1:600,F2:1450,bw:1.3,gr:.3,te:.95,at:.3,su:.6,re:.6,lp:3600,dr:1.6,wet:.2,rt:1,gs:0,gn:.1},
    {fp:80,f1:.691,f2:.579,tp:.346,Q0:.71,Qp:.99,Q2:.741,p0:1.182,pp:4.16,a0:.08,flu:.036,fl3:1.371,nz:.367,m:.956,o0:.68,F1:450,F2:1448,bw:1.166,gr:.311,te:.653,at:.427,su:.648,re:.648,lp:3007,dr:2.334,wet:.293,rt:1.117,gs:.049,gn:.144,fd:1.55},
    {fp:74,f1:.772,f2:.452,tp:.328,Q0:.869,Qp:.921,Q2:.679,p0:1.532,pp:2.896,a0:.054,flu:.037,fl3:1.611,nz:.218,m:.746,o0:.895,F1:568,F2:1543,bw:.906,gr:.35,te:.645,at:.483,su:.932,re:.644,lp:2586,dr:2.179,wet:.275,rt:1.512,gs:.05,gn:.191,fd:1.91,bt:[[.53,.96,.99]]},
    {fp:66,f1:.657,f2:.372,tp:.171,Q0:.871,Qp:.844,Q2:.674,p0:1.989,pp:2.593,a0:.076,flu:.016,fl3:1.16,nz:.141,m:.671,o0:.657,F1:525,F2:1356,bw:.805,gr:.377,te:.814,at:.295,su:.752,re:.504,lp:3805,dr:1.884,wet:.309,rt:2.325,gs:.11,gn:.177,fd:1.011,bt:[[.49,.88,.97],[.78,1.02,.94]]},
    {fp:63,f1:.657,f2:.372,tp:.171,Q0:.871,Qp:.844,Q2:.674,p0:1.989,pp:2.593,a0:.076,flu:.016,fl3:1.16,nz:.141,m:.671,o0:.657,F1:525,F2:1356,bw:.805,gr:.377,te:.814,at:.295,su:.752,re:.504,lp:3805,dr:1.884,wet:.309,rt:2.325,gs:.11,gn:.177,fd:1.011,bt:[[.49,.88,.97],[.78,1.02,.94]]}];
  /* ---------- 狮吼。先是胸口一口低吼滚上来，闭一下气，喉咙撕开，涌到最大，再一路掉下来，最后喘一口。声带是真的照物理算的（kit 的 fold）。
     真的狮子一口气吼一秒多一点，所以长的吼是连着吼两三口：bt=[[第几成再撕开, 多用力, 音高几倍]…]，每一口中间喉咙合一下 ---------- */
  static*li(k,x,o={}){const{min,max,exp,pow,abs,sin,tanh}=Math,SR=k.SR,S=k.seg,U=k.U,T=o.T||.95+1.75*x,p=Object.assign({},SSnd.LV[max(0,SSnd.LI.findIndex(v=>v>=x-.01))],o.p),tb=SSnd.HIT.roar-.01,sec=o.sec||T+.75+1.35*x,d=k.buf(sec,2),N=d[0].length,n=min(N,(T+.74)*SR|0),[L,R]=d,
      B=[[tb,1,1],...(p.bt||[]).map(([q,g,r])=>[q*T,g,r])].map(([t,g,r],i,a)=>({t,g,r,e:i<a.length-1?a[i+1][0]-.035:T,l:i===a.length-1})),PT=(h,f)=>S([...h,...B.flatMap((b,i)=>f(b,b.e-b.t,i))]),tp=b=>max(.06,p.tp*(b.e-b.t+.12)-.06),
      f1=p.fp*p.f1,f2=p.fp*p.f2,Q3=(a,b,c)=>PT([[0,a],[tb-.01,a]],(q,D)=>[[q.t+.03,a+(b-a)*.7],[q.t+tp(q),b],[q.t+max(tp(q)+.05,.62*D),b*.92+c*.08],[q.e,c]]),op=(c,u)=>PT([[0,c+(u-c)*p.o0*.5],[tb,c+(u-c)*p.o0*.5]],(q,D)=>{const v=c+(u-c)*(.55+.45*q.g);return[[q.t+.05,c+(v-c)*.75],[q.t+tp(q),v],[q.t+max(tp(q)+.04,.55*D),v*.92+c*.08],[q.e,q.l?c:c+(v-c)*.3]]}),
      a=[k.roam(3),k.roam(9),k.roam(28)];
    const c={f:PT([[0,f1],[tb-.01,f1*1.08]],(q,D)=>[[q.t+.03,(f1+(p.fp-f1)*.7)*q.r],[q.t+tp(q),p.fp*q.r],[q.t+max(tp(q)+.05,.62*D),(p.fp*.92+f2*.08)*q.r],[q.e,(q.l?f2:f2+(p.fp-f2)*.3)*q.r],...(q.l?[[T+.3,f2*.85*q.r]]:[])]),w:()=>p.flu*(a[0]()+.7*a[1]()+.5*p.fl3*a[2]()),Q:Q3(p.Q0,p.Qp,p.Q2),
      ps:PT([[0,p.p0],[tb,p.p0]],(q,D)=>{const v=p.pp*(.7+.3*q.g);return[[q.t+.04,p.p0+(v-p.p0)*.8],[q.t+tp(q),v],[q.t+.62*D,v*.85],[q.e,q.l?1.2:p.p0*.8],...(q.l?[[T+.2,.6]]:[])]}),a0:p.a0,nz:()=>p.nz,nb:S([[0,0],...B.slice(1).flatMap(q=>[[q.t-.09,0],[q.t-.03,.05],[q.t+.03,0]]),[T+.12,0],[T+.3,.05],[T+.46,.03],[T+.7,0]]),
      a:PT([[0,0],[.014,p.gr*.5],[tb*.72,p.gr],[tb-.01,p.gr*.3]],(q,D)=>{const at=max(.05,p.at*(D+.12)-.12);return[[q.t+.014,p.te*q.g],[q.t+at,q.g],[q.t+max(at+.05,D-p.re*D*.6),p.su*q.g],...(q.l?[[T,.09],[T+.12,.02],[T+.2,0]]:[[q.e-.02,.3*q.g],[q.e+.01,p.gr*.3]])]}),
      F:[[op(300*p.m,p.F1*p.m),90*p.bw],[op(800*p.m,p.F2*p.m),130*p.bw],[2150*p.m,200*p.bw],[2950*p.m,260*p.bw],[3900*p.m,350*p.bw],[5100*p.m,500*p.bw]]};
    const y=yield*k.fold(n,c),E=c.e;let q=1e-9;for(let i=0;i<n;i++){const v=abs(y[i]);if(v>q)q=v}q=1.5*p.dr/q;yield;{let z=0;const g=1-exp(-6.28318*p.lp/SR);for(let i=0;i<n;i++){z+=(tanh(y[i]*q)-z)*g;y[i]=z;if((i&2047)===2047)yield}}
    for(const[t,l,r]of[[0,1,1],[.0113,.22,.05],[.0171,.05,.22],[.0247,-.14,.09],[.0319,.08,-.13],[.0457,.1,.05]]){const i0=t*SR|0,e=min(n,N-i0);for(let i=0;i<e;i++){L[i0+i]+=y[i]*l;R[i0+i]+=y[i]*r}yield}
    /* 推胸口的低频，跟着力气走。手机放不出来，所以压一压，150 到 400 赫也有它的影子 */
    if(p.gs){let ph=0,st=0,r=0,z=0;const f=S([[0,92],[.05,58],[tb,48],[tb+.02,74],[tb+.12,56],[.4*T,54],[.8*T,42],[1.1*T,34]]);for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;st=f(t)/SR;z+=((E[i>>5]||0)-z)*.12;r=z*p.gs*min(1,t/.01);if((i&1023)===992)yield}ph+=st;const s=tanh(sin(6.28318*ph)*2.4)*r;L[i]+=s;R[i]+=s}yield}
    /* 撕开那一下冲出来的气 */
    k.burst(d,tb,.06+.05*x,2300,900,.5,p.gn,{a:.004});yield;if(x>.7){k.thud(d,tb,.3,.72,.2);yield*k.sub(d,tb,.9,34,52,.07,2,.2,.003,.18*x);
      /* 整座山跟着动：很低的隆隆声，石头从半路开始往下掉，越掉越多，吼完了还在滚 */
      const m=(x-.6)*2.5*(p.st??1),A=k.flt(),B=k.flt(),w=k.wob(9,60,12);A.set(62,.9);B.set(125,.9);let e=0;for(let i=0;i<N;i++){if((i&31)===0){const t=i/SR;e=.5*m*min(1,max(0,t-tb)/(.4*T))*(t<T?1:exp(-(t-T)/.45))*(1+.45*w(i/N));if((i&1023)===992)yield}const r=k.rn();L[i]+=(A.bp(r)*1.5+B.bp(r)*.6)*e;R[i]+=(B.bp(r)*.6+A.bp(r)*.9)*e}
      for(let i=0;i<30*m;i++){const q=(i+U(0,1))/(30*m),t=.3*T+(.7*T+.55)*pow(q,.8),a=m*(.05+.12*q)*U(.35,1),pn=U(-.8,.8);k.thud(d,t,a,U(.8,1.7),U(.06,.13),pn);k.burst(d,t,.025,U(500,1100),380,.6,a*.8,{a:.0008,p:pn});if(i%3===2)yield}}
    const h=yield*k.hall(y,sec,p.rt);yield*k.add(d,h,0,p.wet);return o.raw?d:yield*SSnd.fin(k,d,.35+.45*x,(p.fd||1.1)*(x>.9?1.7:1))}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 东西带着风掉下来：到第 h 秒，越近越响，碰到就断 */
  static fg(k,d,h,g,f0,f1){const n=h*k.SR|0,A=k.flt(),B=k.flt();for(let i=0;i<n;i++){const x=i/n;if((i&31)===0){A.set(f0*Math.pow(f1/f0,x*x),1.1);B.set(f1*Math.pow(2.2,x),1)}const r=k.rn(),y=(A.bp(r)*1.7+B.bp(r)*.5)*g*Math.pow(x,2.4)*Math.min(1,(1-x)*40);d[0][i]+=y;d[1][i]+=y}}
  /* 漏气：两片厚皮「噗噜噜」越抖越慢，旁边一直「嘶」 */
  static*leak(k,d,t0,D,f0,f1,g){const U=k.U;let t=0,z=0;while(t<D){const x=t/D,a=g*(1-.7*x)*U(.6,1.1)*Math.min(1,.4+x*6);k.burst(d,t0+t,.03,U(330,480)*(1-.25*x),230,1.1,a*1.3,{a:.0035,p:U(-.1,.1)});k.burst(d,t0+t,.014,U(900,1300),700,1.1,a*.5,{a:.002});k.mode(d,t0+t,U(118,140)*(1-.2*x),a*.6,.04,{gl:.3,gt:.01,a:.003});t+=U(.82,1.2)/(f0*Math.pow(f1/f0,x));if(++z%4===3)yield}k.burst(d,t0,D*1.15,2700,1500,1,g*.34,{a:.05});yield}
  /* 大铜章：th 多重、dr 几面鼓、bz 铜的音、G 锣多大、st 跳起来的碎石 */
  static*zhang(k,sec,o){const{pow}=Math,U=k.U,h=SSnd.HIT.stamp,SR=k.SR,d=k.buf(sec,2),e=k.buf(1.4,2),g=k.buf(sec-h,2);SSnd.fg(k,d,h,.34,260,1200);yield;for(const[t,T,a]of[[0,.0008,2.2],[.0014,.0005,1.7],[.0042,.0012,1.4],[.0085,.0014,1]])k.nw(e,t,T,a,{p:U(-.2,.2)});k.thud(e,0,o.th,o.r,.17);k.burst(e,0,.03,3600,1500,.55,1.5,{a:.0001});yield;k.burst(e,0,.15,900,340,.5,1.7,{a:.0006});yield;
    for(let i=0;i<o.dr.length;i++){yield*k.skin(e,i*.0025,o.dr[i],.16+.05*i,1.2-.2*i,1,760,{b:1.6,p:[0,-.35,.35][i]})}if(o.sb)yield*k.sub(e,0,.9,38,62,.045,2.1,.2,.002,o.sb);
    for(const[f,a]of o.bz){for(const[x,q,T]of[[1,.8,1],[1.036,.6,.8],[1.593,.75,.8],[2.136,.7,.62],[2.295,.5,.55],[2.653,.55,.45],[2.917,.45,.42],[3.598,.4,.32],[4.06,.35,.27],[5.13,.3,.2]])k.mode(e,0,f*x*U(.985,1.015),a*q*.42,.5*T,{gl:.02,gt:.02,a:.0005,p:U(-.4,.4)});yield}  // 铜块压在石头上：不成倍数，很快就停
    yield*k.bank(g,0,SSnd.gong(k,o.G,{br:o.br,lo:1.4,n:o.n,L:o.L,B:.7}),.03,.2,.014);yield*k.end(g,.8,1.4);yield*k.lvl(e,0,e[0].length,.3*SR|0,1,2.2);
    for(let i=0;i<o.st;i++){const x=(i+U(0,1))/o.st,t=h+.04+.75*pow(x,1.5),a=(.5-.4*x)*U(.3,1),p=U(-.8,.8);k.nw(d,t,.00014,a*.7,{p});k.burst(d,t,.01,U(1200,2600),800,.7,a,{a:.0002,p});k.ms(d,t,1,.15,a*.6,[[470,.8,.05],[830,.9,.035],[1390,.6,.02]],{a:.0003,p});if(i%4===3)yield}
    const i0=h*SR|0;for(const c of[0,1]){const D=d[c],E=e[c],Q=g[c];for(let i=0;i<Q.length&&i0+i<D.length;i++){D[i0+i]+=Q[i]*o.gg*Math.min(1,.3+i/(.09*SR))+(i<E.length?E[i]:0);if((i&2047)===2047)yield}}return yield*SSnd.fin(k,d,.6,2.1,.62)}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round}=Math;return{
    *r0(k){return yield*SSnd.li(k,.1)},*r1(k){return yield*SSnd.li(k,.3)},*r2(k){return yield*SSnd.li(k,.55)},*r3(k){return yield*SSnd.li(k,.8)},*r4(k){return yield*SSnd.li(k,1)},
    /* 大家一起吼：最大的狮吼，加三次重击（梁断、石头砸地、铜和琉璃），一直垮到最后 */
    *aw(k){const SR=k.SR,U=k.U,sec=4.7,T=3.2,d=yield*SSnd.li(k,1,{T,sec,raw:1}),e=k.buf(sec,2);yield*k.lvl(d,0,d[0].length,0,.9,2);
      for(const[t,g]of[[.25,.64],[.95,.84],[1.65,1.15]]){   // 跟画面三次大震同一刻，一次比一次重
        for(const[u,W,a]of[[0,.0009,3.2],[.0021,.0006,2.4],[.0068,.0013,2],[.013,.0015,1.4]])k.nw(e,t+u,W,a*g,{p:U(-.3,.3)});yield*k.skin(e,t,50*U(.96,1.05),.15,1.5*g,1.1,700,{b:1.9});k.thud(e,t,1.7*g,.8,.22);yield;yield*k.sub(e,t,.8,36,58,.05,2.2,.2,.002,.75*g);k.burst(e,t,.24,900,300,.5,2.2*g,{a:.0006});yield;if(t>1.5){yield*k.sub(e,t+.004,1.5,30,46,.06,1.8,.2,.004,.9);k.thud(e,t+.03,1.2,.55,.3);k.burst(e,t+.02,.6,420,160,.5,1.6,{a:.004});yield}   // 最后一震，整座山跟着沉下去
        
        /* 梁木断：先一声脆的，再撕开一串 */
        for(let i=0;i<26;i++){const x=i/26,u=t+.012+.3*pow(x,1.6),a=(1.3-1*x)*U(.35,1)*g,p=U(-.7,.7);k.nw(e,u,.00018,a,{p});k.ms(e,u,U(.8,1.3),.08,a*.7,[[430,.9,.05],[790,1,.04],[1350,.7,.026],[2300,.35,.014]],{a:.0003,p});k.burst(e,u,.01,U(1200,2600),800,.7,a*.8,{a:.0002,p});if(i%4===3)yield}}
      for(let i=0;i<70;i++){const x=(i+U(0,1))/70,t=.3+3.1*pow(x,1.15),a=U(.25,1)*(1-.75*x),p=U(-.85,.85);k.thud(e,t,a*.7,U(.8,1.9),U(.05,.12),p);k.burst(e,t,.03,U(700,1900),500,.6,a*.7,{a:.0005,p});if(i%3===2)yield}  // 石头一块一块砸下来
      const g=k.buf(2.6,2);yield*k.bank(g,0,SSnd.gong(k,.8,{br:2,lo:1.4,n:90,L:.4,B:.6}),.03,.2,.03);yield*k.lvl(g,0,g[0].length,.8*SR|0,1,1.5);yield*k.add(e,g,.25,.5);yield*k.add(e,g,1.65,.6);
      for(let i=0;i<120;i++){const x=(i+U(0,1))/120,t=.26+2.9*pow(x,1.2),a=U(.2,1)*(1-.8*x)*.5,f=U(1900,5600),p=U(-.95,.95);k.nw(e,t,.00005,a,{p});for(const[y,b,T]of[[1,1,.09],[1.71,.6,.06],[2.42,.45,.04]])if(f*y<14e3)k.mode(e,t,f*y,a*b*.5,T,{a:.0002,p,c:i&1});if(i%5===4)yield}  // 一大片琉璃
      yield*k.lvl(e,0,e[0].length,0,1,1.9);
      /* 三次大震的时候吼声让开，震完了狮子才涌上来，不然三下分不出来 */
      const n=d[0].length,lv=k.seg([[0,.30],[.24,.20],[.95,.15],[1.65,.14],[1.95,.34],[2.35,.80],[4,.80]]);let g0=.4;for(let b=0;b<n;b+=64){const t=b/SR;let q=lv(t);for(const h of[.25,.95,1.65])if(t>=h-.012)q*=1-.72*exp(-max(0,t-h)/.12);g0+=(q-g0)*.35;for(const c of[0,1]){const D=d[c],E=e[c];for(let i=b,m=min(n,b+64);i<m;i++)D[i]=D[i]*g0+E[i]*1.3}if((b&2047)===1984)yield}return yield*SSnd.fin(k,d,1.1,1.95,.62)},
    /* 金狮吸气：空气从张大的嘴往里抽，喉咙一节一节的共振，越吸越低、越满，最后一下收住 */
    *xi(k){const D=2.57,SR=k.SR,d=k.buf(D+.02,2),n=d[0].length,A=k.flt(),B=k.flt(),C=k.flt(),LP=k.flt(),M=[[174.6,14,1],[261.6,14,.8],[349.2,16,.6]].map(([f,q,g])=>{const F=k.flt();F.set(f,q);return[F,g]}),W=k.roam(17),V=k.roam(3),mv=(a,b,x)=>a*pow(b/a,x),no=(f,q)=>.62*sqrt(SR/2/(1.57*f/q));LP.set(7000,.7);let e=0,e1=0,ka=1,kb=1,kc=1,p=0;
      for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR,x=min(1,t/2.52),fa=mv(880,420,x),fb=mv(2050,1180,x),fc=mv(3800,2600,x);A.set(fa,2.4);B.set(fb,2.8);C.set(fc,2.4);ka=no(fa,2.4);kb=no(fb,2.8);kc=no(fc,2.4);p=.16*sin(5*x);e1=pow(x,1.1)*min(1,t/.08)*(1+.08*W())*(1+.08*V())*(t>2.5?max(0,1-(t-2.5)/.045):1);if((i&511)===480)yield}e+=(e1-e)*.02;
        const r=k.rn(),v=LP.lp(A.bp(r)*ka+B.bp(r)*.85*kb+C.bp(r)*.42*kc+k.rn()*.04)*max(0,e);let m=0;for(const[F,g]of M)m+=F.bp(r*e)*g;d[0][i]=v*(1-p)+m*.09;d[1][i]=v*(1+p)+m*.09}
      return yield*k.end(d,.005,1.1)},
    /* 三、二、一：小鼓，马上按住 */
    *dr(k){return yield*k.ev('dr',1,.09,1.2,function*(d,t,s){k.nw(d,t,.0005,.3);yield*k.skin(d,t,[138,143,150][s],[.3,.34,.38][s],1,.3,[620,700,820][s],{b:.9});const a=(t+.1)*k.SR|0;for(let i=a;i<min(d[0].length,a+(.2*k.SR|0));i++)d[0][i]*=exp(-(i-a)/(.02*k.SR))})},
    /* 吼！木头「嗒」一声，马上没有 */
    *go(k){const d=k.buf(.115);k.ms(d,0,1,0,1,[[640,.5,.04],[1180,1,.036],[1790,.75,.028],[2660,.5,.018],[3900,.24,.01]],{gl:.05,gt:.006,a:.0002});k.burst(d,0,.006,3800,2400,.9,.7,{a:.0001});k.nw(d,0,.00012,.6);return yield*k.end(d,.05)},
    /* ---------- 琉璃灯：二十四盏，一盏一个音。薄的地方先「啪」地爆，几毫秒后厚的底跟着裂，碎片散开，再叮叮当当落在石头上。
       每一盏的音里都有好几个八度，高的低的慢慢换，所以一直听到在往上冲，又不会高到听不见 ---------- */
    *lp(k){const U=k.U,P=[0,2,4,7,9],lg=Math.log2;return yield*k.eq(yield*k.ev('lp',1,.1,2,function*(d,t,s){const st=P[s%5]/12,mid=lg(1300)+1.3*s/23,W=f=>exp(-pow((lg(f)-mid)/.72,2)),sz=1.06-.12*s/23,u0=U(.004,.009);
      k.nw(d,t,.00006,1.7);k.burst(d,t,.012,7600,5200,.6,1.6,{a:.00005});k.burst(d,t,.034,4300,2600,.6,1.35,{a:.0002});k.nw(d,t+u0,.00009,1.2);k.burst(d,t+u0,.022,3200,1900,.7,1.1,{a:.0001});k.ms(d,t,1,.06,.8,[[410,.7,.045],[690,1,.04],[1120,.9,.03]],{a:.0003});yield;
      for(let o=0;o<6;o++){const f=261.63*pow(2,st+o),g=W(f);if(g>.03&&f<11e3){const T=.29*pow(1000/f,.3);for(const[x,a,q]of[[1,.85,1],[1.0061,.42,.8],[1.187,.2,.45],[2.32,.34,.4],[2.78,.2,.3]])if(f*x<14e3)k.mode(d,t,f*x,g*a,T*q,{a:.0003,c:x>1.1});yield}}
      for(let i=0;i<46;i++){const x=(i+U(0,1))/46,u=.0015+.13*pow(x,1.7),a=(1-.8*x)*U(.25,1)*.85,f=U(2600,8600)*sz;k.nw(d,t+u,.00004,a*.6);k.mode(d,t+u,f,a*.5,U(.006,.022),{a:.0001,c:i&1});k.mode(d,t+u,f*1.57,a*.3,U(.004,.012),{a:.0001});if(i%8===7)yield}
      const hit=(u,f,a)=>{if(u>.5)return;k.nw(d,t+u,.00005,a*.7);k.burst(d,t+u,.003,7600,5200,.8,a*.5,{a:.00005});for(const[y,b,T]of[[1,1,.05],[1.47,.6,.036],[2.09,.5,.028],[3.2,.3,.016]])if(f*y<14e3)k.mode(d,t+u,f*y,a*b*.62,T*U(.6,1.4),{a:.00015})};
      for(let i=0;i<11;i++){const x=(i+U(0,1))/11,u=.07+.36*x,f=261.63*pow(2,P[U(0,5)|0]/12+(U(0,1)<.45?4:3)+(s>11&&U(0,1)<.5?1:0))*U(.985,1.015),a=.8*(1-.6*x)*U(.4,1),g=U(.016,.05);hit(u,f,a);hit(u+g,f*U(.99,1.01),a*.42);if(U(0,1)<.5)hit(u+g*1.6,f,a*.2);if(i&1)yield}}),SSnd.SL.lp,.2)},
    /* 数字滚上去：细细的金属 */
    *ti(k){return yield*k.ev('ti',1,.006,0,function*(d,t,s){k.nw(d,t,.00004,.7);k.burst(d,t,.003,8600,6400,.9,.7,{a:.00005});for(const[f,g,T]of[[4100,.6,.014],[6150,.9,.011],[8300,.8,.009],[11200,.5,.006]])k.mode(d,t,f*[1,1.04,.97,1.07,.94,1.02][s]*k.U(.99,1.01),g,T,{a:.0001})})},
    /* ---------- 盖章：章带着风下来，.16 秒落地 ---------- */
    /* 0 蚊子叫：软软的一下，然后像坐到漏气的皮垫子「噗噜噜——嘶」 */
    *s0(k){const d=k.buf(1.05,2),U=k.U,h=SSnd.HIT.stamp;SSnd.fg(k,d,h,.16,300,700);k.ms(d,h,1,.01,1.5,[[118,.8,.09],[176,1,.08],[262,1,.06],[390,.7,.045],[560,.35,.03]],{gl:.2,gt:.012,a:.0025});k.burst(d,h,.04,620,300,.6,.8,{k:'l',a:.002});yield;yield*k.lvl(d,0,d[0].length,0,.62,1.6);yield*SSnd.leak(k,d,h+.055,.62,44,14,.62);return yield*k.end(d,.1,1.5)},
    /* 1 小猫叫：小一点的漏气，「噗咻」一下就没了 */
    *s1(k){const d=k.buf(.85,2),h=SSnd.HIT.stamp;SSnd.fg(k,d,h,.2,300,800);k.ms(d,h,1,.01,1.6,[[131,.8,.1],[196,1,.09],[287,1.1,.07],[415,.9,.05],[610,.55,.035],[905,.25,.024]],{gl:.16,gt:.012,a:.0016});k.burst(d,h,.03,900,400,.6,.9,{a:.001});yield;yield*k.lvl(d,0,d[0].length,0,.7,1.6);yield*SSnd.leak(k,d,h+.05,.24,62,36,.5);k.burst(d,h+.1,.3,2900,1300,.9,.5,{a:.06});return yield*k.end(d,.1,1.5)},
    /* 2 公鸡啼：小铜章，「当」，有点破 */
    *s2(k){const d=k.buf(1.25,2),U=k.U,h=SSnd.HIT.stamp;SSnd.fg(k,d,h,.26,320,1000);k.nw(d,h,.0008,1.2);k.thud(d,h,1.3,1.15,.1);k.tap(d,h,.7,.8);yield;for(const[x,g,T]of[[1,.6,.42],[1.013,.5,.38],[1.19,.4,.34],[1.52,.5,.36],[1.83,.36,.3],[2.03,.4,.28],[2.26,.3,.25],[2.71,.36,.22],[3.43,.28,.17],[4.4,.2,.12]]){k.mode(d,h,523*x*U(.99,1.01),g*.7,T,{gl:-.07,gt:.08,a:.0008,p:U(-.3,.3)});yield}yield*k.skin(d,h,88,.25,.8,.5,760,{b:1.3});return yield*k.end(d,.2,3)},
    /* 3 老虎吼：铜章重重一下，加小锣 */
    *s3(k){return yield*SSnd.zhang(k,2,{th:1.5,r:.95,dr:[62],bz:[[330,1],[472,.7]],G:1.12,n:70,br:1.6,gg:.2,st:8,L:.36})},
    /* 4 狮子吼：大铜章砸下来，大鼓、大锣，石头跟着跳 */
    *s4(k){return yield*SSnd.zhang(k,2.5,{th:1.8,r:.82,dr:[56,74],bz:[[262,1.1],[377,.8],[540,.5]],G:.96,n:110,br:2.1,gg:.27,st:18,L:.44,sb:.62})},
    /* 5 狮吼功：最重的一下 */
    *s5(k){return yield*SSnd.zhang(k,3,{th:2.1,r:.74,dr:[50,66,92],bz:[[220,1.2],[318,.9],[455,.6],[660,.4]],G:.84,n:150,br:2.6,gg:.34,st:34,L:.52,sb:.85})},
    /* ---------- 手机屏幕裂开：先一声又尖又硬的「啪」，裂缝一路「喀啦啦」跑开，再跑两次，碎屑掉下来 ---------- */
    *cx(k){const d=k.buf(1.35,2),U=k.U;for(const[t,g]of[[0,1],[.0007,.7],[.0019,.85],[.0042,.6],[.0075,.5]])k.nw(d,t,.00006,2*g,{p:U(-.2,.2)});k.burst(d,0,.018,5600,3300,.55,2.4,{a:.00005});k.burst(d,0,.055,2500,1300,.6,1.8,{a:.0002});yield;k.ms(d,0,1,.02,1.1,[[318,.7,.055],[505,1,.055],[790,1.1,.05],[1240,1,.045],[1910,.9,.035],[2930,.6,.025]],{a:.0002});yield;
      /* 裂缝一路跑开：先慢一下再越跑越快，最后又一声脆的 */
      for(const[t0,D,n,g,p0,p1]of[[.006,.15,62,1,0,.85],[.13,.17,60,1.3,.05,-.9],[.33,.2,46,1.05,-.3,.6]]){k.nw(d,t0,.00008,1.5*g,{p:p0});k.burst(d,t0,.012,4600,2700,.6,1.4*g,{a:.00006,p:p0});for(let i=0;i<n;i++){const x=(i+U(0,1))/n,t=t0+D*pow(x,1.15),a=g*(1-.55*x)*U(.35,1.1),p=p0+(p1-p0)*x+U(-.1,.1),f=U(1500,5600);k.nw(d,t,.00005,a*1.2,{p});k.burst(d,t,.004,f*1.5,f,.8,a*1.4,{a:.00005,p});for(const[y,b,T]of[[1,1,.02],[1.62,.6,.014],[2.4,.4,.01]])if(f*y<15e3)k.mode(d,t,f*y,a*b*.7,T*U(.6,1.5),{a:.0001,p});if(i%6===5)yield}}
      for(let i=0;i<34;i++){const x=(i+U(0,1))/34,t=.2+.9*pow(x,1.2),a=.55*(1-.75*x)*U(.3,1),f=U(3000,7600),p=U(-.8,.8);k.nw(d,t,.00004,a*.7,{p});for(const[y,b,T]of[[1,1,.05],[1.53,.5,.035],[2.2,.35,.02]])if(f*y<16e3)k.mode(d,t,f*y,a*b*.5,T*U(.6,1.4),{a:.0001,p});if(i%6===5)yield}return yield*k.end(d,.2,2.6)},
    /* ---------- 小猫「喵～」：嘴巴闭着先从鼻子哼一点点（m），张开（i 到 a），再收成 u；后半段抖一抖，像在求人，最后一点点往上扬 ---------- */
    *mw(k){const S=k.seg,h=SSnd.HIT.meow,d=k.buf(1.05,2),n=.9*k.SR|0,T=a=>a.map(([t,v])=>[h+t,v]),vb=k.wob(5,11,5),fl=k.wob(24,60,9),qv=t=>max(0,min(1,(t-h-.2)/.2))*(t>h+.6?max(0,1-(t-h-.6)/.06):1),qp=t=>sin(6.28318*(8.3*t+.12*sin(9*t))),
      y=yield*k.vox(n,{ft:.004,w:t=>.013*vb(t/.9)*min(1,t/.15)+.009*fl(t/.9)+.022*qp(t)*qv(t),f:S([[0,600],[.03,665],...T([[-.005,700],[.05,800],[.12,930],[.2,1000],[.28,985],[.37,870],[.46,720],[.54,635],[.585,610],[.62,640],[.655,705],[.69,735]])]),
        a:t=>S([[0,0],[.016,.22],[h-.012,.36],...T([[.02,.7],[.1,.9],[.2,1],[.33,.86],[.45,.58],[.55,.4],[.61,.3],[.655,.17],[.695,0]])])(t)*(1+.17*qp(t-.02)*qv(t)),oq:S([[0,.7],[h+.03,.46],[h+.2,.42],[h+.4,.52],[h+.6,.68]]),j:S([[0,.03],[h+.05,.012],[h+.3,.012],[h+.6,.03]]),sh:S([[0,.16],[h+.1,.07],[h+.4,.12],[h+.65,.22]]),sb:S([[0,.12],[h+.03,.2],[h+.1,.03],[h+.38,.04],[h+.52,.16],[h+.65,.24]]),
        nz:S([[0,.15],[h+.03,.4],[h+.2,.26],[h+.45,.5],[h+.65,1]]),nb:S([[0,.004],[h+.02,.03],[h+.3,.02],[h+.55,.035],[h+.68,.03],[h+.76,0]]),dr:()=>.9,
        F:[[S([[0,540],[h-.01,580],...T([[.04,880],[.13,1350],[.22,1800],[.33,1650],[.44,1150],[.54,860],[.66,800]])]),3,1.1],[S([[0,1500],[h-.01,1700],...T([[.035,3500],[.11,3450],[.22,3050],[.33,2700],[.44,2050],[.54,1550],[.66,1500]])]),3.4,S([[0,.5],[h,.6],[h+.04,1.5],[h+.3,1.4],[h+.5,.8],[h+.66,.7]])],[S([[0,4300],[h,4500],...T([[.04,5200],[.22,5000],[.44,4500],[.66,4200]])]),3.4,S([[0,.2],[h+.04,1.1],[h+.3,1],[h+.5,.5],[h+.66,.4]])],[7400,2.6,S([[0,.05],[h+.04,.6],[h+.3,.6],[h+.55,.25]])],[10500,2.4,S([[0,0],[h+.05,.3],[h+.3,.3],[h+.55,.1]])]]});
      const F=k.flt();for(let i=0;i<n;i++){if((i&31)===0){const t=i/k.SR;F.set(t<h-.008?950:950*pow(14,min(1,(t-h+.008)/.04)),.7)}y[i]=F.lp(y[i])}yield;  // 嘴闭着的时候从鼻子出来：高的都闷住
      const q=yield*k.hall(y,1.02,.45,.35);for(const[t,l,r]of[[0,.9,.9],[.0043,.1,.04],[.0079,.03,.1]]){const i0=t*k.SR|0;for(let i=0;i<n&&i+i0<d[0].length;i++){d[0][i+i0]+=y[i]*l;d[1][i+i0]+=y[i]*r}yield}yield*k.add(d,q,0,.09);return yield*k.end(d,.08,1.15)},
    /* 「小猫」盖章：低低的「嘭」；一枚小铃铛滚两下，里面的珠子「铃铃铃」 */
    *fp(k){const d=k.buf(1.5,2),U=k.U;yield*k.skin(d,0,74,.2,1.2,.6,560,{b:1.7});k.ms(d,0,1,.01,1.2,[[131,.7,.16],[196,1,.14],[287,1.1,.11],[415,.8,.08],[610,.45,.05]],{gl:.12,gt:.012,a:.0014});k.burst(d,0,.05,700,320,.6,.8,{k:'l',a:.0015});yield*k.sub(d,0,.4,52,50,.035,1.7,.09,.004,.3);yield*k.lvl(d,0,d[0].length,0,.95,2.2);
      /* 里面的珠子每一下打在不同的地方，所以每一声不太一样，间隔也不整齐（太整齐会像电话铃） */
      const ring=(t,g,p)=>{k.nw(d,t,.00004,g*.42,{p});k.burst(d,t,.004,7000,4900,.8,g*.3,{a:.00006,p});for(const[x,a]of[[1,1],[1.008,.7],[1.52,.7],[1.536,.35],[2.2,.6],[3.1,.4]])k.mode(d,t,4800*x*U(.998,1.002),a*g*.4*U(.3,1.42),.16*pow(1/x,.8)*U(.75,1.2),{a:.00015,p,c:U(0,1)<.5})};
      for(const[t0,D,n,g,p]of[[.27,.36,5,1,-.2],[.79,.38,3,.6,.2]])for(let i=0;i<n;i++){ring(t0+D*max(0,(i+.9*U(-.45,.45))/n),g*(1-.5*i/n)*U(.65,1.2),p);yield}return yield*k.end(d,.2)},
    /* 空空的大殿：很低的风在柱子中间转，灯链偶尔「叮」一声 */
    *wu(k){const d=k.buf(7.3,2),U=k.U;yield*k.lop(d,[[88,.8,.8,1,5,.6,.15],[196,.9,.8,1,6,.8,.2],[430,1.6,.42,1,6,1,.3],[830,2.2,.13,1,7,1.1,.3],[2300,.8,.02,2,10,1,.2]]);yield*k.norm(d,.8);
      for(const[t,g,p]of[[.9,1,-.6],[2.35,.7,.5],[2.62,.45,.55],[4.4,.9,.2],[5.7,.6,-.4],[5.86,.4,-.35]]){const f=U(1500,2300);for(const[x,a,T]of[[1,1,.5],[1.007,.6,.45],[1.83,.6,.3],[2.71,.4,.2]])k.mode(d,t,f*x,a*g*.055,T,{a:.002,p});yield}return yield*k.norm(d)},
    /* 空空的石头大殿：先听见四面墙各回一声，十几毫秒以后才糊成一片，低的散得慢，高的很快被吃掉 */
    *ir(k){const sr=k.SR,T=1.7,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3000/sr),p=1-exp(-6.28*230/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;if(t>.013)c[i]=((b-a)*exp(-t*3.7)+a*.5*exp(-t*3.1)+(x-b)*.3*exp(-t*9.5))*(1-exp(-(t-.013)/.045))*.42;if((i&4095)===0)yield}
        for(const[t,g,f]of h?[[.0121,.8,1],[.0207,.66,.9],[.0334,.56,.75],[.0491,.46,.62],[.0713,.38,.52],[.1087,.28,.42]]:[[.0109,.82,1],[.0229,.64,.9],[.0311,.58,.75],[.0523,.44,.62],[.0679,.4,.52],[.1153,.27,.42]]){const i0=t*sr|0,m=sr*.0008/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *luo(k){const d=k.buf(5.8,2);yield*k.bank(d,0,SSnd.gong(k,1,{br:2.2,lo:2}),.03,.22,.012);return yield*k.end(d,2.6,1.5)},
    *zl(k){return yield*SSnd.zhong(k,220,2.6)},
    *zh(k){return yield*SSnd.zhong(k,880,1.9)},
    *gu(k){return yield*k.ev('gu',1,.1,1.6,(d,t,s)=>k.skin(d,t,[72,71,73][s],[.16,.24,.1][s],1,1.2,[680,780,620][s]))},
    *zg(k){return yield*k.ev('zg',1,.04,0,(d,t,s)=>k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]))},
    *zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
      yield*k.sub(d,0,.6,44,62,.04,2.4,.12,.002,.36);return yield*k.end(d,.2,1.3)},
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    *suo(k){const SR=k.SR,{e}=SSnd.W,d=k.buf(e+2.2,2),N=SSnd.W.N.map(a=>[a[0],a[1],440*pow(2,(a[2]-69)/12)]);
      for(const[dt,df,p,g,m]of[[0,1,-.3,.72,1],[.011,.5012,.3,1,.8]]){const A=k.flt(),B=k.flt(),C=k.flt(),H=k.flt(),LP=k.flt(),w=k.wob(30,90,6);H.set(420,.8);LP.set(9500,.6);let ph=0,ph2=.16,f=N[0][2]*.8,am=0,j=0,st=0,vb=0,go=0,tg=0;const n=d[0].length,gl=g*min(1,1-p),gr=g*min(1,1+p),saw=(x,s)=>{let y=2*x-1;if(x<s){const a=x/s;y-=a+a-a*a-1}else if(x>1-s){const a=(x-1)/s;y-=a*a+a+a+1}return y};
        for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR-dt;while(j<N.length-1&&t>=N[j+1][0])j++;const[t0,T,F]=N[j],u=t-t0;go=0;if(u>=0&&u<T+.04){const last=j===N.length-1;f+=(F*(1-(T>.25?.07*exp(-u/.04):0))-f)*(j&&N[j][0]-(N[j-1][0]+N[j-1][1])<.03?.09:.3);vb+=6.28318*(5.6+.7*min(1,u))*32/SR;const V=min(1,max(0,(u-.14)/.3));go=(.8+.2*exp(-u/.05))*(1+.1*V*sin(vb+1))*(u<.02?u/.02:1)*(u>T?max(0,1-(u-T)/.04):1);tg=f*df*(1+(last?.016:.011)*V*sin(vb)+.0022*w(i/n))}st=tg/SR;const br=.55+.45*go;A.set((1080+90*go)*m,2.6);B.set(3050*m*(.96+.05*go),3.4);C.set(5200*m,2.6);if((i&1023)===992)yield}
          am+=(go-am)*.012;ph+=st;if(ph>=1)ph-=1;ph2=ph+.17;if(ph2>=1)ph2-=1;const x=(saw(ph,st)-saw(ph2,st))*.5*am+k.rn()*.02*am,y=LP.lp(H.hp(x*.22+A.bp(x)*1.25+B.bp(x)*1.05+C.bp(x)*.4));d[0][i]+=y*gl;d[1][i]+=y*gr}yield}return yield*k.end(d,.3)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    *zhu(k){return yield*k.ev('zhu',1,.02,0,function*(d,t,s){for(const[u,g]of[[0,.3],[.009,1]]){k.ms(d,t+u,1,.03,g,[[610,.5,.045],[1090,1,.036],[1660,.75,.027],[2480,.45,.018],[3700,.2,.011]],{a:.0003});k.burst(d,t+u,.005,3600,2400,.9,.5*g,{a:.0001})}})},
    *mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return yield*k.end(d,.05)},
    *fan(k){const U=k.U;return yield*k.ev('fan',2,.05,0,function*(d,t,s){const E=U(.085,.1);k.burst(d,t,.07,2200,4600,.7,.5,{a:.07});for(let i=0;i<40;i++){const x=pow(U(0,1),.7),f=U(1600,6400);k.burst(d,t+x*E,U(.0015,.006),f,f*.85,1.1,U(.1,.5)*(.3+.7*x),{a:.0002,p:x*1.2-.6})}k.burst(d,t+E,.016,2400,1300,.7,.9,{a:.0004});k.burst(d,t+E,.035,700,380,.8,.5,{a:.0007})})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
  }})();
  static*zhong(k,f,D){const d=k.buf(D),U=k.U;for(const[x,g,T]of[[1,1,1],[1.0038,.42,.9],[1.19,.07,.5],[2.08,.46,.62],[2.091,.18,.55],[2.92,.34,.42],[4.1,.22,.3],[5.36,.13,.21],[6.71,.08,.15],[8.3,.05,.1]]){k.mode(d,0,f*x,g*.8,T*D*.88,{a:.0007});yield}k.burst(d,0,.02,Math.min(3200,f*4),Math.min(2000,f*2.6),1,.3,{a:.0003});k.ms(d,0,1,0,.26,[[318,1,.05],[702,.8,.035],[1240,.5,.022]],{a:.0004});return yield*k.end(d,.2)}
}
// ===== 玩法：轮流对着手机吼三秒，金狮替你吼回来，震碎琉璃灯 =====
const KEY='sh1',NMAX=8,NL=24,PER=40,TONE=3,TALL=5;      // 二十四盏灯，每四十点功力碎一盏；一个人吼三秒，大家一起吼五秒
const S={n:4,nm:[],snd:1,md:1,g:null,end:0,pb:0,hm:0,mx:-99,ab:0};   // md 1 各吼各的，2 分两队；pb 一个人玩的纪录；mx 这支手机听过最大声几分贝；ab 大家一起吼的纪录
const TIER=['蚊子叫','小猫叫','公鸡啼','老虎吼','狮子吼','狮吼功'],tierOf=v=>v<150?0:v<300?1:v<450?2:v<600?3:v<800?4:5;
const lampsOf=v=>Math.min(NL,Math.floor(v/PER));           // 几点功力碎几盏灯
const TEAM=['金狮队','玉狮队'],teamOf=i=>i%2;            // 单号一队，双号一队
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>{const m=(S.nm[i]||'').trim();return m||(S.g&&S.g.n===1||!S.g&&S.n===1?'你':CJK[i]+'号')};
// 一场。od 谁先谁后，k 轮到第几个，v 每个人的功力（还没吼是 null），pk 最大声那一下（同分的时候比），hi 这一场的尺
function newGame(n){const a=n===1?0:fair(n);return{n,md:n>3?S.md:1,od:Array.from({length:n},(_,i)=>(a+i)%n),k:0,v:Array(n).fill(null),pk:Array(n).fill(0),hi:Math.round(rulerOf(S.mx)*10)/10,ph:'turn',nw:0}}
const upNow=g=>g.od[Math.min(g.k,g.n-1)];
// 一个人吼完：先记账，再演
function closeTurn(g,r){if(g.ph!=='turn')return;const i=upNow(g);g.v[i]=r.v;g.pk[i]=clamp(Math.round((r.db+100)*10),0,2000);g.k++;g.nw=0;if(r.v>=30)S.mx=Math.max(S.mx,Math.round(r.db*10)/10);if(g.k>=g.n){g.ph='end';if(g.n===1&&r.v>S.pb){g.nw=S.pb?1:2;S.pb=r.v}}}
// 名次：功力高的在前；同分比最大声那一下，再一样就并列
function rankG(g){const o=g.od.filter(i=>g.v[i]!=null).sort((a,b)=>g.v[b]-g.v[a]||g.pk[b]-g.pk[a]||a-b),r=[];let c=0;o.forEach((i,k)=>{if(k&&(g.v[i]!==g.v[o[k-1]]||g.pk[i]!==g.pk[o[k-1]]))c=k;r[i]=c});return{o,r}}
// 最后：win 谁是狮王，low 谁是小猫（大家一样就没有）；分队的比平均
function finalR(g){const q=rankG(g),m=Math.max(...q.o.map(i=>q.r[i]));q.win=q.o.filter(i=>q.r[i]===0);q.low=m?q.o.filter(i=>q.r[i]===m):[];if(g.md===2){q.tm=[0,1].map(t=>{const L=q.o.filter(i=>teamOf(i)===t),s=L.reduce((a,i)=>a+g.v[i],0);return{t,L,s,av:s/L.length}});const d=q.tm[0].s*q.tm[1].L.length-q.tm[1].s*q.tm[0].L.length;q.tw=d>0?0:d<0?1:-1;if(q.tw<0){q.win=q.o.slice();q.low=[]}else{q.win=q.tm[q.tw].L;q.low=q.tm[1-q.tw].L}}return q}
// —— 存档 ——
function okGame(g){try{if(!g||!isInt(g.n,1,NMAX)||(g.md!==1&&g.md!==2)||(g.n<4&&g.md!==1)||!['turn','end'].includes(g.ph)||!isInt(g.k,0,g.n)||(g.ph==='end')!==(g.k===g.n))return null;const n=g.n;if(!Array.isArray(g.od)||g.od.length!==n||!isInt(g.od[0],0,n-1)||!g.od.every((v,i)=>v===(g.od[0]+i)%n)||!Array.isArray(g.v)||g.v.length!==n||!Array.isArray(g.pk)||g.pk.length!==n)return null;
 for(let k=0;k<n;k++){const i=g.od[k];if(k<g.k?!isInt(g.v[i],0,999)||!isInt(g.pk[i],0,2000):g.v[i]!==null)return null}if(typeof g.hi!=='number'||!(g.hi>=-20&&g.hi<=-5))return null;
 return{n,md:g.md,od:g.od.slice(),k:g.k,v:g.v.slice(),pk:g.pk.map(v=>isInt(v,0,2000)?v:0),hi:g.hi,ph:g.ph,nw:g.nw===1||g.nw===2?g.nw:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.md=o.md===2?2:1;S.pb=isInt(o.pb,0,999)?o.pb:0;S.ab=isInt(o.ab,0,999)?o.ab:0;S.mx=typeof o.mx==='number'&&o.mx>-60&&o.mx<=3?o.mx:-99;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，turn 轮到谁（按「我准备好了」），inh 吸气数三下，roar 吼，hold 停半拍，boom 金狮吼回来，mark 盖章，win 狮王，lose 小猫，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,po:0,az:0,all:0,p:0,q:0,brk:0,ck:0,tk:0,ih:0,x:0,ow:0,mt:0};
const LT={amb:1,key:1,bk:1,r:4};                                   // 灯要走到哪里、走多快
const mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const GEM=[[.16,1,.48],[.22,.46,1],[1,.62,.16],[1,.16,.10]];       // 翡翠绿、宝石蓝、琥珀、红宝石
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const panOf=p=>clamp(proj(p)[0]*2-1,-1,1);
const mouth=()=>LI.m||[0,1.8,1.3];
// 金狮现在的样子慢慢走到要去的样子：[要去哪里, 变大多快, 变小多快]。pit 是负的才是仰头（嘴张大的时候一定要仰头，不然下巴会埋进胸口）
const LG={mo:[.1,8,8],th:[.1,8,8],br:[0,9,5],ey:[.35,8,4],mn:[0,12,5],sh:[0,20,7],puf:[.3,5,4],yaw:[0,3,3],pit:[0,9,6],rol:[0,5,5]};
const want=(o)=>{for(const k in o){const v=o[k];if(Array.isArray(v)){LG[k][0]=v[0];LG[k][1]=v[1];LG[k][2]=v[2]??v[1]}else LG[k][0]=v}};
function lionStep(dt){const t=V.t,st=calm.matches?.3:1;
 if(mode==='roar'){const p=A.p,q=A.q;want({mo:[.10+.52*Math.min(1,p),26,9],th:[.12+.88*q,14,6],br:[q,12],ey:[.4+.6*q,10],mn:[.30*p,14,6],sh:[(.18*p+.30*q)*st,20],puf:[1,6],yaw:[0,6],pit:[-.05*p,10]})}
 else if(mode==='boom'){const x=A.x,k=clamp(BM.t/BM.T);want({mo:[(.30+.70*Math.pow(x,.6))*(k<.86?1:.7),48,10],th:[.25+1.1*x*(1-k*.5),40,6],br:[(1-k)*(.3+.7*x),9],ey:[.5+.5*x,20],mn:[(.25+.75*x)*(1-.4*k),30,5],sh:[(.10+.42*x+.45*x*clamp(1-BM.t*3))*(1-.5*k)*st,30],puf:[.2,3],pit:[-.05-.09*x,30],yaw:[0,8]})}
 else if(mode==='mark'&&A.fl===1&&A.all)want({mo:[.88+.08*Math.sin(t*9),14],th:[1.05,8],br:[.35,5],ey:[1,10],mn:[.7,8],sh:[.42*st,14],puf:[.2,3],pit:[-.11,8],yaw:[.05*Math.sin(t*1.7),4],rol:[.03*Math.sin(t*2.3),4]});
 else if(['home','turn','over','mark'].includes(mode))want({mo:[.09+.03*Math.sin(t*.9),6],th:[.10+.03*Math.sin(t*1.7),4],br:[0,4],ey:[.36+.06*Math.sin(t*.7),4],mn:[.02,4],sh:[0,7],puf:[.3+.25*Math.sin(t*.9),4],yaw:[.09*Math.sin(t*.31),3],pit:[.03*Math.sin(t*.47),3],rol:[.02*Math.sin(t*.23),3]});
 for(const k in LG){const g=LG[k];LI[k]+=(g[0]-LI[k])*(1-Math.exp(-dt*(g[0]>LI[k]?g[1]:g[2])))}}
// —— 琉璃灯：挂着摇，火会被气吹歪 ——
const LP=Array.from({length:NL},(_,i)=>({x:0,z:0,vx:0,vz:0,f:R(0,99),lt:1,on:0}));
function lampStep(dt){const t=V.t,k=clamp(A.ih/2.6);for(let i=0;i<NL;i++){const l=LM[i],q=LP[i],h=HANG[i];if(l.st===2)continue;let fx=.5*Math.sin(t*.8+q.f),fz=.4*Math.sin(t*.63+q.f*2),b=.92+.10*Math.sin(t*7.3+q.f)+.06*Math.sin(t*17+q.f*3);
  if(mode==='inh'){fz-=(7+3*Math.sin(t*9+q.f))*k;fx-=Math.sign(h[0])*3*k;b*=1-.55*k}else if(mode==='roar'){const p=A.p;fx+=Math.sin(t*23+q.f*5)*16*p;fz+=Math.sin(t*19+q.f*7)*18*p-3;b*=.45+.5*A.q+.25*p*Math.sin(t*31+q.f)}else if(mode==='hold')b*=.10;else if(mode==='boom'){const s=A.x*(1-clamp(BM.t/BM.T)*.6);fx+=Math.sin(t*21+q.f*5)*26*s;fz+=(10+16*Math.sin(t*17+q.f*3))*s;b*=1.15}
  const n=2,d=dt/n;for(let j=0;j<n;j++){q.vx+=(fx-q.x*34-q.vx*1.5)*d;q.vz+=(fz-q.z*34-q.vz*1.5)*d;q.x+=q.vx*d;q.z+=q.vz*d}q.x=clamp(q.x,-1.1,1.1);q.z=clamp(q.z,-1.1,1.1);q.on=Math.min(1,q.on+dt*3);q.lt+=(b-q.lt)*(1-Math.exp(-dt*(mode==='hold'?26:12)));l.sw[0]=q.x;l.sw[1]=q.z;l.lt=q.lt*q.on}}
// 全部换新的，一盏一盏点起来
function relight(fast){sweep();A.fl=0;if(typeof FALL!=='undefined')FALL.on=false;for(let i=0;i<NL;i++){Object.assign(LM[i],{on:true,st:0,ck:0});Object.assign(LP[i],{x:0,z:0,vx:0,vz:0,on:fast?1:-i*.05})}A.brk=0;if(A.ck){A.ck=0;crack(0)}}
// —— 换画面 ——
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;micOff();VC.many=0;PT.length=0;SW.length=0;BM.on=false;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,p:0,q:0,ih:0,x:0,ow:0,fl:0});if(typeof FALL!=='undefined')FALL.on=false;Object.assign(V,{ray:0,rad:0,ca:0,dg:0,fade:1,dim:1});V.wv[3]=0;LI.on=true;KT.on=false;HALO.gl=.12;HALO.sp=.05;LG.yaw[0]=0}
function cutTo(f,a=.14,b=.36){busy=true;seq().tw(0,a,k=>{V.fade=1-k},EZ.in2).at(a+.01,()=>{f();busy=true;CM.k=null;V.fade=0;seq().tw(0,b,k=>{V.fade=k},EZ.out2).at(.05,()=>{busy=false})})}
// 每开一局，记得的「最大声」忘掉 1 分贝：换了一群比较小声的人，几局以后尺就跟着松
function start(n){S.n=n;S.hm=0;if(S.mx>-60)S.mx=Math.max(-20.5,S.mx-1);S.g=newGame(n);save();cutTo(()=>{ui.hide();fresh();relight(1);toTurn()})}
function enter(){const g=S.g;S.hm=0;fresh();relight(1);if(g.ph==='turn')toTurn();else{A.po=V.t;setM('over')}}
// —— 轮到一个人 ——
function toTurn(){A.all=0;awake(true);mood(1,1,1,3);setM('turn');sfx.amb(true)}
// 大家一起吼：不算输赢
function toAll(){A.all=1;awake(true);mood(1,1,1,3);setM('turn');sfx.amb(true)}
// 按下「我准备好了」：开麦克风（一定要在手指按下去的那一刻叫，手机才肯给）
async function ready(){if(busy||mode!=='turn'||A.ask)return;const tk=A.tk,g=S.g;A.ask=1;ui.ask(1);const p=micOn();const ok=await p;A.ask=0;if(tk!==A.tk||mode!=='turn'||S.g!==g){micOff();return}ui.ask(0);if(!ok){sfx.no();ui.bad(VC.err);return}VC.hi=g?g.hi:rulerOf(S.mx);VC.many=A.all?1:0;toInh()}
// —— 吸气：三、二、一 ——
const IH=2.62;
function toInh(){const g=S.g;ui.hide();if(A.brk||A.ck)relight();else for(const q of LP)q.on=1;A.ih=0;A.nt=0;setM('inh');sfx.amb(false);sfx.wake();sfx.inhale(IH-.05);mood(.50,.62,.5,1.6);want({mo:[.34,4],puf:[1,1.5],th:[.05,5],ey:[.62,2],pit:[-.08,1.5],mn:[-.10,3],sh:[0,6],yaw:[0,4],rol:[0,4],br:[0,6]});
 [3,2,1].forEach((k,i)=>later(.22+.8*i,()=>{if(mode!=='inh')return;sfx.count(k);ui.count(k);haptic(8+5*i);A.shake=Math.max(A.shake,.0015*(i+1))}));
 later(IH,()=>{if(mode==='inh'&&S.g===g)toRoar()})}
// 灰尘和火星被吸进嘴里
function suck(dt){A.sk=(A.sk||0)+dt*(40+70*clamp(A.ih/IH));const m=mouth();while(A.sk>1){A.sk--;if(PT.length>600)continue;const a=R(0,TAU),r=R(2.2,5),z=R(1.5,6.5),p=[m[0]+Math.sin(a)*r,Math.max(.1,m[1]+Math.cos(a)*r*.8),m[2]+z],T=R(.45,.9);emit({k:Math.random()<.35?3:0,x:p[0],y:p[1],z:p[2],vx:(m[0]-p[0])/T,vy:(m[1]-p[1])/T,vz:(m[2]-p[2])/T,dr:0,s:R(.012,.03),c:Math.random()<.4?[2.2,1.3,.45]:[.95,.65,.32],a:.8,L:T*.95,fi:.12,fo:.12,st:1.2})}}
// —— 吼：三秒（一起吼是五秒） ——
function toRoar(){A.p=A.q=0;A.lo=0;A.sy=-1;recStart(A.all?TALL:TONE);setM('roar');sfx.go();ui.go();haptic(30);mood(.60,.7,.4,3)}
function roarStep(dt){const r=VC.rec;if(!r)return;const p=Math.min(1,VC.p);A.p+=(p-A.p)*(1-Math.exp(-dt*(p>A.p?34:9)));A.q=recNow(r);HALO.gl+=(.12+.75*A.q-HALO.gl)*(1-Math.exp(-dt*6));HALO.sp=.05+.8*A.q;V.bk=mix(V.bk,.4+.8*A.q,1-Math.exp(-dt*6));A.shake=Math.max(A.shake,(.0016+.0050*A.q)*A.p);
 // 喉咙里的火星往上冒，越吼越多
 A.em=(A.em||0)+dt*(6+110*A.p*A.q);const m=mouth();while(A.em>1){A.em--;if(PT.length>620)break;emit({k:3,x:m[0]+R(-.5,.5),y:m[1]+R(-.3,.4),z:m[2]+R(-.3,.2),vx:R(-1.2,1.2),vy:R(.8,3.4),vz:R(.5,3),g:-1,dr:.8,s:R(.012,.032),c:[2.6,1.35,.40],L:R(.3,.9),st:1.2})}
 if(A.p>.35){A.gd=(A.gd||0)+dt*60*A.p;while(A.gd>1){A.gd--;if(PT.length>620)break;emit({k:0,x:R(-3.4,3.4),y:.05,z:R(-1,6),vx:R(-.3,.3),vy:R(.4,2.2)*A.p,vz:R(-.3,.3),g:.6,dr:.6,s:R(.014,.03),c:[1.1,.72,.32],a:.7,L:R(.6,1.3)})}}
 // 给吼的人和旁边的人看：再大声、撑住
 const s=r.t<.55?0:r.t>r.T-.75&&A.p>.4?4:A.p<.42?1:A.p<.72?2:3;if(s!==A.sy&&(r.t-A.lo>.5||s===4||A.sy<=0)){A.sy=s;A.lo=r.t;ui.say(s)}ui.time(1-r.t/r.T);if(r.t>=r.T)toHold()}
// —— 停半拍：先把成绩存好，再演 ——
// 关掉麦克风以后，iPhone 要零点几秒才把声音还给喇叭。喇叭的钟没有在走，金狮就再等一下（最多 .9 秒），不会张了嘴没有声音
const clk=()=>{const c=sndS&&sndOn&&S.snd&&sndS.c;return c?c.state==='running'?c.currentTime:-2:-1};
function toHold(){const g=S.g,r=recEnd();micOff();sfx.stop();sfx.wake();A.last=r;let i=-1;if(A.all){A.rc=r.v>S.ab;S.ab=Math.max(S.ab,r.v)}else{i=upNow(g);closeTurn(g,r)}A.who=i;save();A.x=clamp(r.v/999);busy=true;setM('hold');ui.hold();mood(.10,.12,.05,22);HALO.gl=.02;want({mo:[0,40],th:[.35+.65*A.q,20],br:[.25+.75*A.q,20],ey:[1,20],sh:[0,40],mn:[0,20],puf:[1,8],pit:[.06,9]});A.p=0;haptic(0);
 let c1=-2;const go=n=>{const c=clk();if(c===-1||n>14||c>=0&&(c>c1+.04||c<c1)){busy=false;if(S.g===g||A.all)toBoom()}else later(.06,()=>go(n+1))};later(.40,()=>{c1=clk()});later(.66,()=>go(0))}
// —— 金狮吼回来 ——
const BM={on:false,t:0,T:1,N:0,i:0,v:0,sw:0,ld:0,gl:0,gi:0,gc:[1,.8,.5],gp:[0,3,2]};   // gl 琉璃碎的光（一整道，慢慢换颜色，不是一盏闪一下）
const POW=.82,LT0=.13;
const btOf=i=>LT0+(BM.T-.36)*Math.pow((i+1)/Math.max(1,BM.N),POW);
function toBoom(){const v=A.last.v,x=A.x;Object.assign(BM,{on:true,t:0,T:A.all?2.5:.95+1.75*x,N:A.all?Math.min(NL,Math.floor(NL*v/600)):lampsOf(v),i:0,v,sw:0,ld:0,sh:-1,gl:0,gi:0,sg:sndS&&SSnd.surge?SSnd.surge(x).slice():[]});setM('boom');sfx.roar(x,BM.T);ui.num(0);mood(.85+.35*x,.95+.35*x,.6+.6*x,16);HALO.gl=.2+.8*x;HALO.sp=.2+1.6*x;const m=mouth();
 wave(m,.012+.045*x,.8,1.5);if(x>.35)later(.24,()=>mode==='boom'&&wave(m,.035*x,.8,1.5));A.shake=Math.max(A.shake,.004+.034*x);V.rad=calm.matches?0:.38*x;const c=proj(m);V.rc=[c[0],c[1]];lamp(0,[m[0],m[1],m[2]+.9],[1,.62,.24],0,.7);haptic(x>.55?[70,20,50,20,40]:x>.2?[40,20,20]:12);
 const n=x<.06?5:Math.round(24+80*x);for(let j=0;j<n;j++){const a=R(0,TAU),q=R(0,.55),w=R(5,20)*(.25+.75*x);emit({k:3,x:m[0]+Math.sin(a)*.3,y:m[1]+Math.cos(a)*.2,z:m[2]+.2,vx:Math.sin(a)*q*w,vy:Math.cos(a)*q*w*.8+1,vz:w,g:3,dr:1.1,s:R(.02,.05),c:[2.7,1.5,.5],L:R(.3,.9),st:1.5})}
 for(let j=0;j<4+12*x;j++){const a=R(0,TAU);emit({k:2,x:m[0]+Math.sin(a)*.4,y:m[1]-.2,z:m[2]+.4,vx:Math.sin(a)*3*x,vy:R(-.4,.8),vz:R(1.5,7)*(.2+x),dr:1.6,s:R(.3,.6),gr:R(1,2.4),c:[.10,.075,.05],a:.34,L:R(.7,1.5),fi:.06,fo:.9,w:R(-.7,.7)})}}
function boomStep(dt){if(!BM.on)return;BM.t+=dt;const t=BM.t,x=A.x;LA[0].i=(mode==='boom'?9*x+1:0)*Math.max(0,1-t/BM.T);V.rad*=Math.exp(-dt*4.4);if(t<BM.T*.8)A.shake=Math.max(A.shake,(.0015+.0050*x)*(1-t/BM.T));
 BM.gl*=Math.exp(-dt*2.4);BM.gi+=(BM.gl*(2.2+2.2*x)-BM.gi)*(1-Math.exp(-dt*(BM.gl*(2.2+2.2*x)>BM.gi?9:4)));lamp(1,BM.gp,BM.gc,BM.gi,1.1);
 BM.sw-=dt;if(BM.sw<=0&&t<BM.T*.72&&SW.length<6){BM.sw=.30;SW.push({z:1.4,r:.6,a:0,t:0,k:.10+.62*x})}
 // 长的吼是一波一波的：声音再撕开一次，画面也再顶一次
 while(BM.sg.length&&t>=BM.sg[0]*BM.T){BM.sg.shift();if(mode==='boom'){A.shake=Math.max(A.shake,.004+.016*x);const m=mouth();wave(m,.010+.026*x,.8,1.5);haptic([30,20,20])}}
 while(BM.i<BM.N&&t>=btOf(BM.i))popLamp(BM.i++);
 // 气浪扫过没有碎的灯，把它们推开
 const f=Math.floor(NL*clamp((t-LT0)/(BM.T-.36)));while(BM.ld<f){const i=BM.ld++;if(LM[i].st!==2){LP[i].vz+=(1+7*x)*Math.exp(-Math.max(0,i-BM.N)*.10);LP[i].vx+=Math.sign(HANG[i][0])*3*x}}
 const u=Math.pow(clamp((t-LT0)/(BM.T-.36)),1/POW),j=BM.N*u,q=clamp((t-(BM.T-.24))/.22),b=A.all?BM.v*.94:Math.min(BM.v,BM.N*PER),n=Math.min(BM.v,Math.round((BM.N?b*u:0)+(BM.v-b*(BM.N?1:0))*(BM.N?q:clamp(t/(BM.T-.1)))));if(n!==BM.sh){BM.sh=n;ui.num(n);sfx.tick(n/999)}
 if(t>=BM.T){BM.on=false;toMark()}}
function popLamp(i){const l=LM[i],h=HANG[i],c=GEM[l.c],x=A.x;l.st=2;A.brk=1;smash(i,[Math.sign(h[0])*.35,.1,1],.45+.55*x);sfx.lampx(i,panOf(h),x);haptic(9);BM.gl=1;for(let j=0;j<3;j++){BM.gc[j]=mix(BM.gc[j],c[j],i?.35:1);BM.gp[j]=mix(BM.gp[j],[h[0]*.6,h[1]-.3,h[2]+.4][j],i?.4:1)}}
// —— 盖章：叫法、功力 ——
const SLAM=.15;                                                  // 图章从很大砸到定住要几秒（跟 sh.css 的 slam 一样）
function toMark(){const g=S.g,v=BM.v,k=tierOf(v);A.mk=k;setM('mark');ui.num(v);busy=true;mood(.9,1,.7,4);
 if(A.all){fallAll();return}
 // 「第几」要等大家看清楚数字
 const h=hitOf('stamp',.16);later(.10,()=>sfx.stamp(k));later(Math.max(0,.10+h-SLAM),()=>ui.tier(k));later(.10+h,()=>{A.shake=Math.max(A.shake,.004+.004*k);haptic(16+10*k);if(v>=900){A.ck=1;crack(1);sfx.crackx();A.shake=Math.max(A.shake,.03);haptic([60,20,80])}});
 later(g.ph==='end'?1.75:1.25,()=>{busy=false;if(S.g!==g||mode!=='mark')return;if(g.ph==='end')toOver();else toTurn()})}
const hitOf=(n,d)=>{const h=sndS&&SSnd.HIT&&SSnd.HIT[n];return typeof h==='number'?h:d};
// 大家一起吼：够大声，整座殿震塌。金狮继续吼，石头、瓦、大梁一波一波砸下来，三次大震，最后一震连手机屏幕也裂
const FALT=3.4;
function fallAll(){const v=BM.v,big=v>=450,on=(t,f)=>later(t,()=>{if(mode==='mark'&&A.all)f()});A.fl=big?1:0;
 if(big){sfx.allroar();if(typeof FALL!=='undefined'){FALL.on=true;FALL.t=0}[14,18,22,16,10].forEach((n,k)=>on(.05+.44*k,()=>rubble(n)));on(1.67,()=>{A.ck=1;crack(1);sfx.crackx()});mood(.7,.8,1,8);HALO.gl=1;
  [.25,.95,1.65].forEach((t,j)=>on(t,()=>{A.shake=Math.max(A.shake,.036-.006*j);haptic([80,30,40]);for(let q=0;q<22;q++)emit({k:2,x:R(-4,4),y:R(0,.4),z:R(-2,6),vx:R(-1,1),vy:R(.4,2),vz:R(-1,1),dr:1.4,s:R(.4,.8),gr:R(.8,1.8),c:[.075,.058,.042],a:.26,L:R(1.2,2.4),fi:.1,fo:1.4,w:R(-.5,.5)})}));on(1.7,()=>{A.fl=2})}
 else sfx.stamp(tierOf(v));
 later(Math.max(0,(big?hitOf('allroar',.25):hitOf('stamp',.16))-SLAM),()=>ui.tier(big?6:7));later(big?FALT:1.4,()=>{busy=false;if(mode==='mark'){A.all=2;setM('turn')}})}
// —— 狮王 ——
function toOver(){const g=S.g;awake(false);A.wt=0;busy=false;const ok=()=>mode==='win'&&S.g===g,on=(t,f)=>later(t,()=>{if(ok())f()});if(g.n===1&&!g.nw){A.po=V.t;setM('over');sfx.amb(true);mood(1,1,1,3);return}
 const r=finalR(g);relight(1);for(const q of LP)q.on=-.1;setM('win');mood(.40,.45,.2,12);HALO.gl=.1;want({mo:[.05,10],th:[.2,6],ey:[1,6],br:[0,6],mn:[0,6],sh:[0,9],puf:[1,2.4],pit:[.05,5],yaw:[0,4]});if(g.n===1)sfx.record();else sfx.win();haptic([12,58,12,58,12,58,12,58,12,58,12,40,130]);on(.56-SLAM,()=>ui.win(r));
 on(.56,()=>{mood(1.15,1.25,1.2,9);HALO.gl=1;HALO.sp=1.2;for(const q of LP)q.on=1;A.shake=Math.max(A.shake,.026);want({mo:[.95,48],th:[1.1,40],mn:[1,30],sh:[.6,30],pit:[-.12,30],puf:[.2,3]});const m=mouth();wave(m,.04,.8,1.5);for(let j=0;j<4;j++)later(j*.17,()=>SW.push({z:1.4,r:.6,a:0,t:0,k:.8}));lamp(0,[0,2,2.6],[1,.70,.34],0,.6);seq().tw(0,1.3,q=>{LA[0].i=9*(1-q)});foil(120);spark3(60)});
 on(1.7,()=>want({mo:[.42,6],th:[.6,4],sh:[.05,5],mn:[.45,3],pit:[-.04,4]}));[1.1,1.75,2.4].forEach(t=>on(t,()=>foil(46)));on(g.n===1?2.7:3.7,()=>afterWin(r))}
const foil=n=>{for(let j=0;j<n;j++)emit({k:1,x:R(-4,4),y:R(4.5,8),z:R(-1,6),vx:R(-1,1),vy:R(-2.5,.5),vz:R(-1,1),g:3,dr:.9,s:R(.04,.09),c:[1.45,.97,.37],L:R(1.6,3.2),w:R(-12,12),fi:.1,fo:.6})};
const spark3=n=>{const m=mouth();for(let j=0;j<n;j++){const a=R(0,TAU),w=R(3,13);emit({k:3,x:m[0],y:m[1],z:m[2]+.2,vx:Math.sin(a)*w*.6,vy:Math.cos(a)*w*.5+2,vz:w,g:5,dr:1,s:R(.02,.05),c:[2.7,1.6,.55],L:R(.3,.9),st:1.4})}};
// 功力最低的：同一座大座子，上面坐着一只小金猫，「喵」
function afterWin(r){const g=S.g;if(sfx.stopg)sfx.stopg();if(g.n===1||!r.low.length){A.po=V.t;ui.hide();setM('over');sfx.amb(true);mood(1,1,1,4);return}
 cutTo(()=>{ui.hide();fresh();LI.on=false;Object.assign(KT,{on:true,mo:0,yaw:0,g:0,sq:0,rol:0});A.l0=V.t;HALO.gl=0;setM('lose');mood(.62,.8,.12,20);for(const l of LM)l.on=false;busy=true;const h=hitOf('meow',.05);later(.95-h,()=>sfx.meow());later(.95,()=>{seq().tw(0,.62,k=>{KT.mo=Math.sin(PI*Math.min(1,k*1.05))*.9;KT.rol=.16*Math.sin(PI*k);KT.sq=.10*Math.sin(PI*k)});ui.meow()});later(1.62,()=>{sfx.flop()});later(Math.max(0,1.62+hitOf('flop',.08)-SLAM),()=>ui.lose(r));later(1.62+hitOf('flop',.08),()=>{haptic(40);A.shake=Math.max(A.shake,.006);KT.g=.7});later(4.1,()=>{busy=false;endLose()})},.12,.2)}
function endLose(){if(mode!=='lose')return;cutTo(()=>{ui.hide();fresh();relight(1);A.po=V.t;setM('over');sfx.amb(true);mood(1,1,1,5)},.12,.3)}
// 气浪往镜头推
function swStep(dt){for(let i=SW.length-1;i>=0;i--){const w=SW[i];w.t+=dt;const k=w.t/.72;if(k>=1){SW.splice(i,1);continue}w.z=1.4+11*k;w.r=.6+4.6*k;w.a=w.k*Math.pow(1-k,1.3)*Math.min(1,k*9)}}
// 首页
function homeSet(){fresh();relight(1);A.all=0;mood(1,1,1,3);Object.assign(V,{amb:1,key:1,bk:1});A.az=0}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['loN',20],['wnN',22],['hdN',17]])fit($(i),m)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
const pop=(e,c='pop')=>{e.classList.remove(c);void e.offsetWidth;e.classList.add(c)};
const kick=(e,a,ms,o={})=>e.animate&&e.animate(a,{duration:ms,easing:'cubic-bezier(.2,.8,.3,1)',...o});
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace('二','两');
const tagOf=i=>el('span','tag'+(teamOf(i)?' t1':''),TEAM[teamOf(i)]);
const BADT={no:['没有开麦克风','要按「允许」才玩得到。刚才按错了，就重新打开这个网页再按一次。还是不行，到手机的设置里，把这个浏览器的麦克风打开。'],none:['找不到麦克风','这台机器没有麦克风，换手机来玩。'],busy:['麦克风正在忙','别的程式正在用麦克风，先关掉它，再按一次。'],old:['这个浏览器用不到麦克风','请用 Safari 或 Chrome 打开这个网址，不要在聊天软件里面开。'],mute:['麦克风没有声音','看看麦克风是不是被手挡住，或者在设置里被关掉了。']};
const SAYT=['','再大声！','撑住！','别停！','最后一口气！'];
const ui={
 hide(){for(const i of['fate','win'])$(i).className='';$('cnt').className='';$('go').className='';$('say').className='';$('num').className='';$('tier').className='';$('mew').className=''},
 // 轮到谁（吼的时候在最上面）
 who(){const g=S.g,h=$('hd');if(A.all){txt('hdN','大家一起吼');h.className='';return}if(!g)return;const i=['hold','boom','mark'].includes(mode)&&A.who>=0?A.who:upNow(g);txt('hdN',g.n===1?'你来吼':nameOf(i));h.className=g.md===2&&teamOf(i)?'t1':'';fits()},
 ask(on){const b=$('rdy');if(b){b.disabled=!!on;b.classList.toggle('off',!!on);b.textContent=on?'等你按「允许」':A.all?'准备好了':'我准备好了'}},
 bad(e){A.bad=BADT[e]?e:'no';setM('turn')},
 count(k){const c=$('cnt');txt(c,String(k));pop(c,'on')},
 go(){$('cnt').className='';pop($('go'),'on');$('tb').style.transform='scaleX(1)'},
 say(s){const e=$('say');if(!s){e.className='';return}txt(e,SAYT[s]);pop(e,'on')},
 time(q){$('tb').style.transform='scaleX('+q.toFixed(3)+')'},
 hold(){$('say').className='';$('go').className=''},
 num(n){const e=$('num');if(!e.classList.contains('on')){e.className='on';$('tier').className=''}txt('nmV',String(n))},
 // 盖章：k 0 到 5 六种叫法，6 地动山摇，7 再大声点
 tier(k){const i=$('tier'),n=k===6?'fal':k===7?'big':'t'+k;i.src='./'+n+'.webp';i.alt=k===6?'地动山摇':k===7?'再大声点':TIER[k];pop(i,'on');$('num').classList.toggle('lo',k<2||k===7);kick($('nmV'),[{transform:'scale(1.35)'},{transform:'none'}],260)},
 win(r){const g=S.g,w=$('win'),T=r.win;ui.numOff();txt('wnN',g.n===1?g.v[0]+' 功力':g.md===2&&r.tw>=0?TEAM[r.tw]:T.map(nameOf).join('、'));txt('wnT',g.n===1?g.nw===1?'新纪录':'第一次的成绩':g.md===2?r.tw<0?'两队一样大声':'平均 '+Math.round(r.tm[r.tw].av)+' 功力':(T.length>1?'一样大声，都是 ':'')+g.v[T[0]]+' 功力');w.className='on';fits()},
 lose(r){const g=S.g,T=r.low;$('mew').className='';txt('loN',g.md===2?TEAM[1-r.tw]:T.map(nameOf).join('、'));txt('loT',g.md===2?'平均 '+Math.round(r.tm[1-r.tw].av)+' 功力':'只有 '+g.v[T[0]]+' 功力');$('fate').className='on';fits()},
 numOff(){$('num').className=''},
 meow(){const p=scr2([KT.p[0]+.42,KT.p[1]+.85,KT.p[2]+.2]),m=$('mew');m.style.left=clamp(p[0],20,G.cw-130).toFixed(0)+'px';m.style.top=(p[1]-52).toFixed(0)+'px';pop(m,'on')}};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));h.append(q)}if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=n===1?'你':CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
// 名单
const list=(g,r)=>{const l=el('div','lst'),m=r.low.length;for(const i of r.o){const q=el('p',g.md===2?r.tw>=0&&teamOf(i)===r.tw?'wn':'':r.r[i]===0?'wn':m&&r.low.includes(i)?'hi':'');const b=el('b',null,nameOf(i));q.append(b,el('i',null,TIER[tierOf(g.v[i])]),el('strong',null,g.v[i]));if(g.md===2)b.append(tagOf(i));l.append(q)}l.onscroll=()=>more(l);return l};
const MICT='第一次会问能不能用麦克风，按「允许」。只在手机里量大小声，不录音。';
const VIEW={
 home(p){const g=S.g,go=g&&g.ph!=='end'&&g.k>0,t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ml=el('div','two');ml.setAttribute('role','group');ml.setAttribute('aria-label','怎么比');const ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));[...ml.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.md===i+1));ml.hidden=S.n<4;tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人开始':two(S.n)+'个人开始';
   ld.textContent=S.n===1?'对着手机吼三秒，金狮替你吼回来，震碎满殿的琉璃灯。'+(S.pb?'最高 '+S.pb+' 功力。':'看你有几成功力。'):S.n>3&&S.md===2?'分两队，单号对双号。轮流对着手机吼三秒，哪一队平均功力高，哪一队赢。':'轮流对着手机吼三秒，金狮替你吼回来，震碎琉璃灯。最大声的是狮王，最小声的，喵。';measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));ml.append(btn('各吼各的','',()=>{S.md=1;save();sfx.ui();re()}),btn('分两队','',()=>{S.md=2;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,ml,nm);if(go){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 // 轮到你：把手机交给他，按一下就开始
 turn(p){const g=S.g,rb=(t)=>{const b=btn(t,'pri',()=>{sfx.wake();ready()});b.id='rdy';return b},bad=A.bad;A.bad=null;
  if(bad){p.append(head(BADT[bad][0],BADT[bad][1],'bad'),rb('再试一次'));if(A.all)p.append(acts(btn('回到名单','',toList)));return}
  if(A.all===2){const v=A.last.v;p.append(head('合力\u00a0'+v,A.rc&&v?'大家一起吼，最高纪录':S.ab>v?'最高一次 '+S.ab:'震得手机都抖了',''),btn('再吼一次','pri',()=>{sfx.ui();A.all=1;setM('turn')}),acts(btn('回到名单','',toList)));return}
  if(A.all){p.append(head('大家一起吼','全部人凑过来，一起吼五秒。够大声，整座殿会塌。'),rb('准备好了'),acts(btn('回到名单','',toList)));return}
  const i=upNow(g),h=head(g.n===1?'准备好了吗':'轮到 '+nameOf(i),null);if(g.md===2)h.firstChild.append(tagOf(i));p.append(h);
  if(g.k&&A.who>=0&&g.v[A.who]!=null){const r=rankG(g),q=el('p','lastr');q.append(nameOf(A.who)+' '+g.v[A.who]+' 功力，'+TIER[tierOf(g.v[A.who])]+'。');if(g.k>1){const z=el('span','nb');if(r.r[A.who])z.append('目前最高 ',el('b',null,nameOf(r.o[0])+' '+g.v[r.o[0]]));else z.append(el('b',null,'目前最高'));q.append(z)}p.append(q)}
  const t=el('p','hint','手机拿到嘴巴前面，一个手掌远。数三下就吼，吼满三秒。');if(S.mx<-60&&!g.k)t.append(el('br'),MICT);p.append(t,rb('我准备好了'))},
 over(p){const g=S.g,r=finalR(g),T=r.win;
  if(g.n===1){const v=g.v[0];p.append(head(v+'\u00a0功力',TIER[tierOf(v)]+(g.nw===1?'，新纪录':g.nw===2?'，第一次的成绩':v===S.pb?'，跟最高那一次一样':'，最高一次 '+S.pb),g.nw===1?'':'pl'))}
  else if(g.md===2)p.append(head(r.tw<0?'两队一样大声':TEAM[r.tw]+' 赢了','平均 '+r.tm.map(t=>TEAM[t.t]+' '+Math.round(t.av)).join('，')),list(g,r));
  else p.append(head(T.length>1?T.map(nameOf).join('、')+' 一样大声':nameOf(T[0])+' 是狮王',r.low.length?r.low.map(nameOf).join('、')+' 是小猫':'大家一样大声'),list(g,r));
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(...(g.n>1?[btn('大家一起吼','',()=>{if(busy)return;sfx.ui();A.who=-1;ui.hide();toAll()})]:[]),btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function toList(){if(busy)return;sfx.ui();A.all=0;if(A.brk||A.ck)relight();setM('over')}
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);A.all=0;A.ask=0;micOff();sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(true)})}
function setM(m){mode=m;B.dataset.m=m;const g=S.g;B.dataset.solo=g&&g.n===1&&m!=='home'?1:0;if(m!=='home'){delete B.dataset.n;showNm=false}if(m==='turn'||m==='over')ui.hide();const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over'||m==='turn')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;ui.who();measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide())BX[2]=Math.max(240,p.left+86);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 头和鬃毛的外圈；带座子的整只；只有脸
const HEADP=[[-1.52,2.5,.2],[1.52,2.5,.2],[0,4.0,0],[-1.2,1.1,.4],[1.2,1.1,.4]],ALLP=[...HEADP,[-1.35,.05,1.2],[1.35,.05,1.2]],FACE=[[-1.05,2.3,.8],[1.05,2.3,.8],[0,3.45,.6],[0,1.15,1]];
function boomCam(){const w=wide(),W=G.cw,H=G.ch;return{el:-.10,az:0,tgt:[0,2.3,0],fov:w?.72:.86,pts:HEADP,box:w?[W*.30,H*.10,W*.70,H*.80]:[W*.03,H*.27,W*.97,H*.72]}}
// 站在同一个距离看（只换镜头的宽窄）：灯跟脸的相对位置就不会变，哪个画面都不会挡到脸
let CD=8;const fitD=(o,k=1)=>{let f=o.fov,c;for(let i=0;i<5;i++){c=fitCam({...o,fov:f});f=clamp(2*Math.atan(Math.tan(f/2)*c[2]/(CD*k)),.2,1.5)}return c};
function shotOf(){const w=wide(),W=G.cw,H=G.ch,sw=Math.sin((V.t-A.po)*.22);
 if(mode==='home')return fitD({el:-.07,az:.055*Math.sin(V.t*.23),tgt:[0,2,0],fov:.9,pts:ALLP,box:[BX[0]+6,BX[1]+2,BX[2]-6,BX[3]-2]});
 if(mode==='turn')return fitD({el:-.09,az:.05*sw,tgt:[0,2.2,0],fov:.85,pts:HEADP,box:w?[BX[0]+W*.05,H*.16,BX[2]-10,H*.92]:[W*.05,IN[0]+(H<641?66:H*.17),W*.95,Math.max(H*.34,BX[3]-8)]});
 if(mode==='inh'){const k=EZ.io(clamp(A.ih/IH));return fitD({el:-.09-.02*k,az:.03*(1-k),tgt:[0,2.25,0],fov:.85,pts:HEADP,box:w?[W*(.30-.06*k),H*(.08-.05*k),W*(.70+.06*k),H*(.86+.08*k)]:[W*(.03-.06*k),H*(.18-.02*k),W*(.97+.06*k),H*(.72+.03*k)]},1-.12*k)}
 if(mode==='roar'||mode==='hold'){const k=mode==='hold'?1:A.q;return fitD({el:-.11-.02*k,az:0,tgt:[0,2.3,0],fov:.85,pts:FACE,box:w?[W*(.34-.05*k),H*.06,W*(.66+.05*k),H*(.90+.06*k)]:[W*(.06-.10*k),H*.15,W*(.94+.10*k),H*.74]},.88-.12*k)}
 // 整座殿塌下来：退远一点，看得到金狮、座子、地板和柱子
 if(mode==='mark'&&A.fl&&A.all)return fitD({el:-.03,az:.03*Math.sin(V.t*.9),tgt:[0,2.1,0],fov:.95,pts:ALLP,box:w?[W*.29,H*.05,W*.71,H*.74]:[W*.09,IN[0]+H*.13,W*.91,H*.635]});
 if(mode==='boom'||mode==='mark')return fitCam(boomCam());
 if(mode==='win')return fitD({el:-.13,az:.05*Math.sin((V.t-A.po)*.5),tgt:[0,2.2,0],fov:.8,pts:HEADP,box:w?[W*.26,H*.36,W*.74,H*.98]:[W*.04,H*.40,W*.96,H*.94]});
 // 小猫：先远远看到空荡荡的大座子上一小只，再推近看它的脸
 if(mode==='lose'){const q=KT.p,z=V.t-(A.l0||0),k=EZ.io(clamp((z-.18)/.80)),a=fitCam({el:.05,az:0,tgt:[q[0],q[1]+.4,q[2]],fov:.46,pts:[[-1.5,.1,1.2],[1.5,.1,1.2],[q[0],q[1]+1.1,q[2]]],box:w?[W*.28,H*.42,W*.72,H*.97]:[W*.05,H*.44,W*.95,H*.90]}),b=fitCam({el:.10,az:.13*Math.sin(z*.55),tgt:[q[0],q[1]+.45,q[2]],fov:.46,pts:[[q[0]-.42,q[1],q[2]],[q[0]+.42,q[1],q[2]],[q[0],q[1]+.98,q[2]]],box:w?[W*.30,H*.50,W*.70,H*.88]:[W*.16,H*(H<641?.52:.47),W*.84,H*.80]});return a.map((v,i)=>typeof v==='number'?mix(v,b[i],k):b[i])}
 return fitD({el:-.07,az:.05*sw,tgt:[0,2,0],fov:.9,pts:ALLP,box:[BX[0]+8,BX[1]+4,BX[2]-8,BX[3]-8]})}
// 灯挂在哪里：照「金狮吼回来」那个镜头的画面来摆，排成一个拱门围着脸。0 在头顶、离金狮最近，越后面越往两边、往下、离镜头越近（碎的时候就从嘴巴往外一圈一圈碎）
const LMH=.62;                                                    // 一盏灯连流苏多高
const UVD=w=>{const o=[];for(let i=0;i<NL;i++){const r=i>>1,s=i%2?1:-1,t=r/(NL/2-1),h=k=>{const x=Math.sin(i*91.7+k*47.3)*4375.85;return x-Math.floor(x)-.5},z=r%2;
 if(w){const a=mix(.42,2.0,t);o.push([.5+s*((.20+.10*z+.13*t)*Math.pow(Math.sin(a),.35)+.02*h(1)),.44-.34*Math.cos(a)*(z?1:.82)+.03*h(2),.98-.42*t])}
 else{const a=mix(.20,1.86,t);o.push([.5+s*((z?.455:.395)*Math.sin(a)+.02*h(1)+(r?0:.03)),.475-(z?.36:.30)*Math.cos(a)+.012*h(2),.98-.40*t])}}return o};
function hangSet(){const c=fitCam(boomCam());CD=c[2];const ce=Math.cos(c[0]),f=[-Math.sin(c[1])*ce,-Math.sin(c[0]),-Math.cos(c[1])*ce],r=[Math.cos(c[1]),0,-Math.sin(c[1])],u=V3.x(r,f),eye=V3.add([c[3],c[4],c[5]],f,-c[2]),th=Math.tan(c[6]/2),as=G.cw/G.ch,D=c[2]-1.0;UVD(wide()).forEach(([x,y,d],i)=>{const z=D*d,X=((x*2-1)-c[7])*z*th*as,Y=((1-y*2)-c[8])*z*th,h=HANG[i];for(let j=0;j<3;j++)h[j]=eye[j]+f[j]*z+r[j]*X+u[j]*Y;h[1]+=LMH*.5;LM[i].c=(i*3+(i>>2))%4})}
function camera(dt){const t=mode==='inh'?.5:mode==='roar'?.35:mode==='hold'?.16:mode==='boom'?.30:mode==='win'?.5:mode==='home'?.3:mode==='over'?.8:mode==='lose'?.12:mode==='mark'&&A.fl?.42:.7;camTo(shotOf(),CM.k?t:0,dt);
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<200){A.di=.16;emit({x:R(-4,4),y:R(.3,5),z:R(-2,6),vx:R(-.1,.1),vy:R(-.05,.12),vz:R(-.1,.1),k:0,s:R(.010,.022),c:[.95,.60,.26],a:.42*Math.min(1,V.amb*1.3),L:R(4,7),dr:.1,fi:1.5,fo:2})}}
// —— 每一格 ——
function step(dt,rd){NOW+=dt*1000;V.t+=dt;micTick(rd||dt);for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);if(mode!=='roar')V.bk=mix(V.bk,LT.bk,e);
 if(mode==='inh'){A.ih+=dt;suck(dt);
  // 麦克风开着可是一点声音都没有
  if(VC.st==='on'&&VC.zt>1.3||VC.st==='bad'||VC.st==='off'){const er=VC.st==='on'?'mute':VC.err||'busy';stopTurn();ui.bad(er)}}
 else if(mode==='roar')roarStep(dt);else if(mode==='boom')boomStep(dt);
 if(!['roar','hold','boom'].includes(mode)){const h=mode==='win'?.9:mode==='inh'?.05:mode==='lose'?0:mode==='mark'&&A.all?.9:.14;HALO.gl+=(h-HALO.gl)*(1-Math.exp(-dt*(mode==='win'?6:3)));HALO.sp+=(.06-HALO.sp)*(1-Math.exp(-dt*1.4))}
 if(mode!=='hold')lampStep(dt);else lampStep(dt*.25);lionStep(dt);swStep(dt);stepG(dt);if(KT.on)KT.g*=Math.exp(-dt*2);
 V.dg*=Math.exp(-dt*5);if(mode==='win'||mode==='over')A.wt+=dt;stepP(dt);if(mode!=='hold')dustIdle(dt);camera(dt)}
// 吼到一半停掉（离开、麦克风坏了）：这一次不算，重来
function stopTurn(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;A.ask=0;micOff();VC.many=0;sfx.stop();ui.hide();for(const l of LA)l.i=0;V.fade=1;V.dim=1;V.wv[3]=0;mood(1,1,1,4)}
let last=0;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','turn','over'];
function frame(t){const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt,Math.min(.3,raw));draw();pace(raw)}requestAnimationFrame(frame)}
// —— 手指 ——
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();if(busy)return;if(mode==='win'&&A.wt>1.4&&S.g.n>1){for(const q of RUN)q.kill();RUN.clear();afterWin(finalR(S.g))}});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则 ——
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function sndBtn(){{const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();sfx.ui();if(A.all){if(mode==='turn')toList();return}goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input,button,a'))return;if((e.key===' '||e.key==='Enter')&&!e.repeat){const b=$('rdy');if(mode==='turn'&&b&&!b.disabled){e.preventDefault();b.click()}}});
addEventListener('resize',()=>{resize();IN=insets();measure();fits();hangSet();CM.k=null});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台、来电话：还没吼完的，这一次不算，重来
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){if(mode==='inh'||mode==='roar'){stopTurn();setM('turn');A.rd=1}save()}else if(A.rd){A.rd=0;toast('刚才离开了，再来一次')}});
addEventListener('pagehide',()=>micOff());
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){homeSet();V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.dg=.01;lamp(0,[0,3,2],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,y:2,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});SW.push({z:3,r:1,a:.02,t:0,k:.02});Object.assign(LI,{mo:.5,th:.5,br:.5,mn:.3,ey:.8});HALO.gl=.5;mode='home';camTo(shotOf(),0);smash(0,[0,0,1],.5);smash(1,[0,0,1],.5);rubble(3);stepG(.02);draw();if(typeof FALL!=='undefined'){FALL.on=true;FALL.t=1.72;rubble(24);stepG(.02);draw();FALL.on=false}KT.on=true;LI.on=false;draw();crack(.01);draw();crack(0);mode='boot';fresh();relight(1);SW.length=0;CM.k=null}
const PIC=[];
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['go','win','los','t0','t1','t2','t3','t4','t5']){const i=new Image();i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();hangSet();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
