(()=>{'use strict';
const TAU=Math.PI*2,PI=Math.PI,clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},R=(a,b)=>a+Math.random()*(b-a);
const $=id=>document.getElementById(id),B=document.body;
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const CJK=['一','二','三','四','五','六','七','八','九','十','十一','十二'];
function fair(n){const u=new Uint32Array(1),lim=Math.floor(4294967296/n)*n;do crypto.getRandomValues(u);while(u[0]>=lim);return u[0]%n}
const EZ={lin:t=>t,in2:t=>t*t,in3:t=>t*t*t,in4:t=>t*t*t*t,out2:t=>1-(1-t)*(1-t),out3:t=>1-Math.pow(1-t,3),out4:t=>1-Math.pow(1-t,4),io:t=>t*t*(3-2*t),back:t=>{const c=1.7;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)},spring:t=>1-Math.exp(-6*t)*Math.cos(9*t)};
class Spr{constructor(x=0,k=120,c=18){this.x=x;this.v=0;this.to=x;this.k=k;this.c=c}step(dt){const n=Math.max(1,Math.ceil(dt/.008)),h=dt/n;for(let i=0;i<n;i++){this.v+=((this.to-this.x)*this.k-this.v*this.c)*h;this.x+=this.v*h}return this.x}set(x){this.x=this.to=x;this.v=0;return this}}
class Seq{constructor(){this.t=0;this.L=[];this.done=false}
at(t,f){this.L.push({t,f,d:0});return this}
tw(t,d,f,e=EZ.lin){this.L.push({t,d:Math.max(d,1e-4),f,e,on:false});return this}
step(dt){if(this.done)return;this.t+=dt;const L=this.L;for(let i=0;i<L.length;i++){const a=L[i];if(a.x||this.t<a.t)continue;if(!a.d){a.x=true;a.f();if(this.done)return;continue}const k=clamp((this.t-a.t)/a.d);a.f(a.e(k),k);if(k>=1)a.x=true}
if(L.every(a=>a.x))this.done=true}
kill(){this.done=true}}
let hapLab=null;
function haptic(p){if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return;try{if(navigator.vibrate){navigator.vibrate(p||10);return}
if(!hapLab){hapLab=el('label');hapLab.setAttribute('aria-hidden','true');hapLab.style.cssText='position:fixed;left:-200px;top:0;opacity:0;pointer-events:none';const i=el('input');i.type='checkbox';i.setAttribute('switch','');i.tabIndex=-1;hapLab.append(i);B.append(hapLab)}hapLab.click()}catch(e){}}
let lockW=null,wantW=false;async function awake(on){wantW=on;try{if(on){if(!lockW&&navigator.wakeLock&&!document.hidden){lockW=await navigator.wakeLock.request('screen');lockW.addEventListener('release',()=>lockW=null);if(!wantW&&lockW)lockW.release()}}else if(lockW)lockW.release()}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&wantW)awake(true)});
async function getBin(url,on){for(let k=0;;k++){const ab=new AbortController();let tm=0;const live=ms=>{clearTimeout(tm);tm=setTimeout(()=>ab.abort(),ms)};
try{live(3e4);const r=await fetch(url,{signal:ab.signal,cache:k?'reload':'default'});if(!r.ok)throw new Error('载入失败 '+r.status);const n=+r.headers.get('content-length')||0,C=[];let g=0;
if(r.body&&r.body.getReader){const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;live(15e3);C.push(value);g+=value.length;on&&on(n?Math.min(1,g/n):1-Math.exp(-g/9e5))}}else{const v=new Uint8Array(await r.arrayBuffer());C.push(v);g=v.length}
clearTimeout(tm);const b=new Uint8Array(g);let o=0;for(const c of C){b.set(c,o);o+=c.length}
if(g<8||String.fromCharCode(...b.subarray(0,4))!=='LZ01')throw new Error('模型档不对');const hl=new DataView(b.buffer).getUint32(4,true),D0=8+hl;if(g<D0)throw new Error('没有载完');const H=JSON.parse(new TextDecoder().decode(b.subarray(8,D0)));for(const q of H.parts)if(D0+Math.max(q.vo+q.nv*12,q.io+q.ni*(q.it==='u32'?4:2))>g)throw new Error('没有载完');return{H,b:b.buffer,D0}}
catch(e){clearTimeout(tm);if(k>=3){e.net=true;throw e}on&&on(0);await new Promise(r=>setTimeout(r,500*2**k))}}}
function sikaDs(){try{const d=JSON.parse(localStorage.getItem('sika1')||'{}');const s=d&&d.ds;return{n:s&&s.n|0,nm:s&&Array.isArray(s.nm)?s.nm.map(x=>typeof x==='string'?x.slice(0,8):''):[],snd:d.snd===0?0:1}}catch(e){return{n:0,nm:[],snd:1}}}
const calm=matchMedia('(prefers-reduced-motion:reduce)');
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
A([x,y,z],a){const c=Math.cos(a),s=Math.sin(a),k=1-c;return new Float32Array([c+x*x*k,y*x*k+z*s,z*x*k-y*s,0,x*y*k-z*s,c+y*y*k,z*y*k+x*s,0,x*z*k+y*s,y*z*k-x*s,c+z*z*k,0,0,0,0,1])},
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
function resolveBloom(th=1,k=.86){const W=cv.width,H=cv.height;gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,G.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,G.rs.f);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
gl.useProgram(G.pd.p);let s=G.rs;G.bl.forEach((d,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);bindT(G.pd,'uS',0,s.t);gl.uniform2f(G.pd.u.uP,1/s.w,1/s.h);gl.uniform1f(G.pd.u.uK,i?0:1);gl.uniform1f(G.pd.u.uTh,th);quad();s=d});
gl.useProgram(G.pu.p);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);for(let i=G.bl.length-1;i>0;i--){const a=G.bl[i],d=G.bl[i-1];gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.w,d.h);bindT(G.pu,'uS',0,a.t);gl.uniform2f(G.pu.u.uP,1/a.w,1/a.h);gl.uniform1f(G.pu.u.uK,k);quad()}gl.disable(gl.BLEND)}
const FPS={s:0,n:0,last:0};function pace(raw,min=.5){if(raw>.2||document.hidden)return;raw=Math.min(raw,.034);FPS.s=mix(FPS.s||raw,raw,.05);if(++FPS.n>80){FPS.n=0;if(FPS.s>.0205&&G.scale>min){G.scale=Math.max(min,G.scale*.86);FPS.s=0}}}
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
function*unzG(z,b){const d=new DataView(z.buffer,z.byteOffset,z.length),m=d.getUint32(4,true),S=[];let o=8,R=0,N=0,K=0;for(let i=0;i<m;i++,o+=12){const s=[d.getUint32(o,true),d.getUint32(o+4,true),d.getUint32(o+8,true)];S.push(s);if(!s[0])R+=s[2];else if(s[0]===1)N+=s[2];else K+=s[2]}
const V=o+R,I=V+N*12,E=I+K,X=(z.length-E)/4;let r=o,v=0,k=0,e=0;const w=new DataView(b.buffer,b.byteOffset,b.length),p=new Int32Array(9),big=()=>{const j=E+e++;return(z[j]|z[j+X]<<8|z[j+X*2]<<16|z[j+X*3]<<24)>>>0};
for(const[t,a,n]of S){if(!t){b.set(z.subarray(r,r+n),a);r+=n}
else if(t===1){p.fill(0);for(let i=0;i<n;i++,v++){const q=a+i*12;for(let c=0;c<3;c++){const u=z[V+N*c*2+v]|z[V+N*(c*2+1)+v]<<8;p[c]=p[c]+(u>>1^-(u&1))&65535;b[q+c*2]=p[c];b[q+c*2+1]=p[c]>>8}for(let c=3;c<9;c++){const u=z[V+N*(c+3)+v];b[q+3+c]=p[c]=p[c]+(u>>1^-(u&1))&255}if((i&2047)===2047)yield}}
else for(let h=0,i=0;i<n;i++,k++){let x=z[I+k];if(x===255){x=h+big();h=x+1}else if(x===254)x=h-big();else if(!x)x=h++;else x=h-x;if(t===2)w.setUint16(a+i*2,x,true);else w.setUint32(a+i*4,x,true);if((i&8191)===8191)yield}}}
const unzZ=(z,b)=>{for(const _ of unzG(z,b));};
async function unzS(z,b){let t=performance.now();for(const _ of unzG(z,b))if(performance.now()-t>3){await new Promise(r=>setTimeout(r,8));t=performance.now()}}
async function dlZ(url,on,low){for(let k=0;;k++){const ab=new AbortController();let tm=0;const live=ms=>{clearTimeout(tm);tm=setTimeout(()=>ab.abort(),ms)};
try{live(3e4);const r=await fetch(url,{mode:'no-cors',credentials:'include',signal:ab.signal,cache:k?'reload':'default',priority:low?'low':'high'});if(!r.ok)throw new Error('载入失败 '+r.status);const n=+r.headers.get('content-length')||0,C=[];let g=0;
if(r.body&&r.body.getReader){const rd=r.body.getReader();for(;;){const{done,value}=await rd.read();if(done)break;live(15e3);C.push(value);g+=value.length;on&&on(n?Math.min(1,g/n):1-Math.exp(-g/2e5))}}else{const v=new Uint8Array(await r.arrayBuffer());C.push(v);g=v.length}
clearTimeout(tm);const u=new Uint8Array(g);let o=0;for(const c of C){u.set(c,o);o+=c.length}
if(g<20||String.fromCharCode(...u.subarray(0,4))!=='LZP1')throw new Error('模型档不对');const h=new DataView(u.buffer);return{z:await inflateZ(u.subarray(12),h.getUint32(4,true)),nx:h.getUint32(8,true)}}
catch(e){clearTimeout(tm);if(k>=3){e.net=true;throw e}on&&on(0);await new Promise(r=>setTimeout(r,500*2**k))}}}
async function getZ(name,on){const{z,nx}=await dlZ(name+'a.bin',on),b=new Uint8Array(new DataView(z.buffer,z.byteOffset).getUint32(0,true));unzZ(z,b);const D0=8+new DataView(b.buffer).getUint32(4,true),H=JSON.parse(new TextDecoder().decode(b.subarray(8,D0)));let M=null;
return{H,b:b.buffer,D0,nx,more:()=>M||(M=nx?dlZ(name+'b.bin',null,1).then(q=>unzS(q.z,b)):Promise.resolve())}}
const ZU={w:null,go:null,left:0};
function upZ(all){while(ZU.w){const f=ZU.w.shift();try{const r=f.next?f:f();if(r&&r.next&&!r.next().done)ZU.w.unshift(r)}catch(e){console.warn('细的那一份换不上：'+e.message)}if(!ZU.w.length)ZU.w=null;if(!all)return}}
const runZ=g=>{let r;while(!(r=g.next()).done);return r.value};
function rateZ(){const L=performance.getEntriesByType('resource').filter(r=>r.encodedBodySize>0&&r.responseEnd>0);return L.length?L.reduce((s,r)=>s+r.encodedBodySize,0)/Math.max(30,Math.max(...L.map(r=>r.responseEnd))-Math.min(...L.map(r=>r.requestStart||r.startTime))):50}
function laterZ(...GS){const ms=GS.reduce((a,[ds])=>a+ds.reduce((x,d)=>x+d.nx,0),0)/rateZ(),fast=ms<1500,pic=new Promise(r=>{ZU.go=r;setTimeout(r,25e3)}),one=([ds,...st])=>Promise.all(ds.map(d=>d.more())).then(()=>{ZU.w=(ZU.w||[]).concat(st);ZU.left--});ZU.left=GS.length;
const q=fast?Promise.all(GS.map(one)):GS.reduce((p,g)=>p.then(()=>one(g)),pic);q.catch(e=>console.warn('细的那一份没有载到：'+e.message));
return async()=>{if(fast)await Promise.race([q.catch(()=>0),new Promise(r=>setTimeout(r,1800))]);upZ(1)}}
const WZ=new Map(),preZ=(q,f)=>{const u=f();WZ.set(q,u);return u},useZ=(q,f)=>{const u=WZ.get(q);if(!u)return f();WZ.delete(q);return u};
function*preG(q,g){const u=yield*g;WZ.set(q,u);return u}
function picZ(L){for(const i of document.querySelectorAll('img[data-src]')){i.src=i.dataset.src;i.removeAttribute('data-src');L.push(i)}
const go=()=>ZU.go&&ZU.go();Promise.race([Promise.all(L.map(i=>i.complete?0:new Promise(r=>{for(const k of['load','error'])i.addEventListener(k,r,{once:true})}))),new Promise(r=>setTimeout(r,12e3))]).then(go,go)}
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4],uWx;uniform vec3 uLc[4],uCam,uKey,uKeyC,uFc;uniform vec2 uRg;uniform sampler2D uNz,uEv;float gF=1.;
vec3 fgc(){return mix(mix(vec3(.0125,.0145,.0170),vec3(.050,.026,.017),uWx.x),vec3(.021,.025,.029),uWx.y);}
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xy;if(d.z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.4375+.5;}
vec3 env(vec3 d,float f){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;vec4 t=textureLod(uEv,oc(d),min(log2(1.+f*50.),5.));return(t.rgb*uAmb*mix(mix(vec3(1.),vec3(2.2,1.15,.62),uWx.x),vec3(1.25,1.35,1.45),uWx.y)+t.a*uFc*gF)*4.;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){if(uLp[i].w==0.)continue;vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.3+max(0.,-uLp[i].w-.6)*9.;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
vec2 sm(vec2 p){return textureLod(uNz,p,2.8).xy-.5;}
vec3 trs(vec3 p,vec3 w){return textureLod(uNz,p.yz,2.8).xyz*w.x+textureLod(uNz,p.zx,2.8).xyz*w.y+textureLod(uNz,p.xy,2.8).xyz*w.z-.5;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec4 env0(vec3 d,float f){
vec3 L=mix(vec3(.0050,.0085,.0095),vec3(.0068,.0080,.0110),smoothstep(-.45,.45,d.y));
L+=vec3(1.,.74,.46)*.050*bx(d,-4.,8.,vec2(1.1,.70),.55+f);
L+=vec3(1.,.85,.58)*4.6*bx(d,-31.,38.,vec2(.22,.17),.045+f);
L+=vec3(1.,.80,.52)*1.6*bx(d,-14.,6.,vec2(.045,.24),.05+f)+vec3(1.,.78,.50)*1.0*bx(d,13.,-8.,vec2(.028,.24),.04+f)+vec3(1.,.82,.56)*1.2*bx(d,3.,26.,vec2(.22,.034),.04+f);
L+=vec3(1.,.90,.72)*2.4*bx(d,36.,26.,vec2(.030,.42),.025+f);
L+=vec3(1.,.86,.62)*1.7*bx(d,-2.,62.,vec2(.42,.045),.03+f);
{float z=dot(d,normalize(vec3(.06,.30,-.95)));L+=vec3(1.,.90,.70)*3.0*smoothstep(.955-f*.30,.972-f*.10,z)/(1.+f*2.4);L+=vec3(.55,.62,.72)*.10*smoothstep(.55,1.,z);}
L+=vec3(.50,.66,.95)*1.1*bx(d,-140.,50.,vec2(.30,.12),.08+f)+vec3(.50,.66,.95)*.9*bx(d,138.,36.,vec2(.07,.40),.07+f);
L+=vec3(.60,.72,.72)*.45*bx(d,-6.,-40.,vec2(.34,.05),.05+f)+vec3(1.,.70,.40)*.45*bx(d,24.,-55.,vec2(.22,.04),.05+f);
float h=0.;for(int s=0;s<2;s++){float sg=s==0?-1.:1.;for(int i=0;i<4;i++){float fi=float(i),az=sg*(46.+25.*fi),el=-7.+3.*fi;h+=(3.2-.5*fi)*bx(d,az,el,vec2(.075-.008*fi,.055-.006*fi),.05+f)+.60*bx(d,az,-el-22.,vec2(.05,.20),.07+f);}h+=.17*bx(d,sg*84.,-2.,vec2(.75,.32),.35+f);}
return vec4(L,h);}
void main(){vec2 p=(u*2.-1.)/.875;if(abs(p.x)>1.)p=vec2(sign(p.x)*2.-p.x,-p.y);if(abs(p.y)>1.)p=vec2(-p.x,sign(p.y)*2.-p.y);float z=1.-abs(p.x)-abs(p.y);if(z<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=env0(normalize(vec3(p.x,p.y,z)),uF)*.25;}`;
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.006||s.y<.004||s.x>.994||s.y>.996||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
float gD=1.;vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*gD*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(S,.0020+.0030*(1.-nl),sf);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1)*so;
c+=s.alb*(mix(vec3(.082,.038,.022),vec3(.066,.069,.086),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
c+=uKeyC*nl*sh*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.5);
return c+s.em;}`;
const GLD=`float gL=1.;vec3 gO=vec3(0.),gK=vec3(.050,.0150,.0022),gE=vec3(1.,.80,.46);
vec3 gold(vec3 N,vec3 V,vec3 w,vec3 S,vec3 F0,float ro,float ao,float sf){ro=clamp(ro,.07,.75);{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=nl>0.?shadow(S,.0010+.0018*(1.-nl),sf):0.;vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=F0+(max(gE*(1.-ro),F0)-F0)*fr*.8;
float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);vec3 dk=gK*uAmb;if(dot(gO,gO)>.1){float k=dot(R,gO);so*=mix(.08,1.,smoothstep(-.35,.50,k));dk=dk*.55+env(R-gO*2.*min(k,0.),.34)*F0*mix(F0,vec3(.86,.72,.50),.45)*.29;}vec3 E=mix(dk,env(R,ro*.62),so);
vec3 c=F*(E+lan(w,R,ro)*2.1*ao*gL)+F*dif(w,N)*.20*ao;return c+uKeyC*nl*sh*F*(ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25)+.014)*mix(ao,1.,.35);}
vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),hb=smoothstep(.30,1.2,mx)*smoothstep(6.,3.,mx);c*=vec3(1.,mix(1.,.93,hb),mix(1.,.80,hb));return c/(1.+max(mx-1.4,0.)*.16);}
float hA(float y){return .5+.5*exp(-max(y,0.)*.5);}`;
const FS0=HEAD+`void main(){}`;
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;uniform vec2 uBy;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=aF.w>2.5&&aF.w<3.5?smoothstep(1.0,2.6,q.w):aF.w>5.5?smoothstep(1.2,2.8,q.w):smoothstep(.35,1.3,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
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
else if(t<5.5){float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}
else{float r=sqrt(d),z=sqrt(max(1.-d,0.)),a=smoothstep(1.,.80,r)*c.a;vec3 n=vec3(u,z);float s=pow(max(dot(n,normalize(vec3(-.40,.58,.70))),0.),18.),b=pow(max(dot(n,normalize(vec3(.30,-.66,.40))),0.),3.);o=vec4((c.rgb*(.10+.16*r*r+.50*b)+vec3(1.,.90,.72)*s*1.7)*a,a*.34);}}`;
const FCM=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uWv,uWt;uniform vec2 uRc;uniform float uFd,uRn;

vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*1.6*smoothstep(.06,.28,r);}
float dl=0.;if(uWt.x>.003){vec2 z=vec2(0.);
{float s=uWt.x*exp(-uWt.z*3.6);if(s>.01){vec2 p=u0*vec2(uAs,1.);float a=vn(p*2.4+vec2(uWt.y,uWt.z*2.6)),b=vn(p*5.1+vec2(-uWt.y,uWt.z*4.1)),e=vn(p*1.3+vec2(uWt.y*.7,uWt.z*1.5));z+=(vec2(a,b)-.5)*vec2(.10,.16)*s+vec2(0.,(e-.5)*.10*s);dl+=(smoothstep(.60,.84,a*.6+b*.4)*.55-smoothstep(.42,.20,a*.6+b*.4)*.30)*s;}}
for(int L=0;L<3;L++){float n=L==0?7.:L==1?15.:33.,pr=uWt.x*(L==0?.16:L==1?.26:.40);vec2 p=u0*vec2(uAs,1.)*n+float(L)*17.3+uWt.y,i,f;p.y+=uWt.z*uWt.z*(L==0?.10:.03)*n*.10;i=floor(p);f=fract(p)-.5;float h=h21(i+3.7);if(h>pr)continue;
float q=smoothstep(0.,.5,(pr-h)/pr),r=(.10+.26*h21(i+1.9)*h21(i+5.3))*(.45+.55*q);vec2 c=(vec2(h21(i+7.1),h21(i+13.7))-.5)*(1.-2.4*r),e=(f-c)*vec2(1.,.82);float d=length(e)/r;if(d>=1.)continue;float k=sqrt(1.-d*d);z=-e/n/vec2(uAs,1.)*(1.7*k+.5);dl=smoothstep(.50,.08,length(e/r-vec2(-.34,.42)))*.55+.30*smoothstep(.72,1.,d)*step(0.,e.y)-.14*smoothstep(.72,1.,d)*step(e.y,0.);}u+=z;}
if(uRad>.001){vec2 d=(u-uRc)*uRad*smoothstep(.10,.55,length((u-uRc)*vec2(uAs,1.))/max(uAs,1.));float j=h21(gl_FragCoord.xy+fract(uT*7.)*83.),W=0.;c=vec3(0.);for(int i=0;i<22;i++){float f=(float(i)+j)/22.;vec3 q=texture(uS,u-d*f).rgb;float w=(1.-.6*f)*(.8+min(max(q.r,q.g),2.));c+=q*w;W+=w;}c/=W;}else c=sc(u);
c+=texture(uB,u).rgb*uBl;
if(uRn>.01){vec2 p=u0*vec2(uAs,1.);float s=0.;for(int i=0;i<3;i++){float f=float(i),n=34.+f*30.;vec2 q=vec2((p.x+p.y*.12)*n+f*3.3,p.y*(7.+f*4.)+uT*(15.+f*6.));float h=h21(floor(q)+f*7.1),x=abs(fract(q.x)-.5),y=fract(q.y);s+=step(.70,h)*smoothstep(.10,0.,x)*y*(1.-y)*(2.2-.6*f);}c+=vec3(.50,.56,.62)*s*uRn*.050;}
vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=tm(c);{float y=max(c.r,max(c.g,c.b)),w=smoothstep(.02,.30,(c.r-c.b)/(y+.02))*step(c.b,c.g)*(1.-smoothstep(.04,.55,y));c*=mix(vec3(1.),vec3(1.05,.875,.70),w);}c=pow(c,vec3(1./2.2));
c=clamp(c*(1.+.5*dl)+max(dl,0.)*vec3(.30,.25,.17),0.,1.);
c=mix(c,c*c*(3.-2.*c),.30);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c*uFd,1.);}`;
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

const FRL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uG;void main(){vec3 r=vec3(0.);vec2 k=vec2(0.);float w=0.,b=0.,v=0.;for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){vec2 d=vec2(x,y);float g=exp(-dot(d,d)*uG),s=texture(uS,u+d*uP).r;r+=vec3(s*d,s)*g;w+=g;g=exp(-dot(d,d)*.09);s=texture(uS,u+d*uP*2.).r;b+=s*g;k+=s*d*g;v+=g;}
r/=w;o=vec4(clamp((r.xy*uG*2.*4.*.72+k/v*.09*2.*4.*1.1)*.5+.5,0.,1.),r.z,b/v);}`;
function relief(src,w,h,sg,wrap,p){const s=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,s);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(gl.TEXTURE_2D,k,v);
const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,gl.RGBA8,w,h);const f=fboT(t);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,w,h);gl.useProgram(p.p);bindT(p,'uS',0,s);gl.uniform2f(p.u.uP,1/w,1/h);gl.uniform1f(p.u.uG,.5/(sg*sg));quad();gl.deleteFramebuffer(f);gl.deleteTexture(s);
gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return t}

const sdr=s=>()=>{s=(s*16807)%2147483647;return(s-1)/2147483646};
const Q={ax:(v,a)=>{const s=Math.sin(a/2);return[v[0]*s,v[1]*s,v[2]*s,Math.cos(a/2)]},mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
up(n){const l=Math.hypot(n[2],n[0])||1e-6;return l<1e-5?(n[1]>0?[0,0,0,1]:[1,0,0,0]):Q.ax([n[2]/l,0,-n[0]/l],Math.acos(clamp(n[1],-1,1)))},
rot(q,v){const t=V3.x(q,v).map((x,i)=>x+q[3]*v[i]),c=V3.x(q,t);return[v[0]+2*c[0],v[1]+2*c[1],v[2]+2*c[2]]}};
const MAXP=1100,PA=new Float32Array((MAXP+40)*16),PT=[],PRD=[2,4,6,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0,pl:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
const SHW=2048,SHH=2048;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
const cv2=(w,h,bg='#000')=>{const c=document.createElement('canvas');c.width=w;c.height=h;const k=c.getContext('2d',{willReadFrequently:true});if(bg){k.fillStyle=bg;k.fillRect(0,0,w,h)}k.fillStyle=k.strokeStyle='#fff';k.lineCap='round';k.lineJoin='round';return[c,k]};
const FNT='"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
function plaqCv(t){const[c,k]=cv2(768,356);k.textAlign='center';k.textBaseline='middle';const A=[...t],z=Math.min(292,700/A.length);k.font='900 '+z+'px '+FNT;k.lineWidth=z*.03;A.forEach((g,i)=>{const x=384+(i-(A.length-1)/2)*z*1.12;k.strokeText(g,x,186);k.fillText(g,x,186)});return c}
const KEEP=GLD.slice(GLD.indexOf('vec3 keep('),GLD.indexOf('float hA('));
const GZ=-12,HF=2.6,GK=.62,FZ=GZ+.42;
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`,TW=`float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
`;
const BI={kbo:0,kfi:1,men:2,dhe:3,dja:4,dse:5,dle:6,dta:7,pia:8,xie:9,pxi:10,roc:11,yaR:12,yaL:13,son:14};
const KOI=`uniform mat4 uM;uniform vec4 uBd,uBe,uG4;
vec2 ang(float s){return vec2(uBd.x*s+uBd.z*mix(uBe.w,1.,smoothstep(.55,-1.25,s))*sin(s*2.7+uBd.w),uBd.y*s);}
vec3 drc(vec2 a){float c=cos(a.y);return vec3(sin(a.x)*c,sin(a.y),cos(a.x)*c);}
void bend(inout vec3 p,out mat3 R,float fw){float m=smoothstep(.84,1.02,p.z);p.xy=vec2(0.,-.036)+(p.xy-vec2(0.,-.036))*(1.+uBe.y*m);
if(fw>.001){float a=uBe.x*fw*fw;if(abs(p.x)>.15&&p.z>-.35)p.y+=a*1.2*sin(uBd.w*1.3+p.z*3.+abs(p.x)*4.);else p.x+=a*sin(uBd.w+p.z*4.2+p.y*3.4);}
vec3 P=vec3(0.);float ds=p.z/6.;for(int i=0;i<6;i++)P+=drc(ang((float(i)+.5)*ds))*ds;vec2 a=ang(p.z);vec3 f=drc(a),r=vec3(cos(a.x),0.,-sin(a.x)),u=cross(f,r);float t=uBe.z*p.z,c=cos(t),s=sin(t);vec3 r2=r*c+u*s,u2=u*c-r*s;R=mat3(r2,u2,f);p=P+r2*p.x+u2*p.y;}
`;
const DRG=`const int NK=46;uniform vec4 uSp[NK],uSd[NK];uniform vec4 uG4;
void spine(float t,out vec3 P,out mat3 R,out float r){int i=int(floor(t));float f=t-float(i);vec4 a=uSp[i],b=uSp[i+1],c=uSp[i+2],d=uSp[i+3];float f2=f*f,f3=f2*f;vec4 q=.5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f2+(3.*b-a-3.*c+d)*f3);P=q.xyz;r=q.w;vec3 T=normalize(.5*((c-a)+2.*(2.*a-5.*b+4.*c-d)*f+3.*(3.*b-a-3.*c+d)*f2).xyz),D=mix(uSd[i+1].xyz,uSd[i+2].xyz,f);D=normalize(D-T*dot(D,T));R=mat3(cross(D,T),D,T);}
`;
const VBE=(md,sh)=>HEAD+OCD+(md==='k'?KOI:md==='d'?DRG:'')+`in vec3 aP;in vec2 aN;in vec4 aC;${md==='s'?'in vec4 aD,aE,aF,aG;':''}uniform mat4 uVP,uSM;${sh?'':`out vec3 vL,vW,vS,vN;out vec2 vC;flat out float vM;flat out int vB;${md==='s'?'flat ':''}out vec3 r0,r1,r2;flat out vec4 vG;`}
void main(){vec3 l=aP,n=octd(aN),w;${md==='s'?'vec4 p4=vec4(aP,1.);w=vec3(dot(aD,p4),dot(aE,p4),dot(aF,p4));vec3 R0=aD.xyz,R1=aE.xyz,R2=aF.xyz;vec4 g=aG;':md==='k'?'vec3 p=aP;mat3 R;bend(p,R,aC.w);w=(uM*vec4(p,1.)).xyz;mat3 W=mat3(uM)*R;vec3 R0=vec3(W[0].x,W[1].x,W[2].x),R1=vec3(W[0].y,W[1].y,W[2].y),R2=vec3(W[0].z,W[1].z,W[2].z);vec4 g=uG4;':'vec3 P;mat3 R;float r;spine(float(gl_InstanceID)+aP.z,P,R,r);w=P+R*vec3(aP.xy*r,0.);l=vec3(aP.xy,aP.z*1.15+float(gl_InstanceID)*1.15);vec3 R0=vec3(R[0].x,R[1].x,R[2].x),R1=vec3(R[0].y,R[1].y,R[2].y),R2=vec3(R[0].z,R[1].z,R[2].z);vec4 g=uG4;'}
${sh?'':`float q=floor(aC.y*255.+.5),m=floor(q/32.);r0=R0;r1=R1;r2=R2;vL=l;vW=w;vN=vec3(dot(R0,n),dot(R1,n),dot(R2,n));vC=vec2(aC.x,(q-m*32.-16.)/15.);vM=m;vB=int(aC.z*255.+.5);vG=g;vec4 s4=uSM*vec4(w,1.);vS=s4.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
const FBE=fl=>HEAD+ENV+SHD+GLD+TW+`in vec3 vL,vW,vS,vN;in vec2 vC;flat in float vM;flat in int vB;${fl} in vec3 r0,r1,r2;flat in vec4 vG;out vec4 o;
uniform vec4 uMr,uPq,uFg,uEp;uniform sampler2D uTx;uniform float uPr;
vec3 toW(vec3 n){return normalize(vec3(dot(r0,n),dot(r1,n),dot(r2,n)));}vec3 toL(vec3 v){return normalize(r0*v.x+r1*v.y+r2*v.z);}
vec3 amb(vec3 N){return mix(vec3(.040,.036,.030),vec3(.052,.060,.074),N.y*.5+.5)*uAmb;}
vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx,float od,vec3 hi,vec3 dk){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
float pat=clamp((1.-A)*1.15+cc*1.2+od*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.045+f1*.020)),F0=mix(hi,dk,pat);gK=dk*.55;gE=mix(hi,vec3(1.,.90,.70),.4);return gold(n,V,vW,vS,F0,mix(.150,.47,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
const vec3 AU=vec3(1.,.612,.176),AD=vec3(.055,.024,.0095);
vec3 brz(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx){float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5;float rub=smoothstep(.10,.72,clamp(.95*cx+.80*smoothstep(.47,.62,a)*.45+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10,0.,1.)),gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.);
vec3 F0=mix(vec3(.175,.095,.045),vec3(.96,.585,.220),rub);F0=mix(F0,vec3(.030,.026,.016),smoothstep(.25,.85,gr)*.9);gK=vec3(.020,.0095,.0040);gE=vec3(.95,.72,.42);return gold(toW(normalize(B+f1*.07)),V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);}
vec3 rock(vec3 B,vec3 V,vec3 w3,float A,float cc,float cx){vec3 P=vL*(vB==11?.42:.16),Q=vL*(vB==11?1.5:.62)+vG.z;float a=tw(P*vec3(1.,.55,1.)+.13,w3),b=tw(Q*vec3(1.,.5,1.),w3),g=tw(Q*3.1,w3);vec3 f=(tri(Q*vec3(1.,.45,1.)*.9,w3)-.5)*.75+(tri(Q*2.7,w3)-.5)*.35;
float wet=clamp(smoothstep(1.3,.05,vW.y)+.55*smoothstep(2.6,.4,abs(vW.x))*step(vW.z,-9.)+.35*smoothstep(.5,.7,a),0.,1.),up=smoothstep(.25,.85,B.y);Sf s;s.alb=mix(vec3(.018,.0185,.0205),vec3(.118,.112,.104),clamp(.42+1.9*(a-.5)+1.2*(b-.5)+.7*(g-.5),0.,1.))*(1.-.65*cc)*(1.+.40*cx)*(1.-.50*wet);s.alb=mix(s.alb,vec3(.030,.040,.026),up*.45*smoothstep(.42,.62,b));s.F0=vec3(.045);s.em=vec3(0.);s.N=toW(normalize(B+f*mix(.75,.42,wet)));s.ro=mix(.62,.20,wet)+.12*(g-.5);s.ao=A;vec3 c=lit(s,vW,vS,1.7);c=mix(c,min(c,vec3(.200,.190,.178)),.80);
float v=tw(P*2.3+.4+f*.03,w3),v2=tw(P*4.6+.7,w3),k=smoothstep(.0065,.0,abs(v-.5)-.0015*smoothstep(.4,.7,v2))*smoothstep(.46,.60,v2)*(1.-.7*cc);if(k>.01){gK=vec3(.05,.018,.004);c=mix(c,gold(s.N,V,vW,vS,AU,.24,A,1.6)*1.5+vec3(1.,.50,.12)*.035*uFg.w,k*.9);}return c;}
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);{float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}
vec3 B=toL(N),w3=trw(B),c;float A=vC.x,bq=vC.y,cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);int m=int(vM+.5);bool dg=vB>=3&&vB<=7;
if(m==0)c=vB>=11&&vB<=13?rock(B,V,w3,A,cc,cx):brz(B,V,w3,vL*1.35+vG.z,A,cc,cx)*(vB==14?vec3(.62,.80,.62):vec3(1.));
else if(m==1){if(vB<2){
float t=vG.y;vec3 hi=t<.5?mix(vec3(.60,.33,.155),vec3(.80,.50,.24),cx):t<1.5?vec3(.90,.875,.82):AU,dk=t<.5?vec3(.020,.030,.022):t<1.5?vec3(.040,.043,.052):AD;if(t>2.5)hi=vec3(1.,.66,.225);c=gld(B,V,w3,vL*2.6+vG.z,mix(A,1.,.25),cc*.8,cx,t<.5?.34:.10,hi,dk)*(t<1.5?1.05:1.18);
if(t<.5){float g=tw(vL*3.1+.3,w3),p=smoothstep(.35,.95,cc+1.1*(1.-A)+1.4*(g-.52));Sf s;s.alb=vec3(.045,.125,.090);s.F0=vec3(.03);s.em=vec3(0.);s.N=N;s.ro=.6;s.ao=A;c=mix(c,lit(s,vW,vS,1.6),p*.6);}
c+=vec3(1.,.42,.075)*vG.x*(.030+.85*smoothstep(.10,.85,cc+(1.-A)*.9)+.35*pow(1.-nv,3.));}
else{c=gld(B,V,w3,vL*(vB==2?1.2:dg?1.25:2.8)+vG.z,A,cc,cx,.42,AU,AD);if(dg){c+=vec3(1.,.44,.080)*vG.x*(.020+.75*smoothstep(.10,.85,cc+(1.-A)*.9)+.40*pow(1.-nv,3.));c*=mix(1.,mix(.045,1.,smoothstep(.10,.62,nv)),smoothstep(.85,.25,N.y));float mx=max(c.r,max(c.g,c.b)),q=smoothstep(.75,.25,nv)*smoothstep(.8,2.2,mx);c*=mix(vec3(1.),vec3(1.,.62,.20)*(.72+(mx-.8)*.22)/max(mx,.1),q);}}}
else if(m==2){float b=tw(vL*2.2,w3);Sf s;s.alb=vec3(.0062,.0052,.0048)*(.7+.6*b);s.F0=vec3(.055);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.03));s.ro=vB==0?.05:.15+.12*b;s.ao=A;c=lit(s,vW,vS,1.7);if(vB==2)c*=mix(1.,.16,smoothstep(.15,-.45,B.y+.25*B.z*step(B.y,.0)))*mix(1.,.55,smoothstep(.3,.8,B.y));
if(vB==2&&B.z>.7){vec2 q=vec2(vL.x/uPq.y+.5,.5-(vL.y-uPq.x)/uPq.z);if(all(greaterThan(q,vec2(0.)))&&all(lessThan(q,vec2(1.)))&&vL.z>.28){vec4 t=texture(uTx,q);float tx=smoothstep(.40,.60,t.b);vec3 g1=toW(normalize(B+vec3(t.rg-.5,0.)*vec3(2.2,-2.2,0.)));gK=vec3(.05,.018,.003);c=mix(c,gold(g1,V,vW,vS,vec3(1.,.640,.190),.18,1.,1.6)*1.5+vec3(.46,.23,.045)*(.55+uPq.w),tx);}}}
else if(m==3){if(vB==8){float z=pow(nv,1.2);c=vec3(1.,.86,.58)*(.20+1.05*z)*uPr+env(reflect(-V,N),.05)*(.05+.9*fr);}
else{float b=tw(vL*3.1,w3);Sf s;s.alb=mix(vec3(.090,.0040,.0040),vec3(.32,.020,.014),smoothstep(.35,.68,b))*(1.-.6*cc)*(.25+.75*A);s.F0=vec3(.055);s.em=vec3(1.,.30,.05)*vG.x*.62*smoothstep(.62,.05,length(vL-vec3(0.,1.35,2.32)))*(.10+.90*A*A)*(1.-.85*cc);s.N=toW(normalize(B+trs(vL*3.,w3)*.10));s.ro=.17;s.ao=A;c=lit(s,vW,vS,1.7);}}
else if(m==4){float a=tw(vL*2.1,w3),b=tw(vL*7.,w3);Sf s;s.alb=mix(vec3(.60,.50,.36),vec3(.78,.73,.62),clamp(.5+1.6*(a-.5)+.6*(b-.5),0.,1.))*(1.-.65*cc)*(.45+.55*A);s.F0=vec3(.05);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*2.,w3)*.03));s.ro=.18;s.ao=A;c=lit(s,vW,vS,1.7)+s.alb*vec3(.09,.080,.060)*A*(1.+(vB==8?uPr*1.1*smoothstep(-.1,.3,vL.y):0.));}
else if(m==5){float a=tw(vL*vec3(3.,3.,9.)+.2,w3),b=tw(vL*13.,w3);Sf s;s.alb=mix(vec3(.230,.135,.045),vec3(.780,.560,.250),clamp(.50+1.2*(a-.5)+1.0*(b-.5)+.45*bq,0.,1.))*(1.-.70*cc)*(.25+.75*A);s.F0=vec3(.05);s.em=vec3(0.);s.N=toW(normalize(B+(tri(vL*7.,w3)-.5)*.35));s.ro=.34+.2*(b-.5);s.ao=A;c=lit(s,vW,vS,1.7);}
else if(m==6){
vec3 e=vB==0?vec3(.172,.100,.752):vB==3?uEp.xyz:vL;vec3 q=vL-vec3(sign(vL.x)*e.x,e.yz);float R=vB==0?.043:.071,r=length(q.yz)/R,an=atan(q.y,q.z),st=texture(uNz,vec2(an*1.1,r*.16)).x*.6+texture(uNz,vec2(an*2.6,r*.3+.4)).y*.4;vec3 am=mix(vec3(1.,.56,.090),vec3(.50,.120,.012),smoothstep(.45,1.15,r+.5*(st-.5)))*(.55+1.0*st);if(vB==0&&vG.y<1.5)am=mix(vec3(dot(am,vec3(.4,.5,.1))),am,.55);
c=am*(uAmb*.34+uKeyC*max(dot(N,uKey),0.)*.40+dif(vW,N)*.9+(vB==0?vG.x*.9:uEp.w))*(.35+.65*A);c+=env(reflect(-V,N),.02)*(.040+.96*fr)+lan(vW,reflect(-V,N),.05)*.12;}
else if(vB==2){float b=tw(vL*1.7,w3);Sf s;s.alb=vec3(.55,.42,.25)*(.5+.5*A);s.F0=vec3(.04);s.em=vec3(1.,.50,.15)*(.9+.9*b)*(.35+.65*nv)*uFc.r*1.5;s.N=N;s.ro=.5;s.ao=A;c=lit(s,vW,vS,1.7);}
else{
float t=vG.y,b=tw(vL*3.1,w3),e=clamp(bq*.5+.5,0.,1.);vec3 h=t<.5?vec3(.055,.20,.17):t<1.5?vec3(.40,.50,.60):vec3(1.,.36,.045),k2=t<.5?vec3(.030,.080,.075):t<1.5?vec3(.16,.20,.27):vec3(.52,.080,.008);if(t>2.5){h=vec3(1.,.46,.080);k2=vec3(.80,.16,.012);}
vec3 al=mix(h,k2*.55,smoothstep(.15,.85,e))*(.60+.80*b);float bk=max(dot(-V,normalize(vec3(.06,.30,-.95))),0.),nl=dot(N,uKey);c=al*(uKeyC*(max(nl,0.)*.34+max(-nl,0.)*.26)*mix(.4,1.,shadow(vS,.003,1.6))+amb(N)*1.7+dif(vW,N)*1.2+dif(vW,-N)*.9+vec3(1.,.88,.66)*uAmb*(.05+.62*bk*bk));c+=al*vG.x*(.5+1.2*(1.-e));vec3 n2=toW(normalize(B+(tri(vL*4.3,w3)-.5)*.35)),R=reflect(-V,n2);c+=env(R,.12)*(.085+.80*fr)*A+lan(vW,R,.10)*.30;}
{float k=pow(1.-nv,3.)*smoothstep(-.35,.55,.25-N.z*.6+.35*N.y);c+=(dg?vec3(.300,.175,.060)*uAmb*mix(.06,1.,smoothstep(-.15,.55,N.y)):vec3(.160,.190,.250)*uAmb+uFc*vec3(1.,.62,.24)*.12)*k*(.20+.50*A)*(m==3||m==6?.1:m==2?.22:m==0&&vB>10&&vB<14?.30:.85);}
c*=mix(1.,.05,vG.w);{float d=length(uCam-vW),f=1.-exp(-max(d-uFg.x,0.)*uFg.y);f=max(f,uFg.z*.62*smoothstep(-8.6,-11.,vW.z)*exp(-max(vW.y,0.)*1.05)*(vB>10||vB==2?1.:.25));c=mix(c,fgc()+vec3(1.,.74,.44)*.030*uFg.z*exp(-max(vW.y,0.)*.55)*smoothstep(-6.,-11.,vW.z),f);}
o=vec4(keep(c)*uDim,1.);}`;
const HIL=`uniform sampler2D uNz;float pk(float az,float f,float s){float x=az*f+s,i=floor(x),r=0.;for(int k=-1;k<=1;k++){float j=i+float(k),h=fract(sin(j*127.1+s)*43758.5),w=.30+.34*fract(h*7.7),d=abs(x-j-.5-.4*(fract(h*3.3)-.5))/w;r=max(r,(.35+.65*h)*smoothstep(1.,.30,d));}return r;}
vec2 hil(float az){float n=texture(uNz,vec2(az*1.7+.1,.71)).w,q=texture(uNz,vec2(az*4.1+.3,.33)).w;float v=smoothstep(.16,.52,abs(az));return vec2(-.12+v*(.155+.215*pk(az,3.1,3.)+.020*n+.010*q),-.12+v*(.140+.125*pk(az,4.7,9.)+.014*q));}
`;
const FSK=HEAD+HIL+`in vec2 u;out vec4 o;uniform vec3 uF,uR,uU;uniform vec4 uPj,uMd,uWx;uniform float uT,uFl,uK,uSt,uMg;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 sl(vec2 g,float th,float sz){vec2 i=floor(g),f=fract(g)-.5;float h=h2(i),r=length(f-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.7);return mix(vec3(.72,.82,1.),vec3(1.,.86,.62),fract(h*53.1))*step(th,h)*smoothstep(sz,0.,r)*(.35+1.3*pow(fract(h*17.3),3.))*(.65+.35*sin(uT*(.8+h*2.6)+h*40.));}
void main(){vec2 q=(u*2.-1.-uPj.zw)*uPj.xy;vec3 d=normalize(uF+uR*q.x+uU*q.y);if(uFl>.5)d.y=-d.y;float el=d.y,az=atan(d.x,-d.z),an=acos(clamp(dot(d,uMd.xyz),-1.,1.)),h=max(an-uMd.w,0.);vec3 mc=mix(vec3(1.,.86,.62),vec3(1.,.60,.18)*1.6,uMg);mc=mix(mc,vec3(1.5,.50,.13),uWx.x*(1.-uMg));
vec3 c=mix(vec3(.0082,.0125,.0180),vec3(.0016,.0030,.0075),smoothstep(-.02,.60,el));c=mix(c,mix(vec3(.088,.030,.012),vec3(.008,.011,.030),smoothstep(-.02,.34,el)),uWx.x);c=mix(c,vec3(.0105,.0125,.0150)*(1.-.45*smoothstep(0.,.7,el)),uWx.y);c+=mc*(.105*exp(-h*13.)+.022*exp(-h*3.6)+uWx.x*(.16*exp(-h*6.)+.045*exp(-h*1.5)))*(1.-.6*uWx.y)*smoothstep(-.10,.06,el+.05);
if(el>-.03){vec2 g=vec2(az,asin(clamp(d.y,-1.,1.)))*vec2(max(cos(asin(clamp(d.y,-1.,1.))),.25),1.);float fd=smoothstep(.06,.40,el)*smoothstep(.02,.30,h);c+=(sl(g*24.,.84,.10)*.40+sl(g*44.+7.,.78,.13)*.18)*fd*uSt*(1.-.85*uWx.x)*(1.-uWx.y);
float n=texture(uNz,vec2(az*.30+uT*.0013,el*1.7+.3)).w*.60+texture(uNz,vec2(az*.85-uT*.0019,el*4.7+.1)).w*.40,cl=smoothstep(.45-.25*uWx.y,.70-.20*uWx.y,n)*smoothstep(.0,.10,el)*smoothstep(1.1,.35,el);c=mix(c,mc*(.007+.17*exp(-h*5.)+.020*exp(-h*1.6))*(1.+1.6*uWx.x)+vec3(.022,.012,.018)*uWx.x+vec3(.010,.012,.015)*uWx.y,cl*(.66+.30*uWx.y));}
{vec2 m=hil(az);float w=.0022,mi=texture(uNz,vec2(az*.5+uT*.002,el*2.6)).w;vec3 ms=vec3(.0125,.0160,.0205)+mc*.060*exp(-h*4.);c=mix(c,mix(ms,vec3(.0036,.0052,.0074),smoothstep(-.02,.20,el-.05*mi)),smoothstep(-w,w,m.x-el));c=mix(c,mix(ms*1.05,vec3(.0019,.0028,.0042),smoothstep(-.015,.115,el-.04*mi)),smoothstep(-w,w,m.y-el));}
if(el<.01)c=mix(c,vec3(.0110,.0140,.0175)+mc*.045*exp(-h*5.),smoothstep(.0,-.10,el));
o=vec4(max(c,0.)*uK,1.);}`;
const FBG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform float uK;void main(){o=vec4(textureLod(uS,u,0.).rgb*uK,0.);}`;
const VMN=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec3 uCam;uniform vec4 uMd;out vec2 u;out vec3 d;void main(){u=(aP*2.-1.)*1.03;vec3 r=normalize(cross(uMd.xyz,vec3(0.,1.,0.))),t=cross(r,uMd.xyz);d=uMd.xyz+(r*u.x+t*u.y)*tan(uMd.w);gl_Position=uVP*vec4(uCam+d*70.,1.);}`;
const FMN=HEAD+HIL+`in vec2 u;in vec3 d;out vec4 o;uniform float uDim,uT,uMg,uMl;uniform vec4 uWx;
void main(){vec3 D=normalize(d);float el=D.y,az=atan(D.x,-D.z);{vec2 m=hil(az);if(el<max(m.x,m.y))discard;}float r=length(u),aw=max(fwidth(r),.002),e=smoothstep(1.+aw,1.-aw,r);if(e<=0.)discard;float z=sqrt(max(1.-r*r,0.));
vec2 s=u*(.5+.18*(1.-z));float a=texture(uNz,s*.42+vec2(.13,.52)).w,b=texture(uNz,s*1.05+vec2(.61,.22)).w,q=texture(uNz,s*2.9+.3).w,k=texture(uNz,s*2.9+.3+vec2(.006,-.006)).w-q;float mr=smoothstep(.44,.66,a*.72+b*.28);
vec3 c=mix(vec3(1.16,.945,.600),vec3(.70,.500,.270),mr*.86)*(.92+.42*(b-.5)+.26*(q-.5))*(1.+k*3.);c*=.74+.26*z;c=mix(c,vec3(1.25,1.02,.66),smoothstep(.945,.995,r)*.45);c=mix(c,mix(vec3(1.55,.30,.045),vec3(2.0,.66,.12),smoothstep(-.9,.8,u.y))*(.93+.14*(b-.5)),uWx.x);c=mix(c,vec3(1.35,.80,.26)*(.75+.5*(b-.2)),uMg)*uMl;
float n=texture(uNz,vec2(az*.30+uT*.0013,el*1.7+.3)).w*.60+texture(uNz,vec2(az*.85-uT*.0019,el*4.7+.1)).w*.40;c*=1.-.45*smoothstep(.52,.74,n);{float v=uWx.y*(.50+.50*smoothstep(.20,.55,n));c=mix(c,vec3(.50,.50,.47)*dot(c,vec3(.33)),v*.8);e*=1.-.80*v;}float hz=smoothstep(-.12,.03,el);c=mix(vec3(.060,.058,.054)+c*.55,c,hz);o=vec4(c*uDim*e,e);}`;
const VFL=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWf;uniform vec2 uWz;uniform sampler2D uNz;out vec3 vW,vN;out vec4 vF;
vec3 fp(float u,float v){float x=u*uWf.y,b=textureLod(uNz,vec2(u*.31+uWf.w,.17),0.).w-.45;if(v<.14){float t=v/.14;return vec3(uWf.x+x,uWf.z+.02+.05*(1.-t)*b,uWz.x-2.2*(1.-t));}float s=pow((v-.14)/.86,1.30),q=textureLod(uNz,vec2(u*.47+uWf.w,s*.33+.4),0.).x-.5;return vec3(uWf.x+x*(1.+.05*s),uWf.z*(1.-s)+.02*(1.-s),uWz.x+uWz.y*sqrt(s+.0004)*(1.+1.1*b)+.55*q*s*(1.-.4*s));}
void main(){float u=aP.x*2.-1.,v=aP.y;vec3 p=fp(u,v),a=fp(u+.03,v)-fp(u-.03,v),b=fp(u,min(v+.02,1.))-fp(u,max(v-.02,0.));vN=normalize(cross(b,a));if(vN.z<0.)vN=-vN;vW=p;float s=max(v-.14,0.)/.86;vF=vec4(u,s,sqrt(pow(s,1.30)+1e-4),v);gl_Position=uVP*vec4(p,1.);}`;
const FFLL=HEAD+ENV+KEEP+`in vec3 vW,vN;in vec4 vF;out vec4 o;uniform vec4 uWf,uMr,uFg;
void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;float u=vF.x,x=u*uWf.y*.62+uWf.w,tf=vF.w<.14?vF.w*.45:.063+vF.z*.62,q=tf-uT*.62;float n1=texture(uNz,vec2(x*1.05,q*.30)).w,n2=texture(uNz,vec2(x*2.7+.3,q*.62+.2)).x,n3=texture(uNz,vec2(x*6.3+.1,q*1.25+.6)).y,big=texture(uNz,vec2(x*.42+.5,q*.13)).w;
float ed=abs(u)+.30*(texture(uNz,vec2(vF.y*.45+.2*uWf.w,uWf.w)).x-.42)+.13*(texture(uNz,vec2(vF.y*1.3+sign(u)*.3,uT*.5)).y-.5)+.09*(n2-.5);if(ed>.965)discard;float f=smoothstep(.36,.66,n1*.46+n2*.32+n3*.22+.10*vF.y+.30*(big-.5))*(.45+.55*smoothstep(0.,.10,vF.y));f=max(f,.75*smoothstep(.72,1.,vF.y)*(.6+.8*n3));f*=mix(1.,.6,smoothstep(.80,.98,ed));
vec3 V=normalize(uCam-vW),N=normalize(vN+vec3((n2-.5)*1.4,(n1-.5)*.5,0.));if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),.03),fr=.03+.97*pow(1.-nv,5.);vec3 R=reflect(-V,N);
vec3 wl=vec3(.52,.55,.57)*uAmb*(.12+.21*uFg.w)+uKeyC*max(dot(N,uKey),0.)*.055+uFc*vec3(1.,.74,.42)*.42*exp(-abs(vW.y-2.7)*1.1)+dif(vW,N)*vec3(1.,.95,.86)*.55+vec3(1.,.92,.74)*.20*uAmb*smoothstep(.95,.1,abs(u))*smoothstep(.55,.0,vF.y);vec3 c=mix(vec3(.0030,.0052,.0068)+env(R,.10)*(fr*.7+.05),wl*(.30+.85*n3),f);c+=lan(vW,R,.20)*.30;c=mix(c,vec3(.120,.118,.110)*uAmb+uFc*.05,uFg.z*.80*smoothstep(.62,1.02,vF.y+.14*(big-.5)));o=vec4(keep(c)*uDim,1.);}`;
const VWT=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uWr;out vec3 vW,vS;uniform mat4 uSM;void main(){vW=vec3(mix(-uWr.x,uWr.x,aP.x),0.,mix(uWr.z,uWr.w,aP.y));vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FWT=HEAD+ENV+SHD+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRf;uniform vec4 uRp[12],uFg,uKo[4],uKq[4],uWk;uniform vec2 uRs;uniform float uPr;
void main(){vec3 V=uCam-vW;float D=length(V);V/=D;vec2 p=vW.xz;float fd=1./(1.+D*D*.004),t=uT,nf=smoothstep(-6.,-10.6,p.y)*smoothstep(4.2,1.4,abs(p.x));
vec2 g=((texture(uNz,p*.085+vec2(t*.0040,t*.0026)).xy-.5)*.105+(texture(uNz,p*.31+vec2(-t*.0072,t*.0110)).xy-.5)*.080+(texture(uNz,p*.98+vec2(t*.011,-t*.013+t*.02)).xy-.5)*.045*fd)*(.80+2.2*nf),g0=vec2(0.);
float fo=0.;for(int i=0;i<12;i++){vec4 rr=uRp[i];if(rr.w<=0.)continue;vec2 e=p-rr.xy;float d=length(e)+1e-3,x=d-rr.z*1.35,am=min(rr.w,1.),k=am*exp(-rr.z*1.5)*exp(-x*x*mix(14.,5.,clamp(rr.w-1.,0.,1.)))*(1.-exp(-d*6.));g0+=e/d*cos(x*mix(21.,11.,clamp(rr.w-1.,0.,1.)))*k*.40;if(rr.w>1.)fo+=(rr.w-1.)*exp(-rr.z*1.15)*(1.1*exp(-pow((d-rr.z*1.35)*2.2,2.))+.8*smoothstep(.5+rr.z*1.1,.0,d));}
if(uWx.z>.01)for(int i=0;i<2;i++){vec2 q=p*(i==0?1.6:2.7)+float(i)*3.7,ci=floor(q);float h=fract(sin(dot(ci,vec2(127.1,311.7)))*43758.5453),tt=fract(uT*(.55+h*.35)+h*7.);vec2 e=fract(q)-.5-(vec2(fract(h*91.7),fract(h*37.3))-.5)*.5;float d=length(e)+1e-3,x=d-tt*.40;g0+=e/d*cos(x*60.)*exp(-x*x*600.)*(1.-tt)*uWx.z*.30*fd;}
if(uWk.w>.01){float z=p.y-uWk.y,l=uWk.z-uWk.y;if(z>-.3&&z<l+1.){float ax=abs(p.x-uWk.x),w=.10+z*.34,a=exp(-pow((ax-w)*3.2,2.))*exp(-z*.28)*smoothstep(-.3,.2,z)*uWk.w;g0+=vec2(sign(p.x-uWk.x),.4)*a*.9*cos((ax-w)*8.);fo+=a*.8+uWk.w*.7*exp(-ax*ax*30.)*exp(-max(z,0.)*.55)*smoothstep(-.3,.1,z);}}g+=g0;
vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.02),fr=.024+.976*pow(1.-nv,5.);vec2 uv=gl_FragCoord.xy/uRs,s0=uv+vec2(N.x,-abs(N.z)*.25+N.z*.55)*vec2(.22,.55)*min(1.,3./D+.10);
float fw=smoothstep(3.5,13.,D);vec4 bw=texture(uNz,vec2(p.x*.055+t*.004,p.y*.30+t*.020)),bv=texture(uNz,vec2(p.x*.17-t*.007,p.y*.85+t*.030));float bn=bw.w*.55+bv.x*.45;s0.x+=((bw.x-.5)*.14+(bv.y-.5)*.12)*fw;
vec3 rf=vec3(0.);float W=0.,sp=.010+.045*smoothstep(3.,20.,D);for(int i=0;i<9;i++){float z=float(i)/8.-.5,k=1.-abs(z)*1.2;rf+=textureLod(uRf,clamp(s0+vec2(N.x*.05*z+(fract(float(i)*.618+bv.z)-.5)*.13*fw,z*sp*2.),vec2(.003),vec2(.997)),.6).rgb*k;W+=k;}rf/=W;rf*=mix(1.,.22+1.45*smoothstep(.40,.62,bn),fw*.75);
float n1=texture(uNz,p*.13+.2).w,n2=texture(uNz,p*.52+g*1.2).w,n3=texture(uNz,p*1.55+g*.8+vec2(0.,t*.03)).x,sh=shadow(vS,.003,2.2);vec3 al=mix(vec3(.0013,.0034,.0038),vec3(.0040,.0105,.0100),clamp(.5+1.8*(n1-.5)+1.0*(n2-.5),0.,1.)),gl=vec3(0.);
for(int i=0;i<4;i++){vec4 k=uKo[i],q4=uKq[i];if(q4.x<=0.)continue;vec2 e=(p+g*(.5+q4.w)-k.xy)/q4.x;if(dot(e,e)>6.)continue;float ca=cos(k.z),sa=sin(k.z);vec2 q=mat2(ca,sa,-sa,ca)*e;float x=q.y;q.x+=.12*sin(k.w-x*2.6)*(1.-x)*.5;float bw2=.235*sqrt(max(1.-x*x,0.))*(1.+.30*x),so=.05+.25*q4.w,b=smoothstep(so,-so,abs(q.x)-bw2)*smoothstep(1.02,.86,abs(x)),tl=smoothstep(so,-so,abs(q.x)-(-x-.80)*.42)*step(x,-.80)*smoothstep(-1.75,-1.45,x),fi=smoothstep(so,-so,length((vec2(abs(q.x)-.33,q.y-.30))*vec2(1.,.85))-.17);
float pt=smoothstep(.50,.56,texture(uNz,q*.42+float(i)*.37).w),sd=.55+.45*smoothstep(1.,.1,abs(q.x)/max(bw2,.03)),sc=.75+.5*abs(sin(q.y*22.)*cos(q.x*26.));vec3 kc=q4.z<.5?vec3(.10,.11,.075):q4.z<1.5?vec3(.40,.42,.44):vec3(.66,.300,.050);float a=clamp(b+.45*tl+.40*fi,0.,1.)*(1.-.6*q4.w);float tw2=smoothstep(.62,.80,texture(uNz,q*1.9+float(i)*.37+t*.05).x);al=mix(al,kc*(.050+.050*pt)*sd,a*.80);gl+=kc*q4.y*a*sd*(.10+1.1*tw2*sc);}
vec3 c=al*(vec3(.60,.68,.74)*uAmb*.9+dif(vW,N)*7.+uKeyC*max(dot(N,uKey),0.)*sh*1.5)+gl*.55;c+=rf*(fr*1.0+.060)*mix(.95,1.,fr);c+=lan(vW,reflect(-V,N),.10)*(.05+.95*fr)*.8;c+=vec3(.62,.62,.60)*max(length(g0)*2.2-.02,0.)*.06*uAmb;
{float ff=nf*smoothstep(-8.6,-11.3,p.y)*1.35+.22*nf*smoothstep(.55,.70,n2);fo=clamp(fo+ff,0.,1.7)*(.30+.95*smoothstep(.40,.66,n1*.25+n2*.45+n3*.30));float fa=smoothstep(.20,.95,fo+.35*(n3-.5)*fo);vec3 fc=vec3(.40,.385,.35)*uAmb*(.30+.35*uFg.w)+uKeyC*.050+uFc*.12+dif(vW,vec3(0.,1.,0.))*1.2;c=mix(c,fc*(.55+.7*n3),fa*.80);}
float fg=1.-exp(-max(D-uFg.x,0.)*uFg.y);c=mix(c,fgc()+vec3(1.,.74,.44)*.022*uFg.z*smoothstep(-6.,-11.,p.y),max(fg,uFg.z*.50*smoothstep(-9.2,-11.4,p.y)*smoothstep(4.5,1.,abs(p.x))));o=vec4(c*uDim,1.);}`;
const VCR=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uCr,uCs;uniform sampler2D uNz;out vec3 vW,vN;out vec3 vQ;
float jg(float a){return textureLod(uNz,vec2(a*2.+uCs.z,.31+uCs.z*.3),0.).x*.50+textureLod(uNz,vec2(a*5.+uCs.z,.77),0.).y*.50;}
vec3 cp(float a,float h){float s=sin(a*6.28318),c=cos(a*6.28318),j=smoothstep(.30,.68,jg(a)),r1=uCr.z*1.9*(1.-h)+.004,y1=uCr.w*exp(-r1*r1/(uCr.z*uCr.z)*1.9),r2=uCr.z*(.74+.12*h+.70*pow(h,2.1)*(.55+.75*j)),y2=uCr.w*(h*(.50+.58*j)-.13*h*h*h),r=mix(r1,r2,uCs.x),y=mix(y1,y2,uCs.x);return vec3(uCr.x+s*r,y,uCr.y+c*r);}
void main(){float a=aP.x,h=aP.y;vec3 p=cp(a,h),u=cp(a+.006,h)-cp(a-.006,h),v=cp(a,min(h+.02,1.))-cp(a,max(h-.02,0.)),n=cross(u,v);n=dot(n,n)<1e-14?vec3(0.,1.,0.):normalize(n);vec3 o2=vec3(sin(a*6.28318),0.,cos(a*6.28318));if(dot(n,o2+vec3(0.,.4,0.))<0.)n=-n;vN=n;vW=p;vQ=vec3(a,h,jg(a));gl_Position=uVP*vec4(p,1.);}`;
const FCR=HEAD+ENV+KEEP+`in vec3 vW,vN,vQ;out vec4 o;uniform vec4 uCr,uCs,uMr;void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;float a=vQ.x,h=vQ.y,up=mix(smoothstep(.010,.13,vW.y),1.,smoothstep(.5,1.,uCs.x));vec2 q=uCs.x<.3?vW.xz*vec2(.42,.60)+uCs.z-vec2(0.,uT*.12):vec2(a*4.+uCs.z,h*.50*uCr.w-uT*.50);float n1=texture(uNz,q*vec2(1.,.55)).w,n2=texture(uNz,q*vec2(3.,1.1)+.3).x,n3=texture(uNz,q*vec2(8.,2.2)+.7).y,n4=texture(uNz,q*vec2(16.,7.)+.1).x,th=mix(.16,.30+.62*h,uCs.x)*uCs.y*1.6+uCs.x*.40*smoothstep(.62,1.,h);float cut=n1*.42+n2*.32+n3*.26-th;if(cut<.0)discard;
vec3 V=normalize(uCam-vW),N=normalize(vN+vec3((n2-.5)*1.5,(n1-.5)*1.1,(n3-.5)*1.5)*(.30+.60*uCs.x)+vec3(n4-.5,n3-.5,.5-n4)*.55*uCs.x);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),.03),fr=.035+.965*pow(1.-nv,3.4);vec3 R=reflect(-V,N),T=normalize(-V*.75-N*.65);
float rim=smoothstep(.055,.0,cut),st=smoothstep(.50,.72,n3*.55+n4*.45),fm=clamp(st*(.25+.65*h)*uCs.x+rim*.8+.30*smoothstep(.56,.72,n2)*uCs.x,0.,1.);vec3 wl=vec3(.50,.54,.58)*uAmb*.22+uKeyC*(.030+.10*max(dot(N,uKey),0.))+uFc*.07+dif(vW,N)*1.2+vec3(1.,.90,.70)*uAmb*.10*pow(max(dot(-V,normalize(vec3(.06,.30,-.95))),0.),3.);
vec3 c=env(R,.04)*fr*1.6+env(T,.05)*vec3(.42,.52,.55)*.30+lan(vW,R,.08)*1.1+wl*fm;float al=clamp(.10+.70*fr+.62*fm,0.,.92)*uCs.w*mix(smoothstep(.0,.55,h),smoothstep(1.,.94,h),uCs.x);o=vec4(keep(c)*uDim*mix(.55,1.,al),al)*vec4(vec3(clamp(al*1.35+.12,0.,1.)*uCs.w),1.)*up;}`;
const VRD=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec3 uCam,uBz[4];uniform vec4 uBw;uniform vec2 uPx;out vec3 vW,vN;out vec2 vU;
vec3 bz(float t){float s=1.-t;return uBz[0]*s*s*s+3.*uBz[1]*s*s*t+3.*uBz[2]*s*t*t+uBz[3]*t*t*t;}
void main(){float t=aP.y;vec3 p=bz(t),T=normalize(bz(min(t+.01,1.))-bz(max(t-.01,0.))),E=normalize(uCam-p),S=normalize(cross(T,E));if(uBw.z>.5){vec4 q=uVP*vec4(p,1.);float w=max(uBw.x,q.w*uPx.x);p+=S*(aP.x*2.-1.)*w;vN=E;}else{float a=(aP.x*2.-1.)*1.57,r=mix(uBw.x,uBw.y,pow(t,.85))*(1.+.30*smoothstep(.012,.0,abs(fract(t*7.+.5)-.5)/7.));vec3 F=cross(S,T);vec3 n=S*sin(a)+F*cos(a);if(dot(F,E)<0.)n=S*sin(a)-F*cos(a);p+=n*r;vN=n;}vW=p;vU=vec2(aP.x,t);gl_Position=uVP*vec4(p,1.);}`;
const FRD=HEAD+ENV+SHD+GLD+`in vec3 vW,vN;in vec2 vU;out vec4 o;uniform vec4 uBw,uMr;void main(){if(uMr.x>.5&&vW.y<uMr.y)discard;vec3 V=normalize(uCam-vW),N=normalize(vN);if(uBw.z>.5){float x=vU.x*2.-1.,a=exp(-x*x*2.6);vec3 c=vec3(1.,.90,.70)*(.20+.55*uBw.w);o=vec4(c*uDim*a,a*.5);return;}
if(dot(N,V)<0.)N=-N;float t=vU.y,jn=abs(fract(t*7.+.5)-.5)/7.,g=smoothstep(.013,.010,jn)+step(t,.085)*step(.5,fract(t*60.))+smoothstep(.985,.990,t);vec3 S=vec3(2.);if(g>.5){gK=vec3(.05,.016,.003);o=vec4(keep(gold(N,V,vW,S,vec3(1.,.612,.176),.18,1.,1.))*uDim,1.);return;}
float n=texture(uNz,vec2(vU.x*.3,t*9.)).x;Sf s;s.alb=mix(vec3(.0075,.0055,.0045),vec3(.020,.0110,.0070),n);s.F0=vec3(.055);s.em=vec3(0.);s.N=N;s.ro=.10+.08*n;s.ao=1.;o=vec4(keep(lit(s,vW,S,1.))*uDim,1.);}`;
const VLN=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform vec3 uCam;out vec2 u;flat out vec4 c,k;void main(){u=aP;c=aF;k=aG;vec3 p=mix(aD.xyz,aE.xyz,aP.y),d=normalize(aE.xyz-aD.xyz+1e-5),s=normalize(cross(d,uCam-p)+1e-6);gl_Position=uVP*vec4(p+s*(aP.x*2.-1.)*mix(aD.w,aE.w,aP.y),1.);}`;
const FLN=HEAD+`in vec2 u;flat in vec4 c,k;out vec4 o;uniform sampler2D uNz;uniform float uT;void main(){float x=u.x*2.-1.,a=(exp(-x*x*k.x)-exp(-k.x))/(1.-exp(-k.x))*mix(1.,1.-u.y,k.y);if(k.z>.5){float n=texture(uNz,vec2(x*.31+.2,u.y*.7-uT*.05)).w*.6+texture(uNz,vec2(x*.83,u.y*1.9-uT*.11)).w*.4;a*=.45+1.2*smoothstep(.35,.70,n);}o=vec4(c.rgb*c.a*a,0.);}`;
const buf=(a,u,t)=>{const b=gl.createBuffer();t=t||gl.ARRAY_BUFFER;gl.bindBuffer(t,b);gl.bufferData(t,a,u||gl.STATIC_DRAW);return b};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});['aP','aN','aC','aD','aE','aF','aG'].forEach((n,i)=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const R1=(a,b)=>a+(b-a)*Math.random();
const V={f:[0,0,-1],r:[1,0,0],t:0,eye:[0,1.2,4],tgt:[0,1,0],fov:.86,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,bk:1,dim:1,exp:1.10,fade:1,bl:.080,rad:0,rc:[.5,.4],ca:0,vig:.42,sat:1.05,wv:[0,0,0,0],wt:[0,0,0],vp:null,rg:0,
pr:1,mi:1,fa:1,mg:0,ml:1,ms:1,st:1,pq:.15,sb:[0,.6,0,2.6],fg:.012};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0}));function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const mkK=()=>({on:false,M:M4.I(),bd:[0,0,.1,0],be:[.10,0,0,.2],t:2,g:0,dk:0,sd:0}),KO=[mkK(),mkK()];
const KW=Array.from({length:4},()=>({k:[0,0,0,0],q:[0,0,0,0]}));
const FL={on:true,x:0,y:0,z:0,rx:0,rz:0},IT={on:false,k:'xie',M:M4.I()},ROD={on:true,b:[[.4,.4,3.4],[.4,.8,2.8],[.36,1.1,2.2],[.3,1.15,1.6]],r:[.030,.0055]},LN={on:true,b:[[0,1,1.6],[0,.8,1],[0,.5,.5],[0,.4,0]],v:1};
const CR=[0,1].map(()=>({on:false,x:0,z:0,r:.4,h:1,k:0,br:0,sd:0,a:1})),WK=[0,0,0,0];
const NK=46,NS=43,DG={on:false,P:new Float32Array(NK*4),D:new Float32Array(NK*4),H:M4.I(),jaw:.3,g:0,eye:1,L:[],T:M4.I(),n:NS};
const RPL=[];function ripple(x,z,a){RPL.push({x,z,t:0,a});while(RPL.length>12)RPL.shift()}
const lensWet=v=>{if(calm.matches)return;V.wt=[Math.max(V.wt[0],v),Math.random()*40,0]};
const BM=[];
const beam=(a,b,w0,w1,c,i,k=4,fade=0,dust=0)=>{if(BM.length<24)BM.push([...a,w0,...b,w1,...c,i,k,fade,dust,0])};
let MK={plq:{c:[0,4.14,.3],w:1.86,h:.86},eye:{c:[.176,1.622,2.722],r:.071},throat:[0,1.35,2.32],piv:[0,1.335,2.37],jmax:.5,asp:1.15,pearl:[0,.388,0]};
const FLK=[[0,3.1,7.3],[1.7,3.5,7.9],[3.4,3.9,8.5],[5.1,4.2,9.1]],flick=(i,t)=>{const f=FLK[i&3];return .90+.05*Math.sin(t*f[1]*.6+f[0])+.04*Math.sin(t*f[2]*.5+f[0]*2.)};
const KEY0=V3.nz([-.42,.74,.62]);
const WX={k:0,s:0,r:0};
const boxQ=(x0,x1,y0,y1,z0,z1)=>{const P=[];for(const x of[x0,x1])for(const y of[y0,y1])for(const z of[z0,z1])P.push([x,y,z]);return P};
function fitSM(pts,ct,sn){const lm=M4.look(V3.add(ct,KEY0,20),ct),a=[99,99],b=[-99,-99];for(const p of pts){const q=M4.pt(lm,p);for(const i of[0,1]){a[i]=Math.min(a[i],q[i]);b[i]=Math.max(b[i],q[i])}}const o=orthoXY(1,1,4,40),f=[0,1].map(i=>{a[i]=Math.floor(a[i]/sn-.2)*sn;b[i]=Math.ceil(b[i]/sn+.2)*sn;return 2/(b[i]-a[i])});o[0]=f[0];o[5]=f[1];o[12]=-(a[0]+b[0])/2*f[0];o[13]=-(a[1]+b[1])/2*f[1];return M4.mul(o,lm)}
const ROC=[[-2.05,-.12,-11.0,.62,.4],[2.15,-.10,-10.9,.70,2.1],[-1.05,-.22,-11.25,.40,4.4],[1.25,-.20,-11.3,.36,1.2],[.15,-.26,-11.35,.34,3.3],[-3.0,-.05,-7.6,.80,5.1],[3.25,-.02,-6.6,.95,.9],[-3.9,-.10,-4.4,.85,2.7],[4.3,-.12,-3.6,.80,4.0]];
const SET=[['men',M4.chain(M4.T(0,HF,GZ),M4.S(GK))],['yaR',M4.T(0,0,GZ)],['yaL',M4.T(0,0,GZ)],['son',M4.chain(M4.T(-3.52,5.04,GZ-.38),M4.Y(-.54),M4.Z(-.06),M4.S(1.06))],...ROC.map(([x,y,z,s,a])=>['roc',M4.chain(M4.T(x,y,z),M4.Y(a),M4.S(s,s*.82,s))])];
const LAMPS=[[-1.66,3.15,0],[1.66,3.15,0]].map(p=>M4.pt(SET[0][1],p));

const NIN=24,IA=new Float32Array(NIN*16);
const finW=(x,y,z)=>z<-.95?clamp((-.95-z)/.95):Math.abs(x)>.15&&z>-.35?clamp((Math.hypot(x,y+.08)-.26)/.52):clamp((Math.abs(y)-.24)/.50);
function*packB(D,L){let nv=0,ni=0;for(const q of L){nv+=q.nv;ni+=q.ni}const B=new ArrayBuffer(nv*20),d=new DataView(B),I=new Uint32Array(ni),rg={};let v=0,k=0;for(const q of L){const s=new DataView(D.b,D.D0+q.vo,q.nv*12),x=new Uint16Array(D.b.slice(D.D0+q.io,D.D0+q.io+q.ni*2)),z=[0,1,2].map(i=>(q.bmax[i]-q.bmin[i])/65535),fn=q.name==='kfi',p=[0,0,0];rg[q.name]=[k,q.ni];
for(let i=0;i<q.nv;i++){const a=i*12,o=(v+i)*20;for(let j=0;j<3;j++){p[j]=q.bmin[j]+s.getUint16(a+j*2,true)*z[j];d.setFloat32(o+j*4,p[j],true)}for(let j=0;j<2;j++)d.setInt16(o+12+j*2,clamp(Math.round((s.getInt8(a+6+j)*256+s.getInt8(a+10+j))*32767/32512),-32767,32767),true);d.setUint8(o+16,s.getUint8(a+8));d.setUint8(o+17,s.getUint8(a+9));d.setUint8(o+18,BI[q.name]??15);d.setUint8(o+19,fn?Math.round(finW(...p)*255):0);if(i%6000===5999)yield}
for(let i=0;i<q.ni;i++)I[k++]=x[i]+v;v+=q.nv;yield}
const vb=buf(new Uint8Array(B)),mk=ib=>{const vo=gl.createVertexArray();gl.bindVertexArray(vo);gl.bindBuffer(gl.ARRAY_BUFFER,vb);for(const[l,n,t,m,o]of[[0,3,gl.FLOAT,false,0],[1,2,gl.SHORT,true,12],[2,4,gl.UNSIGNED_BYTE,true,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,m,20,o)}if(ib!=null){gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(let i=0;i<4;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,ib+i*16);gl.vertexAttribDivisor(3+i,1)}}return vo},v0=mk(null),eb=buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);const vi=mk(0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,eb);gl.bindVertexArray(null);return{v:v0,vi,rg}}

async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0],tell=()=>on&&on(clamp(.04+pg[0]*.60+pg[1]*.36)),d1=getZ('./liyu-v1',k=>{pg[0]=k;tell()});d1.catch(()=>0);let fin;
const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};
G.pbe=P(VBE('s',0),FBE('flat'));G.sbe=P(VBE('s',1),FS0);G.pko=P(VBE('k',0),FBE(''));G.sko=P(VBE('k',1),FS0);G.pdr=P(VBE('d',0),FBE(''));G.sdr=P(VBE('d',1),FS0);G.psk=P(VQ,FSK);G.pbg=P(VQ,FBG);G.pmn=P(VMN,FMN);G.pfl=P(VFL,FFLL);G.pwt=P(VWT,FWT);G.pcr=P(VCR,FCR);G.prd=P(VRD,FRD);G.pln=P(VLN,FLN);G.pp=P(VP,FP);G.pc=P(VQ,FCM);G.prl=P(VQ,FRL);const fn=P(VQ,FN),fev=P(VQ,FEV);gl.flush();
await new Promise(r=>setTimeout(r,0));await progW(L,k=>{pg[1]=k*.9;tell()});
{const D=await d1,H=D.H;G.ib=buf(IA.byteLength,gl.DYNAMIC_DRAW);Object.assign(MK,H.marks||{});fin=laterZ([[D],function*(){G.mf=yield*packB(D,H.full)}]);G.mf=G.ml=runZ(packB(D,H.lite));G.H=H}
gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
G.tx=relief(plaqCv('龙门'),768,356,2,gl.CLAMP_TO_EDGE,G.prl);
G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
const qb=buf(new Float32Array([0,0,1,0,0,1,1,1])),qv=(n,cap)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,qb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const b=buf(cap,gl.DYNAMIC_DRAW);for(let i=0;i<n;i++){gl.enableVertexAttribArray(3+i);gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,n*16,i*16);gl.vertexAttribDivisor(3+i,1)}gl.bindVertexArray(null);return[v,b]};[G.pv,G.pvb]=qv(4,PA.byteLength);[G.lv,G.lvb]=qv(4,24*64);
const gr=(K,N)=>{const p=new Float32Array((K+1)*(N+1)*2),I=new Uint16Array(K*N*6);let i=0;for(let b=0;b<=N;b++)for(let a=0;a<=K;a++){p[i++]=a/K;p[i++]=b/N}i=0;for(let b=0;b<N;b++)for(let a=0;a<K;a++){const q=b*(K+1)+a,w=q+K+1;I[i++]=q;I[i++]=q+1;I[i++]=w;I[i++]=q+1;I[i++]=w+1;I[i++]=w}const v=gl.createVertexArray(),vb=buf(p);gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buf(I,0,gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);return[v,I.length]};G.gf=gr(26,40);G.gc=gr(84,12);G.gr=gr(10,44);G.gl=gr(1,40);
for(const o of[fn,fev])gl.deleteProgram(o.p);pg.fill(1);await fin();on&&on(1);G.ok=true;return true}
async function longLoad(){try{const D=await getZ('./long-v1');G.dm=runZ(packB(D,D.H.lite));await D.more();ZU.w=(ZU.w||[]).concat([function*(){G.df=yield*packB(D,D.H.full)}])}catch(e){console.warn('金龙没有载到：'+e.message)}}
const mkT=(w,h,dep,mp)=>{const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:mp?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR}),f=fboT(t);let d=null;if(dep){d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d)}return{w,h,t,f,d}};
function skyT(W,H){const w=Math.max(2,Math.round(W/2)),h=Math.max(2,Math.round(H/2));if(G.bk&&G.bk.w===w&&G.bk.h===h)return;for(const o of[G.bk,G.rf])if(o){gl.deleteTexture(o.t);gl.deleteFramebuffer(o.f);o.d&&gl.deleteRenderbuffer(o.d)}G.bk=mkT(w,h,0,0);G.rf=mkT(Math.max(2,Math.round(W/2.6)),Math.max(2,Math.round(H/2.6)),1,1)}

let LQ=0,skT=0;const LQMIN=.65,SHK=[0,0],ST={dc:0,tri:0},RB=new Float32Array(48),KA=new Float32Array(16),KB=new Float32Array(16);
function draw(){resize();const d0=V.t-skT,dt=clamp(d0,0,.1);skT=V.t;{const e=dt>0?1-Math.exp(-dt*24):0;for(const i of[0,1])SHK[i]+=(V.sh[i]*1.05-SHK[i])*e}
const W=cv.width,Hh=cv.height,S=Math.sin,tame=v=>v>1?1+(v-1)*.5:v,am=tame(V.amb)*(1+.30*WX.s-.08*WX.r),ky=tame(V.key)*(1-.30*WX.r),kc=[2.35*ky*(1+.30*WX.s),1.98*ky*(1-.20*WX.s),1.50*ky*(1-.48*WX.s)],pr=M4.persp(V.fov,W/Hh,.08,120);pr[8]=-V.sx-SHK[0];pr[9]=-V.sy-SHK[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;
const lo=G.lite||G.scale<=LQMIN;LQ=dt<=0?+lo:clamp(LQ+(lo?dt:-dt)/.7);const li=LQ>.5,t=V.t,M=li?G.ml:G.mf,DM=li?G.dm:G.df||G.dm,X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],F=[-vm[2],-vm[6],-vm[10]],tf=Math.tan(V.fov/2),PJ=[tf*W/Hh,tf,V.sx+SHK[0],V.sy+SHK[1]];skyT(W,Hh);
const fi=clamp(V.bk,0,2.4)*(.96+.04*flick(3,t)),FC=[1*fi*.62,.62*fi*.62,.30*fi*.62],sb=V.sb,SM=fitSM(boxQ(sb[0]-sb[3],sb[0]+sb[3],Math.max(-.2,sb[1]-sb[3]),sb[1]+sb[3],sb[2]-sb[3],sb[2]+sb[3]),[sb[0],sb[1],sb[2]],.05);ST.dc=ST.tri=0;
const gc=[0,HF+1.34,GZ],md0=V3.sub(gc,V.eye),mdl=V3.len(md0),MD=V.mo?[...V3.nz(V.mo),V.mo[3]]:[...V3.nz(md0),Math.atan(1.40/mdl)*V.ms];
const LP=new Float32Array(16),LC=new Float32Array(12);LA.forEach((l,j)=>{if(l.i<=.005)return;LP.set([l.p[0],l.p[1],l.p[2],l.r],j*4);const z=l.i,k=(z>2?2+(z-2)*.30:z)*.50;LC.set([l.c[0]*k,l.c[1]*k,l.c[2]*k],j*3)});
let ni=0;const IS={},put=(n,m,g)=>{if(ni>=NIN)return;const o=ni*16;(IS[n]=IS[n]||[ni,0])[1]++;ni++;for(let r=0;r<3;r++)for(let c=0;c<4;c++)IA[o+r*4+c]=m[c*4+r];IA.set(g,o+12)},G0=[0,0,0,0];
for(const[n,m]of SET)put(n,m,G0);if(FL.on)put('pia',M4.chain(M4.T(FL.x,FL.y,FL.z),M4.X(FL.rx),M4.Z(FL.rz),M4.S(FL.s||1)),G0);if(IT.on)put(IT.k,IT.M,[0,0,.4,0]);const nA=ni;
if(DG.on&&DM){put('dhe',DG.H,[DG.g,0,0,0]);const p=MK.piv;put('dja',M4.chain(DG.H,M4.T(...p),M4.X(DG.jaw*MK.jmax*1.5),M4.T(-p[0],-p[1],-p[2])),[DG.g,0,0,0]);for(const m of DG.L)put('dle',m,[DG.g,0,.3,0]);put('dta',DG.T,[DG.g,0,.7,0])}
gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);gl.bufferSubData(gl.ARRAY_BUFFER,0,IA,0,ni*16);
RB.fill(0);RPL.forEach((r,i)=>RB.set([r.x,r.z,r.t,r.a],i*4));KW.forEach((k,i)=>{KA.set(k.k,i*4);KB.set(k.q,i*4)});
const nb=BM.length;if(nb){gl.bindBuffer(gl.ARRAY_BUFFER,G.lvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(BM.flat()));BM.length=0}
const com=(p,v,e=V.eye)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,e);u.uKey&&gl.uniform3fv(u.uKey,KEY0);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uFc&&gl.uniform3fv(u.uFc,FC);u.uAmb&&gl.uniform1f(u.uAmb,am);u.uWx&&gl.uniform4f(u.uWx,WX.s,WX.r,WX.r,0);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,t%900);u.uRg&&gl.uniform2f(u.uRg,Math.cos(V.rg||0),Math.sin(V.rg||0));u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);u.uMr&&gl.uniform4f(u.uMr,e===V.eye?0:1,.002,0,0);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uEv&&bindT(p,'uEv',4,G.ev);u.uTx&&bindT(p,'uTx',5,G.tx);
u.uPq&&gl.uniform4f(u.uPq,MK.plq.c[1],MK.plq.w,MK.plq.h,V.pq);u.uFg&&gl.uniform4f(u.uFg,9,V.fg,V.mi,V.fa);u.uEp&&gl.uniform4f(u.uEp,...MK.eye.c,DG.eye);u.uPr&&gl.uniform1f(u.uPr,V.pr);u.uMd&&gl.uniform4fv(u.uMd,MD);u.uMg&&gl.uniform1f(u.uMg,V.mg);return u};
const inst=(m,N)=>{gl.bindVertexArray(m.vi);gl.bindBuffer(gl.ARRAY_BUFFER,G.ib);for(const n of N){const r=m.rg[n],s=IS[n];if(!r||!s)continue;for(let i=0;i<4;i++)gl.vertexAttribPointer(3+i,4,gl.FLOAT,false,64,s[0]*64+i*16);const cu=n==='dle'&&gl.isEnabled(gl.CULL_FACE);if(cu)gl.disable(gl.CULL_FACE);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,s[1]);if(cu)gl.enable(gl.CULL_FACE);ST.dc++;ST.tri+=r[1]/3*s[1]}};
const FAR=['men','yaR','yaL','son','roc'],NEAR=['pia','xie','pxi'],DGN=['dhe','dja','dle','dta'];
const fish=(p,v,e,m)=>{for(const k of KO){if(!k.on)continue;const u=com(p,v,e);gl.uniformMatrix4fv(u.uM,false,k.M);gl.uniform4fv(u.uBd,k.bd);gl.uniform4fv(u.uBe,k.be);u.uG4&&gl.uniform4f(u.uG4,k.g,k.t,k.sd,k.dk);gl.bindVertexArray(m.v);for(const n of['kbo','kfi']){const r=m.rg[n];gl.drawElements(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4);ST.dc++;ST.tri+=r[1]/3}}};
const loong=(p,v,e,m)=>{if(!DG.on||!m)return;const u=com(p,v,e),r=m.rg.dse;gl.uniform4fv(u.uSp,DG.P);gl.uniform4fv(u.uSd,DG.D);u.uG4&&gl.uniform4f(u.uG4,DG.g,2,0,0);gl.bindVertexArray(m.v);gl.drawElementsInstanced(gl.TRIANGLES,r[1],gl.UNSIGNED_INT,r[0]*4,DG.n);ST.dc++;ST.tri+=r[1]/3*DG.n};
const solid=(v,e,m,dm,far)=>{com(G.pbe,v,e);inst(m,far?[...FAR,...NEAR]:NEAR);if(DG.on&&dm)inst(dm,DGN);fish(G.pko,v,e,m);loong(G.pdr,v,e,dm)};
const falls=(v,e)=>{const u=com(G.pfl,v,e);gl.bindVertexArray(G.gf[0]);for(const[x,w,h,sd,z,o]of[[0,1.66,HF-.06,.13,FZ,.42],[-3.05,.20,4.1,.71,GZ+.72,.30],[4.05,.16,3.3,.37,GZ+1.55,.26]]){gl.uniform4f(u.uWf,x,w,h,sd);gl.uniform2f(u.uWz,z,o);gl.drawElements(gl.TRIANGLES,G.gf[1],gl.UNSIGNED_SHORT,0);ST.dc++}};
const tube=(v,e)=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const dw=(b,w,g)=>{const u=com(G.prd,v,e);gl.uniform3fv(u.uBz,b.flat());gl.uniform4f(u.uBw,...w);gl.uniform2f(u.uPx,tf*2/Hh*.85*Math.max(1,Math.min(devicePixelRatio||1,G.maxd)*G.scale*.75),0);gl.bindVertexArray(g[0]);gl.drawElements(gl.TRIANGLES,g[1],gl.UNSIGNED_SHORT,0);ST.dc++};if(ROD.on){gl.disable(gl.BLEND);dw(ROD.b,[ROD.r[0],ROD.r[1],0,1],G.gr);gl.enable(gl.BLEND)}if(LN.on){gl.depthMask(false);dw(LN.b,[.0011,.0011,1,LN.v],G.gl);gl.depthMask(true)}gl.disable(gl.BLEND)};
const crown=(v,e)=>{for(const c of CR){if(!c.on||c.a<=.01)continue;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pcr,v,e);gl.uniform4f(u.uCr,c.x,c.z,c.r,c.h);gl.uniform4f(u.uCs,c.k,c.br,c.sd,c.a);gl.bindVertexArray(G.gc[0]);gl.drawElements(gl.TRIANGLES,G.gc[1],gl.UNSIGNED_SHORT,0);ST.dc++;gl.depthMask(true);gl.disable(gl.BLEND)}};
let pn=0;for(const k of PRD)for(const q of PT){if(q.k!==k||q.l<0||pn>=MAXP+4)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo)*(k===2?.50:1),fl=k===1?.45+2.6*Math.pow(Math.abs(S(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,q.pl||0],pn*16);pn++}
const glow=(p,s,c,i,pl=.2)=>{if(i>.01&&pn<MAXP+36){PA.set([...p,s,c[0]*i,c[1]*i,c[2]*i,.5,0,0,0,0,0,0,1,pl],pn*16);pn++}};for(const p of LAMPS)glow(p,.62,[1,.52,.18],fi*.42);if(FL.on&&V.pr>.05)glow(M4.pt(M4.chain(M4.T(FL.x,FL.y,FL.z),M4.X(FL.rx),M4.Z(FL.rz),M4.S(FL.s||1)),MK.pearl),.30,[1,.84,.56],V.pr*.40,.1);
if(pn){gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
const flat=(v,e)=>{if(!pn&&!nb)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);if(nb){com(G.pln,v,e);gl.bindVertexArray(G.lv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,nb);ST.dc++}if(pn){const u=com(G.pp,v,e);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++}gl.depthMask(true);gl.disable(gl.BLEND)};
const sky=fl=>{const u=com(G.psk,vp);gl.uniform3fv(u.uF,F);gl.uniform3fv(u.uR,X);gl.uniform3fv(u.uU,Y);gl.uniform4fv(u.uPj,PJ);gl.uniform1f(u.uFl,fl);gl.uniform1f(u.uK,1);gl.uniform1f(u.uSt,V.st);quad();ST.dc++},moon=(v,e,k)=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const u=com(G.pmn,v,e);gl.uniform1f(u.uDim,k);gl.uniform1f(u.uMl,V.ml);quad();gl.disable(gl.BLEND);ST.dc++};
gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.enable(gl.DEPTH_TEST);
if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);com(G.sbe,SM);inst(G.ml,V.sb[2]<-6?['men',...NEAR]:NEAR);if(DG.on&&G.dm)inst(G.dm,DGN);fish(G.sko,SM,V.eye,G.ml);loong(G.sdr,SM,V.eye,G.dm);gl.disable(gl.POLYGON_OFFSET_FILL)}
{const B=G.bk;gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(0)}
{const B=G.rf,vq=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]];gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);gl.viewport(0,0,B.w,B.h);sky(1);moon(vq,em,1);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);solid(vq,em,G.ml,G.dm,1);falls(vq,em);crown(vq,em);flat(vq,em);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.generateMipmap(gl.TEXTURE_2D)}
gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);solid(vp,V.eye,M,DM,1);gl.disable(gl.CULL_FACE);falls(vp);
{const u=com(G.pwt,vp);gl.uniform4f(u.uWr,60,0,Math.max(V.eye[2]+3,8),-60);gl.uniform2f(u.uRs,W,Hh);gl.uniform4fv(u.uRp,RB);gl.uniform4fv(u.uKo,KA);gl.uniform4fv(u.uKq,KB);gl.uniform4fv(u.uWk,WK);bindT(G.pwt,'uRf',3,G.rf.t);quad();ST.dc++}
{gl.depthRange(1,1);gl.depthMask(false);const p=G.pbg,u=p.u;gl.useProgram(p.p);bindT(p,'uS',0,G.bk.t);gl.uniform1f(u.uK,V.dim);quad();ST.dc++;moon(vp,V.eye,V.dim);gl.depthMask(true);gl.depthRange(0,1)}
tube(vp,V.eye);crown(vp,V.eye);flat(vp,V.eye);
resolveBloom(1.45,.88);
gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);
gl.uniform1f(c.uT,t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:.17*(1-Math.exp(-V.rad*5)));gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uFd,V.fade>.002?1:0);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,.012*Math.min(1,V.fade*4));gl.uniform1f(c.uRn,WX.r*(calm.matches?.4:1));gl.uniform4f(c.uWt,V.wt[0],V.wt[1],V.wt[2],0);{const a=V.wv[3];gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],a>.012?.012+(a-.012)*.35:a)}quad();gl.activeTexture(gl.TEXTURE0)}
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.5)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
let lo=.8,hi=120;for(let i=0;i<24;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);if(V.eye[1]<.12)V.eye[1]=.12;V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
/* HIT 是「叫了以后几秒才到最重的那一下」，画面照这个对；喇叭慢多少看 lag() */
class YSnd{
static HIT={ui:.004,swish:.1,cast:.40,plop:.004,nib:.004,bite:.006,snap:.004,burst:.005,stamp:.004,plunge:.006,early:.02,spit:.26,dragon:.005,roll:.002};
/* 宫商角徵羽，几倍 */
static F5=[1,9/8,5/4,3/2,5/3];
/* 每样东西多大声 */
static G={tk:.36,sh:.17,cs:.40,pl:.42,ni:.60,bi:.80,sn:.62,br:.74,pg:.60,sp:.72,ey:.50,cw:.34,gp:.46,hb:.62,dl:.62,nc:.46,xa:.62,wn:.44,sk:.26,lo:.72,fn:.40,sw:.42,cd:.55,rl:.26,wa:.058,ch:.030,fa:.070,pn:.050,ry:.055,rk:.24,fr:.035,bd:.03,dp:.05,th:.12};
/* 好几个版本并排：[几个, 每个几秒] */
static SL={tk:[4,.12],hb:[2,.42],cd:[2,.4],dl:[3,.9],ni:[5,.42],pl:[2,.8],rl:[4,.10],rk:[4,.06],fr:[3,1.1],bd:[3,1],dp:[4,.3]};
static AK=['wa','ch','fa','pn','ry'];
static WX=[[1,1,1,0,0],[.9,0,.9,1,0],[.6,0,.6,0,1]];
static SR={wa:24000,fa:24000,sh:32000,cs:32000,sw:24000,pn:24000,ry:32000,fr:24000,bd:32000,th:24000};
static SE={};
static NV={x:1,stop(){}};
constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.wn=0;this.qt=false;this.ak=0;this.md=0;this.qf=-9;this.cv=[];this.bg={};this.gu={};this.pj=3;this.xw=0;
this.q=['tk','cs','pl','ni','bi','sn','br','hb','ir','wa','fa','ch','ey','rl','rk','fr','cd','nc','pg','sp','gp','cw','sh','dl','wn','sk','sw','xa','lo','fn','pn','bd','ry','dp','th'].map(k=>({k}));this.fp=16.7;this.lf=0;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>{if(!this.c)this._new();this.warm()},40)}
/* 有空就先算一点：画完一格画面才做一小口（四毫秒以内），这一格还有空就再来一口，不跟画面抢；页面藏起来 rAF 不来，就用计时器。最先要用的排最前面 */
warm(){if(this.o.ctx||this.wq||!this._todo())return;this.wq=1;let t0=0,n=0;const ch=this.mc||(this.mc=new MessageChannel()),
go=()=>{clearTimeout(this.tm);cancelAnimationFrame(this.rf);this._bite();if(!this._todo()){this.wq=0;return}if(t0&&++n<3&&performance.now()-t0+5<this.fp)ch.port2.postMessage(0);else next()},
next=()=>{t0=n=0;this.tm=setTimeout(go,120);this.rf=requestAnimationFrame(t=>{clearTimeout(this.tm);const d=t-this.lf;this.lf=t;if(d>6&&d<40)this.fp+=(Math.min(d,16.7)-this.fp)*.2;t0=t;ch.port2.postMessage(0)})};ch.port1.onmessage=go;next()}
_todo(){return !!(this.q.length||this._d0()||this.B.ir&&!this.rv.z)}
_d0(){return this.c&&Object.keys(this.D)[0]}
_bite(){const k=this._d0();if(k){this.buf(k);return}if(this.B.ir&&!this.rv.z)return this._ir();
const t0=performance.now();let a=t0,mx=0;while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||YSnd.MK[j.k](YSnd.kit(YSnd.SE[j.k]||7,YSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;break}}}
/* 算好了没有 */
_has(k){return !!(this.o.ctx||this.B[k]||this.D[k])}
/* 还没算好：排到最前面去算；这一次用 _fb 简单的代替，不卡画面 */
_rd(...ks){let ok=true;for(const k of ks)if(!this._has(k)){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
/* 还没算好先顶着：一口沙沙的气过两个滤波器（浏览器自己算，不花时间）。[几秒, 多久到最大, 从几赫, 到几赫, 多窄, 多大] */
static FB={tk:[.03,.0006,1700,1300,2,1.6],sh:[.26,.08,2600,1600,.8,.9],cs:[.4,.2,500,2200,1,1.4],pl:[.2,.002,500,240,2,2.4],ni:[.05,.0008,900,600,2,2],bi:[.4,.003,320,90,1.2,3.4],sn:[.3,.001,700,260,2,2.6],br:[2.4,.004,1500,420,.5,3.6],pg:[1.2,.006,900,300,.6,2.8],sp:[.7,.02,1800,900,.7,2.4],ey:[.6,.01,900,420,3,1.6],cw:[.2,.01,600,400,2,1.6],gp:[.3,.03,240,140,2,2.4],hb:[.12,.004,110,70,1,3],nc:[.6,.001,700,680,7,2.4],cd:[.08,.001,700,420,1.2,2],xa:[3,.004,520,160,.5,3.8],wn:[2.2,.004,700,220,.5,3.6],dl:[.4,.002,220,120,.9,3],sk:[1.6,.02,5200,4200,1.2,.8],lo:[2,.2,300,180,1.4,3],fn:[1.4,.02,900,1100,3,1.4],sw:[1.6,.4,700,900,.7,1.2],rl:[.02,.0005,2400,1900,3,1.2]};
_fb(k,o){const p=YSnd.FB[k];if(!p)return YSnd.NV;const c=this.c,t=(o.t==null?this.t:o.t),r=o.r||1,D=p[0]/r,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),q=this._bq('bandpass',p[4],p[2]*r);if(!this.nb){const b=this.nb=c.createBuffer(1,12000,24000),d=b.getChannelData(0);for(let i=0;i<12000;i++)d[i]=Math.random()*2-1}
s.buffer=this.nb;s.loop=true;q.frequency.setValueAtTime(p[2]*r,t);q.frequency.exponentialRampToValueAtTime(p[3]*r,t+D);const g=(o.g==null?.5:o.g)*p[5];v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+p[1]);v.gain.setTargetAtTime(0,t+p[1],Math.max(.004,(D-p[1])/4.5));s.connect(q);q.connect(v);v.connect(f);f.connect(o.to||this.b.d);s.start(t,Math.random()*.4);s.stop(t+D*1.1+.05);const V=this._go([s],[s,q,v,f],t+D,k);V.f=f;V.v=v;V.s=s;return V}
/* 拿一段算好的（离线量的时候当场算完） */
buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:YSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];
if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||YSnd.MK[k](YSnd.kit(YSnd.SE[k]||7,sr));let r;do r=g.next();while(!r.done);d=r.value}
const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
_init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;
for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}
const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;
this.gt=G(1);const tr=G(.8);m.connect(cp);cp.connect(lm);lm.connect(tr);tr.connect(this.gt);
this.gt.connect(sh);sh.connect(c.destination);
this.hm=G(this.on?1:0);this.hm.connect(lm);
this.xm=G(this.on?1:0);this.xm.connect(sh);
this.ag=G(0);this.ag.connect(m);
this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();if(this._has('ir'))this._ir();this.warm()}
_ir(){const v=this.rv;if(v&&!v.z&&this._has('ir')){v.z=1;try{v.buffer=this.buf('ir')}catch(e){}}}
/* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下；P 盘子上左到右七个地方（钱落在那里） */
static BK='dwhe';
_bus(){const c=this.c,b={n:0};for(const k of YSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.ns=[...YSnd.BK].map(k=>b[k]);const q=c.createGain();q.gain.value=.11;q.connect(b.w);b.ns.push(q);b.P=[-.66,-.44,-.22,0,.22,.44,.66].map(p=>{const n=c.createStereoPanner?c.createStereoPanner():c.createGain();if(n.pan)n.pan.value=p;n.connect(b.h);n.connect(q);b.ns.push(n);return n});return this.b=b}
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
start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;this._ck();if(!this.c||this.c.state==='closed')this._new();const c=this.c;if(!c)return;if(!this.hid&&c.state!=='running'){c.resume().catch(()=>{});if(!this.tk)this.tk=setTimeout(()=>{this.tk=0;if(this.c===c&&c.state!=='running')this.wake(500)},700)}
if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}if(this.want&&!this.as)this._am()}
/* 光是开一个 AudioContext。电脑上页面里的第一个要卡一两百毫秒，所以载入的时候就先开好（还没有人碰，不会出声），第一次碰屏幕只要放行 */
_ctx(){try{const X=window.AudioContext||window.webkitAudioContext;return X?new X({latencyHint:'interactive'}):null}catch(e){return null}}
/* 开新的，或者旧的死了换一个（n 是已经在跑的那一个）：算好的东西全部照用，不用重算 */
_new(n){const c=n||this._ctx(),o=this.c;if(!c)return;for(const v of this.V)v.x=1e-9;this.V.clear();this.as=null;this.gp={};this.cl=this.ax0=false;this.qf=-9;this.cv=[];this.md=0;this.nb=null;this.lz=null;const b=this.B.ir;if(b){delete this.B.ir;this.D.ir=[b.getChannelData(0),b.getChannelData(1)]}this._init(c);if(o&&o.state!=='closed')o.close().catch(()=>{});
if(!this.se){this.se=1;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}}}
set(on){this.on=!!on;clearTimeout(this.ta);if(on){if(this.c||this.kick>0){this.start();this._aw(6)}const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this._am()}}
else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().then(()=>{if(this.on)this.start()}).catch(()=>{})},300)}}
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
/* 放一段：g 多大、r 快慢、w 回音、p 左右、pp 左右会动 [从哪里, 第几秒, 到哪里…]、f 低通、i 第几个版本、o 跳过几秒、e 最多响几秒 */
play(k,o={}){if(!this._rd(k))return this._fb(k,o);const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=YSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
x.connect(v);v.gain.value=(o.g==null?.5:o.g)/(1+(o.p&&s.buffer.numberOfChannels>1?.48*Math.abs(o.p):0));
v.connect(f);x=f;if((o.p||o.pp)&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.pp;p.pan.value=P?P[0]:o.p;if(P){p.pan.setValueAtTime(P[0],t);for(let i=1;i<P.length;i+=2)p.pan.linearRampToValueAtTime(P[i+1],t+P[i])}x.connect(p);x=p;ns.push(p)}
x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
if(o.e&&o.e<end){end=o.e;f.gain.setTargetAtTime(0,t+end*.45,end*.13)}s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
_k(x){x=+x||0;return x<0?0:x>1?1:x}
_r(a,b){return a+Math.random()*(b-a)}
/* 底：夜里的水潭、很细的虫声、远远的瀑布。只是滑到新的大小，不重开，每一格都叫也可以。_am：几秒滑过去、隔多久才开始、z 先全部静下来 */
amb(v=0){v=this._k(v);if(this.want&&this.as&&!this.ax0&&!this.qt&&!this.xd&&Math.abs(v-this.ak)<.02)return;this.ak=v;this.want=true;if(this._big())this._am(.6)}
_am(d=.5,w=0,z=0){clearTimeout(this.tw);if(!this.want||this.qt||!this.live())return;const c=this.c,G=YSnd.G,k=this.ak,m=this.md,W=YSnd.WX[this.xw],K=YSnd.AK,N=K.filter((n,i)=>W[i]);
if(!this._rd(...N)){this.tw=setTimeout(()=>this._am(d),150);return}const t=this.t;this.xd=0;if(!this.as){this.as=[];this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t)}
K.forEach((n,i)=>{if(!W[i]||this.as.some(a=>a[2]===i))return;const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(n);s.loop=true;q.gain.value=0;s.connect(q);q.connect(this.ag);s.start(t,Math.random()*s.buffer.duration*.8);this.as.push([s,q,i])});
const g=[G.wa*(.75+.25*k),G.ch*(m?.2:1),G.fa*k*k*(m?.3:1)+G.fa*.10,G.pn*(.7+.3*k),G.ry*(.8+.2*k)];if(this.ax0){this.ax0=false;this.ag.gain.cancelScheduledValues(t);this.ag.gain.setValueAtTime(1,t+w)}this.as.forEach(([s,q,i])=>{const p=q.gain;p.cancelScheduledValues(t);if(z)p.setTargetAtTime(0,t,z);p.setTargetAtTime(g[i]*W[i],t+w,i&&i<3&&m?.08:d)});if(!this.te&&!this.o.ctx)this._et()}
wx(k=0){k=this._i(k,0,2);if(k===this.xw)return;this.xw=k;this.xd=1;if(!this.ax0)this._am(.5)}
_et(){this.te=setTimeout(()=>{this.te=0;if(!this.want||!this.as)return;this._e1();this._et()},1e3*[this._r(5,13),this._r(4,11),.3+2.4*Math.random()**2][this.xw])}
_e1(t){const x=this.xw,k=['fr','bd','dp'][x];if(this.qt||this.ax0||this.md||this.xd||!this.live()||!this._rd(k))return;const v=this.play(k,{t,g:YSnd.G[k]*this._r(.5,1)*(.6+.4*this.ak),r:this._r(.88,1.12),p:this._r(-.7,.7),w:[.5,.4,.2][x],f:[1800,6500,0][x],to:this.ag});v.S='a';return v}
thunder(){if(this.qt||this.ax0||!this.live()||this._gap('th',3)||!this._rd('th'))return;this.play('th',{g:YSnd.G.th*this._r(.7,1),r:this._r(.86,1.08),p:this._r(-.4,.4),w:.25}).S='a'}
reel(v=0){v=this._k(v);if(!this._rd('rk')||this._no('rk',.33))return;const t=this.t,f=13+30*v;for(let i=0,u=0;u<.34;i++,u+=this._r(.88,1.12)/f)this._p('rk',YSnd.G.rk*(.6+.4*v)*this._r(.7,1)*Math.min(1,.5+i/3),'t',{t:t+u,r:(.92+.2*v)*this._r(.97,1.03),w:.04})}
/* 换一种底：几秒滑过去、隔多久才开始 */
_md(m,d=.5,w=0){if(this.md===m&&!this.ax0)return;this.md=m;this._am(d,w)}
/* 底先静下来：循环照跑，只是没有声音 */
_ax(d=.05){const t=this.t;if(this.as)for(const[,q]of this.as){q.gain.cancelScheduledValues(t);q.gain.setTargetAtTime(0,t,d/5);q.gain.setValueAtTime(0,t+d)}this.ax0=true}
/* 把某几类还在响的收掉；没写就是全部 */
_off(S,d){for(const v of[...this.V])if(!S||S.includes(v.S))v.stop(d)}
/* 能不能出声。正在静的话，下一个声音来了就打开；刚叫醒、声音还没真的开也先排着 */
_big(){this._ck();const q=this.qt;this.qt=false;if(!this.live(1))return false;if(this.cl)this._gate(.12);if(q&&this.want&&this.ax0)this._am(1.2);else if(this.xd&&this.want&&!this.ax0)this._am(.5);return true}
/* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多六样，不卡画面；切到后台就等着 */
_song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<6){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>5?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
/* 说自己在跑、时间却不走：换一个 */
_ck(){const c=this.c,p=performance.now(),l=this.cq;if(!c||this.o.ctx)return;if(c.state==='running'&&l&&l[0]===c&&c.currentTime===l[2]){if(p-l[1]>400){this.cq=null;this.wake()}}else this.cq=[c,p,c.currentTime]}
_i(x,a,b){x=Math.round(+x||0);return x<a?a:x>b?b:x}
_p(k,g,S,o){const v=this.play(k,Object.assign({g,to:this.b.h,w:.08},o));v.S=S;return v}
/* 好几样一起按谱子放：[[第几秒, 哪一样, 多大, 其他]…] */
_pu(L,S='s',a=1){const id=this.wn,t=this.t,B=YSnd.G;this._song(L.map(([d,k,g,o])=>[d,()=>this._p(k,B[k]*g*a,S,Object.assign({t:t+d,w:.14},o))]),t,()=>this.wn===id)}
_n(){return this.o.ctx?this.t:this.c.currentTime}
/* 按钮、换画面 */
ui(){if(this._no('ui',.03))return;this._p('tk',YSnd.G.tk,'t',{r:this._r(.96,1.04),w:.05})}
swish(){if(this._no('si',.05))return;this.wn++;this._off('xpdcvf',.4);this._p('sh',YSnd.G.sh,'t',{r:this._r(.96,1.05),w:.08})}
/* 甩竿：竿子「咻——」，线轮喀啦啦放线。plop 浮漂落水 */
cast(){if(this._no('ca',.2))return;this.gp.rk=this.t+.8;this._p('cs',YSnd.G.cs,'t',{w:.08})}
plop(){if(this._no('pl',.1))return;this._p('pl',YSnd.G.pl*this._r(.9,1.05),'t',{r:this._r(.94,1.05),w:.14})}
/* 鱼来碰一下：竹子「笃」加一颗水泡。真的假的叫同一个，听不出来 */
nib(){if(this._no('ni',.05))return;this._p('ni',YSnd.G.ni*this._r(.94,1.04),'t',{r:this._r(.97,1.03),w:.12})}
/* 整个沉下去：「咕咚！」一大口，竿梢跟着吱一声 */
bite(){if(!this._big()||this._gap('bi',.3))return;this._p('bi',YSnd.G.bi,'b',{to:this.b.e,w:.10})}
heart(v=0){if(this._no('hb',.12))return;v=this._k(v);this._p('hb',YSnd.G.hb*(.22+.60*v),'t',{r:.90+.14*v,w:.05})}
/* 一提：线绷断一样「嘣！」。k 1 提早了，轻一点 */
snap(k=0){if(!this._big()||this._gap('sn',.2))return;this._p('sn',YSnd.G.sn*(k?.62:1),'b',{r:k?1.12:.96,to:this.b.e,w:k?.10:.02})}
/* 破水而出。t 0–3 鱼有多大 */
burst(t=1){if(!this._big()||this._gap('br',.3))return;t=this._k(t/3);this.wn++;this._md(0,1.6);const e=this.b.e;this._p('br',YSnd.G.br*(.62+.38*t),'v',{t:this._n(),r:1.16-.20*t,to:e,w:.14});this._p('dl',YSnd.G.dl*(.7+.3*t),'v',{t:this._n(),i:t>.5?2:1,r:1.05-.15*t,to:e,w:.12})}
/* 秤上的数字往上跑 */
roll(x=0){if(this._no('rl',.016))return;x=this._k(x);this._p('rl',YSnd.G.rl*(.55+.45*x),'t',{r:(.86+.42*x)*this._r(.99,1.01),w:.05})}
/* 盖章：铜的闷一声、银的一口钟、金的锣加钟、龙鲤最大 */
stamp(t=0){if(!this._big()||this._gap('st',.3))return;t=this._i(t,0,3);const e=this.b.e;this._pu([[[0,'cd',1.1,{r:.8}],[.002,'dl',.5,{i:1}]],[[0,'cd',1,{r:.9}],[0,'nc',.95,{w:.24}],[.11,'nc',.6,{r:1.5,w:.26}]],[[0,'wn',.95,{to:e,w:.2}],[.004,'nc',.7,{r:1}],[.10,'nc',.7,{r:1.5}],[.20,'nc',.6,{r:2}],[.02,'sk',.9]],[[0,'xa',.92,{to:e,w:.16}],[.02,'sk',1.1],[.10,'nc',.7,{r:1.5}],[.20,'nc',.7,{r:2}],[.32,'nc',.7,{r:2.52}]]][t],'x')}
/* 掉回水里 */
plunge(v=.5){if(this._no('pg',.2))return;v=this._k(v);this._p('pg',YSnd.G.pg*(.5+.5*v),'v',{r:1.18-.26*v,to:this.b.e,w:.14})}
/* 提早了：唢呐「哇——呜」往下滑，草鞋啪嗒一声。k 1 是螃蟹：喀喀 */
early(k=0){if(!this._big()||this._gap('ey',.4))return;const L=[[0,'ey',1,{w:.12}],[.02,'cd',.6,{r:.72}],[.52,'pl',.55,{r:1.3}],[.80,'pl',.4,{r:1.5}]];if(k)L.push([.95,'cd',.7,{r:1.7}],[1.07,'cd',.6,{r:1.85}],[1.45,'cd',.55,{r:1.75}],[1.55,'cd',.5,{r:1.9}]);this._pu(L,'f')}
gulp(){if(this._no('gp',.3))return;this._p('gp',YSnd.G.gp,'f',{w:.12})}
chew(){if(this._no('cw',.3))return;this._p('cw',YSnd.G.cw,'f',{w:.06})}
/* 「噗——」一口水喷过来，「啪」打在脸上。HIT.spit 是嘴巴一开的那一下 */
spit(){if(!this._big()||this._gap('sp',.5))return;this._p('sp',YSnd.G.sp,'f',{t:this._n(),to:this.b.e,w:.06})}
/* 大鱼贴着水面冲过去，鼓越打越密 */
swim(){if(!this._big()||this._gap('sw',1))return;this._md(0,.4);const L=[[0,'sw',1,{to:this.b.d,w:.1}]],D=[.02,.42,.78,1.08,1.33,1.53,1.69,1.82,1.93,2.0];D.forEach((t,i)=>L.push([t,'dl',.30+.055*i,{i:1,r:.94+.022*i,w:.1}]));this._pu(L,'v')}
/* 跃过龙门：最大的一下。大锣大鼓、一声龙吟、唢呐报喜、金鳞落下来 */
dragon(){if(!this._big()||this._gap('dr',1.5))return;this.wn++;const e=this.b.e,t=this.t,q=this.rg.gain;this.qf=t+1.5;q.cancelScheduledValues(t);q.setValueAtTime(1,t);this._pu([[0,'xa',1,{to:e,w:.16}],[.004,'br',.42,{r:.72,to:e}],[.40,'lo',.80,{to:e,w:.20}],[.03,'sk',1.1,{w:.2}],[1.3,'sk',.9,{r:.9}],[2.55,'dl',.8,{i:0}],[2.72,'dl',.7,{i:1}],[2.88,'dl',.85,{i:2}],[2.95,'fn',1,{to:this.b.d,w:.22}],[2.96,'wn',.62,{to:e,w:.2}],[3.55,'dl',.6,{i:1}],[4.15,'dl',.7,{i:2}],[4.45,'dl',.8,{i:0}],[4.46,'wn',.5,{r:1.12,to:e,w:.2}],[4.5,'sk',.9]],'x')}
/* 所有还在响的长音收掉（底不管） */
rest(){this._ck();this.wn++;this._off('',.06);this._md(0,.5)}
halt(){this._halt()}
_halt(){this._sz();this.want=false;const c=this.c;if(!c)return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.042)};for(const k of YSnd.BK)F(b[k].gain);F(this.rg.gain);for(const[s,q]of this.as||[]){F(q.gain);s.onended=()=>q.disconnect();try{s.stop(t+.06)}catch(e){}}this.as=null;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
_sz(){this.wn++;this.md=0;clearTimeout(this.tw)}
/* 全静：底、回音，.045 秒全部收到零，直到下一个声音 */
hush(){this._sz();if(this.qt)return;const t=this.c?this.t:0;if(this.c&&t<this.qf){if(this.as)this._ax();return}
this.qt=true;if(!this.live())return;const b=this.b,F=(p,v)=>{p.cancelScheduledValues(t);p.setValueAtTime(v,t);p.linearRampToValueAtTime(0,t+.045)};F(this.gt.gain,1);for(const k of YSnd.BK)F(b[k].gain,1);F(this.rg.gain,1);this._ax();this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.05);if(!b.n)for(const n of b.ns)n.disconnect();this._bus()}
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
yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}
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
ev=function*(K,ch,fd,q,f){const[N,L]=YSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){const a=round(s*L*SR),e=min(d[0].length,round((s+1)*L*SR));yield*f(d.map(c=>c.subarray(a,e)),.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
/* 重：几十公斤坐下去，低频很快就停。r 高低，T 多短 */
const thud=(d,t,g,r=1,T=.1,p=0)=>{for(const[f,a,s]of[[84,.7,1.5],[127,1,1.3],[186,1.1,1.15],[263,1.1,1],[371,1,.85],[524,.8,.65],[741,.5,.5]])mode(d,t,f*r*U(.97,1.03),g*a,T*s,{gl:.3,gt:.012,a:.0009,p})},
/* 折线：[[第几秒, 多少]…] 变成跟着时间走的数 */
seg=L=>{let i=0;const n=L.length-1;return t=>{if(t<=L[0][0])return L[0][1];if(t>=L[n][0])return L[n][1];if(t<L[i][0])i=0;while(t>=L[i+1][0])i++;const a=L[i],b=L[i+1];return a[1]+(b[1]-a[1])*(t-a[0])/(b[0]-a[0])}},
/* 真的声带：上下两片肉左右各一，被气吹得一开一合，边开边乱。f 几赫、Q 右边那片多紧、ps 多用力、a 大小；F=[[共振在哪里, 多宽]…] 从喉咙到嘴一节一节串起来 */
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
/* 很大的地方：声音在八条长短不同的路上来回撞，高音先被吃掉。rt 几秒散完，dm 高音吃掉多少 */
hall=function*(s,sec,rt,dm=.24){const n=sec*SR|0,o=buf(sec,2),X=[1103,1361,1699,2039,2503,3001,3571,4177].map(v=>v*SR/32000|0),B=X.map(v=>new Float32Array(v)),p=new Int32Array(8),z=new Float32Array(8),w=new Float32Array(8),g=X.map(v=>pow(10,-3*v/SR/rt)),A=[[113,.6],[241,.6],[373,.58],[557,.56]].map(([v,q])=>({b:new Float32Array(v*SR/32000|0),i:0,q})),[L,Q]=o,m=s.length;
for(let i=0;i<n;i++){let x=i<m?s[i]:0;for(let k=0;k<4;k++){const a=A[k],b=a.b,v=b[a.i],y=v-a.q*x;b[a.i]=x+a.q*y;if(++a.i>=b.length)a.i=0;x=y}let S=0;for(let k=0;k<8;k++){z[k]+=(B[k][p[k]]-z[k])*(1-dm);S+=w[k]=z[k]*g[k]}S*=.25;x*=.35;for(let k=0;k<8;k++){B[k][p[k]]=w[k]-S+x;if(++p[k]>=X[k])p[k]=0}
L[i]=w[0]-w[2]+w[4]-w[6];Q[i]=w[1]-w[3]+w[5]-w[7];if((i&511)===511)yield}return o},
/* 把 s 加进 d：从第 t 秒开始，左右各多大 */
add=function*(d,s,t,l,r=l){const i0=t*SR|0;for(const h of[0,1]){const D=d[h],S=s[0].length?s[h]||s[0]:s,g=h?r:l,n=min(S.length,D.length-i0);for(let i=0;i<n;i++)D[i0+i]+=S[i]*g;yield}};
return{SR,rn,U,buf,flt,mode,bank,burst,nw,skin,stick,sub,lvl,lim,end,cut,ev,thud,seg,roam,hall,add,fold}}
/* 收尾：压厚一点，往前看的限幅，最后慢慢收干净 */
static*fin(k,d,fd,q=1.15,th=.62){yield*k.lvl(d,0,d[0].length,0,1,q);yield*k.lim(d,th,.16);return yield*k.end(d,fd)}
/* 收尾：加很大的回音，再压好 */
static*dian(k,d,wet,rt,fd,q=1.6,th=.56){const n=d[0].length,m=new Float32Array(n);for(let i=0;i<n;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,n/k.SR,rt,.32),0,wet);return yield*YSnd.fin(k,d,fd,q,th)}
/* 水不是一整片沙沙声，是很多很多颗大大小小的水珠、气泡各响各的。给噪声乘上这个就变成一粒一粒：f 几赫（高的粒子小、散得快），l 同时有几颗（越少越碎，没写就是整片） */
static li(k,f,l){if(!l)return()=>1;const n=Math.max(.0015,8/f)*k.SR,r=Math.exp(-1/n),g=1/Math.sqrt(l*2.1+l*l*3.3);let E=0,c=0;return()=>{E*=r;if(--c<0){E+=g*Math.pow(k.U(.004,1),-.45);c=-Math.log(k.U(1e-4,1))*n/l}return E}}
/* 风：几股气流，各自忽大忽小、忽高忽低 */
static*kong(k,sec,B,bu=.5,sp=()=>1){const{pow,exp,sqrt}=Math,SR=k.SR,H=SR/1000|0,d=k.buf(sec,2);for(const c of d)for(const[F,q,g,fw,gu,l]of B){const X=k.flt(),N=YSnd.li(k,F,l),r=k.roam(.7),b=k.roam(gu),cm=.62*sqrt(SR/2/(1.57*F/q));let a=0,A=0;for(let i=0;i<c.length;i++){if(i%H===0){const s=sp(i/SR),w=r();X.set(Math.max(30,F*s*exp(fw*w)),q);A=g*cm*pow(s,2.2)*exp(.63*w+bu*b())}a+=(A-a)*.02;c[i]+=X.bp(k.rn()*N())*a;if((i&1023)===1023)yield}}return d}
/* 一口气、一阵风：噪声过几条共振。B=[[从几赫, 到几赫, 多窄, 多大, 粒子]…]，e(x) 大小，p 左右 */
static*feng(k,d,t,T,B,e,p=0){const SR=k.SR,n=Math.min(T*SR|0,d[0].length-(t*SR|0)),i0=t*SR|0,A=d[0],C=d[1];for(const[f0,f1,q,g,l]of B){const F=k.flt(),N=YSnd.li(k,f0,l),cm=.62*Math.sqrt(SR/2/(1.57*Math.sqrt(f0*f1)/q)),gl=g*cm*Math.min(1,1-p),gr=g*cm*Math.min(1,1+p);let a=0,z=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;F.set(f0*Math.pow(f1/f0,x),q);a=e(x)}z+=(a-z)*.03;const y=F.bp(k.rn()*N())*z;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr;if((i&4095)===4095)yield}yield}}
/* 首尾接成一圈，听不到接口，左右一样大：只留 D 秒 */
static*quan(k,d,D){const SR=k.SR,X=d[0].length-(D*SR|0),N=D*SR|0;for(const c of d){for(let i=0,n=c.length;i<X;i++){const g=Math.sqrt(i/X);c[i]*=g;c[n-1-i]*=g}yield}const o=d.map(c=>{const r=c.slice(0,N);for(let i=N;i<c.length;i++)r[i-N]+=c[i];return r}),E=[];yield;for(const c of o){let s=1e-9;for(let i=0;i<N;i++){s+=c[i]*c[i];if((i&16383)===16383)yield}E.push(Math.sqrt(s))}for(const h of[0,1]){const g=Math.min(...E)/E[h],c=o[h];for(let i=0;i<N;i++){c[i]*=g;if((i&16383)===16383)yield}}return yield*k.lvl(o,0,N,0,.9,1.2)}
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
static*zh(k,d,t,f,L=1,g=1,bt=1){const T0=2.15*Math.pow(220/f,.5)*L,M=[],w=1.05*Math.pow(f/220,.35)*bt;for(const[r,a,T]of YSnd.PT){const h=f*r,z=g*a*(r>2.2?.72:1)*(r>1.5?Math.pow(f/220,.42):1)*Math.exp(-h*h/6.2e7)*k.U(.96,1.04),q=w*(r<1.5?1:k.U(1.4,3)),s=.00015+.0004/r;M.push([h-q/2,z,T0*T,s,-.34,0,0],[h+q/2,z*.62*Math.pow(220/f,.35),T0*T*.96,s,.34,0,0])}yield*k.bank(d,t,M,.007,.03)}
static ke(k,d,t,g,p=0){const U=k.U;k.nw(d,t,.00012,.5*g,{p});k.burst(d,t,.004,2600,1500,.8,.5*g,{a:.0002,p});for(const[f,a,T]of[[560,.5,.022],[1150,1,.015],[1720,.8,.012],[2650,.5,.008],[4100,.2,.005]])k.mode(d,t,f*U(.96,1.04),a*g*.5,T,{a:.0002,p})}
/* 一颗水泡 */
static pao(k,d,t,f,g,T,p=0){k.mode(d,t,f,g,T,{gl:-.35,gt:T*.35,a:.0012,p})}
/* 一阵水珠落下来 */
static*zhu(k,d,t,T,n,g,z=.5){const U=k.U,{pow}=Math;for(let i=0;i<n;i++){const x=(i+U(0,1))/n,v=t+T*pow(x,1.5)+U(0,.02),a=g*(1-.85*x)*(.12+pow(U(0,1),2.4)),p=U(-.9,.9);if(i%3)k.burst(d,v,U(.003,.016),U(1500,7600)*(1.2-.5*z),1500,.8,a,{a:.0005,p});else YSnd.pao(k,d,v,U(420,2800)*(1.25-.6*z),.8*a,U(.01,.035),p);if(i%10===9)yield}}
/* 唢呐：哨片一开一合，把气一口一口放进锥形的木管，铜碗再把它放出来。L=[[第几秒, 几秒, 几赫, 从几赫滑上来, 多用力, 花舌多深]…] */
static*suo(k,T,L,q=1,bd=.022){const SR=k.SR,{min,max,sin,exp}=Math,N=1023,n=T*SR|0,o=new Float32Array(n),A=new Float32Array(N+1),B=new Float32Array(N+1),w=k.roam(8),w2=k.roam(30),rd=(D,p)=>{const j=p|0,z=p-j;return D[j&N]*(1-z)+D[(j+1)&N]*z},Q=[[720,1.5,1.5],[1080,2,.35],[1750,3,.3],[2650,2.4,2.1],[3700,2.6,2],[5700,2,1.2]].map(([w,q,g])=>{const x=k.flt();x.set(min(w,SR*.42),q);return[x,g]}),H=k.flt();H.set(520,.7);let p=0,z1=0,F=L[0][2],E=0,e=0,j=0,vp=0,fp=0,nz=0;
for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR;while(j<L.length-1&&t>=L[j+1][0])j++;const[t0,D,f,g=f,a=1,fl=0]=L[j],u=t-t0,V=min(1,max(0,u-.14)/.14);vp+=6.28318*(5.6+.5*w())*32/SR;fp+=6.28318*23*32/SR;F=q*(f+(g-f)*exp(-u/bd))*(1+.019*V*sin(vp)+.006*w()+.003*w2()-.03*max(0,1-(D-u)/.05)*(u<D?1:0));E=a*(u<0?0:u>D?max(0,1-(u-D)/.05)*.7:min(1,.7+u/.02))*(1+.3*exp(-u/.03))*(1-fl*min(1,max(0,u-.3)/.2)*(.5+.5*sin(fp)));nz=u<.02?.22:.075;if((i&2047)===2016)yield}
e+=(E-e)*.005;const M=SR/F-1.5,br=e*(.62+nz*k.rn()),x=rd(A,p-M*.8+4096);z1+=(x-z1)*.72;const tp=-.95*z1,out=tp-rd(B,p-M*.2+4096),pd=br-out,r=max(-1,min(1,.7+.3*pd));B[p]=tp;A[p]=br-pd*r-tp;p=(p+1)&N;const y=H.hp(out)+k.rn()*.03*e;let z=y*.2;for(const[q,g]of Q)z+=q.bp(y)*g;o[i]=z}return o}
static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round,abs}=Math;return{
*ir(k){const sr=k.SR,T=1.5,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3600/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0,E=0;for(let i=0;i<n;i++){const t=i/sr,x=k.rn();b+=(x-b)*q;a+=(b-a)*p;c[i]=(b-a)*exp(-t*3.6)*(1-exp(-t/.06))*.3;if((i&4095)===0)yield}
for(const[t,g]of h?[[.0131,.7],[.0237,.4],[.0391,.35],[.231,.3],[.347,.2]]:[[.0113,.7],[.0271,.4],[.0427,.3],[.207,.32],[.381,.18]]){const i0=t*sr|0,w=sr*(t>.1?.006:.001);let y=0;for(let i=0;i<w*6;i++){y+=(k.rn()-y)*(t>.1?.2:.5);c[i0+i]+=y*exp(-i/w)*2*g}}for(let i=0,m=sr*.5|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);yield;for(let i=0;i<n;i++)c[i]*=E}return d},
*wa(k){const U=k.U,D=8.3,d=yield*YSnd.kong(k,9,[[260,1,1,.2,.6],[620,1.4,.5,.25,.5,5],[1400,1.5,.2,.3,.6,3],[2700,1.2,.06,.3,.8,1.2]],.6);for(let i=0;i<110;i++){YSnd.pao(k,d,U(0,8.9),U(360,2300),3*pow(U(0,1),2),U(.02,.06),U(-.8,.8));if(i%10===9)yield}return yield*YSnd.quan(k,d,D)},
*xa(k){const U=k.U,SR=k.SR,d=k.buf(5.2,2),e=k.buf(1.6,2),M=[];yield*YSnd.gu(k,e,.001,55,.1,1.3,1.2);k.thud(e,.001,2,.95,.22);for(const[u,w,a]of[[0,.0008,2],[.0013,.0005,1.5],[.0036,.0014,1.7],[.0074,.0021,1.4]])k.nw(e,.001+u,w,a);for(const p of[-.35,.35]){k.burst(e,.001,.05,3600,1800,.55,2.4,{a:.0002,p});k.burst(e,.001,.2,1250,600,.55,4,{a:.0005,p})}yield*k.lvl(e,0,e[0].length,.4*SR|0,.95,2.6);yield*k.end(e,1);
for(const[f,a,T,w]of[[65.4,.7,3.6,.29],[98,.95,3.5,.41],[130.8,1.2,3.4,.5],[196,1.35,3.2,.62],[261.6,1.45,3,.74],[392,1.3,2.7,.95],[523.3,1.15,2.4,1.2],[587.3,.5,2.1,1.3],[784,.9,1.9,1.6],[1046.5,.72,1.6,2],[1174.7,.36,1.4,2.2],[1568,.46,1.2,2.8],[2093,.34,1,3.4]])M.push([f-w/2,a*.45,T,.003+.012*exp(-f/180),-.6,0,0],[f+w/2,a*.36,T*.96,.004+.012*exp(-f/180),.6,0,0]);for(const m of YSnd.luo(k,.98,{B:.8,L:.42,n:130,br:1.35}))M.push([m[0],m[1]*.46,...m.slice(2)]);for(let i=0;i<46;i++)M.push([3600*pow(3.4,(i+U(0,1))/46),U(.08,.2),U(.5,1.5),.0006+.002*U(0,1),U(-.8,.8),U(8,30),U(.1,.4)]);yield*k.bank(d,.001,M,.012,.08,.012,.2);yield*k.lvl(d,0,d[0].length,0,.8);yield*k.add(d,e,0,.85);yield*k.sub(d,.001,1.6,40,60,.07,2,.32,.0015,.26);return yield*YSnd.dian(k,d,.18,2.9,1.8,2.1,.56)},
*wn(k){const d=k.buf(3.6,2);yield*k.bank(d,.001,YSnd.luo(k,1.15,{B:.5,L:.5,n:110,br:1.3}),.02,.1,.012,.2);yield*YSnd.gu(k,d,.001,58,.12,1.2,1.1);yield;for(let i=0;i<50;i++){k.mode(d,.001,4200*pow(2.8,i/50)*k.U(.98,1.02),.12,k.U(.5,1.3),{a:.001,p:k.U(-.7,.7)});if(i%2)yield}k.burst(d,.001,.05,4200,2000,.6,1.6,{a:.0002});return yield*YSnd.dian(k,d,.14,2.2,1.3,2,.56)},
*dl(k){return yield*k.ev('dl',2,.15,1.6,function*(d,t,s){yield*YSnd.gu(k,d,t,[58,68,60][s],[.12,.2,.14][s],[1,.8,1][s],[1.1,.8,1][s])})},
*nc(k){const d=k.buf(1.7,2);yield*YSnd.zh(k,d,.001,523.3,.8,1,1.1);k.nw(d,.001,.0002,.4);k.thud(d,.001,.35,1.7,.05);return yield*k.end(d,.6,1.15)},
*tk(k){const U=k.U;return yield*k.ev('tk',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.6);k.burst(d,t,.004,3600,2400,.8,.6,{a:.0001});for(const[f,a,T]of[[980,.7,.03],[1540,.8,.036],[2330,.8,.034],[3620,.55,.026],[5200,.3,.016]])k.mode(d,t,f*U(.97,1.03),a*.42,T,{a:.0002});k.burst(d,t,.012,640,420,.9,.5,{a:.0004})})},
*cd(k){const U=k.U;return yield*k.ev('cd',2,.1,1.5,function*(d,t){for(const[u,g]of[[0,1],[U(.05,.07),.35]]){k.thud(d,t+u,.6*g,1.4,.055);k.nw(d,t+u,.0003,.6*g);k.burst(d,t+u,.01,1900,1000,.7,.8*g,{a:.0002});for(const[f,a,T]of[[306,.9,.06],[481,1,.05],[752,.9,.045],[1190,.6,.035]])k.mode(d,t+u,f*U(.97,1.03),a*g*.5,T,{a:.0004});yield}})},
*sh(k){const d=k.buf(.75,2),R=k.roam(30);for(const p of[-.4,.4])yield*YSnd.feng(k,d,0,.52,[[380,1050,.9,.65],[1500,3000,.8,.42]],x=>pow(sin(3.1416*pow(x,.65)),1.7)*exp(.35*R()),p);return yield*k.end(d,.08)},
*hb(k){return yield*k.ev('hb',1,.06,1.4,function*(d,t){k.thud(d,t,1,.82,.10);k.thud(d,t+.15,.62,.74,.09);yield})},
/* 虫：很细很远的「唧唧、唧唧」。翅膀刮出来的，不是一条直直的音：每一下都沙一点、高低差一点点 */
*ch(k){const U=k.U,SR=k.SR,D=7.1,d=k.buf(7.7,2),n=d[0].length;for(const[f,p,h,g,m]of[[4350,-.6,1.1,.5,4],[5200,.7,.8,.32,3],[3650,.15,1.7,.36,6]]){const c=new Float32Array(n);let t=U(0,.5);while(t<7.5){const q=f*U(.985,1.015),z=m+(U(0,2)|0);for(let i=0;i<z;i++){const i0=(t+i*.034)*SR|0,w=.024*SR|0,X=k.flt();X.set(q*U(.994,1.006),24);for(let j=0;j<w&&i0+j<n;j++){const u=j/w;c[i0+j]+=X.bp(k.rn()*(j%7===0?4:.6))*sin(3.1416*u)*sin(3.1416*(i+1)/(z+1))*g*3}}t+=h*U(.6,1.5);yield}for(let i=0;i<n;i++){d[0][i]+=c[i]*min(1,1-p);d[1][i]+=c[i]*min(1,1+p)}yield}return yield*YSnd.quan(k,d,D)},
/* 远远的瀑布 */
*fa(k){const D=7.3,d=yield*YSnd.kong(k,8,[[140,.8,1,.12,.3],[420,.9,.75,.14,.4],[1100,.9,.5,.16,.5],[2700,.8,.30,.2,.6]],.22);return yield*YSnd.quan(k,d,D)},
/* 竿子划过空气，到 .40 秒最急；线轮喀啦啦放出去 */
*cs(k){const U=k.U,d=k.buf(1.35,2);for(const p of[-.3,.3])yield*YSnd.feng(k,d,.10,.55,[[320,1500,1.2,.8],[900,3600,1.1,.6],[2600,6200,.9,.2]],x=>pow(sin(3.1416*pow(x,.9)),3),p);for(let t=.40,i=0;t<1.12;i++){const u=(t-.40)/.72,g=1.2*pow(1-u,.8)*min(1,i/3);YSnd.ke(k,d,t,g,.2);t+=.022+.05*u*u;if(i%8===7)yield}return yield*k.end(d,.15)},
/* 浮漂落水「咚」，两三颗水珠 */
*pl(k){const U=k.U;return yield*k.ev('pl',2,.12,1.25,function*(d,t,s){k.thud(d,t,.55,1.5,.05);for(const[u,f,g,T]of[[0,330,1,.09],[.030,520,.7,.07],[.075,760,.4,.05]])YSnd.pao(k,d,t+u,f*(s?1.12:1)*U(.97,1.03),g,T,U(-.2,.2));k.burst(d,t,.05,1500,600,.7,.7,{a:.001});yield*YSnd.zhu(k,d,t+.05,.45,16,.35,.5)})},
/* 「笃」竹节轻轻一点，跟着一颗水泡 */
*ni(k){const U=k.U;return yield*k.ev('ni',1,.05,1.3,function*(d,t,s){k.nw(d,t,.00018,.6);k.burst(d,t,.006,2000,1200,.9,.7,{a:.0002});for(const[f,a,T]of[[412,.9,.055],[655,1,.045],[1010,.7,.032],[1690,.35,.018]])k.mode(d,t,f*[1,1.04,.97,1.02,.99][s]*U(.99,1.01),a*.55,T,{a:.0004,gl:.06,gt:.01});YSnd.pao(k,d,t+.028,[610,560,680,590,640][s],.55,.055);YSnd.pao(k,d,t+.085+.01*s,[980,1120,900,1040,860][s],.22,.035);yield})},
/* 「咕咚！」整个被拖下去：一大口水合起来，底下一声闷鼓，线「吱——」绷紧 */
*bi(k){const U=k.U,d=k.buf(1.5,2);k.nw(d,.001,.0010,1.5);k.nw(d,.004,.0022,1.4);k.thud(d,.001,1.5,.86,.20);yield*k.sub(d,.001,.8,46,74,.06,2,.20,.002,.9);for(const[u,f,g,T]of[[.0,205,1.6,.20],[.045,150,1.5,.24],[.120,238,.9,.16],[.21,330,.5,.10],[.30,470,.35,.08]])for(const[q,a]of[[1,1],[1.93,.42],[2.9,.2]])k.mode(d,u+.001,f*q*U(.98,1.02),g*a*.8,T/q,{gl:-.45,gt:.05,a:.004,p:U(-.2,.2)});for(const p of[-.3,.3]){k.burst(d,.001,.05,2100,800,.6,1.3,{a:.0006,p});k.burst(d,.002,.16,700,300,.7,1.5,{a:.002,p})}yield;yield*k.stick(d,.05,.42,x=>150+240*x,x=>5*pow(sin(3.1416*pow(x,.6)),1.2),[[1350,9,.8],[2250,11,.7],[3400,12,.4]],{j:.16,up:1.35,p:.15});yield*YSnd.zhu(k,d,.05,.7,34,.45,.5);return yield*YSnd.fin(k,d,.25,1.5,.6)},
/* 线绷到底「嘣！」粗弦弹一下，竿子「呼」地扬起来 */
*sn(k){const U=k.U,d=k.buf(1.25,2),f0=92;k.nw(d,.001,.0003,1.2);for(let n=1;n<=22;n++){const f=f0*n*sqrt(1+.00035*n*n);k.mode(d,.001,f,1.25*abs(sin(n*.57))/pow(n,.72),.85/(1+.10*n),{gl:.10,gt:.05,a:.0004,p:U(-.25,.25),c:n&1});if(n%4===0)yield}k.burst(d,.001,.012,2600,1500,.8,1.1,{a:.0002});k.thud(d,.001,.9,1.1,.10);for(const p of[-.35,.35])yield*YSnd.feng(k,d,.0,.36,[[480,1900,1.1,.75],[1500,3900,1,.35]],x=>min(1,x*9)*pow(1-x,1.4),p);return yield*YSnd.fin(k,d,.3,1.35,.62)},
/* 破水而出：一整面水墙炸开，「哗——」落回来 */
*br(k){const U=k.U,SR=k.SR,d=k.buf(3.6,2),e=k.buf(1.6,2);for(const[u,w,a]of[[0,.0009,2],[.0014,.0005,1.5],[.0038,.0015,1.7],[.0085,.002,1.3]])k.nw(e,u,w,a,{p:U(-.2,.2)});for(const p of[-.35,.35]){k.burst(e,0,.06,3200,1500,.5,2,{a:.0003,p});k.burst(e,0,.17,1300,560,.5,2.6,{a:.0006,p});k.burst(e,.001,.34,480,210,.5,2.6,{a:.001,p});yield}k.thud(e,0,1.8,.80,.26);yield*k.lvl(e,0,e[0].length,.3*SR|0,.95,1.9);yield*k.add(d,e,.001,1);
const w=k.buf(3.5,2),R=k.roam(30),S=k.roam(3);for(const p of[-.55,0,.55])yield*YSnd.feng(k,w,0,2.7,[[500,280,.7,1,4],[1300,720,.6,1.1,2.2],[3100,1900,.6,.95,1.5],[7000,4300,.7,.45,1.2]],x=>min(1,x*24)*(.26*pow(1-x,1.4)+.74*exp(-x*6.5))*exp(.35*R()+.25*S()),p);yield*YSnd.zhu(k,w,.12,2.7,420,2.6,.55);yield*k.lvl(w,0,w[0].length,SR*.5|0,.95,1.5);yield*k.add(d,w,.002,.72);yield*k.sub(d,.001,1,36,64,.055,2,.2,.0015,.7);return yield*YSnd.dian(k,d,.12,1.7,.9,1.9,.5)},
/* 掉回水里：「噗通」，水合起来咕噜两声 */
*pg(k){const U=k.U,d=k.buf(2,2);k.nw(d,.001,.0012,1.4);k.thud(d,.001,1.3,.95,.18);for(const p of[-.35,.35]){k.burst(d,.001,.05,2400,1100,.55,1.4,{a:.0006,p});k.burst(d,.001,.17,850,360,.55,1.8,{a:.001,p});yield}for(const p of[-.5,.5])yield*YSnd.feng(k,d,.01,1.1,[[600,370,.7,.8],[1700,1000,.7,.65],[4300,2700,.7,.3]],x=>min(1,x*18)*pow(1-x,2),p);yield*YSnd.zhu(k,d,.08,1.1,130,.9,.6);for(const[u,f]of[[.10,140],[.16,205],[.62,250],[.74,310]])k.mode(d,u,f,u<.3?1.1:.4,.18,{gl:-.42,gt:.05,a:.008,p:U(-.3,.3)});return yield*YSnd.fin(k,d,.4,1.4,.6)},
/* 从水底下慢慢冒上来：咕噜、咕噜 */
*gp(k){const U=k.U,d=k.buf(1.1,2);for(let t=.02,j=0;t<.72;j++){const f=(j%2?210:165)*(1+.7*t)*U(.95,1.05),g=.5+.6*t;for(const[q,a]of[[1,1],[1.9,.4],[2.8,.2]])k.mode(d,t,f*q,g*a*.7,.10,{gl:-.42,gt:.04,a:.008,p:U(-.3,.3)});k.burst(d,t,.04,500,900,1,.18*g,{a:.01});t+=j%3===2?.17:.09;if(j%3===0)yield}YSnd.pao(k,d,.78,380,.9,.09);yield*YSnd.zhu(k,d,.76,.28,22,.5,.5);return yield*k.end(d,.12,1.2)},
/* 吧唧、吧唧：嚼两口 */
*cw(k){const U=k.U,d=k.buf(1.0,2);for(const[t,g]of[[.02,1],[.26,.85],[.50,1]]){k.burst(d,t,.05,1500,650,1.4,1.0*g,{a:.014});for(const[f,a]of[[430,1],[780,.7],[1240,.4]])k.mode(d,t+.045,f*U(.95,1.06),a*g*.6,.045,{gl:-.25,gt:.02,a:.002});k.burst(d,t+.052,.022,2300,1400,1.2,.7*g,{a:.001});YSnd.pao(k,d,t+.09,U(700,950),.35*g,.03);yield}return yield*k.end(d,.1,1.2)},
/* 「噗——」嘴唇先抖一下，水柱冲过来；.24 秒后「啪」整片打在脸上，再滴滴答答 */
*sp(k){const U=k.U,SR=k.SR,H=.26,d=k.buf(2.3,2),n=.42*SR|0,F=[[k.flt(),520,3,.9],[k.flt(),1150,3,.8],[k.flt(),2500,3,.5]];for(const p of[-.25,.25])yield*YSnd.feng(k,d,.02,H-.02,[[900,420,1,.22]],x=>x*x,p);{let ph=0,g=0;for(let i=0;i<n;i++){const t=i/SR;if((i&63)===0)for(const[f,c,q]of F)f.set(c*(1+.5*t),q);ph+=(62+90*t)/SR;if(ph>1)ph-=1;const o=exp(-t*5)*(ph<.35?1:.22),x=k.rn()*o;let y=0;for(const[f,,,a]of F)y+=f.bp(x)*a;g+=(1-g)*.004;const v=y*3.2*g*min(1,(n-i)/2000);d[0][(H*SR|0)+i]+=v;d[1][(H*SR|0)+i]+=v}yield}
for(const p of[-.4,.4])yield*YSnd.feng(k,d,H+.01,.42,[[1300,2100,.7,1.1,2],[3600,5200,.7,.6,1.6]],x=>min(1,x*12)*pow(1-x,.8),p);const s=H+.24;for(const p of[-.5,.5]){k.burst(d,s,.03,3800,2100,.55,2.2,{a:.0003,p});k.burst(d,s,.11,1300,560,.55,2.4,{a:.0006,p})}k.thud(d,s,1.1,1.1,.13);k.nw(d,s,.0008,1.4);yield;yield*YSnd.zhu(k,d,s+.03,1.5,90,1.3,.5);return yield*YSnd.fin(k,d,.3,1.5,.6)},
/* 提早了：唢呐有气无力地「哇——呜」滑下去 */
*ey(k){const SR=k.SR,d=k.buf(1.35,2),y=yield*YSnd.suo(k,1.3,[[0,.16,466.2,440,1.05],[.18,.86,220,440,1,.5]],1,.20),X=k.flt();X.set(1500,.8);let m=1e-9;for(const s of y)m=max(m,abs(s));for(let i=0;i<y.length&&i<d[0].length;i++){const t=i/SR,o=.45+.55*abs(sin(3.1416*(.15+t*2.3))),v=(y[i]*o+X.lp(y[i])*(1-o))/m*min(1,(1.12-t)/.10);if(t>1.12)break;d[0][i]+=v;d[1][i]+=v*.92;if((i&2047)===2047)yield}return yield*YSnd.fin(k,d,.12,1.2,.66)},
/* 秤杆上的小铜齿 */
*rl(k){const U=k.U;return yield*k.ev('rl',1,.02,1.2,function*(d,t){k.nw(d,t,.0001,.7);for(const[f,a,T]of[[2100,.8,.022],[3300,.8,.018],[5100,.5,.012],[7400,.3,.008]])k.mode(d,t,f*U(.98,1.02),a*.5,T,{a:.0001});k.burst(d,t,.006,1500,900,.9,.4,{a:.0002})})},
*rk(k){return yield*k.ev('rk',1,.01,1.2,function*(d,t){YSnd.ke(k,d,t,1)})},
*pn(k){return yield*YSnd.quan(k,yield*YSnd.kong(k,8.6,[[380,1.1,.8,.3,.25],[900,1.3,1,.4,.3],[2100,1.2,.45,.45,.35],[4300,1,.12,.4,.4]],.8),7.9)},
*ry(k){return yield*YSnd.quan(k,yield*YSnd.kong(k,7.5,[[600,.7,.45,.1,.4,1.2],[1700,.6,1,.08,.5,6],[4200,.6,.7,.08,.5,25],[8500,.8,.25,.1,.5,70]],.25),6.9)},
*th(k){const d=k.buf(3.4,2),R=k.roam(5);for(const p of[-.4,.4])yield*YSnd.feng(k,d,0,3.2,[[75,50,.7,1.2],[130,80,.7,1],[240,140,.8,.6],[460,260,.8,.2]],x=>min(1,x*7)*pow(1-x,1.4)*(.5+.5*pow(sin(7*x+1),2))*exp(.5*R()),p);return yield*k.end(d,.9,1.3)},
*fr(k){return yield*k.ev('fr',1,.04,1.2,function*(d,t,s){for(const[u,T]of[[[0,.17],[.33,.2]],[[0,.1],[.2,.1],[.4,.13]],[[.05,.34]]][s])yield*k.stick(d,t+u,T,()=>[72,88,58][s],x=>pow(sin(3.1416*pow(x,.6)),.8),[[560,5,1],[1180,7,.7],[2400,6,.2]],{up:1.12,j:.1})})},
*bd(k){const SR=k.SR,R=k.roam(40);return yield*k.ev('bd',1,.03,0,function*(d,t,s){const c=d[0];let ph=0;for(const[u,T,f0,f1,g]of[[[0,.14,3500,2500,1],[.25,.16,3300,2300,.7]],[[0,.07,2600,3400,.8],[.11,.07,2700,3600,1],[.22,.08,2700,3700,.9],[.5,.07,2600,3300,.5]],[[0,.2,660,590,1],[.3,.28,560,520,.9]]][s]){const i0=(t+u)*SR|0,n=T*SR|0;for(let i=0;i<n;i++){const x=i/n;ph+=6.28318*f0*pow(f1/f0,x)*(1+.012*R())/SR;c[i0+i]+=(sin(ph)+.2*sin(2*ph))*pow(sin(3.1416*x),1.5)*g}yield}})},
*dp(k){return yield*k.ev('dp',1,.03,1.2,function*(d,t,s){const f=[880,1320,1060,1650][s];k.burst(d,t,.004,3200,1800,.8,.3,{a:.0002});YSnd.pao(k,d,t+.004,f,1,.06);YSnd.pao(k,d,t+.05+.01*s,f*1.6,.3,.035);yield})},
/* 大鱼贴着水面冲：水「唰——」越来越急 */
*sw(k){const d=k.buf(2.3,2),R=k.roam(16);for(const p of[-.5,.5])yield*YSnd.feng(k,d,0,2.1,[[260,520,.8,.8,3],[900,1700,.7,.8,1.8],[2600,4200,.7,.45,1.3]],x=>pow(x,1.3)*min(1,(1-x)*22)*exp(.3*R()),p);yield*YSnd.zhu(k,d,.1,1.9,120,.8,.5);return yield*k.end(d,.10,1.2)},
/* 龙吟：一条很大的喉咙，从很低往上扬，开口最大的时候整个山谷跟着响 */
*lo(k){const SR=k.SR,S=k.seg,sc=4.2,d=k.buf(sc,2),n=2.6*SR|0;for(const[r,g,p,dr]of[[.72,1,.14,3.6],[.36,.95,-.12,3.0],[1.08,.34,-.3,2.6]]){const a=[k.roam(3),k.roam(9)],y=yield*k.fold(n,{f:S([[0,78*r],[.16,118*r],[.45,190*r],[.9,212*r],[1.5,188*r],[2.1,128*r],[2.6,84*r]]),w:()=>.018*(a[0]()+.8*a[1]()),Q:S([[0,.93],[.4,.97],[1.3,.955],[2.3,.84]]),ps:S([[0,1.6],[.2,2.9],[.9,3.4],[1.7,2.4],[2.6,.8]]),a0:.05,nz:()=>.30,nb:()=>.008,a:S([[0,0],[.05,.5],[.32,1],[1.25,1],[1.9,.6],[2.35,.18],[2.6,0]]),F:[[S([[0,290],[.4,640],[1.3,600],[2.5,300]]),80],[S([[0,760],[.4,1180],[1.3,1050],[2.5,700]]),110],[S([[0,1900],[.4,2450],[2.5,1900]]),160],[3200,220],[4400,320]]});let q=1e-9,z=0;for(let i=0;i<n;i++){const v=y[i]+(y[i]-z)*2.4;z=y[i];y[i]=v;q=max(q,abs(v));if((i&8191)===8191)yield}q=dr/q;for(let i=0;i<n;i++){const t=i/SR,v=tanh(y[i]*q)*g*(1-.22*min(1,max(0,t-.4)*3)*(.5+.5*sin(31*t)));d[0][i]+=v*(1-p);d[1][i]+=v*(1+p);if((i&4095)===4095)yield}}
const m=new Float32Array(d[0].length);for(let i=0;i<m.length;i++)m[i]=(d[0][i]+d[1][i])*.5;yield;yield*k.add(d,yield*k.hall(m,sc,2.8),0,.6);yield*k.sub(d,.05,2.4,38,22,.4,1.6,1.2,.10,.35);yield*k.lvl(d,0,d[0].length,0,.85);for(const p of[-.4,.4])yield*YSnd.feng(k,d,.1,2.4,[[600,800,.7,.22,1.2],[2000,2500,.7,.16,.9]],x=>pow(sin(3.1416*pow(x,.5)),2),p);return yield*YSnd.fin(k,d,.9,1.5,.6)},
/* 唢呐报喜：两支，一句五个音往上冲，最后长长一声 */
*fn(k){const SR=k.SR,d=k.buf(3.5,2),L=[[0,.13,587.3],[.15,.13,698.5],[.30,.13,784],[.45,.24,880,784,1.1],[.72,.12,784],[.86,.12,880],[1.00,.52,1046.5,880,1.15],[1.56,.13,880],[1.71,1.15,1174.7,1046.5,1.2,.25]];for(const[q,dt,g,p]of[[1,0,1,-.22],[1.006,.016,.55,.34],[.5,.008,.42,.05]]){const y=yield*YSnd.suo(k,3.1,L.map(([t,D,f,u=f,a=1,l=0])=>[t+dt,D,f*q,u*q,a,l]),1,.026);let m=1e-9;for(const s of y)m=max(m,abs(s));for(let i=0;i<y.length;i++){const v=y[i]/m*g*min(1,max(0,3.0-i/SR)/.2);d[0][i]+=v*min(1,1-p);d[1][i]+=v*min(1,1+p);if((i&2047)===2047)yield}}return yield*YSnd.dian(k,d,.16,1.6,.5,1.2,.6)},
/* 金箔、金星落下来 */
*sk(k){const U=k.U,d=k.buf(3,2);for(let i=0;i<150;i++){const t=.02+2.5*pow(U(0,1),1.5);k.mode(d,t,U(2200,7800),U(.04,.2)*(1-t/3),U(.12,.5),{a:.0003,p:U(-.9,.9)});if(i%5===4)yield}return yield*k.end(d,.6)}
}})();
}
const KEY='ly1',NMAX=10,WIN=950,WMAX=888,D2R=PI/180;
const S={n:4,nm:[],snd:1,best:0,g:null,end:0,hm:0,ok:0,fg:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
const SEG=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter():null,cutN=(v,n)=>{if(typeof v!=='string')return'';if(!SEG)return cut(v,n);let o='',k=0;for(const s of SEG.segment(v)){if(k++>=n)break;o+=s.segment}return o.length>n*8?cut(v,n):o};
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>(S.nm[i]||'').trim()||CJK[i]+'号';
const wOf=ms=>Math.max(1,Math.round(WMAX*Math.exp(-Math.max(0,ms-200)/270))),kg=w=>(w/10).toFixed(1),sec=ms=>(Math.max(0,ms)/1000).toFixed(2);
const tierOf=w=>w>=600?3:w>=350?2:w>=150?1:0,TNM=['铜鲤','银鲤','金鲤','龙鲤'];
const u01=()=>fair(1e6)/1e6;
function planOf(){const T=2.8-3.4*Math.log(1-u01()*(1-Math.exp(-8.2/3.4))),n=[0,1,1,2,2,2,3,3,3,4][fair(10)],f=[];for(let i=0,k=0;i<n&&k<40;k++){const t=1.1+u01()*(T-.95-1.1);if(T-.95>1.1&&f.every(x=>Math.abs(x-t)>=.80)){f.push(t);i++}}return{t:Math.round(T*1e3),f:f.map(t=>Math.round(t*1e3)).sort((a,b)=>a-b),j:fair(2),s:fair(1e4)}}
const turns=g=>g.n===1?3:g.n,seatOf=(g,i)=>g.n===1?0:g.od[i];
function newGame(n){const s=fair(n);return{n,od:Array.from({length:n},(_,i)=>(s+i)%n),i:0,rs:[],pl:null,rd:1,sc:Array(n).fill(0),xs:Array(n).fill(0),ph:'ready',wx:fair(3)}}
function nextRound(g){const s=fair(g.n);Object.assign(g,{od:Array.from({length:g.n},(_,i)=>(s+i)%g.n),i:0,rs:[],pl:null,rd:g.rd+1,ph:'ready',wx:(g.wx+1+fair(2))%3})}
const val=r=>r[0]===1?3e6+r[2]*1e3-Math.min(999,r[1]):r[0]===-1?2e6:1e6-r[1];
const rankOf=g=>g.rs.map((r,i)=>({i,p:seatOf(g,i),r})).sort((a,b)=>val(b.r)-val(a.r)||a.i-b.i);
const bestOf=g=>{const L=rankOf(g);return L.length&&L[0].r[0]===1?L[0]:null};
function putRes(g,r){g.rs.push(r);g.pl=null;g.ph='show';if(r[0]!==1)g.xs[seatOf(g,g.i)]++;if(S.ok<9999)S.ok++;if(g.n===1&&r[0]===1)S.best=Math.max(S.best,r[2])}
function okGame(g){try{const n=g.n;if(!isInt(n,1,NMAX)||!Array.isArray(g.od)||g.od.length!==n||[...g.od].sort((a,b)=>a-b).some((v,i)=>v!==i)||!isInt(g.i,0,Math.max(2,n-1))||!isInt(g.rd,1,99999)||!['ready','wait','show','final','over'].includes(g.ph))return null;const T=n===1?3:n;if(g.i>=T||!Array.isArray(g.rs)||g.rs.length>T||!g.rs.every(r=>Array.isArray(r)&&r.length===3&&[1,0,-1].includes(r[0])&&isInt(r[1],0,99999)&&isInt(r[2],0,WMAX)&&(r[0]===1)===(r[2]>0)))return null;for(const a of[g.sc,g.xs])if(!Array.isArray(a)||a.length!==n||!a.every(v=>isInt(v,0,99999)))return null;
const ph=g.ph==='wait'?'ready':g.ph,k=g.rs.length;if(ph==='ready'&&k!==g.i||ph==='show'&&k!==g.i+1||(ph==='final'||ph==='over')&&k!==T)return null;return{n,od:g.od.slice(),i:g.i,rs:g.rs.map(r=>r.slice()),pl:null,rd:g.rd,sc:g.sc.slice(),xs:g.xs.slice(),ph,wx:isInt(g.wx,0,2)?g.wx:0}}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,1,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cutN(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.best=isInt(o.best,0,WMAX)?o.best:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.ok=isInt(o.ok,0,9999)?o.ok:0;S.fg=o.fg===1?1:0;S.g=okGame(o.g)})();

let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(Math.max(0,t),f);
const A={ts:1,shake:0,shT:0,tk:0,wt:0,w:0,t0:0,ev:0,nx:0,lk:0,zm:0,cl:null,dk:0,ht:0,hb:0,tier:2,sz:.6,fly:-1,ff:null,it:0,ro:0,rt:[.30,1.30,1.65],bend:0,sag:.3,pull:0,sp:-1,fp:[2,-1],fh:0,fv:.3,fa:0,foil:0,mist:0,dr:-1,rw:0,gz:0,k0:0,hn:0,co:0};
const LT={amb:1,key:1,bk:1,mi:1,r:4},mood=(amb,key,bk=1,mi=1,r=4)=>Object.assign(LT,{amb,key,bk,mi,r});
const wave=(x=.5,y=.5,a=.03,d=.7,r=1.3)=>{if(calm.matches)return;seq().tw(0,d,k=>{V.wv=[x,y,r*EZ.out2(k),.36*a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const spk=()=>{const v=sndS&&sndOn&&S.snd&&typeof sndS.lag==='function'?sndS.lag():0;return v>0?Math.min(.35,v):0};
const shk=v=>{if(!calm.matches)A.shake=Math.max(A.shake,v)};
const alive=()=>{const t=A.tk;return f=>()=>{if(t===A.tk)f()}};
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;A.tk++;PT.length=0;RPL.length=0;BMU.length=0;Object.assign(A,{ts:1,shake:0,wt:0,nx:0,zm:0,dk:0,ht:0,fly:-1,ff:null,it:0,pull:0,bend:0,sp:-1,foil:0,dr:-1,gz:0,ev:0});for(const l of LA)l.i=0;Object.assign(V,{fade:1,dim:1,rad:0,ca:0,mg:0,ml:1,ms:1,pq:.15,pr:1,mo:null,sb:[0,.6,0,2.6]});V.wv[3]=0;for(const k of KO)k.on=false;IT.on=false;for(const c of CR)c.on=false;WK[3]=0;DG.on=false;Object.assign(FL,{on:true,x:0,y:0,z:0,rx:0,rz:0});LN.on=ROD.on=true;fishAway()}
function cutTo(f){busy=true;const tk=A.tk;seq().tw(0,.16,k=>{V.fade=1-k},EZ.in2).at(.17,()=>{if(tk!==A.tk)return;f();V.fade=0;seq().tw(0,.36,k=>{V.fade=k},EZ.out2)})}

const TS={ask:null,no:false,ue:-1e9,G:null,VV:[0,0,0],lt:0,B:[],hk:0,sh:[0,0]},TG=.25,TV=.20,TRIG=.38,ON=1.0;
const sens=()=>!S.fg&&performance.now()-TS.ue<700;
function moReset(){TS.VV=[0,0,0];TS.B.length=0}
function onMo(e){const a=e.accelerationIncludingGravity;if(!a||a.x==null||a.y==null||a.z==null)return;const v=[a.x,a.y,a.z],n=performance.now();let t=e.timeStamp;if(!(Math.abs(t-n)<1500))t=n;if(!(Math.hypot(...v)>.2))return;TS.ue=n;let dt=(t-TS.lt)/1e3;TS.lt=t;if(!TS.G||!(dt<.4)){TS.G=v;moReset();return}if(!(dt>.0005))return;dt=Math.min(dt,.06);
const eg=1-Math.exp(-dt/TG),ev=Math.exp(-dt/TV);for(let i=0;i<3;i++)TS.G[i]+=(v[i]-TS.G[i])*eg;const d=v.map((x,i)=>x-TS.G[i]);for(let i=0;i<3;i++)TS.VV[i]=TS.VV[i]*ev+d[i]*dt;TS.B.push([t,d]);while(TS.B.length&&t-TS.B[0][0]>650)TS.B.shift();
TS.sh=[clamp(TS.sh[0]+(d[0]*.02-TS.sh[0])*.2,-.2,.2),clamp(TS.sh[1]+(d[1]*.02-TS.sh[1])*.2,-.2,.2)];if((mode==='wait'||mode==='bite')&&!A.fgm&&!A.pull&&Math.hypot(...TS.VV)>TRIG)yank(onsetOf())}
function onsetOf(){const L=TS.VV,l=Math.hypot(...L)||1,u=L.map(x=>x/l),q=TS.B.map(([t,d])=>[t,d[0]*u[0]+d[1]*u[1]+d[2]*u[2]]);let i=q.length-1;while(i>0&&q[i][1]>ON)i--;if(i>=q.length-1)return q[q.length-1][0];const[a,x]=q[i],[b,y]=q[i+1];return y>x?a+(b-a)*clamp((ON-x)/(y-x)):b}
function askMotion(){if(TS.ask)return TS.ask;const P=[];const X=window.DeviceMotionEvent;if(X&&typeof X.requestPermission==='function')try{P.push(X.requestPermission().catch(()=>'denied'))}catch(e){}
if(!TS.hk){TS.hk=1;addEventListener('devicemotion',onMo)}return TS.ask=(P.length?Promise.all(P):Promise.resolve([])).then(r=>{TS.no=P.length>0&&!r.includes('granted');if(TS.no)TS.ask=null})}

function start(n){S.n=n;S.hm=0;const f=()=>{S.g=newGame(n);save();cutTo(()=>{ui.hide();enter()})};busy=true;let z=0;const go=()=>{if(z++)return;f()};askMotion().then(go,go)}
function setWx(k){WX.k=k;WX.s=k===1?1:0;WX.r=k===2?1:0;A.th=R(6,14);sfx.wx(k)}
function enter(){const g=S.g;if(!g){goHome();return}awake(true);setWx(g.wx|0);if(g.ph==='over'){toOver(1);return}if(g.ph==='final'){toOver(1);return}if(g.ph==='show'){goNext(1);return}toReady()}
function toReady(){const g=S.g;fresh();g.ph='ready';g.pl=null;save();rodSet();sfx.amb(.6);mood(1,1,1,1);FL.on=false;LN.on=false;setM('ready')}
const CA={fly:.42,land:1.12};
function begin(){if(mode!=='ready'||busy)return;const g=S.g;g.pl=planOf();g.ph='wait';save();haptic(16);A.tk++;const ok=alive();setM('cast');A.wt=0;sfx.cast();sfx.reel(0);FL.on=true;LN.on=true;FL.s=1;
const q=seq();q.tw(0,.30,k=>{A.co=-.9*Math.sin(k*PI/2)}).tw(.30,.18,k=>{A.co=mix(-.9,1.15,EZ.in2(k))}).tw(.48,.75,k=>{A.co=mix(1.15,0,EZ.out3(k))});
q.tw(0,CA.fly,()=>{const p=tipOf();FL.x=p[0]+.02;FL.y=p[1]-.42;FL.z=p[2];FL.rx=FL.rz=0});let a=null;q.tw(CA.fly,CA.land-CA.fly,(k)=>{if(!a)a=[FL.x,FL.y,FL.z];FL.x=mix(a[0],0,k);FL.z=mix(a[2],0,k);FL.y=mix(a[1],0,k)+1.15*4*k*(1-k)*.62;FL.rx=-1.1*(1-k);FL.rz=.5*Math.sin(k*5)*(1-k)});
q.at(Math.max(0,CA.land-spk()),ok(()=>sfx.plop())).at(CA.land,ok(()=>{FL.x=FL.y=FL.z=FL.rx=FL.rz=0;A.dv=-1.5;ripple(0,0,.9);splash(0,0,.38,.5);haptic(10)})).at(CA.land+.25,ok(()=>{A.lk=0;toWait()}))}
function toWait(){moReset();A.w=0;A.ev=0;A.pull=0;A.hb=0;A.t0=0;A.tp=0;A.fgm=!sens();A.arm=!A.fgm||HD.on?1:0;setM('wait');mood(.90,.92,.85,.9,1.2);sfx.amb(.28)}
const EVL=.085;
function waiting(dt){const g=S.g,p=g.pl;if(!p)return;if(!A.arm){if(HD.on){A.arm=1;ui.arm()}else return}if(!A.fgm&&performance.now()-TS.ue>1500){toReady();toast('这一竿重新来');return}const w0=A.w;A.w+=dt;const lg=spk();
for(const f of p.f){const t=f/1e3;if(w0<t-lg&&A.w>=t-lg)sfx.nib();if(w0<t&&A.w>=t)dip(0)}
const T=p.t/1e3,Tb=T+EVL;if(w0<T-lg&&A.w>=T-lg)sfx.nib();if(w0<Tb-lg&&A.w>=Tb-lg)sfx.bite();if(mode==='wait'){if(A.w>=T){dip(1);mode='bite';B.dataset.m='bite';A.t0=last+16.7;A.bw=0}}
else{A.bw+=dt;if(!A.tp&&A.bw>EVL+.03){A.tp=1;ui.sunk()}if(A.bw>=WIN/1e3+(A.fgm?.02:.20)&&!A.pull)tooLate()}
A.hb-=dt;if(A.w>1.4&&A.hb<=0){A.hb=mix(1.25,.72,clamp(A.w/9));sfx.heart(clamp(.15+A.w/14))}}
function dip(real){A.dv=(A.dv||0)-(real?2.6:2.6);A.dn=real?2:1;A.dt=0;ripple(FL.x,FL.z,.55);haptic(real?[14,60,60,20,90]:14);for(let i=0;i<5;i++)drop(0,.03,0,.7,R(.006,.012))}
function yank(t){if(A.pull||mode!=='wait'&&mode!=='bite')return;A.pull=1;const g=S.g,p=g.pl;if(!p)return;if(mode==='bite'){const ms=Math.round(t-A.t0);if(ms>=0&&ms<=WIN){hit(ms);return}if(ms>WIN){tooLate();return}early(Math.max(1,-ms));return}
early(Math.max(1,Math.round(p.t-A.w*1e3+(last-t))))}
const WC=[.62,.60,.54],drop=(x,y,z,v,s,o)=>emit(Object.assign({k:Math.random()<.4?3:6,x:x+R(-.05,.05),y,z:z+R(-.05,.05),vx:R(-.6,.6)*v,vy:R(.6,1.7)*v,vz:R(-.6,.6)*v,g:7.5,dr:.3,s,c:WC,a:.95,L:R(.4,.9),st:1.3,fi:.01,fo:.2,fl:-.03},o||{}));
function splash(x,z,v,r=.5){const cl=calm.matches?.4:1,n=Math.round(230*v*cl);for(let i=0;i<n;i++){const a=R(0,TAU),q=Math.sqrt(R(0,1)),u=R(.25,1);emit({k:i%5<2?6:3,x:x+Math.sin(a)*r*.6*q,y:R(0,.12),z:z+Math.cos(a)*r*.6*q,vx:Math.sin(a)*R(.4,2.4)*(.4+.6*q)*(.5+.8*v),vy:u*(2.2+3.6*v),vz:Math.cos(a)*R(.4,2.4)*(.4+.6*q)*(.5+.8*v)+.3,g:7.8,dr:.32,s:Math.pow(R(0,1),2)*.016*(.7+.4*v)+.0045,c:WC,a:.95,L:R(.6,1.5),st:1.5,fi:.01,fo:.3,fl:-.03})}
for(let i=0;i<10*v*cl;i++)emit({k:2,x:x+R(-.3,.3)*r,y:R(.05,.3),z:z+R(-.3,.3)*r,vx:R(-.7,.7),vy:R(.4,1.5)*v,vz:R(-.3,.7),dr:2,s:R(.12,.30)*(.5+v*.6),gr:R(.3,.8),gd:2,c:[.36,.36,.35],a:.26,L:R(.6,1.3),r:R(0,6),w:R(-1,1),fi:.04,fo:.7,fl:-9})}
function crown(i,x,z,r,h,T=1.1){const c=CR[i];Object.assign(c,{on:true,x,z,r,h:h*.55,k:0,br:0,sd:R(0,1),a:1});seq().tw(0,.12,k=>{c.k=EZ.out2(k);c.h=h*mix(.55,1,k)}).tw(.12,T*.45,k=>{c.h=h*(1+.10*Math.sin(k*PI*.5));c.r=r*(1+.16*k);c.br=.18*k}).tw(.12+T*.45,T*.75,k=>{c.h=h*1.10*(1-k*k*.95);c.r=r*(1.16+.45*k);c.br=.18+.78*k;c.a=1-Math.pow(k,3)}).at(.13+T*1.21,()=>{c.on=false})}
const flash=(p,c,v,t=.5)=>{const l=LA[2];Object.assign(l,{p,c,r:-.6});seq().tw(0,t,k=>{l.i=v*(1-k)*(1-k)}).at(t+.01,()=>l.i=0)};
const flakes=(x,y,z,n,v,o)=>{for(let i=0;i<n*(calm.matches?.3:1);i++){const a=R(0,TAU),u=R(-.3,1);emit(Object.assign({k:i%4?1:3,x:x+R(-.2,.2),y:y+R(-.2,.2),z:z+R(-.2,.2),vx:Math.sin(a)*R(.3,1)*v,vy:u*v,vz:Math.cos(a)*R(.3,1)*v,g:i%4?1.1:3.5,dr:1.1,s:i%4?R(.012,.028):R(.006,.012),c:i%4?[1.3,.9,.36]:[2.8,1.6,.5],a:1,L:R(1.2,2.8),r:R(0,6),w:R(-8,8),st:1.7,fi:.01,fo:.7,fl:-9},o||{}))}};

const TB=.30,HS={T:2.05,num:.62,stp:1.42,back:2.05,nx:2.9,auto:5.0};
function hit(ms){const g=S.g,w=wOf(ms),t=tierOf(w),i=g.i;putRes(g,[1,ms,w]);save();A.tk++;const ok=alive(),lg=spk(),big=w/WMAX;A.wt=0;A.tier=t;A.sz=mix(.36,.84,Math.pow(big,.62));A.pull=2;busy=true;setM('hit');haptic([30,20,60]);sfx.hush();sfx.snap();sfx.reel(1);fishAway(1);FL.y=-.45;A.dn=3;
const H=mix(.8,1.5,big),c=CR[0];Object.assign(c,{on:true,x:0,z:0,r:.42*mix(.8,1.35,big),h:.02,k:0,br:0,sd:R(0,1),a:1});const q=seq();
q.tw(0,.10,k=>{A.bend=EZ.out2(k);A.zm=.07*k}).tw(0,TB,k=>{c.h=.02+.34*k*k*mix(.7,1.3,big);V.dim=mix(1,.78,k)}).at(Math.max(0,TB-lg),ok(()=>sfx.burst(t)))
.at(TB,ok(()=>{V.dim=1;FL.on=false;crown(0,0,0,.42*mix(.8,1.35,big),H,1.15);crown(1,.04,-.05,.60*mix(.8,1.35,big),H*.60,.95);splash(0,0,mix(.7,1.5,big),.8);ripple(0,0,1.9);later(.12,()=>ripple(0,0,1.2));shk(mix(.03,.075,big));haptic([120,30,80]);lensWet(mix(.25,.65,big));flash([-1.5,2.1,2.7],[1,.80,.50],mix(1.6,3,big),1.9);const v=proj([0,.4,0]);wave(v[0],v[1],.035+.03*big,.8);A.fly=0;A.ff={T:HS.T,h:mix(1.45,2.05,big),x0:.02,x1:.36,z0:-.05,z1:.35,yaw:-1.15,sd:R(0,1)};A.zm=0;if(t>1)flakes(0,1.1,0,t>2?70:36,2.6)}))
.tw(TB,.16,k=>{A.bend=mix(1,.55,k)}).tw(TB+HS.num,HS.stp-HS.num,k=>{const x=1-Math.pow(1-k,2.6);ui.num(w*x);if(k<1&&A.rw+(.035+.10*k*k)<A.wt){A.rw=A.wt;sfx.roll(x)}},EZ.lin).at(Math.max(0,TB+HS.stp-lg),ok(()=>sfx.stamp(t)))
.at(TB+HS.stp,ok(()=>{ui.num(w);ui.stamp(w,t,ms);haptic(t>1?[80,40,120]:60);shk([.012,.02,.035,.06][t]);if(t>1){const v=proj([0,1.6,0]);wave(v[0],v[1],.03,.8)}if(t===3){seq().tw(0,.5,k=>{V.mg=k});flakes(0,1.8,0,60,2.4)}}))
.at(TB+HS.back,ok(()=>{sfx.plunge(big);splash(A.ff?A.ff.x1:0,.35,mix(.4,.9,big),.6);crown(1,.3,.3,.36*mix(.8,1.3,big),H*.42,.8);ripple(.3,.35,1.5);A.fly=-1;KO[0].on=false})).tw(TB+HS.back,.5,k=>{A.bend=.55*(1-k)})
.at(HS.nx,ok(()=>{busy=false;A.nx=1;ui.next()})).at(HS.auto,ok(()=>{if(mode==='hit')goNext()}))}
const BMU=[];
const ES={up:.22,suo:.50,nx:2.0,auto:4.4};
function early(ms){const g=S.g,k=g.pl?g.pl.j:0;ms=Math.min(99999,Math.round(ms));putRes(g,[0,ms,0]);save();A.tk++;const ok=alive(),lg=spk();A.wt=0;A.pull=2;busy=true;setM('early');haptic([20,40,20]);sfx.hush();sfx.snap(1);fishAway(1);IT.k=k?'pxi':'xie';IT.on=true;A.it=1;A.ia=[1.1,0];A.iy=-.5;A.is=0;
seq().tw(0,.14,q=>{A.bend=.42*EZ.out2(q)}).at(ES.up,ok(()=>{sfx.plop();splash(0,0,.45,.4);ripple(0,0,1.1);FL.on=false})).tw(ES.up,.62,q=>{A.iy=mix(-.5,1.30,EZ.back(q));A.is=q}).at(Math.max(0,ES.suo-lg),ok(()=>sfx.early(k))).at(ES.suo+.02,ok(()=>{ui.stamp0(0,ms,k);shk(.012)}))
.at(ES.nx,ok(()=>{busy=false;A.nx=1;ui.next()})).at(ES.auto,ok(()=>{if(mode==='early'&&!endNone())goNext()}))}
const LS={up:.62,chew:1.05,spit:2.02,sink:3.05,nx:3.0,auto:5.6};
function tooLate(){const g=S.g;putRes(g,[-1,WIN,0]);save();A.tk++;const ok=alive(),lg=spk();A.wt=0;A.pull=2;busy=true;setM('late');sfx.amb(.2);A.dn=0;A.dv=2.2;seq().tw(0,.35,k=>{A.bend=.42*(1-k)});fishAway(1);A.tier=1+fair(2);A.sz=.62;A.sp=0;ripple(0,0,.6);
const K=KO[0];seq().at(.12,ok(()=>sfx.nib())).at(LS.up-.06,ok(()=>{sfx.gulp();K.on=true})).tw(LS.up,.55,k=>{A.sp=k;ripple1(k)}).at(LS.chew,ok(()=>sfx.chew())).at(Math.max(0,LS.spit-lg-.02),ok(()=>sfx.spit()))
.at(LS.spit,ok(()=>{jet();haptic([60,20,120])})).at(LS.spit+.24,ok(()=>{lensWet(1.75);shk(.05);wave(.5,.5,.05,.7);ui.stamp0(-1);0})).tw(LS.sink,.7,k=>{A.sp=1-k}).at(LS.sink+.1,ok(()=>{sfx.plunge(.3)})).at(LS.sink+.66,ok(()=>{K.on=false;splash(0,1.0,.35,.4);ripple(0,1.0,1)}))
.at(LS.nx,ok(()=>{busy=false;A.nx=1;ui.next()})).at(LS.auto,ok(()=>{if(mode==='late'&&!endNone())goNext()}))}
let rpK=0;function ripple1(k){if(k>rpK+.3||k<rpK){rpK=k;ripple(R(-.1,.1),1.0+R(-.1,.1),.7)}}
function jet(){for(let i=0;i<150;i++){const t=i/150*.26,o=mouthAt(),e=V.eye,d=V3.nz(V3.sub(V3.add(e,[R(-.24,.24),R(-.20,.34),0]),o));emit({k:i%3?6:3,x:o[0],y:o[1],z:o[2],l:-t,vx:d[0]*R(9,13),vy:d[1]*13+R(.4,1.6),vz:d[2]*R(9,13),g:5,dr:.2,s:R(.010,.034),c:[.75,.76,.74],a:1,L:t+R(.26,.42),st:1.5,fi:.01,fo:.05,fl:-9})}}
function bentPt(K,p){const[bx,by,A1,ph]=K.bd,hd=K.be[3],an=s=>[bx*s+A1*mix(hd,1,ss(.55,-1.25,s))*Math.sin(s*2.7+ph),by*s],dr=a=>{const c=Math.cos(a[1]);return[Math.sin(a[0])*c,Math.sin(a[1]),Math.cos(a[0])*c]},ds=p[2]/6;let P=[0,0,0];for(let i=0;i<6;i++)P=V3.add(P,dr(an((i+.5)*ds)),ds);const a=an(p[2]),f=dr(a),r=[Math.cos(a[0]),0,-Math.sin(a[0])],u=V3.x(f,r);return M4.pt(K.M,V3.add(V3.add(P,r,p[0]),u,p[1]))}
const mouthAt=()=>bentPt(KO[0],[0,-.03,1.04]);
const endNone=()=>{const g=S.g;return g.i+1>=turns(g)&&!bestOf(g)};
function goNext(cold){const g=S.g;if(!cold&&(busy||!A.nx))return;A.nx=0;if(g.i+1<turns(g)){g.i++;g.ph='ready';save();sfx.swish();cutTo(()=>{ui.hide();toReady()});return}
const b=bestOf(g);if(b&&g.n>1){const top=rankOf(g).filter(x=>x.r[0]===1&&x.r[2]===b.r[2]);for(const x of top)g.sc[x.p]++}g.ph='final';save();sfx.swish();cutTo(()=>{ui.hide();b?toFinal(b):toOver(1)})}

const FS={swim:0,leap:2.05,moon:3.55,boom:4.05,roar:.85,name:7.0,nx:7.6,auto:15};
function toFinal(b){fresh();const ok=alive(),lg=spk(),w=b.r[2];A.fin=b;A.tier=Math.max(2,tierOf(w));A.sz=mix(.55,.86,w/WMAX);busy=true;FL.on=LN.on=ROD.on=false;setM('final');mood(1,1.05,1.1,1);sfx.amb(.5);A.wt=0;V.sb=[0,1.5,-6,6];sfx.swim();if(WX.k===2){sfx.wx(0);seq().tw(FS.leap*.4,2.2,k=>{WX.r=1-k})}
const q=seq();q.at(Math.max(0,FS.leap-lg),ok(()=>sfx.burst(3))).at(FS.leap,ok(()=>{crown(0,0,-9.55,.95,1.9,1.5);crown(1,.05,-9.6,1.35,1.1,1.2);splash(0,-9.4,1.5,1.7);ripple(0,-9.5,2);shk(.06);lensWet(.5);haptic([80,30,80]);WK[3]=.6;V.sb=[0,3,-10.4,3.4];flash([-1.6,3.4,-6.6],[1,.80,.50],2.8,1.7)}))
.tw(FS.leap,.8,k=>{WK[3]=.6*(1-k)}).at(FS.moon-.12,ok(()=>sfx.hush())).at(Math.max(0,FS.boom-lg),ok(()=>sfx.dragon()))
.at(FS.boom,ok(()=>{boom()})).at(FS.name-.02-Math.min(lg,.1),ok(()=>sfx.stamp(2))).at(FS.name,ok(()=>{ui.champ(b);shk(.03);haptic([110,40,70])})).at(FS.nx,ok(()=>{busy=false;A.nx=1;ui.next()})).at(FS.auto,ok(()=>{if(mode==='final')toOver()}))}
function boom(){const p=[0,HF+1.25,GZ+.3];A.dr=0;KO[0].on=false;V.rad=.9;{const q=proj(p);V.rc=[clamp(q[0]),clamp(q[1])];wave(q[0],q[1],.075,1,1.7)}shk(.10);haptic([200,40,120]);V.mg=1;V.pq=2.2;seq().tw(0,2.5,k=>{V.pq=mix(2.2,.6,k)});A.foil=9;flakes(...p,220,5.2,{s:R(.03,.06),L:R(1.4,3)});for(let i=0;i<90;i++){const a=R(0,TAU),q=R(.4,1)*7;emit({k:3,x:p[0],y:p[1],z:p[2],vx:Math.sin(a)*q,vy:Math.cos(a)*q,vz:R(.5,5),g:2.4,dr:1.1,s:R(.012,.026),c:[3.4,1.8,.5],a:1,L:R(.6,1.5),st:2.2,fi:.004,fo:.5,fl:-9})}
LA[2].p=[0,HF+1.3,GZ+1.4];Object.assign(LA[2],{c:[1,.66,.28],r:-.9});seq().tw(0,1.8,k=>{LA[2].i=5*(1-k)*(1-k)});for(let i=0;i<9;i++)BMU.push({a:i/9*TAU,t:0,L:2.6,g:1});mood(1.12,1.15,1.7,1.1,6)}
function toOver(cold){const g=S.g;if(cold){fresh();ROD.on=LN.on=FL.on=false;const b=bestOf(g);setWx(g.wx|0);if(b){A.fin=b;A.dr=60;V.mg=1;V.pq=.6;if(WX.k===2){WX.r=0;sfx.wx(0)}}sfx.amb(.5);A.none=!b;if(!b){FL.on=true;KO[0].on=true;A.sp=1;A.tier=1;A.sz=.62}}else{A.tk++;busy=false;for(const q of RUN)q.kill();RUN.clear();LA[2].i=0;V.fade=1;V.dim=1;V.wv[3]=0;V.pq=.6;A.none=0}g.ph='over';save();A.nx=0;A.wt=0;mood(1.05,1.08,1.25,1);setM('over')}
function again(){if(busy||A.wt<.5)return;const g=S.g;askMotion();nextRound(g);save();sfx.swish();cutTo(()=>{ui.hide();enter()})}
function pauseIt(){if(mode!=='cast'&&mode!=='wait'&&mode!=='bite'||A.pull)return;toReady();toast('这一竿重新来')}

const tipOf=()=>ROD.b[3];
function rodSet(){const e=V.eye,wd=wide(),x=wd?.75:.40;A.rb=[x,.38,3.5]}
function rodStep(dt){const wd=wide(),s=calm.matches?0:1,t=V.t,mv=TS.sh,b=A.bend,c=A.co,base=[wd?1.15:.62,.26,3.62],tx=(wd?.46:.32)+.02*s*Math.sin(t*.9)+mv[0]*.8,ty=1.60+.018*s*Math.sin(t*1.3)+mv[1]*.6-c*.30+(A.pull?.10:0),tz=1.62-.9*c*.6,P1=[base[0]-.06,.92+.05*c,3.05+.25*c],T=[tx-.10*b,ty-.62*b,tz-.18*b],P2=[mix(base[0],tx,.62)-.03,mix(1.52,1.76,b)+.10*c,mix(2.45,2.55,b)+.45*Math.min(0,c)*-1];ROD.b=[base,P1,P2,T];
const top=IT.on?[A.ix,A.iy+.02,.25]:[FL.x,FL.y+.40*(FL.s||1),FL.z],k=mode==='bite'||A.pull||mode==='cast'?0:A.sag;const E=KO[0].on&&A.fly>=0?mouthAt():top;const g=k*.42;LN.b=[T,V3.add(V3.mix(T,E,.33),[0,-g,0]),V3.add(V3.mix(T,E,.66),[0,-g*1.05,0]),E];LN.v=mix(LN.v,mode==='bite'||A.pull?1.5:.8,1-Math.exp(-dt*12))}
Object.assign(A,{dy:0,dv:0,dn:0,dt:0,ia:[0,0],iy:0,is:0,ix:0});
function floatStep(dt){if(mode==='cast'||!FL.on)return;const s=calm.matches?.3:1,t=V.t;A.dt+=dt;let to=0,k=70,c=5;if(A.dn===1){if(A.dt>EVL)A.dn=0}else if(A.dn===2){if(A.dt>EVL){to=-.92;k=150;c=17}}else if(A.dn===3){to=-.7;k=160;c=20}const n=Math.max(1,Math.ceil(dt/.004)),h=dt/n;for(let i=0;i<n;i++){A.dv+=((to-A.dy)*k-A.dv*c)*h;A.dy+=A.dv*h}
FL.y=A.dy+.012*s*(1+1.1*WX.r)*Math.sin(t*1.7);FL.rx=.05*s*Math.sin(t*1.1)+A.dv*.05;FL.rz=.06*s*Math.sin(t*.83+1)+(A.dn===2?.10*Math.sin(t*22)*Math.exp(-A.dt*3):0);V.pr=mix(V.pr,FL.y<-.42?.10:1,1-Math.exp(-dt*14));if(A.dn===2&&A.dt>EVL){if(!A.pull)A.bend+=((.42+.10*Math.sin(t*31))-A.bend)*(1-Math.exp(-dt*22))}else if(!A.pull&&mode!=='hit'&&mode!=='late')A.bend*=Math.exp(-dt*8);if(A.dn===2&&A.dt>EVL&&!A.dq){A.dq=1;shk(.014);ripple(0,0,1.25);for(let i=0;i<26;i++)drop(0,.05,0,1.5,R(.008,.020))}if(A.dn!==2)A.dq=0}
function fishAway(q){if(q){A.fa=1;return}A.fa=0;A.fp=[R(-1.8,1.8),R(-3.2,-1.6)];A.fh=R(0,TAU);A.fv=.35}
function shadowStep(dt){const K=KW[0],wt=mode==='wait'||mode==='bite',t=V.t;let tg,sp=.55;if(wt&&S.g&&S.g.pl){const p=S.g.pl,w=A.w,nx=[...p.f,p.t].map(x=>x/1e3).find(x=>x>w-.12);if(nx!==undefined&&nx-w<1.15){tg=[0,.05];sp=clamp(Math.hypot(A.fp[0],A.fp[1])/Math.max(.16,nx-w),.25,2.6)}}
if(!tg){const a=t*.42+3;tg=[1.55*Math.sin(a),-.9+1.35*Math.cos(a)]}if(A.fa){tg=[A.fp[0]*6+1,A.fp[1]-9];sp=4.5}
const dx=tg[0]-A.fp[0],dz=tg[1]-A.fp[1],h=Math.atan2(dx,dz);let e=((h-A.fh)%TAU+TAU*1.5)%TAU-PI;A.fh+=clamp(e,-5.5*dt,5.5*dt);A.fv+=(sp-A.fv)*(1-Math.exp(-dt*4));A.fp[0]+=Math.sin(A.fh)*A.fv*dt;A.fp[1]+=Math.cos(A.fh)*A.fv*dt;A.sw=(A.sw||0)+dt*(3+A.fv*5);
const on=wt||mode==='ready'||mode==='home'||mode==='cast'||A.fa;K.k=[A.fp[0],A.fp[1],A.fh,A.sw];K.q=[on&&!KO[0].on?.52:0,A.fa?.40:.50,2,.35];
for(const i of[1,2]){const a=t*(.16+.05*i)*(i&1?1:-1)+i*2.4,r=2.6+i*.9,x=r*Math.sin(a),z=-3.4+r*.75*Math.cos(a),q=i&1?1:-1;KW[i].k=[x,z,Math.atan2(Math.cos(a)*q,-.75*Math.sin(a)*q),t*3.2+i];KW[i].q=[mode==='over'||mode==='final'?0:.40+.08*i,.20,i&1?1:0,.6]}
KW[3].q[0]=0}
function koiStep(dt){const K=KO[0],s=A.sz;K.t=A.tier;K.sd=.37*A.tier;K.g=A.tier===3?.55:A.tier===2?.05:0;K.dk=0;
if(A.fly>=0){A.fly+=dt;const f=A.ff,u=A.fly/f.T;if(u<=1.02){const y=-.75*s+(f.h+.75*s)*4*u*(1-u),x=mix(f.x0,f.x1,u),z=mix(f.z0,f.z1,u),vy=(1-2*u),pit=1.28*vy+.16*Math.sin(u*9);K.on=true;K.M=M4.chain(M4.T(x,y,z),M4.Y(f.yaw+.55*(u-.4)),M4.X(-pit),M4.Z(.20*Math.sin(u*5+1)),M4.S(s));const fl=calm.matches?.3:1;K.bd=[.42*Math.sin(u*7.5+.6)*fl,-.62+.55*u,.20*fl,A.fly*13];K.be=[.13*fl,.10+.10*Math.sin(A.fly*8),.10*Math.sin(u*6),.35];
if(u<.85&&!calm.matches){A.dp=(A.dp||0)+dt*90;while(A.dp>1){A.dp--;const q=M4.pt(K.M,[R(-.1,.1),R(-.3,.2),R(-1.5,.7)]);emit({k:Math.random()<.3?3:6,x:q[0],y:q[1],z:q[2],vx:R(-.3,.3),vy:R(-.2,.7),vz:R(-.2,.4),g:7,dr:.3,s:R(.006,.016),c:WC,a:.9,L:R(.4,.9),st:1.2,fi:.01,fo:.2,fl:-.03})}}}}
else if(A.sp>=0&&K.on){const k=EZ.out2(clamp(A.sp)),sp=A.wt-LS.spit,ch=mode==='late'?A.wt:V.t%4+LS.chew,t=V.t,bl=mode==='late'&&sp>-.35&&sp<.30;const y=mix(-1.45,-.30,k)*1+.03*Math.sin(t*2.2),pt=mix(1.35,1.02,k)+(bl?-.10*Math.sin(clamp((sp+.35)/.35)*PI):0)+.04*Math.sin(t*1.7);K.M=M4.chain(M4.T(.02,y,1.0),M4.Y(.34*Math.sin(t*1.9)*(bl?.2:1)),M4.X(-pt),M4.S(s*1.35));const m=ch>LS.chew&&ch<LS.spit-.4?.22*Math.abs(Math.sin((ch-LS.chew)*13)):bl?(sp<0?-.42*clamp((sp+.35)/.3):.35*(1-sp/.3)):0;K.bd=[.10*Math.sin(t*2),-.55,.05,t*4];K.be=[.08,m,0,.5];if(mode==='late')lamp(2,[-.9,1.7,3.6],[1,.84,.58],2.0*k,-.5)}}
function finStep(dt){if(mode!=='final'||A.dr>=0)return;const K=KO[0],t=A.wt,s=1.12,fl=calm.matches?.4:1;K.on=true;if(t<FS.leap){const u=clamp(t/FS.leap),z=mix(2.9,-9.3,Math.pow(u,1.35)),y=-.16*s-.05+.02*Math.sin(t*9);K.M=M4.chain(M4.T(.10*Math.sin(t*3),y,z),M4.Y(PI+.05*Math.sin(t*3)),M4.X(-.03),M4.S(s));K.bd=[0,.0,.26*fl,t*15];K.be=[.10,0,0,.15];WK[0]=0;WK[1]=z-s*.7;WK[2]=5;WK[3]=Math.min(1,t*2.2);A.wp=(A.wp||0)+dt*70*u;while(A.wp>1){A.wp--;const sd=Math.random()<.5?-1:1;emit({k:Math.random()<.4?3:6,x:sd*R(.05,.3)*s,y:.03,z:z-R(-.3,.8)*s,vx:sd*R(.5,2)*u,vy:R(.8,2.4)*u,vz:R(.2,1.6),g:7.5,dr:.4,s:R(.008,.022),c:WC,a:.9,L:R(.4,.9),st:1.4,fi:.01,fo:.2,fl:-.03})}}
else{const u=clamp((t-FS.leap)/(FS.moon-FS.leap)),e=EZ.out2(u),h=t>FS.moon?t-FS.moon:0,y=mix(-.6,HF+1.30,e),z=mix(-9.35,GZ+.55,ss(0,1,u)),pit=mix(1.35,.12,ss(.45,1,u));K.M=M4.chain(M4.T(mix(.0,.05,u),y,z),M4.Y(mix(PI+.35,-1.35+TAU,ss(.0,.75,u))),M4.X(-pit),M4.Z(.25*Math.sin(u*4)),M4.S(s*mix(1,.92,u)));K.bd=[.35*Math.sin(u*8)*(1-u)*fl,mix(.1,-.72,ss(.3,1,u)),mix(.24,.05,u)*fl,t*14];K.be=[.12,.12,.12*Math.sin(u*5),.3];K.dk=.0;if(!h&&Math.random()<dt*140*fl)for(let i=0;i<2;i++){const q=M4.pt(K.M,[R(-.1,.1),R(-.3,.2),R(-1.5,.7)]);emit({k:Math.random()<.35?3:6,x:q[0],y:q[1],z:q[2],vx:R(-.5,.5),vy:R(-1,.6),vz:R(-.2,1),g:7,dr:.3,s:R(.010,.028),c:WC,a:.9,L:R(.4,1),st:1.3,fi:.01,fo:.2,fl:-.03})}}}
const DPTH=[[0,3.9,-27],[0,3.95,-20],[0,3.92,-15],[0,3.85,-12],[0,3.45,-9.4],[0,3.10,-7.0],[.06,3.25,-5.3],[.45,4.05,-5.0],[1.00,5.25,-6.2],[1.05,6.45,-8.6],[.25,7.15,-10.4],[-.95,7.05,-10.9],[-1.75,6.15,-10.2],[-1.85,4.95,-8.9],[-1.25,4.15,-7.9],[-.45,4.05,-7.3],[.02,4.45,-6.9],[.10,4.90,-6.35],[.08,5.00,-5.75]];
let DL=null;function dTab(){const P=DPTH,n=P.length,o=[],cr=(a,b,c,d,t)=>[0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t));for(let i=0;i<n-1;i++)for(let k=0;k<24;k++)o.push(cr(P[Math.max(0,i-1)],P[i],P[i+1],P[Math.min(n-1,i+2)],k/24));o.push(P[n-1]);const L=[0];for(let i=1;i<o.length;i++)L.push(L[i-1]+V3.len(V3.sub(o[i],o[i-1])));DL={o,L,T:L[L.length-1],a:L[5*24+14],b:L[6*24+2]}}
const dAt=s=>{const{o,L,T}=DL;if(s<=0){const d=V3.nz(V3.sub(o[1],o[0]));return V3.add(o[0],d,s)}if(s>=T){const d=V3.nz(V3.sub(o[o.length-1],o[o.length-3]));return V3.add(o[o.length-1],d,s-T)}let a=0,b=L.length-1;while(b-a>1){const m=(a+b)>>1;if(L[m]<=s)a=m;else b=m}return V3.mix(o[a],o[b],(s-L[a])/(L[b]-L[a]||1))};
const DLEN=13.5,DR0=.27,DHS=1.12;
function dragonStep(dt){if(A.dr<0){DG.on=false;return}if(!DL)dTab();if(mode!=='over'||!A.none)A.dr+=dt;if(A.none){DG.on=false;return}const t=A.dr,s1=DL.T,s0=14.2,sh=t<.62?mix(s0,DL.a,1-Math.pow(1-t/.62,2)):t<1.40?mix(DL.a,DL.b,ss(-.6,1.0,(t-.62)/.78)*.9+.1*(t-.62)/.78-ss(-.6,1.0,0)*.9*(1-(t-.62)/.78)):mix(DL.b,s1,(u=>u<1?1-Math.pow(1-u,2.6)*(1+1.2*u):1)(clamp((t-1.40)/2.35))),id=ss(2.6,4.2,t)*(calm.matches?.25:1),tt=V.t;
const C=[];for(let i=0;i<NK;i++){const q=(i-1)/(NK-3),s=sh-DLEN*(1-q),p=dAt(s),w=id*(.05+.10*Math.sin(q*3.1416));C.push([p[0]+w*Math.sin(tt*1.15+q*9),p[1]+w*Math.sin(tt*1.35+q*7+1),p[2]+w*.7*Math.sin(tt*.95+q*8+2)])}
let D=[0,1,0];for(let i=0;i<NK;i++){const a=C[Math.max(0,i-1)],b=C[Math.min(NK-1,i+1)],T=V3.nz(V3.sub(b,a)),q=clamp((i-1)/(NK-3));let n=V3.sub(D,T.map(v=>v*V3.dot(D,T)));n=V3.nz(n);const up=V3.sub([0,1,0],T.map(v=>v*T[1])),l=V3.len(up);if(l>.05)n=V3.nz(V3.mix(n,up.map(v=>v/l),.10+.22*l));D=n;const r=DR0*(q<.62?mix(.16,1,Math.pow(Math.sin(q/.62*PI/2),.85)):mix(1,.80,ss(.62,1,q)));DG.P.set([...C[i],r],i*4);DG.D.set([...n,0],i*4)}
const hp=C[NK-2],T0=V3.nz(V3.sub(C[NK-1],C[NK-4])),ty=V3.nz(V3.sub(V.eye,hp)),lk=Math.max(.75*ss(.50,.80,t)*(1-ss(1.45,1.9,t)),.92*ss(2.35,3.3,t)),f=V3.nz(V3.mix(T0,V3.nz(V3.add(ty,[.10*Math.sin(tt*.7)*id,.06*Math.sin(tt*.9)*id,0])),lk)),up0=V3.nz(V3.mix([DG.D[(NK-2)*4],DG.D[(NK-2)*4+1],DG.D[(NK-2)*4+2]],[0,1,0],lk)),x=V3.nz(V3.x(up0,f)),y=V3.x(f,x);
const RM=(X,Y,Z,p,k=1)=>new Float32Array([X[0]*k,X[1]*k,X[2]*k,0,Y[0]*k,Y[1]*k,Y[2]*k,0,Z[0]*k,Z[1]*k,Z[2]*k,0,p[0],p[1],p[2],1]);DG.H=M4.mul(RM(x,y,f,V3.add(hp,f,-.02),DHS),M4.T(0,-1.46,-2.24));DG.hp=hp;DG.hf=f;
DG.jaw=mix(.18+.10*Math.sin(tt*1.6),1,ss(.42,.72,t)*(1-ss(1.35,1.75,t)))+.55*ss(3.15,3.4,t)*(1-ss(4.0,4.6,t));DG.g=1.5*(1-ss(0,1.6,t))+.10+.05*Math.sin(tt*2);DG.eye=.55+1.3*ss(.3,.7,t)*(1-ss(3.8,5,t))+.25*Math.sin(tt*1.7)*id;
DG.L=[];for(const[q,ph]of[[.74,0],[.42,1.7]]){const i=Math.round(1+q*(NK-3)),c=[DG.P[i*4],DG.P[i*4+1],DG.P[i*4+2]],r=DG.P[i*4+3],n=[DG.D[i*4],DG.D[i*4+1],DG.D[i*4+2]],T=V3.nz([DG.P[i*4+4]-DG.P[i*4-4],DG.P[i*4+5]-DG.P[i*4-3],DG.P[i*4+6]-DG.P[i*4-2]]),X=V3.nz(V3.x(n,T)),N=V3.x(T,X);for(const sd of[1,-1])DG.L.push(M4.chain(RM(X.map(v=>v*sd),N,T,V3.add(V3.add(c,X,sd*r*.62),N,-r*.30),.62),M4.X(.35*Math.sin(tt*1.6+ph+(sd>0?0:2.2))),M4.Z(.15*Math.sin(tt*1.2+ph))))}
{const c=[DG.P[4],DG.P[5],DG.P[6]],n=[DG.D[4],DG.D[5],DG.D[6]],T=V3.nz([DG.P[12]-DG.P[4],DG.P[13]-DG.P[5],DG.P[14]-DG.P[6]]),X=V3.nz(V3.x(n,T));DG.T=M4.mul(RM(X,V3.x(T,X),T,c,.62),M4.Y(.2*Math.sin(tt*2.1)))}
DG.on=true;if(t<4&&!calm.matches){A.df=(A.df||0)+dt*60;while(A.df>1){A.df--;const i=(2+Math.random()*(NK-5))|0;emit({k:Math.random()<.75?1:3,x:DG.P[i*4]+R(-.3,.3),y:DG.P[i*4+1]+R(-.3,.3),z:DG.P[i*4+2]+R(-.3,.3),vx:R(-.6,.6),vy:R(-.4,.8),vz:R(-.4,.6),g:.7,dr:1,s:R(.016,.040),c:[1.3,.9,.36],a:1,L:R(1,2.4),r:R(0,6),w:R(-7,7),st:1.4,fi:.05,fo:.7,fl:-9})}}
lamp(3,V3.add(hp,f,1.2),[1,.70,.36],(.7+1.1*ss(.4,.8,t)*(1-ss(1.6,2.2,t)))*Math.min(1,t*3),-.6)}
function itemStep(dt){if(!IT.on)return;lamp(2,[-1.1,2.1,2.4],[1,.86,.62],2.2*clamp(A.wt/.5),-.5);const n=Math.max(1,Math.ceil(dt/.006)),h=dt/n;for(let i=0;i<n;i++){A.ia[1]+=(-14*Math.sin(A.ia[0])-1.1*A.ia[1])*h;A.ia[0]+=A.ia[1]*h}const L=.62,a=A.ia[0]*A.is,x=.02+Math.sin(a)*L*.55,y=A.iy;A.ix=x;const cr=IT.k==='pxi',sw=V.t*1.3;IT.M=M4.chain(M4.T(x,y,.25),M4.Z(a*.8),M4.Y(cr?.35*Math.sin(sw)*.8:PI+.35+.80*Math.sin(A.wt*1.5+.4)),M4.X(cr?.10:-1.15),M4.T(0,cr?-.40:-.02,cr?-.26:-.46),M4.S(cr?.74:1.02));
if(Math.random()<dt*mix(26,5,clamp(A.wt/3))){const p=M4.pt(IT.M,[R(-.15,.15),-.02,R(-.4,.3)]);emit({k:6,x:p[0],y:p[1],z:p[2],vx:0,vy:-.1,vz:0,g:7,dr:.1,s:R(.008,.015),c:WC,a:1,L:1.1,fi:.01,fo:.05,fl:-.03,bo:3});}if(y>1&&Math.random()<dt*2)ripple(x+R(-.1,.1),.25,.35)}
function sceneStep(dt){for(const r of RPL)r.t+=dt;if(V.wt[0]>0){V.wt[2]+=dt;V.wt[0]=Math.max(0,V.wt[0]-dt*(V.wt[0]>.8?.55:.34))}
if(mode==='wait'||mode==='bite')waiting(dt);rodStep(dt);floatStep(dt);shadowStep(dt);koiStep(dt);finStep(dt);dragonStep(dt);itemStep(dt);
for(let i=BMU.length-1;i>=0;i--){const b=BMU[i];b.t+=dt;if(b.t>b.L){BMU.splice(i,1);continue}const k=Math.sin(b.t/b.L*PI),a=b.a+b.t*.12,c=b.g?[0,HF+1.35,GZ+.1]:[0,1.3,-1.2],l=b.g?8:5;beam(c,[c[0]+Math.sin(a)*l,c[1]+Math.cos(a)*l,c[2]+(b.g?1.5:-.6)],.04,b.g?1.0:.7,[1,.66,.26],.16*k,3,.9,1)}
lamp(0,[FL.x,FL.y+.44,FL.z],[1,.84,.56],FL.on&&FL.y>-.5?.62*V.pr:0,.09);lamp(1,[0,HF+1.95,GZ+.75],[1,.58,.24],1.15*V.bk,-.5);
A.mist-=dt;if(A.mist<=0&&!calm.matches){A.mist=.16;for(let i=0;i<2;i++)emit({k:2,x:R(-1.7,1.7),y:R(.05,.3),z:GZ+R(1.0,1.6),vx:R(-.25,.25),vy:R(.10,.42),vz:R(.10,.55),dr:.4,s:R(.35,.75),gr:R(.16,.34),c:[.34,.35,.36],a:.20*LT.mi,L:R(2.4,4.2),r:R(0,6),w:R(-.2,.2),fi:.9,fo:1.6,fl:-9})}
if(A.foil>0&&!calm.matches){A.foil-=dt;A.fr=(A.fr||0)-dt;while(A.fr<=0&&PT.length<560){A.fr+=.034;emit({k:1,x:R(-3.4,3.4),y:R(6.4,8.4),z:R(-10.5,-3.5),vx:R(-.3,.3),vy:R(-1.0,-.4),vz:R(-.2,.3),g:.35,dr:.7,s:R(.022,.050),c:[1.30,.90,.36],a:1,L:R(3,5.5),r:R(0,6),w:R(-7,7),fi:.3,fo:1,fl:-.03})}}
if(WX.r>.5){if(!calm.matches&&PT.length<700)for(let i=0;i<2;i++)if(Math.random()<dt*22)emit({k:6,x:R(-3,3),y:.02,z:R(-6,V.eye[2]-1),vx:R(-.2,.2),vy:R(.7,1.5),vz:R(-.2,.2),g:7.5,dr:.3,s:R(.005,.010),c:WC,a:.8,L:R(.25,.5),st:1.3,fi:.01,fo:.15,fl:-.03});const q=CALM.includes(mode);A.th-=dt;if(A.th<=0){A.th=R(13,28);if(q){sfx.thunder();if(!calm.matches)lensWet(.22)}}}
if(!calm.matches&&Math.random()<dt*(WX.k===2?0:WX.k===1?1.2:3.2)&&mode!=='final')emit({k:0,x:R(-2.6,2.6),y:R(.3,2.2),z:R(-7,-1),vx:R(-.12,.12),vy:R(-.03,.10),vz:R(-.1,.1),dr:.1,s:R(.012,.022),c:[1.5,1.05,.35],a:.75,L:R(2.5,5),fi:1,fo:1.4,fl:-9})}
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{fit($('hN'),15);fit($('hA'),15);fit($('padT'),15);for(const[q,m]of[['.big',22],['.pri',14],['.ph h2',20]])for(const e of document.querySelectorAll(q))fit(e,m)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e&&e.textContent!==t)e.textContent=t};
const parts=(e,L)=>{if(typeof e==='string')e=$(e);if(!e)return;L=L.filter(t=>t);const k=L.join('\u0001');if(e.dataset.k===k)return;e.dataset.k=k;e.replaceChildren(...L.map(t=>el('span','nb',t)))};
let uiKey='',showNm=false;
const two=n=>CJK[n-1].replace(/^二$/,'两');
const PCOL=[[.020,.400,.190],[.640,.640,.600],[.030,.190,.620],[.900,.300,.020],[.360,.090,.560],[.030,.520,.560],[.860,.600,.030],[.820,.240,.420],[.380,.560,.050],[.170,.160,.190]];
const hue=i=>'rgb('+PCOL[i%10].map(v=>Math.round(255*Math.pow(clamp(v*1.25),1/2.2)))+')',chip=i=>{const e=el('u');e.style.background=hue(i);return e};
const GOT=['草鞋','螃蟹'],resT=(r,j)=>r[0]===1?kg(r[2])+' 斤':r[0]===0?'提早了':'太慢了';
const nxt=()=>{const g=S.g;return g.i+1<turns(g)?(g.n===1?'第 '+(g.i+2)+' 竿':'轮到 '+nameOf(seatOf(g,g.i+1))):bestOf(g)?(g.n===1?'最大那条，跃龙门':'看谁跃龙门'):'看成绩'};
const place=()=>{const g=S.g,L=rankOf(g),k=L.findIndex(x=>x.i===g.i);return g.n===1?'第 '+(g.i+1)+' 竿，一共三竿':g.rs.length<2?'第一条，后面的人来追':k===0?'现在第一':'现在第 '+(k+1)};
const ui={
hide(){$('say').textContent='';B.classList.remove('q')},
arm(){txt('tip','按住了，等它整个沉下去')},
sunk(){txt('tip','')},
num(w){const e=$('wN');if(e)e.textContent=kg(w)},
stamp(w,t,ms){const p=$('wg');if(!p)return;p.classList.add('on');p.dataset.t=t;txt('wT',TNM[t]);parts('wS',[sec(ms)+' 秒提竿，',place()]);txt('say',nameOf(seatOf(S.g,S.g.i))+' 钓到 '+kg(w)+' 斤');measure()},
stamp0(k,ms,j){const p=$('bd');if(!p)return;p.classList.add('on');if(k===0){txt('bdT','提早了');parts('bdS',['鱼还没咬钩，早了 '+sec(ms)+' 秒，','钓到一只'+GOT[j]])}else{txt('bdT','太慢了');parts('bdS',['鱼把饵吃光，','还喷你一脸水'])}txt('say',nameOf(seatOf(S.g,S.g.i))+' '+$('bdT').textContent);fits()},
next(){for(const e of $('panel').querySelectorAll('.wt'))e.classList.remove('wt')},
champ(){const i=$('stI');if(!i)return;i.classList.add('on');$('panel').querySelector('.plt').classList.add('on');fits()}};
const nbs=t=>{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));return q};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(nbs(t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=64;q.value=S.nm[i]||'';q.placeholder=CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';const fx=e=>{const v=cutN(q.value,8);if(v!==q.value&&!(e&&e.isComposing))q.value=v;S.nm[i]=v;save()};q.oninput=fx;q.addEventListener('compositionend',()=>fx());q.onchange=()=>fx();q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(chip(i),q);w.append(l)}return w}
const wins=g=>rankOf(g).filter(x=>x.r[0]===1&&x.r[2]===rankOf(g)[0].r[2]);
const VIEW={
home(p){const g=S.g,go2=!!g&&g.ph!=='over'&&g.ph!=='final',t2=el('img','ttl2');t2.decoding='sync';t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ld=el('p','lead');
const st=btn('','pri',()=>{if(busy)return;sfx.swish();S.g=null;start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));tg.textContent=showNm?'收起名字':'照座位写名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人钓三竿':two(S.n)+'个人，开始';measure()};
ld.append(...['手机就是鱼竿，静静等。','鱼一咬钩，马上往上一提。','提早了、太慢了，都跑掉，','钓到最大条的赢！'].map(t=>el('span','nb',t)));
for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));
const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,nm);
if(go2){const q=btn('接着玩','pri',()=>{if(busy)return;sfx.swish();S.hm=0;busy=true;let z=0;const f=()=>{if(z++)return;cutTo(()=>{ui.hide();enter()})};askMotion().then(f,f)});p.append(q,acts(st));st.className=''}else p.append(st);re()},
ready(){const g=S.g,b=bestOf(g),fg=!sens();txt('hT',g.n===1?'第 '+(g.i+1)+' 竿'+(S.best?'，最高 '+kg(S.best)+' 斤':''):b?'现在最大：'+nameOf(b.p)+' '+kg(b.r[2])+' 斤':g.rd>1&&!g.i?'第 '+g.rd+' 局':g.i?'还没有人钓到':'旁边的人可以乱喊「拉！」');txt('hN',g.n===1?'一个人钓三竿':g.i?'轮到 '+nameOf(seatOf(g,g.i)):nameOf(seatOf(g,0))+' 先来');txt('hA',fg?'按住不放，一咬钩就放手':'手机拿平，像拿着鱼竿');txt('padT','按住，甩竿');const m=$('fgB');m.hidden=!(TS.ue>0&&performance.now()-TS.ue<5e3);m.textContent=S.fg?'改用手机提':'改用手指'},
cast(){txt('hN','');B.classList.add('q');txt('tip',sens()?'':'手指别放开')},
wait(){txt('tip',!A.arm?'手指按住画面':S.ok<6?(A.fgm?'手指别放开，等它整个沉下去':'别动，等它整个沉下去'):'')},
hit(p){const g=S.g,w=el('div','wg'),n=el('div','wnm'),b=el('b',null,'0.0'),k=el('i',null,'斤'),t=el('em'),s=el('span','sub');w.id='wg';b.id='wN';t.id='wT';s.id='wS';n.append(b,k);w.append(t,n,s);p.append(w,btn(nxt(),'pri wt',()=>goNext()))},
early(p){this.bad(p)},late(p){this.bad(p)},
bad(p){const w=el('div','bd'),b=el('b'),s=el('span','sub');w.id='bd';b.id='bdT';s.id='bdS';w.append(b,s);p.append(w,btn(nxt(),'pri wt',()=>goNext()))},
final(p){const g=S.g,x=A.fin,L=wins(g),w=el('div','stb'),i=el('img','stm'),q=el('div','plt'),b=el('b','big',g.n===1?kg(x.r[2])+' 斤':L.map(v=>nameOf(v.p)).join('、')),s=el('span','sub');i.id='stI';i.decoding='sync';i.src='./yue.webp';i.alt='跃过龙门';parts(s,g.n===1?['三竿里最大的一条']:[kg(x.r[2])+' 斤，',sec(x.r[1])+' 秒提竿']);q.append(b,s);w.append(i,q);p.append(w,btn('看排名','pri wt',()=>{if(A.nx)toOver()}))},
over(p){const g=S.g,solo=g.n===1,L=rankOf(g),b=bestOf(g);p.append(head(b?(solo?kg(b.r[2])+' 斤':wins(g).map(v=>nameOf(v.p)).join('、')+' 最大条'):'一条都没有钓到',b?(solo?(b.r[2]>=S.best?'最高纪录':'最高 '+kg(S.best)+' 斤'):kg(b.r[2])+' 斤，'+sec(b.r[1])+' 秒提竿'):solo?'鱼在笑你':'鱼在笑你们','' ));if(!solo&&b)p.lastChild.append(el('p','last',nameOf(L[L.length-1].p)+' 垫底'));
const l=el('div','lst');(solo?g.rs.map((r,i)=>({i,p:0,r})):L).forEach((x,k)=>{const lo=!solo&&g.n>1&&k===L.length-1&&!!b,e=el('p',!k&&b&&!solo?'wn':lo?'lo':''),c=g.sc[x.p];e.append(...(solo?[]:[chip(x.p)]),el('b',null,solo?'第 '+(x.i+1)+' 竿':nameOf(x.p)));if(lo)e.append(el('i',null,'垫底'));else if(!solo&&g.rd>1&&c)e.append(el('span',null,'赢过 '+c+' 次'));e.append(el('strong',null,resT(x.r)));l.append(e)});l.onscroll=()=>more(l);p.append(l);
p.append(btn('再来一局','pri',again),acts(btn('换人数','',()=>{if(A.wt<.5)return;sfx.ui();goHome(true)})))}};
function goHome(end){if(busy&&!end)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home');sfx.amb(.35)})}
function homeSet(){setWx(fair(3));fresh();rodSet();mood(1,1,1,1);A.dy=A.dv=0;A.dn=0}
function setM(m){mode=m;B.dataset.m=m;if(m!=='home'){delete B.dataset.n;showNm=false}padOff();const p=$('panel');p.replaceChildren();p.className='panel';VIEW[m]&&VIEW[m](p);if(m!==uiKey){void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),2300)}
const HD={on:false,id:null,up:0,y:0};
const hdOn=(id,y)=>{HD.on=true;HD.id=id;HD.y=y},hdOff=t=>{if(!HD.on)return;HD.on=false;HD.id=null;HD.up=t;if((mode==='wait'||mode==='bite')&&A.fgm&&A.arm&&!A.pull)yank(t)};
const stp=e=>{const n=performance.now(),t=e.timeStamp;return Math.abs(t-n)<1500?t:n};
const PADT=.45;let padI=null,padK=0;
const padOff=()=>{padI=null;padK=0;$('pad').classList.remove('hold')};
$('pad').addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button||padI!==null)return;e.preventDefault();audioOn();padI=e.pointerId;padK=0;hdOn(e.pointerId,e.clientY);$('pad').classList.add('hold');sfx.ui()});
addEventListener('pointerup',e=>{if(e.pointerId===padI)padOff();if(e.pointerId===HD.id)hdOff(stp(e))});
addEventListener('pointercancel',e=>{if(e.pointerId===padI)padOff();if(e.pointerId===HD.id){HD.on=false;HD.id=null;if((mode==='wait'||mode==='bite')&&A.fgm&&!A.pull){toReady();toast('这一竿重新来')}}});
addEventListener('pointermove',e=>{if(e.pointerId===HD.id&&HD.on&&A.fgm&&(mode==='wait'||mode==='bite')&&A.arm&&!A.pull&&HD.y-e.clientY>38)yank(stp(e))});
$('pad').addEventListener('click',e=>{if(e.detail===0){audioOn();padGo()}});
function padGo(){padOff();if(mode==='ready')begin()}
$('fgB').onclick=()=>{S.fg=S.fg?0:1;save();sfx.ui();setM('ready')};
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;if(['hit','early','late','final'].includes(mode)){if(A.nx&&A.wt>.3)mode==='final'?toOver():goNext();return}if(['cast','wait','bite'].includes(mode)&&!HD.on)hdOn(e.pointerId,e.clientY)});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{const t=e.target;if((t===cv||t.closest&&t.closest('#pad')||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
const BX=[0,0,1,1],insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),wd=wide(),tr=getComputedStyle(pe).transform,my=tr&&tr!=='none'?new DOMMatrixReadOnly(tr).m42:0,r=pe.getBoundingClientRect(),cs=getComputedStyle(pe),has=pe.children.length>0;
BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wd?52+IN[0]:$('ttl').getBoundingClientRect().bottom||60):52+IN[0];BX[3]=h-8-IN[2];if(has){if(wd){if(r.width<w*.8)BX[2]=r.left+(parseFloat(cs.paddingLeft)||40)-14}else BX[3]=r.top-my+(parseFloat(cs.paddingTop)||0)-2}if(BX[3]-BX[1]<120)BX[1]=Math.max(0,BX[3]-120)}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const look=(e,t,fov=.86,ox=0,oy=0,roll=0)=>{const d=V3.sub(e,t),l=V3.len(d);return[Math.asin(clamp(d[1]/l,-1,1)),Math.atan2(d[0],d[2]),l,...t,fov,ox,oy,roll]};
const GATE=[[-2.5,HF+4.35,GZ],[2.5,HF+4.35,GZ],[-2.5,HF,GZ],[2.5,HF,GZ],[-1.6,.1,GZ+1],[1.6,.1,GZ+1]];
function shotOf(){const t=V.t,q=calm.matches?0:1,sw=(a,f,s=0)=>a*q*Math.sin(t*f+s),wd=wide(),as=G.cw/G.ch,nar=clamp((.62-as)/.16),m=TS.sh;
const base=(z=0,y=0)=>look([sw(.05,.31)+m[0]*.10,1.15+y+sw(.02,.43),4.2-z],[sw(.03,.27),wd?1.18:1.05,0],wd?.70:.86,0,wd?.01:-.04);
if(mode==='home'||mode==='over'&&A.none){if(A.none&&mode==='over')return fitCam({el:.06,az:sw(.10,.3),tgt:[0,.7,.9],fov:.70,pts:[[-.75,0,1],[.75,0,1],[0,1.35,1],[0,-.05,1.4]],box:[BX[0]+6,BX[1]+8,BX[2]-6,BX[3]-6]});return fitCam({el:.045+sw(.012,.21),az:sw(.085,.17),tgt:[0,2.6,-6],fov:wd?.72:.80,pts:[...GATE,[0,-.15,.1]],box:[BX[0]+4,BX[1]+2,BX[2]-4,BX[3]-2]})}
if(mode==='ready')return look([sw(.12,.23),1.32,4.9],[0,1.35,0],wd?.70:.86,wd?.06:0,wd?-.06:-.02);
if(mode==='cast')return base(-.25*(1-clamp(A.wt/1.1)));
if(mode==='wait')return base(mix(0,.55,ss(0,9,A.w)));
if(mode==='bite')return base(.55);
if(mode==='hit'){const s=A.sz,k=ss(TB,TB+.5,A.wt),d=mix(4.2,mix(4.0,5.15,clamp((s-.36)/.48)),k);return look([sw(.05,.4)+.10*k,mix(1.15,.98,k),d-.55*A.zm/.07*(1-k)],[.02*k,mix(1.05,wd?1.30:1.42,k),0],mix(wd?.70:.86,wd?.72:.80,k),wd?.22*k:0,wd?mix(.01,-.06,k):mix(-.04,.10,k))}
if(mode==='early')return look([sw(.05,.4),1.12,3.55],[0,1.02,0],wd?.72:.74,wd?.22:0,wd?0:.12);
if(mode==='late'){const k=ss(.3,1.1,A.wt);return look([sw(.03,.5),mix(1.15,.80,k),mix(4.2,3.75,k)],[0,mix(1.05,.50,k),.6*k],mix(wd?.70:.86,.70,k),wd?.24*k:0,wd?.02:mix(-.04,.30,k))}
if(mode==='final'||mode==='over'){const T=A.wt;if(mode==='final'&&A.dr<0){if(T<FS.leap){const u=clamp(T/FS.leap),z=mix(2.9,-9.3,Math.pow(u,1.35));return look([mix(.9,.30,u),mix(1.0,.72,u),Math.max(z+3.3,-5.2)],[0,mix(.75,1.55,u*u),z-5],.86,0,wd?0:.02)}
const k=ss(FS.leap,FS.moon,T);return look([mix(.30,0,k),mix(.72,1.05,k),mix(-5.2,wd?-1.0:-1.5,k)],[0,mix(1.9,HF+1.0,k),mix(-10.8,GZ,k)],.86,0,wd?0:mix(.0,.02,k))}
const t2=A.dr,h=DG.hp||[0,4,-8];if(mode==='final'){const k=ss(1.3,3.4,t2),n=ss(FS.name-FS.boom-.7,FS.name-FS.boom+.5,t2),f=.42*ss(.35,.9,t2)*(1-ss(2.2,3.2,t2)),y=mix(HF+1.0,wd?3.9:4.5,k);return look([mix(0,.22,k)+sw(.10,.3)*k,mix(1.05,1.10,k),mix(wd?-1.0:-1.5,wd?1.6:3.7,k)],[h[0]*f*1.4,mix(y,h[1],f*.8),mix(GZ,-9,k)],mix(.86,.82,k),wd?-.30*n:0,wd?-.08:mix(-.10,.27,n))}
return fitCam({el:-.10+sw(.012,.2),az:sw(.13,.15),tgt:[0,4,-9],fov:.78,pts:[[-2.45,7.7,-11],[2.45,7.7,-11],[-2.2,2.7,-10],[2.2,2.7,-10],[0,6.4,-6.4]],box:[BX[0]+4,BX[1]+2,BX[2]-4,BX[3]-2]})}
return base()}
function camera(dt){const T=mode==='hit'?(A.wt<TB?.10:.34):mode==='final'?.30:mode==='wait'||mode==='bite'?.6:mode==='late'?.4:mode==='cast'?.35:.7,c=shotOf(),cut=!CM.k||CM.cut;CM.cut=0;camTo(c,cut?0:T,dt);A.shake*=Math.exp(-dt*5.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function step(dt){NOW+=dt*1000;A.ts=calm.matches?1:mode==='hit'&&A.wt>TB?.66:mode==='final'&&A.wt>FS.leap?(A.wt>FS.moon&&A.wt<FS.boom?.10:.70):1;V.t+=dt;A.wt+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);V.mi=mix(V.mi,LT.mi,e);V.rad*=Math.exp(-dt*4.5);if(V.rad<.002)V.rad=0;V.vig=mix(V.vig,mode==='wait'||mode==='bite'?.62:.42,1-Math.exp(-dt*1.2));
if(padI!==null){padK+=dt/PADT;$('pad').style.setProperty('--k',clamp(padK).toFixed(3));if(padK>=1)padGo()}else if($('pad').style.getPropertyValue('--k')!=='0')$('pad').style.setProperty('--k','0');
sceneStep(dt);stepP(dt*A.ts);camera(dt)}
const PQ={s:0,n:0,b:0,o:1,off:0,g:0,r:0};
function paceQ(raw){if(raw>.2||document.hidden)return;raw=Math.min(raw,.045);PQ.s=mix(PQ.s||raw,raw,.05);if(++PQ.n<90)return;PQ.n=0;if(PQ.s<=.0205){PQ.b=0;if(PQ.s<.0182&&G.scale<1&&PQ.r<2&&++PQ.g>3){PQ.g=0;PQ.r++;G.scale=Math.min(1,G.scale/.8)}return}PQ.g=0;if(PQ.off){if(PQ.s>.038)PQ.off=PQ.b=0;return}if(PQ.b&&PQ.s>PQ.b*.93){G.scale=PQ.o;PQ.off=1;PQ.s=0;return}if(G.scale>.5){PQ.b=PQ.s;PQ.o=G.scale;G.scale=Math.max(.5,G.scale*.80);PQ.s=0}}
let last=0;const CALM=['home','ready','over'];
function frame(t){requestAnimationFrame(frame);const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode)&&(mode!=='over'||A.wt>1))upZ();if(!gl||gl.isContextLost())return;const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);draw();paceQ(raw)}
const sndS=typeof YSnd!=='undefined'?new YSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb(.35);if(sndS.wx)sndS.wx(WX.k)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
$('bSnd').onclick=()=>{S.snd=S.snd?0:1;save();sndBtn();audioOn();if(sndS)sndS.set(!!S.snd);sfx.ui()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('shEnd').hidden=!S.g||mode==='home'||mode==='over';$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus();$('bRule').blur()};$('shX').onclick=shut;$('shEnd').onclick=()=>{shut();goHome(true)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.target.tagName==='INPUT'||e.target.tagName==='BUTTON')return;if(e.key==='Enter'||e.key===' '){e.preventDefault();if(e.repeat)return;audioOn();if(mode==='ready'){hdOn('k',0);begin()}else if(['cast','wait','bite'].includes(mode)){if(!HD.on)hdOn('k',0)}else if(mode==='final'){if(A.nx)toOver()}else if(['hit','early','late'].includes(mode))goNext()}});
addEventListener('keyup',e=>{if((e.key==='Enter'||e.key===' ')&&HD.id==='k')hdOff(stp(e))});
addEventListener('resize',()=>{resize();measure();fits();CM.cut=1});addEventListener('blur',()=>{if(HD.on&&A.fgm&&(mode==='wait'||mode==='bite')&&!A.pull){HD.on=false;HD.id=null;toReady()}});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){HD.on=false;HD.id=null;pauseIt();save()}});
function warm(){const g=S.g;fresh();rodSet();KO[0].on=true;A.fly=.5;A.ff={T:2,h:1.6,x0:0,x1:.1,z0:0,z1:.3,yaw:-1.1};IT.on=true;IT.k='xie';IT.M=M4.T(0,1,0);for(const c of CR)Object.assign(c,{on:true,x:0,z:0,r:.4,h:.6,k:1,br:.2,sd:.2,a:1});V.wt=[.4,3,.2];V.rad=.01;V.wv=[.5,.5,.2,.01];WK[3]=.3;beam([0,1,0],[0,2,0],.1,.2,[1,.6,.2],.2);for(let j=0;j<7;j++)emit({k:j,x:0,y:1,z:.4,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});ripple(0,0,.001);measure();step(.016);draw();if(DG.on=!!G.dm,G.dm){A.dr=1;dragonStep(.01);draw()}fresh();V.wt=[0,0,0];mode='boot';CM.k=null;S.g=g}
const PIC=[],redo=e=>{const t=e.target;if(t&&t.tagName==='IMG'&&(t.again=(t.again||0)+1)<4)setTimeout(()=>{t.src=t.src},800*t.again)};addEventListener('error',redo,true);
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
{const i=new Image();i.onerror=redo;i.src='./yue.webp';PIC.push(i)}picZ(PIC);resize();try{warm()}catch(e){console.error('热身：'+e.message+(e.stack||'').slice(0,300))}
if(S.g&&S.g.ph!=='ready'&&!S.hm&&Date.now()-S.end<9e5&&Date.now()>=S.end-6e4&&(S.g.ph==='over'||S.g.ph==='final'))toOver(1);else{homeSet();setM('home')}CM.k=null;longLoad();
const w=el('div','wrm');w.innerHTML='<div class="wg on" data-t="2" style="visibility:visible"><em>铜银金龙鲤</em><div class="wnm"><b>0123456789.</b><i>斤</i></div></div><div class="bd on"><b>提早了太慢</b></div><button class="pri">轮到看谁跃龙门</button>';B.append(w);requestAnimationFrame(()=>requestAnimationFrame(t=>{w.remove();last=t;$('load').classList.add('off');frame(t)}))}
boot();
})();
