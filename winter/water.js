// Independent volume exhibit. First render the interior from the viewing
// camera, then sample it through a rippling water skin in screen space.
async function createArtwork({T,scene,renderer,camera,capture}){
  let seed=914;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const tank=new T.Scene(),flow=firFlow(),tau=flow.tau;
  const sample=tankResponse(tankBasis);
  const target=new T.WebGLRenderTarget(8,8,{depthBuffer:true,samples:0});
  const clocks=new Float32Array(9);
  let kick=-60,impulse=0,prior=0;
  const u={motion:{value:new T.Vector3()},clocks:{value:clocks},wave:{value:0},time:{value:0},cut:{value:0},dots:{value:1},pass:{value:target.texture},
    viewport:{value:new T.Vector2(1,1)},pulse:{value:1}};
  const planeVS=`
    varying vec3 P,N;
    void main(){
      P=position;N=normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
  const optical=`
    varying vec3 P,N;
    uniform float time,cut,wave;uniform vec3 motion;
    uniform vec2 viewport;
    float sq(float a){return a*a;}
    vec2 distortion(vec2 p){
      float t=time*.59;
      vec2 d=vec2(sin(4.2*p.y+.75*sin(6.1*p.x+t)-t)+sin(7.1*p.x+5.3*p.y+1.2*t),
                  sin(6.5*p.x+.91*sin(p.y*5.2-t)+t)+cos(5.1*p.y-3.5*p.x-.92*t));
      d+=.26*sin(16.*p.yx+1.5*d+t);
      return d*(1.+.48*wave);
    }
    float caustic(vec2 coord){
      vec2 p=coord*1.17;
      for(int i=0;i<3;i++)p+=.095*distortion(p+.45*float(i));
      float a=abs(sin(p.x*8.6+p.y*2.2)+.83*cos(p.y*8.-p.x*3.3));
      return .79/(1.+28.*a*a)+.21/(1.+300.*a*a);
    }
    float edges(){
      vec3 g=1.-abs(P)+abs(N);
      return min(g.x,min(g.y,g.z));
    }
    float line(float d,float w){return 1.-smoothstep(0.,w+fwidth(d),abs(d));}
    vec2 face(){return abs(N.y)>.5?P.xz:vec2(abs(N.x)>.5?P.z:P.x,P.y);}
  `;
  const box=new T.BoxGeometry(2,2,2);
  function layer(parent,side,fs){
    const mesh=new T.Mesh(box,new T.ShaderMaterial({
      vertexShader:planeVS,fragmentShader:optical+fs,side,uniforms:u,depthWrite:true
    }));
    mesh.renderOrder=-2;parent.add(mesh);return mesh;
  }
  layer(tank,T.BackSide,`
    void main(){
      vec2 q=face();
      float d=edges();
      float glow=exp(-5.*d),f=caustic(q*.78);
      vec3 base=mix(vec3(.007,.033,.065),vec3(.016,.155,.218),.52*(1.+P.y));
      base+=vec3(.015,.16,.23)*(glow*.32+f*(.06+.46*pow(max(0.,P.y),5.)));
      if(N.y<-.9){
        float h=length(P.xz);
        base=vec3(.009,.08,.127)+vec3(.057,.275,.35)*(.6*f+.21*exp(-h*h*3.));
        base+=vec3(.25,.83,.99)*.26*exp(-6.*h);
      }
      base+=vec3(.13,.43,.57)*line(d,.003)*.42;
      base+=vec3(.09,.21,.28)*glow*.20;
      gl_FragColor=vec4(base,1.);
    }`);
  layer(scene,T.FrontSide,`
    uniform sampler2D pass;
    void main(){
      vec2 q=face(),uv=gl_FragCoord.xy/viewport;
      vec3 look=normalize(cameraPosition-P);
      float facing=clamp(dot(look,N),0.,1.),d=edges();
      float fres=pow(1.-facing,3.);
      float top=step(.9,N.y),bottom=step(.9,-N.y);
      vec2 noise=distortion(q);
      float rim=exp(-85.*d);
      float high=top+smoothstep(.91,.999,P.y)*(1.-top);
      vec2 normalBend=normalize((viewMatrix*vec4(N,0.)).xy+vec2(.0001));
      vec2 bend=(.003+.009*rim)*normalBend+.002*high*noise;
      bend*=smoothstep(.003,.026,d);
      vec3 c=texture2D(pass,uv-bend).rgb;
      c=mix(c,c*vec3(.81,1.03,1.06)+vec3(.012,.041,.061),.46+.48*fres);
      float gl=pow(max(0.,1.-abs(q.x-.79+.056*q.y)),16.);
      c+=vec3(.16,.34,.44)*(.075*gl+.041*sq(q.x)+.095*rim);
      c+=fres*vec3(.085,.21,.27);
      if(top>.5||bottom>.5){
        float f=caustic(q);
        float spec=pow(max(0.,.54*noise.x-.24*noise.y),5.);
        c+=vec3(.12,.37,.49)*(.13+.40*f)+vec3(.35,.68,.76)*min(spec,.7)*.52;
        c+=vec3(.12,.21,.24)*pow(max(0.,1.-abs(q.x+.58*q.y-.48+.04*noise.x)),16.);
      }else{
        float height=dot(motion,vec3(sin(1.570796*P.x),sin(1.570796*P.z),cos(3.141593*P.x)*cos(3.141593*P.z)));
        float level=P.y-.929-height+.006*noise.y;
        c+=vec3(.26,.66,.77)*(line(level,.003)*.72+exp(-65.*abs(level))*.24);

        if(P.y<-.94)c+=vec3(.085,.28,.39)*(.36+.64*caustic(q))*exp(-33.*(1.+P.y));
        c+=vec3(.26,.51,.62)*line(d-.018,.0015)*(.22+.18*q.y);
      }
      c+=vec3(.36,.75,.87)*line(d,.0022)*(.4+.23*sin(4.*q.x+1.1*q.y));
      c+=vec3(.12,.24,.31)*exp(-42.*d)*(.83+.16*noise.y);
      gl_FragColor=vec4(c,1.);
    }`);
  // Dark pool of reflected light just outside the base.
  const floor=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShaderMaterial({
    uniforms:u,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;uniform float time;
    void main(){
      vec2 k=max(abs(q)-vec2(.91),vec2(0.));
      float d=length(k);
      float a=exp(-5.3*d)*(.47+.23*exp(-d*11.)+.145*sin(q.x*6.+sin(q.y*7.+time)));
      gl_FragColor=vec4(.035,.24,.33,a);
    }`}));
  floor.renderOrder=-3;floor.rotation.x=-Math.PI*.5;floor.position.y=-1.012;scene.add(floor);
  // Translucent near particles travel between the glass and the vortex sheets.
  const bubbles=[],specs=[];
  for(let i=0;i<610;i++){
    bubbles.push((rng()-.5)*1.94,rng()*1.9-.95,(rng()-.5)*1.94);
    specs.push(.03+rng()*.046,.8+rng()**4*3.5,rng()*tau);
  }
  function geometry(vertices,traits){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('trait',new T.Float32BufferAttribute(traits,3));
    return geo;
  }
  function glowMat(vs,fs){
    return new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:vs,fragmentShader:fs});
  }
  const motes=new T.Points(geometry(bubbles,specs),glowMat(`
    attribute vec3 trait;uniform float time,dots,cut;
    varying float power;
    void main(){
      vec3 p=position;
      p.y=mod(p.y+time*trait.x+.95,1.9)-.95;
      p.x+=.014*sin(2.*time*trait.x+trait.z);
      power=(.28+.1*sin(time*1.2+trait.z))*(1.-smoothstep(.78,.94,abs(p.y)))*(1.-.7*cut);
      gl_PointSize=dots*trait.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying float power;
    void main(){vec2 d=gl_PointCoord-.5;float r=length(d);
    gl_FragColor=vec4(.55,.88,1.,power*(1.-smoothstep(.26,.5,r))*(.8-d.y));}`));
  tank.add(motes);
  const filaments=[],details=[],modes=[];let tier=0;
  function add(p,s,speed,gain){
    modes.push(tier);filaments.push(...p);details.push(s,speed,gain);
  }
  for(const m of flow.rolls){
    tier=m.j;
    // Sample actual 3D integral curves. Phase is in simulation seconds,
    // hence a moving highlight traverses them at the local material velocity.
    const count=35+6*m.j;
    for(let l=0;l<count;l++){
      const line=flow.mode(m,.18+.82*Math.sqrt(rng()));
      const phi=tau*(l+rng()*.72)/count,start=tau*rng(),clock=rng()*5;
      const brightness=(.20+.80*rng()**2)*(.98+.02*m.j/7);
      const n=86;
      let p=flow.path(line,start,phi,0);
      for(let a=0;a<n;a++){
        const t=a*.035;
        const next=flow.path(line,start,phi,t+.035);
        const v=Math.hypot(next[0]-p[0],next[1]-p[1],next[2]-p[2])/.035;
        const alpha=brightness*Math.min(1,(a+.2)/6,(n-a)/6);
        add(p,t+clock,v,alpha);add(next,t+.035+clock,v,alpha);p=next;
      }
    }
  }
  tier=8;
  // Core: narrow helical streams, closing the gap between adjacent sheets.
  for(let l=0;l<16;l++){
    const r=.008+.052*rng(),base=l*2.4;
    for(let i=0;i<95;i++){
      for(const j of [i,i+1]){
        const y=j/95,a=base+y*17;
        add([r*Math.cos(a),-.895+1.68*y,r*Math.sin(a)],base+y*2,.59,.84);
      }
    }
  }
  const strands=geometry(filaments,details);
  const response=new Float32Array(filaments.length*3);
  for(let i=0;i<filaments.length;i+=3)sample(filaments[i],filaments[i+1],filaments[i+2],response,i*3);
  const buffer=new T.InterleavedBuffer(response,9);
  ['mx','mz','md'].forEach((key,i)=>strands.setAttribute(key,new T.InterleavedBufferAttribute(buffer,3,i*3)));
  const trails=new T.LineSegments(strands,glowMat(`
    attribute vec3 trait;attribute float mode;uniform float clocks[9];uniform vec3 motion;attribute vec3 mx,mz,md;
    uniform float time,cut,pulse,dots;
    varying vec3 dye;
    void main(){
      vec3 p=position+motion.x*mx+motion.y*mz+motion.z*md;
      vec4 eye=modelViewMatrix*vec4(p,1.);
      float q=trait.x-clocks[int(mode)];
      float wave=.5+.5*cos(q*8.);
      float streak=.5+.5*cos(q*14.4);
      float intensity=.112+.155*wave*wave+.45*pow(streak,6.)+.28*pow(wave,18.);
      float clip=1.-smoothstep(.01,.08,p.z);
      float depth=clamp(1.+(eye.z+7.6)*1.55,.09,1.25);
      vec3 tint=mix(vec3(.04,.45,.64),vec3(.49,1.,.97),smoothstep(.09,.68,trait.y));
      float edge=length(p.xz);
      float gain=trait.z*intensity*depth*mix(1.,clip,cut)*( .23+smoothstep(.01,.23,edge)*1.04);
      dye=tint*gain*pulse*min(dots*1.3,2.4);
      gl_Position=projectionMatrix*eye;
    }`,`varying vec3 dye;void main(){gl_FragColor=vec4(dye,1.);}`));
  trails.geometry.setAttribute('mode',new T.Float32BufferAttribute(modes,1));
  tank.add(trails);
  // A faint shaft of light passes through the core of the water.
  const rays=new T.Mesh(new T.PlaneGeometry(1.96,1.9),glowMat(planeVS,optical+`
    void main(){
      vec2 a=P.xy;
      float k=pow(max(0.,1.-abs(a.x)),2.);
      float w=sin(a.x*23.+sin(2.*time+3.*a.x)*.5-a.y*.9);
      gl_FragColor=vec4(.07,.41,.56,.14*k*(.62+.2*w)*max(0.,1.+a.y));
    }`));
  tank.add(rays);
  // Tracers sample the same exact flow map as the streamlines. Their paths
  // stay on the roll under a full camera orbit, pause, replay and GIF seeking.
  const seeds=[],particles=[],weights=[];
  for(const m of flow.rolls){
    for(let i=0;i<128+26*m.j;i++){
      const line=flow.mode(m,.12+.86*Math.sqrt(rng()));
      seeds.push({line,u:rng()*tau,phi:rng()*tau});
      particles.push(0,0,0);
      weights.push(.6+2.4*rng()**3,rng(),rng()<.030?1:0);
    }
  }
  const local=new Float32Array(9);
  const dye=geometry(particles,weights);
  const points=new T.Points(dye,glowMat(`
    attribute vec3 trait;uniform float dots,cut,time;varying vec3 ink;
    void main(){
      vec4 eye=modelViewMatrix*vec4(position,1.);
      float z=clamp(.89+1.23*(eye.z+7.6),.16,1.);
      float strength=(.40+.69*trait.y)*z*(1.-cut*smoothstep(.01,.08,position.z));
      vec3 color=mix(vec3(.43,1.,.96),vec3(1.,.63,.19),trait.z);
      ink=color*strength*(1.+trait.z*.68);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=max(1.8,dots*(2.87*trait.x+trait.z*4.));
    }`,`
    varying vec3 ink;
    void main(){float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(ink,1.-smoothstep(.0,.145,r)+.46*exp(-7.*r));}`));
  points.frustumCulled=false;tank.add(points);
  addBeacon(T,tank,.817,.097);
  return {
    height:3.95,width:3.44,distance:7.6,yaw:.235,pitch:.19,
    note:'纵剖面 · z ≤ 0',drift:t=>.088*Math.sin(t*.23),
    resize(w,h,dpr){
      const a=Math.round(w*dpr),b=Math.round(h*dpr);
      target.setSize(a,b);u.viewport.value.set(a,b);
      u.dots.value=Math.min(2.45,Math.min(a,b)/653);
    },
    reset(){kick=-60;prior=impulse=0},
    tap(x,y,t){
      if(t-kick<.32)return;
      prior=impulse;kick=t;
    },
    frame(t,cut){
      const wave=Math.exp(-Math.max(0,t-kick)*1.7);
      impulse=prior+(kick<0?0:1.17*(1-wave));
      for(const m of flow.rolls)clocks[m.j]=flow.clock(m,t)+impulse;
      clocks[8]=t+impulse;
      u.wave.value=wave;u.time.value=t;u.cut.value=cut;
      u.pulse.value=.94+.06*Math.cos(t*2.1);
      const d=u.motion.value;
      const kickAge=t-kick;
      d.set(.023*Math.sin(t*2.73)+.052*wave*Math.sin(7*kickAge),
            .016*Math.sin(t*2.73+1.54),.009*Math.sin(t*4.55)+.014*wave*Math.sin(9*kickAge));
      const positions=dye.attributes.position;
      for(let i=0;i<seeds.length;i++){
        const s=seeds[i],p=flow.path(s.line,s.u,s.phi,clocks[s.line.m.j]);
        sample(p[0],p[1],p[2],local);
        for(let j=0;j<3;j++)p[j]+=d.x*local[j]+d.y*local[j+3]+d.z*local[j+6];
        positions.setXYZ(i,p[0],p[1],p[2]);
      }
      positions.needsUpdate=true;
      renderer.setRenderTarget(target);renderer.render(tank,camera);renderer.setRenderTarget(null);
    }
  };
}
