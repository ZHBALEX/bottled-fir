'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const env = { Math };
const source = ['fluid','motion'].map(name =>
  fs.readFileSync(path.join(__dirname,'src',name+'.js'),'utf8')).join('\n');
vm.runInNewContext(source+'\nthis.Experiment=Experiment;',env);
const { Experiment } = env;

function advance(m, steps) {
  const {s} = m;
  let bend=0, spin=0, lift=0, speed=0;
  for (let i=0;i<steps;i++) {
    m.step();
    assert.equal(s.n+s.exited,s.initial);
    bend=Math.max(bend,Math.abs(s.bend));
    spin=Math.max(spin,s.rmsCurl);
    speed=Math.max(speed,s.kinetic);
    lift=Math.max(lift,-m.z);
  }
  assert.ok([bend,spin,speed,lift,s.divergence].every(Number.isFinite));
  for (const a of [s.x,s.y,s.vx,s.vy]) assert.ok(a.subarray(0,s.n).every(Number.isFinite));
  return {bend,spin,speed,lift};
}

test('upright water remains still, even with the cork out', t=>{
  const m=new Experiment();
  const rest=advance(m,45);
  m.toggle();
  const open=advance(m,45);
  assert.ok(!m.cork && m.pull>.99);
  assert.equal(m.s.exited,0);
  assert.ok(Math.max(rest.speed,open.speed)<.01);
  t.diagnostic('Max RMS speed = '+Math.max(rest.speed,open.speed).toExponential(3));
});

test('swirling generates vorticity and deflects the fir', t=>{
  const m=new Experiment();
  m.swirl();
  const peak=advance(m,90);
  assert.ok(peak.bend>1 && peak.spin>1);
  assert.equal(m.s.exited,0);
  t.diagnostic('Peak tip deflection = '+peak.bend.toFixed(2)+' units, peak RMS vorticity = '+peak.spin.toFixed(2)+' /s');
});

test('sealed flip and drop conserve all markers', t=>{
  const m=new Experiment();
  m.flip();
  advance(m,160);
  assert.ok(Math.abs(m.angle-Math.PI)<.01);
  m.drop();
  const {lift}=advance(m,130);
  assert.ok(lift>60 && m.z===0);
  assert.equal(m.s.n,m.s.initial);
  assert.equal(m.drops.length,0);
  t.diagnostic('Retained '+m.s.n+'/'+m.s.initial+' markers');
});

test('pouring removes water, resealing stops loss, and refill restores the vessel', t=>{
  const m=new Experiment(), {s}=m;
  m.toggle();
  m.flip();
  advance(m,190);
  const remaining=s.n;
  assert.ok(remaining>0 && remaining<s.initial && m.drops.length>0);
  m.toggle();
  advance(m,120);
  assert.equal(s.n,remaining);
  t.diagnostic('Inverted, then resealed: '+s.exited+' out, '+remaining+' retained, no further loss');
  m.refill();
  assert.ok(m.cork && m.angle===0 && m.drops.length===0);
  assert.equal(s.n,s.initial);
  assert.equal(s.exited,0);
  assert.ok(advance(m,10).speed<.01);
});

test('open, inverted vessel drains the last droplets',()=>{
  const m=new Experiment();
  m.toggle();m.flip();
  advance(m,990);
  assert.equal(m.s.exited,m.s.initial);
  assert.equal(m.s.n,0);
});

// Run the actual inline application, substituting only the platform surfaces.
// Picking and projection use the same camera and 3D meshes as the browser.
function openExhibit(query=""){
  const page=fs.readFileSync(path.join(__dirname,'glass/index.html'),'utf8');
  const scripts=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(v=>v[1]);
  assert.equal(scripts.length,2);
  assert(!/(src|href)="https?:/i.test(page));
  class Elem extends EventTarget{
    classList={add(){},remove(){},toggle(){}};
    style={setProperty(){}};
    children=[];firstElementChild={};lastElementChild={};previousElementSibling={};
    setAttribute(k,v){this[k]=v}
    append(el){this.children.push(el)}
    click(){this.onclick()}
    getContext(){return {}}
  }
  const ids={};
  for(const match of page.matchAll(/\bid="([\w-]+)"/g))ids[match[1]]=new Elem();
  const palette=new Elem();
  const doc=Object.assign(new EventTarget(),{
    body:new Elem(),fullscreenEnabled:true,querySelectorAll:()=>[],
    getElementById:id=>ids[id],querySelector:q=>q==='.pigments'?palette:new Elem(),
    createElement:()=>new Elem()
  });
  let scene,camera,frame,steps=0,now=1;
  const rect={left:180,top:56,width:768,height:880};
  const captures=new Set();
  Object.assign(ids.art,{
    clientWidth:rect.width,clientHeight:rect.height,
    getBoundingClientRect:()=>rect,
    setPointerCapture:id=>captures.add(id),
    hasPointerCapture:id=>captures.has(id),
    releasePointerCapture:id=>captures.delete(id)
  });
  const context=vm.createContext({AbortController,URL,window:Object.assign(new EventTarget(),{location:{href:'file:///glass/index.html'+query}}),document:doc,console,Math,
    performance:{now:()=>now},setTimeout(){},clearTimeout(){},requestAnimationFrame:fn=>{frame=fn;return 1},
    cancelAnimationFrame(){},ResizeObserver:class{observe(){}},devicePixelRatio:1});
  vm.runInContext(scripts[0],context);
  class Renderer {
    setPixelRatio(){}setSize(){}setClearColor(){}setRenderTarget(){}
    getDrawingBufferSize(v){return v.set(rect.width,rect.height)}
    render(s,c){scene=s;camera=c;steps++}
  }
  context.THREE={...context.THREE,WebGLRenderer:Renderer};
  vm.runInContext(scripts[1],context);
  assert.equal(steps,2);assert.equal(palette.children.length,4);
  const group=scene.children[0].children[0];
  function project(x=0,y=0,z=0){
    const p=group.localToWorld(new context.THREE.Vector3(x,y,z)).project(camera);
    return [rect.left+(1+p.x)*rect.width/2,rect.top+(1-p.y)*rect.height/2];
  }
  function pointer(type,id,x,y){
    const e=new Event('pointer'+type,{cancelable:true});
    Object.assign(e,{pointerId:id,pointerType:id===1?'mouse':'touch',
      button:type==='move'?-1:0,buttons:type==='up'||type==='cancel'?0:1,clientX:x,clientY:y});
    Object.defineProperty(e,'timeStamp',{value:now});
    ids.art.dispatchEvent(e);
    if(!e.buttons && captures.delete(id)){
      ids.art.dispatchEvent(Object.assign(new Event('lostpointercapture'),{pointerId:id}));
    }
  }
  function tick(ms=16){now+=ms;steps=0;frame(now);return steps}
  return {scene,camera,group,ids,palette,project,pointer,tick};
}

test('packaged page, 3D geometry, material passes and controls',()=>{
  const {scene,camera,group,ids,palette,tick}=openExhibit();
  const geometries=new Set();
  scene.traverse(o=>{
    if(o.geometry && !geometries.has(o.geometry)){
      geometries.add(o.geometry);
      for(const attr of Object.values(o.geometry.attributes))assert(attr.array.every(Number.isFinite));
    }
  });
  assert(geometries.size>30);
  assert.equal(group.children[0].visible,true);
  const p=camera.position.clone();
  ids.jelly.click();assert.equal(tick(),3,'jelly uses its own interior pass before the tank and glass');
  ids.fir.click();assert.equal(tick(),2,'pine renders behind the refracting front wall');
  ids.spin.click();tick(31);assert(camera.position.distanceTo(p)>.5);
  ids.jelly.click();
  for(const b of palette.children)b.click();
  assert.equal(ids.colour.textContent,'Honey');
  ids.glass.click();tick(21);
  assert.equal(group.children[0].visible,false);
  assert.equal(ids.cork.disabled,true);
  ids.glass.click();ids.cork.click();ids.flip.click();tick(25);
  assert.equal(ids.condition.textContent,'Uncorked');
  assert(group.rotation.z<0);
  for(const name of ['drop','swirl','refill','pause','reset'])ids[name].click();
  tick(15);assert.equal(ids.water.textContent,'Water 100%');
  assert.equal(ids.colour.textContent,'Pine');
  assert(camera.position.distanceTo(p)<1e-5);
  assert.equal(ids.condition.textContent,'Sealed');
});

test('mouse drag moves the bottle, coasts on release and settles',t=>{
  const {camera,group,project,pointer,tick}=openExhibit();
  const home=group.position.clone(),eye=camera.position.clone();
  const [x,y]=project();
  pointer('down',1,x,y);
  for(let i=1;i<=5;i++){
    tick();
    pointer('move',1,x+82*i/5,y-50*i/5);
  }
  tick();
  const held=group.position.clone();
  assert.ok(held.x>home.x+5 && held.y>home.y+3,'grab moves the object right and up');
  assert.ok(camera.position.distanceTo(eye)<.01,'the camera stays still during a grab');
  pointer('up',1,x+82,y-50);
  let peak=held.x;
  for(let i=0;i<5;i++){tick();peak=Math.max(peak,group.position.x)}
  assert.ok(peak>held.x+1,'a fast release preserves lateral momentum');
  for(let i=0;i<80;i++)tick(50);
  assert.ok(group.position.distanceTo(home)<3,'the released bottle returns to its stand');
  t.diagnostic('Position along x: held '+held.x.toFixed(1)+', peak '+peak.toFixed(1)+
    ', settled '+group.position.x.toFixed(1));
});

test('touch drag, cancellation, pinch, background orbit, reset and cork picking',()=>{
  const {ids,camera,group,project,pointer,tick}=openExhibit();
  const home=group.position.clone(),eye=camera.position.clone(),fov=camera.fov;
  const [x,y]=project();
  pointer('down',2,x,y);
  for(let i=1;i<=5;i++){
    tick();
    pointer('move',2,x-16*i,y-8*i);
  }
  tick();
  assert.ok(group.position.x<home.x-5 && group.position.y>home.y+2);
  pointer('cancel',2,x-80,y-40);
  // A cancelled contact must not keep the next gesture in two-finger mode.
  pointer('down',3,205,160);
  pointer('move',3,287,195);
  pointer('up',3,287,195);
  tick(32);
  assert.ok(camera.position.distanceTo(eye)>5,'dragging the background orbits');
  ids.reset.click();tick();
  assert.ok(group.position.distanceTo(home)<.01);
  assert.ok(camera.position.distanceTo(eye)<.01);

  pointer('down',4,x-50,y);
  pointer('down',5,x+50,y);
  pointer('move',4,x-85,y);
  pointer('move',5,x+85,y);
  tick(32);
  assert.ok(camera.fov<fov-1,'spreading fingers zooms in');
  pointer('move',4,x,y-85);
  pointer('move',5,x,y+85);
  tick(32);
  assert.ok(group.rotation.z<-.001,'twisting two fingers tips the bottle');
  pointer('up',4,x,y-85);
  pointer('up',5,x,y+85);
  tick(32);
  assert.ok(group.position.distanceTo(home)<1,'pinching does not throw the bottle');
  ids.reset.click();tick();
  assert.ok(Math.abs(camera.fov-fov)<.01);

  const cork=project(0,250,0);
  pointer('down',6,...cork);tick();
  pointer('up',6,...cork);tick();
  assert.equal(ids.condition.textContent,'Uncorked');
  ids.reset.click();tick();
  assert.equal(ids.condition.textContent,'Sealed');

  const [cx,cy]=cork;
  pointer('down',7,cx,cy);
  pointer('move',7,cx,cy-20);tick();
  assert.equal(ids.condition.textContent,'Sealed','partial pull retains the seal');
  pointer('move',7,cx,cy-66);tick();
  pointer('up',7,cx,cy-66);tick();
  assert.equal(ids.condition.textContent,'Uncorked','lifting the stopper opens the seal');
  for(let i=0;i<8;i++)tick(40); // allow the loose cork to coast into its parking spot
  const [sx,sy]=project(116,257,0);
  pointer('down',8,sx,sy);
  pointer('move',8,cx,cy);tick();
  pointer('up',8,cx,cy);tick();
  assert.equal(ids.condition.textContent,'Sealed','dragging the stopper home reseals the bottle');
});

test('moving a fingertip across the water excites waves without moving the bottle',t=>{
  const {ids,scene,camera,group,project,pointer,tick}=openExhibit();
  const surface=scene.getObjectByName('Free surface').geometry.attributes.position;
  const origin=group.position.clone(),eye=camera.position.clone();
  function waveHeight(){
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<surface.count;i++){
      if(surface.getX(i)**2+surface.getZ(i)**2>130**2)continue;
      const y=surface.getY(i);
      lo=Math.min(lo,y);hi=Math.max(hi,y);
    }
    return hi-lo;
  }
  const rest=waveHeight();
  // Pick a visible patch away from the crown, in front of the centre.
  const [x,y]=project(-88,surface.getY(Math.floor(surface.count/2)),40);
  pointer('down',1,x,y);pointer('up',1,x,y);tick(40);
  assert.ok(waveHeight()>rest+3,'one click sends a ripple through the surface');
  ids.reset.click();tick();
  pointer('down',2,x,y);
  for(let i=1;i<=4;i++){tick();pointer('move',2,x+i*12,y)}
  pointer('up',2,x+48,y);
  tick(40);
  const wake=waveHeight();
  assert.ok(group.position.distanceTo(origin)<1 && camera.position.distanceTo(eye)<.01);
  assert.ok(wake>rest+3,'a fingertip makes ripples above the idle wave range');
  t.diagnostic('Crest to trough: idle '+rest.toFixed(1)+', wake '+wake.toFixed(1));
});

test('glass lighting, dress, direct links and reset use the real scene',()=>{
  const {scene,ids,tick}=openExhibit('?tree=fir&light=glacier');
  const lights=scene.getObjectByName('Holiday lights');
  const surface=scene.getObjectByName('Free surface');
  const style=surface.material.uniforms.style;
  const lenses=[];
  scene.traverse(o=>{if(o.material?.uniforms?.sideFlag?.value===1)lenses.push(o)});
  assert.ok(lenses.length>=2);
  for(const o of lenses){
    assert(o.layers.isEnabled(2));
    assert(!o.layers.isEnabled(0));
    assert(o.material.uniforms.tankImage.value.isTexture);
    assert(o.material.uniforms.style===style);
  }
  assert.equal(lights.visible,false);
  assert.equal(style.value,1);
  assert.equal(ids.fir['aria-pressed'],true);
  ids.festive.click();tick();
  assert(lights.visible);
  for (const [i,key] of ['lagoon','glacier','sunlit','clear'].entries()){
    ids[key].click();tick();
    assert.equal(style.value,i);
    assert.equal(ids[key]['aria-pressed'],true);
  }
  ids.glass.click();assert.equal(tick(),1);
  assert(ids['water-settings'].hidden);
  ids.reset.click();assert.equal(tick(),2);
  assert.equal(style.value,0);
  assert(lights.visible);
  assert.equal(ids['water-settings'].hidden,false);
});
