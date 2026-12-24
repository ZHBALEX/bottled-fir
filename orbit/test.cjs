const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const context=vm.createContext({AbortController,URL,URLSearchParams,console});
const page=fs.readFileSync(__dirname+'/index.html','utf8');
const code=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(code.length,2);
vm.runInContext(code[0],context);
const {path,sites,unit,duration,rider}=vm.runInContext(code[1].split('const by=id=>')[0]+
 'return {path:createRoute(),sites:stations,unit:unitPoint,duration,rider:createRider()}})()',context);
assert.ok(sites.length>=11);
for(const s of sites){
  assert(path.ground(s.at).distanceTo(unit(s.lat,s.lon))<1e-8);
  assert.equal(path.status(s.at).near,s);
}
for(let i=0;i<=duration*60;i++){
  const t=i/60;
  assert(path.flight(t).length()>1);
  assert(path.flight(t).distanceTo(path.flight(t-1/60))<.01);
  assert(path.ground(t).distanceTo(path.ground(t+duration))<1e-7);
  rider.update(t,path.status(t).arrival);
}
assert(!/<(header|nav|footer|aside)/.test(page));
console.log(sites.length+' flyovers, continuous orbit, rider animation and standalone card passed');
const guest=vm.createContext({AbortController,URL,URLSearchParams,console,location:{hash:'#to=Professor+Dong&pin=48.8566,2.3522&pin=92,0&pin=48.8566,2.3522'}});
vm.runInContext(code[0],guest);
const result=vm.runInContext(code[1].split('const by=id=>')[0]+
 'return {recipient,stations,path:createRoute(),oceanField}})()',guest);
assert.equal(result.recipient,'Professor Dong');
assert.equal(result.stations.length,sites.length+1);
for(const s of result.stations)assert(result.path.ground(s.at).distanceTo(unit(s.lat,s.lon))<1e-7);
for(let i=0;i<50;i++){
  const a=result.oceanField(0,i/50,1),b=result.oceanField(1,i/50,1);
  assert(Math.hypot(a[0]-b[0],a[1]-b[1])<1e-9);
}
assert.notDeepEqual(result.oceanField(.5,.3,1),result.oceanField(.5,.3,9));
console.log('Personalization, optional stops and periodic animated flow passed');
