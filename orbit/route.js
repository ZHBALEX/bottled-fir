// East-positive longitude, north-positive latitude. The times are part
// of the artwork, not a timetable or real aircraft position reports.
const RAD=Math.PI/180;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const wrap=(x,n)=>((x%n)+n)%n;
const mix=(a,b,t)=>a+(b-a)*t;

const guides=[[1,43,153],[5,37.1,131.8],[26,23,108],[37,11,86],
  [49,42,39],[55,49,-2],[60,48,-35],[94,44,-160]];
const request=new URLSearchParams(typeof location==='undefined'?'':location.hash.slice(1));
const recipient=Array.from((request.get('to')||'').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,45).join('');
// Extra stops are inserted by least added great-circle distance. Shift
// subsequent events so the rider has time to reach each new beacon.
const keep=request.has("keep")?request.get("keep").split(","):null;
const selectedStops=baseStops.filter((_,i)=>!keep||keep.includes(String(i)));
const stations=selectedStops.filter(row=>row.length===5).map(([name,en,lat,lon,at])=>({name,en,lat,lon,at}));
// Sparse selections still need a gentle Pacific crossing.
if(!stations.some(s=>s.lon<-65))guides.push([72,41,-86],[84,40,-125]);
let duration=100;
function insertStop(name,lat,lon,en=name){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return;
  const p=unitPoint(lat,lon);
  const nodes=[...stations,...guides.map(([at,lat,lon])=>({at,lat,lon}))].sort((a,b)=>a.at-b.at);
  const pts=nodes.map(n=>unitPoint(n.lat,n.lon));
  if(stations.some(n=>unitPoint(n.lat,n.lon).angleTo(p)<.00015))return;
  let cost=Infinity,at=0,delay=0;
  for(let i=0;i<nodes.length;i++){
    const j=(i+1)%nodes.length,a=pts[i],b=pts[j];
    const extra=a.angleTo(p)+p.angleTo(b)-a.angleTo(b);
    if(extra>=cost)continue;
    cost=extra;at=nodes[i].at;delay=Math.max(4,extra*8,6*a.angleTo(p));
  }
  for(const s of stations)if(s.at>at)s.at+=delay;
  for(const g of guides)if(g[0]>at)g[0]+=delay;
  stations.push({name,en,lat,lon,at:at+delay});duration+=delay;
}
for(const [name,en,lat,lon,at] of selectedStops)if(at===undefined)insertStop(name,lat,lon,en);
for(const row of extraStops)insertStop(...row);
for(const pair of request.getAll('pin').slice(0,30)){
  if(/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(pair))insertStop('Guest',...pair.split(',').map(Number));
}
const featured=request.get('focus')??request.get('pin');
const featuredStop=stations.find(s=>[s.lat,s.lon].join(',')===featured);
stations.sort((a,b)=>a.at-b.at).forEach((s,i)=>s.index=i);
const diffTime=(a,b)=>wrap(a-b+duration/2,duration)-duration/2;
function unitPoint(lat,lon){
  const a=lat*RAD,b=lon*RAD,c=Math.cos(a);
  return new THREE.Vector3(c*Math.sin(b),Math.sin(a),c*Math.cos(b));
}
function createRoute(){
  // Guide points keep the flight off the poles and close the loop over
  // the Pacific. Interpolate Cartesian directions to cross the date line.
  const knots=[...guides,...stations.map(s=>[s.at,s.lat,s.lon])].sort((a,b)=>a[0]-b[0]).map(([t,a,b])=>({t,p:unitPoint(a,b)}));
  const count=knots.length;
  const get=i=>knots[wrap(i,count)];
  const time=i=>get(i).t+duration*Math.floor(i/count);
  function slope(i){
    const p=get(i).p,prior=get(i-1).p,next=get(i+1).p;
    const a=p.clone().sub(prior).divideScalar(time(i)-time(i-1));
    const b=next.clone().sub(p).divideScalar(time(i+1)-time(i));
    const s=Math.min(a.length(),b.length());
    return a.normalize().add(b.normalize()).multiplyScalar(.5*s);
  }
  knots.forEach((k,i)=>k.tangent=slope(i));
  function ground(t){
    t=wrap(t,duration);
    let j=0;while(j<count && knots[j].t<=t)j++;
    const a=get(j-1),b=get(j),dt=time(j)-time(j-1),u=(t-time(j-1))/dt;
    const f=u*u*(3-2*u);
    return a.p.clone().lerp(b.p,f).addScaledVector(a.tangent,dt*u*(1-u)**2)
      .addScaledVector(b.tangent,-dt*u*u*(1-u)).normalize();
  }
  function status(t){
    t=wrap(t,duration);
    if(!stations.length)return {phase:0,arrival:0};
    const near=stations.find(s=>Math.abs(diffTime(t,s.at))<1.12);
    const next=stations.find(s=>s.at>t)||stations[0];
    const last=stations[wrap(next.index-1,stations.length)];
    const remaining=wrap(next.at-t,duration);
    const phase=1-remaining/(wrap(next.at-last.at,duration)||duration);
    const arrival=near?Math.cos(diffTime(t,near.at)*Math.PI/2.24)**2:0;
    return {near,next,last,remaining,phase,arrival,focus:near||next};
  }
  function flight(t){
    const {phase,last,next}=status(t);
    const span=next?wrap(next.at-last.at,duration):0;
    const arch=Math.sin(Math.PI*phase)**2;
    return ground(t).multiplyScalar(1.125+(.055+Math.min(.18,span*.009))*arch);
  }
  function focus(t){
    // Keep Santa in the upper half and let the continents drift below.
    const p=ground(t-1.9).add(ground(t+2.1)).addScaledVector(ground(t),2).normalize();
    const lat=clamp(Math.asin(p.y)/RAD-22,-18,30);
    const lon=Math.atan2(p.x,p.z)/RAD;
    const pacific=clamp(1-Math.abs(diffTime(t,0))/12,0,1);
    return {lat,lon:lon-29*pacific*pacific*(3-2*pacific)};
  }
  return {ground,status,flight,focus};
}
