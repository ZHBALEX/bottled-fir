/* Procedural miniature world: rock coastline, beacon, harbor and suspended garden city. */
(function(g){'use strict';
g.createVoyageWorld=function(T,scene){
 const world=new T.Group(), coast=new T.Group(), city=new T.Group(), weather=new T.Group();scene.add(world,weather);world.add(coast,city);
 let seed=2027;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const M=(c,r=.87,m=.05)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const rock=M(0x344047),rock2=M(0x536067),concrete=M(0x758080),metal=M(0x3e4c52,.51,.48),ivory=M(0xb0b0a3),red=M(0x85564a),yellow=M(0x9b864f),green=M(0x3f5850),green2=M(0x5a7257);
 const steelMat=M(0x788386,.40,.65);
 const glow=new T.MeshStandardMaterial({color:0xf6c982,emissive:0xf9aa56,emissiveIntensity:1.6});
 function mesh(p,geo,m,x,y,z){const o=new T.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o}
 function box(p,m,x,y,z,a,b,c){return mesh(p,new T.BoxGeometry(a,b,c),m,x,y,z)}
 function cyl(p,m,x,y,z,r1,r2,h,n=12){return mesh(p,new T.CylinderGeometry(r1,r2,h,n),m,x,y,z)}
 const dummy=new T.Object3D(),batches=[];
 function batch(p,geo,mat,items){if(!items.length)return;const o=new T.InstancedMesh(geo,mat,items.length);items.forEach((a,i)=>{dummy.position.set(a[0],a[1],a[2]);dummy.scale.set(a[3],a[4],a[5]);dummy.rotation.set(a[6]||0,a[7]||0,a[8]||0);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();p.add(o);batches.push(o);return o;}
 // Two island silhouettes, with denser rock formations near the lighthouse.
 const rocks=[],small=[];
 const islands=[[-43,-60,24],[15,-110,31],[108,-108,25]];
 const terrainM=new T.MeshStandardMaterial({color:0x9ca3a2,roughness:.95,vertexColors:true,metalness:.04});
 function groundNoise(x,z){return Math.sin(x*.24+Math.sin(z*.17)*2.4)*.48+Math.cos(z*.43-x*.19)*.28+Math.sin(z*1.01+x*.77)*.13+Math.cos(x*2.1+z*1.6)*.06;}
 for(const [cx,cz,r] of islands){const geo=new T.PlaneGeometry(r*2.65,r*1.8,70,52).rotateX(-Math.PI/2);const a=geo.attributes.position,colors=new Float32Array(a.count*3);for(let j=0;j<a.count;j++){let x=a.getX(j),z=a.getZ(j),d=Math.hypot(x/r,z/(r*.67)),n=groundNoise(x+cx,z+cz),mask=Math.max(0,1-d),y=-2.6+11.8*Math.pow(mask,.94)+n*(1.7+3*mask);a.setY(j,y);let shade=Math.max(.32,Math.min(.87,.49+.16*n+.02*y));let moss=Math.max(0,Math.min(1,(y-3)/5))*(.5+.5*Math.sin(x*.17+z*.21));colors[j*3]=shade*(.89+.06*moss);colors[j*3+1]=shade*(.94+.06*moss);colors[j*3+2]=shade*(1.0-.17*moss);}geo.setAttribute('color',new T.BufferAttribute(colors,3));geo.computeVertexNormals();mesh(coast,geo,terrainM,cx,0,cz);}
 for(const [cx,cz,r] of islands){
   for(let i=0;i<18;i++){let angle=rand()*Math.PI*2,d=Math.sqrt(rand())*r,sz=2.5+rand()*7.5;let x=cx+Math.cos(angle)*d,z=cz+Math.sin(angle)*d*.62,h=1.5+Math.max(0,1-d/r)*9+rand()*3;rocks.push([x,-1+h*.24,z,sz,h,sz*.7,rand()*.5,rand()*6,rand()*.4]);}
   for(let i=0;i<55;i++){let angle=rand()*6.283,d=r*(.75+rand()*.45),x=cx+Math.cos(angle)*d,z=cz+Math.sin(angle)*d*.65;small.push([x,-.45,z,1+rand()*3,.8+rand()*2,1+rand()*2,rand(),rand()*6,rand()]);}
 }
 batch(coast,new T.IcosahedronGeometry(1,1),rock,rocks);batch(coast,new T.IcosahedronGeometry(1,0),rock2,small);
 // Beacon is on the left headland, with real illuminated lantern.
 const tower=new T.Group();tower.position.set(-42,8,-58);coast.add(tower);
 cyl(tower,rock2,0,-.5,0,2.7,3.4,2.5);cyl(tower,ivory,0,4.1,0,.84,1.42,8.6,20);cyl(tower,red,0,5.6,0,.99,1.06,1.5,20);
 cyl(tower,metal,0,8.25,0,1.55,1.55,.28,24);cyl(tower,glow,0,9.1,0,.92,.92,1.45,20);cyl(tower,red,0,10.2,0,.08,1.55,1.15,24);
 for(let i=0;i<8;i++){let a=i*Math.PI/4;cyl(tower,metal,.96*Math.cos(a),9.1,.96*Math.sin(a),.045,.045,1.5,6);}
 const beamRoot=new T.Group();beamRoot.position.set(0,9.1,0);tower.add(beamRoot);
 const beamG=new T.CylinderGeometry(9.5,.1,105,32,1,true).rotateZ(-Math.PI/2).translate(52.5,0,0);
 const beamM=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{strength:{value:.7}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform float strength;void main(){float a=sin(v.x*3.14159);gl_FragColor=vec4(1.,.84,.53,strength*.032*max(0.,a)*(1.-v.y*.65));}'});
 mesh(beamRoot,beamG,beamM,0,0,0);
 // Harbor deck and silhouette cranes below the city.
 const buildings=[],windows=[],trees=[],trunks=[],rails=[],frames=[],panels=[],catwalks=[],lattice=[];
 for(let k=0;k<4;k++){let cx=60+k*16,cz=-80-k*7;box(coast,concrete,cx,.35,cz,15,1.6,11);box(coast,metal,cx,-1,cz,13,.8,10);for(let j=0;j<5;j++){let x=cx-5+j*2.7,h=2+rand()*5;buildings.push([x,h*.5+1,cz,2.3,h,3.5]);for(let v=0;v<Math.floor(h);v++)for(let u=0;u<2;u++)if(rand()>.3)windows.push([x-.55+u*1.1,1.6+v,cz+1.78,.58,.36,.055]);}
   box(coast,yellow,cx-4,5.6,cz-3,.32,10,.38);box(coast,yellow,cx,10.5,cz-3,8,.35,.5);box(coast,metal,cx+3.2,8.7,cz-3,.065,3.5,.065);
 }
 // Suspended garden platforms: broad terraces, pylons, clustered buildings,
 // scattered greenery, small bridges and aerial docking spires.
 for(const [cx,cy,cz,r] of [[50,42,-95,10],[77,54,-106,14],[105,39,-112,10]]){
   cyl(city,concrete,cx,cy-.5,cz,r*.94,r,1.8,32);cyl(city,metal,cx,cy-2,cz,r*.72,r*.92,1.8,24);cyl(city,metal,cx,cy-5.5,cz,1.4,3.2,6.0,12);
   // Tall support shafts and stepped structural collars from the original skyline.
   cyl(city,concrete,cx,cy*.42,cz,1.65,2.55,cy*.86,12);cyl(city,metal,cx,cy*.60,cz,2.5,2.5,.75,20);
   for(let level=1;level<=3;level++){const yy=cy-level*7.4;if(yy<6)continue;const radius=r*(.35+.08*(3-level));cyl(city,metal,cx,yy,cz,radius*.92,radius,1.0,20);cyl(city,concrete,cx,yy+.65,cz,radius,radius,.46,24);for(let j=0;j<6;j++){const a=j*Math.PI/3;frames.push([cx+Math.cos(a)*radius*.83,yy+1.25,cz+Math.sin(a)*radius*.83,.14,1.35,.14]);}}
   for(let j=0;j<4;j++){const a=j*Math.PI/2;let px=cx+Math.cos(a)*2.4,pz=cz+Math.sin(a)*2.4;frames.push([px,cy*.47,pz,.36,cy*.89,.36]);for(let k=0;k<5;k++){let yy=4+k*(cy-8)/5;const o=[px,yy,pz,.22,Math.min(5.1,cy*.1),.22,0,0,.48];lattice.push(o);}}
   cyl(city,green,cx,cy+.48,cz,r*.88,r*.88,.35,32);
   for(let i=0;i<8;i++){let a=i*Math.PI/4,px=cx+Math.cos(a)*r*.77,pz=cz+Math.sin(a)*r*.77;cyl(city,ivory,px,cy+1.0,pz,.13,.13,1.15,6);}
   for(let j=0;j<18;j++){let a=rand()*6.283,d=Math.sqrt(rand())*r*.69,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,h=2.0+rand()*10.5,w=1.1+rand()*2;buildings.push([x,cy+.65+h/2,z,w,h,w*.95]);for(let v=0;v<Math.floor(h/1.15);v++){let y=cy+1.1+v*1.15;for(let u=0;u<3;u++)if(rand()>.22)windows.push([x+(u-1)*w*.26,y,z+w*.475+.04,w*.19,.48,.08]);if(v%3===0)panels.push([x,y+.45,z,w*1.12,.12,w*1.04]);}panels.push([x,cy+.72+h,z,w*1.08,.17,w*1.08]);if(j%3===0){panels.push([x,cy+.9+h,z,.42,.38,.7]);frames.push([x,cy+1.8+h,z,.065,1.6,.065]);}}
   for(let j=0;j<28;j++){let a=rand()*6.283,d=r*(.35+rand()*.48),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,sz=.45+rand()*.85;trunks.push([x,cy+1.2,z,.15,1.6,.15]);trees.push([x,cy+2.1,z,sz,sz*1.35,sz]);}
   cyl(city,metal,cx,cy+6,cz,.8,1.2,12,12);cyl(city,ivory,cx,cy+12.6,cz,.3,.65,1.5,10);
   cyl(city,yellow,cx,cy+12.4,cz,2.3,2.3,.28,24);
 }
 batch(coast,new T.BoxGeometry(1,1,1),ivory,buildings.filter(a=>a[1]<30));
 batch(coast,new T.BoxGeometry(1,1,1),glow,windows.filter(a=>a[1]<30));
 batch(city,new T.BoxGeometry(1,1,1),ivory,buildings.filter(a=>a[1]>=30));
 batch(city,new T.BoxGeometry(1,1,1),glow,windows.filter(a=>a[1]>=30));
 batch(city,new T.BoxGeometry(1,1,1),metal,trunks);
 batch(city,new T.BoxGeometry(1,1,1),metal,frames);batch(city,new T.BoxGeometry(1,1,1),concrete,panels);batch(city,new T.BoxGeometry(1,1,1),metal,lattice);
 batch(city,new T.IcosahedronGeometry(1,1),green,trees.filter((_,i)=>i%3!==0));
 batch(city,new T.IcosahedronGeometry(1,1),green2,trees.filter((_,i)=>i%3===0));
 function bridge(a,b){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),len=d.length();const g=new T.Group();g.position.copy(A).add(B).multiplyScalar(.5);g.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.normalize());city.add(g);box(g,metal,0,0,0,1.8,.65,len);for(let j=0;j<=Math.ceil(len/1.8);j++){const z=-len*.5+len*j/Math.ceil(len/1.8);for(const x of [-.85,.85])box(g,steelMat,x,.74,z,.08,1.2,.08);}for(const x of [-.85,.85])box(g,metal,x,1.25,0,.08,.08,len);}
 bridge([60,42,-95],[66,54,-106]);bridge([88,54,-106],[96,39,-112]);
 // Civilian workboats provide readable size cues and dockside detail.
 const boats=[];for(let i=0;i<3;i++){const boat=new T.Group();coast.add(boat);const shape=new T.Shape();shape.moveTo(-2.2,-.66);shape.lineTo(1.6,-.66);shape.quadraticCurveTo(2.7,0,1.6,.66);shape.lineTo(-2.2,.66);shape.closePath();const hull=mesh(boat,new T.ExtrudeGeometry(shape,{depth:.5,bevelEnabled:true,bevelSize:.08,bevelThickness:.08,bevelSegments:1}),i===0?red:metal,0,-.28,0);hull.rotation.x=-Math.PI/2;box(boat,ivory,-.55,.37,0,1.5,.58,1.05);box(boat,metal,-.15,.52,0,.22,.26,1.10);box(boat,glow,.10,.49,.53,.48,.24,.03);box(boat,ivory,-.55,.72,0,1.75,.13,1.2);cyl(boat,steelMat,-.55,1.26,0,.025,.045,1.0,8);cyl(boat,metal,-1.4,.65,0,.13,.17,.8,10);boats.push(boat);}
 const airships=[];
 for(let i=0;i<3;i++){const a=new T.Group();city.add(a);let balloon=mesh(a,new T.SphereGeometry(1,24,12),yellow,0,0,0);balloon.scale.set(5.6,1.65,1.65);box(a,metal,0,-2.0,0,3.3,.75,1.15);box(a,ivory,-1,-1.3,0,.18,1.4,.18);box(a,ivory,1,-1.3,0,.18,1.4,.18);airships.push(a);}
 // Rain is a single line batch, generated around the camera from clock.
 const count=1100,arr=new Float32Array(count*6),seeds=Array.from({length:count},()=>[rand(),rand(),rand(),rand()]);const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(arr,3));const rm=new T.LineBasicMaterial({color:0xa9c5d8,transparent:true,opacity:0,depthWrite:false});const rain=new T.LineSegments(rg,rm);rain.frustumCulled=false;weather.add(rain);
 const lightningG=new T.BufferGeometry(),bolt=[];let x=-54,y=62,z=-98;for(let i=0;i<12;i++){let xx=x+(rand()-.5)*8,yy=y-4.3;bolt.push(x,y,z,xx,yy,z);x=xx;y=yy;}lightningG.setAttribute('position',new T.Float32BufferAttribute(bolt,3));const lm=new T.LineBasicMaterial({color:0xd3eaff,transparent:true,opacity:0,depthWrite:false});const lightning=new T.LineSegments(lightningG,lm);weather.add(lightning);
 // Merge static port and city surfaces by material, leaving animated workboats,
 // dirigibles, light beam and instanced facade details independent.
 world.updateMatrixWorld(true);
 const moving=new Set([...boats,...airships,beamRoot]);
 for(const root of [coast,city]){
   const inv=root.matrixWorld.clone().invert(),groups=new Map(),remove=[];
   function walk(o){
     if(moving.has(o))return;
     if(o.isMesh&&!o.isInstancedMesh&&!Array.isArray(o.material)&&o.material.isMeshStandardMaterial&&!o.material.transparent){
       const a=o.geometry.attributes.position,n=o.geometry.attributes.normal,c=o.geometry.attributes.color,ix=o.geometry.index,m=o.material;
       if(n){let g=groups.get(m);if(!g){g={p:[],n:[],c:[],ids:[]};groups.set(m,g);}
         const transform=inv.clone().multiply(o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(transform),p0=new T.Vector3(),n0=new T.Vector3(),base=g.p.length/3;
         for(let j=0;j<a.count;j++){p0.fromBufferAttribute(a,j).applyMatrix4(transform);n0.fromBufferAttribute(n,j).applyMatrix3(nm).normalize();g.p.push(p0.x,p0.y,p0.z);g.n.push(n0.x,n0.y,n0.z);if(c)g.c.push(c.getX(j),c.getY(j),c.getZ(j));else g.c.push(1,1,1);}
         for(let j=0;j<(ix?ix.count:a.count);j++)g.ids.push(base+(ix?ix.getX(j):j));remove.push(o);
       }
     }
     for(const child of o.children.slice())walk(child);
   }
   walk(root);
   for(const o of remove){o.removeFromParent();o.geometry.dispose();}
   for(const [m,g] of groups){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(g.n,3));if(m.vertexColors)geo.setAttribute('color',new T.Float32BufferAttribute(g.c,3));geo.setIndex(g.ids);geo.computeBoundingSphere();mesh(root,geo,m,0,0,0);}
 }
 function update(t,cam,sub,w){
   coast.visible=sub<.99;city.visible=sub<.99;beamRoot.rotation.y=t*.24;beamM.uniforms.strength.value=(1-w.dawn)*.9*(1-sub);glow.emissiveIntensity=1.8-.7*w.dawn;
   boats.forEach((b,i)=>{b.position.set(46+i*15+t*.18,.16*Math.sin(t*1.6+i),-66-i*9);b.rotation.set(0,-.18+i*.08,.035*Math.sin(t*1.2+i));});
   airships.forEach((a,i)=>{a.position.set(48+i*31+t*(.18+i*.06),46+i*7+Math.sin(t*.3+i),-78-i*19);a.rotation.y=.12*Math.sin(t*.11+i);});
   rain.visible=w.storm*(1-sub)>.015;rm.opacity=w.storm*(1-sub)*.32;
   if(rain.visible){for(let i=0;i<count;i++){const q=seeds[i],k=i*6,fx=((q[0]+t*.18)%1-.5)*58,fz=(q[1]-.5)*54,fy=((q[2]-t*.55+Math.ceil(t*.55))%1-.5)*34,px=cam.position.x+fx,py=cam.position.y+fy,pz=cam.position.z+fz;arr.set([px,py,pz,px-1.0-q[3]*.9,py-1.7-q[3]*1.5,pz+.28],k);}rg.attributes.position.needsUpdate=true;}
   lightning.visible=w.flash>.025&&sub<.5;lm.opacity=Math.min(1,w.flash);
 }
 return {world,weather,update,setMedium(sub){coast.visible=sub<.99;city.visible=sub<.99;},stats:{rocks:rocks.length+small.length,buildings:buildings.length,windows:windows.length,trees:trees.length}};
};
})(globalThis);