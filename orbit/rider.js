// The origin is the saddle. The tree points along local +X, with +Y up.
// Bake small parts into one mesh per joint to keep the draw count low.
function createRider(){
  const T=THREE, V=(...p)=>new T.Vector3(...p);
  const root=new T.Group();
  root.name='Santa on a fir';
  const tau=2*Math.PI, {sin,cos}=Math;
  let seed=24017;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const white=0xfff9e8, scarlet=0xfa1b24, wine=0xa30717, gold=0xffb126;
  const boot=0x241b23, skin=0xffa36c, brass=0xbf6017;
  const clock={value:0},lit={value:0};
  // 0 velvet, 1 lacquer, 2 lamp. The view-space softboxes keep the red
  // silhouette legible even when the rider crosses the dark hemisphere.
  const enamel=new T.ShaderMaterial({
    uniforms:{clock,lit},side:T.DoubleSide,
    vertexShader:`
      attribute vec4 finish;
      varying vec4 dye;
      varying vec3 n,p;
      void main(){
        dye=finish;
        n=normalMatrix*normal;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        p=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec4 dye;
      varying vec3 n,p;
      uniform float lit,clock;
      void main(){
        vec3 N=normalize(n),V=normalize(p);
        if(dot(N,V)<0.)N=-N;
        vec3 L=normalize(vec3(.38,.85,.55)),H=normalize(V+L);
        float sun=max(0.,dot(L,N)),nv=max(0.,dot(N,V));
        float rim=pow(max(0.,1.-nv),3.);
        float silk=clamp(dye.a,0.,1.);
        float shine=pow(max(0.,dot(N,H)),mix(18.,62.,silk));
        float back=max(0.,dot(N,vec3(-.84,.41,-.3)));
        vec3 c=dye.rgb*(vec3(.64,.58,.62)+.53*sun+.16*N.y+.21*back);
        c+=vec3(.90,.94,1.)*(rim*.175+back*back*.23);
        c+=vec3(1.,.94,.81)*(shine*(.067+.86*silk)+.09*silk*rim);
        if(dye.a>1.5)c+=dye.rgb*(.65+.17*sin(clock*3.+dye.r*4.)+.55*lit);
        gl_FragColor=vec4(c,1.);
      }`
  });
  const orb=new T.SphereGeometry(1,14,10),bead=new T.SphereGeometry(1,8,6);
  let xyz,normals,coat,indices;
  function joint(name,at,build){
    xyz=[];normals=[];coat=[];indices=[];
    build();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(coat,4));
    g.setIndex(indices);
    const m=new T.Mesh(g,enamel);
    m.name=name;m.position.set(...at);root.add(m);
    return m;
  }
  const mat=new T.Matrix4(),rot=new T.Quaternion(),normalMat=new T.Matrix3();
  const point=V(),axis=V(),sz=V();
  function bake(g,c,gloss=0,x=0,y=0,z=0,a=1,b=1,d=1,angle=0){
    rot.setFromAxisAngle(axis.set(0,0,1),angle);
    mat.compose(point.set(x,y,z),rot,sz.set(a,b,d));
    normalMat.getNormalMatrix(mat);
    const start=xyz.length/3;
    const {position,normal}=g.attributes;
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(mat);
      xyz.push(point.x,point.y,point.z);
      axis.fromBufferAttribute(normal,i).applyMatrix3(normalMat).normalize();
      normals.push(axis.x,axis.y,axis.z);
      coat.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255,gloss);
    }
    if(g.index)for(const i of g.index.array)indices.push(start+i);
    else for(let i=0;i<position.count;i++)indices.push(start+i);
  }
  function egg(c,x,y,z,a,b=a,d=a,angle=0,gloss=0){
    bake(Math.max(a,b,d)>.065?orb:bead,c,gloss,x,y,z,a,b,d,angle);
  }
  // Smooth tapered sweeps for the hat, limbs, moustache and fir tips.
  function sweep(c,path,gloss=0,sides=8,sub=3){
    const spine=new T.CatmullRomCurve3(path.map(([x,y,z])=>V(x,y,z)));
    const steps=(path.length-1)*sub;
    const {normals:n,binormals:b}=spine.computeFrenetFrames(steps,false);
    const points=[],faces=[],v=V();
    for(let i=0;i<=steps;i++){
      const center=spine.getPointAt(i/steps);
      const t=spine.getUtoTmapping(i/steps)*(path.length-1);
      const j=Math.min(path.length-2,Math.max(0,t|0));
      const r=path[j][3]+(path[j+1][3]-path[j][3])*(t-j);
      for(let k=0;k<sides;k++){
        const phi=tau*k/sides;
        v.copy(center).addScaledVector(n[i],r*cos(phi)).addScaledVector(b[i],r*sin(phi));
        points.push(v.x,v.y,v.z);
        const a=i*sides+k,h=i*sides+(k+1)%sides;
        if(i)faces.push(a-sides,h-sides,a,a,h-sides,h);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setIndex(faces);g.computeVertexNormals();bake(g,c,gloss);
  }
  function cord(c,path,r){
    bake(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(p=>V(...p))),path.length*3,r,5),c,.73);
  }

  // Staggered whorls taper to the star. Each frond has a shadowed core
  // and smaller sprays bending back toward the points of its neighbours.
  joint('Fir, fairy lights and harness',[0,0,0],()=>{
    sweep(0x7a3d1a,[[-.967,0,0,.034],[-.4,.014,0,.054],[.841,0,0,.018]],.02,9,4);
    const greens=[0x124a3a,0x24775c,0x206648,0x07332f,0x429478];
    for(let ring=0;ring<7;ring++){
      const count=13-ring, x=-.5+.221*ring,rad=.305-.034*ring;
      egg(0x004931,x-.15,.0,0,.155,.61*rad,.61*rad);
      for(let j=0;j<count;j++){
        const a=tau*j/count+2.01*ring+.27*rand();
        const r=rad*(.76+.26*rand());
        const end=x-.322-.14*rand()+.032*ring;
        const tip=(amount,spread,offset=0)=>[x+(end-x)*amount,r*spread*cos(a+offset),r*spread*sin(a+offset)];
        sweep(greens[(j+2*ring)%5],[[x,0,0,.32*r],[...tip(.57,.49),.22*r],
          [...tip(.85,.77),.15*r],[...tip(1,1),.001]],.03,6,1);
        for(const sign of [-1,1]){
          sweep(greens[(j+ring+3)%5],[[...tip(.51,.48),r*.14],[...tip(.73,.69,sign*.18),r*.13],
            [...tip(.918-.1*rand(),.84+rand()*.238,sign*.35),.001]],.06,5,1);
        }
        for(let k=0;k<8;k++){
          const u=.49+.37*rand(),col=greens[(ring+j+k)%5];
          const sign=k%2?1:-1;
          sweep(col,[[...tip(u,u*.93),r*(.066+.021*rand())],
            [...tip(u+.091+.091*rand(),u+.18+.25*rand(),sign*(.12+.24*rand())),.001]],.025,4,1);
        }
        if((j+ring)%3===1){
          const frost=tip(.91,.96);
          if(frost[1]>0)egg(0xd7efeb,...frost,.061,.016,.022,-.25,.32);
        }
        if((j+ring)%3===0)egg(j%2?gold:scarlet,...tip(.87,.98),.038,.036,.038,0,1);
        egg(0xffcc49,...tip(.68,.93),.018,.018,.018,0,2);
      }
    }
    for(const side of [-1,1]){
      cord(gold,[[.25,.27,side*.128],[.40,.162,side*.134],[.66,.095,side*.084],[.80,.02,0]],.009);
    }
    // A fine spiral of gold beads, just outside the layered fir tips.
    for(let k=0;k<86;k++){
      const f=k/85,a=27*f,r=.266*(1-f)+.043;
      egg(k%4?brass:gold,-.79+1.47*f,r*cos(a),r*sin(a),.014,.014,.014,0,k%4?.85:2);
    }
    egg(brass,.777,0,0,.022,.059,.056,0,.9);
  });

  const star=joint('North star',[.906,.016,0],()=>{
    const outline=new T.Shape();
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,r=i%2?.048:.098;
      if(!i)outline.moveTo(0,r);else outline.lineTo(sin(a)*r,cos(a)*r);
    }
    outline.closePath();
    const gem=new T.ExtrudeGeometry(outline,{depth:.022,bevelThickness:.014,
      bevelSize:.008,bevelSegments:2,steps:1});
    gem.center();bake(gem,0xffc21e,1);
    for(const s of [-1,1])egg(0xffdb5a,0,0,s*.029,.043,.043,.019,0,2);
  });

  // The boots grip the two flanks. A narrow curled toe separates each
  // dark sole from the bright green boughs at tracker scale.
  const legs=[-1,1].map(s=>joint('Riding boot',[.03,.183,s*.149],()=>{
    const x=s*.043;
    sweep(scarlet,[[-.078,0,0,.105],[.073+x,-.04,.073*s,.109],
      [.047+x,-.21,.131*s,.085]],.023,12);
    egg(wine,.083+x,-.081,.099*s,.103,.093,.091);
    sweep(boot,[[.057+x,-.18,s*.125,.094],[-.015+x,-.32,s*.147,.069],
      [-.066+x,-.426,s*.148,.067]],.24,12);
    egg(white,.045+x,-.184,s*.125,.109,.049,.107,.43);
    egg(boot,-.001+x,-.433,s*.146,.139,.073,.081,.15,.29);
    egg(0x130e19,-.013+x,-.480,s*.146,.144,.033,.081,.15,.12);
    egg(brass,.025+x,-.29,s*.214,.032,.024,.012,.42,.93);
  }));

  joint('Crimson coat and curved reins',[0,0,0],()=>{
    // Russet gift sack with a gathered mouth and a gold cord.
    egg(0xb94917,-.425,.303,0,.204,.222,.199,-.46);
    egg(0xd76817,-.477,.369,0,.143,.15,.163,-.76);
    sweep(0xd05e1c,[[-.515,.441,0,.093],[-.54,.5,0,.057],[-.622,.593,0,.096]],.02,12);
    egg(gold,-.557,.515,0,.089,.027,.096,.50,.87);
    egg(0xee771e,-.612,.569,0,.104,.05,.1,.51);

    egg(wine,-.077,.183,0,.273,.138,.223);
    egg(white,-.071,.181,0,.284,.089,.222);
    egg(scarlet,-.032,.313,0,.253,.26,.213,-.32);
    egg(boot,-.048,.255,0,.261,.066,.221,-.075,.12);
    egg(gold,.195,.248,0,.038,.052,.078,0,.95);
    for(const z of [-.221,.221])egg(gold,-.089,.26,z,.018,.018,.012,0,.86);
    for(const s of [-1,1]){
      const side=q=>s*q;
      sweep(scarlet,[[0,.457,side(.116),.088],[.009,.344,side(.212),.082],
        [.143,.302,side(.18),.072],[.219,.32,side(.14),.065]],.02,11);
      egg(white,.186,.316,side(.157),.046,.082,.082,.31);
      egg(wine,.25,.312,side(.137),.07,.067,.063,-.42,.06);
      egg(scarlet,.268,.351,side(.15),.043,.038,.034);
      egg(gold,.267,.271,side(.144),.021,.024,.021,0,.88);
    }
    egg(white,-.004,.493,0,.195,.091,.195,-.17);
  });
  const scarf=joint('Windblown scarf',[-.111,.48,-.021],()=>{
    sweep(0xea1419,[[0,0,0,.06],[-.284,-.01,-.069,.044],
      [-.523,.077,-.09,.045],[-.703,.021,-.114,.026]],.035,8);
    for(let i=-1;i<=1;i++)egg(gold,-.698+i*.014,.024-i*.005,-.114+i*.022,.024,.011,.013,-.34,.7);
  });
  const head=joint('Santa, beard and fur-lined cap',[.019,.532,0],()=>{
    egg(skin,.008,.123,0,.18,.175,.17);
    egg(white,-.107,.097,0,.119,.152,.189);
    egg(white,.131,.004,0,.146,.112,.19,-.25);
    sweep(white,[[.15,.046,0,.112],[.16,-.044,0,.114],
      [.126,-.123,0,.072],[.078,-.154,0,.008]],.01,14);
    for(const s of [-1,1]){
      egg(white,.057,.068,s*.126,.076,.091,.062);
      egg(0xf77f58,.132,.087,s*.105,.058,.058,.056);
      egg(skin,.005,.121,s*.172,.04,.052,.032,.3);
      egg(white,.08,.009,s*.142,.071,.086,.054,.5);
      egg(white,.16,-.018,s*.1,.066,.098,.071,.35);
      egg(boot,.171,.151,s*.067,.021,.026,.023,0,.45);
      egg(white,.154,.191,s*.081,.043,.017,.039,-.23);
      egg(white,.218,.051,s*.064,.064,.041,.074,-.33);
    }
    // Wire spectacles, catchlights, and tapered locks around the chin.
    for(const s of [-1,1]){
      const lens=new T.TorusGeometry(.048,.005,6,22);
      lens.rotateY(1.23*s);
      bake(lens,gold,.87,.192,.136,s*.074);
      egg(white,.189,.161,s*.065,.009,.009,.009);
      for(let j=0;j<5;j++){
        const z=s*(.02+j*.033);
        sweep(j%2?0xeddcc9:white,[[.221,.012,z,.032],[.218,-.046,z,.026],
          [.177,-.119+j*.013,z*.76,.018],[.134,-.14+j*.012,z*.58,.002]],.018,7);
      }
    }
    egg(0x8e2c19,.254,.009,0,.025,.027,.034);
    egg(0xff8e65,.207,.097,0,.061,.05,.06,0,.07);
    sweep(scarlet,[[.003,.224,0,.185],[-.03,.322,0,.15],
      [-.124,.407,.007,.108],[-.258,.395,.017,.067],[-.369,.293,.037,.012]],.043,18,5);
    egg(white,.013,.224,0,.221,.065,.208,-.09);
    for(let i=0;i<16;i++){
      const a=tau*i/16;
      egg(white,.013+.172*cos(a),.221-.016*cos(a),.165*sin(a),.055,.049,.055);
    }
    cord(gold,[[.185,.27,0],[.11,.27,.14],[0,.27,.185],[-.15,.27,.127],[-.18,.27,0]],.008);
    egg(white,-.366,.281,.033,.079,.082,.079);
  });

  function update(t,arrival=0){
    clock.value=t;lit.value=arrival;
    const breeze=sin(t*4.7);
    head.rotation.set(.035*sin(t*2.3),-.48-.121*sin(t*1.8)-.29*arrival,.024*breeze-.13*arrival,'YXZ');
    legs[0].rotation.z=.117*sin(t*3.7)-.063;
    legs[1].rotation.z=.102*sin(t*3.7+1.65)+.065;
    scarf.rotation.z=.091*sin(t*5.4)+.066*arrival;
    star.rotation.set(.11,.32*sin(t*3.1),t*.87);
    star.scale.setScalar(1+.17*arrival+.04*breeze);
  }
  update(0);
  return {root,update};
}
