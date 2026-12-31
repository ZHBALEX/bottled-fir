/* Procedural miniature world: rock coastline, beacon, harbor and suspended garden city. */
(function(g){'use strict';
g.createVoyageWorld=function(T,scene){
 const world=new T.Group(), coast=new T.Group(), city=new T.Group(), weather=new T.Group();scene.add(world,weather);world.add(coast,city);
 let seed=2027;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const M=(c,r=.87,m=.05)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const rock=M(0x283b48),rock2=M(0x41535a),concrete=M(0x6d7a7b),metal=M(0x364956,.5,.25),ivory=M(0xc8c3ac),red=M(0x995247),yellow=M(0xc5a15c),green=M(0x456b50),green2=M(0x75905b);
 const glow=new T.MeshStandardMaterial({color:0xf6c982,emissive:0xf9aa56,emissiveIntensity:1.6});
 function mesh(p,geo,m,x,y,z){const o=new T.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o}
 function box(p,m,x,y,z,a,b,c){return mesh(p,new T.BoxGeometry(a,b,c),m,x,y,z)}
 function cyl(p,m,x,y,z,r1,r2,h,n=12){return mesh(p,new T.CylinderGeometry(r1,r2,h,n),m,x,y,z)}
 const dummy=new T.Object3D(),batches=[];
 function batch(p,geo,mat,items){if(!items.length)return;const o=new T.InstancedMesh(geo,mat,items.length);items.forEach((a,i)=>{dummy.position.set(a[0],a[1],a[2]);dummy.scale.set(a[3],a[4],a[5]);dummy.rotation.set(a[6]||0,a[7]||0,a[8]||0);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();p.add(o);batches.push(o);return o;}
 // Two island silhouettes, with denser rock formations near the lighthouse.
 const rocks=[],small=[];
 for(const [cx,cz,r] of [[-43,-60,24],[15,-110,31],[108,-108,25]]){
   for(let i=0;i<38;i++){let angle=rand()*Math.PI*2,d=Math.sqrt(rand())*r,sz=2.5+rand()*7.5;let x=cx+Math.cos(angle)*d,z=cz+Math.sin(angle)*d*.62,h=1.5+Math.max(0,1-d/r)*9+rand()*3;rocks.push([x,-1+h*.24,z,sz,h,sz*.7,rand()*.5,rand()*6,rand()*.4]);}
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
 const buildings=[],windows=[],trees=[],trunks=[],rails=[];
 for(let k=0;k<4;k++){let cx=60+k*16,cz=-80-k*7;box(coast,concrete,cx,.35,cz,15,1.6,11);box(coast,metal,cx,-1,cz,13,.8,10);for(let j=0;j<5;j++){let x=cx-5+j*2.7,h=2+rand()*5;buildings.push([x,h*.5+1,cz,2.3,h,3.5]);for(let v=0;v<Math.floor(h);v++)for(let u=0;u<2;u++)if(rand()>.3)windows.push([x-.55+u*1.1,1.6+v,cz+1.78,.58,.36,.055]);}
   box(coast,yellow,cx-4,5.6,cz-3,.32,10,.38);box(coast,yellow,cx,10.5,cz-3,8,.35,.5);box(coast,metal,cx+3.2,8.7,cz-3,.065,3.5,.065);
 }
 // Suspended garden platforms: broad terraces, pylons, clustered buildings,
 // scattered greenery, small bridges and aerial docking spires.
 for(const [cx,cy,cz,r] of [[50,42,-95,10],[77,54,-106,14],[105,39,-112,10]]){
   cyl(city,concrete,cx,cy-.5,cz,r*.94,r,1.8,32);cyl(city,metal,cx,cy-2,cz,r*.72,r*.92,1.8,24);cyl(city,metal,cx,cy-5.5,cz,1.4,3.2,6.0,12);
   cyl(city,green,cx,cy+.48,cz,r*.88,r*.88,.35,32);
   for(let i=0;i<8;i++){let a=i*Math.PI/4,px=cx+Math.cos(a)*r*.77,pz=cz+Math.sin(a)*r*.77;cyl(city,ivory,px,cy+1.0,pz,.13,.13,1.15,6);}
   for(let j=0;j<18;j++){let a=rand()*6.283,d=Math.sqrt(rand())*r*.69,x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,h=2.0+rand()*8.5,w=1.1+rand()*2;buildings.push([x,cy+.65+h/2,z,w,h,w*.95]);for(let v=0;v<Math.floor(h/1.15);v++)if(rand()>.18)windows.push([x,cy+1.1+v*1.15,z+w*.475+.04,w*.54,.42,.08]);}
   for(let j=0;j<28;j++){let a=rand()*6.283,d=r*(.35+rand()*.48),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d,sz=.45+rand()*.85;trunks.push([x,cy+1.2,z,.15,1.6,.15]);trees.push([x,cy+2.1,z,sz,sz*1.35,sz]);}
   cyl(city,metal,cx,cy+6,cz,.8,1.2,12,12);cyl(city,ivory,cx,cy+12.6,cz,.3,.65,1.5,10);
   cyl(city,yellow,cx,cy+12.4,cz,2.3,2.3,.28,24);
 }
 batch(coast,new T.BoxGeometry(1,1,1),ivory,buildings.filter(a=>a[1]<30));
 batch(coast,new T.BoxGeometry(1,1,1),glow,windows.filter(a=>a[1]<30));
 batch(city,new T.BoxGeometry(1,1,1),ivory,buildings.filter(a=>a[1]>=30));
 batch(city,new T.BoxGeometry(1,1,1),glow,windows.filter(a=>a[1]>=30));
 batch(city,new T.BoxGeometry(1,1,1),metal,trunks);
 batch(city,new T.IcosahedronGeometry(1,1),green,trees.filter((_,i)=>i%3!==0));
 batch(city,new T.IcosahedronGeometry(1,1),green2,trees.filter((_,i)=>i%3===0));
 function bridge(a,b){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),o=box(city,metal,0,0,0,1.8,.65,d.length());o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.normalize());}
 bridge([60,42,-95],[66,54,-106]);bridge([88,54,-106],[96,39,-112]);
 const airships=[];
 for(let i=0;i<3;i++){const a=new T.Group();city.add(a);let balloon=mesh(a,new T.SphereGeometry(1,24,12),yellow,0,0,0);balloon.scale.set(5.6,1.65,1.65);box(a,metal,0,-2.0,0,3.3,.75,1.15);box(a,ivory,-1,-1.3,0,.18,1.4,.18);box(a,ivory,1,-1.3,0,.18,1.4,.18);airships.push(a);}
 // Rain is a single line batch, generated around the camera from clock.
 const count=1100,arr=new Float32Array(count*6),seeds=Array.from({length:count},()=>[rand(),rand(),rand(),rand()]);const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(arr,3));const rm=new T.LineBasicMaterial({color:0xa9c5d8,transparent:true,opacity:0,depthWrite:false});const rain=new T.LineSegments(rg,rm);rain.frustumCulled=false;weather.add(rain);
 const lightningG=new T.BufferGeometry(),bolt=[];let x=-54,y=62,z=-98;for(let i=0;i<12;i++){let xx=x+(rand()-.5)*8,yy=y-4.3;bolt.push(x,y,z,xx,yy,z);x=xx;y=yy;}lightningG.setAttribute('position',new T.Float32BufferAttribute(bolt,3));const lm=new T.LineBasicMaterial({color:0xd3eaff,transparent:true,opacity:0,depthWrite:false});const lightning=new T.LineSegments(lightningG,lm);weather.add(lightning);
 function update(t,cam,sub,w){
   coast.visible=sub<.99;city.visible=sub<.99;beamRoot.rotation.y=t*.24;beamM.uniforms.strength.value=(1-w.dawn)*.9*(1-sub);glow.emissiveIntensity=1.8-.7*w.dawn;
   airships.forEach((a,i)=>{a.position.set(48+i*31+t*(.18+i*.06),46+i*7+Math.sin(t*.3+i),-78-i*19);a.rotation.y=.12*Math.sin(t*.11+i);});
   rain.visible=w.storm*(1-sub)>.015;rm.opacity=w.storm*(1-sub)*.32;
   if(rain.visible){for(let i=0;i<count;i++){const q=seeds[i],k=i*6,fx=((q[0]+t*.18)%1-.5)*58,fz=(q[1]-.5)*54,fy=((q[2]-t*.55+Math.ceil(t*.55))%1-.5)*34,px=cam.position.x+fx,py=cam.position.y+fy,pz=cam.position.z+fz;arr.set([px,py,pz,px-1.0-q[3]*.9,py-1.7-q[3]*1.5,pz+.28],k);}rg.attributes.position.needsUpdate=true;}
   lightning.visible=w.flash>.025&&sub<.5;lm.opacity=Math.min(1,w.flash);
 }
 return {world,weather,update,setMedium(sub){coast.visible=sub<.99;city.visible=sub<.99;},stats:{rocks:rocks.length+small.length,buildings:buildings.length,windows:windows.length,trees:trees.length}};
};
})(globalThis);