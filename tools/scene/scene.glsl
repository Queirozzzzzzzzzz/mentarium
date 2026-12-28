#version 300 es
// Mentarium landscape. Rendered offline by render.ts; never shipped to the app.
precision highp float;
precision highp int;
out vec4 outColor;
uniform vec2 uRes;      // full image size in pixels
uniform vec2 uOffset;   // tile offset, bottom-left origin
uniform float uFov;     // focal length, relative to half the image height
uniform vec3 uCam;
uniform vec3 uAim;
uniform float uNight;   // 0 day, 1 night
uniform int uZero;      // always 0: stops drivers from unrolling loops, which makes compilation explode
// WORLD draws the world that grows with the student instead: see world.ts.
// SKY_PASS is defined by render.ts for the sky image; otherwise land with alpha is drawn.

const float WATER = 0.0;
const float FAR = 420.0;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float noise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x), mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x), mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y), f.z); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=uZero;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5, s=0.; for(int i=uZero;i<5;i++){ s+=a*noise3(p); p=p*2.03+vec3(7.1,3.7,1.9); a*=.5; } return s; }
float smin(float a,float b,float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }

vec3 sunDir(){ return normalize(mix(vec3(-.62,.62,-.22), vec3(-.55,.6,-.3), uNight)); }
vec3 sunCol(){ return mix(vec3(1.28,1.16,.92), vec3(.42,.58,.80), uNight); }
vec3 ambCol(){ return mix(vec3(.46,.62,.80), vec3(.10,.19,.31), uNight); }

// ---------- sky ----------
float cloudDensity(vec3 p, bool fine){
  float h = (p.y-46.)/26.;
  if(h<0.||h>1.) return 0.;
  vec2 q = p.xz*.0105;
  float cover = noise(q*1.15+vec2(3.4,1.2))*.62 + noise(q*2.7+8.)*.38;
  float shape = smoothstep(0.,.10,h)*smoothstep(1.,.25,h);
  float n = fine ? fbm3(p*vec3(.055,.075,.055)+.35*noise3(p*.12)) : noise3(p*vec3(.055,.075,.055))*.6+.2;
  return clamp((n*1.45 + cover*.95 - 1.31)*shape*4.6 - (1.-shape)*.25, 0., 1.);
}
vec3 skyBase(vec3 rd){
  float y = max(rd.y,0.);
  vec3 day = mix(vec3(.80,.945,.99), vec3(.30,.70,.945), smoothstep(0.,.26,y));
  day = mix(day, vec3(.075,.42,.82), smoothstep(.16,.75,y));
  vec3 night = mix(vec3(.13,.36,.48), vec3(.045,.15,.31), smoothstep(0.,.28,y));
  night = mix(night, vec3(.018,.055,.16), smoothstep(.15,.8,y));
  vec3 c = mix(day,night,uNight);
  vec3 g = normalize(vec3(-.62,.55,.75));
  float s = max(dot(rd,g),0.);
  c += mix(vec3(1.,.93,.72)*(pow(s,7.)*.34+pow(s,40.)*.35), vec3(.4,.6,.8)*(pow(s,10.)*.12), uNight);
  return c;
}
vec3 sky(vec3 ro, vec3 rd, bool hi){
  vec3 c = skyBase(rd);
  if(uNight>.5 && hi){
    vec2 q = rd.xy/max(.25,rd.z)*150.; vec2 id=floor(q); float r=hash(id);
    float d = length(fract(q)-.5-.3*(vec2(hash(id+3.),hash(id+7.))-.5));
    c += vec3(.8,.92,1.)*smoothstep(.985,1.,r)*smoothstep(.16+.1*r,.0,d)*smoothstep(.05,.3,rd.y);
  }
  if(rd.y>.015){
    float t0=(46.-ro.y)/rd.y, t1=(72.-ro.y)/rd.y;
    int N = hi?72:26;
    float dt=(min(t1,t0+220.)-t0)/float(N), t=t0+dt*hash(gl_FragCoord.xy);
    float T=1.; vec3 L=vec3(0.); vec3 sd=normalize(vec3(-.6,.6,.1));
    for(int i=uZero;i<N;i++){
      vec3 p=ro+rd*t; float d=cloudDensity(p,hi);
      if(d>.004){
        float sh=0.; for(int j=uZero+1;j<=4;j++) sh+=cloudDensity(p+sd*float(j)*2.6,true);
        float lit=exp(-sh*.55); float h=clamp((p.y-46.)/26.,0.,1.);
        vec3 col = mix(mix(vec3(.70,.87,.97),vec3(1.13,1.12,1.08),lit*.95+h*.28), mix(vec3(.07,.19,.31),vec3(.36,.54,.68),lit*.9), uNight);
        float a=1.-exp(-d*dt*.20); L+=T*a*col; T*=1.-a; if(T<.02) break;
      }
      t+=dt;
    }
    float fade=smoothstep(.015,.11,rd.y);
    c = mix(c, c*T+L, fade);
  }
  return c;
}

// ---------- terrain ----------
#ifdef WORLD
uniform float uStage;     // 0 to 5
const int NP=13;
uniform vec4 uPlots[NP];  // x, z, main building, seed
uniform int uOnly;        // -1 draws the landscape without plots, and any other number one plot alone, with alpha
const float PLOT=1.42;    // size of everything in a plot
float lakeEdge(vec2 p){
  if(uStage<.5) return 50.;
  // Around a plot the ground is always the one of the full lake, because the landscape can be at any stage.
  float w = uStage<1.5 && uOnly<0 ? 1.1 : 4.+1.4*sin(p.y*.11+1.);
  float d = abs(p.x-sin(p.y*.09+.6)*2.)-w;
  d = max(max(d, 27.-p.y), p.y-112.);
  return d + (noise(p*.35)-.5)*1.4;
}
float terrain(vec2 p){
  float hills = 1.1 + 1.5*noise(p*.06+2.) + .5*noise(p*.13+9.);
  hills += smoothstep(116.,215.,p.y+.2*abs(p.x))*(9.+22.*noise(p*.014+4.));
  float bank = smoothstep(-1.2,4.5,lakeEdge(p));
  return mix(-1.3, hills, bank*bank*(1.2-.2*bank));
}
#else
float lakeEdge(vec2 p){ // distance outside the lake, negative inside
  float cx = sin(p.y*.055+.4)*5.5 - 1.0;
  float w = 7.5 + p.y*.17 + 2.6*sin(p.y*.13+1.);
  float d = abs(p.x-cx)-w;
  d = max(d, 7.2+ .9*sin(p.x*.35) - p.y);
  d = max(d, p.y-78.);
  return d + (noise(p*.35)-.5)*1.6;
}
float terrain(vec2 p){
  float d=lakeEdge(p);
  float hills = 1.0 + 5.2*smoothstep(8.,60.,abs(p.x)*.9+p.y*.25)*noise(p*.045+2.) + 1.5*noise(p*.1+9.);
  hills += smoothstep(70.,170.,p.y)*(13.+17.*noise(p*.014+4.));
  hills *= mix(.62,1.,smoothstep(4.,18.,p.y));
  float bank = smoothstep(-1.2,7.,d);
  return mix(-1.3, hills*.95, bank*bank*(1.2-.2*bank)) ;
}
#endif

// ---------- objects ----------
float sdEll(vec3 p, vec3 r){ float k0=length(p/r), k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float sdRoundCyl(vec3 p,float ra,float rb,float h){ vec2 d=vec2(length(p.xz)-ra+rb,abs(p.y)-h+rb); return min(max(d.x,d.y),0.)+length(max(d,0.))-rb; }
float sdTorus(vec3 p, vec2 t){ return length(vec2(length(p.xz)-t.x,p.y))-t.y; }

// Materials: 1 grass, 2 white, 3 aqua glass, 4 leaves, 5 trunk, 6 rock, 7 falling water
vec2 U(vec2 a, vec2 b){ return a.x<b.x?a:b; }

vec2 dome(vec3 p, float r){
  vec2 m = vec2(max(length(p)-r, -p.y), 3.);
  m = U(m, vec2(sdTorus(p-vec3(0,.05*r,0), vec2(r*1.03,.085*r)), 2.));
  m = U(m, vec2(sdRoundCyl(p-vec3(0,-.25*r,0), r*1.12,.12*r,.27*r), 2.));
  vec3 q=p; float a=atan(q.z,q.x); float seg=6.2831/10.; a=mod(a+seg*.5,seg)-seg*.5; float l=length(q.xz); q.xz=l*vec2(cos(a),sin(a));
  float rib=max(abs(length(q)-r)-.025*r, max(abs(q.z)-.018*r,-q.y)); m=U(m,vec2(rib,2.));
  m=U(m,vec2(max(sdTorus(p-vec3(0,r*.62,0),vec2(r*.785,.022*r)),-p.y),2.));
  return m;
}
vec2 tower(vec3 p, float h, float r){ // rounded white tower with glass bands
  vec3 q=p-vec3(0,h*.5,0);
  float bulge=1.+.16*sin(clamp(p.y/h,0.,1.)*3.1416);
  float d=sdRoundCyl(q, r*bulge, r*.9, h*.5+r*.35);
  float band=abs(mod(p.y+.45,1.25)-.62)-.27;
  bool inBand = band<0. && p.y>.9 && p.y<h-.5;
  vec2 m = vec2(d+(inBand?.07:0.), inBand?3.:2.);
  m = U(m, vec2(sdCap(p,vec3(0,h,0),vec3(0,h+r*2.1,0),.05*r),2.));
  return m;
}
vec2 saucer(vec3 p, float h, float r){ // slender stem with a glass-ringed disc
  float stem=length(p.xz)-mix(r*.17,r*.34,pow(clamp(1.-p.y/h,0.,1.),3.)); stem=max(stem,max(p.y-h,-p.y-2.));
  vec2 m=vec2(stem*.8,2.);
  vec3 q=p-vec3(0,h,0);
  m=U(m,vec2(sdEll(q,vec3(r,r*.24,r)),2.));
  m=U(m,vec2(sdEll(q-vec3(0,r*.17,0),vec3(r*.66,r*.30,r*.66)),3.));
  m=U(m,vec2(sdEll(q-vec3(0,r*.40,0),vec3(r*.34,r*.12,r*.34)),2.));
  return m;
}
vec2 turbine(vec3 p, float h, float a){
  vec2 m=vec2(sdCap(p,vec3(0),vec3(0,h,0),.18+.20*(1.-clamp(p.y/h,0.,1.))),2.);
  vec3 q=p-vec3(0,h,-.35); m=U(m,vec2(sdEll(q,vec3(.42,.42,.7)),2.)); q.z+=.25;
  for(int i=uZero;i<3;i++){ vec3 b=q; b.xy=rot(a+float(i)*2.0944)*b.xy; float l=clamp(b.y/(h*.52),0.,1.);
    m=U(m,vec2(sdEll(b-vec3(0,h*.27,0),vec3(mix(.46,.20,l),h*.27,.09))*.7,2.)); }
  return m;
}
vec2 tree(vec3 p, float s, float seed){
  float bd=length(p-vec3(0,1.9*s,0))-2.2*s; if(bd>1.2) return vec2(bd*.9,4.);
  vec2 m=vec2(sdCap(p,vec3(0,-.6,0),vec3(.08*s,1.3*s,0),.13*s),5.);
  float d=sdEll(p-vec3(0,2.15*s,0),vec3(1.18,1.02,1.18)*s);
  d=smin(d,length(p-vec3(-.72*s,1.7*s,-.2*s))-.74*s,.25*s);
  d=smin(d,length(p-vec3(.78*s,1.78*s,.1*s))-.76*s,.25*s);
  d=smin(d,length(p-vec3(.15*s,1.62*s,-.72*s))-.66*s,.25*s);
  d-= (noise3(p*3.1/s+seed)-.5)*.42*s + (noise3(p*9./s+seed)-.5)*.19*s + (noise3(p*24./s)-.5)*.07*s;
  return U(m,vec2(d*.62,4.));
}
vec2 bridge(vec3 p){
  vec3 q=p; float b=length(q-vec3(0,1.,0))-22.;
  if(b>4.) return vec2(b,2.);
  float arch=3.4*(1.-q.x*q.x/290.)+.35;
  float deck=max(max(abs(q.y-arch)-.30,abs(q.z)-1.1),abs(q.x)-19.);
  float rail=max(max(abs(q.y-arch-.95)-.10,abs(abs(q.z)-1.05)-.09),abs(q.x)-19.);
  float cx=mod(q.x+1.6,3.2)-1.6; float post=max(max(abs(cx)-.05,abs(abs(q.z)-1.05)-.05),max(abs(q.y-arch-.45)-.45,abs(q.x)-19.));
  float px=abs(abs(q.x)-7.)-.24; float leg=max(max(px,abs(q.z)-.4),max(q.y-arch,-q.y-1.5));
  return vec2(min(min(deck,rail),min(post,leg))*.75,2.);
}
#ifdef WORLD
const int NT=30;
const vec3 TREES[NT]=vec3[NT]( // x, z, scale. The first is the young tree that is there from the start.
  vec3(24.,6.,1.5),vec3(-25.,5.,1.6),vec3(46.,4.,1.7),vec3(-62.,38.,1.9),vec3(63.,37.,1.7),vec3(-49.,79.,1.7),vec3(50.,79.,1.8),
  vec3(-1.,-9.,1.3),vec3(-48.,5.,1.6),vec3(-86.,84.,2.2),vec3(87.,83.,2.1),vec3(-15.,79.,1.6),
  vec3(15.,80.,1.5),vec3(-66.,12.,1.8),vec3(-51.,107.,2.2),vec3(51.,108.,2.3),vec3(67.,14.,1.7),
  vec3(-16.,108.,2.),vec3(18.,110.,2.1),vec3(-73.,56.,2.),vec3(74.,56.,2.1),vec3(-90.,104.,2.7),
  vec3(90.,107.,2.6),vec3(-37.,112.,2.3),vec3(36.,113.,2.4),vec3(-33.,-4.,1.5),vec3(34.,-5.,1.6),
  vec3(-70.,116.,2.6),vec3(71.,117.,2.7),vec3(-28.,122.,2.6));
const int NW=4;
const vec4 MILLS[NW]=vec4[NW](vec4(-80.,138.,15.,.4),vec4(86.,140.,15.,1.1),vec4(-50.,146.,15.,.1),vec4(54.,149.,15.,.75));
float GROUND[NP+NT+NW];

vec2 plot(vec3 q, int kind, float seed){
  vec2 m=vec2(1e3,0.); float s=uStage;
  int bushes = s<1.5?3:6; float size = s<1.5?.5:(s<2.5?.72:.9);
  for(int i=uZero;i<bushes;i++){ float a=seed+float(i)*6.2831/float(bushes);
    vec2 at=vec2(cos(a),sin(a))*5.6; m=U(m,tree(q-vec3(at.x,-.15,at.y),size,seed+float(i))); }
  if(s>2.5) m=U(m,vec2(sdRoundCyl(q-vec3(0,.05,0),4.3,.1,.42),2.));
  if(s<1.5) return m;
  if(s<2.5) return U(m,dome(q-vec3(0,.35,0),1.7));
  float k=(s-3.)*.5; vec3 c=q-vec3(0,.45,0);
  if(kind==0) m=U(m,dome(c-vec3(0,.4,0),mix(2.1,3.,k)));
  else if(kind==1) m=U(m,tower(c,mix(3.6,6.,k),1.25));
  else if(kind==2) m=U(m,saucer(c,mix(3.6,5.6,k),mix(1.9,2.7,k)));
  else { float h=mix(1.8,3.4,k); m=U(m,tower(c,h,1.7)); m=U(m,dome(c-vec3(0,h+.75,0),1.5)); }
  if(s>3.5){ vec3 a=c-vec3(3.1,.75,-1.6); // aquarium
    m=U(m,vec2(sdRoundCyl(a,1.05,.12,.95),3.));
    m=U(m,vec2(sdRoundCyl(a-vec3(0,1.,0),1.16,.07,.12),2.)); m=U(m,vec2(sdRoundCyl(a+vec3(0,.8,0),1.16,.07,.16),2.)); }
  if(s>4.5){ m=U(m,tower(c-vec3(-3.,0,.9),3.6,.72)); m=U(m,dome(c-vec3(-1.5,.25,-3.),.95)); }
  return m;
}
vec2 objects(vec3 p){
  vec2 m=vec2(1e3,0.);
  if(uOnly>=0){
    int i=uOnly; vec3 q=p-vec3(uPlots[i].x,GROUND[i],uPlots[i].y);
    float l=length(vec3(q.x,max(q.y-7.5*PLOT,0.),q.z))-7.2*PLOT;
    if(l>4.) m=U(m,vec2(l,1.)); else { vec2 h=plot(q/PLOT,int(uPlots[i].z),uPlots[i].w); m=U(m,vec2(h.x*PLOT,h.y)); }
    return m;
  }
  int trees=min(NT,1+int(uStage)*6);
  for(int i=uZero;i<trees;i++){ vec3 T=TREES[i]; float s=T.z*(i==0?1.+.16*uStage:1.), l=length(p.xz-T.xy)-1.9*s;
    if(l>4.) m=U(m,vec2(l,4.)); else m=U(m,tree(p-vec3(T.x,GROUND[NP+i]-.1,T.y),s,float(i)*3.7)); }
  if(uStage>1.5){ // cliff and waterfall
    vec3 q=p-vec3(0.,2.,117.); float l=length(q)-19.;
    if(l>4.) m=U(m,vec2(l,6.)); else {
      float rock=sdEll(q,vec3(15.,11.,6.5))+(noise3(p*.45)-.5)*3.+(noise3(p*1.5)-.5)*.8;
      m=U(m,vec2(rock*.55,6.));
      vec3 f=q-vec3(0.,-1.,-3.6); f.x-=.5*sin(p.y*.5);
      m=U(m,vec2(sdEll(f,vec3(2.7+.5*noise(vec2(p.y*.7,3.)),11.2,4.6))*.6,7.)); } }
  if(uStage>3.5) m=U(m,bridge(p-vec3(0.,.3,73.)));
  if(uStage>2.5) for(int i=uZero;i<(uStage>4.5?4:2);i++){ vec4 W=MILLS[i]; float l=length(p.xz-W.xy)-W.z*.62;
    if(l>4.) m=U(m,vec2(l,2.)); else m=U(m,turbine(p-vec3(W.x,GROUND[NP+NT+i],W.y),W.z,W.w)); }
  return m;
}
#else
const int NT=22;
const vec3 TREES[NT]=vec3[NT]( // x, z, scale
  vec3(-12.8,15.,1.35),vec3(-15.8,18.5,1.6),vec3(-18.,14.5,1.25),vec3(-20.5,21.,1.8),vec3(17.8,13.5,1.0),vec3(19.5,16.5,1.65),
  vec3(23.5,24.,1.7),vec3(-24.,29.,1.7),vec3(-18.5,32.,1.2),vec3(37.,38.,1.7),vec3(30.,31.,1.9),vec3(-31.,36.,2.0),
  vec3(-21.,62.,1.5),vec3(26.5,46.,1.6),vec3(-22.5,51.,1.5),vec3(35.,50.,2.),vec3(-38.,52.,2.1),vec3(29.,60.,1.7),
  vec3(-5.5,85.,1.7),vec3(3.,87.,1.9),vec3(10.,84.,1.5),vec3(-28.,20.,1.7));

// Buildings: x, z, lift above ground, kind (0 dome, 1 tower, 2 saucer, 3 turbine).
const int NB=18;
const vec4 PLACE[NB]=vec4[NB](vec4(15.8,33.,1.,0.),vec4(22.5,42.,-0.6,1.),vec4(27.2,43.5,-0.6,1.),vec4(18.4,47.,-0.6,1.),vec4(31.5,40.,-0.3,2.),vec4(25.6,36.,0.4,0.),vec4(-19.5,41.,-0.3,2.),vec4(-26.5,43.,0.8,0.),vec4(-29.5,50.,-0.6,1.),vec4(-7.,104.,-0.6,1.),vec4(-1.,108.,-0.6,1.),vec4(5.5,104.,-0.6,1.),vec4(12.5,106.,-0.3,2.),vec4(-15.,98.,0.6,0.),vec4(-42.,118.,0.,3.),vec4(-74.,140.,0.,3.),vec4(33.,122.,0.,3.),vec4(70.,140.,0.,3.));
const vec2 SIZE[NB]=vec2[NB](vec2(0.,3.5),vec2(11.5,1.75),vec2(7.4,1.55),vec2(7.2,1.4),vec2(9.6,3.6),vec2(0.,1.9),vec2(8.4,3.1),vec2(0.,3.1),vec2(9.4,1.6),vec2(17.,2.3),vec2(25.,2.7),vec2(14.,2.4),vec2(19.,5.4),vec2(0.,5.2),vec2(21.,0.4),vec2(21.,1.1),vec2(21.,0.75),vec2(21.,0.1)); // height, radius (or blade angle)
// Ground heights under every object, computed once per pixel in main().
float GROUND[NB+NT];

vec2 objects(vec3 p){
  vec2 m=vec2(1e3,0.);
  for(int i=uZero;i<NB;i++){
    vec4 at=PLACE[i]; vec2 s=SIZE[i]; int kind=int(at.w);
    float reach = kind==3 ? s.x*.62 : s.y*1.5;
    float l=length(p.xz-at.xy)-reach;
    if(l>1.5){ m=U(m,vec2(l,2.)); continue; }
    vec3 q=p-vec3(at.x,GROUND[i]+at.z,at.y);
    if(kind==0) m=U(m,dome(q,s.y));
    else if(kind==1) m=U(m,tower(q,s.x,s.y));
    else if(kind==2) m=U(m,saucer(q,s.x,s.y));
    else m=U(m,turbine(q,s.x,s.y));
  }
  m=U(m,bridge(p-vec3(-1.5,0.,58.))); // arched footbridge
  for(int i=uZero;i<NT;i++){ vec3 T=TREES[i]; vec2 dd=p.xz-T.xy; float l=length(dd)-1.9*T.z; 
    if(l>2.5) m=U(m,vec2(l,4.)); else m=U(m,tree((p-vec3(T.x,GROUND[NB+i]-.1,T.y)),T.z,float(i)*3.7)); }
  return m;
}
#endif
vec2 map(vec3 p, bool fine){
  float g=terrain(p.xz); if(fine) g+=.05*noise(p.xz*2.2)+.02*noise(p.xz*7.);
  float t=(p.y-g)*.62;
  return U(vec2(t,1.),objects(p));
}
vec3 normalAt(vec3 p, float t){ float e=max(.004,.0011*t); vec3 n=vec3(0.);
  for(int i=uZero;i<4;i++){ vec3 k=.5773*(2.*vec3(((i+3)>>1)&1,(i>>1)&1,i&1)-1.); n+=k*map(p+k*e,true).x; }
  return normalize(n); }
vec2 march(vec3 ro, vec3 rd, float tmax, int steps){
  float t=.05; for(int i=uZero;i<steps;i++){ vec2 h=map(ro+rd*t,false); if(h.x<.0007*t+.001) return vec2(t,h.y); t+=h.x; if(t>tmax) break; } return vec2(-1.); }
#ifdef WORLD
const float GLOW=1.35; const float EDGE=15.; // Distances to far objects are rough here, and softer shadows would show it.
#else
const float GLOW=.75; const float EDGE=9.;
#endif
float shadow(vec3 p, vec3 l){ float r=1., t=.12; for(int i=uZero;i<44;i++){ float h=map(p+l*t,false).x; r=min(r,EDGE*h/t); t+=clamp(h,.08,2.5); if(r<.01||t>60.) break; } r=clamp(r,0.,1.); return r*r*(3.-2.*r); }
float ao(vec3 p, vec3 n){ float s=0., w=1.; for(int i=uZero+1;i<=5;i++){ float d=.16*float(i)*float(i)*.5; s+=w*(d-map(p+n*d,false).x); w*=.62; } return clamp(1.-.75*s,0.,1.); }

vec3 fog(vec3 c, vec3 ro, vec3 rd, float t){
#ifdef WORLD
  t*=.6; // seen from high up, through less haze
#endif
  float f=1.-exp(-pow(t*.0052,1.35)); vec3 fc=mix(vec3(.70,.885,.965),vec3(.085,.25,.36),uNight);
  return mix(c,fc,clamp(f,0.,.93)); }

vec3 shade(vec3 ro, vec3 rd, vec2 h, bool hi){
  vec3 p=ro+rd*h.x, n=normalAt(p,h.x), l=sunDir(); float m=h.y;
  float sh=shadow(p+n*.03,l), a=hi?ao(p,n):1., dif=max(dot(n,l),0.);
  vec3 alb=vec3(1.), extra=vec3(0.); float spec=0.;
  if(m<1.5){
    float n1=noise(p.xz*.32), n2=fbm(p.xz*1.9), n3=noise(p.xz*vec2(34.,15.)), n4=noise(p.xz*vec2(90.,40.)+n3*2.);
    alb=mix(vec3(.13,.40,.035),vec3(.40,.68,.07),n1*.55+n2*.55);
#ifdef WORLD
    n1=.25+.5*noise(p.xz*.075);
#endif
    float near=exp(-h.x*.05);
    float blades=noise(vec2(p.x*46.+n3*3.,p.z*9.))*.55+noise(vec2(p.x*120.,p.z*22.)+n4)*.45;
    alb*=mix(1.,.30+1.35*mix(blades,n4,.3),near*.95+.05);
    alb=mix(alb,alb*vec3(1.35,1.18,.7),smoothstep(.62,.85,n1)*.5);
    float shore=smoothstep(.42,.06,p.y); alb=mix(alb,vec3(.86,.80,.62),shore*.85);
#ifdef WORLD
    if(uOnly>=0){ // flower beds
      vec2 b=p.xz*1.5, cell=floor(b); float q=hash(cell+2.), close=length(p.xz-uPlots[uOnly].xy);
      float bed=smoothstep(9.6,6.4,close)*step(mix(.72,.35,min(uStage/3.,1.)),q)*smoothstep(.40,.22,length(fract(b)-.5-.3*(vec2(hash(cell),hash(cell+9.))-.5)));
      vec3 petal=q>.86?vec3(1.,.80,.20):(q>.72?vec3(.98,.50,.58):(q>.55?vec3(.62,.80,1.):vec3(1.)));
      alb=mix(alb,petal,bed); extra+=petal*vec3(.05,.35,.40)*bed*uNight*.6; }
#endif
    // small flowers
    vec2 g=p.xz*2.3, id=floor(g); float r=hash(id+4.); vec2 o=fract(g)-.5-.55*(vec2(hash(id),hash(id+9.))-.5);
    float patchy=smoothstep(.52,.72,noise(p.xz*.42+6.));
    float fl=smoothstep(.15,.08,length(o))*step(.60,r)*patchy*smoothstep(55.,20.,h.x)*step(.5,p.y);
    vec3 fc=r>.9?vec3(1.,.83,.16):(r>.78?vec3(.72,.90,1.):vec3(1.)); alb=mix(alb,fc,fl);
    n=normalize(n+vec3(n3-.5,0.,n4-.5)*.55*near); dif=max(dot(n,l),0.);
    float back=pow(max(dot(rd,normalize(vec3(-.5,.35,.8))),0.),3.); extra+=vec3(.20,.30,.02)*back*near*sh*(1.-uNight);
    extra+=vec3(.05,.55,.62)*fl*uNight*1.1;
  } else if(m<2.5){ alb=vec3(.94,.965,.98); spec=.5; extra+=vec3(.05,.50,.60)*uNight*.10; }
  else if(m<3.5){
    vec3 r=reflect(rd,n); vec3 s=skyBase(vec3(r.x,abs(r.y),r.z));
    float fr=.10+.90*pow(1.-max(dot(n,-rd),0.),3.);
    vec3 body=mix(vec3(.02,.36,.46),vec3(.22,.78,.86),clamp(n.y*.6+.35,0.,1.))*(ambCol()*.75+sunCol()*(.25+.35*dif*sh));
    vec3 c=mix(body,s,clamp(fr+.18,0.,1.));
    c+=sunCol()*pow(max(dot(r,l),0.),180.)*2.2*sh + sunCol()*pow(max(dot(r,l),0.),14.)*.22*sh;
    c+=mix(vec3(0.),vec3(.45,.85,.80)*(.55+.45*noise3(floor(p*1.4))),uNight*GLOW);
    return fog(c,ro,rd,h.x);
  } else if(m<4.5){
    float v=noise3(p*1.3), f=noise3(p*11.); alb=mix(vec3(.10,.33,.045),vec3(.38,.62,.085),v*.6+f*.45);
    float w=clamp(dot(n,l)*.5+.5,0.,1.); extra+=alb*sunCol()*w*.22*(.4+.6*sh); a=mix(a,1.,.15);
  } else if(m<5.5) alb=vec3(.34,.24,.15);
  else if(m<6.5){ alb=mix(vec3(.42,.40,.35),vec3(.66,.63,.55),noise3(p*1.1)); alb=mix(alb,vec3(.24,.50,.08),smoothstep(.55,.85,n.y+.3*noise3(p*.9)-.1)); }
  else { alb=mix(vec3(.62,.90,.96),vec3(1.),smoothstep(.35,.7,noise(vec2(p.x*5.,p.y*.55)))); extra+=vec3(.10,.42,.46)*uNight*.5; }
  vec3 c=alb*(ambCol()*(.42+.58*max(n.y*.5+.5,0.))*a*.95 + sunCol()*dif*sh*1.05 + mix(vec3(.10,.16,.05),vec3(.01,.03,.03),uNight)*max(-n.y*.5+.5,0.)*a);
  if(spec>0.){ vec3 r=reflect(rd,n); float fr=pow(1.-max(dot(n,-rd),0.),4.);
    c=mix(c,skyBase(vec3(r.x,abs(r.y),r.z)),.06+.45*fr); c+=sunCol()*pow(max(dot(r,l),0.),60.)*spec*sh; }
  c+=extra; return fog(c,ro,rd,h.x);
}
vec3 waterNormal(vec2 p, float t){ float e=.05; float k=1./(1.+t*.045);
  #define W(q) (noise((q)*vec2(.55,1.5))*.55+noise((q)*vec2(1.6,4.1)+3.)*.26+noise((q)*vec2(4.2,10.)+7.)*.10)
  float a=W(p), b=W(p+vec2(e,0)), c=W(p+vec2(0,e)); return normalize(vec3((a-b)/e*.055*k,1.,(a-c)/e*.075*k)); }

vec4 render(vec3 ro, vec3 rd){
#ifdef SKY_PASS
  return vec4(sky(ro,rd,true),1.);
#else
  bool wet=false; vec3 c=vec3(0.), body=vec3(0.), gloss=vec3(0.), eye=ro, look=rd; float mixing=0., tWater=0.;
  for(int bounce=uZero;bounce<2;bounce++){
    float tw = (!wet && rd.y<0.) ? (WATER-ro.y)/rd.y : 1e5;
    vec2 h=march(ro,rd,wet?240.:min(FAR,tw+.01),wet?170:420);
    if(h.x>0. && h.x<tw){ c=shade(ro,rd,h,!wet);
#ifdef WORLD
      if(uOnly>=0 && !wet){ // Everything in the plot, and the ground around it, which fades into the landscape.
        vec2 q=(ro+rd*h.x).xz; return vec4(c, h.y>1.5 ? 1. : smoothstep(14.,10.8,length(q-uPlots[uOnly].xy))*smoothstep(3.,5.5,lakeEdge(q))); }
#endif
      break; }
    if(wet){ c=sky(ro,rd,false); break; }
    if(tw>=FAR) return vec4(0.);
#ifdef WORLD
    if(uOnly>=0) return vec4(0.);
#endif
    vec3 p=ro+rd*tw, n=waterNormal(p.xz,tw), r=reflect(rd,n); r.y=abs(r.y)+.004; r=normalize(r);
    float depth=clamp(WATER-terrain(p.xz),0.,1.3);
    vec3 shallow=mix(vec3(.30,.86,.84),vec3(.04,.36,.42),uNight), deep=mix(vec3(.01,.42,.60),vec3(.01,.10,.20),uNight);
    body=mix(shallow,deep,smoothstep(.05,1.05,depth));
    float ca=noise(p.xz*2.6+noise(p.xz*3.)*1.5); body+=smoothstep(.62,.9,ca)*.10*(1.-depth)*(1.-uNight*.7);
    mixing=clamp((.05+.95*pow(1.-max(dot(n,-rd),0.),4.2))*.92+.10,0.,1.);
    gloss=sunCol()*pow(max(dot(r,normalize(vec3(-.45,.42,.80))),0.),120.)*.9
        + vec3(.9)*smoothstep(.10,.0,depth)*.22*(1.-uNight*.6)
        + uNight*vec3(.02,.42,.46)*pow(noise(p.xz*vec2(1.6,4.)+4.)*noise(p.xz*vec2(5.,12.)),2.)*.9;
    wet=true; tWater=tw; ro=p+vec3(0.,.02,0.); rd=r;
  }
  if(wet) c=fog(mix(body,c,mixing)+gloss,eye,look,tWater*.8);
  return vec4(c,1.);
#endif
}
void main(){
#ifndef SKY_PASS
#ifdef WORLD
  for(int i=uZero;i<NP+NT+NW;i++) GROUND[i]=terrain(i<NP?uPlots[i].xy:i<NP+NT?TREES[i-NP].xy:MILLS[i-NP-NT].xy);
#else
  for(int i=uZero;i<NB+NT;i++) GROUND[i]=terrain(i<NB?PLACE[i].xy:TREES[i-NB].xy);
#endif
#endif
  vec2 px=gl_FragCoord.xy+uOffset; vec2 uv=(px*2.-uRes)/uRes.y;
  vec3 f=normalize(uAim-uCam), r=normalize(cross(vec3(0,1,0),f)), u=cross(f,r);
  vec3 rd=normalize(uv.x*r+uv.y*u+uFov*f);
  vec4 c=render(uCam,rd);
  vec3 x=max(c.rgb,0.);
  x=mix(x, 1.-exp(-x*1.55), .45);           // soft shoulder
  float g=dot(x,vec3(.3,.59,.11)); x=mix(vec3(g),x,1.12); // period-correct saturation
  x=pow(clamp(x,0.,1.),vec3(mix(.80,.86,uNight)));
  x+=(hash(px)-.5)/255.;
  outColor=vec4(x*c.a,c.a);
}
