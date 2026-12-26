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
const KC=0,KI=1,KB=2,KF=3,DUR=30;
const SEC=[{t:0,n:32,d:.25,f:1.5},{t:8,n:48,d:10/48,f:1.35},{t:18,n:32,d:.1875,f:1.2},{t:24,n:64,d:.09375,f:1.0}];
const LANE={2:{x:3.4,R:1},4:{x:1.5,R:.68}};
const VAL=[1,5,20,0],LOSE=10;
const PHR={
 a:[[5,5,4,5,7,5,4,3],[4,3,2,3,4,5,4,-1],[7,7,6,7,8,7,6,5],[6,5,4,3,5,-1,5,-1]],
 b:[[0,2,3,2,4,3,2,0],[1,2,3,4,3,-1,3,-1],[3,4,5,4,6,5,4,3],[5,6,5,4,5,-1,5,-1]],
 c:[[2,2,3,3,4,4,3,-1],[3,3,4,4,5,5,4,-1],[5,6,7,6,5,4,3,4],[5,4,3,2,3,-1,3,-1]],
 r:[[0,1,2,3,4,5,6,7],[9,8,7,6,5,4,3,2],[7,5,3,5,8,6,4,6],[2,5,2,5,3,6,3,6],[5,3,5,7,5,3,5,-1],[4,6,8,6,4,2,4,-1],[8,7,5,4,5,7,8,-1],[1,3,5,3,2,4,6,4]],
 s:[[0,2,4,6,8,6,4,2,1,3,5,7,9,7,5,3],[9,7,5,3,1,3,5,7,8,6,4,2,0,2,4,6],[4,5,6,7,8,9,8,7,6,5,4,3,2,1,2,3],[0,1,2,3,4,5,6,7,8,9,8,7,6,5,4,3]]};
const rngOf=s=>{let a=s>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const uOf=m=>m/9*2-1;
function makeRain(seed,w){const r=rngOf(seed),L=LANE[w],q=L.x/L.R,O=[],pick=a=>a[r()*a.length|0],add=(s,i,k,m,u,o)=>{const S=SEC[s];O.push(Object.assign({t:S.t+i*S.d,k,m,u:Math.max(-1.06,Math.min(1.06,u)),f:S.f,s,x:s===3?2:1},o))};
 const path=[];
 {const T=PHR[pick(['a','b','c'])];for(let b=0;b<4;b++)for(let i=0;i<8;i++){const m=T[b][i];path.push(m<0?null:uOf(m));if(m>=0)add(0,b*8+i,i===0?KI:KC,m,uOf(m))}}
 const bars=(s,n,irons,big)=>{let last=null;const hold=[];for(let b=0;b<n;b++){let p=b%2?pick(PHR.r):pick([...PHR.a,...PHR.b,...PHR.r]);while(p===last)p=pick(PHR.r);last=p;for(let i=0;i<8;i++){const g=b*8+i,m=big&&g>=10&&g<=14?-1:p[i];hold.push(m)}}
  const at=[];let lu=uOf(4);for(let g=0;g<hold.length;g++){if(hold[g]>=0)lu=uOf(hold[g]);at.push(lu)}
  if(big){const far=at[9]>0?-1:1,u=far*(.45+.5*r());add(s,12,KB,far>0?9:0,u,{f:2.2});for(let g=10;g<=14;g++)at[g]=u}
  for(let g=0;g<hold.length;g++)if(hold[g]>=0)add(s,g,g%8===0?KI:KC,hold[g],at[g]);
  for(let b=0;b<n;b++){const used=new Set();for(let k=0;k<irons[b];k++){for(let z=0;z<30;z++){const i=1+(r()*7|0),g=b*8+i;if(used.has(i)||used.has(i-1)||used.has(i+1)||big&&g>=10&&g<=14)continue;const d=(1.38+.62*r())/q,sg=r()<.5?-1:1;let u=at[g]+sg*d;if(Math.abs(u)>1.05)u=at[g]-sg*d;if(Math.abs(u)>1.05)continue;used.add(i);add(s,g,KF,0,u);break}}}};
 bars(1,6,[1,1,1,2,2,2],false);bars(2,4,[2,1,2,3],true);
 for(let b=0;b<4;b++){const p=pick(PHR.s),q2=pick(PHR.s),tr=r()<.5;for(let i=0;i<16;i++){const g=b*16+i,m=tr?9-p[i]:p[i];add(3,g,g%8===4?KI:KC,m,uOf(m)+(r()-.5)*.12);if(b===3||i%2===(b&1)){const m2=9-q2[(i+5)%16];add(3,g,g%16===10?KI:KC,m2,uOf(m2)+(r()-.5)*.16)}}}
 O.sort((a,b)=>a.t-b.t||a.k-b.k);O.forEach((o,i)=>o.i=i);return O}
const HITR=[1.0,.98,.92,.80],caught=(o,bx,w)=>Math.abs(o.u*LANE[w].x-bx)<=LANE[w].R*HITR[o.k];
const newAcc=()=>({v:0,c:0,y:0,b:0,m:0,f:0,co:0,mc:0});
function score(a,o,hit){if(o.k===KF){if(hit){const l=Math.min(a.v,LOSE);a.v-=l;a.f++;a.co=0;return-l}return 0}if(!hit){a.m++;a.co=0;return 0}const v=VAL[o.k]*o.x;a.v+=v;a.co++;a.mc=Math.max(a.mc,a.co);if(o.k===KC)a.c++;else if(o.k===KI)a.y++;else a.b++;return v}
const cmpR=(a,b)=>b.v-a.v||(b.y+b.b*4)-(a.y+a.b*4)||a.m-b.m;
function ranks(L){const o=L.map((_,i)=>i).sort((a,b)=>cmpR(L[a],L[b])),r=[];o.forEach((i,k)=>{r[i]=k&&cmpR(L[o[k-1]],L[i])===0?r[o[k-1]]:k});return{o,r}}
const heatsOf=n=>n<=4?[n]:n===5?[3,2]:n===6?[3,3]:n===7?[4,3]:[4,4];
const ROT=`vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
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
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5));}
vec3 env0(vec3 d,float f){float dn=-d.y,k=1.;vec3 gl=vec3(0.);if(dn>0.){k=mix(.86,.16,smoothstep(.0,.72,dn));gl=vec3(.055,.027,.010)*smoothstep(-.05,.50,dn)*smoothstep(1.15,.35,dn);d.y=-d.y;}
 vec3 L=mix(vec3(.026,.0120,.0055),vec3(.0060,.0045,.0045),smoothstep(0.,.50,d.y));
 L+=vec3(1.,.91,.74)*2.55*bx(d,-50.,30.,vec2(.27,.55),.05+f);
 L+=vec3(1.,.95,.84)*4.6*bx(d,58.,26.,vec2(.075,.62),.03+f);
 L+=vec3(1.,.80,.50)*.95*bx(d,8.,10.,vec2(.30,.060),.06+f);
 L+=vec3(1.,.74,.40)*1.7*bx(d,100.,24.,vec2(.22,.50),.06+f);
 L+=vec3(1.,.88,.66)*3.6*bx(d,-98.,22.,vec2(.09,.60),.04+f);
 L+=vec3(1.,.72,.38)*2.4*bx(d,-139.,20.,vec2(.085,.46),.04+f);
 L+=vec3(1.,.68,.32)*1.3*bx(d,-161.,22.,vec2(.055,.40),.04+f);
 L+=vec3(1.,.93,.78)*2.9*bx(d,160.,30.,vec2(.12,.56),.05+f);
 {vec3 c=normalize(vec3(-.04,.98,.10));float z=dot(d,c);if(z>.05){float r=length(d-c*z)/z;L+=vec3(1.,.90,.72)*1.45*smoothstep(.070+f,.022-f*.4,abs(r-.40))*(1./(1.+f*3.));}}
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
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1)*so;
 c+=s.alb*(mix(vec3(.150,.048,.024),vec3(.120,.112,.122),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
 c+=uKeyC*nl*sh*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.5);
 return c+s.em;}`;
const GLD=`vec3 gO=vec3(0.);   // 往外是哪一边；0 = 四面都空
vec3 gold(vec3 N,vec3 V,vec3 w,vec3 S,vec3 F0,float ro,float ao,float sf){ro=clamp(ro,.07,.75);{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=nl>0.?shadow(S,.0010+.0018*(1.-nl),sf):0.;vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.,.80,.46)*(1.-ro),F0)-F0)*fr*.8;
 float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);vec3 dk=vec3(.080,.026,.0045)*uAmb;if(dot(gO,gO)>.1){float k=dot(R,gO);so*=mix(.08,1.,smoothstep(-.35,.50,k));dk=dk*.55+env(R-gO*2.*min(k,0.),.34)*F0*mix(F0,vec3(.86,.72,.50),.45)*.29;}vec3 E=mix(dk,env(R,ro*.62),so);
 vec3 c=F*(E+lan(w,R,ro)*2.1*ao)+F*dif(w,N)*.20*ao;return c+uKeyC*nl*sh*F*(ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25)+.014)*mix(ao,1.,.35);}
vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),hb=smoothstep(.30,1.2,mx)*smoothstep(6.,3.,mx);c*=vec3(1.,mix(1.,.93,hb),mix(1.,.80,hb));return c/(1.+max(mx-1.4,0.)*.16);}
float hA(float y){return .5+.5*exp(-max(y,0.)*.5);}`;
const FS0=HEAD+`void main(){}`;
const VP=HEAD+`in vec2 aP;in vec4 aD,aE,aF,aG;uniform mat4 uVP;uniform float uAs,uTf;uniform vec2 uBy;out vec2 u;out vec4 c;out vec3 k;void main(){u=aP*2.-1.;c=aE;k=vec3(aF.w,aG.y,0.);vec4 q=uVP*vec4(aD.xyz,1.);c.a*=smoothstep(.35,1.3,q.w);float S=aD.w/uTf;vec2 e=u;float t=aF.w,s,co;
 if(t>2.5&&t<3.5){vec4 z=uVP*vec4(aD.xyz+aF.xyz*.02,1.);vec2 d=vec2((z.x/max(z.w,.05)-q.x/max(q.w,.05))/uAs,z.y/max(z.w,.05)-q.y/max(q.w,.05));float l=length(d);d=l>1e-5?d/l:vec2(1.,0.);float st=clamp(1.+l*aG.z/(S/q.w+1e-5),1.,16.);e.x*=st;e=vec2(e.x*d.x-e.y*d.y,e.x*d.y+e.y*d.x);}
 else{if(t>.5&&t<1.5)e.y*=abs(cos(aG.x*1.7+aG.y))*.8+.08;s=sin(aG.x);co=cos(aG.x);e=mat2(co,s,-s,co)*e;}
 if(t>1.5&&t<2.5||t>3.5&&t<4.5)k.z=(aD.y+S*dot(e,uBy)+.01)/(S*.8*(abs(uBy.x)+abs(uBy.y))+.02);
 q.xy+=e*S*vec2(uAs,1.);gl_Position=q;}`;
const FP=HEAD+`in vec2 u;in vec4 c;in vec3 k;out vec4 o;uniform sampler2D uNz;void main(){float t=k.x,d=dot(u,u);if(d>1.&&!(t>2.5&&t<3.5))discard;
 if(t<.5){float a=exp(-d*5.)*smoothstep(1.,.6,d);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<1.5)o=vec4(c.rgb*c.a,c.a);
 else if(t<2.5){float n=texture(uNz,u*.21+k.y).w*.62+texture(uNz,u*.47-k.y*1.7).w*.38;float a=smoothstep(1.,.05,d)*smoothstep(.30,.80,n+.24*(1.-d))*c.a*smoothstep(0.,1.,k.z);o=vec4(c.rgb*a,a*.80);}
 else if(t<3.5){float a=exp(-u.y*u.y*6.)*smoothstep(1.,.1,abs(u.x))*(.6+.4*u.x);o=vec4(c.rgb*c.a*a,0.);}
 else if(t<4.5){float T=c.r;vec2 v=u*(1.+.25*T);float n=texture(uNz,v*.23+k.y+vec2(0.,T*.06)).w*.56+texture(uNz,v*.61-k.y*1.7).w*.30+texture(uNz,v*1.5+k.y*2.3).w*.14;float a=smoothstep(1.,.18,d)*smoothstep(.34,.58,n+.40*(1.-d)*(.40+T*.60)-.10)*c.a*smoothstep(0.,.6,k.z);float h=clamp(T*(1.18-.62*d)*(.16+1.62*smoothstep(.30,.72,n)),0.,1.25);vec3 e=vec3(3.5*h*h+.25*h,1.62*h*h*h,.50*pow(h,5.));o=vec4((e+vec3(.020,.015,.013)*(1.-T))*a,a*mix(.94,.86,T));}
 else{float r=sqrt(d),a=smoothstep(.80,.93,r)*smoothstep(1.,.94,r);o=vec4(c.rgb*c.a*a,0.);}}`;
const FC=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uS,uB,uCk;uniform float uT,uAs,uBl,uRad,uCa,uVig,uExp,uSat,uGr;uniform vec4 uE1,uWv,uCr;uniform vec2 uRc;uniform vec3 uRy;uniform float uDg;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 tm(vec3 c){float m=max(c.r,max(c.g,c.b))+1e-5,t=aces(vec3(m)).x;vec3 h=c*(t/m);h=mix(h,vec3(t,t*.96,t*.84),.74*smoothstep(.75,5.,m));return mix(aces(c),h,.72);}
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.*smoothstep(.06,.28,r);}
 float cb=0.,cd=0.,ct=0.;if(uCr.x>.002){float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.075*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
 if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1);
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 if(uDg>.001){vec2 z=abs(u0-.5)*2.;float e=pow(max(z.x,z.y),3.)*.6+smoothstep(.75,1.5,length(z))*.7;c=mix(c,c*vec3(1.05,.34,.24)+vec3(.12,.006,.002),clamp(e*uDg,0.,1.)*.8);}
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=tm(c);c=pow(c,vec3(1./2.2));
 c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*vec3(.20,.145,.075);c*=1.-.72*cd;c+=cb*vec3(.95,.80,.55)*.62*(1.-.5*c);
 c=mix(c,c*c*(3.-2.*c),.30);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;

const FRL=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uS;uniform vec2 uP;uniform float uG;void main(){vec3 r=vec3(0.);vec2 k=vec2(0.);float w=0.,b=0.,v=0.;for(int y=-4;y<=4;y++)for(int x=-4;x<=4;x++){vec2 d=vec2(x,y);float g=exp(-dot(d,d)*uG),s=texture(uS,u+d*uP).r;r+=vec3(s*d,s)*g;w+=g;g=exp(-dot(d,d)*.09);s=texture(uS,u+d*uP*2.).r;b+=s*g;k+=s*d*g;v+=g;}
 r/=w;o=vec4(clamp((r.xy*uG*2.*4.*.72+k/v*.09*2.*4.*1.1)*.5+.5,0.,1.),r.z,b/v);}`;
function relief(src,w,h,sg,wrap,p){const s=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,s);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,Math.floor(Math.log2(Math.max(w,h)))+1,gl.RGBA8,w,h);const f=fboT(t);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,w,h);gl.useProgram(p.p);bindT(p,'uS',0,s);gl.uniform2f(p.u.uP,1/w,1/h);gl.uniform1f(p.u.uG,.5/(sg*sg));quad();gl.deleteFramebuffer(f);gl.deleteTexture(s);
 gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);return t}

class Mesh{
 constructor(){this.v=[];this.i=[]}
 vt(p,n,u=0,v=0,m=0,ao=1){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m,ao);return this.v.length/10-1}
 q(a,b,c,d){this.i.push(a,b,c,c,b,d);return this}
 up(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:this.i.length,b,e}}}
const sdr=s=>()=>{s=(s*16807)%2147483647;return(s-1)/2147483646};
const Q={ax:(v,a)=>{const s=Math.sin(a/2);return[v[0]*s,v[1]*s,v[2]*s,Math.cos(a/2)]},mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 up(n){const l=Math.hypot(n[2],n[0])||1e-6;return l<1e-5?(n[1]>0?[0,0,0,1]:[1,0,0,0]):Q.ax([n[2]/l,0,-n[0]/l],Math.acos(clamp(n[1],-1,1)))},
 rot(q,v){const t=V3.x(q,v).map((x,i)=>x+q[3]*v[i]),c=V3.x(q,t);return[v[0]+2*c[0],v[1]+2*c[1],v[2]+2*c[2]]}};
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
const SHW=1536,SHH=1536;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
function refl(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.rf&&G.rf.w===w&&G.rf.h===h)return G.rf;if(G.rf){gl.deleteTexture(G.rf.t);gl.deleteFramebuffer(G.rf.f);gl.deleteRenderbuffer(G.rf.d)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T,{min:gl.LINEAR_MIPMAP_LINEAR}),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);return G.rf={w,h,t,f,d}}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
const CR=.26,CT=.027,IL=.475,IK=.36,BIG=2.316;
const BI=[[.796,.895],[.794,.84],[.790,.74],[.776,.62],[.742,.48],[.670,.34],[.54,.22],[.36,.155],[.18,.135],[.001,.13]];
const RIN=y=>{for(let i=0;i<BI.length-1;i++)if(y<=BI[i][1]&&y>=BI[i+1][1])return mix(BI[i+1][0],BI[i][0],(y-BI[i+1][1])/(BI[i][1]-BI[i+1][1]));return y>.89?.796:0},YIN=r=>{for(let i=0;i<BI.length-1;i++)if(r<=BI[i][0]&&r>=BI[i+1][0])return mix(BI[i+1][1],BI[i][1],(r-BI[i+1][0])/(BI[i][0]-BI[i+1][0]));return r<.18?.13:.9};
function bandCv(){const c=document.createElement('canvas');c.width=1024;c.height=512;const k=c.getContext('2d');k.fillStyle='#000';k.fillRect(0,0,1024,512);k.strokeStyle=k.fillStyle='#fff';
 k.lineWidth=14;k.lineCap='butt';k.lineJoin='miter';for(let i=-1;i<9;i++){k.beginPath();[[-.02,.09],[.86,.09],[.86,.91],[.14,.91],[.14,.37],[.60,.37],[.60,.65],[.36,.65]].forEach((p,j)=>k[j?'lineTo':'moveTo'](i*128+p[0]*128,4+p[1]*112));k.moveTo(i*128+.80*128,4+.09*112);k.lineTo(i*128+1.04*128,4+.09*112);k.stroke()}
 k.lineCap=k.lineJoin='round';const B=(...P)=>{k.beginPath();k.moveTo(P[0],P[1]);for(let i=2;i<P.length;i+=6)k.bezierCurveTo(...P.slice(i,i+6));k.stroke()};
 for(let i=-1;i<3;i++)for(const f of[1,-1]){k.save();k.translate(i*512+128,248);
  if(f<0)k.scale(-1,1);k.lineWidth=7.5;
  B(0,-86,26,-62,30,-30,0,-6);B(6,-74,48,-78,70,-44,34,-10,26,-4,14,-2,0,-2);B(44,-62,92,-62,98,-14,46,4,34,8,18,6,8,2);B(84,-34,118,-14,96,28,44,20);B(0,24,20,22,34,26,44,20);
  k.beginPath();k.arc(0,10,9,0,7);k.fill();
  k.lineWidth=8.5;B(0,34,30,60,70,86,124,74,190,58,206,2,170,-26,142,-46,112,-22,130,2,140,14,156,8,154,-6);k.lineWidth=7;B(124,74,150,88,196,84,216,58,232,38,232,10,256,0);B(196,22,222,24,238,44,236,66);B(196,22,196,48,212,66,236,66);B(92,80,74,100,52,102,34,88);B(188,-18,196,-50,226,-70,256,-66);B(188,-18,216,-22,240,-40,256,-66);k.restore()}
 for(let i=-1;i<9;i++){k.save();k.translate(i*128+64,440);if(i&1)k.scale(1,-1);k.lineWidth=8;B(-64,0,-44,44,44,44,64,0);k.lineWidth=7;B(-26,31,-46,4,-24,-34,6,-30,34,-26,34,10,10,12,-6,12,-10,-6,2,-10);B(26,31,44,20,50,-2,46,-22);k.beginPath();k.arc(0,-50,6,0,7);k.fill();k.restore()}
 return c}
const PILE=(()=>{const F=sdr(90217),N=64,W=1.06,H=new Float32Array(N*N),ix=x=>clamp(Math.round((x/W*.5+.5)*(N-1)),0,N-1),X=i=>(i/(N-1)-.5)*2*W,L=[];for(let j=0;j<N;j++)for(let i=0;i<N;i++){const r=Math.hypot(X(i),X(j));H[j*N+i]=r<.794?YIN(r):r<.985?.937:-9}
 const lev=()=>{let s=0,n=0;for(let j=0;j<N;j++)for(let i=0;i<N;i++){if(Math.hypot(X(i),X(j))<.76){s+=H[j*N+i];n++}}return s/n},l0=lev();let f=0;
 for(let k=0;k<420&&f<1.36;k++){const big=k>10&&F()<.13,sz=big?mix(.54,.66,F()):mix(.62,.80,F()),R=big?IL*sz*.80:CR*sz,T=big?.42*sz*IL*2*.5:CT*sz*2,rm=(f<.80?RIN(clamp(.20+f*.80,.20,.88)):mix(.80,.97,clamp((f-.80)/.3)))-R*(f>.90?.45:.62);let b=null;
  for(let t=0;t<16;t++){const a=F()*TAU,r=Math.sqrt(F())*Math.max(.03,rm),x=Math.sin(a)*r,z=Math.cos(a)*r;let s=0,n=0;for(let q=0;q<9;q++){const A=q*2.4,g=q/9*R;s+=H[ix(z+Math.cos(A)*g)*N+ix(x+Math.sin(A)*g)];n++}s/=n;const cost=s+r*r*mix(.16,.55,clamp((f-.6)/.4))+F()*.03;if(!b||cost<b[0])b=[cost,x,z]}
  const[,x,z]=b,S=[];for(let q=0;q<26;q++){const A=q*2.39996,g=Math.sqrt((q+.5)/26)*R,px=x+Math.sin(A)*g,pz=z+Math.cos(A)*g;S.push([px-x,H[ix(pz)*N+ix(px)],pz-z])}
  S.sort((a,b)=>b[1]-a[1]);const U=S.slice(0,big?14:12);let sx=0,sz2=0,sy=0,xx=1e-3,zz=1e-3,xy=0,zy=0;for(const u of U){sx+=u[0];sz2+=u[2];sy+=u[1]}sx/=U.length;sz2/=U.length;sy/=U.length;for(const u of U){xx+=(u[0]-sx)**2;zz+=(u[2]-sz2)**2;xy+=(u[0]-sx)*(u[1]-sy);zy+=(u[2]-sz2)*(u[1]-sy)}
  const lm=big?.42:.62;let gx=clamp(xy/xx,-lm,lm)+(F()-.5)*.16,gz=clamp(zy/zz,-lm,lm)+(F()-.5)*.16,y=-9;for(const u of S)y=Math.max(y,u[1]-gx*u[0]-gz*u[2]);if(y<0)continue;y-=big?.05*sz:.012;const nn=V3.nz([-gx,1,-gz]),q=Q.mul(Q.up(nn),Q.ax([0,1,0],F()*TAU)),h=big?.25*sz*IL*2*.5*2*.95:T*.5,c=[x+nn[0]*h,y+nn[1]*h,z+nn[2]*h];
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const dx=X(i)-x,dz=X(j)-z,d=Math.hypot(dx,dz)/R;if(d<1)H[j*N+i]=Math.max(H[j*N+i],y+gx*dx+gz*dz+(big?sz*IL*2*(.40-.12*d):T))}
  const l=lev();f=(l-l0)/(.90-l0);L.push([...c,sz,...q,f,9,big?1:0,R])}
 for(let i=0;i<L.length;i++){const a=L[i];let n=0;for(let j=i+1;j<L.length;j++){const b=L[j],d=Math.hypot(a[0]-b[0],a[2]-b[2]);if(b[1]>a[1]&&d<b[11]*.75){n+=1-.3*d/b[11];if(n>4.2){a[9]=b[8]+.03;break}}}}
 return L})();
const PH=.86,LV=[0,.25,.50,.86],TOW=(()=>{const F=sdr(4021),J=a=>(F()-.5)*2*a,L=[],Y=[0,1,0],X=[1,0,0];for(let k=0;k<4;k++){const y0=k*PH;
  for(let l=0;l<2;l++){const ox=J(.016),oz=J(.016),n=6;for(let s=0;s<n;s++){const A=(s+l*.5+k*.27)/n*TAU+J(.05),S=.600+J(.022),r=.500+J(.014);L.push([1,Math.sin(A)*r+ox,y0+l*.245+IL*S*.5,Math.cos(A)*r+oz,S,...Q.mul(Q.ax(Y,A+J(.09)),Q.mul(Q.ax(X,.07+J(.05)),Q.ax([0,0,1],J(.05)))),.95,(A+TAU)%TAU,y0+LV[l]+s/n*.20])}}
  for(let s=0;s<8;s++){const A=(s+k*.4)/8*TAU+J(.06),e=.34+J(.10),S=.86+J(.05),h=y0+.50+s/8*.26;if((s*5+k*3)%8<2){const r=.505,n=8,z=.80+J(.03);for(let j=0;j<n;j++)L.push([0,Math.sin(A)*r+J(.012),y0+.497+(j+.5)*CT*2*z,Math.cos(A)*r+J(.012),z,...Q.mul(Q.up(V3.nz([J(.02),1,J(.02)])),Q.ax(Y,F()*TAU)),.92,(A+TAU)%TAU,h+j*.012])}
   else L.push([0,Math.sin(A)*.545,y0+.500+CR*S*Math.cos(e)*.98,Math.cos(A)*.545,S,...Q.mul(Q.mul(Q.ax(Y,A+J(.10)),Q.ax(X,PI/2-e)),Q.ax(Y,J(.55))),1,(A+TAU)%TAU,h])}
  for(const y of[.10,.26,.42,.56,.67,.78])L.push([0,J(.03),y0+y,J(.03),1.52,...Q.ax(Y,F()*TAU),.30,-1,y0+y-.06])}
 return L})();
const TFL=TOW.map(p=>!p[0]&&Math.hypot(p[5],p[7])<.06);
const TIPS=[[-1.448739410631815,3.9048345083441616,2.1637647959900335],[1.7704089442139836,3.753332841285438,1.9360622144526523],[1.6513012766292186,3.7316996289840967,-2.042279717875705],[-.2881502604078831,3.928881967337421,-2.5669914177273],[2.0016088102405156,3.7584063796843092,1.6486803808756576],[2.6060269335670276,3.625280118061711,-.10405895671851678],[1.8866223758958713,3.655046067270243,-1.7718662900793931],[-1.8463601933654834,3.6079409232626385,-1.8199129557941183],[-1.6863960719075177,3.8073658294307564,1.8926951917862351],[-2.5103270415568066,3.802595272675613,.342107601089193],[-1.9939280261508332,3.710910609386352,-1.529909902992146],[2.4715492546513547,3.8017762526946073,.3101561356187694],[.3356068184431886,3.72301818026535,2.475010737773161],[-.5732684600294453,4.010244610426637,-2.3738289365794296],[-.005341767788341875,3.7343079659535525,2.463617793808305],[-2.411662390776102,4.029099549301725,-.07225778534838745],[1.2457264876518237,3.7404032607238733,-2.07742773677166],[-1.4981307195692481,3.5915292572599498,-1.9186925721712609],[.017406822275225844,3.899471743255498,-2.375270721258724],[2.3577472075249166,3.6746436514801037,-.4000251446366036],[.8622132464657668,4.954086853701442,-1.9953742681399929],[2.1479526238260473,5.05909876472841,.02906657221952102],[-1.8068284130076693,4.035038865074837,1.4409147820727228],[-2.244336145623217,3.873432061968305,.6310481340908345],[1.343027486948675,3.6488922466373737,1.948912966547254],[1.539214191730602,3.969859517941242,1.7143813597813264],[.6235683218539559,3.780418332229469,2.245339669802466],[-1.6328872319329544,4.93886481654723,1.3814300056576747],[-1.0217585983479411,3.9811073397835415,2.0481362122190747],[.5333566104417935,5.178033001875861,2.0096697340158327],[.22295459867547668,4.014221208566083,2.2524929086517265],[-1.4353193020688848,4.231658307772193,1.7048537428508461],[-1.7921713829695518,4.964270367343583,-1.1161933084442413],[1.9288454254007643,3.8456447996437633,1.229497165107353],[.13148554440903262,5.096062289271824,2.056376161177382],[-1.8083511062580189,4.871353540304543,1.0226997156085886],[1.867400276224835,3.8101273959253694,-1.2471330336273125],[-1.7016439991552987,3.8851444195748948,-1.4336729318155768],[1.2778022980326122,3.99489672308192,-1.7995692619999173],[1.9904312161533926,5.022210800533247,.40503103369102667],[-.3072492498282922,3.617077388414028,2.2256782347606623],[-1.4842946418074259,4.927774916023854,-1.39304240856538],[.43214991036131806,4.972070885726748,-1.968168063569095],[-1.8948473226359517,3.710094540102943,-1.143306470144313],[1.5082063835310409,4.016734719870401,-1.544247898136676],[2.12545164125886,3.7389260507880833,.5787542489070577],[-2.1363467614699188,3.971311971772734,-.32231146344125194],[1.182108595851738,5.1376575609993855,-1.5565668279668472],[.8190817738074914,5.223134063093049,1.7528220603608071],[-1.8316994389762762,4.984670104251679,-.7055539803070334],[1.8931437464254417,5.11930283303872,-.31211120647009144],[-1.2314303785550436,5.012597641150776,1.4927153369904982],[-.4588328373566261,4.160438137924174,-2.007247842958951],[.2830079280964659,3.8575912748181334,-2.087716643029364],[-.8214147553228791,3.815642402185388,-1.9229626184666766],[-2.0134281716804714,4.199788246543042,.2273740709719401],[-1.4683593978624736,5.1445634222450085,1.1376722673800939],[2.021321065836444,3.9404306135128992,-.06012727774680112],[-.07596031164419728,3.9711930125765647,2.003961278344139],[1.7764957207585357,5.2864252893273065,.0961752104684086],[1.9393900487426414,3.7226961418588678,-.5639203573514948],[1.300450421592022,4.048047900434301,1.4712184700673612],[.7631558269854862,3.8626144978045756,1.8347846419537508],[-1.1543758379800821,3.922860623308717,-1.5987633255718436],[-1.910519208550462,4.189396900477203,-.17395411189561627],[-1.5744396082494072,5.215878219824137,-.7562069691207673],[-1.7042567387742087,4.84462455218778,.5801191435926751],[-1.7919998241474284,3.956527227751946,.7155137880977214],[1.6502801155091527,3.91919237881854,-1.0047601031869051],[-1.3300406373782467,4.245469468433908,1.3273350106307733],[.8532444745202818,3.8327321174027165,-1.7423070641638407],[1.6217476753073745,4.936283535893248,.6492100928180847],[1.7154139583278758,3.866598701440414,.8443344507001357],[1.8578139261323616,3.97125398601466,.3119384805215037],[-1.472473962646167,3.9645341011056625,-1.175899608000839],[.5704233859809286,5.4117629510391785,1.5495107885611996],[.06697453607272277,5.018002028534706,-1.7119020969165575],[.6214922500724976,5.307664901334418,-1.5410872075284932],[-1.584117721209364,3.947114353290656,1.005618719064323],[-1.0216404533602597,4.88535186485977,-1.3838941292066935],[-1.66770514348909,5.038270476169839,-.2918829645080735],[-.6755630245652032,4.0167750453204984,1.7277527292400472],[-.17422654369125584,5.044276501800313,1.677637104823141],[.9304396763898647,5.254947424978825,1.3550447819161688]];
const SWAY=`uniform vec4 uTr;   // 时间、摇、鼓点、亮
vec3 sway(vec3 p){float h=clamp(p.y*.155,0.,1.3),t=uTr.x,ph=p.x*.55+p.z*.43+p.y*.2,rr=length(p.xz);h*=h;vec3 o=vec3(sin(t*.83+ph*.5)*.034+sin(t*1.7+ph)*.012,sin(t*1.3+ph*2.)*.012*rr,cos(t*.71+ph*.6)*.030+sin(t*1.9+ph*1.2)*.010)*h;
 o+=vec3(sin(t*27.-rr*.9)*.17,sin(t*39.-rr*2.1+ph)*.045*rr,cos(t*23.-rr*.8)*.14)*h*uTr.y;return o+normalize(vec3(p.x,(p.y-3.4)*.55,p.z)+1e-4)*uTr.z*.11*h*smoothstep(1.5,3.6,p.y);}`;
const FACE=`uniform vec4 uEy,uEz;uniform float uHk;in vec4 aG,aH;
vec4 qm(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
float wrap(float d){return d-6.2831853*floor(d/6.2831853+.5);}
vec4 hq,hw;float hz;
void face(){float T=uTr.x,ph=aH.z,f=1.-min(aG.w,1.),kt=uEy.w;vec2 e=uEy.xz-aD.xz,v=mix(e,uEz.xy*9.,kt);hz=atan(v.x,v.y);float el=mix(atan(uEy.y-aD.y,length(e)),uEz.z,kt),d=wrap(hz-aG.x);
 float h=aG.x+f*(d-(uHk==2.?.28:.10)*sin(d)+aH.x)+(.030*sin(T*.62+ph)+.018*sin(T*1.45+ph*1.7))*step(aG.w,1.5),pt=uHk<.5?el+aH.y:uHk<1.5?aG.y:mix(aG.y,1.12+aH.y,kt);
 float s=(.040*sin(T*1.15+ph)+.022*sin(T*2.1+ph*2.7)+uTr.y*.50*sin(T*31.+ph*5.)+uTr.z*.34*sin(ph*9.))*step(aG.w,1.5);vec3 ax=vec3(cos(h),0.,-sin(h));float t=.5*(s-f*(pt-aG.y)),b=.5*(h-aG.x);
 hw=vec4(ax*sin(s*.5),cos(s*.5));hq=qm(vec4(ax*sin(t),cos(t)),qm(vec4(0.,sin(b),0.,cos(b)),aE));}`;
const VZ=(t,f=0)=>HEAD+ROT+(t===1||t===2?SWAY:'')+`in vec3 aPos;in vec2 aOct,aAtt,aLo;${t===2?'':'in vec4 aD,aE,aF;'}uniform mat4 uVP,uSM;uniform vec3 uBmin,uBsz;${f===2?'':'out vec3 vN;'}${f?'':'out vec3 vL,vM,vW,vS;out vec2 vA;flat out float vMat;flat out vec4 vF,vQ;flat out vec3 vO;'}${t===1?FACE:''}
vec3 oct(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
void main(){vec3 p=uBmin+aPos*uBsz,n=oct((aOct*127.*256.+aLo*127.)/32512.),w;vec4 q=vec4(0.,0.,0.,1.);
 ${['w=aD.xyz+rot(aE,p*aD.w);q=aE;',`face();vec3 pv=aD.xyz+vec3(0.,aG.z,0.);w=pv+sway(pv);if(uHk>2.5){q=hw;w+=rot(hw,vec3(p.x,p.y*aD.w,p.z));}else{q=hq;w+=rot(hq,p*aD.w)-rot(hw,vec3(0.,aG.z,0.));q=qm(hq,vec4(0.,0.,-sin(aH.w*.5),cos(aH.w*.5)));}`,'w=p+sway(p);','vec3 k=vec3(1.-.11*aF.w,1.+.22*aF.w,1.-.11*aF.w);w=aD.xyz+rot(aE,p*k*aD.w);n=normalize(n/k);q=aE;'][t]}
 ${f===2?'':'vN=rot(q,n);'}${f?'':`float a=floor(aAtt.y*255.+.5);vMat=floor(a/32.);vA=vec2(aAtt.x,(a-vMat*32.-16.)/15.);vL=p;vM=n;vW=w;vQ=q;${['vF=aF;vO=aF.w>5.?normalize(vec3(sin(aF.w),.18,cos(aF.w))):vec3(0.,step(.5,aF.w)*step(aF.w,1.5),0.);','{float d=wrap(hz-aF.x),z=aF.x+.6*(d-.28*sin(d))*(1.-min(aG.w,1.)),e=mix(aF.w,1.3,uEy.w);vO=vec3(sin(z)*cos(e),sin(e),cos(z)*cos(e));vF=vec4(0.,aF.yz,step(1.5,aG.w));}','vF=vec4(0.,0.,1.,0.);vO=vec3(0.);','vF=aF;vO=vec3(0.);'][t]}vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;`}gl_Position=uVP*vec4(w,1.);}`;
const FNR=HEAD+`in vec3 vN;out vec4 o;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;o=vec4(n*.5+.5,1.);}`,VTN=HEAD+`in vec3 aP;uniform mat4 uVP;out vec3 vN;void main(){vN=vec3(0.,1.,0.);gl_Position=uVP*vec4(aP,1.);}`;
const FAO=HEAD+`in vec2 u;out vec4 o;uniform highp sampler2D uDp,uNm;uniform mat4 uIV,uVP;uniform vec2 uZ;uniform float uR;
float lz(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
vec3 wp(vec2 q){vec4 p=uIV*vec4(q*2.-1.,textureLod(uDp,q,0.).r*2.-1.,1.);return p.xyz/p.w;}
void main(){float d=textureLod(uDp,u,0.).r;if(d>.99999){o=vec4(1.);return;}vec3 P=wp(u),N=normalize(textureLod(uNm,u,0.).xyz*2.-1.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),oc=0.,ws=0.;
 vec3 T=normalize(abs(N.y)<.9?cross(N,vec3(0.,1.,0.)):cross(N,vec3(1.,0.,0.))),B=cross(N,T);
 for(int i=0;i<12;i++){float f=(float(i)+j)/12.,a=float(i)*2.39996+j*6.2832,z=mix(.92,.12,fract(float(i)*.618+j)),r=uR*(.04+f*f*.96),s=sqrt(1.-z*z);vec3 q=P+N*.018+(T*cos(a)*s+B*sin(a)*s+N*z)*r;vec4 c=uVP*vec4(q,1.);vec2 k=c.xy/c.w*.5+.5;float dz=lz(textureLod(uDp,k,0.).r),df=c.w-dz;
  oc+=step(.012+.004*r,df)*smoothstep(uR*2.6,uR*.7,df);ws+=1.;}
 float v=1.-oc/ws;o=vec4(clamp(v*1.12,0.,1.),0.,0.,1.);}`;
const FAB=HEAD+`in vec2 u;out vec4 o;uniform highp sampler2D uDp;uniform sampler2D uAo;uniform vec2 uZ,uP;float lz(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
void main(){float z=lz(textureLod(uDp,u,0.).r),s=0.,w=0.;for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec2 q=u+(vec2(x,y)+.5)*uP;float g=1./(1.+abs(lz(textureLod(uDp,q,0.).r)-z)*18.);s+=textureLod(uAo,q,0.).r*g;w+=g;}o=vec4(s/w,0.,0.,1.);}`;
const AOF=`uniform sampler2D uAo;uniform vec2 uRes;uniform float uAk;float aof(){return uAk>.002?mix(1.,texture(uAo,gl_FragCoord.xy/uRes).r,uAk):1.;}`;
const GF=`vec3(1.,.690,.262)`,INZ=HEAD+ROT+ENV+SHD+AOF+GLD+`in vec3 vN,vL,vM,vW,vS;in vec2 vA;flat in float vMat;flat in vec4 vF,vQ;flat in vec3 vO;out vec4 o;uniform float uGl,uTd,uRl;uniform sampler2D uCn,uZi,uBd;const vec3 GC=${GF};
float fz(float v,float e){return pow(clamp(1.-v,0.,1.),e);}
vec3 nk(vec3 p){return texture(uNz,p.xy+p.z*vec2(.71,.37)).xyz-.5;}
vec3 nl(vec3 p){return textureLod(uNz,p.xy+p.z*vec2(.71,.37),2.8).xyz-.5;}
float grime(float a,float cc,float cx,float n){return smoothstep(.05,.86,clamp(cc*1.18+1.05*(1.-a)+.55*n-.42*cx-.10,0.,1.));}
vec3 gF0(float d,float cB,float id){return mix(mix(GC*(.95+.05*sin(id*11.)),vec3(.165,.072,.020),d),vec3(1.,.77,.40),cB*cB*.55);}
vec3 lite(vec3 c,float nv,float g,float a){return c+g*(c*.16+vec3(1.,.50,.12)*.62*fz(nv,2.5))+uGl*(c*.24+vec3(1.,.48,.11)*(.16*fz(nv,3.)+.14*fz(a,1.6)));}
vec4 rimT(vec3 N,vec3 V){vec2 od=vW.xz/max(length(vW.xz),.01),hv=normalize(V.xz+1e-4);float k=smoothstep(.12,.50,length(V.xz)),R=length(vW.xz),fr=mix(1.,dot(od,hv)*smoothstep(.3,1.1,R),k),sd=abs(od.x*hv.y-od.y*hv.x)*k;vec3 L=normalize(V+vec3(0.,.85,0.)+vec3(-hv.y,0.,hv.x)*-.55);return vec4(smoothstep(-.62,-.04,fr),max(smoothstep(1.1,2.5,R)*smoothstep(.55,.98,sd),max(smoothstep(.15,-.75,fr)*.9,smoothstep(5.7,6.5,vW.y)*.6*k)),max(dot(N,L),0.),0.);}
void out1(vec3 c,float k){o=vec4(c*uDim*k,hA(vW.y));}
`;
const FCO=h=>INZ+`void main(){gO=vO;vec3 V=normalize(uCam-vW),N=normalize(vN);float id=vF.y,cc=clamp(-vA.y,0.,1.),cx=clamp(vA.y,0.,1.),cB=cx,ao=aof()*vA.x*vF.z;
 vec3 e=texture(uNz,vL.xz*10.5+id*.17).xyz-.5,n0=textureLod(uNz,vL.xz*2.75+id*.31,2.8).xyz-.5;float sd=vM.y>=0.?1.:-1.;
 N=normalize(N-rot(vQ,n0*.24+e*.13-vec3(vL.x,0.,vL.z)*(.35+.25*fract(id*3.7))*smoothstep(.6,.9,abs(vM.y))));float dirt=grime(vA.x*vF.z,cc,cx,e.x);
 if(uRl>.5&&abs(vM.y)>.6){vec4 z=texture(uCn,vec2(vL.x*sd,vL.z)/.26*.24414+vec2(sd>0.?.25:.75,.25));vec2 g=(z.xy*2.-1.)*1.05;N=normalize(N-rot(vQ,vec3(sd*g.x,0.,g.y)));float rec=1.-z.z,pit=smoothstep(.02,.34,z.w-z.z*.5)*rec;dirt=clamp(.50*rec+.50*pit+.30*e.x,0.,1.);cB=z.z*.8;ao*=1.-.35*pit;if(uRl>1.1){float k=smoothstep(.060,.052,max(abs(vL.x),abs(vL.z)));ao*=1.-.94*k;dirt=max(dirt,k);}}
 vec3 F0=gF0(dirt,cB,id),c=gold(N,V,vW,vS,F0,mix(.135-.02*cB,.45,dirt)+e.y*.07,ao,1.5);float nv=max(dot(N,V),0.);
 ${h?`vec4 r=rimT(N,V);c*=mix(vec3(.36,.27,.165),vec3(1.),r.x)*vec3(1.03,.95,.81);c+=F0*.07*r.z*r.z*(.4+.6*ao)*uAmb+vec3(1.,.74,.38)*r.y*(cx*.16+.45*fz(nv,2.6))*.5;c*=1.-1.35*vF.w*(1.-uTd);`:''}out1(keep(lite(c,nv,vF.x,vF.z)),${h?'uTd':'1.'});}`;
const FIN=h=>INZ+`void main(){gO=vO;vec3 V=normalize(uCam-vW),N=normalize(vN);float id=vF.y,cc=clamp(-vA.y,0.,1.),cx=clamp(vA.y,0.,1.),cB=cx,ao=aof()*vA.x*vF.z;
 vec3 e=nk(vL*6.7+id*.17),e2=nk(vL*23.+id*.05),n0=nl(vL*1.76+id*.31);N=normalize(N-rot(vQ,n0*.24+e*.115+e2*.060));float dirt=grime(vA.x*vF.z,cc,cx,e.x);
 {float q=length(vL.xz/vec2(.475,.285))*95.,w=fwidth(q);if(vM.y>.12&&vL.y>-.2)N=normalize(N+rot(vQ,normalize(vec3(vL.x*.36,0.,vL.z)+1e-4))*sin(q)*.055*smoothstep(2.2,.6,w));}
 if(uRl>.5&&abs(vM.z)>.5&&vM.y<.3){float sd=sign(vM.z);vec2 q=vec2(vL.x*sd/.205,-(vL.y+.102)/.076);if(max(abs(q.x),abs(q.y))<1.){vec4 z=texture(uCn,vec2(.25,sd>0.?.6240:.8640)+q*vec2(.232,.1100));float on=smoothstep(1.,.93,abs(q.x))*smoothstep(1.,.90,abs(q.y));vec2 g=(z.xy*2.-1.)*on;N=normalize(N-rot(vQ,vec3(sd*g.x,-g.y,0.)));dirt=clamp(max(dirt,.80*(1.-z.z)*on),0.,1.);cB=mix(cx,z.z*.9,on);}}
 vec3 F0=gF0(dirt,cB,id),c=gold(N,V,vW,vS,F0,mix(.135-.02*cB,.45,dirt)+e2.z*.10+e.y*.05,ao,1.5);float nv=max(dot(N,V),0.);
 ${h?`vec4 r=rimT(N,V);c*=mix(vec3(.36,.27,.165),vec3(1.),r.x)*vec3(1.03,.95,.81);c+=F0*.07*r.z*r.z*(.4+.6*ao)*uAmb+vec3(1.,.74,.38)*r.y*(cx*.16+.45*fz(nv,2.6))*.5;`:''}out1(keep(lite(c,nv,vF.x,vF.z)),${h?'uTd':'1.'});}`;
const FFE=INZ+`void main(){vec3 V=normalize(uCam-vW),N=normalize(vN);float id=vF.y,cc=clamp(-vA.y,0.,1.),cx=clamp(vA.y,0.,1.),R=length(vL),sk=smoothstep(.292,.318,R);vec3 n0=nl(vL*1.3+id),n1=nk(vL*3.1+id),n2=nk(vL*9.7+id);float tip=smoothstep(.42,.98,cx+n1.x*.35);N=normalize(N-rot(vQ,n0*.55*(1.-tip)+n1*mix(.46,.14,tip)+n2*mix(.40,.10,tip)));float rust=smoothstep(.02,.20,n1.y+n2.y*.5+.18*cc)*(1.-tip);
 Sf s;s.N=N;s.alb=mix(vec3(.0250,.0262,.0295),vec3(.044,.023,.013),rust*.45);s.F0=mix(vec3(.050,.054,.062),vec3(.50,.51,.54),max(tip,sk*.55)*.92)*(1.-.6*cc);s.ro=mix(.52,.27,tip)+n2.z*.12;s.ao=aof()*vA.x*vF.z;s.em=vec3(0.);vec3 c=lit(s,vW,vS,1.5);float nv=max(dot(N,V),0.),w=clamp(length(fwidth(vL))*.50,.0052,.0125);
 vec3 ab=abs(vL),g=(ab-.0425)/w;g=exp(-g*g)*smoothstep(vec3(.026),vec3(.046),vec3(min(ab.y,ab.z),min(ab.x,ab.z),min(ab.x,ab.y)));vec2 k=(vec2((ab.x+ab.y+ab.z)*.57735,max(ab.x+ab.y,max(ab.x+ab.z,ab.y+ab.z))*.70711)/max(R,.01)-vec2(.957,.968))/w;k=exp(-k*k);
 float hot=max(smoothstep(.26,.90,cc+.35*(n1.y+n2.y)+.30*(1.-vA.x)),.80*max(max(g.x,max(g.y,g.z)),.42*max(k.x,k.y))*(.62+n1.x*1.3+n0.y*.8))*(1.-sk);
 c+=vec3(.125,.140,.165)*fz(nv,2.2)*s.ao*uAmb*mix(.40,1.25,sk)+vec3(1.,.070,.010)*(.62+.6*vF.x)*(hot*3.1+(.010+.05*fz(nv,3.))*(1.-sk));out1(c,1.);}`;
const FLF=INZ+`float vein(float x,float w){float p=max(fwidth(x),1e-4);return smoothstep(w+p,w-p*.5,abs(x));}
void main(){gO=vO;vec3 V=normalize(uCam-vW),N=normalize(vN);float sg=gl_FrontFacing?1.:-1.,id=vF.y,cx=clamp(vA.y,0.,1.),ao=aof()*vA.x*vF.z;N*=sg;float v=clamp(vL.y,0.,1.),x=vL.x,ax=abs(x),lw=.42*pow(max(sin(3.14159*pow(v,.76)),0.),.60)*1.04,ed=ax/max(lw,.012),t=v*7.5-ax*7.5,fp=fwidth(ed),ft=fwidth(t);
 float sv=vein(fract(t)-.5,.045)*smoothstep(.02,.07,ax)*smoothstep(.95,.75,v),mv=vein(x,.010),rm=smoothstep(.80-fp,.92,ed)*smoothstep(.50,.10,fp),gr=(fract(t)-.5)*smoothstep(.02,.10,ax)*smoothstep(.55,.15,ft);vec3 e=nk(vL*.9+id*.37),e2=nk(vL*4.+id*.11);
 N=normalize(N-sg*rot(vQ,vec3(sign(x)*gr*.16+e.x*.10+x*.95-sign(x)*rm*.55,-gr*.12+e.y*.10+(v-.5)*.20,0.))-e2*.035);float dirt=clamp(1.10*(1.-vA.x)+.22*sv-.2*cx-.5*rm,0.,1.);
 vec3 F0=GC*mix(vec3(.62,.55,.46),vec3(.50,.40,.28),.5+.5*sin(id*7.3))*mix(vec3(1.),vec3(.30,.17,.08),dirt);F0=mix(F0,vec3(1.,.74,.36),max(mv*.45,rm*.80));float ro=mix(.165+.10*abs(e2.x)+.12*dirt+.03*sin(id*3.1),.24,rm);if(sg<0.){F0*=vec3(.42,.33,.22);ro+=.08;}
 vec3 c=gold(N,V,vW,vS,F0,ro,ao,1.5);float lu=dot(c,vec3(.3,.6,.1)),nv=max(dot(N,V),0.);c=mix(c,vec3(1.16,.76,.30)*lu,.35*smoothstep(.42,.02,lu))*mix(.55,1.,smoothstep(.0,.30,lu));c/=1.+max(max(c.r,max(c.g,c.b))-.80,0.)*.42;
 vec4 r=rimT(N,V);c*=mix(vec3(.36,.27,.165),vec3(1.),r.x);rm=smoothstep(.76,.97,ed)*smoothstep(.02,.15,v);c+=F0*(.018+.13*r.z*r.z)*(.35+.65*ao)*uAmb+vec3(1.,.72,.34)*r.y*(.50*rm+.16*smoothstep(.70,1.,v)+.10*fz(nv,2.))*.55;
 c+=(1.-smoothstep(0.,.055,dot(c,vec3(.3,.6,.1))))*vec3(.026,.0140,.0045)*(.55+.45*nv+2.2*rm)*(1.-.5*dirt);out1(keep(lite(c,nv,0.,vF.z)),uTd);}`;
const TRK=[2.3,'(.27-.035*y)*sin(2.05*y)','.11*sin(2.7*y)*(1.-.1*y)'],FWO=INZ+`float TCX(float y){return ${TRK[1]};}float TCZ(float y){return ${TRK[2]};}
void main(){vec3 V=normalize(uCam-vW),N=normalize(vN),c;if(!gl_FrontFacing)N=-N;int m=int(vMat+.5);float cc=clamp(-vA.y,0.,1.),cx=clamp(vA.y,0.,1.),A=aof(),ao=A*vA.x,nv;
 if(m==0){float y=vL.y,r=length(vL.xz),tw=smoothstep(.2,.9,y)*(1.-smoothstep(3.6,5.,y));vec2 q=vL.xz-vec2(TCX(y),TCZ(y))*tw;float an=-y*${TRK[0]}*tw,s=sin(an),k=cos(an);q=mat2(k,s,-s,k)*q;vec3 p=vec3(q.x*2.1,y*.20,q.y*2.1);float ot=smoothstep(.55,1.05,r),at=atan(vL.x,vL.z);
  vec4 a=mix(texture(uNz,vec2(p.x+p.z*.7,p.y)),texture(uNz,vec2(at*1.5,r*.22)),ot),b=mix(texture(uNz,vec2(p.x*2.9-p.z*2.3,p.y*1.7+.3)),texture(uNz,vec2(at*4.3,r*.40+.2)),ot);vec3 e=nk(vL*1.7+3.),e2=nk(vL*.55+1.7);
  vec3 T=normalize(cross(vec3(0.,1.,.02),N)+1e-4);N=normalize(N-T*((a.x-.5)*.30+(b.y-.5)*.20)-e*.10-e2*.10);float h=a.z*.6+b.z*.4,rg=smoothstep(.12,.95,.44+.75*cx-.62*cc-.70*(1.-vA.x)+.28*(h-.5)+.20*e2.x);
  float gv=mix(texture(uNz,vec2(p.x+p.z*.7,p.y)*.40+.13).y,texture(uNz,vec2(at*.60+.13,r*.085)).y,ot)-.5,g1=abs(gv),g2=abs(a.x-.5),w1=fwidth(gv),w2=fwidth(a.x),k1=smoothstep(.034,.008,w1),k2=smoothstep(.026,.006,w2);
  {float t=clamp(g1/.055,0.,1.),dh=6.*t*(1.-t)/.055*.0150*k1*sign(gv);vec3 dx=dFdx(vW),dy=dFdy(vW),r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 gr=sign(dt)*dh*(dFdx(gv)*r1+dFdy(gv)*r2)/max(abs(dt),1e-9);gr*=min(1.,.70/max(length(gr),1e-4));N=normalize(N-gr);}
  float ln=max((1.-smoothstep(.004,.026+w1,g1))*k1,(1.-smoothstep(.004,.026+w2,g2))*k2*.45),lip=smoothstep(.026,.050,g1)*smoothstep(.120,.060,g1)*k1;rg=clamp(rg+.25*lip,0.,1.);
  vec3 F0=mix(vec3(.205,.112,.041),vec3(.90,.600,.225),rg);F0=mix(F0,vec3(.026,.0125,.0052),smoothstep(.12,.80,cc*1.15+(1.-vA.x)-.30*cx+.30*(.5-h)));float ro=mix(mix(.50,.29,rg)+e.x*.10,.19,lip*.7);F0=mix(F0,vec3(.020,.0095,.0040),ln*.85);ao*=mix(.62,1.,smoothstep(.25,.75,h+.35*cx))*(1.-.45*ln);
  c=gold(N,V,vW,vS,F0,ro,ao,1.5);nv=max(dot(N,V),0.);float cr=smoothstep(3.0,3.8,vW.y)*smoothstep(.25,.7,length(vW.xz)),w=max(dot(N,normalize(V+vec3(0.,.9,0.))),0.);c+=cr*(F0*(.07+.30*w*w)*(.45+.55*ao)*uAmb+vec3(1.,.66,.27)*.34*fz(nv,2.0)*smoothstep(-.5,.4,N.y));}
 else if(m==2){Sf s;s.N=N;s.alb=vec3(.0060,.0042,.0034);s.F0=vec3(.045);s.ro=.30;s.ao=ao;s.em=vec3(0.);c=lit(s,vW,vS,1.5);nv=1.;}
 else if(m==6){nv=max(dot(N,V),0.);vec3 H=normalize(V+uKey);c=vec3(1.,.40,.042)*(.75+2.3*pow(nv,2.2))*mix(.35,1.,vA.x)+env(reflect(-V,N),.02)*.10+uKeyC*ggx(max(dot(N,H),0.),.12)*.010;}
 else{vec3 e=nk(vL*4.6),e2=nk(vL*16.),n0=nl(vL*1.21);N=normalize(N-n0*.225-e*.115-e2*.060);float d=grime(vA.x,cc,cx,e.x);vec3 F0=gF0(d,cx,0.);float ro=mix(.135-.02*cx,.45,d)+e2.z*.10+e.y*.05;if(m==7){F0=mix(vec3(1.,.86,.60),vec3(.40,.24,.11),d);ro=.20+.2*d;}
  c=gold(N,V,vW,vS,F0,ro,ao,1.5);nv=max(dot(N,V),0.);if(m==7)c+=vec3(.30,.24,.16)*.35*ao;}
 out1(keep(lite(c,nv,0.,vA.x)),uTd);}`;
const FBO=INZ+`void main(){vec3 V=normalize(uCam-vW),N=normalize(vN),c;if(!gl_FrontFacing)N=-N;float R=length(vL.xz),y=vL.y,tn=atan(vL.x,vL.z)/6.2831853,cc=clamp(-vA.y,0.,1.),cx=clamp(vA.y,0.,1.),ba=vA.x,ao=aof()*ba,en=0.,out0=dot(vM.xz,vL.xz);vec3 rd=vec3(vL.x,0.,vL.z)/max(R,1e-4),Tw=rot(vQ,vec3(rd.z,0.,-rd.x)),Bw=-cross(N,Tw);
 int ci=int(vF.x+.5);vec3 al=ci==0?vec3(.0040,.150,.066):ci==1?vec3(.0060,.036,.330):ci==2?vec3(.130,.0135,.270):vec3(.62,.575,.475),gc=al/max(max(al.r,max(al.g,al.b)),.02);
 if(vMat<2.){vec3 e=nk(vL*3.36),e2=nk(vL*11.7),n0=nl(vL*.88);N=normalize(N-rot(vQ,n0*.126+e*.115+e2*.060));float cB=cx,dirt=grime(ba,cc,cx,e.x);
  if(R>.93&&y>.820&&y<.894&&out0>0.){float v=(.894-y)/.074,k=smoothstep(0.,.06,v)*smoothstep(1.,.94,v);vec4 z=texture(uBd,vec2(tn*9.,v*.2344));vec2 g=(z.xy*2.-1.)*k*.95;N=normalize(N-Tw*g.x+rot(vQ,vec3(0.,1.,0.))*g.y);dirt=mix(dirt,clamp(1.-smoothstep(.30,.62,z.z),0.,.96),k);cB=mix(cx,z.z*.9,k);}
  if(R<.803&&(out0<0.||y<.20)&&y<.94){gO=rot(vQ,normalize(vec3(-rd.x*.3,1.,-rd.z*.3)));float x=fract(tn*24.)-.5,w=smoothstep(.405,.47,R)*smoothstep(.915,.86,y);vec2 s=vec2(x*1.05*w,0.);dirt=max(dirt*.5,.70*smoothstep(.36,.50,abs(x))*w);for(int i=0;i<2;i++){float d=(R-(i==0?.352:.392))/.0125;s.y+=-2.*d*exp(-d*d)*.42;}
   if(R<.345){vec2 k=vL.xz/.325;vec4 z=texture(uZi,vec2(.625,.25)+clamp(k,-1.,1.)*vec2(.125,.25)*.98);float on=smoothstep(1.,.95,length(k));vec2 g=(z.xy*2.-1.)*on*1.05;s+=vec2(g.x*rd.z-g.y*rd.x,g.x*rd.x+g.y*rd.z);dirt=max(dirt,on*(1.-z.z)*.8);}N=normalize(N-Tw*s.x-Bw*s.y);}
  c=gold(N,V,vW,vS,gF0(dirt,cB,0.),mix(.135-.02*cB,.45,dirt)+e2.z*.10+e.y*.05,ao,1.5);}
 else{vec3 e=nk(vL*4.),Ne=normalize(N-rot(vQ,e*.06));float gw=0.;en=1.;
  if(y<.70){float x=(fract(tn*2.+.5)-.5)*.5*5.686;if(abs(x)<.300){vec4 z=texture(uZi,vec2(.75+x/.300*.2400,.75+(.512-y)/.0800*.2300));if(abs(y-.512)<.078){gw=smoothstep(.34,.62,z.z);vec2 g=(z.xy*2.-1.)*.95;Ne=normalize(Ne-Tw*g.x-Bw*g.y);}al*=1.05;}}
  else{vec4 z=texture(uBd,vec2(tn*6.,.859375+(R-.898)/.104*.25));gw=smoothstep(.34,.62,z.z);vec2 g=(z.xy*2.-1.)*.80;Ne=normalize(Ne-Tw*g.x-Bw*g.y);al*=mix(.55,1.25,smoothstep(.05,.55,z.w));}
  al*=mix(.66,1.40,smoothstep(-.6,.5,vA.y+e.x*.5+.5*(ba-.6)));float nv=max(dot(Ne,V),.03),nl=max(dot(Ne,uKey),0.),sh=shadow(vS,.0022,1.5),fr=.045+.95*fz(nv,5.);vec3 Rv=reflect(-V,Ne),H=normalize(V+uKey);
  c=al*(vec3(.62,.56,.50)*uAmb+dif(vW,Ne)*2.+uKeyC*nl*sh*.42)*ao+fr*env(Rv,.03)*mix(ao,1.,.3)+uKeyC*nl*sh*ggx(max(dot(Ne,H),0.),.16)*.012;if(gw>.003)c=mix(c,gold(Ne,V,vW,vS,GC,.16,ao,1.5),gw);}
 if(vF.z>.003){float v=abs(texture(uNz,vec2(tn*3.,y*.8+R*.5)).w-.5),k=smoothstep(.017,.003,v)*vF.z;c*=mix(1.,.45,vF.z*smoothstep(.35,.75,texture(uNz,vec2(tn*6.,y*1.1+R*.9)).w));c=mix(c,vec3(.9,.16,.03)*vF.z,k*.55);}
 float lip=step(.79,R)*step(.915,y)*step(y,.945);c+=mix(vec3(1.,.62,.22),gc,en)*vF.y*(.040+(.60-.18*en)*lip+.30*fz(dot(N,V),3.));out1(keep(c),1.);}`;
const VT=HEAD+`in vec3 aP;uniform mat4 uVP,uSM;out vec3 vW,vS;void main(){vW=aP;vec4 s=uSM*vec4(aP,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(aP,1.);}`;
const FT=HEAD+ENV+SHD+AOF+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRef,uBd;uniform float uRk,uUp,uLt;uniform vec2 uSd;uniform vec4 uGd,uLn,uBw[4];
vec2 vein(vec2 p,float k){vec4 a=texture(uNz,p*.31+k);vec2 q=p+(a.xy-.5)*1.05+(texture(uNz,p*1.3-k).xy-.5)*.16;return vec2(abs(texture(uNz,q*.43+k*1.7).w-.5),smoothstep(.42,.64,texture(uNz,p*.47+k*.7+.31).w));}
float vl(vec2 v,float w){return smoothstep(w,w*.12,v.x)*v.y;}
void main(){vec3 V=normalize(uCam-vW),N=vec3(0.,1.,0.);float R=length(vW.xz);vec2 p=vW.xz*.075;vec4 n1=texture(uNz,p*1.7),n2=texture(uNz,p*9.);N=normalize(N+vec3((n1.x-.5)*.006+(n2.x-.5)*.004,0.,(n1.y-.5)*.006+(n2.y-.5)*.004));
 float fade=smoothstep(26.,9.,R),v0,v1,v2=vl(vein(p*2.1+.4,.57),.0100)*.7,v3=vl(vein(p*1.3+.9,.31),.010);{vec2 v=vein(p,.13);v0=vl(v,.040);v1=vl(v,.0125);}float A=aof();if(uLt>0.){float k=1.-.55*smoothstep(1.15,.30,R);for(int i=0;i<4;i++)if(uBw[i].z>0.)k*=1.-uBw[i].w*smoothstep(1.02,.50,length(vW.xz-uBw[i].xy)/uBw[i].z);A*=mix(1.,k,uLt);}
 vec3 alb=vec3(.0050,.0043,.0042)*(.6+.9*n1.w)+vec3(.0125,.0060,.0022)*v0*(.4+.9*n2.w)+vec3(.030,.024,.019)*v3;float vg=min(max(v1*(.30+1.1*n2.x),v2*.65),1.);vec3 F0=vec3(.040)+vec3(.80,.52,.19)*vg;float ro=.070+.05*(n1.z-.5)+.09*v1;
 float px=max(fwidth(R),1e-4),an=atan(vW.x,vW.z)/6.2831853,l1=smoothstep(px,-px,abs(R-3.02)-.020),l2=smoothstep(px,-px,abs(R-2.66)-.020),mt=max(l1,l2);
 if(R>2.60&&R<3.08){vec2 k=vec2(an*6.,(2.965-R)/.25*.2344);vec2 dx=dFdx(vW.xz),dy=dFdy(vW.xz);float f=1./(6.2831853*R)*6.;vec4 z=textureLod(uBd,k,log2(max(length(dx),length(dy))*f*1024.+1.));float b=smoothstep(px,-px,abs(R-2.84)-.125);mt=max(mt,b*smoothstep(.30,.62,z.z));}
 else if(R<2.62){vec2 bd=vec2((fract(an*72.)-.5)*6.2831853*2.545/72.,R-2.545);mt=max(mt,smoothstep(px,-px,length(bd)-.026));float n=16.,x0=abs(fract(an*n)-.5)*2.,x1=1.-x0,k=3.14159*R/n,t0=(R-1.18)/1.12,t1=(R-1.18)/1.30,w0=t0>0.&&t0<1.?(.58+.44*smoothstep(0.,.42,t0))*pow(1.-pow(t0,2.4),.9):-1.,w1=t1>0.&&t1<1.?(.58+.44*smoothstep(0.,.42,t1))*pow(1.-pow(t1,2.4),.9):-1.;
  float d0=(w0-x0)*k,d1=(w1-x1)*k,in0=step(0.,d0);if(w0>=0.){mt=max(mt,smoothstep(.0085+px,.0085-px,abs(d0)));mt=max(mt,smoothstep(.0045+px,.0045-px,abs(d0-.050))*step(.10,t0)*.8);}if(w1>=0.)mt=max(mt,smoothstep(.0065+px,.0065-px,abs(d1))*(1.-in0)*.85);mt=max(mt,smoothstep(px,-px,abs(R-1.18)-.012));}
 if(uLn.x>.5&&uLn.w>.003){bool q4=uLn.x>3.&&(vW.z>0.?uSd.x:uSd.y)>.5;float az=abs(vW.z),ax=abs(vW.x),e=max(fwidth(vW.z),1e-4),x0=q4?.42:0.,x1=q4?2.*uLn.z-.36:uLn.z,on=uLn.x<1.5?step(0.,vW.z):1.,d=abs(abs(az-uLn.y)-.050),lw=max(.0088,e),l=clamp((lw-d)/e+.5,0.,1.)*step(x0,ax)*step(ax,x1)*on;vec2 q=vec2(q4?min(abs(ax-x0),abs(ax-x1)):abs(ax-x1),abs(az-uLn.y));float k=q.x+q.y-.105,m=clamp((max(.013,e*1.2)-abs(k))/e+.5,0.,1.)*on;l=k<0.?0.:l;if(q4)l=max(l,clamp((lw-ax)/e+.5,0.,1.)*step(3.35,az)*step(az,uLn.y+1.2));mt=max(mt,max(l,m)*uLn.w);}
 alb=mix(alb,vec3(.004,.002,.0005),mt);F0=mix(F0,vec3(1.,.70,.29)*.9,mt);ro=mix(ro,.24+.1*(n2.z-.5),mt);
 float nv=max(dot(N,V),.03),nl=uKey.y,sh=shadow(vS,.0012,2.4);vec3 H=normalize(V+uKey),Rv=reflect(-V,N);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
 vec3 E=vec3(0.);float gm=max(mt,vg*mix(.21,.15,uUp));if(gm>.002)E=mix(env(Rv,ro*.7)*.85,vec3(1.,.83,.56)*(.96+.20*(n1.w-.5)),uUp)*gm;if(uRk>0.){vec2 k0=gl_FragCoord.xy/uRes+N.xz*vec2(.7,-.7),tx=1./vec2(textureSize(uRef,0));float a0=textureLod(uRef,k0,1.).a,h=a0>.5?-2.*log(max(a0*2.-1.,.02)):2.,lv=clamp(-.4+h*.62,0.,2.6)+1.2*mt;vec2 w=tx*(1.+1.7*lv);vec4 r=textureLod(uRef,k0,lv)*.28;for(int i=0;i<6;i++){float g=float(i)*1.0472+.4;r+=textureLod(uRef,k0+vec2(cos(g),sin(g))*w,lv)*.12;}r*=uRk;float cv=smoothstep(.04,.50,r.a);E=mix(E+r.rgb*1.5,r.rgb*(.55+.45*exp(-h*.22)),cv);}
 float pool=exp(-R*R*.020);vec3 c=F*E*mix(A,1.,.35)+alb*(vec3(.30,.25,.20)*uAmb*(.35+pool)+dif(vW,N)*1.8)*A;c+=uKeyC*nl*sh*(alb*.42+vec3(.0017,.0012,.0008)*pool+F*ggx(max(dot(N,H),0.),max(ro,.10))*.25*(1.-uUp))*mix(A,1.,.5);
 c+=uGd.rgb*uGd.w*(mt*.85*smoothstep(4.2,2.9,R)+.030*exp(-abs(R-2.84)*1.6));
 o=vec4(mix(vec3(.0060,.0028,.0016),c,fade)*uDim,1.);}`;
const VRG=HEAD+`in vec2 aP;in vec4 aD,aF;uniform mat4 uVP;out vec2 u;flat out vec4 k;void main(){float S=aD.w>2.5?2.1:aD.w>1.5?2.5:2.2;u=(aP*2.-1.)*S;k=vec4(aD.w,aF.x,aF.y,aD.z);vec2 p=aD.xy+u*aD.z;gl_Position=uVP*vec4(p.x,.012,p.y,1.);}`;
const FRG=HEAD+`in vec2 u;flat in vec4 k;out vec4 o;uniform float uT,uDim;float ln(float d,float w){float e=max(fwidth(d),1e-4);return smoothstep(w+e,w-e,abs(d));}
void main(){float r=length(u),t=clamp(k.y,0.,1.),a=k.z*smoothstep(0.,.18,t);vec3 c=vec3(0.);float al=0.;
 if(k.x>2.5){float q=mix(1.85,1.10,t*t*(3.-2.*t)),m=ln(r-q,.070),e=max(fwidth(r),1e-4);vec2 d=abs(vec2(u.x+u.y,u.x-u.y))*.70711;float x=max(step(d.x,.80)*smoothstep(.105+e,.105-e,d.y),step(d.y,.80)*smoothstep(.105+e,.105-e,d.x));m=max(m,x);float s=smoothstep(1.16,1.04,r)*.62;c=vec3(.95,.040,.020)*m*(.62+.60*t);al=max(m,s);c+=vec3(.085,.0035,.002)*s;}
 else if(k.x>1.5){float q=mix(2.1,1.02,t),m=ln(r-q,.022)+ln(r-q-.07,.008)*.6,w=atan(u.x,u.y);float tk=smoothstep(.08,.0,abs(fract(w/6.2832*36.+uT*.3)-.5)-.16)*ln(r-1.13,.030)*.45;float ry=.75+.25*sin(w*9.+uT*.9)*sin(w*5.-uT*.6);c=vec3(1.,.66,.25)*(m*.80*(.4+.6*t)+tk*(.3+.7*t)+exp(-r*r*1.25)*ry*(.10+.34*t*t));c*=smoothstep(2.45,2.05,r);}
 else{float q=mix(1.95,1.02,t*(2.-t)),e=t*t,m=ln(r-q,.016+.016*e)*(.16+.74*e);c=vec3(1.,.64,.23)*(m+exp(-r*r*2.6)*t*t*t*t*.16);}
 o=vec4(c*a*uDim,al*a);}`;
const FBG0=HEAD+NOI+`in vec2 u;out vec4 o;void main(){vec2 p=(u-vec2(.5,.25))*vec2(1.2,.6);vec3 c=mix(vec3(.0070,.0034,.0020),vec3(.0016,.0011,.0013),smoothstep(-.02,.40,p.y));c+=vec3(.021,.0080,.0026)*exp(-dot(p*vec2(2.2,4.6),p*vec2(2.2,4.6))*3.2);c*=smoothstep(-.18,.02,p.y+.03)*.8+.2;
 for(int i=0;i<84;i++){float f=float(i),a=h11(f*1.7+3.),b=h11(f*2.9+11.),g=h11(f*4.3+5.),t=h11(f*7.1+2.);vec2 q=vec2((a-.5)*1.25,.004+.30*b*b+.05*g);float r=mix(.007,.032,g*g),d=length(p-q);float k=smoothstep(r,r-max(r*.16,.0016),d)*(.55+.45*smoothstep(r*.45,r*.95,d));vec3 l=t<.66?vec3(1.,.56,.18):t<.86?vec3(1.,.82,.55):vec3(1.,.47,.14);c+=l*k*mix(.05,.36,pow(h11(f*9.7),1.6))*smoothstep(.62,.30,abs(q.x));}
 for(int i=0;i<46;i++){float f=float(i),a=h11(f*3.3+1.),b=h11(f*5.1+7.),g=h11(f*2.3+9.);vec2 q=vec2((a-.5)*1.2,.010+.055*b*b);float r=mix(.004,.013,g*g),d=length(p-q);float k=smoothstep(r,r-max(r*.2,.0016),d)*(.6+.4*smoothstep(r*.4,r*.95,d));c+=mix(vec3(1.,.60,.22),vec3(1.,.84,.58),step(.7,g))*k*mix(.08,.42,pow(h11(f*6.1),1.4));}
 for(int i=0;i<4;i++){float x=(i<2?-1.:1.)*(.235+.205*float(i&1)),w=.040+.010*float(i&1),e=abs(p.x-x);float m=smoothstep(w,w-.006,e)*smoothstep(-.02,.15,p.y);c=mix(c,vec3(.0055,.0030,.0020)+vec3(.052,.022,.008)*pow(max(1.-e/w,0.),.5)*exp(-max(p.y,0.)*3.6)*(.5+.5*smoothstep(-w,w,(x<0.?1.:-1.)*(p.x-x))),m*.93);}
 o=vec4(c,1.);}`;
const FBG=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uBg;uniform mat4 uIV;uniform vec3 uCam;uniform vec2 uRg;uniform float uK,uT;void main(){vec4 p=uIV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam);d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));vec3 c=texture(uBg,vec2(q.x/1.2+.5,q.y/.6+.25)).rgb;
 float b=exp(-pow(q.x/(.10+.10*max(.5-q.y,0.)),2.))*smoothstep(-.02,.45,q.y);c+=vec3(.060,.040,.022)*b*(.8+.2*vn(vec2(q.x*30.,q.y*7.-uT*.12)));o=vec4(c*uK,0.);}`;
const inv4=m=>{const o=new Float32Array(16),a=m,b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]],d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
 o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o};
const IT=[],BW=Array.from({length:4},(_,i)=>({on:false,p:[0,0],y:0,r:1,a:0,sq:0,tl:[0,0],c:i,f:0,g:0,h:0,br:0})),RG=[],TR={on:true,sh:0,bt:0,gl:0,dm:1};
const KR=k=>[CR,IL,IL*BIG,IK][k],KY=k=>[CT,IL*.5,IL*.5*BIG,IK*.93][k];
let LN=[0,5.6,3,1],LNk=0;function lanes(m=0,z=LN[1],x=LN[2],k=1){if(m)LN=[m,z,x,k];else LN[3]=0}
const KEYD=V3.nz([-.50,.78,.46]),KEYT=V3.nz([-.46,.82,-.34]);
const MD={},MAXI=320;
const mkA=n=>({a:new Float32Array(n*12),n:0,m:n});// 这一格要画的清单。看在画面上多大，分几种：c 铜钱 g 元宝 f 铁球；n 近看、f 平常、m 中、s 小。金塔自己三张：cp 平放的 ct 靠着的 gt 元宝，tq 一圈一圈代替的
const AR={cn:mkA(500),cf:mkA(1000),cm:mkA(1600),cs:mkA(1600),gn:mkA(300),gf:mkA(600),gs:mkA(900),fe:mkA(MAXI),fs:mkA(MAXI),cp:mkA(1500),ct:mkA(500),gt:mkA(800),tq:mkA(240),bw:mkA(4),rg:mkA(128)};
const LOD={cn:['coi','com'],cf:['cob','com~'],cm:['com','com~'],cs:['com~','com~'],gn:['ing','igm~'],gf:['igm','igm~'],gs:['igm~','igm~'],fe:['bal','bal~'],fs:['bal~','bal~']};
const FB={coi:'cob',cob:'com',com:'com~',ing:'igm',igm:'igm~',bal:'bal~',bwl:'bwm',bwm:'bwl~',trk:'trk~',lng:'lng~',brn:'brn~',lef:'lef~'},mz=n=>{while(!MD[n])n=FB[n];return n};
const put=(A,x,y,z,s,q,a,b,c,d)=>{if(A.n>=A.m)return;const o=A.n++*12,F=A.a;F[o]=x;F[o+1]=y;F[o+2]=z;F[o+3]=s;F[o+4]=q[0];F[o+5]=q[1];F[o+6]=q[2];F[o+7]=q[3];F[o+8]=a;F[o+9]=b;F[o+10]=c;F[o+11]=d};
const RL={'com~':1.25,cob:1,com:1,igm:1,'igm~':1},upM=(f,l,n,t='')=>{const m=f.H[l].find(q=>q.name===n),b=gl.createBuffer(),e=gl.createBuffer(),k=n+t;gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(f.b,f.D0+m.vo,m.nv*12),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(f.b,f.D0+m.io,m.ni*2),gl.STATIC_DRAW);MD[k]={b,e,n:m.ni,lo:m.bmin,sz:m.bmax.map((x,i)=>x-m.bmin[i]),r:RL[k]||0}};
function table(){const M=new Mesh(),R0=[.0001,1,2.4,4,5.2,7,10,15,22,30];let p=null;for(const r of R0){const g=[];for(let k=0;k<=72;k++){const a=k/72*TAU;g.push(M.vt([Math.sin(a)*r,0,Math.cos(a)*r],[0,1,0]))}if(p)for(let k=0;k<72;k++)M.q(p[k],p[k+1],g[k],g[k+1]);p=g}return M.up()}
function hung(f,nm,kd,wr){const L=[];for(const q of f.H.inst)if(nm.includes(q.name)){const v=new DataView(f.b,f.D0+q.o,q.n*16);for(let i=0;i<q.n;i++){const o=i*16,p=[0,1,2].map(c=>q.bmin[c]+v.getUint16(o+2*c,true)/65535*(q.bmax[c]-q.bmin[c])),s=v.getUint8(o+6)/255*q.smax,h=[0,1,2,3].map(c=>v.getInt8(o+8+c)),l=Math.hypot(...h),t=h.map(x=>x/l),n=Q.rot(t,kd?[0,0,1]:[0,1,0]),len=v.getUint8(o+14)/255,va=v.getUint8(o+15),j=i*.618%1,u=i*.7549%1,g=(i&1?1:-1);
  const yw=kd>1?(j-.5)*.76:g*mix(.105,.210,j),pt=kd>1?.30*Math.sin(i*2.4):va===2?mix(.21,.29,u):u<.76?mix(.09,.27,u/.76):-mix(.03,.14,(u-.76)/.24);
  const r=[...p,s,...t,v.getInt8(o+12)/127*PI,i*.618%7,v.getUint8(o+7)/255,v.getInt8(o+13)/127*PI/2,Math.atan2(n[0],n[2]),Math.asin(clamp(n[1],-1,1)),len?len+(kd?.20:.26)*s:kd>1||va===2?0:(kd?.20:.26)*s,va===9?2:kd>1&&va===2?1:0,yw,pt,i*2.39%TAU,kd?0:g>0?.31:-.23];L.push(r);if(len)wr.push([...p,len+.012,...r.slice(4)])}}
 return hbuf(L)}
const hbuf=L=>{const a=new Float32Array(L.length*20);L.sort((x,y)=>y[1]-x[1]).forEach((r,i)=>a.set(r,i*20));return{b:buf(a,gl.STATIC_DRAW),n:L.length}};
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,4,24],tgt:[0,3.6,0],fov:.42,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,dim:1,exp:1.10,fade:1,bl:.09,rad:0,rc:[.5,.5],ca:0,vig:.46,sat:1.06,ray:0,rayP:[0,4,0],rayC:[1,.72,.30],wv:[0,0,0,0],dg:0,vp:null,
 rg:0,bk:1,gd:[1,.60,.20,0],ref:1,ext:9};
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const buf=(a,u)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,u);return b};
const A3=[[3,0],[4,16],[5,32]],A5=[...A3,[6,48],[8,64]];
const inst=(m,b,st,at)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,m.b);for(const[l,n,t,o]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.BYTE,6],[2,2,gl.UNSIGNED_BYTE,8],[7,2,gl.BYTE,10]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,12,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.e);if(b)gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null);return v};
const VA=(m,k)=>G.v[m+'/'+k]||(G.v[m+'/'+k]=k==='_'?inst(MD[m],null,0,[]):HU[k]?inst(MD[m],HU[k].b,80,A5):inst(MD[m],AR[k].b,48,A3)),HU={};
const progA=(v,f)=>{const o={p:gl.createProgram(),u:{},s:[v,f]};o.h=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((t,i)=>{const h=gl.createShader(t);gl.shaderSource(h,o.s[i]);gl.compileShader(h);gl.attachShader(o.p,h);return h});[['aP',0],['aPos',0],['aOct',1],['aAtt',2],['aD',3],['aE',4],['aF',5],['aG',6],['aLo',7],['aH',8]].forEach(([n,i])=>gl.bindAttribLocation(o.p,i,n));gl.linkProgram(o.p);return o};
async function progW(L,on){const x=gl.getExtension('KHR_parallel_shader_compile');let k=0;for(const o of L){if(x)while(!gl.isContextLost()&&!gl.getProgramParameter(o.p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,6));
  if(!gl.getProgramParameter(o.p,gl.LINK_STATUS)&&!gl.isContextLost()){for(const[i,h]of o.h.entries())if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)){const l=gl.getShaderInfoLog(h)||'',n=+(l.match(/0:(\d+)/)||[])[1]||0;throw new Error(l+' » '+(o.s[i].split('\n')[n-1]||''))}throw new Error(gl.getProgramInfoLog(o.p))}
  for(let i=0,n=gl.getProgramParameter(o.p,gl.ACTIVE_UNIFORMS);i<n;i++){const q=gl.getActiveUniform(o.p,i).name;o.u[q.replace('[0]','')]=gl.getUniformLocation(o.p,q)}for(const h of o.h)gl.deleteShader(h);o.h=o.s=null;on&&on(++k/L.length)}}
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); let pc=0;const pg=[0,0],tell=()=>on&&on(.03+.47*(pg[0]*.25+pg[1]*.75)+.40*pc),im=img('./wen-v1.webp'),D=['jin','shu'].map((n,i)=>getZ('./'+n+'-v1',k=>{pg[i]=k;tell()}));for(const d of D)d.catch(()=>0);const L=[],P=(v,f)=>{const o=progA(v,shFix(f));L.push(o);return o};im.catch(()=>0);
 G.pcn=P(VZ(0),FCO(0));G.pig=P(VZ(0),FIN(0));G.pfe=P(VZ(0),FFE);G.pbw=P(VZ(3),FBO);G.pct=P(VZ(1),FCO(1));G.pit=P(VZ(1),FIN(1));G.plf=P(VZ(1),FLF);G.pwd=P(VZ(2),FWO);G.pt=P(VT,FT);
 G.si=P(VZ(0,2),FS0);G.st1=P(VZ(1,2),FS0);G.sw=P(VZ(2,2),FS0);G.sb=P(VZ(3,2),FS0);G.ni=P(VZ(0,1),FNR);G.nt=P(VZ(1,1),FNR);G.nw=P(VZ(2,1),FNR);G.nb=P(VZ(3,1),FNR);
 G.pr=P(VQ,FBG);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.ptn=P(VTN,FNR);G.pao=P(VQ,FAO);G.pab=P(VQ,FAB);G.prg=P(VRG,FRG);const frl=P(VQ,FRL),fn=P(VQ,FN),fev=P(VQ,FEV),fbg=P(VQ,FBG0);gl.flush();
 await new Promise(r=>setTimeout(r,0));MD.table=table();await progW(L,k=>{pc=k;tell()});
 const zi=await im;G.zi=relief(zi,1024,512,1.5,gl.CLAMP_TO_EDGE,frl);G.bd=relief(bandCv(),1024,512,1.4,gl.REPEAT,frl);G.cn=relief(coinCv(zi),512,512,1.2,gl.CLAMP_TO_EDGE,frl);on&&on(.92);
 const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t);gl.viewport(0,0,512,512);gl.useProgram(fn.p);quad();gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(fev.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(fev.u.uF,(2**i-1)*.02);quad()}gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 {const t=tex2(2048,1024,G.f16?gl.RGBA16F:gl.RGBA8,gl.RGBA,G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE),fb=fboT(t);gl.viewport(0,0,2048,1024);gl.useProgram(fbg.p);quad();gl.deleteFramebuffer(fb);G.bg=t}
 for(const o of[frl,fn,fev,fbg])gl.deleteProgram(o.p);
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 for(const k in AR)AR[k].b=buf(AR[k].a.byteLength,gl.DYNAMIC_DRAW);G.v={};
 const F=[];for(const d of D)F.push(await d);for(const f of F)for(const m of f.H.lite)upM(f,'lite',m.name,FB[m.name]?'~':'');for(const n of['cob','com','igm'])upM(F[0],'full',n);upM(F[1],'full','lef');
 {const w=[],f=F[1];HU.hc=hung(f,['com'],0,w);HU.hi=hung(f,['igm'],1,w);HU.hl=hung(f,['lef','lei'],2,w);HU.hw=hbuf(w)} const U=(f,...n)=>()=>{for(const k of n)upM(f,'full',k)},fin=laterZ([[F[1]],U(F[1],'lng'),U(F[1],'trk','brn')],[[F[0]],U(F[0],'bwl'),U(F[0],'bwm','coi'),U(F[0],'bal','ing')]);
 const Q0=()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);buf(new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);return v},I4=(b,st,at)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)};
 G.rv=Q0();I4(AR.rg.b,48,[[3,0],[5,32]]);G.pv=Q0();G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);I4(G.pvb,64,[[3,0],[4,16],[5,32],[6,48]]);await fin();on&&on(1);G.ok=true;return true}
function coinCv(im){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,512,512);x.scale(.5,.5);[[193,50,0,0],[193,343,1,0],[343,192,0,1],[53,192,1,1]].forEach(([u,v,a,b])=>x.drawImage(im,u,v,127,127,22+a*236,532+b*246,232,214));x.drawImage(im,0,0,im.width/2,im.height,0,0,512,512);x.translate(768,256);x.strokeStyle='#fff';x.lineCap=x.lineJoin='round';x.lineWidth=31;x.beginPath();x.arc(0,0,231,0,TAU);x.stroke();x.lineWidth=17;x.strokeRect(-67,-67,134,134);
 for(let i=0;i<4;i++){x.save();x.rotate(i*PI/2);x.translate(0,-146);x.lineWidth=15;x.beginPath();x.moveTo(-88,46);x.quadraticCurveTo(-60,12,-34,20);for(let k=0;k<=40;k++){const g=k/40,a=PI*.86+g*7.4,r=46*(1-g)+6;x.lineTo(6+r*Math.cos(a),4+r*.86*Math.sin(a))}x.stroke();x.beginPath();x.moveTo(20,50);x.quadraticCurveTo(62,56,88,24);x.stroke();x.restore()}return c}
function aoRT(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.ao&&G.ao.w===w&&G.ao.h===h)return G.ao;if(G.ao){for(const t of[G.ao.n,G.ao.d,G.ao.a,G.ao.b])gl.deleteTexture(t);for(const f of[G.ao.f,G.ao.fa,G.ao.fb])gl.deleteFramebuffer(f)}
 const n=tex2(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),f=fboT(n),d=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,d);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,w,h);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);
 const a=tex2(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),fa=fboT(a),b=tex2(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),fb=fboT(b);return G.ao={w,h,n,f,d,a,fa,b,fb}}
const HP=BW.map(()=>({f:0,h:0,l:-1,s:9})),CAP=(()=>{const F=sdr(5150),L=[];for(let i=0;i<9;i++){const g=i>6,a=i*2.4,r=i===8?.06:g?.33:.44;L.push([Math.sin(a)*r,g?.17:.03+F()*.05,Math.cos(a)*r,g?.62:.90,Q.mul(Q.ax(V3.nz([F()-.5,.001,F()-.5]),g?.22:.16+F()*.2),Q.ax([0,1,0],F()*TAU)),g?1:0])}return L})();let lastT=0;
let LQ=0;const LQMIN=.65,TWO=[0,0];
function fill(){const e=V.eye,pk=cv.height*.5/Math.tan(V.fov/2),dt=clamp(V.t-lastT,0,.1);lastT=V.t;for(const k in AR)AR[k].n=0;const on=G.lite||G.scale<=LQMIN;LQ=dt<=0?+on:clamp(LQ+(on?dt:-dt)/.7);const z=1+.9*LQ;HP.px=HP.tp=0;LNk=dt<=0?LN[3]:LNk+(LN[3]-LNk)*(1-Math.exp(-dt*9));
 if(-V.f[1]>.9){TWO[0]=TWO[1]=0;for(const b of BW)if(b.on)TWO[b.p[1]>0?0:1]++}
 const px=(x,y,z,r)=>2*r*pk/Math.max(.3,(x-e[0])*V.f[0]+(y-e[1])*V.f[1]+(z-e[2])*V.f[2]),coin=(x,y,zz,s,q,g,id,ao,o)=>{const p=px(x,y,zz,CR*s);put(p>100*z?AR.cn:p>54*z?AR.cf:p>40*z?AR.cm:AR.cs,x,y,zz,s,q,g,id,ao,o||0)},ing=(x,y,zz,s,q,g,id,ao,o)=>{const p=px(x,y,zz,IL*s);put(p>120*z?AR.gn:p>48*z?AR.gf:AR.gs,x,y,zz,s,q,g,id,ao,o||0)};
 for(let i=0;i<IT.length;i++){const o=IT[i],a=o.a==null?1:o.a;if(a<=.004)continue;const p=o.p,s=(o.s==null?1:o.s)*(a<1?Math.sqrt(a):1),g=o.g||0;if(o.k===0)coin(p[0],p[1],p[2],s,o.q,g,o.id??i,1);else if(o.k===3)put(px(p[0],p[1],p[2],IK*s)>80*z?AR.fe:AR.fs,p[0],p[1],p[2],s,o.q,g,(o.id??i)*.37,1,0);else ing(p[0],p[1],p[2],s*(o.k===2?BIG:1),o.q,g,o.id??i,1,o.k===2?2:0)}
 BW.forEach((b,i)=>{const H=HP[i];const T=b.f+.03;if(!b.on){H.f=T;return}H.f=Math.abs(T-H.f)>.3||dt<=0?T:H.f+(T-H.f)*(1-Math.exp(-dt*13));
  const tl=b.tl||[0,0],l=Math.hypot(tl[0],tl[1]),qt=l>1e-5?Q.ax([tl[1]/l,0,-tl[0]/l],l):[0,0,0,1],qb=Q.mul(qt,Q.ax([0,1,0],(b.a||0)+(b.yw||0))),sq=b.sq||0,ky=(1+.22*sq)*b.r,kx=(1-.11*sq)*b.r,x0=b.p[0],y0=b.y||0,z0=b.p[1],qr=Q.mul(qb,Q.ax([0,1,0],i*1.7));
  put(AR.bw,x0,y0,z0,b.r,qb,b.c,b.g||0,b.br||0,sq);HP.px=Math.max(HP.px,px(x0,y0+.6,z0,b.r)/z);
  const f=H.f;for(let j=0;j<PILE.length;j++){const c=PILE[j];if(c[8]>b.f)break;if(c[9]<b.f||(b.h>.6&&(b.f-c[8]>.24||c[0]*c[0]+c[2]*c[2]<.20)))continue;const t=clamp((f-c[8])/.026),n=1-t,w=Q.rot(qr,[c[0]*kx,(c[1]+n*n*.16)*ky,c[2]*kx]),q=Q.mul(qr,[c[4],c[5],c[6],c[7]]),s=c[3]*b.r*(.7+.3*t),ao=clamp(1-(b.f-c[8])*2.2,.42,1);(c[10]?ing:coin)(x0+w[0],y0+w[1],z0+w[2],s,q,b.g*.5||0,j+i*31,ao,1)}
  const h=b.h||0;if(h>.002){const R=b.r,B0=.52*R,hh=h/R+.38,kk=Math.floor(hh/PH),rm=hh-kk*PH;let e=9;for(const v of LV)if(Math.abs(v-rm)<Math.abs(e-rm))e=v;e+=kk*PH;const go=e+.36;H.s=dt<=0?9:h===H.l?H.s+dt:0;H.l=h;H.h=dt<=0||go<H.h?go:H.h<.01?hh:Math.min(go,H.h+dt*Math.max(1.6,(go-H.h)*9));
   const ry=i*1.3+.4,c=Math.cos(ry),s=Math.sin(ry),S2=Math.sin(ry/2),C2=Math.cos(ry/2),ca=Math.atan2(V.eye[0]-x0,V.eye[2]-z0),lo=V.f[1]>-.7,g=b.g||0;
   for(let k=0,m=Math.min(28,Math.ceil(e/PH/4)*4);k<m;k+=4)for(let j=0;j<TOW.length;j++){const p=TOW[j],y=p[11]+k*PH;if(y>=e-.004||H.h<=y)continue;const A=p[10]+ry;if(lo&&p[10]>=0&&Math.cos(A-ca)<-.34)continue;const n=1-clamp((H.h-y)/.34),q=[C2*p[5]+S2*p[7],C2*p[6]+S2*p[8],C2*p[7]-S2*p[5],C2*p[8]-S2*p[6]];
    put(p[0]?AR.gt:TFL[j]?AR.cp:AR.ct,x0+(c*p[1]+s*p[3])*R,y0+B0+(p[2]+k*PH+n*n*.55)*R,z0+(c*p[3]-s*p[1])*R,p[4]*R,q,g,j*.37+k+i*31,p[9],p[10]<0?1:A%TAU+TAU)}
   HP.tp=Math.max(HP.tp,px(x0,y0+B0+e*.4*R,z0,CR*R)/z);for(let k=0;k<e/PH;k++)for(const v of[0,.25,.50,.61]){const y=v+k*PH;if(y<e-.02&&H.h>y){const w=(ry+((v===.25?.5:v>.3?.3:0)+k*.27)/6*TAU)/2;put(AR.tq,x0,y0+B0+y*R,z0,R,[0,Math.sin(w),0,Math.cos(w)],g,k*1.7+v*9,v>.3?.62:.95,0)}}
   CAP.forEach((p,j)=>{const t=clamp((H.s-.12-j*.05)/.22);if(t<=0)return;const n=1-t,w=Q.rot(Q.ax([0,1,0],i*1.3),[p[0]*R,(p[1]+n*n*.6)*R,p[2]*R]);(p[5]?ing:coin)(x0+w[0],y0+B0+e*R+w[1],z0+w[2],p[3]*R,p[4],g,i*9+j,1,0)})}else{H.h=0;H.l=-1}});
 for(const r of RG){const a=r.a==null?1:r.a;if(a>.004)put(AR.rg,r.x,r.z,r.r,r.k,[0,0,0,0],r.t,a,0,0)}
 for(const k in AR){const A=AR[k];if(A.n){gl.bindBuffer(gl.ARRAY_BUFFER,A.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,A.a,0,A.n*12)}}}
const ST={dc:0,tri:0},px0=(e,H)=>2*CR*.8*H*.5/Math.tan(V.fov/2)/Math.max(1,Math.hypot(e[0],e[1]-4.6,e[2])-2);
function draw(){resize();fill();const W=cv.width,Hh=cv.height,cr=Math.cos(V.rg),sr=Math.sin(V.rg),ce=CM.k||[0,0],kt=ss(.55,1.25,ce[0]),up=ss(.72,.96,-V.f[1]),k0=V3.nz(V3.mix(KEYD,KEYT,up)),key=[k0[0]*cr+k0[2]*sr,k0[1],-k0[0]*sr+k0[2]*cr],kc=[3.10*V.key,2.62*V.key,1.98*V.key],dist=Math.hypot(...V3.sub(V.eye,V.tgt)),zn=clamp(dist-V.ext-4,.4,2),zf=dist+46;
 let bx=3.6,bz=3.6;for(const b of BW)if(b.on){bx=Math.max(bx,Math.abs(b.p[0])+1.7);bz=Math.max(bz,Math.abs(b.p[1])+1.7)}const LM=M4.look(V3.add([0,2.5,0],key,34),[0,2.5,0]);let mx=0,my=0;for(const x of[-bx,bx])for(const y of[0,7.2])for(const z of[-bz,bz]){const q=M4.pt(LM,[x,y,z]);mx=Math.max(mx,Math.abs(q[0]));my=Math.max(my,Math.abs(q[1]))}
 const SM=M4.mul(orthoXY(Math.min(mx,13),Math.min(my,13),16,52),LM);
 const pr=M4.persp(V.fov,W/Hh,zn,zf);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;const vpm=M4.mul(vp,M4.S(1,-1,1)),em=[V.eye[0],-V.eye[1],V.eye[2]],iv=inv4(vp);
 const lp=[],lc=[];for(const l of LA){lp.push(...l.p,l.i>.005?l.r:0);lc.push(l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i)}const LP=new Float32Array(lp),LC=new Float32Array(lc),hq=LQ<1&&!G.noao;ST.dc=ST.tri=0;
 const com=(p,v,cam,ak=0)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uTr&&gl.uniform4f(u.uTr,V.t%900,calm.matches?0:TR.sh,calm.matches?0:TR.bt,TR.gl);u.uGl&&gl.uniform1f(u.uGl,0);u.uRg&&gl.uniform2f(u.uRg,cr,sr);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uBd&&bindT(p,'uBd',8,G.bd);u.uCn&&bindT(p,'uCn',9,G.cn);u.uTd&&gl.uniform1f(u.uTd,TR.dm);if(u.uEy){gl.uniform4f(u.uEy,...V.eye,kt);gl.uniform4f(u.uEz,Math.sin(ce[1]),Math.cos(ce[1]),ce[0],0)}u.uEv&&bindT(p,'uEv',4,G.ev);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);if(u.uAo){bindT(p,'uAo',5,ak?G.ao.b:G.nz);gl.uniform1f(u.uAk,ak)}u.uRes&&gl.uniform2f(u.uRes,W,Hh);return u};
 const A=AR,dz=(u,m,k,n)=>{if(n<=0)return;const o=MD[m=mz(m)];gl.uniform3fv(u.uBmin,o.lo);gl.uniform3fv(u.uBsz,o.sz);u.uRl&&gl.uniform1f(u.uRl,o.r);gl.bindVertexArray(VA(m,k));gl.drawElementsInstanced(gl.TRIANGLES,o.n,gl.UNSIGNED_SHORT,0,n);ST.dc++;ST.tri+=o.n/3*n;},one=m=>{gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0);ST.dc++;ST.tri+=m.n/3};
 const tp=px0(V.eye,Hh),li=LQ>0,tk=tp>mix(54,100,LQ)?'cob':tp>mix(34,70,LQ)?'com':'com~',flatv=up>.9;
 const th=HP.tp,tw=A.gt.n>0,TM=[th>76&&!li?'com':'com~',th>76&&!li?'cob':th>(li?60:36)?'com':'com~',th>50&&!li?'igm':'igm~'];
 const all=(P,vp,cam,ak,lv)=>{const S=lv<2?1:0,ring=tw&&li&&(lv===0||lv===1),bits=tw&&!ring,nc=A.cn.n+A.cf.n+A.cm.n+A.cs.n+(bits?1:0),ng=A.gn.n+A.gf.n+A.gs.n+(tw?1:0),cull=on=>on&&lv?gl.enable(gl.CULL_FACE):gl.disable(gl.CULL_FACE);let u,pp=null;const gv=(m,k)=>dz(u,m,k,A[k].n),L=(...a)=>{for(const k of a)gv(LOD[k][S],k)},use=p=>{if(p!==pp)u=com(pp=p,vp,cam,ak)};
  if(A.bw.n){use(P.bw);gv(lv>1&&HP.px>300&&!flatv?'bwl':lv&&HP.px>(S?240:110)?'bwm':'bwl~','bw')}cull(1);
  if(nc){use(P.cn);L('cn','cf','cm','cs');if(bits){gv(S?'com~':TM[0],'cp');gv(S?'com~':TM[1],'ct')}}
  if(ng){use(P.ig);L('gn','gf','gs');if(bits)gv(S?'igm~':TM[2],'gt');if(ring)gv(lv?'rng':'rnk','tq')}
  if(A.fe.n+A.fs.n){use(P.fe);L('fe','fs')}
  if(TR.on&&!(lv===1&&up>.5)){const h=(p,h,m,k)=>{use(p);u.uGl&&gl.uniform1f(u.uGl,TR.gl);gl.uniform1f(u.uHk,h);dz(u,m,k,HU[k].n)},t=lv===1||!lv||flatv?'~':'';h(P.ct,0,S?'com~':tk,'hc');h(P.ct,3,'str','hw');h(P.it,1,S||tp<mix(34,70,LQ)?'igm~':'igm','hi');cull(0);h(P.lf,2,S||li?'lef~':'lef','hl');cull(1);use(P.wd);u.uGl&&gl.uniform1f(u.uGl,TR.gl);for(const m of['trk','lng','brn'])dz(u,m+t,'_',1)}cull(0)};
 const PM={bw:G.pbw,cn:G.pcn,ig:G.pig,fe:G.pfe,wd:G.pwd,ct:G.pct,it:G.pit,lf:G.plf},PS={bw:G.sb,cn:G.si,ig:G.si,fe:G.si,wd:G.sw,ct:G.st1,it:G.st1,lf:G.st1},PN={bw:G.nb,cn:G.ni,ig:G.ni,fe:G.ni,wd:G.nw,ct:G.nt,it:G.nt,lf:G.nt};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.4,2);all(PS,SM,null,0,0);gl.disable(gl.POLYGON_OFFSET_FILL)}
 if(hq){const a=aoRT(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,a.f);gl.viewport(0,0,a.w,a.h);gl.clearColor(.5,1,.5,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);all(PN,vp,null,0,-1);com(G.ptn,vp);one(MD.table);gl.disable(gl.DEPTH_TEST);  gl.bindFramebuffer(gl.FRAMEBUFFER,a.fa);let u=com(G.pao,vp);bindT(G.pao,'uDp',6,a.d);bindT(G.pao,'uNm',7,a.n);gl.uniformMatrix4fv(u.uIV,false,iv);gl.uniform2f(u.uZ,zn,zf);gl.uniform1f(u.uR,V.aor??.62);quad();
  gl.bindFramebuffer(gl.FRAMEBUFFER,a.fb);gl.useProgram(G.pab.p);u=G.pab.u;bindT(G.pab,'uDp',6,a.d);bindT(G.pab,'uAo',5,a.a);gl.uniform2f(u.uZ,zn,zf);gl.uniform2f(u.uP,1/a.w,1/a.h);quad();gl.enable(gl.DEPTH_TEST)}
 let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const flat=()=>{gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);if(A.rg.n){com(G.prg,vp);gl.bindVertexArray(G.rv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,A.rg.n);ST.dc++}if(pn){const u=com(G.pp,vp);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);ST.dc++}gl.depthMask(true);gl.disable(gl.BLEND)};
 const back=(m,e)=>{gl.depthRange(1,1);const u=com(G.pr,vp,e);gl.uniformMatrix4fv(u.uIV,false,m);bindT(G.pr,'uBg',3,G.bg);gl.uniform1f(u.uK,V.bk*V.dim);quad();gl.depthRange(0,1)};
 const rk=V.ref&&!G.noref?1-ss(.45,.90,up):0;if(rk>0){const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.frontFace(gl.CW);all(PM,vpm,em,0,1);gl.frontFace(gl.CCW);if(up<.5)back(inv4(vpm),em);gl.bindTexture(gl.TEXTURE_2D,r.t);gl.generateMipmap(gl.TEXTURE_2D)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 all(PM,vp,V.eye,hq?1-LQ:0,2);
 {const u=com(G.pt,vp,V.eye,hq?1-LQ:0);gl.uniform1f(u.uLt,LQ);gl.uniform2f(u.uSd,+(TWO[0]>1),+(TWO[1]>1));if(li){const q=new Float32Array(16);BW.forEach((b,i)=>{if(b.on)q.set([b.p[0],b.p[1],b.r,.75*Math.exp(-(b.y||0)*2.5)],i*4)});gl.uniform4fv(u.uBw,q)}bindT(G.pt,'uRef',3,rk?G.rf.t:G.nz);gl.uniform1f(u.uRk,rk);gl.uniform1f(u.uUp,up);gl.uniform4f(u.uGd,...V.gd);gl.uniform4f(u.uLn,LN[0],LN[1],LN[2],LNk);one(MD.table)}
 if(up<.98)back(iv,V.eye);
 flat();
 resolveBloom(.95,.88); gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,V.gr??.012);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform1f(c.uDg,V.dg);gl.uniform4f(c.uCr,0,0,0,0);quad();gl.activeTexture(gl.TEXTURE0);}
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
class SSnd{
  /* 最重的那一下离叫它多少秒（量出来的，check.mjs sync）。喇叭自己慢多少看 lag()。weigh 是跟着走的，写 0。bigfly 是冲到顶的那一刻 */
  static HIT={groove:.032,count:.032,hold:.01,coin:.011,ingot:.011,bigfly:2.2,big:.011,bigmiss:.011,miss:.011,iron:.011,ironmiss:.011,combo:.041,storm:.011,gong:.006,drop:.246,weigh:0,thud:.011,lose:.011,win:.56,record:.56,ui:.01,no:.01,swish:.075,flip:.077,pick:.01,step:.02};
  /* 每样东西放多大 */
  static G={amb:.026,qu:.66,dg:.72,ling:.34,bi:.6,bj:.7,yb:.7,fl:.54,jb:.65,bm:.85,mi:.16,mk:.46,tie:.7,tm:.56,combo:.2,yu:.56,gq:.86,za:.72,weigh:.38,thud:.84,pb:.9,win:.56,rec:.54,ui:.42,no:.62,swish:.175,flip:.275,pick:.65,step:.57};
  /* 三十秒的四段：[从第几秒, 一格几秒, 几格, 一拍几格]。跟设计.md 那张表一样 */
  static SEC=[[0,.25,32,2],[8,.625/3,48,2],[18,.1875,32,2],[24,.09375,64,4]];
  /* 五声音阶：第 m 个音几赫兹，从 698 往上三个八度 */
  static F(m){return 698.456*Math.pow(2,[0,2,4,7,9][m%5]/12+(m/5|0))}
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={bi:[30,.46],bj:[15,.3],yb:[15,.95],dg:[5,.9],mi:[5,.55],tie:[2,1.4],qiang:[4,1.7],dun:[3,.62],gu:[3,1.2],zg:[4,.5],fang:[4,.24],zhu:[4,.14],ke:[4,.14],fan:[3,.34]};
  static SR={wu:16000,qu:32000,yb:32000,dg:32000,mi:32000,tie:32000,tm:32000,gq:32000,yu:32000,fl:32000,jb:32000,bm:32000,za:32000,dao:32000,gun:24000,pb:32000,dun:32000,luo:32000,suo:24000,gu:32000,cha:32000,zl:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.gr=this.wg=null;this.ct=-9;this.cs={t:-9,a:[]};this.cv=[];this.wn=0;this.qt=false;this.qs=0;
    this.q=['ke','fang','dg','ir','bi','qu','yb','mi','tie','gq','ling','tm','bj','yu','fl','jb','bm','za','dao','gun','dun','mu','fan','zhu','silk','wu','pb','zg','gu','cha','zh','zl','zhen','luo','suo'].map(k=>({k}));this.nq=this.q.length;if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),300)}
  /* 有空就先算一点。载入后自己开始，这里不开声音。最要紧的十样先赶快算（一次三四毫秒），鼓已经在打就一次只算两毫秒 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();let a=t0,mx=0;if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}
    else while(this.q.length&&a-t0+mx<(this.gr?2:3.5)){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;if(this.c)break}}this.warm()},this.gr?14:this.q.length>this.nq-10?5:11)}
  /* 还没算好：排到最前面，这一次先不出声，也不卡画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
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
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this.o.ctx?this._ir():setTimeout(()=>this._ir(),90);this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下，c 接到金子的声音（大事来了就让一让），y 慢慢的，g 那三十秒的鼓；P 是左到右五条线，轻便的声音公用 */
  static BK='dwhecyg';
  _bus(){const c=this.c,b={n:0};for(const k of SSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.c.connect(b.h);b.y.connect(b.d);b.g.connect(this.hm);const w=c.createGain();w.gain.value=.1;b.c.connect(w);w.connect(b.w);
    b.P=[-.75,-.38,0,.38,.75].map(x=>{const n=c.createStereoPanner?c.createStereoPanner():c.createGain();if(n.pan)n.pan.value=x;n.connect(b.c);return n});b.ns=[...b.P,w,...[...SSnd.BK].map(k=>b[k])];return this.b=b}
  /* 让一让：n 降到 a，h 秒后回来 */
  _dk(n,a,h,q=.09,at=.004){const g=this.b[n].gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,at);g.setTargetAtTime(1,t+h,q)}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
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
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;const c0=this.c;if(c0&&c0.state!=='closed'){if(!this.hid&&c0.state!=='running')c0.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);return}
    try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=new X({latencyHint:'interactive'});this._init(c);
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
      c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}
      if(this.want)this.amb(true)}catch(e){this.c=null}}
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x&&d>=v.x)return;v.x=d;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1e-9;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  /* 滤波器：128 个取样才重算一次，省电 */
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  /* 放一段：g 多大、r 快慢、w 回音、p 左右、f 低通、i 第几个版本、o 跳过几秒、D=[几秒后, 多快] 按住 */
  play(k,o={}){if(!this._rd(k))return SSnd.NV;const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  /* 一直转的一段：g 从 0 慢慢开到 */
  _loop(k,to,S,o=0,ns=[]){const c=this.c,t=this.t,s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,o);const v=this._go([s],[s,g,...ns],1e9,k);v.f=g;v.s=s;v.S=S;return v}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _p(x){x=+x||0;return x<-1?-1:x>1?1:x}
  _r(a,b){return a+Math.random()*(b-a)}
  /* ---------- 房间：一层低低的空气、一层更慢的 ---------- */
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('wu')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},150);return}if(!this.as)this.as=[[1,1],[.79,.75]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('wu');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
  /* 把某一类还在响的收掉 */
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  /* 大事要来：正在静也放行 */
  _big(){this.qt=false;if(!this.live())return false;if(this.cl)this._gate(.12);this._wake(1);return true}
  /* 轻便的一声（铜钱、元宝用）：只有两个零件，左右走公用的五条线。i 第几个版本 */
  _q(k,t,g,r,p,i,S){if(!this._rd(k))return SSnd.NV;const c=this.c,s=c.createBufferSource(),f=c.createGain(),L=SSnd.SL[k],n=i==null?this._nx(k,L[0]):i;s.buffer=this.buf(k);s.playbackRate.value=r;f.gain.value=g;s.connect(f);f.connect(this.b.P[Math.round((p+1)*2)]);s.start(t,n*L[1],L[1]-.001);const v=this._go([s],[s,f],t+L[1]/r,k);v.f=f;v.g=g;v.t=t;v.S=S;return v}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* ---------- 三十秒的锣鼓：整首先算成一段，一口气放，所以每一下都准到取样，画面卡了鼓也不会乱 ---------- */
  groove(){if(!this._big()||this._gap('gv',.2))return;this.stopg(.02);this._off('w',.1);this.gr={w:performance.now(),T:0,v:null,n:0};this._gv()}
  /* 装鼓。没算好就等着，算好了从该到的地方接上；声音关掉再开也一样 */
  _gv(){const g=this.gr;if(!g)return;const live=!this.o.ctx,o=live?(performance.now()-g.w)/1e3:0;if(o>30){this.gr=null;return}if(!this.live()||!this._rd('qu')){if(live&&g.n++<300)setTimeout(()=>{if(this.gr===g&&!g.v)this._gv()},100);return}
    const k=o>.03,t=k?this.c.currentTime+.015:this._hf();g.T=t-o;g.v=this.play('qu',{t,o:k?o:0,g:SSnd.G.qu,to:this.b.g});g.v.S='g';if(k){const f=g.v.f.gain;f.setValueAtTime(0,t);f.setTargetAtTime(1,t,.05)}else g.T=t}
  /* 现在听到第几秒。a=1：现在叫一个声音，会落在第几秒。没有声音、没有鼓就回 null */
  at(a){const g=this.gr,c=this.c;if(!g||!g.v||g.v.x||!this.live())return null;if(this.o.ctx||a)return c.currentTime+(this.o.ctx?0:.004)-g.T;const n=performance.now()/1e3;let s=c.currentTime-this.lag();
    try{const q=c.getOutputTimestamp&&c.getOutputTimestamp();if(q&&q.performanceTime>0&&q.contextTime>0){const z=q.contextTime+n-q.performanceTime/1e3;if(Math.abs(z-s)<.25)s=z}}catch(e){}
    s-=g.T+.006;const e=s-(n+g.o);if(g.o==null||Math.abs(e)>.07)g.o=s-n;else g.o+=e*.08;return n+g.o}
  /* 换画面：鼓、金暴雨、大元宝的风马上收掉；还在唱的 win 慢一点收 */
  stopg(d=.045){this.gr=null;this.wn++;for(const s of'gs')this._off(s,d);this._off('w',.4)}
  /* 快到鼓点了就等到鼓点才响（最多等 .045 秒），跟鼓叠成一下 */
  _sn(t){const g=this.gr;if(!g||!g.v||g.v.x)return t;const s=t-g.T;let a=null;for(const q of SSnd.SEC)if(s>=q[0]-.05)a=q;if(!a||s>30)return t;const n=Math.ceil((s-a[0])/a[1]-1e-4),e=a[0]+Math.max(0,n)*a[1]-s;return e>0&&e<Math.min(.045,a[1]*.36)?t+e:t}
  /* 跟上一下刚好隔半秒。画面一格一格叫，会差十几毫秒，所以先排在 .025 秒以后，再对准 */
  _hf(){const n=this.c.currentTime,e=this.ct+.5-n;return this.ct=this.o.ctx?n:e>.002&&e<.07?n+e:n+.025}
  /* ---------- 三、二、一：大鼓一下比一下重，「一」后面带两下小的，滚进第一拍 ---------- */
  count(k=1){if(!this._big()||this._gap('co',.1))return;k=k|0;k=k<1?1:k>3?3:k;this._off('w',.15);const t=this._hf(),G=SSnd.G.dg,h=this.b.h;this.play('dg',{t,i:3-k,g:G*[1,.8,.64][k-1],to:h,w:.08}).S='k';if(k<2)for(const[d,g,i]of[[.25,.42,3],[.375,.56,4]])this.play('dg',{t:t+d,i,g:G*g,to:h,p:i>3?.2:-.2,w:.05}).S='k'}
  /* 有人按住自己的盆：小铜铃，一个比一个高 */
  hold(k=0,p=0){if(!this._big()||this._gap('ho'+(k&7),.03))return;k=this._k((k|0)/7)*7;this.play('ling',{g:SSnd.G.ling*(1-.03*k),r:Math.pow(2,[0,2,5,7,9,12,14,17][k|0]/12),p:this._p(p)*.7,to:this.b.h,w:.1})}
  /* ---------- 接到：一枚铜钱一个音。同一格里几个人一起接到：每个小一点，错开两三毫秒，不会糊、不会破。同时最多十二个，多了收掉快没声的 ---------- */
  coin(m=0,p=0,x=1){if(this._ok())this._c(+x>1?'bj':'bi',m,p,+x>1?SSnd.G.bj:SSnd.G.bi)}
  /* 接到元宝：「咚锵」 */
  ingot(m=0,p=0,x=1){if(this._ok())this._c('yb',m,p,SSnd.G.yb*(+x>1?.86:1))}
  /* 声部快满了：小声的就不放了 */
  _fu(n=19){return this.V.size>=n}
  _c(k,m,p,g){if(!this._rd(k))return;m=Math.round(+m||0);m=m<0?0:m>14?14:m;p=this._p(p);const t=this._sn(this.t),S=this.cs,n0=this.c.currentTime;if(Math.abs(t-S.t)>.004){S.t=t;S.a=[]}const n=S.a.length;if(n>7&&(n>11||S.a.some(w=>w.m===m)))return;
    const V=this.cv=this.cv.filter(v=>!v.x&&v.end>n0);if(V.length>11){let j=0,q=9;V.forEach((v,i)=>{const h=v.g*Math.exp((v.t-t)/.12);if(v.t<n0&&h<q){q=h;j=i}});V[j].stop(.012);V.splice(j,1)}
    const v=this._q(k,t+[0,.0026,.0052,.008,.0104,.013,.0155,.018][n&7],g,Math.pow(2,[0,4,-4,7,-7,3,-3,6][n&7]/1200),p*.98,k==='bi'?m*2+((n+(this.ck=(this.ck||0)+(n?0:1)))&1):m,'c');if(v.x&&!v.f)return;v.m=m;V.push(v);S.a.push(v);const z=Math.pow(S.a.length,k==='yb'?-.3:-.34);if(S.a.length>1)for(const w of S.a)w.f.gain.value=w.g*z}
  /* ---------- 大元宝要来了：风往上冲，锣越滚越响，2.2 秒刚好到顶 ---------- */
  bigfly(){if(!this._big()||this._gap('bf',.5))return;this.play('fl',{g:SSnd.G.fl,to:this.b.h,w:.12}).S='s'}
  /* ---------- 接到大元宝：全场最爽的一下。鼓先让开 ---------- */
  big(p=0){if(!this._big()||this._gap('bg',.3))return;const t=this.t,b=this.b;this._dk('g',.3,.34,.22);this._dk('c',.4,.2,.15);b.e.gain.cancelScheduledValues(t);b.e.gain.setValueAtTime(1,t);this.play('jb',{t:this._sn(t)+.006,g:SSnd.G.jb,p:this._p(p)*.35,to:b.e,w:.12}).S='s'}
  /* 没人接到：砸在桌上，石头裂一下 */
  bigmiss(p=0){if(!this._big()||this._gap('bg',.3))return;this._dk('g',.5,.16,.15);this.play('bm',{t:this._sn(this.t),g:SSnd.G.bm,p:this._p(p)*.5,to:this.b.h,w:.12}).S='s'}
  /* 没接到：铜钱在石头上「叮铃铃」，元宝「咚」。小小声。碰到桌子才叫，所以不等鼓点 */
  miss(k=0,p=0){if(!this._ok()||this._fu()||this._gap('mi'+(k?1:0),.012))return;const G=SSnd.G;this._q('mi',this.t,k?G.mk:G.mi,this._r(.94,1.06),this._p(p)*.95,k?3+(Math.random()*2|0):Math.random()*3|0,'m')}
  /* ---------- 铁球砸进盆里：「哐！！」，盆晃来晃去「啷啷啷」，金子洒一桌 ---------- */
  iron(p=0){if(!this._big()||this._gap('ir',.03))return;this._dk('g',.55,.12,.12);this.play('tie',{t:this._sn(this.t),g:SSnd.G.tie,r:this._r(.96,1.05),p:this._p(p)*.7,to:this.b.h,w:.1}).S='m'}
  ironmiss(p=0){if(!this._ok()||this._fu()||this._gap('im',.012))return;this.play('tm',{t:this.t,g:SSnd.G.tm,r:this._r(.94,1.06),p:this._p(p)*.8,to:this.b.h,w:.06}).S='m'}
  /* 连接十枚（k=0）、二十枚（k=1）…：很短一串往上的亮音，越后面越高 */
  combo(k=0,p=0){if(!this._ok()||this._fu(17)||this._gap('cb',.05))return;const n=Math.min(6,Math.max(0,Math.round(+k||0))+1),t=this._sn(this.t)+.03;for(let i=0;i<3+(n>2);i++)this._q('bj',t+i*.047,SSnd.G.combo*(.7+.12*i)*(1+.05*n),1,this._p(p)*.8,Math.min(14,4+n+i*2),'m')}
  /* ---------- 金暴雨：大锣一声，满天的金子，六秒里越来越满，一直到 gong()。叫晚了就从该到的地方接，编钟才会在拍子上 ---------- */
  storm(){if(!this._big()||this._gap('sm',1))return;const g=this.gr,t=this._sn(this.t),e=g&&g.v?t-g.T-24:0,o=e>.001&&e<5?e:0,v=this.play('yu',{t,o,g:SSnd.G.yu,to:this.b.h,w:.06});v.S='s';if(o&&v.f){v.f.gain.setValueAtTime(0,t);v.f.gain.setTargetAtTime(1,t,.0015)}}
  /* ---------- 三十秒到：大锣一声，马上用手按住；其他的全部停 ---------- */
  gong(){if(!this._big()||this._gap('gg',.3))return;const t=this.t,r=this.rg.gain,a=this.ag.gain,A=this.as?SSnd.G.amb:0;this.gr=this.wg=null;this.wn++;for(const v of[...this.V])v.stop(.03);for(const p of[r,a])p.cancelScheduledValues(t);r.setTargetAtTime(.05,t,.03);r.setTargetAtTime(1,t+1,.1);a.setTargetAtTime(A*.3,t,.03);a.setTargetAtTime(A,t+2,.6);
    const b=this.b;b.e.gain.cancelScheduledValues(t);b.e.gain.setValueAtTime(1,t);this.play('gq',{t,g:SSnd.G.gq,to:b.e,w:.06}).S='G'}
  /* ---------- 停在半空的金子一起砸下来 ---------- */
  drop(){if(!this._big()||this._gap('dr',.3))return;const t=this.t,b=this.b,r=this.rg.gain;this._off('G',.02);r.cancelScheduledValues(t);r.setTargetAtTime(1,t,.004);b.e.gain.cancelScheduledValues(t);b.e.gain.setValueAtTime(1,t);this.play('za',{t,g:SSnd.G.za,to:b.e,w:.1}).S='s'}
  /* ---------- 称金子。每一格都叫：金币一直倒，q 越高音越高、越亮；x=0 马上收；忘了叫，七分之一秒后自己收 ---------- */
  weigh(x,q=0){x=this._k(x);q=this._k(q);let D=this.wg;const c=this.c;if(x<.012){if(D&&!D.q){D.q=1;const t=c.currentTime,g=D.g.gain;g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.014)}return}
    if(!this._ok())return;const t=c.currentTime;if(D&&(D.a.x||t-D.l>.5))D=this.wg=null;if(D){if(!D.q&&t-D.l<.013)return}else{if(!this._rd('dao','gun'))return;D=this.wg=this._wg()}
    D.l=t;D.q=0;const g=D.g.gain,T=(p,a,z)=>p.setTargetAtTime(a,t,z),v=.93+.07*x,e=Math.pow(x,.45);g.cancelScheduledValues(t);T(g,SSnd.G.weigh*(.62+.38*q),.025);g.setTargetAtTime(0,t+.14,.016);T(D.a.f.gain,e,.05);T(D.a.s.playbackRate,(.7+.8*q)*v,.05);T(D.b.s.playbackRate,(.78+.72*q)*v,.05);T(D.b.f.gain,(.42+.58*q)*Math.min(1,.25+x*12),.05);T(D.f.frequency,380*Math.pow(6.6,q),.05);D.a.s.stop(t+.7);D.b.s.stop(t+.7)}
  _wg(){const c=this.c,g=c.createGain(),f=this._bq('bandpass',7,380),k=c.createGain();k.gain.value=5;g.gain.value=0;f.connect(k);k.connect(g);g.connect(this.b.h);const a=this._loop('dao',f,'z',this._r(0,2)),b=this._loop('gun',g,'z',0,[g,f,k]);a.f.gain.value=1;a.f.connect(g);return{g,f,a,b,l:0,q:0}}
  /* 一根金柱停了：i 越大越重、越亮 */
  thud(i=0,p=0){if(!this._big()||this._gap('th'+(i&7),.05))return;i=Math.max(0,Math.min(7,i|0));p=this._p(p)*.7;const t=this.t,x=Math.min(1,i/3),h=this.b.h;this.play('dun',{t,g:SSnd.G.thud*(.52+.6*x),r:.9+.045*i,f:x>.6?0:3500+7000*x,p,to:h,w:.12});this.play('yb',{t,i:Math.min(14,2+i*2),g:SSnd.G.yb*(.35+.5*x),p,to:h,w:.16})}
  /* 「两手空空」盖章 */
  lose(){if(!this._big()||this._gap('lo',.2))return;for(const k of'eg')this._dk(k,.3,.32,.2,.006);this.play('pb',{g:SSnd.G.pb,to:this.b.h,w:.12}).S='w'}
  /* ---------- 盆满钵满：小鼓滚起来「仓！」，唢呐唱一段，鼓照着「咚咚锵」打，最后一声大的 ---------- */
  static W=(()=>{const q=.172,O=.552,a=O+8*q,b=a+8*q,c=b+8*q,e=c+8*q;return{q,O,a,b,c,e,N:[[O,3.8*q,84],[O+4*q,1.8*q,81],[O+6*q,1.9*q,84],[a,2.8*q,86],[a+3*q,.9*q,84],[a+4*q,1.9*q,81],[a+6*q,.9*q,84],[a+7*q,.9*q,86],[b,2.7*q,89],[b+3*q,.85*q,86],[b+4*q,.85*q,84],[b+5*q,.85*q,81],[b+6*q,1.8*q,84],[c,.85*q,89],[c+q,.85*q,89],[c+2*q,1.8*q,91],[c+4*q,.85*q,86],[c+5*q,.85*q,89],[c+6*q,1.8*q,91],[e,1.7,93]]}})();
  /* 赢和破纪录共用：s 放一样，Z 编钟，C 仓（鼓、镲一起），J 金币落盆，K 元宝 */
  _band(t,G){const R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+(k==='suo'?0:R(0,.002)),g:G*g,r:r||1,w:.16},o));v.S='w';return v},Z=(d,g,...F)=>{for(const f of F)s(d,f>470?'zh':'zl',g,f/(f>470?880:220),{D:[.7,.3],w:.24})},C=(d,g,D,to)=>{s(d,'zhen',g,1,{D,to});s(d,'cha',g*.42,1,{D:D||[.4,.24],to})},J=(d,g,m,p=0)=>s(d,'bi',g,1,{i:m*2,p,to:this.b.h,w:.12}),K=(d,g,r=1)=>s(d,'dun',g,r,{to:this.b.h,w:.12});return{s,Z,C,J,K}}
  win(){if(!this._big()||this._gap('wi',2))return;this.weigh(0);this.stopg();this._off('w',.3);const{q,O,a,b,c,e}=SSnd.W,t=this.t,id=++this.wn,L=[],{s,Z,C,J,K}=this._band(t,SSnd.G.win),A=(d,f)=>L.push([d,f]);
    A(0,()=>s(0,'suo',.6,1,{t,w:.2}));[0,.1,.19,.27,.335,.39,.435,.475,.51].forEach((d,j)=>A(d,()=>{s(d,'zg',.2+.06*j,.92+.02*j,{p:j&1?.3:-.3});if(j&1)s(d+.004,'cha',.08+.02*j,1.05,{D:[.05,.02],p:-.2})}));
    A(O,()=>C(O,1.5,null,this.b.h));A(O,()=>{s(O,'luo',.6,.88,{D:[1,.4]});K(O,1,.9)});A(O,()=>Z(O,.22,174.61,349.23,523.25,698.46));
    /* 每小节：咚咚锵咚咚锵 / 咚锵咚锵咚咚锵。锵上面落一枚金币 */
    const bar=(x,P,m)=>P.forEach(([i,k,g],j)=>A(x+i*q,()=>{const d=x+i*q;if(k){s(d,'cha',.26*g,1.02,{D:[.09,.05],p:.15});s(d,'zg',.42*g,.96,{p:-.25});J(d,.5*g,m+(j%3)*2,j&1?.4:-.4)}else s(d,'gu',.66*g,1,{D:[.2,.1]})}));
    bar(O,[[4,0,.7],[5,0,.6],[6,1,.9]],2);bar(a,[[0,0,1],[1,0,.7],[2,1,.9],[4,0,1],[5,0,.7],[6,1,.9]],3);A(b,()=>{C(b,.62,[.5,.3]);s(b,'luo',.4,1.02,{D:[.6,.3]});Z(b,.2,349.23,523.25,698.46)});bar(b,[[0,0,1],[2,0,.9],[3,1,.8],[4,0,1],[5,0,.7],[6,1,1]],4);bar(c,[[0,0,1],[1,0,.8],[2,1,1],[4,0,1],[5,0,.8]],5);
    for(const[x,...F]of[[a,293.66,440],[a+4*q,293.66,587.33],[b+3*q,349.23,523.25],[b+6*q,440,587.33],[c,349.23,698.46],[c+2*q,392,783.99]])A(x,()=>Z(x,.16,...F));
    for(let j=0;j<12;j++){const d=c+6*q+j*q/6;A(d,()=>{s(d,'zg',.2+.05*j,1+.015*j,{p:j&1?.3:-.3});if(j%3===0)s(d,'cha',.1+.02*j,1.05,{D:[.07,.03]})})}
    A(e,()=>C(e,.95));A(e,()=>{s(e,'luo',.85,.8,{D:[1.6,.4]});K(e,.55,.86)});A(e,()=>Z(e,.22,174.61,349.23,523.25));A(e,()=>Z(e,.2,698.46,880,1046.5));for(let j=0;j<9;j++){const d=e+.09+j*.085;A(d,()=>J(d,.62-.03*j,[2,4,5,7,9,10,12,13,14][j],j&1?.6:-.6))}this._song(L,t,()=>this.wn===id)}
  /* ---------- 一个人破纪录：小鼓滚起来，.56 秒一声大的，金币一串往上，再一声 ---------- */
  record(){if(!this._big()||this._gap('rc',1))return;this.weigh(0);this.stopg();this._off('w',.1);const t=this.t,id=++this.wn,L=[],{s,Z,C,J,K}=this._band(t,SSnd.G.rec),A=(d,f)=>L.push([d,f]),T=.552;[0,.13,.24,.33,.4,.46,.505].forEach((d,j)=>A(d,()=>s(d,'zg',.3+.09*j,.98+.03*j,{p:j&1?.3:-.3})));A(T,()=>C(T,1.5,[.6,.26],this.b.h));A(T,()=>{s(T,'luo',.62,.92,{D:[1.1,.42]});K(T,1,.92)});A(T,()=>Z(T,.22,174.61,349.23,523.25));
    [3,4,5,7,8,9].forEach((m,j)=>{const d=T+.17+.0937*j;A(d,()=>{J(d,.8,m,j&1?.35:-.35);s(d,'zg',.26+.06*j,1.1+.03*j)})});const z=T+.17+.0937*6;A(z,()=>C(z,1,[.6,.3]));A(z,()=>{s(z,'luo',.5,1.15,{D:[1,.4]});s(z,'gu',.6);Z(z,.24,523.25,1046.5,1396.91)});A(z,()=>{J(z,.9,10);J(z,.7,12,.4)});this._song(L,t,()=>this.wn===id)}
  /* ---------- 三十秒的鼓谱。一小节十六格，数字是多用力。D 大鼓、T 堂鼓、R 鼓边、C 开镲（带一面小锣）、X 闷镲、W 木鱼（高低轮流）。每一段每小节一行；换段那一下再加一面大镲 Z ---------- */
  static PAT=[
    [{D:'9.6.....9.6.....',C:'....8.......8...',T:'....7..2....7.2.',W:'5.3.4.3.5.3.4.3.',R:'......2.......2.'},{D:'9...8...9.6.....',C:'..6...6.....9...',T:'..6...6.....8.2.',W:'5.3.4.3.5.3.4.3.',R:'...2...2......2.'},
     {D:'9.6.....9.6.....',C:'....8.......8...',T:'....7.22....7.22',W:'5.3.4.3.5.3.4.3.',R:'...2..2....2..2.'},{D:'9...8...9.6...7.',C:'..6...6.....9...',T:'..6...6.....8.57',W:'5.3.4.3.5.3.4.3.',R:'...2...2...2....'}],
    [{D:'9..5..6.9..5..6.',C:'....8.......8...',X:'..3...3...3...3.',T:'..3.6.3...3.6.33',W:'5343534353435343'},{D:'9..5..6.9.6.7...',C:'....8.......8...',X:'..3...3...3...3.',T:'..3.6.3...3.5678',W:'5343534353435343'},
     {D:'9..5..6.9..5..6.',C:'....8.......8...',X:'..3...3...3...3.',T:'3.336.3.3.336.33',W:'5343534353435343'},{D:'9..5..6.9.6.7.7.',C:'....8.......8.6.',X:'..3...3...3...3.',T:'3.336.3.4.446677',W:'5343534353435343'},
     {D:'9..5..6.9..5..6.',C:'....8.......8...',X:'3.4.3.4.3.4.3.4.',T:'3.336.333.336.33',R:'.2...2...2...2..',W:'5343534353435343'},{D:'9..5..7.9.7.8.8.',C:'....8...8...8.8.',X:'3.4.3.4.........',T:'3.336.3345566778',W:'5343534353435343'}],
    [{D:'9...8...9...8.6.',C:'............7...',X:'3.6.3.6.3.6.3.6.',T:'2.722.722.722.77',R:'.3.3.3.3.3.3.3.3',W:'5454545454545454'},{D:'9.......9.7.8.6.',C:'........9.......',X:'3.6.........3.6.',T:'2.723456..722.77',R:'.3.3.......3.3.3',W:'5454....54545454'},
     {D:'9...8...9...8.6.',C:'....6.......7...',X:'3.6.3.6.3.6.3.6.',T:'2.722.722.722.77',R:'.3.3.3.3.3.3.3.3',W:'5454545454545454'},{D:'9...8...9.8.9.9.',C:'....6...7...7.8.',X:'3.6.3.6.3.6.....',T:'2.722.7245566778',R:'.3.3.3.3........',W:'5454545454545454'}],
    [{D:'9.6.8.6.9.6.8.6.',C:'....7.......7...',X:'6.5.6.5.6.5.6.5.',T:'7337337373373373',R:'..4...4...4...4.',W:'6464646464646464'},{D:'9.6.8.6.9.6.8.7.',C:'....7.......7.7.',X:'6.5.6.5.6.5.6.5.',T:'7337337377337737',R:'..4...4...4...4.',W:'6464646464646464'},
     {D:'9.6.8.6.9.6.8.6.',C:'7...7...7...7...',X:'6.5.6.5.6.5.6.5.',T:'7337337373373373',R:'..4...4...4...4.',W:'6464646464646464'},{D:'9.6.8.6.78788999',C:'7...7...5.6.7.88',X:'6.5.6.5.........',T:'73373373........',W:'64646464........'}]];
  /* 变成一下一下：[第几秒, 哪样, 多大, 左右]。最后两拍（29.25 到 30）堂鼓滚上去 */
  static hits(){const H=[];SSnd.SEC.forEach(([t0,g,n,b],s)=>{const q=g*b/4;SSnd.PAT[s].forEach((B,j)=>{for(const k in B)for(let i=0;i<16;i++){const v=+B[k][i],t=t0+(j*16+i)*q;if(!v)continue;H.push([t,k==='W'&&i%4>1?'w':k,v,k==='T'?(i&1?.28:-.28):k==='D'?0:k==='C'?.3:k==='X'?.4:k==='R'?.55:-.45]);if(k==='C')H.push([t,'G',v,-.2])}});if(s)H.push([t0,'Z',9,.15],[t0,'G',9,-.2])});for(let i=0;i<16;i++)H.push([29.25+i*.046875,'T',3.4+i*.37,i&1?.3:-.3]);return H.sort((a,b)=>a[0]-b[0])}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
  /* 换画面：上一个画面还在响的慢慢收掉 */
  swish(){if(this._no('si',.05))return;this.wn++;for(const s of['w','s','k'])this._off(s,.4);this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  flip(){if(this._no('fp',.06))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
  pick(){if(this._no('pi',.03))return;this.play('fang',{g:SSnd.G.pick,r:this._r(.95,1.06),to:this.b.h,w:.06})}
  step(){if(this._no('st',.025))return;this.play('zhu',{g:SSnd.G.step,r:this._r(.96,1.05),to:this.b.h,w:.04})}
  /* ---------- 静：五十毫秒内连回音一点都不剩。这时候小声的都不出声；大事照样放行，或 1.2 秒后自己醒 ---------- */
  hush(){this.gr=this.wg=null;this.wn++;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of SSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);this._bus()}
  /* 静到一半作废：马上可以出声。没有在静的时候什么都不做 */
  wake(){if(!this.qt)return;this.qt=false;if(!this.c)return;this._gate(.5);this._wake(.3)}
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
      yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}
      yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
      burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
    /* 一下一声"喀"，快了连起来就是"嘎"。f 一秒几下，e 多大，B 共振 [赫兹, 多尖, 多大]，up 最后音高变几倍，j 多不整齐 */
    stick=function*(d,t0,T,f,e,B,{up=1,j=.12,p=0}={}){const i0=t0*SR|0,n=min(d[0].length-i0,T*SR|0),F=B.map(flt),gl=min(1,1-p),gr=min(1,1+p),A=d[0],C=d[1],q=exp(-1/(SR*.00007));let ph=1,st=0,am=0,jt=1,im=0;for(let i=0;i<n;i++){if((i&63)===0){const x=i/n,u=pow(up,x);for(let b=0;b<B.length;b++)F[b].set(B[b][0]*u,B[b][1]);st=f(x)/SR;am=e(x);if((i&1023)===960)yield}
        ph+=st*jt;if(ph>=1){ph-=1;jt=1+j*rn();im+=U(.55,1)*sqrt(.004/st+.3)}im*=q;let y=0;for(let b=0;b<B.length;b++)y+=F[b].bp(im)*B[b][2];y*=am;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr}},
    /* 最低的那一层：从 f0+f1 滑到 f0，q 多厚，td 多快散 */
    sub=function*(d,t,T,f0,f1,tf,q,td,a,g){const i0=t*SR|0,n=min(d[0].length-i0,T*SR|0);let ph=0;for(let i=0;i<n;i++){const u=i/SR;ph+=6.28318*(f0+f1*exp(-u/tf))/SR;const y=tanh(sin(ph)*q)*exp(-u/td)*min(1,u/a,(n-i)/4e3)*g;for(const c of d)c[i0+i]+=y;if((i&4095)===4095)yield}},
    /* 收尾：a 到 b 弄成一样大（最高 p），最后 f 个收干净。q：压厚，小喇叭才听得到 */
    lvl=function*(d,a,b,f,p=.95,q=0){const Q=q?p/tanh(p*q):0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++){const v=c[i]<0?-c[i]:c[i];if(v>m&&i<b-f)m=v;if((i&16383)===16383)yield}m=p/m;yield;for(const c of d)for(let i=a;i<b;i++){const w=c[i]*m,v=q?tanh(w*q)*Q:w;c[i]=i<b-f?v:max(-p,min(p,v))*(b-1-i)/f;if((i&8191)===8191)yield}return d},
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    /* 往前看三毫秒的限幅：太高的尖提早慢慢压下来，不会破，也不会糊 */
    lim=function*(d,th,rel=.07){const H=32,n=d[0].length,m=Math.ceil(n/H),P=new Float32Array(m+4),la=max(1,round(.003*SR/H));for(let b=0;b<m;b++){let p=0;for(const c of d)for(let i=b*H,e=min(n,i+H);i<e;i++){const v=c[i]<0?-c[i]:c[i];if(v>p)p=v}P[b]=p>th?th/p:1;if((b&511)===511)yield}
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
    /* 尾巴接回头上，变成一圈：只留前 D 秒 */
    wrap=(d,D)=>{const m=D*SR|0;return d.map(c=>{for(let i=m;i<c.length;i++)c[i-m]+=c[i];return c.slice(0,m)})};
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,lim,end,cut,eq,ev,tap,thud,bar,mix,wrap}}
  /* 一面大铜锣的共振。低的一个一个写，往上密密一片；越高的越晚才涌出来（力气从低的一层一层传上去），也越快散掉。F 大小，B 涌得多慢，L 散得多慢，n 上面几个，br 多亮 */
  static gong(k,F,{B=1,L=1,n=300,br=1,lo=1,top=12500}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*12/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[41,.2],[62,.35],[88,.5],[107,.65],[131,.85],[162,1],[183,.7],[203,.95],[235,.75],[262,1],[285,.65],[303,.95],[338,.75],[371,.8],[404,.7],[446,.8],[489,.65],[531,.7]])add(f*F,a*lo);
    for(let i=0;i<26;i++)add((235+(i+U(0,1))*14.5)*F,.2*(lo+br));
    for(let i=0;i<n;i++){const f=560*pow(top/560,(i+U(0,1))/n)*F,o=Math.log2(f/3400)/.95;add(f,br*.5*(1-.3*Math.exp((560-f/F)/300))*(1+.5*Math.exp(-o*o))/(1+pow(f/12000,2)))}return M}
  /* 一枚金币：f 音高，v 第几个样子，T 响多久，br 多亮 */
  static*bi(k,d,t,f,v,T,br){const U=k.U,q=T*Math.pow(698/f,.2),M=(L,o)=>{for(const[x,g,s]of L)if(f*x<17e3)k.mode(d,t,f*x,g*.62,s*q,o)};k.nw(d,t,.00005,.8*br);k.burst(d,t,.004,7600,5200,.8,.6*br,{a:.00006});k.burst(d,t,.016,2900,1900,.8,.36,{a:.0002});
    M([[1,.8,1],[1.0031,.42,.94],[2.08,.3,.6],[2.76,.62*br,.56],[2.771,.36*br,.52],[4.1,.26*br,.36],[5.4,.4*br,.32],[5.43,.2*br,.3]],{a:.0004,c:v});yield;M([[1.73,.4,.22],[2.33,.42,.19],[3.91,.36*br,.16],[4.11,.26*br,.15],[6.3,.26*br,.12],[6.71,.2*br,.11],[8.93,.16*br,.12]],{a:.0002,c:1-v});
    k.ms(d,t,1,.03,.42,[[310,1,.05],[520,.9,.045],[840,.55,.03]],{a:.0006});yield;const u=U(.015,.022);for(const[e,g]of[[u,.3],[u+U(.018,.028),.2],[u+U(.05,.065),.12]]){const h=U(2500,4300);k.nw(d,t+e,.00005,g*.5);k.burst(d,t+e,.003,7000,5000,.8,g*.5,{a:.00006});for(const[x,a,s]of[[1,1,.07],[1.73,.6,.05],[2.33,.5,.04],[3.91,.3,.03]])k.mode(d,t+e,h*x,g*a*.5,s,{a:.0002})}}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh,round}=Math;return{
    /* ---------- 三十秒的鼓，一次写好：先算出每样乐器一下一下的样子，再照鼓谱贴上去 ---------- */
    *qu(k){const SR=k.SR,U=k.U,d=k.buf(30.95,2),K={},one=function*(sec,q,f){const b=k.buf(sec);yield*f(b);yield*k.lvl(b,0,b[0].length,.05*SR|0,1,q);return b[0]};
      const sk=(f,x,T,hd,b,n)=>function*(d){yield*k.skin(d,0,f,x,1,T,hd,{b});k.nw(d,0,.0007,n)};
      K.D=[];for(const[f,x,T,h,b,q]of[[65.4,.15,1.05,840,1.5,2.6],[65.4,.19,1,780,1.5,2.6],[67,.32,.8,560,1.2,1.8]])K.D.push(yield*one(.95,q,sk(f,x,T,h,b,.4)));
      K.T=[];for(const[f,x,h,q]of[[146.8,.34,1150,2],[143,.42,1050,2],[146.8,.5,720,1.3],[142,.56,680,1.3]])K.T.push(yield*one(.36,q,sk(f,x,.5,h,.9,.3)));
      const wd=(L,b,T=.13)=>one(T,1,function*(d){k.ms(d,0,1,.004,1,L,{gl:.05,gt:.006,a:.0003});k.burst(d,0,.006,b,b*.6,.8,.4,{a:.0002});yield});
      K.R=[yield*wd([[410,.9,.06],[640,1,.05],[930,.5,.035],[1500,.14,.02]],1300)];K.W=[yield*wd([[587.3,1,.085],[1240,.16,.03]],1100)];K.w=[yield*wd([[440,1,.09],[930,.2,.035]],900)];
      const cy=(T,n,g)=>function*(d){for(let i=0;i<n;i++){k.mode(d,0,5400+8800*pow((i+U(0,1))/n,.9),U(.03,.1),T*U(.5,1.2),{a:U(.0003,.003),c:i&1});if(i%4===3)yield}k.burst(d,0,T*.8,7800,6900,.5,g,{k:'h',a:.0004});k.burst(d,0,.02,5600,5000,.8,g*.5)};
      K.C=[yield*one(.5,1.3,cy(.42,60,.3))];K.Z=[yield*one(1.5,1.6,cy(1.35,70,.42))];K.X=[yield*one(.1,1.2,cy(.065,30,.4))];
      K.G=[yield*one(.5,1.4,function*(d){for(const[f,g,T]of[[392,1,.5],[395.1,.6,.46],[523,.5,.4],[611,.55,.34],[704,.4,.3],[806,.42,.26],[921,.34,.2],[1240,.12,.12]])k.mode(d,0,f,g,T,{gl:-.035,gt:.09,a:.002});yield;k.burst(d,0,.03,900,600,.7,.4)})];yield;
      /* 每样多大；四段一段比一段用力 */
      const M={D:1,T:.62,R:.2,C:.34,Z:.42,X:.2,W:.17,w:.19,G:.26},SG=[.8,.86,.93,1],H=SSnd.hits(),A=d[0],B=d[1],nx={},m=A.length;for(let i=H.length-1;i>=0;i--){const h=H[i],c=h[1]==='w'?'W':h[1];h.f=nx[c]==null?9:nx[c]-h[0];nx[c]=h[0]}
      let z=0;for(let i=0;i<H.length;i++){const[t,c,v,p]=H[i],L=K[c],s=c==='D'?L[v>6?i&1:2]:c==='T'?L[(v>4?0:2)+(i&1)]:L[0],g=M[c]*SG[t<8?0:t<18?1:t<24?2:3]*pow(v/9,1.3),i0=round(t*SR),f=.012*SR|0,n=min(s.length,m-i0,c==='D'||c==='C'||c==='G'?(H[i].f*SR|0)+f:9e9),gl=g*min(1,1-p),gr=g*min(1,1+p);
        for(let j=0;j<n;j++){const y=s[j]*(j>n-f?(n-j)/f:1);A[i0+j]+=y*gl;B[i0+j]+=y*gr}if((z+=n)>16e3){z=0;yield}}
      /* 庙会的大殿：几面墙弹回来。从后面往前加，不会弹了又弹 */
      const Q=[[.0113,.17],[.0231,.13],[.0397,.1],[.0613,.07],[.0139,.17],[.0277,.13],[.0453,.09],[.0709,.06]].map(([t,g])=>[t*SR|0,g*.5]);for(let i=m-1;i>2500;i--){let a=0,b=0;for(let q=0;q<4;q++){const j=i-Q[q][0],u=i-Q[q+4][0];a+=(A[j]+B[j]+A[j-1]+B[j-1])*Q[q][1];b+=(A[u]+B[u]+A[u-1]+B[u-1])*Q[q+4][1]}A[i]+=a*.5;B[i]+=b*.5;if((i&8191)===0)yield}
      yield*k.norm(d,1);yield*k.lim(d,.5);return yield*k.end(d,.5)},
    /* 数三二一的大鼓：0 到 2 越来越重；3、4 是后面带的两下小的 */
    *dg(k){return yield*k.ev('dg',1,.12,2.4,function*(d,t,s){if(s>2){k.nw(d,t,.0006,.3);return yield*k.skin(d,t,[146.8,143][s-3],[.38,.3][s-3],1,.5,[1000,1250][s-3])}yield*k.skin(d,t,[70,67,65.4][s],[.24,.18,.14][s],1,[.9,1,1.1][s],[600,760,920][s],{b:1.5});k.nw(d,t,.0007,.4+.25*s);if(s>1)yield*k.sub(d,t,.5,42,60,.04,1.8,.12,.002,.4)})},
    /* ---------- 金币落进满满一盆金子：先是金属碰金属，再一道清清楚楚的音（像很小的编钟），旁边几枚跟着轻轻碰一下 ---------- */
    *bi(k){return yield*k.eq(yield*k.ev('bi',1,.1,1.8,function*(d,t,s){yield*SSnd.bi(k,d,t,SSnd.F(s>>1),s&1,.56,1)}),SSnd.SL.bi)},
    /* 金暴雨里的：短一点、亮一点 */
    *bj(k){return yield*k.eq(yield*k.ev('bj',1,.07,1.8,function*(d,t,s){yield*SSnd.bi(k,d,t,SSnd.F(s),s&1,.36,1.4)}),SSnd.SL.bj)},
    /* 元宝落进盆里：下面「咚」，上面同一个音高的「锵」 */
    *yb(k){const U=k.U;return yield*k.eq(yield*k.ev('yb',1,.2,2.4,function*(d,t,s){const f=SSnd.F(s),T=1.15*pow(698/f,.18);k.nw(d,t,.0008,1.5);k.thud(d,t,1.15,1.05,.12);k.tap(d,t,1,1);yield;k.bar(d,t,U(720,800),.42,.3,.95,0,7);yield;for(const[x,g,q]of[[.5,.2,.5],[1,1,1],[1.0031,.5,.92],[2.01,.2,.5],[2.76,.5,.55],[2.772,.26,.5],[5.4,.26,.3],[8.9,.1,.18]])if(f*x<13e3)k.mode(d,t,f*x,g*.62,T*q,{a:.0005,c:x>2});yield;for(const u of[U(.03,.04),U(.055,.075)]){k.tap(d,t+u,.2,1.4);k.bar(d,t+u,U(1300,2100),.12,.09,1.1,0,5)}}),SSnd.SL.yb,.3)},
    /* 没接到，落在石头桌上。前三个铜钱「叮铃铃」，后两个元宝「咚」 */
    *mi(k){const U=k.U;return yield*k.ev('mi',1,.08,.6,function*(d,t,s){if(s>2){k.nw(d,t,.0008,1.2);k.thud(d,t,1.2,[1.1,1.25][s-3],.09);k.burst(d,t,.012,1900,900,.7,1,{a:.0002});yield;k.ms(d,t,[1,1.08][s-3],.02,1.5,[[540,.8,.06],[905,1,.05],[1420,.7,.035],[2150,.35,.02]],{a:.0003});k.bar(d,t,[880,960][s-3],.5,.15,.85,0,5);k.thud(d,t+.085,.32,1.3,.05);return}
      const f=[2350,2600,2180][s];let u=0,g=1,h=[.12,.105,.135][s];for(let i=0;i<9&&u<.44;i++){k.tap(d,t+u,g*.5,1.5);for(const[x,a,T]of[[1,.6,.13],[1.012,.3,.11],[1.63,.5,.1],[2.44,.4,.07],[3.6,.22,.05]])k.mode(d,t+u,f*x*U(.99,1.01),a*g*.6,T,{a:.0002});u+=h;h*=.66;g*=.62;if(i&1)yield}})},
    /* 铁球砸进盆里：盆裂开的「哐」，一面小锣往下掉，盆在桌上「啷啷啷」越晃越快，金子洒一地，最后一枚倒下来 */
    *tie(k){const U=k.U,SR=k.SR;return yield*k.ev('tie',2,.2,1.5,function*(d,t,s){const r=[1,.93][s],c=k.buf(1.38,2);k.nw(c,0,.0007,2.6);k.nw(c,.0021,.0004,2);k.burst(c,0,.03,3000,1300,.6,2.2,{a:.0001});k.thud(c,0,1.7,.95,.14);yield;
      for(const[f,g,T]of[[196,.8,.5],[283,1,.5],[411,1.2,.46],[623,1.2,.4],[887,1,.32],[1290,.8,.24],[1870,.6,.17],[2710,.4,.11]]){k.mode(c,0,f*r,g*.8,T,{a:.0004,p:-.15,gl:.05,gt:.02});k.mode(c,0,f*r*1.021,g*.6,T*.9,{a:.0006,p:.15,c:1});yield}yield*k.lvl(c,0,c[0].length,0,.8,3.4);
      for(const[x,g,T]of[[1,1,1.15],[1.007,.5,1.05],[2.03,.5,.7],[2.71,.36,.5],[3.4,.2,.35]])k.mode(c,.035,392*r*x,g*.42,T,{gl:.5,gt:.26,a:.008,p:U(-.2,.2)});yield;
      let u=.15,h=.112,g=.62;for(let i=0;i<17;i++){k.tap(c,u,g*.7,.8,U(-.2,.2));for(const[f,a,T]of[[623,.8,.1],[887,.9,.09],[1290,.55,.07],[2040,.35,.05]])k.mode(c,u,f*r*(i&1?1.09:.96),a*g*.5,T,{a:.0004,p:i&1?.3:-.3});u+=h;h=Math.max(.024,h*.855);g*=.93;yield}k.tap(c,u+.03,.5,.7);k.thud(c,u+.03,.35,1.4,.04);
      for(let i=0;i<38;i++){const x=(i+U(0,1))/38,u=.04+1.05*pow(x,1.35),g=.42*(1-.75*x)*U(.5,1.2),p=U(-.9,.9),f=U(1700,3300);k.tap(c,u,g*.6,U(1.1,1.7),p);for(const[y,a,T]of[[1,1,.11],[1.73,.6,.08],[2.33,.45,.06],[3.91,.3,.04]])k.mode(c,u,f*y,a*g*.55,T,{a:.0002,p});if(i%3===2)yield}
      for(const h of[0,1]){const i0=t*SR|0,n=min(c[h].length,d[h].length-i0);for(let i=0;i<n;i++)d[h][i0+i]+=c[h][i]}yield})},
    /* 铁球落在桌上：闷闷的「咚」 */
    *tm(k){const d=k.buf(.42);k.nw(d,0,.0012,1.6);k.thud(d,0,1.5,.8,.11);k.burst(d,0,.02,1100,500,.7,1.1,{a:.0004});yield;k.ms(d,0,1,.02,1.5,[[348,.9,.07],[590,1,.06],[905,.8,.045],[1420,.45,.03],[2100,.2,.018]],{a:.0004});yield*k.sub(d,0,.3,52,50,.03,1.8,.06,.002,.5);return yield*k.end(d,.08,2)},
    /* 三十秒到的那一声锣：敲下去，马上用手按住 */
    *gq(k){const d=k.buf(.62,2),SR=k.SR,n=d[0].length;yield*k.bank(d,0,SSnd.gong(k,.92,{br:2.6,lo:2,n:260,B:.4}),.03,.2,.02);k.nw(d,0,.0009,4.5);k.nw(d,.0016,.0006,3);k.burst(d,0,.035,2600,900,.6,5,{a:.0002});yield*k.skin(d,0,65.4,.15,4,.5,820,{b:1.6});const h=.14*SR;for(const c of d)for(let i=0;i<n;i++)if(i>h)c[i]*=exp(-(i-h)/(.034*SR));yield;return yield*k.end(d,.1,2.2)},
    /* ---------- 金暴雨：大锣一声，后面满天金子「哗————」，六秒里越来越满；六秒以后撑住，等 gong() ---------- */
    *yu(k){const D=7.4,SR=k.SR,U=k.U,d=k.buf(D,2),N=16,M=.13*SR|0,L=new Float32Array(N*M),a=k.buf(D,2),b=k.buf(D,2),P=[4186,4698.6,5587.7,6271.9,7040],lv=t=>.42+.58*pow(min(1,t/6),1.2);
      for(let j=0;j<N;j++){const c=[new Float32Array(M)],h=j>11;k.tap(c,.0004,h?.9:.5,h?.9:1.7);if(h){k.thud(c,.0004,.9,U(1.1,1.5),.06);k.bar(c,.0004,U(560,900),.6,.11,.9,0,5)}else for(const[x,g,T]of[[1,1,1],[1.006,.5,.9],[1.73,.45,.7],[2.33,.3,.5]])k.mode(c,.0004,P[j%5]*x*(j>9?.5:1),g*.5,T*U(.07,.12),{a:.0002});L.set(c[0],j*M);yield}
      let t=.02,z=0;while(t<D-.14){const e=lv(t);k.mix(d,t,L,(U(0,12)|0)*M,M,1,U(.3,1),U(-.95,.95));if(U(0,1)<.06)k.mix(b,t,L,(12+(U(0,4)|0))*M,M,U(.8,1.2),U(.4,1)*e,U(-.8,.8));t+=U(.2,1.8)/(50+200*e);if(++z%9===0)yield}
      yield*k.lop(a,[[7400,.8,.5,30,260,.4,.05],[11200,1,.44,40,300,.4,.05],[120,.9,.3,4,20,.6,.1],[290,.9,.2,6,30,.6,.1]]);yield*k.norm(a,.5);for(const h of[0,1]){const x=a[h],c=d[h];for(let i=0;i<x.length;i++){c[i]+=x[i]*min(1,i/(.2*SR));if((i&16383)===16383)yield}}yield*k.lvl(d,0,d[0].length,0,1,1.5);for(const c of d){const F=k.flt();F.set(4300,.75);for(let i=0;i<c.length;i++){c[i]=F.hp(c[i]);if((i&16383)===16383)yield}}
      /* 编钟一拍一下，四小节换四个和弦，越来越大声 */
      const C=[[349.23,523.25,698.46,880],[293.66,440,698.46,880],[392,523.25,783.99,1046.5],[349.23,523.25,880,1046.5],[349.23,698.46,880,1046.5]];for(let i=0;i<20;i++){const t=i*.375,c=C[min(4,i>>2)],g=.5*lv(t);if(t>D-.5)break;for(const f of i&1?[c[1],c[3]]:[c[0],c[2]])for(const[x,q,T]of[[1,1,.9],[1.004,.5,.8],[2.08,.34,.4],[2.92,.14,.25]])k.mode(b,t,f*x,g*q,T,{a:.0012,p:i&1?.4:-.4});yield}yield*k.lvl(b,0,b[0].length,0,1,1.6);
      const g=k.buf(3.4,2);yield*k.bank(g,0,SSnd.gong(k,.9,{br:.6,lo:2.4,n:90,L:.62,top:9000}),.03,.2,.014);yield*k.end(g,1.6,1.8);for(const h of[0,1]){const c=d[h],q=b[h],s=g[h];for(let i=0;i<c.length;i++){const e=(i&63)?0:lv(i/SR);if(!(i&63))t=e;c[i]=c[i]*.42*t+q[i]*.42+(i<s.length?s[i]*.5:0);if((i&16383)===16383)yield}}k.nw(d,0,.001,.8);return yield*k.end(d,.8,1.1)},
    /* 大元宝要来了：风从下面冲上来，锣越滚越响，鼓点越来越密，2.2 秒到顶就断掉 */
    *fl(k){const D=2.24,SR=k.SR,d=k.buf(D+.06,2),n=d[0].length,A=k.flt(),B=k.flt(),C=k.flt(),w=k.wob(3,20,8);let e=0,p=0,q=0;for(let i=0;i<n;i++){if((i&31)===0){const x=min(1,i/SR/2.2);A.set(150*pow(9,x*x*.4+x*.6),1.3);B.set(700*pow(9,x),1);C.set(210+120*x,.8);e=pow(x,2.1)*(1+.14*w(x))*(i/SR>2.2?max(0,1-(i/SR-2.2)/.03):1);q=.5+.5*sin(6.28318*(5*x+9*x*x*2.2));p=.4*sin(7*x);if((i&1023)===992)yield}const r=k.rn(),y=(A.bp(r)*2.4+B.bp(r)*1.1+C.bp(r)*1.6*q)*e;d[0][i]=y*(1-p);d[1][i]=y*(1+p)}
      const s=k.buf(.4),h=k.buf(D,2);yield*k.skin(s,0,120,.4,1,.35,800);let t=.1,z=0;while(t<2.17){const x=t/2.2;k.mix(h,t,s[0],0,s[0].length,.9+.3*x,.16+.62*pow(x,1.6),z&1?.35:-.35);t+=.18-.128*pow(x,.7);if(++z&1)yield}
      const g=k.buf(D,2),G=SSnd.gong(k,1.05,{br:1,lo:1.6,n:70});for(const m of G){m[2]=9;m[3]=1.5}yield*k.bank(g,0,G,0,.2);yield*k.norm(g,.8);yield*k.norm(d,.7);for(let b=0;b<g[0].length;b+=32){const x=b/SR/2.2,f=b/SR>2.2?max(0,1-(b/SR-2.2)/.025):.42+.58*exp((x-1)*2.2/.1),a=f*.7,z=f*.55*pow(min(1,x),1.6);for(const c of[0,1])for(let i=b,e=min(b+32,g[0].length);i<e;i++)d[c][i]+=h[c][i]*a+g[c][i]*z;if((b&8191)===8160)yield}yield;return yield*k.end(d,.01,1.3)},
    /* ---------- 接到大元宝：大鼓加大锣「咚——锵——」，一串金光往上炸开 ---------- */
    *jb(k){const D=2.9,SR=k.SR,U=k.U,d=k.buf(D,2),e=k.buf(1.1,2),g=k.buf(2.7,2),n=d[0].length;for(const[t,T,a]of[[0,.0009,2.6],[.0012,.0005,2.1],[.0032,.0012,1.9],[.0068,.0014,1.4]])k.nw(e,t,T,a,{p:U(-.2,.2)});k.burst(e,0,.14,900,330,.5,2.8,{a:.0005});k.burst(e,0,.03,4600,2000,.5,2,{a:.0001});yield;yield*k.skin(e,0,54,.13,1.6,1.1,760,{b:1.8,p:-.1});yield*k.skin(e,.002,72,.2,1.1,.9,900,{b:1.7,p:.15});
      for(const[f,a,T]of[[98,1.2,.36],[137,2.2,.32],[193,2.8,.28],[268,2.9,.24],[371,2.5,.2],[520,1.9,.16],[735,1.3,.12],[1080,.8,.09]])k.mode(e,0,f,a*.8,T,{gl:.34,gt:.018,a:.0007});yield;yield*k.sub(e,0,.9,38,64,.05,2.1,.2,.002,.8);k.bar(e,0,622,1,.5,1,-.1);k.bar(e,.0006,880,.7,.42,1,.15);yield;
      yield*k.bank(g,0,SSnd.gong(k,1,{br:2.6,lo:1.6,n:170,L:.5,B:.7}),.03,.2,.016);yield*k.end(g,1.1,1.8);
      for(const[f,a,T]of[[349.23,.5,1.9],[523.25,.6,1.8],[698.46,.75,1.8],[1046.5,.7,1.6],[1396.91,.6,1.4],[2093,.42,1.1]])for(const[x,b,q]of[[1,1,1],[1.003,.5,.92],[2.08,.2,.6],[2.76,.4,.5],[5.4,.24,.3]])if(f*x<12e3){k.mode(d,.001,f*x,a*b*.34,T*q,{a:.0008,p:U(-.4,.4)});yield}
      for(let i=0;i<32;i++){const x=i/32,t=.035+.8*pow(x,1.15),f=SSnd.F(min(14,(x*13|0)+(i%3)));k.tap(d,t,.6*(1-.5*x),1.7,U(-.8,.8));for(const[y,b]of[[1,1],[1.73,.3],[2.76,.7],[5.4,.4]])if(f*y<14e3)k.mode(d,t,f*y,.5*b*(1-.5*x),.45,{a:.0004,p:i&1?.7*x:-.7*x});yield}
      for(let i=0;i<90;i++){const x=(i+U(0,1))/90,t=.01+1.5*pow(x,1.4),a=.72*(1-.75*x),f=U(2100,4200),p=U(-.9,.9);k.tap(d,t,a*.5,U(1.3,1.9),p);for(const[y,b]of[[1,1],[1.73,.7],[2.33,.5]])k.mode(d,t,f*y,a*b*.4,U(.05,.12),{a:.0002,p});if(i%4===3)yield}
      yield*k.lvl(d,0,n,0,.6,2);yield*k.lvl(e,0,e[0].length,0,1,1);for(const h of[0,1]){const D0=d[h],E=e[h],Q=g[h],m=E.length;for(let i=0;i<Q.length;i++){const u=min(1,.25+i/(.11*SR));D0[i]=(D0[i]+Q[i]*.46)*u+(i<m?tanh(E[i]*5)*min(1,(m-i)/(.6*SR),.42+.58*exp((.1*SR-i)/(.07*SR))):0);if((i&4095)===4095)yield}}return yield*k.end(d,.7,2)},
    /* 大元宝砸在桌上：很闷的「咚」，石头「喀啦」裂一下 */
    *bm(k){const d=k.buf(1.5,2),U=k.U;for(const[t,T,g]of[[0,.0011,2.6],[.0016,.0008,2],[.0046,.0015,1.7],[.009,.0014,1.2]])k.nw(d,t,T,g);k.thud(d,0,2,.8,.22);k.ms(d,0,1,.01,2.2,[[92,.8,.4],[131,1.2,.38],[188,1.6,.34],[262,1.7,.29],[365,1.5,.23],[512,1.1,.17],[735,.7,.12],[1080,.4,.08]],{gl:.3,gt:.02,a:.0009});yield;yield*k.sub(d,0,.8,38,62,.04,2,.18,.002,.8);yield;k.burst(d,0,.13,820,320,.55,2.6,{a:.0005});yield;k.burst(d,0,.04,2600,1100,.6,1.2,{a:.0002});k.bar(d,0,455,1,.7,.85);k.bar(d,.001,640,.5,.5,.85,.2);yield;
      for(let i=0;i<34;i++){const x=i/34,t=.05+.5*pow(x,1.7)+U(0,.006),g=(1.5-1.2*x)*U(.4,1),p=U(-.7,.7);k.nw(d,t,.00016,g*1.2,{p});k.burst(d,t,.009,U(1500,3000),900,.7,g*1.1,{a:.0001,p});k.ms(d,t,1,.12,g*.5,[[520,.8,.05],[860,.9,.035],[1420,.6,.02]],{a:.0003});if(i%4===3)yield}return yield*k.end(d,.4,3)},
    /* ---------- 停在半空的金子一起砸下来：先是一大下，再「哗啦啦」几百块，一秒半收完 ---------- */
    *za(k){const D=2.2,O=.24,SR=k.SR,U=k.U,o=O*SR|0,d=k.buf(D,2),e=k.buf(.8,2),f=k.buf(.75,2),N=20,M=.26*SR|0,L=new Float32Array(N*M),n=d[0].length,H=64,E=new Float32Array(n/H+2|0);for(const[t,T,g]of[[0,.0008,2.6],[.0009,.0005,2.2],[.0024,.001,2.1],[.0052,.0013,1.8],[.0095,.0014,1.5],[.016,.0015,1.2]])k.nw(e,t,T,g,{p:U(-.25,.25)});k.burst(e,0,.018,5400,2600,.5,2.4,{a:.0001});yield;
      for(const[F,g,T]of[[118,2,.28],[162,2.8,.27],[219,3.2,.25],[297,3.3,.22],[396,3,.19],[532,2.4,.16],[735,1.7,.13],[1010,1.2,.1]])k.mode(e,0,F*U(.98,1.02),g*.9,T,{gl:.36,gt:.018,a:.0007,p:U(-.2,.2)});yield;yield*k.sub(f,0,.72,40,62,.045,2,.15,.002,1);k.burst(e,0,.16,980,380,.5,3.2,{a:.0005});yield;k.burst(e,0,.06,3200,1500,.5,2.2,{a:.0003});yield;
      for(let i=0;i<24;i++){const t=i?.06*pow(i/24,1.2):0,g=1.2*(1-.4*i/24),p=U(-.8,.8);k.bar(e,t,U(620,1900),g*.5,U(.14,.3),1.05,p);if(i&1)k.tap(e,t,g*.6,U(.8,1.5),p);yield}
      for(let j=0;j<N;j++){const c=[new Float32Array(M)],h=j<6;k.tap(c,.0005,.9,h?U(.7,1.1):U(1.2,1.7));if(h){k.bar(c,.0005,U(560,1150),.8,U(.14,.25),1);k.thud(c,.0005,1,U(.9,1.3),.08)}else{const F=U(1500,3300);for(const[x,g,T]of[[1,1,.16],[1.012,.5,.14],[1.73,.7,.12],[2.33,.6,.1],[3.91,.4,.07],[6.3,.2,.05]])if(F*x<14e3)k.mode(c,.0005,F*x,g*.7,T*U(.7,1.2),{a:.0002})}L.set(c[0],j*M);yield}
      const one=(t,h,g)=>k.mix(d,t,L,(h?U(0,6)|0:6+(U(0,N-6)|0))*M,M,U(.72,1.32),g,U(-.92,.92));
      for(let i=0;i<54;i++){const x=(i+U(0,1))/54,t=.05+(O-.055)*pow(x,.6);one(t,U(0,1)<.3,(.1+.5*x*x)*U(.5,1));if(i%7===6)yield}
      let t=.012,z=0;while(t<D-O-.28){const h=U(0,1)<.34*exp(-t/.8),g=(h?1.1:.85)*(.2+.8*pow(U(0,1),1.3))*exp(-t/.95);one(O+t,h,g);E[(O+t)*SR/H|0]+=g;t+=U(.2,1.8)/(430*exp(-t/.42)+18);if(++z%7===0)yield}
      const A=k.flt(),B=k.flt(),C=k.flt();A.set(110,.8);B.set(330,.8);let s=0,am=0,w=0;for(let i=0;i<n;i++){if((i&63)===0){const u=i/SR,x=u/O;s+=(E[i/H|0]-s)*.05;am=s*1.6*min(1,max(0,(1.6+O-u)/.4));w=x<1?.2*x*x*x:0;if(x<1)C.set(420*pow(4,x),.9);if((i&2047)===1984)yield}const r=k.rn(),y=(A.bp(r)*2.6+B.bp(r)*1.7)*am+(w?C.bp(r)*w:0);d[0][i]+=y;d[1][i]+=y}
      yield*k.lvl(d,0,n,0,.7,4.2);const m=e[0].length,q=f[0].length;for(const h of[0,1]){const a=e[h],l=f[h],c=d[h];for(let i=0;i<m&&o+i<n;i++){c[o+i]=c[o+i]*min(1,.12+i/(.1*SR))+tanh(a[i]*2.6)*min(1,(m-i)/(.4*SR),.5+.5*exp((.09*SR-i)/(.05*SR)))*1.02+(i<q?tanh(l[i]*.9)*.4*min(1,(q-i)/(.3*SR)):0);if((i&4095)===4095)yield}}return yield*k.end(d,.35,1.9)},
    /* 称金子：金币一直倒进去。一圈 2.4 秒 */
    *dao(k){const D=2.4,SR=k.SR,U=k.U,d=k.buf(D+.3,2),N=12,M=.12*SR|0,L=new Float32Array(N*M);for(let j=0;j<N;j++){const c=[new Float32Array(M)],h=j<3;k.tap(c,.0004,.7,h?1:1.5);k.bar(c,.0004,h?U(700,1100):U(1700,3400),.8,h?.1:U(.04,.1),1,0,h?7:5);if(h)k.thud(c,.0004,.7,1.4,.05);L.set(c[0],j*M);yield}
      let t=0,z=0;while(t<D){const h=U(0,1)<.16;k.mix(d,t,L,(h?U(0,3)|0:3+(U(0,N-3)|0))*M,M,U(.8,1.25),(h?.9:.6)*U(.25,1),U(-.6,.6));t+=U(.3,1.7)/105;if(++z%9===0)yield}const a=k.wrap(d,D);yield;const b=k.buf(D,2);yield*k.lop(b,[[420,.7,.3,20,160,.5,.1],[2600,.7,.3,30,240,.5,.08],[6400,.8,.34,40,300,.5,.06]]);yield*k.norm(b,.34);yield*k.norm(a,.9);for(const h of[0,1])for(let i=0;i<a[h].length;i++)a[h][i]+=b[h][i]||0;yield;return yield*k.lvl(a,0,a[0].length,0,.95,1.2)},
    /* 称金子的时候底下那面小鼓一直滚。一圈 1.2 秒，放快就越滚越急 */
    *gun(k){const D=1.2,SR=k.SR,d=k.buf(D+.35),V=[];for(const[f,x,h]of[[152,.42,900],[148,.5,760],[155,.36,980]]){const b=k.buf(.3);yield*k.skin(b,0,f,x,1,.34,h);V.push(b[0])}for(let i=0;i<18;i++)k.mix(d,i*D/18,V[i%3],0,V[0].length,1,(i%3?.62:1)*(1+.1*k.rn()));yield;const a=k.wrap(d,D);return yield*k.lvl(a,0,a[0].length,0,.95,1.5)},
    /* 「两手空空」盖章：低低的「嘭」加木头一声；一枚铜钱孤零零转两圈，越转越快，倒下来 */
    *pb(k){const d=k.buf(2.35,2),e=k.buf(.55,2),U=k.U,SR=k.SR;k.nw(e,0,.0011,1.8);k.nw(e,.0018,.0005,1.2);yield*k.skin(e,0,60,.17,1,.7,780,{b:1.7});k.ms(e,0,1,.01,1.9,[[131,.7,.18],[196,1,.16],[287,1.2,.13],[415,1.2,.1],[610,1.15,.075],[905,.9,.055],[1350,.6,.036],[2050,.35,.022]],{gl:.12,gt:.012,a:.0005});k.burst(e,0,.012,2300,1100,.8,1.5,{a:.0002});yield;yield*k.sub(e,0,.5,48,56,.035,1.8,.1,.003,.45);yield*k.lvl(e,0,e[0].length,.12*SR|0,.95,3.4);for(const h of[0,1])for(let i=0;i<e[h].length;i++)d[h][i]+=e[h][i];yield;
      /* 一枚铜钱掉进空空的盆里：弹四下（时间跟画面里那一枚一样），晃两圈，倒下。盆是空的，所以「嗡」得很清楚 */
      const hit=(t,g,b,p)=>{k.tap(d,t,g*.42,1.5,p);for(const[y,a,T]of[[1,.7,.12],[1.013,.4,.11],[1.73,.5,.09],[2.33,.4,.07],[3.91,.25,.05]])k.mode(d,t,2350*U(.985,1.015)*y,a*g*.8,T,{a:.0002,p});if(b)for(const[f,a,T]of[[587.33,.62,1.5],[590.6,.4,1.35],[1591,.36,.8],[1601,.2,.75],[3025,.16,.4]])k.mode(d,t,f,a*g*b,T,{a:.0012,p:p*.5,c:f>588&&f<600})};
      for(const[t,g,p]of[[.27,.4,.12],[1.037,.27,-.06],[1.337,.17,.05],[1.453,.11,0]]){hit(t,g,1,p);yield}
      let t=1.55,h=.066,i=0;while(t<1.97&&i<40){hit(t,.062*(1-.35*(t-1.55)/.42)*(i&1?.75:1),0,.12*sin(t*24));t+=h;h=Math.max(.014,h*.88);i++;if(i&1)yield}hit(2,.12,.35,0);yield;return yield*k.end(d,.2,.7)},
    /* 房间的回音：石头大厅，硬硬的几面墙先弹回来，尾巴比木头房间长一点 */
    *ir(k){const sr=k.SR,T=1.05,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3200/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*5.4)+a*.55*exp(-t*4.6)+(x-b)*.34*exp(-t*13))*(1-exp(-t/.028))*.5;if((i&8191)===0)yield}
        for(const[t,g,f]of h?[[.0094,.82,1],[.0157,.62,.9],[.0262,.56,.7],[.0391,.44,.6],[.0587,.36,.5],[.0913,.25,.4]]:[[.0081,.84,1],[.0181,.6,.9],[.0239,.57,.7],[.0428,.42,.6],[.0551,.38,.5],[.0982,.25,.4]]){const i0=t*sr|0,m=sr*.0008/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.35|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *wu(k){const d=k.buf(7.3,2);yield*k.lop(d,[[92,.7,.9,1,5,.6,.15],[205,.7,.7,1,6,.7,.2],[460,.8,.3,1,7,.8,.25],[1050,.9,.08,1,8,.9,.25],[2700,.8,.02,2,10,1,.2]]);return yield*k.norm(d)},
    /* 小铜铃，一声就停：两个差一点点的音慢慢晃，上面几个音不成倍数，所以是铃，不是哔声 */
    *ling(k){const d=k.buf(.95,2);for(const[x,g,T,p]of[[1,.8,.8,-.1],[1.0038,.45,.74,.2],[2.74,.6,.5,.15],[2.757,.35,.44,-.2],[5.2,.34,.26,-.1],[8.3,.16,.13,.1]]){k.mode(d,0,1046.5*x,g*.7,T,{a:.0004,p});yield}k.nw(d,0,.00003,.8);k.burst(d,0,.003,7000,4500,.8,.7,{a:.00006});k.ms(d,0,1,0,.34,[[420,1,.035],[930,.8,.022]],{a:.0003});return yield*k.end(d,.25)},
    /* 很重的金砖落在塔顶：「咚锵」，坐稳之前再碰两下 */
    *dun(k){const U=k.U;return yield*k.ev('dun',2,.08,2.3,function*(d,t,s){const r=[1,.94,1.07][s];k.nw(d,t,.0009,1.9);k.nw(d,t+.0016,.0005,1.4);k.thud(d,t,1.4,1.05*r,.14);yield;k.burst(d,t,.05,980,400,.6,1.9,{a:.0006});k.tap(d,t,1.4,.85);yield;k.bar(d,t,[790,742,846][s],1.15,.46,.95,-.1);yield;k.bar(d,t+.0006,[1130,1210,1060][s],.75,.36,1,.15);yield;yield*k.sub(d,t,.4,58,62,.03,1.8,.075,.002,.5);
        for(const[u,g]of[[.031,.45],[.052,.22]]){k.tap(d,t+u*r,g,1,U(-.3,.3));k.bar(d,t+u*r,U(950,1300),g*.8,.24,.95,U(-.2,.2),6);k.thud(d,t+u*r,g*.7,1.3,.05);yield}})},
    /* 大锣：敲下去低，慢慢才亮起来 */
    *luo(k){const d=k.buf(5.8,2);yield*k.bank(d,0,SSnd.gong(k,1,{br:2.2,lo:2}),.03,.22,.012);return yield*k.end(d,2.6,1.5)},
    /* 编钟：扁钟余音短；旁边贴一个差一点点的，会轻轻晃 */
    *zl(k){return yield*SSnd.zhong(k,220,2.6)},
    *zh(k){return yield*SSnd.zhong(k,880,1.9)},
    *gu(k){return yield*k.ev('gu',1,.1,1.6,(d,t,s)=>k.skin(d,t,[72,71,73][s],[.16,.24,.1][s],1,1.2,[680,780,620][s]))},
    *zg(k){return yield*k.ev('zg',1,.04,0,(d,t,s)=>k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]))},
    /* 一排鼓一起擂 */
    *zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
      yield*k.sub(d,0,.6,44,62,.04,2.4,.12,.002,.36);return yield*k.end(d,.2,1.3)},
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    /* 唢呐两支，高低八度：哨片开合很窄，所以又亮又冲；铜碗口自己有共振；音跟音滑过去，长音慢慢抖 */
    *suo(k){const SR=k.SR,{e}=SSnd.W,d=k.buf(e+2.2,2),N=SSnd.W.N.map(a=>[a[0],a[1],440*pow(2,(a[2]-69)/12)]);
      for(const[dt,df,p,g,m]of[[0,1,-.3,.72,1],[.011,.5012,.3,1,.8]]){const A=k.flt(),B=k.flt(),C=k.flt(),H=k.flt(),LP=k.flt(),w=k.wob(30,90,6);H.set(420,.8);LP.set(9500,.6);let ph=0,ph2=.16,f=N[0][2]*.8,am=0,j=0,st=0,vb=0,go=0,tg=0;const n=d[0].length,gl=g*min(1,1-p),gr=g*min(1,1+p),saw=(x,s)=>{let y=2*x-1;if(x<s){const a=x/s;y-=a+a-a*a-1}else if(x>1-s){const a=(x-1)/s;y-=a*a+a+a+1}return y};
        for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR-dt;while(j<N.length-1&&t>=N[j+1][0])j++;const[t0,T,F]=N[j],u=t-t0;go=0;if(u>=0&&u<T+.04){const last=j===N.length-1;f+=(F*(1-(T>.25?.07*exp(-u/.04):0))-f)*(j&&N[j][0]-(N[j-1][0]+N[j-1][1])<.03?.09:.3);vb+=6.28318*(5.6+.7*min(1,u))*32/SR;const V=min(1,max(0,(u-.14)/.3));go=(.8+.2*exp(-u/.05))*(1+.1*V*sin(vb+1))*(u<.02?u/.02:1)*(u>T?max(0,1-(u-T)/.04):1);tg=f*df*(1+(last?.016:.011)*V*sin(vb)+.0022*w(i/n))}st=tg/SR;const br=.55+.45*go;A.set((1080+90*go)*m,2.6);B.set(3050*m*(.96+.05*go),3.4);C.set(5200*m,2.6);if((i&4095)===4064)yield}
          am+=(go-am)*.012;ph+=st;if(ph>=1)ph-=1;ph2=ph+.17;if(ph2>=1)ph2-=1;const x=(saw(ph,st)-saw(ph2,st))*.5*am+k.rn()*.02*am,y=LP.lp(H.hp(x*.22+A.bp(x)*1.25+B.bp(x)*1.05+C.bp(x)*.4));d[0][i]+=y*gl;d[1][i]+=y*gr}yield}return yield*k.end(d,.3)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    /* 玉轻轻放下：先一个角，再坐稳 */
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    /* 木珠一格 */
    *zhu(k){return yield*k.ev('zhu',1,.02,0,function*(d,t,s){for(const[u,g]of[[0,.3],[.009,1]]){k.ms(d,t+u,1,.03,g,[[610,.5,.045],[1090,1,.036],[1660,.75,.027],[2480,.45,.018],[3700,.2,.011]],{a:.0003});k.burst(d,t+u,.005,3600,2400,.9,.5*g,{a:.0001})}})},
    *mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return yield*k.end(d,.05)},
    *fan(k){const U=k.U;return yield*k.ev('fan',2,.05,0,function*(d,t,s){const E=U(.085,.1);k.burst(d,t,.07,2200,4600,.7,.5,{a:.07});for(let i=0;i<40;i++){const x=pow(U(0,1),.7),f=U(1600,6400);k.burst(d,t+x*E,U(.0015,.006),f,f*.85,1.1,U(.1,.5)*(.3+.7*x),{a:.0002,p:x*1.2-.6})}k.burst(d,t+E,.016,2400,1300,.7,.9,{a:.0004});k.burst(d,t+E,.035,700,380,.8,.5,{a:.0007})})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)},
  }})();
  /* 一口编钟：f 主音，D 几秒散 */
  static*zhong(k,f,D){const d=k.buf(D),U=k.U;for(const[x,g,T]of[[1,1,1],[1.0038,.42,.9],[1.19,.07,.5],[2.08,.46,.62],[2.091,.18,.55],[2.92,.34,.42],[4.1,.22,.3],[5.36,.13,.21],[6.71,.08,.15],[8.3,.05,.1]]){k.mode(d,0,f*x,g*.8,T*D*.88,{a:.0007});yield}k.burst(d,0,.02,Math.min(3200,f*4),Math.min(2000,f*2.6),1,.3,{a:.0003});k.ms(d,0,1,0,.26,[[318,1,.05],[702,.8,.035],[1240,.5,.022]],{a:.0004});return yield*k.end(d,.2)}
}
const KEY='yb1',NMAX=8;
const S={n:2,nm:[],snd:1,md:1,g:null,end:0,pb:0,hm:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>{const m=(S.nm[i]||'').trim();return m||(S.g&&S.g.n===1||!S.g&&S.n===1?'你':CJK[i]+'号')};
const newGame=(n,m=n===1?1:S.md)=>({n,md:m,rd:0,ht:0,sd:Array.from({length:m},()=>fair(4294967296)),R:Array.from({length:m},()=>Array(n).fill(null)),ph:'ready',nw:0});
const heatL=(g,rd=g.rd)=>{const o=[];let i=0;for(const k of heatsOf(g.n)){o.push(Array.from({length:k},(_,j)=>i+j));i+=k}return rd&1?o.reverse():o};
const upNow=g=>heatL(g)[g.ht],laneW=g=>g.n<=2?2:4;
function rainOf(g){const O=makeRain(g.sd[g.rd],laneW(g));if(g.ht&1)for(const o of O){o.u=-o.u;o.m=9-o.m}return O}
const sumA=(g,i)=>{const t=newAcc();for(const r of g.R){const a=r[i];if(!a)continue;for(const k of['v','c','y','b','m','f'])t[k]+=a[k];t.mc=Math.max(t.mc,a.mc)}return t};
const isLast=g=>g.rd===g.md-1&&g.ht===heatsOf(g.n).length-1;
function closeHeat(g,L){upNow(g).forEach((i,k)=>{const a=Object.assign(newAcc(),L[k]);a.co=0;g.R[g.rd][i]=a});g.nw=0;if(isLast(g)){g.ph='end';if(g.n===1){const v=g.R[0][0].v;if(v>S.pb){g.nw=S.pb?1:2;S.pb=v}}}else g.ph='rank'}
function nextHeat(g){if(g.ph!=='rank')return;if(++g.ht>=heatsOf(g.n).length){g.ht=0;g.rd++}g.ph='ready'}
function okGame(g){try{if(!g||!isInt(g.n,1,NMAX)||(g.md!==1&&g.md!==3)||(g.n===1&&g.md!==1)||!['ready','rank','end'].includes(g.ph))return null;const H=heatsOf(g.n).length;if(!isInt(g.rd,0,g.md-1)||!isInt(g.ht,0,H-1)||!Array.isArray(g.sd)||g.sd.length!==g.md||!g.sd.every(v=>isInt(v,0,4294967295))||!Array.isArray(g.R)||g.R.length!==g.md)return null;
 const okA=a=>a&&typeof a==='object'&&['v','c','y','b','m','f','mc'].every(k=>isInt(a[k],0,99999)),o={n:g.n,md:g.md,rd:g.rd,ht:g.ht,sd:g.sd.slice(),R:[],ph:g.ph,nw:g.nw===1||g.nw===2?g.nw:0};
 for(let r=0;r<g.md;r++){const L=heatL(g,r),row=g.R[r];if(!Array.isArray(row)||row.length!==g.n)return null;const n=[];for(let i=0;i<g.n;i++){const h=L.findIndex(l=>l.includes(i)),done=r<g.rd||r===g.rd&&(h<g.ht||h===g.ht&&g.ph!=='ready');if(done!==!!row[i])return null;if(done&&!okA(row[i]))return null;n[i]=done?Object.assign(newAcc(),Object.fromEntries(['v','c','y','b','m','f','mc'].map(k=>[k,row[i][k]]))):null}o.R.push(n)}
 if((g.ph==='end')!==isLast(g)&&g.ph!=='ready')return null;return o}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,NMAX)?k.n:2;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.md=o.md===3?3:1;S.pb=isInt(o.pb,0,9999)?o.pb:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.g=okGame(o.g)})();

let mode='boot',busy=false,NOW=0,LZ=7.6,ARC=2.4;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={ts:1,shake:0,shT:0,wt:0,po:0,az:0,tn:0,bk:0,st:0};
const LT={amb:1,key:1,bk:1,r:4};
const GOLDC=[1,.60,.20],REDC=[1,.10,.04];
const mood=(amb,key,bk,r=4)=>Object.assign(LT,{amb,key,bk,r});
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const panOf=x=>clamp(proj([x,1,0])[0]*2-1,-1,1);
const LNS=[],XH=2.21;
const SEATS=k=>k===1?[[0,1]]:k===2?[[0,1],[0,-1]]:k===3?[[-XH,1],[XH,1],[0,-1]]:[[-XH,1],[XH,1],[XH,-1],[-XH,-1]];
let RAIN=[];const LO=[],POOL=[];
const solo=()=>LNS.length===1;
const hs=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)};
function setLanes(who,w){LNS.length=0;const q=LANE[w];SEATS(who.length).forEach(([x0,s],k)=>{LNS.push({i:who[k],k,s,x0,w,R:q.R,L:q.x,x:0,tx:0,v:0,px:0,a:newAcc(),st:0,nx:0,sq:new Spr(0,420,16),g:0,br:0,f:0,ft:0,pid:null,ok:0,tp:[]})});for(const l of LNS){let t=TIPS.map((p,i)=>[i,p]).filter(([,p])=>p[2]*l.s>.15&&(!l.x0||p[0]*l.x0>-.5));if(t.length<8)t=TIPS.map((p,i)=>[i,p]);l.tp=t.map(v=>v[0])}}
const wx=l=>l.x0+l.s*l.x;
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;PT.length=0;LO.length=0;RG.length=0;RAIN=[];for(const l of LA)l.i=0;Object.assign(A,{ts:1,shake:0,wt:0,st:0,sw:0,snow:0});Object.assign(V,{ray:0,rad:0,ca:0,dg:0,fade:1,dim:1});V.wv[3]=0;Object.assign(TR,{on:true,sh:0,bt:0,gl:0});CK.on=false;CK.gv=false;WG.on=false;HM.on=false;BR.length=0;lanes(0);for(const b of BW)Object.assign(b,{on:false,y:0,sq:0,g:0,h:0,br:0,tl:[0,0]});sfx.stopg()}
function cutTo(f,a=.14,b=.36){busy=true;seq().tw(0,a,k=>{V.fade=1-k},EZ.in2).at(a+.01,()=>{f();busy=true;CM.k=null;V.fade=0;seq().tw(0,b,k=>{V.fade=k},EZ.out2).at(.05,()=>{busy=false})})}
function start(n){S.n=n;S.hm=0;S.g=newGame(n);save();cutTo(()=>{ui.hide();toReady()})}
function enter(){const g=S.g;S.hm=0;if(g.ph==='rank'){nextHeat(g);save();toReady()}else if(g.ph==='ready')toReady();else{fresh();setLanes(upNow(g),laneW(g));rowSet(1);A.po=V.t;setM('over')}}
function toReady(){const g=S.g;fresh();awake(true);setLanes(upNow(g),laneW(g));RAIN=rainOf(g);fillO(RAIN);laneUp();mood(1,1,1,5);setM('ready');ui.lanes();placeB()}
function laneUp(){const w=LNS.length?LNS[0].w:2;if(solo())lanes(0);else lanes(w===2||LNS.length===2?2:4,LZ,w===2?4.4:2.18,.8);for(const b of BW)b.on=false;for(const l of LNS)Object.assign(BW[l.k],{on:true,r:l.R,a:l.s<0?PI:0,c:l.k,f:l.f,h:0,y:0})}
function holdOn(k){const l=LNS[k];if(!l||mode!=='ready'||l.ok)return;l.ok=1;const n=LNS.filter(q=>q.ok).length;sfx.hold(n-1,panOf(wx(l)));haptic(12);l.g=1;l.sq.v=5;ring(l,14);ui.okd(l);if(n===LNS.length&&!busy){busy=true;const g=S.g;later(.42,()=>{busy=false;if(mode==='ready'&&S.g===g)toPlay()})}}
const CK={on:false,t:0,gv:false,cd:0,la:-1,lw:0,sec:-1,bg:false,gg:false,beat:-1};
function toPlay(){Object.assign(CK,{on:true,t:-1.72,gv:false,cd:4,la:-1,lw:0,sec:-1,bg:false,gg:false,beat:-1});setM('play');A.sw=.5}
const LEAD=()=>Math.min(.05,clamp(sfx.lag()||0,0,.35));
function clock(dt){if(!CK.on)return;const o=CK.t,g=LEAD();let r=1;if(CK.gv){const a=sfx.at(1);if(typeof a==='number'&&isFinite(a)){if(a===CK.la)CK.lw+=dt;else{CK.lw=0;CK.la=a}if(CK.lw<.2){const d=a-g-CK.t;if(d>.25)CK.t=a-g-.03;else r=clamp(1+d*4,.4,1.7)}}}CK.t+=dt*r;const t=CK.t;
 for(let k=3;k>=1;k--)if(CK.cd>k&&t+g>=-k*.5){CK.cd=k;sfx.count(k);const e=4-k;later(Math.max(0,-k*.5-t),()=>{ui.count(k);A.shake=Math.max(A.shake,.002*e);A.sw=Math.max(A.sw,.4+.2*e);haptic(10+4*e)})}
 if(!CK.gv&&t+g>=0){CK.gv=true;sfx.groove()}
 if(o<0&&t>=0)ui.count(0);
 const s=t<0?-1:t<8?0:t<18?1:t<24?2:3;if(s!==CK.sec){CK.sec=s;if(s>0)A.sw=1;if(s===3)stormOn()}
 if(t>=0){const q=SEC[s],b=q.d*(s===3?4:2),i=Math.floor((t-q.t)/b),ph=(t-q.t)/b-i;TR.bt=Math.exp(-ph*5)*(.45+.18*s);if(i!==CK.beat){CK.beat=i;A.bk=1}}
 if(!CK.bg){const b=RAIN.find(q=>q.k===KB);if(b&&t+g>=b.t-2.2){CK.bg=true;sfx.bigfly();ui.big()}}
 if(!CK.gg&&t+g>=DUR){CK.gg=true;sfx.gong()}
 if(t>=DUR)toStop()}
function stormOn(){sfx.storm();ui.storm();mood(1.18,1.25,1.2,3);A.snow=1;A.shake=Math.max(A.shake,.014);haptic([30,30,60]);for(let j=0;j<60;j++){const a=R(0,TAU),v=R(2,8);emit({k:1,x:Math.sin(a)*R(.5,2.4),y:R(3,6.4),z:Math.cos(a)*R(.5,2.4),vx:Math.sin(a)*v,vy:R(1,7),vz:Math.cos(a)*v,g:8,dr:.9,s:R(.05,.10),c:[1.5,1,.38],L:R(1,2.4),w:R(-14,14),fo:.7})}}
function judge(){const t=CK.t+LEAD();let bg=0,bp=0;for(const l of LNS){while(l.nx<RAIN.length&&RAIN[l.nx].t<=t&&!RAIN[l.nx].z){const o=RAIN[l.nx++],hit=o.t>=l.st&&caught(o,l.x,l.w),v=score(l.a,o,hit);landed(l,o,hit,v);if(o.k===KB&&hit){bg++;bp+=panOf(wx(l))}}}
 if(bg)sfx.big(bp/bg);else if(LNS.some(l=>l.bm)){sfx.bigmiss(0);A.shake=Math.max(A.shake,.016)}for(const l of LNS)l.bm=0}
const itemX=(l,o)=>l.x0+l.s*o.u*l.L;
function landed(l,o,hit,v){const X=itemX(l,o),Z=l.s*LZ,p=panOf(X),y=l.R*.9,sc=l.w===4?.82:1;
 if(o.k===KF){if(hit){l.st=o.t+.6;l.br=1;l.sq.v=-15;l.ft=heapOf(l.a.v);sfx.iron(p);haptic([50,30,50]);A.shake=Math.max(A.shake,.016);ui.plus(l,v?String(v).replace('-','−'):'空',1);ui.sc(l);V.dg=Math.max(V.dg,.22);
   const n=Math.min(16,6-v);for(let j=0;j<n;j++){const a=R(0,TAU),q=R(1.5,5);loose(j%4===3?KI:KC,[wx(l)+Math.sin(a)*l.R*.5,y+.2,Z+Math.cos(a)*l.R*.5],[Math.sin(a)*q,R(4,9),Math.cos(a)*q+l.s*1.5],{L:R(.7,1.1),s:sc})}
   loose(KF,[X,y+.4,Z],[(o.u*l.L>l.x?1:-1)*l.s*R(2.5,4),R(5,7),l.s*4.5],{L:.9,s:sc});smoke(X,y+.2,Z,9);spark([X,y,Z],22,6,[2.4,1.1,.4])}
  else loose(KF,[X,y,Z],[0,-8,l.s*1.2],{L:.8,s:sc,i:1});return}
 if(!hit){const d=(X-wx(l)),e=Math.abs(d)-l.R,rim=e>0&&e<.30*l.R&&o.k!==KB;if(o.k===KB){l.bm=1;loose(KB,[X,y,Z],[0,-9,l.s*.6],{L:1.5,s:sc,i:1});return}
  loose(o.k,[X,y,Z],rim?[Math.sign(d)*R(2,3.6),R(1.6,3.4),l.s*R(.5,2)]:[R(-.5,.5),-8,l.s*R(1,2.6)],{L:rim?.85:.62,s:sc,i:1});return}
 l.ft=heapOf(l.a.v);ui.sc(l);const m=o.m+(l.a.co>=20?5:0);
 if(o.k===KC){l.g=Math.max(l.g,.45);l.sq.v-=1.6;sfx.coin(m,p,o.x);if(PT.length<700)spark([X,y+.1,Z],3+o.x,2.6,[2.3,1.4,.5])}
 else if(o.k===KI){l.g=Math.max(l.g,.85);l.sq.v-=5;sfx.ingot(m,p,o.x);ui.plus(l,'+'+v);if(solo())haptic(7);if(PT.length<700)spark([X,y+.1,Z],9,4.2,[2.5,1.5,.55])}
 else{l.g=1;l.sq.v-=16;haptic([30,20,70]);A.shake=Math.max(A.shake,.034);TR.sh=Math.max(TR.sh,.55);ui.plus(l,'+'+v,2);wave([X,y,Z],solo()?.034:.018,.6,solo()?1:.62);lamp(l.k%4,[X,2.2,Z],[1,.66,.28],0,.6);const q=l.k%4;seq().tw(0,.9,k=>{LA[q].i=17*(1-k)*(1-k)});spark([X,y,Z],56,9,[2.7,1.65,.6]);
  for(let j=0;j<44;j++){const a=j/44*TAU+R(-.05,.05),w=R(9,11);emit({k:3,x:X+Math.sin(a)*l.R,y:.12,z:Z+Math.cos(a)*l.R,vx:Math.sin(a)*w,vy:R(0,.5),vz:Math.cos(a)*w,g:1,dr:2.6,s:R(.03,.06),c:[2.6,1.6,.55],L:R(.28,.5),st:1.6})}
  for(let j=0;j<11;j++){const a=j/11*TAU+R(-.25,.25),w=R(1.2,3.4);loose(j%4===3?KI:KC,[wx(l)+Math.sin(a)*l.R*.35,y+.25,Z+Math.cos(a)*l.R*.35],[Math.sin(a)*w,R(6.5,11),Math.cos(a)*w],{L:R(.75,1.05),s:sc*.9})}
  for(let j=0;j<26;j++){const a=R(0,TAU),w=R(1,5);emit({k:1,x:X+Math.sin(a)*.4,y:y+.2,z:Z+Math.cos(a)*.4,vx:Math.sin(a)*w,vy:R(4,10),vz:Math.cos(a)*w,g:8,dr:.9,s:R(.05,.10),c:[1.4,.94,.36],L:R(1,2.2),w:R(-14,14),fo:.7})}}
 sink(l,o,X,sc);if(l.a.co&&l.a.co%10===0){sfx.combo(l.a.co/10-1,p);ui.combo(l)}}
const heapOf=v=>1.3*(1-Math.exp(-v/150));
function sink(l,o,X,sc){LO.push({id:o.i+l.k*400,k:o.k,bw:l.k,p:[X-wx(l),l.R*.9,0],v:[0,-9,0],q:poseQ(l,o,1,[0,0,0,1]),w:[0,0,0],s:sc,l:0,L:o.k===KB?.5:.07,g:0,b:0,hd:0})}
let lid=0;
function loose(k,p,v,o={}){if(LO.length>190)LO.shift();const a=R(0,TAU),z=R(-1,1),n=Math.sqrt(1-z*z),w=k===KC?R(9,20):k===KF?R(5,9):R(4,9);LO.push(Object.assign({id:2000+(lid=(lid+1)%5000),k,p,v,q:[Math.sin(a)*.38,z*.38,Math.cos(a)*.38,.85],w:[Math.sin(a)*n*w,z*w,Math.cos(a)*n*w],s:1,l:0,L:1,g:26,b:0,hd:0,i:0},o))}
function spark(p,n,v,c){for(let j=0;j<n;j++){const a=R(0,TAU),q=v*R(.25,1);emit({k:3,x:p[0]+Math.sin(a)*.3,y:p[1],z:p[2]+Math.cos(a)*.3,vx:Math.sin(a)*q,vy:R(.3,1)*v,vz:Math.cos(a)*q,g:16,dr:1,s:R(.02,.05),c,L:R(.2,.55),st:1.3})}}
function smoke(x,y,z,n){for(let j=0;j<n;j++)emit({k:2,x:x+R(-.4,.4),y:y+R(0,.4),z:z+R(-.4,.4),vx:R(-1,1),vy:R(.6,2.2),vz:R(-1,1),dr:2,s:R(.25,.5),gr:R(.6,1.2),c:[.05,.045,.042],a:.5,L:R(.7,1.4),fi:.05,fo:.9,w:R(-.8,.8)})}
function ring(l,n){const X=wx(l),Z=l.s*LZ;for(let j=0;j<n;j++){const a=j/n*TAU+R(-.1,.1);emit({k:3,x:X+Math.sin(a)*l.R,y:l.R*.9,z:Z+Math.cos(a)*l.R,vx:Math.sin(a)*3,vy:R(1.5,3.5),vz:Math.cos(a)*3,g:12,dr:1.2,s:R(.02,.045),c:[2.4,1.4,.5],L:R(.25,.5)})}}
const tmpP=[0,0,0],tmpQ=[0,0,0,1];
function poseP(l,o,s,p){const T=o.k===KB?[0,TOPY,0]:TIPS[l.tp[Math.floor(hs(o.i,l.k+1)*l.tp.length)]],X=itemX(l,o),Z=l.s*LZ,Y=l.R*.9,e=1-Math.pow(1-Math.min(1,s*1.28),2.3),z=s<1?mix(s,s*s*(3-2*s),.35):s,h=ARC*(o.k===KB?solo()?1.05:1.5:.82+.36*hs(o.i,9));p[0]=mix(T[0],X,e);p[1]=mix(T[1],Y,s)+4*h*s*(1-s);p[2]=mix(T[2],Z,z);return p}
const qm=(a,b,o)=>{const x=a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],y=a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],z=a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],w=a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2];o[0]=x;o[1]=y;o[2]=z;o[3]=w;return o};
const q1=[0,0,0,1],q2=[0,0,0,1],rx=(a,o)=>{o[0]=Math.sin(a/2);o[1]=o[2]=0;o[3]=Math.cos(a/2);return o},ry=(a,o)=>{o[1]=Math.sin(a/2);o[0]=o[2]=0;o[3]=Math.cos(a/2);return o},rz=(a,o)=>{o[2]=Math.sin(a/2);o[0]=o[1]=0;o[3]=Math.cos(a/2);return o};
function poseQ(l,o,s,q){const T=(s-1)*o.f,h=hs(o.i,4),d=hs(o.i,5)<.5?-1:1,f=solo();
 if(o.k===KF){rx(T*5*d,q);return qm(q,ry(T*3+h*6,q2),q)}
 ry(l.s<0?PI:0,q);
 if(o.k===KC){// 平放的时候：钱面朝天，歪着转；一个人玩：钱面朝着人，自己打转
  if(f){qm(q,ry(T*(6+4*h)*d+h*TAU,q2),q);return qm(q,rx(PI/2,q2),q)}
  qm(q,ry(T*(2.6+2*h)*d+h*TAU,q2),q);qm(q,rx(.78*Math.sin(T*(5+2*h)+h*9),q2),q);return qm(q,ry(-T*(2.6+2*h)*d-h*TAU,q2),q)}
 const w=o.k===KB?.6:1;qm(q,rx(f?.30+.22*Math.sin(T*4+h*9)*w:-1.02+.34*Math.sin(T*4.2+h*9)*w,q2),q);qm(q,rz(.30*Math.sin(T*3.4+h*5)*w,q2),q);return qm(q,ry((f?.75:.5)*Math.sin(T*2.8*d+h*7)*w,q2),q)}
const TOPY=6.2;
function fillO(O){let i=O.length;for(let t=DUR;t<DUR+1;t+=solo()?.018:LNS.length>2?.040:.026)O.push({t:t+Math.random()*.02,k:Math.random()<.24?KI:KC,m:0,u:Math.random()*2-1,f:1,s:3,x:0,i:i++,z:1})}
function putI(k,p,q,s,g,a,id=0){const n=IT.length;if(n>=320)return;const o=POOL[n]||(POOL[n]={k:0,p:[0,0,0],q:[0,0,0,1],s:1,g:0,a:1,id:0});o.id=id;o.k=k;o.p[0]=p[0];o.p[1]=p[1];o.p[2]=p[2];o.q[0]=q[0];o.q[1]=q[1];o.q[2]=q[2];o.q[3]=q[3];o.s=s;o.g=g;o.a=a;IT.push(o)}
const TINY=[{x:0,z:0,r:1,k:0,t:0,a:1}];
function flying(){IT.length=0;RG.length=0;if(CK.on){const t=CK.t;for(const l of LNS){const sc=l.w===4?.82:1;for(let j=l.nx;j<RAIN.length;j++){const o=RAIN[j];if(o.t-2.2>t)break;const s=(t-o.t+o.f)/o.f;if(s<0)continue;poseP(l,o,s,tmpP);poseQ(l,o,s,tmpQ);putI(o.k,tmpP,tmpQ,sc*Math.min(1,.35+s*5),o.x===2||o.z?.5:0,1,o.i+l.k*400);
   if(s>(o.k===KB?.2:.42)&&!o.z&&(o.x===1||o.k===KI)&&RG.length<30)RG.push({x:itemX(l,o),z:l.s*LZ,r:KR(o.k)*sc*(o.k===KB?1.3:1.15),k:o.k,t:clamp((s-.42)/.58),a:clamp((s-.42)*5)*(o.k===KF?1:.85)})}}}
 for(const o of LO){if(o.bw!=null){const l=LNS[o.bw];if(!l)continue;tmpP[0]=o.p[0]+wx(l);tmpP[1]=o.p[1];tmpP[2]=l.s*LZ;putI(o.k,tmpP,o.q,o.s,.6,1,o.id)}else putI(o.k,o.p,o.q,o.s,o.gw||0,clamp((o.L-o.l)/.16),o.id)}putBR()}
const BR=[];let brN=0;
function backRain(dt){const on=A.snow&&solo()&&CK.on||mode==='win'&&A.wt>.56,n=on?96:0;brN+=dt*(on?90:0);while(brN>1){brN--;if(BR.length<n)BR.push({k:Math.random()<.26?KI:KC,x:R(-9.5,9.5),z:R(-13,-2.8),y:R(13,19),v:R(8,13),a:R(0,TAU),w:R(3,8)*(Math.random()<.5?-1:1),id:8000+BR.length})}
 for(let i=BR.length-1;i>=0;i--){const o=BR[i];o.y-=o.v*dt;o.a+=o.w*dt;if(o.y<.1){if(on){o.y=R(14,18);o.x=R(-9.5,9.5)}else{BR[i]=BR[BR.length-1];BR.pop();continue}}}}
function putBR(){for(const o of BR){tmpP[0]=o.x;tmpP[1]=o.y;tmpP[2]=o.z;ry(o.a,tmpQ);qm(tmpQ,rx(o.k===KC?PI/2+.4:.4,q2),tmpQ);putI(o.k,tmpP,tmpQ,1,.12,1,o.id)}}
const REST=[.027,.2375,.55,.335];
function stepLO(dt){for(let i=LO.length-1;i>=0;i--){const o=LO[i];if(o.hd>0){o.hd-=dt;continue}o.l+=dt;if(o.l>=o.L){LO[i]=LO[LO.length-1];LO.pop();continue}
 if(o.bw!=null){if(o.k===KB){o.p[1]=Math.max(o.p[1]-dt*4,.62*LNS[o.bw].R+.25)-dt*.5;o.p[0]*=Math.exp(-dt*9)}else o.p[1]+=o.v[1]*dt;continue}
 o.v[1]-=o.g*dt;for(let j=0;j<3;j++)o.p[j]+=o.v[j]*dt;const h=o.h||REST[o.k]*o.s,w=o.w,q=o.q,x=q[0],y=q[1],z=q[2],c=q[3],hf=dt*.5;q[0]+=hf*(w[0]*c+w[1]*z-w[2]*y);q[1]+=hf*(w[1]*c+w[2]*x-w[0]*z);q[2]+=hf*(w[2]*c+w[0]*y-w[1]*x);q[3]-=hf*(w[0]*x+w[1]*y+w[2]*z);
 if(o.b>1||o.b&&o.k!==KC){const e=1-Math.exp(-dt*14),l=Math.hypot(q[1],q[3])||1;if(o.k!==KF){q[0]*=1-e;q[2]*=1-e;q[1]=mix(q[1],q[1]/l,e);q[3]=mix(q[3],q[3]/l,e)}}
 const n=1/(Math.hypot(q[0],q[1],q[2],q[3])||1);q[0]*=n;q[1]*=n;q[2]*=n;q[3]*=n;
 if(o.p[1]<h&&o.v[1]<0){o.p[1]=h;const v=-o.v[1];if(!o.b&&o.i){const p=panOf(o.p[0]);if(o.k===KF){sfx.ironmiss(p);A.shake=Math.max(A.shake,.005)}else if(o.k!==KB)sfx.miss(o.k,p)}o.b++;o.v[1]=v<1.4?0:v*(o.k===KC?.40:o.k===KF?.22:.24);const f=o.b>3?.4:.72;o.v[0]*=f;o.v[2]*=f;for(let j=0;j<3;j++)w[j]*=.62;if(o.b===1&&v>7&&o.i&&PT.length<700)spark([o.p[0],.05,o.p[2]],o.k===KF?8:o.k===KB?30:2,o.k===KB?6:2.4,[2.2,1.3,.5])}}}
function placeB(){for(const l of LNS){const b=BW[l.k];if(!b.on)continue;b.p[0]=wx(l);b.p[1]=l.s*LZ}}
function bowls(dt){if(!LNS.length||WG.on||!(FLATM.includes(mode)||solo()&&(mode==='win'||mode==='over')))return;for(const l of LNS){const b=BW[l.k],t=clamp(l.tx,-l.L,l.L),o=l.x;l.x+=(t-l.x)*(1-Math.exp(-dt*34));l.v=mix(l.v,(l.x-o)/Math.max(dt,1e-3),1-Math.exp(-dt*26));const sh=l.br>0?Math.sin(V.t*46)*.10*l.br:0;b.p[0]=wx(l)+sh;b.p[1]=l.s*LZ;b.tl[0]=0;b.tl[1]=clamp(-l.s*l.v*.016,-.30,.30)+sh*.9;l.sq.step(dt);b.sq=clamp(l.sq.x,-1,1);l.g*=Math.exp(-dt*7);b.g=l.g;l.br=Math.max(0,l.br-dt/.6);b.br=l.br;l.f+=(l.ft-l.f)*(1-Math.exp(-dt*10));b.f=l.f}}
function toStop(){const g=S.g;flying();const F=IT.map(o=>({id:o.id,k:o.k,p:o.p.slice(),q:o.q.slice(),s:o.s}));CK.on=false;LO.length=0;RG.length=0;haptic([80]);mood(.72,.8,.5,14);TR.bt=0;
 for(const o of F){if(LO.length>240)break;const a=R(0,TAU);LO.push({id:o.id,k:o.k,p:o.p,v:[R(-.6,.6),-13,R(-.6,.6)],q:o.q,w:[Math.sin(a)*5,R(-3,3),Math.cos(a)*5],s:o.s,l:0,L:R(1.9,2.3),g:34,b:0,hd:.52,i:0,gw:.35})}
 closeHeat(g,LNS.map(l=>l.a));save();if(solo())LNS[0].tx=0;A.shake=Math.max(A.shake,.012);A.snow=0;setM('stop');ui.stop();busy=true;
 later(.52,()=>{sfx.drop();mood(1,1,1,9);haptic([20,40,24]);later(.24,()=>{A.shake=Math.max(A.shake,.026);A.sw=.6;haptic([70,30,40])})});
 later(g.n===1?1.75:1.9,()=>{busy=false;if(S.g!==g)return;if(g.n===1)toOver();else toWeigh()})}
const WG={on:false,t:0,T:4.4,v:[],mx:1,q:0,dn:[],od:[],ln:0,lw:-1,end:false,mv:0},HMAX=7.6;
const rowX=(k,n)=>(k-(n-1)/2)*(n>3?2.12:n>2?2.4:2.8),ROWZ=4.6;
const cmpA=(g,i)=>g.md>1&&g.rd===g.md-1?sumA(g,i):g.R[g.rd][i];
function rowSet(h){const g=S.g,n=LNS.length;LNS.forEach((l,k)=>{const a=cmpA(g,l.i);Object.assign(BW[k],{on:true,p:[rowX(k,n),ROWZ],y:0,r:.92,a:0,sq:0,g:0,br:0,tl:[0,0],f:Math.max(.5,heapOf(a.v)),c:k,h:h&&n>1?HMAX*a.v/Math.max(1,...LNS.map(q=>cmpA(g,q.i).v)):0})})}
const lowest=g=>{if(g.ph!=='end'||g.n<2)return[];const r=finalR(g).r,m=Math.max(...r);return m?r.map((v,i)=>v===m?i:-1).filter(i=>i>=0):[]};
function toWeigh(){ui.stop();lanes(0);const g=S.g,n=LNS.length,F=BW.map(b=>({x:b.p[0],z:b.p[1],r:b.r,a:b.a}));const v=LNS.map(l=>cmpA(g,l.i).v),up=upNow(g),pre=Array.from({length:g.n},(_,i)=>i).filter(i=>!up.includes(i)&&cmpA(g,i)).map(i=>[cmpA(g,i).v,i]).sort((a,b)=>b[0]-a[0])[0];
 Object.assign(WG,{on:true,t:-1.05,v,mx:Math.max(1,...v,pre?pre[0]:0),top:Math.max(1,...v),q:0,dn:v.map(()=>0),od:v.map((_,k)=>k).sort((a,b)=>v[a]-v[b]),ln:pre?pre[0]:0,lw:pre?pre[1]:-1,end:false,mv:1,lo:lowest(g)});for(const o of LO)o.L=Math.min(o.L,o.l+.22);setM('weigh');ui.weigh();sfx.swish();mood(.94,1,.8,3);
 seq().tw(0,.95,k=>{LNS.forEach((l,j)=>{const b=BW[j],e=EZ.io(clamp((k-.06*j)/.80)),f=F[j];b.p[0]=mix(f.x,rowX(j,n),e);b.p[1]=mix(f.z,ROWZ,e);b.y=Math.sin(PI*e)*1.7;b.r=mix(f.r,.92,e);b.a=f.a*(1-e);b.tl=[0,0];b.sq=0;b.g=0;b.br=0})}).at(.96,()=>{WG.mv=0;A.shake=Math.max(A.shake,.007);haptic(16);sfx.step()})}
function weighStep(dt){if(!WG.on||WG.end)return;WG.t+=dt;const k=clamp(WG.t/WG.T),o=WG.q,m=WG.top/WG.mx;WG.q=(1-Math.pow(1-k,2.1))*m;const n=LNS.length;
 for(let j=0;j<n;j++){const x=WG.v[j]/WG.mx,h=Math.min(x,WG.q),b=BW[j];b.h=Math.max(.001,h*HMAX);if(!WG.dn[j]&&WG.q>=x-1e-6&&WG.t>0){WG.dn[j]=1;const r=WG.od.indexOf(j),win=x>=m-1e-6;b.g=1;A.shake=Math.max(A.shake,win?.016:.007);if(!win){sfx.thud(r,panOf(rowX(j,n)));haptic(18);ui.wstop(j,WG.lo.includes(LNS[j].i))}spark([rowX(j,n),b.h+.9,ROWZ],14,4,[2.4,1.4,.5])}b.g*=Math.exp(-dt*6);ui.wnum(j,Math.round(h*WG.mx))}
 if(WG.t>0)sfx.weigh(clamp((WG.q-o)/dt/.6),WG.q);
 if(k>=1){WG.end=true;const g=S.g;ui.wend();haptic(30);busy=true;later(g.ph==='end'?.30:1.0,()=>{busy=false;if(S.g!==g)return;if(g.ph==='end')toOver();else{setM('rank');mood(.8,.9,.6,3)}})}}
const finalR=g=>{const L=Array.from({length:g.n},(_,i)=>sumA(g,i));return Object.assign(ranks(L),{L})};
const burst=(X,Z,n,h=1)=>{for(let j=0;j<n;j++){const a=R(0,TAU),s=R(.6,4.4);loose(j%4===0?KI:KC,[X+Math.sin(a)*.4,1.2,Z+Math.cos(a)*.4],[Math.sin(a)*s,R(9,17)*h,Math.cos(a)*s],{L:R(1.6,2.6),g:20,s:.9})}};
function toOver(){const g=S.g;awake(false);A.wt=0;busy=false;const ok=()=>mode==='win'&&S.g===g,on=(t,f)=>later(t,()=>{if(ok())f()});if(g.n===1&&g.nw!==1&&g.nw!==2){A.po=V.t;setM('over');mood(1.05,1.1,1,3);return}
 setM('win');const r=finalR(g),w=r.o[0],k=LNS.findIndex(l=>l.i===w),X=g.n===1?wx(LNS[0]):k<0?0:rowX(k,LNS.length),Z=g.n===1?LZ:k<0?0:ROWZ;mood(.45,.5,.3,12);if(g.n===1)sfx.record();else sfx.win();haptic([12,58,12,58,12,58,12,58,12,58,12,40,130]);on(.41,()=>ui.win(r));
 on(.56,()=>{mood(1.1,1.2,1.1,9);A.shake=Math.max(A.shake,.026);TR.gl=1;A.sw=1;if(k>=0)BW[k].g=1;burst(X,Z,64);spark([X,1.4,Z],70,12,[2.7,1.6,.55]);lamp(0,[X,2,Z+1.5],[1,.70,.34],0,.6);seq().tw(0,1.3,q=>{LA[0].i=10*(1-q);LA[0].p[1]=2+7*q})});
 [1.1,1.75,2.4].forEach(t=>on(t,()=>{burst(X,Z,34,.9);BW[Math.max(0,k)].g=.8}));on(g.n===1?2.7:3.6,()=>afterWin(r))}
function afterWin(r){const g=S.g,z=Math.max(...r.r);if(g.n===1||z===0){A.po=V.t;ui.hide();setM('over');return}
 cutTo(()=>{ui.hide();fresh();const who=r.o[g.n-1],k=LNS.findIndex(l=>l.i===who);TR.on=false;Object.assign(BW[0],{on:true,p:[0,4.2],y:0,r:1,a:0,c:k<0?r.o[g.n-1]%4:k,f:.05,h:0});A.lk=0;setM('lose');mood(.74,.86,.25,20);loose(KC,[.12,7.4,4.2],[0,-1,0],{L:2.6,g:15,w:[3,1,2]});LO[0].h=.42;busy=true;later(.62,()=>{sfx.lose();ui.lose(r);haptic(45);BW[0].g=.7;later(2.1,()=>{busy=false;endLose()})})},.12,.2)}
function endLose(){if(mode!=='lose')return;const g=S.g;cutTo(()=>{ui.hide();fresh();setLanes(upNow(g),laneW(g));rowSet(1);A.po=V.t;setM('over');mood(1,1,.9,5)},.12,.3)}
const HM={on:false,t:0};
function homeSet(){fresh();LNS.length=0;[[-2.5,3.0,.9],[2.6,2.7,.75],[-3.4,-1.6,.6],[3.2,-2.2,1.05]].forEach((p,k)=>Object.assign(BW[k],{on:true,p:[p[0],p[1]],y:0,r:.92,a:0,c:k,f:p[2],h:0,g:0}));HM.on=true;mood(1,1,1,3);Object.assign(V,{amb:1,key:1,bk:1});A.az=.35}
function homeStep(dt){if(!HM.on)return;HM.t-=dt;if(HM.t<=0&&LO.length<34){HM.t=R(.08,.24);const T=TIPS[Math.random()*TIPS.length|0];loose(Math.random()<.24?KI:KC,T.slice(),[T[0]*R(.2,.7),R(.5,2.4),T[2]*R(.2,.7)],{L:R(2,3),g:11})}
 for(let i=LO.length-1;i>=0;i--){const o=LO[i];if(o.v[1]<0&&o.p[1]<.95&&o.p[1]>.4)for(const b of BW)if(b.on&&Math.hypot(o.p[0]-b.p[0],o.p[2]-b.p[1])<b.r*.9){b.g=.6;LO[i]=LO[LO.length-1];LO.pop();break}}for(const b of BW)b.g*=Math.exp(-dt*6)}
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['loN',20],['wnN',22]])fit($(i),m);for(const e of document.querySelectorAll('.rd b,.wl b'))fit(e,12)};
const txt=(e,t)=>{if(typeof e==='string')e=$(e);if(e.textContent!==t)e.textContent=t};
const pop=(e,c='pop')=>{e.classList.remove(c);void e.offsetWidth;e.classList.add(c)};
const kick=(e,a,ms,o={})=>e.animate&&e.animate(a,{duration:ms,easing:'cubic-bezier(.2,.8,.3,1)',...o});
let uiKey='',showNm=false;const CLR=['jade','blue','viol','pale'];
const two=n=>CJK[n-1].replace('二','两');
const ui={
 lanes(){const b=$('lns');b.replaceChildren();const s=solo();B.dataset.up=LNS.length;for(const l of LNS){const e=el('section','ln '+CLR[l.k]+(l.s<0?' up':'')+(nameOf(l.i).length>4?' lg':'')),hd=el('div','hd'),nm=el('b',null,nameOf(l.i)),sc=el('p','sc'),v=el('strong',null,'0'),co=el('i','co'),rd=el('div','rd'),rn=el('b',null,s?'':nameOf(l.i)),rt=el('p',null,'按住这里，左右滑'),cn=el('b','cn'),pp=Array.from({length:3},()=>el('i','pp'));sc.append(v,el('span',null,'两'));hd.append(nm,sc,el('u',null,'领先'),co);rd.append(rn,rt);e.append(hd,rd,cn,...pp);b.append(e);l.ui={e,hd,v,co,rd,rt,cn,pp,n:0,key:''}}
  $('tb').style.transform='scaleX(1)';fits();ui.place(true)},
 place(now){if(!LNS.length||!V.vp)return;const s=solo(),W=G.cw,H=G.ch,rd=mode==='ready';for(const l of LNS){const u=l.ui;if(!u)continue;const sd=LNS.length===2||LNS.length===3&&l.s<0?l.s:Math.sign(l.x0),hx=s?[W/2,0]:scr2([sd*3.62,0,l.s*1.62]),hw=44,b=s?[W/2,H]:scr2([l.x0,.4,l.s*LZ]),x=s?W/2:clamp(W/2+sd*Math.max(Math.abs(hx[0]-W/2),W>H?Math.abs(scr2([0,0,2.9])[1]-H/2)+hw+4:0),hw+4,W-hw-4),k=[x,hx[1],b[0],b[1]].map(v=>Math.round(v)).join()+rd;if(k===u.key&&!now)continue;u.key=k;const r=l.s<0?' rotate(180deg)':'',at=(x,y,r='')=>'translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-50%)'+r;u.hd.style.transform=s?'':at(x,hx[1],r);
  if(s){u.rd.style.transform=at(W/2,H-IN[2]-46);u.cn.style.transform=at(W/2,H*.36);continue}
  const hh=u.rd.offsetHeight||76,ww=u.rd.offsetWidth||190,rp=Math.abs(scr2([l.x0+l.R,.4,l.s*LZ])[0]-b[0]),tr=Math.abs(scr2([0,0,3.1])[1]-H/2),ed=Math.abs(scr2([4.5,.4,l.s*LZ])[0]-W/2),side=Math.abs(b[1]-H/2)-rp-tr<hh+6&&W/2-ed>ww*.8,cy=H/2+l.s*(tr+Math.abs(b[1]-H/2)-rp)/2;
  if(side){const sx=W/2+sd*(ed+10+ww/2);u.rd.style.transform=at(sx,b[1],r);u.cn.style.transform=at(sx,b[1],r)}else{u.rd.style.transform=at(b[0],b[1]-l.s*(rp+10+hh/2),r);u.cn.style.transform=at(b[0],cy,r)}}
  if(!s){const c=scr2([0,0,0]),e=scr2([2.78,0,0]),r=Math.max(20,e[0]-c[0]),t=$('ck');t.style.width=t.style.height=(r*2)+'px';t.style.left=(c[0]-r)+'px';t.style.top=(c[1]-r)+'px';const mo=$('mO'),ms=$('mS'),y=c[1]-24;mo.style.top=ms.style.top=y+'px'}},
 okd(l){l.ui.e.classList.add('ok');txt(l.ui.rt,LNS.every(q=>q.ok)?'':'好了')},
 count(k){for(const l of LNS){const c=l.ui.cn;txt(c,k?String(k):'接');pop(c,'on')}},
 sc(l){const u=l.ui,v=l.a.v;txt(u.v,String(v));const n=performance.now();if(n-u.n>70){u.n=n;kick(u.v,[{transform:'scale('+(v<u.o?.8:1.22)+')',color:v<u.o?'#ff5a45':'#fff3cf'},{transform:'none'}],170)}u.o=v;ui.lead()},
 lead(){if(LNS.length<2)return;let m=0,c=0;for(const l of LNS){if(l.a.v>m){m=l.a.v;c=1}else if(l.a.v===m)c++}for(const l of LNS){const on=c===1&&m>0&&l.a.v===m;if(on!==!!l.ui.ld){l.ui.ld=on;l.ui.e.classList.toggle('first',on)}}},
 combo(l){const u=l.ui;txt(u.co,'连接 '+l.a.co);pop(u.co,'on')},
 plus(l,t,c=0){const u=l.ui,e=u.pp[u.pi=((u.pi||0)+1)%3],p=scr2([wx(l),l.R*.9,l.s*(LZ-(solo()?0:l.R+.35))]),up=l.s<0,y=solo()?p[1]-l.R*G.ch*.055:p[1];e.textContent=t;e.className='pp'+(c===1?' bad':c===2?' hug':'');const r=up?' rotate(180deg)':'',d=up?1:-1,b='translate('+p[0].toFixed(0)+'px,'+y.toFixed(0)+'px) translate(-50%,-50%)'+r;kick(e,[{opacity:0,transform:b+' scale(.5)'},{opacity:1,transform:b+' scale('+(c?1.35:1.12)+')',offset:.18},{opacity:1,transform:'translateY('+d*14+'px) '+b,offset:.6},{opacity:0,transform:'translateY('+d*30+'px) '+b}],c?1050:620)},
 bn(k,t){for(const i of['bnD','bnU']){const e=$(i);if(i==='bnU'&&!LNS.some(l=>l.s<0)){e.className='bn u';continue}e.dataset.k=k;txt(e.querySelector('b'),t);pop(e,'on')}},
 storm(){B.dataset.storm=1;ui.bn('bao','全部两倍')},big(){ui.bn('big','大元宝来了')},
 stop(){delete B.dataset.storm;for(const i of['bnD','bnU'])$(i).classList.remove('on')},
 weigh(){const b=$('wls');b.replaceChildren();WG.ui=LNS.map((l,j)=>{const e=el('div','wl '+CLR[j]+(nameOf(l.i).length>4?' lg':'')),n=el('b',null,nameOf(l.i)),p=el('p'),v=el('strong',null,'0'),t=el('i');p.append(v,el('span',null,'两'));e.append(n,p,t);b.append(e);return{e,v,t}});const q=$('wln');q.className='';if(WG.lw>=0){txt('wlT','目前最多 '+nameOf(WG.lw)+' '+WG.ln+' 两')}txt('wgT',S.g.md>1?S.g.rd===S.g.md-1?'三局加起来':'第 '+(S.g.rd+1)+' 局':'称金子');B.dataset.w=1;fits()},
 wnum(j,v){const u=WG.ui&&WG.ui[j];if(u)txt(u.v,String(v))},
 wstop(j,low){const u=WG.ui[j];txt(u.v,String(WG.v[j]));u.e.classList.add('st');if(low){u.e.classList.add('low');txt(u.t,'最少')}kick(u.v,[{transform:'scale(1.5)'},{transform:'none'}],320)},
 wend(){WG.v.forEach((v,j)=>{const u=WG.ui[j];txt(u.v,String(v));if(v>=WG.mx)u.e.classList.add('best');kick(u.v,[{transform:'scale(1.6)'},{transform:'none'}],420)});if(WG.lw>=0&&WG.top>WG.ln)$('wln').className='off'},
 wplace(){if(!WG.ui||!B.dataset.w)return;const n=LNS.length;WG.ui.forEach((u,j)=>{const p=scr2([rowX(j,n),0,ROWZ+1.0]),w=Math.abs(scr2([rowX(j,n)+(n>1?rowX(1,n)-rowX(0,n):2.8),0,ROWZ+1])[0]-p[0]),k=Math.round(p[0])+','+Math.round(p[1])+','+Math.round(w);if(k===u.k)return;u.k=k;u.e.style.width=Math.max(60,w-6)+'px';u.e.style.transform='translate('+(p[0]-Math.max(60,w-6)/2).toFixed(0)+'px,'+Math.min(p[1]+8,G.ch-IN[2]-6-(u.h=u.h||u.e.offsetHeight||86)).toFixed(0)+'px)'});if(WG.lw>=0){const p=scr2([0,.95+HMAX*WG.ln/WG.mx,ROWZ]);$('wln').style.top=p[1].toFixed(0)+'px';if(WG.t>-.2&&!$('wln').className)$('wln').className='on'}},
 win(r){const g=S.g,w=$('win'),T=r.r.map((v,i)=>v?-1:i).filter(i=>i>=0);txt('wnN',g.n===1?r.L[0].v+' 两':T.map(nameOf).join('、'));txt('wnT',g.n===1?g.nw===1?'新纪录':'第一次的成绩':(T.length>1?'一样多，都是 ':g.md>1?'三局加起来 ':'一共 ')+r.L[T[0]].v+' 两');delete B.dataset.w;w.className='on';fits()},
 lose(r){const g=S.g,m=Math.max(...r.r),T=r.r.map((v,i)=>v===m?i:-1).filter(i=>i>=0),a=r.L[T[0]];txt('loN',T.map(nameOf).join('、'));txt('loT','只有 '+a.v+' 两'+(a.f?'，还中了 '+a.f+' 个铁球':a.m>40?'，漏了 '+a.m+' 个':''));$('fate').className='on';fits()},
 hide(){for(const i of['fate','win'])$(i).className='';ui.stop();delete B.dataset.w}};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));{const q=el('h2');for(const w of String(t).match(/[^ 、]+[ 、]*/g)||[])q.append(el('span','nb',w));h.append(q)}if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=n===1?'你':CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const list=(L,R,low)=>{const o=R.o,l=el('div','lst'),m=Math.max(...R.r);for(const i of o){if(!L[i])continue;const r=el('p',R.r[i]===0?'wn':low&&m>0&&R.r[i]===m?'hi':''),q=el('i',null,'元宝 '+(L[i].y+L[i].b));if(L[i].f)q.append(el('em',null,'铁球 '+L[i].f));r.append(el('b',null,nameOf(i)),q,el('strong',null,L[i].v+' 两'));l.append(r)}l.onscroll=()=>more(l);return l};
const VIEW={
 home(p){const g=S.g,go=g&&g.ph!=='end',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ml=el('div','two');ml.setAttribute('role','group');ml.setAttribute('aria-label','玩几局');const ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));[...ml.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.md===(i?3:1)));ml.hidden=S.n===1;tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人开始':two(S.n)+'个人开始';
   ld.textContent=S.n===1?'树一摇，满天掉金子。左右滑着盆去接，躲开铁球。'+(S.pb?'最多一次 '+S.pb+' 两。':'三十秒，看你接几两。'):S.n===2?'手机平放在桌子中间，一人守一头。左右滑着盆接金子，躲开铁球。三十秒，最多的赢。':S.n<5?'手机平放在桌子中间，一人守一个角。左右滑着盆接金子，躲开铁球。三十秒，最多的赢。':'手机平放桌上，分两批上场，掉的金子一样多。左右滑着盆去接，躲开铁球。最多的赢。';measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));ml.append(btn('一局定输赢','',()=>{S.md=1;save();sfx.ui();re()}),btn('三局加起来','',()=>{S.md=3;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,ml,nm);if(go){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 rank(p){const g=S.g,H=heatsOf(g.n).length,L=g.R[g.rd],nh=g.ht+1<H;const T=nh?L:Array.from({length:g.n},(_,i)=>sumA(g,i)),I=T.map((_,i)=>i).filter(i=>T[i]),q=ranks(I.map(i=>T[i])),R={o:q.o.map(k=>I[k]),r:[]};I.forEach((i,k)=>R.r[i]=q.r[k]);const a=R.o.filter(i=>R.r[i]===0);
  p.append(head(nameOf(a[0])+(a.length>1?' 他们一样多':' 暂时最多'),nh?(g.md>1?'第 '+(g.rd+1)+' 局，':'')+'还有一批没有上场':'打完 '+(g.rd+1)+' 局，加起来看'),list(T,{o:R.o,r:R.r.map(v=>v??9)}));
  const nx=nh?heatL(g)[g.ht+1]:heatL(g,g.rd+1)[0];p.append(btn(nh?'换下一批':'第 '+(g.rd+2)+' 局','pri',()=>{if(busy)return;sfx.swish();nextHeat(g);save();cutTo(()=>{ui.hide();toReady()})}));if(H>1){const q=el('p','nx','上场：');nx.forEach((i,k)=>q.append(el('span','nb',nameOf(i)+(k<nx.length-1?'、':''))));p.append(q)}},
 over(p){const g=S.g,r=finalR(g),T=r.o.filter(i=>r.r[i]===0),m=Math.max(...r.r),a=r.L[0];
  if(g.n===1){p.append(head(a.v+'\u00a0两',g.nw===1?'新纪录，比以前多':g.nw===2?'第一次的成绩，再来就有得比':a.v===S.pb?'跟最多那一次一样':'最多一次 '+S.pb+' 两',g.nw===1?'':'pl'));const l=el('div','lst sum');for(const[t,v]of[['铜钱',a.c+' 枚'],['元宝',(a.y+a.b)+' 个'],['最长连接',a.mc+' 个'],['漏掉',a.m+' 个'],['中铁球',a.f+' 次']]){const q=el('p',t==='中铁球'&&a.f?'hi':'');q.append(el('b',null,t),el('strong',null,v));l.append(q)}l.onscroll=()=>more(l);p.append(l)}
  else p.append(head(T.length>1?T.map(nameOf).join('、')+' 一样多':nameOf(T[0])+' 盆满钵满',m?nameOf(r.o[g.n-1])+(r.r.filter(v=>v===m).length>1?' 他们':'')+' 两手空空':'大家一样多'),list(r.L,r,true));
  p.append(btn('再来一局','pri',()=>{if(busy)return;sfx.swish();start(g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function goHome(end){if(busy)return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home')})}
function setM(m){mode=m;B.dataset.m=m;const g=S.g;B.dataset.solo=g&&g.n===1&&m!=='home'?1:0;if(m!=='home'){delete B.dataset.n;showNm=false}if(m==='home'||m==='over'||m==='win'||m==='rank'||m==='lose'){if(m!=='win')delete B.dataset.w}LZ=laneZ();ARC=solo()?arcSolo():2.4;const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1900)}
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide())BX[2]=Math.max(240,p.left+86);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
function laneZ(){if(solo())return 6.4;const W=innerWidth,H=innerHeight,hv=9.1/(W/H)/2,u=H/2/Math.max(hv,.1),pad=Math.max(.95,(Math.max(IN[0],IN[2])+12)/u);return clamp(hv-1-pad,4.7,8.6)}
const ringP=(r,y,o=[],cx=0,cz=0)=>{for(let k=0;k<12;k++){const a=k/12*TAU;o.push([cx+Math.sin(a)*r,y,cz+Math.cos(a)*r])}return o};
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const skyS=()=>clamp(6.8+(innerHeight/innerWidth-1)*6.2,7.6,14.5),arcSolo=()=>clamp(skyS()*.74,4.2,10);
const FLATM=['ready','play','stop'];
function shotOf(){const w=wide(),W=G.cw,H=G.ch,n=LNS.length||1;
 if(mode==='home')return fitCam({el:.15,az:A.az,tgt:[0,3,0],fov:.62,pts:ringP(3.5,0,ringP(2.7,6.7)),box:[BX[0]+10,BX[1]+4,BX[2]-10,BX[3]-4]});
 const S1=solo()&&(FLATM.includes(mode)||mode==='win'||mode==='over');
 if(S1){const sky=skyS(),z=LZ,ov=mode==='over'||mode==='win';if(ov)return fitCam({el:.24,az:.28*Math.sin(V.t*.25),tgt:[0,2.4,2],fov:.78,pts:[[-3.4,.2,z+.6],[3.4,.2,z+.6],[0,6.9,0],[-2.6,5,0],[2.6,5,0]],box:mode==='win'?w?[W*.14,H*.36,W*.86,H*.95]:[8,H*.40,W-8,H*.90]:[BX[0]+8,BX[1]+4,BX[2]-8,BX[3]-10]});
  return fitCam({el:.27,az:0,tgt:[0,2.4,1],fov:.92,pts:[[-4.45,.4,z],[4.45,.4,z],[-1,-.1,z+1],[1,-.1,z+1],[0,sky,0]],box:w?[W*.06,IN[0]+58,W*.94,H-IN[2]-26]:[2,IN[0]+100,W-2,H-IN[2]-92]})}
 if(FLATM.includes(mode))return fitCam({el:PI/2,az:0,tgt:[0,.9,0],fov:.60,pts:[[-4.5,.9,-LZ-1.0],[4.5,.9,-LZ-1.0],[-4.5,.9,LZ+1.0],[4.5,.9,LZ+1.0]],box:[0,(IN[0]+6),W,H-(IN[2]+6)]});
 if(mode==='lose')return fitCam({el:.24,az:.12*Math.sin(V.t*.6),tgt:[0,1,4.2],fov:.5,pts:ringP(1.5,0,ringP(1.3,1.5,[],0,4.2),0,4.2),box:w?[W*.3,H*.46,W*.7,H*.95]:[W*.12,H*.46,W*.88,H*.86]});
 const hw=(rowX(n-1,n)||0)+1.15,hi=mode==='weigh'?HMAX+1.5:Math.max(3,...LNS.map((_,k)=>BW[k].h+1.5)),P=[[-hw,0,ROWZ+1],[hw,0,ROWZ+1],[-hw,hi,ROWZ],[hw,hi,ROWZ]],az=mode==='win'||mode==='over'||mode==='rank'?.22*Math.sin((V.t-A.po)*.32):0;
 return fitCam({el:.17,az,tgt:[0,hi*.45,ROWZ],fov:.50,pts:P,box:mode==='weigh'?w?[W*.12,IN[0]+30,W*.88,H-IN[2]-(H<520?74:H<700?104:134)]:[8,IN[0]+(H<641?56:84),W-8,H-IN[2]-(H<641?92:128)]:mode==='win'?w?[W*.16,H*.40,W*.84,H*.95]:[8,H*.40,W-8,H*.92]:[BX[0]+10,BX[1]+6,BX[2]-10,BX[3]-12]})}
function camera(dt){if(mode==='home')A.az+=dt*.12*(calm.matches?0:1);
 const t=mode==='weigh'?WG.mv?.62:.8:mode==='win'?.5:mode==='home'?.3:mode==='over'||mode==='rank'?V.t-A.po<1.4?.5:.8:.4;camTo(shotOf(),FLATM.includes(mode)&&CM.k&&!A.cm?0:t,dt);
 A.shake*=Math.exp(-dt*6.5);A.shT+=dt*27;const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di<=0&&PT.length<200){A.di=.16;emit({x:R(-6,6),y:R(.3,8),z:R(-6,6),vx:R(-.1,.1),vy:R(-.05,.12),vz:R(-.1,.1),k:0,s:R(.012,.026),c:[.95,.60,.26],a:.42*Math.min(1,V.amb*1.3),L:R(4,7),dr:.1,fi:1.5,fo:2})}
 if(A.snow){A.sn=(A.sn||0)+dt*70;while(A.sn>1){A.sn--;if(PT.length>820)continue;const a=R(0,TAU),q=R(.6,4.4);emit({k:1,x:Math.sin(a)*q,y:R(4,9),z:Math.cos(a)*q*(solo()?1:LZ/5),vx:R(-.6,.6),vy:R(-3.5,-1),vz:R(-.6,.6),g:3,dr:.7,s:R(.03,.07),c:[1.35,.90,.34],L:R(1,2),w:R(-12,12),fi:.15,fo:.5})}}}
function turnB(dt){const f=FLATM.includes(mode);BW.forEach((b,i)=>{const l=LNS[i];b.yw=f&&l?.5236*l.x/l.L:(b.yw||0)*Math.exp(-dt*6)})}
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);
 keys(dt);clock(dt);if(CK.on)judge();bowls(dt);turnB(dt);weighStep(dt);if(WG.end)for(const b of BW)b.g*=Math.exp(-dt*5);if(mode==='lose')BW[0].g*=Math.exp(-dt*4);homeStep(dt);stepLO(dt);backRain(dt);flying();
 A.sw=Math.max(0,(A.sw||0)-dt*1.1);const sh=CK.on?CK.t<0?.12:CK.t<8?.16:CK.t<18?.26:CK.t<24?.42:.8:0;TR.sh+=(Math.max(sh,A.sw)-TR.sh)*(1-Math.exp(-dt*9));if(!CK.on)TR.bt*=Math.exp(-dt*6);TR.gl+=((CK.on&&CK.t>=24?1:mode==='win'?.55:0)-TR.gl)*(1-Math.exp(-dt*(mode==='stop'?9:3)));
 TR.dm+=((FLATM.includes(mode)?.54:1)-TR.dm)*(1-Math.exp(-dt*5));V.dg*=Math.exp(-dt*5);if(mode==='win'||mode==='over')A.wt+=dt;
 if(CK.on){const q=clamp(1-CK.t/DUR);if(Math.abs(q-A.tq)>.002||q===1){A.tq=q;if(solo())$('tb').style.transform='scaleX('+q.toFixed(3)+')';else $('ckA').style.strokeDashoffset=(100-100*q).toFixed(2)}}
 stepP(dt);dustIdle(dt);camera(dt)}
let last=0,plN=0;const CALM=['home','rank','over'];
function frame(t){const raw=(t-last)/1000;last=t;if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);if(ZU.w&&CALM.includes(mode))upZ();draw();pace(raw);if(A.shake<.0008&&FLATM.includes(mode))ui.place();else if(mode==='weigh'||mode==='win')ui.wplace()}requestAnimationFrame(frame)}
const PTR=new Map(),GAIN=1.35;
const ppu=()=>{const a=scr2([0,.8,LZ]),b=scr2([1,.8,LZ]);return Math.max(8,b[0]-a[0])};
function laneAt(x,y){if(LNS.length<2)return LNS.length-1;let b=0,d=1e9;for(const l of LNS){const p=scr2([l.x0,.8,l.s*LZ]),q=Math.abs(p[0]-x)+((y-G.ch/2)*l.s<0?4e3:0);if(q<d){d=q;b=l.k}}return b}
const worldX=(l,x)=>{const p=scr2([l.x0,.8,l.s*LZ]);return l.s*(x-p[0])/ppu()};
const canMove=()=>mode==='ready'||mode==='play';
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}
 if(mode==='win'&&A.wt>1.4&&S.g.n>1&&!busy){for(const q of RUN)q.kill();RUN.clear();afterWin(finalR(S.g));return}if(!canMove())return;const k=laneAt(e.clientX,e.clientY),l=LNS[k];if(!l)return;l.pid=e.pointerId;PTR.set(e.pointerId,{k,x:e.clientX,x0:e.clientX,y0:e.clientY,t:performance.now(),mv:0});if(mode==='ready')holdOn(k)});
cv.addEventListener('pointermove',e=>{const q=PTR.get(e.pointerId);if(!q){if(e.pointerType==='mouse'&&solo()&&canMove()&&LNS[0].pid==null){const l=LNS[0];l.tx=clamp(worldX(l,e.clientX),-l.L,l.L)}return}const l=LNS[q.k];q.mv=Math.max(q.mv,Math.hypot(e.clientX-q.x0,e.clientY-q.y0));const dx=e.clientX-q.x;q.x=e.clientX;if(!l||l.pid!==e.pointerId||!canMove())return;l.tx=clamp(l.tx+l.s*dx/ppu()*(e.pointerType==='mouse'?1:GAIN),-l.L,l.L)});
const up=e=>{const q=PTR.get(e.pointerId);if(!q)return;PTR.delete(e.pointerId);const l=LNS[q.k];if(!l||l.pid!==e.pointerId)return;l.pid=null;if(e.type==='pointerup'&&q.mv<8&&performance.now()-q.t<220&&mode==='play')l.tx=clamp(worldX(l,e.clientX),-l.L,l.L)};
for(const k of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(k,up);
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
const KD={};function keys(dt){if(!canMove()||!LNS.length)return;const f=(l,d)=>{if(!d){l.kv=0;return}l.kv=Math.min(11,(l.kv||4)+dt*40);l.tx=clamp(l.tx+l.s*d*l.kv*dt,-l.L,l.L);if(mode==='ready')holdOn(l.k)};f(LNS[0],(KD.ArrowRight?1:0)-(KD.ArrowLeft?1:0));if(LNS.length===2)f(LNS[1],(KD.d?1:0)-(KD.a?1:0))}
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function sndBtn(){for(const i of['bSnd','mS']){const b=$(i);b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=$('mS').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=$('mO').onclick=()=>{audioOn();sfx.ui();goHome()};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input'))return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(['ArrowLeft','ArrowRight','a','d'].includes(k)&&canMove()){e.preventDefault();audioOn();KD[k]=1}});
addEventListener('keyup',e=>{delete KD[e.key.length===1?e.key.toLowerCase():e.key]});addEventListener('blur',()=>{for(const k in KD)delete KD[k]});
addEventListener('resize',()=>{resize();IN=insets();LZ=laneZ();measure();fits();placeB();CM.k=null;for(const l of LNS)if(l.ui)l.ui.key=''});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){PTR.clear();for(const l of LNS)l.pid=null;const g=S.g;if(g&&mode==='play'){ui.hide();toReady();A.rd=1}save()}else if(A.rd){A.rd=0;toast('刚才离开了，这一局重来')}});
function warm(){homeSet();V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.dg=.01;TR.gl=.3;TR.sh=.2;lamp(0,[0,3,0],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,y:2,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});for(let k=0;k<4;k++)loose(k,[k-1.5,4,2],[0,0,0],{});for(let k=0;k<4;k++)RG.push({x:k-1.5,z:4,r:.5,k,t:.5,a:.5});BW[0].h=2;BW[1].br=.5;flying();for(let k=0;k<4;k++)RG.push({x:k-1.5,z:4,r:.5,k,t:.5,a:.5});mode='home';camTo(shotOf(),0);draw();mode='boot';fresh();CM.k=null}
const PIC=[];
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['bao','win','los']){const i=new Image();i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
