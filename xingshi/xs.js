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
// ===== 画面 1：底子（从「琉璃桥」搬来）：光、影子、金子的反光、粒子、气浪、最后合成、做模型的小工具 =====
// 坐标：x 向右，y 向上，z 朝镜头；桩往 −z 走，桩顶大约 y=0，地面 y=−9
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
 vec3 L=mix(vec3(.150,.050,.016),vec3(.0060,.0058,.0095),smoothstep(-.62,.10,d.y));
 L+=vec3(1.,.84,.60)*1.15*bx(d,180.,41.,vec2(.62,.085),.07+f)+vec3(.80,.88,1.)*.32*bx(d,172.,58.,vec2(.55,.10),.09+f);   // 正前方天上：朝上的面照到它
 L+=vec3(1.,.50,.18)*(.34*exp(-pow((d.y+.04)/(.060+f),2.))*smoothstep(.35,-.75,d.z)+.12*exp(-pow((d.y+.04)/(.11+f),2.)))*min(1.,(.060+.02)/(.060+f*.6));   // 庙会那一圈灯火
 L+=vec3(1.,.42,.13)*.60*bx(d,150.,-40.,vec2(.45,.28),.22+f)+vec3(1.,.50,.18)*.46*bx(d,-40.,-52.,vec2(.55,.25),.22+f);      // 底下透上来的灯光，一块一块
 L+=vec3(1.,.95,.88)*3.0*bx(d,-41.,42.,vec2(.30,.27),.05+f);          // 左上：一大面柔光
 L+=vec3(1.,.90,.72)*.60*bx(d,-24.,8.,vec2(.13,.40),.10+f);           // 它底下淡淡的一片
 L+=vec3(1.,.95,.87)*4.0*bx(d,46.,10.,vec2(.045,.60),.03+f);          // 右边一条细的
 L+=vec3(1.,.88,.68)*2.9*bx(d,8.,64.,vec2(.55,.075),.04+f);           // 头顶那盏小灯
 L+=vec3(1.,.74,.42)*1.2*bx(d,-74.,-4.,vec2(.065,.55),.05+f);
 L+=vec3(1.,.82,.55)*3.8*bx(d,-113.,14.,vec2(.10,.60),.05+f);         // 左后、右后：轮廓光
 L+=vec3(1.,.86,.64)*3.4*bx(d,109.,18.,vec2(.11,.60),.05+f);
 // 一串一串的灯笼：左右各一排，有高有低
 for(int i=0;i<14;i++){float q=float(i),sd=i<7?-1.:1.,k=mod(q,7.);vec3 c=normalize(vec3(sd*(1.65+.2*sin(q*3.)),-.34+.30*sin(q*2.4+.6),1.9-1.05*k));float w=.042+f*.9;L+=vec3(1.,.44,.13)*6.0*exp(-dot(d-c,d-c)/(w*w))*(.042*.042)/(w*w);}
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
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv;uniform vec2 uRc;uniform vec3 uRy;uniform float uDg,uFd;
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
// —— 画在小画布上的图（开机时画一次） ——
const cv2=(w,h,bg='#000')=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d',{willReadFrequently:true});if(bg){k.fillStyle=bg;k.fillRect(0,0,w,h)}k.fillStyle=k.strokeStyle='#fff';k.lineCap='round';k.lineJoin='round';return[c,k]};
const spiral=(k,x,y,r,t,d,a0,w)=>{k.beginPath();for(let i=0;i<=54;i++){const q=i/54,a=a0+d*q*t*TAU,R=r*(1-q*.90);k[i?'lineTo':'moveTo'](x+Math.cos(a)*R,y+Math.sin(a)*R)}k.lineWidth=w;k.stroke()};
// 远远一圈的庙会：一座一座飞檐的楼，檐下一排灯。透明的地方是天。左右接得起来
function panCv(){const W=2048,H=512,[c,k]=cv2(W,H,null),r=sdr(53),wr=(x,f)=>{for(const d of[-W,0,W]){k.save();k.translate(x+d,0);f();k.restore()}};
 const roof=(y,w,h,b)=>{const L=[[-1.16,-.30],[-.96,-.02],[-.62,-.34],[-.40,-1]],P=(s)=>{k.moveTo(0,y);};k.beginPath();k.moveTo(-1.16*w,y-.30*h);k.quadraticCurveTo(-.86*w,y-.02*h,-.60*w,y-.40*h);k.quadraticCurveTo(-.44*w,y-.62*h,-.40*w,y-h);k.lineTo(-.48*w,y-1.16*h);k.quadraticCurveTo(0,y-1.02*h,.48*w,y-1.16*h);k.lineTo(.40*w,y-h);k.quadraticCurveTo(.44*w,y-.62*h,.60*w,y-.40*h);k.quadraticCurveTo(.86*w,y-.02*h,1.16*w,y-.30*h);k.lineTo(1.02*w,y+.05*h);k.lineTo(-1.02*w,y+.05*h);k.closePath();k.fillStyle=`rgba(${b[0]},${b[1]},${b[2]},1)`;k.fill();
  // 檐边、屋脊的灯线
  k.strokeStyle='rgba(255,176,74,.95)';k.lineWidth=1.8;k.beginPath();k.moveTo(-1.16*w,y-.30*h);k.quadraticCurveTo(-.98*w,y+.02*h,-.80*w,y+.03*h);k.lineTo(.80*w,y+.03*h);k.quadraticCurveTo(.98*w,y+.02*h,1.16*w,y-.30*h);k.stroke();k.strokeStyle='rgba(255,170,70,.6)';k.lineWidth=1.3;k.beginPath();k.moveTo(-.48*w,y-1.16*h);k.quadraticCurveTo(0,y-1.02*h,.48*w,y-1.16*h);k.stroke();
  const n=Math.max(3,Math.round(w/9));for(let i=0;i<=n;i++){const x=mix(-.90,.90,i/n)*w;k.fillStyle=i%4===1?'rgba(255,214,130,1)':'rgba(255,92,34,1)';k.beginPath();k.ellipse(x,y+.05*h+5,2.7,3.1,0,0,TAU);k.fill()}};
 const house=(y0,w,n,h,b)=>{let y=y0,q=w;for(let i=0;i<n;i++){const hh=h*(1-.12*i);k.fillStyle=`rgb(${b[0]+10},${b[1]+3},${b[2]})`;k.fillRect(-q*.78,y-hh,q*1.56,hh);
   // 门窗里的光
   const m=Math.max(3,Math.round(q/13));for(let j=0;j<m;j++){const x=mix(-.70,.70,(j+.5)/m)*q,ww=q*1.1/m,g=k.createLinearGradient(0,y-hh,0,y);const a=.45+.5*r();g.addColorStop(0,`rgba(255,120,40,${a*.35})`);g.addColorStop(1,`rgba(255,176,86,${a})`);k.fillStyle=g;k.fillRect(x-ww/2,y-hh*.80,ww*.82,hh*.72)}
   k.fillStyle='rgba(120,16,8,1)';for(let j=0;j<=m;j++){const x=mix(-.76,.76,j/m)*q;k.fillRect(x-1.6,y-hh,3.2,hh)}y-=hh;roof(y,q*1.02,h*.62,b);y-=h*.50;q*=.78}};
 // 最远一层淡淡的，近一层清楚
 for(let i=0;i<17;i++){const x=(i+r()*.6)/17*W,w=36+r()*34,n=1+(r()*2.2|0);wr(x,()=>house(H-150,w,n,34+0*r(),[10,6,6]))}
 for(let i=0;i<9;i++){const x=(i+.2+r()*.5)/9*W,w=62+r()*44,n=1+(r()*2.4|0);wr(x,()=>house(H-112,w,n,46,[7,4,4]))}
 // 底下：摊子的光连成一片
 const g=k.createLinearGradient(0,H-170,0,H);g.addColorStop(0,'rgba(120,40,8,0)');g.addColorStop(.55,'rgba(150,56,14,.55)');g.addColorStop(1,'rgba(120,40,10,1)');k.fillStyle=g;k.fillRect(0,H-170,W,170);
 for(let i=0;i<460;i++){const x=r()*W,y=H-120+Math.pow(r(),.7)*118,s=1.4+r()*3.2,q=r();wr(x,()=>{k.fillStyle=q<.45?'rgba(255,190,104,.95)':q<.8?'rgba(255,96,36,.95)':'rgba(255,238,206,.95)';k.beginPath();k.arc(0,y,s,0,TAU);k.fill()})}return c}
// 从高处看下去的庙会：一条一条的街、两边亮着灯的棚子、走来走去的人。四边接得起来，一张 26 米见方
function mktCv(){const N=1024,[c,k]=cv2(N,N,'#0b0503'),r=sdr(91),m=N/26,wr=(x,y,R,f)=>{for(const a of[-N,0,N])for(const b of[-N,0,N]){if(x+a+R<0||x+a-R>N||y+b+R<0||y+b-R>N)continue;k.save();k.translate(x+a,y+b);f();k.restore()}};
 const glow=(x,y,R,col,a)=>wr(x,y,R,()=>{const g=k.createRadialGradient(0,0,0,0,0,R);g.addColorStop(0,`rgba(${col},${a})`);g.addColorStop(1,`rgba(${col},0)`);k.fillStyle=g;k.fillRect(-R,-R,R*2,R*2)});
 const ST=[.12,.45,.80];for(const s of ST)for(let i=0;i<26;i++){glow((i+r())*m,s*N+(r()-.5)*m,(1.6+r()*1.6)*m,'255,128,44',.20);if(i%2)glow(((s+.18)%1)*N+(r()-.5)*m,(i+r())*m,(1.2+r()*1.3)*m,'255,110,36',.13)}
 for(const s of ST)for(const d of[-1,1])for(let i=0;i<10;i++){if(r()<.10)continue;const x=(i+.5+(r()-.5)*.2)*2.6*m,y=s*N+d*(2.35+r()*.2)*m,w=(1.05+r()*.12)*m,h=(.92+r()*.12)*m,q=r();wr(x,y,w*1.6,()=>{const g=k.createRadialGradient(0,-d*h*.8,0,0,-d*h*.8,w*1.7);g.addColorStop(0,'rgba(255,196,110,.95)');g.addColorStop(.4,'rgba(255,120,40,.42)');g.addColorStop(1,'rgba(255,90,20,0)');k.fillStyle=g;k.fillRect(-w*1.7,-w*1.7,w*3.4,w*3.4);
   const cc=q<.62?['#c02a12','#ffb95a']:q<.85?['#d98a26','#ffe2a0']:['#8f1a0c','#ff7a34'];for(let j=0;j<6;j++){k.fillStyle=cc[j%2];k.globalAlpha=.80;k.fillRect(-w+j*w/3,-h,w/3+.5,h*2)}k.globalAlpha=1;const g2=k.createLinearGradient(0,-h*d,0,h*d);g2.addColorStop(0,'rgba(255,220,150,.42)');g2.addColorStop(.5,'rgba(0,0,0,.10)');g2.addColorStop(1,'rgba(0,0,0,.72)');k.fillStyle=g2;k.fillRect(-w,-h,w*2,h*2)})}
 for(let i=0;i<1500;i++){const s=ST[r()*3|0],v=r()<.72,x=r()*N,y=v?s*N+(r()+r()-1)*1.35*m:r()*N,q=r();wr(x,y,6,()=>{k.fillStyle=`rgba(20,8,4,.75)`;k.beginPath();k.arc(0,0,.20*m,0,TAU);k.fill();if(q<.42){k.fillStyle=q<.12?'rgba(255,248,232,1)':q<.30?'rgba(255,190,96,1)':'rgba(255,84,30,1)';k.beginPath();k.arc(r()*3,r()*3,1.3+r()*1.5,0,TAU);k.fill()}})}return c}
// 对联：红底洒金、双线边、四个大字。R 字和边（金）、G 洒金、B 纸的深浅
const SCW=512,SCH=1290;
function scrCv(t){const[c,k]=cv2(SCW,SCH,'#000'),r=sdr(17);k.globalCompositeOperation='lighter';k.fillStyle='rgb(0,0,120)';k.fillRect(0,0,SCW,SCH);for(let i=0;i<420;i++){const s=1.5+Math.pow(r(),3)*9,x=r()*SCW,y=r()*SCH,a=r()*3;k.save();k.translate(x,y);k.rotate(a);k.fillStyle=`rgb(0,${90+r()*165|0},0)`;k.beginPath();for(let j=0;j<5;j++){const b=j/5*TAU+r()*.6,q=s*(.6+.5*r());k[j?'lineTo':'moveTo'](Math.cos(b)*q,Math.sin(b)*q)}k.closePath();k.fill();k.restore()}
 k.globalCompositeOperation='source-over';k.strokeStyle='rgb(255,0,120)';k.lineWidth=9;k.strokeRect(22,22,SCW-44,SCH-44);k.lineWidth=3;k.strokeRect(38,38,SCW-76,SCH-76);
 for(const[x,y,a,b]of[[38,38,1,1],[SCW-38,38,-1,1],[38,SCH-38,1,-1],[SCW-38,SCH-38,-1,-1]]){k.save();k.translate(x,y);k.scale(a,b);spiral(k,34,34,20,1.4,1,PI,5);k.restore()}
 k.fillStyle='rgb(255,0,120)';k.textAlign='center';k.textBaseline='middle';k.font='900 292px "Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';[...t].slice(0,4).forEach((h,i)=>{const y=SCH*(.5+(i-1.5)*.228);k.lineWidth=7;k.strokeText(h,SCW/2,y);k.fillText(h,SCW/2,y)});return c}

// —— 上色 ——
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
// 雾：越低越浓，颜色就是后面那一片糊掉的灯火；越往下，底下的灯照上来越多
const AIR=`uniform sampler2D uBk;uniform vec2 uPx;uniform vec4 uFg;
float fogT(vec3 w){float d=length(uCam-w),a=exp(-(uCam.y-uFg.z)*uFg.y),b=exp(-(w.y-uFg.z)*uFg.y),y=(uCam.y-w.y)*uFg.y,m=abs(y)>.02?(b-a)/y:b;return exp(-uFg.x*d*m);}
vec3 air(vec3 c,vec3 w){return mix(textureLod(uBk,gl_FragCoord.xy*uPx,3.4).rgb*1.05,c,fogT(w));}
vec3 und(vec3 w,vec3 N){return vec3(1.,.40,.12)*uAmb*(.030+.30*exp(-(w.y-uFg.z)*.42))*max(.42-N.y*.62,0.);}
`;
// 天、远远一圈的楼、底下的庙会，先拍在一张小图上（三分之一大）：背景、雾的颜色都用它
const FCL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uNz,uPan,uMk;uniform vec3 uCam,uF,uR,uU;uniform vec4 uPj,uFg;uniform float uT,uK,uGl,uLo;
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);const float GY=-9.63;float e=d.y,az=atan(d.x,-d.z),hz=max(length(d.xz),1e-3);
 vec3 hc=vec3(1.,.36,.105),c=mix(vec3(.0007,.0008,.0018),vec3(.0030,.0027,.0044),exp(-max(e,0.)*5.))+hc*(.050*exp(-max(e,0.)*15.)+.0085*exp(-max(e,0.)*4.))*uGl;
 {float n=texture(uNz,vec2(az*.5,e*1.6)+uT*.0011).w;c+=hc*.018*smoothstep(.45,.85,n)*exp(-max(e,0.)*6.)*uGl;}
 // 远远一圈的楼
 float v=(uCam.y+e/hz*64.-GY)/22.;if(v>0.&&v<1.){vec4 p=textureLod(uPan,vec2(az*.4775,1.-v),1.6);vec3 a=p.rgb/max(p.a,.02);a*=a;float l=max(a.r,a.g);c=mix(c,a*(.16+1.5*l*l)*uGl+hc*.010*uGl,min(p.a,1.)*smoothstep(1.,.92,v));}
 // 底下的街
 if(e<-.006){float t=(GY-uCam.y)/e;vec2 p=(uCam+d*t).xz;p=mat2(.8910,.4540,-.4540,.8910)*p;float l=log2(max(t*uLo,1.));vec3 a=textureLod(uMk,p*.05263+vec2(.31,.12),min(l+2.65,7.)).rgb;a*=a;float w=max(a.r,a.g),z=textureLod(uNz,p*.0135+.27,0.).w,zz=smoothstep(.36,.60,z);vec3 g=(a*(.07+.40*w)*mix(.16,1.,zz)+hc*.006)*uGl;g*=mix(.30,1.,smoothstep(-.12,-.62,e));float f=smoothstep(-.13,-.010,e);g=mix(g,hc*.060*uGl,f);
  c=mix(g,c,smoothstep(-.022,-.006,e));}
 // 薄雾：两层慢慢飘的，底下的灯照亮
 for(int i=0;i<2;i++){float y=i==0?-7.4:-5.2,t=(y-uCam.y)/min(e,-.02);if(t<=0.||e>-.02)continue;vec2 p=(uCam+d*t).xz;float n=textureLod(uNz,p*(.028+.013*float(i))+uT*vec2(.0035,.0018)*(1.+float(i)),1.).w*.62+textureLod(uNz,p*.083-uT*vec2(.004,.002),1.).w*.38,m=smoothstep(.36,.78,n)*uFg.w*(i==0?.60:.34)*smoothstep(-.03,-.20,e)*exp(-t*.012);c=mix(c,hc*(.052+.075*n)*uGl,m);}
 o=vec4(max(c,0.)*uK,1.);}`;
// 把那张小图铺到画面上：九点抹平
const FBG=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uK,uT;uniform vec3 uF,uR,uU;uniform vec4 uPj;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture(uS,u+vec2(x,y)*uP*.95).rgb*(2.-abs(float(x)))*(2.-abs(float(y)));c/=16.;
 vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(d.y>.10){vec2 p=vec2(atan(d.x,-d.z),d.y)*40.,i=floor(p),f=fract(p)-.5;float h=h21(i+7.3),s=h21(i*1.7+3.1);vec2 g=(vec2(h21(i+2.2),h21(i+9.7))-.5)*.7;c+=vec3(.85,.90,1.)*exp(-dot(f-g,f-g)*(300.+900.*s))*step(.84,h)*(.06+.4*s*s)*(.75+.25*sin(uT*(1.+2.*s)+h*40.))*smoothstep(.10,.30,d.y);}
 o=vec4(c*uK,1.);}`;
// 失焦的灯：一颗一颗圆圆的光斑。aD 位置、大小；aE 颜色、多亮
const VBK=HEAD+`in vec2 aP;in vec4 aD,aE;uniform mat4 uVP;uniform float uAs;out vec2 u;out vec4 c;void main(){u=aP*2.-1.;c=aE;vec4 q=uVP*vec4(aD.xyz,1.);float s=aD.w;c.a*=smoothstep(2.,6.,q.w);q.xy+=u*s*vec2(uAs,1.)*q.w;gl_Position=q;}`,
 FBK=HEAD+`in vec2 u;in vec4 c;out vec4 o;void main(){float r=length(u),a=smoothstep(1.,.86,r)*(.62+.38*smoothstep(.55,.95,r));o=vec4(c.rgb*c.a*a,0.);}`;
// —— 挂灯笼的绳子：aP.x 沿着绳子 0..1，aP.y 哪一边；aD 起点＋垂多少，aE 终点＋多粗 ——
const SLK=`// 灯笼：大红的绢，里面点着一团火：正对着看最亮，往边上、往上下越来越深
vec3 silk(vec3 L,float nv,float A,float n,float k,float au){float y=clamp((L.y+.42)/.35,-1.,1.),rb=cos(atan(L.x,L.z)*12.),h=pow(nv,1.35)*exp(-pow((y+.12)/.78,2.)*1.1)*(.86+.28*n)*(.93+.07*rb)*mix(.5,1.,A),h2=h*h;return(mix(vec3(1.,.030,.007),vec3(1.,.30,.045),au)*(.075+.46*h)+mix(vec3(1.,.20,.030),vec3(1.,.55,.15),au)*h2*.95+mix(vec3(1.,.60,.24),vec3(1.,.82,.50),au)*h2*h2*h*1.25)*k;}
`;
const VRP=HEAD+`in vec2 aP;in vec4 aD,aE;uniform mat4 uVP;uniform vec3 uCam;out vec3 vW;out float vY;void main(){float s=aP.x;vec3 w=mix(aD.xyz,aE.xyz,s);w.y-=4.*aD.w*s*(1.-s);vec3 t=aE.xyz-aD.xyz;t.y-=4.*aD.w*(1.-2.*s);vec3 x=normalize(cross(t,uCam-w));w+=x*(aP.y*2.-1.)*aE.w;vW=w;vY=aP.y*2.-1.;gl_Position=uVP*vec4(w,1.);}`;

// —— 场景的东西：一份模型很多个。aD 位置、大小；aE 转向（四元数）；aF = (多亮, 高度另外乘多少, 种子, 第几种颜色) ——
const VS0=f=>HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE,aF;uniform mat4 uVP,uSM;uniform vec4 uSk;${f?'':'out vec3 vL,vW,vS,vN;out vec4 vC;flat out vec4 vK;flat out mat3 vR;'}
mat3 qm(vec4 q){vec3 a=q.xyz*2.,b=q.xyz*a;float xy=q.x*a.y,xz=q.x*a.z,yz=q.y*a.z;vec3 w=q.w*a;return mat3(1.-b.y-b.z,xy+w.z,xz-w.y,xy-w.z,1.-b.x-b.z,yz+w.x,xz+w.y,yz-w.x,1.-b.x-b.y);}
// 鼓皮：凹下去，再一圈一圈往外荡
float sk(float r){float q=clamp(1.-r*r/2.016,0.,1.);float d=-uSk.x*(.10*q+.26*q*q*q);float w=r-uSk.y*2.4;return d+uSk.z*.030*exp(-w*w*9.)*cos(w*16.)*smoothstep(1.42,1.2,r);}
void main(){mat3 M=qm(aE);vec3 S=vec3(1.,aF.y,1.),p=aP,n=aN;if(uSk.w>.5){float r=length(p.xz),e=.012;p.y+=sk(r);float g=(sk(r+e)-sk(max(r-e,0.)))/(e*2.);n=normalize(vec3(-g*p.x/max(r,1e-3),1.,-g*p.z/max(r,1e-3)));}
 vec3 w=aD.xyz+M*(p*S*aD.w);${f?'':'vL=aP;vW=w;vN=M*(n/S);vC=aC;vK=aF;vR=M;vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;'}gl_Position=uVP*vec4(w,1.);}`;
const FSO=HEAD+ENV+SHD+GLD+TW+AIR+SLK+`in vec3 vL,vW,vS,vN;in vec4 vC;flat in vec4 vK;flat in mat3 vR;out vec4 o;uniform float uKd,uGl;uniform vec2 uPf;
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);bool bk=dot(N,V)<0.;if(bk)N=-N;vec3 B=N*vR,w3=trw(B),c;float A=vC.w,bq=vC.x,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vC.z+.5);vec3 f1=tri(vL*2.1,w3)-.5,f2=trs(vL*.7,w3),un=und(vW,N);
 float nl=max(dot(N,uKey),0.);
 if(m==1){ // 金
  N=normalize(N+f2*.035+f1*.016);vec3 F0=vec3(1.,.672,.235);float pat=clamp((1.-A)*1.0+cc*1.05,0.,1.);F0=mix(F0,F0*vec3(.22,.12,.055),pat);c=gold(N,V,vW,vS,F0,mix(.15,.42,pat),A,1.6)*(1.+.40*cx)+F0*un*1.3;if(uKd<.5&&vK.x>.001)c+=vec3(1.,.60,.19)*vK.x*(.10+.55*pow(nv,2.))*A;}
 else if(m==0){ // 红绒：迎着光是深的，斜斜看过去发亮，一根一根短短的绒
  float n=tw(vL*vec3(9.,9.,9.),w3),n2=tw(vL*1.3+.2,w3);vec3 al=vec3(.300,.0095,.0125)*(.66+.68*n)*(.80+.40*n2)*(1.-.45*cc);float sh=shadow(vS,.0016,2.2),wr=max((dot(N,uKey)+.35)/1.35,0.);
  c=al*(uKeyC*wr*mix(.10,1.,sh)*.34+mix(vec3(.13,.07,.045),vec3(.16,.14,.13),N.y*.5+.5)*uAmb*A+dif(vW,N)*1.2+un)+vec3(.95,.075,.055)*pow(1.-nv,2.2)*(uKeyC*(.018+.050*sh)+.045*uAmb+dif(vW,N)*.4)*(.5+n)*A;c+=vec3(1.,.42,.12)*vK.x*.020;}
 else if(m==2)c=vec3(.006,.0045,.0036)*uAmb+.03*env(reflect(-V,N),.3);
 else if(m==3||m==4){ // 黑漆、朱漆
  Sf s;s.alb=(m==4?vec3(.42,.017,.0085):vec3(.0085,.0068,.0066))*(.78+.44*tw(vL*vec3(1.1,.5,1.1),w3))*(1.-.5*cc);s.F0=vec3(.05);s.em=vec3(0.);s.N=normalize(N+f2*.045);s.ro=m==4?.16:.11;s.ao=A;c=lit(s,vW,vS,1.6)+s.alb*un*(m==4?1.4:2.5);}
 else if(m==5){ // 鼓皮：很厚的牛皮，晒得发亮；中间一圈金色的花
  float n=tw(vL*.62,w3),n2=tw(vL*2.7+.4,w3),n3=tw(vL*9.,w3);vec3 al=vec3(.80,.655,.440)*(.72+.42*n)*(.86+.28*n2);al=mix(al,vec3(.62,.40,.17),smoothstep(1.18,1.42,length(vL.xz))*.7);float g=smoothstep(.12,.55,bq);Sf s;s.alb=al*(1.-.35*cc);s.F0=vec3(.045);s.em=vec3(0.);s.N=normalize(N+(tri(vL*6.,w3)-.5)*.10+f2*.10);s.ro=.42+.14*n3;s.ao=A;c=lit(s,vW,vS,2.4)+s.alb*(un+dif(vW,N)*.5);if(g>.01)c=mix(c,gold(normalize(N+f2*.05),V,vW,vS,vec3(1.,.64,.21),.30,A,2.)*.85,g*.75);}
 else if(m==6){ // 叶子、竹子：薄薄的，背后有光会透过来
  vec3 al=mix(mix(vec3(.062,.265,.018),vec3(.42,.62,.13),cx),vec3(.016,.105,.0065),cc)*(.78+.44*tw(vL*3.,w3));N=normalize(N+(tri(vL*5.,w3)-.5)*.22);float sh=shadow(vS,.0022,1.8),wr=max((dot(N,uKey)+.25)/1.25,0.),bl=max(-dot(N,uKey),0.);
  c=al*(uKeyC*(wr*mix(.10,1.,sh)*.34+bl*.13)+mix(vec3(.14,.085,.05),vec3(.17,.16,.14),N.y*.5+.5)*uAmb*A+dif(vW,N)*1.2+un*1.3)+pow(al,vec3(.72))*vec3(.8,1.,.35)*pow(1.-nv,2.)*uKeyC*.030;vec3 R=reflect(-V,N);c+=(.045+.8*fr)*(env(R,.10)*1.25*A+uKeyC*sh*nl*min(ggx(max(dot(N,normalize(V+uKey)),0.),.26),12.)*.12);}
 else if(m==7&&uKd>.5&&uKd<1.5){ // 灯笼：大红的绢，里面点着灯；每四盏有一盏是金的
  c=silk(vL,nv,A,tw(vL*3.,w3),vK.x,vK.w)+(.045+.9*fr)*env(reflect(-V,N),.06)*.9;}
 else if(m==7||m==9){ // 红绸、红纸：7 有光泽，9 是爆竹碎纸（有的是金箔）
  bool au=m==9&&vK.w>.5;vec3 al=au?vec3(.95,.58,.16):vec3(.52,.0125,.0125)*(1.-.45*cc)*(.82+.36*tw(vL*4.,w3));float sh=shadow(vS,.0018,1.8),wr=max((dot(N,uKey)+.25)/1.25,0.);vec3 R=reflect(-V,N);
  c=al*(uKeyC*(wr*mix(.10,1.,sh)*.34+max(-dot(N,uKey),0.)*.08)+mix(vec3(.14,.08,.05),vec3(.17,.15,.14),N.y*.5+.5)*uAmb*A+dif(vW,N)*1.2+un*1.3);if(au)c+=vec3(1.,.66,.24)*env(R,.18)*.9;else c+=vec3(1.,.26,.18)*(env(R,.34)*.16*A+pow(1.-nv,3.)*.05)+(.04+.6*fr)*env(R,.16)*.8*A+uKeyC*sh*nl*min(ggx(max(dot(N,normalize(V+uKey)),0.),.30),9.)*vec3(.050,.022,.018);}
 else{ // 8 台子：黑漆地板，擦得很亮
  float n=tw(vL*vec3(.5,.5,.5),w3),r=length(vL.xz);vec3 al=vec3(.020,.0125,.0095)*(.7+.6*n);float sh=shadow(vS,.0018,3.),q=smoothstep(.006,.0,abs(fract(vL.z*2.2)-.5)/2.2-.0);al*=1.-.7*q;Sf s;s.alb=al;s.F0=vec3(.05);s.em=vec3(0.);s.N=normalize(N+f2*.02);s.ro=.17;s.ao=A;c=lit(s,vW,vS,2.6)+al*un*2.;float g=max(smoothstep(.020,.012,abs(r-2.45)),smoothstep(.010,.005,abs(r-2.32)));if(g>.01)c=mix(c,gold(N,V,vW,vS,vec3(1.,.66,.23),.20,A,2.),g);}
 c=air(c,vW);o=vec4(keep(c)*uDim,uKd>2.5?smoothstep(uPf.x,uPf.y,vW.y):1.);}`;
// 远的灯笼：拍在后面那张小图里，自然就糊了
const FLB=HEAD+ENV+TW+SLK+`in vec3 vL,vW,vS,vN;in vec4 vC;flat in vec4 vK;flat in mat3 vR;out vec4 o;uniform float uK,uGl;void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),.03);int m=int(vC.z+.5);vec3 c;if(m==7){c=silk(vL,nv,vC.w,.5,vK.x,vK.w)+(.045+.9*pow(1.-nv,5.))*env(reflect(-V,N),.1)*.9;}else if(m==1)c=vec3(1.,.64,.21)*env(reflect(-V,N),.22);else c=vec3(.006,.004,.003);
 float d=length(uCam-vW);c=mix(c,vec3(1.,.36,.105)*.055*uGl,1.-exp(-max(d-9.,0.)*.020));o=vec4(c*uK,1.);}`;
const FRB=HEAD+`in vec3 vW;in float vY;out vec4 o;void main(){o=vec4(.016,.0060,.0026,1.);}`;

// —— 醒狮：每个零件一根骨头（布身、尾巴是一串骨头，两根之间慢慢过去） ——
const NBN=53,NSP=16,NTL=8;
// 毛色：[布, 毛, 第二种毛]
const COAT=[[[.470,.0105,.0110],[.900,.440,.040],[.93,.875,.78]],[[.700,.610,.480],[.950,.905,.820],[.93,.885,.80]],[[.0085,.050,.390],[.024,.175,.800],[.92,.89,.84]],[[.125,.0140,.330],[.330,.075,.760],[.92,.88,.84]],[[.0055,.150,.060],[.024,.430,.135],[.93,.90,.80]],[[.640,.105,.0070],[.980,.270,.016],[.95,.88,.78]],[[.660,.120,.230],[.950,.330,.460],[.95,.89,.86]],[[.0090,.0080,.0090],[.022,.019,.021],[.90,.500,.095]]];
const CTU=new Float32Array(8*9);COAT.forEach((c,i)=>c.forEach((v,j)=>CTU.set(v,(i*3+j)*3)));
const BON=`uniform vec4 uBn[${NBN*3}];uniform float uSm;
void bone(vec2 e,vec3 p,out vec3 w,out mat3 R){if(uSm>.001&&e.x<.0059){vec3 h=p;h.z+=step(.002,e.x)*.1;float q=smoothstep(.09,.27,abs(h.x))*smoothstep(.0,.15,h.z)*exp(-pow((h.y+.03)/.13,2.))*uSm;p.y+=.062*q+.026*uSm*smoothstep(.24,.30,h.y)*smoothstep(.47,.38,h.y)*smoothstep(.20,.32,h.z);p.x+=.016*q*sign(p.x);}int i=int(e.x*255.+.5)*3;vec4 a=uBn[i],b=uBn[i+1],c=uBn[i+2],q=vec4(p,1.);if(e.y>.001){a=mix(a,uBn[i+3],e.y);b=mix(b,uBn[i+4],e.y);c=mix(c,uBn[i+5],e.y);}w=vec3(dot(a,q),dot(b,q),dot(c,q));R=transpose(mat3(a.xyz,b.xyz,c.xyz));}
// 身体和尾巴的点只记得离骨头多远，这里加回去从头到尾走了多远（毛和布纹才不会拉成一长条）
vec3 bnd(vec2 e,vec3 p){float b=e.x*255.;if(b>26.5)p.z-=b>43.5?2.+(b-44.+e.y)*.0525:(b-27.+e.y)*.0594;return p;}
`;
const VLN=f=>HEAD+OCD+BON+`in vec3 aP;in vec2 aN;in vec4 aC;in vec2 aD;in vec2 aE;uniform mat4 uVP,uSM;${f?'':'out vec3 vL,vW,vS;centroid out vec3 vN;centroid out vec4 vC;flat out float vM;flat out float vB;flat out mat3 vR;'}
void main(){vec3 w;mat3 R;bone(aE,aP,w,R);${f?'':`vL=bnd(aE,aP);vW=w;vN=R*octd(aN);vR=mat3(normalize(R[0]),normalize(R[1]),normalize(R[2]));float k=floor(aC.y*255.+.5),m=floor(k/32.);vM=m;vB=floor(aE.x*255.+.5);vC=vec4(aC.x,(k-m*32.-16.)/15.,aC.z,aC.w);vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
// 换毛色：新颜色从头推到尾巴，前缘一圈细细的金光
const WIP=`uniform vec3 uCt[6];uniform vec4 uCm;float wipe(float q,out float g){float f=q-uCm.x;g=uCm.y*exp(-f*f*5200.);return smoothstep(.012,-.012,f);}
`;
const FLN=HEAD+ENV+SHD+GLD+TW+AIR+WIP+`in vec3 vL,vW,vS;centroid in vec3 vN;centroid in vec4 vC;flat in float vM;flat in float vB;flat in mat3 vR;out vec4 o;uniform vec4 uEy;
void main(){int m=int(vM+.5);vec3 V=normalize(uCam-vW),N=normalize(vN);if(vB>2.5&&vB<4.5&&(m==3||m==4)){vec3 q=normalize(vL);if(dot(q,N*vR)>.80)N=vR*q;}float A=vC.x,cu=vC.y;if(uEy.z>.01&&vB>2.5&&vB<4.5){vec3 q=normalize(vL);float e=q.y-mix(-1.15,.20-.72*q.x*q.x,uEy.z);if(e<0.){m=e>-.13?1:0;cu=e>-.13?0.:.9;A=mix(.55,1.,smoothstep(-.9,-.1,e));N=normalize(N+vR*vec3(0.,1.,.25)*(.75*exp(e*11.)));}else A*=mix(.30,1.,smoothstep(0.,.20,e));}
 if(dot(N,V)<0.)N=-N;vec3 B=N*vR,w3=trw(B),c;float cc=clamp(-cu,0.,1.),cx=clamp(cu,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.),wg;float wn=wipe(vC.z,wg);
 vec3 f1=tri(vL*3.1,w3)-.5,f2=trs(vL*1.1,w3),un=und(vW,N);float nl=max(dot(N,uKey),0.),sh=shadow(vS,.0014+.0022*(1.-nl),1.8);vec3 amb=mix(vec3(.170,.088,.050),vec3(.155,.145,.150),N.y*.5+.5)*uAmb,R=reflect(-V,N);float so=clamp(pow(nv+A,exp2(-16.*.10-1.))-1.+A,0.,1.);
 if(m==1){vec3 F0=vec3(1.,.672,.235);N=normalize(N+f2*.04+f1*.018);float pat=clamp(cc*1.05+.70*(1.-A)*(1.-A),0.,1.);F0=mix(F0,F0*vec3(.20,.110,.050),pat);c=gold(N,V,vW,vS,F0,mix(.14,.44,pat*.8),A,1.8)*(1.+.40*cx)+F0*un*1.2;}
 else if(m==5){ // 额头的小镜子：照得到前面一片亮的
  vec3 r2=reflect(-V,normalize(N+f2*.02));c=vec3(.92,.96,1.)*(env(r2,.03)*1.25+mix(vec3(.030,.030,.038),vec3(.34,.36,.40),smoothstep(-.35,.75,r2.y)))*mix(.5,1.,A)+uKeyC*sh*min(ggx(max(dot(N,normalize(V+uKey)),0.),.08),30.)*.03;}
 else{
  vec3 al;float ro=.10,F1=.048,ct=1.;
  if(m==0){ // 布：绷紧的缎面上了一层漆；鳞片的棱照到灯会泛金光
   vec3 a=mix(uCt[0],uCt[3],wn);float n=tw(vL*1.7,w3),fb=texture(uNz,vL.xz*vec2(34.,9.)+vL.y*7.).x;al=a*(.80+.40*n)*(.90+.20*fb);float pat=clamp(cc*1.0+.60*(1.-A)*(1.-A),0.,1.);al=mix(al,al*al*vec3(.85,.75,.75),pat*.75);al*=1.+.45*cx;float lac=smoothstep(.84,.94,cu);ct=mix(.62,1.1,lac);ro=mix(.20,.09,lac);}
  else if(m==2)al=vec3(.0085,.0060,.0058);
  else if(m==3)al=vec3(.88,.845,.765)*(1.-.35*cc);
  else if(m==4)al=vec3(.0065,.0048,.0045);
  else if(m==6)al=vB>14.5?vec3(.80,.150,.155)*(1.-.5*cc):mix(vec3(.105,.0045,.0060),vec3(.66,.034,.038),cx)*(1.-.5*cc);
  else al=vec3(.86,.80,.66)*(1.-.45*cc);
  // 晕圈的眼睛：黑眼珠变成一圈一圈的线
  if(uEy.x>.01&&vB>${2.5}&&vB<4.5&&(m==3||m==4)&&vL.z>.02){vec2 q=vL.xy/.082;float r=length(q),a=atan(q.y,q.x)*(vB<3.5?1.:-1.),s=fract(r*2.6-a/6.2832-uEy.y);float ln=smoothstep(.30,.36,s)*smoothstep(.80,.74,s)*smoothstep(1.,.93,r);al=mix(al,mix(vec3(.88,.845,.765),vec3(.0065,.0048,.0045),ln),uEy.x);}
  float wr=max((dot(N,uKey)+.30)/1.30,0.);wr*=wr;c=al*(uKeyC*(nl*mix(.06,1.,sh)*.215+wr*.050)+amb*A+dif(vW,N)*1.15+un*1.3);
  if(m==0){vec3 sc=pow(al,vec3(.62));c+=sc*(env(R,.42)*.30*A+pow(1.-nv,2.6)*(.08*uAmb+uKeyC*.022*(.35+.65*sh)));c+=vec3(1.,.62,.20)*env(R,.20)*(.050+.34*cx*cx)*A;}
  if(m==6){if(vB>14.5)ro=.24;else{so*=.45*A;if(cx>.3)ro=.14;}}
  float F=(F1+.952*fr)*ct;c=c*(1.-F)+F*(env(R,ro*.55)*(m==4?2.6:1.9)*so+lan(vW,R,max(ro,.07))*1.5+uKeyC*sh*nl*min(ggx(max(dot(N,normalize(V+uKey)),0.),max(ro,.09)),26.)*.16/(nv*.75+.25));}
 c+=vec3(1.,.62,.20)*wg*1.6;c=air(c,vW);o=vec4(keep(c)*uDim,1.);}`;

// —— 毛：同一块底皮画十几层，一层比一层高，每一层只留下毛的横切面 ——
// 两张立体的小图（开机时算）：uFx 一根一根的毛（离最近那一根多远、那一根的号码），uCl 一撮一撮（往哪边靠拢、离中心多远）
const FUX=HEAD+`in vec2 u;out vec4 o;uniform float uZ,uN;uniform int uK;
vec3 h3(vec3 p){p=mod(p,uN);p=fract(p*vec3(.1031,.1030,.0973)+.137*float(uK));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
void main(){vec3 p=vec3(u,uZ)*uN,i=floor(p),f=p-i,bd=vec3(0.);float b=9.,id=0.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z),r=h3(i+g),d=g+.18+.64*r-f;float l=dot(d,d);if(l<b){b=l;bd=d;id=fract(r.x*7.31+r.y*3.17+r.z*5.7);}}
 b=sqrt(b);o=uK==0?vec4(b,id,0.,1.):vec4(bd*.5+.5,b);}`;
// fin：毛底皮每一条边立起来的一片（两头的资料都带着，aQ = 哪一头、多高）；切到的是同一团毛
const VFU=(f,fin)=>HEAD+OCD+BON+`in vec3 aP;in vec2 aN;in vec4 aC;in vec2 aD;in vec2 aE;${fin?'in vec3 bP;in vec2 bN;in vec4 bC;in vec2 bD;in vec2 bE;in vec2 aQ;':''}uniform mat4 uVP,uSM;uniform vec4 uSw[8],uFu;uniform vec3 uCam;${f?'':'centroid out vec3 vL,vW,vS,vN,vT,vD;centroid out vec4 vA;flat out float vM;'}
void main(){${fin?'bool z=aQ.x>.5;vec3 P=z?bP:aP;vec2 No=z?bN:aN,Co=z?bD:aD,E=z?bE:aE;vec4 C=z?bC:aC;':'vec3 P=aP;vec2 No=aN,Co=aD,E=aE;vec4 C=aC;'}vec3 w;mat3 R;bone(E,P,w,R);float k=floor(C.y*255.+.5),m=floor(k/32.),L=(k-m*32.)/31.*.20*uFu.y,t=${fin?'aQ.y':f?'uFu.z':'1.-float(gl_InstanceID)/uFu.x'};vec3 n=normalize(R*octd(No)),c=normalize(R*octd(Co));vec4 sw=uSw[int(C.w*255.+.5)];${fin?'if(abs(dot(n,normalize(uCam-w)))>.82)L=0.;':''}
 vec3 g=sw.xyz+vec3(0.,-.20,0.)+vec3(sin(uFu.w*1.7+w.x*3.+w.y*4.),0.,cos(uFu.w*1.3+w.z*3.5))*.030,d=normalize(mix(n,c,.25+.60*t)),q=d*t+g*t*t;float l=length(q);q*=min(1.,t/max(l,1e-4));vec3 p=w+q*L;
 ${f?'':`vec3 V=normalize(uCam-p),T=normalize(mix(n,c,.35+.65*t)+g*1.7*t);float nv=max(abs(dot(n,V)),.16);${fin?'vD=vec3(0.);':'vD=transpose(R)*(T-V*dot(n,T)/nv*sign(dot(n,V)+1e-5))*L;{float q=length(vD),x=L*1.6;vD*=min(1.,x/max(q,1e-5));}'}
 vL=bnd(E,P);vW=p;vN=n;vT=T;vA=vec4(C.x,C.z,t,L);vM=m;vec4 s=uSM*vec4(p,1.);vS=s.xyz*.5+.5;`}gl_Position=uVP*vec4(p,1.);}`;
const FFU=fin=>HEAD+`precision highp sampler3D;
`+ENV+SHD+AIR+WIP+`centroid in vec3 vL,vW,vS,vN,vT,vD;centroid in vec4 vA;flat in float vM;out vec4 o;uniform sampler3D uFx,uCl;uniform vec4 uFu;uniform vec2 uDn;uniform vec3 uRl[2];
void main(){float n=uFu.x,j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))${fin?'':'+vA.z*n*.618'}),t0=vA.z,t=${fin?'t0':'max(t0-j/n,0.)'};vec3 r=vL${fin?'':'+vD*(j/n)'};float gz=abs(dot(normalize(vN),normalize(uCam-vW)));
 vec4 k=texture(uCl,r*uDn.y);vec3 of=k.xyz*2.-1.;float cl=t*.52,kk=cl/(1.-cl),cd=k.w/(1.-cl);vec3 q=r-of/(uDn.y*4.)*kk*.62;
 vec2 s=texture(uFx,q*uDn.x).xy;float px=(length(dFdx(vL))+length(dFdy(vL)))*uDn.x*12.,rn=s.y,tip=mix(.62,1.,rn),tt=t/tip,rad=.60*(1.-.86*pow(min(tt,1.),1.5))*smoothstep(1.35,.75,cd*(.55+.45*t)*1.25),fw=.07+px*.35;
 float a=${fin?'':'t0<.5/n?1.:'}smoothstep(rad+fw,rad-fw,s.x)*step(tt,1.);${fin?'a*=smoothstep(.80,.50,gz)*smoothstep(.0,.06,t);':'a*=mix(1.,smoothstep(.06,.34,gz),smoothstep(.15,.45,t0));'}a=${fin?'':'t0<.5/n?1.:'}clamp(a+(j-.5)*.18*step(.02,a),0.,1.);if(a<.03)discard;
 vec3 N=normalize(vN),V=normalize(uCam-vW),T=normalize(vT+(vec3(rn,fract(rn*7.),fract(rn*13.))-.5)*.34);float wg,wn=wipe(vA.y,wg);int m=int(vM+.5);vec3 b=m==0?mix(uCt[1],uCt[4],wn):m==1?mix(uCt[2],uCt[5],wn):vec3(.90,.47,.075);
 // 根是深的，尖是亮的；一撮和一撮中间深一点
 float cr=smoothstep(1.05,.25,cd),oc=mix(.10,1.,pow(clamp(t*1.04,0.,1.),.85))*mix(.55,1.,clamp(vA.x,0.,1.))*mix(.62,1.,cr);vec3 al=b*(.72+.56*rn)*mix(.82,1.12,t);al=mix(al*al*1.1,al,clamp(.25+t*1.2,0.,1.));oc=pow(max(oc,.001),1.-.62*max(al.r,max(al.g,al.b))*step(.25,min(al.r,al.b)+.12));
 float nk=dot(N,uKey),sh=shadow(vS,.0035,1.8),wr=clamp(nk*.62+.42,0.,1.),tk=dot(T,uKey),tv=dot(T,V),sk=sqrt(max(1.-tk*tk,0.)),sv=sqrt(max(1.-tv*tv,0.));sh=mix(sh,1.,.12);
 vec3 H=normalize(uKey+V);float h1=dot(normalize(T-N*.10),H),h2=dot(normalize(T+N*.16),H),s1=pow(max(1.-h1*h1,0.),46.),s2=pow(max(1.-h2*h2,0.),11.);
 vec3 E=textureLod(uEv,oc2(normalize(N+vec3(0.,.25,0.))),5.).rgb*4.*uAmb;
 vec3 c=al*(uKeyC*wr*(.35+.65*sk)*sh*.40+E*.62+mix(vec3(.150,.075,.042),vec3(.120,.112,.116),N.y*.5+.5)*uAmb+dif(vW,N)*1.2+und(vW,N)*1.4)*oc;
 c+=uKeyC*sh*wr*(vec3(1.,.95,.86)*s1*.085+al*s2*.24)*oc*(.35+.9*rn);
 // 后面两盏灯：毛的边缘透光
 float rm=pow(1.-min(abs(dot(N,V)),1.),2.2);for(int i=0;i<2;i++){float f=max(dot(N,uRl[i])*.5+.5,0.),b2=pow(max(dot(-V,uRl[i])*.5+.5,0.),2.);c+=(al*.75+vec3(.22,.14,.06)*b)*vec3(1.,.80,.52)*(rm*f*1.15+f*f*b2*.35)*t*oc*uAmb;}
 c*=1.12;c+=vec3(1.,.62,.20)*wg*1.3*(.3+.7*t);c=air(c,vW);float mx=max(c.r,max(c.g,c.b));if(!(mx<99.))discard;c/=1.+max(mx-1.3,0.)*.25;o=vec4(max(c,0.)*uDim,a);}`.replace('void main(){','vec2 oc2(vec3 d){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;return oc(d);}\nvoid main(){');

// —— 金圈：贴着两个盘顶连成的线滑过去，像一圈烧着的金丝；后面拖一条很淡的线。aP.x 角度，aP.y 里外；uK：k 看得见多少、hot、种子 ——
const VRG=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uP,uP2;uniform vec4 uK;out vec2 u;out float vF;void main(){vec3 w;u=aP;if(uK.w<.5){float a=aP.x*6.2831853,r=uP.w+(aP.y*2.-1.)*.055;w=uP.xyz+vec3(cos(a)*r,0.,sin(a)*r);}else if(uK.w<1.5){float a=aP.x*6.2831853,r=uP.w;w=uP.xyz+vec3(cos(a)*r,aP.y*.085,sin(a)*r);}else{vec3 d=uP2.xyz-uP.xyz;vec3 x=normalize(cross(d,vec3(0.,1.,0.)));w=mix(uP.xyz,uP2.xyz,aP.x)+x*(aP.y*2.-1.)*.030;}vF=0.;gl_Position=uVP*vec4(w,1.);}`,
 FRG=HEAD+NOI+`in vec2 u;in float vF;out vec4 o;uniform vec4 uK;uniform float uT,uAl;void main(){float k=uK.x*uAl,h=uK.y;vec3 c;if(uK.w<.5){float y=(u.y*2.-1.)*.055,w=max(fwidth(y),.0004),a=u.x*6.2831853,n=.70+.30*sin(a*9.+uT*11.)*sin(a*5.-uT*7.);float l=smoothstep(.0062+w,.0062-w,abs(y)),g=exp(-abs(y)*88.);c=vec3(1.,.74,.32)*l*(3.4+2.6*h)*n+vec3(1.,.42,.09)*g*(.42+.25*h);}
 else if(u.y>=0.&&uK.w<1.5){float a=u.x*18.,n=vn(vec2(a,u.y*1.6-uT*2.6))*.62+vn(vec2(a*2.7,u.y*3.-uT*4.1))*.38,f=smoothstep(.34+.55*u.y,.62+.45*u.y,n)*(1.-u.y);c=vec3(1.,.50,.12)*f*(.75+.55*h);}
 else{float y=abs(u.y*2.-1.),w=max(fwidth(y),.01);c=vec3(1.,.58,.20)*(smoothstep(.14+w,.14-w,y)*.55+exp(-y*5.)*.10)*pow(u.x,2.2);}
 o=vec4(c*k,0.);}`;
// —— 对联：aP.x 横、aP.y 从上到下；uP 上轴中心＋展开多长，uX uY uZ 三个方向 ——
const VSC=f=>HEAD+`in vec2 aP;uniform mat4 uVP,uSM;uniform vec4 uP;uniform vec3 uX,uY,uZ;uniform vec4 uSc;${f?'':'out vec2 u;out vec3 vW,vN,vS;'}
vec3 pos(vec2 a){float s=a.y*uP.w,L=uSc.x,e=max(s-(uP.w-.16),0.)/.16;float z=.030*sin(s*3.6+uSc.y*1.9)*s*.8+.10*e*e*(1.-uSc.z);return uP.xyz+uX*(a.x-.5)*uSc.w-uY*(.012+s*(1.-.02*e))+uZ*(z+.018*(1.-4.*(a.x-.5)*(a.x-.5)));}
void main(){vec3 w=pos(aP);${f?'':`vec3 a=pos(aP+vec2(.02,0.))-pos(aP-vec2(.02,0.)),b=pos(aP+vec2(0.,.01))-pos(aP-vec2(0.,.01));vN=normalize(cross(b,a));u=vec2(aP.x,aP.y*uP.w/uSc.x);vW=w;vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
const FSC=HEAD+ENV+SHD+GLD+AIR+`in vec2 u;in vec3 vW,vN,vS;out vec4 o;uniform sampler2D uTx;uniform vec3 uX,uY;void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);bool bk=dot(N,V)<0.;if(bk)N=-N;vec4 z=texture(uTx,u);vec2 d=vec2(1./${512}.,1./${1290}.)*1.6;float hx=texture(uTx,u+vec2(d.x,0.)).r-texture(uTx,u-vec2(d.x,0.)).r,hy=texture(uTx,u+vec2(0.,d.y)).r-texture(uTx,u-vec2(0.,d.y)).r;float n=texture(uNz,u*vec2(1.3,3.2)).w,n2=texture(uNz,u*vec2(9.,22.)).x;
 float nl=max(dot(N,uKey),0.),sh=shadow(vS,.0020,2.2),g=bk?0.:smoothstep(.35,.65,z.r),fk=bk?0.:smoothstep(.20,.5,z.g)*(1.-g);vec3 al=vec3(.50,.0135,.0125)*(.80+.40*n)*(.92+.16*n2);vec3 c=al*(uKeyC*nl*mix(.12,1.,sh)*.34+mix(vec3(.16,.09,.06),vec3(.17,.15,.14),N.y*.5+.5)*uAmb+dif(vW,N)*1.2+und(vW,N))+.045*env(reflect(-V,N),.28);
 float ga=max(g,fk);if(ga>.003){vec3 Ng=normalize(N-uX*hx*1.1+uY*hy*1.1+(vec3(n2,n,texture(uNz,u*7.).y)-.5)*(fk>g?.7:.06));vec3 F0=vec3(1.,.700,.270);vec3 cg=gold(Ng,V,vW,vS,F0,.24,1.,1.8)*1.05+F0*(uKeyC*(.045+.045*nl*sh)+vec3(.085,.075,.060)*uAmb);c=mix(c,cg,ga);}
 c=air(c,vW);o=vec4(keep(c)*uDim,1.);}`;
// 绳子的颜色
const FRO=HEAD+ENV+AIR+`in vec3 vW;in float vY;out vec4 o;uniform float uGl;void main(){float z=sqrt(max(1.-vY*vY,0.));vec3 c=vec3(.060,.022,.010)*(uKeyC*.10+.35*uAmb)*(.35+.65*z)+vec3(1.,.36,.10)*.020*uGl;o=vec4(air(c,vW)*uDim,1.);}`;
// ===== 画面 3：东西放哪里、怎么动、画一格 =====
// ——— 给 4-game.js、5-ui.js 用的（说明在 画面.md） ———
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
// 程序全部一起交给显卡去编，不要一个等一个：progA 只是交出去，progW 等全部好了才查有没有错
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG','bP','bN','bC','bD','bE','aQ'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
// 一份模型很多个：m 是 Mesh.up() 的结果，cap 最多几个。每个 12 个数：位置大小、转向多亮、颜色种子
function inst(m,cap,m2){const a=new Float32Array(cap*12),b=buf(a.byteLength,gl.DYNAMIC_DRAW),va=m=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const[l,o]of[[3,0],[4,16],[5,32]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,48,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return v};const v=va(m),n=m.n;return{v,n,v2:m2?va(m2):v,n2:m2?m2.n:n,a,b,cap,c:0}}
const put12=(q,...x)=>{if(q.c<q.cap){q.a.set(x,q.c*12);q.c++}},sendI=q=>{if(q.c){gl.bindBuffer(gl.ARRAY_BUFFER,q.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,q.a,0,q.c*12)}};
const octS=(x,y,z)=>{const s=1/(Math.abs(x)+Math.abs(y)+Math.abs(z)||1);let u=x*s,v=y*s;if(z<0){const a=(1-Math.abs(v))*(u>=0?1:-1),b=(1-Math.abs(u))*(v>=0?1:-1);u=a;v=b}return[Math.round(u*32767),Math.round(v*32767)]};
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
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,4,9],tgt:[0,0,-3],fov:.7,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.12,fade:1,bl:.085,rad:0,rc:[.5,.5],ca:0,vig:.42,sat:1.06,ray:0,rayP:null,rayC:[1,.62,.26],wv:[0,0,0,0],wind:.12,fog:.5,dg:0,vp:null,rg:0};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const FLOOR=-9,GY=-9.63;                                          // GY 大鼓的脚站在哪里
const PO=Array.from({length:17},()=>({on:0,p:[0,0,0],r:.4,up:1,dip:0,wob:0,lit:0,last:0}));
const LN={on:false,p:[0,0,0],yaw:0,pit:0,rol:0,s:1,w:{stand:1,crouch:0,air:0,land:0,teeter:0,slip:0,fall:0,daze:0,rear:0},ch:0,mo:0,bl:0,ear:0,look:[0,0],eye:0,sq:0,c:0,c0:0,cm:1,t:0};
const RG={on:false,a:[0,0,0],b:[0,0,0],d:0,k:0,hot:0},DR={on:false,p:[0,0,0],hit:0,ring:0},QG={on:false,p:[0,0,0],sw:0,eat:0},SCR={on:false,p:[0,0,0],k:0,yaw:0},FC={on:false,k:0},LK={k:1},LV=[];let STX='';
// 对联上的四个字
function scrollText(t){if(t===STX&&G.scr)return;STX=t;if(!gl||!G.ok)return;const c=scrCv(t);if(!G.scr){G.scr=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.scr);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,SCW,SCH);mip(G.scr,gl.CLAMP_TO_EDGE);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4)}gl.bindTexture(gl.TEXTURE_2D,G.scr);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D)}
// —— 菜叶、红纸：会飘、会翻 ——
const LVM=340;
function leaves(p,n){for(let i=0;i<n;i++){const big=Math.random(),e=V3.nz(V3.sub(V.eye,p)),v=R(1.6,5.6),a=R(0,TAU),r=R(0,1.9),sd=i%2?1:-1;addL({x0:p[0],k:i%3,p:[p[0]+R(-.12,.12),p[1]+R(-.08,.08),p[2]+R(-.05,.1)],v:[e[0]*v+Math.cos(a)*r+sd*R(.5,2.4),e[1]*v+Math.sin(a)*r*.8+R(-.2,1.9),e[2]*v+R(-.5,.5)],w:[R(-6,6),R(-6,6),R(-6,6)],s:.50+.70*big*big,g:5.2,d:.95,L:R(1.8,3.2)})}}
function paper(p,n,x=1){for(let i=0;i<n;i++){const a=R(0,TAU),v=Math.sqrt(Math.random())*2.4*x;addL({k:3,p:[p[0]+R(-.9,.9)*Math.min(1,x+.4),p[1]+R(0,.3),p[2]+R(-.9,.9)*Math.min(1,x+.4)],v:[Math.cos(a)*v,R(1,4.4)*x,Math.sin(a)*v],w:[R(-9,9),R(-9,9),R(-9,9)],s:R(.7,1.35),g:2.3,d:1.7,L:R(3,5.5),au:Math.random()<.16?1:0,t0:R(0,9)})}}
function addL(o){if(LV.length>=LVM)LV.splice(LV.findIndex(q=>q.k===3)<0?0:LV.findIndex(q=>q.k===3),1);o.l=0;o.q=qEul(R(0,6),R(0,6),R(0,6));LV.push(o)}
const qEul=(a,b,c)=>Q.mul(Q.mul(Q.ax([0,1,0],a),Q.ax([1,0,0],b)),Q.ax([0,0,1],c)),spinQ=(s,h)=>{const[a,b,c,d]=s.q,[x,y,z]=s.w,p=a+h*(x*d+y*c-z*b),q=b+h*(y*d+z*a-x*c),r=c+h*(z*d+x*b-y*a),t=d-h*(x*a+y*b+z*c),l=1/Math.sqrt(p*p+q*q+r*r+t*t);s.q=[p*l,q*l,r*l,t*l]};
function sweep(){LV.length=0}
function stepG(dt){if(!(dt>0))return;for(let i=LV.length-1;i>=0;i--){const s=LV[i];s.l+=dt;const f=Math.exp(-dt*s.d);s.v[0]*=f;s.v[2]*=f;s.v[1]=s.v[1]*Math.exp(-dt*s.d*.6)-s.g*dt;if(s.k===3){const q=V.t*5+s.t0;s.v[1]=Math.max(s.v[1],-.85);if(s.v[1]<0){s.p[0]+=Math.cos(q)*.30*dt;s.p[2]+=Math.sin(q*.8)*.22*dt}}else s.v[1]=Math.max(s.v[1],-3.2);if(s.k<3&&s.l>.10){const x=s.p[0]-s.x0,e=.74-Math.abs(x);if(e>0)s.v[0]+=(x<0?-1:1)*(.25+e)*30*dt}for(let j=0;j<3;j++)s.p[j]+=s.v[j]*dt;
  // 掉到鼓面、桩顶就躺着
  let fl=GY+.03;if(DR.on&&Math.hypot(s.p[0]-DR.p[0],s.p[2]-DR.p[2])<1.45)fl=DR.p[1]+.012;if(s.p[1]<fl){s.p[1]=fl;s.v[0]*=.8;s.v[2]*=.8;s.v[1]=0;s.w=s.w.map(v=>v*.86)}spinQ(s,dt*.5);if(s.l>s.L||s.p[1]<LN.p[1]-7&&!DR.on)LV.splice(i,1)}}

// —— 醒狮的姿势（抄 model/rig.js，再加上几种） ——
// nk 脖子 [高,前后]，f0 f1 脊椎前后的坡度，hd 头 [点,转,歪]，up 头再抬多少，tl 尾巴 [抬,弯]，ft 四只脚 [x,y,z,脚尖往下]×4（右前 左前 右后 左后），po 膝盖往哪边（前、后）
const flat=a=>a.flat(9),PSE=(nk,f0,f1,hd,up,tl,ft,po)=>flat([nk,f0,f1,hd,up,tl,ft,po]);
const POSE={
 stand:PSE([.715,.300],.62,-1.42,[.05,0,0],.045,[1.05,.5],[[.13,0,.17,0],[-.13,0,.17,0],[.13,0,-.17,0],[-.13,0,-.17,0]],[[0,0,1],[0,0,1]]),
 crouch:PSE([.500,.330],.52,-1.24,[-.10,0,0],.03,[.9,-.4],[[.15,0,.18,0],[-.15,0,.18,0],[.15,0,-.17,0],[-.15,0,-.17,0]],[[0,0,1],[0,0,1]]),
 air:PSE([.78,.42],.12,-.34,[-.10,0,0],.03,[.5,-.3],[[.13,.42,.72,-.5],[-.13,.36,.66,-.5],[.13,.30,-.86,.9],[-.13,.24,-.80,.9]],[[0,-1,.4],[0,-1,.4]]),
 land:PSE([.545,.350],.86,-1.02,[-.12,0,0],.03,[1.35,.3],[[.14,0,.20,0],[-.14,0,.20,0],[.13,.13,-.22,.5],[-.13,.13,-.22,.5]],[[0,0,1],[0,0,1]]),
 teeter:PSE([.700,.330],.56,-1.36,[.18,0,0],.045,[1.3,.2],[[.17,0,.16,0],[-.17,0,.16,0],[.15,0,-.17,0],[-.15,0,-.17,0]],[[0,0,1],[0,0,1]]),
 slip:PSE([-.120,-.265],-1.30,-1.50,[-.10,0,0],.05,[-.1,-.4],[[.15,.02,.05,.2],[-.15,.02,.05,.2],[.13,-1.22,-.36,.7],[-.13,-1.16,-.30,.7]],[[0,1,-.6],[0,0,1]]),
 fall:PSE([.70,.40],.20,-.30,[-.20,0,0],.04,[1.1,.4],[[.36,.62,.72,-.7],[-.36,.58,.70,-.7],[.34,.56,-.80,.5],[-.34,.52,-.78,.5]],[[0,-1,.2],[0,-1,.2]]),
 daze:PSE([.665,.120],-.88,-.62,[.02,0,0],.045,[1.5,.3],[[.17,0,.27,0],[-.17,0,.27,0],[.27,.05,.16,-.5],[-.27,.05,.16,-.5]],[[0,0,1],[0,1,.5]]),
 rear:PSE([1.02,.02],-.95,-1.25,[-.05,0,0],.03,[1.0,.4],[[.17,.86,.42,-.3],[-.17,.80,.42,-.3],[.14,0,-.10,0],[-.14,0,-.10,0]],[[0,-1,.3],[0,0,1]])};
// 采青：整只往上伸直，张嘴去够
const REACH=PSE([1.36,.04],-1.24,-1.34,[-.34,0,0],.05,[1.1,.5],[[.20,1.16,.44,-.5],[-.20,1.10,.44,-.5],[.14,0,-.10,0],[-.14,0,-.10,0]],[[0,-1,.3],[0,0,1]]);
const BB={head:0,jaw:1,tongue:2,eyeR:3,eyeL:4,lidR:5,lidL:6,earR:7,earL:8,pomA:9,pomB:10,sprC:11,sprD:12,pomC:13,pomD:14,leg:15,sp:27,tl:44};
const BNU=new Float32Array(NBN*12),SWU=new Float32Array(32),bas=(x,y,z,p)=>new Float32Array([x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,p[0],p[1],p[2],1]);
// 一条脊椎：从 p 出发往后走 len；坡度从 f0 走到 f1（弧度，正 = 往后走的时候往上），yw 左右弯多少；n 段
function curve(p,len,f0,f1,n,yw=0){const P=[],U=[],X=[],ds=len/n;let q=p;for(let i=0;i<=n;i++){const t=i/n,f=f0+(f1-f0)*t,w=yw*t,c=Math.cos(f),s=Math.sin(f),T=[Math.sin(w)*c,s,-Math.cos(w)*c],x=[Math.cos(w),0,Math.sin(w)];P.push(q);X.push(x);U.push(V3.nz(V3.x([-T[0],-T[1],-T[2]],x)));q=V3.add(q,T,ds)}return{P,U,X,n,len}}
function onC(C,s,y=0,x=0){const f=clamp(s/C.len*C.n,0,C.n-1e-6),i=Math.floor(f),k=f-i,U=V3.nz(V3.mix(C.U[i],C.U[i+1],k)),X=V3.nz(V3.mix(C.X[i],C.X[i+1],k)),Z=V3.x(X,U),e=s-clamp(s,0,C.len);return bas(X,U,Z,V3.add(V3.add(V3.add(V3.mix(C.P[i],C.P[i+1],k),U,y),X,x),Z,-e))}
// 两节的腿：髋 h、踝 a、膝盖往哪边 pl → 大腿、小腿的矩阵（往下是 −y）
function ik2(h,a,pl,L1,L2){let d=V3.sub(a,h),l=V3.len(d);const mx=(L1+L2)*.999;if(l>mx){a=V3.add(h,d,mx/l);d=V3.sub(a,h);l=mx}l=Math.max(l,.06);const dn=d.map(v=>v/l),p=V3.nz(V3.add(pl,dn,-V3.dot(pl,dn))),c=clamp((L1*L1+l*l-L2*L2)/(2*L1*l),-1,1),s=Math.sqrt(Math.max(0,1-c*c)),k=V3.add(V3.add(h,dn,L1*c),p,L1*s),F=(o,to)=>{const y=V3.nz(V3.sub(o,to)),z=V3.nz(V3.add(p,y,-V3.dot(p,y)));return bas(V3.x(y,z),y,z,o)};return[F(h,k),F(k,a),a]}
// 有弹性的点：跟着 p 走，会晚一点、会晃回来。回传差多少
class Lag{constructor(k,c,mx){this.k=k;this.c=c;this.mx=mx;this.x=null;this.v=[0,0,0];this.o=[0,0,0]}
 step(p,dt){if(!this.x||V3.len(V3.sub(p,this.x))>1.4){this.x=p.slice();this.v=[0,0,0];this.o=[0,0,0];return this.o}const n=Math.max(1,Math.ceil(dt/.006)),h=dt/n,p0=this.p0||p;for(let i=0;i<n;i++)for(let j=0;j<3;j++){const t=mix(p0[j],p[j],(i+1)/n);this.v[j]+=((t-this.x[j])*this.k-this.v[j]*this.c)*h;this.x[j]+=this.v[j]*h}
  let o=V3.sub(this.x,p);const l=V3.len(o);if(l>this.mx){o=o.map(v=>v*this.mx/l);this.x=V3.add(p,o)}this.p0=p.slice();return this.o=o}}
const LG={mane:new Lag(150,11,.16),jaw:new Lag(95,7.5,.20),body:new Lag(130,10,.15),tail:new Lag(70,6,.26),legF:new Lag(140,10,.15),legB:new Lag(140,10,.15),pA:new Lag(120,5.5,.10),pC:new Lag(210,5.2,.12),pD:new Lag(190,5.0,.12),ear:new Lag(260,11,.10)};
const LS={M:null,yaw:0,yr:0,sac:[0,0],sT:0,rc:0,sm:0,qe:0,mouth:[0,1,0],on:false,H:null};
function rigLion(dt){const m=LN,H=G.H,S=Math.sin,t=m.t,w=m.w;let o=new Array(POSE.stand.length).fill(0),W=0;for(const n in POSE){const q=w[n]||0;if(q<=.0005)continue;W+=q;const a=POSE[n];for(let i=0;i<a.length;i++)o[i]+=a[i]*q}if(W>0)o=o.map(v=>v/W);else o=POSE.stand.slice();
 // 采青：张嘴的时候往上够；咬住以后慢慢收回来
 {const g=QG.on&&(w.rear||0)>.3&&m.eye!==3?clamp(m.mo*1.5):QG.on&&(w.rear||0)>.3?.55:0;LS.rc=dt>0?LS.rc+(g-LS.rc)*(1-Math.exp(-dt*(g>LS.rc?6:3.2))):g;if(LS.rc>.001)for(let i=0;i<o.length;i++)o[i]=mix(o[i],REACH[i],LS.rc)}
 let[ny,nz,f0,f1,hx,hy,hz,up,tu,tb]=o;const ft=[0,1,2,3].map(i=>o.slice(10+i*4,14+i*4)),po=[o.slice(26,29),o.slice(29,32)],ch=m.ch*(w.crouch||0),tt=w.teeter||0,fl=w.fall||0,dz=w.daze||0,rr=w.rear||0,sl=w.slip||0;
 // 转身的时候脚会踏几步，身体晚一点跟上
 if(dt>0){let d=m.yaw-LS.yaw;d-=TAU*Math.round(d/TAU);const r=Math.abs(d)>.7?0:d/dt;LS.yr+=(r-LS.yr)*(1-Math.exp(-dt*12))}LS.yaw=m.yaw;const yr=clamp(LS.yr,-6,6),stp=clamp(Math.abs(yr)*.30)*(w.stand||0);
 const br=S(t*2.2)*.006,sh=ch*.0045*(S(t*71)+S(t*53+1));ny+=br-ch*.105+sh;nz+=ch*.015;f1+=ch*.16;f0-=ch*.10;hx+=ch*.05+br*2;let bw=-yr*.055+tt*.14*S(t*17);
 ft.forEach((f,i)=>{const s=i%2?-1:1,b=i>1,ph=i===0||i===3?0:PI;f[1]+=stp*.055*Math.max(0,S(t*24+ph));if(tt>0){f[1]+=tt*.075*Math.max(0,S(t*21+ph+b));f[0]+=tt*.03*S(t*19+i)}if(fl>0){f[0]+=fl*s*.10*S(t*19+i*1.7);f[1]+=fl*.17*S(t*22+i*2.1);f[2]+=fl*.17*Math.cos(t*20+i*1.3);f[3]+=fl*.6*S(t*23+i)}if(sl>0&&b){f[2]+=sl*.16*S(t*17+ph);f[1]+=sl*.10*S(t*15+ph+1)}if(rr>0&&!b){const h=SCR.on?clamp(SCR.k*2):0;f[1]+=rr*.030*S(t*9+ph)*(1-h);f[2]+=rr*.025*S(t*8+ph)*(1-h);if(h>0){f[0]=mix(f[0],s*.185,h);f[1]=mix(f[1],ny-.115+m.look[1]*-.05,h);f[2]=mix(f[2],nz+.475,h)}}});
 if(dz>0){bw+=dz*.10*S(t*3.4);hz+=dz*.12*S(t*3.4+1)}hz+=tt*.16*S(t*17+1)+fl*.20*S(t*15);
 const L=H.leg,q=clamp(m.sq,-.4,.4),h=.62*m.s*clamp(fl),dn=DR.on?DR.hit*.31*clamp(1-Math.abs(m.p[1]-DR.p[1])*3):0,M0=M4.chain(M4.T(m.p[0],m.p[1]+h-dn,m.p[2]),M4.Z(m.rol),M4.Y(m.yaw),M4.X(m.pit),M4.T(0,-h,0),M4.S(m.s*(1-q*.45),m.s*(1+q),m.s*(1-q*.45)));
 const B=curve([0,ny,nz],H.spine.len,f0,f1,NSP,bw),N=B.P[0],X={};
 // 眼睛自己会看来看去，头慢慢跟
 if(dt>0&&(LS.sT-=dt)<0){LS.sT=R(.7,2.2);LS.sac=Math.random()<.45?[0,0]:[R(-.30,.30),R(-.12,.12)]}
 const P=LS.P,at=(pa,n,...R)=>{const v=P[n].pivot;return M4.chain(pa,M4.T(v[0],v[1],v[2]),...R)},hd=M4.chain(M4.T(N[0],N[1]+up,N[2]),M4.Y(hy+m.look[0]-bw*.35+sl*.42*S(t*13)),M4.X(hx+m.look[1]*(1-.75*sl)),M4.Z(hz+sl*.10*S(t*13+1)));
 const HW=M4.mul(M0,hd),wp=(M,p)=>M4.pt(M,p);
 // 弹性：毛、绒球、耳朵、尾巴
 const nd=dt>0?dt:0,g0=LG.mane.step(wp(HW,[0,.2,0]),nd),g1=LG.jaw.step(wp(HW,[0,-.25,.35]),nd),g7=LG.ear.step(wp(HW,[0,.5,.0]),nd),gA=LG.pA.step(wp(HW,[0,-.1,.2]),nd),gC=LG.pC.step(wp(HW,[.2,.55,.26]),nd),gD=LG.pD.step(wp(HW,[-.2,.55,.26]),nd),inv=(M,v)=>[M[0]*v[0]+M[1]*v[1]+M[2]*v[2],M[4]*v[0]+M[5]*v[1]+M[6]*v[2],M[8]*v[0]+M[9]*v[1]+M[10]*v[2]];
 const jw=(clamp(m.mo)*.98+clamp(-g1[1]*1.2,0,.10)+fl*.05*S(t*31))*H.jaw.max,sm=LS.sm=dt>0?LS.sm+((m.eye===3?1:0)-LS.sm)*(1-Math.exp(-dt*16)):+(m.eye===3),ld=m.eye===1||m.eye===3?0:m.eye===2?.10:.04+ch*.16,bl=clamp(Math.max(ld,m.bl*(1-sm*.6))),ek=m.eye===2?0:1-sm,ey=[clamp(m.look[0]*.5+LS.sac[0],-.42,.42)*ek,clamp(m.look[1]*.4+LS.sac[1],-.3,.3)*ek];
 X.head=hd;X.jaw=at(hd,'jaw',M4.X(jw));X.tongue=at(X.jaw,'tongue',M4.X(-.10*clamp(m.mo)+.07*S(t*7)*clamp(m.mo)+.30*fl+.16*dz));const eL=inv(HW,g7),cL=inv(HW,gC),dL=inv(HW,gD),aL=inv(HW,gA);
 for(const[k,s]of[['R',1],['L',-1]]){X['eye'+k]=at(hd,'eye'+k,M4.Y(ey[0]),M4.X(ey[1]));X['lid'+k]=at(hd,'lid'+k,M4.X(bl*H.lid.max));const e=m.ear*.34*(s>0?1:.8)+.05*S(t*1.7+s)-(ch*.22+fl*.35+sl*.4);X['ear'+k]=at(hd,'ear'+k,M4.Z(s*e-eL[0]*4.2),M4.Y(s*e*.5),M4.X(eL[2]*4.2+eL[1]*1.5))}
 const sp=H.spring.rest;const hs=M4.mul(hd,M4.T(0,.048*sm,0));X.pomA=at(hs,'pomA',M4.X(-aL[2]*6),M4.Z(aL[0]*6));X.pomB=at(hs,'pomB',M4.X(-aL[2]*6),M4.Z(aL[0]*6));X.sprC=at(hd,'sprC',M4.X((sp.sprC[0]||0)+cL[2]*7.5+cL[1]*2),M4.Z(sp.sprC[2]-cL[0]*7.5));X.sprD=at(hd,'sprD',M4.X((sp.sprD[0]||0)+dL[2]*7.5+dL[1]*2),M4.Z(sp.sprD[2]-dL[0]*7.5));X.pomC=at(X.sprC,'pomC',M4.X(cL[2]*4),M4.Z(-cL[0]*4));X.pomD=at(X.sprD,'pomD',M4.X(dL[2]*4),M4.Z(-dL[0]*4));
 // 尾巴：根在布身上，自己一条短脊椎
 const tp=P.tail.pivot,TB=onC(B,-tp[2],tp[1],tp[0]),gt=LG.tail.step(wp(M0,[TB[12],TB[13]+.2,TB[14]-.3]),nd),tl=inv(M0,gt),fz=Math.asin(clamp(-TB[9],-1,1)),T0=[TB[12],TB[13],TB[14]],T=curve(T0,H.tail.len,fz+tu+tl[1]*2.2,fz+tu+tb+tl[1]*5.5+.10*S(t*3.1),NTL,.42*S(t*3.7)*(1-.5*ch)+tl[0]*6);
 const set=(b,M,lo)=>{const A=lo?M:M4.mul(M0,M),o=b*12;for(let r=0;r<3;r++)for(let c=0;c<4;c++)BNU[o+r*4+c]=A[c*4+r]};for(const n in X)set(BB[n],X[n]);
 H.hips.forEach((p,i)=>{const hm=onC(B,-p.p[2],p.p[1],p.p[0]),f=ft[i],a=f[3],an=[f[0],f[1]+L.F*Math.cos(a),f[2]-L.F*Math.sin(a)],pl=po[p.front?0:1],[u,d,k]=ik2([hm[12],hm[13],hm[14]],an,[pl[0]+p.side*.35,pl[1],pl[2]],L.U,L.D),b=BB.leg+i*3;set(b,u);set(b+1,d);set(b+2,M4.chain(M4.T(k[0],k[1],k[2]),M4.X(a),M4.Y(p.side*.18)))});
 const fr=(C,i)=>bas(C.X[i],C.U[i],V3.x(C.X[i],C.U[i]),C.P[i]);for(let i=0;i<=NSP;i++)set(BB.sp+i,fr(B,i));for(let i=0;i<=NTL;i++)set(BB.tl+i,fr(T,i));
 const g2=LG.body.step(wp(M0,B.P[NSP>>1]),nd),g4=LG.legF.step(wp(M0,[0,ft[0][1]+.2,ft[0][2]]),nd),g5=LG.legB.step(wp(M0,[0,ft[2][1]+.2,ft[2][2]]),nd);[g0,g1,g2,gt,g4,g5,gA,g7].forEach((g,i)=>{const k=[6.5,6,6.5,4.2,6.5,6.5,5,5][i];SWU.set([g[0]*k,g[1]*k,g[2]*k,0],i*4)});
 LS.M=M0;LS.HW=HW;LS.mouth=wp(HW,[0,-.03-.05*clamp(m.mo),.40]);LS.top=wp(HW,[0,.45,.1]);LS.mid=wp(M0,B.P[NSP>>1])}
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,16),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,30),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}
// —— 开机 ——
// 场景的零件：aC = (凹凸, −9, 材质, 遮蔽)
function*setOne(D,q,nf){const u=yield*unpG(D,q,4,nf),v=new Float32Array(u.nv*10);for(let i=0,o=0;i<u.nv;i++,o+=10){for(let k=0;k<3;k++){v[o+k]=u.P[i*3+k];v[o+3+k]=u.N[i*3+k]}const c=u.C[i];v[o+6]=((c&31)-16)/15;v[o+7]=-9;v[o+8]=c>>5;v[o+9]=u.A[i]/255}return{b:buf(v),e:buf(new Uint32Array(u.I),0,gl.ELEMENT_ARRAY_BUFFER),n:u.I.length,o:u.o}}
// 醒狮合成两份（硬的、毛底皮）：每个顶点 24 字节：位置、法线、毛的方向、（第几根骨头, 往下一根走多少）、（遮蔽, 材质凹凸, 从头到尾巴走到哪里, 跟着哪一团晃）
const unpLG=(D,q,ref)=>unpG(D,q,q.fur?0:q.ni>3e4?4:5,ref&&!q.fur?ref.o[q.name]:null),unpL=(...a)=>runZ(unpLG(...a));
const packL=(...a)=>runZ(packLG(...a));
function*packLG(D,L,ref){const H=D.H,LEG={legU:0,legD:1,foot:2},GRP={jaw:1,tongue:1,pomA:6,pomB:6,sprC:7,sprD:7,pomC:7,pomD:7,earR:7,earL:7,lidR:7,lidL:7},Z0=.58,ZL=1.98,R={o:{}},PV={};for(const q of L)PV[q.name]=q;const zOf=n=>{let z=0;while(n&&PV[n]&&n!=='body'){z+=PV[n].pivot[2];n=PV[n].parent}return z};
 for(const fur of[0,1]){const J=[];let nv=0,ni=0;for(const q of L){if(!!q.fur!==!!fur)continue;const n=fur?q.name.slice(0,-1):q.name,u=useZ(q,()=>unpL(D,q,ref));if(!fur)R.o[q.name]=u.o;const C=new Int8Array(q.nv*2);if(fur){const d=new DataView(D.b,D.D0+q.vo,q.nv*12);for(let i=0;i<q.nv;i++){C[i*2]=d.getInt8(i*12+10);C[i*2+1]=d.getInt8(i*12+11)}}for(const h of n in LEG?[0,1,2,3]:[-1]){J.push({u,C,n,h});nv+=u.nv;ni+=u.I.length}}
  const B=new ArrayBuffer(nv*24),d=new DataView(B),I=new Uint32Array(ni);let o=0,bs=0,q=0;for(const{u,C,n,h}of J){const s=h>=0&&H.hips[h].side<0?-1:1,sp=n==='body'?[BB.sp,NSP,H.spine.len]:n==='tail'?[BB.tl,NTL,H.tail.len]:null,b0=h>=0?BB.leg+h*3+LEG[n]:sp?0:BB[n],gr=h>=0?(H.hips[h].front?4:5):n==='body'?2:n==='tail'?3:GRP[n]||0,z0=h>=0?H.hips[h].p[2]:n==='tail'?PV.tail?PV.tail.pivot[2]:-.875:zOf(n);
   for(let i=0;i<u.nv;i++,o+=24){if(i%2500===2499)yield;let x=u.P[i*3]*s,y=u.P[i*3+1],z=u.P[i*3+2],b=b0,k=0;const wz=clamp((Z0-(z0+(h>=0?z*.4-Math.max(0,-y+(n==='legD'?.28:n==='foot'?.55:0))*.22:z)))/ZL);if(sp){const e=-z,f=clamp(e/sp[2])*sp[1],a=Math.min(sp[1]-1,Math.floor(f));b=sp[0]+a;k=Math.round((f-a)*255);z=-(e-clamp(e,0,sp[2]))}
    d.setFloat32(o,x,true);d.setFloat32(o+4,y,true);d.setFloat32(o+8,z,true);const N=octS(u.N[i*3]*s,u.N[i*3+1],u.N[i*3+2]);d.setInt16(o+12,N[0],true);d.setInt16(o+14,N[1],true);
    if(s<0&&C[i*2]|C[i*2+1]){let a=C[i*2]/127,c=C[i*2+1]/127,e=1-Math.abs(a)-Math.abs(c),t=Math.max(-e,0);a+=a>=0?-t:t;c+=c>=0?-t:t;const l=octS(-a,c,e);d.setInt8(o+16,Math.round(l[0]/258));d.setInt8(o+17,Math.round(l[1]/258))}else{d.setInt8(o+16,C[i*2]);d.setInt8(o+17,C[i*2+1])}
    d.setUint8(o+18,b);d.setUint8(o+19,k);d.setUint8(o+20,u.A[i]);d.setUint8(o+21,u.C[i]);d.setUint8(o+22,Math.round(wz*255));d.setUint8(o+23,gr)}
   for(let i=0;i<u.I.length;i+=3){I[q++]=u.I[i]+bs;I[q++]=u.I[i+(s<0?2:1)]+bs;I[q++]=u.I[i+(s<0?1:2)]+bs}bs+=u.nv;yield}
  const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Uint8Array(B));for(const[l,n,t,a]of[[0,3,gl.FLOAT,0],[1,2,gl.SHORT,12],[3,2,gl.BYTE,16],[4,2,gl.UNSIGNED_BYTE,18],[2,4,gl.UNSIGNED_BYTE,20]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,t!==gl.FLOAT,24,a)}buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);R[fur?'fur':'hard']={v,n:ni};
  if(fur){const E=new Set(),U=new Uint8Array(B),L=[],P=i=>[d.getFloat32(i*24,true),d.getFloat32(i*24+4,true),d.getFloat32(i*24+8,true)],od=(a,b)=>{const c=1-Math.abs(a)-Math.abs(b),t=Math.max(-c,0);return V3.nz([a+(a>=0?-t:t),b+(b>=0?-t:t),c])};for(let i=0;i<ni;i+=3)for(let e=0;e<3;e++){const a=I[i+e],b=I[i+(e+1)%3],k=a<b?a*65536+b:b*65536+a;if(E.has(k))continue;E.add(k);if(!((U[a*24+21]&31)+(U[b*24+21]&31)))continue;
    // 跟毛同一个方向的边立起来是一条线，不要
    const n=od(d.getInt16(a*24+12,true)/32767,d.getInt16(a*24+14,true)/32767),c=od(d.getInt8(a*24+16)/127,d.getInt8(a*24+17)/127),h=V3.nz(V3.mix(n,c,.6)),g=V3.nz(V3.sub(P(b),P(a)));if(Math.abs(V3.dot(h,g))>.86)continue;L.push(a,b)}
   const F=new Uint8Array(L.length*24);L.forEach((a,i)=>F.set(U.subarray(a*24,a*24+24),i*24));const vf=gl.createVertexArray();gl.bindVertexArray(vf);gl.bindBuffer(gl.ARRAY_BUFFER,G.rgf.b);gl.enableVertexAttribArray(12);gl.vertexAttribPointer(12,2,gl.FLOAT,false,0,0);buf(F);for(const[o,q]of[[0,0],[7,24]])for(const[l,n,t,a]of[[0,3,gl.FLOAT,0],[1,2,gl.SHORT,12],[3,2,gl.BYTE,16],[4,2,gl.UNSIGNED_BYTE,18],[2,4,gl.UNSIGNED_BYTE,20]]){gl.enableVertexAttribArray(l+o);gl.vertexAttribPointer(l+o,n,t,t!==gl.FLOAT,48,a+q);gl.vertexAttribDivisor(l+o,1)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,G.rgf.e);gl.bindVertexArray(null);R.fin={v:vf,n:G.rgf.n,c:L.length/2}}}return R}
// 一条带子：m 段、n 排（aP 0..1）
function stripG(m,n){const P=[],I=[];for(let j=0;j<=n;j++)for(let i=0;i<=m;i++)P.push(i/m,j/n);for(let j=0;j<n;j++)for(let i=0;i<m;i++){const a=j*(m+1)+i,b=a+m+1;I.push(a,a+1,b,b,a+1,b+1)}const v=gl.createVertexArray();gl.bindVertexArray(v);const b=buf(new Float32Array(P));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const e=buf(new Uint32Array(I),0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return{v,n:I.length,b,e}}
function paperMesh(){const M=new Mesh(),q=[];for(let j=0;j<=2;j++)for(let i=0;i<=1;i++){const x=(i-.5)*.052,z=(j-1)*.036,y=.012*(j===1?1:0)+.004*(i?1:-1)*(j-1);q.push(M.vt([x,y,z],V3.nz([0,1,(j-1)*.55]),0,-9,9,1))}for(let j=0;j<2;j++)M.q(q[j*2],q[j*2+1],q[j*2+2],q[j*2+3]);return M}
// 大鼓底下的台子
function stageMesh(){const M=new Mesh();M.lathe([[0,0,8],[1.0,0,8],[1.8,0,8],[2.56,0,8]],48);M.lathe([[2.56,0,1],[2.60,-.012,1],[2.60,-.05,1],[2.57,-.06,1]],48);M.lathe([[2.57,-.06,3],[2.57,-.40,3]],48);M.lathe([[2.57,-.40,1],[2.62,-.41,1],[2.62,-.46,1]],48);for(let i=6;i<M.v.length;i+=10)M.v[i]=0;return M}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0,0],tell=()=>on&&on(clamp(.04+pg[0]*.38+pg[2]*.26+pg[1]*.32));
 const d1=getZ('./lion-v2',k=>{pg[0]=k;tell()}),d2=getZ('./set-v2',k=>{pg[2]=k;tell()});d1.catch(()=>0);d2.catch(()=>0);let fin;
 const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
 G.pln=P(VLN(0),FLN);G.sln=P(VLN(1),FS0);G.pfu=P(VFU(0),FFU(0));G.pfn=P(VFU(0,1),FFU(1));G.sfu=P(VFU(1),FS0);G.plb=P(VS0(0),FLB);G.prb=P(VRP,FRB);G.pso=P(VS0(0),FSO);G.sso=P(VS0(1),FS0);G.prg=P(VRG,FRG);G.psc=P(VSC(0),FSC);G.ssc=P(VSC(1),FS0);G.prp=P(VRP,FRO);G.pcl=P(VQ,FCL);G.pbg=P(VQ,FBG);G.pbk=P(VBK,FBK);G.pp=P(VP,FP);G.pc=P(VQ,FCM);const fn=P(VQ,FN),fev=P(VQ,FEV),fux=P(VQ,FUX);gl.flush();
 await new Promise(r=>setTimeout(r,0));
 G.rgf=stripG(1,4);G.rgs=stripG(72,1);G.scs=stripG(6,36);{const s=stripG(18,1);G.rps=[0,1].map(()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,s.b);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,s.e);const b=buf(40*32,gl.DYNAMIC_DRAW);for(let i=0;i<2;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return{v,n:s.n,b}})}
 const pcv=panCv(),mcv=mktCv();
 await progW(L,k=>{pg[1]=k*.9;tell()});
 {const D1=await d1,D2=await d2;G.H=D1.H;LS.P={};for(const p of D1.H.parts)LS.P[p.name]=p;G.lf=G.ll=packL(D1,D1.H.lite);
  const I=G.I={},fp={},lp={};for(const p of D2.H.parts)fp[p.name]=p;for(const p of D2.H.lite||[])lp[p.name]=p;const CAP={plate:18,post:18,drum:1,skin:1,qing:1,leafA:120,leafB:120,leafC:120,bamboo:1,cracker:280,knot:4,lamp:24,rod:2};const one=function*(n,full){const f=full?yield*setOne(D2,fp[n]):null,l=yield*setOne(D2,lp[n],f&&f.o);I[n]=inst(f||l,CAP[n],l);if(n==='lamp'){I.lampM=inst(l,90);I.lampB=inst(l,230)}if(n==='cracker')I[n]=inst(l,CAP[n])};for(const n in CAP)runZ(one(n));
  let lf;fin=laterZ([[D1],...D1.H.parts.map(q=>()=>preG(q,unpLG(D1,q))),function*(){lf=yield*packLG(D1,D1.H.parts)},...D1.H.lite.map(q=>()=>preG(q,unpLG(D1,q,lf))),function*(){G.ll=yield*packLG(D1,D1.H.lite,lf);G.lf=lf}],[[D2],...Object.keys(CAP).map(n=>()=>one(n,1))]);
  I.paper=inst(paperMesh().up(),LVM);I.stage=inst(stageMesh().up(),1)}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 // 毛的两张立体小图
 {const mk=(n,c,k)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,t);gl.texStorage3D(gl.TEXTURE_3D,Math.log2(n)+1|0,gl.RGBA8,n,n,n);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,n,n);gl.useProgram(fux.p);gl.uniform1f(fux.u.uN,c);gl.uniform1i(fux.u.uK,k);for(let z=0;z<n;z++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t,0,z);gl.uniform1f(fux.u.uZ,(z+.5)/n);quad()}gl.deleteFramebuffer(fb);gl.generateMipmap(gl.TEXTURE_3D);for(const[a,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT],[gl.TEXTURE_WRAP_R,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_3D,a,v);return t};G.fx=mk(96,24,0);G.fc=mk(32,4,1)}
 const pic2=(c,w)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);mip(t,w);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return t};G.pan=pic2(pcv,gl.REPEAT);G.mkt=pic2(mcv,gl.REPEAT);gl.bindTexture(gl.TEXTURE_2D,G.pan);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap,d)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,d||gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};
 [G.pv,G.pvb]=qv(4,PA.byteLength);[G.bkv,G.bkb]=qv(2,BKA.byteLength);
 for(const o of[fn,fev,fux])gl.deleteProgram(o.p);pg[0]=pg[1]=pg[2]=1;await fin();on&&on(1);G.wm=0;G.ok=true;scrollText(STX||'步步高升');return true}
const mkT=(w,h,dep)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:gl.LINEAR_MIPMAP_LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/3)),h=Math.max(2,Math.round(H/3));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;const o=G.bk;if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,1)}
// —— 把这一格要画的东西排好 ——
// 省电的画法：手机太慢（pace 已经把画面缩到 .65 以下）自己打开；G.lite = 1 一直开、0 自己决定
let LQ=0,lastT=0,skT=0;const LQMIN=.65,SK=[0,0],ST={dc:0,tri:0};
// 失焦的灯：地上走来走去的点点灯火
const NBK=230,BKA=new Float32Array(NBK*8),BKS=Array.from({length:NBK},(_,i)=>{const r=sdr(1000+i*97);r();r();const q=r(),far=i%4===0;return{x:r()*26,z:r()*26,y:far?r()*2.2:.4+r()*1.4,s:(far?.0035:.0060)+r()*r()*.0095,c:q<.50?[1,.55,.20]:q<.80?[1,.20,.050]:q<.93?[1,.80,.50]:[.75,.85,1],i:.25+r()*.85,p:r()*9,v:r()<.4?.16+r()*.3:0,a:r()*TAU}});
const RPA=[0,1].map(()=>new Float32Array(40*8)),RPN=[0,0];        // 挂灯笼的绳子：0 近的 1 远的
const quat=(yw,px=0,rz=0)=>Q.mul(Q.mul(Q.ax([0,1,0],yw),Q.ax([1,0,0],px)),Q.ax([0,0,1],rz)),zOf=p=>(p[0]-V.eye[0])*V.f[0]+(p[1]-V.eye[1])*V.f[1]+(p[2]-V.eye[2])*V.f[2];
const FARZ=11.5;                                                  // 比这个远的灯笼拍在后面那张小图里，会糊
const rope=(a,b,sag,r=.012,far)=>{const k=far??zOf(V3.mix(a,b,.5))>FARZ?1:0;if(RPN[k]<40)RPA[k].set([a[0],a[1],a[2],sag,b[0],b[1],b[2],r],8*RPN[k]++)},ropeP=(a,b,sag,s)=>[mix(a[0],b[0],s),mix(a[1],b[1],s)-4*sag*s*(1-s),mix(a[2],b[2],s)];
function lampAt(p,j,sc=1){const z=zOf(p);if(z<-.8)return;let s=sc;
 // 镜头和狮子中间让开
 if(LN.on){const d=V3.sub(LN.p,V.eye),l=V3.len(d),n=d.map(v=>v/l),q=V3.sub(p,V.eye),t=clamp(V3.dot(q,n),0,l),r=V3.len(V3.sub(q,n.map(v=>v*t)));s*=ss(1.25,2.0,r)}if(DR.on&&LN.w.fall>0)s*=mix(1,ss(FNZ,FNZ+2,z),clamp(LN.w.fall));if(s<.03)return;
 const t=V.t,a=t*(.9+.3*(j%3))+j*1.7,wd=.05+V.wind*.25,fl=1+.05*Math.sin(t*6.3+j*2.3)*Math.sin(t*2.9+j),q=quat(j*.9,wd*Math.sin(a),wd*Math.sin(a*.83+1)),au=j%4===2?1:0,k=(au?.80:1)*(.50+.50*LK.k)*fl,I=G.I;put12(z>FARZ?I.lampB:z<6.5&&I.lamp.c<24?I.lamp:I.lampM,p[0],p[1],p[2],s,...q,k,1,j,au)}
let FDL=.52,FDS=.36,FNZ=3.0;                                     // 掉下去的时候：狮子、别的东西暗多少；近过几米的灯笼收起来（太闪）
const FCX=.72;                                                    // 两串爆竹离中间多远
const LFR={p:[0,0,0]};                                            // 平着看的时候，灯笼以哪里做中心
function lampsOn(){RPN[0]=RPN[1]=0;const lw=V.f[1]>-.42,hs=i=>{const v=Math.sin(i*127.1+3.7)*43758.5453;return v-Math.floor(v)},post=(x,z,r)=>{for(const q of PO)if(q.on&&Math.abs(q.p[0]-x)<r&&Math.abs(q.p[2]-z)<r)return true;return DR.on&&Math.hypot(DR.p[0]-x,DR.p[2]-z)<2.2};
 if(DR.on)LFR.p=DR.p;else{let b=9;for(const q of PO)if(q.on){const d=Math.hypot(q.p[0]-LN.p[0],q.p[2]-LN.p[2]);if(d<b){b=d;LFR.p=q.p}}}const O=LFR.p,z0=V.tgt[2],ax=clamp(G.cw/G.ch*1.75,1,2.6);
 // 桩底下横着的，一层一层
 if(!(lw&&DR.on)){const far=lw?-46:-15,st=lw?4.3:2.7,i0=Math.floor(-(z0+(lw?-7:4))/st),i1=Math.floor(-(z0+far)/st);for(let i=i0;i<=i1;i++){const z=-st*i-1.2+hs(i)*.8,W=lw?10:7.2,y=[-2.9,-4.6,-3.7,-5.7][((i%4)+4)%4]-hs(i+9)*.5,a=[-W,y+.4*hs(i+3),z-1.2+hs(i+5)*2.4],b=[W,y+.4*hs(i+4),z+1.2-hs(i+6)*2.4],sg=.75+hs(i+7)*.4;rope(a,b,sg);const n=11,sh=hs(i+2);for(let k=0;k<n;k++){const s=(k+.3+sh*.6)/n,p=ropeP(a,b,sg,s);if(post(p[0],p[2],.95))continue;lampAt(p,i*13+k)}}}
 if(!lw)return;
 // 平着看：两边各一排，一直排到远远的楼
 for(const sd of[-1,1])for(let r=0;r<2;r++){const f=j=>{const d=2.6+j*4.6;return[O[0]+sd*ax*(1.55+r*.75+.075*d+.12*Math.sin(j*2.3+r+sd)),O[1]+1.95+r*1.15+.2*Math.sin(j*1.7+sd*2+r),O[2]-d]};for(let j=0;j<8;j++){const a=f(j),b=f(j+1);rope(a,b,.40);for(let k=0;k<3;k++)lampAt(ropeP(a,b,.40,(k+.5)/3),j*7+k+(sd>0?3:0)+r*5)}}
 // 狮子后面横着的几串
 for(let i=0;i<3;i++){const z=O[2]-8.5-i*6.5,y=O[1]+3.0+i*.85,w=(6+i*1.4)*Math.max(1,ax*.8),a=[O[0]-w,y,z],b=[O[0]+w,y+.2,z],sg=1.15+.1*i,n=Math.round(w*1.9);rope(a,b,sg);for(let k=0;k<n;k++)lampAt(ropeP(a,b,sg,(k+.5)/n),i*17+k+5)}}
// 转动的矩阵变成四个数
const m2q=M=>{const l=Math.hypot(M[0],M[1],M[2])||1,t=1+(M[0]+M[5]+M[10])/l;if(t<.05)return[0,0,0,1];const s=.5/Math.sqrt(t);return[(M[6]-M[9])/l*s,(M[8]-M[2])/l*s,(M[1]-M[4])/l*s,.25/s]};
const sendR=()=>{for(const k of[0,1])if(RPN[k]){gl.bindBuffer(gl.ARRAY_BUFFER,G.rps[k].b);gl.bufferSubData(gl.ARRAY_BUFFER,0,RPA[k],0,RPN[k]*8)}};
function fill(){const dt=clamp(V.t-lastT,0,.1);lastT=V.t;const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const I=G.I,S=Math.sin,t=V.t;for(const k in I)I[k].c=0;if(LN.on)rigLion(dt);
 let lst=null;for(let i=0;i<PO.length;i++){const q=PO[i];if(!q.on)continue;const u=1-q.up,y=q.p[1]-.06*q.dip-u*5.2,x=q.p[0]+q.wob*.08,z=q.p[2],r=q.r,tq=quat(0,q.wob*.03,-q.wob*.055),lt=Math.max(0,q.lit);put12(I.plate,x,y,z,r,...tq,lt,1/r,i,0);put12(I.post,x,y-.088,z,1,...quat(i*.7,0,-q.wob*.008),0,1,i,0);if(q.last)lst=[x,y,z]}
 // 青：吊在竹竿头上；狮子一咬就跟着嘴走
 LS.qg=null;if(QG.on){const e0=clamp(QG.eat),e=LS.qe=e0<.01||dt<=0?e0:LS.qe+(e0-LS.qe)*(1-Math.exp(-dt*24)),h=QG.p,a=QG.sw*.20*S(t*3.1),b=QG.sw*.12*S(t*2.3+1);let p=[h[0],h[1],h[2]],s=1,q=quat(.2*S(t*.7),b,a);if(LN.on&&LS.rc>.02){const m=LS.mouth,k=e>.01?1:ss(.25,1,LS.rc)*.55;p=V3.mix(p,[m[0],m[1]+.40,m[2]-.02],k);q=quat(.1,b*(1-k),a*(1-k))}
  // 咬住了：横过来叼在嘴唇前面（蝴蝶结朝外、菜尖在嘴里），跟着头动，越嚼越小，最后一口全进去
  if(LN.on&&e>.01){const k=ss(0,.42,e),c=ss(.5,1.01,e),z=.68*(1-c),w=1.18,M=LS.HW,g=M4.pt(M,[0,-.045+.38*z*Math.cos(w),mix(.56,.40,c)+.38*z*Math.sin(w)]),n=Q.mul(m2q(M),Q.ax([1,0,0],w)),d=n[0]*q[0]+n[1]*q[1]+n[2]*q[2]+n[3]*q[3]<0?-1:1,r=q.map((v,i)=>mix(v,n[i]*d,k)),l=Math.hypot(...r);p=V3.mix(p,g,k);s=mix(1,z,k);q=r.map(v=>v/l)}LS.qg=p;if(s>.04)put12(I.qing,p[0],p[1],p[2],s,...q,0,1,1,0)}
 if(lst){put12(I.bamboo,lst[0],lst[1],lst[2],1,0,S(t*.8)*.004,0,1,0,1,0,0)}
 // 两串爆竹
 LS.fc=0;if(lst&&(FC.on||QG.on||LN.w.rear>.2)){const b=lst;for(const s of[-1,1]){const x=b[0]+s*FCX,z=b[2]-.1,top=b[1]+2.52,bot=b[1]-1.2,kk=FC.on?FC.k:LN.w.rear>.2&&!QG.on?1:0,y1=bot+kk*3.62;put12(I.knot,x,top+.02,z,1.25,...quat(0,0,.04*S(t*1.1+s)),0,1,s,0);const n=64;for(let i=0;i<n;i++){const y=top-.10-i*.0565;if(y<y1)break;const w=.018*S(t*1.7+y*2.1+s)*(top-y)*.5;for(const d of[-1,1]){const yw=i*2.4+(d>0?0:PI);put12(I.cracker,x+w+Math.sin(yw)*.018,y,z+Math.cos(yw)*.018,.92,...Q.mul(Q.ax([0,1,0],yw),Q.ax([1,0,0],-.62+.1*S(i*1.7))),0,1,i,0)}}rope([x,top+.04,z],[x+s*4.6,top+2.0,z-1.0],.25,.014,false);if(FC.on&&kk<1)LS.fc=1}}
 if(DR.on){put12(I.drum,...DR.p,1,0,0,0,1,0,1,0,0);put12(I.skin,...DR.p,1,0,0,0,1,0,1,0,0);put12(I.stage,DR.p[0],GY,DR.p[2],1,0,0,0,1,0,1,0,0)}
 if(SCR.on&&SCR.k>0){const c=Math.cos(SCR.yaw),s=S(SCR.yaw),p=LN.on&&LN.w.rear>.5?[LS.mouth[0],LS.mouth[1]-.05,LS.mouth[2]+.05]:SCR.p;LS.sp=p;const y=[0,SCR.yaw,0],h=SCL*clamp(SCR.k);put12(I.rod,p[0],p[1],p[2],1,0,S(SCR.yaw/2),0,Math.cos(SCR.yaw/2),0,1,0,0);const z=.030*S(h*3.6+t*1.9)*h*.8+.10*(1-clamp(SCR.k));put12(I.rod,p[0]+s*z,p[1]-h-.012,p[2]+c*z,1,0,S(SCR.yaw/2),0,Math.cos(SCR.yaw/2),0,1,1,0)}
 for(const s of LV){const e=Math.min(1,(s.L-s.l)*2.5)*Math.min(1,s.l*12+.3);put12(s.k===3?I.paper:I[['leafA','leafB','leafC'][s.k]],s.p[0],s.p[1],s.p[2],s.s*e,s.q[0],s.q[1],s.q[2],s.q[3],0,1,s.t0||0,s.au||0)}
 lampsOn();sendR();for(const k in I)sendI(I[k])}
const SCL=1.36,KEY0=V3.nz([-.46,.80,.40]);
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
// —— 画一格 ——
const SPE={e:[0,999,0],k:0};
function draw(){resize();{const d0=V.t-skT,d=clamp(d0,0,.1),e=d>0?1-Math.exp(-d*34):0;skT=V.t;
 // 镜头冲得快：四周拉成一条一条的线
 if(d>0){const m=V3.sub(V.eye,SPE.e),l=Math.hypot(...m)/d,g=d0<.12&&l<40?clamp((l-5.5)*.009,0,.055):0;SPE.k=d0<.12?SPE.k+(g-SPE.k)*(1-Math.exp(-d*16)):0;SPE.e=V.eye.slice()}for(const i of[0,1])SK[i]+=(V.sh[i]*1.35-SK[i])*e}const W=cv.width,Hh=cv.height;const tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb),ky=tame(V.key),kc=[2.62*ky,2.38*ky,1.98*ky],pr=M4.persp(V.fov,W/Hh,.12,120);
 pr[8]=-V.sx-SK[0];pr[9]=-V.sy-SK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;fill();const li=LQ>.5,X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SK[0],V.sy+SK[1]],I=G.I;skyT(W,Hh);
 // 影子照到哪里：狮子和它附近
 const c0=LN.on?LS.mid&&LN.on?[LN.p[0],LN.p[1],LN.p[2]]:LN.p:V.tgt,sp=DR.on&&c0[1]<FLOOR+4?boxQ(DR.p[0]-2.1,DR.p[0]+2.1,GY,DR.p[1]+2.1,DR.p[2]-2.1,DR.p[2]+2.1):boxQ(c0[0]-1.15,c0[0]+1.15,c0[1]-(LN.w.slip>.1?1.6:.5),c0[1]+(LN.w.rear>.05?2.6:1.65),c0[2]-1.15,c0[2]+1.15),SM=fitSM(sp,[c0[0],c0[1],c0[2]],.25);
 const LP=new Float32Array(16),LC=new Float32Array(12);if(LS.fc&&!calm.matches){const b=PO.find(q=>q.on&&q.last);if(b){const y=b.p[1]-1.2+3.6*FC.k;[-1,1].forEach((s,i)=>lamp(i+1,[b.p[0]+s*FCX,y,b.p[2]+.1],[1,.62,.28],1.5+1.0*Math.sin(V.t*(9+i*2)),.22))}}else if(DR.on){lamp(1,[DR.p[0]-1.9,GY+.5,DR.p[2]+1.5],[1,.46,.14],1.6*LK.k,.25);lamp(2,[DR.p[0]+1.9,GY+.5,DR.p[2]+1.5],[1,.46,.14],1.6*LK.k,.25)}else{LA[1].i=LA[2].i=0}if(RG.on&&RG.k>.01){const p=ringP();lamp(3,[p[0],p[1]+.10,p[2]],[1,.56,.18],.34*RG.k,.05)}else LA[3].i=0;
 LA.forEach((l,j)=>{LP.set([l.p[0],l.p[1],l.p[2],l.i>.005?l.r:0],j*4);const k=(l.i>2?2+(l.i-2)*.30:l.i)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});const bk=clamp(V.bk,0,2.2),gg=.60+.40*LK.k,hy=ss(-5,1.5,V.eye[1]),FG=[(.55+1.15*V.fog)*mix(.012,1,hy),.42,GY,V.fog*mix(.35,1,hy)];ST.dc=ST.tri=0;
 const rg=[Math.cos(V.rg),Math.sin(V.rg)],rl=(x,y,z)=>[rg[0]*x+rg[1]*z,y,-rg[1]*x+rg[0]*z],RL=[...rl(-.893,.242,-.379),...rl(.90,.31,-.31)];
 const com=(p,v)=>{const u=p.u;const fw=DR.on?clamp(LN.w.fall):0;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uDim&&gl.uniform1f(u.uDim,V.dim*(p===G.pln||p===G.pfu||p===G.pfn?1-(LN.c===1?.70:LN.c===6?.60:FDL)*fw:(1-.55*clamp((SPE.k-.011)/.027))*(1-FDS*fw)));u.uT&&gl.uniform1f(u.uT,V.t%900);u.uRg&&gl.uniform2f(u.uRg,rg[0],rg[1]);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uPx&&gl.uniform2f(u.uPx,1/W,1/Hh);u.uFg&&gl.uniform4fv(u.uFg,FG);u.uGl&&gl.uniform1f(u.uGl,gg);u.uSk&&gl.uniform4f(u.uSk,0,0,0,0);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uRl&&gl.uniform3fv(u.uRl,RL);
  u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uBk&&bindT(p,'uBk',2,G.bk.t);u.uEv&&bindT(p,'uEv',4,G.ev);u.uFx&&bindT(p,'uFx',5,G.fx,gl.TEXTURE_3D);u.uCl&&bindT(p,'uCl',6,G.fc,gl.TEXTURE_3D);
  if(u.uBn){gl.uniform4fv(u.uBn,BNU);u.uSw&&gl.uniform4fv(u.uSw,SWU);if(u.uCt){const a=new Float32Array(18);a.set(CTU.subarray(LN.c0%8*9,LN.c0%8*9+9),0);a.set(CTU.subarray(LN.c%8*9,LN.c%8*9+9),9);gl.uniform3fv(u.uCt,a);const m=clamp(LN.cm);gl.uniform4f(u.uCm,m*1.10-.05,m>.001&&m<.999?1:0,0,0)}u.uEy&&gl.uniform4f(u.uEy,LN.eye===2?1:0,V.t*.7%1,LS.sm,0);u.uSm&&gl.uniform1f(u.uSm,LS.sm)}return u};
 const el=(v,n,i,t=gl.UNSIGNED_INT)=>{gl.bindVertexArray(v);if(i)gl.drawElementsInstanced(gl.TRIANGLES,n,t,0,i);else gl.drawElements(gl.TRIANGLES,n,t,0);ST.dc++;ST.tri+=n/3*(i||1)},di=(q,l)=>{if(q.c)el(l?q.v2:q.v,l?q.n2:q.n,q.c)};
 const skin=u=>{if(!I.skin.c)return;const r=clamp(DR.ring);gl.uniform4f(u.uSk,DR.hit,r,DR.ring>0&&DR.ring<1?(1-r)*(1-r)*1.4:0,1);di(I.skin,li);gl.uniform4f(u.uSk,0,0,0,0)},scr=(p,v)=>{if(!I.rod.c||!G.scr)return;const u=com(p,v),y=SCR.yaw,q=LS.sp||SCR.p,h=SCL*clamp(SCR.k);gl.uniform4f(u.uP,q[0],q[1],q[2],h);gl.uniform3f(u.uX,Math.cos(y),0,-Math.sin(y));gl.uniform3f(u.uY,0,1,0);gl.uniform3f(u.uZ,Math.sin(y),0,Math.cos(y));gl.uniform4f(u.uSc,SCL,V.t%900,clamp(SCR.k),.54);u.uTx&&bindT(p,'uTx',7,G.scr);el(G.scs.v,G.scs.n)};
 const pxm=Hh/(2*tf*V3.len(V3.sub(V.eye,LS.mid||LN.p))),far=V.f[1]<-.45,NF=(li?far?5:6:far?8:pxm>420?11:9),lion=li||far?G.ll:G.lf;
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);let u;if(LN.on){com(G.sln,SM);el(G.ll.hard.v,G.ll.hard.n);for(const k of[.22,.55]){u=com(G.sfu,SM);gl.uniform4f(u.uFu,1,.86,k,V.t%600);el(G.ll.fur.v,G.ll.fur.n)}}u=com(G.sso,SM);di(I.plate,1);di(I.qing,1);if(I.drum.c){di(I.drum,1);skin(u)}di(I.rod,1);for(const k of['leafA','leafB','leafC'])di(I[k],1);if(DR.on)di(I.paper);scr(G.ssc,SM);gl.disable(gl.POLYGON_OFFSET_FILL)}
 // 天、楼、街、灯火、一串一串的灯笼
 {const B=G.bk;gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);const p=G.pcl,u=p.u;gl.useProgram(p.p);bindT(p,'uNz',0,G.nz);bindT(p,'uPan',1,G.pan);bindT(p,'uMk',2,G.mkt);gl.uniform3fv(u.uCam,V.eye);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform4fv(u.uFg,FG);gl.uniform1f(u.uT,V.t%900);gl.uniform1f(u.uK,bk);gl.uniform1f(u.uGl,gg);gl.uniform1f(u.uLo,2*tf/B.h*1024/26);quad();ST.dc++;
  // 点点灯火
  {let n=0;const lw=V.f[1]>-.42,TS=lw?2.1:1,TL=26*TS,cx=V.eye[0]+V.f[0]*(lw?24:9),cz=V.eye[2]+V.f[2]*(lw?24:9),up=(li?.5:1);for(const s of BKS){if(n>=NBK*up)break;const a=s.a+V.t*.05*s.v,x=s.x*TS+Math.cos(a)*s.v*4,z=s.z*TS+Math.sin(a)*s.v*4,wx=x+TL*Math.round((cx-x)/TL),wz=z+TL*Math.round((cz-z)/TL);if(DR.on&&Math.hypot(wx-DR.p[0],wz-DR.p[2])<3.4)continue;const d=V3.dot(V3.sub([wx,GY+s.y,wz],V.eye),V.f);if(d<3)continue;BKA.set([wx,GY+s.y,wz,s.s*clamp(d*.12,.8,1.6),s.c[0],s.c[1],s.c[2],s.i*gg*bk*(.80+.20*Math.sin(V.t*(1.1+s.p*.3)+s.p*7))*.55*clamp(1.3-V.fog*.6)],n*8);n++}gl.bindBuffer(gl.ARRAY_BUFFER,G.bkb);gl.bufferSubData(gl.ARRAY_BUFFER,0,BKA);const w=com(G.pbk,vp);gl.uniform1f(w.uAs,Hh/W);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.bindVertexArray(G.bkv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);ST.dc++;gl.disable(gl.BLEND)}
  if(I.lampB.c||RPN[1]){gl.enable(gl.DEPTH_TEST);let u=com(G.plb,vp);gl.uniform1f(u.uK,bk);di(I.lampB);if(RPN[1]){com(G.prb,vp);el(G.rps[1].v,G.rps[1].n,RPN[1])}}
  gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
 // 粒子
 let pn=0;const pq=(x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl=0)=>{PA.set([x,y,z,s,r,g,b,a,vx,vy,vz,k,rt,sd,st,pl],pn*16);pn++};
 for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+36)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:k===3&&q.s>.015?.42:1),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;pq(q.x,q.y,q.z,k===3&&q.s>.015?q.s*.62:q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl)}if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 // 正式画：先狮子的硬零件，再场景，再毛（最外面一层先画），最后天
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);const setK=(u,k)=>u.uKd&&gl.uniform1f(u.uKd,k);
 if(LN.on){com(G.pln,vp);el(lion.hard.v,lion.hard.n)}
 {const u=com(G.pso,vp);setK(u,0);for(const k of['plate','qing','leafA','leafB','leafC','bamboo','cracker','knot','rod','paper'])di(I[k],li);if(DR.on){gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);setK(u,3);gl.uniform2f(u.uPf,DR.p[1]+1.2,DR.p[1]+4.2)}di(I.post,li);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);if(DR.on){setK(u,0);di(I.drum,li);skin(u);setK(u,2);di(I.stage)}setK(u,1);di(I.lamp,li);di(I.lampM)}
 scr(G.psc,vp);if(RPN[0]){com(G.prp,vp);el(G.rps[0].v,G.rps[0].n,RPN[0])}
 if(LN.on){gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);const fu=p=>{const u=com(p,vp);gl.uniform4f(u.uFu,NF,1,0,V.t%600);gl.uniform2f(u.uDn,DNS/24,DNC/4)};fu(G.pfu);el(lion.fur.v,lion.fur.n,NF+1);fu(G.pfn);el(lion.fin.v,lion.fin.n,lion.fin.c);gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)}
 {gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform2f(u.uP,1/G.bk.w,1/G.bk.h);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform1f(u.uK,1);gl.uniform1f(u.uT,V.t%900);quad();ST.dc++;gl.depthMask(true);gl.depthRange(0,1)}
 // 金圈：被挡住的地方也淡淡看得到；火花、烟、金箔
 if(RG.on&&RG.k>.01){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);const u=com(G.prg,vp),p=ringP(),a=RG.a,b=RG.b,d=RG.d,y=a[1]+.022,rr=RG.r||.235;gl.uniform4f(u.uP2,p[0],p[1],p[2],0);const one=(al,z)=>{if(z)gl.enable(gl.DEPTH_TEST);else gl.disable(gl.DEPTH_TEST);gl.uniform1f(u.uAl,al);gl.uniform4f(u.uP,p[0],p[1],p[2],rr);gl.uniform4f(u.uK,RG.k,RG.hot,0,0);el(G.rgs.v,G.rgs.n);if(z){gl.uniform4f(u.uK,RG.k,RG.hot,0,1);el(G.rgs.v,G.rgs.n)}if(d>.02){const k=Math.max(0,1-rr/Math.max(.01,V3.len(V3.sub(p,a))));const e=V3.mix(a,p,k);gl.uniform4f(u.uP,a[0],y,a[2],0);gl.uniform4f(u.uP2,e[0],e[1],e[2],0);gl.uniform4f(u.uK,RG.k*(z?1:.6),RG.hot,0,2);el(G.rgs.v,G.rgs.n);gl.uniform4f(u.uP2,p[0],p[1],p[2],0)}};one(.30,false);one(.85,true);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND)}
 if(pn){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)}
 resolveBloom(1.45,.88); gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP||V.tgt);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);{const a=.17*(1-Math.exp(-V.rad*5)),b=SPE.k,q=b>a?proj(LN.on?LS.mid||LN.p:V.tgt):V.rc;gl.uniform1f(c.uRad,calm.matches?0:Math.max(a,b));gl.uniform2f(c.uRc,q[0],q[1])}gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,(V.gr??.012)*Math.min(1,V.fade*4));gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}gl.uniform1f(c.uDg,V.dg);quad();gl.activeTexture(gl.TEXTURE0);if(G.wm<9)G.wm++}
const DNS=175,DNC=40;                                             // 毛有多密（一米几根）、一撮多大（一米几撮）
function ringP(){const d=RG.d,a=RG.a,b=RG.b;return[mix(a[0],b[0],d),(d>1?b[1]:mix(a[1],b[1],d))+.022,mix(a[2],b[2],d)]}
// —— 镜头：给几个一定要看到的点、屏幕上可以用的一块地方，自己算要退多远。记成 [仰角, 转角, 多远, 看哪里×3, 视角, 横移, 直移, 歪] ——
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
// 镜头平滑地走过去，t 是大约要几秒
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
// ===== 声音：醒狮的大鼓、铜钹、铜锣，一路跟着跳；鼓滚、脚步、铁桩、竹笛、三米大鼓、咬青菜、爆竹、唢呐。全部当场算出来，没有录音 =====
class XSnd{
  /* 最响的那一下离叫它多少秒（量出来的，test/snd/check.mjs sync）。喇叭自己慢多少看 lag() */
  static HIT={tick:.004,draw:.004,turn:.05,hop:.49,leap:.004,land:.004,rise:.42,shrink:.09,slip:.01,fall:.04,boom:.004,daze:.124,bite:.012,chew:.01,spit:.012,scroll:.36,cracker:.03,win:.5,record:.44,ui:.01,swish:.05,big:.004};
  /* 每样东西放多大 */
  static G={beat:.62,hold:.5,zh:.3,tick:.65,cq:.6,xl:.5,tn:.2,rs:.46,sk:1,hp:.45,leap:.4,lp:.42,land:.62,ld:.6,lc:.6,tp:.4,gb:.4,sl:.5,fall:.19,boom:.94,my:.8,lx:.22,rear:.56,bite:.9,chew:.6,spit:.36,scroll:.56,pz:.6,win:.92,lg:.45,sz:.5,ui:.42,swish:.175};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={dh:[4,1],ds:[4,.7],dk:[5,.12],dc:[3,1.1],dx:[4,.24],gb:[2,1.2],gr:[2,2.7],tq:[6,.12],ke:[4,.14],fang:[4,.24],xl:[2,.8],lp:[3,.8],ld:[4,.42],lc:[2,1],tn:[2,.8],rs:[2,.75],sk:[2,.42],hp:[2,.8],sl:[2,.6],lx:[3,1],my:[3,.4],cw:[3,.34]};
  static SR={ds:32000,dh:32000,gr:32000,ld:32000,lp:32000,lc:32000,rs:32000,bm:32000,wi:32000,lg:32000,sz:32000,dz:32000,gb:32000,pz:44100};
  /* 一路打的鼓点。四小节一段，一小节十六格：三星「咚、咚、咚——」、五点「咚、咚、咚咚咚」、三星、七星「咚咚、咚咚咚、咚咚——」。
     每一格的数字是门槛：越跳越后面（k 越大），过得了门槛的格子越多，所以是一点一点密起来；数字越小的打得越重。D 大鼓、C 铜钹、G 铜锣、K 鼓边（0 就是首页，只有它） */
  static BT={D:'1958194719583946'+'1948195817181957'+'1857194719563845'+'1818111718163545',C:'2.6.1.6.1.6.3.7.'+'1.6.2.6.1.5.1.7.'+'2.6.1.6.1.6.3.7.'+'1.2.122.1.2.4.55',G:'3.......5.......'+'6.......6...8...'+'4.......5.......'+'6.......7...8...',K:'0.2.0.2.0.2.0.0.'+'0.2.0.2.0.0.0.2.'+'0.2.0.2.0.2.0.0.'+'0.0.000.0.0.2.2.'};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.qs=0;this.hv=1;this.bk=this.bv=0;this.bt=0;this.bs=0;
    this.q=['ir','ke','fang','silk','dk','tq','dh','ds','dx','dc','gb','gr','zh','lp','ld','cq','xl','tn','rs','lc','tp','sk','hp','sl','dz','bm','my','lx','rr','bi','cw','sp','sc','wi','pz','lg','sz'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
  /* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
  warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
      go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
      next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
  _todo(){return !!(this.q.length||this._d0())}
  _d0(){return this.c&&Object.keys(this.D)[0]}
  _bite(){const k=this._d0();if(k){this.buf(k);if(k==='ir')this._ir();return}  // 先装好，要响的时候不用搬
    const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||XSnd.MK[j.k](XSnd.kit(0,XSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
  /* 算好了没有 */
  _has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
  /* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
  _rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 一开页面就按得飞快、真的那一份还没算好：用一口沙沙的气过两个滤波器先顶着（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
  static FB={ke:[.03,.0006,1500,1200,2,1.6],fang:[.03,.0006,1100,950,3,1.8],silk:[.26,.08,2600,4600,.8,.9],tq:[.02,.0004,2600,2100,3,1.6],cq:[.16,.03,2400,3200,1.2,.8],xl:[.25,.001,1500,1700,2,1.1],dk:[.03,.0005,1900,1400,2,1.4],dh:[.26,.001,260,120,1.2,2.8],ds:[.16,.001,280,140,1.2,2.2],dc:[.4,.001,5200,4200,.6,1],dx:[.07,.001,5200,4600,.7,1],gb:[.5,.002,620,480,1,1.6],gr:[1.8,1.5,170,330,.9,2.4],zh:[.2,.05,1800,2600,1,.7],lp:[.5,.2,600,1500,.7,1.3],ld:[.12,.0008,620,320,1,2.2],lc:[.5,.02,900,600,.8,1.4],tp:[.4,.1,2600,5200,1,.9],
    tn:[.3,.04,5200,6800,1,.6],rs:[.42,.05,420,900,1,1.2],sk:[.26,.02,1500,520,3,1.4],hp:[.1,.03,800,500,1,1.2],sl:[.4,.02,2600,1500,2,1.2],dz:[.95,.03,1900,420,9,2.4],bm:[.8,.002,150,70,.9,3],my:[.12,.0008,420,380,5,2.4],lx:[.4,.001,3500,3450,12,2],rr:[1.4,1.3,240,420,.6,2],bi:[.16,.001,2600,1600,.6,2],cw:[.12,.002,1500,800,.8,1.6],sp:[.5,.004,900,2600,.6,1.4],sc:[.4,.3,1600,4200,.8,1],wi:[1.2,.5,240,110,.7,2.4],pz:[1.6,.1,2600,2200,.5,1],lg:[1.2,.004,560,430,.7,1.6],sz:[1,.05,1500,1700,1.2,1.1]};
  _fb(k,o){const p=XSnd.FB[k];if(!p)return XSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
    s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:XSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||XSnd.MK[k](XSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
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
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 大鼓、大锣走这条：连限幅都不过，最快、最重（自己已经先限好）
    this.ag=G(0);this.ag.connect(m);  // 一路打的鼓点
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);const aw=G(.12);this.ag.connect(aw);aw.connect(this.rv);this._bus();if(this._has('ir'))this._ir();this.warm()}
  _ir(){if(!this.rv.buffer&&this._has('ir'))try{this.rv.buffer=this.buf('ir')}catch(e){}}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下 */
  static BK='dwhe';
  _bus(){const c=this.c,b={n:0};for(const k of XSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...XSnd.BK].map(k=>b[k]);return this.b=b}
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
  play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=XSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}let hs;if(o.hs){hs=this._bq('highshelf',.7,o.hs);x.connect(hs);x=hs;ns.push(hs)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;V.hs=hs;return V}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 一路打的狮鼓。beat(k) 只是把它换到新的紧度，从来不重开：格子照走，快慢两三拍里滑过去。k 0 只有很轻的鼓边，1 是最密 ---------- */
  beat(k=0){this.bk=this._k(k);if(!this._big())return void(this.want=true);if(!this.as){this.wn++;for(const s of'fbqw')this._off(s,.9)}this._am(true)}
  /* 只停鼓点 */
  rest(){this._am(false)}
  _am(on){this.want=!!on;if(!on){this.as=null;clearTimeout(this.tb);this._off('d',.05);return}if(this.as||this.qt||!this.live(1))return;this.as=1;this.bv=this.bk;this.bs=0;this.bt=this.t+.06;this._hu(1,.004);this._bs()}
  /* 排鼓点：往前看 .3 秒，每 60 毫秒补一次。画面卡久了就跳过去，不会一下子全部冲出来 */
  _bs(){clearTimeout(this.tb);if(!this.as||!this.c)return;if(this.live()){const n=this.c.currentTime;while(this.bt<n+.3){if(this.bt>n-.01)this._st(this.bt,this.bs&63);this.bv+=(this.bk-this.bv)*.14;this.bt+=15/(104+52*this.bv);this.bs++}}if(!this.o.ctx)this.tb=setTimeout(()=>this._bs(),60)}
  /* 第 i 格：过得了门槛的才打。同一面鼓，新的一槌下去，上一槌的余音就压掉 */
  _st(t,i){const T=XSnd.BT,k=this.bk,A=XSnd.G.beat*(.3+.7*Math.pow(k,.85)),R=this._r,h=x=>{const c=T[x].charCodeAt(i)-48;return c<0||c>9||c>k*10+.01?-1:c},P=(n,g,o)=>{const u=t+R(-.0025,.0025),v=this.play(n,Object.assign({t:u,g:g*A*R(.92,1.07),to:this.ag},o));v.S='d';v.t0=u;return v},d=h('D'),c=h('C'),g=h('G'),b=h('K'),w=(1.04-.062*d)*(i%16?1:1.12),s=i&1?.1:-.06;
    if(d>=0){const v=P(d<3||d<5&&k>.6?'dh':'ds',.6*w,{r:R(.99,1.01)*(d<3?1:1.02)*(1+.05*k),p:s}),q=this.dv;if(q&&q.f&&!q.x)q.f.gain.setTargetAtTime(.25,v.t0,.025);this.dv=v}else if(b>=0&&(!b||k<.5))P('dk',(k?.34:1.1)*(i%4?.72:1),{p:.16+s});
    if(c>=0)P(!i||c<4&&(i%16===0||k>.55&&i%8===0)?'dc':'dx',(1-.07*c)*.3,{p:.3});if(g>=0)P('gb',.34*(1-.05*g),{p:-.34,i:i&16?1:0,D:[.3,.2]})}
  /* 狮子一动，鼓就跟着它：后面排好的全部不要，从 t 开始接第 i 格 */
  _ph(t,i=0){if(!this.as)return;const n=this.c.currentTime+.001;for(const v of[...this.V])if(v.S==='d'&&v.t0>n)v.stop(.004);this.bt=t;this.bs=i;this._bs()}
  /* 鼓点剩几成 */
  _hu(v,d){this.hv=v;if(!this.c)return;const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(v,t,d)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 能不能出声。正在静的话，下一个声音来了就打开；刚叫醒、声音还没真的开也先排着 */
  _big(){this._ck();this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);return true}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* 说自己在跑、时间却不走：换一个 */
  _ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
  _i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
  /* ---------- 抽签：毛色一跳，竹签响一下，越慢越重；停下来，从签筒里抽出一支，小锣「台」 ---------- */
  tick(k=0){if(this._no('ti',.03))return;k=this._k(k);this.play('tq',{g:XSnd.G.tick*(.6+.4*k)*this._r(.9,1.08),r:this._r(.97,1.03)*(.95+.13*k),p:this._r(-.35,.35),to:this.b.h,w:.07}).S='t'}
  draw(){if(this._no('dr',.1))return;const t=this.t,b=this.b,G=XSnd.G;this._off('t',.05);this.play('cq',{t,g:G.cq,p:-.12,to:b.h,w:.06}).S='t';this.play('xl',{t,g:G.xl,i:0,p:.08,to:b.h,w:.16}).S='t'}
  /* 换人：钹边轻轻一擦，一串小铃 */
  turn(){if(this._no('tu',.1))return;this.play('tn',{g:XSnd.G.tn,p:.12,to:this.b.h,w:.14}).S='m'}
  /* 下一根桩顶上来，.42 秒「喀」卡住；桩变小：木头一路滑下去，有点坏心眼 */
  rise(){if(this._no('rs',.1))return;this.play('rs',{g:XSnd.G.rs,p:.1,to:this.b.h,w:.1}).S='m'}
  shrink(){if(this._no('sk',.1))return;this.play('sk',{g:XSnd.G.sk,p:.1,to:this.b.h,w:.1}).S='m'}
  /* ---------- 按住：鼓点压低，大鼓滚起来，越滚越响、越高、越密；布和铁桩「吱」一声。放手就断 ---------- */
  hold(){if(!this._big()||this._gap('ho',.05))return;const t=this.t,b=this.b,G=XSnd.G;this._off('h',.01);this._hu(.24,.05);this.play('zh',{t,g:G.zh,to:b.h,w:.05}).S='h';this.play('gr',{t:t+.02,g:G.hold,to:b.h,w:.06}).S='h'}
  drop(){this._ck();if(!this.live())return;this._off('h',.05);this._hu(1,.1)}
  /* 按太短：原地小跳一下，.49 秒落回来 */
  hop(){if(this._no('hp',.1))return;this.play('hp',{g:XSnd.G.hp,to:this.b.h,w:.08}).S='m'}
  /* ---------- 放手：滚奏一刀切断，一记大钹，风「呼」一声，毛布甩起来。鼓憋住，等它落地 ---------- */
  leap(d=2){if(!this._big()||this._gap('le',.05))return;d=Math.min(4.6,Math.max(.3,+d||2));const t=this.t,b=this.b,G=XSnd.G,T=.40+.062*d;this._off('h',.01);this._ph(t+T+.12);this._hu(1,.02);this.play('dc',{t,g:G.leap,p:.12,D:[.28,.16],to:b.h,w:.12}).S='l';this.play('lp',{t:t+.004,g:G.lp*(.8+.1*d),r:.56/T,to:b.h,w:.08}).S='l'}
  /* ---------- 落地：四只脚踩在铁盘上，大鼓、大钹同一下「咚锵」，鼓点从这里重新起。q 1 正中：再一声亮的锣、一串往上的铜片；2 好险：脚乱踩、桩在晃，.66 秒才「咚」站住 ---------- */
  land(q=0){if(!this._big()||this._gap('ld',.05))return;q=this._i(q,0,2);const t=this.t,b=this.b,G=XSnd.G,e=q===2?.66:0,M=q===1,P=(k,o)=>{this.play(k,Object.assign({to:b.h},o)).S='m'};this._off('l',.12);this._off('h',.01);this.lb=(this.lb||0)^32;const D=15/(104+52*this.bv);this._ph(t+e+D,this.lb+1);this._hu(1,.004);
    P('ld',{t,g:G.ld*(q===2?.8:1),w:.08});if(q===2)P('lc',{t,g:G.lc,w:.08});
    P('dh',{t:t+e,g:G.land*(M?1.12:1),i:0,r:.97,w:.12});P('dc',{t:t+e,g:G.leap*(M?1.2:1.1),p:.2,D:[M?.4:.2,.16],w:.12});P('gb',{t:t+e,g:G.gb*(M?.9:.8),p:-.25,D:[.3,.2],w:.1});
    if(M){P('xl',{t:t+.004,g:G.xl*1.1,i:0,r:1.12,p:-.1,w:.2});P('tp',{t:t+.03,g:G.tp,w:.18})}}
  /* ---------- 没踩到：爪子在盘边刮两下；掉下去，竹笛从高滑到低，自己停；「咚——」 ---------- */
  slip(){if(!this._big()||this._gap('sl',.2))return;this.play('sl',{g:XSnd.G.sl,to:this.b.h,w:.08}).S='f'}
  fall(){if(!this._big()||this._gap('fa',.3))return;for(const s of'hlm')this._off(s,.1);this._off('f',.03);this.play('dz',{g:XSnd.G.fall,to:this.b.h}).S='f'}
  /* 全场最重：摔在三米大鼓上，鼓皮抖很久；.67 秒弹起来再落下，小的一声 */
  boom(){if(!this._big()||this._gap('bm',.3))return;this.wn++;for(const s of'hlmftq')this._off(s,.02);this.play('bm',{g:XSnd.G.boom,to:this.b.e}).S='b'}
  /* 头晕：木鱼走两圈，小铃绕着头转 */
  daze(){if(!this._big()||this._gap('da',.5))return;const id=++this.wn,G=XSnd.G,b=this.b,t=this.t,L=[],s=(d,k,g,o)=>L.push([d,()=>{this.play(k,Object.assign({t:t+d,g,to:b.h,w:.12},o)).S='b'}]);
    for(let j=0;j<16;j++){const a=j/8*6.2832,z=1-j/26;if(j%2===0)s(.12+j*.135,'my',G.my*(j%8?.5:.8)*z,{i:j%3,r:(j%8?1.1:.82)*(1-.012*j),p:.75*Math.cos(a)});s(.16+j*.135,'lx',G.lx*(.6+.3*Math.sin(a))*(j&1?.6:1)*this._r(.85,1.1)*z,{p:.85*Math.cos(a+.6),r:(j&1?1.12:1)*this._r(.99,1.01),D:[.09,.09],w:.16,f:5200+4200*Math.sin(a)})}this._song(L,t,()=>this.wn===id)}
  /* ---------- 采青：站起来，锣鼓越打越密，等 hush() 一刀切断；全静；「喀嚓」；嚼三下，一下一声鼓 ---------- */
  rear(){if(!this._big()||this._gap('re',.5))return;this._am(false);for(const s of'hlm')this._off(s,.3);this.play('rr',{g:XSnd.G.rear,to:this.b.h,w:.08}).S='q'}
  bite(){if(!this._big()||this._gap('bi',.1))return;this._off('q',.01);this.play('bi',{g:XSnd.G.bite,to:this.b.h,w:.06}).S='q'}
  chew(i=0){if(!this._big()||this._gap('cw',.05))return;i=this._i(i,0,2);const t=this.t,b=this.b,G=XSnd.G;this.play('dh',{t,g:G.land*(.62+.14*i),i:i+1,r:.94+.05*i,to:b.h,w:.1}).S='q';this.play('cw',{t:t+.004,g:G.chew*(1+.12*i),i,to:b.h,w:.05}).S='q'}
  /* 「噗」，湿湿的叶子满天飞；对联「唰」一声展开；两串爆竹从头炸到尾 */
  spit(){if(!this._big()||this._gap('sp',.2))return;this.play('sp',{g:XSnd.G.spit,to:this.b.h,w:.08}).S='q'}
  scroll(){if(!this._big()||this._gap('sc',.2))return;this.play('sc',{g:XSnd.G.scroll,to:this.b.h,w:.08}).S='q'}
  cracker(d=3.6){if(!this._big()||this._gap('pz',.3))return;d=Math.min(4.2,Math.max(.6,+d||3.6));this.play('pz',{g:XSnd.G.pz,o:Math.max(0,3.6-d),r:Math.min(1,3.6/d),to:this.b.h,w:.1}).S='w'}
  /* ---------- 采到青：鼓滚起来，.5 秒大锣大鼓大钹一起落下，唢呐吹，锣鼓跟着打七星，爆竹炸完那一下全部收住 ---------- */
  win(){if(!this._big()||this._gap('wi',1.5))return;const id=++this.wn;for(const s of'hlmfb')this._off(s,.3);const G=XSnd.G,b=this.b,t=this.t,T=XSnd.HIT.win,L=[],E=.1,s=(d,k,g,o)=>L.push([d,()=>{this.play(k,Object.assign({t:t+d+this._r(0,.003),g,to:b.h,w:.1},o)).S='w'}]);
    s(0,'wi',G.win,{t,to:b.e,w:0});s(T,'lg',G.lg*1.2,{D:[.6,.3],to:b.e,w:0});s(T+.2,'sz',G.sz,{p:.12});
    '1...1.1.1.2.1...1.1.111.1.1.2222'.split('').forEach((c,i)=>{const d=T+.4+i*E;if(c!=='.'){s(d,'dh',.5*(c==='1'?1:.8),{p:i&1?.1:-.08});s(d,i%16?'dx':'dc',.3,{p:.3,...(i%16?{}:{D:[.2,.15]})})}if(i%8===0)s(d,'gb',.36,{p:-.3,D:[.25,.2]})});
    s(T+3.62,'lg',G.lg*1.2,{D:[1.1,.4],to:b.e});s(T+3.62,'dh',.95,{r:.86,to:b.e});s(T+3.62,'dc',.5,{D:[.5,.3],p:.2});this._song(L,t,()=>this.wn===id)}
  /* 破纪录：一小段七星鼓，小锣、大钹一齐，铜片一路上去 */
  record(){if(!this._big()||this._gap('rc',1))return;const id=++this.wn,G=XSnd.G,b=this.b,t=this.t,L=[],s=(d,k,g,o)=>L.push([d,()=>{this.play(k,Object.assign({t:t+d,g,to:b.h,w:.12},o)).S='w'}]),H=XSnd.HIT.record-.004;
    [0,.11,.22,.275,.33].forEach((d,j)=>{s(d,'dh',.34+.06*j,{r:1+.03*j,p:j&1?.1:-.1});if(j<3)s(d,'dx',.2,{p:.3})});s(H,'dh',.56,{i:0,r:.94,to:b.e});s(H,'dc',.42,{D:[.5,.25],p:.2});s(H,'xl',G.xl*1.1,{i:0,p:-.15});s(H,'gb',.36,{p:-.3});s(H+.02,'tp',G.tp*1.1,{w:.2});this._song(L,t,()=>this.wn===id)}
  /* 大场面的一记：大鼓加大锣 */
  big(x=1){if(!this._big()||this._gap('bg',.15))return;x=.35+.65*this._k(x==null?1:x);const t=this.t,b=this.b,G=XSnd.G;this.play('dh',{t,g:.9*x,i:0,r:.84,to:b.e,w:.1}).S='w';this.play('lg',{t,g:G.lg*.7*x,D:[.35,.25],to:b.e}).S='w'}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=XSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  /* 换画面：上一个画面还在响的慢慢收掉（鼓点不管） */
  swish(){if(this._no('si',.05))return;this.wn++;this._hu(1,.1);for(const s of'thlmfbqw')this._off(s,.35);this.play('silk',{g:XSnd.G.swish,r:this._r(1.35,1.5)})}
  /* ---------- 停：五十毫秒内连鼓点、回音一点都不剩。之后叫别的照样响，不用叫醒（旧的整组关掉，新的走新的一组） ---------- */
  stop(){this._sz();const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of XSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  _sz(){this.wn++;this.want=false;this.as=null;clearTimeout(this.tb)}
  /* ---------- 一刀切断：鼓、锣、笛子、回音，十毫秒内全部到零，直到下一个声音 ---------- */
  hush(){this._sz();if(this.qt)return;this.qt=true;if(!this.live())return;const t=this.t,b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.006)};F(this.gt.gain,1);for(const k of XSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);F(this.ag.gain,this.hv);this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
  /* 叫醒。来电、切走又回来，iPhone 会把声音停住：不是 running 就 resume，一秒里多试几次；说自己在跑、时间却不走，就停一下再开。
     关掉了、或者半秒还叫不醒，就另外开一个，两个一起叫，谁先醒用谁（iPhone 没有人碰屏幕的时候，新开的不一定准响，所以旧的先不丢） */
  wake(q=0){if(this.qt){this.qt=false;if(this.c){this._gate(.3)}}if(this.o.ctx||!this.on||this.hid||!this.c&&this.kick<0)return;this.kick=performance.now();const t0=this.kick-q,id=this.wk=(this.wk||0)+1;if(!this.c||this.c.state==='closed')this._new();if(!this.c)return;let z=0,sk=0,T=this.c.currentTime,P=t0,c1=null;const bye=()=>{if(c1){c1.close().catch(()=>{});c1=null}},up=c=>c.resume().catch(()=>{});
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
    ev=function*(K,ch,fd,q,f){const[N,L]=XSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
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
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,skin,stick,sub,lvl,norm,lim,end,cut,ev,thud,seg,put,roam,hall,add}}
  /* 一面大铜锣的共振。低的一个一个写，往上密密一片；越高的越晚才涌出来（力气从低的一层一层传上去），也越快散掉。F 大小，B 涌得多慢，L 散得多慢，n 上面几个，br 多亮 */
  static gong(k,F,{B=1,L=1,n=300,br=1,lo=1,top=12500}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*12/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[41,.2],[62,.35],[88,.5],[107,.65],[131,.85],[162,1],[183,.7],[203,.95],[235,.75],[262,1],[285,.65],[303,.95],[338,.75],[371,.8],[404,.7],[446,.8],[489,.65],[531,.7]])add(f*F,a*lo);
    for(let i=0;i<26;i++)add((235+(i+U(0,1))*14.5)*F,.2*(lo+br));  // 中间补密，跟上面那一片接得起来
    for(let i=0;i<n;i++){const f=560*pow(top/560,(i+U(0,1))/n)*F,o=Math.log2(f/3400)/.95;add(f,br*.5*(1-.3*Math.exp((560-f/F)/300))*(1+.5*Math.exp(-o*o))/(1+pow(f/12000,2)))}return M}
  /* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
  static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
  /* 一片金甲：薄薄弯弯的，共振又多又密，不成倍数；碰在哪里，响的就不一样。f 最低那个音，T 几秒散完，h 多硬 */
  static pian(k,f,n=12){const U=k.U,Y=k.SR*.43;return Array.from({length:n},(_,i)=>[f*(1+.33*(i+U(-.35,.35))),U(.5,1)/Math.pow(1+i*.5,.35)]).filter(m=>m[0]<Y)}
  static jia(k,d,t,M,g,T,p=0,h=1){if(!M.length)M=XSnd.pian(k,M);const U=k.U;k.nw(d,t,.00005/h,g*1.3,{p});k.burst(d,t,.006,U(4500,7500)*h,3200*h,.6,g*1.6,{a:.00005,p});for(const[f,a]of M)k.mode(d,t,f,g*a*U(.1,1)*.42,T*.5*Math.pow(M[0][0]/f,.45)*U(.7,1.2),{a:.0001,p,c:U(0,1)<.5})}
  /* 撞下去的那一刻：几道冲击波、几十公斤的重量、最低的一层 */
  static*zhuang(k,d,t,g,r,T,lo){const U=k.U;for(const[u,w,a]of[[0,.0009,1.7],[.0013,.0004,1.3],[.0037,.0012,1.1],[.0076,.0014,.8]])k.nw(d,t+u,w,a*g,{p:U(-.15,.15)});k.thud(d,t,1.6*g,r,T);k.burst(d,t,.13,640,240,.6,1.1*g,{a:.0008});yield;if(lo)yield*k.sub(d,t,.7,40*r+6,64,.04,2,.14,.0015,lo*g)}
  /* 收尾：加大殿的回音，再压好 */
  static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*XSnd.fin(k,d,fd,q,th)}
  /* 竹笛：一口气吹过孔边，气流自己摆来摆去（走到对边要一点时间），推着竹管里的空气来回跑；孔上贴着薄薄的笛膜，会沙沙地跟着抖。F(t) 几赫，A(t) 多用力 */
  static*di(k,T,F,A,{br=.2,mo=.4}={}){const SR=k.SR,N=4095,n=T*SR|0,o=new Float32Array(n),B=new Float32Array(N+1),J=new Float32Array(N+1),w1=k.roam(14),w2=k.roam(3),q=.7-.1*22050/SR,X=k.flt(),Y=k.flt();let lp=0,x1=0,y1=0,s1=0,o1=0,D=100,Jd=30,a=0,z=0,z1=0,nz=0;X.set(3300,.8);Y.set(5200,.9);
    const rd=(b,i,D)=>{const x=i-D,j=Math.floor(x),f=x-j;return b[j&N]*(1-f)+b[j+1&N]*f};
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR,f=F(t)*(1+.006*w1()+.008*w2())*.66666;D=Math.max(6,SR/f-q/(1-q)*.9-1);Jd=D*.32;a=A(t)*(1+.08*w1());if((i&2047)===2016)yield}
      nz+=(k.rn()-nz)*.6;const e=rd(B,i,D);lp=lp*q-(1-q)*e;const y=lp-x1+.995*y1;x1=lp;y1=y;J[i&N]=a*(1+br*nz)-.5*y;let v=rd(J,i,Jd);v=v*(v*v-1);v=v>1?1:v<-1?-1:v;B[i&N]=v+.5*y;const s=.3*e;z=Math.tanh(s*5)*Math.abs(Math.tanh(s*5));o1=s-s1+.995*o1;s1=s;o[i]=o1+mo*(X.bp(z)+.7*Y.bp(z+nz*a*.05))*.3+nz*a*.004}return o}
  /* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…]，两个音中间气不断，短的音才吹得响；q 这个人的音准，bd 滑音多慢 */
  static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[1080,2,1],[1720,3,.7],[2650,2.6,1.1],[3650,3,.8],[5600,2.2,.35]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
    for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=a*(u<0?0:u>D?max(0,1-(u-D)/.05)*.7:min(1,.7+u/.02))*(1+.3*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
      e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
  /* 一口清脆的菜：一大片很小很小的断裂，先密后疏，每一下都又短又尖；n 几下，T 多快散，f0 到 f1 多高 */
  static cui(k,d,t,n,T,f0,f1,g,p=0){const U=k.U;for(let i=0;i<n;i++){const u=-Math.log(1-U(0,.97))*T,a=g*(.18+Math.pow(U(0,1),2.6))*Math.exp(-u/T*.4),f=f0*Math.pow(f1/f0,U(0,1)),q=p+U(-.35,.35);k.nw(d,t+u,U(.00003,.00014),a*.75,{p:q});k.burst(d,t+u,U(.0025,.009),f,f*.7,.9,a*1.5,{a:.00006,p:q});if(i%3===0)k.mode(d,t+u,f*U(.3,.6),a*.5,U(.005,.016),{a:.0001,p:q})}}
  /* 两片铜钹：碰上去会抖着再碰几下，高音糊成一片「锵」。T 几秒散完，f 低的那一头，n 几个音 */
  static*bo(k,d,t,T,f=430,n=220,g=.6,hs=1){const U=k.U,M=[];for(let i=0;i<n;i++){const F=f*Math.pow(13500/f,(i+U(0,1))/n),h=F/1000;M.push([F,g*U(.25,1)*.16*(h<1?.55+.45*h:1)/(1+Math.pow(h/7,3)*.6),T*U(.6,1.3)/(1+Math.pow(h/5,1.4)*.8),.0006+.004*U(0,1)*Math.min(1,h/3),U(-.7,.7),U(6,40),U(.1,.55)])}
    yield*k.bank(d,t,M,.012,.05,.02,.2);for(const p of[-.4,.4]){k.burst(d,t,T*.42,U(5700,6300),4200,.35,1.4*hs,{a:.003,p});yield}for(const[u,a]of[[0,1],[U(.004,.008),.7],[U(.011,.019),.5],[U(.024,.04),.34]]){k.nw(d,t+u,.00005,g*a);k.burst(d,t+u,.03,5600,3800,.45,1.3*g*a,{a:.0002});k.burst(d,t+u,.014,1800,1100,.7,g*a)}yield}
  /* 「呼」：东西从身边掠过去，风声先高后低、先大后小。B=[两头几赫, 中间几赫, 多窄, 多大, 左右]，mid 最响在哪里，fl 布在抖，抖多深 */
  static*hu(k,d,t,T,B,mid=.45,fl=0){const SR=k.SR,n=T*SR|0,i0=t*SR|0,w=k.wob(5,14,5),ex=Math.log(.5)/Math.log(mid);for(const[f0,f1,q,g,p]of B){const F=k.flt(),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p),A=d[0],C=d[1];let e=0;for(let i=0;i<n&&i0+i<A.length;i++){if((i&31)===0){const s=Math.sin(3.1416*Math.pow(i/n,ex));F.set(f0*Math.pow(f1/f0,s),q);e=Math.pow(s,1.7)*Math.exp(fl*w(i/n))}const y=F.bp(k.rn())*e;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
    /* 夜里的广场：四周的屋檐、看台一道一道弹回来，没有屋顶，散得很快 */
    *ir(k){const sr=k.SR,T=1.6,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3000/sr),p=1-exp(-6.28*220/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*5)+a*.7*exp(-t*4.4)+(x-b)*.4*exp(-t*12))*(1-exp(-t/.05))*.55;if((i&4095)===0)yield}
        for(let j=0;j<9;j++){const i0=(.012+.019*j+.0035*j*j+k.U(0,.009))*sr|0,w=sr*.0004*(1+j*.5);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(.7-.05*j);c[i0+i]+=y*exp(-i/w)*2.1/(1+j*.35)}}for(let i=0,m=sr*.4|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
    /* ---------- 醒狮大鼓：厚牛皮、木头鼓身，两根硬木槌。dh 打在正中，实实的「咚」；ds 轻一点、偏外面；dk 打在鼓边的木头上「嗒」 ---------- */
    *dh(k){const U=k.U;return yield*k.ev('dh',1,.1,1.8,function*(d,t,s){yield*k.skin(d,t,[92,88,94,90][s],[.14,.24,.1,.19][s],1,1.5,650,{b:1});k.nw(d,t,.0014,.45);k.burst(d,t,.012,1900,1100,.7,.3,{a:.0006});k.burst(d,t,.04,900,450,.6,.35,{a:.001});k.burst(d,t,.5,300,140,.45,1.9,{a:.002})})},
    *ds(k){const U=k.U;return yield*k.ev('ds',1,.06,1.5,function*(d,t,s){yield*k.skin(d,t,[99,95,102,97][s],[.4,.5,.34,.46][s],.8,1,620,{b:1});k.nw(d,t,.001,.4);k.burst(d,t,.01,2100,1300,.7,.3,{a:.0005});k.burst(d,t,.035,1000,520,.6,.4,{a:.001});k.burst(d,t,.3,340,160,.45,1.6,{a:.002})})},
    *dk(k){const U=k.U;return yield*k.ev('dk',1,.02,1.3,function*(d,t){const f=U(560,680);k.nw(d,t,.00008,1.1);k.burst(d,t,.006,3900,2300,.7,1.3,{a:.0001});k.burst(d,t,.025,1500,1000,1,.7,{a:.0003});for(const[x,a,T]of[[1,.9,.034],[1.57,.9,.03],[2.31,.7,.022],[3.3,.45,.016],[4.7,.3,.011]])k.mode(d,t,f*x*U(.97,1.03),a*U(.6,1.1)*.8,T,{a:.0001});k.burst(d,t,.05,420,230,.7,.8,{a:.0008})})},
    /* 铜钹：dc 对打「锵——」，dx 打完马上夹住「嚓」 */
    *dc(k){return yield*k.ev('dc',2,.3,1.2,function*(d,t,s){yield*XSnd.bo(k,d,t,[1.9,1.7,2.1][s],[430,455,405][s])})},
    *dx(k){const U=k.U;return yield*k.ev('dx',1,.05,1.3,function*(d,t,s){yield*XSnd.bo(k,d,t,.3,[460,440,475,450][s],110);for(let i=0;i<7;i++)k.burst(d,t+.02+i*U(.008,.012),.01,U(3000,6000),3000,.9,.5*(1-i/8),{a:.0004})})},
    /* 铜锣：「哐——」 */
    *gb(k){return yield*k.ev('gb',1,.35,1.3,function*(d,t,s){yield*k.bank(d,t,XSnd.gong(k,[2.15,1.95][s],{n:80,L:.13,B:.22,br:1.1,lo:1.5,top:9000}),.05,.09,.012);k.nw(d,t,.0005,.8);k.burst(d,t,.02,1500,800,.6,1.2,{a:.0004});k.burst(d,t,.05,620,330,.7,1.1,{a:.001})})},
    /* ---------- 滚奏：两根槌轮流，从轻到重，越来越密，越滚越往皮绷得紧的地方去，所以越来越高。两秒到顶，再撑一下 ---------- */
    *gr(k){const U=k.U,Z=XSnd.SL.gr[1],d=k.buf(2*Z,2);for(let s=0;s<2;s++){let t=.004,n=0;while(t<Z-.24){const x=min(1,t/2),g=(.16+.84*pow(x,.75))*U(.86,1.1)*(n&1?.9:1),f=[88,85][s]*(1+.55*pow(x,.9))*U(.99,1.01)*(n&1?1.03:1),p=n&1?.16:-.16,T=s*Z+t;yield*k.skin(d,T,f,U(.14,.26)+.16*x,g,.3-.1*x,850+750*x,{p,b:1.4+.7*x});k.nw(d,T,.0005,.7*g,{p});k.burst(d,T,.012,2500+900*x,1500,.7,g*(.6+.5*x),{a:.0002,p});k.burst(d,T,.1,460+220*x,220,.5,1.5*g,{a:.001,p});t+=U(.92,1.08)/(10+15.5*pow(x,.65));n++;yield}}return yield*k.cut(d,XSnd.SL.gr,.05,2.2)},
    /* 狮子往下一蹲：毛布一沉，铁桩「吱」一声 */
    *zh(k){const U=k.U,d=k.buf(.6,2);k.burst(d,0,.2,900,2100,.7,.6,{a:.05,p:-.3});k.burst(d,.02,.2,1700,1100,.8,.45,{a:.06,p:.3});for(let i=0;i<22;i++)k.burst(d,U(.01,.22),U(.006,.02),U(1500,5200),1800,1.6,U(.05,.25),{a:.002,p:U(-.6,.6)});yield;const f=k.seg([[0,46],[.3,74],[.55,30],[1,20]]);yield*k.stick(d,.05,.26,f,x=>.55*pow(sin(3.14*min(1,x*1.02)),.7)*(x>.42&&x<.5?.1:1),[[640,9,1],[1130,12,.9],[1790,12,.8],[2660,14,.5],[3900,12,.25]],{j:.4,up:1.12});return yield*k.end(d,.1,1.3)},
    /* ---------- 跳出去：风「呼」地过去，毛布啪啪地甩，流苏沙沙地响，头上的小铃抖几下 ---------- */
    *lp(k){const U=k.U;return yield*k.ev('lp',2,.12,1.2,function*(d,t,s){const r=[1,1.08,.94][s];yield*XSnd.hu(k,d,t,.62,[[190*r,620*r,.8,1.5,-.2],[380*r,1300*r,.9,1.5,.2],[700*r,2300*r,1,.8,-.3],[1500*r,4600*r,.9,.35,.35]],.42,.35);
      let u=.04;for(let i=0;i<8;i++){const g=.75*sin(3.14*min(1,.2+u*1.5));k.burst(d,t+u,.05,U(420,640),300,.7,g,{a:.012,p:U(-.4,.4)});k.burst(d,t+u+.004,.03,U(1200,1900),900,.7,g*.4,{a:.008,p:U(-.4,.4)});u+=U(.044,.07)}yield;for(let i=0;i<16;i++)k.burst(d,t+U(.02,.5),U(.012,.03),U(1900,5200),2200,1.4,U(.04,.14),{a:.006,p:U(-.8,.8)})})},
    /* ---------- 四只脚踩上铁盘：前两只先到，后两只跟着。包鞋软，盘子铺了绒，底下是一根空心铁桩，「哐」地闷一声；身上的铃铛抖一下 ---------- */
    *ld(k){const U=k.U;return yield*k.ev('ld',2,.14,1.8,function*(d,t,s){for(const[u,g,p]of[[0,1,-.2],[U(.006,.013),.85,.2],[U(.044,.058),.72,-.12],[U(.06,.075),.6,.12]]){k.thud(d,t+u,.7*g,U(1.2,1.45),.07,p);k.nw(d,t+u,.0007,.5*g,{p});k.burst(d,t+u,.028,1500,700,.6,1.1*g,{a:.0006,p});k.burst(d,t+u,.07,460,230,.7,1.3*g,{a:.001,p});yield}
      const r=[1,.96,1.05,.92][s];for(const[f,a,T]of[[181,.7,.2],[268,.8,.19],[417,1,.15],[633,.9,.13],[921,.75,.1],[1390,.55,.09],[2110,.4,.07],[3170,.25,.05]])for(const c of[0,1])k.mode(d,t+c*.05,f*r*U(.985,1.015),a*(c?.28:.42),T,{a:.0004,p:U(-.35,.35),c});yield;for(let i=0;i<12;i++)XSnd.jia(k,d,t+.012+.16*pow(U(0,1),1.4),U(3400,6200),U(.03,.12),.05,U(-.7,.7))})},
    /* ---------- 好险：桩晃得嘎嘎响，脚在盘边乱踩，.66 秒四只脚「咚」地站稳 ---------- */
    *lc(k){const U=k.U,H=.66;return yield*k.ev('lc',2,.12,1.7,function*(d,t,s){let u=.07;for(let i=0;u<H-.09;i++){const g=U(.35,.75),p=i&1?.4:-.4;k.thud(d,t+u,.4*g,U(1.5,1.9),.05,p);k.burst(d,t+u,.022,1900,900,.6,1.1*g,{a:.0005,p});for(const f of[412,630,934,1420,2200])k.mode(d,t+u,f*U(.95,1.05),g*U(.12,.4),U(.04,.09),{a:.0003,p});u+=U(.055,.11);yield}
      const w=[[331,8,.9],[522,10,1],[884,12,.9],[1370,12,.7],[2150,12,.4]];for(const[a,b,p]of[[.05,.13,-.3],[.24,.12,.3],[.42,.1,-.2]])yield*k.stick(d,t+a,b,x=>62-30*x,x=>.5*sin(3.14*x),w,{j:.5,p,up:.92});
      for(const c of[0,.012]){k.thud(d,t+H+c,.9,U(1.05,1.25),.08,c?.15:-.15);k.burst(d,t+H+c,.07,470,220,.7,1.5,{a:.001});k.burst(d,t+H+c,.025,1500,700,.6,1,{a:.0006})}for(const[f,a,T]of[[181,.7,.18],[268,.8,.16],[417,.9,.13],[633,.7,.1],[921,.5,.08]])k.mode(d,t+H,f*U(.98,1.02),a*.45,T,{a:.0004})})},
    /* 正中：一排小云锣从低敲到高，一声叠一声，最后钹边沙沙地散开 */
    *tp(k){const U=k.U,d=k.buf(1.5,2);for(const[i,F]of[493.9,587.3,740,880,987.8,1174.7,1480].entries()){const t=.004+.062*i,g=.55+.075*i,p=-.6+.2*i;k.nw(d,t,.0001,.8*g,{p});k.burst(d,t,.012,3000,1800,.6,1.2*g,{a:.0001,p});k.burst(d,t,.05,1500,900,.6,.8*g,{a:.0004,p});for(const[x,a,T]of[[1,1,.9],[1.006,.7,.8],[1.93,.5,.5],[2.08,.4,.5],[2.74,.55,.36],[3.31,.4,.3],[4.02,.2,.24],[4.87,.1,.18]]){k.mode(d,t,F*x*U(.985,1.015),a*g*U(.6,1.1)*.4,T,{gl:.03,gt:.03,a:.0004,p:p+U(-.2,.2),c:U(0,1)<.5});yield}}return yield*k.end(d,.5,1.4)},
    /* ---------- 换人：钹边轻轻擦过去，一串小铜铃 ---------- */
    *tn(k){const U=k.U;return yield*k.ev('tn',2,.2,1.1,function*(d,t,s){const M=[];for(let i=0;i<70;i++){const F=900*pow(13,(i+U(0,1))/70);M.push([F,U(.1,1)*.09,.7*U(.5,1.2)/(1+F/6000),.03+.05*U(0,1),U(-.7,.7),U(8,30),U(.2,.6)])}yield*k.bank(d,t,M,0,.1,.01);k.burst(d,t,.22,4600,7600,.6,.5,{a:.06,p:.2});for(let i=0;i<26;i++){const x=i/26;k.burst(d,t+.16*x,.006,U(4200,8000),4000,1,.35*(1-.5*x),{a:.0005,p:.2})}yield;
      const Q=[2350,2790,3180,3710,4260,4900,5630,6400,7350,8400,9600];for(let i=0;i<9;i++){const u=.03+.42*pow((i+U(0,.9))/9,.9),g=U(.3,.9)*(1-i/15),p=U(-.6,.6);k.nw(d,t+u,.00004,.35*g,{p});k.burst(d,t+u,.006,7200,4800,.7,.6*g,{a:.0001,p});for(const F of Q)if(U(0,1)<.9){k.mode(d,t+u,F*U(.97,1.03),g*U(.06,.2),U(.15,.4),{a:.0002,p,c:U(0,1)<.5});yield}}})},
    /* ---------- 下一根桩从雾里顶上来：铁管一格一格往上推，先快后慢，木头磨着铁；.42 秒「喀」卡住 ---------- */
    *rs(k){const U=k.U,H=XSnd.HIT.rise-.002;return yield*k.ev('rs',2,.1,1.5,function*(d,t,s){k.burst(d,t,.42,300,760,.7,.9,{a:.07});k.burst(d,t,.4,900,2100,.9,.5,{a:.08,p:.2});yield;for(let i=0;i<17;i++){const x=(i+U(-.25,.25)+.5)/17,u=H*(1-Math.sqrt(1-min(.985,x))),g=(.75-.4*x)*U(.6,1.05),r=1+.35*x;k.nw(d,t+u,.0001,.5*g);for(const[f,a,T]of[[318,.8,.05],[547,1,.042],[905,.8,.034],[1480,.5,.026],[2360,.3,.018]])k.mode(d,t+u,f*r*U(.96,1.04),a*g*.42,T,{a:.0002,p:U(-.3,.3)});k.burst(d,t+u,.012,2300,1200,.8,.55*g,{a:.0002});if(i%3===2)yield}
      const T=t+H;k.thud(d,T,.55,1.5,.05);k.nw(d,T,.00012,1.4);k.nw(d,T+.011,.00012,.8);k.burst(d,T,.016,2600,1300,.7,1.6,{a:.0002});k.burst(d,T,.05,620,330,.8,1.1,{a:.0006});for(const[f,a,W]of[[236,.8,.12],[391,1,.13],[596,1,.11],[873,.8,.09],[1310,.6,.08],[1990,.4,.06],[3020,.25,.04]])k.mode(d,T,f*[1,1.05][s]*U(.985,1.015),a*.55,W,{a:.0002,p:U(-.3,.3)})})},
    /* 桩变小：木鱼从高到低连着滑下来，越滑越慢，「嘟噜噜噜——笃」 */
    *sk(k){const U=k.U;return yield*k.ev('sk',1,.05,1.3,function*(d,t,s){const n=8;for(let i=0;i<n;i++){const x=i/(n-1),u=.25*pow(x,1.25),f=1320*pow(.36,x)*[1,1.06][s],g=(.6+.4*x)*(i===n-1?1.5:1);k.nw(d,t+u,.0001,1.2*g);k.burst(d,t+u,.01,f*2.6,f*1.8,.8,2*g,{a:.0001});for(const[y,a,T]of[[1,.7,.03],[1.62,.6,.024],[2.42,.5,.018],[3.3,.4,.014]])k.mode(d,t+u,f*y*U(.99,1.01),a*g*.8,T*(1+.5*x),{gl:.12,gt:.012,a:.0003});k.burst(d,t+u,.03,f,f*.8,1.2,2.6*g,{a:.0006});if(i%4===3)yield}k.burst(d,t,.25,2600,900,1.6,.3,{a:.02})})},
    /* 原地小跳：毛布一抖，.49 秒四只脚轻轻落回来 */
    *hp(k){const U=k.U,H=XSnd.HIT.hop-.004;return yield*k.ev('hp',2,.1,1.3,function*(d,t,s){k.burst(d,t+.05,.2,700,1700,.7,.5,{a:.07});for(let i=0;i<9;i++)k.burst(d,t+U(.06,.4),U(.008,.02),U(1400,4200),1600,1.3,U(.05,.22),{a:.003,p:U(-.6,.6)});yield;for(const[u,g,p]of[[0,1,-.2],[.009,.8,.2],[.05,.6,0]]){k.thud(d,t+H+u,.6*g,1.5,.06,p);k.burst(d,t+H+u,.03,1400,650,.6,g,{a:.0007,p});k.burst(d,t+H+u,.06,440,230,.7,1.1*g,{a:.001,p});for(const f of[268,417,633,921,1390])k.mode(d,t+H+u,f*U(.98,1.02),g*U(.12,.36),U(.06,.12),{a:.0004,p})}})},
    /* ---------- 爪子在盘边刮两下：抓住、滑开、又抓住，铁盘边被刮得吱嘎响 ---------- */
    *sl(k){const U=k.U,w=[[742,10,.8],[1180,13,1],[1730,14,1],[2480,15,.8],[3560,14,.55],[5100,12,.3]];return yield*k.ev('sl',2,.06,1.6,function*(d,t,s){for(const[a,b,r,p]of[[0,.17,1,-.2],[.22,.2,.86,.2]]){for(const j of[0,1,2])yield*k.stick(d,t+a+j*.011,b,x=>(70-40*x)*U(.6,1.4),x=>.42*pow(sin(3.1416*pow(x,.6)),.8),w.map(([f,q,g])=>[f*r*(1+.07*j),q,g*U(.5,1)]),{j:.75,p:p+.2*(j-1),up:.8});k.burst(d,t+a,b,3400,2200,.6,.55,{a:.03,p});k.thud(d,t+a,.35,1.7,.05,p);k.burst(d,t+a,.02,1700,800,.6,.8,{a:.0008,p});yield}})},
    /* ---------- 掉下去：竹笛一个音一个音地滚下来，越掉越快，最后软软地滑到底。自己停得干干净净，落地前才有真的安静 ---------- */
    *dz(k){const T=.975,L=[],h=[.15,.135,.12,.105,.09,.078,.068,.06],N=[1480,1318.5,1174.7,987.8,880,740,659.3,587.3,493.9],M=h.length,S=[0];h.forEach(x=>S.push(S[S.length-1]+x));N.forEach((f,i)=>{const a=S[i],b=i<M?S[i+1]:T;L.push([a,f*.97],[a+.01,f],[b-.012,f*(i<M?.965:.6)])});const f=k.seg(L),q=t=>{let j=0;while(j<M&&t>=S[j+1])j++;const u=t-S[j],e=j<M?S[j+1]-t:9;return e<.022?.2:j&&u<.012?.2+.8*u/.012:1};
      const y=yield*XSnd.di(k,T,t=>f(t)*(1+.02*max(0,t-S[M])/.1*sin(6.283*8*t)),t=>min(1,t/.02)*(1.3-.2*t)*min(1,(T-t)/.07)*q(t),{br:.5,mo:.25});let m=1e-9;for(let i=0;i<y.length;i++)m=max(m,abs(y[i]));yield;const d=k.buf(T+.004,2);k.put(d,y,.001,1,1/m,0,1);yield;return yield*XSnd.dian(k,d,.3,1.4,.03,1,.8)},
    /* ---------- 全场最重：摔在三米宽的大鼓上。空气被压出去，厚牛皮凹下去再弹回来，两边抖得不一样快，所以会「嗡、嗡、嗡」地颤很久；鼓身的木头、鼓钉、身上的铃铛一起抖。.67 秒弹起来再坐下，小的一声 ---------- */
    *bm(k){const U=k.U,SR=k.SR,d=k.buf(3.6,2),e=k.buf(2.6,2);yield*XSnd.zhuang(k,e,0,.6,.7,.26,.9);k.nw(e,0,.0025,.7);yield*k.sub(e,0,1.9,38,58,.05,1.3,.42,.0015,.75);yield*k.skin(e,0,43,.14,.8,1.5,760,{b:2});yield;yield*k.skin(e,.0015,71,.26,.5,.9,1000,{b:1.6});yield;
      for(const[f,a,T]of[[118,1.3,1.2],[165,1.4,1.05],[232,3,.95],[320,4,.85],[450,4.2,.68],[640,3.4,.5],[900,2.2,.32]])for(const p of[-.35,.35]){k.burst(e,.001,T*U(.9,1.1),f*U(.97,1.03),f*.95,4.5,a,{a:.002,p});yield}
      k.burst(e,0,.3,520,150,.5,2.1,{a:.0008});k.burst(e,0,.07,1500,700,.55,1.7,{a:.0004});k.burst(e,0,.016,3200,1700,.6,1.2,{a:.0002});yield;for(let i=0;i<15;i++){const t=.05+i*.047+U(-.006,.006);k.burst(e,t,.03,U(260,420),190,.7,.95*exp(-t/.3),{a:.004,p:U(-.4,.4)});k.burst(e,t+.004,.012,U(900,1800),700,.8,.3*exp(-t/.25),{a:.001,p:U(-.6,.6)})}yield;
      for(let i=0;i<40;i++){const t=.01+.5*pow(U(0,1),1.5);XSnd.jia(k,e,t,U(2200,5200),U(.05,.24)*exp(-t/.25),U(.03,.09),U(-.8,.8));if(i%5===4)yield}
      yield*k.lvl(e,0,.6*SR|0,0,1,3);yield*k.lim(e,.5,.12);yield*k.lvl(e,0,.6*SR|0,0,1,2.6);const E=.67;yield*k.skin(e,E,58,.2,.34,.7,700,{b:1.8});k.thud(e,E,.4,1.1,.12);k.burst(e,E,.16,460,190,.5,.8,{a:.001});k.burst(e,E,.03,1400,700,.6,.45,{a:.0005});yield;for(let i=0;i<10;i++)XSnd.jia(k,e,E+.2*U(0,1),U(2400,5200),U(.02,.08),.05,U(-.8,.8));
      yield*k.add(d,e,0,1);return yield*XSnd.dian(k,d,.26,1.3,.9,2.3,.56)},
    /* ---------- 站起来采青：大鼓、铜钹、铜锣，越打越密，最后连成一片；底下大锣从很低的地方涌上来 ---------- */
    *rr(k){const U=k.U,Z=1.6,d=k.buf(Z,2),q=k.buf(.3),c=k.buf(.3),g0=k.buf(1.2,2);yield*XSnd.bo(k,c,.0005,.36,450,110);yield*k.norm(c,.9);yield*k.bank(g0,0,XSnd.gong(k,1.9,{n:70,L:.1,B:.2,br:1.1,lo:1.4,top:9000}),.05,.09,.01);yield*k.norm(g0,.9);let t=.004,n=0;
      while(t<Z-.04){const x=min(1,t/1.42),g=(.3+.7*pow(x,1.3))*U(.92,1.06)*(n&1?.86:1),p=n&1?.14:-.14;yield*k.skin(d,t,90*(1+.34*x)*(n&1?1.03:1),U(.12,.26),g,.34-.12*x,900+500*x,{p,b:1.6});k.nw(d,t,.0006,.7*g,{p});k.burst(d,t,.014,2700,1500,.7,.9*g,{a:.0002,p});k.burst(d,t,.12,450,200,.45,1.6*g,{a:.001,p});if(n%2===0||x>.6)k.put(d,c[0],t,U(.97,1.03),.62*g,.3,1);if(n%4===0)k.put(d,g0[0],t,1+.1*x,.8*g,-.3,1);t+=max(.046,.2*pow(.5,x*2.3))*U(.97,1.03);n++;yield}
      yield*k.bank(d,0,XSnd.gong(k,1.1,{n:60,L:.8,B:1.6,br:.8,lo:1.2,top:6000}).map(m=>[m[0],m[1]*.5,m[2],m[3]*2+.5,...m.slice(4)]),0,.2,.004);return yield*k.end(d,.05,2.2)},
    /* ---------- 一口咬住：竹架子的大嘴「喀」合上，菜梗「嚓」地断开，几百道小裂连成一片，汁水挤出来 ---------- */
    *bi(k){const U=k.U,d=k.buf(.62,2),t=.006;k.thud(d,t,.8,1.35,.07);k.nw(d,t,.0004,.8);for(const[f,a,T]of[[304,.8,.05],[521,1,.045],[856,.9,.036],[1390,.7,.026],[2240,.45,.018]])k.mode(d,t,f*U(.98,1.02),a*.55,T,{a:.0002,p:U(-.2,.2)});k.burst(d,t,.05,620,330,.7,1.2,{a:.0006});yield;XSnd.cui(k,d,t,60,.014,1500,7200,1.4,-.1);yield;XSnd.cui(k,d,t+.028,110,.04,1100,6400,1.2,.12);yield;XSnd.cui(k,d,t+.1,70,.055,800,4800,.7,0);yield;k.burst(d,t+.004,.2,2600,1300,.5,1.2,{a:.004});k.burst(d,t+.05,.2,900,1900,1.1,.4,{a:.05,p:.2});yield*k.lvl(d,0,d[0].length,.1*k.SR|0,1);yield*k.lim(d,.4,.03);return yield*k.end(d,.12,2.4)},
    /* 嚼：脆的在里面，外面包着湿湿的汁水，一下比一下软 */
    *cw(k){const U=k.U;return yield*k.ev('cw',2,.06,1.5,function*(d,t,s){const b=[1,.8,.62][s];XSnd.cui(k,d,t,40,.02,900*b,5200*b,1,-.1);yield;XSnd.cui(k,d,t+.05,34,.035,700*b,3800*b,.7,.15);yield;for(let i=0;i<5;i++)k.burst(d,t+.01+U(0,.13),U(.02,.045),U(420,700),U(900,1500),2.2,U(.3,.7),{a:.008,p:U(-.3,.3)});k.burst(d,t,.12,760,420,.6,1,{a:.004})})},
    /* ---------- 喷：嘴唇「噗」地抖几下，湿湿的叶子一大片打出去，呼地散开，再稀稀落落掉下来 ---------- */
    *sp(k){const U=k.U,d=k.buf(1.7,2),t=.008;k.nw(d,t,.0014,.9);k.thud(d,t,.6,1.3,.08);for(let i=0;i<9;i++){const u=i*.0145*U(.85,1.15),g=1-i/11;k.burst(d,t+u,.026,U(260,420),190,.7,1.9*g,{a:.004});k.burst(d,t+u,.018,U(700,1200),520,.7,1.1*g,{a:.003})}yield;yield*XSnd.hu(k,d,t,.75,[[500,1500,.7,1.7,-.25],[900,2900,.8,1.4,.25],[2200,5600,.8,.6,0]],.2,.3);
      for(let i=0;i<60;i++){const x=pow(U(0,1),1.3),u=t+.05+1.2*x,g=(.15+.45*pow(U(0,1),2))*(1-.7*x),f=U(500,1700),p=U(-.9,.9);k.burst(d,u,U(.02,.06),f,f*U(.7,1.5),1,g*.8,{a:U(.004,.012),p});if(i%3===0)k.burst(d,u,U(.01,.02),f*2.6,f*2,1,g*.45,{a:.003,p});if(i%10===9)yield}return yield*k.end(d,.4,1.6)},
    /* 对联「唰」地展开：绸布和纸一路滚下来，越滚越快、越来越高，.36 秒木轴到底「啪」 */
    *sc(k){const U=k.U,d=k.buf(.9,2),H=XSnd.HIT.scroll-.002;yield*XSnd.hu(k,d,.002,H+.06,[[600,2300,.8,1.3,-.3],[900,3400,.8,1.3,.3],[2200,6800,.8,.7,0]],.72,.45);for(const c of d)for(let i=0;i<c.length;i++)c[i]*=.36;for(let t=.03,n=0;t<H-.02;n++){const x=t/H;k.burst(d,t,.02,U(900,1900),900,.9,(.2+.4*x)*U(.6,1),{a:.004,p:U(-.4,.4)});t+=(.036-.02*x)*U(.8,1.2);if(n%6===5)yield}
      k.nw(d,H,.0004,1.6);k.burst(d,H,.03,2200,1000,.55,2.6,{a:.0004});k.burst(d,H,.09,900,380,.6,1.8,{a:.001});for(const[f,a,T]of[[402,.8,.06],[671,.8,.05],[1080,.5,.035],[1730,.3,.025]])k.mode(d,H,f,a*.7,T,{a:.0003});k.burst(d,H+.03,.22,1500,900,.8,.3,{a:.03});return yield*k.end(d,.15,1.5)},
    /* ---------- 两串爆竹，左右各一串，从头炸到尾，越炸越密。每一颗：不到万分之一秒的冲击波，加地上、桩上弹回来的，纸壳和火药闷闷的一下；远的闷一点。3.6 秒那几颗最大 ---------- */
    *pz(k){const D=4.5,E=3.56,d=k.buf(D,2),U=k.U,SR=k.SR,N=d[0].length;for(const sd of[0,1]){const m=k.buf(D);let t=.012+.02*sd,n=0;while(t<E){const x=t/E,big=n&&U(0,1)<.035,a=(.4+.6*U(0,1))*(.72+.28*x)*(big?1.5:1),s=max(.4,a),A=pow(a,1.6)*2,far=max(0,.62-a)*2.4,T=(.00005+.00005*far)*pow(s/.6,1.2)*U(.7,1.5)*(big?2.2:1),g1=U(.0009,.0042),g2=U(.0012,.0024);k.nw(m,t,T,A*1.3);k.nw(m,t+g1,T*1.25,A*U(.55,.9));k.nw(m,t+g2,T*1.2,A*U(.45,.75));for(let j=0;j<4;j++){const u=.0004+.005*pow(U(0,1),1.5);k.nw(m,t+u,T*U(1,1.8),(j&1?-.6:.6)*A*exp(-u/.0025))}
          const f=U(2600,5000)/pow(s,.35),b=U(850,1800)/pow(s,.5);k.burst(m,t,(.0045+.004*s)*(big?1.8:1),f,f*.6,.5,A*.85*(1-.6*far),{a:.00006});k.burst(m,t+.0002,(.012+.014*s)*(big?2:1),b,b*.5,.6,A*.4,{a:.0003});k.mode(m,t,U(230,680)/pow(s,.5),A*.15,U(.02,.045),{gl:.5,gt:.008,a:.0006});t+=-Math.log(1-U(0,.96))/(13+30*pow(x,1.3))+.004;if(++n%5===0)yield}
        for(const[u,g]of[[E,1.9],[E+.035,1.5],[E+.09,1.2]]){k.nw(m,u,.00022,2.6*g);k.nw(m,u+.0016,.0003,1.7*g);k.burst(m,u,.03,2600,900,.5,2*g,{a:.0001});k.burst(m,u,.09,620,220,.6,1.3*g,{a:.0005})}yield;
        const x=m[0],Q=d[sd],P=d[1-sd];let y=0;for(let i=0;i<N;i++){x[i]=tanh(x[i]*.9);Q[i]+=x[i];if(i>16){y+=(x[i-16]-y)*.45;P[i]+=y*.34}if((i&8191)===8191)yield}
        for(const[t,g,p,f]of[[.0195,.18,.09,.4],[.037,.09,.2,.32],[.0615,.13,.07,.26],[.0925,.15,.16,.22],[.13,.06,.09,.19],[.2045,.09,.08,.15],[.316,.04,.05,.12]]){const D0=t*SR|0,D1=D0+(.0013*SR|0);let y=0,z=0;for(let i=D1;i<N;i++){y+=(x[i-D0]-.5*x[i-D1]-y)*f;z+=(y-z)*(f+.3);Q[i]+=z*g*2;P[i]+=z*p*2;if((i&8191)===8191)yield}}}yield*k.lim(d,.6,.05);return yield*k.end(d,.5,1.2)},
    /* ---------- 采到青：大鼓滚上来，.5 秒三面大鼓、大锣一起落下 ---------- */
    *wi(k){const U=k.U,h=XSnd.HIT.win-.004,d=k.buf(2.2,2),e=k.buf(1.3,2);for(const[t,g]of[[0,.09],[.09,.11],[.17,.135],[.24,.16],[.3,.19],[.352,.215],[.398,.24],[.44,.265],[.47,.27]]){yield*k.skin(d,t,96+50*g,.24,g*.9,.26,1100,{p:U(-.25,.25),b:1.4});k.burst(d,t,.04,1300,700,.6,g,{a:.0005});k.burst(d,t,.1,460,200,.5,g*1.4,{a:.001});yield}
      yield*XSnd.zhuang(k,e,0,1,.8,.2,.85);for(const[t,f,x,g,p]of[[0,52,.14,1.1,0],[.003,71,.2,.85,-.35],[.006,92,.26,.7,.35]]){yield*k.skin(e,t,f,x,g,.95,900,{p,b:1.7});yield}for(const[f,a,T]of[[205,1.2,.75],[300,1.4,.65],[440,1.4,.52],[640,1.1,.38],[930,.8,.26]])for(const p of[-.35,.35]){k.burst(e,.001,T*U(.9,1.1),f*U(.97,1.03),f*.95,4,a,{a:.002,p});yield}yield*XSnd.bo(k,e,.001,1.8,420,200,.9,1.5);k.burst(e,0,.03,3400,1500,.55,1.6,{a:.0001});
      yield*k.lvl(e,0,e[0].length,.3*k.SR|0,.95);yield*k.lim(e,.5);yield*k.lvl(e,0,e[0].length,.3*k.SR|0,1,2.6);yield*k.add(d,e,h,1);return yield*XSnd.dian(k,d,.3,1.2,.6,1.6)},
    *lg(k){const d=k.buf(3.6,2);yield*k.bank(d,0,XSnd.gong(k,1.15,{br:2,lo:2,L:.7,n:240}),.04,.22,.012);return yield*k.end(d,1.6,1.5)},
    /* 唢呐：两把一起吹，四小节，最后一声吹得高高的，跟锣鼓一起收 */
    *sz(k){const d=k.buf(4,2),A=440,B=493.9,D=587.3,E=659.3,F=740,a=880,L=[[0,.18,A,A*.9,1],[.2,.18,D,D*.95,1],[.4,.36,E,E*.95],[.8,.16,F,E],[1,.16,E],[1.2,.36,D,D*.96],[1.6,.17,B,B*.96],[1.8,.17,D,D],[2,.36,E,E*.95],[2.4,.17,F,F],[2.6,.17,F,E],[2.8,.66,a,E*.94,1.05,.5]],P=[[1,0,1,.022,-.22],[1.0085,.017,.86,.034,.3]];
      for(const[q,dt,g,bd,p]of P){const y=yield*XSnd.suo(k,3.62,L.map(n=>[n[0]+dt*k.U(.6,1.4),...n.slice(1)]),q,bd);let m=1e-9;for(let i=0;i<y.length;i++)m=max(m,abs(y[i]));yield;k.put(d,y,0,1,g/m,p,1);yield}return yield*XSnd.dian(k,d,.22,1,.3,1.3,.66)},
    /* ---------- 抽签：竹签敲在竹签上，竹子是空的，又脆又短 ---------- */
    *tq(k){const U=k.U;return yield*k.ev('tq',1,.02,1.4,function*(d,t,s){const f=U(1180,1420);for(const[u,g]of[[0,1],[U(.004,.009),U(.3,.6)]]){k.nw(d,t+u,.00007,1.1*g);k.burst(d,t+u,.006,3600,2300,.7,1.6*g,{a:.0001});k.burst(d,t+u,.03,1500,1000,1.1,.7*g,{a:.0003});for(const[x,a,T]of[[.46,.5,.03],[1,1,.034],[1.62,.6,.026],[2.42,.75,.022],[3.3,.5,.016],[4.6,.35,.012],[6.1,.2,.008]])k.mode(d,t+u,f*x*U(.96,1.04),a*g*U(.6,1.2),T*U(.8,1.2),{a:.0001})}})},
    /* 从签筒里抽出一支：别的竹签哗啦让开，最后「嗒」一声 */
    *cq(k){const U=k.U,d=k.buf(.42,2),J=(t,g,p)=>{const f=U(1100,1900);k.nw(d,t,.00006,.7*g,{p});k.burst(d,t,.006,U(2800,4600),2200,.8,1.2*g,{a:.0001,p});for(const[x,a,T]of[[1,.8,.026],[1.7,.5,.02],[2.5,.6,.016],[3.6,.35,.01]])k.mode(d,t,f*x*U(.95,1.05),a*g*U(.4,1.1),T,{a:.0001,p})};for(let i=0;i<30;i++){const x=(i+U(0,1))/30;J(.004+.2*x,(.16+.5*sin(3.14*pow(x,.7)))*U(.3,1),U(-.5,.5));if(i%4===3)yield}k.burst(d,0,.17,1700,3600,1,.42,{a:.05});J(.232,1,0);J(.239,.5,.1);return yield*k.end(d,.08,1.3)},
    /* 小铃：薄薄的铜，里面一颗小珠子碰两三下 */
    *lx(k){const U=k.U;return yield*k.ev('lx',1,.2,1.1,function*(d,t,s){const F=[2349,2362,2338][s];for(const[u,g]of[[0,1],[U(.006,.011),.55],[U(.021,.034),.3]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.005,7600,5200,.7,.7*g,{a:.00005});for(const[x,a,T]of[[1,1,.75],[1.0045,.6,.7],[1.52,.45,.42],[2.03,.4,.36],[2.71,.5,.26],[3.4,.3,.18],[4.3,.22,.12]])k.mode(d,t+u,F*x*U(.997,1.003),a*g*.5,T*U(.85,1.15),{a:.0001,c:x>1.5});for(let i=0;i<22;i++)k.mode(d,t+u,F*1.2*pow(6,(i+U(0,1))/22),g*U(.03,.16),U(.03,.16),{a:.0001,c:i&1});yield}})},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
    *xl(k){const U=k.U;return yield*k.ev('xl',1,.15,1.5,function*(d,t,s){k.nw(d,t,.0002,1.2);k.burst(d,t,.014,3400,1900,.6,1.8,{a:.0001});k.burst(d,t,.07,1700,1000,.55,1.2,{a:.0004});for(let i=0;i<78;i++){const f=[610,660][s]*pow(13,(i+U(.02,.98))/78);k.mode(d,t,f,U(.08,.4)/pow(f/600,.25),.42*pow(600/f,.4)*U(.4,1.2),{gl:-.13,gt:.055,a:.0004,c:i&1});if(i%6===5)yield}})},
    *my(k){const U=k.U;return yield*k.ev('my',1,.06,5,function*(d,t,s){const f=[212,218,207][s];for(const[u,g]of[[0,1],[U(.0022,.004),.4]]){k.nw(d,t+u,.0004,1.1*g);k.burst(d,t+u,.008,2100,1200,.7,1.2*g,{a:.0002});k.burst(d,t+u,.05,560,330,1,1.1*g,{a:.0006});for(const[x,a,T]of[[1,1.1,.09],[1.24,.7,.075],[1.47,.6,.06],[2.08,.9,.06],[2.74,.6,.04]])k.mode(d,t+u,f*x*U(.98,1.02),a*g*U(.8,1.1),T,{a:.0004});for(let i=0;i<30;i++)k.mode(d,t+u,f*2.4*pow(8,(i+U(0,1))/30),g*U(.12,.6),U(.015,.055)*pow(8,-.4*i/30),{a:.0002})}})},
  }})();
}
// ===== 玩法：高桩上的醒狮，按住，金圈往前跑，放手就跳过去；一人跳一次，摔下来的输，采到青的赢 =====
const KEY='xs1',NMIN=1,NMAX=8,JMAX=16;
const S={n:4,nm:[],snd:1,g:null,end:0,fa:[],qi:[],sn:0,ls:-1,best:0,bm:0,hm:0,ok:0};   // fa 每个人摔几次、qi 采几次青（sn 个人的时候记的）；ls 上一局谁摔的，下一局他先跳；best 一个人玩跳到第几根；bm 采到青的时候最多几次正中，存的时候加一（0 没有）；ok 跳过几下了
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,isNum=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
const jumpsOf=n=>[16,10,12,12,15,12,14,16][n-1],seeOf=n=>Math.max(4,n);   // 一共几跳；前几跳金圈一路看得到
const r3=v=>Math.round(v*1000)/1000,rnd=(a,b)=>a+(b-a)*fair(10001)/10000;
const MID=.085,PAW=.08,EDGE=.10,HOP=.35,OVER=1.5;                // 离中心多近算正中；爪子比盘边多够到多少；多靠边算好险；按太短只是原地小跳；跑过头多少自己跳出去
// —— 一局：D 每一跳多远、A 往左还是往右几度、V 金圈多快、F 跑到几成暗掉（0 一路看得到）、R 每一根桩多大、H 多高；f 谁先跳，j 已经跳到第几根，mid 每个人几次正中 ——
function newGame(n,first=-1){const J=jumpsOf(n),D=[],An=[],Vv=[],F=[],Rr=[.5],H=[0];let sd=fair(2)?1:-1,d0=0;for(let j=0;j<J;j++){const x=j/(J-1);let d;do{d=j?rnd(mix(1.8,1.6,x),mix(2.3,3.1,x)):1.9}while(j&&Math.abs(d-d0)<.2);d0=d;D.push(r3(d));An.push(r3(sd*rnd(.38,.62)));sd=-sd;Vv.push(r3(mix(2.0,3.3,x)));F.push(j<seeOf(n)?0:r3(mix(.80,.45,x)));Rr.push(r3(j===J-1?.38:clamp(mix(.50,.31,Math.pow(x,.8))+rnd(-.02,.02),.2,.52)));H.push(r3(j===J-1?Math.max(...H)+.55:H[j]+rnd(-.20,.40)))}
 return{n,J,D,A:An,V:Vv,F,R:Rr,H,f:first>=0?first:fair(n),j:0,mid:Array(n).fill(0),ph:n>1&&first<0?'draw':'aim',win:-1,lose:-1,how:''}}
const whoOf=g=>(g.f+Math.min(g.j,g.J-1))%g.n;
const posOf=g=>{const P=[[0,g.H[0],0]];for(let j=0;j<g.J;j++){const q=P[j],a=g.A[j],d=g.D[j];P.push([q[0]+d*Math.sin(a),g.H[j+1],q[2]-d*Math.cos(a)])}return P};
// 跳了 d 米，落在哪里
function judge(g,d){const e=d-g.D[g.j],t=g.R[g.j+1]+PAW,a=Math.abs(e);return{e,t,q:a<=MID?'mid':a<=t-EDGE?'ok':a<=t?'edge':e<0?'short':'long'}}
// 真的跳：马上记下来，重开网页也赖不掉
function leapTo(g,d){if(g.ph!=='aim')return null;const p=whoOf(g),o={p,j:g.j,d,win:false,sh:0,...judge(g,d)};if(o.q==='short'||o.q==='long'){g.ph='over';g.lose=p;g.how=o.q[0];tally(g);return o}if(o.q==='mid')g.mid[p]++;g.j++;if(g.j===g.J){g.ph='over';g.win=p;o.win=true;tally(g)}else if(o.q==='mid'&&g.n>1){o.sh=g.R[g.j+1];g.R[g.j+1]=r3(Math.max(.20,o.sh*.72))}return o}
function tally(g){if(g.n===1){const m=g.mid[0]+1;g.nw=g.j>S.best||g.win>=0&&m>S.bm?1:0;S.best=Math.max(S.best,g.j);if(g.win>=0)S.bm=Math.max(S.bm,m);return}if(S.sn!==g.n){S.sn=g.n;S.fa=Array(g.n).fill(0);S.qi=Array(g.n).fill(0)}if(g.win>=0)S.qi[g.win]++;else S.fa[g.lose]++;S.ls=g.lose}
// 名单：采到青的最上面，摔的最下面，中间看谁正中多
function rankOf(g){const c=i=>i===g.win?0:i===g.lose?2:1;return Array.from({length:g.n},(_,i)=>i).sort((a,b)=>c(a)-c(b)||g.mid[b]-g.mid[a]||a-b)}
// —— 存档 ——
function okGame(g){try{const n=g.n,J=g.J,num=(a,l,x,y)=>Array.isArray(a)&&a.length===l&&a.every(v=>isNum(v,x,y));if(!isInt(n,NMIN,NMAX)||J!==jumpsOf(n)||!num(g.D,J,1.4,3.3)||!num(g.A,J,-.8,.8)||!num(g.V,J,1.5,4)||!num(g.F,J,0,1)||!num(g.R,J+1,.19,.53)||!num(g.H,J+1,-9,9)||!isInt(g.f,0,n-1)||!isInt(g.j,0,J)||!Array.isArray(g.mid)||g.mid.length!==n||!g.mid.every(v=>isInt(v,0,JMAX))||!['draw','aim','over'].includes(g.ph)||!isInt(g.win,-1,n-1)||!isInt(g.lose,-1,n-1))return null;
 if((g.ph==='over')!==(g.win>=0||g.lose>=0)||g.win>=0&&g.lose>=0||(g.win>=0)!==(g.j===J)||g.ph==='draw'&&(n<2||g.j)||g.lose>=0&&g.lose!==whoOf(g))return null;const c=a=>a.slice();return{n,J,D:c(g.D),A:c(g.A),V:c(g.V),F:c(g.F),R:c(g.R),H:c(g.H),f:g.f,j:g.j,mid:c(g.mid),ph:g.ph,win:g.win,lose:g.lose,how:g.how==='l'?'l':g.how==='s'?'s':'',nw:g.nw===1?1:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,NMIN,NMAX)?o.n:isInt(k.n,NMIN,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,JMAX)?o.best:0;S.bm=isInt(o.bm,0,JMAX+1)?o.bm:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,9)?o.ok:0;const L=a=>Array.isArray(a)&&a.length===o.sn&&a.every(v=>isInt(v,0,99999));if(isInt(o.sn,2,NMAX)&&L(o.fa)&&L(o.qi)){S.sn=o.sn;S.fa=o.fa.slice();S.qi=o.qi.slice();S.ls=isInt(o.ls,-1,o.sn-1)?o.ls:-1}else{S.sn=0;S.fa=[];S.qi=[];S.ls=-1}S.g=okGame(o.g)})();

// —— 现在演到哪里 ——
// mode：home 首页，draw 抽签，aim 等他按，hold 按住，fly 在空中，land 落地、换人，fall 摔，win 采青，over 名单
let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={shake:0,shT:0,wt:0,ts:1,tk:0,who:0,P:[],d:0,ht:0,lk:0,cut:0,dir:[0,0,-1],fr:null,hv:0,bt:0,wm:[0,0,0]};
const LT={amb:1,key:1,bk:1,r:4},mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const spk=()=>{const l=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return clamp(l||0,0,.30)},hitOf=(n,d)=>{const h=sndS&&typeof XSnd!=='undefined'&&XSnd.HIT&&XSnd.HIT[n];return typeof h==='number'?h:d};
const WORDS=['步步高升','大吉大利','心想事成','万事如意','好运连连','笑口常开','马到成功','龙精虎猛'];
// —— 醒狮 ——
const POS=['stand','crouch','air','land','teeter','slip','fall','daze','rear'];let MO=null,PQ=null;
const pose=(k,t=.12)=>{const m=LN,a={...m.w};if(PQ)PQ.kill();PQ=null;if(t<=0){for(const p of POS)m.w[p]=+(p===k);return}PQ=seq().tw(0,t,e=>{for(const p of POS)m.w[p]=mix(a[p]||0,+(p===k),EZ.io(e))})};
function put(o){Object.assign(LN,{on:true,p:[0,0,0],yaw:0,pit:0,rol:0,s:1,ch:0,mo:0,bl:0,ear:0,look:[0,0],eye:0,sq:0,cm:1},o);if(o.c!==undefined)LN.c0=o.c;pose('stand',0)}
function go(o,t,ez=EZ.io){const m=LN;if(MO)MO.kill();MO=null;const a={p:m.p.slice(),yaw:m.yaw,pit:m.pit,rol:m.rol,s:m.s};const f=k=>{const e=ez(k);if(o.p)for(let j=0;j<3;j++)m.p[j]=mix(a.p[j],o.p[j],e);for(const n of['yaw','pit','rol','s'])if(o[n]!==undefined)m[n]=mix(a[n],o[n],e)};if(t<=0){f(1);return}MO=seq().tw(0,t,f)}
function squash(x=1){seq().tw(0,.40,k=>{LN.sq=-.22*x*Math.cos(k*8)*(1-k)*(1-k)})}
const mouth=(v,t=.12)=>{const a=LN.mo;seq().tw(0,t,k=>{LN.mo=mix(a,v,EZ.io(k))})};
// 毛色从头换到尾
function recolor(c,t=.55){const m=LN;if(m.c===c&&m.cm>=1)return;m.c0=m.c;m.c=c;m.cm=0;seq().tw(0,t,k=>{m.cm=k})}
// 平常会眨眼、动耳朵
function alive(dt){const m=LN;A.bk=(A.bk??1.5)-dt;if(A.bk<=0){A.bk=R(1.6,4.2);if(!['fall'].includes(mode)&&m.eye!==1&&m.eye!==2)seq().tw(0,.24,k=>{m.bl=Math.sin(k*PI)});if(Math.random()<.5)seq().tw(.1,.5,k=>{m.ear=Math.sin(k*PI*3)*(1-k)})}}
// 桩照这一局摆好：站着的那一根、下一根，还有后面走过的两根
function layPoles(g,up=1){const P=A.P=posOf(g);for(let i=0;i<PO.length;i++){const q=PO[i],on=i<=g.J&&i>=g.j-2&&i<=g.j+1;Object.assign(q,{on:on?1:0,r:i<=g.J?g.R[i]:.4,up:i===g.j+1?up:1,dip:0,wob:0,lit:i===g.j+1?1:0,last:i===g.J?1:0});if(i<=g.J)q.p=P[i].slice()}QG.on=g.j+1>=g.J;QG.eat=0;QG.sw=.3;qingAt(g)}
const qingAt=g=>{const p=A.P[g.J];QG.p=[p[0],p[1]+2.35,p[2]+.15]};
const yawTo=a=>PI-a,dirOf=a=>[Math.sin(a),0,-Math.cos(a)];
function fresh(){for(const q of RUN)q.kill();RUN.clear();MO=PQ=null;busy=false;A.tk++;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{shake:0,wt:0,ts:1,d:0,ht:0,lk:0,cut:0,fr:null,hv:0,dz:0,fl:undefined,wp:null});V.fade=1;V.dim=1;V.wv[3]=0;V.rad=0;V.ca=0;V.fog=.5;LK.k=1;RG.on=false;RG.k=0;DR.on=false;DR.hit=0;DR.ring=0;QG.on=false;SCR.on=false;SCR.k=0;FC.on=false;FC.k=0;sweep();LN.on=false;for(const q of PO)q.on=0}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();CM.k=null;V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

// —— 开局 ——
function start(n){S.n=n;S.hm=0;S.g=newGame(n,n>1&&S.sn===n&&S.ls>=0?S.ls:-1);save();cutTo(()=>{ui.hide();enter()})}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);({draw:toDraw,aim:toAim,over:toOver})[g.ph]()}
// 首页：狮子站在桩上，隔一阵子甩头、张嘴、跳一下
function heroSet(){Object.assign(PO[0],{on:1,p:[0,0,0],r:.5,up:1,dip:0,wob:0,lit:0,last:0});const X=[[-1.75,-.9,-1.6],[1.9,-.35,-2.2],[-.7,.45,-4.4],[2.6,.9,-5.6]];X.forEach((p,i)=>Object.assign(PO[i+1],{on:1,p,r:.44-.03*i,up:1,dip:0,wob:0,lit:0,last:0}));put({p:[0,0,0],yaw:.42,c:A.hc||0})}
function heroStep(dt){if(mode!=='home'||busy||calm.matches)return;A.wt+=dt;if(A.wt<2.1)return;A.wt=0;const m=LN,k=A.hi=((A.hi??-1)+1)%3;if(k===0){seq().tw(0,.9,q=>{m.look=[.55*Math.sin(q*PI*4)*(1-q),-.1*Math.sin(q*PI)]});m.eye=3;later(1.2,()=>{m.eye=0})}else if(k===1){hopUp(.55);later(.1,()=>mouth(.8,.12));later(.55,()=>mouth(0,.16))}else{mouth(.55,.10);later(.16,()=>mouth(.05,.1));later(.32,()=>mouth(.6,.1));later(.48,()=>mouth(0,.14))}}
// 原地小跳一下
function hopUp(h,f){const m=LN,y=m.p[1];pose('crouch',.07);later(.09,()=>{pose('air',.08);seq().tw(0,.40,k=>{m.p[1]=y+h*4*k*(1-k)}).at(.33,()=>pose('land',.06)).at(.40,()=>{m.p[1]=y;squash(.8);f&&f()}).at(.56,()=>{if(m.w.land>.3)pose('stand',.18)})})}
// —— 抽签：毛色一直换，停在谁的颜色谁先跳 ——
function toDraw(){const g=S.g,n=g.n;fresh();heroSet();mood(.8,1,.9);LN.yaw=.15;busy=true;setM('draw');sfx.beat(0);const N=n*2+fair(n)+3,L=[];for(let i=N;i>=0;i--)L.push(((g.f-i)%n+n*9)%n);let t=.35;L.forEach((i,j)=>{const last=j===L.length-1;later(t,()=>{LN.c=LN.c0=i;LN.cm=1;ui.spin(i,last);sfx.tick(j/L.length);seq().tw(0,.12,k=>{LN.look=[.10*(j%2?1:-1)*(1-k),0]});if(last){sfx.draw();haptic(24);A.shake=.008;hopUp(.5);LN.eye=3;later(.1,()=>mouth(.9,.1));later(.6,()=>{mouth(0,.2);LN.eye=0});busy=false;ui.drawn()}});t+=.075+.30*Math.pow(j/L.length,4)})}
function endDraw(){const g=S.g;if(busy||mode!=='draw')return;g.ph='aim';save();sfx.swish();cutTo(()=>{ui.hide();toAim()})}
// —— 轮到谁：站在桩上看着下一根 ——
function toAim(){const g=S.g;fresh();layPoles(g);const p=whoOf(g);A.who=p;put({p:A.P[g.j].slice(),yaw:yawTo(g.A[g.j]),c:p});A.lk=NOW+350;V.fog=.45;setM('aim');sfx.beat(.12+.88*g.j/g.J);tips()}
function tips(){const g=S.g;if(S.ok<2)ui.hint('按住，金圈跑到桩上就放手');else if(g.j===seeOf(g.n))ui.hint('金圈跑到一半会不见，自己估');else if(g.j===g.J-1)ui.hint('最后一跳，采青！')}
// —— 按住：蹲下去，金圈往前跑 ——
function press(){const g=S.g;if(mode!=='aim'||busy||NOW<A.lk||V.fade<.6||!g)return false;A.d=0;A.ht=0;setS('hold');const j=g.j;Object.assign(RG,{on:true,a:A.P[j].slice(),b:A.P[j+1].slice(),d:0,k:1,hot:0});LN.ch=0;LN.eye=0;pose('crouch',.10);sfx.hold();haptic(8);ui.hint('');ui.bar();return true}
function holdStep(dt){if(mode!=='hold')return;const g=S.g,j=g.j,D=g.D[j],f=g.F[j];A.ht+=dt;A.d=g.V[j]*Math.max(0,A.ht-.05);const x=A.d/D;RG.d=x;RG.k=f?1-clamp((x-f+.12)/.12):1;const e=Math.abs(A.d-D);RG.hot=f?0:clamp(1-(e-g.R[j+1]*.7)/.12);LN.ch=clamp(A.ht/1.3);LN.look=[.03*Math.sin(A.ht*41)*LN.ch,.10];A.shake=Math.max(A.shake,.0016*LN.ch);PO[j].dip=.5*LN.ch;if(A.d>=D+OVER)release()}
// 放手。late：手指离开的那一刻，眼睛看到的是多少秒以前画的金圈，照看到的算
function release(late=0){const g=S.g;if(mode!=='hold')return;A.d=Math.max(0,A.d-g.V[g.j]*late);if(A.d<HOP){cancel(true);return}const j=g.j,o=leapTo(g,A.d);save();if(S.ok<9)S.ok++;fly(o)}
function cancel(short){if(mode!=='hold')return;sfx.drop();setS('aim');RG.on=false;LN.ch=0;PO[S.g.j].dip=0;A.lk=NOW+(short?420:200);if(short){sfx.hop();hopUp(.22);ui.hint('按久一点')}else pose('stand',.16);ui.bar()}
// —— 跳：跳到金圈那里 ——
function fly(o){const g=S.g,j=o.j,a=A.P[j],b=A.P[j+1],u=dirOf(g.A[j]),tk=A.tk,m=LN,T=.40+.062*o.d,h=.38+.13*o.d,c=[a[0]+u[0]*o.d,b[1],a[2]+u[2]*o.d];busy=true;A.dir=u;A.fl=j;setS('fly');ui.bar();RG.k=1;RG.hot=1;RG.d=o.d/g.D[j];const r=seq();r.tw(.05,.45,k=>{RG.k=1-k}).at(.52,()=>{RG.on=false});sfx.leap(o.d);haptic(14);LN.ch=0;pose('air',.10);seq().tw(0,.30,k=>{PO[j].dip=-.35*Math.sin(k*PI*2)*(1-k)}).at(.31,()=>{PO[j].dip=0});m.look=[0,-.1];mouth(.35,.1);if(MO)MO.kill();MO=seq().tw(0,T,k=>{for(const i of[0,2])m.p[i]=mix(a[i],c[i],k);m.p[1]=mix(a[1],c[1],k)+h*4*k*(1-k);m.pit=mix(-.30,.34,k);m.sq=.10*Math.sin(k*PI)});later(T*.80,()=>{if(o.q!=='short'&&o.q!=='long')pose('land',.07)});later(T,()=>{if(tk!==A.tk)return;m.p=c.slice();m.pit=0;m.sq=0;mouth(0,.14);o.q==='short'||o.q==='long'?miss(o,c,u,T):landed(o,c)})}
// —— 落地 ——
function landed(o,c){const g=S.g,i=o.j+1,q=PO[i],b=A.P[i],m=LN,tk=A.tk,mid=o.q==='mid',edge=o.q==='edge';setS('land');sfx.land(mid?1:edge?2:0);squash(mid?1.25:1);haptic(mid?[16,24,40]:12);A.shake=Math.max(A.shake,mid?.016:.009);q.dip=1;seq().tw(0,.42,k=>{q.dip=Math.cos(k*9)*(1-k)*(1-k)});dustAt(b,q.r,mid?26:14);sparks([b[0],b[1]+.04,b[2]],mid?46:edge?14:12,mid?2.6:1.5,q.r);if(mid){q.lit=1.6;seq().tw(.05,.7,k=>{q.lit=1.6*(1-k)});wave([b[0],b[1]+.2,b[2]],.016,.6,.9);lamp(0,[b[0],b[1]+.8,b[2]],[1,.78,.40],2.2,.8);seq().tw(0,.6,k=>{LA[0].i=2.2*(1-k)*(1-k)})}else seq().tw(0,.4,k=>{q.lit=1-k});
 A.j=i;if(o.win){busy=true;if(edge)teeter(q);later(edge?.85:.42,()=>{if(tk===A.tk)toWin()});return}
 mid?ui.pop('mid'):edge?ui.pop('nar'):0;const w=edge?.72:.10;if(edge)teeter(q);later(w,()=>{if(tk===A.tk)nextUp(o)})}
function teeter(q){const m=LN;pose('teeter',.08);m.eye=1;seq().tw(0,.70,k=>{q.wob=Math.sin(k*22)*(1-k);m.rol=.20*Math.sin(k*19)*(1-k)}).at(.71,()=>{q.wob=0;m.rol=0;m.eye=0})}
// 换人：名字、毛色都换掉，下一根桩升起来
function nextUp(o){const g=S.g,i=g.j,p=whoOf(g),q=PO[i+1],tk=A.tk,m=LN,ch=p!==A.who;A.who=p;A.fl=undefined;if(i>=3)PO[i-3].on=0;if(i>=2){const z=PO[i-2];seq().tw(0,.5,k=>{z.up=1-k})}Object.assign(q,{on:1,up:0,lit:1,r:o.sh||g.R[i+1]});if(i+1===g.J){QG.on=true;QG.eat=0;qingAt(g);seq().tw(.1,1.6,k=>{QG.sw=1-k*.7})}pose('stand',.18);go({p:A.P[i].slice(),yaw:yawTo(g.A[i]),pit:0},.30);m.look=[0,0];if(ch){recolor(p);sfx.turn()}ui.hud();ui.bar();sfx.rise();seq().tw(0,.42,k=>{q.up=EZ.out2(k)}).tw(.42,.22,k=>{q.dip=-.5*Math.sin(k*PI)});sfx.beat(.12+.88*i/g.J);if(o.sh){later(.44,()=>{if(tk!==A.tk)return;sfx.shrink();const r=g.R[i+1];seq().tw(0,.26,k=>{q.r=mix(o.sh,r,EZ.io(k))});ui.hint('正中！下一根变小')})}later(.45,()=>{if(tk!==A.tk)return;busy=false;setS('aim');A.lk=NOW;ui.bar();if(!o.sh)tips();else later(1.4,()=>{if(tk===A.tk&&mode==='aim')ui.hint('')})})}
const dustAt=(p,r,n)=>{for(let i=0;i<n;i++){const a=R(0,TAU);emit({k:2,x:p[0]+Math.cos(a)*r,y:p[1]+.03,z:p[2]+Math.sin(a)*r,vx:Math.cos(a)*R(.4,1.2),vy:R(.05,.35),vz:Math.sin(a)*R(.4,1.2),dr:3,s:R(.05,.10),gr:R(.2,.4),gd:3,c:[.30,.22,.14],a:.20,L:R(.4,.9),fi:.02,fo:.5})}};
function sparks(p,n,v,r=.2){for(let i=0;i<n;i++){const a=R(0,TAU),q=v*R(.35,1);emit({k:3,x:p[0]+Math.cos(a)*r,y:p[1],z:p[2]+Math.sin(a)*r,vx:Math.cos(a)*q,vy:R(.3,1)*v*.7,vz:Math.sin(a)*q,g:4.5,dr:1.1,s:R(.006,.013),c:[2.4,1.45,.5],a:1,L:R(.3,.8),st:R(1.5,3),fi:.01,fo:.3,fl:-99})}}
// —— 没踩到：不够远就扒在盘边滑下去，太远就冲过头 ——
const DT=1.06;
function miss(o,c,u,T){const g=S.g,i=o.j+1,b=A.P[i],r=g.R[i],m=LN,near=Math.abs(o.e)<o.t+.36;let w;setM('fall');busy=true;A.cut=0;m.eye=1;sfx.rest();
 if(o.q==='short'&&near){const e=[b[0]-u[0]*(r+.02),b[1],b[2]-u[2]*(r+.02)];pose('slip',.08);go({p:e,pit:0},.08);sfx.slip();haptic([14,60,14,60,14]);const q=PO[i];seq().tw(0,.62,k=>{q.wob=.5*Math.sin(k*26)*(1-k*.5);m.p[1]=b[1]-.10*k*k;m.rol=.10*Math.sin(k*24)});dustAt(e,.1,8);w=.66;later(.30,()=>{m.look=[0,-.5]})}
 else if(o.q==='long'&&near){pose('teeter',.06);sfx.slip();haptic([14,40,14]);const q=PO[i];seq().tw(0,.42,k=>{q.wob=Math.sin(k*20)*(1-k);m.pit=.55*k*k;m.p[0]=c[0]+u[0]*.16*k;m.p[2]=c[2]+u[2]*.16*k});w=.44}
 else{pose('fall',.10);seq().tw(0,.30,k=>{m.p[1]=c[1]+.06*Math.sin(k*PI);m.p[0]=c[0]+u[0]*.25*k;m.p[2]=c[2]+u[2]*.25*k});w=.32}
 later(w,()=>drop(o))}
function drop(o){const m=LN,p=m.p.slice(),y=FLOOR+1.25,tk=A.tk,k0=m.pit,z=[p[0]+A.dir[0]*.3,y,p[2]+A.dir[2]*.3];A.cut=1;if(MO)MO.kill();pose('fall',.12);Object.assign(DR,{on:true,p:z.slice(),hit:0,ring:0});PO[o.j+1].wob=0;sfx.fall();mouth(.9,.15);const s=o.q==='long'?1:-1,Y=m.yaw,YT=A.dir[0]>0?.35:-.35;MO=seq().tw(0,DT,k=>{for(const i of[0,2])m.p[i]=mix(p[i],z[i],k);m.p[1]=mix(p[1],y,k*k*.86+k*.14);m.pit=mix(k0,s>0?PI*2-.9:-.95,EZ.io(clamp(k*1.15)));m.rol=.35*Math.sin(k*9);m.yaw=mix(Y,s>0?PI+YT:TAU+YT,EZ.io(clamp(k*1.4)))});later(DT-.07,()=>{if(tk===A.tk)sfx.hush()});const q=hitOf('boom',.01);later(DT-q,()=>{if(tk===A.tk)sfx.boom()});later(DT,()=>{if(tk===A.tk)slam(o,z)})}
function slam(o,z){const m=LN,tk=A.tk;A.cut=2;CM.k=null;clearAt(z);m.p=z.slice();m.pit=0;m.rol=0;m.yaw=.12;pose('daze',.05);m.eye=2;mouth(.25,.1);A.shake=.060;V.rad=calm.matches?0:.16;haptic([100,40,60,30,40]);seq().tw(0,1.5,k=>{DR.hit=Math.cos(k*17)*Math.exp(-k*4.2);DR.ring=k});squash(2);paper([z[0],z[1]+.1,z[2]],46,1);wave([z[0],z[1],z[2]],.026,.8,1.3);LK.k=1.5;seq().tw(0,1.2,k=>{LK.k=1.5-.5*k});for(let i=0;i<26;i++){const a=i/26*TAU;emit({k:2,x:z[0]+Math.cos(a)*1.3,y:z[1]+.05,z:z[2]+Math.sin(a)*1.3,vx:Math.cos(a)*R(1.4,2.4),vy:R(.1,.6),vz:Math.sin(a)*R(1.4,2.4),dr:2.6,s:R(.12,.22),gr:R(.6,1),gd:3,c:[.34,.24,.16],a:.30,L:R(.7,1.4),fi:.02,fo:.8})}
 seq().tw(.05,.62,k=>{m.p[1]=z[1]+1.05*4*k*(1-k)}).at(.67,()=>{m.p[1]=z[1];squash(1);sfx.daze();haptic(20);A.shake=Math.max(A.shake,.012);seq().tw(0,.5,k=>{DR.hit=.35*Math.cos(k*12)*Math.exp(-k*4)})});later(.14,()=>{if(tk===A.tk)ui.fall(o)});later(.70,()=>{if(tk===A.tk){busy=false;A.wt=0}});later(3.6,()=>{if(tk===A.tk&&mode==='fall')toList()})}
// 摔在鼓上的时候，前面和旁边的桩收掉，不要挡住
const clearAt=z=>{for(const q of PO)if(q.p[2]>z[2]-1.5||Math.abs(q.p[0]-z[0])<.9)q.on=0};
const toList=()=>cutTo(()=>{ui.hide();toOver()});
// 头上几颗小绒球绕圈
function dizzy(dt){if(!(mode==='fall'&&A.cut===2||mode==='over'&&S.g&&S.g.lose>=0)||calm.matches)return;const m=LN,a=V.t*4.2;m.look=[.34*Math.sin(a*.8),.10*Math.cos(a*.8)];A.dz=(A.dz||0)-dt;if(A.dz>0)return;A.dz=.07;for(const o of[0,TAU/3,TAU*2/3])emit({k:0,x:m.p[0]+Math.cos(a+o)*.52,y:m.p[1]+1.34+.06*Math.sin(a*2+o),z:m.p[2]+.15+Math.sin(a+o)*.40,s:.030,c:[1.5,1.05,.42],a:.95,L:.42,dr:0,fi:.02,fo:.38,fl:-99})}
// —— 采青：站起来、咬、嚼三下、喷叶子、对联垂下来、爆竹炸 ——
const mouthAt=()=>[LN.p[0]+.62*Math.sin(LN.yaw),LN.p[1]+1.12,LN.p[2]+.62*Math.cos(LN.yaw)];
function toWin(){const g=S.g,m=LN,b=A.P[g.J],tk=A.tk,ok=f=>()=>{if(tk===A.tk)f()};busy=true;setM('win');A.cut=0;CM.k=null;m.yaw=0;m.pit=0;m.rol=0;m.p=b.slice();m.eye=0;mood(.8,1.15,1.05);QG.on=true;QG.eat=0;QG.p=[b[0],b[1]+2.35,b[2]+.15];sfx.rest();sfx.rear();scrollText(A.tx=WORDS[fair(WORDS.length)]);pose('crouch',.18);later(.30,ok(()=>{pose('rear',.42);seq().tw(0,.42,k=>{m.p[1]=b[1]+.22*Math.sin(k*PI)});m.eye=1}));later(.55,ok(()=>{A.ts=.35;mouth(1,.75);seq().tw(0,.75,k=>{m.look=[0,-.42*EZ.io(k)]})}));
 later(1.42,ok(()=>sfx.hush()));later(1.52-hitOf('bite',.01),ok(()=>sfx.bite()));later(1.52,ok(()=>{A.ts=1;mouth(.08,.05);QG.eat=.5;QG.sw=1.4;seq().tw(0,.20,k=>{m.look=[0,mix(-.42,.03,EZ.out2(k))]});A.shake=.022;haptic([40,30,20]);m.eye=3;leaves(mouthAt(),6)}));[1.84,2.12,2.40].forEach((t,i)=>later(t,ok(()=>{sfx.chew(i);mouth(.40,.09);later(.12,()=>mouth(.05,.08));QG.eat=.65+.175*i;A.shake=Math.max(A.shake,.006);haptic(10);m.look=[.12*(i%2?1:-1),.02]})));
 later(2.66,ok(()=>{m.look=[0,-.26]}));later(2.92-hitOf('win',.5),ok(()=>sfx.win()));later(2.92,ok(()=>{A.cut=1;sfx.spit();mouth(1,.06);m.look=[0,.10];leaves(mouthAt(),44);A.shake=.034;V.rad=calm.matches?0:.14;QG.on=false;pose('rear',.05);haptic([60,30,40,20,60]);wave(mouthAt(),.018,.8,1.4);Object.assign(FC,{on:true,k:0});sfx.cracker(3.6);seq().tw(0,3.6,k=>{FC.k=k}).at(3.62,()=>{FC.on=false})}));
 later(3.05,ok(()=>{const p=mouthAt();Object.assign(SCR,{on:true,p:[p[0],p[1]-.06,p[2]+.05],k:0,yaw:0});sfx.scroll();seq().tw(0,.42,k=>{SCR.k=EZ.out3?EZ.out3(k):EZ.out2(k)});mouth(.42,.2)}));later(3.18,ok(()=>{ui.win(g.win);busy=false;A.wt=0}));later(3.0,ok(()=>{paper([b[0],b[1]+3.2,b[2]],70,.5)}));later(8.6,ok(()=>{if(mode==='win')toList()}))}
// 爆竹炸到哪里，哪里就有火星、红纸
function fcStep(dt){if(!FC.on||calm.matches)return;A.fc=(A.fc||0)-dt;if(A.fc>0)return;A.fc=.045;const b=A.P[A.P.length-1],y=b[1]-1.2+3.6*FC.k;for(const s of[-1,1]){const p=[b[0]+s*.72+R(-.08,.08),y+R(-.15,.15),b[2]-.1+R(-.1,.1)];for(let i=0;i<5;i++)emit({k:3,x:p[0],y:p[1],z:p[2],vx:R(-2,2),vy:R(-.5,2.6),vz:R(-1,2.2),g:5,dr:1.6,s:R(.006,.013),c:oneOf([[3,1.9,.7],[2.6,1.2,.3],[2.2,.8,.2]]),L:R(.2,.6),st:R(1,2.4),fo:.3,fi:.006,fl:-99});emit({k:2,x:p[0],y:p[1],z:p[2],vx:R(-.4,.4),vy:R(.1,.5),vz:R(0,.5),dr:1.6,s:R(.10,.18),gr:R(.4,.8),gd:3,c:[.30,.24,.20],a:.20,L:R(.6,1.3),fi:.04,fo:.8});if(fair(3)===0)paper(p,2,.6)}}
const oneOf=a=>a[Math.floor(Math.random()*a.length)];
function toOver(){const g=S.g,w=g.win>=0;fresh();layPoles(g);if(w){const b=A.P[g.J];put({p:b.slice(),yaw:.10,c:g.win,eye:3});pose('rear',0);LN.mo=.42;QG.on=false;const p=mouthAt();Object.assign(SCR,{on:true,p:[p[0],p[1]-.06,p[2]+.05],k:1,yaw:.10});scrollText(A.tx||WORDS[0]);A.cut=3;mood(.95,1.1,1)}else{const b=A.P[Math.min(g.J,g.j+1)],z=[b[0],FLOOR+1.25,b[2]];Object.assign(DR,{on:true,p:z,hit:0,ring:0});clearAt(z);put({p:z.slice(),yaw:.12,c:g.lose,eye:2});pose('daze',0);A.cut=2;mood(.9,1.05,1)}setM('over');sfx.beat(0);if(g.n===1&&g.nw){g.nw=0;sfx.record()}}
// ===== 界面、手指、镜头、每一格 =====
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>wide()&&innerHeight<=520;   // low 手机横着拿
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('spN'),20);fit($('hdN'),14);fit($('barT'),16);for(const e of document.querySelectorAll('.who h2'))fit(e,22)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
const pic=(e,n,alt)=>{if(e.dataset.n!==n){e.dataset.n=n;e.src='./'+n+'.webp'}e.alt=alt};
const stamp=(n,alt,b,t,c)=>{const e=$('stp');pic(e.firstElementChild,n,alt);txt('spN',b);txt('spT',t);e.className='';void e.offsetWidth;e.className='on '+c;fits()};
const PLAY=['aim','hold','fly','land'],MC=['#e9c46a','#f4f1ea','#5b97ea','#a97bea','#43bb86','#f3994a','#f3a9c6','#8d93a1'];   // 八个人的毛色：金黄、雪白、宝蓝、紫、翠绿、橙、粉、墨黑
const ui={
 hide(){$('stp').className='';$('hint').className='';$('pop').className=''},
 drawn(){if(mode==='draw'){VIEW.draw($('panel'));measure();fits()}},
 spin(i,last){const e=$('dn');if(e){txt(e,nameOf(i));e.style.color=MC[i]}},
 hint(t){const e=$('hint');if(!t){e.className='';return}txt(e,t);e.className='on'},
 // 轮到谁、第几跳
 hud(){const g=S.g,on=!!g&&PLAY.includes(mode);$('hud').className=on?'on':'';if(!on)return;txt('hdN',nameOf(A.who));$('hud').style.setProperty('--c',MC[A.who]);const l=g.J-g.j;txt('hdT',l>1?'第 '+(g.j+1)+' 跳，一共 '+g.J+' 跳':l===1?'最后一跳，跳到就采青':'跳到了');const d=$('hdD');while(d.children.length<g.J)d.append(el('i'));while(d.children.length>g.J)d.lastChild.remove();[...d.children].forEach((e,i)=>{e.className=i<g.j?'ok':i===g.J-1?'qing':''})},
 // 下面那一条大按钮：谁按、什么时候放
 bar(){const g=S.g,on=!!g&&PLAY.includes(mode),b=$('bar');b.className=on?mode==='aim'&&!busy?'on go':mode==='hold'?'on dn':mode==='fly'?'on fl':'on':'';if(!on)return;b.style.setProperty('--c',MC[A.who]);const t=mode==='hold'?'到桩上就放手':mode==='fly'?'':g.ph==='aim'?nameOf(A.who)+(g.n>1?'，按住':'按住'):'';txt('barT',g.n===1&&mode!=='hold'&&mode!=='fly'?'按住':t);fit($('barT'),16)},
 pop(n){const e=$('pop');pic(e.firstElementChild,n,'');e.className='';void e.offsetWidth;e.className='on'},
 fall(o){const g=S.g,near=Math.abs(o.e)<o.t+.36;stamp('fal','摔了',nameOf(o.p),'第 '+(o.j+1)+' 跳，'+(o.q==='long'?'冲过头了':near?'爪子没抓住':'跳得不够远'),'l')},
 win(p){const g=S.g,m=g.mid[p];stamp('win','采青',nameOf(p),g.n===1?g.J+' 跳全部跳到，正中 '+m+' 次':m?'最后一跳跳到了，正中 '+m+' 次':'最后一跳跳到了','w')}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
const who=(s,n,t,id)=>{const h=el('div','ph who'),q=el('h2',null,n);if(id)q.id=id;h.append(el('p','sm',s),q,el('p',null,t));return h};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input'),d=el('span',null,i+1);d.style.color=MC[i];q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(d,q);w.append(l)}return w}
const bestT=()=>S.bm?'最好的一次：采到青，正中 '+(S.bm-1)+' 次':'最好的一次：跳到第 '+S.best+' 根';
const VIEW={
 home(p){const g=S.g,go2=!!g&&g.ph!=='over',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead'),bs=el('p','bst');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+NMIN));tg.hidden=S.n<2;if(S.n<2)showNm=false;tg.textContent=showNm?'收起名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;bs.hidden=S.n>1||!S.best;bs.textContent=S.best?bestT():'';st.textContent=S.n>1?two(S.n)+'个人开始':'自己跳跳看';measure()};
  ld.textContent='按住画面，金圈往前跑，跑到桩上就放手，狮子就跳过去。一人跳一次，摔下来的输，采到青的赢。';
  for(let i=NMIN;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;A.hc=i-1;recolor(i-1,.4);save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm,bs);if(go2){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 draw(p){const g=S.g;p.replaceChildren();if(busy)p.append(who('抽签','谁先跳？','毛色停在谁那里，谁先跳。','dn'));else{const w=who('抽到了',nameOf(whoOf(g))+'先跳','后面照着座位轮，一人跳一次。','dn');p.append(w,btn('开始','pri',endDraw));$('dn').style.color=MC[whoOf(g)]}},
 over(p){const g=S.g,w=g.win>=0;p.append(head(w?(g.n>1?nameOf(g.win)+'采到青':'采到青了'):g.n>1?nameOf(g.lose)+'摔了':'摔了',g.n===1?(w?g.J+' 跳全部跳到，正中 '+g.mid[0]+' 次':'跳到第 '+g.j+' 根，正中 '+g.mid[0]+' 次'):w?'':'跳到第 '+g.j+' 根，下一局他先跳',w?'':'bad'));
  if(g.n>1){const l=el('div','lst'),tl=S.sn===g.n&&S.fa.reduce((a,b)=>a+b,0)+S.qi.reduce((a,b)=>a+b,0)>1;rankOf(g).forEach(i=>{const x=i===g.win,y=i===g.lose,r=el('p',x?'wn':y?'hi':''),b=el('b',null,nameOf(i)),d=el('u');d.style.background=MC[i];b.prepend(d);const a=tl?[S.qi[i]?'采青 '+S.qi[i]:'',S.fa[i]?'摔 '+S.fa[i]:''].filter(Boolean).join('，'):'';r.append(b,el('i',null,x?'采青':y?'摔了':''),el('span',null,g.mid[i]?'正中 '+g.mid[i]+' 次':''),el('strong',null,a));l.append(r)});l.onscroll=()=>more(l);p.append(l);if(tl)p.append(el('p','cn','右边是这一桌一共采几次、摔几次'))}else p.append(el('p','bst',bestT()));
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home')})}
function homeSet(){fresh();heroSet();mood(.95,1.05,1);A.wt=.4;V.fog=.4;sfx.beat(0)}
function setM(m){mode=m;B.dataset.m=m;ui.hint('');$('pop').className='';if(m!=='home'){delete B.dataset.n;showNm=false}const ae=document.activeElement;if(ae&&ae.closest&&ae.closest('.top'))ae.blur();const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;ui.hud();ui.bar();measure();fits()}
// 玩的时候几段很快地换，不用重做面板
function setS(m){mode=m;B.dataset.m=m;if(m==='aim'&&A.wp&&A.wp.on){const w=A.wp;A.wp=null;later(0,()=>{if(mode==='aim'&&w.on&&press())A.pid=w.id})}}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
// —— 镜头 ——
const BX=[0,0,1,1];                                             // 面板以外的空位
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide())BX[2]=Math.max(240,p.left+(parseFloat(getComputedStyle(pe).paddingLeft)||60)-22);else BX[3]=p.top+(h<641?14:24)}if(PLAY.includes(mode)||mode==='fall'&&A.cut<1){BX[1]=70+IN[0];BX[3]=h-IN[2]-(low()?20:wide()?100:Math.min(142,h*.17))}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
// 看哪里：每一种场面的镜头。跳的时候镜头不动，落地才跟过去
function shotOf(){const W=G.cw,H=G.ch,w=wide(),t=V.t,q=calm.matches?0:1,sw=q*Math.sin(t*.23),g=S.g,m=LN,bx=[BX[0]+6,BX[1]+4,BX[2]-6,BX[3]-4],top=low()?[W*.03,H*.10,W*.49,H*.96]:w?[W*.2,H*.36,W*.8,H*.98]:[W*.05,H*(H<641?.40:.36),W*.95,H*.94];
 if(mode==='home'||mode==='draw'||!g)return fitCam({el:.11+.02*q*Math.sin(t*.31),az:.16*q*Math.sin(t*.27),tgt:[0,.7,0],fov:.62,pts:[[-.86,-.36,.4],[.86,-.36,.4],[-.80,1.52,.3],[.80,1.52,.3]],box:bx});
 if(mode==='fall'&&A.cut===1){const p=m.p,k=clamp((p[1]-FLOOR-1.25)/8);return[mix(.98,1.22,k),A.dir[0]*.12,mix(6.2,4.6,k),p[0],p[1]-.1,p[2]-.1,.80,0,w?-.04:-.10,.10*q*(A.dir[0]>0?1:-1)*(1-k)]}
 if(mode==='fall'&&A.cut===2||mode==='over'&&A.cut===2){const p=DR.p,f=mode==='fall';return fitCam({el:.26+.02*q*Math.sin(t*.4),az:.14*q*Math.sin(t*.33),tgt:[p[0],p[1]+.3,p[2]],fov:.66,pts:[[p[0]-1.62,p[1]-.62,p[2]+.5],[p[0]+1.62,p[1]-.62,p[2]+.5],[p[0]-.9,p[1]+(f?1.9:1.6),p[2]],[p[0]+.9,p[1]+(f?1.9:1.6),p[2]]],box:f?top:bx})}
 if(mode==='win'||mode==='over'){const p=A.P[A.P.length-1],f=mode==='win',c=f&&A.cut<1,z=f&&!c?EZ.io(clamp(SCR.k*1.3-.3)):0,hw=mix(1.05,.76,z),near=w||z<=0?top:top.map((v,i)=>mix(v,[W*.03,H*(H<641?.39:.354),W*.97,H*.985][i],z));return fitCam({el:c?.02:.05+.02*q*Math.sin(t*.4),az:(c?.16:.12*q*Math.sin(t*.33)),tgt:[p[0],p[1]+1.2,p[2]],fov:c?.56:.64,pts:c?[[p[0]-.64,p[1]+.62,p[2]+.4],[p[0]+.64,p[1]+.62,p[2]+.4],[p[0]-.5,p[1]+2.42,p[2]],[p[0]+.5,p[1]+2.42,p[2]]]:[[p[0]-hw,p[1]-.36,p[2]+.6],[p[0]+hw,p[1]-.36,p[2]+.6],[p[0]-hw,p[1]+mix(2.05,1.84,z),p[2]+.2*z],[p[0]+hw,p[1]+mix(2.05,1.84,z),p[2]+.2*z]],box:c?[W*.04,H*.10,W*(w?.96:.96),H*.94]:f?near:bx})}
 // 按、跳：站着的那根在下面，要跳的那根在上面，两根都看得完整
 const jj=Math.min(A.fl??g.j,A.P.length-2,g.J-1),a=A.P[jj],b=A.P[jj+1],an=g.A[jj],r=g.R[jj+1],hd=mode==='hold'?LN.ch*.03:0,last=jj+1>=g.J,dl=Math.hypot(b[0]-a[0],b[2]-a[2])||1,ux=(b[0]-a[0])/dl*.40,uz=(b[2]-a[2])/dl*.40;   // 落地以后头朝前面伸出去，要留位置
 if(mode==='fall'){const p=m.p;return fitCam({el:.62,az:-an*.3,tgt:p.slice(),fov:.62,pts:[[p[0]-.8,p[1]-.7,p[2]+.3],[p[0]+.8,p[1]-.7,p[2]+.3],[p[0]-.8,p[1]+1.2,p[2]],[p[0]+.8,p[1]+1.2,p[2]]],box:bx})}
 return fitCam({el:.80-hd,az:.03*sw,tgt:[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],fov:.60-hd,pts:[[a[0]-.66,a[1]-.04,a[2]+.62],[a[0]+.66,a[1]-.04,a[2]+.62],[a[0]-.40,a[1]+1.36,a[2]],[a[0]+.40,a[1]+1.36,a[2]],[(a[0]+b[0])/2,Math.max(a[1],b[1])+2.4,(a[2]+b[2])/2],[b[0]-Math.max(r+.22,.56),b[1],b[2]],[b[0]+Math.max(r+.22,.56),b[1],b[2]],[b[0]+ux-.46,b[1]+1.22,b[2]+uz],[b[0]+ux+.46,b[1]+1.22,b[2]+uz],[b[0],b[1]+(last?2.05:1.42),b[2]-.12]],box:bx})}
function camera(dt){const t=mode==='fall'?A.cut===1?.14:.34:mode==='win'?A.cut?.30:.40:mode==='land'?.36:mode==='aim'?.40:.45;camTo(shotOf(),CM.k?t:0,dt);
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
// 空中飘的金粉
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<240){A.di=.10;const e=V.tgt;emit({x:e[0]+R(-3,3),y:e[1]+R(-1.6,2.2),z:e[2]+R(-2.4,2.4),vx:R(-.06,.06),vy:R(.02,.14),vz:R(-.06,.06),k:0,s:R(.006,.014),c:[1.0,.62,.26],a:.42,L:R(1.6,4),dr:.1,fi:.5,fo:.8,fl:-99})}}
// —— 每一格 ——
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);if(mode==='win'||mode==='fall')A.wt+=dt;
 V.rad*=Math.exp(-dt*6);if(V.rad<.002)V.rad=0;const d=dt*A.ts;heroStep(dt);holdStep(dt);alive(dt);dizzy(dt);fcStep(dt);LN.t+=dt;stepG(d);stepP(d);dustIdle(dt);camera(dt)}
let last=0;
// 细的模型到了，等到这几个不赶时间的画面才换上
const CALM=['home','draw','aim','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();pace(raw)}}
// —— 手指：按在哪里都可以。落地那一下就先按着的，下一根桩升好了马上开始算 ——
function down(id){if(!PLAY.includes(mode)||A.pid!==undefined)return;if(mode==='aim'&&!busy){if(press())A.pid=id;else if(NOW<A.lk)A.wp={id,on:true},later((A.lk-NOW)/1000+.01,()=>{const w=A.wp;if(w&&w.on&&mode==='aim'){A.wp=null;if(press())A.pid=w.id}})}else if(mode==='land')A.wp={id,on:true}}
function up(id,bad,ts){if(A.wp&&A.wp.id===id){A.wp.on=false;A.wp=null}if(A.pid!==id)return;A.pid=undefined;if(mode==='hold')bad?cancel(false):release(ts>0?clamp((last-ts)/1000+.025,0,.08):0)}
const skip=()=>{if(busy||A.wt<1.4)return;if(mode==='win'||mode==='fall')skipTo(toList)};
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();if(PLAY.includes(mode)){try{cv.setPointerCapture(e.pointerId)}catch(_){}down(e.pointerId);return}skip()});
const bar=$('bar');bar.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();try{bar.setPointerCapture(e.pointerId)}catch(_){}down(e.pointerId)});
for(const t of[cv,bar]){t.addEventListener('pointerup',e=>up(e.pointerId,false,e.timeStamp));t.addEventListener('pointercancel',e=>up(e.pointerId,true))}
function skipTo(f){for(const q of RUN)q.kill();RUN.clear();A.tk++;f()}
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.target.closest&&e.target.closest('#bar')||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
// —— 声音、规则、键盘 ——
const sndS=typeof XSnd!=='undefined'?new XSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.beat&&sndS.beat(PLAY.includes(mode)&&S.g?.12+.88*S.g.j/S.g.J:0)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();if(mode==='hold')up(A.pid,true);$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
// 键盘：空格键（或者回车键）按住、放开；别的时候就是按那颗金色按钮
const isKey=e=>(e.code==='Space'||e.code==='Enter')&&!(e.target.closest&&e.target.closest('.top button,.top a,#panel button,#panel a,input'));
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||!isKey(e))return;e.preventDefault();if(e.repeat)return;audioOn();if(PLAY.includes(mode)){down('key');return}const b=$('panel').querySelector('.pri');if(b)b.click();else skip()});
addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter'){if(A.pid==='key'||A.wp&&A.wp.id==='key')e.preventDefault();up('key',false,e.timeStamp)}});
const letGo=()=>{A.wp=null;A.pid=undefined;if(mode==='hold')cancel(false)};
addEventListener('blur',letGo);
addEventListener('resize',()=>{resize();IN=insets();measure();fits();CM.k=null});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){letGo();save()}});
// 开机先把每一种东西都画一次，第一次用到的时候才不会卡
function warm(){const g=S.g;S.g=null;fresh();mode='home';heroSet();Object.assign(PO[5],{on:1,p:[.8,.2,-2.2],r:.38,up:1,lit:1,last:1});Object.assign(RG,{on:true,a:[0,0,0],b:[.8,.2,-2.2],d:.6,k:1,hot:1});Object.assign(DR,{on:true,p:[0,-1.4,-1],hit:.4,ring:.4});Object.assign(QG,{on:true,p:[.8,2.5,-2],sw:.4,eat:.5});scrollText(WORDS[0]);Object.assign(SCR,{on:true,p:[-.6,1.2,.3],k:.8,yaw:.1});Object.assign(FC,{on:true,k:.4});LN.eye=2;LN.cm=.5;LN.c0=3;LN.mo=.6;LN.bl=.4;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];lamp(0,[0,2,1],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,x:0,y:1,z:0,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});leaves([0,1.2,.6],4);paper([0,1,0],6,1);camTo(shotOf(),0);stepG(.02);draw();for(const p of POS){pose(p,0);draw()}fresh();S.g=g;mode='boot';CM.k=null}
const PIC=[];
// 网络不顺，图没有拿到：自己再试三次
const redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['win','fal','mid','nar']){const i=new Image();i.onerror=redo;i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<18e5&&Date.now()>=S.end-6e4;A.hc=S.n-1;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
