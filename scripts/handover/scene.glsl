#version 300 es
precision highp float; precision highp int;
uniform sampler2D uPrev, uGlyph, uPts; uniform vec2 uRes; uniform vec4 uView; uniform ivec2 uOff; uniform int uFrame, uGroup, uYear, uMode, uPtsN; uniform float uNS; int gG;
layout(location=0) out vec4 o0; 
const float PI=3.14159265; const float TAU=6.2831853;
uint sd,qp; int qd; uint pcg(uint s){ s=s*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
float rnd(){ if(uNS>.5&&qd<18){ uint n=uint(uNS+.5),h=pcg(qp+uint(qd>>1)*2654435769u),k=1u+h%(n-1u),o=(h>>12u)%n,i=(uint(uFrame)*k+o)%n; int c=qd&1; qd++; return fract(float(pcg(h+uint(c)+1u)>>8u)/16777216.0+float(i)*(c==0?.7548776662:.5698402910)); } sd=sd*747796405u+2891336453u; uint w=((sd>>((sd>>28u)+4u))^sd)*277803737u; w=(w>>22u)^w; return float(w)/4294967296.0; }
float h1(float n){ return fract(sin(n*127.1)*43758.5453); } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+17.1; a*=.5; } return s; }
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float cyl(vec3 p, float r, float h, float e){ vec2 d=abs(vec2(length(p.xz),p.y))-vec2(r,h)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float cap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-r; }
float ell(vec3 p, vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
const float RX=1.9, CH=2.62;
#ifdef MESH
// ---- a moved piece of linen: a sheet of triangles at the two ends of the shutter's moment, in a tree of boxes read in order (each box knows where to go on when it is missed)
uniform highp sampler2D uCA, uCB, uNA, uNB, uRS, uBV; uniform int uCN, uCW; float gTm;
ivec2 at_(int i){ return ivec2(i&2047,i>>11); } vec3 cv(int i){ ivec2 c=at_(i); return mix(texelFetch(uCA,c,0).xyz,texelFetch(uCB,c,0).xyz,gTm); } vec3 cn_(int i){ ivec2 c=at_(i); return normalize(mix(texelFetch(uNA,c,0).xyz,texelFetch(uNB,c,0).xyz,gTm)); }
bool cloth(vec3 ro, vec3 rd, float tmax, bool any_, out float T, out vec3 N, out vec3 R, out vec3 P){
  T=tmax; N=vec3(0,1,0); R=vec3(0.); P=ro; if(uCN==0) return false; vec3 inv=1./mix(rd,vec3(1e-7),lessThan(abs(rd),vec3(1e-7))); int i=0; ivec3 hv=ivec3(-1); vec2 hb=vec2(0.);
  for(int k=min(0,uFrame);k<6000;k++){ if(i>=uCN) break; ivec2 c=at_(i*4); vec4 a0=texelFetch(uBV,c,0), a1=texelFetch(uBV,c+ivec2(1,0),0), b0=texelFetch(uBV,c+ivec2(2,0),0), b1=texelFetch(uBV,c+ivec2(3,0),0);
    vec3 t0=(mix(a0.xyz,b0.xyz,gTm)-ro)*inv, t1=(mix(a1.xyz,b1.xyz,gTm)-ro)*inv; vec3 mn=min(t0,t1), mx=max(t0,t1); if(max(max(mn.x,mn.y),max(mn.z,0.))>min(min(mx.x,mx.y),min(mx.z,T))){ i=int(a0.w); continue; }
    if(a1.w>=0.){ int q=int(a1.w); vec3 v0=cv(q),v1=cv(q+1),v2=cv(q+uCW),v3=cv(q+uCW+1);
      for(int h=0;h<2;h++){ vec3 a=h==0?v0:v3, b=h==0?v1:v2, d=h==0?v2:v1; vec3 e1=b-a,e2=d-a,pv=cross(rd,e2); float det=dot(e1,pv); if(abs(det)<1e-14) continue; float id=1./det; vec3 tv=ro-a; float u=dot(tv,pv)*id; if(u<-1e-5||u>1.00001) continue; vec3 qv=cross(tv,e1); float v=dot(rd,qv)*id; if(v<-1e-5||u+v>1.00001) continue; float t=dot(e2,qv)*id; if(t>.0004&&t<T){ T=t; hb=vec2(u,v); hv=h==0?ivec3(q,q+1,q+uCW):ivec3(q+uCW+1,q+uCW,q+1); if(any_) return true; } } }
    i++; }
  if(hv.x<0) return false; float w=1.-hb.x-hb.y; vec3 na=cn_(hv.x),nb=cn_(hv.y),nc=cn_(hv.z); N=normalize(na*w+nb*hb.x+nc*hb.y); R=texelFetch(uRS,at_(hv.x),0).xyz*w+texelFetch(uRS,at_(hv.y),0).xyz*hb.x+texelFetch(uRS,at_(hv.z),0).xyz*hb.y;
  P=ro+rd*T; float sg=dot(N,rd)>0.?-1.:1.; N*=sg;
#ifdef SOFA
  // off the smooth surface the flat triangles stand for, or their edges would show in low light
  vec3 A=cv(hv.x),B=cv(hv.y),C=cv(hv.z); vec3 da=P-A,db=P-B,dc=P-C; na*=sg; nb*=sg; nc*=sg; P+=w*(-min(0.,dot(da,na))*na)+hb.x*(-min(0.,dot(db,nb))*nb)+hb.y*(-min(0.,dot(dc,nc))*nc);
#endif
  return true; }
#ifdef SOFA
#define LINEN 23.
#define LIFT .0009
#define REACH(far) (t<0.?far:t)
#else
// how often each light is tried, place by place, and how strong each is
uniform sampler2D uPr0, uPr1, uPr2, uPr3; uniform float uW[14];
#define LINEN 22.
#define LIFT .0016
// linen that touches the brass numerals from behind still lies over them
#define REACH(far) (t<0.?far:m>20.5&&m<21.5?t+.12:t)
#endif
#else
#define LIFT 0.
#endif
bool gShadow=false;
#define U(d,m) if((d)<r.x) r=vec2((d),float(m));
// a plump cushion: a box whose faces swell to the middle and pinch at the corners
float pillow(vec3 p, vec3 b){ vec2 q=clamp(p.xy/b.xy,-1.,1.); float s=(1.-q.x*q.x)*(1.-q.y*q.y); float t=b.z*(.26+.74*pow(max(s,0.),.42)); vec2 pinch=b.xy*(1.-.10*(1.-abs(q.yx))*(1.-abs(q.yx))*1.); vec2 d=abs(p.xy)-pinch; return max(max(d.x,d.y),abs(p.z)-t)*.46; }
// how far out from the wall the linen over the year is, place by place: it lies on the figures and hangs in folds between them. fall-cloth.mjs lets it go from here
float hung(vec2 p){ vec2 y=p-vec2(0.,1.39); vec2 uv=vec2(y.x/2.9+.5,y.y/.9+.5); float g=texture(uGlyph,clamp(uv,.002,.998)).r; g+=.45*length(max(abs(y)-vec2(1.44,.44),0.));
  float on=1.-smoothstep(-.006,.062,g); float fo=sin(p.x*17.+2.6*ns(vec2(p.x*2.1,p.y*.8)))*.5+.5; float below=smoothstep(1.16,.80,p.y), above=smoothstep(1.66,2.05,p.y);
  float h=.062+.030*pow(fo,1.5)*(.35+.9*below+.35*above)*(1.-on)+.010*(fbm(p*vec2(5.,2.6)+3.)-.5);
  h+=.012*sin((p.x*1.0+p.y*.55)*26.+4.*ns(p*2.))*smoothstep(.30,.02,g)*(1.-on)*.6; h=mix(h+.022,.178+.004*(fbm(p*13.)-.5),on);
  return h+.03*smoothstep(1.30,1.39,abs(p.x+.01))*(.5+.5*sin(p.y*9.)); }
vec2 map(vec3 p){
  vec2 r=vec2(1e5,0.);
  // shell
  float d=p.y; U(d,1)
  // back wall with the lit shelves cut out of it
  float w=p.z; vec3 q=p-vec3(1.60,1.62,0.); float hole=box(q-vec3(0,0,-.14),vec3(.185,.66,.16),.004); w=max(w,-hole); U(w,2)
  if(hole<.05){ float s=1e5; for(int i=0;i<2;i++) s=min(s,box(q-vec3(0,-.22+.44*float(i),-.15),vec3(.19,.013,.14),.003)); U(s,4)
    // what stands on them
    vec3 a=q-vec3(-.03,-.66,-.12); d=smin(ell(a-vec3(0,.10,0),vec3(.085,.10,.085)),cyl(a-vec3(0,.21,0),.026,.05,.01),.05); U(d,12)
    a=q-vec3(.10,-.66,-.13); d=box(a-vec3(0,.075,0),vec3(.018,.075,.06),.003); d=min(d,box(a-vec3(-.0,.0,0)-vec3(.036,.09,0),vec3(.014,.09,.065),.003)); U(d,13)
    a=q-vec3(-.075,-.207,-.13); d=1e5; for(int i=0;i<4;i++){ float f=float(i); d=min(d,box(a-vec3(-.05+f*.034,.10+.012*h1(f+3.),0),vec3(.0145,.10+.012*h1(f+3.),.07),.002)); } U(d,14)
    a=q-vec3(.085,-.207,-.12); d=length(a-vec3(0,.055,0))-.055; U(d,8)
    a=q-vec3(.03,.233,-.12); d=smin(cyl(a-vec3(0,.05,0),.05,.05,.02),cyl(a-vec3(0,.15,0),.03,.06,.012),.06); U(d,15)
    a=q-vec3(-.10,.233,-.13); d=ell(a-vec3(0,.035,0),vec3(.055,.035,.055)); U(d,12)
  }
  // fluted walnut behind the year
  { vec3 c=p-vec3(-.025,CH*.5,0.); float bx=box(c,vec3(1.425,CH*.5+.1,.03),.002); if(bx<.03){ float x=mod(c.x+.0,.0475)-.02375; float f=length(vec2(x,p.z-.004))-.0215; bx=max(bx,f*.9);} U(bx,3) }
  // side walls, ceiling and its light trough
  d=RX-abs(p.x); U(d,2) 
  d=box(p-vec3(0,CH+.05,2.7),vec3(3.,.05,2.54),.004); U(d,5) d=CH+.28-p.y; U(d,5)
  d=box(p-vec3(0,.05,.0),vec3(3.,.05,.014),.003); if(p.x>1.4||p.x<-1.45) U(d,5)
  // sheer curtain down the window
  if(!gShadow){ float z=p.z; if(p.x<-1.3){ float wv=.035*sin(z*46.+1.3*sin(z*7.))+.012*sin(z*103.); d=(abs(p.x+1.74-wv)-.006)*.42; d=max(d,max(.10-z,z-2.9)); U(d,6) } }
  else { }
  // rug
  d=box(p-vec3(.02,.008,1.62),vec3(1.22,.012,.80),.008); U(d,7)
  // sofa
  vec3 s=p-vec3(-.05,0.,.60); float bs=box(s-vec3(0,.42,0),vec3(1.22,.48,.52),.02);
  if(bs<.12){
    d=box(s-vec3(0,.20,.0),vec3(1.12,.09,.42),.05);
    float ax=abs(s.x); vec3 m=vec3(ax,s.yz);
    d=min(d,box(m-vec3(1.06,.33,.0),vec3(.105,.23,.44),.095));
    d=smin(d,box(s-vec3(0,.50,-.33),vec3(1.12,.29,.12),.10),.03);
    vec3 c=m-vec3(.485,.36,.05); c.y-=.028*(1.-pow(min(abs(c.x)/.48,1.),2.))*(1.-pow(min(abs(c.z)/.38,1.),2.)); d=min(d,box(c,vec3(.468,.085,.385),.06));
    c=m-vec3(.485,.61,-.17); c.yz=rot(.17)*c.yz; c.z-=.05*(1.-pow(min(abs(c.x)/.47,1.),2.))*(1.-pow(min(abs(c.y)/.24,1.),2.)); d=min(d,box(c,vec3(.462,.225,.085),.075));
    d*=.84; U(d,8)
    d=cyl(vec3(ax-1.0,s.y-.055,abs(s.z)-.36),.017,.055,.003); U(d,9)
    c=s-vec3(-.80,.635,.09); c.xy=rot(-.10)*c.xy; c.yz=rot(.30)*c.yz; c.xz=rot(-.18)*c.xz; d=pillow(c,vec3(.235,.225,.10)); U(d,10)
    c=s-vec3(.83,.63,.08); c.xy=rot(.12)*c.xy; c.yz=rot(.30)*c.yz; c.xz=rot(.20)*c.xz; d=pillow(c,vec3(.235,.22,.10)); U(d,10)
    c=s-vec3(.56,.60,.19); c.xy=rot(-.06)*c.xy; c.yz=rot(.36)*c.yz; d=pillow(c,vec3(.20,.165,.085)); U(d,11)
  } else { U(bs,8) }
#ifdef SHEET
  // the linen over the year
#ifndef SOFA
  { float bb=box(p-vec3(-.01,1.60,.105),vec3(1.40,.86,.105),0.); if(bb<.05){
      d=max(abs(p.z-hung(p.xy))-.004,box(p-vec3(-.01,1.60,.09),vec3(1.385+.008*sin(p.y*7.),.845+.012*sin(p.x*17.),.2),.0))*.5; U(d,22) } else { U(bb,22) } }
#else
  // (for the pictures of the sofa's linen its foot and the light it throws are enough)
  { float bb=box(p-vec3(-.01,1.60,.105),vec3(1.40,.86,.105),0.); if(bb<.05){ float fo=sin(p.x*17.+2.6*ns(vec2(p.x*2.1,p.y*.8)))*.5+.5; float below=smoothstep(1.16,.80,p.y); float h=.084+.030*fo*(.35+.9*below)+.09*smoothstep(1.0,1.12,p.y)*smoothstep(1.82,1.70,p.y)*.6; d=max(abs(p.z-h)-.004,box(p-vec3(-.01,1.60,.09),vec3(1.385+.008*sin(p.y*7.),.845+.012*sin(p.x*17.),.2),.0))*.55; U(d,22) } else { U(bb,22) } }
#endif
#endif
  // floor lamp
  vec3 l=p-vec3(-1.46,0,.42); float bl=cyl(l-vec3(0,.85,0),.24,.9,.0);
  if(bl<.1){ d=cyl(l-vec3(0,.012,0),.145,.012,.006); d=min(d,cyl(l-vec3(0,.7,0),.0095,.7,.001)); U(d,9)
    vec3 k=l-vec3(0,1.44,0); float rr=mix(.185,.150,clamp((k.y+.14)/.28,0.,1.)); if(!gShadow){ d=max(abs(length(k.xz)-rr)-.0035,abs(k.y)-.14)*.95; U(d,16) } } else { U(bl,9) }
  // the table and what is on it
  vec3 t=p-vec3(.14,0,1.92); float bt=cyl(t-vec3(0,.28,0),.52,.33,0.);
  if(bt<.1){ d=cyl(t-vec3(0,.335,0),.47,.021,.010); U(d,17)
    float an=atan(t.z,t.x); float rr=.25-.007*abs(sin(an*22.)); d=cyl(t-vec3(0,.158,0),rr,.158,.004)*.8; U(d,3)
    // books, a low vase with an olive branch
    vec3 k=t-vec3(-.21,.356,-.13); k.xz=rot(.22)*k.xz; d=box(k-vec3(0,.016,0),vec3(.15,.016,.105),.003); U(d,13) d=box(k-vec3(.01,.045,0),vec3(.125,.013,.09),.003); U(d,14)
    // the keys
    k=t-vec3(.135,.356,.165); k.xz=rot(-.42)*k.xz; float bk=box(k,vec3(.24,.05,.17),0.);
    if(bk<.05){ 
      vec3 g=k-vec3(-.105,.012,0); d=length(vec2(length(g.xz)-.052,g.y))-.0052; 
      for(int i=0;i<2;i++){ float f=float(i); vec3 e=k-vec3(-.055,.010+f*.010,0.); e.xz=rot(-.27+f*.56)*e.xz; 
        float b=max(length(e.xz-vec2(.035,0))-.034,-(length(e.xz-vec2(.022,0))-.011)); b=min(b,max(abs(e.x-.125)-.075,abs(e.z)-.0095)); 
        b=min(b,max(abs(e.x-.178)-.0075,abs(e.z-.017)-.014)); b=min(b,max(abs(e.x-.155)-.006,abs(e.z-.014)-.011)); b=max(b,abs(e.y)-.0042)-.0018; d=min(d,b); }
      U(d,9)
      vec3 e=k-vec3(-.155,.010,.035); e.xz=rot(.75)*e.xz; d=box(e-vec3(-.075,0,0),vec3(.068,.0045,.030),.004); d=max(d,-(length(e.xz-vec2(-.02,0.))-.007)); U(d,18)
    }
  } else { U(bt,17) }
  // olive tree
  vec3 v=p-vec3(1.52,0,.62); float bv=min(cyl(v-vec3(0,.17,0),.17,.18,0.),length(v-vec3(0,.70,.0))-.42);
  if(bv<.1){ d=max(cyl(v-vec3(0,.15,0),.115+.028*clamp(v.y/.3,0.,1.),.15,.012),-cyl(v-vec3(0,.30,0),.115,.03,.0)); U(d*.9,12) d=cyl(v-vec3(0,.262,0),.12,.008,0.); U(d,19)
    d=cap(v,vec3(0,.25,0),vec3(.012,.55,.01),.008); d=min(d,cap(v,vec3(.012,.50,.01),vec3(-.11,.78,.04),.005)); d=min(d,cap(v,vec3(.012,.52,.01),vec3(.12,.80,-.02),.005)); d=min(d,cap(v,vec3(.012,.55,.01),vec3(.0,.93,.03),.005)); U(d,19)
    d=1e5; for(int i=0;i<30;i++){ float f=float(i); float br=mod(f,3.); float up=.32+.68*h1(f*1.7+2.); vec3 a=br<.5?mix(vec3(.012,.50,.01),vec3(-.11,.80,.04),up):br<1.5?mix(vec3(.012,.52,.01),vec3(.12,.82,-.02),up):mix(vec3(.012,.55,.01),vec3(.0,.96,.03),up);
      float an=f*2.4; float til=.5+.7*h1(f+9.); vec3 e=v-a; e.xz=rot(an)*e.xz; e.xy=rot(-til)*e.xy; float L=.052+.022*h1(f+4.); e.x-=L; d=min(d,ell(e,vec3(L,.0045,.0155))); } U(d*.8,20)
  } else { U(bv,20) }
  // the year, brass, standing off the wood
  if(uYear==1){ vec3 y=p-vec3(0.,1.39,.150); float by=box(y,vec3(1.40,.42,.03),0.); if(by<.04){ vec2 uv=vec2(y.x/2.9+.5,y.y/.9+.5); float g=texture(uGlyph,uv).r; vec2 q2=vec2(g,abs(y.z)-.018); d=min(max(q2.x,q2.y),0.)+length(max(q2,0.))-.002; d*=.85; U(d,21)} else { U(by,21) } }
  return r;
}
vec3 nrm(vec3 p,float e){ vec3 n=vec3(0.); for(int i=min(0,uFrame);i<4;i++){ vec3 k=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.); n+=k*map(p+k*e).x; } return normalize(n); }
float march(vec3 ro, vec3 rd, float tm, out float m){ float t=.0; m=0.; int N=gShadow?90:170; for(int i=min(0,uFrame);i<N;i++){ vec2 h=map(ro+rd*t); if(h.x<.0004*(1.+t*.5)){ m=h.y; return t; } t+=h.x; if(t>tm) return -1.; } if(gShadow) return -1.; m=map(ro+rd*t).y; return t; }
struct M{ vec3 a; float rough; float metal; float spec; };
vec3 oak(vec2 p,out float seam){ // herringbone
  float w=.095; float n=5.; vec2 q=rot(PI*.25)*p/w; vec2 i=floor(q); float k=mod(i.x-i.y,2.*n); vec2 id; vec2 f; float along;
  if(k<n){ id=vec2(i.x-k,i.y); f=vec2((q.x-id.x)/n,fract(q.y)); along=q.x; } else { float k2=mod(i.y-i.x+ 0.,2.*n); id=vec2(i.x+.5,i.y-(mod(i.y-i.x-1.,2.*n))); f=vec2((q.y-id.y)/n,fract(q.x)); along=q.y; }
  float r=h2(id+3.); float g=fbm(vec2(along*.55+r*40.,f.y*7.+r*9.)); vec2 e=min(f,1.-f)*vec2(n,1.); seam=smoothstep(0.,.035,min(e.x,e.y)); return mix(vec3(.27,.165,.088),vec3(.42,.28,.16),clamp(r*.75+g*.5-.12,0.,1.)); }
M mat(float m, vec3 p, vec3 n){
  M s; s.a=vec3(.6); s.rough=1.; s.metal=0.; s.spec=0.; int i=int(m+.5);
  if(i==1){ float se; s.a=oak(p.xz,se)*mix(.45,1.,se); s.rough=.24; s.spec=.05; }
  else if(i==2){ vec2 u=abs(n.x)>.5?p.zy:p.xy; float f=fbm(u*vec2(2.2,2.8)+4.)*.6+fbm(u*vec2(9.,7.))*.4; s.a=mix(vec3(.40,.345,.285),vec3(.56,.495,.42),f); }
  else if(i==3){ float id=floor((p.x+.025)/.0475); vec2 u=vec2(p.x*20.+id*7.,p.y*1.25+id*3.1); if(p.z>1.){ id=floor(atan(p.z-1.92,p.x-.14)*7.); u=vec2(id*3.,p.y*3.+id); } float g=fbm(u*vec2(1.6,1.)); float g2=fbm(u*vec2(7.,3.)); s.a=mix(vec3(.082,.043,.025),vec3(.235,.135,.078),clamp(g*.9+g2*.35-.16+.16*(h1(id)-.5),0.,1.)); s.rough=.42; s.spec=.035; }
  else if(i==4){ s.a=vec3(.27,.15,.08)*(0.7+.6*fbm(p.xz*vec2(4.,30.))); s.rough=.4; s.spec=.03; }
  else if(i==5) s.a=vec3(.66,.61,.54);
  else if(i==6) s.a=vec3(.80,.80,.79);
  else if(i==7){ vec2 u=p.xz-vec2(.02,1.62); vec2 e=vec2(1.22,.80)-abs(u); float b=min(e.x,e.y); float wv=.5+.5*sin(p.x*520.)*sin(p.z*420.); s.a=mix(vec3(.47,.41,.335),vec3(.62,.555,.465),wv*.5+.5*ns(p.xz*60.)); float ln=abs(sin((p.x+p.z)*17.))*abs(sin((p.x-p.z)*17.)); s.a*=mix(.86,1.,smoothstep(0.,.10,ln)); if(b<.085&&b>.055||b<.045&&b>.037) s.a=vec3(.33,.165,.085); }
  else if(i==8){ float b=ns(p.xy*95.+p.zz*90.)*.6+ns(p.zy*150.+p.xx*60.)*.4; if(p.x>1.4) s.a=mix(vec3(.50,.445,.37),vec3(.70,.64,.55),b); else { float nap=.5+.5*fbm(p.xy*7.+p.zz*5.); s.a=vec3(.052,.108,.070)*(.72+.5*nap)*(.9+.2*b); s.rough=.62; s.spec=.03; } }
  else if(i==22){ float a=ns(vec2((p.x+p.z*.7)*420.,p.y*26.+p.z*20.)),b=ns(vec2((p.x+p.z)*26.,(p.y+p.z*.5)*420.)); s.a=vec3(.74,.655,.53)*(.80+.13*a+.13*b)*(.93+.14*fbm(p.xy*3.)); }
  else if(i==23){ float a=ns(vec2(p.x*420.,p.y*26.)),b=ns(vec2(p.x*26.,p.y*420.)); s.a=vec3(.74,.655,.53)*(.80+.13*a+.13*b)*(.93+.14*fbm(p.xy*3.)); float e=p.z; s.a*=1.-.16*exp(-pow((e-.024)/.0016,2.))-.05*smoothstep(.026,.022,e); }
  else if(i==9||i==21){ s.a=i==21?vec3(.95,.62,.22):vec3(.90,.62,.28); s.rough=i==21?.36:.22; s.metal=i==21?.58:1.; }
  else if(i==10){ s.a=mix(vec3(.40,.205,.075),vec3(.52,.285,.115),ns(p.xy*70.)); s.rough=.55; s.spec=.03; }
  else if(i==11){ float st=smoothstep(.35,.65,.5+.5*sin(p.x*95.)); s.a=mix(vec3(.70,.65,.56),vec3(.20,.22,.17),st*.75); }
  else if(i==12) s.a=vec3(.56,.47,.38)*(.85+.3*fbm(p.xy*14.));
  else if(i==13) s.a=vec3(.70,.63,.52);
  else if(i==14){ float id=floor(p.x*29.); s.a=mix(vec3(.17,.20,.17),vec3(.50,.25,.12),step(.5,h1(id))); s.a=mix(s.a,vec3(.72,.66,.56),step(.7,h1(id+5.))); }
  else if(i==15) s.a=vec3(.13,.115,.10);
  else if(i==16) s.a=vec3(.78,.70,.58);
  else if(i==17){ vec2 u=p.xz*3.4; float v=abs(fbm(u+1.6*fbm(u*1.3))-.5)*2.; float v2=abs(fbm(u*2.6+3.)-.5)*2.; s.a=vec3(.70,.67,.625)*mix(.45,1.,smoothstep(0.,.13,v))*mix(.86,1.,smoothstep(0.,.07,v2)); s.rough=.10; s.spec=.05; }
  else if(i==18){ s.a=vec3(.40,.155,.052); s.rough=.45; s.spec=.04; }
  else if(i==19) s.a=vec3(.10,.065,.04);
  else if(i==20) s.a=mix(vec3(.13,.17,.09),vec3(.24,.28,.17),h1(floor(p.y*31.)+floor(p.x*23.)));
  return s;
}
vec3 cosd(vec3 n){ float a=rnd()*TAU,z=2.*rnd()-1.; return normalize(n*1.0001+vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z)); }
const vec3 WARM=vec3(1.,.66,.36), WARMER=vec3(1.,.58,.28), DUSK=vec3(.33,.39,.62);
// one sample of the group's light: where it is, what it sends towards p, over its own area
vec3 light(vec3 p, out vec3 L, out float dist){
  vec3 x; vec3 e=vec3(0.); float g=0.; vec3 d;
#ifdef SOFA
  // the same light, half its samples spread by the angle they fill, so linen close to the window is not grainy
  if(gG==0){ float h=p.x+1.62, a=h<=.002?0.:h<.8?.75:.35, u1=rnd(), u2=rnd(); if(rnd()<a){ float s=sqrt(max(0.,1.-u1*u1))/max(u1,1e-4), f=TAU*u2; x=vec3(-1.62,p.y+h*s*cos(f),p.z+h*s*sin(f)); } else x=vec3(-1.62,mix(.25,2.35,u1),mix(.66,3.6,u2)); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; if(x.y<.25||x.y>2.35||x.z<.66||x.z>3.6) return vec3(0.); float pu=1./(2.1*2.94), pc=max(h,0.)/(TAU*D*dist); return DUSK*1.75*max(-L.x,0.)*6.5/D*pu/mix(pu,pc,a); }
#else
  if(gG==0){ x=vec3(-1.62,mix(.25,2.35,rnd()),mix(.66,3.6,rnd())); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; return DUSK*1.75*max(-L.x,0.)*6.5/D; }
#endif
  if(gG==1){ x=vec3(mix(.7,1.5,rnd()),mix(1.9,2.4,rnd()),4.5); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; return WARM*2.6*max(L.z,0.)/D; }
  if(gG==2){ x=vec3(-1.46,1.44,.42)+(vec3(rnd(),rnd(),rnd())-.5)*vec3(.12,.12,.12); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; float c=abs(L.y); return WARMER*(.16+1.25*smoothstep(.62,.86,c))/D; }
  if(gG>=3&&gG<=5){ float k=float(gG-4); x=vec3(-.02+k*.90,CH-.004,.235)+(vec3(rnd(),0.,rnd())-.5)*.035; d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; float c=dot(-L,normalize(vec3(0.,-1.,-.12))); return WARM*(2.0*smoothstep(.80,.985,c)+.10*smoothstep(.2,.8,c))/D; }
  if(gG==6||gG==7){ float a=gG==6?-RX:0.; x=vec3(a+RX*rnd(),CH+.20,.115); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; return WARM*.62*max(L.y,0.)*RX*.5/max(D,.0008); }
  if(gG>=8&&gG<=10){ float k=float(gG-8); x=vec3(1.60+(rnd()-.5)*.33,1.62+.66-.44*k-.016-.0*k,-.03+.01*rnd()); if(k>.5) x.y-=.012; d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; return WARMER*.085*max(L.y,0.)*1.2/max(D,.0008); }
  if(gG==11){ x=vec3(.14,CH-.004,1.75)+(vec3(rnd(),0.,rnd())-.5)*.05; d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; float c=L.y; return WARM*(3.4*smoothstep(.86,.985,c)+.25*smoothstep(.2,.8,c))/D; }
  if(gG==13){ x=vec3(1.70,.05,.17)+(vec3(rnd(),0.,rnd())-.5)*vec3(.03,0.,.03); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; float c=dot(-L,normalize(vec3(-.16,1.,-.05))); return WARMER*1.15*(smoothstep(.72,.97,c)+.10*smoothstep(.1,.7,c))/max(D,.004); }
  // midnight: the glow behind the numerals, and a wide wash from the ceiling
  if(uYear==1&&rnd()<.6){ if(p.z<.12){ float r=.34*rnd(),a=TAU*rnd(); vec2 c=p.xy+r*vec2(cos(a),sin(a)); x=vec3(c,.122); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; vec2 uv=vec2(c.x/2.9+.5,(c.y-1.39)/.9+.5); if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))||texture(uGlyph,uv).r>-.004) return vec3(0.); return WARMER*5.2*L.z/max(D,.0012)*TAU*.34*r/.6; }
    int i=int(rnd()*float(uPtsN)); vec2 q=texelFetch(uPts,ivec2(i%256,i/256),0).xy; x=vec3(q,.122); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; return WARMER*1.5*max(L.z,0.)/max(D,.0012)/.6; }
  x=vec3((rnd()-.5)*2.2,CH-.006,1.05); d=x-p; float D=dot(d,d); dist=sqrt(D); L=d/dist; float c=dot(-L,normalize(vec3(0.,-1.,-.62))); return WARM*1.5*smoothstep(.55,.95,c)/D/(uYear==1?.4:1.);
}
vec3 emit(float m, vec3 p){ int i=int(m+.5);
  if(i==16&&gG==2){ float k=(p.y-1.44)/.14; return vec3(1.,.63,.32)*(1.25-.45*k*k); }
  if(i==6&&gG==0){ float f=.62+.38*sin(p.z*46.+1.3*sin(p.z*7.)+1.2); vec3 sky=mix(vec3(.95,.52,.36),vec3(.34,.40,.72),smoothstep(.75,1.55,p.y)); sky=mix(sky,vec3(.13,.21,.50),smoothstep(1.4,2.5,p.y)); float bar=smoothstep(.018,.03,abs(mod(p.z,.95)-.47))*smoothstep(.018,.03,abs(p.y-1.95)); return sky*.62*f*(.35+.65*bar)*smoothstep(.12,.30,p.z)*(.12+.88*smoothstep(.18,.34,p.y)); }
  if(i==5&&gG>=3&&gG<=5&&abs(p.y-CH)<.01){ float k=float(gG-4); if(length(p.xz-vec2(-.02+k*.90,.235))<.034) return WARM*7.; }
  if(i==5&&gG==11&&abs(p.y-CH)<.01&&length(p.xz-vec2(.14,1.75))<.05) return WARM*7.;
  return vec3(0.); }
float D_(float a,float nh){ float a2=a*a; float d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
#ifdef HUNG
void main(){ o0=vec4(hung(vec2(-1.45,.70)+(gl_FragCoord.xy-.5)*.0025)); }
#else
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy)+uOff; sd=uint(px.x)*1973u+uint(px.y)*9277u+uint(uFrame)*26699u+uint(uGroup)*7919u+1u; qp=pcg(uint(px.x)*1973u+uint(px.y)*9277u+uint(uGroup)*7919u+77u); qp=pcg(qp+uint(px.y)); qd=99; rnd(); rnd(); gG=uGroup; float gain=1.;
#ifdef WALL
  // every light at once: each sample is of one of them, and counts for as much more as that one is seldom chosen. The choice, and the shutter's moment, are spread evenly over a pixel's samples
  uint h0=pcg(uint(px.x)*1973u+uint(px.y)*9277u+77u); float r0=float(h0>>8u)/16777216.; gTm=fract(fract(r0*4096.)+float(uFrame)*.7548776662);
  { vec2 at=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uRes; vec4 a=texture(uPr0,at),b=texture(uPr1,at),c=texture(uPr2,at),d=texture(uPr3,at); float pq[14]=float[14](a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w,c.x,c.y,c.z,c.w,d.x,d.y);
    float r=fract(r0+float(uFrame)*.5698402910)*.99999; gG=0; for(int i=0;i<14;i++){ r-=pq[i]; if(r<=0.){ gG=i; break; } } gain=uW[gG]/max(pq[gG],1e-4); }
#endif
  qd=0; vec2 j=vec2(rnd(),rnd()); qd=99;
#ifdef SOFA
  gTm=fract(rnd()*.37+float(px.x*7+px.y*3)*.7548776662+float(uFrame)*.6180339887);
#endif
  vec2 f=uView.xy+(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)-.5+j)/uRes*uView.zw;
  vec3 ro=vec3(0.,1.2,4.6), rd=normalize(vec3((f.x-540.)/1085.6,(517.-f.y)/1085.6,-1.));
  vec3 col=vec3(0.), th=vec3(1.); bool spec=true;
  vec4 prev=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0);
#ifdef GUIDE
  { float m, t=march(ro,rd,12.,m), ct=0.; vec3 cn=vec3(0.),cr=cn,cp=cn; bool ch=false;
#ifdef MESH
    ch=cloth(ro,rd,REACH(12.),false,ct,cn,cr,cp); if(ch){ t=ct; m=LINEN; }
#endif
    vec3 p=ro+rd*t; vec3 v=vec3(0.); if(t>0.){ vec3 n=ch?cn:nrm(p,.0008); if(uMode==1){ M s=mat(m,ch?cr:p,n); v=s.metal>.5?vec3(.6):s.a; } else v=uMode==2?n*.5+.5:vec3(t/6.,m/32.,ch?1.:0.); } o0=vec4(prev.rgb+v,prev.a+1.); return; }
#else
  vec3 so=vec3(0.),sl=vec3(0.),sc=vec3(0.); float sfar=0.; bool shad=false,done=false; int b=0;
  for(int k=min(0,uFrame);k<11;k++){
    float m; gShadow=shad; vec3 A=shad?so:ro, Dv=shad?sl:rd; float far=shad?sfar:12.; float t=march(A,Dv,far,m); gShadow=false;
    float ct=0.; vec3 cn=vec3(0.),cr=cn,cp=cn; bool ch=false;
#ifdef MESH
    if(!(shad&&t>=0.)) ch=cloth(A,Dv,shad?far:REACH(far),shad,ct,cn,cr,cp);
#endif
    if(shad){ shad=false; if(t<0.&&!ch) col+=sc; if(done) break; if(++b>4) break; continue; }
#ifdef MESH
    if(ch){ t=ct; m=LINEN; }
#endif
    vec3 p=ro+rd*t;
    if(t<0.||p.z>4.62){ if(gG==0) col+=th*DUSK*.085; break; }
    if(spec) col+=min(th*emit(m,p),vec3(8.));
    vec3 n=ch?cn:nrm(p,.0008); if(dot(n,rd)>0.) n=-n; M s=mat(m,ch?cr:p,n); vec3 V=-rd; vec3 po=ch?cp+n*LIFT:p+n*.0016;
    qd=2+8*b; vec3 L; float dl; vec3 E=light(po,L,dl); float nl=dot(n,L);
    float al=max(s.rough*s.rough,.03); vec3 F0=mix(vec3(s.spec),s.a,s.metal);
    if(nl>0.&&dot(E,E)>1e-9){ vec3 H=normalize(L+V); float nh=max(dot(n,H),0.),vh=max(dot(V,H),0.),nv=max(dot(n,V),.05); vec3 F=F0+(1.-F0)*pow(clamp(1.-vh,0.,1.),5.)*(s.metal>.5||s.spec>0.?1.:0.); float ab=b>0?max(al,.25):al; float vis=.25/(mix(nl,1.,ab*.5)*mix(nv,1.,ab*.5)); vec3 sp=F*D_(ab,nh)*vis*nl; vec3 df=s.a*(1.-s.metal)*(1./PI)*nl; vec3 c=th*(df+sp)*E*PI; if(b>0) c=min(c,vec3(1.5)); float mx=max(c.x,max(c.y,c.z)), lim=b>0?.8:9.; so=po; sl=L; sfar=dl-.004; sc=c*min(1.,lim/max(mx,1e-5)); shad=true; }
    float fr=s.metal>.5?1.:(s.spec>0.?s.spec+(1.-s.spec)*pow(clamp(1.-dot(n,V),0.,1.),5.)*(1.-s.rough):0.); float ps=s.metal>.5?1.:clamp(fr*1.4,0.,.6);
    qd=6+8*b; bool sp_=rnd()<ps; qd=8+8*b; if(sp_){ vec3 R=reflect(rd,n); float a=rnd()*TAU; float c=sqrt((1.-rnd())/(1.+(al*al-1.)*rnd())); c=mix(c,1.,.0); vec3 u=normalize(cross(abs(R.y)<.9?vec3(0,1,0):vec3(1,0,0),R)),w=cross(R,u); float sr=al*sqrt(rnd())*1.3; rd=normalize(R+(u*cos(a)+w*sin(a))*sr); if(dot(rd,n)<=0.) rd=reflect(rd,n); th*=(s.metal>.5?s.a:vec3(fr))/ps; spec=true; if(s.metal<.5||s.rough>.15) spec=s.rough<.35; }
    else { th*=s.a*(1.-s.metal)*(1.)/(1.-ps); rd=cosd(n); spec=false; }
    ro=po; float q=max(th.x,max(th.y,th.z)); if(b>1){ if(rnd()>q) done=true; th/=max(q,.05); }
    if(!shad){ if(done) break; if(++b>4) break; }
  }
  if(any(isnan(col))||any(isinf(col))) col=vec3(0.);
  o0=vec4(prev.rgb+min(col,vec3(20.))*gain,prev.a+1.);
#endif
}
#endif
