/* Small local forced free-surface model. Linear shallow-water wave equation,
   not a 3-D multiphase solver. Snapshots are computed once in a worker.
   World units are illustrative, not dimensional predictions for the real ER-3. */
'use strict';
importScripts('cinema-path.js?v=8');
const NX=129,NZ=97,DX=.5,DZ=.5,LX=64,LZ=48,DT=1/60,C=4.4,FPS=12,DURATION=34;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function sm(a,b,t){let q=clamp((t-a)/(b-a),0,1);return q*q*(3-2*q);}
const pose=globalThis.VoyagePath.pose;
function calculate(){
 const n=NX*NZ,h=new Float32Array(n),v=new Float32Array(n),foam=new Float32Array(n),src=new Float32Array(n),damp=new Float32Array(n),frames=DURATION*FPS+1;
 const H_SCALE=1/4096;const all=new Int16Array(frames*n),white=new Uint8Array(frames*n);
 for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){let edge=Math.min(i,j,NX-1-i,NZ-1-j);damp[j*NX+i]=.20+2.8*Math.pow(Math.max(0,1-edge/15),2);}
 const alpha=C*C/(DX*DX),every=60/FPS;let peak=0;
 for(let step=1;step<=DURATION*60;step++){
   const t=step*DT,p=pose(t),old=pose(t-DT),rise=(p.y-old.y)/DT;
   // Pressure/displacement footprint moves along the wetted part of the hull.
   // A signed bow/shoulder/trough source avoids a continuously injected mound.
   const intersect=Math.exp(-Math.pow((p.y-1.9)/4.9,2)),active=intersect*(.62+Math.min(1.6,Math.abs(rise)*.5));
   if(active>.0002){
     let total=0,weight=0;
     for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){
       const k=j*NX+i,x=-LX*.5+i*DX-p.x,z=-LZ*.5+j*DZ;
       const bow=Math.exp(-((x-5)*(x-5)/12+z*z/9));
       const shoulder=Math.exp(-((x+1)*(x+1)/35+(Math.abs(z)-3.7)**2/3.2));
       const trough=Math.exp(-((x+5)*(x+5)/52+z*z/18));
       const w=Math.exp(-(x*x/65+z*z/26));
       src[k]=active*(3.0*bow+2.2*shoulder-1.85*trough);total+=src[k];weight+=w;
     }
     const mean=total/Math.max(weight,1);
     for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){let k=j*NX+i,x=-LX*.5+i*DX-p.x,z=-LZ*.5+j*DZ;src[k]-=mean*Math.exp(-(x*x/65+z*z/26));}
   }else src.fill(0);
   for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){
     const k=j*NX+i,lap=h[k-1]+h[k+1]+h[k-NX]+h[k+NX]-4*h[k];
     v[k]+=DT*(alpha*lap-damp[k]*v[k]+src[k]);
     const slope=Math.hypot(h[k+1]-h[k-1],h[k+NX]-h[k-NX])/(2*DX);
     foam[k]=Math.max(foam[k]*.98,clamp((slope-.15)*1.8+Math.max(0,-lap)*.70,0,1)*.48);
   }
   for(let k=0;k<n;k++){h[k]+=DT*v[k];peak=Math.max(peak,Math.abs(h[k]));}
   if(step%every===0){const offset=step/every*n;for(let k=0;k<n;k++){all[offset+k]=Math.round(clamp(h[k]/H_SCALE,-32767,32767));white[offset+k]=Math.round(255*clamp(foam[k],0,1));}}
 }
 if(!Number.isFinite(peak)||peak>7.9)throw Error('Unstable local free surface');
 return {nx:NX,nz:NZ,lx:LX,lz:LZ,fps:FPS,frames,height:all,heightScale:H_SCALE,foam:white,peak};
}
self.onmessage=()=>{try{const result=calculate();self.postMessage(result,[result.height.buffer,result.foam.buffer]);}catch(e){self.postMessage({error:String(e)});}};