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
uniform float uAmb,uDim,uT;uniform vec4 uLp[4];uniform vec3 uLc[4],uCam,uKey,uKeyC;uniform vec2 uRg;uniform sampler2D uNz,uEv;
vec2 oc(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 p=d.xz;if(d.y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);return p*.5+.5;}
vec3 env(vec3 d,float f){d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;return textureLod(uEv,oc(d),min(log2(1.+f*50.),5.)).rgb*4.*uAmb;}
vec3 envp(vec3 w,vec3 R,float f){vec3 p=w-vec3(0.,3.4,0.);float b=dot(p,R),c=dot(p,p)-169.;return env(normalize(p+R*(sqrt(max(b*b-c,1.))-b)),f);}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return min(a/(3.1416*d*d),40.);}
vec3 lan(vec3 w,vec3 R,float ro){vec3 o=vec3(0.);for(int i=0;i<4;i++){float r=uLp[i].w;if(r<=0.)continue;vec3 d=uLp[i].xyz-w;float t=dot(d,R);if(t<=0.)continue;float q=length(d-R*t),e=t*ro*.60+r*.10,k=r+e*.5;o+=uLc[i]*smoothstep(r+e,max(r-e,0.),q)*r*r/(k*k);}return o;}
vec3 dif(vec3 w,vec3 N){vec3 o=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLp[i].xyz-w;float r2=dot(d,d)+.3;o+=uLc[i]*max(dot(N,d*inversesqrt(r2))*.85+.15,0.)/r2;}return o*.32;}
vec3 tri(vec3 p,vec3 w){return texture(uNz,p.yz).xyz*w.x+texture(uNz,p.zx).xyz*w.y+texture(uNz,p.xy).xyz*w.z;}
struct Sf{vec3 alb,F0,em,N;float ro,ao;};`;
const LAMPS=[[-168,20,.060,.34,1.2,[1,.87,.66],.08],[-134,20,.024,.48,2.8,[1,.89,.70],.016],[-106,22,.040,.50,1.2,[1,.88,.68],.08],[-76,24,.030,.62,4.3,[1,.93,.80],.024],[-47,28,.013,.56,2.6,[1,.94,.82],.010],[-20,30,.055,.40,.95,[1,.89,.72],.08],
 [13,30,.015,.42,1.8,[1,.91,.76],.012],[41,28,.050,.48,1.4,[1,.89,.70],.08],[65,26,.024,.60,2.0,[1,.94,.82],.016],[103,24,.022,.60,1.9,[1,.92,.78],.022],[123,24,.012,.60,2.2,[1,.94,.82],.010],[150,22,.050,.46,1.0,[1,.88,.68],.08],
 [-74,20,.42,.40,.040,[1,.84,.62],.20],[104,20,.42,.40,.014,[1,.84,.62],.20],[10,9,.36,.050,.45,[1,.84,.60],.05],[16,52,.20,.10,1.1,[1,.90,.72],.06],[178,50,.105,.105,1.9,[1,.90,.74],.065]];
const LIGHTS=LAMPS.map(([a,e,w,h,k,c,f])=>`L+=vec3(${c.map(x=>x.toFixed(3))})*${(k*1.66).toFixed(3)}*bx(d,${a.toFixed(1)},${e.toFixed(1)},vec2(${w.toFixed(3)},${h.toFixed(3)}),${f.toFixed(3)}+f);`).join('')+`{vec3 c=normalize(vec3(-.04,.98,.10));float z=dot(d,c);if(z>.05){float r=length(d-c*z)/z;L+=vec3(1.,.90,.72)*1.45*smoothstep(.070+f,.022-f*.4,abs(r-.40))*(1./(1.+f*3.));}}
 for(int i=0;i<18;i++){float q=float(i),a=q*(q<7.?.8976:.5712)+.4,e=q<7.?.80:.42+.10*sin(q*2.7);vec3 c=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));float w=.030+f*.9;L+=vec3(1.,.86,.62)*11.*exp(-dot(d-c,d-c)/(w*w))*(.030*.030)/(w*w)*(.7+.6*fract(q*.618));}`;
const FEV=HEAD+`in vec2 u;out vec4 o;uniform float uF;
float bx(vec3 d,float az,float el,vec2 s,float f){az*=.01745;el*=.01745;vec3 c=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)),r=vec3(cos(az),0.,-sin(az));float z=dot(d,c);if(z<=.02)return 0.;vec3 v=cross(c,r);vec2 q=abs(vec2(dot(d,r),dot(d,v))/z);vec2 k=smoothstep(s+f,s-f*.7,q),g=clamp(q/(s+f),0.,1.);return k.x*k.y*(1.-.45*g.x*g.x)*(1.-.5*g.y*g.y)*min(1.,(s.x+.02)/(s.x+f*.5));}
vec3 env0(vec3 d,float f){float dn=-d.y,k=1.;vec3 gl=vec3(0.);if(dn>0.){k=mix(.92,.30,smoothstep(.05,.80,dn));gl=vec3(.046,.028,.0130)*smoothstep(-.05,.50,dn)*smoothstep(1.15,.35,dn);d.y=-d.y;}
 vec3 L=mix(vec3(.026,.0165,.0088),vec3(.0070,.0055,.0046),smoothstep(0.,.50,d.y));
 ${LIGHTS}
 return L*k+gl;}
void main(){vec2 p=u*2.-1.;float y=1.-abs(p.x)-abs(p.y);if(y<0.)p=(1.-abs(p.yx))*vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);o=vec4(env0(normalize(vec3(p.x,y,p.y)),uF)*.25,1.);}`;
const SHD=`uniform sampler2DShadow uSh;uniform float uNoSh;
float shadow(vec3 s,float b,float w){if(uNoSh>.5||s.x<.002||s.y<.002||s.x>.998||s.y>.998||s.z>.999)return 1.;s.z-=b;float r=0.;vec2 e=w/vec2(textureSize(uSh,0));
 r+=texture(uSh,s);r+=texture(uSh,s+vec3(e.x*1.7,e.y*.6,0.));r+=texture(uSh,s+vec3(-e.x*.6,e.y*1.7,0.));r+=texture(uSh,s+vec3(-e.x*1.7,-e.y*.6,0.));r+=texture(uSh,s+vec3(e.x*.6,-e.y*1.7,0.));
 if(w>1.6){r+=texture(uSh,s+vec3(e.x*2.6,-e.y*2.2,0.));r+=texture(uSh,s+vec3(e.x*2.1,e.y*2.7,0.));r+=texture(uSh,s+vec3(-e.x*2.7,e.y*2.1,0.));r+=texture(uSh,s+vec3(-e.x*2.2,-e.y*2.6,0.));return r/9.;}return r*.2;}
vec3 lit(Sf s,vec3 w,vec3 S,float sf){vec3 V=normalize(uCam-w),N=s.N;float ro=s.ro;{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.18),.25);}
 float nv=clamp(dot(N,V),.03,1.),nl=max(dot(N,uKey),0.),sh=shadow(S,.0020+.0030*(1.-nl),sf);vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=s.F0+(max(vec3(1.-ro),s.F0)-s.F0)*fr;
 float so=clamp(pow(nv+s.ao,exp2(-12.*ro-1.))-1.+s.ao,0.,1.);
 vec3 c=F*(env(R,ro*.6)+lan(w,R,ro)*2.1)*so;
 c+=s.alb*(mix(vec3(.150,.048,.024),vec3(.120,.112,.122),N.y*.5+.5)*uAmb+dif(w,N))*s.ao;
 c+=uKeyC*nl*sh*(s.alb*.32+F*ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25))*mix(s.ao,1.,.5);
 return c+s.em;}`;
const GLD=`
vec3 gold(vec3 N,vec3 V,vec3 w,vec3 S,vec3 F0,float ro,float ao,float sf){ro=clamp(ro,.07,.75);{vec3 dx=dFdx(N),dy=dFdy(N);ro=pow(ro*ro*ro*ro+min(.5*(dot(dx,dx)+dot(dy,dy)),.10),.25);}
 float nv=clamp(dot(N,V),.03,1.),nl=max(dot(N,uKey),0.),sh=nl>0.?shadow(S,.0010+.0018*(1.-nl),sf):0.;vec3 H=normalize(V+uKey),R=reflect(-V,N);float fr=pow(1.-nv,5.);vec3 F=F0+(max(vec3(1.,.80,.46)*(1.-ro),F0)-F0)*fr*.8;
 float so=clamp(pow(nv+ao,exp2(-12.*ro-1.))-1.+ao,0.,1.);vec3 E=mix(vec3(.032,.0160,.0052)*uAmb,envp(w,R,ro*.62),so);
 vec3 c=F*(E+lan(w,R,ro)*2.1*ao)+F*dif(w,N)*.20*ao;return c+uKeyC*nl*sh*F*(ggx(max(dot(N,H),0.),ro)*.25/(nv*.75+.25)+.014)*mix(ao,1.,.35);}
uniform float uKp;vec3 keep(vec3 c){float mx=max(c.r,max(c.g,c.b)),s=1.15*(1.-exp(-mx*1.45))*uKp;c*=vec3(1.,1.-.40*s,1.-.41*s);return c/(1.+max(mx-1.6,0.)*.12);}
void old(inout vec3 F0,inout float ro,float p){F0=mix(F0,F0*vec3(.098,.066,.040),p);ro=mix(ro,.50,p*.85);}`;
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

const FSC=HEAD+NOI+`in vec2 u;out vec4 o;
float pn(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,r),b=mod(i+1.,r);return mix(mix(h21(a),h21(vec2(b.x,a.y)),f.x),mix(h21(vec2(a.x,b.y)),h21(b),f.x),f.y);}
void main(){vec2 g=vec2(0.);float m=0.;for(int i=0;i<64;i++){float f=float(i);vec2 c=vec2(h11(f*1.31+2.),h11(f*2.17+9.)),d=fract(u-c+.5)-.5;float a=(h11(f*3.7+1.)-.5)*(i%6==0?2.2:.50)+.10*sin(d.x*9.+f),l=mix(.025,.20,pow(h11(f*5.3+4.),3.)),w=mix(.0010,.0021,h11(f*7.9));vec2 t=vec2(cos(a),sin(a)),n=vec2(-t.y,t.x);float x=dot(d,t),y=dot(d,n)-.9*x*x*(h11(f*9.1)-.5),k=smoothstep(l,0.,abs(x))*(.25+.75*h11(f*11.3));float e=y/w;g+=n*e*exp(-e*e)*k*1.65;m=max(m,exp(-e*e)*k);}
 float b=pn(vec2(u.x*9.,u.y*190.),vec2(9.,190.))+pn(vec2(u.x*23.,u.y*330.),vec2(23.,330.))*.6;o=vec4(clamp(g*.5+.5,0.,1.),m,b/1.6);}`;

class Mesh{
 constructor(){this.v=[];this.i=[]}
 vt(p,n,u=0,v=0,m=0,ao=1){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u,v,m,ao);return this.v.length/10-1}
 q(a,b,c,d){this.i.push(a,b,c,c,b,d);return this}
 up(){const vao=gl.createVertexArray();gl.bindVertexArray(vao);const b=gl.createBuffer(),e=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.v),gl.STATIC_DRAW);for(const[l,n,o]of[[0,3,0],[1,3,12],[2,4,24]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(this.i),gl.STATIC_DRAW);gl.bindVertexArray(null);return{vao,n:this.i.length,b}}}
const MAXP=1000,PA=new Float32Array((MAXP+40)*16),PT=[],PO=[2,4,1,5,0,3];
function emit(o){const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,s:.01,k:0,c:[1,1,1],a:1,l:0,L:1,r:0,w:0,sd:Math.random()*9,dr:1,g:0,gr:0,fi:.05,fo:.5,st:1,bo:0},o);if(PT.length<MAXP)PT.push(p);return p}
function stepP(dt){for(let i=PT.length-1;i>=0;i--){const p=PT[i];p.l+=dt;if(p.l>=p.L){PT[i]=PT[PT.length-1];PT.pop();continue}if(p.l<0)continue;const d=Math.exp(-p.dr*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.r+=p.w*dt;p.s+=p.gr*dt;p.gr*=Math.exp(-(p.gd||0)*dt);const fl=p.y>-.4&&Math.abs(p.x)<PW&&Math.abs(p.z)<PW?.03:.03-PF;if(p.g>0&&p.y<fl&&p.vy<0){if(p.bo>2){p.L=Math.min(p.L,p.l+.05)}p.bo++;p.y=fl;p.vy*=-.34;p.vx*=.62;p.vz*=.62}}}
const SHW=1536,SHH=1536;
const shPar=m=>{for(const[k,v]of[[gl.TEXTURE_COMPARE_MODE,m?gl.NONE:gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],[gl.TEXTURE_MIN_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_MAG_FILTER,m?gl.NEAREST:gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const shFix=s=>G.mc?s.replace('uniform sampler2DShadow uSh;','uniform highp sampler2D uSh;float sq(vec3 a){vec2 p=a.xy*vec2(textureSize(uSh,0))-.5,f=fract(p);ivec2 i=ivec2(floor(p));vec4 d=step(vec4(a.z),vec4(texelFetch(uSh,i,0).r,texelFetch(uSh,i+ivec2(1,0),0).r,texelFetch(uSh,i+ivec2(0,1),0).r,texelFetch(uSh,i+ivec2(1),0).r));return mix(mix(d.x,d.y,f.x),mix(d.z,d.w,f.x),f.y);}').replace(/texture\(uSh,s/g,'sq(s'):s;
function shTest(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,4,4);shPar(0);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.viewport(0,0,4,4);gl.depthMask(true);gl.clearDepth(.5);gl.clear(gl.DEPTH_BUFFER_BIT);gl.clearDepth(1);
 const c=tex2(1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),g=fboT(c),p=prog(VQ,HEAD+`in vec2 u;out vec4 o;uniform sampler2DShadow uSh;void main(){o=vec4(texture(uSh,vec3(.5,.5,.25)),texture(uSh,vec3(.5,.5,.75)),0.,1.);}`),px=new Uint8Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,g);gl.viewport(0,0,1,1);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.useProgram(p.p);bindT(p,'uSh',0,t);quad();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteProgram(p.p);gl.deleteFramebuffer(f);gl.deleteFramebuffer(g);gl.deleteTexture(t);gl.deleteTexture(c);return px[0]>200&&px[1]<60}
async function img(url){for(let k=0;;k++)try{const i=new Image();i.src=url+(k?'?'+k:'');await i.decode();return i}catch(e){if(k>=3){e=new Error('图片载入失败');e.net=true;throw e}await new Promise(r=>setTimeout(r,500*2**k))}}
function refl(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.rf&&G.rf.w===w&&G.rf.h===h)return G.rf;if(G.rf){gl.deleteTexture(G.rf.t);gl.deleteFramebuffer(G.rf.f);gl.deleteRenderbuffer(G.rf.d)}const F=G.f16?gl.RGBA16F:gl.RGBA8,T=G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,t=tex2(w,h,F,gl.RGBA,T),f=fboT(t),d=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d);return G.rf={w,h,t,f,d}}
const orthoXY=(sx,sy,n,f)=>{const o=new Float32Array(16);o[0]=1/sx;o[5]=1/sy;o[10]=-2/(f-n);o[14]=-(f+n)/(f-n);o[15]=1;return o};
const proj=p=>{const m=V.vp;if(!m)return[.5,.5];const w=m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15];return[(m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12])/w*.5+.5,(m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13])/w*.5+.5]};
const scr2=p=>{const q=proj(p);return[q[0]*G.cw,(1-q[1])*G.ch]};
const PN=56,PG=PN-1,PB=PN-2,PS=PN-3,PW=2.11,PF=1.56,PMC=760,PST=52,PMAR=.022,PSL=.0012;
class Phys{
 constructor(){const F=n=>new Float64Array(n);
  this.n=0;this.on=new Uint8Array(PN);              // 0 没有 1 会动 2 看得见，可是不碰别人（飞上去的时候）
  this.P=F(PN*3);this.Q=F(PN*4);this.V=F(PN*6);this.D=F(PN*6);this.H=F(PN*3);this.im=F(PN);this.il=F(PN*3);this.M=F(PN*9);this.I=F(PN*9);
  this.ld=F(PN);this.lt=F(PN);                      // 每块砖头上压了多重（几块砖的重量），lt 慢慢跟着走
  this.C=new Int32Array(PMC*4);this.CN=F(PMC*10);this.K=F(PMC*4*PST);this.nc=0;this.nk=0;   // 碰撞对、碰撞点
  this.oC=new Int32Array(PMC*4);this.oK=F(PMC*4*7);this.onc=0;this.ix=new Int32Array(PN*PN).fill(-1);
  this.g=26;this.mu=.28;this.mg=.45;this.rest=.16;this.hz=60;this.t=0;this.pdt=0;this.ev=[];this.still=0;this.gv=[0,0,0];this.slow=false;
  this.f={b:-1,l:[0,0,0],t:[0,0,0],a:[0,0,0],hz:7,z:1,mx:10,my:2.4,q:null,ak:0};           // 手指：抓着第 b 块的哪一点，要去哪里，最多多大力
  this.eg=new Uint8Array(PN);this.fix=false;                    // eg 这块砖有角伸出塔座；fix 桌子只磨、不真的移开（塔在倒的时候）
  for(const i of[PS,PB,PG]){this.Q[i*4+3]=1;this.on[i]=1;this._rot(i);if(i<PG)this.H.set([PW,PF/2,PW],i*3)}this._base()}
 _base(){const P=this.P,g=PG*3;for(const i of[PS,PB]){P[i*3]=P[g];P[i*3+1]=P[g+1]-PF/2;P[i*3+2]=P[g+2]}}
 set(i,p,q,h,m=1){const o=i*3;this.P.set(p,o);this.Q.set(q,i*4);this.H.set(h,o);this.V.fill(0,i*6,i*6+6);this.im[i]=1/m;this.il[o]=3/(m*(h[1]*h[1]+h[2]*h[2]));this.il[o+1]=3/(m*(h[0]*h[0]+h[2]*h[2]));this.il[o+2]=3/(m*(h[0]*h[0]+h[1]*h[1]));this.on[i]=1;this.eg[i]=0;this.n=Math.max(this.n,i+1);this._rot(i);this.still=0}
 clear(){this.on.fill(0);this.on[PG]=this.on[PB]=this.on[PS]=1;this.eg.fill(0);this.fix=false;this.n=0;this.nc=this.nk=this.onc=0;this.ix.fill(-1);this.f.b=-1;this.P.fill(0,PG*3);this._base();this.gv=[0,0,0];this.ld.fill(0);this.lt.fill(0);this.still=0}
 _rot(i){const q=i*4,Q=this.Q,x=Q[q],y=Q[q+1],z=Q[q+2],w=Q[q+3],m=i*9,M=this.M,I=this.I,o=i*3,a=this.il[o],b=this.il[o+1],c=this.il[o+2];
  const m0=M[m]=1-2*(y*y+z*z),m1=M[m+1]=2*(x*y+z*w),m2=M[m+2]=2*(x*z-y*w),m3=M[m+3]=2*(x*y-z*w),m4=M[m+4]=1-2*(x*x+z*z),m5=M[m+5]=2*(y*z+x*w),m6=M[m+6]=2*(x*z+y*w),m7=M[m+7]=2*(y*z-x*w),m8=M[m+8]=1-2*(x*x+y*y);
  I[m]=a*m0*m0+b*m3*m3+c*m6*m6;I[m+1]=I[m+3]=a*m0*m1+b*m3*m4+c*m6*m7;I[m+2]=I[m+6]=a*m0*m2+b*m3*m5+c*m6*m8;I[m+4]=a*m1*m1+b*m4*m4+c*m7*m7;I[m+5]=I[m+7]=a*m1*m2+b*m4*m5+c*m7*m8;I[m+8]=a*m2*m2+b*m5*m5+c*m8*m8}
 _pair(a,b){const k=a*PN+b,c=this.nc;if(c>=PMC)return-1;const o=c*4;this.C[o]=a;this.C[o+1]=b;this.C[o+2]=this.nk;this.C[o+3]=0;return c}
 _nrm(c,x,y,z,mu){const N=this.CN,o=c*10;N[o]=x;N[o+1]=y;N[o+2]=z;let tx,ty,tz;if(Math.abs(x)<.7){tx=0;ty=z;tz=-y}else{tx=-z;ty=0;tz=x}const l=1/Math.hypot(tx,ty,tz);tx*=l;ty*=l;tz*=l;N[o+3]=tx;N[o+4]=ty;N[o+5]=tz;N[o+6]=y*tz-z*ty;N[o+7]=z*tx-x*tz;N[o+8]=x*ty-y*tx;N[o+9]=mu}
 _pt(c,x,y,z,s){const k=this.nk++*PST,K=this.K,a=this.C[c*4]*3,b=this.C[c*4+1]*3,P=this.P;this.C[c*4+3]++;K[k]=x-P[a];K[k+1]=y-P[a+1];K[k+2]=z-P[a+2];K[k+3]=x-P[b];K[k+4]=y-P[b+1];K[k+5]=z-P[b+2];K[k+6]=s;K[k+7]=K[k+8]=K[k+9]=0}
 _ground(b,mar,lo){const H=this.H,M=this.M,P=this.P,o=b*3,m=b*9,gy=P[PG*3+1]+lo,hx=H[o],hy=H[o+1],hz=H[o+2],a=M[m+1]*hx,e=M[m+4]*hy,f=M[m+7]*hz;if(P[o+1]-gy-Math.abs(a)-Math.abs(e)-Math.abs(f)>mar)return;
  const A=Math.abs(M[m+1]),E=Math.abs(M[m+4]),F=Math.abs(M[m+7]),k=E>=A&&E>=F?1:A>=F?0:2,u=(k+1)%3,v=(k+2)%3,h=[hx,hy,hz],s=M[m+k*3+1]>0?-1:1;let c=-1;
  for(let i=0;i<4;i++){const su=i===0||i===3?-1:1,sv=i<2?-1:1;let x=P[o],y=P[o+1],z=P[o+2];const hk=h[k]*s,hu=h[u]*su,hv=h[v]*sv;x+=M[m+k*3]*hk+M[m+u*3]*hu+M[m+v*3]*hv;y+=M[m+k*3+1]*hk+M[m+u*3+1]*hu+M[m+v*3+1]*hv;z+=M[m+k*3+2]*hk+M[m+u*3+2]*hu+M[m+v*3+2]*hv;const d=y-gy;if(d>mar)continue;if(c<0){c=this._pair(PG,b);if(c<0)return;this._nrm(c,0,1,0,this.mg)}this._pt(c,x,(y+gy)/2,z,d)}
  if(c>=0)this.nc++}
 _table(b,mar){const H=this.H,M=this.M,P=this.P,o=b*3,m=b*9,g=PG*3,h=[H[o],H[o+1],H[o+2]],A=Math.abs(M[m+1]),E=Math.abs(M[m+4]),F=Math.abs(M[m+7]);if(P[o+1]-P[g+1]-A*h[0]-E*h[1]-F*h[2]>mar)return;
  const k=E>=A&&E>=F?1:A>=F?0:2,u=(k+1)%3,v=(k+2)%3,s=M[m+k*3+1]>0?-1:1;let r=0;for(const c of[0,2])r=Math.max(r,Math.abs(P[o+c]-P[g+c]+M[m+k*3+c]*h[k]*s)+Math.abs(M[m+u*3+c])*h[u]+Math.abs(M[m+v*3+c])*h[v]);
  if(r<=(this.eg[b]?PW-.02:PW)){this.eg[b]=0;this._ground(b,mar,0);return}
  this.eg[b]=1;const c=this.nc;this._box(PB,b,mar,this.mg);if(this.nc>c&&Math.abs(this.CN[c*10+1])<.99999)this.C[c*4]=PS;this._ground(b,mar,-PF)}
 _box(a,b,mar,mu=this.mu){const P=this.P,M=this.M,H=this.H,a3=a*3,b3=b*3,a9=a*9,b9=b*9,dx=P[b3]-P[a3],dy=P[b3+1]-P[a3+1],dz=P[b3+2]-P[a3+2],R=Phys.R,Z=Phys.Z,ta=Phys.ta,tb=Phys.tb;
  for(let i=0;i<3;i++){const x=M[a9+i*3],y=M[a9+i*3+1],z=M[a9+i*3+2];ta[i]=dx*x+dy*y+dz*z;for(let j=0;j<3;j++){const r=x*M[b9+j*3]+y*M[b9+j*3+1]+z*M[b9+j*3+2];R[i*3+j]=r;Z[i*3+j]=Math.abs(r)}}
  for(let j=0;j<3;j++)tb[j]=dx*M[b9+j*3]+dy*M[b9+j*3+1]+dz*M[b9+j*3+2];
  let best=-1e9,ax=-1;for(let i=0;i<3;i++){const s=Math.abs(ta[i])-H[a3+i]-H[b3]*Z[i*3]-H[b3+1]*Z[i*3+1]-H[b3+2]*Z[i*3+2];if(s>mar)return;if(s>best+1e-4){best=s;ax=i}}
  for(let j=0;j<3;j++){const s=Math.abs(tb[j])-H[b3+j]-H[a3]*Z[j]-H[a3+1]*Z[3+j]-H[a3+2]*Z[6+j];if(s>mar)return;if(s>best+1e-3){best=s;ax=3+j}}
  let eb=-1e9,ei=-1,es=0;for(let i=0;i<3;i++){const i1=(i+1)%3,i2=(i+2)%3;for(let j=0;j<3;j++){const l2=1-R[i*3+j]*R[i*3+j];if(l2<1e-3)continue;const j1=(j+1)%3,j2=(j+2)%3,l=1/Math.sqrt(l2),t=ta[i2]*R[i1*3+j]-ta[i1]*R[i2*3+j],s=(Math.abs(t)-H[a3+i1]*Z[i2*3+j]-H[a3+i2]*Z[i1*3+j]-H[b3+j1]*Z[i*3+j2]-H[b3+j2]*Z[i*3+j1])*l;if(s>mar)return;if(s>eb){eb=s;ei=i*3+j;es=t<0?-1:1}}}
  if(ei>=0&&eb>best+.012){// 棱碰棱：一个点
   const i=ei/3|0,j=ei%3,Ax=M[a9+i*3],Ay=M[a9+i*3+1],Az=M[a9+i*3+2],Bx=M[b9+j*3],By=M[b9+j*3+1],Bz=M[b9+j*3+2];let nx=Ay*Bz-Az*By,ny=Az*Bx-Ax*Bz,nz=Ax*By-Ay*Bx;const l=es/Math.hypot(nx,ny,nz);nx*=l;ny*=l;nz*=l;
   let px=P[a3],py=P[a3+1],pz=P[a3+2],qx=P[b3],qy=P[b3+1],qz=P[b3+2];for(let k=0;k<3;k++){if(k!==i){const s=(M[a9+k*3]*nx+M[a9+k*3+1]*ny+M[a9+k*3+2]*nz>0?1:-1)*H[a3+k];px+=M[a9+k*3]*s;py+=M[a9+k*3+1]*s;pz+=M[a9+k*3+2]*s}if(k!==j){const s=(M[b9+k*3]*nx+M[b9+k*3+1]*ny+M[b9+k*3+2]*nz>0?-1:1)*H[b3+k];qx+=M[b9+k*3]*s;qy+=M[b9+k*3+1]*s;qz+=M[b9+k*3+2]*s}}
   const r=R[ei],wx=px-qx,wy=py-qy,wz=pz-qz,d=Ax*wx+Ay*wy+Az*wz,e=Bx*wx+By*wy+Bz*wz,k=1/(1-r*r),s=clamp((r*e-d)*k,-H[a3+i],H[a3+i]),t=clamp((e-r*d)*k,-H[b3+j],H[b3+j]),c=this._pair(a,b);if(c<0)return;this._nrm(c,nx,ny,nz,mu);this._pt(c,(px+Ax*s+qx+Bx*t)/2,(py+Ay*s+qy+By*t)/2,(pz+Az*s+qz+Bz*t)/2,eb);this.nc++;return}
  const fa=ax<3,X=fa?a:b,Y=fa?b:a,x3=X*3,y3=Y*3,x9=X*9,y9=Y*9,i=ax%3,sg=(fa?ta[i]:-tb[i])<0?-1:1,nx=M[x9+i*3]*sg,ny=M[x9+i*3+1]*sg,nz=M[x9+i*3+2]*sg,u=(i+1)%3,v=(i+2)%3;
  let k=0,kb=-1,ks=0;for(let j=0;j<3;j++){const d=M[y9+j*3]*nx+M[y9+j*3+1]*ny+M[y9+j*3+2]*nz;if(Math.abs(d)>kb){kb=Math.abs(d);k=j;ks=d>0?-1:1}}
  const k1=(k+1)%3,k2=(k+2)%3,cx=P[y3]-P[x3]+M[y9+k*3]*ks*H[y3+k],cy=P[y3+1]-P[x3+1]+M[y9+k*3+1]*ks*H[y3+k],cz=P[y3+2]-P[x3+2]+M[y9+k*3+2]*ks*H[y3+k],hu=H[x3+u],hv=H[x3+v],hn=H[x3+i];let A=Phys.p0,B=Phys.p1,n=4;
  for(let q=0;q<4;q++){const s1=(q===0||q===3?-1:1)*H[y3+k1],s2=(q<2?-1:1)*H[y3+k2],x=cx+M[y9+k1*3]*s1+M[y9+k2*3]*s2,y=cy+M[y9+k1*3+1]*s1+M[y9+k2*3+1]*s2,z=cz+M[y9+k1*3+2]*s1+M[y9+k2*3+2]*s2;A[q*3]=x*M[x9+u*3]+y*M[x9+u*3+1]+z*M[x9+u*3+2];A[q*3+1]=x*M[x9+v*3]+y*M[x9+v*3+1]+z*M[x9+v*3+2];A[q*3+2]=x*nx+y*ny+z*nz-hn}
  for(let e=0;e<4&&n;e++){const w=e>>1,s=e&1?-1:1,h=w?hv:hu;let m=0;for(let q=0;q<n;q++){const r=(q+1)%n,d0=s*A[q*3+w]-h,d1=s*A[r*3+w]-h;if(d0<=0){B[m*3]=A[q*3];B[m*3+1]=A[q*3+1];B[m*3+2]=A[q*3+2];m++}if(d0<0&&d1>0||d0>0&&d1<0){const t=d0/(d0-d1);for(let z=0;z<3;z++)B[m*3+z]=A[q*3+z]+(A[r*3+z]-A[q*3+z])*t;m++}}const T=A;A=B;B=T;n=m}
  if(!n)return;let m=0;for(let q=0;q<n;q++)if(A[q*3+2]<=mar){if(m!==q){A[m*3]=A[q*3];A[m*3+1]=A[q*3+1];A[m*3+2]=A[q*3+2]}m++}n=m;if(!n)return;
  let ids=Phys.id;if(n>4){let d=0;for(let q=1;q<n;q++)if(A[q*3+2]<A[d*3+2])d=q;let f=0,fd=-1;for(let q=0;q<n;q++){const l=(A[q*3]-A[d*3])**2+(A[q*3+1]-A[d*3+1])**2;if(l>fd){fd=l;f=q}}let g=-1,h=-1,gp=1e-7,hp=-1e-7;for(let q=0;q<n;q++){const c=(A[f*3]-A[d*3])*(A[q*3+1]-A[d*3+1])-(A[f*3+1]-A[d*3+1])*(A[q*3]-A[d*3]);if(c>gp){gp=c;g=q}if(c<hp){hp=c;h=q}}n=0;ids[n++]=d;ids[n++]=f;if(g>=0)ids[n++]=g;if(h>=0)ids[n++]=h}else for(let q=0;q<n;q++)ids[q]=q;
  const c=this._pair(a,b);if(c<0)return;const s=fa?1:-1;this._nrm(c,nx*s,ny*s,nz*s,mu);
  for(let q=0;q<n;q++){const o=ids[q]*3,U=A[o],W=A[o+1],S=A[o+2],w=hn+S/2;this._pt(c,P[x3]+M[x9+u*3]*U+M[x9+v*3]*W+nx*w,P[x3+1]+M[x9+u*3+1]*U+M[x9+v*3+1]*W+ny*w,P[x3+2]+M[x9+u*3+2]*U+M[x9+v*3+2]*W+nz*w,S)}this.nc++}
 _find(dt){const n=this.n,on=this.on,P=this.P,V=this.V,H=this.H,B=Phys.bb;
  {const C=this.C,oC=this.oC,K=this.K,oK=this.oK;for(let c=0;c<this.onc;c++)this.ix[oC[c*4]*PN+oC[c*4+1]]=-1;let z=0;for(let c=0;c<this.nc;c++){const o=c*4;oC[o]=C[o];oC[o+1]=C[o+1];oC[o+2]=z;oC[o+3]=C[o+3];this.ix[C[o]*PN+C[o+1]]=c;const N=c*10,Nn=this.CN;for(let p=0;p<C[o+3];p++){const k=(C[o+2]+p)*PST,q=z++*7;oK[q]=K[k];oK[q+1]=K[k+1];oK[q+2]=K[k+2];oK[q+3]=K[k+7];const f1=K[k+8],f2=K[k+9];oK[q+4]=Nn[N+3]*f1+Nn[N+6]*f2;oK[q+5]=Nn[N+4]*f1+Nn[N+7]*f2;oK[q+6]=Nn[N+5]*f1+Nn[N+8]*f2}}this.onc=this.nc}
  this.nc=this.nk=0;for(let i=0;i<n;i++){if(on[i]!==1)continue;const o=i*3,v=i*6,m=i*9,M=this.M,s=Math.abs(V[v])+Math.abs(V[v+1])+Math.abs(V[v+2])+(Math.abs(V[v+3])+Math.abs(V[v+4])+Math.abs(V[v+5]))*1.2,g=Math.min(.24,PMAR+s*dt);B[i*7+6]=g;for(let k=0;k<3;k++){const r=Math.abs(M[m+k])*H[o]+Math.abs(M[m+3+k])*H[o+1]+Math.abs(M[m+6+k])*H[o+2]+g*.5;B[i*7+k]=P[o+k]-r;B[i*7+3+k]=P[o+k]+r}}
  for(let i=0;i<n;i++){if(on[i]!==1)continue;const a=i*7;for(let j=i+1;j<n;j++){if(on[j]!==1)continue;const b=j*7;if(B[a]>B[b+3]||B[b]>B[a+3]||B[a+1]>B[b+4]||B[b+1]>B[a+4]||B[a+2]>B[b+5]||B[b+2]>B[a+5])continue;this._box(i,j,Math.max(B[a+6],B[b+6]))}this._table(i,B[a+6])}
  const C=this.C,K=this.K,oC=this.oC,oK=this.oK,N=this.CN,sc=this.pdt?dt/this.pdt:1;for(let c=0;c<this.nc;c++){const o=c*4,w=this.ix[C[o]*PN+C[o+1]];if(w<0)continue;const q0=oC[w*4+2],qn=oC[w*4+3],z=c*10;let us=0;for(let p=0;p<C[o+3];p++){const k=(C[o+2]+p)*PST;let bd=.03,bi=-1;for(let q=0;q<qn;q++){if(us>>q&1)continue;const e=(q0+q)*7,d=(K[k]-oK[e])**2+(K[k+1]-oK[e+1])**2+(K[k+2]-oK[e+2])**2;if(d<bd){bd=d;bi=q}}if(bi<0)continue;us|=1<<bi;const e=(q0+bi)*7;K[k+7]=oK[e+3]*sc;K[k+8]=(oK[e+4]*N[z+3]+oK[e+5]*N[z+4]+oK[e+6]*N[z+5])*sc;K[k+9]=(oK[e+4]*N[z+6]+oK[e+5]*N[z+7]+oK[e+6]*N[z+8])*sc}}}
 _prep(){const C=this.C,K=this.K,N=this.CN,I=this.I,V=this.V,im=this.im;for(let c=0;c<this.nc;c++){const o=c*4,a=C[o],b=C[o+1],z=c*10,a9=a*9,b9=b*9,a6=a*6,b6=b*6,ma=im[a],mb=im[b];
   for(let p=0;p<C[o+3];p++){const k=(C[o+2]+p)*PST,ax=K[k],ay=K[k+1],az=K[k+2],bx=K[k+3],by=K[k+4],bz=K[k+5];for(let d=0;d<3;d++){const nx=N[z+d*3],ny=N[z+d*3+1],nz=N[z+d*3+2],e=k+15+d*12,x=ay*nz-az*ny,y=az*nx-ax*nz,w=ax*ny-ay*nx,X=by*nz-bz*ny,Y=bz*nx-bx*nz,W=bx*ny-by*nx;K[e]=x;K[e+1]=y;K[e+2]=w;const i0=K[e+3]=I[a9]*x+I[a9+1]*y+I[a9+2]*w,i1=K[e+4]=I[a9+3]*x+I[a9+4]*y+I[a9+5]*w,i2=K[e+5]=I[a9+6]*x+I[a9+7]*y+I[a9+8]*w;K[e+6]=X;K[e+7]=Y;K[e+8]=W;const j0=K[e+9]=I[b9]*X+I[b9+1]*Y+I[b9+2]*W,j1=K[e+10]=I[b9+3]*X+I[b9+4]*Y+I[b9+5]*W,j2=K[e+11]=I[b9+6]*X+I[b9+7]*Y+I[b9+8]*W;
     K[k+10+d]=1/(ma+mb+x*i0+y*i1+w*i2+X*j0+Y*j1+W*j2);if(!d)K[k+13]=nx*(V[b6]-V[a6])+ny*(V[b6+1]-V[a6+1])+nz*(V[b6+2]-V[a6+2])+X*V[b6+3]+Y*V[b6+4]+W*V[b6+5]-x*V[a6+3]-y*V[a6+4]-w*V[a6+5]}K[k+14]=0}}}
 _app(a6,b6,ma,mb,k,d,z,j){const V=this.V,K=this.K,N=this.CN,e=k+15+d*12,nx=N[z+d*3]*j,ny=N[z+d*3+1]*j,nz=N[z+d*3+2]*j;V[a6]-=nx*ma;V[a6+1]-=ny*ma;V[a6+2]-=nz*ma;V[a6+3]-=K[e+3]*j;V[a6+4]-=K[e+4]*j;V[a6+5]-=K[e+5]*j;V[b6]+=nx*mb;V[b6+1]+=ny*mb;V[b6+2]+=nz*mb;V[b6+3]+=K[e+9]*j;V[b6+4]+=K[e+10]*j;V[b6+5]+=K[e+11]*j}
 _warm(){const C=this.C,K=this.K,im=this.im;for(let c=0;c<this.nc;c++){const o=c*4,a=C[o],b=C[o+1];for(let p=0;p<C[o+3];p++){const k=(C[o+2]+p)*PST;if(K[k+7])this._app(a*6,b*6,im[a],im[b],k,0,c*10,K[k+7]);if(K[k+8])this._app(a*6,b*6,im[a],im[b],k,1,c*10,K[k+8]);if(K[k+9])this._app(a*6,b*6,im[a],im[b],k,2,c*10,K[k+9])}}}
 _solve(h,bias){const C=this.C,K=this.K,N=this.CN,V=this.V,D=this.D,im=this.im,ih=1/h,w=2*PI*Math.min(this.hz,.25/h),z=10,a1=2*z+h*w,a2=h*w*a1,a3=1/(1+a2),br=bias?w/a1:0,ms=bias?a2*a3:1,is=bias?a3:0;
  for(let c=0;c<this.nc;c++){const o=c*4,a=C[o],b=C[o+1],a6=a*6,b6=b*6,ma=im[a],mb=im[b],q=c*10,nx=N[q],ny=N[q+1],nz=N[q+2],sx=N[q+3],sy=N[q+4],sz=N[q+5],ux=N[q+6],uy=N[q+7],uz=N[q+8],mu=N[q+9];
   let ax=V[a6],ay=V[a6+1],az=V[a6+2],ap=V[a6+3],aq=V[a6+4],ar=V[a6+5],bx=V[b6],by=V[b6+1],bz=V[b6+2],bp=V[b6+3],bq=V[b6+4],bz2=V[b6+5];const dn=nx*(D[b6]-D[a6])+ny*(D[b6+1]-D[a6+1])+nz*(D[b6+2]-D[a6+2]);
   for(let p=0,k=C[o+2]*PST;p<C[o+3];p++,k+=PST){
    let e=k+15;const s=K[k+6]+dn+K[e+6]*D[b6+3]+K[e+7]*D[b6+4]+K[e+8]*D[b6+5]-K[e]*D[a6+3]-K[e+1]*D[a6+4]-K[e+2]*D[a6+5];let bi=0,m=1,i=0;if(s>0)bi=s*ih;else if(bias){bi=Math.max(br*Math.min(s+PSL,0),-3.2);m=ms;i=is}
    let v=nx*(bx-ax)+ny*(by-ay)+nz*(bz-az)+K[e+6]*bp+K[e+7]*bq+K[e+8]*bz2-K[e]*ap-K[e+1]*aq-K[e+2]*ar,o0=K[k+7],j=-K[k+10]*m*(v+bi)-i*o0,o1=Math.max(o0+j,0);j=o1-o0;K[k+7]=o1;if(o1>K[k+14])K[k+14]=o1;
    if(j){const x=nx*j,y=ny*j,t=nz*j;ax-=x*ma;ay-=y*ma;az-=t*ma;ap-=K[e+3]*j;aq-=K[e+4]*j;ar-=K[e+5]*j;bx+=x*mb;by+=y*mb;bz+=t*mb;bp+=K[e+9]*j;bq+=K[e+10]*j;bz2+=K[e+11]*j}
    if(o1>0||K[k+8]||K[k+9]){// 磨住：两个方向一起算，最多只有压力的 mu 倍
     e=k+27;const v1=sx*(bx-ax)+sy*(by-ay)+sz*(bz-az)+K[e+6]*bp+K[e+7]*bq+K[e+8]*bz2-K[e]*ap-K[e+1]*aq-K[e+2]*ar,g=k+39,v2=ux*(bx-ax)+uy*(by-ay)+uz*(bz-az)+K[g+6]*bp+K[g+7]*bq+K[g+8]*bz2-K[g]*ap-K[g+1]*aq-K[g+2]*ar;let f1=K[k+8]-K[k+11]*v1,f2=K[k+9]-K[k+12]*v2;const L=mu*o1,l=f1*f1+f2*f2;if(l>L*L){const r=L/Math.sqrt(l);f1*=r;f2*=r}const j1=f1-K[k+8],j2=f2-K[k+9];K[k+8]=f1;K[k+9]=f2;const x=sx*j1+ux*j2,y=sy*j1+uy*j2,t=sz*j1+uz*j2;
     ax-=x*ma;ay-=y*ma;az-=t*ma;ap-=K[e+3]*j1+K[g+3]*j2;aq-=K[e+4]*j1+K[g+4]*j2;ar-=K[e+5]*j1+K[g+5]*j2;bx+=x*mb;by+=y*mb;bz+=t*mb;bp+=K[e+9]*j1+K[g+9]*j2;bq+=K[e+10]*j1+K[g+10]*j2;bz2+=K[e+11]*j1+K[g+11]*j2}}
   if(ma){V[a6]=ax;V[a6+1]=ay;V[a6+2]=az;V[a6+3]=ap;V[a6+4]=aq;V[a6+5]=ar}V[b6]=bx;V[b6+1]=by;V[b6+2]=bz;V[b6+3]=bp;V[b6+4]=bq;V[b6+5]=bz2}}
 _hand(h){const f=this.f,b=f.b;if(b<0||this.on[b]!==1)return;const V=this.V,M=this.M,I=this.I,D=this.D,P=this.P,b6=b*6,m=b*9,o=b*3,l=f.l,w=2*PI*f.hz,a1=2*f.z+h*w,a2=h*w*a1,a3=1/(1+a2),br=w/a1,ms=a2*a3;let rx=M[m]*l[0]+M[m+3]*l[1]+M[m+6]*l[2],ry=M[m+1]*l[0]+M[m+4]*l[1]+M[m+7]*l[2],rz=M[m+2]*l[0]+M[m+5]*l[1]+M[m+8]*l[2];{const p=D[b6+3],q=D[b6+4],r=D[b6+5],x=q*rz-r*ry,y=r*rx-p*rz,z=p*ry-q*rx;rx+=x;ry+=y;rz+=z}
  const F=[f.mx,f.my,f.mx],im=this.im[b],W=this.g*h/im;for(let k=0;k<3;k++){const ex=k===0?1:0,ey=k===1?1:0,ez=k===2?1:0,cx=ry*ez-rz*ey,cy=rz*ex-rx*ez,cz=rx*ey-ry*ex,ix=I[m]*cx+I[m+1]*cy+I[m+2]*cz,iy=I[m+3]*cx+I[m+4]*cy+I[m+5]*cz,iz=I[m+6]*cx+I[m+7]*cy+I[m+8]*cz,K=1/(im+cx*ix+cy*iy+cz*iz),c=P[o+k]+D[b6+k]+(k===0?rx:k===1?ry:rz)-f.t[k],v=V[b6+k]+cx*V[b6+3]+cy*V[b6+4]+cz*V[b6+5];let j=-K*ms*(v+br*c)-a3*f.a[k];const n=clamp(f.a[k]+j,-F[k]*W,F[k]*W);j=n-f.a[k];f.a[k]=n;V[b6+k]+=j*im;V[b6+3]+=ix*j;V[b6+4]+=iy*j;V[b6+5]+=iz*j}
  if(f.ak){const ux=M[m+3],uz=M[m+5],k=f.ak*h;V[b6+3]+=(uz*42-V[b6+3])*k;V[b6+5]+=(-ux*42-V[b6+5])*k}}
 step(dt,sub=4){const n=this.n,on=this.on,V=this.V,D=this.D,P=this.P,Q=this.Q,im=this.im,h=dt/sub;this.ev.length=0;this._find(dt);for(const i of[PS,PB,PG]){const e=i===PS&&this.fix?0:1;V[i*6]=this.gv[0]*e;V[i*6+1]=this.gv[1];V[i*6+2]=this.gv[2]*e;V[i*6+3]=V[i*6+4]=V[i*6+5]=0;im[i]=0}this._prep();D.fill(0);const f=this.f;if(f.b>=0&&this.pdt)for(let k=0;k<3;k++)f.a[k]*=dt/this.pdt;
  const ld=1-.015*h,ad=1-.09*h;
  for(let s=0;s<sub;s++){for(let i=0;i<n;i++)if(on[i]===1){const v=i*6;V[v+1]-=i===f.b?this.g*h*(1-f.up):this.g*h;V[v]*=ld;V[v+1]*=ld;V[v+2]*=ld;V[v+3]*=ad;V[v+4]*=ad;V[v+5]*=ad}
   this._warm();if(f.b>=0&&on[f.b]===1){const a=f.a.slice();f.a=[0,0,0];const b=f.b*6,m=f.b*9,M=this.M,I=this.I,l=f.l,rx=M[m]*l[0]+M[m+3]*l[1]+M[m+6]*l[2],ry=M[m+1]*l[0]+M[m+4]*l[1]+M[m+7]*l[2],rz=M[m+2]*l[0]+M[m+5]*l[1]+M[m+8]*l[2],tx=ry*a[2]-rz*a[1],ty=rz*a[0]-rx*a[2],tz=rx*a[1]-ry*a[0],q=im[f.b];V[b]+=a[0]*q;V[b+1]+=a[1]*q;V[b+2]+=a[2]*q;V[b+3]+=I[m]*tx+I[m+1]*ty+I[m+2]*tz;V[b+4]+=I[m+3]*tx+I[m+4]*ty+I[m+5]*tz;V[b+5]+=I[m+6]*tx+I[m+7]*ty+I[m+8]*tz;f.a=a}
   this._hand(h);this._solve(h,true);
   for(let i=0;i<=PG;i++){if(i>=n&&i<PS)continue;if(on[i]!==1)continue;const v=i*6;D[v]+=V[v]*h;D[v+1]+=V[v+1]*h;D[v+2]+=V[v+2]*h;D[v+3]+=V[v+3]*h;D[v+4]+=V[v+4]*h;D[v+5]+=V[v+5]*h;const q=i*4,x=V[v+3]*h*.5,y=V[v+4]*h*.5,z=V[v+5]*h*.5,a=Q[q],b=Q[q+1],c=Q[q+2],w=Q[q+3];let A=a+x*w+y*c-z*b,B=b+y*w+z*a-x*c,E=c+z*w+x*b-y*a,W=w-x*a-y*b-z*c;const L=1/Math.sqrt(A*A+B*B+E*E+W*W);Q[q]=A*L;Q[q+1]=B*L;Q[q+2]=E*L;Q[q+3]=W*L}
   this._solve(h,false)}
  const C=this.C,K=this.K,N=this.CN,ldd=this.ld;ldd.fill(0);for(let c=0;c<this.nc;c++){const o=c*4,a=C[o],b=C[o+1],q=c*10;let mv=0,mk=-1,sm=0;for(let p=0;p<C[o+3];p++){const k=(C[o+2]+p)*PST;sm+=K[k+7];if(K[k+14]<=0)continue;const v0=-K[k+13];if(v0>mv){mv=v0;mk=k}if(v0>1.1&&this.rest>0){const e=k+15,a6=a*6,b6=b*6,v=N[q]*(V[b6]-V[a6])+N[q+1]*(V[b6+1]-V[a6+1])+N[q+2]*(V[b6+2]-V[a6+2])+K[e+6]*V[b6+3]+K[e+7]*V[b6+4]+K[e+8]*V[b6+5]-K[e]*V[a6+3]-K[e+1]*V[a6+4]-K[e+2]*V[a6+5],o0=K[k+7],o1=Math.max(o0-K[k+10]*(v-this.rest*v0),0);K[k+7]=o1;if(o1!==o0)this._app(a6,b6,im[a],im[b],k,0,q,o1-o0)}}
   if(mv>.35)this.ev.push([a,b,mv,K[mk]+P[a*3],K[mk+1]+P[a*3+1],K[mk+2]+P[a*3+2]]);
   const F=sm/h/this.g,y=N[q+1];if(a<PS&&Math.abs(y)>.5){if(y>0)ldd[a]+=F;else ldd[b]+=F}}
  if(this.fix)D[PG*6]=D[PG*6+2]=0;
  let mx=0;for(let i=0;i<=PG;i++){if(i>=n&&i<PS)continue;if(on[i]!==1)continue;const o=i*3,v=i*6;P[o]+=D[v];P[o+1]+=D[v+1];P[o+2]+=D[v+2];this._rot(i);if(i<PS){const s=Math.abs(V[v])+Math.abs(V[v+1])+Math.abs(V[v+2])+Math.abs(V[v+3])+Math.abs(V[v+4])+Math.abs(V[v+5]);if(s>mx)mx=s;this.lt[i]+=(ldd[i]-this.lt[i])*Math.min(1,dt*9)}}this._base();
  this.mxv=mx;this.still=mx<.05&&f.b<0&&!this.gv[0]&&!this.gv[1]&&!this.gv[2]?this.still+dt:0;this.pdt=dt;this.t+=dt}
 shift(x,y,z,all=true){const P=this.P,g=PG*3,t=this.f.t;for(let i=0;i<this.n;i++){P[i*3]+=x;P[i*3+1]+=y;P[i*3+2]+=z}if(all){P[g]+=x;P[g+1]+=y;P[g+2]+=z;this._base()}t[0]+=x;t[1]+=y;t[2]+=z}
 snap(){return{P:this.P.slice(),Q:this.Q.slice(),V:this.V.slice(),on:this.on.slice(),H:this.H.slice(),im:this.im.slice(),il:this.il.slice(),n:this.n}}
 load(s){this.P.set(s.P);this.Q.set(s.Q);this.V.set(s.V);this.on.set(s.on);this.H.set(s.H);this.im.set(s.im);this.il.set(s.il);this.n=s.n;for(let i=0;i<this.n;i++)this._rot(i);this._rot(PG);this.eg.fill(0);this._base();for(let c=0;c<this.onc;c++)this.ix[this.oC[c*4]*PN+this.oC[c*4+1]]=-1;this.onc=this.nc=this.nk=0;this.still=0;this.f.b=-1;this.pdt=0}}
Object.assign(Phys,{R:new Float64Array(9),Z:new Float64Array(9),ta:new Float64Array(3),tb:new Float64Array(3),p0:new Float64Array(48),p1:new Float64Array(48),id:new Int32Array(8),bb:new Float64Array(PN*7)});
const BL=1.5,BH=.3,BW=.5,GAP=.012,NB=36,HT=1/120;   // HT：物理永远一步 1/120 秒，跟屏幕快慢没有关系
class Tower{
 constructor(w){this.w=w;this.lay=new Int8Array(NB).fill(-1);this.slot=new Int8Array(NB);this.y0=new Float64Array(NB);this.h={b:-1,d:0,s:0,p:[0,0,0],ax:[1,0],D:0,S:0}}
 build(rnd=Math.random,o={}){const w=this.w;w.clear();const tk=o.tk??.015;let y=0,i=0;for(let L=0;L<NB/3;L++){const d=L&1,hs=[0,1,2].map(()=>BH*(1-tk*rnd())),top=Math.max(...hs);for(let k=0;k<3;k++){const q=(k-1)*(1+GAP),j=()=>(rnd()-.5)*(o.jit??.024),a=(d?PI/2:0)+(rnd()-.5)*(o.yaw??.034),x=d?q+j()*.4:j(),z=d?j():q+j()*.4;this.lay[i]=L;this.slot[i]=k;w.set(i++,[x,y+hs[k]+.0005,z],[0,Math.sin(a/2),0,Math.cos(a/2)],[BL,hs[k],BW])}y+=top*2+.0008}this.top=NB/3-1;this.cnt=3;this.mark()}
 legal(i){return this.lay[i]>=0&&this.lay[i]<(this.cnt===3?this.top:this.top-1)}
 mark(){for(let i=0;i<NB;i++)this.y0[i]=this.w.P[i*3+1]}
 fallen(b=-1){const w=this.w;for(let i=0;i<NB;i++)if(i!==b&&w.on[i]===1&&(w.P[i*3+1]<this.y0[i]-.36||Math.abs(w.M[i*9+4])<.8))return i;return-1}
 tight(i){const w=this.w,L=this.lay[i];let a=0;for(let k=0;k<NB;k++)if(this.lay[k]===L&&w.on[k]===1)a+=w.lt[k];return a<.05?0:clamp(w.lt[i]/a/.5)}
 lean(){const w=this.w,h=this.h.b,c=L=>{let x=0,z=0,y=0,n=0;for(let i=0;i<NB;i++)if(w.on[i]===1&&i!==h&&this.lay[i]===L){const m=i*9+6,o=(this.slot[i]-1)*(1+GAP);x+=w.P[i*3]-w.M[m]*o;z+=w.P[i*3+2]-w.M[m+2]*o;y+=w.P[i*3+1];n++}return n?[x/n,y/n,z/n,n]:null};let a=null,b=null,t=null;for(let L=0;L<this.top&&!a;L++)a=c(L);b=c(this.top);t=c(this.top-1);if(!a||!(b||t))return 0;const nb=b?b[3]:0,nt=t?t[3]:0,q=k=>((b?b[k]*nb:0)+(t?t[k]*nt:0))/(nb+nt);return Math.atan2(Math.hypot(q(0)-a[0],q(2)-a[2]),Math.max(1,q(1)))*180/PI}
 off(){const w=this.w,g=PG*3;let L=99,x=0,z=0,n=0;for(let i=0;i<NB;i++)if(w.on[i]===1&&this.lay[i]>=0&&i!==this.h.b)L=Math.min(L,this.lay[i]);for(let i=0;i<NB;i++)if(w.on[i]===1&&this.lay[i]===L&&i!==this.h.b){const m=i*9+6,o=(this.slot[i]-1)*(1+GAP);x+=w.P[i*3]-w.M[m]*o;z+=w.P[i*3+2]-w.M[m+2]*o;n++}return n?[x/n-w.P[g],z/n-w.P[g+2]]:[0,0]}
 shift(x,y,z,all){const h=this.h.p;this.w.shift(x,y,z,all);h[0]+=x;h[1]+=y;h[2]+=z;for(let i=0;i<NB;i++)this.y0[i]+=y}
 rest(dt,ctr=false){const w=this.w,P=w.P,g=PG*3,x=P[g],y=P[g+1],z=P[g+2],mv=w.gv[0]||w.gv[1]||w.gv[2];let ok=!mv;
  if(x||y||z){const k=Math.exp(-9*dt),r=Math.hypot(x,z)*k,s=r>Tower.SHK?k*Tower.SHK/r:k;let X=x*s,Y=clamp(y*Math.exp(-14*dt),-.02,.10),Z=z*s;if(!mv&&Math.abs(X)+Math.abs(Y)+Math.abs(Z)<4e-4)X=Y=Z=0;else ok=false;this.shift(X-x,Y-y,Z-z);P[g]=X;P[g+1]=Y;P[g+2]=Z;w._base()}
  if(!ctr)return ok;if(!mv){const o=this.off(),k=1-Math.exp(-4*dt);if(Math.hypot(o[0],o[1])>.012){this.shift(-o[0]*k,0,-o[1]*k,false);ok=false}}
  const e=[-9,-9,-9,-9],M=w.M,H=w.H;for(let i=0;i<NB;i++){const q=i*3,m=i*9;if(w.on[i]!==1||i===this.h.b||P[q+1]-P[g+1]>.45)continue;for(const c of[0,2]){const r=Math.abs(M[m+c])*H[q]+Math.abs(M[m+3+c])*H[q+1]+Math.abs(M[m+6+c])*H[q+2],v=P[q+c]-P[g+c];e[c]=Math.max(e[c],v+r);e[c+1]=Math.max(e[c+1],r-v)}}
  const L=PW-.02,f=(a,b)=>a>L&&b>L?(b-a)/2:a>L?L-a:b>L?b-L:0,sx=f(e[0],e[1]),sz=f(e[2],e[3]);if(sx||sz)this.shift(sx,0,sz,false);return ok}
 tip(dx,dz,a){const w=this.w,P=w.P,V=w.V,g=PG*3;let x=0,z=0,n=0;for(let i=0;i<NB;i++){const h=P[i*3+1]-P[g+1];if(w.on[i]===1&&h>.1&&h<.5){x+=P[i*3];z+=P[i*3+2];n++}}if(n){x/=n;z/=n}else{x=P[g];z=P[g+2]}x+=dx*BL;z+=dz*BL;
  for(let i=0;i<NB;i++){const q=i*3,v=i*6,h=P[q+1]-P[g+1];if(w.on[i]!==1||h<.1)continue;V[v]+=dx*h*a;V[v+1]-=((P[q]-x)*dx+(P[q+2]-z)*dz)*a;V[v+2]+=dz*h*a;V[v+3]+=dz*a;V[v+5]-=dx*a}}
 way(){const w=this.w,P=w.P,g=PG*3;let t=0,b=[0,0,0],u=[0,0,0];for(let i=0;i<NB;i++)if(w.on[i]===1)t=Math.max(t,P[i*3+1]-P[g+1]);for(let i=0;i<NB;i++){const h=P[i*3+1]-P[g+1];if(w.on[i]!==1||h<.1)continue;const c=h<t*.25?b:h>t*.7?u:null;if(c){c[0]+=P[i*3];c[1]+=P[i*3+2];c[2]++}}if(!b[2]||!u[2])return null;const x=u[0]/u[2]-b[0]/b[2],z=u[1]/u[2]-b[1]/b[2],l=Math.hypot(x,z);return l<.06?null:[x/l,z/l]}
 margin(){const w=this.w,C=w.C,K=w.K,N=w.CN;let best=9;const cx=Tower.a,cz=Tower.b,cn=Tower.c;cx.fill(0);cz.fill(0);cn.fill(0);for(let i=0;i<NB;i++)if(w.on[i]===1&&this.lay[i]>=0){const L=this.lay[i],q=i===this.h.b?1-w.f.up:1;/* 手上那一块，手托着多少就少算多少 */cx[L]+=w.P[i*3]*q;cz[L]+=w.P[i*3+2]*q;cn[L]+=q}
  const pt=Tower.p;for(const l of pt)l.length=0;for(let c=0;c<w.nc;c++){const a=C[c*4],b=C[c*4+1];if(a>=PS||Math.abs(N[c*10+1])<.7)continue;const la=this.lay[a],lb=this.lay[b];if(la<0||lb<0||Math.abs(la-lb)!==1)continue;const L=Math.min(la,lb);for(let p=0;p<C[c*4+3];p++){const k=(C[c*4+2]+p)*PST;if(K[k+7]>1e-5)pt[L].push([K[k]+w.P[a*3],K[k+2]+w.P[a*3+2]])}}
  let sx=0,sz=0,sn=0;for(let L=this.top;L>0;L--){sx+=cx[L];sz+=cz[L];sn+=cn[L];const q=pt[L-1];if(!sn||q.length<3)continue;const X=sx/sn,Z=sz/sn;let m=9;for(let k=0;k<16;k++){const a=k/16*TAU,ux=Tower.u[k][0],uz=Tower.u[k][1];let h=-9;for(const e of q)h=Math.max(h,(e[0]-X)*ux+(e[1]-Z)*uz);m=Math.min(m,h)}best=Math.min(best,m)}return best}
 grab(b,p){const w=this.w,h=this.h,f=w.f,m=b*9,M=w.M,o=b*3,r=[p[0]-w.P[o],p[1]-w.P[o+1],p[2]-w.P[o+2]];for(let k=0;k<3;k++){f.l[k]=clamp(r[0]*M[m+k*3]+r[1]*M[m+k*3+1]+r[2]*M[m+k*3+2],-w.H[o+k],w.H[o+k])*(k?.6:1);f.a[k]=0}const l=Math.hypot(M[m],M[m+2])||1;h.ax=[M[m]/l,M[m+2]/l];for(let k=0;k<3;k++)h.p[k]=w.P[o+k]+M[m+k]*f.l[0]+M[m+3+k]*f.l[1]+M[m+6+k]*f.l[2];h.b=b;h.d=h.s=h.D=h.S=0;f.b=b;f.t=h.p.slice();f.ak=.5;f.up=0;w.still=0}
 out(){const h=this.h,w=this.w,o=h.b*3,m=h.b*9,l=w.f.l,M=w.M;return(w.P[o]+M[m]*l[0]+M[m+3]*l[1]+M[m+6]*l[2]-h.p[0])*h.ax[0]+(w.P[o+2]+M[m+2]*l[0]+M[m+5]*l[1]+M[m+8]*l[2]-h.p[2])*h.ax[1]}
 hand(dt){const h=this.h,f=this.w.f;if(h.b<0)return 0;const c=this.out(),v=Tower.V*dt;f.up=clamp((Math.abs(c)-.7)/.7);h.d+=clamp(clamp(h.D,c-Tower.LD,c+Tower.LD)-h.d,-v,v);h.s+=clamp(clamp(h.S,-.3,.3)-h.s,-v*.4,v*.4);f.t[0]=h.p[0]+h.ax[0]*h.d-h.ax[1]*h.s;f.t[1]=h.p[1];f.t[2]=h.p[2]+h.ax[1]*h.d+h.ax[0]*h.s;return c}
 drop(){this.h.b=-1;this.w.f.b=-1;this.w.still=0}
 take(b){this.drop();this.w.on[b]=2;this.lay[b]=-1;this.w.V.fill(0,b*6,b*6+6);this.mark()}
 seat(){let T=this.top,n=this.cnt;if(n===3){T++;n=0}const w=this.w,k=[1,0,2][n],B=[];for(let i=0;i<NB;i++)if(this.lay[i]===T-1&&w.on[i]===1)B.push(i);let x=0,z=0,y=-9,dx=0,dz=0;const r=B[0]*9;for(const i of B){x+=w.P[i*3]/B.length;z+=w.P[i*3+2]/B.length;const e=i*9,M=w.M,g=M[e]*M[r]+M[e+2]*M[r+2]<0?-1:1;dx+=M[e]*g;dz+=M[e+2]*g;y=Math.max(y,w.P[i*3+1]+Math.abs(M[e+1])*w.H[i*3]+Math.abs(M[e+4])*w.H[i*3+1]+Math.abs(M[e+7])*w.H[i*3+2])}const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  if(n){let j=-1;for(let i=0;i<NB;i++)if(this.lay[i]===T&&this.slot[i]===1)j=i;if(j>=0){x=w.P[j*3];z=w.P[j*3+2];const M=w.M,e=j*9;const q=Math.hypot(M[e],M[e+2])||1;let ax=-M[e+2]/q,az=M[e]/q;if(ax*dx+az*dz<0){ax=-ax;az=-az}dx=ax;dz=az}}
  const a=Math.atan2(-dz,dx)+PI/2,o=(k-1)*(1+GAP);return{L:T,k,x:x+dx*o,y,z:z+dz*o,a}}
 put(b,s,up=.03,v=2.4){const w=this.w,h=w.H[b*3+1];w.set(b,[s.x,s.y+h+up,s.z],[0,Math.sin(s.a/2),0,Math.cos(s.a/2)],[BL,h,BW]);w.V[b*6+1]=-v;this.lay[b]=s.L;this.slot[b]=s.k;if(s.L>this.top){this.top=s.L;this.cnt=1}else this.cnt++;this.mark();this.y0[b]-=.1}
 save(){const w=this.w,r=(v,k)=>Math.round(v*k)/k;return{t:this.top,c:this.cnt,b:Array.from({length:NB},(_,i)=>[this.lay[i],this.slot[i],r(w.H[i*3+1],1e5),...[0,1,2].map(k=>r(w.P[i*3+k]-w.P[PG*3+k],1e4)),...[0,1,2,3].map(k=>r(w.Q[i*4+k],1e5))])}}
 load(s){const w=this.w;w.clear();s.b.forEach((a,i)=>{this.lay[i]=a[0];this.slot[i]=a[1];const l=Math.hypot(a[6],a[7],a[8],a[9])||1;w.set(i,[a[3],a[4],a[5]],[a[6]/l,a[7]/l,a[8]/l,a[9]/l],[BL,a[2],BW])});this.top=s.t;this.cnt=s.c;
  const o=this.off(),M=w.M,H=w.H;let y=9;for(let i=0;i<NB;i++){const m=i*9,q=i*3;y=Math.min(y,w.P[q+1]-Math.abs(M[m+1])*H[q]-Math.abs(M[m+4])*H[q+1]-Math.abs(M[m+7])*H[q+2])}const far=Math.hypot(o[0],o[1])>.1,up=y>.006||y<-.02;if(far||up)this.shift(far?-o[0]:0,up?-y:0,far?-o[1]:0,false);this.mark()}
 static ok(s){if(!s||typeof s!=='object'||!Array.isArray(s.b)||s.b.length!==NB||!Number.isInteger(s.t)||s.t<11||s.t>30||!(s.c>=1&&s.c<=3))return false;const n={};for(const a of s.b){if(!Array.isArray(a)||a.length!==10||a.some(v=>typeof v!=='number'||!isFinite(v)))return false;if(!(a[0]>=0&&a[0]<=s.t)||!(a[1]>=0&&a[1]<3)||a[2]<.28||a[2]>.31||Math.abs(a[3])>4||Math.abs(a[5])>4||a[4]<.2||a[4]>20||Math.abs(Math.hypot(a[6],a[7],a[8],a[9])-1)>.02)return false;const k=a[0]*3+a[1];if(n[k])return false;n[k]=1}return true}}
Tower.V=4.6;Tower.LD=.62;Tower.SHK=.30;Tower.a=new Float64Array(40);Tower.b=new Float64Array(40);Tower.c=new Float64Array(40);Tower.p=Array.from({length:40},()=>[]);Tower.u=Array.from({length:16},(_,k)=>[Math.cos(k/16*TAU),Math.sin(k/16*TAU)]);
const FREE=2.62;   // 抽出这么长，就算整块出来了
const quakeV=(k,t,o)=>{if(t<0||t>.62){o[0]=o[1]=o[2]=0;return false}const A=quakeV.A*(1+.55*(Math.min(k,8)-1))*Math.exp(-t*4.2)*(1-t/.62),a=k*2.4,W=quakeV.W;o[0]=A*Math.cos(a)*Math.sin(t*W);o[2]=A*Math.sin(a)*Math.sin(t*W);o[1]=A*.10*Math.cos(t*W*1.7);return true};quakeV.A=11;quakeV.W=13;
const UNP=`vec3 nrm(vec2 hi,vec2 lo){vec2 h=floor(hi*127.+.5),l=floor(lo*255.+.5);l-=step(127.5,l)*256.;vec2 e=(h*256.+l)/32512.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);return normalize(n);}
vec2 mt(float v){float k=floor(v*255.+.5),m=floor(k/32.);return vec2(m,(k-m*32.-16.)/15.);}`;
const AW=2048,AH=1536,FZI=HEAD+`in vec2 u;out vec4 o;uniform sampler2D uA,uB;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 S=vec2(${AW}.,${AH}.),P=gl_FragCoord.xy,q=P/S;float lo=step(824.,P.y),rk=824./3072.;vec2 n=vec2(textureLod(uA,vec2(q.x,q.y*.5+lo*rk),0.).r,textureLod(uA,vec2(q.x,q.y*.5+mix(rk,.5,lo)),0.).r)*255.;n=(n-128.)/127.;float p=textureLod(uB,vec2(q.x,q.y*.5),0.).r,a=textureLod(uB,vec2(q.x,q.y*.5+.5),0.).r;
 bool top=P.x<1536.&&P.y<512.;float d=top?12.0:9.0,r=top?4.5:3.6,ry=d*.8660254,h=top?.0075:.0060;bool num=P.x>1024.&&P.y>1120.;
 vec2 c0=top?vec2(768.,256.):vec2(floor(P.x/512.)*512.+256.,157.7+(P.x>1536.&&P.y<820.?(P.y<512.?0.:512.):P.y<820.?512.:P.y<1128.?820.:1128.));if(P.y>512.&&P.y<820.&&P.x<1536.)c0.x=768.;
 if(!num&&p<.16){vec2 L=P-c0;float best=-1.,k=floor(L.y/ry);for(float j=-1.;j<=1.;j++){float R=k+j,of=mod(R,2.)*.5,i=floor(L.x/d-of+.5);for(float x=-1.;x<=1.;x++){vec2 c=vec2(i+x+of,R+.5)*vec2(d,ry)+c0;c+=(vec2(h2(c),h2(c+7.))-.5)*d*.09;vec2 e=(P-c)/r;float l=dot(e,e);if(l<1.&&textureLod(uB,vec2(c.x/S.x,c.y/S.y*.5),0.).r<.095){float z=sqrt(1.-l);if(z>best){best=z;vec2 g=e/max(z,.35)*h/(r/512.);g*=.80+.4*h2(c+3.);n+=vec2(g.x,-g.y)/sqrt(1.+dot(g,g));}}}}
  if(best>=0.){p=max(p,.10+.46*best);a=min(1.,a+.10*best);}else a*=.72;}
 if(!num){vec2 e=(top?vec2(1.404,.404):P.y<820.&&P.x<1536.?vec2(1.392,.221):vec2(.394,.221))-abs(P-c0)/512.;float I=min(min(e.x,e.y),length(max(e,0.))-(top?.060:.046)),k=smoothstep(.0016,-.0006,I);n*=1.-k;p=mix(p,1.,k);a=mix(a,1.,k);}
 float l=length(n);if(l>.985)n*=.985/l;o=vec4(n*.498+.502,p,a);}`;
const VBR=HEAD+ROT+UNP+`in vec3 aP;in vec2 aN;in vec4 aC;in vec4 aD,aE,aF;uniform mat4 uVP,uSM;uniform vec3 uMn,uMx;out vec3 vL,vM,vW,vN,vS;out vec2 vC;flat out vec4 vF,vQ;flat out float vT;
void main(){vec3 p=mix(uMn,uMx,aP),n=nrm(aN,aC.zw);vL=p;p.y*=aD.w/.3;vM=n;vQ=aE;vec3 w=aD.xyz+rot(aE,p);vW=w;vN=rot(aE,n);vF=aF;vec2 m=mt(aC.y);vT=m.x;vC=vec2(aC.x,m.y);vec4 s=uSM*vec4(w,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(w,1.);}`;
const VBS=HEAD+ROT+`in vec3 aP;in vec4 aD,aE;uniform mat4 uVP;uniform vec3 uMn,uMx;void main(){vec3 p=mix(uMn,uMx,aP);p.y*=aD.w/.3;gl_Position=uVP*vec4(aD.xyz+rot(aE,p),1.);}`;
const VBN=HEAD+ROT+UNP+`in vec3 aP;in vec2 aN;in vec4 aC;in vec4 aD,aE;uniform mat4 uVP;uniform vec3 uMn,uMx;out vec3 vN;void main(){vec3 p=mix(uMn,uMx,aP);p.y*=aD.w/.3;vN=rot(aE,nrm(aN,aC.zw));gl_Position=uVP*vec4(aD.xyz+rot(aE,p),1.);}`;
const FNR=HEAD+`in vec3 vN;out vec4 o;void main(){o=vec4(normalize(vN)*.5+.5,1.);}`,VTN=HEAD+`in vec3 aP;uniform mat4 uVP;out vec3 vN;void main(){vN=vec3(0.,1.,0.);gl_Position=uVP*vec4(aP,1.);}`;
const FAO=HEAD+`in vec2 u;out vec4 o;uniform highp sampler2D uDp,uNm;uniform mat4 uIV,uVP;uniform vec2 uZ;uniform float uR;
float lz(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
vec3 wp(vec2 q){vec4 p=uIV*vec4(q*2.-1.,textureLod(uDp,q,0.).r*2.-1.,1.);return p.xyz/p.w;}
void main(){float d=textureLod(uDp,u,0.).r;if(d>.99999){o=vec4(1.);return;}vec3 P=wp(u),N=normalize(textureLod(uNm,u,0.).xyz*2.-1.);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),oc=0.,ws=0.;
 vec3 T=normalize(abs(N.y)<.9?cross(N,vec3(0.,1.,0.)):cross(N,vec3(1.,0.,0.))),B=cross(N,T);
 for(int i=0;i<12;i++){float f=(float(i)+j)/12.,a=float(i)*2.39996+j*6.2832,z=mix(.92,.12,fract(float(i)*.618+j)),r=uR*(.04+f*f*.96),s=sqrt(1.-z*z);vec3 q=P+N*.018+(T*cos(a)*s+B*sin(a)*s+N*z)*r;vec4 c=uVP*vec4(q,1.);vec2 k=c.xy/c.w*.5+.5;float dz=lz(textureLod(uDp,k,0.).r),df=c.w-dz,w=1.;
  oc+=step(.012+.004*r,df)*smoothstep(uR*2.6,uR*.7,df)*w;ws+=w;}
 float v=1.-oc/ws;o=vec4(clamp(v*1.12,0.,1.),0.,0.,1.);}`;
const FAB=HEAD+`in vec2 u;out vec4 o;uniform highp sampler2D uDp;uniform sampler2D uAo;uniform vec2 uZ,uP;float lz(float d){return uZ.x*uZ.y/(uZ.y-d*(uZ.y-uZ.x));}
void main(){float z=lz(textureLod(uDp,u,0.).r),s=0.,w=0.;for(int y=-2;y<=1;y++)for(int x=-2;x<=1;x++){vec2 q=u+(vec2(x,y)+.5)*uP;float g=1./(1.+abs(lz(textureLod(uDp,q,0.).r)-z)*18.);s+=textureLod(uAo,q,0.).r*g;w+=g;}o=vec4(s/w,0.,0.,1.);}`;
const AOF=`uniform sampler2D uAo;uniform vec2 uRes;uniform float uAk;float aof(){return mix(1.,texture(uAo,gl_FragCoord.xy/uRes).r,uAk);}`;
const FBR=HEAD+ROT+ENV+SHD+GLD+AOF+`in vec3 vL,vM,vW,vN,vS;in vec2 vC;flat in vec4 vF,vQ;flat in float vT;out vec4 o;uniform sampler2D uZi,uSc;
vec4 zs(vec2 c,vec2 h,vec2 q,vec2 gx,vec2 gy){vec2 s=512./vec2(${AW}.,${AH}.);return textureGrad(uZi,(c/512.+vec2(q.x+h.x,h.y-q.y))*s,vec2(gx.x,-gx.y)*s,vec2(gy.x,-gy.y)*s);}
float gl3(float n,float i){if(n<10.5)return abs(i-1.)<.5?n-1.:10.;if(n<19.5)return i<.5?9.:n-11.;float t=floor(n*.1),b=n-t*10.;if(b<.5)return i<.5?t-1.:9.;return i<.5?t-1.:i<1.5?9.:b-1.;}
vec4 carve(vec2 q,int t,float id,vec2 gx,vec2 gy){if(t==1)return zs(vec2(0.),vec2(1.5,.5),q,gx,gy);
 if(t==3){float i=mod(id*5.+floor(id/8.),8.);vec2 c=i<1.5?vec2(1536.,i*512.):i<5.5?vec2((i-2.)*512.,820.):vec2((i-6.)*512.,1128.);return zs(c,vec2(.5,.3),q,gx,gy);}
 vec4 m=zs(vec2(0.,512.),vec2(1.5,.3),q,gx,gy);vec2 d=q-vec2(1.,-.008);if(abs(d.x)<.31&&abs(d.y)<.130){m.z*=mix(1.,.45,smoothstep(.308,.298,abs(d.x)));float n=id+1.,k=n<10.5?3.:n<19.5||mod(n,10.)<.5?2.:3.,x=d.x/.2+k*.5,i=floor(x);if(i>=0.&&i<k){float g=gl3(n,i);vec4 z=zs(g<7.5?vec2(1032.+g*124.,1136.):vec2(1032.+(g-8.)*124.,1296.),vec2(.1025,.135),vec2((x-i-.5)*.2,d.y),gx,gy);m.xy+=z.xy-.502;m.z=max(m.z,z.z);m.w*=min(1.,z.w*1.02);}}return m;}
void main(){vec3 m=normalize(vM),a=abs(m),V=normalize(uCam-vW);vec2 q;vec3 T,B;int t=int(vT+.5);if(t==4)t=1;float id=vF.x,k0=fract(id*.618+.13),k1=fract(id*.414+.37),k2=fract(id*.732+.71);
 int f=t>0?t:a.y>max(a.x,a.z)?1:a.z>a.x?2:3;
 if(f==3){float s=sign(m.x);q=vec2(-vL.z*s,vL.y);T=vec3(0.,0.,-s);B=vec3(0.,1.,0.);}else if(f==2){float s=sign(m.z);q=vec2(vL.x*s,vL.y);T=vec3(s,0.,0.);B=vec3(0.,1.,0.);}else{float s=sign(m.y);q=vec2(vL.x*s,-vL.z);T=vec3(s,0.,0.);B=vec3(0.,0.,-1.);}
 vec2 gx=dFdx(q),gy=dFdy(q);float px=max(length(gx),length(gy)),near=smoothstep(.016,.004,px);vec4 z=vec4(.502,.502,1.,1.);if(t>0)z=carve(q,t,id,gx,gy);vec2 mn=(z.xy-.502)/.498;float ed=t==0?1.:0.,p=z.z;
 vec2 w=q+vec2(k0,k1)*7.;vec4 n1=texture(uNz,w*.085),n2=texture(uNz,w*.33+.3),n3=texture(uNz,w*2.7);vec2 rc=(q-vec2((k1-.5)*2.4,(k2-.5)*.5))*vec2(1.,1.5);float rr=length(rc),rp=sin(rr*52.+n1.x*9.);
 vec4 sc=texture(uSc,vec2(w.x*.42,w.y*.42)+vec2(k2,k0));vec2 g=(n1.xy-.5)*.26+(n2.xy-.5)*.040+(n3.xy-.5)*.012*near+(vec2(k0,k2)-.5)*vec2(.120,.050)*(1.-ed)+rc/(rr+.02)*rp*.0025*smoothstep(.030,.010,px)+(sc.xy-.502)*.17*near*(1.-.5*ed);
 vec3 t3=rot(vQ,T),b3=rot(vQ,B),N=normalize(normalize(vN)*sqrt(max(1.-dot(mn,mn),.04))+t3*mn.x+b3*mn.y);N=normalize(N-t3*g.x-b3*g.y);
 float A=z.w*mix(clamp(vC.x,0.,1.),1.,.25)*aof();
 float lo=1.-smoothstep(.10,.80,p),pat=clamp(lo*.96+.62*(1.-z.w)*(1.-z.w)+(n2.z-.5)*.30*(lo+.12)+(n1.w-.5)*.16,0.,1.);vec3 F0=mix(vec3(1.,.704,.282),vec3(1.,.672,.238),k1);float ro=.080+.050*k2+(n2.w-.5)*.05+(n3.z-.5)*.02+sc.z*.10*near+(sc.w-.5)*.05*near;ro=mix(ro,.10,ed*.8);old(F0,ro,pat);
 vec2 fh=f==1?vec2(1.375,.375):f==2?vec2(1.37,.198):vec2(.372,.198);float hi=t>0?step(abs(q.x),fh.x)*step(abs(q.y+(f==1?0.:.008)),fh.y)*smoothstep(.45,.90,p):0.;
 vec3 c=gold(N,V,vW,vS,F0,ro,A,1.5)*(1.+.30*ed*smoothstep(.0,.8,vC.y)+.42*hi);
 vec3 e3=vec3(1.5,.3,.5)-abs(vL);float e2=max(min(max(e3.x,e3.y),min(max(e3.y,e3.z),max(e3.x,e3.z))),0.);if(vF.y>0.)c=c*(1.+.22*vF.y)+vec3(1.,.70,.28)*(smoothstep(.080,.0,e2)*1.7+.030+(1.-lo)*(1.-ed)*.10)*vF.y;else if(vF.y<0.)c+=vec3(1.,.07,.03)*(smoothstep(.100,.0,e2)*2.2+.12)*-vF.y;
 c=keep(c)*mix(.64,1.,smoothstep(-1.5,6.5,vW.y));o=vec4(c*uDim,1.);}`;
const VOB=HEAD+UNP+`in vec3 aP;in vec2 aN;in vec4 aC;uniform mat4 uVP,uM,uSM;uniform vec3 uMn,uMx;out vec3 vL,vW,vN,vS;out vec2 vC;flat out float vT;void main(){vec3 p=mix(uMn,uMx,aP);vL=p;vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*nrm(aN,aC.zw);vec2 m=mt(aC.y);vT=m.x;vC=vec2(aC.x,m.y);vec4 s=uSM*w;vS=s.xyz*.5+.5;gl_Position=uVP*w;}`;
const VOS=HEAD+`in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uMn,uMx;void main(){gl_Position=uVP*uM*vec4(mix(uMn,uMx,aP),1.);}`,VON=HEAD+UNP+`in vec3 aP;in vec2 aN;in vec4 aC;uniform mat4 uVP,uM;uniform vec3 uMn,uMx;out vec3 vN;void main(){vN=mat3(uM)*nrm(aN,aC.zw);gl_Position=uVP*uM*vec4(mix(uMn,uMx,aP),1.);}`;
const FOB=HEAD+ENV+SHD+GLD+AOF+`in vec3 vL,vW,vN,vS;in vec2 vC;flat in float vT;out vec4 o;uniform float uNs;
void main(){vec3 N=normalize(vN),V=normalize(uCam-vW),a=abs(N);a=a*a*a;a/=a.x+a.y+a.z;vec3 P=vL*uNs;vec3 n1=tri(P*.21,a),n2=tri(P*1.3+.3,a);vec2 C=clamp(vC,vec2(0.,-1.),vec2(1.));float A=C.x*aof(),cc=max(-C.y,0.),cx=max(C.y,0.);int t=int(vT+.5);
 vec3 c;if(t==0){vec3 M=N+((n1-.5)*.055+(n2-.5)*.022)*(1.-.6*cx);float pat=clamp(cc*1.10+.50*(1.-C.x)*(1.-C.x)+(n1.z-.5)*.30,0.,1.),ro=.20;vec3 F0=vec3(1.,.690,.262);old(F0,ro,pat);ro=mix(ro,.125,cx*.8);c=keep(gold(normalize(M),V,vW,vS,F0,ro+(n2.x-.5)*.05,A,1.5)*(1.+.35*cx));}
 else{vec3 M=N+(n1-.5)*.030+(n2-.5)*.012;Sf s;s.em=vec3(0.);s.ao=A;s.N=normalize(M);if(t==1){s.alb=vec3(.0052,.0036,.0030);s.F0=vec3(.046,.037,.028);s.ro=.105+(n2.y-.5)*.05;}else{float g=texture(uNz,vec2(P.y*.045,(P.x+P.z)*.95+n1.x*.05)).x,h=texture(uNz,vec2(P.y*.10,(P.x-P.z)*3.1)).y;s.alb=mix(vec3(.0085,.0050,.0036),vec3(.034,.0165,.0085),smoothstep(.35,.75,g)*.7+h*.2);s.F0=vec3(.045);s.ro=.27+.16*(h-.5);}
  c=lit(s,vW,vS,1.5)*(t==1?vec3(.56,.52,.47):vec3(1.));float mx=max(c.r,max(c.g,c.b));c/=1.+max(mx-.040,0.)*(t==1?4.5:7.);}
 o=vec4(c*uDim,1.);}`;
const VT=HEAD+`in vec3 aP;uniform mat4 uVP,uSM;out vec3 vW,vS;void main(){vW=aP;vec4 s=uSM*vec4(vW,1.);vS=s.xyz*.5+.5;gl_Position=uVP*vec4(vW,1.);}`;
const FT=HEAD+ENV+SHD+AOF+`in vec3 vW,vS;out vec4 o;uniform sampler2D uRef;uniform float uRk;uniform vec4 uGd;
float vein(vec2 p,float k,float w){vec4 a=texture(uNz,p*.31+k);vec2 q=p+(a.xy-.5)*1.05+(texture(uNz,p*1.3-k).xy-.5)*.16;float n=abs(texture(uNz,q*.43+k*1.7).w-.5);return smoothstep(w,w*.12,n)*smoothstep(.40,.66,texture(uNz,p*.17+k*.7).w);}
void main(){vec3 V=normalize(uCam-vW),N=vec3(0.,1.,0.);float R=length(vW.xz);vec2 p=vW.xz*.075;vec4 n1=texture(uNz,p*1.7),n2=texture(uNz,p*9.);N=normalize(N+vec3((n1.x-.5)*.006+(n2.x-.5)*.004,0.,(n1.y-.5)*.006+(n2.y-.5)*.004));
 float fade=smoothstep(26.,9.,R),v1=vein(p,.13,.034),v2=vein(p*2.1+.4,.57,.022)*.65,v3=vein(p*1.3+.9,.31,.012);float A=aof();
 vec3 alb=vec3(.0062,.0052,.0050)*(.6+.9*n1.w)+vec3(.088,.051,.017)*v1+vec3(.062,.036,.012)*v2+vec3(.050,.044,.038)*v3;vec3 F0=vec3(.045)+vec3(.50,.30,.085)*max(v1*.55,v2*.4);float ro=.075+.05*(n1.z-.5)+.05*v1;
 float px=max(fwidth(R),1e-4),l1=smoothstep(px,-px,abs(R-4.62)-.050),l2=smoothstep(px,-px,abs(R-5.10)-.018),an=atan(vW.x,vW.z),k=an/6.2831853*96.;vec2 dq=vec2((fract(k)-.5)*6.2831853*4.88/96.,R-4.88);float l3=smoothstep(px,-px,length(dq)-.046),mt=max(l1,max(l2,l3));
 alb=mix(alb,vec3(.004,.002,.0005),mt);F0=mix(F0,vec3(1.,.70,.29),mt);ro=mix(ro,.24,mt);
 float nv=clamp(dot(N,V),.03,1.),nl=uKey.y,sh=shadow(vS,.0012,2.4);vec3 H=normalize(V+uKey),Rv=reflect(-V,N);vec3 F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-nv,5.);
 vec3 E=mix(env(Rv,ro*.7),envp(vW,normalize(Rv+(n2.xyz-.5)*.10*mt),.10),mt);E*=mix(.16,1.,mt)*mix(1.,.27,smoothstep(.10,.85,max(E.r,max(E.g,E.b))));if(uRk>0.){vec2 k0=gl_FragCoord.xy/uRes+N.xz*vec2(.9,-.9);float w=.0022+.010*mt;vec4 r=vec4(0.);float wt=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float z=1.-.32*float(x*x+y*y);r+=texture(uRef,k0+vec2(x,y)*w*vec2(1.,1.5))*z;wt+=z;}r/=wt;E=mix(E,r.rgb,r.a);}
 float pool=exp(-R*R*.020);vec3 c=F*E*mix(A,1.,.35)+alb*(vec3(.30,.25,.20)*uAmb*(.35+pool)+dif(vW,N)*1.8)*A;c+=uKeyC*nl*sh*(alb*.42+vec3(.0042,.0032,.0022)*pool+F*ggx(max(dot(N,H),0.),max(ro,.10))*.25)*mix(A,1.,.5);
 c+=uGd.rgb*uGd.w*(mt*1.6+.030*exp(-abs(R-4.86)*1.6));
 o=vec4(mix(vec3(.0060,.0028,.0016),c,fade)*uDim,1.);}`;
const FBG0=HEAD+NOI+`in vec2 u;out vec4 o;void main(){vec2 p=(u-vec2(.5,.25))*vec2(1.2,.6);vec3 c=mix(vec3(.0070,.0034,.0020),vec3(.0016,.0011,.0013),smoothstep(-.02,.40,p.y));c+=vec3(.021,.0080,.0026)*exp(-dot(p*vec2(2.2,4.6),p*vec2(2.2,4.6))*3.2);c*=smoothstep(-.18,.02,p.y+.03)*.8+.2;
 for(int i=0;i<84;i++){float f=float(i),a=h11(f*1.7+3.),b=h11(f*2.9+11.),g=h11(f*4.3+5.),t=h11(f*7.1+2.);vec2 q=vec2((a-.5)*1.25,.004+.30*b*b+.05*g);float r=mix(.007,.032,g*g),d=length(p-q);float k=smoothstep(r,r*.80,d)*(.55+.45*smoothstep(r*.45,r*.95,d));vec3 l=t<.66?vec3(1.,.56,.18):t<.86?vec3(1.,.82,.55):vec3(1.,.16,.06);c+=l*k*mix(.05,.36,pow(h11(f*9.7),1.6))*smoothstep(.62,.30,abs(q.x));}
 for(int i=0;i<4;i++){float x=(i<2?-1.:1.)*(.235+.205*float(i&1)),w=.040+.010*float(i&1),e=abs(p.x-x);float m=smoothstep(w,w-.006,e)*smoothstep(-.02,.15,p.y);c=mix(c,vec3(.0055,.0030,.0020)+vec3(.052,.022,.008)*pow(max(1.-e/w,0.),.5)*exp(-max(p.y,0.)*3.6)*(.5+.5*smoothstep(-w,w,(x<0.?1.:-1.)*(p.x-x))),m*.93);}
 o=vec4(c,1.);}`;
const FBG=HEAD+NOI+`in vec2 u;out vec4 o;uniform sampler2D uBg;uniform mat4 uIV;uniform vec3 uCam;uniform vec2 uRg;uniform float uK,uT;void main(){vec4 p=uIV*vec4(u*2.-1.,1.,1.);vec3 d=normalize(p.xyz/p.w-uCam);d.xz=mat2(uRg.x,uRg.y,-uRg.y,uRg.x)*d.xz;vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));vec3 c=texture(uBg,vec2(q.x/1.2+.5,q.y/.6+.25)).rgb;
 float b=exp(-pow(q.x/(.10+.10*max(.5-q.y,0.)),2.))*smoothstep(-.02,.45,q.y);c+=vec3(.060,.040,.022)*b*(.8+.2*vn(vec2(q.x*30.,q.y*7.-uT*.12)));o=vec4(c*uK,1.);}`;
const inv4=m=>{const o=new Float32Array(16),a=m,b=[a[0]*a[5]-a[1]*a[4],a[0]*a[6]-a[2]*a[4],a[0]*a[7]-a[3]*a[4],a[1]*a[6]-a[2]*a[5],a[1]*a[7]-a[3]*a[5],a[2]*a[7]-a[3]*a[6],a[8]*a[13]-a[9]*a[12],a[8]*a[14]-a[10]*a[12],a[8]*a[15]-a[11]*a[12],a[9]*a[14]-a[10]*a[13],a[9]*a[15]-a[11]*a[13],a[10]*a[15]-a[11]*a[14]],d=1/(b[0]*b[11]-b[1]*b[10]+b[2]*b[9]+b[3]*b[8]-b[4]*b[7]+b[5]*b[6]);
 o[0]=(a[5]*b[11]-a[6]*b[10]+a[7]*b[9])*d;o[1]=(a[2]*b[10]-a[1]*b[11]-a[3]*b[9])*d;o[2]=(a[13]*b[5]-a[14]*b[4]+a[15]*b[3])*d;o[3]=(a[10]*b[4]-a[9]*b[5]-a[11]*b[3])*d;o[4]=(a[6]*b[8]-a[4]*b[11]-a[7]*b[7])*d;o[5]=(a[0]*b[11]-a[2]*b[8]+a[3]*b[7])*d;o[6]=(a[14]*b[2]-a[12]*b[5]-a[15]*b[1])*d;o[7]=(a[8]*b[5]-a[10]*b[2]+a[11]*b[1])*d;o[8]=(a[4]*b[10]-a[5]*b[8]+a[7]*b[6])*d;o[9]=(a[1]*b[8]-a[0]*b[10]-a[3]*b[6])*d;o[10]=(a[12]*b[4]-a[13]*b[2]+a[15]*b[0])*d;o[11]=(a[9]*b[2]-a[8]*b[4]-a[11]*b[0])*d;o[12]=(a[5]*b[7]-a[4]*b[9]-a[6]*b[6])*d;o[13]=(a[0]*b[9]-a[1]*b[7]+a[2]*b[6])*d;o[14]=(a[13]*b[1]-a[12]*b[3]-a[14]*b[0])*d;o[15]=(a[8]*b[3]-a[9]*b[1]+a[10]*b[0])*d;return o};
const KEYD=V3.nz([-.50,.78,.46]);        // 主光从左前上方来（跟着人走）
const MD={},BA=new Float32Array(NB*12);  // BA：每块砖的位置＋半厚、转向、[号码, 按住多亮, 热, 0]
function upM(Z,L){const o={};for(const q of L){const m={n:q.ni,mn:q.bmin,mx:q.bmax},b=gl.createBuffer(),e=gl.createBuffer(),v=m.vao=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(Z.b,Z.D0+q.vo,q.nv*12),gl.STATIC_DRAW);for(const[l,n,t,at]of[[0,3,gl.UNSIGNED_SHORT,0],[1,2,gl.BYTE,6],[2,4,gl.UNSIGNED_BYTE,8]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,t,true,12,at)}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(Z.b,Z.D0+q.io,q.ni),gl.STATIC_DRAW);if(q.name==='bar')inst(v,G.bab,48,[[3,0],[4,16],[5,32]]);gl.bindVertexArray(null);o[q.name]=m}return o}
function inst(vao,buf,st,at){gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(const[l,o]of at){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,4,gl.FLOAT,false,st,o);gl.vertexAttribDivisor(l,1)}}
function models(){
 {const M=new Mesh(),R0=[.0001,1,2.4,4,5.2,7,10,15,22,30];let p=null;for(const r of R0){const g=[];for(let k=0;k<=72;k++){const a=k/72*TAU;g.push(M.vt([Math.sin(a)*r,-PF,Math.cos(a)*r],[0,1,0]))}if(p)for(let k=0;k<72;k++)M.q(p[k],p[k+1],g[k],g[k+1]);p=g}MD.table=M.up()}}
const V={f:[0,-1,0],r:[1,0,0],t:0,eye:[0,4,24],tgt:[0,3.6,0],fov:.42,roll:0,sx:0,sy:0,sh:[0,0],key:1,amb:1,dim:1,exp:1.20,fade:1,bl:.036,rad:0,rc:[.5,.5],ca:0,vig:.46,sat:1.06,ray:0,rayP:[0,4,0],rayC:[1,.72,.30],wv:[0,0,0,0],dg:0,vp:null,
 rg:0,bk:1,gd:[1,.60,.20,0],ref:1,n:NB,ext:9,bo:[0,0,0],ham:null};          // rg 灯跟着人转到哪里；gd 塔座脚下那一圈光；ext 影子要照多大；bo 塔座被大鼓震到哪里；ham 小金锤放哪里（4×4），没有就不画
const LA=Array.from({length:4},()=>({p:[0,0,0],r:0,c:[0,0,0],i:0,d:6}));
function lamp(i,p,c,v,r=.4){Object.assign(LA[i],{p,c,i:v,r})}
const texP=(t,min,ws)=>{gl.bindTexture(gl.TEXTURE_2D,t);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,min],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,ws],[gl.TEXTURE_WRAP_T,ws]])gl.texParameteri(gl.TEXTURE_2D,k,v)};
const mip=(t,ws,an)=>{texP(t,gl.LINEAR_MIPMAP_LINEAR,ws);if(G.an&&an)gl.texParameterf(gl.TEXTURE_2D,G.an.TEXTURE_MAX_ANISOTROPY_EXT,an)};
function bake(F,w,h,n,ws,an){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,n,gl.RGBA8,w,h);const fb=fboT(t),p=prog(VQ,F);gl.viewport(0,0,w,h);gl.useProgram(p.p);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,ws,an);return t}
function*relief(I){const T=[];for(const L of I){const t=gl.createTexture(),Q=Array.isArray(L)?L:[L],w=Q[0].width;gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,Q.reduce((a,q)=>a+q.height,0));texP(t,gl.LINEAR,gl.CLAMP_TO_EDGE);let y=0;for(const q of Q){gl.bindTexture(gl.TEXTURE_2D,t);gl.texSubImage2D(gl.TEXTURE_2D,0,0,y,gl.RGBA,gl.UNSIGNED_BYTE,q);y+=q.height;q.close&&q.close();yield}T.push(t)}
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,11,gl.RGBA8,AW,AH);const fb=fboT(t),N=12;for(let k=0;k<N;k++){gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,AW,AH);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,AH/N*k,AW,AH/N);gl.useProgram(G.pzi.p);bindT(G.pzi,'uA',0,T[0]);bindT(G.pzi,'uB',1,T[1]);quad();gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);yield}
 for(const q of T)gl.deleteTexture(q);gl.deleteFramebuffer(fb);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);mip(t,gl.CLAMP_TO_EDGE,8);yield;const o=G.zi;G.zi=t;if(o)gl.deleteTexture(o)}
const BMO={colorSpaceConversion:'none',premultiplyAlpha:'none'};
async function strips(url){let f=null;for(let k=0;k<3&&!f;k++)try{const r=await fetch(url+(k?'?'+k:''),{priority:'low'});if(!r.ok)throw 0;f=await r.blob()}catch(e){await new Promise(r=>setTimeout(r,500*3**k))}if(!f)throw new Error('图片载入失败');
 try{const b=await createImageBitmap(f,BMO),q=[];for(let y=0;y<b.height;y+=256){q.push(await createImageBitmap(b,0,y,b.width,Math.min(256,b.height-y),BMO));await new Promise(r=>setTimeout(r,8))}b.close();return q}catch(e){return[await img(url)]}}
const ZI={nx:459e3,p:null,I:null,more:()=>ZI.p||(ZI.p=Promise.all(['a','c','b'].map(k=>strips('./zhuan-v2x'+k+'.webp'))).then(S=>{ZI.I=[[...S[0],...S[1]],S[2]]}))};
async function glStart(on){if(!glBase())return false;G.mc=!shTest(); const pg=[0,0,0],tell=()=>on&&on(clamp(.04+pg[0]*.40+(pg[1]+pg[2])*.23)),d0=getZ('./jinzhuan-v2',k=>{pg[0]=k;tell()}),dl=['a','b'].map((k,i)=>img('./zhuan-v2'+k+'.webp').then(q=>{pg[i+1]=1;tell();return q}));for(const d of[d0,...dl])d.catch(()=>0);
 gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
 const A7=['aP','aN','aC','aD','aE','aF','aG'],P=(v,f)=>prog(v,shFix(f),A7);G.pbr=P(VBR,FBR);G.pob=P(VOB,FOB);G.sob=P(VOS,FS0);G.pon=P(VON,FNR);G.pt=P(VT,FT);G.pr=P(VQ,FBG);G.pp=P(VP,FP);G.pc=P(VQ,FC);G.sg=P(VBS,FS0);G.pn=P(VBN,FNR);G.ptn=P(VTN,FNR);G.pao=P(VQ,FAO);G.pab=P(VQ,FAB);G.pzi=P(VQ,FZI);
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);G.sc=bake(FSC,512,512,10,gl.REPEAT,8);G.nz=bake(FN,512,512,10,gl.REPEAT,4);
 {const t=gl.createTexture(),p=prog(VQ,FEV);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,6,G.f16?gl.RGBA16F:gl.RGBA8,512,512);const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.useProgram(p.p);for(let i=0;i<6;i++){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,i);gl.viewport(0,0,512>>i,512>>i);gl.uniform1f(p.u.uF,(2**i-1)*.02);quad()}gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);mip(t,gl.CLAMP_TO_EDGE);G.ev=t}
 {const t=tex2(1280,640,G.f16?gl.RGBA16F:gl.RGBA8,gl.RGBA,G.f16?gl.HALF_FLOAT:gl.UNSIGNED_BYTE),fb=fboT(t),p=prog(VQ,FBG0);gl.viewport(0,0,1280,640);gl.useProgram(p.p);quad();gl.deleteProgram(p.p);gl.deleteFramebuffer(fb);G.bg=t}
 G.st=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G.st);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SHW,SHH);shPar(G.mc);G.sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,G.st,0);gl.drawBuffers([gl.NONE]);
 models();G.bab=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.bab);gl.bufferData(gl.ARRAY_BUFFER,BA.byteLength,gl.DYNAMIC_DRAW);
 {const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);G.pv=v}
 G.pvb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferData(gl.ARRAY_BUFFER,PA.byteLength,gl.DYNAMIC_DRAW);inst(G.pv,G.pvb,64,[[3,0],[4,16],[5,32],[6,48]]);gl.bindVertexArray(null);
 const Z=await d0;MD.lite=upM(Z,Z.H.lite);runZ(relief([await dl[0],await dl[1]]));
 await laterZ([[Z],()=>{MD.full=upM(Z,Z.H.full)}],[[ZI],()=>relief(ZI.I)])();on&&on(1);G.ok=true;return true}
function aoRT(W,H){const w=Math.max(2,W>>1),h=Math.max(2,H>>1);if(G.ao&&G.ao.w===w&&G.ao.h===h)return G.ao;if(G.ao){for(const t of[G.ao.n,G.ao.d,G.ao.a,G.ao.b])gl.deleteTexture(t);for(const f of[G.ao.f,G.ao.fa,G.ao.fb])gl.deleteFramebuffer(f)}
 const n=tex2(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),f=fboT(n),d=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,d);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,w,h);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);
 const a=tex2(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),fa=fboT(a),b=tex2(w,h,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE),fb=fboT(b);return G.ao={w,h,n,f,d,a,fa,b,fb}}
function draw(){resize();const W=cv.width,Hh=cv.height,cr=Math.cos(V.rg),sr=Math.sin(V.rg),key=[KEYD[0]*cr+KEYD[2]*sr,KEYD[1],-KEYD[0]*sr+KEYD[2]*cr],kc=[3.10*V.key,2.62*V.key,1.98*V.key],n=V.n,dist=Math.hypot(...V3.sub(V.eye,V.tgt)),zn=clamp(dist-V.ext-4,.4,2),zf=dist+46;
 const SM=M4.mul(orthoXY(V.ext*.86,V.ext*.86,2,70),M4.look(V3.add([-key[0]*2.2,V.ext*.36,-key[2]*2.2],key,34),[-key[0]*2.2,V.ext*.36,-key[2]*2.2]));
 const pr=M4.persp(V.fov,W/Hh,zn,zf);pr[8]=-V.sx-V.sh[0];pr[9]=-V.sy-V.sh[1];const vm=viewM(),vp=M4.mul(pr,vm);V.vp=vp;const vpm=M4.mul(vp,M4.mul(M4.T(0,-2*PF,0),M4.S(1,-1,1))),em=[V.eye[0],-2*PF-V.eye[1],V.eye[2]],iv=inv4(vp);
 const lp=[],lc=[];for(const l of LA){lp.push(...l.p,l.i>.005?l.r:0);lc.push(l.c[0]*l.i,l.c[1]*l.i,l.c[2]*l.i)}const LP=new Float32Array(lp),LC=new Float32Array(lc),hq=G.scale>.55&&!G.noao;
 gl.bindBuffer(gl.ARRAY_BUFFER,G.bab);gl.bufferSubData(gl.ARRAY_BUFFER,0,BA,0,n*12);
 const OB=[],bo=V.bo;for(let k=0;k<4;k++){const M=M4.Y(k*PI/2);M[12]=bo[0];M[13]=bo[1];M[14]=bo[2];OB.push(['base',M,1,[Math.sin(k*PI/2),Math.cos(k*PI/2)]])}if(V.ham)OB.push(['ham',V.ham,2.2]);const LOD=MD.full||MD.lite;
 const com=(p,v,cam,ak=0)=>{const u=p.u;gl.useProgram(p.p);u.uVP&&gl.uniformMatrix4fv(u.uVP,false,v);u.uSM&&gl.uniformMatrix4fv(u.uSM,false,SM);u.uCam&&gl.uniform3fv(u.uCam,cam);u.uKey&&gl.uniform3fv(u.uKey,key);u.uKeyC&&gl.uniform3fv(u.uKeyC,kc);u.uAmb&&gl.uniform1f(u.uAmb,V.amb);u.uDim&&gl.uniform1f(u.uDim,V.dim);u.uT&&gl.uniform1f(u.uT,V.t%900);u.uRg&&gl.uniform2f(u.uRg,cr,sr);u.uLp&&gl.uniform4fv(u.uLp,LP);u.uLc&&gl.uniform3fv(u.uLc,LC);u.uNz&&bindT(p,'uNz',0,G.nz);u.uSh&&bindT(p,'uSh',1,G.st);u.uZi&&bindT(p,'uZi',2,G.zi);u.uSc&&bindT(p,'uSc',8,G.sc);u.uKp&&gl.uniform1f(u.uKp,cam===em?0:1);u.uEv&&bindT(p,'uEv',4,G.ev);u.uNoSh&&gl.uniform1f(u.uNoSh,G.nosh?1:0);if(u.uAo){bindT(p,'uAo',5,ak?G.ao.b:G.nz);gl.uniform1f(u.uAk,ak)}u.uRes&&gl.uniform2f(u.uRes,W,Hh);return u};
 const one=(u,m,k)=>{gl.uniform3fv(u.uMn,m.mn);gl.uniform3fv(u.uMx,m.mx);gl.bindVertexArray(m.vao);gl.drawElementsInstanced(gl.TRIANGLES,m.n,gl.UNSIGNED_SHORT,0,k)},bricks=(u,L=LOD)=>one(u,L.bar,n),
 away=v=>{const c=[0,0,0,0];for(const x of[-2.12,2.12])for(const z of[-2.12,2.12])for(const y of[-1.58,.02]){const e=k=>v[k]*(x+bo[0])+v[k+4]*(y+bo[1])+v[k+8]*(z+bo[2])+v[k+12],w=e(3);c[0]+=e(0)<-w;c[1]+=e(0)>w;c[2]+=e(1)<-w;c[3]+=e(1)>w}return c.includes(8)},
 objs=(P,v,cam,ak,L=LOD)=>{const u=com(P,v,cam,ak),aw=cam&&away(v);for(const[k,M,ns,fw]of OB){if(cam&&fw&&(aw||fw[0]*(cam[0]-bo[0])+fw[1]*(cam[2]-bo[2])<1.6))continue;gl.uniformMatrix4fv(u.uM,false,M);u.uNs&&gl.uniform1f(u.uNs,ns);one(u,L[k],1)}},table=()=>{gl.bindVertexArray(MD.table.vao);gl.drawElements(gl.TRIANGLES,MD.table.n,gl.UNSIGNED_INT,0)};
 gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
 if(!G.nosh){gl.bindFramebuffer(gl.FRAMEBUFFER,G.sf);gl.viewport(0,0,SHW,SHH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.4,2);bricks(com(G.sg,SM));objs(G.sob,SM);gl.disable(gl.POLYGON_OFFSET_FILL)}
 if(hq){const a=aoRT(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,a.f);gl.viewport(0,0,a.w,a.h);gl.clearColor(.5,1,.5,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);bricks(com(G.pn,vp));objs(G.pon,vp,V.eye);com(G.ptn,vp);table();gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,a.fa);let u=com(G.pao,vp);bindT(G.pao,'uDp',6,a.d);bindT(G.pao,'uNm',7,a.n);gl.uniformMatrix4fv(u.uIV,false,iv);gl.uniform2f(u.uZ,zn,zf);gl.uniform1f(u.uR,V.aor??1.15);quad();
  gl.bindFramebuffer(gl.FRAMEBUFFER,a.fb);gl.useProgram(G.pab.p);u=G.pab.u;bindT(G.pab,'uDp',6,a.d);bindT(G.pab,'uAo',5,a.a);gl.uniform2f(u.uZ,zn,zf);gl.uniform2f(u.uP,1/a.w,1/a.h);quad();gl.enable(gl.DEPTH_TEST)}
 let pn=0;if(PT.length){for(const k of PO)for(const q of PT){if(q.k!==k||q.l<0)continue;const e=q.l/q.L,f=Math.min(1,q.l/q.fi)*Math.min(1,(q.L-q.l)/q.fo),fl=k===1?.45+2.6*Math.pow(Math.abs(Math.sin(q.r*1.7+q.sd)),12):1;PA.set([q.x,q.y,q.z,q.s,k===4?q.c[0]*Math.pow(1-e,q.tp||1.3):q.c[0]*fl,q.c[1]*fl,q.c[2]*fl,f*q.a,q.vx,q.vy,q.vz,k,q.r,q.sd,q.st,0],pn*16);pn++}gl.bindBuffer(gl.ARRAY_BUFFER,G.pvb);gl.bufferSubData(gl.ARRAY_BUFFER,0,PA,0,pn*16)}
 const X=[vm[0],vm[4],vm[8]],Y=[vm[1],vm[5],vm[9]],tf=Math.tan(V.fov/2);
 const parts=v=>{if(!pn)return;gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);const u=com(G.pp,v);gl.uniform1f(u.uAs,Hh/W);gl.uniform1f(u.uTf,tf);gl.uniform2f(u.uBy,X[1]*tf,Y[1]*tf);gl.bindVertexArray(G.pv);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,pn);gl.depthMask(true);gl.disable(gl.BLEND)};
 let rk=0;if(V.ref&&!G.noref){const r=refl(W,Hh);gl.bindFramebuffer(gl.FRAMEBUFFER,r.f);gl.viewport(0,0,r.w,r.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);bricks(com(G.pbr,vpm,em,0),MD.lite);objs(G.pob,vpm,em,0,MD.lite);rk=1}
 gl.bindFramebuffer(gl.FRAMEBUFFER,G.ms.f);gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 {gl.disable(gl.DEPTH_TEST);const u=com(G.pr,vp,V.eye);gl.uniformMatrix4fv(u.uIV,false,iv);bindT(G.pr,'uBg',3,G.bg);gl.uniform1f(u.uK,V.bk*V.dim);quad();gl.enable(gl.DEPTH_TEST)}
 bricks(com(G.pbr,vp,V.eye,hq?1:0));objs(G.pob,vp,V.eye,hq?1:0);
 {const u=com(G.pt,vp,V.eye,hq?1:0);bindT(G.pt,'uRef',3,rk?G.rf.t:G.nz);gl.uniform1f(u.uRk,rk);gl.uniform4f(u.uGd,...V.gd);table()}
 parts(vp);
 resolveBloom(.95,.88);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.useProgram(G.pc.p);const c=G.pc.u;bindT(G.pc,'uS',0,G.rs.t);bindT(G.pc,'uB',1,G.bl[0].t);const e1=proj(V.rayP);
 gl.uniform1f(c.uT,V.t%600);gl.uniform1f(c.uAs,W/Hh);gl.uniform1f(c.uBl,V.bl);gl.uniform1f(c.uRad,calm.matches?0:V.rad);gl.uniform2f(c.uRc,V.rc[0],V.rc[1]);gl.uniform1f(c.uCa,V.ca);gl.uniform1f(c.uVig,V.vig);gl.uniform1f(c.uExp,V.exp*V.fade);gl.uniform1f(c.uSat,V.sat);gl.uniform1f(c.uGr,V.gr??.012);gl.uniform4f(c.uE1,e1[0],e1[1],V.ray,1.8);gl.uniform3fv(c.uRy,V.rayC);gl.uniform4f(c.uWv,V.wv[0],V.wv[1],V.wv[2],V.wv[3]);gl.uniform1f(c.uDg,V.dg);gl.uniform4f(c.uCr,0,0,0,0);quad();gl.activeTexture(gl.TEXTURE0)}
const CM={k:null,v:null};
function fitCam({el,az=0,tgt,fov,pts,box,roll=0}){const W=G.cw,H=G.ch,as=W/H,tf=Math.tan(fov/2),f=[-Math.sin(az)*Math.cos(el),-Math.sin(el),-Math.cos(az)*Math.cos(el)],r=[Math.cos(az),0,-Math.sin(az)],u=V3.x(r,f),bw=(box[2]-box[0])/W*2,bh=(box[3]-box[1])/H*2;
 const bb=d=>{const a=[9,9,-9,-9],e=V3.add(tgt,f,-d);for(const p of pts){const q=V3.sub(p,e),z=V3.dot(q,f);if(z<1)return null;const x=V3.dot(q,r)/(z*tf*as),y=V3.dot(q,u)/(z*tf);a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}return a};
 let lo=2,hi=120;for(let i=0;i<22;i++){const d=(lo+hi)/2,a=bb(d);if(a&&a[2]-a[0]<=bw&&a[3]-a[1]<=bh)hi=d;else lo=d}const a=bb(hi);return[el,az,hi,...tgt,fov,(box[0]+box[2])/W-1-(a[0]+a[2])/2,1-(box[1]+box[3])/H-(a[1]+a[3])/2,roll]}
function camTo(c,t,dt){c=c.slice();if(!CM.k||t<=0){CM.k=c;CM.v=c.map(()=>0)}else{c[1]=CM.k[1]+((c[1]-CM.k[1])%TAU+TAU*1.5)%TAU-PI;const w=2/t,x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x);for(let i=0;i<c.length;i++){const d=CM.k[i]-c[i],q=(CM.v[i]+w*d)*dt;CM.v[i]=(CM.v[i]-w*q)*e;CM.k[i]=c[i]+(d+q)*e}}
 const k=CM.k,ce=Math.cos(k[0]),f=[-Math.sin(k[1])*ce,-Math.sin(k[0]),-Math.cos(k[1])*ce];V.tgt=[k[3],k[4],k[5]];V.eye=V3.add(V.tgt,f,-k[2]);V.f=f;V.r=[Math.cos(k[1]),0,-Math.sin(k[1])];V.fov=k[6];V.sx=k[7];V.sy=k[8];V.roll=k[9];V.rg=k[1]}
function viewM(){const f=V.f,r=V.r,u=V3.x(r,f),c=Math.cos(V.roll),s=Math.sin(V.roll),a=[0,1,2].map(i=>r[i]*c+u[i]*s),b=[0,1,2].map(i=>u[i]*c-r[i]*s),e=V.eye;return new Float32Array([a[0],b[0],-f[0],0,a[1],b[1],-f[1],0,a[2],b[2],-f[2],0,-V3.dot(a,e),-V3.dot(b,e),V3.dot(f,e),1])}
class SSnd{
  /* 最重的那一下离叫它多少秒（量出来的，check.mjs sync）。喇叭自己慢多少看 lag()。drag、sway 是跟着走的，写 0。build 是最后那声「锵」 */
  static HIT={build:1.46,ready:.01,knock:.01,grab:.01,drag:0,slip:.01,free:.01,put:.01,sway:0,safe:.19,tick:.01,quake:.004,break_:.168,crash:.004,clank:.011,lose:.01,win:.56,record:.56,ui:.01,no:.01,swish:.09,flip:.077,pick:.01,step:.02};
  /* 每样东西放多大 */
  static G={amb:.026,zz:.46,ready:.36,ding:.6,du:.62,da:.3,drag:.56,ge:.72,free:.42,qc:.6,sheng:.125,put:.7,yin:.42,shen:.3,safe:.2,gua:.62,gd:.92,hl:.6,duan:.66,man:.36,crash:.762,lin:.5,shi:.62,lose:.92,win:.42,rec:.4,ui:.34,no:.5,swish:.14,flip:.22,pick:.52,step:.46};
  /* 一段里并排几个版本：[几个, 每个几秒] */
  static SL={zz:[6,.17],qiang:[4,1.7],ge:[3,.2],dun:[3,.62],yin:[6,1.15],gua:[5,.24],lin:[8,.36],shi:[4,.34],gu:[3,1.2],zg:[4,.5],fang:[4,.24],zhu:[4,.14],ke:[4,.14],fan:[3,.34]};
  static SR={wu:16000,si:24000,ga:24000,yin:24000,shen:12000,man:16000,qiang:32000,qc:32000,sheng:24000,dun:32000,gd:32000,hl:32000,duan:32000,hong:32000,lin:32000,shi:32000,zhang:32000,luo:32000,suo:24000,gu:32000,cha:32000,zl:32000};
  static NV={x:1,stop(){}};
  constructor(o){this.o=o=o||{};this.on=true;this.hid=false;this.want=false;this.c=null;this.kick=-1e9;this.D={};this.B={};this.V=new Set();this.ix={};this.gp={};this.dr=this.sw=null;this.ck={t:0,e:0,n:0,a:[]};this.yl=this.bt=-9;this.wn=this.bn=0;this.qt=false;this.qs=0;
    this.q=['ke','fang','zz','ir','qiang','ling','ding','du','da','si','ga','qc','sheng','dun','ge','zh','yin','shen','gua','lin','shi','duan','man','hong','gd','hl','zhang','mu','fan','zhu','silk','wu','zg','gu','cha','zl','zhen','luo','suo'].map(k=>({k}));if(o.ctx)this._init(o.ctx);else this.tm=setTimeout(()=>this.warm(),300)}
  /* 有空就先算一点，一次最多三四毫秒。载入后自己开始，这里不开声音 */
  warm(){const D=()=>this.c&&Object.keys(this.D)[0];if(this.o.ctx||!this.q.length&&!D())return;clearTimeout(this.tm);
    this.tm=setTimeout(()=>{const k=D(),t0=performance.now();let a=t0,mx=0;if(k){if(this.B[k])delete this.D[k];else this.buf(k);if(k==='ir')this._ir()}  // 先装好，要响的时候不用搬
    else while(this.q.length&&a-t0+mx<3){const j=this.q[0];j.g=j.g||SSnd.MK[j.k](SSnd.kit(0,SSnd.SR[j.k]));const r=j.g.next(),b=performance.now();mx=Math.max(mx,b-a);a=b;if(r.done){this.q.shift();this.D[j.k]=r.value;if(this.c)break}}this.warm()},12)}
  /* 还没算好：排到最前面，这一次先不出声，也不卡画面 */
  _rd(...ks){let ok=true;if(!this.o.ctx)for(const k of ks)if(!this.B[k]&&!this.D[k]){ok=false;const i=this.q.findIndex(j=>j.k===k);if(i>0)this.q.unshift(this.q.splice(i,1)[0])}if(!ok)this.warm();return ok}
  /* 拿一段算好的（离线量的时候当场算完） */
  buf(k){if(this.B[k])return this.B[k];const sr=k==='ir'?this.c.sampleRate:SSnd.SR[k]||48000,ok=k!=='ir'||sr>44000&&sr<48001;let d=this.D[k];  // 44.1k 的机器用同一份回音
    if(!d||!ok){const i=this.q.findIndex(j=>j.k===k),j=i<0?{}:this.q.splice(i,1)[0],g=ok&&j.g||SSnd.MK[k](SSnd.kit(this.o.seed,sr));let r;do r=g.next();while(!r.done);d=r.value}
    const b=this.c.createBuffer(d.length,d[0].length,sr);d.forEach((x,h)=>b.getChannelData(h).set(x));delete this.D[k];return this.B[k]=b}
  _init(c){this.c=c;const G=g=>{const n=c.createGain();n.gain.value=g;return n};
    const m=this.m=G(this.on?1:0),cp=c.createDynamicsCompressor(),lm=c.createDynamicsCompressor(),sh=c.createWaveShaper();
    cp.threshold.value=-16;cp.knee.value=12;cp.ratio.value=2.2;cp.attack.value=.012;cp.release.value=.22;
    lm.threshold.value=-3;lm.knee.value=0;lm.ratio.value=20;lm.attack.value=.001;lm.release.value=.09;  // 限幅
    for(const p of[cp.attack,lm.attack]){const v=p.value;p.setValueAtTime(1,0);p.setValueAtTime(v,.07)}  // 刚开机会压住半秒，跳过去
    const n=2049,cv=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1)*2-1,a=Math.abs(x);cv[i]=Math.sign(x)*(a<.6?a:.6+.2*Math.tanh((a-.6)/.2))}sh.curve=cv;  // 最后一道保险：到不了 0.8，不会破音
    this.gt=G(1);m.connect(cp);cp.connect(lm);lm.connect(this.gt);this.gt.connect(sh);sh.connect(c.destination);  // 总闸：静的时候整个关掉
    this.hm=G(this.on?1:0);this.hm.connect(lm);  // 手上的动作：不经过压缩，早六毫秒
    this.xm=G(this.on?1:0);this.xm.connect(sh);  // 塔砸到桌子、大鼓走这条：连限幅都不过，最快、最重
    this.ag=G(0);this.ag.connect(m);
    this.rv=c.createConvolver();this.rv.normalize=false;this.rg=G(1);this.rv.connect(this.rg);this.rg.connect(m);this._bus();this.o.ctx?this._ir():setTimeout(()=>this._ir(),90);this.warm()}
  _ir(){if(!this.rv.buffer&&this._rd('ir'))this.rv.buffer=this.buf('ir')}  // 回音还没算好就先没有
  /* d 直接听到的，w 回音，h 直进限幅，e 最重的那几下，c 砖头碰砖头（大声的来了就让一让），y 塔在晃，z 手上那块在磨；P 是左到右五条线，轻便的声音公用 */
  static BK='dwhecyz';
  _bus(){const c=this.c,b={n:0};for(const k of SSnd.BK)b[k]=c.createGain();b.d.connect(this.m);b.e.connect(this.xm);b.w.connect(this.rv);b.h.connect(this.hm);b.c.connect(b.h);b.y.connect(b.d);b.z.connect(b.h);const w=c.createGain();w.gain.value=.1;b.c.connect(w);w.connect(b.w);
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
      try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch(e){}  // iPhone 拨到静音也放得出来
      c.resume().catch(()=>{});if(!this.ls){this.ls=1;for(const e of['pointerup','touchend','click','keydown'])window.addEventListener(e,()=>this.start(),{capture:true,passive:true})}  // 来电打断之后，点一下屏幕就接回来
      if(this.want)this.amb(true)}catch(e){this.c=null}}
  set(on){this.on=!!on;if(on){if(this.c||this.kick>0)this.start();const c=this.c;if(c){for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(1,c.currentTime,.02);if(this.want)this.amb(true)}}
    else if(this.c){const c=this.c;for(const n of[this.m,this.hm,this.xm])n.gain.setTargetAtTime(0,c.currentTime,.02);setTimeout(()=>{if(!this.on&&!this.o.ctx)c.suspend().catch(()=>{})},300)}}
  hidden(b){this.hid=!!b;const c=this.c;if(!c||this.o.ctx)return;if(b)c.suspend().catch(()=>{});else if(this.on){this.kick=performance.now();c.resume().catch(()=>{});if(this.want&&!this.as)this.amb(true)}}
  /* ---------- 发声：每个声部记住自己的零件，响完拆掉 ---------- */
  _go(srcs,ns,end,k){const b=this.b,v={k,b,end,stop:(d=.06)=>{if(v.x)return;v.x=1;const t=this.t;v.f.gain.cancelScheduledValues(t);v.f.gain.setTargetAtTime(0,t,d/5);for(const s of srcs)try{s.stop(t+d*1.6)}catch(e){}}};b.n++;this.V.add(v);let left=srcs.length;
    for(const s of srcs)s.onended=()=>{if(--left)return;v.x=1;for(const n of ns)n.disconnect();this.V.delete(v);if(!--b.n&&b.X)for(const n of b.ns)n.disconnect()};return v}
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
  /* 轻便的一声（叠砖、碰撞用）：只有两个零件，左右走公用的五条线。i 第几个版本 */
  _q(k,t,g,r,p,i,S){if(!this._rd(k))return SSnd.NV;const c=this.c,s=c.createBufferSource(),f=c.createGain(),L=SSnd.SL[k],n=i==null?this._nx(k,L[0]):i;s.buffer=this.buf(k);s.playbackRate.value=r;f.gain.value=g;s.connect(f);f.connect(this.b.P[Math.round((p+1)*2)]);s.start(t,n*L[1],L[1]-.001);const v=this._go([s],[s,f],t+L[1]/r,k);v.f=f;v.g=g;v.t=t;v.S=S;return v}
  /* 照着谱子放：L=[[第几秒, 做什么]…]，t 是开头，ok 还要不要。快到了才装，一次最多四样，不卡画面；切到后台就等着 */
  _song(L,t,ok){L.sort((a,b)=>a[0]-b[0]);if(this.o.ctx){for(const e of L)e[1]();return}let i=0,w=0;const g=()=>{if(!ok()||w>400)return;if(!this.live()){w++;setTimeout(g,150);return}const n=this.c.currentTime-t;let z=0;while(i<L.length&&L[i][0]<n+.32&&z<4){L[i++][1]();z++}if(i<L.length)setTimeout(g,z>3?6:Math.max(16,(L[i][0]-n-.3)*1e3))};g()}
  /* ---------- 叠塔：第 i 块在 .10+1.30*(i+1)/n 秒落下，越叠越高、越来越响；1.46 秒「锵」。提早七毫秒放，因为限幅会慢六毫秒 ---------- */
  build(n=36){if(!this._big()||this._gap('bu',.3))return;n=n|0||36;n=n<1?1:n>60?60:n;this._off('u',.03);const id=++this.bn,t=this.c.currentTime-.007,G=SSnd.G,R=this._r,L=[];
    for(let i=0;i<n;i++){const x=(i+1)/n,a=.1+1.3*x;L.push([a,()=>this._q('zz',t+a,G.zz*(.45+.55*x)*(i%3===2?1.15:1)*R(.9,1.06),Math.pow(2,(-5+13*x)/12)*R(.985,1.015),(i%3-1)*.4,null,'u')])}
    L.push([1.45,()=>{const b=this.b;this.play('dun',{t:t+1.46,g:G.put*.8,r:1.12,to:b.h,w:.1}).S='u';this.play('qc',{t:t+1.46,g:G.qc*.6,to:b.h,w:.1}).S='u';this.play('qiang',{t:t+1.46,i:1,r:.8909,g:G.free*.8,to:b.h,w:.16,D:[.5,.2]}).S='u'}]);this._song(L,t,()=>this.bn===id)}
  /* ---------- 轮到你：小铜铃一声 ---------- */
  ready(){if(!this._big()||this._gap('re',.03))return;this.play('ling',{g:SSnd.G.ready,r:this._r(.997,1.003),to:this.b.h,w:.1})}
  /* ---------- 敲一块砖。l 0：叮——；1：笃。同一条余音，压得越紧收得越快、越暗、越低，所以中间是慢慢变的。前一下的余音马上收，不会混在一起 ---------- */
  knock(l=0,p=0){if(!this._big()||this._gap('kn',.04))return;l=this._k(l);p=this._p(p)*.7;this._off('n',.04);const t=this.t,G=SSnd.G,h=this.b.h,T=1.02*Math.pow(.12,l),e=1/(1/T-1/1.52)/6.9;
    this.play('ding',{t,g:G.ding*(1-.52*l),r:1-.24*l,f:l<.02?0:15000*Math.pow(.07,Math.pow(l,.8)),D:[.004,e],p,to:h,w:.05*(1-l)}).S='n';this.play('du',{t,g:G.du*(.12+.88*Math.pow(l,.85)),r:1.12-.12*l,p,to:h,w:.01}).S='n'}
  /* 手指按住 */
  grab(l=0,p=0){if(!this._big()||this._gap('gr',.05))return;l=this._k(l);this.play('da',{g:SSnd.G.da,r:1.12-.3*l,f:7000-4500*l,p:this._p(p)*.7,to:this.b.h,w:.03})}
  /* ---------- 抽：金属磨金属。每一格都叫，跟着 v（多快）、l（多紧）走。v=0 三十毫秒里收掉；忘了叫，八分之一秒后自己收 ---------- */
  drag(v,l=0,p=0){v=+v||0;v=v<0?0:v>5?5:v;let D=this.dr;const c=this.c;if(v<.015){if(D&&!D.q){D.q=1;const t=c.currentTime,g=D.g.gain;g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.0045)}return}
    if(!this._ok())return;const t=c.currentTime;if(D&&(D.a.x||D.b.x||t-D.l>.5))D=this.dr=null;if(D){if(!D.q&&t-D.l<.013)return}else{if(!this._rd('si','ga'))return;D=this.dr=this._dg()}
    l=this._k(l);p=this._p(p);D.l=t;D.q=0;const x=Math.min(1,v/3.2),s=SSnd.G.drag*Math.pow(x,.55),g=D.g.gain,T=(p,a,q)=>p.setTargetAtTime(a,t,q);g.cancelScheduledValues(t);T(g,s,.012);g.setTargetAtTime(0,t+.125,.012);
    T(D.a.f.gain,.52*Math.sqrt(1-l)+.03,.02);T(D.b.f.gain,1.06*Math.pow(l,.85),.02);T(D.a.s.playbackRate,.74+.13*v,.03);T(D.b.s.playbackRate,.62+.2*v,.03);T(D.f.frequency,(1-.55*l)*(3600+2600*v),.03);if(D.p)T(D.p.pan,p*.7,.03);D.a.s.stop(t+.7);D.b.s.stop(t+.7)}
  _dg(){const c=this.c,g=c.createGain(),f=this._bq('lowpass',.6,4000),p=c.createStereoPanner?c.createStereoPanner():null,ns=[g,f];g.gain.value=0;f.connect(p||g);if(p){p.connect(g);ns.push(p)}g.connect(this.b.z);return{g,f,p,a:this._loop('si',f,'z',this._r(0,2.5)),b:this._loop('ga',f,'z',this._r(0,3.3),ns),l:0,q:0}}
  /* 卡住的砖突然滑开 */
  slip(l=.5,p=0){if(!this._big()||this._gap('sp',.05))return;l=this._k(l);this.play('ge',{g:SSnd.G.ge*(.72+.28*l),r:this._r(.96,1.04)*(1.14-.24*l),p:this._p(p)*.6,to:this.b.h,w:.06})}
  /* ---------- 整块抽出来，第 k 块：一块比一块高一个音，走两个八度，之后在最高五个音里绕。后面一道往上的风 ---------- */
  free(k=1,p=0){if(!this._big()||this._gap('fr',.08))return;k=Math.max(1,k|0);p=this._p(p)*.5;this.drag(0);this._off('k',.03);const t=this.t,G=SSnd.G,h=this.b.h,i=k<=11?k-1:6+(k-12)%5,f=523.25*Math.pow(2,[0,2,5,7,9][i%5]/12+(i/5|0)),j=f<720?0:f<1100?1:f<1450?2:3;
    this.play('qc',{t,g:G.qc*(1-.012*i),r:1+.02*i,p,to:h,w:.1});this.play('qiang',{t,i:j,r:f/[587.33,880,1318.51,1760][j],g:G.free*[1,1,.9,.8][j],p:p*.6,to:h,w:.2});this.play('sheng',{t:t+.03,g:G.sheng,r:1+.012*i,p:p*.5,w:.12})}
  /* 落在塔顶 */
  put(v=.8){if(!this._big()||this._gap('pu',.05))return;v=+v||.8;v=v<.3?.3:v>1.3?1.3:v;const x=v/1.2;this.play('dun',{g:SSnd.G.put*Math.pow(x,.7),r:this._r(.98,1.02)*(1.08-.1*x),f:x>.85?0:3000+8000*x,to:this.b.h,w:.12})}
  /* ---------- 塔在晃。每一格都叫：底是低低的共振，上面一声一声「嘎……吱……」，越晃越密、越低、越近。小于 .05 没有声音 ---------- */
  sway(x){x=this._k(x);let W=this.sw;if(x<.05){if(W){this._off('y',.07);this.sw=null}return}if(!this._ok())return;const t=this.c.currentTime,G=SSnd.G,R=this._r;if(!W||t-W.l>.5)W=this.sw={x:x*.6,l:t,u:0,v:W&&W.v,n:Math.max(t+R(.02,.1),this.yl+1.1*(1-x)+.3)};
    const dt=Math.min(.1,Math.max(0,t-W.l));W.l=t;if(x>W.x+.14)W.n=Math.min(W.n,t+.03);W.x+=(x-W.x)*(1-Math.exp(-dt/(x>W.x?.07:.16)));const e=W.x;
    if(t>W.u){W.u=t+.05;if((!W.v||W.v.x)&&this._rd('shen'))W.v=this._loop('shen',this.b.y,'y',R(0,5));const v=W.v;if(v&&!v.x){const p=v.f.gain;p.cancelScheduledValues(t);p.setTargetAtTime(G.shen*Math.pow(e,1.1),t,.07);p.setTargetAtTime(0,t+.25,.05);v.s.playbackRate.setTargetAtTime(.86+.26*e,t,.15);v.s.stop(t+1)}}
    if(t>W.n-.02){const a=Math.max(this.t,W.n),p=R(-.6,.6),i=this._nx('yin',6);this.play('yin',{t:a,i,g:G.yin*(.22+.78*e)*R(.75,1.05)*(i>3?.45:1),r:R(.92,1.1)*(1.12-.3*e),p,to:this.b.y,w:.12}).S='y';if(e>.5&&Math.random()<.5)this.play('ge',{t:a+R(.05,.3),g:G.ge*.42*e*R(.6,1),r:R(.6,.8),f:2600,p:-p,to:this.b.y,w:.14}).S='y';  // 晃得厉害：里面「咯」一声
      this.yl=t;W.n=t+(1.5*Math.pow(1-e,1.5)+.36)*R(.7,1.35)}}
  /* ---------- 放稳了：三个音往上，编钟轻轻一点 ---------- */
  safe(){if(!this._big()||this._gap('sf',.2))return;const t=this.t,G=SSnd.G.safe;[[0,880,.75],[.09,1046.5,.85],[.18,1396.91,1]].forEach(([d,f,g],i)=>{this.play('zh',{t:t+d,g:G*g,r:f/880,D:[i<2?.1:.16,i<2?.07:.09],p:[-.2,.2,0][i],to:this.b.h,w:.14})})}
  /* ---------- 剩五秒。k 5 到 1：一下比一下重；三以后中间多敲几下，越来越急 ---------- */
  tick(k=5){if(!this._big()||this._gap('ti',.12))return;k=k|0;k=k<1?1:k>5?5:k;this._off('k',.02);const t=this.t,G=SSnd.G.gua,i=5-k,x=i/4,h=this.b.h,z=(d,g,r)=>{this.play('gua',{t:t+d,i,g:G*g,r,to:h,w:.08}).S='k'};z(0,.62+.38*x,1+.05*i);for(const[d,g]of[[],[],[[.5,.4]],[[.5,.45],[.75,.4]],[[.25,.4],[.5,.5],[.75,.62]]][i])z(d,g,1.08+.05*i)}
  /* ---------- 时间到：桌子被大鼓震，整座塔哗啦一下。k 越大越重 ---------- */
  quake(k=1){if(!this._big()||this._gap('qu',.2))return;k=k|0;k=k<1?1:k>5?5:k;this._off('k',.02);this._off('qk',.12);const t=this.t,G=SSnd.G,b=this.b,x=(k-1)/4;this._dk('d',.6,.12,.2);this.play('gd',{t,g:G.gd*(.62+.38*x),r:1.06-.1*x,to:b.e,w:.1}).S='qk';this.play('hl',{t,g:G.hl*(.5+.5*x),r:this._r(.96,1.04),f:x>.9?0:4500+9000*x,to:b.h,w:.12}).S='qk'}
  /* ---------- 塔开始倒：嘎——啷，其他的马上收掉，只剩风和两下心跳。等 crash 来；没有来，三秒自己收 ---------- */
  break_(){if(!this._big()||this._gap('br',.4))return;const t=this.t;this.dr=this.sw=null;this.bt=t;this.wn++;this.bn++;for(const v of[...this.V])v.stop(.03);const r=this.rg.gain,a=this.ag.gain,A=this.as?SSnd.G.amb:0;for(const p of[r,a])p.cancelScheduledValues(t);r.setTargetAtTime(.1,t,.012);r.setTargetAtTime(1,t+.5,.12);a.setTargetAtTime(A*.3,t,.03);a.setTargetAtTime(A,t+3,.5);
    this.play('duan',{t,g:SSnd.G.duan,to:this.b.h,w:.12}).S='r';this.play('man',{t,g:SSnd.G.man,D:[2.75,.07]}).S='r'}
  /* ---------- 塔砸到桌子：全场最重。碰撞的声音先让一让，过一下再回来 ---------- */
  crash(e=1){if(!this._big()||this._gap('cr',.35))return;e=+e||1;e=e<.3?.3:e>1?1:e;this.bt=-9;this.drag(0);this.sway(0);for(const s of'rky')this._off(s,.03);this._off('cr',.05);const t=this.t,b=this.b,r=this.rg.gain,a=this.ag.gain,x=(e-.3)/.7;for(const p of[r,a])p.cancelScheduledValues(t);r.setTargetAtTime(1,t,.004);a.setTargetAtTime(this.as?SSnd.G.amb:0,t+.8,.5);
    this._dk('c',.22,.16,.14);this._dk('d',.5,.25,.3);b.e.gain.cancelScheduledValues(t);b.e.gain.setValueAtTime(1,t);this.play('hong',{t,g:SSnd.G.crash*(.62+.38*x),r:1.07-.07*x,f:x>.85?0:3200+9000*x,to:b.e,w:.1}).S='cr'}
  /* ---------- 一块砖撞一次叫一次，一秒可能八十次。力气账 e：刚刚很响，小声的反正听不见，不放；同一格里最多三下，错开几毫秒；同时最多十个，多了收掉最小声的。break_ 到 crash 之间时间是慢的：小声、低沉，一秒后慢慢回来 ---------- */
  clank(v,s=0,p=0){v=this._k(v);if(v<.03||!this._ok())return;const K=this.ck,t=this.t,dt=t-K.t,R=this._r;if(dt>.001||dt<0){K.n=0;K.e*=dt<0?0:Math.exp(-dt/.07);K.t=t}if(K.n>2||v<K.e*.42)return;const st=(+s||0)>.5,k=st?'shi':'lin',u=t-this.bt,z=u<3?u<1?0:Math.min(1,u*2-2):1,sl=u<3?.28+.4*z:1,g=SSnd.G[k]*Math.pow(v,.8)/(1+.35*K.e)*sl;
    const A=K.a=K.a.filter(w=>!w.x&&w.end>t);if(A.length>8){let j=0,m=9;A.forEach((w,i)=>{const h=w.g*Math.exp((w.t-t)/.09);if(h<m){m=h;j=i}});if(m>g*.7)return;A[j].stop(.012);A.splice(j,1)}
    const w=this._q(k,t+(K.n?K.n*.0045+R(0,.003):0),g,(st?R(.84,1.22):R(.76,1.34))*(1.1-.18*v)*(.6+.4*z),this._p(p)*.9,st?null:(v>.42?4:0)+(Math.random()*4|0),'c');K.n++;K.e=Math.min(1.5,K.e+v*.5);if(!w.x||w.f)A.push(w)}
  /* 「塌了」盖章落下 */
  lose(){if(!this._big()||this._gap('lo',.2))return;for(const k of'ec')this._dk(k,.3,.32,.2,.006);this.play('zhang',{g:SSnd.G.lose,to:this.b.h,w:.12})}
  /* ---------- 赢了：小鼓滚起来「仓！」，唢呐一声长的，金砖答两下；再唱两句，滚上去，最后一声 ---------- */
  static W=(()=>{const q=.155,O=.552,a=O+8*q,b=a+8*q,c=b+8*q,e=c+6*q;return{q,O,a,b,c,e,N:[[O,4.7*q,84],[a,2.6*q,86],[a+3*q,2.6*q,84],[a+6*q,1.7*q,81],[b,.85*q,84],[b+q,.85*q,86],[b+2*q,3.6*q,89],[b+6*q,.9*q,86],[b+7*q,.9*q,84],[c,.85*q,81],[c+q,.85*q,84],[c+2*q,.85*q,86],[c+3*q,.85*q,89],[c+4*q,1.9*q,91],[e,1.75,89]]}})();
  /* 赢和破纪录共用：s 放一样，Z 编钟，C 仓（鼓、镲一起），J 金砖 */
  _band(t,G){const R=this._r,s=(d,k,g,r,o)=>{const v=this.play(k,Object.assign({t:t+d+(k==='suo'?0:R(0,.002)),g:G*g,r:r||1,w:.16},o));v.S='w';return v},Z=(d,g,...F)=>{for(const f of F)s(d,f>470?'zh':'zl',g,f/(f>470?880:220),{D:[.7,.3],w:.24})},C=(d,g,D,to)=>{s(d,'zhen',g,1,{D,to});s(d,'cha',g*.42,1,{D:D||[.4,.24],to})},J=(d,g,r=1)=>s(d,'dun',g,r,{to:this.b.h,w:.12});return{s,Z,C,J}}
  win(){if(!this._big()||this._gap('wi',2))return;this.drag(0);this.sway(0);for(const s of['r','k','cr','w'])this._off(s,.3);const{q,O,a,b,c,e}=SSnd.W,t=this.t,id=++this.wn,L=[],{s,Z,C,J}=this._band(t,SSnd.G.win),A=(d,f)=>L.push([d,f]);
    A(0,()=>s(0,'suo',.62,1,{t,w:.2}));[0,.1,.19,.27,.335,.39,.435,.475,.51].forEach((d,j)=>A(d,()=>{s(d,'zg',.2+.06*j,.92+.02*j,{p:j&1?.3:-.3});if(j&1)s(d+.004,'cha',.08+.02*j,1.05,{D:[.05,.02],p:-.2})}));
    A(O,()=>C(O,1.5,null,this.b.h));A(O,()=>{s(O,'luo',.6,.88,{D:[1,.4]});J(O,1,.9)});A(O,()=>Z(O,.22,174.61,349.23,523.25,698.46));A(O+6*q,()=>{J(O+6*q,.5);s(O+6*q,'gu',.4)});A(O+7*q,()=>{J(O+7*q,.6,1.06);s(O+7*q,'gu',.5)});
    for(const[x,F]of[[a,[293.66,440]],[a+3*q,[261.63,523.25]],[a+6*q,[220,440]]]){A(x,()=>{s(x,'gu',.62,1,{D:[.25,.12]});s(x,'cha',.2,1.03,{D:[.08,.05]});Z(x,.17,...F)});A(x+q,()=>{s(x+q,'zg',.3,1,{p:.3});if(x<a+6*q)s(x+1.5*q,'zg',.24,1.04,{p:-.3})})}
    A(b,()=>{s(b,'gu',.5,1.05,{D:[.15,.08]});Z(b,.15,523.25)});A(b+q,()=>{s(b+q,'gu',.55,1.05,{D:[.15,.08]});Z(b+q,.16,587.33)});A(b+2*q,()=>C(b+2*q,.66,[.35,.12]));A(b+2*q,()=>{s(b+2*q,'luo',.36,1.1,{D:[.4,.2]});J(b+2*q,.6,1.05);Z(b+2*q,.2,349.23,698.46)});for(const[i,g]of[[4,.4],[4.5,.3],[5,.5],[6,.6],[6.5,.4],[7,.7],[7.5,.5]])A(b+i*q,()=>{s(b+i*q,'gu',.6*g,1,{D:[.15,.08]});if(i===6||i===7)Z(b+i*q,.15,i<7?587.33:523.25)});
    for(let j=0;j<18;j++)A(c+j*q/3,()=>s(c+j*q/3,'zg',.15+.035*j,1+.012*j,{p:j&1?.3:-.3}));[440,523.25,587.33,698.46,783.99].forEach((f,j)=>A(c+j*q,()=>{Z(c+j*q,.17,f,f/2);s(c+j*q,'cha',.08+.05*j,1.05,{D:[.08,.04]})}));
    A(e,()=>C(e,.85));A(e,()=>{s(e,'luo',.85,.8,{D:[2,.45]});J(e,.55,.86)});A(e,()=>Z(e,.22,174.61,349.23,523.25));A(e,()=>Z(e,.2,698.46,880,1046.5));[[3,.5],[4,.4],[4.5,.4],[5,.6],[6,.5],[7,.6],[7.5,.5],[8,.75],[8.5,.6],[9,.85]].forEach(([i,g])=>A(e+i*q,()=>s(e+i*q,'gu',.6*g,1,{D:[.2,.1]})));A(e+10*q,()=>{C(e+10*q,.7,[.3,.14]);J(e+10*q,.4)});A(e+10*q,()=>{s(e+10*q,'luo',.36,.95,{D:[.5,.2]});Z(e+10*q,.2,349.23,698.46)});this._song(L,t,()=>this.wn===id)}
  /* ---------- 破了自己的纪录：小鼓滚起来，.56 秒一声大的（跟 win 同一个时刻），金砖四个音往上，再一声 ---------- */
  record(){if(!this._big()||this._gap('rc',1))return;this._off('w',.1);const t=this.t,id=++this.wn,L=[],{s,Z,C,J}=this._band(t,SSnd.G.rec),A=(d,f)=>L.push([d,f]),T=.552;[0,.13,.24,.33,.4,.46,.505].forEach((d,j)=>A(d,()=>s(d,'zg',.3+.09*j,.98+.03*j,{p:j&1?.3:-.3})));A(T,()=>C(T,1.5,[.6,.26],this.b.h));A(T,()=>{s(T,'luo',.62,.92,{D:[1.1,.42]});J(T,1,.92)});A(T,()=>Z(T,.22,174.61,349.23,523.25));
    [523.25,587.33,698.46,880].forEach((f,j)=>{const d=T+.14+.12*j;A(d,()=>{s(d,'qiang',.42,f/880,{i:1,D:[.25,.14],to:this.b.h,p:j&1?.25:-.25});s(d,'zg',.3+.08*j,1.1+.03*j)})});const z=T+.64;A(z,()=>C(z,1,[.6,.3]));A(z,()=>{s(z,'luo',.5,1.15,{D:[1,.4]});s(z,'gu',.6);Z(z,.24,523.25,1046.5,1396.91)});A(z,()=>s(z,'qiang',.5,.7937,{i:3,to:this.b.h}));this._song(L,t,()=>this.wn===id)}
  /* ---------- 一般按钮：木头和玉，小声 ---------- */
  ui(){if(this._no('ui',.03))return;const t=this.t,G=SSnd.G.ui;this.play('ke',{t,g:G,r:this._r(.96,1.04),to:this.b.h});this.play('fang',{t:t+.003,g:G*.3,r:1.3,to:this.b.h})}
  no(){if(this._no('no',.05))return;this.play('mu',{g:SSnd.G.no,to:this.b.h,w:.05})}
  /* 换画面：上一个画面还在响的（叠塔、风、倒塌、锣鼓）慢慢收掉 */
  swish(){if(this._no('si',.05))return;this.wn++;this.bn++;this.bt=-9;for(const s of['u','r','cr','w'])this._off(s,.4);this.play('silk',{g:SSnd.G.swish,r:this._r(1.35,1.5)})}
  flip(){if(this._no('fp',.06))return;this.play('fan',{g:SSnd.G.flip,r:this._r(.94,1.08),w:.06})}
  pick(){if(this._no('pi',.03))return;this.play('fang',{g:SSnd.G.pick,r:this._r(.95,1.06),to:this.b.h,w:.06})}
  step(){if(this._no('st',.025))return;this.play('zhu',{g:SSnd.G.step,r:this._r(.96,1.05),to:this.b.h,w:.04})}
  /* ---------- 静：五十毫秒内连回音一点都不剩。这时候小声的都不出声；大事照样放行，或 1.2 秒后自己醒 ---------- */
  hush(){this.dr=this.sw=null;this.bt=-9;this.wn++;this.bn++;this.qt=true;this.qs=this.c?this.c.currentTime:0;if(!this.live())return;const t=this.t,b=this.b,F=p=>{p.cancelScheduledValues(t);p.setTargetAtTime(0,t,.0055);p.setValueAtTime(0,t+.04)};F(this.gt.gain);for(const k of SSnd.BK)F(b[k].gain);F(this.rg.gain);F(this.ag.gain);this.still=true;this.cl=true;b.X=1;for(const v of[...this.V])v.stop(.03);this._bus()}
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
      yield;for(let i=0;i<24;i++){if(i%(Y*2)===Y)yield;const F=f*(5.8+i*.68+U(-.3,.3));mode(d,t,F,g*.46*pow(5.8*f/F,.9)*U(.4,1.2)*exp(-F*F/hd/hd/6),T*.4/(1+F/800)*U(.7,1.2),{gl:.05,gt:.02,a:.0007,p,c:i&1})}  // 再往上密密一片，又短又轻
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
    /* 并排的几个版本各自收尾 */
    cut=function*(d,[N,L],fd=.012,q=0){for(let s=0;s<N;s++)yield*lvl(d,round(s*L*SR),min(d[0].length,round((s+1)*L*SR)),fd*SR|0,.95,q);return d},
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
    return{SR,rn,U,buf,wob,flt,mode,ms,bank,burst,nw,lop,skin,stick,sub,lvl,norm,end,cut,ev,tap,thud,bar,mix,wrap}}
  /* 一面大铜锣的共振。低的一个一个写，往上密密一片；越高的越晚才涌出来（力气从低的一层一层传上去），也越快散掉。F 大小，B 涌得多慢，L 散得多慢，n 上面几个，br 多亮 */
  static gong(k,F,{B=1,L=1,n=300,br=1,lo=1,top=12500}={}){const U=k.U,{pow}=Math,M=[],add=(f,a)=>{const h=f/1000;M.push([f,a*U(.6,1.25),L*12/(1+pow(h/1.6,1.05))*U(.75,1.15),.002+B*.045*pow(h,.95)*U(.75,1.3),U(-1,1)*Math.min(.85,.12+h*.6),U(1.5,5)*(1+h),U(.2,.6)])};
    for(const[f,a]of[[41,.2],[62,.35],[88,.5],[107,.65],[131,.85],[162,1],[183,.7],[203,.95],[235,.75],[262,1],[285,.65],[303,.95],[338,.75],[371,.8],[404,.7],[446,.8],[489,.65],[531,.7]])add(f*F,a*lo);
    for(let i=0;i<26;i++)add((235+(i+U(0,1))*14.5)*F,.2*(lo+br));  // 中间补密，跟上面那一片接得起来
    for(let i=0;i<n;i++){const f=560*pow(top/560,(i+U(0,1))/n)*F,o=Math.log2(f/3400)/.95;add(f,br*.5*(1-.3*Math.exp((560-f/F)/300))*(1+.5*Math.exp(-o*o))/(1+pow(f/12000,2)))}return M}
  /* ---------- 每样东西怎么算。每个 yield 之间只算一毫秒左右 ---------- */
  static MK=(()=>{const{min,max,pow,exp,sin,cos,sqrt,tanh}=Math;return{
    /* 房间的回音：石头大厅，硬硬的几面墙先弹回来，尾巴比木头房间长一点 */
    *ir(k){const sr=k.SR,T=1.05,n=T*sr|0,d=k.buf(T,2),q=1-exp(-6.28*3200/sr),p=1-exp(-6.28*240/sr);for(let h=0;h<2;h++){const c=d[h];let a=0,b=0;
        for(let i=0;i<n;i++){const t=i/sr,x=k.rn();a+=(x-a)*p;b+=(x-b)*q;c[i]=((b-a)*exp(-t*5.4)+a*.55*exp(-t*4.6)+(x-b)*.34*exp(-t*13))*(1-exp(-t/.028))*.5;if((i&8191)===0)yield}
        for(const[t,g,f]of h?[[.0094,.82,1],[.0157,.62,.9],[.0262,.56,.7],[.0391,.44,.6],[.0587,.36,.5],[.0913,.25,.4]]:[[.0081,.84,1],[.0181,.6,.9],[.0239,.57,.7],[.0428,.42,.6],[.0551,.38,.5],[.0982,.25,.4]]){const i0=t*sr|0,m=sr*.0008/f|0;let y=0;for(let i=0;i<m*5;i++){y+=(k.rn()-y)*min(1,f*1.1);c[i0+i]+=y*g*2/sqrt(1/f)*exp(-i/m)}}
        let E=0;for(let i=0,m=sr*.35|0;i<m;i++)c[n-1-i]*=i/m;for(let i=0;i<n;i++)E+=c[i]*c[i];E=1/sqrt(E);for(let i=0;i<n;i++)c[i]*=E}return d},
    *wu(k){const d=k.buf(7.3,2);yield*k.lop(d,[[92,.7,.9,1,5,.6,.15],[205,.7,.7,1,6,.7,.2],[460,.8,.3,1,7,.8,.25],[1050,.9,.08,1,8,.9,.25],[2700,.8,.02,2,10,1,.2]]);return yield*k.norm(d)},
    /* 金砖叠金砖：很短的「哒」，硬、实，一块一块分得开 */
    *zz(k){const U=k.U;return yield*k.ev('zz',1,.04,1.6,function*(d,t,s){k.tap(d,t,.9,.95);k.bar(d,t,U(980,1180),.62,.12,.9);yield;k.thud(d,t,.5,1.45,.05);const u=U(.007,.012);k.tap(d,t+u,.3,.9);k.bar(d,t+u,U(1250,1500),.2,.08,.9,0,5)})},
    /* 小铜铃，一声就停：两个差一点点的音慢慢晃，上面几个音不成倍数，所以是铃，不是哔声 */
    *ling(k){const d=k.buf(.95,2);for(const[x,g,T,p]of[[1,.8,.8,-.1],[1.0038,.45,.74,.2],[2.74,.6,.5,.15],[2.757,.35,.44,-.2],[5.2,.34,.26,-.1],[8.3,.16,.13,.1]]){k.mode(d,0,1046.5*x,g*.7,T,{a:.0004,p});yield}k.nw(d,0,.00003,.8);k.burst(d,0,.003,7000,4500,.8,.7,{a:.00006});k.ms(d,0,1,0,.34,[[420,1,.035],[930,.8,.022]],{a:.0003});return yield*k.end(d,.25)},
    /* 松的砖：没有东西压着，整块都在响「叮——」 */
    *ding(k){const d=k.buf(1.4);for(const[x,g,T]of[[1,1,1.5],[1.0031,.42,1.35],[1.51,.2,.6],[2.7,.85,.95],[2.712,.38,.85],[4.06,.26,.5],[5.2,.45,.45],[5.23,.2,.4],[7.95,.2,.2]]){k.mode(d,0,932.33*x,g*.6,T,{a:.0004});yield}k.tap(d,0,.62,1.1);k.thud(d,0,.14,1.9,.05);return yield*k.end(d,.25)},
    /* 紧的砖：上面几百公斤压着，一敲就没了「笃」 */
    *du(k){const d=k.buf(.26);k.ms(d,0,1,0,1,[[158,.5,.1],[226,.9,.11],[331,1.1,.1],[468,1,.085],[668,.7,.06],[952,.4,.038],[1420,.2,.022]],{gl:.1,gt:.01,a:.0007});k.nw(d,0,.0006,.9);k.burst(d,0,.014,1500,700,.8,.8,{a:.0004});k.burst(d,0,.05,520,330,.8,.7,{a:.001});return yield*k.end(d,.04,1.2)},
    /* 手指按上去：很轻的「嗒」 */
    *da(k){const d=k.buf(.16);k.ms(d,0,1,0,.8,[[430,.7,.04],[760,1,.038],[1240,.8,.03],[2050,.5,.02],[3300,.25,.012]],{a:.0004});k.burst(d,0,.006,2600,1700,.8,.8,{a:.0002});k.burst(d,0,.03,900,600,.8,.4,{a:.001});return yield*k.end(d,.03)},
    /* 松的砖滑出来：又细又平的「嘶——」，里面有一点点金属自己的音。一圈 2.6 秒 */
    *si(k){const d=k.buf(2.6);yield*k.lop(d,[[1500,.9,.16,20,160,.35,.06],[3100,1,.42,30,240,.4,.06],[5400,1.1,.8,40,320,.45,.05],[8300,1.3,.7,60,380,.45,.04],[1865,40,.1,3,30,.8,0],[2520,44,.1,3,34,.8,0],[3640,48,.09,4,40,.8,0],[4870,50,.07,4,40,.8,0]]);return yield*k.norm(d)},
    /* 紧的砖：一下卡住一下滑开。慢的时候是「嘎」，快到连成一声就是「吱——」。一圈 3.4 秒 */
    *ga(k){const D=3.4,d=k.buf(D+1.1),b=k.buf(D),L=[[78,6,.5],[131,9,.9],[214,12,1.2],[347,15,1.25],[560,17,1.05],[905,19,.8],[1470,20,.55],[2300,16,.35]],H=[[640,12,.5],[1040,22,1],[1660,26,1.2],[2580,28,.9],[3900,20,.5]];
      for(const[t,T,f0,f1,e,z,u]of[[0,1,31,18,1,0,.84],[.86,.5,205,330,.6,1,1.22],[1.25,.9,22,37,.95,0,1.14],[2,.6,310,190,.62,1,.8],[2.5,1.05,38,17,1,0,.82]])yield*k.stick(d,t,T,x=>f0*pow(f1/f0,x)*(1+.1*sin(x*31+t*7)),x=>e*pow(max(0,sin(3.14159*x)),.4),z?H:L,{up:u,j:z?.07:.32});
      const a=k.wrap(d,D);yield;yield*k.norm(a);yield*k.lop(b,[[420,.8,.5,10,90,.7,.1],[1150,.9,.4,12,120,.7,.1],[2600,1,.3,20,160,.7,.08]]);yield*k.norm(b,.3);for(let i=0;i<a[0].length;i++)a[0][i]+=b[0][i]||0;yield;return yield*k.lvl(a,0,a[0].length,0,.95,2)},
    /* 卡住的砖突然滑开：「咯！」 */
    *ge(k){return yield*k.ev('ge',1,.04,2,function*(d,t,s){const r=[1,1.12,.9][s];k.nw(d,t,.0002,2);k.nw(d,t+.0035,.0003,1.1);k.burst(d,t,.006,3400,1900,.8,1.5,{a:.00008});k.ms(d,t,r,.01,1.2,[[172,.7,.06],[268,1,.07],[415,1.3,.065],[655,1.4,.05],[1020,1.2,.038],[1610,.9,.026],[2540,.5,.018]],{gl:.16,gt:.008,a:.0003});yield;k.bar(d,t,760*r,.35,.16,.9)})},
    /* 整块抽出来那一下：两块金子最后磨开「锵」 */
    *qc(k){const d=k.buf(.5,2),U=k.U;k.tap(d,0,1.5,1.25);k.nw(d,.0012,.00018,1.1);k.burst(d,0,.06,5200,3000,.6,.9,{a:.0002});for(let i=0;i<22;i++){const x=(i+U(0,1))/22,f=620*pow(10.5,x);k.mode(d,0,f,.34*U(.5,1.2)*pow(620/f,.25),(.42-.25*x)*U(.7,1.1),{a:.0004+.003*x,p:U(-.6,.6),c:i&1});if(i%6===5)yield}k.thud(d,0,.7,1.2,.08);return yield*k.end(d,.12,1.4)},
    /* 后面那道亮的音：四个高低，放的时候再微微调 */
    *qiang(k){return yield*k.ev('qiang',2,.35,0,function*(d,t,s){const f=[587.33,880,1318.51,1760][s];for(const[x,g,T,p]of[[.5,.16,.6,0],[1,.8,1.4,-.12],[1.0034,.45,1.3,.22],[1.51,.15,.7,.1],[2.02,.24,.9,.1],[2.76,.72,1.1,.15],[2.773,.42,1,-.2],[3.86,.24,.7,0],[5.4,.5,.7,-.15],[5.431,.26,.62,.25],[6.9,.2,.4,.1],[8.93,.24,.32,.2]]){if(f*x>14000)continue;k.mode(d,t,f*x,g*.6,T*[1.05,1,.92,.85][s],{a:.0006,p});yield}k.burst(d,t,.02,min(6500,f*5),f*3,.8,.4,{a:.0002})})},
    /* 砖飞上去：一道往上的风 */
    *sheng(k){const D=.78,d=k.buf(D,2),n=d[0].length,A=k.flt(),B=k.flt(),w=k.wob(3,14,6);let e=0,p=0;for(let i=0;i<n;i++){if((i&31)===0){const x=i/n;A.set(340*pow(7.5,x),1.5);B.set(900*pow(5,x),1.1);e=pow(sin(3.1416*pow(x,.62)),1.3)*(1+.15*w(x));p=.35*sin(9*x);if((i&4095)===4064)yield}const r=k.rn(),y=(A.bp(r)*2+B.bp(r)*.9)*e;d[0][i]=y*(1-p);d[1][i]=y*(1+p)}return yield*k.end(d,.06)},
    /* 很重的金砖落在塔顶：「咚锵」，坐稳之前再碰两下 */
    *dun(k){const U=k.U;return yield*k.ev('dun',2,.08,2.3,function*(d,t,s){const r=[1,.94,1.07][s];k.nw(d,t,.0009,1.9);k.nw(d,t+.0016,.0005,1.4);k.thud(d,t,1.4,1.05*r,.14);yield;k.burst(d,t,.05,980,400,.6,1.9,{a:.0006});k.tap(d,t,1.4,.85);yield;k.bar(d,t,[790,742,846][s],1.15,.46,.95,-.1);yield;k.bar(d,t+.0006,[1130,1210,1060][s],.75,.36,1,.15);yield;yield*k.sub(d,t,.4,58,62,.03,1.8,.075,.002,.5);
        for(const[u,g]of[[.031,.45],[.052,.22]]){k.tap(d,t+u*r,g,1,U(-.3,.3));k.bar(d,t+u*r,U(950,1300),g*.8,.24,.95,U(-.2,.2),6);k.thud(d,t+u*r,g*.7,1.3,.05);yield}})},
    /* 塔在晃：几百公斤的金属在呻吟。前四个低「嘎……」，后两个高一点「吱……」 */
    *yin(k){const U=k.U;return yield*k.ev('yin',1,.06,2,function*(d,t,s){const h=s>3,T=h?U(.42,.6):U(.6,.95),a=h?U(120,170):U(23,33),b=h?a*U(1.25,1.6):a*U(.4,.6),B=h?[[415,9,.7],[745,15,1],[1190,19,1],[1840,20,.6],[2900,16,.3]]:[[96,6,.55],[163,9,.9],[251,12,1.15],[388,14,1.2],[607,16,1],[960,17,.65],[1520,15,.35]],q=U(.9,1.12),e=U(0,6);
        yield*k.stick(d,t,T,x=>a*pow(b/a,x)*(1+.14*sin(x*17+e)),x=>pow(max(0,sin(3.14159*pow(x,.55))),.8),B.map(([f,w,g])=>[f*q*U(.96,1.04),w,g]),{up:h?U(1.15,1.4):U(.78,.95),j:h?.12:.35})})},
    /* 塔在晃的底：很多窄窄的共振，忽大忽小 */
    *shen(k){const d=k.buf(5.3,2);yield*k.lop(d,[[44,2,.7,1,6,.5,.05],[71,18,.8,1,7,.6,0],[104,24,.9,2,9,.7,0],[139,30,.9,2,10,.7,0],[188,34,.9,2,11,.8,0],[251,36,.85,2,12,.8,0],[337,38,.7,2,13,.9,0],[468,40,.5,3,14,.9,0],[623,40,.34,3,15,1,0],[910,40,.18,3,16,1,0]]);return yield*k.norm(d)},
    /* 剩五秒：木头和大鼓边，后面的越来越重 */
    *gua(k){return yield*k.ev('gua',1,.05,1.8,function*(d,t,s){const x=s/4;k.nw(d,t,.00018+.0002*x,1.3);k.ms(d,t,1,.01,1,[[520,.8,.06],[880,1.1,.055],[1390,1,.042],[2090,.7,.03],[3150,.45,.02]],{gl:.06,gt:.01,a:.0002});k.burst(d,t,.008,3200,1900,.8,.9,{a:.0001});yield;k.ms(d,t,1,.01,.3+1*x,[[118,.7,.17],[172,1,.16],[251,1,.14],[362,.9,.11],[505,.7,.08]],{gl:.2,gt:.015,a:.0008})})},
    /* 桌子被大鼓震：一面比桌子还大的鼓，放在石头底下 */
    *gd(k){const d=k.buf(2.3,2);for(const[t,T,g]of[[0,.0012,2.2],[.0016,.0006,1.6],[.0042,.0016,1.5]])k.nw(d,t,T,g);yield*k.skin(d,0,46,.13,1,1.6,560,{b:1.5,p:-.1});yield*k.skin(d,.0025,64,.2,.75,1.2,760,{b:1.5,p:.15});k.ms(d,0,1,.01,1,[[92,.7,.4],[137,1,.34],[205,1.2,.28],[296,1.3,.22],[428,1.1,.16],[612,.8,.11],[880,.5,.07]],{gl:.3,gt:.02,a:.001});yield;k.burst(d,0,.15,820,300,.55,2,{a:.0008});k.burst(d,0,.02,3200,1500,.6,1.1,{a:.0002});yield;yield*k.sub(d,0,1.2,33,60,.05,2.1,.26,.003,.55);return yield*k.end(d,.8,2)},
    /* 整座塔的金砖一起抖「哗啦」 */
    *hl(k){const d=k.buf(1.05,2),U=k.U;for(let i=0;i<96;i++){const x=i/96,t=.008+.74*pow(x,1.9)+U(0,.006),g=(.03+.97*pow(1-x,1.3))*U(.3,1)*(t<.05?.8:1),p=U(-.85,.85);k.bar(d,t,U(620,1900),g*.5,U(.05,.13),1.15,p,6);k.tap(d,t,g*.5,U(.8,1.3),p);if(i%3===2)yield}return yield*k.end(d,.2,1.4)},
    /* 塔开始倒那一刻：「嘎——」绷到尽头，「啷」断开，碎碎地荡几下 */
    *duan(k){const d=k.buf(1.15,2),b=k.buf(.2,2),t0=.158;yield*k.stick(b,.001,.158,x=>58*pow(5.2,x),x=>.35+.65*x,[[236,8,.9],[372,11,1.2],[611,14,1.3],[958,18,1.1],[1490,18,.9],[2380,12,.5]],{up:1.5,j:.15,p:-.1});yield*k.end(b,.006,3);k.tap(d,0,.5,.9);for(const h of[0,1])for(let i=0;i<b[h].length;i++)d[h][i]+=b[h][i]*.9;yield;
      k.nw(d,t0,.0004,2.4);k.nw(d,t0+.0014,.0002,1.6);k.burst(d,t0,.02,4600,2200,.6,2,{a:.0001});k.thud(d,t0,1.2,1.1,.12);yield;for(const[u,f,g,p]of[[0,690,1,-.15],[.0007,1040,.7,.2],[.062,1330,.42,-.4],[.118,880,.3,.45],[.163,1510,.2,-.2],[.2,1180,.13,.3]]){k.tap(d,t0+u,g*.7,1.1,p);k.bar(d,t0+u,f,g*.8,.62,1.05,p);yield}return yield*k.end(d,.35,1.6)},
    /* 时间慢下来：低低的风，两下心跳（.42 和 .80 秒） */
    *man(k){const d=k.buf(3.4,2),n=d[0].length,m=.1*k.SR;yield*k.lop(d,[[52,1.2,.9,1,4,.5,.12],[104,1.5,.8,1,5,.6,.15],[208,1.7,.6,1,6,.7,.2],[400,2,.3,2,7,.8,.2],[860,2,.1,2,8,.9,.2]]);yield*k.norm(d,.5);for(const c of d)for(let i=0;i<m;i++)c[i]*=i/m;
      for(const[t,g]of[[.42,1],[.8,1.15]])for(const[u,q]of[[0,1],[.15,.5]]){for(const[f,a,T]of[[44,.6,.5],[82,.6,.36],[128,.65,.3],[192,.62,.24],[284,.5,.17],[410,.3,.1]])k.mode(d,t+u,f*(u?1.12:1),a*g*q*.62,T,{gl:.5,gt:.05,a:.007});yield}return yield*k.end(d,.7)},
    /* 全场最重：整座塔砸到石头桌子。先是撞（十几块砖前后几十毫秒里一起到），再是几百公斤金属轰隆隆 */
    *hong(k){const D=3.7,SR=k.SR,U=k.U,d=k.buf(D,2),e=k.buf(.8,2),f=k.buf(.9,2),N=16,M=.4*SR|0,L=new Float32Array(N*M),n=d[0].length;
      for(const[t,T,g]of[[0,.0008,2.6],[.0009,.0005,2.2],[.0022,.001,2.1],[.0048,.0013,1.9],[.0085,.0014,1.6],[.013,.0016,1.3],[.021,.0015,1.1]])k.nw(e,t,T,g,{p:U(-.25,.25)});k.burst(e,0,.016,5000,2200,.5,2.2,{a:.0001});yield;
      for(const[F,g,T]of[[118,2.4,.3],[158,3.2,.3],[211,3.6,.28],[282,3.6,.25],[371,3.2,.21],[489,2.6,.18],[655,1.8,.15],[880,1.2,.12],[1240,.7,.09]])k.mode(e,0,F*U(.98,1.02),g*.9,T,{gl:.4,gt:.018,a:.0007,p:U(-.2,.2)});yield;  // 石头桌子
      for(const[F,g,T]of[[52,.7,.6],[74,1.3,.5],[99,1.5,.42]])k.mode(f,0,F,g*1.1,T,{gl:.5,gt:.022,a:.0012});yield;yield*k.sub(f,0,.88,34,70,.05,2.2,.27,.002,1);  // 最低的那一层自己一条，不跟上面的挤在一起
      k.burst(e,0,.2,900,330,.5,3.4,{a:.0005});yield;k.burst(e,0,.05,2700,1200,.5,1.9,{a:.0003});yield;
      for(let i=0;i<20;i++){const t=i?.07*pow(i/20,1.25):0,g=1.25*(1-.45*i/20),p=U(-.7,.7);k.bar(e,t,U(430,1150),g*.55,U(.18,.36),.92,p);if(i&1)k.tap(e,t,g*.6,U(.7,1.1),p);yield}  // 二十块金砖
      for(let j=0;j<N;j++){const c=[new Float32Array(M)],h=j<8;k.tap(c,.0005,.8,U(.6,1.1));k.bar(c,.0005,U(420,1350),.8,U(.18,.38),U(.8,1.1));k.thud(c,.0005,h?1.5:.6,h?U(.7,1.1):U(1,1.6),h?.12:.07);L.set(c[0],j*M);yield}  // 十六种碰撞，撒下去
      const H=64,E=new Float32Array(n/H+2|0),V=[.24,.46,.74,1.08,1.48,1.92,2.34];let t=.05,z=0;while(t<3){const w=V.reduce((a,b)=>max(a,exp(-pow((t-b)/.05,2))),0),g=(pow(U(0,1),1.4)*.6+.1+.8*w)*exp(-t/3.6)*min(1,(3.2-t)/.8);k.mix(d,t,L,(w>.3?U(0,8)|0:U(0,N)|0)*M,M,U(.5,1.3)*(1-.25*w),g,U(-.85,.85));E[t*SR/H|0]+=g;t+=U(.35,1.65)/(62*exp(-t/.5)+50*exp(-t/1.8)+4);if(++z%5===0)yield}  // 一阵一阵翻过来，越来越稀
      const A=k.flt(),B=k.flt(),C=k.flt(),wb=k.wob(24,46,8);A.set(62,.8);B.set(150,.9);C.set(430,.7);let s=0,am=0;for(let i=0;i<n;i++){if((i&63)===0){const u=i/SR;s+=(E[i/H|0]*9-s)*.035;am=(s*.75+exp(-u/1.6)*.55)*(1+.45*wb(i/n))*min(1,u/.02)*min(1,max(0,(3.45-u)/.9));if((i&4095)===4032)yield}const r=k.rn(),y=(A.bp(r)*6+B.bp(r)*4.5+C.bp(r)*2.2)*am;d[0][i]+=y;d[1][i]+=y}  // 桌子底下的轰隆隆
      yield*k.lvl(d,0,n,0,.62,5);const m=e[0].length,q=f[0].length;for(const h of[0,1]){const a=e[h],l=f[h],c=d[h];for(let i=0;i<q;i++){const x=i<m?tanh(a[i]*2.6)*min(1,(m-i)/(.45*SR),.6+.4*exp((.1*SR-i)/(.05*SR))):0;c[i]=c[i]*min(1,.06+i/(.42*SR))+x*1.06+tanh(l[i]*.9)*.52*min(1,(q-i)/(.4*SR));if((i&8191)===8191)yield}}return yield*k.end(d,.8,2)},
    /* 一块砖撞一块砖：前四个轻轻碰，后四个硬硬撞 */
    *lin(k){const U=k.U;return yield*k.ev('lin',1,.07,1.6,function*(d,t,s){const h=s>3,f=[640,835,1010,1240,590,760,930,1130][s];k.tap(d,t,h?1.1:.7,h?1.1:.7);k.bar(d,t,f*U(.97,1.03),.8,h?.34:.24,h?1.05:.72);yield;k.bar(d,t+.0005,f*U(1.3,1.45),.35,h?.22:.14,h?1:.7,0,6);k.thud(d,t,h?.75:.55,h?1.15:1.35,.07)})},
    /* 砖撞石头桌子：「咚」，石头闷闷的，金砖只响一点点 */
    *shi(k){const U=k.U;return yield*k.ev('shi',1,.06,1.7,function*(d,t,s){const r=[1,1.13,.9,1.22][s];k.nw(d,t,.0008,1.4);k.thud(d,t,1.3,r,.1);k.burst(d,t,.012,2100,1000,.7,1,{a:.0002});yield;k.ms(d,t,r,.03,.8,[[418,.9,.08],[690,.8,.06],[1130,.55,.042],[1850,.35,.026]],{a:.0004});k.burst(d,t,.05,560,280,.7,.9,{a:.0008});k.bar(d,t,U(700,1000),.22,.14,.8,0,5)})},
    /* 「塌了」盖章：低低的「嘭」加木头一声，后面一面小锣往下掉「咣～」 */
    *zhang(k){const d=k.buf(1.6,2);k.nw(d,0,.0011,1.8);k.nw(d,.0018,.0005,1.2);yield*k.skin(d,0,62,.17,1,.7,820,{b:1.7});k.ms(d,0,1,.01,1.9,[[131,.7,.18],[196,1,.16],[287,1.2,.13],[415,1.2,.1],[610,1.15,.075],[905,.9,.055],[1350,.6,.036],[2050,.35,.022]],{gl:.12,gt:.012,a:.0005});k.burst(d,0,.012,2300,1100,.8,1.5,{a:.0002});yield;yield*k.sub(d,0,.5,48,56,.035,1.8,.1,.003,.45);
      for(const[x,g,T]of[[1,1,1.2],[1.52,.36,.8],[2.03,.6,.9],[2.71,.45,.65],[3.4,.36,.5],[4.3,.24,.4],[5.6,.15,.28]]){k.mode(d,.15,311.13*x,g*.75,T,{gl:.38,gt:.2,a:.004,p:-.15});k.mode(d,.15,311.13*x*1.006,g*.46,T*.9,{gl:.38,gt:.2,a:.005,p:.2,c:1});yield}k.burst(d,.15,.03,1700,900,.8,.7,{a:.001});return yield*k.end(d,.35,3.2)},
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
const HOME={"t":14,"c":3,"b":[[0,0,0.2978,0.007,0.293,-1.014,0.0008,-0.0022,0,1],[0,1,0.296,-0.006,0.292,0.007,0.0008,0.006,0,1],[0,2,0.2958,0.003,0.291,1.015,0.0006,0.0053,0,1],[1,0,0.2995,-1.014,0.885,0.007,0.0013,0.7064,0.0005,0.7079],[12,1,0.297,0.034,7.407,0.348,0.0003,0.9996,0.0078,0.029],[1,2,0.2973,1.011,0.882,-0.008,0.0013,0.7053,0.0005,0.7089],[2,0,0.2984,0.006,1.479,-1.005,0.0016,0.0012,-0.001,1],[2,1,0.2962,0.004,1.476,0,0.0016,-0.0001,-0.001,1],[2,2,0.2984,0.007,1.473,1.015,0.0014,0.0015,-0.001,1],[3,0,0.2994,-1.01,2.072,-0.002,0.002,0.7092,0.0004,0.705],[12,2,0.2957,0.083,7.427,-0.889,0.0009,0.9939,0.0077,0.1105],[3,2,0.2996,1.013,2.068,0.002,0.0019,0.71,0.0006,0.7042],[4,0,0.2988,0.002,2.67,-1.009,0.0025,0.0009,-0.001,1],[4,1,0.2991,0.007,2.665,0.004,0.0025,0.0051,-0.001,1],[4,2,0.2958,0.012,2.659,1.019,0.0023,0.0084,-0.001,1],[14,2,0.2985,-0.021,8.581,1.377,0.0076,-0.0278,0.0001,0.9996],[5,1,0.2996,0,3.258,-0.003,0.0035,0.7041,0.0015,0.7101],[14,1,0.2962,0.035,8.594,0.365,0.0076,-0.0273,0.0001,0.9996],[13,0,0.2987,1.052,8,0.413,-0.0053,0.7241,0.0054,-0.6897],[6,1,0.2998,-0.008,3.849,0.015,0.0074,-0.002,-0.0024,1],[14,0,0.298,0.09,8.611,-0.644,0.0076,-0.0271,0.0001,0.9996],[13,1,0.2978,0.034,8.001,0.358,-0.0052,0.7272,0.0056,-0.6864],[7,1,0.2999,0.004,4.442,0.011,0.0085,0.7061,0.0059,0.708],[7,2,0.2961,1.022,4.439,0.025,0.0079,0.7082,0.0053,0.7059],[12,0,0.2978,-0.005,7.391,1.378,0.0003,0.9998,0.0079,0.0187],[8,1,0.2986,0.013,5.036,0.032,0.0095,-0.0026,-0.0016,1],[8,2,0.2987,0.005,5.016,1.049,0.0094,0.0035,-0.0015,1],[9,0,0.2981,-1.004,5.633,0.05,0.0077,0.7077,0.0054,0.7065],[9,1,0.2991,0.013,5.628,0.145,0.0076,0.7083,0.0054,0.7058],[9,2,0.298,1.026,5.627,0.049,0.0076,0.7116,0.0055,0.7025],[10,0,0.2973,0.01,6.237,-0.655,0.009,0.0044,-0.0016,1],[10,1,0.2988,0.03,6.22,0.358,0.0089,0.0051,-0.0016,1],[10,2,0.2997,0.01,6.202,1.367,0.009,0.0061,-0.0016,0.9999],[11,0,0.2956,-0.993,6.816,0.374,0.0065,0.7034,0.0053,0.7108],[13,2,0.2977,-0.978,8.001,0.3,-0.0053,0.7272,0.0054,-0.6864],[11,2,0.2993,1.034,6.812,0.379,0.0066,0.7035,0.0052,0.7106]]};
const KEY='jz1',NMAX=8,LIM=20,GAPQ=3;      // 二十秒；时间到了以后每三秒震一下
const S={n:4,nm:[],snd:1,md:1,g:null,end:0,pb:0,hm:0};   // md 1 倒一次就结束，2 留到最后；pb 一个人玩最多抽几块
const isInt=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b,cut=(v,n)=>typeof v==='string'?[...v].slice(0,n).join(''):'';
function save(){S.end=Date.now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
const nameOf=i=>{const m=(S.nm[i]||'').trim();return m||(S.g&&S.g.n===1||!S.g&&S.n===1?'你':CJK[i]+'号')};
const rnd=()=>fair(1e6)/1e6;
function newGame(n,old){const o=old&&old.n===n&&old.ls>=0&&n>1?old.ls:fair(n);return{n,md:n===1?1:S.md,al:Array(n).fill(1),o,k:0,c:Array(n).fill(0),rd:1,ot:[],ls:-1,ph:'new',sv:null}}
const alive=g=>g.al.reduce((a,b)=>a+b,0),nextP=(g,i)=>{for(let k=1;k<=g.n;k++){const j=(i+k)%g.n;if(g.al[j])return j}return i};
function gotOne(g){g.k++;g.c[g.o]++}
function fellBy(g,who=g.o){g.o=g.ls=who;g.nw=0;if(g.n===1){if(g.k>S.pb){g.nw=S.pb?1:2;S.pb=g.k}g.ph='end';return}if(g.md===2){g.al[g.o]=0;g.ot.push(g.o);if(alive(g)>1){g.ph='fell';return}}g.ph='end'}
function nextTower(g){g.o=nextP(g,g.ls);g.k=0;g.rd++;g.sv=null;g.ph='new'}
const order=g=>Array.from({length:g.n},(_,i)=>i).sort((a,b)=>g.md===2&&g.n>1?(g.al[b]-g.al[a])||g.ot.indexOf(b)-g.ot.indexOf(a):((a===g.ls)-(b===g.ls))||g.c[b]-g.c[a]||a-b);
function okGame(g){try{if(!g||!isInt(g.n,1,NMAX)||(g.md!==1&&g.md!==2)||(g.n===1&&g.md!==1)||!['new','turn','fell','end'].includes(g.ph))return null;const n=g.n,ar=(a,f)=>Array.isArray(a)&&a.length===n&&a.every(f);
 if(!ar(g.al,v=>v===0||v===1)||!ar(g.c,v=>isInt(v,0,9999))||!isInt(g.o,0,n-1)||!isInt(g.k,0,999)||!isInt(g.rd,1,99)||!isInt(g.ls,-1,n-1)||!Array.isArray(g.ot)||new Set(g.ot).size!==g.ot.length||!g.ot.every(v=>isInt(v,0,n-1)&&!g.al[v]))return null;
 const a=alive(g);if(a+g.ot.length!==n||g.c.reduce((x,y)=>x+y,0)<g.k||(g.md===1&&(a!==n||g.rd!==1))||(g.md===2&&g.rd!==g.ot.length+(g.ph==='new'||g.ph==='turn'?1:0)))return null;
 const o={n,md:g.md,al:g.al.slice(),o:g.o,k:g.k,c:g.c.slice(),rd:g.rd,ot:g.ot.slice(),ls:g.ls,ph:g.ph,sv:null,nw:g.nw===1||g.nw===2?g.nw:0};
 if(g.ph==='new'){if(g.k||!g.al[g.o])return null;return o}if(g.ph==='turn'){if(!g.al[g.o])return null;if(!Tower.ok(g.sv)){if(g.k)return null;o.ph='new';return o}o.sv=g.sv;return o}
 if(g.ls<0||(g.ph==='fell'?g.md!==2||a<2:g.md===2&&a!==1))return null;return o}catch(e){return null}}
(function load(){let o={};try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){}const k=sikaDs();S.n=isInt(o.n,1,NMAX)?o.n:isInt(k.n,2,NMAX)?k.n:4;const nm=Array.isArray(o.nm)?o.nm:k.nm;S.nm=Array.from({length:NMAX},(_,i)=>cut(nm[i],8));S.snd=o.snd===0||o.snd===1?o.snd:k.snd;S.md=o.md===2?2:1;S.pb=isInt(o.pb,0,999)?o.pb:0;S.end=isInt(o.end,0,9e15)?o.end:0;S.hm=o.hm===1?1:0;S.g=okGame(o.g)})();

let mode='boot',busy=false,NOW=0;const RUN=new Set();
function seq(){const q=new Seq();RUN.add(q);return q}
const later=(t,f)=>seq().at(t,f);
const W0=new Phys(),TW=new Tower(W0);
const A={last:-1,ts:1,tt:1,shake:0,shT:0,cam:'home',ct:.9,win:0,wt:0,pause:false,risk:0,sway:0,lean:0,idle:0,po:0};   // po 成绩那一页什么时候打开的
const LT={amb:1,key:1,bk:1,gd:0,r:4,c:[1,.60,.20]};            // 灯要走到哪里、走多快；gd 塔底那一圈
const SEL={b:-1,g:0,d:3,bad:0,sh:0};                              // 按到的那一块：亮多少、多快暗下去、是不是不能动
const HD={b:-1,mv:false,auto:0,tg:0,v:0,lv:0,s:1};                // 手上：抓着哪一块、开始拖了没有、自己会走完的方向、这块多紧
const TM={on:false,t:0,q:0,qt:-1,k5:9};                           // 时间：开始算了没有、过了多久、震了几下
const FL={b:-1,wait:-1,t:0,T:1,p:null,q:[0,0,0,1],s:null};                // 飞上去的那一块
const PHY={on:false,acc:0,sl:false,gh:0,PP:new Float64Array(PN*3),PQ:new Float64Array(PN*4)},gq=[0,0,0];
const BD={on:false,t:0,a:null,b:null};                            // 叠塔的动画
const RC={n:900,i:0,c:0,f:new Float32Array(900*NB*7),g:new Float32Array(900*3),ev:[],t:0,t0:0};   // g 塔座晃到哪里
const HM={t:-1,nw:false,p:null,n:null,d:null,m:M4.S(0,0,0)},HAMF=.30,HAML=1.5;   // 锤面离原点多远、手握在柄的哪里（model/ham.mjs）
const wave=(p,a=.05,d=.7,r=1.3)=>{if(calm.matches)return;const q=proj(p);seq().tw(0,d,k=>{V.wv=[q[0],q[1],r*EZ.out2(k),a*(1-k)]}).at(d+.01,()=>V.wv[3]=0)};
const mood=(amb,key,bk,gd=0,r=4,c)=>{Object.assign(LT,{amb,key,bk,gd,r});if(c)LT.c=c};
const GOLDC=[1,.60,.20],REDC=[1,.10,.04],GRN=[.35,1,.45];
function fresh(){RC.c=0;/* 换一座塔，上一座的录影就不要了：不然新塔一上手就倒，重播开头会看到上一座的砖 */for(const q of RUN)q.kill();RUN.clear();busy=false;PT.length=0;for(const l of LA)l.i=0;Object.assign(A,{ts:1,tt:1,tw:false,win:0,wt:0,risk:0,sway:0,shake:0});Object.assign(V,{ray:0,rad:0,ca:0,dg:0,fade:1,dim:1,ext:9});V.wv[3]=0;SEL.b=-1;SEL.g=0;HD.b=-1;HD.mv=false;HD.auto=0;TW.drop();TM.on=false;TM.t=0;TM.q=0;TM.qt=-1;FL.b=FL.wait=-1;BD.on=BD.w=false;PHY.on=false;FA.on=false;RP.on=false;HM.t=-1;A.ctr=false;W0.gv=[0,0,0];sfx.sway(0);sfx.drag(0,0,0)}
function cutTo(f,a=.14,b=.36){busy=true;seq().tw(0,a,k=>{V.fade=1-k},EZ.in2).at(a+.01,()=>{f();busy=true;CM.k=null;V.fade=0;seq().tw(0,b,k=>{V.fade=k},EZ.out2).at(.05,()=>{busy=false})})}
function start(n){const old=S.g;S.n=n;S.hm=0;S.g=newGame(n,old);save();ui.hide();toBuild()}
function enter(){const g=S.g;S.hm=0;awake(true);if(g.ph==='turn'){fresh();TW.load(g.sv);settleIn(50);toTurn(true)}else if(g.ph==='new'){fresh();idleTower();toBuild()}else if(g.ph==='fell'){nextTower(g);save();fresh();idleTower();toBuild()}else{fresh();idleTower();A.win=2;A.tw=true;A.po=V.t;setM('over')}}
const idleTower=()=>{TW.build(rnd);settleIn(60)};
function settleIn(n){for(let i=0;i<n;i++)W0.step(HT);TW.mark();PHY.PP.set(W0.P);PHY.PQ.set(W0.Q);PHY.acc=0}
const where=()=>Array.from({length:NB},(_,i)=>[W0.P[i*3],W0.P[i*3+1],W0.P[i*3+2],W0.Q[i*4],W0.Q[i*4+1],W0.Q[i*4+2],W0.Q[i*4+3]]);
function toBuild(){busy=false;A.last=-1;const a=where();fresh();awake(true);idleTower();BD.a=a;BD.b=where();BD.on=true;BD.w=false;BD.t=-.05;BD.n=0;setM('build');mood(1,1,1,.25,5,GOLDC);sfx.build(NB)}
const BT=i=>BD.w?.30+.25*(i+1)/NB:.10+1.30*(i+1)/NB;
function buildStep(dt){if(!BD.on)return;const t0=BD.t;BD.t+=dt;const t=BD.t;while(BD.n<NB&&t>=BT(BD.n)){const i=BD.n++,p=BD.b[i];A.shake=Math.max(A.shake,.0022+.0016*i/NB);if(i%3===2){for(let j=0;j<5;j++){const a=R(0,TAU);emit({k:3,x:p[0]+Math.sin(a)*1.4,y:p[1],z:p[2]+Math.cos(a)*1.4,vx:Math.sin(a)*R(2,5),vy:R(0,3),vz:Math.cos(a)*R(2,5),g:14,dr:1,s:R(.02,.045),c:[2.4,1.4,.5],L:R(.2,.4)})}haptic(6)}}
 if(BD.w){if(t>.57){BD.on=BD.w=false;puff([0,null,0],24,2.6,1.6)}return}
 if(t0<1.46&&t>=1.46){const y=NB*.2;A.shake=Math.max(A.shake,.010);haptic(26);LT.gd=.9;LT.r=16;later(.12,()=>{LT.gd=.1;LT.r=2.4});puff([0,null,0],18,2.1,1)}
 if(t>1.72){BD.on=false;const g=S.g;g.ph='turn';g.sv=TW.save();save();toTurn()}}
function buildPose(i,o){const t=BD.t,e=BT(i),d=BD.w?.30:.46,k=clamp((t-e+d)/d),a=BD.a[i],b=BD.b[i];if(k<=0){for(let j=0;j<7;j++)o[j]=a[j];return}const s=k<1?EZ.io(k):1,h=Math.max(a[1],b[1])+1.4+.25*(i%3),u=1-s,lo=a[1]<0,x=lo?s*s*(2-s):s;/* 躺在地上的先往上，再进来，不会从塔座里穿过去 */o[0]=mix(a[0],b[0],x);o[2]=mix(a[2],b[2],x);o[1]=u*u*a[1]+2*u*s*(lo?h+1.4:h)+s*s*b[1];slerp(a,b,Math.min(1,s*1.08),o);}
function slerp(a,b,t,o){let d=0;for(let j=3;j<7;j++)d+=a[j]*b[j];const g=d<0?-1:1;let l=0;for(let j=3;j<7;j++){o[j]=a[j]*(1-t)+b[j]*g*t;l+=o[j]*o[j]}l=1/Math.sqrt(l||1);for(let j=3;j<7;j++)o[j]*=l}
function toTurn(again){const g=S.g;PHY.on=true;PHY.sl=false;Object.assign(TM,{on:false,t:0,q:0,qt:-1,k5:9});A.idle=0;SEL.b=-1;letGo();TW.mark();mood(1,1,1,.10,3,GOLDC);setM('turn');if(!again)sfx.ready();else later(.2,()=>mode==='turn'&&sfx.ready());LT.gd=.85;LT.r=14;later(.16,()=>{LT.gd=.10;LT.r=2.6});ui.who()}
function touchTower(){if(!TM.on){TM.on=true;TM.t=0;ui.time()}A.idle=0;PHY.sl=false}
function hammer(b,p){const m=b*9,o=b*3,M=W0.M,H=W0.H,r=[p[0]-W0.P[o],p[1]-W0.P[o+1],p[2]-W0.P[o+2]];let k=0,best=-9,s=1;for(let i=0;i<3;i++){const v=r[0]*M[m+i*3]+r[1]*M[m+i*3+1]+r[2]*M[m+i*3+2],e=Math.abs(v)-H[o+i];if(e>best){best=e;k=i;s=v<0?-1:1}}
 const n=[M[m+k*3]*s,M[m+k*3+1]*s,M[m+k*3+2]*s],q=viewM(),R=[q[0],q[4],q[8]],U=[q[1],q[5],q[9]],a=proj(p)[0]<.5?-1:1;let d=[0,1,2].map(i=>R[i]*a*.86+U[i]*.51);d=V3.add(d,n,-V3.dot(d,n));if(V3.len(d)<.2)d=V3.add(U,n,-V3.dot(U,n));Object.assign(HM,{t:0,nw:true,p:p.slice(),n,d:V3.nz(d)})}
function hammerPose(dt){if(HM.t<0){V.ham=null;return}if(HM.nw)HM.nw=false;else HM.t+=dt;const t=HM.t;if(t>.17||HD.b>=0||mode!=='turn'){HM.t=-1;V.ham=null;return}
 const a=.80*EZ.out2(clamp(t/.11)),k=EZ.in2(clamp((t-.055)/.115)),c=Math.cos(a),s=Math.sin(a),{n,d,p}=HM,z=[0,1,2].map(i=>n[i]*c+d[i]*s),y=[0,1,2].map(i=>n[i]*s-d[i]*c),x=V3.x(y,z),g=1-.92*k,G=[0,1,2].map(i=>p[i]+n[i]*(HAMF+.35*k)+d[i]*(HAML+1.1*k)+y[i]*HAML*g),m=HM.m;
 for(let i=0;i<3;i++){m[i]=x[i]*g;m[4+i]=y[i]*g;m[8+i]=z[i]*g;m[12+i]=G[i]}m[15]=1;V.ham=m}
function knock(b,p){touchTower();const l=TW.tight(b),q=proj(p);SEL.b=b;SEL.g=1;SEL.bad=0;SEL.d=mix(1.5,9,Math.sqrt(l));SEL.sh=1-l;sfx.knock(l,clamp(q[0]*2-1,-1,1));haptic(l<.3?12:6);hammer(b,p);const m=b*9,M=W0.M,f=[p[0]-W0.P[b*3],0,p[2]-W0.P[b*3+2]],s=(f[0]*M[m]+f[2]*M[m+2])>0?-1:1;W0.V[b*6]+=M[m]*s*1.5;W0.V[b*6+2]+=M[m+2]*s*1.5;W0.still=0;
 const n=[-M[m]*s,0,-M[m+2]*s];for(let j=0;j<4+6*(1-l);j++)emit({k:3,x:p[0]+n[0]*.05,y:p[1],z:p[2]+n[2]*.05,vx:n[0]*R(1,4)+R(-1.6,1.6),vy:R(-.4,2.6),vz:n[2]*R(1,4)+R(-1.6,1.6),g:13,dr:1.4,s:R(.012,.026),c:[2.2,1.3,.5],L:R(.12,.32)});ui.tip(1)}
function noTouch(b){SEL.b=b;SEL.g=1;SEL.bad=1;SEL.d=3.2;sfx.no();haptic([10,40,10]);toast('最上面的不能抽，往下找')}
function grab(b,p){touchTower();HM.t=-1;TW.grab(b,p);Object.assign(HD,{b,mv:true,auto:0,v:0,lv:TW.tight(b),D:0,S:0,st:0});SEL.b=b;SEL.bad=0;SEL.g=1;SEL.d=0;sfx.grab(HD.lv,0);haptic(8);TW.mark()}
function pullBy(d,s){if(HD.b<0||HD.auto)return;TW.h.D+=d;TW.h.S=clamp(TW.h.S+s,-.3,.3);const c=TW.out();TW.h.D=clamp(TW.h.D,c-1.1,c+1.1)}
function letGo(){if(HD.b>=0&&HD.mv&&mode==='turn'&&!HD.auto){const c=TW.out(),D=TW.h.D,e=Math.abs(D)>Math.abs(c)?D:c;if(Math.abs(e)>.95){HD.auto=Math.sign(e);HD.ad=TW.h.d;return}}HD.b=-1;HD.mv=false;HD.auto=0;SEL.d=3;TW.drop();sfx.drag(0,0,0)}
const offPull=()=>{for(const q of PTR.values())if(q.k==='pull')q.done=1};
function outNow(){const g=S.g,b=HD.b,P=W0.P,c=TW.out(),s=Math.sign(c),ax=TW.h.ax;offPull();TM.on=false;TM.qt=-1;W0.gv=[0,0,0];HD.b=-1;HD.mv=false;HD.auto=0;sfx.drag(0,0,0);TW.take(b);SEL.b=b;SEL.bad=0;SEL.g=1;SEL.d=1.3;
 const p0=[P[b*3],P[b*3+1],P[b*3+2]],q0=[...W0.Q.slice(b*4,b*4+4)],pr=proj(p0);Object.assign(FL,{b,t:0,T:.86+.018*TW.top,p0,q0:[0,0,0,...q0],out:[ax[0]*s,ax[1]*s],roll:0});sfx.free(g.k+1,clamp(pr[0]*2-1,-1,1));haptic([18,30,34]);A.shake=Math.max(A.shake,.006);setM('lift');mood(1,1,1,.5,8,GOLDC);
 lamp(0,p0,[1,.66,.28],3.4,.5);seq().tw(0,.5,k=>{LA[0].i=3.4*(1-k)*(1-k)});const tx=-ax[0]*s,tz=-ax[1]*s;for(let j=0;j<46;j++){const a=R(-1.5,1.5),bb=R(-.5,.5);emit({k:3,x:p0[0]+tx*(1.5+R(-.1,.1))-tz*bb,y:p0[1]+R(-.3,.3),z:p0[2]+tz*(1.5+R(-.1,.1))+tx*bb,vx:ax[0]*s*R(1,8)-tz*a*2,vy:R(-1,5),vz:ax[1]*s*R(1,8)+tx*a*2,g:13,dr:1.1,s:R(.018,.05),c:[2.6,1.55,.55],L:R(.25,.75),st:1.5})}
 for(let j=0;j<16;j++)emit({k:1,x:p0[0]+tx*1.4,y:p0[1],z:p0[2]+tz*1.4,vx:ax[0]*s*R(1,4)+R(-1.5,1.5),vy:R(1,5),vz:ax[1]*s*R(1,4)+R(-1.5,1.5),g:6,dr:1.4,s:R(.03,.07),c:[1.25,.86,.34],L:R(.8,1.6),w:R(-14,14)});ui.count()}
function flyStep(dt){if(FL.b<0)return;FL.t+=dt;const k=clamp(FL.t/FL.T),s=TW.seat();if(k>=1){const b=FL.b;FL.b=-1;TW.put(b,s,.10,1.4);PHY.PP.set(W0.P.subarray(b*3,b*3+3),b*3);PHY.PQ.set(W0.Q.subarray(b*4,b*4+4),b*4);FL.wait=b;FL.wt=0;W0.still=0;return}
 const e=EZ.io(k),u=1-e,hy=W0.H[FL.b*3+1],p=FL.p0,c1=[p[0]+FL.out[0]*1.9,p[1]+1.6,p[2]+FL.out[1]*1.9],c2=[s.x+FL.out[0]*.7,s.y+3.0,s.z+FL.out[1]*.7],p1=[s.x,s.y+hy+.10,s.z];FL.p=[0,1,2].map(i=>u*u*u*p[i]+3*u*u*e*c1[i]+3*u*e*e*c2[i]+e*e*e*p1[i]);
 const o=[0,0,0,0,0,0,1];slerp(FL.q0,[0,0,0,0,Math.sin(s.a/2),0,Math.cos(s.a/2)],EZ.io(clamp((k-.1)/.75)),o);const r=EZ.io(clamp((k-.08)/.80))*PI,sn=Math.sin(r),cs=Math.cos(r),q=o.slice(3);FL.q=[q[3]*sn+q[0]*cs,q[1]*cs+q[2]*sn,q[2]*cs-q[1]*sn,q[3]*cs-q[0]*sn];
 if(Math.random()<dt*46)emit({k:0,x:FL.p[0]+R(-.8,.8),y:FL.p[1]+R(-.2,.2),z:FL.p[2]+R(-.8,.8),vy:-.4,s:R(.03,.07),c:[1.5,.95,.4],a:.8,L:R(.3,.7),g:.8})}
function landed(v){const b=FL.wait;FL.wait=-1;const p=[W0.P[b*3],W0.P[b*3+1],W0.P[b*3+2]];sfx.put(clamp(v/2.6,.4,1.2));haptic(30);A.shake=Math.max(A.shake,.009);SEL.b=b;SEL.g=.9;SEL.d=2.4;setM('calm');A.wt=0;puff([p[0],p[1]-.3,p[2]],12,1.5,.7);for(let j=0;j<20;j++){const a=R(0,TAU);emit({k:3,x:p[0]+Math.sin(a)*1.2,y:p[1]-.3,z:p[2]+Math.cos(a)*1.2,vx:Math.sin(a)*R(2,6),vy:R(0,3),vz:Math.cos(a)*R(2,6),g:14,dr:1.2,s:R(.016,.04),c:[2.4,1.4,.5],L:R(.2,.5)})}}
const flr=(x,z)=>Math.abs(x)<PW&&Math.abs(z)<PW?0:-PF;
function puff(p,n,r=1.5,v=1,o={}){for(let j=0;j<n;j++){const a=R(0,TAU),q=r*R(.7,1.1),x=p[0]+Math.sin(a)*q,z=p[2]+Math.cos(a)*q;emit({k:2,x,y:(p[1]??flr(x,z)+.05)+R(0,.2),z,vx:Math.sin(a)*R(.8,2.4)*v,vy:R(.1,.9)*v,vz:Math.cos(a)*R(.8,2.4)*v,dr:2.2,s:R(.25,.5),gr:R(.5,1.1)*v,gd:1.4,c:[.115,.074,.036],a:.42,L:R(.8,1.6),fi:.06,fo:.9,w:R(-.8,.8),...o})}}
function safeNow(){const g=S.g;if(mode!=='calm')return;sfx.safe();ui.wen();LT.gd=.8;LT.r=12;later(.2,()=>{LT.gd=.1;LT.r=2.5});busy=true;later(.62,()=>{busy=false;if(S.g!==g||mode!=='calm')return;A.last=g.o;gotOne(g);g.o=nextP(g,g.o);g.sv=TW.save();save();toTurn()})}
function timeStep(dt){if(mode!=='turn'||!TM.on)return;const o=TM.t;TM.t+=dt;const l=LIM-TM.t;for(let k=5;k>=1;k--)if(LIM-o>k&&l<=k){sfx.tick(k);haptic(8);ui.tick(k)}
 const n=TM.t>=LIM?1+Math.floor((TM.t-LIM)/GAPQ):0;if(n>TM.q){TM.q=n;TM.qt=0;sfx.quake(n);haptic([40,30,60]);A.shake=Math.max(A.shake,.010+.004*Math.min(n,5));LT.c=REDC;LT.gd=1.3;LT.r=20;seq().at(.15,()=>{LT.gd=.35;LT.r=3}).tw(0,.6,k=>{V.dg=Math.max(V.dg,.5*(1-k))});puff([0,null,0],16,2.3,1.2);A.ctr=true;ui.quake(n)}}
const FA={on:false,t:0,w:0,hit:0,cr:false,n:0,k:0,qt:-1,st:false,az:0};
const down=(i,k=0)=>{const y=TW.y0[i]-k*2*BH;return y<BH*.8||Math.max(W0.H[i*3+1],W0.P[i*3+1])<y-.5},
 fell=()=>{let m=NB;for(let k=0;k<5;k++){let n=0;for(let i=0;i<NB;i++)if(down(i,k))n++;m=Math.min(m,n)}return m},
 thud=e=>e[4]<-.1?Math.sqrt(Math.max(0,e[2]*e[2]+2*W0.g*e[4])):e[2];
function toFall(){const g=S.g;if(mode==='fall'||mode==='over')return;const by=mode;if(HD.b>=0){HD.b=-1;HD.mv=false;HD.auto=0;TW.drop()}offPull();if(FL.b>=0){const b=FL.b,i=b*3;W0.set(b,FL.p||FL.p0,FL.q,[BL,W0.H[i+1],BW]);W0.V[b*6+1]=-1;FL.b=-1}FL.wait=-1;const TMon=TM.on;TM.on=false;TM.qt=-1;W0.gv=[0,0,0];sfx.drag(0,0,0);sfx.sway(0);fellBy(g,!TMon&&by==='turn'&&A.last>=0&&g.al[A.last]?A.last:g.o);save();Object.assign(FA,{on:true,t:0,w:0,hit:0,cr:false,n:0,k:0,qt:-1,st:false,dir:0,look:0,az:CM.k?CM.k[1]:.6,by});RC.t0=RC.t;RC.ev.length=0;SEL.b=-1;SEL.g=0;A.ctr=false;W0.fix=true;setM('fall');busy=true;A.ts=.13;A.tt=.13;sfx.break_();haptic([24,60,24]);mood(.62,.78,.35,0,7);V.ca=.004;seq().tw(0,1.3,k=>{V.dg=.42*Math.sin(PI*Math.min(1,k*1.2))*(1-k*.4)})}
function fallStep(dt){if(!FA.on)return;const o=FA.t,g=S.g;FA.t+=dt;FA.w+=dt*A.ts;const t=FA.t;
 if(!FA.cr)A.ts=t<1.05?.13:mix(.13,1,ss(1.05,1.55,t));else if(FA.hs>0){FA.hs-=dt;A.ts=.16}else A.ts+=(1-A.ts)*(1-Math.exp(-dt*14));
 V.ext+=(13.5-V.ext)*(1-Math.exp(-dt*5));V.ca=mix(V.ca,0,1-Math.exp(-dt*2));const n=FA.n=fell();
 if(!FA.cr&&FA.w>.85&&n<9&&FA.qt<0){FA.qt=0;FA.k++;const s=Math.random()<.5?-1:1;FA.d=TW.way()||[Math.cos(FA.az)*s,-Math.sin(FA.az)*s];sfx.quake(5);A.shake=Math.max(A.shake,.02);haptic([60,30,60]);puff([0,null,0],16,2.5,1.4)}
 if(!FA.cr&&FA.w>4.2)crashNow(.5);if(FA.cr&&!FA.st&&t>FA.ct+.95){FA.st=true;ui.fell();sfx.lose();haptic(45);A.shake=Math.max(A.shake,.016)}
 if(FA.st&&!FA.done&&t>FA.ct+(g.ph==='fell'?3.0:3.1)){FA.done=true;busy=false;if(S.g!==g)return;if(g.ph==='fell'){ui.hide();nextTower(g);save();toBuild()}else toOver()}}
function crashNow(e){if(FA.cr)return;FA.cr=true;FA.ct=FA.t;FA.hs=.10;FA.done=false;RC.tc=RC.t;sfx.crash(e);haptic([90,40,60,40,40]);A.shake=Math.max(A.shake,.030+.022*e);const c=heap();mood(1,1.05,.8,0,16);seq().tw(0,.45,k=>{V.rad=.065*(1-k)*e});lamp(1,[c[0]*.6,1.6,c[2]*.6],[1,.62,.26],0,.7);seq().tw(0,.7,k=>{LA[1].i=20*e*(1-k)*(1-k)});
 puff([c[0],null,c[2]],38,2.6,2.6,{s:R(.5,.9),a:.55,L:R(1.4,2.8)});for(let j=0;j<120;j++){const a=R(0,TAU),v=R(3,12),x=c[0]+Math.sin(a)*2,z=c[2]+Math.cos(a)*2;emit({k:3,x,y:flr(x,z)+R(.05,.8),z,vx:Math.sin(a)*v,vy:R(1,9),vz:Math.cos(a)*v,g:17,dr:.7,s:R(.02,.06),c:[2.7,1.6,.55],L:R(.4,1.2),st:1.5})}
 for(let j=0;j<130;j++){const a=R(0,TAU),v=R(.6,5),x=c[0]+Math.sin(a)*R(0,3),z=c[2]+Math.cos(a)*R(0,3);emit({k:1,x,y:flr(x,z)+R(.1,1.5),z,vx:Math.sin(a)*v,vy:R(4,13),vz:Math.cos(a)*v,g:7.5,dr:1.0,s:R(.035,.085),c:[1.3,.88,.34],L:R(1.6,3.4),w:R(-14,14),fo:.8})}}
const heap=()=>{let x=0,z=0,n=0;for(let i=0;i<NB;i++)if(W0.P[i*3+1]<TW.y0[i]-.5){x+=W0.P[i*3];z+=W0.P[i*3+2];n++}return n?[x/n,0,z/n]:[0,0,0]};
let ground=0;
function tick1(){PHY.PP.set(W0.P);PHY.PQ.set(W0.Q);let c=0;if(HD.b>=0&&HD.mv){if(HD.auto)TW.h.D=HD.ad+=HD.auto*2.7*HT;c=TW.hand(HT)}
 if(mode==='turn'&&TM.qt>=0){if(!quakeV(TM.q,TM.qt,gq))TM.qt=-1;else TM.qt+=HT;W0.gv=TM.qt<0?[0,0,0]:gq.slice()}else if(FA.on&&FA.qt>=0){if(FA.qt<.14)TW.tip(FA.d[0],FA.d[1],(1+.25*FA.k)*HT/.14);if(!quakeV(8,FA.qt,gq))FA.qt=FA.cr?-1:FA.qt>1.0?-1:FA.qt+HT;else FA.qt+=HT;W0.gv=gq.slice()}else if(W0.gv[0]||W0.gv[1]||W0.gv[2])W0.gv=[0,0,0];
 W0.step(HT);if(TW.rest(HT,A.ctr))A.ctr=false;if(!(FA.on&&FA.cr&&RC.t>RC.tc+2.6)){RC.t+=HT;record()}
 const ev=W0.ev;if(FA.on){let g=0;for(const e of ev){if(e[2]>.9)HITS.push(e);const v=e[0]>=PS?thud(e):0;if(v>4)g+=v}ground=ground*.93+g;if(!FA.cr&&FA.n>=5&&ground>26)crashNow(clamp(.45+FA.n/50+ground/300,.4,1))}
 else if(FL.wait>=0){for(const e of ev)if((e[0]===FL.wait||e[1]===FL.wait)&&e[2]>.4){landed(e[2]);break}if(FL.wait>=0&&W0.on[FL.wait]===1&&(FL.wt=(FL.wt||0)+HT)>.5){landed(1);FL.wt=0}else if(FL.wait<0)FL.wt=0}
 else if(TM.qt>=0)for(const e of ev)if(e[2]>.8)HITS.push(e);
 if(mode==='turn'||mode==='lift'||mode==='calm'){if(HD.b>=0&&HD.mv&&Math.abs(c)>FREE){outNow();return}if(TW.fallen(HD.mv?HD.b:FL.b>=0?FL.b:-1)>=0){toFall();return}
  if(mode==='calm'&&!busy){A.wt+=HT;if(W0.still>.16&&A.wt>.25||A.wt>7&&W0.mxv<.3)safeNow()}}}
const HITS=[];
function record(){const i=RC.i*NB*7,f=RC.f,P=W0.P,Q=W0.Q;for(let b=0;b<NB;b++){const o=i+b*7;f[o]=P[b*3];f[o+1]=P[b*3+1];f[o+2]=P[b*3+2];f[o+3]=Q[b*4];f[o+4]=Q[b*4+1];f[o+5]=Q[b*4+2];f[o+6]=Q[b*4+3];if(W0.on[b]===2&&FL.p){f[o]=FL.p[0];f[o+1]=FL.p[1];f[o+2]=FL.p[2];f[o+3]=FL.q[0];f[o+4]=FL.q[1];f[o+5]=FL.q[2];f[o+6]=FL.q[3]}}for(let k=0;k<3;k++)RC.g[RC.i*3+k]=P[PG*3+k];RC.i=(RC.i+1)%RC.n;RC.c=Math.min(RC.n,RC.c+1)}
function physStep(dt){if(!PHY.on||RP.on)return;if(!FA.on&&HD.b<0&&FL.b<0&&TM.qt<0&&W0.still>.5&&mode!=='calm'&&!A.ctr&&!W0.P[PG*3]&&!W0.P[PG*3+1]&&!W0.P[PG*3+2]){PHY.acc=0;PHY.PP.set(W0.P);PHY.PQ.set(W0.Q);return}
 if(FA.on&&W0.still>1){PHY.acc=0;return}PHY.acc=Math.min(PHY.acc+dt*A.ts,HT*9);while(PHY.acc>=HT){PHY.acc-=HT;tick1();if(!PHY.on)return}}
function hitsOut(){if(!HITS.length)return;HITS.sort((a,b)=>b[2]-a[2]);let n=0;for(const e of HITS){if(n++>9)break;const v=clamp((e[2]-.7)/13),s=e[0]>=PS?1:0,q=proj([e[3],e[4],e[5]]);sfx.clank(v,s,clamp(q[0]*2-1,-1,1));if(FA.on&&e[2]>5&&PT.length<820){const m=Math.min(6,e[2]*.5|0);for(let j=0;j<m;j++)emit({k:3,x:e[3],y:e[4]+.03,z:e[5],vx:R(-5,5),vy:R(.5,6),vz:R(-5,5),g:17,dr:.9,s:R(.014,.04),c:[2.5,1.45,.5],L:R(.2,.6)});if(s&&e[2]>8)puff([e[3],e[4],e[5]],1,.3,1.2)}}if(FA.on&&FA.cr)A.shake=Math.max(A.shake,Math.min(.03,HITS[0][2]*.0014));HITS.length=0}
function toOver(){const g=S.g;awake(false);A.win=1;A.wt=0;const w=g.md===2&&g.n>1||g.nw===1;busy=false;ui.hide();if(!w){A.win=2;A.po=V.t;setM('over');mood(1.16,1.22,1,.10,4,GOLDC);return}
 {const a=where();PHY.on=FA.on=false;W0.gv=[0,0,0];idleTower();BD.a=a;BD.b=where();BD.on=BD.w=true;BD.t=0;BD.n=0;A.tw=true;A.th=NB*.2;CM.k=null}
 setM('over');ui.hide();mood(.40,.42,.3,0,10);const on=(t,f)=>later(t,()=>{if(mode==='over'&&S.g===g)f()}),rain=(m,h=1)=>{for(let j=0;j<m;j++){const a=R(0,TAU),s=R(.8,5.5),y=R(0,1);emit({k:1,x:Math.sin(a)*R(1.4,2.4),y:.3+y*7.2,z:Math.cos(a)*R(1.4,2.4),vx:Math.sin(a)*s,vy:R(6,14)*h*(1-.35*y),vz:Math.cos(a)*s,g:7.5,dr:.8,s:R(.05,.115),c:[1.4,.94,.36],L:R(1.8,3.6),w:R(-13,13),fo:.7})}};
 if(g.nw===1)sfx.record();else sfx.win();haptic([12,58,12,58,12,58,12,58,12,58,12,40,130]);on(.41,()=>ui.win());
 on(.56,()=>{mood(1.05,1.12,1,.8,9,GOLDC);A.shake=Math.max(A.shake,.024);rain(190);for(let j=0;j<90;j++){const a=R(0,TAU),v=R(4,13);emit({k:3,x:Math.sin(a)*2,y:R(.05,.6),z:Math.cos(a)*2,vx:Math.sin(a)*v,vy:R(.5,6),vz:Math.cos(a)*v,g:17,dr:.8,s:R(.02,.055),c:[2.7,1.6,.55],L:R(.4,1.1)})}
  lamp(1,[1.6,.5,3.4],[1,.70,.34],0,.6);seq().tw(0,1.1,k=>{LA[1].i=9*(1-k);LA[1].p[1]=.5+8*k})});
 on(1.1,()=>rain(90,.9));if(g.nw!==1)[2.08,3.22].forEach(t=>on(t,()=>rain(80,.85)));on(g.nw===1?2.6:3.7,()=>{if(A.win===1)winPanel()})}
function winPanel(){A.win=2;A.po=V.t;ui.hide();setM('over')}
const RP={on:false,t:0,s:0,b:0,i0:0,hit:0,bk:0,az:0,sg:1,v:.62};
function replay(){if(busy||RC.c<200||!FA.cr)return;const tot=Math.min(RC.c,Math.round((RC.t-RC.t0+1)/HT)),st=RC.t-tot*HT;RP.i0=(RC.i-tot+RC.n*4)%RC.n;RP.s=Math.max(0,Math.floor((RC.tc-st-1.5)/HT));RP.c1=false;RP.b=tot-1;RP.hit=RC.tc-st;RP.bk=Math.max(0,RC.t0-st);{// 换一边看：站在它倒下来的那个方向的斜前面，砖朝着镜头倒过来。两边挑离刚才远的那一边
  const c=heap(),z=CM.k?CM.k[1]:.6,f=Math.atan2(c[0],c[2]),w=wide()?.95:.62,far=a=>Math.abs(((a-z)%TAU+TAU*1.5)%TAU-PI);RP.sg=far(f+w)>far(f-w)?-1:1;RP.az=Math.hypot(c[0],c[2])>.5?f-RP.sg*w:z+1.9}
 RP.v=.62;RP.on=true;RP.t=0;RP.h1=RP.h2=false;PT.length=0;pose();setM('replay');sfx.swish()}
function replayStep(dt){if(!RP.on)return;RP.t+=dt;const s=RP.s*HT,v=s<RP.hit-.22?.62:s<RP.hit+.10?.17:mix(.17,.85,ss(RP.hit+.10,RP.hit+.40,s));RP.v=v;RP.s+=dt*v/HT;const n=RP.s*HT;if(!RP.h1){RP.h1=true;sfx.break_()}if(!RP.h2&&n>=RP.hit){RP.h2=true;sfx.crash(.85);A.shake=.035;haptic(60)}if(RP.s>=RP.b-1||n>RP.hit+1.9)replayEnd()}
function replayEnd(){RP.on=false;sfx.hush();if(mode==='replay'){A.win=2;A.po=V.t;setM('over')}}
function replayPose(i,o){const s=Math.min(RP.b-1,RP.s),k=Math.floor(s),t=s-k,a=((RP.i0+k)%RC.n)*NB*7+i*7,b=((RP.i0+k+1)%RC.n)*NB*7+i*7,f=RC.f;for(let j=0;j<3;j++)o[j]=mix(f[a+j],f[b+j],t);slerp(f.subarray(a,a+7),f.subarray(b,b+7),t,o)}
const ps=[0,0,0,0,0,0,1];
function pose(){const al=PHY.on?clamp(PHY.acc/HT):1;if(RP.on){const s=Math.min(RP.b-1,RP.s),k=Math.floor(s),a=(RP.i0+k)%RC.n*3,b=(RP.i0+k+1)%RC.n*3;for(let j=0;j<3;j++)V.bo[j]=mix(RC.g[a+j],RC.g[b+j],s-k)}else for(let j=0;j<3;j++)V.bo[j]=mix(PHY.PP[PG*3+j],W0.P[PG*3+j],al);for(let i=0;i<NB;i++){const o=i*12,g=i===SEL.b?SEL.g*(SEL.bad?-1:1):0;
  if(RP.on)replayPose(i,ps);else if(BD.on)buildPose(i,ps);else if(i===FL.b&&FL.p){for(let j=0;j<3;j++)ps[j]=FL.p[j];for(let j=0;j<4;j++)ps[3+j]=FL.q[j]}
  else{const P=W0.P,Q=W0.Q,p=PHY.PP,q=PHY.PQ;for(let j=0;j<3;j++)ps[j]=mix(p[i*3+j],P[i*3+j],al);let d=0;for(let j=0;j<4;j++)d+=q[i*4+j]*Q[i*4+j];const s=d<0?-1:1;let l=0;for(let j=0;j<4;j++){const v=q[i*4+j]*(1-al)*s+Q[i*4+j]*al;ps[3+j]=v;l+=v*v}l=1/Math.sqrt(l||1);for(let j=3;j<7;j++)ps[j]*=l}
  BA[o]=ps[0];BA[o+1]=ps[1];BA[o+2]=ps[2];BA[o+3]=W0.H[i*3+1]||BH;BA[o+4]=ps[3];BA[o+5]=ps[4];BA[o+6]=ps[5];BA[o+7]=ps[6];BA[o+8]=i;BA[o+9]=g;BA[o+10]=0;BA[o+11]=0}}
const btn=(t,c,f)=>{const b=el('button',c,t);b.type='button';b.onclick=()=>{audioOn();f(b)};return b};
const wide=()=>innerWidth>=640&&innerWidth>innerHeight;
const fit=(e,mn)=>{if(!e)return;e.style.fontSize='';const w=e.clientWidth;if(!w||e.scrollWidth<=w+1)return;const s=parseFloat(getComputedStyle(e).fontSize);e.style.fontSize=Math.max(mn,Math.floor(s*w/e.scrollWidth*.985))+'px'};
const fits=()=>{for(const[i,m]of[['whN',17],['ftN',20],['wnN',22]])fit($(i),m)};
const txt=(id,t)=>{const e=$(id);if(e.textContent!==t)e.textContent=t};
const pop=(e,c='pop')=>{e.classList.remove(c);void e.offsetWidth;e.classList.add(c)};
let uiKey='',showNm=false;
const TIP=['敲一敲，声音脆的好抽','按住它，拖出来','滑旁边，绕着塔看'];
const ui={
 who(){const g=S.g,h=$('hud');txt('whL',g.n===1?(S.pb?'最好一次 '+S.pb+' 块':'看你能抽几块'):'轮到');txt('whN',g.n===1?nameOf(0):nameOf(g.o));txt('stK',String(g.k+1));txt('stT',String(LIM));$('stT').parentNode.className='';pop(h,'new');ui.lean(true);ui.tip(g.k===1?2:0,true);fits()},
 time(){},
 lean(now){const v=Math.min(99,A.lean),t=v.toFixed(1);txt('stL',t);$('stL').parentNode.className=v>=4?'bad':''},
 left(l){const e=$('stT'),t=String(Math.max(0,Math.ceil(l)));txt('stT',t);e.parentNode.className=l<=5?'bad':''},
 tick(k){const b=$('big');b.textContent=k;pop(b,'on')},
 quake(n){$('big').className='';const e=$('qk');txt('qkT',n===1?'时间到，大鼓震桌子':'第 '+n+' 下，越来越大');pop(e,'on')},
 count(){pop($('stK').parentNode,'got');ui.tip(-1)},
 tip(n,first){const e=$('tip');if(n<0){e.className='';return}const g=S.g;if(!first&&n===1&&g.k>2&&e.className==='')return;if(first&&g.k>1&&(g.n===1||g.k>=g.n)){e.className='';return}txt('tip',TIP[n]);e.className='on'},
 wen(){const p=scr2([W0.P[SEL.b*3]||0,(TW.top+1)*.6+.2,W0.P[SEL.b*3+2]||0]),e=$('wen');e.style.left=clamp(p[0],60,G.cw-60)+'px';e.style.top=clamp(p[1],150,G.ch-120)+'px';pop(e,'on')},
 fell(){const g=S.g,f=$('fate');txt('ftN',g.n===1?'抽了 '+g.k+' 块':nameOf(g.ls));txt('ftT',g.n===1?(g.nw===1?'新纪录':g.k===S.pb&&g.nw===2?'第一次的成绩':'最好一次 '+S.pb+' 块'):g.md===2&&g.ph==='fell'?'出局，还有 '+alive(g)+' 个人':'第 '+(g.k+1)+' 块，塔塌了');f.className='on';fits()},
 win(){const g=S.g,w=$('win'),o=order(g)[0];txt('wnN',g.n===1?'新纪录':nameOf(o)+' 赢了');txt('wnT',g.n===1?'抽了 '+g.k+' 块':'留到最后，一共抽了 '+g.c[o]+' 块');w.className='on';fits()},
 hide(){for(const i of['fate','win','big','qk','wen'])$(i).className=''}};
const head=(t,s,c)=>{const h=el('div','ph'+(c?' '+c:''));h.append(el('h2',null,t));if(s)h.append(el('p',null,s));return h},acts=(...b)=>{const d=el('div','acts');d.append(...b);return d};
function names(n){const w=el('div','flds');for(let i=0;i<n;i++){const l=el('label','fld'),q=el('input');q.type='text';q.maxLength=8;q.value=S.nm[i]||'';q.placeholder=n===1?'你':CJK[i]+'号';q.setAttribute('aria-label',CJK[i]+'号的名字');q.autocomplete='off';q.enterKeyHint='done';q.oninput=()=>{S.nm[i]=q.value;save()};q.onkeydown=e=>{if(e.key==='Enter')q.blur()};l.append(el('span',null,i+1),q);w.append(l)}return w}
const VIEW={
 home(p){const g=S.g,go=g&&g.ph!=='end',t2=el('img','ttl2');t2.src='./ttl.webp';t2.alt='';p.append(t2);const sg=el('div','seg');sg.setAttribute('role','group');sg.setAttribute('aria-label','几个人玩');const nm=el('div','nmw'),tg=btn('','lnk',()=>{showNm=!showNm;sfx.ui();re()}),ml=el('div','two');ml.setAttribute('role','group');ml.setAttribute('aria-label','怎么算输赢');const ld=el('p','lead');
  const st=btn('','pri',()=>{if(busy)return;sfx.swish();start(S.n)}),re=()=>{[...sg.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.n===i+1));[...ml.children].forEach((b,i)=>b.setAttribute('aria-pressed',S.md===i+1));ml.hidden=S.n===1;tg.textContent=showNm?'收起名字':S.n===1?'改名字':'写上名字';nm.replaceChildren(...(showNm?[names(S.n)]:[]));showNm?B.dataset.n=1:delete B.dataset.n;st.textContent=S.n===1?'一个人开始':CJK[S.n-1].replace('二','两')+'个人开始';
   ld.textContent=S.n===1?'从塔里抽一块金砖，放到塔顶。看你能抽几块，塔才倒。'+(S.pb?'最好一次 '+S.pb+' 块。':''):'一台手机轮流玩。每人抽一块金砖，放到塔顶。'+(S.md===2?'弄塌的人出局，剩下最后一个赢。':'塔倒在谁手上，谁输。');measure()};
  for(let i=1;i<=NMAX;i++)sg.append(btn(String(i),'',()=>{S.n=i;save();sfx.ui();re()}));ml.append(btn('倒一次就结束','',()=>{S.md=1;save();sfx.ui();re()}),btn('留到最后','',()=>{S.md=2;save();sfx.ui();re()}));
  const row=el('div','set'),sh=el('div','slr');sh.append(el('span','sl','几个人'),tg);row.append(sh,sg);p.append(ld,row,ml,nm);if(go){p.append(btn('接着玩','pri',()=>{if(busy)return;sfx.swish();cutTo(()=>{ui.hide();enter()})}),acts(st));st.className=''}else p.append(st);re()},
 over(p){if(A.win!==2)return;const g=S.g,o=order(g),w=g.md===2&&g.n>1;
  if(g.n===1){p.append(head('抽了 '+g.k+' 块',g.nw===1?'新纪录，比上次多':g.nw===2?'这是第一次的成绩，再来就有得比':g.k===S.pb?'跟最好一次一样':'最好一次 '+S.pb+' 块',g.nw===1?'':'pl'))}
  else{p.append(w?head(nameOf(o[0])+' 赢了','最后一座塔，'+nameOf(g.ls)+' 弄塌的'):head(nameOf(g.ls)+' 弄塌了',g.k?'这座塔一共抽了 '+g.k+' 块':'第一块就塌了','bad'));const l=el('div','lst');for(const i of o){const r=el('p',w?(i===o[0]?'wn':''):i===g.ls?'hi':'');r.append(el('b',null,nameOf(i)),el('i',null,w?(g.al[i]?'留到最后':'第 '+(g.ot.indexOf(i)+1)+' 座出局'):i===g.ls?'弄塌了':''),el('strong',null,g.c[i]+' 块'));l.append(r)}l.onscroll=()=>more(l);p.append(l)}
  p.append(btn('再来一座','pri',()=>{if(busy)return;sfx.swish();start(g.n)}));const a=acts(btn('换人数','',()=>{sfx.ui();goHome(true)}));if(RC.c>200&&FA.cr)a.prepend(btn('再看一次','',()=>replay()));p.append(a)}};
function goHome(end){if(busy&&mode!=='calm')return;if(end)S.g=null;S.hm=1;save();awake(false);sfx.swish();cutTo(()=>{ui.hide();homeSet();setM('home')})}
function homeSet(){fresh();TW.load(HOME);for(let i=0;i<30;i++)W0.step(HT);TW.mark();PHY.PP.set(W0.P);PHY.PQ.set(W0.Q);PHY.acc=0;Object.assign(LT,{amb:1,key:1,bk:1,gd:.16,r:3,c:GOLDC});Object.assign(V,{amb:1,key:1,bk:1});A.az=.62;A.el=.10}
function setM(m){mode=m;B.dataset.m=m;const g=S.g;B.dataset.solo=g&&g.n===1&&m!=='home'?1:0;if(m!=='home'){delete B.dataset.n;showNm=false}const p=$('panel');p.replaceChildren();p.dataset.k=m;VIEW[m]&&VIEW[m](p);if(VIEW[m]&&(m!==uiKey||m==='over')){p.classList.remove('in');void p.offsetWidth;p.classList.add('in')}uiKey=m;if(m!=='turn')ui.tip(-1);if(m!=='turn'&&m!=='fall')$('big').className='';measure();fits()}
let tT=0;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),1500)}
const BX=[0,0,1,1];
const insets=()=>{const c=getComputedStyle($('ins'));return[c.paddingTop,c.paddingRight,c.paddingBottom,c.paddingLeft].map(v=>parseFloat(v)||0)};let IN=[0,0,0,0];
function more(l){l.classList.toggle('more',l.scrollHeight-l.clientHeight-l.scrollTop>6)}
function measure(){for(const l of document.querySelectorAll('.panel>.lst'))more(l);IN=insets();const w=innerWidth,h=innerHeight,pe=$('panel'),p=pe.getBoundingClientRect(),has=pe.children.length>0;BX[0]=IN[3];BX[2]=w-IN[1];BX[1]=mode==='home'?(wide()?54:($('ttl').getBoundingClientRect().bottom||60)):60+IN[0];BX[3]=h-10-IN[2];if(has){if(wide())BX[2]=Math.max(240,p.left+86);else BX[3]=p.top+(h<641?14:24)}if(BX[3]-BX[1]<120)BX[1]=Math.max(40,BX[3]-120)}
const ring=(r,y,o=[])=>{for(let k=0;k<12;k++){const a=k/12*TAU;o.push([Math.sin(a)*r,y,Math.cos(a)*r])}return o};
const nz1=(t,s)=>Math.sin(t*1.7+s)*.5+Math.sin(t*2.9+s*2.3)*.3+Math.sin(t*5.3+s*1.1)*.2;
const PLR=2.98,plin=(o=[])=>ring(PLR,-PF,ring(2.12,0,o));
Object.assign(A,{az:.62,el:.12,vaz:0,vel:0,taz:null,th:7.2});
const towerH=()=>{let y=0;for(let i=0;i<NB;i++)if(W0.on[i]===1)y=Math.max(y,W0.P[i*3+1]+.3);return y};
function allPts(){const ld=mode==='fall'?.3*A.ts:0,rs=RP.on?Math.floor(Math.min(RP.b-1,RP.s+.3*RP.v/HT)):0,at=i=>{const v=W0.V,o=i*12;if(RP.on){const a=((RP.i0+rs)%RC.n)*NB*7+i*7;return[RC.f[a],RC.f[a+1],RC.f[a+2]]}return ld?[BA[o]+v[i*6]*ld,Math.max(.3-PF,BA[o+1]+v[i*6+1]*ld),BA[o+2]+v[i*6+2]*ld]:[BA[o],BA[o+1],BA[o+2]]};let x=0,y=0,z=0;for(let i=0;i<NB;i++){const p=at(i);x+=p[0]/NB;y+=p[1]/NB;z+=p[2]/NB}const L=[],pt=a=>a.flatMap(q=>[q[1],q[2]]).map(q=>[q[0],Math.max(-PF,q[1]+.2),q[2]]);for(let i=0;i<NB;i++){const o=i*12,p=at(i),a=BA[o+4],b=BA[o+5],c=BA[o+6],w=BA[o+7],ax=[1-2*(b*b+c*c),2*(a*b+w*c),2*(a*c-w*b)];L.push([Math.hypot(p[0]-x,p[2]-z),V3.add(p,ax,1.55),V3.add(p,ax,-1.55)])}L.sort((p,q)=>p[0]-q[0]);return{c:[x,y,z],p:pt(L.slice(0,NB-3)),q:pt(L.slice(NB-3))}}
const elO=()=>G.ch<641&&!wide()?.38:.46;
function bestAz(a0){const q=allPts(),P=plin(mode==='over'?q.p:q.p.concat(q.q)),hp=heap(),as=G.cw/G.ch,el=elO(),se=Math.sin(el),ce=Math.cos(el),bw=(BX[2]-BX[0]-20)/G.cw*as,bh=mode==='over'?(BX[3]-BX[1]-20)/G.ch:.44,need=a=>{const s=Math.sin(a),c=Math.cos(a);let x0=9e9,x1=-9e9,y0=9e9,y1=-9e9;for(const p of P){const x=p[0]*c-p[2]*s,y=p[1]*ce-(p[0]*s+p[2]*c)*se;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}return Math.max((x1-x0)/bw,(y1-y0)/bh)*(hp[0]*s+hp[2]*c<0?1.10:1)};
 let b=a0,m=need(a0)*.97;for(let k=-8;k<=8;k++){const a=a0+k*.164,n=need(a)*(1+.006*Math.abs(k));if(n<m){m=n;b=a}}return b}
function shotOf(){const w=wide(),t=V.t,q=calm.matches?0:1,W=G.cw,H=G.ch,h=Math.max(2,A.th);
 if(mode==='home')return fitCam({el:A.el,az:A.az,tgt:[0,(h-PF)/2,0],fov:.42,pts:plin(ring(2.12,h)),box:[BX[0]+14,BX[1],BX[2]-14,BX[3]+(w?-4:H<641?10:6)]});
 if(mode==='over'&&A.tw)return fitCam({el:.15,az:A.az,tgt:[0,(h-PF)/2,0],fov:.42,pts:plin(ring(2.12,h)),box:A.win===1?w?[W*.2,H*(H<520?.40:.36),W*.8,H*.97]:[BX[0]+8,H*.41,BX[2]-8,H*.95]:[BX[0]+10,BX[1]+6,BX[2]-10,BX[3]-14]});
 if(mode==='fall'||mode==='over'||mode==='replay'){const q=allPts(),f=mode==='over'?[BX[0]+10,BX[1]+6,BX[2]-10,BX[3]-14]:FA.st&&mode==='fall'?w?[W*.12,H*.46,W*.88,H*.96]:[8,H*.44,W-8,H*.94]:w?[W*.18,H*.08,W*.82,H*.94]:[8,H*.17,W-8,H*.86];
  const o={el:mode==='replay'?.14:mode==='fall'&&!FA.cr?.12:mode==='over'?elO():.34,az:A.az,tgt:[q.c[0],q.c[1],q.c[2]],fov:.50,pts:plin(q.p),box:f},c=fitCam(o);if(mode!=='over')return c;
  o.pts=o.pts.concat(q.q);const e=fitCam(o),k=clamp((c[2]*1.12-c[2])/Math.max(1e-6,e[2]-c[2]));return c.map((v,i)=>v+(e[i]-v)*k)}
 const P=ring(2.12,0,ring(2.12,h));if(HD.b>=0&&HD.mv){const b=HD.b,c=TW.out(),s=Math.sign(c)||1,ax=TW.h.ax,e=1.5+Math.abs(c)*.42;P.push([ax[0]*s*e,W0.P[b*3+1],ax[1]*s*e])}
 const tp=IN[0]+(H<520?64:H<640?122:150),bt=IN[2]+(H<520?52:H<700?74:92);return fitCam({el:A.el,az:A.az,tgt:[0,h/2,0],fov:.42,pts:P,box:w?[W*.16,IN[0]+(H<520?48:70),W*.84,H-bt+10]:[W*.15,tp,W*.85,H-bt]})}
let camW=0;
function camera(dt){const w0=wide();
 if(mode!=='replay'){const h=FA.on?Math.max(1.5,towerH()):towerH();A.th+=(h-A.th)*(1-Math.exp(-dt*(FA.on?2.2:3)))}
 if(A.taz!=null){const d=A.taz-A.az;A.az+=d*(1-Math.exp(-dt*9));if(Math.abs(d)<.004){A.az=A.taz;A.taz=null}}else if(!OR.id){A.az+=A.vaz*dt;A.vaz*=Math.exp(-dt*3.2);A.el+=A.vel*dt;A.vel*=Math.exp(-dt*5)}A.el=clamp(A.el,.04,.66);
 if(mode==='home'&&!OR.id)A.az+=dt*.16*(calm.matches?0:1);else if(mode==='over'&&!OR.id){
  if(A.win===2&&!A.tw&&!w0&&!calm.matches){const k=V.t-A.po;if(FA.ov!==A.po){FA.ov=A.po;FA.az=bestAz(A.az);FA.gl=true}if(A.vaz||A.taz!=null)FA.gl=false;if(FA.gl&&k<3)A.az+=(FA.az-A.az)*(1-Math.exp(-dt*2.2))}
  A.az+=dt*(A.win===1?.34:A.tw||w0?.09:.06*Math.cos(.24*(V.t-A.po)))*(calm.matches?0:1)}
 if(mode==='fall'&&!calm.matches){if(!FA.dir){const d=heap(),s=FA.t>.05&&Math.hypot(d[0],d[2])>.05;if(s){const f=Math.atan2(d[0],d[2]),a1=f+PI/2,a2=f-PI/2,n=a=>A.az+(((a-A.az)%TAU+TAU*1.5)%TAU-PI),q=[n(a1),n(a2)].sort((x,y)=>Math.abs(x-A.az)-Math.abs(y-A.az))[0];FA.dir=1;FA.az=A.az+clamp(q-A.az,-.95,.95)}}else A.az+=(FA.az-A.az)*(1-Math.exp(-dt*1.5));if(FA.cr&&!w0&&FA.t>FA.ct+.3+.35*FA.look&&FA.look<8){FA.look++;FA.az=bestAz(FA.look>1?FA.az:A.az)}}
 if(mode==='replay')A.az=RP.az+RP.sg*.35*RP.t*(calm.matches?0:.32);
 camW=mode==='fall'?(FA.cr?.5:.8-.42*ss(1.2,1.7,FA.t)):mode==='replay'?.5:mode==='over'?A.win===2&&V.t-A.po<1.4?.36:.9:mode==='home'||OR.id||A.taz!=null?.22:.5;
 const c=shotOf(),k=CM.k;if(k){k[0]=c[0]+(k[0]-c[0])*(mode==='home'||mode==='turn'||mode==='calm'||mode==='lift'||mode==='build'?Math.exp(-dt*14):1);if(mode!=='over'||A.wt>1)k[1]=c[1]+(((k[1]-c[1])%TAU+TAU*1.5)%TAU-PI)*Math.exp(-dt*14)}
 if(mode==='replay'&&!RP.c1){RP.c1=true;CM.k=null}camTo(c,camW,dt);
 A.shake*=Math.exp(-dt*(A.ts<1?3:6.5));A.shT+=dt*27*(A.ts<1?.5:1);const as=G.cw/G.ch,am=calm.matches?0:A.shake;V.sh=[nz1(A.shT,1)*am/Math.max(as,.6)*.8,nz1(A.shT*1.13,7)*am];V.roll+=nz1(A.shT*.7,3)*am*.4;V.vig=mix(V.vig,mode==='fall'&&!FA.cr?.72:.46+.16*A.risk,1-Math.exp(-dt*4))}
function dustIdle(dt){A.di=(A.di||0)-dt;if(A.di>0||PT.length>200)return;A.di=.16;emit({x:R(-6,6),y:R(.3,9),z:R(-6,6),vx:R(-.1,.1),vy:R(-.05,.12),vz:R(-.1,.1),k:0,s:R(.012,.026),c:[.95,.60,.26],a:.42*Math.min(1,V.amb*1.3),L:R(4,7),dr:.1,fi:1.5,fo:2})}
const CALM=['home','over','build','calm'],quiet=()=>CALM.includes(mode)||mode==='turn'&&!PTR.size&&!TM.on&&W0.still>.5;
let mT=0;
function step(dt){NOW+=dt*1000;V.t+=dt;for(const q of RUN){q.step(dt);if(q.done)RUN.delete(q)}
 const e=1-Math.exp(-dt*LT.r);V.amb=mix(V.amb,LT.amb,e);V.key=mix(V.key,LT.key,e);V.bk=mix(V.bk,LT.bk,e);const ge=1-Math.exp(-dt*LT.r*1.6),rk=mode==='turn'?A.risk:0,gc=V.gd,tc=TM.qt>=0||rk>.55?REDC:LT.c;for(let i=0;i<3;i++)gc[i]=mix(gc[i],tc[i],ge);gc[3]=mix(gc[3],Math.max(LT.gd,rk>.55?.25+.55*rk*(.7+.3*Math.sin(V.t*7)):0),ge);
 buildStep(dt);timeStep(dt);physStep(dt);flyStep(dt);fallStep(dt);hitsOut();replayStep(dt);if(mode==='over')A.wt+=dt;
 {const h=mode==='turn'&&HD.b<0?held():-1;if(h>=0){/* 手指还按着：一直亮着，知道自己按的是哪一块 */if(SEL.b!==h)SEL.g=0;SEL.b=h;SEL.bad=0;SEL.g=Math.max(.34,SEL.g-dt*SEL.d)}
 else if(!(HD.mv&&HD.b===SEL.b)&&SEL.b>=0){SEL.g-=dt*SEL.d;if(SEL.g<=0){SEL.g=0;SEL.b=-1}}}
 mT-=dt;if(mT<=0){mT=.05;if(mode==='turn'||mode==='lift'||mode==='calm'){A.lean=TW.lean();const m=TW.margin(),r=clamp((.36-m)/.36),sw=clamp(W0.mxv*.5);A.rk0=mode==='turn'&&HD.b<0&&W0.still>.4?r*.6:Math.max(r,sw*.5)}else if(mode==='home'){A.lean=0;A.rk0=0}else A.rk0=0;if(mode==='turn'||mode==='lift'||mode==='calm')ui.lean()}
 A.risk=mix(A.risk,A.rk0||0,1-Math.exp(-dt*5));if(mode==='turn'||mode==='lift'||mode==='calm'){sfx.sway(HD.b>=0||FL.b>=0||mode==='calm'?clamp(A.risk*1.15):clamp(A.risk*.4));V.dg=Math.max(V.dg*Math.exp(-dt*6),A.risk>.5?(A.risk-.5)*.8*(.75+.25*Math.sin(V.t*7)):0)}else if(mode!=='fall')V.dg*=Math.exp(-dt*5);
 if(mode==='turn'){if(TM.on)ui.left(LIM-TM.t);A.idle+=dt;if(!TM.on&&A.idle>9&&$('tip').className==='')ui.tip(0,true),$('tip').className='on'}
 if(HD.b>=0&&HD.mv){const b=HD.b,v=Math.abs(W0.V[b*6]*TW.h.ax[0]+W0.V[b*6+2]*TW.h.ax[1]),q=proj([W0.P[b*3],W0.P[b*3+1],W0.P[b*3+2]]),p=clamp(q[0]*2-1,-1,1);HD.v=mix(HD.v,v,1-Math.exp(-dt*30));sfx.drag(HD.v<.04?0:HD.v,HD.lv,p);if(HD.st<=0&&v>.7&&HD.v<.45&&HD.lv>.35){HD.st=.5;sfx.slip(HD.lv,p);haptic(9)}HD.st-=dt;HD.hv=(HD.hv||0)+v*dt;if(HD.hv>.34){HD.hv=0;haptic(5)}}
 stepP(dt*(FA.on?Math.max(.2,A.ts):RP.on?.45:1));dustIdle(dt);V.ext=FA.on||RP.on?V.ext:mix(V.ext,Math.max(9,A.th*.72+3.4),.1);camera(dt);hammerPose(dt);pose();arrow()}
let last=0;
function frame(t){const raw=(t-last)/1000;last=t;if(!gl.isContextLost()){const dt=Math.min(.05,Math.max(0,raw));if(dt>0)step(dt);if(ZU.w&&quiet())upZ();draw();pace(raw)}requestAnimationFrame(frame)}
function ray(x,y){const iv=inv4(V.vp),nx=x/G.cw*2-1,ny=1-y/G.ch*2,f=z=>{const q=[0,1,2,3].map(i=>iv[i]*nx+iv[4+i]*ny+iv[8+i]*z+iv[12+i]);return[q[0]/q[3],q[1]/q[3],q[2]/q[3]]},a=f(-1),b=f(1);return{o:V.eye,d:V3.nz(V3.sub(b,a))}}
function hitB(x,y){const r=ray(x,y);let bt=1e9,bi=-1;for(let i=0;i<NB;i++){if(W0.on[i]!==1)continue;const m=i*9,M=W0.M,p=V3.sub(r.o,[W0.P[i*3],W0.P[i*3+1],W0.P[i*3+2]]);let t0=-1e9,t1=1e9;for(let k=0;k<3;k++){const ax=[M[m+k*3],M[m+k*3+1],M[m+k*3+2]],o=V3.dot(p,ax),d=V3.dot(r.d,ax),h=W0.H[i*3+k];if(Math.abs(d)<1e-7){if(Math.abs(o)>h){t0=1e9;break}continue}let a=(-h-o)/d,b=(h-o)/d;if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b)}if(t0<=t1&&t0>0&&t0<bt){bt=t0;bi=i}}return bi<0?null:{b:bi,p:V3.add(r.o,r.d,bt),t:bt}}
function pick(x,y){let h=hitB(x,y);if(h)return h;for(const q of[9,17]){let best=null;for(let k=0;k<8;k++){const a=k/8*TAU,c=hitB(x+Math.cos(a)*q,y+Math.sin(a)*q);if(c&&(!best||c.t<best.t))best=c}if(best)return best}return null}
const PTR=new Map(),OR={id:0};
const canTurn=()=>['turn','lift','calm','build','over','home'].includes(mode);
cv.addEventListener('pointerdown',e=>{audioOn();if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(_){}
 const q={x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),k:'',b:-1,mv:0};if(mode==='turn'&&!busy&&![...PTR.values()].some(p=>p.k==='pull'&&!p.done)){const h=pick(q.x,q.y);if(h&&HD.b<0){if(TW.legal(h.b)){q.k='pull';q.b=h.b;q.p=h.p;knock(h.b,h.p)}else q.bad=h.b}}
 if(!q.k&&canTurn()&&!OR.id){q.k='orbit';OR.id=e.pointerId||-1;A.vaz=A.vel=0;A.taz=null}if(mode==='over'&&A.win===1&&A.wt>2.2)winPanel();if(mode==='replay'&&RP.t>.5)replayEnd();PTR.set(e.pointerId,q)});
cv.addEventListener('pointermove',e=>{const q=PTR.get(e.pointerId);if(!q){if(e.pointerType==='mouse')hover(e);return}const dx=e.clientX-q.x,dy=e.clientY-q.y;q.x=e.clientX;q.y=e.clientY;q.mv=Math.max(q.mv,Math.hypot(q.x-q.x0,q.y-q.y0));
 if(q.k==='orbit'){const n=performance.now(),dt=Math.max(.004,(n-(q.lt||n-16))/1000);q.lt=n;const k=.0074*Math.min(1.35,390/Math.min(G.cw,G.ch)+.25);A.az-=dx*k;A.el=clamp(A.el+dy*k*.42,.04,.66);A.vaz=mix(A.vaz,-dx*k/dt,.35);A.vel=mix(A.vel,dy*k*.42/dt,.3);if(q.mv>8&&mode==='turn'&&$('tip').textContent===TIP[2])ui.tip(-1);return}
 if(q.k!=='pull'||mode!=='turn')return;if(HD.b<0){if(q.mv<7||q.done)return;grab(q.b,q.p);q.n=1}if(HD.b!==q.b)return;const a=axisOn(q.b),mx=q.n?q.x-q.x0:dx,my=q.n?q.y-q.y0:dy;q.n=0;pullBy((mx*a.x+my*a.y)/a.k,(mx*a.sx+my*a.sy)*.35/a.sk)});
const up=e=>{const q=PTR.get(e.pointerId);if(!q)return;PTR.delete(e.pointerId);if(OR.id===(e.pointerId||-1)){OR.id=0;if(performance.now()-(q.lt||0)>90)A.vaz=A.vel=0;A.vaz=clamp(A.vaz,-7,7);A.vel=clamp(A.vel,-2,2)}if(q.k==='pull'&&HD.b===q.b)letGo();if(q.bad!=null&&q.mv<8&&mode==='turn')noTouch(q.bad)};
for(const k of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(k,up);
for(const k of['touchstart','touchmove','touchend','gesturestart','dblclick','contextmenu'])document.addEventListener(k,e=>{if((e.target===cv||e.touches&&e.touches.length>1)&&e.cancelable)e.preventDefault()},{passive:false});
let hvT=0;function hover(e){const n=performance.now();if(n-hvT<60)return;hvT=n;const h=mode==='turn'&&!busy?hitB(e.clientX,e.clientY):null;cv.style.cursor=h?TW.legal(h.b)?'pointer':'not-allowed':canTurn()?'grab':''}
function axisOn(b){const m=b*9,M=W0.M,c=[W0.P[b*3],W0.P[b*3+1],W0.P[b*3+2]],ax=TW.h.b===b?[TW.h.ax[0],0,TW.h.ax[1]]:[M[m],0,M[m+2]],p=scr2(V3.add(c,ax,-1)),q=scr2(V3.add(c,ax,1)),d=[(q[0]-p[0])/2,(q[1]-p[1])/2],l=Math.hypot(...d)||1,s=[-ax[2],0,ax[0]],u=scr2(V3.add(c,s,-1)),v=scr2(V3.add(c,s,1)),e=[(v[0]-u[0])/2,(v[1]-u[1])/2],n=Math.hypot(...e)||1;
 return{x:d[0]/l,y:d[1]/l,k:clamp(l,34,62),sx:e[0]/n,sy:e[1]/n,sk:Math.max(30,n),c,ax}}
const held=()=>{for(const p of PTR.values())if(p.k==='pull'&&!p.done)return p.b;return-1};
function arrow(){const a=$('ar'),b=$('ar2'),s=mode==='turn'&&!HD.auto?HD.b>=0?HD.b:held():-1;if(s<0){if(a._on){a._on=0;a.className=b.className=''}return}const q=axisOn(s),out=HD.b>=0?TW.out():0;for(const[e,d]of[[a,1],[b,-1]]){const p=scr2(V3.add(q.c,q.ax,d*2.05)),r=Math.atan2(q.y*d,q.x*d),hide=Math.abs(out)>.25&&Math.sign(out)!==d;e.style.transform='translate('+p[0].toFixed(1)+'px,'+p[1].toFixed(1)+'px) rotate('+r.toFixed(3)+'rad)';e.className=hide?'':'on'}a._on=1}
const turnBy=d=>{if(!canTurn())return;sfx.step();const t=A.taz??A.az;A.vaz=0;A.taz=t+d*PI/2;if($('tip').textContent===TIP[2])ui.tip(-1)};
const sndS=typeof SSnd!=='undefined'?new SSnd():null;let sndOn=false;
const sfx=new Proxy({},{get:(_,n)=>function(){if(!sndS||!sndOn||typeof sndS[n]!=='function')return;try{return sndS[n].apply(sndS,arguments)}catch(e){}}});
function audioOn(){if(!sndS)return;try{if(!sndOn){sndOn=true;sndS.start();sndS.set(!!S.snd);sndS.amb&&sndS.amb(true)}else sndS.start()}catch(e){}}
function sndBtn(){const b=$('bSnd');b.setAttribute('aria-pressed',!!S.snd);b.setAttribute('aria-label',S.snd?'声音：开':'声音：关')}
function setSnd(on){S.snd=on?1:0;save();sndBtn();audioOn();if(sndS&&sndS.set)sndS.set(!!on)}
$('bSnd').onclick=()=>{setSnd(!S.snd);sfx.ui()};$('bOut').onclick=()=>{audioOn();sfx.ui();goHome()};$('tL').onclick=()=>{audioOn();turnBy(-1)};$('tR').onclick=()=>{audioOn();turnBy(1)};
$('bRule').onclick=()=>{audioOn();sfx.ui();$('sheet').hidden=false;$('shX').focus()};const shut=()=>{$('sheet').hidden=true;$('bRule').focus()};$('shX').onclick=shut;
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('sheet').hidden){shut();return}if(!$('sheet').hidden||e.ctrlKey||e.metaKey||e.altKey||e.target.closest&&e.target.closest('input'))return;const d=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;if(d&&!e.repeat){e.preventDefault();audioOn();turnBy(d)}});
addEventListener('resize',()=>{resize();measure();fits()});
cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>location.reload());
document.addEventListener('visibilitychange',()=>{if(sndS&&sndS.hidden)try{sndS.hidden(document.hidden)}catch(e){}last=performance.now();if(document.hidden){PTR.clear();OR.id=0;const g=S.g;if(g&&g.ph==='turn'&&(mode==='turn'&&TM.on||mode==='lift'||mode==='calm')&&Tower.ok(g.sv)){backTurn(g)}save()}});
function backTurn(g){fresh();ui.hide();TW.load(g.sv);settleIn(30);toTurn(true)}
function warm(){homeSet();V.ray=.01;V.rad=.01;V.ca=.001;V.wv=[.5,.5,.2,.01];V.dg=.01;lamp(0,[0,3,0],[1,1,1],.1);for(let k=0;k<6;k++)emit({k,y:2,a:.01,l:.1,L:1,s:.1,c:[1,1,1]});SEL.b=3;SEL.g=.5;pose();mode='turn';camTo(shotOf(),0);V.ham=M4.T(0,8,0);draw();V.ham=null;mode='boot';fresh();CM.k=null}
const PIC=[];
async function boot(){sndBtn();const bar=$('ldB');let ok=false,net=false;try{ok=await glStart(k=>{bar.style.transform='scaleX('+k.toFixed(3)+')'})}catch(e){net=!!e.net;console.error(e.message)}if(!ok){B.dataset.m=net?'net':'nogl';return}
 for(const n of['ta','win','wen']){const i=new Image();i.src='./'+n+'.webp';PIC.push(i);i.decode&&i.decode().catch(()=>{})}picZ(PIC);
 resize();try{warm()}catch(e){console.error('热身：'+e.message)}
 const g=S.g,re=g&&!S.hm&&Date.now()-S.end<6e5&&Date.now()>=S.end-6e4;homeSet();if(re)enter();else setM('home');CM.k=null;A.th=towerH();requestAnimationFrame(t=>{last=t;$('load').classList.add('off');frame(t)})}
boot();
})();
