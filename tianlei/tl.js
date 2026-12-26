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
class Mesh{
constructor(){this.v=[];this.i=[]}
vt(p,n,u=0,v=0,m=0,ao=1){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m,ao);return this.v.length/10-1}
q(a,b,c,d){this.i.push(a,b,c,c,b,d);return this}
lathe(P,n=48,o={}){const L=P.length,T=[],cr=o.cr==null?.72:o.cr;for(let i=0;i<L-1;i++){const dx=P[i+1][0]-P[i][0],dy=P[i+1][1]-P[i][1],l=Math.hypot(dx,dy)||1;T.push([dy/l,-dx/l])}
for(let i=0;i<L-1;i++){const N=[-1,1].map(e=>{const a=T[i],b=T[i+e];if(!b||a[0]*b[0]+a[1]*b[1]<cr)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y)||1;return[x/l,y/l]}),r0=[];
for(let e=0;e<2;e++){const p=P[i+e];for(let k=0;k<=n;k++){const a=k/n*TAU,s=Math.sin(a),c=Math.cos(a),r=p[0]*(o.f?o.f(a,p[1]):1);r0.push(this.vt([s*r,p[1],c*r],[s*N[e][0],N[e][1],c*N[e][0]],k/n,p[1],P[i][2]??(o.m||0),p[3]??1))}}
for(let k=0;k<n;k++)this.q(r0[k],r0[k+1],r0[n+1+k],r0[n+2+k])}return this}
up(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:this.i.length,b}}}
const qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],qa=(x,a)=>{const s=Math.sin(a/2);return[x[0]*s,x[1]*s,x[2]*s,Math.cos(a/2)]};
const CZ=3.4;
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[6];uniform vec3 uLc[6],uCam,uKey,uKeyC,uCo;uniform sampler2D uNz;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.5*g.x*g.x)*(1.-.6*g.y*g.y);}
vec3 env(vec3 d,float f){vec3 L=mix(vec3(.030,.020,.012),vec3(.0070,.0085,.0135),smoothstep(-.65,.35,d.z));L+=uCo*.050*smoothstep(-.15,-1.,d.z);
L+=vec3(1.,.93,.82)*2.10*bx(d,normalize(vec3(-.62,.52,.58)),normalize(vec3(.64,.77,0.)),vec2(.80,.17),.06+f);
L+=vec3(1.,.88,.70)*1.30*bx(d,normalize(vec3(.74,-.46,.48)),normalize(vec3(.53,.85,0.)),vec2(.70,.065),.05+f);
L+=vec3(.86,.92,1.)*.42*bx(d,normalize(vec3(.20,.52,.83)),vec3(1.,0.,0.),vec2(.55,.10),.12+f);
return L*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<6;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<6;i++){vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.05;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.80+.20,0.)/r2;}return o*.30;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};
vec3 lit(Sf s,vec3 w){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.0)*so;
c+=s.alb*(mix(vec3(.090,.060,.036),vec3(.070,.078,.096),N.z*.5+.5)*uAmb+dif(w,N))*s.ao;
c+=uKeyC*nl*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.4);
return c+s.em;}`;
const N3S=64;
const FN3=HEAD+`in vec2 u;out vec4 o;uniform float uZ;
vec3 h3(ivec3 q,int m,uint s){q=ivec3((q.x%m+m)%m,(q.y%m+m)%m,(q.z%m+m)%m);uvec3 v=uvec3(q)*uvec3(1597334673u,3812015801u,2798796415u)+s*1013u;uint n=v.x^v.y^v.z;n^=n>>15;n*=2246822519u;n^=n>>13;uvec3 r=n*uvec3(1597334673u,3812015801u,2798796415u);return vec3(r>>8)/16777215.;}
float wo(vec3 p,int m,uint s){p*=float(m);ivec3 i=ivec3(floor(p));vec3 f=fract(p);float d=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 g=ivec3(x,y,z);vec3 r=vec3(g)+h3(i+g,m,s)-f;d=min(d,dot(r,r));}return 1.-min(sqrt(d),1.);}
float gr(ivec3 c,vec3 f,int m,uint s){vec3 g=h3(c,m,s)*2.-1.;return dot(g,f);}
float pe(vec3 p,int m,uint s){p*=float(m);ivec3 i=ivec3(floor(p));vec3 f=fract(p),w=f*f*f*(f*(f*6.-15.)+10.);float r[8];for(int k=0;k<8;k++){ivec3 g=ivec3(k&1,(k>>1)&1,(k>>2)&1);r[k]=gr(i+g,f-vec3(g),m,s);}
return mix(mix(mix(r[0],r[1],w.x),mix(r[2],r[3],w.x),w.y),mix(mix(r[4],r[5],w.x),mix(r[6],r[7],w.x),w.y),w.z);}
float pf(vec3 p,int m,uint s){float a=1.,r=0.,w=0.;for(int i=0;i<4;i++){r+=a*pe(p,m,s+uint(i));w+=a;a*=.5;m*=2;}return clamp(r/w*1.15+.5,0.,1.);}
void main(){vec3 p=vec3(u,uZ);o=vec4(wo(p,4,11u),wo(p,7,31u),wo(p,13,53u),pf(p,3,71u));}`;
const FPR=`float fbn(vec2 p){return texture(uNz,p).w;}
vec2 fing(vec2 p){vec2 w=vec2(texture(uNz,p*.21+.13).x,texture(uNz,p*.21+.57).y)-.5;vec2 e=p/vec2(.43,.60);float sh=smoothstep(1.03,.90,length(e+w*.22));vec2 q=p+w*.105;q.x*=1.16;q.y-=.055;
float r=length(q*vec2(1.,.86)),a=atan(q.x,q.y),c1=r+.026624*a/3.14159,c2=length(q-vec2(.02,-.78))-.42,m=smoothstep(-.02,-.36,q.y);float d=mix(c1,c2*.86,m);
float k=sin(d*118.),br=texture(uNz,p*1.3+.31).z;float g=smoothstep(-.30,.42,k+(br-.5)*1.3);g*=smoothstep(.20,.42,texture(uNz,p*2.7).x+.18);return vec2(g*sh,sh);}`;
const FG=HEAD+ENV+`in vec3 vL,vW,vN;in vec4 vC,vQ;out vec4 o;uniform float uFade;
float vn2(vec2 p){return texture(uNz,p*.06).x*.5+texture(uNz,p*.13).y*.5;}
vec3 wrot(vec3 n){return n+2.*cross(vQ.xyz,cross(vQ.xyz,n)+vQ.w*n);}
void main(){vec3 N=normalize(vN);int m=int(vC.z+.5);vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 lp=vL*1.2;vec3 q1=tri(lp*1.3,aw)-.5,q2=tri(lp*5.3+.37,aw)-.5;Sf s;s.ao=vC.w;s.em=vec3(0.);s.alb=vec3(0.);float th=length(vL.xz);
s.F0=vec3(1.,.715,.30)*(.94+.35*q1.x);s.F0=mix(s.F0*vec3(.50,.32,.20),s.F0,smoothstep(.15,.85,s.ao));s.ro=.225+q1.z*.12+q2.y*.05;
if(m==5){vec2 q=vL.xz,b=abs(q);float sq=max(b.x,b.y);if(sq<.25)discard;if(abs(vL.y)>.05&&th<.86){vec2 sd=b.x>b.y?vec2(sign(q.x),0.):vec2(0.,sign(q.y));float e=smoothstep(.25,.29,sq)*smoothstep(.40,.35,sq),t=smoothstep(.33,.36,sq)*smoothstep(.42,.37,sq);vec3 n=vec3(q.x*.42,0.,q.y*.42);n.xz+=sd*(t*1.1);float a=abs(fract(atan(q.x,q.y)/1.5708+.5)-.5)*2.,w=smoothstep(.48,.52,th)*smoothstep(.80,.76,th)*smoothstep(.62,.45,a),z=w*(vn2(q*9.)-.5);n.xz+=vec2(z,-z)*1.3;N=normalize(N+wrot(n));s.F0*=mix(1.,.62,w*.5+t*.2);s.ro=mix(s.ro,.30,w);}}
s.N=normalize(N+(q1*.7+q2*.6)*.036);o=vec4(lit(s,vW)*uDim*uFade,uFade);}`;
const VB=HEAD+`in vec4 aP,aN,aC;uniform mat4 uVP;uniform float uAs,uTf,uPx;out vec4 c;out float x;void main(){vec4 q=uVP*vec4(aP.xyz,1.),z=uVP*vec4(aP.xyz+aN.xyz*.01,1.);vec2 d=(z.xy/max(z.w,.05)-q.xy/max(q.w,.05))*vec2(uAs,1.);float l=length(d);d=l>1e-7?d/l:vec2(0.,1.);float w=aN.w/(uTf*max(q.w,.05)),W=max(w,uPx);q.xy+=vec2(-d.y/uAs,d.x)*aP.w*W*5.*q.w;x=aP.w*5.;c=vec4(aC.rgb*pow(w/W,.85)*smoothstep(.15,.5,q.w),aC.w);gl_Position=q;}`;
const FB=HEAD+`in vec4 c;in float x;out vec4 o;void main(){float a=x*x,k=exp(-a*1.9)+.13*exp(-abs(x)*1.15)*(1.-abs(x)/5.);o=vec4(c.rgb*k,0.);}`;
const BMAX=14000,BV=new Float32Array(BMAX*12);let bn=0;
const bput=(p,s,t,w,r,g,b,u)=>{if(bn>=BMAX)return;const o=bn*12;BV[o]=p[0];BV[o+1]=p[1];BV[o+2]=p[2];BV[o+3]=s;BV[o+4]=t[0];BV[o+5]=t[1];BV[o+6]=t[2];BV[o+7]=w;BV[o+8]=r;BV[o+9]=g;BV[o+10]=b;BV[o+11]=u;bn++};
function strip(P,w0,w1,I0,I1,c,to=1){const n=P.length;if(n<2||to<=0)return;const e=Math.min(n-1,Math.ceil((n-1)*to));for(let i=0;i<=e;i++){const a=P[i?i-1:0],b=P[i<n-1?i+1:i],k=i/(n-1),w=w0+(w1-w0)*k,I=I0+(I1-I0)*k,t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];if(!i)bput(P[i],-1,t,w,0,0,0,k);bput(P[i],-1,t,w,c[0]*I,c[1]*I,c[2]*I,k);bput(P[i],1,t,w,c[0]*I,c[1]*I,c[2]*I,k);if(i===e)bput(P[i],1,t,w,0,0,0,k)}}
function zig(a,b,k,am){let P=[a,b];for(let j=0;j<k;j++){const Q=[P[0]];for(let i=1;i<P.length;i++){const p=P[i-1],q=P[i],dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=Math.hypot(dx,dy,dz)||1e-6;let x=R(-1,1),y=R(-1,1),z=R(-1,1);const d=(x*dx+y*dy+z*dz)/(l*l);x-=dx*d;y-=dy*d;z-=dz*d;const s=l*am;Q.push([(p[0]+q[0])/2+x*s,(p[1]+q[1])/2+y*s,(p[2]+q[2])/2+z*s],q)}P=Q}return P}
function zigs(S,k,am){let o=[S[0]];for(let i=1;i<S.length;i++)o=o.concat(zig(S[i-1],S[i],k,am).slice(1));return o}
const bez=(a,c,b,n)=>Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return[0,1,2].map(j=>u*u*a[j]+2*u*t*c[j]+t*t*b[j])});
function twigs(o,P,n,L,w,I,dep=1,sp=.75){for(let i=0;i<n;i++){const k=Math.floor(R(.06,.9)*(P.length-2))+1,p=P[k],q=P[Math.min(P.length-1,k+2)],t=V3.nz(V3.sub(q,p)),r=V3.nz([R(-1,1),R(-1,1),R(-1,1)*.6]),d=V3.nz(V3.add(t,r,sp*R(.6,1.3))),l=L*R(.35,1)*(1-k/P.length*.55),z=zig(p,V3.add(p,d,l),4,.17);o.push([z,w,w*.25,I,0]);if(dep>0&&l>L*.4)twigs(o,z,2,l*.55,w*.6,I*.6,dep-1,sp)}return o}
const flush=(o,c,g=1,to=1)=>{for(const q of o)strip(q[0],q[1],q[2],q[3]*g,q[4]*g,c,to)};
class Fern{
constructor(x,y,w,h,q=1){this.x=x;this.y=y;const s=Math.min(w,h),st=this.st=Math.max(5,s*.0165)*q,m=st*3;this.X=[x];this.Y=[y];this.P=[-1];this.D=[0];this.K=[0];this.T=[];this.done=false;this.g=0;const n=Math.min(1700,Math.round(w*h/(st*st)*.21));this.dk=st*1.45;this.di=s*.34;
while(this.T.length<n){const a=R(-m,w+m),b=R(-m,h+m),d=Math.hypot(a-x,b-y);if(d<st*2.2)continue;this.T.push([a,b,0,d])}this.nw=0}
grow(){if(this.done)return;const{X,Y,P,T,st}=this,A=new Map(),n0=this.nw,n1=X.length;for(let i=T.length-1;i>=0;i--){const t=T[i];for(let k=n0;k<n1;k++){const d=Math.hypot(X[k]-t[0],Y[k]-t[1]);if(d<t[3]){t[3]=d;t[2]=k}}if(t[3]<this.dk){T[i]=T[T.length-1];T.pop();continue}if(t[3]>this.di&&this.g>6)continue;const a=A.get(t[2])||[0,0,0];a[0]+=(t[0]-X[t[2]])/t[3];a[1]+=(t[1]-Y[t[2]])/t[3];a[2]++;A.set(t[2],a)}
this.nw=n1;let c=0;for(const[k,a]of A){let g=Math.atan2(a[1],a[0]);const l=Math.hypot(a[0],a[1]);if(l<.15*a[2])g+=R(-1.6,1.6);if(k===0){for(let j=0;j<9;j++){const q=j/9*TAU+R(-.28,.28);this.node(0,q,st);c++}continue}if(this.K[k]>2)continue;this.node(k,g+R(-.62,.62),st*R(.7,1.25));c++}
if(this.g===0&&!A.size)this.di*=1.5;this.g++;if(!c&&this.g>3||X.length>3600||this.g>170)this.done=true}
node(k,g,s){this.X.push(this.X[k]+Math.cos(g)*s);this.Y.push(this.Y[k]+Math.sin(g)*s);this.P.push(k);this.D.push(this.D[k]+s);this.K[k]++;this.K.push(0)}
mesh(){const{X,Y,P,D}=this,n=X.length,W=new Float64Array(n);for(let i=n-1;i>0;i--){if(!W[i])W[i]=1;W[P[i]]=W[P[i]]+W[i]}const used=new Uint8Array(n),o=[],mx=Math.max(1,...D.slice(-400),D.reduce((a,b)=>Math.max(a,b),1)),w0=Math.pow(W[0]||1,.5);let first=true;
const kids=new Uint8Array(n);for(let i=1;i<n;i++)kids[P[i]]=1;const tips=[];for(let i=1;i<n;i++)if(!kids[i])tips.push(i);tips.sort((a,b)=>D[b]-D[a]);
for(const t of tips){const L=[];let k=t;while(k>=0){L.push(k);if(used[k])break;used[k]=1;k=P[k]}if(L.length<2)continue;for(let i=0;i<L.length;i++){const q=L[i],a=L[i?i-1:0],b=L[i<L.length-1?i+1:i],w=Math.pow(W[q],.5)/w0;const v=s=>o.push(X[q],Y[q],X[b]-X[a],Y[b]-Y[a],s,Math.min(1,w),D[q]/mx,(t*.6180339)%1);if(!i)v(-1);v(-1);v(1);if(i===L.length-1)v(1)}}
return{v:new Float32Array(o),n:o.length/8,mx}}}
const VF=HEAD+`in vec4 aP,aN;uniform vec2 uRes;uniform vec2 uOf;uniform float uWd,uAge;out float x;out vec4 c;void main(){vec2 p=aP.xy+uOf,d=aP.zw;float l=length(d);d=l>1e-5?d/l:vec2(0.,1.);float w=max(uWd*(.09+.91*pow(aN.y,.80)),.7);p+=vec2(-d.y,d.x)*aN.x*w*4.;x=aN.x*4.;c=vec4(aN.yzw,w);gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.);}`;
const FF=HEAD+`in float x;in vec4 c;out vec4 o;uniform float uAge,uI,uT;void main(){float ar=uAge-c.y*.165-.010*c.z;if(ar<0.)discard;float hd=exp(-ar*30.),h=exp(-ar*(5.2-2.6*c.x)),e=exp(-ar*(1.55-.7*c.x));float fl=.72+.28*sin(uT*71.+c.z*40.+c.y*30.);float k=exp(-x*x*2.0)+.16*exp(-abs(x)*1.3)*(1.-abs(x)/4.);vec3 q=vec3(1.,.90,.70)*hd*6.+vec3(1.,.62,.20)*h*5.0*fl+vec3(1.,.20,.022)*e*1.15;o=vec4(q*k*uI*(.35+.65*c.x+.25*hd),0.);}`;
function crack(px,py,sz=1){const w=Math.min(1150,Math.round(G.cw*2)),q=w/G.cw,h=Math.round(G.ch*q),m=document.createElement('canvas');m.width=w;m.height=h;const x=m.getContext('2d'),u=Math.min(w,h);x.fillStyle='rgb(128,128,0)';x.fillRect(0,0,w,h);x.lineCap='round';x.lineJoin='round';const cx=px*q,cy=py*q;
const ln=(p,e,wd,b,bend=.03)=>{const l=Math.hypot(e[0]-p[0],e[1]-p[1])*bend;x.strokeStyle='rgb(0,0,'+Math.round(Math.min(255,b))+')';x.lineWidth=Math.max(.8,wd);x.beginPath();x.moveTo(p[0],p[1]);x.lineTo((p[0]+e[0])/2+R(-l,l),(p[1]+e[1])/2+R(-l,l));x.lineTo(e[0],e[1]);x.stroke()};
const n=17,K=9,r0=u*.085*sz,rad=u*.86*sz,lw=u*.0040,U=[],a0=R(0,TAU);for(let i=0;i<n;i++){const a=a0+(i+R(-.38,.38))/n*TAU,c=[],dr=R(-.06,.06);c.L=i%4===0?1:R(.30,.80);for(let k=0;k<=K;k++){const r=r0*Math.pow(rad/r0,k/K)*(k?R(.80,1.24):1),g=a+dr*k/K+R(-.022,.022);c.push([cx+Math.cos(g)*r,cy+Math.sin(g)*r])}U.push(c)}
for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,e=6+92*Math.pow(f,1.7);if(k/K>Math.min(A.L,B.L))continue;x.fillStyle='rgb('+Math.round(128+R(-e,e))+','+Math.round(128+R(-e,e))+',0)';x.beginPath();x.moveTo(A[k][0],A[k][1]);x.lineTo(B[k][0],B[k][1]);x.lineTo(B[k+1][0],B[k+1][1]);x.lineTo(A[k+1][0],A[k+1][1]);x.fill()}}
x.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const A=U[i],B=U[(i+1)%n];for(let k=0;k<K;k++){const f=1-k/K,on=k/K<=A.L;if(on)ln(A[k],A[k+1],lw*(.35+1.1*f*f),105+150*f);if(k&&k/K<=Math.min(A.L,B.L)+.01&&Math.random()<.35+.6*f)ln(A[k],B[k],lw*(.26+.55*f),60+140*f,.05)}}
if(!G.ck)G.ck=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.ck);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);V.ckc=[px/G.cw,1-py/G.ch]}
const SHN=1024,shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTex(n){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,n,n);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);return{t,f}}
function shTest(){const{t,f}=shTex(4);shPar(0);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);const o=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(o),p=prog(VQ,HEAD+'out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.4)),texture(uSh,vec3(.5,.5,.6)),0.,1.);}');
gl.viewport(0,0,1,1);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();const d=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,d);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(o);gl.deleteProgram(p.p);return d[0]>200&&d[1]<60}
const ALZ=['aP','aN','aC','aD'];
const VLZ=HEAD+`in vec3 aP;in vec2 aN;in vec4 aC;in vec2 aD;uniform mat4 uVP,uM,uSM;uniform vec3 uBm,uBz;out vec3 vW,vN,vL,vA;out vec4 vS;
vec3 oc(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
void main(){vec3 p=uBm+aP*uBz;float a=floor(aC.y*255.+.5),m=floor(a/32.);vec4 w=uM*vec4(p,1.);vW=w.xyz;vL=p;vN=mat3(uM)*oc((aN*127.*256.+aD*127.)/32512.);vA=vec3(aC.x,(a-m*32.-16.)/15.,m);vS=uSM*w;gl_Position=uVP*w;}`;
const VLS=HEAD+`in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uBm,uBz;void main(){gl_Position=uVP*uM*vec4(uBm+aP*uBz,1.);}`,FLS=HEAD+'void main(){}';
const LZ0=`in vec3 vW,vN,vL,vA;in vec4 vS;out vec4 o;
uniform mat4 uM;uniform sampler2D uNz,uRl,uFm,uZi;uniform sampler2DShadow uSh;uniform vec3 uCam,uKey,uKeyC,uCo,uEy,uDg,uGz,uEc[3],uGl,uFg;uniform vec4 uFa;uniform float uFz,uAmb,uT,uEg,uTx,uEr[3],uMi,uLd,uLt,uSo,uFade,uDim;uniform vec4 uLp[6];uniform vec3 uLc[6];
uniform vec3 uBo[2],uBx[2],uBr[2];uniform vec2 uBn;uniform vec4 uBs,uDs,uDt;
const float PI=3.14159265;
float bx(vec3 d,vec3 c,vec3 r,vec2 s,float f){c=normalize(c);r=normalize(r-c*dot(r,c));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y);}
vec3 env(vec3 d,float f){float n=texture(uNz,d.xy*.27+d.z*.13).w*.62+texture(uNz,d.xy*.71-d.z*.23).w*.38,nc=smoothstep(.36,.70,n);
vec3 L=mix(vec3(.013,.010,.008),vec3(.026,.028,.033),smoothstep(-.5,.7,d.y))*(.20+1.8*nc);
L+=vec3(1.,.95,.86)*1.9*bx(d,vec3(-.60,.62,.52),vec3(.72,.69,0.),vec2(.44,.17),.06+f)*(.66+.6*n);
L+=vec3(1.,.93,.80)*1.5*bx(d,vec3(.10,1.,.16),vec3(1.,0.,0.),vec2(.80,.11),.08+f);
L+=vec3(.92,.95,1.)*1.9*bx(d,vec3(.88,.20,.36),vec3(.1,1.,0.),vec2(.62,.052),.05+f);
L+=vec3(1.,.90,.72)*.65*bx(d,vec3(-.94,-.10,.30),vec3(0.,1.,0.),vec2(.50,.045),.06+f);
L+=vec3(1.,.90,.74)*.55*bx(d,vec3(-.96,-.10,.26),vec3(0.,.25,1.),vec2(.13,.60),.12+f)*(.45+.9*n);
L+=vec3(1.,.94,.82)*.50*bx(d,vec3(.0,.40,.92),vec3(1.,0.,0.),vec2(.42,.10),.18+f)*(.4+1.1*n);
vec3 cr=mix(vec3(dot(uCo,vec3(.4,.5,.1))),uCo,.42);float ey=max(dot(d,normalize(uEy-vW)),0.);
vec3 dg=mix(vec3(dot(uDg,vec3(.4,.5,.1))),uDg,.45);
return L*uAmb+cr*(.012*smoothstep(.10,-.7,d.z)*(.3+1.4*nc)+.85*pow(ey,24.)+.10*pow(ey,5.)*nc)+dg*(1.05*bx(d,vec3(0.,-.74,.67),vec3(1.,0.,0.),vec2(.52,.20),.16+f)+.010*smoothstep(-.1,-.9,d.y));}
vec3 lan(vec3 w,vec3 R,float ro){vec3 q=vec3(0.);for(int i=0;i<6;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float l=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;q+=uLc[i]*smoothstep(r+e,max(r-e,0.),l)*r*r/(k*k);}return q;}
vec3 dif(vec3 w,vec3 N){vec3 q=vec3(0.);for(int i=0;i<6;i++){if(uLp[i].w<=0.)continue;vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.05;q+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.80+.20,0.)/r2;}return q*.30;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
float shadow(vec3 N){if(uSo<.5)return 1.;vec3 s=vS.xyz*.5+.5;if(s.x<0.||s.x>1.||s.y<0.||s.y>1.)return 1.;s.z-=.0012+.0030*(1.-max(dot(N,uKey),0.));float e=1./${SHN}.;return(texture(uSh,s+vec3(e,.4*e,0.))+texture(uSh,s+vec3(-.4*e,e,0.))+texture(uSh,s+vec3(-e,-.4*e,0.))+texture(uSh,s+vec3(.4*e,-e,0.)))*.25;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(PI*d*d),30.);}
vec3 bn(vec3 N,float hx,float hy){vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);return normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2));}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float hui(vec2 p){p=vec2(fract(p.x),p.y);float d=1e3;vec2 P[8]=vec2[8](vec2(-.02,.09),vec2(.86,.09),vec2(.86,.91),vec2(.14,.91),vec2(.14,.37),vec2(.60,.37),vec2(.60,.65),vec2(.38,.65));for(int i=0;i<7;i++)d=min(d,seg(p,P[i],P[i+1]));return min(d,seg(p,vec2(.86,.09),vec2(1.02,.09)));}
float huiH(vec2 z){return smoothstep(.135,.045,hui(z))*step(0.,z.y)*step(z.y,1.);}
const vec3 GOLD=vec3(1.,.735,.330),DEEP=vec3(.030,.0150,.0048);
struct Sf{vec3 alb,F0,em,N;float ro,ao,met;};
`;
const LZF={0:`
vec4 fmap(vec2 q){vec2 Z=vec2(textureSize(uFm,0)),p=q*Z-.5,d=fwidth(p);vec4 a=texture(uFm,q);float k=smoothstep(1.1,.55,max(d.x,d.y));if(k<=0.)return a;vec2 i=floor(p),f=p-i,f2=f*f,f3=f2*f;vec2 w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w2=(1.+3.*f+3.*f2-3.*f3)/6.,w3=f3/6.,g0=w0+w1,g1=w2+w3,h0=(i-.5+w1/g0)/Z,h1=(i+1.5+w3/g1)/Z;
vec4 b=(textureLod(uFm,vec2(h0.x,h0.y),0.)*g0.x+textureLod(uFm,vec2(h1.x,h0.y),0.)*g1.x)*g0.y+(textureLod(uFm,vec2(h0.x,h1.y),0.)*g0.x+textureLod(uFm,vec2(h1.x,h1.y),0.)*g1.x)*g1.y;return mix(a,b,k);}`,
2:`
float scH(vec2 z){float r=floor(z.y),b=z.y-r;vec2 a=abs(fract(z.x+mod(vec2(r-1.,r),2.)*.5)-.5)*2.;vec2 B=.88*sqrt(max(vec2(0.),1.-a*a));float d=B.x-b;return d>0.?mix(.35,1.,(1.+b)/(1.+B.x))+.12*(1.-a.x)-.34*smoothstep(.16,0.,d):mix(.35,1.,b/(1.+B.y))+.12*(1.-a.y)-.22*smoothstep(-.24,0.,d);}
float fgH(float z){float f=fract(z);return mix(.62,1.,f)-.62*smoothstep(.17,.03,f)-.30*smoothstep(.93,1.,f);}`,4:'',
5:`
float yun(vec2 q,float s,float g){q.x*=s;float r=length(q),a=atan(q.y,q.x)/6.2831853,k=r/g-a,f=abs(fract(k)-.5)*g;f=max(f,(.055-r));return max(f,(r-.47)*.8);}
#FPR`};
const LZS={0:` if(uLd<.5&&(m==4||m==5)){vec2 q=vec2(abs(vL.x)/uFa.x,(vL.y-uFa.y)/(uFa.z-uFa.y));vec4 t=vec4(0.),tf=fmap(q);float w=0.;
{ivec2 Z=textureSize(uFm,0);vec2 p=q*vec2(Z)-.5,f=fract(p);ivec2 i=ivec2(floor(p));for(int k=0;k<4;k++){ivec2 e=ivec2(k&1,k>>1);vec4 c=texelFetch(uFm,clamp(i+e,ivec2(0),Z-1),0);float b=(e.x==1?f.x:1.-f.x)*(e.y==1?f.y:1.-f.y)*step(.002,c.a)*smoothstep(.060,.030,abs(c.a*uFz+uFa.w-vL.z));t+=c*b;w+=b;}if(w>.995)t=tf;else t/=max(w,1e-4);w=min(w*4.,1.)*step(q.x,.995)*step(0.,q.y)*step(q.y,1.);}
if(m==4)ln=0.;vec3 n=vec3(t.xy*2.-1.,0.);n.z=sqrt(max(1.-dot(n.xy,n.xy),.004));w*=smoothstep(.12,.32,n.z)*smoothstep(.16,.52,dot(s.N,uM[2].xyz)/length(uM[2].xyz));n.x*=vL.x<0.?-1.:1.;s.N=normalize(mix(s.N,mat3(uM)*n/length(uM[0].xyz),w));cv=mix(m==4?min(cv,.30):cv,t.b*2.-1.,w);cc=clamp(-cv,0.,1.);cx=clamp(cv,0.,1.);m=m==5?0:2;}
`,2:` if(m==0){vec3 e=vL-uBo[1],ax=uBx[1],rf=uBr[1];float al=dot(e,ax);vec3 q=e-ax*al;vec2 z=vec2(atan(dot(q,cross(ax,rf)),dot(q,rf))/6.2831853*22.,20.-al/.0150),zx=dFdx(z),zy=dFdy(z);zx.x-=22.*floor(zx.x/22.+.5);zy.x-=22.*floor(zy.x/22.+.5);
float w=smoothstep(-.135,-.090,al)*smoothstep(.135,.110,length(q))*step(al,.0262)*smoothstep(.55,.22,max(length(zx),length(zy))),h=scH(z);if(w>0.){float A=.016*w;s.N=bn(s.N,(scH(z+zx)-h)*A,(scH(z+zy)-h)*A);float g=smoothstep(.62,.30,h)*w;s.F0=mix(s.F0,DEEP,g*.85);s.ro=mix(s.ro,.5,g*.7);}
vec3 p=vec3(vL.x,vL.y,vL.z*uMi),tb=vec3(.092,-.380,-.030),tc=vec3(.082,-.452,-.075),td=vec3(.015,-.469,-.0855),d1=tc-tb,d2=td-tc;float l1=length(d1),l2=length(d2),u1=clamp(dot(p-tb,d1)/l1,-.02,l1),u2=clamp(dot(p-tc,d2)/l2,0.,l2),r1=length(p-tb-d1*u1/l1),r2=length(p-tc-d2*u2/l2);bool th=min(r1,r2)<.0315;
float an=atan(p.z+.014,-.452-p.y),t=th?(r2<r1?l1+u2:u1)/.0115:-an*24./6.2831853,tx=dFdx(t),ty=dFdy(t);float jx=abs(tx)+abs(ty),f=th?smoothstep(l1+l2-.018,l1+l2-.036,l1*step(r2,r1)+(r2<r1?u2:u1)):smoothstep(1.28,1.02,an)*smoothstep(-2.2,-1.9,an)*smoothstep(.028,.036,length(p.yz-vec2(-.452,-.014)));
f*=(th?1.:smoothstep(.0880,.0800,abs(p.x)))*step(abs(p.x),.125)*step(al,-.080)*step(length(p-vec3(0.,-.452,-.014)),.135)*smoothstep(.40,.16,jx);if(f>0.&&jx<1.){float A=.010*f,k0=fgH(t);s.N=bn(s.N,(fgH(t+tx)-k0)*A,(fgH(t+ty)-k0)*A);float g=smoothstep(.55,.15,k0)*f;s.F0=mix(s.F0,DEEP,g*.8);s.ro=mix(s.ro,.5,g*.6);}}
`,4:'',5:''};
const HAN=` else if(m==5){vec3 X,Y,Z;vec2 q;#Q
vec4 t=texture(uRl,q/1.1*.5+.5);if(uLt>.5&&t.a<.45)discard;vec3 n;n.xy=t.xy*2.-1.;n.z=sqrt(max(1.-dot(n.xy,n.xy),.02));float w=smoothstep(.55,.95,t.a);s.N=normalize(mix(s.N,normalize(mat3(uM)*(X*n.x+Y*n.y+Z*n.z)),w));float c=(t.z*2.-1.)*w,d2=smoothstep(.05,.75,clamp(-c*1.5+.35*q1.x+.18+.9*(1.-s.ao),0.,1.));d2=max(d2,(1.-w)*.80);s.F0=mix(GOLD*(1.+.2*q1.y),DEEP,d2);s.ro=mix(.24+.14*q2.z,.55,d2);s.F0*=1.+.35*max(c,0.);bp=.02;}`,
RED=` else if(m==3){s.alb=vec3(.300,.0120,.0072)*(1.+.7*q1.x)*mix(.45,1.,s.ao);s.F0=vec3(.052);s.ro=.150+.09*q1.z;bp=.008;#R}`;
const LZM={0:` else if(m==6){int k=0;float bd=1e3;for(int i=0;i<3;i++){float d=abs(length(vL-uEc[i])-uEr[i]);if(d<bd){bd=d;k=i;}}vec3 e=normalize(vL-uEc[k]),z=normalize(uGz-(k==2?vec3(0.,.10,0.):vec3(0.))),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);float r=acos(clamp(dot(e,z),-1.,1.)),a=atan(dot(e,y),dot(e,x));
float st=textureLod(uNz,vec2(a/6.2831853*2.,r*.18+.2*float(k)),.5).x*.6+textureLod(uNz,vec2(a/6.2831853*5.,r*.30),.5).y*.4;float R0=.66,pu=.215;
float ir=smoothstep(R0,R0-.07,r),lb=smoothstep(R0-.20,R0-.02,r)*ir,pp=smoothstep(pu+.035,pu-.01,r),cr=smoothstep(pu+.20,pu+.03,r)*(1.-pp);
vec3 hot=mix(vec3(1.,.36,.035),vec3(1.,.70,.24),smoothstep(.25,.75,st)*.7+.5*cr);vec3 em=hot*(.34+1.10*smoothstep(.30,.72,st)+1.6*cr)*ir*(1.-pp)*(1.-.80*lb);em+=vec3(1.,.50,.13)*(1.-ir)*(.012+.20*exp(-(r-R0)*5.5))*(.35+1.3*st);em+=vec3(1.,.80,.46)*pp*max(uEg-1.2,0.)*1.3;
s.em=em*uEg;s.alb=mix(vec3(.10,.040,.012),vec3(.02,.008,.002),ir);s.ro=.09;s.F0=vec3(.055);s.ao=max(s.ao,.35);bp=.004;}`,
2:HAN.replace('#Q','{vec3 e=vL-uBs.xyz;float g=sign(e.z);q=vec2(-e.y*g,e.x)/uBs.w;X=vec3(0.,-g,0.);Y=vec3(1.,0.,0.);Z=vec3(0.,0.,g);}'),
4:RED.replace('#R','')+` else if(m==4){float a=atan(vL.x,vL.y),k=floor(a/(PI*.25)),b=(k+.5)*PI*.25;vec2 e=vec2(sin(b),cos(b)),q=vec2(dot(vL.xy,vec2(e.y,-e.x)),dot(vL.xy,e)-1.26)/.164;float r=length(q),w=max(fwidth(q.x)+fwidth(q.y),.01),on=clamp(uDs.y*8.-mod(k+8.,8.),0.,1.);
vec2 z=abs(q);float rr=max(z.x,z.y),pt=q.y>=rr-1e-4?.125+q.x/rr*.125:q.x>=rr-1e-4?.375-q.y/rr*.125:q.y<=-rr+1e-4?.625-q.x/rr*.125:.875+q.y/rr*.125;float d=max(abs(fract(rr/.172-pt)-.5)*.172,rr-.52);float g=smoothstep(.040+w,.040-w,d)*smoothstep(.53,.50,rr);g=max(g,smoothstep(.028+w,.028-w,abs(r-.80)));
vec3 hide=mix(vec3(.26,.165,.085),vec3(.40,.28,.16),q1.x+.5)*(.75+.7*q2.y);s.alb=hide*.42*mix(1.,.35,smoothstep(.5,1.,r));s.ro=.52;s.em=uGl*(uDs.x*(.10+.90*exp(-r*r*2.6))+on*uDs.z*(.25+1.6*exp(-r*r*2.2)))*(1.-g*.8);s.F0=mix(vec3(.04),GOLD*.9,g);s.alb*=1.-g;s.met=g;s.ro=mix(s.ro,.26,g);bp=.02;}`,
5:HAN.replace('#Q','{float k=floor(atan(vL.x,vL.z)/6.2831853*uBs.x),b=(k+.5)/uBs.x*6.2831853;Z=vec3(sin(b),0.,cos(b));Y=vec3(0.,1.,0.);X=cross(Y,Z);q=vec2(dot(vL,X),vL.y-uBs.y)/uBs.z;}')+RED.replace('#R',`
{float a=atan(vL.x,vL.z)/6.2831853,y=vL.y,g=0.;
vec2 z1=vec2(a*32.,(y+.300)/.105),z2=vec2(a*32.,(-.860-y)/.105);float f=fract(a*4.+.5)-.5;vec2 z=vec2(f*1.72,y+.560);float w=max(fwidth(y),.0015);
g=max(g,huiH(z1));g=max(g,huiH(z2));float ln=min(min(abs(y+.318),abs(y+.176)),min(abs(y+.842),abs(y+.984)))-.0062;g=max(g,smoothstep(w,-w,ln));
vec2 q=vec2(abs(z.x),z.y);float d=yun((q-vec2(.175,.012))/.235,1.,.205)*.235;d=min(d,yun((q-vec2(.045,-.135))/.150,-1.,.24)*.150);d=min(d,yun((q-vec2(.330,-.095))/.150,1.,.24)*.150);d=min(d,max(abs(length(q-vec2(0.,.215))-.036)-.004,-1.));d=min(d,seg(q,vec2(.0,.150),vec2(.0,.02))-.0);
g=max(g,smoothstep(.0135+w,.0135-w,d)*smoothstep(.45,.43,q.x));
s.F0=mix(s.F0,GOLD*(1.+.2*q1.y),g);s.alb=mix(s.alb,vec3(.46,.285,.090)*(1.+.5*q2.y),g);s.ro=mix(s.ro,.30+.1*q2.z,g);s.met=g;float hx=dFdx(g),hy=dFdy(g),nr=.0032*smoothstep(.0032,.0014,w);s.N=bn(s.N,hx*nr,hy*nr);}`)+
` else if(m==4){vec2 pp=vec2(vL.x,-vL.z),p=pp/.80;float r=length(p),f1=texture(uNz,p*.55+uDt.xy).x,f2=texture(uNz,p*vec2(2.4,1.7)+uDt.yx).y,f3=texture(uNz,p*7.).z;
vec3 hide=mix(vec3(.52,.355,.195),vec3(.66,.50,.31),f1)*(.72+.56*f2)*(.90+.2*f3);hide*=mix(1.,.62,smoothstep(.72,1.,r));hide=mix(hide,hide*vec3(.62,.50,.40),smoothstep(.46,.05,r)*.55);s.alb=hide*vec3(.46,.40,.31);s.ro=.52+.14*(f2-.5);s.F0=vec3(.040);bp=.030;s.ao*=mix(1.,.55,smoothstep(.90,1.,r));
vec2 g=fing(p);float gl=uDs.x,ho=uDs.z;
float tq=floor(uT*17.),t2=uT*.6;vec2 w=vec2(fbn(p*.23+t2*.05),fbn(p*.23+.5-t2*.04))-.5;float v1=1.-abs(fbn(p*.36+w*.42+vec2(tq*.137,tq*.071))*2.-1.),v2=1.-abs(fbn(p*.62+w*.7+vec2(-tq*.093,tq*.119))*2.-1.);float ve=pow(v1,26.)*1.6+pow(v2,34.);ve*=smoothstep(1.02,.5,r);
float inl=exp(-r*r*1.5)*.8+.20;vec3 G=uGl;s.em+=G*gl*(inl*(.20+.34*f2)*(1.-.62*g.y*min(uDs.y*1.4,1.))+ve*1.9)*smoothstep(1.03,.80,r);
s.em+=(G+vec3(0.,.06,.05))*uDs.y*(g.x*1.75+g.y*.05);
if(uDs.w>.001){float b=uDs.w,ns=fbn(p*.9+.2)*.55+f2*.25+f3*.12;float ed=b*1.42-r-ns*.34+.10,bk=smoothstep(0.,.13,ed);float hot=ho;float cr=pow(1.-abs(fbn(p*1.35+.4)*2.-1.),15.)+.5*pow(1.-abs(fbn(p*2.9+.1)*2.-1.),18.);
vec3 ch=vec3(.0105,.0085,.0075)*(.6+.9*f3);s.alb=mix(s.alb,ch,bk);s.ro=mix(s.ro,.82,bk);s.F0=mix(s.F0,vec3(.018),bk);s.em*=1.-bk;bp=mix(bp,.10,bk);
float rim=smoothstep(.0,.05,ed)*smoothstep(.20,.05,ed);s.em+=vec3(5.2,1.15,.12)*rim*(hot*.9+.06)*(.4+1.2*f3);s.em+=vec3(3.6,.62,.055)*cr*bk*hot*smoothstep(1.05,.2,r);
float pr=g.x*bk*step(uDt.z,.5);s.em+=mix(vec3(1.10,.27,.030),vec3(8.,3.6,.95),hot)*pr*(.20+1.05*hot);s.alb=mix(s.alb,vec3(.46,.33,.20),pr*.75*(1.-hot*.6));}
if(uDt.z>.5){float d=texture(uZi,vec2((mod(uDt.z-1.,5.)+.5+pp.x*.72)*.2,(floor((uDt.z-1.)/5.)+.5-pp.y*.72)*.5)).r;vec2 q=abs(pp*.72);float in1=step(max(q.x,q.y),.49);float k=smoothstep(.47,.53,d)*in1,ol=smoothstep(.36,.42,d)*in1;s.alb*=1.-.80*ol;s.em*=1.-.85*ol;s.em+=mix(vec3(1.5,.98,.36),vec3(1.3,.09,.03),uDs.w>.3?1.:0.)*k*.95;}
}`};
const FLZ=n=>HEAD+LZ0+LZF[n].replace('#FPR',FPR)+`
void main(){vec3 N=normalize(vN),Ng=N,V=normalize(uCam-vW);int m=int(vA.z+.5);float cv=vA.y,cc=clamp(-cv,0.,1.),cx=clamp(cv,0.,1.),sh=shadow(N),bp=0.,ln=1.;Sf s;s.alb=vec3(0.);s.F0=vec3(.045);s.em=vec3(0.);s.N=N;s.ro=.3;s.ao=vA.x;s.met=0.;
vec3 nl0=normalize(transpose(mat3(uM))*N),aw=nl0*nl0;aw*=aw;aw/=aw.x+aw.y+aw.z;vec3 lp=vL*uTx,q1=tri(lp*.85,aw)-.5,q2=tri(lp*3.4+.37,aw)-.5,q3=tri(lp*10.5+.11,aw)-.5,q4=vec3(0.);{float k=smoothstep(.075,.028,length(fwidth(lp))*29.);if(k>0.)q4=(tri(lp*29.+.53,aw)-.5)*k;}
`+(n===0?LZS[0]:'')+` float dirt=smoothstep(.10,.92,clamp(cc*1.05+1.10*(1.-s.ao)+.36*q1.x+.30*q2.y+.22*q3.y-.42*cx-.10+(m==1?.16:0.),0.,1.));
if(m<=1||m==5||m==7){s.met=1.;s.F0=mix(GOLD*(1.+.22*q1.y),DEEP,dirt);s.ro=mix(.235+.18*q2.z+.08*q1.z-.07*cx,.54,dirt);bp=.040+.020*dirt;}
`+(n===2?LZS[2]:'')+` if(m==7){int k=${n===2?'uBs.w<50.&&vL.x>.17?0:1':'0'};vec3 e=vL-uBo[k],ax=uBx[k],rf=uBr[k];float n=k==0?uBn.x:uBn.y,an=atan(dot(e,cross(ax,rf)),dot(e,rf))/6.2831853*n;vec2 z=vec2(an,cv*.5+.5);vec2 zx=dFdx(z),zy=dFdy(z);zx.x-=n*floor(zx.x/n+.5);zy.x-=n*floor(zy.x/n+.5);
float px=max(length(zx),length(zy)),h=huiH(z),far=smoothstep(.30,.12,px),A=.052*length(uM[0].xyz)/uTx;s.N=bn(s.N,(huiH(z+zx)-h)*A*far,(huiH(z+zy)-h)*A*far);h=mix(.42,h,far);s.F0=mix(DEEP*.9,GOLD*1.06,h)*(1.+.2*q1.y);s.ro=mix(.46,.17+.1*q2.z,h);bp*=.6;}
else if(m==2){float w=max(fwidth(cv),.02),k=smoothstep(.70-w,.70+w*.6,cv),h=smoothstep(w,0.,abs(cv+.10)-.026)*smoothstep(.45,.14,w)*.6*ln;k=max(k,h);
s.alb=vec3(.0085,.0072,.0064)*(1.+q1.x)*(1.-k);s.F0=mix(vec3(.052),GOLD*(1.+.25*q1.y)*(.55+.45*s.ao),k);s.met=k;s.ro=mix(.155+.10*q1.z+.05*q2.x,.21+.10*q2.z,k);bp=.010;}
`+LZM[n]+`
{vec3 q=q1*.7+q2*.6+q3*.4;N=normalize(s.N+mat3(uM)*(q*2.+q4*1.6*s.met)/length(uM[0].xyz)*bp);}s.ro=clamp(s.ro+q4.y*.22*s.met,.06,1.);s.F0*=1.-smoothstep(.13,.34,q4.z)*.55*s.met;
float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.16),.25);}
float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.);vec3 H=normalize(V+uKey),R=reflect(-V,N);{float g=dot(R,Ng);if(g<0.)R=normalize(R-Ng*g*1.6);}
float fr=pow(1.-nv,5.)*smoothstep(-.30,.12,dot(N,V))*(1.-.7*uLt*(1.-s.met));fr*=1.-.65*s.met*(1.-smoothstep(.04,.45,s.F0.g));vec3 F=s.F0+(max((1.-ro)*mix(vec3(.60),vec3(1.,.80,.50),s.met),s.F0)-s.F0)*fr;float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
vec3 sp=env(R,ro*.6);sp=mix(sp*so,mix(vec3(.018,.0088,.0027)*uAmb,sp,so),s.met);
vec3 df=dif(vW,N),c=F*(sp*(1.+.30*cx*s.met)+lan(vW,R,ro)*1.8*so);
c+=s.alb*(mix(vec3(.075,.050,.032),vec3(.062,.066,.078),N.y*.5+.5)*1.6*uAmb+df+uDg*.10*max(-N.y*.6+.4,0.))*s.ao;
c+=F*df*.030*s.ao*s.met;
c+=uKeyC*nl*sh*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.4);
c*=mix(1.,.55+.45*sh,.5*s.met);c=c*uDim+uFg*(1.-uDim);c+=s.em;
`+(n===2?` float el=dot(vL-uBo[1],uBx[1]),al=smoothstep(.36,.17,el+.20*(texture(uNz,vW.xy*.42+.3).w-.5));if(al<.01)discard;o=vec4(c*al,al);}`
:n===5?` float al=smoothstep(-1.55,-.62,vW.z+.34*(texture(uNz,vW.xy*.35+vW.z*.21).w-.5))*uFade;o=vec4(c*al,al);}`:n===4?` float al=smoothstep(uFa.x,uFa.y,vW.y+.30*uFa.z*(texture(uNz,vW.xy*.40+.1).w-.5));o=vec4(c*al,al);}`:' o=vec4(c,1.);}');
const NB=64,CBX=`precision highp sampler3D;uniform vec3 uB0,uBS;`;
const VOL=`float DD(float a){return a*1.25-.5;}`;
const FV0=HEAD+CBX+`in vec2 u;out vec4 o;uniform float uZ;uniform vec4 uBl[${NB}],uBe[${NB}];uniform int uNb;uniform float uTn;
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
void main(){vec3 p=uB0+vec3(u,uZ)*uBS;float d=1.6;for(int i=0;i<uNb;i++){vec3 q=(p-uBl[i].xyz)/uBe[i].xyz;float m=min(min(uBe[i].x,uBe[i].y),uBe[i].z);d=sm(d,(length(q)-uBl[i].w)*m,uBe[i].w);}
if(uTn>0.){float r=length(p.xy),a=atan(p.y,p.x),k=max(-p.z-1.7,0.);float R=uTn*(.34+1.05*exp(-k*.55)),lr=log(r+.25);float sw=sin(a*3.+lr*4.6+p.z*1.3)*.5+.5,s2=sin(a*5.-lr*6.4+1.7+p.z*2.1)*.5+.5;R+=-.42*sw-.20*s2;d=sm(d,(R-r)*.72,.30);}
o=vec4((d+.5)/1.25,0.,0.,1.);}`;
const FV1=HEAD+CBX+VOL+`in vec2 u;out vec4 o;uniform float uZ,uK;uniform sampler3D uA;uniform vec3 uKey,uEy;
float D(vec3 p){vec3 q=(p-uB0)/uBS;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return 1.;return DD(texture(uA,q).r);}
float oc(vec3 p,vec3 d,float s,int n,float w){d=normalize(d);float a=0.,t=s*.6;for(int i=0;i<n;i++){a+=smoothstep(.10,-.22,D(p+d*t))*s;t+=s;}return exp(-a*w);}
void main(){vec3 p=uB0+vec3(u,uZ)*uBS;if(uK<.5)o=vec4(oc(p,uKey,.13,12,2.6),oc(p,uEy-p,.16,16,2.1),.5*oc(p,vec3(.1,1.,.25),.15,8,1.7)+.5*oc(p,vec3(-.1,.25,1.),.13,6,1.9),texture(uA,(p-uB0)/uBS).r);
else o=vec4(oc(p,vec3(1.,.1,.5),.14,8,2.2),oc(p,vec3(-1.,.1,.5),.14,8,2.2),oc(p,vec3(0.,1.,.5),.14,8,2.2),oc(p,vec3(0.,-1.,.5),.14,8,2.2));}`;
const FCB=HEAD+CBX+VOL+`in vec2 u;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler3D uN3,uV,uW;uniform vec4 uR,uZr;uniform vec3 uKey,uEy;uniform float uGo,uGf;
vec3 uq(vec3 p){return clamp((p-uB0)/uBS,vec3(.008),vec3(.992));}
float dv(vec3 p){float d=DD(texture(uV,uq(p)).a);return d+max(p.z-uZr.x+uZr.z,0.)*uZr.w+max(uZr.y+uZr.z-p.z,0.)*uZr.w;}
vec3 bump(vec3 p,bool fine,float d){vec4 w=texture(uN3,p*.21);vec3 q=p+vec3(w.a-.5,w.r-.46,0.)*.34;float a=texture(uN3,q*.40).r,b=texture(uN3,q*.62+vec3(.31,.17,0.)).g;float x=(a-.46)*.40+(b-.46)*.20;vec3 r=vec3(x,x,a*.55+b*.45);
if(fine){vec4 c=texture(uN3,q*1.30+vec3(.7,.4,0.));float e=texture(uN3,q*2.35+vec3(.2,.9,0.)).b;float f=(1.-.22*smoothstep(-1.7,-3.0,p.z))*smoothstep(.075,.015,d-x);r.y+=((c.g-.46)*.120+(e-.46)*.050)*f;r.z=r.z*.62+c.g*.26+e*.12;}return r;}
float DC(vec3 p){return dv(p)-bump(p,false,0.).x;}float DF(vec3 p){float v=dv(p);return v-bump(p,true,v).y;}
void main(){vec2 g=uR.xy+u*uR.zw;vec3 cam=vec3(0.,0.,3.4),rd=normalize(vec3(g,0.)-cam);float t=(uZr.x-cam.z)/rd.z,tm=(uZr.y-cam.z)/rd.z,T=1.,pd=1.,ld=0.;vec3 A=vec3(0.);vec4 L=vec4(0.);
const vec3 RR=normalize(vec3(1.,.1,.5)),RL=normalize(vec3(-1.,.1,.5)),RU=normalize(vec3(0.,1.,.5)),RD=normalize(vec3(0.,-1.,.5));
for(int i=0;i<110;i++){if(t>=tm||T<.012)break;vec3 p=cam+rd*t;float d=dv(p);vec3 b=vec3(0.,0.,.5);float d0=d;if(d<.40){b=bump(p,true,d);d-=b.y;}else d-=.30;
if(d<0.&&pd>0.&&ld>.004){t-=ld*clamp(d/(d-pd),0.,1.);p=cam+rd*t;d=d0=dv(p);b=bump(p,true,d);d-=b.y;d=min(d,-.001);}pd=d;
float dt=min(d>0.?clamp(d*.60,.022+.009*max(-p.z,0.),.22):.016+.007*max(-p.z,0.),tm-t),k=smoothstep(0.,.03,-d);
if(k>.004){vec4 V=texture(uV,uq(p)),O=texture(uW,uq(p));d0-=b.x;vec3 c0=uEy-p;float l0=length(c0);c0/=l0;float g0=1./(1.+l0*l0*uGf),mu=dot(rd,c0);
vec3 gc=(vec3(DC(p+vec3(.12,0.,0.)),DC(p+vec3(0.,.12,0.)),DC(p+vec3(0.,0.,.12)))-d0)/.12,gf=(vec3(DF(p+vec3(.034,0.,0.)),DF(p+vec3(0.,.034,0.)),DF(p+vec3(0.,0.,.034)))-d)/.034;
float nw=smoothstep(-2.3,-1.5,p.z),cr=smoothstep(.24,.66,b.z),q=.30+.70*cr;
float s1=clamp(.36+dot(gc,uKey)*.64,0.,1.)*clamp(1.+clamp(dot(gf,uKey),-1.6,1.6)*.55,.30,1.45),s2=clamp(.40+dot(gc,c0)*.60,0.,1.)*clamp(1.+clamp(dot(gf,c0),-1.6,1.6)*.45,.40,1.35);
vec4 s=clamp(.36+vec4(dot(gc,RR),dot(gc,RL),dot(gc,RU),dot(gc,RD))*.64,0.,1.)*clamp(1.+clamp(vec4(dot(gf,RR),dot(gf,RL),dot(gf,RU),dot(gf,RD)),-1.6,1.6)*.55,.30,1.45);
float al=(1.-exp(-k*dt*34.))*T;A+=al*vec3(s1*s1*V.r*q,g0*V.g*(s2*s2*q*1.10+pow(max(mu,0.),6.)*2.4*(1.-k*.65)),V.b*(.45+.55*s1)*(.22+.78*cr));L+=al*s*s*(.30+.70*O)*q;T-=al;}
ld=max(dt,.004);t+=ld;}
if(uGo>.5){vec3 p=cam+rd*((-4.6-cam.z)/rd.z);float r=length(p.xy),an=atan(p.y,p.x),lr=log(r+.25);float w=texture(uN3,vec3(cos(an+lr*1.3)*(.35+r*.10),sin(an+lr*1.3)*(.35+r*.10),r*.16)).a,w2=texture(uN3,vec3(cos(an+lr*1.7)*(.9+r*.2),sin(an+lr*1.7)*(.9+r*.2),r*.30)).r,ry=texture(uN3,vec3(cos(an)*.55,sin(an)*.55,.31)).a;
float k=smoothstep(.30,.72,w*.62+w2*.38),c=exp(-r*r*.42);A.g+=T*(c*(.30+1.05*k)+.95*exp(-r*r*2.6)+.22*exp(-r*.62)*(.25+1.1*smoothstep(.35,.7,ry)));T=0.;}
o0=vec4(sqrt(clamp(A*vec3(.45,.25,.7),0.,1.)),1.-T);o1=sqrt(clamp(L*.45,0.,1.));}`;
const CLT=`uniform vec3 uKc,uCo,uAt,uCam;uniform vec4 uFp[3];uniform vec3 uFc[3];uniform float uDk;
vec4 dw(vec2 d){vec4 k=max(vec4(d.x,-d.x,d.y,-d.y),0.);return k*k;}
vec3 lit(vec4 A,vec4 L,vec2 g,float z,vec2 r,float k){A.rgb*=A.rgb*vec3(2.222,4.,1.4286);L*=L*2.222;mat2 M=mat2(r.x,-r.y,r.y,r.x);vec3 S=uKc*(k>.5?A.r:dot(dw(M*vec2(-.627,.778)),L))+uAt*A.b+uCo*A.g;float av=dot(L,vec4(.30));vec3 w=vec3(g*(uCam.z-z)/uCam.z,z);
for(int i=0;i<3;i++){float R=uFp[i].w;if(R<=0.)continue;vec3 q=uFp[i].xyz-w;float l=length(q.xy)+1e-4,e=1.+dot(q,q)/(R*R);S+=uFc[i]*mix(av,dot(dw(M*(q.xy/l)),L),l/(l+abs(q.z)*.6))*2.3/(e*e);}
float l=dot(S,vec3(.35,.55,.10));return mix(l*vec3(.965,.985,1.055),S,smoothstep(.012,.11,l))*uDk;}`;
const FCC=HEAD+CLT+`in vec2 u;out vec4 o;uniform sampler2D uA0,uL0,uA1,uL1,uNz;uniform vec4 uGx,uEo,uSw,uZz;uniform vec2 uR0,uR1;uniform float uT,uRo,uTw;
void main(){vec2 v=(u*2.-1.+uGx.zw)*uGx.xy;v=mat2(cos(uRo),-sin(uRo),sin(uRo),cos(uRo))*v;vec2 b=(texture(uNz,v*.085+vec2(uT*.0035,-uT*.0028)).xy-.5)*.075,g=v-uEo.xy;
float pu=0.;if(uSw.w>.001){vec2 e=v-uSw.xy;float r=length(e),q=(r-uSw.z)/.34;pu=uSw.w*exp(-q*q);g-=e/(r+.05)*pu*.30;}
float tw=uTw*log(length(g)+.30);vec2 c=vec2(cos(tw),sin(tw)),r0=vec2(uR0.x*c.x-uR0.y*c.y,uR0.y*c.x+uR0.x*c.y),r1=vec2(uR1.x*c.x-uR1.y*c.y,uR1.y*c.x+uR1.x*c.y);
vec2 g0=(g+b*.6)*uEo.z,g1=(g+b)*uEo.w;vec2 p0=mat2(r0.x,-r0.y,r0.y,r0.x)*g0,p1=mat2(r1.x,-r1.y,r1.y,r1.x)*g1;
vec4 A=texture(uA0,p0/4.2+.5),L=texture(uL0,p0/4.2+.5),B=texture(uA1,p1/6.8+.5),K=texture(uL1,p1/6.8+.5);float k=1.-.75*pu;
float h=1.-B.a*k;vec3 e=lit(B,K,v,uZz.y,r1,0.)*k;if(h>.006)e+=lit(A,L,v,uZz.x,r0,0.)*h;o=vec4(e,1.);}`;
const VBK=HEAD+`in vec2 aP;uniform vec4 uGx,uRc,uUv;uniform float uRo;out vec2 u,q;out vec2 g;void main(){q=aP*2.-1.;u=uUv.xy+aP*uUv.zw;g=uRc.xy+q*uRc.zw;vec2 v=mat2(cos(uRo),sin(uRo),-sin(uRo),cos(uRo))*g;gl_Position=vec4(v/uGx.xy-uGx.zw,0.,1.);}`;
const FBK=HEAD+CLT+`in vec2 u,q,g;out vec4 o;uniform sampler2D uA0,uL0,uNz;uniform float uT,uMs,uAl;uniform vec4 uEd,uZz;void main(){vec2 b=(texture(uNz,g*.085+vec2(uT*.0030,uT*.0022)).xy-.5)*.020;vec4 A=texture(uA0,u+b),L=texture(uL0,u+b);float n=texture(uNz,g*.33+.2).w-.5,a=uAl;
if(uMs>.5){float r=length(q);a*=smoothstep(1.,.42,r+n*.7)*smoothstep(1.,.72,r);}else a*=smoothstep(uEd.x,uEd.y,g.y+n*.55)*smoothstep(uEd.w,uEd.z,abs(q.x)+n*.12);
if(a<=.002)discard;o=vec4(lit(A,L,g,uZz.x,vec2(1.,0.),1.)*a,A.a*a);}`;
const FCS=HEAD+`in vec2 q;in vec2 u,g;out vec4 o;uniform float uAl;void main(){float d=length(q)*2.6,w=length(q*2.6-vec2(.35,-.44))-.92;float a=(1.-.62*uAl*exp(-max(d-1.,0.)/.34))*(1.-.50*uAl*smoothstep(.75,-.05,w));a=mix(a,1.,smoothstep(2.1,2.6,d));o=vec4(vec3(a),1.);}`;
function progQ(v,f,at){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);gl.attachShader(p,h)}at.forEach((n,i)=>gl.bindAttribLocation(p,i,n));gl.linkProgram(p);return p}
function progE(o,p,v,f){if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const h of gl.getAttachedShaders(p))if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0,s=gl.getShaderSource(h)||'';throw new Error(l+' » '+(s.split('\n')[n-1]||'').slice(0,400))}throw new Error(gl.getProgramInfoLog(p))}o.p=p;for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const k=gl.getActiveUniform(p,i).name;o.u[k.replace('[0]','')]=gl.getUniformLocation(p,k)}}
async function progW(p){const e=G.kp===undefined?G.kp=gl.getExtension('KHR_parallel_shader_compile'):G.kp;for(let k=0;e&&k<900&&!gl.isContextLost()&&!gl.getProgramParameter(p,e.COMPLETION_STATUS_KHR);k++)await new Promise(r=>setTimeout(r,8))}
const MZ={},LM={},FULL={};
function*unpx(D,r){const w=r.w,h=r.h,n=w*h,s=new Uint8Array(D.b,D.D0+r.o,n*4),o=new Uint8Array(n*4);for(let c=0;c<4;c++)for(let y=0;y<h;y++){for(let x=0;x<w;x++){const j=(y*w+x)*4+c,a=x?o[j-4]:0,b=y?o[j-w*4]:0,d=x&&y?o[j-w*4-4]:0,p=a+b-d,q=Math.abs(p-a),u=Math.abs(p-b),v=Math.abs(p-d);o[j]=s[c*n+y*w+x]+(q<=u&&q<=v?a:u<=v?b:d)}if((y&31)===31)yield}
return o}
function picT(px,w,h,mm){const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,px);if(mm)gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,mm?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t}
function upM(D,p){const v=gl.createVertexArray(),a=gl.createBuffer(),e=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,a);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(D.b,D.D0+p.vo,p.nv*12),gl.STATIC_DRAW);for(const[l,n,t,o]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.BYTE,6],[2,2,gl.UNSIGNED_BYTE,8],[3,2,gl.BYTE,10]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,12,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(D.b,D.D0+p.io,p.ni*2),gl.STATIC_DRAW);gl.bindVertexArray(null);return{v,n:p.ni,b:p.bmin,z:p.bmax.map((q,i)=>q-p.bmin[i])}}
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function blobs(k){const L=[],a=(x,y,z,r,s=[1,1,1],q=.22)=>L.push([x,y,z,r,...s,q]);
if(k){const r=rng(11);for(let m=0;m<3;m++)for(let i=0;i<21;i++){const f=i/20,R=.85+3.75*Math.pow(f,1.05)+.35*(r()-.5),t=m/3*TAU+2.0*Math.log(R+.3)+.55*(r()-.5),h=.16+.50*r();a(Math.cos(t)*R,Math.sin(t)*R,-3.9+1.75*Math.pow(R/4.6,.8)+.7*(r()-.5),(.24+.11*R)*(.75+.5*r()),[1.1,1.1,.95],h*.55)}return L}
a(0,-.98,-1.55,.62,[1.25,.80,.9],.30);a(-.55,-.86,-1.35,.46,[1.1,.85,1],.26);a(.55,-.88,-1.35,.46,[1.1,.85,1],.26);
a(-.40,-.66,-.98,.26,[1.2,.9,1],.18);a(.40,-.70,-.98,.26,[1.2,.9,1],.18);a(-.70,-.78,-.80,.24,[1.2,.9,1],.18);a(.66,-.84,-.80,.24,[1.2,.9,1],.18);
for(const s of[-1,1]){a(s*1.16,-.12,-1.52,.30,[1,1,.8],.18);a(s*.98,-.92,-.98,.42,[1.15,.92,1]);a(s*1.36,-.66,-1.15,.44);a(s*.62,-1.22,-.72,.40,[1.25,.86,1],.20);a(s*1.10,-1.34,-.52,.40,[1.2,.9,1],.20);a(s*1.62,-1.02,-.80,.42);a(s*1.42,-.22,-1.75,.50,[1.05,.95,1],.24);a(s*1.86,.16,-1.90,.52,[1,1,1],.26);
a(s*.52,-1.86,-.62,.46,[1.25,.86,1]);a(s*1.24,-1.92,-.66,.48,[1.15,.9,1]);a(s*1.86,-1.62,-.90,.50);a(s*.86,-2.42,-.70,.50,[1.2,.9,1]);a(s*1.62,-2.40,-.86,.54);a(s*2.2,-.50,-1.5,.50);a(s*2.3,-1.2,-1.3,.52)}
a(0,-1.42,-.70,.46,[1.4,.8,1]);a(-.36,-1.52,-.34,.30,[1.3,.8,1],.18);a(.40,-1.56,-.30,.30,[1.3,.8,1],.18);a(0,-2.15,-.72,.52,[1.3,.86,1]);a(-.2,-2.75,-.8,.56,[1.4,.9,1]);
return L}
const CZ0=3.4,CLO={n:[640,1024,1024],R:[[-2.1,-2.1,4.2,4.2],[-3.4,-3.4,6.8,6.8],[-1.95,-2.55,3.9,3.9]],D:[],W:null,job:null,ms:0};
const cbT=n=>{const f=gl.createFramebuffer(),t=[0,1].map(()=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,n,n);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.MIRRORED_REPEAT],[gl.TEXTURE_WRAP_T,gl.MIRRORED_REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t});gl.bindFramebuffer(gl.FRAMEBUFFER,f);t.forEach((q,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,q,0));gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.clearColor(0,0,0,0);gl.viewport(0,0,n,n);gl.clear(gl.COLOR_BUFFER_BIT);return{f,t,n}};
const vo3=(w,h,d,F=gl.RGBA8)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,t);gl.texStorage3D(gl.TEXTURE_3D,1,F,w,h,d);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_R,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_3D,k,v);return{t,w,h,d}};
const KEYL=V3.nz([-.50,.62,.62]),CLV=[{b0:[-4.9,-4.9,-5.4],bs:[9.8,9.8,3.9],n:[96,96,40],tn:3.3,ey:[0,0,-5.2]},{b0:[-2.7,-3.4,-2.5],bs:[5.4,4.6,2.55],n:[88,76,44],tn:0,ey:[0,1.15,-4.9]}];
const CLL=[{v:0,z:[-3.35,-5.2,.35,1.1],go:1,gf:.10},{v:0,z:[-1.62,-3.45,.30,1.1],go:0,gf:.20},{v:1,z:[.02,-2.45,.05,.0],go:0,gf:.48}];
function*slices(p,t,set){const f=gl.createFramebuffer(),u=p.u;for(let z=0;z<t.d;z++){if(!(z%8)){if(z)yield;gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,t.w,t.h);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);set(p,u)}gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t.t,0,z);gl.uniform1f(u.uZ,(z+.5)/t.d);quad()}gl.deleteFramebuffer(f);yield}
function cbTile(l,o,x,y,s){const c=CLL[l],v=CLV[c.v],p=G.pcb,u=p.u,R=CLO.R[l],n=o.n;gl.bindFramebuffer(gl.FRAMEBUFFER,o.f);gl.viewport(Math.round(x*n),Math.round(y*n),Math.round(s*n),Math.round(s*n));gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(p.p);bindT(p,'uN3',0,G.n3,gl.TEXTURE_3D);bindT(p,'uV',1,v.V.t,gl.TEXTURE_3D);bindT(p,'uW',2,v.W.t,gl.TEXTURE_3D);gl.uniform3fv(u.uB0,v.b0);gl.uniform3fv(u.uBS,v.bs);gl.uniform4f(u.uR,R[0]+x*R[2],R[1]+y*R[3],R[2]*s,R[3]*s);gl.uniform4f(u.uZr,...c.z);gl.uniform3fv(u.uKey,KEYL);gl.uniform3fv(u.uEy,v.ey);gl.uniform1f(u.uGo,c.go);gl.uniform1f(u.uGf,c.gf);quad()}
const FCY=HEAD+`in vec2 u;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;uniform sampler2D uA0,uL0;uniform float uK;
void main(){if(uK<.5){o0=texture(uA0,u);o1=texture(uL0,u);return;}vec2 Z=vec2(textureSize(uA0,0)),p=u*Z-.5,i=floor(p),f=p-i,f2=f*f,f3=f2*f,w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,g0=w0+w1,g1=1.-g0,a=(i-.5+w1/g0)/Z,b=(i+1.5+w3/g1)/Z;
o0=(texture(uA0,a)*g0.x+texture(uA0,vec2(b.x,a.y))*g1.x)*g0.y+(texture(uA0,vec2(a.x,b.y))*g0.x+texture(uA0,b)*g1.x)*g1.y;o1=(texture(uL0,a)*g0.x+texture(uL0,vec2(b.x,a.y))*g1.x)*g0.y+(texture(uL0,vec2(a.x,b.y))*g0.x+texture(uL0,b)*g1.x)*g1.y;}`;
const cpy=(s,d,a)=>{const p=G.pcy;gl.bindFramebuffer(gl.FRAMEBUFFER,d.f);gl.viewport(0,0,d.n,d.n);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);if(a<1){gl.enable(gl.BLEND);gl.blendColor(0,0,0,a);gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA)}else gl.disable(gl.BLEND);gl.useProgram(p.p);gl.uniform1f(p.u.uK,s.n<d.n?1:0);bindT(p,'uA0',0,s.t[0]);bindT(p,'uL0',1,s.t[1]);quad();gl.disable(gl.BLEND)};
function*cloudA(){yield*slices(G.pn3,G.n3o,()=>{});
for(let k=0;k<2;k++){const v=CLV[k],B=blobs(1-k),bl=new Float32Array(NB*4),be=new Float32Array(NB*4);B.slice(0,NB).forEach((b,i)=>{bl.set(b.slice(0,4),i*4);be.set(b.slice(4),i*4)});const S=vo3(...v.n);v.V=vo3(...v.n);v.W=vo3(...v.n);const box=u=>{gl.uniform3fv(u.uB0,v.b0);gl.uniform3fv(u.uBS,v.bs)};
yield*slices(G.pv0,S,(p,u)=>{box(u);gl.uniform4fv(u.uBl,bl);gl.uniform4fv(u.uBe,be);gl.uniform1i(u.uNb,Math.min(NB,B.length));gl.uniform1f(u.uTn,v.tn)});
for(const q of[0,1])yield*slices(G.pv1,q?v.W:v.V,(p,u)=>{box(u);bindT(p,'uA',0,S.t,gl.TEXTURE_3D);gl.uniform1f(u.uK,q);gl.uniform3fv(u.uKey,KEYL);gl.uniform3fv(u.uEy,v.ey)});gl.deleteTexture(S.t)}
const px=new Uint8Array(4),wait=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);let a=0;
for(let l=2;l>=0;l--){const n=CLO.n[l],s=cbT(n>>2),t0=performance.now();CLO.D[l]=cbT(n);for(let i=0;i<4;i++){cbTile(l,s,(i&1)/2,(i>>1)/2,.5);wait();yield}a+=performance.now()-t0;cpy(s,CLO.D[l],1);gl.deleteFramebuffer(s.f);s.t.forEach(t=>gl.deleteTexture(t))}
CLO.ms=a}
function*cloudB(){const tl=CLO.ms>150?32:64;for(const l of[2,1,0]){const n=CLO.n[l],w=cbT(n),k=n/tl;for(let y=0;y<k;y++)for(let x=0;x<k;x++){cbTile(l,w,x/k,y/k,1/k);yield 1}for(let i=1;i<=14;i++){cpy(w,CLO.D[l],i<14?1/(15-i):1);yield 0}gl.deleteFramebuffer(w.f);w.t.forEach(t=>gl.deleteTexture(t))}
for(const v of CLV)for(const t of[v.V,v.W])gl.deleteTexture(t.t);CLO.job=null}
function cloudStep(ms){const j=CLO.job;if(!j)return;const per=Math.max(.02,CLO.ms/(CLO.ms>150?152:38));let n=clamp(Math.floor(ms/per),1,40);while(n-->0){const r=j.next();if(r.done||!r.value)break}}
const HK=2.45,HX=[-.452,-.014],HW=[0,-.296,0],HF=[-.3743,.9253,-.0499],PZ={ham:{home:{g:[-.77,-.37,-.46],x:[.03,.97,.22],y:[.52,-.10,-.84]},hit:{g:[-1.022,.034,-1.092],x:[.826,.554,.103],y:[.434,-.508,-.745]}},chi:{home:{g:[.765,-.47,-.40],x:[.43,.86,-.28],y:[-.62,.03,-.78]},hit:{g:[-.157,-.174,-.446],x:[-.36,.66,-.66],y:[.764,-.198,-.614]}}};
const axP=p=>{const x=V3.nz(p.x),z=V3.nz(V3.x(x,p.y));return[x,V3.x(z,x),z]},elP=(n,p)=>{const[x,y,z]=axP(p),m=n==='chi'?-1:1,q=[HW[0]+HF[0]*.4,HW[1]+HF[1]*.4-HX[0],m*(HW[2]+HF[2]*.4-HX[1])];return[0,1,2].map(i=>p.g[i]+HK*(x[i]*q[0]+y[i]*q[1]+z[i]*q[2]))};
const quat=([x,y,z])=>{const m=[...x,...y,...z],t=m[0]+m[4]+m[8];if(t>0){const s=Math.sqrt(t+1)*2;return[(m[5]-m[7])/s,(m[6]-m[2])/s,(m[1]-m[3])/s,s/4]}if(m[0]>m[4]&&m[0]>m[8]){const s=Math.sqrt(1+m[0]-m[4]-m[8])*2;return[s/4,(m[1]+m[3])/s,(m[6]+m[2])/s,(m[5]-m[7])/s]}if(m[4]>m[8]){const s=Math.sqrt(1+m[4]-m[0]-m[8])*2;return[(m[1]+m[3])/s,s/4,(m[5]+m[7])/s,(m[6]-m[2])/s]}const s=Math.sqrt(1+m[8]-m[0]-m[4])*2;return[(m[6]+m[2])/s,(m[5]+m[7])/s,s/4,(m[1]-m[3])/s]};
const btw=(n,a,b,k)=>{if(k<=0)return a;if(k>=1)return b;const p=quat(axP(a));let q=quat(axP(b)),d=p[0]*q[0]+p[1]*q[1]+p[2]*q[2]+p[3]*q[3];if(d<0){q=q.map(v=>-v);d=-d}const w=Math.acos(Math.min(1,d)),s=Math.sin(w),f=s<1e-4?1-k:Math.sin((1-k)*w)/s,g=s<1e-4?k:Math.sin(k*w)/s,r=p.map((v,i)=>v*f+q[i]*g),l=Math.hypot(...r),[X,Y,Z,W]=r.map(v=>v/l);
const x=[1-2*(Y*Y+Z*Z),2*(X*Y+Z*W),2*(X*Z-Y*W)],y=[2*(X*Y-Z*W),1-2*(X*X+Z*Z),2*(Y*Z+X*W)],e=V3.mix(elP(n,a),elP(n,b),k),o=elP(n,{g:[0,0,0],x,y});return{g:V3.sub(e,o),x,y}};
const hndM=(n,p)=>{const[x,y,z]=axP(p);return M4.chain(M4.T(...p.g),new Float32Array([...x,0,...y,0,...z,0,0,0,0,1]),M4.S(HK),M4.T(0,-HX[0],n==='chi'?HX[1]:-HX[1]))};
const mvP=(p,x,y,z=0)=>({g:[p.g[0]+x,p.g[1]+y,p.g[2]+z],x:p.x,y:p.y}),rzP=(p,a)=>{const c=Math.cos(a),s=Math.sin(a),f=v=>[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]];return{g:p.g,x:f(p.x),y:f(p.y)}};
{const u=rzP(PZ.ham.hit,1.14);PZ.ham.up={g:[-.70,.13,-.92],x:u.x,y:u.y}}
const HD={at:[[0,.445,-1.02],[0,.92,-1.70]],s:[.98,1.04],rx:[13,4]},RCG=[[0,.40,-1.78],[0,.50,-2.35]],RCS=[1,1.11],TIPL=[-.245,HX[0],-HX[1]],BUTL=[.245,HX[0],-HX[1]],DEG=PI/180;
const LG={t:0,pl:0,wd:0,hr:0,hs:0,cr:0,ln:0,rr:0,rs:0,lid:26,l3:-20,eg:.9,tx:0,ty:0,gx:0,dim:1,rg:0,rf:0,S:1,dy:0,gs:1,oy:0,oz:0,M:null,hm:null,tip:[0,0,-.4],but:[0,0,-.4],D:{x:0,y:-.8,z:-.3,r:.36},it:{},num:new Float64Array(56)};
const SWING=.10;
function leiStep(dt){const x=A.x,hm=mode==='home'||mode==='boot',hu=mode==='hush',q=calm.matches?.35:1;let n=0;for(const d of DR)if(!d.dead)n++;const e=k=>1-Math.exp(-dt*k),to=(p,v,k)=>LG[p]+=(v-LG[p])*e(k);if(!hu)LG.t+=dt;const t=LG.t;
to('pl',hm?0:1,hm?5:4.2);
if(hu){to('eg',.50,30);to('rg',0,34);LG.rf=0;LG.rs=0;const u=clamp(1-(A.H-A.t)/SWING);if(u>0){LG.hs=Math.max(LG.hs,Math.pow(u,2.3));LG.cr=Math.max(LG.cr,u);LG.lid+=(0-LG.lid)*u*.5}}
else if(mode==='hit'){const a=A.t;LG.hs=1-.34*ss(.05,.34,a);LG.cr=1;LG.lid=-2;LG.l3=0;LG.eg=1.05+1.35*Math.exp(-a*2.4);LG.rg=1;LG.rf=1.6*Math.exp(-a*3.2);to('ln',.55,16);to('dim',1,20);to('rs',.10,3);
if(A.v){const g=[A.v.X.x,A.v.Y.x-.6];to('gx',clamp(g[0]*.30,-.28,.28),5);to('ty',clamp(g[0]*.10,-.09,.09)*q,4);to('tx',clamp(-g[1]*.045,-.05,.06)*q,4)}}
else{const st=mode==='storm',o=mode==='out',nx=mode==='next',ch=mode==='champ',b=hm&&(t%6.1)>5.92?1:0;
to('hs',0,o||nx||ch?2.2:7);to('hr',st?ss(.02,.70,x):nx?.45:0,st?7:2.6);to('cr',st?ss(0,.42,x):nx?1:0,st?6:2.2);to('ln',st?.10+.40*x:0,3);
to('lid',b?88:hm?24:st?mix(50,5,ss(0,.92,x)):o?36:nx?26:ch?46:72-5*Math.min(n,4),b?34:hm?16:st?9:4);to('l3',hm?-20:st?mix(-30,-9,ss(.45,1,x)):o||nx?-21:ch?-16:-30,4);to('eg',hm?.95:st?mix(.55,1.55,x):o?.62:nx?.95:ch?.8:.42+.05*n,4);
to('rg',st?x:nx?.35:0,st?8:3);LG.rf+=((st?.55:.3)-LG.rf)*e(3);to('rs',st?.12+1.1*x*x:.035,2.5);to('dim',hm?1:st?mix(.66,.92,x):o?.52:nx?.8:ch?.8:.62,3);if(hm||st||mode==='wait'||mode==='go'||ch){to('gx',0,6);to('tx',0,6);to('ty',0,6)}}
LG.rr+=LG.rs*dt*q}
function leiPose(){const w=G.cw||innerWidth,h=G.ch||innerHeight,u=Math.min(w,h)/2,hh=h/2/u,C=V.eye[2],t=LG.t,p=LG.pl,q=calm.matches?.3:1;
if(mode==='home'||mode==='boot'){const W=FR.w/u,wd=wide(),k0=clamp((W/(FR.h/u)-.80)/.36),need=(W/mix(2.09,2.34,k0)*mix(2.5,2.06,k0)*u-FR.h),ov=wd?0:clamp(need,0,50),k=clamp((W/((FR.h+ov)/u)-.80)/.36),S=Math.min(W/mix(2.09,2.34,k),(FR.h+ov)/u/mix(wd?2.6:2.5,2.26,k));LG.wd=k;LG.S=S;LG.dy=ov/2/u-mix(wd?.018:0,.222,k)*S}
const wd=LG.wd*(1-p),mg=(gs,oy,oz)=>M4.mul(M4.T(.045*p*gs,oy,oz),M4.S(gs)),at=V3.mix(HD.at[0],HD.at[1],p),br=Math.sin(t*1.15)*q,ln=LG.ln,tr=(mode==='storm'?A.x*A.x*.006*q:0),jx=Math.sin(t*41)*tr,jy=Math.sin(t*37+1)*tr;
const hq=[M4.T(at[0]+jx,at[1]+.012*br-.05*ln+jy,at[2]+.16*ln),M4.Y(LG.ty),M4.X((mix(HD.rx[0],HD.rx[1],p)+.7*Math.sin(t*1.15+.6)*q+5*ln)*DEG+LG.tx),M4.S(mix(HD.s[0],HD.s[1],p))];
const tipY=mix(-.44,-.06,clamp((hh-1)/.8)),oz=-.46,yt=-.572,zt=-.05,fit=(T,y,z)=>(T-tipY)*(C-oz)/C/(y-yt+(T*z-tipY*zt)/C);
let gP=fit(hh>1?tipY+1.90:hh-.05,2.135,-1.98);if(hh>1)for(const a of[[0,1.147,-.35],[.08,1.07,-.17],[0,.98,.02]]){const g=M4.pt(M4.chain(...hq),a);gP=Math.min(gP,fit(hh-Math.max(.05,.012+hh*V.sh[1]),g[1],g[2]))}
const oP=tipY*(C-oz-gP*zt)/C-gP*yt;
const gs=LG.gs=mix(LG.S,gP,p),oy=LG.oy=mix(LG.dy,oP,p),oZ=LG.oz=oz*p,M=LG.M=mg(gs,oy,oZ);
const hm=LG.hm=M4.chain(M,...hq);
const sw=Math.sin(t*.9)*q,hv=mvP(rzP(PZ.ham.home,.035*sw),.21*p-.12*wd,.012*br+.24*wd-.02*sw+.10*p),cv=mvP(PZ.chi.home,.11*wd-.10*p,.014*Math.sin(t*1.15+.9)*q+.25*wd+.06*p),H=btw('ham',btw('ham',hv,mvP(PZ.ham.up,jx*1.5,jy*1.5+.01*br),LG.hr),PZ.ham.hit,LG.hs),Cp=btw('chi',cv,mvP(PZ.chi.hit,0,mode==='hit'?-.035*Math.exp(-A.t*9)*Math.cos(A.t*38):0),LG.cr);
const hM=M4.mul(M,hndM('ham',H)),cM=M4.mul(M,hndM('chi',Cp)),rM=M4.chain(M,M4.T(...V3.mix(RCG[0],RCG[1],p)),M4.Z(LG.rr),M4.S(mix(RCS[0],RCS[1],p)));
LG.tip=M4.pt(cM,TIPL);LG.but=M4.pt(cM,BUTL);LG.el=[M4.pt(M,elP('ham',H)),M4.pt(M,elP('chi',Cp))];LG.wr=[M4.pt(hM,HW),M4.pt(cM,HW)];
LG.D={y:oy+gs*mix(-.80,-.46,wd),z:oZ+gs*-.30,r:gs*mix(.365,.325,wd)};
LG.it={head:hm,ham:hM,chi:cM,ring:rM};
let i=0;for(const m of[hm,hM,cM,rM])for(let j=0;j<16;j++)if((j&3)<3)LG.num[i++]=m[j];for(const v of[LG.lid,LG.l3,LG.eg,LG.gx,LG.rg,LG.rf,LG.dim,LG.pl])LG.num[i++]=v}
const glz=(p,C)=>{const k=C/(C-p[2]);return[p[0]*k,p[1]*k]};
const LZU=(u,o)=>{for(const k in o){const l=u[k];if(l===undefined)continue;const v=o[k];if(typeof v==='number')gl.uniform1f(l,v);else if(v.length===3)gl.uniform3fv(l,v);else if(v.length===4)gl.uniform4fv(l,v);else if(v.length===2)gl.uniform2fv(l,v);else if(v.length===16)gl.uniformMatrix4fv(l,false,v)}};
const lzD=(u,m,M)=>{gl.uniformMatrix4fv(u.uM,false,M);gl.uniform3fv(u.uBm,m.b);gl.uniform3fv(u.uBz,m.z);gl.bindVertexArray(m.v);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0)};
const meshOf=(n,lite)=>!lite&&FULL[n]||MZ[n];
const ZB={h:[0,0,0,0,0,0],hx:[0,1,0,0,1,0],hr:[0,0,1,0,0,1],hn:[27,27],
a:[.272,HX[0],HX[1],...HW],ax:[0,0,1,...HF],ar:[1,0,0,1,0,0],an:[8,11],c:[...HW,...HW],cx:[HF[0],HF[1],-HF[2],HF[0],HF[1],-HF[2]],
r:[0,0,0,0,0,0],rx:[0,0,1,0,0,1],rr:[0,1,0,0,1,0],rn:[64,64],d:[0,0,0,0,0,0],dx:[0,-1,0,0,-1,0],dr:[0,0,1,0,0,1],dn:[20,20]};
const band=(u,o,x,r,n)=>{gl.uniform3fv(u.uBo,o);gl.uniform3fv(u.uBx,x);gl.uniform3fv(u.uBr,r);gl.uniform2fv(u.uBn,n)};
function lzCom(p,vp,L,o){const u=p.u;gl.useProgram(p.p);LZU(u,{uVP:vp,uSM:G.sm,uCam:V.eye,uKey:KEYL,uAmb:V.amb,uT:V.t%900,uCo:L.co,uEy:L.ey,uDg:L.dg,uKeyC:L.kc,uFg:L.fg,uDim:1,uFade:1,uTx:1,uSo:0,uLt:0,uLd:0,uMi:1,uEg:0,uDs:[0,0,0,0],uDt:[0,0,0,0],uGl:[1.1,.5,.12],uBs:[0,0,0,99],...o});gl.uniform4fv(u.uLp,L.lp);gl.uniform3fv(u.uLc,L.lc);bindT(p,'uNz',0,G.nz);if(u.uRl)bindT(p,'uRl',1,G.rl);if(u.uZi)bindT(p,'uZi',2,G.zi);if(u.uFm)bindT(p,'uFm',3,LM.face);bindT(p,'uSh',4,G.sh.t);return u}
function lids(){const E=LM.eye,E3=LM.eye3,hm=LG.hm,ab=M4.chain(M4.T(0,E[1],E[2]),M4.X(LG.lid*DEG),M4.T(0,-E[1],-E[2]));return[['lid',M4.mul(hm,ab)],['lid3',M4.chain(hm,M4.T(...E3),M4.Y(LG.l3*DEG))],['lid3',M4.chain(hm,M4.T(...E3),M4.Z(PI),M4.Y(LG.l3*DEG))]]}
function leiShadow(BM){const c=M4.pt(LG.M,[0,-.1,-.9]),s=1.75*LG.gs,sm=G.sm=M4.mul(M4.ortho(s,2,12),M4.look(V3.add(c,KEYL,7),c)),p=G.psh,u=p.u;gl.bindFramebuffer(gl.FRAMEBUFFER,G.sh.f);gl.viewport(0,0,SHN,SHN);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.CULL_FACE);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,sm);
for(const n in LG.it)lzD(u,MZ[n],LG.it[n]);for(const[n,M]of lids())lzD(u,MZ[n],M);if(BM)lzD(u,MZ.drum,BM);gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.CULL_FACE)}
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=smoothstep(.12,.6,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
if(t>2.5&&t<3.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(S/q.w+1e-5),1.,18.);e.x*=st;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
q.xy+=e*S*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5))discard;
if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
else if(t<1.5){vec2 q=u*vec2(1.12+.5*fract(k.y*3.7),1.05);q.x+=.28*sin(u.y*2.6+k.y*5.);float e=max(abs(q.x)+.30*abs(q.y),abs(q.y)*(1.02+.3*fract(k.y*7.1)))-.82;if(e>.08)discard;float a=c.a*smoothstep(.08,.0,e);o=vec4(c.rgb*(.42+.85*smoothstep(-1.1,1.1,u.x+u.y*.7+.6*sin(k.y*9.)))*a,a);}
else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a;o=vec4(c.rgb*a,a*.80);}
else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x);o=vec4(c.rgb*c.a*a,0.);}
else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
const VC=HEAD+`in vec3 aP,aN;in vec4 aC,aD,aE;uniform mat4 uVP;out vec3 vL,vW,vN;out vec4 vC,vQ;${ROT}void main(){vec3 p=rot(aE,aP*aD.w)+aD.xyz;vQ=aE;vL=aP;vW=p;vN=rot(aE,aN);vC=aC;gl_Position=uVP*vec4(p,1.);}`;
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB,uCk;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv,uCr;uniform vec2 uRc;uniform vec3 uRy;uniform vec4 uSp;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-uRc)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.*smoothstep(.03,.18,r);}
float cb=0.,cd=0.,ct=0.;if(uCr.x>.002){float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.075*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1);
vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=aces(c);c=pow(c,vec3(1./2.2));
c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*vec3(.20,.145,.075);c*=1.-.72*cd;c+=cb*vec3(.95,.80,.55)*.62*(1.-.5*c);
c=mix(c,c*c*(3.-2.*c),.18);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

const MD={};
function models(){MD.coin=new Mesh().lathe([[0,-.085,5],[.80,-.085,5],[.84,-.115,0],[.955,-.115,0],[.99,-.07,0],[1,0,0],[.99,.07,0],[.955,.115,0],[.84,.115,0],[.80,.085,5],[0,.085,5]],26).up()}
const V={eye:[0,0,CZ],tgt:[0,0,0],fov:1,roll:0,sx:0,sy:0,sh:[0,0],t:0,dim:1,exp:1,bl:.085,vig:.45,rad:0,rc:[.5,.5],ca:0,sat:1.05,ray:0,rayP:[0,0,-5],rayC:[1,.64,.24],wv:[.5,.5,0,0],amb:1,key:1,fade:1,ck:0,ckr:0,ckc:[.5,.5],
core:.55,eyeR:1,rot:0,tw:1.25,thick:1,sw:[0,0,0,0],dk:1,rain:0,flash:0};
const FL=Array.from({length:4},()=>({p:[0,0,-2],r:1,c:[1,.80,.54],i:0,d:9,n:0}));
const LT=Array.from({length:5},()=>({p:[0,0,0],r:.1,c:[1,.7,.3],i:0,d:14}));let ltI=0;
const lamp=(p,i,r=.12,d=14,c=[1,.72,.34])=>{const l=LT[ltI];ltI=(ltI+1)%LT.length;l.p=p;l.i=i;l.r=r;l.d=d;l.c=c};
const FERN={v:null,n:0,age:9,I:0,x:0,y:0,ox:0,oy:0,w:1};
const DR=[];
class Drum{constructor(id,x,y,n=0){this.id=id;this.no=n;this.X=new Spr(x,420,34);this.Y=new Spr(y,420,34);this.z=new Spr(-3.4,150,15);this.z.to=0;this.r=new Spr(.34,160,20);this.sq=new Spr(0,900,18);this.on=true;this.glow=0;this.gT=.30;this.fp=1;this.fT=0;this.burn=0;this.hot=0;this.t=0;this.sd=[Math.random(),Math.random()];this.dead=false;this.alive=true;this.fi=0;this.fade=1;this.tx=new Spr(0,200,14);this.ty=new Spr(0,200,14);this.touch=true}
step(dt){this.t+=dt;this.X.step(dt);this.Y.step(dt);this.z.step(dt);this.r.step(dt);this.sq.step(dt);this.tx.step(dt);this.ty.step(dt);this.glow+=(this.gT-this.glow)*(1-Math.exp(-dt*9));{const f=this.no?0:this.fT;this.fp+=(f-this.fp)*(1-Math.exp(-dt*(f>this.fp?16:3.4)))}this.hot*=Math.exp(-dt*.95);if(this.z.x>.02){this.z.x=.02;this.z.v*=-.25}}
M(){return M4.chain(M4.T(this.X.x,this.Y.x,this.z.x-this.sq.x*.05),M4.X(this.tx.x),M4.Y(this.ty.x),M4.X(PI/2),M4.S(this.r.x))}
rim(a){const r=this.r.x*.98;return[this.X.x+Math.cos(a)*r,this.Y.x+Math.sin(a)*r,this.z.x+.01]}
top(){return[this.X.x,this.Y.x,this.z.x]}}
const BG={on:1,z:new Spr(0,60,12),r:.36,glow:.55,fp:.9,sq:new Spr(0,700,13),rx:0,ry:0,y:-.8,zz:-.3};
const MAXP=900,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vy*=d;p.vz=p.vz*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt)}}
const RN=Array.from({length:150},()=>({x:0,y:0,z:9,v:5}));
function rainStep(dt){const hx=G.cw/Math.min(G.cw,G.ch),hy=G.ch/Math.min(G.cw,G.ch);for(const r of RN){r.z-=r.v*dt;if(r.z<-4.6||r.z>8){r.z=R(.6,2.6);r.x=R(-1.3,1.3)*hx;r.y=R(-1.3,1.3)*hy;r.v=R(5.5,8.5)}}}
const CMAX=150,CB=new Float32Array(CMAX*8),CO=[];
function coin(o){if(CO.length>=CMAX)CO.shift();CO.push(Object.assign({x:0,y:0,z:3,vx:0,vy:0,vz:-1,q:qa(V3.nz([R(-1,1),R(-1,1),R(-1,1)]),R(0,TAU)),w:[R(-9,9),R(-9,9),R(-9,9)],s:.062,l:0,b:0},o))}
function stepC(dt){for(let i=CO.length-1;i>=0;i--){const c=CO[i];c.l+=dt;c.vz-=6.8*dt;const z0=c.z;c.x+=c.vx*dt;c.y+=c.vy*dt;c.z+=c.vz*dt;const[a,b,e]=c.w,W=Math.hypot(a,b,e),h=W*dt/2,s=W>1e-4?Math.sin(h)/W:0,q=qm([a*s,b*s,e*s,Math.cos(h)],c.q),l=Math.hypot(...q);c.q=q.map(v=>v/l);
if(c.b<4&&c.vz<0&&z0>.04&&c.z<=.04)for(const d of DR){if(!d.alive||d.z.x<-.2)continue;const r=Math.hypot(c.x-d.X.x,c.y-d.Y.x);if(r<d.r.x*1.02){c.z=.041;c.vz=-c.vz*R(.26,.42);const k=R(.25,.8);c.vx=c.vx*.6+(c.x-d.X.x)/(r+.01)*k;c.vy=c.vy*.6+(c.y-d.Y.x)/(r+.01)*k;c.w=c.w.map(v=>v*.7+R(-6,6));c.b++;d.sq.v+=.5;coinHit(c,d);break}}
if(c.z<-4.2)CO.splice(i,1)}}
let coinHit=()=>{};
const AR=[],GOLD=[1,.66,.24],HOTG=[1,.86,.58];
function arcA(o){AR.push(Object.assign({l:0,L:.16,w:.010,i:3,n:3,nx:0,o:[],k:5,am:.16,g:1,tw:.35,c:GOLD},o))}
function arcStep(dt){for(let i=AR.length-1;i>=0;i--){const a=AR[i];a.l+=dt;if(a.l>=a.L){AR.splice(i,1);continue}a.nx-=dt;if(a.nx<=0){a.nx=R(.028,.055);const A=a.a(),B=a.b(),m=a.m?a.m(A,B):null,P=m?zigs(bez(A,m,B,6),a.k-2,a.am):zig(A,B,a.k,a.am);a.o=[[P,a.w,a.w*(a.e||.8),1,1]];twigs(a.o,P,a.n,V3.len(V3.sub(A,B))*a.tw,a.w*.55,.55,1);a.f=R(.55,1.15)}a.g=Math.min(1,a.l/.02)*Math.pow(1-a.l/a.L,.45)*a.f}}
const noi=(x,s)=>Math.sin(x*1.9+s)*.5+Math.sin(x*4.3+s*2.1)*.3+Math.sin(x*9.7+s*3.7)*.2;
function fil(d){const t=V.t,sd=d.sd[0]*50,s=LG.tip,g=glz(s,V.eye[2]),a=Math.atan2(g[1]-d.Y.x,g[0]-d.X.x)+.50*noi(t*.8,sd),r=d.r.x*.97,b=[d.X.x+Math.cos(a)*r,d.Y.x+Math.sin(a)*r,d.z.x-.03],P=bez(s,[mix(s[0],b[0],.45),mix(s[1],b[1],.45),-.85],b,24),x=d.fi,f=.90+.10*noi(t*9,sd);if(!d.jg||t>d.jt){d.jt=t+R(.06,.10);d.jg=P.map(()=>[R(-1,1),R(-1,1)])}
const mk=(o,am,jm)=>P.map((p,i)=>{const k=i/24,e=Math.sin(Math.PI*k),j=d.jg[i];return[p[0]+(noi(k*5.5-t*4.2+o,sd)*am+j[0]*jm)*e,p[1]+(noi(k*5.5-t*3.7+o,sd+9)*am+j[1]*jm)*e,p[2]]});
strip(mk(0,.10,.024),.0040+.0030*x,.0065+.0045*x,(.8+2.2*x)*f,(1.2+3.4*x)*f,GOLD);strip(mk(3,.16,.020),.0025+.0015*x,.0040+.003*x,.6*x*f,1.9*x*f,GOLD);if(x>.4)strip(mk(6,.21,.020),.0024,.0040,.7*(x-.4)*f,2.0*(x-.4)*f,GOLD)}
const BO={o:[],t:9,a:0,p:[0,0,0]};
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0,0],tell=()=>on&&on(clamp(.04+pg[0]*.46+pg[1]*.20+pg[2]*.30)),d1=getZ('./lei-v1',k=>{pg[0]=k;tell()}),d2=getZ('./shou-v1');d1.catch(()=>0);d2.catch(()=>0);
const zi=await img('./zi.webp');G.zi=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.zi);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,zi);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
const A7=['aP','aN','aC','aD','aE','aF','aG'],Q=[],P=(v,f,at=A7)=>{const o={u:{}};Q.push([o,progQ(v,f,at),v,f]);return o};G.pz={};for(const n of[0,2,4,5])G.pz[n]=P(VLZ,shFix(FLZ(n)),ALZ);G.psh=P(VLS,FLS,ALZ);G.pcb=P(VQ,FCB);G.pn3=P(VQ,FN3);G.pv0=P(VQ,FV0);G.pv1=P(VQ,FV1);G.pcy=P(VQ,FCY);G.pcl=P(VQ,FCC);G.pbk=P(VBK,FBK);G.pcs=P(VBK,FCS);G.pb=P(VB,FB);G.pf=P(VF,FF);G.pp=P(VP,FP);G.pco=P(VC,FG);G.pc=P(VQ,FC);const pfn=P(VQ,FN);gl.flush();
for(let i=0;i<Q.length;i++){await progW(Q[i][1]);progE(...Q[i]);pg[1]=(i+1)/Q.length;tell()}
{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t),p=pfn;gl.viewport(0,0,512,512);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
G.n3=(G.n3o=vo3(N3S,N3S,N3S)).t;for(const k of['S','T','R'])gl.texParameteri(gl.TEXTURE_3D,gl['TEXTURE_WRAP_'+k],gl.REPEAT);gl.activeTexture(gl.TEXTURE0);G.sh=shTex(SHN);shPar(G.mc);
{const D=await d1,E=await d2;pg[0]=1;tell();for(const p of D.H.lite)MZ[p.name]=upM(D,p);Object.assign(LM,D.H.marks);LM.fa=D.H.face;G.rl=picT(runZ(unpx(D,D.H.relief)),D.H.relief.w,D.H.relief.h,1);LM.face=picT(runZ(unpx(D,D.H.face)),D.H.face.w,D.H.face.h,1);const up=(D,n)=>()=>{const p=D.H.full.find(p=>p.name===n);if(p)FULL[n]=upM(D,p)};
G.fin=laterZ([[D],up(D,'head'),()=>{up(D,'lid')();up(D,'lid3')()}],[[E],up(E,'ham'),up(E,'chi'),up(E,'ring'),up(E,'drum'),function*(){const r=E.H.face,x=yield*unpx(E,r),o=LM.face;LM.face=picT(x,r.w,r.h,1);gl.deleteTexture(o)}])}
models();
const dyn=(bytes,at,st,dv)=>{const v=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.DYNAMIC_DRAW);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);if(dv)gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return{v,b}};
{const q=dyn(BV.byteLength,[[0,0],[1,16],[2,32]],48);G.bv=q.v;G.bb=q.b}{const q=dyn(4000*8*4*3,[[0,0],[1,16]],32);G.fv=q.v;G.fb=q.b}
{const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);for(const[l,o]of[[3,0],[4,16],[5,32],[6,48]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,64,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);G.pv=v}
G.cb=gl.createBuffer();gl.bindVertexArray(MD.coin.vao);gl.bindBuffer(gl.ARRAY_BUFFER,G.cb);gl.bufferData(gl.ARRAY_BUFFER,CB.byteLength,gl.DYNAMIC_DRAW);for(const[l,o]of[[3,0],[4,16]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,32,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);
{const g=cloudA();let k=0;while(!g.next().done){if(++k%3===0)await new Promise(r=>setTimeout(r,0));pg[2]=Math.min(.9,k/90);tell()}CLO.job=cloudB();if(CLO.ms<22){let k=0;while(CLO.job){cloudStep(14);if(++k%2===0)await new Promise(r=>setTimeout(r,0))}}}
await G.fin();on&&on(1);G.ok=true;return true}
const proj=p=>{const m=V.vp;if(!m)return[.5,.5,1];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5,w]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
const unit=()=>Math.min(G.cw,G.ch)/2,gls=(x,y)=>{const u=unit();return[(x-G.cw/2)/u,(G.ch/2-y)/u]};
const KEYD=V3.nz([-.45,.55,.70]);
function draw(){resize();const W=cv.width,H=cv.height,as=W/H,kc=[2.5*V.key,2.15*V.key,1.72*V.key],C=V.eye[2];
const pr=M4.persp(V.fov,as,.08,40);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=M4.look(V.eye,V.tgt,V.roll),vp=M4.mul(pr,vm);V.vp=vp;const tf=Math.tan(V.fov/2),hh=tf*C;leiPose();
const ck=Math.min(V.core,.55+(V.core-.55)*.62),co=[2.73*ck,1.455*ck,.455*ck],cd=[1.0*V.core,.50*V.core,.150*V.core],lp=[0,0,-5.2,V.core>.01?.55:0],lc=cd.map(v=>v*2.6);for(const l of LT){lp.push(...l.p,l.i>.02?l.r:0);lc.push(l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i)}const LP=new Float32Array(lp),LC=new Float32Array(lc);
const cand=[];for(const f of FL)if(f.i>.01)cand.push([f.i*f.r*f.r,f.p,f.r,f.c,f.i]);for(const l of LT)if(l.i>.05)cand.push([l.i*.16,[l.p[0],l.p[1],Math.min(l.p[2],-.5)],.62,l.c,l.i*.55]);cand.sort((a,b)=>b[0]-a[0]);const fp=new Float32Array(12),fc=new Float32Array(9);cand.slice(0,3).forEach((q,i)=>{fp.set([...q[1],q[2]],i*4);fc.set(q[3].map(v=>v*q[4]*(mode==='hit'?.34:.26)),i*3)});
let BM=null;BG.y=LG.D.y;BG.r=LG.D.r;BG.zz=LG.D.z+BG.z.x;if(BG.on>.01)BM=M4.chain(M4.T(0,BG.y,BG.zz-BG.sq.x*.06),M4.X(BG.rx),M4.Y(BG.ry),M4.X(PI/2),M4.S(BG.r));
const M=LG.M,ey=M4.pt(M,[0,1.15,-4.9]),hot=clamp(BO.a/9),lite=G.lite||DR.length>8;gl.disable(gl.BLEND);leiShadow(BG.on>.5?BM:null);
gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,H);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
{const p=G.psh,u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,vp);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.CULL_FACE);gl.colorMask(false,false,false,false);const q=M4.chain(M4.T(0,-.75,0),M4.S(.95),M4.T(0,.5,0));for(const d of DR)if(d.fade>=1&&d.z.x>-.35)lzD(u,MZ.drum,M4.mul(d.M(),q));gl.colorMask(true,true,true,true);gl.disable(gl.CULL_FACE)}
gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
const gx=[hh*as,hh,-V.sx-V.sh[0],-V.sy-V.sh[1]],am=V.amb,cu=(p,o)=>{const u=p.u;gl.useProgram(p.p);LZU(u,{uGx:gx,uRo:V.roll,uT:V.t%2000,uKc:[.060,.0625,.067].map(v=>v*am*V.key*(1-.45*hot)),uCo:co,uAt:[.0034*am,.0041*am,.0054*am],uCam:V.eye,uDk:V.dk,uAl:1,uMs:0,...o});gl.uniform4fv(u.uFp,fp);gl.uniform3fv(u.uFc,fc);bindT(p,'uNz',4,G.nz);return u};
{const g=glz(ey,C),z=(q)=>mix(1,(C/(C+q))/(CZ0/(CZ0+q)),.5)*mix(1,clamp(LG.gs/1.13*(C+1.6)/(CZ0+1.6)*CZ0/C,.7,1.2),.8),p=G.pcl;cu(p,{uEo:[g[0],g[1],V.eyeR/z(4.4),V.eyeR/z(2.4)],uSw:V.sw,uZz:[-4.2,-2.4,0,0],uR0:[Math.cos(V.rot*.55),Math.sin(V.rot*.55)],uR1:[Math.cos(V.rot),Math.sin(V.rot)],uTw:(V.tw-1.25)*.7});for(const[n,i,t]of[['uA0',0,CLO.D[0].t[0]],['uL0',1,CLO.D[0].t[1]],['uA1',2,CLO.D[1].t[0]],['uL1',3,CLO.D[1].t[1]]])bindT(p,n,i,t);quad()}
const kl=mix(1.35,1.12,LG.pl)*V.key,LL={co:co.map(v=>v*.55),ey,kc:[kl,kl*.925,kl*.80],fg:[.010*am,.011*am,.014*am],dg:V3.add([1.1,.61,.20].map(v=>v*BG.on*(.55+BG.glow*.9)*am),[2.5,1.55,.62],hot).map((v,i)=>v+[.30,.17,.055][i]*A.x*LG.pl),lp:LP.slice(),lc:LC.map((v,i)=>i<3?v:v*.45)};
{const t=LG.tip,b=BG.on>.01&&hot<.02;LL.lp.set(b?[0,BG.y+.16,BG.zz+.14,.16*BG.r/.365]:[t[0],t[1],t[2]+.05,hot>.01?.10:0]);LL.lc.set(b?[.80,.52,.22].map(v=>v*BG.on*(.4+BG.glow)*am):[2.4*hot,1.5*hot,.6*hot])}
const dim=LG.dim,solid=()=>{gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.enable(gl.CULL_FACE);gl.disable(gl.BLEND)},over=()=>{gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)};
solid();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);{const y=LG.it.ring[13],u=lzCom(G.pz[4],vp,LL,{uFa:[y-.82*LG.gs,y-.40*LG.gs,LG.gs,0],uDim:dim*.92,uSo:1,uDs:[(.27+.30*LG.rf)*mix(.3,1,V.dk),LG.rg,LG.rf,0]}),m=meshOf('ring',lite);band(u,ZB.r,ZB.rx,ZB.rr,ZB.rn);gl.uniform1f(u.uLt,m===MZ.ring?1:0);lzD(u,m,LG.it.ring)}
over();gl.disable(gl.DEPTH_TEST);gl.depthMask(false);const k0=LG.gs*C/(C-LG.oz+LG.gs)/(CZ0/(CZ0+1)),ky=LG.oy*C/(C-LG.oz+LG.gs),pk=G.pbk,bnk=()=>{bindT(pk,'uA0',0,CLO.D[2].t[0]);bindT(pk,'uL0',1,CLO.D[2].t[1])},drift=.018*Math.sin(LG.t*.11);
{const R=CLO.R[2],pl=LG.pl;cu(pk,{uZz:[-.95,0,0,0],uRc:[(R[0]+R[2]/2+drift)*k0,(R[1]+R[3]/2)*k0+ky,R[2]/2*k0,R[3]/2*k0],uUv:[0,0,1,1],uEd:[mix(-9,-1.62*k0+ky,pl),mix(-8,-.98*k0+ky,pl),.74,.97]});bnk();gl.bindVertexArray(G.q);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
solid();{const u=lzCom(G.pz[0],vp,LL,{uDim:dim,uSo:1,uTx:1,uEg:LG.eg,uGz:V3.nz([LG.gx,mix(-.42,-.30,LG.pl),1]),uFa:[LM.fa.x1,LM.fa.y0,LM.fa.y1,LM.fa.z0],uFz:LM.fa.z1-LM.fa.z0}),E=LM.eye,E3=LM.eye3;gl.uniform3fv(u.uEc,[...E,-E[0],E[1],E[2],...E3]);gl.uniform1fv(u.uEr,[LM.eyeR[0],LM.eyeR[0],LM.eye3R[0]]);band(u,ZB.h,ZB.hx,ZB.hr,ZB.hn);const m=meshOf('head',G.lite);gl.uniform1f(u.uLt,m===MZ.head?1:0);lzD(u,m,LG.hm);gl.uniform1f(u.uLd,1);for(const[n,X]of lids())lzD(u,meshOf(n,G.lite),X)}
const pf=(x,y,r,sx,sy,sr,a,f)=>{const u=pk.u,R=CLO.R[2];gl.uniform4f(u.uRc,x,y,r,r);gl.uniform4f(u.uUv,(sx-(f?-sr:sr)-R[0])/R[2],(sy-sr-R[1])/R[3],(f?-2:2)*sr/R[2],2*sr/R[3]);gl.uniform1f(u.uAl,a);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)},puf=()=>{over();gl.disable(gl.DEPTH_TEST);gl.depthMask(false);cu(pk,{uZz:[-.7,0,0,0],uMs:1});bnk();gl.bindVertexArray(G.q)};
['ham','chi'].forEach((n,i)=>{solid();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);const u=lzCom(G.pz[2],vp,LL,{uDim:dim,uSo:1,uTx:HK}),m=meshOf(n,lite);gl.uniform1f(u.uLt,m===MZ[n]?1:0);gl.uniform1f(u.uMi,i?-1:1);gl.uniform4fv(u.uBs,i?[0,0,0,99]:LM.hamF);if(i)band(u,ZB.c,ZB.cx,ZB.ar,[11,11]);else band(u,ZB.a,ZB.ax,ZB.ar,ZB.an);lzD(u,m,LG.it[n]);
puf();const g=glz(LG.el[i],C),w=glz(LG.wr[i],C),q=(a,b,c,r,...z)=>pf(mix(g[0],w[0],a)+b*k0,mix(g[1],w[1],a)+c*k0,r*k0,...z);q(.02,i?.10:-.10,-.04,.36,i?.77:-.77,-.70,.40,1,0);q(mix(.02,.24,LG.pl),i?mix(-.10,0,LG.pl):mix(.10,0,LG.pl),mix(-.15,-.07,LG.pl),mix(.27,.30,LG.pl),i?.60:-.60,-1.03,.32,1,1)});
puf();
if(BM){const g=glz([0,BG.y,BG.zz],C),q=BG.r*C/(C-BG.zz),a=BG.on*BG.on;pf(g[0]-.80*q,g[1]-1.02*q,.72*q,-.50,-1.03,.34,a,0);pf(g[0]+.84*q,g[1]-1.00*q,.74*q,.50,-1.03,.34,a,1)}
gl.enable(gl.BLEND);{const p=G.pcs,u=cu(p,{uUv:[0,0,1,1]});gl.blendFunc(gl.ZERO,gl.SRC_COLOR);gl.bindVertexArray(G.q);const ad=(x,y,z,r,a)=>{const g=glz([x,y,z-.45*r/.4],C),e=r*1.12*C/(C-z+.45*r/.4)*2.6;gl.uniform4f(u.uRc,g[0],g[1],e,e);gl.uniform1f(u.uAl,a*ss(-2.2,-.5,z));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};for(const d of DR)if(d.z.x>-2.2&&d.fade>.01)ad(d.X.x,d.Y.x,d.z.x,d.r.x,d.fade)}
gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.enable(gl.CULL_FACE);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
{const hb=BM&&BG.on>.01,p=G.pz[5];if(hb||DR.length){const m0=meshOf('drum',G.lite),m1=meshOf('drum',lite),D0={...LL,co:cd,ey:[0,0,-5.2],dg:[0,0,0],lp:LP,lc:LC,kc:kc.map((v,i)=>v*.80)};
if(hb){const u=lzCom(p,vp,{...LL,dg:[0,0,0],lp:LP,lc:LC},{uSo:BG.on>.5?1:0,uFade:BG.on,uTx:1.2,uDs:[BG.glow,BG.fp,0,0],uDt:[.3,.7,0,0],uGl:[1.6*.95,.82*.95,.25*.95],uBs:LM.bst});band(u,ZB.d,ZB.dx,ZB.dr,ZB.dn);gl.uniform1f(u.uLt,m0===MZ.drum?1:0);lzD(u,m0,BM)}
if(DR.length){const u=lzCom(p,vp,D0,{uBs:LM.bst,uGl:[1,.58,.18]});band(u,ZB.d,ZB.dx,ZB.dr,ZB.dn);gl.uniform1f(u.uLt,m1===MZ.drum?1:0);for(const d of DR.slice().sort((a,b)=>a.z.x-b.z.x)){if(d.z.x<-3.2||d.fade<.01)continue;gl.uniform1f(u.uFade,d.fade);gl.uniform1f(u.uTx,d.r.x*3);gl.uniform4f(u.uDs,d.hot>.01||d.glow<d.gT?d.glow:mix(d.gT,d.glow,.5),d.fp,d.hot,d.burn);gl.uniform4f(u.uDt,d.sd[0],d.sd[1],d.no,0);lzD(u,m1,d.M())}}}}
gl.disable(gl.CULL_FACE);
const com=p=>{const u=p.u;gl.useProgram(p.p);gl.uniformMatrix4fv(u.uVP,false,vp);u.uCam&&gl.uniform3fv(u.uCam,V.eye);u.uKey&&gl.uniform3fv(u.uKey,KEYD);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uCo&&gl.uniform3fv(u.uCo,cd);u.uNz&&bindT(p,'uNz',0,G.nz);u.uFade&&gl.uniform1f(u.uFade,1);return u};
if(CO.length){CO.forEach((c,i)=>{CB.set([c.x,c.y,c.z,c.s,...c.q],i*8)});gl.bindBuffer(gl.ARRAY_BUFFER,G.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,CB,0,CO.length*8);com(G.pco);gl.bindVertexArray(MD.coin.vao);gl.drawElementsInstanced(gl.TRIANGLES,MD.coin.n,gl.UNSIGNED_INT,0,CO.length)}
gl.depthMask(false);gl.blendFunc(gl.ONE,gl.ONE);bn=0;for(const d of DR)if(d.fi>.02)fil(d);for(const a of AR)flush(a.o,a.c,a.i*a.g);if(BO.a>.01)flush(BO.o,HOTG,BO.a);
if(V.rain>.01)for(const r of RN){if(r.z>2.9)continue;const k=.10*V.rain*Math.min(1,(r.z+4.6)*.6);strip([[r.x,r.y,r.z],[r.x,r.y,r.z+.16+.22*V.rain]],.0030,.0030,k,k*.2,[.80,.86,1])}
if(bn){gl.bindBuffer(gl.ARRAY_BUFFER,G.bb);gl.bufferSubData(gl.ARRAY_BUFFER,0,BV,0,bn*12);const u=com(G.pb);gl.uniform1f(u.uAs,as);gl.uniform1f(u.uTf,tf);gl.uniform1f(u.uPx,1.15/H);gl.bindVertexArray(G.bv);gl.drawArrays(gl.TRIANGLE_STRIP,0,bn)}
let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}}
if(pn){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16);const u=com(G.pp);gl.uniform1f(u.uAs,1/as);gl.uniform1f(u.uTf,tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn)}
if(FERN.n&&FERN.age>=0&&FERN.age<4.2&&FERN.I>.01){gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE);const p=G.pf,u=p.u;gl.useProgram(p.p);gl.uniform2f(u.uRes,G.cw,G.ch);gl.uniform2f(u.uOf,FERN.ox,FERN.oy);gl.uniform1f(u.uWd,FERN.w);gl.uniform1f(u.uAge,FERN.age);gl.uniform1f(u.uI,FERN.I);gl.uniform1f(u.uT,V.t%60);gl.bindVertexArray(G.fv);gl.drawArrays(gl.TRIANGLE_STRIP,0,FERN.n)}
gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);resolveBloom(.95,.88);
gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);if(G.ck)bindT(G.pc,'uCk',2,G.ck);const e1=proj(V.rayP);
gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,as);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,.014);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,...V.wv);gl.uniform4f(c.uCr,G.ck?V.ck:0,V.ckr,V.ckc[0],V.ckc[1]);quad();gl.activeTexture(gl.TEXTURE0)}
const setFern=f=>{const m=f.mesh();gl.bindBuffer(gl.ARRAY_BUFFER,G.fb);gl.bufferData(gl.ARRAY_BUFFER,m.v,gl.DYNAMIC_DRAW);FERN.n=m.n;FERN.x=f.x;FERN.y=f.y;FERN.ox=FERN.oy=0;FERN.age=-1;FERN.w=Math.max(1.9,Math.min(G.cw,G.ch)*.0102)};
class SSnd{
/* 每个声音最重的那一下，离叫它多少秒。量出来的，画面照这个对；喇叭自己慢多少另外看 lag()。run 是那口气吸完、该叫 strike 的时候 */
static HIT={press:.01,lift:.01,lock:.136,arc:.01,flash:.09,run:.16,strike:.004,spread:.022,burn:.01,stamp:.01,safe:.016,next:.01,win:1.016,coin:.01,scroll:.36,flip:.1,big:.01,no:.01,heart:.02,ui:.016,swish:.1};
/* 每样东西放多大：量过再定 */
static G={amb:.032,yu:.5,yuan:2.2,press:.75,shui:.34,dian0:.12,lift:.34,xia:.12,lock:.42,hao:.17,feng:.115,xiao:.115,long:.105,gu:.25,zg:.15,heart:.23,arc:.68,men:.16,run:.6,still:.03,air:.005,strike:1.34,gun:1.16,spread:.95,burn:1.05,stamp:1,safe:.2,next:.19,win:.52,coin:.5,scroll:.17,flip:.24,big:.5,no:.62,ui:.3,swish:.15};
/* 一段里面并排放几个版本：[几个, 每个几秒]。每次挑跟上次不同的 */
static SL={gu:[9,1.3],shui:[5,.5],dian:[16,.3],pi:[3,.64],gun:[3,4.4],men:[4,2.3],zha:[3,.5],tan:[2,2],yin:[2,.8],jb:[6,.6],zg:[4,.5],ke:[4,.14],zhi:[2,.7],fan:[3,.34],qing:[2,2.4]};
static SR={yun:16000,yu:32000,yuan:12000,feng:24000,xiao:16000,long:12000,gu:32000,da:24000,gun:24000,men:16000,luo:32000,cha:32000,qing:32000,tan:32000,hl:24000,hh:24000};
/* 十面鼓的高低：低音的五声音阶（宫商角徵羽，两个八度） */
static P=[49,55,61.74,73.42,82.41,98,110,123.47,146.83,164.81];
static NV={x:1,stop(){}};
constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.F=null;this.fz=null;this.qt=false;this.sm=-1e9;this.pn=[];
this.q=['ir','ke','zg','silk','gu','shui','dian','da','mu','yun','yu','yuan','pi','gun','feng','xiao','long','lub','lian','hl','men','chou','xia','zha','tan','yin','qing','zhi','fan','jb','luo','cha','zhen','hh'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),400)}
/* 有空就先算一点，一次最多四毫秒，画面不会卡。载入后自己开始，这里不开声音 */
warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);if(this.lazy&&performance.now()-this.sm<900){this.tm=setTimeout(()=>this.warm(),900);return}
this.tm=setTimeout(()=>{const k=D(),t0=performance.now();let a=t0,mx=0;if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}
else while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;delete this.B[j.k];if(this.c)break}}this.warm()},this.lazy?40:14)}
/* 还没算好：排到最前面去，这一次先不出声。宁可少一层，也不要卡住画面 */
_rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
/* 拿一段算好的声音（离线量的时候，还没轮到就当场算完） */
buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];
if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
/* 劈过就重新算一份，下一道雷长得不一样。旧的留着用到新的好了为止 */
_again(...ks){for(const k of ks)if(!this.q.some(j=>j.k===k))this.q.push({k});if(this.o.ctx)return;clearTimeout(this.ta);this.ta=setTimeout(()=>{this.lazy=1;this.warm()},5000)}
_init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;
for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}
const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.235*Math.tanh((a-.6)/.235))}sh.curve=cv;
this.gt=G(1);m.connect(cp);cp.connect(lm);lm.connect(this.gt);this.gt.connect(sh);sh.connect(c.destination);
this.hm=G(this.on?1:0);this.hm.connect(lm);
this.xm=G(this.on?1:0);this.xm.connect(sh);
this.ag=G(0);this.ag.connect(m);
this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this._ir();this.warm()}
_ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}
/* d 直接听到的，w 回音，h 直进限幅，k 风暴（心跳一下它就让一让），e 天雷，r 滚雷（字砸下来的时候让一让） */
_bus(){const c=this.c,b={n:0,S:{},ns:[]};for(const k of'dwhker')b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.r.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.k.connect(b.d);return this.b=b}
/* 小总线：大鼓一条、风一条。亮度、回音一起管，每敲一下只多两三个零件 */
_sub(k,f,w,to){const b=this.b;if(b.S[k])return b.S[k];const c=this.c,g=c.createGain(),l=this._bq('lowpass',.5,f),W=c.createGain();g.connect(l);l.connect(to||b.d);W.gain.value=w;l.connect(W);W.connect(b.w);this._open();b.ns.push(g,l,W);return b.S[k]={g,l,W}}
/* 让一让：n 那条总线降到 a 那么大，h 秒之后回来 */
_dk(n,a,h,q=.09,at=.006){const g=this.b[n].gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,at);g.setTargetAtTime(1,t+h,q)}
get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
/* 能不能出声：没开声音、正停在劈之前那半秒，都不行（两秒还没劈，就当那一局不玩了，自己醒过来） */
_ok(){if(this.qt&&this.c&&this.c.currentTime-this.qs>2)this.wake();return !this.qt&&this.live()}
/* 打开总闸。回音隔 w 秒才开：停住之前那场风暴的尾巴还在里面，等它散掉 */
_gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.shut=false}
/* 同一种声音隔不到 d 秒又叫：不理，免得叠成一团 */
_gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
_no(k,d){return !this._ok()||this._gap(k,d)}
/* 这台机器的喇叭还要慢多少秒（蓝牙音箱会很久）；没开声音就是 0 */
lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
/* ---------- 开关 ---------- */
start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;const c0=this.c;if(c0&&c0.state!=='closed'){if(!this.hid&&c0.state!=='running')c0.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);return}
try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=new X({latencyHint:'interactive'});this._init(c);
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}
if(this.want)this.amb(true)}catch(e){this.c=null}}
set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
/* ---------- 发声：每个声部记住自己用过的零件，响完全部拆掉 ---------- */
_go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x)return;v.x=1;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.x)for(const n of[b.d,b.w,b.h,b.k,b.e,b.r,...b.ns])n.disconnect()};return v}
_open(){this._ir();if(this.shut){this.shut=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
/* 滤波器：频率每 128 个取样才重算一次，省电 */
_bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
_nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
/* 放一段算好的：g 多大、r 快慢、w 回音、p 左右（[从, 到, 几秒] 就是走过去）、f 低通、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住让它停 */
play(k,o={}){if(!this._rd(k))return SSnd.NV;const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O:s.buffer.duration-off;let x=s,end=len/r;
if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner(),P=o.p;if(P.length){p.pan.setValueAtTime(P[0],t);p.pan.linearRampToValueAtTime(P[1],t+P[2])}else p.pan.value=P;x.connect(p);x=p;ns.push(p)}
x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
_k(x){x=+x||0;return x<0?0:x>1?1:x}
_p(x){x=+x||0;return x<-1?-1:x>1?1:x}
_r(a,b){return a+Math.random()*(b-a)}
_sm(a,b,x){x=this._k((x-a)/(b-a));return x*x*(3-2*x)}
/* ---------- 云海上面。两层风、一层细雨、一圈很远的雷，长短都不一样，合起来听不出重复 ---------- */
amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
if(on){if(!this.as&&!this._rd('yun','yu','yuan')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},120);return}if(!this.as)this.as=[['yun',1,1],['yun',.79,.75],['yu',1,SSnd.G.yu],['yuan',1,SSnd.G.yuan]].map(([k,r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf(k);s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
this.still=false;g.setTargetAtTime(SSnd.G.amb,t,d)}
else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
/* 刚才全世界停住了，现在慢慢回来 */
_wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
/* ---------- 手指和鼓 ---------- */
/* 第 i 面鼓从哪一份、用多快放：三份鼓皮（58、88、132 赫兹），每份只移一点点，听起来就是十面不同的鼓 */
_gu(i){const f=SSnd.P[i],b=f<68?0:f<104?1:2;return{i:b*3+this._nx('g'+b,3),r:f/[58,88,132][b]}}
/* 同一刻一起按下来的：后面的每一面小一点、再错开几毫秒，加起来还是有力，但是不会破 */
press(i){i=Math.max(0,Math.min(9,i|0));if(this._no('p'+i,.06))return;this._wake(.6);const T=this.t,P=this.pn=this.pn.filter(a=>T-a<.1),m=P.length,q=1/Math.sqrt(1+.6*m),t=T+Math.min(.022,m*.0045),R=this._r,G=SSnd.G,p=(i%2?1:-1)*(.1+.035*i),h=this.b.h,u=this._gu(i);P.push(T);
this.play('gu',{t,i:u.i,r:u.r*R(.99,1.01),g:G.press*q,p,to:h,w:.12});this.play('shui',{t:t+.002,g:G.shui*q*R(.8,1.1),r:R(.9,1.12)*(1+.02*i),p:p*1.4,to:h,w:.06});this.play('dian',{t:t+R(.004,.03),g:G.dian0*q*R(.6,1),r:R(.9,1.2),p,to:h,D:[R(.03,.09),.03]})}
lift(i){i=Math.max(0,Math.min(9,i|0));if(this._no('l'+i,.06))return;const t=this.t,G=SSnd.G,u=this._gu(i),p=(i%2?1:-1)*(.1+.035*i),h=this.b.h;this.play('gu',{t,i:u.i,r:u.r*.88,g:G.lift,f:330,D:[.09,.06],p,to:h,w:.1});this.play('xia',{t,g:G.xia,r:this._r(.94,1.06)*(1.12-.025*i),p,to:h,w:.1})}
no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
big(){if(this._no('big',.12))return;this._wake(.6);const t=this.t,G=SSnd.G;this.play('da',{t,g:G.big,to:this.b.h,w:.25});this.play('shui',{t:t+.002,g:G.shui*.7,r:.82,to:this.b.h,w:.08})}
/* 铁链"锵"地拉紧，底下两支长号角一起吼起来。drive 同一刻就开始叫也没关系：第一声鼓会等号角吹完（0.6 秒）才下来 */
lock(){if(this._no('lk',.4))return;this._wake(.6);const t=this.t,G=SSnd.G,h=SSnd.HIT.lock-.01;this.lk=t+.6;this.play('lian',{t,g:G.lock,to:this.b.h,w:.16});this.play('gu',{t:t+h,i:1,r:.86,g:G.lock*.6,to:this.b.h,w:.15});for(const[r,p]of[[.5,-.35],[.5045,.35]])this.play('hl',{t:t+.06,g:G.hao,r,p,D:[.62,.3],w:.25})}
/* ---------- 风暴：每一格告诉我现在多紧张，其他自己来，只看 x 和已经过了多久（x 顶到 1 之后还会一直往上收紧，F.y）。跟几个人、劈谁、还剩多久都没有关系。
四分之一秒没叫，大小自己掉到零（先排好的，不靠计时器） ---------- */
_fz(t){const z=this.fz;if(z&&!z.some(v=>v.x))return z;if(z)for(const v of z)v.stop(.05);this.fz=null;if(t<(this.fx||0))return null;this.fx=t+.15;if(!this._rd('feng','xiao','long'))return null;const c=this.c,b=this.b,w=this._sub('f',700,.12,b.k);
return this.fz=[['feng',w.g],['xiao',b.k],['long',b.k]].map(([k,to])=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,Math.random()*(s.buffer.duration-.1));const v=this._go([s],[s,g],1e9,k);v.f=g;v.s=s;v.S=1;return v})}
_fl(F,t){const z=this._fz(t),x=F.x,y=F.y,G=SSnd.G;if(!z)return;const w=this.b.S.f;w.l.frequency.setTargetAtTime(420*Math.pow(22,x)*(1+.4*y),t,.12);
[[G.feng*(.2+.8*Math.pow(x,1.2))*(1+.15*y),.8+.5*x+.12*y],[G.xiao*Math.pow(x,1.2)*(1+.5*y),.82+.62*x+.16*y],[G.long*(.45+.55*x)*(1+.15*y),.85+.35*x]].forEach(([g,r],i)=>{const v=z[i],p=v.f.gain;p.cancelScheduledValues(t);p.setTargetAtTime(g,t,.08);p.setTargetAtTime(0,t+.25,.06);v.s.playbackRate.setTargetAtTime(r,t,.1);v.s.stop(t+1)})}
drive(x,n){if(!this._ok())return;const c=this.c,t=c.currentTime,R=this._r;if(t<(this.rq||0))return;x=this._k(x);let F=this.F;if(!x){this.F=null;if(F)this._cut(.2);return}
if(!F||t-F.l>.6)F=this.F={x:0,y:0,a:0,l:t,u:0,nt:Math.max(t+.02,this.lk||0),hb:0,n:0,k:R(.97,1.03),w:R(0,6)};const dt=Math.min(.1,Math.max(0,t-F.l));F.l=t;F.x+=(x-F.x)*(1-Math.exp(-dt/.16));if(x>.96)F.a+=dt;F.y=1-Math.exp(-F.a/1.8);this.sm=performance.now();this._wake(.8);
if(t>F.u){F.u=t+.06;this._fl(F,t)}
if(F.x>.5&&t>F.hb){const e=(F.x-.5)*2;F.hb=t+60/(84+66*e+16*F.y);if(t-(this.hx||-9)>1.2)this._hb(SSnd.G.heart*(.55+.5*e),e,1)}
if(F.nt<t-.03)F.nt=t+.012;
while(F.nt<t+.1)this._beat(F)}
/* 两面大鼓对打，隔的时间从一秒一路缩到十六分之一秒：先是你一下我一下，再是你两下我两下，最后连成一片滚鼓。越急每一下收得越短，所以不会糊；轻重像人打的，一浪一浪。越急两面鼓靠得越近 */
_beat(F){const e=F.x,Y=F.y,R=this._r,G=SSnd.G,i=F.n++,I=Math.pow(.06,e)*F.k,ro=this._sm(.55,.9,e),u=this._sub('u',4200,.16,this.b.k).g,t=Math.max(this.c.currentTime,F.nt+R(-.05,.05)*I*ro),two=I>.15&&I<.5,L=two?i>>1&1:i&1,ac=two?i&1?.76:1:i%4?i%2?.84:.92:1;F.w+=I*5.4;
const v=(.6+.4*e)*(1+.2*Y)*(1-ro*(.2+.16*Math.sin(F.w)))*ac*R(.92,1.06),D=[Math.max(.06,I*.95),.055+.12*(1-e)],p=(L?1:-1)*(.5-.26*e),s=(k,o)=>{this.play(k,Object.assign({t,p,D,to:u},o)).S=1};
s('gu',{i:L*3+this._nx('d'+L,3),r:(L?.94:1.02)*(1+.07*e+.07*Y)*R(.985,1.015),g:G.gu*v*(L?.96:1.05),f:1100+6000*v*(.35+.65*e)});if(e>.4)s('zg',{r:(L?.98:.8)*(1+.08*Y)*R(.97,1.03),g:G.zg*v*this._sm(.4,.8,e),D:[.05,.035]});
F.nt+=two&&!(i&1)?I*.78:two?I*1.22:I}
_hb(g,ten,S){const t=this.t,d=.27-.11*ten;this.play('lub',{t,g,r:.95+.1*ten}).S=S;this.play('lub',{t:t+d,g:g*.68,r:1.22+.12*ten}).S=S;if(S)this._dk('k',.7,.05,.08)}
heart(lv,ten){if(this._no('hb',.2))return;this.hx=this.t;this._hb(SSnd.G.heart*2.19*(.3+.7*(lv==null?.6:this._k(lv))),this._k(ten))}
/* 风暴收掉：风、隆隆声、鼓、心跳 */
_cut(d){this.fz=null;for(const v of[...this.V])if(v.S)v.stop(d)}
/* 一道电弧。十六份、每份都不一样，快慢、长短、亮暗再随机，偶尔两份叠着跑 */
arc(v,p){if(this._no('ar',.035))return;v=this._k(v==null?.6:v);p=this._p(p);const R=this._r,t=this.t,h=this.b.h,g=SSnd.G.arc*(.3+.7*Math.pow(v,1.15))*R(.8,1.08),r=R(.8,1.22)*(1.1-.16*v);this.play('dian',{t,g,r,f:4200+12000*v,p:p*.8,D:[R(.03,.1)+.16*v*R(.4,1),R(.012,.04)],to:h,w:.05+.06*v});
if(v>.35&&Math.random()<.45)this.play('dian',{t:t+R(.012,.07),g:g*R(.35,.7),r:r*R(.7,1.3),p:this._p(p*.8+R(-.25,.25)),D:[R(.02,.1),.02],to:h})}
/* 云里面亮一下，跟着一声闷雷，滚过去 */
flash(v,p){if(this._no('fl',.3))return;v=this._k(v==null?.6:v);p=this._p(p);const R=this._r,a=p*.8;this.play('men',{g:SSnd.G.men*(.3+.7*v)*R(.88,1.06),r:R(.85,1.15)*(1.08-.14*v),f:380+900*v,p:[a,Math.max(-.9,Math.min(.9,-a*.6+R(-.4,.4))),1.6],to:this.b.k,w:.22}).S=1}
/* 有人想跑：整个风暴往里一吸 */
run(){if(this._no('ru',.3))return;const t=this.t,g=this.b.k.gain;this.F=null;this.rq=t+.6;g.cancelScheduledValues(t);g.setTargetAtTime(0,t+.03,.04);this.play('chou',{t,g:SSnd.G.run,to:this.b.h})}
/* ---------- 静：六十毫秒之内什么都没有，连回音。只剩很轻很低的一下心跳、一点点空气。这时候叫什么都不出声 ---------- */
hush(){this.F=null;this.fz=null;this.qt=true;if(!this.live()){this.qs=this.c?this.c.currentTime:0;return}const t=this.t,b=this.b,F=(p,q=.006)=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,q)};this.qs=t;F(this.gt.gain,.007);for(const k of'dwhker')F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.shut=true;b.x=1;for(const v of[...this.V])v.stop(.05);this._bus();
const q=this.xm;this.play('lub',{t:t+.2,g:SSnd.G.still,r:.7,f:420,to:q});this.play('feng',{t:t+.12,g:SSnd.G.air,f:500,D:[.7,.2],to:q})}
/* 静到一半这一局作废了（来电话、第六根手指）：马上解除"叫什么都不出声"，风和雨半秒左右慢慢回来。没有在静的时候叫它，什么都不做 */
wake(){if(!this.qt)return;this.qt=false;if(!this.c)return;this._gate(.7);for(const v of[...this.V])v.stop(.1);this._wake(.17)}
/* ---------- 天雷。v 1 普通，2 最后一道 ---------- */
strike(v){this.qt=false;this.F=null;if(!this.live()||this._gap('st',.15))return;this._gate();this._cut(.04);const t=this.t,G=SSnd.G,big=v>1,b=this.b,k=b.k.gain,z=b.r.gain;this._open();k.cancelScheduledValues(t);k.setTargetAtTime(1,t+.3,.05);z.cancelScheduledValues(t);z.setValueAtTime(1,t);this.rq=t+.2;
this.play('pi',{t,g:G.strike*(big?.92:1),to:b.e,w:.05});this.play('gun',{t,g:G.gun*(big?1.15:1),r:big?.93:1,to:b.r,w:.14});
if(big){this.play('pi',{t:t+.001,g:G.strike*.45,r:.72,to:b.e,D:[.3,.08]});this.play('zhen',{t,g:G.strike*.3,r:.8,to:b.e,D:[.2,.06]})}
this._again('pi','gun','dian','zha');this._wake(1.2,3)}
/* 电在玻璃上炸开，往四边窜 */
spread(){if(this._no('sp',.12))return;this.play('zha',{g:SSnd.G.spread,r:this._r(.95,1.06),to:this.b.h,w:.06})}
burn(){if(this._no('bu',.2))return;this.play('tan',{g:SSnd.G.burn,r:this._r(.94,1.06),to:this.b.h,w:.05})}
stamp(){if(this._no('sm',.08))return;const t=this.t;this.play('yin',{t,g:SSnd.G.stamp,to:this.b.h,w:.12});this._dk('r',.3,.2,.16)}
/* 几只铜磬轻轻一起响 */
safe(){if(this._no('sf',.2))return;const t=this.t,g=SSnd.G.safe,R=this._r;[[0,440,1,-.4],[.035,587.33,.85,.35],[.08,739.99,.6,-.1],[.13,880,.45,.5]].forEach(([d,f,a,p],j)=>this.play('qing',{t:t+d+R(0,.01),i:j&1,g:g*a,r:f/440*R(.998,1.002),p,D:[.7,.35],to:this.b.h,w:.2}));this._dk('r',.5,.6,.4,.06)}
/* 又少了一个，剩 k 个人：一声中等的大锣，人越少越低；风又起来 */
next(k){if(this._no('nx',.3))return;const t=this.t,G=SSnd.G.next;k=Math.max(2,Math.min(9,k|0||2));this.play('luo',{t,g:G,r:1.08+.028*k,D:[.9,.4],w:.2});this.play('gu',{t,i:3,g:G*.9,r:.95,to:this.b.h,w:.15});this.play('xia',{t:t+.25,g:G*.5,r:.62,w:.2})}
/* ---------- 剩下最后一个。风一收，滚雷退走，云开了，大锣、大鼓、长号角一起上，一小段往上走的号角，收在最亮的地方 ---------- */
win(){if(this._no('wi',2))return;this._wake(1.4);const t=this.t,G=SSnd.G.win,z=this.b.r.gain;z.cancelScheduledValues(t);z.setTargetAtTime(.12,t,.3);const R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+R(0,.002),g:G*g,r:r||1,w:.18},o));v.W=1;return v},hit=(d,g)=>{s(d,'zhen',g);s(d,'cha',g*.42,1,{D:[.35,.22]})},L=(d,n,g,T)=>s(d,'hl',g,Math.pow(2,n/12),{D:[T,.1],w:.25}),H=(d,n,g,T)=>s(d,'hh',g,Math.pow(2,n/12),{D:[T,.07],w:.25});
for(const v of this.V)if(v.W)v.stop(.15);const O=1,b=1.9,q=.19,e=b+8*q;s(.05,'cha',.3,.8,{o:.02});for(let j=0;j<12;j++)s(O-.74+j*.06,'zg',.06+.05*j,.94+.01*j,{p:j&1?.3:-.3});
hit(O,1.3);s(O,'luo',.62,.86);L(O,0,.34,.95);L(O,7,.3,.95);H(O,0,.26,.85);H(O,-5,.22,.85);
for(const[i,n,T]of[[0,-5,.14],[1,0,.14],[2,2,.34],[4,4,.14],[5,7,.14],[6,9,.34]]){H(b+i*q,n,.4,T);H(b+i*q,n-12,.2,T)}for(const[i,n,T]of[[0,7,.32],[2,0,.32],[4,-5,.32],[6,7,.32]])L(b+i*q,n,.26,T);
for(const[i,g]of[[0,.7],[1,.45],[2,.85],[4,.7],[5,.5],[6,.85],[7,.5],[7.5,.65]]){s(b+i*q,'gu',.6*g,1,{i:i&1?3:0,D:[.18,.08]});s(b+i*q,'zg',.4*g,1.1,{D:[.1,.05]})}
hit(e,1.2);s(e,'luo',.5,1.05);H(e,12,.3,1);H(e,7,.3,1);H(e,4,.26,1);L(e,0,.32,1.05);L(e,7,.26,1.05);s(e+.02,'qing',.3,1.3348)}
/* ---------- 小东西 ---------- */
/* 金币落在鼓皮上：六个音高随机挑，每一枚再偏一点点 */
coin(v,p){if(this._no('jb',.03))return;v=this._k(v==null?.6:v);const R=this._r;this.play('jb',{g:SSnd.G.coin*(.35+.65*v)*R(.88,1.05),r:R(.97,1.03)*(1.06-.1*v),p:this._p(p)*.8,D:[.09+.16*v,.05],to:this.b.h,w:.08})}
scroll(){if(this._no('sc',.15))return;const t=this.t,G=SSnd.G.scroll;this.play('zhi',{t,g:G,w:.08});this.play('qing',{t:t+.42,g:G*.34,r:1.5,D:[.6,.3],w:.2})}
flip(){if(this._no('fp',.08))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04)});this.play('zg',{t,g:G*.3,r:1.6,D:[.03,.02]})}
swish(){if(this._no('si',.05))return;this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
/* ---------- 工具箱。都是一个个取样算，不靠浏览器的发声零件，每台手机出来的都一样 ---------- */
static kit(seed,SR=48000){const{min,max,pow,exp,sin,cos,abs,sqrt,round,log,tanh}=Math;
let s=(seed||Math.random()*4e9)|0||1;
const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
buf=(sec,ch=1)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*SR))),
/* 几个点连成一条圆滑的走势 */
seg=p=>t=>{if(t<=p[0][0])return p[0][1];for(let i=1;i<p.length;i++)if(t<p[i][0]){const a=p[i-1],b=p[i],k=(t-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*k*k*(3-2*k)}return p[p.length-1][1]},
/* 首尾相接的随机起伏：x 从 0 到 1 刚好一圈，拿来做不断的循环 */
wob=(h0,h1,k)=>{const a=Array.from({length:k},()=>[round(U(h0,h1)),U(0,6.283),U(.5,1)/sqrt(k*.5)]);return x=>{let y=0;for(const h of a)y+=h[2]*cos(6.28318*h[0]*x+h[1]);return y}},
/* 会动的滤波器：低通、带通、高通 */
flt=()=>{let a=0,b=0,k=1,g1=0,g2=0,g3=0;return{set(f,q){const g=Math.tan(Math.PI*min(.45,f/SR));k=1/q;g1=1/(1+g*(g+k));g2=g*g1;g3=g*g2},
bp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return k*p},lp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return l},hp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return x-k*p-l}}},
/* 敲响一个分音：g 多大、T 几秒衰减到听不见、gl 一开始音高偏多少 */
mode=(d,t,f,g,T,o={})=>{const i0=t*SR|0,n=min(d[0].length-i0,T*1.15*SR|0),r=exp(-6.9/(T*SR)),at=(o.a||.0004)*SR,p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let x=o.c?0:1,y=o.c?1:0,c=0,q=0;if(f>SR*.45)return;
for(let i=0;i<n;i++){if((i&63)===0){const w=6.28318*f*(1+(o.gl?o.gl*exp(-i/SR/(o.gt||.05)):0))/SR;c=cos(w)*r;q=sin(w)*r}const z=c*x-q*y;y=q*x+c*y;x=z;const v=i<at?y*i/at:y;A[i0+i]+=v*gl;if(B)B[i0+i]+=v*gr}},
/* 一次敲响好几个分音：r 高低，w 每个随机偏多少，g 多大 */
ms=(d,t,r,w,g,L,o)=>{for(const[f,a,T]of L)mode(d,t,f*r*U(1-w,1+w),a*g,T,o)},
/* 一口噪声：从 f 扫到 f1；音量已经按频宽补过，g 就是听起来多大 */
burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
for(let i=0;i<n;i++){if((i&31)===0){const h=f*pow(f1/f,min(1,i/n*1.5));F.set(h,q);cm=.62*sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
/* 一道冲击波：气压一瞬间冲到顶，掉过头再回来。T 冲多久：电火花只有十万分之几秒，所以尖；天雷好几毫秒，所以沉 */
nw=(d,t,T,g,o={})=>{const i0=t*SR|0,q=1/(T*SR),n=min(d[0].length-i0,(10/q+3)|0),p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1;const r=exp(-q);for(let i=0;i<n;i++){const y=(1-i*q)*e*(i?1:.6);e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
/* 一圈一圈放的气流：B 是几个频段 [赫兹, 多窄, 多大, 起伏几次到几次, 起伏多深, 音高飘多少] */
lop=function*(d,B){for(const c of d){const n=c.length,x=new Float32Array(n);for(let i=0;i<n;i++){x[i]=rn();if((i&65535)===65535)yield}
for(const[f,q,g,h0,h1,dp,fw]of B){const F=flt(),w=wob(h0,h1,h0>9?12:4),w2=wob(1,7,4),cm=sqrt(q/f)*7*sqrt(SR/16e3),pre=min(n,SR*max(.05,3*q/f)*4|0)&~63;F.set(f,q);let e=1;for(let j=-pre;j<n;j++){const i=j<0?j+n:j;if((j&63)===0){e=exp(dp*w(i/n))*g*cm;if(fw)F.set(f*exp(fw*w2(i/n)),q);if((j&8191)===0)yield}const y=F.bp(x[i])*e;if(j>=0)c[j]+=y}}}},
/* 一面鼓皮：圆皮的共振不成倍数；敲在哪里（x0：0 正中，1 鼓边）决定哪几个响得多；一槌下去皮绷紧，所以先高后低。hd 鼓槌多硬。再加鼓腔和鼓槌碰皮那一下 */
J=(m,x)=>{let y=0;for(let i=0;i<24;i++){const a=(i+.5)/24*3.14159;y+=cos(m*a-x*sin(a))}return y/24},
ZR=[[0,2.405],[1,3.832],[2,5.136],[0,5.52],[3,6.38],[1,7.016],[4,7.588],[2,8.417],[0,8.654],[5,8.771],[3,9.761],[6,9.936],[1,10.173],[4,11.065],[2,11.62],[0,11.792],[5,12.339],[3,13.015],[1,13.324],[6,13.589]],
skin=function*(d,t,f,x0,g,T,hd,o={}){const p=o.p||0,bd=o.b==null?1:o.b,Y=T*SR>48e3?2:4;let y=0;for(const[m,z]of ZR){if(++y%Y===0)yield;const F=f*z/2.405*U(.992,1.008),a=J(m,z*x0)/abs(J(m+1,z))*(m?.85/(1+.18*m):.5)*pow(2.405/z,.38)*exp(-F*F/hd/hd);if(abs(a)>.003)mode(d,t,F,g*a,T*(m?1:.86)/(1+pow(F/260,1.3)),{gl:.3*exp(-F/260)+.05,gt:.036,a:.0013,p})}
yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}  // 再往上密密麻麻一片，又短又轻：这才是"皮"的声音
yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
/* 铜管：嘴唇抖出来的尖齿，越用力高音越多；m 个人一起吹，起头不整齐 */
brass=function*(T,f,m,br){const d=buf(T,2);for(let v=0;v<m;v++){const F=flt(),H=flt(),P=flt(),t0=v*U(.004,.014),w=wob(12,17,2),w2=wob(2,7,4),df=1+U(-.004,.004),p=m>1?(v/(m-1)*1.1-.55):0,n=d[0].length,i0=t0*SR|0;let ph=U(0,1),e=0,st=0;H.set(1050,1.1);
for(let i=0;i+i0<n;i++){if((i&4095)===4095)yield;if((i&31)===0){const t=i/SR,x=i/n;e=min(1,t/.045)*(.82+.18*exp(-t/.12)+.1*min(1,t/1.2))*min(1,(T-t0-t)/.25);const c=f*(1.6+br*pow(e,1.6)*(1+.5*exp(-t/.09)));F.set(c,.7);P.set(c*1.6,.6);st=f*df*(1-.045*exp(-t/.022)+.0035*w(x)*min(1,t/.6)+.002*w2(x))/SR}
ph+=st;if(ph>=1)ph-=1;let y=2*ph-1;if(ph<st){const a=ph/st;y-=a+a-a*a-1}else if(ph>1-st){const a=(ph-1)/st;y-=a*a+a+a+1}y=P.lp(F.lp(y+rn()*.05));y=(y+H.bp(y)*.9)*e;d[0][i0+i]+=y*min(1,1-p);d[1][i0+i]+=y*min(1,1+p)}yield}
return d},
/* 一颗电火花：十万分之几秒的冲击波，加上空气被烧着那一两毫秒 */
spk=(d,t,f,g,p=0)=>{nw(d,t,1/(6.2832*f),g,{p});burst(d,t,U(.0006,.0026),f*U(.7,1.5),f*U(.5,1),.8,g*.8,{a:.00005,p})},
/* 一道电弧：先一颗最亮的，后面空气还热着，电沿着老路一次次再冲过去，每冲一次空气就"嘶"地烧几毫秒，连起来就是撕裂声。隔多久、多大、多尖每一下都不一样，中间会断、断了又接上。
T 多长、f 底色多高、m 平均隔多久、w 大小怎么走（0 越来越弱，1 越拉越紧然后突然断掉）、b 身子多厚、z 多容易断 */
arcs=(d,t,T,{f,m,w=0,b=.5,z=.04,g=1,p=0})=>{let u=0,a=1,F=f;nw(d,t,1/(6.2832*f),g*2.4,{p});nw(d,t+U(.0002,.0008),.6/(6.2832*f),-g*.9,{p});burst(d,t,.006,f*1.1,f*.7,.6,2*g,{a:.00005,p});burst(d,t,.013,f*.2,f*.13,.8,b*g,{a:.0002,p});
while(u<T){m=max(.0006,min(.0085,m*exp(U(-.45,.45))));u+=.0003-log(U(.02,1))*m;if(U(0,1)<z){u+=U(.007,.034);a=U(.5,1.1)}if(U(0,1)<.12)F=f*U(.55,1.7);const x=u/T;if(x>=1)break;const A=g*a*(w?.35+.65*pow(x,1.3):pow(1-x,.8))*(.22+.78*pow(U(0,1),1.6));
nw(d,t+u,1/(6.2832*F*U(.7,1.4)),A*.85,{p});burst(d,t+u,U(.0018,.0078),F*U(.55,1.5),F*U(.45,1.1),.65,A*.62,{a:.00008,p})}},
/* 一道雷怎么来的：闪电是一条弯来弯去的通道，每一小段都炸出一道冲击波。往远处走的地方，一个个排着队到，就是"隆隆"；横着走的地方，一大片差不多同时到，就是一浪。
一浪里面又是一团一团的（通道一折一折），所以是"咕隆隆隆"，不是一片"沙"。越远到得越晚，冲击波越拉越长。
D 几秒、W 每一浪 [第几秒, 多久, 多大, 起来多快]、tau 多快变小、T0 T1 冲击波从多短到多长、pan 左右怎么走、sub 最低那层、bed 平时那层、kra 浪头上有几声"喀喇" */
bolt=function*(d,t0,D,{W=[],g=1,tau=1.2,T0=.0002,T1=.0007,pan=()=>0,sub=.8,bed=.3,m=.0024,kra=1}){let n=0;const hit=(t,a,w)=>{if(t>=D)return;a*=min(1,(D-t)/D*3.3);const T=(T0+(T1-T0)*min(1,1.2*t/D))*pow(3.4,U(-.6,.6)),p=max(-.95,min(.95,pan(t)+U(-w,w)));a*=g*exp(-t/tau);nw(d,t0+t,T,U(0,1)<.3?-a:a,{p});if(U(0,1)<.1)nw(d,t0+t,T*U(4,8),a*sub,{p:p*.4})};
for(let t=0;t<D;t-=log(U(.01,1))*m){hit(t,bed*pow(U(.1,1),1.5),.4);if(++n%80===0)yield}
for(const[t1,L,a,at=.12]of W){for(let u=0;u<L;){const x=u/L,A=a*(x<at?.3+.7*x/at:pow(1-(x-at)/(1-at),.9))*U(.45,1.1),l=U(.035,.085),w=U(.1,.3);for(let i=0,N=l*2200|0;i<N;i++){const y=pow(U(0,1),1.5);hit(t1+u+l*1.5*y,A*(1-.7*y)*pow(U(.1,1),1.2),w);if(++n%80===0)yield}u+=l*U(.8,1.7)}
for(let i=0;i<kra*exp(-t1/1.1)*(2+L*6);i++){const x=i?pow(U(0,1),1.5)*.7:at*.6,u=t1+L*x,c=5+U(0,6)|0;for(let j=0;j<c;j++)hit(u+U(0,.007)*j/c,a*1.3*(1-.7*x)*(1-.6*j/c),.12)}yield}},
/* 空气把高音慢慢吃掉：低通从 f0 一路降到 f1（q 秒掉一截）。再压一压（k 越大压得越多），冒尖的几下才不会占掉整段的力气 */
far=function*(d,D,f0,f1,q,k){let M=1e-9;const n=min(d[0].length,D*SR|0);for(const c of d){const F=flt();for(let i=0;i<n;i++){if((i&63)===0)F.set(f1+(f0-f1)*exp(-i/SR/q),.6);const v=c[i]=F.lp(c[i]);if(v>M)M=v;else if(-v>M)M=-v;if((i&16383)===16383)yield}yield}
k/=M;for(const c of d){for(let i=0;i<n;i++)c[i]=tanh(c[i]*k);yield}},
/* 收尾：从第 a 个到第 b 个弄成一样大（最高 p），最后 f 个慢慢收干净。q：压厚一点，尖的不变、身子变大，小喇叭才听得到。这几步也是一口一口来 */
lvl=function*(d,a,b,f,p=.95,q=0){const Q=q?p/tanh(p*q):0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++){const v=c[i]<0?-c[i]:c[i];if(v>m&&i<b-f)m=v;if((i&32767)===32767)yield}m=p/m;for(const c of d)for(let i=a;i<b;i++){const w=c[i]*m,v=q?tanh(w*q)*Q:w;c[i]=i<b-f?v:max(-p,min(p,v))*(b-1-i)/f;if((i&32767)===32767)yield}return d},
norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
/* 并排的几个版本：每个都弄成一样大，尾巴各自收干净 */
cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
/* 多算的尾巴叠回开头：头尾自己接上，一圈一圈放听不出接缝 */
wrap=function*(d,sec){const n=round(sec*SR),o=[];for(const c of d){for(let i=n;i<c.length;i++)c[i-n]+=c[i];yield;o.push(c.slice(0,n));yield}return o};
return{SR,rn,U,buf,seg,wob,flt,mode,ms,burst,nw,lop,skin,brass,spk,arcs,bolt,far,wrap,norm,end,cut}}
/* ---------- 每一样东西的声音怎么算。yield 是让画面喘口气：每次只算几毫秒 ---------- */
static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh}=Math;return{
/* 云海上空的回音：没有墙，声音慢慢散进云里，又长又暗；远处的云壁弹回来几下 */
*ir(k){const sr=k.SR,T=1.9,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*1900/sr),p=1-exp(-6.28*220/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*3.8)+a*.8*exp(-t*3.1)+(x-b)*.3*exp(-t*12))*(1-exp(-t/.06))*.5;if((i&16383)===0)yield}
for(const[t,g,f]of h?[[.019,.5,.8],[.047,.4,.5],[.112,.42,.35],[.237,.4,.24],[.421,.34,.18],[.66,.2,.14]]:[[.0165,.5,.8],[.053,.4,.5],[.101,.42,.35],[.251,.4,.24],[.397,.34,.18],[.69,.2,.14]]){const i0=t*sr|0,m=sr*.0016/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
let E=0;for(let i=0,m=sr*.3|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
/* 云海上低低的风，一阵一阵 */
*yun(k){const d=k.buf(7.3,2);yield*k.lop(d,[[88,.7,.95,1,6,.8,.2],[190,.7,.8,1,7,.9,.25],[430,.8,.4,1,8,1,.3],[980,.9,.13,1,9,1.1,.3],[2600,.8,.03,2,12,1.2,.2]]);return yield*k.norm(d)},
/* 细细的雨：几千滴，每一滴都是自己的一下，远的多、近的少；底下一层很薄的"沙" */
*yu(k){const D=5.9,d=k.buf(D+.1,2),U=k.U;for(let i=0;i<5200;i++){const g=min(1,.05*pow(U(.002,1),-.5)),f=U(1500,7800)*(1-.35*g),T=U(.002,.007)*(1+g);k.mode(d,U(0,D),f,g,T,{a:.0002,p:U(-.9,.9),c:i&1});if(i%150===149)yield}const e=yield*k.wrap(yield*k.norm(d,.8),D);yield*k.lop(e,[[3300,.6,.045,2,9,.5,.1],[6200,.7,.04,2,11,.5,.1]]);return yield*k.norm(e)},
/* 很远很远的雷：二十六秒里滚三次，每次都不一样 */
*yuan(k){const D=26,d=k.buf(D+5,2),U=k.U;for(const[t,L,p,g]of[[1.4,4.6,-.6,1],[10.8,3.6,.55,.6],[18.3,5.2,.1,.85]]){const e=k.buf(L+.2,2),s=p>0?-1:1;yield*k.bolt(e,0,L-.3,{W:[[U(.1,.4),.7,1,.3],[U(.9,1.4),.9,1,.3],[U(2,2.4),.8,.9,.3],[U(2.9,3.4),.9,.9,.3]],tau:L*.42,T0:.0011,T1:.0019,pan:k.seg([[0,p],[L*.5,p+s*.5],[L,p+s*.2]]),m:.006,kra:0});yield*k.far(e,L+.2,420,190,1.1,2);
const n=e[0].length,i0=t*k.SR|0;for(let h=0;h<2;h++)for(let i=0;i<n;i++)d[h][i0+i]+=e[h][i]*g*min(1,i/(k.SR*.5))*min(1,(n-i)/(k.SR*1.2));yield}return yield*k.norm(yield*k.wrap(d,D))},
/* 大鼓：三种大小，每种三槌，落点、鼓槌软硬都不一样 */
*gu(k){const L=SSnd.SL.gu,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){const b=s/3|0,j=s%3;yield*k.skin(d,s*L[1],[58,88,132][b]*[1,.985,1.012][j],[.14,.26,.2][j],1,[1.25,1.05,.85][b],[620,760,900][b]*[1,1.2,.9][j]);yield}return yield*k.cut(d,L,.15,1.9)},
/* 小鼓：紧一点 */
*zg(k){const L=SSnd.SL.zg,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){yield*k.skin(d,s*L[1],[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]);yield}return yield*k.cut(d,L,.04)},
/* 首页那面：全场最低最大，四十三赫兹的皮，三秒才散 */
*da(k){const d=k.buf(3.6,2),U=k.U;yield*k.skin(d,0,43,.12,1,3.6,520,{b:1.2});yield;yield*k.skin(d,.002,57,.22,.5,2.6,600,{p:.3,b:.8});yield;const n=2.4*k.SR|0;let ph=0;for(let i=0;i<n;i++){if((i&8191)===8191)yield;const t=i/k.SR;ph+=6.28318*(41+46*exp(-t/.05))/k.SR;const y=tanh(sin(ph)*1.8)*exp(-t/.5)*min(1,t/.003)*.5;d[0][i]+=y;d[1][i]+=y}yield;for(const f of[71,109,163])k.mode(d,.01,f*U(.98,1.02),.24,2.6,{a:.02,p:U(-.4,.4)});return yield*k.end(d,.8,1.7)},
/* 一排七面鼓一起擂下去：每个人差几毫秒 */
*zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
const n=.6*k.SR|0;let ph=0;for(let i=0;i<n;i++){if((i&8191)===8191)yield;const t=i/k.SR;ph+=6.28318*(44+62*exp(-t/.04))/k.SR;const y=tanh(sin(ph)*2.4)*exp(-t/.12)*min(1,t/.002)*.36;d[0][i]+=y;d[1][i]+=y}return yield*k.end(d,.2)},
/* 鼓皮上的雨水被震起来："嗒"一小片，水珠飞起来，再一颗颗掉回鼓皮上；鼓边顶到玻璃轻轻一下 */
*shui(k){const L=SSnd.SL.shui,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.burst(d,t,.012,2600,1700,.7,.9,{a:.0004});k.burst(d,t+.001,.05,3800,5200,.8,.35,{a:.004});for(const[f,g]of[[430,.5],[710,.4],[1180,.22]])k.mode(d,t,f*U(.96,1.04),g,.035,{a:.0006});
for(let i=0;i<26;i++){const u=.004+.05*pow(U(0,1),1.6),f=U(2200,6800);k.burst(d,t+u,U(.0015,.005),f,f*.8,1.2,U(.08,.4),{a:.0002,p:U(-.7,.7)})}yield;
for(let i=0;i<24;i++){const x=U(0,1),u=.07+.34*pow(x,1.2),f=U(900,3000),g=U(.06,.32)*(1-.6*x),p=U(-.8,.8);k.burst(d,t+u,U(.003,.008),f,f*.7,1.2,g,{a:.0003,p});k.mode(d,t+u,f*U(.45,.7),g*.4,.014,{p,a:.0004})}yield}return yield*k.cut(d,L,.06)},
/* 电弧：十六道，有的一下就没了，有的撕很久，有的断断续续，有的先咝咝两下才真的跳过去 */
*dian(k){const L=SSnd.SL.dian,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],K=s%4,f=1900*pow(2.7,U(0,1)),w=U(0,1)<.4?1:0;if(K===0)k.arcs(d,t,U(.025,.055),{f:f*1.15,m:U(.0008,.0018),b:.7,z:.02});
else if(K===1)k.arcs(d,t,U(.09,.18),{f,m:U(.0012,.0034),w,b:.55,z:.02});else if(K===2){let u=0;for(let i=0,n=2+U(0,2.4)|0;i<n;i++){k.arcs(d,t+u,U(.018,.065),{f:f*U(.75,1.35),m:U(.0008,.003),w:U(0,1)<.3?1:0,b:.5,g:i?U(.45,.95):1,z:.04});u+=U(.03,.09)}}
else{k.arcs(d,t,U(.007,.016),{f:f*1.4,m:.0012,b:.2,g:.7});k.arcs(d,t+U(.01,.022),U(.12,.22),{f:f*.85,m:U(.0014,.0045),w,b:.6,z:.06})}for(let i=t*k.SR|0,e=(t+L[1])*k.SR|0;i<e;i++)d[0][i]=tanh(d[0][i]*1.7);yield}return yield*k.cut(d,L,.03)},
/* 天雷正面那一下。0 毫秒：离手指最近的那几米通道，空气被撕开，后面几米一截一截跟着到（声音按距离变小，一点都没有省）；5 到 80 毫秒：像撕一整匹布，先是密密的"嗤"，再一道一道裂开的"啦"；
15 毫秒起：胸口那一下，几十道又宽又沉的冲击波挤在一起到，所以是"轰"，不是一面鼓；110、260 毫秒：同一条路再冲两次。尖的、闷的、最低的分开压，压在一起会糊 */
*pi(k){const L=SSnd.SL.pi,SR=k.SR,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const e=k.buf(L[1],2),b=k.buf(L[1],2),lo=k.buf(L[1])[0],n=lo.length,
crack=(t,g,D)=>{for(let h=0,i=0;h<3.4*D;i++){const r=sqrt(D*D+h*h);k.nw(e,t+(r-D)/340,U(.00009,.0002)*(1+.4*h/D),g*(i?pow(D/r,1.15)*U(.4,1):1.5)*2,{p:U(-.3,.3)*min(1,i*.2)});h+=U(.3,.8)*D/4}k.burst(e,t,.009,7000,3600,.5,1.6*g,{a:.00005})},
rip=function*(t,T,g){let u=0,i=0;while(u<T*.42){const x=u/T/.42;k.burst(e,t+u,U(.0009,.0022),U(4800,9500)*(1-.25*x),5200,.9,g*min(1,.25+x*4)*U(.25,1),{a:.0001,p:U(-.6,.6)});u+=U(.0002,.0006);if(++i%16===0)yield}
u=T*.34;while(u<T){const x=(u/T-.34)/.66,f=5200*pow(.3,x),a=g*(1-.45*x)*U(.7,1.1),p=U(-.5,.5);k.nw(e,t+u,U(.00005,.00011)*(1+x),a*1.5,{p});for(let j=0;j<9;j++){const v=-Math.log(U(.05,1))*.0014;k.burst(e,t+u+v,U(.0008,.0026),f*U(.6,1.6),f*.8,.9,a*U(.3,1)*exp(-v/.003),{a:.0001,p:p+U(-.3,.3)})}u+=(.0042+.0045*x)*U(.7,1.35);yield}},
chest=function*(t,g){for(const[u,T,a]of[[0,.0022,1.3],[.0014,.0010,1.4],[.0042,.0006,1.2],[.0081,.0014,.9],[.0135,.0008,.7]])k.nw(b,t+u,T*U(.9,1.1),a*g,{p:U(-.2,.2)});for(let i=0,u=0;u<.24;i++){k.nw(b,t+u,U(.0002,.00072)*(1+u*4),(i&1?-1:1)*g*1.5*exp(-u/.075)*U(.45,1.1),{p:U(-.45,.45)});u+=U(.0009,.0032)*(1+u*5);if(i%24===23)yield}
for(const[f,a,T]of[[158,.65,.2],[214,.85,.18],[291,1,.16],[402,1.05,.14],[560,1,.11],[790,.8,.08],[1080,.4,.06]])k.mode(b,t,f*U(.9,1.1),a*g*.62,T*U(.8,1.2),{gl:.45,gt:.012,a:.001,p:U(-.2,.2)});yield;k.burst(b,t,.26,1000,400,.6,2.1*g,{a:.001});yield;k.burst(b,t,.12,1900,900,.6,1.1*g,{a:.001})},
deep=function*(t,g){let ph=0;for(let i=t*SR|0,j=0,e=min(n,i+.42*SR);i<e;i++,j++){if((j&4095)===4095)yield;const u=j/SR;ph+=6.28318*(42+62*exp(-u/.035))/SR;lo[i]+=tanh(sin(ph)*1.6)*exp(-u/.07)*(1-exp(-u/.006))*g}};
crack(0,1,4.2);yield;yield*rip(.005,.08,1.1);yield*chest(.015,1);yield*deep(.015,1);yield;for(const[t,g]of[[.11,.55],[.26,.48]]){const u=t+U(-.004,.004);crack(u,g,U(5,7));yield;yield*rip(u+.003,.045,g*.85);yield*chest(u+.004,g*.9);yield*deep(u+.004,g*.6);yield}
const i0=s*L[1]*SR|0;for(let h=0;h<2;h++){const x=e[h],y=b[h],c=d[h],F=k.flt(),B=k.flt();F.set(15000,.7);B.set(2100,.6);for(let i=0;i<n;i++){c[i0+i]=F.lp(tanh((tanh(x[i]*1.3)*.72+tanh(B.lp(y[i])*1.7)*.8+lo[i]*.3)*1.3));if((i&8191)===8191)yield}yield}}return yield*k.cut(d,L,.12)},
/* 滚雷：三条，每条是主干加一根岔出去的，一浪一浪往远处滚，左右走。一浪比一浪远：起来得慢一点、拖得长一点、闷一点。
中间故意憋两口气：.36 到 .6 秒，"就是你"三个字砸下来；1.05 到 1.5 秒，铜磬响。一呼一应，不然这两样会被雷整个盖掉 */
*gun(k){const L=SSnd.SL.gun,d=k.buf(L[0]*L[1],2),U=k.U,SR=k.SR;for(let s=0;s<L[0];s++){const e=k.buf(L[1],2),q=U(0,1)<.5?-1:1,w=[[.03,.24,.5,.12]],v=[],H=k.seg([[.3,1],[.38,.14],[.54,.14],[.66,1],[.98,1],[1.1,.2],[1.4,.2],[1.62,1]]);let t=.6;while(t<3.5){const g=U(.85,1.1),l=t<1?.44:(.3+.16*t)*U(.8,1.25);w.push([t,l,g,.04+.07*t]);v.push([t+l*U(.4,.7),l*U(.6,.9),g*U(.4,.7),.2]);t=t<1?1.52:t+l*U(.95,1.4)}const pan=k.seg([[0,0],...w.slice(1).map((a,i)=>[a[0]+a[1]*.3,(i&1?-1:1)*q*U(.7,.95)])]);
yield*k.bolt(e,0,4.1,{W:w,tau:1.35,T0:.00022,T1:.0008,pan});yield*k.bolt(e,.05,4,{W:v,g:.8,tau:1.6,T0:.0004,T1:.0011,pan:t=>pan(t+.35)*.6,kra:.4});yield*k.far(e,L[1],6500,650,.6,3.4);
const i0=s*L[1]*SR|0,n=e[0].length;for(let h=0;h<2;h++){for(let i=0;i<n;i++){if((i&16383)===16383)yield;const t=i/SR;d[h][i0+i]=e[h][i]*min(1,.35+t*3)*H(t)}yield}}return yield*k.cut(d,L,.9)},
/* 云里面的闷雷：隔着厚厚的云，只剩低的，软软地起来，滚过去 */
*men(k){const L=SSnd.SL.men,d=k.buf(L[0]*L[1],2),U=k.U,SR=k.SR;for(let s=0;s<L[0];s++){const e=k.buf(L[1],2),D=U(1.4,1.9);yield*k.bolt(e,0,D,{W:[[.02,U(.35,.55),1,.16],[U(.45,.65),U(.3,.5),U(.6,1),.2],[U(.95,1.2),U(.3,.5),U(.5,1),.25]],tau:.8,T0:.0006,T1:.0011,m:.004,kra:.3});yield*k.far(e,L[1],1500,360,.4,3);const i0=s*L[1]*SR|0;for(let h=0;h<2;h++)for(let i=0;i<e[h].length;i++)d[h][i0+i]=e[h][i]*min(1,i/SR/.05);yield}return yield*k.cut(d,L,.5)},
/* 风暴里的风：一阵阵扑过来，带着雨 */
*feng(k){const d=k.buf(6.1,2);yield*k.lop(d,[[130,.7,.9,2,9,.7,.2],[290,.8,.85,2,11,.8,.25],[640,.9,.6,3,13,.9,.3],[1400,.9,.32,3,17,1,.3],[3200,.8,.17,4,22,1,.2],[6800,.8,.1,5,30,.9,.15]]);return yield*k.norm(d)},
/* 风在云缝里啸：好几股一直往上升，高的淡出、低的接上来，永远升不到顶。每一股走完一圈刚好接到上面那一股，所以没有接缝 */
*xiao(k){const D=5.3,d=k.buf(D,2),SR=k.SR;for(const c of d){const n=c.length,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=k.rn();yield;const F=k.flt(),w=k.wob(3,14,5),w2=k.wob(2,9,4);let e=0;for(let o=0;o<5;o++)for(let i=0;i<n;i++){if((i&63)===0){const z=o+i/n,f=105*pow(2,z)*(1+.035*w(i/n)),l=(z-2.6)/1.05;F.set(f,9);e=exp(-l*l)*exp(.55*w2(i/n))*sqrt(9/f)*4;if((i&8191)===0)yield}c[i]+=F.bp(x[i])*e}}return yield*k.norm(d)},
/* 云肚子里一直有的隆隆声 */
*long(k){const D=7.9,d=k.buf(D+1,2),U=k.U;for(let i=0;i<9;i++){const e=i*D/9+U(0,.5);yield*k.bolt(d,e,U(.7,1),{W:[[.02,U(.4,.6),1,.3],[.4,.4,.6,.3]],g:U(.4,1),tau:.5,T0:.0008,T1:.0016,pan:()=>U(-.6,.6),m:.005,kra:0})}const e=yield*k.wrap(d,D);yield*k.lop(e,[[62,.9,1.3,3,14,.8,.1],[118,.9,1.1,4,18,.9,.1],[230,1,.7,4,22,1,.15],[420,1,.3,5,28,1.1,.2]]);return yield*k.norm(e)},
/* 心跳的一下：闷，但是 150 到 600 之间有东西，手机的小喇叭才放得出来 */
*lub(k){const d=k.buf(.36);k.mode(d,0,58,.78,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.62,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,1,.13,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,1.25,.11,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,1.05,.08,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.8,{a:.004});return yield*k.end(d,.03)},
/* 很粗的铁链：几节环越碰越密，"锵"地拉直，绷着抖几下 */
*lian(k){const d=k.buf(1.3,2),U=k.U,H=.126,R=[[310,.7,.5],[505,.9,.46],[792,1,.4],[1184,1,.34],[1735,.85,.27],[2480,.65,.2],[3350,.45,.15],[4720,.3,.1]];for(const[t,g,r]of[[0,.35,1.3],[.034,.42,1.12],[.062,.5,1.36],[.085,.6,1.05],[.105,.7,1.22]]){k.ms(d,t,r*U(.95,1.05),.02,g*.3,R.map(a=>[a[0],a[1],a[2]*.22]),{a:.0002,p:U(-.5,.5)});k.burst(d,t,.009,3200,2000,.8,g*.6,{a:.0002})}yield;
for(const[f,a,T]of R){k.mode(d,H,f*U(.99,1.01),a*.62,T,{a:.0003,gl:.02,gt:.05,p:-.15});k.mode(d,H,f*U(1.006,1.016),a*.4,T*.9,{a:.0003,c:1,p:.2})}yield;k.ms(d,H,1,.02,1,[[92,1,.24],[148,1,.2],[221,.8,.15]],{gl:.3,gt:.02,a:.0008});k.burst(d,H,.016,3400,1900,.6,1.5,{a:.0001});k.burst(d,H,.07,820,420,.7,1,{a:.0005});yield;
let t=H+.05,g=.34;while(t<H+.34){k.ms(d,t,1+.3*(t-H),.04,g*.4,[[402,.8,.05],[668,.7,.04],[1090,.5,.03],[1760,.3,.02]],{a:.0006,p:U(-.3,.3)});t+=U(.011,.02);g*=.93}return yield*k.end(d,.2)},
/* 倒吸一口气：越吸越急、越来越尖，0.16 秒猛地断掉 */
*chou(k){const d=k.buf(.24,2),SR=k.SR,E=.15*SR|0;for(let h=0;h<2;h++){const A=k.flt(),B=k.flt(),C=k.flt();for(let i=0;i<d[h].length;i++){const x=i/E;if((i&31)===0){const y=min(1,x);A.set(420*pow(7,y),1.1);B.set(1500*pow(3.6,y),1.2);C.set(170*pow(2.2,y),1.2)}const r=k.rn(),e=x<1?pow(x,1.8)*.95+.05*min(1,x*20):exp(-(i-E)/SR/.004);d[h][i]=(A.bp(r)*1.6+B.bp(r)*.8+C.bp(r)*2.2)*e}yield}return yield*k.end(d,.01)},
/* 鼓沉回云里，风跟着往下吸 */
*xia(k){const d=k.buf(.9,2);k.burst(d,0,.7,900,170,.9,1,{a:.07,p:-.2});k.burst(d,.01,.55,1900,420,1,.4,{a:.06,p:.25});yield;k.burst(d,0,.7,230,75,.9,1,{a:.08});return yield*k.end(d,.2)},
/* 电在玻璃上炸开：从手指底下几条一起往外跑，跑着跑着分岔，跑到屏幕边就断；玻璃跟着一点点裂 */
*zha(k){const L=SSnd.SL.zha,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t0=s*L[1],Q=[];for(let i=0;i<6;i++)Q.push([U(0,.006),U(-1,1),U(.2,.3),1]);let n=0;while(Q.length&&n<22){const[u0,dir,E,g]=Q.shift();n++;let u=u0,f=U(4200,9200),m=U(.0014,.004);while(u<E){const x=u/E;k.spk(d,t0+u,f*U(.7,1.4)*(1-.2*x),g*pow(U(.06,1),1.5)*(x<.2?.45+2.75*x:1.1-.5*x),max(-.95,min(.95,dir*x*1.3)));u+=.0003-Math.log(U(.03,1))*m;if(U(0,1)<.035&&Q.length+n<22)Q.push([u,max(-1,min(1,dir+U(-.6,.6))),E*U(.85,1.1),g*.7])}
k.spk(d,t0+u,f,g*.5,dir*.9);for(let j=0;j<3;j++){const v=U(.01,E),p=max(-.9,min(.9,dir*v/E));k.mode(d,t0+v,U(3900,9600),U(.12,.34),U(.015,.06),{a:.0001,p});k.burst(d,t0+v,.003,U(1500,2600),1100,.9,U(.1,.3),{a:.0001,p})}if(n%2===0)yield}}return yield*k.cut(d,L,.1)},
/* 鼓皮烧穿："噗"一下，炭火噼噼啪啪，越来越稀，一丝烟 */
*tan(k){const L=SSnd.SL.tan,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.burst(d,t,.16,520,190,.6,1.4,{a:.006});k.mode(d,t,118,.6,.16,{gl:.6,gt:.02,a:.004});k.burst(d,t,.05,1500,700,.7,.6,{a:.002});yield;let u=.03,n=0;while(u<1.6){const x=u/1.6,g=pow(U(.06,1),1.7)*(1-.55*x),f=U(2600,8200),p=U(-.6,.6);k.nw(d,t+u,U(.00003,.00009),g,{p});k.burst(d,t+u,U(.002,.007),f,f*.75,1,g*1.1,{a:.0001,p});if(U(0,1)<.2)k.mode(d,t+u,U(300,620),g*.6,.03,{gl:.3,gt:.006,p});u+=-Math.log(U(.02,1))*(.012+.075*x);if(++n%14===0)yield}
k.burst(d,t+.05,1.5,5200,6800,.8,.12,{a:.25});yield;k.burst(d,t+.05,1.2,2600,3300,1,.05,{a:.3});yield}return yield*k.cut(d,L,.3)},
/* 很重的铜印盖在厚木桌上：木头一整块沉下去，铜闷闷地"当"一下，桌上的东西跳起来一点 */
*yin(k){const L=SSnd.SL.yin,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];k.nw(d,t,.0011,1.4);k.nw(d,t+.0012,.0005,.9);k.ms(d,t,1,.015,.8,[[62,.8,.34],[96,1,.3],[150,1.1,.27],[221,1.3,.24],[318,1.35,.2],[455,1.15,.16],[668,.8,.11],[1010,.42,.07]],{gl:.3,gt:.014,a:.0008});k.ms(d,t,1,.02,.5,[[612,.6,.1],[987,.6,.09],[1480,.5,.08],[2210,.34,.06],[3120,.2,.04]],{a:.0003});k.burst(d,t,.02,1900,800,.6,1.5,{a:.0002});k.burst(d,t,.1,620,280,.6,1.5,{a:.0008});yield;
for(let i=0;i<9;i++){const u=U(.045,.17),p=U(-.7,.7);k.mode(d,t+u,U(900,2600),U(.03,.1),.03,{p});k.burst(d,t+u,.006,U(1400,2800),1300,1,U(.04,.12),{p})}}return yield*k.cut(d,L,.15,3)},
/* 铜磬：碗一样的厚铜，木槌裹着布轻轻碰。每个音都是很近的两个，所以会慢慢晃 */
*qing(k){const L=SSnd.SL.qing,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1];for(const[x,g,T]of[[1,1,2.6],[2.74,.5,1.8],[5.12,.24,1.1],[8.05,.1,.6],[11.4,.04,.32]]){const y=440*x*U(.996,1.004);k.mode(d,t,y,g*.6,T,{a:.004,p:-.25});k.mode(d,t,y*(1+U(.0016,.0034)/sqrt(x)),g*.44,T*.94,{a:.004,p:.3,c:1});yield}k.burst(d,t,.014,900,500,.8,.3,{a:.001});k.mode(d,t,210,.18,.05,{a:.001});yield}return yield*k.cut(d,L,.3)},
/* 大锣：一槌下去先是闷的，几十毫秒之后整面锣才"哗"地亮起来 */
*luo(k){const d=k.buf(3.2,2),U=k.U;for(let i=0;i<16;i++){const f=92*pow(1.17,i)*U(.985,1.015),g=.52*U(.65,1.1)*(i<2?.6:1),T=3.8-.11*i,p=U(-.35,.35);k.mode(d,0,f,g,T,{gl:.035,gt:.25,a:.002,p});yield;k.mode(d,0,f*U(1.006,1.012),g*.5,T*.95,{gl:.035,gt:.25,a:.002,p:-p,c:1});yield}
for(let i=0;i<64;i++){const x=U(0,1),f=1000*pow(8,x);k.mode(d,0,f,U(.06,.19)*(1-.4*x),U(2.2,4)*(1-.42*x),{a:U(.015,.05)+.07*x,p:U(-.8,.8),c:i&1,gl:.012,gt:.3});if(i&1)yield}k.burst(d,0,1.5,3400,2300,.5,.16,{a:.08});yield;k.burst(d,0,.06,800,420,.7,.7,{a:.001});k.burst(d,0,.012,2800,1800,.8,.35,{a:.0003});return yield*k.end(d,.6)},
/* 铙钹 */
*cha(k){const d=k.buf(1.1,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
/* 鼓边：槌子敲在木头上 */
*ke(k){const L=SSnd.SL.ke,d=k.buf(L[0]*L[1]);for(let s=0;s<L[0];s++){const r=k.U(.92,1.08);k.ms(d,s*L[1],r,.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,s*L[1],.007,3000,2000,.9,.6,{a:.0002})}return yield*k.cut(d,L)},
/* 金币落在鼓皮上：币自己亮亮地响（几个响声不成倍数，每个又分成很近的两个，所以会闪），底下鼓皮"嘟"一下；弹起来再碰两次 */
*jb(k){const L=SSnd.SL.jb,d=k.buf(L[0]*L[1]),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],f=1568*[1,9/8,5/4,3/2,5/3,2][s];for(const[u,G]of[[0,1],[U(.05,.07),.4],[U(.088,.11),.2]]){for(const[x,g,T]of[[1,.62,.3],[1.0065,.34,.27],[2.33,.58,.22],[2.342,.3,.2],[4.11,.42,.14],[6.3,.26,.08],[8.9,.12,.05]])k.mode(d,t+u,f*x*U(.997,1.003),g*G*.6,T*U(.9,1.06),{a:.0002,c:x>2});k.burst(d,t+u,.005,6500,4400,.7,.8*G,{a:.00008});
for(const[x,g,T]of[[182,.9,.1],[291,1,.08],[405,.7,.06],[610,.45,.04]])k.mode(d,t+u,x*U(.97,1.03),g*G*.7,T,{gl:.2,gt:.01,a:.0006});k.burst(d,t+u,.016,900,500,.8,.6*G,{a:.0004})}yield}return yield*k.cut(d,L,.12)},
/* 不行：闷闷的一块木头 */
*mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return yield*k.end(d,.05)},
/* 金纸"唰"地展开：纸一格一格弹开，越来越快，到头绷一下 */
*zhi(k){const L=SSnd.SL.zhi,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],E=.35;k.burst(d,t,.16,2400,5200,.7,.5,{a:.22,p:-.2});k.burst(d,t,.12,900,2000,.8,.4,{a:.24,p:.2});yield;for(let i=0;i<110;i++){const x=pow(U(0,1),.62),f=U(1500,6600);k.burst(d,t+x*E,U(.0015,.007),f,f*U(.7,1.1),1.1,U(.08,.5)*(.25+.75*x),{a:.0002,p:max(-.8,min(.8,x*1.4-.7+U(-.2,.2)))});if(i%28===27)yield}
k.burst(d,t+E,.02,2600,1500,.7,.9,{a:.0004});k.burst(d,t+E,.05,640,330,.8,.7,{a:.0008});for(const f of[5200,6900,8300])k.mode(d,t+E,f*U(.97,1.03),.05,.09,{a:.0005,p:U(-.4,.4)});for(let i=0;i<16;i++){const u=E+.02+U(0,.2),f=U(1800,5200);k.burst(d,t+u,U(.002,.006),f,f*.8,1.1,U(.03,.16),{a:.0002,p:U(-.6,.6)})}yield}return yield*k.cut(d,L,.1)},
/* 换一张：短短一下 */
*fan(k){const L=SSnd.SL.fan,d=k.buf(L[0]*L[1],2),U=k.U;for(let s=0;s<L[0];s++){const t=s*L[1],E=U(.085,.1);k.burst(d,t,.07,2200,4600,.7,.5,{a:.07});for(let i=0;i<40;i++){const x=pow(U(0,1),.7),f=U(1600,6400);k.burst(d,t+x*E,U(.0015,.006),f,f*.85,1.1,U(.1,.5)*(.3+.7*x),{a:.0002,p:x*1.2-.6})}k.burst(d,t+E,.016,2400,1300,.7,.9,{a:.0004});k.burst(d,t+E,.035,700,380,.8,.5,{a:.0007});yield}return yield*k.cut(d,L,.05)},
/* 衣袖、手臂带起的风 */
*silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
/* 长号角：低的一支，高的一支 */
*hl(k){return yield*k.norm(yield*k.brass(1.9,146.83,3,15))},
*hh(k){return yield*k.norm(yield*k.brass(1.7,293.66,3,9))}
}})();
}
const KEY='tl1',NMAX=10,HOLD=1.6;
const MTP=navigator.maxTouchPoints|0,TOUCH=MTP>1||(!MTP&&'ontouchstart' in window),HMAX=TOUCH?clamp(MTP||5,2,NMAX):0;
const S={m:'one',w:'hold',snd:1,cnt:0,bag:[]};
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const TY=[[0,'最近一次说「在路上了」，其实人在哪里？'],[0,'你说过最离谱的迟到理由是什么？'],[0,'有没有偷吃过别人的零食？从实招来。'],[0,'最近一次笑到肚子痛，是因为什么？'],[0,'小时候做过最坏的一件事是什么？'],[0,'你最拿手、却没人知道的本事是什么？'],[0,'在座的人，谁最会吹牛？'],[0,'在座的人，谁最靠得住？说出理由。'],[0,'你讲过最久的一句「等我五分钟」，后来等了多久？'],[0,'上一次偷懒被抓到，是什么时候？'],[0,'你最怕哪一种小动物？'],[0,'你唱得最烂、又最爱唱的是哪一首歌？'],[0,'你最近一次认错，是对谁？'],[0,'说一件你一直想谢谢在座某个人的事。'],[0,'你小时候的外号是什么？从哪里来的？'],[0,'你最后悔没有学的一样东西是什么？'],[0,'刚才手指按下去的时候，你心里觉得谁会中？'],[0,'你撒过最没有必要的一个谎是什么？'],[0,'你最近答应了谁，又忘记了什么？'],[0,'「下次一定」这句话，你说过最多次是对谁？'],[0,'明天如果突然放假，你第一件事做什么？'],[0,'你假装听懂过什么，其实完全没听懂？'],[0,'说一个你到现在还没还的人情。'],[0,'你最近一次半夜不睡，在做什么？'],[0,'你煮过最难吃的一道菜是什么？'],[0,'你最像在座哪一个人？像在哪里？'],
[1,'学一种动物叫，叫到有人猜中为止。'],[1,'接下来的三句话，都要用唱的。'],[1,'给右边的人一个真心的夸奖。'],[1,'摆一个雕像的姿势，撑到下一道雷。'],[1,'用报新闻的口气，介绍在座每一个人。'],[1,'用慢动作站起来，再用慢动作坐下。'],[1,'学在座一个人说话，让大家猜是谁。'],[1,'用三种不同的语气说「我错了」。'],[1,'把自己的名字倒着念，再把左边那个人的也倒着念。'],[1,'用手比一个谜语，猜中之前不能出声。'],[1,'跟对面的人对看二十秒，谁先笑谁输。'],[1,'大声说三次「下次不敢了」。'],[1,'讲一个冷笑话，没有人笑就再讲一个。'],[1,'用手比出一个生肖，让大家猜。'],[1,'接下来三轮，说话之前都要先说「启禀各位」。'],[1,'接下来三轮，叫谁都要叫「大侠」。'],[1,'用不常用的那只手，在空中写自己的名字，让大家认。'],[1,'当三十秒的导游，介绍眼前这张桌子。'],[1,'用最夸张的口气，介绍你右手边的人。'],[1,'学一次打雷，要让大家吓一跳。'],[1,'替左右两边的人各倒一杯水。'],[1,'给自己取一个新外号，用到今天结束。'],[1,'十秒之内，说出这张桌子上的五样东西。'],[1,'假装你刚刚拿了影帝，发表得奖感言。'],[1,'假装地板很烫，走回自己的位子。'],[1,'用天气预报的口气，说你今天的心情。'],[1,'让左边的人出一道脑筋急转弯给你。'],[1,'说出在座每一个人的一个优点，一个都不能漏。'],[1,'学机器人走路，走五步。'],[1,'一边拍手一边说「我最棒」，说五次。'],[1,'让大家投票：你最像哪一种动物。'],[1,'接下来一轮，你只能点头和摇头。'],[1,'学一段广播体操，至少三个动作。'],[1,'免了。老天爷今天心情好，放你一马。']];
function drawTY(){if(!S.bag.length){S.bag=TY.map((_,i)=>i);for(let i=S.bag.length-1;i>0;i--){const j=fair(i+1);[S.bag[i],S.bag[j]]=[S.bag[j],S.bag[i]]}}const i=S.bag.pop();save();return TY[i]}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs(),ok=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;S.m=o.m==='last'?'last':'one';S.w=!TOUCH||o.w==='mark'?'mark':'hold';S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.cnt=ok(o.cnt,0,9e6)?o.cnt:0;S.bag=Array.isArray(o.bag)&&o.bag.every(v=>ok(v,0,TY.length-1))&&new Set(o.bag).size===o.bag.length?o.bag:[]})();

let mode='boot',busy=false;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const F=new Map();
const A={t:0,x:0,L:0,H:0,st:0,rd:0,v:null,ran:false,snd:false,fern:null,shake:0,shT:0,trem:0,ar:0,fl:0,pm:[],pc:[],vb:0,idle:2,cn:0,ct:0,win:0,no:0,home:2,ch:0};
const wave=(x,y,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=[x/G.cw,1-y/G.ch];seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const shake=a=>{if(calm.matches)a*=.25;A.shake=Math.max(A.shake,a)};
const HT=(typeof SSnd!=='undefined'&&SSnd.HIT)||{},spk=()=>{const v=sfx.lag();return typeof v==='number'&&v>0?v:0};
const pan=x=>clamp(x/(G.cw/2/unit()),-1,1),alive=()=>DR.filter(d=>d.alive&&!d.dead);
function sizes(){const u=unit(),a=DR.filter(d=>!d.dead);for(const d of a){let m=9;for(const e of a)if(e!==d)m=Math.min(m,Math.hypot(d.X.to-e.X.to,d.Y.to-e.Y.to));d.r.to=clamp(m*.485,Math.min(38/u,.34),Math.max(74/u,.33))}}
function splash(d,v=1){const[x,y]=d.top(),r=d.r.x;for(let i=0;i<20*v;i++){const a=R(0,TAU),k=r*R(.25,.86);emit({x:x+Math.cos(a)*k,y:y+Math.sin(a)*k,z:.03,vx:Math.cos(a)*R(.3,1.1),vy:Math.sin(a)*R(.3,1.1),vz:R(1.2,3.4)*v,g:9,dr:.6,k:3,s:R(.006,.012),st:.5,c:[.75,.82,.95],a:.55,L:R(.35,.7),fi:.02,fo:.25})}}
function addDrum(x,y,n=0){const g=gls(x,y),d=new Drum(A.no++,g[0],g[1],n);d.fx=x/G.cw;d.fy=y/G.ch;d.r.x=.2;DR.push(d);d.idx=DR.filter(e=>!e.dead).length-1;if(n)d.fp=0;d.fT=.85;d.gT=.34;d.land=false;sizes();sfx.press(d.idx%10);haptic(14);return d}
function sink(d,q){if(d.dead)return;d.dead=true;d.z.to=-5;d.z.k=26;d.z.c=9;d.gT=0;d.fT=0;if(!q)sfx.lift(d.idx%10);sizes()}
function clearStage(keep=[]){for(const d of DR)if(!keep.includes(d))sink(d,true);for(const[k,d]of F)if(!keep.includes(d))F.delete(k);AR.length=0;A.v=null;A.fern=null;BO.a=0;const c=V.ck,i=FERN.I;seq().tw(0,.35,k=>{V.ck=c*(1-k);FERN.I=i*(1-k)})}
function toWait(w=.42){const h=S.w==='hold',keep=h?[...F.values()].filter(d=>!d.dead&&d.alive&&!d.burn&&d.touch):[];clearStage(keep);for(const d of keep){d.gT=.34;d.fT=.85}A.st=0;A.rd=0;A.ran=false;A.x=0;setM('wait');sizes();
if(h)for(const[id,p]of TP)if(!F.has(id))seq().at(w,()=>{if(mode==='wait'&&TP.has(id)&&!F.has(id))down(p[0],p[1],id)})}
function start(){if(busy)return;busy=true;sfx.swish();BG.z.to=-7;BG.z.k=16;BG.z.c=6;seq().tw(0,.7,k=>{BG.on=1-k*k}).at(.35,()=>{toWait();busy=false});setM('go')}
function goHome(){if(busy)return;clearStage();V.ray=0;CO.length=0;sfx.swish();awake(false);setM('home');BG.z.set(-7);BG.z.to=0;BG.z.k=60;BG.z.c=12;seq().tw(0,.5,k=>{BG.on=k})}

function down(x,y,id){
if(mode==='wait'){if(busy)return;if(S.w==='mark'){y=clamp(y,G.ch*.5<330?130:186,G.ch-$('foot').offsetHeight-48);x=clamp(x,34,G.cw-34)}const a=DR.filter(d=>!d.dead),g=gls(x,y);
if(S.w==='mark'){let n=null,m=9;for(const d of a){const l=Math.hypot(d.X.to-g[0],d.Y.to-g[1]);if(l<m){m=l;n=d}}if(n&&m<n.r.to*.95){sink(n);renum();ui.wait();return}if(n&&m<62/unit()){sfx.no();toast('离别人的鼓远一点');return}if(a.length>=NMAX){sfx.no();toast('最多 '+NMAX+' 个人');return}const d=addDrum(x,y,a.length+1);renum();ui.wait();return}
if(a.length>=NMAX)return;const d=addDrum(x,y);if(a.length===HMAX-1&&HMAX<NMAX)toast('满 '+HMAX+' 个人了');F.set(id,d);A.st=0;awake(true);ui.wait();return}
if(mode==='next'&&S.w==='hold'){let n=null,m=9;const g=gls(x,y);for(const d of alive())if(!d.touch){const l=Math.hypot(d.X.to-g[0],d.Y.to-g[1]);if(l<m){m=l;n=d}}if(n&&m<n.r.to*2.2){n.touch=true;F.set(id,n);n.X.to=g[0];n.Y.to=g[1];n.gT=.5;A.st=0;sfx.press(n.idx%10);splash(n,.6);haptic(10);ui.next()}}}
const renum=()=>DR.filter(d=>!d.dead).forEach((d,i)=>{d.no=i+1;d.idx=i});
function move(x,y,id){const d=F.get(id);if(!d||d.dead||mode==='hit'||mode==='out'||mode==='champ')return;const g=gls(x,y);d.X.to=g[0];d.Y.to=g[1];d.fx=x/G.cw;d.fy=y/G.ch;if(mode==='wait')sizes()}
function up(id){const d=F.get(id);if(!d)return;F.delete(id);d.touch=false;
if(mode==='wait'){sink(d);A.st=0;ui.wait()}
else if(mode==='storm'||mode==='hush'&&!A.ran)run(d);
else if(mode==='next'){d.gT=.16;A.st=0;ui.next()}
else if((mode==='hit'||mode==='out')&&d.alive){d.gT=.12}}
function broke(){for(const d of DR)d.touch=false;F.clear();if(mode==='storm'||mode==='hush'){sfx.drive(0,0);A.x=0;if(mode==='hush')sfx.wake();toWait();toast('手机把手指打断了，再放一次')}else if(mode==='wait'){for(const d of DR)sink(d,true);A.st=0;ui.wait()}else if(mode==='next'){for(const d of alive()){d.touch=false;d.gT=.16}A.st=0;ui.next()}}

function lock(){const a=alive();if(a.length<2)return;A.rd++;A.v=a[fair(a.length)];A.ran=false;A.t=0;A.x=0;A.L=A.rd===1?3.2+fair(3001)/1000:2.2+fair(2201)/1000;A.H=.45+fair(451)/1000;A.ar=.25;A.fl=.5;A.pm=[];A.pc=[];A.vb=0;for(const d of a){d.gT=.45;d.fT=.5}
const p=scr2(A.v.top());A.fern=new Fern(p[0],p[1],G.cw,G.ch);setM('storm');sfx.lock();haptic([18,40,30]);shake(.05);for(const d of a){d.sq.v+=7;d.glow=1.3;splash(d,.5);const r=d.r.to;for(let i=0;i<2;i++)emit({k:5,x:d.X.x,y:d.Y.x,z:.06+i*.01,s:r*(2.7-i*.5),gr:-r*(6.4-i*2),c:[4.2,2.6,.9],a:.9,l:-i*.05,L:.27,fi:.03,fo:.10})}}
function idleStep(dt){A.t+=dt;if(S.w!=='hold'||busy)return;let n=0,c=0;for(const[id,p]of TP)if(!F.has(id))p[2]?c++:n++;A.nt=n||c>1?(A.nt||0)+dt:0;if(A.nt>.30&&A.t>(mode==='champ'?4.4:1)){A.nt=0;toWait(.16)}}
const turn=(k,a)=>{if(!A[k].length||A[k].some(d=>!d.alive||d.dead)){const q=a.slice();for(let i=q.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[q[i],q[j]]=[q[j],q[i]]}A[k]=q}return A[k].pop()};
const face=(a,b)=>Math.atan2(b.Y.x-a.Y.x,b.X.x-a.X.x);
function jump(a,b,v){arcA({a:()=>a.rim(face(a,b)+R(-.25,.25)),b:()=>b.rim(face(b,a)+R(-.25,.25)),L:R(.11,.26),w:mix(.006,.012,v),i:mix(2.4,5,v),n:2+Math.round(v*3),k:5,am:.15});const m=V3.mix(a.top(),b.top(),.5);lamp(m,mix(.5,1.5,v),.08,16);for(const d of[a,b]){d.glow=Math.min(1.1,d.glow+.22*v);d.sq.v+=1.6*v}sfx.arc(v,pan(m[0]))}
function rise(d,v){const e=[Math.cos(R(0,TAU)),Math.sin(R(0,TAU))];arcA({a:()=>[e[0]*.26,e[1]*.26,-4.6],b:()=>d.rim(Math.atan2(-d.Y.x,-d.X.x)+R(-.7,.7)),m:(p,q)=>[q[0]*.34,q[1]*.34,-2.3],L:R(.12,.28),w:mix(.008,.015,v),i:mix(2.6,5.5,v),n:3+Math.round(v*3),k:6,am:.15,e:.7});lamp([d.X.x*.75,d.Y.x*.75,-.5],mix(.6,1.8,v),.10,15);d.glow=Math.min(1.2,d.glow+.30*v);d.sq.v+=2*v;sfx.arc(v*.85,pan(d.X.x))}
function cloudFlash(v,snd=1){const f=FL[(A.fn=((A.fn||0)+1)%2)],a=R(0,TAU),r=R(.7,1.7),h=G.ch/unit()/2,w=G.cw/unit()/2;f.p=[Math.cos(a)*r*Math.min(1.5,w),Math.sin(a)*r*Math.min(1.3,h*.75),R(-2.4,-1.1)];f.r=R(.6,1.15);f.i=v;f.d=R(4.5,8);f.n=Math.random()<.45?2:1;f.b=v;if(snd)sfx.flash(clamp(v/2.6),pan(f.p[0]))}
function stormStep(dt){const a=alive();A.t+=dt;A.x=Math.pow(clamp(A.t/3.4),1.15);const x=A.x;sfx.drive(x,a.length);A.ar-=dt;if(A.ar<=0){A.ar=mix(.34,.074,x)*R(.7,1.3);const v=clamp(mix(.25,1,x)*R(.7,1.15));if(a.length>1&&Math.random()<.55){const p=turn('pm',a);let q=turn('pm',a);if(q===p)q=a[(a.indexOf(p)+1)%a.length];jump(p,q,v)}else rise(turn('pc',a),v)}
A.fl-=dt;if(A.fl<=0){A.fl=mix(1.15,.56,x)*R(.85,1.3);cloudFlash(mix(.7,2.1,x))}
A.vb-=dt;if(A.vb<=0){A.vb=mix(.62,.075,Math.pow(x,.7));for(const d of a)d.sq.v+=mix(2.4,3.6,x)*R(.8,1.2);if(x<.55||Math.random()<.3)haptic(8)}
A.trem=x*x*.011;for(const d of a){d.gT=mix(.45,.80,x);d.fi+=(mix(.10,1,x)-d.fi)*Math.min(1,dt*6)}if(A.fern&&!A.fern.done)for(let i=0;i<2;i++)A.fern.grow();else if(A.fern&&!A.fern.up){A.fern.up=true;setFern(A.fern)}
if(A.t>=A.L)hush(A.H)}
function hush(H,ran){for(const d of DR)d.fi=0;A.H=H;A.t=0;A.snd=false;A.trem=0;AR.length=0;for(const f of FL){f.i=0;f.n=0}for(const l of LT)l.i=0;setM('hush');if(ran)sfx.run();else sfx.hush();if(!ran&&A.fern){while(!A.fern.done)A.fern.grow();if(!A.fern.up){A.fern.up=true;setFern(A.fern)}}}
function run(d){A.v=d;A.ran=true;const p=scr2(d.top()),f=A.fern=new Fern(p[0],p[1],G.cw,G.ch,1.42);hush(.17,true);d.X.to=d.X.x;d.Y.to=d.Y.x}
function hushStep(dt){A.t+=dt;if(A.ran&&A.fern&&!A.fern.done)for(let i=0;i<9;i++)A.fern.grow();const lead=Math.max(0,spk()+(HT.strike||0)-.02);if(!A.snd&&A.t>=A.H-lead){A.snd=true;sfx.strike(alive().length===2&&S.m==='last'?2:1)}if(A.t>=A.H)strike()}

function trunk(e,g){const s=LG.tip,G0=glz(s,V.eye[2]),dx=e[0]-G0[0],dy=e[1]-G0[1],l=Math.hypot(dx,dy),u=l>.02?[dx/l,dy/l]:[0,1],r=(A.v?A.v.r.x:.35)*1.16,q=[e[0]-u[0]*r,e[1]-u[1]*r,.20],S1=bez(s,[mix(s[0],q[0],.45),mix(s[1],q[1],.45),-.62],q,6),S2=bez(q,[(q[0]+e[0])/2,(q[1]+e[1])/2,.42],[e[0],e[1],.05],3),P=zigs(S1.concat(S2.slice(1)),4,.17);BO.o=[[P,.020*g,.040*g,1,1]];for(let i=0;i<2;i++)BO.o.push([zigs(S1.concat(S2.slice(1)),4,.20),.007*g,.013*g,.6,.8]);twigs(BO.o,P,18,1.15,.011*g,.60,2);
for(let i=0;i<3;i++)BO.o.push([zigs([V3.add(LG.but,[R(-.05,.05),0,.05]),V3.add(V3.mix(LG.but,s,.5),[R(-.16,.16),R(-.04,.04),.13]),s],4,.18),.0050*g,.0060*g,.42,.6])}
function clang(){const b=LG.but;for(let i=0;i<54;i++){const a=R(0,TAU),v=R(.6,3.1);emit({x:b[0]+Math.cos(a)*.05,y:b[1]+Math.sin(a)*.05,z:b[2]+.06,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.85+.3,vz:R(-.4,1.6),g:1.5,dr:R(1.2,3),k:3,s:R(.004,.009),st:.8,c:Math.random()<.5?[9,5.4,2]:[7,2.8,.6],L:R(.22,.70),fi:.01,fo:.25})}}
function strike(){const d=A.v,e=d.top(),p=scr2(e),f=A.fern;if(!f.done)while(!f.done)f.grow();if(!f.up){f.up=true;setFern(f)}const fin=S.m==='last'&&alive().length===2;d.alive=false;d.burn=1;d.hot=1;d.glow=2.2;d.gT=0;d.fT=0;d.fp=0;S.cnt++;save();setM('hit');A.t=0;
Object.assign(MO,{dk:1,amb:1,key:1,core:1.5,sat:1.05,vig:.40,c:3.0});FERN.age=0;FERN.I=1;FERN.ox=p[0]-f.x;FERN.oy=p[1]-f.y;trunk(e,fin?1.25:1);BO.a=9;BO.d=11;crack(p[0],p[1],fin?.78:.60);V.ck=1;V.ckr=0;seq().tw(0,.10,k=>V.ckr=k*1.6);
lamp([e[0],e[1],.30],7,.2,5.5);lamp([e[0]*.6,e[1]*.6,-.8],4,.3,7);const s=(i,p,r,v,q)=>{FL[i].p=p;FL[i].r=r;FL[i].i=v;FL[i].d=q;FL[i].n=0};s(2,[e[0]*.85,e[1]*.85,-1.5],.92,3.4,5.5);s(3,[0,0,-3.2],1.25,3.0,5);
V.rc=[p[0]/G.cw,1-p[1]/G.ch];shake(fin?.13:.10);wave(p[0],p[1],.020,.70,1.5);haptic([70,30,140]);d.sq.v+=26;const q0=calm.matches?0:1;
seq().tw(0,.20,k=>{V.rad=.020*(1-k)*(1-k)*q0;V.ca=.0055*(1-k)*q0}).at(.21,()=>{V.rad=0;V.ca=0}).tw(0,1.1,k=>{V.sw=[e[0]*1.1,e[1]*1.1,.15+3.1*EZ.out2(k),.92*(1-k*k)]}).at(1.11,()=>V.sw[3]=0)
.at(.02,()=>sfx.spread()).at(.11,()=>{trunk(e,.8);BO.a=5;s(2,[-e[0]*.7,-e[1]*.7,-1.8],.85,1.5,7);shake(.045)}).at(.26,()=>{trunk(e,.65);BO.a=3.4;s(3,[e[0]*.6,-e[1]*.6,-2],.85,1.2,7)}).at(.30,()=>sfx.burn());
for(let i=0;i<95;i++){const a=R(0,TAU),v=R(.5,3.4);emit({x:e[0]+Math.cos(a)*.10,y:e[1]+Math.sin(a)*.10,z:.05,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(-.6,2.6),g:5.5,dr:R(.6,2),k:3,s:R(.006,.013),st:.75,c:Math.random()<.5?[9,4.6,1.4]:[7,2.3,.35],a:1,L:R(.35,1.25),fi:.01,fo:.4})}
for(let i=0;i<26;i++){const a=R(0,TAU),v=R(.2,1.5);emit({x:e[0],y:e[1],z:.05,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(.2,1.4),g:1.2,dr:1.4,k:0,s:R(.010,.022),c:[5,1.5,.2],L:R(.8,2.2),fi:.02,fo:1})}
for(const o of DR)if(o!==d&&!o.dead){const dx=o.X.x-d.X.x,dy=o.Y.x-d.Y.x,l=Math.hypot(dx,dy)+.1,k=1/(.4+l);o.X.v+=dx/l*k*2.6;o.Y.v+=dy/l*k*2.6;o.ty.v+=dx/l*k*5;o.tx.v-=dy/l*k*5;o.sq.v+=8*k;o.gT=.10;o.fT=0}
const last=S.m==='last',left=alive().length;seq().at(Math.max(.02,.42-(HT.stamp||0)-spk()),()=>sfx.stamp()).at(.42,()=>{if(mode!=='hit')return;ui.hit(d,last&&!fin);shake(.05)}).at(1.1,()=>{sfx.safe();for(const o of alive()){o.gT=.8;o.fT=.95}})
.at(1.55,()=>{if(mode!=='hit')return;if(!last){A.t=0;const t=drawTY();sfx.scroll();setM('out');ui.card(t)}else if(fin)champ();else{A.t=0;A.st=0;for(const o of alive())o.gT=o.touch||S.w==='mark'?.45:.16;setM('next');sfx.next(left);sink(d,true)}})}
function nextStep(dt){A.t+=dt;if(S.w!=='hold'){if(A.t>1.7)lock();return}const a=alive();if(a.every(d=>d.touch)){A.st+=dt;if(A.st>.95&&A.t>1.35)lock()}else A.st=0}
function waitStep(dt){if(S.w!=='hold')return;const a=alive();if(a.length>=2){A.st+=dt;if(A.st>=HOLD)lock()}else A.st=0}
function champ(){const w=alive()[0];A.t=0;A.cn=0;A.ct=0;A.gt=0;sink(A.v,true);setM('champ');w.fT=1;w.gT=1.1;w.r.to=Math.max(w.r.to,Math.max(92/unit(),.42));sfx.win();const c=V.ck,i=FERN.I,p=scr2(w.top());A.fern=new Fern(p[0],p[1],G.cw,G.ch,1.12);V.rayP=w.top();
seq().tw(0,.7,k=>{V.ck=c*(1-k);FERN.I=i*(1-k)}).tw(.2,1.0,k=>{V.ray=1.0*k;V.rayP=w.top()},EZ.io).at(1.0,()=>{const f=A.fern;while(!f.done)f.grow();setFern(f);const q=scr2(w.top());FERN.ox=q[0]-f.x;FERN.oy=q[1]-f.y;FERN.age=0;FERN.I=.62;ui.win(w);seq().at(3.2,()=>{if(mode==='champ'){delete B.dataset.f;endFoot(S.w==='hold'?'手指放上来，再玩一次':'c')}});haptic([30,40,30,40,80]);wave(q[0],q[1],.026,.9,1.4);shake(.06);w.sq.v+=20;w.glow=2.2;lamp([w.X.x,w.Y.x,.6],3,.3,1.4);FL[2].p=[w.X.x*.8,w.Y.x*.8,-1.6];FL[2].r=1.1;FL[2].i=1.6;FL[2].d=1.6;FL[2].n=0;
for(let j=0;j<70;j++){const a=R(0,TAU),v=R(.4,2.2);emit({x:w.X.x,y:w.Y.x,z:.08,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:R(.2,2.6),g:2.2,dr:1.1,k:j%3?1:3,s:j%3?R(.014,.030):R(.006,.012),st:.6,c:j%3?[2.2,1.35,.42]:[8,4.6,1.5],w:R(-7,7),r:R(0,TAU),L:R(1.2,2.6),fi:.02,fo:.6})}})}
function champStep(dt){idleStep(dt);if(mode!=='champ')return;const w=alive()[0];if(!w)return;if(A.fern&&!A.fern.done)for(let i=0;i<3;i++)A.fern.grow();V.rayP=w.top();w.gT=1.0+.15*Math.sin(V.t*5);
if(A.t>.8&&A.t<5.6){A.ct-=dt;while(A.ct<=0){A.ct+=.022;const a=R(0,TAU),r=Math.pow(Math.random(),.6)*1.35,h=R(2.4,2.9);coin({x:w.X.x*(1-h/CZ*.25)+Math.cos(a)*r*.75,y:w.Y.x*(1-h/CZ*.25)+Math.sin(a)*r*.75,z:h,vz:R(-2.4,-.8),vx:R(-.2,.2),vy:R(-.2,.2),s:R(.050,.070)})}
A.gt-=dt;while(A.gt<=0){A.gt+=.030;const a=R(0,TAU),r=R(.1,1.7);emit({x:w.X.x*.7+Math.cos(a)*r,y:w.Y.x*.7+Math.sin(a)*r,z:R(1.2,2.3),vx:R(-.25,.25),vy:R(-.25,.25),vz:R(-1.1,-.5),dr:.2,k:1,s:R(.012,.024),c:[1.9,1.15,.36],w:R(-6,6),r:R(0,TAU),L:R(1.6,2.8),fi:.2,fo:.6})}}}
let cSnd=0;coinHit=(c,d)=>{if(V.t-cSnd>.055){cSnd=V.t;sfx.coin(clamp(Math.abs(c.vz)/3,.25,1),pan(c.x))}d.glow=Math.min(1.4,d.glow+.05);if(PT.length<700)for(let i=0;i<3;i++)emit({x:c.x,y:c.y,z:.05,vx:R(-.8,.8),vy:R(-.8,.8),vz:R(.6,2),g:5,k:3,s:R(.004,.008),st:.5,c:[6,3.6,1.1],L:R(.2,.45),fi:.01,fo:.2})};
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight,low=()=>innerWidth>innerHeight&&innerHeight<560;
const say=(t,s='')=>{const c=$('cue');if($('cueT').textContent!==t){$('cueT').textContent=t;c.classList.remove('in');void c.offsetWidth;c.classList.add('in')}$('cueS').textContent=s;c.classList.toggle('on',!!t)};
function place(e,d){const p=scr2(d.top()),r=d.r.to*unit()+10,W=innerWidth,H=innerHeight,w=e.offsetWidth,h=e.offsetHeight,T=(B.dataset.f?14:64)+safe('t'),F0=($('foot').childElementCount?$('foot').offsetHeight:16)+4;let x=clamp(p[0],w/2+10,W-w/2-10),y=p[1];if(low()){x=p[0]>W/2?Math.max(w/2+10,(p[0]-r)/2):Math.min(W-w/2-10,(W+p[0]+r)/2)}else y+=(p[1]>H/2?-1:1)*(r+h/2);y=clamp(y,T+h/2,Math.max(T+h/2,H-F0-h/2));e.style.left=x.toFixed(0)+'px';e.style.top=y.toFixed(0)+'px'}
const safe=k=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--s'+k+'x'))||0;
const foot=(...a)=>{const f=$('foot');f.replaceChildren(...a.filter(Boolean));f.classList.remove('in');void f.offsetWidth;f.classList.add('in')};
let footK='',modeT=0;
$('foot').addEventListener('click',e=>{if(performance.now()-modeT<550){e.stopPropagation();e.preventDefault()}},true);
const ui={
wait(){const n=DR.filter(d=>!d.dead).length,h=S.w==='hold',two=n>=2;if(n&&h)B.dataset.f=1;else delete B.dataset.f;B.dataset.n=n;
if(h)say(n===0?'每个人放一根手指，按住':n===1?'还有谁？':'都按好了，就不要动',n===0?'2 到 '+HMAX+' 个人，一起按':'');else say(n===0?'每个人点一个地方':n===1?'还有谁？':'记住自己是几号',n===0?'最多 10 个人，手指不用一直按着':'');
$('eyeN').textContent=n&&h?n:'';this.ring(0);const c=DR.some(d=>!d.dead&&Math.hypot(d.X.to,d.Y.to)*unit()<64+d.r.to*unit()*.72);$('eye').classList.toggle('on',n>0&&h&&!c);
const k='w'+S.w+(h?(n?1:0):(n<2?n:2));if(k!==footK){footK=k;if(h)foot(n?null:btn('超过 '+HMAX+' 个人？改成轮流点','lnk',()=>{sfx.ui();S.w='mark';save();ui.wait()}));else{const b=btn(two?'打雷':n?'至少两个人':'点完再按这里打雷','pri'+(two?' big':' off'),()=>{if(busy||mode!=='wait')return;if(DR.filter(d=>!d.dead).length<2){sfx.no();toast('至少两个人才能打雷');return}marks();lock()});foot(b,TOUCH&&!n?btn('改成一起按住','lnk',()=>{sfx.ui();S.w='hold';save();ui.wait()}):n?btn('全部擦掉','lnk',()=>{sfx.lift(3);for(const d of DR)sink(d,true);MK=[];ui.wait()}):null)}}},
ring(k){$('eyeP').setAttribute('stroke-dasharray',(k*100).toFixed(1)+' 200');$('cueP').style.transform='scaleX('+k.toFixed(3)+')'},
next(){const a=alive(),n=a.length,ok=S.w!=='hold'||a.every(d=>d.touch);say('还剩 '+n+' 个',S.w!=='hold'?'下一道雷就来':ok?'按住不要放':'把手指放回来')},
hit(d,cont){say('');const e=$('hit');$('hitN').textContent=d.no?CJK[d.no-1]+'号':'';$('hitT').textContent=A.ran?'想跑？雷更快':'第 '+S.cnt+' 道雷';e.className='on';place(e,d);if(cont)seq().at(1.05,()=>e.classList.add('off'))},
card(t,flip){$('hit').classList.add('off');const e=$('card');$('cdK').textContent=t[0]?'照着做':'老实说';$('cdT').textContent=t[1];e.className='on'+(flip?' flip':'');void e.offsetWidth;e.classList.add('go');place(e,A.v)},
win(w){const e=$('win');$('winN').textContent=w.no?CJK[w.no-1]+'号':'';e.className='on';place(e,w)}};
let MK=[];const marks=()=>{MK=DR.filter(d=>!d.dead).map(d=>({x:d.fx,y:d.fy,n:d.no}))};
function again(){if(busy)return;busy=true;const keep=DR.filter(d=>!d.dead&&d.alive);clearStage(keep);A.rd=0;setM('wait');$('foot').replaceChildren();say('');const miss=MK.filter(m=>!keep.some(d=>d.no===m.n));miss.forEach((m,i)=>seq().at(.35+i*.07,()=>addDrum(m.x*G.cw,m.y*G.ch,m.n)));for(const d of keep){d.gT=.34;d.fT=.85}seq().at(.35+miss.length*.07+.75,()=>{busy=false;if(mode==='wait')lock()})}
function endFoot(t){if(S.w==='hold')foot(el('p',null,t));else foot(btn(t==='o'?'再打一次雷':'再玩一次','pri',()=>{sfx.swish();again()}),btn('重新点位子','lnk',()=>{sfx.ui();MK=[];toWait()}))}
const VIEW={home(p){const t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';t2.width=1101;t2.height=302;const ld=el('p','lead');for(const t of['每个人放一根手指，','按住不要放。','乌云转起来，','全场静半秒，','一道金雷劈中一个人。'])ld.append(el('span',null,t));p.append(t2,ld);const g=el('div','md');g.setAttribute('role','group');g.setAttribute('aria-label','玩法');const re=()=>[...g.children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===S.m));
for(const[k,a,b]of[['one','点一个人','劈中一个，听天意'],['last','留到最后','一道道劈，剩下的赢']]){const q=btn('','',()=>{S.m=k;save();sfx.ui();re()});q.dataset.k=k;q.append(el('b',null,a),el('span',null,b));g.append(q)}re();p.append(g,btn('开始点名','pri',()=>start()))}};
let uiKey='';
function setM(m){mode=m;modeT=performance.now();B.dataset.m=m;const p=$('panel');if(m==='home'||uiKey==='home'){p.replaceChildren();VIEW[m]&&VIEW[m](p);if(m==='home'){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}}uiKey=m;
if(m!=='hit'&&m!=='out')$('hit').className='';if(m!=='out')$('card').className='';if(m!=='champ')$('win').className='';if(m!=='wait'&&m!=='next')$('eye').classList.remove('on');if(m!=='wait'&&m!=='out'&&m!=='champ'){footK='';$('foot').replaceChildren()}
if(m==='home'||m==='go'){say('');delete B.dataset.f;delete B.dataset.n}
if(m==='wait'){footK='';ui.wait()}
if(m==='storm'){ui.ring(0);B.dataset.f=1;$('foot').replaceChildren();if(A.rd===1){say(S.w==='hold'?'谁先松手，雷就劈谁':'听天由命');seq().at(1.7,()=>{if(mode==='storm')say('')})}else say('')}
if(m==='hush')say('');
if(m==='next')ui.next();
if(m==='out'){delete B.dataset.f;endFoot(S.w==='hold'?'手指放上来，再来一次':'o')}
measure()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
const FR={x:0,y:0,w:1,h:1},CA={sx:0,sy:0,c:CZ,ok:false,ex:0,ey:0};
function measure(){const w=innerWidth,h=innerHeight,p=$('panel').getBoundingClientRect();FR.x=0;FR.y=0;FR.w=w;FR.h=h;if(mode!=='home')return;if(wide())FR.w=Math.max(200,p.left+30);else{const t=($('ttl').getBoundingClientRect().bottom||60)-4;FR.y=t;FR.h=Math.max(120,p.top+26-t)}}
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const MD0={sp:.05,core:.55,amb:1,key:1,dk:1,rain:.10,eyeR:1,thick:1,vig:.45,exp:1,sat:1.05,tw:1.25,c:CZ},MO=Object.assign({},MD0);
function mood(dt){const x=A.x,n=DR.length;let T,k=2.6;
if(mode==='storm'){T={sp:mix(.18,1.25,x),core:mix(.55,1.20,x),amb:mix(.86,.60,x),key:mix(.95,.72,x),rain:mix(.35,1,x),eyeR:mix(1,.92,x),vig:mix(.48,.68,x),tw:mix(1.25,1.75,x),c:mix(CZ,2.05,x)};k=5}
else if(mode==='hush'){T={sp:.03,core:.012,amb:.045,key:.075,dk:.10,rain:0,vig:.75,sat:.55,tw:1.75,c:2.05};k=38}
else if(mode==='hit')T={sp:.30,core:.95,amb:.95,rain:.3};
else if(mode==='out'||mode==='next')T={sp:.10,core:.50,amb:.80,rain:.30};
else if(mode==='champ')T={sp:.12,core:1.65,amb:1.15,rain:0,eyeR:1.45,thick:.80,vig:.36};
else if(mode==='wait')T={sp:.06+n*.012,core:.46,amb:.90,rain:.16};
else T={};
for(const q in MD0){const t=q in T?T[q]:MD0[q];MO[q]+=(t-MO[q])*(1-Math.exp(-dt*(q==='sp'&&mode!=='hush'?k*.55:k)))}
V.rot+=MO.sp*dt;V.core=MO.core;V.amb=MO.amb;V.key=MO.key;V.dk=MO.dk;V.rain=MO.rain;V.eyeR=MO.eyeR;V.thick=MO.thick;V.vig=MO.vig;V.exp=MO.exp;V.sat=MO.sat;V.tw=MO.tw;CA.c=MO.c}
function camera(dt){const w=G.cw||innerWidth,h=G.ch||innerHeight,hm=mode==='home'||mode==='boot',q=calm.matches?0:1,E=CA.ok?1-Math.exp(-(hm?3.2:9)*dt):1;CA.ok=true;const sx=hm?(FR.x+FR.w/2)/w*2-1:0,sy=hm?1-(FR.y+FR.h/2)/h*2:0;CA.sx=mix(CA.sx,sx,E);CA.sy=mix(CA.sy,sy,E);V.sx=CA.sx;V.sy=CA.sy;
BG.rx=-.87+.035*Math.sin(V.t*.41);BG.ry=.06*Math.sin(V.t*.29)*q;
const C=q?CA.c:CZ;V.eye=[0,0,C];V.tgt=[0,0,0];V.fov=2*Math.atan(Math.max(1,h/w)/C);
A.shake*=Math.exp(-dt*6.5);A.shT+=dt*30;const am=A.shake+A.trem*q;V.sh=[nz1(A.shT,1)*am*.8,nz1(A.shT*1.13,7)*am];V.roll=nz1(A.shT*.7,3)*A.shake*.35}
function bigArc(v){const a=R(0,TAU),b=()=>{const r=BG.r*.90;return[Math.cos(a)*r,BG.y+Math.sin(a)*r*Math.cos(BG.rx),BG.zz-Math.sin(a)*r*Math.sin(BG.rx)*-1+.02]};arcA({a:()=>LG.tip,b,m:(p,q)=>[mix(p[0],q[0],.5)+R(-.10,.10),mix(p[1],q[1],.5)+.12,mix(p[2],q[2],.5)+.10],L:R(.16,.34),w:.0075,i:2.2+3.4*v,n:4,k:6,am:.15,e:.7});const p=b();lamp([p[0],p[1]+.1,p[2]+.1],.35+.6*v,.08,9);BG.glow+=.25*v;sfx.arc(v*.6,pan(p[0]))}
function homeStep(dt){A.home-=dt;if(A.home>0)return;A.home=R(2.4,4.4);const v=R(.45,.95),n=Math.random()<.5?2:3;for(let i=0;i<n;i++)seq().at(i*R(.05,.13),()=>bigArc(v));cloudFlash(R(.8,1.5))}
function tapHome(x,y){const p=scr2([0,BG.y,BG.zz]),r=BG.r*unit()*CZ/(CZ-BG.zz);if(busy||Math.hypot(x-p[0],(y-p[1])*1.15)>Math.max(r*1.12,34))return;sfx.big();haptic([24,30,16]);BG.sq.v+=11;BG.glow=Math.min(2.4,BG.glow+1.3);BG.fp=1.5;shake(.045);for(let i=0;i<3;i++)bigArc(1);cloudFlash(1.8);A.home=R(2.4,4);wave(p[0],p[1],.03,.6,.9);
for(let i=0;i<46;i++){const a=R(0,TAU),k=BG.r*R(.15,.78);emit({x:Math.cos(a)*k,y:BG.y+Math.sin(a)*k*.65,z:BG.zz+Math.sin(a)*k*.76+.03,vx:Math.cos(a)*R(.2,1),vy:Math.sin(a)*R(.2,1),vz:R(1.4,3.6),g:8,dr:.6,k:3,s:R(.006,.013),st:.5,c:[.75,.82,.95],a:.6,L:R(.4,.8),fi:.02,fo:.3})}}
let smT=0;function smoke(dt){smT-=dt;if(smT>0)return;smT=.075;for(const d of DR){if(!d.burn||d.dead||d.hot<.08||mode==='hush')continue;const[x,y]=d.top(),a=R(0,TAU),k=d.r.x*R(0,.7);emit({x:x+Math.cos(a)*k,y:y+Math.sin(a)*k,z:.04,vx:R(-.05,.05),vy:R(-.02,.12),vz:R(.12,.30),k:2,s:d.r.x*R(.20,.34),gr:.16,gd:.7,c:[.16,.125,.10].map(v=>v*(.5+d.hot)),a:.34*Math.min(1,d.hot*1.6),L:R(1.1,2.1),dr:.5,r:R(0,TAU),w:R(-.4,.4),fi:.25,fo:1})}}
let last=0;
function step(dt){V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
if(mode==='storm')stormStep(dt);else if(mode==='hush')hushStep(dt);else if(mode==='wait')waitStep(dt);else if(mode==='next')nextStep(dt);else if(mode==='champ')champStep(dt);else if(mode==='hit')A.t+=dt;else if(mode==='out')idleStep(dt);else if(mode==='home')homeStep(dt);
if(mode!=='storm'){A.x*=Math.exp(-dt*3);A.trem*=Math.exp(-dt*20);for(const d of DR)d.fi*=Math.exp(-dt*22)}
for(let i=DR.length-1;i>=0;i--){const d=DR[i];d.step(dt);if(mode==='hush')d.glow*=Math.exp(-dt*45),d.fp*=Math.exp(-dt*45);if(!d.land&&d.z.x>-.10){d.land=true;d.sq.v+=9;shake(.022);splash(d,.9);wave(...scr2(d.top()),.028,.55,.55);d.glow=Math.max(d.glow,1.15);cloudFlash(.55,0)}if(d.dead&&d.z.x<-3.3)DR.splice(i,1)}
BG.z.step(dt);BG.sq.step(dt);BG.glow+=(.50-BG.glow)*(1-Math.exp(-dt*3));BG.fp+=(.80+.22*Math.sin(V.t*1.6)-BG.fp)*(1-Math.exp(-dt*3));
arcStep(dt);smoke(dt);stepP(dt);stepC(dt);rainStep(dt);BO.a*=Math.exp(-dt*(BO.d||9));for(const f of FL){f.i*=Math.exp(-dt*f.d);if(f.n>0){f.u=(f.u||0)+dt;if(f.u>.085){f.u=0;if(--f.n>0)f.i=Math.max(f.i,f.b*R(.55,.9))}}}for(const l of LT)l.i*=Math.exp(-dt*l.d);if(FERN.age>=0)FERN.age+=dt;
if(mode==='wait'&&S.w==='hold'&&A.st>0)ui.ring(clamp(A.st/HOLD));
mood(dt);camera(dt);leiStep(dt);if(mode==='hit'&&A.t===0)clang()}
const CALM=['home','wait','out','champ'];
function frame(t){const raw=(t-last)/1000;last=t;if(ZU.w&&CALM.includes(mode))upZ();if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));step(dt);draw();if(CLO.job&&CALM.includes(mode))cloudStep(raw<.021?3.2:1.2);else pace(raw);G.lite=G.scale<.7}requestAnimationFrame(frame)}
const TP=new Map();
const onCard=(x,y)=>{if(mode!=='out')return false;const r=$('card').getBoundingClientRect();return x>r.left&&x<r.right&&y>r.top&&y<r.bottom};
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();const x=e.clientX,y=e.clientY;if(mode==='home'){tapHome(x,y);return}if(e.pointerType==='mouse'&&S.w==='hold'&&(mode==='wait'||mode==='out'||mode==='champ')){S.w='mark';toast('用滑鼠，改成轮流点');if(mode==='wait')ui.wait();else{toWait();return}}TP.set(e.pointerId,[x,y,onCard(x,y)]);down(x,y,e.pointerId)});
$('cdB').addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'&&mode==='out')TP.set(e.pointerId,[e.clientX,e.clientY,true])});
addEventListener('pointermove',e=>{const p=TP.get(e.pointerId);if(!p)return;p[0]=e.clientX;p[1]=e.clientY;move(p[0],p[1],e.pointerId)});
addEventListener('pointerup',e=>{if(TP.delete(e.pointerId))up(e.pointerId)});
addEventListener('pointercancel',e=>{TP.delete(e.pointerId);if(F.has(e.pointerId))broke()});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if(e.target===cv&&e.cancelable)e.preventDefault()},{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault()},{passive:false});
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function setSnd(on){S.snd=on?1:0;save();const b=$('bSnd');b.setAttribute('aria-pressed',!!on);b.setAttribute('aria-label',on?'声音：开':'声音：关');audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
$('cdB').onclick=()=>{audioOn();if(mode!=='out')return;sfx.flip();haptic(8);ui.card(drawTY(),true)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden)shut()});
let szW=innerWidth;addEventListener('resize',()=>{const t=innerWidth!==szW;szW=innerWidth;if(t){V.ck=0;FERN.I=0;if(S.w==='hold'&&F.size)broke()}requestAnimationFrame(()=>{resize();for(const[k,d]of F){const p=TP.get(k);if(p){d.fx=p[0]/G.cw;d.fy=p[1]/G.ch}}for(const d of DR)if(!d.dead){const g=gls(d.fx*G.cw,d.fy*G.ch);d.X.to=g[0];d.Y.to=g[1];if(t){d.X.set(g[0]);d.Y.set(g[1])}}sizes();measure();if(mode==='out'){$('hit').className='';place($('card'),A.v)}else if(mode==='champ'&&alive()[0])place($('win'),alive()[0])})});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){TP.clear();if(S.w==='hold'&&F.size)broke()}});
function warm(){const d=new Drum(0,.3,.3,1);d.z.set(0);d.burn=1;d.hot=.5;d.glow=.5;DR.push(d);V.rain=.5;V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.sw=[0,0,.4,.2];arcA({a:()=>[0,0,-3],b:()=>[.4,.4,0]});for(let k=0;k<6;k++)emit({k,z:.2,a:.01,l:.1,L:1,s:.05});coin({x:.2,y:.2,z:.5});const f=new Fern(G.cw/2||100,G.ch/2||100,Math.min(200,G.cw||200),Math.min(200,G.ch||200));while(!f.done)f.grow();setFern(f);FERN.age=.05;FERN.I=.01;crack(100,100,.4);V.ck=.01;V.ckr=.5;BO.a=.02;trunk([.3,.3,0],1);arcStep(.02);camera(.01);draw();draw();DR.length=0;PT.length=0;CO.length=0;AR.length=0;BO.a=0;FERN.age=-1;FERN.I=0;V.ck=0;V.ray=0;V.rad=0;V.ca=0;V.wv[3]=0;V.sw[3]=0;CA.ok=false;draw()}
const KEEP=[];
async function boot(){$('bSnd').setAttribute('aria-pressed',!!S.snd);$('bSnd').setAttribute('aria-label',S.snd?'声音：开':'声音：关');const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
resize();try{warm()}catch(e){console.error('热身：'+e.message)}
for(const u of['./ka.webp','./ni.webp','./ying.webp'])(KEEP[KEEP.length]=new Image()).src=u;picZ(KEEP);
bar.style.transform='scaleX(1)';setM('home');requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
