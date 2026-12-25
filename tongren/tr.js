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
// ===== 画面 1：底子（从「飞刀」搬来）：光、影子、金子的反光、粒子、气浪、屏幕裂开、最后合成 =====
// 坐标：x 向右，y 向上，z 朝大门外面；地面 y=0，1 个单位 1 米。大门在 z=0，巷子往 -z 走，铜人脸朝 +z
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
// 四周的灯：开机时算一次，存成一张图。半夜的石巷：两边火把（存在 A，会一闪一闪）、手上提的灯照着正面、头顶一点冷冷的月光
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
const FNT='"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
// 大门匾上的字
function plaqCv(t){const[c,k]=cv2(768,256);k.textAlign='center';k.textBaseline='middle';const A=[...t],z=Math.min(200,700/A.length);k.font='900 '+z+'px '+FNT;k.lineWidth=z*.03;A.forEach((g,i)=>{const x=384+(i-(A.length-1)/2)*z*1.10;k.strokeText(g,x,132);k.fillText(g,x,132)});return c}
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的：[眼睛多亮, 烧多红, 第几个（花纹错开）, 多暗] ——
const BI={leg:0,tor:1,hed:2,uar:3,far:4,gun:5,wal:6,dor:7,gat:8,bel:9,lan:10};
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec4 l=vec4(aP,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);vec3 n=octd(aN);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=int(aC.z*255.+.5);vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 老铜 1 磨亮的金 2 黑漆、铁 3 石头 4 眼睛 5 木头 6 布纹的铜 7 灯罩、炭火
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uPq,uFg;uniform sampler2D uTx;uniform float uGo;   // uMr 倒影那一遍；uPq 匾的中心 y、宽、高、前面在哪里；uFg 远的地方多雾；uGo 赢的时候铜人变金
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
vec3 amb(vec3 N){return mix(vec3(.066,.038,.022),vec3(.052,.054,.062),N.y*.5+.5)*uAmb;}
vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
  float pat=clamp((1.-A)*1.15+cc*1.2+.42*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.022)),F0=mix(vec3(1.,.612,.176),vec3(.055,.024,.0095),pat);gK=vec3(.030,.0085,.0016);gE=vec3(1.,.80,.46);return gold(n,V,vW,vS,F0,mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
// 老铜：底是黑褐色的氧化层，凸的地方磨得发金，凹的地方黑垢加一点铜绿
vec3 brz(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx,float cl){vec3 P=vL*1.35+vG.z*.37;float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5,f2=trs(P*.7,w3);
  float rub=clamp(.95*cx+.80*smoothstep(.47,.62,a)*.45+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10-cl*.22,0.,1.);rub=smoothstep(.10,.72,rub);float gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.),pt=smoothstep(.46,.80,gr*(.45+1.1*tw(P*1.1+.6,w3)));
  vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),max(rub,uGo*(.55+.45*A)));F0=mix(F0,vec3(.030,.017,.010),smoothstep(.25,.85,gr)*.9);vec3 n=toW(normalize(B+f1*(.050+.05*cl)+f2*.055));gK=vec3(.020,.0085,.0035);gE=vec3(.95,.72,.42);
  vec3 q=gold(n,V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);if(pt>.01){Sf s;s.alb=vec3(.050,.115,.082);s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=.66;s.ao=A;q=mix(q,lit(s,vW,vS,1.6),pt*.55);}return q;}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vM+.5);bool man=vB<5;
 if(m==0||m==6){c=brz(B,V,w3,A,cc,cx,m==6?1.:0.);}
 else if(m==1)c=gld(B,V,w3,vL*(vB==5?2.4:1.6)+vG.z*.3,A,cc,cx);
 else if(m==2){ // 黑漆、铁：匾上有字
  float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0062,.0050,.0043)*(.7+.6*b);s.F0=vec3(.052);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.05));s.ro=.22+.14*b;s.ao=A;c=lit(s,vW,vS,1.7);
  if(vB==8&&B.z>.7){vec2 q=vec2(vL.x/uPq.y+.5,.5-(vL.y-uPq.x)/uPq.z);if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){vec4 t=texture(uTx,q);float tx=smoothstep(.40,.60,t.b);vec3 g1=toW(normalize(B+vec3(t.rg-.5,0.)*vec3(2.2,-2.2,0.)));gK=vec3(.05,.018,.003);c=mix(c,gold(g1,V,vW,vS,vec3(1.,.640,.190),.18,1.,1.6)*1.5+vec3(.40,.20,.04)*.5,tx);}}}
 else if(m==3){ // 石头：青石，凹处潮湿发黑
  vec3 P=vW*.42;float a=tw(P*.55,w3),b=tw(P*1.9+a*.3,w3),g=tw(P*6.7,w3),we=smoothstep(1.3,.0,vW.y+.8*(b-.5));vec3 f=tri(P*3.1,w3)-.5;Sf s;s.alb=mix(vec3(.044,.040,.036),vec3(.175,.158,.136),clamp(.5+2.4*(a-.5)+1.5*(b-.5)+.7*(g-.5),0.,1.))*(1.-.6*cc)*(1.+.35*cx)*mix(1.,.55,we);s.F0=vec3(.040);s.em=vec3(0.);s.N=toW(normalize(B+f*.42+trs(P*1.3,w3)*.35));s.ro=mix(.66,.34,we);s.ao=A;c=lit(s,vW,vS,1.7);}
 else if(m==4){ // 眼睛：醒来的时候里面有火；瞳孔不亮
  float pu=smoothstep(-.35,-.65,bq),e=vG.x;Sf s;s.alb=mix(vec3(.10,.055,.030),vec3(.006),pu);s.F0=vec3(.06);s.em=vec3(1.,.46,.10)*(3.4*e*e)*(1.-.92*pu)*(.55+.45*A);s.N=N;s.ro=.12;s.ao=A;c=lit(s,vW,vS,1.6);}
 else if(m==5){ // 木头：老杉木，顺着长的方向
  vec3 q=vB==5?vL.zyx:vL.xzy;float g1=texture(uNz,vec2(q.x*2.6+q.y*1.7,q.z*.18)).x,g2=texture(uNz,vec2(q.x*9.+q.y*6.,q.z*.5+.3)).y,gr=clamp(.5+1.9*(g1-.5)+1.2*(g2-.5),0.,1.);Sf s;s.alb=mix(vec3(.030,.0125,.0060),vec3(.200,.090,.040),gr)*(1.-.5*cc);s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.2,w3)*.12));s.ro=.42+.10*(g2-.5);s.ao=A;c=lit(s,vW,vS,1.7);}
 else{ // 灯罩、炭火：里面的光透过来
  float b=tw(vL*1.7,w3),lp=vB==10?1.:0.;Sf s;s.alb=mix(vec3(.46,.34,.20),vec3(.62,.50,.33),b)*(.5+.5*A);s.F0=vec3(.04);s.em=vec3(1.,.52,.15)*(lp*(.55+.75*b)*(.35+.65*nv)*1.2+(1.-lp)*(1.2+2.4*b))*(uFc.r*1.6);s.N=toW(normalize(B+trs(vL*2.,w3)*.05));s.ro=.5;s.ao=A;c=lit(s,vW,vS,1.7);}
 // 要出手的那只手、那根棍：从里面烧红
 if(vG.y>.004){float n=tw(vL*2.1+vec3(0.,-uT*.50,0.),w3)*.62+tw(vL*5.3+vec3(0.,-uT*.9,.3),w3)*.38,h=vG.y;c*=mix(vec3(1.),vec3(1.0,.52,.30),h*.62);c+=vec3(1.,.185,.018)*h*h*(1.9*smoothstep(.485,.70,n+.12*cc-.05*cx)+.050)*(.35+.65*A)*(m==1?.45:1.);c+=vec3(1.,.27,.035)*h*h*pow(1.-nv,2.6)*.95*(.4+.6*A);}
 {float k=pow(1.-nv,3.4)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(uFc*vec3(1.,.62,.24)*.55+vec3(.10,.14,.21)*uAmb)*k*(.20+.50*A)*(m==3||m==5?.25:.75);}   // 背后火把、月光勾出来的边
 c*=mix(1.,.10,vG.w);
 {float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);c=mix(c,(uFc*.050+vec3(.0050,.0046,.0046))*mix(1.,.35,smoothstep(1.,5.,vW.y)),f);}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 天：月亮、薄云、星星（两道墙中间露出来的那一条；飞出去以后躺着看） ——
const FSK=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uF,uR,uU,uFc;uniform vec4 uPj,uMd;uniform float uT,uFl,uK;   // uMd 月亮在哪里、多大（正弦）
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl>.5)d.y=-d.y;float el=d.y;
 vec3 c=mix(vec3(.0100,.0082,.0076),vec3(.0030,.0036,.0058),smoothstep(0.,.55,el))+uFc*.016*exp(-max(el,0.)*5.);
 if(el>.02){vec2 g=d.xz/(.35+d.y)*30.,i=floor(g),f=fract(g)-.5;float h=h2(i);c+=vec3(1.,.95,.86)*.55*step(.90,h)*smoothstep(.12,.0,length(f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.7))*(.6+.4*sin(uT*(1.+h*3.)+h*40.));
  vec3 M=normalize(uMd.xyz),X=normalize(cross(vec3(0.,1.,.01),M)),Y=cross(M,X);if(dot(d,M)>0.){vec2 m=vec2(dot(d,X),dot(d,Y))/uMd.w;float r=length(m);vec3 mc=vec3(1.,.93,.78);c+=mc*(.060*exp(-max(r-1.,0.)*1.6)+.10*exp(-max(r-1.,0.)*8.))*smoothstep(.96,1.02,r);
   if(r<1.03){float z=sqrt(max(1.-r*r,0.));vec2 v=m/(.62+.38*z),s=v*.118+vec2(.37,.61);vec2 wp=(texture(uNz,s*1.7).xy-.5)*.060;float a=texture(uNz,s+wp).w,b=texture(uNz,s*2.9+.2).w,e=texture(uNz,s*7.1).x,mare=smoothstep(.44,.58,a*.80+b*.20+.05*m.y);c=mix(c,mc*(.95-.52*mare)*(.74+.34*b+.16*e)*(.72+.28*z)*1.25,smoothstep(1.02,.985,r));}}
  vec2 w=d.xz/(.22+d.y)*.16+vec2(uT*.0022,.1);float n=texture(uNz,w).w*.65+texture(uNz,w*2.7+.3).w*.35,k=smoothstep(.50,.72,n)*smoothstep(.02,.25,el);c=mix(c,vec3(.012,.0125,.0150)+vec3(.10,.095,.085)*exp(-length(d-M)*3.2),k*.72);}
 o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform float uK;void main(){o=vec4(textureLod(uS,u,0.).rgb*uK,0.);}`;
// —— 地面：湿的石板，照得出火光 ——
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW,vS;uniform mat4 uSM;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),0.,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+SHD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[12],uFg;uniform vec2 uRs;   // uRp 踩下去、落下来的水圈 x z 多久 多大
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;vec2 sz=vec2(.88,.62),q=p/sz;q.x+=.5*mod(floor(q.y),2.);vec2 id=floor(q),f=(fract(q)-.5)*sz;float ed=min(sz.x*.5-abs(f.x),sz.y*.5-abs(f.y)),hh=fract(sin(dot(id,vec2(127.1,311.7)))*43758.5),fd=1./(1.+D*D*.02);
 float jt=smoothstep(.030,.008,ed),n1=texture(uNz,p*.21+hh*.37).w,n2=texture(uNz,p*.73+hh).x,n3=texture(uNz,p*2.3).y,pd=smoothstep(.435,.56,texture(uNz,p*.085+.31).w*.7+n1*.3+.10*jt);   // pd 积水的地方
 vec2 g=(texture(uNz,p*.9+hh).xy-.5)*.30*(1.-pd)*fd+(vec2(hh,fract(hh*7.3))-.5)*.045*(1.-pd)+normalize(f+1e-4)*jt*.35*fd*(1.-.7*pd)+(texture(uNz,p*.6+vec2(uT*.02,uT*.013)).xy-.5)*.035*pd;
 for(int i=0;i<12;i++){vec4 r=uRp[i];if(r.w<=0.)continue;vec2 e=p-r.xy;float d=length(e)+1e-3,x=d-r.z*1.1,k=r.w*exp(-r.z*2.4)*exp(-x*x*60.)*(1.-exp(-d*9.));g+=e/d*cos(x*34.)*k*.6;}
 vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),fr=pow(1.-nv,5.),ro=mix(.42,.05,pd);vec2 uv=gl_FragCoord.xy/uRs,s0=uv+vec2(N.x,-abs(N.z)*.25+N.z*.55)*vec2(.16,.42)*min(1.,2.2/D+.05);
 vec3 rf=vec3(0.);float W=0.,sp=mix(.075,.012,pd)*min(1.,D*.22+.25);for(int i=0;i<9;i++){float z=float(i)/8.-.5,k=1.-abs(z)*1.2;rf+=textureLod(uRf,clamp(s0+vec2(N.x*.05*z,z*sp*2.),vec2(.003),vec2(.997)),mix(2.4,.6,pd)).rgb*k;W+=k;}rf/=W;
 vec3 al=mix(vec3(.034,.031,.028),vec3(.098,.090,.080),clamp(.5+1.3*(n1-.5)+1.1*(n2-.5)+.7*(n3-.5)+.55*(hh-.5),0.,1.))*(1.-.75*jt)*mix(1.,.42,pd);float nl=max(dot(N,uKey),0.),sh=shadow(vS,.003,1.8);
 vec3 c=al*(mix(vec3(.060,.036,.022),vec3(.050,.052,.062),.8)*uAmb*1.2+dif(vW,N)*1.15+uKeyC*nl*sh*.32);c+=rf*(.085+.92*fr+.26*pd)*mix(.70,1.,pd)*(1.-.6*jt*(1.-pd));c+=lan(vW,reflect(-V,N),ro)*(.05+.95*fr)*.8;
 float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,uFc*.050+vec3(.0050,.0046,.0046),fg);o=vec4(c*uDim,1.);}`;
// ===== 画面 3：铜人怎么动、巷子、火把、屏幕裂开、画一格 =====
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,1.6,4],fov:1.2,yaw:0,pit:0,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.5],ca:0,vig:.44,sat:1.05,wv:[0,0,0,0],vp:null,ck:0,ckr:0,ckc:[.5,.5],kn:0,kp:new Float32Array(12),go:0,fg:.045};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const DG=PI/180,NMAN=18,SP=4.2,Z0=-7,manZ=k=>Z0-k*SP,BZ=manZ(17)-7.2,SEG=4.5;   // 铜人隔几米一个、第一个在哪里、大钟在哪里；巷子一段几米
// ——— 给 4-game.js、5-ui.js 用的 ———
// 铜人 MN[i]：on、x z、ry 朝哪里、eye 眼睛多亮、ht [右手, 左手, 长棍] 烧多红、gun 有没有拿棍、P 现在的姿势、dk 多暗
// 姿势：[扭腰, 前倾, 蹲多低, 点头, 转头, 右手 a b c i e t, 左手 a b c i e t]（度；蹲是米）。左手跟右手同一套，程式照镜子
const PZ=(tw,ln,cr,hx,hy,R,L)=>[tw,ln,cr,hx,hy,...R,...L];
const POSE={
 stand:PZ(0,0,0,0,0,[-6,0,-14,0,-22,0],[-6,0,-14,0,-22,0]),
 guard:PZ(0,3,.03,2,0,[-38,0,-20,34,-96,0],[-38,0,-20,34,-96,0]),
 // 拳：右手往后拉、打出去（左手的把左右换过来就是）
 pw:PZ(-34,-5,.06,3,26,[46,0,-20,0,-116,0],[-64,0,-10,18,-62,0]),
 ph:PZ(34,17,.04,-6,-30,[-88,6,5,0,-3,0],[34,0,-16,0,-112,0]),
 // 棍：平平拿着；举到脸那么高往一边绕、扫过去；压到脚边、扫过去
 gi:PZ(0,2,.02,2,0,[-34,0,-3,8,-62,0],[-34,0,-3,8,-62,0]),
 hw:PZ(-62,-3,.0,4,50,[-84,0,-4,4,-22,0],[-84,0,-4,4,-22,0]),
 hh:PZ(92,6,.0,-4,-60,[-84,0,-4,4,-14,0],[-84,0,-4,4,-14,0]),
 lw:PZ(-62,20,.30,-14,50,[-40,0,-3,4,-10,0],[-40,0,-3,4,-10,0]),
 lh:PZ(92,24,.32,-16,-60,[-42,0,-3,4,-8,0],[-42,0,-3,4,-8,0]),
 // 抱拳行礼
 salute:PZ(0,13,.02,14,0,[-46,0,-14,60,-104,0],[-46,0,-14,60,-104,0])};
const flipP=p=>[-p[0],p[1],p[2],p[3],-p[4],...p.slice(11,17),...p.slice(5,11)],mixP=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const mkM=i=>({i,on:false,x:0,z:manZ(i),ry:0,eye:0,ht:[0,0,0],gun:false,P:POSE.stand.slice(),dk:0,vx:0,sw:0});
const MN=Array.from({length:NMAN},(_,i)=>mkM(i)),DR={a:0,on:true},BL={a:0,v:0,on:true},WD=[];    // 大门开几度（0 关着，正的往里开，负的往外撞开）；大钟荡多斜
let MK={eye:[],fist:{c:[-.42,.698,.004],n:[0,-1,0]},hold:{c:[-.42,.785,-.018]},fire:[[1.5,2.02,.95],[-1.5,2.02,.95]],plq:{c:[0,3.92,.3],w:1.3,h:.44},shoulder:[-.42,1.62,0],elbow:[-.42,1.22,0]},PV={tor:[0,1,0],hed:[0,1.78,.02]};
const ab=(p,M)=>M4.chain(M4.T(p[0],p[1],p[2]),M,M4.T(-p[0],-p[1],-p[2])),MIR=M4.S(-1,1,1);
function manM(m){const P=m.P,O={},root=M4.chain(M4.T(m.x,0,m.z),M4.Y(m.ry),m.sw?M4.Z(m.sw):M4.I()),t=PV.tor;O.leg=root;const tor=M4.chain(root,M4.T(t[0],t[1]-P[2],t[2]),M4.X(P[1]*DG),M4.Y(P[0]*DG),M4.T(-t[0],-t[1],-t[2]));O.tor=tor;O.hed=M4.mul(tor,ab(PV.hed,M4.chain(M4.Y(P[4]*DG),M4.X(P[3]*DG))));
 const arm=(q,S)=>{const s=MK.shoulder,e=MK.elbow,U=M4.chain(S,ab(s,M4.chain(M4.Z(q[2]*DG),M4.Y(q[1]*DG),M4.X(q[0]*DG),M4.Y(q[3]*DG))));return[U,M4.mul(U,ab(e,M4.chain(M4.X(q[4]*DG),M4.Y(q[5]*DG))))]};
 [O.uR,O.fR]=arm(P.slice(5,11),tor);[O.uL,O.fL]=arm(P.slice(11,17),M4.mul(tor,MIR));
 if(m.gun){const a=M4.pt(O.fR,MK.hold.c),b=M4.pt(O.fL,MK.hold.c),c=V3.add(a,V3.sub(b,a),.5),X=V3.nz(V3.sub(b,a)),Z=V3.nz(V3.x(X,[0,1,.001])),Y=V3.x(Z,X);O.gun=new Float32Array([...X,0,...Y,0,...Z,0,...c,1])}
 m.O=O;return O}
const fistP=(m,left)=>M4.pt(left?m.O.fL:m.O.fR,MK.fist.c);      // 拳面在哪里
const tipP=(m,s)=>M4.pt(m.O.gun,[s*1.12,0,0]);                  // 棍子的头
// 水圈、碎木头
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>12)RPL.shift()}
const FLK=Array.from({length:64},(_,i)=>[i*1.7%6.28,3.1+i*.37%2.3,7.3+i*.61%3.1]),flick=(i,t)=>{const f=FLK[i&63];return .80+.13*Math.sin(t*f[1]+f[0])+.09*Math.sin(t*f[2]+f[0]*2.)+.05*Math.sin(t*17.3+f[0])};
const segZ=k=>-SEG*(k+.5)-.35;      // 第 k 段巷子的中间
function stepG(dt){for(const r of RPL)r.t+=dt;BL.v+=(-22*BL.a-.55*BL.v)*dt;BL.a+=BL.v*dt;
 // 火把
 if(!calm.matches||Math.random()<.4){const ez=V.eye[2];for(let k=Math.max(0,Math.floor((-ez-4)/SEG));k<Math.max(0,Math.floor((-ez-4)/SEG))+5;k++)for(const[j,f]of MK.fire.entries()){const z=segZ(k)+f[2];if(z<BZ-2||Math.random()>dt*17)continue;emit({k:4,x:f[0]+R1(-.03,.03),y:f[1]+R1(-.02,.04),z:z+R1(-.03,.03),vx:R1(-.05,.05),vy:R1(.45,.85),vz:R1(-.05,.05),dr:.8,s:R1(.065,.115),gr:-.05,c:[R1(.75,1),.5,.2],a:.95,L:R1(.32,.58),r:R1(0,6),w:R1(-1.5,1.5),fi:.05,fo:.25,fl:-9,tp:1.1});if(Math.random()<.10)emit({k:0,x:f[0],y:f[1]+.1,z,vx:R1(-.2,.2),vy:R1(.5,1.2),vz:R1(-.2,.2),dr:.5,s:R1(.004,.009),c:[2.6,1.1,.3],a:1,L:R1(.6,1.5),fi:.02,fo:.6,fl:-9,g:-.2})}}}
const KEY0=V3.nz([-.42,.80,.56]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,40),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

const NIN=230,IA=new Float32Array(NIN*16);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0);if(i%6000===5999)yield}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./tongren-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pwt=P(VWT,FWT);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);for(const p in H.marks||{})MK[p]=H.marks[p];for(const p of H.parts)PV[p.name]=p.pivot;fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite&&H.lite.length?H.lite:H.full));G.H=H}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.tx=relief(plaqCv('十八铜人'),768,256,2,gl.CLAMP_TO_EDGE,G.prl);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);
 for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/3)),Math.max(2,Math.round(H/3)),1,1)}

// —— 画一格 ——
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},MOON=[.16,1.8,-1,.066];
const G0=[0,0,0,0],putM=(M,g=G0)=>{gl.vertexAttrib4f(3,M[0],M[4],M[8],M[12]);gl.vertexAttrib4f(4,M[1],M[5],M[9],M[13]);gl.vertexAttrib4f(5,M[2],M[6],M[10],M[14]);gl.vertexAttrib4f(6,g[0],g[1],g[2],g[3])};
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 {const cp=Math.cos(V.pit);V.f=[-Math.sin(V.yaw)*cp,Math.sin(V.pit),-Math.cos(V.yaw)*cp];V.r=[Math.cos(V.yaw),0,-Math.sin(V.yaw)]}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[1.95*ky,1.62*ky,1.22*ky],pr=M4.persp(V.fov,W/Hh,.025,130);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,I0=M4.I(),X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],ex=V.eye,ez=ex[2];skyT(W,Hh);
 const fi=1.12*clamp(V.bk,0,2)*(.93+.07*flick(3,t)),FC=[1*fi*.62,.60*fi*.62,.26*fi*.62];ST.dc=ST.tri=0;
 // 看得到的铜人：近的两个细，其他省
 const ms=MN.filter(m=>m.on&&m.z<ez+2.2&&m.z>ez-26).sort((a,b)=>b.z-a.z),near=[...ms].sort((a,b)=>Math.hypot(a.x-ex[0],a.z-ez)-Math.hypot(b.x-ex[0],b.z-ez)).slice(0,3);for(const m of ms)manM(m);
 const cz=near.length?Math.max(ez-6,Math.min(ez,near[0].z)):ez-2,SM=fitSM(boxQ(-1.7,1.7,0,2.7,cz-2.6,cz+2.6),[0,1,cz],.05);
 // 最近的四支火把会照人；要用的时候可以换成别的灯（V.lp）
 const TL=[];for(let k=Math.max(0,Math.floor((-ez-7)/SEG)),n=0;n<5;k++,n++)MK.fire.forEach((f,j)=>{const z=segZ(k)+f[2];if(z>BZ-2)TL.push({p:[f[0]*.93,f[1]+.16,z],i:flick(k*2+j,t),d:Math.abs(z-(ez-1.6))})});TL.sort((a,b)=>a.d-b.d);const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{if(l.i>.005){LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3);return}const q=TL[j];if(!q)return;LP.set([...q.p,.10],j*4);const k=q.i*V.bk*2.1*clamp(1.6-q.d*.10);LC.set([k*1.0,k*.55,k*.20],j*3)});
 let ni=0;const IS={},put=(n,m,g)=>{if(ni>=NIN)return;const o=ni++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA[o+12]=g[0];IA[o+13]=g[1];IA[o+14]=g[2];IA[o+15]=g[3]},grp=(n,f)=>{const a=ni;f();IS[n]=[a,ni-a]};
 const mg=(m,h)=>[m.eye,h,m.i,m.dk],set=(tag,L)=>{grp('leg'+tag,()=>L.forEach(m=>put(0,m.O.leg,mg(m,0))));grp('tor'+tag,()=>L.forEach(m=>put(0,m.O.tor,mg(m,0))));grp('hed'+tag,()=>L.forEach(m=>put(0,m.O.hed,mg(m,0))));grp('uar'+tag,()=>L.forEach(m=>put(0,m.O.uR,mg(m,m.ht[0]*.45))));grp('far'+tag,()=>L.forEach(m=>put(0,m.O.fR,mg(m,m.ht[0]))));grp('uar-'+tag,()=>L.forEach(m=>put(0,m.O.uL,mg(m,m.ht[1]*.45))));grp('far-'+tag,()=>L.forEach(m=>put(0,m.O.fL,mg(m,m.ht[1]))));grp('gun'+tag,()=>L.forEach(m=>m.gun&&put(0,m.O.gun,mg(m,m.ht[2]))))};
 // 近的两个细；再来三个省的；更远的不用算影子跟倒影
 const nr=li?[]:near.slice(0,2),rs=ms.filter(m=>!nr.includes(m)).sort((a,b)=>Math.abs(a.z-ez+1)-Math.abs(b.z-ez+1));set('',nr);set('~',rs.slice(0,3));set('^',rs.slice(3));
 const k0=Math.floor((-ez-3.2)/SEG),sg=[];for(let k=Math.max(0,k0);k<Math.max(0,k0)+9;k++)if(segZ(k)>BZ-4)sg.push(k);grp('wal',()=>sg.slice(0,li?0:2).forEach(k=>put(0,M4.T(0,0,segZ(k)),[0,0,k,0])));grp('wal~',()=>sg.slice(li?0:2).forEach(k=>put(0,M4.T(0,0,segZ(k)),[0,0,k,0])));
 grp('dor',()=>{if(DR.on&&ez<14&&ez>-16)put(0,M4.chain(M4.T(-1.6,0,0),M4.Y(DR.a)),[0,0,0,0])});grp('dor-',()=>{if(DR.on&&ez<14&&ez>-16)put(0,M4.chain(M4.T(1.6,0,0),MIR,M4.Y(DR.a)),[0,0,0,0])});grp('gat',()=>{if(ez<16&&ez>-20&&!V.ng)put(0,I0,[0,0,0,0])});
 grp('bel',()=>{if(BL.on&&ez<BZ+30)put(0,M4.chain(M4.T(0,3.3,BZ),M4.X(BL.a),M4.T(0,-3.3,0)),[0,BL.ht||0,0,0])});grp('lan',()=>{const L=MK.lamp||[0,3.11,-2.10];for(const k of sg.slice(0,5))put(0,M4.chain(M4.T(L[0],L[1],segZ(k)+L[2]),M4.Z(.045*S(t*1.1+k*2.1)),M4.X(.03*S(t*.9+k)),M4.S(1.05)),[0,0,k,0]);if(ez<16&&ez>-14&&!V.ng)for(const s of[-1,1])put(0,M4.chain(M4.T(s*1.32,3.32,.62),M4.Z(.05*S(t*1.3+s)),M4.S(1.25)),[0,0,0,0])});
 if(ni){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16)}
 const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.yaw*.6),Math.sin(V.yaw*.6));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx||G.nz);u.uGo&&gl.uniform1f(u.uGo,V.go);u.uPq&&gl.uniform4f(u.uPq,MK.plq.c[1],MK.plq.w,MK.plq.h,MK.plq.c[2]);u.uFg&&gl.uniform4f(u.uFg,5,V.fg,0,0);return u};
 const inst=(m,n,k=n)=>{const[a,c]=IS[k]||[0,0],r=m.rg[n];if(!c||!r)return;gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,a*64+i*16);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,c);ST.dc++;ST.tri+=r[1]/3*c};
 const PR=['far','uar','hed','tor','leg','gun'],body=(m,tag)=>{gl.bindVertexArray(m.vi);for(const n of PR)inst(m,n,n+tag);gl.frontFace(gl.CW);for(const n of['far','uar'])inst(m,n,n+'-'+tag);gl.frontFace(gl.CCW)};
 const room=(m,ml)=>{gl.bindVertexArray(m.vi);for(const n of['dor','gat','bel','wal'])inst(m,n);gl.frontFace(gl.CW);inst(m,'dor','dor-');gl.frontFace(gl.CCW);gl.bindVertexArray(ml.vi);inst(ml,'wal','wal~');gl.bindVertexArray(m.vi);inst(m,'lan')},all=(m,ml,far)=>{body(m,'');body(ml,'~');far&&body(ml,'^');room(m,ml)};
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const flat=(v,e)=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)};
 const sky=(fl)=>{const p=G.psk,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform3fv(u.uFc,FC);gl.uniform4fv(u.uPj,PJ);gl.uniform4f(u.uMd,MOON[0],MOON[1],MOON[2],MOON[3]);gl.uniform1f(u.uT,t%900);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uK,V.sk??1);quad();ST.dc++};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);body(G.ml,'');body(G.ml,'~');gl.disable(gl.POLYGON_OFFSET_FILL)}
 {const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0);gl.enable(gl.DEPTH_TEST)}
 {const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.disable(gl.DEPTH_TEST);sky(1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);com(G.pbe,vq,em);all(G.ml,G.ml);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);all(M,G.ml,1);gl.disable(gl.CULL_FACE);
 {const u=com(G.pwt,vp);gl.uniform4f(u.uWr,9,0,Math.min(16,ez+3),ez-60);const R8=new Float32Array(48);RPL.forEach((r,i)=>R8.set([r.x,r.z,r.t,r.a],i*4));gl.uniform4fv(u.uRp,R8);gl.uniform2f(u.uRs,W,Hh);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 flat(vp,V.eye);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);bindT(G.pc,'uCk',2,G.ck||G.nz);
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);gl.uniform1f(c.uKn,V.kn);gl.uniform2fv(c.uKp,V.kp);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// —— 屏幕裂开：从刀尖顶到的那一点往外。红、绿 = 每一块玻璃把画面推歪多少，蓝 = 裂缝 ——
function crack(px,py,sz=1){const w=Math.min(1150,Math.round(G.cw*2)),q=w/G.cw,h=Math.round(G.ch*q),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),u=Math.min(w,h);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';const cx=px*q,cy=py*q;
 const ln=(p,e,wd,b,bend=.03)=>{const l=Math.hypot(e[0]-p[0],e[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+e[0])/2+R(-l,l),(p[1]+e[1])/2+R(-l,l));x.lineTo(e[0],e[1]);x.stroke()};
 const n=19,K=10,r0=u*.030*sz,rad=Math.hypot(w,h)*.80*sz,lw=u*.0040,U=[],a0=R(0,TAU);for(let i=0;i<n;i++){const a=a0+(i+R(-.38,.38))/n*TAU,c=[],dr=R(-.06,.06);c.L=i%3===0?1:R(.30,.86);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),g=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(g)*r,cy+Math.sin(g)*r])}U.push(c)}
 for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=6+98*Math.pow(f,1.6);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
 x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05);if(on&&k>1&&Math.random()<.30){const t=R(.25,.8),z=[mix(A[k][0],mix(A[k+1][0],B[k+1][0],t),R(.5,1)),mix(A[k][1],mix(A[k+1][1],B[k+1][1],t),R(.5,1))];ln(A[k],z,lw*.34,60+90*f)}}}
 const nb=46;for(let i=0;i<nb;i++){const g=R(0,TAU),r=r0*R(.9,3.4)*R(.6,1),p=[cx+Math.cos(g)*r,cy+Math.sin(g)*r],l=r0*R(.12,.5),z=R(0,TAU);ln(p,[p[0]+Math.cos(z)*l,p[1]+Math.sin(z)*l],lw*R(.3,.9),R(50,150)*(1-r/(r0*3.8)))}
 if(!G.ck)G.ck=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);V.ckc=[px/G.cw,1-py/G.ch]}
/* 十八铜人的声音。全部当场算出来，没有录音档。
   半夜，很窄的石巷，回声又近又硬；铜人是几百斤的真铜。最要紧的是四种出手一听就分得出：
   左拳在左边、低低的「嘎」；右拳在右边、高的「吱」；扫头往上扬；扫脚擦着石板往下沉。
   HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag() */
class TSnd{
  static HIT={ui:.01,card:.01,swish:.11,tick:.01,draw:.012,step:.01,eye:.1,wind:.014,dodge:.01,miss:.1,near:.02,pass:.05,hit:.05,fly:.1,door:.012,land:.012,bad:.02,open:.1,shut:.012,bell:.05,good:.012,win:.9,rec:.01};
  /* 每样东西多大声 */
  static G={tk:.5,sw:.13,tt:.9,dw:.42,op:.33,sh:.9,st:.32,ey:.33,wd:1,dg:.36,mf:1.75,mh:1.05,ml:1.25,hi:1,pa:.34,nr:.2,wi:.045,to:.04,mu:.05,hb:.15,cr:.036,fw:.42,sb:.75,wh:.16,do:.7,ld:.9,ba:.42,be:.6,dr:.62,qi:.28,cd:.7,bd:.4,lg:.42,ho:.34};
  /* 好几个版本并排：[几个, 每个几秒] */
  static SL={tk:[4,.12],tt:[4,.14],st:[8,.2],ey:[3,.5],wd:[12,.6],dg:[6,.2],mf:[8,.55],mh:[4,.6],ml:[4,.6],pa:[2,.7],sb:[4,.26],wh:[4,1.35],dr:[4,.8],qi:[2,.9],cd:[2,.4],bd:[3,.7]};
  static SR={wi:24000,to:24000,mu:24000,hb:24000,cr:32000,fw:32000,wh:32000,sw:32000,ho:32000,op:32000};
  static SE={};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.sv=null;this.tn=0;this.out=1;this.ft=0;this.wt=0;this.nt=this.qf=-9;
    this.q=['tk','sw','tt','dw','op','sh','st','ey','wd','dg','mf','mh','ml','hi','pa','ir','nr','wi','to','mu','hb','cr','fw','sb','wh','do','ld','ba','be','dr','qi','cd','bd','lg','ho'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||TSnd.MK[j.k](TSnd.kit(TSnd.SE[j.k]||7,TSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1700,1300,2,1.6],sw:[.26,.08,2600,1600,.8,.9],tt:[.04,.0004,1500,1100,2,1.8],dw:[.3,.001,1200,900,1.4,1.6],op:[.9,.1,420,300,2,1.6],sh:[.2,.002,420,200,1,3],st:[.05,.001,1300,700,1.2,1.6],ey:[.26,.1,420,200,.8,2],dg:[.14,.012,3200,1800,.6,1.6],mf:[.4,.096,520,260,.6,3],mh:[.4,.096,1500,900,1.2,2.4],ml:[.4,.096,620,300,1,2.6],hi:[1,.047,700,240,.4,3.4],pa:[.2,.001,1900,1800,6,2],nr:[.4,.05,260,140,1,2],
    fw:[1.2,.6,600,1400,.6,1.8],sb:[.2,.08,1400,700,.8,1.6],do:[.6,.003,700,260,.5,3],ld:[.3,.003,300,140,.8,3],ba:[.7,.006,420,300,1.6,2.2],be:[1.8,.047,260,250,1.6,3],dr:[.4,.002,260,120,.9,3],qi:[.4,.001,5200,4600,.8,1.2],cd:[.08,.001,700,420,1.2,2],bd:[.3,.002,420,260,1.2,2.4],lg:[1.2,.004,900,640,.6,2],ho:[.4,.03,700,480,1,2.6]};
  /* 四种出手还没算好的时候：左低、右高、扫头往上、扫脚往下，照样听得出来 */
  static FW=[[.3,.006,330,260,3,2.4],[.3,.006,980,1150,4,2.2],[.3,.01,620,1900,2.4,2.2],[.3,.01,1300,320,2.4,2.2]];
  _fb(k,o){const p=k==='wd'?TSnd.FW[(o.i||0)/3|0]:TSnd.FB[k];if(!p)return TSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:TSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||TSnd.MK[k](TSnd.kit(TSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 出手、擦过去、手上的动作：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 打中、撞门、大钟、闪开走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 底：风、火把、木鱼、心跳、虫
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of TSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...TSnd.BK].map(k=>b[k]);return this.b=b}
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
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.cl=this.still=false;this.qf=this.nt=-9;this.sv=null;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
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
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=TSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s;const end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.value=o.g==null?.5:o.g;
    v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* 底：巷子里的风、火把「噗噗」、很远的木鱼；v 到一半开始有低低的心跳鼓，越后面的铜人越快（eye 会告诉它第几个了）；站在大门外面（v 很小）有虫叫。只是滑到新的大小，不重开 */
  amb(v=0){this.ak=this._k(v);this.out=this.ak<.28?1:0;this.tn=0;this.want=true;if(this._big()&&!this.sv)this._am(.5)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=TSnd.G,k=this.ak,o=this.out,K=['wi','to','mu','hb','cr'];
    if(!this.as){if(!K.every(k=>this._has(k))){this.warm();this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=K.map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,n==='hb'?0:Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,h=this._hb(),g=[G.wi*(.55+.45*k),G.to*(o?.3:.45+.55*Math.min(1,k*2)),G.mu*(k<.4?1:.55),G.hb*h,G.cr*(o?Math.min(1,.4+2.4*k):0)];if(this.still){this.still=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q],i)=>{const p=q.gain,r=s.playbackRate;p.cancelScheduledValues(t);p.setTargetAtTime(g[i],t+w,d);r.cancelScheduledValues(t);r.setTargetAtTime(i===3?.95+.4*h:1,t+w*.5,.08)})}
  /* 心跳鼓多大声、多快：0 没有，1 最急 */
  _hb(){const k=this.ak;return k<.4?0:k>.9?1:.22+.6*this.tn}
  /* 底先静下来：循环照跑，只是没有声音 */
  _ax(d=.05){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,d/5);q.gain.setValueAtTime(0,t+d)}this.still=true}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(S.includes(v.S))v.stop(d)}
  /* 别的先让开：把某几类还没散完的压到 g */
  _duck(S,g,d=.012){const t=this.t;for(const v of this.V)if(!v.x&&S.includes(v.S)&&v.f)v.f.gain.setTargetAtTime(g,t,d)}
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
  _pu(L,S='s',a=1){const id=this.wn,t=this.t,B=TSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  /* 脚步：布鞋踩湿石板，左右脚不一样，很轻 */
  step(v=0){if(this._no('st',.06)||this.t<this.nt)return;v=this._k(v);const f=this.ft=1-this.ft,R=this._r;this._p('st',TSnd.G.st*(.75+.25*v)*R(.85,1.1),'f',{i:f*4+this._nx('s'+f,4),r:R(.96,1.05)*(1+.05*v),p:f?.14:-.14,w:.16})}
  /* 眼睛里面的火点着「嗡——轰」，灰抖下来。v 第几个铜人：心跳跟着急起来 */
  eye(v=0){if(this._no('ey',.12))return;v=this._k(v);if(Math.abs(v-this.tn)>.01){this.tn=v;if(this.as&&!this.still&&!this.sv){const[s,q]=this.as[3],h=this._hb(),t=this.t;q.gain.setTargetAtTime(TSnd.G.hb*h,t,.4);s.playbackRate.setTargetAtTime(.95+.4*h,t,.4)}}if(this.t<this.nt)return;this._p('ey',TSnd.G.ey*(.85+.15*v),'y',{r:this._r(.97,1.03)*(1+.08*v),w:.18})}
  /* 出手！最要紧的一声，别的全部让开。0 左边、低；1 右边、高；2 往上扬；3 擦着石板往下沉。v 越后面越急 */
  wind(t=0,v=0){if(!this._big()||this._gap('wd',.08))return;t=this._i(t,0,3);v=this._k(v);this.wt=t;this._duck('fydmpo',.25);this._p('wd',TSnd.G.wd*[1.15,1.2,.76,.88][t],'w',{i:t*3+this._nx('w'+t,3),r:1+.08*v,p:[-.92,.92,0,0][t],w:.1})}
  /* 身体一闪，衣服「唰」：手指动了马上响。0 太早，只是晃一下 */
  dodge(k=1){if(!this._big()||this._gap('dg',.05))return;const y=+k>0,R=this._r,t=this.o.ctx?this.t:this.c.currentTime+.001;this._duck('fyw',.45,.02);this._p('dg',TSnd.G.dg*(y?1:.5)*R(.92,1.05),'d',{t,r:y?R(.95,1.07):R(.72,.8),f:y?0:2400,p:R(-.15,.15),to:this.b.e,w:.05})}
  /* 擦过去：.1 秒的时候最近。拳从那一边的耳朵旁边过去，棍子从头上、脚下横扫过去；每一种四个版本，不会连着两次一样 */
  miss(t=this.wt){if(!this._big()||this._gap('ms',.12))return;t=this._i(t,0,3);this._duck('fywdp',.3,.02);const n=this.t;this._mi(t,n<this.nt?Math.max(n,this.nt-.1):n)}
  _mi(t,T){const R=this._r,H=TSnd.HIT.miss,s=t===1?1:-1,z=this.sd=-(this.sd||1),G=TSnd.G,n=this._nx('m'+t,4);this.ms=[t,T,t<2?this._p('mf',G.mf*R(.94,1.03),'m',{t:T,i:t*4+n,r:R(.985,1.015),pp:[s*.25,H,s*.95,.4,s*.7],w:.16}):this._p(t>2?'ml':'mh',(t>2?G.ml:G.mh)*R(.94,1.03),'m',{t:T,i:n,r:R(.97,1.04),pp:[z*.9,H,0,.24,-z*.9],w:.16})]}
  /* 差一点点！世界一下子沉到水底下：只剩耳鸣和一下心跳；d 秒以后（拳头真的擦过去的那一刻）整个拉回来，那一声「呼」就落在那里 */
  near(d=.31){if(!this._big()||this._gap('nr',.3))return;d=Math.min(.45,Math.max(.1,+d||.31));const t=this.t,m=this.ms,T=Math.max(t+.06,t+d-this.lag());
    for(const v of[...this.V])if('fywdpm'.includes(v.S)&&!v.x){if(v.s){const r=v.s.playbackRate,z=r.value;r.cancelScheduledValues(t);r.setTargetAtTime(z*.35,t,.03)}v.stop(.09)}
    this._ax(.08);this.rg.gain.cancelScheduledValues(t);this.rg.gain.setTargetAtTime(.04,t,.02);this.rg.gain.setTargetAtTime(1,T-.03,.02);this.nt=T;this.sv=this._p('nr',TSnd.G.nr,'n',{t,w:0});this.sv.f.gain.setTargetAtTime(0,T-.02,.03);if(!this.o.ctx){clearTimeout(this.ts);this.ts=setTimeout(()=>this._us(),(T-t)*1e3+60)}else this._us(T-t);
    if(m&&t-m[1]<.1)this._mi(m[0],Math.max(t,T-.1))}
  /* 拉回来：底慢慢接上 */
  _us(w=0){clearTimeout(this.ts);if(!this.sv)return;this.sv=null;this._am(.12,w)}
  /* 闯过第 k 个：小铜钟一声，一个比一个高，第 6、12、18 个亮 */
  pass(k=1){if(this._no('pa',.1))return;k=this._i(k,1,18);const b=k%6===0;this._p('pa',TSnd.G.pa*(b?1.5:1),'p',{t:this.t+TSnd.HIT.pass-.011,i:b?1:0,r:Math.pow(2,(k-9)/14),p:.1,w:b?.4:.2})}
  /* 打中：全场最重。先把别的全部切断（前面没有半点预告），铜拳头砸在脸上「咚！！」，铜的嗡鸣、玻璃裂开 */
  hit(){if(!this._big()||this._gap('hi',.4))return;this.wn++;this.sv=null;clearTimeout(this.ts);const t=this.t;this.nt=-9;this._off('fywdmpnotsb',.016);this._ax(.016);const r=this.rg.gain;r.cancelScheduledValues(t);r.setTargetAtTime(0,t,.004);r.setValueAtTime(1,t+.06);this.qf=t+.5;this._p('hi',TSnd.G.hi,'h',{t,to:this.b.e,w:0})}
  /* 倒飞 T 秒：风越来越急，两边的铜人「唰、唰」掠过去（跟画面一样的时候、一样的左右），一支竹哨子「咻——」滑上去又滑下来 */
  fly(T=1){if(!this._big()||this._gap('fl',.4))return;T=Math.min(1.4,Math.max(.4,+T||1));const id=++this.wn,t=this.t,l=Math.min(.12,this.lag()),G=TSnd.G,e=t+T-l,W=[.6,.8,1,1.25];
    this._duck('h',.2,.1);const v=this._p('fw',1,'v',{t,r:.8,w:.1}),g=v.v.gain;g.setValueAtTime(G.fw*.08,t);g.exponentialRampToValueAtTime(G.fw,Math.max(t+.1,e-.05));if(v.s&&!v.x){v.s.playbackRate.setValueAtTime(.7,t);v.s.playbackRate.linearRampToValueAtTime(1.55,e)}
    const i=W.reduce((a,w,j)=>Math.abs(w-T)<Math.abs(W[a]-T)?j:a,0);this._p('wh',G.wh,'v',{t:t+.02,i,r:W[i]/T,w:.2});
    const z0=-Math.min(80,(T-.5)/.0095),L=[];let la=-9;for(let j=17;j>=0;j--){const z=-7-4.2*j,q=(z-z0)/(6.4-z0);if(q<=.01)continue;const u=(1.35-Math.sqrt(1.8225-1.4*q))/.7,x=.02+u*T-l-.09;if(x<0||x-la<.055)continue;la=x;L.push([x,()=>{const b=this._r;this._p('sb',G.sb*(.6+.4*u)*b(.85,1.1),'v',{t:t+x,r:b(.94,1.08)*(1+.25*u),p:(j%2?1:-1)*.85,w:.15})}])}this._song(L,t,()=>this.wn===id)}
  /* 撞开大门：木头「砰！！」，碎木头飞，铜门环乱响。外面的虫、风回来了 */
  door(){if(!this._big()||this._gap('do',.3))return;this._duck('v',.4,.03);this._duck('h',.2,.03);this._p('do',TSnd.G.do,'b',{to:this.b.e,w:.1})}
  /* 摔在院子里「噗通」，一口气被压出来；半秒后几只蟋蟀 */
  land(){if(!this._big()||this._gap('ld',.3))return;this.wn++;this._off('vh',.05);this._p('ld',TSnd.G.ld,'b',{to:this.b.e,w:0});this.ak=.25;this.out=1;this.tn=0;this._am(.35,.55)}
  /* 「飞出去了！」：一面打歪的锣，哐——嗷——嗷 */
  bad(){if(this._no('ba',.3))return;this._p('ba',TSnd.G.ba,'b',{w:.08})}
  /* 推门进去：厚木门「吱——呀」，走进去的两步 */
  open(){if(this._no('op',.5))return;const G=TSnd.G,R=this._r;this._p('op',G.op,'o',{w:.1});this.wn++;this._pu([[.74,'st',1.1,{i:1,p:-.12,w:.1}],[1.13,'st',1.2,{i:5,p:.12,w:.16}]],'o')}
  /* 门在背后关上「砰」，门闩落下；外面的声音一下子全部没了 */
  shut(){if(this._no('sh',.3))return;this._p('sh',TSnd.G.sh,'o',{w:.35});this.out=0;this._am(.04)}
  /* 一脚踢在大铜钟上「当————」 */
  bell(){if(!this._big()||this._gap('be',.5))return;this.wn++;this._us();this._off('fywdmpno',.05);this._ax(.06);this.qf=this.t+.5;this._p('be',TSnd.G.be,'b',{to:this.b.e,w:.12});this.ak=.3;this.out=0;this.tn=0;this._am(1,1.6)}
  /* 「闯关成功！」：鼓、钹、一串铜钟往上冲 */
  good(){if(!this._big()||this._gap('go',.5))return;this.wn++;const q=.125,e=this.b.e,L=[[0,'dr',.8,{i:0,to:e}],[0,'qi',.8,{i:0}],[2*q,'dr',.55,{i:2,to:e}],[3*q,'dr',.6,{i:3,to:e}],[4*q,'dr',.8,{i:1,to:e}],[4*q,'qi',.8,{i:0}],[6*q,'dr',.6,{i:2,to:e}],[7*q,'dr',.7,{i:3,to:e}],[8*q,'dr',1,{i:0,to:e}],[8*q,'qi',1.3,{i:1}],[8*q,'lg',.35,{r:1.3}]];
    [0,2,4,7,9,12,14,16,19].forEach((n,j)=>L.push([j*q,'pa',1.3+.08*j,{i:1,r:.8*Math.pow(2,n/12),p:-.35+.08*j,w:.3}]));this._pu(L,'s',.8)}
  /* 铜人王：九下铜鼓由远到近，一对一对醒过来；.9 秒十八个一起抱拳「喝！」，大鼓大锣；后面慢慢散开 */
  win(){if(!this._big()||this._gap('wi',1))return;this._us();this._off('fywdmpnotsbvh',.2);this.wn++;const e=this.b.e,H=TSnd.HIT.win-.004,L=[];for(let j=0;j<9;j++){const n=j/8;L.push([.012+.092*j,'bd',.22+.6*n*n,{i:j%3,f:700+4200*n*n,r:.94+.012*j,p:(j%2?1:-1)*(.5-.3*n),w:.5-.34*n}])}
    L.push([H,'ho',1,{to:e,w:.25}],[H,'dr',.66,{i:0,to:e,w:.3}],[H,'lg',.36,{to:e,w:.2}],[H+.9,'dr',.45,{i:1,r:.9,f:900,w:.5}],[H+1.75,'be',.16,{r:1.12,o:.044,f:2400,w:.5}]);this._pu(L,'s',1.08)}
  /* 一个人破纪录：一串小铜钟，最后一声亮的 */
  rec(){if(!this._big()||this._gap('rc',1))return;this.wn++;const L=[];[0,4,7,12,7,12,16].forEach((n,i)=>L.push([[0,.08,.16,.24,.38,.46,.54][i],'pa',1.5+.12*i,{i:i>5?1:0,r:.95*Math.pow(2,n/12),p:.3-.1*i,w:.3}]));L.push([.54,'qi',1,{i:1}],[.54,'dr',.5,{i:1}]);this._pu(L)}
  /* 按钮、牌子、换场、抽签、抽到 */
  ui(){if(this._no('ui',.03))return;this._p('tk',TSnd.G.tk,'t',{r:this._r(.96,1.04),w:.04})}
  card(){if(this._no('cd',.05))return;this._p('cd',TSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  swish(){if(this._no('si',.05))return;this.wn++;this._us();this.nt=-9;this._off('fywdmpnosbvh',.35);this._p('sw',TSnd.G.sw,'t',{r:this._r(.96,1.05),w:.08})}
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tt',TSnd.G.tt*(.6+.4*k)*this._r(.9,1.08),'t',{r:this._r(.97,1.03)*(1+.1*k),p:this._r(-.35,.35),w:.1})}
  draw(){if(this._no('dr',.1))return;this._off('t',.05);this._p('dw',TSnd.G.dw,'t',{w:.2})}
  /* 所有还在响的长音收掉（底不管） */
  rest(){this._ck();this.wn++;this.nt=-9;this._us();this._off('nvhwo',.06)}
  /* 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） */
  stop(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of TSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.sv=null;this.nt=-9;clearTimeout(this.ts);clearTimeout(this.tw)}
  /* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，打中会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of TSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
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
    ev=function*(K,ch,fd,q,f){const[N,L]=TSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
    /* 把 s 加进 d：从第 t 秒开始，左右各多大 */
    add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s.length>1?s[h]:s[0]||s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
    return{SR,rn,U,buf,flt,mode,bank,burst,nw,skin,stick,sub,lvl,lim,end,cut,ev,thud,seg,roam,hall,add}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 收尾：加大江两岸的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*TSnd.fin(k,d,fd,q,th)}
  /* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
  static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=TSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=TSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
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
  /* 大鼓：水牛皮绷在整段樟木挖的桶上，粗木槌抡下去。先是木槌「嗒」，皮和桶里的空气跟着「咚」；f 皮最低那个音，x 敲在哪里（0 正中 1 鼓边），h 多用力，T 几秒散完。
     手机放不出低音，所以 300 到 900 赫那一声「咚」要够厚：桶身、桶里的空气自己的共振写在后面 */
  static*gu(k,d,t,f,x,h,T,p=0){const U=k.U,r=Math.pow(f/68,.4);yield*k.skin(d,t,f,x,h*(f<68?.8:f<99?.64:.22),T,560+280*h,{b:1.8,p});k.nw(d,t,.00025,.8*h,{p});k.nw(d,t+.0009,.0011,1.4*h,{p});k.nw(d,t+.0031,.0017,1*h,{p});k.burst(d,t,.005,3400,2000,.7,.9*h,{a:.0001,p});k.burst(d,t,.018,1600,900,.7,1.3*h,{a:.0002,p});k.burst(d,t,.06,720,420,.7,2*h,{a:.0005,p});yield;
    for(const[F,a,D]of[[171,.85,.26],[232,1,.24],[309,1.6,.23],[402,2.05,.21],[497,2.1,.18],[612,1.9,.15],[748,1.55,.12],[905,1.15,.09],[1130,.62,.06],[1480,.34,.04]])k.mode(d,t,F*r*U(.965,1.035),a*h*.72,D*Math.min(1.35,T/.62),{gl:.12,gt:.014,a:.0006,p:p+U(-.08,.08),c:U(0,1)<.3});yield}
  /* 一个人扯开嗓子喊一声：声带一下下开合，每一下大小都不一样；嘴巴四个共振，从 A 变到 B。b 几赫、f(x) 音高怎么走、s 高矮、h 多沙哑 */
  static VW={a:[800,1250,2600,3500],h:[500,1120,2380,3300]};
  static*han(k,T,b,A,B,s,h,f){const SR=k.SR,{sin,min,max,pow}=Math,n=T*SR|0,o=new Float32Array(n),F=[0,1,2,3].map(()=>k.flt()),w=k.roam(6);let ph=0,sb=1,z0=0,st=0,e=0,jt=0;for(let i=0;i<n;i++){const x=i/n;if((i&31)===0){const m=min(1,max(0,(x-.15)/.5));for(let q=0;q<4;q++)F[q].set((A[q]+(B[q]-A[q])*m)*s,[3.2,5,6.5,7][q]);st=b*f(x)*(1+.02*w())/SR;e=min(1,x*T/.05)*pow(min(1,(1-x)*2.2),1.3);if((i&1023)===992)yield}
      jt+=(k.rn()-jt)*.01;ph+=st*(1+jt*.8);if(ph>=1){ph-=1;sb=1-h*k.U(0,1)}const z=ph<.54?sin(ph/.54*3.1416)*ph*sb:0,y=(z-z0)*6.5*SR/48e3+k.rn()*.07;z0=z;o[i]=(F[0].bp(y)+F[1].bp(y)*1.1+F[2].bp(y)*.8+F[3].bp(y)*.45)*e}return o}
  /* 把一个人放进人群里：t 几秒、r 快慢、g 多大、p 左右、f 远近（远的闷）；wr 就绕回开头，做一直转的；sy 一秒讲几个字（没写就是一口气长长地喊） */
  static put(k,d,x,t,r,g,p,f,wr,sy){const SR=k.SR,q=r*24000/SR,N=d[0].length,i0=t*SR|0,n=(x.length-1)/q|0,gl=g*Math.min(1,1-p),gr=g*Math.min(1,1+p),A=d[0],B=d[1];const ph=k.U(0,3);let y=0,y2=0,s=1,S=1;for(let i=0;i<n;i++){let j=i0+i;if(sy&&(i&31)===0)S=.08+1.5*Math.pow(Math.abs(Math.sin(ph+3.1416*sy*i/SR)),1.6);s+=(S-s)*.02;if(j>=N){if(!wr)break;j%=N}const a=i*q,h=a|0,z=(x[h]+(x[h+1]-x[h])*(a-h))*s;y+=(z-y)*f;y2+=(y-y2)*Math.min(1,f*1.6);A[j]+=y2*gl;B[j]+=y2*gr}}
  /* 大锣的共振：低的一个一个写，往上密密一片；越高的越晚才涌出来，也越快散掉。F 大小，L 散得多慢，B 涌得多慢，n 上面几个 */
  static luo(k,F,{B=1,L=1,n=130,br=1}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*9/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[58,.4],[86,.6],[111,.8],[134,1],[163,.9],[189,.8],[211,1],[243,.8],[274,.95],[301,.7],[337,.9],[374,.75],[409,.8],[451,.7],[498,.75],[543,.65]])add(f*F,a);for(let i=0;i<n;i++){const f=570*pow(21,(i+U(0,1))/n)*F,o=Math.log2(f/2600)/1.1;add(f,br*.5*(1+.5*Math.exp(-o*o))/(1+pow(f/9000,2)))}return M}
  /* 一样东西从你旁边擦过去：H 秒的时候最近。越近越大声、音越高，一过去马上低下去，风里全是一团一团的乱流。B=[[几赫, 多窄, 多大, 粒子]…]，rd 过去以后多快散掉，m 音高 [远, 最近, 过去]，R 乱流一秒几团，z 多乱 */
  static*cao(k,d,t,H,rd,B,{p=0,m=[.72,1.1,.6],R=45,z=.32,w=2.6}={}){const SR=k.SR,{min,max,pow,exp}=Math,i0=t*SR|0,n=min(d[0].length-i0,(H+rd*6)*SR|0),A=d[0],C=d[1],g0=min(1,1-p),g1=min(1,1+p);for(const[f,q,g,l]of B){const F=k.flt(),N=TSnd.li(k,f,l),W=k.roam(R),cm=.62*Math.sqrt(SR/2/(1.57*f/q))*g;let e=0,y0=0;for(let i=0;i<n;i++){if((i&31)===0){const u=i/SR-H;F.set(f*(u<0?m[0]+(m[1]-m[0])*pow(1+u/H,1.6):m[2]+(m[1]-m[2])*exp(-u/.045)),q);e=(u<0?pow(max(0,1+u/H),w):exp(-u/rd))*exp(z*W())*min(1,(n-i)/900)}y0+=(e-y0)*.04;const y=F.bp(k.rn()*N())*y0*cm;A[i0+i]+=y*g0;if(C)C[i0+i]+=y*g1;if((i&2047)===2047)yield}yield}}
  /* 放的时候忽快忽慢：r(第几秒) 是快慢。锣打歪了就是这样「嗷——嗷」 */
  static*wai(k,d,r){const n=d[0].length,o=d.map(()=>new Float32Array(n));let x=0,v=1;for(let i=0;i<n;i++){if((i&31)===0)v=r(i/k.SR);const a=x|0,f=x-a;if(a+1>=n)break;for(let h=0;h<d.length;h++)o[h][i]=d[h][a]*(1-f)+d[h][a+1]*f;x+=v;if((i&4095)===4095)yield}return o}
  /* 每样东西怎么算。每个 yield 之间只算一毫秒左右 */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 很窄的石巷：两面石墙离你一米多，声音在中间来回弹，又近又硬；巷子那一头再慢慢应一下 */
    *ir(k){const sr=k.SR,T=1.4,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*5200/sr),p=1-exp(-6.28*190/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q;a+=(b-a)*p;c[i]=(b-a)*(exp(-t*10)+.07*exp(-t*4.2))*(1-exp(-t/.011))*.34;if((i&4095)===0)yield}
        for(const[t,g]of h?[[.0074,1],[.0131,.6],[.0212,.66],[.0268,.36],[.0353,.42],[.049,.28],[.071,.2],[.162,.12],[.171,.1]]:[[.0066,.9],[.0142,.7],[.0197,.5],[.0284,.5],[.0402,.34],[.0545,.26],[.066,.2],[.157,.12],[.176,.1]]){const i0=t*sr|0,w=sr*(t>.15?.003:.0005);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.15?.25:.7);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.4|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* 巷子里的风：从墙缝里挤过去，低低地呜 */
    *wi(k){const D=8.4,d=yield*TSnd.kong(k,9.2,[[150,.9,1,.25,1.2],[320,2.4,.6,.3,2],[690,3.2,.17,.35,3],[1800,1.4,.035,.4,5]],.6);return yield*TSnd.quan(k,d,D)},
    /* 火把：火舌「噗噗」地抖，偶尔一声小爆裂 */
    *to(k){const U=k.U,D=6.7,d=yield*TSnd.kong(k,7.4,[[105,.8,1,.2,9],[250,.9,.85,.25,12],[620,.9,.24,.3,15],[1700,.8,.06,.3,18]],.85);for(let i=0;i<13;i++){const t=U(.05,7.1),p=U(-.7,.7);k.burst(d,t,U(.07,.15),U(260,420),110,.7,U(.5,1.3),{k:'l',a:.012,p});if(i&1)yield}for(let i=0;i<34;i++){const t=U(.05,7.3),p=U(-.8,.8),g=pow(U(.3,1),3)*1.6;k.nw(d,t,.00012,g*.5,{p});k.burst(d,t,U(.002,.007),U(2400,6200),1700,.9,g,{a:.0002,p});if(i%6===5)yield}return yield*TSnd.quan(k,d,D)},
    /* 很远的木鱼，隔着几道墙：笃、笃、笃 */
    *mu(k){const U=k.U,D=8.32,d=k.buf(8.9,2),m=new Float32Array(d[0].length);for(let i=0;i<8;i++){const t=.75+1.04*i+U(-.012,.012),g=U(.8,1.1);for(const[f,a,T]of[[388,1,.1],[396,.5,.09],[612,.5,.07],[905,.3,.045],[1330,.14,.03]])k.mode([m],t,f*U(.995,1.005),a*g*.6,T,{a:.0012,gl:.03,gt:.01});k.burst([m],t,.012,900,600,.9,.4*g,{a:.0008});yield}yield*k.add(d,m,0,.4);yield*k.add(d,yield*k.hall(m,m.length/k.SR,1.7,.42),0,1.3);return yield*TSnd.quan(k,d,D)},
    /* 心跳一样的大鼓：很低，两下一组，槌子包着布 */
    *hb(k){const U=k.U,D=2,d=k.buf(2.3,2);for(const[t,g]of[[.32,1],[.62,.62],[1.32,.94],[1.62,.6]]){yield*k.skin(d,t,54,.16,g*.8,.5,210,{b:.9});for(const[f,a,T]of[[118,.8,.24],[176,.9,.19],[247,.8,.15],[338,.5,.1]])k.mode(d,t,f*U(.98,1.02),a*g*.6,T,{a:.004,gl:.1,gt:.02});yield}return yield*TSnd.quan(k,d,D)},
    /* 院子里的虫：三四只蟋蟀，远近不一样，一阵一阵；外面开阔的夜风 */
    *cr(k){const U=k.U,SR=k.SR,D=7.3,d=yield*TSnd.kong(k,8,[[240,.8,1,.25,1],[620,.8,.35,.3,1.6]],.5);for(const c of d){for(let i=0;i<c.length;i++)c[i]*=.35;yield}for(const[f,g,p,q,m,s]of[[4350,.9,-.55,.42,4,31],[4820,.5,.6,.55,3,36],[3980,.32,.15,.36,5,28],[5360,.22,-.2,.8,7,40]]){let t=U(0,.3);while(t<7.7){if(U(0,1)<.16){t+=U(.5,1.3);continue}const F=f*U(.992,1.008);for(let j=0;j<m;j++){const i0=(t+j/s)*SR|0,n=.72/s*SR|0;let ph=U(0,6);for(let i=0;i<n&&i0+i<d[0].length;i++){const u=i/n;ph+=6.28318*F*(1+.012*u)/SR;const y=(sin(ph)+.22*k.rn())*pow(sin(3.1416*u),1.4)*g*(.7+.3*j/m);d[0][i0+i]+=y*min(1,1-p);d[1][i0+i]+=y*min(1,1+p)}}t+=q*U(.9,1.15);yield}}return yield*TSnd.quan(k,d,D)},
    /* 脚步：布鞋底「嗒」，石板湿湿的，带一点点水。前四个左脚，后四个右脚 */
    *st(k){const U=k.U;return yield*k.ev('st',1,.02,1.1,function*(d,t,s){const r=s<4?1:1.2;k.nw(d,t,.0005,.4);k.burst(d,t,.012,1700*r,950*r,.8,.8,{a:.0004});k.burst(d,t,.045,400*r,230*r,.8,1,{a:.0018});for(const[f,a,T]of[[158,.6,.05],[236,.5,.04],[352,.35,.03]])k.mode(d,t,f*r*U(.95,1.05),a,T,{gl:.25,gt:.01,a:.0015});k.burst(d,t+.02,.04,5200,3400,.7,.16*U(.6,1.3),{a:.012});for(let i=0;i<4;i++)TSnd.pao(k,d,t+U(.008,.07),U(800,2300),U(.05,.17),U(.008,.02))})},
    /* 眼睛里的火点着：铜肚子里先「嗡」一声涨起来，「轰」地着了，身上的灰沙沙掉下来 */
    *ey(k){const U=k.U;return yield*k.ev('ey',2,.05,1.2,function*(d,t){const M=[];for(const[f,a]of[[104,.7],[156,1],[209,.9],[268,.9],[347,.7],[471,.5],[640,.3]])M.push([f*U(.98,1.02),a*.5,.42,.05,U(-.4,.4),27*U(.9,1.1),.5]);yield*k.bank(d,t,M);const R=k.roam(26);k.burst(d,t+.08,.2,620,150,.6,1.5,{k:'l',a:.016});for(const p of[-.4,.4])yield*TSnd.feng(k,d,t+.07,.32,[[340,640,.8,.8],[900,1500,.8,.3]],x=>min(1,x*7)*pow(1-x,1.9)*exp(.5*R()),p);for(let i=0;i<14;i++)k.burst(d,t+U(.1,.36),U(.003,.009),U(2600,7000),2000,.9,.3*pow(U(.2,1),2),{a:.0006,p:U(-.6,.6)})})},
    /* 出手的那一刻，几百斤的铜关节收紧。四种，每种三份：
       左拳 低低的「嘎——」；右拳 又高又尖的「吱——」；扫头 棍子举起来，一路往上扬；扫脚 棍子擦着石板，一路往下沉 */
    *wd(k){const U=k.U;return yield*k.ev('wd',1,.05,1.5,function*(d,t,s){const y=s/3|0,n=s%3;
      if(y===0){k.thud(d,t,.4,1.25,.08);k.burst(d,t,.02,820,460,.8,1,{a:.0004});for(const[f,a,T]of[[176,.4,.36],[233,.7,.34],[317,1,.3],[428,1,.25],[560,.7,.2],[731,.4,.15]])k.mode(d,t,f*U(.98,1.02),a*.45,T,{a:.003,gl:-.06,gt:.12});yield*k.stick(d,t,.44,x=>40+34*x+4*n,x=>22*min(1,x*30)*pow(1-x,.95),TSnd.zuo(k,8,260,900,9),{j:.14,up:1.1})}
      if(y===1){k.nw(d,t,.0002,.6);k.burst(d,t,.007,3400,2300,.8,.8,{a:.0002});for(const[f,a,T]of[[968,.9,.2],[1421,1,.17],[2090,.8,.13],[3110,.5,.09],[4480,.25,.05]])k.mode(d,t,f*U(.985,1.015),a*.42,T,{a:.0006,gl:-.04,gt:.1});yield*k.stick(d,t,.38,x=>150+120*x+12*n,x=>13*min(1,x*30)*pow(1-x,1.1),TSnd.zuo(k,8,900,4200,13),{j:.1,up:1.16})}
      if(y===2){for(const[f,a]of[[820,.7],[1290,.7],[1930,.45],[2840,.25]])k.mode(d,t,f*U(.98,1.02),a*.55,.42,{a:.006,gl:-.58,gt:.13,c:U(0,1)<.5});yield*TSnd.feng(k,d,t,.44,[[420,2700,1.7,1],[900,4600,1.6,.5]],x=>min(1,x*18)*pow(1-x,1.1));yield*k.stick(d,t,.36,x=>70*pow(4.2,x)+5*n,x=>9*min(1,x*24)*pow(1-x,1),TSnd.zuo(k,7,420,1300,9),{j:.12,up:2.6})}
      if(y===3){k.thud(d,t,.4,1.3,.05);k.burst(d,t,.012,3400,2200,.8,.7,{a:.0004});yield*TSnd.feng(k,d,t,.38,[[3800,210,3.4,1.3,1.2],[2000,160,3,.8,1.4]],x=>min(1,x*24)*pow(1-x,.8));for(const[f,a]of[[262,1],[389,.8],[531,.45]])k.mode(d,t,f*U(.985,1.015),a*1.05,.5,{a:.004,gl:3.2,gt:.09,c:U(0,1)<.5});yield*k.stick(d,t,.36,x=>250*pow(.16,x)+6*n,x=>8*min(1,x*24)*pow(1-x,1),TSnd.zuo(k,7,1500,3600,9),{j:.2,up:.1})}})},
    /* 衣服「唰」：手指动了就响，很短 */
    *dg(k){const U=k.U;return yield*k.ev('dg',1,.02,1.2,function*(d,t){const R=k.roam(70),T=U(.13,.17);yield*TSnd.feng(k,d,t,T,[[1500*U(.85,1.15),2600,.8,.7],[3600*U(.9,1.1),5200,.8,.8],[7200,8200,.9,.35]],x=>min(1,x*18)*pow(1-x,1.5)*exp(.55*R()));k.burst(d,t,.05,420,230,.9,.7,{a:.006})})},
    /* 铜拳头从耳朵旁边擦过去「呼！」：好大一团风，带着铜的低鸣。前四份给左拳，后四份给右拳 */
    *mf(k){const U=k.U,H=TSnd.HIT.miss-.0045;return yield*k.ev('mf',1,.04,2.1,function*(d,t,s){const f=(s<4?.9:1.14)*U(.94,1.06),h=H+U(-.002,.002);yield*TSnd.cao(k,d,t,h,U(.042,.06),[[165*f,.9,1],[340*f,.9,1.1],[700*f,.8,.95],[1500*f,.8,.45],[3300,.8,.14]],{R:U(35,60),m:[.62,1.15,.55],w:5.8,z:.2});k.nw(d,t+h-.002,.0032,.8);k.burst(d,t+h-.004,.05,620*f,300,.7,1,{a:.004});const M=[];for(const[F,a]of[[126,.8],[189,1],[262,.9],[371,.8],[520,.6],[742,.4],[1060,.25]])M.push([F*U(.97,1.03),a*.3,.4,.05,0,U(6,14),.4]);yield*k.bank(d,t+.02,M)})},
    /* 棍子从头上扫过去「嗖——」，尖一点、长一点 */
    *mh(k){const U=k.U,H=TSnd.HIT.miss-.0045;return yield*k.ev('mh',1,.04,2,function*(d,t){const f=U(.9,1.12);yield*TSnd.cao(k,d,t,H,U(.08,.1),[[980*f,3.4,1],[1950*f,3,.6],[3700*f,1.6,.32],[430,1,.45],[210,1,.3]],{R:U(28,44),m:[.5,1.2,.58],z:.26,w:3.6});k.nw(d,t+H-.001,.0012,.45)})},
    /* 棍子从脚底下扫过去：低低的「呼——」，擦着湿石板 */
    *ml(k){const U=k.U,H=TSnd.HIT.miss-.0045;return yield*k.ev('ml',1,.04,2.4,function*(d,t){const f=U(.9,1.12);yield*TSnd.cao(k,d,t,H,U(.085,.11),[[190*f,1.4,1],[400*f,2.2,1.1],[820*f,1.8,.6],[2900,.9,.35,.8]],{R:U(26,40),m:[.6,1.15,.5],w:3.6});k.nw(d,t+H-.002,.0026,.5);for(let i=0;i<5;i++)TSnd.pao(k,d,t+H+U(0,.12),U(500,1500),U(.08,.25),U(.012,.03))})},
    /* 差一点点：世界往下一沉「呜」，耳朵里嗡嗡地鸣，心跳一下 */
    *nr(k){const U=k.U,SR=k.SR,d=k.buf(.62,2),n=d[0].length;yield*k.sub(d,.002,.2,40,170,.035,1.5,.035,.004,.34);for(const p of[-.4,.4])yield*TSnd.feng(k,d,0,.14,[[700,150,1.4,.36],[320,110,1.4,.3]],x=>min(1,x*14)*pow(1-x,2.6),p);for(let h=0;h<2;h++){const F=[[3150,60,.5],[4270,80,.35],[5630,80,.2],[2380,50,.18]].map(([f,q,g])=>{const x=k.flt();x.set(f*(h?1.004:.997),q);return[x,g*7]});for(let i=0;i<n;i++){const t=i/SR,x=k.rn();let y=0;for(const[X,g]of F)y+=X.bp(x)*g;d[h][i]+=y*min(1,t/.06)*.045;if((i&2047)===2047)yield}}
      for(const[t,g]of[[.13,1],[.27,.6]]){for(const[f,a,T]of[[58,.8,.2],[117,.8,.15],[182,1,.12],[266,1,.1],[388,.6,.07]])k.mode(d,t,f,a*g*.13,T,{gl:.45,gt:.02,a:.008});yield}return yield*k.end(d,.04)},
    /* 闯过一个：小铜钟「叮」，很短；第二份亮、长一点 */
    *pa(k){const U=k.U;return yield*k.ev('pa',2,.15,1.2,function*(d,t,s){const f=1180;for(const[x,a,T]of[[1,.42,.24],[1.006,.3,.21],[1.19,.3,.2],[1.52,.42,.2],[1.53,.2,.17],[2.02,.55,.2],[2.035,.3,.18],[2.41,.42,.17],[2.77,.6,.17],[2.79,.3,.15],[3.31,.4,.13],[3.93,.5,.13],[4.66,.34,.1],[5.44,.38,.09],[6.3,.24,.07],[7.32,.24,.06],[.5,.36,.2],[.62,.26,.17],[.753,.3,.15]])k.mode(d,t,f*x,a*.5*(s&&x>1.5?1.35:1),T*(s?1.9:1),{a:.0004,p:U(-.35,.35),c:U(0,1)<.5});k.nw(d,t,.00012,.5);k.burst(d,t,.007,5200,3300,.8,.6,{a:.0001});k.burst(d,t,.012,1500,900,.8,.4,{a:.0003})})},
    /* 打中：前面 .046 秒完全没有声音，铜拳头「咚！！」砸在脸上，闷到胸口；几百斤的铜跟着嗡，面前那块玻璃裂开、碎片掉下来 */
    *hi(k){const U=k.U,SR=k.SR,H=TSnd.HIT.hit-.004,d=k.buf(2.7,2),e=k.buf(2.65,2);for(const[u,w,a]of[[0,.0009,2.4],[.0011,.0004,1.6],[.0032,.0015,1.9],[.0068,.0021,1.5],[.012,.0026,1.1]])k.nw(e,u,w,a,{p:U(-.15,.15)});for(const p of[-.3,.3]){k.burst(e,0,.028,2600,1300,.6,1.9,{a:.0002,p});k.burst(e,0,.13,1250,560,.6,3.6,{a:.0004,p});k.burst(e,.0008,.22,620,300,.6,3.6,{a:.001,p});yield}k.thud(e,0,2.1,.95,.2);for(const[f,a,T]of[[236,1.2,.26],[331,1.5,.24],[442,1.6,.21],[587,1.5,.18],[774,1.2,.14],[1010,.8,.1]])k.mode(e,0,f*U(.98,1.02),a*.6,T,{a:.0008,gl:.14,gt:.018,c:U(0,1)<.4});yield*k.lvl(e,0,e[0].length,.25*SR|0,.95,2);
      {const g=k.buf(2.6,2),M=[];for(const[f,a]of[[88,.35],[131,.55],[176,.6],[228,.9],[289,1.2],[367,1.4],[461,1.45],[583,1.4],[729,1.25],[912,1.05],[1150,.85],[1460,.65],[1870,.48],[2400,.34],[3100,.22],[4050,.14]])M.push([f*U(.985,1.015),a,2.1/(1+f/620),.0008+.004*U(0,1),U(-.5,.5),U(3,8),U(.2,.5)]);yield*k.bank(g,0,M,.04,.05);yield*k.lvl(g,0,g[0].length,SR*.5|0,.8,1.6);yield*k.add(e,g,.001,.58)}
      for(let i=0;i<30;i++){const t=.006+.17*pow(U(0,1),2);k.burst(e,t,U(.0015,.006),U(4200,9500),3600,.8,1.1*(1-t*3)*U(.4,1),{a:.0001,p:U(-.8,.8)});if(i%8===7)yield}for(let i=0;i<40;i++){const t=.04+.95*pow(U(0,1),1.4),p=U(-.9,.9),g=.2*(1-.75*t)*U(.4,1);const f=U(2400,5200),T=U(.025,.09);for(const[x,a]of[[1,1],[1.63,.8],[2.18,.6],[2.94,.4]])k.mode(e,t,f*x*U(.96,1.04),g*a*.6,T/(.6+.4*x),{a:.0002,p,c:U(0,1)<.5});k.burst(e,t,.004,U(4600,9000),4000,.8,g*1.4,{a:.0001,p});if(i%8===7)yield}
      yield*k.sub(e,0,.6,40,66,.05,2,.1,.0015,.36);yield*k.lim(e,.5,.07);yield*k.add(d,e,H,1);return yield*TSnd.dian(k,d,.16,.9,.8,2.3,.42)},
    /* 倒飞的风「呼———」 */
    *fw(k){const d=yield*TSnd.kong(k,1.9,[[250,.8,1,.2,10],[600,.8,1,.25,13],[1350,.8,.65,.25,16],[3000,.8,.32,.3,20]],.5);return yield*k.end(d,.05,1.2)},
    /* 两边的铜人掠过去「唰」 */
    *sb(k){const U=k.U;return yield*k.ev('sb',1,.03,1.4,function*(d,t){const f=U(.88,1.14);yield*TSnd.cao(k,d,t,.09,.032,[[420*f,1,.8],[950*f,1,1],[2100*f,1,.7],[4600,.9,.3]],{m:[.7,1.25,.5],R:80});for(const F of[388,611,930])k.mode(d,t+.05,F*f,.12,.14,{a:.03,gl:.12,gt:.05})})},
    /* 竹哨子：里面一根塞子一推一拉，音滑上去又滑下来「咻——嗷」，有一点好笑。四份长短不同，飞多久用哪一份 */
    *wh(k){const U=k.U,SR=k.SR;return yield*k.ev('wh',1,.03,0,function*(d,t,s){const D=[.6,.8,1,1.25][s],n=D*SR|0,i0=t*SR|0,j=k.roam(7),F=k.flt(),F2=k.flt(),c=d[0];let ph=0,f=500,e=0;for(let i=0;i<n;i++){if((i&31)===0){const u=i/n;f=560*pow(2,1.25*sin(3.1416*pow(u,.72))-.55*u)*(1+.012*j()+.022*min(1,u*3)*sin(34*i/SR));F.set(f,5);F2.set(min(f*3,SR*.4),4);e=min(1,i/SR/.035)*min(1,(1-u)/.12)*(.8+.2*sin(3.1416*u))}ph+=6.28318*f/SR;const x=k.rn();c[i0+i]+=(sin(ph)*.6+.13*sin(3*ph+.6)+.04*sin(5*ph)+F.bp(x)*1.7+F2.bp(x)*.5+x*.018)*e;if((i&2047)===2047)yield}k.burst(d,t,.03,1700,900,1,.7,{a:.002})})},
    /* 撞开大门：厚木门「砰！！」整个爆开，碎木头乱飞，铜门环叮叮当当 */
    *do(k){const U=k.U,SR=k.SR,H=TSnd.HIT.door-.004,d=k.buf(1.9,2);for(const[u,w,a]of[[0,.0008,2],[.0022,.0012,1.6],[.007,.002,1.2]])k.nw(d,H+u,w,a,{p:U(-.2,.2)});for(const p of[-.35,.35]){k.burst(d,H,.035,2300,1100,.6,1.8,{a:.0002,p});k.burst(d,H,.12,900,420,.6,2.4,{a:.0005,p});yield}k.thud(d,H,1.8,.95,.15);for(let i=0;i<26;i++){const f=95*pow(13,(i+U(0,1))/26);k.mode(d,H+U(0,.006),f,U(.5,1)*1.2*min(1,f/260)/(1+f/1600),U(.09,.2)/(1+f/1900),{a:.0006,gl:.05,gt:.01,p:U(-.5,.5),c:i&1});if(i%8===7)yield}yield*k.lvl(d,0,d[0].length,0,.95,1.7);
      for(let i=0;i<44;i++){const t=H+.015+1.2*pow(U(0,1),1.7),g=.55*pow(U(.35,1),2)*(1-.7*(t-H)),p=U(-.9,.9),r=U(.7,1.5);k.nw(d,t,.0002,g*.7,{p});k.burst(d,t,U(.004,.012),2400*r,1100*r,.8,g,{a:.0002,p});for(const[f,a,T]of[[520,.7,.035],[870,.8,.028],[1420,.5,.02]])k.mode(d,t,f*r,a*g*.8,T,{a:.0003,p});if(i%6===5)yield}
      yield*TSnd.qiao(k,d,H+.02,[[0,.3],[.085,.27],[.14,.22],[.23,.21],[.285,.15],[.39,.12],[.47,.09],[.62,.07],[.74,.045]],[[742,.5,.5],[1183,.6,.42],[1762,.55,.34],[2540,.42,.25],[3610,.3,.17],[5130,.17,.1]]);yield*k.sub(d,H,.5,44,60,.045,1.8,.12,.0015,.5);yield*k.lim(d,.5,.05);return yield*TSnd.dian(k,d,.1,.8,.5,2.3,.45)},
    /* 摔在院子里「噗通」，弹一下，一口气被压出来「呃」，灰尘、小石子 */
    *ld(k){const U=k.U,H=TSnd.HIT.land-.004,d=k.buf(1.1,2);for(const[t,g]of[[H,1],[H+.19,.42]]){k.nw(d,t,.002,.9*g);k.thud(d,t,1.7*g,.8,.14);k.burst(d,t,.1,420,150,.7,2.4*g,{k:'l',a:.0015});k.burst(d,t,.045,1000,460,.7,1.5*g,{a:.001});yield}yield*k.sub(d,H,.4,44,52,.04,1.7,.09,.002,.5);const R=k.roam(30);yield*TSnd.feng(k,d,H+.03,.24,[[540,380,2,1],[1150,820,2,.6],[2500,1700,1.3,.3]],x=>min(1,x*12)*pow(1-x,1.5)*exp(.3*R()));for(const p of[-.5,.5])yield*TSnd.feng(k,d,H+.05,.7,[[1500,900,.7,.22,1],[4200,2600,.7,.14,.8]],x=>min(1,x*9)*pow(1-x,2),p);for(let i=0;i<15;i++){const t=H+.06+.7*pow(U(0,1),1.4);k.burst(d,t,U(.003,.008),U(1500,4200),1200,.9,.4*pow(U(.3,1),2),{a:.0003,p:U(-.8,.8)})}return yield*TSnd.fin(k,d,.3,1.6,.55)},
    /* 一面打歪的锣「哐——嗷——嗷」 */
    *ba(k){const U=k.U,M=[];let d=k.buf(2.3,2);for(const[f,a]of[[196,.8],[248,1],[311,.9],[367,1],[446,.9],[539,.8],[655,.7],[790,.55],[960,.45]])M.push([f,a*.5,1.7,.004,U(-.35,.35),U(3,7),.3]);for(let i=0;i<60;i++){const f=1000*pow(7,(i+U(0,1))/60),h=f/1000;M.push([f,U(.5,1)*.2/(1+pow(h/2.6,1.4)),1.2/(1+h*.5),.003+.012*h,U(-.6,.6),U(5,11),U(.2,.6)])}yield*k.bank(d,.008,M,.05,.06,.012);k.burst(d,.008,.03,1800,900,.7,1.4,{a:.0004});k.burst(d,.008,.06,520,300,.8,1,{a:.0008});yield*k.lvl(d,0,d[0].length,0,.9);d=yield*TSnd.wai(k,d,t=>t<.05?1.1:.9+.2*exp(-(t-.05)/.05)+.13*sin(6.28318*3.1*(t-.05)*(1+.25*t))*min(1,(t-.05)/.08)*exp(-t*.9)-.05*t);return yield*k.end(d.map(c=>c.subarray(0,1.9*k.SR|0)),.6,1.4)},
    /* 厚木门推开「吱——呀」 */
    *op(k){const U=k.U,d=k.buf(1.5,2);k.thud(d,.01,.6,1.1,.08);k.burst(d,.01,.02,1200,700,.8,.7);for(const[f,a,T]of[[1130,.3,.3],[1702,.3,.22],[2580,.2,.15]])k.mode(d,.015,f,a,T,{a:.0004,p:.2});yield*k.stick(d,.06,.42,x=>190+250*pow(x,1.4)+26*sin(23*x),x=>13*pow(sin(3.1416*pow(x,.6)),.8),TSnd.zuo(k,11,460,3400,13),{j:.05,up:1.2,p:-.3});yield*k.stick(d,.47,.58,x=>330*pow(.27,x)+14*sin(31*x),x=>16*pow(sin(3.1416*pow(x,.55)),.9),TSnd.zuo(k,12,220,2300,11),{j:.07,up:.74,p:.3});for(const p of[-.3,.3])yield*TSnd.feng(k,d,.05,1.1,[[110,130,.8,.16],[230,170,.9,.12]],x=>pow(sin(3.1416*x),1.2),p);return yield*TSnd.fin(k,d,.3,1.5,.6)},
    /* 门在背后关上「砰」，停半拍，门闩落进铁扣「咔嗒」 */
    *sh(k){const U=k.U,H=TSnd.HIT.shut-.0095,d=k.buf(1.3,2);k.nw(d,H,.0016,1.4);for(const p of[-.3,.3]){k.burst(d,H,.03,1500,700,.7,1.1,{a:.0004,p});k.burst(d,H,.11,560,260,.7,2,{a:.001,p})}k.thud(d,H,1.6,.8,.17);yield;for(let i=0;i<16;i++){const f=85*pow(10,(i+U(0,1))/16);k.mode(d,H+U(0,.005),f,U(.4,1)*.7/(1+f/500),U(.1,.24)/(1+f/900),{a:.0008,gl:.05,gt:.012,p:U(-.4,.4),c:i&1})}yield*k.sub(d,H,.4,46,40,.04,1.6,.1,.002,.4);
      for(const[t,g,r]of[[.29,.75,1],[.345,.5,.86],[.372,.3,1.1]]){k.nw(d,t,.0005,.7*g);k.burst(d,t,.016,1900*r,900*r,.8,g,{a:.0003});for(const[f,a,T]of[[286,.9,.09],[431,1,.08],[668,.8,.06],[1010,.5,.045]])k.mode(d,t,f*r,a*g*.6,T,{a:.0005,p:.15});for(const[f,a,T]of[[1480,.5,.2],[2230,.4,.16],[3390,.3,.1]])k.mode(d,t+.002,f*r,a*g*.45,T,{a:.0004,p:.2});yield}return yield*TSnd.fin(k,d,.4,1.5,.58)},
    /* 寺里的大铜钟，比人还高「当————」：先是一脚踢上去的闷响，低低的一大团，慢慢一波一波地晃，很久才散 */
    *be(k){const U=k.U,SR=k.SR,H=TSnd.HIT.bell-.004,d=k.buf(5.2,2),M=[];for(const[f,a,T,b]of[[82,.6,9,.35],[123,.5,7,.5],[165,1,8.5,.8],[206,.7,7,1.1],[248,1,6.5,.9],[331,1.25,5.6,1.3],[415,1.15,4.6,1.6],[498,1.1,4,1.9],[616,.92,3.3,2.2],[748,.78,2.8,2.6],[912,.6,2.3,3],[1130,.36,1.9,3.4],[1405,.27,1.5,3.9],[1750,.2,1.1,4.4],[2210,.13,.8,5],[2900,.08,.5,6]])for(const s of[-1,1])M.push([f+s*b*.5,a*.5,T,.0015+.02*exp(-f/300),s*U(.2,.6),U(.3,1.2),.12]);yield*k.bank(d,H,M,.012,.05);k.nw(d,H,.0018,1.4);k.burst(d,H,.03,1300,600,.7,1.6,{a:.0004});k.burst(d,H,.1,480,240,.7,1.9,{a:.0008});k.thud(d,H,1.3,.9,.14);yield;yield*k.lvl(d,0,d[0].length,0,.95,1.5);yield*k.lim(d,.6,.12);return yield*TSnd.dian(k,d,.18,1.6,1.4,1.25,.6)},
    /* 大鼓四份 */
    *dr(k){return yield*k.ev('dr',2,.12,1.5,function*(d,t,s){const[f,x,h,T]=[[60,.11,1.2,1.1],[66,.2,1,.95],[75,.3,.9,.75],[80,.24,.9,.7]][s];yield*TSnd.gu(k,d,t,f,x,h,T);yield*k.lvl(d,0,d[0].length,0,.95,2);yield*k.lim(d,.5,.015)})},
    /* 小铜钹「锵」，第二份亮、长 */
    *qi(k){const U=k.U;return yield*k.ev('qi',2,.3,1.2,function*(d,t,s){const M=[];for(let i=0;i<96;i++){const f=1150*pow(11.5,(i+U(0,1))/96),h=f/1000;M.push([f,U(.4,1)*.12*(h<2.4?.6:1)/(1+pow(h/(s?8.5:4.4),2.4)),(.36+.34*s)*U(.6,1.3)/(1+pow(h/7,1.6)),.0006+.002*U(0,1),U(-.6,.6),U(8,30),U(.1,.5)])}yield*k.bank(d,t,M,.01,.05);for(const[u,g]of[[0,1],[U(.004,.007),.6],[U(.011,.017),.35]]){k.nw(d,t+u,.00004,.8*g);k.burst(d,t+u,.02,6500,4600,.6,.9*g,{a:.0001})}})},
    /* 大锣 */
    *lg(k){const d=k.buf(3.8,2);yield*k.bank(d,0,TSnd.luo(k,.98,{B:.5,L:.55,n:130,br:1.4}),.03,.2,.01);k.burst(d,0,.03,2300,1100,.6,2.4,{a:.0003});k.burst(d,0,.1,640,300,.6,2.6,{a:.0008});return yield*TSnd.fin(k,d,1.4,1.8,.55)},
    /* 铜鼓「咚」：一面铜的鼓，肚子里嗡 */
    *bd(k){const U=k.U;return yield*k.ev('bd',2,.2,1.5,function*(d,t){k.nw(d,t,.0005,.9);k.burst(d,t,.012,2100,1200,.8,.9,{a:.0002});k.burst(d,t,.05,780,420,.8,1.3,{a:.0006});k.thud(d,t,.9,1.05,.12);for(const[f,a,T]of[[113,.9,.55],[161,.9,.5],[229,1,.46],[302,1,.4],[397,.95,.34],[523,.8,.28],[691,.65,.23],[912,.5,.18],[1243,.38,.14],[1720,.25,.1],[2450,.15,.07]])k.mode(d,t,f*U(.985,1.015),a*.4,T,{a:.0006,gl:.03,gt:.03,p:U(-.3,.3),c:U(0,1)<.5});yield})},
    /* 十八个铜人一起「喝！」：几十个低沉的男声，前后差一点点，混成一声，听不出字 */
    *ho(k){const U=k.U,P=.04,d=k.buf(2.6,2),K=TSnd.kit(77,24000),V=[],W=TSnd.VW;for(let i=0;i<12;i++){const y=yield*TSnd.han(K,.56,K.U(92,148),W.h,i%3?W.h:W.a,K.U(.86,1.02),K.U(.35,.75),x=>1.3-.62*pow(x,.7));let m=1e-9;for(const v of y)m=max(m,abs(v));for(let j=0;j<y.length;j++)y[j]/=m;V.push(y);yield}
      for(let i=0;i<66;i++){TSnd.put(k,d,V[i%12],P+U(-.02,.02)*(i%5?1:1.6)-.012,U(.8,1.16),.3*pow(U(.4,1),1.2),U(-.95,.95),U(.24,.7));if(i&1)yield}for(const p of[-.5,.5])yield*TSnd.feng(k,d,P-.035,.24,[[620,520,1,.6],[1300,1050,1,.6],[2600,2100,1,.3]],x=>min(1,x*9)*pow(1-x,1.7),p);k.thud(d,P,.7,.9,.12);yield*k.lvl(d,0,d[0].length,0,.95,1.6);return yield*TSnd.dian(k,d,.3,1.1,.8,1.5,.55)},
    /* 按钮：小铜扣碰一下石头 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.6);k.burst(d,t,.005,3000,1900,.8,.6,{a:.0001});for(const[f,a,T]of[[1120,.9,.036],[1730,.7,.036],[2590,.85,.036],[3940,.6,.026],[5600,.35,.016]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0002,c:U(0,1)<.5});k.burst(d,t,.012,700,460,.9,.5,{a:.0004})})},
    /* 抽谁先：念珠一颗一颗拨过去 */
    *tt(k){const U=k.U;return yield*k.ev('tt',1,.02,1.3,function*(d,t){for(const[u,g]of[[0,1],[U(.004,.008),.45]]){k.nw(d,t+u,.0001,.8*g);k.burst(d,t+u,.006,3300,2000,.8,.8*g,{a:.0001});for(const[f,a,T]of[[1240,1,.026],[1980,.8,.02],[3050,.5,.014],[760,.4,.02]])k.mode(d,t+u,f*U(.96,1.04),a*g*.5,T,{a:.0002})}})},
    /* 抽到了：木鱼一声、小铜磬一声 */
    *dw(k){const U=k.U,d=k.buf(1.3,2);k.nw(d,.002,.0004,.8);k.burst(d,.002,.016,1300,800,.8,1.6,{a:.0004});for(const[f,a,T]of[[421,1,.17],[433,.6,.15],[668,.8,.11],[985,.6,.075],[1440,.35,.045]])k.mode(d,.002,f,a*1.5,T,{a:.0006,gl:.04,gt:.01});for(const[x,a,T]of[[1,.4,.7],[1.005,.3,.62],[1.19,.28,.5],[1.52,.4,.55],[2.02,.5,.5],[2.03,.3,.45],[2.41,.36,.4],[2.78,.5,.4],[3.31,.32,.3],[3.95,.36,.26],[4.7,.24,.2],[5.5,.24,.16],[7.3,.14,.1]])k.mode(d,.03,934*x,a*.5,T,{a:.0008,p:U(-.4,.4),c:U(0,1)<.5});yield;return yield*TSnd.fin(k,d,.4,1.4,.6)},
    /* 换画面：袖子一甩 */
    *sw(k){const d=k.buf(.7,2),R=k.roam(40);for(const p of[-.4,.4])yield*TSnd.feng(k,d,0,.5,[[600,1300,.8,.6],[1900,3300,.8,.5],[4600,6000,.9,.2]],x=>pow(sin(3.1416*pow(x,.65)),1.7)*exp(.35*R()),p);return yield*k.end(d,.08)},
    /* 牌子：木牌子往墙上一挂 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.05,.07),.4],[U(.1,.13),.18]]){k.thud(d,t+u,.45*g,1.6,.05);k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.01,2300,1200,.7,.7*g,{a:.0003});for(const[f,a,T]of[[334,.9,.08],[447,1,.07],[612,.9,.06],[841,.7,.05],[1180,.45,.035]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0004,c:U(0,1)<.5});yield}})},
  }})();
}
// ===== 玩法：第一人称走进暗巷，十八个铜人一个接一个出手；往反方向滑一下闪开，被打中就飞出大门，闯最多个的赢 =====
const KEY='tr1',NMIN=1,NMAX=10,NQ=18;
const S={n:4,nm:[],snd:1,g:null,end:0,sn:0,bt:[],ls:-1,best:0,hm:0,ok:0};   // bt 这一桌每个人当过几次最少的（sn 个人的时候记的）；ls 下一局谁先闯（上一局最少的那个）；best 一个人玩最多闯几个；ok 闪开过几次（学会了就不再写提示）
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
// 四招：0 左边来的拳 1 右边来的拳 2 棍子扫头 3 棍子扫脚；NEED 要往哪里滑：0 左 1 右 2 上 3 下
const NEED=[1,0,3,2],BAG=[0,0,0,0,0,1,1,1,1,1,2,2,2,2,3,3,3,3];
// 一个人的十八招：四招的数目每个人一样，次序抽的；第一个一定是拳，不会连着三个一样
function mkSeq(){for(;;){const a=BAG.slice();for(let i=a.length-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}if(a[0]<2&&!a.some((v,i)=>i>1&&v===a[i-1]&&v===a[i-2]))return a.join('')}}
// —— 多快：每个铜人手一拉开到打到，W 秒；打完到下一个拉开手，GP 秒 ——
const WT=k=>1.16*Math.pow(.950,k),GP=k=>.82*Math.pow(.966,k);
const T0=[],TS=[];{let t=1.35;for(let k=0;k<NQ;k++){T0.push(t);t+=WT(k);TS.push(t);t+=GP(k)}}
const DL=.06,LATE=.20;                                    // 打到以前 .06 秒还没滑就来不及了（声音要提早叫）；剩不到 .20 秒才滑，算「险」
const T_END=TS[NQ-1]+1.25;                                // 闯完以后几秒踢到大钟
// —— 一局：f 谁先，t 第几个人在闯，sq 每个人的十八招，r 每个人的成绩 {k 闯过几个, ms 平均几毫秒闪开}，c 正在闯的人到哪里了 ——
function newGame(n,first=-1){return{n,f:first>=0&&first<n?first:n>1?fair(n):0,t:0,ph:n>1&&first<0?'draw':'go',sq:Array.from({length:n},mkSeq),r:Array(n).fill(null),c:{k:0,sum:0},win:-1,lose:-1,nw:0}}
const whoOf=g=>(g.f+g.t)%g.n;
// 闯到一半停下来（切出去、关掉网页）：剩下的招重新抽，数目一样；先看到他要出什么，再切出去也没有用
function reTail(g){const p=whoOf(g),q=g.sq[p],k=g.c.k,a=[...q.slice(k)];let s=q;for(let n=0;n<80;n++){for(let i=a.length-1;i>0;i--){const j=fair(i+1);[a[i],a[j]]=[a[j],a[i]]}s=q.slice(0,k)+a.join('');if(!/(.)\1\1/.test(s)&&(k||+s[0]<2))break}g.sq[p]=s}
function passOne(g,ms){if(g.ph!=='go')return false;g.c.k++;g.c.sum+=clamp(Math.round(ms),1,3000);return g.c.k>=NQ}
function endTurn(g){if(g.ph!=='go')return null;const p=whoOf(g),r=g.r[p]={k:g.c.k,ms:g.c.k?Math.round(g.c.sum/g.c.k):0};g.c={k:0,sum:0};g.t++;if(g.t>=g.n){g.ph='over';finish(g)}return r}
const better=(a,b)=>b.k-a.k||a.ms-b.ms,rankOf=g=>Array.from({length:g.n},(_,i)=>i).sort((x,y)=>g.r[x]&&g.r[y]?better(g.r[x],g.r[y])||x-y:g.r[x]?-1:g.r[y]?1:(x-g.f+g.n)%g.n-(y-g.f+g.n)%g.n);
function finish(g){if(g.n===1){g.nw=g.r[0].k>S.best?1:0;S.best=Math.max(S.best,g.r[0].k);return}const L=rankOf(g);g.win=L[0];g.lose=L[g.n-1];if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[g.lose]++;S.ls=g.lose}
// —— 存档 ——
function okGame(g){try{const n=g.n;if(!isInt(n,NMIN,NMAX)||!isInt(g.f,0,n-1)||!isInt(g.t,0,n)||!['draw','go','over'].includes(g.ph)||!Array.isArray(g.sq)||g.sq.length!==n||!g.sq.every(q=>typeof q==='string'&&/^[0-3]{18}$/.test(q))||!Array.isArray(g.r)||g.r.length!==n||!isInt(g.win,-1,n-1)||!isInt(g.lose,-1,n-1)||!g.c||!isInt(g.c.k,0,NQ)||!isInt(g.c.sum,0,NQ*3000))return null;
 const r=g.r.map(q=>q===null?null:isInt(q.k,0,NQ)&&isInt(q.ms,0,3000)?{k:q.k,ms:q.ms}:0);if(r.includes(0))return null;for(let i=0;i<n;i++)if(!!r[(g.f+i)%n]!==i<g.t)return null;if((g.ph==='over')!==(g.t===n)||g.ph==='draw'&&(g.t||g.c.k||n<2)||g.ph==='over'&&n>1&&(g.win<0||g.lose<0))return null;return{n,f:g.f,t:g.t,ph:g.ph,sq:g.sq.slice(),r,c:g.c.on===1?{k:g.c.k,sum:g.c.sum,on:1}:{k:g.c.k,sum:g.c.sum},win:g.win,lose:g.lose,nw:g.nw===1?1:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,NQ)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,99)?o.ok:0;if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice();S.ls=isInt(o.ls,-1,o.sn-1)?o.ls:-1}else{S.sn=0;S.bt=[];S.ls=-1}S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，draw 抽谁先，ready 站在大门口，walk 走进去，run 闯，hit 被打中飞出去，clear 踢到大钟，win 铜人王，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,o:null,di:0,bob:0,st:0};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof TSnd!=='undefined'&&TSnd.HIT&&TSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
function resetM(){for(const m of MN)Object.assign(m,{on:false,x:0,z:manZ(m.i),ry:0,eye:0,ht:[0,0,0],gun:false,P:POSE.stand.slice(),dk:0,sw:0,ps:0,aw:0})}
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,bob:0,st:0});Object.assign(V,{fade:1,dim:1,rad:0,ca:0,ck:0,roll:0,go:0,fg:.045,sk:1,ng:0});V.wv[3]=0;resetM();Object.assign(DR,{a:0,on:true});Object.assign(BL,{a:0,v:0,on:true,ht:0});RN.on=false;HT.on=false;STR.length=0;DDG.length=0;delete B.dataset.s;CAM.k=null}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n,n>1&&S.sn===n&&S.ls>=0?S.ls:-1);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({draw:toDraw,go:toReady,over:toOver})[g.ph]()}
function lineUp(g){const q=g?g.sq[whoOf(g)]:'012301230123012301',k0=g?g.c.k:0;let sd=1;MN.forEach((m,i)=>{const t=+q[i];m.on=true;m.gun=t>1;sd=m.gun?-sd:sd;m.x=m.gun?sd*.34:0;m.sd=sd;m.ry=m.gun?-sd*.12:0;m.P=(m.gun?POSE.gi:i%3===1?POSE.stand:POSE.guard).slice();if(i<k0)aside(m,1)})}
// 闯过的铜人让到旁边，转过来看着你
function aside(m,now){const s=m.i%2?1:-1,x=s*1.22,ry=-s*1.35;if(now){m.x=x;m.ry=ry;m.gun=false;m.P=POSE.stand.slice();return}const x0=m.x,r0=m.ry;m.gun=false;seq().tw(0,.5,e=>{m.x=mix(x0,x,e);m.ry=mix(r0,ry,e)},EZ.io)}
const setMoon=(x,el)=>{MOON[0]=x;MOON[1]=Math.tan(el);MOON[2]=-1};
function toDraw(){const g=S.g,n=g.n;fresh();lineUp(null);setMoon(.22,.50);mood(.95,1,1);setM('draw');sfx.amb(.2);busy=true;const N=n*2+fair(n)+3,L=[];for(let i=N;i>=0;i--)L.push(((g.f-i)%n+n*9)%n);let t=.35;L.forEach((i,j)=>{const last=j===L.length-1;later(t,()=>{ui.spin(i);sfx.tick(j/L.length);if(last){sfx.draw();haptic(24);busy=false;ui.drawn()}});t+=.075+.30*Math.pow(j/L.length,4)})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='go';save();ui.hide();sfx.swish();cutTo(()=>toReady())}
function toReady(){const g=S.g;if(g.c.on){reTail(g);delete g.c.on;save()}fresh();lineUp(g);setMoon(.22,.50);mood(.95,1,1);setM('ready');sfx.amb(.25)}
// 推门进去
function goIn(){const g=S.g;if(busy||mode!=='ready')return;busy=true;setS('walk');ui.run();sfx.open();haptic([20,30,20]);seq().tw(0,.95,e=>{DR.a=1.62*e},EZ.io).tw(.25,1.55,e=>{CAM.k=[0,1.6+.035*Math.sin(e*18),mix(CZ0,-1.15,e),0,0,FV()];A.bob=e},EZ.io).at(1.62,()=>{sfx.shut();A.shake=.022;haptic(30);DR.a=0;for(let i=0;i<14;i++)emit({k:2,x:R(-1.2,1.2),y:R(.1,2.6),z:-.4+R(-.2,.2),vx:R(-.3,.3),vy:R(-.1,.3),vz:R(-1.2,-.3),dr:2.2,s:R(.08,.18),gr:R(.4,.8),gd:2,c:[.36,.30,.24],a:.22,L:R(.6,1.3),r:R(0,6),w:R(-1,1),fi:.04,fo:.8,fl:-9})}).at(1.80,()=>{busy=false;toRun()})}

// ===== 闯 =====
const RN={sd:[],on:false,t:0,k:0,sq:'',sw:null,near:0,aw:-1,wd:-1,hs:0},HT={on:false,t:0,k:0,z:0,T:1};
const zK=k=>k<0?-1.15:manZ(k);
// 镜头走到哪里：拉开手的时候离他 3.5 米，打到的时候 1.15 米，一直是往前跑的
const KNT=[[0,-1.15]];for(let k=0;k<NQ;k++)KNT.push([T0[k],manZ(k)+3.5],[TS[k],manZ(k)+1.15]);KNT.push([T_END,BZ+1.75]);
function zAt(t){const K=KNT;let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const[a,za]=K[i],[b,zb]=K[i+1],s=j=>j<=0?(K[1][1]-K[0][1])/(K[1][0]-K[0][0]):j>=K.length-1?(zb-za)/(b-a):(K[j+1][1]-K[j-1][1])/(K[j+1][0]-K[j-1][0]),h=b-a,u=clamp((t-a)/h),v=1-u;return za*(1+2*u)*v*v+s(i)*h*u*v*v+zb*u*u*(3-2*u)-s(i+1)*h*u*u*v}
function toRun(){const g=S.g;g.c.on=1;save();DDG.length=0;Object.assign(RN,{on:true,cl:0,sd:MN.map(m=>m.sd||1),k:g.c.k,sq:g.sq[whoOf(g)],sw:null,near:0,aw:-1,wd:-1,hs:0,t:g.c.k?T0[g.c.k]-1.25:0});setS('run');sfx.amb(.5);A.lk=0;ui.count(g.c.k)}
// 滑一下。d 往哪里，ago 手指动的那一刻是几秒以前
function swipe(d,ago=0){if(mode!=='run'||!RN.on||busy)return false;const k=RN.k,t=RN.t-ago;ui.sw(d);if(k>=NQ)return false;if(t<T0[k]){DDG.push({d,t:RN.t,e:RN.t+.20,f:1});sfx.dodge(0);return false}if(RN.sw||RN.hs||t>TS[k]-DL)return false;const ty=+RN.sq[k],ok=NEED[ty]===d;RN.sw={d,t,ok,ms:(t-T0[k])*1000,near:ok&&TS[k]-t<LATE};DDG.push({d,t:RN.t,e:TS[k]+(d<2?GP(k)*.80:.10),p:TS[k]});sfx.dodge(1);haptic(10);return true}
const DDG=[];   // 身体往哪里闪：d 方向、t 几时开始、e 几时收回来、f 只是晃一下
function bodyAt(t){let x=0,y=0,r=0,p=0;for(const q of DDG){const a=EZ.out3(clamp((t-q.t)/.15)),b=1-ss(q.e,q.e+.26,t),w=a*b*(q.f?.28:1),g=q.p?mix(.46,1.02,ss(q.p-.02,q.p+.18,t)):.8;if(q.d===0){x-=g*w;r+=.15*w}if(q.d===1){x+=g*w;r-=.15*w}if(q.d===2){y+=.70*w;p-=.30*w}if(q.d===3){y-=.84*w;p+=.27*w}}return[x,y,r,p]}
// 拿棍子的站偏一点，你走另外一边：扫过来以前离得近，扫完才整个绕过去
const laneAt=(k,far)=>k<0||k>=NQ||+RN.sq[k]<2?0:-RN.sd[k]*(far?.80:.28);
function runStep(dt,d){if(!RN.on)return;RN.t+=d;const g=S.g,t=RN.t;while(DDG.length&&t>DDG[0].e+.4)DDG.shift();
 // 眼睛先亮，再拉开手，再打
 for(let k=Math.max(0,RN.k-1);k<Math.min(NQ,RN.k+2);k++){const m=MN[k],ty=+RN.sq[k],a=T0[k]-.34,w=T0[k],s=TS[k],W=s-w;if(t>=a&&RN.aw<k){RN.aw=k;sfx.eye(k/NQ);dust(m)}if(t<a)continue;m.eye=t<s+.12?ss(a,a+.12,t)*(1+.12*Math.sin(V.t*31)):mix(1,.12,ss(s+.12,s+.6,t));
  const idle=m.gun?POSE.gi:POSE.guard,wind=ty===0?POSE.pw:ty===1?flipP(POSE.pw):ty===2?POSE.hw:POSE.lw,pow=ty===0?POSE.ph:ty===1?flipP(POSE.ph):ty===2?POSE.hh:POSE.lh,sgn=m.gun&&m.x<0?1:0,fl=p=>sgn?flipP(p):p;
  if(t>=w&&RN.wd<k){RN.wd=k;sfx.wind(ty,k/NQ)}const tw=Math.min(.30,W*.42),th=.135;let P;if(t<w)P=idle;else if(t<w+tw)P=mixP(idle,fl(wind),EZ.out3((t-w)/tw));else if(t<s-th)P=mixP(fl(wind),mixP(fl(wind),fl(pow),-.07),ss(w+tw,s-th,t));else if(t<s)P=mixP(mixP(fl(wind),fl(pow),-.07),fl(pow),EZ.in2((t-s+th)/th));else P=mixP(fl(pow),mixP(fl(pow),idle,.25),ss(s,s+.5,t));m.P=P.slice();
  const h=t<s?ss(w,w+tw*.8,t):1-ss(s+.05,s+.45,t);m.ht=ty===0?[h,0,0]:ty===1?[0,h,0]:[h*.35,h*.35,h]}
 const k=RN.k;if(k<NQ){const s=TS[k],ty=+RN.sq[k],sl=spk();
  // 差一点点才闪开：拳头擦过去的那一下变慢
  if(RN.sw&&RN.sw.near&&RN.near<=k&&t>s-.075){RN.near=k+1;A.ts=.22;B.dataset.s='slow';seq().tw(.30,.22,e=>{A.ts=mix(.22,1,e)}).at(.53,()=>{delete B.dataset.s});sfx.near((s-t)/.22);ui.near();haptic([12,20,30])}
  if(!RN.hs&&t>s-(RN.sw&&RN.sw.ok?.10+sl*A.ts:DL)){RN.hs=1;if(RN.sw&&RN.sw.ok)sfx.miss(ty);else sfx.hit()}
  if(t>=s){if(RN.sw&&RN.sw.ok){swoosh(k,ty);const all=passOne(g,RN.sw.ms);if(S.ok<99)S.ok++;save();ui.count(g.c.k);sfx.pass(g.c.k);RN.sw=null;RN.hs=0;RN.k++;const m=MN[k],tk=A.tk;later(GP(k)*.95+.12,()=>{if(tk===A.tk)aside(m)});if(all)sfx.amb(1)}else{hit(k);return}}}
 else if(!RN.cl&&t>=T_END-hitOf('bell',.05)-spk()){RN.cl=1;sfx.bell();later(hitOf('bell',.05)+spk(),()=>clear())}
 // 脚步
 const z=zAt(t),st=Math.floor(-z/1.05);if(st!==A.st){A.st=st;sfx.step(k/NQ);if(!calm.matches)ripple(R(-.2,.2),z-.3,.05)}
 const[bx,by,br,bp]=bodyAt(t),lz=(a,b)=>ss(a,b,t);let lx=k?mix(laneAt(k-1),laneAt(k-1,1),lz(TS[k-1]-.02,TS[k-1]+.18)):0,pt=0;if(k<NQ)lx=mix(lx,laneAt(k),lz(T0[k]-.30,T0[k]+.12));if(k<NQ&&+RN.sq[k]===3)pt=-.30*lz(T0[k]-.05,T0[k]+.18);if(k>0&&+RN.sq[k-1]===3)pt=Math.min(pt,-.30*(1-lz(TS[k-1]+.05,TS[k-1]+.30)));if(k>=NQ){lx=0;pt=.10*lz(T_END-.6,T_END)}
 // 眼睛盯着正在出手的那一个；闪开以后回头看着拳头从旁边过去
 let yw=0;const cx=lx+bx;for(const j of[k-1,k]){if(j<0||j>=NQ)continue;const q=MN[j],w=lz(T0[j]-.55,T0[j]-.08)*(1-lz(TS[j]+.03,TS[j]+.27));if(w>0){const tj=+RN.sq[j],u=ss(TS[j]-.30,TS[j]-.02,t),lk=(j<k&&tj<2?0:q.x)+(tj===0?-.34:tj===1?.34:0)*u;yw+=w*mix(.78,.92,u)*clamp(Math.atan2(cx-lk,Math.max(z-q.z,.62)),-.80,.80)}}
 // 要出手的那只手会照亮旁边
 {const m=MN[Math.min(k,NQ-1)],h=k<NQ?Math.max(...m.ht):0;if(h>.02&&(m.gun||+RN.sq[k]<2)){manM(m);const ty=+RN.sq[k];lamp(0,V3.add(ty===0?fistP(m,0):ty===1?fistP(m,1):M4.pt(m.O.gun,[0,0,0]),[0,.06,.16]),[1,.40,.085],1.9*h,-.3)}else LA[0].i*=Math.exp(-d*9)}
 A.bob+=dt*A.ts;const bo=calm.matches?0:1,bb=-z/1.05*PI;CAM.k=[lx+bx+.022*Math.sin(bb)*bo,1.6+by+.032*Math.abs(Math.sin(bb))*bo+(k>=NQ?.55*lz(T_END-.35,T_END):0),z,yw+.012*Math.sin(bb)*bo,pt+bp,FV()+.05*lz(T0[0],T0[NQ-1]),br+.010*Math.sin(bb)*bo]}
// 醒过来：身上的灰抖下来
function dust(m){for(let i=0;i<16;i++)emit({k:i%3?1:2,x:m.x+R(-.45,.45),y:R(1.1,2.1),z:m.z+R(.05,.35),vx:R(-.3,.3),vy:R(-.2,.3),vz:R(0,.4),g:i%3?3.5:.2,dr:1.4,s:i%3?R(.004,.011):R(.06,.14),gr:i%3?0:.3,c:i%3?[.62,.44,.26]:[.34,.27,.20],a:i%3?.8:.20,L:R(.5,1.1),r:R(0,6),w:R(-7,7),fi:.03,fo:.5,fl:.02})}
// 擦过去的风和火星
function swoosh(k,ty){const m=MN[k];manM(m);const p=ty===0?fistP(m,0):ty===1?fistP(m,1):tipP(m,m.x<0?1:-1);A.shake=Math.max(A.shake,.012);for(let i=0;i<22;i++)emit({k:3,x:p[0]+R(-.08,.08),y:p[1]+R(-.08,.08),z:p[2]+R(-.1,.2),vx:R(-1.6,1.6),vy:R(-1.2,1.8),vz:R(.5,4),g:5,dr:1,s:R(.003,.008),c:oneOf([[2.8,1.5,.5],[2.4,1.0,.28]]),a:.9,L:R(.15,.45),st:R(1.4,2.6),fi:.003,fo:.2,fl:.01})}

// —— 打中：拳头塞满画面，静半拍，屏幕裂开，人倒飞过整条巷子，撞开大门，躺在院子里看月亮 ——
function hit(k){const g=S.g,tk=++A.tk,ok=f=>(...a)=>{if(tk===A.tk)f(...a)},ty=+RN.sq[k],m=MN[k],c=CAM.k.slice();RN.on=false;const r=endTurn(g);A.o={p:(g.f+g.t-1)%g.n,k:r.k,r};save();busy=true;setS('hit');delete B.dataset.s;const fl=q=>m.gun&&m.x<0?flipP(q):q;manM(m);m.ht=m.ht.map(v=>v*.55);if(ty>1){m.P=mixP(fl(ty===2?POSE.hw:POSE.lw),fl(ty===2?POSE.hh:POSE.lh),.50);manM(m)}const p=ty===0?fistP(m,0):ty===1?fistP(m,1):M4.pt(m.O.gun,[(m.x<0?1:-1)*.86,0,0]),e0=[c[0],c[1],c[2]],e1=ty<2?[p[0],p[1]+.015,p[2]+.215]:ty===2?[p[0]*.55,p[1]+.050,p[2]+.250]:[p[0]*.55,p[1]+.50,p[2]+.40];
 Object.assign(HT,{on:true,t:0,k,e0,e1,z:e1[2],T:clamp(.55+Math.abs(e1[2])*.0095,.60,1.30),dr:0,ld:0,c,ty,p1:ty===3?-.80:-.03,sr:calm.matches?0:ty===2?TAU*(p[0]<0?1:-1):0,sp:calm.matches?0:ty===3?TAU:0});setMoon(.16,1.06);LA[0].i=0;A.ts=.02;A.shake=.07;haptic([160,30,60]);mood(.8,1.1,.8,16);V.rad=calm.matches?0:.09;V.rc=[.5,.5];crack(G.cw*(.5+R(-.05,.05)),G.ch*(.46+R(-.05,.05)),1.05);V.ck=1;V.ckr=0;seq().tw(0,.10,q=>{V.ckr=2.2*q},EZ.out3);wave(.5,.5,.045,.6,1.5);for(let i=0;i<40;i++)emit({k:3,x:p[0]+R(-.05,.05),y:p[1]+R(-.05,.05),z:p[2]+.05,vx:R(-3,3),vy:R(-2,3),vz:R(-.5,2.5),g:6,dr:.8,s:R(.004,.010),c:oneOf([[2.8,1.6,.6],[2.6,1.1,.3]]),a:1,L:R(.2,.6),st:R(1.5,3),fi:.003,fo:.25,fl:.01});
 later(.13,ok(()=>{sfx.fly(HT.T)}))}
function hitStep(dt){if(!HT.on)return;HT.t+=dt;const h=HT,t=h.t,hold=.15;if(t<hold){const u=EZ.out3(clamp(t/.045));A.ts=.02;CAM.k=[mix(h.e0[0],h.e1[0],u),mix(h.e0[1],h.e1[1],u),mix(h.e0[2],h.e1[2],u),mix(h.c[3],0,u),mix(h.c[4],h.p1,u),mix(h.c[5],FV()*.94,u),mix(h.c[6],R(-.02,.02),u)];return}
 A.ts=1;const u=clamp((t-hold)/h.T),e=EZ.out2(u)*.35+u*.65,z=mix(h.z,CZ1,e),x=mix(h.e1[0],.10,ss(0,.3,u)),y=h.e1[1]*(1-u)+.30*u+1.15*Math.sin(u*PI)*(.4+.6*u),sp=EZ.io(clamp(u/.82)),pt=mix(h.p1,1.02,ss(.45,1,u))+.10*Math.sin(u*9)*(1-u)+h.sp*sp-(h.sp&&u>=1?TAU:0),rl=.20*Math.sin(u*7)*(1-u)+.06*u+h.sr*sp;V.rad=calm.matches?0:Math.max(V.rad,.05*(1-u));
 if(z>-1.4&&!h.dr){h.dr=1;sfx.door();haptic([90,20,40]);A.shake=.06;seq().tw(0,.16,q=>{DR.a=-1.75*q},EZ.out2).tw(.16,1.4,q=>{DR.a=-1.75+.22*Math.sin(q*13)*(1-q)});for(let i=0;i<54;i++)emit({k:1,x:R(-1.2,1.2),y:R(.3,2.6),z:R(-.2,.3),vx:R(-2.6,2.6),vy:R(-.5,3.2),vz:R(1,7.5),g:7,dr:.5,s:R(.012,.040),c:oneOf([[.34,.18,.08],[.22,.11,.05],[.50,.28,.12]]),a:1,L:R(.8,1.9),r:R(0,6),w:R(-16,16),fi:.004,fo:.4,fl:.02});for(let i=0;i<16;i++)emit({k:2,x:R(-1.4,1.4),y:R(.2,2.4),z:R(0,.6),vx:R(-1,1),vy:R(0,.8),vz:R(1,4),dr:2,s:R(.12,.3),gr:R(.7,1.4),gd:2,c:[.42,.35,.27],a:.26,L:R(.8,1.8),r:R(0,6),w:R(-1,1),fi:.03,fo:1,fl:-9})}
 if(u<1){CAM.k=[x,Math.max(.30,y),z,0,pt,FV()*mix(1,1.16,Math.sin(u*PI)),rl];return}
 if(!h.ld){h.ld=1;h.t2=0;sfx.land();haptic([70,30,30]);A.shake=.05;V.rad=0;mood(.9,1,.9,5);ripple(0,CZ1-.4,.5);for(let i=0;i<18;i++)emit({k:2,x:R(-1.2,1.2),y:.08,z:CZ1-.8+R(-1,.4),vx:R(-1.4,1.4),vy:R(.1,.7),vz:R(-1.4,.6),dr:2.4,s:R(.10,.24),gr:R(.5,1.1),gd:2,c:[.40,.34,.27],a:.24,L:R(.7,1.6),r:R(0,6),w:R(-1,1),fi:.03,fo:.9,fl:-9});const tk=A.tk,ok=f=>()=>{if(tk===A.tk)f()};later(.18,ok(()=>{ui.stamp(A.o);sfx.bad()}));later(.35,ok(()=>{for(let i=0;i<9;i++)STR.push(i)}));later(1.25,ok(()=>{busy=false;A.wt=0;ui.next()}))}
 h.t2+=dt;const q=h.t2,b=.10*Math.abs(Math.sin(q*9))*Math.exp(-q*5);CAM.k=[.10+.02*Math.sin(q*.7),.30+b,CZ1,.02*Math.sin(q*.5),1.02+.03*Math.sin(q*.6),FV(),.06+.02*Math.sin(q*.8)];V.ck=Math.max(.35,1-q*.5)}
const STR=[];   // 金星：绕着头顶转
function starStep(dt){if(!STR.length||mode!=='hit'&&mode!=='clear')return;A.sr=(A.sr||0)+dt;if(A.sr>.045){A.sr=0;const t=V.t*2.4;for(let i=0;i<3;i++){const a=t+i*TAU/3,D=2.6,u=V3.x(V.r,V.f),p=V3.add(V3.add(V3.add(V.eye,V.f,D),V.r,Math.cos(a)*.42),u,Math.sin(a)*.12+.52);emit({k:0,x:p[0],y:p[1],z:p[2],s:.030,c:[2.4,1.6,.5],a:.9,L:.34,fi:.01,fo:.3,fl:-99})}}}
function next(){const g=S.g;if(busy||!['hit','clear'].includes(mode))return;sfx.swish();cutTo(()=>{ui.hide();g.ph==='over'?(g.n===1?toOver():toWin()):toReady()})}
// —— 十八个全部闯过：最后一脚踢在大钟上 ——
function clear(){const g=S.g,tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()};RN.on=false;RN.cl=0;const r=endTurn(g);A.o={p:(g.f+g.t-1)%g.n,k:r.k,r,all:1};save();busy=true;setS('clear');BL.v=-1.9;BL.ht=.42;seq().tw(0,1.4,e=>{BL.ht=.42*(1-e)});A.shake=.055;haptic([120,30,60,30,60]);A.ts=.35;seq().tw(.45,.5,e=>{A.ts=mix(.35,1,e)});V.rad=calm.matches?0:.06;V.rc=[.5,.45];wave(.5,.45,.04,.9,1.5);later(.40,()=>wave(.5,.45,.022,1,1.5));mood(1.1,1.2,1.25,8);const p=[0,1.7,BZ+.9];for(let i=0;i<70;i++)emit({k:i%2?3:1,x:p[0]+R(-.5,.5),y:p[1]+R(-.7,.7),z:p[2],vx:R(-2.6,2.6),vy:R(-1,3.4),vz:R(.4,3.6),g:4,dr:.7,s:i%2?R(.004,.010):R(.008,.020),c:oneOf([[2.6,1.7,.6],[1.3,.85,.32]]),a:1,L:R(.6,1.8),r:R(0,6),w:R(-9,9),st:1.8,fi:.004,fo:.6,fl:.02});HT.c=CAM.k.slice();seq().tw(0,1.3,e=>{const c=HT.c;CAM.k=[c[0]*(1-e),mix(c[1],1.55,e),mix(c[2],BZ+4.6,e),0,mix(c[4],.10,e),FV(),0]},EZ.out3);later(.75,ok(()=>{ui.stamp(A.o);sfx.good()}));later(2,ok(()=>{busy=false;A.wt=0;ui.next()}))}

// ===== 铜人王：十八个一起行礼 =====
const HIT_W=.9;
function toWin(){const g=S.g,w=g.win,tk0=(fresh(),A.tk),ok=f=>()=>{if(tk0===A.tk)f()};MN.forEach((m,i)=>{const s=i%2?1:-1,j=i>>1;Object.assign(m,{on:true,x:s*1.10,z:-3.4-j*1.45,ry:-s*.78,eye:0,gun:false,P:POSE.stand.slice()})});DR.on=false;V.ng=1;A.w0=V.t;busy=true;mood(.75,1,.9,4);setM('win');sfx.amb(.3);V.fg=.03;const H=hitOf('win',HIT_W);later(.05,ok(()=>sfx.win()));const sl=spk();for(let j=0;j<9;j++)later(.05+sl+H*(j/9)*.92,ok(()=>{for(const s of[0,1]){const m=MN[j*2+s];m.eye=1;dust(m)}A.shake=Math.max(A.shake,.006)}));later(.05+sl+H-.16,ok(()=>{MN.forEach((m,i)=>{const a=m.P.slice();seq().tw((i>>1)*.018,.20,e=>{m.P=mixP(a,POSE.salute,e)},EZ.out3)})}));later(.05+sl+H,ok(()=>{haptic([110,40,70]);A.shake=.05;mood(1.15,1.2,1.35,9);V.rad=calm.matches?0:.05;V.rc=[.5,.5];seq().tw(0,.5,e=>{V.go=e},EZ.out2);wave(.5,.55,.03,.9,1.4);for(let i=0;i<70;i++)emit({k:1,x:R(-1.6,1.6),y:R(1.8,3.4),z:R(-12,-1.6),vx:R(-.5,.5),vy:R(-.6,.5),vz:R(-.3,.4),g:.8,dr:.8,s:R(.010,.024),c:[1.25,.86,.34],a:1,L:R(2,4),r:R(0,6),w:R(-7,7),fi:.05,fo:.8,fl:.01})}));later(.05+sl+H-.15,ok(()=>ui.win(w)));later(2.2,ok(()=>{busy=false;A.wt=0}));later(6.2,ok(()=>{if(mode==='win')toList()}))}
const toList=()=>cutTo(()=>{ui.hide();toOver()});
function goldRain(dt){A.di-=dt;if(A.di<=0&&PT.length<520){A.di=.045;emit({k:1,x:R(-1.6,1.6),y:R(2.8,3.6),z:V.eye[2]-R(1.6,9),vx:R(-.2,.2),vy:R(-.6,-.1),vz:R(-.15,.15),g:.5,dr:.8,s:R(.008,.020),c:[1.25,.86,.34],a:1,L:R(2.6,4.4),r:R(0,6),w:R(-7,7),fi:.2,fo:.8,fl:.01})}}
function toOver(){const g=S.g;fresh();lineUp(null);const m=MN[0];m.P=POSE.salute.slice();m.eye=.7;m.gun=false;m.x=0;m.ry=0;V.go=g.n>1||g.nw?.55:0;mood(.95,1,1);setM('over');sfx.amb(.1);if(g.n===1&&g.nw){g.nw=0;sfx.rec();wave()}}
// —— 每一格 ——
function sceneStep(dt,d){runStep(dt,d);hitStep(dt);starStep(dt);
 if(['home','draw','ready','over'].includes(mode)){const m=MN[0];if(mode==='home'){const u=V.t%7;m.eye=ss(1.2,1.5,u)*(1-ss(3.4,4.6,u));const k=ss(1.25,1.7,u)*(1-ss(3.6,4.8,u));m.P=mixP(POSE.guard,mixP(POSE.guard,POSE.pw,.55),k);if(u>1.2&&!(m.ps>0)){m.ps=1;dust(m)}if(u<1)m.ps=0}for(const q of MN)if(q.on)q.P[0]+=0}
 if(mode==='win'||mode==='over'&&V.go>0)goldRain(dt)}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;   // low 手机横着拿：字在左边，盾在右边
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),12);fit($('hdT'),10);for(const e of document.querySelectorAll('.who h2'))fit(e,22);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const SAY=[['往右滑','R'],['往左滑','L'],['往下滑','D'],['往上滑','U']];
const ui={
 hide(){$('stp').className='';$('nr').className='';$('hint').className='';$('sw').className=''},
 spin(i){const h=$('panel').querySelector('h2');if(h){h.textContent=nameOf(i);fit(h,22)}},
 drawn(){const p=$('panel');p.querySelector('.sm').textContent='第一个闯的是';p.append(btn('好，我先来','pri',endDraw));measure()},
 // 开始闯：左上角写谁、闯过几个；右上角写今局最多
 run(){const g=S.g,L=g.n>1?rankOf(g).filter(i=>g.r[i]):[];txt('hdN',g.n===1?'十八铜人':nameOf(whoOf(g)));txt('hdB',L.length?'最多：'+nameOf(L[0])+' '+g.r[L[0]].k+' 个':g.n===1&&S.best?'最高 '+S.best+' 个':'');ui.count(g.c.k);fits()},
 count(k){const e=$('hdT');e.replaceChildren(el('b',null,String(k)),document.createTextNode(' / 18'));if(k){e.className='';void e.offsetWidth;e.className='up'}},
 hint(ty,on){const e=$('hint');if(!on){e.className='';return}txt('hiT',SAY[ty][0]);e.className='on '+SAY[ty][1]},
 sw(d){const e=$('sw');e.className='';void e.offsetWidth;e.className='on '+'LRUD'[d]},
 near(){const e=$('nr');e.className='';void e.offsetWidth;e.className='on'},
 stamp(o){const g=S.g;ui.hide();if(o.all)stamp('cg','闯关成功！',g.n===1?'十八个全部闯过':nameOf(o.p),g.n===1?'平均 '+(o.r.ms/1000).toFixed(2)+' 秒闪开':'十八个铜人全部闯过','w');else stamp('fc','飞出去了！',g.n===1?'闯过 '+o.k+' 个':nameOf(o.p),g.n===1?(g.nw?'这是最高纪录':'最高 '+S.best+' 个'):'闯过 '+o.k+' 个','l')},
 next(){const g=S.g,p=$('panel');if(mode!=='hit'&&mode!=='clear')return;$('stp').classList.add('still');p.replaceChildren(btn(g.ph==='over'?(g.n===1?'看结果':'看谁是铜人王'):'下一个：'+nameOf(whoOf(g)),'pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 win(i){stamp('tw','铜人王',nameOf(i),'闯过 '+S.g.r[i].k+' 个','w')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
const who=(s,n,t)=>{const h=el('div','ph who');h.append(el('p','sm',s),el('h2',null,n));if(t)h.append(el('p',null,t));return h};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人开始':two(S.n)+'个人开始';measure()};
  ld.textContent='一条暗巷，十八个铜人轮流出手。拳头从左边来就往右滑，扫头往下滑，扫脚往上滑。闯最多个的就是铜人王。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){p.append(who('谁先闯？',' '))},
 ready(p){const g=S.g,c=g.c.k;p.append(who(g.n===1?'一个人闯':'轮到',g.n===1?'十八铜人':nameOf(whoOf(g)),c?'刚才闯到第 '+(c+1)+' 个，接着来':g.n===1?(S.best?'最高 '+S.best+' 个':'手机竖着拿，手指放在画面上'):'第 '+(g.t+1)+' 个人，一共 '+g.n+' 个'),btn('推门进去','pri',goIn))},
 over(p){const g=S.g;if(g.n===1){const r=g.r[0];p.append(head(r.k>=NQ?'十八个全部闯过':'闯过 '+r.k+' 个',(r.k>=S.best&&r.k?'这是最高纪录':'最高 '+S.best+' 个')+(r.k?'，平均 '+(r.ms/1000).toFixed(2)+' 秒闪开':''),r.k?'':'bad'))}else{const l=el('div','lst'),L=rankOf(g);L.forEach((i,j)=>{const r=g.r[i],q=el('p',i===g.win?'wn':i===g.lose?'hi':'');q.append(el('u',null,String(j+1)),el('b',null,nameOf(i)),el('i',null,i===g.win?'铜人王':i===g.lose?'最快飞出去':''),el('span',null,r.k?(r.ms/1000).toFixed(2)+' 秒':''),el('strong',null,r.k+' 个'));l.append(q)});l.onscroll=()=>more(l);const a=g.r[g.win],z=g.r[L[1]];p.append(head(nameOf(g.win)+'闯过 '+a.k+' 个',z&&z.k===a.k?'跟'+nameOf(L[1])+'一样多，闪得比较快':nameOf(g.lose)+'最快飞出去，只闯过 '+g.r[g.lose].k+' 个'),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚最快飞出去最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();lineUp(null);mood(1,1.05,1)}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure()}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头：CAM.k = [x, y, z, 左右转, 抬头, 视角, 歪, 画面往右移, 往上移] ——
const CAM={k:null,v:null},CZ0=7.0,CZ1=6.4;
const FV=()=>innerWidth<innerHeight?1.26:low()?.80:.88;
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];const BX=[0,0,1,1];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
// 画面上空出来给铜人的那一块（扣掉字和按钮）
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):58+IN[0];BX[3]=h-10-IN[2];if(has&&!['hit','clear'].includes(mode)){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?10:20)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 站着不动的几种画面：把一个东西（从 y0 到 y1、宽 w、在 z 那里）刚好放进 BX 那一块
function frameOn(z,y0,y1,w,o={}){const H=G.ch,W=G.cw,fv=o.fov||FV(),tf=Math.tan(fv/2),as=W/H,bh=(BX[3]-BX[1])/H,bw=(BX[2]-BX[0])/W,D=Math.max((y1-y0)/(2*tf*bh),w/(2*tf*as*bw))*(o.k||1),eye=o.y||1.5,cy=((BX[1]+BX[3])/2)/H,cx=((BX[0]+BX[2])/2)/W,my=(y0+y1)/2;return[o.x||0,eye,z+D,o.yaw||0,0,fv,0,cx*2-1,(1-cy*2)-(my-eye)/(D*tf)]}
function shotOf(){const t=V.t,q=calm.matches?0:1,sx=.10*q*Math.sin(t*.31);
 if(mode==='home'||mode==='over'){const c=frameOn(MN[0].z,.86,2.30,1.45,{x:sx*1.6,yaw:sx*.35});c[2]=Math.min(c[2],-.9);return c}
 if(mode==='draw'||mode==='ready'){const c=frameOn(0,.1,4.9,4.5,{x:sx*2,y:1.6,yaw:sx*.12});c[2]=Math.max(c[2],CZ0-1.5);return c}
 if(mode==='win'){const u=clamp((V.t-(A.w0||V.t))/7);return[.14*q*Math.sin(t*.4),1.62,mix(.2,wide()?1.0:1.9,EZ.out2(u)),0,0,FV()*.92,0,low()?.30:0,wide()?-.05:-.20]}
 return CAM.k||[0,1.6,4,0,0,FV(),0,0,0]}
function camera(dt){const c=shotOf(),free=['walk','run','hit','clear'].includes(mode);if(!CAM.k||CAM.k.length<9&&!free||CAM.cut){if(!free)CAM.k=c.slice()}CAM.cut=0;if(!free){const e=1-Math.exp(-dt*3.2);CAM.k=CAM.k.map((v,i)=>v+(c[i]-v)*e)}const k=CAM.k||c;V.eye=[k[0],k[1],k[2]];V.yaw=k[3];V.pit=k[4];V.fov=k[5];V.roll=k[6]||0;const e2=1-Math.exp(-dt*6);V.sx=free?V.sx*(1-e2):k[7]||0;V.sy=free?V.sy*(1-e2):k[8]||0;
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.5}
function dustIdle(dt){A.dd=(A.dd||0)-dt;if(A.dd<=0&&PT.length<300){A.dd=.10;const z=V.eye[2]-R(.8,9);emit({x:R(-1.6,1.6),y:R(.2,2.8),z,vx:R(-.05,.05),vy:R(-.02,.08),vz:R(-.05,.05),k:0,s:R(.003,.007),c:[1.2,.70,.30],a:.34*Math.min(1,V.amb*1.2),L:R(3,7),dr:.05,fi:1.2,fo:2.0,fl:-99});if(Math.random()<.16)emit({k:2,x:R(-1.5,1.5),y:R(.1,.6),z,vx:R(-.08,.08),vy:R(.01,.07),vz:R(-.05,.05),dr:.1,s:R(.35,.7),gr:.06,c:[.34,.25,.17],a:.07,L:R(5,9),r:R(0,6),w:R(-.1,.1),fi:2,fo:3,fl:-9})}}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if(mode==='win'&&!busy)A.wt+=dt;V.rad*=Math.exp(-dt*5);if(V.rad<.002)V.rad=0;const d=dt*A.ts;sceneStep(dt,d);stepG(d);stepP(d);dustIdle(d);camera(dt);hudStep()}
let last=0,hiK='';
const CALM=['home','draw','ready','over'];
// 提示：每个人的头两个、还没学会的人，写着往哪里滑
function hudStep(){let k='';if(mode==='run'&&RN.on&&RN.k<NQ&&!RN.sw&&(RN.k<2||S.ok<10)&&RN.t>T0[RN.k]&&RN.t<TS[RN.k])k=RN.sq[RN.k];if(k!==hiK){hiK=k;ui.hint(+k,k!=='')}}
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();pace(raw)}}
// —— 手指：往哪里滑；滑过二十几点马上算，不用等放手 ——
const agoOf=e=>{const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<1500?clamp((last-t)/1000,-.03,.12)*A.ts:0};
const FG=new Map();
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;if(e.target.closest&&e.target.closest('button,a'))return;if(mode==='run'||mode==='walk'){if(e.cancelable)e.preventDefault();FG.set(e.pointerId,[e.clientX,e.clientY,0]);return}if(e.target===cv&&!busy&&mode==='win'&&A.wt>.5)toList()});
addEventListener('pointermove',e=>{const q=FG.get(e.pointerId);if(!q||mode!=='run')return;const L=e.getCoalescedEvents?e.getCoalescedEvents():[],P=L.length?L:[e];for(const p of P){const x=p.clientX-q[0],y=p.clientY-q[1],m=Math.max(Math.abs(x),Math.abs(y));if(q[2]){// 同一根手指不放开，也可以接着滑下一下：先停下来，再往新的方向走
   const dx=p.clientX-q[3],dy=p.clientY-q[4];if(p.timeStamp-q[5]>90){q[0]=q[3]=p.clientX;q[1]=q[4]=p.clientY;q[2]=0}else if(Math.hypot(dx,dy)>6){q[3]=p.clientX;q[4]=p.clientY;q[5]=p.timeStamp}continue}
  if(m<22)continue;const d=Math.abs(x)>Math.abs(y)?(x<0?0:1):(y<0?2:3);swipe(d,agoOf(p));q[2]=1;q[3]=p.clientX;q[4]=p.clientY;q[5]=p.timeStamp}});
for(const k of['pointerup','pointercancel'])addEventListener(k,e=>FG.delete(e.pointerId));
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||['walk','run','hit'].includes(mode)&&!(e.target.closest&&e.target.closest('button,a,.sheet'))||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof TSnd!=='undefined'?new TSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;A.lk=NOW+350;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();if(!busy)goHome(true)};
// 键盘：四个箭头，或者 A D W S
const KEYS={ArrowLeft:0,ArrowRight:1,ArrowUp:2,ArrowDown:3,KeyA:0,KeyD:1,KeyW:2,KeyS:3};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.tagName==='INPUT')return;if(mode==='run'&&e.code in KEYS){e.preventDefault();audioOn();swipe(KEYS[e.code],agoOf(e))}});
addEventListener('resize',()=>{resize();measure();fits();CAM.cut=1;if(V.ck>0)crack(G.cw*.5,G.ch*.46,1.05)});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：正在闯的停下来，回来站在大门口，从同一个铜人接着
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();FG.clear();if(document.hidden){save();if(mode==='run'||mode==='walk'){busy=false;ui.hide();toReady()}}});
function warm(){fresh();mode='win';lineUp(null);MN.slice(0,4).forEach((m,i)=>{m.gun=i%2===1;m.eye=1;m.ht=[.5,.5,.5]});measure();CAM.k=[0,1.6,-2,0,0,FV(),0,0,0];camera(0);crack(G.cw*.5,G.ch*.5,1);V.ck=.01;V.ckr=1;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,1.5,-3],[1,1,1],.1);for(let j=0;j<6;j++)emit({k:j,x:0,y:1.5,z:-4,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});stepG(.02);draw();draw();CAM.k=[0,1.6,7,0,0,FV(),0,0,0];camera(0);draw();CAM.k=[0,1.6,BZ+4,0,0,FV(),0,0,0];camera(0);draw();fresh();mode='boot'}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['fc','tw','cg']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 // 印章、字、大按钮，先在开机画面后面摆两格，第一次用到才不会顿
 {const t=$('stp'),n=$('nr'),h=$('hint'),w=$('sw'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});pic(t.firstElementChild,'fc','');t.className='on l';n.className='on';h.className='on R';w.className='on L';const d=el('div','acts');d.append(btn('换人数','',()=>{}));p.append(btn('看结果','pri',()=>{}),d);await fr();await fr();t.className=n.className=h.className=w.className='';p.replaceChildren()}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CAM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
