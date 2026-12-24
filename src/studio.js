function studioScene(inside,tankImage=null) {
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(29,1,20,3400);
  const stand=new THREE.Group(),root=new THREE.Group(),decor=new THREE.Group();
  scene.add(stand);stand.add(root);root.add(decor);
  const u=v=>({value:v}),vec=THREE.Vector2;
  const colors=recipes.map(r=>r.slice(2).map(srgb));
  const shared={time:u(0),pixels:u(new vec()),pixelScale:u(1),normal2:u(new vec(0,1))};
  const colorKeys=['base','tint','deep','lacquer'];
  colorKeys.forEach((k,i)=>shared[k]=u(colors[0][i].clone()));
  const mats=materialShop(shared,inside);
  const fir=buildFir(root,mats);
  const garden=buildHabitat(decor,mats);
  const bottle=addBottle(root,stand,mats,shared,tankImage);
  // Present the unwarped scene first. Only the outer glass and lip are
  // rendered over it, so the pine and fish are each drawn just once.
  const copy=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mats.shader(`
    varying vec2 tex;
    uniform sampler2D tankImage;
    void main(){gl_FragColor=texture2D(tankImage,tex);}`,
    {tankImage:u(tankImage)},{depthTest:false,depthWrite:false,vertexShader:`
      varying vec2 tex;
      void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}`}));
  copy.frustumCulled=false;copy.layers.set(2);copy.renderOrder=-900;scene.add(copy);
  const shadow=mats.shader(optics+`
    uniform float weight;
    uniform vec2 pixels;
    void main(){
      vec2 p=localP.xy/154.;
      float radius=length(p);
      vec2 pen=p-vec2(.64,-.12);
      float hard=1.-smoothstep(.67,1.04,radius);
      float contact=exp(-2.22*dot(p,p));
      float diffuse=exp(-1.18*dot(pen,pen));
      float shine=smoothstep(.8,1.,radius)*(1.-smoothstep(1.,1.25,radius));
      vec3 c=mix(vec3(.121,.194,.172),vec3(.198,.666,.625),shine*.46);
      float rimRing=band(radius-.94,.052,.08);
      float th=atan(p.y,p.x);
      float l=length((p-vec2(.37,-.16))*vec2(.71,1.));
      float wave=.072*sin(th*4.)-.037*cos(13.*th)+.052*sin(p.x*7.2+2.4*p.y);
      float caustic=band(l-.96+wave,.07,.069)+.57*band(l-.84+.64*wave,.02,.017);
      caustic*=smoothstep(.12,1.26,p.x)*(.8+.26*sin(9.*th+1.3*wave));
      diffuse+=.52*exp(-.88*dot(p-vec2(1.3,-.19),p-vec2(1.3,-.19)));
      c=mix(c,vec3(.13,.35,.29),.26*shine);
      float a=.38*hard+.41*contact+.25*diffuse+.23*rimRing;
      c=mix(c,vec3(1.,1.,.978),sat(caustic*1.07));
      // A shallow viewing angle can carry the transmitted pool off
      // the canvas. Soften its outer edge before it reaches the UI.
      vec2 margin=1.-abs(2.*gl_FragCoord.xy/pixels-1.);
      float fade=smoothstep(.0,.31,margin.x)*smoothstep(.0,.20,margin.y);
      gl_FragColor=vec4(c,fade*weight*sat(a+.29*caustic));
    }`,{weight:u(1)},{transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(950,690),shadow);
  floor.rotation.x=-Math.PI/2;floor.renderOrder=-10;scene.add(floor);
  const view={yaw:-.22,pitch:.185,zoom:1};
  function update(m,dt,w,h){
    const full=m.bottle;
    const center=full?15:-46;
    const distance=1370;
    // Leave headroom for throws without moving the camera under a slow grab.
    const air=bound((-m.z-34)*1.5,0,152);
    const span=Math.max((full?686:480)+air,(full?566:405)*h/w,
      (2*Math.abs(m.x)+(full?428:297))*h/w)/view.zoom;
    camera.fov=Math.atan(.5*span/distance)*360/Math.PI;
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const pitch=view.pitch,yaw=view.yaw+m.rotation;
    camera.position.set(distance*Math.cos(pitch)*Math.sin(yaw),center+distance*Math.sin(pitch),
                        distance*Math.cos(pitch)*Math.cos(yaw));
    camera.lookAt(0,center,0);
    shared.time.value=m.time;shared.pixels.value.set(w,h);shared.pixelScale.value=h*distance/span;
    colorKeys.forEach((k,i)=>shared[k].value.lerp(colors[m.palette][i],1-Math.exp(-dt*7.4)));
    root.rotation.z=-m.angle;
    root.position.set(m.x*Math.cos(m.travelYaw),-m.z,-m.x*Math.sin(m.travelYaw));
    decor.visible=full;
    const blend=Math.abs(Math.sin(m.angle));
    floor.position.set(root.position.x,(full?-241:-215)+20*blend**2,root.position.z);
    floor.scale.setScalar(full?1:.70);
    shadow.uniforms.weight.value=(full?.86:.60)*(.26+.74*Math.max(0,Math.cos(m.angle)))*bound(1+m.z/158,.12,1)*Math.min(1,view.pitch*12);
    fir(m.s.bend,m.s.sway,m.time,m.kick,m.jelly,m.angle,m.festive);
    bottle.update(m,dt);
    garden(m.time,m.s.bend,m.s.sway,m,bottle.depth);
    scene.updateMatrixWorld(true);camera.updateMatrixWorld();
  }
  return {scene,camera,view,update,cork:bottle.plug,root,shared,bottle};
}
function webglView(canvas){
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
  if(!context)throw Error('WebGL 2 is unavailable.');
  const renderer=new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const buffer=new THREE.WebGLRenderTarget(1,1);
  const tank=new THREE.WebGLRenderTarget(1,1,{samples:4});
  const art=studioScene(buffer.texture,tank.texture);
  const {camera,scene,view}=art;
  const dims=new THREE.Vector2();
  let quality=1;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setPixelRatio(bound(devicePixelRatio,1.15,2)*quality);
    renderer.setSize(w,h,false);renderer.getDrawingBufferSize(dims);
    buffer.setSize(Math.floor(dims.x*.78),Math.floor(dims.y*.78));
    tank.samples=quality<.85?0:dims.x*dims.y>1600000?2:4;
    tank.setSize(dims.x,dims.y);
  }
  new ResizeObserver(resize).observe(canvas);resize();
  function render(m,dt){
    art.update(m,dt,dims.x,dims.y);
    if(m.jelly){
      camera.layers.set(1);renderer.setRenderTarget(buffer);
      renderer.setClearColor(0xfaf6e8,1);renderer.render(scene,camera);
    }
    camera.layers.set(0);renderer.setRenderTarget(m.bottle?tank:null);
    renderer.setClearColor(0x000000,0);renderer.render(scene,camera);
    if(m.bottle){
      renderer.setRenderTarget(null);camera.layers.set(2);renderer.render(scene,camera);
    }
  }
  // Intersect the physical glass first. Only a down event needs the
  // high-resolution wave geometry; move events reuse the grabbed plane.
  const ray=new THREE.Raycaster();ray.layers.enable(2);
  function aim(x,y){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:(x-r.left)*2/r.width-1,y:1-(y-r.top)*2/r.height},camera);
    return r;
  }
  function corkHit(x,y){
    aim(x,y);return ray.intersectObject(art.cork,true).length>0;
  }
  function pick(x,y,m){
    const r=aim(x,y),yaw=view.yaw+m.rotation;
    const scale=2*1370*Math.tan(.5*camera.fov*RAD)/r.height;
    const width=scale*r.width;
    const center=art.root.position.clone().project(camera);
    const rx=(x-r.left-.5*(1+center.x)*r.width)*scale;
    const ry=(y-r.top-.5*(1-center.y)*r.height)*scale;
    const hit={kind:'orbit',scale,rx,ry,yaw,width};
    if(!m.bottle){
      if(Math.abs(ry+42)<183 && Math.abs(rx)<bound(119+(ry-80)*.41,32,125))hit.kind='body';
      return hit;
    }
    if(ray.intersectObject(art.cork,true).length){
      hit.kind='cork';
      const a=new THREE.Vector3(0,250,0),b=new THREE.Vector3(0,290,0);
      art.root.localToWorld(a).project(camera);art.root.localToWorld(b).project(camera);
      hit.axis=Math.atan2((b.x-a.x)*r.width,(b.y-a.y)*r.height);
      return hit;
    }
    if(m.s.n){
      const surface=art.bottle.meniscus;
      surface.geometry.computeBoundingSphere();
      for(const crossing of ray.intersectObject(surface,false)){
        const pt=art.root.worldToLocal(crossing.point);
        if(pt.y>240||pt.y< -224||Math.hypot(pt.x,pt.z)>radiusAt(-pt.y)+.5)continue;
        const n=art.shared.normal2.value;
        return {...hit,kind:'water',u:n.y*pt.x-n.x*pt.y,z:pt.z,h:n.x*pt.x+n.y*pt.y};
      }
    }
    if(ray.intersectObject(art.bottle.shell,false).length)hit.kind='body';
    return hit;
  }
  function adaptive(){if(quality>.69){quality*=.85;resize()}}
  return {render,view:art.view,corkHit,pick,adaptive};
}
