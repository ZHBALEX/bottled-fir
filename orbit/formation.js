  // Frame the greeting in screen space so a tilted Earth cannot crop it.
  const greeting=edition==='aircraft'?createAircraftGreeting():createWaterGreeting();
  function pineGreeting(){
    const age=destination?diffTime(t,destination.at):now-1.5;
    if(age<=0||age>=5.2)return;
    const size=Math.min(scale,radius)*.93;
    const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
    ctx.save();
    ctx.translate(cx,cy+size*.14);
    ctx.save();
    ctx.translate(0,.20*size);ctx.scale(.94,1);
    ctx.globalAlpha=.76*ease((age-.42)/1.14)*(1-ease((age-3.46)/1.43));
    const shade=ctx.createRadialGradient(0,0,0,0,0,size*1.15);
    shade.addColorStop(0,'#02050a');shade.addColorStop(.49,'#02050ae0');shade.addColorStop(1,'#02050a00');
    ctx.fillStyle=shade;ctx.fillRect(-2*size,-2*size,4*size,4*size);
    ctx.restore();
    greeting(ctx,size,age,unit);
    ctx.globalAlpha=ease((age-1.2)*1.9)*(1-ease((age-3.45)*1.8));
    haze(ctx,0,-.89*size,20*unit,'255,215,156',.4);
    ctx.fillStyle='#ffe4ba';spark(ctx,0,-.89*size,8*unit);
    ctx.restore();
  }
