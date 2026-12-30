"use strict";
(() => {
const $=id=>document.getElementById(id), canvas=$("world"), gl=canvas.getContext("webgl",{alpha:false,antialias:true,powerPreference:"high-performance"});
if(!gl){$("menu").hidden=true;$("error").hidden=false;return;}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t, ease=(r,dt)=>1-Math.exp(-r*dt), TAU=Math.PI*2;
const vadd=(a,b)=>a.map((n,i)=>n+b[i]), vsub=(a,b)=>a.map((n,i)=>n-b[i]), mul=(a,s)=>a.map(n=>n*s), dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>mul(a,1/(Math.hypot(...a)||1));
const col=h=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255], tint=(c,n)=>c.map(x=>clamp(x*n,0,1));
const hash=n=>{let f=Math.sin(n*127.1+311.7)*43758.5453;return f-Math.floor(f)};
const LENGTH=2400, WIDTH=10.6, RELICS=12;
function roadX(d){return 21*Math.sin(d/90)+41*Math.sin(d/181)+12*Math.sin(d/43)-0;}
function roadY(d){return 4+5*Math.sin(d/106)+8*Math.sin(d/235)+2.4*Math.sin(d/57);}
function slope(d){return (roadX(d+1)-roadX(d-1))/2;}
function frame(d,x=0,y=0){let s=slope(d),n=1/Math.hypot(1,s);return [roadX(d)+x*n,roadY(d)+y,-d+x*s*n];}
function terrain(d,x){let k=Math.abs(x),side=Math.sign(x),a=Math.max(0,k-8);let ridge=6*Math.sin(d/71+x/18)+7*Math.cos(d/125-x/31)+5*Math.sin(d/33+x/22);let far=(14*Math.sin(d/147+x/53)+19*Math.cos(d/246-x/75)+22*Math.sin(d/100-x/110));let base=roadY(d)-.55;if(k<8)return base;let blend=clamp(a/30,0,1), farBlend=clamp((a-34)/150,0,1);let peaks=70*Math.pow(Math.abs(Math.sin(d/245+x/75)),1.6)+38*Math.pow(Math.abs(Math.sin(d/99-x/63)),3)+18*Math.sin(d/31+x/18);return base+blend*(ridge+(side<0?-8:1))-Math.min(a,60)*.42+farBlend*(far+peaks)+Math.max(0,a-105)*.22;}
function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
function program(v,f){let p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,v));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,f));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
let scene,sky;
try{
scene=program(`
attribute vec3 aPos,aNormal,aColor;attribute float aMat;
uniform mat4 uVP,uModel;varying vec3 vWorld,vNormal,vColor;varying float vMat;
void main(){vec4 w=uModel*vec4(aPos,1.);vWorld=w.xyz;vNormal=mat3(uModel[0].xyz,uModel[1].xyz,uModel[2].xyz)*aNormal;vColor=aColor;vMat=aMat;gl_Position=uVP*w;}
`,`
precision highp float;
varying vec3 vWorld,vNormal,vColor;varying float vMat;uniform vec3 uEye;uniform float uFog;
float h(vec2 p){return fract(sin(dot(mod(p,512.),vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){
vec3 N=normalize(vNormal),L=normalize(vec3(-.48,.83,.3)),V=normalize(uEye-vWorld);
float diff=max(dot(N,L),0.);float hemi=.49+.24*N.y;vec3 color=vColor;
if(vMat<.5){float dirt=n(vWorld.xz*1.3)*.18+n(vWorld.xz*.12)*.28+n(vWorld.xz*4.)*.06;color*=.76+dirt;}
else if(vMat<1.5){float grain=n(vWorld.xz*6.)*.11+n(vWorld.xz*.47)*.10;color*=.88+grain;float spec=pow(max(dot(N,normalize(L+V)),0.),25.);color+=vec3(.11,.14,.16)*spec*.45;}
else if(vMat<2.5){vec2 p=vec2(vWorld.z*.65+vWorld.x*.65,vWorld.y*2.8);float row=floor(p.y);float brick=step(.045,fract(p.y))*step(.045,fract(p.x+mod(row,2.)*.5));color*=mix(.60,.88+n(p*.9)*.22,brick);}
else if(vMat<3.5){vec3 R=reflect(-V,N);float fres=pow(1.-max(dot(N,V),0.),2.3);float spec=pow(max(dot(N,normalize(L+V)),0.),28.);float sheen=smoothstep(-.05,.24,R.y);vec3 reflection=mix(vec3(.18,.22,.21),vec3(.41,.65,.82),sheen);color=mix(color,reflection,.12+fres*.28);color*=.72+diff*.43;color+=vec3(.95,.90,.80)*spec*.65+reflection*fres*.17;}
else if(vMat<4.5){color*=.94+diff*.13;}else if(vMat>5.5){vec3 R=reflect(-V,N);float k=smoothstep(-.04,.45,R.y);color=mix(vec3(.025,.055,.075),vec3(.25,.49,.68),k*.8);color+=vec3(.22,.31,.36)*pow(1.-max(dot(N,V),0.),2.);}
if(vMat<4.5||vMat>5.5){color*=hemi+diff*.60; color+=vec3(.013,.025,.031)*(1.-diff);}else{color*=1.33;}
float dist=length(uEye-vWorld);float fog=1.-exp(-dist*dist*uFog);vec3 mist=vec3(.61,.74,.78);color=mix(color,mist,clamp(fog,0.,.97));gl_FragColor=vec4(clamp(color,0.,1.),1.);
}
`);
sky=program(`attribute vec2 p;varying vec2 uv;void main(){uv=p;gl_Position=vec4(p,.9999,1.);}`,`
precision highp float;varying vec2 uv;uniform float aspect;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){float y=clamp((uv.y+.1)/1.1,0.,1.);vec3 c=mix(vec3(.69,.81,.82),vec3(.105,.32,.54),pow(y,.65));vec2 p=vec2(uv.x*aspect,uv.y);float q=n(p*4.)*.52+n(p*8.)*.26+n(p*16.)*.13+n(p*32.)*.09;float cloud=smoothstep(.48,.72,q)*smoothstep(-.05,.20,uv.y);c=mix(c,vec3(.94,.95,.90),cloud*.9);float sun=exp(-length((p-vec2(-.65,.55))*vec2(1.,1.4))*9.);c+=vec3(1.,.72,.38)*sun*.7;gl_FragColor=vec4(c,1.);}
`);
}catch(err){$("menu").hidden=true;$("error").hidden=false;$("errorText").textContent="Unable to initialize the 3D renderer: "+err.message;return;}
const attrs={};for(const k of ["aPos","aNormal","aColor","aMat"])attrs[k]=gl.getAttribLocation(scene,k);
const uniforms={};for(const k of ["uVP","uModel","uEye","uFog"])uniforms[k]=gl.getUniformLocation(scene,k);
const skyBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const skyLoc=gl.getAttribLocation(sky,"p"),skyAspect=gl.getUniformLocation(sky,"aspect");
class Mesh{
 constructor(){this.a=[];}
 tri(a,b,c,color,mat=0,normal=null){let n=normal||norm(cross(vsub(b,a),vsub(c,a)));for(const p of [a,b,c])this.a.push(...p,...n,...color,mat);}
 quad(a,b,c,d,color,mat=0,normal=null){this.tri(a,b,c,color,mat,normal);this.tri(a,c,d,color,mat,normal);}
 box(x,y,z,w,h,d,c,mat=0,yaw=0){let co=Math.cos(yaw),si=Math.sin(yaw);let p=(a,b,e)=>[x+a*co+e*si,y+b,z-a*si+e*co];let A=p(-w/2,-h/2,-d/2),B=p(w/2,-h/2,-d/2),C=p(w/2,h/2,-d/2),D=p(-w/2,h/2,-d/2),E=p(-w/2,-h/2,d/2),F=p(w/2,-h/2,d/2),G=p(w/2,h/2,d/2),H=p(-w/2,h/2,d/2);this.quad(D,H,G,C,c,mat);this.quad(E,F,G,H,c,mat);this.quad(B,A,D,C,c,mat);this.quad(A,E,H,D,c,mat);this.quad(F,B,C,G,c,mat);this.quad(A,B,F,E,c,mat);}
 cone(x,y,z,r,h,c,mat=0,sides=7,top=0){let p=[];for(let i=0;i<sides;i++){let a=TAU*i/sides;p.push([Math.cos(a),Math.sin(a)]);}for(let i=0;i<sides;i++){let a=p[i],b=p[(i+1)%sides];this.quad([x+a[0]*r,y,z+a[1]*r],[x+a[0]*top,y+h,z+a[1]*top],[x+b[0]*top,y+h,z+b[1]*top],[x+b[0]*r,y,z+b[1]*r],tint(c,.87+.19*hash(i+x)),mat);}}
 upload(){let buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.a),gl.STATIC_DRAW);return {buf,n:this.a.length/10};}
}
const I=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
function model(x,y,z,ang=0,scale=1){let c=Math.cos(ang)*scale,s=Math.sin(ang)*scale;return new Float32Array([c,0,-s,0,0,scale,0,0,s,0,c,0,x,y,z,1]);}
function perspective(fov,a,n,f){let k=1/Math.tan(fov/2);return new Float32Array([k/a,0,0,0,0,k,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0]);}
function lookAt(eye,target){let z=norm(vsub(eye,target)), x=norm(cross([0,1,0],z)), y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);}
function mm(a,b){let o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;}
function draw(m,mat=I){gl.bindBuffer(gl.ARRAY_BUFFER,m.buf);gl.vertexAttribPointer(attrs.aPos,3,gl.FLOAT,false,40,0);gl.vertexAttribPointer(attrs.aNormal,3,gl.FLOAT,false,40,12);gl.vertexAttribPointer(attrs.aColor,3,gl.FLOAT,false,40,24);gl.vertexAttribPointer(attrs.aMat,1,gl.FLOAT,false,40,36);for(const a of Object.values(attrs))gl.enableVertexAttribArray(a);gl.uniformMatrix4fv(uniforms.uModel,false,mat);gl.drawArrays(gl.TRIANGLES,0,m.n);}
const world=new Mesh(), road=col("40474c"),white=col("e3e3d8"),red=col("b3422c"),grass=col("486d37"),stone=col("b5a17e"),curb=col("b6a78b"), asphalt=col("515454"),tree1=col("244923"),tree2=col("537b37");
function ribbon(m,d1,d2,x1,x2,y,c,mat=0){m.quad(frame(d1,x1,y),frame(d1,x2,y),frame(d2,x2,y),frame(d2,x1,y),c,mat,[0,1,0]);}
function roadSegment(a,b){
 ribbon(world,a,b,-WIDTH/2,WIDTH/2,.016,road,1);
 ribbon(world,a,b,-WIDTH/2-.56,-WIDTH/2,.04,asphalt,1);ribbon(world,a,b,WIDTH/2,WIDTH/2+.56,.04,asphalt,1);
 const c=Math.floor(a/4)%2?white:red;
 ribbon(world,a,b,-WIDTH/2-.72,-WIDTH/2-.30,.069,c,4);ribbon(world,a,b,WIDTH/2+.30,WIDTH/2+.72,.069,c,4);
 for(const side of [-1,1])ribbon(world,a,b,side*4.85-.045,side*4.85+.045,.036,white,4);
 if(Math.floor(a/8)%2===0)ribbon(world,a,b,-.065,.065,.037,col("c8c0a1"),4);
 // darker rubber strips visually track the road.
 for(const x of [-2.7,-1.7,1.7,2.7])ribbon(world,a,b,x-.045,x+.045,.023,col("373d40"),1);ribbon(world,a,b,-5.27,-4.95,.028,col("393d3d"),1);
}
for(let d=-45;d<LENGTH+140;d+=2)roadSegment(d,d+2);
const terrainX=[-400,-355,-315,-280,-245,-215,-190,-165,-145,-125,-105,-90,-76,-64,-54,-45,-37,-30,-24,-19,-15,-11,-8,-6,6,8,11,15,19,24,30,37,45,54,64,76,90,105,125,145,165,190,215,245,280,315,355,400];
for(let d=-140;d<LENGTH+600;d+=8){for(let j=0;j<terrainX.length-1;j++){
 let a=terrainX[j],b=terrainX[j+1],p=(dd,x)=>frame(dd,x,terrain(dd,x)-roadY(dd));let c=tint(grass,.77+hash(d*13+j)*.31);
 if(Math.abs(a)>90)c=tint(col("48664c"),.82+hash(d+j*8)*.27);if(Math.abs(a)>110&&Math.abs(terrain(d,a)-terrain(d+8,a))>5.5)c=tint(col("777b70"),.73+hash(d+j)*.31);
 world.tri(p(d,a),p(d,b),p(d+8,b),c,0);world.tri(p(d,a),p(d+8,b),p(d+8,a),tint(c,1.04),0);
}}
function wallSegment(a,b,side=-1){
 let x=side*7.0, inner=x-side*.52,outer=x+side*.52;
 let bottom=-.55,top=1.38;
 const p=(d,u,y)=>frame(d,u,y);
 world.quad(p(a,inner,bottom),p(b,inner,bottom),p(b,inner,top),p(a,inner,top),stone,2);
 world.quad(p(b,outer,bottom-1),p(a,outer,bottom-1),p(a,outer,top),p(b,outer,top),tint(stone,.91),2);
 world.quad(p(a,outer,top),p(a,inner,top),p(b,inner,top),p(b,outer,top),curb,2,[0,1,0]);
}
for(let d=-30;d<LENGTH+110;d+=3){wallSegment(d,d+3);
 if(d%6===0){let p=frame(d,-7,1.72);world.box(...p,1.18,.78,1.55,stone,2,-Math.atan(slope(d)));}
 // right-side barrier, lower for valley view
 if(d%6===0){const p=frame(d,6.1,.48);world.box(...p,.19,.95,.2,col("a7aeb0"),4);}
 let a=frame(d,6.1,.73),b=frame(d+3,6.1,.73),c=frame(d+3,6.1,.49),e=frame(d,6.1,.49);
 world.quad(a,b,c,e,col("a4aaab"),4);world.quad(e,c,b,a,col("a4aaab"),4);
}
function tower(d){const p=frame(d,-10.9,0),x=p[0],y=p[1],z=p[2];
 world.box(x,y+1.9,z,7.8,5.6,7.2,stone,2);world.box(x,y+4.9,z,8.4,.7,7.9,col("b9a784"),2);
 world.box(x,y+5.4,z,8.7,.32,8.2,col("8f826b"),2);
 for(let i=-3;i<=3;i+=2){for(let side of [-1,1]){world.box(x+i,y+5.9,z+side*3.7,1.0,1.05,.78,stone,2);world.box(x+side*3.8,y+5.9,z+i,.8,1.05,1,stone,2);}}
 for(let side of [-1,1])for(let off of [-2.35,0,2.35]){world.box(x+off,y+2.7,z+side*3.615,1.05,1.9,.05,col("383b34"),4);world.box(x+side*3.92,y+2.7,z+off,.05,1.9,1.05,col("383b34"),4);}
 world.box(x,y+.9,z+3.625,1.8,2.8,.04,col("2d322c"),4);
}
[43,205,392,610,820,1035,1260,1490,1720,1950,2180,2370].forEach(tower);
function crown(x,y,z,r,h,c,seed){let n=8,rings=[];for(let j=0;j<4;j++){let rr=[.43,1,.77,.13][j],yy=[0,.28,.66,1][j];rings.push(Array.from({length:n},(_,i)=>{let a=i*TAU/n+j*.29,r1=rr*r*(.84+.27*hash(i*19+j*59+seed));return [x+r1*Math.cos(a),y+yy*h,z+r1*Math.sin(a)]}));}for(let j=0;j<3;j++)for(let i=0;i<n;i++){let ni=(i+1)%n;world.quad(rings[j][i],rings[j+1][i],rings[j+1][ni],rings[j][ni],tint(c,.83+.27*hash(seed+i*11+j*7)),0);}}
function tree(d,x,h){let pos=frame(d,x,terrain(d,x)-roadY(d)),[a,y,z]=pos;let t=hash(d+x*91);world.cone(a,y,z,.17,h*.60,col("5b5140"),0,6,.035);
 if(t>.72){for(let k=0;k<3;k++)world.cone(a,y+h*(.21+k*.19),z,h*(.34-k*.065),h*(.60-k*.04),tint(tree1,.88+t*.26+k*.07),0,10,.05);}
 else {crown(a,y+h*.30,z,h*.42,h*.68,tint(tree2,.74+t*.38),d+x);if(Math.abs(x)<60){crown(a-h*.21,y+h*.41,z+h*.11,h*.27,h*.42,tint(tree1,1.02+t*.22),d*2);crown(a+h*.21,y+h*.37,z-h*.13,h*.29,h*.48,tint(tree2,.83+t*.3),d*3);}}
}
for(let i=0;i<2950;i++){let d=-40+hash(i*7+1)*(LENGTH+210),side=hash(i*9)> .46?1:-1,x=side*(11+Math.pow(hash(i*29+6),1.55)*149);if(side<0&&Math.abs(x)<14)continue;tree(d,x,2.2+hash(i*17+2)*5.5);}
for(let i=0;i<150;i++){let d=i*17+12,x=(i%2?1:-1)*(8+hash(i+33)*7);let p=frame(d,x,terrain(d,x)-roadY(d));world.cone(...p,.7+hash(i)*1.5,.7+hash(i+2)*1.2,tint(col("72796d"),.75+hash(i+8)*.3),0,5,.24);}
function gate(d,finish=false){const ca=col(finish?"ffca48":"26c7dd"),dk=col("263f4a");let a=frame(d,-5.85,2.5),b=frame(d,5.85,2.5),center=frame(d,0,5.0),yaw=-Math.atan(slope(d));for(const p of [a,b]){world.box(...p,.7,4.9,.7,dk,4,yaw);world.box(p[0],p[1],p[2]+.39,.24,4.6,.1,ca,5,yaw);}world.box(...center,12.4,.78,.8,dk,4,yaw);world.box(center[0],center[1]-.23,center[2]+.48,11.8,.15,.1,ca,5,yaw);
 if(finish){for(let i=0;i<12;i++){let p=frame(d,-5.5+i,4.98);world.box(...p,.95,.41,.92,col(i%2?"ffffff":"151d25"),4,yaw);}}
}
gate(26);gate(1200);gate(LENGTH,true);
for(let d=85;d<LENGTH;d+=57){let p=frame(d,5.95,1.12);world.box(p[0],p[1],p[2],.9,.23,.55,col("f0c05e"),4,-Math.atan(slope(d)));}
// Group static geometry by longitudinal distance so mobile GPUs draw only nearby scenery.
const chunks=new Map();for(let i=0;i<world.a.length;i+=30){let d=-(world.a[i+2]+world.a[i+12]+world.a[i+22])/3,k=Math.floor(d/170);let m=chunks.get(k);if(!m){m=new Mesh();chunks.set(k,m);}for(let n=0;n<30;n++)m.a.push(world.a[i+n]);}
const worldMeshes=Array.from(chunks,([k,m])=>({k,...m.upload()}));chunks.clear();world.a=null;
const car=new Mesh(),navy=col("123349"),dark=col("101b21"),paint=col("25465c"),gold=col("efb535"),glass=col("173a50"),trim=col("263135"),rubber=col("15191c"),metal=col("abb6b7"),tail=col("ff281d");
function bodyLoft(m,sections,c,mat=3){let rings=sections.map(([z,w,b,t,cap])=>[[-w*.92,b,z],[w*.92,b,z],[w,t-.16,z],[w*cap,t,z],[-w*cap,t,z],[-w,t-.16,z]]);
for(let n=0;n<rings.length-1;n++)for(let i=0;i<6;i++)m.quad(rings[n][i],rings[n][(i+1)%6],rings[n+1][(i+1)%6],rings[n+1][i],tint(c,i===3?1.13:1),mat);let a=rings[0],b=rings.at(-1);for(let i=1;i<5;i++){m.tri(a[0],a[i+1],a[i],c,mat);m.tri(b[0],b[i],b[i+1],c,mat);}}
bodyLoft(car,[[-2.2,.89,.34,.81,.72],[-1.64,1.02,.29,1.02,.88],[-.65,1.08,.29,1.04,.94],[.85,1.09,.29,1.05,.96],[1.82,1.03,.30,.99,.88],[2.12,.91,.39,.87,.82]],paint);
bodyLoft(car,[[-1.22,.80,.97,1.03,.95],[-.59,.88,.98,1.59,.76],[.58,.89,1.00,1.61,.80],[1.33,.84,.99,1.35,.93],[1.70,.87,.98,1.02,.95]],navy);
// Windscreen, roof pillars, rear hatch glass.
car.quad([-.76,1.09,-1.15],[.76,1.09,-1.15],[.61,1.635,-.60],[-.61,1.635,-.60],glass,6);
car.quad([-.64,1.637,.59],[-.77,1.378,1.35],[.77,1.378,1.35],[.64,1.637,.59],glass,6);
for(const s of [-1,1]){
 car.quad([s*.87,1.09,-1.12],[s*.68,1.54,-.58],[s*.69,1.55,.55],[s*.86,1.12,.55],glass,6);
 car.quad([s*.865,1.10,.66],[s*.71,1.54,.66],[s*.78,1.35,1.26],[s*.87,1.10,1.54],glass,6);
 // amber slash livery: asymmetric motorsport stripes across lower doors.
 let x=s*1.086;
 car.quad([x,.36,-1.32],[x,.38,-.88],[x,.91,.20],[x,.94,-.24],gold,3);
 car.quad([x,.36,-.63],[x,.36,-.23],[x,.91,.82],[x,.91,.44],gold,3);
 car.quad([x,.36,.15],[x,.37,.45],[x,.90,1.42],[x,.90,1.12],gold,3);
 car.box(s*.80,.59,2.095,.27,.39,.09,col("202a2d"),3);
 car.box(s*.76,.87,2.065,.42,.18,.12,tail,5);
 car.box(s*.76,.82,2.131,.42,.047,.03,col("ffb07a"),5);
 car.box(s*.75,.76,-2.14,.42,.14,.12,col("f0f3df"),5);
 car.box(s*1.0,1.22,-.63,.32,.13,.25,dark,3);
 car.box(s*.73,1.46,1.46,.13,.50,.18,dark,3);
 car.box(s*.97,.26,1.93,.12,.44,.28,dark,4);
 car.box(s*.76,.30,2.13,.18,.14,.18,metal,3);
}
car.box(0,1.73,1.53,2.20,.12,.48,dark,3);car.box(0,1.80,1.60,2.2,.055,.16,gold,3);
car.box(0,.37,2.07,1.84,.22,.21,dark,3);
car.quad([-.91,.77,2.085],[.91,.77,2.085],[.76,.94,2.02],[-.76,.94,2.02],dark,3);
car.box(0,.43,2.16,1.37,.07,.08,col("53606c"),3);car.box(0,.25,2.02,1.52,.09,.43,col("2d3539"),3);
for(const side of [-1,1]){let x=side*.75;car.quad([x-.20,.84,2.14],[x+.20,.84,2.14],[x+.19,.92,2.11],[x-.17,.91,2.11],tail,5);car.box(x,.83,2.16,.33,.024,.025,col("ffd6a0"),5);}
car.box(0,.54,2.153,.64,.20,.045,col("e4dbbf"),4);
car.box(0,.28,-2.08,1.91,.16,.22,dark,3);
car.box(0,1.031,-1.56,.31,.035,.68,dark,3);car.box(.30,1.039,-1.61,.13,.033,.65,gold,3);car.box(-.30,1.039,-1.61,.13,.033,.65,gold,3);
car.box(.29,1.619,0,.13,.018,1.13,gold,3);car.box(-.29,1.619,0,.13,.018,1.13,gold,3);
// license plate lettering (geometry bars, not a texture).
const WR=[["10001","10001","10101","10101","01010"],["1110","1001","1110","1010","1001"]];
let plateX=-.20;for(let letter of WR){letter.forEach((row,j)=>[...row].forEach((q,i)=>{if(q==="1")car.box(plateX+i*.03,.601-j*.027,2.181,.026,.023,.009,dark,4);}));plateX+=.21;}
function wheel(cx,cz){
 const r=.43, y=.44,w=.32,N=20,lo=cx-w/2,hi=cx+w/2;
 for(let i=0;i<N;i++){const a=i*TAU/N,b=(i+1)*TAU/N,p=(xx,rr,ang)=>[xx,y+rr*Math.cos(ang),cz+rr*Math.sin(ang)];
 car.quad(p(lo,r,a),p(hi,r,a),p(hi,r,b),p(lo,r,b),tint(rubber,i%2?1.05:.94),4);
 for(let side of [-1,1]){let xx=cx+side*w/2;car.quad(p(xx,r,a),p(xx,r,b),p(xx,.27,b),p(xx,.27,a),rubber,4);car.tri([xx+side*.012,y,cz],p(xx+side*.012,.27,a),p(xx+side*.012,.27,b),trim,3);
 if(i%4===0)car.tri([xx+side*.022,y,cz],p(xx+side*.022,.255,a),p(xx+side*.022,.255,a+.19),metal,3);}
 }
}
for(const x of [-1.025,1.025])for(const z of [-1.36,1.36])wheel(x,z);
const carMesh=car.upload();
const shadow=new Mesh();for(let i=0;i<30;i++){const a=i*TAU/30,b=(i+1)*TAU/30;shadow.tri([0,.045,0],[1.24*Math.cos(a),.045,2.35*Math.sin(a)],[1.24*Math.cos(b),.045,2.35*Math.sin(b)],col("202527"),4,[0,1,0]);}const shadowMesh=shadow.upload();
const coin=new Mesh(),g=col("ffd252"),core=col("ef941f");
for(let i=0;i<12;i++){let a=TAU*i/12,b=TAU*(i+1)/12,p=(t,r,z)=>[Math.cos(t)*r,Math.sin(t)*r,z];coin.quad(p(a,.73,-.08),p(b,.73,-.08),p(b,.73,.08),p(a,.73,.08),g,5);coin.quad(p(a,.73,.08),p(b,.73,.08),p(b,.49,.08),p(a,.49,.08),g,5);coin.quad(p(b,.73,-.08),p(a,.73,-.08),p(a,.49,-.08),p(b,.49,-.08),g,5);}
coin.quad([0,.39,.1],[.32,0,.1],[0,-.39,.1],[-.32,0,.1],core,5);const coinMesh=coin.upload();
const pad=new Mesh();pad.box(0,.025,0,2.25,.04,4.7,col("165776"),4);
for(let z=-1.7;z<2;z+=.85){pad.quad([-1,.056,z+.35],[0,.056,z-.25],[0,.056,z-.60],[-1,.056,z],col("85f4ff"),5,[0,1,0]);pad.quad([0,.056,z-.60],[0,.056,z-.25],[1,.056,z+.35],[1,.056,z],col("85f4ff"),5,[0,1,0]);}const padMesh=pad.upload();
const hazard=new Mesh();hazard.box(0,.26,0,1.5,.18,.7,col("343d40"),4);hazard.box(0,.74,0,1.5,.75,.4,col("e5c4a0"),4);for(let i=-.55;i<.7;i+=.37)hazard.quad([i-.18,.40,.22],[i+.04,.40,.22],[i+.36,1.10,.22],[i+.14,1.10,.22],red,4);hazard.box(-.57,.32,0,.15,.65,.16,metal,4);hazard.box(.57,.32,0,.15,.65,.16,metal,4);const hazardMesh=hazard.upload();
const flame=new Mesh();for(let j=0;j<8;j++){const a=j*TAU/8,b=(j+1)*TAU/8;const pa=[Math.cos(a)*.12,Math.sin(a)*.12,0],pb=[Math.cos(b)*.12,Math.sin(b)*.12,0];flame.tri(pa,pb,[0,0,1.3],col(j%2?"26a8ff":"85e9ff"),5);flame.tri([pa[0]*.49,pa[1]*.49,.02],[pb[0]*.49,pb[1]*.49,.02],[0,0,.75],col("fff2cc"),5);}const flameMesh=flame.upload();
let objects=[];function resetObjects(){objects=[];for(let i=0;i<RELICS;i++){let d=100+i*193,x=[0,-2.7,2.7,0,2.7,-2.7][i%6];objects.push({kind:"relic",d,x,used:false});}
for(let i=0;i<8;i++){let d=185+i*278,x=[2.6,-2.6,0,-2.6,2.6,0,2.6,-2.6][i];objects.push({kind:"pad",d,x,used:false});}
for(let i=0;i<11;i++){let d=245+i*190,x=[-3.1,3.1,3.1,-3.1,0,3.1,-3.1][i%7];objects.push({kind:"hazard",d,x,used:false});}}resetObjects();
const controls={left:false,right:false,brake:false,gas:false,boost:false}, keys=new Set(), pointers=new Map(), bindings={ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",ArrowDown:"brake",KeyS:"brake",ArrowUp:"gas",KeyW:"gas",Space:"boost",ShiftLeft:"boost",ShiftRight:"boost"};
let auto=true,soundOn=true,state="menu",d=0,offset=0,vel=0,steer=0,speed=0,charge=100,time=0,relics=0,topSpeed=0,penalty=0,count=3,toastTime=0,boostTime=0,cam=null,camTarget=null,clock=0,resetInput=()=>{keys.clear();pointers.clear();syncControls();};
function syncControls(){for(let k in controls)controls[k]=false;for(let code of keys)if(bindings[code])controls[bindings[code]]=true;for(let k of pointers.values())controls[k]=true;document.querySelectorAll("[data-input]").forEach(b=>b.classList.toggle("active",controls[b.dataset.input]));}
function controlAllowed(){return state==="race"||state==="countdown";}
addEventListener("keydown",e=>{if(bindings[e.code]&&controlAllowed()){e.preventDefault();keys.add(e.code);syncControls();}if(e.code==="Escape"&&!e.repeat){if(controlAllowed())pause();else if(state==="paused")resume();}});
addEventListener("keyup",e=>{keys.delete(e.code);syncControls();});
document.querySelectorAll("[data-input]").forEach(b=>{b.addEventListener("pointerdown",e=>{if(!controlAllowed())return;e.preventDefault();b.setPointerCapture(e.pointerId);pointers.set(e.pointerId,b.dataset.input);syncControls();});for(let name of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(name,e=>{pointers.delete(e.pointerId);syncControls();});});
addEventListener("blur",()=>{resetInput();if(controlAllowed())pause();});document.addEventListener("visibilitychange",()=>{if(document.hidden){resetInput();if(controlAllowed())pause();}});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();pause();$("paused").hidden=true;$("error").hidden=false;$("errorText").textContent="The graphics context was interrupted. Reload to restart the game.";state="error";});
const bestKey="wonders-rally-3d-ridge-best-v2";function best(){try{return Number(localStorage.getItem(bestKey)||0)}catch{return 0;}}function saveBest(v){try{localStorage.setItem(bestKey,String(v));}catch{}}
function fmt(v){let n=Math.max(0,Math.round(v*100));return String(Math.floor(n/6000)).padStart(2,"0")+":"+String(Math.floor(n/100)%60).padStart(2,"0")+"."+String(n%100).padStart(2,"0");}
function toast(txt){$("toast").textContent=txt;$("toast").style.opacity="1";toastTime=1.3;}
function showMenu(){resetInput();state="menu";$("menu").hidden=false;$("hud").hidden=true;$("paused").hidden=true;$("results").hidden=true;$("countdown").hidden=true;$("boostfx").classList.remove("on");d=0;offset=0;speed=0;cam=null;resetObjects();}
function start(){initAudio();resetInput();resetObjects();d=0;offset=0;vel=0;steer=0;speed=0;charge=100;time=0;relics=0;topSpeed=0;penalty=0;boostTime=0;toastTime=0;count=3;cam=null;state="countdown";$("menu").hidden=true;$("hud").hidden=false;$("paused").hidden=true;$("results").hidden=true;$("countdown").hidden=false;$("toast").textContent="";$("boostfx").classList.remove("on");$("best").textContent=best()?fmt(best()):"—";hud();}
let priorState="race";function pause(){if(!controlAllowed())return;priorState=state;state="paused";resetInput();$("paused").hidden=false;$("countdown").hidden=true;$("boostfx").classList.remove("on");}
function resume(){initAudio();if(state!=="paused")return;state=priorState;$("paused").hidden=true;$("countdown").hidden=state!=="countdown";}
function finish(){state="results";resetInput();$("countdown").hidden=true;$("boostfx").classList.remove("on");let bonus=relics*.65,final=Math.max(0,time+penalty-bonus),record=!best()||final<best();if(record)saveBest(final);$("resultTag").textContent=record?"NEW LOCAL BEST":"STAGE COMPLETE";$("resultTime").textContent=fmt(final);$("resultRelics").textContent=relics+" / "+RELICS;$("resultBonus").textContent="−"+bonus.toFixed(1)+"s";$("resultSpeed").textContent=Math.round(topSpeed*3.6)+" km/h";$("results").hidden=false;}
$("start").onclick=start;$("retry").onclick=start;$("restart").onclick=start;$("pause").onclick=pause;$("resume").onclick=resume;$("quit").onclick=showMenu;$("home").onclick=showMenu;
$("assist").onclick=()=>{auto=!auto;$("assist").textContent="AUTO THROTTLE "+(auto?"ON":"OFF");$("assist").setAttribute("aria-pressed",auto);$("app").classList.toggle("auto",auto);};$("app").classList.add("auto");
$("sound").onclick=()=>{soundOn=!soundOn;$("sound").textContent="SOUND "+(soundOn?"ON":"OFF");$("sound").setAttribute("aria-pressed",soundOn);if(soundOn)initAudio();};
$("full").onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else {$("full").textContent="USE ADD TO HOME SCREEN";}}catch{$("full").textContent="FULLSCREEN UNAVAILABLE";}};
let audio=null,eng=null,osc2=null,engGain=null,filter=null;function initAudio(){if(!soundOn)return;try{if(!audio){audio=new(window.AudioContext||window.webkitAudioContext)();eng=audio.createOscillator();osc2=audio.createOscillator();engGain=audio.createGain();filter=audio.createBiquadFilter();filter.type="lowpass";eng.type="sawtooth";osc2.type="triangle";eng.connect(filter);osc2.connect(filter);filter.connect(engGain);engGain.connect(audio.destination);engGain.gain.value=0;eng.start();osc2.start();}if(audio.state==="suspended")audio.resume().catch(()=>{});}catch{}}
function chime(freq=700){if(!audio||!soundOn)return;try{let o=audio.createOscillator(),g=audio.createGain();o.type="sine";o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(freq*1.55,audio.currentTime+.12);g.gain.setValueAtTime(.07,audio.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+.29);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+.31);}catch{}}
function audioTick(){if(!audio)return;const t=audio.currentTime,run=state==="race"&&soundOn;eng.frequency.setTargetAtTime(42+speed*2.9,t,.09);osc2.frequency.setTargetAtTime(28+speed*1.45,t,.09);filter.frequency.setTargetAtTime(140+speed*12,t,.09);engGain.gain.setTargetAtTime(run?.035+speed*.0008:0,t,.08);}
function hud(){const fraction=clamp(d/LENGTH,0,1);$("time").textContent=fmt(time+penalty);$("relics").textContent=relics+" / "+RELICS;$("speed").textContent=Math.round(speed*3.6);$("speedBar").style.width=Math.min(100,speed/65*100)+"%";$("nitroBar").style.width=charge+"%";$("charge").textContent=Math.round(charge)+"%";$("progressBar").style.width=fraction*100+"%";$("distance").textContent=Math.round(fraction*100)+"%";$("surface").textContent=Math.abs(offset)>4.4?"SHOULDER":"TARMAC";}
function update(dt){
 if(state==="countdown"){count-=dt;if(count>0)$("countdown").textContent=Math.ceil(count);else{state="race";$("countdown").hidden=true;toast("GO!");chime(520);}return;}
 if(state!=="race")return;
 time+=dt;if(toastTime>0){toastTime-=dt;if(toastTime<=0)$("toast").style.opacity="0";}
 boostTime=Math.max(0,boostTime-dt);
 const input=(controls.right?1:0)-(controls.left?1:0);
 steer=mix(steer,input,ease(13,dt));
 const moving=auto||controls.gas, braking=controls.brake;
 let boosting=(controls.boost&&charge>0&&!braking&&speed>7)||boostTime>0;
 if(controls.boost&&charge>0&&!braking&&speed>7)charge=Math.max(0,charge-24*dt);
 else if(!boosting)charge=Math.min(100,charge+6*dt);
 let top=boosting?64:46, shoulder=Math.abs(offset)>4.45;
 let acc=braking?-24:moving?(boosting?15.7:9.5)*(1-speed/(top+10)):-7;
 if(shoulder)acc-=Math.min(7,speed*.18);
 if(speed>top)acc-= (speed-top)*1.3;
 speed=clamp(speed+acc*dt,0,top+1);
 // Track-relative arcade steering: no motion with centered buttons; speed determines responsiveness.
 let target=steer*(1.1+speed*.095);if(speed<.5)target=0;
 vel=mix(vel,target,ease(input===0?19:10,dt));
 offset+=vel*dt;
 if(Math.abs(offset)>4.82){offset=clamp(offset,-4.82,4.82);vel=0;if(!shoulder)toast("WATCH THE EDGE");speed=Math.max(0,speed-9*dt);}
 let old=d;d+=speed*dt/Math.hypot(1,slope(d));topSpeed=Math.max(topSpeed,speed);
 for(let o of objects){if(o.used||o.d<old-2||o.d>d+2)continue;
 if(Math.abs(offset-o.x)<(o.kind==="hazard"?1.5:o.kind==="pad"?1.25:1.75)){
 o.used=true;if(o.kind==="relic"){relics++;charge=Math.min(100,charge+9);toast("◈ RELIC  −0.65s");chime(820);}
 if(o.kind==="pad"){boostTime=2.1;charge=Math.min(100,charge+24);toast("BOOST PAD");chime(420);}
 if(o.kind==="hazard"){speed*=.48;penalty+=.75;toast("IMPACT  +0.75s");chime(120);}
 }}
 $("boostfx").classList.toggle("on",boosting);if(d>=LENGTH){d=LENGTH;hud();finish();return;}hud();
}
let quality=1,slowFrames=0,fastFrames=0;
function resize(){let r=canvas.getBoundingClientRect(),dpi=Math.min(devicePixelRatio||1,1.35),scale=Math.min(dpi,1400/Math.max(1,r.width),900/Math.max(1,r.height))*quality;canvas.width=Math.max(1,Math.round(r.width*scale));canvas.height=Math.max(1,Math.round(r.height*scale));gl.viewport(0,0,canvas.width,canvas.height);}addEventListener("resize",resize);resize();
function render(dt){
 let menu=state==="menu", pd=menu?7:d,px=menu?1.1:offset;
 const p=frame(pd,px,.02),yaw=-Math.atan(slope(pd))-steer*.16;
 let back=menu?7.2:6.25, height=menu?3.15:2.9;
 let eyeGoal=frame(pd-back,px*.77+(menu?-2.8:0),height), targetGoal=frame(pd+18,px*.42,1.38);
 if(!cam){cam=eyeGoal;camTarget=targetGoal;}else{cam=cam.map((v,i)=>mix(v,eyeGoal[i],ease(9,dt)));camTarget=camTarget.map((v,i)=>mix(v,targetGoal[i],ease(9,dt)));}
 let aspect=canvas.width/canvas.height,fov=aspect<1?1.14:.96;if(state==="race"&&(boostTime>0||(controls.boost&&charge>0&&!controls.brake&&speed>7)))fov+=.07;
 let proj=perspective(fov,aspect,.13,650),vp=mm(proj,lookAt(cam,camTarget));
 gl.clearColor(.57,.72,.76,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);
 gl.useProgram(sky);gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);gl.enableVertexAttribArray(skyLoc);gl.vertexAttribPointer(skyLoc,2,gl.FLOAT,false,0,0);gl.uniform1f(skyAspect,aspect);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.DEPTH_TEST);gl.useProgram(scene);gl.uniformMatrix4fv(uniforms.uVP,false,vp);gl.uniform3fv(uniforms.uEye,cam);let viewDistance=quality<.68?345:quality<.87?490:660;gl.uniform1f(uniforms.uFog,quality<.68?.000019:quality<.87?.000012:.0000068);for(const m of worldMeshes)if(m.k*170<pd+viewDistance&&(m.k+1)*170>pd-45)draw(m);
 for(let o of objects){if(o.used||o.d<pd-28||o.d>pd+390)continue;let p=frame(o.d,o.x,o.kind==="relic"?1.42+.14*Math.sin(clock*4+o.d):.07);draw(o.kind==="relic"?coinMesh:o.kind==="pad"?padMesh:hazardMesh,model(...p,o.kind==="relic"?clock*1.8:-Math.atan(slope(o.d))));}
 draw(shadowMesh,model(...frame(pd,px,.022),yaw));draw(carMesh,model(...p,yaw));
 if(state==="race"&&(boostTime>0||(controls.boost&&charge>0&&!controls.brake&&speed>7))){
 const co=Math.cos(yaw),si=Math.sin(yaw);
 for(const x of [-.76,.76]){let z=2.19;let pos=[p[0]+x*co+z*si,p[1]+.3,p[2]-x*si+z*co];draw(flameMesh,model(...pos,yaw,.86+.18*Math.sin(clock*31+x)));}}
}
let last=performance.now();function loop(now){let raw=(now-last)/1000,dt=clamp(raw,0,.25);last=now;clock+=dt;if(raw>.045){slowFrames++;fastFrames=0;}else if(raw<.021){fastFrames++;slowFrames=Math.max(0,slowFrames-1);}else{slowFrames=Math.max(0,slowFrames-1);fastFrames=0;}if(slowFrames>=5&&quality>.48){quality=Math.max(.48,quality*.80);slowFrames=0;resize();}if(fastFrames>=240&&quality<1){quality=Math.min(1,quality*1.10);fastFrames=0;resize();}try{if(state!=="error"){let left=dt;while(left>0){let step=Math.min(left,.025);update(step);left-=step;}audioTick();render(dt);}}catch(e){console.error(e);state="error";$("error").hidden=false;$("errorText").textContent="The game encountered an error: "+e.message;return;}requestAnimationFrame(loop);}requestAnimationFrame(loop);
})();
