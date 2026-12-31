/* Shared deterministic flight path: worker, camera, wake and effects use the same clock. */
(function(g){'use strict';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const s=(a,b,t)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u);};
function pose(t){return {x:-23+1.45*t+.85*Math.max(0,t-25),y:-15+17.4*s(4,14,t)+1.4*s(14,19,t)+33*s(24,40,t),pitch:.23*(s(4,8,t)-s(13,17,t))+.16*(s(24,28,t)-s(34,39,t)),roll:.018*Math.sin(t*1.1)*(1-s(24,35,t))};}
function weather(t){return {storm:s(6,11,t)*(1-s(23,35,t)),dawn:s(21,39,t),air:s(18,29,t),deploy:s(10,21,t),wet:s(8,13,t)*(1-s(25,34,t)),flash:(Math.exp(-Math.pow((t-12.1)/.12,2))+.65*Math.exp(-Math.pow((t-12.38)/.09,2))+.6*Math.exp(-Math.pow((t-18.7)/.14,2)))*(1-s(21,25,t))};}
g.VoyagePath={duration:48,pose,weather,s,clamp};
})(globalThis);