// Small, fictional spacecraft. Their circular orbits are in the same
// geographic frame as the surface, so the globe occludes the far side.
function spacecraft(parent,enabled){
  if(!enabled)return ()=>{};
  const T=THREE;
  const paint=hex=>new T.MeshBasicMaterial({color:hex});
  const white=paint(0xeeeeeb),silver=paint(0xa9bbcb),cell=paint(0x586b81);
  const box=new T.BoxGeometry(),tube=new T.CylinderGeometry(.5,.5,1,10);
  function vehicle(station){
    const model=new T.Group();
    function add(shape,mat,x,y,z,a,b,c){
      const m=new T.Mesh(shape,mat);
      m.position.set(x,y,z);m.scale.set(a,b,c);model.add(m);
    }
    add(box,silver,0,0,0,1.94,.059,.07);
    add(tube,white,0,0,0,.21,.86,.21);
    add(tube,silver,0,.21,0,.24,.075,.24);
    for(const sign of [-1,1]){
      if(station)add(tube,white,sign*.18,-.09,0,.115,.42,.115);
      for(const x of station?[.52,.88]:[.61]){
        const width=station?.275:.69;
        add(box,silver,x*sign,0,0,width,station?1.08:.51,.042);
        for(const j of [-1,1]){
          add(box,cell,x*sign,(station?.28:.14)*j,.001,width-.045,station?.44:.17,.052);
          add(box,white,x*sign,(station?.28:.14)*j,0,width,.025,.06);
        }
      }
    }
    if(station)add(box,white,0,-.42,0,.55,.079,.08);
    else add(tube,white,0,.38,0,.36,.067,.36);
    return model;
  }
  const orbiters=[[1.145,52,37,1.14,81],[1.105,-31,153,2.41,63],[1.18,73,-74,4.82,106]].map(([r,i,node,start,period],k)=>{
    const plane=new T.Group(),model=vehicle(k===0),q=new T.Quaternion(),axis=new T.Quaternion();
    parent.add(plane);plane.add(model);
    plane.rotation.set(0,node*RAD,i*RAD,'YXZ');
    return (t,s)=>{
      const a=start+t*2*Math.PI/period;
      model.position.set(r*Math.cos(a),0,r*Math.sin(a));
      model.scale.setScalar(s*(k===0?.39:.26));
      // Limit foreshortening so arrays remain legible at ten pixels.
      plane.getWorldQuaternion(q);
      axis.setFromEuler(new T.Euler(.32*Math.sin(a),.44*Math.cos(a),a+.5));
      model.quaternion.copy(q.invert()).multiply(axis);
    };
  });
  return (t,s)=>orbiters.forEach(step=>step(t,s));
}
