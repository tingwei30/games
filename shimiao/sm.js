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
// ===== 画面 1：底子（从「编钟」搬来）：光、影子、金子的反光、粒子、气浪、最后合成 =====
// 坐标：x 向右，y 向上，z 朝镜头；地面 y=0，1 个单位 1 米。金兽在 z=0，正面朝 +z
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
// 数字轮上的字：0–9 和小数点，4×3 格，每格 160×180，白字黑底（test/num.mjs 画的）
const NUMI='data:image/webp;base64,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';
// —— 大圈的刻度：离十秒差 g 秒，就离正上方 170°×ln(1+g/.25)/ln41。左边太早，右边太晚；越靠近十秒放得越大 ——
const TH1=170*PI/180,LN41=Math.log(41),thOf=ms=>{const g=(ms-1e4)/1e3;return Math.sign(g)*TH1*Math.log(1+Math.min(10,Math.abs(g))/.25)/LN41},msOf=th=>1e4+Math.sign(th)*250*(Math.exp(Math.abs(th)/TH1*LN41)-1);
// 刻度那一条：摊平画成长长的一张，左右两头接在大圈的最下面
const SW=3072,SH=80;
function dialCv(im){const[c,k]=cv2(SW,SH),X=ms=>(thOf(ms)/TAU+.5)*SW,tk=(ms,h,w)=>{const x=X(ms);k.fillRect(x-w/2,3,w,h);k.fillRect(x-w/2,SH-3-h*.55,w,h*.55)};
 for(let i=-10;i<=10;i++)if(i)tk(1e4+i*10,i%5?9:15,i%5?2.6:3.6);for(let i=1;i<=10;i++)for(const s of[-1,1])tk(1e4+s*i*100,i%5?11:17,i%5?3.2:5);for(let i=3;i<=20;i++)for(const s of[-1,1])tk(1e4+s*i*500,i%2?11:17,i%2?3.4:5.4);
 const put=(t,ms,z)=>{const x0=X(ms),f=Math.abs(thOf(ms))>1.66?-1:1,w=[...t].reduce((a,g)=>a+(g==='.'?.36:.80),0)*z;k.save();k.translate(x0,SH*.52);k.scale(f,f);let x=-w/2;for(const g of t){const i=g==='.'?10:+g,a=(g==='.'?.36:.80)*z,sx=(i%4)*160+(g==='.'?46:6),sw=g==='.'?68:148;k.drawImage(im,sx,Math.floor(i/4)*180+14,sw,152,x+(a-sw/152*z*1.02)/2,-z/2,sw/152*z*1.02,z);x+=a}k.restore()};
 for(const[t,ms]of[['9.9',9900],['9.5',9500],['9',9000],['8',8000],['7',7000],['5',5000],['3',3000],['0',0],['10.1',10100],['10.5',10500],['11',11000],['12',12000],['13',13000],['15',15000],['17',17000],['20',20000]])put(t,ms,37);put('10',10000,46);return c}
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：[多亮, 谁的颜色, 花纹错开, 多暗] ——
const BI={bst:0,jwu:1,jwl:2,dia:3,crn:4,prl:5,rng:6,orb:7,brd:8,pin:9,gem:10,crn2:11,rai:12,pal:13};
// 每个人的颜色：没有红色
const PCOL=[[.05,.05,.05],[.020,.400,.190],[.640,.640,.600],[.030,.190,.620],[.900,.300,.020],[.360,.090,.560],[.030,.520,.560],[.860,.600,.030],[.820,.240,.420],[.380,.560,.050],[.170,.160,.190]],PLU=new Float32Array(PCOL.flat());
// 金乌的翅膀照 uFlp 弯：往外越远抬得越高
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;uniform float uFlp;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec3 p=aP;${f?'':'vec3 n=octd(aN);'}int b=int(aC.z*255.+.5);if(b==8){float s=p.x<0.?-1.:1.,k=max(abs(p.x)-.10,0.),F=uFlp+(uFlp<0.?-.01:.01),a=F*k,c=cos(a),e=sin(a);if(k>0.){p=vec3(s*(.10+e/F-aP.z*e),aP.y,(1.-c)/F+aP.z*c);${f?'':'n=vec3(n.x*c-s*n.z*e,n.y,s*n.x*e+n.z*c);'}}}
 vec4 l=vec4(p,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=b;vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 老青铜 1 鎏金 2 黑漆 3 石头 4 白玉、牙、珠子 5 宝石 6 兽眼 7 灯火、窗
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uTr,uFg;uniform sampler2D uTx;uniform vec3 uPl[11];uniform float uEy;   // uMr 倒影那一遍；uTr 大圈亮到哪里 [从, 到, 多亮, 十秒那一格多亮]；uFg 远的地方多雾；uEy 金兽的眼睛多亮
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
float gR=0.;vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.15+cc*1.2+.42*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.055,.024,.0095),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,gR+mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
// 老铜：底是黑褐色的氧化层，凸的地方磨得发金，凹的地方黑垢加一点铜绿
vec3 brz(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx){vec3 P=vL*1.35+vG.z*.37;float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5,f2=trs(P*.7,w3);
  float rub=clamp(.95*cx+.80*smoothstep(.47,.62,a)*.45+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10,0.,1.);rub=smoothstep(.10,.72,rub);float gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.),pt=smoothstep(.46,.80,gr*(.45+1.1*tw(P*1.1+.6,w3)));
  vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),rub);F0=mix(F0,vec3(.030,.017,.010),smoothstep(.25,.85,gr)*.9);vec3 n=toW(normalize(B+f1*.050+f2*.055));gK=vec3(.020,.0085,.0035);gE=vec3(.95,.72,.42);
  vec3 q=gold(n,V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);if(pt>.01){Sf s;s.alb=vec3(.050,.115,.082);s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=.66;s.ao=A;q=mix(q,lit(s,vW,vS,1.6),pt*.55);}return q;}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),gw=vG.x;int m=int(vM+.5);
 if(m==0)c=brz(B,V,w3,A,cc,cx);
 else if(m==1){float r=length(vL.xy);
  if(vB==3&&r>1.364&&r<1.556&&vL.z>.06&&B.z>.92){ // 刻度：黑漆底嵌金字；金乌飞过的地方亮起来
   float th=atan(vL.x,vL.y);vec4 t=texture(uTx,vec2(th/6.2832+.5,(1.556-r)/.192));float tx=smoothstep(.36,.56,t.b),ed=smoothstep(1.364,1.372,r)*smoothstep(1.556,1.548,r);vec2 g2=(t.rg-.5)*vec2(1.,-1.);vec2 ex=vec2(cos(th),-sin(th)),ey=vec2(sin(th),cos(th));vec3 g1=toW(normalize(B+vec3(ex*g2.x+ey*g2.y,0.)*2.2));
   float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0050,.0046,.0050);s.F0=vec3(.055);s.em=vec3(0.);s.N=N;s.ro=.20+.10*b;s.ao=A;c=lit(s,vW,vS,1.7);gK=vec3(.05,.018,.003);
   float on=smoothstep(uTr.x-.004,uTr.x+.004,th)*smoothstep(uTr.y+.004,uTr.y-.004,th)*uTr.z,hd=exp(-max(uTr.y-th,0.)*5.)*on,tn=smoothstep(.155,.140,abs(th))*uTr.w;
   c=mix(c*(1.-.4*smoothstep(.05,.5,t.a)),gold(g1,V,vW,vS,vec3(1.,.640,.190),.22,1.,1.6)*1.5+vec3(.42,.21,.045)*.34,tx);if(on>.004){ // 亮起来的那一段：琥珀色的珐琅，底下刻着放射的波纹，跟着镜头闪
    float rr=(r-1.46)*33.,q=cos(th*180.+1.1*sin(rr))*smoothstep(2.8,.9,length(fwidth(vL.xy))/r*180.);vec3 e=gold(toW(normalize(B+vec3(ex*q*.20,0.))),V,vW,vS,vec3(1.,.44,.070),.30,1.,1.6);
    c+=(e*.62+vec3(1.,.42,.075)*(.040+.016*q))*on*ed*(1.-tx)*(1.-.94*smoothstep(.02,.30,t.a));}
   c+=(vec3(1.,.50,.12)*.44*tx*on+vec3(1.,.62,.22)*(.12+.9*tx)*hd)*ed+vec3(1.,.66,.24)*(.05+.75*tx)*tn;}
  else{float k=vB==6?2.4:vB==8?1.7:vB==0||vB==1||vB==2?.85:1.3;c=gld(B,V,w3,vL*k+vG.z*.3,A,cc,cx);if(vB==6||vB==5)c+=mix(vec3(1.,.60,.20),uPl[int(vG.y+.5)]*1.6,.45)*gw*(.045+.22*pow(1.-nv,2.))*A;if(vB==8)c+=vec3(1.,.52,.14)*gw*(.16+1.1*pow(1.-nv,2.2))*(.3+.7*A);}}
 else if(m==2){float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0066,.0050,.0043)*(.7+.6*b);s.F0=vec3(.055);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.04));s.ro=.17+.12*b;s.ao=A;c=lit(s,vW,vS,1.7);if(vB==7){vec3 g=normalize(vL)*8.5,i=floor(g),f=fract(g)-.5;float h=fract(sin(dot(i,vec3(127.1,311.7,74.7)))*43758.5453),st=step(.60,h)*smoothstep(.20,.03,length(f-(vec3(fract(h*91.7),fract(h*37.3),fract(h*13.1))-.5)*.5));c+=vec3(1.,.74,.38)*st*(.45+3.4*gw)+vec3(.014,.030,.090)*gw*(.35+.65*nv)+vec3(1.,.56,.20)*gw*.30*pow(1.-nv,3.);}}
 else if(m==3){ // 石头
  vec3 P=vW*.6;float a=tw(P*.55,w3),b=tw(P*1.9+a*.3,w3),g=tw(P*6.7,w3);vec3 f=tri(P*3.1,w3)-.5;Sf s;s.alb=mix(vec3(.060,.056,.052),vec3(.230,.212,.188),clamp(.5+2.2*(a-.5)+1.3*(b-.5)+.6*(g-.5),0.,1.))*(1.-.6*cc)*(1.+.35*cx)*(vB==13?.35:1.);s.F0=vec3(.040);s.em=vec3(0.);s.N=toW(normalize(B+f*.32+trs(P*1.3,w3)*.25));s.ro=.42;s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 白玉、牙；珠子会从里面亮
  float a=tw(vL*2.1,w3),b=tw(vL*7.,w3);Sf s;s.alb=mix(vec3(.62,.50,.33),vec3(.80,.72,.58),clamp(.5+1.6*(a-.5)+.6*(b-.5),0.,1.))*(1.-.65*cc)*(.45+.55*A);s.F0=vec3(.05);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.,w3)*.03));s.ro=.18;s.ao=A;c=lit(s,vW,vS,1.7)+s.alb*vec3(.10,.075,.045)*A;if(vB==5)c+=vec3(1.,.60,.22)*gw*(.35+1.3*nv*nv)+vec3(1.,.72,.36)*gw*.5*fr;}
 else if(m==5){ // 宝石：光从里面透出来，外面一层很利的反光
  vec3 C=uPl[int(vG.y+.5)],B1=B;float sm=1.,hs=.5;
  if(vB==6){float q=atan(vL.y,vL.x)*10.1859,i=floor(q),f=fract(q)-.5;hs=fract(sin(i*12.9898+vG.z)*43758.5453);vec3 tg=normalize(vec3(-vL.y,vL.x,1e-4));B1=normalize(B+tg*(f*1.25+(hs-.5)*.30)+vec3(0.,0.,(fract(hs*7.3)-.5)*.30));sm=smoothstep(.50,.42,abs(f));}   // 环上的宝石：六十四颗，一颗一颗嵌上去，各自反光
  vec3 n=toW(normalize(B1+(tri(vL*1.3,w3)-.5)*.07)),R=reflect(-V,n),T=normalize(-V*.75-n*.66);float in2=pow(max(dot(n,V),0.),1.4),fc=mix(tw(vL*1.7+n*.30,w3),tw(vL*.63+n*.22,w3),.45);
  c=C*(env(T,.10)*1.5+env(vec3(-T.x,T.y,T.z),.02)*.8+dif(vW,n)*1.1+uKeyC*max(dot(n,uKey),0.)*.16+vec3(.055)*uAmb)*(.35+.9*fc)*(.4+.6*A);c+=env(R,.012)*(.055+.95*fr)*A+lan(vW,R,.06)*.30;c+=C*(C*.6+.4)*gw*(.45+2.3*in2*in2)*(.5+.9*fc)*(vB==6?.55+.9*hs:1.);c=mix(vec3(.030,.016,.005)*(.4+gw),c,sm);}
 else if(m==6){ // 眼睛
  float b=tw(vL*5.,w3);c=vec3(1.,.48,.10)*(.10+2.6*uEy)*(.35+.9*pow(nv,1.5))*(.7+.5*b)+env(reflect(-V,N),.02)*(.05+.9*fr);}
 else{ // 灯、窗：里面的光透过来
  float b=tw(vL*2.2,w3);Sf s;s.alb=mix(vec3(.46,.34,.20),vec3(.62,.50,.33),b)*(.5+.5*A);s.F0=vec3(.04);s.em=vec3(1.,.50,.16)*(.75+.75*b)*(.40+.60*nv)*(uFc.r*(vB==13?.34:2.4));s.N=toW(normalize(B+trs(vL*2.,w3)*.05));s.ro=.5;s.ao=A;c=lit(s,vW,vS,1.7);}
 {float k=pow(1.-nv,3.4)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(uFc*vec3(1.,.62,.24)*.42+vec3(.10,.14,.22)*uAmb)*k*(.20+.50*A)*(m==3||m==5?.25:.75);}   // 背后勾出来的边
 c*=mix(1.,.06,vG.w);if(vW.z<-20.&&m!=7)c=min(c*.30,vec3(.020,.018,.018));   // 远处的屋顶只留剪影
 {float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);c=mix(c,uFc*.030+vec3(.0050,.0058,.0085),f);}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 天：满天星星、一条银河 ——
const FSK=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uF,uR,uU,uFc;uniform vec4 uPj;uniform float uT,uFl,uK,uSt;   // uSt 星星多亮
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 sl(vec2 g,float th,float sz){vec2 i=floor(g),f=fract(g)-.5;float h=h2(i),r=length(f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.7);return mix(vec3(.72,.82,1.),vec3(1.,.86,.62),fract(h*53.1))*step(th,h)*smoothstep(sz,0.,r)*(.35+1.3*pow(fract(h*17.3),3.))*(.65+.35*sin(uT*(.8+h*2.6)+h*40.));}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl>.5)d.y=-d.y;float el=d.y,az=atan(d.x,-d.z);
 vec3 c=mix(vec3(.0125,.0122,.0150),vec3(.0024,.0036,.0082),smoothstep(-.05,.60,el))+uFc*.015*exp(-abs(el+.03)*8.);
 if(el>-.04){vec2 g=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))*vec2(max(cos(asin(clamp(d.y,-1.,1.))),.25),1.);float fd=smoothstep(-.03,.40,el);
  float b=dot(g,normalize(vec2(.62,-.78)))+.24,n=texture(uNz,g*.42+.1).w,n2=texture(uNz,g*1.3+.4).w,w=exp(-b*b*(26.-14.*n)),dk=smoothstep(.50,.66,n2*.55+texture(uNz,g*.9+.7).w*.45)*exp(-b*b*70.);
  c+=(vec3(.050,.055,.085)*(.35+1.1*n*n2*2.)+vec3(.050,.034,.022)*n2*exp(-b*b*60.))*w*(1.-.8*dk)*fd*(.55+.8*uSt);
  c+=(sl(g*26.,.80,.10)*.42+sl(g*46.+7.,.74,.13)*.20+sl(g*90.+3.,mix(.90,.55,w),.20)*.085*(1.+2.*w))*fd*(.45+1.1*uSt);}
 // 观星台很高：下面是远山，山脚下一片灯火，薄薄一层雾
 {float n1=texture(uNz,vec2(az*.55+.3,.37)).w,n2=texture(uNz,vec2(az*1.7+.1,.71)).w,m1=-.004+.085*(n1-.35)+.026*n2,m2=-.052+.060*(texture(uNz,vec2(az*.8+.6,.13)).w-.35)+.018*n2;vec3 mist=vec3(.0100,.0100,.0128)+uFc*.011;
  c=mix(c,mix(mist,vec3(.0040,.0044,.0066),smoothstep(-.06,.05,el)),smoothstep(-.0025,.0025,m1-el));c=mix(c,mix(mist*.9,vec3(.0030,.0032,.0046),smoothstep(-.13,-.02,el)),smoothstep(-.0025,.0025,m2-el));
  if(el<-.03){vec2 g=vec2(az*64.,el*92.),i=floor(g),f=fract(g)-.5;float h=h2(i),k=smoothstep(.40,.62,texture(uNz,vec2(az*.7+.2,el*1.3)).w)*smoothstep(-.03,-.07,el);c+=vec3(1.,.60,.24)*step(.55,h)*smoothstep(.17,.02,length((f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.6)*vec2(1.,.8)))*k*(.16+.40*fract(h*17.3))*(.8+.2*sin(uT*(1.+h*3.)+h*50.));}}
 o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform float uK;void main(){o=vec4(textureLod(uS,u,0.).rgb*uK,0.);}`;
// —— 地面：磨亮的黑石，嵌着金线的星图，照得出倒影 ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW,vS;uniform mat4 uSM;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),0.,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+SHD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[12],uFg;uniform vec2 uRs;uniform float uSt;   // uRp 落下来的震动 x z 多久 多大；uSt 星图多亮
float ln(float d,float w){float e=max(fwidth(d),.0015);return smoothstep(w+e,w-e*.2,abs(d))*min(1.,w/e+.35);}
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;vec2 sz=vec2(1.9,1.9),q=p/sz+.5;vec2 id=floor(q),f=(fract(q)-.5)*sz;float ed=min(sz.x*.5-abs(f.x),sz.y*.5-abs(f.y)),hh=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5),fd=1./(1.+D*D*.02);
 float jt=smoothstep(.016,.004,ed)*smoothstep(4.9,5.1,length(p)),n1=texture(uNz,p*.21+hh*.37).w,n2=texture(uNz,p*.73+hh).x,n3=texture(uNz,p*2.3).y,pd=.70+.30*smoothstep(.40,.56,texture(uNz,p*.13+.31).w*.7+n1*.3);   // pd 磨得多亮
 // 金线：五道圈、二十八格、小星点
 float r=length(p),an=atan(p.x,p.y),gi=0.;gi=max(gi,ln(r-2.02,.012));gi=max(gi,ln(r-2.12,.004));gi=max(gi,ln(r-3.05,.007));gi=max(gi,ln(r-4.35,.016));gi=max(gi,ln(r-4.50,.005));{float k=28./6.2832,a=(fract(an*k)-.5)/k*r;gi=max(gi,ln(a,.0045)*step(2.12,r)*step(r,4.35));float s=(fract(an*k+.5)-.5)/k*r,i=floor(an*k+.5);float rr=2.45+1.6*fract(sin(i*12.9)*43758.5);vec2 e=vec2(s*0.+a*1.,0.);float dd=length(vec2((fract(an*k+.5*fract(i*.37))-.5)/k*r,r-rr));gi=max(gi,smoothstep(.040,.030,dd)*step(r,4.35));gi=max(gi,ln(dd-.062,.005)*step(r,4.35));}
 vec2 g=(texture(uNz,p*.9+hh).xy-.5)*.22*(1.-pd)*fd+(vec2(hh,fract(hh*7.3))-.5)*.020+normalize(f+1e-4)*jt*.35*fd*(1.-.7*pd)+(texture(uNz,p*.6).xy-.5)*.018;
 for(int i=0;i<12;i++){vec4 rr=uRp[i];if(rr.w<=0.)continue;vec2 e=p-rr.xy;float d=length(e)+1e-3,x=d-rr.z*1.6,k=rr.w*exp(-rr.z*2.4)*exp(-x*x*50.)*(1.-exp(-d*9.));g+=e/d*cos(x*30.)*k*.5;}
 vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),fr=pow(1.-nv,5.),ro=mix(.42,.05,pd);vec2 uv=gl_FragCoord.xy/uRs,s0=uv+vec2(N.x,-abs(N.z)*.25+N.z*.55)*vec2(.16,.42)*min(1.,2.2/D+.05);
 vec3 rf=vec3(0.);float W=0.,sp=mix(.060,.010,pd)*min(1.,D*.22+.25);for(int i=0;i<9;i++){float z=float(i)/8.-.5,k=1.-abs(z)*1.2;rf+=textureLod(uRf,clamp(s0+vec2(N.x*.05*z,z*sp*2.),vec2(.003),vec2(.997)),mix(2.4,.6,pd)).rgb*k;W+=k;}rf/=W;
 vec3 al=mix(vec3(.014,.014,.016),vec3(.040,.038,.040),clamp(.5+1.3*(n1-.5)+1.1*(n2-.5)+.7*(n3-.5)+.30*(hh-.5),0.,1.))*(1.-.75*jt)*mix(1.,.45,pd);float nl=max(dot(N,uKey),0.),sh=shadow(vS,.003,1.8);
 vec3 c=al*(mix(vec3(.060,.036,.022),vec3(.050,.052,.066),.8)*uAmb*1.2+dif(vW,N)*1.15+uKeyC*nl*sh*.32);c+=rf*(.070+.92*fr+.24*pd)*mix(.70,1.,pd)*(1.-.6*jt*(1.-pd));c+=lan(vW,reflect(-V,N),ro)*(.05+.95*fr)*.8;
 {vec3 G=vec3(1.,.62,.20),R=reflect(-V,N);vec3 gc=G*(env(R,.30)*.55+dif(vW,N)*.9+uKeyC*nl*sh*.10+rf*.55+vec3(.020)*uAmb)+vec3(1.,.55,.16)*uSt*(.35+.65*exp(-abs(r-uSt*4.)*1.2));c=mix(c,gc,gi*.90);}
 float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,uFc*.030+vec3(.0050,.0058,.0085),fg);o=vec4(c*uDim,1.);}`;
// —— 数字轮：弯的一片，数字照数值滚。aD：[左边 x, 宽, 数值, 一格画面滚过几个字]，aE：[1 只有小数点, 多亮, 0, 0] ——
const VDR=HEAD+`in vec2 aP;in vec4 aD,aE;uniform mat4 uVP,uSM;uniform vec4 uDr;out vec3 vW,vS,vN;out vec2 vA;flat out vec4 vD,vE;void main(){float a=mix(-uDr.w,uDr.w,aP.y);vW=vec3(aD.x+aD.y*aP.x,uDr.x+uDr.z*sin(a),uDr.y+uDr.z*cos(a));vN=vec3(0.,sin(a),cos(a));vA=vec2(aP.x,a);vD=aD;vE=aE;vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FDR=HEAD+ENV+SHD+GLD+`in vec3 vW,vS,vN;in vec2 vA;flat in vec4 vD,vE;out vec4 o;uniform sampler2D uNm;uniform vec4 uMr,uDr;uniform vec2 uMo;
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);float C=.62832,w=vD.z-vA.y/C,q=.5+(vA.x-.5)*vD.y/.5,L=max(0.,log2(max(fwidth(q)*160.,fwidth(vA.y)/C*180.))-.4);vec4 t=vec4(0.);float bl=vD.w;int n=bl>.04?10:1;
 for(int i=0;i<n;i++){float x=w+(n>1?(float(i)+.5)/float(n)-.5:0.)*bl,k=floor(x+.5),y=x+.5-k,d=vE.x>.5?10.:mod(k,10.);if(vE.x>.5){y=.5-vA.y/C;if(y<0.||y>1.){t+=vec4(.5,.5,0.,0.);continue;}}t+=textureLod(uNm,(vec2(mod(d,4.),floor(d/4.))+clamp(vec2(q,y),.01,.99))*vec2(.25,.33333),L);}t/=float(n);
 float tx=mix(smoothstep(.36,.58,t.b),t.b*1.15,smoothstep(.04,.5,bl)),X=min(vA.x,1.-vA.x)*vD.y,ao=smoothstep(uMo.y+.02,uMo.y-.16,vW.y)*smoothstep(uMo.x-.02,uMo.x+.13,vW.y),lt=vE.y;
 Sf s;s.alb=vec3(.0062,.0052,.0050);s.F0=vec3(.05);s.em=vec3(0.);s.N=N;s.ro=.24;s.ao=ao;vec3 c=lit(s,vW,vS,1.6)*.8;
 vec3 g=normalize(N+(vec3(1.,0.,0.)*(t.r-.5)+vec3(0.,N.z,-N.y)*(.5-t.g))*2.3);gK=vec3(.05,.018,.003);
 vec3 gc=gold(g,V,vW,vS,vec3(1.,.650,.200),.24,mix(.5,1.,ao),1.6)*1.25+vec3(1.,.60,.18)*lt*(.62+.30*g.y);c=mix(c*(1.-.45*smoothstep(.05,.5,t.a)),gc*(.35+.65*ao),tx);c+=vec3(1.,.50,.13)*lt*.030*ao;
 float rm=smoothstep(.016,.012,abs(X-.012));if(vE.x<.5)c=mix(c,gold(normalize(N+vec3(vA.x<.5?-.5:.5,0.,0.)),V,vW,vS,vec3(1.,.62,.18),.25,ao,1.6)*.8,rm);c*=smoothstep(.0,.004,X);
 o=vec4(keep(c)*uDim,1.);}`;
// —— 光线：光柱、星星连线、金乌拖的尾巴。aD aE：两头 [x y z 半宽]，aF 颜色和多亮，aG：[多利, 尾巴淡掉多少, 1 有灰尘, 0] ——
const VLN=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform vec3 uCam;out vec2 u;flat out vec4 c,k;void main(){u=aP;c=aF;k=aG;vec3 p=mix(aD.xyz,aE.xyz,aP.y),d=normalize(aE.xyz-aD.xyz+1e-5),s=normalize(cross(d,uCam-p)+1e-6);gl_Position=uVP*vec4(p+s*(aP.x*2.-1.)*mix(aD.w,aE.w,aP.y),1.);}`;
const FLN=HEAD+`in vec2 u;flat in vec4 c,k;out vec4 o;uniform sampler2D uNz;uniform float uT;void main(){float x=u.x*2.-1.,a=(exp(-x*x*k.x)-exp(-k.x))/(1.-exp(-k.x))*mix(1.,1.-u.y,k.y);if(k.z>.5){float n=texture(uNz,vec2(x*.31+.2,u.y*.7-uT*.05)).w*.6+texture(uNz,vec2(x*.83,u.y*1.9-uT*.11)).w*.4;a*=.45+1.2*smoothstep(.35,.70,n);}o=vec4(c.rgb*c.a*a,0.);}`;
// ===== 画面 3：摆在哪里、环怎么转、数字轮、金乌、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,2,9],tgt:[0,2,0],fov:1.1,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.4],ca:0,vig:.44,sat:1.05,wv:[0,0,0,0],vp:null,ck:0,ckr:0,ckc:[.5,.5],kn:0,kp:new Float32Array(12),fg:.020,sk:1,
 num:0,nv:0,nl:1,tr:[-3.2,-3.2,0,0],ey:.35,st:0,fst:0,cs:.10,cg:1,og:0,pg:.2,solo:0};   // num 数字轮（百分之一秒）、nv 一秒滚多少、nl 多亮；tr 大圈亮到哪里；ey 眼睛；st 星星、fst 地上星图多亮；cs 星星连线多亮、cg 画到哪里；og 天球、pg 珠子多亮；solo 只拍宝石按钮
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const DG=PI/180;
// 浑天仪：CY 圆心多高；RS 五道环多大，RZ 每一道的轴在上一道里面斜几度。一道套一道，外面的停了，里面的还在它里面转
const CY=3.32,RS=[1.24,1.08,.93,.79,.66],RZ=[PI/2,.38,PI/2+.5,-.42,PI/2-.2],WB=[.42,-.55,.68,-.80,.95];
// RG[k]：a 转到几度、w 一秒几圈、to 要对齐到几度（null 是自由转）、j 急停的时候抖一下、c 谁的颜色、g 宝石多亮、g0 平常多亮、on 还在不在
const RG=RS.map((r,k)=>({a:k*.9+.5,w:0,to:null,av:0,j:0,jt:0,c:0,g:0,g0:0,on:true}));
function ringM(k){let m=M4.T(JW.sx,CY+JW.sy,0);for(let i=0;i<=k;i++){const r=RG[i];m=M4.chain(m,M4.Z(RZ[i]),M4.X(r.a+r.j*Math.sin(r.jt*66)))}return M4.mul(m,M4.S(RS[k]))}
// JW 金兽的嘴：o 张开多少（0 咬住）；sx sy 咬下去整座抖。BR 金乌：M 摆在哪里、fl 翅膀抬多高、g 多亮。FR 掉下来的那一道环。PN 刻度圈上的宝石
const JW={o:1,sx:0,sy:0,k:0},BR={on:false,M:null,ph:0,fs:7,fa:.55,f0:.25,g:.5,p:[0,0,0]},FR={on:false,M:null,c:0,g:0,k:0},PN=[];
let MK={win:[1.20,.46,1.16,.42],mid:.81,eye:[.5,1.4,.5],band:[1.36,1.56,.09],prl:[0,1.86,0],lamp:[-.3,1.6,.4],top:1.64},PV={};
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>12)RPL.shift()}
const FLK=Array.from({length:64},(_,i)=>[i*1.7%6.28,3.1+i*.37%2.3,7.3+i*.61%3.1]),flick=(i,t)=>{const f=FLK[i&63];return .90+.05*Math.sin(t*f[1]*.6+f[0])+.04*Math.sin(t*f[2]*.5+f[0]*2.)};
const CRA=[1.98,0,-2.25,-.42],RAI=[];for(let i=-6;i<=6;i++)RAI.push([i*2,-6.4,0]);for(const s of[-1,1])for(let i=0;i<4;i++)RAI.push([s*6.6,-5.4+i*2,PI/2]);   // 铜鹤、栏杆
// 星星连成的图：[左右几度, 多高几度]，头一个是北斗
const CST=[[[-21,20],[-17,22.4],[-13.6,20.6],[-10.2,19.2],[-9.8,15.2],[-5.2,14.4],[-4.6,18.4],[-10.2,19.2]],[[6.4,13],[9.6,16.6],[8.2,20.8],[12.6,22.6],[16.2,19.6],[13.4,15.2],[9.6,16.6]],[[-31,12],[-27,17],[-22,15],[-24,10],[-31,12]],[[-36,28],[-30,31],[-27,27],[-21,30],[-17,27]],[[20,11],[24,15],[29,13.5],[31,18],[27,21],[24,15]],[[18,27],[23,30],[29,28],[34,32]],[[-10,28],[-5,32],[0,29],[5,32.5],[10,28.5]],[[-25,40],[-18,43],[-13,38],[-18,36],[-25,40]],[[12,38],[17,42],[24,40],[21,36],[12,38]],[[-6,43],[0,47],[6,43.5],[0,40],[-6,43]]];
const sph=([a,e],r=46)=>{a*=DG;e*=DG;return[Math.sin(a)*Math.cos(e)*r,Math.sin(e)*r,-Math.cos(a)*Math.cos(e)*r]},CSG=[],CSP=[];CST.forEach((L,j)=>L.forEach((p,i)=>{CSP.push([sph(p),j]);if(i)CSG.push([sph(L[i-1]),sph(p),j*.06+i*.05])}));
// 光线：一格画完就清掉，谁要就每一格自己放
const LNS=[],MAXL=200,LB=new Float32Array(MAXL*16),line=(a,wa,b,wb,c,al,soft=4,fd=0,du=0)=>{if(LNS.length<MAXL)LNS.push([...a,wa,...b,wb,...c,al,soft,fd,du,0])};
// 数值 → 四个轮子各转到哪里（像里程表：小的转过 9 才带动大的）
function wheels(x){const o=[0,0,0,0];let c=x%10,f=Math.floor(x/10);o[3]=c;let k=Math.max(0,c-9);for(let i=2;i>=0;i--){const d=f%10;o[i]=d+k;k=d===9?k:0;f=Math.floor(f/10)}return o}
// 金乌沿着大圈飞：头朝前
const crowAt=(th,r=1.60,s=.26,z=.34,tl=0)=>{BR.p=[Math.sin(th)*r,CY+Math.cos(th)*r,z];BR.M=M4.chain(M4.T(...BR.p),M4.Z(-th-PI/2),M4.Y(tl),M4.S(s))};
function stepG(dt){for(const r of RPL)r.t+=dt;for(const r of RG){if(r.to!=null){const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){r.av+=((r.to-r.a)*190-r.av*22)*h;r.a+=r.av*h}}else{r.a+=r.w*TAU*dt;r.av=r.w*TAU}r.jt+=dt;r.j*=Math.exp(-dt*9);r.g=r.g0+(r.g-r.g0)*Math.exp(-dt*3.2)}
 JW.k*=Math.exp(-dt*11);JW.sx=.016*JW.k*Math.sin(V.t*97);JW.sy=-.022*JW.k*Math.cos(V.t*83);if(BR.on)BR.ph+=dt*BR.fs;for(const p of PN){p.s+=(1-p.s)*(1-Math.exp(-dt*13));p.g=p.g0+(p.g-p.g0)*Math.exp(-dt*2.6)}
 if(!calm.matches&&Math.random()<dt*5)emit({k:0,x:R1(-2.4,2.4),y:R1(.2,5.2),z:R1(-2.5,2.4),vx:R1(-.06,.06),vy:R1(-.02,.08),vz:R1(-.05,.05),dr:.1,s:R1(.004,.009),c:[1.1,.76,.36],a:.5,L:R1(3,6),fi:1,fo:1.5,fl:-9})}
const KEY0=V3.nz([-.42,.74,.62]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,40),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

const NIN=72,IA=new Float32Array(NIN*16);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}

async function numIm(){const i=new Image();i.src=NUMI;try{await i.decode();return i}catch(e){const[c,k]=cv2(640,540);k.textAlign='center';k.textBaseline='middle';k.font='900 170px Georgia,serif';[...'0123456789.'].forEach((g,j)=>k.fillText(g,(j%4)*160+80,Math.floor(j/4)*180+92));return c}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./shimiao-v1',k=>{pg[0]=k;tell()}),d2=numIm();d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pwt=P(VWT,FWT);G.pdr=P(VDR,FDR);G.pln=P(VLN,FLN);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];for(const p of H.parts)PV[p.name]=p.pivot;fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 {const im=await d2,[c,k]=cv2(640,540);k.drawImage(im,0,0);G.nm=relief(c,640,540,2.4,gl.CLAMP_TO_EDGE,G.prl);G.tx=relief(dialCv(im),SW,SH,1.5,gl.REPEAT,G.prl)}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),sb=buf(new Float32Array(Array.from({length:18},(_,j)=>[0,j/17,1,j/17]).flat())),qv=(n,cap,b0=qb)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b0);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);[G.lv,G.lvb]=qv(4,LB.byteLength);[G.dv,G.dvb]=qv(2,5*32,sb);
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},SOZ=60,DW=[[-1.19,.55],[-.64,.55],[-.09,.18],[.09,.55],[.64,.55]],DA=new Float32Array(40);
const G0=[0,0,0,0],putM=(M,g=G0)=>{gl.vertexAttrib4f(3,M[0],M[4],M[8],M[12]);gl.vertexAttrib4f(4,M[1],M[5],M[9],M[13]);gl.vertexAttrib4f(5,M[2],M[6],M[10],M[14]);gl.vertexAttrib4f(6,g[0],g[1],g[2],g[3])};
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[1.95*ky,1.62*ky,1.22*ky],pr=M4.persp(V.fov,W/Hh,.06,90);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,I0=M4.I(),X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],ez=V.eye[2],solo=V.solo;skyT(W,Hh);
 const fi=1.05*clamp(V.bk,0,2)*(.96+.04*flick(3,t)),FC=[1*fi*.70,.62*fi*.70,.30*fi*.70];ST.dc=ST.tri=0;
 const SM=fitSM(boxQ(-1.75,1.75,0,5.45,-1.1,FR.on?4.0:.9),[0,2.6,0],.05);
 // 两只铜鹤嘴里的灯
 const lm=MK.lamp,cM=s=>s>0?M4.chain(M4.T(CRA[0],0,CRA[2]),M4.Y(CRA[3])):M4.chain(M4.S(-1,1,1),M4.T(CRA[0],0,CRA[2]),M4.Y(CRA[3])),CP=[1,-1].map(s=>M4.pt(cM(s),lm)),LP=new Float32Array(16),LC=new Float32Array(12);
 LA.forEach((l,j)=>{if(l.i>.005){LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3);return}if(j<2||solo)return;const p=CP[j-2],k=flick(j,t)*V.bk*5.5;LP.set([...p,.17],j*4);LC.set([k,k*.60,k*.26],j*3)});
 let ni=0;const IS={},put=(m,g)=>{if(ni>=NIN)return;const o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=g[0];IA[o+13]=g[1];IA[o+14]=g[2];IA[o+15]=g[3]},grp=(n,f)=>{const a=ni;f();IS[n]=[a,ni-a]},Z0=[0,0,0,0];
 if(solo)grp('gem',()=>put(M4.T(0,0,SOZ),[.12,solo,.3,0]));
 else{const D=M4.T(JW.sx,CY+JW.sy,0);
  grp('bst',()=>put(I0,Z0));grp('jwu',()=>put(M4.T(0,JW.o*.42,0),[0,0,.4,0]));grp('jwl',()=>put(M4.T(0,-JW.o*.40,0),[0,0,.9,0]));grp('dia',()=>put(D,[0,0,.7,0]));grp('crn',()=>put(D,[0,0,.2,0]));grp('prl',()=>put(M4.mul(D,M4.T(...MK.prl)),[V.pg,0,0,0]));grp('orb',()=>put(M4.chain(M4.T(JW.sx,CY+JW.sy,0),M4.Z(.41),M4.Y(t*.12)),[V.og,0,0,0]));
  grp('rng',()=>{RG.forEach((r,k)=>{if(r.on)put(ringM(k),[r.g,r.c,k*1.3,0])});if(FR.on&&FR.M)put(FR.M,[FR.g,FR.c,FR.k*1.3,0])});
  grp('brd',()=>{if(BR.on&&BR.M)put(BR.M,[BR.g,0,0,0])});grp('pin',()=>{for(const p of PN)put(M4.chain(D,M4.Z(-p.th),M4.T(0,1.545,.125),M4.S(p.s*p.z)),[p.g,p.c,0,p.d])});
  grp('crn2',()=>put(cM(1),[0,0,.3,0]));grp('crn2-',()=>put(cM(-1),[0,0,.8,0]));grp('rai',()=>RAI.forEach(([x,z,a],i)=>put(M4.chain(M4.T(x,0,z),M4.Y(a)),[0,0,i*.7,0])));grp('pal',()=>put(M4.T(0,-10.2,-34),[0,0,0,0]))}
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}
 const flp=BR.f0+BR.fa*S(BR.ph);
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.rg||0),Math.sin(V.rg||0));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh||solo?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx);u.uNm&&bindT(p,'uNm',5,G.nm);u.uTr&&gl.uniform4fv(u.uTr,V.tr);u.uPl&&gl.uniform3fv(u.uPl,PLU);u.uEy&&gl.uniform1f(u.uEy,V.ey);u.uFlp&&gl.uniform1f(u.uFlp,flp);u.uSt&&gl.uniform1f(u.uSt,V.fst);u.uFg&&gl.uniform4f(u.uFg,12,V.fg,0,0);return u};
 const inst=(m,n,k=n)=>{const[a,c]=IS[k]||[0,0],r=m.rg[n];if(!c||!r)return;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c};
 const men=m=>{gl.bindVertexArray(m.vi);for(const n of['bst','jwu','jwl','dia','crn','prl','orb','rng','brd','pin'])inst(m,n)},room=m=>{gl.bindVertexArray(m.vi);for(const n of['crn2','rai','pal'])inst(m,n);gl.frontFace(gl.CW);inst(m,'crn2','crn2-');gl.frontFace(gl.CCW)},all=m=>{if(solo){gl.bindVertexArray(m.vi);inst(m,'gem');return}men(m);room(m)};
 // 数字轮
 {const w=wheels(((V.num%1e4)+1e4)%1e4),b=Math.abs(V.nv)/60*.8,bl=[b/1e3,b/100,0,b/10,b],vv=[w[0],w[1],0,w[2],w[3]];DW.forEach(([x,dw],i)=>DA.set([x,dw,vv[i],Math.min(bl[i],6),i===2?1:0,V.nl,0,0],i*8));gl.bindBuffer(gl.ARRAY_BUFFER,G.dvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,DA)}
 const drums=(v,e)=>{if(solo||JW.o<.02)return;const u=com(G.pdr,v,e),[,y0,y1,z]=MK.win;gl.uniform4f(u.uDr,(y0+y1)/2,z-.05-.9,.9,.47);gl.uniform2f(u.uMo,y0,y1);gl.bindVertexArray(G.dv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,36,5);ST.dc++};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+4)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}if(!solo){for(const p of CP){const k=V.bk*.60;PA.set([...p,.50,1.0*k,.54*k,.20*k,.60,0,0,0,0,0,0,1,.2],pn*16);pn++}if(V.pg>.02){const p=[JW.sx+MK.prl[0],CY+JW.sy+MK.prl[1],MK.prl[2]],k=Math.min(V.pg,1.5);PA.set([...p,.42+.28*k,1.0*k,.60*k,.24*k,.55,0,0,0,0,0,0,1,.15],pn*16);pn++}if(V.cs>.01)CSP.forEach(([p,j],i)=>{if(pn>=MAXP+38)return;const k=V.cs*(.8+.2*S(t*1.3+i*2.1));PA.set([...p,.32+.22*V.cs,1.25*k,1.05*k,.75*k,1,0,0,0,0,0,0,1,0],pn*16);pn++})}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 if(!solo&&V.cs>.01)for(const[a,b,d]of CSG){const k=clamp((V.cg*1.6-d)/.35);if(k>0)line(a,.075,V3.mix(a,b,k),.075,[1,.80,.48],V.cs*.85,5)}
 const nl=solo?0:LNS.length;if(nl){for(let i=0;i<nl;i++)LB.set(LNS[i],i*16);gl.bindBuffer(gl.ARRAY_BUFFER,G.lvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,LB,0,nl*16)}LNS.length=0;
 const lines=(v,e)=>{if(!nl)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.depthMask(false);com(G.pln,v,e);gl.bindVertexArray(G.lv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nl);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=(fl)=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform3fv(u.uFc,FC);gl.uniform4fv(u.uPj,PJ);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uSt,V.st);gl.uniform1f(u.uK,solo?0:V.sk);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh&&!solo){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);men(G.ml);gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
 if(!solo){const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);all(G.ml);drums(vq,em);lines(vq,em);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);all(solo?G.mf:M);gl.disable(gl.CULL_FACE);drums(vp,V.eye);
 if(!solo){const u=com(G.pwt,vp);gl.uniform4f(u.uWr,40,0,Math.max(ez+3,8),-6.9);const R8=new Float32Array(48);RPL.forEach((r,i)=>R8.set([r.x,r.z,r.t,r.a],i*4));gl.uniform4fv(u.uRp,R8);gl.uniform2f(u.uRs,W,Hh);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 lines(vp,V.eye);flat(vp,V.eye);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);bindT(G.pc,'uCk',2,G.ck||G.nz);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);gl.uniform1f(c.uKn,V.kn);gl.uniform2fv(c.uKp,V.kp);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// 每个颜色的宝石拍一张，放在按钮上（拍一次，留着用）
const GPT={};
function gemPic(c){if(GPT[c])return GPT[c];const v=Object.assign({},V),k=CM.k,w=CM.v,L=LA.map(l=>Object.assign({},l)),pt=PT.splice(0);LA.forEach(l=>l.i=0);lamp(0,[-1.1,1.3,SOZ+1.7],[1,.86,.62],2.6,.42);lamp(1,[1.3,-.5,SOZ+1.2],[1,.60,.28],1.3,.4);Object.assign(V,{solo:c,fade:1,dim:1,key:1.2,amb:1.15,bk:0,vig:0,ck:0,rad:0,ca:0,roll:0,sh:[0,0],wv:[0,0,0,0]});SK[0]=SK[1]=0;
 const z=Math.min(G.cw,G.ch,320),x0=(G.cw-z)/2,y0=(G.ch-z)/2;camTo(fitCam({el:.10,az:-.12,tgt:[0,0,SOZ],fov:.34,pts:[[-.5,0,SOZ],[.5,0,SOZ],[0,.5,SOZ],[0,-.5,SOZ]],box:[x0+3,y0+3,x0+z-3,y0+z-3]}),0);draw();const cn=document.createElement('canvas');cn.width=cn.height=200;const x=cn.getContext('2d'),q=cv.width/G.cw;x.imageSmoothingQuality='high';x.drawImage(cv,x0*q,y0*q,z*q,z*q,0,0,200,200);
 PT.push(...pt);Object.assign(V,v);LA.forEach((l,i)=>Object.assign(l,L[i]));CM.k=k;CM.v=w;return GPT[c]=cn}
// —— 镜头 ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(!V.solo&&V.eye[1]<.30)V.eye[1]=.30;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
/* 十秒的声音。全部当场算出来，没有录音档。
   半夜的观星台，很高、很空，一座几吨重的金属机器：铜、金、齿轮、铰链。
   两种极端：按住的时候 spin() 压着喘不过气，没有任何一秒一秒的节奏；揭晓的时候痛快。
   bite() 一口咬下去，所有声音切断，后面又闷又静；still() 以后只剩很远的风，open() 才回来。
   HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag() */
class MSnd{
  static HIT={ui:.005,card:.008,swish:.08,tick:.008,draw:.006,pad:.002,off:.02,ready:.48,go:.002,sec:.002,bite:.05,stop:.022,open:.05,near:.007,lock:.022,ten:.004,exact:.6,far:.35,bad:.024,win:.7,nice:.005,rec:.005};
  /* 五颗宝石、五道环：宫商角徵羽，几倍 */
  static F5=[1,9/8,5/4,3/2,5/3];
  /* 每样东西多大声 */
  static G={tk:.45,cd:0.62,sh:0.17,tt:0.92,dw:0.48,pd:.61,of:.3,rd:0.4,gg:0.42,sc:.78,bt:1,s1:.082,s2:.11,s3:.055,s4:.05,m1:.2,m2:.09,st:.72,op:0.5,rk:.5,rc:.6,wh:.075,nr:.67,lk:1,lb:0.42,tn:0.43,ek:.5,ex:.62,cy:.35,sm:.34,gz:.3,fr:.84,bd:.5,wr:0.62,wn:0.6,wl:.4,nc:.365,dr:.5,rr:.21,ye:.04,fl:.045,ji:.05};
  /* 好几个版本并排：[几个, 每个几秒] */
  static SL={tk:[4,.12],tt:[4,.14],cd:[2,.4],pd:[10,.7],of:[5,.2],sc:[3,.3],st:[5,1.3],rk:[8,.08],rc:[3,.16],nr:[2,.4],lk:[3,.4],wr:[5,1.1],dr:[3,.8],rr:[2,.7]};
  static SR={ye:24000,fl:24000,ji:24000,s1:24000,s2:24000,s3:24000,s4:24000,m1:24000,m2:24000,wh:24000,sh:32000};
  static SE={};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.md=0;this.sp=this.rn=null;this.qf=this.sq=-9;
    this.q=['tk','pd','of','sh','gg','sc','bt','rd','s1','s2','m1','s3','s4','m2','st','ye','ji','ir','op','rk','rc','wh','nr','lk','lb','tn','fr','wr','dr','wn','bd','ek','ex','gz','cy','sm','wl','nc','fl','tt','dw','cd','rr'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||MSnd.MK[j.k](MSnd.kit(MSnd.SE[j.k]||7,MSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1700,1300,2,1.6],sh:[.26,.08,2600,1600,.8,.9],tt:[.04,.0004,1500,1100,2,1.8],cd:[.08,.001,700,420,1.2,2],dw:[.3,.001,1200,900,1.4,1.6],pd:[.09,.0006,1500,1300,4,2.4],of:[.04,.0005,1900,1700,3,1.6],rd:[.5,.46,300,1500,2,1.6],gg:[2,.002,260,170,1.2,3.4],sc:[.04,.0004,2200,1700,2,2],bt:[.4,.047,1100,260,.4,3.6],st:[.4,.022,2100,1700,2,2.4],op:[.45,.04,300,520,1.6,2],rk:[.02,.0004,2300,1800,2,1.6],rc:[.04,.0004,1300,900,2,1.8],nr:[.09,.0005,2400,2400,8,2.4],lk:[.1,.02,900,500,1.2,2.6],lb:[.7,.001,1180,1180,14,3],
    tn:[2.2,.008,520,240,.8,3],ek:[.1,.001,3400,2000,1,1.6],ex:[3,.004,520,160,.5,3.8],cy:[1.4,.3,1600,1500,7,2.4],sm:[2,.8,4200,5200,2,.9],gz:[1.2,.1,500,3600,1.4,1.4],fr:[.6,.347,700,240,.5,3],bd:[.4,.01,300,200,1.4,2.4],wr:[.4,.001,1500,1400,5,2],wn:[2.4,.004,700,220,.5,3.6],wl:[1.6,.1,3000,3600,2,1],nc:[.6,.001,700,680,7,2.4],dr:[.4,.002,260,120,.9,3],rr:[.3,.001,2100,2000,4,1.6]};
  _fb(k,o){const p=MSnd.FB[k];if(!p)return MSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:MSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||MSnd.MK[k](MSnd.kit(MSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 环的风声、齿轮、锁：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 咬、手指、大锣大钟走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：高处的夜风、风铃、机器的嗡声
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of MSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...MSnd.BK].map(k=>b[k]);return this.b=b}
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
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.cl=this.ax0=false;this.qf=-9;this.sp=this.rn=null;this.md=0;this.sq=-9;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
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
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=MSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s;const end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=(o.g==null?.5:o.g)/(1+(o.p&&s.buffer.numberOfChannels>1?.48*Math.abs(o.p):0));  // 双声道的往旁边放会变大声，补回来
    v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：很高的地方的夜风、很远的风铃、机器低低的嗡声。只是滑到新的大小，不重开，每一格都叫也可以。
     md 现在是哪一种：0 平常；1 按住的时候（风铃整个关掉，不可以有任何一下一下的声音）；2 只剩很远的风；3 一点都没有 */
  amb(v=0){v=this._k(v);if(this.want&&this.as&&!this.ax0&&!this.qt&&Math.abs(v-this.ak)<.02)return;this.ak=v;this.want=true;if(this._big())this._am(.6)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=MSnd.G,k=this.ak,m=this.md,K=['ye','fl','ji'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,g=[G.ye*(.75+.25*k)*[1,.5,.9,0][m],G.fl*(1-.4*k)*(m?0:1),G.ji*(.45+.55*k)*[1,.7,0,0][m]];if(this.ax0){this.ax0=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain;p.cancelScheduledValues(t);p.setTargetAtTime(g[i],t+w,i===1&&m?.05:d);if(i===2){const r=s.playbackRate;r.cancelScheduledValues(t);r.setTargetAtTime(1+.1*k,t+w*.5,.3)}})}
  /* 换一种底：几秒滑过去、隔多久才开始 */
  _md(m,d=.5,w=0){if(this.md===m&&!this.ax0)return;this.md=m;this._am(d,w)}
  /* 底先静下来：循环照跑，只是没有声音 */
  _ax(d=.05){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,d/5);q.gain.setValueAtTime(0,t+d)}this.ax0=true}
  /* 把某几类还在响的收掉；没写就是全部 */
  _off(S,d){for(const v of[...this.V])if(!S||S.includes(v.S))v.stop(d)}
  /* 能不能出声。正在静的话，下一个声音来了就打开；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();const q=this.qt;this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);if(q&&this.want&&this.ax0)this._am(1.2);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,S='s',a=1){const id=this.wn,t=this.t,B=MSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  _n(){return this.o.ctx?this.t:this.c.currentTime}
  /* 别的先让开 */
  _duck(S,g,d=.012){const t=this.t;for(const v of this.V)if(!v.x&&S.includes(v.S)&&v.f)v.f.gain.setTargetAtTime(g,t,d)}
  /* 按住自己的宝石：玉碰金「嗒」，后面一点点亮的尾音。五颗是宫商角徵羽，一起按很好听；几个人几乎同时按的话后面的小一点 */
  pad(i=0){if(!this._big())return;i=this._i(i,0,1e9)%5;if(this._gap('p'+i,.03))return;const t=this._n(),n=(this.pn=(this.pn||[]).filter(x=>t-x<.08)).push(t);this._p('pd',MSnd.G.pd*[1,.8,.68,.6,.54][Math.min(4,n-1)]*this._r(.94,1.04),'p',{t,i:i*2+this._nx('q'+i,2),r:this._r(.997,1.003),p:(i-2)*.22,to:this.b.e,w:.16})}
  /* 还没开始就放开：轻轻弹回来 */
  off(i=0){if(!this._big())return;i=this._i(i,0,1e9)%5;if(this._gap('o'+i,.03))return;this._p('of',MSnd.G.of*this._r(.9,1.05),'p',{t:this._n(),i,r:this._r(.98,1.03),p:(i-2)*.22,to:this.b.e,w:.08})}
  /* 全部按住了：机器醒过来，往上提一口气，半秒后就是「咚」 */
  ready(){if(this._no('rd',.3))return;this._md(0);this._p('rd',MSnd.G.rd,'q',{w:.14})}
  /* 开始「咚————」：一口很大的钟；风铃关掉 */
  go(){if(!this._big()||this._gap('go',.3))return;this.wn++;this._off('qs',.02);this._md(1,.3);this.sq=-9;this._p('gg',MSnd.G.gg,'g',{t:this._n(),to:this.b.e,w:.2})}
  /* 看得到数字的那三下：很脆的棘轮「嗒」 */
  sec(k=0){if(!this._big()||this._gap('sc',.1))return;k=this._i(k,0,2);this._p('sc',MSnd.G.sc*[.9,.95,1][k],'k',{t:this._n(),i:k,to:this.b.e,w:.16})}
  /* 金兽一口咬住「哐！！」：先把所有声音切断，.05 秒咬合；然后又闷又静，spin 慢慢才从底下浮上来 */
  bite(){if(!this._big()||this._gap('bt',.4))return;this.wn++;const t=this.t;this._sx(.016);this._rx(.016);this._off('',.016);this._ax(.016);const r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(0,t,.003);r.setValueAtTime(0,t+.03);r.setTargetAtTime(1,t+1.2,.3);this.qf=t+.5;this.sq=t+.42;this.md=1;this._p('bt',MSnd.G.bt,'b',{t,to:this.b.e,w:0});this._am(1.2,.7)}
  /* 按住的时候，大环忽快忽慢地转：风、金属低鸣。每一格都叫，v 0–1 多紧；快就高、就亮、就压人，慢就沉下去。
     没有拍子、没有一圈一圈：会「沙」的几层（s1–s4）各放两三份，快慢不一样、从不同的地方开始，绕一圈回来也对不上；站得住的音（m1 m2）大小完全不动。
     环很重，声音跟着 v 走会慢一点点，慢多少一直在换，再加一点自己的飘动：就算画面的忽快忽慢隔几秒一次很固定，听起来也数不出来。.5 秒没有人叫就自己收掉 */
  spin(v=0){v=this._k(v);if(v<.002){this._sx(.32);return}this._ck();if(this.qt||!this.live(1))return;const c=this.c,t=this.t,G=MSnd.G;if(this.cl)this._gate(.12);this.sa=performance.now();if(this.md!==1)this._md(1,.3);let s=this.sp;
    if(!s){const K=[['s1',1,.87,1.16],['s2',1,1.13],['s3',1,.91],['s4',1,.89],['m1',1],['m2',1]];if(!K.every(k=>this._has(k[0]))){this.warm();return}const f=c.createGain(),ns=[f],A=[],L=K.map(([k,...R],i)=>{const q=this._bq(i===2?'highpass':'lowpass',i===2?.5:.7,i===2?900:400),g=c.createGain();g.gain.value=0;const S=R.map(r=>{const s=c.createBufferSource();s.buffer=this.buf(k);s.loop=true;s.playbackRate.value=.65*r;s.connect(q);s.start(t,Math.random()*s.buffer.duration*.95);A.push(s);return[s.playbackRate,r]});q.connect(g);g.connect(f);ns.push(q,g);return{S,q:q.frequency,g:g.gain}});
      f.connect(this.b.h);const V=this._go(A,[...ns,...A],t+9999,'sp');V.f=f;V.S='n';const w=Math.max(0,this.sq-t);f.gain.setValueAtTime(0,t);f.gain.setTargetAtTime(1,t+w,w>0?.5:.2);s=this.sp={V,L,v:-1,at:-9,x:v,vt:t,T:.6,a:0,b:0,n:0,nt:0};if(!this.o.ctx&&!this.ti)this._sw()}
    {const d=Math.min(.1,Math.max(0,t-s.vt)),R=Math.random;s.vt=t;if(t>=s.nt){s.nt=t+.5+1.6*R();s.T=.8+1.2*R();s.n=2*R()-1}s.a+=(s.n-s.a)*Math.min(1,d/.7);s.b+=(s.a-s.b)*Math.min(1,d/.7);s.x+=(v-s.x)*(1-Math.exp(-d/s.T));v=Math.min(1,Math.max(.03,s.x+.16*s.b*Math.min(1,s.x*3)))}
    if(Math.abs(v-s.v)<.0015||t-s.at<.045&&Math.abs(v-s.v)<.05)return;const a=s.v<0?.01:.22;s.v=v;s.at=t;const u=Math.pow(v,.8),T=(i,r,f,g)=>{const l=s.L[i];for(const[p,z]of l.S)p.setTargetAtTime(r*z,t,a);l.q.setTargetAtTime(f,t,a);l.g.setTargetAtTime(g,t,a)},P=x=>Math.pow(2,x);
    T(0,.62*P(1.2*u),320*P(3.4*u),G.s1*(.3+.7*u));T(1,.7*P(1.1*u),420*P(2.6*u),G.s2*(.35+.65*u));T(2,.7*P(.9*u),1500*P(.8*u),G.s3*Math.pow(u,1.4));T(3,.7*P(1.1*u),900*P(2.4*u),G.s4*Math.pow(u,2.2));T(4,.7*P(1.1*u),420*P(2.6*u),G.m1*(.35+.65*u));T(5,.7*P(1.1*u),900*P(2.4*u),G.m2*Math.pow(u,2.2))}
  _sw(){clearTimeout(this.ti);this.ti=setTimeout(()=>{this.ti=0;if(!this.sp)return;if(performance.now()-this.sa>480)this._sx(.3);else this._sw()},240)}
  _sx(d){const s=this.sp;if(s){this.sp=null;clearTimeout(this.ti);this.ti=0;s.V.stop(d)}}
  /* 放手：他那一道环「吱——锵！」急停。i 0–4 五个高低 */
  stop(i){if(i===undefined&&arguments.length===0)return this._halt();if(!this._big())return;i=this._i(i,0,1e9)%5;if(this._gap('s'+i,.05))return;const t=this._n(),n=(this.sn=(this.sn||[]).filter(x=>t-x<.12)).push(t);this._p('st',MSnd.G.st*[1,.82,.7,.62,.56][Math.min(4,n-1)],'k',{t,i,r:this._r(.99,1.01),p:(i-2)*.26,to:this.b.e,w:.12})}
  /* 最后一个人放手以后：半秒内收掉，全部静下来，只剩很远的风 */
  still(){this._ck();this.wn++;this._sx(.4);this._rx(.1);this._off('gkqb',.5);if(!this._big())return;this._md(2,.35)}
  /* 金兽张开嘴：铰链「嘎——」，一点金光亮出来 */
  open(){if(this._no('op',.2))return;this._md(0,.8);this._p('op',MSnd.G.op,'o',{w:.2})}
  /* 数字轮飞转：每一格都叫，v 多快。慢的时候一格一格听得见，每十格进一位，重一点。先排好前面 .07 秒的，画面慢一格也不会断 */
  run(v=0){v=this._k(v);if(v<.004){this._rx(.02);return}this._ck();if(this.qt||!this.live(1))return;const c=this.c,t=this.t,G=MSnd.G;if(this.cl)this._gate(.12);clearTimeout(this.tr);if(!this.o.ctx)this.tr=setTimeout(()=>this._rx(.05),320);
    let n=this.rn;if(!n){n=this.rn={x:t,i:0,w:null};if(this._has('wh')){const f=c.createGain(),g=c.createGain(),s=c.createBufferSource();s.buffer=this.buf('wh');s.loop=true;s.playbackRate.value=.6+.9*v;g.gain.value=0;s.connect(g);g.connect(f);f.connect(this.b.h);s.start(t,Math.random()*s.buffer.duration*.9);const V=this._go([s],[s,g,f],t+9999,'wh');V.f=f;V.S='r';n.w={s,g,V}}else this.warm()}
    if(n.w){n.w.g.gain.setTargetAtTime(G.wh*Math.pow(v,1.3),t,.05);n.w.s.playbackRate.setTargetAtTime(.6+.9*v,t,.05)}
    const F=5+40*Math.pow(v,1.15);if(n.x<t)n.x=t;for(let z=0;n.x<t+.07&&z<8;z++){const b=n.i%10===0;this._p(b?'rc':'rk',(b?G.rc:G.rk)*(.55+.45*v)*this._r(.8,1.05),'r',{t:n.x,r:(.9+.3*v)*this._r(.97,1.03),p:this._r(-.2,.2),w:b?.08:0});n.x+=1/F*this._r(.97,1.03);n.i++}}
  _rx(d){clearTimeout(this.tr);if(this.rn){this.rn=null;this._off('r',d)}}
  /* 最后 .1 秒，每过 .01 秒一下：一下比一下高、比一下紧 */
  near(k=0){if(this._no('nr',.02))return;k=this._k(k);this._p('nr',MSnd.G.nr*(.6+.4*k),'k',{r:Math.pow(2,1.25*k),p:-.3+.6*k,w:.1+.14*k})}
  /* 停在某个人的成绩「咔哒！」：不准的闷闷的，越准越亮，准的有钟声 */
  lock(i=0,k=0){if(!this._big()||this._gap('lk',.05))return;i=this._i(i,0,1e9)%5;k=this._k(k);this._rx(.015);const t=this._n(),G=MSnd.G,p=(i-2)*.2;this._p('lk',G.lk*(.85+.15*k),'k',{t,r:.92+.12*k,f:900*Math.pow(16,k),p,to:this.b.e,w:.1});if(k>.3){const h=(k-.3)/.7;this._p('lb',G.lb*Math.pow(h,1.4),'k',{t:t+MSnd.HIT.lock-.001,r:MSnd.F5[i]*.75,f:1400+13e3*h*h,p,to:this.b.e,w:.3})}}
  /* 飞过十秒：大锣「咣————」 */
  ten(){if(!this._big()||this._gap('tn',.5))return;this._duck('r',.5,.02);this._p('tn',MSnd.G.tn,'g',{t:this._n(),to:this.b.e,w:.1})}
  /* 分秒不差：全场最大。先真的静，珠子裂开，.6 秒大钟大锣大鼓同一下；金光冲上去，金乌一声长啸，满天的金属亮起来；
     和音从宫走到徵的下面（像吸一口气），最后落回来，最宽 */
  exact(){if(!this._big()||this._gap('ex',1))return;this.wn++;this._rx(.03);this._sx(.05);this._off('gkroqbsf',.07);this.md=3;this._ax(.07);const e=this.b.e,H=MSnd.HIT.exact;this.qf=this.t+1.2;this._pu([[H-.187,'ek',1,{to:e,w:.2}],[H-.004,'ex',1,{to:e,w:.12}],[H+.02,'gz',.5,{w:.2}],[H+.5,'cy',.7,{w:.3}],[H+.35,'sm',.52,{w:.25}],[H+1.75,'wn',.36,{r:.6667,to:e,w:.25}],[H+1.75,'dr',.4,{i:1,to:e,w:.2}],[H+2.45,'dr',.3,{i:2,to:e,w:.2}],[H+2.6,'dr',.42,{i:2,to:e,w:.2}],[H+2.75,'dr',.7,{i:0,to:e,w:.25}],[H+2.75,'wn',.48,{to:e,w:.3}],[H+2.75,'gz',.34,{r:1.1,w:.2}]],'x');this.md=0;this._am(1.5,4.5)}
  /* 差最远：那一道环从天上掉下来，砸地、弹一下，像硬币一样打转，越转越快，「啪」平平躺下 */
  far(){if(!this._big()||this._gap('fr',.5))return;this._rx(.05);this._off('gk',.2);this._p('fr',MSnd.G.fr,'f',{to:this.b.e,w:.1})}
  /* 盖章「差最远」：一声闷锣，尾巴垂下去 */
  bad(){if(this._no('bd',.3))return;this._p('bd',MSnd.G.bd,'b',{w:.08})}
  /* 最准：五道环一道一道对齐，越来越快，.7 秒一起「锵——」，光柱冲上去。k 1 更大更亮：金粉一路洒，再上去一层，最后又落回来 */
  win(k=0){if(!this._big()||this._gap('wi',1))return;k=this._k(k)>.5?1:0;this.wn++;this._rx(.05);this._off('gkfrob',.25);const e=this.b.e,H=MSnd.HIT.win,L=[0,1,2,3,4].map(i=>[[0,.15,.29,.42,.54][i],'wr',.62+.08*i,{i,to:e,p:(i-2)*.25,w:.18}]);L.push([H-.004,'wn',.76+.04*k,{to:e,w:.2}],[H-.002,'dr',.7+.1*k,{i:0,to:e,w:.2}],[H+.02,'gz',.5+.12*k,{w:.2}]);if(k)L.push([H+.1,'wl',.42,{w:.3}],[H+.85,'wn',.28,{r:.6667,to:e,w:.25}],[H+.85,'dr',.36,{i:1,to:e,w:.2}],[H+1.15,'dr',.3,{i:2,to:e,w:.2}],[H+1.3,'dr',.7,{i:0,to:e,w:.25}],[H+1.3,'wn',.5,{to:e,w:.3}],[H+1.32,'lb',.7,{r:1,w:.3}]);this._pu(L);this._md(0,1,2.6)}
  /* 一个人玩：干净的收尾；1 不错，多一点亮 */
  nice(k=0){if(this._no('nc',.3))return;k=this._k(k)>.5?1:0;const e=this.b.e;this._pu(k?[[0,'nc',.9,{to:e,w:.24}],[.13,'nc',1,{r:1.5,to:e,w:.28}]]:[[0,'nc',1,{to:e,w:.2}]])}
  /* 破纪录：一串小金铃往上，最后一起亮 */
  rec(){if(!this._big()||this._gap('rq',1))return;this.wn++;const L=[];[0,2,4,7,9,12].forEach((n,i)=>L.push([[0,.08,.16,.24,.32,.46][i],'rr',.8+.08*i,{i:i>4?1:0,r:Math.pow(2,n/12)*.75,p:-.3+.12*i,to:this.b.e,w:.3}]));L.push([.46,'wr',.6,{i:0,to:this.b.e,w:.25}],[.46,'dr',.36,{i:1,to:this.b.e}]);this._pu(L,'s')}
  /* 按钮、牌子、换场、抽签、抽到 */
  ui(){if(this._no('ui',.03))return;this._p('tk',MSnd.G.tk,'t',{r:this._r(.96,1.04),w:.05})}
  card(){if(this._no('cd',.05))return;this._p('cd',MSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  swish(){if(this._no('si',.05))return;this.wn++;this._sx(.35);this._rx(.1);this._off('gkrfobxsqn',.4);this._md(0,.6);this._p('sh',MSnd.G.sh,'t',{r:this._r(.96,1.05),w:.08})}
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tt',MSnd.G.tt*(.6+.4*k)*this._r(.9,1.08),'t',{r:(1+.3*k)*this._r(.98,1.02),p:-.4+.8*k,w:.12})}
  draw(){if(this._no('dw',.1))return;this._off('t',.05);this._p('dw',MSnd.G.dw,'t',{to:this.b.e,w:.24})}
  /* 所有还在响的长音收掉（底不管） */
  rest(){this._ck();this.wn++;this._sx(.06);this._rx(.06);this._off('gkrfobxsqn',.06);this._md(0,.5)}
  /* 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） */
  halt(){this._halt()}
  _halt(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of MSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.md=0;this._sx(.045);this._rx(.045);for(const k of["tw","ti","tr"])clearTimeout(this[k])}
  /* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，最重的那一下会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of MSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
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
    ev=function*(K,ch,fd,q,f){const[N,L]=MSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
    /* 把 s 加进 d：从第 t 秒开始，左右各多大。s 可以是 [左, 右]、[一条]，或者直接一条单声道 */
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>2?s:s[h]||s[0],g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    return{SR,rn,U,buf,flt,mode,bank,burst,nw,skin,stick,sub,lvl,lim,end,cut,ev,thud,seg,roam,hall,add}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*MSnd.fin(k,d,fd,q,th)}
  /* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
  static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=MSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=MSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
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
  static*zh(k,d,t,f,L=1,g=1,bt=1){const T0=2.15*Math.pow(220/f,.5)*L,M=[],w=1.05*Math.pow(f/220,.35)*bt;for(const[r,a,T]of MSnd.PT){const h=f*r,z=g*a*(r>2.2?.72:1)*(r>1.5?Math.pow(f/220,.42):1)*Math.exp(-h*h/6.2e7)*k.U(.96,1.04),q=w*(r<1.5?1:k.U(1.4,3)),s=.00015+.0004/r;M.push([h-q/2,z,T0*T,s,-.34,0,0],[h+q/2,z*.62*Math.pow(220/f,.35),T0*T*.96,s,.34,0,0])}yield*k.bank(d,t,M,.007,.03)}
  /* 一道很重的金环（方金条弯成圆的）：圆环往里弯的泛音是 1、2.83、5.42、8.77、12.9、17.7 倍，往外弯的那一组低一点点，两组一直互相磨，所以是「锵」不是「叮」；
     环上有刻度、宝石托、接头，中间再夹一些小的，上面一片密密的铜光。f 主音，T 主音几秒散完，n 上面那片几个，br 多亮，lo 底下多重，m0 主音多大（小就只听见「锵」，大才唱得出高低），w 一秒打几下架 */
  static yuan(k,f,T,g=1,{n=40,br=1,lo=1,w=2.4,top=9800,ri=.0006,m0=.6}={}){const U=k.U,M=[],P=(r,a,s,b)=>{const F=f*r*U(.997,1.003),z=w*U(.7,1.5)*(1+r*.25);M.push([F-z/2,g*a*.55,T*s,ri,-.45*b,0,0],[F+z/2,g*a*.42,T*s*.93,ri*1.5,.45*b,0,0])};
    for(const[r,a,s]of[[1,m0,1],[.931,m0*.45,.8],[2.83,.62,.74],[2.69,.5,.66],[5.42,.62,.5],[5.2,.5,.45],[8.77,.5,.36],[8.49,.42,.33],[12.9,.36,.27],[12.5,.3,.25],[17.7,.24,.2]])P(r,a,s,1);for(const[r,a,s]of[[.52,.5*lo,.3],[.71,.5*lo,.28],[1.46,.42,.42],[1.92,.4,.4],[2.33,.42,.36],[3.55,.42,.36],[4.36,.38,.33],[6.6,.34,.26],[7.45,.3,.24]])P(r,a,s,.6);
    for(let i=0;i<n;i++){const F=f*2.2*Math.pow(top/f/2.2,(i+U(0,1))/n),h=F/1000;M.push([F,g*br*U(.25,1)*.24/(1+Math.pow(h/7,2)),T*U(.4,.8)/(1+h*.28),ri+.001*U(0,1),U(-.75,.75),U(9,30),U(.1,.35)])}return M}
  /* 把一段磨平：每一小段的大小都一样，听不出忽大忽小（按住的时候不可以帮人数）。W 前后各看几格，一格 .01 秒 */
  static*ping(k,d,W=3){const SR=k.SR,n=d[0].length,H=SR*.01|0,m=Math.ceil(n/H),E=new Float32Array(m),g=new Float32Array(m);for(let b=0;b<m;b++){let s=0;for(const c of d)for(let i=b*H,e=Math.min(n,i+H);i<e;i++)s+=c[i]*c[i];E[b]=s;if((b&63)===63)yield}let av=0;for(let b=0;b<m;b++){let s=0;for(let j=-W;j<=W;j++)s+=E[(b+j+m)%m];g[b]=Math.sqrt(s/(2*W+1));av+=g[b]/m}yield;for(const c of d)for(let b=0;b<m;b++){const a=av/(g[b]+1e-9),z=av/(g[(b+1)%m]+1e-9);for(let i=b*H,e=Math.min(n,i+H),j=0;i<e;i++,j++)c[i]*=a+(z-a)*j/H;if((b&63)===63)yield}return d}
  /* 金属低鸣：D 秒一圈，每个音刚好转整数圈，没有接口。M=[[几赫, 多大]…]，左右转的起点不同，听起来宽 */
  static*ming(k,D,M){const SR=k.SR,n=D*SR|0,d=k.buf(D,2),{sin,cos}=Math;for(const[f0,a]of M){const f=Math.round(f0*D)/D,w=6.283185307179586*f/SR,c=cos(w),s=sin(w);for(const h of[0,1]){const p=k.U(0,6.283),A=d[h];let x=cos(p),y=sin(p);for(let i=0;i<n;i++){A[i]+=y*a;const z=c*x-s*y;y=s*x+c*y;x=z;if((i&16383)===16383)yield}yield}}return yield*k.lvl(d,0,n,0,.9)}
  /* 一圈接一圈、每一段各自磨平的声音：B=[[怎么算这一段(k, 几秒), 多大]…]，只留 D 秒 */
  static*tie(k,D,B){const n=D*k.SR|0,o=k.buf(D,2);for(const[F,g]of B){const q=yield*MSnd.ping(k,yield*MSnd.quan(k,yield*F(k,D+.7),D));for(const h of[0,1])for(let i=0;i<n;i++){o[h][i]+=q[h][i]*g;if((i&16383)===16383)yield}yield}yield*MSnd.ping(k,o);return yield*k.lvl(o,0,n,0,.9)}
  /* 滚珠沙沙地磨，推着一片金属共振：m 个，从 f0 到 f1 赫；每个都很快就散，所以一直在响，没有一下一下 */
  static*gun(k,sec,f0,f1,m,b0=12){const SR=k.SR,{exp,cos,sqrt,pow}=Math,d=k.buf(sec,2),[A,C]=d,n=A.length;for(let i=0;i<m;i++){const f=f0*pow(f1/f0,(i+k.U(.1,.9))/m),r=exp(-3.14159*(b0*k.U(.7,1.6)+f*.012)/SR),w=6.28318*f/SR,c=2*r*cos(w),q=r*r,p=(i&1?1:-1)*k.U(.25,.95),a=k.U(.5,1)*sqrt((1-q)*(1+q*q-2*q*cos(2*w))/(1+q)),gl=sqrt((1-p)/2),gr=sqrt((1+p)/2);let y=0,z=0;for(let j=0;j<n;j++){const v=k.rn()*a+c*y-q*z;z=y;y=v;A[j]+=v*gl;C[j]+=v*gr;if((j&8191)===8191)yield}}return d}
  /* 一道金环：弯的金属条，泛音不成倍数，每个音都是两个很近的频率慢慢打架。f 主音，T 几秒散完，g 多大 */
  static RP=[[1,1,1],[1.58,.55,.8],[2.09,.9,.66],[2.74,.8,.5],[3.41,.7,.4],[4.18,.6,.31],[5.27,.55,.24],[6.55,.42,.18],[8.1,.34,.13],[10.2,.24,.09],[12.9,.16,.06]];
  static*huan(k,d,t,f,T,g,o={}){const p=o.p||0,w=o.w||1.4;for(const[r,a,s]of MSnd.RP){const F=f*r*k.U(.996,1.004),b=w*k.U(.7,1.6);k.mode(d,t,F-b/2,g*a*.5,T*s,{a:.0003,p:p-.3,gl:o.gl,gt:o.gt});k.mode(d,t,F+b/2,g*a*.34,T*s*.94,{a:.0003,p:p+.3,c:1,gl:o.gl,gt:o.gt});yield}}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 露天的高台：石栏杆近近弹回来几下，再远是宫殿的屋顶，散得长而淡 */
    *ir(k){const sr=k.SR,T=2.6,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*4200/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q;a+=(b-a)*p;c[i]=(b-a)*exp(-t*2.9)*(1-exp(-t/.08))*.3;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.0131,.7],[.0237,.4],[.0391,.4],[.0673,.3],[.231,.3],[.347,.2]]:[[.0113,.7],[.0271,.4],[.0427,.36],[.0591,.3],[.207,.32],[.381,.18]]){const i0=t*sr|0,w=sr*(t>.1?.006:.001);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.1?.2:.5);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.7|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 按住宝石「嗒」：玉碰在金托上。玉是硬的石头，先一声短短的「嗒」，后面亮的尾音像小玉磬：泛音 1、1.5、2.3、2.6、3.6、5.1、6.6 倍，上面的比主音还亮一点，散得快。五个高低，各两种 */
    *pd(k){const U=k.U;return yield*k.ev('pd',2,.15,1.2,function*(d,t,s){const f=784*MSnd.F5[s>>1];k.nw(d,t,.00012,.8);k.burst(d,t,.004,4400,2800,.8,.9,{a:.00008});for(const[F,a,T]of[[640,.8,.03],[1130,.9,.026],[1720,.7,.024],[2240,1,.03],[3480,.8,.022],[5100,.5,.014]])k.mode(d,t,F*U(.95,1.05),a*.55,T,{a:.0002,c:U(0,1)<.5});k.burst(d,t,.02,560,380,1,.7,{a:.0004});yield;for(const[r,a,T]of[[1,.56,.5],[1.5,.36,.4],[2.31,.62,.44],[2.62,.5,.4],[3.58,.44,.34],[5.12,.3,.26],[6.6,.18,.18],[8.9,.09,.1]]){const F=f*r*U(.996,1.004),z=U(1.2,3.4);k.mode(d,t+.0012,F-z/2,a*.3,T,{a:.0004,p:-.35,c:1});k.mode(d,t+.0012,F+z/2,a*.24,T*.93,{a:.0004,p:.35});yield}})},
    /* 放开：金托的爪子轻轻弹回来 */
    *of(k){const U=k.U;return yield*k.ev('of',1,.03,1.1,function*(d,t,s){const f=1176*MSnd.F5[s];for(const[u,g]of[[0,.6],[.022,1]]){k.nw(d,t+u,.0001,.4*g);k.burst(d,t+u,.004,3000,2000,.8,.5*g,{a:.0001});for(const[r,a,T]of[[1,.8,.06],[1.6,.6,.045],[2.4,.5,.03],[.42,.6,.03],[3.6,.3,.02]])k.mode(d,t+u,f*r*U(.98,1.02),a*g*.45,T,{a:.0002,gl:-.06,gt:.01})}})},
    /* 机器醒过来：齿轮一格一格越转越快，风往上提，铜身子嗡起来，停在最高的地方 */
    *rd(k){const d=k.buf(.62,2);yield*k.stick(d,.004,.47,x=>16*pow(5,x),x=>9*pow(x,.5)*min(1,(1-x)*30),MSnd.zuo(k,9,380,3000,10),{j:.08,up:1.5,p:-.15});for(const p of[-.4,.4])yield*MSnd.feng(k,d,0,.5,[[240,1250,2.2,.5],[700,3600,1.6,.28]],x=>pow(x,1.8)*min(1,(1-x)*16),p);
      for(const[f,a]of[[98,.5],[147,.7],[221,.8],[331,.6],[497,.35]]){const n=.5*k.SR|0;let ph=0;for(let i=0;i<n;i++){const x=i/n;ph+=6.28318*f*pow(2,.62*x*x)/k.SR;const y=sin(ph)*a*.34*pow(x,1.4)*min(1,(1-x)*18);d[0][i]+=y;d[1][i]+=y}yield}return yield*k.end(d,.09,1.4)},
    /* 开始「咚————」：几千斤的大钟，一人抱的木桩撞上去。胸口会震的是 100 到 450 赫那一群，每个都是两个很近的频率，各打各的架 */
    *gg(k){const U=k.U,d=k.buf(4.4,2),M=[];for(const[f,a,T,w]of[[52,.45,5.4,.23],[73.4,.5,5.2,.37],[98,.8,5,.43],[131,1.05,4.8,.29],[165,1.2,4.4,.52],[196,1.3,4.2,.38],[247,1.65,3.9,.61],[294,1.85,3.6,.47],[349,1.8,3.2,.74],[415,1.65,2.8,.58],[494,1.4,2.4,.9],[587,1.1,2,1.1],[712,.8,1.6,1.3],[880,.7,1.3,1.7],[1120,.58,1,2.1],[1460,.46,.75,2.7],[1980,.34,.55,3.3],[2630,.22,.4,4.1],[3480,.13,.28,5]])M.push([f-w/2,a*.5,T,.002+.01*exp(-f/160),-.45,0,0],[f+w/2,a*.4,T*.95,.003+.01*exp(-f/160),.45,0,0]);yield*k.bank(d,.001,M,.012,.05);
      k.thud(d,.001,1.7,1.05,.16);k.nw(d,.001,.0014,1.7);k.nw(d,.0032,.002,1.3);k.burst(d,.001,.018,1700,900,.7,1.3,{a:.0003});k.burst(d,.001,.1,640,330,.7,2,{a:.0009});yield*k.sub(d,.001,.9,49,40,.05,1.7,.28,.002,.36);for(const p of[-.5,.5])yield*MSnd.feng(k,d,.12,1.7,[[190,620,1.4,.15],[480,1700,1.2,.08]],x=>pow(max(0,sin(3.1416*pow(x,.6))),1.6),p);return yield*MSnd.dian(k,d,.16,2.4,1.5,1.7,.55)},
    /* 棘轮「嗒」：钢爪掉进齿缝，很脆。三下 */
    *sc(k){const U=k.U;return yield*k.ev('sc',2,.08,1.3,function*(d,t,s){const r=1+.045*s;for(const[u,g]of[[0,1],[.013,.3]]){k.nw(d,t+u,.00014,g);k.burst(d,t+u,.004,4600,2900,.8,.9*g,{a:.00006});k.burst(d,t+u,.014,1300,820,.8,.9*g,{a:.0002});for(const[f,a,T]of[[322,.8,.05],[517,.9,.045],[844,.9,.04],[1270,1,.05],[1935,.9,.045],[2870,.75,.04],[4150,.5,.03],[5900,.3,.02]])k.mode(d,t+u,f*r*U(.99,1.01),a*g*.45,T,{a:.0002,p:U(-.2,.2),c:U(0,1)<.5})}yield;for(const[f,a,T]of[[1712,.05,.16],[2370,.07,.22],[2437,.05,.2],[3155,.05,.18],[3560,.06,.2],[4210,.045,.15],[4890,.045,.16],[6050,.03,.11],[7320,.02,.08]])k.mode(d,t+.001,f*r,a,T,{a:.001,p:U(-.5,.5)})})},
    /* 咬住「哐！！」：上下两排金属的牙，几吨重。先是下巴合过来的一口风，.05 秒十几颗牙前前后后撞上（「k」），再弹一两下；
       整个铜头跟着响，嘴巴张到最开的那一下最亮（「ua」），马上合起来，越来越闷（「ng」），只剩牙关里一口低低的「嗡」，很快也静了 */
    *bt(k){const U=k.U,SR=k.SR,H=MSnd.HIT.bite-.004,d=k.buf(1.1,2),e=k.buf(.8,2),g=k.buf(.8,2),M=[];for(let i=0;i<130;i++){const f=250*pow(40,(i+U(0,1))/130),h=f/1000;M.push([f,U(.45,1)*.24/(1+pow(h/6.5,2))*(h<1.3?1.3:1),.95/(1+h*.14),.0003+.0008*U(0,1),U(-.6,.6),U(9,36),U(.1,.35)])}yield*k.bank(e,0,M,.014,.04,.025);
      for(let i=0;i<18;i++){const u=i?.0095*pow(U(0,1),1.3):0,a=i?U(.35,1):1.7,p=i?U(-.6,.6):0;k.nw(e,u,U(.00012,.0004),a,{p});k.burst(e,u,U(.004,.012),U(3000,7000),2600,.9,.7*a,{a:.00005,p});if(i%6===5)yield}for(const[u,a]of[[.021,.8],[.035,.5],[.054,.3]])for(const p of[-.4,.4]){const v=u+U(0,.003);k.nw(e,v,.0002,a,{p});k.burst(e,v,.008,U(2600,4400),1800,.8,a,{a:.0001,p})}yield;for(const p of[-.35,.35]){k.burst(e,0,.05,5400,3400,.6,1.3,{a:.0001,p});k.burst(e,0,.08,2500,1400,.6,1.8,{a:.0002,p})}yield*k.lvl(e,0,e[0].length,0,.95,2.1);
      for(const[u,w,a]of[[0,.0009,2],[.003,.0014,1.6],[.0066,.002,1.3]])k.nw(g,u,w,a);for(const p of[-.25,.25]){k.burst(g,0,.13,980,480,.6,2.8,{a:.0004,p});k.burst(g,0,.2,480,250,.7,2.4,{a:.0008,p})}k.thud(g,0,1.6,.95,.2);yield;for(const[f,a,T]of[[148,.8,.6],[211,1.2,.55],[276,1.4,.5],[366,1.5,.42],[508,1.4,.32],[719,1.2,.24],[1010,.9,.18]])k.mode(g,0,f*U(.98,1.02),a*.8,T,{a:.0008,gl:.08,gt:.015,c:U(0,1)<.4});yield*k.sub(g,0,.5,44,62,.05,1.9,.14,.0015,.5);yield*k.lvl(g,0,g[0].length,0,.95,2.2);
      for(const h of[0,1])for(let i=0;i<e[h].length;i++){const t=i/SR;e[h][i]=e[h][i]*(.62*(.26+.74*exp(-t/.02)))+g[h][i]*(.62*(.4+.6*exp(-t/.05)))}yield;for(const c of e){const F=k.flt(),P=k.flt();for(let i=0;i<c.length;i++){const t=i/SR;if((i&31)===0){F.set(max(240,15000*exp(-max(0,t-.06)/.04)),.7);P.set(430+460*exp(-pow((t-.035)/.03,2))-170*min(1,t/.2),2.2)}const x=c[i];c[i]=(F.lp(x)+P.bp(x)*.9*min(1,t/.008))*(t<.09?1:exp(-(t-.09)/.085));if((i&4095)===4095)yield}}yield*k.lvl(e,0,e[0].length,0,1,1.5);
      for(const p of[-.3,.3])yield*MSnd.feng(k,d,.008,H-.008,[[700,2600,1.4,.1],[260,700,1.2,.1]],x=>pow(x,2.4),p);yield*k.add(d,e,H,1);yield*k.bank(d,H+.03,[[97,.11,.6],[139,.17,.56],[187,.2,.52],[251,.17,.46],[333,.12,.4],[447,.06,.3]].map(([f,a,T],i)=>[f,a,T,.03,i%2?.4:-.4,0,0]));return yield*k.lvl(d,0,d[0].length,.3*SR|0,.96,1.5)},
    /* 大环的风：一整片，不忽大忽小 */
    *s1(k){const K=(f,q)=>(k,s)=>MSnd.kong(k,s,[[f,q,1,.03,1]],0);return yield*MSnd.tie(k,5.3,[[K(150,.9),1],[K(400,1),.8],[K(950,1.1),.45],[K(2300,.9),.18]])},
    /* 大环的金属低鸣：轴承里的滚珠推着一整片铜的共振，每个都很快就散，一直在响，没有一下一下 */
    *s2(k){const G=(a,b,m,w)=>(k,s)=>MSnd.gun(k,s,a,b,m,w);return yield*MSnd.tie(k,5.1,[[G(56,130,4,14),.8],[G(130,300,6,13),1],[G(300,680,8,13),.85],[G(680,1500,9,14),.42],[G(1500,3400,9,18),.2]])},
    /* 上面那层风：细的，v 大才听得见 */
    *s3(k){const K=(f,q)=>(k,s)=>MSnd.kong(k,s,[[f,q,1,.03,1]],0);return yield*MSnd.tie(k,3.9,[[K(1600,1),1],[K(3500,1),.8],[K(6600,.9),.45]])},
    /* 越来越紧的那一层：一片刮得发亮的铜 */
    *s4(k){return yield*MSnd.tie(k,4.3,[[(k,s)=>MSnd.gun(k,s,760,2300,12,16),1]])},
    /* 急停「吱——锵！」：钢片咬住环边，打滑「吱」往下掉；.022 秒卡进槽里，几吨重的金环整个震一下，溅出火星。五道环五个高低 */
    *st(k){const U=k.U,SR=k.SR,H=MSnd.HIT.stop-.002;return yield*k.ev('st',2,.35,1.35,function*(d,t,s){const f=466*MSnd.F5[s],T=t+H,n=.13*SR|0,i0=t*SR|0,B=[[2350,5,.8],[3650,6,.8],[5600,6,.45]].map(([a,q,g])=>{const F=k.flt();F.set(a*(1+.03*s),q);return[F,g]}),J=k.roam(180);let ph=0,F=3e3,a=0,x0=0;for(let i=0;i<n;i++){if((i&15)===0){const u=i/SR;F=(1850+1350*exp(-u/.03))*pow(MSnd.F5[s],.4)*(1+.035*J());a=min(1,u/.0006)*(u<H?1:exp(-(u-H)/.024))*.62}ph+=6.28318*F/SR;const x=exp(3.2*(cos(ph)-1))+.35*k.rn(),z=(x-x0)*a;x0=x;let y=z*.5;for(const[R,g]of B)y+=R.bp(z)*g;d[0][i0+i]+=y*.95;d[1][i0+i]+=y*.95}yield;
      yield*k.bank(d,T,MSnd.yuan(k,f,1.2,.62,{n:58,br:1.35,lo:1.1,w:1.1,m0:.34}),.006,.03,.02,.03);k.nw(d,T,.0002,1.2);k.nw(d,T+.0019,.0007,1);k.burst(d,T,.006,5200,3200,.7,1.1,{a:.0001});k.burst(d,T,.04,1500,820,.7,1.4,{a:.0003});k.thud(d,T,.9,1.35,.08);for(let i=0;i<9;i++)k.burst(d,T+U(.004,.11),U(.002,.006),U(3600,7600),2600,.9,.3*U(.3,1),{a:.0002,p:U(-.7,.7)});yield})},
    /* 金兽张嘴：铜铰链「嘎——」，嘴里的金光亮出来，一片细细的铃 */
    *op(k){const U=k.U,d=k.buf(1.9,2);yield*k.stick(d,.004,.44,x=>34+44*x,x=>15*min(1,x*14)*min(1,(1-x)*9),MSnd.zuo(k,13,170,1900,9),{j:.16,up:1.34,p:-.1});for(const p of[-.3,.3])yield*MSnd.feng(k,d,0,.46,[[240,420,1,.3,1.6],[900,1500,1,.2,1]],x=>min(1,x*12)*min(1,(1-x)*8),p);k.thud(d,.44,.5,1.2,.08);for(let i=0;i<30;i++){const x=(i+U(0,1))/30,t=.22+.62*x,g=sin(3.1416*pow(x,.7))*U(.3,1),f=U(1900,5200),p=U(-.8,.8);for(const[r,a,s]of[[1,1,1],[1.58,.5,.6],[2.41,.3,.4]])k.mode(d,t,f*r,g*a*.13,U(.2,.55)*s,{a:.004,p,c:U(0,1)<.5});if(i%4===3)yield}return yield*MSnd.fin(k,d,.5,1.4,.6)},
    /* 数字轮的小齿：掣子滑过齿尖、落进下一个齿缝，「哒」。铜轮又厚又空，所以有一点肚子。八颗都差一点点 */
    *rk(k){const U=k.U;return yield*k.ev('rk',1,.012,1.2,function*(d,t){k.nw(d,t,.0001,.35);const u=t+U(.0022,.0034);k.nw(d,u,.00014,.8);k.burst(d,u,.003,4200,2800,.8,.55,{a:.00005});k.burst(d,u,.009,900,520,.9,.6,{a:.0002});for(const[f,a,T]of[[262,.55,.022],[418,.8,.024],[655,.95,.026],[1010,.95,.03],[1560,1,.032],[2380,.85,.026],[3480,.6,.02],[5050,.32,.013]])k.mode(d,u,f*U(.965,1.035),a*.42,T,{a:.00015,c:U(0,1)<.5})})},
    /* 进一位：前面那一格轮子跟着转，大一点的铜齿，带一点点铜声 */
    *rc(k){const U=k.U;return yield*k.ev('rc',2,.03,1.3,function*(d,t){k.nw(d,t,.0001,.3);const u=t+U(.0026,.0036);k.nw(d,u,.0002,.9);k.burst(d,u,.006,2900,1800,.8,.7,{a:.0001});k.burst(d,u,.02,700,420,.9,.8,{a:.0003});k.thud(d,u,.5,1.7,.045);for(const[f,a,T]of[[214,.7,.05],[331,.95,.05],[512,1,.05],[790,1,.055],[1210,.9,.07],[1874,.8,.08],[2790,.55,.06],[4120,.3,.035]])k.mode(d,u,f*U(.98,1.02),a*.44,T,{a:.0002,p:U(-.2,.2),c:U(0,1)<.5})})},
    /* 轮子转起来的风和嗡 */
    *wh(k){const D=3.1,d=yield*MSnd.kong(k,3.7,[[260,1.6,1,.05,1],[620,1.6,.8,.05,1],[1500,1.4,.4,.05,1],[3600,1,.16,.05,1]],0);return yield*MSnd.quan(k,d,D)},
    /* 往上爬的小金条：一根一根排好的，k 越大越高；硬槌子敲，底下有木架子的一点「笃」。金条的泛音是 1、2.76、5.4、8.9 倍 */
    *nr(k){const U=k.U;return yield*k.ev('nr',2,.08,1.2,function*(d,t){const f=1046;k.nw(d,t,.0001,.65);k.burst(d,t,.004,5200,3600,.8,.7,{a:.00006});k.burst(d,t,.016,820,520,.9,.85,{a:.0003});for(const[r,a,T]of[[.31,.5,.035],[.5,.55,.06],[1,.62,.16],[1.009,.4,.15],[1.54,.3,.07],[1.98,.42,.09],[2.76,.72,.13],[2.79,.45,.12],[3.6,.3,.06],[4.12,.4,.07],[5.4,.55,.075],[5.47,.35,.07],[7.2,.24,.04],[8.93,.2,.04]])k.mode(d,t,f*r*U(.997,1.003),a*.42,T,{a:.0002,p:U(-.3,.3),c:U(0,1)<.5})})},
    /* 卡住「咔哒！」：先「咔」一声小的，掣子到位；.022 秒整个铜轮坐进槽里「哒」，很沉，一下就停，不拖 */
    *lk(k){const U=k.U,H=MSnd.HIT.lock-.001;return yield*k.ev('lk',2,.12,1.5,function*(d,t){k.nw(d,t,.0001,.45);k.burst(d,t,.004,3900,2500,.8,.7,{a:.00006});for(const[f,a,T]of[[690,.4,.014],[1180,.55,.018],[2060,.65,.018],[3300,.45,.014]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0001});const T0=t+H;k.nw(d,T0,.0003,1.2);k.nw(d,T0+.0016,.0009,1);k.burst(d,T0,.007,2700,1500,.7,1.2,{a:.0001});k.burst(d,T0,.04,780,420,.8,2,{a:.0004});k.thud(d,T0,1.1,1.5,.09);for(const[f,a,T]of[[196,1,.12],[287,1.25,.12],[402,1.35,.11],[561,1.25,.1],[794,1.1,.09],[1130,.95,.085],[1650,.85,.08],[2390,.7,.07],[3480,.5,.055],[5100,.32,.04]])k.mode(d,T0,f*U(.98,1.02),a*.46,T,{a:.0003,p:U(-.15,.15),c:U(0,1)<.5});yield})},
    /* 准的那一声钟 */
    *lb(k){const d=k.buf(2.2,2);yield*MSnd.zh(k,d,.001,1174.7,1.35,1,1.2);k.nw(d,.001,.0001,.4);k.burst(d,.001,.004,6000,4200,.8,.4,{a:.0001});return yield*k.end(d,.7,1.1)},
    /* 大锣「咣————」：槌子先「咚」，低的先响，高的慢慢涌出来，两秒多才散 */
    *tn(k){const d=k.buf(4,2);yield*k.bank(d,.004,MSnd.luo(k,1.12,{B:.75,L:.58,n:120,br:1.25}),.02,.12,.012,.3);k.thud(d,.004,1.4,1.05,.14);k.nw(d,.004,.0011,1.3);k.burst(d,.004,.04,1700,900,.7,1.9,{a:.0003});k.burst(d,.004,.13,700,360,.7,1.8,{a:.0008});yield;return yield*MSnd.dian(k,d,.14,2.2,1.4,2,.56)},
    /* 珠子裂开：先一丝，越裂越快，最后整颗「啪」 */
    *ek(k){const U=k.U,d=k.buf(.75,2);for(const[t,g]of[[.002,.22],[.062,.34],[.107,.45],[.141,.55],[.165,.68],[.183,1]]){const p=U(-.35,.35),b=g>.9;k.nw(d,t,.00012,1.2*g,{p});k.burst(d,t,.005,5600,3300,.8,1.1*g,{a:.00005,p});k.burst(d,t,b?.03:.012,2100,1100,.8,.8*g,{a:.0002,p});for(let i=0;i<(b?14:5);i++){const u=t+(b?U(0,.012):0);k.mode(d,u,U(1900,7600),.17*g*U(.4,1),U(.05,b?.34:.12),{a:.0002,p:U(-.7,.7),c:i&1})}for(let i=0;i<(b?16:4);i++)k.burst(d,t+U(.003,b?.16:.03),U(.0015,.005),U(3000,8200),2400,.9,.3*g*U(.25,1),{a:.0001,p:U(-.9,.9)});yield}return yield*k.end(d,.25,1.25)},
    /* 分秒不差：全场最大。大鼓先把地打穿，大钟、大锣、铜钹同一下，又低又亮又宽 */
    *ex(k){const U=k.U,SR=k.SR,d=k.buf(5.2,2),e=k.buf(1.6,2),M=[];yield*MSnd.gu(k,e,.001,56,.1,1.3,1.2);k.thud(e,.001,2,.95,.22);for(const[u,w,a]of[[0,.0008,2],[.0013,.0005,1.5],[.0036,.0014,1.7],[.0074,.0021,1.4]])k.nw(e,.001+u,w,a);for(const p of[-.35,.35]){k.burst(e,.001,.05,3800,1900,.55,2.4,{a:.0002,p});k.burst(e,.001,.2,1300,620,.55,4,{a:.0005,p})}yield*k.lvl(e,0,e[0].length,.4*SR|0,.95,2.6);yield*k.end(e,1);
      for(const[f,a,T,w]of[[73.4,.7,3.6,.29],[110,.95,3.5,.41],[146.8,1.2,3.4,.5],[220,1.35,3.2,.62],[293.7,1.45,3,.74],[440,1.3,2.7,.95],[587.3,1.15,2.4,1.2],[659.3,.5,2.1,1.3],[880,.9,1.9,1.6],[1174.7,.72,1.6,2],[1318.5,.36,1.4,2.2],[1760,.46,1.2,2.8],[2349,.34,1,3.4],[3520,.18,.7,4.4]])M.push([f-w/2,a*.5,T,.003+.012*exp(-f/180),-.6,0,0],[f+w/2,a*.4,T*.96,.004+.012*exp(-f/180),.6,0,0]);for(const m of MSnd.luo(k,1.08,{B:.8,L:.4,n:130,br:1.35}))M.push([m[0],m[1]*.4,...m.slice(2)]);yield*k.bank(d,.001,M,.012,.08,.012,.2);yield*k.lvl(d,0,d[0].length,0,.8);yield*k.add(d,e,0,.85);yield*k.sub(d,.001,1.6,40,60,.07,2,.32,.0015,.26);return yield*MSnd.dian(k,d,.18,2.9,1.8,2.1,.56)},
    /* 金乌长啸：先是喉咙里一颤，一口气冲上去，在最高的地方张开、停住，再慢慢落下来。左右两根气管，差一点点；远处的宫殿应两声 */
    *cy(k){const SR=k.SR,d=k.buf(4,2),m=new Float32Array(2.2*SR|0),n=1.95*SR|0,P=k.seg([[0,700],[.05,960],[.15,1174.7],[.4,1300],[.6,1480],[1.2,1486],[1.5,1174.7],[1.95,900]]),E=k.seg([[0,0],[.035,.7],[.12,.62],[.55,1],[1.15,.92],[1.5,.5],[1.95,0]]),B=[[1500,1.6,.5],[2700,2,.42],[4100,2.4,.24]].map(([f,q,g])=>{const F=k.flt();F.set(f,q);return[F,g]});
      for(const[dt,g]of[[1,1],[1.0065,.5]]){const j=k.roam(9),q=k.roam(3),N=[k.flt(),k.flt(),k.flt()];let ph=k.U(0,6),a=0,e=0,f=700,v=0;for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;v+=6.28318*(5.4+.5*q())*32/SR;f=P(t)*dt*(1+.005*j()+.011*min(1,max(0,t-.35)*2)*sin(v));e=E(t)*(1+.09*j())*(1-.45*exp(-t/.09)*(.5+.5*sin(6.28318*31*t)))*g;N.forEach((F,h)=>F.set(min(f*(h+1),SR*.42),[8,7,6][h]))}a+=(e-a)*.006;ph+=6.28318*f/SR;const x=k.rn(),b=.35+.65*a,y=(sin(ph)+.52*b*sin(2*ph+.6)+.34*b*b*sin(3*ph+1.2)+.16*b*b*sin(4*ph+.3)+.08*b*b*sin(5*ph+2))*.5+N[0].bp(x)*1.4+N[1].bp(x)*.9+N[2].bp(x)*.6+x*.03;m[i]+=y*a;if((i&1023)===1023)yield}}
      for(let i=0;i<m.length;i++){let y=m[i]*.5;for(const[F,g]of B)y+=F.bp(m[i])*g;m[i]=y;if((i&4095)===4095)yield}yield*k.add(d,m,0,.8);yield*MSnd.shan(k,d,[[.29,.3,-.6],[.47,.22,.65]],2600);yield*k.add(d,yield*k.hall(m,4,2.8,.28),.03,.5);return yield*MSnd.fin(k,d,.9,1.25,.6)},
    /* 大片的金属亮起来：满天的星一颗一颗点着，从低到高越来越多，最后一整片都在响，再慢慢远去 */
    *sm(k){const U=k.U,d=k.buf(4.8,2);for(let i=0;i<70;i++){const x=(i+U(0,1))/70,t=.02+2.9*pow(x,.8),g=(.35+.65*sin(3.1416*min(1,x*1.05)))*U(.3,1),o=MSnd.F5[U(0,5)|0]*[.5,1,2,4][min(3,(U(0,2)+2.2*x)|0)],f=587.3*o,p=U(-.95,.95),T=U(.9,1.8)/(1+f/4000);for(const[r,a,s]of[[1,1,1],[1.0028,.7,.95],[2.79,.5,.5],[5.38,.18,.24]]){k.mode(d,t,f*r*U(.9993,1.0007),g*a*.14,T*s,{a:.004,p,c:U(0,1)<.5});yield}}for(const p of[-.7,.7])yield*MSnd.feng(k,d,.1,4,[[3800,7600,.9,.035],[1500,2600,1,.02]],x=>pow(max(0,sin(3.1416*pow(x,.8))),1.6),p);return yield*MSnd.dian(k,d,.5,2.8,1.6,1.25,.6)},
    /* 差最远：那一道环从天上掉下来「呼——哐啷！」，弹一下，然后像硬币一样打转。
       转多快照单子上的式子；环一边高一边低，贴着石板滚，滚到你这边就大声：慢的时候「嗡……嗡……」，越转越快连成一片，最后「啪」整个平平拍在地上，马上静 */
    *fr(k){const U=k.U,SR=k.SR,H=MSnd.HIT.far-.002,T=2.9,d=k.buf(3.6,2),e=k.buf(T+.02,2);for(const p of[-.3,.3])yield*MSnd.feng(k,d,0,H,[[1300,360,2,.5],[2900,900,1.4,.26]],x=>pow(x,2.2)*min(1,(1-x)*30),p);
      for(const[t,g]of[[H,1],[H+.38,.5]]){yield*k.bank(d,t,MSnd.yuan(k,233,1.5,.6*g,{n:64,br:1.5,lo:1.3,w:2.2,top:8200,m0:.8}),.008,.04,.02,.05);k.nw(d,t,.0004,1.3*g);k.nw(d,t+.0023,.0012,1.2*g);k.burst(d,t,.012,3600,1900,.7,1.3*g,{a:.0002});k.burst(d,t,.08,900,440,.7,1.8*g,{a:.0006});k.thud(d,t,1.5*g,1.05,.13);for(let i=0;i<8;i++)k.burst(d,t+U(.01,.16),U(.003,.009),U(1400,5200),1000,.8,.26*g*U(.3,1),{a:.0002,p:U(-.8,.8)});yield}
      const R=[[118,.3,.2],[171,.62,.22],[233,1,.24],[316,.95,.22],[437,.8,.2],[651,.74,.17],[902,.6,.14],[1253,.5,.12],[1790,.36,.1],[2610,.26,.08],[3900,.16,.06]].map(([f,a,D],i)=>({f,a,D,x:0,y:0,c:0,s:0,p:1+(i%3)*.5})),n=T*SR|0,F=k.flt();let ph=0,la=0,im=0;F.set(1500,.6);for(let i=0;i<n;i++){const t=i/SR,u=t/T,w=min(22,3.2*pow(max(1e-4,1-u),-.45));ph+=w/SR;if((i&31)===0)for(const r of R){const q=exp(-6.9/(r.D*(1-.62*u)*SR)),o=6.28318*r.f*(1+.05*u)/SR;r.c=cos(o)*q;r.s=sin(o)*q;r.g=r.a*(1-q)*42}const b=ph|0,c=.5+.5*cos(6.28318*ph);if(b!==la){la=b;im=1}im*=.9965;const A=min(1,max(0,(t-.1)/.55))*(.62+.55*u),z=(k.rn()*c*c*1.15+im*.05*(1-u)*k.U(.6,1))*A;let y=0;for(const r of R){r.x+=z*r.g;const v=r.c*r.x-r.s*r.y;r.y=r.s*r.x+r.c*r.y;r.x=v;y+=r.y}y+=F.bp(k.rn())*c*c*c*.05*A;const p=.6*sin(6.28318*ph);e[0][i]=y*(1-p);e[1][i]=y*(1+p);if((i&1023)===1023)yield}yield*k.lvl(e,0,n,0,1,1.3);yield*k.add(d,e,H,.95);
      const z=H+T;for(const c of d)for(let i=z*SR|0;i<c.length;i++)c[i]*=exp(-(i/SR-z)/.004);yield;k.nw(d,z,.0011,1.5);k.burst(d,z,.014,2600,1300,.7,1.3,{a:.0001});k.burst(d,z,.05,820,420,.7,2,{a:.0004});k.thud(d,z,1.5,1.3,.07);for(const[f,a,D]of[[262,1,.08],[411,1,.07],[618,.8,.055],[960,.6,.04]])k.mode(d,z,f,a*.6,D,{a:.0004,gl:.12,gt:.01});yield*k.lvl(d,0,d[0].length,0,.95,1.9);yield*k.lim(d,.58,.06);return yield*k.end(d,.06)},
    /* 盖章「差最远」：闷锣「哐—呃」，音垂下去 */
    *bd(k){const U=k.U,d=k.buf(1.2,2),M=[];for(const[f,a]of[[142,1],[183,.9],[226,1],[279,.95],[338,.9],[411,.8],[503,.6],[640,.45],[810,.3]])M.push([f,a*.6,.7,.002,U(-.3,.3),U(3,6),.3]);for(let i=0;i<40;i++){const f=800*pow(6,(i+U(0,1))/40),h=f/1000;M.push([f,U(.5,1)*.2/(1+pow(h/2,1.5)),.34/(1+h*.4),.002+.006*h,U(-.5,.5),U(5,11),.4])}yield*k.bank(d,.016,M,.42,.16);k.nw(d,.016,.0012,.8);k.burst(d,.016,.03,1500,800,.7,1.3,{a:.0004});k.thud(d,.016,1,.95,.12);yield;for(const c of d)for(let i=0;i<c.length;i++){const t=i/k.SR;c[i]*=t<.2?1:exp(-(t-.2)/.1);if((i&8191)===8191)yield}return yield*MSnd.fin(k,d,.3,1.6,.58)},
    /* 五道环一道一道对齐「锵、锵、锵、锵、锵」：转到了，卡进槽，整道亮起来 */
    *wr(k){return yield*k.ev('wr',2,.45,1.25,function*(d,t,s){const f=587.3*MSnd.F5[s];yield*k.bank(d,t,MSnd.yuan(k,f,1.15,.62,{n:44,br:1.15,lo:.7,w:2.2,m0:.5}),.005,.03,.012,.03);k.nw(d,t,.0002,1);k.nw(d,t+.0017,.0006,.7);k.burst(d,t,.005,4800,3000,.7,.8,{a:.0001});k.burst(d,t,.03,1300,760,.8,1,{a:.0003});k.thud(d,t,.6,1.5,.06);yield})},
    /* 最后一起「锵——」：大钟、大锣、五道环同一下，D 宫的和音 */
    *wn(k){const U=k.U,d=k.buf(4.2,2),M=[];for(const[f,a,T,w]of[[73.4,.5,5,.31],[110,.8,4.8,.44],[146.8,1.1,4.6,.5],[220,1.25,4.2,.62],[293.7,1.35,3.9,.75],[440,1.15,3.4,1],[587.3,1,3,1.2],[740,.62,2.5,1.5],[880,.72,2.3,1.7],[1174.7,.58,1.9,2.1],[1480,.36,1.5,2.6],[1760,.34,1.3,3],[2349,.24,1,3.6],[2960,.16,.8,4.2]])M.push([f-w/2,a*.5,T,.002+.01*exp(-f/180),-.5,0,0],[f+w/2,a*.4,T*.96,.003+.01*exp(-f/180),.5,0,0]);for(const m of MSnd.luo(k,1.18,{B:.55,L:.42,n:90,br:1.3}))M.push([m[0],m[1]*.34,...m.slice(2)]);yield*k.bank(d,.001,M,.01,.06,.01,.12);for(const s of[0,2,3])yield*k.bank(d,.001,MSnd.yuan(k,587.3*MSnd.F5[s],1.6,.26,{n:20,br:1,lo:.4,w:2}),.004,.03);
      k.thud(d,.001,1.6,1.05,.16);for(const[u,w,a]of[[0,.0007,1.9],[.0012,.0004,1.3],[.0034,.0013,1.4]])k.nw(d,.001+u,w,a);for(const p of[-.3,.3]){k.burst(d,.001,.045,4600,2600,.6,1.6,{a:.0002,p});k.burst(d,.001,.1,1300,680,.6,2.4,{a:.0004,p})}yield;return yield*MSnd.dian(k,d,.18,2.6,1.6,2,.56)},
    /* 神准多的那一层：金光一路往上洒 */
    *wl(k){const U=k.U,d=k.buf(3,2);for(let i=0;i<46;i++){const x=(i+U(0,1))/46,t=.004+1.5*pow(x,1.2),g=(1-.6*x)*U(.4,1),f=587.3*[1,9/8,5/4,3/2,5/3][U(0,5)|0]*[2,4,4][U(0,2.99)|0]*(1+.0*x),p=U(-.9,.9);for(const[r,a,s]of[[1,1,1],[1.004,.6,.9],[2.09,.4,.5],[2.74,.3,.35]])k.mode(d,t,f*r,g*a*.16,U(.5,1)*s,{a:.0015,p,c:U(0,1)<.5});yield}return yield*MSnd.dian(k,d,.4,2.2,1,1.3,.6)},
    /* 一个人玩：一声干净的收尾 */
    *nc(k){const d=k.buf(1.7,2);yield*MSnd.zh(k,d,.001,587.3,.8,1,1.1);k.nw(d,.001,.0002,.4);k.burst(d,.001,.008,3000,1900,.8,.5,{a:.0002});k.thud(d,.001,.35,1.7,.05);return yield*k.end(d,.6,1.15)},
    /* 大鼓三份 */
    *dr(k){return yield*k.ev('dr',2,.12,1.5,function*(d,t,s){const[f,x,h,T]=[[56,.1,1.2,1.1],[66,.2,1,.95],[78,.28,.9,.75]][s];yield*MSnd.gu(k,d,t,f,x,h,T);yield*k.lvl(d,0,d[0].length,0,.95,2);yield*k.lim(d,.5,.015)})},
    /* 破纪录的小金铃 */
    *rr(k){return yield*k.ev('rr',2,.2,1.2,function*(d,t,s){yield*MSnd.huan(k,d,t,1174.7,s?.68:.42,.7,{w:3});k.nw(d,t,.00012,.5);k.burst(d,t,.005,5400,3600,.8,.5,{a:.0001});yield})},
    /* 夜风：很高、很空 */
    *ye(k){const D=8.9,d=yield*MSnd.kong(k,9.7,[[170,.9,1,.22,.5],[410,1.1,.55,.25,.7],[1100,1.2,.13,.3,1.1],[3000,.9,.03,.3,1.6]],.6);return yield*MSnd.quan(k,d,D)},
    /* 很远的风铃：屋檐角上的小铜铃，风一来才轻轻碰两三下 */
    *fl(k){const U=k.U,D=10.3,d=k.buf(11,2);let t=.3;while(t<10.5){const n=round(U(1,4)),p=U(-.85,.85),b=U(.4,1);for(let i=0;i<n;i++){const u=t+i*U(.09,.26),f=1174.7*MSnd.F5[U(0,5)|0]*(U(0,1)<.4?2:1),g=b*U(.4,1)*(1-.15*i);if(u>10.4)break;for(const[r,a,T]of[[1,1,.6],[1.004,.7,.55],[2.09,.4,.3],[2.74,.4,.22],[4.18,.2,.1]])k.mode(d,u,f*r*U(.998,1.002),g*a*.2,T*U(.8,1.3),{a:.003,p,c:U(0,1)<.5});yield}t+=U(1.3,3.4);yield}const m=new Float32Array(d[0].length);for(let i=0;i<m.length;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,m.length/k.SR,2.4,.4),0,1.1);return yield*MSnd.quan(k,d,D)},
    /* 机器低低的嗡声 */
    *ji(k){const o=yield*MSnd.ming(k,4,[[73.5,.8],[110.25,1],[147,.7],[196.5,.5],[245.25,.3],[331,.16],[441.5,.08]]);return o},
    /* 按钮：小金片碰一下 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.6);k.burst(d,t,.004,3600,2400,.8,.6,{a:.0001});for(const[f,a,T]of[[1180,.7,.03],[1840,.8,.036],[2630,.8,.034],[3920,.55,.026],[5700,.3,.016]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0002,c:U(0,1)<.5});k.burst(d,t,.012,740,480,.9,.5,{a:.0004})})},
    /* 抽谁：一格一格的小棘轮 */
    *tt(k){const U=k.U;return yield*k.ev('tt',1,.02,1.2,function*(d,t){k.nw(d,t,.00013,.8);k.burst(d,t,.004,3500,2200,.8,.8,{a:.0001});k.burst(d,t,.015,960,560,.8,.8,{a:.0004});for(const[f,a,T]of[[760,.5,.035],[1240,.6,.044],[1790,.6,.04],[2560,.6,.034],[3700,.42,.026],[5300,.25,.016]])k.mode(d,t,f*U(.985,1.015),a*.42,T*U(.85,1.15),{a:.0002,c:U(0,1)<.5})})},
    /* 抽到了：棘轮卡住，金环亮一下 */
    *dw(k){const d=k.buf(1.5,2);k.nw(d,.001,.0003,1);k.burst(d,.001,.02,1700,900,.8,1,{a:.0003});k.thud(d,.001,.8,1.4,.08);yield*MSnd.huan(k,d,.004,587.3,1,.6,{w:2.4,p:-.2});yield;yield*MSnd.huan(k,d,.05,880,.9,.5,{w:2.8,p:.2});yield;return yield*MSnd.fin(k,d,.5,1.4,.6)},
    /* 换画面：一阵高处的风扫过去 */
    *sh(k){const d=k.buf(.75,2),R=k.roam(30);for(const p of[-.4,.4])yield*MSnd.feng(k,d,0,.52,[[420,1250,.9,.65],[1700,3400,.8,.42],[4600,6200,.9,.15]],x=>pow(sin(3.1416*pow(x,.65)),1.7)*exp(.35*R()),p);return yield*k.end(d,.08)},
    /* 牌子：铜牌立在石台上 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.05,.07),.35]]){k.thud(d,t+u,.6*g,1.5,.055);k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.01,2100,1100,.7,.8*g,{a:.0002});for(const[f,a,T]of[[336,.9,.07],[521,1,.06],[812,.9,.055],[1290,.6,.045],[2050,.35,.035]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0004,c:U(0,1)<.5});yield}})},
    /* 光柱冲上去：一口风从地上一路往上，越来越亮，带着一路往上的金粉 */
    *gz(k){const U=k.U,d=k.buf(2.2,2);for(const p of[-.6,.6])yield*MSnd.feng(k,d,0,1.5,[[210,1500,2.2,.34],[520,4200,2,.2],[1500,8200,1.6,.08]],x=>min(1,x*14)*pow(1-x,1.5),p);for(let i=0;i<34;i++){const x=(i+U(0,1))/34,t=.03+1.25*pow(x,1.1),f=587.3*pow(2,3*x)*MSnd.F5[U(0,5)|0],g=U(.35,1)*(1-.55*x),p=U(-.9,.9);if(f>9500)continue;for(const[r,a,s]of[[1,1,1],[1.004,.6,.9],[2.79,.35,.5]])k.mode(d,t,f*r,g*a*.2,U(.35,.8)*s,{a:.0012,p,c:U(0,1)<.5});yield}return yield*MSnd.fin(k,d,.7,1.3,.6)},
    /* 低鸣里站得住的几个音，像有人一直磨着一口大铜钵：大小完全不动，音跟音隔得很开（都差二十几赫以上），不会自己打出拍子 */
    *m1(k){return yield*MSnd.ming(k,3,[[62,.4],[93.33,.7],[139.67,1],[187.33,1],[251,1],[318.67,.85],[403.33,.8],[521,.62],[667.67,.46],[843,.32],[1087,.2],[1402.33,.13]])},
    /* 越来越紧：一对一对靠得近的音互相磨，一秒磨三四十下以上，是粗，不是拍子；最上面几个细细的，像快要绷断 */
    *m2(k){return yield*MSnd.ming(k,3,[[211,.6],[246.67,.6],[330.33,.8],[371.67,.8],[498,.95],[541.33,.85],[742.33,.8],[793.67,.7],[1119,.6],[1178.67,.55],[1680,.42],[1751.33,.38],[2391,.26],[2480,.24],[3305,.16],[3411.67,.14]])},
  }})();
}
// ===== 玩法：大家一起按住，心里数，觉得刚好十秒就放手；最接近的赢，刚好 10.00 就是「分秒不差」 =====
const KEY='sm1',NMIN=1,NMAX=10;
const S={n:4,nm:[],snd:1,g:null,end:0,sn:0,bt:[],best:-1,rn:0,hm:0,ok:0};   // bt 这一桌每个人最准过几次；best 一个人最接近差几个百分之一秒（-1 还没有）；rn 连续几次在 0.2 秒以内；ok 玩过几局（头两局多写几个字）
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
// 第几毫秒金兽咬住（以前放手不算）；最久按多久；LAG 画好到眼睛看到大约差几毫秒（大家都一样，算时间的时候扣掉）
const TCOV=3000,TMAX=20000,LAG=20,cs=ms=>Math.round(ms/10),off=ms=>cs(ms)-1000;     // cs 四舍五入到百分之一秒；off 离十秒差几个百分之一秒，早的是负的
// —— 一局：hs 每一批有谁；h 第几批；ms 每个人按了几毫秒（-1 还没按）；rk 名次；ph draw 分批、go 准备按、show 已经按完要揭晓、over 看名单；nw 1 是新纪录 ——
function newGame(n){const a=Array.from({length:n},(_,i)=>i);if(n>5)for(let i=n-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}const k=Math.ceil(n/2),o=(x,y)=>x-y;return{n,hs:n<=5?[a]:[a.slice(0,k).sort(o),a.slice(k).sort(o)],h:0,ms:Array(n).fill(-1),rk:[],ph:n>5?'draw':'go',nw:0}}
const crew=g=>g.hs[g.h],isLast=g=>g.h===g.hs.length-1;
function endHeat(g,L){if(g.ph!=='go')return;crew(g).forEach((p,i)=>g.ms[p]=clamp(Math.round(L[i]),TCOV,TMAX));g.ph='show';if(isLast(g))finish(g)}
// 名次：看画面上的数字离 10.00 差多少；一样近，没超过十秒的在前；再一样看千分之一秒；还是一样才抽签
function finish(g){const lot=g.ms.map(()=>fair(1e6)),d=p=>Math.abs(off(g.ms[p]));g.rk=g.ms.map((_,i)=>i).sort((x,y)=>d(x)-d(y)||(off(g.ms[x])>0)-(off(g.ms[y])>0)||Math.abs(g.ms[x]-1e4)-Math.abs(g.ms[y]-1e4)||lot[x]-lot[y]);
 if(g.n===1){const a=d(0);g.nw=S.best<0||a<S.best?1:0;if(g.nw)S.best=a;S.rn=a<=20?Math.min(999,S.rn+1):0;return}
 if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[g.rk[0]]++}
function nextHeat(g){if(g.ph!=='show')return;if(isLast(g))g.ph='over';else{g.h++;g.ph='go'}}
function okGame(g){try{const n=g.n,set=(a,l)=>Array.isArray(a)&&a.length>0&&a.length<=l&&a.every(v=>isInt(v,0,n-1))&&new Set(a).size===a.length;if(!isInt(n,NMIN,NMAX)||!Array.isArray(g.hs)||g.hs.length!==(n>5?2:1)||!g.hs.every(a=>set(a,5))||g.hs.flat().length!==n||new Set(g.hs.flat()).size!==n||!isInt(g.h,0,g.hs.length-1)||!['draw','go','show','over'].includes(g.ph)||g.ph==='draw'&&(n<6||g.h)||g.ph==='over'&&!isLast(g)||!Array.isArray(g.ms)||g.ms.length!==n||!Array.isArray(g.rk))return null;
  const done=new Set(g.hs.slice(0,g.h+(g.ph==='show'||g.ph==='over'?1:0)).flat());if(!g.ms.every((v,i)=>done.has(i)?isInt(v,TCOV,TMAX):v===-1))return null;if(done.size===n?!set(g.rk,n)||g.rk.length!==n:g.rk.length)return null;return JSON.parse(JSON.stringify({n,hs:g.hs,h:g.h,ms:g.ms,rk:g.rk,ph:g.ph,nw:g.nw===1?1:0}))}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,-1,1000)?o.best:-1;S.rn=isInt(o.rn,0,999)?o.rn:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,99)?o.ok:0;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice()}else{S.sn=0;S.bt=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 —— mode：home 首页，draw 分批，board 每个人按住自己那颗，hold 按着数，show 揭晓，far 差最远，win 最准，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(Math.max(0,t),f);
const A={shake:0,shT:0,wt:0,tk:0,di:0,cam:'',lk:0,bm:0,suck:0,push:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),.36*a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof MSnd!=='undefined'&&MSnd.HIT&&MSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const oneOf=a=>a[Math.floor(Math.random()*a.length)],shk=v=>{if(!calm.matches)A.shake=Math.max(A.shake,v)};
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;PN.length=0;LNS.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,cam:'',bm:0,suck:0,push:0});Object.assign(V,{fade:1,dim:1,rad:0,ca:0,ck:0,num:0,nv:0,nl:1,tr:[-3.2,-3.2,0,0],ey:.35,st:0,fst:0,cs:.10,cg:1,og:0,pg:.2});V.wv[3]=0;Object.assign(JW,{o:1,k:0});Object.assign(BR,{on:false,fa:.55,f0:.25,fs:9,g:.6});FR.on=false;FR.M=null;RV.on=false;for(const r of RG)Object.assign(r,{on:true,to:null,j:0,g:0,g0:0});CM.k=null}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({draw:toDraw,go:toBoard,show:()=>toShow(1),over:toOver})[g.ph]()}
const colP=p=>p%10+1;
// 五道环分给这一批的人：第 k 道是第 k mod 人数 个人的
const setRings=c=>RG.forEach((r,k)=>{r.o=k%c.length;r.c=colP(c[r.o])}),slow=v=>RG.forEach((r,k)=>{r.to=null;r.w=WB[k]*v});
function toDraw(){const g=S.g;fresh();setRings([0,1,2,3,4]);slow(.12);V.num=1000;mood(.95,1,1);setM('draw');sfx.amb(.3);busy=true;let t=.4;g.hs[0].forEach((_,j)=>{for(const w of[0,1]){const p=g.hs[w][j];if(p===undefined)continue;later(t,()=>{sfx.tick(j/5);haptic(12);ui.join(p,w)});t+=.24}});later(t+.2,()=>{busy=false;sfx.draw();ui.drawn()})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='go';save();sfx.swish();cutTo(()=>{ui.hide();toBoard()})}
// 一颗宝石钉在刻度圈上：离十秒多远就在哪里。old：前一批的，暗一点
function pinAt(p,old){const ms=S.g.ms[p];if(ms<0)return;PN.push({th:thOf(cs(ms)*10),c:colP(p),g:old?.05:2.2,g0:old?.05:.35,s:old?1:.2,z:old?.80:1,d:old?.45:0,p})}
// ===== 按住 =====
// RC：dn 手指现在按着没有，up 放手是第几毫秒（-1 还没放），T0 开始那一刻，al 全部按好几秒了；v 环转多紧（0–1，每一局都不一样，看不出过了几秒）
const RC={on:false,dn:[],up:[],T0:0,al:0,rdy:0,gs:0,sc:0,bt:0,cov:0,v:0,vs:[],cv:0};
const RDY=.30,GOT=.90;
function toBoard(){const g=S.g,c=crew(g);fresh();setRings(c);slow(.14);if(g.h)for(const p of g.hs[0])pinAt(p,1);mood(.95,1,1);Object.assign(RC,{on:false,al:0,rdy:0,gs:0,T0:0,sc:0,bt:0,cov:0,v:0,cv:0,vs:[R(0,.05),R(0,TAU),R(.35,.80),R(0,TAU),R(1.1,1.9)],dn:c.map(()=>0),up:c.map(()=>-1)});setM('board');sfx.amb(.35);ui.pads();A.lk=NOW+350}
function boardStep(dt){if(mode!=='board'||busy)return;const all=RC.dn.length&&RC.dn.every(v=>v)&&NOW>A.lk;RG.forEach((r,k)=>{const on=RC.dn[r.o];r.g0=on?.75+.5*clamp(RC.al/GOT):0;r.w=mix(r.w,WB[k]*(on?.30+.5*clamp(RC.al/GOT):.10),1-Math.exp(-dt*5))});V.nl=mix(V.nl,1+.8*clamp(RC.al/GOT),1-Math.exp(-dt*8));V.ey=.35+.65*clamp(RC.al/GOT);
 if(!all){if(RC.gs)sfx.hush();RC.rdy=RC.gs=0;RC.al=Math.max(0,RC.al-dt*4);return}RC.al+=dt;if(!RC.rdy&&RC.al>=RDY){RC.rdy=1;sfx.ready();ui.rdy()}if(!RC.gs&&RC.al>=GOT-hitOf('go',.006)-spk()){RC.gs=1;sfx.go()}if(RC.al>=GOT)toHold()}
function toHold(){RC.on=true;RC.T0=clk()+LAG;RC.sc=0;setS('hold');sfx.sec(0);haptic(30);shk(.018);const q=proj([0,CY,0]);wave(q[0],q[1],.022,.8);ui.hold();for(let k=0;k<22;k++){const a=R(0,TAU);emit({k:3,x:Math.cos(a)*1.3,y:CY+Math.sin(a)*1.3,z:.15,vx:Math.cos(a)*R(1,3),vy:Math.sin(a)*R(1,3),vz:R(0,1),g:2,dr:1.2,s:R(.008,.018),c:[2.4,1.4,.5],a:1,L:R(.3,.7),st:2,fi:.004,fo:.3,fl:.02})}}
// 手指按下去、放开。at：那一刻是第几毫秒，照手指真的放开的时间算，画面慢了也不吃亏
function press(i,on,at){on=on?1:0;if(!(i in RC.dn)||RC.dn[i]===on)return;RC.dn[i]=on;
 if(mode==='board'){ui.dn(i,on);if(on){sfx.pad(i);haptic(10);RG.forEach(r=>{if(r.o===i)r.g=2})}else sfx.off(i);return}
 if(mode!=='hold'||!RC.on||on||RC.up[i]>=0)return;const t=at-RC.T0;if(t<TCOV){early(i);return}rel(i,Math.min(TMAX,Math.round(t)))}
const early=i=>abort(S.g.n===1?'还没咬住就放手了，重来':nameOf(crew(S.g)[i])+' 太早放手，大家重来');
// 这一批不算，重新按（太早放手、手指太多、切出去）
function abort(t){RC.on=false;sfx.halt();ui.hide();toBoard();toast(t)}
// 有人放手：他那几道环急停
function rel(i,ms){RC.up[i]=ms;sfx.stop(i);haptic(28);shk(.012);ui.rel(i);RG.forEach((r,k)=>{if(r.o!==i)return;r.w=0;r.j=.05;r.jt=0;r.g=2.6;r.g0=.12;sparks(k,14)});if(RC.up.every(v=>v>=0))held()}
function held(){const g=S.g;RC.on=false;endHeat(g,RC.up);if(isLast(g)&&S.ok<99)S.ok++;save();toShow()}
// 环边上喷火星
function sparks(k,n){if(calm.matches)return;const m=ringM(k),s=RG[k].w<0?-1:1;for(let j=0;j<n;j++){const a=R(0,TAU),p=M4.pt(m,[Math.cos(a),Math.sin(a),0]),d=V3.nz(M4.dir(m,[-Math.sin(a)*s,Math.cos(a)*s,R(-.4,.4)])),v=R(1.2,3.4);emit({k:3,x:p[0],y:p[1],z:p[2],vx:d[0]*v,vy:d[1]*v+R(0,.8),vz:d[2]*v+R(0,.7),g:4.5,dr:.9,s:R(.007,.016),c:oneOf([[2.8,1.7,.6],[2.5,1.2,.35]]),a:1,L:R(.25,.7),st:2,fi:.003,fo:.3,fl:.02})}}
function cover(){JW.o=0;JW.k=1;V.nv=0;shk(.045);haptic([80,20,30]);mood(.44,.50,.42,5);ui.cover();const y=MK.mid;ripple(0,.9,.8);if(!calm.matches){V.rad=.05;const q=proj([0,y,.5]);V.rc=[q[0],1-q[1]];wave(q[0],q[1],.026,.6)}for(let k=0;k<44;k++){const x=R(-1.15,1.15);emit({k:k%4?3:2,x,y:y+R(-.03,.03),z:MK.win[3]+.05,vx:x*R(.6,2)+R(-.6,.6),vy:R(-1,1.6),vz:R(.8,3),g:k%4?5:.1,dr:1,s:k%4?R(.008,.020):R(.06,.12),gr:k%4?0:.5,c:k%4?oneOf([[2.8,1.7,.6],[2.5,1.2,.35]]):[.40,.34,.27],a:k%4?1:.20,L:R(.3,.8),r:R(0,6),st:2,fi:.004,fo:.4,fl:.02})}}
function holdStep(dt){if(mode!=='hold'||!RC.on)return;const t=(clk()+LAG-RC.T0)/1e3,ld=spk();
 if(t<3){V.num=Math.min(299.99,t*100);V.nv=100;V.nl=1.8;for(const k of[1,2])if(RC.sc<k&&t>=k-ld){RC.sc=k;sfx.sec(k)}if(!RC.bt&&t>=3-hitOf('bite',.05)-ld){RC.bt=1;sfx.bite()}JW.o=1-EZ.in3(clamp((t-2.94)/.06))}
 else{if(!RC.cov){RC.cov=1;cover()}RC.cv+=dt}
 // 忽快忽慢：什么时候快、快到哪里，每一局都不一样，也没有节拍，看着它猜不到过了几秒
 const q=RC.vs,w=RC.cov?clamp(.56+q[0]*RC.cv+.30*Math.sin(RC.cv*q[2]+q[1])+.14*Math.sin(RC.cv*q[4]+q[3]),.22,1):.10+.08*t;RC.v=mix(RC.v,w,1-Math.exp(-dt*2.2));const v=RC.v;sfx.spin(v);
 RG.forEach((r,k)=>{if(RC.up[r.o]>=0)return;r.w=mix(r.w,WB[k]*(.30+1.25*v),1-Math.exp(-dt*3));r.g0=.5+.6*v;if(!calm.matches&&v>.5&&Math.random()<dt*7*(v-.4))sparks(k,2)});V.og=mix(V.og,.25+1.1*v,1-Math.exp(-dt*2));V.ey=mix(V.ey,.55+.9*v,1-Math.exp(-dt*3));lamp(0,[0,CY,.1],[1,.56,.20],1.6*V.og,.30);A.push=mix(A.push,1,1-Math.exp(-dt*.9));
 if(t>=TMAX/1e3)RC.up.forEach((u,i)=>{if(u<0&&mode==='hold')rel(i,TMAX)})}
// ===== 揭晓 =====
// 金乌沿着大圈飞：离正上方 a 度的时候一秒飞几弧度。每一局都一样，跟谁的成绩没有关系
const RV={on:false,L:[],i:0,th:0,sp:0,w:0,lk:0,tn:0,to:0,ht:9},OMG=a=>(9+118*ss(2.5,58,a))*DG;
function toShow(cold){const g=S.g,c=crew(g),one=g.n===1;if(cold){fresh();setRings(c);RG.forEach((r,k)=>{r.a=k*1.1+.4});if(g.h)for(const p of g.hs[0])pinAt(p,1);JW.o=0;V.num=300;mood(.44,.5,.42);sfx.amb(.35)}const tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()};busy=true;setS('show');if(cold)ui.pads(1);ui.wait();sfx.still();slow(0);RG.forEach(r=>{r.g0=.12});LA[0].i=0;mood(.36,.42,.34,5);
 RV.L=c.map((p,i)=>({i,p,ms:g.ms[p],cs:cs(g.ms[p]),th:thOf(cs(g.ms[p])*10),k:Math.exp(-Math.abs(off(g.ms[p]))/22)})).sort((a,b)=>a.ms-b.ms||a.i-b.i);Object.assign(RV,{on:false,i:0,th:-TH1,sp:0,w:0,lk:0,tn:0,ht:9});
 const T=one?.42:.72;later(T-spk(),ok(()=>sfx.open()));later(T,ok(()=>{V.num=0;V.nl=0;mood(.95,.95,.95,7);A.push=0}));seq().tw(T,.42,k=>{if(tk!==A.tk)return;JW.o=k;V.nl=2.0*k;V.ey=mix(.5,1.5,k);V.og*=.94},EZ.io);
 later(T+.44,ok(()=>{RV.on=true;BR.on=true;BR.g=.55;crowAt(-TH1,1.66,.40,.36);haptic(15);puff(BR.p,16)}))}
function puff(p,n,v=1){if(calm.matches)n>>=1;for(let k=0;k<n;k++)emit({k:k%3?3:1,x:p[0],y:p[1],z:p[2],vx:R(-1.6,1.6)*v,vy:R(-1.2,1.8)*v,vz:R(-.2,1.6)*v,g:3,dr:1.1,s:k%3?R(.007,.016):R(.010,.022),c:k%3?[2.6,1.5,.5]:[1.3,.85,.32],a:1,L:R(.3,.9),r:R(0,6),w:R(-9,9),st:1.8,fi:.004,fo:.4,fl:.02})}
function showStep(dt){RV.ht+=dt;if(!RV.on)return;const L=RV.L,n=L[RV.i];
 if(RV.w>0){RV.w-=dt;V.nv=0;V.num=RV.to+.42*Math.exp(-RV.ht*17)*Math.sin(RV.ht*52);sfx.run(0);crowIdle(dt);if(RV.w<=0){RV.i++;RV.sp=0;ui.big();if(RV.i>=L.length){RV.on=false;endShow()}}return}
 RV.sp=Math.min(1,RV.sp+dt/.16);const a0=RV.th,om=OMG(Math.abs(a0)/DG)*RV.sp,ld=spk(),lead=(a,h)=>(a-a0)/Math.max(.02,om)<=h+ld;let a1=a0+om*dt;const hit=a1>=n.th-1e-6;if(hit)a1=n.th;
 if(!RV.lk&&lead(n.th,hitOf('lock',.022))){RV.lk=1;sfx.lock(n.i,n.k)}if(!RV.tn&&n.cs>1000&&a0<0&&lead(0,hitOf('ten',.012))){RV.tn=1;sfx.ten()}
 const x0=msOf(a0)/10,x1=hit?n.cs:msOf(a1)/10;V.nv=(x1-x0)/Math.max(dt,1e-3);V.num=x1;RV.th=a1;for(let k=Math.max(991,Math.floor(x0)+1);k<=Math.min(999,x1);k++)sfx.near((k-990)/9);if(a0<0&&a1>=0&&n.cs!==1000)tenFx();
 const nr=Math.exp(-Math.abs(a1)*7);sfx.run(clamp(.12+om/2.4));V.tr=[-TH1,a1,1,.15+1.1*nr];V.pg=.2+1.5*nr;crowAt(a1,1.66,.40+.06*nr,.36,.35*Math.sin(V.t*2.1));lamp(0,[BR.p[0],BR.p[1],BR.p[2]+.35],[1,.62,.24],3.2,.22);trail(dt,om);if(hit)stopAt(n)}
function crowIdle(dt){if(!BR.on||A.cam==='ex')return;crowAt(RV.th,1.68+.02*Math.sin(V.t*5),.42,.38,.3*Math.sin(V.t*1.7));lamp(0,[BR.p[0],BR.p[1],BR.p[2]+.35],[1,.62,.24],2.6,.22)}
function trail(dt,om){A.di-=dt;const p=BR.p,t=RV.th,d=[Math.cos(t),-Math.sin(t)];while(A.di<=0){A.di+=calm.matches?.03:.008;emit({k:Math.random()<.5?0:3,x:p[0]-d[0]*.36+R(-.07,.07),y:p[1]-d[1]*.36+R(-.07,.07),z:p[2]-.06+R(-.05,.05),vx:-d[0]*om*.4+R(-.3,.3),vy:-d[1]*om*.4+R(-.3,.4),vz:R(-.1,.5),g:.5,dr:1.6,s:R(.008,.026),c:oneOf([[2.6,1.4,.4],[2.2,.9,.2],[1.6,1.1,.5]]),a:.95,L:R(.3,.9),st:1.6,fi:.005,fo:.5,fl:-9})}}
// 飞过正上方：大锣，珠子亮一下
function tenFx(){shk(.016);V.pg=2.2;haptic(40);const p=[0,CY+MK.prl[1],.2];puff(p,18,1.2);emit({k:5,x:p[0],y:p[1],z:p[2]+.1,s:.2,gr:3.4,gd:2.2,c:[1.2,.76,.28],a:.7,L:.7,fi:.01,fo:.6,fl:-9})}
function stopAt(n){const g=S.g;Object.assign(RV,{w:g.n===1?1.0:1.30,to:n.cs,lk:0,ht:0});pinAt(n.p);RG.forEach(r=>{if(r.o===n.i){r.g=2.6;r.g0=.45}});haptic(30);shk(.010+.016*n.k);puff([Math.sin(n.th)*1.7,CY+Math.cos(n.th)*1.7,.2],10+Math.round(16*n.k));ui.res(n);if(n.cs===1000){RV.w=99;ui.big();exactShow(n.p,()=>{RV.w=.02})}}
function endShow(){const g=S.g,tk=A.tk,ok=f=>()=>{if(tk===A.tk)f()};sfx.run(0);LA[0].i=0;if(BR.on){const t0=RV.th,p0=BR.p.slice();seq().tw(0,.7,k=>{if(!BR.on||tk!==A.tk)return;const s=.28*(1-.75*k);BR.p=[p0[0]*(1-.3*k)+.6*k*k,p0[1]+3.2*k*k,p0[2]-1.2*k];BR.M=M4.chain(M4.T(...BR.p),M4.Z((-t0-PI/2)*(1-k)),M4.S(s))},EZ.in2).at(.72,()=>{if(tk===A.tk)BR.on=false})}
 if(!isLast(g)){busy=false;ui.next();return}
 if(g.n>1){later(.45,ok(toFar));return}const a=Math.abs(off(g.ms[0]));nextHeat(g);save();if(a&&a<=20)later(.12,ok(toWin));else{if(a)sfx.nice(a<=100?1:0);later(a?.35:.1,ok(()=>toOver(1)))}}
function next(){const g=S.g;if(busy||mode!=='show'||g.ph!=='show'||isLast(g))return;nextHeat(g);save();sfx.swish();cutTo(()=>{ui.hide();toBoard()})}
// ===== 分秒不差：刚好 10.00 =====
function exactShow(p,done){const tk=A.tk,ok=f=>()=>{if(tk===A.tk)f()},T0=.55,T=T0+hitOf('exact',.6),cl=calm.matches,top=[0,CY+MK.prl[1],0];A.cam='ex';A.ex=0;later(T0-spk(),ok(()=>sfx.exact()));mood(.22,.30,.22,6);A.suck=1;seq().tw(0,T,k=>{if(tk!==A.tk)return;V.pg=.4+2.8*k*k;V.nl=2+1.2*k;V.tr=[-TH1,0,1-.6*k,1+k];lamp(1,[0,top[1],.6],[1,.72,.36],.4+3.2*k*k,.25);crowAt(-.10*(1-EZ.out2(k)),1.60+.45*k,.36,.36,0)});
 later(T,ok(()=>{A.suck=0;A.ex=1;shk(.075);haptic([140,40,90,40,140]);mood(1.25,1.3,1.4,9);V.rad=cl?0:.11;{const q=proj(top);V.rc=[q[0],1-q[1]];wave(q[0],q[1],.045,1.1)}RG.forEach((r,k)=>{r.to=Math.round(r.a/PI)*PI+PI*(k%2?-1:1);r.g=2.4;r.g0=1;r.c=colP(p)});V.tr=[-TH1,TH1,1,2.2];ripple(0,1.2,1.4);ripple(0,-1,1.2);goldBurst(top,cl?40:150,5.2);
  seq().tw(0,.30,k=>{A.bm=1.6*k},EZ.out2).tw(.3,3.6,k=>{A.bm=1.6-.7*k}).tw(0,1.0,k=>{V.st=1.7*k;V.fst=1.5*k},EZ.out2).tw(.15,1.5,k=>{V.cg=k;V.cs=1.0},EZ.lin).tw(0,.6,k=>{V.pg=3.2-1.2*k;V.og=1.4*k});
  // 金乌从珠子里冲出来，张开翅膀比屏幕还宽，再朝镜头飞过去
  BR.on=true;BR.g=.10;BR.fs=4.6;BR.fa=.42;BR.f0=.16;const P0=[0,top[1]-.1,.5],P1=[0,top[1]+1.0,1.5];seq().tw(0,1.35,k=>{BR.p=V3.mix(P0,P1,k);BR.M=M4.chain(M4.T(...BR.p),M4.X(.10),M4.S(.36+1.59*k))},EZ.out3).tw(1.62,1.10,k=>{const e=[V.eye[0],V.eye[1]+1.9,V.eye[2]+.6];BR.p=V3.mix(P1,e,k);BR.M=M4.chain(M4.T(...BR.p),M4.X(.10+1.05*Math.min(1,k*1.5)),M4.S(1.95));if(!cl)V.rad=Math.max(V.rad,.07*k)},EZ.in2).at(2.74,()=>{BR.on=false});
  ui.big()}));
 later(T+.30,ok(()=>ui.exact(p)));later(T+4.5,ok(()=>{ui.unstamp();A.cam='';A.bm=.25;V.cs=.3;V.fst=.4;mood(1,1.05,1,3);if(RV.i<RV.L.length-1){BR.on=true;Object.assign(BR,{g:.8,fs:9,fa:.55,f0:.25});crowAt(0)}done()}))}
function goldBurst(p,n,v){for(let k=0;k<n;k++){const a=R(0,TAU),u=R(-.2,1),w=Math.sqrt(1-u*u*.8),q=v*R(.25,1);emit({k:k%3?1:3,x:p[0],y:p[1],z:p[2]+.1,vx:Math.cos(a)*w*q,vy:u*q+R(.4,1.6),vz:Math.sin(a)*w*q*.8+.5,g:k%3?1.6:3,dr:k%3?1.1:.8,s:k%3?R(.014,.036):R(.010,.024),c:k%3?[1.35,.92,.36]:[2.8,1.8,.65],a:1,L:k%3?R(1.6,3.6):R(.5,1.2),r:R(0,6),w:R(-9,9),st:2,fi:.005,fo:.8,fl:.01})}}
// ===== 差最远：他那一道环从天上掉下来，像硬币一样打转 =====
const FT={H:.35,B:.38,T:2.9,a0:1.10},FP3=[0,0,2.5];
const qOf=m=>{const l=Math.hypot(m[0],m[1],m[2]),a=(r,c)=>m[c*4+r]/l,t=a(0,0)+a(1,1)+a(2,2);if(t>0){const s=.5/Math.sqrt(t+1);return[(a(2,1)-a(1,2))*s,(a(0,2)-a(2,0))*s,(a(1,0)-a(0,1))*s,.25/s]}const i=a(0,0)>a(1,1)&&a(0,0)>a(2,2)?0:a(1,1)>a(2,2)?1:2,j=(i+1)%3,k=(i+2)%3,s=2*Math.sqrt(Math.max(1e-6,1+a(i,i)-a(j,j)-a(k,k))),q=[0,0,0,0];q[3]=(a(k,j)-a(j,k))/s;q[i]=.25*s;q[j]=(a(j,i)+a(i,j))/s;q[k]=(a(k,i)+a(i,k))/s;return q},
 slp=(a,b,t)=>{let d=a.reduce((s,v,i)=>s+v*b[i],0);const g=d<0?-1:1;d=Math.min(1,Math.abs(d));const w=Math.acos(d);if(w<1e-3)return b;const s=Math.sin(w),x=Math.sin((1-t)*w)/s,y=g*Math.sin(t*w)/s;return a.map((v,i)=>v*x+b[i]*y)},
 qM=(q,p,s)=>{const X=Q.rot(q,[1,0,0]),Y=Q.rot(q,[0,1,0]),Z=Q.rot(q,[0,0,1]);return new Float32Array([X[0]*s,X[1]*s,X[2]*s,0,Y[0]*s,Y[1]*s,Y[2]*s,0,Z[0]*s,Z[1]*s,Z[2]*s,0,p[0],p[1],p[2],1])};
const tilt=(al,ph,sp)=>Q.mul(Q.ax([Math.cos(ph),0,Math.sin(ph)],al),Q.mul(Q.ax([0,1,0],sp),Q.ax([1,0,0],-PI/2)));
function farStep(dt){if(!FR.on||!FR.q0)return;FR.t+=dt;const t=FR.t,r=RS[FR.k],th=.065*r;FR.g=mix(FR.g,.25,1-Math.exp(-dt*1.2));if(t<FT.H){const e=t/FT.H,y1=r*Math.sin(FT.a0)+th*.5;FR.M=qM(slp(FR.q0,tilt(FT.a0,0,0),EZ.io(e)),[FR.p0[0]*(1-e),mix(FR.p0[1],y1,e*e)+.55*Math.sin(e*PI)*(1-e),mix(FR.p0[2],FP3[2],EZ.out2(e))],r);return}
 const u=t-FT.H,v=Math.min(.9996,u/FT.T),al=FT.a0*Math.pow(1-v,.9),ph=TAU*3.2*FT.T/.55*(1-Math.pow(1-v,.55)),hp=u<FT.B?.36*4*(u/FT.B)*(1-u/FT.B):0;FR.M=qM(tilt(al,ph,ph*(Math.cos(al)-1)*-1),[FP3[0],r*Math.sin(al)+th*Math.cos(al)+hp,FP3[2]],r);
 if(FR.s<1){FR.s=1;ripple(FP3[0],FP3[2],1.5);shk(.055);haptic([90,30,50]);dust(FP3,r,22)}if(FR.s<2&&u>=FT.B){FR.s=2;ripple(FP3[0],FP3[2],.8);shk(.022);haptic(25);dust(FP3,r,10)}if(FR.s<3&&v>=.999){FR.s=3;shk(.010);haptic(30);ripple(FP3[0],FP3[2],.5)}}
function dust(p,r,n){for(let k=0;k<n;k++){const a=R(0,TAU);emit({k:k%2?2:3,x:p[0]+Math.cos(a)*r*.7,y:.06,z:p[2]+Math.sin(a)*r*.7,vx:Math.cos(a)*R(.4,1.8),vy:R(.1,k%2?.5:2.4),vz:Math.sin(a)*R(.4,1.8),g:k%2?0:5,dr:k%2?2:.9,s:k%2?R(.14,.28):R(.008,.018),gr:k%2?R(.5,1.1):0,gd:2,c:k%2?[.42,.38,.32]:[2.6,1.5,.5],a:k%2?.22:1,L:R(.5,1.2),r:R(0,6),w:R(-1,1),st:2,fi:.01,fo:.6,fl:k%2?-9:.02})}}
function toFar(){const g=S.g,p=g.rk[g.n-1],tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()},lane=crew(g).indexOf(p),k=lane<0?0:lane;nextHeat(g);save();busy=true;setS('far');ui.hide();A.cam='far';mood(.80,.85,.8,6);const r=RG[k],m=ringM(k);if(lane<0)r.c=colP(p);
 {const x0=V.num,x1=cs(g.ms[p]);if(x0!==x1)seq().tw(0,.72,e=>{if(tk!==A.tk)return;V.num=mix(x0,x1,e);V.nv=(x1-x0)*3*(1-e)},EZ.out3).at(.74,()=>{if(tk===A.tk){V.num=x1;V.nv=0}})}   // 数字转回他那一个
 seq().tw(0,.42,e=>{r.j=.05*e;r.g=2.2*e});later(Math.max(0,.45-spk()),ok(()=>sfx.far()));later(.45,ok(()=>{const m1=ringM(k);r.on=false;Object.assign(FR,{on:true,k,c:r.c,g:1.6,t:0,s:0,q0:qOf(m1),p0:[m1[12],m1[13],m1[14]],M:m1});sparks(k,20)}));
 later(.45+FT.H+.62,ok(()=>{sfx.bad();ui.far(p)}));later(1.9,ok(()=>{busy=false;A.wt=0}));later(.45+FT.H+FT.T+.40,ok(()=>{if(mode==='far')afterFar()}))}
const afterFar=()=>{const g=S.g;if(off(g.ms[g.rk[0]])===0)cutTo(()=>{ui.hide();toOver()});else toWin()};
// ===== 最准：剩下的环一道一道对齐，光柱冲上天 =====
function toWin(){const g=S.g,p=g.rk[0],ms=g.ms[p],k=Math.abs(off(ms))<=5?1:0,tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()},T=spk()+hitOf('win',.7),cl=calm.matches,top=[0,CY+MK.prl[1],0];busy=true;setS('win');ui.hide();A.cam='win';mood(.42,.5,.42,7);sfx.win(k);{const x0=V.num,x1=cs(ms);if(g.n>1)seq().tw(0,Math.max(.2,T-.25),e=>{V.num=mix(x0,x1,e);V.nv=(x1-x0)*3*(1-e)},EZ.out3).at(T-.2,()=>{V.num=x1;V.nv=0})}
 for(const q of PN)if(q.p!==p){q.g0=.08;q.d=.5}else{q.g0=.9;q.d=0;q.z=1.25}
 RG.forEach((r,j)=>later(T-.56+.10*j,ok(()=>{r.to=Math.round(r.a/PI)*PI+PI*(j%2?-1:1);r.g=2;r.g0=.9;r.c=colP(p)})));
 later(T,ok(()=>{shk(.050+.02*k);haptic([120,40,70]);mood(1.15,1.2,1.3,8);V.rad=cl?0:.05+.04*k;const q=proj(top);V.rc=[q[0],1-q[1]];wave(q[0],q[1],.030+.012*k,.9);V.tr=[-TH1,TH1,.6,1.4];ripple(0,1.1,1.1);goldBurst(top,(cl?.4:1)*(k?130:80),4.2+k);seq().tw(0,.26,e=>{A.bm=(.8+.5*k)*e},EZ.out2).tw(.26,3,e=>{A.bm=(.8+.5*k)*(1-.45*e)}).tw(0,.6,e=>{V.pg=.3+1.9*e;V.og=1.1*e;V.fst=(.6+.6*k)*e;V.st=(.5+.6*k)*e;V.cs=.10+(.20+.5*k)*e;V.ey=1+.6*e})}));
 later(T+.06,ok(()=>ui.win(p,k)));later(T+1.4,ok(()=>{busy=false;A.wt=0}));later(T+4.6+k*.8,ok(()=>{if(mode==='win')toList()}))}
const toList=()=>{if(S.g.n===1)toOver(1);else cutTo(()=>{ui.hide();toOver()})};
function goldRain(dt){A.di-=dt;if(A.di<=0&&PT.length<460){A.di=.05;emit({k:1,x:V.tgt[0]+R(-3,3),y:V.tgt[1]+R(2.4,4),z:V.tgt[2]+R(-1.5,3),vx:R(-.3,.3),vy:R(-.6,-.1),vz:R(-.2,.2),g:.55,dr:.8,s:R(.014,.034),c:[1.25,.86,.34],a:1,L:R(3,5),r:R(0,6),w:R(-7,7),fi:.2,fo:.8,fl:.01})}}
// 名单。stay：一个人玩，画面不切，直接出结果，好再来一次
function toOver(stay){const g=S.g,p=g.n===1?0:g.rk[0],ms=g.ms[p];if(!stay){fresh();setRings(crew(g));RG.forEach(r=>{r.a=0;r.to=0;r.g0=.6;r.c=colP(p)});for(let i=g.n-1;i>=0;i--)pinAt(g.rk[i],i>0);V.num=cs(ms);V.tr=[-TH1,TH1,.35,.8];V.pg=1;V.fst=.35;mood(.95,1,1);A.bm=.35;sfx.amb(.3)}else{ui.hide();busy=false;A.cam=''}A.push=0;setM('over');if(g.n===1&&g.nw){g.nw=0;save();if(Math.abs(off(ms)))sfx.rec()}}
// —— 首页：自己演一遍怎么玩。数字跑三秒 → 咬住 → 张嘴，金乌飞到顶，刚好 10.00 ——
function homeStep(dt){const u=A.hu=(A.hu||0)+dt;if(u<3){V.num=u*100;V.nv=100;slow(.12+.10*u);JW.o=1-EZ.in3(clamp((u-2.94)/.06));V.nl=1.5}else if(u<5.7){if(JW.o>0){JW.o=0;JW.k=.8;shk(.012)}V.nv=0;slow(.45+.22*(u-3));V.ey=mix(V.ey,1.2,dt*2);V.og=mix(V.og,.8,dt*2)}else if(u<6.1){V.num=0;JW.o=EZ.io((u-5.7)/.4);slow(.2);RV.th=-TH1}else if(u<8.7){const om=OMG(Math.abs(RV.th)/DG)*1.45,a=Math.min(0,RV.th+om*dt),x=a>=0?1000:msOf(a)/10;V.nv=(x-V.num)/Math.max(dt,1e-3);V.num=x;RV.th=a;BR.on=true;BR.g=1;crowAt(a,1.66,.40+.06*Math.exp(-Math.abs(a)*7),.36,.35*Math.sin(V.t*2.1));if(a<0)trail(dt,om);V.tr=[-TH1,a,1,.15+Math.exp(-Math.abs(a)*7)];V.pg=.2+1.3*Math.exp(-Math.abs(a)*7);if(a>=0&&RG[0].to==null){RG.forEach((r,k)=>{r.to=Math.round(r.a/PI)*PI;r.g=1.6});puff([0,CY+1.9,.3],calm.matches?6:26,1.4)}}else if(u<11.4){V.num=1000;V.nv=0;if(BR.on){const k=clamp((u-8.7)/1.1);BR.p=[0,CY+1.6+4*k*k,.34-2*k];BR.M=M4.chain(M4.T(...BR.p),M4.Z(-PI/2*(1-Math.min(1,k*3))),M4.S(.34*(1-.6*k)));if(k>=1)BR.on=false}V.tr[2]=mix(V.tr[2],.35,dt*2);V.og=mix(V.og,.3,dt)}else{A.hu=0;V.tr=[-3.2,-3.2,0,0];V.pg=.2;V.ey=.35}}
// 光柱、吸进珠子的金光
function beams(dt){const b=A.bm,y=CY+MK.prl[1];if(b>.01){line([0,y-.05,0],.07,[0,34,-3],1.1,[1,.66,.26],.55*b,3,.75,1);line([0,y-.05,0],.028,[0,34,-3],.34,[1,.88,.60],1.3*b,3.4,.80,0);line([0,y,-.05],.012,[0,CY-1.5,-.05],.05,[1,.70,.30],.55*b,3.4,.2,0);lamp(0,[0,y+.5,.5],[1,.74,.38],2.4*Math.min(1,b),.24)}
 if(A.suck&&!calm.matches)for(let i=0;i<4;i++){const a=R(0,TAU),r=R(1.2,3.2),x=Math.cos(a)*r,z=Math.sin(a)*r*.6,yy=R(-2.2,1.6),t=R(.35,.6);emit({k:3,x,y:y+yy,z,vx:-x/t,vy:-yy/t,vz:-z/t,g:0,dr:0,s:R(.006,.014),c:[2.4,1.5,.55],a:.9,L:t,st:1.6,fi:.08,fo:.05,fl:-9})}}
// —— 每一格 ——
function sceneStep(dt){boardStep(dt);holdStep(dt);showStep(dt);farStep(dt);if(mode==='home')homeStep(dt);if(mode==='win'||mode==='over'&&S.g&&(S.g.n>1||Math.abs(off(S.g.ms[0]))<=20)||A.ex&&A.cam==='ex')goldRain(dt);beams(dt)}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520,TOUCH=matchMedia('(pointer:coarse)');
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),13);fit($('rsN'),18);for(const e of document.querySelectorAll('.pd b'))fit(e,11);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
// 987 → 9.87；差多少：早了 0.13 秒
const two=n=>CJK[n-1].replace(/^二$/,'两'),t2=c=>(c/100).toFixed(2),df=c=>t2(Math.abs(c-1000)),dl=c=>c===1000?'刚好十秒':(c<1000?'早了 ':'晚了 ')+df(c)+' 秒',HN=['第一批','第二批'];
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const hue=i=>'rgb('+PCOL[colP(i)].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
const PD=[];
const ui={
 hide(){for(const k of['stp','say','res'])$(k).className='';$('pads').replaceChildren();PD.length=0;delete B.dataset.x},
 // 分批
 join(p,w){const c=document.querySelector('.tms .t'+w);if(!c)return;const q=el('p');q.append(chip(p),el('b',null,nameOf(p)));c.append(q);measure()},
 drawn(){const p=$('panel');p.append(btn('第一批，准备','pri',endDraw));p.classList.remove('in');measure();fits()},
 // 每个人一颗宝石。横着的时候一半在左、一半在右，中间留给金兽。cold：刚打开就要揭晓，只看不按
 pads(cold){const g=S.g,c=crew(g),w=$('pads'),k=c.length<2?0:Math.ceil(c.length/2);w.replaceChildren();PD.length=0;w.dataset.k=c.length;c.forEach((p,i)=>{if(i===k)w.append(el('i'));const b=el('button','pd'),t=el('strong'),m=el('em');b.type='button';b.tabIndex=-1;b.style.setProperty('--c',hue(p));b.append(gemPic(colP(p)),el('b',null,g.n===1?cold?'你':'按住':nameOf(p)),t,m);w.append(b);PD.push({b,t,m})});if(cold){measure();fits();return}
  txt('hdN',g.n===1?'一个人玩':g.n>5?HN[g.h]:'数到十秒');txt('hdT',g.n===1&&S.best>=0?'最准一次，差 '+t2(S.best)+' 秒':g.n===1?'觉得刚好十秒，就放手':g.n>5&&g.h?'两批放在一起比':'最接近十秒的赢');
  txt('tpT',TOUCH.matches?(c.length>1?'每个人按住自己那颗，全部按好就开始':'按住宝石，就开始'):(c.length>1?'每个人按住一颗键：1\u00a0到\u00a0'+c.length:'按住空格键，就开始'));$('panel').replaceChildren();measure();fits();CM.cut=1},
 dn(i,v){const q=PD[i];if(q)q.b.classList.toggle('dn',!!v)},
 rdy(){txt('tpT','预备……')},
 say(t){const e=$('say');e.textContent=t;e.className='';void e.offsetWidth;e.className='on'},
 hold(){ui.say('跟着一起数')},
 cover(){ui.say('继续按住，心里数到十')},
 rel(i){const q=PD[i];if(!q)return;q.b.classList.remove('dn');q.b.classList.add('up');q.m.textContent='停';q.m.className='on'},
 wait(){$('say').className='';PD.forEach(q=>{q.b.classList.remove('dn','up');q.b.classList.add('wt');q.m.className='';if(S.g.n===1)txt(q.b.querySelector('b'),'你')});measure()},
 // 金乌停在谁那里：名字、早了还是晚了
 res(n){const e=$('res'),q=PD[n.i];txt('rsN',S.g.n===1?t2(n.cs)+' 秒':nameOf(n.p));txt('rsT',dl(n.cs));e.style.setProperty('--c',hue(n.p));const c=proj([0,CY,0]);e.style.top=((1-c[1])*100).toFixed(1)+'%';e.style.left=(c[0]*100).toFixed(1)+'%';e.className='';void e.offsetWidth;e.className='on';if(q){q.t.textContent=t2(n.cs);q.b.classList.remove('wt');q.b.classList.add('ok')}fits()},
 big(){$('res').className=''},
 next(){const p=$('panel');p.replaceChildren(btn('第二批，准备','pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 exact(p){B.dataset.x=1;stamp('fm','分秒不差',S.g.n===1?'10.00 秒':nameOf(p),S.g.n===1?'一点都没差！':'刚好 10.00 秒，一点都没差！','w')},
 unstamp(){$('stp').className='';delete B.dataset.x},
 far(p){const c=cs(S.g.ms[p]);stamp('cy','差最远',nameOf(p),t2(c)+' 秒，'+dl(c),'l')},
 win(p,k){const g=S.g,c=cs(g.ms[p]),one=g.n===1;stamp(k?'sz':one?'zz':'zj',k?'神准':one?'真准':'最准',one?t2(c)+' 秒':nameOf(p),(one?'':t2(c)+' 秒，')+'只差 '+df(c)+' 秒','w')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(chip(i),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人玩':S.n>5?two(S.n)+'个人，分两批':two(S.n)+'个人，开始';measure()};
  ld.append(...['一起按住，','看着数字走三秒，','金兽一口咬住！','心里接着数，','觉得十秒就放手。','最接近的赢。'].map(t=>el('span','nb',t)));
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){const d=el('div','tms');for(const w of[0,1]){const c=el('div','t'+w);c.append(el('h3',null,HN[w]));d.append(c)}p.append(d)},
 over(p){const g=S.g,c=i=>cs(g.ms[i]);if(g.n===1)p.append(head(t2(c(0))+' 秒',dl(c(0))),el('p','bst',(g.nw?'这是最准的一次！':'最准的一次，差 '+t2(S.best)+' 秒')+(S.rn>1?'，连续 '+S.rn+' 次差不到 0.2 秒':'')));else{const l=el('div','lst'),w=g.rk[0],z=g.rk[g.n-1];g.rk.forEach(i=>{const q=el('p',i===w?'wn':i===z?'hi':'');q.append(chip(i),el('b',null,nameOf(i)),el('i',null,i===w?'最准':i===z?'差最远':''),el('span',null,c(i)===1000?'刚好':(c(i)<1000?'早 ':'晚 ')+df(c(i))),el('strong',null,t2(c(i))));l.append(q)});l.onscroll=()=>more(l);p.append(head(nameOf(w)+(c(w)===1000?' 分秒不差':Math.abs(c(w)-1000)<=5?' 神准':' 最准'),t2(c(w))+' 秒'+(c(w)===1000?'':'，只差 '+df(c(w))+' 秒')),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚最准最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn(g.n===1?'再来一次':'再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();mood(1,1.05,1);setRings([0,1,2,3,4]);slow(.14);A.hu=0}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure()}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),2300)}
// —— 镜头 ——
const BX=[0,0,1,1],PLAY=['board','hold'],PADS=['board','hold','show'];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
// 盖章在下面的时候，字从哪里开始
const stT=()=>{const h=innerHeight;return Math.min(h*.72,h*.97-IN[2]-(h<641?88:102)-Math.min(140,h*.16)-6)};
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0,lw=low();BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];
 if(PADS.includes(mode)){const q=$('pads').getBoundingClientRect(),y=q.height?q.top:h-(lw?100:130);B.style.setProperty('--pt',Math.round(h-y)+'px');BX[1]=IN[0]+(lw?6:wide()?18:mode==='board'?66:14);BX[3]=wide()?h-(lw?2:14)-IN[2]:y-(mode==='show'?12:h<641?40:50)}else if(mode==='far'){BX[1]=h*(lw?.06:.27);BX[3]=h*(lw?.98:.92);if(wide())BX[0]=w*.36}else if(mode==='win'){BX[1]=h*.02;BX[3]=stT();if(wide()){BX[0]=w*.36;BX[3]=h*.97}}else if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 整座浑天仪（连金兽）要全部看得到：左右 HX，最高 HY
const HX=1.72,HY=5.40;
function shotOf(){const H=G.ch,t=V.t,q=calm.matches?0:1,tall=G.cw<H,bx=(a=4,c=2)=>[BX[0]+a,BX[1]+c,BX[2]-a,BX[3]-c],sw=(a,f,s=0)=>a*q*Math.sin(t*f+s),all=(y0=0,y1=HY,x=HX)=>[[-x,y0,.4],[x,y0,.4],[-x,CY,0],[x,CY,0],[0,y1,0]];
 if(A.cam==='ex'&&A.ex)return fitCam({el:-.07,az:sw(.05,.3),tgt:[0,4.2,0],fov:tall?1.0:.92,pts:[[-1.95,.2,.4],[1.95,.2,.4],[0,8.4,0]],box:[4,6,G.cw-4,wide()?H*.98:stT()+H*.02]});
 if(PADS.includes(mode)){const k=A.push*.045+(A.cam==='ex'?.05:0);return fitCam({el:.045+sw(.008,.31)-.02*A.push,az:sw(.030,.23),tgt:[0,2.7,0],fov:tall?.74:.66,pts:all(.10+k*2,HY-k*2.4,(mode==='show'?2.17:HX)*(1-k)),box:bx(4,2)})}
 if(mode==='far')return fitCam({el:.24+sw(.01,.4),az:.05+sw(.05,.31),tgt:[0,.8,2.1],fov:tall?.86:.70,pts:[[-1.42,0,2.7],[1.42,0,2.7],[0,0,3.85],[0,2.7,.6]],box:bx(6,2)});
 if(mode==='win')return fitCam({el:.0+sw(.010,.4),az:sw(.07,.27),tgt:[0,3.0,0],fov:tall?.86:.76,pts:all(.05,6.3,HX),box:bx(2,4)});
 if(mode==='over')return fitCam({el:.05+sw(.012,.3),az:sw(.09,.21),tgt:[0,2.7,0],fov:tall?.70:.66,pts:all(.0,HY),box:bx(6,2)});
 return fitCam({el:.06+sw(.012,.27),az:sw(.08,.19),tgt:[0,2.7,0],fov:tall?.72:.70,pts:all(.0,HY),box:bx(6,2)})}
function camera(dt){const T=A.cam==='ex'?A.ex?.34:.5:mode==='far'?.40:mode==='win'?.55:mode==='show'?.45:.5,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:T,dt);A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if((mode==='win'||mode==='far')&&!busy)A.wt+=dt;V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;sceneStep(dt);stepG(dt);stepP(dt);camera(dt)}
// 现在是第几毫秒：真的玩照这一格开始画的时间，测试照自己拨的钟
let last=0,hk='',fake=false;const clk=()=>fake?NOW:last;
const CALM=['home','draw','board','over'];
function hudStep(){if(mode==='board'){const k='b'+(RC.al*40|0);if(k!==hk){hk=k;$('pads').style.setProperty('--h',clamp(RC.al/GOT).toFixed(2))}}}
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();hudStep();pace(raw)}}
// —— 手指：一个人一颗；照手指碰到、离开画面的那一刻算 ——
const atOf=e=>{if(fake)return NOW;const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<1500?t:n},FG=new Map();
const padAt=(x,y)=>{if(!PD.length)return-1;const r=$('pads').getBoundingClientRect();if(y<r.top-innerHeight*.10)return-1;let b=-1,m=1e9;PD.forEach((q,i)=>{const z=q.b.getBoundingClientRect(),d=Math.abs(x-(z.left+z.width/2));if(d<m){m=d;b=i}});return wide()&&m>150?-1:b};
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;if(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.panel a'))return;
 if(PLAY.includes(mode)){const i=padAt(e.clientX,e.clientY);if(i>=0){if(e.cancelable)e.preventDefault();try{e.target.releasePointerCapture&&e.target.hasPointerCapture(e.pointerId)&&e.target.releasePointerCapture(e.pointerId)}catch(z){}FG.set(e.pointerId,i);press(i,1,atOf(e))}return}
 if(e.target!==cv||busy)return;if(mode==='win'&&A.wt>.5)toList();else if(mode==='far'&&A.wt>.3)afterFar()});
const lift=(id,at)=>{if(!FG.has(id))return;const i=FG.get(id);FG.delete(id);if(![...FG.values()].includes(i))press(i,0,at)};
addEventListener('pointerup',e=>lift(e.pointerId,atOf(e)));
// 手指太多，手机会把全部手指都取消：不算放手，这一批重来
addEventListener('pointercancel',e=>{const i=FG.get(e.pointerId),n=FG.size;if(mode==='hold'&&RC.on&&i>=0&&RC.up[i]<0){FG.clear();abort(n>=5?'手指太多了，手掌不要碰到画面':'画面被打断了，这一批重来');return}lift(e.pointerId,atOf(e))});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||PLAY.includes(mode)&&!(e.target.closest&&e.target.closest('.top button,.top a,.panel button,.sheet'))||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof MSnd!=='undefined'?new MSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;A.lk=NOW+350;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();if(!busy)goHome(true)};
const KEYS={Digit1:0,Digit2:1,Digit3:2,Digit4:3,Digit5:4,Numpad1:0,Numpad2:1,Numpad3:2,Numpad4:3,Numpad5:4,Space:0};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||!(e.code in KEYS)||e.target.tagName==='INPUT')return;if(PLAY.includes(mode)){const i=KEYS[e.code];if(i<PD.length){e.preventDefault();if(e.repeat)return;audioOn();press(i,1,atOf(e))}}});
addEventListener('keyup',e=>{if(e.code in KEYS&&PLAY.includes(mode)){e.preventDefault();press(KEYS[e.code],0,atOf(e))}});
const gone=t=>{FG.clear();if(mode==='hold'&&RC.on)abort(t);else if(mode==='board')RC.dn.forEach((v,i)=>v&&press(i,0,0))};
addEventListener('blur',()=>gone('刚才离开了画面，这一批重来'));
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：按到一半的那一批重来
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){save();gone('刚才切出去了，这一批重来')}});
function warm(){fresh();mode='win';setRings([0,1,2,3,4]);RG.forEach(r=>{r.g=1});JW.o=.6;V.num=512;V.nv=900;V.tr=[-2,2,1,1];V.pg=1;V.og=1;V.cs=.5;V.st=V.fst=.5;BR.on=true;crowAt(.4);PN.push({th:.3,c:2,g:1,g0:1,s:1,z:1,d:0,p:0});FR.on=true;FR.k=1;FR.M=M4.T(0,1.3,2.5);V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];A.bm=.5;beams(0);lamp(0,[0,2,1],[1,1,1],.1);for(let j=0;j<6;j++)emit({k:j,x:0,y:1,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});measure();camTo(shotOf(),0);stepG(.02);draw();draw();gemPic(1);fresh();A.bm=0;mode='boot';CM.k=null}
const PIC=[];
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['zj','sz','cy','fm','zz']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 {const t=$('stp'),q=$('say'),r=$('res'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});pic(t.firstElementChild,'zj','');t.className='on w';q.textContent='继续按住，心里数到十';q.className=r.className='on';const d=el('div','acts');d.append(btn('换人数','',()=>{}));p.append(btn('再来一局','pri',()=>{}),d);await fr();await fr();t.className=q.className=r.className='';p.replaceChildren()}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
