// The shaders behind the paintings. Coordinates are "art space": every painting is 2000 by 1250.

const NOISE = /* glsl */ `
float h1(vec2 p){
  p=fract(p*vec2(123.34,456.21));
  p+=dot(p,p+45.32);
  return fract(p.x*p.y);
}
float n2(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);
}
float gust(float x,float t){
  return clamp(.42+.34*sin(x*.0042-t*1.25)+.24*sin(x*.0021-t*.53+1.7),0.,1.);
}
`;

/* a place arrives as paper, then pencil, then paint. x = how much is there, y = how far past the edge */
const REVEAL = /* glsl */ `
uniform float uR;
uniform vec2 uV;
uniform float uPr;
vec2 rev(vec2 f){
  vec2 q=f/uPr;
  mat2 R=mat2(.8,.6,-.6,.8);
  vec2 k=R*q;
  k+=(vec2(n2(k*.017),n2(k*.017+7.))-.5)*46.;
  float n=.56*n2(k*.0055+3.)+.29*n2(R*k*.019)+.15*n2(R*R*k*.07);
  float e=n*.95+.45*(q.y/uV.y);
  float a=uR*2.3-e;
  return vec2(smoothstep(0.,.035,a),a-.78);
}
`;

export const paintingVertex = /* glsl */ `
uniform vec4 uX;
uniform vec2 uV;
varying vec2 a;
void main(){
  a=(position.xy+.5)*vec2(2000.,1950.)-vec2(0.,700.);
  vec2 s=a*uX.x+uX.yz;
  gl_Position=vec4(s.x/uV.x*2.-1.,1.-s.y/uV.y*2.,0.,1.);
}
`;

/* wind through anything green, swell through anything blue, drifting clouds, light, and the calm area behind the words */
export const paintingFragment = NOISE + REVEAL + /* glsl */ `
uniform sampler2D tx,uPaper;
uniform float uT,uG,uW,uC,uD,uSun,uSd,uTop,uCut;
varying vec2 a;
vec4 S(vec2 p){
  return texture2D(tx,vec2(p.x/2000.,1.-p.y/1250.));
}
void main(){
  vec2 rv=rev(gl_FragCoord.xy);
  if(rv.x<.01) discard;
  if(a.y>uCut) discard;
  vec4 b=textureLod(tx,vec2(a.x/2000.,1.-a.y/1250.),4.5);
  if(b.a<.003) discard;
  float t=floor(uT*12.)/12., bo=floor(uT*5.);
  vec2 d=(vec2(n2(a*.035+bo*7.3),n2(a*.035+bo*3.1+40.))-.5)*2.6;
  float gr=uG*smoothstep(.0,.09,b.g-max(b.r*.97,b.b));
  if(gr>.001){
    float w=gust(a.x+a.y*.4,t);
    d+=gr*(vec2(n2(a*vec2(.0105,.008)+vec2(-t*.75,t*.12))-.45,(n2(a*.010+vec2(t*.5,9.))-.5)*.45)*(9.+26.*w)+vec2(n2(a*.045+vec2(-t*1.9,0.))-.5,n2(a*.045+vec2(7.,t*1.6))-.5)*(2.+4.*w));
  }
  float wa=uW*smoothstep(.0,.09,b.b-b.r);
  if(wa>.001){
    float k=.35+a.y/900.;
    d.x+=wa*k*(6.*sin(a.y*.09/k+t*2.1+n2(a*.01)*6.)+5.*(n2(vec2(a.x*.012,a.y*.07)+vec2(t*.5,-t*.8))-.5));
    d.y+=wa*3.*sin(a.x*.02-t*1.4+a.y*.05);
  }
  if(uC>.5){
    d+=vec2(n2(a*.006+vec2(t*.05,0.))-.5,n2(a*.006+vec2(5.,t*.06))-.5)*34.;
    d.x+=38.*sin(uT*.035);
  }
  vec4 c=S(a+d);
  vec2 cu=vec2((a.x+d.x)/2000.,1.-(a.y+d.y)/1250.);
  {
    vec3 s1=textureLod(tx,cu,1.3).rgb,s2=textureLod(tx,cu,2.6).rgb;
    c.rgb=clamp(c.rgb+(c.rgb-s1)*.62+(s1-s2)*.20,0.,1.);
  }
  vec3 pap=texture2D(uPaper,gl_FragCoord.xy/uPr/620.).rgb;
  float gn=dot(pap,vec3(.333))/.89;
  vec3 col=c.rgb*mix(1.,gn,.8);
  float pal=max(smoothstep(.0,.09,b.g-max(b.r*.97,b.b))*step(.01,uG),0.);
  if(pal>.01){
    float ph=a.x*.0052+a.y*.0035+(n2(a*.004)-.5)*2.6-t*1.25;
    float wv=pow(.5+.5*sin(ph),5.)*(.45+.9*n2(a*.0035+vec2(-t*.16,0.)))*(.55+.75*n2(a*vec2(.05,.11)+vec2(-t*2.4,0.)));
    col+=pal*wv*uSun*vec3(.30,.29,.13)*(.35+col.g);
  }
  if(uD>.5) col*=1.-uSun*.26*smoothstep(.5,.75,n2(a*vec2(.0016,.003)+vec2(-uT*.045,2.)));
  {
    vec3 gb=textureLod(tx,cu,5.).rgb;
    col+=max(gb-.66,0.)*.34*c.a;
    float ry=pow(n2(vec2((a.x+a.y*.62)*.0052,uT*.035)),2.6)*(1.-smoothstep(150.,1150.,a.y));
    col+=vec3(1.,.9,.66)*ry*.17*uSun;
    float gl=dot(col,vec3(.3,.59,.11));
    col=clamp(mix(vec3(gl),col,1.1),0.,1.);
    col=mix(col,col*col*(3.-2.*col),.24);
  }
  {
    vec2 q=gl_FragCoord.xy/uPr/uV;
    float n=(n2(q*vec2(5.,4.)+2.)-.5)*.22;
    float m=(uV.x<uV.y*.95||uTop>.5)?smoothstep(.34,.74,q.y+n):smoothstep(.64,.24,(uSd>.0?q.x:1.-q.x)+n)*smoothstep(-.1,.25,q.y+n);
    col=mix(col,col*vec3(.36,.45,.56)+vec3(.0,.012,.03),m*abs(uSd));
  }
  float pm=smoothstep(0.,.05,rv.y);
  if(pm<1.){
    float o=1.5;
    vec3 L=vec3(.3,.6,.1);
    float l0=dot(textureLod(tx,vec2((a.x+d.x-o)/2000.,1.-(a.y+d.y)/1250.),.8).rgb,L),l1=dot(textureLod(tx,vec2((a.x+d.x+o)/2000.,1.-(a.y+d.y)/1250.),.8).rgb,L),l2=dot(textureLod(tx,vec2((a.x+d.x)/2000.,1.-(a.y+d.y-o)/1250.),.8).rgb,L),l3=dot(textureLod(tx,vec2((a.x+d.x)/2000.,1.-(a.y+d.y+o)/1250.),.8).rgb,L);
    float e=smoothstep(.05,.2,abs(l0-l1)+abs(l2-l3));
    float lu=dot(c.rgb,L);
    float ha=smoothstep(.25,.8,sin((a.x+a.y*.8+n2(a*.05)*9.)*.55))*smoothstep(.55,.2,lu)*.45;
    vec3 sk=mix(pap,vec3(.27,.25,.24),clamp(e*.8+ha,0.,.85)*(.55+.5*n2(a*.6)));
    col=mix(sk,col,pm);
  }
  col*=1.-.3*smoothstep(.1,.0,abs(rv.y-.04))*step(.0,rv.y);
  float sh=uD*(1.-c.a)*.20*textureLod(tx,vec2((a.x+4.)/2000.,1.-(a.y+11.)/1250.),3.).a;
  gl_FragColor=vec4(col*c.a,c.a+sh)*rv.x;
}
`;

/* living grass: every blade bends on its own */
export const bladeVertex = NOISE + /* glsl */ `
uniform vec4 uX;
uniform vec2 uV;
uniform vec3 uM;
uniform float uT,uH,uE;
attribute vec4 i;
varying vec3 v;
varying float W;
void main(){
  float t=floor(uT*12.)/12.;
  float k=position.y;
  float ed=abs(i.x/1000.-1.);
  float h=uH*(.45+.75*i.z)*(.34+uE*1.05*pow(ed,1.5));
  float w=(5.+7.*i.w)*(1.-k*.96)*(1.-.35*k)*(h/uH*.5+.6);
  float g=gust(i.x,t);
  float ln=(i.w-.42)*.75+g*.62+.10*sin(t*3.1+i.x*.05+i.z*9.)*(.4+g);
  vec2 root=vec2(i.x,1262.+i.y*26.);
  vec2 tip=root-vec2(0.,h*.7);
  vec2 md=(tip*uX.x+uX.yz)-uM.xy;
  float pu=exp(-dot(md,md)/9000.)*uM.z;
  ln+=sign(md.x)*pu*1.1;
  float wv=pow(.5+.5*sin(i.x*.0052+4.3-t*1.25+i.w),5.);
  ln+=wv*.55;
  float bend=ln*k*k;
  vec2 p=root+vec2(position.x*w+h*bend, -h*k*(1.-.22*bend*bend));
  v=vec3(k,i.w,position.x+wv*0.);
  W=wv;
  vec2 s=p*uX.x+uX.yz;
  gl_Position=vec4(s.x/uV.x*2.-1.,1.-s.y/uV.y*2.,0.,1.);
}
`;
export const bladeFragment = NOISE + REVEAL + /* glsl */ `
uniform vec3 uCs[4];
uniform sampler2D uPaper;
varying vec3 v;
varying float W;
void main(){
  vec2 rv=rev(gl_FragCoord.xy);
  if(rv.x<.01) discard;
  float q=fract(v.y*7.3)*3.;
  int j=int(q);
  vec3 c=j==0?mix(uCs[0],uCs[1],fract(q)):j==1?mix(uCs[1],uCs[2],fract(q)):mix(uCs[2],uCs[3],fract(q)*.8);
  c*=.62+.5*v.x+.32*W*v.x*v.x;
  c*=1.+.14*step(0.,v.z)+.12*(n2(vec2(v.x*3.,v.z*9.+v.y*40.))-.5);
  vec3 pap=texture2D(uPaper,gl_FragCoord.xy/uPr/620.).rgb;
  float ln=smoothstep(.3,.5,abs(v.z));
  c=mix(mix(pap,vec3(.27,.25,.24),ln*.8),c,smoothstep(0.,.05,rv.y));
  gl_FragColor=vec4(c,1.)*rv.x;
}
`;

/* the hand-drawn figures, laid over the painting like an animation cel */
export const celVertex = /* glsl */ `
varying vec2 a;
void main(){
  a=position.xy+.5;
  gl_Position=vec4(position.xy*2.,0.,1.);
}
`;
export const celFragment = NOISE + REVEAL + /* glsl */ `
uniform sampler2D tx;
varying vec2 a;
void main(){
  vec2 rv=rev(gl_FragCoord.xy);
  vec4 c=texture2D(tx,a);
  float l=dot(c.rgb,vec3(.33));
  c.rgb=mix(vec3(c.a*.96,c.a*.92,c.a*.83)*smoothstep(-.1,.5,l/max(c.a,.01)),c.rgb,smoothstep(0.,.05,rv.y));
  gl_FragColor=c*rv.x;
}
`;
