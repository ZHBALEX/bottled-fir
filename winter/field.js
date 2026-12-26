// Axis is +Y. Nondimensional cylindrical coordinates r, y, phi.
// An analytical, reduced basis of toroidal rolls with swirl. Each roll has
// closed meridional sections, swept downwards to form a conifer bough.
// This is a kinematic flow field, not a time-dependent pressure solve.
function firFlow(){
  const {PI,sin,cos,sqrt}=Math,tau=2*PI;
  const rolls=Array.from({length:8},(_,j)=>{
    const b=j/7;
    return {j,R:.14+.638*b,top:.737-1.177*b+.035*Math.sin(Math.PI*b),sag:.142+.192*b,depth:.024+.034*b,
      rate:2.32-.69*b,swirl:(j%3===1?-1:1)*(1.14-.27*b)};
  });
  function mode(m,k){
    // k labels stream surfaces. Both frequencies stay fixed on a surface.
    return {m,k,omega:m.rate*(1.24-.52*k*k),spin:m.swirl*(1.19-.35*k*k)};
  }
  function point(line,u,phi){
    const {m,k}=line;
    const major=m.R*.533,minor=m.R*.453,e=k*minor/major;
    // The cylindrical volume element is proportional to r. Advancing the
    // volume phase u=theta+e*sin(theta) uniformly preserves that measure.
    let th=u-e*sin(u);
    for(let i=0;i<5;i++)th-=(th+e*sin(th)-u)/(1+e*cos(th));
    const r=major+minor*k*cos(th),a=r/m.R;
    const fold=sin(5*phi+2.6*a+m.j*2.13)+.36*sin(9*phi-4.7*a-m.j);
    // Height shear is independent of meridional depth, preserving volume.
    const y=m.top-m.sag*(a**1.52+.04*sin(PI*a))+
      m.depth*(k*sin(th)+a*.5*fold)+.22*m.sag*a**9;
    return [r*cos(phi),y,r*sin(phi)];
  }
  function path(line,u0,phi0,t){
    return point(line,u0+line.omega*t,phi0+line.spin*t);
  }
  function speed(line,u,phi){
    const a=path(line,u,phi,-.0005),b=path(line,u,phi,.0005);
    return 1000*sqrt((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2);
  }
  // Per-roll reduced momentum balance, in modal units:
  // A' + lambda*(A-1) = a*cos(w*t+phase), plus kicks from a tap.
  // Its exact periodic solution integrated in time drives both the dye
  // positions and their moving highlights. Fixed-time seeking is repeatable.
  function clock(m,t){
    const w=2.3-.111*m.j,lambda=1.16+.075*m.j,phase=.62*m.j;
    const s=w*t+phase;
    const response=.43/(w*(lambda*lambda+w*w));
    return t+response*(lambda*(sin(s)-sin(phase))-w*(cos(s)-cos(phase)));
  }
  return {rolls,mode,point,path,speed,clock,tau};
}

// PILOT's three unit responses are evaluated in material coordinates.
// Integrating prescribed modal wall speeds gives a small first-order
// displacement shared by the 3D curves, moving tracers and water surface.
function tankResponse(basis){
  const {n,limit,raw,scale}=basis;
  const bytes=Uint8Array.from(atob(raw),c=>c.charCodeAt(0)),data=new DataView(bytes.buffer);
  const field=new Float32Array(bytes.length/2);
  for(let i=0;i<field.length;i++)field[i]=data.getInt16(2*i,true)/scale;
  const grid=x=>Math.min(n-1.000001,Math.max(0,(x/limit+1)*(n-1)/2));
  const page=n*n*n*3;
  function sample(x,y,z,out,at=0){
    const u=grid(x),v=grid(y),w=grid(z);
    const a=u%1,b=v%1,c=w%1;
    const i=3*((u|0)+n*((v|0)+n*(w|0)));
    for(let k=0;k<9;k++){
      const j=i+page*((k/3)|0)+k%3,t=j+3*n;
      const f=j+3*n*n,g=t+3*n*n;
      out[at+k]=(1-c)*((1-b)*((1-a)*field[j]+a*field[j+3])+b*((1-a)*field[t]+a*field[t+3]))+
                       c*((1-b)*((1-a)*field[f]+a*field[f+3])+b*((1-a)*field[g]+a*field[g+3]));
    }
  }
  return sample;
}
if(typeof module!=='undefined')module.exports={firFlow,tankResponse};
