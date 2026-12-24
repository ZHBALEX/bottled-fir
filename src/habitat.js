// Local coordinates in the bottle, with +Y towards the opening. The fish
// sample the velocity grid but never become fluid markers at the neck.
function buildHabitat(parent, mats) {
  const T=THREE, {sin,cos,PI}=Math, tau=2*PI;
  let seed=5211;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const unit=new T.SphereGeometry(1,18,12), small=new T.SphereGeometry(1,8,5);
  const ivory=mats.toy('#fff2c8',.44), honey=mats.toy('#ffb33f',.64);
  const fern=mats.toy('#63ad6e'), mint=mats.toy('#92d58c'), jade=mats.toy('#318466');
  const coral=mats.toy('#e25632',.58), blush=mats.toy('#ff9877',.4);

  // Merge the fixed detail by material, transforming normals with the inverse
  // transpose so the tiny flattened pebbles and fins keep correct highlights.
  function batch() {
    const data=new Map(),v=new T.Vector3(),norm=new T.Matrix3(),pose=new T.Object3D();
    function add(mat,source,x=0,y=0,z=0,a=1,b=1,c=1,pitch=0,yaw=0,roll=0) {
      if(!data.has(mat))data.set(mat,{p:[],n:[],f:[]});
      const {p,n,f}=data.get(mat),offset=p.length/3;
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
      }
      for(const i of source.index.array)f.push(i+offset);
    }
    function finish(root){
      for(const [mat,{p,n,f}] of data){
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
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
  const ground=batch();
  const profile=[[0,-223.3],[110,-223.3],[119,-222.6],[124,-221],
    [129,-219],[131,-217],[131,-215],[128,-213],[112,-211],[80,-209],[0,-208]];
  ground.add(mats.toy('#64977a'),new T.LatheGeometry(profile.map(pt=>new T.Vector2(...pt)),96));
  const palette=[ivory,fern,mint,jade,mats.pearl,mats.toy('#e6c589'),mats.gold];
  for(let i=0;i<29;i++){
    const a=i*2.4,r=25+86*Math.sqrt(rand());
    ground.add([fern,jade,mint][i%3],small,r*sin(a),-210-r*.036,r*cos(a),
      16+18*rand(),5+5*rand(),11+13*rand(),0,a);
  }
  for(let i=0;i<205;i++){
    const a=i*2.4,r=i<145?98+30*rand():16+rand()*86;
    const w=2+rand()**2*6;
    ground.add(palette[(rand()*palette.length)|0],small,r*sin(a),-206-.053*r+.18*w,r*cos(a),
      w,w*(.32+.39*rand()),w*(.56+.52*rand()),.25*rand(),a,.42*(rand()-.5));
  }
  // Fan-shaped clumps of individually swept, slightly twisted leaves.
  const plants=new T.Group();
  plants.position.y=-210;parent.add(plants);
  const fronds=batch();
  for(const a of [-1.37,-.64,.51,1.47,2.15,3.53,4.34]){
    const reach=117+rand()*5;
    for(let j=-2;j<=2;j++){
      const height=(26+rand()*10)*(1-.17*Math.abs(j)),bend=10*j,phase=tau*rand();
      const leaf=rings(12,7,(u,t)=>{
        const s=Math.pow(Math.max(.00008,sin(PI*(u*.99+.01))),.73);
        const side=4.4*s*cos(t),front=1.65*s*sin(t);
        const twist=.71*u+.35*sin(phase);
        return [bend*u**1.45+2.3*sin(u*5+phase)+side*cos(twist)-front*sin(twist),
          height*u,-7*u*u+side*sin(twist)+front*cos(twist)];
      },true);
      fronds.add([jade,fern,mint,fern,jade][j+2],leaf,reach*sin(a),-4,reach*cos(a),1,1,1,0,a);
    }
  }
  fronds.finish(plants);

  function mushroom(x,z,size){
    const y=-207+size*11;
    ground.add(ivory,unit,x,y-size*6,z,3*size,8*size,3*size);
    ground.add(ivory,unit,x,y-.7*size,z,7.9*size,1.7*size,7.9*size);
    ground.add(mats.red,unit,x,y+2.4*size,z,8.7*size,5.8*size,8.7*size);
    for(let i=0;i<7;i++){
      const a=i*2.4,b=i?6.72:0;
      ground.add(mats.pearl,small,x+size*b*cos(a),y+size*(i?6:8.2),z+size*b*sin(a),
        1.28*size,.85*size,1.28*size);
    }
  }
  mushroom(87,83,1.10);mushroom(69,103,.72);mushroom(-105,-49,.88);
  ground.finish(parent);

  function fish(direction,scale){
    const root=new T.Group(),tail=new T.Group();
    root.scale.setScalar(scale);parent.add(root);
    root.add(tail);tail.position.set(-12,0,0);
    const body=batch(),fan=batch();
    const orange=mats.toy(direction>0?'#ff811e':'#ff6e31',.69);
    // The cream bands share the meridians of the amber body. Concentrating
    // volume toward the cheeks leaves a narrower joint at the tail.
    const stripes=[-PI/2,-.91,-.65,-.23,.046,PI/2];
    for(let i=0;i<stripes.length-1;i++){
      const angle=stripes[i],arc=stripes[i+1]-angle;
      const skin=rings(Math.ceil(arc*13),40,(u,a)=>{
        const t=angle+u*arc,r=cos(t)*(1+.18*sin(t));
        return [14.7*sin(t)+.88*r*r*cos(2*a),12.25*r*cos(a),10.8*r*sin(a)];
      });
      body.add(i%2?ivory:orange,skin);
    }
    body.add(honey,unit,-3,11,0,6.1,3.2,1.35,0,0,-.17);
    const lips=new T.TorusGeometry(1.7,.76,10,24);
    body.add(coral,lips,14.7,-1.65,0,1,.81,1,0,PI/2);
    body.add(mats.black,unit,14.56,-1.65,0,.38,.86,1.14);
    for(const side of [-1,1]){
      body.add(mats.gold,unit,7.18,1.75,side*9.56,4.87,4.92,3.47,0,.36*side);
      body.add(mats.black,unit,7.94,1.93,side*10.2,4.45,4.54,3.64,0,.36*side);
      body.add(mats.pearl,unit,8.45,3.58,side*13.53,.96,.96,.68);
      body.add(mats.pearl,small,6.44,2.23,side*13.64,.41,.41,.44);
      body.add(blush,unit,6.2,-3.85,side*9.72,2.55,1.13,.51,.34*side,.29*side);
      body.add(honey,unit,-3.9,-2.95,side*10.34,5.45,2.56,1.43,.17*side,.42*side,.48);
      fan.add(orange,unit,-6.08,side*3.14,0,7.5,4,1.6,0,0,-side*.59);
      fan.add(honey,unit,-6.75,side*3.23,0,5.81,2.3,1.82,0,0,-side*.59);
    }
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
        p.copy(target);v.set(0,0,0);f.yaw=-PI/2+d*.95;f.pitch=0;f.beat=d;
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
