// Reflected radiance from a warm tabletop, cool sky, two tall windows
// and the black cards beside them. Values are in linear light.
const glazing=optics+`
uniform vec2 normal2;
uniform sampler2D waveMap;
uniform float hasWater,style;
// Clear studio glass has the neutral sky and a lower concentration of dye.
#define neutral step(2.5,style)
#define lighting (style*(1.-neutral))
float wetLevel(vec3 p){
  vec2 t=vec2(dot(p.xy,vec2(normal2.y,-normal2.x)),p.z);
  vec2 packedH=texture2D(waveMap,(t+vec2(290.,162.))/vec2(580.,324.)).rg;
  return dot(packedH,vec2(256.,1.))*(255./80.)-400.-dot(p.xy,normal2);
}
// Soft bands of light across the back wall. Highlights collect along
// curved wave fronts; sampling the actual wave elevation anchors the drift.
float focusLight(vec2 st,float water){
  vec2 q=st*.039;
  float phase=.44*time+.043*water;
  q+=.63*sin(q.yx*1.24+vec2(phase,-phase))+.33*sin(q.yx*1.75+phase);
  vec2 u=vec2(q.x*.82+q.y*.61,q.y*.82-q.x*.61);
  u+=.84*cos(1.41*u.yx+vec2(phase,-phase));
  float d=abs(sin(u.x+sin(1.15*u.y))-cos(u.y-.41*u.x+phase*.4));
  return exp(-6.*d)*.58+exp(-25.*d)*.42;
}
vec3 gallery(vec3 r,vec3 p){
  float x=r.x+.055*r.y+p.x*.00024;
  float y=r.y+p.y*.00075;
  float a=atan(x,r.z)+.014*sin(.018*p.y)+.0023*sin(.227*p.y+.032*p.x);
  vec3 light=mix(vec3(.018,.026,.034),vec3(.92,.934,.968),smoothstep(.02,.64,y));
  light=mix(light,vec3(.55,.532,.515),1.-smoothstep(-.14,.02,y));
  light*=.84+.16*sin(2.*a+1.6);
  light*=1.-.974*band(abs(a)-2.36,.34,.045);
  float window=band(a+1.33,.181,.037)*band(y-.295,.484,.063);
  window*=1.-.86*band(a+1.40,.012,.005);
  window*=1.-.82*band(y-.315,.012,.006);
  float column=band(a-1.94,.056,.023)*band(y-.18,.68,.06);
  float streak=band(a+1.82,.026,.014)*band(y-.10,.78,.08);
  float ceiling=band(y-.78,.073,.04)*band(a+.38,.96,.09);
  light+=vec3(.86,.96,1.)*(window*(1.25+4.1*sat(y))+streak*4.4);
  light+=vec3(1.,.965,.87)*(column*4.5+ceiling*4.2);
  light+=vec3(1.,1.,.95)*(spot(r,key,70.)*5.+spot(r,rim,150.)*14.);
  vec3 sky=mix(vec3(.98,1.,1.01),vec3(.62,.87,1.2),sat(lighting));
  sky=mix(sky,vec3(1.22,1.02,.78),sat(lighting-1.));
  float highlight=band(a+.92,.071,.013)*band(y-.16,.51,.053);
  light*=mix(1.,.34,sat(lighting*.73)*band(a-.97,1.66,.084));
  light+=highlight*vec3(.65,.78,.92)*(.34+2.25*lighting);
  // Long flags at the sides and a raking softbox above the shoulder.
  light+=vec3(1.,.99,.96)*band(y-.94,.056,.013)*smoothstep(-.12,.43,-x)*5.;
  light+=vec3(.94,.99,1.)*band(a+2.48,.065,.023)*band(y-.14,.7,.048)*9.;
  light+=vec3(1.,.94,.86)*band(a-2.59,.024,.009)*band(y-.22,.75,.083)*6.;
  light+=vec3(1.,1.,.97)*band(a+1.12,.075,.014)*band(y-.73,.21,.019)*5.;
  return light*sky;
}
float fresnel(float cosine,float eta){
  float t=1.-eta*eta*(1.-cosine*cosine);
  if(t<=0.)return 1.;
  float ct=sqrt(t);
  vec2 r=(vec2(eta,1.)*cosine-vec2(1.,eta)*ct)/(vec2(eta,1.)*cosine+vec2(1.,eta)*ct);
  return dot(r,r)*.5;
}
`;
const glassGL=glazing+`
uniform float sideFlag,edgePart,pixelScale;
uniform vec2 pixels;
uniform sampler2D tankImage;
// Off the silhouette the render target is transparent. Complete refracted
// samples against the studio wall, leaving the rest of the canvas clear.
vec3 interior(vec2 uv){
  vec4 tap=texture2D(tankImage,uv);
  return tap.rgb+(1.-tap.a)*vec3(.966,.955,.928);
}
void main(){
  vec3 V=normalize(-vP),p=localP,N=normalize(vN);
  if(dot(N,V)<0.)N=-N;
  float stress=.0027*sin(.11*p.y+.08*p.x+.21*sin(p.z))+.004*sin(p.y*.047+p.x*.022);
  N=normalize(N+vec3(stress+.0024*sin(.187*p.z),.0015*sin(.114*p.x+stress),0.));
  float d=sat(dot(V,N)),f=fresnel(d,1./1.515);
  vec3 R=reflect(-V,N);
  float y=p.y;
  float rim=1.-smoothstep(.07,.29,d);
  vec3 reflected=gallery(R,p);
  float wetH=wetLevel(p);
  float wet=hasWater*smoothstep(-2.6,1.7,wetH);
  float thickness=1.-smoothstep(-235.,-193.,y);
  vec3 tintGlass=vec3(.76,.897,.849);
  float wall=1.-smoothstep(.24,.42,d);
  if(sideFlag<.5){
    vec3 bg=mix(vec3(.90,.882,.829),vec3(.992,.983,.95),sat(.65+.0017*y-.001*p.x));
    float belt=band(d-.31,.046,.043);
    float neck=smoothstep(103.,197.,y);
    float vertical=.38+.16*sin(.023*p.x+.2*neck)+.20*R.x;
    vec3 gray=mix(vec3(.798,.91,.901),vec3(.984,.983,.956),vertical);
    gray=mix(gray,vec3(.534,.645,.695),.36*sat(lighting));
    gray=mix(gray,vec3(.929,.84,.702),.47*sat(lighting-1.));
    bg=mix(bg,gray,.53+.12*neck);
    bg*=1.-.16*wall-.32*belt-.027*neck;
    bg*=1.-.161*band(p.y-188.,6.,6.)*sat(.6+.39*R.x);
    bg+=.042*band(p.y-124.,4.,3.);
    bg-=vec3(.071,.062,.058)*band(d-.59,.12,.104);
    bg+=.076*band(abs(R.x)-.44,.066,.064);
    bg*=mix(vec3(1.),tintGlass,.24+wall*.76);
    bg=mix(bg,vec3(.18,.25,.24),.42*rim);
    bg+=min(.31, .019*reflected.r)*vec3(.95,1.,1.);
    gl_FragColor=vec4(bg,1.);return;
  }
  if(edgePart>.5){
    // A heavy punt and rolled rim have more internal bounces than the body.
    float ledge=smoothstep(.17,1.,abs(N.y));
    if(p.y< -205. && N.z<0.)discard;
    vec3 internal=gallery(reflect(-V,normalize(N+vec3(.06,.26,.0))),p);
    float shade=.29+.297*sin(d*21.+N.y*9.)+.29*R.y;
    vec3 c=mix(vec3(.061,.136,.124),vec3(.94,.97,.952),sat(shade));
    c+=.09*internal+.27*reflected;
    c=mix(c,vec3(.18,.29,.28),.55*rim);
    gl_FragColor=vec4(c,sat(.28+.225*ledge+.23*wall+.19*reflected.g));return;
  }
  // Condensation above the waterline. Anchor the beads in cylindrical
  // coordinates, using their own curved normal for the local lens.
  vec2 pane=vec2(atan(p.x,p.z)*155.,p.y);
  vec2 cell=floor(pane/10.);
  float seed=grain(vec3(cell,.36));
  vec2 delta=fract(pane/10.)-.18-.64*vec2(grain(vec3(cell,3.46)),grain(vec3(cell,7.)));
  float radius=.021+.16*pow(grain(vec3(cell,.27)),4.);
  vec2 dc=delta*vec2(1.07,.93)/radius;
  float beadR=dot(dc,dc);
  float bead=(1.-smoothstep(.67,1.12,beadR))*step(.7,seed)*hasWater*
             smoothstep(1.,6.,-wetH)*(1.-smoothstep(9.,74.,-wetH))*smoothstep(.34,.75,d);
  // Refract through the front air/glass and glass/liquid interfaces.
  // Project a point at the approximate depth of the contents into the
  // multisampled view of the interior. The path collapses towards the rim.
  vec3 glassRay=refract(-V,N,1./1.515);
  vec3 ray=refract(glassRay,N,1.515/mix(1.,1.333,wet));
  vec2 incident=V.xy/max(.24,V.z);
  vec2 inGlass=glassRay.xy/max(.31,-glassRay.z)+incident;
  vec2 inWater=ray.xy/max(.31,-ray.z)+incident;
  float edge=smoothstep(.255,.46,d);
  float lengthWater=(19.+28.*d)*edge*smoothstep(-227.,-196.,y);
  float lengthGlass=7.6+7.2*thickness;
  vec2 shift=inGlass*lengthGlass+inWater*lengthWater;
  // Shorten the sample depth at the rounded shoulder. A single
  // projection plane otherwise splits objects crossing the cylinder seam.
  shift.y*=.58*(1.-.89*smoothstep(69.,112.,y));
  shift-=bead*dc*9.;
  shift+=vec2(.62*sin(.124*p.y+.07*p.x),.51*cos(.098*p.x+.140*p.y))*wet;
  vec2 uv=gl_FragCoord.xy/pixels;
  vec2 stepUV=shift*(pixelScale/max(1.,-vP.z))/pixels;
  vec2 lookup=clamp(uv+stepUV,vec2(.001),vec2(.999));
  vec3 c=interior(lookup).rgb;
  c.r=interior(lookup+stepUV*.012).r;
  c.b=interior(lookup-stepUV*.013).b;
  // The deeper the path, the more the warm end of the spectrum is lost.
  vec3 transmission=c*c;
  float submerged=smoothstep(0.,29.,wetLevel(p))*hasWater;
  float path=submerged*sat(.39+.66*(86.-y)/322.);
  vec3 absorption=mix(vec3(.088,.038,.018),vec3(.49,.118,.054),sat(lighting));
  absorption=mix(absorption,vec3(.076,.127,.195),sat(lighting-1.));
  transmission*=exp(-path*absorption);
  vec2 ground=vec2(dot(p.xy,vec2(normal2.y,-normal2.x)),p.z-2.1*(p.y+180.));
  vec2 waterUV=(clamp(ground,vec2(-142.),vec2(142.))+vec2(290.,162.))/vec2(580.,324.);
  vec2 front=texture2D(waveMap,waterUV).rg;
  float elevate=dot(front,vec2(256.,1.))*(255./80.)-400.;
  float glints=focusLight(ground,elevate);
  float terrain=1.-smoothstep(-221.,-169.,p.y);
  vec3 shafts=mix(vec3(.535,.857,.858),vec3(1.,.911,.627),sat(lighting-1.));
  transmission+=path*shafts*(.019+.026*lighting+.134*terrain)*glints;
  float spread=sin(.049*y+.029*p.x+.31*time+.3*sin(.052*p.z));
  transmission*=1.+.12*spread*path;
  // Absorption and total internal reflection in the thick grazing edge.
  float ring=band(d-.328,.032,.027),line=band(d-.374,.010,.013);
  float foot=smoothstep(-232.,-222.,y)*(1.-smoothstep(-219.,-194.,y));
  transmission*=exp(-vec3(.119,.038,.061)*(.34+.48*thickness+1.92*wall));
  transmission*=1.-.44*ring-.23*line-.12*foot;
  vec3 bounce=gallery(normalize(vec3(-R.x,-R.y+.26,R.z)),p);
  transmission+=bounce*(.004+.043*wall+.057*line);
  transmission*=1.-.26*band(d-.38,.033,.041);
  transmission*=1.-.58*band(d-.213,.039,.02);
  float frosting=.0007*noise(p*.58);
  float strip=band(R.z+.31,.12,.12)*sat(.81-R.y);
  transmission*=1.-strip*.29;
  vec3 result=mix(transmission,reflected,sat(f*.87+.001+frosting));
  result*=1.-.07*band(d-.65,.062,.085);
  result*=1.-.08*band(d-.53,.074,.062);
  result+=.11*band(d-.49,.005,.008)*smoothstep(.1,.45,N.x);
  result+=vec3(.36,.59,.54)*(.19*line+.14*ring);
  result=mix(result,vec3(.072,.135,.136),.60*rim);
  result+=vec3(.75,.85,.81)*.68*band(d-.165,.019,.016);
  result*=1.-.38*bead;
  result+=bead*vec3(.95,.99,1.)*(.98*exp(-23.*dot(dc-vec2(-.27,.41),dc-vec2(-.27,.41)))+
        .63*smoothstep(.26,1.,-dc.y));
  result+=.026*band(d-.65,.041,.043)*smoothstep(.42,.68,-N.x);
  gl_FragColor=vec4(sqrt(max(result,vec3(0.))),1.);
}`;
const corkGL=optics+`
void main(){
  vec3 N=normalize(vN),V=normalize(-vP);
  vec3 p=localP;
  // Slightly bowed growth lines, stretched lenticels and torn pore edges.
  // Sample in wood space so even the top and the chamfer share one grain.
  float large=noise(.088*p);
  vec3 q=p+vec3(1.4,2.1,.74)*(large-.5);
  float width=length(fwidth(p));
  float grit=noise(q*2.46);
  float fleck=noise(q*.96);
  float fiber=noise(q*vec3(.247,1.34,.32));
  float coat=1.-smoothstep(.29,1.44,width);
  float chips=mix(.5,grit,coat);
  float grainLine=noise(q*vec3(.074,.67,.126)+.32*(fleck-.5));
  float tone=.39*large+.23*grainLine+.16*fiber+.16*fleck+.06*chips;
  float channel=.65*fiber+.35*grainLine+.29*(chips-.5);
  float pore=smoothstep(.632,.818,channel);
  float pit=1.-smoothstep(.071,.26,.59*fleck+.41*chips);
  float cavity=sat(.95*pore+.91*pit);
  // A screen-space surface gradient gives the cut edges a fine relief.
  vec3 a=dFdx(vP),b=dFdy(vP);
  vec3 u=cross(b,N),v=cross(N,a);
  float height=.28*chips+.36*fleck-.53*cavity;
  float det=dot(a,u);
  vec3 slope=(dFdx(height)*u+dFdy(height)*v)*sign(det)/max(abs(det),.00001);
  vec3 n=normalize(N-slope*(.34+.46*coat));
  vec3 body=mix(vec3(.355,.206,.121),vec3(.928,.771,.542),smoothstep(.052,.889,tone));
  body*=1.-cavity*.79;
  float worn=smoothstep(.54,.98,.61*fleck+.39*chips);
  body+=vec3(.14,.113,.091)*worn;
  float heel=smoothstep(-13.,2.,p.y);
  float chamfer=smoothstep(22.9,28.7,p.y);
  vec3 light=vec3(.606,.603,.607)+vec3(.575,.546,.503)*sat(dot(n,key))
           +vec3(.35,.35,.348)*sat(dot(n,rim))+.077*n.y;
  vec3 c=body*light*(.674+.326*heel);
  float fuzz=pow(1.-sat(dot(N,V)),2.8)*(.62+.38*fleck);
  c+=vec3(1.,.918,.77)*(.066*fuzz+.041*chamfer+.057*spot(n,normalize(V+key),8.))*(1.-.67*cavity);
  gl_FragColor=vec4(c,1.);
}`;
const liquidGL=glazing+`
uniform float which;
float boundary(float y){
  if(y>104.)return mix(156.,36.,smoothstep(104.,195.,y));
  return y< -184.?116.+sqrt(max(0.,1600.-(y+184.)*(y+184.))):156.;
}
void main(){
  vec3 p=localP;
  vec2 t=vec2(dot(p.xy,vec2(normal2.y,-normal2.x)),p.z);
  vec3 map=texture2D(waveMap,(t+vec2(290.,162.))/vec2(580.,324.)).rgb;
  float wave=dot(map.rg,vec2(256.,1.))*(255./80.)-400.;
  float fill=dot(p.xy,normal2)-wave;
  float rad=length(p.xz),w=boundary(p.y);
  if(which<1.5&&fill>0.)discard;
  vec3 V=normalize(-vP),N=normalize(vN);
  if(which>1.5 && dot(N,V)<0.)N=-N;
  vec3 R=reflect(-V,N);
  float f=pow(1.-sat(abs(dot(V,N))),2.6);
  float h=sat((-p.y+171.)/411.);
  float phi=wave*.042+time*.72;
  float caustic=sin(t.x*.074+sin(p.y*.066+phi)+p.z*.03)
             +sin(p.y*.107-t.x*.054-phi+sin(p.z*.11+phi));
  float fleck=pow(sat(.49+.27*caustic),9.);
  float lip=1.-smoothstep(.0,3.35,abs(fill));
  float shine=1.-smoothstep(.0,8.,abs(fill+2.6));
  if(which<.5){
    float grazing=1.-sat(abs(dot(N,V)));
    float light=sat(.48-.44*N.x+.12*sin(t.x*.04+phi));
    vec3 deepWater=mix(vec3(.158,.593,.657),vec3(.065,.315,.38),sat(lighting));
    deepWater=mix(deepWater,vec3(.385,.505,.423),sat(lighting-1.));
    vec3 pale=mix(vec3(.797,.978,.988),vec3(.539,.845,.92),sat(lighting));
    pale=mix(pale,vec3(1.,.964,.839),sat(lighting-1.));
    deepWater=mix(deepWater,vec3(.57,.704,.68),neutral);
    pale=mix(pale,vec3(1.,.986,.949),neutral);
    float blur=noise(p*.022+vec3(.17*time,0.,-.064*time));
    float tunnel=sin(p.y*.012+t.x*.016+blur*.56+phi*.22);
    vec3 c=mix(pale,deepWater,sat(-.07+1.02*h+.095*tunnel+.075*(blur-.5)));
    c*=.842+.265*light;
    c*=1.-grazing*.195;
    float flare=exp(-.0022*max(0.,-fill))*focusLight(vec2(t.x,p.y*.6),wave);
    c+=.028*fleck+.065*studio(R,.36)+.092*flare;
    c+=pale*.085*band(t.x+36.-.4*p.y,19.,34.);
    c-=.077*band(t.x-49.-.37*p.y,29.,35.);
    gl_FragColor=vec4(c,.84+.16*f);
  }else if(which<1.5){
    vec3 c=mix(vec3(.49,.74,.7),vec3(.067,.32,.35),sat(h+.28*f));
    float darkLip=band(fill+1.71,.42,.98);
    c=mix(c,vec3(.08,.22,.22),sat(shine+darkLip));
    c=mix(c,vec3(.98,1.,.997),sat(lip*1.26));
    gl_FragColor=vec4(c,sat(.023+.21*f+.031*h+lip*.99+shine*.13+darkLip*.41+.028*fleck));
  }else{
    if(rad>w+.28 || p.y>240. || p.y< -224.)discard;
    float edge=smoothstep(w-3.5,w,rad);
    float climb=1.-smoothstep(.0,10.,w-rad);
    vec3 along=normalize(cross(N,V)+vec3(.0001));
    vec3 M=normalize(N+along*(climb*.21*sin(t.x*.031))+.005*vec3(sin(t.x*.23+phi),0.,cos(.26*t.y+phi)));
    R=reflect(-V,M);
    float F=fresnel(abs(dot(V,M)),1./1.333);
    float silk=smoothstep(.08,.36,R.y+.21*R.x)+.35*band(R.x-.21,.037,.065);
    float sparkle=spot(R,key,90.)+.75*spot(R,rim,112.);
    vec3 sky=gallery(R,p);
    vec3 c=mix(vec3(.17,.575,.659),vec3(.751,.944,.937),.23+.39*R.y+.14*sin(.045*t.y+phi));
    float rippled=band(R.y+.18,.029,.013)*band(R.x-.12,.41,.035);
    sky+=.79*rippled+.22*fleck+vec3(.13,.28,.29);
    c=mix(c,vec3(.73,.839,.795),neutral*.73);
    c=sqrt(mix(c*c,sky,F));
    c*=1.-.32*climb;
    c+=.072*silk+.29*sparkle;
    c+=.24*band(R.y+.16,.022,.019)*smoothstep(.25,.73,sin(t.x*.061+.26*t.y+phi));
    float foam=smoothstep(.43,.97,map.b)*(.36+.64*noise(p*.52));
    c=mix(c,vec3(.94,1.,1.),sat(edge+foam+.17*f));
    gl_FragColor=vec4(c,sat(.33+.39*edge+.61*F+foam+.46*sparkle+.17*sky.g));
  }
}`;

// The surface is shared by the GPU, fish, tracers and ray picking. Its
// horizontal axes are world-horizontal in the FLIP section, and bottle Z.
// Local Y points UP in the renderer and DOWN in the particle solver.
const SW=145, SH=81, SX=288, SZ=160, DS=4;
class Slosh {
  constructor(){
    this.points=[];
    for(let y=FLOOR-2;y>MOUTH;y-=4)
      for(let x=-154;x<=154;x+=4)if(Math.abs(x)<=radiusAt(y)-1.5)this.points.push(x,-y);
    this.histogram=new Uint16Array(621);
    this.columns=new Float32Array(65);
    this.profile=new Float32Array(65);
    this.raw=new Float32Array(65);
    this.height=new Float32Array(SW*SH);
    this.wet=new Uint8Array(SW*SH);
    this.q=new Float32Array(SW*SH);
    this.v=new Float32Array(SW*SH);
    // Store fixed-point heights in R/G. Linear filtering works on both
    // bytes together, including on phones without float texture filtering.
    this.texels=new Uint8Array(SW*SH*4);
    this.texture=new THREE.DataTexture(this.texels,SW,SH,THREE.RGBAFormat);
    this.texture.minFilter=this.texture.magFilter=THREE.LinearFilter;
    this.nx=0;this.ny=1;this.level=FULL_LEVEL;this.time=-1;
  }
  at(x,z){
    const a=bound((x+SX)/DS,0,SW-1.001),b=bound((z+SZ)/DS,0,SH-1.001);
    const i=a|0,j=b|0,u=a-i,v=b-j,k=i+j*SW,h=this.height;
    return (h[k]*(1-u)+h[k+1]*u)*(1-v)+(h[k+SW]*(1-u)+h[k+SW+1]*u)*v;
  }
  depth(x,y,z){
    return this.at(this.ny*x-this.nx*y,z)-x*this.nx-y*this.ny;
  }
  deposit(x,mass){
    const a=bound(x/9+32,0,63.999),i=a|0;
    this.columns[i]+=(1-(a-i))*mass;
    this.columns[i+1]+=(a-i)*mass;
  }
  // Subtract the resting fill of the rotated bottle from each column's
  // current mass. This keeps ridges, travelling crests and returning flow
  // without turning an isolated splash into a whole column of water.
  reconstruct(m,dt,reset){
    const s=m.s,nx=this.nx=-Math.sin(m.angle),ny=this.ny=Math.cos(m.angle);
    const h=this.histogram,pts=this.points;
    h.fill(0);
    for(let i=0;i<pts.length;i+=2)h[Math.round(310+nx*pts[i]+ny*pts[i+1])]++;
    let left=s.n,at=0;
    while(at<h.length-1 && left>h[at])left-=h[at++];
    const level=s.n?at-310+4*(left/Math.max(1,h[at])-.5):-320;
    this.level=level;
    this.columns.fill(0);
    for(let i=0;i<pts.length;i+=2){
      if(nx*pts[i]+ny*pts[i+1]<=level+.0001)this.deposit(ny*pts[i]-nx*pts[i+1],-1);
    }
    for(let j=0;j<s.n;j++)this.deposit(ny*s.x[j]+nx*s.y[j],1);
    // Density is noisy after a big impact. Fade its residual bias as the
    // resolved flow relaxes, rather than freezing a dent on the surface.
    const energy=bound((s.kinetic-3)/74,0,1);
    this.active=reset?energy:Math.max(energy,this.active*Math.exp(-2.6*dt));
    const fade=bound(s.n/440,0,1)*this.active,rate=reset?1:1-Math.exp(-dt*17);
    for(let i=0;i<65;i++){
      let sum=0;
      for(let d=-3;d<=3;d++)sum+=this.columns[bound(i+d,0,64)]*[1,6,15,20,15,6,1][3+d];
      const change=sum*(16/9)/64;
      this.raw[i]=65*Math.tanh(change/72)*fade;
    }
    // A small slope limiter keeps the graph single-valued at breaking waves.
    for(let i=1;i<65;i++)this.raw[i]=bound(this.raw[i],this.raw[i-1]-12,this.raw[i-1]+12);
    for(let i=63;i>=0;i--)this.raw[i]=bound(this.raw[i],this.raw[i+1]-12,this.raw[i+1]+12);
    for(let i=0;i<65;i++){
      const smooth=(2*this.raw[i]+this.raw[Math.max(0,i-1)]+this.raw[Math.min(64,i+1)])*.25;
      this.profile[i]+=rate*(smooth-this.profile[i]);
    }
    for(let i=0;i<SW;i++){
      const x=i*DS-SX;
      const y=ny*level-nx*x;
      const r=radiusAt(-y),a=ny*x+nx*level;
      const span=y>240||y< -224?-1:r*r-a*a;
      for(let j=0;j<SH;j++)this.wet[i+j*SW]=(DS*j-SZ)**2<=span;
    }
  }
  splash(x,z,force,radius){
    const xs=Math.round((x+SX)/DS),zs=Math.round((z+SZ)/DS),half=Math.ceil(2*radius/DS);
    for(let j=Math.max(1,zs-half);j<=Math.min(SH-2,zs+half);j++)
      for(let i=Math.max(1,xs-half);i<=Math.min(SW-2,xs+half);i++){
        const k=i+j*SW;
        if(!this.wet[k])continue;
        const r2=((i*DS-SX-x)**2+(j*DS-SZ-z)**2)/(radius*radius);
        this.v[k]+=force*(1-r2)*Math.exp(-r2);
      }
  }
  // Damped 2D wave equation, with reflecting walls. Finite differences are
  // substepped independently of display rate (c * dt / dx < 0.5).
  propagate(m,dt){
    const {q,v,wet}=this;
    for(const p of m.impulses)this.splash(p.x,p.z,p.force,p.radius);
    m.impulses.length=0;
    const drive=Math.sin(m.travelYaw)*m.side;
    const lateral=-Math.cos(m.travelYaw)*m.side;
    const shake=bound(Math.abs(m.accel)+Math.abs(m.side),0,9500);
    // The cross section supplies most of the bulk tilt. Impacts also send
    // circular wave packets back from the wall instead of a rigid pivot.
    if(shake>1250 && m.time>=(this.nextWave||0)){
      const sign=lateral<0?-1:1;
      const z=67*Math.cos(m.time*5.72);
      this.splash(sign*102,z,shake*.043,26);
      this.splash(-sign*91,-z,-shake*.032,20);
      this.nextWave=m.time+.12;
    }
    const steps=Math.ceil(dt*100),t=dt/Math.max(1,steps);
    const loss=Math.exp(-1.95*t);
    for(let sub=0;sub<steps;sub++){
      for(let j=1;j<SH-1;j++)for(let i=1;i<SW-1;i++){
        const k=j*SW+i;
        if(!wet[k]){v[k]=q[k]=0;continue}
        const a=q[k],lap=(wet[k-1]?q[k-1]-a:0)+(wet[k+1]?q[k+1]-a:0)
          +(wet[k-SW]?q[k-SW]-a:0)+(wet[k+SW]?q[k+SW]-a:0);
        const force=drive*(j*DS-SZ)*.0036+lateral*(i*DS-SX)*.00124;
        v[k]=bound((v[k]+t*(1660*lap-8*a+force))*loss,-570,570);
      }
      for(let i=0;i<q.length;i++)q[i]=bound(q[i]+t*v[i],-32,32);
    }
  }
  update(m){
    const reset=this.generation!==m.generation||this.time>m.time;
    if(!reset && this.time===m.time)return;
    const dt=reset?DT:Math.min(.08,m.time-this.time);
    this.time=m.time;this.generation=m.generation;
    if(reset){this.profile.fill(0);this.v.fill(0);this.q.fill(0);this.nextWave=0}
    this.reconstruct(m,dt,reset);
    this.propagate(m,dt);
    const t=m.time,age=m.swirlAge,volume=bound(m.s.n/480,0,1);
    const spin=age>3?0:Math.min(1,age*3.4)*Math.exp(-1.8*Math.max(0,age-.7));
    const force=bound(m.s.kinetic/123+.24*m.kick,0,1);
    let total=0,n=0;
    for(let i=0;i<SW;i++){
      const x=i*DS-SX,u=bound(x/9+32,0,63.999),ix=u|0;
      const h=this.profile[ix]+(u-ix)*(this.profile[ix+1]-this.profile[ix]);
      for(let j=0;j<SH;j++){
        const z=j*DS-SZ,k=i+j*SW;
        const r2=x*x+z*z;
        let vortex=0;
        if(spin>.001){
          const phase=2*Math.atan2(z,x)+.051*Math.sqrt(r2)-m.direction*age*9;
          vortex=spin*(8*Math.sin(phase)*Math.min(1,r2/1600)-38*Math.exp(-r2/2900));
        }
        const ripple=(.88+force*2.37)*(Math.sin(.074*x+.046*z-4.6*t)+.54*Math.sin(.095*z-.033*x+3.5*t));
        const value=h+volume*(this.q[k]+vortex+ripple);
        this.height[k]=value;
        if(this.wet[k]){total+=value;n++}
      }
    }
    // Redistribute the mean displacement to avoid creating water on a tap.
    const mean=total/Math.max(1,n);
    for(let k=0;k<this.height.length;k++){
      const h=this.height[k]=this.level+bound(this.height[k]-mean,-86,86);
      const encoded=bound(Math.round((h+400)*80),0,65535);
      this.texels[4*k]=encoded>>8;this.texels[4*k+1]=encoded&255;
      this.texels[4*k+2]=Math.min(255,Math.abs(this.v[k])*.93);
      this.texels[4*k+3]=255;
    }
    this.texture.needsUpdate=true;
  }
}
function addBottle(root,stand,mats,shared,tankImage){
  const fill=new Slosh(),hasWater=mats.u(1),style=mats.u(0);
  const wave={waveMap:mats.u(fill.texture),hasWater,style};
  const group=new THREE.Group();root.add(group);
  const transparent={transparent:true,depthWrite:false};
  function lathe(parent,path,mat,order=0,n=112){
    const points=path.map(([r,y])=>new THREE.Vector2(r,y));
    const geometry=new THREE.LatheGeometry(points,n);
    const m=new THREE.Mesh(geometry,mat);
    m.renderOrder=order;if(order>=8 || order===5)m.layers.set(2);
    parent.add(m);return m;
  }
  const glass=(back,lip=0)=>mats.shader(glassGL,{sideFlag:mats.u(back?0:1),edgePart:mats.u(lip),...wave,tankImage:mats.u(back?null:tankImage)},
    {...transparent,side:back?THREE.BackSide:THREE.FrontSide});
  const wall=[[0,-239],[115,-239],[132,-237],[143,-233],[153,-225],[161,-213],[166,-198],[167,-184],[167,102],[167,104]];
  for(let i=1;i<=40;i++)wall.push([radiusAt(-104-91*i/40)+11,104+91*i/40]);
  wall.push([47,198],[47,222],[46,231]);
  lathe(group,wall,glass(true),-7);
  const shell=lathe(group,wall,glass(false),8);
  const lip=glass(false,1);
  lathe(group,[[46,207],[49,208],[53,211],[55,216],[55,235],[54,239],[51,242],
    [45,243],[39,242],[36,240],[35.6,236],[35.6,215],[38,210],[46,207]],lip,9);

  function ring(y,r,wire,mat,order){
    const m=new THREE.Mesh(new THREE.TorusGeometry(r,wire,14,116),mat);
    m.rotation.x=Math.PI*.5;m.position.y=y;m.renderOrder=order;m.layers.set(2);group.add(m);
  }
  ring(238,50,1.52,lip,10);ring(210,46,1.36,lip,10);

  const plug=new THREE.Group();group.add(plug);
  lathe(plug,[[0,-45],[31,-45],[34,-42],[36,-11],[38,-8],[42,-7],
    [43,-5],[44,24],[43,27],[40,29],[0,29]],mats.shader(corkGL));

  lathe(plug,[[42.6,1],[43.83,1.7],[43.83,4.1],[42.6,5]],mats.gold);
  ring(199,47.2,.88,mats.gold,10);
  const body=[[0,-224]];
  for(let i=-224;i<=240;i+=2)body.push([radiusAt(-i),i]);
  const waterMat=(which,side)=>mats.shader(liquidGL,{which:mats.u(which),...wave},{...transparent,side,forceSinglePass:true});
  const sides=[lathe(group,body,waterMat(0,THREE.BackSide),-5),
               lathe(group,body,waterMat(1,THREE.FrontSide),4)];
  const water=new THREE.PlaneGeometry(2*SX,2*SZ,SW-1,SH-1);
  const p=water.attributes.position, rest=p.array.slice();
  const meniscus=new THREE.Mesh(water,waterMat(2,THREE.DoubleSide));
  meniscus.renderOrder=2;meniscus.frustumCulled=false;group.add(meniscus);
  meniscus.name="Free surface";
  // A falling jet is mostly transmitted studio light with a bright rim.
  // Stretch markers along their velocity, leaving the tail as isolated drips.
  const jet=mats.shader(glazing+`
    void main(){
      vec3 N=normalize(vN),V=normalize(-vP);
      vec3 R=reflect(-V,N);
      float f=fresnel(sat(dot(N,V)),1./1.333);
      vec3 core=mix(vec3(.60,.824,.839),vec3(.86,.92,.883),neutral);
      core=mix(core,vec3(.79,.807,.69),sat(lighting-1.));
      core*=.92+.09*N.y-.18*N.x;
      float shine=pow(1.-sat(dot(N,V)),1.7);
      vec3 c=sqrt(mix(core*core,gallery(R,localP),min(.9,.056+.83*f)));
      c+=.36*shine+.56*spot(R,key,39.);
      gl_FragColor=vec4(c,sat(.23+.29*shine+.4*f));
    }`,wave,transparent);
  const droplets=new THREE.InstancedMesh(new THREE.SphereGeometry(1,10,8),jet,2000);
  droplets.frustumCulled=false;droplets.renderOrder=7;stand.add(droplets);
  const spray=mats.shader(optics+`
    void main(){
      vec3 N=normalize(vN),V=normalize(-vP),R=reflect(-V,N);
      float f=pow(1.-sat(dot(N,V)),2.);
      vec3 c=mix(vec3(.42,.92,.99),vec3(.01,.44,.55),f);
      c+=studio(R,.11)*.83+.97*spot(R,key,38.)+.39*spot(R,-rim,6.);
      gl_FragColor=vec4(c,.51+.41*f);
    }`,transparent);
  const splash=new THREE.InstancedMesh(new THREE.SphereGeometry(1,9,6),spray,160);
  splash.frustumCulled=false;splash.renderOrder=3;group.add(splash);
  const tmp=new THREE.Object3D();
  // A sparse subset of markers, lifted to stable depths, makes eddies legible.
  const amount=750,coords=new THREE.BufferAttribute(new Float32Array(amount*3),3);
  const data=new THREE.BufferAttribute(new Float32Array(amount*2),2);
  const cloud=new THREE.BufferGeometry();
  cloud.setAttribute('position',coords);cloud.setAttribute('data',data);
  const bubbles=new THREE.Points(cloud,mats.bubbles);
  bubbles.renderOrder=3;bubbles.frustumCulled=false;group.add(bubbles);
  // Short ribbons through consecutive positions of actual fluid markers.
  // Store by immutable marker id: outflow compacts the simulation arrays.
  const trail=new THREE.BufferGeometry(), trailLength=9;
  const trailPos=new THREE.BufferAttribute(new Float32Array(200*trailLength*6*3),3);
  const history=new Float32Array(200*trailLength*3);
  let frame=0,previousTime=-1;
  trail.setAttribute('position',trailPos);
  const trace=mats.shader(`uniform float strength;
    void main(){gl_FragColor=vec4(.89,1.,.99,strength);}`,
    {strength:mats.u(0)},{...transparent,side:THREE.DoubleSide,forceSinglePass:true});
  const trails=new THREE.Mesh(trail,trace);
  trails.frustumCulled=false;trails.renderOrder=3;group.add(trails);
  function traceWater(s,time) {
    if(time===previousTime)return;
    if(time<previousTime || time-previousTime>.13)frame=0;
    previousTime=time;
    let ct=0;
    const intensity=bound((s.kinetic-12)/230,0,1);
    for(let i=0;i<s.n;i++){
      const id=s.id[i];
      if(id%37)continue;
      const first=(id/37)*trailLength*3;
      const cur=first+3*(frame%trailLength);
      const x=s.x[i],y=-s.y[i];
      history[cur]=x;history[cur+1]=y;
      history[cur+2]=.92*Math.sin(id*1.5723)*Math.sqrt(Math.max(0,(radiusAt(-y)-3)**2-x*x));
      if(!intensity)continue;
      let a=cur;
      for(let j=1;j<=Math.min(frame,trailLength-1);j++){
        const b=first+3*((frame-j)%trailLength);
        const u=history[a],v=history[a+1],w=history[a+2];
        const r=history[b],q=history[b+1],z=history[b+2];
        const L=Math.hypot(r-u,q-v);
        if(L<.07 || L>40 || fill.depth(u,v,w)<0 || fill.depth(r,q,z)<0)break;
        const dx=(q-v)*.49/L,dy=(u-r)*.49/L;
        const f=1-j/trailLength;
        trailPos.setXYZ(ct++,u+dx*f,v+dy*f,w);
        trailPos.setXYZ(ct++,u-dx*f,v-dy*f,w);
        trailPos.setXYZ(ct++,r-dx*f,q-dy*f,z);
        trailPos.setXYZ(ct++,u+dx*f,v+dy*f,w);
        trailPos.setXYZ(ct++,r-dx*f,q-dy*f,z);
        trailPos.setXYZ(ct++,r+dx*f,q+dy*f,z);
        a=b;
      }
    }
    frame++;trace.uniforms.strength.value=.32*intensity;
    trails.visible=ct>0;trail.setDrawRange(0,ct);trailPos.needsUpdate=ct>0;
  }
  function update(m,elapsed){
    group.visible=m.bottle;droplets.visible=m.bottle;
    if(!group.visible)return;
    const s=m.s,pull=m.corkPose();
    if(m.generation!==fill.generation){frame=0;previousTime=-1}
    fill.update(m);
    hasWater.value=s.n?1:0;style.value=m.glassStyle;
    traceWater(s,m.time);
    plug.position.set(pull.x,-pull.y,0);plug.rotation.z=-pull.a;
    const {nx,ny}=fill;
    shared.normal2.value.set(nx,ny);
    for(const mesh of [...sides,meniscus])mesh.visible=s.n>0;
    for(let i=0;i<p.count;i++){
      const x=rest[i*3],z=-rest[i*3+1],h=fill.height[i];
      p.setXYZ(i,ny*x+nx*h,-nx*x+ny*h,z);
    }
    p.needsUpdate=true;water.computeVertexNormals();
    let n=0,beads=0;
    for(let i=0;i<s.n;i++){
      const id=s.id[i];
      if(id%37 && id%5)continue;
      const x=s.x[i],y=-s.y[i];
      const room=Math.sqrt(Math.max(0,(radiusAt(-y)-3)**2-x*x));
      const z=room*(.92*Math.sin(id*1.5723));
      const depth=fill.depth(x,y,z);
      if(depth< -2 && id%5===0 && beads<160 && s.kinetic>16){
        // These are actual FLIP particles above the smoothed free surface.
        // Thin their number and fade them at the waterline.
        const speed=Math.hypot(s.vx[i],s.vy[i]);
        const r=(.82+1.9*(id%17)/16)*bound((-depth-2)/6,0,1)*bound((speed-35)/120,0,1);
        if(r>.2){
          tmp.position.set(x,y,z);
          tmp.rotation.z=Math.atan2(s.vx[i],s.vy[i]);
          tmp.scale.set(r,r*(1+Math.min(.95,speed*.00135)),r);
          tmp.updateMatrix();splash.setMatrixAt(beads++,tmp.matrix);
        }
      }
      if(id%37 || depth<2)continue;
      coords.setXYZ(n,x,y,z);data.setXY(n,1.1+3.7*Math.abs(Math.sin(id*3.3))**7,id*.7);
      n++;
    }
    splash.count=beads;splash.instanceMatrix.needsUpdate=beads>0;
    cloud.setDrawRange(0,n);coords.needsUpdate=data.needsUpdate=true;
    let j=0;
    for(let i=0;i<m.drops.length && j<2000;i++){
      const d=m.drops[i];if(d.life>.9 || d.y>495)continue;
      tmp.position.set(d.x,-d.y,d.z+d.offset);
      tmp.rotation.z=Math.atan2(d.vx,d.vy);
      tmp.scale.set(d.r*.88,Math.min(13,d.r+.017*Math.hypot(d.vx,d.vy)),d.r);
      tmp.updateMatrix();droplets.setMatrixAt(j++,tmp.matrix);
    }
    droplets.count=j;droplets.instanceMatrix.needsUpdate=true;
  }
  return {update,plug,shell,meniscus,depth:(x,y,z)=>fill.depth(x,y,z)};
}
