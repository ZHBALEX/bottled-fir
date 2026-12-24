const glassGL=optics+`
uniform float sideFlag,edgePart;
void main() {
  vec3 N=normalize(vN),V=normalize(-vP);
  if(sideFlag<.5)N=-N;
  vec3 R=reflect(-V,N);
  float d=abs(dot(N,V)),fres=pow(1.-d,3.);
  vec3 reflection=studio(R,.07);
  float window=dot(reflection,vec3(.3,.5,.2));
  float rimLight=pow(1.-d,7.);
  float band1=band(d-.36,.027,.029);
  float band2=band(d-.19,.042,.029);
  float arc=band(R.y-.616,.066,.052)*smoothstep(.11,.48,R.z);
  float gleam=spot(R,key,105.)+spot(R,rim,168.);
  float highlight=window*.55+gleam*.7+.23*arc;
  vec3 col=mix(vec3(.67,.89,.865),vec3(.164,.344,.348),sat(fres*1.6+band1*.57));
  col=mix(col,vec3(.97,1.,1.),sat(band2+.28*band1+highlight*1.62));
  float a=.021+fres*.37+.29*band1+band2*.4+rimLight*.16+highlight;
  if(edgePart>.5){
    a+=.20+.21*(1.-R.y);
    col=mix(vec3(.18,.385,.383),vec3(1.,.995,.961),sat(.38+.45*R.y+highlight*1.5+band1*.5));
  }
  if(sideFlag<.5)a=.65*a+.057;
  gl_FragColor=vec4(col,sat(a));
}`;
const corkGL=optics+`
void main(){
  vec3 N=normalize(vN),V=normalize(-vP);
  vec3 p=localP;
  float flecks=noise(p*.87)*.33+.37*noise(p*1.65)+.30*noise(p*.13);
  float pores=noise(p*vec3(.29,1.42,.28));
  float light=.69+.41*dot(key,N)+.16*sat(dot(N,rim));
  vec3 cork=mix(vec3(.52,.237,.082),vec3(1.,.788,.482),flecks);
  cork-=.25*smoothstep(.63,.83,pores);
  cork+=.19*smoothstep(.57,.79,flecks);
  cork*=light;
  cork+=.055*pow(1.-abs(dot(N,V)),1.4);
  if(localP.y<6.)cork*=.75;
  gl_FragColor=vec4(cork,1.);
}`;
const liquidGL=optics+`
uniform vec2 normal2;
uniform float which;
uniform sampler2D waveMap;
float boundary(float y){
  if(y>104.)return mix(156.,36.,smoothstep(104.,195.,y));
  return y< -184.?116.+sqrt(max(0.,1600.-(y+184.)*(y+184.))):156.;
}
void main(){
  vec3 p=localP;
  vec2 t=vec2(dot(p.xy,vec2(normal2.y,-normal2.x)),p.z);
  vec3 map=texture2D(waveMap,(t+vec2(290.,162.))/vec2(580.,324.)).rgb;
  float wave=dot(map.rg,vec2(256.,1.))*(255./80.)-400.;
  float fill=dot(p.xy,normal2)-wave;
  float rad=length(p.xz),w=boundary(p.y);
  if(which<1.5&&fill>0.)discard;
  vec3 V=normalize(-vP),N=normalize(vN);
  if(which>1.5 && dot(N,V)<0.)N=-N;
  vec3 R=reflect(-V,N);
  float f=pow(1.-sat(abs(dot(V,N))),2.6);
  float h=sat((-p.y+171.)/411.);
  float phi=wave*.042+time*.72;
  float caustic=sin(t.x*.074+sin(p.y*.066+phi)+p.z*.03)
             +sin(p.y*.107-t.x*.054-phi+sin(p.z*.11+phi));
  float fleck=pow(sat(.49+.27*caustic),9.);
  float lip=1.-smoothstep(.0,2.6,abs(fill));
  float shine=1.-smoothstep(.0,8.,abs(fill+2.6));
  if(which<.5){
    vec3 c=mix(vec3(.62,.948,.98),vec3(.015,.51,.66),h);
    c*=1.-f*.23;
    c+=.091*fleck+.057*studio(R,.36);
    gl_FragColor=vec4(c,.78+.13*f);
  }else if(which<1.5){
    vec3 c=mix(vec3(.23,.85,.899),vec3(.008,.52,.625),h+.28*f);
    c+=.21*studio(R,.22);
    c=mix(c,vec3(.032,.46,.56),shine);
    c=mix(c,vec3(.911,1.,.995),lip);
    gl_FragColor=vec4(c,.052+.27*f+.036*h+lip*.59+shine*.19+.04*fleck);
  }else{
    if(rad>w+.28 || p.y>240. || p.y< -224.)discard;
    float edge=smoothstep(w-3.5,w,rad);
    float silk=smoothstep(.08,.36,R.y+.21*R.x)+.35*band(R.x-.21,.037,.065);
    float sparkle=spot(R,key,90.)+.75*spot(R,rim,112.);
    vec3 c=mix(vec3(.017,.46,.61),vec3(.63,.945,.989),sat(.26+.37*silk+.29*R.x+.08*fleck));
    c+=studio(R,.095)*.52+.65*sparkle;
    float foam=smoothstep(.43,.97,map.b)*(.36+.64*noise(p*.52));
    c=mix(c,vec3(.94,1.,1.),sat(edge+foam+.5*f));
    gl_FragColor=vec4(c,sat(.34+.39*edge+.24*f+foam+.26*sparkle));
  }
}`;

// The surface is shared by the GPU, fish, tracers and ray picking. Its
// horizontal axes are world-horizontal in the FLIP section, and bottle Z.
// Local Y points UP in the renderer and DOWN in the particle solver.
const SW=145, SH=81, SX=288, SZ=160, DS=4;
class Slosh {
  constructor(){
    this.points=[];
    for(let y=FLOOR-2;y>MOUTH;y-=4)
      for(let x=-154;x<=154;x+=4)if(Math.abs(x)<=radiusAt(y)-1.5)this.points.push(x,-y);
    this.histogram=new Uint16Array(621);
    this.columns=new Float32Array(65);
    this.profile=new Float32Array(65);
    this.raw=new Float32Array(65);
    this.height=new Float32Array(SW*SH);
    this.wet=new Uint8Array(SW*SH);
    this.q=new Float32Array(SW*SH);
    this.v=new Float32Array(SW*SH);
    // Store fixed-point heights in R/G. Linear filtering works on both
    // bytes together, including on phones without float texture filtering.
    this.texels=new Uint8Array(SW*SH*4);
    this.texture=new THREE.DataTexture(this.texels,SW,SH,THREE.RGBAFormat);
    this.texture.minFilter=this.texture.magFilter=THREE.LinearFilter;
    this.nx=0;this.ny=1;this.level=FULL_LEVEL;this.time=-1;
  }
  at(x,z){
    const a=bound((x+SX)/DS,0,SW-1.001),b=bound((z+SZ)/DS,0,SH-1.001);
    const i=a|0,j=b|0,u=a-i,v=b-j,k=i+j*SW,h=this.height;
    return (h[k]*(1-u)+h[k+1]*u)*(1-v)+(h[k+SW]*(1-u)+h[k+SW+1]*u)*v;
  }
  depth(x,y,z){
    return this.at(this.ny*x-this.nx*y,z)-x*this.nx-y*this.ny;
  }
  deposit(x,mass){
    const a=bound(x/9+32,0,63.999),i=a|0;
    this.columns[i]+=(1-(a-i))*mass;
    this.columns[i+1]+=(a-i)*mass;
  }
  // Subtract the resting fill of the rotated bottle from each column's
  // current mass. This keeps ridges, travelling crests and returning flow
  // without turning an isolated splash into a whole column of water.
  reconstruct(m,dt,reset){
    const s=m.s,nx=this.nx=-Math.sin(m.angle),ny=this.ny=Math.cos(m.angle);
    const h=this.histogram,pts=this.points;
    h.fill(0);
    for(let i=0;i<pts.length;i+=2)h[Math.round(310+nx*pts[i]+ny*pts[i+1])]++;
    let left=s.n,at=0;
    while(at<h.length-1 && left>h[at])left-=h[at++];
    const level=s.n?at-310+4*(left/Math.max(1,h[at])-.5):-320;
    this.level=level;
    this.columns.fill(0);
    for(let i=0;i<pts.length;i+=2){
      if(nx*pts[i]+ny*pts[i+1]<=level+.0001)this.deposit(ny*pts[i]-nx*pts[i+1],-1);
    }
    for(let j=0;j<s.n;j++)this.deposit(ny*s.x[j]+nx*s.y[j],1);
    // Density is noisy after a big impact. Fade its residual bias as the
    // resolved flow relaxes, rather than freezing a dent on the surface.
    const energy=bound((s.kinetic-3)/74,0,1);
    this.active=reset?energy:Math.max(energy,this.active*Math.exp(-2.6*dt));
    const fade=bound(s.n/440,0,1)*this.active,rate=reset?1:1-Math.exp(-dt*17);
    for(let i=0;i<65;i++){
      let sum=0;
      for(let d=-3;d<=3;d++)sum+=this.columns[bound(i+d,0,64)]*[1,6,15,20,15,6,1][3+d];
      const change=sum*(16/9)/64;
      this.raw[i]=65*Math.tanh(change/72)*fade;
    }
    // A small slope limiter keeps the graph single-valued at breaking waves.
    for(let i=1;i<65;i++)this.raw[i]=bound(this.raw[i],this.raw[i-1]-12,this.raw[i-1]+12);
    for(let i=63;i>=0;i--)this.raw[i]=bound(this.raw[i],this.raw[i+1]-12,this.raw[i+1]+12);
    for(let i=0;i<65;i++){
      const smooth=(2*this.raw[i]+this.raw[Math.max(0,i-1)]+this.raw[Math.min(64,i+1)])*.25;
      this.profile[i]+=rate*(smooth-this.profile[i]);
    }
    for(let i=0;i<SW;i++){
      const x=i*DS-SX;
      const y=ny*level-nx*x;
      const r=radiusAt(-y),a=ny*x+nx*level;
      const span=y>240||y< -224?-1:r*r-a*a;
      for(let j=0;j<SH;j++)this.wet[i+j*SW]=(DS*j-SZ)**2<=span;
    }
  }
  splash(x,z,force,radius){
    const xs=Math.round((x+SX)/DS),zs=Math.round((z+SZ)/DS),half=Math.ceil(2*radius/DS);
    for(let j=Math.max(1,zs-half);j<=Math.min(SH-2,zs+half);j++)
      for(let i=Math.max(1,xs-half);i<=Math.min(SW-2,xs+half);i++){
        const k=i+j*SW;
        if(!this.wet[k])continue;
        const r2=((i*DS-SX-x)**2+(j*DS-SZ-z)**2)/(radius*radius);
        this.v[k]+=force*(1-r2)*Math.exp(-r2);
      }
  }
  // Damped 2D wave equation, with reflecting walls. Finite differences are
  // substepped independently of display rate (c * dt / dx < 0.5).
  propagate(m,dt){
    const {q,v,wet}=this;
    for(const p of m.impulses)this.splash(p.x,p.z,p.force,p.radius);
    m.impulses.length=0;
    const drive=Math.sin(m.travelYaw)*m.side;
    const lateral=-Math.cos(m.travelYaw)*m.side;
    const shake=bound(Math.abs(m.accel)+Math.abs(m.side),0,9500);
    // The cross section supplies most of the bulk tilt. Impacts also send
    // circular wave packets back from the wall instead of a rigid pivot.
    if(shake>1250 && m.time>=(this.nextWave||0)){
      const sign=lateral<0?-1:1;
      const z=67*Math.cos(m.time*5.72);
      this.splash(sign*102,z,shake*.043,26);
      this.splash(-sign*91,-z,-shake*.032,20);
      this.nextWave=m.time+.12;
    }
    const steps=Math.ceil(dt*100),t=dt/Math.max(1,steps);
    const loss=Math.exp(-1.95*t);
    for(let sub=0;sub<steps;sub++){
      for(let j=1;j<SH-1;j++)for(let i=1;i<SW-1;i++){
        const k=j*SW+i;
        if(!wet[k]){v[k]=q[k]=0;continue}
        const a=q[k],lap=(wet[k-1]?q[k-1]-a:0)+(wet[k+1]?q[k+1]-a:0)
          +(wet[k-SW]?q[k-SW]-a:0)+(wet[k+SW]?q[k+SW]-a:0);
        const force=drive*(j*DS-SZ)*.0036+lateral*(i*DS-SX)*.00124;
        v[k]=bound((v[k]+t*(1660*lap-8*a+force))*loss,-570,570);
      }
      for(let i=0;i<q.length;i++)q[i]=bound(q[i]+t*v[i],-32,32);
    }
  }
  update(m){
    const reset=this.generation!==m.generation||this.time>m.time;
    if(!reset && this.time===m.time)return;
    const dt=reset?DT:Math.min(.08,m.time-this.time);
    this.time=m.time;this.generation=m.generation;
    if(reset){this.profile.fill(0);this.v.fill(0);this.q.fill(0);this.nextWave=0}
    this.reconstruct(m,dt,reset);
    this.propagate(m,dt);
    const t=m.time,age=m.swirlAge,volume=bound(m.s.n/480,0,1);
    const spin=age>3?0:Math.min(1,age*3.4)*Math.exp(-1.8*Math.max(0,age-.7));
    const force=bound(m.s.kinetic/123+.24*m.kick,0,1);
    let total=0,n=0;
    for(let i=0;i<SW;i++){
      const x=i*DS-SX,u=bound(x/9+32,0,63.999),ix=u|0;
      const h=this.profile[ix]+(u-ix)*(this.profile[ix+1]-this.profile[ix]);
      for(let j=0;j<SH;j++){
        const z=j*DS-SZ,k=i+j*SW;
        const r2=x*x+z*z;
        let vortex=0;
        if(spin>.001){
          const phase=2*Math.atan2(z,x)+.051*Math.sqrt(r2)-m.direction*age*9;
          vortex=spin*(8*Math.sin(phase)*Math.min(1,r2/1600)-38*Math.exp(-r2/2900));
        }
        const ripple=(.34+force*2.5)*(Math.sin(.074*x+.046*z-4.6*t)+.54*Math.sin(.095*z-.033*x+3.5*t));
        const value=h+volume*(this.q[k]+vortex+ripple);
        this.height[k]=value;
        if(this.wet[k]){total+=value;n++}
      }
    }
    // Redistribute the mean displacement to avoid creating water on a tap.
    const mean=total/Math.max(1,n);
    for(let k=0;k<this.height.length;k++){
      const h=this.height[k]=this.level+bound(this.height[k]-mean,-86,86);
      const encoded=bound(Math.round((h+400)*80),0,65535);
      this.texels[4*k]=encoded>>8;this.texels[4*k+1]=encoded&255;
      this.texels[4*k+2]=Math.min(255,Math.abs(this.v[k])*.93);
      this.texels[4*k+3]=255;
    }
    this.texture.needsUpdate=true;
  }
}
function addBottle(root,stand,mats,shared){
  const group=new THREE.Group();root.add(group);
  const transparent={transparent:true,depthWrite:false};
  function lathe(parent,path,mat,order=0,n=112){
    const points=path.map(([r,y])=>new THREE.Vector2(r,y));
    const m=new THREE.Mesh(new THREE.LatheGeometry(points,n),mat);
    m.renderOrder=order;parent.add(m);return m;
  }
  const glass=(back,lip=0)=>mats.shader(glassGL,{sideFlag:mats.u(back?0:1),edgePart:mats.u(lip)},
    {...transparent,side:back?THREE.BackSide:THREE.FrontSide});
  const wall=[[0,-239],[115,-239],[132,-237],[143,-233],[153,-225],[161,-213],[166,-198],[167,-184],[167,104]];
  for(let i=1;i<=40;i++)wall.push([radiusAt(-104-91*i/40)+11,104+91*i/40]);
  wall.push([47,222],[46,231]);
  lathe(group,wall,glass(true),-7);
  const shell=lathe(group,wall,glass(false),8);
  const lip=glass(false,1);
  lathe(group,[[46,207],[49,208],[53,211],[55,216],[55,235],[54,239],[51,242],
    [45,243],[39,242],[36,240],[35.6,236],[35.6,215],[38,210],[46,207]],lip,9);
  lathe(group,[[0,-239],[118,-239],[136,-235],[147,-230],[154,-222],[150,-218],[138,-222],[122,-229],[0,-228]],lip,5);
  function ring(y,r,wire,mat,order){
    const m=new THREE.Mesh(new THREE.TorusGeometry(r,wire,14,116),mat);
    m.rotation.x=Math.PI*.5;m.position.y=y;m.renderOrder=order;group.add(m);
  }
  ring(238,50,2.1,lip,10);ring(210,46,2,lip,10);ring(-225,148,2.15,lip,9);
  ring(199,47.25,1.38,mats.gold,1);
  const plug=new THREE.Group();group.add(plug);
  lathe(plug,[[0,-38],[31,-38],[34,-35],[36,-8],[38,-5],[42,-4],
    [43,-2],[44,24],[43,27],[40,29],[0,29]],mats.shader(corkGL));
  lathe(plug,[[42.4,1],[43.8,2],[43.8,5],[42.6,6]],mats.gold);
  const body=[[0,-224]];
  for(let i=-224;i<=240;i+=2)body.push([radiusAt(-i),i]);
  const fill=new Slosh();
  const waterMat=(which,side)=>mats.shader(liquidGL,{which:mats.u(which),waveMap:mats.u(fill.texture)},{...transparent,side,forceSinglePass:true});
  const sides=[lathe(group,body,waterMat(0,THREE.BackSide),-5),
               lathe(group,body,waterMat(1,THREE.FrontSide),4)];
  const water=new THREE.PlaneGeometry(2*SX,2*SZ,SW-1,SH-1);
  const p=water.attributes.position, rest=p.array.slice();
  const meniscus=new THREE.Mesh(water,waterMat(2,THREE.DoubleSide));
  meniscus.renderOrder=2;meniscus.frustumCulled=false;group.add(meniscus);
  meniscus.name="Free surface";
  const jet=mats.toy('#61c4d5',.94);
  const droplets=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),jet,2000);
  droplets.frustumCulled=false;stand.add(droplets);
  const spray=mats.shader(optics+`
    void main(){
      vec3 N=normalize(vN),V=normalize(-vP),R=reflect(-V,N);
      float f=pow(1.-sat(dot(N,V)),2.);
      vec3 c=mix(vec3(.42,.92,.99),vec3(.01,.44,.55),f);
      c+=studio(R,.11)*.83+.97*spot(R,key,38.)+.39*spot(R,-rim,6.);
      gl_FragColor=vec4(c,.51+.41*f);
    }`,transparent);
  const splash=new THREE.InstancedMesh(new THREE.SphereGeometry(1,9,6),spray,160);
  splash.frustumCulled=false;splash.renderOrder=3;group.add(splash);
  const tmp=new THREE.Object3D();
  // A sparse subset of markers, lifted to stable depths, makes eddies legible.
  const amount=750,coords=new THREE.BufferAttribute(new Float32Array(amount*3),3);
  const data=new THREE.BufferAttribute(new Float32Array(amount*2),2);
  const cloud=new THREE.BufferGeometry();
  cloud.setAttribute('position',coords);cloud.setAttribute('data',data);
  const bubbles=new THREE.Points(cloud,mats.bubbles);
  bubbles.renderOrder=3;bubbles.frustumCulled=false;group.add(bubbles);
  // Short ribbons through consecutive positions of actual fluid markers.
  // Store by immutable marker id: outflow compacts the simulation arrays.
  const trail=new THREE.BufferGeometry(), trailLength=9;
  const trailPos=new THREE.BufferAttribute(new Float32Array(200*trailLength*6*3),3);
  const history=new Float32Array(200*trailLength*3);
  let frame=0,previousTime=-1;
  trail.setAttribute('position',trailPos);
  const trace=mats.shader(`uniform float strength;
    void main(){gl_FragColor=vec4(.89,1.,.99,strength);}`,
    {strength:mats.u(0)},{...transparent,side:THREE.DoubleSide,forceSinglePass:true});
  const trails=new THREE.Mesh(trail,trace);
  trails.frustumCulled=false;trails.renderOrder=3;group.add(trails);
  function traceWater(s,time) {
    if(time===previousTime)return;
    if(time<previousTime || time-previousTime>.13)frame=0;
    previousTime=time;
    let ct=0;
    const intensity=bound((s.kinetic-12)/230,0,1);
    for(let i=0;i<s.n;i++){
      const id=s.id[i];
      if(id%37)continue;
      const first=(id/37)*trailLength*3;
      const cur=first+3*(frame%trailLength);
      const x=s.x[i],y=-s.y[i];
      history[cur]=x;history[cur+1]=y;
      history[cur+2]=.92*Math.sin(id*1.5723)*Math.sqrt(Math.max(0,(radiusAt(-y)-3)**2-x*x));
      if(!intensity)continue;
      let a=cur;
      for(let j=1;j<=Math.min(frame,trailLength-1);j++){
        const b=first+3*((frame-j)%trailLength);
        const u=history[a],v=history[a+1],w=history[a+2];
        const r=history[b],q=history[b+1],z=history[b+2];
        const L=Math.hypot(r-u,q-v);
        if(L<.07 || L>40 || fill.depth(u,v,w)<0 || fill.depth(r,q,z)<0)break;
        const dx=(q-v)*.49/L,dy=(u-r)*.49/L;
        const f=1-j/trailLength;
        trailPos.setXYZ(ct++,u+dx*f,v+dy*f,w);
        trailPos.setXYZ(ct++,u-dx*f,v-dy*f,w);
        trailPos.setXYZ(ct++,r-dx*f,q-dy*f,z);
        trailPos.setXYZ(ct++,u+dx*f,v+dy*f,w);
        trailPos.setXYZ(ct++,r-dx*f,q-dy*f,z);
        trailPos.setXYZ(ct++,r+dx*f,q+dy*f,z);
        a=b;
      }
    }
    frame++;trace.uniforms.strength.value=.32*intensity;
    trails.visible=ct>0;trail.setDrawRange(0,ct);trailPos.needsUpdate=ct>0;
  }
  function update(m,elapsed){
    group.visible=m.bottle;droplets.visible=m.bottle;
    if(!group.visible)return;
    const s=m.s,pull=m.corkPose();
    if(m.generation!==fill.generation){frame=0;previousTime=-1}
    fill.update(m);
    traceWater(s,m.time);
    plug.position.set(pull.x,-pull.y,0);plug.rotation.z=-pull.a;
    const {nx,ny}=fill;
    shared.normal2.value.set(nx,ny);
    for(const mesh of [...sides,meniscus])mesh.visible=s.n>0;
    for(let i=0;i<p.count;i++){
      const x=rest[i*3],z=-rest[i*3+1],h=fill.height[i];
      p.setXYZ(i,ny*x+nx*h,-nx*x+ny*h,z);
    }
    p.needsUpdate=true;water.computeVertexNormals();
    let n=0,beads=0;
    for(let i=0;i<s.n;i++){
      const id=s.id[i];
      if(id%37 && id%5)continue;
      const x=s.x[i],y=-s.y[i];
      const room=Math.sqrt(Math.max(0,(radiusAt(-y)-3)**2-x*x));
      const z=room*(.92*Math.sin(id*1.5723));
      const depth=fill.depth(x,y,z);
      if(depth< -2 && id%5===0 && beads<160 && s.kinetic>16){
        // These are actual FLIP particles above the smoothed free surface.
        // Thin their number and fade them at the waterline.
        const speed=Math.hypot(s.vx[i],s.vy[i]);
        const r=(.82+1.9*(id%17)/16)*bound((-depth-2)/6,0,1)*bound((speed-35)/120,0,1);
        if(r>.2){
          tmp.position.set(x,y,z);
          tmp.rotation.z=Math.atan2(s.vx[i],s.vy[i]);
          tmp.scale.set(r,r*(1+Math.min(.95,speed*.00135)),r);
          tmp.updateMatrix();splash.setMatrixAt(beads++,tmp.matrix);
        }
      }
      if(id%37 || depth<2)continue;
      coords.setXYZ(n,x,y,z);data.setXY(n,1.4+6.2*Math.abs(Math.sin(id*3.3))**7,id*.7);
      n++;
    }
    splash.count=beads;splash.instanceMatrix.needsUpdate=beads>0;
    cloud.setDrawRange(0,n);coords.needsUpdate=data.needsUpdate=true;
    let j=0;
    for(let i=0;i<m.drops.length && j<2000;i++){
      const d=m.drops[i];if(d.life>.9 || d.y>495)continue;
      tmp.position.set(d.x,-d.y,d.z+Math.sin(i*.785)*2);
      tmp.rotation.z=Math.atan2(d.vx,d.vy);
      tmp.scale.set(d.r*.95,Math.min(12,d.r+.011*Math.hypot(d.vx,d.vy)),d.r);
      tmp.updateMatrix();droplets.setMatrixAt(j++,tmp.matrix);
    }
    droplets.count=j;droplets.instanceMatrix.needsUpdate=true;
  }
  return {update,plug,shell,meniscus,depth:(x,y,z)=>fill.depth(x,y,z)};
}
