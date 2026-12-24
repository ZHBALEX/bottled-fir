// All custom colors and reflections are authored in display space. Pass one
// stores the interior/back surfaces. Pass two bends that radiance through gel.
const recipes=[
  ['Pine','#129269','#026044','#99ffc1','#00251f','#d01020'],
  ['Lagoon','#19b5c7','#007b89','#92faff','#042d45','#fa6522'],
  ['Blossom','#f592a8','#e84e7a','#ffe3c5','#611134','#c01c46'],
  ['Honey','#efad40','#e89c14','#fff4a1','#752514','#d52613']
];
function srgb(s) {
  return new THREE.Vector3(...String(s).slice(1).match(/../g).map(q=>parseInt(q,16)/255));
}
const vertexGL=`
varying vec3 vN,vP,localP;
varying vec2 profile;
void main(){
  vec3 n=normal;
  vec4 pt=vec4(position,1.);
  #ifdef USE_INSTANCING
    n=mat3(instanceMatrix)*n;
    pt=instanceMatrix*pt;
  #endif
  vN=normalMatrix*n;
  localP=pt.xyz;
  profile=uv;
  vec4 mv=modelViewMatrix*pt;
  vP=mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;
const optics=`
varying vec3 vN,vP,localP;
varying vec2 profile;
uniform vec3 base,tint,deep,lacquer;
uniform float time;
const vec3 key=vec3(-.558,.705,.438);
const vec3 rim=vec3(.790,.430,-.437);
float sat(float x){return clamp(x,0.,1.);}
float band(float x,float w,float blur){return 1.-smoothstep(w-blur,w+blur,abs(x));}
float spot(vec3 x,vec3 y,float power){return pow(max(0.,dot(x,y)),power);}
float grain(vec3 p){p=fract(.1031*p);p+=dot(p,p.yzx+31.32);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){
  vec3 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(grain(i),grain(i+vec3(1,0,0)),f.x),
             mix(grain(i+vec3(0,1,0)),grain(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(grain(i+vec3(0,0,1)),grain(i+vec3(1,0,1)),f.x),
             mix(grain(i+vec3(0,1,1)),grain(i+1.),f.x),f.y),f.z);
}
// Reflected studio silk, two narrow rim panels and a split window.
vec3 studio(vec3 R,float rough){
  float b=.011+.19*rough;
  float u=.784*R.x+.621*R.z;
  float v=R.y+.10*R.x;
  float box=band(u+.053*v,.265,b)*band(v-.32,.331,b*1.5)*smoothstep(.02,.31,R.z);
  box*=1.-.86*band(u+.053*v+.155,.016,.011+.11*rough);
  float strip=band(R.z+.11+.22*R.y,.096,b)*band(R.y-.23,.59,b)*smoothstep(.23,.6,R.x);
  float edge=band(R.z+.4-.08*R.y,.047,b)*band(R.y-.15,.62,b)*step(R.x,0.);
  vec3 c=vec3(1.,1.,.992)*(box*(.55+.59*v)+.74*edge);
  c+=vec3(1.,.95,.84)*(.84*strip+.30*spot(R,rim,14.));
  c+=vec3(1.,1.,.99)*(.62*smoothstep(.856-b,.92+b,R.y)+.47*spot(R,key,26.));
  c+=vec3(.79,.91,1.)*.41*spot(R,vec3(.327,.52,.789),74.);
  return c;
}
`;
const backGL=optics+`
void main(){
  vec3 N=normalize(vN),V=normalize(-vP),R=reflect(-V,N);
  float g=.48-.36*N.y+.17*sin(11.*N.x+localP.y*.132);
  float bands=pow(abs(sin(14.*N.y+6.*R.x+8.*profile.x)),8.);
  vec3 c=mix(deep,base,sat(g*1.6))+(tint-base)*sat(g*g+.52*bands);
  c+=studio(R,.18)*tint*.72+pow(1.-abs(dot(N,V)),2.)*tint*.45;
  gl_FragColor=vec4(c,1.);
}`;
const gelGL=optics+`
uniform sampler2D inside;
uniform vec2 pixels;
uniform float layer;
void main(){
  vec3 p=localP/55.;
  vec3 w=sin(p.yzx*17.+sin(p.zxy*13.));
  vec3 N=normalize(normalize(vN)+.008*w+.005*sin(p.zxy*32.+w));
  vec3 V=normalize(-vP),R=reflect(-V,N);
  float nv=sat(dot(N,V)),fres=pow(1.-nv,3.);
  float t=profile.x;
  float occlusion=layer<.5 ? 1. : mix(.14,1.,smoothstep(.30,.54,t-.027*sin(4.*p.x+3.*p.z)));
  float thick=nv*(.42+.58*profile.y)*(.61+.13*layer);
  float light=.30+.48*sat(dot(N,key))+.16*N.y+.18*sat(dot(N,rim));
  float backlit=sat(.27-N.x*.48+N.z*.14-N.y*.22);
  vec3 body=mix(deep,base,sat(.38+.73*light+.26*backlit-.46*thick));
  vec3 T=refract(-V,N,.738);
  vec2 coord=gl_FragCoord.xy/pixels;
  vec2 bend=(T.xy+.76*V.xy)*(.042+.102*thick)*vec2(pixels.y/pixels.x,1.);
  vec3 through=mix(texture2D(inside,coord+bend).rgb,texture2D(inside,coord+1.36*bend).rgb,.25);
  through=through*(.57+.43*tint)+base*(.06+.10*backlit);
  body=mix(body,through,.61)*(.70+.26*light);
  float focus=pow(sat(.51+.49*sin(N.y*13.+p.y*3.+R.x*2.1+.4*w.z)),6.);
  float pool=pow(sat(.57-.52*N.y),2.)+.15;
  body+=tint*(.74*(.16*focus+.32*pool*(.26+.74*backlit)+.13*pow(1.-nv,1.4)
       +.042*smoothstep(.51,.68,t))+.022+.04*backlit);
  body=mix(deep*.68,body,occlusion)*(.42+.58*smoothstep(0.,.28,nv));
  body+=.72*tint*(.37*band(nv-.17,.048,.049)+.16*band(nv-.37,.023,.023))*occlusion;
  body+=.12*(1.-occlusion)*tint*pow(1.-nv,2.);
  body+=(studio(R,.14)*(.56+.36*fres)+vec3(.16)*fres)*.9*(.43+.57*occlusion);
  body+=.79*(.74*spot(R,key,190.)+.48*spot(R,rim,145.));
  body+=vec3(.17,.21,.20)*pow(1.-nv,8.)*.9;
  float fleck=smoothstep(.977,.999,grain(floor(p*74.)));
  body+=fleck*.63*pow(.5+.5*sin(70.*p.y+10.*N.x+time*1.3),4.)*vec3(1.,.93,.58);
  gl_FragColor=vec4(body,1.);
}`;
const ornamentGL=optics+`
uniform vec3 paint;
uniform float kind,shine;
void main() {
  vec3 N=normalize(vN),V=normalize(-vP),R=reflect(-V,N);
  float nv=sat(dot(N,V)),fres=pow(1.-nv,3.);
  float k=.5+.5*dot(N,key);
  vec3 box=studio(R,.045+.42*(1.-shine)),c;
  float floorLight=smoothstep(.0,.55,-R.y);
  float horizon=smoothstep(-.14,.12,R.y+.13*R.x);
  float ceiling=smoothstep(.32,.93,R.y);
  float peak=spot(R,key,140.)+.86*spot(R,rim,280.);
  if(kind<.5){
    vec3 gold=mix(vec3(.83,.47,.105),vec3(1.,.827,.432),k);
    float amp=.32+.53*horizon+.53*floorLight+.23*ceiling;
    amp*=1.-.42*band(R.x+.19*R.y-.62,.13,.095)*horizon;
    amp+=.18*R.x-.03*R.z;
    c=gold*mix(.90,amp,.54+.46*shine);
    c+=shine*(.17*vec3(1.,.94,.78)*ceiling+box*vec3(.87,.79,.61)+.85*peak);
    c+=vec3(.31,.27,.14)*fres;
  }else if(kind<1.5){
    c=lacquer*(.42+.68*k*k+.22*floorLight-.21*band(R.y,.15,.17));
    c+=lacquer*.31*spot(R,vec3(.338,-.90,.27),5.);
    c+=(.11+.83*shine)*(box*(.55+.35*fres)+peak);
    c+=fres*mix(lacquer,vec3(.99,.972,.924),.49)*.62;
  }else{
    c=paint*(.53+.52*k+.1*floorLight);
    c+=shine*(box*.63+.53*peak)+fres*(.03+.14*shine);
    c+=vec3(.06,.095,.09)*sat(N.x-.61)*.5;
  }
  gl_FragColor=vec4(c,1.);
}`;
const sparkleVS=`
attribute vec2 data;
uniform float pixelScale,time,kind;
varying vec2 detail;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  float p=.5+.5*sin(time*(1.1+.3*fract(data.y))+data.y);
  float energy=kind==2.?.28+.72*pow(p,2.):.74+.28*p;
  gl_Position=projectionMatrix*mv;
  gl_PointSize=max(1.,data.x*pixelScale/(-mv.z)*(.72+.28*energy));
  detail=vec2(energy,data.y);
}`;
const sparkleFS=`
uniform float kind;
varying vec2 detail;
void main(){
  vec2 p=2.*gl_PointCoord-1.;float r=length(p);
  if(r>1.)discard;
  vec3 c=vec3(1.);
  float a=detail.x;
  if(kind<.5){
    float bulb=1.-smoothstep(.09,.20,r);
    a*=bulb+.75*pow(1.-r,3.);
    c=mix(vec3(1.,.64,.11),vec3(1.,1.,.89),bulb+.47*exp(-11.*r));
  }else if(kind<1.5){
    float ring=smoothstep(.52,.85,r);
    c=mix(vec3(.05,.39,.38),vec3(1.,1.,.963),smoothstep(-.2,.71,-p.x-p.y));
    if(r<.44 && p.y>.1)c+=.51;
    a*=.22+.50*ring;
  }else{
    float stars=pow(max(0.,1.-sqrt(1.3*abs(p.x))-sqrt(abs(p.y))),.43);
    a*=1.65*stars+.34*pow(1.-r,4.);
    c=mix(vec3(1.,.78,.23),vec3(1.),1.-r);
  }
  gl_FragColor=vec4(c,clamp(a,0.,1.));
}`;
function materialShop(shared,inside){
  const u=value=>({value});
  function shader(fragmentShader,extra={},options={}){
    return new THREE.ShaderMaterial({vertexShader:vertexGL,fragmentShader,uniforms:{...shared,...extra},...options});
  }
  function points(kind){
    return shader(sparkleFS,{kind:u(kind)},{vertexShader:sparkleVS,transparent:true,depthWrite:false});
  }
  function paint(kind,color,shine){
    return shader(ornamentGL,{kind:u(kind),paint:u(srgb(color)),shine:u(shine)});
  }
  return {
    shader,u,inner:shader(backGL,{},{side:THREE.BackSide}),
    jelly:[0,1,2,3].map(layer=>shader(gelGL,{layer:u(layer),inside:u(inside)})),
    gold:paint(0,'#ffc953',.91),red:paint(1,'#fa1817',.95),pearl:paint(2,'#fff4df',.71),
    black:paint(2,'#160e19',1),toy:(hex,gloss=.4)=>paint(2,hex,gloss),
    lights:points(0),bubbles:points(1),glints:points(2)
  };
}
