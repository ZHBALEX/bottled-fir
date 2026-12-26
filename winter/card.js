// Tiny warm point with a diffraction cross. Sprites remain square at any orbit angle.
function addBeacon(T,parent,y,r,z=0){
  const geo=new T.PlaneGeometry(2*r,2*r);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 p;
      void main(){p=uv*2.-1.;vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
        v.xy+=position.xy;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 p;
      void main(){vec2 q=abs(p);float d=length(q);
        float a=(.41*exp(-4.*d)+exp(-13.*d)*2.25);
        a+=max(0.,1.-sqrt(q.x)-sqrt(q.y)) * 1.8;
        a+=.7*exp(-78.*q.x*q.y-1.45*d);
        gl_FragColor=vec4(vec3(1.,.69,.35)*a*(1.-smoothstep(.6,1.,d)),1.);}`});
  const mesh=new T.Mesh(geo,mat);mesh.position.set(0,y,z);mesh.renderOrder=4;
  parent.add(mesh);return mesh;
}

// Both cards share camera gestures, timing, typography and the GIF capture API.
// No globe, city list or ephemeris is requested by either card.
(async()=>{
  'use strict';
  const T=THREE,el=id=>document.getElementById(id);
  const query=new URLSearchParams(location.search),capture=query.has('gif')&&window!==parent;
  const name=Array.from((new URLSearchParams(location.hash.slice(1)).get('to')||'')
    .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,45).join('');
  const ui=el('scene'),status=el('status');
  if(name){
    el('name').textContent=name;el('message').textContent='Merry Christmas,';
    document.body.classList.add('personal');
  }
  const renderer=new T.WebGLRenderer({canvas:ui,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setClearColor(0x010307);renderer.outputColorSpace=T.SRGBColorSpace;
  const camera=new T.PerspectiveCamera(29,1,.04,65),scene=new T.Scene();
  const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
  const art=await createArtwork({T,scene,renderer,camera,capture});
  let w=0,h=0,density=1,prev=0,raf=0,quality=1,slow=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches&&!capture;
  let yaw=art.yaw,pitch=art.pitch,zoom=1,scale=1,manual=false,extra=false,blend=0;
  let t=query.has('t')?clamp(Number(query.get('t'))||0,0,120):reduced?3:0;
  let play=capture||(!query.has('pause')&&!reduced);
  let lastAction=performance.now();
  function resize(){
    lastAction=performance.now();
    w=ui.clientWidth;h=ui.clientHeight;
    if(!w||!h)return;
    density=capture?1:Math.min(2,Math.max(1.15,devicePixelRatio),Math.sqrt(2950000/w/h))*quality;
    renderer.setPixelRatio(density);renderer.setSize(w,h,false);
    camera.aspect=w/h;
    const middle=Math.min(.45*h,.43*h+Math.max(0,h-w)*.025);
    if(!capture&&w/h<.82){
      const line=middle+Math.min(.385*h,.50*w);
      document.querySelector('.greeting').style.top=Math.min(.805*h,line+16)+'px';
    }else document.querySelector('.greeting').style.top='';
    art.resize?.(w,h,density);
  }
  function draw(dt){
    if(play)t+=dt;
    const easing=capture?1:1-Math.exp(-Math.max(dt,.001)*9);
    blend+=((extra?1:0)-blend)*easing;
    scale+=(zoom-scale)*easing;
    const az=yaw+(manual?0:art.drift(t)),elv=pitch;
    const distance=art.distance;
    const height=Math.max(art.height,art.width/camera.aspect)/scale;
    camera.fov=360/Math.PI*Math.atan(height/(2*distance));
    camera.position.set(Math.sin(az)*Math.cos(elv),Math.sin(elv),Math.cos(az)*Math.cos(elv)).multiplyScalar(distance);
    camera.lookAt(0,0,0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9]=capture?-.13:-.14+clamp((h-w)/h,0,.8)*.05;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    art.frame(t,blend,dt,density);
    renderer.render(scene,camera);
  }
  function replay(){
    t=0;yaw=art.yaw;pitch=art.pitch;zoom=scale=1;manual=false;extra=false;blend=0;
    play=true;status.textContent='';buttons();art.reset?.();
  }
  function buttons(){
    const title=play?'暂停':'继续';
    el('pause').title=title;el('pause').setAttribute('aria-label',title);
    el('playGlyph').setAttribute('d',play?'M8 5v14M16 5v14':'M7 4l12 8-12 8z');
    el('effect').setAttribute('aria-pressed',String(extra));
  }
  function effect(){art.reset?.();extra=!extra;status.textContent=extra?art.note:'';buttons()}
  function pause(){play=!play;buttons()}
  el('effect').onclick=effect;el('pause').onclick=pause;el('replay').onclick=replay;
  const touches=new Map();
  let previousSpan=0,press=null;
  function span(){
    const [p,q]=touches.values();
    return Math.hypot(p.x-q.x,p.y-q.y)||1;
  }
  ui.onpointerdown=e=>{
    press=touches.size?null:[e.clientX,e.clientY];
    ui.setPointerCapture(e.pointerId);ui.classList.add('drag');
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(touches.size===2)previousSpan=span();
    if(!manual)yaw+=art.drift(t);
    manual=true;
  };
  ui.onpointermove=e=>{
    const p=touches.get(e.pointerId);if(!p)return;
    if(press&&Math.hypot(e.clientX-press[0],e.clientY-press[1])>6)press=null;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(touches.size>=2){
      const next=span();zoom=clamp(zoom*next/previousSpan,.74,3.6);previousSpan=next;
    }else{
      yaw-=dx*4.9/Math.min(w,h);pitch=clamp(pitch+dy*3.7/Math.min(w,h),-.95,1.559);
    }
  };
  function up(e){
    touches.delete(e.pointerId);
    if(!touches.size)ui.classList.remove('drag');
    if(press&&e.type==='pointerup'){
      const message=art.tap?.(press[0]/w*2-1,1-press[1]/h*2,t);
      if(message!==undefined){
        status.textContent=message||(extra?art.note:'');
        zoom=1;manual=false;
      }
    }
    press=null;
  }
  ui.onpointerup=ui.onpointercancel=ui.onlostpointercapture=up;
  ui.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0013),.74,3.6)};
  ui.ondblclick=()=>{yaw=art.yaw;pitch=art.pitch;zoom=1;manual=false;art.reset?.();status.textContent=extra?art.note:''};
  window.addEventListener('keydown',e=>{
    if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();pause()}
    if(e.key.toLowerCase()==='r')replay();
    if(e.key.toLowerCase()==='s')effect();
  });
  function render(ms){
    const elapsed=prev?(ms-prev)/1000:0;prev=ms;
    const dt=Math.min(.09,elapsed);
    if(play||ms<lastAction+1800||!elapsed||touches.size)draw(dt);
    slow=elapsed>.042?slow+1:Math.max(0,slow-1);
    if(slow>28&&quality>.7){quality*=.84;slow=0;resize()}
    raf=requestAnimationFrame(render);
  }
  for(const event of ['pointerdown','pointerup','keydown','click','wheel','dblclick']){
    window.addEventListener(event,()=>{lastAction=performance.now()},{passive:true});
  }
  resize();buttons();
  if(capture){
    let index=0;
    window.drawCardFrame=c=>{
      t=index++*.08;draw(0);
      if(renderer.getContext().isContextLost())throw Error('Lost WebGL context');
      c.drawImage(ui,0,0,640,640);
      c.textAlign='center';c.fillStyle='#c7ac80';c.font='13px monospace';
      c.fillText('✦   2 0 2 6   ✦',320,548);
      c.fillStyle='#f1f5fc';c.font='32px Georgia, serif';
      c.fillText(name?'Merry Christmas,':'Merry Christmas',320,name?584:600);
      if(name){c.fillStyle='#eed4a5';c.font='italic 29px Georgia, serif';c.fillText(name,320,621,594)}
    };
  }else{
    new ResizeObserver(resize).observe(ui);
    document.addEventListener('visibilitychange',()=>{
      cancelAnimationFrame(raf);prev=0;
      if(!document.hidden)raf=requestAnimationFrame(render);
    });
    render(0);
  }
  el('loading').hidden=true;
})().catch(e=>{
  console.error(e);
  document.getElementById('loading').textContent='场景加载失败。请检查网络并使用支持 WebGL 2 的浏览器。';
});
