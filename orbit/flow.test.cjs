const fs=require('node:fs'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const source=fs.readFileSync(__dirname+'/water.js','utf8');
const {createBranchFlow,createWaterGreeting}=new Function(
  'clamp','mix',source+'\nreturn {createBranchFlow,createWaterGreeting}'
)((x,a,b)=>Math.max(a,Math.min(x,b)),(x,y,t)=>x+(y-x)*t);
const flow=createBranchFlow();
assert(flow.field.every(Number.isFinite));
assert(flow.compatibility.every(x=>Math.abs(x)<.001));
const v=[0,0],bulk=[],perturbations=[];
for(let col=1;col<20;col++){
  const x=col/20;
  const integral=(a,b)=>{
    let q=0;
    for(let i=0;i<160;i++){
      const y=flow.center(x)+flow.width(x)*((i+.5)/80-1);
      flow.sample(x,y,a,b,v);q+=v[0];
    }
    return q*2*flow.width(x)/160;
  };
  bulk.push(integral(1,0));perturbations.push(integral(0,1));
  assert(Math.abs(integral(.83,.24)-(.83*bulk.at(-1)+.24*perturbations.at(-1)))<1e-6);
}
const ref=2*flow.width(0),mean=bulk.reduce((a,b)=>a+b)/bulk.length;
const deviation=Math.max(...bulk.map(q=>Math.abs(q-ref)/ref));
const spread=(Math.max(...bulk)-Math.min(...bulk))/mean;
assert(deviation<.06&&spread<.02);
assert(perturbations.every(q=>Math.abs(q)<.02*ref));
console.log({panels:flow.panels,meanFlux:mean,nominal:ref,maxRelativeError:deviation,relativeRange:spread});
const start=performance.now(),draw=createWaterGreeting(),ready=performance.now();
let count=0,sum=0;
function point(x,y){
  if(!(Math.abs(x)<1.3&&Math.abs(y)<1.3))throw Error('Unbounded water tracer');
  count++;sum+=x*y;
}
const stub=()=>{};
const c={save:stub,restore:stub,scale:stub,beginPath:stub,stroke:stub,fill:stub,lineTo:point,moveTo:point,arc:point};
const ms=[];
for(let i=0;i<=310;i++){
  const t=performance.now();draw(c,200,i/60,1);
  if(i>=120&&i<200)ms.push(performance.now()-t);
}
assert(count>100000&&Number.isFinite(sum));
function snapshot(age){sum=0;draw(c,200,age,1);return sum}
const a=snapshot(2.6);
assert.notEqual(a,snapshot(3));
assert.equal(a,snapshot(2.6));
console.log('Node CPU, draw calls stubbed, ms',{setup:ready-start,median:ms.sort((a,b)=>a-b)[40],p95:ms[75]});
