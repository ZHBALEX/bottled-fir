// All dimensions are in vessel coordinates, with +Y toward the stopper.
// Every layer has a closed surface, a back-face refraction pass and a separate
// transform. The same parametric surface places the wire, lights and bubbles.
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
