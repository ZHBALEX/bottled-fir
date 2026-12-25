function constellation(parent){
  // Mean elements at 2026-12-25 00 UTC, two-body propagation, Earth-fixed view.
  const {sin,cos,sqrt}=Math,turn=2*Math.PI;
  const list=elements.map(([n,e,i,node,w,m])=>{
    i*=RAD;node*=RAD;w*=RAD;
    const speed=n*turn/86400,a=Math.cbrt(398600.4418/(speed*speed))/6371;
    function axis(angle){
      const x=cos(angle),y=sin(angle);
      return [cos(node)*x-sin(node)*y*cos(i),sin(node)*x+cos(node)*y*cos(i),y*sin(i)];
    }
    return {e,speed,a,m:m*RAD,p:axis(w),q:axis(w+Math.PI/2),b:sqrt(1-e*e)};
  });
  const g=new THREE.BufferGeometry(),xyz=new Float32Array(list.length*3);
  const pos=new THREE.BufferAttribute(xyz,3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',pos);
  const uniforms={dotSize:{value:2},gain:{value:1},origin:{value:new THREE.Vector3()},wave:{value:-1}};
  const mat=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`uniform float dotSize,wave; uniform vec3 origin; varying float echo; varying float light;
    void main(){
      vec3 p=(modelViewMatrix*vec4(position,1.)).xyz;
      float edge=smoothstep(.965,1.015,length(p.xy));
      float high=smoothstep(1.10,1.22,length(position));
      light=mix(.072,.37,edge)+high*.15;
      // A narrow wavefront travels away from the destination across the sky.
      float d=length(normalize(position)-origin);
      echo=(1.-smoothstep(.012,.065,abs(d-wave)))*(1.-smoothstep(1.35,1.75,wave));
      gl_Position=projectionMatrix*vec4(p,1.);
      gl_PointSize=dotSize*(1.+high*.27+echo*.95);
    }`,
    fragmentShader:`varying float echo;varying float light;uniform float gain;
    void main(){float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(mix(vec3(.79,.87,1.),vec3(1.,.68,.29),echo),gain*(light+.58*echo)*(1.-smoothstep(.08,.5,d)));}`});
  const cloud=new THREE.Points(g,mat);cloud.frustumCulled=false;parent.add(cloud);
  let mode=1;
  addEventListener('keydown',e=>{
    if(e.key.toLowerCase()==='s'){mode=(mode+1)%3;cloud.visible=!!mode;uniforms.gain.value=mode===2?1.85:1}
  });
  return (t,dpr,scale,site,age)=>{
    if(!mode)return;
    uniforms.dotSize.value=dpr*clamp(1.95*Math.sqrt(scale/300),1.25,3);
    const seconds=t*12;
    
    cloud.rotation.y=-(280.46061837+360.98564736629*(Date.UTC(2026,11,25)/86400000-10957.5+seconds/86400))%360*RAD;
    uniforms.wave.value=site&&age>=0&&age<2.5?age*.72:-1;
    if(site)uniforms.origin.value.copy(site).normalize().applyAxisAngle(parent.up,-cloud.rotation.y);
    for(let k=0;k<list.length;k++){
      const {e,m,speed,a,b,p,q}=list[k];
      const mean=m+speed*seconds;
      let E=mean+(e>.75?.85*Math.sign(sin(mean)):0);
      for(let j=0;j<(e<.1?2:6);j++)E-=(E-e*sin(E)-mean)/(1-e*cos(E));
      const x=cos(E)-e,y=b*sin(E),r=1-e*cos(E);
      // Compress distant orbits into a narrow halo around the card.
      const h=Math.max(.006,a*r-1),s=(1+.305*h/(.305+h))/r;
      xyz[3*k]=(p[1]*x+q[1]*y)*s;
      xyz[3*k+1]=(p[2]*x+q[2]*y)*s;
      xyz[3*k+2]=(p[0]*x+q[0]*y)*s;
    }
    pos.needsUpdate=true;
  };
}
