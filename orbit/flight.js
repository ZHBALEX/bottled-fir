const by=id=>document.getElementById(id);
const media=matchMedia('(max-width:900px)');
window.addEventListener('hashchange',()=>location.reload());
if(recipient){
  by('greeting').textContent='Merry Christmas,';
  by('recipient').textContent=recipient;
  document.querySelector('.card').classList.add('personal');
}
function run(maps){
  const T=THREE,stage=by('stage'),canvas=by('world'),hud=by('marks'),back=by('sky');
  const ctx=hud.getContext('2d'),sky=back.getContext('2d');
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  const camera=new T.OrthographicCamera(-2,2,2,-2,.1,11);
  camera.position.z=5;
  const scene=new T.Scene(),globe=makeGlobe(maps),rider=createRider(),path=createRoute();
  scene.add(globe.body,rider.root);
  const swarm=request.get('craft')==='0'?null:constellation(globe.spin);
  let w,h,cx,cy,radius,scale,unit,small,ratio,quality=1,slow=0;
  const params=new URL(location.href).searchParams;
  const exporting=params.has('gif') && parent!==window;
  const destination=featuredStop||stations[0];
  const opening=exporting&&destination?destination.at-1.1:featuredStop?featuredStop.at-1.5:0;
  let now=0,t=wrap(params.has('t')?Number(params.get('t'))||0:opening,duration);
  let tracking=true,play=!params.has('pause');
  let zoom=1,zoomGoal=1,force=0,fv=0,vy=0,vx=0;
  function aim(){
    const v=path.focus(t);
    if(!destination)return v;
    const age=diffTime(t,destination.at);
    // Make headroom as the branches gather, then return to the flyover.
    const rise=clamp((age+.25)/1.95,0,1)*clamp((5.6-age)/1.6,0,1);
    const lift=swarm?rise*rise*(3-2*rise):0;
    const blend=featuredStop?clamp((8-Math.abs(age))/2,0,1):lift;
    v.lon+=(wrap(destination.lon-v.lon+180,360)-180)*blend;
    v.lat=mix(v.lat,clamp(destination.lat-28-30*lift,-85,85),blend);
    return v;
  }
  const focus=aim();
  const projection=new T.Matrix4(),point=new T.Vector3();
  let dir=-1,bank=0,lastHit=null,pointer=null;
  const contacts=new Map(),dots=[];

  const lit=globe.u;
  const sites=stations.map(s=>unitPoint(s.lat,s.lon).multiplyScalar(1.01));
  const confetti=[];
  for(let j=0;j<94;j++){
    const q=(j*.61803399)%1;
    confetti.push({age:q,a:j*41.15,s:.41+.59*Math.sin(j*19.3)**2});
  }
  function haze(c,x,y,size,color,alpha){
    if(alpha<=0)return;
    const grad=c.createRadialGradient(x,y,0,x,y,size);
    for(const [f,k] of [[0,1],[.16,.7],[.44,.25],[1,0]])
      grad.addColorStop(f,'rgba('+color+','+Math.min(1,alpha*k)+')');
    c.fillStyle=grad;c.fillRect(x-size,y-size,2*size,2*size);
  }
  function dot(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
  }
  function spark(c,x,y,r){
    c.beginPath();c.moveTo(x,y-r);
    c.quadraticCurveTo(x+.06*r,y-.08*r,x+.81*r,y);
    c.quadraticCurveTo(x+.06*r,y+.08*r,x,y+r);
    c.quadraticCurveTo(x-.06*r,y+.08*r,x-.81*r,y);
    c.quadraticCurveTo(x-.06*r,y-.08*r,x,y-r);c.fill();
  }
  function skybox(){
    sky.clearRect(0,0,w,h);
    const halo=sky.createRadialGradient(cx,cy,radius*zoom*.997,cx,cy,radius*zoom*1.19);
    halo.addColorStop(0,'#c1d6ff55');halo.addColorStop(.048,'#93baf52a');halo.addColorStop(.23,'#8cb0e50a');halo.addColorStop(1,'#00000000');
    sky.fillStyle=halo;sky.fillRect(0,0,w,h);
  }
  function resize(){
    w=stage.clientWidth;h=stage.clientHeight;small=media.matches;
    const landscape=h<506&&w>h;
    cx=w*.5;cy=h*.456;
    radius=Math.min(w*.409,h*.347);
    ratio=exporting?1:Math.min(2,Math.max(1.12,devicePixelRatio),Math.sqrt(3900000/w/h));
    renderer.setPixelRatio(ratio*quality);renderer.setSize(w,h,false);
    for(const c of [ctx,sky]){
      c.canvas.width=Math.round(w*ratio);c.canvas.height=Math.round(h*ratio);
      c.setTransform(ratio,0,0,ratio,0,0);
    }
    skybox();
  }
  function project(p){
    point.copy(p).applyMatrix4(projection);
    const {x,y,z}=point;
    return {x:cx+x*scale,y:cy-y*scale,z,visible:z>=0||x*x+y*y>1.09};
  }
  function pose(dt){
    if(tracking){
      const goal=aim();
      const f=1-Math.exp(-dt*5.4);
      focus.lon+=f*(wrap(goal.lon-focus.lon+180,360)-180);
      focus.lat=mix(focus.lat,goal.lat,f);
    }else if(!contacts.size){
      focus.lon+=vx*dt;focus.lat=clamp(focus.lat+vy*dt,-83,83);
      const drag=Math.exp(-6*dt);vx*=drag;vy*=drag;
    }
    if(Math.abs(zoom-zoomGoal)>.0001){zoom=mix(zoom,zoomGoal,1-Math.exp(-dt*10));skybox()}scale=radius*zoom;
    unit=clamp(scale/310,.7,1.45);
    for(let i=0;i<4;i++){
      fv+=(-154*force-6.7*fv)*dt/4;
      force=clamp(force+fv*dt/4,-.135,.135);
    }
    lit.clock.value=now;globe.ocean.update(now);
    lit.bounce.value=Math.abs(force)*8;
    lit.pixels.value=scale*ratio*quality*.013;
    globe.body.scale.set(1+.58*force,1-force,1+.46*force);
    globe.spin.rotation.set(focus.lat*RAD,-focus.lon*RAD,0,'XYZ');
    globe.body.updateMatrixWorld(true);
    projection.copy(globe.spin.matrixWorld);
    // Subsolar point from fractional year and the equation of time (UTC).
    const d=new Date(),hours=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600;
    const year=d.getUTCFullYear(),start=Date.UTC(year,0,1);
    const a=2*Math.PI*(d.getTime()-start-43200000)/(Date.UTC(year+1,0,1)-start);
    const {sin,cos}=Math;
    const dec=.006918-.399912*cos(a)+.070257*sin(a)-.006758*cos(2*a)+.000907*sin(2*a)-.002697*cos(3*a)+.00148*sin(3*a);
    const eq=229.18*(.000075+.001868*cos(a)-.032077*sin(a)-.014615*cos(2*a)-.040849*sin(2*a));
    lit.solar.value.copy(unitPoint(dec/RAD,180-15*hours-eq/4)).applyQuaternion(globe.spin.quaternion);
    camera.left=-cx/scale;camera.right=(w-cx)/scale;
    camera.top=cy/scale;camera.bottom=(cy-h)/scale;
    camera.updateProjectionMatrix();
  }
  function moveSanta(dt,status){
    const loc=path.flight(t),obj=rider.root;
    const pos=project(loc),ahead=project(path.flight(t+.09)),prior=project(path.flight(t-.09));
    const dx=ahead.x-prior.x,dy=ahead.y-prior.y;
    if(Math.abs(dx)>.32)dir=Math.sign(dx);
    const ang=clamp(Math.atan2(-dy*dir,Math.abs(dx)),-.49,.49);
    bank=mix(bank,ang,1-Math.exp(-6.7*dt));
    const size=Math.min(scale*.071+5,(small?26:38)*zoom**.83);
    const lift=(3*Math.sin(2.83*now)+2*Math.cos(1.21*now))*unit;
    obj.position.copy(loc).applyMatrix4(projection);
    obj.position.y+=lift/scale;
    obj.scale.set(size/scale*dir,size/scale,size/scale);
    obj.rotation.set(-.09,.08*Math.cos(1.15*now),bank+.043*Math.cos(now*2.8),'ZXY');
    obj.visible=pos.visible;
    rider.update(now,status.arrival);
    pos.y-=lift;pos.size=size;
    return pos;
  }
  function comet(santa){
    // Sample the same 3D trajectory as the rider, retaining the tail in
    // Earth space as the camera moves. Particles spread and cool with age.
    const length=4.9,pts=[];
    let distance=0;
    for(let j=0;j<=105;j++){
      const p=project(path.flight(t-j*length/105));
      if(j)distance+=Math.hypot(p.x-pts[j-1].x,p.y-pts[j-1].y);
      p.d=distance;pts.push(p);
    }
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';
    for(let j=1;j<pts.length;j++){
      const p=pts[j],q=pts[j-1];
      if(!p.visible||!q.visible||p.d<santa.size*.53)continue;
      const strength=(1-j/pts.length)**.68;
      ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
      for(const [size,k,color] of [[9,.05,'#ff7221'],[4,.11,'#ff842e'],[1.3,.66,'#ffc266'],[.8,.88,'#fff6cb']]){
        ctx.lineWidth=size*(.19+.81*strength)*unit;ctx.strokeStyle=color;
        ctx.globalAlpha=k*strength;ctx.stroke();
      }
    }
    for(const {a,age,s} of confetti){
      const u=wrap(age+now*.097,1),p=pts[Math.floor(u*104)];
      if(!p.visible||p.d<santa.size*.49)continue;
      const spread=(4+u*22)*unit*(.44+s);
      const x=p.x+spread*Math.cos(a+u*4),y=p.y+spread*Math.sin(a)+7*u;
      const power=(1-u)*(.64+.36*Math.cos(a+now*5));
      ctx.globalAlpha=power;
      dot(ctx,x,y,(.32+.78*s)*unit,'#ffb548');
      if(s>.88){haze(ctx,x,y,6*unit,'255,131,40',.55);ctx.fillStyle='#ffd98b';spark(ctx,x,y,4.6*unit)}
    }
    if(santa.visible){
      const x=santa.x+dir*santa.size*.94*Math.cos(bank),y=santa.y-dir*santa.size*.94*Math.sin(bank);
      ctx.globalAlpha=.72;haze(ctx,x,y,13*unit,'255,162,45',.9);
    }
    ctx.restore();
  }
  function cities(status,santa){
    const projected=sites.map(project),occupied=[];
    dots.length=0;
    for(const s of stations){
      const p=projected[s.index],on=s===status.focus;
      if(p.z<.04)continue;
      dots.push({x:p.x,y:p.y,s});
      const pulse=.6+.4*Math.sin(now*3.1+s.index*2.9);
      const special=s===featuredStop;
      const nearby=featuredStop&&!special&&sites[s.index].distanceTo(sites[featuredStop.index])*scale<23;
      const size=unit*(nearby?.34:special?1.28+.13*pulse:on?.91:.6);
      if(special){
        circle(p.x,p.y,unit*10,.89);
        circle(p.x,p.y,unit*(16+pulse*4),.25+.22*pulse);
      }
      ctx.save();ctx.globalCompositeOperation='lighter';
      haze(ctx,p.x,p.y,(20+6*pulse)*size,'255,127,29',.65);
      haze(ctx,p.x,p.y,8*size,'255,180,53',1.);
      dot(ctx,p.x,p.y,2.66*size,'#fffadd');
      ctx.fillStyle='#ffe093';spark(ctx,p.x,p.y,(7+pulse*3)*size);
      ctx.restore();
      if(on&&!special&&!nearby){
        const q=wrap(now*.65,1);
        circle(p.x,p.y,unit*(8+q*11),1-q);
      }
      const age=diffTime(t,s.at);
      if(!nearby&&age>0&&age<2.25){
        const q=age/2.25;
        circle(p.x,p.y,(9+68*(1-(1-q)**2))*unit,1-q);
        for(const {s:mag,a} of confetti.slice(0,6)){
          const reach=unit*mag*(16+69*(1-(1-q)**2));
          ctx.fillStyle='rgba(255,211,124,'+(1-q)+')';
          spark(ctx,p.x+Math.cos(a)*reach,p.y+Math.sin(a)*reach+q*q*23,(1-q)*5);
        }
      }
    }
  }
  function circle(x,y,r,a){
    ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);
    ctx.lineWidth=1.25;ctx.strokeStyle='rgba(255,215,137,'+a+')';ctx.stroke();
  }
  function setTracking(value){tracking=value;vx=vy=0}
  function choose(s){t=s.at-1.65;setTracking(true);play=true;zoomGoal=1}
  function span(){
    const [a,b]=contacts.values();return Math.max(3,Math.hypot(a.x-b.x,a.y-b.y));
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;

    const x=e.clientX,y=e.clientY;
    canvas.setPointerCapture(e.pointerId);contacts.set(e.pointerId,{x,y});
    if(contacts.size===1)pointer={x,y,x0:x,y0:y,time:e.timeStamp};
    else if(contacts.size===2)pointer={span:span(),zoom:zoomGoal};
    canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove',e=>{
    const x=e.clientX,y=e.clientY;
    if(!contacts.has(e.pointerId)||!pointer){
      if(e.pointerType==='mouse')canvas.style.cursor=dots.some(p=>Math.hypot(p.x-x,p.y-y)<14)?'pointer':'';
      return;
    }
    contacts.set(e.pointerId,{x,y});
    const p=pointer;
    if(p.span){
      if(contacts.size>=2)zoomGoal=clamp(p.zoom*span()/p.span,.71,2.2);
      return;
    }
    const dt=clamp((e.timeStamp-p.time)/1000,.008,.09);
    if(!p.moved&&Math.hypot(x-p.x0,y-p.y0)<4)return;
    if(!p.moved){p.moved=true;setTracking(false);fv=.43}
    const dx=(p.x-x)*65/scale,dy=(y-p.y)*65/scale;
    focus.lon+=dx;focus.lat=clamp(focus.lat+dy,-83,83);
    vx=mix(vx,clamp(dx/dt,-240,240),.55);vy=mix(vy,clamp(dy/dt,-150,150),.55);
    p.x=x;p.y=y;p.time=e.timeStamp;
  });
  function release(e){
    if(!contacts.delete(e.pointerId))return;
    const p=pointer;
    if(p&&!p.span&&e.type==='pointerup'){
      if(!p.moved){
        const distance=q=>Math.hypot(q.x-p.x,q.y-p.y);
        const site=dots.sort((a,b)=>distance(a)-distance(b)).find(q=>distance(q)<15);
        if(site)choose(site.s);
        else if(Math.hypot(p.x-cx,p.y-cy)<scale*1.12){
          fv=1.33;lastHit={x:p.x,y:p.y,start:performance.now()};
        }
      }else if(e.timeStamp-p.time>85)vx=vy=0;
    }
    if(!contacts.size){pointer=null;canvas.classList.remove('drag')}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();zoomGoal=clamp(zoomGoal*Math.exp(-e.deltaY*.0013),.71,2.2);
  },{passive:false});
  canvas.ondblclick=()=>{setTracking(true);zoomGoal=1};
  window.addEventListener('keydown',e=>{
    if(e.key===' '){e.preventDefault();play=!play}
    if(e.key==='r'){t=opening;now=0;setTracking(true);zoomGoal=1;play=true}
    if(e.key==='f'){setTracking(!tracking);zoomGoal=1}
  });
  let seed=756;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
  const particles=[];
  // Staggered branch streamlines, alternating around the trunk.
  for(let j=0;j<19;j++){
    const h=j/18,dir=j%2?1:-1;
    for(let k=0;k<4;k++){
      for(let n=0;n<15+32*h;n++){
        const a=(n+rand())/(15+32*h);
        particles.push({x:dir*(.035+.65*h)*a*(1-.14*k),y:-.84+1.19*h+(.14+.20*h)*Math.sin(a*2.15)+.031*k,branch:a});
      }
    }
  }
  for(let n=0;n<75;n++)particles.push({x:(rand()-.5)*.036,y:n/43-.86});
  for(const p of particles){
    p.seed=rand();p.u=rand()*6.283;p.side=p.x<0?-1:1;
    p.amp=.38+.62*rand();p.id=-1;
  }
  const cloud=globe.spin.children.find(o=>o.isPoints),v3=new T.Vector3();
  function pineGreeting(){
    const age=destination?diffTime(t,destination.at):now-1.5;
    if(age<0||age>5.2||!cloud?.visible)return;
    const size=Math.min(scale,radius)*.93,X=cx,Y=cy+size*.14;
    // Suppress bright terrain only while the silver branches are gathering.
    ctx.save();
    ctx.translate(X,Y+.20*size);ctx.scale(.94,1);
    ctx.globalAlpha=.68*ease((age-.65)/1.26)*(1-ease((age-3.13)/1.52));
    const shade=ctx.createRadialGradient(0,0,0,0,0,size*1.12);
    shade.addColorStop(0,'#02050a');shade.addColorStop(.49,'#02050ae0');shade.addColorStop(1,'#02050a00');
    ctx.fillStyle=shade;ctx.fillRect(-2*size,-2*size,4*size,4*size);
    ctx.restore();
    const attr=cloud.geometry.attributes.position;
    if(particles[0]?.id===-1){
      const pool=[[],[]];
      for(let i=0;i<attr.count;i++){
        v3.fromBufferAttribute(attr,i).applyMatrix4(cloud.matrixWorld);
        if(v3.y<.18&&v3.z>.05&&Math.abs(v3.x)>.42)pool[+(v3.x>0)].push(i);
      }
      for(const p of particles){
        const a=pool[+(p.side>0)];
        p.id=a.splice(Math.floor(rand()*a.length),1)[0]??0;
      }
    }
    ctx.save();ctx.globalCompositeOperation='lighter';
    const flow=(p,time)=>{
      const f=ease((time-.52*p.seed)/1.54)*(1-ease((time-3.03-.52*p.seed)/1.58));
      const a=p.u+time*1.16;
      const jitter=.012;
      const u=p.x+jitter*Math.cos(a*2)+.035*Math.sin(4*p.y-time*2);
      const v=p.y+jitter*Math.sin(a*2);
      const dx=v3.x*scale,dy=-v3.y*scale+cy-Y;
      const curl=f*(1-f)*scale;
      return [X+mix(dx,u*size,f)+curl*.40*Math.sin(a+v*4),Y+mix(dy,v*size,f)+curl*(p.side*.52+.42*Math.cos(a+u*4)),f];
    };
    for(const p of particles){
      v3.fromBufferAttribute(attr,p.id).applyMatrix4(cloud.matrixWorld);
      const [x,y,f]=flow(p,age);
      if(f<.002)continue;
      const [xx,yy]=flow(p,age-.052);
      const alpha=p.amp*(.88+.12*Math.sin(age*3+p.u))*Math.sqrt(f);
      ctx.globalAlpha=alpha*.34;
      ctx.strokeStyle='#acc9ef';ctx.lineWidth=unit*.94;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(x,y);ctx.stroke();
      ctx.globalAlpha=alpha;
      dot(ctx,x,y,unit*1.18*(.68+f*.38),p.seed>.958?'#efd3a3':'#d9e7f5');
    }
    {
      ctx.globalAlpha=ease((age-1.6)*2)*(1-ease((age-3)*2));
      const x=X+size*.035*Math.sin(-3.44-age*2),y=Y-.89*size;
      haze(ctx,x,y,19*unit,'255,215,156',.36);ctx.fillStyle='#ffe4ba';spark(ctx,x,y,8*unit);
    }
    ctx.restore();
  }

  let prev=0,raf=0;
  function frame(ms){
    const dt=prev?clamp((ms-prev)/1000,0,.09):0;
    prev=ms;
    if(play){
      t=wrap(t+dt,duration);now+=dt;
    }
    const status=path.status(t);
    pose(dt);
    const santa=moveSanta(dt,status);
    swarm?.(now,ratio*quality,scale,null,-1);
    renderer.render(scene,camera);
    ctx.clearRect(0,0,w,h);
    comet(santa);cities(status,santa);pineGreeting();
    if(lastHit){
      const age=(performance.now()-lastHit.start)/600;
      if(age<1)circle(lastHit.x,lastHit.y,15+80*age,1-age);else lastHit=null;
    }
    if(exporting)return;
    slow=dt>.044?slow+1:Math.max(0,slow-1);
    if(slow>29&&quality>.72){quality*=.84;resize();slow=0}
    raf=requestAnimationFrame(frame);
  }
  // Step an isolated copy at fixed intervals, independent of GPU speed.
  if(exporting){
    resize();
    let tick=1;
    window.drawCardFrame=(c)=>{
      frame(tick);tick+=80;
      if(renderer.getContext().isContextLost())throw Error('WebGL context lost');
      c.fillStyle='#000';c.fillRect(0,0,w,h);
      for(const layer of [back,canvas,hud])c.drawImage(layer,0,0,w,h);
      c.textAlign='center';c.fillStyle='#ae9980';c.font='13px monospace';
      c.fillText('✦   2 0 2 6   ✦',cx,549);
      c.fillStyle='#f3f3f1';c.font='32px Georgia, serif';
      c.fillText(recipient?'Merry Christmas,':'Merry Christmas',cx,recipient?586:600);
      if(recipient){
        c.fillStyle='#e7cfa6';c.font='italic 29px Georgia, serif';
        if(c.measureText(recipient).width>w-46)c.font='italic 21px Georgia, serif';
        c.fillText(recipient,cx,621,w-46);
      }
    };
    return;
  }
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(raf);prev=0;
    pointer=null;contacts.clear();canvas.classList.remove('drag');
    if(!document.hidden)raf=requestAnimationFrame(frame);
  });

  new ResizeObserver(resize).observe(stage);resize();
  frame(0);by('waiting').hidden=true;
}
Promise.all(images.map(url=>new THREE.TextureLoader().loadAsync(url))).then(run).catch(err=>{
  console.error(err);
  by('waiting').textContent='地球无法加载，请使用支持 WebGL 2 的浏览器并开启图形加速。';
});
