const RAD=Math.PI/180;
const normalAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
class Experiment {
  constructor(){
    this.s=new Liquid();
    this.reset();
  }
  reset(){
    this.gravity=1;this.viscosity=.23;this.flex=.68;
    this.palette=0;this.bottle=true;this.jelly=false;this.festive=true;this.glassStyle=0;this.auto=false;
    this.paused=false;
    this.time=0;this.rotation=0;
    this.refill();
  }
  refill(){
    this.angle=0;this.target=0;this.omega=0;
    this.cork=true;this.pull=0;this.stopper=null;this.park=null;
    this.stir=null;this.swirlAge=4;this.direction=-1;
    this.x=0;this.vx=0;this.z=0;this.vz=0;this.dropAge=-1;
    this.grip=null;this.side=0;this.accel=0;
    this.travelYaw=0;this.limitX=145;this.limitY=126;
    this.drops=[];this.kick=0;this.impulses=[];
    this.generation=(this.generation||0)+1;
    this.s.clear();
  }
  flip(){
    const a=normalAngle(this.angle);
    this.target=bound(this.angle-a+(Math.abs(a)>Math.PI/2 ? 0 : a<-.01 ? -Math.PI : Math.PI),-Math.PI,Math.PI);
  }
  ripple(x=0,z=0,force=180,radius=22){
    if(this.s.n && this.impulses.length<20)this.impulses.push({x,z,force,radius});
  }
  swirl(){
    this.kick=.7;this.swirlAge=0;this.direction*=-1;
    this.ripple(-68*this.direction,26,-330,31);
  }
  drop(){
    if(this.dropAge<0 && !this.grip){
      this.dropAge=0;this.dropStart=this.z;
    }
  }
  toggle(){this.stopper=null;this.park=null;this.cork=!this.cork}
  parkCork(pose){
    if(!pose)return;
    this.pull=this.cork?0:1;
    this.park={pose,age:0};
  }
  corkPose(){
    if(this.stopper)return this.stopper;
    const p=this.pull;
    const end={x:p*116,y:-250-p*7-41*Math.sin(Math.PI*p),a:.76*p};
    if(!this.park)return end;
    const {pose,age}=this.park;
    const t=1-(1-age/.26)**3;
    for(const k of ['x','y','a'])end[k]=pose[k]+(end[k]-pose[k])*t;
    end.y-=Math.sin(t*Math.PI)*Math.min(30,Math.abs(pose.x-end.x)*.49);
    return end;
  }
  // A grab is a spring constraint at the picked point. Keep event rates out
  // of the solver: the hand supplies targets, and the body moves at 90 Hz.
  grab(yaw,rx,ry,limitX,limitY){
    this.dropAge=-1;this.auto=false;this.paused=false;
    this.travelYaw=yaw;this.limitX=limitX;this.limitY=limitY;
    this.grip={x:this.x,y:this.z,ox:this.x,oy:this.z,rx,ry};
  }
  drag(dx,dy){
    const grip=this.grip;
    if(!grip)return;
    grip.x=bound(grip.ox+dx,-this.limitX,this.limitX);
    grip.y=bound(grip.oy+dy,-this.limitY,48);
  }
  release(u=0,v=0,cancel=false){
    if(!this.grip)return;
    this.grip=null;
    if(cancel){this.vx=0;this.vz=0;return}
    // Blend pointer velocity with the body's momentum. A short flick can
    // start and finish within one display frame.
    this.vx=bound(.42*this.vx+.58*u,-980,980);
    this.vz=bound(.42*this.vz+.58*v,-860,820);
    this.omega=bound(this.omega+this.vx*.00155,-4.5,4.5);
  }
  emit(x,y,u,v,id){
    const a=this.angle,co=Math.cos(a),si=Math.sin(a);
    const ux=u-this.omega*y,vy=v+this.omega*x;
    const ca=Math.cos(this.travelYaw),sa=Math.sin(this.travelYaw);
    this.drops.push({x:x*co-y*si+this.x*ca,y:y*co+x*si+this.z,z:-this.x*sa,
      vx:ux*co-vy*si+this.vx*ca,vy:vy*co+ux*si+this.vz,vz:-this.vx*sa,offset:Math.sin(id*2.4)*3,r:1.9+(id%7)*.31,life:0});
  }
  move(g){
    const grip=this.grip,oldX=this.vx,oldY=this.vz;
    let tilt=0;
    if(grip){
      const dx=grip.x-this.x,dy=grip.y-this.z;
      this.vx+=DT*(1820*dx-73*this.vx);
      this.vz+=DT*(1820*dy-73*this.vz);
      this.vx=bound(this.vx,-1480,1480);this.vz=bound(this.vz,-1290,1290);
      // The edge of the bottle has more leverage than its centre.
      tilt=bound((.0026*dx+(grip.rx*dy-grip.ry*dx)*.000037+.00031*this.vx)
        *Math.cos(this.travelYaw),-.61,.61);
      this.z+=this.vz*DT;
    }else{
      this.vx+=DT*(-20*this.x-5.9*this.vx);
      if(this.dropAge>=0)this.dropAge+=DT;
      if(this.dropAge>=0 && this.dropAge<=.34){
        const f=this.dropAge/.34;
        const y=this.dropStart+(-96-this.dropStart)*(.5-.5*Math.cos(Math.PI*f));
        this.vz=(y-this.z)/DT;this.z=y;
        tilt=.164*Math.sin(this.dropAge*6.1);
      }else if(this.z>0){
        // Return smoothly from a downward drag into the soft studio floor.
        this.vz+=DT*(-425*this.z-31*this.vz);
        this.z+=DT*this.vz;
        if(this.z>.1 && this.vz>0)this.vz*=.32;
        if(this.z<=.1 && Math.abs(this.vz)<8){this.z=0;this.vz=0}
      }else if(this.z!==0 || this.vz!==0 || this.dropAge>=0){
        this.vz+=g*DT;this.z+=this.vz*DT;
        if(this.z>=0){
          const impact=this.vz;
          this.z=0;
          this.vz=impact>62?-.29*impact:0;
          this.dropAge=-1;
          if(impact>50){
            this.ripple(-65,58,-Math.min(450,impact*.8),27);
            this.ripple(62,-37,-Math.min(320,impact*.7),19);
            this.omega+=bound(-.002*this.vx+.0012*impact,-1.9,1.9);
          }
        }
      }
    }
    this.x+=DT*this.vx;
    if(Math.abs(this.x)>this.limitX){
      this.x=Math.sign(this.x)*this.limitX;this.vx*=grip?0:-.41;
    }
    if(this.z< -this.limitY){this.z=-this.limitY;this.vz=Math.max(0,-.27*this.vz)}
    if(!grip && Math.abs(this.vx)<.32 && Math.abs(this.x)<.075)this.vx=this.x=0;
    // Filter impact shocks over ~35ms, preserving the impulse that drives
    // pressure and tree deflection without exceeding the marker CFL limit.
    this.side+=.29*(bound((this.vx-oldX)/DT,-33000,33000)-this.side);
    this.accel+=.29*(bound((this.vz-oldY)/DT,-38000,38000)-this.accel);
    const old=this.omega;
    this.omega+=DT*bound(111*(this.target+tilt-this.angle)-17*this.omega,-38,38);
    this.omega=bound(this.omega,-4.85,4.85);
    this.angle+=this.omega*DT;
    if(Math.abs(this.target-this.angle)<.0003 && Math.abs(this.omega)<.003 && !grip && this.dropAge<0){
      this.angle=this.target;this.omega=0;
    }
    return (this.omega-old)/DT;
  }
  step(){
    if(this.paused)return;
    this.time+=DT;
    const g=1180*this.gravity;
    if(this.park && (this.park.age+=DT)>=.26)this.park=null;
    if(!this.stopper){
      this.pull+=bound((+!this.cork-this.pull)*.185,-.085,.085);
      if(Math.abs(+!this.cork-this.pull)<.002)this.pull=+!this.cork;
    }
    const alpha=this.move(g);
    const swirl=this.swirlAge<.87?this.direction*1.18*Math.sin(Math.PI*this.swirlAge/.87):0;
    this.swirlAge+=DT;
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i];d.vy+=g*DT;d.y+=d.vy*DT;d.x+=d.vx*DT;d.z+=d.vz*DT;d.life+=DT;
      if(d.y>660 || Math.abs(d.x)>720 || d.life>2){
        this.drops[i]=this.drops[this.drops.length-1];this.drops.pop();
      }
    }
    this.s.step({angle:this.angle,omega:this.omega,alpha,accel:this.accel,
      side:this.side*Math.cos(this.travelYaw),gravity:g,swirl,
      flex:this.flex,viscosity:this.viscosity,cork:this.cork,stir:this.stir,
      onExit:(...args)=>this.emit(...args)});
    this.kick=Math.min(1.15,this.kick*Math.exp(-3.9*DT)+
      (Math.abs(this.accel)+Math.abs(this.side))*.000018+Math.abs(alpha)*.0019);
    this.rotation+=this.auto?DT*.31:0;
    if(this.stir && (this.stir.age+=DT)>.08)this.stir=null;
  }
}
