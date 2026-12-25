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
