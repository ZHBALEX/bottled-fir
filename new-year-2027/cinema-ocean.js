/* Hybrid ocean: dispersive wave geometry, compact local snapshots, planar
   scene reflection/refraction and approximate Beer-Lambert attenuation.
   It is an artistic renderer, not a resolved 3-D air-water Navier-Stokes solver. */
(function(g){'use strict';
g.createCinemaOcean=function(T,scene,renderer,sun,low){
 const NX=129,NZ=97,rgba=new Float32Array(NX*NZ*4),field=new T.DataTexture(rgba,NX,NZ,T.RGBAFormat,T.FloatType);
 field.minFilter=field.magFilter=T.NearestFilter;field.generateMipmaps=false;field.needsUpdate=true;
 const reflection=new T.WebGLRenderTarget(1,1,{depthBuffer:true}),refraction=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
 refraction.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const mirror=new T.PerspectiveCamera(),reflectionMatrix=new T.Matrix4(),refractionMatrix=new T.Matrix4();
 const U={time:{value:0},storm:{value:0},dawn:{value:0},sub:{value:1},flash:{value:0},uSun:{value:sun},ship:{value:new T.Vector3()},local:{value:field},localReady:{value:0},reflection:{value:reflection.texture},refraction:{value:refraction.texture},refractionDepth:{value:refraction.depthTexture},reflectMatrix:{value:reflectionMatrix},refractMatrix:{value:refractionMatrix},captureReady:{value:0},nearFar:{value:new T.Vector2(.15,650)}};
 let snapshots=null,prev=-1,dirty=true,lastCapture=-99,passCount=0;
 function receive(s){if(s.error||s.nx!==NX||s.nz!==NZ)return; snapshots=s;prev=-1;dirty=true;U.localReady.value=1;}
 function updateLocal(t){if(!snapshots||Math.abs(t-prev)<.00001)return;prev=t;const count=NX*NZ,q=Math.min(snapshots.frames-1,Math.max(0,t*snapshots.fps)),a=Math.floor(q),b=Math.min(a+1,snapshots.frames-1),w=q-a;for(let i=0;i<count;i++){rgba[i*4]=(snapshots.height[a*count+i]*(1-w)+snapshots.height[b*count+i]*w)*(snapshots.heightScale||1);rgba[i*4+1]=(snapshots.foam[a*count+i]*(1-w)+snapshots.foam[b*count+i]*w)/255;rgba[i*4+3]=1;}field.needsUpdate=true;}
 const wave=`
 uniform float time,storm,localReady;uniform sampler2D local;uniform vec3 ship;
 // Finite depth is modeled only inside the local patch. Deep-water
 // components satisfy omega^2 = g k, with a directional spectrum.
 // Directional choppy wave superposition with capillary-gravity dispersion.
 vec3 sea(vec2 p,out vec2 displacement,out float jac){vec3 s=vec3(0.);displacement=vec2(0.);mat2 J=mat2(1.);
 for(int i=0;i<24;i++){float f=float(i),k=.095*pow(1.19,f);float angle=.95*sin(f*2.399)+.20*cos(f*.73);vec2 d=vec2(cos(angle),sin(angle));float a=.38*pow(.86,f)*(1.+1.05*storm);float phase=k*dot(d,p)-sqrt(9.81*k+.000074*k*k*k)*time+f*2.399;float q=.70;
 s+=vec3(a*sin(phase),a*k*cos(phase)*d);displacement+=q*a*cos(phase)*d;J-=q*a*k*sin(phase)*mat2(d.x*d.x,d.x*d.y,d.x*d.y,d.y*d.y);
 }jac=determinant(J);return s;}
 vec2 fieldAt(vec2 p){vec2 uv=p/vec2(64.,48.)+.5;if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec2(0.);
 vec2 xy=clamp(uv*vec2(128.,96.),vec2(0.),vec2(127.999,95.999)),a=floor(xy),f=fract(xy),sz=vec2(129.,97.);
 vec2 b=mix(texture2D(local,(a+vec2(.5,.5))/sz).rg,texture2D(local,(a+vec2(1.5,.5))/sz).rg,f.x);
 vec2 c=mix(texture2D(local,(a+vec2(.5,1.5))/sz).rg,texture2D(local,(a+vec2(1.5,1.5))/sz).rg,f.x);
 vec2 edge=smoothstep(vec2(0.),vec2(.13),uv)*smoothstep(vec2(0.),vec2(.13),1.-uv);return mix(b,c,f.y)*edge.x*edge.y;}
 vec2 wake(vec2 p){vec2 q=p-ship.xz;float y=(ship.y-1.9)/4.7,wet=exp(-y*y);
 float aft=max(0.,-q.x-3.);float z=abs(q.y);
 float r0=(z-.37*aft-2.8)/(1.1+.055*aft);float ridge=exp(-r0*r0)*exp(-aft*.035)*smoothstep(0.,5.,aft);
 float phase=1.25*(z-.37*aft)-time*.8;float h=.34*ridge*sin(phase);
 float b0=(q.x-5.)/3.5;float bow=exp(-b0*b0-q.y*q.y/12.);
 return wet*vec2(h+(1.-localReady)*.9*bow,.8*ridge+.32*bow);}
 `;
 const noise=`
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float a=.5,n=0.;for(int i=0;i<4;i++){n+=a*noise2(p);p=mat2(1.7,-1.1,1.1,1.7)*p+3.3;a*=.5;}return n;}
 `;
 const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,vertexShader:wave+`
 uniform mat4 reflectMatrix,refractMatrix;varying vec3 p,n0;varying float foam0;varying vec4 rPos,tPos;
 void main(){p=position;vec2 chop;float jac;vec3 w=sea(p.xz,chop,jac);vec2 f=fieldAt(p.xz)*localReady+ wake(p.xz);p.y=w.x+f.x;p.xz+=chop;
 float dx=(fieldAt(p.xz+vec2(.5,0.)).x-fieldAt(p.xz-vec2(.5,0.)).x)*localReady;
 float dz=(fieldAt(p.xz+vec2(0.,.5)).x-fieldAt(p.xz-vec2(0.,.5)).x)*localReady;
 n0=normalize(vec3(-w.y-dx,1.,-w.z-dz));foam0=f.y+.65*(1.-smoothstep(.28,.78,jac));rPos=reflectMatrix*vec4(p,1.);tPos=refractMatrix*vec4(p,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}
 `,fragmentShader:noise+`
 uniform float time,storm,dawn,sub,flash,captureReady;uniform vec3 uSun;uniform vec3 ship;
 uniform sampler2D reflection,refraction,refractionDepth;uniform vec2 nearFar;
 varying vec3 p,n0;varying float foam0;varying vec4 rPos,tPos;
 float linearDepth(float z){float n=nearFar.x,f=nearFar.y;return n*f/(f-(f-n)*z);}
 vec3 skyColor(vec3 r){float h=pow(max(r.y,0.),.42);vec3 s=mix(vec3(.32,.40,.49),vec3(.045,.095,.16),h);vec3 a=mix(vec3(.96,.65,.36),vec3(.12,.34,.62),h);return mix(s,a,dawn);}
 void main(){
  vec3 v=normalize(cameraPosition-p);vec3 n=normalize(n0);
  // Fine directional capillary waves with two evolving noise scales.
  vec2 q=p.xz;float t=time;
  float a=sin(q.x*5.4+q.y*3.1-t*4.1+2.8*noise2(q*.65));
  float b=sin(q.x*2.7-q.y*7.3+t*3.8+3.2*noise2(q*.8+9.));
  float c=sin(q.x*12.2+q.y*9.4-t*6.0);
  float d=sin(q.x*8.9-q.y*13.2+t*6.8);
  float distance=length(cameraPosition-p),detail=1./(1.+distance*.016);
  n=normalize(n+vec3(a*.125+c*.045,0.,b*.13+d*.045)*detail*(.80+storm*.6));
  bool below=cameraPosition.y<0.;if(below)n=-n;
  float nv=clamp(dot(n,v),.001,1.);float eta=below?1.333:1./1.333;float sin2=eta*eta*(1.-nv*nv);float ct=sqrt(max(0.,1.-sin2));float rs=(eta*nv-ct)/max(.0001,eta*nv+ct);float rp=(nv-eta*ct)/max(.0001,nv+eta*ct);float f=sin2>=1.?1.:.5*(rs*rs+rp*rp);
  vec3 r=reflect(-v,n);
  vec2 ur=rPos.xy/max(rPos.w,.001)*.5+.5,ut=tPos.xy/max(tPos.w,.001)*.5+.5;
  vec3 vn=mat3(viewMatrix)*n;
  ur+=vn.xy*(.022+.022*storm);ut+=vn.xy*.024;
  float edge=smoothstep(0.,.05,min(min(ur.x,1.-ur.x),min(ur.y,1.-ur.y)));
  ur=clamp(ur,.002,.998);ut=clamp(ut,.002,.998);
  vec3 re=skyColor(r);re=mix(re,texture2D(reflection,ur).rgb,edge*captureReady*.94);
  float sd=linearDepth(clamp(tPos.z/max(tPos.w,.001)*.5+.5,0.,1.));float td=linearDepth(texture2D(refractionDepth,ut).r);
  float thickness=clamp((td-sd)*1.4,0.,45.);
  vec3 transmitted=texture2D(refraction,ut).rgb;
  vec3 sigma=vec3(.20,.072,.038),deep=vec3(.015,.095,.135);
  vec3 absorb=exp(-sigma*thickness);
  vec3 water=transmitted*absorb+deep*(1.-absorb);
  if(below){vec3 path=exp(-vec3(.095,.032,.020)*distance);water=transmitted*path+vec3(.018,.19,.24)*(1.-path);}
  water=mix(below?vec3(.065,.36,.43):deep,water,captureReady);
  vec3 L=normalize(uSun),H=normalize(v+L);float nl=max(0.,dot(n,L)),nh=max(0.,dot(n,H));float rough=.095+.11*storm,rr=rough*rough,rr2=rr*rr;float denom=nh*nh*(rr2-1.)+1.;
  float D=rr2/max(3.14159*denom*denom,.00002);
  float glint=min(2.6,D*.018*nl)*(.15+.85*dawn)*(1.-sub);
  float forward=pow(max(0.,dot(-v,L)),5.);float crest=smoothstep(.1,1.5,p.y);vec3 scatter=vec3(.025,.20,.16)*crest*forward*(.25+.75*dawn)*(1.-f);vec3 color=mix(water,re,f)+vec3(1.,.74,.40)*glint+scatter;
  float slope=1.-abs(n.y);
  float filaments=fbm(q*vec2(1.2,3.9)+vec2(t*.35,-t*.13));
  float fine=fbm(q*vec2(6.,10.)+vec2(t*.3,-t*.22));
  float shoreline=0.;for(int i=0;i<3;i++){vec2 center=i==0?vec2(-43.,-60.):(i==1?vec2(15.,-110.):vec2(108.,-108.));float rad=i==0?24.:(i==1?31.:25.);float d=length((q-center)/vec2(rad,rad*.67));float ring=(d-.78-.045*sin(t*1.8+q.x*.22)-.04*noise2(q*.3))/.06;shoreline=max(shoreline,exp(-ring*ring)*(.34+.30*storm));}
  float cap=smoothstep(.045,.24,slope)*smoothstep(.28,1.0,p.y)*(.30+.65*storm);
  float foam=smoothstep(.11,.62,foam0+cap+shoreline)*smoothstep(.21,.73,filaments*.80+fine*.24+.12);
  foam*=.78+.22*smoothstep(.21,.65,fine);
  foam*=1.-sub*.88;color=mix(color,vec3(.73,.85,.87)*(1.+.18*dawn),foam*.95);
  color+=vec3(.19,.27,.36)*flash*.15;
  vec3 haze=mix(vec3(.10,.18,.25),vec3(.68,.57,.44),dawn);haze=mix(haze,vec3(.018,.12,.19),sub);
  color=mix(color,haze,1.-exp(-distance*(.0018+.018*sub)));
  gl_FragColor=vec4(max(color,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
 `});
 const surface=new T.Group();scene.add(surface);
 // Near geometry contains the only high-resolution water patch; far rings
 // meet its edges exactly and contribute visual swell only.
 function tile(x0,x1,z0,z1,nx,nz){let geo=new T.PlaneGeometry(x1-x0,z1-z0,nx,nz).rotateX(-Math.PI/2).translate((x0+x1)*.5,0,(z0+z1)*.5);let m=new T.Mesh(geo,mat);m.frustumCulled=false;surface.add(m);}
 const nx=low?128:192,nz=low?96:144;
 tile(-32,32,-24,24,nx,nz);tile(-210,-32,-24,24,low?44:64,nz);tile(32,210,-24,24,low?44:64,nz);
 tile(-210,210,-210,-24,low?120:192,44);tile(-210,210,24,210,low?120:192,44);
 function resize(w,h){let factor=low?.34:.48;let x=Math.max(128,Math.min(960,Math.round(w*factor))),y=Math.max(100,Math.min(640,Math.round(h*factor)));reflection.setSize(x,y);refraction.setSize(x,y);dirty=true;}
 function update(t,weather,p,camera,sub){U.time.value=t;U.storm.value=weather.storm;U.dawn.value=weather.dawn;U.flash.value=weather.flash;U.sub.value=sub;U.ship.value.set(p.x,p.y,0);U.nearFar.value.set(camera.near,camera.far);updateLocal(t);}
 const dir=new T.Vector3(),target=new T.Vector3();
 const abovePlane=new T.Plane(new T.Vector3(0,1,0),.15),belowPlane=new T.Plane(new T.Vector3(0,-1,0),.15);
 function capture(camera,t,setup,hide=[]){
   // A seek invalidates both captures; during normal playback limit them
   // to ~15 Hz, keeping the main scene and controls responsive.
   if(!dirty&&Math.abs(t-lastCapture)<1/15&&t>=lastCapture)return;
   dirty=false;lastCapture=t;passCount++;const below=camera.position.y<0;
   const states=hide.map(o=>o.visible),oldTarget=renderer.getRenderTarget(),oldClip=renderer.clippingPlanes;
   surface.visible=false;hide.forEach(o=>o.visible=false);
   try{
     mirror.copy(camera,false);camera.getWorldDirection(dir);mirror.position.copy(camera.position);mirror.position.y*=-1;dir.y*=-1;mirror.up.copy(camera.up);mirror.up.y*=-1;target.copy(mirror.position).add(dir);mirror.lookAt(target);mirror.updateMatrixWorld(true);
     reflectionMatrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
     refractionMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
     renderer.clippingPlanes=[below?belowPlane:abovePlane];setup(mirror,below?1:0);renderer.setRenderTarget(reflection);renderer.clear();renderer.render(scene,mirror);
     renderer.clippingPlanes=[below?abovePlane:belowPlane];setup(camera,below?0:1);renderer.setRenderTarget(refraction);renderer.clear();renderer.render(scene,camera);
     U.captureReady.value=1;
   }finally{
     renderer.clippingPlanes=oldClip;renderer.setRenderTarget(oldTarget);surface.visible=true;hide.forEach((o,i)=>o.visible=states[i]);
   }
 }
 return {surface,mat,U,receive,resize,update,capture,invalidate:()=>{dirty=true;},state:()=>({workerReady:!!snapshots,captures:passCount})};
};
})(globalThis);