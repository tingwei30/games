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
// ===== 画面：石桌、两只臂甲、火盆的光、碎石、金缮的裂缝 =====
// 坐标：x 向右，y 向上（乙那边），z 向镜头。桌面 z=0。甲在下面（−y），乙在上面（+y）。绕 z 转 180 度，两边一样。
const TW=2.6,TH=3.9,TD=.42,AX=.20,PIN0=1.466;      // 桌子半宽、半长、厚度；转轴的高度；还没有模型档时的压倒角度
// —— 四周的光：镜头那个方向是暗的，左右两条长长的柔光，前后两道细的，四个火盆 ——
const ENV=`
uniform float uAmb;uniform vec4 uEn;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.5*g.x*g.x)*(1.-.6*g.y*g.y);}
vec3 env(vec3 d,float f){vec3 L=mix(vec3(.030,.0145,.0065),vec3(.020,.019,.021),smoothstep(-.5,.7,d.z));
 L+=vec3(1.,.90,.74)*2.35*bx(d,normalize(vec3(-.66,.10,.75)),vec3(0.,1.,0.),vec2(.86,.17),.08+f);
 L+=vec3(1.,.90,.74)*2.35*bx(d,normalize(vec3(.66,-.10,.75)),vec3(0.,1.,0.),vec2(.86,.17),.08+f);
 L+=vec3(1.,.80,.54)*1.10*bx(d,normalize(vec3(.05,.62,.78)),vec3(1.,0.,0.),vec2(.42,.050),.06+f);
 L+=vec3(1.,.80,.54)*1.10*bx(d,normalize(vec3(-.05,-.62,.78)),vec3(1.,0.,0.),vec2(.42,.050),.06+f);
 vec3 fr=vec3(1.,.63,.29)*1.45;
 L+=fr*uEn.x*bx(d,normalize(vec3(-.95,.36,.22)),vec3(0.,0.,1.),vec2(.30,.24),.24+f);
 L+=fr*uEn.x*bx(d,normalize(vec3(.95,-.36,.22)),vec3(0.,0.,1.),vec2(.30,.24),.24+f);
 L+=vec3(.60,.58,.60)*.26*bx(d,normalize(vec3(.90,.60,.16)),vec3(0.,0.,1.),vec2(.30,.40),.24+f);
 L+=vec3(.60,.58,.60)*.26*bx(d,normalize(vec3(-.90,-.60,.16)),vec3(0.,0.,1.),vec2(.30,.40),.24+f);
 // 桌面底下冒出来的光（石桌裂开以后）
 if(uEn.y>.001&&d.z<.15){vec2 q=d.xy/max(-d.z,.24)*1.05;float c=min(abs(sin(q.x*2.1+1.3*sin(q.y*1.7)+.4)),abs(sin(q.y*2.4+1.1*sin(q.x*1.9+.7)))),k=smoothstep(.34+f*.9,0.,c);L+=mix(vec3(1.,.60,.21),vec3(.22,1.,.52),uEn.w)*uEn.y*smoothstep(.15,-.6,d.z)*(.22+1.9*k*k);}
 return L*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),44.);}`;
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.002||s.y<.002||s.x>.998||s.y>.998)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}`;
// —— 臂甲 ——
const VA=HEAD+`in vec3 aP;in vec2 aN;in vec4 aC;in vec4 aD;uniform mat4 uVP,uM,uMh,uSM;uniform vec3 uB0,uB1;uniform float uMir;
out vec3 vL,vW,vN,vS;out vec4 vC;
void main(){vec3 p=mix(uB0,uB1,aP);vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);n=normalize(n);vL=p;
 float h=smoothstep(0.,1.,aD.x);vec4 w=mix(uM*vec4(p,1.),uMh*vec4(p,1.),h);vN=mix(mat3(uM)*n,mat3(uMh)*n,h);if(uMir>.5){w.z=-w.z;vN.z=-vN.z;}
 vW=w.xyz;vC=vec4(aC.x,aC.y*2.-1.004,aD.y,h);vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FA=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;
uniform vec3 uCam,uKey,uKeyC,uHit;uniform vec4 uHeat;uniform sampler2D uNz;uniform float uMat,uSide,uDim,uMir,uT,uGrey;
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
void main(){if(uMir>.5&&vW.z>-.004)discard;vec3 N=normalize(vN),V=normalize(uCam-vW);float ao=vC.x*vC.x*.4+vC.x*.6,cv=vC.y,thin=vC.z;
 vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 q1=tri(vL*1.7,aw)-.5,q2=tri(vL*6.1+.37,aw)-.5;
 float m=uMat,heat=uHeat.x,kick=uHeat.y;vec3 alb=vec3(0.),F0=vec3(.045),em=vec3(0.);float ro=.3,met=0.,bump=.02,clear=0.;
 float gr=smoothstep(-.02,-.42,cv),ed=smoothstep(.04,.5,cv);
 if(m<1.5){met=1.;bool br=m<.5;vec3 g=br?vec3(1.,.715,.30):vec3(.80,.43,.155);bump=br?.022:.032;ro=(br?.235:.36)+q1.z*.10;
  F0=g*mix(1.,.13,gr);F0=mix(F0,F0*vec3(.70,.52,.40),gr);F0=mix(F0,vec3(1.,.82,.46),ed*.6);ro=mix(ro,.55,gr);ro=mix(ro,.15,ed*.7);
  em=vec3(1.,.23,.028)*heat*smoothstep(-.10,-.62,cv)*(1.7+1.2*kick)*(uSide<.5?1.:.0)*smoothstep(1.,.35,vC.x+.15);}
 else if(m<2.5){float c=smoothstep(.36,.66,texture(uNz,vL.xy*.55+vL.zz*.31).w),c2=texture(uNz,vL.yz*1.3+vL.xx*.4).w;
  alb=mix(vec3(.0015,.034,.014),vec3(.007,.115,.045),c);alb=mix(alb,vec3(.060,.250,.125),smoothstep(.62,.82,c2)*.38);alb*=mix(1.,.24,gr);alb=mix(alb,vec3(.075,.330,.170),ed*.30);
  F0=vec3(.062);ro=mix(.19,.5,gr);ro=mix(ro,.11,ed*.6);bump=.010;clear=1.;
  if(uGrey>.5){float s=dot(q2,vec3(.5))+.5*q1.x;alb=vec3(.115,.108,.098)*(.75+.9*s+.5*c)*mix(1.,.4,gr)+ed*.05;F0=vec3(.035);ro=.62;bump=.12;clear=0.;}
  else em=vec3(.055,.80,.32)*heat*(.06+.50*c*c+.16*thin)*mix(.5,1.,ao)*(.55+.45*kick)*.46;}
 else if(m<3.5){float g=texture(uNz,(aw.x>aw.y&&aw.x>aw.z?vL.yz:aw.y>aw.z?vL.zx:vL.xy)*13.).x-.5;alb=vec3(.021,.0165,.0135)*(1.+.7*q1.x)*mix(1.,.35,gr);alb=mix(alb,vec3(.060,.045,.034),ed*.6);F0=vec3(.042);ro=.50+g*.22;bump=.11;N=normalize(N+vec3(g,-g,g)*.10);}
 else{alb=uSide<.5?vec3(.24,.028,.010):vec3(.010,.20,.085);F0=vec3(.07);ro=.07;bump=0.;clear=1.;em=(uSide<.5?vec3(1.,.30,.055):vec3(.10,1.,.42))*(.16+2.1*heat+2.6*kick)*pow(max(dot(N,V),0.),1.6);}
 {vec3 dx=dFdx(N),dy=dFdy(N);float kr=min(.55*(dot(dx,dx)+dot(dy,dy)),.20);ro=pow(ro*ro*ro*ro+kr,.25);}
 N=normalize(N+(q1*.6+q2*.75)*bump*2.);
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(vS,.0016+.0040*(1.-max(dot(normalize(vN),uKey),0.)),1.);vec3 Rf=reflect(-V,N),H=normalize(V+uKey);
 float fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*fr;float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);
 float dn=smoothstep(.9,.05,vW.z)*.45;so*=1.-dn*smoothstep(.2,-.6,Rf.z);
 vec3 col=F*env(Rf,ro*.60)*so*(m>1.5?.75:1.);
 vec3 irr=mix(vec3(.050,.024,.011),vec3(.118,.100,.082),N.z*.5+.5)*ao*uAmb+mix(vec3(1.,.5,.15),vec3(.25,1.,.5),uEn.w)*uEn.y*max(-N.z*.6+.4,0.)*.16*ao;col+=alb*irr*3.1;
 col+=uKeyC*nl*sh*(alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(ao,1.,.5);
 if(clear>.5&&m<2.5){float w=pow(clamp(dot(N,uKey)*.5+.5,0.,1.),1.5);float tk=thin*thin*.34+.05;col+=vec3(.010,.235,.092)*tk*w*mix(sh,1.,.45)*uKeyC*.62*mix(.40,1.,ao)*mix(.45,1.35,pow(1.-nv,1.4));col+=vec3(.010,.135,.055)*pow(1.-nv,2.0)*ao*uAmb*1.2;}
 // 手指点下去那一下：从桌面弹上来的火星光
 {vec3 d=uHit-vW;float r2=dot(d,d)+.05;vec3 l=d*inversesqrt(r2);col+=(uSide<.5?vec3(1.,.52,.16):vec3(.35,1.,.58))*uHeat.z/(r2*(1.+r2))*(max(dot(N,l),0.)*(met>.5?F0*.45:alb*1.4)+F0*pow(max(dot(N,normalize(V+l)),0.),24.)*1.1)*ao;}
 col+=em;
 // 前臂越往后越沉进黑里
 float ed2=smoothstep(1.55,2.50,abs(vL.y));col*=1.-.80*ed2;
 o=vec4(col*uDim,uMir>.5?1.:0.);}`;
const VSH=HEAD+`in vec3 aP;in vec4 aD;uniform mat4 uVP,uM,uMh;uniform vec3 uB0,uB1;void main(){vec3 p=mix(uB0,uB1,aP);gl_Position=uVP*mix(uM*vec4(p,1.),uMh*vec4(p,1.),smoothstep(0.,1.,aD.x));}`,FS0=HEAD+`void main(){}`;
// —— 石头：开机时烤一张。RGB 颜色，A 高低 ——
const FST=HEAD+NOI+`in vec2 u;out vec4 o;
float rd(vec2 p){float a=.5,s=0.,w=1.;for(int i=0;i<6;i++){float n=1.-abs(vn(p)*2.-1.);n*=n;s+=n*a*w;w=clamp(n*1.6,0.,1.);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.52;}return s;}
void main(){vec2 p=(u-.5)*vec2(${(TW*2).toFixed(2)},${(TH*2).toFixed(2)});vec2 w=vec2(fbm(p*1.1+3.),fbm(p*1.1+9.))-.5;vec2 q=p+w*.9;
 float c=fbm(q*1.6+20.),f=fbm(q*7.+4.),g=fbm(q*26.);
 vec3 a=mix(vec3(.0105,.0100,.0105),vec3(.030,.028,.028),smoothstep(.34,.70,c));a*=.72+.62*f;a+=vec3(.020,.018,.017)*smoothstep(.60,.80,g)*.5;
 float v=rd(q*.62+31.),v2=rd(q*1.7+5.),v3=rd(q*4.1+15.);
 a+=vec3(.30,.255,.19)*pow(smoothstep(.70,1.05,v),2.4)*(.35+.65*f);a+=vec3(.16,.115,.055)*pow(smoothstep(.74,1.05,v2),3.)*.8;a+=vec3(.08,.07,.06)*pow(smoothstep(.76,1.06,v3),3.)*.5;
 float s=step(.9965,h21(floor(p*150.)));a+=s*vec3(.09,.065,.03);
 o=vec4(sqrt(clamp(a,0.,1.)),clamp(.5+.5*(f-.5)+.25*(g-.5)-.3*pow(smoothstep(.72,1.05,v),2.),0.,1.));}`;
// 桌面的样子（整块的、裂开的共用）：p 桌子上的位置
const TOP=`uniform sampler2D uStn,uNz,uSeam;uniform float uT;uniform vec4 uTp[14];uniform vec4 uPad,uHeat2;uniform vec4 uCap[4];uniform vec4 uHnd;
float dRing(vec2 p,float r,float w){return abs(length(p)-r)-w;}
// 嵌进石头里的金线：圆环、刻度、两边的回纹框。小于 0 是金
float inl(vec2 p,out float jade){jade=0.;float d=1e3;float r=length(p),a=atan(p.y,p.x);
 d=min(d,dRing(p,.74,.0085));d=min(d,dRing(p,.80,.0035));
 {float n=36.,k=(floor(a/6.28319*n)+.5)/n*6.28319;vec2 q=mat2(cos(k),-sin(k),sin(k),cos(k))*p;float big=step(.5,mod(floor(a/6.28319*n),3.));vec2 e=abs(q-vec2(.865,0.))-vec2(mix(.040,.020,big),.0032);d=min(d,length(max(e,0.))+min(max(e.x,e.y),0.));}
 for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 q=p-vec2(s*.94,0.);float l=length(q);d=min(d,dRing(q,.335,.011));d=min(d,dRing(q,.292,.0035));
  float an=atan(q.y,q.x),n=24.,k=(floor(an/6.28319*n)+.5)/n*6.28319;vec2 z=mat2(cos(k),-sin(k),sin(k),cos(k))*q;vec2 e=abs(z-vec2(.2625,0.))-vec2(.0125,.0085);d=min(d,length(max(e,0.))+min(max(e.x,e.y),0.));
  d=min(d,dRing(q,.232,.0045));if(l<.224)jade=s;}
 for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 q=p-vec2(0.,s*2.05);d=min(d,dRing(q,.50,.009));d=min(d,dRing(q,.545,.0035));}
 // 外框（大屏幕才看得到）
 {vec2 b=vec2(1.72,2.98);vec2 q=abs(p)-b;float f=length(max(q,0.))+min(max(q.x,q.y),0.);d=min(d,abs(f)-.012);d=min(d,abs(f+.05)-.004);d=min(d,abs(f+.20)-.004);
  if(f>-.19&&f<-.055){vec2 t=(abs(p.x)/b.x>abs(p.y)/b.y)?vec2(p.y,-f-.05):vec2(p.x,-f-.05);t.x=mod(t.x+.075,.15)-.075;t/=.15;vec2 g=abs(t-vec2(0.,.45));float sq=max(g.x,g.y);d=min(d,(abs(sq-.36)-.032)*.15);d=min(d,max(abs(sq-.16)-.032,-(t.x+.02))*.15);}}
 return d;}
struct Sf{vec3 alb,F0,em,n;float ro;};
Sf top(vec2 p,float px){Sf s;vec2 uv=p/vec2(${(TW*2).toFixed(2)},${(TH*2).toFixed(2)})+.5;vec4 t=texture(uStn,uv);vec3 nz=texture(uNz,p*.9).xyz-.5,n2=texture(uNz,p*4.3+.3).xyz-.5;
 s.alb=t.rgb*t.rgb*(1.+.5*n2.x);s.F0=vec3(.046);s.ro=.115+.10*(t.a-.4)+.06*nz.z;s.em=vec3(0.);
 vec2 hx=vec2(.004,0.);float h0=t.a,h1=texture(uStn,uv+hx.xy/vec2(5.2,7.8)*1.).a,h2=texture(uStn,uv+hx.yx/vec2(5.2,7.8)*1.).a;vec2 b=vec2(h0-h1,h0-h2)*.10+nz.xy*.012+n2.xy*.010;
 float j;float d=inl(p,j);vec2 dg=vec2(dFdx(d),dFdy(d));float aa=max(length(dg),1e-4);float g=smoothstep(.75,-.75,d/aa),gv=smoothstep(.014,.0,abs(d+.0005))*smoothstep(-.5,.5,d/aa+.6);
 if(j!=0.){float l=length(p-vec2(j*.94,0.));float c=texture(uNz,p*1.7).w;if(j<0.){float fl=smoothstep(.56,.70,texture(uNz,p*7.).w+.10*n2.y);s.alb=mix(vec3(.040,.0055,.0040),vec3(.10,.018,.008),c);s.F0=mix(vec3(.05),vec3(.95,.62,.22),fl);s.ro=mix(.10,.34,fl);}
  else{s.alb=mix(vec3(.004,.040,.018),vec3(.022,.150,.070),smoothstep(.35,.7,c));s.F0=vec3(.06);s.ro=.10;}
  s.em+=(j<0.?vec3(1.,.42,.09):vec3(.12,1.,.45))*(j<0.?uPad.x:uPad.y)*(.30+.9*smoothstep(.224,.0,l))*.55;}
 // 金线：比石头低一点点，边上吃到光
 vec3 gm=vec3(1.,.70,.30)*(.72+.5*nz.x);s.alb=mix(s.alb,vec3(0.),g);s.F0=mix(s.F0,gm,g);s.ro=mix(s.ro,.27+.12*nz.y,g);s.alb*=1.-.75*gv*(1.-g);
 // 补过的裂缝：金缮
 vec4 sm=texture(uSeam,uv);float fw=min(fwidth(sm.r)*.8,.24),k=smoothstep(.30-fw,.62+fw,sm.r);if(k>0.){vec2 sg=vec2(texture(uSeam,uv+vec2(.0011,0.)).r-texture(uSeam,uv-vec2(.0011,0.)).r,texture(uSeam,uv+vec2(0.,.00074)).r-texture(uSeam,uv-vec2(0.,.00074)).r);b-=sg*.85;s.alb=mix(s.alb,vec3(0.),k);s.F0=mix(s.F0,vec3(1.,.73,.33)*(.85+.4*n2.z),k);s.ro=mix(s.ro,.24,k);s.em+=vec3(1.,.50,.12)*uHeat2.w*k*1.6;}
 // 每点一下，石头里亮起一圈
 for(int i=0;i<14;i++){float a=uTp[i].z;if(a>.55)continue;vec2 q=p-uTp[i].xy;float r=length(q),R=.05+.62*(1.-exp(-a*5.5)),w=.020+.05*a;float e=(exp(-(r-R)*(r-R)/(w*w))*exp(-a*9.)*1.15*(.25+1.5*t.a*t.a)+exp(-r*r*34.)*exp(-a*13.)*1.3)*(.45+.9*(n2.x+.5));s.em+=(uTp[i].w<.5?vec3(1.,.47,.11):vec3(.14,1.,.47))*e*(.22+s.alb*9.+s.F0*.35);b+=normalize(q+1e-4)*e*.05;}
 s.n=vec3(-b,1.);return s;}
// 手臂挡住四周的光：两只前臂、中间那一团
float occ(vec3 w){float o=1.;for(int i=0;i<2;i++){vec3 a=uCap[i*2].xyz,b=uCap[i*2+1].xyz;float ra=uCap[i*2].w,rb=uCap[i*2+1].w;vec3 ba=b-a,pa=w-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);vec3 d=pa-ba*h;float r=mix(ra,rb,h),l2=dot(d,d);float c=clamp(-d.z/sqrt(l2)*.75+.25,0.,1.);o*=1.-.90*clamp(r*r/l2,0.,1.)*c;}
 vec3 d=w-uHnd.xyz;float l2=dot(d,d);o*=1.-.85*clamp(uHnd.w*uHnd.w/l2,0.,1.)*clamp(-d.z/sqrt(l2)*.8+.2,0.,1.);return o;}`;
const LIT=`float edge(vec2 p){vec2 q=abs(p)/vec2(${TW.toFixed(2)},${TH.toFixed(2)});q*=q;return smoothstep(1.0,.10,dot(q,q))*smoothstep(1.,.93,max(q.x,q.y));}
float pool(vec3 w){vec2 p=w.xy*vec2(1.,.74);return mix(.30,1.,smoothstep(2.9,.35,length(p)));}
uniform vec3 uCam,uKey,uKeyC;uniform float uDim;uniform sampler2D uRef;uniform vec2 uRes;uniform float uRk;
vec3 light(Sf s,vec3 N,vec3 w,vec3 S,float oc){vec3 V=normalize(uCam-w);float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.12),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(S,.0022,2.)*pool(w);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 vec3 e=min(env(R,ro*.62+.10),vec3(1.1));if(uRk>0.){vec2 q=gl_FragCoord.xy/uRes+N.xy*vec2(.16,-.0)+vec2(0.,N.y*.16);vec4 r=texture(uRef,q)*.4+(texture(uRef,q+vec2(ro*.030,ro*.012))+texture(uRef,q-vec2(ro*.030,ro*.012))+texture(uRef,q+vec2(-ro*.012,ro*.022))+texture(uRef,q-vec2(-ro*.012,ro*.022)))*.15;e=mix(e*mix(1.,oc,.6),r.rgb*1.35,r.a*uRk);}else e*=mix(1.,oc,.8);
 vec3 c=F*e;c+=s.alb*(vec3(.118,.100,.082)*uAmb*oc*3.1+uKeyC*nl*sh*.32*mix(oc,1.,.4));c+=uKeyC*nl*sh*F*min(ggx(max(dot(N,H),0.),max(ro,.30)),3.2)*.16/(nv*.75+.25);return c+s.em;}`;
const VT=HEAD+`in vec3 aP;uniform mat4 uVP,uSM;out vec3 vW,vS;void main(){vW=aP;vec4 s=uSM*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
const FT=HEAD+ENV+SHD+TOP+LIT+`in vec3 vW,vS;out vec4 o;void main(){Sf s=top(vW.xy,1.);vec3 N=normalize(s.n);vec3 c=light(s,N,vW,vS,occ(vW));
 // 桌子边上暗下去
 c*=edge(vW.xy);o=vec4(c*uDim,1.);}`;
// —— 裂开的桌子：每一块的动作放在一张小图里 ——
const VK=HEAD+`in vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP,uSM;uniform sampler2D uFr;out vec3 vL,vW,vS,vN;out vec4 vC;flat out vec4 vQ;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){int i=int(aC.x);vec4 a=texelFetch(uFr,ivec2(i,0),0),q=texelFetch(uFr,ivec2(i,1),0),c=texelFetch(uFr,ivec2(i,2),0);vec3 p=rot(q,aP-c.xyz)+c.xyz+a.xyz;vL=aP;vW=p;vN=aN;vC=vec4(aC.yzw,a.w);vQ=q;vec4 s=uSM*vec4(p,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(p,1.);}`;
const FK=HEAD+ENV+SHD+TOP+LIT+`in vec3 vL,vW,vS,vN;in vec4 vC;flat in vec4 vQ;out vec4 o;uniform vec4 uGl;uniform vec3 uGc;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 N;Sf s;float oc=occ(vW);
 if(vC.y<.5){s=top(vL.xy,1.);N=s.n;
  // 砸过以后铺了一层石粉：不再像镜子，有颗粒；越靠近砸下去的地方越厚
  {vec2 q=vL.xy-uGl.yz;vec3 g1=texture(uNz,mat2(.83,.56,-.56,.83)*vL.xy*2.7+.1).xyz-.5,g2=texture(uNz,mat2(.36,-.93,.93,.36)*vL.xy*6.3+.6).xyz-.5;float du=texture(uNz,vL.xy*.55+.2).w*.50+texture(uNz,vL.xy*2.3).x*.32+.18+g1.z*.35;du=(.30+.70*smoothstep(.42,.86,du+.26*exp(-dot(q,q)*.6)))*uGl.w;
   s.alb=s.alb*(1.-.35*du)+vec3(.047,.041,.034)*du*(.75+1.1*g1.x+1.2*g2.y);s.F0*=1.-.78*du;s.ro=mix(s.ro,.66,min(1.,du*1.25));N=normalize(N+vec3(g1.xy*.34+g2.xy*.30,0.)*du);}
  // 断口的边：崩掉一点点，吃到光；露出来的石头颜色比较浅
  float n=texture(uNz,vL.xy*3.1).x*.6+texture(uNz,vL.xy*9.7).y*.4,e=vC.x-(.004+.022*n*n);float k=smoothstep(.004,-.004,e)*step(.001,vC.w);if(k>0.){N=normalize(mix(N,vN*vec3(1.,1.,0.)+vec3((n-.5)*.8,(texture(uNz,vL.xy*8.).y-.5)*1.2,.55),k));s.alb=mix(s.alb,vec3(.085,.078,.070)*(.6+.9*n),k);s.F0=mix(s.F0,vec3(.04),k);s.ro=mix(s.ro,.62,k);}}
 else{vec2 q=vec2(abs(vN.x)>abs(vN.y)?vL.y:vL.x,vL.z);vec3 a=texture(uNz,q*1.9).xyz-.5,b=texture(uNz,q*7.+.4).xyz-.5;N=normalize(vN+vec3(a.x*.9+b.x*.6,a.y*.9+b.y*.6,a.z*.8+.10));s.alb=vec3(.060,.055,.050)*(1.+1.3*a.x+1.1*b.y);s.F0=vec3(.04);s.ro=.66;
  float dz=clamp(-vL.z/${TD.toFixed(2)},0.,1.);s.em=mix(vec3(1.,.21,.030),uGc,smoothstep(.35,1.,dz)*.6)*uGl.x*(pow(dz,1.9)*(1.0+1.7*a.y+1.1*b.x)*(.45+.9*exp(-dot(vL.xy-uGl.yz,vL.xy-uGl.yz)*.9))+.030);oc*=mix(1.,.25,dz);}
 N=normalize(rot(vQ,normalize(N)));vec3 c=light(s,N,vW,vS,oc);
 // 裂缝边上的石头被底下的光照到
 if(vC.y<.5)c+=uGc*(uGl.x*exp(-vC.x*26.)*.16*(s.alb*6.+.02)*vC.w+3.2*exp(-vC.x*vC.x*2600.)*vC.w*(1.-vC.w)*4.);
 c*=edge(vL.xy);o=vec4(c*uDim,1.);}`;
const VKS=HEAD+`in vec3 aP;in vec4 aC;uniform mat4 uVP;uniform sampler2D uFr;vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){int i=int(aC.x);vec4 a=texelFetch(uFr,ivec2(i,0),0),q=texelFetch(uFr,ivec2(i,1),0),c=texelFetch(uFr,ivec2(i,2),0);gl_Position=uVP*vec4(rot(q,aP-c.xyz)+c.xyz+a.xyz,1.);}`;
// 桌子底下：烧红的光（甲赢是金色，乙赢是玉色）
const FU=HEAD+NOI+`in vec3 vW,vS;out vec4 o;uniform vec4 uGl;uniform vec3 uGc;uniform float uT,uDim;void main(){vec2 p=vW.xy-uGl.yz;float f=fbm(vW.xy*2.4+vec2(uT*.22,-uT*.16)),g=fbm(vW.xy*6.+uT*.3);float r=length(p);float h=(.10+1.5*pow(f,1.8)+.7*g*g)*(.34+1.9*exp(-r*r*2.2)+.5*exp(-r*.9));vec3 c=mix(vec3(.62,.085,.012),mix(vec3(1.35,.42,.070),uGc*1.75,smoothstep(.75,2.1,h)),smoothstep(.06,.80,h))*h;o=vec4(c*uGl.x*uDim,1.);}`;
// —— 飞起来的石块 ——
const VR=HEAD+`in vec3 aP;in vec3 aN;in vec4 aD,aE,aF;uniform mat4 uVP,uSM;out vec3 vL,vW,vN,vS;out vec2 vK;vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 s=aD.w*vec3(1.,aF.x,aF.y);vec3 p=rot(aE,aP*s)+aD.xyz;vL=aP*aD.w*3.+aF.z*7.;vN=rot(aE,normalize(aN/vec3(1.,aF.x,aF.y)));vW=p;vK=vec2(aF.w,aN.z);vec4 q=uSM*vec4(p,1.);vS=q.xyz*.5+.5;gl_Position=uVP*vec4(p,1.);}`;
const FR0=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec2 vK;out vec4 o;uniform sampler2D uNz;uniform vec3 uCam,uKey,uKeyC,uGc;uniform vec4 uGl;uniform float uDim;
void main(){vec3 N=normalize(vN),a=texture(uNz,vL.xy*.8+vL.z*.3).xyz-.5,b=texture(uNz,vL.yz*2.6).xyz-.5;N=normalize(N+(a*.7+b*.5)*.55);vec3 V=normalize(uCam-vW);float nl=max(dot(N,uKey),0.),sh=shadow(vS,.003,1.);float top=smoothstep(.93,.99,vK.y);
 vec3 alb=mix(vec3(.078,.072,.065)*(1.+1.2*a.x+1.*b.y),vec3(.020),top);vec3 R=reflect(-V,N);vec3 c=alb*(mix(vec3(.050,.024,.011),vec3(.118,.100,.082),N.z*.5+.5)*3.1*uAmb+uKeyC*nl*sh*.34)+(.04+.10*pow(1.-max(dot(N,V),0.),4.))*env(R,.4)*mix(.6,1.,top);
 c+=uKeyC*nl*sh*.045*ggx(max(dot(N,normalize(V+uKey)),0.),.42)*.25;c+=uGc*uGl.x*(max(-N.z*.7+.3,0.)*.30*exp(-max(vW.z,0.)*.8))*(alb*7.+.03);o=vec4(c*uDim,1.);}`;
// —— 小东西：0 光点 1 金箔 2 尘雾 3 火花（顺着真的飞行方向拉长） ——
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs;uniform vec2 uBz;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,aD.w);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=smoothstep(.5,1.7,q.w);vec2 e=u;float t=aF.w,s,co;
 if(t>2.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=(z.xy/max(z.w,.05)-q.xy/max(q.w,.05))*vec2(1.,uAs>0.?1./uAs*1.:1.);d*=vec2(1./uAs,1.);d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(aD.w/q.w+1e-5),1.,14.);e.x*=st;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5)k.z=(aD.z-aG.w+aD.w*dot(e,uBz)+.008)/(aD.w*.8*(abs(uBz.x)+abs(uBz.y))+.02);
 q.xy+=e*aD.w*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5)o=vec4(c.rgb*c.a,c.a);
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.72);}
 else{float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x);o=vec4(c.rgb*c.a*a,0.);}}`;
// —— 最后合成 ——
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv;uniform vec2 uRc;uniform vec3 uRy,uDg;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.*smoothstep(.06,.28,r);}
 if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1)*texture(uS,u).a;
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 // 快输的那一边：边上发红
 vec2 z=uDg.z>.5?u0.yx:u0;float sx=pow(abs(z.x-.5)*2.,2.4)*.55;float a=uDg.x*(smoothstep(.34,.0,z.y)+sx*step(z.y,.5)*smoothstep(.5,.3,z.y)),b=uDg.y*(smoothstep(.66,1.,z.y)+sx*step(.5,z.y)*smoothstep(.5,.7,z.y));float dz=clamp(a+b,0.,1.);c=mix(c,c*vec3(1.05,.30,.22)+vec3(.115,.0055,.0025),dz*.85);
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=aces(c);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.18);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
// 细纹：开机时算一次，R G B 高低起伏，A 云雾；四边接得起来
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

// —— 模型档 ——
const AR={ok:false,P:{},pin:PIN0,grip:{c:[0,0,1.15],r:.45},gems:[]};
function upArms({b,D0},L){for(const q of L){const o={mat:q.mat,side:q.name[0]==='a'?0:1,b0:q.bmin,b1:q.bmax,n:q.ni,it:q.it==='u32'?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,vao:gl.createVertexArray()};gl.bindVertexArray(o.vao);const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(b,D0+q.vo,q.nv*12),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.UNSIGNED_SHORT,true,12,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.BYTE,true,12,6);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,2,gl.UNSIGNED_BYTE,true,12,8);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,2,gl.UNSIGNED_BYTE,true,12,10);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(b,D0+q.io,q.ni*(q.it==='u32'?4:2)),gl.STATIC_DRAW);gl.bindVertexArray(null);AR.P[q.name]=o}}
async function loadArms(on){const Z=await getZ('./arms-v2',on),H=Z.H;upArms(Z,H.lite);if(isFinite(H.pin))AR.pin=H.pin;if(H.grip)AR.grip=H.grip;if(H.gems)AR.gems=H.gems;AR.ok=true;return laterZ([[Z],()=>upArms(Z,H.parts)])}

// —— 石桌裂成一块一块：从砸中的那一点往外，越近越碎；边是真的断口，两块共用同一条 ——
const NF=128,FRT=new Float32Array(NF*3*4),FZ={on:false,n:0,C:[],t:0,seams:null,hit:[0,0]};
const hs=(a,b,c=0)=>{let h=Math.imul(a*73856093^b*19349663^(c*83492791),2654435761)>>>0;h^=h>>>15;h=Math.imul(h,2246822519)>>>0;h^=h>>>13;return(h>>>0)/4294967296};
function shatter(hx,hy,seed){const S0=[];const rnd=(()=>{let s=seed>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}})();
 // 种子点：先放射状分成九到十一瓣，每一瓣再一段一段往外切；越往外瓣越宽，就多分一条叉
 const nS=9+Math.floor(rnd()*3),wd=Array.from({length:nS},()=>.62+.76*rnd()),ws=wd.reduce((x,y)=>x+y,0),t0=rnd()*TAU,ang=[t0];for(let i=0;i<nS;i++)ang.push(ang[i]+wd[i]/ws*TAU);
 const put=(a,r,k)=>{const x=hx+Math.cos(a)*r,y=hy+Math.sin(a)*r;if(S0.length<NF&&Math.abs(x)<TW+.30&&Math.abs(y)<TH+.30)S0.push([x,y,k])};
 const RR=[.35,.66,1.10,1.75,2.70,3.95,5.4];for(let k=0;k<nS;k++){const m=(ang[k]+ang[k+1])/2,h=(ang[k+1]-ang[k])/2;if(k%2===0)put(m+h*.6,.135+.05*rnd(),k);for(let j=0;j<RR.length;j++){const r=q=>RR[j]*(1+(rnd()-.5)*q);if(j<2||h*RR[j]<.36)put(m+(rnd()-.5)*h*.22,r(.30),k);else{const u=(rnd()-.5)*.24;put(m-h*(.5+u*.5),r(.34),k);put(m+h*(.5-u*.5),r(.34),k)}}}
 const P=S0;
 // 每块：从整张桌子开始，一刀一刀切（跟每个邻居的中垂线）
 const polys=P.map((p,i)=>{let g=[[-TW,-TH],[TW,-TH],[TW,TH],[-TW,TH]].map(v=>({p:v,e:-1}));for(let j=0;j<P.length;j++)if(j!==i){const q=P[j],mx=(p[0]+q[0])/2,my=(p[1]+q[1])/2,nx=q[0]-p[0],ny=q[1]-p[1];const f=v=>(v[0]-mx)*nx+(v[1]-my)*ny,o=[];
   for(let k=0;k<g.length;k++){const a=g[k],b=g[(k+1)%g.length],fa=f(a.p),fb=f(b.p);if(fa<=0)o.push(fb<=0?a:a);if((fa<=0)!==(fb<=0)){const t=fa/(fa-fb),c=[a.p[0]+(b.p[0]-a.p[0])*t,a.p[1]+(b.p[1]-a.p[1])*t];if(fa<=0){o.push({p:c,e:j})}else o.push({p:c,e:a.e})}}
   g=o;if(!g.length)break}return g});
 const v=[],ix=[],C=[],seam=[];
 // 两块之间那条边：照同一个种子弯弯曲曲，两边算出来一样
 const edge=(a,b,i,j)=>{if(j<0)return[a,b];const fl=i>j,A=fl?b:a,B=fl?a:b,lo=Math.min(i,j),hi=Math.max(i,j),L=Math.hypot(B[0]-A[0],B[1]-A[1]);const n=Math.max(1,Math.min(16,Math.round(L/.055))),nx=-(B[1]-A[1])/(L||1),ny=(B[0]-A[0])/(L||1),pts=[];
  const d=new Float32Array(n+1);const am=Math.min(.055,L*.060);const mid=(l,r,am,z)=>{if(r-l<2)return;const m=(l+r)>>1;d[m]=(d[l]+d[r])/2+(hs(lo*131+m,hi*17+z,seed&1023)-.5)*2*am;mid(l,m,am*.62,z+1);mid(m,r,am*.62,z+2)};mid(0,n,am,1);
  for(let k=0;k<=n;k++){const t=k/n;pts.push([A[0]+(B[0]-A[0])*t+nx*d[k],A[1]+(B[1]-A[1])*t+ny*d[k]])}return fl?pts.reverse():pts};
 polys.forEach((g,i)=>{if(g.length<3){C.push(null);return}let cx=0,cy=0,A=0;for(let k=0;k<g.length;k++){const a=g[k].p,b=g[(k+1)%g.length].p,w=a[0]*b[1]-a[1]*b[0];A+=w;cx+=(a[0]+b[0])*w;cy+=(a[1]+b[1])*w}if(Math.abs(A)<1e-5){C.push(null);return}cx/=3*A;cy/=3*A;const id=C.length;C.push({c:[cx,cy],a:Math.abs(A/2)});
  for(let k=0;k<g.length;k++){const a=g[k],b=g[(k+1)%g.length],E=edge(a.p,b.p,i,a.e);if(a.e>i)seam.push({E,i,j:a.e});for(let m=0;m<E.length-1;m++){const p=E[m],q=E[m+1],ex=q[0]-p[0],ey=q[1]-p[1],l=Math.hypot(ex,ey);if(l<1e-6)continue;const nx=ey/l,ny=-ex/l,d=Math.abs((cx-p[0])*nx+(cy-p[1])*ny),o=v.length/10;
    v.push(p[0],p[1],0,nx,ny,0,id,0,0,0, q[0],q[1],0,nx,ny,0,id,0,0,0, cx,cy,0,nx,ny,0,id,d,0,0);ix.push(o,o+1,o+2);
    v.push(p[0],p[1],0,nx,ny,0,id,0,1,0, q[0],q[1],0,nx,ny,0,id,0,1,0, p[0],p[1],-TD,nx,ny,0,id,0,1,0, q[0],q[1],-TD,nx,ny,0,id,0,1,0);ix.push(o+3,o+5,o+4,o+4,o+5,o+6)}}});
 // 大裂缝：从砸中的地方往两头裂到桌边，整张桌子分成两半；每一瓣自己再往外挪一点，挪得不一样多，放射的缝就有宽有窄
 const an=(rnd()<.5?1:-1)*(1.0+.45*rnd()),dA=(x,y)=>Math.abs(Math.atan2(Math.sin(x-y),Math.cos(x-y))),near1=t=>{let b=0;for(let k=1;k<nS;k++)if(dA(ang[k],t)<dA(ang[b],t))b=k;return b},ka=near1(an),kb=near1(an+PI),half=k=>{const q=(k-ka+nS)%nS,e=(kb-ka+nS)%nS;return q<e?1:-1};
 let nx=Math.cos(ang[ka]+PI/2)-Math.cos(ang[kb]+PI/2),ny=Math.sin(ang[ka]+PI/2)-Math.sin(ang[kb]+PI/2);{const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l}
 const sh=Array.from({length:nS},()=>.004+.040*Math.pow(rnd(),1.7));FZ.hit=[hx,hy];FZ.seams=seam;FZ.C=C.map((q,i)=>{if(!q)return null;const k=P[i][2],dx=q.c[0]-hx,dy=q.c[1]-hy,r=Math.hypot(dx,dy)+1e-4,near=Math.exp(-r*r/.10),mid=Math.exp(-Math.pow((r-.62)/.42,2)),far=ss(.4,2.0,r);const ux=dx/r,uy=dy/r,j=()=>rnd()-.5,m=(ang[k]+ang[k+1])/2,g=half(k)*.036,o=sh[k]+.020*mid;
   return{c:[q.c[0],q.c[1],-TD*.5],a:q.a,r,d:r/21,p:[nx*g+Math.cos(m)*o+j()*.010*(1-far*.8),ny*g+Math.sin(m)*o+j()*.010*(1-far*.8),-.13*near+.055*mid*(.4+rnd())-.010*far*rnd()],
    // 砸中的地方往下陷、往中间倒；外面一圈翘起来
    ax:[-uy*(near*.42-mid*(.16+.16*rnd()))+j()*.06*(1-far*.72),ux*(near*.42-mid*(.16+.16*rnd()))+j()*.06*(1-far*.72),j()*.07*(mid+.12)],up:(.08+.22*mid+.09*rnd())*Math.exp(-r*.55),w:7+5*rnd(),ph:rnd()}});FZ.n=C.length;for(const q of FZ.C)if(q){q.rr=Math.sqrt(q.a)*.62;q.hi=Math.max(0,q.p[2]+Math.hypot(q.ax[0],q.ax[1])*q.rr*1.15)}
 // 缝有多宽，等一下补金就补多宽
 for(const q of seam){const a=FZ.C[q.i],b=FZ.C[q.j],E=q.E,e=E[E.length-1],l=Math.hypot(e[0]-E[0][0],e[1]-E[0][1])||1;q.w=a&&b?Math.abs((a.p[0]-b.p[0])*-(e[1]-E[0][1])/l+(a.p[1]-b.p[1])*(e[0]-E[0][0])/l):0}
 // 上显卡
 if(!FZ.vao){FZ.vao=gl.createVertexArray();FZ.vb=gl.createBuffer();FZ.ib=gl.createBuffer()}gl.bindVertexArray(FZ.vao);gl.bindBuffer(gl.ARRAY_BUFFER,FZ.vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,FZ.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ix),gl.DYNAMIC_DRAW);gl.bindVertexArray(null);FZ.ni=ix.length;FZ.t=0;FZ.heal=0;poseF()}
// t 砸下去之后几秒；heal 0 到 1 是合回去
function poseF(){const t=FZ.t,H=1-EZ.io(clamp(FZ.heal||0));for(let i=0;i<FZ.n;i++){const q=FZ.C[i],o=i*4;if(!q){FRT[NF*4+o+3]=1;continue}const a=Math.max(0,t-q.d),k=(1-Math.exp(-a*q.w*1.6)*Math.cos(a*q.w*1.9))*(a>0?1:0),up=q.up*4*(a/.42)*Math.max(0,1-a/.42),b2=a>.42?q.up*.8*((a-.42)/.2)*Math.max(0,1-(a-.42)/.2):0,m=k*H,z=(up+b2)*H;FRT[o]=q.p[0]*m;FRT[o+1]=q.p[1]*m;FRT[o+2]=q.p[2]*m+z;FRT[o+3]=a>0?Math.min(1,.12+a*5)*H:0;
  const w=1+z*2.4*(q.ph-.3),x=q.ax[0]*m*w,y=q.ax[1]*m*w,c=q.ax[2]*m,l=Math.hypot(x,y,c),s=l>1e-6?Math.sin(l/2)/l:0,Q=NF*4+o,D=NF*8+o;FRT[Q]=x*s;FRT[Q+1]=y*s;FRT[Q+2]=c*s;FRT[Q+3]=Math.cos(l/2);FRT[D]=q.c[0];FRT[D+1]=q.c[1];FRT[D+2]=q.c[2]}
 gl.bindTexture(gl.TEXTURE_2D,G.fr);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,NF,3,gl.RGBA,gl.FLOAT,FRT)}
// 金缮：把这一次的裂缝画进「补过的缝」那张图，旧的淡一点
const SMW=1024,SMH=1536,VSM=HEAD+`in vec4 aP;out vec2 q;void main(){q=aP.zw;gl_Position=vec4(aP.xy/vec2(${TW.toFixed(2)},${TH.toFixed(2)}),0.,1.);}`,FSM=HEAD+`in vec2 q;out vec4 o;void main(){o=vec4(smoothstep(0.,1.,1.-abs(q.x))*q.y);}`;
function mend(){if(!FZ.seams)return;const v=[],hx=FZ.hit[0],hy=FZ.hit[1];FZ.seams.forEach(({E,w:gw})=>{const W=.0036+.30*Math.min(gw,.075);for(let m=0;m<E.length-1;m++){const p=E[m],q=E[m+1],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<1e-6)continue;const nx=-(q[1]-p[1])/l,ny=(q[0]-p[0])/l;const rr=c=>Math.hypot(c[0]-hx,c[1]-hy),wd=c=>(W+.006*Math.exp(-rr(c)*1.6))*(.62+.76*hs(Math.round(c[0]*40),Math.round(c[1]*40))),op=c=>clamp(.40+gw*16+.5*Math.exp(-rr(c)*1.4))*(1-.35*ss(1.6,3.4,rr(c))),a=wd(p),b=wd(q),m0=op(p),m1=op(q);v.push(p[0]+nx*a,p[1]+ny*a,1,m0,p[0]-nx*a,p[1]-ny*a,-1,m0,q[0]+nx*b,q[1]+ny*b,1,m1,q[0]+nx*b,q[1]+ny*b,1,m1,p[0]-nx*a,p[1]-ny*a,-1,m0,q[0]-nx*b,q[1]-ny*b,-1,m1)}});
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.smf);gl.viewport(0,0,SMW,SMH);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
 // 旧的缝淡下去一点，太多了会乱
 gl.blendFunc(gl.ZERO,gl.CONSTANT_ALPHA);gl.blendColor(0,0,0,.80);gl.useProgram(G.pfl.p);gl.bindVertexArray(G.q);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(G.psm.p);gl.bindVertexArray(G.smv);gl.bindBuffer(gl.ARRAY_BUFFER,G.smb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,v.length/4);gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.bindTexture(gl.TEXTURE_2D,G.smt);gl.generateMipmap(gl.TEXTURE_2D);FZ.seams=null}
function clearSeams(){gl.bindFramebuffer(gl.FRAMEBUFFER,G.smf);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.bindTexture(gl.TEXTURE_2D,G.smt);gl.generateMipmap(gl.TEXTURE_2D)}

// —— 石块：三种形状，一次画很多颗 ——
const MR=84,RK=[],RKB=new Float32Array(MR*12);
function rockMesh(){const T=(1+Math.sqrt(5))/2,b=[[-1,T,0],[1,T,0],[-1,-T,0],[1,-T,0],[0,-1,T],[0,1,T],[0,-1,-T],[0,1,-T],[T,0,-1],[T,0,1],[-T,0,-1],[-T,0,1]].map(p=>V3.nz(p)),f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 // 几刀切平，像敲出来的石头
 const cut=[[.3,.2,.93,.55],[-.8,.4,.2,.62],[.5,-.8,.1,.60],[.1,.7,-.7,.66],[.9,.3,-.3,.70],[-.4,-.6,-.7,.6]].map(c=>{const n=V3.nz(c);return[...n,c[3]]});const sub=[];for(const t of f){const[a,c,d]=t.map(i=>b[i]),m=(p,q)=>V3.nz(V3.mix(p,q,.5)),x=m(a,c),y=m(c,d),z=m(d,a);sub.push([a,x,z],[x,c,y],[z,y,d],[x,y,z])}
 const V=[];const mv=p=>{let q=p.map((x,i)=>x*(1+.16*Math.sin(p[0]*7+p[1]*5+i*2+p[2]*3)));for(const c of cut){const d=q[0]*c[0]+q[1]*c[1]+q[2]*c[2]-c[3];if(d>0)q=[q[0]-c[0]*d,q[1]-c[1]*d,q[2]-c[2]*d]}return q};for(const t of sub){const[a,c,d]=t.map(mv),n=V3.nz(V3.x(V3.sub(c,a),V3.sub(d,a)));if(!isFinite(n[0])||V3.len(V3.x(V3.sub(c,a),V3.sub(d,a)))<1e-6)continue;for(const p of[a,c,d])V.push(...p,...n)}return new Float32Array(V)}
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
function rock(o){if(RK.length>=MR)return;const a=V3.nz([R(-1,1),R(-1,1),R(-1,1)]),h=R(0,PI);RK.push(Object.assign({p:[0,0,0],v:[0,0,0],s:.03,q:[a[0]*Math.sin(h),a[1]*Math.sin(h),a[2]*Math.sin(h),Math.cos(h)],w:[R(-9,9),R(-9,9),R(-9,9)],e:[R(.6,1),R(.45,.9)],sd:Math.random(),rest:false,l:0},o))}
function stepR(dt){for(let i=RK.length-1;i>=0;i--){const r=RK[i];r.l+=dt;if(r.gone!=null){r.gone-=dt;if(r.gone<=0){RK.splice(i,1);continue}r.s=r.s0*clamp(r.gone/.3)}if(r.rest)continue;r.v[2]-=6.6*dt;for(let k=0;k<3;k++)r.p[k]+=r.v[k]*dt;const W=Math.hypot(...r.w);if(W>.01){const a=W*dt/2,s=Math.sin(a)/W;r.q=qm([r.w[0]*s,r.w[1]*s,r.w[2]*s,Math.cos(a)],r.q);const l=Math.hypot(...r.q);for(let k=0;k<4;k++)r.q[k]/=l}
  const f=r.s*.55;if(r.p[2]<f&&r.v[2]<0){if(r.v[2]<-.55&&r.s>.02&&r.nb!==2){sfx.pebble&&sfx.pebble(r.s,-r.v[2])}r.nb=(r.nb||0)+1;r.p[2]=f;r.v[2]*=-.30;r.v[0]*=.55;r.v[1]*=.55;for(let k=0;k<3;k++)r.w[k]*=.5;if(Math.abs(r.v[2])<.22){r.rest=true}}if(r.p[2]>7.5||Math.abs(r.p[0])>4||Math.abs(r.p[1])>5)RK.splice(i,1)}}

// —— 开机 ——
const SW=1024,SHH=1536,MAXP=420,PA=new Float32Array((MAXP+20)*16);
// 影子：显卡自己会比对深浅。iPhone 模拟器和少数手机不会，会把整张桌子当成在影子里（全黑）。开机先试一次，不行就换成自己比
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); G.pa=prog(VA,shFix(FA));G.ps=prog(VSH,FS0);G.pt=prog(VT,shFix(FT));G.pk=prog(VK,shFix(FK),['aP','aN','aC']);G.pks=prog(VKS,FS0,['aP','aN','aC']);G.pu2=prog(VT,shFix(FU));G.pr=prog(VR,shFix(FR0));G.pp=prog(VP,FP,['aP','aN','aC','aD','aE','aF','aG']);G.pc=prog(VQ,FC);G.psm=prog(VSM,FSM);G.pfl=prog(VQ,HEAD+`in vec2 u;out vec4 o;void main(){o=vec4(1.);}`);G.prs=prog(HEAD+`in vec3 aP;in vec4 aD,aE,aF;uniform mat4 uVP;vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){gl_Position=uVP*vec4(rot(aE,aP*aD.w*vec3(1.,aF.x,aF.y))+aD.xyz,1.);}`,FS0);
 const bake=(w,h,l,f,fmt=gl.RGBA8)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,l,fmt,w,h);const fb=fboT(t);if(f){const p=prog(VQ,f);gl.viewport(0,0,w,h);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);quad();gl.deleteProgram(p.p)}else{gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);const wr=f===FN?gl.REPEAT:gl.CLAMP_TO_EDGE;for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wr],[gl.TEXTURE_WRAP_T,wr]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return[t,fb]};
 [G.nz]=bake(512,512,10,FN);[G.stn]=bake(1024,1536,10,FST);[G.smt,G.smf]=bake(SMW,SMH,10,null,gl.R8);
 // 影子
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 // 每一块石头现在的位置、转了多少
 G.fr=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.fr);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,NF,3);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const pl=z=>{const vao=gl.createVertexArray(),b=gl.createBuffer(),w=z<0?TW*.99:TW,h=z<0?TH*.99:TH;gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-w,-h,z,w,-h,z,-w,h,z,w,h,z]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);return vao};G.tb=pl(0);G.ub=pl(-TD-.10);
 G.smv=gl.createVertexArray();G.smb=gl.createBuffer();gl.bindVertexArray(G.smv);gl.bindBuffer(gl.ARRAY_BUFFER,G.smb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
 // 石块
 {const m=rockMesh();G.rn=m.length/6;G.rv=gl.createVertexArray();gl.bindVertexArray(G.rv);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,m,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);G.rb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.rb);gl.bufferData(gl.ARRAY_BUFFER,RKB.byteLength,gl.DYNAMIC_DRAW);[[3,0],[4,16],[5,32]].forEach(([l,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o);gl.vertexAttribDivisor(l,1)})}
 // 粒子
 G.pv=gl.createVertexArray();gl.bindVertexArray(G.pv);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);[[3,0],[4,16],[5,32],[6,48]].forEach(([l,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,64,o);gl.vertexAttribDivisor(l,1)});
 gl.bindVertexArray(null);const fin=await loadArms(on);await fin();G.ok=true;return true}
function warm(){const h=hitAt(1);shatter(h[0],h[1],5);FZ.on=true;FZ.t=.2;poseF();V.glow=1;V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];rock({p:[0,0,.4],s:.05});for(let k=0;k<4;k++)emit({k,z:.5,a:.01,l:.1,L:1,s:.05});draw();mend();FZ.on=false;V.glow=0;V.ray=V.rad=V.ca=0;V.wv=[.5,.5,0,0];RK.length=0;PT.length=0;draw();clearSeams()}
// 倒影：把手臂翻到桌面底下，画小一半
function refl(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.rf&&G.rf.w===w&&G.rf.h===h)return G.rf;if(G.rf){gl.deleteTexture(G.rf.t);gl.deleteFramebuffer(G.rf.f);gl.deleteRenderbuffer(G.rf.d)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);return G.rf={w,h,t,f,d}}
// —— 粒子 ——
const PT=[];function emit(o){if(PT.length<MAXP)PT.push(Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1},o))}
// 烟要垫在翘起来的石头上面：不然会被石头切出一条直线。w 是这团烟有多宽
function slabTop(x,y,w){if(!FZ.on)return 0;let h=0;for(const q of FZ.C)if(q&&q.hi>h){const d=q.rr*1.5+w,a=x-q.c[0]-q.p[0],b=y-q.c[1]-q.p[1];if(a*a+b*b<d*d)h=q.hi}return h*Math.min(1,FZ.t*6)*(1-clamp(FZ.heal||0))}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vy*=d;p.vz=p.vz*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;if(p.k===2){const h=slabTop(p.x,p.y,p.s*.6);p.f=p.f==null?h:p.f+(h-p.f)*Math.min(1,dt*6)}if(p.g>0&&p.z<.004&&p.vz<0){p.z=.004;p.vz*=-.32;p.vx*=.6;p.vy*=.6}}}
// —— 画一格 ——
// V：镜头和光；D：手臂现在的姿势
const V={eye:[0,0,5.6],tgt:[0,0,0],fov:.60,roll:0,up:[0,1,0],sx:0,sy:0,sh:[0,0],t:0,dim:1,exp:1,bl:.085,vig:.62,rad:0,rc:[.5,.5],ca:0,sat:1.04,ray:0,rayP:[0,0,0],rayC:[1,.66,.25],wv:[.5,.5,0,0],amb:1,key:1,dg:[0,0],fire:1,glow:0,glC:0,seam:0,pad:[0,0],grey:0,far:0,fade:1,only:-1};
const D={th:0,lead:0,tw:0,jx:0,jy:0,heat:[0,0],kick:[0,0],hit:[0,0],hp:[[.35,-1.2,.1],[-.35,1.2,.1]],showB:1,up:null,M:M4.I(),Mh:M4.I()};
const TPN=14,TP=new Float32Array(TPN*4).fill(9);let tpI=0;function ripple(x,y,s){TP.set([x,y,0,s],tpI*4);tpI=(tpI+1)%TPN}
const GC=[[1,.60,.17],[1,.66,.24]];
// 镜头：up 是画面的上方朝哪里（面对面的时候是 +y，横放是 −x，斜着看是 +z），roll 再歪一点点
function axes(){const z=V3.nz(V3.sub(V.eye,V.tgt)),x0=V3.nz(V3.x(V.up,z)),y0=V3.x(z,x0),c=Math.cos(V.roll),s=Math.sin(V.roll);return[V3.add([x0[0]*c,x0[1]*c,x0[2]*c],y0,s),V3.add([y0[0]*c,y0[1]*c,y0[2]*c],x0,-s),z]}
function viewM(){const[x,y,z]=axes(),e=V.eye;return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.dot(x,e),-V3.dot(y,e),-V3.dot(z,e),1])}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const around=(m)=>M4.chain(M4.T(0,0,AX),m,M4.T(0,0,-AX));
// 前臂绕着两个手肘的连线转；手多转一点点（lead）、绕自己再拧一点点（tw）
// 擂主那一幕（D.up）：只剩赢的那只手，手肘插在裂开的地方，前臂竖起来
function pose(){const u=D.up,s=u&&u.w?-1:1;D.M=u?M4.chain(M4.T(u.p[0],u.p[1]+s*(u.z+.10)*.231,u.z),M4.Z(u.y),M4.X(s*u.a),M4.T(0,s*1.86,-.20),M4.Y(D.jx)):around(M4.Y(D.th+D.jx));const g=AR.grip.c;D.Mh=M4.chain(D.M,M4.T(g[0],g[1],g[2]),M4.Y(D.lead),M4.X(D.jy),M4.Z(D.tw),M4.T(-g[0],-g[1],-g[2]))}
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
// 手指点在桌面上的哪里
function onTable(x,y,z=0){const[X,Y,Z]=axes(),t=Math.tan(V.fov/2),a=G.cw/G.ch,u=(x/G.cw*2-1)-(V.sx+V.sh[0]),v=(1-y/G.ch*2)-(V.sy+V.sh[1]),d=V3.add(V3.add([-Z[0],-Z[1],-Z[2]],X,u*t*a),Y,v*t);if(d[2]>-1e-3)return[0,0];const k=(z-V.eye[2])/d[2];return[V.eye[0]+d[0]*k,V.eye[1]+d[1]*k]}
const KEYD=V3.nz([.36,.20,.91]);
function draw(){resize();const W=cv.width,H=cv.height;pose();const fz=FZ.on,key=KEYD,kc=[3.05*V.key,2.42*V.key,1.70*V.key],gc=V3.mix(GC[0],GC[1],V.glC);
 const SM=M4.mul(orthoXY(1.95,2.85,.5,9),M4.look(V3.add([0,0,.4],key,4.5),[0,0,.4]));
 const pr=M4.persp(V.fov,W/H,.10,40);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vp=M4.mul(pr,viewM());V.vp=vp;
 const hot=[.30*D.heat[0]*D.heat[0],.30*D.heat[1]*D.heat[1]];
 const arms=(p,sh)=>{const u=p.u;gl.uniformMatrix4fv(u.uM,false,D.M);gl.uniformMatrix4fv(u.uMh,false,D.Mh);for(const n in AR.P){const o=AR.P[n];if(o.side&&!D.showB||V.only>=0&&o.side!==V.only)continue;gl.uniform3fv(u.uB0,o.b0);gl.uniform3fv(u.uB1,o.b1);if(!sh){gl.uniform1f(u.uMat,o.mat);gl.uniform1f(u.uSide,o.side);gl.uniform1f(u.uGrey,o.side?V.grey:0);const s=o.side;gl.uniform4f(u.uHeat,D.heat[s],D.kick[s],D.hit[s],0);gl.uniform3fv(u.uHit,D.hp[s])}gl.bindVertexArray(o.vao);gl.drawElements(gl.TRIANGLES,o.n,o.it,0)}};
 const com=p=>{const u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,vp);u.uCam&&gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uEn&&gl.uniform4f(u.uEn,V.fire,V.glow*.6,0,V.glC);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uSh&&bindT(p,'uSh',1,G.st);u.uNz&&bindT(p,'uNz',0,G.nz);u.uGl&&gl.uniform4f(u.uGl,V.glow,FZ.hit[0],FZ.hit[1],FZ.on?Math.min(1,FZ.t*1.6)*(1-(FZ.heal||0)):0);u.uGc&&gl.uniform3fv(u.uGc,gc)};
 // 石块
 const nr=RK.length;if(nr){for(let i=0;i<nr;i++){const r=RK[i];RKB.set([r.p[0],r.p[1],r.p[2],r.s,r.q[0],r.q[1],r.q[2],r.q[3],r.e[0],r.e[1],r.sd,0],i*12)}gl.bindBuffer(gl.ARRAY_BUFFER,G.rb);gl.bufferSubData(gl.ARRAY_BUFFER,0,RKB,0,nr*12)}
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.4,2.5);gl.useProgram(G.ps.p);gl.uniformMatrix4fv(G.ps.u.uVP,false,SM);arms(G.ps,true);
  if(fz){gl.useProgram(G.pks.p);gl.uniformMatrix4fv(G.pks.u.uVP,false,SM);bindT(G.pks,'uFr',5,G.fr);gl.bindVertexArray(FZ.vao);gl.drawElements(gl.TRIANGLES,FZ.ni,gl.UNSIGNED_INT,0)}
  if(nr){gl.useProgram(G.prs.p);gl.uniformMatrix4fv(G.prs.u.uVP,false,SM);gl.bindVertexArray(G.rv);gl.drawArraysInstanced(gl.TRIANGLES,0,G.rn,nr)}gl.disable(gl.POLYGON_OFFSET_FILL)}
 // 倒影
 let rk=0;if(!fz&&!G.noref&&G.scale>.62){const r=refl(W,H);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);com(G.pa);const u=G.pa.u;gl.uniform1f(u.uMir,1);const nb=G.nosh;gl.uniform1f(u.uNoSh,1);arms(G.pa,false);rk=1}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,H);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 // 手臂先画，桌子后画，盖住的地方不用算
 com(G.pa);gl.uniform1f(G.pa.u.uMir,0);arms(G.pa,false);
 const caps=()=>{const e0=M4.pt(D.M,[0,-2.05,.20]),w0=M4.pt(D.M,[.10,-.50,1.0]),e1=M4.pt(D.M,[0,2.05,.20]),w1=M4.pt(D.M,[-.10,.50,1.0]);if(V.only===0)e1[2]=w1[2]=99;if(V.only===1)e0[2]=w0[2]=99;return new Float32Array([...e0,.27,...w0,.20,...e1,.27,...w1,.20])};
 const tbl=p=>{const u=p.u;com(p);bindT(p,'uStn',2,G.stn);bindT(p,'uSeam',3,G.smt);gl.uniform4fv(u.uTp,TP);gl.uniform4f(u.uPad,V.pad[0],V.pad[1],0,0);gl.uniform4f(u.uHeat2,0,0,0,V.seam);gl.uniform4fv(u.uCap,caps());const h=M4.pt(D.Mh,AR.grip.c);gl.uniform4f(u.uHnd,h[0],h[1],h[2],AR.grip.r*.86);u.uRef&&bindT(p,'uRef',4,rk?G.rf.t:G.nz);gl.uniform2f(u.uRes,W,H);gl.uniform1f(u.uRk,rk)};
 if(fz){tbl(G.pk);bindT(G.pk,'uFr',5,G.fr);gl.bindVertexArray(FZ.vao);gl.drawElements(gl.TRIANGLES,FZ.ni,gl.UNSIGNED_INT,0);com(G.pu2);gl.bindVertexArray(G.ub);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 else{tbl(G.pt);gl.bindVertexArray(G.tb);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 if(nr){com(G.pr);gl.bindVertexArray(G.rv);gl.drawArraysInstanced(gl.TRIANGLES,0,G.rn,nr)}
 // 远处一圈火盆
 if(V.far>.01){const n=PT.length;for(let i=0;i<10;i++){const a=.80+i/10*TAU,r=8.2+1.4*Math.sin(i*2.7),f=1+.16*Math.sin(V.t*(5+i*.7)+i)+.10*Math.sin(V.t*11.3+i*3);for(const[s,k,z]of[[1.5,.10,1.0],[.34,.55,.9]])PT.push({x:Math.cos(a)*r,y:Math.sin(a)*r,z:z+.5*Math.sin(i*5.1),vx:0,vy:0,vz:0,s:s*(.9+.1*f),k:0,c:[1,.42,.11],a:k*f*V.far,l:1,L:9,r:0,sd:0,fi:.1,fo:.1,st:1})}G.pn=n}else G.pn=-1;
 // 小东西
 if(PT.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);let i=0;for(const q of PT){if(q.l<0)continue;const f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=q.k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z+(q.f||0),q.s*2,q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,q.k,q.r,q.sd,q.st,q.f||0],i*16);i++}gl.useProgram(G.pp.p);gl.uniformMatrix4fv(G.pp.u.uVP,false,vp);gl.uniform1f(G.pp.u.uAs,H/W);{const[X,Y]=axes(),q=Math.tan(V.fov/2);gl.uniform2f(G.pp.u.uBz,X[2]*q,Y[2]*q)}bindT(G.pp,'uNz',0,G.nz);gl.bindVertexArray(G.pv);gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,i*16);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,i);gl.depthMask(true);gl.disable(gl.BLEND)}if(G.pn>=0)PT.length=G.pn;
 resolveBloom(.9,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/H);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,.014);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,2.0);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform3f(c.uDg,V.dg[0],V.dg[1],V.side?1:0);quad();gl.activeTexture(gl.TEXTURE0)}
// ===== 声音：石殿、战鼓、臂甲、裂开的石桌。全部是程序当场算出来的，没有录音 =====
class SSnd{
  /* ---------- 每个声音最重的那一下，离叫它多少秒（量出来的，画面照这个对；里面 16 毫秒是限幅要先看一眼。喇叭自己慢多少另外看 lag()） ---------- */
  static HIT={ready:.102,count:.016,go:.016,tap:.01,heart:.02,back:.016,gong:.016,gongEnd:.016,slam:.01,win:.467,win2a:.557,win2:2.088,draw:.464,ui:.016};          // win 是 win(1) 收尾那一锤；win2a、win2 是 win(2) 的第一锤和加冕那一锤（4.57 秒还有最后一锤）
  /* 每样东西放多大：全部量过再定 */
  static G={amb:.042,ready:.55,count:.8,go:.8,gu:.62,zg:.4,ke:.12,zhen:.6,he:.36,ren:.12,jia:.64,yu:.52,ning:.36,heart:.7,back:.5,luo:.5,still:.022,slam:1.3,hou:.36,shi:.28,win:.6,draw:.5,ui:.3,swish:.15};
  /* 一段里面并排放了几个不一样的版本：[几个, 每个几秒]。每次挑一个跟上一次不同的 */
  static SL={gu:[3,1.5],zg:[4,.6],ke:[4,.14],jia:[8,.17],yu:[8,.17],ning:[3,.9],he:[3,.62],shi:[2,1.3]};
  static SR={amb:16000,ren:24000,hou:24000,he:24000,hao:24000,hl:24000,hh:24000};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.fo=false;this.fi=null;this.qt=false;
    this.q=['ir','ke','silk','amb','pai','kou','gu','zg','zhen','jia','yu','he','cha','lub','ning','luo','ren','slam','hou','shi','hao','hl','hh'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),400)}
  /* 有空就先算一点，一次最多四毫秒，画面不会卡。载入后自己会开始；这里不开声音，还没碰过屏幕也没关系 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);if(this.lazy&&this.fi){this.tm=setTimeout(()=>this.warm(),900);return}       // 正在打：等打完再算，不抢画面
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}                          // 算好的先装好，真的要响的那一刻就不用搬
    else while(this.q.length&&performance.now()-t0<4){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next();if(r.done){this.q.shift();this.D[j.k]=r.value;delete this.B[j.k];if(this.c)break}}this.warm()},this.lazy?40:14)}
  /* 长的那几样还没算好：排到最前面去，这一次先不出声。宁可少一层，也不要卡住画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的声音；还没轮到它就当场算完 */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];                 // 44.1k 的机器直接用同一份回音，石殿大一点点而已
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _again(k){if(!this.q.some(j=>j.k===k))this.q.push({k});if(this.o.ctx)return;clearTimeout(this.ta);this.ta=setTimeout(()=>{this.lazy=1;this.warm()},5000)}      // 砸桌子用过一次就重新算一份，下一张桌子裂得不一样
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;                                    // 轻轻粘在一起
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;                                       // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}                                       // 浏览器的压缩器刚开机会先把声音整个压住半秒，这样第一下点屏幕就是正常大小
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.76?a:.76+.17*Math.tanh((a-.76)/.17))}sh.curve=cv;   // 最后一道保险：再大也到不了 0.93，不会破音
    m.connect(cp);cp.connect(lm);lm.connect(sh);sh.connect(c.destination);
    this.hm=G(this.on?1:0);this.hm.connect(lm);                                                                                              // 砸桌子走这条：不经过前面那个压缩，最重的那一下才压得过后面的吼声
    this.ag=G(0);this.ag.connect(m);                                                                                                         // 石殿的底噪走自己的路
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}                                                                     // 回音还没算好就先没有回音，算好了下一声就有
  _bus(){const c=this.c,b={d:c.createGain(),w:c.createGain(),h:c.createGain(),n:0,S:{},ns:[]};b.d.connect(this.m);b.w.connect(this.rv);b.h.connect(this.hm);return this.b=b}
  /* 小总线：战鼓一条、甲乙各一条。亮度、左右、回音在这里一起管，每敲一下就只多两三个零件 */
  _sub(k,f,p,w,to){const b=this.b;if(b.S[k])return b.S[k];const c=this.c,g=c.createGain(),l=this._bq('lowpass',.5,f),W=c.createGain(),ns=[g,l,W];let x=l;g.connect(l);if(p&&c.createStereoPanner){x=c.createStereoPanner();x.pan.value=p;l.connect(x);ns.push(x)}x.connect(to||b.d);W.gain.value=w;x.connect(W);W.connect(b.w);this._open();b.ns.push(...ns);return b.S[k]={g,l,W,i:0,k:-1,t:-1}}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
  /* 这台机器的喇叭还要慢多少秒（蓝牙音箱会很久）；没开声音就是 0 */
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  /* ---------- 开关 ---------- */
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;const c0=this.c;if(c0&&c0.state!=='closed'){if(!this.hid&&c0.state!=='running')c0.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);return}
    try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=new X({latencyHint:'interactive'});this._init(c);
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}                                                        // iPhone 拨到静音也放得出来
      c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}   // 来电、Siri 打断之后，下一次点屏幕就接回来
      if(this.want)this.amb(true)}catch(e){this.c=null}}
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
  /* ---------- 发声：每个声部记住自己用过的零件，响完全部拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x)return;v.x=1;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.x)for(const n of[b.d,b.w,b.h,...b.ns])n.disconnect()};return v}
  _open(){this._ir();if(this.shut){this.shut=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：频率每 128 个取样才重算一次，省电；慢慢扫听不出分别 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段算好的：g 多大、r 快慢（也就是高低）、w 多少回音、p 左右、f 低通、i 第几个版本、D=[几秒后, 多快] 手按住让它停 */
  play(k,o={}){const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const off=L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:o.off||0,len=L?L[1]:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  _sm(a,b,x){x=this._k((x-a)/(b-a));return x*x*(3-2*x)}
  /* ---------- 等待：石殿、火盆、很低的风 ---------- */
  amb(on){this.want=!!on;if(!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('amb')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},120);return}if(!this.as)this.as=[[1,1],[.79,.75]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('amb');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*3.1);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,.9)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  /* 刚才全世界停住了，现在慢慢回来 */
  _wake(d){this.qt=false;if(!this.still)return;this.still=false;const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t,d)}
  /* ---------- 开打之前 ---------- */
  ready(i){if(!this.live())return;this._wake(.5);const t=this.t,G=SSnd.G.ready;if(i){this.play('kou',{t:t+.019,g:G*.8,r:1.16,w:.2,p:.25});this.play('yu',{t:t+.085,g:G*.7,r:.82,w:.25,p:.25})}else{this.play('kou',{t,g:G,r:.9,w:.2,p:-.25});this.play('jia',{t:t+.085,g:G*.5,r:.72,w:.2,p:-.25})}}
  count(n){if(!this.live())return;this._wake(.5);n=Math.max(1,Math.min(3,n|0));const t=this.t,x=(3-n)/2,G=SSnd.G.count*(.66+.34*x);this.play('gu',{t,g:G,r:1.02-.08*x,w:.2+.08*x});if(n<3)this.play('zg',{t:t+.006,g:G*.5*x+.1,r:.8,w:.2});if(n<2)this.play('zhen',{t,g:G*.6,w:.22})}
  go(){if(!this.live())return;this._wake(.5);const t=this.t,G=SSnd.G.go;this.play('zhen',{t,g:G,w:.24});this.play('cha',{t,g:G*.3,w:.2,D:[.12,.12]});if(this._rd('he'))this.play('he',{t:t+.01,i:0,g:G*1.1,r:this._r(.96,1.05),w:.3});this.play('luo',{t,g:G*.16,r:1.3,w:.1,D:[.2,.2]})}
  /* ---------- 战鼓：game 每一格告诉我现在多拼命、多危险，鼓点自己排。
     一小节十六格，每一格有自己的门槛：越拼命，过得了门槛的格子越多；刚过门槛的先轻轻进来，所以是一点一点满起来，不会突然换一种打法 ---------- */
  static PT=[
    {d:[0,9,.72,.88,.3,9,.44,.92,0,9,.58,.76,.24,9,.38,.84],m:[.7,.6,.34,.56,.5,.66,.28,.5,.62,.6,.36,.54,.46,.64,.26,.46],a:[1,.46,.64,.5,.82,.46,.66,.52,.9,.46,.64,.54,.84,.5,.72,.62]},                // 四平八稳，一步一步压上去
    {d:[0,9,.82,.38,.9,9,.26,.74,0,9,.86,.46,.8,9,.32,.66],m:[.7,.58,.36,.62,.34,.6,.56,.44,.64,.56,.34,.6,.3,.58,.5,.4],a:[1,.46,.52,.8,.56,.46,.84,.5,.9,.46,.52,.8,.6,.48,.84,.6]},                       // 三三二：往前抢半步
    {d:[0,9,.9,.7,.34,9,.84,.28,0,9,.4,.88,.24,9,.66,.5],m:[.7,.6,.3,.52,.5,.62,.36,.58,.64,.6,.5,.4,.5,.6,.32,.44],a:[1,.48,.6,.62,.84,.46,.54,.76,.9,.48,.74,.5,.86,.48,.6,.72]}];                        // 后半句追着打
  fight(on){on=!!on;this.fo=on;if(on)this.qt=false;if(!this.live())return;if(on){this._wake(.4);if(!this.fi)this._fs()}else this._fe(.5)}
  _fs(){const t=this.t,F=this.fi={n:0,nt:t+.02,e:0,x:0,l:t,u:0,hot:0,bed:null,p:SSnd.PT[this._nx('pt',3)],k:this._r(.98,1.04)};if(this._rd('ren')){const c=this.c,s=c.createBufferSource(),l=this._bq('lowpass',.5,900),g=c.createGain();s.buffer=this.buf('ren');s.loop=true;s.connect(l);l.connect(g);g.connect(this.b.d);g.gain.setValueAtTime(0,t);s.start(t,Math.random()*4.9);const V=this._go([s],[s,l,g],1e9,'ren');V.f=g;F.bed={V,l,g}}return F}
  _fe(d){const F=this.fi;this.fi=null;if(F&&F.bed)F.bed.V.stop(d);if(F)for(const v of[...this.V])if(v.dr&&v.s0>this.c.currentTime)v.stop(.02)}
  drive(eff,ten){if(this.qt||!this.fo||!this.live())return;const F=this.fi||this._fs(),t=this.c.currentTime,dt=Math.min(.1,Math.max(0,t-F.l));F.l=t;eff=this._k(eff);ten=this._k(ten);
    F.e+=(eff-F.e)*(1-Math.exp(-dt/(eff>F.e?.28:.7)));F.x+=(ten-F.x)*(1-Math.exp(-dt/.13));const q=F.q=this._sm(.55,.93,F.x),h=F.hot;F.v=Math.min(1,F.e*(1+.16*this._sm(.15,.5,F.x))+.18*h)*(1-.55*q);      // 有点危险：鼓更急；真的快碰到了：反而收成窄窄的几下，让出来给心跳
    if(t>F.u){F.u=t+.08;const u=this._sub('u',12000,0,.17),k=Math.round((q*.9+F.e*.1)*60);if(k!==u.k){u.k=k;u.g.gain.setTargetAtTime(1-.6*q,t,.08);u.l.frequency.setTargetAtTime(12000*Math.pow(.045,q),t,.08);u.W.gain.setTargetAtTime(.2-.11*F.e,t,.1)}
      const b=F.bed;if(b){b.g.gain.setTargetAtTime(SSnd.G.ren*(.1+1.1*Math.pow(F.e,1.5)+.3*h)*(1-.8*q),t,.12);b.l.frequency.setTargetAtTime((650+1900*F.e)*(1-.55*q),t,.12)}}
    if(F.nt<t-.03)F.nt=t+.012;                                                                                                               // 刚才卡了一下：漏掉的就算了，不补、不堆
    while(F.nt<t+.11){this._beat(F);F.nt+=15/((90+64*Math.pow(F.e,.9))*(1+.05*h)*F.k);F.n++}}
  _beat(F){const i=F.n&15,bar=F.n>>4,R=this._r,q=F.q,e=F.v,S=SSnd,u=this._sub('u',12000,0,.17).g,t=Math.max(this.c.currentTime,F.nt+R(-.004,.004)*(1-.4*e)),A=F.p.a[i],pw=1-q,D=(k,o)=>{const v=this.play(k,Object.assign({t,to:u},o));v.dr=1;v.s0=t;return v};let td=F.p.d[i],tm=F.p.m[i]-((bar&3)===3&&i>11?.22:0);
    if(e>=td){const v=(td?this._k(.4+(e-td)*1.6)*A:i?.55+.35*e:.86+.14*e)*R(.92,1.06);D('gu',{g:S.G.gu*v,r:(.93+.1*e)*R(.985,1.015)*(i%8?1.06:1),p:pw*(i%4===2?-.3:i%4===3?.3:0),f:900+6500*v*v,D:e>.35?[.34-.22*e,.16-.08*e]:null})}
    if(e>=tm&&q<.8){const v=this._k(.3+(e-tm)*1.5)*(.5+.5*A)*R(.8,1.1),sd=(i+bar)&1?1:-1;if((i&3)===3&&e<.7)D('ke',{g:S.G.ke*v,r:R(.95,1.06),p:sd*.35*pw});else D('zg',{g:S.G.zg*v,r:(i&1?1.12:1)*(1+.08*e)*R(.97,1.03),p:sd*(.25+.3*R(0,1))*pw,f:1200+7000*v,D:[.12-.05*e,.07]})}
    if(!i&&e>.48)D('zhen',{g:S.G.zhen*this._k(.35+(e-.48)*1.5),r:R(.98,1.02),D:[.4,.2]});else if(i===8&&e>.76)D('zhen',{g:S.G.zhen*this._k(.3+(e-.76)*1.8)*.85,r:1.07,D:[.25,.14]});
    if(F.hot&&!(i&3)&&q<.7)D('cha',{g:S.G.zhen*.2*A,r:R(.97,1.05),D:[.07,.06],p:i&4?.4:-.4});
    if((!i&&e>.55||i===8&&e>.82)&&this._rd('he'))D('he',{i:1+((F.n>>3)&1),g:S.G.he*this._k(.3+(e-.55)*1.7)*R(.85,1.05),r:R(.97,1.04)*(1+.05*e)})}
  /* ---------- 每点一下。直接进限幅，少走一道压缩：早六毫秒出声，也不会被鼓压下去 ---------- */
  tap(side,k){if(this.qt||!this.live())return;side=side?1:0;k=this._k(k);const c=this.c,t=this.t,K=side?'yu':'jia',L=SSnd.SL[K],q=this._sub(K,side?6000:3600,side?.28:-.28,.08,this.b.h),R=this._r;if(t-q.t<.008)return;                 // 同一瞬间两根手指，一声就够
    const n=Math.round(k*20);if(n!==q.k){q.k=n;q.l.frequency.setTargetAtTime(side?5200+9500*k:3000+9000*k,t,.03)}const s=c.createBufferSource(),v=c.createGain(),r=(side?.95:.93)+.17*k+R(-.04,.04),h=.05-.028*k,d=.034-.014*k,g=SSnd.G[K]*(1-.3*k)*(Math.random()<.2?1.22:R(.72,1.04));
    s.buffer=this.buf(K);s.playbackRate.value=r;s.connect(v);v.connect(q.g);v.gain.setValueAtTime(g,t);v.gain.setTargetAtTime(0,t+h,d);q.i=(q.i+1+(Math.random()*(L[0]-1)|0))%L[0];s.start(t,q.i*L[1],L[1]);const e=Math.min(L[1]/r,h+d*7);s.stop(t+e);this._go([s],[s,v],t+e,K).f=v;q.t=t;
    if(k>.6&&t>(q.c||0)&&this._rd('ning')){q.c=t+R(.5,1.3);this.play('ning',{t:t+.01,g:SSnd.G.ning*.42*k,r:R(1.1,1.4),p:side?.3:-.3,D:[.17,.06]})}}                          // 点得很快的时候，甲片自己也开始绞紧
  strain(v){if(this.qt||!this.live()||!this._rd('ning'))return;v=this._k(v);const t=this.t,R=this._r;if(v<.04||t<(this.sn||0))return;const r=(.82+.3*v)*R(.92,1.1);this.sn=t+.9/r*R(.5,1.15);this.play('ning',{t,g:SSnd.G.ning*(.3+.7*v)*R(.8,1.1),r,p:R(-.35,.35),w:.1})}
  heart(lv,ten){if(this.qt||!this.live())return;const t=this.t;if(t<(this.hn||0))return;this.hn=t+.2;lv=lv==null?.6:this._k(lv);ten=this._k(ten);const g=SSnd.G.heart*(.3+.7*lv),d=.27-.11*ten;this.play('lub',{t,g,r:.95+.1*ten});this.play('lub',{t:t+d,g:g*.68,r:1.22+.12*ten})}
  back(){if(this.qt||!this.live())return;const t=this.t,G=SSnd.G.back,R=this._r;this.play('zhen',{t,g:G*.9,r:1.16,w:.2,D:[.3,.14]});this.play('kou',{t,off:.074,g:G*.7,r:1.12,w:.3});this.play('silk',{t:t+.01,g:G*.7,r:.8,w:.2});if(this._rd('he'))this.play('he',{t:t+.03,i:0,g:G*.7,r:1.12,w:.3})}
  gong(){if(this.qt||!this.live())return;const t=this.t,G=SSnd.G.luo;if(this.gv)this.gv.stop(.1);this.gv=this.play('luo',{t,g:G,w:.3});this.play('zhen',{t,g:G*.7,w:.2});this.play('cha',{t,g:G*.4,w:.15});if(this.fi)this.fi.hot=1}
  gongEnd(){if(this.fi)this.fi.hot=0;const g=this.gv;this.gv=null;if(this.qt||!this.live()||!g)return;g.stop(.22);this.play('cha',{g:SSnd.G.luo*.16,r:.8,D:[.03,.03]});this.play('zg',{g:SSnd.G.luo*.3,r:.7,D:[.05,.04],w:.1})}
  /* ---------- 半拍：80 毫秒之内什么都没有了，只剩很轻很低的一下。这时候手还在狂点也不出声 ---------- */
  hush(){this.fo=false;this.fi=null;this.gv=null;this.qt=true;if(!this.live())return;const t=this.t,b=this.b,F=(g,v)=>{g.cancelScheduledValues(t);g.setTargetAtTime(v,t,.013)};F(b.d.gain,0);F(b.w.gain,0);F(b.h.gain,0);F(this.rg.gain,0);F(this.ag.gain,0);this.still=true;this.shut=true;b.x=1;for(const v of[...this.V])v.stop(.09);this._bus();
    this.play('lub',{t:t+.2,g:SSnd.G.still,r:.7,f:420})}
  /* ---------- 手背砸在石桌上。v 1 普通，2 决赛 ---------- */
  slam(v){if(!this.live())return;const t=this.t,G=SSnd.G,big=v>1;this.fo=false;if(this.fi)this._fe(.04);if(this.gv){this.gv.stop(.05);this.gv=null}const q=this.rg.gain;this._open();q.cancelScheduledValues(t);q.setTargetAtTime(1,t,.002);
    const h=this.b.h;this.play('slam',{t,g:G.slam,w:.16,to:h});if(this._rd('hou'))this.play('hou',{t:t+(big?.4:.44),g:G.hou*(big?1.2:1),w:.2,f:3000});                    // 吼声压暗一点：三千赫兹以上留给碎石
    if(big){this.play('slam',{t:t+.42,g:G.slam*.5,r:.76,w:.2,to:h});this.play('zhen',{t:t+.42,g:G.slam*.4,r:.8,w:.2});this.play('luo',{t:t+.03,g:G.slam*.22,r:.74,w:.25});if(this._rd('hou'))this.play('hou',{t:t+1.15,g:G.hou,r:.93,w:.2,f:3400})}
    this._again('slam');this._again('hou');if(this.still){this.still=false;const g=this.ag.gain;g.setTargetAtTime(this.as?G.amb:0,t+1.5,1.2)}}
  rubble(v){if(!this.live()||!this._rd('shi'))return;v=v==null?1:Math.max(0,Math.min(2,+v||0));const t=this.t,R=this._r;for(let i=0,n=1+Math.round(v);i<n;i++)this.play('shi',{t:t+i*R(.18,.5),g:SSnd.G.shi*(.4+.5*v)*(1-.25*i),r:R(.8,1.2),p:R(-.6,.6),w:.2})}
  /* ---------- 赢 ---------- */
  win(level){if(!this.live())return;this._wake(1.4);const t=this.t,G=SSnd.G.win*(level>1?1.12:.86),R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+R(0,.002),g:G*g,r:r||1,w:.2},o));v.W=1;return v},hit=(d,g)=>{s(d,'zhen',g);s(d,'cha',g*.4,1,{D:[.25,.2]})},L=(d,n,g,T)=>s(d,'hl',g,Math.pow(2,n/12),{D:[T,.09],w:.3}),H=(d,n,g,T)=>s(d,'hh',g,Math.pow(2,n/12),{D:[T,.08],w:.3});
    for(const v of this.V)if(v.W)v.stop(.15);else if(v.k==='slam'||v.k==='hou'||v.k==='shi')v.f.gain.setTargetAtTime(.32,t,.1);          // 砸桌子的吼声还没退：先让开；上一次的庆祝还没完：先收掉，不叠成一团
    if(!(level>1)){s(0,'gu',.8);s(.15,'zg',.5,1.1);s(.3,'zg',.6,1.1);hit(.45,1);s(.45,'luo',.35,1.25,{D:[.7,.4]});L(.45,0,.4,.6);L(.45,7,.34,.6);H(.45,-7,.3,.55);H(.45,0,.22,.55);if(this._rd('hao'))s(.5,'hao',.7);return}
    /* 擂主：鼓先滚起来，号角一步一步往上走，最高那个音跟大锣一起落下来（离叫它 2.07 秒），全场跟着大鼓喝三声，再一起炸开 */
    const q=.17,b=.54,e=b+9*q,p=.62,sw=(v,g)=>{const a=v.v.gain,x=t+e;a.cancelScheduledValues(x+.01);a.setValueAtTime(g,x+.02);a.setTargetAtTime(g*.42,x+.09,.1);a.setTargetAtTime(g*.95,x+.6,.5);a.setTargetAtTime(0,x+2.3,.16)};for(let j=0;j<10;j++)s(j*.052,'zg',.14+.05*j,1+.01*j,{p:j&1?.3:-.3});
    hit(b,.9);s(b,'luo',.4,1);for(const[i,n,g,T]of[[0,0,.36,.2],[1.5,0,.28,.07],[2,7,.4,.44],[5,5,.34,.13],[6,7,.37,.13],[7,9,.4,.3]])H(b+i*q,n-7,g,T);for(const[i,n,T]of[[0,0,.75],[0,7,.75],[5,5,.3],[5,12,.3],[7,-5,.3],[7,2,.3]])L(b+i*q,n,.26,T);
    for(const[k,n,g]of[['hl',0,.26],['hl',7,.22],['hh',-3,.2],['hh',0,.22],['hh',5,.4]])sw(s(e,k,g,Math.pow(2,n/12),{t:t+e,w:.3}),G*g);
    hit(b+5*q,.6);hit(b+7*q,.7);for(let j=0;j<6;j++)s(b+7.6*q+j*.04,'zg',.2+.07*j,1.05,{p:j&1?.3:-.3});hit(e,1.25);s(e,'luo',.62,.86);const hs=this._rd('he');
    for(const j of[1,2,3]){s(e+j*p,'gu',.6+.12*j,.95);s(e+j*p,'zhen',.3+.12*j);if(hs)s(e+j*p,'he',.42+.1*j,.97+.02*j,{i:j%3,w:.26})}hit(e+4*p,1.15);s(e+4*p,'luo',.5,1.05);if(this._rd('hou'))s(e+.05,'hou',.34);if(this._rd('hao')){s(b+.1,'hao',.3);s(e+4*p+.02,'hao',.62,.97)}}
  /* ---------- 小动作 ---------- */
  draw(){if(!this.live())return;if(this.dv)this.dv.stop(.03);this.dv=this.play('pai',{g:SSnd.G.draw,r:this._r(.97,1.04),w:.14})}
  ui(){if(!this.live())return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04)});this.play('zg',{t,g:G*.3,r:1.6,D:[.03,.02]})}
  swish(){if(!this.live())return;this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 工具箱：随机数、走势、滤波、敲击、气流、鼓皮、人的喉咙。都是一个个取样算，不靠浏览器的发声零件，每台手机出来的都一样 ---------- */
  static kit(seed,SR=48000){
    let s=(seed||Math.random()*4e9)|0||1;
    const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
    buf=(sec,ch=1)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*SR))),
    /* 几个点连成一条圆滑的走势 */
    seg=p=>t=>{if(t<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(t<p[i][0]){const a=p[i-1],b=p[i],k=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*k*k*(3-2*k)}return p[p.length-1][1]},
    /* 首尾相接的随机起伏：x 从 0 到 1 刚好一圈，拿来做不断的循环 */
    wob=(h0,h1,k)=>{const a=Array.from({length:k},()=>[Math.round(U(h0,h1)),U(0,6.283),U(.5,1)/Math.sqrt(k*.5)]);return x=>{let y=0;for(const h of a)y+=h[2]*Math.cos(6.28318*h[0]*x+h[1]);return y}},
    /* 会动的滤波器：低通、带通、高通 */
    flt=()=>{let a=0,b=0,k=1,g1=0,g2=0,g3=0;return{set(f,q){const g=Math.tan(Math.PI*Math.min(.45,f/SR));k=1/q;g1=1/(1+g*(g+k));g2=g*g1;g3=g*g2},
      bp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return k*p},lp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return l},hp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return x-k*p-l}}},
    /* 敲响一个分音：g 多大、T 几秒衰减到听不见、gl 一开始音高偏多少 */
    mode=(d,t,f,g,T,o={})=>{const i0=t*SR|0,n=Math.min(d[0].length-i0,T*1.15*SR|0),r=Math.exp(-6.9/(T*SR)),at=(o.a||.0004)*SR,p=o.p||0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];let x=o.c?0:1,y=o.c?1:0,c=0,q=0;if(f>SR*.45)return;
      for(let i=0;i<n;i++){if((i&63)===0){const w=6.28318*f*(1+(o.gl?o.gl*Math.exp(-i/SR/(o.gt||.05)):0))/SR;c=Math.cos(w)*r;q=Math.sin(w)*r}const z=c*x-q*y;y=q*x+c*y;x=z;const v=i<at?y*i/at:y;A[i0+i]+=v*gl;if(B)B[i0+i]+=v*gr}},
    /* 一口噪声：从 f 扫到 f1；音量已经按频宽补过，g 就是听起来多大 */
    burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=Math.min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=Math.exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
      for(let i=0;i<n;i++){if((i&31)===0){const h=f*Math.pow(f1/f,Math.min(1,i/n*1.5));F.set(h,q);cm=.62*Math.sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    /* 一面真的鼓皮：圆皮的共振不成倍数；敲在哪里（x0：0 正中，1 鼓边）决定哪几个响得多；一槌下去皮绷紧，所以先高后低。hd 鼓槌多硬（只听得到多少赫兹以下）。再加木头鼓腔和鼓槌碰皮那一下 */
    J=(m,x)=>{let y=0;for(let i=0;i<24;i++){const a=(i+.5)/24*3.14159;y+=Math.cos(m*a-x*Math.sin(a))}return y/24},
    ZR=[[0,2.405],[1,3.832],[2,5.136],[0,5.52],[3,6.38],[1,7.016],[4,7.588],[2,8.417],[0,8.654],[5,8.771],[3,9.761],[6,9.936],[1,10.173],[4,11.065],[2,11.62],[0,11.792],[5,12.339],[3,13.015],[1,13.324],[6,13.589]],
    skin=function*(d,t,f,x0,g,T,hd,o={}){const p=o.p||0,bd=o.b==null?1:o.b;let y=0;for(const[m,z]of ZR){if(++y%5===0)yield;const F=f*z/2.405*U(.992,1.008),a=J(m,z*x0)/Math.abs(J(m+1,z))*(m?.85/(1+.18*m):.5)*Math.pow(2.405/z,.38)*Math.exp(-F*F/hd/hd);if(Math.abs(a)>.003)mode(d,t,F,g*a,T*(m?1:.86)/(1+Math.pow(F/260,1.3)),{gl:.3*Math.exp(-F/260)+.05,gt:.036,a:.0013,p})}
      yield;for(let i=0;i<24;i++){const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*Math.pow(5.8*f/F,.9)*U(.4,1.2)*Math.exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}                          // 再往上是密密麻麻一片，又短又轻：这才是"皮"的声音
      yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*Math.pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
      burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
    /* 一个人喊一声：嗓子一下下地开合，越用力越粗、每一下大小都不一样，再经过嘴巴的四个共振。A、B 是嘴形从哪里变到哪里，b 音高，f 音高的走势，a 起头，r 收尾，k 多沙哑 */
    vox=function*(d,t0,T,o){const i0=t0*SR|0,n=Math.min(d[0].length-i0,T*SR|0),F=[flt(),flt(),flt(),flt()],w=wob(3,9,4),A=o.A,B=o.B,p=o.p||0,gl=o.g*Math.min(1,1-p),gr=o.g*Math.min(1,1+p),K=7*SR/48e3,R=d[1];let ph=0,f=o.b,e=0,jt=0,lp=0,sb=1;
      for(let i=0;i<n;i++){const t=i/SR;if((i&4095)===4095)yield;if((i&31)===0){const x=i/n,m=Math.min(1,Math.max(0,(x-.2)/.45));for(let q=0;q<4;q++)F[q].set((A[q]+(B[q]-A[q])*m)*o.s,[3.3,5.5,7,7][q]);f=o.b*o.f(x)*(1+.014*w(x));e=Math.min(1,t/o.a)*Math.pow(Math.min(1,(1-x)/o.r),1.4)}
        jt+=(rn()-jt)*.01;ph+=f*(1+jt*.6)/SR;if(ph>=1){ph-=1;sb=1-o.k*(rn()*.5+.5)}const z=ph<.52?Math.sin(ph/.52*3.1416)*ph*sb:0,y=(z-lp)*K+rn()*(t<.045?.22:.07);lp=z;const v=(F[0].bp(y)+F[1].bp(y)*1.1+F[2].bp(y)*.85+F[3].bp(y)*.5)*e;d[0][i0+i]+=v*gl;if(R)R[i0+i]+=v*gr}},
    /* 把一个人放进人群里：t 几秒、r 快慢、g 多大、p 左右、f 远近（远的闷）；wr 就绕回开头，做循环用 */
    put=(d,x,t,r,g,p,f,wr)=>{const N=d[0].length,i0=t*SR|0,n=x.length/r|0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];let y=0;for(let i=0;i<n;i++){let j=i0+i;if(j>=N){if(!wr)break;j-=N}const a=i*r,h=a|0,z=x[h]+((x[h+1]||0)-x[h])*(a-h);y+=(z-y)*f;A[j]+=y*gl;B[j]+=y*gr}},
    /* 铜管：嘴唇抖出来的尖齿，越用力高音越多；m 个人一起吹，起头不会整整齐齐 */
    brass=function*(T,f,m,br){const d=buf(T,2);for(let v=0;v<m;v++){const F=flt(),H=flt(),P=flt(),t0=v*U(.004,.014),w=wob(12,17,2),w2=wob(2,7,4),df=1+U(-.004,.004),p=m>1?(v/(m-1)*1.1-.55):0,n=d[0].length,i0=t0*SR|0;let ph=U(0,1),e=0,st=0;H.set(1050,1.1);
        for(let i=0;i+i0<n;i++){if((i&4095)===4095)yield;if((i&31)===0){const t=i/SR,x=i/n;e=Math.min(1,t/.045)*(.82+.18*Math.exp(-t/.12)+.1*Math.min(1,t/1.2))*Math.min(1,(T-t0-t)/.25);const c=f*(1.6+br*Math.pow(e,1.6)*(1+.5*Math.exp(-t/.09)));F.set(c,.7);P.set(c*1.6,.6);st=f*df*(1-.045*Math.exp(-t/.022)+.0035*w(x)*Math.min(1,t/.6)+.002*w2(x))/SR}
          ph+=st;if(ph>=1)ph-=1;let y=2*ph-1;if(ph<st){const a=ph/st;y-=a+a-a*a-1}else if(ph>1-st){const a=(ph-1)/st;y-=a*a+a+a+1}y=P.lp(F.lp(y+rn()*.05));y=(y+H.bp(y)*.9)*e;d[0][i0+i]+=y*Math.min(1,1-p);d[1][i0+i]+=y*Math.min(1,1+p)}yield}
      return d},
    norm=(d,p=.95)=>{let m=0;for(const c of d)for(let i=0;i<c.length;i++){const v=c[i]<0?-c[i]:c[i];if(v>m)m=v}m=p/(m||1);for(const c of d)for(let i=0;i<c.length;i++)c[i]*=m;return d},
    fade=(d,sec)=>{const n=sec*SR|0;for(const c of d)for(let i=0;i<n;i++)c[c.length-1-i]*=i/n;return d},
    /* 并排的几个版本：每个都弄成一样大，尾巴各自收干净 */
    cut=(d,[N,L],fd=.012)=>{for(let s=0;s<N;s++){const a=Math.round(s*L*SR),b=Math.min(d[0].length,Math.round((s+1)*L*SR)),f=fd*SR|0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++)m=Math.max(m,Math.abs(c[i]));for(const c of d)for(let i=a;i<b;i++)c[i]*=.95/m*Math.min(1,(b-1-i)/f)}return d};
    return{SR,rn,U,buf,seg,wob,flt,mode,burst,skin,vox,put,brass,norm,fade,cut}}
  /* 先请十几个人各喊一次（每个人的嗓子、快慢、喊的字都不一样），之后的人群都是拿这些人再叠出来的 */
  static VW={a:[830,1290,2650,3500],o:[540,930,2500,3350],e:[600,1780,2600,3500],i:[390,2080,2900,3600],u:[420,830,2350,3300],h:[700,1300,2600,3500]};
  static*mob(k){if(SSnd.VO)return SSnd.VO;const V=SSnd.VW,o=[];for(const[i,w]of['aa','ao','oa','ei','aa','ao','aa','oo','ea','ao','aa','oa','ae','aa'].entries()){const fe=i%5===4,T=k.U(1.5,2.3),d=k.buf(T);
      yield*k.vox(d,0,T,{b:fe?k.U(235,290):k.U(150,225),A:V[w[0]],B:V[w[1]],s:fe?1.14:k.U(.93,1.04),f:k.seg([[0,.8],[.1,1.15],[.35,k.U(1.2,1.5)],[.7,k.U(1,1.25)],[1,.72]]),a:k.U(.03,.07),r:.5,k:k.U(.35,.75),g:1});o.push(k.norm(d)[0]);yield}return SSnd.VO=o}
  /* ---------- 每一样东西的声音怎么算。函数里的 yield 是让画面喘口气：每次只算几毫秒 ---------- */
  static MK={
    /* 石殿的回音：几根石柱、几面石墙先清清楚楚地弹回来，再糊成一片，高音先死 */
    *ir(k){const sr=k.SR,T=2.2,n=T*sr|0,d=k.buf(T,2),p=1-Math.exp(-6.28*300/sr),q=1-Math.exp(-6.28*2800/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=(a*1.15*Math.exp(-t*2.5)+(b-a)*Math.exp(-t*3.1)+(x-b)*.5*Math.exp(-t*7))*(1-Math.exp(-t/.04));if((i&16383)===0)yield}
        for(const[t,g]of h?[[.0145,.8],[.0235,.64],[.0385,.52],[.057,.42],[.083,.3],[.118,.2]]:[[.0115,.85],[.0195,.68],[.0325,.52],[.049,.44],[.071,.32],[.104,.22]]){const i0=t*sr|0,m=sr*.0012|0;for(let i=0;i<m*4;i++)c[i0+i]+=k.rn()*g*1.5*Math.exp(-i/m)}let E=0;for(let i=0,m=sr*.25|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/Math.sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 石殿：很低的风、几根柱子之间在共鸣；火盆呼呼地抖，零零碎碎地爆几下。一圈八秒，另一层用别的速度放，就不会听出重复 */
    *amb(k){const S=k.SR,n=S*8,d=k.buf(8,2);for(const c of d){const x=new Float32Array(n);for(let i=0;i<n;i++){x[i]=k.rn();if((i&65535)===0)yield}
      for(const[f,q,g,h0,h1,dp]of[[130,.6,1.1,1,6,.75],[82,16,1.2,1,6,.75],[123,20,1.1,1,6,.75],[185,18,.8,1,6,.75],[277,14,.6,1,6,.75],[420,.8,.34,24,90,.7],[1300,.7,.09,30,140,.8]]){const F=k.flt(),w=k.wob(h0,h1,h0>9?12:4);F.set(f,q);let e=1;const cm=Math.sqrt(q/f)*7;
        for(let j=-12800;j<n;j++){const i=j<0?j+n:j;if((j&63)===0){e=Math.exp(dp*w(i/n))*g*cm;if((j&16383)===0)yield}const y=F.bp(x[i])*e;if(j>=0)c[j]+=y}}}
      for(let i=0;i<34;i++){let t=k.U(.05,7.6);const p=k.U(-.7,.7);for(let m=1+k.U(0,3)|0;m--;){const f=k.U(1100,5200);k.burst(d,t,k.U(.003,.012),f,f*.7,1.8,k.U(.1,.6),{a:.0003,p});t+=k.U(.008,.07)}}return k.norm(d)},
    /* 大鼓：三槌，落点都不一样 */
    *gu(k){const L=SSnd.SL.gu,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){yield*k.skin(d,s*L[1],[70,69,71][s],[.16,.24,.1][s],1,1.5,[620,700,560][s]);yield}return k.cut(d,L,.1)},
    /* 中鼓：小一点、紧一点，滚起来的时候听得清楚一颗颗 */
    *zg(k){const L=SSnd.SL.zg,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){yield*k.skin(d,s*L[1],[126,122,130,124][s],[.3,.42,.24,.5][s],1,.8,[1000,1150,900,1250][s]);yield}return k.cut(d,L,.04)},
    /* 一排七面鼓一起擂下去：每个人差几毫秒 */
    *zhen(k){const d=k.buf(2,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3],[.0235,133,.36,.34,.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.6,800,{p,b:1.35});yield}
      const n=.6*k.SR|0;let ph=0;for(let i=0;i<n;i++){const t=i/k.SR;ph+=6.28318*(44+62*Math.exp(-t/.04))/k.SR;const y=Math.tanh(Math.sin(ph)*2.4)*Math.exp(-t/.12)*Math.min(1,t/.002)*.36;d[0][i]+=y;d[1][i]+=y}return k.norm(k.fade(d,.2))},
    /* 鼓边：槌子敲在木头上 */
    *ke(k){const L=SSnd.SL.ke,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){const r=k.U(.92,1.08);for(const[f,g,T]of[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]])k.mode(d,s*L[1],f*r*k.U(.98,1.02),g,T,{gl:.05,gt:.006});k.burst(d,s*L[1],.007,3000,2000,.9,.6,{a:.0002})}return k.cut(d,L)},
    /* 甲：金属臂甲一紧。几片甲一片压一片地扣上，中间隔几毫秒；底下有皮革和手臂那一下闷的 */
    *jia(k){const L=SSnd.SL.jia,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t0=s*L[1]+.0004,b=U(600,860);let t=0;for(let j=0,m=2+(k.rn()>0?1:0);j<m;j++){const g=[1,.6,.4][j]*U(.85,1.1),f=b*[1,1.23,.87][j]*U(.97,1.03);
          for(const[x,a,T]of[[1,.7,.055],[1.51,.7,.05],[2.27,.8,.042],[2.96,.7,.036],[4.13,.55,.028],[5.7,.34,.02],[7.6,.18,.013]])k.mode(d,t0+t,f*x*U(.985,1.015),a*g*.5,T*U(.8,1.2),{a:.00025});k.burst(d,t0+t,.007,4400,2800,.8,1*g,{a:.00015});t+=U(.006,.017)}
        k.mode(d,t0,U(185,225),.5,.05,{gl:.3,gt:.01,a:.0012});k.mode(d,t0,U(330,390),.5,.035,{gl:.2,gt:.01,a:.001});k.burst(d,t0,.035,520,330,.8,.5,{a:.0012});yield}return k.cut(d,L)},
    /* 乙：玉石碰金属。玉那一下又脆又干净，后面带一点金边的亮 */
    *yu(k){const L=SSnd.SL.yu,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t0=s*L[1]+.0004,b=U(1480,1980),t=U(.004,.012),f=U(2700,3300);for(const[x,a,T]of[[1,.8,.055],[1.27,.55,.05],[1.53,.7,.046],[2.08,.45,.038],[2.42,.5,.034],[3.1,.36,.026],[3.66,.32,.022],[5.2,.22,.015]])k.mode(d,t0,b*x*U(.97,1.03),a*.6*U(.7,1.2),T*U(.8,1.2),{a:.0002});
        for(const[x,a,T]of[[1,.34,.085],[1.007,.24,.08],[1.48,.26,.06],[1.83,.16,.05],[2.21,.16,.04]])k.mode(d,t0+t,f*x,a*.7,T,{a:.0002});k.burst(d,t0,.007,4600,3000,.7,.95,{a:.00015});k.burst(d,t0+t,.005,6800,5200,.9,.42,{a:.00015});k.mode(d,t0,U(290,350),.42,.035,{gl:.25,gt:.008,a:.0008});yield}return k.cut(d,L)},
    /* 扣上臂甲：卡榫嗒嗒嗒地拉紧，然后"锵"地锁住 */
    *kou(k){const d=k.buf(.9),U=k.U;for(const[t,g]of[[0,.3],[.024,.38],[.045,.46],[.062,.52]]){const f=U(1900,2500);for(const[x,a]of[[1,1],[1.62,.6],[2.4,.3]])k.mode(d,t,f*x,a*g*.4,.02,{a:.0002});k.burst(d,t,.006,3600,2500,1,g*.6,{a:.0002})}
      for(const[f,g,T]of[[212,.8,.13],[405,.7,.16],[633,.8,.24],[918,.7,.3],[1372,.6,.36],[1385,.3,.34],[2048,.5,.3],[2913,.34,.22],[4170,.2,.14],[5600,.1,.09]])k.mode(d,.078,f*U(.99,1.01),g*.6,T,{a:.0004});k.burst(d,.078,.02,3200,1700,.7,.9,{a:.0002});k.burst(d,.078,.07,620,380,.8,.7,{a:.0006});return k.norm(k.fade(d,.1))},
    /* 僵住：皮革和甲片被拧着，一卡一滑、一卡一滑 */
    *ning(k){const L=SSnd.SL.ning,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){let t=.004,y=0;const up=U(.8,1.2),T0=U(.62,.78);while(t<T0){const x=t/T0,g=Math.pow(Math.sin(Math.PI*Math.min(1,x*.96+.04)),.7)*U(.45,1.1),h=(1+.28*x)*up;for(const[f,a,T]of[[214,.5,.04],[392,.55,.036],[700,.42,.028],[1190,.24,.018]])k.mode(d,s*L[1]+t,f*h*U(.95,1.05),a*g*.5,T,{a:.001});
          for(let m=k.rn()>-.4?3:0;m--;){const f=[1130,1410,1780,2230,2760,3480,4390][U(0,7)|0];k.mode(d,s*L[1]+t,f*(.8+.2*h)*U(.93,1.07),U(.12,.34)*g*(f>3e3?.6:1),U(.01,.026),{a:.0004})}k.burst(d,s*L[1]+t,.018,U(600,1300),800,1.1,.4*g,{a:.001});t+=1/(24+56*Math.sin(x*3.1))*U(.7,1.4);if(++y%8===0)yield}}return k.cut(d,L,.05)},
    /* 心跳的一下：闷，但是 150 到 600 之间有东西，手机的小喇叭才放得出来 */
    *lub(k){const d=k.buf(.36);k.mode(d,0,58,.78,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.62,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,1,.13,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,1.25,.11,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,1.05,.08,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.8,{a:.004});return k.norm(k.fade(d,.03))},
    /* 大锣：一槌下去先是闷的，几十毫秒之后整面锣才"哗"地亮起来 */
    *luo(k){const d=k.buf(3.8,2),U=k.U;for(let i=0;i<18;i++){const f=92*Math.pow(1.155,i)*U(.985,1.015),g=.52*U(.65,1.1)*(i<2?.6:1),T=4.4-.11*i,p=U(-.35,.35);k.mode(d,0,f,g,T,{gl:.035,gt:.25,a:.002,p});k.mode(d,0,f*U(1.006,1.012),g*.5,T*.95,{gl:.035,gt:.25,a:.002,p:-p,c:1});yield}
      for(let i=0;i<92;i++){const x=U(0,1),f=1000*Math.pow(8,x);k.mode(d,0,f,U(.05,.16)*(1-.4*x),U(2.6,4.8)*(1-.42*x),{a:U(.015,.05)+.07*x,p:U(-.8,.8),c:i&1,gl:.012,gt:.3});if(i%3===2)yield}k.burst(d,0,1.7,3400,2300,.5,.16,{a:.08});yield;k.burst(d,0,.06,800,420,.7,.7,{a:.001});k.burst(d,0,.012,2800,1800,.8,.35,{a:.0003});return k.norm(k.fade(d,.6))},
    /* 铙钹 */
    *cha(k){const d=k.buf(1.3,2);for(let i=0;i<70;i++){k.mode(d,0,Math.pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.9,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return k.norm(k.fade(d,.1))},
    /* 衣袖、手臂带起的风 */
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*Math.sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return k.norm(k.fade(d,.04))},
    /* 签牌：一排木牌哗啦啦地翻过去，越来越慢，最后一张"啪"地定住 */
    *pai(k){const d=k.buf(1,2),U=k.U;let t=0,i=0;while(t<.4){const g=U(.3,.5),r=U(.9,1.15),p=U(-.5,.5);for(const[f,a,T]of[[980,1,.022],[1530,.7,.016],[2350,.4,.011]])k.mode(d,t,f*r,a*g*.6,T,{p});k.burst(d,t,.006,3400,2400,1,g*.6,{a:.0002,p});t+=.022+.05*Math.pow(t/.4,1.6)*U(.8,1.2);if(++i%6===0)yield}
      for(const[f,a,T]of[[340,.8,.09],[610,1,.07],[930,.8,.05],[1480,.5,.032],[2300,.28,.02]])k.mode(d,.45,f,a,T,{a:.0004});k.burst(d,.45,.02,2600,1500,.8,.9,{a:.0002});k.burst(d,.45,.06,520,340,.8,.6);return k.norm(k.fade(d,.1))},
    /* 一大群人齐声一喝（脚也一起跺下去）。第一个是开打的"喝——！"，后两个是跟着鼓点的"嘿！" */
    *he(k){const L=SSnd.SL.he,d=k.buf(L[0]*L[1],2),U=k.U,V=SSnd.VW;for(let s=0;s<L[0];s++){for(let v=0;v<15;v++)yield*k.vox(d,s*L[1]+U(0,v<4?.008:.034),(s?.27:.42)*U(.8,1.15),{b:U(165,250)*(v%7===6?1.45:1),A:s?V.e:V.h,B:s?V.i:V.a,s:U(.92,1.05),f:k.seg([[0,.92],[.16,1.28],[.5,1.2],[1,.7]]),a:.011,r:.6,k:U(.3,.65),g:U(.5,1)*.8,p:U(-.7,.7)});
        yield}k.cut(d,L,.05);for(let s=0;s<L[0];s++){const t=s*L[1];k.burst(d,t,.045,1500,900,.7,.22,{a:.008});k.mode(d,t+.004,104,.3,.12,{gl:.4,gt:.02,a:.003});k.mode(d,t+.004,236,.2,.07,{gl:.3,gt:.02,a:.002});k.burst(d,t+.004,.05,480,280,.8,.24,{a:.002})}return k.cut(d,L,.05)},
    /* 全场的吼声涌上来：近的先，远的后 */
    *hou(k){const V=yield*SSnd.mob(k),d=k.buf(4,2),U=k.U;for(let i=0;i<92;i++){const nr=i<18,lt=i>59;k.put(d,V[i%V.length],lt?U(.75,1.5):nr?U(0,.2):.05+.5*Math.pow(U(0,1),1.2),lt?U(.96,1.26):U(.86,1.16),nr?U(.42,.72):lt?U(.13,.27):U(.2,.5),U(-.9,.9),nr?.7:U(.18,.5));if(i%6===5)yield}
      k.burst(d,0,3.2,1150,800,.7,.5,{a:.4});yield;return k.norm(k.fade(d,.7))},
    /* 打的时候四周一直有人在喊：五秒一圈，绕回开头所以没有接缝 */
    *ren(k){const V=yield*SSnd.mob(k),d=k.buf(5,2),U=k.U;for(let i=0;i<84;i++){k.put(d,V[U(0,V.length)|0],U(0,5),U(.8,1.12),U(.2,.8),U(-.9,.9),U(.16,.45),1);if(i%6===5)yield}return k.norm(d)},
    /* "好——！"，再拍几下手 */
    *hao(k){const V=yield*SSnd.mob(k),W=SSnd.VW,d=k.buf(2.8,2),U=k.U;for(let v=0;v<14;v++)yield*k.vox(d,v<5?U(0,.05):U(.03,.3),U(.7,1.4),{b:v%5===4?U(280,350):U(150,215),A:W.a,B:W.o,s:v%5===4?1.13:U(.94,1.03),f:k.seg([[0,1],[.22,1.55],[.55,1.3],[1,.8]]),a:.04,r:.55,k:U(.2,.45),g:U(.5,.9),p:U(-.75,.75)});k.norm(d,2.4);
      for(let i=0;i<26;i++){k.put(d,V[i%V.length],U(.05,.9),U(.9,1.15),U(.14,.34),U(-.9,.9),U(.2,.5));if(i%6===5)yield}for(let i=0;i<60;i++){const t=.2+U(0,1)*2.2,f=U(850,2100);k.burst(d,t,U(.014,.03),f,f*.8,1.6,U(.12,.36)*(1-Math.max(0,t-1.4)*.7),{p:U(-.8,.8)});if(i%16===15)yield}return k.norm(k.fade(d,.4))},
    /* 长号和号角 */
    *hl(k){return k.norm(yield*k.brass(3,146.83,3,15))},
    *hh(k){return k.norm(yield*k.brass(3,440,3,7.5))},
    /* 碎石滚几下，停住 */
    *shi(k){const L=SSnd.SL.shi,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++)for(let j=0;j<5;j++){let t=U(0,.35),gp=U(.05,.13),g=U(.4,1);const f=U(900,2900),p=U(-.7,.7);while(t<1.1&&g>.03){k.mode(d,s*L[1]+t,f*U(.9,1.1),g*.6,U(.014,.04),{p});k.mode(d,s*L[1]+t,f*1.7*U(.95,1.05),g*.35,.014,{p});k.burst(d,s*L[1]+t,.01,f*1.5,f,1.2,g*.7,{a:.0003,p});t+=gp;gp*=U(.7,.92);g*=U(.6,.82)}yield}return k.cut(d,L,.08)},
    /* 砸：手甲先碰到石头，整条手臂的重量晚半步压下来 → 石板从中间裂开，裂纹往两边跑 → 大块的翻落 → 小碎石像雨一样撒下来。
       五层分开算，各自弄成一样大，再照分量混：不然最重那一下会把后面的细节全盖掉 */
    *slam(k){const D=4.4,d=k.buf(D,2),U=k.U,SR=k.SR,lay=function*(sec,g,dr,f){const e=k.buf(sec,2);yield*f(e);k.norm(e,1);yield;for(let h=0;h<2;h++){const a=e[h],b=d[h];const q=g/Math.tanh(dr);for(let i=0;i<a.length;i++){b[i]+=Math.tanh(a[i]*dr)*q;if((i&32767)===32767)yield}}yield};
      yield*lay(1.4,1,2.9,function*(d){for(const[t,g]of[[0,1],[.0017,.6],[.0038,.75],[.0061,.45],[.0089,.5]]){k.burst(d,t,.034,2700,1300,.5,2.1*g,{a:.0002,p:U(-.3,.3)});k.burst(d,t,.012,5600,3600,.6,1.1*g,{a:.00015,p:U(-.4,.4)})}for(let i=0;i<12;i++)k.mode(d,U(0,.008),U(700,2900),U(.12,.3),U(.03,.09),{p:U(-.6,.6)});yield;
        for(const[t,G,r]of[[0,1,1],[.045,.9,.83]]){for(const[f,g,T]of[[96,.62,.46],[143,.7,.44],[207,.9,.42],[288,1.1,.4],[395,1.25,.36],[534,1.2,.31],[716,1.05,.26],[968,.8,.2],[1310,.58,.15],[1770,.36,.11]])k.mode(d,t,f*r*U(.98,1.02),g*G,T,{gl:.12,gt:.02,a:t?.002:.0004,p:U(-.2,.2)});yield}
        const n=.7*SR|0;let ph=0;for(let i=0;i<n;i++){const t=i/SR;ph+=6.28318*(42+80*Math.exp(-t/.042))/SR;const y=Math.tanh(Math.sin(ph)*3)*Math.exp(-t/.11)*Math.min(1,t/.0012)*.6;d[0][i]+=y;d[1][i]+=y}yield;
        k.burst(d,0,.42,900,400,.5,2.1,{a:.0008});yield;k.burst(d,.045,.46,620,330,.55,1.5,{a:.003});yield;k.burst(d,0,.24,2300,1000,.6,1.7,{a:.0006})});
      /* 裂：先"喀啦"一大下，裂纹越跑越远、越来越疏 */
      const crk=(d,t0,T,n,g0,sp)=>{for(let i=0;i<n;i++){const x=Math.pow((i+U(.1,.9))/n,1.7),s=k.rn()<0?-1:1,f=Math.exp(U(7.2,8.8)),g=g0*(1-.75*x)*U(.35,1),p=s*Math.min(.95,sp*x+U(0,.25));k.burst(d,t0+T*x,U(.004,.014),f,f*.7,1.1,g,{a:.0001,p});k.mode(d,t0+T*x,f*U(.3,.6),g*.4,U(.008,.024),{a:.0001,p})}};
      yield*lay(1.4,.98,2.2,function*(d){for(const[t,g]of[[.122,1],[.1285,.6],[.247,.62],[.254,.34]]){k.burst(d,t,.075,2200,900,.6,1.7*g,{a:.00012,p:U(-.3,.3)});k.burst(d,t,.02,5600,3600,.6,1.2*g,{a:.0001,p:U(-.4,.4)});for(const f of[410,640,930,1380,2050,2950])k.mode(d,t,f*U(.95,1.05),.45*g,U(.05,.11),{a:.0002,p:U(-.4,.4)});yield}crk(d,.02,.09,18,.35,.6);crk(d,.13,.26,56,1,1);yield;crk(d,.42,.8,20,.36,1)});
      /* 大块的：先闷后滚，自己再弹一下 */
      yield*lay(2.4,.62,1.5,function*(d){for(const[t,g]of[[.35,1],[.47,.5],[.56,.72],[.71,.5],[.86,.56],[1.06,.36],[1.34,.28],[1.66,.18]]){const f=U(150,250)/(.6+.5*g)*(g<.5?1.5:1),p=U(-.85,.85),t1=t+U(-.02,.02);for(const[x,a,T]of[[1,1,.13],[1.63,1,.11],[2.4,.85,.085],[3.4,.62,.06],[4.8,.42,.04],[7.1,.24,.024]])k.mode(d,t1,f*x*U(.96,1.04),a*g*.6,T,{a:.0004,p});
          k.burst(d,t1,.06,1100,480,.7,g*1.1,{a:.0005,p});k.burst(d,t1,.014,3200,2000,.8,g*.9,{a:.00015,p});if(g>.3){const u=U(.07,.11);k.burst(d,t1+u,.03,1200,650,.8,g*.4,{p});k.mode(d,t1+u,f*2.3,g*.25,.05,{p})}yield}});
      yield*lay(3.7,.62,1.4,function*(d){for(let i=0;i<190;i++){const x=Math.pow(U(0,1),1.5),t=.2+x*2.9,f=U(1300,5800)*(1-.2*x),g=U(.1,.5)*Math.pow(1-x,.9)*Math.min(1,.35+x*6)+.02,p=U(-.95,.95);k.mode(d,t,f,g*.8,U(.008,.03),{p});k.mode(d,t,f*1.68,g*.4,.01,{p});k.burst(d,t,.008,f*1.4,f,1.2,g*.8,{a:.0002,p});if(U(0,1)<.45){const u=U(.03,.08);k.mode(d,t+u,f*1.03,g*.4,.014,{p});k.burst(d,t+u,.006,f*1.5,f,1.2,g*.3,{p})}if(i%14===13)yield}});
      /* 石粉慢慢落，裂缝里的金光低低地嗡起来 */
      yield*lay(D,.07,1,function*(d){k.burst(d,.12,2.2,3000,1700,.5,.5,{a:.12});yield;for(const[f,g]of[[146.8,.9],[220,.9],[293.7,.8],[440,.5],[587,.35]])k.mode(d,.25,f,g,2.6,{a:.6,p:U(-.4,.4)})});
      return k.norm(k.fade(d,.4))}
  };
}
// ===== 玩法：狂点、拉锯、砸下去、淘汰赛 =====
const KEY='sw1',NMAX=10;
const S={n:2,nm:[],snd:1,best:0,g:null,end:0,seen:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();
 S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,8)?k.n:2;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,99)?o.best:0;S.seen=o.seen?1:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.g=okGame(o.g)})();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>i<0?'石像':(S.nm[i]||'').trim()||CJK[i]+'号';

// —— 赛程 ——
// 两个人：t 'duo'，sc 各赢几局。三个人以上：t 'cup'，每一轮抽对手。一个人：t 'solo'，lv 第几关
// 淘汰赛：al 这一轮还在的人；pr 这一轮的对手 [坐下面的,坐上面的]；by 轮空的人；w 已经赢的人；out 出局的先后
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function drawRound(g){const a=shuffle(g.al);g.pr=[];g.w=[];g.i=0;g.by=-1;
 // 单数：轮空的人用抽的，但上一轮轮空过的不会再轮空
 if(a.length%2){const c=a.filter(x=>x!==g.lb),p=(c.length?c:a)[0];a.splice(a.indexOf(p),1);g.by=p}g.lb=g.by;for(let i=0;i<a.length;i+=2)g.pr.push([a[i],a[i+1]]);return g}
const newCup=n=>drawRound({t:'cup',n,rd:1,al:Array.from({length:n},(_,i)=>i),lb:-1,out:[],ph:'draw',ch:-1});
const pairOf=g=>g.t==='duo'?[0,1]:g.t==='solo'?[0,-1]:g.pr[g.i];
const isFinal=g=>g.t==='cup'&&g.pr.length===1&&g.by<0;
const roundName=g=>{const m=g.al.length;return m===2?'决赛':m<=4?'半决赛':'第'+CJK[g.rd-1]+'轮'};
// 打完一场：s 0 下面赢，1 上面赢
function score(g,s){const p=pairOf(g);g.ls=s;g.ph='res';if(g.t==='duo'){g.sc[s]++;g.k++}else if(g.t==='solo'){if(!s)S.best=Math.max(S.best,g.lv)}else{g.w.push(p[s]);g.out.push(p[1-s]);if(isFinal(g)){g.ch=p[s];g.ph='res'}}}
// 往下走：下一场、下一轮、或者擂主出来了
function advance(g){if(g.t==='duo'){g.ph='ready';return}if(g.t==='solo'){if(!g.ls)g.lv=Math.min(g.lv+1,99);g.ph='ready';return}
 if(g.ch>=0){g.ph='champ';return}g.i++;if(g.i<g.pr.length){g.ph='ready';return}g.al=g.w.slice();if(g.by>=0)g.al.push(g.by);g.rd++;drawRound(g);g.ph='draw'}
function okGame(g){try{if(!g||!['duo','cup','solo'].includes(g.t)||!['draw','ready','res','champ'].includes(g.ph))return null;
 if(g.t==='duo'){if(g.ph==='draw'||g.ph==='champ'||!Array.isArray(g.sc)||g.sc.length!==2||!g.sc.every(v=>isInt(v,0,9999)))return null;const k=g.sc[0]+g.sc[1];if(g.ph==='res'&&(!isInt(g.ls,0,1)||!g.sc[g.ls]))return null;return{t:'duo',sc:g.sc.slice(),k,ls:isInt(g.ls,0,1)?g.ls:-1,ph:g.ph}}
 if(g.t==='solo'){if(g.ph==='draw'||g.ph==='champ'||!isInt(g.lv,1,99)||(g.ph==='res'&&!isInt(g.ls,0,1)))return null;return{t:'solo',lv:g.lv,ls:isInt(g.ls,0,1)?g.ls:-1,ph:g.ph}}
 const n=g.n,id=a=>Array.isArray(a)&&a.every(x=>isInt(x,0,n-1))&&new Set(a).size===a.length;if(!isInt(n,3,NMAX)||!isInt(g.rd,1,9)||!id(g.al)||g.al.length<2||!id(g.out)||!id(g.w)||!Array.isArray(g.pr)||!g.pr.length||!g.pr.every(p=>Array.isArray(p)&&p.length===2)||!isInt(g.i,0,g.pr.length-1)||!isInt(g.by,-1,n-1)||!isInt(g.lb,-1,n-1)||!isInt(g.ch,-1,n-1))return null;
 const pl=g.pr.flat();if(g.by>=0)pl.push(g.by);if(!id(pl)||pl.length!==g.al.length||!pl.every(x=>g.al.includes(x)))return null;const dn=g.ph==='res'||g.ph==='champ'?g.i+1:g.i;if(g.w.length!==dn||!g.w.every((x,k)=>g.pr[k].includes(x)))return null;if(g.ph==='draw'&&g.i)return null;if(g.ph==='res'&&(!isInt(g.ls,0,1)||g.w[g.i]!==g.pr[g.i][g.ls]))return null;
 const fin=g.pr.length===1&&g.by<0&&dn===1;if(fin?g.ch!==g.w[0]:g.ch!==-1)return null;if(g.ph==='champ'&&!fin)return null;if(g.out.length!==n-g.al.length+dn||g.out.slice(0,n-g.al.length).some(x=>g.al.includes(x))||g.out.slice(n-g.al.length).some((x,k)=>!g.pr[k].includes(x)||x===g.w[k]))return null;
 return{t:'cup',n,rd:g.rd,al:g.al.slice(),lb:g.lb,out:g.out.slice(),ph:g.ph,ch:g.ch,pr:g.pr.map(p=>p.slice()),w:g.w.slice(),i:g.i,by:g.by,ls:isInt(g.ls,0,1)?g.ls:-1}}catch(e){return null}}

// —— 一场比赛：只算力气，不管画面（测试的时候单独跑几万场） ——
// e 两边现在一秒点几下；th 手的角度，负是下面的人赢，正是上面的人赢；两边用完全一样的算法
const TAUE=.42,BRK=.86,GONG=2.5;
class Duel{
 constructor(pin,gongs){this.P=pin;this.th=0;this.v=0;this.e=[0,0];this.n=[0,0];this.last=[-9,-9];this.t=0;this.gs=gongs;this.gong=false;this.over=-1;this.win=[[],[]];this.mx=[0,0];this.far=[0,0]}
 // 每点一下。几根手指同时拍下去（隔不到七十毫秒）只算一点点，所以多用手指没有便宜占
 tap(s,now){const w=clamp((now-this.last[s])/.070,.10,1);this.last[s]=now;this.n[s]++;this.e[s]+=w/TAUE;const q=this.win[s];q.push(now);while(q.length&&now-q[0]>1)q.shift();if(q.length>this.mx[s])this.mx[s]=q.length;return w}
 step(dt){if(this.over>=0)return;this.t+=dt;const e=this.e,k=Math.exp(-dt/TAUE);e[0]*=k;e[1]*=k;this.gong=this.gs.some(g=>this.t>=g&&this.t<g+GONG);
  const d=(e[1]-e[0])/(e[0]+e[1]+4),G=3*(1+Math.max(0,this.t-8)*.15)*(this.gong?2:1);let u=d*G;const a=this.th/this.P;if(u*this.th>0)u*=1-.85*a*a;
  // 打到四十五秒还没分出来：手滑得更厉害，往哪边歪就往哪边倒，不会一直打不完
  if(this.t>45)u+=a*(this.t-45)*.12;
  this.v+=(u-this.v)*(1-Math.exp(-dt/.10));this.th+=this.v*dt;const b=this.P*BRK;this.far[0]=Math.min(this.far[0],this.th);this.far[1]=Math.max(this.far[1],this.th);if(Math.abs(this.th)>=b){this.th=Math.sign(this.th)*b;this.over=this.th<0?0:1}}}
// 锣什么时候响：开打之前就抽好
function gongTimes(){const g=[];let t=4.5+fair(26)/10;while(t<90){g.push(t);t+=GONG+4.5+fair(31)/10}return g}
// 石像：一关比一关快，偶尔会喘一口气
const aiRate=lv=>4.2+.55*lv;

// —— 现在演到哪里 ——
let busy=false,mode='boot',dl=null;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const A={ts:1,shake:0,shT:0,cam:null,ten:0,eff:0,cut:0,hold:[false,false],lock:[false,false],push:0,rel:0,ai:null,sl:null,orb:0,pk:new Spr(0,520,22),dl:0};
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const shake=a=>{if(calm.matches)a*=.3;A.shake=Math.max(A.shake,a)};
// 喇叭自己慢多少（接蓝牙音箱会慢一两百毫秒）：声音提早这么多叫，听到的那一刻才跟画面同一格
const HT=(typeof SSnd!=='undefined'&&SSnd.HIT)||{},spk=()=>{const v=sfx.lag();return typeof v==='number'&&v>0?v:0};

// —— 开新的一场 ——
function start(n){S.n=n;S.g=n===1?{t:'solo',lv:1,ls:-1,ph:'ready'}:n===2?{t:'duo',sc:[0,0],k:0,ls:-1,ph:'ready'}:newCup(n);save();enter()}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);V.grey=g.t==='solo'?1:0;if(g.ph==='draw')showDraw();else if(g.ph==='ready')toReady();else if(g.ph==='champ'){champPose(true);setM('champ')}else{poseWon(g.ls);setM('res')}}
function toReady(){const g=S.g;dl=null;A.hold=[false,false];A.lock=[false,false];V.grey=g.t==='solo'?1:0;if(FZ.on||Math.abs(D.th)>.02)heal();setM('ready')}
// 重开网页时：直接摆成砸完的样子
function poseWon(s){const sg=s?1:-1,h=hitAt(sg);shatter(h[0],h[1],1+fair(1e9));FZ.on=true;FZ.t=9;poseF();D.th=sg*(AR.pin+.03);V.glow=.8;rubbleAt(h)}
function rubbleAt(h){for(let i=0;i<26;i++){const a=R(0,TAU),r=.2+1.3*Math.pow(Math.random(),1.4),s=R(.016,.05);rock({p:[h[0]+Math.cos(a)*r,h[1]+Math.sin(a)*r,s*.55],v:[0,0,0],w:[0,0,0],s,s0:s,rest:true})}}
// 手背砸在桌上的哪一点
function hitAt(sg){const p=M4.pt(around(M4.Y(sg*AR.pin)),AR.grip.c);return[p[0]+sg*.03,p[1]]}

// —— 按住 → 三二一 → 开 ——
let cdS=null;
function setHold(s,on,lock){if(mode!=='ready'&&mode!=='count')return;if(A.hold[s]===on)return;if(!on&&A.lock[s])return;A.hold[s]=on;if(lock)A.lock[s]=true;if(on){sfx.ready(s);haptic(16);D.kick[s]=1;shake(.0025)}ui.hold();
 const all=A.hold[0]&&(A.hold[1]||S.g.t==='solo');if(all&&mode==='ready')count();else if(!all&&mode==='count'){cdS&&cdS.kill();cdS=null;sfx.fight(false);setM('ready');ui.say(s,'放手了，重新按住');V.dim=1}}
function count(){setM('count');const T=cdS=seq(),st=.78,lg=spk();if(S.g.t==='solo')A.hold[1]=true;
 for(let i=0;i<3;i++){const t=.30+i*st;T.at(Math.max(0,t-(HT.count??.004)-lg),()=>sfx.count(3-i)).at(t,()=>{ui.both(String(3-i),'num');haptic(24+i*8);shake(.004+.002*i);D.kick=[.8,.8];dustRing(.5,8,.10)}).tw(t,st*.9,k=>{A.push=mix(.03*i,.03*(i+1),EZ.out3(k))})}
 const g=.30+3*st;T.at(Math.max(0,g-(HT.go??.01)-lg),()=>sfx.go()).at(g,()=>fight())}
function fight(){cdS=null;dl=new Duel(AR.pin,gongTimes());dl.t0=performance.now()/1000;A.ten=0;A.eff=0;A.dn=[0,0];A.gg=false;A.idle=0;A.ai=S.g.t==='solo'?{t:.35,r:aiRate(S.g.lv),b:0,k:0}:null;setM('fight');ui.both('开！','go');haptic([40,30,70]);shake(.010);wave([0,0,.9],.03,.5,.9);sfx.fight(true);seq().tw(0,.4,k=>{A.push=.09*(1-k)},EZ.out2);burst([0,0,1.2],22,GC[0],2.4);if(!S.seen){S.seen=1;save()}}
// —— 每点一下 ——
let hapT=0;
function hit(s,x,y,now){if(mode!=='fight'||!dl||dl.over>=0)return;const w=dl.tap(s,now);D.kick[s]=Math.max(D.kick[s],.35+.65*w);const k=clamp(dl.e[s]/12),sg=s?1:-1;A.pk.v+=sg*(.10+.30*w);A.idle=0;
 sfx.tap(s,k);const p=x==null?[sg*R(.2,.6),(s?1:-1)*R(.8,1.5)]:onTable(x,y);ripple(p[0],p[1],s);D.hp[s]=[p[0],p[1],.10];D.hit[s]=.16+.10*k;if(now-hapT>.075){hapT=now;haptic(8)}
 sparks(p,s,2+Math.round(3*k));
 // 臂甲之间磨出来的火星
 if(Math.random()<.5+.5*k){const c=M4.pt(D.Mh,AR.grip.c);for(let i=0;i<2+5*k;i++){const a=R(0,TAU),v=R(.7,3.1);emit({x:c[0]+R(-.22,.22),y:c[1]+R(-.22,.22),z:c[2]+R(0,.32),vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(-.2,1.8),k:3,s:R(.0045,.0095),st:R(.6,1.25),c:s?[1.6,5,2.5]:[5.6,2.6,.7],L:R(.2,.55),dr:2.4,g:3,fi:.01,fo:.25})}}
 ui.tap(s)}
function sparks(p,s,n){for(let i=0;i<n;i++){const a=R(0,TAU),v=R(.5,1.7);emit({x:p[0]+R(-.04,.04),y:p[1]+R(-.04,.04),z:.03,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(.8,2.4),k:3,s:R(.0035,.007),st:R(.5,1),c:s?[.9,3.6,1.7]:[4.4,1.9,.45],L:R(.2,.45),dr:1.8,g:5.5,fi:.01,fo:.2})}}
// 每一格：力气 → 手的角度 → 声音、镜头、红边
function fightStep(dt){const d=dl;if(!d)return;if(mode==='fight'){
  if(A.ai){const a=A.ai;a.t-=dt;a.k-=dt;if(a.k<=0){a.k=R(.7,1.8);a.b=R(-.13,.13)}if(a.t<=0){const r=a.r*(1+a.b)*(d.gong?1.08:1);a.t+=1/r*R(.82,1.18);hit(1,null,null,d.t0+d.t)}}
  d.step(dt);const n=Math.abs(d.th)/(d.P*BRK),eff=clamp((d.e[0]+d.e[1])/20);A.eff=mix(A.eff,eff,1-Math.exp(-dt*5));A.ten=mix(A.ten,ss(.42,1,n),1-Math.exp(-dt*7));sfx.drive(A.eff,A.ten);
  // 越拼命，扣着的手里冒出来的火星越多，往镜头飘
  A.em=(A.em||0)+dt*95*Math.max(0,A.eff-.25)*(d.gong?1.7:1);if(A.em>1){const c=M4.pt(D.Mh,AR.grip.c);for(;A.em>1;A.em--){const a=R(0,TAU),r=R(.05,.34),v=R(.1,.75),q=Math.random()<d.e[0]/(d.e[0]+d.e[1]+.01);emit({x:c[0]+Math.cos(a)*r,y:c[1]+Math.sin(a)*r,z:c[2]+R(-.2,.2),vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(.5,2.4),k:0,s:R(.006,.015),c:q?[3.4,1.5,.36]:[.8,2.7,1.25],L:R(.45,1.05),dr:.8,g:0,fi:.05,fo:.4})}}
  if(d.gong!==A.gg){A.gg=d.gong;if(d.gong){sfx.gong();ui.both('力气加倍','gong');haptic([60,40,60]);shake(.007);wave([0,0,.6],.030,.8,1.25);dustRing(.8,14,.14);seq().tw(0,.25,k=>{V.pad=[.9*k,.9*k]})}else{sfx.gongEnd();seq().tw(0,.4,k=>{V.pad=[.9*(1-k),.9*(1-k)]})}}
  // 从危险里扳回来
  const m=d.th/(d.P*BRK);for(const s of[0,1]){const q=s?-m:m;if(q>.70)A.dn[s]=1;else if(A.dn[s]&&q<.22){A.dn[s]=0;sfx.back();ui.say(s,'扳回来了');haptic([20,20,30])}}
  if(n>.62){A.hb=(A.hb??0)-dt;if(A.hb<=0){A.hb=mix(.62,.34,ss(.62,1,n));sfx.heart(mix(.5,1,ss(.62,1,n)),n);A.hp=1}}A.hp=(A.hp||0)*Math.exp(-dt*6);
  const lo=ss(.45,1,n),who=d.th<0?1:0;V.dg[who]=mix(V.dg[who],lo*(.62+.38*A.hp),1-Math.exp(-dt*9));V.dg[1-who]=mix(V.dg[1-who],0,1-Math.exp(-dt*7));
  A.st=(A.st||0)-dt;if(A.eff>.35&&Math.abs(d.v)<.16&&A.st<=0){A.st=R(.7,1.5);sfx.strain(A.eff)}
  A.idle+=dt;ui.tug(m,d);if(d.over>=0)slam(d.over);else if(A.idle>7)stopFight('没有人点，重来')}}
// 手臂的样子：角度、抖、拧
const J1=(t,s)=>Math.sin(t*41+s)*.5+Math.sin(t*67+s*2.1)*.32+Math.sin(t*103+s*1.3)*.18;
function armStep(dt){const t=V.t,d=dl;A.pk.step(dt);const e=mode==='fight'?A.eff:mode==='count'?.35:A.sl?A.sl.str||0:0;
 for(const s of[0,1]){const h=mode==='fight'&&d?clamp(d.e[s]/12.5):A.hold[s]&&(mode==='ready'||mode==='count')?.22:A.sl&&A.sl.w===s?.9*A.sl.heat:0;D.heat[s]=mix(D.heat[s],h,1-Math.exp(-dt*(h>D.heat[s]?7:3)));D.kick[s]*=Math.exp(-dt*13);D.hit[s]*=Math.exp(-dt*10)}
 if(mode==='fight'&&d){D.th=d.th;D.lead=mix(D.lead,.085*clamp(d.v/.7,-1,1)+.045*d.th/d.P,1-Math.exp(-dt*9))}else if(!A.sl)D.lead=mix(D.lead,0,1-Math.exp(-dt*5));
 const q=calm.matches?.3:1;D.jx=A.pk.x*.055+.0055*e*J1(t,1)*q;D.jy=.012*e*J1(t,4)*q+(mode==='home'?.012*Math.sin(t*.9):0);D.tw=.016*e*J1(t,7)*q+.5*A.pk.x*.06+(mode==='home'||mode==='ready'?.02*Math.sin(t*.7+1):0)}

// —— 砸下去 ——
// t=0 过了红线：声音全部收掉，慢下来；举高一点点；砸；停一下；碎石、尘土、光
const SL={hush:.70,lift:.18,drop:.085,hold:1.05,rise:.75};
function slam(w){const g=S.g,d=dl,sg=w?1:-1,h=hitAt(sg),P=AR.pin,b=P*BRK,fin=isFinal(g),v=fin?2:1;A.st8={n:d.n.slice(),mx:d.mx.slice(),t:d.t};score(g,w);S.end=Date.now();save();
 busy=true;setM('slam');const T=seq(),lg=spk(),tI=SL.hush+SL.lift+SL.drop,tR=tI+SL.hold;A.sl={w,str:1,heat:1};A.cam=A.cut=A.orb=0;V.glC=0;V.rayC=[1,.64,.24];
 sfx.fight(false);sfx.hush();haptic(12);const dg=V.dg.slice();
 // 镜头从头顶冲到桌边，慢下来看手背往下掉
 T.tw(0,.34,k=>{V.dim=mix(1,.80,k);V.dg=[dg[0]*(1-k),dg[1]*(1-k)];V.pad=[w?0:.8*k,w?.8*k:0]},EZ.io)
  .tw(0,SL.hush-.10,k=>{A.cam=k},EZ.io)
  .tw(0,SL.hush,k=>{D.th=sg*(b+(P*.905-b)*EZ.io(k)+.010*Math.sin(k*31)*(1-k));D.lead=mix(D.lead,sg*.06,.1)})
  .at(.08,()=>shatter(h[0],h[1],1+fair(1e9)))
  .tw(SL.hush,SL.lift,k=>{D.th=sg*mix(P*.905,P*.72,k);A.push=.04*k},EZ.out2)
  .tw(SL.hush+SL.lift,SL.drop,k=>{D.th=sg*mix(P*.72,P,k);A.push=mix(.04,.12,k);V.rad=.055*k;const q=proj([h[0],h[1],.1]);V.rc=[q[0],q[1]]},EZ.in2)
  .at(Math.max(0,tI-(HT.slam??.004)-lg),()=>sfx.slam(v))
  .at(tI,()=>impact(h,sg,w,v))
  .tw(tI+.02,.22,k=>{D.th=sg*(P+.045*EZ.spring(k))}).tw(tI+.05,.20,k=>{V.rad=.055*(1-k);V.ca=.0032*(1-k)},EZ.out2)
  .tw(tI,SL.hold+SL.rise,k=>{A.orb=k}).tw(tI+.06,.9,k=>{A.push=.12*(1-k)},EZ.io)
  // 升回头顶，看整张桌子裂成什么样
  .tw(tR,SL.rise,k=>{A.cut=k;A.sl.str=1-k;A.sl.heat=1-.6*k},EZ.io)
  .at(tR+SL.rise*.62-(HT.win||0)-lg,()=>sfx.win(1))
  .at(tR+SL.rise*.62,()=>{ui.over(w);haptic([30,40,30]);if(fin||g.t!=='cup')rain(fin?90:36,w)})
  .tw(tR+SL.rise*.5,1.0,k=>{V.dg=[w?.75*k:0,w?0:.75*k];V.dim=mix(V.dim,1,k)},EZ.io)
  .tw(tR,1.5,k=>{V.glow=mix(1.5,.80,k)},EZ.io)
  .at(tR+SL.rise+.95,()=>{busy=false;A.cam=A.cut=0;S.end=Date.now();save();setM('res')})}
function impact(h,sg,w,v){const p=[h[0],h[1],0],c=GC[w];FZ.on=true;FZ.t=0;FZ.heal=0;poseF();haptic([120,30,70]);shake(calm.matches?.02:.060);V.ca=.0032;V.pad=[0,0];wave([h[0],h[1],.1],.030,.62,1.25);V.rayP=[h[0],h[1],0];
 seq().tw(0,.10,k=>{V.glow=2.8*k;V.ray=.85*k}).tw(.10,.9,k=>{V.glow=mix(2.8,1.5,k)},EZ.io).tw(.14,1.5,k=>{V.ray=.85*(1-k)},EZ.out2);
 // 停一下，再慢慢放
 A.ts=.04;seq().at(.07,()=>{A.ts=.30}).tw(.50,.45,k=>{A.ts=mix(.30,1,k)},EZ.in2);
 // 大石块：几颗直直飞向镜头
 for(let i=0;i<7+3*v;i++){const a=R(0,TAU),r=R(.05,.34),s=R(.05,.115),e=V3.nz(V3.sub(V.eye,[h[0]+Math.cos(a)*r,h[1]+Math.sin(a)*r,0]));rock({p:[h[0]+Math.cos(a)*r,h[1]+Math.sin(a)*r,s*.4],v:[e[0]*R(1.6,3.6)+Math.cos(a)*R(.7,1.9),e[1]*2+Math.sin(a)*R(.7,1.9),R(4.2,7.6)],s,s0:s,w:[R(-7,7),R(-7,7),R(-7,7)]})}
 for(let i=0;i<46;i++){const a=R(0,TAU),r=R(.05,.6),s=R(.012,.042),q=R(.8,3.4);rock({p:[h[0]+Math.cos(a)*r,h[1]+Math.sin(a)*r,s*.5],v:[Math.cos(a)*q,Math.sin(a)*q,R(1.8,6.2)*(1-.35*r)],s,s0:s})}
 // 尘土：一圈贴着桌面往外冲，中间往上涌
 dustRing(.34,34,.34,p,3.1);for(let i=0;i<20;i++){const a=R(0,TAU),r=R(.05,.42);emit({x:h[0]+Math.cos(a)*r,y:h[1]+Math.sin(a)*r,z:.05,vx:Math.cos(a)*R(.3,1.5),vy:Math.sin(a)*R(.3,1.5),vz:R(.3,1.7),k:2,s:R(.07,.17),gr:R(.26,.5),c:V3.mix([.185,.155,.125],c,.10),a:R(.22,.46),L:R(1.1,2.2),dr:1.7,g:0,r:R(0,TAU),w:R(-.5,.5),fi:.05,fo:1.3})}
 // 火星
 for(let i=0;i<90;i++){const a=R(0,TAU),q=R(1,6);emit({x:h[0]+R(-.1,.1),y:h[1]+R(-.1,.1),z:.05,vx:Math.cos(a)*q,vy:Math.sin(a)*q,vz:R(.6,6),k:3,s:R(.004,.010),st:R(.5,1.1),c:(w&&i%2?[.42,1,.58]:c).map(x=>x*R(3,6)),L:R(.3,1.1),dr:1.6,g:4.5,fi:.01,fo:.35})}
 for(let i=0;i<40;i++){const a=R(0,TAU),q=R(.1,1.6);emit({x:h[0]+Math.cos(a)*q,y:h[1]+Math.sin(a)*q,z:R(-.2,.05),vx:R(-.1,.1),vy:R(-.1,.1),vz:R(.3,1.5),k:0,s:R(.008,.022),c:c.map(x=>x*2.4),L:R(1.2,3),l:-R(0,1.1),dr:.5,g:-.15,fi:.2,fo:.8})}}
// —— 石头自己合起来，裂缝用金子补 ——
function heal(){V.fade=1;const th=D.th,gl0=V.glow,dg=V.dg.slice(),dim=V.dim,cu=A.cut,ca=A.cam||0;for(const q of RUN)q.kill();RUN.clear();for(const r of RK)r.gone=.25+Math.random()*.35;A.sl=null;V.ray=0;V.rad=0;V.ca=0;V.wv[3]=0;A.ts=1;A.push=0;const F=FZ.on;if(F)sfx.rubble(.6);
 seq().tw(0,.75,k=>{D.th=th*(1-k);V.dg=[dg[0]*(1-k),dg[1]*(1-k)];V.dim=mix(dim,1,k);A.cut=cu*(1-k);A.cam=ca*(1-k);V.pad=[0,0];if(F){FZ.heal=k;V.glow=mix(gl0,1.1,Math.sin(k*PI)*.5)*(1-ss(.8,1,k))}},EZ.io).at(.76,()=>{if(F){FZ.on=false;mend();V.glow=0;seq().tw(0,1.5,k=>{V.seam=Math.pow(1-k,2)});haptic(18)}})}
// 换场：黑一下，再亮起来
function cutTo(f){busy=true;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{f();CB.ok=false;V.fade=0;seq().tw(0,.42,k=>{V.fade=k},EZ.out2)})}
// 擂主：石桌还是裂开的，赢的那只手从裂口里冲出来，举高，手心抓着光
// 声音先走：win(2) 在换场那一刻就叫，第一锤手冲出来（CT.a），加冕那一锤字才砸下来（CT.c）
const CT={a:.387,c:1.92};
function champPose(quick){const g=S.g,w=g&&g.pr&&g.pr[0][1]===g.ch?1:0,h=hitAt(w?1:-1);tidy();poseWon(w);D.th=0;D.lead=0;D.heat[0]=D.heat[1]=0;V.only=w;V.glC=0;V.rayC=[1,.64,.24];V.far=1;V.glow=1.0;A.sl={w,str:0,heat:w?1.15:.5};
 const lg=spk(),T=Math.max(.05,(HT.win2a||.557)-.17+lg),C=quick||calm.matches?0:Math.max(T+.5,(HT.win2||2.088)-.17+lg);CT.a=T;CT.c=C;
 D.up={w,p:[h[0],h[1]],z:quick?-.10:-2.8,a:.86,y:0,t:0,c:C,lp:quick?1:0};
 const lamp=()=>{for(const[s,a]of[[.62,.30],[.20,.75]])emit({k:0,s,c:[1,.62,.22],a,L:1e9,l:0,dr:0,fi:.4,fo:.1,hold:1})};
 if(quick){V.ray=.55;lamp();return}
 const out=(n,q,v)=>{for(let i=0;i<n;i++){const a=R(0,TAU),r=R(.05,.36),s=R(.014,.060),k=R(.5,q);rock({p:[h[0]+Math.cos(a)*r,h[1]+Math.sin(a)*r,s*.5],v:[Math.cos(a)*k,Math.sin(a)*k,R(2.4,v)],s,s0:s})}};
 seq().at(Math.max(0,T-.02),()=>sfx.rubble(1.6)).at(T,()=>{shake(calm.matches?.015:.050);haptic([60,30,90]);dustRing(.22,26,.34,[h[0],h[1],0],2.6);out(34,2.2,6.4);burst([h[0],h[1],.1],60,[1,.66,.24],5)})
  .tw(T,.34,k=>{D.up.z=-.10-2.7*(1-k)},EZ.out3).tw(T+.30,.6,k=>{D.up.z=-.10+.09*(1-EZ.spring(k))}).at(T+.26,lamp)
  // 号角往上走：光越来越强，镜头慢慢推近
  .tw(T+.26,Math.max(.1,C-T-.26),k=>{V.ray=.06+.40*k;A.push=.07*k;D.up.lp=k},EZ.in2)
  .at(C,()=>{shake(calm.matches?.01:.040);haptic([40,30,120]);const p=V.rayP.slice();burst(p,90,[1.1,.74,.30],6.5);rain(150,0)})
  .tw(C,.10,k=>{V.ray=.46+.60*k}).tw(C+.10,1.3,k=>{V.ray=1.06-.44*k},EZ.out2).tw(C,.9,k=>{A.push=.07*(1-k)},EZ.io)}
function tidy(){for(const q of RUN)q.kill();RUN.clear();for(let i=PT.length-1;i>=0;i--)if(PT[i].hold)PT.splice(i,1);D.up=null;V.only=-1;V.fade=1;RK.length=0;FZ.on=false;V.glow=0;V.ray=0;V.rad=0;V.ca=0;V.dim=1;V.dg=[0,0];V.pad=[0,0];V.wv[3]=0;V.seam=0;A.ts=1;A.sl=null;A.cut=0;A.cam=0;A.push=0;busy=false;D.th=0}
// —— 尘土、碎光、金雨 ——
function dustRing(r0,n,a,p=[0,0,0],sp=1.3){for(let i=0;i<n;i++){const b=(i+R(-.4,.4))/n*TAU,c=Math.cos(b),s=Math.sin(b),v=sp*R(.75,1.2);emit({x:p[0]+c*r0,y:p[1]+s*r0,z:R(.03,.10),vx:c*v,vy:s*v,vz:R(.02,.25),k:2,s:R(.07,.15),gr:R(.16,.34),c:[.30,.26,.215],a:a*R(.7,1.3),L:R(.8,1.7),dr:2.1,g:0,r:R(0,TAU),w:R(-.5,.5),fi:.04,fo:1})}}
function burst(p,n,c,sp){for(let i=0;i<n;i++){const a=R(0,TAU),z=R(-.2,1),v=sp*Math.pow(Math.random(),.6),q=Math.sqrt(Math.max(0,1-z*z));emit({x:p[0],y:p[1],z:p[2],vx:Math.cos(a)*q*v,vy:Math.sin(a)*q*v,vz:z*v,k:3,s:R(.004,.008),st:R(.5,1),c:c.map(x=>x*4),L:R(.25,.7),dr:2.2,g:2.5,fi:.01,fo:.3})}}
function rain(n,w){const c=w&&S.g&&S.g.t!=='cup'?[1.25,.95,.42]:[1.35,.92,.38];for(let i=0;i<n;i++)emit({x:R(-1.5,1.5),y:R(-2.5,2.5),z:R(3.2,5.2),vx:R(-.15,.15),vy:R(-.15,.15),vz:R(-.4,-.1),k:1,s:R(.010,.022),c,L:R(3.5,6),l:-R(0,1.6),dr:1.1,g:.50,r:R(0,TAU),w:R(-3,3),fi:.2,fo:1})}
// ===== 界面、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const side=()=>innerWidth>innerHeight*1.02;                    // 横着放：左右各一半，字都是正的；直着放：上下各一半，上面那一半倒过来给对面的人看
const HF=['a','b'],hq=(s,k)=>$(k+HF[s]);
const isMouse=matchMedia('(hover:hover) and (pointer:fine)');
let uiKey='';
const ui={
 // 每一半中间的大字
 say(s,t,c=''){const e=hq(s,'say_');e.className='say '+c;e.replaceChildren();if(!t)return;e.append(el('span',null,t));void e.offsetWidth;e.classList.add('on')},
 both(t,c){this.say(0,t,c);if(!S.g||S.g.t!=='solo'||!t)this.say(1,t,c)},
 hold(){for(const s of[0,1]){const p=hq(s,'pad_');p.classList.toggle('on',A.hold[s]);p.firstElementChild.textContent=A.hold[s]?'别放手':isMouse.matches&&S.g.t!=='solo'?'按住 '+'AL'[s]:'按住'}},
 tap(s){const e=hq(s,'half_');e.classList.remove('hit');void e.offsetWidth;e.classList.add('hit')},
 // 拉锯的条：往自己左手边拉满就赢
 tug(m,d){for(const s of[0,1]){const w=s?m:-m;hq(s,'win_').style.transform='scaleX('+clamp(w).toFixed(3)+')';hq(s,'los_').style.transform='scaleX('+clamp(-w).toFixed(3)+')'}
  const t=V.t;if(t-(this.rt||0)>.18){this.rt=t;const now=d.t0+d.t;for(const s of[0,1]){const q=d.win[s];let n=0;for(let i=q.length-1;i>=0&&now-q[i]<=1;i--)n++;hq(s,'rate_').textContent=n}}},
 over(w){for(const s of[0,1]){const e=hq(s,'say_');e.className='say end';const g=el('img');g.src=s===w?'./win.webp':'./lose.webp';g.alt=s===w?'赢':'输';e.replaceChildren(g);void e.offsetWidth;e.classList.add('on')}},
 names(){const g=S.g,p=g?pairOf(g):[0,1];for(const s of[0,1]){hq(s,'who_').textContent=g?nameOf(p[s]):'';hq(s,'half_').classList.toggle('stone',!!g&&p[s]<0);hq(s,'win_').style.transform=hq(s,'los_').style.transform='scaleX(0)';hq(s,'rate_').textContent='0'}
  const t=$('tag');t.textContent=!g?'':g.t==='cup'?roundName(g)+(g.pr.length>1?' '+(g.i+1)+'/'+g.pr.length:''):g.t==='solo'?'第 '+g.lv+' 关':g.sc[0]+' : '+g.sc[1]}};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(el('h2',null,t));if(s)h.append(el('p',null,s));return h};
const acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
let showNm=false;
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
// 对手：左边金、右边玉
function duelRow(a,b,c=''){const r=el('div','vs '+c);r.append(el('b','au',nameOf(a)),el('i',null,'对'),el('b','ju',nameOf(b)));return r}
const VIEW={
 home(p){const g=S.g;const t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';t2.width=TTL[0];t2.height=TTL[1];p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()});
  const re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));st.textContent=S.n===1?'一个人挑战石像':S.n===2?'两个人开打':S.n+' 个人淘汰赛';measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));const st=btn('','pri',()=>{sfx.swish();start(S.n)});
  p.append(el('p','lead','手机平放在桌子中间，两个人面对面，狂点自己这一半。把对方的手背砸到石桌上，就赢了。'));const row=el('div','set');row.append(el('span','sl','几个人'),sg);p.append(row,tg,nm);if(g)p.append(btn(g.t==='cup'?'接着打淘汰赛':'接着玩','pri',()=>{sfx.swish();enter()}),acts(st));else p.append(st);if(g)st.className='';re()},
 draw(p){const g=S.g,fin=isFinal(g),bye=g.by>=0?nameOf(g.by)+'轮空，直接进下一轮':'',hd=head(roundName(g),fin?'赢的人就是擂主':bye&&drawn?bye:'两个两个打，输了就出局');p.append(hd);const l=el('div','list');g.pr.forEach((q,i)=>l.append(duelRow(q[0],q[1])));p.append(l);fadeList(l);
  const b=btn('开打','pri',()=>{sfx.swish();g.ph='ready';save();toReady()});p.append(b,acts(btn('结束','',()=>{sfx.ui();goHome(true)})));
  // 抽签：名字飞快地换，再一个一个停下来
  if(!drawn){b.disabled=true;const R0=[...l.children],T=seq(),al=g.al.slice();T.at(Math.max(0,.56-(HT.draw||0)-spk()),()=>sfx.draw());R0.forEach((r,i)=>{const e=.55+i*.30;r.classList.add('spin');let q=0;T.tw(0,e,k=>{const n=Math.floor(k*e*18);if(n!==q){q=n;r.children[0].textContent=nameOf(al[Math.floor(Math.random()*al.length)]);r.children[2].textContent=nameOf(al[Math.floor(Math.random()*al.length)])}}).at(e+.01,()=>{r.classList.remove('spin');r.children[0].textContent=nameOf(g.pr[i][0]);r.children[2].textContent=nameOf(g.pr[i][1]);haptic(12);sfx.ui()})});T.at(.6+R0.length*.30,()=>{b.disabled=false;drawn=true;if(bye&&!fin)hd.querySelector('p').textContent=bye})}},
 res(p){const g=S.g,w=g.ls,q=pairOf(g),me=q[w];const st=A.st8;
  if(g.t==='solo'){p.append(head(w?'石像赢了':'第 '+g.lv+' 关过了',w?(S.best?'最高打过第 '+S.best+' 关':'点得再快一点'):S.best===g.lv?'新纪录':'最高打过第 '+S.best+' 关',w?'bad':''));if(st)p.append(el('p','num1','你点了 '+st.n[0]+' 下，最快一秒 '+st.mx[0]+' 下'));p.append(btn(w?'再试一次':'下一关','pri',()=>{sfx.swish();next()}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})));return}
  p.append(head(nameOf(me)+(g.t==='cup'?g.ch>=0?'是擂主':'晋级':'赢了'),g.t==='cup'&&g.ch<0?roundName(g):'',w?'ju':''));
  if(g.t==='duo'){const c=el('div','sc');c.append(el('b','au',g.sc[0]),el('i',null,':'),el('b','ju',g.sc[1]));p.append(c)}
  if(st){const c=el('div','stt');for(const s of[0,1]){const d=el('p',s?'ju':'au');d.append(el('b',null,nameOf(q[s])),el('span',null,'点了 '+st.n[s]+' 下'),el('span',null,'最快一秒 '+st.mx[s]+' 下'));c.append(d)}p.append(c)}
  if(g.t==='cup'&&g.ch<0){const m=g.i+1<g.pr.length?g.pr[g.i+1]:null;if(m){const n=el('div','nx');n.append(el('span',null,'下一场'),duelRow(m[0],m[1]));p.append(n)}p.append(btn(m?'下一场':'抽下一轮','pri',()=>{sfx.swish();next()}))}
  else p.append(btn(g.t==='duo'?'再来一局':'看擂主','pri',()=>{sfx.swish();next()}));
  p.append(acts(btn(g.t==='duo'?'换人数':'结束','',()=>{sfx.ui();goHome(true)})))},
 champ(p){const g=S.g,im=el('img','lei');im.src='./lei.webp';im.alt='擂主';im.width=LEI[0];im.height=LEI[1];p.append(im,head(nameOf(g.ch),'打赢了 '+g.rd+' 轮，'+g.n+' 个人里的第一'));const l=el('div','list'),o=g.out.slice().reverse();o.forEach((x,i)=>{const r=el('p','row');r.append(el('b',null,nameOf(x)),el('strong',null,i===0?'亚军':'第 '+(i+2)+' 名'));l.append(r)});p.append(l);
  p.append(btn('再打一次','pri',()=>{sfx.swish();tidyTo(()=>start(g.n))}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})));fadeList(l)}};
// 名单太长要往下滑：最下面淡出去，看得出还有
function fadeList(l){const up=()=>l.classList.toggle('more',l.scrollTop+l.clientHeight<l.scrollHeight-4);l.addEventListener('scroll',up,{passive:true});requestAnimationFrame(up)}
let drawn=false;
function showDraw(){drawn=false;if(FZ.on||Math.abs(D.th)>.02)heal();setM('draw')}
function next(){const g=S.g;if(busy||!g)return;advance(g);save();if(g.ph==='champ'){sfx.win(2);cutTo(()=>{champPose();setM('champ')});return}enter()}
function tidyTo(f){if(D.up){if(!busy||mode==='champ')cutTo(()=>{tidy();f()});return}if(FZ.on||Math.abs(D.th)>.02)heal();f()}
function goHome(end){if(end){S.g=null;save()}if(cdS){cdS.kill();cdS=null}if(D.up){sfx.fight(false);awake(false);cutTo(()=>{tidy();V.grey=0;setM('home')});return}if(mode!=='boot'&&(FZ.on||Math.abs(D.th)>.02))heal();sfx.fight(false);awake(false);V.grey=0;setM('home')}
function setM(m){mode=m;B.dataset.m=m;B.dataset.f=side()?'side':'face';const p=$('panel'),g=S.g;p.replaceChildren();p.dataset.k=m;
 // 面对面的时候，赢的人那一边拿到按钮
 const flip=m==='res'&&!side()&&g&&g.t!=='solo'&&g.ls===1;p.classList.toggle('flip',flip);B.dataset.w=m==='res'&&g?g.ls:'';VIEW[m]&&VIEW[m](p);const k=m+(g?g.ph:'');if(k!==uiKey){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=k;
 const h=['ready','count','fight','slam'].includes(m);if(m==='champ')p.style.setProperty('--cd',(D.up?D.up.c:0).toFixed(2)+'s');$('halves').hidden=!h&&m!=='res';if(m==='ready'){ui.both('');ui.names();ui.hold();$('kbd').hidden=!isMouse.matches||g.t==='solo'}B.classList.toggle('solo',!!g&&g.t==='solo');measure()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1800)}
// —— 镜头 ——
const FR={x:0,y:0,w:1,h:1},CB={eye:[2.4,-4.6,3.0],tgt:[0,0,.6],up:[0,0,1],fov:.6,sx:0,sy:0,ok:false};
function measure(){const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;FR.x=0;FR.y=0;FR.w=w;FR.h=h;if(!has||mode==='boot')return;
 if(w>=640&&w>h){FR.w=Math.max(200,p.left+20)}else if(pe.classList.contains('flip')){FR.y=Math.min(h-160,p.bottom-10);FR.h=h-FR.y}else{const t=mode==='home'?$('ttl').getBoundingClientRect().bottom||60:mode==='res'?0:54;FR.y=t;FR.h=Math.max(150,p.top+26-t)}}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const D0=5.6;
function camera(dt){const w=G.cw||innerWidth,h=G.ch||innerHeight,as=w/h,sd=side(),q=(V.side=sd,calm.matches?0:1),fw=FR.w/w,fh=FR.h/h;let e,t,up,fv,k=3,sx=(FR.x+FR.w/2)/w*2-1,sy=1-(FR.y+FR.h/2)/h*2;const big=mode==='champ'&&D.up&&D.up.t<D.up.c;if(big)sx=sy=0;
 const fit=(W,H,d)=>2*Math.atan(Math.max(H/2/(d*(big?.86:fh)),W/2/(d*as*(big?1:fw))));
 if(mode==='champ'&&D.up){const u=D.up,s=u.w?-1:1,a=(u.w?Math.PI:0)-.62+.14*Math.sin(V.t*.23)*q,b=.17+.035*Math.sin(V.t*.31)*q,d=5.6;t=[u.p[0],u.p[1]+s*.30,1.30];e=[t[0]+Math.cos(a)*Math.cos(b)*d,t[1]+Math.sin(a)*Math.cos(b)*d,t[2]+Math.sin(b)*d];up=[0,0,1];fv=big?fit(1.75,3.05,d):fit(2.5,3.05,d);k=big?2.4:4.2}
 else if(mode==='home'||mode==='boot'||mode==='champ'||mode==='draw'){const a=-1.02+.16*Math.sin(V.t*.17)*q,b=.60+.03*Math.sin(V.t*.23)*q,d=6.2;t=[0,-.02,.72];e=[t[0]+Math.cos(a)*Math.cos(b)*d,t[1]+Math.sin(a)*Math.cos(b)*d,t[2]+Math.sin(b)*d];up=[0,0,1];fv=fit(2.75,1.95,d);k=2.1}
 else{const tl=sd?.40:(B.classList.contains('solo')?.30:0),lx=.14*Math.sin(D.th)*(mode==='fight'?1:.4);up=sd?[-1,0,0]:[0,1,0];const base=(d,x,y)=>sd?[x+Math.sin(tl)*d,y,Math.cos(tl)*d]:[x,y-Math.sin(tl)*d,Math.cos(tl)*d];
  fv=sd?fit(5.3,2.75,D0):fit(2.46,5.12,D0);t=[lx,0,.12];e=base(D0,lx+.10*Math.sin(V.t*.83)*q,.12*Math.sin(V.t*.61)*q);k=mode==='ready'?3.4:9;
  // 砸下去：A.cam 从头顶冲到桌边（贴着桌面看），A.cut 再升回头顶。面对面玩的时候，画面朝着赢的那个人
  if(mode==='slam'){const w=A.sl&&A.sl.w?1:0,sg=w?1:-1,hx=hitAt(sg)[0],c=A.cam,z=A.cut,lt=[sd?hx+.16:sg*.95,sd?0:sg*.04,sd?.30:.40],a0=A.orb*.30,dx=sd?3.2:sg*2.85,dy=sd?-.6:sg*1.45,co=Math.cos(a0),si=Math.sin(a0),le=[lt[0]+dx*co-dy*si,lt[1]+dx*si+dy*co,1.20+.16*A.orb],lu=[0,0,!sd&&w&&S.g.t!=='solo'?-1:1],lq=V3.len(V3.sub(le,lt)),lf=2*Math.atan(Math.max((sd?.70:.98)/lq,(sd?1.25:.92)/(lq*as)));
   const s2=base(D0,hx*.52,0),t2=[hx*.52,0,0],up2=up,f2=fit(sd?4.6:2.7,sd?2.75:4.6,D0);e=V3.mix(V3.mix(e,le,c),s2,z);t=V3.mix(V3.mix(t,lt,c),t2,z);up=V3.nz(V3.mix(V3.mix(up,lu,c),up2,z));fv=mix(mix(fv,lf,c),f2,z);k=60}
  if(mode==='res'){const d=D0*(sd?1.0:.94);t=[(FZ.hit[0]||0)*.52,0,0];e=base(d,t[0],0);fv=sd?fit(5.45,2.75,d):fit(2.7,2.9,d)}}
 const E=CB.ok?1-Math.exp(-k*dt):1;CB.ok=true;for(let i=0;i<3;i++){CB.eye[i]=mix(CB.eye[i],e[i],E);CB.tgt[i]=mix(CB.tgt[i],t[i],E);CB.up[i]=mix(CB.up[i],up[i],E)}CB.fov=mix(CB.fov,fv,E);CB.sx=mix(CB.sx,sx,E);CB.sy=mix(CB.sy,sy,E);
 V.tgt=CB.tgt;V.up=CB.up;V.fov=CB.fov;V.sx=CB.sx;V.sy=CB.sy;const br=mode==='fight'?A.ten*.035:0;V.eye=V3.mix(CB.eye,CB.tgt,A.push+br);A.shake*=Math.exp(-dt*6.2);A.shT+=dt*27;const am=A.shake+(mode==='fight'?.0011*A.eff*q:0);V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll=nz1(A.shT*.7,3)*A.shake*.45;
 V.far=mix(V.far,mode==='home'||mode==='champ'||mode==='draw'||mode==='boot'?1:mode==='slam'?A.cam*(1-A.cut):0,1-Math.exp(-dt*(mode==='slam'?9:2.5)));
 V.vig=mix(V.vig,mode==='home'||mode==='champ'||mode==='draw'?.70:.52+.16*A.ten,1-Math.exp(-dt*4))}
let last=0;
function step(dt){V.t+=dt;if(D.up)champStep(dt);for(let i=0;i<TPN;i++)TP[i*4+2]+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}fightStep(dt);armStep(dt);const d=dt*A.ts;if(FZ.on){FZ.t+=d;poseF()}stepR(d);stepP(d);V.fire=1+.10*nz1(V.t*2.1,2)+.05*nz1(V.t*5.3,5);if(!A.sl&&mode!=='slam')dustIdle(dt);camera(dt)}
// 擂主那一幕：手慢慢转，光从手心散开，火星往上飘
let chT=0;function champStep(dt){const u=D.up,q=calm.matches?.3:1;u.t+=dt;u.y=.11*Math.sin(u.t*.55)*q;const p=M4.pt(D.Mh,AR.grip.c);V.rayP=[p[0],p[1],p[2]];D.hp[u.w]=[p[0],p[1],p[2]+.12];D.hit[u.w]=(.04+(u.w?.40:.13)*(u.lp||0))*V.fire;for(const e of PT)if(e.hold){e.x=p[0];e.y=p[1];e.z=p[2]}
 chT-=dt;if(chT<0&&PT.length<260){chT=.045;const a=R(0,TAU),r=R(.1,1.5);emit({x:u.p[0]+Math.cos(a)*r,y:u.p[1]+Math.sin(a)*r,z:R(-.1,.05),vx:R(-.08,.08),vy:R(-.08,.08),vz:R(.35,1.1),k:0,s:R(.006,.016),c:[1.9,1.15,.42],L:R(1.6,3.4),dr:.25,g:-.05,fi:.2,fo:1})}}
// 空气里慢慢飘的灰
let diT=0;function dustIdle(dt){diT-=dt;if(diT>0||PT.length>150)return;diT=.16;emit({x:R(-1.6,1.6),y:R(-2.6,2.6),z:R(.1,2.6),vx:R(-.03,.03),vy:R(-.03,.03),vz:R(-.03,.05),k:0,s:R(.004,.009),c:[.85,.55,.26],a:.55,L:R(4,7),dr:.1,fi:1.5,fo:2})}
// 细的手臂到了，等到这几个不赶时间的画面才换上
const CALM=['home','draw','ready','res','champ'];
function frame(t){const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));step(dt);draw();pace(raw)}requestAnimationFrame(frame)}
// —— 手指：一次可以很多根 ——
const PTR=new Map();
const sideAt=(x,y)=>S.g&&S.g.t==='solo'?0:side()?(x<innerWidth/2?0:1):(y>innerHeight/2?0:1);
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;if(!['ready','count','fight'].includes(mode))return;e.preventDefault();const s=sideAt(e.clientX,e.clientY);if(mode==='fight'){hit(s,e.clientX,e.clientY,e.timeStamp/1000);return}PTR.set(e.pointerId,s);setHold(s,true,e.pointerType==='mouse')});
const up=e=>{const s=PTR.get(e.pointerId);if(s===undefined)return;PTR.delete(e.pointerId);if(![...PTR.values()].includes(s))setHold(s,false)};addEventListener('pointerup',up);addEventListener('pointercancel',up);
for(const k of['touchstart','touchmove','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if(e.target===cv&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function setSnd(on){S.snd=on?1:0;save();const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关');audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();sfx.ui();goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：左手边 A S D，右手边 J K L；一个人可以按空格
const KEYS={KeyA:0,KeyS:0,KeyD:0,KeyJ:1,KeyK:1,KeyL:1,Space:0},KD=new Set();
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.target.closest&&e.target.closest('input'))return;let s=KEYS[e.code];if(s===undefined||!['ready','count','fight'].includes(mode))return;if(S.g.t==='solo')s=0;else if(e.code==='Space')return;e.preventDefault();if(e.repeat)return;audioOn();if(mode==='fight')hit(s,null,null,e.timeStamp/1000);else{KD.add(e.code);setHold(s,true)}});
addEventListener('keyup',e=>{if(!KD.delete(e.code))return;const s=S.g&&S.g.t==='solo'?0:KEYS[e.code];if(![...KD].some(c=>(S.g&&S.g.t==='solo'?0:KEYS[c])===s))setHold(s,false)});
addEventListener('resize',()=>{if(mode!=='boot'){B.dataset.f=side()?'side':'face';$('panel').classList.toggle('flip',mode==='res'&&!side()&&S.g&&S.g.t!=='solo'&&S.g.ls===1)}measure()});cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){PTR.clear();KD.clear();if(mode==='fight'||mode==='count')stopFight()}});
// 打到一半没人点了、或者切走了：这一场重来
function stopFight(t){if(cdS){cdS.kill();cdS=null}for(const q of RUN)q.kill();RUN.clear();sfx.fight(false);dl=null;V.dg=[0,0];V.pad=[0,0];A.ten=A.eff=0;A.push=0;toReady();if(t)ui.both(t)}
const TTL=[1026,367],LEI=[653,344];
async function boot(){$('bSnd').setAttribute('aria-pressed',!!S.snd);const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 picZ(['lei','win','lose'].map(n=>{const i=new Image();i.src='./'+n+'.webp';return i}));
 try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g;if(g&&g.ph==='res'&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4){enter()}else setM('home');requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
