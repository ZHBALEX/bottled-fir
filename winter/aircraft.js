// A free-flying 3D formation. The camera can move under it or down to wing height.
async function createArtwork({T,scene,renderer,camera,capture}){
  const models=await loadJetModels(T,'./models/');
  const root=new T.Group();scene.add(root);
  const sun=new T.DirectionalLight(0xfff4e0,1.8);
  sun.position.set(-3,7,-4);
  const rim=new T.DirectionalLight(0x9ccfff,2.24);rim.position.set(3,1,-6);
  scene.add(sun,rim,new T.HemisphereLight(0xd6e9ff,0x677a96,1.01));
  const time={value:0};
  // Distant moving layers of moonlit cloud, rendered behind all geometry.
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{time},depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 q;void main(){q=position.xy;gl_Position=vec4(q,.999,1.);}`,
    fragmentShader:`
    varying vec2 q;uniform float time;
    float rand(vec2 q){vec3 p=fract(q.xyx*vec3(.1031,.103,.0973));
      p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float noise(vec2 p){
      vec2 x=floor(p),t=fract(p);t=t*t*(3.-2.*t);
      return mix(mix(rand(x),rand(x+vec2(1,0)),t.x),
        mix(rand(x+vec2(0,1)),rand(x+1.),t.x),t.y);}
    float vapor(vec2 p){float w=.5,n=0.;
      for(int i=0;i<6;i++){n+=w*noise(p);p=mat2(1.82,-1.08,1.08,1.82)*p+1.5;w*=.49;}return n;}
    void main(){
      vec2 p=q*vec2(2.6,2.)+vec2(.006,.041)*time;
      float f=vapor(p+vapor(p*.92));
      float cloud=smoothstep(.27,.86,f);
      float light=exp(-1.45*dot(q-vec2(-.22,.24),q-vec2(-.22,.24)));
      vec3 c=vec3(.004,.011,.029)+(.31+.69*light)*vec3(.066,.119,.185)*(.23+cloud*1.28);
      c+=vec3(.052,.077,.104)*light;
      c*=smoothstep(-1.03,-.53,q.y);
      gl_FragColor=vec4(c,1.);
    }`}));
  sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
  // Fine ice crystals in parallax, moving below and around the formation.
  const dust=[];
  let seed=93;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<860;i++)dust.push(13*rand()-6.5,rand()*2.4-2,rand()*11-5.5);
  const ice=new T.BufferGeometry();ice.setAttribute('position',new T.Float32BufferAttribute(dust,3));
  const snow=new T.Points(ice,new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float time;varying float power;
      void main(){vec3 p=position;float v=.5+.5*fract(p.x*8.54);
      p.z=mod(p.z+5.5+time*v*.7,11.)-5.5;
      power=v*(.29+.2*sin(2.*p.x+time))*(1.-smoothstep(3.9,5.5,abs(p.z)));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=1.+v*v*v*2.;}`,
    fragmentShader:`varying float power;void main(){float d=length(gl_PointCoord-.5);
       gl_FragColor=vec4(.68,.85,1.,power*(1.-smoothstep(.04,.5,d)));}`}));
  scene.add(snow);
  const layout=[0,1,2,1,2,3,2,3,4,0,0],planes=[];
  const order=[[1],[2,3],[3,1,0],[1,4],[2,3,2],[0,1,4,1],[3,2,3],[1,4,0,2],[2,3,1,2,0],[1],[0]];
  const counts=models.map(()=>0);
  for(let r=0;r<layout.length;r++){
    for(let col=-layout[r];col<=layout[r];col++){
      const d=Math.abs(col),k=order[r][d],side=Math.sign(col)||((r%2)?1:-1);
      planes.push({k,r,col,d,side,index:counts[k]++,phase:d*2.97+r*2.672,
        x:col*.357,z:-1.84+r*.372+d*.094,y:-.007-.037*d-r*.014,
        length:[.325,.333,.312,.304,.299][k]*(r===0?1.17:1)});
    }
  }
  const fleet=models.map((m,i)=>{
    const o=new T.InstancedMesh(m.geometry,m.material,counts[i]);o.frustumCulled=false;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(o);return o;
  });
  const hull=new T.Object3D(),aux=new T.Object3D(),m=new T.Matrix4();
  // Canopy highlights are individually fitted to the five nose profiles.
  const canopies=[[.044,.014,-.117,.032,.062],[.039,.023,-.244,.053,.108],
    [.044,.021,-.23,.067,.115],[.043,.02,-.26,.068,.104],[.027,.014,-.184,.057,.051]];
  const glass=new T.InstancedMesh(new T.SphereGeometry(1,12,9),
    new T.MeshPhongMaterial({color:0x344255,specular:0xffdaa0,shininess:16}),planes.length);
  glass.frustumCulled=false;root.add(glass);
  const streaks=new Float32Array(planes.length*2*10*3);
  const trailColors=new Float32Array(streaks.length);
  const ribbons=new T.BufferGeometry();
  ribbons.setAttribute('position',new T.BufferAttribute(streaks,3).setUsage(T.DynamicDrawUsage));
  ribbons.setAttribute('color',new T.BufferAttribute(trailColors,3).setUsage(T.DynamicDrawUsage));
  const trails=new T.LineSegments(ribbons,new T.LineBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false
  }));trails.frustumCulled=false;root.add(trails);
  const navP=new Float32Array(planes.length*3*3),navC=new Float32Array(navP.length);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(navP,3));
  geo.setAttribute('color',new T.BufferAttribute(navC,3));
  const pix={value:1};
  const nav=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{pix},vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float pix;varying vec3 col;void main(){
      col=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=10.*pix;}`,
    fragmentShader:`varying vec3 col;void main(){float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(col,exp(-d*9.)+1.-smoothstep(0.,.13,d));}`
  }));nav.frustumCulled=false;root.add(nav);
  const star=addBeacon(T,root,.092,.163,-2.28);
  const p=new T.Vector3();
  function transform(o,x,y,z){return p.set(x,y,z).applyMatrix4(o.matrix)}
  const sat=x=>Math.max(0,Math.min(1,x));
  function flight(a,t,breakaway,o){
    const f=sat((t+.31-.05*a.r)/1.73);
    const approach=(1-f)**2;
    const drift=.023*Math.sin(.86*t+a.phase),k=breakaway*(.75+.17*a.d);
    const bank=(a.side*.76*approach+.036*Math.sin(1.75*t+a.phase)+a.side*.36*k);
    const x=a.x+a.side*(approach*(1.1+.37*a.d)+k*(.24+.12*a.d))+.009*Math.cos(a.phase+1.3*t);
    const y=a.y+drift+approach*.16+a.side*.16*k;
    const z=a.z+(.72+.09*a.r)*(1-a.r/10)*approach+.012*Math.cos(t*1.6+a.phase)+k*.12*(a.r-5);
    o.position.set(x,y,z);
    o.rotation.set(-.065+.022*Math.sin(a.phase+2*t),a.side*(.68*approach-.067*a.d-.29*k),bank,'YXZ');
    o.scale.setScalar(a.length*(1+.15*k));o.updateMatrix();
  }
  let selected=-1,reveal=0,inspecting=false;
  const anchor=planes.map(()=>new T.Vector3());
  const open=v=>v*v*(3-2*v);
  const span=models.map(model=>model.geometry.boundingBox.max.x);
  const wingZ=[.134,.095,.12,.066,.096];
  return {
    height:6.06,width:4.12,distance:11.9,pitch:1.235,yaw:0,
    drift:t=>.031*Math.sin(.52*t),note:'编队展开 · 拖动旋转，滚轮或双指放大',
    reset(){inspecting=false},
    tap(x,y){
      if(inspecting){inspecting=false;return ''}
      if(reveal>.09)return;
      let pick=-1,best=Infinity;
      anchor.forEach((q,i)=>{
        const pt=p.copy(q).project(camera);
        const d=Math.hypot((pt.x-x)*camera.aspect,pt.y-y);
        if(d<best){best=d;pick=i}
      });
      if(best>.087/Math.min(1,camera.aspect))return;
      selected=pick;inspecting=true;
      return models[planes[pick].k].label+'   /   轻点返回';
    },
    frame(t,split,dt,dpr){
      reveal=sat(reveal+(inspecting?1:-1)*dt*1.38);
      const focus=open(reveal);
      star.visible=focus<.4;
      trails.visible=nav.visible=focus<.02;
      time.value=t;pix.value=dpr;
      let ribbon=0,light=0;
      for(let i=0;i<planes.length;i++){
        const a=planes[i],k=a.k;
        flight(a,t,split,hull);
        anchor[i].copy(hull.position);
        if(focus>0){
          if(i===selected){
            hull.position.multiplyScalar(1-focus);
            hull.scale.setScalar(a.length+focus*(2.65-a.length));
            hull.rotation.set(-.18*focus,.54*focus+.06*focus*Math.sin(t),-.28*focus,'YXZ');
          }else{
            hull.position.x+=a.side*focus*5;
            hull.scale.multiplyScalar(1-.998*focus);
          }
          hull.updateMatrix();
        }
        fleet[k].setMatrixAt(a.index,hull.matrix);
        const [rx,ry,z,y,rz]=canopies[k];
        m.makeScale(rx,ry,rz);m.setPosition(0,y,z);m.premultiply(hull.matrix);
        glass.setMatrixAt(i,m);
        if(focus>=.02)continue;
        const glint=.50+1.02*Math.max(0,Math.cos(4.8*t+a.phase))**10;
        for(const side of [-1,1]){
          transform(hull,side*span[k]*.995,.025,wingZ[k]).toArray(navP,light);
          navC.set(side<0?[glint,.44*glint,.17*glint]:[.49*glint,.78*glint,glint],light);light+=3;
        }
        transform(hull,0,.018,[.16,.34,.44,.42,.275][k]).toArray(navP,light);
        navC.set([.79,.44,.19],light);light+=3;
        for(let j=0;j<10;j++){
          const q=Math.floor((j+1)/2)/5;
          flight(a,t-q*.12,split,aux);
          for(const side of [-1,1]){
            transform(aux,side*.089,0,.26+.45*q).toArray(streaks,ribbon);
            const weight=(1-q)**2*(.41+.12*Math.sin(a.phase+3*t));
            trailColors.set([weight*.47,weight*.79,weight],ribbon);ribbon+=3;
          }
        }
      }
      // Each aircraft has a left and right exhaust trail. Pair their successive endpoints.
      for(let i=0;i<planes.length*5;i++)for(let c=0;c<3;c++){
        const at=i*12+c;for(const a of [streaks,trailColors]){
          const v=a[at+3];a[at+3]=a[at+6];a[at+6]=v;
        }
      }
      star.scale.setScalar(1+.065*Math.sin(t*2.7));
      for(const mesh of [...fleet,glass])mesh.instanceMatrix.needsUpdate=true;
      for(const g of [geo,ribbons])for(const a of Object.values(g.attributes))a.needsUpdate=true;
    }
  };
}
