// Five original planforms, painted once at high resolution for small screens.
// All dimensions below are in hundredths of the nominal wingspan.
function createAircraftGreeting(){
  const specs=[
    // spanwise engine positions, wing sweep, body radius, length, paint
    {motors:[17,31],sweep:24,r:6.4,length:102,paint:'#b68a5f'},
    {motors:[19],sweep:18,r:5.8,length:105,paint:'#548196'},
    {motors:[21],sweep:4,r:5.0,length:84,paint:'#b99356',prop:true},
    {motors:[8],sweep:30,r:4.3,length:107,paint:'#6c91b2',aft:true},
    {motors:[13,20],sweep:42,r:4.5,length:119,paint:'#cb9a60',delta:true}
  ];
  function paintPlane(s){
    const tile=document.createElement('canvas');
    tile.width=tile.height=256;
    const c=tile.getContext('2d'),nose=-s.length/2,tail=-nose,r=s.r;
    c.translate(128,128);c.scale(2,2);
    const gradient=(x,y,u,v,...colors)=>{
      const g=c.createLinearGradient(x,y,u,v);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    };
    const fill=(path,color)=>{c.fillStyle=color;c.fill(new Path2D(path))};
    function oval(x,y,a,b,color){
      c.beginPath();c.ellipse(x,y,a,b,0,0,2*Math.PI);c.fillStyle=color;c.fill();
    }
    const root=s.delta?-34:s.prop?-15:-12,tip=root+s.sweep;
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      const wing=s.delta?
        'M1 -39 Q9 -17 18 -10 Q32 -1 47 8 L48 20 L2 23 Z':
        'M2 '+root+' L46 '+tip+' L50 '+(tip-2)+' L49 '+(tip+5)+' L23 '+(tip*.57+7)+' L4 11 Z';
      fill(wing,gradient(0,root,side*9,tip+9,'#f8fcff','#dceaf3','#8598aa'));
      fill('M4 '+root+' L46 '+tip+' L49 '+(tip-2)+' L47 '+(tip+1.8)+' L5 '+(root+3)+' Z',side<0?'#ffffff':'#d7e8f7');
      if(!s.delta){
        fill('M5 8 L23 '+(tip*.57+5)+' L49 '+(tip+3.9)+' L49 '+(tip+5)+' L22 '+(tip*.57+7)+' L5 11Z', '#6d8296');
        fill('M43 '+(tip-1)+' L50 '+(tip-2)+' L49 '+(tip+5)+' L44 '+(tip+4)+' Z',s.paint);
        // Horizontal stabilizers.
        const wide=s.prop?22:18;
        fill('M2 '+(tail-20)+' L'+wide+' '+(tail-8)+' v5 L1 '+(tail-8)+' Z',
          gradient(4,tail-20,4,tail-3,'#f9fcff','#8ba3b8'));
      }
      for(const dx of s.motors){
        const y=s.aft?tail-32:s.delta?9:root+dx/46*s.sweep-5;
        const a=s.aft?2.5:s.prop?3.5:3.65;
        const shell=gradient(dx-a,0,dx+a,0,'#7692ac','#fbfdff','#7890a8');
        oval(dx,y+3,a*.72,10,'#4b6176');
        c.fillStyle=shell;c.fillRect(dx-a,y-2,2*a,11);
        oval(dx,y+9,a,1.75,shell);
        oval(dx,y-2,a,2,'#d2e5ef');oval(dx,y-2,a*.83,1.15,'#354659');
        if(s.prop){
          oval(dx,y-5,11,2.5,'#e0f5ff47');oval(dx,y-5,9,.68,'#e8edf3');
          oval(dx,y-5,1.85,2.5,'#c19b70');
        }
      }
      oval(47,s.delta?9:tip+.6,1.65,1.65,side<0?'#ffb797':'#e5fbff');
      c.restore();
    }
    const hull=gradient(-r,0,r,0,'#8da0af','#fdfdf9','#f7fbff','#c6d9e7','#7088a1');
    c.beginPath();c.moveTo(0,nose);
    c.bezierCurveTo(-r,nose+2,-r,nose+12,-r,nose+19);
    c.lineTo(-r,tail-26);c.quadraticCurveTo(-r*.95,tail-16,0,tail);
    c.quadraticCurveTo(r*.95,tail-16,r,tail-26);c.lineTo(r,nose+19);
    c.bezierCurveTo(r,nose+12,r,nose+2,0,nose);c.fillStyle=hull;c.fill();
    c.save();c.clip();
    oval(0,nose+9,r*.93,3,'#273947');
    oval(0,nose+11,r*.72,1.6,'#d7e7f6');
    c.fillStyle='#46607a';
    for(let y=nose+16;y<tail-23;y+=3.1){
      c.fillRect(-r+.4,y,1.3,1.6);c.fillRect(r-1.8,y,1.25,1.6);
    }
    fill('M-6 '+(tail-25)+' l12 6 v18 h-12 Z',s.paint);
    fill('M0 '+(tail-24)+' l2 21 h-4 Z','#eff7ff');
    c.restore();
    return tile;
  }
  const models=specs.map(paintPlane),formation=[];
  // Stagger the points of each chevron to form three boughs and a trunk.
  const tiers=[0,1,2,1,2,3,2,3,4,5,0,0];
  tiers.forEach((reach,row)=>{
    for(let col=-reach;col<=reach;col++){
      const span=Math.abs(col),side=Math.sign(col)||(row%2===0?-1:1);
      const kind=col===0?[0,1,4,0,2,1,3,0,1,4,2,1][row]:(row*3+span*2)%5;
      formation.push({
        side,kind,phase:row*1.73+span*.91,rank:row/11,
        x:col*(row<7?.136:.126),
        y:-.75+row*.137+span*.038,
        span:col===0?.121:kind===4?.099:.109
      });
    }
  });
  const sat=x=>Math.max(0,Math.min(1,x));
  function flight(p,t){
    const entry=1-sat((t-.51*p.rank)/1.31),exit=sat((t-3.38-.45*p.rank)/1.37);
    const inArc=entry*entry,outArc=exit*exit,phase=t*2+p.phase;
    const x=p.x+p.side*((.61+.28*Math.cos(p.phase))*inArc+1.1*outArc+.006*Math.sin(phase));
    const y=p.y+(1.22-.69*p.rank)*inArc-(.37+1.06*p.rank)*outArc-.009*Math.sin(t*1.6+p.rank);
    const yaw=p.side*(-entry*.74+exit*1.03+.075*Math.abs(p.x)+.021*Math.sin(phase));
    return {x,y,yaw,bank:Math.cos(.86*entry+.74*exit),alpha:sat((1-entry)*2)*sat((1-exit)*1.9)};
  }
  return function draw(ctx,size,age,unit){
    ctx.save();ctx.imageSmoothingEnabled=true;
    ctx.globalCompositeOperation='source-over';
    const opacity=ctx.globalAlpha;
    for(const p of formation){
      const at=flight(p,age);
      if(!at.alpha)continue;
      const prev=flight(p,age-.105);
      const wing=size*p.span*(.71+.29*at.alpha),a=opacity*at.alpha;
      // Feather a pair of condensation trails behind each aircraft.
      ctx.save();ctx.translate(at.x*size,at.y*size);
      const dx=(prev.x-at.x)*size,dy=(prev.y-at.y)*size+.70*wing;
      const trail=ctx.createLinearGradient(0,0,dx,dy);
      trail.addColorStop(0,'#d2eeff77');trail.addColorStop(1,'#a4ceff00');
      ctx.strokeStyle=trail;ctx.lineWidth=.85*unit;ctx.globalAlpha=a;
      ctx.beginPath();
      for(const q of [-1,1]){
        ctx.moveTo(q*wing*.17,.10*wing);
        ctx.lineTo(dx+q*wing*.21,dy);
      }
      ctx.stroke();
      ctx.rotate(at.yaw);ctx.scale(at.bank,1);
      ctx.drawImage(models[p.kind],-.64*wing,-.64*wing,1.28*wing,1.28*wing);
      const glint=Math.max(0,Math.sin(age*4+p.phase))**18;
      if(glint>.02){
        ctx.globalAlpha=a*glint;
        ctx.fillStyle='#fff0cb';ctx.beginPath();ctx.arc(-wing*.45,wing*.08,1.2*unit,0,2*Math.PI);ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  };
}
