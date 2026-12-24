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
uniform float waterline,waveSize,which;
float boundary(float y){
  if(y>104.)return mix(156.,36.,smoothstep(104.,195.,y));
  return y< -184.?116.+sqrt(max(0.,1600.-(y+184.)*(y+184.))):156.;
}
float distort(vec2 x){
  return waveSize*(sin(.024*x.x+time*4.)*.57+sin(.039*x.y-.023*x.x+time*3.)*.27+
      sin(.057*x.x+.04*x.y-time*6.)*.16);
}
void main(){
  vec3 p=localP;
  vec2 t=vec2(dot(p.xy,vec2(normal2.y,-normal2.x)),p.z);
  float fill=dot(p.xy,normal2)-waterline-distort(t);
  float rad=length(p.xz),w=boundary(p.y);
  if(which<1.5&&fill>0.)discard;
  vec3 V=normalize(-vP),N=normalize(vN);
  vec3 R=reflect(-V,N);
  float f=pow(1.-abs(dot(V,N)),2.6);
  float h=sat((-p.y+171.)/411.);
  float caustic=sin(t.x*.068+.65*time+sin(p.y*.063+time*.45)+p.z*.03)
             +sin(p.y*.115-t.x*.052-time*.65+sin(p.z*.12));
  float fleck=pow(sat(.49+.27*caustic),9.);
  float lip=1.-smoothstep(.0,2.5,abs(fill));
  if(which<.5){
    vec3 c=mix(vec3(.72,.977,.98),vec3(.02,.57,.68),h);
    c*=1.-f*.28;
    c+=.074*fleck+.057*studio(R,.36);
    gl_FragColor=vec4(c,.76+.13*f);
  }else if(which<1.5){
    vec3 c=mix(vec3(.32,.91,.935),vec3(.027,.60,.696),h+.28*f);
    c+=.18*studio(R,.22);
    c=mix(c,vec3(.958,1.,.999),lip);
    gl_FragColor=vec4(c,.034+.27*f+.036*h+lip*.61+.043*fleck);
  }else{
    if(rad>w+.28 || p.y>240. || p.y< -224.)discard;
    float edge=smoothstep(w-3.,w,rad);
    vec3 c=mix(vec3(.06,.692,.753),vec3(.74,.98,.989),.40+.27*sin(.049*t.y)+.18*fleck);
    c+=studio(R,.19)*.29+.17*fleck;
    c=mix(c,vec3(.964,1.,1.),edge);
    gl_FragColor=vec4(c,.245+.24*edge+.072*f);
  }
}`;

// The flow advances in a central section. Render it in a round vessel by
// recovering a volume proxy and surface inclination, then clip the water
// and meniscus against the same lathed wall. No separate 3D pressure grid.
class FillPlane {
  constructor(){
    this.points=[];
    for(let y=-238;y<224;y+=4)
      for(let x=-154;x<=154;x+=4)if(inside(x,y))this.points.push(x,y);
    this.histogram=new Uint16Array(620);
    this.phase=0;this.wave=0;this.level=136;
  }
  update(model,elapsed){
    const s=model.s,a=model.angle,k=1-Math.exp(-12*elapsed);
    let momentum=0;
    for(let i=0;i<s.n;i+=9)momentum+=s.vx[i]*Math.cos(a)-s.vy[i]*Math.sin(a);
    momentum*=9/Math.max(1,s.n);
    const pitch=bound(-model.omega*.075+momentum*.0016,-.44,.44);
    this.phase+=k*(pitch-this.phase);
    const ang=a+this.phase, nx=-Math.sin(ang),ny=Math.cos(ang);
    this.wave+=k*(bound(s.kinetic*.045,0,19)-this.wave);
    // Quantile of the rotated interior area gives an equal-area free surface.
    const h=this.histogram;
    h.fill(0);
    for(let i=0;i<this.points.length;i+=2)
      h[Math.round(310+nx*this.points[i]-ny*this.points[i+1])]++;
    let left=s.n,at=0;
    while(at<h.length-1 && left>h[at])left-=h[at++];
    const height=at-312+4*left/Math.max(1,h[at]);
    this.level+=bound((height-this.level)*Math.min(1,k*2.6),-22,22);
    return [nx,ny];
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
  lathe(group,wall,glass(false),8);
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
  const waterMat=(which,side)=>mats.shader(liquidGL,{which:mats.u(which)},{...transparent,side,forceSinglePass:true});
  const sides=[lathe(group,body,waterMat(0,THREE.BackSide),-5),
               lathe(group,body,waterMat(1,THREE.FrontSide),4)];
  const water=new THREE.PlaneGeometry(600,318,74,40);
  const p=water.attributes.position, rest=p.array.slice();
  const meniscus=new THREE.Mesh(water,waterMat(2,THREE.DoubleSide));
  meniscus.renderOrder=2;meniscus.frustumCulled=false;group.add(meniscus);
  const fill=new FillPlane();
  const jet=mats.toy('#61c4d5',.94);
  const droplets=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),jet,2000);
  droplets.frustumCulled=false;stand.add(droplets);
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
        if(L<.07 || L>40)break;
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
    frame++;trace.uniforms.strength.value=.63*intensity;
    trails.visible=ct>0;trail.setDrawRange(0,ct);trailPos.needsUpdate=ct>0;
  }
  function update(m,elapsed){
    group.visible=m.bottle;droplets.visible=m.bottle;
    if(!group.visible)return;
    const s=m.s,pull=m.corkPose();
    traceWater(s,m.time);
    plug.position.set(pull.x,-pull.y,0);plug.rotation.z=-pull.a;
    if(m.time===0){fill.phase=0;fill.level=136;fill.wave=0}
    const [nx,ny]=fill.update(m,elapsed);
    shared.normal2.value.set(nx,ny);
    shared.waterline.value=fill.level;shared.waveSize.value=fill.wave;
    for(const mesh of [...sides,meniscus])mesh.visible=s.n>0;
    for(let i=0;i<p.count;i++){
      const x=rest[i*3],z=rest[i*3+1],t=m.time;
      const h=fill.level+fill.wave*(.57*Math.sin(.024*x+4*t)+.27*Math.sin(.039*z-.023*x+3*t)
         +.16*Math.sin(.057*x+.04*z-6*t));
      p.setXYZ(i,ny*x+nx*h,-nx*x+ny*h,z);
    }
    p.needsUpdate=true;water.computeVertexNormals();
    let n=0;
    for(let i=0;i<s.n;i++){
      const id=s.id[i];
      if(id%37)continue;
      const x=s.x[i],y=-s.y[i];
      const room=Math.sqrt(Math.max(0,(radiusAt(-y)-3)**2-x*x));
      const z=room*(.92*Math.sin(id*1.5723));
      coords.setXYZ(n,x,y,z);data.setXY(n,1.4+6.2*Math.abs(Math.sin(id*3.3))**7,id*.7);
      n++;
    }
    cloud.setDrawRange(0,n);coords.needsUpdate=data.needsUpdate=true;
    let j=0;
    for(let i=0;i<m.drops.length && j<2000;i++){
      const d=m.drops[i];if(d.life>.9 || d.y>495)continue;
      tmp.position.set(d.x,-d.y,Math.sin(i*.785)*2);
      tmp.rotation.z=Math.atan2(d.vx,d.vy);
      tmp.scale.set(d.r*.95,Math.min(12,d.r+.011*Math.hypot(d.vx,d.vy)),d.r);
      tmp.updateMatrix();droplets.setMatrixAt(j++,tmp.matrix);
    }
    droplets.count=j;droplets.instanceMatrix.needsUpdate=true;
  }
  return {update,plug};
}
