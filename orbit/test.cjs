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
const guest=vm.createContext({AbortController,URL,URLSearchParams,console,atob,location:{hash:'#to=Professor+Dong&pin=41.9028,12.4964&pin=92,0&pin=41.9028,12.4964'}});
vm.runInContext(code[0],guest);
const result=vm.runInContext(code[1].split('const by=id=>')[0]+
 'return {recipient,stations,path:createRoute(),oceanField}})()',guest);
assert.equal(result.recipient,'Professor Dong');
assert.equal(result.stations.length,sites.length+1);
for(const s of result.stations)assert(result.path.ground(s.at).distanceTo(unit(s.lat,s.lon))<1e-7);
for(let i=0;i<50;i++){
  const a=result.oceanField(0,i/50,1),b=result.oceanField(1,i/50,1);
  assert.deepEqual(a,b);
}
const current=(lon,lat)=>result.oceanField((180+lon)/360,(90-lat)/180);
assert.equal(current(-100,40),null);
for(const [lon,lat,u,v] of [[-74,36,1.16,.84],[-140,0,-.58,-.16],[143,35,.1,.12]]){
  const actual=current(lon,lat);
  assert(Math.abs(actual[0]-u)<.008&&Math.abs(actual[1]-v)<.008);
}
console.log('Personalization, optional stops and OSCAR vectors, land mask and antimeridian passed');

// Exercise the generator with inert controls. Never open a real share sheet.
const nodes={};
function element(id){
  return {id,children:[],checked:true,value:id==='who'?'Professor Dong':'',
    append(...list){this.children.push(...list)},replaceChildren(){this.children=[]},
    setAttribute(){},reset(){}};
}
const get=id=>nodes[id]??=element(id);
const maker=fs.readFileSync(__dirname+'/make.html','utf8').split('<script>')[1].split('</script>')[0];
const studio=vm.createContext({URL,URLSearchParams,location:new URL('https://zhbalex.github.io/bottled-fir/orbit/make.html'),
  document:{getElementById:get,createElement:element},setTimeout(){},clearTimeout(){}});
vm.runInContext(fs.readFileSync(__dirname+'/places.js','utf8')+'\n'+maker,studio);
function inspect(){
  context.location=new URL(get('link').value);
  return vm.runInContext(code[1].split('const by=id=>')[0]+
    'return {stations,featuredStop,path:createRoute(),request}})()',context);
}
assert.equal(inspect().stations.length,sites.length);
for(const site of sites){
  get('city').value=[site.lat,site.lon].join(',');
  get('city').onchange();
  assert.equal(inspect().featuredStop.en,site.en);
  assert.equal(inspect().request.get('to'),'Professor Dong');
}
// Only the Earth carries locations. Switching back must restore the original route.
const originalHash=new URL(get('link').value).hash;
for(const style of ['water','aircraft','silver']){
  get(style).onclick();
  const share=new URL(get('link').value);
  const file=style==='silver'?'':style+'.html';
  assert.equal(share.pathname,'/bottled-fir/'+(file?'winter/':'orbit/')+file);
  assert.equal(share.hash,file?'#to=Professor+Dong':originalHash);
  assert.equal(get('routeBox').hidden,!!file);
  assert.equal(get('view').href,share.href);
  assert(new URL(get('email').href).searchParams.get('body').includes(share.href));
  const html=fs.readFileSync(__dirname+'/'+(file||'index.html'),'utf8');
  if(file){
    const standalone=fs.readFileSync(__dirname+'/../winter/'+file,'utf8');
    assert.equal(html.replace('<base href="../winter/">','').replaceAll('\r',''),standalone.replaceAll('\r',''));
    assert(!/orbit\/|globe|dayMap|Santa/i.test(standalone));continue;
  }
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,2);
  new vm.Script(scripts[1][1]);
  assert(html.includes('const edition="'+style+'"'));
  assert(!html.includes('/* GREETING */'));
}
get('reset').onclick();
get('list').children[8].children[1].onclick();
assert.equal(inspect().featuredStop.en,'Charlottesville');
get('none').onclick();
assert.equal(inspect().stations.length,0);
assert(inspect().path.flight(30).length()>1);
get('place').value='Rome';get('lat').valueAsNumber=41.9028;get('lon').valueAsNumber=12.4964;
get('craft').checked=false;
get('add').onsubmit({preventDefault(){},target:get('add')});
const one=inspect();
assert.equal(one.stations.length,1);
assert.equal(one.featuredStop.lat,41.9028);
assert.equal(one.request.get('craft'),'0');
assert(one.path.flight(one.featuredStop.at).length()>1);
assert(new URL(get('email').href).searchParams.get('body').includes(get('link').value));
get('list').children.at(-1).children[2].onclick();
assert.equal(inspect().stations.length,0);
get('reset').onclick();
assert.equal(inspect().stations.length,sites.length);
console.log('Maker selection, highlight, empty and single routes, removal and email payload passed');

// Ensure a changed greeting cannot keep exposing an earlier download.
let revoked;
get('saveGif').hidden=false;
get('saveGif').href='blob:previous';
studio.URL={revokeObjectURL(value){revoked=value}};
vm.runInContext(fs.readFileSync(__dirname+'/export.js','utf8'),studio);
get('gif').invalidate();
assert.equal(revoked,'blob:previous');
assert(get('saveGif').hidden);
const satellites=vm.runInContext(code[1].split('const by=id=>')[0]+
 'return {elements,constellation}})()',context);
context.addEventListener=()=>{};
const group=new context.THREE.Group();
const step=satellites.constellation(group);
step(0,1,300,unit(38,-78),1);
const points=group.children[0],vertices=points.geometry.attributes.position;
assert.equal(vertices.count,satellites.elements.length);
assert(vertices.count>10000&&vertices.array.every(Number.isFinite));
assert.equal(points.material.uniforms.wave.value,.72);
console.log(vertices.count+' orbital positions and GIF invalidation passed');
