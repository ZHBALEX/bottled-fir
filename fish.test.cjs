'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

test('goldfish stay under the moving surface, take cover during a pour and return on refill', t => {
  const ctx = vm.createContext({console, AbortController, URL, Math});
  for (const file of ['vendor/three','src/fluid','src/motion','src/materials','src/habitat','src/bottle3d']) {
    const source = fs.readFileSync(path.join(__dirname,file+'.js'),'utf8');
    vm.runInContext(source,ctx,{filename:file});
  }
  const [m,surface,habitat,update,radiusAt] = vm.runInContext(
    'const tank = new THREE.Group();' +
    '[new Experiment(),new Slosh(),tank,buildHabitat(tank,materialShop({},null)),radiusAt]',ctx);
  const pair = habitat.children.filter(child => child.name.startsWith('Goldfish'));
  assert.equal(pair.length,2);
  const depth = surface.depth.bind(surface);
  const point = new ctx.THREE.Vector3();
  let clearance=Infinity,wall=Infinity,checked=0;
  function frame(inspect=false){
    surface.update(m);
    update(m.time,m.s.bend,m.s.sway,m,depth);
    habitat.updateMatrixWorld(true);
    if(!inspect)return;
    // Validate the animated meshes, including both eyes, dorsal fin and swept
    // tail. A centre-only test would miss a fin sticking out of the water.
    for(const fish of pair) fish.traverseVisible(obj=>{
      if(!obj.isMesh)return;
      const position=obj.geometry.attributes.position;
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld);
        const {x,y,z}=point;
        clearance=Math.min(clearance,depth(x,y,z));
        wall=Math.min(wall,radiusAt(-y)-Math.hypot(x,z));
        checked++;
      }
    });
  }
  frame(true);
  const start=pair.map(f=>f.position.clone());
  m.swirl();
  for(let i=1;i<=90;i++){
    m.step();
    if(i%3===0)frame(i%15===0);
    assert.ok(pair.every(f=>f.visible));
  }
  assert.ok(pair.every((f,i)=>f.position.distanceTo(start[i])>8));
  m.toggle();
  m.flip();
  for(let i=1;i<=450 && m.s.n>.15*m.s.initial;i++){
    m.step();
    if(i%3===0)frame(i%12===0);
  }
  frame();
  assert.ok(m.s.n<.18*m.s.initial);
  assert.ok(pair.every(f=>!f.visible));
  m.refill();
  frame(true);
  assert.ok(pair.every(f=>f.visible));
  assert.ok(checked>0 && clearance>0 && wall>0);
  t.diagnostic(checked+' vertex checks, minimum surface clearance '+clearance.toFixed(2)+', wall clearance '+wall.toFixed(2));
});
