const RAD=Math.PI/180;
const normalAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
class Experiment {
  constructor(){
    this.s=new Liquid();

    this.reset();
  }
  reset(){
    this.gravity=1;this.viscosity=.23;this.flex=.68;
    this.palette=0;this.bottle=true;this.auto=false;this.kick=0;
    this.mode='water';this.paused=false;
    this.time=0;this.rotation=0;
    this.refill();
  }
  refill(){
    this.angle=0;this.target=0;this.omega=0;
    this.cork=true;this.pull=0;
    this.stir=null;this.swirlAge=1;this.direction=-1;
    this.z=0;this.vz=0;this.lift=0;this.dropAge=-1;
    this.drops=[];this.kick=0;
    const s=this.s;
    s.clear();

  }
  flip(){
    const a=normalAngle(this.angle);
    this.target=this.angle-a+(Math.abs(a)>Math.PI/2 ? 0 : a<-.01 ? -Math.PI : Math.PI);
  }
  swirl(){this.kick=.7;this.swirlAge=0;this.direction*=-1}
  drop(){if(this.dropAge<0)this.dropAge=0}
  toggle(){this.cork=!this.cork}
  corkPose(){
    const p=this.pull;
    return {x:p*116,y:-250-p*7-41*Math.sin(Math.PI*p),a:.76*p};
  }
  emit(x,y,u,v,id){
    const a=this.angle,co=Math.cos(a),si=Math.sin(a);
    const ux=u-this.omega*y,vy=v+this.omega*x;
    this.drops.push({x:x*co-y*si,y:y*co+x*si+this.z,
      vx:ux*co-vy*si,vy:vy*co+ux*si+this.vz,r:1.9+(id%7)*.31,life:0});
  }
  step(){
    if(this.paused)return;
    this.time+=DT;
    const g=1180*this.gravity;
    this.pull+=bound((+!this.cork-this.pull)*.185,-.085,.085);
    if(Math.abs(+!this.cork-this.pull)<.002)this.pull=+!this.cork;
    // The prescribed lift is followed by ballistic free fall, floor
    // contact and a damped rebound. Feed the measured acceleration to FLIP.
    let accel=0,wobble=0;
    if(this.dropAge>=0){
      const pre=this.vz;
      this.dropAge+=DT;
      if(this.dropAge<=.38){
        const f=this.dropAge/.38;
        const next=-69*(.5-.5*Math.cos(Math.PI*f));
        this.vz=(next-this.z)/DT;this.z=next;
      }else{
        this.vz+=g*DT;this.z+=this.vz*DT;
        if(this.z>=0){
          this.z=0;this.vz*=-.225;
          if(Math.abs(this.vz)<24){this.dropAge=-1;this.vz=0}
        }
      }
      accel=(this.vz-pre)/DT;
      wobble=.185*Math.sin(this.dropAge*5.4)*Math.max(0,-this.z/69);
    }
    const old=this.omega;
    this.omega+=DT*bound(111*(this.target+wobble-this.angle)-18*this.omega,-34,34);
    this.omega=bound(this.omega,-4.85,4.85);
    this.angle+=this.omega*DT;
    if(Math.abs(this.target-this.angle)<.0003 && Math.abs(this.omega)<.003 && this.dropAge<0){
      this.angle=this.target;this.omega=0;
    }
    const alpha=(this.omega-old)/DT;
    const swirl=this.swirlAge<.72?this.direction*1.06*Math.sin(Math.PI*this.swirlAge/.72):0;
    this.swirlAge+=DT;
    for(let i=this.drops.length-1;i>=0;i--){
      const d=this.drops[i];d.vy+=g*DT;d.y+=d.vy*DT;d.x+=d.vx*DT;d.life+=DT;
      if(d.y>660 || Math.abs(d.x)>620 || d.life>2){
        this.drops[i]=this.drops[this.drops.length-1];this.drops.pop();
      }
    }
    this.s.step({angle:this.angle,omega:this.omega,alpha,accel,gravity:g,swirl,
      flex:this.flex,viscosity:this.viscosity,cork:this.cork,stir:this.stir,
      onExit:(...args)=>this.emit(...args)});
    this.kick=Math.min(1.15,this.kick*Math.exp(-3.2*DT)+Math.abs(accel)*.000026+Math.abs(alpha)*.0024);
    this.rotation+=this.auto?DT*.31:0;
    if(this.stir && (this.stir.age+=DT)>.08)this.stir=null;
  }
}
