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

test('packaged page, 3D geometry, material passes and controls',()=>{
  const page=fs.readFileSync(path.join(__dirname,'index.html'),'utf8');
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
    getElementById:id=>ids[id],querySelector:q=>q==='.palette'?palette:new Elem(),
    createElement:()=>new Elem()
  });
  let scene,camera,frame,steps=0;
  Object.assign(ids.art,{clientWidth:768,clientHeight:880});
  const context=vm.createContext({AbortController,URL,window:new EventTarget(),document:doc,console,Math,
    performance:{now:()=>1},setTimeout(){},clearTimeout(){},requestAnimationFrame:fn=>{frame=fn;return 1},
    cancelAnimationFrame(){},ResizeObserver:class{observe(){}},devicePixelRatio:1});
  vm.runInContext(scripts[0],context);
  class Renderer {
    setPixelRatio(){}setSize(){}setClearColor(){}setRenderTarget(){}
    getDrawingBufferSize(v){return v.set(768,880)}
    render(s,c){scene=s;camera=c;steps++}
  }
  context.THREE={...context.THREE,WebGLRenderer:Renderer};
  vm.runInContext(scripts[1],context);
  assert.equal(steps,2);assert.equal(palette.children.length,4);
  const geometries=new Set();
  scene.traverse(o=>{
    if(o.geometry && !geometries.has(o.geometry)){
      geometries.add(o.geometry);
      for(const attr of Object.values(o.geometry.attributes))assert(attr.array.every(Number.isFinite));
    }
  });
  assert(geometries.size>30);
  const group=scene.children[0].children[0];
  assert.equal(group.children[0].visible,true);
  const p=camera.position.clone();
  ids.spin.click();frame(32);assert(camera.position.distanceTo(p)>.5);
  for(const b of palette.children)b.click();
  assert.equal(ids.colour.textContent,'Honey');
  ids.glass.click();frame(53);
  assert.equal(group.children[0].visible,false);
  assert.equal(ids.cork.disabled,true);
  ids.glass.click();ids.cork.click();ids.flip.click();frame(78);
  assert.equal(ids.condition.textContent,'Uncorked');
  assert(group.rotation.z<0);
  for(const name of ['drop','swirl','refill','pause','reset'])ids[name].click();
  frame(93);assert.equal(ids.water.textContent,'Water 100%');
  assert.equal(ids.colour.textContent,'Pine');
  assert(camera.position.distanceTo(p)<1e-5);
  assert.equal(ids.condition.textContent,'Sealed');
});
