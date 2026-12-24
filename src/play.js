const by=id=>document.getElementById(id);
const icons={
  expand:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',
  controls:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2 2 0 1 0-4 0 2 2 0 0 0 4 0M17 17a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
  mouse:'M6 9a6 6 0 1 1 12 0v6a6 6 0 1 1-12 0zM12 7v3',
  pulse:'M1 12h5l3-8 5 16 3-11 2 3h4',
  close:'M5 5l14 14M19 5 5 19',
  info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 11v5M12 7.6V8',
  pause:'M8 5v14M16 5v14', play:'M6 4l13 8-13 8Z',
  swirl:'M2 11c0-5 10-8 16-5 6 3 4 8-3 10-6 1-12-1-10-4 2-4 13-4 12-1 0 1-2 2-5 2m-5 5q4 3 10 0M2 11 1 7m1 4 3-2',
  drop:'M12 2v10m-4-4 4 4 4-4M3 20h18M5 16l-3-2m17 2 3-2M8 16l-2-4m10 4 2-4',
  cork:'M5 6Q10 1 16 2l4 12q-3 6-11 6Zm0 0q4 2 11-4M7 10q6 1 10-4m-6 7v.3m4-2v.4m-1 4v.3',
  flip:'M2.5 12a9 9 0 0 1 17-4M16 8h4V4m1.5 8a9 9 0 0 1-17 4M8 16H4v4M9 12h6',
  bottle:'M9 3h6v3H9zM10 6v2q0 1-2 2t-2 3v6q0 2 2 2h8q2 0 2-2v-6q0-2-2-3t-2-2V6M7 14q2-1 5 0t5 0',
  spin:'M8 6C4 7 2 9 2 12c0 4 7 7 13 6M17 7c3 1 5 3 5 5q0 3-4 5M8 3l3 3-3 3m4 6 3 3-3 3',
  water:'M12 2C9 7 5 11 5 14a7 7 0 0 0 14 0c0-3-4-7-7-12ZM8 14q0 3 3 4',
  reset:'M4 10a8.5 8.5 0 1 1 1 6M4 4v6h6'
};
function icon(key){
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(key==='pause'?2.6:1.6)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
}
document.querySelectorAll('[data-ico]').forEach(el=>el.innerHTML=icon(el.dataset.ico));
const canvas=by('art'),notes=by('notes'),model=new Experiment();
let art,noticeTimer;
function say(text){
  clearTimeout(noticeTimer);by('message').textContent=text;by('message').classList.add('show');
  noticeTimer=setTimeout(()=>by('message').classList.remove('show'),1850);
}
by('about').onclick=()=>notes.showModal();
by('panel-btn').onclick=()=>{
  by('tools').hidden=!by('tools').hidden;
  by('panel-btn').setAttribute('aria-expanded',!by('tools').hidden);
};
by('expand').hidden=!document.fullscreenEnabled;
by('expand').onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{say('Fullscreen unavailable')}
};
function unavailable(){
  canvas.hidden=true;
  by('poster').hidden=false;
  by('tools').hidden=true;
  by('panel-btn').disabled=true;
  by('panel-btn').firstElementChild.textContent='WebGL 2 required';
  by('live').textContent='Still preview';
  by('motion').textContent='Preview';
  document.querySelector('.intro p').textContent='Enable browser graphics acceleration to play.';
}
function start(){
  art=webglView(canvas);
  const {view}=art, home={...view};
  const palette=document.querySelector('.pigments');
  const waters=['lagoon','glacier','sunlit','clear'];
  const trees=['festive','fir','jelly'];
  // Share a view without depending on hosted assets or a router.
  const params=new URL(window.location.href).searchParams;
  const tree=params.get('tree'),light=waters.indexOf(params.get('light'));
  if(trees.includes(tree)){model.jelly=tree==='jelly';model.festive=tree==='festive'}
  if(light>=0)model.glassStyle=light;
  let zoomTarget=1,drag=null,last=0,bank=0,slow=0,lastMeter=0,raf=0;
  const fingers=new Map();
  const pressed=(el,state)=>el.setAttribute('aria-pressed',state);
  const setRange=(id,val,unit)=>{
    const el=by(id);
    el.value=val;el.previousElementSibling.value=val+unit;
    el.style.setProperty('--pct',100*(Number(el.value)-Number(el.min))/(Number(el.max)-Number(el.min))+'%');
  };
  function meter(){
    const s=model.s,percent=Math.round(100*s.n/s.initial);
    by('condition').textContent=!model.bottle?'Unbottled':model.cork?'Sealed':s.n?'Uncorked':'Empty';
    by('species').textContent=model.jelly?'Jelly fir':model.festive?'White pine in lights':'White pine';
    by('water').textContent=model.bottle?'Water '+(s.n&&percent===0?'<1':percent)+'%':'Tree only';
    by('motion').textContent=model.paused?'Paused':model.grip?'Held':model.stopper?'Stopper':s.flux>10 && !model.cork?'Pouring':model.dropAge>=0 || model.z< -1?'Dropping':
      Math.abs(model.omega)>.03?'Tilting':s.kinetic>27?'Swirling':s.kinetic>2 || model.kick>.05?'Settling':'At rest';
  }
  function sync(){
    const m=model;
    document.body.classList.toggle('paused',m.paused);
    for(const [i,b] of [...palette.children].entries())pressed(b,i===m.palette);
    by('colour').textContent=recipes[m.palette][0];
    const selected=m.jelly?'jelly':m.festive?'festive':'fir';
    for(const name of trees)pressed(by(name),name===selected);
    const water=waters[m.glassStyle];
    for(const name of waters)pressed(by(name),name===water);
    by('water-name').textContent=water[0].toUpperCase()+water.slice(1);
    by('water-settings').hidden=!m.bottle;
    by('pigments').hidden=!m.jelly;
    by('subject').textContent=m.jelly?'Jelly':'Pine';
    pressed(by('glass'),m.bottle);pressed(by('spin'),m.auto);pressed(by('pause'),m.paused);pressed(by('cork'),!m.cork);
    by('live').textContent=m.paused?'Paused':'Studio live';
    by('pause').lastElementChild.textContent=m.paused?'Play':'Pause';
    by('pause').firstElementChild.innerHTML=icon(m.paused?'play':'pause');
    by('cork').lastElementChild.textContent=m.cork?'Pull cork':'Recork';
    by('cork').title=m.cork?'Open the bottle (C)':'Close the bottle (C)';
    by('flip').lastElementChild.textContent=Math.abs(m.target)>1.57?'Upright':'Flip over';
    by('cork').disabled=by('refill').disabled=!m.bottle;
    setRange('soft',Math.round(m.flex*100),'%');setRange('angle',Math.round(m.target/RAD),'°');
    meter();
  }
  function poke(){
    model.kick=.94;model.s.treespeed=120;model.s.twigSpeed=92;model.ripple(32,61,-385,24);
  }
  for(const [index,[label,swatch]] of recipes.entries()){
    const b=document.createElement('button');b.style.setProperty('--c',swatch);
    b.innerHTML='<i></i>'+label;b.onclick=()=>{model.palette=index;model.kick=.27;sync()};
    palette.append(b);
  }
  function action(name){
    const m=model;
    if(by(name)?.disabled)return;
    if(!['pause','glass'].includes(name))m.paused=false;
    if(['reset','refill','glass','drop','pause','cork','flip'].includes(name))cancelGesture();
    if(trees.includes(name)){
      m.jelly=name==='jelly';m.festive=name==='festive';m.kick=.19;
      if(!m.jelly)m.palette=0;
    }else if(waters.includes(name))m.glassStyle=waters.indexOf(name);
    else if(name==='reset'){
      m.reset();Object.assign(view,home);zoomTarget=1;
    }else if(name==='cork'){
      m.toggle();
      if(!m.cork && Math.abs(m.angle)<.4)say('Tip or flip the bottle to pour');
    }else if(name==='pause')m.paused=!m.paused;
    else if(name==='glass'){
      m.bottle=!m.bottle;zoomTarget=1;
      if(!m.bottle){m.cork=true;m.pull=0;m.park=null;m.target=0;m.angle=0;m.omega=0;m.drops.length=0}
    }else if(name==='spin')m.auto=!m.auto;
    else if(name==='tap')poke();
    else if(name==='swirl'){m.swirl();if(!m.s.n)poke()}
    else if(name==='flip'){m.flip();zoomTarget=1}
    else if(name==='drop'){m.drop();zoomTarget=1}
    else if(name==='refill'){m.refill();zoomTarget=1}
    if(by(name)){
      by(name).classList.add('on');
      setTimeout(()=>by(name).classList.remove('on'),300);
    }
    sync();
  }
  for(const name of [...trees,...waters,'swirl','drop','flip','cork','spin','refill','glass','reset','pause'])
    by(name).onclick=()=>action(name);
  by('soft').oninput=e=>{model.flex=e.target.valueAsNumber/100;sync()};
  by('soft').onchange=()=>action('tap');
  by('angle').oninput=e=>{
    model.target=e.target.valueAsNumber*RAD;model.paused=false;sync();
  };
  document.addEventListener('keydown',e=>{
    if(notes.open||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.target.matches('input,button') && [' ','Enter','ArrowLeft','ArrowRight'].includes(e.key))return;
    const k=e.key.toLowerCase(),name={s:'swirl',f:'flip',r:'reset',c:'cork',d:'drop',' ':'pause',enter:'tap'}[k];
    if(name){e.preventDefault();if(!e.repeat)action(name)}
    if(k==='arrowleft'||k==='arrowright'){
      e.preventDefault();view.yaw+=k==='arrowleft'?.19:-.19;
    }
    if(k==='arrowup'||k==='arrowdown'){
      e.preventDefault();view.pitch=bound(view.pitch+(k==='arrowup'?.085:-.085),-.55,1.17);
    }
  });
  function pair(){
    const [a,b]=fingers.values();
    return {span:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y)),turn:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  function cancelGesture(){
    model.release(0,0,true);
    model.stopper=null;drag=null;fingers.clear();
    canvas.classList.remove('drag');
  }
  function stirAt(d,dx,dy,dt){
    // Project the stroke onto the water plane. Near eye level the depth
    // component is limited so a few pixels cannot span the whole bottle.
    const ca=Math.cos(d.yaw),sa=Math.sin(d.yaw);
    const dz=dy*d.scale/Math.max(.32,Math.abs(Math.sin(view.pitch)));
    const du=dx*d.scale*ca+dz*sa;
    d.u=bound(d.u+du,-268,268);d.z=bound(d.z+dz*ca-dx*d.scale*sa,-148,148);
    const sn=Math.sin(model.angle),cs=Math.cos(model.angle),u=bound(du/dt,-500,500);
    const x=cs*d.u-sn*d.h,y=-sn*d.u-cs*d.h;
    model.stir={x,y:y+6,u:cs*u,v:-sn*u+bound(dy*d.scale/dt,-200,200),age:0};
    if(d.dist===0 || Math.hypot(d.u-d.lastU,d.z-d.lastZ)>6){
      model.ripple(d.u,d.z,d.dist===0?-370:-Math.min(270,90+Math.abs(u)*.41),18);
      d.lastU=d.u;d.lastZ=d.z;
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    const x=e.clientX,y=e.clientY;
    fingers.set(e.pointerId,{x,y});
    if(fingers.size===2){
      model.release(0,0,true);model.stopper=null;
      const pinch=pair();
      drag={pinch,zoom:zoomTarget,angle:model.target,lastTurn:pinch.turn,turn:0};
    }else if(fingers.size===1){
      const hit=art.pick(x,y,model);
      drag={...hit,x,y,x0:x,y0:y,dist:0,angle:model.target,at:e.timeStamp,vx:0,vy:0};
      if(e.shiftKey)drag.kind='tilt';
      if(drag.kind!=='orbit' && model.paused){model.paused=false;sync()}
      if(model.auto){model.auto=false;sync()}
      if(drag.kind==='cork'){drag.pose=model.corkPose();drag.sealed=model.cork;model.park=null}
      if(drag.kind==='water')stirAt(drag,0,0,DT);
    }
    canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove',e=>{
    if(!fingers.has(e.pointerId)||!drag){
      if(e.pointerType==='mouse')canvas.classList.toggle('hit',model.bottle&&art.corkHit(e.clientX,e.clientY));
      return;
    }
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const d=drag;
    if(d.pinch){
      if(fingers.size>=2){
        const now=pair();
        zoomTarget=bound(d.zoom*now.span/d.pinch.span,.78,2.1);
        const turn=normalAngle(now.turn-d.lastTurn);
        d.turn+=turn;d.lastTurn=now.turn;
        if(Math.abs(d.turn)>.065 || d.twist){
          model.target=bound(d.twist?model.target+turn:d.angle+d.turn,-Math.PI,Math.PI);
          d.twist=true;model.paused=false;sync();
        }
      }
      return;
    }
    const dx=e.clientX-d.x,dy=e.clientY-d.y;
    const tx=e.clientX-d.x0,ty=e.clientY-d.y0;
    const dt=bound((e.timeStamp-d.at)/1000,.004,.12);
    d.x=e.clientX;d.y=e.clientY;d.at=e.timeStamp;d.dist=Math.max(d.dist,Math.hypot(tx,ty));
    const gain=1-Math.exp(-dt*58);
    d.vx+=gain*(dx*d.scale/dt-d.vx);d.vy+=gain*(dy*d.scale/dt-d.vy);
    if(d.dist<3)return;
    if(d.kind==='body'){
      if(!model.grip)model.grab(d.yaw,d.rx,d.ry,bound(d.width*.5-(model.bottle?200:140),70,320),model.bottle?133:93);
      model.drag(tx*d.scale,ty*d.scale/Math.max(.55,Math.cos(view.pitch)));
    }else if(d.kind==='water'){
      stirAt(d,dx,dy,dt);
    }else if(d.kind==='cork'){
      const ca=Math.cos(d.axis),sa=Math.sin(d.axis),dir=Math.cos(d.yaw)<0?-1:1;
      let u=d.pose.x+dir*d.scale*(tx*ca+ty*sa),v=d.pose.y+d.scale*(ty*ca-tx*sa);
      const lift=bound((-v-250+Math.abs(u)*.63)/39,0,1);
      if(d.sealed && !d.free){
        model.pull=lift;
        if(lift>.93){d.free=true;model.cork=false;sync()}
        else{u*=.17*lift;v=-250-39*lift}
      }
      if(!model.cork && Math.abs(u)<54)v=Math.min(-250,v);
      model.stopper={x:bound(u,-184,184),y:bound(v,-320,-213),a:bound(.004*u,-.78,.78)};
    }else if(d.kind==='tilt'){
      model.target=bound(d.angle+tx*5.5/canvas.clientWidth,-Math.PI,Math.PI);sync();
    }else{
      view.yaw-=dx*5.5/canvas.clientWidth;view.pitch=bound(view.pitch+dy*3/canvas.clientHeight,-.55,1.17);
    }
  });
  function end(e){
    if(!fingers.has(e.pointerId))return;
    fingers.delete(e.pointerId);
    const d=drag,up=e.type==='pointerup';
    if(d && !d.pinch){
      if(d.kind==='body'){
        const decay=Math.exp(-Math.max(0,e.timeStamp-d.at-16)/47);
        if(model.grip)model.release(d.vx*decay,d.vy*decay,!up);
        else if(up && d.dist<5)action('tap');
      }else if(d.kind==='cork'){
        const pose=model.stopper;
        model.stopper=null;
        if(!up)model.cork=d.sealed;
        else if(d.dist<4)action('cork');
        else {
          const close=pose&&Math.hypot(pose.x,pose.y+250)<40;
          model.cork=d.sealed?!d.free:!!close;
          model.parkCork(pose);
          if(!model.cork && d.sealed)say('Twist with two fingers or use Flip over');
        }
        sync();
      }
    }
    if(!fingers.size){drag=null;canvas.classList.remove('drag')}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,end);
  window.addEventListener('blur',cancelGesture);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoomTarget=bound(zoomTarget*Math.exp(-.0011*e.deltaY),.78,2.1);
  },{passive:false});
  canvas.addEventListener('dblclick',()=>{Object.assign(view,home);model.rotation=0;zoomTarget=1});
  function frame(now){
    const dt=last?Math.min(.059,(now-last)*.001):DT;
    last=now;
    if(!model.paused&&!notes.open){
      bank+=dt;
      while(bank>=DT){model.step();bank-=DT}
    }
    view.zoom+=(zoomTarget-view.zoom)*(1-Math.exp(-dt*12));
    if(now-lastMeter>115){meter();lastMeter=now}
    art.render(model,dt);
    slow=dt>.042?slow+1:Math.max(0,slow-1);
    if(slow>28){art.adaptive();slow=0}
    raf=requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange',()=>{
    cancelGesture();cancelAnimationFrame(raf);last=0;
    if(!document.hidden)raf=requestAnimationFrame(frame);
  });
  sync();frame(performance.now());
}
try{start()}catch(error){console.error(error);unavailable()}
