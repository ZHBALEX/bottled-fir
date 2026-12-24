// The maps share an equirectangular projection. Shade in display space to
// keep the optical highlights independent of the renderer's tone mapping.
const sphereVertex=`
  varying vec3 local,eyeN,eyeP;
  void main(){
    local=position;
    eyeN=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    eyeP=p.xyz;
    gl_Position=projectionMatrix*p;
  }`;
const lightMath=`
  varying vec3 local,eyeN,eyeP;
  uniform float clock,daylight,bounce;
  float sat(float x){return clamp(x,0.,1.);}
  float line(float x,float w,float f){return 1.-smoothstep(w-f,w+f,abs(x));}
  float spec(vec3 d,vec3 h,float s){return pow(sat(dot(d,normalize(h))),s);}
  vec2 atlas(vec3 p){
    p=normalize(p);
    return vec2(.5+.15915494*atan(p.x,p.z),.5+.318309886*asin(clamp(p.y,-1.,1.)));
  }
  uniform vec3 solar;
  vec3 sun(){return normalize(solar);}
  vec3 noise3(vec3 p){
    return sin(p+sin(p.yzx*1.37+cos(p.zxy*1.28)));
  }`;
const earthFragment=lightMath+`
  uniform sampler2D dayMap, currents;
  void main(){
    vec3 p=normalize(local),N=normalize(eyeN);
    float facing=sat(N.z),edge=1.-facing;
    vec3 L=sun();float a=dot(N,L);
    vec2 uv=atlas(p);
    // Remove the longitude discontinuity from mip selection.
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    dx.x-=floor(dx.x+.5);dy.x-=floor(dy.x+.5);
    vec3 base=textureGrad(dayMap,uv,dx*.84,dy*.84).rgb;
    
    float land=smoothstep(.015,.09,base.r-base.b*.64+.02);
    float tone=dot(base,vec3(.29,.61,.10));
    float sea=.125+.19*base.g;
    float grey=mix(sea,.19+.66*pow(tone,.68),land);
    float lit=smoothstep(-.119,.16,a);
    float diffuse=.16+lit*(.25+.62*sqrt(max(a,0.)));
    float ice=smoothstep(.52,.9,tone);
    vec3 c=vec3(.91,.946,.99)*(grey*diffuse+.009+.018*land);
    c+=vec3(.18,.20,.22)*ice*lit;
    c+=vec3(.042,.052,.064)*pow(edge,1.65);
    c+=vec3(.45,.53,.64)*pow(edge,7.)*(.24+.7*lit);
    c+=vec3(.35,.43,.52)*pow(edge,27.);
    float stream=texture2D(currents,uv).r;
    float ocean=(1.-smoothstep(.01,.34,land))*smoothstep(.012,.065,base.b-base.r);
    c+=vec3((stream-.085)*(.040+.046*lit)*ocean*smoothstep(.13,.55,facing));
    gl_FragColor=vec4(c,1.);
  }`;
function makeGlobe(maps){
  const T=THREE;
  const u={clock:{value:0},daylight:{value:0},bounce:{value:0}};
  for(const [i,name] of ['dayMap'].entries()){
    const map=maps[i];
    map.wrapS=T.RepeatWrapping;
    map.anisotropy=2;
    u[name]={value:map};
  }
  const ocean=makeOcean();u.currents={value:ocean.tex};
  const body=new T.Group(),spin=new T.Group();
  body.add(spin);
  function sphere(radius,fragmentShader,glass=false){
    const mesh=new T.Mesh(new T.SphereGeometry(radius,160,100),new T.ShaderMaterial({
      vertexShader:sphereVertex,fragmentShader,uniforms:u,transparent:glass,depthWrite:!glass
    }));
    spin.add(mesh);return mesh;
  }
  sphere(1,earthFragment);
  u.solar={value:new T.Vector3()};u.pixels={value:0};
  return {body,spin,u,ocean};
}
