/* Voyage 2027 — deterministic cinematic player, shared Three.js r180. */
(function(){
'use strict';
const T=THREE,PATH=globalThis.VoyagePath,DURATION=PATH.duration,doc=document,$=id=>doc.getElementById(id);
const seek=$('seek'),play=$('play'),replay=$('replay'),elapsed=$('elapsed'),phase=$('phase'),greeting=$('greeting'),loading=$('loading'),full=$('fullscreen');
const clamp=T.MathUtils.clamp,sm=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
const pose=PATH.pose;
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});}catch(e){loading.textContent='This experience requires WebGL 2. Please try another browser.';return;}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<750?1.25:1.6));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.97;renderer.outputColorSpace=T.SRGBColorSpace;doc.body.prepend(renderer.domElement);
const scene=new T.Scene(),cam=new T.PerspectiveCamera(43,innerWidth/innerHeight,.15,650);
const sun=new T.Vector3(-.55,.18,-.78).normalize(),hemi=new T.HemisphereLight(0xd4edfa,0x607787,2.2),key=new T.DirectionalLight(0xffe0b3,3.1),fill=new T.DirectionalLight(0xa4d9ef,1.25);
key.position.copy(sun).multiplyScalar(80);fill.position.set(18,17,30);scene.add(hemi,key,fill,key.target);
 // Procedural HDR reflection environment. Unlike a colored ambient light,
 // this provides broad metallic reflections and a directional sky gradient.
 let envRT=null;
 if(renderer.isWebGLRenderer&&T.PMREMGenerator){
  try{
   const W=256,H=128,data=new Uint16Array(W*H*4),half=T.DataUtils.toHalfFloat;
   for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const phi=(i+.5)/W*2*Math.PI,theta=(j+.5)/H*Math.PI,y=Math.cos(theta),x=Math.sin(theta)*Math.cos(phi),z=Math.sin(theta)*Math.sin(phi);
    const h=Math.max(0,y),horizon=Math.exp(-Math.abs(y)*7),broad=Math.pow(Math.max(0,.37*x+.82*y+.44*z),11)*2.1;
    const gleam=Math.pow(Math.max(0,-.5*x+.35*y-.79*z),64)*4.4;
    const base=y>=0?[.20+.30*h+.29*horizon,.29+.38*h+.22*horizon,.40+.42*h+.13*horizon]:[.055+.08*horizon,.095+.09*horizon,.13+.08*horizon];
    const k=(j*W+i)*4;data[k]=half(base[0]+broad*.84+gleam*1.0);data[k+1]=half(base[1]+broad*.94+gleam*.73);data[k+2]=half(base[2]+broad+gleam*.44);data[k+3]=half(1);
   }
   const tex=new T.DataTexture(data,W,H,T.RGBAFormat,T.HalfFloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
   const pmrem=new T.PMREMGenerator(renderer);envRT=pmrem.fromEquirectangular(tex);scene.environment=envRT.texture;scene.environmentIntensity=.75;pmrem.dispose();tex.dispose();
  }catch(e){console.warn('Environment prefilter unavailable',e);}
 }
 // Self-shadowing of the ER-3 is deliberately limited to the ship's bounds.
 // One shadow map, updated only for the primary view, avoids multiplying
 // the cost during low-resolution water reflection/refraction passes.
 if(renderer.shadowMap){renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
  key.castShadow=true;key.shadow.mapSize.set(innerWidth<1200?1024:2048,innerWidth<1200?1024:2048);Object.assign(key.shadow.camera,{left:-24,right:24,top:22,bottom:-22,near:3,far:115});
  key.shadow.normalBias=.065;key.shadow.bias=-.00012;key.shadow.radius=2.2;key.shadow.camera.updateProjectionMatrix();
 }
 const rim=new T.DirectionalLight(0xb8dbe8,.40);rim.position.set(-15,9,12);scene.add(rim);
const ship=globalThis.createER3(T);scene.add(ship);const environment=globalThis.createVoyageWorld(T,scene);scene.fog=new T.FogExp2(0x0b5370,.028);
const noiseGL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float r=0.,a=.5;for(int i=0;i<5;i++){r+=a*noise(p);p=mat2(1.6,-1.2,1.2,1.6)*p+vec2(4.1,7.3);a*=.5;}return r;}`;
const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uSun:{value:sun},uTime:{value:0},uSub:{value:1},uStorm:{value:0},uDawn:{value:0},uFlash:{value:0}},vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:noiseGL+`
uniform vec3 uSun;uniform float uTime,uSub,uStorm,uDawn,uFlash;varying vec3 dir;
void main(){vec3 n=normalize(dir);float h=max(n.y,0.),s=max(dot(n,uSun),0.);vec3 storm=mix(vec3(.25,.34,.43),vec3(.025,.061,.10),pow(h,.52));vec3 dawn=mix(vec3(.85,.52,.28),vec3(.105,.30,.56),pow(h,.45));
vec3 c=mix(storm,dawn,uDawn);c+=vec3(.96,.46,.18)*(pow(s,17.)*.48+pow(s,1200.)*4.5)*uDawn;
vec2 p=n.xz/max(n.y+.16,.15)*2.7+vec2(uTime*.022,0.);
float large=fbm(p),small=fbm(p*2.9+vec2(5.1,3.7));float density=smoothstep(.41,.68,large+.16*small+uStorm*.11)*smoothstep(-.03,.13,n.y);
 // A second, lower cloud layer with advected detail and silhouette shadows.
 vec2 p2=p*1.6+vec2(3.7,-2.1)-vec2(uTime*.012,0.);
 float lower=fbm(p2),lowerEdge=smoothstep(.46,.70,lower+.08*small)*smoothstep(-.02,.20,n.y);
 float layerShade=smoothstep(.25,.72,fbm(p2+vec2(-.13,.22)));
 density=1.-(1.-density)*(1.-lowerEdge*.68);
float lit=smoothstep(.35,.67,fbm(p+vec2(-.17,-.20))+.15*small);
vec3 stormCloud=mix(vec3(.035,.063,.10),vec3(.22,.31,.40),lit);
vec3 dayCloud=mix(vec3(.27,.33,.43),vec3(1.0,.81,.55),lit);
vec3 cc=mix(stormCloud,dayCloud,uDawn);cc=mix(cc,mix(vec3(.05,.082,.13),vec3(.64,.51,.36),uDawn)*( .72+.52*layerShade),lowerEdge*.62);cc+=vec3(.27,.43,.58)*uFlash*.65;
c=mix(c,cc,density*.97);c+=vec3(.25,.38,.53)*uFlash*.30;
float moon=pow(max(dot(n,normalize(vec3(-.36,.44,-.82))),0.),2100.);c+=vec3(.85,.91,1.)*moon*.85*(1.-uDawn)*(1.-density);
vec3 water=mix(vec3(.009,.036,.071),vec3(.025,.26,.36),pow(max(n.y,0.),1.6));water+=vec3(.04,.14,.19)*pow(max(dot(n,normalize(vec3(-.28,1.,-.12))),0.),6.);
c=mix(c,water,uSub);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const sky=new T.Mesh(new T.SphereGeometry(520,48,32),skyMat);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
const low=innerWidth<750||Math.min(innerWidth,innerHeight)<500;
const ocean=globalThis.createCinemaOcean(T,scene,renderer,sun,low);ocean.resize(innerWidth,innerHeight);
function random(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296;};}
const rng=random(2027),N=low?4800:9200,pos=new Float32Array(N*3),vel=new Float32Array(N*3),birth=new Float32Array(N),life=new Float32Array(N),size=new Float32Array(N);
for(let i=0;i<N;i++){const r=rng(),t=r<.52?10+7*rng():r<.9?16+9*rng():24+4*rng(),p=pose(t),side=rng()<.5?-1:1,along=-12+24*rng(),contact=p.y+along*Math.sin(p.pitch)-2.8,k=i*3;birth[i]=t;life[i]=.75+1.65*rng();pos[k]=p.x+along;pos[k+1]=Math.max(-.65,Math.min(2.2,contact));pos[k+2]=side*(2.1+4.9*rng());vel[k]=-2.0-7.5*rng();vel[k+1]=(r<.52?4.0:1.8)+6.6*rng();vel[k+2]=side*(1.6+7.2*rng());size[i]=.55+2.7*rng();}
const sprayGeo=new T.BufferGeometry();for(const [name,a,k] of [['position',pos,3],['velocity',vel,3],['born',birth,1],['life',life,1],['radius',size,1]])sprayGeo.setAttribute(name,new T.BufferAttribute(a,k));
const sprayMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},ratio:{value:renderer.getPixelRatio()},sub:{value:1}},vertexShader:`
attribute vec3 velocity;attribute float born,life,radius;uniform float clock,ratio;varying float a;void main(){float t=clock-born;vec3 p=position+velocity*t+vec3(0.,-4.9*t*t,0.);a=step(0.,t)*step(t,life)*step(-.5,p.y)*smoothstep(0.,.12,t)*(1.-smoothstep(life*.5,life,t));vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(radius*ratio*60./max(-mv.z,1.),1.,15.);if(a<.001)gl_Position=vec4(2.,2.,2.,1.);}`,fragmentShader:`
uniform float sub;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float alpha=(1.-smoothstep(.15,1.,d))*a*.72*(1.-sub*.6);gl_FragColor=vec4(.79,.92,.96,alpha);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const spray=new T.Points(sprayGeo,sprayMat);spray.frustumCulled=false;scene.add(spray);
const strips=28,seg=20,curtainPos=new Float32Array(strips*(seg+1)*2*3),curtainUV=new Float32Array(strips*(seg+1)*2*2),curtainIndex=[];
for(let i=0;i<strips;i++)for(let j=0;j<=seg;j++){const k=(i*(seg+1)+j)*2;curtainUV.set([0,j/seg,1,j/seg],k*2);if(j<seg)curtainIndex.push(k,k+2,k+1,k+1,k+2,k+3);}
const curtainGeo=new T.BufferGeometry();curtainGeo.setAttribute('position',new T.BufferAttribute(curtainPos,3));curtainGeo.setAttribute('uv',new T.BufferAttribute(curtainUV,2));curtainGeo.setIndex(curtainIndex);
const curtainMat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{clock:{value:0},alpha:{value:0}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform float clock,alpha;void main(){float a=sin(v.x*3.14159)*(1.-smoothstep(.72,1.,v.y))*(.45+.32*sin(v.y*36.-clock*11.+v.x*13.));gl_FragColor=vec4(.55,.81,.90,alpha*a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
const curtain=new T.Mesh(curtainGeo,curtainMat);curtain.frustumCulled=false;scene.add(curtain);
function sheets(t,p){const a=sm(10,12.8,t)*(1-sm(17,19,t))+.76*sm(24,25.5,t)*(1-sm(28,30,t));curtain.visible=a>.015;curtainMat.uniforms.alpha.value=a*.75;curtainMat.uniforms.clock.value=t;if(!curtain.visible)return;for(let i=0;i<strips;i++){const side=i%2?1:-1,along=-12+(i>>1)*1.55,zz=side*(3.3+.7*Math.sin(i*1.2)),baseY=p.y+along*Math.sin(p.pitch)-2.2;for(let j=0;j<=seg;j++){let u=j/seg;for(let e=0;e<2;e++){const k=((i*(seg+1)+j)*2+e)*3;curtainPos[k]=p.x+along-u*u*4.3+(e-.5)*(.64+u*.24);curtainPos[k+1]=baseY-u*(2.2+Math.max(0,baseY)*.72)-.7*u*u;curtainPos[k+2]=zz+side*(u*1.8+.23*Math.sin(u*9+t*5+i));}}}curtainGeo.attributes.position.needsUpdate=true;}
const marineN=1400,marinePos=new Float32Array(marineN*3);for(let i=0;i<marineN;i++){marinePos[i*3]=(rng()-.5)*140;marinePos[i*3+1]=-35+rng()*34;marinePos[i*3+2]=(rng()-.5)*85;}
const marineGeo=new T.BufferGeometry();marineGeo.setAttribute('position',new T.BufferAttribute(marinePos,3));const marineMat=new T.PointsMaterial({color:0xa4d9e1,size:.13,transparent:true,opacity:.32,depthWrite:false});const marine=new T.Points(marineGeo,marineMat);scene.add(marine);
const shafts=new T.Group();scene.add(shafts);const rayMat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock:{value:0},strength:{value:1}},vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 v;uniform float clock,strength;void main(){float a=pow(max(0.,sin(v.x*3.14159)),3.)*max(0.,sin(v.y*3.14159))*(.025+.012*sin(clock*.9+v.y*7.))*strength;gl_FragColor=vec4(.24,.69,.80,a);}`});
for(let i=0;i<12;i++){let o=new T.Mesh(new T.PlaneGeometry(4+(i%4)*2,39),rayMat);o.position.set(-55+i*9,-18,-12+(i%4)*8);o.rotation.set(0,i*.62,-.28);shafts.add(o);}
const floor=new T.Mesh(new T.PlaneGeometry(145,100,30,24).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x234d53,roughness:1}));floor.position.y=-32;scene.add(floor);
// Five-act camera: side reveal, low bow angle, rear chase, climb, horizon.
const cameraKeys=[[0,22,2,38,0,.4,0],[5,17,2,36,1,.4,0],[9,16,3,35,2,.6,0],[12.5,20,4.0,38,0,.9,0],[17,-5,2.5,39,2,1,0],[21,-24,1.3,35,2,1,0],[25,-17,3,39,1,1,0],[31,5,4,42,0,1,0],[39,18,11,47,1,1.0,0],[48,8,15,62,0,0,0]];
// Use actual ER-3 mesh support points to frame the moving geometry.
// Build once; only a few extreme points per mesh are projected at runtime.
const supports=[],dirs=[];
for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)if(x||y||z)dirs.push(new T.Vector3(x,y,z).normalize());
ship.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position,chosen=new Set(),q=new T.Vector3();for(const dir of dirs){let max=-Infinity,j0=0;for(let j=0;j<a.count;j++){q.fromBufferAttribute(a,j);let d=q.dot(dir);if(d>max){max=d;j0=j;}}chosen.add(j0);}supports.push([o,Array.from(chosen,j=>new T.Vector3().fromBufferAttribute(a,j))]);});
const target=new T.Vector3(),right=new T.Vector3(),offset=new T.Vector3(),temp=new T.Vector3(),back=new T.Vector3();
function bounds(){let x0=1e6,x1=-1e6,y0=1e6,y1=-1e6;for(const [o,points] of supports)for(const p of points){temp.copy(p).applyMatrix4(o.matrixWorld).project(cam);x0=Math.min(x0,temp.x);x1=Math.max(x1,temp.x);y0=Math.min(y0,temp.y);y1=Math.max(y1,temp.y);}return [x0,x1,y0,y1];}
function cameraAt(t,p){
 let i=0;while(i<cameraKeys.length-2&&t>cameraKeys[i+1][0])i++;let a=cameraKeys[i],b=cameraKeys[i+1],u=sm(a[0],b[0],t);let q=a.slice(1).map((v,j)=>T.MathUtils.lerp(v,b[j+1],u));
 let factor=Math.max(.90,1.4/cam.aspect),y=p.y+q[1]*Math.min(1.18,factor),tSea=sm(13,16,t)*(1-sm(25,29,t));y=Math.max(y,3.0*tSea-15*(1-tSea));
 cam.position.set(p.x+q[0]*factor,y,q[2]*factor);target.set(p.x+q[3]-1.8,p.y+q[4],q[5]);cam.lookAt(target);cam.updateMatrixWorld(true);ship.updateMatrixWorld(true);
 for(let k=0;k<3;k++){
  const b=bounds(),cx=(b[0]+b[1])*.5,cy=(b[2]+b[3])*.5,depth=cam.position.distanceTo(target),vf=Math.tan(cam.fov*Math.PI/360);
  // Recenter horizontally without raising the low sea-level camera.
  right.setFromMatrixColumn(cam.matrixWorld,0);right.y=0;right.normalize();
  offset.copy(right).multiplyScalar(cx*depth*vf*cam.aspect*.90);cam.position.add(offset);target.add(offset);
  let grow=Math.max(1,(b[1]-b[0])/1.73,(b[3]-b[2])/1.43);
  if(grow>1){back.copy(cam.position).sub(target);back.y=0;cam.position.addScaledVector(back,grow-1);}
  // Keep the scene low and wide at sea level; lift the aim only if necessary.
  if(Math.abs(cy)>.25)target.y+=cy*depth*vf*.7;
  cam.lookAt(target);cam.updateMatrixWorld(true);
 }
}

let clock=0,idle=0,playing=true,scrub=false,resume=false,dirty=true,last=null;
try{const worker=new Worker('fluid-worker.js?v=10');worker.onmessage=e=>{if(!e.data.error){ocean.receive(e.data);dirty=true;}worker.terminate();};worker.onerror=()=>worker.terminate();worker.postMessage('build');}catch(e){/* Analytical wake fallback when workers unavailable. */}
function format(t){return '00:'+String(Math.floor(clamp(t,0,DURATION))).padStart(2,'0');}
function setTime(t){clock=clamp(Number(t)||0,0,DURATION);idle=0;dirty=true;ocean.invalidate();}
function setPlaying(v){playing=!!v;play.textContent=playing?'Ⅱ':'▶';play.setAttribute('aria-label',playing?'Pause':'Play');}
function begin(){if(scrub)return;scrub=true;resume=playing;setPlaying(false);}
function end(){if(!scrub)return;scrub=false;setPlaying(resume);ocean.invalidate();dirty=true;}
seek.addEventListener('pointerdown',begin);seek.addEventListener('input',()=>{setTime(seek.value);});seek.addEventListener('change',()=>{setTime(seek.value);end();});window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);window.addEventListener('blur',end);
play.addEventListener('click',()=>{if(clock>=DURATION&&!playing)setTime(0);setPlaying(!playing);});replay.addEventListener('click',()=>{setTime(0);setPlaying(true);});
for(const button of doc.querySelectorAll('[data-time]'))button.addEventListener('click',()=>setTime(button.dataset.time));
if(full)full.addEventListener('click',()=>{if(doc.fullscreenElement){doc.exitFullscreen?.();}else if(doc.documentElement.requestFullscreen){doc.documentElement.requestFullscreen().catch(()=>{});}});
window.addEventListener('keydown',e=>{if(e.target===seek||e.target?.tagName==='BUTTON')return;if(e.code==='Space'){e.preventDefault();setPlaying(!playing);}if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();setTime(clock+(e.key==='ArrowRight'?2:-2));}});
const fogSea=new T.Color(0x14566b),fogStorm=new T.Color(0x425a70),fogDawn=new T.Color(0xb5b2a0);
function setupMedium(view,sub,w){
 scene.fog.color.copy(fogStorm).lerp(fogDawn,w.dawn).lerp(fogSea,sub);
 scene.fog.density=(.0048-.0026*w.dawn)*(1-sub)+.016*sub/Math.max(.85,1.4/cam.aspect);
 hemi.color.setHex(sub>.5?0x84b7c4:0xa3bdcf);hemi.groundColor.setHex(sub>.5?0x193b48:0x35414b);hemi.intensity=.88-.32*sub+.26*w.dawn;
 key.color.setHex(sub>.5?0x8ec9d6:0xffd1a0);key.intensity=(1.55+2.8*w.dawn)*(1-sub)+1.7*sub+3.2*w.flash;
 fill.intensity=.52+.40*sub+.18*w.dawn;rim.intensity=.22+.48*sub+.24*w.dawn;
 scene.environmentIntensity=.53+.25*w.dawn+.03*sub;
 sky.position.copy(view.position);skyMat.uniforms.uSub.value=sub;
}
function draw(dt){
 if(playing&&!scrub){if(clock<DURATION)clock=Math.min(DURATION,clock+dt);else idle+=dt;}
 const p=pose(clock),w=PATH.weather(clock),motion=clock+idle;
 ship.position.set(p.x+Math.min(idle,30)*.35,p.y+.09*Math.sin(clock*1.3+idle),0);ship.rotation.set(p.roll+.012*Math.sin(idle*.5),0,p.pitch);ship.userData.animate(motion,w.air,w.deploy);
 p.x=ship.position.x;cameraAt(clock,p);const sub=1-sm(-1.3,1.3,cam.position.y);
 key.target.position.copy(ship.position);key.target.updateMatrixWorld(true);key.position.copy(ship.position).addScaledVector(sun,65);key.updateMatrixWorld(true);
 skyMat.uniforms.uTime.value=motion;skyMat.uniforms.uStorm.value=w.storm;skyMat.uniforms.uDawn.value=w.dawn;skyMat.uniforms.uFlash.value=w.flash;
 setupMedium(cam,sub,w);environment.update(motion,cam,sub,w);
 ocean.update(clock,w,p,cam,sub);ocean.U.time.value=motion;
 sprayMat.uniforms.clock.value=clock;sprayMat.uniforms.sub.value=sub;sheets(clock,p);
 marine.visible=sub>.02;marineMat.opacity=.32*sub;marine.position.y=.4*Math.sin(clock*.38);shafts.visible=sub>.02;rayMat.uniforms.clock.value=clock;rayMat.uniforms.strength.value=sub;floor.visible=sub>.01;
 if(scrub){ocean.U.captureReady.value=0;}else{ocean.capture(cam,motion,(view,medium)=>{setupMedium(view,medium,w);environment.world.visible=medium<.99;environment.setMedium(medium);floor.visible=medium>.01;},[spray,curtain,marine,shafts,environment.weather]);}
 environment.world.visible=true;environment.setMedium(sub);floor.visible=sub>.01;setupMedium(cam,sub,w);
 if(!scrub)seek.value=String(clock);seek.style.setProperty('--progress',(100*clock/DURATION).toFixed(2)+'%');elapsed.textContent=format(clock);
 phase.textContent=clock<8?'01 / ABYSS':clock<15?'02 / STORM LAUNCH':clock<25?'03 / SURFACE SKIM':clock<40?'04 / SKY ASCENT':'05 / NEW HORIZON';
 greeting.classList.toggle('show',clock>=40);if(renderer.shadowMap){renderer.shadowMap.needsUpdate=!scrub;}renderer.render(scene,cam);dirty=false;
}
function loop(now){requestAnimationFrame(loop);const dt=last===null?0:Math.min(.20,Math.max(0,(now-last)/1000));last=now;if(playing||scrub||dirty)draw(dt);}
window.addEventListener('resize',()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,innerWidth<750?1.25:1.6));renderer.setSize(innerWidth,innerHeight);sprayMat.uniforms.ratio.value=renderer.getPixelRatio();ocean.resize(innerWidth,innerHeight);dirty=true;});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();setPlaying(false);loading.hidden=false;loading.textContent='Graphics context lost. Reload to restart.';});
setPlaying(true);draw(0);loading.hidden=true;requestAnimationFrame(loop);
globalThis.voyage2027={seek:t=>{setTime(t);draw(0);},pause:()=>setPlaying(false),state:()=>({time:clock,playing,scrubbing:scrub,workerReady:ocean.state().workerReady,captures:ocean.state().captures,phase:phase.textContent})};
})();