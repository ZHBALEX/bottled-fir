// Local coordinates in the bottle, with +Y towards the opening. The fish
// sample the velocity grid but never become fluid markers at the neck.
function buildHabitat(parent, mats) {
  const T=THREE, {sin,cos,PI}=Math, tau=2*PI;
  let seed=5211;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const unit=new T.SphereGeometry(1,16,10);

  // Merge the fixed detail by material, transforming normals with the inverse
  // transpose so the tiny flattened pebbles and fins keep correct highlights.
  function batch() {
    const data=new Map(),v=new T.Vector3(),norm=new T.Matrix3(),pose=new T.Object3D();
    function add(mat,source,x=0,y=0,z=0,a=1,b=1,c=1,pitch=0,yaw=0,roll=0) {
      if(!data.has(mat))data.set(mat,{p:[],n:[],f:[],uv:[]});
      const {p,n,f,uv}=data.get(mat),offset=p.length/3;
      pose.position.set(x,y,z);
      pose.scale.set(a,b,c);
      pose.rotation.set(pitch,yaw,roll,'YXZ');
      pose.updateMatrix();
      norm.getNormalMatrix(pose.matrix);
      const {position,normal}=source.attributes;
      for(let i=0;i<position.count;i++){
        v.fromBufferAttribute(position,i).applyMatrix4(pose.matrix);
        p.push(v.x,v.y,v.z);
        v.fromBufferAttribute(normal,i).applyNormalMatrix(norm);
        n.push(v.x,v.y,v.z);
        if(source.attributes.uv)uv.push(source.attributes.uv.getX(i),source.attributes.uv.getY(i));
        else uv.push(0,0);
      }
      for(const i of source.index.array)f.push(i+offset);
    }
    function finish(root){
      for(const [mat,{p,n,f,uv}] of data){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        g.setIndex(f);
        root.add(new T.Mesh(g,mat));
      }
      data.clear();
    }
    return {add,finish};
  }
  function rings(rows,cols,point,flip=false){
    const pos=[],ix=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
      pos.push(...point(j/rows,i*tau/cols));
      if(j<rows){
        const a=j*cols+i,b=j*cols+(i+1)%cols;
        if(flip)ix.push(a,a+cols,b,b,a+cols,b+cols);
        else ix.push(a,b,a+cols,b,b+cols,a+cols);
      }
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geom.setIndex(ix);geom.computeVertexNormals();
    return geom;
  }
  // Keep the lower layers cool and dark. A little reflected light picks
  // out rock grain, slender veins of quartz and the tops of moss cushions.
  const stone=mats.shader(optics+`
    uniform vec3 rock;
    void main(){
      vec3 N=normalize(vN),V=normalize(-vP),p=localP;
      float rough=noise(p*.97)+noise(p*1.79)*.48;
      float fleck=noise(.31*p+rough*.07);
      float seam=1.-smoothstep(.01,.095,abs(noise(p*vec3(.06,.24,.08)+rough*.052)-.48));
      vec3 c=rock*(.72+.24*rough+.27*fleck)+seam*.043;
      float ao=smoothstep(-214.,-205.,p.y)*.42+.58;
      c*=ao*(.75+.47*dot(N,key)+.13*sat(N.y));
      c+=studio(reflect(-V,N),.54)*.055+.095*spot(reflect(-V,N),key,27.);
      gl_FragColor=vec4(c,1.);
    }`,{rock:mats.u(srgb('#665748'))});
  const rockTones=['#514d45','#796f5b','#685e51','#938677','#a09984','#504943'].map(hex=>{
    const material=stone.clone();
    material.uniforms.rock.value=srgb(hex);
    return material;
  });
  const moss=mats.shader(optics+`
    void main(){
      vec3 p=localP,N=normalize(vN);
      float cloud=noise(.17*p);
      float tuft=noise(p*1.38)*.66+.34*noise(p*2.91);
      vec3 c=mix(vec3(.095,.135,.056),vec3(.57,.62,.24),sat(tuft*.89+cloud*.57-.31));
      c*=.61+.29*dot(N,key)+.2*N.y;
      c*=.45+.6*smoothstep(-214.,-202.,p.y);
      gl_FragColor=vec4(c,1.);
    }`);
  const grass=mats.shader(optics+`
    void main(){
      float h=smoothstep(-6.,23.,localP.y);
      vec3 c=mix(vec3(.085,.153,.064),vec3(.392,.51,.178),h);
      c+=vec3(.14,.11,.048)*(noise(localP*vec3(.72,.053,.72))-.37);
      gl_FragColor=vec4(c*(.81+.24*dot(normalize(vN),key)+.12*h),1.);
    }`,{},{side:T.DoubleSide});
  const ground=batch();
  const profile=[[0,-223.3],[110,-223.3],[119,-222.6],[124,-221],
    [129,-219],[131,-217],[131,-215],[128,-213],[112,-211],[80,-209],[0,-208]];
  ground.add(stone,new T.LatheGeometry(profile.map(pt=>new T.Vector2(...pt)),96));
  const stones=Array.from({length:5},(_,i)=>rings(8,13,(u,t)=>{
    const y=-cos(u*PI),w=sin(u*PI)*(1+.11*sin(3*t+i)+.07*cos(4*t+3*u+i));
    return [w*sin(t),y*(.94+.06*sin(5*t+2*i)*w),w*cos(t)];
  }));
  for(let i=0;i<31;i++){
    const a=i*2.4,r=21+84*Math.sqrt(rand());
    ground.add(moss,stones[i%5],r*sin(a),-210-r*.036,r*cos(a),
      15+16*rand(),6+7*rand(),11+10*rand(),0,a);
  }
  for(let i=0;i<344;i++){
    const a=i*2.4,r=i<238?94+32*rand():13+rand()*90;
    const w=1.6+rand()**3*(i%7?6:12);
    ground.add(rockTones[(rand()*rockTones.length)|0],stones[i%5],r*sin(a),-207-.053*r+.23*w,r*cos(a),
      w,w*(.38+.41*rand()),w*(.55+.49*rand()),.21*rand(),a,.46*(rand()-.5));
  }
  const grit=new T.SphereGeometry(1,6,4);
  for(let i=0;i<210;i++){
    const a=rand()*tau,r=82+46*rand(),w=.62+rand()**2*2.56;
    ground.add(rockTones[i%6],grit,r*sin(a),-207.12-r*.044+.33*w,r*cos(a),
      w,w*.58,w*.76,rand()*.6,a);
  }
  ground.finish(parent);
  // Fine, irregular whorls of bent blades, flexible at their shared base.
  const plants=new T.Group();
  plants.position.y=-210;parent.add(plants);
  const fronds=batch();
  for(const a of [-1.44,-1.08,-.74,.34,.88,1.71,2.32,3.12,3.87]){
    const reach=99+rand()*18,h=19+rand()*19;
    for(let j=0;j<15;j++){
      const height=h*(.52+.59*rand()),bend=33*(rand()-.5),phase=tau*rand();
      const thick=.54+rand()*.61;
      const leaf=rings(10,4,(u,t)=>{
        const s=(1-u*u)*thick+.013,side=s*cos(t),front=.18*s*sin(t);
        const twist=.81*u+.55*sin(phase);
        return [bend*u**1.45+1.66*sin(u*5+phase)+side*cos(twist)-front*sin(twist),
          height*u,-9*u*u+side*sin(twist)+front*cos(twist)];
      },true);
      fronds.add(grass,leaf,reach*sin(a)+8*rand(),-5,reach*cos(a)+7*rand(),1,1,1,0,a+.46*sin(phase));
    }
  }
  fronds.finish(plants);
  // Staggered rows of scales curve around the flanks. Leave
  // the head smooth and let reflected light run along the operculum.
  const scales=mats.shader(optics+`
    uniform vec3 amber;
    void main(){
      vec3 p=localP,N=normalize(vN),V=normalize(-vP),R=reflect(-V,N);
      float x=p.x,y=p.y;
      float t=sat(.5+.07*y);
      vec3 c=mix(vec3(.99,.875,.61),amber,smoothstep(.08,.56,t));
      c=mix(c,amber*vec3(.61,.52,.34),.70*smoothstep(.56,.98,t));
      float cheek=x-7.-.052*y*y;
      float row=y*.83+.033*x;
      vec2 cell=fract(vec2(x*.73+.5*mod(floor(row),2.),row));
      float arc=cell.x-.73+.92*(cell.y-.5)*(cell.y-.5);
      float shine=1.-smoothstep(.03,.19,abs(arc));
      float scales=(1.-smoothstep(-2.,.4,cheek))*smoothstep(-14.,-8.,x);
      float micro=grain(vec3(floor(x*.74),floor(row),.4));
      c+=scales*sat(1.28-fwidth(row)*.83)*((.145*shine-.043)+.085*(micro-.48))*vec3(.68,.95,.82);
      c*=1.-.21*(1.-smoothstep(.03,.44,abs(cheek)));
      c+=(1.-smoothstep(.12,.72,abs(cheek-.59)))*vec3(.1,.1,.065);
      c*=.84+.29*dot(N,key)+.1*max(0.,N.y);
      c+=vec3(.75,.92,.98)*(.18*studio(R,.46)+.23*spot(R,key,24.));
      c+=vec3(.16,.22,.15)*pow(1.-sat(dot(V,N)),2.);
      gl_FragColor=vec4(c,1.);
    }`,{amber:mats.u(srgb('#e88b18'))});
  const russet=scales.clone();
  russet.uniforms.amber.value=srgb('#da5917');
  const iris=mats.toy('#bd8b46',.43),slit=mats.toy('#913f23',.2);
  const silk=mats.shader(optics+`
    void main(){
      float u=profile.x,v=profile.y;
      float edge=smoothstep(.64,1.,u);
      float ray=pow(.5+.5*cos(52.*v+.56*sin(4.*u)),4.);
      vec3 c=mix(vec3(.83,.39,.068),vec3(1.,.84,.52),.42*u+.55*edge+.16*ray);
      float l=.78+.22*abs(dot(key,normalize(vN)));
      gl_FragColor=vec4(c*l+ray*.11,.82-.36*edge+.18*ray);
    }`,{},{side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true});
  const fin=(rows,cols,point)=>{
    const p=[],uv=[],indices=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const a=p.length/3,b=a+cols+1,u=j/rows,v=i/cols;
      p.push(...point(u,v));uv.push(u,v);
      if(i<cols&&j<rows)indices.push(a,b,a+1,b,b+1,a+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);geo.computeVertexNormals();
    return geo;
  };
  function fish(direction,scale){
    const root=new T.Group(),tail=new T.Group();
    root.scale.setScalar(scale);parent.add(root);
    root.add(tail);tail.position.set(-11.7,.15,0);
    const body=batch(),fan=batch();
    const fishSkin=rings(42,32,(u,a)=>{
      const t=(u-.5)*PI,s=sin(t),r=cos(t)*(1+.32*s-.48*Math.max(0,s)**3);
      return [2.3+15.2*s,
        (.55+.74*s)*r*r+.38-s*.41+6.35*r*cos(a),
        4.62*r*sin(a)];
    });
    body.add(direction>0?scales:russet,fishSkin);
    body.add(slit,unit,17.26,-.31,0,.23,.17,1.05);
    body.add(silk,fin(7,12,(u,v)=>[
      -6.5+11*v-u*(2+3*v),4.73+1.7*v+u*(.8+5.6*sin(v*2.45)),.53*u*sin(3*v)]));
    for(const side of [-1,1]){
      body.add(iris,unit,12.6,1.68,side*3.58,1.42,1.39,.63,0,.32*side);
      body.add(mats.black,unit,12.75,1.68,side*3.94,1.03,1.03,.51,0,.32*side);
      body.add(mats.pearl,unit,12.91,2.08,side*4.4,.19,.19,.13);
      body.add(silk,fin(7,10,(u,v)=>[
        6.8-u*(5+2.4*sin(v*PI)),.38-2.7*v-u*(1+2.6*v),
        side*(4.24+u*(2.4+3*sin(.68+2.27*v)))]));
      body.add(silk,fin(5,8,(u,v)=>[
        .5-2*v-5.4*u,-4.95-u*(1.3+2.4*sin(v*PI)),side*(1.7+2.6*u)]));
    }
    // Forked, translucent veil with continuous rays from the caudal joint.
    // Keep its swept arc within the conservative sphere used by submerge().
    fan.add(silk,fin(12,30,(u,v)=>{
      const w=v*2-1,r=Math.abs(w);
      return [1.5-u*(9.5+5.1*r),
        (1.9+6.85*u**1.21)*w+.5*u*sin(w*4.4),
        u*(.84*sin(w*3.68)+.9*sin(u*4.22)+.24*cos(v*52))];
    }));
    body.finish(root);fan.finish(tail);
    root.name=direction>0?'Goldfish 1':'Goldfish 2';
    return {root,tail,direction,velocity:new T.Vector3(),radius:27*scale};
  }
  const pair=[fish(1,1.32),fish(-1,1.12)];
  const target=new T.Vector3(),desired=new T.Vector3(),rollAxis=new T.Vector3(0,0,1);
  const separation=new T.Vector3();
  let last=-1,generation;

  // The folded tail is the point farthest from the pivot. Sample the upper
  // hemisphere enclosing it, so a trough can never uncover a fin while the
  // centre still appears to be wet. The two axes in the surface are Z and
  // the tangent (ny,-nx). Use the same wave field as the meniscus.
  const probes=[[0,0,1]];
  for(let j=1;j<=4;j++){
    const a=PI*j/8;
    for(let i=0;i<j*6;i++){
      const b=tau*i/(j*6);
      probes.push([sin(a)*cos(b),sin(a)*sin(b),cos(a)]);
    }
  }
  function clearance(p,r,nx,ny,depth){
    let margin=Infinity;
    for(const [u,v,h] of probes){
      const wet=depth(p.x+r*(ny*u+nx*h), p.y+r*(ny*h-nx*u), p.z+r*v);
      margin=Math.min(margin,wet);
    }
    return margin;
  }
  // Alternate projections keep a swimmer in the annulus between the outer
  // needles and glass while the usable water volume changes around it.
  function submerge(f,bend,nx,ny,depth){
    const p=f.root.position,r=f.radius;
    for(let j=0;j<8;j++){
      p.y=bound(p.y,-120,125);
      const dist=Math.hypot(p.x,p.z);
      if(dist<.001){p.z=90;continue}
      const tree=Math.max(57,80-.31*p.y)+Math.max(0,p.x/dist*bend)*tipWeight(-p.y);
      // Conservative tangent to the curved shoulder, inset by the body radius.
      const edge=Math.min(154-r,378-1.96*p.y-2*r);
      const k=bound(dist,Math.min(tree,edge),edge)/dist;
      p.x*=k;p.z*=k;
      const margin=clearance(p,r,nx,ny,depth);
      if(margin>=4) return true;
      if(j===7 || !Number.isFinite(margin))break;
      p.x-=nx*(8-margin);p.y-=ny*(8-margin);
    }
    return false;
  }

  function update(time,bend=0,sway=0,model,depth){
    plants.rotation.y=.004*sway+.0015*bend+.013*sin(time*.83);
    if(!model || !depth || !model.bottle){
      for(const f of pair)f.root.visible=false;
      last=-1;
      return;
    }
    const water=model.s,fill=water.n/water.initial;
    const reset=last<0 || time<last || model.generation!==generation;
    if(!reset && time===last)return;
    const dt=reset?0:bound(time-last,0,.08);
    last=time;generation=model.generation;
    const angle=model.angle,c=cos(angle),s=sin(angle);
    const retreat=bound((.83-fill)/.32,0,1);
    separation.subVectors(pair[0].root.position,pair[1].root.position);
    const space=separation.length();
    separation.normalize().multiplyScalar(Math.max(0,86-space)*2.4);
    for(const f of pair){
      const {root,tail,direction:d,velocity:v}=f,p=root.position;
      if(fill<=.18){root.visible=false;continue}
      // Each swimmer explores an arc in front of the tree, then seeks
      // cover at its back as water drains. Current modifies the velocity,
      // not a pre-recorded position. Invert Y only at the grid boundary.
      const phase=time*(d>0?.54:.42)+(d>0?0:.14);
      const azimuth=-d*((1.02-.57*sin(phase))*(1-retreat)+2.77*retreat);
      const reach=102+10*cos(phase)+4*sin(phase*2.65);
      target.set(reach*sin(azimuth),(d>0?17:54)+10*sin(phase*1.62+d*.38),reach*cos(azimuth));
      target.x+=42*s*retreat;target.y-=93*c*retreat;
      if(reset){
        p.copy(target);v.set(0,0,0);f.yaw=-PI/2+d*1.29;f.pitch=0;f.beat=d;
      }
      const [u,w]=water.at(p.x,-p.y);
      desired.subVectors(target,p).multiplyScalar(3+2*retreat).clampLength(0,82+86*retreat);
      if(!reset)desired.addScaledVector(separation,d);
      desired.x+=.57*u;desired.y-=.57*w;
      v.lerp(desired,1-Math.exp(-7*dt));
      p.addScaledVector(v,dt);
      root.visible=submerge(f,bend,-s,c,depth);

      // Face the swimming direction with a finite turning rate. The local
      // counter-rotation keeps the dorsal fin upright during a bottle flip.
      const vx=c*v.x+s*v.y,vy=c*v.y-s*v.x;
      const speed=Math.hypot(vx,v.z);
      if(speed>2){
        const turn=-Math.atan2(v.z,vx)-f.yaw;
        f.yaw+=bound(Math.atan2(sin(turn),cos(turn))*4.5,-3.6,3.6)*dt;
      }
      f.pitch+=(bound(Math.atan2(vy,speed+7),-.43,.43)-f.pitch)*(1-Math.exp(-4*dt));
      f.beat+=dt*(5.25+Math.min(8,.081*v.length()));
      root.rotation.set(.08*sin(phase*2),f.yaw+.057*sin(f.beat),f.pitch,'YXZ');
      root.rotateOnWorldAxis(rollAxis,angle);
      tail.rotation.y=.61*sin(f.beat-.7);
      tail.rotation.z=.11*sin(.43*f.beat);
    }
    // A fast roll can squeeze them together faster than steering responds.
    // Separate the pair, then check both displaced envelopes against water.
    const [a,b]=pair;
    for(let j=0;j<3 && a.root.visible && b.root.visible;j++){
      separation.subVectors(a.root.position,b.root.position);
      const distance=separation.length();
      if(distance>=54)break;
      if(distance<.01)separation.z=1;
      separation.normalize().multiplyScalar((56-distance)*.5);
      a.root.position.add(separation);b.root.position.sub(separation);
      a.root.visible=submerge(a,bend,-s,c,depth);
      b.root.visible=submerge(b,bend,-s,c,depth);
    }
  }
  return update;
}
