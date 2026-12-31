/* ER-3 — sketch-derived civilian transmedium carrier. +X forward, +Y up. */
(function(global){
'use strict';
global.createER3=function(T){
 const ship=new T.Group(), wings=[], rotors=[], gates=[], glows=[];
 const M=(c,r=.57,m=.15)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const blue=M(0x408ab6),blue2=M(0x519dc6),blue3=M(0x307398),yellow=M(0xe8ba49),yellow2=M(0xf1cf65),red=M(0xb85144),red2=M(0xd36552),navy=M(0x263b49),steel=M(0x84949b,.38,.48),rubber=M(0x1f3036,.9,.05),cream=M(0xe5d9bc),glass=M(0x244b61,.26,.28);
 const amber=new T.MeshStandardMaterial({color:0xd69a48,emissive:0xffae51,emissiveIntensity:.68,roughness:.39});
 const edgeColor=0x304b59;
 function mesh(g,m,p=ship){const o=new T.Mesh(g,m);p.add(o);o.castShadow=true;o.receiveShadow=true;return o}
 function box(p,m,x,y,z,a,b,c){const o=mesh(new T.BoxGeometry(a,b,c),m,p);o.position.set(x,y,z);return o}
 function sphere(p,m,x,y,z,a,b,c){const o=mesh(new T.SphereGeometry(1,24,12),m,p);o.position.set(x,y,z);o.scale.set(a,b,c);return o}
 function ring(p,m,x,y,z,r,w=.06){const o=mesh(new T.TorusGeometry(r,w,8,40),m,p);o.position.set(x,y,z);o.rotation.y=Math.PI/2;return o}
 function cyl(p,m,x,y,z,r1,r2,l){const o=mesh(new T.CylinderGeometry(r1,r2,l,32,1,false),m,p);o.position.set(x,y,z);o.rotation.z=-Math.PI/2;return o}
 function lines(p,paths,color=edgeColor,opacity=.78){const a=[];for(const path of paths)for(let i=1;i<path.length;i++)a.push(...path[i-1],...path[i]);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));const o=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));p.add(o);return o}
 function pipe(p,m,path,r=.065){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a))),Math.max(12,path.length*6),r,8,false),m,p)}
 // Profile stations: x, half beam, top, bottom, centerline. The rear shoulders
 // are thick and the stepped forward pressure hull tapers to a long shallow bow.
 const stations=[[-16,.40,.55,-.65,0],[-15.2,1.5,1.6,-1.5,0],[-13.5,3.25,3.15,-2.25,.2],[-10.5,4.65,4.0,-3.65,.3],[-6.5,5.25,4.25,-4.0,.25],[-2,5.0,3.7,-3.7,0],[2.5,4.1,2.75,-2.8,-.1],[6.5,3.0,1.95,-1.9,-.25],[10,2.05,1.15,-1.35,-.35],[13.4,1.05,.58,-.75,-.35],[15.3,.35,.15,-.4,-.3],[16,.025,-.24,-.3,-.27]];
 function interp(x,st=stations){let j=0;while(j<st.length-2&&x>st[j+1][0])j++;let a=st[j],b=st[j+1],l=b[0]-a[0],u=T.MathUtils.clamp((x-a[0])/l,0,1);return a.slice(1).map((v,k)=>{k++;let p=st[Math.max(0,j-1)],q=st[Math.min(st.length-1,j+2)],ma=(b[k]-p[k])/(b[0]-p[0]),mb=(q[k]-a[k])/(q[0]-a[0]);let val=(2*u*u*u-3*u*u+1)*a[k]+(u*u*u-2*u*u+u)*l*ma+(-2*u*u*u+3*u*u)*b[k]+(u*u*u-u*u)*l*mb;return T.MathUtils.clamp(val,Math.min(a[k],b[k]),Math.max(a[k],b[k]));});}
 function P(x,th,off=0,st=stations){let [w,top,bot,c]=interp(x,st),s=Math.sin(th),d=Math.cos(th),h=s>=0?top-c:c-bot;return [x,c+(h+off)*s,(w+off)*d];}
 function gridSurface(p,fn,nx,ny,mats,choose,reverse=false){const pos=[],buckets=mats.map(()=>[]);for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)pos.push(...fn(i/nx,j/ny));for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const a=i*(ny+1)+j,b=a+ny+1,k=choose?choose((i+.5)/nx,(j+.5)/ny):0;buckets[k].push(...(reverse?[a,a+1,b,a+1,b+1,b]:[a,b,a+1,a+1,b,b+1]));}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const index=[];for(let k=0;k<buckets.length;k++){g.addGroup(index.length,buckets[k].length,k);index.push(...buckets[k]);}g.setIndex(index);g.computeVertexNormals();return mesh(g,mats,p);}
 const hull=gridSurface(ship,(u,v)=>P(-16+32*u,v*Math.PI*2),128,96,[blue,blue2,blue3,yellow,yellow2,red,red2],(u,v)=>{const x=-16+32*u,s=Math.sin(v*Math.PI*2);if(s<-.33)return Math.floor(u*15)%4===0?6:5;if(x>10.5&&x<14.3||x<-2&&s>.69)return Math.floor(u*13)%5===0?4:3;return Math.floor(u*16+Math.floor(v*10))%7===0?1:Math.floor(u*16+Math.floor(v*10))%11===0?2:0;});
 const seams=[];
 for(const x of [-14.1,-11.2,-8,-5,-2,1.3,4.5,7.4,10.3,14.3]){let p=[];for(let j=0;j<=72;j++)p.push(P(x,j/72*Math.PI*2,.025));seams.push(p);}
 for(const th of [-.34,.35,.78,1.2,1.95,2.36,2.79,3.48,4.3,5.1]){let p=[];for(let i=0;i<=90;i++)p.push(P(-15.4+30.8*i/90,th,.025));seams.push(p);}
 lines(ship,seams,0x284c5d,.66);
 // Continuous recessed strips and individual flush windows: projected onto shell.
 function patch(x0,x1,t0,t1,off,m,st=stations){return gridSurface(ship,(u,v)=>P(x0+(x1-x0)*u,t0+(t1-t0)*v,off,st),Math.max(3,Math.ceil((x1-x0)*6)),5,[m],null,t1<t0);}
 for(const side of [1,-1]){
   const th=t=>side===1?t:Math.PI-t;
   // Large integrated observation bay, three decks in the rear-middle.
   for(const [x0,x1,t0,t1] of [[-10.8,-3.9,.12,.55],[-3.5,2.4,.12,.53],[2.8,5.8,.17,.42],[-9.8,-4.5,.64,.86],[-3.9,.4,.62,.83],[6.2,9.3,.44,.75],[12.2,14.65,.32,.78]]){
     patch(x0,x1,th(t0),th(t1),.04,navy);
     let rows=(t1-t0)>.34?2:1;
     let n=Math.max(2,Math.floor((x1-x0)/.65)),d=(x1-x0)/n;
     for(let row=0;row<rows;row++){let a=t0+(t1-t0)*(row+.09)/rows,b=t0+(t1-t0)*(row+.88)/rows;for(let j=0;j<n;j++)patch(x0+d*(j+.09),x0+d*(j+.9),th(a),th(b),.066,(j+row)%9===5?glass:amber);}
   }
   // Recessed lower service bays / intakes, not surface-mounted boxes.
   for(const [x0,x1,t0,t1] of [[-11.9,-9.3,-.19,-.05],[-7.5,-5.8,-.42,-.27],[1,3,-.23,-.09],[8.2,10,-.28,-.13]]){patch(x0,x1,th(t0),th(t1),.045,rubber);for(let j=0;j<5;j++){let x=x0+(x1-x0)*(j+.4)/5;patch(x,x+.055,th(t0+.015),th(t1-.015),.075,steel);}}
   // Small rectangular markings, access hatches, pipes near the power bay.
   for(let j=0;j<7;j++){let x=-9.8+j*2.5;patch(x,x+.28,th(-.58),th(-.48),.045,j%3===0?cream:blue3);}
   const panelPaths=[];for(let j=0;j<6;j++){let x=-11+j*2.45;panelPaths.push([P(x,th(-.12),.04),P(x+.85,th(-.12),.04),P(x+.85,th(-.26),.04),P(x,th(-.26),.04),P(x,th(-.12),.04)]);}lines(ship,panelPaths);
 }
 // Heavy structural bands subdivide the pressure shell, following the
 // original sketch's overlapping shells rather than a single painted tube.
 for(const x of [-11.3,-5.1,2.25,6.8,10.35]){
   for(const side of [1,-1]){const th=t=>side===1?t:Math.PI-t;
     // Segment bands stay out of the main windows, but wrap over shoulders and keel.
     patch(x,x+.24,th(.92),th(1.45),.052,x===10.35?yellow2:blue3);
     patch(x,x+.20,th(-.84),th(-.37),.052,red2);
     patch(x,x+.10,th(-.34),th(.05),.036,blue3);
   }
 }
 const lettering=[[[0,0],[0,1],[.75,1]],[[0,.5],[.56,.5]],[[0,0],[.75,0]],[[1.05,0],[1.05,1],[1.72,1],[1.82,.7],[1.72,.5],[1.05,.5]],[[1.42,.5],[1.85,0]],[[2.05,.5],[2.48,.5]],[[2.7,1],[3.35,1],[3.44,.78],[3.18,.5],[3.43,.28],[3.35,0],[2.7,0]],[[2.84,.5],[3.18,.5]]];
 for(const side of [1,-1]){const th=t=>side===1?t:Math.PI-t;const paths=lettering.map(line=>line.map(([x,y])=>P(10.62+x*.7,th(.03+y*.23),.062)));lines(ship,paths,0x22394a,1);}
 // Raised command deck, faired into dorsal shoulders, flush wraparound bridge glazing.
 const upper=[[-12.4,.12,3.1,2.9,3],[-11,1.6,4.25,3.0,3.5],[-8.5,2.45,5.25,3.3,4.0],[-4.7,2.55,5.2,3.2,4.0],[-1.3,1.65,4.25,2.8,3.45],[1.1,.06,2.9,2.7,2.8]];
 gridSurface(ship,(u,v)=>P(-12.4+13.5*u,v*Math.PI*2,0,upper),54,48,[blue,yellow,blue2],(u,v)=>Math.sin(v*Math.PI*2)>.58?1:u>.75?2:0);
 for(const side of [1,-1]){const th=t=>side===1?t:Math.PI-t;patch(-8.6,-3.4,th(.11),th(.43),.045,navy,upper);for(let i=0;i<9;i++)patch(-8.5+i*.56,-8.04+i*.56,th(.16),th(.39),.065,amber,upper);}
 // Rounded broad high-lift wings, not thin delta plates.
 const spans=[[0,6,-10,1.12],[1.8,5.6,-10.5,1.12],[4.0,4.8,-11.9,1.0],[6.8,3.4,-13.1,.85],[9.4,1.2,-13.9,.61],[11.8,-1.6,-14.0,.38],[13.5,-4.4,-13.6,.21],[14.2,-7.5,-12.0,.10],[14.45,-9.5,-10.2,.04]];
 function W(u,v,side,off=0){let [le,te,h]=interp(u*14.45,spans),a=v*Math.PI*2,xx=(le+te)*.5+(le-te)*.5*Math.cos(a);return [xx,(h+off)*Math.sin(a)+.12*Math.sin(u*2.3),side*u*14.45];}
 for(const side of [1,-1]){
   const w=new T.Group();w.position.set(-1,-.65,side*3.25);ship.add(w);wings.push({group:w,side});
   gridSurface(w,(u,v)=>W(u,v,side),64,64,[yellow,yellow2,blue,blue3],(u,v)=>Math.sin(v*Math.PI*2)<-.10?2:u<.19?2:(u>.82&&u<.91)?3:u>.91||((u>.42&&u<.48)&&(v>.06&&v<.38))?1:Math.cos(v*Math.PI*2)<-.87?3:0,side>0);
   const paths=[];for(const u of [.14,.33,.52,.72,.89]){let p=[];for(let j=0;j<=64;j++)p.push(W(u,j/64,side,.025));paths.push(p);}
   for(const a of [.09,.22,.36,.45,.62,.82]){let p=[];for(let i=0;i<=42;i++)p.push(W(i/42,a,side,.025));paths.push(p);}lines(w,paths,0x806b3a,.69);
   const wingPanel=(u0,u1,v0,v1,m)=>gridSurface(w,(u,v)=>W(u0+(u1-u0)*u,v0+(v1-v0)*v,side,.038),8,6,[m],null,side>0);
   // Embedded service louvers, wingtip colored band and access covers.
   wingPanel(.71,.83,.12,.34,blue2);wingPanel(.73,.81,.16,.31,blue3);
   for(let i=0;i<6;i++)wingPanel(.738+i*.011,.742+i*.011,.17,.30,steel);
   wingPanel(.90,.94,.06,.44,red);wingPanel(.90,.94,.56,.94,red);
   for(let i=0;i<3;i++){let u=.24+i*.145;wingPanel(u,u+.032,.18,.30,blue3);wingPanel(u+.005,u+.027,.19,.29,yellow2);}
   const rivetLines=[];for(let q=0;q<7;q++){let u=.19+q*.10;for(let j=0;j<6;j++){let v=.07+j*.07;rivetLines.push([W(u,v,side,.045),W(u+.004,v+.003,side,.045)]);}}lines(w,rivetLines,0x695b3d,.8);
   // Aileron and yellow outer wing-tip marking.
   const flap=new T.Group();flap.position.set(-10,.08,side*7.5);w.add(flap);let f=box(flap,blue3,-1.2,0,side*1.8,2.3,.18,5.1);f.rotation.y=side*.08;gates.push({group:flap,kind:'flap',side});
   // Exposed twin core nacelles sit at the aft wing roots, not under the tips.
   function engine(x,y,z,r){
     const core=new T.Group();core.position.set(x,y,z);w.add(core);
     const profile=[[-3.6,.45],[-3.35,r*.88],[-2.8,r],[-1.9,r*1.01],[-1.6,r*.94],[-.7,r*.92],[0,r*1.02],[1.7,r*.99],[2.3,r*.82],[2.65,r*.7]];
     const pts=profile.map(q=>new T.Vector2(q[1],q[0]));const nac=mesh(new T.LatheGeometry(pts,48),blue3,core);nac.rotation.z=-Math.PI/2;
     for(const xx of [-3.15,-2.67,-1.7,-.72,.15,1.75,2.36])ring(core,xx===-1.7||xx===.15?red:steel,xx,0,0,r*(xx===2.36?.77:.96),.075);
     cyl(core,red,-2.23,0,0,r*1.018,r*1.018,.46);
     cyl(core,steel,-1.36,0,0,r*.985,r*.985,.16);
     cyl(core,navy,-.44,0,0,r*.955,r*.955,.50);
     for(let q=0;q<12;q++){const a=q*Math.PI/6;let rib=box(core,steel,-.43,Math.cos(a)*r*.96,Math.sin(a)*r*.96,.48,.095,.14);rib.rotation.x=a;}
     cyl(core,cream,.28,0,0,r*1.036,r*1.036,.35);
     cyl(core,rubber,-3.28,0,0,r*.73,r*.73,.11);ring(core,steel,-3.41,0,0,r*.80,.08);
     const glow=new T.MeshStandardMaterial({color:0x64cde8,emissive:0x318ba8,emissiveIntensity:1.2});const inner=cyl(core,glow,-3.39,0,0,r*.50,r*.50,.05);glows.push(glow);
     const rotor=new T.Group();rotor.position.x=-3.48;core.add(rotor);rotors.push(rotor);
     for(let k=0;k<12;k++){const a=k*Math.PI/6;let o=box(rotor,steel,0,Math.cos(a)*r*.5,Math.sin(a)*r*.5,.10,r*.63,.13);o.rotation.x=a+.4;}sphere(rotor,navy,-.07,0,0,.30,r*.17,r*.17);
     // Forward intake and articulated cover.
     cyl(core,rubber,2.5,0,0,r*.60,r*.60,.07);ring(core,steel,2.55,0,0,r*.70,.08);
     const gate=new T.Group();gate.position.set(2.59,r*.52,0);core.add(gate);let door=box(gate,blue,0,-r*.22,0,.15,r*.7,r*1.12);gates.push({group:gate,kind:'intake',side});
     for(let j=0;j<6;j++){let a=j*Math.PI/3;pipe(core,steel,[[-2.5,Math.cos(a)*r*.91,Math.sin(a)*r*.91],[-1.1,Math.cos(a)*r*1.08,Math.sin(a)*r*1.08],[.5,Math.cos(a)*r*.94,Math.sin(a)*r*.94]],.045);}
   }
   engine(-10.5,3.05,side*1.9,1.37);
   // Engine attachment rails and exposed heat exchangers.
   for(let j=0;j<2;j++){let z=side*(1.45+j*.95);pipe(w,steel,[[-7.9,1.1,z],[-8.8,2.0,z],[-10.2,2.3,z]],.13);}
   for(let j=0;j<7;j++)box(w,steel,-9.8+j*.24,2.08,side*3.05,.13,.12,.58);
   // Red lower waterjet pod, visibly separate inlet and duct.
   const pod=new T.Group();pod.position.set(-7.6,-3.05,side*2.05);ship.add(pod);
   sphere(pod,red,0,0,0,5.2,1.05,1.25);cyl(pod,navy,-4.25,0,0,.85,.83,1.5);ring(pod,steel,-5.01,0,0,.74,.09);cyl(pod,rubber,-5.04,0,0,.61,.61,.08);
   const waterGlow=new T.MeshStandardMaterial({color:0x67d4de,emissive:0x39a9bd,emissiveIntensity:.8});cyl(pod,waterGlow,-5.10,0,0,.43,.43,.05);glows.push(waterGlow);
   for(let i=0;i<4;i++)ring(pod,red2,-3.2+i*1.6,0,0,1.02*Math.sqrt(1-((-3.2+i*1.6)/5.2)**2),.055);
   for(let i=0;i<3;i++)pipe(ship,steel,[[-13,-1.35+i*.22,side*2.5],[-10,-1.35+i*.22,side*3.8],[-7,-1.35+i*.22,side*4.15]],.052);
 }
 // Swept upright tail with integrated yellow-red panel, direction-control hinge.
 const sh=new T.Shape();sh.moveTo(-14,2.3);sh.lineTo(-14.1,7.4);sh.quadraticCurveTo(-13.6,7.6,-13,7.1);sh.lineTo(-7,3.2);sh.lineTo(-6.2,2.8);sh.closePath();const tail=mesh(new T.ExtrudeGeometry(sh,{depth:.22,bevelEnabled:true,bevelSegments:2,bevelSize:.14,bevelThickness:.1}),red);tail.position.z=-.11;
 lines(ship,[[[-13.5,3.3,.25],[-13.5,6.8,.25],[-8.2,3.3,.25]],[[-13.5,3.3,-.25],[-13.5,6.8,-.25],[-8.2,3.3,-.25]]],0x773e35);
 // Communication masts / small rooftop structures.
 for(const side of [1,-1]){
 const tailRibs=[];for(let k=0;k<3;k++)tailRibs.push([[-13.6+k*.24,3.5,side*.235],[-13.6+k*.24,6.5-k*.2,side*.235]]);
 tailRibs.push([[-13.55,4.4,side*.245],[-10.7,4.4,side*.245]]);
 lines(ship,tailRibs,0x723b32,.85);
 for(let k=0;k<3;k++)box(ship,cream,-12.8+k*.39,5.15-k*.24,side*.235,.28,.07,.045);
 }
 for(let i=0;i<3;i++){const x=-9+i*2.1;let a=sphere(ship,cream,x,5.2,0,.42,.22,.42);let p=mesh(new T.CylinderGeometry(.032,.055,1.05,8),steel);p.position.set(x,5.75,0);box(ship,steel,x,6.1,0,.06,.06,.6);}
 // Compact geometry metadata and animation. No weapons; civilian transport.
 ship.userData.animate=function(t,air,deploy){for(const q of wings)q.group.rotation.x=-q.side*(1-deploy)*.39;for(const r of rotors)r.rotation.x=t*(5+air*17);for(const q of gates){if(q.kind==='intake')q.group.rotation.z=-air*1.1;else q.group.rotation.z=.055*Math.sin(t*1.3)*air;}for(let i=0;i<glows.length;i++){let isWater=i%2===1;glows[i].emissiveIntensity=isWater?.15+(1-air)*1.1:.12+air*1.65;glows[i].emissive.setHex(isWater?0x32aac2:0xffb765);}};
 // Batch static surfaces by material within each moving assembly; keep the
 // independent wing, rotor and gate transforms intact. No extra library.
 ship.updateMatrixWorld(true);
 const anchors=new Set([ship,...wings.map(w=>w.group),...rotors,...gates.map(g=>g.group)]);
 for(const root of anchors){
   const inv=root.matrixWorld.clone().invert(),byMat=new Map(),remove=[];
   function scan(o){if(o!==root&&anchors.has(o))return;if(o.isMesh){
     const geo=o.geometry,p=geo.attributes.position,n=geo.attributes.normal,ix=geo.index,mm=Array.isArray(o.material)?o.material:[o.material],groups=Array.isArray(o.material)?geo.groups:[{start:0,count:ix?ix.count:p.count,materialIndex:0}];const tr=inv.clone().multiply(o.matrixWorld),normalMatrix=new T.Matrix3().getNormalMatrix(tr);const a=new T.Vector3(),b=new T.Vector3();
     for(const grp of groups){const m=mm[grp.materialIndex];if(!byMat.has(m))byMat.set(m,{pos:[],norm:[],ids:[]});const d=byMat.get(m),seen=new Map();for(let j=grp.start;j<grp.start+grp.count;j++){const k=ix?ix.getX(j):j;if(!seen.has(k)){seen.set(k,d.pos.length/3);a.fromBufferAttribute(p,k).applyMatrix4(tr);b.fromBufferAttribute(n,k).applyMatrix3(normalMatrix).normalize();d.pos.push(a.x,a.y,a.z);d.norm.push(b.x,b.y,b.z);}d.ids.push(seen.get(k));}}
     remove.push(o);
   }for(const c of o.children.slice())scan(c);}
   scan(root);for(const o of remove){o.removeFromParent();o.geometry.dispose();}
   for(const [m,d] of byMat){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(d.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(d.norm,3));g.setIndex(d.ids);g.computeBoundingSphere();mesh(g,m,root);}
 }
 // Baked, asset-free paint aging: low-frequency tonal variation, fine
 // speckle, and darker lower-hull deposits. All moving parts retain their
 // local coordinates and every merged material receives its color attribute.
 const painted=new Set([blue,blue2,blue3,yellow,yellow2,red,red2,cream,steel]);
 ship.updateMatrixWorld(true);
 const rootInv=ship.matrixWorld.clone().invert(),q=new T.Vector3();
 ship.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,a=g.attributes.position,m=o.material,c=new Float32Array(a.count*3),mat=rootInv.clone().multiply(o.matrixWorld),wear=painted.has(m);
   for(let i=0;i<a.count;i++){q.fromBufferAttribute(a,i).applyMatrix4(mat);let x=q.x,y=q.y,z=q.z,k=i*3;
   let grain=Math.sin(x*43.17+y*57.23+z*31.11)*Math.sin(x*79.3-y*19.7+z*65.9);
   let broad=Math.sin(x*.48+Math.sin(z*.83)*1.7)*Math.cos(z*.62+y*.74);
   let deposits=Math.max(0,Math.min(1,(-y-1.0)/4.0));
   let tone=wear?Math.max(.74,Math.min(1.08,.975+.055*broad+.023*grain-.09*deposits)):1;
   c[k]=tone;c[k+1]=tone*(wear?1-.024*deposits:1);c[k+2]=tone*(wear?1-.04*deposits:1);}
   g.setAttribute('color',new T.BufferAttribute(c,3));m.vertexColors=true;m.needsUpdate=true;
 });
 return ship;
};
})(globalThis);