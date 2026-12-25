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
// ===== 题目：五秒内说出三样。一行一题；「在座、左边、右边」的一个人玩不出 =====
const QS=`三种圆的水果
三种红色的水果
三种要剥皮的水果
三种马来西亚的水果
三样茶室会点的饮料
三样早餐会吃的东西
三种面
三种用米做的东西
三种会辣的东西
三样凉了就不好吃的东西
三样越冰越好吃的东西
三种吃了会黏牙的东西
三样吃起来很大声的东西
三样妈妈煮得最好吃的菜
三样路边摊买得到的东西
三样火锅里的料
三样要用手拿着吃的东西
三种汤
三种酱
三种豆
三种青菜
三种蛋的做法
三样放久了会发臭的东西
三样冰箱里一定有的东西
三种甜品
三样过年才会吃的东西
三样你小时候不敢吃的东西
三种可以加进奶茶的料
三样又酸又甜的东西
三样半夜会想吃的东西
三样厨房里的东西
三样厕所里的东西
三样床边一定有的东西
三样会发出声音的电器
三样要充电的东西
三样每天都会摸到的东西
三样一直找不到的东西
三样舍不得丢的旧东西
三样坏了马上要修的东西
三样有轮子的东西
三样有盖子的东西
三样有洞的东西
三样有绳子的东西
三样软软的东西
三样会转的东西
三样会发光的东西
三样透明的东西
三样可以折起来的东西
三样比你还高的东西
三样比手掌小的东西
三样会浮在水上的东西
三样一摔就破的东西
三样两个人才搬得动的东西
三样可以坐的东西
三样可以当枕头的东西
三样敲起来很响的东西
三样闻起来很香的东西
三样闻起来很臭的东西
三样洗衣机里会找到的东西
三样最怕下雨的东西
三种打扫的工具
三种会飞的动物
三种住在水里的动物
三种有壳的动物
三种有角的动物
三种跑得很快的动物
三种走得很慢的动物
三种吃草的动物
三种晚上才出来的动物
三种你会怕的虫
三种可以养在家里的动物
三种动物的叫声，学出来
三种黑白色的动物
三种尾巴很长的动物
三种十二生肖里的动物
三种会偷吃的动物
三个表情，做出来
三种笑声，笑出来
三种拍照的姿势，摆出来
三种车子的声音，学出来
三种打喷嚏的声音，学出来
三种打招呼的方法
三种道歉的说法
三句称赞人的话
三种哄小孩的方法
三种叫人起床的方法
三种一只手就能做的事
三种坐着也能做的运动
三种睡觉的姿势
三种让人笑的方法
三个迟到的理由
三个不接电话的理由
三个不想上班的理由
三个没有回信息的理由
三个提早回家的理由
三个不想洗碗的借口
三个不运动的借口
三个半夜不睡觉的理由
三个说「快到了」的时候人在的地方
三句把东西弄坏以后会说的话
三句老板最爱说的话
三句妈妈最爱说的话
三句爸爸最爱说的话
三句老师最爱说的话
三句小孩最爱说的话
三句卖菜的人会说的话
三句理发师会说的话
三个亲戚过年一定会问的问题
三个第一次见面会问的问题
三件开会的时候偷偷做的事
三件上课的时候偷偷做的事
三件塞车的时候会做的事
三件等人的时候会做的事
三件停电的时候会做的事
三件下雨天会做的事
三件洗澡的时候会做的事
三件一个人在家会做的事
三件起床以后马上做的事
三件睡觉以前做的事
三件你常常忘记的事
三件你学了很久才会的事
三件小时候被骂的事
三件让你开心的小事
三件让你很烦的小事
三件放假才会做的事
三件用一只手做不到的事
三件十秒做得完的事
三件不可以在图书馆做的事
三件不可以在电梯里做的事
三件穿拖鞋做不到的事
三件倒着走很难做的事
三个国家
三个要坐飞机才到的地方
三个马来西亚的城市
三个不可以大声讲话的地方
三个一定要排队的地方
三个很冷的地方
三个很热的地方
三个小孩最爱去的地方
三个会迷路的地方
三个约会会去的地方
三个拍照很美的地方
三个晚上不敢一个人去的地方
三样海边看得到的东西
三样公园看得到的东西
三样机场看得到的东西
三样巴刹看得到的东西
三种戏院里会听到的声音
三样飞机上有的东西
三样车里一定有的东西
三样书包里的东西
三样办公桌上的东西
三样抽屉里的东西
三样考试要带的东西
三样露营要带的东西
三样去海边要带的东西
三样搬家最难搬的东西
三样结婚会用到的东西
三样过年一定要有的东西
三样生日会用到的东西
三样中秋节会看到的东西
三样下雨天要用的东西
三种穿制服的人
三种要早起的工作
三种要站很久的工作
三种要戴帽子的工作
三种交通工具
三种要用球的运动
三种不用球的运动
三种乐器
三种小时候玩的游戏
三种这里看得到的颜色
三种鞋子
三样纸做的东西
三样木头做的东西
三样玻璃做的东西
三样铁做的东西
三种天气
三种花
三种让你想睡觉的声音
三种让你起鸡皮疙瘩的声音
三种手机会发出的声音
三首大家都会唱的歌
三首小时候的儿歌
三首歌名里有「爱」的歌
三首适合大声唱的歌
三部你看过两次的电影
三个西游记里的角色
三个会飞的故事人物
三个有动物的成语
三个有数字的成语
三句四个字的祝福
三个「火」字旁的字
三个「三点水」的字
三个「木」字旁的字
三个「口」字旁的字
三个有「大」字的词
三个有「小」字的词
三个有「手」字的词
三个有「金」字的词
三个有「心」字的词
三个叠字的词，像「慢慢」
三个倒过来念也通的词
三句马来话
三句广东话
三句福建话
三样现在桌子上有的东西
三样现在看得到的圆东西
三样手机里最常打开的东西
三样你最近想买的东西
三样你一定不会借人的东西
三样你藏起来不给人看的东西
三样去别人家会带的东西
三样小孩会抢的东西
三样越用越小的东西
三样越洗越干净的东西
三样没有脚也会走的东西
三样有牙齿但不咬人的东西
三样只能用一次的东西
三样要排队买的东西
三个你想去的地方
三个你想学的东西
三个小时候的愿望
三个在座的人的优点
三样在座的人身上有的东西
三句在座的人常说的话
三件在座的人做过的好笑的事
三件在座的人帮过你的事
三个你左边那个人的优点
三样你右边那个人爱吃的东西
三件你左边那个人最厉害的事
三样你想送给右边那个人的东西
三句你想对左边那个人说的话`.split('\n');
const GRP=/在座|左边|右边/;
// ===== 画面 1：底子（从「测谎神兽」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具 =====
// 坐标：x 向右，y 向上，z 朝镜头；原点是石砧台面正中间，名牌就立在那里
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
// —— 四周的光。uLp：四颗会照人的球（半径写负的 = 只照亮，不留倒影）；uFc：炉火现在的颜色 × 多旺 ——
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
// 四周的灯：开机时算一次，存成一张图（每一层更糊一点），画的时候直接查。黑铁的炼炉：左上一盏暖白的天光，头顶一条冷的缝，两边后面冷的轮廓；火（存在 A）在背后的炉门、左右的火盆、地上的炭沟
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
// 一面灯：az 左右转几度（0 是镜头这一边，正的在右边），el 多高，s 半宽半高，f 多糊
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec4 env0(vec3 d,float f){
 vec3 L=mix(vec3(.022,.0105,.0060),vec3(.0070,.0075,.0105),smoothstep(-.70,.20,d.y));
 L+=vec3(1.,.74,.46)*.050*bx(d,-6.,14.,vec2(1.25,.85),.55+f);              // 正面一大片很淡的暖光
 {float g=smoothstep(-.35,.35,d.z)*(1.-.55*abs(d.x));L+=vec3(1.,.80,.50)*(.62*smoothstep(.05,.24,d.y)*smoothstep(.46,.26,d.y)+.10*smoothstep(-.02,-.14,d.y)*smoothstep(-.36,-.20,d.y))*max(g,0.);}
 L+=vec3(1.,.88,.66)*5.2*bx(d,-31.,42.,vec2(.30,.19),.045+f);              // 左上的天光
 L+=vec3(1.,.82,.56)*1.25*bx(d,-15.,10.,vec2(.085,.17),.07+f)+vec3(1.,.76,.48)*.80*bx(d,13.,7.,vec2(.030,.30),.04+f);   // 正前面两块：正面平平的金面靠它们有亮有暗
 L+=vec3(1.,.94,.82)*3.1*bx(d,36.,27.,vec2(.030,.44),.025+f);              // 右前一条细的
 L+=vec3(1.,.86,.62)*2.6*bx(d,-4.,60.,vec2(.50,.042),.03+f)+vec3(1.,.87,.65)*3.6*bx(d,3.,77.,vec2(.80,.060),.035+f)+vec3(1.,.84,.60)*2.2*bx(d,180.,72.,vec2(.75,.085),.05+f);   // 头顶：屋顶开的缝。吊起来的锤头前面照到的就是这里
 L+=vec3(.50,.68,1.)*2.2*bx(d,-133.,30.,vec2(.05,.50),.04+f)+vec3(.50,.68,1.)*2.2*bx(d,131.,32.,vec2(.05,.50),.04+f)+vec3(1.,.80,.52)*1.0*bx(d,-103.,34.,vec2(.07,.44),.05+f)+vec3(1.,.80,.52)*1.0*bx(d,102.,36.,vec2(.07,.44),.05+f);   // 两边后面：冷的细边，里面垫一条暖的
 L+=vec3(1.,.74,.40)*(1.9*bx(d,-8.,-79.,vec2(.36,.055),.035+f)+1.25*bx(d,180.,-65.,vec2(.42,.045),.035+f)+1.0*bx(d,-22.,-47.,vec2(.30,.045),.04+f)+.8*bx(d,30.,-34.,vec2(.12,.05),.04+f));   // 从下面照上来的：锤子底面的兽面靠它一条一条亮
 float h=0.;{vec3 c=vec3(0.,.130,-.9915);float a=acos(clamp(dot(d,c),-1.,1.)),g=atan(d.x,d.y-.13),k=smoothstep(.43+f*.9,.36-f*.25,a);h+=k*(2.9*mix(.62,1.,smoothstep(.0,-.3,d.y-.13)))*mix(1.,.40+.60*smoothstep(-.25,.35,cos(g*8.)),step(.10,a)*smoothstep(.10,.0,f))*min(1.,.36/(.36+f*.6));}   // 背后的炉门：圆的，有花窗
 h+=2.4*bx(d,-84.,3.,vec2(.07,.44),.05+f)+2.6*bx(d,80.,-3.,vec2(.09,.38),.05+f);          // 左右的火盆
 h+=.22*bx(d,-20.,-80.,vec2(.50,.22),.12+f)+.30*bx(d,180.,-52.,vec2(.50,.10),.10+f)+.7*bx(d,-90.,-50.,vec2(.30,.10),.08+f)+.7*bx(d,90.,-48.,vec2(.30,.10),.08+f);   // 地上的炭沟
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
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uWv,uMb;uniform vec2 uRc;uniform float uFd;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
// 照最亮的那一个颜色一起压，金子才不会一亮就变柠檬黄；真的很亮才慢慢变奶白
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
 if(uRad>.001||uMb.z>.0005){vec2 d=(u-uRc)*uRad*smoothstep(.10,.55,length((u-uRc)*vec2(uAs,1.))/max(uAs,1.));float e=u.y-uMb.y;d.y+=sign(e)*smoothstep(0.,.045,abs(e))*(e<0.?uMb.z:uMb.w);float j=h21(gl_FragCoord.xy+fract(uT*7.)*83.),W=0.;c=vec3(0.);for(int i=0;i<22;i++){float f=(float(i)+j)/22.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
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
// 名牌上的字（白的是字，会变成凹下去填金）。两三个字一行，四个字以上分两行
const TXW=768,TXH=684,FNT='"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
function tabCv(t){const[c,k]=cv2(TXW,TXH),A=[...(t||'').trim()],cj=h=>/[\u2e80-\uffff]/.test(h),wd=a=>a.reduce((s,h)=>s+(cj(h)?1:h===' '?.35:.60),0);let L=[A];
 if(A.length>2&&(A.some(cj)?wd(A)>3.2:A.includes(' ')&&wd(A)>4)){let b=0,q=9;for(let i=1;i<A.length;i++){const l=A.slice(0,i),r=A.slice(i),d=Math.abs(wd(l)-wd(r))+(wd(l)<wd(r)?.1:0)+(!cj(A[i-1])&&!cj(A[i])&&A[i]!==' '?.9:0);if(d<q){q=d;b=i}}L=[A.slice(0,b),A.slice(b)].map(l=>[...l.join('').trim()])}
 const n=L.length;let z=n>1?TXH*.425:TXH*.62;const F=v=>'900 '+Math.floor(v)+'px '+FNT;for(const l of L){k.font=F(z);const w=k.measureText(l.join('')).width+l.length*z*.03;if(w>TXW*.92)z*=TXW*.92/w}k.font=F(z);k.textBaseline='middle';k.textAlign='left';k.lineWidth=z*.026;
 L.forEach((l,i)=>{const W=l.map(h=>k.measureText(h).width+z*.03),s=W.reduce((a,b)=>a+b,0);let x=TXW/2-s/2+z*.015;const y=TXH*.5+(i-(n-1)/2)*z*1.10+z*.03;l.forEach((h,j)=>{k.strokeText(h,x,y);k.fillText(h,x,y);x+=W[j]})});return c}
// 石砧上的裂缝：从正中间往外炸开。图是 2.6×2.6 个单位，上面 -.9 是台面最里面，.85 以后折到前面那一面
const CKW=1024;
function crackCv(){const[c,k]=cv2(CKW,CKW),r=sdr(4711),U=CKW/2.6,X=x=>(x+1.3)*U,Y=y=>(y+.9)*U;
 const go=(x,y,a,l,w,d)=>{let n=Math.ceil(l/.045);const a0=a;for(let i=0;i<n;i++){const f=i/n,b=a+(r()-.5)*1.15,s=.03+r()*.035,x1=x+Math.cos(b)*s,y1=y+Math.sin(b)*s;k.lineWidth=Math.max(1.4,w*(1-f*.80)*(.65+.7*r())*U);k.beginPath();k.moveTo(X(x),Y(y));k.lineTo(X(x1),Y(y1));k.stroke();x=x1;y=y1;a=mix(a,a0,.18)+(r()-.5)*.34;if(d<3&&r()<(d?.055:.10))go(x,y,a+(r()<.5?-1:1)*(.45+r()*.65),l*(1-f)*(.35+.40*r()),w*(1-f*.6)*.58,d+1)}};
 const N=11;for(let i=0;i<N;i++){const a=(i+.15+r()*.7)/N*TAU,f=Math.sin(a)>0;go(Math.cos(a)*.10,Math.sin(a)*.10,a,f?1.15+r()*.85:.75+r()*.45,.026+.014*r(),0)}
 for(let i=0;i<8;i++){const a=(i+r())/8*TAU,q=.30+.10*r();go(Math.cos(a)*q,Math.sin(a)*q,a+PI/2,.30+.2*r(),.012,2)}return c}

const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// —— 每样东西都用同一支：aD aE aF 是摆在哪里（三行），aG 每一个自己的（烧多红） ——
const BI={ham:0,anv:1,tab:2,pil:3,link:4,clampA:5,clampB:6,gate:7};   // 零件是第几号；碎片从 10 开始
const VBE=f=>HEAD+OCD+`in vec3 aP;in vec2 aN;in vec4 aC,aD,aE,aF,aG;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;flat out vec3 r0,r1,r2;flat out vec4 vG;'}
void main(){vec4 l=vec4(aP,1.);vec3 w=vec3(dot(aD,l),dot(aE,l),dot(aF,l));if(abs(aC.z*255.-3.)<.5)w.y=max(w.y,-1.16);${f?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);vec3 n=octd(aN);r0=aD.xyz;r1=aE.xyz;r2=aF.xyz;vL=aP;vW=w;vN=vec3(dot(r0,n),dot(r1,n),dot(r2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=int(aC.z*255.+.5);vG=aG;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 材质：0 旧黄金 1 发黑的青铜 2 铸铁 3 青石 4 翡翠 5 黑皮 6 红穗 7 翡翠的断面
const FBE=HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;flat in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uHm,uTb,uTs,uAn,uOc,uEy;uniform sampler2D uTx,uCk;   // uHm 锤子：纹路的火、滑过去的光在哪里、多亮；uTb 名牌：变成金、镶边、背后的光；uTs 贴字的地方；uAn 裂缝：裂到多远、多红；uOc 台面上压着什么：名牌、它的 x、锤子多近
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
vec3 amb(vec3 N){return mix(vec3(.082,.038,.022),vec3(.066,.069,.086),N.y*.5+.5)*uAmb;}
// 石头上裂开的缝：x 裂缝本身，y 旁边烤红的一圈，zw 边缘的斜度
vec4 crack(vec3 B){if(uAn.x<=0.)return vec4(0.);vec2 q;if(B.y>.62)q=vec2(vL.x,vL.z);else if(B.z>.62)q=vec2(vL.x,.85-vL.y);else return vec4(0.);float d=length(q),g=smoothstep(uAn.x*2.3,uAn.x*2.3-.40,d);g*=smoothstep(-.40,-.30,vL.y);if(g<=0.)return vec4(0.);vec4 t=texture(uCk,vec2(q.x/2.6+.5,(q.y+.9)/2.6));return vec4(smoothstep(.22,.55,t.b)*g,t.a*g,(t.rg-.5)*g);}
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
 vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vM+.5);bool tg=vB==2||vB>9,hm=vB==0;
 vec4 ck=vB==1?crack(B):vec4(0.);if(tg)gL=.22;
 if(vB==1&&B.y>.7){vec2 e=max(abs(vL.xz-vec2(uOc.y,0.))-vec2(.40,.075),0.);A*=1.-.70*uOc.x*exp(-length(e)*13.);float h=max(max(abs(vL.x),abs(vL.z)),(abs(vL.x)+abs(vL.z))*.7071)-.60;A*=1.-.80*uOc.z*(h<0.?1.:exp(-h*7.));}
 float hs=1.;if(vB==1&&B.y>.7&&uOc.w>0.){vec2 e=abs(vL.xz-vec2(.20,-.12)*uOc.w);float w=.07+.30*uOc.w;hs=1.-(.80-.22*uOc.w)*smoothstep(w,-w,max(max(e.x,e.y),(e.x+e.y)*.7071)-.62);}
 if(m==0){ // 旧黄金：凸的地方磨亮，凹的地方是黑垢；大片的面有锤痕，不会像塑胶一样平
  float a=tw(vL*.62+.17,w3),b=tw(vL*1.9+.4,w3),g=tw(vL*6.3,w3);vec3 f1=tri(vL*2.1,w3)-.5,f2=trs(vL*.62,w3),f3=trs(vL*1.7+.3,w3);
  float pat=clamp((1.-A)*1.15+cc*1.15+.55*smoothstep(.54,.74,a)*(hm?.60:.35)-.45*cx-.10,0.,1.);if(vB>3&&vB<7)pat*=.45;bool rw=bq<-.98;if(rw){pat=.10+.14*b;f1=(tri(vL*4.3,w3)-.5)*9.+(tri(vL*11.,w3)-.5)*6.;cc=0.;}if(hm&&vL.z<-.75)f2*=.4;
  vec3 n=toW(normalize(B+f2*(hm?.105:.040)+f3*(hm?.055:.018)+f1*.024)),F0=mix(vec3(1.,.612,.176),vec3(.062,.027,.0105),pat);
  gK=vec3(.030,.0085,.0016);c=gold(n,V,vW,vS,F0,rw?.40+.14*(g-.5):mix(hm?.160:.150,.46,pat)+.16*(g-.5)+.10*smoothstep(.45,.70,b),rw?max(A,.62):A,1.6)*(1.+.42*cx);
  if(hm){float k=smoothstep(.46,.13,A)*smoothstep(.10,.60,cc+.25),q=(vL.x*.6+vL.y-uHm.y)*4.2;c+=vec3(1.,.225,.030)*k*uHm.x*uHm.x*(.25+3.4*smoothstep(.40,.68,tw(vL*1.4+vec3(0.,uT*.05,0.),w3)))+(c*2.6+vec3(1.,.60,.20)*.10)*uHm.z*exp(-q*q*4.)*(1.-pat*.7);
   if(vL.y<.30){vec3 l=normalize(vec3(.05,-.50,-.42)-vL),lv=toL(V),bn=normalize(B+f1*.05);float g0=smoothstep(.12,.75,uHm.x),in0=smoothstep(.52,.40,max(abs(vL.x),abs(vL.z))),s1=pow(max(dot(bn,normalize(l+lv)),0.),26.),d1=max(dot(bn,l),0.);c+=F0*vec3(1.,.50,.17)*g0*in0*(s1*7.+d1*d1*(.20+1.5*cx))*(.25+.75*A)*(1.-.6*pat);}}
  if(vB>9)c*=1.45;if(vB>3&&vB<7)c=c*1.55+vec3(1.,.50,.13)*(.020+.085*pow(1.-nv,2.))*(1.-pat);if(tg)c+=vec3(1.,.56,.16)*uTb.y*(.015+.60*pow(1.-nv,1.6)+.30*cx*cx)*(1.-.6*pat);
  if(vB!=3)c+=vec3(1.,.20,.025)*vG.x*(.25+1.5*smoothstep(.40,.62,tw(vL*3.1,w3)));}
 else if(m==1){ // 发黑的青铜：黑底，棱上磨亮，凹处一点铜绿
  float a=tw(vL*.47+.13,w3),b=tw(vL*1.55+.3,w3),g=tw(vL*6.1,w3);vec3 f1=tri(vL*1.7,w3)-.5,f2=trs(vL*.6,w3);
  float low=clamp(cc*1.8+1.9*(1.-A)*(1.-A)+1.6*(a-.47),0.,1.),vg=smoothstep(.20,.62,low+1.1*(b-.5)),hi=clamp(cx*1.1+.70*smoothstep(.50,.62,a)*A*A-.4*cc,0.,1.);vec3 n=toW(normalize(B+f1*.070+f2*.060)),F0=mix(vec3(.185,.140,.095),vec3(.80,.530,.250),hi)*(1.-.60*cc);
  gK=vec3(.016,.0085,.0050);gE=vec3(.75,.74,.80);c=gold(n,V,vW,vS,F0,.33+.26*(g-.5)-.12*cx,A,1.6);if(vg>.01){Sf s;s.alb=mix(vec3(.022,.120,.092),vec3(.060,.250,.196),smoothstep(.35,.70,b));s.F0=vec3(.03);s.em=vec3(0.);s.N=n;s.ro=.66;s.ao=A;c=mix(c,lit(s,vW,vS,1.6),vg*.72);}}
 else if(m==2){ // 铸铁：黑的、粗的，有火疤（烧过的蓝、褐），棱角磨出铁的亮
  float a=tw(vL*.52+.1,w3),b=tw(vL*1.7+.5,w3),g=tw(vL*7.3,w3),tp=vB==1?smoothstep(.75,.95,B.y):0.,wr=clamp(cx*1.25+.60*smoothstep(.52,.68,b)-.7*cc,0.,1.);wr=mix(wr,clamp(wr*.8+.55*smoothstep(1.10,.20,length(vL.xz*vec2(1.,1.3)))*smoothstep(.40,.62,b),0.,1.),tp);
  vec3 n=toW(normalize(B+(tri(vL*2.6,w3)-.5)*mix(.26,.10,wr)+trs(vL*.8,w3)*.10+vec3(ck.z,0.,ck.w)*1.6)),tc=mix(vec3(.62,.72,.95),vec3(1.05,.58,.27),smoothstep(.40,.60,a)),F0=mix(vec3(.052,.046,.044)*(.55+.6*tc),vec3(.40,.360,.330),wr*.72)*(1.-.5*cc)*mix(1.,.42,tp);
  gF=mix(1.,.05+(.10+.90*smoothstep(.10,-.85,vL.z))*smoothstep(.44,.66,b*.6+g*.4),tp);gK=vec3(.012,.0060,.0035);gE=mix(vec3(.90,.72,.60),vec3(.26,.23,.21),tp);c=gold(n,V,vW,vS,F0,mix(.60,.33,wr)+.22*(g-.5),A,1.8);Sf s;s.alb=mix(mix(vec3(.020,.018,.018),vec3(.095,.042,.018),smoothstep(.50,.72,a)*.8),mix(vec3(.013,.0125,.0135),vec3(.034,.024,.018),smoothstep(.45,.75,a)),tp);s.F0=vec3(0.);s.em=vec3(0.);s.N=n;s.ro=.8;s.ao=A;c+=lit(s,vW,vS,1.8);gF=1.;
  if(vB==7){c*=mix(vec3(1.),vec3(.30,.36,.46),smoothstep(1.55,2.1,length(vW.xy-vec2(0.,1.5))));vec3 l=vec3(0.,1.35,-5.5)-vW;float q=dot(l,l);c+=(F0*2.2+.05)*uFc*(max(dot(N,l*inversesqrt(q))+.10,0.)*3.4+.9*pow(1.-nv,3.))/(q*.35+.55)*(1.-.85*smoothstep(1.70,2.2,length(vW.xy-vec2(0.,1.5))));}}
 else if(m==3){ // 青石：灰蓝，有石纹、凿痕，边上碰掉的地方比较白
  float a=tw(vL*.60+.3,w3),b=tw(vL*2.3+.1,w3),g=tw(vL*8.,w3);vec3 n=toW(normalize(B+(tri(vL*3.1,w3)-.5)*.40+trs(vL*.9,w3)*.16+vec3(ck.z,-ck.w,0.)*1.6));Sf s;
  s.alb=mix(vec3(.050,.058,.064),vec3(.150,.158,.158),clamp(.25+1.5*(a-.45)+.8*(b-.5)+.7*cx,0.,1.))*(.72+.56*g)*(1.-.5*cc);s.alb*=mix(vec3(.62,.50,.42),vec3(1.),smoothstep(-.18,-.55,vL.y));s.F0=vec3(.035);s.em=vec3(0.);s.N=n;s.ro=.62+.2*(g-.5);s.ao=A;c=lit(s,vW,vS,1.9);}
 else if(m==4||m==7){ // 翡翠：浓的绿，里面有云絮；背后的火会透过来。断面是粗的，比较白
  bool bk=m==7;vec3 rl=refract(-toL(V),B,.66);float n1=tw((vL+rl*.05)*.95+.23,w3),n2=tw((vL+rl*.12)*2.3+.4,w3),n3=tw((vL+rl*.03)*.55+vec3(.4,.1,.7),w3),cl=smoothstep(.26,.78,n1*.74+n2*.26),vn2=smoothstep(.060,.0,abs(n3-.5))*.55;
  float eg=0.;if(tg&&!bk){vec2 d=uTs.zw*.5-abs(vL.xy-uTs.xy);eg=exp(-max(min(d.x,d.y),0.)*15.);}vec3 bs=mix(vec3(.0022,.060,.029),vec3(.014,.205,.092),cl);bs=mix(bs,vec3(.20,.56,.34),vn2*.55*cl);vec3 pb=trs(vL*1.2,w3)*.030+(!bk&&B.z>.9?vec3(vL.x*.72,(vL.y-.56)*.92,0.):vec3(0.));if(bk){pb=(tri(vL*1.5,w3)-.5)*1.25+(tri(vL*4.6,w3)-.5)*.70;bs=mix(bs,vec3(.10,.50,.27),.50+.5*(n2-.4));}
  float tx=0.,ta=0.,gk=0.,ge=0.;vec2 ts=vec2(0.);if(tg&&!bk){vec2 q=(vL.xy-uTs.xy)/uTs.zw+.5;if(B.z>.6&&vL.z>0.&&all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))){vec4 t=texture(uTx,vec2(q.x,1.-q.y));tx=smoothstep(.40,.60,t.b);ta=t.a;ts=(t.rg-.5)*vec2(1.,-1.);}
   if(uTb.x>0.){float e=uTb.x*1.55-.18-vL.y/1.16-.16*(n1-.5)+.10*(n2-.5);gk=uTb.x>.995?1.:smoothstep(0.,.05,e);ge=uTb.x>.995?0.:exp(-abs(e-.02)*17.);}}
  float A1=A*(1.-.72*smoothstep(.06,.50,ta)*(1.-tx)),gv=smoothstep(.10,.42,ta)*(1.-tx);vec3 n=toW(normalize(B+pb+vec3(ts*1.55,0.))),R=reflect(-V,n);
  c=vec3(0.);if(gk<1.){float nl=max(dot(n,uKey),0.),sh=shadow(vS,.0022+.003*(1.-nl),1.8),wr=max((dot(n,uKey)+.45)/1.45,0.),th=bk?2.6:1.;
   c=bs*(uKeyC*wr*mix(.26,1.,sh)*.36+amb(n)*A1*1.35+dif(vW,n)*1.0*A1);
   c+=uFc*mix(vec3(.012,.52,.17),vec3(.16,.95,.36),cl)*(.06+.27*cl*cl+.10*vn2)*uTb.z*th*(.35+.65*A1)*(.55+.45*pow(nv,1.5));   // 透过来的火光
   c+=vec3(.030,.52,.215)*eg*(.16+.30*cl)*(.4+.6*uAmb)*(1.-tx);c+=vec3(.10,.62,.34)*pow(1.-nv,2.2)*(.045*uAmb+.035);
   c+=(bk?.045+.72*fr:.075+.72*fr)*(env(R,bk?.30:.045)*(bk?.8:1.5)+lan(vW,R,.08)*1.6)*A1+uKeyC*nl*sh*min(ggx(max(dot(n,normalize(V+uKey)),0.),bk?.34:.115),24.)*.060;}
  c*=1.-.80*gv*(1.-gk);
  if(tx>.01&&gk<1.){vec3 g1=toW(normalize(B+vec3(ts*2.6,0.)+trs(vL*2.,w3)*.06));gK=vec3(.075,.0260,.0036);float q=smoothstep(uTs.y-uTs.w*.34,uTs.y+uTs.w*.34,vL.y+.06*(tw(vL*1.3,w3)-.5));c=mix(c,gold(g1,V,vW,vS,vec3(1.,.665,.215),.17,1.,1.6)*1.42+mix(vec3(.30,.115,.018),vec3(.62,.355,.095),q)*(1.+.8*uTb.y),tx);}
  if(gk>0.){vec3 g1=toW(normalize(B+vec3(ts*1.9,0.)+trs(vL*1.1,w3)*.060+(tri(vL*2.2,w3)-.5)*.022));gK=vec3(.050,.0150,.0022);float dk=clamp(tx*1.05+.25*smoothstep(.1,.6,ta)*(1.-tx),0.,1.);vec3 g2=gold(g1,V,vW,vS,mix(vec3(1.,.665,.225),vec3(.085,.028,.012),dk),mix(.155,.42,tx),A,1.6)*1.06+vec3(1.,.50,.13)*.020*uTb.y*(1.-dk);c=mix(c,g2,gk);}
  c+=vec3(1.,.62,.20)*ge*3.4;}
 else if(m==5){ // 黑皮：一圈一圈缠的，摸久了有一点亮
  float b=tw(vL*2.4,w3),g=tw(vL*7.,w3);Sf s;s.N=toW(normalize(B+(tri(vL*4.,w3)-.5)*.34+trs(vL*1.5,w3)*.12));s.alb=vec3(.020,.0125,.0100)*(.6+.9*b)*(1.-.6*cc);s.F0=vec3(.050);s.em=vec3(0.);s.ro=mix(.52,.34,cx)+.16*(g-.5);s.ao=A;c=lit(s,vW,vS,1.7);}
 else{ // 红穗：一丝一丝的
  float st=texture(uNz,vec2(atan(vL.x,vL.z+3.3)*1.7+vL.x*5.,vL.y*.22)).w;Sf s;s.N=toW(normalize(B+vec3(st-.5,0.,st-.5)*.9));s.alb=mix(vec3(.160,.0060,.0060),vec3(.52,.040,.026),smoothstep(.35,.65,st))*(1.-.6*cc);s.F0=vec3(.05,.020,.018);s.em=vec3(0.);s.ro=.46;s.ao=A;c=lit(s,vW,vS,1.7);}
 if(vB!=7&&vB!=1){float k=smoothstep(.10,.80,dot(N,vec3(-.62,.70,-.355)))*pow(1.-nv,4.2);c+=vec3(.74,.88,1.)*uAmb*k*(.30+.70*A)*(hm?1.7:vB==3?.7:1.0)*(1.-.75*smoothstep(.80,.97,N.y));}
 if(hm){vec3 q=vec3(abs(vL.x)-.115,vL.y,vL.z);float a=max(smoothstep(.052,.020,length(q-vec3(0.,.055,.065))),smoothstep(.052,.020,length(q-vec3(0.,.635,.64)))*.55),k=.10+.90*uHm.x*uHm.x;c=mix(c,c*.35,a*.8*k)+vec3(1.,.20,.022)*k*(1.5+.35*sin(uT*9.+vL.x*20.))*a*(.45+.75*a*a)+vec3(1.,.50,.12)*k*1.7*pow(a,5.);}
 if(vB==3&&m==0){float k=smoothstep(uEy.w*1.05,uEy.w*.35,length(vL-uEy.xyz));c+=vec3(1.,.42,.075)*k*(.10+4.6*vG.x*vG.x);}
 c*=hs;if(vB==3)c*=mix(.22,1.,smoothstep(-.95,-.05,vW.y));
 if(ck.y>0.){float n=tw(vL*2.1+vec3(uT*.03),w3),f=.72+.28*sin(uT*2.1+vL.x*3.);c*=1.-.93*ck.x;{float d=length(vL.xz*vec2(1.,B.y>.62?1.:0.)),fr=uAn.x*2.3-.30,w=exp(-pow((d-fr)*3.2,2.))*step(uAn.x,.999)+.9*exp(-max(d-.60,0.)*2.4);c+=vec3(1.,.190,.022)*uAn.y*f*(ck.x*(2.2+7.*smoothstep(.36,.66,n))+.50*ck.y*ck.y)*(.75+w)+vec3(1.,.55,.15)*uAn.y*(.35+.65*uAn.y)*smoothstep(.70,1.,ck.x)*4.2*smoothstep(.36,.66,n)*(.6+w);}}
 o=vec4(keep(c)*uDim,1.);}`;
// —— 背后：炼炉。画在小张里，放大就是糊的（景深）。先画墙、炉膛里的火、地，再摆炉门，再盖上光束 ——
const FHOT=`vec3 hot(float h){h=clamp(h,0.,1.5);return vec3(3.3*h*h+.30*h,1.28*h*h*h+.018*h,.24*pow(h,5.));}
const vec3 GC=vec3(0.,1.5,-4.4);
`;
const FCL=HEAD+FHOT+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uCam,uF,uR,uU;uniform vec4 uPj,uEk;uniform float uT,uK;   // uEk：火多旺、烟、
float N4(vec2 p){return texture(uNz,p).w;}
// 炉膛里的火：一条一条往上舔的火舌，底下是白热的炭
vec3 fire(vec2 v){float w=N4(v*vec2(.09,.05)+vec2(.2,-uT*.05))-.5,n=N4(v*vec2(.21,.085)+vec2(w*.35,-uT*.150))*.60+N4(v*vec2(.50,.21)+vec2(.3+w*.5,-uT*.31))*.40,lo=smoothstep(1.75,-1.75,v.y),r=length(v);
 float h=(n-.46)*3.5+lo*1.06-.26;h=clamp(h,0.,1.36)*smoothstep(2.1,1.2,r)*(.70+.30*smoothstep(-.4,.5,.9-abs(v.x)));return hot(h*(.74+.26*uEk.x))*(.18+.66*uEk.x)+vec3(.115,.0180,.0030)*uEk.x*(.30+.70*lo);}
float iron(vec2 p){vec2 q=p*vec2(.86,1.02);q.x+=.5*step(.5,fract(floor(q.y)*.5));vec2 g=abs(fract(q)-.5);float e=min(.5-g.x,(.5-g.y)*.9);return smoothstep(.0,.022,e);}
float riv(vec2 p){vec2 q=p*vec2(.86,1.02);q.x+=.5*step(.5,fract(floor(q.y)*.5));vec2 g=(.5-abs(fract(q)-.5))/vec2(.86,1.02);return length(g-vec2(.10,.09));}
vec3 wall(vec2 p){float r=length(p-GC.xy),n=N4(p*.13),n2=N4(p*.41+.3);vec3 al=mix(vec3(.026,.027,.030),vec3(.050,.042,.040),smoothstep(.48,.70,n))*(.6+.8*n2);float s=iron(p),k=riv(p);al*=mix(.15,1.,s);
 vec3 l=vec3(1.,.30,.075)*uEk.x*(.85*exp(-max(r-1.80,0.)*3.6)+.022/(1.+r*r*.30))+vec3(.036,.046,.066);{vec2 a=p-vec2(-3.1,-.1),b=p-vec2(3.2,-.2);l+=vec3(1.,.30,.075)*uEk.x*(.16/(1.+dot(a,a)*2.5)+.16/(1.+dot(b,b)*2.5));}
 vec3 c=al*l*vec3(1.5,1.7,2.0);c+=l*.030*smoothstep(.050,.030,k);   // 铆钉
 {float a=atan(p.x-GC.x,p.y-GC.y)*3.8197,i=fract(a)-.5;vec2 e=vec2(i/3.8197*r,r-2.04);c+=l*.12*smoothstep(.085,.045,length(e));}
 return c*smoothstep(6.2,1.8,length((p-vec2(0.,1.2))*vec2(1.,.80)));}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y),c;
 float t=(-4.78-uCam.z)/d.z;vec3 p=uCam+d*t;float r=length(p.xy-GC.xy);c=wall(p.xy);
 {vec3 w=uCam+d*((-5.75-uCam.z)/d.z);c=mix(c,fire(w.xy-GC.xy+vec2(0.,.10)),smoothstep(1.80,1.74,r));}
 // 地：黑铁板，有一点反光，照到炉门的火
 if(d.y<-.002){float t2=(-1.15-uCam.y)/d.y;if(t2<t){vec3 w=uCam+d*t2,R=vec3(d.x,-d.y,d.z);vec2 g=abs(fract(w.xz*vec2(.8,.9))-.5);float sm=smoothstep(0.,.03,min(.5-g.x,.5-g.y)),n=N4(w.xz*.23),t3=(-4.78-w.z)/R.z;vec2 h=(w+R*t3).xy;h.x+=(n-.5)*.7;float k=length((h-GC.xy)*vec2(1.,.55)),fz=pow(1.-clamp(-d.y,0.,1.),3.);
   vec3 e=vec3(.030,.024,.022)*(.5+n)*(vec3(1.,.32,.085)*uEk.x*(1.1/(1.+dot(w.xz-vec2(0.,-4.),w.xz-vec2(0.,-4.))*.35)+.5)+.06)+vec3(1.,.27,.055)*uEk.x*(.020+.30*fz)*smoothstep(2.3,.4,k)*smoothstep(.36,.66,n);e*=mix(.25,1.,sm);
   // 地上的炭沟
   float cz=smoothstep(.16,.05,abs(w.z+2.35)),cn=N4(w.xz*vec2(.55,1.1)+vec2(0.,uT*.006));e+=hot(cz*smoothstep(.34,.66,cn+.10*sin(uT*1.3+w.x*2.))*1.05)*.85*uEk.x;c=mix(c,e,smoothstep(0.,.08,t-t2));}}
 o=vec4(max(c,0.)*uK,1.);}`;
// 光束、火星、烟：从花窗的洞一束一束射过来，往外散开；越靠近镜头越淡，不会盖到锤子和名牌
const FBM=HEAD+FHOT+`in vec2 u;out vec4 o;uniform sampler2D uNz;uniform vec3 uCam,uF,uR,uU;uniform vec4 uPj,uEk;uniform float uT,uK;
const float TH[14]=float[14](.20,.62,1.02,1.46,1.90,2.34,2.80,3.28,3.78,4.22,4.70,5.14,5.56,5.98);
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y),c=vec3(0.);float al=0.;
 for(int i=0;i<14;i++){float f=float(i),a=TH[i],rr=1.16+.30*fract(f*.618);vec3 H=GC+vec3(sin(a)*rr,cos(a)*rr,.05),D=normalize(H-(GC+vec3(.12*sin(uT*.3),-.55,-2.3)));vec3 w0=uCam-H;float b=dot(d,D),e=dot(d,w0),g=dot(D,w0),dn=max(1.-b*b,.004),tc=(g-b*e)/dn;if(tc<0.)continue;float sc=(b*g-e)/dn;if(sc<.2)continue;vec3 P=H+D*tc,Q=uCam+d*sc-P;float r=.075+.078*tc,k=length(Q)/r;if(k>1.8)continue;
  float sd=dot(Q,normalize(cross(d,D)))/r,n=texture(uNz,vec2(sd*.10+f*.37,tc*.055-uT*.020)).w*.55+texture(uNz,vec2(sd*.31+f*.17,tc*.16-uT*.05)).w*.45;
  float I=smoothstep(1.15,.35,k)*(.40+1.10*smoothstep(.34,.66,n))*2.3*exp(-tc*1.05)*smoothstep(3.6,1.2,tc)*smoothstep(0.,.22,tc)*min(.42/sqrt(dn),1.5)*smoothstep(-.35,-1.7,P.z)*(.62+.55*fract(f*.377+.2))*(.90+.10*sin(uT*(1.7+.31*f)+f*2.));c+=vec3(1.,.47,.155)*I*uEk.x*.44;}
 // 烟：屋顶下面暗暗的一层，底下被火照亮
 {float tt=(-2.9-uCam.z)/d.z;vec2 w=(uCam+d*tt).xy;float wp=texture(uNz,w*vec2(.055,.050)+vec2(.3,-uT*.006)).w-.5,n=texture(uNz,w*vec2(.17,.080)+vec2(wp*.6,-uT*.020)).w*.65+texture(uNz,w*vec2(.40,.19)+vec2(.1,-uT*.034)).w*.35,m=smoothstep(.47,.74,n)*uEk.y*smoothstep(1.2,3.4,w.y)*.62;c=mix(c,vec3(.050,.0185,.0085)*uEk.x+vec3(.010,.011,.014),m);al=m;}
 // 失焦的火星，慢慢往上飘
 for(int i=0;i<9;i++){float f=float(i),v=.10+.10*fract(f*.731),y=fract(uT*v*.30+f*.6180);vec3 L=vec3((fract(f*.7548)-.5)*5.2+.22*sin(uT*.6+f*2.1),y*5.6-1.2,-3.7+1.9*fract(f*.5698)),e=L-uCam;float a=dot(e,d);vec3 z=uCam+d*a-L;float r=length(z),s=.012+.040*pow(fract(f*.413),2.);c+=vec3(1.,.44,.085)*(.0010/(s*s)*smoothstep(s,s*.66,r)+.03*exp(-r*9.))*smoothstep(0.,.12,y)*smoothstep(1.,.70,y)*(.55+.45*sin(uT*(3.+f*.37)+f*5.))*(.45+.7*uEk.x);}
 o=vec4(max(c,0.)*uK,al);}`;
const FBL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;void main(){vec3 c=textureLod(uS,u,0.).rgb*.7;float w=.7;for(int i=0;i<18;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.6)/18.)*2.1;c+=textureLod(uS,u+vec2(cos(a),sin(a))*r*uP,.6).rgb;w+=1.;}o=vec4(c/w,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK;void main(){vec2 s=u/uP,c=floor(s),f=s-c-.5,w0=.5*(.5-f)*(.5-f),w2=.5*(.5+f)*(.5+f),w1=(1.-w0-w2)*.5,a=w0+w1,b=w1+w2,p=(c+.5-w0/a)*uP,q=(c+.5+w2/b)*uP;   // 平滑放大，看不到格子
 o=vec4((textureLod(uS,p,0.).rgb*a.x*a.y+textureLod(uS,vec2(q.x,p.y),0.).rgb*b.x*a.y+textureLod(uS,vec2(p.x,q.y),0.).rgb*a.x*b.y+textureLod(uS,q,0.).rgb*b.x*b.y)*uK,0.);}`;
// ===== 画面 3：金锤、链子、碎片怎么动、画一格 =====
// ——— 给 4-game.js、5-ui.js 用的（说明在 画面.md） ———
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG','bP','bN','bC','bD','bE','aQ'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,1.4,7.2],tgt:[0,1.2,0],fov:.72,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.085,rad:0,rc:[.5,.36],ca:0,vig:.46,sat:1.05,ray:0,wv:[0,0,0,0],wind:.12,fog:.5,vp:null,rg:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const HM={on:true,a:.62,wob:0,gl:.2,sh:0},CH=[0,1,2].map(()=>({k:0,ten:0,br:-1})),TB={on:false,y:0,x:0,rx:0,rz:0,gold:0,rim:0,br:-1,dr:0},AN={cr:0,hot:0},EN={fire:.6,smoke:.4},LK={k:1};let TBX='';
// 名牌上刻的名字
function tabText(t){if(t===TBX&&G.tx)return;TBX=t;if(!gl||!G.ok)return;const o=G.tx;G.tx=relief(tabCv(t),TXW,TXH,2.2,gl.CLAMP_TO_EDGE,G.prl);if(o)gl.deleteTexture(o)}
// 一道光滑过锤子
function sweep(){LS.glt=-1.6}

// —— 位子 ——
const LS={glt:-9,cr:0,a0:.62,av:0,bt:0,boom:0,em:0,ds:0,ey:[0,0],X:{ham:M4.I(),tab:M4.I()}},MK={ring:[[-.68,.74,0],[.68,.74,0],[0,.92,.66]],mouth:[-1.47,1.75,-.401],mouthDir:[.84,.309,.447],po:[.66,-1.05,-.68],pr:.5,ringT:[[0,0,1],[0,0,1],[1,0,0]],hook:[0,.166,0],eye:[-1.6806,2.0408,-.3182],eyeR:.071,text:{p:[0,.62,.05],w:.74,h:.66},gate:{p:[0,1.5,-4.4],r:1.8}},HP0=[0,.80,-3.3];
const TAP={a:0,a0:0,on:1,h:9};
// 锤底刚好碰到名牌上缘的角度（名牌歪了也照算）
function touchA(){const r=TB.rz,c=r<0?.46:-.46;let b=0;for(const x of[-.36,.36])b=Math.max(b,TB.y+Math.sin(r)*(x-c)+Math.cos(r)*1.159);const p=b-.80;return Math.acos(clamp(-.712/Math.hypot(p,3.3),-1,1))-Math.atan2(3.3,p)}
function tapStep(dt){if(mode!=='lose'||!TB.on||Math.abs(TB.rz)>.6){TAP.on=1;TAP.h=9;TAP.a=HM.a;return}const ac=touchA()-.004;
 if(!SP.on){if(TAP.on)TAP.a0=TAP.a;TAP.a=mix(TAP.a0,ac,clamp((TAP.a0-HM.a)/Math.max(.02,TAP.a0-TCH)))}else{if(!TAP.on){TAP.h=0;for(const x of[-.36,.36])sparks([TB.x+x,1.17,.08],7,.45)}else TAP.h+=dt;TAP.a=mix(ac,HM.a,ss(.05,.20,TAP.h))}TAP.on=SP.on}
function poseX(){const S=Math.sin,t=V.t,j=HM.sh*.0032,w=HM.wob,X=LS.X;X.ham=M4.chain(M4.T(HP0[0],HP0[1],HP0[2]),M4.Y(w*.30+j*S(t*83+1)),M4.X(-((mode==='lose'?TAP.a:HM.a)+j*S(t*71))),M4.Z(w*.75+j*.8*S(t*64+2)),M4.T(-HP0[0],-HP0[1],-HP0[2]));
 const r=TB.rz,c=r<0?.46:-.46;X.tab=M4.chain(M4.T(TB.x+c+Math.sign(r)*.30*ss(.5,1.45,Math.abs(r)),TB.y,0),M4.Z(r),M4.X(TB.rx),M4.T(-c,0,0));return X}
const invP=(M,p)=>{const x=p[0]-M[12],y=p[1]-M[13],z=p[2]-M[14];return[M[0]*x+M[1]*y+M[2]*z,M[4]*x+M[5]*y+M[6]*z,M[8]*x+M[9]*y+M[10]*z]};
// 一点跑进锤头里面了：从最近的一面推出来（r 自己多大）。回传朝哪里推，没有碰到是 null
function hamPush(p,r){const X=LS.X.ham,q=invP(X,p),x=Math.abs(q[0]),z=Math.abs(q[2]),h=.64+r;if(x>h||z>h||q[1]<.05-r||q[1]>1.38+r||x+z>.905+r*1.4)return null;const sx=q[0]<0?-1:1,sz=q[2]<0?-1:1,D=[[h-x,[sx,0,0]],[h-z,[0,0,sz]],[(.905+r*1.4-x-z)*.7071,[sx*.7071,0,sz*.7071]],[1.38+r-q[1],[0,1,0]]];let b=D[0];for(const d of D)if(d[0]<b[0])b=d;const n=M4.dir(X,b[1]);for(let j=0;j<3;j++)p[j]+=n[j]*b[0];return n}

// —— 金链：一节一节。扣住的时候是直的（会颤），断了以后两截自己甩 ——
const SPC=.15,CLT=.166,CS=[0,1,2].map(i=>({i,t:9,q:1,N:[],R:null,A:null,k0:0,dir:[0,1,0]})),LOOSE=[];
let PIL=null;const pilSet=()=>{const p=MK.po,L=M4.chain(M4.T(p[0]-1.75,p[1],p[2]-.55),M4.Y(-MK.pr),M4.T(1.75,0,.55));PIL=[L,M4.mul(M4.S(-1,1,1),L)].map(M=>({M,d:V3.nz(M4.dir(M,MK.mouthDir)),m:M4.pt(M,MK.mouth)}))};pilSet();
const mdOf=i=>i<2?PIL[i].d:[0,-1,0],topOf=(i,R)=>i<2?V3.add(PIL[i].m,PIL[i].d,.15):[R[0]*.3,R[1]+4.6,R[2]+.05],inP=(i,x)=>V3.add(topOf(i),mdOf(i),-x);   // topOf 链子转弯的地方（嘴外面一点）；inP 从那里往喉咙里去 x
// 从爪扣那一头开始，每一节的中心
function chainN(s){const c=CH[s.i],X=LS.X.ham,R=M4.pt(X,MK.ring[s.i]),A=topOf(s.i,R),k=clamp(c.k),H=k<1?V3.add(V3.mix(A,R,k),[0,1,0],.22*Math.sin(k*PI)):R,d0=V3.sub(A,H),L=V3.len(d0)||1e-4,d=d0.map(v=>v/L),up=Math.abs(d[1])>.8?[0,0,1]:[0,1,0],N=[],fl=(1-k)*.16,sg=k<1?0:((1-c.ten)*.16+.085*s.q*Math.exp(-s.t*34))*L,q=k<1?0:.075*s.q*Math.exp(-s.t*5.6)*Math.sin(s.t*66)+(HM.sh>0?.004*HM.sh*Math.sin(V.t*47+s.i*2):0);
 for(let x=CLT;x<L-.02;x+=SPC){const u=x/L,b=Math.sin(u*PI),p=V3.add(H,d,x),w=fl*Math.sin(u*9-V.t*44)*b;p[1]-=sg*4*u*(1-u);p[0]+=up[0]*w;p[1]+=up[1]*(w+q*b);p[2]+=up[2]*(w+q*b)+q*.6*Math.sin(u*TAU);N.push(p)}
 s.e=N.length;if(s.i<2){const x=CLT+N.length*SPC-L;for(let j=0;j<3;j++)N.push(inP(s.i,x+j*SPC))}
 s.dir=d;s.H=H;s.N=N;s.T=k<1?null:M4.dir(X,MK.ringT[s.i]);return N}
function rope(P,pin,l0,V0){return{p:P.map(p=>p.slice()),v:P.map((p,i)=>V0(i,p)),a:pin.slice(),l0}}
function ropeStep(r,pin,dt,ham){const n=r.p.length;if(!n||dt<=0){r.a=pin;return}const m=Math.max(1,Math.ceil(dt/.0045)),h=dt/m,P=r.p,Q=[];for(let s=0;s<m;s++){const a=V3.mix(r.a,pin,(s+1)/m),dm=Math.exp(-h*.8);
  for(let i=0;i<n;i++){const p=P[i],v=r.v[i];Q[i]=[p[0],p[1],p[2]];v[1]-=17*h;for(let j=0;j<3;j++){v[j]*=dm;p[j]+=v[j]*h}}
  for(let k=0;k<7;k++)for(let i=0;i<n;i++){const p=P[i],b=i?P[i-1]:a,l=i?SPC:r.l0,dx=p[0]-b[0],dy=p[1]-b[1],dz=p[2]-b[2],q=Math.sqrt(dx*dx+dy*dy+dz*dz)||1e-6;if(!i&&q<l)continue;const e=(q-l)/q*(i?(q<l?.32:.5):1);p[0]-=dx*e;p[1]-=dy*e;p[2]-=dz*e;if(i){b[0]+=dx*e;b[1]+=dy*e;b[2]+=dz*e}}
  for(let i=0;i<n;i++){const p=P[i],q=Q[i];let f=0;if(Math.abs(p[0])<1.28&&Math.abs(p[2])<.88&&p[1]<.030&&p[1]>-.5){p[1]=.030;f=.35}if(p[1]<-1.12){p[1]=-1.12;f=.4}if(ham&&i>0&&hamPush(p,.03))f=.25;if(p[1]<1.42+MK.po[1]){const cx=(-1.75+MK.po[0])*(p[0]<0?1:-1),cz=-.55+MK.po[2],x=p[0]-cx,z=p[2]-cz,l=Math.hypot(x,z);if(l<.30&&l>1e-4){p[0]=cx+x/l*.30;p[2]=cz+z/l*.30;f=.2}}
   if(f)for(const j of[0,2])q[j]=mix(q[j],p[j],f);for(let j=0;j<3;j++)r.v[i][j]=clamp((p[j]-q[j])/h,-40,40)}}
 r.a=pin}
function chainStep(dt){for(const i of[0,1])LS.ey[i]=CH[i].k>0&&CH[i].k<1||CH[i].br>=0&&CH[i].br<.05?1:LS.ey[i]*Math.exp(-dt*1.9);const al=CH[2].k>=1&&CS[2].k0<1;for(const s of CS){const c=CH[s.i];if(c.k>=1&&(s.k0<1||al)){s.t=0;s.q=al?1.5:1}else s.t+=dt;s.k0=c.k;const R=M4.pt(LS.X.ham,MK.ring[s.i]);
  if(c.br<0){s.R=s.A=null;chainN(s);continue}
  if(!s.R){ // 刚刚崩断：两头各自弹回去，中间飞掉两三节
   if(!s.N.length){const k=c.k;c.k=1;chainN(s);c.k=k}const N=s.N.slice(0,s.e),n=N.length,m=clamp(Math.round(n*(s.i===2?.22:.46)+R1(-1,1)),1,n-1),A=topOf(s.i,R),dA=V3.nz(V3.sub(A,R)),lt=()=>[R1(-1,1),R1(-1,1),R1(-.6,1.4)];
   s.R=rope(N.slice(0,m),R,CLT,(i)=>V3.add(dA.map(v=>-v*15*(i+1)/m),lt(),4.2*(i+1)/m));s.A=rope(N.slice(m+1).reverse(),A,Math.max(.02,V3.len(V3.sub(N[n-1],A))),(i)=>{const f=(i+1)/Math.max(1,n-m-1);return V3.add(dA.map(v=>v*15*f),lt(),4.2*f)});
   for(let k=0;k<3;k++){const p=N[clamp(m+k-1,0,n-1)];LOOSE.push({p:p.slice(),v:[R1(-3,3),R1(.5,4.5),R1(1.5,7)],q:Q.ax(V3.nz([R1(-1,1),R1(-1,1),R1(-1,1)]),R1(0,6)),w:[R1(-24,24),R1(-24,24),R1(-24,24)],r:.05,z:.05,ht:.8})}while(LOOSE.length>14)LOOSE.shift()}
  ropeStep(s.R,R,dt,true);ropeStep(s.A,topOf(s.i,R),dt,false);if(s.R.p.length)s.dir=V3.nz(V3.sub(s.R.p[0],R));s.H=R;s.T=M4.dir(LS.X.ham,MK.ringT[s.i])}}
const R1=(a,b)=>a+(b-a)*Math.random();

// —— 碎片：36 块，各飞各的。落在石砧、锤头、地上会弹，最后躺平 ——
const SHS={on:false,L:[],t:0};
function bodyStep(s,dt){const n=Math.max(1,Math.ceil(dt/.009)),h=dt/n;for(let k=0;k<n;k++){if(s.sl)return;s.v[1]-=15*h;const d=Math.exp(-h*.25);for(let j=0;j<3;j++){s.v[j]*=d;s.p[j]+=s.v[j]*h}const wl=Math.hypot(...s.w);if(wl>1e-3)s.q=nq(Q.mul(Q.ax(s.w.map(v=>v/wl),wl*h),s.q));
  const zw=Q.rot(s.q,[0,0,1]),fl=Math.abs(zw[1]),hh=mix(s.r,s.z,fl*fl),p=s.p,on=Math.abs(p[0])<1.24&&Math.abs(p[2])<.84;
  if(!on&&p[1]<-.02&&Math.abs(p[0])<1.24+s.r*.5&&Math.abs(p[2])<.84+s.r*.5){const x=1.24+s.r*.5-Math.abs(p[0]),z=.84+s.r*.5-Math.abs(p[2]),j=x<z?0:2,g=p[j]<0?-1:1;p[j]+=g*Math.min(x,z);if(s.v[j]*g<0)s.v[j]*=-.4}
  const y0=on&&p[1]>-.45?0:-1.15;if(p[1]<y0+hh){const vy=s.v[1];p[1]=y0+hh;if(vy<-.55){const e=s.stay?.18:.66,j=s.stay?.05:.25;s.v[1]=-vy*(.24+.14*Math.random());s.v[0]=s.v[0]*e+R1(-j,j);s.v[2]=s.v[2]*e+R1(-j,j);s.w=s.w.map(v=>v*.55+R1(-3,3));s.nb=(s.nb||0)+1}else{s.v[1]=0;const f=Math.exp(-h*9);s.v[0]*=f;s.v[2]*=f;const tg=[0,zw[1]>=0?1:-1,0],ax=V3.x(zw,tg),l=V3.len(ax);if(l>.02)s.q=nq(Q.mul(Q.ax(ax.map(v=>v/l),Math.asin(clamp(l))*(1-Math.exp(-h*13))),s.q));s.w=s.w.map(v=>v*Math.exp(-h*12));if(l<.03&&Math.hypot(s.v[0],s.v[2])<.03)s.sl=1}}
  const g=hamPush(p,s.r*.45);if(g){const vn=V3.dot(s.v,g);if(vn<0)for(let j=0;j<3;j++)s.v[j]-=g[j]*vn*1.35}}}
const nq=q=>{const l=Math.hypot(...q)||1;return q.map(v=>v/l)};
function shStart(){SHS.on=true;SHS.t=0;SHS.L=[];const X=LS.X.tab,rx=V.r||[1,0,0],uy=V3.x(rx,V.f||[0,0,-1]);if(!G.SI)return;const big=G.SI.map((s,i)=>[s.a,i]).sort((a,b)=>b[0]-a[0]).slice(2,8).map(a=>a[1]);
 const SP0=[[-.82,-.34],[1.06,.06],[-1.05,.10],[.80,.44],[-.80,.46],[.84,-.30],[-.46,.76],[.34,.77],[1.08,.70],[-1.08,.70],[-.06,.79],[.62,.78]].sort(()=>Math.random()-.5);let sk=0;const rest=G.SI.map((s,i)=>i).filter(i=>!big.includes(i)).sort(()=>Math.random()-.5).slice(0,12);
 G.SI.forEach((s,i)=>{const p=M4.pt(X,s.c),x=p[0],y=clamp(p[1]/1.16),o={i,q:[0,0,0,1],r:s.r,z:.048,w:[R1(-17,17),R1(-15,15),R1(-13,13)],p:null,v:null};const h=big.indexOf(i);
  if(h>=0){const g=V3.add(V3.add(V.eye,rx,(h%2?1:-1)*(.34+.17*h)),uy,[.55,-.35,.75,-.5,.2,.95][h]);o.p=[x*1.1,.16+y*.75,.74];const D=V3.sub(g,o.p),l=V3.len(D);o.v=D.map(v=>v/l*l*[.62,.50,.70,.40,.56,.34][h]/.105);o.v[1]+=1.2;o.hero=1;o.w=o.w.map(v=>v*1.25)}
  else if(rest.includes(i)){const q=SP0[sk++],T=R1(.42,.72),fr=q[1]>.74;o.p=fr?[clamp(x*1.1,-.6,.6),.10+y*.6,.72]:[(q[0]<0?-1:1)*R1(.68,.74),.08+y*.6,clamp(q[1]+R1(-.2,.2),-.6,.6)];o.v=[(q[0]+R1(-.05,.05)-o.p[0])/T,(.05-o.p[1])/T+7.5*T,(q[1]+R1(-.03,.03)-o.p[2])/T];o.stay=1;o.w=o.w.map(v=>v*.8)}
  else if(Math.abs(x)>.14&&Math.random()<.55){const g=x<0?-1:1,sl=Math.random()<.62;o.p=[g*R1(.68,.80),.05+y*.62,R1(-.35,.45)];o.v=sl?[g*R1(.5,2.0),R1(.8,3.6),R1(-.6,1.3)]:[g*R1(4.5,12.5),R1(.8,5.5)+y*3,R1(-1.5,5.5)]}
  else{o.p=[x*1.16+R1(-.03,.03),.05+y*.82,.70+R1(0,.10)];o.v=[x*R1(7,15)+R1(-1.4,1.4),R1(.6,3.4)+y*R1(2,7),R1(3.5,11)]}SHS.L.push(o)})}
// 砸到底的那一刻：贴着台面推开的一圈灰、翡翠屑、屋顶震下来的灰
function boomFx(){const T=(a,b)=>R1(a,b);for(let i=0;i<46;i++){const a=(i+Math.random())/46*TAU,c=Math.cos(a),s=Math.sin(a),v=T(5.5,10.5);emit({k:2,x:c*.66,y:T(.02,.06),z:s*.66,vx:c*v,vy:T(.02,.25),vz:s*v*.8,dr:4.6,s:T(.05,.09),gr:T(.8,1.8),gd:3.2,c:[.42,.31,.22],a:.42,L:T(.6,1.25),fi:.015,fo:.8,r:T(0,6),w:T(-1,1)})}
 for(let i=0;i<90;i++){const a=T(0,TAU),v=T(1.5,7.5);emit({k:1,x:Math.cos(a)*T(.3,.72),y:T(.05,.6),z:Math.abs(Math.sin(a))*T(.3,.75),vx:Math.cos(a)*v,vy:T(.8,5.2),vz:Math.sin(a)*v*.7+T(.5,4.5),g:13,dr:.35,s:T(.007,.026),c:i%4?[.34,1.35,.85]:[1.7,1.5,1.1],a:1,L:T(.8,2.1),r:T(0,6),w:T(-16,16),fi:.004,fo:.5,fl:.012})}
 for(let i=0;i<26;i++)emit({k:2,x:T(-2,2),y:T(3.6,5),z:T(-2.4,-.2),vx:T(-.1,.1),vy:T(-.5,-.1),vz:0,g:.9,dr:1.1,s:T(.05,.12),gr:.10,c:[.15,.115,.09],a:.22,L:T(1.6,3),l:-T(.02,.25),fi:.3,fo:1.2,fl:-99})}
function stepG(dt){LS.bt+=dt;tapStep(dt);poseX();LS.av=dt>0?mix(LS.av,(HM.a-LS.a0)/dt,.8):LS.av;
 // 锤子碰到名牌的上缘就开始碎，不用等砸到底
 const hit=TB.on&&TB.br<0&&mode==='smash'&&HM.a<.345&&HM.a<LS.a0;if(TB.br>=0||hit){if(!SHS.on)shStart()}else if(!(mode==='smash'&&SHS.on)){SHS.on=false;LOOSE.length&&CH.every(c=>c.br<0)&&(LOOSE.length=0);LS.boom=0}LS.a0=HM.a;
 if(TB.br>=0&&!LS.boom){LS.boom=1;boomFx()}
 if(SHS.on){SHS.t+=dt;for(const s of SHS.L)bodyStep(s,dt)}for(const s of LOOSE){bodyStep(s,dt);s.ht*=Math.exp(-dt*1.6)}chainStep(dt);
 LS.cr=AN.cr<=0?0:LS.cr<=0?.24*AN.cr:Math.min(AN.cr,LS.cr+dt*8.5);LS.glt+=dt*2.6;
 // 火星一直往上飘；名牌掉灰
 LS.em-=dt*(.5+.7*EN.fire);if(LS.em<0){LS.em=.075;const s=R1(-1,1);emit({k:3,x:s*2.1,y:R1(-1.1,.6),z:R1(-3.6,-1.0),vx:R1(-.25,.25)-s*.1,vy:R1(.6,1.7),vz:R1(0,.5),g:-.25,dr:.35,s:R1(.0035,.0085),c:[2.6,1.0,.24],a:.95,L:R1(1.2,2.8),st:.5,fi:.2,fo:.9,fl:-99})}
 if(TB.dr>.03&&(LS.ds-=dt*TB.dr)<0){LS.ds=.022;emit({k:2,x:TB.x+R1(-.5,.5),y:R1(.0,1.2),z:R1(-.05,.12),vx:R1(-.12,.12),vy:R1(-.3,.02),vz:R1(0,.2),g:.5,dr:1.5,s:R1(.02,.05),gr:.10,c:[.20,.17,.14],a:.16,L:R1(.5,1),fi:.05,fo:.5,fl:-99})}}
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,16),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,30),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}

// —— 开机 ——
// 每个顶点 20 字节：位置、16 位的法线、（遮蔽, 材质凹凸, 第几号零件）
const PV={},NIN=320,IA=new Float32Array(NIN*16);
function packB(L){let nv=0,ni=0;for(const[,q]of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const[D,q]of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535);rg[q.name]=[k,q.ni];const cd=new Uint8Array(q.nv);for(let i=0;i<q.nv;i++)cd[i]=s.getUint8(i*12+9);if(/^s\d\d$/.test(q.name)){const f=new Set();for(let t=0;t<q.ni;t+=3)if(cd[x[t]]===1||cd[x[t+1]]===1||cd[x[t+2]]===1)for(let j=0;j<3;j++)f.add(x[t+j]);for(const i of f)if(cd[i]<32)cd[i]=1}
  for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++)d.setFloat32(o+j*4,q.bmin[j]+s.getUint16(a+j*2,true)*z[j],true);for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,cd[i]);d.setUint8(o+18,BI[q.name]??9);d.setUint8(o+19,0)}
  for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv}
 const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(0),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const v1=mk(1);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi:v1,rg}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const FL=['./hammer-v2','./forge-v2'],pg=[...FL.map(()=>0),0],tell=()=>on&&on(clamp(.04+pg.slice(0,-1).reduce((a,b)=>a+b,0)/FL.length*.60+pg[FL.length]*.36)),ds=FL.map((f,i)=>getZ(f,k=>{pg[i]=k;tell()}));for(const d of ds)d.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pbe=P(VBE(0),FBE);G.sbe=P(VBE(1),FS0);G.pcl=P(VQ,FCL);G.pbm=P(VQ,FBM);G.pbl=P(VQ,FBL);G.pbg=P(VQ,FBG);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
 await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[FL.length]=k*.9;tell()});
 {const D=[];for(const d of ds)D.push(await d);fin=laterZ([D,()=>{G.mf=packB(F)}]);G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);const F=[],E=[];let k=0;G.SI=[];for(const d of D){for(const p in d.H.marks||{})MK[p]=d.H.marks[p];MK.text.p=MK.text.c||MK.text.p;for(const q of d.H.full){if(/^s\d\d$/.test(q.name)){BI[q.name]=10+k++;const e=[0,1,2].map(j=>q.bmax[j]-q.bmin[j]),pv=d.H.parts.find(p=>p.name===q.name);G.SI.push({n:q.name,c:pv?pv.pivot:e.map((v,j)=>q.bmin[j]+v/2),r:Math.hypot(e[0],e[1])*.36,a:e[0]*e[1]})}F.push([d,q])}for(const q of d.H.lite&&d.H.lite.length?d.H.lite:d.H.full)E.push([d,q])}G.mf=G.ml=packB(E);G.H=D[0].H;for(const d of D){for(const p of d.H.parts)PV[p.name]=p.pivot;if(d.H.lim&&d.H.lim.clamp)PV.mx=d.H.lim.clamp}pilSet()}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.ck=relief(crackCv(),CKW,CKW,1.5,gl.CLAMP_TO_EDGE,G.prl);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};
 [G.pv,G.pvb]=qv(4,PA.byteLength);for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;tabText(TBX||'五秒');return true}
const mkT=(w,h,dep)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:dep?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/3)),h=Math.max(2,Math.round(H/3));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;const o=G.bk;if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d);gl.deleteTexture(G.bk2.t);gl.deleteFramebuffer(G.bk2.f)}G.bk=mkT(w,h,1);G.bk2=mkT(w,h,0)}
// —— 画一格 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定
let LQ=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0},KEY0=V3.nz([-.46,.78,.62]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
const G0=[0,0,0,0],putM=(M,g=G0)=>{gl.vertexAttrib4f(3,M[0],M[4],M[8],M[12]);gl.vertexAttrib4f(4,M[1],M[5],M[9],M[13]);gl.vertexAttrib4f(5,M[2],M[6],M[10],M[14]);gl.vertexAttrib4f(6,g[0],g[1],g[2],g[3])};
// 朝 d 摆的零件：y 轴顺着 d，u 大约是它的 x 轴
const along=(p,d,u)=>{const k=V3.dot(u,d);let x=[u[0]-d[0]*k,u[1]-d[1]*k,u[2]-d[2]*k];const l=V3.len(x);x=l>1e-3?x.map(v=>v/l):V3.nz(V3.x(d,[.3,.5,.8]));const z=V3.x(x,d);return new Float32Array([x[0],x[1],x[2],0,d[0],d[1],d[2],0,z[0],z[1],z[2],0,p[0],p[1],p[2],1])};
const qMat=(q,p,c,s=1)=>{const X=Q.rot(q,[s,0,0]),Y=Q.rot(q,[0,s,0]),Z=Q.rot(q,[0,0,s]);return new Float32Array([...X,0,...Y,0,...Z,0,p[0]-X[0]*c[0]-Y[0]*c[1]-Z[0]*c[2],p[1]-X[1]*c[0]-Y[1]*c[1]-Z[1]*c[2],p[2]-X[2]*c[0]-Y[2]*c[1]-Z[2]*c[2],1])};
// 把每一节链子、爪扣排好
const CLM=[];let nLk=0;
function linkIn(M,h){if(nLk>=NIN)return;const o=nLk++*16;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=M[c*4+r];IA[o+12]=h;IA[o+13]=IA[o+14]=IA[o+15]=0}
function linkRow(P,h0,rl,st=1,T=null){const n=P.length;if(!n)return;let u=T;for(let i=0;i<n;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)];let d=V3.sub(b,a);d=V3.len(d)>1e-4?V3.nz(d):[0,1,0];if(!u)u=Math.abs(d[2])<.9?V3.x(d,[0,0,1]):[1,0,0];u=V3.nz(V3.sub(u,d.map(v=>v*V3.dot(u,d))));const a2=(i%2?PI/2:0)+rl,x=V3.add(u.map(v=>v*Math.cos(a2)),V3.x(d,u),Math.sin(a2));const M=along(P[i],d,x);for(const j of[0,1,2,8,9,10])M[j]*=1.17;if(st>1.01)for(let j=4;j<7;j++)M[j]*=st;linkIn(M,i===n-1?h0:i===n-2?h0*.45:0)}}
const CLT0=d=>Math.abs(d[2])<.9?V3.nz(V3.x(d,[0,0,1])):[1,0,0];
function links(){nLk=0;CLM.length=0;for(const s of CS){const c=CH[s.i];if(c.br<0&&c.k<=0){if(s.i<2){const D=mdOf(s.i),d=D.map(v=>-v);CLM.push([inP(s.i,.13),d,.55,null]);linkRow([inP(s.i,.13+CLT),inP(s.i,.13+CLT+SPC)],0,0,1,CLT0(d))}continue}
  if(c.br<0){chainN(s);const T=s.T||CLT0(s.dir);linkRow(s.N,0,0,1+1.15*s.q*(c.k<1?.8*c.k:Math.exp(-s.t*30)),T);CLM.push([s.H,s.dir,1-ss(.80,1,c.k),T])}else if(s.R){const h=Math.exp(-c.br*2.2);linkRow(s.R.p,h,0,1,s.T);linkRow(s.i<2?[inP(s.i,SPC*2),inP(s.i,SPC),...s.A.p]:s.A.p,h,.8);CLM.push([s.H,s.dir,0,s.T])}}
 for(const s of LOOSE)linkIn(qMat(s.q,s.p,[0,0,0]),s.ht)}
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*21):0;for(const i of[0,1])SK[i]+=(V.sh[i]*1.05-SK[i])*e}
 const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.75*ky,2.30*ky,1.72*ky],pr=M4.persp(V.fov,W/Hh,.12,60);pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
 const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,XX=poseX();links();
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]];skyT(W,Hh);
 const SM=fitSM(boxQ(-2.05,2.05,-.55,3.95,-2.6,1.05),[0,1.5,-.6],.05),fk=1+.07*S(t*7.3)*S(t*2.9)+.05*S(t*13.1+1)*S(t*4.7),fi=EN.fire*LK.k*fk,FC=[1*fi,.36*fi,.095*fi];
 lamp(1,[0,1.4,-5.0],[1,.36,.10],9*fi,-1);lamp(2,[.10,-1.05,2.05],[1,.42,.13],1.2*fi,.42);{const g=Math.max(TB.rim*.8,TB.gold);if(g>.01&&TB.on&&!SHS.on)lamp(3,[TB.x,.75,.95],[1,.70,.28],1.1*g,.20);else LA[3].i=0}
 const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{const z=l.i;LP.set([l.p[0],l.p[1],l.p[2],z>.005?(j||l.p[1]>.12?l.r:-1):0],j*4);const k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});
 const bk=clamp(V.bk,0,2),EK=[clamp(fi,0,1.7),clamp(EN.smoke)*(.6+V.fog*.6),0,0],rg=[Math.cos(V.rg),Math.sin(V.rg)],M=li?G.ml:G.mf,tx=MK.text;ST.dc=ST.tri=0;
 const com=(p,v)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,LS.bt%900);u.uRg&&gl.uniform2f(u.uRg,rg[0],rg[1]);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx||G.nz);u.uCk&&bindT(p,'uCk',6,G.ck);
  if(u.uHm){gl.uniform4f(u.uHm,HM.gl*(.82+.18*fk),LS.glt,LS.glt<3.4?.55*am:0,0);gl.uniform4f(u.uTb,clamp(TB.gold),clamp(TB.rim),1,0);gl.uniform4f(u.uTs,tx.p[0],tx.p[1],tx.w,tx.h);gl.uniform4f(u.uAn,LS.cr,AN.hot,0,0);gl.uniform4f(u.uEy,MK.eye[0],MK.eye[1],MK.eye[2],MK.eyeR);gl.uniform4f(u.uOc,TB.on&&!SHS.on&&Math.abs(TB.rz)<.6?clamp(1-TB.y/.35):0,TB.x,clamp(1-HM.a/.10),HM.on&&HM.a>.10?clamp(HM.a/.75):0)}return u};
 const el=(n,o)=>{gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,o*4);ST.dc++;ST.tri+=n/3},rng=(m,n)=>{const r=m.rg[n];r&&el(r[1],r[0])};
 // 前景：锤子、石砧、名牌（碎片）、两根铜柱、链子、爪扣
 const fore=(m,sh)=>{gl.bindVertexArray(m.v);if(HM.on){putM(XX.ham);rng(m,'ham')}putM(M4.I());rng(m,'anv');putM(PIL[0].M,[LS.ey[0],0,0,0]);rng(m,'pil');putM(PIL[1].M,[LS.ey[1],0,0,0]);gl.frontFace(gl.CW);rng(m,'pil');gl.frontFace(gl.CCW);
  if(SHS.on)for(const s of SHS.L){const q=G.SI[s.i];putM(qMat(s.q,s.p,q.c));rng(m,q.n)}else if(TB.on){putM(XX.tab);rng(m,'tab')}
  for(const[p,d,o,T]of CLM){const A=along(p,d,V3.x(d,T||CLT0(d)));for(const[n,g]of[['clampA',-1],['clampB',1]]){const v=(PV[n]||G0);putM(M4.chain(A,M4.T(v[0],v[1],v[2]),M4.Z(g*o*(PV.mx||.7)),M4.T(-v[0],-v[1],-v[2])));rng(m,n)}}
  const r=m.rg.link;if(nLk&&r){gl.bindVertexArray(m.vi);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,nLk);ST.dc++;ST.tri+=r[1]/3*nLk}};
 if(nLk){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,nLk*16)}
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);fore(G.ml);gl.disable(gl.POLYGON_OFFSET_FILL)}
 // 背后的炼炉：墙和火 → 炉门 → 光束、火星、烟
 {const B=G.bk,full=p=>{const u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);gl.uniform3fv(u.uCam,V.eye);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform4fv(u.uEk,EK);gl.uniform1f(u.uT,LS.bt%900);gl.uniform1f(u.uK,bk);quad();ST.dc++};
  gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);full(G.pcl);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);{const u=com(G.pbe,vp);gl.uniform3f(u.uKeyC,kc[0]*.05,kc[1]*.05,kc[2]*.05);gl.uniform1f(u.uAmb,am*.25*bk);gl.uniform3f(u.uFc,FC[0]*.34*bk,FC[1]*.34*bk,FC[2]*.34*bk);gl.bindVertexArray(M.v);putM(M4.I());rng(M,'gate')}gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);full(G.pbm);gl.disable(gl.BLEND);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D);gl.bindFramebuffer(gl.FRAMEBUFFER,G.bk2.f);gl.useProgram(G.pbl.p);bindT(G.pbl,'uS',0,B.t);gl.uniform2f(G.pbl.u.uP,1/B.w,1/B.h);quad();ST.dc++;gl.enable(gl.DEPTH_TEST)}
 // 粒子
 let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 // 正式画
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);com(G.pbe,vp);fore(M);gl.disable(gl.CULL_FACE);
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk2.t);gl.uniform2f(u.uP,1/G.bk.w,1/G.bk.h);gl.uniform1f(u.uK,1);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 if(pn){const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++}gl.depthMask(true);gl.disable(gl.BLEND);
 resolveBloom(1.45,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);
 // 锤子掉得快：台面以上往上拉出影子（动态模糊）
 const g0=proj([0,0,.6]),sp=calm.matches?0:clamp(-LS.av-2.2,0,9)*3.3/60*.55/(tf*2*Math.max(2,V3.len(V.eye)));
 gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform4f(c.uMb,g0[0],g0[1],0,sp);
 gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0);}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：炼炉。炭火噼啪、风箱一呼一吸、棘轮「喀、喀、喀」、铁链绷紧、金链「唰——铛」扣住、链子「崩」断、大金锤砸碎翡翠名牌。全部当场算出来，没有录音 =====
class WSnd{
  /* 最响的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={ui:.01,card:.01,swish:.1,tick:.01,draw:.01,drop:.01,go:.01,rat:.01,sec:.012,chain:.065,lock:.065,pass:.012,snap:.02,smash:.05,bad:.012,win:.1,tap:.01,fall:.01,record:.36};
  /* 每样东西放多大 */
  static G={wa:.26,wb:.09,tk:.55,tt:1.3,dw:.75,sw:.2,cd:.85,dp:.85,gt:1,rt:1.35,tn:.25,ts:.2,hb:.5,dg:.72,ln:1,lk:.72,zc:.98,bz:.62,dc:.3,sp:.98,sm:1,mg:.37,sx:.38,tp:.95,fl:.7,lo:.22};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={tk:[4,.14],tt:[6,.14],cd:[2,.45],dp:[2,1.3],gt:[2,.9],rt:[5,.16],hb:[6,.3],dg:[3,1],ln:[2,1],sp:[2,1.1],dc:[2,1.1],tp:[3,.5]};
  static SR={wa:24000,wb:24000,tn:24000,ts:32000,hb:32000,dg:32000,zc:32000,mg:32000,sx:32000,lo:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=1;this.hk=0;this.hr=null;this.tn=null;this.tl=-9;this.qf=-9;
    this.q=['ir','tk','wa','wb','tt','dw','sw','cd','dp','gt','rt','dg','tn','ln','ts','lk','hb','sp','sm','mg','zc','bz','tp','fl','lo','dc','sx'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||WSnd.MK[j.k](WSnd.kit(0,WSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={tk:[.03,.0006,1500,1200,2,1.6],tt:[.03,.0004,2600,2100,3,1.6],dw:[.3,.001,1500,1700,2,1.2],sw:[.26,.08,2600,4600,.8,.9],cd:[.08,.001,700,420,1.2,2],dp:[.3,.001,420,240,.8,2.6],gt:[.12,.001,1500,900,1.2,1.8],rt:[.04,.0005,1500,1100,1.6,2],hb:[.12,.008,170,90,1,3],dg:[.4,.002,220,110,1.1,2.8],ln:[.35,.06,1700,1100,.9,2],lk:[.5,.06,1300,600,.7,2.6],
    sp:[.2,.016,2300,500,.6,2.6],sm:[1.1,.046,700,260,.5,3],mg:[.8,.01,320,220,1.4,2.4],zc:[1,.002,590,585,9,3],bz:[.7,.02,900,1500,2,1],tp:[.05,.0008,900,700,1.4,2],fl:[.5,.001,1300,700,.8,2],lo:[.6,.05,300,190,2,2],dc:[.4,.001,5200,4200,.6,1],sx:[1.6,.05,900,1300,2,1.6]};
  _fb(k,o){const p=WSnd.FB[k];if(!p)return WSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:WSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||WSnd.MK[k](WSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);  // 限幅器会自己抬高 1.7 分贝，收回来
    this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作：不经过压缩，只过限幅
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 砸、锁住、崩断走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 炼炉的底：炭火、风箱
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of WSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...WSnd.BK].map(k=>b[k]);return this.b=b}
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
   
    if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this._am()}  // 来电打断之后，点一下屏幕就接回来
  /* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
  _ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
  /* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
  _new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.lv=[];this.as=null;this.gp={};this.cl=this.still=false;this.qf=-9;if(this.hr!=null)this.hr=0;this.tn=null;this.nb=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
    if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}  // iPhone 拨到静音也放得出来
  set(on){this.on=!!on;clearTimeout(this.ta);if(on){if(this.c||this.kick>0){this.start();this._aw(6)}const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this._am()}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().then(()=>{if(this.on)this.start()}).catch(()=>{})},300)}}  // 还没睡着又打开的话，睡着以后马上叫醒
  /* 开了以后每 .25 秒看一次，还睡着就再叫醒一次，最多 n 次 */
  _aw(n){if(this.o.ctx||!n)return;this.ta=setTimeout(()=>{const c=this.c;if(!this.on||this.hid||!c)return;if(c.state!=='running'){this.kick=performance.now();if(n===4||c.state==='closed')this.wake();else c.resume().catch(()=>{})}else if(this.want&&!this.as&&!this.qt)this._am();this._aw(n-1)},250)}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){c.resume().catch(()=>{});if(this.want&&!this.as)this._am();this.wake()}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、hs 几赫兹以上可以另外调（V.hs）、i 第几个版本、o 跳过几秒、D=[几秒后, 多快, 多久才到最大] 按住 */
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=WSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}let hs;if(o.hs){hs=this._bq('highshelf',.7,o.hs);x.connect(hs);x=hs;ns.push(hs)}
    const g=o.g==null?.5:o.g,D=o.D;x.connect(v);v.gain.setValueAtTime(D&&D[2]?0:g,t);if(D){if(D[2])v.gain.linearRampToValueAtTime(g,t+D[2]);v.gain.setTargetAtTime(0,t+D[0],D[1]);end=Math.min(end,D[0]+D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;V.hs=hs;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 炼炉：炭火一直烧，风箱慢慢地一呼一吸，吹一口火就旺一下。amb(v) 只是滑到新的大小，从来不重开：0 很小声，1 最旺 ---------- */
  amb(v=1){this.ak=this._k(v);this.want=true;if(this._big())this._am(.45)}
  _am(d=.5,w=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=WSnd.G,k=this.ak;
    if(!this.as){if(!this._rd('wa','wb')){this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t);
      this.as=['wa','wb'].map(n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]})}
    const t=this.t,P=(p,v)=>{p.cancelScheduledValues(t);p.setTargetAtTime(v,t+w,d)};if(this.still){this.still=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}P(this.as[0][1].gain,G.wa*(.5+.5*k));P(this.as[1][1].gain,G.wb*(.3+.7*k))}
  /* 底先静下来：两个循环照跑，只是没有声音 */
  _ax(){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setValueAtTime(0,t+.05)}this.still=true}
  /* ---------- 五秒：铁链越绷越紧，越来越高、越来越响。每一格都叫，k 只是滑到新的样子，从来不重开；k 过 .7 加心跳；0 就停，.3 秒没有人叫也自己收掉 ---------- */
  ten(k=0){k=this._k(k);if(!k){this._tx(.06);this.heart(0);return}this._ck();if(this.qt||!this.live(1))return;const c=this.c,t=this.t,G=WSnd.G;if(t<this.tl)return;if(this.cl)this._gate(.12);clearTimeout(this.tz);if(!this.o.ctx)this.tz=setTimeout(()=>{this._tx(.2);this.heart(0)},300);
    if(!this.tn){if(!this._rd('tn','ts'))return;const M=n=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(f);s.start(t,Math.random()*s.buffer.duration*.8);return[s,q]},f=c.createGain(),[a,p]=M('tn'),[b,q]=M('ts');f.connect(this.b.h);const V=this._go([a,b],[a,b,p,q,f],t+999,'tn');V.f=f;V.S='n';this.tn={V,a,b,p,q,at:-9}}
    const N=this.tn;if(t-N.at<.03)return;const s=N.at<0?.12:.05;N.at=t;N.a.playbackRate.setTargetAtTime(.95+.95*Math.pow(k,1.2),t,s);N.b.playbackRate.setTargetAtTime(.8+.75*k,t,s);N.p.gain.setTargetAtTime(G.tn*(.2+.8*Math.pow(k,1.4)),t,s);N.q.gain.setTargetAtTime(G.ts*(.08+.92*k*k),t,s);
    if(k>.7)this.heart(.35+.65*(k-.7)/.3);else if(this.hr!=null)this.heart(0)}
  _tx(d){clearTimeout(this.tz);const n=this.tn;if(n){this.tn=null;n.V.stop(d)}}
  /* ---------- 心跳：噗、通。k 只换快慢和轻重，从来不重开；0 就停 ---------- */
  heart(k=0){this.hk=k=this._k(k);if(!k){clearTimeout(this.th);this.hr=null;this._off('h',.04);return}if(this.hr!=null||!this._big())return;this._rd('hb');this.hr=this.t+.02;this._hs()}
  /* 往前看 .2 秒排好，每 60 毫秒补一次；画面卡久了就跳过去，不会一下子全部冲出来 */
  _hs(){clearTimeout(this.th);if(this.hr==null||!this.c)return;if(this.live()){const n=this.c.currentTime;while(this.hr<n+.2){const k=this.hk,d=60/(84+56*k)*this._r(.985,1.015),g=WSnd.G.hb*(.4+.6*k),r=.98+.1*k,j=2*this._nx('hb',3),t=this.hr;
      if(t>n-.02)for(const[u,i,a]of[[0,0,1],[.1+.2*d,1,.74]])this.play('hb',{t:Math.max(t+u,n),i:i+j,g:g*a*this._r(.94,1.05),r,to:this.b.h}).S='h';this.hr+=d}}if(!this.o.ctx)this.th=setTimeout(()=>this._hs(),60)}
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
  _qs(){if(this.still)this._am(1,1.5)}
  /* 铁件、木头：走这一条，记成某一类（rest 收长音、换画面收全部） */
  _p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
  /* ---------- 一般按钮：小铁件碰一下石头；牌子放下来：木头包铁；换画面：布一甩，带着几节链子 ---------- */
  ui(){if(this._no('ui',.03))return;this._p('tk',WSnd.G.tk,'t',{r:this._r(.96,1.04),w:0})}
  card(){if(this._no('cd',.05))return;this._p('cd',WSnd.G.cd*this._r(.94,1.04),'t',{r:this._r(.98,1.03)})}
  /* 换画面：上一个画面还在响的慢慢收掉（底不管） */
  swish(){if(this._no('si',.05))return;this.wn++;this._tx(.2);this.heart(0);for(const s of'tocbw')this._off(s,.35);this._p('sw',WSnd.G.sw,'t',{r:this._r(.96,1.05),w:.06})}
  /* ---------- 抽谁先：小锤子敲冷铁，越慢越重；抽中，铁砧「当」一声 ---------- */
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this._p('tt',WSnd.G.tt*(.6+.4*k)*this._r(.9,1.08),'t',{r:this._r(.97,1.03)*(.94+.14*k),p:this._r(-.35,.35),w:.06})}
  draw(){if(this._no('dr',.1))return;this._off('t',.05);this._p('dw',WSnd.G.dw,'t',{w:.12})}
  /* ---------- 名牌落在石砧上：石头「咚」，翡翠「叮——」 ---------- */
  drop(){if(this._no('dp',.1))return;this._p('dp',WSnd.G.dp,'o',{r:this._r(.985,1.015),w:.12})}
  /* ---------- 念完了：铁闸「喀」一声松开，锤子的重量落到链子上 ---------- */
  go(){if(this._no('go',.1))return;this._p('gt',WSnd.G.gt,'o',{r:this._r(.98,1.02),w:.1})}
  /* 棘轮：叫一次「喀」一格，k 越大越高、越响 */
  rat(k=0){if(this._no('rt',.028))return;k=this._k(k);this._p('rt',WSnd.G.rt*(.55+.45*k)*this._r(.92,1.06),'o',{r:(.9+.42*k)*this._r(.985,1.015),p:this._r(-.12,.12),w:.06})}
  /* 剩 n 秒：大鼓一下，最后两秒更重 */
  sec(n=4){if(this._no('se',.15))return;n=this._i(n,0,5);const h=n<3;this._p('dg',WSnd.G.dg*(h?n<2?1.1:.95:.6),'o',{i:h?n<2?0:2:1,r:h?n<2?.9:.96:1.06,w:.12})}
  /* ---------- 说一样：金链「唰」地飞出去，「铛」扣住。i 0 左边，1 右边高一个音 ---------- */
  chain(i=0){if(!this._big()||this._gap('ln',.05))return;i=this._i(i,0,1);this._p('ln',WSnd.G.ln,'c',{i,p:i?.22:-.22,w:.12})}
  /* ---------- 第三条：最响的一条。「唰——铛！」几百斤的锤子被扯停，晃两下。棘轮、链子的低鸣、心跳都停 ---------- */
  lock(){if(!this._big()||this._gap('lk',.2))return;this._qs();const t=this.t;this.tl=t+.35;this._tx(.09);this.heart(0);this._off('o',.09);this._p('lk',WSnd.G.lk,'c',{to:this.b.e,w:0})}
  /* 好几样一起按谱子敲：[[第几秒, 哪一样, 多大, 其他]…] */
  _pu(L,a=1){const id=++this.wn,t=this.t,B=WSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,'w',Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
  /* ---------- 过关：一口铜钟，一把金粉洒上去。d 越快说完越大（0–1）：钟高一点，多敲一口，金粉更多更亮 ---------- */
  pass(d=.5){if(!this._big()||this._gap('pa',.3))return;this._qs();d=this._k(d);const r=.891+.3*d,L=[[0,'zc',1,{r}],[.06,'bz',.4+.8*d,{f:4000+11000*d,w:.2}]];if(d>.3)L.push([.13,'zc',.35+.4*d,{r:r*1.3348,p:.25}]);this._pu(L)}
  /* ---------- 链子崩断：「崩！」绷了五秒的力气一下子放掉 ---------- */
  snap(i=0){if(!this._big()||this._gap('sp',.05))return;i=this._i(i,0,1);this._tx(.02);this.heart(0);this._off('o',.02);this.qf=this.t+.3;this._p('sp',WSnd.G.sp,'b',{i,p:i?.18:-.18,to:this.b.e,w:0})}
  /* ---------- 砸：全场最重。几百斤的铁砸在石头上，翡翠名牌炸开，碎片飞起来，一片一片掉完；炉火要过一下才慢慢回来 ---------- */
  smash(){if(!this._big()||this._gap('sm',.3))return;this.wn++;this._qs();this._tx(.02);this.heart(0);for(const s of'towbc')this._off(s,.045);this.qf=this.t+.4;this._p('sm',WSnd.G.sm,'b',{to:this.b.e,w:0})}
  /* 「砸了！」：手捂着的闷锣，音往下垮，有一点好笑 */
  bad(){if(!this._big()||this._gap('mg',.3))return;const v=this._p('mg',WSnd.G.mg,'b',{w:.08});if(v.s&&!v.s.loop){const p=v.s.playbackRate,t=this.t;p.setValueAtTime(1.05,t);p.setTargetAtTime(.73,t+.06,.25)}}
  /* ---------- 快嘴王：三条链子「铛、铛、铛」一条比一条高（.1、.26、.42 秒，跟画面一样），大鼓跟着；.5 秒名牌变成金的：铜钟、铜钹，唢呐亮亮地吹一句，最后全部一起 ---------- */
  win(){if(!this._big()||this._gap('wi',1))return;this._qs();for(const s of'tocb')this._off(s,.2);const e=this.b.e,H=WSnd.HIT.chain,L=[];[[.1,-.3,0,1],[.26,.3,1,1],[.42,0,1,1.1225]].forEach(([t,p,i,r],j)=>L.push([t-H/r,'ln',.9+.08*j,{i,p,r}],[t,'dg',[1,.8,1.2][j],{r:[.94,1,.9][j],i:j&1,to:e}]));
    L.push([.5,'dc',1.2,{p:.2}],[.56,'sx',1,{w:.16}],[2.6,'dg',1.3,{i:0,r:.9,to:e}],[2.6,'dc',1.4,{p:-.2}],[2.6,'ln',.9,{i:1,o:.061,r:1.26}],[2.66,'bz',1.1,{w:.2}]);
    for(const[d,g,r]of[[.79,.55,1.08],[.96,.45,1.12],[1.13,.9,.98],[1.47,.6,1.06],[1.64,.45,1.12],[1.81,.95,.96],[2.15,.45,1.14],[2.24,.55,1.12],[2.32,.65,1.1],[2.4,.78,1.07],[2.48,.9,1.04]])L.push([d,'dg',g,{r,i:1+(d*10&1),to:e}]);for(const[d,r,g,p]of[[.5,.5946,.75,-.2],[.503,.8909,.55,.25],[1.13,1.1892,.55,.2],[1.81,1.3348,.55,-.2],[2.6,.5946,.75,-.3],[2.603,.8909,.6,0],[2.607,1.1892,.6,.3]])L.push([d,'zc',g,{r,p}]);this._pu(L,.55)}
  /* ---------- 舌头打结：锤子在他的名牌上轻轻敲三下「叩、叩、叩」，一下比一下歪；倒下去「哐啷」，一声滑稽的低音 ---------- */
  tap(i=0){if(!this._big()||this._gap('tp',.08))return;i=this._i(i,0,2);this._p('tp',WSnd.G.tp,'b',{i,w:.1})}
  fall(){if(!this._big()||this._gap('fl',.3))return;const t=this.t,G=WSnd.G;this._p('fl',G.fl,'b',{t,w:.12});this._p('lo',G.lo,'b',{t:t+.42,w:.08})}
  /* 一个人玩破纪录：小鼓点一滚，大鼓、铜钹、一口铜钟，一把金粉 */
  record(){if(!this._big()||this._gap('rc',1))return;this._qs();const L=[];for(const[d,g,r]of[[0,.2,1.16],[.1,.29,1.13],[.19,.4,1.1],[.275,.52,1.06]])L.push([d,'dg',g,{r,i:1+(L.length&1)}]);this._pu(L.concat([[.36,'dg',1.15,{i:0,r:.95}],[.36,'dc',1.2,{p:.2}],[.36,'ln',.7,{i:1,o:.061}],[.36,'zc',1.05,{r:1}],[.45,'bz',1,{w:.2}]]),.6)}
  /* 所有还在响的长音收掉：链子的低鸣、心跳、棘轮、铁闸（炉火不管） */
  rest(){this._ck();this._tx(.06);this.heart(0);this._off('o',.06)}
  /* ---------- 停：五十毫秒内连底、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） ---------- */
  stop(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of WSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.hr=null;this._tx(.045);clearTimeout(this.tw);clearTimeout(this.th)}
  /* ---------- 全静：铁链的低鸣、心跳、棘轮、炉火、回音，.045 秒全部收到零，直到下一个声音 ---------- */
  hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}  // 喇叭很慢的时候，崩、砸会比静还早叫：那就不要把它切掉
    this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of WSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
    const f=()=>{if(this.wk!==id||!this.on||this.hid)return bye();let c=this.c;const p=performance.now(),mv=c.currentTime!==T,run=c.state==='running';if(run&&mv){z=0;bye();if(this.want&&!this.as&&!this.qt)this._am()}
      else if(!run){z=0;if(c.state!=='closed')up(c)}else if(p-P>40&&++z>2){z=0;sk++;c.suspend().then(()=>up(c)).catch(()=>{})}
      if(!(run&&mv)&&(c.state==='closed'||p-t0>480&&(!run||sk))){if(!c1){c1=this._ctx();if(c1)up(c1)}else if(c1.state==='running'&&c1.currentTime>0){this._new(c1);c1=null;c=this.c;if(this.want)this._am()}else up(c1)}
      T=this.c.currentTime;P=p;if(p-t0<(c1?3000:1100))setTimeout(f,c1?50:100);else bye()};f()}
  /* ---------- 工具箱。一个个取样算，每台手机出来的都一样 ---------- */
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
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 往前看三毫秒的限幅：太高的尖提早慢慢压下来，不会破，也不会糊 */
    lim=function*(d,th,rel=.07){const H=32,n=d[0].length,m=Math.ceil(n/H),P=new Float32Array(m+4),la=max(1,round(.003*SR/H));for(let b=0;b<m;b++){let p=0;for(const c of d)for(let i=b*H,e=min(n,i+H);i<e;i++){const v=c[i]<0?-c[i]:c[i];if(v>p)p=v}P[b]=p>th?th/p:1;if((b&255)===255)yield}
      const g=new Float32Array(m+1),q=1-exp(-H/SR/rel);let y=1;for(let b=0;b<m;b++){let t=1;for(let j=0;j<=la;j++){const v=P[b+j];if(b+j<m&&v<t)t=v}y=t<y?t:y+(t-y)*q;g[b]=y}g[m]=y;yield;for(let b=m-1;b>=0;b--)for(let j=1;j<la&&b-j>=0;j++){const v=g[b]+(1-g[b])*j/la;if(g[b-j]>v)g[b-j]=v}yield;
      for(const c of d)for(let b=0;b<m;b++){const a=g[b],z=(g[b+1]-a)/H;for(let i=b*H,e=min(n,i+H),j=0;i<e;i++,j++)c[i]*=a+z*j;if((b&255)===255)yield}return d},
    /* 并排的几个版本各自收尾 */
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
    /* 一段里并排算几个版本：f(d, 第几秒开始, 第几个) */
    ev=function*(K,ch,fd,q,f){const[N,L]=WSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
    return{SR,rn,U,buf,flt,mode,bank,burst,nw,skin,stick,sub,lvl,norm,lim,end,cut,ev,thud,seg,put,roam,hall,add}}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 一片铁、一片金：薄薄弯弯的，共振又多又密，不成倍数；碰在哪里，响的就不一样。f 最低那个音，T 几秒散完，h 多硬 */
  static pian(k,f,n=12){const U=k.U,Y=k.SR*.43;return Array.from({length:n},(_,i)=>[f*(1+.33*(i+U(-.35,.35))),U(.5,1)/Math.pow(1+i*.5,.35)]).filter(m=>m[0]<Y)}
  static jia(k,d,t,M,g,T,p=0,h=1){if(!M.length)M=WSnd.pian(k,M);const U=k.U;k.nw(d,t,.00005/h,g*1.3,{p});k.burst(d,t,.006,U(4500,7500)*h,3200*h,.6,g*1.6,{a:.00005,p});for(const[f,a]of M)k.mode(d,t,f,g*a*U(.1,1)*.42,T*.5*Math.pow(M[0][0]/f,.45)*U(.7,1.2),{a:.0001,p,c:U(0,1)<.5})}
  /* 撞下去的那一刻：几道冲击波、几十公斤的重量、最低的一层 */
  static*zhuang(k,d,t,g,r,T,lo){const U=k.U;for(const[u,w,a]of[[0,.0009,1.7],[.0013,.0004,1.3],[.0037,.0012,1.1],[.0076,.0014,.8]])k.nw(d,t+u,w,a*g,{p:U(-.15,.15)});k.thud(d,t,1.6*g,r,T);k.burst(d,t,.13,640,240,.6,1.1*g,{a:.0008});yield;if(lo)yield*k.sub(d,t,.7,40*r+6,64,.04,2,.14,.0015,lo*g)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*WSnd.fin(k,d,fd,q,th)}
  /* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…]，两个音中间气不断，短的音才吹得响；q 这个人的音准，bd 滑音多慢 */
  static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[1080,2,1],[1720,3,.7],[2650,2.6,1.1],[3650,3,.8],[5600,2.2,.35]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=a*(u<0?0:u>D?max(0,1-(u-D)/.05)*.7:min(1,.7+u/.02))*(1+.3*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
      e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
  /* 两片铜钹：碰上去会抖着再碰几下，高音糊成一片「锵」。T 几秒散完，f 低的那一头，n 几个音 */
  static*bo(k,d,t,T,f=430,n=220,g=.6,hs=1){const U=k.U,M=[];for(let i=0;i<n;i++){const F=f*Math.pow(13500/f,(i+U(0,1))/n),h=F/1000;M.push([F,g*U(.25,1)*.16*(h<1?.55+.45*h:1)/(1+Math.pow(h/7,3)*.6),T*U(.6,1.3)/(1+Math.pow(h/5,1.4)*.8),.0006+.004*U(0,1)*Math.min(1,h/3),U(-.7,.7),U(6,40),U(.1,.55)])}
    yield*k.bank(d,t,M,.012,.05,.02,.2);for(const p of[-.4,.4]){k.burst(d,t,T*.42,U(5700,6300),4200,.35,1.4*hs,{a:.003,p});yield}for(const[u,a]of[[0,1],[U(.004,.008),.7],[U(.011,.019),.5],[U(.024,.04),.34]]){k.nw(d,t+u,.00005,g*a);k.burst(d,t+u,.03,5600,3800,.45,1.3*g*a,{a:.0002});k.burst(d,t+u,.014,1800,1100,.7,g*a)}yield}
  /* 风：几股气流，各自忽大忽小、忽高忽低 */
  static*qi(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu]of B){const X=k.flt(),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn())*a;if((i&1023)===1023)yield}}return d}
  /* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大]…]，e(x) 大小，p 左右 */
  static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g]of B){const F=k.flt(),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
  /* 铁轴、铁链：黏住、滑开、又黏住。J=[[第几秒, 几秒, 从一秒几格, 到一秒几格]…] 每滑一下自己往上或往下「吱——」，B 共振，g 多大，j 多不整齐 */
  static*zhou(k,d,t,T,J,B,g,o={}){const{sin,pow,exp}=Math,w=k.roam(9),w2=k.roam(40);yield*k.stick(d,t,T,x=>{const u=x*T;for(const[a,b,f0,f1]of J)if(u>=a&&u<a+b)return f0*pow(f1/f0,pow((u-a)/b,.8))*exp(.1*w()+.07*w2());return 20},x=>{const u=x*T;for(const[a,b]of J)if(u>=a&&u<a+b)return g*pow(Math.max(0,sin(3.1416*pow((u-a)/b,.6))),.7);return 0},B,{j:.4,...o})}
  /* 厚铁、厚铜的共振：越高越窄越小 */
  static zuo(k,n,f0,f1,q=9){const U=k.U;return Array.from({length:n},(_,i)=>[f0*Math.pow(f1/f0,(i+U(.2,.8))/n),q*U(.7,1.4),U(.5,1.2)*Math.pow(1-i/n*.75,1.2)])}
  /* 首尾接成一圈，听不到接口：只留 D 秒 */
  static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0),N=D*SR|0;for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=d.map(c=>{const r=c.slice(0,N);for(let i=N;i<c.length;i++)r[i-N]+=c[i];return r});yield;return yield*k.lvl(o,0,N,0,.9,1.2)}
  /* 一块铁被连着碰好几下：共振是同一组，每碰一下再推它一把；每次碰的地方不一样，所以每个音推得多大也不一样。C=[[第几秒, 多重]…]，M=[[赫兹, 多大, 几秒散完]…] */
  static*qiao(k,d,t,C,M){const{min,exp,cos,sin}=Math,SR=k.SR,U=k.U,A=d[0],B=d[1]||A,N=A.length;let z=0;for(const[f,a,T]of M){if(f>SR*.45)continue;const p=U(-.55,.55),gl=a*min(1,1-p),gr=d[1]?a*min(1,1+p):0,w=6.28318*f/SR,r=exp(-6.9/(T*SR)),c=cos(w)*r,s=sin(w)*r;let i=(t+C[0][0])*SR|0,x=0,y=0;const i0=i;for(let j=0;j<C.length;j++){x+=C[j][1]*U(.35,1)*(j&&U(0,1)<.5?-1:1);const e=min(N,j<C.length-1?(t+C[j+1][0])*SR|0:i+T*1.1*SR|0);for(;i<e;i++){const q=c*x-s*y;y=s*x+c*y;x=q;A[i]+=y*gl;B[i]+=y*gr}}if((z+=i-i0)>6e4){z=0;yield}}}
  /* 很厚的铁撞在一起「铛」：差一点点先后碰到，又重，所以碰完还要抖好几下，越来越轻；一百多个音挤在一起，没有哪一个特别清楚（有的话就变成钢琴了）。r 高低，n 几个音，hd 多亮，C 碰几下 */
  static CT=[[0,1],[.0021,.7],[.0049,.8],[.0092,.5],[.0151,.6],[.0237,.45],[.0301,.5],[.0414,.4],[.0493,.35],[.0632,.32],[.0791,.26],[.0923,.2],[.115,.14]];
  static*dang(k,d,t,g,r,T,{n=120,f0=260,fc=1200,w=1.75,hd=1,C=WSnd.CT}={}){const U=k.U,{pow,exp,log2,min}=Math,M=[];for(let i=0;i<n;i++){const f=f0*r*pow(24,(i+U(0,1))/n),q=log2(f/fc/r)/w;M.push([f,g*U(.56,1)*.3*exp(-q*q*.5),T*U(.5,1.4)*min(1,pow(f/900,.3))/(1+pow(f/3800,1.2))])}yield*WSnd.qiao(k,d,t,C,M);for(const[u,b]of C){const p=U(-.3,.3);k.nw(d,t+u,.00006,2*g*b*hd,{p});k.burst(d,t+u,.007,6000*hd,3400*hd,.6,1.6*g*b*hd,{a:.00005,p});k.burst(d,t+u,.03,2500,1200,.55,1.4*g*b,{a:.0002,p});yield}}
  /* 铁链哗啦啦：一节碰一节，每一节响的都不一样。R(x) 一秒碰几下，A(x) 多大，f 最低那个音，P(x) 左右 */
  static*lian(k,d,t,T,R,A,f,P=()=>0,n=6){const U=k.U,{pow,max,min}=Math,M=Array.from({length:9},()=>{const r=U(.78,1.5);return[1,1.47,2.19,2.83,3.71,4.9,6.2].slice(0,n).map(x=>[f*r*x*U(.96,1.04),U(.35,1)/(1+x*.12),.05*U(.5,1.5)/pow(x,.4)])}),e=d[0].length/k.SR-.02;let u=0,j=0;while(u<T&&t+u<e){const x=u/T,a=A(x)*U(.35,1),p=max(-.95,min(.95,P(x)+U(-.3,.3)));k.nw(d,t+u,.00004,.7*a,{p});k.burst(d,t+u,.004,U(4500,8000),3400,.8,.8*a,{a:.00005,p});for(const[h,g,q]of M[U(0,8.99)|0])k.mode(d,t+u,h,g*a*.4*U(.3,1),q,{a:.0001,p,c:U(0,1)<.5});u+=U(.3,1.7)/max(4,R(x));if(++j%5===0)yield}}
  /* 石头裂开：又干又脆，没有尾音。T 秒里裂 n 下 */
  static*lie(k,d,t,T,n,g,f=1500){const U=k.U,{pow}=Math;for(let i=0;i<n;i++){const x=(i+U(0,1))/n,u=t+T*pow(x,1.7),a=g*(1-.75*x)*U(.3,1),p=U(-.7,.7);k.nw(d,u,U(.00005,.0002),a,{p});k.burst(d,u,U(.006,.022),f*U(.6,2.4),f*.5,.7,1.3*a,{a:.00008,p});k.burst(d,u,U(.02,.05),U(260,620),220,.9,.8*a,{a:.0004,p});if(i%3===2)yield}}
  /* 一块翡翠板的共振：往两个方向弯，音不成倍数；越高散得越快。f 最低那个音，n 几个，T 最低那个几秒散完。回传 [[几赫, 多大, 几秒]…] */
  static ban(k,f,n=14,T=.2){const U=k.U,r=U(.42,.9),L=[];for(let a=0;a<8;a++)for(let b=0;b<8;b++)if(a+b>1)L.push(a*a+b*b*r+a*b*.6);L.sort((a,b)=>a-b);const Y=k.SR*.44;return L.slice(0,n).map((v,i)=>{const h=f*v/L[0]*U(.97,1.03);return[h,U(.35,1)/Math.pow(1+i,.18),T*Math.pow(f/h,.55)*U(.6,1.3)]}).filter(m=>m[0]<Y)}
  /* 碰一下翡翠：硬，所以那一下又短又尖；同一块碰在哪里，响的不一样。g 多大，h 多硬，p 左右 */
  static peng(k,d,t,M,g,p=0,h=1){const U=k.U;k.nw(d,t,.00003/h,g*1.1,{p});k.burst(d,t,.0035,U(6000,9500)*h,5200*h,.7,g*1.2,{a:.00003,p});for(const[f,a,T]of M)k.mode(d,t,f,g*a*U(.15,1)*.4,T,{a:.00006,p,c:U(0,1)<.5})}
  /* 一块碎片掉下来，在石头上弹 n 下，越弹越快、越轻；每一下都是边边角角连着碰两三次，不会像铃声 */
  static*sui(k,d,t,f,g,T,p,n,dt,N=7){const U=k.U,e=d[0].length/k.SR-.04,M=WSnd.ban(k,f,N,T);for(let i=0;i<n&&t<e;i++){let u=t;for(let j=U(1.4,4)|0;j--;){WSnd.peng(k,d,u,M,g*(u===t?1:U(.25,.8)),p);u+=U(.002,.012)}k.burst(d,t,.01,U(900,1900),700,.8,g*.5,{a:.0003,p});t+=dt;dt*=U(.5,.85);g*=U(.4,.7);yield}}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 炼炉房：石墙、铁梁，声音一道一道弹回来 */
    *ir(k){const sr=k.SR,T=1.9,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3000/sr),p=1-exp(-6.28*220/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*4.3)+a*.7*exp(-t*3.8)+(x-b)*.4*exp(-t*12))*(1-exp(-t/.05))*.55;if((i&4095)===0)yield}
        for(let j=0;j<9;j++){const i0=(.012+.019*j+.0035*j*j+k.U(0,.009))*sr|0,w=sr*.0004*(1+j*.5);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(.7-.05*j);c[i0+i]+=y*exp(-i/w)*2.1/(1+j*.35)}}for(let i=0,m=sr*.4|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* ---------- 炭火：很低的「呼呼」垫在底下；木炭一小簇一小簇地「噼、啪」，大小差很多，偶尔爆一颗大的 ---------- */
    *wa(k){const U=k.U,D=7.1,d=yield*WSnd.qi(k,7.7,[[90,.7,.8,.25,2.5],[190,.8,.8,.3,6],[430,.8,.45,.35,9],[1400,.7,.07,.4,13]],.7),o=yield*WSnd.quan(k,d,D);for(const c of o){for(let i=0;i<c.length;i++)c[i]*=.2;yield}for(let i=0;i<160;i++){const big=U(0,1)<.16,n=big?U(3,8)|0:U(1,7)|0,p=U(-.7,.7);let t=U(0,D-.6);for(let j=0;j<n&&t<D-.05;j++){const a=big&&!j?1:.06+.5*pow(U(0,1),2.6),f=U(900,5200);k.nw(o,t,U(.00004,.00022),a,{p});k.burst(o,t,U(.0015,.008),f,f*.7,1.1,a*.9,{a:.00005,p});if(a>.3)k.burst(o,t,.022,700,380,.8,.7*a,{a:.0003,p});t+=U(.004,.06)*(1+j*.2)}if(i%6===5)yield}return yield*k.norm(o,.9)},
    /* ---------- 风箱：皮子慢慢压下去，风「呼——」地吹进炭里，火跟着旺；活门「嗒」一声，再慢慢吸回来 ---------- */
    *wb(k){const U=k.U,D=7.6,d=k.buf(D,2);for(const c of[0,1]){const t=.05+c*3.8,r=U(.94,1.06),w=k.roam(8);for(const p of[-.25,.25])yield*WSnd.feng(k,d,t,1.65,[[150*r,230*r,1,1],[420*r,640*r,1.2,.8],[1100*r,1600*r,1,.28],[2600,3600,.8,.08]],x=>pow(sin(3.1415*pow(x,.75)),1.4)*exp(.25*w()),p);
      for(let i=0;i<14;i++){const u=t+.35+1.2*U(0,1),a=.05+.22*pow(U(0,1),2),p=U(-.6,.6);k.nw(d,u,.0001,a,{p});k.burst(d,u,U(.002,.007),U(1800,5200),1500,.9,a,{a:.00006,p})}yield;for(const[u,g]of[[1.74,.34],[1.765,.16]]){k.burst(d,t+u,.02,900,480,.8,g,{a:.0006});k.burst(d,t+u,.07,240,150,.8,1.1*g,{k:'l',a:.002})}
      yield*k.stick(d,t+1.85,.9,x=>34+22*sin(3.1415*x),x=>.1*pow(sin(3.1415*x),1.5),WSnd.zuo(k,7,260,1500,8),{j:.5});for(const p of[-.2,.2])yield*WSnd.feng(k,d,t+1.8,1.6,[[130*r,100*r,1,.55],[360*r,270*r,1.2,.35],[900,700,1,.08]],x=>pow(sin(3.1415*pow(x,.9)),1.6)*exp(.25*w()),p)}return yield*k.norm(d,.9)},
    /* 按钮：小铁件碰一下石头，又短又轻 */
    *tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){const M=[],C=[[0,1],[U(.002,.004),.35]];for(let i=0;i<46;i++){const f=620*pow(9,(i+U(0,1))/46);M.push([f,U(.4,1)*.3/(1+pow(f/2600,2)),.04*U(.6,1.4)*pow(620/f,.3)])}yield*WSnd.qiao(k,d,t,C,M);k.nw(d,t,.00012,.5);k.burst(d,t,.006,3000,1900,.8,.7,{a:.0002});k.burst(d,t,.018,900,560,.9,.5,{a:.0006})})},
    /* ---------- 抽谁先：小锤子敲在冷的铁上，弹一下；抽中，大铁砧「当」 ---------- */
    *tt(k){const U=k.U;return yield*k.ev('tt',1,.03,1.5,function*(d,t){const M=[],C=[[0,1],[U(.0016,.0026),.5],[U(.006,.011),.4],[U(.016,.022),.2]];for(let i=0;i<80;i++){const f=900*pow(9,(i+U(0,1))/80);M.push([f,U(.5,1)*.3/(1+pow(f/5600,2)),.05*U(.6,1.4)*pow(900/f,.25)])}yield*WSnd.qiao(k,d,t,C,M);for(const[u,a]of C){k.nw(d,t+u,.00005,1.2*a);k.burst(d,t+u,.004,6200,4200,.7,1.2*a,{a:.00005});k.burst(d,t+u,.012,2400,1500,.8,.9*a,{a:.0002})}k.thud(d,t,.18,2,.03);yield*k.lvl(d,0,d[0].length,0,.95);yield*k.lim(d,.35,.02)})},
    *dw(k){const U=k.U,d=k.buf(1.2,2);yield*WSnd.dang(k,d,.003,1.4,1,.4,{n:130,f0:520,fc:2300,w:1.6,hd:1.1,C:[[0,1],[.0023,.6],[.0061,.5],[.0127,.35],[.021,.25],[.075,.22],[.0794,.12]]});k.thud(d,.003,.45,1.3,.07);k.burst(d,.003,.04,900,500,.8,1,{a:.0006});return yield*k.end(d,.3,1.4)},
    /* 换画面：厚布一甩，几节链子跟着响 */
    *sw(k){const d=k.buf(.6,2);yield*WSnd.feng(k,d,0,.5,[[300,1500,.8,.5],[900,3600,.8,.45],[2400,6500,.9,.2]],x=>pow(sin(3.1415*pow(x,.62)),1.5));for(let i=0;i<40;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,5200),2400,2,k.U(.08,.3)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%20===19)yield}yield*WSnd.lian(k,d,.05,.4,x=>50*sin(3.1415*x)+6,x=>.08*sin(3.1415*x),1100,x=>x*1.2-.6);return yield*k.end(d,.06)},
    /* 题目的牌子：厚木板，四角包铁，放下来「笃」，吊着的铁环碰两下 */
    *cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.6,function*(d,t){for(const[u,g]of[[0,1],[U(.06,.08),.3]]){k.thud(d,t+u,.7*g,1.15,.08);k.nw(d,t+u,.0004,.6*g);k.burst(d,t+u,.012,1900,1000,.7,.7*g,{a:.0004});k.burst(d,t+u,.05,640,340,.7,1.1*g,{a:.001});for(const[f,a,T]of[[205,.9,.12],[274,.7,.11],[338,1.1,.11],[431,.8,.09],[529,1,.085],[668,.7,.07],[806,.8,.065],[1010,.5,.05],[1290,.5,.042],[1720,.3,.03]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{gl:.05,gt:.008,a:.0005,c:U(0,1)<.5});yield}
      yield*WSnd.lian(k,d,t+.006,.2,x=>60*(1-x)+8,x=>.32*pow(1-x,1.2),1500)})},
    /* ---------- 名牌落下来：金座子插进石砧「咚」，整块翡翠板「叮——」地亮一下，金框轻轻抖 ---------- */
    *dp(k){const U=k.U;return yield*k.ev('dp',2,.35,1.5,function*(d,t,s){const r=[1,1.04][s];yield*WSnd.zhuang(k,d,t,.6,.95,.16,.5);k.burst(d,t,.02,1700,800,.7,1.1,{a:.0002});k.burst(d,t+.001,.05,700,380,.8,1.3,{a:.0008});yield;for(const[x,a,T]of[[1,.7,.6],[1.004,.4,.55],[1.34,.3,.42],[1.87,.42,.5],[2.12,.24,.36],[2.71,.5,.42],[3.18,.24,.3],[3.64,.36,.32],[4.9,.3,.24],[6.3,.22,.17],[8.1,.16,.12]])k.mode(d,t+.002,1318*r*x*U(.998,1.002),a*.5,T,{a:.0006,p:U(-.3,.3),c:U(0,1)<.5});
      k.nw(d,t+.002,.00006,.6);k.burst(d,t+.002,.005,6000,4200,.7,.7,{a:.0001});yield;for(let i=0;i<30;i++){const f=900*pow(9,(i+U(0,1))/30);k.mode(d,t+.002,f,U(.05,.2),U(.03,.1)*pow(900/f,.3),{a:.0002,p:U(-.5,.5),c:i&1})}yield;for(let i=0;i<7;i++)WSnd.jia(k,d,t+.012+.1*pow(i/7,1.3)+U(0,.008),WSnd.pian(k,U(1900,3300),7),.2*pow(.74,i),.06,U(-.5,.5));yield;k.thud(d,t+.16,.22,1.3,.07);k.burst(d,t+.16,.03,900,480,.8,.4,{a:.0008});WSnd.peng(k,d,t+.16,WSnd.ban(k,1318*r,9,.3),.16)})},
    /* ---------- 铁闸：厚厚的铁栓「喀」地弹开（先松、再撞到底），链子一节一节吃住重量，铁梁「嘎」地沉一下 ---------- */
    *gt(k){const U=k.U;return yield*k.ev('gt',2,.2,1.9,function*(d,t,s){yield*WSnd.dang(k,d,t,1.6,[1,.95][s],.3,{n:120,f0:300,fc:1300,w:1.7,C:[[0,1],[.0031,.5],[.0118,.75],[.0165,.35],[.031,.4],[.052,.2]]});k.thud(d,t,.8,1.15,.08);k.thud(d,t+.0118,.5,1.3,.06);yield;yield*WSnd.lian(k,d,t+.05,.3,x=>130*(1-.7*x),x=>.5*(1-.7*x),1500);
      yield*WSnd.zhou(k,d,t+.1,.55,[[.02,.2,95,170],[.28,.24,150,105]],WSnd.zuo(k,14,170,2600,8),3,{p:.1,j:.25});k.thud(d,t+.14,.35,.9,.1);k.burst(d,t+.14,.1,300,180,.8,.7,{a:.003});yield;yield*k.lvl(d,0,d[0].length,0,.95);yield*k.lim(d,.5,.05)})},
    /* ---------- 棘轮：铁爪从一个齿滑下来「擦」一下，「喀」地卡进下一个，抖两下 ---------- */
    *rt(k){const U=k.U;return yield*k.ev('rt',1,.03,1.8,function*(d,t){const M=[],C=[[0,1],[.0023,.55],[.0061,.6],[.0118,.3],[.0205,.22]].map(([u,a])=>[u+.006,a*U(.8,1.2)]);for(let i=0;i<90;i++){const f=500*pow(13,(i+U(0,1))/90);M.push([f,U(.5,1)*.34/(1+pow(f/5200,2)),.06*U(.6,1.4)*pow(500/f,.25)])}k.burst(d,t,.006,3200,4600,1.2,.16,{a:.005});yield*WSnd.qiao(k,d,t,C,M);for(const[u,a]of C){k.nw(d,t+u,.00005,1.3*a);k.burst(d,t+u,.004,6500,4200,.6,1.4*a,{a:.00004});k.burst(d,t+u,.014,2600,1500,.7,1.2*a,{a:.0001})}k.thud(d,t+.006,.5,1.7,.035);yield*k.lvl(d,0,d[0].length,0,.95);yield*k.lim(d,.3,.02)})},
    /* ---------- 铁链绷紧：低低的鸣。铁梁和铁链的共振不成倍数（成倍数就变成喇叭了），每个音自己忽大忽小；一节一节互相磨，「嘎嘎」地；转圈放，越绷越高 ---------- */
    *tn(k){const U=k.U,SR=k.SR,D=3.7,d=k.buf(D+.45,2);for(let m=0;m<26;m++){const f=62*pow(m*.55+1,1.62)*U(.96,1.04);if(f>4200)break;const g=pow(f/120,-.35)*U(.5,1),p=U(-.6,.6);for(const c of[0,1]){const F=k.flt(),w=k.roam(3),G=g*min(1,c?1+p:1-p)*.62*sqrt(SR/2/(1.57*f/18)),x=d[c];F.set(f,18);let a=0,A=0;for(let i=0;i<x.length;i++){if(i%24===0)A=G*exp(.9*w());a+=(A-a)*.02;x[i]+=F.bp(k.rn())*a;if((i&4095)===4095)yield}yield}}
      yield*k.stick(d,0,D+.44,x=>22+7*sin(18.85*x)+4*sin(43.98*x),()=>1.8,WSnd.zuo(k,12,170,2600,10),{j:.5,p:.1});return yield*WSnd.quan(k,d,D)},
    /* 铁梁、铁环吃力：「吱……嘎……」，偶尔一节链子滑一下「嗒」；转圈放 */
    *ts(k){const U=k.U,D=4.3,d=k.buf(D+.4,2);let t=.02;while(t<D-.05){const L=U(.12,.42),a=U(120,300),b=a*U(.7,1.7);yield*WSnd.zhou(k,d,t,L+.02,[[0,L,a,b]],WSnd.zuo(k,14,U(240,420),U(2600,4300),9),U(2.5,6),{p:U(-.5,.5),j:.16});if(U(0,1)<.6)yield*WSnd.lian(k,d,t+L*U(.3,1),.05,()=>70,()=>.5*U(.4,1),1500);t+=L*U(.7,1.15)+U(0,.12)}return yield*WSnd.quan(k,d,D)},
    /* ---------- 金链飞出去：「唰」一把链节甩开，爪子「铛」地扣住铜环，链子一下拉直，再哗啦几下停住 ---------- */
    *ln(k){const U=k.U,SR=k.SR,H=WSnd.HIT.chain-.004;return yield*k.ev('ln',2,.25,1.5,function*(d,t,s){const r=[1,1.1225][s],e=k.buf(.85,2);yield*WSnd.feng(k,d,t,H+.02,[[900,2600,.9,.5],[2600,6200,.8,.35]],x=>pow(x,1.3)*min(1,(1-x)*6));yield*WSnd.lian(k,d,t,H,x=>240+200*x,x=>.22+.36*x,2100,x=>(s?1:-1)*(.8-.8*x));
      yield*WSnd.dang(k,e,0,2.2,r,.4,{n:140,f0:400,fc:1500,w:1.75,hd:1.1});for(const[f,a,T]of[[196,.9,.2],[294,1.1,.22],[440,1,.2]])k.burst(e,.001,T,f*r,f*r*.94,4.2,a,{a:.0015});k.burst(e,0,.05,2300,900,.55,1.4,{a:.0002});yield;yield*k.sub(e,0,.3,84*r,60,.03,1.6,.06,.0015,.35);yield*k.lvl(e,0,e[0].length,.2*SR|0,.95);yield*k.lim(e,.42,.05);yield*k.lvl(e,0,e[0].length,.2*SR|0,1,1.6);yield*k.add(d,e,t+H,1);
      yield*WSnd.lian(k,d,t+H+.03,.5,x=>110*pow(1-x,1.4)+12,x=>.34*pow(1-x,1.3),1800)})},
    /* ---------- 第三条：从头顶直直下来「唰——铛！」，几百斤的金锤被扯停在半空，铁梁「嘎、嘎」晃两下，三条链子一起哗啦 ---------- */
    *lk(k){const U=k.U,SR=k.SR,H=WSnd.HIT.lock-.004,d=k.buf(2.3,2),e=k.buf(1.4,2);yield*WSnd.feng(k,d,0,H+.02,[[500,1900,.9,.6],[2200,6500,.8,.4]],x=>pow(x,1.2)*min(1,(1-x)*6));yield*WSnd.lian(k,d,0,H,x=>380+200*x,x=>.4+.6*x,1700,x=>.6*sin(9*x));
      yield*WSnd.zhuang(k,e,0,.7,.72,.26,0);for(const[f,a,T]of[[176,1.3,.42],[262,2,.4],[370,2.4,.36],[523,2.2,.3],[740,1.7,.24]])for(const p of[-.35,.35]){k.burst(e,.001,T*U(.9,1.1),f*U(.97,1.03),f*.95,4.2,a*.75,{a:.0012,p});yield}yield*WSnd.dang(k,e,0,3.2,1,.62,{n:120,f0:320,fc:1450,w:1.7,hd:1.05});k.burst(e,0,.07,2500,800,.5,1.7,{a:.0002});yield;yield*k.lvl(e,0,e[0].length,.3*SR|0,.95);yield*k.lim(e,.3,.05);yield*k.lvl(e,0,e[0].length,.3*SR|0,.8,2.2);
      {const b=k.buf(.9,2);yield*k.skin(b,0,64,.2,.7,.9,560,{b:2});yield*k.sub(b,0,.6,50,50,.05,1.8,.1,.002,.5);yield*k.lvl(b,0,b[0].length,.3*SR|0,.95);yield*k.lim(b,.45,.1);yield*k.lvl(b,0,b[0].length,.3*SR|0,.7,1.8);yield*k.add(e,b,0,1);yield*k.lim(e,.85,.03);yield*k.lvl(e,0,e[0].length,.3*SR|0,1,1.2)}yield*k.add(d,e,H,1);
      yield*WSnd.zhou(k,d,H+.14,.8,[[.02,.24,170,92],[.4,.22,120,80]],WSnd.zuo(k,16,160,2600,8),1.5,{p:-.1,j:.3});yield*WSnd.lian(k,d,H+.05,1,x=>70*pow(1-x,1.2)*(.4+abs(cos(6.5*x)))+8,x=>.3*pow(1-x,1.3),1500);return yield*WSnd.dian(k,d,.24,1.1,.5,1.4,.62)},
    /* ---------- 链子崩断：先「咔」地裂开一条缝，整节断掉「崩！」，绷着的力气一下子放掉；两截甩开，哗啦打在柱子上 ---------- */
    *sp(k){const U=k.U,SR=k.SR,H=WSnd.HIT.snap-.004;return yield*k.ev('sp',2,.3,1.4,function*(d,t,s){const r=[1,.93][s],q=s?1:-1,e=k.buf(.7,2);for(const[u,g]of[[0,.3],[.006,.45],[.011,.35]]){k.nw(d,t+u,.00005,g);k.burst(d,t+u,.005,5200,3000,.7,g,{a:.00005})}for(const[u,g]of[[0,1],[.0009,.8],[.0028,.7],[.0061,.5],[.0105,.4]]){k.nw(e,u,.00004,3*g);k.nw(e,u,.0002,2*g);k.burst(e,u,.008,7500,4200,.55,2*g,{a:.00004});k.burst(e,u,.03,3000,1500,.5,2.2*g,{a:.0001})}yield;
      yield*WSnd.dang(k,e,0,1.4,r,.2,{n:60,f0:620,fc:2000,hd:1.2,C:[[0,1],[.004,.5]]});for(const[f,g,a,T]of[[420,190,2.6,.16],[640,300,2.2,.13],[980,520,1.6,.1]])for(const p of[-.3,.3])k.burst(e,0,T,f*r,g*r,2.2,a,{a:.0004,p});yield;yield*k.sub(e,0,.35,96*r,190,.02,2,.045,.0006,.8);k.thud(e,0,1.1,1.25,.08);yield*k.lvl(e,0,e[0].length,.15*SR|0,.95);yield*k.lim(e,.26,.05);yield*k.lvl(e,0,e[0].length,.15*SR|0,1,3);yield*k.add(d,e,t+H,1);
      yield*WSnd.feng(k,d,t+H+.01,.22,[[2400,700,.8,.5],[900,300,.9,.4]],x=>pow(1-x,1.2)*min(1,x*9));yield*WSnd.lian(k,d,t+H+.02,.7,x=>190*pow(1-x,1.5)+10,x=>.6*pow(1-x,1.4),1500,x=>q*min(.9,x*2));for(const[u,g]of[[.24,.42],[.252,.24],[.41,.25]]){WSnd.jia(k,d,t+H+u,WSnd.pian(k,U(620,900),16),g,.16,q*.6,.8);k.thud(d,t+H+u,.3*g,1.4,.06,q*.5)}})},
    /* ---------- 砸：全场最重。锤子带着风下来；几百斤的铁砸在石头上，石砧从中间裂开，地都跟着跳；翡翠名牌炸成碎片，先飞起来，再一片一片掉在石头上 ---------- */
    *sm(k){const U=k.U,SR=k.SR,H=WSnd.HIT.smash-.004,d=k.buf(3.5,2),e=k.buf(1.9,2);yield*WSnd.zhuang(k,e,0,1.3,.6,.34,0);for(const[f,a,T]of[[132,1.6,.5],[188,2.4,.5],[262,3.2,.46],[372,3.4,.4],[530,3,.34],[760,2.3,.26],[1100,1.5,.18]])for(const p of[-.4,.4]){k.burst(e,.001,T*U(.9,1.1),f*U(.96,1.04),f*.93,3.4,a*.8,{a:.001,p});yield}
      yield*WSnd.dang(k,e,0,2.6,.62,.42,{n:110,f0:250,fc:1100,hd:.85});k.burst(e,0,.12,1900,520,.5,2.4,{a:.0002});k.burst(e,0,.05,5200,1900,.5,2,{a:.00008});yield;yield*WSnd.lie(k,e,.0005,.3,34,1.6);yield*k.lvl(e,0,e[0].length,.4*SR|0,.95);yield*k.lim(e,.24,.06);yield*k.lvl(e,0,e[0].length,.4*SR|0,.95,2.8);
      {const b=k.buf(1.9,2);yield*k.skin(b,0,50,.16,1,1.5,560,{b:2.2});k.thud(b,0,1.6,.68,.26);yield;for(const p of[-.2,.2]){k.burst(b,0,.5,170,72,.8,3.6,{a:.002,p});yield;k.burst(b,0,.3,290,150,.8,1.8,{a:.002,p});yield}yield*k.sub(b,0,1.8,36,62,.06,2.2,.24,.002,.9);yield*k.lvl(b,0,b[0].length,.5*SR|0,.95);yield*k.lim(b,.4,.12);yield*k.lvl(b,0,b[0].length,.5*SR|0,.72,2.2);yield*k.add(e,b,0,1);yield*k.lim(e,.85,.03);yield*k.lvl(e,0,e[0].length,.4*SR|0,1,1.5)}
      yield*WSnd.feng(k,d,0,H+.015,[[180,900,.8,.35],[700,2600,.8,.2]],x=>pow(x,1.6)*min(1,(1-x)*8));yield*k.add(d,e,H,1);
      for(let i=0;i<260;i++){const x=(i+U(0,1))/260,u=H+.001+.34*pow(x,2),f=U(1500,7200),g=(.25+pow(U(0,1),3))*pow(1-x,.8)*.8,p=U(-.95,.95);k.nw(d,u,.00003,g*.8,{p});for(let j=0;j<3;j++)k.mode(d,u+U(0,.002),f*[1,1.71,2.63][j]*U(.94,1.06),g*U(.12,.5),U(.015,.08)*(1+x),{a:.0001,p,c:j&1});if(i%10===9)yield}
      /* 画面这时候放慢（到 .6 秒，再慢慢回到平常）：先是零零星星几片，一秒左右哗啦啦地落下来，越来越稀，最后几颗小的 */
      for(let i=0;i<54;i++){const x=(i+U(0,1))/54,u=H+(x<.16?.3+3.4*x:.84+1.9*pow((x-.16)/.84,1.35)),q=x<.16?.45:1.1-.85*x;yield*WSnd.sui(k,d,u,U(1500,5200)*(1-.15*x),(.1+.5*pow(U(0,1),2))*q,U(.012,.034),U(-.9,.9),U(1.6,4.4)|0,U(.05,.13),9)}for(let i=0;i<8;i++){const x=i/8;yield*WSnd.sui(k,d,H+.9+1.05*x+U(0,.12),U(640,1250),(.5-.3*x)*U(.7,1),U(.027,.052),U(-.7,.7),3,U(.09,.16),14)}yield*WSnd.lie(k,d,H+.35,1.5,18,.14,2100);for(const c of d){let z=0;for(let i=0;i<c.length;i++){const v=c[i];c[i]=(v+z)*.5;z=v;if((i&8191)===8191)yield}}return yield*WSnd.dian(k,d,.24,1.6,.8,3,.42)},
    /* ---------- 「砸了！」：一面破锣，手捂着，「哐～」：先涨满再闷下去，边上裂了一条缝，铜片互相打，嘎嘎地抖 ---------- */
    *mg(k){const U=k.U,SR=k.SR,d=k.buf(1.9,2),M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25)*.1,7.2/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+.045*pow(h,.95)*U(.75,1.3),U(-1,1)*min(.7,.12+h*.6),U(3,8)*(1+h*.6),U(.2,.6)])};for(const[f,a]of[[113,.85],[139,1],[157,.7],[175,.95],[202,.75],[225,1],[245,.65],[261,.95],[291,.75],[319,.8],[347,.7],[384,.8],[421,.65],[457,.7]])add(f,a*2.4);
      for(let i=0;i<34;i++)add(190+(i+U(0,1))*11,.9);for(let i=0;i<130;i++){const f=482*pow(14.3,(i+U(0,1))/130),q=Math.log2(f/2400)/1.1;add(f,2*(1-.3*exp((560-f/.86)/300))*(1+.5*exp(-q*q)))}yield*k.bank(d,.002,M,.06,.16,.03,.2);k.burst(d,.002,.07,520,260,.7,4.2,{a:.001});k.burst(d,.002,.02,1900,900,.7,2.2,{a:.0004});yield;
      for(const x of d){const F=k.flt();for(let i=0;i<x.length;i++){if((i&63)===0)F.set(9000*pow(.67,min(1,max(0,(i/SR-.12)/.5))),.7);x[i]=F.lp(x[i])*pow(1-min(1,max(0,(i/SR-.6)/1.25)),1.5);if((i&4095)===4095)yield}}yield*k.lvl(d,0,d[0].length,0,.9);yield*k.stick(d,.004,.95,()=>100,x=>.4*pow(1-x,1.2)*min(1,x*6),WSnd.zuo(k,13,700,4600,6),{j:.5});return yield*k.end(d,.2,1.5)},
    /* 唢呐：亮亮的一句，往上走，最后一个长音 */
    *sx(k){const L=[[0,.16,587.3,523],[.17,.15,784,587],[.34,.15,880,784],[.51,.32,987.8,880],[.85,.15,880,988],[1.02,.15,987.8,880],[1.19,1.15,1174.7,988,1.1,.35]],y=yield*WSnd.suo(k,2.5,L),d=k.buf(2.8,2);let m=1e-9;for(let i=0;i<y.length;i++){const a=abs(y[i]);if(a>m)m=a;if((i&8191)===8191)yield}k.put(d,y,.002,1,1/m,-.1,1);yield;k.put(d,y,.013,1,.5/m,.4,.6);yield;return yield*WSnd.dian(k,d,.24,1.3,.3,1.3,.68)},
    /* ---------- 锤子轻轻敲名牌「叩」：铁碰翡翠，底下的金座越来越松。第二下有一点晃，第三下歪着「吱」一声 ---------- */
    *tp(k){const U=k.U;return yield*k.ev('tp',2,.1,1.5,function*(d,t,s){const r=[1,.93,.84][s],n=4+4*s;for(const[u,g]of[[0,1],[.0031+.002*s,.4]]){k.nw(d,t+u,.0001,1.1*g);k.burst(d,t+u,.007,3200,1900,.8,1.1*g,{a:.0001});k.burst(d,t+u,.035,950,560,.8,1.2*g,{a:.0005});for(const[x,a,T]of[[1,1,.12],[1.58,.7,.09],[2.24,.65,.075],[2.92,.5,.06],[3.46,.4,.05],[4.6,.3,.035],[6.3,.2,.025]])k.mode(d,t+u,640*r*x*U(.985,1.015),a*g*.5,T,{a:.0002,p:U(-.25,.25)})}k.thud(d,t,.45,1.25,.07);yield;
      for(let i=0;i<n;i++)WSnd.jia(k,d,t+.03+(.06+.09*s)*pow((i+U(0,1))/n,.9),WSnd.pian(k,U(1500,2600),7),.16*(1+.6*s)*pow(.82,i),.05,U(-.4,.4));if(s)yield*WSnd.zhou(k,d,t+.06,.26+.06*s,[[0,.2+.06*s,[0,150,190][s],[0,240,120][s]]],WSnd.zuo(k,12,380,3600,9),[0,1.6,3.4][s],{p:.2,j:.16})})},
    /* ---------- 名牌倒下去：整块翡翠镶金板「哐」地拍在石头上，「啷啷啷」地晃几下，越晃越快，停住 ---------- */
    *fl(k){const U=k.U,d=k.buf(1.5,2),M=WSnd.ban(k,430,18,.32),N=WSnd.pian(k,980,16);let u=.004,h=.2,g=1,i=0;while(u<1.1&&g>.04){const p=i&1?.3:-.3;k.nw(d,u,.0002,1.2*g,{p});if(!i){yield*WSnd.zhuang(k,d,u,.5,1.15,.12,.3);yield}k.thud(d,u,.5*g,1.3,.07,p);k.burst(d,u,.02,1900,950,.7,1.2*g,{a:.0002,p});k.burst(d,u,.05,620,360,.8,g,{a:.0008,p});yield;WSnd.peng(k,d,u,M,1.1*g,p,.8);yield;WSnd.jia(k,d,u+.002,N,.7*g,.2,p,.8);yield;u+=h;h=max(.02,h*.62);g*=i?.8:.5;i++}return yield*WSnd.dian(k,d,.18,1,.4,1.5,.64)},
    /* 滑稽的低音：低音唢呐「叭哇～」一声，软软地滑到底 */
    *lo(k){const SR=k.SR,L=[[0,.3,155.6,140,1],[.3,.16,116.5,155,1],[.46,.2,82.4,116,.9]],y=yield*WSnd.suo(k,.8,L,1,.05),d=k.buf(1.1,2),X=k.flt(),W=k.seg([[0,0],[.09,1],[.3,.6],[.66,0]]);let m=1e-9;for(let i=0;i<y.length;i++){if((i&31)===0)X.set(380*pow(4.4,W(i/SR)),1.5);const v=X.bp(y[i])*1.5+y[i]*(.1+.16*W(i/SR));y[i]=v;m=max(m,abs(v));if((i&2047)===2047)yield}yield;k.put(d,y,.002,1,1/m,0,1);yield;return yield*WSnd.dian(k,d,.16,.9,.2,1.4,.66)},
    /* ---------- 过关的铜钟：钟口厚薄不匀，每个音都是差一点点的一对，慢慢地晃；最低那个音要一点时间才涨起来；钟槌是铁包的，头一下「当」 ---------- */
    *zc(k){const U=k.U,d=k.buf(3,2),M=[],t=.003;for(const[x,g,T,ri]of[[.5,.7,3.2,.05],[1,1,2.4,.004],[1.19,.85,1.8,.003],[1.5,.4,1.3,.003],[2,1.1,1.5,.002],[2.51,.5,.8,.001],[2.66,.45,.75,.001],[3.01,.5,.6,.001],[4.17,.55,.45,.001],[5.43,.45,.32,.001],[6.8,.35,.24,.001],[8.2,.28,.18,.001],[9.7,.2,.13,.001]])for(const[q,a,p]of[[1,.6,-.35],[1+U(.0028,.007),.55,.35]])M.push([659.3*x*q*U(.998,1.002),g*a*.3,T,ri,p,U(1,3),U(.05,.2)]);yield*k.bank(d,t,M,.004,.05);
      k.thud(d,t,.52,1.4,.06);k.burst(d,t,.03,900,480,.7,1.5,{a:.0008});k.burst(d,t,.012,3200,1900,.7,1.2,{a:.0002});k.nw(d,t,.0001,.9);yield;for(let i=0;i<90;i++){const f=700*pow(14,(i+U(0,1))/90);k.mode(d,t,f,U(.06,.3),U(.06,.3)*pow(700/f,.3),{a:.0003,p:U(-.5,.5),c:i&1});if(i%10===9)yield}return yield*k.end(d,1,1.3)},
    /* 一把金粉洒上去：很多很小很薄的金片互相碰，每碰一次都是自己的一堆音，又短又细，越飘越高、越来越稀 */
    *bz(k){const U=k.U,d=k.buf(1.7,2);for(let i=0;i<120;i++){const x=(i+U(0,1))/120,t=.004+1.2*pow(x,1.25),g=(.2+.8*pow(U(0,1),2))*min(1,x*8+.25)*pow(1-x,.8),f=U(3400,7600)*(1+.4*x);k.nw(d,t,.00003,g*.5,{p:U(-.8,.8)});WSnd.jia(k,d,t,WSnd.pian(k,f,6),g,.1*U(.5,1.6),U(-.85,.85),1.2);if(i%5===4)yield}return yield*k.end(d,.4,1.2)},
    /* ---------- 心：噗、通 ---------- */
    *hb(k){const U=k.U;return yield*k.ev('hb',1,.05,2,function*(d,t,s){const r=[1,1.25][s&1]*U(.95,1.05),q=[1,.72][s&1];k.burst(d,t,.16*q,170*r,70*r,.7,3.4,{k:'l',a:.018});k.burst(d,t+.001,.1*q,420*r,190*r,.6,3,{a:.012});k.burst(d,t+.002,.06*q,820*r,360*r,.55,1.4,{a:.009})})},
    /* 大鼓：牛皮绷在大木桶上 */
    *dg(k){const U=k.U;return yield*k.ev('dg',1,.15,2,function*(d,t,s){yield*k.skin(d,t,[72,68,76][s],[.14,.22,.1][s],1,1.6,640,{b:1.4});k.nw(d,t,.0014,.5);k.burst(d,t,.012,1900,1100,.7,.4,{a:.0005});k.burst(d,t,.04,900,450,.6,.5,{a:.001});k.burst(d,t,.45,300,140,.45,2,{a:.002})})},
    *dc(k){return yield*k.ev('dc',2,.3,1.2,function*(d,t,s){yield*WSnd.bo(k,d,t,[1.9,1.7][s],[430,455][s])})},
  }})();
}
// ===== 玩法：念一题，五秒内说出三样；每说一样，裁判按一下，一条金链锁住大金锤；锁不满三条，锤子砸碎名牌 =====
const KEY='wm1',NMIN=1,NMAX=10,TMAX=99;
const S={n:4,nm:[],snd:1,g:null,end:0,us:[],sn:0,bt:[],best:0,hm:0};   // us 出过的题目；bt 这一桌每个人当过几次舌头打结（sn 个人的时候记的）；best 一个人玩最多过几题
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
const roundsOf=n=>n===1?TMAX:n<=3?4:n<=6?3:2;      // 每个人答几题
const ANS=5,NEED=3,WIND=.6,DEAD=.35,GAP=.18;       // 几秒；要几样；按「开始」以后多久才开始算；一开始多久以内按的不算；两下之间最少隔多久
const rnd=(a,b)=>a+(b-a)*fair(10001)/10000;
// —— 一局：f 谁先，t 第几个轮次，sc 分数，ok 过关几次，sm 被砸几次，ms 过关一共用了几毫秒，fa 最快一次，tie 真的一样的时候谁排前面（开局抽好），q 第几题，ch 还能换几次 ——
function newGame(n){const z=()=>Array(n).fill(0),od=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=fair(i+1);[od[i],od[j]]=[od[j],od[i]]}return{n,f:n>1?fair(n):0,t:0,sc:z(),ok:z(),sm:z(),ms:z(),fa:z(),tie:od,ph:n>1?'draw':'pick',q:-1,ch:2,win:-1,lose:-1,nw:0}}
const whoOf=g=>(g.f+g.t)%g.n,askOf=g=>(whoOf(g)+g.n-1)%g.n,turnsOf=g=>g.n*roundsOf(g.n),roundOf=g=>Math.floor(g.t/g.n)+1;   // askOf 谁拿手机来问：刚答完的那一个
const lastR=g=>g.n>1&&roundOf(g)===roundsOf(g.n),ptsOf=g=>lastR(g)?2:1;   // 最后一轮算两分
// 抽一题没出过的；全部出完才从头来。一个人玩的时候不出「在座」的题目
function takeQ(n){const fit=i=>n>1||!GRP.test(QS[i]);let P=[];for(let k=0;k<2;k++){const u=new Set(S.us);P=[];for(let i=0;i<QS.length;i++)if(!u.has(i)&&fit(i))P.push(i);if(P.length)break;S.us=S.us.filter(i=>!fit(i))}const q=P[fair(P.length)];S.us.push(q);return q}
function showQ(g){if(g.ph!=='pick')return false;g.q=takeQ(g.n);g.ch=2;g.ph='ask';return true}
function swapQ(g){if(g.ph!=='ask'||g.ch<1)return false;g.ch--;g.q=takeQ(g.n);return true}
const textOf=g=>QS[g.q]||'';
// 有结果了：k 说了几样，ms 第三样是第几毫秒。马上记下来，重开网页也赖不掉
function settle(g,k,ms){if(g.ph!=='ask')return null;const p=whoOf(g),yes=k>=NEED,d=yes?ptsOf(g):0;if(yes){ms=clamp(Math.round(ms),1,ANS*1000);g.ok[p]++;g.ms[p]+=ms;g.fa[p]=g.fa[p]?Math.min(g.fa[p],ms):ms}else g.sm[p]++;g.sc[p]+=d;g.t++;const o={p,yes,k,d,ms:yes?ms:0,end:false};if(g.n===1?!yes||g.t>=TMAX:g.t>=turnsOf(g)){g.ph='over';o.end=true;finish(g)}else g.ph='pick';return o}
// 名次：分数多的前面；一样就比平均几秒说完；再一样照开局抽好的
const avgOf=(g,i)=>g.ok[i]?g.ms[i]/g.ok[i]:1e9;
function rankOf(g){const p=i=>g.tie.indexOf(i);return Array.from({length:g.n},(_,i)=>i).sort((a,b)=>g.sc[b]-g.sc[a]||avgOf(g,a)-avgOf(g,b)||p(a)-p(b))}
function finish(g){if(g.n===1){g.nw=g.ok[0]>S.best?1:0;S.best=Math.max(S.best,g.ok[0]);return}const r=rankOf(g);g.win=r[0];g.lose=r[g.n-1];if(S.sn!==g.n){S.sn=g.n;S.bt=Array(g.n).fill(0)}S.bt[g.lose]++}
// —— 存档 ——
function okGame(g){try{const n=g.n,arr=(a,x,y)=>Array.isArray(a)&&a.length===n&&a.every(v=>isInt(v,x,y));if(!isInt(n,NMIN,NMAX)||!isInt(g.f,0,n-1)||!isInt(g.t,0,n===1?TMAX:turnsOf(g))||!arr(g.sc,0,TMAX+1)||!arr(g.ok,0,TMAX)||!arr(g.sm,0,TMAX)||!arr(g.ms,0,TMAX*ANS*1000)||!arr(g.fa,0,ANS*1000)||!arr(g.tie,0,n-1)||new Set(g.tie).size!==n||!['draw','pick','ask','over'].includes(g.ph)||!isInt(g.q,-1,QS.length-1)||!isInt(g.ch,0,2)||!isInt(g.win,-1,n-1)||!isInt(g.lose,-1,n-1))return null;
 let c=0;for(let i=0;i<n;i++){c+=g.ok[i]+g.sm[i];const x=g.sc[i]-g.ok[i];if(x<0||x>(n>1?1:0)||!g.ok[i]!==!g.ms[i]||!g.ok[i]!==!g.fa[i])return null}if(c!==g.t||g.ph==='ask'&&g.q<0||g.ph==='draw'&&(n<2||g.t)||g.ph==='over'&&n>1&&(g.t!==turnsOf(g)||g.win<0||g.lose<0||g.win===g.lose)||g.ph!=='over'&&(g.win>=0||g.lose>=0||n>1&&g.t>=turnsOf(g)))return null;const s=a=>a.slice();return{n,f:g.f,t:g.t,sc:s(g.sc),ok:s(g.ok),sm:s(g.sm),ms:s(g.ms),fa:s(g.fa),tie:s(g.tie),ph:g.ph,q:g.q,ch:g.ch,win:g.win,lose:g.lose,nw:g.nw===1?1:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,TMAX)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.us=Array.isArray(o.us)?[...new Set(o.us.filter(v=>isInt(v,0,QS.length-1)))]:[];if(isInt(o.sn,2,NMAX)&&Array.isArray(o.bt)&&o.bt.length===o.sn&&o.bt.every(v=>isInt(v,0,99999))){S.sn=o.sn;S.bt=o.bt.slice()}else{S.sn=0;S.bt=[]}S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，draw 抽谁先，pick 轮到谁，ask 题目出来，go 锤子吊起来，ans 五秒，stop 时间到、全静，pass 过关，smash 砸了，win 快嘴王，lose 舌头打结，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
const clk=()=>performance.now();   // 五秒照真正的时间算，画面慢了钟也不会慢
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,cut:0,ht:0,t0:0,n:0,tl:-9,tp:[],rj:0,sj:0,wb:0,wp:0,up:0,dn:0,o:null};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const hitOf=(n,d)=>{const h=sndS&&typeof WSnd!=='undefined'&&WSnd.HIT&&WSnd.HIT[n];return typeof h==='number'?h:d};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.2,v):0};   // 喇叭慢多少秒：最重的那几下早一点叫
// —— 锤子：平常用弹簧追着目标走，掉下去的时候照时间算 ——
const HA={lo:.46,go:.50,hi:.74,hang:.62},HPV=[0,.80,-3.3],SP={on:1,t:.62,v:0};   // 刚好在名牌上面、喀一声、最高、挂着；转轴
const hp=(p,a=HM.a)=>{const y=p[1]-HPV[1],z=p[2]-HPV[2],c=Math.cos(a),s=Math.sin(a);return[p[0],HPV[1]+y*c+z*s,HPV[2]+z*c-y*s]};   // 锤子上的一点（砸到底时的座标）吊起来以后在哪里
const RING=[[-.68,.74,0],[.68,.74,0],[0,.92,.66]],ringAt=i=>hp(RING[i]);
const hamTo=(a,v)=>{SP.on=1;SP.t=a;if(v!==undefined)SP.v=v};
function hamStep(dt){if(SP.on){const n=Math.max(1,Math.ceil(dt/.012)),h=dt/n;for(let i=0;i<n;i++){SP.v+=(900*(SP.t-HM.a)-26*SP.v)*h;HM.a+=SP.v*h}}A.wp+=dt*8.5;A.wb*=Math.exp(-dt*2.4);HM.wob=A.wb*Math.sin(A.wp)+(mode==='home'||mode==='over'?.035*Math.sin(V.t*1.05):0)}
// 碎掉、断掉多久了，由这里每一格往上加；d 是照慢动作算过的时间
function sceneStep(dt,d){hamStep(dt);if(TB.br>=0)TB.br+=d;for(const c of CH)if(c.br>=0)c.br+=d;if(AN.hot>0&&mode!=='smash')AN.hot*=Math.exp(-dt*.8);else if(mode==='smash'&&A.cut)AN.hot*=Math.exp(-dt*.22)}
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,cut:0,ht:0,n:0,tl:-9,tp:[],rj:0,sj:0,wb:0,up:0,dn:0});V.fade=1;V.dim=1;V.wv[3]=0;V.rad=0;V.ca=0;V.fog=.4;LK.k=1;sweep();Object.assign(HM,{on:true,a:HA.hang,wob:0,gl:.2,sh:0});Object.assign(SP,{on:1,t:HA.hang,v:0});for(const c of CH)Object.assign(c,{k:0,ten:0,br:-1});Object.assign(TB,{on:false,y:0,x:0,rx:0,rz:0,gold:0,rim:0,br:-1,dr:0});Object.assign(AN,{cr:0,hot:0});Object.assign(EN,{fire:.6,smoke:.4})}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({draw:toDraw,pick:toPick,ask:()=>toAsk(true),over:toOver})[g.ph]()}
// 抽谁先：名字一个一个跳，停在谁那里，名牌就「咚」一声立起来
function toDraw(){const g=S.g,n=g.n;fresh();mood(.8,1,.9);busy=true;tabText(nameOf(g.f));hamTo(HA.hi);HM.a=HA.hi;setM('draw');sfx.amb(.2);const N=n*2+fair(n)+3,L=[];for(let i=N;i>=0;i--)L.push(((g.f-i)%n+n*9)%n);let t=.35;L.forEach((i,j)=>{const last=j===L.length-1;later(t,()=>{ui.spin(i);sfx.tick(j/L.length);if(last){sfx.draw();haptic(24);dropTab();busy=false;ui.drawn()}});t+=.075+.30*Math.pow(j/L.length,4)})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='pick';save();sfx.swish();cutTo(()=>{ui.hide();toPick()})}
// 名牌从上面掉下来，插进石砧
function dropTab(f){TB.on=true;TB.y=2.6;const h=.30;later(Math.max(0,h-hitOf('drop',.02)-spk()),()=>sfx.drop());seq().tw(0,h,k=>{TB.y=2.6*(1-k*k)}).at(h+.001,()=>{TB.y=0;TB.dr=1;A.shake=Math.max(A.shake,.016);haptic(26);puff(16,.7);seq().tw(0,.16,k=>{TB.y=.05*Math.sin(k*PI)}).tw(0,1.2,k=>{TB.dr=1-k});f&&f()})}
function puff(n,v){for(let i=0;i<n;i++){const a=R(0,TAU),q=R(.45,.8);emit({k:2,x:Math.cos(a)*q,y:.04,z:Math.sin(a)*q*.7,vx:Math.cos(a)*R(.6,1.8)*v,vy:R(.05,.4)*v,vz:Math.sin(a)*R(.5,1.4)*v,dr:2.4,s:R(.05,.11),gr:R(.35,.8)*v,gd:2.4,c:[.34,.30,.26],a:.24,L:R(.5,1.1),fi:.02,fo:.75})}}
// —— 轮到谁 ——
function toPick(){const g=S.g;fresh();mood(.85,1,.95);tabText(nameOf(whoOf(g)));HM.a=HA.hi;hamTo(HA.hi);setM('pick');sfx.amb(.15);later(.12,()=>dropTab(()=>{const a0=HA.hi;seq().tw(.15,.8,k=>{SP.t=mix(a0,HA.lo,k)},EZ.io)}))}
function look(){const g=S.g;if(busy||mode!=='pick'||!showQ(g))return false;save();haptic(12);toAsk(false);return true}
// —— 题目出来，念完了才按开始 ——
function toAsk(cut){const g=S.g;if(cut){fresh();tabText(nameOf(whoOf(g)));TB.on=true;HM.a=HA.lo}busy=true;hamTo(HA.lo);mood(.85,1.05,.9);setM('ask');later(cut?.1:.05,()=>sfx.card());later(cut?.4:.34,()=>{busy=false;ui.pads()})}
function change(){const g=S.g;if(busy||mode!=='ask'||!swapQ(g))return;save();sfx.card();haptic(8);ui.ask(true);ui.pads()}
// —— 按了开始：喀一声，锤子吊起来，0.6 秒以后开始算 ——
function go(){const g=S.g;if(busy||mode!=='ask'||!g||V.fade<.6)return false;setS('go');A.t0=clk()+WIND*1000;A.ht=-WIND;A.n=0;A.tl=-9;A.tp=[];A.rj=A.sj=0;A.up=A.dn=0;sfx.go();sfx.amb(.6);haptic([16,40,10]);hamTo(HA.go,1.2);A.shake=.010;mood(.62,1.02,.75);V.fog=.6;EN.fire=.8;ui.rings(0);ui.num('5');return true}
const RT=Array.from({length:14},(_,j)=>ANS*Math.pow((j+1)/14,.72));   // 棘轮哪几秒响：越来越急，最后一下刚好五秒
function ansStep(){if(mode!=='go'&&mode!=='ans')return;A.ht=(clk()-A.t0)/1000;if(mode==='go'){if(A.ht<0)return;setS('ans');ui.say(true)}
 const k=clamp(A.ht/ANS);sfx.ten(k);HM.sh=k>.7?(k-.7)/.3:0;HM.gl=.2+.6*k;EN.fire=.8+.5*k;
 while(A.rj<13&&A.ht>=RT[A.rj]){A.rj++;const q=A.rj/14;sfx.rat(q);SP.t=mix(HA.go,HA.hi,q);SP.v+=.5;A.shake=Math.max(A.shake,.003+.004*q)}
 while(A.sj<4&&A.ht>=A.sj+1){A.sj++;sfx.sec(5-A.sj);haptic(8)}
 if(A.ht>=ANS)timeUp()}
// 说一样，按一下。ts 是手指碰到的那一刻（毫秒）；太早、太晚、连着按的不算
function say(ts){if(mode!=='ans'&&mode!=='stop'||A.dn)return false;const t=(ts-A.t0)/1000;if(t<DEAD||t>ANS||t-A.tl<GAP)return false;A.tl=t;const i=A.n++;A.tp.push(t);ui.rings(A.n);if(A.n>=NEED)toPass(t);else chain(i);return true}
// 链子飞出去，0.07 秒扣住锤子
function shoot(i,f){const c=CH[i];c.br=-1;c.ten=0;seq().tw(0,.07,k=>{c.k=k},EZ.in2).at(.071,()=>{c.k=1;c.ten=1;f()})}
function chain(i){const tk=A.tk;sfx.chain(i);haptic(22);shoot(i,()=>{if(tk!==A.tk)return;A.wb=(i?-1:1)*.055;A.wp=PI/2;SP.v-=.9;A.shake=Math.max(A.shake,.016);sparks(ringAt(i),18,.8)})}
function sparks(p,n,v){for(let i=0;i<n;i++)emit({k:3,x:p[0]+R(-.05,.05),y:p[1]+R(-.05,.05),z:p[2]+R(-.03,.08),vx:R(-2.2,2.2)*v,vy:R(-.8,2.4)*v,vz:R(-.4,2.2)*v,g:6,dr:.9,s:R(.005,.012),c:oneOf([[2.8,1.7,.6],[2.5,1.2,.35],[2.0,1.6,1.0]]),a:1,L:R(.25,.75),st:R(1.4,3),fi:.005,fo:.35,fl:.01})}
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
// 切到后台：这一题重新来，不扣分
function cancel(){if(mode!=='go'&&mode!=='ans')return;const g=S.g;fresh();tabText(nameOf(whoOf(g)));TB.on=true;HM.a=HA.lo;hamTo(HA.lo);mood(.85,1.05,.9);setS('ask');sfx.rest();sfx.ten(0);sfx.amb(.2);ui.num('');ui.pads();toast('刚才切出去了，这题重新算');CM.v&&CM.v.fill(0)}
// —— 时间到：全静。0.12 秒里面，刚刚好碰到的那一下还算 ——
function timeUp(){setS('stop');A.up=0;A.dn=0;sfx.ten(0);sfx.hush();SP.t=HA.hi;HM.sh=.5;ui.num('');ui.late();mood(.45,.95,.6,9)}
function stopStep(dt){if(mode!=='stop'||A.dn)return;A.up+=dt;if(A.up>=.12){A.dn=1;toSmash()}}
const done=(tk,t)=>later(t,()=>{if(tk===A.tk){busy=false;A.wt=0;ui.next()}});
// —— 过关：第三条链子锁住，锤子猛地停住 ——
function toPass(t){const g=S.g,o=settle(g,NEED,t*1000);if(!o)return;save();A.o=o;A.dn=1;const tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()};busy=true;sfx.ten(0);sfx.lock();ui.num('');setM('pass');A.cut=0;haptic([24,45,90]);HM.sh=0;
 for(const c of CH)if(c.k<1&&c!==CH[2])c.k=1,c.ten=1;shoot(2,ok(()=>{for(const c of CH)c.ten=1;SP.t=HM.a-.05;SP.v=-1.8;A.wb=.10;A.wp=0;A.shake=.034;V.rad=calm.matches?0:.05;for(let i=0;i<3;i++)sparks(ringAt(i),i===2?26:14,1);wave(ringAt(2),.014,.6,1.0);mood(1,1.14,1.05,6);HM.gl=.35;EN.fire=.7;lamp(0,[0,.9,1.6],[1,.78,.40],0,.8);seq().tw(0,.5,k=>{LA[0].i=1.6*k;TB.rim=k})}));
 later(.30,ok(()=>{A.cut=1;sfx.pass(clamp(1-t/ANS));gold([0,.7,.3],30)}));later(.40,ok(()=>ui.stamp(o)));for(let i=0;i<4;i++)later(.7+i*.35,ok(()=>gold([0,.7,.3],7)));done(tk,1.25)}
function gold(p,n){for(let i=0;i<n;i++){const a=R(0,TAU),q=R(.3,.7);emit({k:0,x:p[0]+Math.cos(a)*q,y:p[1]+Math.sin(a)*q*.8,z:p[2]+R(-.1,.4),vx:Math.cos(a)*R(.2,1.2),vy:R(.3,1.6),vz:R(.1,1.1),g:-.12,dr:1.3,s:R(.008,.018),c:[1.9,1.25,.48],a:.95,L:R(.9,2.1),fi:.04,fo:.6,fl:-99})}}
// —— 砸了：链子一条条崩断，锤子 0.11 秒砸到底，名牌炸碎，慢动作 ——
function toSmash(){const g=S.g,k=A.n,o=settle(g,k,0);if(!o)return;save();A.o=o;const tk=++A.tk,ok=f=>()=>{if(tk===A.tk)f()},sl=spk();busy=true;ui.num('');setM('smash');A.cut=0;let t=.20;
 for(let i=0;i<k;i++){const T=t;later(Math.max(0,T-hitOf('snap',.02)-sl),ok(()=>sfx.snap(i)));later(T,ok(()=>{const p=ringAt(i);CH[i].k=1;CH[i].ten=0;CH[i].br=0;A.wb=(i?1:-1)*.05;A.wp=PI/2;A.shake=Math.max(A.shake,.022);haptic(30);sparks(p,22,1.1)}));t+=.18}
 const T=k?t-.10:t;later(T,ok(()=>{SP.on=0;HM.sh=0;const a0=HM.a;seq().tw(0,.11,q=>{HM.a=a0*(1-q*q)}).at(.111,ok(()=>{HM.a=0;boom(tk,o)}))}));later(Math.max(0,T+.11-hitOf('smash',.05)-sl),ok(()=>sfx.smash()))}
function boom(tk,o){const ok=f=>()=>{if(tk===A.tk)f()};A.cut=1;for(const c of CH)if(c.br<0){c.k=0;c.ten=0}TB.br=0;AN.cr=1;AN.hot=1;A.wb=0;A.shake=.11;V.rad=calm.matches?0:.13;LK.k=1.3;seq().tw(0,.9,k=>{LK.k=1.3-.3*k});haptic([190,40,80,40,40]);mood(.9,1.12,1,4.5);V.key=1.5;V.amb=1.5;V.bk=1.9;/* 砸到那一下，火光把整个炼炉照亮一次 */EN.fire=1.1;EN.smoke=1;lamp(0,[0,.06,.75],[1,.38,.12],5.2,.8);seq().tw(0,.34,k=>{LA[0].i=mix(5.2,2.4,k)},EZ.out2).tw(0,2.4,k=>{LA[0].i=2.4*(1-k*.75)});
 for(let i=0;i<70;i++){const a=R(0,TAU);emit({k:3,x:Math.cos(a)*R(.3,.62),y:R(.02,.12),z:Math.sin(a)*R(.3,.62),vx:Math.cos(a)*R(1,5),vy:R(.4,3.6),vz:Math.sin(a)*R(.6,3)+R(0,2),g:7,dr:.8,s:R(.006,.015),c:oneOf([[2.8,1.6,.5],[2.6,1.1,.3],[1.9,1.6,1.1]]),a:1,L:R(.4,1.3),st:R(1.4,3.2),fi:.004,fo:.35,fl:.01})}puff(34,1.7);wave([0,.1,.4],.024,.7,1.2);
 seq().tw(0,.28,k=>{HM.a=.045*Math.sin(k*PI)*(1-k)});later(.035,ok(()=>{A.ts=.11}));seq().tw(.60,.45,k=>{A.ts=mix(.11,1,k)},EZ.in2);later(.46,ok(()=>ui.stamp(o)));later(.52,ok(()=>sfx.bad()));done(tk,1.9)}
// 下一个人，或者打完了
function next(){const g=S.g;if(busy||mode!=='pass'&&mode!=='smash')return;sfx.swish();if(g.ph==='over'){cutTo(()=>{ui.hide();g.n>1?toWin():toOver()});return}cutTo(()=>{ui.hide();toPick()})}
// —— 快嘴王：名牌变成纯金，三条链子铛铛铛锁住锤子 ——
const CL=[.10,.26,.42];   // win() 叫了以后，三声「铛」在第几秒
function toWin(){const g=S.g,tk0=(fresh(),A.tk),ok=f=>()=>{if(tk0===A.tk)f()};busy=true;mood(1,1.12,1.05);tabText(nameOf(g.win));TB.on=true;HM.a=HA.hang;hamTo(HA.hang);setM('win');A.cut=1;const sl=spk();later(.05,ok(()=>sfx.win()));CL.forEach((c,i)=>later(Math.max(0,.05+sl+c-.07),ok(()=>shoot(i,ok(()=>{A.wb=[.05,-.05,.07][i];A.wp=PI/2;SP.v-=.8;A.shake=Math.max(A.shake,.016+i*.006);haptic(20+i*12);sparks(ringAt(i),20,1)})))));
 later(.55,ok(()=>{haptic([30,40,60]);lamp(0,[0,.9,1.7],[1,.78,.40],0,.8);seq().tw(0,.55,k=>{TB.gold=k;TB.rim=k;LA[0].i=2*k});gold([0,.7,.2],50);ui.win(g.win)}));for(let i=0;i<8;i++)later(.95+i*.33,ok(()=>gold([0,.7,.2],11)));later(1.1,ok(()=>{busy=false;A.wt=0}));later(4.6,ok(()=>{if(mode==='win')toLoseCut()}))}
const toLoseCut=()=>cutTo(()=>{ui.hide();toLose()});
// —— 舌头打结：锤子轻轻敲三下，一下比一下歪，最后倒下去 ——
const TAPS=[.55,.95,1.35],TILT=[-.10,.17,-.30],TCH=.352;   // 碰到名牌顶上的角度
function toLose(){const g=S.g,tk0=(fresh(),A.tk),ok=f=>()=>{if(tk0===A.tk)f()},sl=spk();busy=true;mood(.85,1.05,.9);tabText(nameOf(g.lose));TB.on=true;HM.a=HA.lo;hamTo(HA.lo);setM('lose');A.cut=2;
 TAPS.forEach((t,i)=>{later(t-.09,ok(()=>{SP.on=0;const a0=HM.a;seq().tw(0,.09,k=>{HM.a=mix(a0,TCH,k*k)}).at(.091,ok(()=>{hamTo(HA.lo+.02*i,2.2);A.shake=Math.max(A.shake,.010+.004*i);haptic(16+i*8);const r0=TB.rz;TB.dr=.5;seq().tw(0,.26,k=>{TB.rz=mix(r0,TILT[i],k)+.05*Math.sin(k*PI*3)*(1-k)});puff(5,.4)}))}));later(Math.max(0,t-hitOf('tap',.01)-sl),ok(()=>sfx.tap(i)))});
 later(1.80,ok(()=>{const r0=TB.rz;seq().tw(0,.42,k=>{TB.rz=mix(r0,-1.50,k*k*k);TB.x=-.35*k*k;TB.y=.02*Math.sin(k*PI)}).at(.421,ok(()=>{TB.rz=-1.50;A.shake=.03;haptic([60,30,30]);puff(18,.8);seq().tw(0,.2,k=>{TB.rz=-1.50+.07*Math.sin(k*PI)});ui.lose(g.lose)}))}));later(Math.max(0,2.22-hitOf('fall',.03)-sl),ok(()=>sfx.fall()));
 later(2.9,ok(()=>{busy=false;A.wt=0}));later(6.0,ok(()=>{if(mode==='lose')toList()}))}
const toList=()=>cutTo(()=>{ui.hide();toOver()});
function toOver(){const g=S.g;fresh();mood(.9,1.05,1);tabText(g.n===1?'过了'+g.ok[0]+'题':nameOf(g.win));TB.on=true;TB.gold=g.n>1||g.nw?1:0;TB.rim=TB.gold*.5;A.cut=3;setM('over');sfx.amb(0);if(g.n===1&&g.nw){g.nw=0;sfx.record();later(.2,()=>gold([0,.7,.2],40))}}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;   // low 手机横着拿：题目在左边，金锤在右边
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
// 题目最多两行：排不下就小一点；一行就排得下的放大一点
function fitQ(){const q=$('qbQ');q.style.fontSize='';const b=parseFloat(getComputedStyle(q).fontSize),n=()=>{const h=parseFloat(getComputedStyle(q).lineHeight);let a=0;for(const e of q.children)a+=Math.round(e.getBoundingClientRect().height/h);return a};if(n()<2){for(let s=Math.round(b*1.3);s>b;s--){q.style.fontSize=s+'px';if(n()<2&&q.scrollWidth<=q.clientWidth+1)return}q.style.fontSize=''}for(let s=b-1;s>=b*.8&&n()>2;s--)q.style.fontSize=s+'px'}
const fits=()=>{fitQ();fit($('spN'),20);fit($('hdN'),13);for(const e of document.querySelectorAll('.who h2'))fit(e,22);if(mode==='over')for(const e of document.querySelectorAll('.ph h2'))fit(e,18);for(const e of document.querySelectorAll('.pri'))fit(e,14)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两'),sec2=ms=>(Math.floor(ms/10)/100).toFixed(2)+' 秒';
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const ASKS=['ask','go','ans','stop'],PLAY=['go','ans','stop'];
const ui={
 hide(){$('stp').className='';$('qb').className='';ui.num('')},
 spin(i){const h=$('panel').querySelector('h2');if(h){h.textContent=nameOf(i);fit(h,22)}},
 drawn(){const p=$('panel');p.querySelector('.sm').textContent='第一个答的是';p.append(btn('好，我先来','pri',endDraw));measure()},
 // 题目的牌子
 ask(again){const g=S.g,q=$('qb');if(!g||mode!=='ask'&&!again)return;$('qbQ').replaceChildren(...lines(textOf(g)));q.className='';void q.offsetWidth;q.className='on';fitQ()},
 say(){txt('qbS','说！')},late(){txt('qbS','时间到')},
 // 题目出来以后的按钮：念完了才开始
 pads(){const g=S.g,p=$('panel');if(mode!=='ask')return;p.replaceChildren(btn(g.n===1?'开始':'念完了，开始','pri',()=>go()));if(g.ch>0){const a=el('div','acts');a.append(btn('换一题','',change));p.append(a)}p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure()},
 // 三个圈
 rings(n){const b=$('tapB');[...b.querySelectorAll('i')].forEach((e,i)=>e.className=i<n?'y':'');if(n){b.classList.add('hit');later(.09,()=>b.classList.remove('hit'))}else b.classList.remove('hit')},
 num(t){const e=$('num');if(!t){e.className='';return}if(e.textContent===t&&e.classList.contains('on'))return;e.textContent=t;e.className='on'+(A.ht>ANS-2?' hot':'');void e.offsetWidth;e.classList.add('pop')},
 stamp(o){const n=nameOf(o.p),solo=S.g.n===1,k=o.k;$('qb').className='';ui.num('');o.yes?stamp('ok','过关！',solo?sec2(o.ms):n,solo?'过了 '+S.g.ok[0]+' 题':sec2(o.ms)+'，+'+o.d+' 分','w'):stamp('sma','砸了！',solo?(k?'只说了 '+k+' 样':'一样都没说到'):n,solo?'一共过了 '+S.g.ok[0]+' 题':k?'只说了 '+k+' 样，没有分':'一样都没说到，没有分','l')},
 next(){const g=S.g,p=$('panel');if(mode!=='pass'&&mode!=='smash')return;$('stp').classList.add('still');p.replaceChildren(btn(g.ph==='over'?'看结果':g.n===1?'下一题':'下一个，'+nameOf(whoOf(g)),'pri',next));p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()},
 win(i){stamp('fas','快嘴王',nameOf(i),S.g.sc[i]+' 分'+(S.g.fa[i]?'，最快 '+sec2(S.g.fa[i]):''),'w')},
 lose(i){stamp('kno','舌头打结',nameOf(i),S.g.sc[i]+' 分，砸了 '+S.g.sm[i]+' 次','l')}};
// 题目分两行的时候，尽量在逗号后面断
function lines(t){const i=t.indexOf('，');return(i>2&&i<t.length-3?[t.slice(0,i+1),t.slice(i+1)]:[t]).map(x=>{const q=el('span');for(const w of words(x))q.append(el('em',null,w));return q})}
// 一个词不要断成两行（镜／子）：照词切开，标点跟着前面，前引号跟着后面
const SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter('zh',{granularity:'word'}):null;
function words(t){if(!SEG)return[t];const o=[];let pre='';for(const{segment:w}of SEG.segment(t)){if(/^[「（]+$/.test(w)){pre+=w;continue}if(o.length&&!pre&&/^[，。？！」、：；）]+$/.test(w)){o[o.length-1]+=w;continue}o.push(pre+w);pre=''}if(pre)o.push(pre);return o}
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
const who=(s,n,t)=>{const h=el('div','ph who');h.append(el('p','sm',s),el('h2',null,n));if(t)h.append(el('p',null,t));return h};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const soFar=g=>g.n===1?(g.t?'过了 '+g.ok[0]+' 题':S.best?'最高过了 '+S.best+' 题':'看你能过几题'):'第 '+roundOf(g)+' 题，共 '+roundsOf(g.n)+' 题'+(g.t>=g.n?'，现在 '+g.sc[whoOf(g)]+' 分':'');
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人开始':two(S.n)+'个人开始';measure()};
  ld.textContent='朋友念一题，你五秒内说出三样。每说一样按一下，一条金链锁住金锤；锁不满三条，就砸碎你的名牌。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){p.append(who('谁先答？',' '))},
 pick(p){const g=S.g,h=who(g.n===1?'第 '+(g.t+1)+' 题':nameOf(askOf(g))+'拿手机来问',g.n===1?'你来答':nameOf(whoOf(g))+'来答',soFar(g));p.append(h);if(lastR(g))h.append(el('p','last','最后一轮，过关算 2 分'));p.append(btn('看题目','pri',look),btn('结束','lnk',()=>{sfx.ui();goHome(true)}))},
 ask(){hud();txt('qbS','');later(.05,()=>ui.ask())},
 over(p){const g=S.g;if(g.n===1){p.append(head('过了 '+g.ok[0]+' 题',g.ok[0]?(g.ok[0]>=S.best?'这是最高纪录':'最高 '+S.best+' 题')+'，最快 '+sec2(g.fa[0]):'第一题就砸了',g.ok[0]?'':'bad'))}else{const l=el('div','lst'),r=rankOf(g);r.forEach((i,k)=>{const q=el('p',i===g.win?'wn':i===g.lose?'hi':'');q.append(el('b',null,nameOf(i)),el('span',null,g.fa[i]?'最快 '+sec2(g.fa[i]):'砸了 '+g.sm[i]+' 次'),el('i',null,i===g.win?'快嘴王':i===g.lose?'舌头打结':''),el('strong',null,g.sc[i]+' 分'));l.append(q)});l.onscroll=()=>more(l);p.append(head(nameOf(g.win)+'嘴最快',g.n>2?nameOf(g.lose)+'舌头打结了':''),l);const m=Math.max(...S.bt);if(S.sn===g.n&&S.bt.reduce((a,b)=>a+b,0)>1&&S.bt.filter(v=>v===m).length===1)p.append(el('p','bst','今晚舌头打结最多次：'+nameOf(S.bt.indexOf(m))+'，'+m+' 次'))}
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function hud(){const g=S.g;txt('hdN',g.n===1?'第 '+(g.t+1)+' 题':nameOf(whoOf(g))+'来答');txt('hdT',soFar(g))}
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(0)})}
function homeSet(){fresh();mood(.95,1.05,1);tabText('五秒');TB.on=true;HM.a=HA.hang}
function setS(m){mode=m;B.dataset.m=m;uiKey=m;$('panel').replaceChildren();measure();if(m==='ask'){txt('qbS','');$('qb').className='on still'}if(m==='go')txt('qbS','准备')}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over'||m==='pick')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头：锤子吊多高，镜头就跟着退、跟着往上看，锤子和名牌永远都在画面里 ——
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(ASKS.includes(mode)){const q=$('qb').getBoundingClientRect(),t=$('tapB').getBoundingClientRect(),lw=low();if(lw)BX[0]=IN[3]+Math.min(330,w*.4)+18;else{if(q.height)BX[1]=q.bottom;BX[3]=(PLAY.includes(mode)&&t.height?t.top:has?p.top+30:h-190)-6}}else if(has){if(wide()&&mode!=='pass'&&mode!=='smash')BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 锤头八个角（吊起来以后）、名牌、石砧，要放进画面的点
const HH=[[-.64,.05,.62],[.64,.05,.62],[-.64,1.40,.62],[.64,1.40,.62],[-.64,.05,-.62],[.64,.05,-.62],[-.64,1.40,-.62],[.64,1.40,-.62]],HF=[[-.64,.05,.62],[.64,.05,.62],[-.64,1.02,.62],[.64,1.02,.62],[-.64,.05,-.62],[.64,.05,-.62]];   // HF：答题的时候锤头顶上可以藏在牌子后面，锤子才够大
const FOOT=[[-.66,-.16,.4],[.66,-.16,.4]],ANV=[[-.98,-.42,.80],[.98,-.42,.80]];
function shotOf(){const W=G.cw,H=G.ch,t=V.t,q=calm.matches?0:1,sw=q*Math.sin(t*.31),am=clamp(HM.a,HA.lo,HA.hi),hd=HF.map(p=>hp(p,am));
 if(ASKS.includes(mode)){const k=PLAY.includes(mode)?clamp(A.ht/ANS):0;return fitCam({el:mix(-.04,-.17,k),az:.10*sw*(1-k)+.05*k,tgt:[0,1.4,-.3],fov:mix(.80,.98,k),pts:[...hd,...FOOT],box:[BX[0]+10,BX[1]+8,BX[2]-10,BX[3]-4]})}
 if(mode==='home')return fitCam({el:-.02+.03*q*Math.sin(t*.27),az:.20*sw,tgt:[0,1.3,-.2],fov:.70,pts:[...HH.map(p=>hp(p,HA.hang)),...FOOT],box:[BX[0]+8,BX[1]+4,BX[2]-8,BX[3]-2]});
 if(mode==='draw'||mode==='pick')return fitCam({el:-.03,az:.12*sw,tgt:[0,1.2,-.1],fov:.74,pts:[...HH.map(p=>hp(p,HA.lo)),...FOOT],box:[BX[0]+8,BX[1]+2,BX[2]-8,BX[3]-4]});
 const x0=IN[3]+Math.min(330,W*.4)+18,bx=low()?(mode==='pass'||mode==='smash'?[x0+8,H*.04,W-IN[1]-10,H*.98]/* 手机横着拿：砸下去的时候锤子留在右边，字留在左边 */:[W*.02,H*.05,W*.50,H*.98]):wide()?[W*.20,H*.36,W*.80,H*.97]:[W*.02,H*.335,W*.98,H*.88];
 if(mode==='smash')return A.cut?fitCam({el:.10,az:.10+.03*sw,tgt:[0,.5,0],fov:.80,pts:[...HH.map(p=>hp(p,0)),...ANV],box:bx}):fitCam({el:-.12,az:.05,tgt:[0,1.4,-.3],fov:.98,pts:[...HH.map(p=>hp(p,HA.hi)),...FOOT],box:low()?bx:[BX[0]+10,H*.18,BX[2]-10,H*.80]});
 if(mode==='pass')return fitCam({el:-.10,az:.06*sw,tgt:[0,1.4,-.2],fov:.80,pts:[...hd,...FOOT],box:bx});
 if(mode==='win')return fitCam({el:-.06,az:.12*sw,tgt:[0,1.1,0],fov:.74,pts:[...HH.slice(0,2).map(p=>hp(p,HA.hang)),[-.75,1.9,0],[.75,1.9,0],...FOOT],box:bx});
 if(mode==='lose')return fitCam({el:.02,az:.05*sw,tgt:[0,.9,0],fov:.74,pts:[...HH.slice(0,2).map(p=>hp(p,HA.lo)),[-1.25,.2,.3],[1.0,.2,.3],[-.8,2.2,0],[.8,2.2,0],...FOOT],box:bx});
 return fitCam({el:-.02,az:.10*sw,tgt:[0,1.2,-.1],fov:.72,pts:[...HH.map(p=>hp(p,HA.hang)),...FOOT],box:[BX[0]+8,BX[1]+2,BX[2]-8,BX[3]-4]})}
function camera(dt){const t=PLAY.includes(mode)?.30:mode==='ask'?.5:mode==='smash'?(A.cut?.10:.30):mode==='pass'?.45:mode==='home'?.3:.5;camTo(shotOf(),CM.k?t:0,dt);A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<200){A.di=.16;emit({x:R(-2.2,2.2),y:R(-.8,1.6),z:R(-2.4,1.0),vx:R(-.08,.08),vy:R(.12,.42),vz:R(-.05,.05),k:0,s:R(.004,.010),c:[1.3,.55,.16],a:.5*Math.min(1,V.amb*1.2),L:R(3,6),dr:.1,fi:1.2,fo:2,fl:-99})}}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;ansStep();stopStep(dt);for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if(mode==='win'||mode==='lose')A.wt+=dt;
 V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;const d=dt*A.ts;sceneStep(dt,d);stepG(d);stepP(d);dustIdle(dt);camera(dt)}
let last=0,ringK=-1,hotK=-1;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','pick','ask','over'];
// 牌子下面的火线、很大的秒数
function hudStep(){const on=mode==='ans'||mode==='go',k=on?Math.round(clamp(1-Math.max(0,A.ht)/ANS)*300)/300:0;if(k!==ringK){ringK=k;$('qbB').style.transform='scaleX('+k+')'}const h=mode==='stop'||mode==='ans'&&A.ht>ANS-1.5?1:0;if(h!==hotK){hotK=h;$('qb').classList.toggle('hot',!!h)}if(mode==='ans'&&A.ht>=0)ui.num(String(Math.max(1,Math.ceil(ANS-A.ht))))}
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();hudStep();pace(raw)}}
// —— 手指：说一样按一下，整个画面都算；照手指碰到的那一刻算，不看画面有没有慢 ——
const whenOf=e=>{const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<1500?t:n};
addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button||!$('sheet').hidden)return;
 if(PLAY.includes(mode)){if(e.cancelable)e.preventDefault();say(whenOf(e));return}
 if(e.target!==cv||busy)return;if(mode==='win'&&A.wt>.9)toLoseCut();else if(mode==='lose'&&A.wt>.9)toList()});
$('tapB').onclick=e=>{if(!e.detail)say(whenOf(e))};   // 读屏、键盘按到这颗按钮
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||PLAY.includes(mode)||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof WSnd!=='undefined'?new WSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：题目出来按空格键开始，说一样按一下空格键
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(e.code!=='Space'&&e.key!=='Enter'||!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey)return;if(PLAY.includes(mode)){e.preventDefault();if(!e.repeat){audioOn();say(whenOf(e))}return}if(e.target.closest&&e.target.closest('input,button,a')||e.code!=='Space'||e.repeat)return;if(mode==='ask'&&!busy){e.preventDefault();audioOn();go()}});
addEventListener('resize',()=>{resize();measure();fits();CM.k=null});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
// 切到后台：这一题回来重新算
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){cancel();save()}});
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){fresh();mode='win';tabText('五秒三样');TB.on=true;TB.gold=.5;TB.rim=1;TB.dr=.5;for(const c of CH)Object.assign(c,{k:1,ten:.5});AN.cr=.5;AN.hot=1;EN.smoke=1;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,1,2],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,x:0,y:1,z:1,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});camTo(shotOf(),0);stepG(.02);draw();TB.br=.2;CH[0].br=.1;CH[1].br=.1;HM.a=0;stepG(.02);draw();fresh();mode='boot';CM.k=null}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['ok','sma','fas','kno']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 // 题目的牌子、印章、两颗大按钮，先在开机画面后面摆两格，第一次用到才不会顿
 {const q=$('qb'),t=$('stp'),p=$('panel'),fr=()=>new Promise(r=>{const z=setTimeout(r,90);requestAnimationFrame(()=>{clearTimeout(z);r()})});q.className='on still';txt('qbQ','题目');pic(t.firstElementChild,'sma','');t.className='on l';const d=el('div','acts');d.append(btn('换一题','',()=>{}));p.append(btn('开始','pri',()=>{}),d);$('num').textContent='5';$('num').className='on';await fr();await fr();q.className='';t.className='';p.replaceChildren();txt('qbQ','');ui.num('')}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
