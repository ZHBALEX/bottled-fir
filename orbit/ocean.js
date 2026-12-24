// Advect passive tracers in a periodic two-dimensional streamfunction.
// Basin-scale recirculation + smaller, slowly wandering eddies. Illustrative
// flow, not an ocean forecast. The surface shader suppresses trails on land.
function oceanField(x,y,t){
  const a=x*Math.PI*2,b=y*Math.PI*2;
  let u=6*Math.cos(11*b+.35*Math.sin(5*a)),v=0;
  for(const [kx,ky,w,s] of waves){
    const X=kx*a+s*t+.64*Math.sin(3*b+.08*t),Y=ky*b-s*t*.73;
    u+=w*(Math.sin(X)*Math.cos(Y)+1.92/ky*Math.cos(3*b+.08*t)*Math.cos(X)*Math.sin(Y));
    v-=w*kx/ky*Math.cos(X)*Math.sin(Y);
  }
  return [u,v*.73];
}
const waves=[[6,3,11,.09],[11,7,6,-.14],[19,11,5,.18],[32,16,3.2,-.2],[48,27,2,.25]];
function makeOcean(){
  const canvas=document.createElement('canvas'),w=canvas.width=1536,h=canvas.height=768;
  const ctx=canvas.getContext('2d',{alpha:false});
  const tex=new THREE.CanvasTexture(canvas);
  tex.wrapS=THREE.RepeatWrapping;tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;
  let seed=19,last=0;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const particles=Array.from({length:5800},()=>({x:random()*w,y:random()*h,age:random()*4}));
  function step(t,dt){
    ctx.fillStyle='rgba(0,0,0,'+(1-Math.exp(-1.38*dt))+')';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#fff';ctx.lineWidth=1.38;ctx.lineCap='round';ctx.beginPath();
    for(const p of particles){
      if((p.age-=dt)<0||p.y<0||p.y>h){p.x=random()*w;p.y=random()*h;p.age=1+random()*4}
      const [u,v]=oceanField(p.x/w,p.y/h,t);
      ctx.moveTo(p.x,p.y);p.x+=u*dt;p.y+=v*dt;ctx.lineTo(p.x,p.y);p.x=wrap(p.x,w);
    }
    ctx.stroke();tex.needsUpdate=true;
  }
  for(let i=-10;i<0;i++)step(i*.14,.14);
  return {tex,update(t){
    if(t<last)last=t;
    if(t-last>=.05){step(t,Math.min(.14,t-last));last=t}
  }};
}
