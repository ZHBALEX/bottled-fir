// A vertical section in vessel coordinates, y down. Distances are drawing
// units, time is simulated seconds, velocities are relative to the bottle.
const CELL=8, NX=48, NY=66, N=NX*NY, OX=-192, OY=-272, DT=1/90;
const FULL_LEVEL=104;
const MOUTH=-240, FLOOR=224, RIM=36, WIDTH=312;
const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
const field=()=>new Float32Array(N);
function radiusAt(y) {
  if(y < -195) return RIM;
  if(y < -104) {
    const t=(y+195)/91;
    const k=t*t*(3-2*t);
    return RIM+(156-RIM)*k;
  }
  if(y<=184) return 156;
  return 116+Math.sqrt(Math.max(0,1600-(y-184)**2));
}
function inside(x,y){return y>=MOUTH && y<=FLOOR && Math.abs(x)<radiusAt(y)}
const CROWN=[[-87,2,49],[-41,61,71],[10,118,88],[66,178,102]];
function tipWeight(y) {return Math.pow(bound((214-y)/310,0,1),1.65)}
// Smoothed, *porous* immersed body. Branch bands occupy part of each grid
// cell. Drag is spread over their thickness, so water can pass between needles.
function branchMask(x,y,bend,sway) {
  let r=Math.abs(x-bend*tipWeight(y));
  if(y>215 || y< -102 || r>112) return 0;
  let mask = y>-85 ? bound((11-r)/6,0,1):0;
  for(const [a,b,w] of CROWN) {
    let z=r/w;
    if(z>1.075)continue;
    const edge=a+(b-a)*Math.pow(z,.83) + (x>0?1:-1)*sway*z;
    const t=Math.abs(y-edge);
    mask=Math.max(mask,.83*bound((17-t)/10,0,1)*bound((1.09-z)*8,0,1));
    if(y>edge && y<b)mask=Math.max(mask,.15);
  }
  return mask;
}

class Liquid {
  constructor(){
    // Two material samples across each cell in each dimension.
    for(const k of ['x','y','vx','vy','id','next']) this[k]=new Float32Array(9000);
    for(const k of ['u','v','u0','v0','wu','wv','tmp','p','density','fraction','curl','error','load']) this[k]=field();
    this.type=new Uint8Array(N); // 0 = air, 1 = liquid, 2 = stationary wall
    this.list=new Int32Array(N);
    this.head=new Int32Array(N);
    this.clear();
  }
  clear(){
    this.n=0;
    for(let y=FLOOR-2;y>=-FULL_LEVEL;y-=4)for(let x=-154;x<=154;x+=4){
      if(Math.abs(x)>radiusAt(y)-1.5)continue;
      const i=this.n++;
      this.x[i]=x;this.y[i]=y;this.id[i]=i;
    }
    this.initial=this.n;
    this.exited=0;this.kinetic=0;this.rmsCurl=0;this.divergence=0;this.flux=0;
    this.vx.fill(0);this.vy.fill(0);this.u.fill(0);this.v.fill(0);
    this.p.fill(0);this.curl.fill(0);this.fraction.fill(0);
    this.grid(true);
    for(let i=0;i<this.cells;i++){
      const k=this.list[i];
      this.p[k]=Math.max(0,(OY+((k/NX|0)+1)*CELL+FULL_LEVEL)/CELL)*1180*DT;
    }
    this.prevCork=true;
    this.treespeed=0;this.bend=0;this.sway=0;this.twigSpeed=0;this.coupling=0;
  }
  // Bilinear transfers, used separately for the x and y face lattices.
  scatter(a,w,x,y,value){
    const i=x|0,j=y|0,k=i+NX*j, fx=x-i,fy=y-j;
    const aa=(1-fx)*(1-fy),ab=fx*(1-fy),ba=(1-fx)*fy,bb=fx*fy;
    a[k]+=value*aa;a[k+1]+=value*ab;a[k+NX]+=value*ba;a[k+NX+1]+=value*bb;
    if(!w)return;
    w[k]+=aa;w[k+1]+=ab;w[k+NX]+=ba;w[k+NX+1]+=bb;
  }
  sample(a,x,y){
    const i=x|0,j=y|0,k=i+NX*j,fx=x-i,fy=y-j;
    return (a[k]*(1-fx)+a[k+1]*fx)*(1-fy)+(a[k+NX]*(1-fx)+a[k+NX+1]*fx)*fy;
  }
  at(x,y){
    const a=bound((x-OX)/CELL,1,NX-2),b=bound((y-OY)/CELL,1,NY-2);
    return [this.sample(this.u,a,b-.5),this.sample(this.v,a-.5,b),this.sample(this.curl,a-.5,b-.5)];
  }
  grid(cork){
    const {type,u,v,wu,wv,density,load}=this;
    if(this.prevCork!==cork || !this.wall) {
      this.wall=new Uint8Array(N).fill(2);
      for(let k=NX+1;k<N-NX-1;k++){
        const x=OX+(k%NX+.5)*CELL,y=OY+((k/NX|0)+.5)*CELL;
        if(inside(x,y) || (!cork && y<MOUTH && Math.abs(x)<RIM && y>=MOUTH-16))this.wall[k]=0;
      }
      this.prevCork=cork;
    }
    type.set(this.wall);u.fill(0);v.fill(0);wu.fill(0);wv.fill(0);density.fill(0);
    this.cells=0;
    for(let i=0;i<this.n;i++){
      const x=(this.x[i]-OX)/CELL,y=(this.y[i]-OY)/CELL;
      const k=(x|0)+(y|0)*NX;
      if(type[k]===0){type[k]=1;this.list[this.cells++]=k}
      this.scatter(u,wu,x,y-.5,this.vx[i]);
      this.scatter(v,wv,x-.5,y,this.vy[i]);
      this.scatter(density,null,x-.5,y-.5,.25);
    }
    for(let k=NX;k<N-1;k++){
      if(wu[k])u[k]/=wu[k];
      if(wv[k])v[k]/=wv[k];
      if(type[k]!==1)this.p[k]=0;
      else load[k]=4-(type[k-1]===2)-(type[k+1]===2)-(type[k-NX]===2)-(type[k+NX]===2);
    }
    this.u0.set(u);this.v0.set(v);
  }
  diffuse(a,weight,amount) {
    const b=this.tmp;b.set(a);
    for(let k=NX;k<N-NX;k++){
      if(!weight[k])continue;
      let d=0;
      if(weight[k-1])d+=b[k-1]-b[k];
      if(weight[k+1])d+=b[k+1]-b[k];
      if(weight[k-NX])d+=b[k-NX]-b[k];
      if(weight[k+NX])d+=b[k+NX]-b[k];
      a[k]+=amount*d;
    }
  }
  // Direct-forcing approximation on face samples. The integrated opposite
  // impulse drives a cantilever mode and a faster antisymmetric branch mode.
  immerse(flex,ax,ay,alpha,gravity,enabled=true){
    const {u,v,type,bend,sway,treespeed,twigSpeed}=this;
    let force=0,flutter=0;
    for(let row=21;row<62;row++){
      const y=OY+(row+.5)*CELL, w=tipWeight(y);
      for(let col=3;col<NX-3;col++){
        const k=row*NX+col;
        if(!enabled || type[k]!==1)continue;
        const x=OX+(col+.5)*CELL;
        const mask=branchMask(x,y,bend,sway);
        if(mask<=0)continue;
        const side=bound((x-bend*w)/70,-1,1);
        const f=mask*.32;
        const du=(w*treespeed-u[k])*f,dv=(side*twigSpeed-v[k])*f;
        u[k]+=du;v[k]+=dv;
        force-=du*w;
        flutter-=dv*side;
      }
    }
    this.coupling=force;
    const spring=246-188*flex;
    const inertial=enabled ? .3*ax-38*alpha : 0;
    this.treespeed+=DT*(inertial-spring*bend-6*this.treespeed)+force*.019;
    this.twigSpeed+=DT*(.075*(ay-gravity)-465*sway-7*this.twigSpeed)+flutter*.010;
    this.bend=bound(bend+DT*this.treespeed,-55,55);
    this.sway=bound(sway+DT*this.twigSpeed,-8,8);
    if(Math.abs(this.bend)>=55)this.treespeed*=-.25;
    if(Math.abs(this.sway)>=8)this.twigSpeed*=-.25;
  }
  // Incremental pressure projection. p is pressure times dt/(rho*h).
  // Zero gauge pressure in air. Solid faces are impermeable. The preceding
  // solution is a warm start, especially important for hydrostatic balance.
  project(iterations){
    const {type,u,v,p,list,cells,error,load,density}=this;
    for(let k=NX;k<N;k++){
      if(type[k]===2 || type[k-1]===2)u[k]=0;
      if(type[k]===2 || type[k-NX]===2)v[k]=0;
    }
    let before=0,after=0;
    for(let i=0;i<cells;i++){
      const k=list[i];
      const d=u[k+1]-u[k]+v[k+NX]-v[k];
      before+=d*d;
      error[k]=-d+Math.min(32,Math.max(0,density[k]-1.035)*68);
    }
    for(let sweep=0;sweep<iterations;sweep++){
      for(let i=0;i<cells;i++){
        const k=list[i];
        const rhs=error[k]+p[k-1]+p[k+1]+p[k-NX]+p[k+NX];
        if(load[k])p[k]+=1.77*(rhs/load[k]-p[k]);
      }
    }
    for(let k=NX;k<N;k++){
      if(type[k]!==2){
        if(type[k-1]!==2)u[k]+=p[k-1]-p[k];
        if(type[k-NX]!==2)v[k]+=p[k-NX]-p[k];
      }
      if(type[k]!==1 && type[k-1]!==1)u[k]=0;
      if(type[k]!==1 && type[k-NX]!==1)v[k]=0;
    }
    for(let i=0;i<cells;i++){
      const k=list[i],d=u[k+1]-u[k]+v[k+NX]-v[k];after+=d*d;
    }
    this.before=Math.sqrt(before/Math.max(cells,1))/CELL;
    this.divergence=Math.sqrt(after/Math.max(cells,1))/CELL;
  }
  // Weighted FLIP increments preserve circulation. A smaller PIC term damps
  // unresolved velocity modes. Do not sample across air-only faces.
  transfer(a,old,x,y,delta,particle,pic){
    const i=x|0,j=y|0,k=i+j*NX,fx=x-i,fy=y-j,t=this.type;
    let sum=0,weight=0;
    for(let j=0;j<4;j++){
      const h=k+(j&1)+(j>>1)*NX;
      if(t[h]!==1 && t[h-delta]!==1)continue;
      const f=(j&1?fx:1-fx)*(j&2?fy:1-fy);
      sum+=f*(a[h]-(1-pic)*old[h]);weight+=f;
    }
    return weight>1e-5 ? (1-pic)*particle+sum/weight : particle;
  }
  // One local position correction pass per step limits particle clumping.
  relax(scale){
    const {x,y,next,head}=this;
    head.fill(-1);
    for(let i=0;i<this.n;i++){
      const k=((x[i]-OX)/CELL|0)+((y[i]-OY)/CELL|0)*NX;
      next[i]=head[k];head[k]=i;
    }
    for(let i=0;i<this.n;i++){
      const k=((x[i]-OX)/CELL|0)+((y[i]-OY)/CELL|0)*NX;
      const ix=x[i],iy=y[i];
      for(let m=-NX;m<=NX;m+=NX)for(let q=k+m-1;q<=k+m+1;q++){
        for(let j=head[q];j>i;j=next[j]){
          const a=x[j]-ix,b=y[j]-iy,d=a*a+b*b;
          if(d>=15.2 || d<1e-8)continue;
          const s=(3.899/Math.sqrt(d)-1)*scale*.43;
          x[j]+=a*s;y[j]+=b*s;x[i]-=a*s;y[i]-=b*s;
        }
      }
    }
  }
  collide(cork,onExit){
    const {x,y,vx,vy,id}=this;
    for(let i=this.n-1;i>=0;i--){
      if(y[i]<MOUTH+1.8 && cork){y[i]=MOUTH+1.8;vy[i]=Math.max(0,vy[i])}
      if(y[i]>FLOOR-1.8){y[i]=FLOOR-1.8;vy[i]=Math.min(0,vy[i])}
      let r=radiusAt(y[i])-1.8;
      if(Math.abs(x[i])>r) {
        const sign=Math.sign(x[i]);
        const dr=radiusAt(y[i]+.5)-radiusAt(y[i]-.5);
        const inv=1/(1+dr*dr);
        const proj=Math.max(0,(sign*vx[i]-dr*vy[i])*inv);
        vx[i]-=proj*sign;vy[i]+=proj*dr;
        y[i]=bound(y[i]+(Math.abs(x[i])-r)*dr*inv,MOUTH,FLOOR-1.8);
        x[i]=sign*Math.min(Math.abs(x[i]),radiusAt(y[i])-1.8);
      }
      if(!cork && y[i]<=MOUTH){
        if(onExit)onExit(x[i],MOUTH,vx[i],vy[i],id[i]);
        const j=--this.n;this.exited++;
        x[i]=x[j];y[i]=y[j];vx[i]=vx[j];vy[i]=vy[j];id[i]=id[j];
      }
    }
  }
  measure(){
    let energy=0,enstrophy=0;
    const {list,cells,v,u,curl}=this;
    curl.fill(0);
    for(let i=0;i<cells;i++){
      const k=list[i];
      const c=(v[k+1]+v[k+1+NX]-v[k-1]-v[k-1+NX]
               -u[k+NX]-u[k+NX+1]+u[k-NX]+u[k-NX+1])/(4*CELL);
      curl[k]=c;enstrophy+=c*c;
      energy+=.25*((u[k]+u[k+1])**2+(v[k]+v[k+NX])**2);
    }
    this.kinetic=Math.sqrt(energy/Math.max(1,cells));
    this.rmsCurl=Math.sqrt(enstrophy/Math.max(1,cells));
  }
  step({angle=0,omega=0,alpha=0,accel=0,side=0,gravity=1180,viscosity=.23,flex=.67,
        cork=true,swirl=0,stir=null,tree=true,iterations=25,onExit=null}={}){
    const {x,y,vx,vy}=this,n=this.n;
    const ax=(gravity-accel)*Math.sin(angle)-side*Math.cos(angle);
    const ay=(gravity-accel)*Math.cos(angle)+side*Math.sin(angle);
    // Rotating frame: gravity, imposed vessel acceleration, Euler,
    // centrifugal and Coriolis terms. Angular velocity is positive clockwise.
    const turn=2*omega*DT,ct=Math.cos(turn),st=Math.sin(turn);
    const friction=1-DT*(.16+viscosity*.74);
    for(let i=0;i<n;i++){
      const a=x[i],b=y[i],u=vx[i],v=vy[i];
      let fx=alpha*b+omega*omega*a,fy=-alpha*a+omega*omega*b;
      if(swirl){
        const dy=b-25,f=swirl*18*Math.max(0,1-(a*a+dy*dy)/51000);
        fx-=dy*f;fy+=a*f;
      }
      if(stir){
        const d2=(a-stir.x)**2+(b-stir.y)**2;
        const f=Math.max(0,1-d2/4700)**2*21;
        fx+=f*(stir.u-u);fy+=f*(stir.v-v);
      }
      vx[i]=(u*ct+v*st+fx*DT)*friction;
      vy[i]=(v*ct-u*st+fy*DT)*friction;
    }
    this.grid(cork);
    const nu=viscosity*.184;
    if(nu){this.diffuse(this.u,this.wu,nu);this.diffuse(this.v,this.wv,nu)}
    this.immerse(flex,ax,ay,alpha,gravity*Math.cos(angle),tree);
    // Apply uniform body loads *after* the immersed drag. This permits an
    // exactly motionless tree and fluid in hydrostatic equilibrium.
    for(let k=NX;k<N;k++){
      this.u[k]+=ax*DT; this.v[k]+=ay*DT;
    }
    this.project(iterations);
    const pic=.052+.16*viscosity;
    for(let i=0;i<n;i++){
      const gx=(x[i]-OX)/CELL,gy=(y[i]-OY)/CELL;
      // Isolated droplets below grid resolution slide along the smooth
      // shoulder under gravity instead of pooling on a staircase cell.
      const loose=n<150 && !cork && this.density[(gx|0)+(gy|0)*NX]<.52;
      const a=loose?vx[i]+ax*DT:this.transfer(this.u,this.u0,gx,gy-.5,1,vx[i],pic);
      const b=loose?vy[i]+ay*DT:this.transfer(this.v,this.v0,gx-.5,gy,NX,vy[i],pic);
      const k=1/Math.max(1,Math.sqrt(a*a+b*b)/715);
      vx[i]=a*k;vy[i]=b*k;x[i]+=DT*vx[i];y[i]+=DT*vy[i];
    }
    this.relax(1);
    this.collide(cork,onExit);
    this.flux=.92*this.flux+.08*(n-this.n)/DT;
    this.measure();
  }
}
if(typeof module!=='undefined')module.exports={Liquid,DT,CELL,WIDTH,NX,NY,OX,OY,inside,MOUTH,FLOOR,branchMask,radiusAt};
