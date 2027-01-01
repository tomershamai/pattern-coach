// Sculpts the medieval chess pieces as distance fields and renders them. usage: s piece dark out.ppm size
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <algorithm>
using namespace std; typedef float F;
struct V{F x,y,z;V(F a=0,F b=0,F c=0):x(a),y(b),z(c){}};
V operator+(V a,V b){return{a.x+b.x,a.y+b.y,a.z+b.z};}V operator-(V a,V b){return{a.x-b.x,a.y-b.y,a.z-b.z};}V operator*(V a,F k){return{a.x*k,a.y*k,a.z*k};}V operator*(V a,V b){return{a.x*b.x,a.y*b.y,a.z*b.z};}
F dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}F len(V a){return sqrtf(dot(a,a));}V nrm(V a){return a*(1/max(len(a),1e-9f));}V cross(V a,V b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
F cl(F x,F a=0,F b=1){return x<a?a:x>b?b:x;}F mix(F a,F b,F t){return a+(b-a)*t;}F ss(F a,F b,F x){x=cl((x-a)/(b-a));return x*x*(3-2*x);}F l2(F a,F b){return sqrtf(a*a+b*b);}
F smin(F a,F b,F k){F h=max(k-fabsf(a-b),0.f)/k;return min(a,b)-h*h*k*.25f;}F smax(F a,F b,F k){return -smin(-a,-b,k);}
V rotz(V p,F a){F c=cosf(a),s=sinf(a);return{c*p.x+s*p.y,-s*p.x+c*p.y,p.z};}V roty(V p,F a){F c=cosf(a),s=sinf(a);return{c*p.x+s*p.z,p.y,-s*p.x+c*p.z};}V rotx(V p,F a){F c=cosf(a),s=sinf(a);return{p.x,c*p.y+s*p.z,-s*p.y+c*p.z};}
V mir(V p){p.x=fabsf(p.x);return p;}
const F PI=3.14159265f;
F sph(V p,V c,F r){return len(p-c)-r;}
F ell(V p,V c,V r){p=p-c;F k0=len({p.x/r.x,p.y/r.y,p.z/r.z}),k1=len({p.x/(r.x*r.x),p.y/(r.y*r.y),p.z/(r.z*r.z)});return k1<1e-6f?-min(r.x,min(r.y,r.z)):k0*(k0-1)/k1;}
F cap(V p,V a,V b,F r0,F r1=-1){if(r1<0)r1=r0;V pa=p-a,ba=b-a;F h=cl(dot(pa,ba)/dot(ba,ba));return len(pa-ba*h)-mix(r0,r1,h);}
F box(V p,V c,V b,F r=.02f){p=p-c;V q(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);return len({max(q.x,0.f),max(q.y,0.f),max(q.z,0.f)})+min(max(q.x,max(q.y,q.z)),0.f)-r;}
F cyl(V p,F y0,F y1,F r,F e=.02f){F dx=l2(p.x,p.z)-r+e,dy=fabsf(p.y-(y0+y1)/2)-(y1-y0)/2+e;return min(max(dx,dy),0.f)+l2(max(dx,0.f),max(dy,0.f))-e;}
F cone(V p,F y0,F y1,F r0,F r1,F e=.02f){F t=cl((p.y-y0)/(y1-y0)),r=mix(r0,r1,t),k=(y1-y0)/l2(y1-y0,r0-r1),dx=(l2(p.x,p.z)-r)*k+e,dy=fabsf(p.y-(y0+y1)/2)-(y1-y0)/2+e;return min(max(dx,dy),0.f)+l2(max(dx,0.f),max(dy,0.f))-e;}
F tor(V p,F y,F R,F r,F sx=1,F sz=1){p.x/=sx;p.z/=sz;return (l2(l2(p.x,p.z)-R,p.y-y)-r)*min(min(sx,sz),1.f);}
F rope(V p,F y,F R,F r,F n){F a=atan2f(p.z,p.x),q=l2(p.x,p.z)-R,h=p.y-y,f=atan2f(h,q);return l2(q,h)-r-.16f*r*sinf(a*n+2*f);}
F beads(V p,F y,F R,F r,int n,F off=0){F a=atan2f(p.z,p.x)+off,s=2*PI/n;a-=s*roundf(a/s);F q=l2(p.x,p.z);return len({q*cosf(a)-R,p.y-y,q*sinf(a)})-r;}
F hs(int a,int b,int c){unsigned h=a*374761393u+b*668265263u+c*2147483647u;h=(h^(h>>13))*1274126177u;return ((h^(h>>16))&0xffff)/65535.f;}
F noise(V p){int i=floorf(p.x),j=floorf(p.y),k=floorf(p.z);F x=p.x-i,y=p.y-j,z=p.z-k;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);auto H=[&](int a,int b,int c){return hs(i+a,j+b,k+c);};return mix(mix(mix(H(0,0,0),H(1,0,0),x),mix(H(0,1,0),H(1,1,0),x),y),mix(mix(H(0,0,1),H(1,0,1),x),mix(H(0,1,1),H(1,1,1),x),y),z);}
struct R{F d;int m;};void U(R&r,F d,int m=0){if(d<r.d){r.d=d;r.m=m;}}
// materials: 0 wood/stone, 1 metal trim, 2 skin, 3 fur, 4 hollow
enum{W,G,S_,FUR,HOL};
void base(R&r,V p,F k=1){
  U(r,cyl(p,0,.17f,1.04f*k,.05f));U(r,cyl(p,.15f,.34f,.9f*k,.03f));U(r,rope(p,.235f,.93f*k,.068f,26));U(r,cyl(p,.32f,.44f,.84f*k,.04f));U(r,beads(p,.345f,.845f*k,.036f,40),G);
}
F wave(F a,F n,F s){return sinf(a*n+s)*.6f+sinf(a*n*1.9f+s*2.3f)*.4f;}
void face(R&r,V p,V c,F k,bool man){ // a small carved head, looking at +z
  V q=(p-c)*(1/k);V m=mir(q);F d=ell(q,{0,0,0},{.235f,.3f,.25f});d=smin(d,ell(q,{0,-.17f,.06f},{man?.17f:.13f,.14f,.17f}),.08f);
  d=smax(d,-ell(m,{.1f,.035f,.265f},{.072f,.05f,.075f}),.04f);              // sockets
  d=smin(d,cap(m,{.03f,.095f,.235f},{.155f,.105f,.19f},.028f,.02f),.03f);      // brow
  d=smin(d,cap(q,{0,.06f,.25f},{0,-.07f,.305f},.022f,.038f),.03f);             // nose
  d=min(d,ell(m,{.1f,.03f,.2f},{.05f,.03f,.045f}));
  d=smin(d,cap(m,{0,-.145f,.24f},{.055f,-.14f,.225f},.02f),.015f);             // lips
  d=smax(d,-cap(m,{0,-.147f,.265f},{.07f,-.14f,.24f},.006f),.006f);U(r,d*k,S_);
}
void hand(R&r,V p,V c,F s=1){F d=ell(p,c,V(.085f,.09f,.085f)*s);for(int i=0;i<4;i++)d=smin(d,cap(p,c+V(-.06f,.055f-.037f*i,.05f)*s,c+V(.05f,.055f-.037f*i,.075f)*s,.022f*s),.012f);U(r,d,S_);}
F quilt(V p,F n,F a){return a*fabsf(sinf(p.x*n+p.y*n)*sinf(p.x*n-p.y*n));}

void king(R&r0,V p0){ base(r0,p0);R r{9,0};const F Kw=1.3f;V p=p0;{F y=p0.y;p.y=y<.44f?y:y<1.2f?.44f+(y-.44f)*Kw:y+.76f*(Kw-1);}F a=atan2f(p.x,p.z);V m=mir(p);
  // cloak: a deep shell behind, falling in heavy folds
  {V q=p-V(0,0,-.08f);F t=cl((p.y-.42f)/1.75f),R0=mix(.86f,.5f,powf(t,.8f)),f=.05f*(1-t*.75f)*wave(atan2f(q.x,q.z),11,0);F d=(l2(q.x,q.z*1.18f)-R0-f)*.72f;d=smax(d,-(l2(q.x,q.z*1.18f)-R0-f+.085f)*.72f,.02f);F open=q.z-(.1f-.25f*(1-t))-.28f*ss(.25f,.75f,fabsf(q.x));d=smax(d,open,.05f);d=smax(d,.43f-p.y,.02f);d=smax(d,p.y-2.2f,.1f);U(r,d);
   F e=fabsf(open)-.026f;F tr=max((fabsf(l2(q.x,q.z*1.18f)-R0-f+.035f)-.07f)*.72f,e);tr=max(tr,max(.44f-p.y,p.y-2.1f));U(r,tr*.8f,G);}
  // long surcoat with folds, open front panel
  {F t=cl((p.y-.42f)/1.15f),R0=mix(.58f,.36f,t),f=.035f*(1-t)*wave(a,13,1);F d=(l2(p.x,p.z*1.1f)-R0-f)*.75f;d=max(d,max(.42f-p.y,p.y-1.6f));U(r,d);
   F z=.56f-.2f*t;F pan=box(p-V(0,0,z-.02f),{0,1.0f,0},{.17f-.03f*t,.56f,.045f},.02f);U(r,pan);U(r,box(m-V(.155f-.03f*t,0,z+.02f),{0,1.0f,0},{.022f,.555f,.028f},.01f),G);
   for(int i=0;i<4;i++){F y=.62f+.24f*i;V q=rotz(p-V(0,y,z+.02f+.012f*i*0),PI/4);U(r,box(q,{0,0,0},{.05f,.05f,.03f},.01f),i%2?W:G);}}
  // breastplate: plates, rivets, belt
  {F d=ell(p,{0,1.86f,.02f},{.45f,.44f,.35f});d=smin(d,ell(m,{.16f,1.93f,.2f},{.2f,.19f,.14f}),.08f);d=smax(d,-(fabsf(p.x)-.008f+max(0.f,.2f-p.z)*3),.02f);U(r,d);
   for(int i=0;i<3;i++)U(r,tor(p,1.42f+.1f*i,.37f+.012f*i,.05f,1.05f,.92f));U(r,tor(p,1.38f,.385f,.055f,1.05f,.95f),G);U(r,box(p,{0,1.38f,.4f},{.09f,.085f,.04f},.015f),G);U(r,box(p,{0,1.38f,.44f},{.045f,.04f,.03f},.01f));
   V q=p-V(0,1.93f,.36f);U(r,max(fabsf(q.z)-.045f,min(box({q.x,q.y,0},{0,0,0},{.025f,.11f,.2f},.005f),box({q.x,q.y,0},{0,.03f,0},{.08f,.024f,.2f},.005f))),G);}
  // layered shoulder plates
  for(int i=0;i<4;i++){F d=ell(m,{.47f+.055f*i,2.1f-.085f*i,0},{.2f-.008f*i,.13f,.235f-.01f*i});d=max(d,-(m.y-(2.07f-.085f*i)+(m.x-.5f)*.35f));U(r,d);U(r,max(fabsf(d)-.014f,fabsf(m.y-(2.085f-.085f*i)+(m.x-.5f)*.35f)-.02f),G);}
  // arms: the left hand keeps the orb, the right one the sceptre
  U(r,cap(p,{.57f,1.95f,0},{.68f,1.58f,.16f},.125f,.11f));U(r,ell(p,{.69f,1.56f,.14f},{.135f,.12f,.14f}));U(r,cap(p,{.68f,1.56f,.18f},{.4f,1.62f,.47f},.1f,.085f));U(r,tor(rotz(p-V(.46f,1.605f,.42f),1.2f),0,.095f,.028f),G);hand(r,p,{.3f,1.6f,.55f});
  U(r,sph(p,{.27f,1.78f,.56f},.145f),G);{V q=p-V(.27f,1.78f,.56f);U(r,l2(len(q)-.148f,q.y)-.022f);U(r,max(l2(len(q)-.148f,q.x)-.022f,-q.y));U(r,min(box(q,{0,.21f,0},{.02f,.075f,.02f},.005f),box(q,{0,.22f,0},{.055f,.02f,.02f},.005f)),G);}
  U(r,cap(p,{-.57f,1.95f,0},{-.72f,1.6f,.12f},.125f,.11f));U(r,ell(p,{-.73f,1.58f,.1f},{.135f,.12f,.14f}));U(r,cap(p,{-.72f,1.57f,.14f},{-.7f,1.52f,.42f},.1f,.085f));hand(r,p,{-.7f,1.53f,.5f});
  {V q=p-V(-.7f,0,.52f);U(r,cyl(q,.44f,2.35f,.034f),G);for(int i=0;i<3;i++)U(r,tor(q,.9f+.6f*i,.036f,.022f),W);U(r,sph(q,{0,2.38f,0},.07f),W);F an=atan2f(q.z,q.x);F d=cone(q,2.4f,2.58f,.05f,.13f);U(r,d,G);U(r,beads(q,2.62f,.11f,.042f,6),G);U(r,ell(q,{0,2.68f,0},{.08f,.13f,.08f}),W);}
  // fur collar
  {F n=noise(p*17)*.06f+noise(p*36)*.025f;F d=(l2((l2(p.x/1.25f,p.z/1.0f)-.3f),(p.y-2.16f+.32f*max(p.z,0.f))*.9f)-.125f-n+.03f)*.62f;U(r,d,FUR);}
  V h(0,2.5f,.1f);face(r,p,h,.86f,true);
  // beard in strands, moustache, hair
  {V q=p-h;F st=.016f*sinf(q.x*62+sinf(q.y*17)*1.6f);F d=ell(q,{0,-.3f,.15f},{.185f,.33f,.13f});d=smin(d,cap(mir(q),{.17f,0,.05f},{.14f,-.22f,.12f},.06f,.08f),.07f);d=smax(d,-ell(q,{0,-.125f,.27f},{.06f,.022f,.07f}),.02f);U(r,(d-st)*.7f,W);U(r,(cap(mir(q),{.01f,-.085f,.255f},{.15f,-.16f,.2f},.04f,.018f)-.006f*sinf(q.y*120))*.8f);U(r,sph(q,{0,-.62f,.17f},.045f),G);
   F hh=ell(q,{0,-.02f,-.06f},{.275f,.32f,.25f});U(r,(max(hh,q.z-.05f)-.014f*sinf(q.x*55+q.y*8))*.7f);}
  // closed crown
  {R&rr=r;R r{9,0};const F C=1.3f;V q=(p-V(0,2.68f,.05f))*(1/C);F an=atan2f(q.z,q.x),R0=l2(q.x,q.z);U(r,cyl(q,-.02f,.1f,.285f,.015f),G);U(r,tor(q,-.01f,.285f,.025f),G);U(r,tor(q,.1f,.285f,.02f),G);U(r,beads(q,.045f,.29f,.034f,12,.0f),W);
   U(r,ell(q,{0,.1f,0},{.255f,.24f,.255f}),W);F s=2*PI/8,aa=an+s/2;aa-=s*roundf(aa/s);V c(R0*cosf(aa),q.y,R0*sinf(aa));U(r,cap(c,{.29f,.1f,0},{.335f,.24f,0},.045f,.025f),G);U(r,sph(c,{.34f,.275f,0},.045f),G);
   F arch=max(l2(l2(c.x,(c.y-.08f)*1.0f)-.285f,c.z)-.03f,-c.y+.08f);U(r,arch,G);U(r,sph(q,{0,.4f,0},.055f),W);U(r,min(box(q,{0,.53f,0},{.028f,.11f,.026f},.008f),box(q,{0,.55f,0},{.08f,.028f,.026f},.008f)),G);U(rr,r.d*C,r.m);}
  U(r0,r.d/Kw,r.m);}
void queen(R&r0,V p0){ base(r0,p0);R r{9,0};const F Kw=1.3f;V p=p0;{F y=p0.y;p.y=y<.44f?y:y<1.2f?.44f+(y-.44f)*Kw:y+.76f*(Kw-1);}V m=mir(p);F a=atan2f(p.x,p.z);
  // bell-shaped gown, gathered in folds, with an embroidered hem
  {F t=cl((p.y-.42f)/1.25f),R0=.245f+.5f*powf(1-t,1.55f),f=.05f*powf(1-t,.7f)*wave(a,12,.5f);F d=(l2(p.x,p.z)-R0-f)*.62f;d=max(d,max(.42f-p.y,p.y-1.7f));U(r,d);F hem=max(d-.012f,fabsf(p.y-.53f)-.05f);U(r,hem,G);U(r,max(d-.014f,fabsf(p.y-.645f)-.012f),G);
   F z=sqrtf(max(0.f,R0*R0-p.x*p.x));F w=.07f+.17f*(1-t);F pan=max(d-.022f,fabsf(p.x)-w);if(p.z>0){pan=max(pan,p.y-1.55f);U(r,(pan-quilt({p.x,p.y*.9f,0},19,.02f)+.01f)*.8f);U(r,max(d-.034f,fabsf(fabsf(p.x)-w)-.02f)+(p.y>1.55f?p.y-1.55f:0),G);}}
  // veil, falling from the crown to the ground behind her
  {V q=p-V(0,0,-.1f);F t=cl((p.y-.42f)/2.2f),R0=mix(.66f,.34f,t)+.1f*sinf(t*PI)*-.6f,f=.03f*wave(atan2f(q.x,q.z),16,2);F d=(l2(q.x,q.z)-R0-f)*.65f;d=smax(d,-(l2(q.x,q.z)-R0-f+.05f)*.65f,.01f);d=smax(d,q.z+.02f,.03f);d=max(d,max(.43f-p.y,p.y-2.62f));U(r,d);}
  // bodice, laced
  {F d=ell(p,{0,1.82f,.0f},{.3f,.34f,.235f});d=smin(d,ell(m,{.115f,1.9f,.13f},{.13f,.12f,.12f}),.09f);d=smin(d,cap(m,{0,2.12f,0},{.3f,2.06f,-.01f},.1f,.09f),.08f);U(r,d);
   for(int i=0;i<4;i++){F y=1.56f+.07f*i;U(r,cap(m,{0,y,.235f+.008f*i},{.07f,y+.045f,.225f+.008f*i},.012f),G);}U(r,tor(p,1.5f,.25f,.035f,1,.9f),G);V b(0,1.47f,.25f);U(r,cap(p,b,{.03f,1.1f,.42f},.022f),G);U(r,sph(p,{.03f,1.06f,.44f},.045f),G);
   U(r,(l2(l2(p.x,p.z-.02f)-.19f,p.y-2.1f+.55f*max(p.z,0.f))-.022f)*.8f,G);U(r,sph(p,{0,1.985f,.235f},.04f),G);}
  // shoulders puffed, sleeves open and hanging
  {F d=ell(m,{.36f,2.03f,0},{.15f,.145f,.15f})-.016f*sinf(atan2f(m.z,m.x-.36f)*9);U(r,d*.8f);U(r,tor(rotz(m-V(.42f,1.92f,.01f),.35f),0,.105f,.024f),G);}
  U(r,cap(p,{.4f,1.95f,0},{.53f,1.6f,.08f},.085f,.075f));U(r,cap(p,{.53f,1.6f,.1f},{.2f,1.72f,.42f},.07f,.05f));U(r,cap(p,{-.4f,1.95f,0},{-.56f,1.58f,.1f},.085f,.075f));U(r,cap(p,{-.56f,1.58f,.1f},{-.63f,1.3f,.36f},.07f,.05f));
  auto sl=[&](V c,F tilt){V q=rotz(p-c,tilt);F t=cl(-q.y/.62f);F d=(l2(q.x*1.35f,q.z)-mix(.07f,.17f,t)-.014f*sinf(atan2f(q.x,q.z)*8))*.65f;d=max(d,max(q.y,-q.y-.62f));U(r,d);U(r,max(d-.012f,fabsf(q.y+.585f)-.03f),G);};sl({.5f,1.62f,.16f},.12f);sl({-.59f,1.5f,.17f},-.06f);
  hand(r,p,{.14f,1.74f,.46f},.82f);hand(r,p,{-.63f,1.28f,.43f},.82f);
  // a rose in her hand
  {V c(.1f,1.97f,.47f);U(r,cap(p,{.15f,1.62f,.48f},{.1f,1.92f,.47f},.016f),G);for(int i=0;i<5;i++){F w=i*2*PI/5;U(r,ell(p,c+V(cosf(w)*.06f,sinf(w)*.055f,.01f),{.052f,.05f,.04f}),W);}U(r,sph(p,c+V(0,0,.045f),.04f),G);}
  U(r,cap(p,{0,2.05f,0},{0,2.3f,.04f},.085f));V h(0,2.46f,.09f);face(r,p,h,.8f,false);
  // hair parted, two braids
  {V q=mir(p-h);F d=ell(q,{.05f,.03f,-.04f},{.225f,.275f,.23f});d=max(d,-ell(q,{0,-.07f,.26f},{.155f,.235f,.2f}));U(r,(d-.012f*sinf(q.x*60+q.y*30))*.7f);
   V c0(.2f,2.36f,.15f),c1(.235f,2.05f,.2f),c2(.2f,1.45f,.27f);for(int i=0;i<11;i++){F t=i/10.f;V c=t<.35f?c0+(c1-c0)*(t/.35f):c1+(c2-c1)*((t-.35f)/.65f);V q2=rotz(m-c,(i%2?.6f:-.6f));U(r,ell(q2,{0,0,0},{.072f,.05f,.055f}));}U(r,sph(m,c2+V(0,-.04f,0),.045f),G);}
  // open crown, tall and light
  {R&rr=r;R r{9,0};const F C=1.28f;V q=(p-V(0,2.62f,.04f))*(1/C);F an=atan2f(q.z,q.x),R0=l2(q.x,q.z);U(r,cyl(q,-.02f,.07f,.255f,.015f),G);U(r,tor(q,-.01f,.255f,.022f),G);U(r,tor(q,.07f,.257f,.018f),G);U(r,beads(q,.03f,.262f,.028f,14),W);
   F s=2*PI/8,aa=an-PI/2;int id=roundf(aa/s);aa-=s*id;V c(R0*cosf(aa),q.y,R0*sinf(aa));bool big=!(id&1);F H=big?.46f:.3f;F w=.085f*(1-cl((c.y-.06f)/H));F d=max(max(fabsf(c.z)-w-.012f,fabsf(c.x-.262f-.16f*cl(c.y/H)*.9f)-.022f),max(-c.y+.04f,c.y-H));U(r,d*.75f,G);U(r,sph(c,{.262f+.15f,H+.025f,0},big?.052f:.04f),big?G:W);if(big)U(r,sph(c,{.305f,.15f,0},.032f),W);U(rr,r.d*C,r.m);}
  U(r0,r.d/Kw,r.m);}
void bishop(R&r,V p){ base(r,p,.95f);F a=atan2f(p.x,p.z),q=l2(p.x,p.z);
  auto fold=[&](F n,F off=0){F s=2*PI/n,aa=a+off;aa-=s*roundf(aa/s);return V(q*sinf(aa),p.y,q*cosf(aa));};      // one of n equal sides, facing +z
  // foot: two rows of carved leaves
  U(r,cone(p,.42f,.9f,.68f,.33f,.03f));
  for(int k=0;k<2;k++){V c=fold(9,k?0:PI/9);F H=k?.5f:.34f,y=(c.y-.45f)/H,t=cl(y);F w=.235f*powf(max(0.f,cosf(t*PI/2)),.55f)*(1-.15f*t)-.015f;F surf=.345f+.33f*powf(1-cl((c.y-.42f)/.52f),1.35f)+.03f+.1f*powf(t,4);F thick=.035f*(1-t*.3f);
   F d=max(fabsf(c.x)-w,max(fabsf(c.z-surf+.25f*c.x*c.x/.2f)-thick,max(-y,y-1)*H));d=smax(d,d,.01f);F vein=fabsf(sinf((c.y*1.f-fabsf(c.x)*1.1f)*34));U(r,(d+.007f*(1-vein))*.55f);U(r,max(fabsf(fabsf(c.x)-w)-.014f,max(fabsf(c.z-surf+.25f*c.x*c.x/.2f-.02f)-thick*.8f,max(-y,y-.985f)*H))*.55f,G);U(r,max(fabsf(c.x)-.012f,max(fabsf(c.z-surf-.03f)-.018f,max(-y,y-.85f)*H))*.6f,G);}
  U(r,tor(p,.47f,.72f,.045f),G);
  // stem with twisted flutes and a gold vine winding up
  {F t=cl((p.y-.85f)/.85f);F R0=.27f+.1f*powf(2*t-1,2)*(t>.5f?1.1f:.6f);F d=q-R0-.028f*fabsf(sinf(a*5+p.y*5));d=max(d*.7f,max(.8f-p.y,p.y-1.74f));U(r,d);
   for(int k=0;k<2;k++){F w=a-p.y*4.6f+k*PI;w-=2*PI*roundf(w/(2*PI));F u=w*(R0+.03f)/sqrtf(1+powf(4.6f*R0,2));U(r,max((l2(q-R0-.028f,u)-.028f)*.7f,max(.8f-p.y,p.y-1.66f)),G);
    F s0=.145f,yy=p.y-s0*roundf(p.y/s0-.0f),yc=p.y-yy;F th=yc*4.6f-k*PI+.34f;V c(sinf(th)*(R0+.04f),yc+.03f,cosf(th)*(R0+.04f));if(yc>.9f&&yc<1.6f){U(r,ell(p,c,{.06f,.045f,.06f})*.9f,W);}}}
  // collar: rings, rope, hanging arches with small drops
  U(r,cyl(p,1.68f,1.75f,.43f,.025f));U(r,rope(p,1.8f,.49f,.06f,22),G);U(r,cyl(p,1.83f,1.92f,.6f,.035f));U(r,beads(p,1.875f,.605f,.034f,24),G);U(r,cyl(p,1.91f,1.98f,.47f,.025f));
  {V c=fold(12);F ar=l2(c.x,(c.y-1.84f)*1.1f);U(r,max(fabsf(ar-.115f)-.018f,max(fabsf(c.z-.55f)-.022f,c.y-1.84f))*.9f);U(r,sph(c,{0,1.695f,.55f},.026f),G);}
  // the head: a pointed drop with ribs, pointed-arch panels and the diagonal cut
  {F y=p.y-1.95f,H=1.16f,t=cl(y/H);F R0=.5f*powf(max(0.f,sinf(PI*powf(cl(.2f+t*.8f),1.18f))),.78f)*(1-.1f*t);if(t>.97f)R0=max(R0,.03f);
   V c=fold(8);F f=sinf(PI*cl((t-.06f)/.8f));F panel=max(fabsf(c.x)-.135f*powf(max(f,0.f),.7f),max(.12f-t,t-.74f)*.9f);F d=q-R0;d=smax(d,-max(panel,-(d+.035f)),.012f);
   V s8=fold(8,PI/8);d=min(d,max(l2(s8.x,s8.z-R0*.995f)-.026f,max(.03f-t,t-.97f)));
   V n0=nrm({-.5f,.86f,0});F cut=dot(p-V(.16f,2.66f,0),n0);V cd(n0.y,-n0.x,0);F al=dot(p-V(.16f,2.66f,0),cd);F slit=max(fabsf(cut)-.06f,-al-.3f);d=max(d,max(-y,y-H));d=smax(d*.62f,-slit,.012f);U(r,d);
   U(r,max(max(fabsf(slit-.022f)-.02f,(fabsf(q-R0-.004f)-.022f)*.62f),max(.02f-t,t-.97f)),G);U(r,max(max(slit-.01f,(q-R0+.13f)*.62f),max(-y,y-H)),HOL);
   F inner=max(panel+.03f,fabsf(q-R0+.03f)-.012f);V k=c-V(0,1.95f+.38f*H,R0-.025f);F an=atan2f(k.y,k.x),rr=l2(k.x,k.y);F ros=max(rr-.085f*(.6f+.4f*fabsf(cosf(an*2))),fabsf(k.z)-.035f);U(r,max(ros*.6f,-slit+.03f),G);U(r,max(sph(k,{0,0,.03f},.028f),-slit+.03f));
   {V g=c-V(0,1.95f+.17f*H,R0-.005f);U(r,ell(g,{0,0,0},{.03f,.045f,.03f}));g=c-V(0,1.95f+.6f*H,R0-.02f);U(r,max(ell(g,{0,0,0},{.024f,.05f,.03f}),-slit+.03f));}
   U(r,tor(p,1.995f,.335f,.04f),G);}
  U(r,tor(p,3.07f,.075f,.03f),G);U(r,sph(p,{0,3.19f,0},.115f),G);U(r,tor(p,3.19f,.115f,.018f));U(r,cap(p,{0,3.28f,0},{0,3.34f,0},.03f,.014f),G);
}
void rook(R&r,V p){ base(r,p);V m(fabsf(p.x),p.y,fabsf(p.z));V g=p;
  F t=cl((p.y-.42f)/1.7f);F hw=mix(.6f,.5f,t);
  auto brick=[&](F u,F y,F bw,F bh){F row=floorf(y/bh);F uu=u/bw+(fmodf(fabsf(row),2)>.5f?.5f:0);F fu=fabsf(uu-roundf(uu))*bw,fy=fabsf(y/bh-roundf(y/bh))*bh;F e=min(fu,fy);F h=hs(floorf(uu+.5f)*3+7,row,5);return -.03f*(1-ss(.006f,.028f,e))+.02f*h;};
  {F d=max(m.x,m.z)-hw;F u=m.x>m.z?p.z:p.x;d=max(d-brick(u,p.y,.27f,.15f),max(.42f-p.y,p.y-2.15f));
   // gate
   F gate=max(l2(p.x,max(p.y-.86f,0.f)*.8f)-.235f,.42f-p.y);if(p.z>0)d=smax(d,-max(gate,hw-.16f-p.z),.01f);U(r,d*.7f);
   if(p.z>0){U(r,max(fabsf(gate-.035f)-.045f,fabsf(p.z-hw-.01f)-.06f)-.012f*fabsf(sinf(atan2f(p.y-.86f,p.x)*6)));U(r,max(gate,fabsf(p.z-hw+.15f)-.02f),HOL);F bx=fabsf(p.x/.095f-roundf(p.x/.095f))*.095f,by=fabsf(p.y/.12f-roundf(p.y/.12f))*.12f;U(r,max(gate,min(l2(bx,p.z-hw+.06f),l2(by,p.z-hw+.06f))-.017f),G);
   // banner over the gate
   {V q=p-V(0,1.55f,hw+.035f+.012f*sinf(p.x*22));F tail=max(fabsf(q.x)-.175f,max(q.y-.3f,-.3f-q.y+.9f*(.175f-fabsf(q.x))*-.0f));tail=max(tail,-(q.y+.33f-.95f*max(0.f,.12f-fabsf(q.x))));F d2=max(tail,fabsf(q.z)-.028f);U(r,d2*.8f);U(r,max(max(tail,-tail-.03f),fabsf(q.z)-.04f)*.8f,G);U(r,cap(p,{-.23f,1.87f,hw+.05f},{.23f,1.87f,hw+.05f},.027f),G);U(r,sph(m,{.25f,1.87f,hw+.05f},.045f),G);
    V c=q-V(0,.06f,.03f);F k=min(ell(c,{0,.04f,0},{.035f,.11f,.03f}),min(cap(mir(c),{.02f,-.02f,0},{.085f,.05f,0},.022f,.02f),cap(mir(c),{0,-.06f,0},{.05f,-.06f,0},.016f)));k=min(k,cap(mir(c),{.085f,.05f,0},{.1f,.01f,0},.018f));U(r,k,G);}}
  }
  // round corner towers
  {V c=m-V(hw,0,hw);F a=atan2f(c.z,c.x),q=l2(c.x,c.z);F d=q-.185f-brick(a*.185f,p.y+.07f,.19f,.15f)*.8f;d=max(d,max(.42f-p.y,p.y-2.2f));U(r,d*.7f);F sl=box({c.x,p.y,c.z-.18f},{0,1.35f,0},{.022f,.15f,.06f},.005f);r.d=max(r.d,-sl);U(r,tor(c,1.1f,.19f,.026f));U(r,tor(c,1.62f,.19f,.026f));}
  // corbels and the fighting platform
  {F s=.155f;V q=p;auto cb=[&](F u,F w){F uu=u-s*roundf(u/s);return max(box({uu,p.y,w},{0,2.12f,hw+.06f},{.045f,.1f,.1f},.02f),fabsf(u)-.72f);};F d=min(cb(p.x,m.z),cb(p.z,m.x));U(r,d);
   U(r,box(p,{0,2.26f,0},{.74f,.075f,.74f},.02f));U(r,(fabsf(max(m.x,m.z)-.745f)<.1f?1:1)*box(p,{0,2.36f,0},{.765f,.03f,.765f},.01f),G);F d3=max(max(m.x,m.z)-.74f-brick(m.x>m.z?p.z:p.x,p.y,.22f,.13f)*.6f,max(2.3f-p.y,p.y-2.74f));d3=max(d3,-box(p,{0,2.8f,0},{.58f,.42f,.58f},.01f));
   F per=.37f,ux=p.x-per*roundf(p.x/per),uz=p.z-per*roundf(p.z/per);F cut=min(max(fabsf(ux+ (0))-0.f,0.f),0.f);auto cr=[&](F u){F w=fabsf(u);return max(.13f-fabsf(w-.27f)*1.f,0.f);};F nx=min(fabsf(m.x-.275f)-.085f,9.f),nz=min(fabsf(m.z-.275f)-.085f,9.f);d3=max(d3,-max(nx,2.54f-p.y));d3=max(d3,-max(nz,2.54f-p.y));U(r,d3*.75f);
   F capm=max(max(m.x,m.z)-.77f,fabsf(p.y-2.755f)-.03f);capm=max(capm,-box(p,{0,2.8f,0},{.56f,.42f,.56f},.01f));capm=max(capm,-nx+.0f*0-.02f);capm=max(capm,-nz-.02f);U(r,capm);}
  U(r,box(p,{0,2.42f,0},{.6f,.03f,.6f}));
}
void knight(R&r,V p){ base(r,p);p=roty(p,-.38f);F az=fabsf(p.z);V m(p.x,p.y,az);
  // neck as a curve; u runs from the chest to the poll
  V A(.2f,.5f,0),B(.52f,1.45f,0),C(-.02f,2.33f,0);F bd=9,bt=0;V bc;for(int i=0;i<=40;i++){F t=i/40.f;V c=A*((1-t)*(1-t))+B*(2*t*(1-t))+C*(t*t);F d=len({p.x-c.x,p.y-c.y,0});if(d<bd){bd=d;bt=t;bc=c;}}
  {auto at=[&](F t){return A*((1-t)*(1-t))+B*(2*t*(1-t))+C*(t*t);};F lo=max(0.f,bt-.025f),hi=min(1.f,bt+.025f);for(int i=0;i<16;i++){F a=lo+(hi-lo)/3,b=hi-(hi-lo)/3;V ca=at(a),cb=at(b);if(l2(p.x-ca.x,p.y-ca.y)<l2(p.x-cb.x,p.y-cb.y))hi=b;else lo=a;}bt=(lo+hi)/2;bc=at(bt);}
  F rn=mix(.64f,.27f,powf(bt,.75f));V tg=nrm((B-A)*(2*(1-bt))+(C-B)*(2*bt));F sd=(p.x-bc.x)*tg.y-(p.y-bc.y)*tg.x;   // >0 at the back of the neck
  F neck=(l2(sd/rn,p.z/(rn*.62f))-1)*rn*.62f;neck=max(neck,.42f-p.y);{V te=nrm(C-B);neck=smax(neck,dot(p-C,te)-.1f,.08f);}
  // overlapping plates along the back of the neck, a cloth below
  {F n=9,x=bt*n,f=x-floorf(x);F on=ss(-.08f,.02f,sd-(.02f-.18f*bt));F pl=neck-on*(.065f*(1-f)+.012f);F d=smin(pl,neck,.01f);U(r,d*.62f);F ed=max(fabsf(neck-.07f*on)-.02f,(f>.9f?0:min(f,1-f))*.16f-.01f);ed=max(ed,-(sd-(.03f-.18f*bt)));if(bt>.03f&&bt<.98f)U(r,max(ed,dot(p-C,nrm(C-B))-.02f)*.6f,G);
   F s=1/9.f,k=(floorf(bt/s)+.45f)*s;if(k<.95f){V c=A*((1-k)*(1-k))+B*(2*k*(1-k))+C*(k*k);V tt=nrm((B-A)*(2*(1-k))+(C-B)*(2*k));F rr=mix(.64f,.27f,powf(k,.75f));F u=.12f;V q=c+V(tt.y,-tt.x,0)*(u*rr*1.f);q.z=rr*.62f*sqrtf(1-u*u)+.055f;U(r,sph(m,q,.034f),G);}}
  // plaited mane on the crest
  for(int i=0;i<15;i++){F t=.06f+i*.066f;V c=A*((1-t)*(1-t))+B*(2*t*(1-t))+C*(t*t);V tt=nrm((B-A)*(2*(1-t))+(C-B)*(2*t));F rr=mix(.64f,.27f,powf(t,.75f));V q=c+V(tt.y,-tt.x,0)*(rr+.05f);U(r,ell(p,q+V(0,0,i%2?.035f:-.035f),{.095f,.085f,.085f})-.008f*sinf((p.x+p.y)*70));}
  // tournament cloth: scalloped, with diamonds
  {F d=neck-.075f-.025f*wave(atan2f(p.x-.2f,p.z),9,1)*(1-cl((p.y-.4f)/.7f));F edge=1.06f+.3f*(p.x+.35f)*-.5f+.055f*fabsf(sinf(atan2f(p.z,p.x-.2f)*6));F top=p.y-edge;d=max(d,top);U(r,d*.65f);U(r,max(d-.014f,fabsf(top+.035f)-.032f)*.65f,G);
   for(int i=0;i<5;i++){F an=-1.15f+i*.62f;V dir(-cosf(an)*1.f,0,sinf(an));V c=V(.2f,.74f,0);V q=p-c;F al=dot(q,dir);V sidev(-dir.z,0,dir.x);F u=dot(q,sidev);V k2=rotz(V(u,q.y,0),PI/4);if(al>0){F dd=max(max(fabsf(k2.x),fabsf(k2.y))-.085f,max(d-.03f,-.3f-d));U(r,dd*.65f,G);dd=max(max(fabsf(k2.x),fabsf(k2.y))-.045f,max(d-.045f,-.3f-d));U(r,dd*.65f,W);}}}
  // head
  {V P0(-.06f,2.27f,0),P1(-.78f,1.66f,0);F d=cap(m,P0,{-.38f,1.98f,0},.27f,.215f);d=smin(d,cap(m,{-.38f,1.97f,0},{-.74f,1.7f,0},.19f,.135f),.1f);d=smin(d,ell(m,{-.1f,1.98f,.1f},{.24f,.24f,.13f}),.12f);d=smin(d,ell(m,{-.79f,1.66f,.05f},{.13f,.12f,.11f}),.07f);d=smin(d,cap(p,{-.3f,1.78f,0},{-.68f,1.55f,0},.1f,.075f),.08f);
   d=smax(d,-ell(m,{-.855f,1.705f,.1f},{.035f,.03f,.05f}),.03f);d=smax(d,-cap(m,{-.93f,1.585f,.1f},{-.66f,1.63f,.16f},.014f),.02f);d=smin(d,cap(m,{-.16f,1.83f,.17f},{-.5f,1.68f,.14f},.03f),.06f);U(r,d*.9f);
   // face armour
   V ax=nrm(P1-P0),up(-ax.y,ax.x,0);if(up.y<0)up=up*-1;F l=dot(p-P0,ax),h=dot(p-P0,up);F tt=cl(l/.9f);F w=mix(.3f,.15f,tt);F sh=(l2(h/1.f,p.z)-w-.035f);F msk=max(max(-l-.02f,l-.74f),-(h+.02f+.05f*sinf(l*9)));F plt=max(fabsf(sh)-.022f,msk);V e=m-V(-.27f,2.1f,.235f);F eh=len({e.x,e.y,e.z*.4f})-.085f;plt=smax(plt,-eh,.01f);U(r,plt*.7f);
   U(r,max(fabsf(sh)-.034f,fabsf(msk+.02f)-.018f)*.7f,G);F rg=max(fabsf(p.z)-.02f-.0f,max(fabsf(h-w-.05f)-.04f,msk));U(r,rg*.8f,G);U(r,tor(rotx(m-V(-.27f,2.1f,.25f),PI/2),0,.09f,.022f),G);
   for(int i=0;i<4;i++){F ll=.12f+.17f*i;V c=P0+ax*ll+up*(.05f);c.z=mix(.3f,.15f,ll/.9f)+.05f;U(r,sph(m,c,.024f),G);}
   U(r,ell(m,{-.27f,2.1f,.2f},{.062f,.05f,.05f}),HOL);
   V rc=P0+ax*.2f+up*.36f;V q=p-rc;U(r,tor(V(dot(q,ax),dot(q,up),q.z),0,.07f,.03f),G);U(r,cap(p,rc,rc+up*.14f+ax*-.03f,.05f,.012f),G);}
  // ears, bridle, feathers
  {F d=cap(m,{-.0f,2.43f,.12f},{.03f,2.74f,.16f},.085f,.018f);d=smax(d,-cap(m,{-.07f,2.47f,.17f},{-.01f,2.68f,.2f},.045f,.01f),.02f);U(r,d);
   U(r,l2(l2(p.x+.56f,0)*0+fabsf(dot(p-V(-.56f,1.83f,0),nrm(V(-.72f,-.61f,0)))),0)>.05f?9:max(l2(dot(p-V(-.56f,1.83f,0),nrm(V(-.61f,.72f,0))),p.z)-.215f,fabsf(dot(p-V(-.56f,1.83f,0),nrm(V(-.72f,-.61f,0))))-.035f),G);
   U(r,cap(m,{-.6f,1.74f,.2f},{-.18f,1.72f,.26f},.028f),G);U(r,cap(m,{-.18f,1.72f,.26f},{.1f,1.3f,.4f},.028f),G);U(r,tor(rotx(m-V(-.62f,1.72f,.18f),PI/2),0,.06f,.02f),G);
   for(int i=0;i<3;i++){F H=.66f-.03f*i;V c(.1f,2.46f,(i-1)*.03f);V q=rotz(p-c,-(.5f+.42f*i));F t=cl(q.y/H);F bend=.2f*t*t;V u(q.x-bend,q.y,q.z*1.25f);F w=.155f*powf(sinf(cl(t*.9f+.06f)*PI),.55f);F d2=(l2(u.x,u.z)-w-.013f*sinf(q.y*42-fabsf(u.x)*46))*.55f;d2=smax(d2,max(-q.y,q.y-H),.05f);U(r,d2);U(r,max(l2(u.x,u.z*.5f)-.022f,max(-q.y,q.y-H*.86f))*.6f+9*(p.z<0),G);}U(r,sph(p,{.09f,2.5f,0},.08f),G);}
}
// almond eyes, a guard for the nose and a slit down to the chin
void helm(R&r,V p,V at){V q=p-at;F ax=fabsf(q.x),y=q.y,H=.86f,an=atan2f(q.x,q.z);
  F R0=mix(.335f,.405f,ss(0.f,.46f,y))+.05f*ss(.1f,-.14f,y)*ss(.2f,-.5f,q.z);
  F body=y<.46f?l2(q.x,q.z*.93f)-R0:ell(q,{0,.46f,0},{.405f,.42f,.436f});
  body=min(body,1e3f);F low=-.17f*ss(-.1f,.34f,q.z)+.02f*ss(.0f,-.3f,q.z);F chin=low-y;
  F front=q.z>0?0.f:9.f;
  V e=rotz(V(ax-.168f,y-.425f,0),.16f);F eye=l2(e.x,fabsf(e.y)+.115f)-.19f;      // two arcs meeting in a point
  F side=max(ax-.108f,fabsf(y-.35f)-.1f),slit=max(ax-.062f-.022f*ss(.25f,-.1f,y),y-.34f);
  F open=smin(smin(eye,side,.05f),slit,.04f);F nose=max(ax-.034f-.016f*cl((.4f-y)/.14f),.265f-y);F hole=max(open,-nose)+front;
  F d=max(body,chin);d=smax(d,-max(hole,-(body+.075f)),.01f);U(r,d*.75f);
  U(r,max(max(body+.06f,chin+.03f),hole-.05f),HOL);
  auto rim=[&](F m,F h){U(r,max(fabsf(body-h*.5f)-h*.5f-.012f,m)*.7f,G);};
  rim(max(max(fabsf(open-.024f)-.019f,-y+low+.01f),front),.022f);                // edge of the opening
  U(r,max(max(fabsf(body-.02f)-.03f,max(nose,y-.56f)),front)*.7f);rim(max(max(ax-.011f,max(.3f-y,y-.74f)),front),.05f);
  rim(max(fabsf(chin+.032f)-.02f,front>0?-9.f:-9.f)+(ax<.07f&&q.z>0?.05f:0),.022f);
  {F by=.575f+.05f*sinf(cl(ax/.36f)*PI*1.25f);U(r,max(l2(body-.008f,(y-by)*.9f)-.03f,max(ax-.34f,.03f-ax)+front)*.7f);}   // brows
  U(r,max(max(fabsf(q.x)-.03f,fabsf(body-.012f)-.03f),max(.68f-y,-9.f))*.7f+(q.z>0?0:0));
  for(int a=0;a<4;a++){F w=.62f+a*.2f;V c(sinf(w)*.36f,.1f+.03f*a,cosf(w)*.385f);U(r,sph({ax,y,q.z},c,.02f),G);}}
void sword(R&r,V q,F L){ // grip at the origin, blade up
  U(r,cyl(q,-.13f,.1f,.034f)-.006f*sinf(q.y*130));U(r,sph(q,{0,-.17f,0},.06f),G);U(r,tor(rotx(q-V(0,-.17f,0),PI/2),0,.045f,.022f),W);
  U(r,min(cap(mir(q),{0,.12f,0},{.2f,.15f,0},.034f,.03f),sph(mir(q),{.215f,.155f,0},.044f)),G);
  F y=q.y-.14f,t=cl(y/L),w=.082f*(1-.3f*t)*(t>.86f?(1-t)/.14f:1);F b=max(fabsf(q.x)-w,max(fabsf(q.z)-.036f*(1-.75f*fabsf(q.x)/.09f),max(-y,y-L)));b=max(b,-max(fabsf(q.x)-.016f,max(.02f-fabsf(q.z),y-L*.72f)));U(r,b*.7f,S_);}
void shield(R&r,V p,V at,F yaw,F lean,F K){V c=rotx(roty(p-at,yaw),lean)*(1/K);R s{9,0};F R0=l2(c.x,c.y),an=atan2f(c.y,c.x),dome=.13f*(1-R0*R0/.2f),d=max(fabsf(c.z-dome*.6f)-.035f,R0-.43f),pl=.01f*(1-ss(.0f,.022f,fabsf(c.x/.13f-roundf(c.x/.13f))*.13f));U(s,(d+pl)*.8f);V f(c.x,c.z,c.y);U(s,tor(f,.0f,.42f,.042f),G);F g=2*PI/12,aa=an-g*roundf(an/g);U(s,sph({R0*cosf(aa),R0*sinf(aa),c.z},{.42f,0,.045f},.026f));
  U(s,max(min(fabsf(c.x),fabsf(c.y))-.035f,max(fabsf(c.z-dome*.6f-.03f)-.025f,R0-.4f))*.8f,G);U(s,sph(c,{0,0,.07f},.115f));U(s,tor(f,.085f,.125f,.026f),G);for(int i=0;i<4;i++){F w=PI/4+i*PI/2;V k=c-V(cosf(w)*.25f,sinf(w)*.25f,.085f);F a2=atan2f(k.y,k.x);U(s,max(l2(k.x,k.y)-.07f*(.6f+.4f*fabsf(cosf(a2*2))),fabsf(k.z)-.035f)*.6f,G);}U(r,s.d*K,s.m);}
void mail(R&r,V p,F y){F a=atan2f(p.x,p.z);V q=p-V(0,y-1.5f,0);F d=smin(ell(q,{0,1.5f,0},{.5f,.19f,.39f}),ell(q,{0,1.66f,0},{.3f,.2f,.3f}),.14f);F v=q.y*30;d-=.016f*(.5f+.5f*sinf(v))*fabsf(sinf(a*15+(fmodf(floorf(v/PI),2.f)>.5f?PI/2:0)));d=max(d,1.34f-q.y+.05f*fabsf(sinf(a*8)));U(r,d*.65f);}
void plates(R&r,V m,V c){for(int i=0;i<3;i++){F cut=m.y-(c.y-.02f-.085f*i)+(m.x-c.x)*.4f;F d=ell(m,c+V(.035f*i,-.085f*i,0),{.18f-.008f*i,.125f,.2f-.01f*i});U(r,max(d,-cut));U(r,max(fabsf(d)-.014f,fabsf(cut-.015f)-.02f),G);}}
void pawn(R&r0,V p0){ base(r0,p0,.95f);R r{9,0};const F K=1.2f;V p=(p0-V(0,.42f,0))*(1/K)+V(0,.42f,0);V m=mir(p);F a=atan2f(p.x,p.z);
  {F t=cl((p.y-.42f)/.62f);F R0=mix(.52f,.4f,t);F d=(l2(p.x,p.z*1.1f)-R0-.03f*fabsf(sinf(a*9)))*.72f;d=max(d,max(.42f-p.y,p.y-1.08f));U(r,d);U(r,max(d-.014f,fabsf(p.y-.47f)-.04f),G);U(r,tor(p,1.03f,.4f,.048f,1.05f,.92f),G);}
  U(r,ell(p,{0,1.28f,0},{.43f,.36f,.34f}));mail(r,p,1.37f);helm(r,p,{0,1.58f,.06f});plates(r,m,{.47f,1.47f,0});
  U(r,cap(p,{-.47f,1.4f,.02f},{-.64f,1.08f,.12f},.115f,.1f));U(r,ell(p,{-.65f,1.07f,.1f},{.12f,.11f,.13f}));U(r,cap(p,{-.64f,1.08f,.12f},{-.62f,1.1f,.4f},.095f,.08f));U(r,tor(rotx(p-V(-.62f,1.1f,.34f),PI/2),0,.085f,.028f),G);hand(r,p,{-.62f,1.1f,.47f},.95f);
  sword(r,rotz(p-V(-.62f,1.1f,.49f),-.05f),.98f);shield(r,p,{.17f,.96f,.5f},.16f,-.1f,1);
  U(r0,r.d*K,r.m);}
// the same soldier on one knee, covered by his shield
void kneel(R&r0,V p0){ base(r0,p0,.95f);R r{9,0};const F K=1.3f;V p=(p0-V(0,.42f,0))*(1/K)+V(0,.42f,0);V m=mir(p);F a=atan2f(p.x,p.z);
  {F t=cl((p.y-.42f)/.5f);F R0=mix(.57f,.38f,t);F d=(l2(p.x,(p.z+.08f)*1.05f)-R0-.032f*fabsf(sinf(a*9)))*.7f;d=max(d,max(.42f-p.y,p.y-.95f));U(r,d);U(r,max(d-.014f,fabsf(p.y-.47f)-.04f),G);}
  // the raised knee beside the shield
  U(r,cap(p,{.25f,.74f,.05f},{.68f,.74f,.32f},.16f,.135f));U(r,cap(p,{.68f,.72f,.32f},{.68f,.5f,.26f},.12f,.095f));U(r,ell(p,{.69f,.76f,.36f},{.14f,.135f,.14f}));U(r,tor(rotx(p-V(.69f,.76f,.4f),PI/2),0,.105f,.024f),G);U(r,sph(p,{.69f,.76f,.5f},.03f),G);U(r,ell(p,{.69f,.47f,.36f},{.1f,.075f,.19f}));U(r,tor(p-V(.68f,0,.28f),.57f,.105f,.022f),G);
  U(r,ell(p,{0,1.03f,-.02f},{.42f,.34f,.33f}));mail(r,p,1.07f);helm(r,rotx(p-V(0,1.34f,.12f),.1f)+V(0,1.34f,.12f),{0,1.34f,.12f});plates(r,m,{.47f,1.17f,0});
  // both hands hold the rim of the big shield
  for(int k=-1;k<2;k+=2){V q(p.x*k,p.y,p.z);U(r,cap(q,{.47f,1.1f,.02f},{.62f,.92f,.2f},.115f,.1f));U(r,ell(q,{.62f,.92f,.19f},{.12f,.11f,.13f}));U(r,cap(q,{.62f,.92f,.2f},{.5f,1.0f,.5f},.095f,.08f));U(r,tor(rotx(q-V(.54f,.97f,.4f),PI/2),0,.088f,.026f),G);hand(r,q,{.46f,1.01f,.58f},.95f);}
  shield(r,p,{0,.8f,.56f},.0f,-.16f,1.2f);
  U(r0,r.d*K,r.m);}
typedef void(*Fn)(R&,V);Fn fn;R sdf(V p){R r{9,0};fn(r,p);return r;}
int main(int c,char**v){const char*N=v[1];bool dk=atoi(v[2]);int n=atoi(v[4]);struct{const char*k;Fn f;}T[]={{"king",king},{"queen",queen},{"bishop",bishop},{"knight",knight},{"rook",rook},{"pawn",kneel},{"standing",pawn}};for(auto&t:T)if(!strcmp(t.k,N))fn=t.f;
  F pit=.16f;V fw(0,-sinf(pit),-cosf(pit)),rt(1,0,0),up=cross(rt,fw);F span=3.62f;V cen(0,1.66f,0);vector<unsigned char>o(n*n*4);
  V L1=nrm({-.55f,.75f,.62f}),L2=nrm({.8f,.25f,.5f}),L3=nrm({.35f,.6f,-.75f});
  V cw=dk?V(.15f,.058f,.034f):V(.8f,.6f,.35f),cg=dk?V(.68f,.3f,.11f):V(.78f,.44f,.08f),cs=dk?V(.46f,.235f,.16f):V(.93f,.72f,.47f),cf=dk?V(.52f,.38f,.28f):V(.97f,.91f,.78f),ch=dk?V(.012f,.005f,.004f):V(.045f,.02f,.008f);V wash=dk?V(.006f,.002f,.002f):V(.2f,.1f,.035f);
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<n;j++)for(int i=0;i<n;i++){F x=((i+.5f)/n-.5f)*span,y=(.5f-(j+.5f)/n)*span;V ro=cen+rt*x+up*y-fw*5;F t=3;R h{9,0};bool hit=false;for(int k=0;k<520&&t<7.5f;k++){h=sdf(ro+fw*t);if(h.d<.0012f){hit=true;break;}t+=max(h.d*.55f,.0006f);}unsigned char*q=&o[(j*n+i)*4];if(!hit){q[0]=q[1]=q[2]=q[3]=0;continue;}
    V p=ro+fw*t;const F e=.0028f;auto D=[&](V a){return sdf(a).d;};V nn=nrm({D(p+V(e,0,0))-D(p-V(e,0,0)),D(p+V(0,e,0))-D(p-V(0,e,0)),D(p+V(0,0,e))-D(p-V(0,0,e))});
    F ao=0,w=1;for(int k=1;k<=6;k++){F s=.03f*k*k*.42f+.012f;ao+=w*max(0.f,s-D(p+nn*s))/s;w*=.72f;}ao=cl(1-ao*.36f);F cav=cl(1-D(p+nn*.035f)/.035f),edge=cl(-D(p-nn*.045f)/.045f);edge=1-edge;
    auto sh=[&](V l){F s=1,tt=.03f;for(int k=0;k<36&&tt<2.2f;k++){F d=D(p+nn*.02f+l*tt);s=min(s,7*d/tt);if(s<.01f)return 0.f;tt+=cl(d,.015f,.12f);}return cl(s);};F s1=sh(L1);
    V b=h.m==G?cg:h.m==S_?cs:h.m==FUR?cf:h.m==HOL?ch:cw;if(h.m==W){F g=noise({p.x*7,p.y*1.3f,p.z*7})*.5f+noise({p.x*22,p.y*2.5f,p.z*22})*.5f;b=b*(.86f+.28f*g);}
    F k1=max(0.f,dot(nn,L1))*s1,k2=max(0.f,dot(nn,L2)),k3=max(0.f,dot(nn,L3)),am=.5f+.5f*nn.y;V hv=nrm(L1-fw);F sp=powf(max(0.f,dot(nn,hv)),h.m==G?34:22)*s1;F fr=powf(1-max(0.f,-dot(nn,fw)),3);
    V col=b*(V(1.75f,1.55f,1.3f)*k1+V(.2f,.24f,.3f)*k2+V(.45f,.4f,.34f)*k3+V(.34f,.33f,.33f)*(am*.8f+.2f))*mix(.18f,1,ao);
    col=col+(h.m==G?cg*2.1f:V(1,.9f,.75f)*(dk?.16f:.2f))*sp+V(1,.85f,.7f)*(fr*.16f*ao*(dk?.9f:.35f));
    F ww=cl(cav*.95f);col=col*(1-ww)+V(wash.x,wash.y,wash.z)*ww;F ed=cl((edge-.3f)*1.6f)*(1-ww);col=col+(h.m==G?cg*.9f:dk?V(.24f,.13f,.1f):V(.4f,.34f,.24f))*(ed*.55f*(.4f+.6f*max(k1,.3f)));
    auto tm=[](F c){c=max(0.f,c);c=c*(1+c*.12f)/(1+c*.55f)*1.18f;return (unsigned char)(255*powf(cl(c),1/2.2f));};q[0]=tm(col.x);q[1]=tm(col.y);q[2]=tm(col.z);q[3]=255;}
  FILE*f=fopen(v[3],"wb");fwrite(o.data(),1,o.size(),f);fclose(f);}
