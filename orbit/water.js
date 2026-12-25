// A curved two-dimensional water jet, in units of one branch length.
// As in PILOT, integrate constant line sources analytically in panel coordinates.
// Here the fluid is *inside* a nozzle. Normals point inward and there is no foil.
function createBranchFlow(){
  const center=x=>.61*x*(2-x)-.085*x**5;
  const width=x=>.083+.033*Math.sin(Math.PI*x)**2;
  const panels=[];
  function panel(x,y,X,Y,flux=0,skew=0){
    const length=Math.hypot(X-x,Y-y),tx=(X-x)/length,ty=(Y-y)/length;
    panels.push({x,y,length,tx,ty,flux,skew});
  }
  const sections=48,ends=12;
  const knot=x=>(1-Math.cos(Math.PI*x))*.5;
  for(const side of [-1,1]){
    for(let i=0;i<sections;i++){
      const x=knot(i/sections),X=knot((i+1)/sections),y=center(x)+side*width(x),Y=center(X)+side*width(X);
      if(side<0)panel(x,y,X,Y);else panel(X,Y,x,y);
    }
    const x=side<0?0:1;
    for(let i=0;i<ends;i++){
      const z=side*(2*knot(i/ends)-1),Z=side*(2*knot((i+1)/ends)-1);
      panel(x,center(x)+width(x)*z,x,center(x)+width(x)*Z,-side,-side*(z+Z)/2);
    }
  }
  const tau=2*Math.PI;
  let vx,vy;
  function velocity(p,X,Y){
    const a=X-p.x,b=Y-p.y,s=a*p.tx+b*p.ty,n=b*p.tx-a*p.ty,t=s-p.length;
    const along=.5*Math.log((s*s+n*n)/(t*t+n*n))/tau;
    const normal=Math.atan2(n*p.length,s*t+n*n)/tau;
    vx=p.tx*along-p.ty*normal;
    vy=p.ty*along+p.tx*normal;
  }
  // Interior Neumann problem. Fix the free density by zero net source.
  // The two right-hand sides are through-flow and a zero-flux shear perturbation.
  const N=panels.length;
  const rows=panels.map((p,i)=>{
    const line=new Float64Array(N+3);
    panels.forEach((q,j)=>{
      if(i===j){line[j]=.5;return}
      velocity(q,p.x+.5*p.length*p.tx,p.y+.5*p.length*p.ty);
      line[j]=p.tx*vy-p.ty*vx;
    });
    line[N]=1;line[N+1]=p.flux;line[N+2]=p.skew;return line;
  });
  rows.push(Float64Array.from([...panels.map(p=>p.length),0,0,0]));
  for(let k=0;k<=N;k++){
    let best=k;
    for(let i=k+1;i<=N;i++)if(Math.abs(rows[i][k])>Math.abs(rows[best][k]))best=i;
    [rows[k],rows[best]]=[rows[best],rows[k]];
    const pivot=rows[k][k];
    if(Math.abs(pivot)<1e-11)throw Error('Degenerate branch geometry');
    for(let j=k;j<N+3;j++)rows[k][j]/=pivot;
    for(let i=0;i<=N;i++)if(i!==k){
      const a=rows[i],v=a[k];
      for(let j=k;j<N+3;j++)a[j]-=v*rows[k][j];
    }
  }
  // Cache only two response fields. The render loop never factors a matrix.
  const nx=96,ny=20,stride=4*(nx+1),field=new Float32Array(stride*(ny+1));
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const x=clamp(i/nx,.002,.998),y=center(x)+width(x)*.96*(2*j/ny-1);
    const dst=j*stride+4*i;
    for(let k=0;k<N;k++){
      velocity(panels[k],x,y);
      const a=rows[k][N+1],b=rows[k][N+2];
      field[dst]+=a*vx;field[dst+1]+=a*vy;field[dst+2]+=b*vx;field[dst+3]+=b*vy;
    }
  }
  function sample(x,y,amplitude,skew,out){
    const u=clamp(x,0,.99999)*nx;
    const v=clamp(.5+(y-center(x))/(1.92*width(x)),0,.99999)*ny;
    const i=u|0,j=v|0,a=u-i,b=v-j,m=j*stride+i*4;
    for(let c=0;c<2;c++){
      const l=m+c,r=l+stride;
      const bulk=mix(mix(field[l],field[l+4],a),mix(field[r],field[r+4],a),b);
      const shear=mix(mix(field[l+2],field[l+6],a),mix(field[r+2],field[r+6],a),b);
      out[c]=amplitude*bulk+skew*shear;
    }
  }
  return {sample,center,width,field,panels:N,compatibility:rows[N].slice(N+1)};
}

// A separate, regularized vortex and a weak sink model the roll-up of each jet.
// Only tracers leave the nozzle. No free surface or turbulence closure is assumed.
function createWaterGreeting(){
  const flow=createBranchFlow(),v=[0,0];
  const jets=[],history=19,dt=1/60;
  const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  let seed,frame=-1;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const ink=['#2468a1','#3a9dce','#80dce8','#e5fbff'];
  for(let i=0;i<9;i++)for(const side of [-1,1]){
    const h=i/8;
    const r=.116+.47*h+.024*Math.sin(i*3.97+side);
    const jet={h,side,phase:3.4*i+side*.68,xScale:side*r,yScale:.23+.426*h,
      y:-.808+1.145*h+.019*side*Math.cos(i*2.12),delay:.07+.63*(1-h)+side*.027,groups:[]};
    // Several bands of dye in each inlet, thin bright filaments over dim water.
    for(let g=0;g<4;g++)jet.groups.push(Array.from({length:[44,37,29,12][g]},()=>
      ({trace:new Float32Array(2*history),x:0,y:0,start:0,curl:false,n:0})));
    jets.push(jet);
  }
  function reset(){
    seed=19;frame=0;
    for(const j of jets)for(const group of j.groups)for(const p of group){
      p.start=j.delay+.97*rnd();p.n=0;
    }
  }
  function field(x,y,curl,flux,shear,spin,jet){
    if(!curl){flow.sample(x,y,flux,shear,v);return}
    const dx=x-jet.coreX,dy=y-jet.coreY,r2=Math.max(.005,dx*dx+dy*dy);
    v[0]=(dy*spin-.021*dx)/r2;
    v[1]=(-dx*spin-.021*dy)/r2;
  }
  function step(){
    const t=++frame*dt;
    for(const j of jets){
      const flux=1.81+.33*Math.sin(5*t+j.phase)+.17*Math.cos(9*t+j.h*3);
      const shear=.71*Math.sin(8*t+j.phase),spin=.186+.047*Math.sin(6.2*t+j.phase);
      j.coreX=.994+.037*Math.sin(5.4*t+j.phase);
      j.coreY=.38+.031*Math.cos(6.1*t+j.phase)+.018*Math.sin(j.phase);
      for(let g=0;g<4;g++)for(const p of j.groups[g]){
        if(t<p.start)continue;
        if(!p.n){
          p.x=0;
          const dye=g<2?rnd()*2-1:.73*Math.sin(j.phase+5*t+g)+.17*(rnd()-.5);
          p.y=dye*.074;p.curl=false;p.end=t+1.06+.54*rnd();
        }
        // Explicit midpoint convection. Use fixed steps for live and GIF playback.
        field(p.x,p.y,p.curl,flux,shear,spin,j);
        field(p.x+.5*dt*v[0],p.y+.5*dt*v[1],p.curl,flux,shear,spin,j);
        p.x+=dt*v[0];p.y+=dt*v[1];
        if(!p.curl&&p.x>=1)p.curl=true;
        if(t>p.end||p.curl&&Math.hypot(p.x-j.coreX,p.y-j.coreY)<.031){
          p.n=0;p.start=t+dt;continue;
        }
        const k=2*(p.n++%history);
        p.trace[k]=p.x*j.xScale;
        p.trace[k+1]=j.y+p.y*j.yScale;
      }
    }
  }
  function draw(c,size,age,unit){
    const target=Math.round(age/dt);
    if(frame<0||target<frame)reset();
    while(frame<target)step();
    c.save();c.scale(size,size);
    c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round';
    const release=1-smooth((age-3.40)/1.72);
    // The thin trunk is a stylized feed stream, not an additional flow solve.
    const top=.89-1.74*smooth((age-.04)/.79);
    for(let i=0;i<21;i++){
      c.beginPath();
      for(let k=0;k<=65;k++){
        const y=.89+(top-.89)*k/65;
        const x=(.013+.028*(1-k/65)**3)*Math.sin(y*6+age*3.8+i*4.1)+.007*Math.sin(y*14+age*7+i*.4);
        c.lineTo(x,y);
      }
      c.lineWidth=(.65+i%3*.32)*unit/size;c.strokeStyle=ink[i%4];
      c.globalAlpha=.24*release*smooth(age/.4);c.stroke();
    }
    for(const j of jets){
      const power=smooth((age-j.delay)/.32)*(1-smooth((age-3.26-j.delay*.68)/1.24));
      if(!power)continue;
      for(let g=0;g<4;g++){
        const n=[18,13,9,6][g];
        c.strokeStyle=ink[g];c.lineWidth=[5.6,2.25,1.05,.86][g]*unit/size;
        c.globalAlpha=power*[.17,.32,.59,.91][g];
        c.beginPath();
        for(const p of j.groups[g]){
          if(p.n<2)continue;
          const start=Math.max(0,p.n-n),r=p.trace,k=2*(start%history);
          c.moveTo(r[k],r[k+1]);
          for(let m=start+1;m<p.n;m++){
            const z=2*(m%history);c.lineTo(r[z],r[z+1]);
          }
        }
        c.stroke();
        if(g===3){
          c.globalAlpha=.86*power;c.fillStyle=ink[g];
          c.beginPath();
          for(const p of j.groups[g])if(p.n>1){
            const k=2*((p.n-1)%history),x=p.trace[k],y=p.trace[k+1];
            c.moveTo(x,y);c.arc(x,y,unit*.99/size,0,2*Math.PI);
          }
          c.fill();
        }
      }
    }
    c.restore();
  }
  return draw;
}
