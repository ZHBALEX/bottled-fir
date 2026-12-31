/* Voyage 2027 — deterministic cinematic player, shared Three.js r180. */
(function(){
'use strict';
const T=THREE,DURATION=36,doc=document,$=id=>doc.getElementById(id);
const seek=$('seek'),play=$('play'),replay=$('replay'),elapsed=$('elapsed'),phase=$('phase'),greeting=$('greeting'),loading=$('loading'),full=$('fullscreen');
const clamp=T.MathUtils.clamp,sm=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const pose=t=>({x:-22+1.65*t,y:-15+19*sm(5,15.5,t)+26*sm(15,30,t),pitch:.30*(sm(4,10,t)-sm(15.5,24,t))});
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){loading.textContent='This experience requires WebGL 2. Please try another browser.';return;}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<750?1.25:1.6));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.outputColorSpace=T.SRGBColorSpace;doc.body.prepend(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,innerWidth/innerHeight,.15,650);
const sun=new T.Vector3(-.66,.32,-.67).normalize(),hemi=new T.HemisphereLight(0xd4edfa,0x607787,2.2),key=new T.DirectionalLight(0xffe0b3,3.1),fill=new T.DirectionalLight(0xa4d9ef,1.25);
key.position.copy(sun).multiplyScalar(80);fill.position.set(30,15,40);scene.add(hemi,key,fill);
const ship=globalThis.createER3(T);scene.add(ship);scene.fog=new T.FogExp2(0x0b5370,.028);
const noiseGL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float r=0.,a=.5;for(int i=0;i<5;i++){r+=a*noise(p);p=mat2(1.6,-1.2,1.2,1.6)*p+vec2(4.1,7.3);a*=.5;}return r;}`;
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uSun:{value:sun},uTime:{value:0},uSub:{value:1}},vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:noiseGL+`
uniform vec3 uSun;uniform float uTime,uSub;varying vec3 dir;
void main(){vec3 n=normalize(dir);float h=max(n.y,0.),s=max(dot(n,uSun),0.);vec3 c=mix(vec3(.72,.55,.37),vec3(.085,.24,.43),pow(h,.40));c+=vec3(.9,.49,.18)*pow(s,22.)*.5+vec3(4.,2.6,1.4)*pow(s,1500.);
vec2 p=n.xz/max(n.y+.15,.13)*2.1+vec2(uTime*.012,0.);float cloud=fbm(p),detail=fbm(p*2.4+vec2(3.4,1.));float density=smoothstep(.46,.68,cloud+.12*detail)*smoothstep(.0,.16,h);float lit=smoothstep(.4,.72,fbm(p+vec2(-.16,-.15))+.1*detail);vec3 cc=mix(vec3(.32,.37,.47),vec3(1.,.83,.58),lit);c=mix(c,cc,density*.92);vec3 water=mix(vec3(.012,.052,.095),vec3(.035,.28,.38),pow(max(n.y,0.),1.8));c=mix(c,water,uSub);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const sky=new T.Mesh(new T.SphereGeometry(520,48,32),skyMat);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
const NX=97,NZ=73,rgba=new Float32Array(NX*NZ*4);let snapshots=null,snapshotTime=-1;
const field=new T.DataTexture(rgba,NX,NZ,T.RGBAFormat,T.FloatType);field.minFilter=field.magFilter=T.NearestFilter;field.generateMipmaps=false;field.needsUpdate=true;
const U={uTime:{value:0},uField:{value:field},uHasField:{value:0},uSun:{value:sun},uSub:{value:1},uShip:{value:new T.Vector3()}};
function fieldAt(t){if(!snapshots||Math.abs(t-snapshotTime)<.0001)return;snapshotTime=t;const n=NX*NZ,k=Math.min(snapshots.frames-1,Math.max(0,t*snapshots.fps)),a=Math.floor(k),b=Math.min(a+1,snapshots.frames-1),w=k-a,ia=a*n,ib=b*n;for(let i=0;i<n;i++){rgba[i*4]=snapshots.height[ia+i]*(1-w)+snapshots.height[ib+i]*w;rgba[i*4+1]=(snapshots.foam[ia+i]*(1-w)+snapshots.foam[ib+i]*w)/255;rgba[i*4+3]=1;}field.needsUpdate=true;}
const waveGL=`
uniform float uTime,uHasField;uniform sampler2D uField;uniform vec3 uShip;
vec2 localField(vec2 p){vec2 uv=p/vec2(64.,48.)+.5;if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec2(0.);
vec2 g=clamp(uv*vec2(96.,72.),vec2(0.),vec2(95.999,71.999));vec2 a=floor(g),f=fract(g),sz=vec2(97.,73.);
vec2 ab=mix(texture2D(uField,(a+vec2(.5,.5))/sz).rg,texture2D(uField,(a+vec2(1.5,.5))/sz).rg,f.x);
vec2 cd=mix(texture2D(uField,(a+vec2(.5,1.5))/sz).rg,texture2D(uField,(a+vec2(1.5,1.5))/sz).rg,f.x);
vec2 edge=smoothstep(vec2(0.),vec2(.12),uv)*smoothstep(vec2(0.),vec2(.12),1.-uv);return mix(ab,cd,f.y)*edge.x*edge.y;}
float ambient(vec2 p){float h=0.;for(int i=0;i<8;i++){float a=float(i),k=.21*pow(1.46,a);vec2 d=vec2(cos(a*2.37+.2),sin(a*2.37+.2));h+=.53*pow(.66,a)*sin(k*dot(d,p)-sqrt(9.81*k)*uTime+a*1.71);}return h;}
vec2 wake(vec2 p){vec2 q=p-uShip.xz;float a=(uShip.y+1.)/4.5;float act=exp(-a*a);float dx=(q.x-5.)/4.,dz=(abs(q.y)-3.7)/2.,tx=(q.x+5.)/5.;float h=act*(1.05*exp(-dx*dx-q.y*q.y/10.)+.68*exp(-q.x*q.x/40.-dz*dz)-.58*exp(-tx*tx-q.y*q.y/12.));return vec2(h,abs(h)*.24);}
`;
const waterMat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:waveGL+`
varying vec3 p;varying float white;void main(){p=position;vec2 f=mix(wake(p.xz),localField(p.xz),uHasField);p.y=ambient(p.xz)+f.x;white=f.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:noiseGL+`
uniform float uTime,uSub;uniform vec3 uSun;varying vec3 p;varying float white;
void main(){vec3 v=normalize(cameraPosition-p),n=normalize(cross(dFdx(p),dFdy(p)));if(n.y<0.)n=-n;vec2 q=p.xz;float ripple=sin(q.x*4.5+q.y*2.8-uTime*2.2)+sin(q.x*2.1-q.y*6.2+uTime*2.9);n=normalize(n+vec3(.055*ripple,0.,.065*sin(q.x*5.3-q.y*3.7-uTime*1.8)));if(v.y<0.)n=-n;float f=.025+.975*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);float s=max(dot(r,uSun),0.);vec3 reflected=mix(vec3(.76,.58,.37),vec3(.12,.33,.54),pow(max(r.y,0.),.45));reflected+=vec3(2.,1.15,.52)*pow(s,160.);float slope=1.-abs(n.y);float foam=smoothstep(.15,.58,white+smoothstep(.60,.98,p.y)*smoothstep(.025,.22,slope)*.68);foam*=smoothstep(.23,.63,fbm(q*2.7+vec2(uTime*.18,-uTime*.15))+.15);vec3 c=mix(vec3(.013,.12,.19),reflected,f)+vec3(.08,.15,.17)*max(0.,dot(n,uSun));c=mix(c,vec3(.76,.88,.88),foam*.9);float dist=length(cameraPosition-p);c=mix(c,vec3(.53,.57,.58),1.-exp(-dist*.0025));vec3 under=mix(vec3(.018,.13,.18),vec3(.20,.66,.70),f*.65+.25*noise(q*2.));under+=vec3(.26,.42,.38)*pow(max(0.,dot(normalize(vec3(-.12,1.,.08)), -n)),12.);under=mix(under,vec3(.018,.10,.17),1.-exp(-dist*.033));c=mix(c,under,uSub);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
function tile(x0,x1,z0,z1,nx,nz){const geo=new T.PlaneGeometry(x1-x0,z1-z0,nx,nz).rotateX(-Math.PI/2).translate((x0+x1)/2,0,(z0+z1)/2);const o=new T.Mesh(geo,waterMat);o.frustumCulled=false;scene.add(o);}
const low=innerWidth<750;tile(-32,32,-24,24,low?100:160,low?75:120);tile(-160,-32,-160,160,38,84);tile(32,160,-160,160,38,84);tile(-32,32,-160,-24,32,38);tile(-32,32,24,160,32,38);
function random(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};}
const rng=random(2027),N=low?3000:6000,pos=new Float32Array(N*3),vel=new Float32Array(N*3),birth=new Float32Array(N),life=new Float32Array(N),size=new Float32Array(N);
for(let i=0;i<N;i++){const t=9.5+8.8*rng(),p=pose(t),side=rng()<.5?-1:1,along=-12+24*rng(),contact=p.y+along*Math.sin(p.pitch),k=i*3;birth[i]=t;life[i]=.6+1.8*rng();pos[k]=p.x+along;pos[k+1]=Math.max(-.4,Math.min(2.3,contact));pos[k+2]=side*(1.8+3.8*rng());vel[k]=-1.4-6*rng();vel[k+1]=2.4+7.6*rng();vel[k+2]=side*(1.8+6.4*rng());size[i]=.45+2.2*rng();}
const sprayGeo=new T.BufferGeometry();for(const [name,a,k] of [['position',pos,3],['velocity',vel,3],['born',birth,1],['life',life,1],['radius',size,1]])sprayGeo.setAttribute(name,new T.BufferAttribute(a,k));
const sprayMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},ratio:{value:renderer.getPixelRatio()},sub:{value:1}},vertexShader:`
attribute vec3 velocity;attribute float born,life,radius;uniform float clock,ratio;varying float a;void main(){float t=clock-born;vec3 p=position+velocity*t+vec3(0.,-4.9*t*t,0.);a=step(0.,t)*step(t,life)*step(-.5,p.y)*smoothstep(0.,.12,t)*(1.-smoothstep(life*.5,life,t));vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(radius*ratio*50./max(-mv.z,1.),1.,12.);if(a<.001)gl_Position=vec4(2.,2.,2.,1.);}`,fragmentShader:`
uniform float sub;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float alpha=(1.-smoothstep(.15,1.,d))*a*.72*(1.-sub*.6);gl_FragColor=vec4(.79,.92,.96,alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const spray=new T.Points(sprayGeo,sprayMat);spray.frustumCulled=false;scene.add(spray);
const strips=20,seg=16,curtainPos=new Float32Array(strips*(seg+1)*2*3),curtainUV=new Float32Array(strips*(seg+1)*2*2),curtainIndex=[];
for(let i=0;i<strips;i++)for(let j=0;j<=seg;j++){const k=(i*(seg+1)+j)*2;curtainUV.set([0,j/seg,1,j/seg],k*2);if(j<seg)curtainIndex.push(k,k+2,k+1,k+1,k+2,k+3);}
const curtainGeo=new T.BufferGeometry();curtainGeo.setAttribute('position',new T.BufferAttribute(curtainPos,3));curtainGeo.setAttribute('uv',new T.BufferAttribute(curtainUV,2));curtainGeo.setIndex(curtainIndex);
const curtainMat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{clock:{value:0},alpha:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform float clock,alpha;void main(){float a=sin(v.x*3.14159)*(1.-smoothstep(.72,1.,v.y))*(.45+.32*sin(v.y*36.-clock*11.+v.x*13.));gl_FragColor=vec4(.55,.81,.90,alpha*a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const curtain=new T.Mesh(curtainGeo,curtainMat);curtain.frustumCulled=false;scene.add(curtain);
function sheets(t,p){const a=sm(11,13.2,t)*(1-sm(17,20,t));curtain.visible=a>.015;curtainMat.uniforms.alpha.value=a*.75;curtainMat.uniforms.clock.value=t;if(!curtain.visible)return;for(let i=0;i<strips;i++){const side=i%2?1:-1,along=-11+(i>>1)*1.95,zz=side*(3.3+.7*Math.sin(i*1.2)),baseY=p.y+along*Math.sin(p.pitch)-1.2;for(let j=0;j<=seg;j++){let u=j/seg;for(let e=0;e<2;e++){const k=((i*(seg+1)+j)*2+e)*3;curtainPos[k]=p.x+along-u*u*4.3+(e-.5)*(.64+u*.24);curtainPos[k+1]=baseY-u*(2.2+Math.max(0,baseY)*.72)-.7*u*u;curtainPos[k+2]=zz+side*(u*1.8+.23*Math.sin(u*9+t*5+i));}}}curtainGeo.attributes.position.needsUpdate=true;}
const marineN=1400,marinePos=new Float32Array(marineN*3);for(let i=0;i<marineN;i++){marinePos[i*3]=(rng()-.5)*140;marinePos[i*3+1]=-35+rng()*34;marinePos[i*3+2]=(rng()-.5)*85;}
const marineGeo=new T.BufferGeometry();marineGeo.setAttribute('position',new T.BufferAttribute(marinePos,3));const marineMat=new T.PointsMaterial({color:0xa4d9e1,size:.13,transparent:true,opacity:.32,depthWrite:false});const marine=new T.Points(marineGeo,marineMat);scene.add(marine);
const shafts=new T.Group();scene.add(shafts);const rayMat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0},strength:{value:1}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform float clock,strength;void main(){float a=pow(max(0.,sin(v.x*3.14159)),3.)*max(0.,sin(v.y*3.14159))*(.025+.012*sin(clock*.9+v.y*7.))*strength;gl_FragColor=vec4(.24,.69,.80,a);}`});
for(let i=0;i<12;i++){let o=new T.Mesh(new T.PlaneGeometry(4+(i%4)*2,39),rayMat);o.position.set(-55+i*9,-18,-12+(i%4)*8);o.rotation.set(0,i*.62,-.28);shafts.add(o);}
const floor=new T.Mesh(new T.PlaneGeometry(145,100,30,24).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x234d53,roughness:1}));floor.position.y=-32;scene.add(floor);
const cameraKeys=[[0,22,3,39,0,0,0],[5,17,2,40,0,.2,0],[10,16,1,39,2,.2,0],[13,22,5,42,1,.6,0],[17,23,8,44,0,1,0],[23,19,10,46,0,1,0],[30,13,12,54,0,1,0],[36,4,18,72,0,1,0]];
function cameraAt(t,p){let i=0;while(i<cameraKeys.length-2&&t>cameraKeys[i+1][0])i++;let a=cameraKeys[i],b=cameraKeys[i+1],u=sm(a[0],b[0],t);let q=a.slice(1).map((v,j)=>T.MathUtils.lerp(v,b[j+1],u));let factor=Math.max(.78,1.4/cam.aspect);cam.position.set(p.x+q[0]*factor,p.y+q[1]*factor,q[2]*factor);cam.lookAt(p.x+q[3],p.y+q[4],q[5]);}
let clock=0,idle=0,playing=true,scrub=false,resume=false,dirty=true,last=null;
try{const worker=new Worker('fluid-worker.js?v=6');worker.onmessage=e=>{if(e.data.error){worker.terminate();return;}snapshots=e.data;U.uHasField.value=1;snapshotTime=-1;fieldAt(clock);dirty=true;worker.terminate();};worker.onerror=()=>worker.terminate();worker.postMessage('build');}catch(e){/* Analytical wake fallback when workers unavailable. */}
function format(t){return '00:'+String(Math.floor(clamp(t,0,DURATION))).padStart(2,'0');}
function setTime(t){clock=clamp(Number(t)||0,0,DURATION);idle=0;dirty=true;}
function setPlaying(v){playing=!!v;play.textContent=playing?'Ⅱ':'▶';play.setAttribute('aria-label',playing?'Pause':'Play');}
function begin(){if(scrub)return;scrub=true;resume=playing;setPlaying(false);}
function end(){if(!scrub)return;scrub=false;setPlaying(resume);}
seek.addEventListener('pointerdown',begin);seek.addEventListener('input',()=>{setTime(seek.value);});seek.addEventListener('change',()=>{setTime(seek.value);end();});window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);window.addEventListener('blur',end);
play.addEventListener('click',()=>{if(clock>=DURATION&&!playing)setTime(0);setPlaying(!playing);});replay.addEventListener('click',()=>{setTime(0);setPlaying(true);});
for(const button of doc.querySelectorAll('[data-time]'))button.addEventListener('click',()=>setTime(button.dataset.time));
if(full)full.addEventListener('click',()=>{if(doc.fullscreenElement){doc.exitFullscreen?.();}else if(doc.documentElement.requestFullscreen){doc.documentElement.requestFullscreen().catch(()=>{});}});
window.addEventListener('keydown',e=>{if(e.target===seek||e.target?.tagName==='BUTTON')return;if(e.code==='Space'){e.preventDefault();setPlaying(!playing);}if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();setTime(clock+(e.key==='ArrowRight'?2:-2));}});
function draw(dt){
 if(playing&&!scrub){if(clock<DURATION)clock=Math.min(DURATION,clock+dt);else idle+=dt;}
 const p=pose(clock),air=sm(12,20,clock),deploy=sm(8,18,clock);
 ship.position.set(p.x+Math.min(idle,30)*.5,p.y+.10*Math.sin(clock*1.3+idle),0);ship.rotation.set(.024*Math.sin(clock*.75+idle*.2),0,p.pitch+.012*Math.sin(idle*.7));ship.userData.animate(clock+idle,air,deploy);
 p.x=ship.position.x;cameraAt(clock,p);const sub=1-sm(-1.6,1.6,cam.position.y);
 scene.fog.color.setRGB(.11+.36*(1-sub),.31+.24*(1-sub),.40+.17*(1-sub));scene.fog.density=.0018+.013*sub/Math.max(.85,1.4/cam.aspect);
 hemi.intensity=2.2-.75*sub;key.intensity=3.1-2.0*sub;fill.intensity=1.2+.6*sub;
 sky.position.copy(cam.position);skyMat.uniforms.uTime.value=clock+idle;skyMat.uniforms.uSub.value=sub;
 U.uTime.value=clock+idle;U.uSub.value=sub;U.uShip.value.set(p.x,p.y,0);fieldAt(clock);
 sprayMat.uniforms.clock.value=clock;sprayMat.uniforms.sub.value=sub;sheets(clock,p);
 marine.visible=sub>.02;marineMat.opacity=.32*sub;marine.position.y=.4*Math.sin(clock*.38);shafts.visible=sub>.02;rayMat.uniforms.clock.value=clock;rayMat.uniforms.strength.value=sub;floor.visible=sub>.01;
 if(!scrub)seek.value=String(clock);seek.style.setProperty('--progress',(100*clock/DURATION).toFixed(2)+'%');elapsed.textContent=format(clock);
 phase.textContent=clock<5?'01 / DEEP OCEAN':clock<11?'02 / ASCENT':clock<18?'03 / BREAKTHROUGH':clock<27?'04 / FLIGHT':'05 / NEW HORIZON';
 greeting.classList.toggle('show',clock>=29);renderer.render(scene,cam);dirty=false;
}
function loop(now){requestAnimationFrame(loop);const dt=last===null?0:Math.min(.055,Math.max(0,(now-last)/1000));last=now;if(playing||scrub||dirty)draw(dt);}
window.addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<750?1.25:1.6));renderer.setSize(innerWidth,innerHeight);sprayMat.uniforms.ratio.value=renderer.getPixelRatio();dirty=true;});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);loading.hidden=false;loading.textContent='Graphics context lost. Reload to restart.';});
setPlaying(true);draw(0);loading.hidden=true;requestAnimationFrame(loop);
globalThis.voyage2027={seek:t=>{setTime(t);draw(0);},pause:()=>setPlaying(false),state:()=>({time:clock,playing,scrubbing:scrub,workerReady:!!snapshots,phase:phase.textContent})};
})();