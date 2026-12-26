const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {firFlow,tankResponse}=require('./field.js');
const read=path=>fs.readFileSync(__dirname+'/'+path,'utf8');
const flow=firFlow();
const basis=vm.runInNewContext(read('tank-modes.js')+';tankBasis');
const sample=tankResponse(basis);
assert.equal(Buffer.from(basis.raw,'base64').length,9*2*basis.n**3);
let error=0,count=0;
const v=new Float64Array(9),k=Math.PI/2;
for(let i=0;i<17;i++)for(let j=0;j<17;j++)for(let l=0;l<17;l++){
  const x=(i-8)*.97/8,y=(j-8)*.97/8,z=(l-8)*.97/8;
  sample(x,y,z,v);
  assert(v.every(Number.isFinite));
  const ref=[Math.cos(k*x)*Math.cosh(k*(y+1))/Math.sinh(2*k),
    Math.sin(k*x)*Math.sinh(k*(y+1))/Math.sinh(2*k),0];
  for(let h=0;h<3;h++){error+=(v[h]-ref[h])**2;count++}
}
const rms=Math.sqrt(error/count);assert(rms<.03);
for(const m of flow.rolls){
  assert.equal(flow.clock(m,0),0);
  for(let i=1;i<=200;i++){
    const t=i*.1,line=flow.mode(m,(i%11+.1)/11);
    const s=flow.clock(m,t);
    assert(s>flow.clock(m,t-.01));
    const p=flow.path(line,t*.23,i*.55,s);
    assert(p.every(x=>Math.abs(x)<.95));
    assert(flow.speed(line,t,1)>0);
    // Constant volume Jacobian on each k-surface, independent of orbital phase.
    const jac=(u,phi)=>{
      const point=(radius,theta,angle)=>flow.point(flow.mode(m,radius),theta,angle);
      const d=.00001;
      const col=n=>{
        const lo=[line.k,u,phi],hi=lo.slice();lo[n]-=d;hi[n]+=d;
        const a=point(...lo),b=point(...hi);return b.map((x,j)=>(x-a[j])/(2*d));
      };
      const [a,b,c]=[col(0),col(1),col(2)];
      return a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]);
    };
    assert(Math.abs(jac(t,1)-jac(1,t))<.000001);
  }
}
for(const entry of ['water','aircraft']){
  const page=read(entry+'.html');
  assert(!/earth|globe|orbit|ephemeris/i.test(page));
  for(const match of page.matchAll(/<script src="([^"]+)"/g)){
    const js=read(match[1].split('?')[0]);new vm.Script(js);
  }
}
console.log('Independent pages, analytic roll coordinates and exact-time update passed. PILOT mode RMS',rms);
