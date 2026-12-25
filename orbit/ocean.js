// OSCAR grid starts at 20 E, 80 N. Return east/north in m/s.
// Reject cells touching missing data instead of crossing land.
let fieldBytes;
function oceanField(x,y){
  fieldBytes??=atob(oscar);
  const i=wrap(x*1080-600,1080),j=y*540-30;
  if(j<0||j>=480)return null;
  const col=Math.floor(i),row=Math.floor(j),a=i-col,b=j-row;
  const left=2*(row*1080+col),right=left+(col===1079?-2158:2);
  const f=fieldBytes;
  if(!f.charCodeAt(left)||!f.charCodeAt(right)||!f.charCodeAt(left+2160)||!f.charCodeAt(right+2160))return null;
  function sample(k){
    const l=left+k,r=right+k;
    return (((1-a)*f.charCodeAt(l)+a*f.charCodeAt(r))*(1-b)+
      ((1-a)*f.charCodeAt(l+2160)+a*f.charCodeAt(r+2160))*b-128)/64;
  }
  return [sample(0),sample(1)];
}
// Project the velocity onto the atlas, compressing speed for legibility.
function drift(x,y){
  const flow=oceanField(x,y);
  if(!flow)return null;
  const [u,v]=flow,speed=Math.hypot(u,v);
  if(speed<.018)return null;
  const gain=.021/(.42+speed);
  return [gain*u/Math.sin(Math.PI*y),-2*gain*v,speed];
}
function makeOcean(){
  const canvas=document.createElement('canvas'),w=canvas.width=2048,h=canvas.height=1024;
  const ctx=canvas.getContext('2d',{alpha:false});
  const tex=new THREE.CanvasTexture(canvas);
  tex.wrapS=THREE.RepeatWrapping;tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;
  let seed=19,last=0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  function spawn(p){
    for(let n=0;n<16;n++){
      p.x=random();p.y=.07+.86*random();
      const f=drift(p.x,p.y);
      if(f&&random()<.32+f[2]*1.4)break;
    }
    p.age=1.6+random()*3;
  }
  const particles=Array.from({length:9700},()=>{const p={};spawn(p);p.age*=random();return p});
  function step(dt){
    ctx.fillStyle='rgba(0,0,0,'+(1-Math.exp(-1.65*dt))+')';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#fff';ctx.lineWidth=1.25;ctx.lineCap='round';ctx.beginPath();
    for(const p of particles){
      const d=drift(p.x,p.y);
      if(!d||(p.age-=dt)<0){spawn(p);continue}
      const mid=drift(p.x+d[0]*dt/2,p.y+d[1]*dt/2);
      if(!mid){spawn(p);continue}
      const x=p.x+mid[0]*dt,y=p.y+mid[1]*dt;
      if(!oceanField(x,y)){spawn(p);continue}
      ctx.moveTo(w*p.x,h*p.y);ctx.lineTo(w*x,h*y);
      if(x<0||x>=1){
        const shift=x<0?1:-1;
        ctx.moveTo(w*(p.x+shift),h*p.y);ctx.lineTo(w*(x+shift),h*y);
      }
      p.x=wrap(x,1);p.y=y;
    }
    ctx.stroke();tex.needsUpdate=true;
  }
  for(let i=0;i<15;i++)step(.07);
  return {tex,update(t){
    if(t<last)last=t;
    if(t-last>=.05){step(Math.min(.075,t-last));last=t}
  }};
}
