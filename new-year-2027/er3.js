/* ER-3 — sketch-derived civilian transmedium carrier. +X forward, +Y up. */
(function(global){
'use strict';
global.createER3=function(T){
 const ship=new T.Group(), wings=[], rotors=[], gates=[], glows=[];
 const M=(c,r=.39,m=.38)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,envMapIntensity:1.05});
 const blue=M(0x487a94),blue2=M(0x5b8ca3),blue3=M(0x2e4e63),yellow=M(0xc0a05b,.47,.29),yellow2=M(0xd4b77b,.43,.31),red=M(0x884d40,.48,.33),red2=M(0xa06450,.48,.35),navy=M(0x182a32,.54,.32),steel=M(0x818b8d,.31,.76),rubber=M(0x182226,.83,.04),cream=M(0xb9b9a8,.44,.4),glass=M(0x1b333b,.16,.38);
 const amber=new T.MeshStandardMaterial({color:0x826e4d,emissive:0xffba74,emissiveIntensity:.26,roughness:.24,metalness:.28});
 const edgeColor=0x344754;
 const warm2=new T.MeshStandardMaterial({color:0x98846b,emissive:0xffc791,emissiveIntensity:.48,roughness:.26,metalness:.22});
 const darkGlass=M(0x263e45,.17,.34),primer=M(0x6c746b,.58,.18),titanium=M(0x5c696d,.32,.7);
 const bayDefinitions=[[-11.9,-6.4,.13,.49],[-5.8,1.3,.09,.55],[1.8,5.7,.16,.43],[-10.7,-5.7,.65,.86],[-5.1,-.25,.64,.87],[.6,5.6,.63,.90],[6.1,9.2,.43,.72],[11.45,14.65,.32,.78]];
 function mesh(g,m,p=ship){const o=new T.Mesh(g,m);p.add(o);o.castShadow=true;o.receiveShadow=true;return o}
 function box(p,m,x,y,z,a,b,c){const o=mesh(new T.BoxGeometry(a,b,c),m,p);o.position.set(x,y,z);return o}
 function sphere(p,m,x,y,z,a,b,c){const o=mesh(new T.SphereGeometry(1,24,12),m,p);o.position.set(x,y,z);o.scale.set(a,b,c);return o}
 function ring(p,m,x,y,z,r,w=.06){const o=mesh(new T.TorusGeometry(r,w,8,40),m,p);o.position.set(x,y,z);o.rotation.y=Math.PI/2;return o}
 function cyl(p,m,x,y,z,r1,r2,l){const o=mesh(new T.CylinderGeometry(r1,r2,l,32,1,false),m,p);o.position.set(x,y,z);o.rotation.z=-Math.PI/2;return o}
 function lines(p,paths,color=edgeColor,opacity=.78){const a=[];for(const path of paths)for(let i=1;i<path.length;i++)a.push(...path[i-1],...path[i]);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));const o=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:opacity<1,opacity}));p.add(o);return o}
 function pipe(p,m,path,r=.065){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a))),Math.max(12,path.length*6),r,8,false),m,p)}
 // Profile stations: x, half beam, top, bottom, centerline. The rear shoulders
 // are thick and the stepped forward pressure hull tapers to a long shallow bow.
 // Sculpted pressure hull with a broad aft shoulder, broken forebody
 // stations and a flatter, longer bow, following the original ER-3 profile.
 const stations=[[-16,.52,.6,-.65,0],[-15.15,1.85,1.8,-1.5,.05],[-13.5,3.65,3.55,-2.4,.35],[-11.7,4.6,4.25,-3.3,.35],[-9.4,5.65,4.38,-3.88,.35],[-6.4,5.9,4.2,-4.1,.25],[-4.7,5.45,3.96,-3.82,.16],[-2.8,5.38,3.92,-3.63,.05],[.5,5.05,3.35,-3.1,-.10],[2.9,4.42,2.82,-2.68,-.19],[4.3,4.0,2.6,-2.5,-.24],[6.7,3.15,1.94,-1.85,-.28],[8.9,2.64,1.51,-1.44,-.34],[11.0,1.93,1.03,-1.13,-.39],[13.4,1.18,.53,-.65,-.36],[15.35,.38,.12,-.34,-.2],[16,.024,-.17,-.21,-.19]];
 function interp(x,st=stations){let j=0;while(j<st.length-2&&x>st[j+1][0])j++;let a=st[j],b=st[j+1],l=b[0]-a[0],u=T.MathUtils.clamp((x-a[0])/l,0,1);return a.slice(1).map((v,k)=>{k++;let p=st[Math.max(0,j-1)],q=st[Math.min(st.length-1,j+2)],ma=(b[k]-p[k])/(b[0]-p[0]),mb=(q[k]-a[k])/(q[0]-a[0]);let val=(2*u*u*u-3*u*u+1)*a[k]+(u*u*u-2*u*u+u)*l*ma+(-2*u*u*u+3*u*u)*b[k]+(u*u*u-u*u)*l*mb;return T.MathUtils.clamp(val,Math.min(a[k],b[k]),Math.max(a[k],b[k]));});}
 const sm=(x)=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};
 const win=(x,a,b,w)=>sm((x-a)/w)*sm((b-x)/w);
 // Angled overlapping plates are real relief, with smooth thickness transitions.
 // Window wells are recessed into the same hull surface rather than pasted on.
 function P(x,th,off=0,st=stations){
  let [w,top,bot,c]=interp(x,st),si=Math.sin(th),co=Math.cos(th),h=si>=0?top-c:c-bot;
  let relief=0;
  if(st===stations){
   const a=Math.asin(si),side=Math.abs(co);
   for(const edge of [-11.3,-5.9,1.55,6.0,10.35]){
     let xx=edge+.85*si+.25*Math.cos(th*2);let d=x-xx;
     relief+=.19*Math.exp(-(((d+.52)/.86)**2))-.085*Math.exp(-((d/.14)**2));
   }
   relief+=.24*Math.exp(-(((x+1.2)/5.4)**2))*Math.exp(-(((a+.15)/.35)**2));
   let recess=0;
   for(const [x0,x1,t0,t1] of bayDefinitions)recess=Math.max(recess,win(x,x0,x1,.32)*win(a,t0,t1,.065));
   relief-=.19*recess*side;
   // softened chines on the red pressure keel, more faceted lateral plating
   relief+=.10*Math.exp(-(((a+.34)/.13)**2))*win(x,-12,12,2);
  }
  const shape=st===stations?.90:1;
  const sy=Math.sign(si)*Math.pow(Math.abs(si),shape),sz=Math.sign(co)*Math.pow(Math.abs(co),shape);
  return [x,c+(h+relief+off)*sy,(w+relief+off)*sz];
 }
 function gridSurface(p,fn,nx,ny,mats,choose,reverse=false){const pos=[],buckets=mats.map(()=>[]);for(let i=0;i<=nx;i++)for(let j=0;j<=ny;j++)pos.push(...fn(i/nx,j/ny));for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const a=i*(ny+1)+j,b=a+ny+1,k=choose?choose((i+.5)/nx,(j+.5)/ny):0;buckets[k].push(...(reverse?[a,a+1,b,a+1,b+1,b]:[a,b,a+1,a+1,b,b+1]));}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const index=[];for(let k=0;k<buckets.length;k++){g.addGroup(index.length,buckets[k].length,k);index.push(...buckets[k]);}g.setIndex(index);g.computeVertexNormals();return mesh(g,mats,p);}
 const hull=gridSurface(ship,(u,v)=>P(-16+32*u,v*Math.PI*2),168,112,[blue,blue2,blue3,yellow,yellow2,red,red2],(u,v)=>{const x=-16+32*u,a=v*Math.PI*2,s=Math.sin(a),xx=x-.85*s-.25*Math.cos(a*2);if(s<-.34)return xx>-4.9&&xx<1.5?6:5;if((xx>10.6&&xx<14.6)||(xx<-2.8&&s>.63)||(xx>2.7&&xx<7.5&&s>.74))return s>.88?4:3;if((xx<-10.8||xx>6.1&&xx<10.5)&&s<.18)return 2;return xx>-5.9&&xx<1.55?1:0;});
 const seams=[];
 for(const x of [-14.1,-11.3,-8.6,-5.9,-2.1,1.55,4.7,6.0,10.35,14.3]){let p=[];for(let j=0;j<=72;j++){let a=j/72*Math.PI*2;p.push(P(x+.85*Math.sin(a)+.25*Math.cos(a*2),a,.014));}seams.push(p);}
 for(const th of [-.34,.59,1.04,2.10,2.55,3.48,4.30,5.13]){let p=[];for(let i=0;i<=90;i++)p.push(P(-15.4+30.8*i/90,th,.014));seams.push(p);}
 lines(ship,seams,0x263e49,.52);
 // Continuous recessed strips and individual flush windows: projected onto shell.
 function patch(x0,x1,t0,t1,off,m,st=stations){return gridSurface(ship,(u,v)=>P(x0+(x1-x0)*u,t0+(t1-t0)*v,off,st),Math.max(3,Math.ceil((x1-x0)*6)),5,[m],null,t1<t0);}
 for(const side of [1,-1]){
   const th=t=>side===1?t:Math.PI-t;
   // Large integrated observation bay, three decks in the rear-middle.
   for(const [x0,x1,t0,t1] of bayDefinitions){
     // Dark structural window well follows the concave shell. The glass and
     // frames sit below the lip, rather than protruding over the outer skin.
     patch(x0,x1,th(t0),th(t1),.024,navy);
     patch(x0+.16,x1-.16,th(t0+.035),th(t1-.035),.043,darkGlass);
     let rows=(t1-t0)>.34?2:1,n=Math.max(3,Math.floor((x1-x0)/.42)),d=(x1-x0)/n;
     for(let row=0;row<rows;row++){
       const a=t0+(t1-t0)*(row+.12)/rows,b=t0+(t1-t0)*(row+.87)/rows;
       for(let j=0;j<n;j++){
         const xa=x0+d*(j+.16),xb=x0+d*(j+.91);
         patch(xa,xb,th(a),th(b),.065,(j+row)%8===5?glass:(j+row)%5===1?warm2:amber);
         // Dark horizontal interior sill and narrow mullion.
         patch(xa,xb,th(a),th(a+(b-a)*.18),.079,navy);
       }
       if(rows>1&&row===0)patch(x0+.05,x1-.05,th(b),th(b+.021),.092,steel);
     }
     for(const edge of [t0,t1])patch(x0-.04,x1+.04,th(edge-.015),th(edge+.015),.084,blue3);
     const rim=[];for(let i=0;i<=50;i++)rim.push(P(x0+(x1-x0)*i/50,th(t1+.026),.07));lines(ship,[rim],0x9aa8a6,.45);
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
 const upper=[[-13.2,.08,3.2,3.0,3.1],[-11.5,1.8,4.5,3.3,3.72],[-9.4,2.6,5.38,3.72,4.42],[-5.8,2.76,5.25,3.56,4.35],[-3.5,2.0,4.7,3.05,3.9],[-1.2,1.24,3.9,2.8,3.33],[1.0,.07,2.95,2.74,2.85]];
 gridSurface(ship,(u,v)=>P(-12.4+13.5*u,v*Math.PI*2,0,upper),54,48,[blue,yellow,blue2],(u,v)=>Math.sin(v*Math.PI*2)>.58?1:u>.75?2:0);
 for(const side of [1,-1]){const th=t=>side===1?t:Math.PI-t;patch(-10.4,-4.1,th(.10),th(.60),.045,navy,upper);for(let i=0;i<14;i++)patch(-10.3+i*.43,-9.94+i*.43,th(.16),th(.54),.065,i%5===0?darkGlass:warm2,upper);}
 // Second, forward panoramic lounge. Its roof steps down into the bow.
 const lounge=[[-6.7,.08,3.6,3.45,3.52],[-5.0,1.65,4.37,3.25,3.72],[-2.8,2.16,4.67,3.07,3.83],[.2,2.06,4.24,2.6,3.42],[2.7,1.5,3.62,2.22,2.94],[5.5,.10,2.1,1.92,2.01]];
 gridSurface(ship,(u,v)=>P(-6.7+12.2*u,v*Math.PI*2,0,lounge),56,40,[blue2,yellow2,blue3],(u,v)=>Math.sin(v*Math.PI*2)>.63?1:0);
 for(const side of [1,-1]){const th=t=>side===1?t:Math.PI-t;patch(-4.5,2.8,th(.04),th(.67),.04,navy,lounge);for(let i=0;i<18;i++)patch(-4.35+i*.39,-4.02+i*.39,th(.1),th(.6),.062,i%6===1?darkGlass:i%3===0?warm2:amber,lounge);}
 const bridge=[ [5.1,.08,2.04,1.9,1.97],[6.5,.75,2.47,1.65,2.02],[8.6,1.20,2.13,1.32,1.72],[10.5,.86,1.5,.85,1.12],[12,.08,.8,.6,.7] ];
 gridSurface(ship,(u,v)=>P(5.1+6.9*u,v*Math.PI*2,0,bridge),32,32,[blue3,yellow2,navy],(u,v)=>Math.sin(v*Math.PI*2)>.52?1:0);
 for(const side of [1,-1]){const th=t=>side===1?t:Math.PI-t;patch(6.4,10.9,th(.04),th(.59),.045,navy,bridge);for(let i=0;i<12;i++)patch(6.48+i*.35,6.78+i*.35,th(.10),th(.53),.067,i%4===1?warm2:darkGlass,bridge);}
 
 // Rounded broad high-lift wings, not thin delta plates.
 const spans=[[0,7.5,-12,1.5],[1.5,6.9,-11.7,1.42],[3.2,5.8,-11.25,1.15],[5.2,4.7,-11.2,.84],[7.3,3.3,-11.15,.60],[9.3,1.2,-11.0,.36],[10.6,-.8,-10.3,.22],[11.25,-3.2,-8.8,.10],[11.5,-5.5,-6.4,.04]];
 function W(u,v,side,off=0){let [le,te,h]=interp(u*11.5,spans),a=v*Math.PI*2,xx=(le+te)*.5+(le-te)*.5*Math.cos(a);return [xx,(h+off)*Math.sin(a)*(1+.16*Math.cos(a))+.19*Math.sin(u*2.3),side*u*11.5];}
 for(const side of [1,-1]){
   const w=new T.Group();w.position.set(-1,-.48,side*3.5);ship.add(w);wings.push({group:w,side});
   gridSurface(w,(u,v)=>W(u,v,side),64,64,[yellow,yellow2,blue,blue3],(u,v)=>Math.sin(v*Math.PI*2)<-.14?2:u<.28?2:(u>.84&&u<.88)?3:u>.88?1:Math.cos(v*Math.PI*2)<-.74?3:0,side>0);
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
   const flap=new T.Group();flap.position.set(-9,.08,side*6.0);w.add(flap);let f=box(flap,blue3,-1.2,0,side*1.8,2.3,.18,4.3);f.rotation.y=side*.08;gates.push({group:flap,kind:'flap',side});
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
   engine(-11.7,3.18,side*.95,1.53);
   // Engine attachment rails and exposed heat exchangers.
   for(let j=0;j<2;j++){let z=side*(1.45+j*.95);pipe(w,steel,[[-7.9,1.1,z],[-8.8,2.0,z],[-10.2,2.3,z]],.13);}
   for(let j=0;j<7;j++)box(w,steel,-9.8+j*.24,2.08,side*3.05,.13,.12,.58);
   // Red lower waterjet pod, visibly separate inlet and duct.
   const pod=new T.Group();pod.position.set(-6.3,-3.12,side*3.03);ship.add(pod);
   sphere(pod,red,0,0,0,5.9,1.25,1.55);cyl(pod,navy,-4.25,0,0,.85,.83,1.5);ring(pod,steel,-5.01,0,0,.74,.09);cyl(pod,rubber,-5.04,0,0,.61,.61,.08);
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
 // Dorsal flush intake tunnels and recessed fin-base machinery.
 for(const side of [1,-1]){
   const th=t=>side===1?t:Math.PI-t;
   // two stacked scoops along the original rear shoulder and middle gas inlet
   for(const [x0,x1,t0,t1] of [[-11.4,-8.8,.93,1.20],[-2.8,.35,.91,1.17],[3.3,5.2,.94,1.15]]){
     patch(x0,x1,th(t0),th(t1),.086,blue3);
     patch(x0+.16,x1-.14,th(t0+.026),th(t1-.027),.107,rubber);
     for(let j=0;j<8;j++){let x=x0+.22+(x1-x0-.44)*j/8;patch(x,x+.065,th(t0+.035),th(t1-.035),.133,titanium);}
     patch(x0-.08,x0+.12,th(t0-.01),th(t1+.01),.16,steel);
   }
   for(let j=0;j<10;j++){
     const x=-11.8+j*2.35,a=-.15-(j%3)*.06;
     patch(x,x+.32,th(a-.06),th(a+.04),.06,blue3);patch(x+.05,x+.26,th(a-.04),th(a+.02),.082,primer);
   }
   // Long, lower keel strakes and supporting machinery are visible from the
   // low waterline view; the fin geometry is smoothly tapered at both ends.
   let p=[];for(let j=0;j<=30;j++){let x=-11.5+j*.74;p.push(P(x,th(-.49),.11));}pipe(ship,blue3,p,.095);
   const keel=new T.Group();keel.position.set(-4.5,-3.8,side*3.1);ship.add(keel);
   const sk=new T.Shape();sk.moveTo(-6,.4);sk.lineTo(-4,-.9);sk.quadraticCurveTo(.5,-1.4,5.0,-.3);sk.lineTo(6.4,.4);sk.closePath();let m=mesh(new T.ExtrudeGeometry(sk,{depth:.26,bevelEnabled:true,bevelSegments:2,bevelSize:.11,bevelThickness:.11}),red2,keel);m.position.z=-.13;
   // Wing-root fairing and hinge cover integrated into hull.
   sphere(ship,blue3,-3.3,-.64,side*4.68,6.4,1.33,.81);
   sphere(ship,blue2,-1.7,-.23,side*5.1,4.7,.63,.67);
   // Near-flush outer service platform with windowed pressure capsule.
   const st=[[-7.3,.10,.25,-.12,0],[-6.2,.43,.56,-.48,.04],[-3.2,.55,.58,-.57,0],[-1.2,.33,.39,-.26,0],[-.5,.04,.10,-.10,0]];
   const fair=new T.Group();fair.position.set(0,-1.55,side*4.23);ship.add(fair);gridSurface(fair,(u,v)=>P(-7.3+6.8*u,v*Math.PI*2,0,st),28,32,[blue3,steel],(u,v)=>Math.sin(v*Math.PI*2)>.7?1:0);
 }
 // Rear inspection decks: steel truss, rail, machinery and exposed ducts.
 for(const side of [1,-1]){
   const th=t=>side===1?t:Math.PI-t;
   const deck=new T.Group();deck.position.set(-10.2,-1.4,side*4.25);ship.add(deck);
   box(deck,navy,0,-.48,0,3.65,.16,1.30);
   for(let i=0;i<4;i++){let x=-1.5+i*.95;box(deck,steel,x,0,side*.50,.14,1.05,.12);box(deck,blue3,x,.40,side*.53,.53,.17,.17);pipe(deck,titanium,[[x-.37,-.4,side*.55],[x+.28,.4,side*.55]],.055);box(deck,primer,x,-.16,-side*.21,.55,.55,.38);}
   pipe(deck,steel,[[-1.9,.45,side*.56],[0,.45,side*.56],[1.9,.45,side*.56]],.052);
   for(let i=0;i<3;i++)pipe(ship,i===0?red2:steel,[[-14.6,1.85+i*.21,side*3.2],[-13.1,1.25+i*.21,side*4.30],[-10.8,1.15+i*.21,side*4.85]],.075);
   for(let i=0;i<8;i++){let x=-13.2+i*.42;let a=th(.04);patch(x,x+.31,a-.045,a+.045,.10,titanium);}
 }
 // Rooftop and bridge-scale details, with structures sized to the hull.
 for(let i=0;i<4;i++){let x=-9.0+i*2.4;box(ship,blue3,x,4.97,0,.85,.16,1.25);for(const z of [-.48,.48])box(ship,steel,x,5.08,z,.6,.045,.055);}
 const mast=new T.Group();mast.position.set(-8.9,5.24,0);ship.add(mast);let stem=mesh(new T.CylinderGeometry(.07,.13,1.95,10),steel,mast);stem.position.y=.96;
 box(mast,steel,0,1.65,0,.09,.09,1.8);box(mast,cream,0,1.48,0,.12,.22,1.35);sphere(mast,darkGlass,0,2.0,0,.15,.17,.15);
 // Compact geometry metadata and animation. No weapons; civilian transport.
 ship.userData.animate=function(t,air,deploy){for(const q of wings)q.group.rotation.x=-q.side*(1-deploy)*.23;for(const r of rotors)r.rotation.x=t*(5+air*17);for(const q of gates){if(q.kind==='intake')q.group.rotation.z=-air*1.1;else q.group.rotation.z=.055*Math.sin(t*1.3)*air;}for(let i=0;i<glows.length;i++){let isWater=i%2===1;glows[i].emissiveIntensity=isWater?.15+(1-air)*1.1:.12+air*1.65;glows[i].emissive.setHex(isWater?0x32aac2:0xffb765);}};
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
 const painted=new Set([blue,blue2,blue3,yellow,yellow2,red,red2,cream,steel,primer,titanium]);
 // Fine industrial coating, stable in local part coordinates.
 for(const m of painted){
   m.customProgramCacheKey=()=> 'er3-industrial-coating-r4';
   m.onBeforeCompile=shader=>{
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vER3Paint;').replace('#include <begin_vertex>','#include <begin_vertex>\nvER3Paint=position;');
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
       varying vec3 vER3Paint;
       float er3Hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
       float er3Noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(er3Hash(i),er3Hash(i+vec3(1,0,0)),f.x),mix(er3Hash(i+vec3(0,1,0)),er3Hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(er3Hash(i+vec3(0,0,1)),er3Hash(i+vec3(1,0,1)),f.x),mix(er3Hash(i+vec3(0,1,1)),er3Hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
     `).replace('#include <color_fragment>',`#include <color_fragment>
       float er3Grain=er3Noise(vER3Paint*23.0);
       float er3Weather=er3Noise(vER3Paint*vec3(.9,3.6,2.7));
       float er3Scuff=er3Noise(vER3Paint*vec3(2.3,39.,12.));
       float er3AA=1./(1.+36.*length(fwidth(vER3Paint)));
       diffuseColor.rgb*=.92+.12*er3Weather+(.12*er3Grain-.06)*er3AA;
       diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.64,.70,.72),smoothstep(.84,.98,er3Scuff)*er3AA*.38);
     `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       roughnessFactor=clamp(roughnessFactor+.15*(er3Weather-.4)+.08*(er3Grain-.5)*er3AA,.17,.80);
     `);
   };
 }
 ship.updateMatrixWorld(true);
 const rootInv=ship.matrixWorld.clone().invert(),q=new T.Vector3();
 ship.traverse(o=>{if(!o.isMesh)return;const g=o.geometry,a=g.attributes.position,m=o.material,c=new Float32Array(a.count*3),mat=rootInv.clone().multiply(o.matrixWorld),wear=painted.has(m);
   for(let i=0;i<a.count;i++){q.fromBufferAttribute(a,i).applyMatrix4(mat);let x=q.x,y=q.y,z=q.z,k=i*3;
   let grain=Math.sin(x*43.17+y*57.23+z*31.11)*Math.sin(x*79.3-y*19.7+z*65.9);
   let broad=Math.sin(x*.48+Math.sin(z*.83)*1.7)*Math.cos(z*.62+y*.74);
   let deposits=Math.max(0,Math.min(1,(-y-1.0)/4.0));
   let streak=Math.sin(x*13.0+z*.48)*Math.sin(y*1.4+z*5.7);let tone=wear?Math.max(.58,Math.min(1.10,.93+.085*broad+.035*grain+.030*streak-.18*deposits)):1;
   c[k]=tone;c[k+1]=tone*(wear?1-.024*deposits:1);c[k+2]=tone*(wear?1-.04*deposits:1);}
   g.setAttribute('color',new T.BufferAttribute(c,3));m.vertexColors=true;m.needsUpdate=true;
 });
 return ship;
};
})(globalThis);