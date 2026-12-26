(()=>{
  // The opening frame precedes the water. Reserve part of the shared GIF
  // palette for the blue tracer filaments and their dark antialiased edges.
  function cardPalette(pixels,water){
    if(!water)return gifenc.quantize(pixels,256);
    const palette=gifenc.quantize(pixels,216);
    const ramps=[[0,5,12],[15,45,71],[34,87,124],[57,145,184],[114,209,233],[230,251,255]];
    for(let i=0;i<5;i++)for(let k=0;k<8;k++)
      palette.push(ramps[i].map((v,c)=>Math.round(v+(ramps[i+1][c]-v)*k/8)));
    return palette;
  }
  const button=el('gif'),status=el('gifStatus'),save=el('saveGif');
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let active=null;
  button.invalidate=()=>{
    if(active)active.cancel=true;
    if(!save.hidden){URL.revokeObjectURL(save.href);save.hidden=true}
    status.textContent='6 秒 · 640 × 640 · 循环播放';
  };
  button.onclick=async()=>{
    if(active){active.cancel=true;return}
    const job=active={cancel:false};
    const url=new URL(el('view').href);
    url.searchParams.set('gif','1');
    const standalone=url.pathname.includes('/winter/');
    save.download=standalone?(url.pathname.endsWith('water.html')?'Water-Cube.gif':'Flight-Formation.gif'):'Christmas-Orbit.gif';
    const frame=document.createElement('iframe');
    frame.style.cssText='position:fixed;left:-700px;top:0;width:640px;height:640px;pointer-events:none';
    frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');
    button.textContent='取消导出';status.textContent='正在准备动画…';
    if(!save.hidden){URL.revokeObjectURL(save.href);save.hidden=true}
    try{
      frame.src=url.href;document.body.append(frame);
      const start=Date.now();
      while(!frame.contentWindow.drawCardFrame){
        if(job.cancel)return;
        if(Date.now()-start>45000)throw Error('Card load timeout');
        await wait(100);
      }
      const out=document.createElement('canvas');
      out.width=out.height=640;
      const c=out.getContext('2d',{willReadFrequently:true});
      const gif=gifenc.GIFEncoder();
      // A shared palette keeps dark gradients stable between frames.
      const first=document.createElement('canvas');
      first.width=first.height=640;
      let palette;
      for(let i=0;i<75;i++){
        if(job.cancel)return;
        frame.contentWindow.drawCardFrame(c);
        if(!i)first.getContext('2d').drawImage(out,0,0);
        // Ease the end back into the opening, leaving the message stationary.
        if(i>=67){
          c.globalAlpha=.5-.5*Math.cos(Math.PI*(i-66)/9);
          c.drawImage(first,0,0);c.globalAlpha=1;
        }
        const pixels=c.getImageData(0,0,640,640).data;
        if(!palette)palette=cardPalette(pixels,url.pathname.endsWith('/water.html'));
        gif.writeFrame(gifenc.applyPalette(pixels,palette),640,640,
          {palette:i?undefined:palette,delay:80,repeat:0});
        status.textContent='正在导出 '+Math.round((i+1)*100/75)+'%';
        await wait(10);
      }
      if(job.cancel)return;
      gif.finish();
      const blob=new Blob([gif.bytesView()],{type:'image/gif'});
      save.href=URL.createObjectURL(blob);save.hidden=false;
      status.textContent='已生成 · '+(blob.size/1048576).toFixed(1)+' MB';
      try{save.click()}catch{status.textContent='请点击保存动图'}
    }catch(error){
      console.error(error);
      status.textContent='导出失败，请在线打开并启用 WebGL 2 后重试。';
    }finally{
      frame.remove();active=null;button.textContent='↓ 导出 GIF';
      if(job.cancel)status.textContent='已取消导出';
    }
  };
})();
