// All dimensions are in vessel coordinates, with +Y toward the stopper.
function buildFir(parent, mats) {
  const T = THREE;
  const { sin, cos, PI, hypot, abs, min, max } = Math, tau = 2 * PI;
  const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
  const mix = (a,b,f) => a+(b-a)*f;
  const sat = x => max(0,min(1,x));
  const smooth = x => sat(x)**2*(3-2*sat(x));
  const polar = (a,r,y) => V(r*sin(a), y, r*cos(a));
  const weight = y => sat((214+y)/310)**1.65;
  let seed=30159;
  const random = () => (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  function group(p,name) {
    const g = new T.Group();
    g.name=name;p.add(g);return g;
  }
  function mesh(p,geom,material,name) {
    const m = new T.Mesh(geom,material);
    m.name=name;p.add(m);return m;
  }
  function instances(p,geom,material,n,name) {
    const m=new T.InstancedMesh(geom,material,n);
    m.name=name;
    m.frustumCulled=false;
    p.add(m);return m;
  }
  function spark(p,size){return [p,size,random()*tau]}
  function points(p,items,material,name,layer=0) {
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(items.flatMap(([point])=>point.toArray()),3));
    geom.setAttribute('data',new T.Float32BufferAttribute(items.flatMap(([,size,phase])=>[size,phase]),2));
    const m=new T.Points(geom,material);
    m.layers.set(layer);m.name=name;p.add(m);
    return m;
  }
  // Single vertices at both poles and welded periodic seams avoid sparkling
  // normal discontinuities when a studio reflection traverses a curved edge.
  function shell(slices,rings,sample,reverse=false) {
    const pos=[],uv=[],indices=[];
    function vertex(a,t){
      const [v,s,r]=sample(a,t);
      pos.push(v.x,v.y,v.z);uv.push(s,r);
    }
    vertex(0,0);
    for(let j=1;j<rings;j++)for(let i=0;i<slices;i++)vertex(tau*i/slices,j/rings);
    const end=pos.length/3;
    vertex(0,1);
    function tri(a,b,c) {
      if(reverse)indices.push(a,c,b);else indices.push(a,b,c);
    }
    for(let i=0;i<slices;i++){
      let a=i+1,b=(i+1)%slices+1;
      tri(0,a,b);
      for(let j=1;j<rings-1;j++){
        tri(a,a+slices,b+slices);tri(a,b+slices,b);
        a+=slices;b+=slices;
      }
      tri(a,end,b);
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geom.setIndex(indices);geom.computeVertexNormals();
    return geom;
  }
  // Embossed, pillow-shaped star with a curved sidewall instead of flat faces.
  function starGeometry(){
    const shape=new T.Shape();
    const p=Array.from({length:10},(_,i)=>{
      const r=i%2?12.1:25.1;
      return new T.Vector2(r*sin(i*PI/5),r*cos(i*PI/5));
    });
    p.forEach((v,i)=>{
      const k=i%2?.20:.23;
      const a=v.clone().lerp(p[(i+9)%10],k),b=v.clone().lerp(p[(i+1)%10],k);
      if(i)shape.lineTo(a.x,a.y);else shape.moveTo(a.x,a.y);
      shape.quadraticCurveTo(v.x,v.y,b.x,b.y);
    });
    shape.closePath();
    const border=shape.getSpacedPoints(180);
    return shell(180,38,(a,t)=>{
      const q=border[Math.round(180*a/tau)];
      const u=sin(t*PI),s=mix(13.6/q.length(),1,u**3)*u;
      return [V(q.x*s,q.y*s,8.95*cos(t*PI)*(1-.40*u*u)),t,u];
    },true);
  }
  // The suspended boughs and their ornaments use the same rest coordinates.
  // The GPU bends the shoots, while the CPU moves the small set of pendulums.
  function buildEvergreen(tree) {
    const axis=V(0,1,0), pose=new T.Object3D();
    const sprouts=[],lamps=[],ornaments=[];
    const motion=mats.u(V());
    const branchVS=`
      attribute vec3 data;
      uniform vec3 force;
      uniform float time;
      varying vec3 pigment;
      varying vec3 leafN,eye,barkP;
      void main(){
        vec3 p=position;
        barkP=p;
        float h=pow(clamp((214.+p.y)/310.,0.,1.),1.65);
        float flex=uv.x;
        float w=flex*(.53*sin(1.5*time+uv.y)+force.z*4.3*sin(11.*time+uv.y));
        p.x+=h*force.x+flex*.44*force.y+w*.57;
        p.y+=w-flex*force.y*position.x*.009;
        p.z+=flex*force.z*3.4*cos(8.*time+uv.y);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        leafN=normalMatrix*normal;
        eye=-mv.xyz;
        pigment=data;
        gl_Position=projectionMatrix*mv;
      }`;
    // Skyline white pine, sampled from its 3D branch planes.
    // Rows encode base xyz, tip xyz, half-width, twist height and light.
    const skylines=[
    [0.11,4.65,0.02,3.9383,3.5869,0.7294,1.6742,0,0.9393],
    [0.11,4.65,0.02,2.8445,3.6122,3.5533,1.9212,-0.3452,1.013],
    [0.11,4.65,0.02,0.0161,3.5426,4.2305,1.811,-0.1958,0.9671],
    [0.11,4.65,0.02,-2.3572,3.6608,2.2202,1.4215,0.2341,0.8536],
    [0.11,4.65,0.02,-3.7143,3.6078,-0.4119,1.6549,0.3287,0.8563],
    [0.11,4.65,0.02,-2.9445,3.43,-3.4411,1.985,-0.0476,1.1494],
    [0.11,4.65,0.02,0.2636,3.4561,-3.2248,1.3968,-0.3557,1.0511],
    [0.11,4.65,0.02,3.5896,3.5764,-2.5341,1.856,-0.1541,0.9349],
    [0.133,5.928,0.02,2.4184,5.0889,2.6012,1.4825,0,1.1244],
    [0.133,5.928,0.02,0.5951,5.2961,3.7127,1.6003,-0.3452,0.9188],
    [0.133,5.928,0.02,-3.2795,4.9851,2.9618,1.9373,-0.1958,1.002],
    [0.133,5.928,0.02,-4.349,4.9472,-0.1998,1.9296,0.2341,1.0731],
    [0.133,5.928,0.02,-3.1171,5.2569,-2.5518,1.7822,0.3287,1.1445],
    [0.133,5.928,0.02,-0.4782,5.2756,-4.0779,1.7816,-0.0476,1.157],
    [0.133,5.928,0.02,2.3826,5.3284,-2.9077,1.5876,-0.3557,1.1087],
    [0.133,5.928,0.02,3.9738,5.0586,-0.5383,1.6689,-0.1541,1.0525],
    [0.156,7.206,0.02,0.6644,6.92,3.1715,1.3727,0,1.1963],
    [0.156,7.206,0.02,-2.0568,6.9206,2.7768,1.52,-0.3452,1.0343],
    [0.156,7.206,0.02,-3.1129,6.8761,1.0539,1.4742,-0.1958,1.1997],
    [0.156,7.206,0.02,-2.8399,6.7592,-1.8183,1.5114,0.2341,1.0151],
    [0.156,7.206,0.02,-0.4882,6.5534,-3.1601,1.3952,0.3287,1.2909],
    [0.156,7.206,0.02,2.0056,6.8222,-2.9056,1.4883,-0.0476,1.0138],
    [0.156,7.206,0.02,3.7509,6.6926,-0.5621,1.5659,-0.3557,1.2619],
    [0.156,7.206,0.02,3.403,6.8555,2.7043,1.8115,-0.1541,1.2645],
    [0.179,8.484,0.02,-0.8723,8.045,3.0353,1.3731,0,1.1931],
    [0.179,8.484,0.02,-3.1563,8.0078,1.5266,1.5737,-0.3452,1.1683],
    [0.179,8.484,0.02,-2.553,8.0519,-0.9345,1.2444,-0.1958,1.1532],
    [0.179,8.484,0.02,-1.0972,7.9853,-3.3376,1.5446,0.2341,1.3038],
    [0.179,8.484,0.02,1.5791,8.0134,-3.4726,1.618,0.3287,1.281],
    [0.179,8.484,0.02,3.9806,8.2103,-0.896,1.6815,-0.0476,1.0384],
    [0.179,8.484,0.02,3.3168,8.0332,1.737,1.538,-0.3557,1.0576],
    [0.179,8.484,0.02,1.0611,8.2986,3.5169,1.5508,-0.1541,1.307],
    [0.202,9.762,0.02,-3.0616,9.6472,1.9097,1.6216,0,1.2936],
    [0.202,9.762,0.02,-3.0075,9.5555,-1.0753,1.4582,-0.3452,1.3439],
    [0.202,9.762,0.02,-1.0713,9.511,-2.5255,1.2238,-0.1958,1.3201],
    [0.202,9.762,0.02,0.8453,9.4932,-2.7967,1.2424,0.2341,1.1931],
    [0.202,9.762,0.02,3.1678,9.5802,-1.5669,1.4464,0.3287,1.248],
    [0.202,9.762,0.02,3.4235,9.4611,0.6606,1.4124,-0.0476,1.2109],
    [0.202,9.762,0.02,1.6149,9.6121,2.719,1.31,-0.3557,1.3289],
    [0.202,9.762,0.02,-0.5862,9.7574,4.1056,1.7892,-0.1541,1.4085],
    [0.225,11.04,0.02,-3.2736,11.2337,-0.3116,1.5112,0,1.3216],
    [0.225,11.04,0.02,-2.1696,11.1302,-2.5542,1.5118,-0.3452,1.3105],
    [0.225,11.04,0.02,0.446,10.9961,-2.6477,1.151,-0.1958,1.2447],
    [0.225,11.04,0.02,3.217,11.2941,-2.3016,1.6284,0.2341,1.1962],
    [0.225,11.04,0.02,3.5587,11.0127,0.7882,1.4711,0.3287,1.3675],
    [0.225,11.04,0.02,2.3631,11.2285,2.9449,1.5579,-0.0476,1.3011],
    [0.225,11.04,0.02,-0.0407,11.2982,3.7579,1.6114,-0.3557,1.402],
    [0.225,11.04,0.02,-1.8618,10.9793,1.4774,1.0945,-0.1541,1.1784],
    [0.248,12.318,0.02,-2.2087,12.6201,-2.4281,1.4913,0,1.5505],
    [0.248,12.318,0.02,-0.0664,12.8501,-2.5115,1.0969,-0.3452,1.2373],
    [0.248,12.318,0.02,2.6929,12.8027,-2.2679,1.4398,-0.1958,1.417],
    [0.248,12.318,0.02,3.3269,12.8489,0.032,1.3239,0.2341,1.5039],
    [0.248,12.318,0.02,2.8976,12.8153,2.3058,1.5047,0.3287,1.3592],
    [0.248,12.318,0.02,0.201,12.8364,3.3664,1.4391,-0.0476,1.5431],
    [0.248,12.318,0.02,-1.6681,12.8816,2.1644,1.2366,-0.3557,1.4398],
    [0.248,12.318,0.02,-2.6054,12.8172,0.3826,1.2368,-0.1541,1.5004],
    [0.271,13.596,0.02,-0.0963,14.4207,-2.9002,1.2656,0,1.5943],
    [0.271,13.596,0.02,2.7016,14.2621,-1.9114,1.335,-0.3452,1.479],
    [0.271,13.596,0.02,2.7629,14.4014,0.6809,1.1086,-0.1958,1.5823],
    [0.271,13.596,0.02,1.0538,14.2833,2.6286,1.1711,0.2341,1.3422],
    [0.271,13.596,0.02,-1.8071,14.1601,1.4845,1.0932,0.3287,1.4598],
    [0.271,13.596,0.02,-1.9729,14.2742,-0.8462,1.0343,-0.0476,1.3543],
    [0.294,14.874,0.02,1.2174,15.5889,-1.4708,0.754,0,1.6362],
    [0.294,14.874,0.02,2.639,15.9178,-0.3987,1.0243,-0.3452,1.4487],
    [0.294,14.874,0.02,1.7295,15.6654,1.8177,0.9892,-0.1958,1.5121],
    [0.294,14.874,0.02,-0.6523,15.5385,1.6019,0.7926,0.2341,1.6353],
    [0.294,14.874,0.02,-1.9471,15.4984,-0.0025,0.9637,0.3287,1.451],
    [0.294,14.874,0.02,-1.0763,15.5688,-2.0676,1.0738,-0.0476,1.582],
    [0.317,16.152,0.02,1.5706,17.2629,-0.5439,0.5911,0,1.4569],
    [0.317,16.152,0.02,1.5065,17.1455,0.8783,0.6307,-0.3452,1.7028],
    [0.317,16.152,0.02,0.3175,17.398,1.3766,0.5833,-0.1958,1.632],
    [0.317,16.152,0.02,-1.2564,17.2891,1.0376,0.8057,0.2341,1.545],
    [0.317,16.152,0.02,-1.108,17.4398,-0.7016,0.6869,0.3287,1.488],
    [0.317,16.152,0.02,0.149,17.4775,-1.9047,0.8308,-0.0476,1.5109],
    [0.36,15.79,0,1.2,18.21,0,0.74,0,1.4],
    [0.36,15.79,0,-0.2594,18.21,0.5674,0.74,0,1.4],
    [0.36,15.79,0,0.4335,18.21,-0.8368,0.74,0,1.4],
    [0.36,15.79,0,0.871,18.21,0.6667,0.74,0,1.4],
    [0.36,15.79,0,-0.4671,18.21,-0.1464,0.74,0,1.4]
    ];
    const holiday=mats.u(0);
    const branchFS=`
      varying vec3 pigment,leafN,eye,barkP;
      uniform vec3 base,deep,tint;
      uniform float holiday;
      float hash(vec3 p){
        p=fract(.0973*p);
        p+=dot(p,p.yzx+19.91);
        return fract((p.x+p.z)*p.y);
      }
      float fb(vec3 p){
        vec3 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
        return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
                   mix(mix(hash(i+z),hash(i+z+x),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
      }
      void main(){
        vec3 n=normalize(leafN),v=normalize(eye);
        vec3 light=normalize(vec3(-.6,.82,.41));
        float sun=max(0.,dot(n,light));
        float edge=max(0.,dot(n,vec3(.79,.53,-.30)));
        float shine=pow(max(0.,dot(n,normalize(light+v))),17.);
        float occlusion=abs(pigment.x);
        vec3 c;
        if(pigment.x<0.){
          vec3 p=barkP*vec3(.93,.135,.93);
          float crevices=fb(p+fb(p*.34)*1.9);
          float lichen=fb(barkP*.39);
          float surface=.42*crevices+.27*fb(p*2.8)+.31*lichen;
          vec3 wood=mix(vec3(.119,.082,.054),vec3(.615,.455,.295),smoothstep(.15,.81,surface));
          wood=mix(wood,vec3(.54,.535,.41),.66*smoothstep(.56,.87,lichen));
          c=wood*(.52+.37*occlusion+.41*sun+.2*edge)*(.8+.32*fb(p*5.));
        }else{
          float tip=pigment.y;
          vec3 dark=deep*vec3(.50,.68,.68)+vec3(.039,.035,.029);
          vec3 adult=base*vec3(.63,.80,.56)+vec3(.085,.063,.06);
          vec3 bud=tint*vec3(.78,.83,.47)+vec3(.126,.08,.041);
          vec3 diffuse=mix(dark,adult,smoothstep(.06,1.,occlusion));
          c=mix(diffuse,bud,clamp(tip*(.25+.71*occlusion),0.,.95));
          c*=.64+.57*sun+.24*edge+.14*n.y;
          c+=vec3(.084,.058,.001)*occlusion*occlusion;
          c+=occlusion*(.112*shine+.082*edge)*vec3(1.,.978,.81);
          c+=vec3(.83,.42,.066)*pigment.z*holiday;
        }
        gl_FragColor=vec4(c,1.);
      }`;
    const foliage=mats.shader(branchFS,{force:motion,holiday},{vertexShader:branchVS,side:T.DoubleSide});
    const trunkPath=[];
    // Young, fine-barked leader with a spreading root collar and branch knots.
    // The line of the trunk is fitted to the attachment points of the asset.
    const ground=-211,scaleY=15.04,scaleR=18.3;
    const trunkAt=t=>V(-.032*t*scaleR+2.9*sin(.48*t),ground+t*scaleY,.84*sin(1.12*t));
    for(let i=0;i<=52;i++){
      const height=18.23*i/52,r=(5.3-.252*height)+6.3*Math.exp(-height*2.42)+.32*sin(5.1*height);
      const p=trunkAt(height);trunkPath.push([r,p.y]);
    }
    const trunk=new T.LatheGeometry(trunkPath.map(([r,h])=>new T.Vector2(r,h)),27);
    const bark=new T.BufferAttribute(new Float32Array(trunk.attributes.position.count*3),3);
    const tr=trunk.attributes.position;
    for(let i=0;i<bark.count;i++){
      const t=(tr.getY(i)-ground)/scaleY,a=trunk.attributes.uv.getX(i)*tau;
      const p=trunkAt(t),scale=1+.045*sin(a*11+.64*t)+.052*cos(6*a-t*.25)+.32*Math.exp(-t*1.6)*sin(a*5);
      tr.setXYZ(i,tr.getX(i)*scale+p.x,p.y,tr.getZ(i)*scale+p.z);
      bark.setXYZ(i,-(.4+.14*sin(a*6)+.37*sin(t*2.4)**2),0,0);
    }
    trunk.computeVertexNormals();
    trunk.attributes.uv.array.fill(0);trunk.setAttribute('data',bark);
    mesh(tree,trunk,foliage,'White pine trunk');
    const twig=(a,b,c,stem,phase,elasticity,age,density=0)=>{
      const curve=new T.QuadraticBezierCurve3(a,b,c);
      const length=a.distanceTo(b)+b.distanceTo(c);
      sprouts.push({curve,length,stem,phase,elasticity,age,density});
      return curve;
    };
    const lateral=(p,d,s,h)=>V(p.x+d.x*s,p.y+h,p.z+d.z*s);
    // The measured bases and tips preserve every whorl and the leaning leader.
    // A miniature viewed at arm's length needs real secondary shoots between them.
    for(let i=0;i<skylines.length;i++){
      const [x,y,z,X,Y,Z,width,roll,illum]=skylines[i];
      const high=i>=74,level=y/18;
      const h=high?y:y+.67*sin(2.04*i)+.25*cos(8.3*i);
      const a=trunkAt(h);
      const f=high?.57:(1.245-.80*level**1.65)*(.863+.191*cos(3.7*i)+.11*sin(1.77*i));
      const c=a.clone().add(V(f*(X-x)*scaleR,(Y-y)*scaleY+(high?3.5:8.5*sin(i*2.53)),f*(Z-z)*scaleR));
      const forward=V(X-x,0,Z-z).normalize(),side=V(-forward.z,0,forward.x);
      const len=a.distanceTo(c),phase=i*2.4+random();
      const elbow=lateral(a.clone().lerp(c,.57),side,(random()-.5)*len*.125,-(high?1:5.5+random()*4));
      const flex=t=>t*t*(high?.35:.88);
      const age=(.75+.36*random())*illum**.41;
      const limb=twig(a,elbow,c,high?.84:1.25+1.36*(1-level),phase,flex,age,.45);
      const count=high?7:Math.round(4+len*.14);
      for(let j=0;j<count;j++){
        const u=.14+.84*(j+.56*random())/count,sign=j%2?1:-1;
        const s=limb.getPoint(u);
        const spread=f*width*scaleR*(.49+.58*random())*(1-u**1.72);
        const extension=(.15+.23*random())*len*(1.2-u)+2.6;
        const lift=sign*roll*scaleY*.91+(random()-.52)*12+1+4*level;
        const e=lateral(lateral(s,side,sign*spread,lift),forward,extension,0);
        const mid=lateral(s.clone().lerp(e,.56),side,spread*.13*sign,-(2.9+random()*3));
        const response=t=>flex(u)+(.36-.23*u)*t;
        const bough=twig(s,mid,e,.71,phase+sign*.31,response,age,.96);
        // Small fans, alternately set on the twig. Uneven growth leaves
        // a transparent interior and sweeps long needles towards the sun.
        const fans=high?1:2+Math.floor(spread/12+random());
        for(let k=0;k<fans;k++){
          const at=.24+.74*(k+random()*.77)/fans;
          const p=bough.getPoint(at),dir=k%2?1:-1;
          const dest=lateral(lateral(p,side,dir*(3.5+random()*6),1.1+random()*6.2),
              forward,2.6+random()*5.8,0);
          const pivot=p.clone().lerp(dest,.5);pivot.y-=1.6;
          twig(p,pivot,dest,.37,phase+sign*.31+dir*.27,t=>response(at)+t*.115,
            age*(.78+.32*random()),1.51);
        }
        if(!high&&u>.4&&random()<.142)lamps.push({point:e.clone(),phase,flex:response(1),size:16+9*random()});
      }
      if(!high&&i%2===1&&i<71){
        const r=4.21+random()*1.85;
        ornaments.push({point:c.clone(),phase,flex:flex(1),r,color:[0,1,0,1,2][(i>>1)%5],
          length:9+r+random()*4,w:0,speed:0});
      }
    }
    // Lower roots and the short scars of shed twigs break the straight bole.
    for(let i=0;i<17;i++){
      const a=i*2.4,p=trunkAt(i<7?.63:1.54+(i-7)*.56);
      const e=polar(a,i<7?23+random()*8:9+random()*7,i<7?ground-2:p.y+random()*9-4);
      const b=p.clone().lerp(e,.45);b.y-=i<7?6:0;
      twig(p,b,e,i<7?4.84:1.48,a,()=>0,1);
    }
    // A small height field bakes canopy shadow onto each spray. Compute once
    // at load instead of rendering a shadow map for thousands of moving tips.
    const H=112, canopy=new Float32Array(H*H).fill(-240);
    const grid=q=>Math.max(2,Math.min(H-3,Math.round(q*.44)+H/2));
    for(const {curve,length} of sprouts){
      const n=Math.ceil(length/4);
      for(let i=0;i<=n;i++){
        const p=curve.getPoint(i/n),idx=grid(p.x)+H*grid(p.z);
        for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
          const j=idx+dx+H*dz;
          canopy[j]=max(canopy[j],p.y+6-.74*(dx*dx+dz*dz));
        }
      }
    }
    // Use indexed cylinders for wood, tapered two-sided triangles for each
    // individual needle. Draw all foliage and fine twigs as one static mesh.
    const pos=[],norm=[],uv=[],tone=[],indices=[];
    const center=V(),dir=V(),normal=V(),side=V(),outward=V(),radial=V(),across=V();
    function vertex(p,n,flex,phase,exposure,pigment,glow){
      pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
      uv.push(flex,phase);tone.push(exposure,pigment,glow);
    }
    for(const {curve,length,stem,phase,elasticity,age,density} of sprouts){
      const axisCount=stem>1?7:3,segments=stem>1?7:2;
      const split=pos.length/3;
      const young=5.8+4.3*random();
      const proximity=lamps.filter(q=>curve.v2.distanceToSquared(q.point)<(length+15)**2);
      for(let i=0;i<=segments;i++){
        const t=i/segments;
        curve.getPoint(t,center);dir.subVectors(curve.v2,curve.v0).normalize();
        side.crossVectors(dir,abs(dir.y)>.98?V(1):axis).normalize();
        normal.crossVectors(side,dir).normalize();
        for(let j=0;j<axisCount;j++){
          const theta=tau*j/axisCount;
          radial.copy(side).multiplyScalar(cos(theta)).addScaledVector(normal,sin(theta));
          outward.copy(center).addScaledVector(radial,stem*(1-.82*t));
          vertex(outward,radial,elasticity(t),phase,-(.33+.25*t),.5,0);
          if(!i)continue;
          const ix=split+i*axisCount+j,iy=split+i*axisCount+(j+1)%axisCount;
          indices.push(ix,iy,ix-axisCount,iy,iy-axisCount,ix-axisCount);
        }
      }
      const samples=Math.ceil(length*density*1.31);
      const newGrowth=random();
      const lightAt=p=>{
        let v=0;
        for(const lamp of proximity){
          const d=p.distanceToSquared(lamp.point);
          if(d<225)v+=.92*(1-d/225)**3;
        }
        return min(1,v);
      };
      for(let k=0;k<samples;k++){
        const t=(stem>1?.52:.05)+(stem>1?.48:.95)*(k+random())/samples;
        curve.getPoint(t,center);
        dir.subVectors(curve.v1,curve.v0).lerp(outward.subVectors(curve.v2,curve.v1),t).normalize();
        side.crossVectors(dir,abs(dir.y)>.98?V(1):axis).normalize();
        normal.crossVectors(side,dir).normalize();
        const theta=2.39996*k+phase+.51*random();
        radial.copy(side).multiplyScalar(cos(theta)).addScaledVector(normal,sin(theta));
        center.addScaledVector(radial,stem*(1-.82*t));
        const aim=.54+.58*random()+.64*t*t;
        outward.copy(radial).addScaledVector(dir,aim).addScaledVector(axis,.24+.36*random()).normalize();
        across.crossVectors(outward,dir).normalize();
        const reach=young*(.68+.45*random())*(1-.32*t**6);
        const w=(.35+.25*random())*(1-.18*t);
        // Bend leaf normals toward the sky so the thin blades transmit light.
        normal.copy(radial).addScaledVector(axis,.65).addScaledVector(dir,.23).normalize();
        const height=canopy[grid(center.x)+H*grid(center.z)];
        const gap=max(0,height-center.y);
        const sun=1/(1+gap*.038);
        const exposure=min(1,age*(.08+.62*sun+.26*t+.11*random()));
        const pigment=.03+.18*newGrowth+.12*random();
        const warm=lightAt(center),flex=elasticity(t);
        const start=pos.length/3;
        side.copy(center).addScaledVector(across,w);
        vertex(side,normal,flex,phase,exposure*.73,pigment*.37,warm);
        side.addScaledVector(across,-w*2);
        vertex(side,normal,flex,phase,exposure*.73,pigment*.37,warm);
        side.copy(center).addScaledVector(outward,reach);
        vertex(side,normal,flex+.067,phase,min(1,exposure+.19),pigment+.26,lightAt(side));
        indices.push(start,start+1,start+2);
      }
    }
    const crown=new T.BufferGeometry();
    for(const [attr,data,stride] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['data',tone,3]]){
      crown.setAttribute(attr,new T.Float32BufferAttribute(data,stride));
    }
    crown.setIndex(indices);
    mesh(tree,crown,foliage,'White pine sprays').frustumCulled=false;
    const dress=group(tree,'Holiday lights');
    const bulbs=points(dress,lamps.map(q=>spark(q.point,q.size)),mats.lights,'Warm rice lights');
    const twinkles=points(dress,lamps.filter((q,i)=>i%8===1).map(q=>spark(q.point,18)),mats.glints,'Glints');
    const finial=group(dress,'Star');
    mesh(finial,new T.CylinderGeometry(2,2.5,13,13),mats.gold,'Gilt pin').position.y=-16;
    mesh(finial,starGeometry(),mats.gold,'Gilt star');
    points(finial,[spark(V(-12,8,6),18),spark(V(8,-10,7),11)],mats.glints,'Star shine');
    finial.scale.setScalar(.796);
    const sphere=new T.SphereGeometry(1,20,14);
    const sets=[mats.gold,mats.red,mats.pearl].map((mat,i)=>
      instances(dress,sphere,mat,ornaments.filter(o=>o.color===i).length,'Glass baubles'));
    const wires=instances(dress,new T.CylinderGeometry(.33,.33,1,5),mats.gold,ornaments.length,'Fine gold wire');
    const caps=instances(dress,new T.CylinderGeometry(.22,.27,.29,13),mats.gold,ornaments.length,'Gold caps');
    for(const m of [wires,caps,...sets])m.instanceMatrix.setUsage(T.DynamicDrawUsage);

    const v=V(),shaft=V(),head={point:V(-9.1,82.7,0),phase:2,flex:.15};
    let prevTime=-1,previousBend=0;
    function update(bend,sway,time,kick,angle,festive){
      dress.visible=!!festive;holiday.value=festive?1:0;
      motion.value.set(bend,sway,kick);
      if(!festive){prevTime=-1;return}
      function deformed({point:p,phase,flex}){
        const w=flex*(.53*sin(1.5*time+phase)+kick*4.3*sin(11*time+phase));
        v.copy(p);
        v.x+=weight(p.y)*bend+flex*.44*sway+w*.57;
        v.y+=w-flex*sway*p.x*.009;
        v.z+=flex*kick*3.4*cos(8*time+phase);
        return v;
      }
      finial.position.copy(deformed(head));
      finial.rotation.set(.05,.15,.043-.005*bend+.014*sway);
      const lightPos=bulbs.geometry.attributes.position,shinePos=twinkles.geometry.attributes.position;
      let z=0;
      for(let i=0;i<lamps.length;i++){
        deformed(lamps[i]);lightPos.setXYZ(i,v.x*1.066,v.y+2,v.z*1.066);
        if(i%8===1)shinePos.setXYZ(z++,v.x*1.066,v.y+2,v.z*1.066);
      }
      lightPos.needsUpdate=shinePos.needsUpdate=true;
      const jump=prevTime<0||time<prevTime||time-prevTime>.25;
      const dt=jump?0:min(.055,time-prevTime);
      const drift=dt>0?(bend-previousBend)/dt:0;
      prevTime=time;previousBend=bend;
      const counts=[0,0,0];
      for(let i=0;i<ornaments.length;i++){
        const o=ornaments[i],{r,phase,length,color}=o;
        deformed(o);
        const k=1650/length;
        // Rotate the resting direction with gravity in bottle space.
        const equilibrium=angle-.0021*drift+.042*sway+.18*kick*sin(9*time+phase);
        if(jump){o.w=equilibrium;o.speed=0}
        const offset=Math.atan2(sin(equilibrium-o.w),cos(equilibrium-o.w));
        o.speed+=dt*(offset*k-6.8*o.speed);
        o.w+=o.speed*dt;
        shaft.set(sin(o.w),-cos(o.w),.17*kick*cos(8*time+phase)).normalize();
        pose.quaternion.setFromUnitVectors(axis,shaft);
        pose.position.copy(v).addScaledVector(shaft,(length-r)*.5);
        pose.scale.set(1,length-r,1);pose.updateMatrix();wires.setMatrixAt(i,pose.matrix);
        pose.position.copy(v).addScaledVector(shaft,length-r);
        pose.scale.setScalar(r);pose.updateMatrix();caps.setMatrixAt(i,pose.matrix);
        pose.position.copy(v).addScaledVector(shaft,length);
        pose.updateMatrix();sets[color].setMatrixAt(counts[color]++,pose.matrix);
      }
      for(const m of [wires,caps,...sets])m.instanceMatrix.needsUpdate=true;
    }
    return update;
  }

  const living=group(parent,'Skyline white pine'),animate=buildEvergreen(living);
  let glass,animateGlass;
  return function update(bend=0,sway=0,time=0,kick=0,jelly=false,angle=0,festive=false){
    if(jelly&&!glass){
      glass=group(parent,'Glass fir');
      glass.scale.set(.927,.942,.927);glass.position.y=-12.1;
      animateGlass=buildGlass(glass);
    }
    if(glass)glass.visible=jelly;
    living.visible=!jelly;
    if(jelly)animateGlass(bend,sway,time,kick);
    else animate(bend,sway,time,kick,angle,festive);
  };

  // Optional blown-glass model. Delay building it until selected.
  function buildGlass(parent){
    const profiles=[
      // Radius and height, normalized to the outer lip and apex.
      [[0,1],[.086,.981],[.175,.902],[.287,.721],[.465,.524],
       [.662,.365],[.849,.222],[.969,.113],[1,.012],[.96,-.070],
       [.848,-.119],[.674,-.117],[.355,-.071],[0,-.046]],
      [[0,1],[.188,.953],[.319,.787],[.444,.628],[.58,.484],
       [.732,.334],[.882,.202],[.976,.101],[1,.014],[.972,-.056],
       [.892,-.103],[.712,-.101],[.4,-.068],[0,-.05]]
    ].map(list=>new T.CatmullRomCurve3(list.map(([r,h])=>V(r,h))));
    const tiers=[
      // apex, lip, radius, flutes, phase, first anchor, bauble finishes & sizes
      [87,-2,49,7,-.14,-.68,[1,0,2,1],[6.1,5.6,6.2,6.0]],
      [41,-61,71,9,.16,-1.45,[0,2,0,1,0,1],[6.5,6.3,7.4,6.4,6.8,7]],
      [-10,-118,88,10,-.21,-1.11,[1,0,1,2,0,1,2],[7,7.9,8.1,6.1,7.3,7.5,6.6]],
      [-66,-178,102,11,.09,-1.30,[0,1,2,0,1,2,0,1,0],[7.7,8.4,6.8,8.6,7.6,7.5,7.8,8.1,7.6]]
    ];
    function skin(i,angle,t,pad=0) {
      const [top,base,radius,n,phase]=tiers[i],height=top-base;
      const section=profiles[i?1:0].getPoint(t/13);
      const r=section.x,h=section.y;
      const f=n*(angle-phase+.39*h+.054*sin(3*angle+2*i)+.023*cos(5*angle+i));
      const ridge=cos(f)-.194*cos(2*f);
      const curl=.66*sin(3*angle+.2+1.1*i)+.34*cos(4*angle+1.7*i);
      const rad=radius*r*(1+(.035+.032*r)*ridge+.022*curl);
      const drape=smooth((r-.17)*1.21)*(.083*ridge+.037*curl+.015*sin(angle+i*3));
      const v=polar(angle,rad+pad,height*(h-drape));
      v.x+=h*1.8*cos(2*i+.7);
      v.z+=h*1.25*sin(2*i+.4);
      return v;
    }
    const root=group(parent,'Bottled fir');
    function lathe(p,profile,material,name) {
      return mesh(p,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48),material,name);
    }
    const pedestal=group(root,'Trunk');
    pedestal.position.y=-214;
    lathe(pedestal,[[0,0],[14,0],[15,1.1],[15.4,3],[15,5.5],[13.4,7],[12,37],[11,45],[0,45]],mats.gold,'Gilded wood');
    lathe(pedestal,[[14.8,4.5],[15.65,4.9],[15.54,6],[14.82,6.2]],mats.pearl,'Enamel ring');
    const tiers3d=[],hangers=[];
    const bead=new T.SphereGeometry(1,8,6);
    const ball=new T.SphereGeometry(1,28,20);
    const stem=new T.CylinderGeometry(1,1,1,9);
    const stud=new T.CylinderGeometry(.25,.31,.275,16);
    const up=V(0,1,0);
    const tmp=new T.Object3D();
    for(let i=0;i<tiers.length;i++){
      const [top,lip,rad,lobes,,start,colors,sizes]=tiers[i],n=colors.length;
      const frame=group(root,'Bell '+(i+1));
      frame.matrixAutoUpdate=false;
      const body=shell(lobes*18,65,(a,t)=>{
        const v=skin(i,a,t*13);
        return [v,t,hypot(v.x,v.z)/rad];
      });
      mesh(frame,body,mats.jelly[i],'Blown glass');
      mesh(frame,body,mats.inner,'Refraction interior').layers.set(1);
      const pegs=[],beads=[],wire=[],bulbs=[],glints=[],bubbles=[],inner=[];
      const step=tau/n;
      function pointOnSwag(a) {
        const sag=abs(sin(.5*(a-start)*n))**1.32;
        // Solve height on the fluted profile. Keep a small amount of the
        // irregularity so the individual gold swags don't look machined.
        const height=(top-lip)*((i?.314:.330)-.168*sag-.027*sin(3*a+i));
        let l=3.94,h=7.62;
        for(let q=0;q<10;q++){
          const t=.5*(l+h);
          if(skin(i,a,t).y>height)l=t;else h=t;
        }
        const t=mix(5.16+1.21*sag,(l+h)*.5,.81);
        return t;
      }
      const per=32;
      for(let j=0;j<n*per;j++) {
        const a=start+step*j/per,t=pointOnSwag(a);
        const q=skin(i,a,t,1.32);
        wire.push(q);
        if(j%2===0)beads.push([q,j%4===0?1.04:.72]);
        if(j%per===0)pegs.push({a,t,q});
        if(j%16===8 || j%per===16)bulbs.push(spark(skin(i,a,t,3.1),18+random()*9));
        if(j%per===14 && random()>.34)glints.push(spark(skin(i,a,t,4.2),12+random()*6));
      }
      mesh(frame,new T.TubeGeometry(new T.CatmullRomCurve3(wire,true),wire.length*2,.49,5,true),mats.gold,'Gold filigree');
      const chain=instances(frame,bead,mats.gold,beads.length,'Micro beads');
      beads.forEach(([p,r],j)=>{
        tmp.position.copy(p);tmp.quaternion.identity();tmp.scale.setScalar(r);tmp.updateMatrix();
        chain.setMatrixAt(j,tmp.matrix);
      });
      const balls=[mats.gold,mats.red,mats.pearl].map((mat,j)=>{
        const count=colors.filter(c=>c===j).length;
        const m=instances(frame,ball,mat,count,'Baubles');
        m.instanceMatrix.setUsage(T.DynamicDrawUsage);return m;
      });
      const caps=instances(frame,stud,mats.gold,n,'Ornament caps');
      const strings=instances(frame,stem,mats.gold,n,'Gold threads');
      for(const m of [caps,strings])m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      const counts=[0,0,0];
      pegs.forEach(({a,t,q},j)=>{
        const r=sizes[j],end=min(8.34,t+1.59+.5*random());
        const attachment=skin(i,a,end,r*.97);
        attachment.y=min(q.y-4,attachment.y+r*.36);
        // Keep a small clearance to the curved glass as the hanging sphere
        // swings tangentially. Project the swept capsule against the skinned
        // vertices once, then move the anchor radially by the required margin.
        const cs=cos(a),sn=sin(a),pos=body.attributes.position;
        let lift=0;
        for(let k=0;k<pos.count;k++){
          const x=pos.getX(k)-attachment.x,z=pos.getZ(k)-attachment.z;
          const y=pos.getY(k)-attachment.y+r*1.139;
          const tangential=max(0,abs(x*cs-z*sn)-.69*r);
          const reach=(r+.32)**2-y*y-tangential*tangential;
          if(reach>0)lift=max(lift,x*sn+z*cs+Math.sqrt(reach));
        }
        attachment.x+=lift*sn;attachment.z+=lift*cs;
        const v=attachment.sub(q);
        const color=colors[j];
        hangers.push({a,q,r,v,j,caps,strings,baubles:balls[color],index:counts[color]++,phase:random()*tau});
      });
      // Air pearls sit on the outside of the skin; smaller inclusions in the
      // inner render pass shift across each other when the view changes.
      for(let j=0;j<n*3;j++){
        const a=start+step*(j+.42+random()*.25)/3;
        const t=j%2 ? 3.96+.71*random() : 7.87+.76*random();
        bulbs.push(spark(skin(i,a,t,1.65),10+random()*11));
      }
      for(let j=0;j<n*23;j++){
        const a=random()*tau,t=2.52+6.11*random();
        bubbles.push(spark(skin(i,a,t,.41),.49+2.1*random()**4));
        const p=skin(i,a,t,-3);
        p.x*=.81;p.z*=.81;
        inner.push(spark(p,1.17+2.31*random()**2));
      }
      points(frame,bulbs,mats.lights,'Fairy lights');
      points(frame,bubbles,mats.bubbles,'Dew');
      points(frame,inner,mats.bubbles,'Entrained air',1);
      points(frame,glints,mats.glints,'Twinkles');
      tiers3d.push({frame,top,lip,rad,balls,caps,strings});
    }
    const crown=tiers3d[0].frame;
    const tip=skin(0,0,0);
    const finial=group(crown,'Topper');
    finial.position.copy(tip);
    lathe(finial,[[0,-5],[3.4,-5],[3.3,1.3],[2.6,2.5],[2.6,9],[0,9]],mats.gold,'Star pin');
    const star=mesh(finial,starGeometry(),mats.gold,'Cushion star');
    star.position.y=15;
    points(star,[spark(V(-12,7.7,4.8),16),spark(V(10,-11,4.8),8),spark(V(11.6,7,-5),14)],mats.glints,'Star sparks');
    const end=V(),offset=V();
    function update(bend=0,sway=0,time=0,kick=0){
      pedestal.rotation.z=-.0006*bend;
      for(let i=0;i<tiers3d.length;i++){
        const {frame,top,lip,rad}=tiers3d[i];
        const shift=bend*weight(lip);
        const slope=(bend*weight(top)-shift)/(top-lip);
        const ripple=sin(13*time-.75*i)*kick;
        const strain=.045*ripple+.002*sway;
        const width=1/Math.sqrt(1+strain);
        const roll=(sway*.80+2.4*ripple)/rad-.35*slope;
        frame.matrix.set(width,slope,0,shift,roll,1+strain,0,lip+1.7*ripple,0,0,width,0,0,0,0,1);
        frame.matrixWorldNeedsUpdate=true;
      }
      star.rotation.set(.04,.173+.042*sin(.57*time),.064-.0034*bend+.015*sway);
      for(const {a,q,r,v,j,caps,strings,baubles,index,phase} of hangers) {
        // Swing about the attachment, keeping string endpoints and cap together.
        const wave=.045*sin(1.84*time+phase)+.46*kick*sin(9*time+phase)+.009*sway-.0028*bend;
        offset.copy(v);
        offset.x+=cos(a)*wave*r;offset.z-=sin(a)*wave*r;
        end.copy(q).add(offset);
        tmp.position.copy(q).lerp(end,.5);
        tmp.scale.set(.45,offset.length(),.45);tmp.quaternion.setFromUnitVectors(up,offset.normalize());
        tmp.updateMatrix();strings.setMatrixAt(j,tmp.matrix);
        tmp.position.copy(end);tmp.position.y-=r*.089;
        tmp.quaternion.identity();tmp.scale.setScalar(r);tmp.updateMatrix();caps.setMatrixAt(j,tmp.matrix);
        tmp.position.y-=r*1.05;tmp.updateMatrix();baubles.setMatrixAt(index,tmp.matrix);
      }
      for(const {balls,caps,strings} of tiers3d) {
        for(const m of balls)m.instanceMatrix.needsUpdate=true;
        caps.instanceMatrix.needsUpdate=true;strings.instanceMatrix.needsUpdate=true;
      }
    }
    update();
    return update;
  }
}
