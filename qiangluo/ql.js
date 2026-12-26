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
const WZ=new Map();
function picZ(L){for(const i of document.querySelectorAll('img[data-src]')){i.src=i.dataset.src;i.removeAttribute('data-src');L.push(i)}
 const go=()=>ZU.go&&ZU.go();Promise.race([Promise.all(L.map(i=>i.complete?0:new Promise(r=>{for(const k of['load','error'])i.addEventListener(k,r,{once:true})}))),new Promise(r=>setTimeout(r,12e3))]).then(go,go)}
const ENV=`
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform sampler2D uNz,uEv;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xz;if(d.y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.4375+.5;}
vec3 env(vec3 d,float f){return textureLod(uEv,oc(d),min(log2(1.+f*50.),5.)).rgb*4.*uAmb;}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.03;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5))*min(1.,(s.y+.02)/(s.y+f*.5));}
vec3 env0(vec3 d,float f){vec3 L=mix(vec3(.0060,.0036,.0026),vec3(.0135,.0085,.0062),smoothstep(-.5,.6,d.y));
 L+=vec3(1.,.90,.70)*4.2*bx(d,-58.,50.,vec2(.26,.20),.045+f);
 L+=vec3(1.,.86,.62)*2.6*bx(d,176.,74.,vec2(.20,.085),.035+f);
 L+=vec3(1.,.78,.50)*1.5*bx(d,-150.,44.,vec2(.075,.20),.04+f);
 L+=vec3(1.,.82,.56)*1.1*bx(d,146.,50.,vec2(.045,.24),.04+f);
 L+=vec3(1.,.90,.74)*2.7*bx(d,82.,34.,vec2(.040,.42),.03+f);
 L+=vec3(1.,.84,.60)*1.0*bx(d,24.,56.,vec2(.30,.045),.035+f);
 L+=vec3(.62,.74,1.)*.55*bx(d,112.,16.,vec2(.10,.34),.08+f);
 L+=vec3(1.,.80,.50)*1.9*bx(d,0.,-15.,vec2(1.5,.030),.018+f);
 L+=vec3(1.,.82,.54)*.60*bx(d,180.,35.,vec2(.60,.085),.09+f);
 L+=vec3(1.,.72,.42)*.050*bx(d,0.,10.,vec2(1.2,.70),.55+f);
 L+=vec3(1.,.74,.42)*1.25*bx(d,2.,-52.,vec2(.95,.085),.05+f);
 L+=vec3(1.,.66,.34)*.85*bx(d,-14.,-46.,vec2(.34,.070),.05+f)+vec3(1.,.62,.30)*.55*bx(d,34.,-30.,vec2(.16,.050),.05+f)+vec3(1.,.62,.30)*.40*bx(d,-62.,-34.,vec2(.16,.06),.06+f);
 {float a=atan(d.x,-d.z)*1.2732,x=abs(fract(a)-.5);float w=.10+f;L+=vec3(1.,.52,.20)*1.0*smoothstep(.060+w,.02,x)*smoothstep(.11+w,.0,abs(d.y-.13))*(.10/(.10+f));}
 return L;}
void main(){vec2 p=(u*2.-1.)/.875;if(abs(p.x)>1.)p=vec2(sign(p.x)*2.-p.x,-p.y);if(abs(p.y)>1.)p=vec2(-p.x,sign(p.y)*2.-p.y);float y=1.-abs(p.x)-abs(p.y);if(y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=vec4(env0(normalize(vec3(p.x,y,p.y)),uF)*.25,1.);}`;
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
const GLD=`vec3 gK=vec3(.030,.0085,.0016),gE=vec3(1.,.80,.46);
vec3 gold(vec3 N,vec3 V,vec3 w,vec3 S,vec3 F0,float ro,float ao,float sf){ro=clamp(ro,.07,.75);{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
 float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=nl>0.?shadow(S,.0010+.0018*(1.-nl),sf):0.;vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=F0+(max(gE*(1.-ro),F0)-F0)*fr*.8;
 float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);vec3 E=mix(gK*uAmb,env(R,ro*.62),so);
 vec3 c=F*(E+lan(w,R,ro)*2.1*ao)+F*dif(w,N)*.20*ao;return c+uKeyC*nl*sh*F*(ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25)+.014)*mix(ao,1.,.35);}
vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),hb=smoothstep(.30,1.2,mx)*smoothstep(6.,3.,mx);c*=vec3(1.,mix(1.,.93,hb),mix(1.,.80,hb));return c/(1.+max(mx-1.2,0.)*.24);}
float tw(vec3 p,vec3 w){return texture(uNz,p.yz).w*w.x+texture(uNz,p.zx).w*w.y+texture(uNz,p.xy).w*w.z;}
vec3 trw(vec3 B){vec3 w=abs(B);w*=w;w*=w;return w/(w.x+w.y+w.z);}
vec3 trs(vec3 p,vec3 w){return textureLod(uNz,p.yz,2.8).xyz*w.x+textureLod(uNz,p.zx,2.8).xyz*w.y+textureLod(uNz,p.xy,2.8).xyz*w.z-.5;}`;
const VG=HEAD+`in vec3 aP,aN;in vec4 aC;uniform mat4 uVP,uM,uSM;out vec3 vL,vW,vN,vS;out vec4 vC;
void main(){vec4 w=uM*vec4(aP,1.);vL=aP;vW=w.xyz;vN=mat3(uM)*aN;vC=aC;vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const VGS=HEAD+`in vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}`,FS0=HEAD+`void main(){}`;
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
vec3 sc(vec2 p){if(uCa<=0.)return texture(uS,p).rgb;vec2 d=(p-.5)*uCa;return vec3(texture(uS,p+d).r,texture(uS,p).g,texture(uS,p-d).b);}
float rays(vec4 e){if(e.z<=.001)return 0.;vec2 p=(u-e.xy)*vec2(uAs,1.);float d=length(p);vec2 r=p/(d+1e-5);float c1=cos(uT*.07),s1=sin(uT*.07);float k=vn(mat2(c1,s1,-s1,c1)*r*5.+vec2(uT*.22,uT*.13)+40.)*.6+vn(mat2(c1,-s1,s1,c1)*r*13.+90.)*.4;k=pow(smoothstep(.36,.95,k),1.6);return e.z*(k*.50*exp(-d*e.w*1.5)+.20*exp(-d*e.w*5.))*smoothstep(.0,.05,d+.012);}
void main(){vec3 c;vec2 u0=u,u=u0;if(uWv.w>.0005){vec2 e=(u0-uWv.xy)*vec2(uAs,1.);float r=length(e)+1e-4,k=(r-uWv.z)/.075;u=u0-e/r/vec2(uAs,1.)*uWv.w*k*exp(-k*k)*2.*smoothstep(.06,.28,r);}
 float cb=0.,cd=0.,ct=0.;if(uCr.x>.002){float g=smoothstep(uCr.y,uCr.y-.10,length((u0-uCr.zw)*vec2(uAs,1.)))*uCr.x;vec3 k=texture(uCk,u0).rgb;u+=(k.rg-.502)*.075*g;ct=dot(k.rg-.502,vec2(1.1,1.5))*g;cb=k.b*g;cd=texture(uCk,u0+vec2(.0021/uAs*.5,-.0012)).b*g;}
 if(uRad>.001){c=vec3(0.);vec2 d=(u-uRc)*uRad;float j=h21(gl_FragCoord.xy)*.125;for(int i=0;i<8;i++)c+=sc(u-d*(float(i)/8.+j));c*=.125;}else c=sc(u);
 c+=texture(uB,u).rgb*uBl;if(uE1.z>.001)c+=uRy*rays(uE1);
 vec2 q=(u0-.5)*vec2(min(uAs,1.15),1.);float v=smoothstep(.22,.92,length(q));c*=(1.-uVig*v)*uExp;
 if(uDg>.001){vec2 z=abs(u0-.5)*2.;float e=pow(max(z.x,z.y),3.)*.6+smoothstep(.75,1.5,length(z))*.7;c=mix(c,c*vec3(1.05,.34,.24)+vec3(.12,.006,.002),clamp(e*uDg,0.,1.)*.8);}
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,uSat),0.);c=aces(c);c=pow(c,vec3(1./2.2));
 c*=clamp(1.+1.5*ct,.35,1.9);c+=smoothstep(.10,.75,ct)*vec3(.20,.145,.075);c*=1.-.72*cd;c+=cb*vec3(.95,.80,.55)*.62*(1.-.5*c);
 c=mix(c,c*c*(3.-2.*c),.18);c+=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5)*uGr;o=vec4(c,1.);}`;
const FN=HEAD+`in vec2 u;out vec4 o;
float h(vec2 p,float m,float s){p=mod(p,m);vec3 q=fract(vec3(p.xyx)*.1031+s*.137);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p,float m,float s){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,m,s),h(i+vec2(1,0),m,s),f.x),mix(h(i+vec2(0,1),m,s),h(i+vec2(1,1),m,s),f.x),f.y);}
float F(vec2 p,float m,float s,int k){float a=.5,r=0.,w=0.;for(int i=0;i<k;i++){r+=a*n(p*m,m,s+float(i));w+=a;a*=.55;m*=2.;}return r/w;}
void main(){float a=F(u,8.,1.,5),b=F(u,8.,7.,5),c=F(u,12.,13.,4);vec2 q=vec2(F(u,4.,21.,4),F(u,4.,29.,4))-.5;float d=F(u+q*.35,5.,37.,6);o=vec4(a,b,c,d);}`;
class Mesh{
 constructor(){this.v=[];this.i=[]}
 vt(p,n,u=0,v=0,m=0,ao=1){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m,ao);return this.v.length/10-1}
 q(a,b,c,d){this.i.push(a,b,c,c,b,d);return this}
 lathe(P,n=48,o={}){const L=P.length,T=[],cr=o.cr==null?.72:o.cr;for(let i=0;i<L-1;i++){const dx=P[i+1][0]-P[i][0],dy=P[i+1][1]-P[i][1],l=Math.hypot(dx,dy)||1;T.push([dy/l,-dx/l])}
  for(let i=0;i<L-1;i++){const N=[-1,1].map(e=>{const a=T[i],b=T[i+e];if(!b||a[0]*b[0]+a[1]*b[1]<cr)return a;const x=a[0]+b[0],y=a[1]+b[1],l=Math.hypot(x,y)||1;return[x/l,y/l]}),r0=[];
   for(let e=0;e<2;e++){const p=P[i+e];for(let k=0;k<=n;k++){const a=k/n*TAU,s=Math.sin(a),c=Math.cos(a),r=p[0]*(o.f?o.f(a,p[1]):1);r0.push(this.vt([s*r,p[1],c*r],[s*N[e][0],N[e][1],c*N[e][0]],k/n,p[1],P[i][2]??(o.m||0),p[3]??1))}}
   for(let k=0;k<n;k++)this.q(r0[k],r0[k+1],r0[n+1+k],r0[n+2+k])}return this}
 box(a,b,m=0,r=.01,ao=1){const c=[0,1,2].map(i=>(a[i]+b[i])/2),h=[0,1,2].map(i=>Math.max(r,(b[i]-a[i])/2)),K={},S=[-1,1],pt=(s,k)=>{const id=s.join()+k;if(K[id]==null){const n=[0,0,0];n[k]=s[k];K[id]=this.vt([0,1,2].map(i=>c[i]+s[i]*(h[i]-(i===k?0:r))),n,0,0,m,ao)}return K[id]};
  for(let k=0;k<3;k++){const u=(k+1)%3,w=(k+2)%3,mk=(s,x,y)=>{const q=[0,0,0];q[k]=s;q[u]=x;q[w]=y;return q};for(const s of S){this.q(pt(mk(s,-1,-1),k),pt(mk(s,1,-1),k),pt(mk(s,-1,1),k),pt(mk(s,1,1),k));for(const t of S)this.q(pt(mk(s,t,-1),k),pt(mk(s,t,1),k),pt(mk(s,t,-1),u),pt(mk(s,t,1),u))}}
  for(const x of S)for(const y of S)for(const z of S)this.i.push(pt([x,y,z],0),pt([x,y,z],1),pt([x,y,z],2));return this}
 add(o,M){const b=this.v.length/10,v=o.v;for(let k=0;k<v.length;k+=10){const p=M4.pt(M,[v[k],v[k+1],v[k+2]]),n=V3.nz(M4.dir(M,[v[k+3],v[k+4],v[k+5]]));this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],v[k+6],v[k+7],v[k+8],v[k+9])}for(const i of o.i)this.i.push(i+b);return this}
 up(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:this.i.length,b}}}
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);if(p.g>0&&p.y<(p.fl??.03)&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=p.fl??.03;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
const SHW=1280,SHH=1536;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
function refl(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.rf&&G.rf.w===w&&G.rf.h===h)return G.rf;if(G.rf){gl.deleteTexture(G.rf.t);gl.deleteFramebuffer(G.rf.f);gl.deleteRenderbuffer(G.rf.d)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);return G.rf={w,h,t,f,d}}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
const GY=r=>.030*(1-r*r)+.040*ss(.405,.355,r)-.013*ss(.624,.632,r)*ss(.905,.899,r);
const GYS=`float gy(float r){return .030*(1.-r*r)+.040*smoothstep(.405,.355,r)-.013*smoothstep(.624,.632,r)*smoothstep(.905,.899,r);}
float ged(float r){return smoothstep(.985,.80,r);}`;
const PAT=`float smn(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
vec2 fing(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;float t=dot(q,d)/dot(d,d);float e=length(q-d*clamp(t,0.,1.))-r;float k=min(abs(t-.30),abs(t-.68))*length(d);return vec2(e,e<0.?k:9.);}
vec2 palm(vec2 p){vec2 q=abs(p-vec2(.03,-.29))-vec2(.095,.115);float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.195,k=9.;vec2 f=fing(p,vec2(-.175,-.10),vec2(-.255,.44),.076);d=smn(d,f.x,.030);k=min(k,f.y);f=fing(p,vec2(-.030,-.06),vec2(-.050,.60),.080);d=smn(d,f.x,.030);k=min(k,f.y);f=fing(p,vec2(.120,-.08),vec2(.155,.51),.077);d=smn(d,f.x,.030);k=min(k,f.y);f=fing(p,vec2(.255,-.16),vec2(.350,.30),.067);d=smn(d,f.x,.035);k=min(k,f.y);
 f=fing(p,vec2(-.13,-.42),vec2(-.480,-.06),.088);d=smn(d,f.x,.07);if(p.x<-.24)k=min(k,abs(dot(p-vec2(-.365,-.18),normalize(vec2(-.35,.36)))));
 float a=abs(length(p-vec2(-.40,-.47))-.335);if(p.x>-.24&&p.y<-.14)k=min(k,a);a=abs(length(p-vec2(.10,.42))-.66);if(p.x>-.19&&p.x<.27&&p.y<-.1)k=min(k,a);a=abs(length(p-vec2(.09,.30))-.455);if(p.x>-.13&&p.x<.32&&p.y<.0)k=min(k,a);return vec2(d,k);}
`;
const WN=224,WS=2.1,FWV=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uW;uniform vec4 uHt[4];void main(){ivec2 i=ivec2(gl_FragCoord.xy);
#define T(x,y) texelFetch(uW,i+ivec2(x,y),0).r
 vec2 c=texelFetch(uW,i,0).rg,p=(u-.5)*2.1;float r=length(p);if(r>1.03){o=vec4(0.);return;}float l=(4.*(T(1,0)+T(-1,0)+T(0,1)+T(0,-1))+T(1,1)+T(-1,1)+T(1,-1)+T(-1,-1)-20.*c.r)/6.;
 float h=c.r+(c.r-c.g)*.9984+.42*l;for(int k=0;k<4;k++){vec4 a=uHt[k];if(a.z!=0.){vec2 d=p-a.xy;h-=a.z*exp(-dot(d,d)/(a.w*a.w));}}
 h*=.99985*smoothstep(1.02,.985,r);o=vec4(h,c.r,0.,1.);}`,
 FWG=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uW;uniform float uF;float H(ivec2 i){vec2 c=texelFetch(uW,clamp(i,ivec2(0),ivec2(${WN-1})),0).rg;return mix(c.g,c.r,uF);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float s=${(WN/WS/8).toFixed(5)},a=H(i+ivec2(-1,-1)),b=H(i+ivec2(0,-1)),c=H(i+ivec2(1,-1)),d=H(i+ivec2(-1,0)),e=H(i+ivec2(1,0)),f=H(i+ivec2(-1,1)),g=H(i+ivec2(0,1)),h=H(i+ivec2(1,1));o=vec4((c+2.*e+h-a-2.*d-f)*s,(f+2.*g+h-a-2.*b-c)*s,H(i),1.);}`;
const FG=HEAD+ENV+SHD+PAT+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uX;uniform vec3 uPk;
void main(){vec3 N=normalize(vN);int m=int(vC.z+.5);vec3 aw=abs(N);aw=aw*aw;aw/=aw.x+aw.y+aw.z;vec3 q1=tri(vL*1.9,aw)-.5,q2=tri(vL*7.3+.37,aw)-.5;Sf s;s.ao=vC.w;s.em=vec3(0.);float bp=.004,g0=q1.x+q2.y*.5;
 if(m==0){s.alb=vec3(0.);s.F0=vec3(1.,.655,.250)*(.94+.35*q1.x);s.F0=mix(s.F0*vec3(.55,.36,.22),s.F0,smoothstep(.15,.85,s.ao));s.ro=.20+q1.z*.10+q2.y*.05;bp=.016;}
 else{s.alb=vec3(.0070,.0042,.0037)*(1.+g0);s.F0=vec3(.022,.0185,.0155);s.ro=.090+.05*q1.z;
  if(m==6){vec2 q=vec2(vL.x,-vL.z);float r=length(q),pr=max(fwidth(r),1e-4);vec2 h=palm(q*1.03+vec2(.02,.055));float d=h.x,px=max(fwidth(d),1e-4),x=abs(uX.x),re=uX.x<0.?1.:0.;
   float g=smoothstep(px*.7,-px*.7,d)*uX.y,ot=max(smoothstep(px,-px,abs(d-.012)-.0125),smoothstep(.0075+px*.8,.0075-px*.8,h.y)*g)*uX.y,bd=smoothstep(-pr,pr,r-.812)*smoothstep(pr,-pr,r-.897),k=max(ot,max(smoothstep(.0085+pr*.5,.0085-pr*.5,abs(r-.806)),smoothstep(.0105+pr*.5,.0105-pr*.5,abs(r-.904))));
   {vec2 a=dFdx(vW.xz),b=dFdy(vW.xz),e=vec2(dFdx(d)*b.y-dFdy(d)*a.y,dFdy(d)*a.x-dFdx(d)*b.x)/(a.x*b.y-a.y*b.x);float l=length(e);if(l>1e-4)N.xz+=e/l*g*smoothstep(-.085,.0,d)*.34;N.xz+=normalize(vL.xz)*bd*(r-.855)*7.;}
   {float n=36.,t=(fract(atan(q.x,q.y)/6.2831853*n)-.5)/n*6.2831853*r;k=max(k,smoothstep(.0155+pr,.0155-pr,length(vec2(t,r-.855))));}
   vec3 pk=uPk*(1.-re*min(x*1.2,1.)*.92),pl=uPk/max(uPk.r,max(uPk.g,uPk.b)),lc=mix(mix(vec3(1.,.60,.19),pl,.80),vec3(1.,.085,.045),re),lg=mix(vec3(1.,.60,.19),vec3(1.,.085,.045),re);float en=max(g,bd);
   s.ao*=1.-.30*uX.y*smoothstep(.045,.0,abs(d));s.alb=mix(s.alb+uPk*.010,pk*(.92+.55*g0)*mix(1.,.66+.44*smoothstep(-.105,-.012,d),g),en);s.ro=mix(s.ro,.17+.05*q2.x,en);
   s.em+=lc*(g*.42*x+bd*(.10+.34)*x)+lg*(ot*x*.80+k*(1.-ot)*max(x*.55,uX.z)+exp(-max(d,0.)*9.)*x*uX.y*.040);
   s.alb*=1.-k;s.F0=mix(s.F0,vec3(1.,.70,.285)*(.90+.4*q1.y),k);s.ro=mix(s.ro,.235+.12*q2.x,k);bp=mix(bp,.03,k);}}
 N=normalize(N+(q1*.6+q2*.75)*bp*2.);s.N=N;o=vec4(lit(s,vW,vS,1.2)*uDim,1.);}`;
const FT=HEAD+ENV+SHD+`in vec3 vL,vW,vN,vS;in vec4 vC;out vec4 o;uniform vec4 uPl[4],uPc[4],uSt[4],uTt;
float sei(vec2 p){p=vec2(p.x,-p.y)*3.1;float j0=ceil((p.y-1.)*2.);for(int k=0;k<5;k++){float j=j0+float(k),m=mod(j,2.);vec2 c=vec2(2.*floor((p.x-m)*.5+.5)+m,j*.5);float d=length(p-c);if(d<1.)return .024-min(min(abs(d-.955),abs(d-.72)),min(abs(d-.475),abs(d-.23)));}return -1.;}
void main(){vec2 p=vW.xz;float R=length(p);vec4 a=texture(uNz,p*.37+.2),b=texture(uNz,p*1.9+.6),c=texture(uNz,p*7.1);Sf s;s.em=vec3(0.);s.ao=1.;s.alb=vec3(.0058,.0040,.0038)*(1.+.5*(a.x-.5));s.F0=vec3(.024,.0195,.0155);s.ro=.060+.035*b.y;vec3 gc=vec3(1.,.70,.285);
 float d=-1.,w=sei(vec2(p.x,p.y));float pw=max(fwidth(p.x)*3.1,1e-4),gw=smoothstep(-pw,pw,w)*.17;d=max(d,.0055-abs(R-1.345));d=max(d,.0018-abs(R-1.372));
 {float l=min(uTt.x>.5&&uTt.z<.5?abs(p.x):9.,uTt.y>.5?abs(p.y):9.);if(uTt.z>.5&&p.y>0.)l=min(l,abs(p.x));if(uTt.w>.5&&p.x>0.)l=min(l,abs(p.y));if(R>1.36)d=max(d,.0042-l);gw*=smoothstep(.02,.035,l);}
 for(int i=0;i<4;i++){vec4 z=uSt[i];if(z.z>0.){float k=smoothstep(.20,.02,length(max(abs(p-z.xy)-z.zw,0.)));gw*=1.-.94*k;s.ao*=1.-.45*k;}}
 float px=max(fwidth(d),1e-4),gd=max(smoothstep(-px*.6,px*.6,d),gw*smoothstep(1.375,1.385,R));
 s.alb*=1.-gd;s.F0=mix(s.F0,gc*(.70+.5*b.x),gd);s.ro=mix(s.ro,.24+.10*c.y,gd);
 for(int i=0;i<4;i++){vec4 z=uPl[i];if(z.z<=0.)continue;float r=max(length(p-z.xy)-z.z,0.);s.ao*=1.-.75*exp(-r*11.);s.em+=uPc[i].rgb*uPc[i].a*(exp(-r*3.2)*.050+gd*exp(-r*1.5)*.55);}
 {float r=max(R-1.24,0.);s.ao*=1.-.80*exp(-r*8.);}
 vec3 V=normalize(uCam-vW),N=normalize(vec3((a.x-.5)*.004,1.,(a.y-.5)*.004)),H=normalize(V+uKey),Rf=reflect(-V,N);s.N=N;float nv=max(dot(N,V),.03),nl=max(dot(N,uKey),0.),sh=shadow(vS,.0022,2.),fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-s.ro),s.F0)-s.F0)*fr;
 vec3 E=env(Rf,s.ro*.7+gd*.22)+lan(vW,Rf,s.ro+.08)*1.6;vec3 cc=F*E*mix(s.ao,1.,.45)*mix(.85,1.5,gd);cc+=s.alb*(vec3(.120,.108,.112)*uAmb+dif(vW,N)*1.25)*s.ao+F*gd*dif(vW,N)*.14;cc+=uKeyC*nl*sh*(s.alb*.34+F*min(ggx(max(dot(N,H),0.),max(s.ro,.16)),6.)*.14)*mix(s.ao,1.,.4);cc+=gd*gc*.020*uAmb*sh;
 cc+=vec3(1.,.60,.28)*.0055*uAmb*exp(-R*R*.30)*mix(.55,1.,sh)*s.ao;cc*=smoothstep(5.2,1.9,R)*.94+.06;o=vec4(cc*uDim+s.em,1.);}`;
const VDU=HEAD+GYS+`in vec4 aP;in vec4 aN;uniform mat4 uVP;uniform sampler2D uWh;uniform vec4 uGo,uSd,uHp,uMk[2];uniform vec3 uCam;uniform float uPx,uT;out vec4 c;out float k0;
void main(){vec2 A=aP.xy,B=aP.zw;vec4 s=aN;float w=textureLod(uWh,A/2.1+.5,0.).z*uGo.y*ged(length(A)),g=8.5;vec3 p=vec3(A.x,gy(length(A))+w+.003,A.y);float air=0.,spin=0.;
 float tl=uSd.x-length(A-uHp.xy)*uHp.z-s.w*.035;if(uSd.x>=0.&&tl>0.){float d0=length(A-uHp.xy),T=mix(.42,2.05,pow(s.x,1.7))*uSd.w*mix(1.10,.72,clamp(d0*.6,0.,1.)),k=tl/T,yb=gy(length(B))+.003;
  if(k<1.){float e=k*k*(3.-2.*k);vec2 o=(A-uHp.xy)/max(d0,.06);p.xz=mix(A,B,e)+o*sin(3.14159*k)*uHp.w*(.25+.75*s.y)+vec2(-o.y,o.x)*sin(3.14159*k)*(s.z-.5)*.35;p.y=mix(p.y,yb,k)+.5*g*T*tl-.5*g*tl*tl;air=1.;spin=tl*(9.+22.*s.y);}
  else{float q=tl-T,h=.085*s.y*exp(-q*7.)*abs(sin(q*(17.+6.*s.z)));vec2 dr=(vec2(s.z,s.w)-.5)*.10*exp(-q*6.);p=vec3(B.x+dr.x,yb+h+textureLod(uWh,B/2.1+.5,0.).z*uGo.y*ged(length(B)),B.y+dr.y);spin=q*5.*exp(-q*3.);}}
 else{float j=uSd.y*(.35+.65*s.y);p.y+=j*.05*abs(sin(uT*(31.+17.*s.z)+s.w*6.28));p.xz+=j*.006*vec2(sin(uT*47.+s.x*90.),cos(uT*41.+s.z*70.));}
 vec4 q=uVP*vec4(p,1.);gl_Position=q;float r=mix(.0025,.0054,s.y*s.y)*uPx/max(q.w,.05)*2.;float a=min(1.,60./max(r,1.));k0=smoothstep(14.,46.,r);gl_PointSize=clamp(r,1.6,60.);
 vec3 n=normalize(vec3(sin(s.x*61.+spin),1.2+cos(s.z*37.+spin*1.3),cos(s.w*53.-spin*.8))),V=normalize(uCam-p),H=normalize(V+normalize(vec3(-.46,.80,.40)));float gl=pow(max(dot(n,H),0.),26.),tw=.6+.4*sin(uT*(.5+s.w*1.7)+s.x*40.);
 vec3 b=mix(vec3(1.,.70,.32),vec3(1.,.90,.62),s.z);float mk=1.;for(int i=0;i<2;i++){vec4 k=uMk[i];if(k.w>0.)mk*=1.-k.w*(.14+.70*smoothstep(.70,.0,length(max(abs(p.xz-k.xy)/k.z-.42,0.))))*(1.-air);}
 c=vec4(b*(.62+.60*s.y+4.6*gl*tw+air*.25)*mk*uSd.z,min(1.,r/1.6)*uSd.z*mix(1.,.30,k0));if(uSd.z<=.001)gl_Position=vec4(2.,2.,2.,1.);}`;
const FDU=HEAD+`in vec4 c;in float k0;out vec4 o;uniform float uDim,uAmb,uGl;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);float a=smoothstep(1.,mix(.55,.15,k0),d)*c.a;if(a<.02)discard;vec3 q=c.rgb*(.62+.55*(1.-d))*(uAmb*.75+uGl)*uDim;o=vec4(q*a,a);}`;
const VZ=HEAD+`in vec2 aP;uniform mat4 uVP;uniform vec4 uZ,uZc;out vec2 u;out vec2 q;void main(){q=aP*2.-1.;vec2 p=q*uZ.w;float c=cos(uZ.z),s=sin(uZ.z);p=mat2(c,-s,s,c)*p;u=(uZc.xy+vec2(aP.x,1.-aP.y))/vec2(4.,2.);gl_Position=uVP*vec4(uZ.x+p.x,uZc.z,uZ.y-p.y,1.);}`;
const FZ=HEAD+`in vec2 u,q;out vec4 o;uniform sampler2D uZi;uniform vec4 uZk;void main(){vec4 t=texture(uZi,u);vec3 z=t.rgb/max(t.a,.02);float l=max(z.r,z.g),y=clamp((z.g-.10)/.62,0.,1.);vec3 c=mix(vec3(.90,.36,.075),vec3(1.,.80,.40),smoothstep(.0,.62,y));c=mix(c,vec3(1.,.95,.78),smoothstep(.62,1.,y));c*=smoothstep(.12,.52,l);o=vec4(c*uZk.x*t.a*uZk.w,t.a*uZk.w);}`;
const FR0=HEAD+NOI+`in vec2 u;out vec4 o;uniform mat4 uIV;uniform vec3 uCam;uniform float uT,uAmb;uniform vec4 uBk;
void main(){vec4 a=uIV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-uCam);vec3 c=mix(vec3(.0050,.0024,.0018),vec3(.0014,.0011,.0016),smoothstep(-.1,.6,d.y))*uAmb;
 if(uBk.x>.001){float g=smoothstep(-.02,.22,d.y)*exp(-pow(max(d.y-uBk.y,0.)*2.1,2.));c+=vec3(1.,.42,.12)*uBk.x*.42*g*(.7+.6*vn(d.xz*3.+uT*.05));}o=vec4(c,1.);}`;
const LZ={lite:null,full:null,gn:null,gf:0,lo:0},GNS=1024,LZA=['aPos','aOct','aAtt','aLo'];
function*lzUp(D,k){const o={};for(const m of D.H[k]){const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(D.b,D.D0+m.vo,m.nv*12),gl.STATIC_DRAW);for(const[l,n,t,a]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.BYTE,6],[2,2,gl.UNSIGNED_BYTE,8],[3,2,gl.BYTE,10]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,12,a)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint8Array(D.b,D.D0+m.io,m.ni*2),gl.STATIC_DRAW);gl.bindVertexArray(null);const s=[0,1,2].map(i=>m.bmax[i]-m.bmin[i]);o[m.name]={vao,n:m.ni,mn:m.bmin,sz:s,Q:M4.chain(M4.T(...m.bmin),M4.S(...s))};yield}return o}
const OCD=`vec3 octd(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-v.z,0.);v.x+=v.x>=0.?-t:t;v.y+=v.y>=0.?-t:t;return normalize(v);}
`;
const VLZ=HEAD+OCD+GYS+`in vec3 aPos;in vec2 aOct,aAtt,aLo;uniform mat4 uVP,uM,uSM;uniform vec3 uBm,uBs;uniform sampler2D uWh;uniform vec4 uGo;out vec3 vL,vW,vN,vS;out vec2 vC;flat out int vM;
void main(){vec3 p=uBm+aPos*uBs,n=octd((aOct*127.*256.+aLo*127.)/32512.);vL=p;
#if PT==0
 {vec2 q=aAtt.y*255.>=191.5&&aAtt.y*255.<223.5?vec2(0.,.782):p.xz;vec4 h=textureLod(uWh,q/2.1+.5,0.);p.y+=h.z*uGo.y*ged(length(q))*step(-.02,p.y);}
#endif
 vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*n;float a=floor(aAtt.y*255.+.5),m=floor(a/32.);vM=int(m);vC=vec2(aAtt.x,(a-m*32.-16.)/15.);vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const FLZ=HEAD+ENV+SHD+GLD+GYS+`in vec3 vL,vW,vN,vS;in vec2 vC;flat in int vM;out vec4 o;uniform mat4 uM;uniform sampler2D uWh,uRef,uGn;uniform vec2 uRes;uniform float uRk;uniform vec4 uGo,uMk[2],uQ;uniform int uPt;uniform vec3 uSk[2];
vec3 toW(vec3 n){return normalize(mat3(uM)*n);}vec3 toL(vec3 v){return normalize(v*mat3(uM));}
vec3 er(vec3 d,float f){float c=cos(uGo.z),s=sin(uGo.z);d.xz=mat2(c,s,-s,c)*d.xz;return env(d,f);}
vec3 gld(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx,float od,float rb){float a=tw(P*.62+.17,w3),b=tw(P*1.9+.4,w3),g=tw(P*6.3,w3);vec3 f1=tri(P*2.1,w3)-.5,f2=trs(P*.62,w3);
 float pat=clamp((1.-A)*1.15+cc*1.2+od*smoothstep(.54,.74,a)-.45*cx-.10,0.,1.);vec3 n=toW(normalize(B+f2*.050+f1*.026)),F0=mix(vec3(1.,.625,.200),vec3(.055,.024,.0095),pat);return gold(n,V,vW,vS,F0,rb+mix(.0,.32,pat)+.15*(g-.5)+.10*smoothstep(.45,.70,b),A,1.6)*(1.+.42*cx);}
#if PT!=1
vec3 brz(vec3 B,vec3 V,vec3 w3,vec3 P,float A,float cc,float cx){float a=tw(P*.55+.07,w3),b=tw(P*1.75+.2,w3),c=tw(P*5.1,w3);vec3 f1=tri(P*2.3,w3)-.5;
 float rub=smoothstep(.10,.72,clamp(.95*cx+.36*smoothstep(.47,.62,a)+.40*(c-.5)-.9*cc-1.1*(1.-A)+.10,0.,1.)),gr=clamp(1.5*(1.-A)+1.15*cc+1.4*(b-.52)-.30*cx,0.,1.);vec3 F0=mix(vec3(.140,.070,.030),vec3(.94,.565,.200),rub);F0=mix(F0,vec3(.026,.017,.010),smoothstep(.25,.85,gr)*.9);gK=vec3(.016,.0065,.0024);gE=vec3(.95,.72,.42);
 return gold(toW(normalize(B+f1*.07)),V,vW,vS,F0,mix(.40+.32*(b-.5),.205+.20*(c-.5),rub)+.18*gr,A,1.6)*(1.+.30*cx);}
#endif
void main(){
#if PT==2
 vec3 V=normalize(normalize(uCam)+vec3(.17,0.,-.17)),N=normalize(vN),c;
#else
 vec3 V=normalize(uCam-vW),N=normalize(vN),c;
#endif
 float A=vC.x,bq=vC.y;
#if PT==0
 vec2 p=vL.xz;float R=length(p);
 if(vL.y>-.02&&uGo.y>0.){vec4 h=texture(uWh,p/2.1+.5);N=normalize(N-vec3(h.x,0.,h.y)*uGo.y*ged(R)*max(N.y,0.));}
 if(uQ.z>.5&&R<.957&&vL.y>-.02){vec4 t=texture(uGn,p*.495+.5);vec2 g=(t.xy-.5)*2.;N=normalize(mat3(uM)*vec3(g.x,sqrt(max(1.-dot(g,g),.04)),g.y));A=t.z;bq=t.w*2.-1.;}
#elif PT==2
 vec2 p=vL.xz/.17;if(uQ.z>1.5&&vM==7)p+=vec2(.363,.713);float R=length(p);
 if(vM==7){vec4 t=texture(uGn,p*.495+.5);vec2 g=(t.xy-.5)*2.;N=normalize(mat3(uM)*vec3(g.x,sqrt(max(1.-dot(g,g),.04)),g.y));A*=t.z;bq=t.w*2.-1.;}
#endif
 {float k=dot(N,V);if(k<.02)N=normalize(N+V*(.02-k));}vec3 B=toL(N),w3=trw(B);float cc=clamp(-bq,0.,1.),cx=clamp(bq,0.,1.),nv=max(dot(N,V),.03),fr=pow(1.-nv,5.);
#if PT==0
 if(vM==7){
#elif PT==2
 if(vM==7&&R<.605){
#endif
#if PT!=1
  vec2 rd=p/max(R,1e-4),td=vec2(-rd.y,rd.x);vec4 n1=texture(uNz,p*.62+.13),n2=texture(uNz,p*2.7+.4),n3=texture(uNz,p*9.);float in0=smoothstep(.375,.340,R),hm=smoothstep(.404,.412,R),ln=texture(uNz,vec2(R*2.6,.31)).x*.55+texture(uNz,vec2(R*11.,.77)).x*.45;
  float pat=clamp((1.-A)*1.0+cc*mix(.25,.85,hm)+hm*(.55*smoothstep(.40,.72,n1.w*.62+ln*.40))-.45*cx,0.,1.);vec3 F0=mix(vec3(1.,.655,.250),vec3(.115,.052,.018),pat);float ro=mix(mix(.150,.185,in0),.40,pat)+(.05*(n1.y-.5)+.06*(n2.y-.5))*(1.-.75*in0)+.10*(ln-.5)*in0,sp=mix(.10,.21,in0);
  vec2 t=((n3.xy-.5)*.030+(n2.zw-.5)*.030)*(1.-.85*in0)+rd*(ln-.5)*.060*in0;N=normalize(N+vec3(t.x,0.,t.y));{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.35*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
  nv=max(dot(N,V),.03);fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.,.82,.52)*(1.-ro),F0)-F0)*fr,E=vec3(0.);float ws=0.;for(int i=-3;i<=3;i++){float q=float(i)/3.,w=exp(-q*q*1.5);E+=er(reflect(-V,normalize(N+vec3(rd.x,0.,rd.y)*q*sp)),ro*.50)*w;ws+=w;}E/=ws;{vec3 r=reflect(-V,N);float k=dot(r,vec3(0.,.80,-.60));E*=1.+.55*in0;E+=vec3(1.,.79,.50)*uAmb*in0*(.022+.115*smoothstep(.80,1.,k)*(.30+1.4*ln));}
  float so=clamp(pow(nv+A,exp2(-12.*ro-1.))-1.+A,0.,1.);E=mix(gK*uAmb,E,so);vec3 Rv=reflect(-V,N);
#if PT==0
  if(uRk>0.){vec2 k=gl_FragCoord.xy/uRes+vec2(N.x,-N.z)*.10;float w=.0035+ro*.030;vec4 r=vec4(0.);float wt=0.;for(int i=-2;i<=2;i++){float q=float(i)/2.,z=1.-.6*q*q;r+=texture(uRef,k+vec2(w*q*.4,w*q))*z;wt+=z;}r/=wt;E=mix(E,r.rgb,r.a*.80);}
#endif
  E+=lan(vW,Rv,ro+.10)*1.7;float sh=shadow(vS,.0022,1.4),nl=max(dot(N,uKey),0.);vec3 H=normalize(V+uKey);float th=dot(H.xz,rd),tb=dot(H.xz,td),nh=max(dot(N,H),0.),ax=.34+.3*ro,ay=.09+.5*ro;vec2 tl=vec2(dot(N.xz,rd),dot(N.xz,td));float e=(pow((th-tl.x)/ax,2.)+pow((tb-tl.y)/ay,2.))/max(nh*nh,.01);
  c=F*E+F*dif(vW,N)*.10+uKeyC*nl*sh*F*(exp(-e)*.62+.020)*A;c*=mix(.62,1.,sh);c*=1.+.35*cx;
#if PT==0
  c+=vec3(1.,.50,.13)*uGo.w*.35*cc;
  c*=mix(1.,SDK,smoothstep(.612,.590,R));
  for(int i=0;i<2;i++){vec4 k=uMk[i];if(k.w>0.)c*=1.-k.w*smoothstep(.75,.0,length(max(abs(p-k.xy)/k.z-.50,0.)));}
#endif
 }else
#endif
 if(vM==1||vM==7){
#if PT==0
  bool dr=R>.632&&R<.900;c=gld(B,V,w3,vL*1.5,A,cc,cx,dr?.22:.34,dr?.165:.150);if(dr){float fa=smoothstep(.0005,.0014,length(fwidth(vL)));c=c*(1.10+.24*fa+.36*fa*smoothstep(.70,-.10,p.y))+vec3(.085,.049,.0145)*uAmb*A*(.35+.65*nv)*fa;}
  c+=vec3(1.,.50,.14)*uGo.w*.13*smoothstep(.3,.95,cc+(1.-A)*.6);
#elif PT==1
  c=gld(B,V,w3,vL*(uPt==2?1.3:uPt==3?2.6:4.),A,cc,cx,uPt==2?.22:.34,.150);
#else
  c=gld(B,V,w3,vL*4.,A,cc,cx,.34+uQ.y*.5,.150+uQ.y*.10);
#endif
 }
#if PT!=1
 else if(vM==0){vec3 P=vL*(PT==2?5.:2.1);
#if PT==0
  if(vL.y>-.03&&R>.62&&R<.91){
   float w=.0125,k=(R-.63)/w,i=floor(k),n=floor(6.2831853*(.63+(i+.5)*w)/w),a=atan(p.x,p.y)/6.2831853*n+mod(i,2.)*.5;vec2 q=vec2(fract(a)-.5,fract(k)-.5);float px=fwidth(k),fd=smoothstep(.55,.16,px),d=length(q),m=smoothstep(.48,.36,d);vec2 rd=p/R,td=vec2(rd.y,-rd.x);N=normalize(N+vec3(td.x*q.x+rd.x*q.y,0.,td.y*q.x+rd.y*q.y)*2.4*m*fd);B=toL(N);cx=max(cx,.80*m*fd);cc=mix(cc,max(cc,.75*(1.-m)),fd);A*=mix(1.,mix(.45,1.,m),fd);}
#endif
  c=brz(B,V,w3,P,A,cc,cx);
#if PT==0
  c+=vec3(1.,.47,.12)*uGo.w*(.020+.085*smoothstep(.45,.95,cc)*(1.-.5*A));
#endif
 }
#endif
 else if(vM==3){
  float f=tw(vL*vec3(9.,9.,9.),w3),g=tw(vL*31.,w3),pf=fwidth(bq)*9.,th=mix(.5,.5+.5*sin(bq*26.),smoothstep(2.6,.7,pf));Sf s;s.alb=mix(vec3(.085,.0030,.0034),vec3(.40,.0115,.0095),clamp(.22+.62*cx-.8*cc+.5*(f-.5)+.7*(g-.5)+.55*(th-.5),0.,1.))*(.40+.60*A);s.F0=vec3(.055,.013,.011);s.em=vec3(0.);s.N=toW(normalize(B+(tri(vL*17.,w3)-.5)*.40));s.ro=.56+.2*(g-.5);s.ao=A;c=lit(s,vW,vS,1.6);c+=vec3(.55,.050,.034)*pow(1.-nv,2.5)*(.05+.12*A)*uAmb;c+=s.alb*vec3(.22,.20,.19)*uAmb*A;}
#if PT==1
 else if(vM==2){float b=tw(vL*2.2,w3),g=tw(vL*9.,w3);Sf s;s.alb=vec3(.0062,.0038,.0032)*(.7+.6*b)*(1.+1.6*cx);s.F0=vec3(.046,.041,.036);s.em=vec3(0.);s.N=toW(normalize(B+trs(vL*1.6,w3)*.012));s.ro=.10+.06*b+.03*g;s.ao=A;c=lit(s,vW,vS,1.7);c*=vec3(.80,.62,.46)/(1.+max(max(c.r,c.g)-.014,0.)*30.);}
 else if(vM==4){
  float a=atan(vL.x,vL.z),g=tw(vL*13.,w3),lt=1.,gs=0.;vec3 T;float cv=.45+.5*cx-.7*cc;
  if(uPt==3){float r=length(vL.xz),h=(vL.y-.739+.0032*sin(3.*a+.5))/.040333-5.*a/6.2831853,k=floor(h),f=h-k,pw=min(fwidth(vL.y)*.7+fwidth(r)*.5,.02);
   vec4 w1=texture(uNz,vec2(a*.42+k*.37,f*.55+k*.21)),w2=texture(uNz,vec2(a*1.6+k*.61,f*.9+k*.13));B.y+=((w1.x-.5)*.26+(w2.y-.5)*.20)*smoothstep(.0,.25,f);B=normalize(B);cv+=(w1.w-.5)*.22;
   T=vec3(cos(a),.245,-sin(a));lt=mix(1.,.80+.20*sin(f*130.),smoothstep(.0030,.0008,pw));lt*=mix(1.,.90+.10*sin((a*r+k*.013)*1900.),smoothstep(.0012,.0004,pw));
   float d=abs(f-.20)*.0403,s=fract(a*r/.0150+k*.37),e=.0014;gs=smoothstep(e+pw*.75,max(e-pw*.75,0.),d)*smoothstep(.10,.24,s)*smoothstep(.90,.76,s)*min(1.,e*2.6/max(pw,.0001));cv-=.35*smoothstep(e*4.+pw,e,d)*(1.-gs);}
  else{float q=a*2.6+vL.y*.6*sin(a*3.);vec4 n=texture(uNz,vec2(q,vL.y*.35)),n2=texture(uNz,vec2(q*2.7,vL.y*.5));B=normalize(B+vec3(cos(a),0.,-sin(a))*((n.x-.5)*1.3+(n2.y-.5)*1.1));cv+=(n.w-.5)*.9+(n2.w-.5)*.8;T=vec3(-sin(a)*.1,1.,-cos(a)*.1);}
  vec3 al=mix(uSk[0],uSk[1],clamp(cv+.4*(g-.5),0.,1.))*lt*(.35+.65*A),Nw=toW(B),Tw=normalize(mat3(uM)*T),H=normalize(V+uKey);float sh=shadow(vS,.0026,1.7),th=dot(Tw,H),nl=max(dot(Nw,uKey)*.85+.15,0.);
  Sf s;s.alb=al*.92;s.F0=vec3(.030)+uSk[1]*.22;s.em=vec3(0.);s.N=Nw;s.ro=.36+.16*(g-.5);s.ao=A;c=lit(s,vW,vS,1.7)+al*vec3(.24,.22,.21)*uAmb*A;
  c+=uKeyC*(uSk[1]*.85+.03)*pow(max(1.-th*th,0.),70.)*nl*sh*.34*lt*A;c+=(uSk[1]*.6+.03)*pow(1.-nv,2.4)*(.06+.20*A)*uAmb;
  if(gs>.001){vec3 n=toW(normalize(B+vec3(0.,.5*sign(fract(vL.y*400.)-.5),0.)));c=mix(c,gold(n,V,vW,vS,vec3(1.,.66,.26),.34,A,1.6)*1.25+vec3(.10,.060,.018)*uAmb*A,gs);}}
 else if(vM==5){
  float a=atan(vL.x,vL.z),y=vL.y,g=texture(uNz,vec2(a*.8,y*.35)).x*.6+texture(uNz,vec2(a*3.1,y*.9)).y*.4,pw=min(length(fwidth(vL))*.55,.006),d=1.;Sf s;s.alb=mix(vec3(.0060,.0032,.0024),vec3(.040,.0175,.0095),smoothstep(.40,.72,g))*(1.+1.4*cx)*(1.-.6*cc);s.F0=vec3(.048);s.em=vec3(0.);s.N=toW(normalize(B+(tri(vL*vec3(9.,1.5,9.),w3)-.5)*.05));s.ro=.24+.16*(g-.5);s.ao=A;c=lit(s,vW,vS,1.7);c+=vec3(.30,.17,.09)*cx*cx*.030*uAmb;
  if(uPt==3){if(y>.100&&y<.295)d=sqrt(max(2.+2.*cos(3.*(a+(y-.098)/.199*7.2257)),0.))/3.*.0205;else if(y>.327&&y<.551){float t=(y-.323)/.232*4.71239;d=min(sqrt(max(2.-2.*cos(2.*(a+t)),0.)),sqrt(max(2.-2.*cos(2.*(a-t)),0.)))*.5*.0205;}
   float w=.00155,m=smoothstep(w+pw*.8,max(w-pw*.8,0.),d)*min(1.,w*2.4/max(pw,.0001));if(m>.001)c=mix(c,gold(toW(B),V,vW,vS,vec3(1.,.64,.23),.26,max(A,.6),1.6)*1.15+vec3(.060,.034,.010)*uAmb,m);}}
#endif
#if PT==2
 else if(vM==2)c=vec3(.0040,.0022,.0016)+vec3(1.,.075,.020)*uQ.w;
 else if(vM==5)c=gold(toW(normalize(B+(tri(vL*26.,w3)-.5)*.5)),V,vW,vS,vec3(1.,.55,.27),.34,A,1.6)*1.3+vec3(1.,.11,.03)*uQ.w*.30;
#endif
 else{
  float a=tw(vL*5.+N*.30,w3),b=tw(vL*14.,w3);vec3 T=normalize(-V*.75-N*.66);c=mix(vec3(.42,.095,.008),vec3(1.,.60,.185),pow(nv,1.5))*(.24+.66*a+.16*(b-.5))*(.86+uGo.w*1.3)*mix(.40,1.,A);c+=vec3(1.,.66,.26)*(uKeyC*pow(max(dot(N,uKey),0.),2.)*.050+env(T,.2)*.30+dif(vW,N)*.3);c+=env(reflect(-V,N),.22)*(.05+.80*fr)*A;c+=uKeyC*ggx(max(dot(N,normalize(V+uKey)),0.),.13)*.030;}
#if PT==2
 if(uQ.y>0.&&vM!=2&&vM!=5)c=mix(c,vec3(dot(c,vec3(.35,.55,.10)))*vec3(1.22,.84,.58),uQ.y)*uQ.x;
#endif
 o=vec4(keep(c)*uDim,1.);}`;
const lzProg=(pt)=>{const d=s=>shFix(s).replace(HEAD,HEAD+'#define PT '+pt+'\n#define SDK .50\n');return prog(d(VLZ),d(FLZ),LZA)};
const VBG=HEAD+OCD+`in vec3 aPos;in vec2 aOct,aAtt,aLo;uniform vec3 uBm,uBs;out vec3 vN;out vec2 vC;void main(){vec3 p=uBm+aPos*uBs;vN=octd((aOct*127.*256.+aLo*127.)/32512.);float a=floor(aAtt.y*255.+.5);vC=vec2(aAtt.x,(a-floor(a/32.)*32.-16.)/15.);gl_Position=vec4(p.x*.99,p.z*.99,-p.y*2.,1.);}`,FBG=HEAD+`in vec3 vN;in vec2 vC;out vec4 o;void main(){vec3 n=normalize(vN);o=vec4(n.xz*.5+.5,vC.x,clamp(vC.y*.5+.5,0.,1.));}`;
function*bakeGong(g){if(!LZ.gn){const t=LZ.gn=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,Math.log2(GNS)-1,gl.RGBA8,GNS,GNS);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.pbg=prog(VBG,FBG,LZA)}
 const f=fboT(LZ.gn),d=gl.createRenderbuffer(),p=G.pbg;gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,GNS,GNS);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);gl.viewport(0,0,GNS,GNS);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(.5,.5,1,.5);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.useProgram(p.p);gl.uniform3fv(p.u.uBm,g.mn);gl.uniform3fv(p.u.uBs,g.sz);gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_SHORT,0);gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);gl.deleteRenderbuffer(d);yield;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,LZ.gn);gl.generateMipmap(gl.TEXTURE_2D)}
const inv4=m=>{const o=new Float32Array(16),a=m,b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]],d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
 o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o};
const KEYD=V3.nz([-.46,.80,.40]),YT=-.27,ML=.86,MH=.140;
const MD={};
function models(){
 for(const[k,n]of[['plate',40],['plateL',36]]){const M=new Mesh();M.lathe([[1.0,0,2,.4],[1.004,.075,2,.8],[.985,.105,0],[.955,.118,0],[.930,.112,0],[.918,.098,0,.8]],n);M.lathe([[.918,.090,6,.7],[.0001,.078,6]],n);MD[k]=M.up()}
 {const M=new Mesh();M.lathe([[7,YT,2],[3,YT,2],[1.6,YT,2],[.9,YT,2]],32);MD.table=M.up()}}
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,4,3],tgt:[0,0,0],fov:.55,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,dim:1,exp:1.16,fade:1,bl:.10,rad:0,rc:[.5,.5],ca:0,vig:.34,sat:1.05,ray:0,rayP:[0,.1,0],rayC:[1,.72,.30],wv:[0,0,0,0],dg:0,vp:null,
 go:0,gl:0,spin:0,wa:1,bk:0,bky:.12,ref:1,
 sd:{t:-1,shk:0,vis:1,hi:1,hx:0,hz:.6,sp:.35,vw:.12}};
const MA=[];
const PL=[];
const SG=[];
const ZS=[];
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.12){Object.assign(LA[i],{p,c,i:v,r})}
function malM(m){if(m.free)return m.free;const u=[Math.sin(m.a),0,Math.cos(m.a)],c=Math.cos(m.th),s=Math.sin(m.th),a=[u[0]*c,s,u[2]*c],z=[-u[0]*s,c,-u[2]*s],x=V3.x(a,z);return new Float32Array([x[0],x[1],x[2],0,a[0],a[1],a[2],0,z[0],z[1],z[2],0,m.x,GY(.6)+MH+.004,m.z,1])}
const malHead=m=>M4.pt(malM(m),[0,ML,0]);
const SKC=[[.26,.185,.105,.80,.69,.50],[.0025,.034,.030,.012,.205,.165],[.004,.011,.050,.020,.070,.270],[.024,.0040,.030,.142,.022,.125]].map(v=>new Float32Array(v));
const PKC=SKC.map(c=>new Float32Array([0,1,2].map(i=>c[i]*.25+c[i+3]*.75))),CHIP=['#e8d3a4','#1fa58c','#4a78e0','#b0489c'];
const tasM=(M,m)=>{const p=M4.pt(M,[0,TSY,0]);return M4.chain(M4.T(...p),M4.Y((m.a||0)+PI),M4.X(m.tw||0),M4.Z(m.tz||0))},TSY=-.050;
const I4=M4.I(),QN=[1,0,0,0],QG=[1,0,1,0];
function lzList(S){const o=[],bk=LZ.gf&&S===LZ.lite;MA.forEach((m,i)=>{if(m.on===false)return;const M=malM(m),sk=SKC[i%4];o.push({g:S.mal,k:1,pt:3,M,sk,q:QN},{g:S.tas,k:1,pt:4,M:tasM(M,m),sk,q:QN})});
 if(V.pl!==0)for(const q of SG){const M=M4.chain(M4.T(q.x,q.y,q.z),M4.Y(q.ry),M4.X(q.rx||0),M4.Z(q.rz||0),M4.S(q.s));o.push({g:q.bad?S.gob:S.gog,k:2,pt:0,M,q:q.bad?[BDK,.75,0,q.hot||0]:QN});if(q.bad&&q.d){const d=q.d;o.push({g:S.shd,k:2,pt:0,M:M4.chain(M,M4.T(d.x,d.y,d.z),M4.Y(d.ry),M4.X(d.rx),M4.Z(d.rz)),q:[BDK*1.5,.6,2,q.hot||0]})}}
 o.push({g:S.gng,k:0,pt:0,M:I4,q:bk?QG:QN},{g:S.rop,k:1,pt:1,M:I4,q:QN},{g:S.std,k:1,pt:2,M:I4,q:QN});return o}
const BDK=.30;
const WV={i:0,acc:0,on:0,q:[]};
function waveInit(){const F=G.f32?gl.RG32F:gl.RG16F,T=G.f32?gl.FLOAT:gl.HALF_FLOAT;WV.t=[0,1].map(()=>{const t=tex2(WN,WN,F,gl.RG,T);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);return t});WV.f=WV.t.map(fboT);WV.gt=tex2(WN,WN,gl.RGBA16F,gl.RGBA,gl.HALF_FLOAT);WV.gf=fboT(WV.gt);waveClear()}
function waveClear(){for(const f of[...WV.f,WV.gf]){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}WV.on=0;WV.q.length=0;WV.acc=0}
const thump=(x,z,s,r=.09)=>{WV.q.push([x,z,s,r]);WV.on=6};
function waveRun(dt){if(WV.on<=0)return;WV.on-=dt;WV.acc+=dt*760;let n=Math.min(30,Math.floor(WV.acc));WV.acc-=Math.floor(WV.acc);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.viewport(0,0,WN,WN);gl.useProgram(G.pw.p);
 if(!n&&WV.q.length)n=1;for(let k=0;k<n;k++){const h=new Float32Array(16);WV.q.slice(0,4).forEach((q,i)=>{h.set([q[0],q[1],q[2]/6,q[3]],i*4);q.c=(q.c||0)+1});WV.q=WV.q.filter(q=>(q.c||0)<6);
  gl.bindFramebuffer(gl.FRAMEBUFFER,WV.f[1-WV.i]);bindT(G.pw,'uW',0,WV.t[WV.i]);gl.uniform4fv(G.pw.u.uHt,h);quad();WV.i=1-WV.i}
 gl.bindFramebuffer(gl.FRAMEBUFFER,WV.gf);gl.useProgram(G.pwg.p);bindT(G.pwg,'uW',0,WV.t[WV.i]);gl.uniform1f(G.pwg.u.uF,WV.acc);quad();if(WV.on<=0)waveClear()}
const NS=15000,SA=new Float32Array(NS*4);let sandB=null;
function sandFn(){const n=[4,5,6,7,8,9,10,12][Math.random()*8|0],m=[2,3,3,4][Math.random()*4|0],q=m+[-1,1,2][Math.random()*3|0],b=R(.35,.95),p1=R(0,.6),n2=Math.random()<.5?0:n*2;return(r,a)=>Math.cos(n*a)*Math.sin(PI*m*r*1.55+p1)+b*Math.cos(PI*q*r*1.55)*(n2?Math.cos(n2*a)*.5+.5:1)}
function*sandGen(k=1500){const f=sandFn(),o=new Float32Array(NS*2);let c=0;for(let i=0;i<NS;i++){let x,y;const r0=.05+.545*Math.sqrt(Math.random()),a0=Math.random()*TAU;x=Math.sin(a0)*r0;y=Math.cos(a0)*r0;if(Math.random()<.93)for(let j=0;j<5;j++){const r=Math.hypot(x,y)+1e-4,a=Math.atan2(x,y),e=.004,v=f(r,a),vr=(f(r+e,a)-v)/e,va=(f(r,a+e/r)-v)/e,g=vr*vr+va*va+.6,s=clamp(v/g,-.05,.05),ux=x/r,uy=y/r;x-=s*(vr*ux+va*uy);y-=s*(vr*uy-va*ux)}
  const s=.0045+.010*Math.random()*Math.random(),t=Math.random()*TAU;x+=Math.cos(t)*s;y+=Math.sin(t)*s;const r=Math.hypot(x,y),l=r>.600?.600/r:1;o[i*2]=x*l;o[i*2+1]=y*l;if(++c>=k){c=0;yield 0}}return o}
let sandG=null,fin=null;
function sandWork(ms=3){if(!sandG||sandB||V.sd.t>=0)return;const t=performance.now();for(;;){const r=sandG.next();if(r.done){sandB=r.value;sandG=null;for(let i=0;i<NS;i++){SA[i*4+2]=sandB[i*2];SA[i*4+3]=sandB[i*2+1]}sandUp();return}if(performance.now()-t>ms)return}}
function sandUp(){gl.bindBuffer(gl.ARRAY_BUFFER,G.sab);gl.bufferSubData(gl.ARRAY_BUFFER,0,SA)}
function sandNext(){if(sandB){for(let i=0;i<NS;i++){SA[i*4]=SA[i*4+2];SA[i*4+1]=SA[i*4+3]}sandUp()}sandB=null;sandG=sandGen();V.sd.t=-1}
async function glStart(on){if(!glBase())return false;G.f32=!!gl.getExtension('EXT_color_buffer_float');G.mc=!shTest(); const ziT=(im,t)=>{gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);return t},T0=()=>gl.createTexture();
 const[zi,D]=await Promise.all([img('./zi-v2.webp'),getZ('./gong-v1',k=>on&&on(k*.6))]);on&&on(.7);G.zi=ziT(zi,T0());gl.generateMipmap(gl.TEXTURE_2D);
 const A7=['aP','aN','aC','aD','aE','aF','aG'],P=(v,f)=>prog(v,shFix(f),A7);G.pg=P(VG,FG);G.pt=P(VG,FT);G.pr=P(VQ,FR0);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.sg=P(VGS,FS0);G.pu2=P(VDU,FDU);G.pz=P(VZ,FZ);G.pw=P(VQ,FWV);G.pwg=P(VQ,FWG);G.lz=[0,1,2].map(lzProg);
 LZ.lite=runZ(lzUp(D,'lite'));runZ(bakeGong(LZ.lite.gng));
 D.more=()=>Promise.all(['b','c'].map(k=>dlZ('./gong-v1'+k+'.bin',null,1))).then(([x,y])=>{const z=new Uint8Array(x.z.length+y.z.length);z.set(x.z);z.set(y.z,x.z.length);return unzS(z,new Uint8Array(D.b))});
 {let zb=null;const zi2={nx:134e3,more:()=>(self.createImageBitmap?fetch('./zi.webp',{priority:'low'}).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>createImageBitmap(b,{premultiplyAlpha:'premultiply',colorSpaceConversion:'none'})):Promise.reject()).catch(()=>img('./zi.webp')).then(i=>{zb=i})};fin=laterZ([[D],function*(){const f=yield*lzUp(D,'full');yield*bakeGong(f.gng);for(const k in f)if(k!=='mal'&&k!=='tas')f[k].sh=LZ.lite[k];LZ.full=f;LZ.gf=1}],[[zi2],function*(){if(!zb)return;const t=ziT(zb,T0());if(zb.close)zb.close();zb=null;yield;gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);yield;gl.deleteTexture(G.zi);G.zi=t}])}
 const mip=(t,o)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,o],[gl.TEXTURE_WRAP_T,o]])gl.texParameteri(gl.TEXTURE_2D,k,v)};gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 {const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,10,gl.RGBA8,512,512);const fb=fboT(t),p=prog(VQ,FN);gl.viewport(0,0,512,512);gl.useProgram(p.p);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.REPEAT);if(G.an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,4);G.nz=t}
 {const t=gl.createTexture(),p=prog(VQ,FEV);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(p.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(p.u.uF,(2**i-1)*.02);quad()}gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 models();waveInit();
 {const v=gl.createVertexArray();gl.bindVertexArray(v);G.sab=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.sab);gl.bufferData(gl.ARRAY_BUFFER,SA.byteLength,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);const b=gl.createBuffer(),s=new Float32Array(NS*4);for(let i=0;i<s.length;i++)s[i]=Math.random();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,s,gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0);gl.bindVertexArray(null);G.sav=v}
 {let g=sandGen(1e9),r;do r=g.next();while(!r.done);for(let i=0;i<NS;i++){SA[i*4]=SA[i*4+2]=r.value[i*2];SA[i*4+1]=SA[i*4+3]=r.value[i*2+1]}sandUp();sandG=sandGen()}
 const inst=(vao,buf,st,at)=>{gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}gl.bindVertexArray(null)};
 {const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pv=v}
 G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);inst(G.pv,G.pvb,64,[[3,0],[4,16],[5,32],[6,48]]);on&&on(.9);await fin();on&&on(1);G.ok=true;return true}
const SU={a:new Float32Array(1024),g:[],n:-1,z:null,sk:0};
function shDue(C,z){let d=SU.n===C.length&&C.length<65?0:9;for(let i=0;i<C.length&&d<.01;i++){const M=C[i][1];if(SU.g[i]!==C[i][0])d=9;for(let k=0;k<16;k++)d=Math.max(d,Math.abs(M[k]-SU.a[i*16+k]))}
 const nz=z!==SU.z;SU.z=z;if(d<1e-5||d<.01&&(mode==='wait'||mode==='go')&&(nz||!SU.sk)){SU.sk=1;return false}
 SU.sk=0;SU.n=C.length;if(C.length<65)C.forEach(([g,M],i)=>{SU.g[i]=g;SU.a.set(M,i*16)});return true}
let simDt=0;const UQ=new Float32Array(4);
function draw(){resize();waveRun(simDt);simDt=0;const W=cv.width,Hh=cv.height,key=KEYD,kc=[2.70*V.key,2.26*V.key,1.70*V.key];
 const SM=M4.mul(orthoXY(2.35,2.65,.5,12),M4.look(V3.add([0,0,0],key,6),[0,0,0]));
 const pr=M4.persp(V.fov,W/Hh,.05,40);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;const ym=.02,vpm=M4.chain(vp,M4.T(0,2*ym,0),M4.S(1,-1,1)),em=[V.eye[0],2*ym-V.eye[1],V.eye[2]],low=V.eye[1]/Math.hypot(...V.eye)<.93;
 const lp=[],lc=[];for(const l of LA){lp.push(...l.p,l.i>.005?l.r:0);lc.push(l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i)}const LP=new Float32Array(lp),LC=new Float32Array(lc),sd=V.sd,MK=new Float32Array(8);ZS.slice(0,2).forEach((z,i)=>MK.set([z.x||0,z.z,z.s*1.25,z.a*.86],i*4));
 const com=(p,v,cam,sh=1)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uEv&&bindT(p,'uEv',4,G.ev);u.uWh&&bindT(p,'uWh',5,WV.gt);u.uNoSh&&gl.uniform1f(u.uNoSh,sh&&!G.nosh?0:1);u.uX&&gl.uniform4f(u.uX,0,0,0,0);u.uGo&&gl.uniform4f(u.uGo,V.go,V.wa,V.spin,V.gl);u.uGn&&bindT(p,'uGn',6,LZ.gn);u.uMk&&gl.uniform4fv(u.uMk,MK);return u};
 const mesh=(u,m,M)=>{u.uM&&gl.uniformMatrix4fv(u.uM,false,M);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.n,gl.UNSIGNED_INT,0)},PM=(V.pl===0?[]:PL).map(p=>M4.chain(M4.T(p.x,YT,p.z),M4.Y(p.ry),M4.S(p.r,p.r*.9,p.r)));
 const lo=LZ.lo||!LZ.full,PT0=lo?MD.plateL:MD.plate,LS=lzList(lo?LZ.lite:LZ.full);
 const lzD=(p,q)=>{const u=p.u,g=q.g;gl.uniformMatrix4fv(u.uM,false,q.M);gl.uniform3fv(u.uBm,g.mn);gl.uniform3fv(u.uBs,g.sz);u.uPt&&gl.uniform1i(u.uPt,q.pt);UQ.set(q.q);u.uQ&&gl.uniform4fv(u.uQ,UQ);if(q.sk&&u.uSk)gl.uniform3fv(u.uSk,q.sk);gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_SHORT,0)};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 const sg=q=>q.g.sh||q.g;if(!G.nosh&&(shDue([...LS.map(q=>[sg(q),q.M]),...PM.map(M=>[PT0,M])],ZS[0]))){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);const u=com(G.sg,SM);for(const q of LS){const g=sg(q);gl.uniformMatrix4fv(u.uM,false,M4.mul(q.M,g.Q));gl.bindVertexArray(g.vao);gl.drawElements(gl.TRIANGLES,g.n,gl.UNSIGNED_SHORT,0)}for(const M of PM)mesh(u,PT0,M);gl.disable(gl.POLYGON_OFFSET_FILL)} let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const parts=v=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);gl.depthMask(true);gl.disable(gl.BLEND)};
 let rk=0;if(V.ref&&!G.noref&&G.scale>.55&&MA.length){const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);com(G.lz[1],vpm,em,0);for(const q of LS)if(q.sk)lzD(G.lz[1],{...q,g:q.pt===3?LZ.lite.mal:LZ.lite.tas});rk=1}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(low){gl.disable(gl.DEPTH_TEST);gl.useProgram(G.pr.p);const u=G.pr.u;gl.uniformMatrix4fv(u.uIV,false,inv4(vp));gl.uniform3fv(u.uCam,V.eye);gl.uniform1f(u.uT,V.t%900);gl.uniform1f(u.uAmb,V.amb*V.dim);gl.uniform4f(u.uBk,V.bk*V.dim,V.bky,0,0);quad();gl.enable(gl.DEPTH_TEST)}
 {let k=-1;for(const q of LS){const p=G.lz[q.k];if(q.k!==k){k=q.k;const u=com(p,vp,V.eye);if(!k){bindT(p,'uRef',3,rk?G.rf.t:G.nz);gl.uniform2f(u.uRes,W,Hh);gl.uniform1f(u.uRk,rk)}}lzD(p,q)}}
 if(PM.length){const u=com(G.pg,vp,V.eye);PM.forEach((M,i)=>{const p=PL[i];gl.uniform4f(u.uX,p.g,p.h,p.rg||0,0);gl.uniform3fv(u.uPk,PKC[i%4]);mesh(u,PT0,M)})}
 {const u=com(G.pt,vp,V.eye),a=new Float32Array(16),c=new Float32Array(16);PL.slice(0,4).forEach((p,i)=>{a.set([p.x,p.z,V.pl===0?0:p.r,0],i*4);const g=p.g;c.set(g>=0?[1,.60,.19,g]:[1,.10,.05,-g*1.3],i*4)});gl.uniform4fv(u.uPl,a);gl.uniform4fv(u.uPc,c);{const t=new Float32Array(16);if(V.pl!==0)PL.slice(0,4).forEach((p,i)=>p.st&&t.set(p.st,i*4));gl.uniform4fv(u.uSt,t)}gl.uniform4f(u.uTt,...(V.div||[1,1,0,0]));mesh(u,MD.table,I4)}
 if(sd.vis>.001){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pu2,vp,V.eye);gl.uniform4f(u.uSd,sd.t,sd.shk,sd.vis,sd.hi);gl.uniform4f(u.uHp,sd.hx,sd.hz,sd.vw,sd.sp);gl.uniform1f(u.uPx,Hh/2/tf);gl.uniform1f(u.uGl,V.go*.75+(LA[0].i>.005?.35*Math.min(1,LA[0].i*.2):0));gl.bindVertexArray(G.sav);gl.drawArrays(gl.POINTS,0,NS);gl.depthMask(true);gl.disable(gl.BLEND)}
 parts(vp);
 if(ZS.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.DEPTH_TEST);const u=com(G.pz,vp,V.eye);gl.bindVertexArray(G.q);for(const z of ZS){if(z.a<=.002)continue;gl.uniform4f(u.uZ,z.x||0,z.z,z.rot||0,z.s*(z.pop||1));gl.uniform4f(u.uZc,z.k%4,z.k>>2,z.y||.32,0);gl.uniform4f(u.uZk,z.b||1.5,z.gl||0,0,z.a);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND)}
 resolveBloom(.95,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,V.gr??.012);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform1f(c.uDg,V.dg);gl.uniform4f(c.uCr,0,0,0,0);quad();gl.activeTexture(gl.TEXTURE0)}
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<.25)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=.3,hi=34;for(let i=0;i<20;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
class SSnd{
  static HIT={ready:.01,arm:1,tense:0,fish:.004,show:.004,phew:.155,hit:.01,foul:.01,foulDrop:.8,rewind:.55,bed:0,slow:.004,stamp:.01,sand:.11,fly:.8,flyDrop:.8,lose:.01,win:.575,ui:.01,no:.01,swish:.09,flip:.077,pick:.01,step:.02};
  static G={amb:.026,ready:.34,arm:.8,weng:.22,heart:.22,fish:.8,show:.8,phew:.11,peng:.8,luo:.47,qiang:.66,foul:.7,ta:.7,gulu:.2,rewind:.66,bed:.3,slow:.86,dong:.62,pu:.62,sand:.34,fly:.42,lose:.62,win:.43,ui:.34,no:.5,swish:.14,flip:.22,pick:.52,step:.46};
  static SL={gun:[2,1.2],yu:[2,.32],qiang:[3,.95],ta:[6,.2],pu:[2,.42],xu:[2,.8],fang:[4,.24],zhu:[4,.14],ke:[4,.14],fan:[3,.34],gu:[3,1.2],zg:[4,.5]};
  static SR={wu:16000,weng:12000,feng:12000,xu:24000,luo:32000,da:32000,dong:16000,dao:32000,gun:32000,sha:32000,hu:24000,gulu:16000,wai:32000,suo:24000,gu:32000,cha:32000,zl:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.F=null;this.fz=null;this.qt=false;this.qs=0;this.tz=-9;this.hs=[];
    this.q=['ke','fang','ling','gun','xiao','peng','luo','qiang','ir','yu','lub','weng','wai','ta','xu','dao','da','feng','dong','pu','sha','hu','gulu','po','silk','mu','fan','zhu','wu','zg','gu','cha','zl','zh','zhen','suo'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),300)}
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();let a=t0,mx=0;if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}
    else while(this.q.length&&a-t0+mx<4){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;if(this.c)break}}this.warm()},12)}
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;
    this.gt=G(1);m.connect(cp);cp.connect(lm);lm.connect(this.gt);this.gt.connect(sh);sh.connect(c.destination);
    this.hm=G(this.on?1:0);this.hm.connect(lm);
    this.xm=G(this.on?1:0);this.xm.connect(sh);
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this.o.ctx?this._ir():setTimeout(()=>this._ir(),90);this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}
  _bus(){const c=this.c,b={n:0,S:{},ns:[]};for(const k of'dwhkegx')b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.k.connect(b.d);b.g.connect(b.h);b.x.connect(b.e);return this.b=b}
  _sub(k,f,w,to){const b=this.b;if(b.S[k])return b.S[k];const c=this.c,g=c.createGain(),l=this._bq('lowpass',.5,f),W=c.createGain();g.connect(l);l.connect(to||b.d);W.gain.value=w;l.connect(W);W.connect(b.w);this._open();b.ns.push(g,l,W);return b.S[k]={g,l,W}}
  _dk(n,a,h,q=.09,at=.004){const g=this.b[n].gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(a,t,at);g.setTargetAtTime(1,t+h,q)}
  get t(){return this.c.currentTime+(this.o.ctx?0:.004)}
  live(){const c=this.c;return !!(c&&this.on&&!this.hid&&(this.o.ctx||c.state==='running'||performance.now()-this.kick<700))}
  _ok(){if(this.qt&&this.c&&this.c.currentTime-this.qs>1.2)this.wake();return !this.qt&&this.live()}
  _gate(w=0){const t=this.t,F=(p,f)=>{p.cancelScheduledValues(t);f(p)};F(this.gt.gain,p=>p.setValueAtTime(1,t));F(this.rg.gain,p=>w?p.setTargetAtTime(1,t+w,.25):p.setValueAtTime(1,t));this.cl=false}
  _gap(k,d){const t=this.t;if(t-(this.gp[k]==null?-9:this.gp[k])<d)return true;this.gp[k]=t;return false}
  _no(k,d){return !this._ok()||this._gap(k,d)}
  lag(){const c=this.c;return c&&this.live()?Math.min(.35,c.outputLatency||c.baseLatency||.01):0}
  start(){this.kick=performance.now();if(!this.on||this.o.ctx)return;const c0=this.c;if(c0&&c0.state!=='closed'){if(!this.hid&&c0.state!=='running')c0.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true);return}
    try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=new X({latencyHint:'interactive'});this._init(c);
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}
      c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}
      if(this.want)this.amb(true)}catch(e){this.c=null}}
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x)return;v.x=1;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of[b.d,b.w,b.h,b.k,b.e,b.g,b.x,...b.ns])n.disconnect()};return v}
  _open(){if(this.cl){this.cl=false;const g=this.rg.gain,t=this.t;g.cancelScheduledValues(t);g.setTargetAtTime(1,t,.004)}}
  _bq(k,Q,f){const b=this.c.createBiquadFilter();b.type=k;b.Q.value=Q;if(f)b.frequency.value=f;for(const p of[b.frequency,b.Q,b.gain,b.detune])try{p.automationRate='k-rate'}catch(e){}return b}
  _nx(k,n){return this.ix[k]=((this.ix[k]||0)+1+(Math.random()*(n-1)|0))%n}
  play(k,o={}){if(!this._rd(k))return SSnd.NV;const c=this.c,t=o.t==null?this.t:o.t,s=c.createBufferSource(),v=c.createGain(),f=c.createGain(),ns=[s,v,f],L=SSnd.SL[k],r=o.r||1;s.buffer=this.buf(k);s.playbackRate.value=r;const O=o.o||0,off=(L?(o.i==null?this._nx(k,L[0]):o.i)*L[1]:0)+O,len=L?L[1]-O-.001:s.buffer.duration-off;let x=s,end=len/r;
    if(o.f){const q=this._bq('lowpass',o.q||.6,o.f);x.connect(q);x=q;ns.push(q)}
    x.connect(v);v.gain.setValueAtTime(o.g==null?.5:o.g,t);if(o.D){v.gain.setTargetAtTime(0,t+o.D[0],o.D[1]);end=Math.min(end,o.D[0]+o.D[1]*7)}
    v.connect(f);x=f;if(o.p&&c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=o.p;x.connect(p);x=p;ns.push(p)}
    x.connect(o.to||this.b.d);if(o.w){this._open();const w=c.createGain();w.gain.value=o.w;x.connect(w);w.connect(this.b.w);ns.push(w)}
    s.start(t,off,len);s.stop(t+end+.02);const V=this._go([s],ns,t+end,k);V.f=f;V.v=v;V.s=s;return V}
  _loop(k,to,S,o=0){const c=this.c,t=this.t,s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf(k);s.loop=true;s.connect(g);g.connect(to);g.gain.value=0;s.start(t,o);const v=this._go([s],[s,g],1e9,k);v.f=g;v.s=s;v.S=S;return v}
  _k(x){x=+x||0;return x<0?0:x>1?1:x}
  _p(x){x=+x||0;return x<-1?-1:x>1?1:x}
  _i(k,n=3){k=k|0;return k<0?0:k>n?n:k}
  _r(a,b){return a+Math.random()*(b-a)}
  amb(on,d=.9){this.want=!!on;if(this.qt||!this.live())return;const t=this.t,g=this.ag.gain,c=this.c;g.cancelScheduledValues(t);
    if(on){if(!this.as&&!this._rd('wu')){clearTimeout(this.tw);this.tw=setTimeout(()=>{if(this.want)this.amb(true)},150);return}if(!this.as)this.as=[[1,1],[.79,.75]].map(([r,v],i)=>{const s=c.createBufferSource(),q=c.createGain();s.buffer=this.buf('wu');s.loop=true;s.playbackRate.value=r;q.gain.value=v;s.connect(q);q.connect(this.ag);s.start(t,i*1.7);return[s,q]});
      this.still=false;g.setTargetAtTime(SSnd.G.amb,t,d)}
    else{g.setTargetAtTime(0,t,.4);for(const[s,q]of this.as||[]){s.onended=()=>q.disconnect();s.stop(t+3)}this.as=null}}
  _wake(d,w=0){if(!this.still)return;this.still=false;if(this.want!==!!this.as)return this.amb(this.want,d);const t=this.t,g=this.ag.gain;g.cancelScheduledValues(t);g.setTargetAtTime(this.as?SSnd.G.amb:0,t+w,d)}
  _off(S,d){for(const v of[...this.V])if(v.S===S)v.stop(d)}
  _hold(d=.03){this.F=this.fz=null;this._off('t',d)}
  _big(){this.qt=false;if(!this.live())return false;if(this.cl)this._gate(.12);this._wake(1);return true}
  ready(k){if(!this._big()||this._gap('re',.03))return;k=this._i(k,7);this.play('ling',{g:SSnd.G.ready,r:Math.pow(2,[0,2,4,7,9,12,14,16][k]/12),p:[-.3,.3,-.15,.15][k&3],to:this.b.h,w:.15})}
  arm(){if(!this._big()||this._gap('ar',.3))return;this._hold();this._off('a',.02);this.play('gun',{g:SSnd.G.arm,to:this.b.h,w:.03}).S='a'}
  tense(x){x=this._k(x);if(!x){if(this.F)this._hold(.035);return}if(!this._ok())return;const t=this.c.currentTime,G=SSnd.G,R=this._r;if(t<this.tz)return;let F=this.F;if(!F||t-F.l>.6)F=this.F={x,l:t,u:0,hb:t+R(.12,.4)};const dt=Math.min(.1,Math.max(0,t-F.l));F.l=t;F.x+=(x-F.x)*(1-Math.exp(-dt/.2));const e=F.x;
    if(t>F.u){F.u=t+.06;if((!this.fz||this.fz.x)&&this._rd('weng'))this.fz=this._loop('weng',this._sub('f',500,.08,this.b.k).g,'t',R(0,5));const v=this.fz;if(v&&!v.x){const p=v.f.gain;this.b.S.f.l.frequency.setTargetAtTime(420*Math.pow(5,e),t,.15);p.cancelScheduledValues(t);p.setTargetAtTime(G.weng*(.3+.7*e),t,.12);p.setTargetAtTime(0,t+.25,.05);v.s.playbackRate.setTargetAtTime(.92+.14*e,t,.2);v.s.stop(t+1)}}
    if(t>F.hb-.02){const g=G.heart*(.5+.5*e)*R(.95,1.05),d=(.27-.08*e)*R(.92,1.08),b=Math.max(this.t,F.hb);F.hb=b+(1.06-.4*e)*R(.8,1.22);this.play('lub',{t:b,g,r:.95+.08*e,to:this.b.k,w:.06}).S='t';this.play('lub',{t:b+d,g:g*.66,r:1.2+.08*e,to:this.b.k,w:.06}).S='t'}}
  fish(p){if(!this._big()||this._gap('fi',.08))return;this.play('yu',{g:SSnd.G.fish,p:this._p(p)*.6,r:this._r(.96,1.04),to:this.b.e,w:.07})}
  show(){if(!this._big()||this._gap('sw',.06))return;this._hold(.03);this.tz=this.c.currentTime+.9;this._off('s',.02);const v=this.play('xiao',{g:SSnd.G.show,to:this.b.e,w:.1});v.S='s'}
  phew(){if(this._no('ph',.2))return;this.play('xu',{g:SSnd.G.phew,r:this._r(.94,1.06),w:.08})}
  hit(k,p){k=this._i(k);if(!this._big()||this._gap('hi'+k,.05))return;this._hold();const t=this.t,G=SSnd.G,b=this.b,R=this._r;p=this._p(p);this._off('a',.02);this._off('s',.12);
    const n=this.hs=this.hs.filter(h=>t-h<.7),near=n.length&&t-n[n.length-1]<.02;n.push(t);
    if(!k){this._off('g',.1);this.play('peng',{t,g:G.peng,p:p*.3,to:b.h,w:.08});this.play('luo',{t,g:G.luo,r:R(.995,1.005),to:b.g,w:.1}).S='g';return}
    this._dk('g',near?.8:.42,.035,.11,.003);for(const v of this.V)if(v.S==='q'&&!v.x)v.f.gain.setTargetAtTime(near?.8:.4,t,.008);const g=[1,1,.95,.88][k]*(near?.6:1);this.play('qiang',{t,i:k-1,g:G.qiang*g,p:p*.75,r:R(.99,1.01),to:b.h,w:.07}).S='q';this.play('luo',{t,g:G.luo*.26*g,r:[1,.95,.9,.85][k],D:[.7,.3],to:b.g}).S='g'}
  foul(){if(!this._big()||this._gap('fo',.25))return;this._hold();this._off('a',.02);this._off('g',.05);this._off('s',.05);const t=this.t;this.play('wai',{t,g:SSnd.G.foul,to:this.b.h,w:.05});this._drop(t+.79,1,-.15)}
  _drop(t,g,p,roll){const R=this._r,G=SSnd.G;let d=R(.22,.26),a=1;for(let i=0;i<8&&d>.018;i++){this.play('ta',{t,i:(i?(i&1?1:0)+2*(R(0,3)|0):0),g:G.ta*g*a,p:p+.05*i,r:R(.95,1.05)*(1+.02*i),to:this.b.h,w:.12}).S='o';t+=d;d*=R(.56,.66);a*=i?R(.6,.72):R(.5,.58)}if(roll)this.play('gulu',{t:t-.02,g:G.gulu*g,p:p*.6,r:R(.94,1.06),to:this.b.h,w:.1}).S='o'}
  rewind(){if(!this._big()||this._gap('rw',.3))return;this._hold();this._off('g',.09);this._off('q',.09);this.play('dao',{g:SSnd.G.rewind,to:this.b.h,w:.05}).S='r'}
  bed(on){on=!!on;if(!on){this._off('b',.9);this.bd=null;return}if(this.bd&&!this.bd.x||!this._big()||!this._rd('feng'))return;const v=this.bd=this._loop('feng',this.b.d,'b'),t=this.t;v.f.gain.setTargetAtTime(SSnd.G.bed,t,.12);v.f.gain.setTargetAtTime(0,t+19,.3);v.s.stop(t+21)}
  slow(k,n){k=this._i(k,7);n=Math.max(1,n|0);if(!this._big()||this._gap('sl'+k,.06))return;const t=this.t,G=SSnd.G,b=this.b,R=this._r;this._hold();
    if(!k){for(const s of'grqs')this._off(s,.03);this._dk('d',.5,.25,.3);this.play('da',{t,g:G.slow,to:b.x,w:.08}).S='g';return}
    const la=k>=n-1;this._dk('x',la?.2:.5,la?.3:.12,la?.35:.22,.006);if(la)this.play('pu',{t,g:G.pu,r:R(.96,1.05),to:b.h,w:.06});else this.play('dong',{t,g:G.dong*Math.pow(.86,k-1),r:Math.pow(.9,k-1)*R(.99,1.01),f:1500*Math.pow(.52,k-1),to:b.h,w:.1}).S='g'}
  sand(x=1){x=this._k(x);if(!x||!this._big()||this._gap('sa',.25))return;this.play('sha',{g:SSnd.G.sand*(.25+.75*x),f:x<.95?3000+9000*x:0,to:this.b.h,w:.05})}
  fly(){if(!this._big()||this._gap('fl',.25))return;const t=this.t;this.play('hu',{t,g:SSnd.G.fly,to:this.b.h,w:.05});this._drop(t+.79,.95,.45,1)}
  stamp(){if(!this._big()||this._gap('sm',.2))return;const t=this.t,G=SSnd.G;this.play('peng',{t,g:G.peng*.95,r:.74,to:this.b.h,w:.14});this.play('ta',{t,i:0,g:G.ta*.55,r:.66,to:this.b.h,w:.12})}
  lose(){if(!this._big()||this._gap('lo',.1))return;this.play('po',{g:SSnd.G.lose,r:this._r(.97,1.03),to:this.b.h,w:.09})}
  static W=(()=>{const q=.19,O=.56,a=O+.76,b=a+6*q,c=b+6*q;return{q,O,a,b,c,e:c+4*q+.02}})();
  win(){if(!this._big()||this._gap('wi',2))return;this._hold();for(const s of'gqb')this._off(s,.3);const{q,O,a,b,c,e}=SSnd.W,t=this.t,G=SSnd.G.win,R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+(k==='suo'?0:R(0,.002)),g:G*g,r:r||1,w:.16},o));v.S='w';return v},Z=(d,g,...F)=>{for(const f of F)s(d,f>470?'zh':'zl',g,f/(f>470?880:220),{D:[.7,.3],w:.24})},cang=(d,g,D)=>{s(d,'zhen',g,1,D&&{D});s(d,'cha',g*.42,1,{D:D||[.4,.24]})};this._off('w',.12);const id=this.wn=(this.wn||0)+1,
      L=(d,f)=>{if(this.o.ctx)return f();const g=()=>{if(this.wn!==id)return;const w=t+d-this.c.currentTime;w>.02||!this.live()?setTimeout(g,Math.max(60,w*1e3)):f()};g()};
    [0,.12,.22,.305,.375,.435,.485,.527].forEach((d,j)=>{s(d,'zg',.22+.07*j,.92+.02*j,{p:j&1?.3:-.3});s(d+.004,'cha',.07+.02*j,1.05,{D:[.05,.02],p:j&1?-.2:.2})});s(0,'suo',.62,1,{t,w:.2});
    cang(O,1.25);s(O,'luo',.8,.9,{D:[1.4,.5]});Z(O,.24,196,392,587.33,783.99);s(O+2*q,'gu',.4);s(O+3*q,'gu',.5);
    for(const[x,F]of[[a,[392,587.33]],[b,[493.88,783.99]]])L(x-1,()=>{for(const[i,g]of[[0,.9],[1.5,.45],[2,.7],[3,.5]])s(x+i*q,'gu',.6*g,1,{D:[.2,.1]});cang(x+4*q,.62,[.13,.05]);cang(x+5*q,.8,[.2,.08]);s(x+5*q,'luo',.34,1.12,{D:[.25,.12]});Z(x+4*q,.16,F[0]);Z(x+5*q,.2,...F)});
    L(.2,()=>{[[a,493.88],[a+1.5*q,587.33],[a+2*q,659.26],[b,783.99],[b+1.5*q,659.26],[b+2*q,587.33],[c,440],[c+q,493.88],[c+2*q,587.33],[c+3*q,659.26]].forEach(([d,f])=>Z(d,.18,f,f/2))});L(c-1,()=>{for(let j=0;j<12;j++)s(c+j*q/3,'zg',.16+.045*j,1+.014*j,{p:j&1?.3:-.3});for(let j=0;j<4;j++)s(c+j*q,'cha',.1+.05*j,1.05,{D:[.08,.04]})});
      L(e-1,()=>{cang(e,1.35);s(e,'luo',.95,.8,{D:[2.2,.45]});Z(e,.24,196,392,493.88,587.33,783.99,1174.66);[[3,.5],[4.5,.4],[5,.6],[6,.5],[7,.6],[8,.7],[8.5,.6],[9,.8]].forEach(([i,g])=>s(e+i*q,'gu',.6*g,1,{D:[.2,.1]}));cang(e+10*q,1.05,[.3,.14]);s(e+10*q,'luo',.5,1,{D:[.5,.2]});Z(e+10*q,.2,392,783.99)})}
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
  swish(){if(this._no('si',.05))return;this.wn=(this.wn||0)+1;this._off('w',.5);this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  flip(){if(this._no('fp',.06))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
  pick(){if(this._no('pi',.03))return;this.play('fang',{g:SSnd.G.pick,r:this._r(.95,1.06),to:this.b.h,w:.06})}
  step(){if(this._no('st',.025))return;this.play('zhu',{g:SSnd.G.step,r:this._r(.96,1.05),to:this.b.h,w:.04})}
  hush(){this.F=this.fz=this.bd=null;this.wn=(this.wn||0)+1;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of'dwhkegx')F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);this._bus()}
  wake(){if(!this.qt)return;this.qt=false;if(!this.c)return;this._gate(.5);this._wake(.3)}
  static kit(seed,SR=48000){const{min,max,pow,exp,sin,cos,abs,sqrt,round,tanh}=Math;
    let s=(seed||Math.random()*4e9)|0||1;
    const rn=()=>{s=(Math.imul(s,1664525)+1013904223)|0;return s/2147483648},U=(a,b)=>a+(b-a)*(rn()*.5+.5),
    buf=(sec,ch=1)=>Array.from({length:ch},()=>new Float32Array(Math.ceil(sec*SR))),
    wob=(h0,h1,k)=>{const a=Array.from({length:k},()=>[round(U(h0,h1)),U(0,6.283),U(.5,1)/sqrt(k*.5)]);return x=>{let y=0;for(const h of a)y+=h[2]*cos(6.28318*h[0]*x+h[1]);return y}},
    flt=()=>{let a=0,b=0,k=1,g1=0,g2=0,g3=0;return{set(f,q){const g=Math.tan(Math.PI*min(.45,f/SR));k=1/q;g1=1/(1+g*(g+k));g2=g*g1;g3=g*g2},
      bp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return k*p},lp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return l},hp(x){const v=x-b,p=g1*a+g2*v,l=b+g2*a+g3*v;a=2*p-a;b=2*l-b;return x-k*p-l}}},
    mode=(d,t,f,g,T,o={})=>{const i0=t*SR|0,n=min(d[0].length-i0,T*1.15*SR|0),r=exp(-6.9/(T*SR)),at=(o.a||.0004)*SR,p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let x=o.c?0:1,y=o.c?1:0,c=0,q=0;if(f>SR*.45)return;
      for(let i=0;i<n;i++){if((i&63)===0){const w=6.28318*f*(1+(o.gl?o.gl*exp(-i/SR/(o.gt||.05)):0))/SR;c=cos(w)*r;q=sin(w)*r}const z=c*x-q*y;y=q*x+c*y;x=z;const v=i<at?y*i/at:y;A[i0+i]+=v*gl;if(B)B[i0+i]+=v*gr}},
    ms=(d,t,r,w,g,L,o)=>{for(const[f,a,T]of L)mode(d,t,f*r*U(1-w,1+w),a*g,T,o)},
    bank=function*(d,t0,M,gl=0,gt=.2,ch=0,ct=.4){const H=128,i0=t0*SR|0,N=d[0].length-i0,A=d[0],B=d[1];let z=0;for(const[f,a,T,ri,p,bf,bd]of M){if(f>SR*.45)continue;const n=min(N,T*1.6*SR|0),kd=exp(-6.9/T*H/SR),k2=exp(-2.8/T*H/SR),kr=exp(-H/SR/ri),jt=ch*min(1,f/1600),cn=max(gl?gt*6:0,ch?ct*5:0)*SR,q0=U(0,6.283),ph=U(0,6.283),g0=min(1,1-p),g1=min(1,1+p),cq=cos(p*1.2)*g1,sq=sin(p*1.2)*g1;let e=a*1e-3,x=cos(ph)*e,y=sin(ph)*e,D=.66,E=.34,K=1,c=0,s=0;
        for(let i=0;i<n;i+=H){D*=kd;E*=k2;K*=kr;const e1=a*(D+E)*(1-K)*(1-K)*(1+bd*cos(bf*(i+H)/SR+q0))+1e-8,r=pow(e1/e,1/H);if(!i||i<cn){const t=i/SR,w=6.28318*f*(1+gl*exp(-t/gt)+jt*rn()*exp(-t/ct))/SR;c=cos(w);s=sin(w)}const u=c*r,v=s*r,J=i0+min(i+H,n);e=e1;for(let j=i0+i;j<J;j++){const m=u*x-v*y;y=v*x+u*y;x=m;A[j]+=x*g0;B[j]+=x*cq+y*sq}}
        if((z+=n)>8e4){z=0;yield}}},
    burst=(d,t,T,f,f1,q,g,o={})=>{const i0=t*SR|0,a=(o.a||.0006)*SR,n=min(d[0].length-i0,(a+T*1.1*SR)|0),F=flt(),r=exp(-6.9/(T*SR)),m=o.k||'b',p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1,cm=1;
      for(let i=0;i<n;i++){if((i&31)===0){const h=f*pow(f1/f,min(1,i/n*1.5));F.set(h,q);cm=.62*sqrt(SR/2/(m==='b'?1.57*h/q:m==='l'?h:SR/2-h))}const x=rn(),y=(m==='b'?F.bp(x):m==='l'?F.lp(x):F.hp(x))*cm*(i<a?i/a:e);if(i>=a)e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    nw=(d,t,T,g,o={})=>{const i0=t*SR|0,q=1/(T*SR),n=min(d[0].length-i0,(10/q+3)|0),p=o.p||0,gl=g*min(1,1-p),gr=g*min(1,1+p),A=d[0],B=d[1];let e=1;const r=exp(-q);for(let i=0;i<n;i++){const y=(1-i*q)*e*(i?1:.6);e*=r;A[i0+i]+=y*gl;if(B)B[i0+i]+=y*gr}},
    lop=function*(d,B){for(const c of d){const n=c.length,x=new Float32Array(n);for(let i=0;i<n;i++){x[i]=rn();if((i&65535)===65535)yield}
      for(const[f,q,g,h0,h1,dp,fw]of B){const F=flt(),w=wob(h0,h1,h0>9?12:4),w2=wob(1,7,4),cm=sqrt(q/f)*7*sqrt(SR/16e3),pre=min(n,SR*max(.05,3*q/f)*4|0)&~63;F.set(f,q);let e=1;for(let j=-pre;j<n;j++){const i=j<0?j+n:j;if((j&63)===0){e=exp(dp*w(i/n))*g*cm;if(fw)F.set(f*exp(fw*w2(i/n)),q);if((j&8191)===0)yield}const y=F.bp(x[i])*e;if(j>=0)c[j]+=y}}}},
    J=(m,x)=>{let y=0;for(let i=0;i<24;i++){const a=(i+.5)/24*3.14159;y+=cos(m*a-x*sin(a))}return y/24},
    ZR=[[0,2.405],[1,3.832],[2,5.136],[0,5.52],[3,6.38],[1,7.016],[4,7.588],[2,8.417],[0,8.654],[5,8.771],[3,9.761],[6,9.936],[1,10.173],[4,11.065],[2,11.62],[0,11.792],[5,12.339],[3,13.015],[1,13.324],[6,13.589]],
    skin=function*(d,t,f,x0,g,T,hd,o={}){const p=o.p||0,bd=o.b==null?1:o.b,Y=T*SR>48e3?2:4;let y=0;for(const[m,z]of ZR){if(++y%Y===0)yield;const F=f*z/2.405*U(.992,1.008),a=J(m,z*x0)/abs(J(m+1,z))*(m?.85/(1+.18*m):.5)*pow(2.405/z,.38)*exp(-F*F/hd/hd);if(abs(a)>.003)mode(d,t,F,g*a,T*(m?1:.86)/(1+pow(F/260,1.3)),{gl:.3*exp(-F/260)+.05,gt:.036,a:.0013,p})}
      yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}
      yield;for(const[F,a,D]of[[232,.8,.22],[347,.82,.17],[503,.66,.13],[748,.44,.085]])mode(d,t,F*pow(f/72,.5)*U(.97,1.03),a*g*bd,D*U(.85,1.15),{gl:.08,gt:.03,a:.0009,p});
      burst(d,t,.1,900,300,.6,.34*g,{k:'l',a:.001,p});burst(d,t,.08,700,430,.8,1.15*g*bd,{a:.0008,p});burst(d,t,.02,hd*2.5,hd*1.5,.7,.95*g,{a:.0003,p});burst(d,t,.006,3400,2300,1,.3*g,{a:.0002,p})},
    stick=function*(d,t0,T,f,e,B,{up=1,j=.12,p=0}={}){const i0=t0*SR|0,n=min(d[0].length-i0,T*SR|0),F=B.map(flt),gl=min(1,1-p),gr=min(1,1+p),A=d[0],C=d[1],q=exp(-1/(SR*.00007));let ph=1,st=0,am=0,jt=1,im=0;for(let i=0;i<n;i++){if((i&63)===0){const x=i/n,u=pow(up,x);for(let b=0;b<B.length;b++)F[b].set(B[b][0]*u,B[b][1]);st=f(x)/SR;am=e(x);if((i&1023)===960)yield}
        ph+=st*jt;if(ph>=1){ph-=1;jt=1+j*rn();im+=U(.55,1)*sqrt(.004/st+.3)}im*=q;let y=0;for(let b=0;b<B.length;b++)y+=F[b].bp(im)*B[b][2];y*=am;A[i0+i]+=y*gl;if(C)C[i0+i]+=y*gr}},
    sub=function*(d,t,T,f0,f1,tf,q,td,a,g){const i0=t*SR|0,n=min(d[0].length-i0,T*SR|0);let ph=0;for(let i=0;i<n;i++){const u=i/SR;ph+=6.28318*(f0+f1*exp(-u/tf))/SR;const y=tanh(sin(ph)*q)*exp(-u/td)*min(1,u/a,(n-i)/4e3)*g;for(const c of d)c[i0+i]+=y;if((i&4095)===4095)yield}},
    lvl=function*(d,a,b,f,p=.95,q=0){const Q=q?p/tanh(p*q):0;let m=1e-9;for(const c of d)for(let i=a;i<b;i++){const v=c[i]<0?-c[i]:c[i];if(v>m&&i<b-f)m=v;if((i&16383)===16383)yield}m=p/m;yield;for(const c of d)for(let i=a;i<b;i++){const w=c[i]*m,v=q?tanh(w*q)*Q:w;c[i]=i<b-f?v:max(-p,min(p,v))*(b-1-i)/f;if((i&8191)===8191)yield}return d},
    norm=(d,p)=>lvl(d,0,d[0].length,0,p),end=(d,sec,q)=>lvl(d,0,d[0].length,sec*SR|0,.95,q),
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
    ev=function*(K,ch,fd,q,f){const[N,L]=SSnd.SL[K],d=buf(N*L,ch);for(let s=0;s<N;s++){yield*f(d,s*L+.0005,s);yield}return yield*cut(d,[N,L],fd,q)};
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,end,cut,ev}}
  static gong(k,F,{B=1,L=1,n=300,br=1,lo=1,top=12500}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*12/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[41,.2],[62,.35],[88,.5],[107,.65],[131,.85],[162,1],[183,.7],[203,.95],[235,.75],[262,1],[285,.65],[303,.95],[338,.75],[371,.8],[404,.7],[446,.8],[489,.65],[531,.7]])add(f*F,a*lo);
    for(let i=0;i<26;i++)add((235+(i+U(0,1))*14.5)*F,.2*(lo+br));
    for(let i=0;i<n;i++){const f=560*pow(top/560,(i+U(0,1))/n)*F,o=Math.log2(f/3400)/.95;add(f,br*.5*(1-.3*Math.exp((560-f/F)/300))*(1+.5*Math.exp(-o*o))/(1+pow(f/12000,2)))}return M}
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh}=Math;return{
    *ir(k){const sr=k.SR,T=.78,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*2300/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*6)+a*.6*exp(-t*5)+(x-b)*.3*exp(-t*15))*(1-exp(-t/.03))*.5;if((i&8191)===0)yield}
        for(const[t,g,f]of h?[[.0085,.8,1],[.0142,.62,.8],[.0231,.55,.6],[.0345,.42,.5],[.052,.36,.4],[.081,.24,.3]]:[[.0072,.82,1],[.0163,.6,.8],[.0212,.56,.6],[.0381,.4,.5],[.0489,.38,.4],[.0873,.24,.3]]){const i0=t*sr|0,m=sr*.0009/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.3|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *wu(k){const d=k.buf(7.3,2);yield*k.lop(d,[[92,.7,.9,1,5,.6,.15],[205,.7,.7,1,6,.7,.2],[460,.8,.3,1,7,.8,.25],[1050,.9,.08,1,8,.9,.25],[2700,.8,.02,2,10,1,.2]]);return yield*k.norm(d)},
    *ling(k){const d=k.buf(1.5,2);for(const[x,g,T,p]of[[1,.75,1.3,-.1],[1.0036,.5,1.2,.2],[2.71,.62,.8,.15],[2.727,.4,.7,-.2],[5.07,.4,.42,-.1],[5.11,.2,.36,.2],[8.1,.22,.2,.1],[11.6,.12,.1,0]]){k.mode(d,0,783.99*x,g*.7,T,{a:.0004,p});yield}k.nw(d,0,.00003,.8);k.burst(d,0,.003,7000,4500,.8,.7,{a:.00006});k.ms(d,0,1,0,.3,[[420,1,.035],[930,.8,.022]],{a:.0003});return yield*k.end(d,.3)},
    *gun(k){const U=k.U;return yield*k.ev('gun',1,.05,2.6,function*(d,t0,s){const bg=(t,g,r)=>{k.ms(d,t,r,.012,g,[[655,1,.055],[1040,.85,.042],[1405,.55,.033],[1740,.45,.026],[2260,.3,.02]],{gl:.09,gt:.006,a:.0003});k.nw(d,t,.00012,g*.8);k.burst(d,t,.0045,3900,2500,.8,g*.9,{a:.00008});k.burst(d,t,.02,1100,700,.9,g*.5,{a:.0003})};
        let t=.002,n=0;while(t<.935){const x=t/.93,g=(.34+.56*pow(x,1.2))*(n&1?.88:1)*U(.9,1.07);bg(t0+t,g,(n&1?1.035:1)*(1+.03*x));if(n%3===0){yield*k.skin(d,t0+t,122,.3,g*.42,.34,900,{b:.7})}t+=max(.031,.13*exp(-2.7*t))*U(.96,1.04);n++;yield}
        const e=t0+.9895;bg(e,1.8,1.05);k.nw(d,e,.0005,2.2);k.ms(d,e,1,.01,1.9,[[372,.7,.07],[560,.9,.06],[910,1.1,.05],[1430,1,.04],[2150,.8,.03],[3200,.5,.02]],{a:.0002});k.burst(d,e,.03,1700,800,.6,2,{a:.0002});yield*k.skin(d,e,96,.2,.9,.16,900,{b:1})})},
    *xiao(k){const d=k.buf(.95,2);k.nw(d,0,.00008,1.4);k.burst(d,0,.004,6500,3600,.7,1.2,{a:.00006});k.burst(d,0,.03,2300,1500,.8,.7,{a:.0002});
      for(const[x,g,T]of[[1,1,.6],[1.56,.36,.4],[2.07,.55,.42],[2.66,.4,.32],[3.31,.32,.26],[4.12,.24,.2],[5.2,.17,.15],[6.7,.1,.1]]){const gl=-.14/(1+.2*(x-1));k.mode(d,0,880*x,g*.7,T,{gl,gt:.06,a:.0005,p:-.12});k.mode(d,0,880*x*1.0045+1,g*.4,T*.9,{gl,gt:.06,a:.0005,p:.18,c:1});yield}
      k.ms(d,0,1,0,.5,[[318,1,.06],[540,.8,.05]],{gl:.2,gt:.01,a:.0005});k.burst(d,.004,.2,2600,8200,.9,.36,{a:.05,p:-.25});k.burst(d,.02,.2,3400,9500,.9,.24,{a:.06,p:.3});return yield*k.end(d,.2,2.2)},
    *peng(k){const d=k.buf(.5,2);for(const[t,T,g]of[[0,.0007,1.7],[.0011,.0004,1.1],[.0028,.0009,.9]])k.nw(d,t,T,g);k.burst(d,0,.014,2800,1300,.6,1.8,{a:.00015});k.burst(d,0,.09,950,380,.55,2.2,{a:.0006});yield;
      k.ms(d,0,1,.02,.9,[[131,.8,.3],[176,1,.28],[236,1.3,.25],[318,1.5,.22],[430,1.6,.18],[585,1.4,.14],[790,1.05,.1],[1080,.7,.075],[1490,.4,.05]],{gl:.25,gt:.014,a:.0008});yield;yield*k.sub(d,0,.4,52,50,.03,1.8,.09,.002,.6);return yield*k.end(d,.12,2.2)},
    *luo(k){const d=k.buf(5.8,2);yield*k.bank(d,0,SSnd.gong(k,1,{br:2.2,lo:2}),.03,.22,.012);return yield*k.end(d,2.6,1.5)},
    *qiang(k){const U=k.U;return yield*k.ev('qiang',2,.25,1.9,function*(d,t,s){const r=[1,.87,.76][s];k.nw(d,t,.00025,2.4);k.nw(d,t+.0011,.0004,1.5);k.burst(d,t,.013,[4600,4000,3500][s],2300,.6,3.2,{a:.0001});k.burst(d,t,.04,1700*r,800*r,.7,2,{a:.0003});
        k.ms(d,t,r,.01,1.1,[[410,1,.15],[655,1.2,.12],[980,1.25,.09],[1480,1,.065],[2230,.8,.045]],{gl:.1,gt:.01,a:.0003});yield;
        for(let i=0;i<46;i++){const x=U(0,1),f=330*r*pow(17,x);k.mode(d,t,f,.27*U(.4,1.2)*pow(400/f,.3),(.7-.45*x)*U(.6,1.1),{a:.0006+.01*x,p:U(-.6,.6),c:i&1,gl:.02,gt:.1});if(i%6===5)yield}})},
    *yu(k){return yield*k.ev('yu',1,.06,3.4,function*(d,t,s){k.nw(d,t,.00025,1.5);k.nw(d,t+.0009,.0004,.8);k.ms(d,t,[1,.93][s],0,1,[[236,.8,.095],[612,1.6,.15],[934,1,.085],[1395,.95,.065],[2110,.55,.038],[3150,.3,.022]],{gl:.07,gt:.012,a:.0003});k.burst(d,t,.008,2600,1400,.7,1,{a:.0001});k.burst(d,t,.05,700,520,1.5,.9,{a:.0005})})},
    *lub(k){const d=k.buf(.36);k.mode(d,0,58,.78,.26,{gl:.55,gt:.035,a:.006});k.mode(d,0,117,.62,.17,{gl:.5,gt:.03,a:.005});k.mode(d,.002,182,1,.13,{gl:.35,gt:.03,a:.004});k.mode(d,.003,268,1.25,.11,{gl:.25,gt:.02,a:.004});k.mode(d,.003,391,1.05,.08,{gl:.2,gt:.02,a:.003});k.burst(d,0,.08,420,220,.7,.36,{k:'l',a:.005});k.burst(d,.001,.06,560,360,1,.8,{a:.004});return yield*k.end(d,.03)},
    *weng(k){const d=k.buf(6,2);yield*k.lop(d,[[66,26,.8,1,6,.3,0],[99,30,.7,1,7,.35,0],[131,36,1,1,7,.4,0],[163,38,.8,1,8,.4,0],[203,40,1,1,8,.45,0],[262,44,.95,2,9,.5,0],[338,46,.7,2,9,.5,0],[446,46,.6,2,10,.5,0],[589,46,.42,2,12,.6,0],[790,44,.28,2,12,.6,0],[1090,40,.16,3,14,.7,0]]);return yield*k.norm(d)},
    *wai(k){const d=k.buf(.95,2),b=k.buf(.82,2),P=6.28318,e=x=>pow(1-x,.5)*min(1,x*22)*(.68+.32*cos(P*(5.4*x-1.9*x*x)));
      yield*k.stick(b,.012,.74,x=>156*pow(.34,x)+9*sin(x*40),x=>e(x),[[372,9,.9],[611,14,1.2],[958,22,1.3],[1490,20,1.1],[2380,12,.8],[3700,5,.5]],{up:.36,j:.3,p:-.12});yield*k.stick(b,.02,.68,x=>101*pow(.4,x)+6*sin(x*29),x=>.75*e(x),[[318,8,.8],[547,12,1.1],[873,18,1.1],[1710,14,.9]],{up:.4,j:.35,p:.2});yield*k.end(b,.16,4);
      k.nw(d,0,.0005,1.5);k.burst(d,0,.012,3400,1600,.7,1.8,{a:.0002});k.burst(d,0,.04,900,420,.6,1.1,{a:.0005});k.ms(d,0,1,.01,1,[[241,.7,.12],[337,.9,.12],[471,1.1,.11],[689,1.1,.1],[1013,1,.08],[1530,.8,.07],[2290,.6,.05]],{gl:.12,gt:.02,a:.0006});yield*k.norm(d);
      for(const h of[0,1]){const c=d[h],a=b[h];for(let i=0;i<a.length;i++)c[i]=c[i]*.9+a[i]*.36}yield;return yield*k.end(d,.12,1.4)},
    *ta(k){const U=k.U;return yield*k.ev('ta',1,.04,1.5,function*(d,t,s){const h=s&1,r=U(.95,1.06);k.nw(d,t,h?.0002:.0005,h?.9:1.1);k.ms(d,t,r,.02,h?.6:1.1,[[96,.5,.12],[148,.9,.11],[217,1.1,.09],[318,1,.075],[455,.8,.06]],{gl:.15,gt:.01,a:.0008});k.ms(d,t,r,.02,h?1.2:.7,[[690,.8,.05],[1120,1,.042],[1730,.8,.03],[2620,.5,.02],[3900,.25,.012]],{a:.0002});k.burst(d,t,.006,h?3600:2200,h?2200:1200,.8,.8,{a:.0001})})},
    *gulu(k){const SR=k.SR,D=1.3,d=k.buf(D,2),n=d[0].length,A=k.flt(),B=k.flt(),L=k.flt(),U=k.U;L.set(520,.6);let ph=0,e=0,p=0,la=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n,w=(7.5*pow(1-x,.8)+1.2)*32/SR;ph+=w;const c=Math.abs(sin(3.1416*ph)),g=pow(1-x,.9)*min(1,x*14);A.set(150+90*c,2.2);B.set(330+190*c,2);e=(.1+.9*c*c)*g;p=.3*x;if(ph-la>.5){la+=1;k.ms(d,i/SR,U(.94,1.08),.02,g*.62,[[196,1,.05],[318,.9,.04],[540,.7,.03],[1040,.4,.018]],{a:.0012,p})}if((i&4095)===4064)yield}const r=k.rn(),y=L.lp(A.bp(r)*2.6+B.bp(r)*1.3)*e;d[0][i]+=y*(1-p);d[1][i]+=y}return yield*k.end(d,.15)},
    *xu(k){const L=SSnd.SL.xu,SR=k.SR,d=k.buf(L[0]*L[1]),c=d[0];for(let s=0;s<L[0];s++){const i0=s*L[1]*SR|0,n=.76*SR|0,A=k.flt(),B=k.flt(),C=k.flt(),w=k.wob(3,11,6);let e=0;for(let i=0;i<n;i++){if((i&63)===0){const t=i/SR,x=i/n;A.set((620-230*x)*(1+.05*w(x)),1.6);B.set(1450-420*x,1.4);C.set(3600-1300*x,.8);e=(1-exp(-t/.05))*pow(1-x,1.5)*(1+.14*w(x));if((i&4095)===4032)yield}const r=k.rn();c[i0+i]=(A.bp(r)*2.3+B.bp(r)*.9+C.bp(r)*.35)*e}}return yield*k.cut(d,L,.08)},
    *dao(k){const D=.541,d=k.buf(.62,2),e=k.buf(D,2),n=e[0].length;yield*k.bank(e,0,SSnd.gong(k,1.05,{B:.3,L:.09,n:110,br:1.2}),.4,.14);for(const h of[0,1]){const a=e[h],c=d[h];for(let i=0;i<n;i++)c[i]=a[n-1-i]*min(1,i/(.05*k.SR))*min(1,(n-i)/60)*.165;yield}
      const F=k.flt();for(let i=0;i<n;i++){const x=i/n;if((i&63)===0)F.set(300*pow(14,x*x),1.2);const y=F.bp(k.rn())*pow(x,3)*1.6*min(1,(n-i)/60);d[0][i]+=y;d[1][i]+=y*.9;if((i&8191)===8191)yield}
      k.nw(d,D,.0002,1.6);k.ms(d,D,1,.01,1.5,[[410,.6,.05],[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.3,.014]],{a:.0002});k.burst(d,D,.006,3000,1900,.9,.9,{a:.0001});return yield*k.end(d,.03,1.3)},
    *feng(k){const D=5,d=k.buf(D,2);yield*k.lop(d,[[58,1.3,.9,1,5,.6,.12],[112,1.5,.9,1,6,.7,.15],[215,1.7,.7,1,7,.8,.2],[410,2,.34,2,9,.9,.2],[860,2,.1,2,10,1,.25],[2100,1.5,.03,2,12,1,.2]]);yield*k.norm(d,.5);for(const t of[.15,1.4,2.65,3.9])for(const[u,g]of[[0,1],[.42,.62]]){for(const[f,a,T]of[[40,.5,.5],[78,.5,.36],[124,.55,.3],[186,.5,.25],[268,.36,.18]])k.mode(d,t+u,f*(u?1.15:1),a*g*.55,T,{gl:.45,gt:.06,a:.012});yield}return yield*k.norm(d)},
    *da(k){const d=k.buf(6.6,2),U=k.U,SR=k.SR,e=k.buf(.5,2);for(const[t,T,g]of[[0,.0009,2.4],[.0009,.0004,2.1],[.0022,.0012,2],[.0048,.0014,1.7],[.0085,.0018,1.4],[.013,.002,1]])k.nw(e,t,T,g,{p:U(-.2,.2)});k.burst(e,0,.02,5200,2200,.5,2.1,{a:.0001});yield;
      for(const[f,g,T]of[[92,.45,.4],[131,.65,.38],[188,1,.36],[262,1.5,.34],[347,1.75,.3],[471,1.75,.26],[640,1.55,.21],[868,1.25,.17],[1180,.95,.12],[1610,.65,.09]])k.mode(e,0,f*U(.98,1.02),g*.9,T,{gl:.45,gt:.018,a:.0008,p:U(-.2,.2)});yield;k.burst(e,0,.2,1050,340,.5,3,{a:.0007});yield;k.burst(e,0,.05,3000,1300,.5,2.2,{a:.0003});yield;yield*k.sub(e,0,.45,40,56,.05,2,.13,.004,.4);
      yield*k.bank(d,0,SSnd.gong(k,.62,{B:2.3,L:1.05,n:320,br:3,lo:1.5,top:16500}),.07,.3,.014,.7);yield*k.norm(d,.6);const n=e[0].length;for(const h of[0,1]){const a=e[h],c=d[h];for(let i=0;i<n;i++)c[i]+=tanh(a[i]*1.15)*min(1,(n-i)/(.25*SR))*.85;yield}return yield*k.end(d,2.8,2)},
    *dong(k){const d=k.buf(2,2);yield*k.bank(d,0,SSnd.gong(k,.66,{B:.4,L:.13,n:36,br:.6,top:2600}),.06,.12);yield;k.ms(d,0,1,.01,6,[[118,.9,.3],[172,1.1,.26],[256,1.2,.22],[361,1,.17],[520,.7,.12]],{gl:.2,gt:.02,a:.003});k.burst(d,0,.07,520,260,.7,7,{a:.002});return yield*k.end(d,.5,1.6)},
    *pu(k){const U=k.U;return yield*k.ev('pu',1,.1,1.2,function*(d,t,s){k.ms(d,t,U(.95,1.05),.02,.7,[[131,.8,.12],[203,1,.1],[303,.8,.08],[446,.4,.05]],{gl:-.12,gt:.05,a:.006});k.burst(d,t,.12,620,300,.7,1.3,{a:.008});k.burst(d,t+.004,.2,1500,700,.8,.45,{a:.02})})},
    *sha(k){const SR=k.SR,D=1.95,d=k.buf(D,2),U=k.U,n=d[0].length,B=[[2700,1.1,.8],[5000,1.3,1],[8300,1.5,.8],[1730,26,.5],[2510,30,.45],[3390,30,.4],[4630,34,.35]];for(const c of d){const F=B.map(([f,q])=>{const x=k.flt();x.set(f,q);return x});let P=0,a=0;for(let i=0;i<n;i++){if((i&63)===0){const t=i/SR;P=(1-exp(-t/.05))*(15000*exp(-t*4.4)+260*exp(-t*1.9))/SR*(t<1.35?1:0);if((i&4095)===4032)yield}
          let x=0;if(k.rn()*.5+.5<P){const u=k.rn();x=(u<0?-1:1)*(.25+1.3*pow(u,6))}a=0;for(let b=0;b<7;b++)a+=F[b].bp(x)*B[b][2];c[i]=a}}
      for(const[t,g,p]of[[1.3,.5,-.3],[1.46,.7,.25],[1.63,.6,-.1],[1.69,.42,.2],[1.8,.28,.4]]){const f=U(1900,2900);k.nw(d,t,.00004,g*.3,{p});for(const[x,a,T]of[[1,.3,.03],[1.6,.22,.02],[2.4,.12,.014]])k.mode(d,t,f*x,a*g*.7,T,{a:.0001,p});k.mode(d,t,U(560,760),g*.1,.07,{a:.0004,p})}return yield*k.end(d,.1)},
    *hu(k){const SR=k.SR,D=.86,d=k.buf(D,2),n=d[0].length,A=k.flt(),B=k.flt(),C=k.flt();let ph=.1,e=0,p=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;ph+=(11-4.5*x)*32/SR;const c=.5-.5*cos(6.283*ph),s=c*c*(.3+.7*c);A.set(250+520*s+90*(1-x),1.5);B.set(680+900*s,1.2);C.set(2000+1500*s,.9);e=(.06+.94*s)*min(1,x*20)*pow(1-x,.4);p=.05+.75*x;if((i&4095)===4064)yield}const r=k.rn(),y=(A.bp(r)*2.2+B.bp(r)*1.1+C.bp(r)*.3)*e;d[0][i]=y*(1-p);d[1][i]=y}return yield*k.end(d,.12)},
    *po(k){const d=k.buf(1.15,2),U=k.U;k.nw(d,0,.00015,1.3);k.burst(d,0,.006,5200,2800,.7,1.2,{a:.0001});for(const[f,g,T]of[[486,.7,.24],[742,1,.26],[1105,.9,.24],[1530,.7,.2],[2090,.6,.18],[2810,.45,.14],[3720,.3,.1],[5100,.2,.07]]){k.mode(d,0,f,g*.7,T,{gl:.05,gt:.03,a:.0004,p:-.15});k.mode(d,0,f*1.013+3,g*.45,T*.8,{gl:.05,gt:.03,a:.0005,p:.2,c:1})}yield;
      const t0=.15;k.nw(d,t0,.0002,1.5);k.burst(d,t0,.13,4600,2300,.6,1.5,{a:.0004});k.burst(d,t0,.05,1300,700,.7,1,{a:.0005});yield;for(let i=0;i<34;i++){const x=pow(i/34,1.3),t=t0+x*.12,p=(i&1?1:-1)*min(.8,.1+x);k.nw(d,t,U(.00004,.0001),U(.5,1.2)*(1-.6*x),{p});k.burst(d,t,U(.002,.006),U(3000,7000),2600,.9,U(.3,.8)*(1-.6*x),{a:.0001,p});if(i%8===7)yield}
      for(let i=0;i<9;i++){const t=t0+.08+.55*pow(U(0,1),1.2),f=U(1700,4600),g=U(.12,.4)*(1.2-t),p=U(-.7,.7);k.mode(d,t,f,g,U(.06,.16),{a:.0001,p});k.mode(d,t,f*1.57,g*.6,U(.04,.1),{a:.0001,p,c:1})}return yield*k.end(d,.2,1.3)},
    *zl(k){return yield*SSnd.zhong(k,220,2.6)},
    *zh(k){return yield*SSnd.zhong(k,880,1.9)},
    *gu(k){return yield*k.ev('gu',1,.1,1.6,(d,t,s)=>k.skin(d,t,[72,71,73][s],[.16,.24,.1][s],1,1.2,[680,780,620][s]))},
    *zg(k){return yield*k.ev('zg',1,.04,0,(d,t,s)=>k.skin(d,t,[136,132,140,134][s],[.3,.42,.24,.5][s],1,.7,[1050,1200,950,1300][s]))},
    *zhen(k){const d=k.buf(1.7,2),U=k.U;for(const[t,f,x,g,p]of[[0,62,.14,1,0],[.003,70,.2,.8,-.5],[.0065,74,.18,.75,.5],[.011,96,.3,.5,-.75],[.0145,101,.34,.5,.75],[.019,128,.4,.34,-.3]]){yield*k.skin(d,t,f*U(.99,1.01),x,g,1.4,800,{p,b:1.35});yield}
      yield*k.sub(d,0,.6,44,62,.04,2.4,.12,.002,.36);return yield*k.end(d,.2)},
    *cha(k){const d=k.buf(1.2,2);for(let i=0;i<60;i++){k.mode(d,0,pow(k.U(0,1),.8)*8600+1500,k.U(.02,.1),k.U(.3,1),{a:k.U(.0004,.01),p:k.U(-.6,.6),c:i&1});if(i%4===3)yield}k.burst(d,0,.8,5200,4200,.5,.3,{k:'h'});yield;k.burst(d,0,.05,2600,1800,.8,.5);return yield*k.end(d,.1)},
    *suo(k){const SR=k.SR,{q,a,b,c,e}=SSnd.W,d=k.buf(e+2.4,2),N=[[a,1.4*q,83],[a+1.5*q,.45*q,86],[a+2*q,1.7*q,88],[b,1.4*q,91],[b+1.5*q,.45*q,88],[b+2*q,1.7*q,86],[c,.9*q,81],[c+q,.9*q,83],[c+2*q,.9*q,86],[c+3*q,q,88],[e,1.86,91]].map(a=>[a[0],a[1],440*pow(2,(a[2]-69)/12)]);
      for(const[dt,df,p,g,m]of[[0,1,-.3,.72,1],[.011,.5012,.3,1,.8]]){const A=k.flt(),B=k.flt(),C=k.flt(),H=k.flt(),LP=k.flt(),w=k.wob(30,90,6);H.set(420,.8);LP.set(9500,.6);let ph=0,ph2=.16,f=N[0][2]*.8,am=0,j=0,st=0,vb=0,go=0,tg=0;const n=d[0].length,gl=g*min(1,1-p),gr=g*min(1,1+p),saw=(x,s)=>{let y=2*x-1;if(x<s){const a=x/s;y-=a+a-a*a-1}else if(x>1-s){const a=(x-1)/s;y-=a*a+a+a+1}return y};
        for(let i=0;i<n;i++){if((i&31)===0){const t=i/SR-dt;while(j<N.length-1&&t>=N[j+1][0])j++;const[t0,T,F]=N[j],u=t-t0;go=0;if(u>=0&&u<T+.04){const last=j===N.length-1;f+=(F*(1-(T>.25?.07*exp(-u/.04):0))-f)*(j&&N[j][0]-(N[j-1][0]+N[j-1][1])<.03?.09:.3);vb+=6.28318*(5.6+.7*min(1,u))*32/SR;const V=min(1,max(0,(u-.14)/.3));go=(.8+.2*exp(-u/.05))*(1+.1*V*sin(vb+1))*(u<.02?u/.02:1)*(u>T?max(0,1-(u-T)/.04):1);tg=f*df*(1+(last?.016:.011)*V*sin(vb)+.0022*w(i/n))}st=tg/SR;const br=.55+.45*go;A.set((1080+90*go)*m,2.6);B.set(3050*m*(.96+.05*go),3.4);C.set(5200*m,2.6);if((i&4095)===4064)yield}
          am+=(go-am)*.012;ph+=st;if(ph>=1)ph-=1;ph2=ph+.17;if(ph2>=1)ph2-=1;const x=(saw(ph,st)-saw(ph2,st))*.5*am+k.rn()*.02*am,y=LP.lp(H.hp(x*.22+A.bp(x)*1.25+B.bp(x)*1.05+C.bp(x)*.4));d[0][i]+=y*gl;d[1][i]+=y*gr}yield}return yield*k.end(d,.3)},
    *ke(k){return yield*k.ev('ke',1,.012,0,function*(d,t){k.ms(d,t,k.U(.92,1.08),.02,1,[[760,1,.045],[1130,.8,.034],[1720,.5,.022],[2600,.26,.014],[410,.45,.05]],{gl:.05,gt:.006});k.burst(d,t,.007,3000,2000,.9,.6,{a:.0002})})},
    *fang(k){const U=k.U;return yield*k.ev('fang',1,.03,0,function*(d,t,s){const f=U(2850,3500);for(const[u,g]of[[0,1],[U(.02,.034),.5],[U(.045,.06),.18]]){k.nw(d,t+u,.00004,.5*g);k.burst(d,t+u,.003,4600,3000,.8,.5*g,{a:.0001});for(const[x,a,T]of[[1,.4,.035],[1.47,.3,.025],[2.09,.18,.018]])k.mode(d,t+u,f*x,a*g,T,{a:.0001});k.ms(d,t+u,1,.03,g*.8,[[262,.5,.07],[418,.8,.055],[655,.8,.045],[1010,.5,.03]],{a:.0005,gl:.08,gt:.008})}})},
    *zhu(k){return yield*k.ev('zhu',1,.02,0,function*(d,t,s){for(const[u,g]of[[0,.3],[.009,1]]){k.ms(d,t+u,1,.03,g,[[610,.5,.045],[1090,1,.036],[1660,.75,.027],[2480,.45,.018],[3700,.2,.011]],{a:.0003});k.burst(d,t+u,.005,3600,2400,.9,.5*g,{a:.0001})}})},
    *mu(k){const d=k.buf(.3);k.ms(d,0,1,0,1,[[164,.7,.1],[256,1,.09],[389,1,.07],[618,.6,.045],[930,.3,.028]],{gl:.08,gt:.01,a:.0009});k.burst(d,0,.035,620,340,.8,.8,{a:.0006});k.burst(d,0,.008,1700,900,.7,.7,{a:.0003});return yield*k.end(d,.05)},
    *fan(k){const U=k.U;return yield*k.ev('fan',2,.05,0,function*(d,t,s){const E=U(.085,.1);k.burst(d,t,.07,2200,4600,.7,.5,{a:.07});for(let i=0;i<40;i++){const x=pow(U(0,1),.7),f=U(1600,6400);k.burst(d,t+x*E,U(.0015,.006),f,f*.85,1.1,U(.1,.5)*(.3+.7*x),{a:.0002,p:x*1.2-.6})}k.burst(d,t+E,.016,2400,1300,.7,.9,{a:.0004});k.burst(d,t+E,.035,700,380,.8,.5,{a:.0007})})},
    *silk(k){const d=k.buf(.5,2);k.burst(d,0,.42,900,2600,.7,.4,{a:.09,p:-.3});k.burst(d,.05,.36,1700,1100,.8,.3,{a:.08,p:.35});yield;for(let i=0;i<60;i++){const x=k.U(0,1);k.burst(d,.01+x*.36,k.U(.006,.02),k.U(1500,6200),2600,2,k.U(.1,.42)*sin(x*3.14),{a:.002,p:x*1.2-.6});if(i%24===23)yield}return yield*k.end(d,.04)}
  }})();
  static*zhong(k,f,D){const d=k.buf(D),U=k.U;for(const[x,g,T]of[[1,1,1],[1.0038,.42,.9],[1.19,.07,.5],[2.08,.46,.62],[2.091,.18,.55],[2.92,.34,.42],[4.1,.22,.3],[5.36,.13,.21],[6.71,.08,.15],[8.3,.05,.1]]){k.mode(d,0,f*x,g*.8,T*D*.88,{a:.0007});yield}k.burst(d,0,.02,Math.min(3200,f*4),Math.min(2000,f*2.6),1,.3,{a:.0003});k.ms(d,0,1,0,.26,[[318,1,.05],[702,.8,.035],[1240,.5,.022]],{a:.0004});return yield*k.end(d,.2)}
}
const KEY='ql1',NMAX=8,BOT=['闪电手','小辣椒','慢半拍'],ZI='拍怕伯柏泊帕抱抬',HU=100,NO=2000,SH=900;
const S={n:4,nm:[],snd:1,ml:3,g:null,end:0,pb:0,w:0,l:0};
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>{const g=S.g,m=(S.nm[i]||'').trim();if(g&&g.solo)return i?BOT[i-1]:m||'你';return m||CJK[i]+'号'};
const sec=t=>(t/1000).toFixed(3),rnd=()=>fair(1e6)/1e6,gau=()=>{let s=-3;for(let i=0;i<6;i++)s+=rnd();return s/.7071};
const CHR=[{m:.300,s:.034,e:.050,f:.09},{m:.325,s:.045,e:.075,f:.06},{m:.352,s:.055,e:.090,f:.13}];
const botT=c=>Math.round(clamp(c.m+c.s*gau()-c.e*Math.log(1-rnd()),.18,1.6)*1000);
function plan(g){const d=g.rd===1?0:[0,0,0,1,1,1,1,2,2,3][fair(10)],L=[1,2,3,4,5,6,7],c=[];let t=1200+fair(3200),f=0;for(let i=0;i<d;i++){c.push([L.splice(fair(L.length),1)[0],t]);t+=SH+800+fair(2700)}c.push([0,t]);
 if(g.rd>1&&fair(100)<35){const i=fair(c.length),a=i?c[i-1][1]+SH:0,z=c[i][1];if(z-a>1300)f=a+500+fair(z-a-1200)}
 const b=[],w=[];if(g.solo){for(const h of CHR)b.push(botT(h));for(let j=0;j<d;j++)CHR.forEach((h,i)=>{if(rnd()<h.f)w.push([i+1,j,botT(h)])})}return{c,f,b,w}}
const pickUp=g=>{const a=Array.from({length:g.n},(_,i)=>i);return g.n<=4?a:a.map(i=>[g.tc[i],fair(1e6),i]).sort((x,y)=>x[0]-y[0]||x[1]-y[1]).slice(0,4).map(q=>q[2]).sort((x,y)=>x-y)};
function newGame(n,old){const N=n===1?4:n,z=()=>Array(N).fill(0),g={n:N,solo:n===1?1:0,ml:S.ml,lv:Array(N).fill(S.ml),rd:0,tc:z(),pn:z(),sum:z(),cnt:z(),bst:z()};if(old&&old.n===N&&!old.solo&&!g.solo){const m=Math.min(...old.tc);g.tc=old.tc.map(v=>v-m)}nextRound(g);return g}
function nextRound(g){g.rd++;g.up=pickUp(g);redo(g)}
function redo(g){g.pl=plan(g);g.tm=g.up.map(()=>0);g.fo=null;g.ls=[];g.ph='ready'}
function closeR(g){for(const i of g.up){g.tc[i]++;g.pn[i]++}for(const i of g.ls)g.lv[i]--;g.ph=g.lv.some(v=>!v)?'end':'rank';if(g.ph==='end'&&g.solo){if(champs(g).includes(0))S.w++;else if(!g.lv[0])S.l++}}
function settle(g){const t=g.tm.map(v=>v||9999),m=Math.max(...t),L=g.up.filter((_,i)=>t[i]===m);g.ls=L.length===g.up.length?[]:L;g.up.forEach((p,i)=>{const v=g.tm[i];if(!v)return;g.sum[p]+=v;g.cnt[p]++;if(!g.bst[p]||v<g.bst[p])g.bst[p]=v});if(g.solo&&g.tm[0]&&(!S.pb||g.tm[0]<S.pb))S.pb=g.tm[0];closeR(g)}
function foulBy(g,sts,k){const w=sts.map(i=>g.up[i]);g.tm=g.up.map(()=>0);g.fo={w,k};g.ls=w.length===g.up.length?[]:w.slice();closeR(g)}
const avg=(g,i)=>g.cnt[i]?g.sum[i]/g.cnt[i]:1e9,order=g=>Array.from({length:g.n},(_,i)=>i).sort((a,b)=>(g.pn[b]>0)-(g.pn[a]>0)||g.lv[b]-g.lv[a]||avg(g,a)-avg(g,b)||(g.bst[a]||1e9)-(g.bst[b]||1e9)||a-b);
const champs=g=>{const o=order(g),c=o[0];return o.filter(i=>g.pn[i]&&g.lv[i]===g.lv[c]&&avg(g,i)===avg(g,c)).sort((a,b)=>a-b)};
function okGame(g){try{if(!g||!isInt(g.n,2,NMAX)||(g.solo!==0&&g.solo!==1)||(g.solo&&g.n!==4)||(g.ml!==1&&g.ml!==3)||!isInt(g.rd,1,9999)||!['ready','wait','go','rank','end'].includes(g.ph))return null;const n=g.n,ar=(a,f)=>Array.isArray(a)&&a.length===n&&a.every(f),k=Math.min(4,n);
 if(!ar(g.lv,v=>isInt(v,0,g.ml))||!ar(g.tc,v=>isInt(v,0,99999))||!ar(g.pn,v=>isInt(v,0,9999))||!ar(g.cnt,(v,i)=>isInt(v,0,g.pn[i]))||!ar(g.sum,(v,i)=>isInt(v,g.cnt[i]*HU,g.cnt[i]*NO))||!ar(g.bst,(v,i)=>g.cnt[i]?isInt(v,HU,NO)&&v*g.cnt[i]<=g.sum[i]:v===0))return null;
 const up=g.up;if(!Array.isArray(up)||up.length!==k||!up.every(v=>isInt(v,0,n-1))||new Set(up).size!==k)return null;const fin=g.ph==='rank'||g.ph==='end',zero=g.lv.some(v=>!v);if(zero!==(g.ph==='end')||g.pn.reduce((a,b)=>a+b,0)!==(g.rd-(fin?0:1))*k||g.lv.some((v,i)=>g.ml-v>g.pn[i]))return null;
 const o={n,solo:g.solo,ml:g.ml,lv:g.lv.slice(),rd:g.rd,tc:g.tc.slice(),pn:g.pn.slice(),sum:g.sum.slice(),cnt:g.cnt.slice(),bst:g.bst.slice(),up:up.slice()},tk=Array.isArray(g.tm)&&g.tm.length===k&&g.tm.every(v=>v===0||isInt(v,HU,NO));
 if(!fin){redo(o);if(g.ph==='go'&&tk&&g.tm.some(v=>v)){o.tm=g.tm.slice();settle(o)}return o}
 if(!tk||!Array.isArray(g.ls)||g.ls.length>=k||!g.ls.every(v=>up.includes(v))||new Set(g.ls).size!==g.ls.length)return null;o.pl=null;o.tm=g.tm.slice();o.ls=g.ls.slice();o.ph=g.ph;o.fo=null;if(g.fo){if(!Array.isArray(g.fo.w)||!g.fo.w.length||!g.fo.w.every(v=>up.includes(v))||!isInt(g.fo.k,-1,7))return null;o.fo={w:g.fo.w.slice(),k:g.fo.k}}if(o.ph==='end'&&!o.ls.some(i=>!o.lv[i]))return null;return o}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.ml=o.ml===1?1:3;S.w=isInt(o.w,0,99999)?o.w:0;S.l=isInt(o.l,0,99999)?o.l:0;S.pb=isInt(o.pb,HU,NO)?o.pb:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.g=okGame(o.g)})();
let mode='boot',busy=false,NOW=0,FI=16.7;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const A={ts:1,shake:0,shT:0,cam:'home',ct:.9,fast:1,win:0,wt:0,lk:0,ht:3};
const LT={amb:.6,key:.55,go:0,gl:0,bk:0,shk:0,r:5};
const WT={t:0,i:0,k:-1,s0:0,off:0,lk:-1,fi:false,fc:[]};
const GO={t0:0,n:0,el:0},RD=[0,0,0,0];
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const mood=(amb,key,go=0,gl=0,r=5,now)=>{Object.assign(LT,{amb,key,go,gl,r});if(now)Object.assign(V,{amb,key,go,gl})};
function fresh(){for(const q of RUN)q.kill();RUN.clear();busy=false;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{ts:1,fast:1,win:0,wt:0,lk:0,ht:3});Object.assign(V,{ray:0,rad:0,ca:0,dg:0,fade:1,dim:1,wa:1});V.wv[3]=0;V.sd.shk=LT.shk=0;V.sd.vis=1;ZS.length=0;RP.on=false;RD.fill(0);WT.fc.length=0;if(V.sd.t>=0)V.sd.t=9;waveClear();for(const m of MA){m.free=null;m.q=null}sfx.tense(0);sfx.bed(0)}
function cutTo(f,a=.14,b=.36){busy=true;seq().tw(0,a,k=>{V.fade=1-k},EZ.in2).at(a+.01,()=>{f();busy=true;CM.k=null;V.fade=0;seq().tw(0,b,k=>{V.fade=k},EZ.out2).at(.05,()=>{busy=false})})}
function setup(g){seats(g.up.length,g.solo)}
function start(n){const old=S.g;S.n=n;S.g=newGame(n,old);save();cutTo(()=>{fresh();setup(S.g);enter()})}
function enter(){const g=S.g;awake(true);if(g.ph==='rank')toRank(true);else if(g.ph==='end'){V.div=[0,0,0,0];mood(.80,.85,.5,.4,5);A.win=2;setM('over')}else toReady()}
function toReady(){RD.fill(0);mood(.66,.60,0,0,4);LT.shk=0;PL.forEach((p,i)=>{p.gt=.32;p.ht=1});MA.forEach(m=>{m.tt=.40});A.lk=NOW+350;setM('ready')}
function readyUp(i){const g=S.g;if(RD[i]||NOW<A.lk||busy)return;RD[i]=1;sfx.ready(RD.reduce((a,b)=>a+b,0)-1);haptic(14);const p=PL[i];p.g=1.15;p.gt=.85;p.ht=1;MA[i].tt=.66;ui.pressed(i);
 if(g.solo&&i===0)for(let k=1;k<4;k++)later(.09*k,()=>{if(S.g===g&&!RD[k])readyUp(k)});if(g.up.every((_,k)=>RD[k]))later(.22,()=>{if(S.g===g)arm()})}
function arm(){const g=S.g;if(g.ph==='rank'){nextRound(g)}else redo(g);save();RD.fill(0);setM('arm');sfx.arm();A.cam='top';A.ct=.5;LT.shk=1;LT.r=2.2;mood(.40,.34,0,0,2.4);MA.forEach(m=>{m.tt=.72});
 seq().tw(0,1,k=>{A.shake=Math.max(A.shake,.0012+.0035*k*k);PL.forEach(p=>{p.gt=.85-.35*k})}).at(1,()=>{if(S.g!==g||mode!=='arm')return;mood(.120,.050,0,0,30);PL.forEach(p=>{p.g=p.gt=0});LT.shk=.16;V.sd.shk=.16;g.ph='wait';save();Object.assign(WT,{t:0,i:0,k:-1,s0:0,off:-9e9,lk:-1,fi:false});WT.fc.length=0;setM('wait')})}
function popZ(k){ZS.length=0;for(const z of LY.z)ZS.push({k,x:z[0],z:z[1],rot:z[2],s:z[3],a:1,b:.82,pop:1.22});seq().tw(0,.10,q=>{for(const z of ZS)z.pop=mix(1.22,1,q)},EZ.out2);mood(.52,.46,1,.9,30,true);lamp(0,[0,1.2,0],[1,.72,.36],1.9,.3)}
function hideZ(){const L=ZS.splice(0);ZS.push(...L);seq().tw(0,.14,k=>{for(const z of L){z.a=1-k;z.pop=1-.12*k}}).at(.15,()=>{for(const z of L){const i=ZS.indexOf(z);if(i>=0)ZS.splice(i,1)}});mood(.120,.050,0,0,9);seq().tw(0,.25,k=>lamp(0,[0,1.2,0],[1,.72,.36],1.9*(1-k),.3))}
function waitStep(dt){if(mode==='wait'){const g=S.g,c=g.pl.c;WT.t+=dt;sfx.tense(clamp(.30+WT.t/12));if(WT.fc.length){foulNow();return}
  if(g.pl.f&&!WT.fi&&WT.t*1000>=g.pl.f){WT.fi=true;sfx.fish(R(-.7,.7));haptic(10);A.shake=Math.max(A.shake,.006)}
  if(WT.k>=0){for(const q of g.pl.w)if(q[1]===WT.k&&NOW>=WT.s0+q[2]){WT.fc.push([q[0],WT.s0+q[2],c[WT.k][0]]);foulNow();return}if(NOW>=WT.s0+SH){WT.lk=c[WT.k][0];WT.k=-1;WT.off=NOW;hideZ();sfx.phew()}}
  else if(WT.i<c.length&&WT.t*1000>=c[WT.i][1]){const z=c[WT.i],r=z[0]===0;popZ(z[0]);sfx.show();WT.s0=NOW+FI;WT.k=WT.i++;if(r){sfx.tense(0);g.ph='go';GO.t0=WT.s0;GO.n=0;GO.el=0;setM('go')}}}
 else if(mode==='go'){const g=S.g;if(WT.fc.length){foulNow();return}if(g.solo)for(let i=1;i<4;i++)if(!g.tm[i]&&NOW>=GO.t0+g.pl.b[i-1])record(i,g.pl.b[i-1]);if(mode==='go'&&NOW>GO.t0+NO+70)finish()}}
function press(i,ts){const g=S.g;if(!g||i<0||i>=g.up.length)return;if(mode==='ready'){readyUp(i);return}if(mode==='rank'){if(NOW<A.lk||busy)return;if(g.n>4){sfx.swish();nextRound(g);save();seatDom();toReady()}else readyUp(i);return}
 if(mode==='wait'){if(WT.t<.25)return;const on=WT.k>=0&&ts>=WT.s0;WT.fc.push([i,ts,on?g.pl.c[WT.k][0]:ts-WT.off<550?WT.lk:-1]);return}
 if(mode==='go'){const t=ts-GO.t0;if(t<HU){if(GO.n===0)WT.fc.push([i,ts,t<0?-1:0]);else record(i,HU);return}if(t<=NO)record(i,t);return}
 if(mode==='slow'&&RP.on&&RP.t>RP.end+1.1){RP.t=Math.max(RP.t,RP.out-.02);return}if(mode==='over'&&A.win===1&&A.wt>2)winPanel()}
function record(i,t){const g=S.g;if(g.tm[i])return;g.tm[i]=clamp(Math.round(t),HU,NO);save();const k=GO.n++,p=PL[i];sfx.hit(k,clamp(p.x/1.4,-1,1));if(!(g.solo&&i))haptic(k?16:34);p.g=1.3;p.gt=.7;slamM(i,k===0?1:.55,k===0);if(k===0){mood(.70,.72,1,.7,6);V.wa=.42}if(g.tm.every(v=>v))finish()}
function finish(){const g=S.g;settle(g);save();toSlow()}
function slamM(i,v=1,first=false){const m=MA[i],a=m.th;m.q&&m.q.kill();m.man=true;m.q=seq().tw(0,.034,k=>{m.th=a*(1-k*k)}).at(.034,()=>{m.th=0;bang(i,v,first)}).tw(.05,.13,k=>{m.th=.26*k},EZ.out2).at(.19,()=>{m.man=false;m.tt=.24})}
function bang(i,v,first){const m=MA[i],h=malHead(m),x=h[0],z=h[2];thump(x,z,(mode==='over'?.040:mode==='go'&&!first?.034:.062)*v,.078);if(first&&V.sd.t<0)Object.assign(V.sd,{t:0,hx:x,hz:z,hz2:0,hi:1});A.shake=Math.max(A.shake,.017*v);wave([x,0,z],(mode==='go'?.020:.040)*v,.55,1.0);const l=first?0:1+i%3;seq().tw(0,.45,k=>lamp(l,[x*.85,.45,z*.85],[1,.72,.36],(first?(mode==='over'?3.2:5.5):mode==='slow'?2.4:0)*(1-k)*(1-k)+(first&&mode==='go'?1.2:0),.22));spray(x,z,v)}
function spray(x,z,v,n=1){for(let j=0;j<34*v*n;j++){const a=R(0,TAU),s=R(.6,2.6);emit({k:3,x:x+Math.sin(a)*.12,y:.05,z:z+Math.cos(a)*.12,vx:Math.sin(a)*s,vy:R(1.2,4.4),vz:Math.cos(a)*s,g:7,dr:.8,s:R(.004,.009),c:[2.6,1.5,.55],L:R(.25,.65),st:1.6})}for(let j=0;j<14*v*n;j++){const a=R(0,TAU),s=R(.3,1.5);emit({k:1,x:x+Math.sin(a)*.14,y:.06,z:z+Math.cos(a)*.14,vx:Math.sin(a)*s,vy:R(1.5,4.2),vz:Math.cos(a)*s,g:3.2,dr:1.3,s:R(.007,.015),c:[1.2,.82,.34],L:R(.8,1.7),w:R(-14,14)})}}
function foulNow(){const g=S.g,m=Math.min(...WT.fc.map(f=>f[1])),w=WT.fc.filter(f=>f[1]-m<.6),sts=[...new Set(w.map(f=>f[0]))],k=w[0][2];WT.fc.length=0;sfx.tense(0);foulBy(g,sts,k);save();setM('foul');busy=true;haptic([60,30,90]);sfx.foul();const L=ZS.slice();
 for(const i of sts){PL[i].g=-1.3;PL[i].gt=-.9;slamM(i,.8,true)}mood(.34,.30,L.length?.7:.25,0,7);seq().tw(0,.9,q=>{const p=PL[sts[0]];lamp(2,[p.x*.7,.6,p.z*.7],[1,.10,.05],2.6*(1-q),.3)}).tw(0,.5,q=>{V.dg=.55*(1-q)});if(L.length)later(.46,()=>{if(mode==='foul'){hideZ();mood(.34,.30,.12,0,5)}});
 later(.55,()=>{if(mode==='foul')ui.fate('foul')});later(.42,()=>{for(const i of sts)throwM(i,.8)});later(2.8,()=>{if(S.g===g&&mode==='foul'){busy=false;after()}})}
function after(){S.g.ph==='end'?toOver():toRank()}
const TA=.45,TB=1.0,TH=1.40,RP={on:false,t:0,L:[],end:0,out:0,az:.4,dir:1,th:[]};
function toSlow(){const g=S.g,L=g.up.map((p,i)=>({i,p,t:g.tm[i],hit:false})).filter(q=>q.t).sort((a,b)=>a.t-b.t);sfx.tense(0);if(!L.length){setM('foul');ui.fate('none');hideZ();later(1.9,()=>{if(S.g===g)after()});return}
 setM('slow');busy=true;const a=L[0].t,z=L[L.length-1].t,sp=.5+.85*clamp((z-a)/120);L.forEach((q,k)=>{q.k=k;q.at=TH+(z>a?sp*(q.t-a)/(z-a):0);if(k)q.at=q.t>L[k-1].t?Math.max(q.at,L[k-1].at+.15):L[k-1].at});
 const nt=g.tm.some(v=>!v),end=L[L.length-1].at+(nt?.55:0),l=g.ls.length?g.up.indexOf(g.ls[0]):L[L.length-1].i,m=MA[l],f=Math.atan2(m.x,m.z),dir=f>0?1:-1;Object.assign(RP,{on:true,t:0,L,end,out:end+2.75,nt,az:f-dir*.42,dir,th:[],nn:L.length+(nt||!g.ls.length?1:0),thr:false})}
const clkOf=t=>{const L=RP.L;if(t<=TB)return 0;let p=0,q=TB;for(const h of L){if(t<h.at)return mix(p,h.t,q===TB?EZ.out2(clamp((t-q)/(h.at-q))):(t-q)/Math.max(.001,h.at-q));p=h.t;q=h.at}return p};
function slowStep(dt){const r=RP;if(!r.on)return;const o=r.t;r.t+=dt;const t=r.t,g=S.g,by=x=>o<x&&t>=x;
 if(by(TA)){sfx.rewind();sfx.bed(1);r.sd=Math.max(0,V.sd.t);r.th=MA.map(m=>{m.q&&m.q.kill();m.q=null;m.man=true;return m.th});A.cam='slow';A.ct=.42;PT.length=0;ui.clk(1);mood(.86,.92,.55,.25,6);LT.bk=.09;LT.shk=0}
 if(t>=TA&&t<TB){const k=EZ.io((t-TA)/(TB-TA));V.sd.t=r.sd*(1-k);V.wa=.42*(1-k);MA.forEach((m,i)=>{m.th=mix(r.th[i],.66,k)});for(const z of ZS)z.a=Math.max(0,1-k*1.8);V.ca=.006*Math.sin(PI*k)}
 if(by(TB)){V.sd.t=-1;V.ca=0;waveClear();V.wa=.50;ZS.length=0;A.ts=.17}
 if(t>=TB){for(const h of r.L){const m=MA[h.i],u=t-h.at;if(m.free)continue;if(u<0)m.th=.66*(1-Math.pow(clamp(1+u/.42),2.4));else{if(!h.hit){h.hit=true;m.th=0;bang(h.i,h.k?.62:1.25,h.k===0);sfx.slow(h.k,r.nn);haptic(h.k?16:40);ui.row(h);if(!h.k){A.shake=Math.max(A.shake,.024);seq().tw(0,.5,k=>{V.rad=.10*(1-k)})}}m.th=.42*(1-Math.exp(-u*1.9))}}ui.num(clkOf(t))}
 if(by(r.end+.16))ui.fate(g.ls.length?'slow':'tie');if(by(r.end+.31)&&g.ls.length){sfx.stamp();A.shake=Math.max(A.shake,.02);haptic(45)}if(by(r.end+.34)){if(g.ls.length){for(const p of g.ls)throwM(g.up.indexOf(p),1);sfx.fly()}sfx.sand(1);A.ct=.8}if(t>r.end+.34)A.ts=mix(.17,1,ss(r.end+.34,r.end+1.0,t));
 if(by(r.out)){r.on=false;busy=false;A.ts=1;V.wa=1;LT.bk=0;sfx.bed(0);ui.clk(0);after()}}
function throwM(i,v=1){const m=MA[i];if(m.free)return;m.q&&m.q.kill();m.q=null;m.man=true;const M=malM(m),c=M4.pt(M,[0,ML*.72,0]),a=Math.atan2(m.x,m.z);m.fl={M,c,u:0,a:m.a,v:[Math.sin(a+.5)*.75*v,R(3.6,4.1)*v,Math.cos(a+.5)*.75*v],w:R(8.5,10.5),s:R(-2.4,2.4)};m.free=M}
function flyStep(m,dt){const f=m.fl;f.u+=dt;const u=f.u,p=[f.c[0]+f.v[0]*u,f.c[1]+f.v[1]*u-4.3*u*u,f.c[2]+f.v[2]*u];m.free=M4.chain(M4.T(...p),M4.Y(f.a+f.s*u),M4.X(-f.w*u),M4.Y(-f.a),M4.T(-f.c[0],-f.c[1],-f.c[2]),f.M);m.on=p[1]>-3}
function backM(){for(const m of MA){m.free=null;m.fl=null;m.on=true;m.man=false;m.q=null;m.tt=.40;m.th=Math.min(m.th,.6)}}
function toRank(again){const g=S.g;backM();RD.fill(0);A.lk=NOW+(again?350:950);mood(.66,.60,0,0,3);LT.shk=0;PL.forEach((p,i)=>{p.ht=0;p.gt=g.ls.includes(g.up[i])?-.42:.16});setM('rank');if(!again&&g.ls.length)later(.40,()=>{if(mode==='rank'){sfx.lose();haptic(24)}})}
function toOver(){backM();V.wa=.16;V.div=[0,0,0,0];A.win=1;A.wt=0;setM('over');awake(false);mood(.36,.34,.10,.34,10);LT.shk=0;PL.forEach(p=>{p.gt=0;p.ht=1});sfx.win();haptic([12,58,12,58,12,58,12,58,12,58,12,58,12,40,130]);
 const n=MA.length,on=(t,f)=>later(t,()=>{if(mode==='over')f()}),all=(v,f)=>{for(let i=0;i<n;i++){MA[i].tt=.62;slamM(i,i?v*.7:v,f&&!i)}},
  rain=(m,h=1)=>{for(let j=0;j<m;j++){const a=R(0,TAU),q=R(0,.5),s=R(.2,1.5);emit({k:1,x:Math.sin(a)*q,y:.1,z:Math.cos(a)*q,vx:Math.sin(a)*s,vy:R(3.2,6.4)*h,vz:Math.cos(a)*s,g:3.0,dr:.9,s:R(.010,.024),c:[1.25,.86,.36],L:R(1.8,3.2),w:R(-13,13),fo:.7})}};
 for(let j=0;j<7;j++)on(.02+j*.072,()=>slamM(j%n,.12+.05*j));on(.526,()=>all(1.1,true));on(.41,()=>ui.win(1));on(.56,()=>{mood(.90,.92,.55,.45,8);rain(110)});on(1.25,()=>rain(40,.85));
 [2.08,2.27,3.22,3.41].forEach((t,j)=>on(t-.034,()=>{MA[j%n].tt=.6;slamM(j%n,.6);if(j%2===0)rain(46)}));on(4.346,()=>all(.7));on(3.75,()=>{if(A.win===1)winPanel()})}
function winPanel(){A.win=2;ui.win(2)}
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['ftN',20],['wnN',22]])fit($(i),m)};
const lvs=(g,i)=>{const d=el('span','lv');d.setAttribute('role','img');d.setAttribute('aria-label','还有 '+g.lv[i]+' 面锣');for(let k=0;k<g.ml;k++)d.append(el('i','lg'+(k<g.lv[i]?'':' no')));return d};
const names1=l=>l.length>3?CJK[l.length-1]+'个人':l.map(nameOf).join('、');
let LY=null,FLAT=matchMedia('(pointer:coarse)').matches,uiKey='',showNm=false;
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};
const RADW=-Math.PI/180,dirA=(x,z)=>Math.atan2(-x,-z);
function lay(n,solo){const W=G.cw||innerWidth,H=G.ch||innerHeight,I=insets(),w=W-I[1]-I[3],h=H-I[0]-I[2],cx=I[3]+w/2,cy=I[0]+h/2,por=h>=w*1.05,fl=FLAT&&!solo,gp=por?(h<600?24:h<740?30:34):h<430?27:h<700?32:40,L={W,H,I,cx,cy,por,fl,solo:!!solo,n,gp,gb:por?(h<600?24:28):h<360?19:h<430?22:26,s:[],z:[[0,0,0,.62]],div:[0,0,0,0]};
 if(solo){L.s=(por?[[0,1.76,.47,.38,1],[-.84,-1.52,.31,-.80,-1],[0,-1.76,.31,.29,-1],[.84,-1.52,.31,.80,-1]].map(q=>({x:q[0],z:q[1],r:q[2],a:dirA(Math.sin(q[3]),q[4]*Math.cos(q[3]))})):(w>h*1.9?[[1.90,.42,.50,.35],[-1.72,1.03,.33,PI-.62],[-2.16,.07,.33,PI],[-1.70,-.96,.33,PI+.62]]:[[1.90,.42,.50,.35],[-1.72,.92,.33,PI-.62],[-1.98,0,.33,PI],[-1.72,-.92,.33,PI+.62]]).map(q=>({x:q[0],z:q[1],r:q[2],a:dirA(Math.cos(q[3]),Math.sin(q[3]))}))).map((q,i)=>Object.assign(q,{rot:0,sd:i?-1:1,key:i?'':'Space',zw:i?w*.28:w*(por?.6:.4)}));return L}
 const st=gp+8,Rg=por?Math.min(w*.485,h*.24):Math.min(h*.45,w*.215),D=H/2/(Math.tan(.25)*Rg),k=(D+.24)/D/Rg;L.Rg=Rg;L.D=D;
 const Q=por?(n===2?[[0,1],[0,-1]]:n===3?[[-.5,1],[.5,1],[0,-1]]:[[-.5,1],[.5,1],[.5,-1],[-.5,-1]]):(n===2?[[-1,0],[1,0]]:n===3?[[-1,0],[1,.5],[1,-.5]]:[[-1,.5],[1,.5],[1,-.5],[-1,-.5]]);
 L.div=por?(n===2?[0,1,0,0]:n===3?[0,1,1,0]:[1,1,0,0]):(n===2?[1,0,0,0]:n===3?[1,0,0,1]:[1,1,0,0]);
 for(const q of Q){let X,Y,r,rot=0,zw,sd=1,p;
  if(por){const up=q[1]<0,yE=h/2-st;X=q[0]*w/2;zw=q[0]?w/2:w;r=Math.min(zw/2*.80,w*.25);const nr=q[0]?h<740?1.16:1.04:h<700?1.15:1.21;while(r>34&&Math.hypot(X,yE-r)<nr*Rg+r)r--;const hi=yE-r;let lo=hi;while(lo>0&&Math.hypot(X,lo-1)>=Math.max(1.06,nr)*Rg+r)lo--;Y=(q[0]?mix(lo,hi,.55):hi)*(up?-1:1);rot=up&&fl?180:0;if(up&&!fl)sd=-1;const t=q[0]?.82:.62;p=[(q[0]?Math.sign(q[0]):up?-1:1)*Math.sin(t),(up?-1:1)*Math.cos(t)]}
  else{const e=Math.sign(q[0]),side=fl&&!q[1],nr=side?1.20:1.04,sw=w/2-nr*Rg,zh=q[1]?h/2:h;rot=side?(e<0?90:-90):fl&&q[1]<0?180:0;r=side?Math.min((sw-st-8)/2,h*.28):Math.min(sw/2*.86,(zh-st-14)/2);X=e*(side?nr*Rg+(sw-st)/2:w/2-sw/2);Y=q[1]*h/2-(side?0:(rot?-1:1)*st/2);zw=side?h*.8:sw;const t=q[1]?.98:.42;p=q[1]?[e*Math.sin(t),Math.sign(q[1])*Math.cos(t)]:[e*Math.cos(t),-e*Math.sin(t)]}
  const ky=por?(q[1]>0?(q[0]>0?'KeyM':'KeyZ'):(q[0]<0?'KeyQ':'KeyP')):(q[0]<0?(q[1]>0?'KeyZ':'KeyQ'):(q[1]>0?'KeyM':'KeyP'));L.s.push({x:X*k,z:Y*k,r:r*k,rot,sd,zw,fr:(rot%180?w/2-Math.abs(X):h/2-Math.abs(Y))-r,a:dirA(...p),key:ky})}
 if(fl)L.z=!por&&n===2?[[-.41,0,PI/2,.40],[.41,0,-PI/2,.40]]:[[0,.41,0,.40],[0,-.41,PI,.40]];return L}
function seats(n,solo){LY=lay(n,solo);PL.length=MA.length=SG.length=0;for(const s of LY.s){PL.push({x:s.x,z:s.z,r:s.r,ry:s.rot*RADW,g:0,h:1,rg:.12,gt:.2,ht:1});MA.push({x:-Math.sin(s.a)*1.46,z:-Math.cos(s.a)*1.46,a:s.a,th:.42,tt:.42,vt:0,on:true,man:false,q:null,free:null})}V.div=LY.div;seatDom()}
function relay(){if(!LY)return;const o=LY;LY=lay(o.n,o.solo);LY.s.forEach((s,i)=>{Object.assign(PL[i],{x:s.x,z:s.z,r:s.r,ry:s.rot*RADW});Object.assign(MA[i],{x:-Math.sin(s.a)*1.46,z:-Math.cos(s.a)*1.46,a:s.a})});V.div=mode==='home'||mode==='over'?[0,0,0,0]:LY.div;if(ZS.length){const k=ZS[0].k,b=ZS[0].b;ZS.length=0;for(const z of LY.z)ZS.push({k,x:z[0],z:z[1],rot:z[2],s:z[3],a:1,b,pop:1})}seatDom()}
const zoneAt=(x,y)=>{const l=LY;if(!l)return-1;if(l.solo)return 0;const d=y>l.cy,e=x<l.cx;if(l.por)return l.n===2?(d?0:1):l.n===3?(d?(e?0:1):2):d?(e?0:1):(e?3:2);return l.n===2?(e?0:1):l.n===3?(e?0:d?1:2):d?(e?0:1):(e?3:2)};
const SE=[];
function seatDom(){const b=$('seats');b.replaceChildren();SE.length=0;if(LY.solo&&!LY.por){const c=cmF(shotOf('top'));for(const s of LY.s){const x=c.to([s.x,YT,s.z])[0];s.zw=Math.min(s.zw,2*Math.min(x-LY.I[3],LY.W-LY.I[1]-x))}}LY.s.forEach((s,i)=>{const bot=LY.solo&&i,e=el('section','seat'+(bot?' bot':'')+(s.sd<0?' up':'')),r=el('i','rg'),c=el('div','cd'),t=el('div','st'+(bot&&LY.por?' tw':''));e.style.setProperty('--g',(bot?LY.gb:LY.gp)+'px');e.append(r,c,t);b.append(e);SE.push({e,r,c,t,x:-99,y:0,p:0,k:''})});seatUI()}
const RANK=['第一','第二','第三','第四'];
function cardOf(g,i){const id=g.up[i],t=g.tm[i],bad=g.ls.includes(id),d=[],sm=SE[i].p<37;if(g.fo){const f=g.fo.w.includes(id);d.push(el('em',null,f?'抢拍':'没事'));if(f)d.push(el('b','tx',g.fo.k>0?(sm?'「':'拍了「')+ZI[g.fo.k]+'」':g.fo.k===0?sm?'太快':'太快，是猜的':sm?'太早':'字还没出来'));return{d,c:bad?'bad':f?'':'dim'}}
 if(!g.ls.length)return{d:[el('em',null,t?'一样快':'没有拍'),...(t?[el('b',null,sec(t)),el('i',null,'秒')]:[])],c:''};if(bad)return{d:t?[el('em',null,'最慢'),el('b',null,sec(t)),el('i',null,'秒')]:[el('em',null,'最慢'),el('b','tx','没有拍')],c:'bad'};
 const o=[...new Set(g.tm.filter(v=>v))].sort((a,b)=>a-b);return{d:[el('em',null,RANK[o.indexOf(t)]),el('b',null,sec(t)),el('i',null,'秒')],c:o[0]===t?'fst':''}}
function seatUI(cut){const g=S.g,on=g&&['ready','arm','wait','go','rank'].includes(mode);let ch=false;SE.forEach((q,i)=>{const s=LY.s[i];if(q.c.firstChild)q.c.replaceChildren();q.e.classList.remove('prs');if(!on)return;const id=g.up[i],nm=nameOf(id),k=nm+g.lv[id]+LY.gp+Math.round(s.zw)+FLAT;
  if(q.k!==k){q.k=k;ch=true;const t=q.t,n=el('b',null,nm);t.replaceChildren(n,lvs(g,id));if(!FLAT&&s.key)t.append(el('kbd',null,s.key==='Space'?'空格':s.key.slice(3)));t.style.width=Math.round(s.zw)-8+'px';if(!LY.solo)t.classList.remove('tw');fit(n,12);
   if(!LY.solo&&LY.por&&n.scrollWidth>n.clientWidth+1&&s.fr>=LY.gp+24){t.classList.add('tw');fit(n,12)}}
  q.t.classList.toggle('nk',g.n>4&&mode==='rank');if(mode==='rank'){const c=cardOf(g,i);q.c.append(...c.d);q.c.className='cd '+c.c}else q.c.className='cd'});if(on&&(ch||cut||!SG.length))gongs(cut)}
const cmF=c=>{const W=G.cw,H=G.ch,tf=Math.tan(c[6]/2),as=W/H,ce=Math.cos(c[0]),f=[-Math.sin(c[1])*ce,-Math.sin(c[0]),-Math.cos(c[1])*ce],r=[Math.cos(c[1]),0,-Math.sin(c[1])],u=V3.x(r,f),e=V3.add([c[3],c[4],c[5]],f,-c[2]);
 return{to:p=>{const q=V3.sub(p,e),z=V3.dot(q,f);return[((V3.dot(q,r)/(z*tf*as)+c[7])*.5+.5)*W,(.5-(V3.dot(q,u)/(z*tf)+c[8])*.5)*H]},un:(x,y,h)=>{const a=(x/W*2-1-c[7])*tf*as,b=(1-y/H*2-c[8])*tf,d=[0,1,2].map(i=>f[i]+r[i]*a+u[i]*b),t=(h-e[1])/d[1];return[e[0]+d[0]*t,h,e[2]+d[2]*t]}}};
const SHO=[.0617,0,.1212],SHE=k=>({x:SHO[0]*1.42+.012*(k-1),y:.004,z:SHO[2]*1.36,rx:.20-.12*k,ry:.55-.5*k,rz:.16*(k-1)}),HOT=.62;
function gongs(cut){const g=S.g;SG.length=0;if(!g||!LY||!SE.length)return;const c=cmF(shotOf('top'));SE.forEach((q,i)=>{const s=LY.s[i],id=g.up[i],y0=YT+.072*s.r,a=c.to([s.x,y0,s.z]),b=c.to([s.x+s.r,y0,s.z]),r=Math.hypot(b[0]-a[0],b[1]-a[1]),t=q.t,lv=t.querySelector('.lv');if(!lv)return;const co=Math.cos(s.rot*-RADW),si=Math.sin(s.rot*-RADW),h=t.offsetHeight,w=t.offsetWidth;
  [...lv.children].forEach((e,k)=>{const d=e.offsetWidth,x=e.offsetLeft+d/2-w/2,m=e.offsetTop+e.offsetHeight/2,y=s.sd>0?r+5+m:-r-5-h+m,px=a[0]+x*co-y*si,py=a[1]+x*si+y*co,p=c.un(px,py,YT+.03),u=c.to([p[0]+.1,p[1],p[2]]),z=d/2/(Math.hypot(u[0]-px,u[1]-py)*10*.1707),br=cut&&g.ls.includes(id)&&k===g.lv[id],o={x:p[0],y:YT+.047*z,z:p[2],s:z,ry:s.rot*RADW,bad:k>=g.lv[id]&&!br,hot:HOT,d:SHE(k),k};SG.push(o);if(br)later(.42,()=>breakG(o))});
  const n=t.firstChild,x0=Math.min(n.offsetLeft,lv.offsetLeft)-w/2,x1=Math.max(...[...t.children].map(e=>e.offsetLeft+e.offsetWidth))-w/2,y1=s.sd>0?r+5:-r-5-h,[A,B]=[[x0,y1],[x1,y1+h]].map(([x,y])=>c.un(a[0]+x*co-y*si,a[1]+x*si+y*co,YT));PL[i].st=[(A[0]+B[0])/2,(A[2]+B[2])/2,Math.abs(A[0]-B[0])/2,Math.abs(A[2]-B[2])/2]})}
function breakG(o){if(mode!=='rank'||!SG.includes(o))return;const y=o.y,s=o.s,E=SHE(o.k),at0=(d,k)=>{for(const i in E)d[i]=k*E[i]+(1-k)*({x:SHO[0],z:SHO[2]}[i]||0)};o.bad=true;if(calm.matches){o.d=E;return}const d=o.d={};at0(d,0);o.hot=2.6;
 const sp=(n,v)=>{for(let j=0;j<n;j++){const a=R(0,TAU),q=R(.25,1)*v;emit({k:3,x:o.x+Math.sin(a)*.08*s,y:o.y+.05,z:o.z+Math.cos(a)*.08*s,vx:Math.sin(a)*q,vy:R(.5,1.6)*v,vz:Math.cos(a)*q,g:7,dr:1.2,s:R(.004,.008),c:[2.6,1.35,.42],L:R(.18,.42),st:1.4})}};sp(16,1.1);
 seq().tw(0,.42,k=>{const b=Math.sin(PI*Math.min(1,k*1.05))*(1-k*.25);o.s=s*(1+.62*b);o.y=y+.16*b*s;const e=Math.exp(-k*3.2);o.rx=.34*e*Math.sin(k*17);o.rz=.30*e*Math.cos(k*15+.6)*Math.min(1,k*8)})
  .tw(.13,.30,k=>{at0(d,k);d.y=E.y+.20*4*k*(1-k)*.5;d.rx+=(1-k)*3.6*k*2;d.rz-=(1-k)*2.4*k*2},x=>x).at(.13,()=>sp(9,.8))
  .tw(.43,.14,k=>{at0(d,1);d.y=E.y+.030*4*k*(1-k);d.rx=E.rx+.35*(1-k)}).tw(.57,.10,k=>{d.y=E.y+.010*4*k*(1-k);d.rx=E.rx+.12*(1-k)})
  .tw(.02,1.5,k=>{o.hot=HOT+(2.6-HOT)*Math.pow(1-k,2.2)}).at(1.55,()=>{Object.assign(o,{y,s,rx:0,rz:0,hot:HOT,d:E})})}
function seatStep(){if(!SE.length||!['ready','arm','wait','go','rank'].includes(mode))return;LY.s.forEach((s,i)=>{const y=YT+.072*s.r,a=scr2([s.x,y,s.z]),b=scr2([s.x+s.r,y,s.z]),q=SE[i],r=Math.hypot(b[0]-a[0],b[1]-a[1]);if(Math.abs(q.x-a[0])+Math.abs(q.y-a[1])+Math.abs(q.p-r)<.25)return;q.x=a[0];q.y=a[1];q.p=r;q.e.style.transform='translate('+a[0].toFixed(1)+'px,'+a[1].toFixed(1)+'px) rotate('+s.rot+'deg)';q.e.style.setProperty('--r',r.toFixed(1)+'px')});const m=scr2([0,.04,0]),e=$('mid');if(Math.abs((e._x||0)-m[0])+Math.abs((e._y||0)-m[1])>.25){e._x=m[0];e._y=m[1];e.style.transform='translate(-50%,-50%) translate('+m[0].toFixed(1)+'px,'+m[1].toFixed(1)+'px)'}}
function midUI(){const g=S.g,m=$('mid');if(!g||(mode!=='ready'&&mode!=='rank')){m.className='';return}const t=mode==='ready'?(g.solo?'按一下，准备':g.rd===1&&g.pn.every(v=>!v)&&(LY.por||LY.n!==2)?'每个人按一下自己的角':'按一下自己的角'):g.n>4?'按一下，换下一组上场':g.solo?'按一下，下一局':'再按一下，下一局';$('miD').textContent=t;$('miU').textContent=LY.fl?t:'第 '+(g.rd+(mode==='rank'?0:0))+' 局';m.className='on'+(LY.fl?' fl':'')+(!LY.por&&LY.fl&&LY.n===2?' sd':'')}
const ui={
 pressed(i){const q=SE[i];if(q)q.e.classList.add('prs')},
 clk(on){const c=$('clk');if(on){$('ckL').replaceChildren();$('ckN').textContent='0.000';c.className='on'}else c.className=''},
 num(t){const e=$('ckN'),s=sec(t);if(e.textContent!==s)e.textContent=s},
 row(h){const g=S.g,bad=g.ls.includes(h.p),o=[...new Set(g.tm.filter(v=>v))].sort((a,b)=>a-b),r=el('p',bad?'bad':h.k===0?'fst':'');const c=el('u');c.style.background=CHIP[h.i%4];r.append(el('i',null,bad?'最慢':RANK[o.indexOf(h.t)]),c,el('b',null,nameOf(h.p)),el('strong',null,sec(h.t)));$('ckL').append(r)},
 fate(k){const g=S.g,f=$('fate'),im=$('ftI');let a='',b='',s='',c='no';if(k==='foul'){s='./qiang.webp';a=names1(g.fo.w);b=!g.ls.length?'全部人一起，不算':g.fo.k>0?'那是「'+ZI[g.fo.k]+'」，不是「拍」':g.fo.k===0?'还不到 0.1 秒，是猜的':'字还没出来就拍了'}
  else if(k==='slow'){s='./man.webp';a=names1(g.ls);const t=g.tm[g.up.indexOf(g.ls[0])],o=g.tm.filter(v=>v&&v!==t).sort((x,y)=>y-x)[0];b=!t?'两秒都没有拍':g.ls.length>1?'一样慢，一起输':'只慢了 '+sec(t-o)+' 秒';if(t&&g.ls.length===1&&t-o>=200)b='慢了 '+sec(t-o)+' 秒'}
  else{c='ok';a=k==='tie'?'一样快':'都没有拍';b='这一局不算，再来'}
  im.hidden=!s;if(s){im.src=s;im.alt=k==='foul'?'抢拍了':'手慢无'}$('ftN').textContent=a;$('ftT').textContent=b;f.className='on '+c;fits()},
 win(k){const w=$('win'),g=S.g;if(k===1){const L=champs(g),c=L[0];$('wnN').textContent=names1(L);$('wnT').textContent=g.ml===1&&g.tm[g.up.indexOf(c)]?sec(g.tm[g.up.indexOf(c)])+' 秒':g.cnt[c]?'平均 '+sec(avg(g,c))+' 秒':'';w.className='on'}else{w.className='';B.dataset.w=1;VIEWgo()}fits()}};
const head=(t,s)=>{const h=el('div','ph');h.append(el('h2',null,t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=n===1?'你':CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ml=el('div','two');ml.setAttribute('role','group');ml.setAttribute('aria-label','玩多久');const ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));[...ml.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.ml===(i?1:3)));tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'跟三个电脑比':CJK[S.n-1].replace('二','两')+'个人开始';
   ld.textContent=S.n===1?'锣上跳出「拍」，马上按屏幕。跳出别的字，千万不要动。最慢的输。':S.n>4?'手机平放桌上，一次四个人上场，一人守一个角，轮流来。跳出「拍」才拍，最慢的输。':'手机平放桌上，'+(S.n===2?'一人守一头':'一人守一个角')+'。锣上跳出「拍」，马上拍自己'+(S.n===2?'那一头':'的角')+'。跳出别的字，千万不要动。';const k=S.n===1?4:Math.min(4,S.n);if(LY&&(LY.n!==k||LY.solo!==(S.n===1))){seats(k,S.n===1);V.div=[0,0,0,0]}measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));ml.append(btn('谁先破三面锣','',()=>{S.ml=3;save();sfx.ui();re()}),btn('一局定输赢','',()=>{S.ml=1;save();sfx.ui();re()}));
  const row=el('div','set');const sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,ml,nm);if(g&&g.ph!=='end')p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();cutTo(()=>{fresh();setup(g);enter()})}),acts(st));else p.append(st);if(g&&g.ph!=='end')st.className='';re()},
 over(p){if(A.win!==2)return;const g=S.g,o=order(g),L=champs(g),tm=g.cnt.some(v=>v);p.append(head(names1(L)+(L.length>1?' 一起赢':' 赢了'),names1(g.ls)+(g.ml===1?(g.fo?' 抢拍，输了':' 最慢，输了'):' 三面锣全破了')));const l=el('div','lst');for(const i of o){if(!g.pn[i])continue;const r=el('p',L.includes(i)?'wn':g.lv[i]?'':'hi');r.append(el('b',null,nameOf(i)),lvs(g,i));if(tm)for(const[k,v]of g.ml===1?[['用了',g.bst[i]]]:[['平均',g.cnt[i]?avg(g,i):0],['最快',g.bst[i]]]){const t=el('span','tt');t.append(el('small',null,k),el('strong',null,v?sec(v):'没有'));r.append(t)}l.append(r)}p.append(l);
  if(g.solo)p.append(el('p','rec','你拿第一 '+S.w+' 次，垫底 '+S.l+' 次'+(S.pb?'。最快一次 '+sec(S.pb)+' 秒':'')));p.append(btn('再来一场','pri',()=>{if(busy)return;sfx.swish();start(g.solo?1:g.n)}),acts(btn('换人数','',()=>{sfx.ui();goHome(true)})))}};
function VIEWgo(){const p=$('panel');p.replaceChildren();VIEW[mode]&&VIEW[mode](p);p.classList.remove('in');void p.offsetWidth;p.classList.add('in');measure();fits()}
function homeSet(){const n=S.n===1?4:Math.min(4,S.n);seats(n,S.n===1);V.div=[0,0,0,0];mood(.95,1.05,0,0,3,true);A.ht=1.6}
function goHome(end){if(busy)return;if(mode==='over')sfx.swish();if(end){S.g=null;save()}else if(S.g&&['wait','go'].includes(S.g.ph)){redo(S.g);save()}awake(false);cutTo(()=>{fresh();homeSet();setM('home')})}
const CAMS={home:['home',1.2],ready:['top',.55],arm:['top',.5],wait:['top',.4],go:['top',.4],foul:['top',.4],rank:['top',.24],over:['over',.9]};
function setM(m){mode=m;B.dataset.m=m;V.pl=m==='home'||m==='over'?0:1;const g=S.g;B.dataset.solo=g&&g.solo&&m!=='home'?1:0;delete B.dataset.w;if(m!=='home'){delete B.dataset.n;showNm=false}const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(m!==uiKey&&VIEW[m]){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}const was=uiKey;uiKey=m;if(m!=='slow'&&m!=='foul')$('fate').className='';if(m!=='slow')$('clk').className='';if(m!=='over')$('win').className='';if(CAMS[m]){A.cam=CAMS[m][0];A.ct=CAMS[m][1]}seatUI(m==='rank'&&(was==='slow'||was==='foul'));midUI();measure();fits()}
const BX=[0,0,1,1];
function measure(){const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=0;BX[2]=w;BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):52;BX[3]=h-10;if(has){if(wide())BX[2]=Math.max(240,p.left+30);else BX[3]=p.top+(h<641?14:30)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const ring=(r,y,o=[])=>{for(let k=0;k<12;k++){const a=k/12*TAU;o.push([Math.sin(a)*r,y,Math.cos(a)*r])}return o};
const RG0=ring(1.10,-.1).concat([[0,.55,0]]),RG1=ring(.80,0).concat([[0,.62,0]]);
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
function shotOf(n){const w=wide(),q=calm.matches?0:1,h=G.ch,W=G.cw,t=V.t,b=[BX[0]+6,BX[1],BX[2]-6,BX[3]],l=LY;
 if(n==='top'){if(l.solo){const P=[];for(const s of l.s)for(const e of[[-1,0],[1,0],[0,-1],[0,1]])P.push([s.x+e[0]*s.r,YT,s.z+e[1]*s.r]);P.push([-1.02,0,0],[1.02,0,0]);return fitCam({el:1.12,tgt:[0,0,0],fov:.60,pts:P,box:[l.I[3]+8,l.I[0]+(l.por?(l.gb>24?105:99):58),W-l.I[1]-8,h-l.I[2]-l.gp-12]})}return[PI/2,0,l.D,0,0,0,.5,2*l.cx/W-1,1-2*l.cy/h,0]}
 if(n==='home')return fitCam({el:.98+.05*Math.sin(t*.21)*q,az:.30*Math.sin(t*.16)*q,tgt:[0,0,0],fov:.60,pts:RG0,box:b});
 if(n==='slow'){const k=ss(TB-.3,Math.max(RP.end,TH+.6)+.5,RP.t);return fitCam({el:.27+.05*(1-k),az:RP.az-RP.dir*(1-k)*.95*q,tgt:[0,.20,0],fov:.86,pts:RG1,box:w?[W*.30,h*.24,W*.98,h*.92]:[4,h*.30,W-4,h*.70]})}
 return fitCam({el:.62,az:.22*Math.sin(t*.22)*q,tgt:[0,.1,0],fov:.66,pts:RG0,box:A.win===1?(w?[b[0],h*.34,b[2],h*.99]:[-W*.11,h*.36,W*1.11,h*.98]):b})}
function camera(dt){camTo(shotOf(A.cam),A.ct,dt);A.shake*=Math.exp(-dt*(A.ts<1?3:7));A.shT+=dt*27*(A.ts<1?.5:1);const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4;V.vig=mix(V.vig,mode==='wait'||mode==='go'&&!GO.n?.62:mode==='go'?.46:.34,1-Math.exp(-dt*4))}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di>0||PT.length>200||mode==='slow')return;A.di=.22;emit({x:R(-1.5,1.5),y:R(.1,1.2),z:R(-1.5,1.5),vx:R(-.03,.03),vy:R(-.01,.04),vz:R(-.03,.03),k:0,s:R(.002,.004),c:[.95,.60,.26],a:.4*Math.min(1,V.amb*1.4),L:R(4,7),dr:.1,fi:1.5,fo:2})}
function homeStep(dt){if(mode!=='home'||!MA.length)return;A.ht-=dt;if(A.ht>0)return;A.ht=R(4.6,6);if(V.sd.t>=0)return;const i=Math.random()*MA.length|0;MA[i].tt=.72;later(.32,()=>{if(mode==='home'){slamM(i,.85,true);sndOn&&sfx.pick()}})}
const BRI={ready:{amb:.92,key:.98},rank:{amb:.92,key:.98}};
function step(dt,now){NOW=now??NOW+dt*1000;V.t+=dt;simDt+=dt*A.ts;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r),br=BRI[mode]||LT;V.amb=mix(V.amb,br.amb,e);V.key=mix(V.key,br.key,e);V.go=mix(V.go,LT.go,e);V.gl=mix(V.gl,LT.gl,e);V.bk=mix(V.bk,LT.bk,e);V.sd.shk=mix(V.sd.shk,LT.shk,1-Math.exp(-dt*5));V.spin+=dt*(mode==='wait'||mode==='go'&&!GO.n?.05:.12)*A.ts;
 waitStep(dt);slowStep(dt);if(V.sd.t>=0){V.sd.t+=dt*A.ts;if(V.sd.t>2.95&&mode!=='slow')sandNext()}homeStep(dt);
 PL.forEach((p,i)=>{const a=1-Math.exp(-dt*7),pu=mode==='ready'&&!RD[i]?.16*Math.sin(V.t*4.2+i*1.3):0;p.g=mix(p.g,p.gt+pu,a);p.h=mix(p.h,p.ht,1-Math.exp(-dt*12))});
 MA.forEach((m,i)=>{if(m.free){flyStep(m,dt*A.ts);return}if(!m.man){const o=mode==='wait'||mode==='go'?.010*Math.sin(V.t*23+i*2)+.012*Math.sin(V.t*6.1+i):mode==='ready'?.02*Math.sin(V.t*1.9+i*1.7):0;m.vt+=((m.tt+o-m.th)*260-m.vt*22)*dt;m.th+=m.vt*dt}else m.vt=0});
 if(mode==='over')A.wt+=dt;stepP(dt*A.ts);dustIdle(dt);sandWork(mode==='wait'||mode==='go'?1:3);camera(dt);seatStep()}
let last=0;const CALM=['home','ready','rank','over'],still=()=>CALM.includes(mode)&&!RD.some(v=>v)&&(mode!=='rank'||NOW>A.lk+700)&&(mode!=='over'||A.win===2);
function frame(t){const raw=(t-last)/1000;last=t;if(raw>.003&&raw<.05)FI=mix(FI,raw*1000,.08);if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt,t);if((ZU.w||!LZ.lo&&G.scale<.7)&&still()){upZ();if(G.scale<.7)LZ.lo=1}draw();pace(raw)}requestAnimationFrame(frame)}
const stamp=e=>{const n=performance.now(),t=e.timeStamp;return t>0&&t<=n+5&&n-t<900?t:n};
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();if(e.pointerType==='touch'&&!FLAT){FLAT=true;relay();midUI()}if(mode==='over'){press(0,stamp(e));return}press(zoneAt(e.clientX,e.clientY),stamp(e))});
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function sndBtn(){for(const b of[$('bSnd'),$('mSnd')]){b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
for(const i of['bSnd','mSnd'])$(i).onclick=()=>{setSnd(!S.snd);sfx.ui()};for(const i of['bOut','mOut'])$(i).onclick=()=>{audioOn();sfx.ui();goHome()};
let shB=null;for(const i of['bRule','mRule'])$(i).onclick=()=>{audioOn();sfx.ui();shB=$(i);$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;shB&&shB.focus()};$('shX').onclick=shut;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input'))return;const G1=['ready','arm','wait','go','slow','foul','rank'].includes(mode);if(!LY||!G1&&mode!=='over')return;if(e.target.closest&&e.target.closest('button,a')&&(e.code==='Space'||e.code==='Enter')&&!['wait','go'].includes(mode))return;const i=mode==='slow'||mode==='over'?(e.code==='Space'||e.code==='Enter'?0:-1):LY.s.findIndex(s=>s.key===e.code);if(i<0)return;e.preventDefault();audioOn();press(i,stamp(e))});
addEventListener('resize',()=>{resize();relay();midUI();measure();fits()});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){const g=S.g;if(g&&(mode==='wait'||mode==='arm'||mode==='go')){for(const q of RUN)q.kill();RUN.clear();busy=false;V.fade=1;sfx.tense(0);ZS.length=0;for(const q of LA)q.i=0;MA.forEach(m=>{m.man=false});V.sd.t=-1;V.wa=1;redo(g);toReady()}save()}});
function warm(){seats(4,false);V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.dg=.01;lamp(0,[0,1,0],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,y:.5,a:.01,l:.1,L:1,s:.05,c:[1,1,1]});ZS.push({k:0,x:0,z:0,rot:0,s:.2,a:.01,b:1,pop:1});for(let k=0;k<2;k++)SG.push({x:k*.1,y:-.2,z:1.6,s:.2,ry:0,bad:!!k,hot:.5,d:SHE(0)});thump(0,.5,.05);simDt=.05;V.sd.t=.2;camTo(shotOf('top'),0);draw();RP.az=.4;camTo(shotOf('slow'),0);simDt=.02;draw();V.sd.t=-1;SG.length=0;fresh();CM.k=null}
const PIC=[];
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['qiang','man','kuai','lo-v1']){const i=new Image();i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4;if(re){setup(g);enter()}else{homeSet();setM('home')}CM.k=null;requestAnimationFrame(t=>{last=NOW=t;$('load').classList.add('off');frame(t)})}
boot();
})();
