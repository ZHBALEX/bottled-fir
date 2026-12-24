const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const context=vm.createContext({AbortController,URL,console});
const page=fs.readFileSync(__dirname+'/index.html','utf8');
const code=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(code.length,2);
vm.runInContext(code[0],context);
const {path,sites,unit,duration,rider}=vm.runInContext(code[1].split('const by=id=>')[0]+
 'return {path:createRoute(),sites:stations,unit:unitPoint,duration,rider:createRider()}})()',context);
assert.equal(sites.length,7);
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
console.log('7 flyovers, continuous orbit, rider animation and standalone card passed');
