// All dimensions are in vessel coordinates, with +Y toward the stopper.
function buildFir(parent, mats) {
  const T = THREE;
  const { sin, cos, PI, hypot, abs, min, max } = Math, tau = 2 * PI;
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const mix = (a,b,f) => a+(b-a)*f;
  const sat = x => max(0,min(1,x));
  const smooth = x => sat(x)**2*(3-2*sat(x));
  const polar = (a,r,y) => V(r*sin(a), y, r*cos(a));
  const weight = y => sat((214+y)/310)**1.65;
  let seed=30159;
  const random = () => (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  function group(p,name) {
    const g = new T.Group();
    g.name=name;p.add(g);return g;
  }
  function mesh(p,geom,material,name) {
    const m = new T.Mesh(geom,material);
    m.name=name;p.add(m);return m;
  }
  function instances(p,geom,material,n,name) {
    const m=new T.InstancedMesh(geom,material,n);
    m.name=name;
    m.frustumCulled=false;
    p.add(m);return m;
  }
  function spark(p,size){return [p,size,random()*tau]}
  function points(p,items,material,name,layer=0) {
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(items.flatMap(([point])=>point.toArray()),3));
    geom.setAttribute('data',new T.Float32BufferAttribute(items.flatMap(([,size,phase])=>[size,phase]),2));
    const m=new T.Points(geom,material);
    m.layers.set(layer);m.name=name;p.add(m);
    return m;
  }
  // Single vertices at both poles and welded periodic seams avoid sparkling
  // normal discontinuities when a studio reflection traverses a curved edge.
  function shell(slices,rings,sample,reverse=false) {
    const pos=[],uv=[],indices=[];
    function vertex(a,t){
      const [v,s,r]=sample(a,t);
      pos.push(v.x,v.y,v.z);uv.push(s,r);
    }
    vertex(0,0);
    for(let j=1;j<rings;j++)for(let i=0;i<slices;i++)vertex(tau*i/slices,j/rings);
    const end=pos.length/3;
    vertex(0,1);
    function tri(a,b,c) {
      if(reverse)indices.push(a,c,b);else indices.push(a,b,c);
    }
    for(let i=0;i<slices;i++){
      let a=i+1,b=(i+1)%slices+1;
      tri(0,a,b);
      for(let j=1;j<rings-1;j++){
        tri(a,a+slices,b+slices);tri(a,b+slices,b);
        a+=slices;b+=slices;
      }
      tri(a,end,b);
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geom.setIndex(indices);geom.computeVertexNormals();
    return geom;
  }
  // Embossed, pillow-shaped star with a curved sidewall instead of flat faces.
  function starGeometry(){
    const shape=new T.Shape();
    const p=Array.from({length:10},(_,i)=>{
      const r=i%2?12.1:25.1;
      return new T.Vector2(r*sin(i*PI/5),r*cos(i*PI/5));
    });
    p.forEach((v,i)=>{
      const k=i%2?.20:.23;
      const a=v.clone().lerp(p[(i+9)%10],k),b=v.clone().lerp(p[(i+1)%10],k);
      if(i)shape.lineTo(a.x,a.y);else shape.moveTo(a.x,a.y);
      shape.quadraticCurveTo(v.x,v.y,b.x,b.y);
    });
    shape.closePath();
    const border=shape.getSpacedPoints(180);
    return shell(180,38,(a,t)=>{
      const q=border[Math.round(180*a/tau)];
      const u=sin(t*PI),s=mix(13.6/q.length(),1,u**3)*u;
      return [V(q.x*s,q.y*s,8.95*cos(t*PI)*(1-.40*u*u)),t,u];
    },true);
  }
  // The suspended boughs and their ornaments use the same rest coordinates.
  // The GPU bends the shoots, while the CPU moves the small set of pendulums.
  function buildEvergreen(tree) {
    const axis=V(0,1,0), pose=new T.Object3D();
    const sprouts=[],lamps=[],ornaments=[];
    const motion=mats.u(V());
    const branchVS=`
      attribute vec3 data;
      uniform vec3 force;
      uniform float time;
      varying vec3 pigment;
      varying vec3 leafN,eye;
      void main(){
        vec3 p=position;
        float h=pow(clamp((214.+p.y)/310.,0.,1.),1.65);
        float flex=uv.x;
        float w=flex*(.53*sin(1.5*time+uv.y)+force.z*4.3*sin(11.*time+uv.y));
        p.x+=h*force.x+flex*.44*force.y+w*.57;
        p.y+=w-flex*force.y*position.x*.009;
        p.z+=flex*force.z*3.4*cos(8.*time+uv.y);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        leafN=normalMatrix*normal;
        eye=-mv.xyz;
        pigment=data;
        gl_Position=projectionMatrix*mv;
      }`;
    // Pigment combines exposure baked from the branch canopy with new-growth
    // colour and the very local pool of warm light around each rice bulb.
    const branchFS=`
      varying vec3 pigment,leafN,eye;
      uniform vec3 base,deep,tint;
      void main(){
        vec3 n=normalize(leafN),v=normalize(eye);
        vec3 key=vec3(-.50,.72,.48);
        vec3 rim=vec3(.76,.55,-.34);
        float top=max(.0,dot(n,key));
        float back=max(.0,dot(n,rim));
        float spec=pow(max(.0,dot(n,normalize(key+v))),12.);
        float light=abs(pigment.x);
        float tip=pigment.y;
        vec3 dark=deep*.54+vec3(.011,.028,.006);
        vec3 green=base*vec3(.96,.99,.74)+vec3(.035,.018,.009);
        vec3 fresh=tint*vec3(.87,.98,.68)+vec3(.08,.0,.01);
        vec3 c=mix(dark,green,clamp(.10+light*.95,0.,1.));
        c=mix(c,fresh,tip*light*.70);
        c*=.66+.47*top+.33*back+.12*n.y;
        c+=light*(.09*spec+.12*back)*vec3(.91,.99,1.);
        if(pigment.x<.0)c=mix(vec3(.090,.054,.035),vec3(.48,.26,.112),light)*(.72+.46*top);
        c+=vec3(.83,.42,.066)*pigment.z;
        gl_FragColor=vec4(c,1.);
      }`;
    const foliage=mats.shader(branchFS,{force:motion},{vertexShader:branchVS,side:T.DoubleSide});
    // The trunk follows the same cantilever as the attached boughs.
    const trunk=new T.LatheGeometry([[0,-214],[11,-214],[9,-193],[7,-147],
      [6,-100],[5,-53],[4,-9],[3,35],[2,64],[1,84],[0,84]].map(([r,h])=>new T.Vector2(r,h)),27);
    const bark=new T.BufferAttribute(new Float32Array(trunk.attributes.position.count*3),3);
    for(let i=0;i<bark.count;i++){
      const a=trunk.attributes.uv.getX(i);
      bark.setXYZ(i,-.54-.16*sin(a*tau*11),0,0);
    }
    trunk.attributes.uv.array.fill(0);
    trunk.setAttribute('data',bark);
    mesh(tree,trunk,foliage,'Tapered spruce trunk');

    // Subordinate shoots fork alternately left and right. The oldest boughs
    // bow lower under their weight, with a short upward curve at the tips.
    function shoot(a,b,c,stem,phase,elasticity,age,lamp=false){
      const curve=new T.QuadraticBezierCurve3(a,b,c);
      const length=a.distanceTo(b)+b.distanceTo(c);
      const sprig={curve,length,stem,phase,elasticity,age};
      sprouts.push(sprig);
      if(lamp){
        const t=.90+random()*.10;
        const point=curve.getPoint(t);
        point.y+=3.6;
        const radius=hypot(point.x,point.z);
        point.x*=1+4/radius;point.z*=1+4/radius;
        lamps.push({point,phase,flex:elasticity(t),size:16+10*random()});
      }
      return sprig;
    }
    const rows=[
      // trunk height, radial reach, primary shoots, hanging ornaments
      [ 66, 14, 5,0], [ 51, 24, 6,1], [ 32, 35, 7,2],
      [ 13, 43, 8,2], [ -9, 54, 8,3], [-34, 62, 9,3],
      [-58, 69, 9,4], [-81, 76,10,4],[-105, 85,11,4],
      [-128,91,11,5],[-150,98,12,5]
    ];
    shoot(V(0,48,0),V(.7,70,0),V(0,84,0),.86,2,t=>.15*t,.51);
    for(let row=0;row<rows.length;row++){
      const [y,radius,count,hang]=rows[row];
      const mature=row/(rows.length-1);
      const offset=row*2.394+.06*cos(3*row)+[0,.23,0,-.18,0,0,.09,-.09,.30,-.22,.34][row];
      for(let i=0;i<count;i++){
        const angle=offset+tau*(i+.17*(random()-.5))/count;
        const len=radius*(.9+.16*random());
        const pitch=(random()-.50)*11;
        const phase=4*random()+.9*row,age=.72+.35*random();
        const down=3+mature*18;
        const start=V(0,y+pitch,0);
        const middle=polar(angle+.13*(random()-.5),len*.63,y+pitch-down*1.19-8);
        const end=polar(angle,len,y+pitch-down+5*random());
        const primary=shoot(start,middle,end,1.16+1.07*mature,phase,t=>t*t,age,random()<.49);
        const n=4+Math.round(len*.153);
        for(let j=0;j<n;j++){
          const at=.15+.77*(j+random()*.54)/n;
          const side=j%2 ? 1 : -1;
          const origin=primary.curve.getPoint(at);
          const size=(.63+.39*random())*(8+len*.27)*(1-.51*at*at);
          const upwards= j%4===2 ? 1 : 0;
          const heading=angle+side*(.58+random()*.67-.37*at);
          const rise=size*(.15+random()*.28+upwards*.28);
          const tip=polar(heading,size,rise).add(origin);
          const mid=polar(heading+side*.17,size*.57,rise*.18-2).add(origin);
          const flex=t=>at*at+t*(.33-.25*at);
          shoot(origin,mid,tip,.69,phase+.53*side,flex,age*(.84+.31*random()),at>.49&&random()<.22);
          if(j%3===0 && size>12){
            const base=origin.clone().lerp(tip,.36);
            const sideTip=polar(heading+side*.80,size*.46,rise*.64+2).add(base);
            shoot(base,base.clone().lerp(sideTip,.46),sideTip,.44,phase+side,
              t=>flex(.37)+.27*t,age);
          }
        }
        if(Math.floor((i+1)*hang/count)>Math.floor(i*hang/count)){
          const r=4.35+mature*2.3+random()*2.43;
          const anchor=end.clone().add(polar(angle,2.7,0));
          const color=[0,1,0,2,1,2,0][ornaments.length%7];
          ornaments.push({point:anchor,phase,flex:1,r,color,
            length:r+6+random()*7,w:0,speed:0});
        }
      }
    }

    // A small height field bakes canopy shadow onto each spray. Compute once
    // at load instead of rendering a shadow map for thousands of moving tips.
    const H=112, canopy=new Float32Array(H*H).fill(-240);
    const grid=q=>Math.max(2,Math.min(H-3,Math.round(q*.44)+H/2));
    for(const {curve,length} of sprouts){
      const n=Math.ceil(length/4);
      for(let i=0;i<=n;i++){
        const p=curve.getPoint(i/n),idx=grid(p.x)+H*grid(p.z);
        for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
          const j=idx+dx+H*dz;
          canopy[j]=max(canopy[j],p.y+6-.74*(dx*dx+dz*dz));
        }
      }
    }
    // Use indexed cylinders for wood, tapered two-sided triangles for each
    // individual needle. Draw all foliage and fine twigs as one static mesh.
    const pos=[],norm=[],uv=[],tone=[],indices=[];
    const center=V(),dir=V(),normal=V(),side=V(),outward=V(),radial=V(),across=V();
    function vertex(p,n,flex,phase,exposure,pigment,glow){
      pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
      uv.push(flex,phase);tone.push(exposure,pigment,glow);
    }
    for(const {curve,length,stem,phase,elasticity,age} of sprouts){
      const axisCount=stem>1?7:3,segments=stem>1?7:2;
      const split=pos.length/3;
      const young=9.2+4.8*random();
      const proximity=lamps.filter(q=>curve.v2.distanceToSquared(q.point)<(length+15)**2);
      for(let i=0;i<=segments;i++){
        const t=i/segments;
        curve.getPoint(t,center);dir.subVectors(curve.v2,curve.v0).normalize();
        side.crossVectors(dir,abs(dir.y)>.98?V(1):axis).normalize();
        normal.crossVectors(side,dir).normalize();
        for(let j=0;j<axisCount;j++){
          const theta=tau*j/axisCount;
          radial.copy(side).multiplyScalar(cos(theta)).addScaledVector(normal,sin(theta));
          outward.copy(center).addScaledVector(radial,stem*(1-.82*t));
          vertex(outward,radial,elasticity(t),phase,-(.33+.25*t),.5,0);
          if(!i)continue;
          const ix=split+i*axisCount+j,iy=split+i*axisCount+(j+1)%axisCount;
          indices.push(ix,iy,ix-axisCount,iy,iy-axisCount,ix-axisCount);
        }
      }
      const samples=Math.ceil(length*(stem>1?1.22:2.01));
      const newGrowth=random();
      const lightAt=p=>{
        let v=0;
        for(const lamp of proximity){
          const d=p.distanceToSquared(lamp.point);
          if(d<225)v+=.92*(1-d/225)**3;
        }
        return min(1,v);
      };
      for(let k=0;k<samples;k++){
        const t=(k+random())/samples;
        curve.getPoint(t,center);
        dir.subVectors(curve.v1,curve.v0).lerp(outward.subVectors(curve.v2,curve.v1),t).normalize();
        side.crossVectors(dir,abs(dir.y)>.98?V(1):axis).normalize();
        normal.crossVectors(side,dir).normalize();
        const theta=2.39996*k+phase+.51*random();
        radial.copy(side).multiplyScalar(cos(theta)).addScaledVector(normal,sin(theta));
        center.addScaledVector(radial,stem*(1-.82*t));
        const aim=.42+.41*random()+.49*t*t;
        outward.copy(radial).addScaledVector(dir,aim).addScaledVector(axis,.24+.36*random()).normalize();
        across.crossVectors(outward,dir).normalize();
        const reach=young*(.68+.45*random())*(1-.32*t**6);
        const w=(.65+.38*random())*(1-.20*t);
        // Bend leaf normals toward the sky so the thin blades transmit light.
        normal.copy(radial).addScaledVector(axis,.65).addScaledVector(dir,.23).normalize();
        const height=canopy[grid(center.x)+H*grid(center.z)];
        const gap=max(0,height-center.y);
        const sun=1/(1+gap*.038);
        const exposure=min(1,age*(.08+.62*sun+.26*t+.11*random()));
        const pigment=.08+.27*newGrowth+.17*random();
        const warm=lightAt(center),flex=elasticity(t);
        const start=pos.length/3;
        side.copy(center).addScaledVector(across,w);
        vertex(side,normal,flex,phase,exposure*.73,pigment*.37,warm);
        side.addScaledVector(across,-w*2);
        vertex(side,normal,flex,phase,exposure*.73,pigment*.37,warm);
        side.copy(center).addScaledVector(outward,reach);
        vertex(side,normal,flex+.067,phase,min(1,exposure+.16),pigment+.3,lightAt(side));
        indices.push(start,start+1,start+2);
      }
    }
    const crown=new T.BufferGeometry();
    for(const [attr,data,stride] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['data',tone,3]]){
      crown.setAttribute(attr,new T.Float32BufferAttribute(data,stride));
    }
    crown.setIndex(indices);
    mesh(tree,crown,foliage,'Spruce shoots').frustumCulled=false;
    const bulbs=points(tree,lamps.map(q=>spark(q.point,q.size)),mats.lights,'Warm rice lights');
    const twinkles=points(tree,lamps.filter((q,i)=>i%8===1).map(q=>spark(q.point,18)),mats.glints,'Glints');
    const finial=group(tree,'Star');
    mesh(finial,new T.CylinderGeometry(2,2.5,13,13),mats.gold,'Gilt pin').position.y=-16;
    mesh(finial,starGeometry(),mats.gold,'Gilt star');
    points(finial,[spark(V(-12,8,6),18),spark(V(8,-10,7),11)],mats.glints,'Star shine');
    const sphere=new T.SphereGeometry(1,20,14);
    const sets=[mats.gold,mats.red,mats.pearl].map((mat,i)=>
      instances(tree,sphere,mat,ornaments.filter(o=>o.color===i).length,'Glass baubles'));
    const wires=instances(tree,new T.CylinderGeometry(.33,.33,1,5),mats.gold,ornaments.length,'Fine gold wire');
    const caps=instances(tree,new T.CylinderGeometry(.22,.27,.29,13),mats.gold,ornaments.length,'Gold caps');
    for(const m of [wires,caps,...sets])m.instanceMatrix.setUsage(T.DynamicDrawUsage);

    const v=V(),shaft=V(),head={point:V(0,99,0),phase:2,flex:.15};
    let prevTime=-1,previousBend=0;
    function update(bend,sway,time,kick,angle){
      motion.value.set(bend,sway,kick);
      function deformed({point:p,phase,flex}){
        const w=flex*(.53*sin(1.5*time+phase)+kick*4.3*sin(11*time+phase));
        v.copy(p);
        v.x+=weight(p.y)*bend+flex*.44*sway+w*.57;
        v.y+=w-flex*sway*p.x*.009;
        v.z+=flex*kick*3.4*cos(8*time+phase);
        return v;
      }
      finial.position.copy(deformed(head));
      finial.rotation.set(.05,.15,.043-.005*bend+.014*sway);
      const lightPos=bulbs.geometry.attributes.position,shinePos=twinkles.geometry.attributes.position;
      let z=0;
      for(let i=0;i<lamps.length;i++){
        deformed(lamps[i]);lightPos.setXYZ(i,v.x,v.y,v.z);
        if(i%8===1)shinePos.setXYZ(z++,v.x,v.y,v.z);
      }
      lightPos.needsUpdate=shinePos.needsUpdate=true;
      const jump=prevTime<0||time<prevTime||time-prevTime>.25;
      const dt=jump?0:min(.055,time-prevTime);
      const drift=dt>0?(bend-previousBend)/dt:0;
      prevTime=time;previousBend=bend;
      const counts=[0,0,0];
      for(let i=0;i<ornaments.length;i++){
        const o=ornaments[i],{r,phase,length,color}=o;
        deformed(o);
        const k=1650/length;
        const equilibrium=.66*sin(angle)-.0021*drift+.042*sway+.18*kick*sin(9*time+phase);
        if(jump){o.w=equilibrium;o.speed=0}
        o.speed+=dt*((equilibrium-o.w)*k-4.8*o.speed);
        o.w=max(-1.1,min(1.1,o.w+o.speed*dt));
        shaft.set(sin(o.w),-cos(o.w),.17*kick*cos(8*time+phase)).normalize();
        pose.quaternion.setFromUnitVectors(axis,shaft);
        pose.position.copy(v).addScaledVector(shaft,(length-r)*.5);
        pose.scale.set(1,length-r,1);pose.updateMatrix();wires.setMatrixAt(i,pose.matrix);
        pose.position.copy(v).addScaledVector(shaft,length-r);
        pose.scale.setScalar(r);pose.updateMatrix();caps.setMatrixAt(i,pose.matrix);
        pose.position.copy(v).addScaledVector(shaft,length);
        pose.updateMatrix();sets[color].setMatrixAt(counts[color]++,pose.matrix);
      }
      for(const m of [wires,caps,...sets])m.instanceMatrix.needsUpdate=true;
    }
    return update;
  }

  const living=group(parent,'Norway spruce'),animate=buildEvergreen(living);
  let glass,animateGlass;
  return function update(bend=0,sway=0,time=0,kick=0,jelly=false,angle=0){
    if(jelly&&!glass){
      glass=group(parent,'Glass fir');
      animateGlass=buildGlass(glass);
    }
    if(glass)glass.visible=jelly;
    living.visible=!jelly;
    if(jelly)animateGlass(bend,sway,time,kick);
    else animate(bend,sway,time,kick,angle);
  };

  // Optional blown-glass model. Delay building it until selected.
  function buildGlass(parent){
    const profiles=[
      // Radius and height, normalized to the outer lip and apex.
      [[0,1],[.086,.981],[.175,.902],[.287,.721],[.465,.524],
       [.662,.365],[.849,.222],[.969,.113],[1,.012],[.96,-.070],
       [.848,-.119],[.674,-.117],[.355,-.071],[0,-.046]],
      [[0,1],[.188,.953],[.319,.787],[.444,.628],[.58,.484],
       [.732,.334],[.882,.202],[.976,.101],[1,.014],[.972,-.056],
       [.892,-.103],[.712,-.101],[.4,-.068],[0,-.05]]
    ].map(list=>new T.CatmullRomCurve3(list.map(([r,h])=>V(r,h))));
    const tiers=[
      // apex, lip, radius, flutes, phase, first anchor, bauble finishes & sizes
      [87,-2,49,7,-.14,-.68,[1,0,2,1],[6.1,5.6,6.2,6.0]],
      [41,-61,71,9,.16,-1.45,[0,2,0,1,0,1],[6.5,6.3,7.4,6.4,6.8,7]],
      [-10,-118,88,10,-.21,-1.11,[1,0,1,2,0,1,2],[7,7.9,8.1,6.1,7.3,7.5,6.6]],
      [-66,-178,102,11,.09,-1.30,[0,1,2,0,1,2,0,1,0],[7.7,8.4,6.8,8.6,7.6,7.5,7.8,8.1,7.6]]
    ];
    function skin(i,angle,t,pad=0) {
      const [top,base,radius,n,phase]=tiers[i],height=top-base;
      const section=profiles[i?1:0].getPoint(t/13);
      const r=section.x,h=section.y;
      const f=n*(angle-phase+.39*h+.054*sin(3*angle+2*i)+.023*cos(5*angle+i));
      const ridge=cos(f)-.194*cos(2*f);
      const curl=.66*sin(3*angle+.2+1.1*i)+.34*cos(4*angle+1.7*i);
      const rad=radius*r*(1+(.035+.032*r)*ridge+.022*curl);
      const drape=smooth((r-.17)*1.21)*(.083*ridge+.037*curl+.015*sin(angle+i*3));
      const v=polar(angle,rad+pad,height*(h-drape));
      v.x+=h*1.8*cos(2*i+.7);
      v.z+=h*1.25*sin(2*i+.4);
      return v;
    }
    const root=group(parent,'Bottled fir');
    function lathe(p,profile,material,name) {
      return mesh(p,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),material,name);
    }
    const pedestal=group(root,'Trunk');
    pedestal.position.y=-214;
    lathe(pedestal,[[0,0],[14,0],[15,1.1],[15.4,3],[15,5.5],[13.4,7],[12,37],[11,45],[0,45]],mats.gold,'Gilded wood');
    lathe(pedestal,[[14.8,4.5],[15.65,4.9],[15.54,6],[14.82,6.2]],mats.pearl,'Enamel ring');
    const tiers3d=[],hangers=[];
    const bead=new T.SphereGeometry(1,8,6);
    const ball=new T.SphereGeometry(1,28,20);
    const stem=new T.CylinderGeometry(1,1,1,9);
    const stud=new T.CylinderGeometry(.25,.31,.275,16);
    const up=V(0,1,0);
    const tmp=new T.Object3D();
    for(let i=0;i<tiers.length;i++){
      const [top,lip,rad,lobes,,start,colors,sizes]=tiers[i],n=colors.length;
      const frame=group(root,'Bell '+(i+1));
      frame.matrixAutoUpdate=false;
      const body=shell(lobes*18,65,(a,t)=>{
        const v=skin(i,a,t*13);
        return [v,t,hypot(v.x,v.z)/rad];
      });
      mesh(frame,body,mats.jelly[i],'Blown glass');
      mesh(frame,body,mats.inner,'Refraction interior').layers.set(1);
      const pegs=[],beads=[],wire=[],bulbs=[],glints=[],bubbles=[],inner=[];
      const step=tau/n;
      function pointOnSwag(a) {
        const sag=abs(sin(.5*(a-start)*n))**1.32;
        // Solve height on the fluted profile. Keep a small amount of the
        // irregularity so the individual gold swags don't look machined.
        const height=(top-lip)*((i?.314:.330)-.168*sag-.027*sin(3*a+i));
        let l=3.94,h=7.62;
        for(let q=0;q<10;q++){
          const t=.5*(l+h);
          if(skin(i,a,t).y>height)l=t;else h=t;
        }
        const t=mix(5.16+1.21*sag,(l+h)*.5,.81);
        return t;
      }
      const per=32;
      for(let j=0;j<n*per;j++) {
        const a=start+step*j/per,t=pointOnSwag(a);
        const q=skin(i,a,t,1.32);
        wire.push(q);
        if(j%2===0)beads.push([q,j%4===0?1.04:.72]);
        if(j%per===0)pegs.push({a,t,q});
        if(j%16===8 || j%per===16)bulbs.push(spark(skin(i,a,t,3.1),18+random()*9));
        if(j%per===14 && random()>.34)glints.push(spark(skin(i,a,t,4.2),12+random()*6));
      }
      mesh(frame,new T.TubeGeometry(new T.CatmullRomCurve3(wire,true),wire.length*2,.49,5,true),mats.gold,'Gold filigree');
      const chain=instances(frame,bead,mats.gold,beads.length,'Micro beads');
      beads.forEach(([p,r],j)=>{
        tmp.position.copy(p);tmp.quaternion.identity();tmp.scale.setScalar(r);tmp.updateMatrix();
        chain.setMatrixAt(j,tmp.matrix);
      });
      const balls=[mats.gold,mats.red,mats.pearl].map((mat,j)=>{
        const count=colors.filter(c=>c===j).length;
        const m=instances(frame,ball,mat,count,'Baubles');
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);return m;
      });
      const caps=instances(frame,stud,mats.gold,n,'Ornament caps');
      const strings=instances(frame,stem,mats.gold,n,'Gold threads');
      for(const m of [caps,strings])m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      const counts=[0,0,0];
      pegs.forEach(({a,t,q},j)=>{
        const r=sizes[j],end=min(8.34,t+1.59+.5*random());
        const attachment=skin(i,a,end,r*.97);
        attachment.y=min(q.y-4,attachment.y+r*.36);
        // Keep a small clearance to the curved glass as the hanging sphere
        // swings tangentially. Project the swept capsule against the skinned
        // vertices once, then move the anchor radially by the required margin.
        const cs=cos(a),sn=sin(a),pos=body.attributes.position;
        let lift=0;
        for(let k=0;k<pos.count;k++){
          const x=pos.getX(k)-attachment.x,z=pos.getZ(k)-attachment.z;
          const y=pos.getY(k)-attachment.y+r*1.139;
          const tangential=max(0,abs(x*cs-z*sn)-.69*r);
          const reach=(r+.32)**2-y*y-tangential*tangential;
          if(reach>0)lift=max(lift,x*sn+z*cs+Math.sqrt(reach));
        }
        attachment.x+=lift*sn;attachment.z+=lift*cs;
        const v=attachment.sub(q);
        const color=colors[j];
        hangers.push({a,q,r,v,j,caps,strings,baubles:balls[color],index:counts[color]++,phase:random()*tau});
      });
      // Air pearls sit on the outside of the skin; smaller inclusions in the
      // inner render pass shift across each other when the view changes.
      for(let j=0;j<n*3;j++){
        const a=start+step*(j+.42+random()*.25)/3;
        const t=j%2 ? 3.96+.71*random() : 7.87+.76*random();
        bulbs.push(spark(skin(i,a,t,1.65),10+random()*11));
      }
      for(let j=0;j<n*23;j++){
        const a=random()*tau,t=2.52+6.11*random();
        bubbles.push(spark(skin(i,a,t,.41),.49+2.1*random()**4));
        const p=skin(i,a,t,-3);
        p.x*=.81;p.z*=.81;
        inner.push(spark(p,1.17+2.31*random()**2));
      }
      points(frame,bulbs,mats.lights,'Fairy lights');
      points(frame,bubbles,mats.bubbles,'Dew');
      points(frame,inner,mats.bubbles,'Entrained air',1);
      points(frame,glints,mats.glints,'Twinkles');
      tiers3d.push({frame,top,lip,rad,balls,caps,strings});
    }
    const crown=tiers3d[0].frame;
    const tip=skin(0,0,0);
    const finial=group(crown,'Topper');
    finial.position.copy(tip);
    lathe(finial,[[0,-5],[3.4,-5],[3.3,1.3],[2.6,2.5],[2.6,9],[0,9]],mats.gold,'Star pin');
    const star=mesh(finial,starGeometry(),mats.gold,'Cushion star');
    star.position.y=15;
    points(star,[spark(V(-12,7.7,4.8),16),spark(V(10,-11,4.8),8),spark(V(11.6,7,-5),14)],mats.glints,'Star sparks');
    const end=V(),offset=V();
    function update(bend=0,sway=0,time=0,kick=0){
      pedestal.rotation.z=-.0006*bend;
      for(let i=0;i<tiers3d.length;i++){
        const {frame,top,lip,rad}=tiers3d[i];
        const shift=bend*weight(lip);
        const slope=(bend*weight(top)-shift)/(top-lip);
        const ripple=sin(13*time-.75*i)*kick;
        const strain=.045*ripple+.002*sway;
        const width=1/Math.sqrt(1+strain);
        const roll=(sway*.80+2.4*ripple)/rad-.35*slope;
        frame.matrix.set(width,slope,0,shift,roll,1+strain,0,lip+1.7*ripple,0,0,width,0,0,0,0,1);
        frame.matrixWorldNeedsUpdate=true;
      }
      star.rotation.set(.04,.173+.042*sin(.57*time),.064-.0034*bend+.015*sway);
      for(const {a,q,r,v,j,caps,strings,baubles,index,phase} of hangers) {
        // Swing about the attachment, keeping string endpoints and cap together.
        const wave=.045*sin(1.84*time+phase)+.46*kick*sin(9*time+phase)+.009*sway-.0028*bend;
        offset.copy(v);
        offset.x+=cos(a)*wave*r;offset.z-=sin(a)*wave*r;
        end.copy(q).add(offset);
        tmp.position.copy(q).lerp(end,.5);
        tmp.scale.set(.45,offset.length(),.45);tmp.quaternion.setFromUnitVectors(up,offset.normalize());
        tmp.updateMatrix();strings.setMatrixAt(j,tmp.matrix);
        tmp.position.copy(end);tmp.position.y-=r*.089;
        tmp.quaternion.identity();tmp.scale.setScalar(r);tmp.updateMatrix();caps.setMatrixAt(j,tmp.matrix);
        tmp.position.y-=r*1.05;tmp.updateMatrix();baubles.setMatrixAt(index,tmp.matrix);
      }
      for(const {balls,caps,strings} of tiers3d) {
        for(const m of balls)m.instanceMatrix.needsUpdate=true;
        caps.instanceMatrix.needsUpdate=true;strings.instanceMatrix.needsUpdate=true;
      }
    }
    update();
    return update;
  }
}
