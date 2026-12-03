/* Student W · a small WebGL renderer for the Danube Museum. */
(() => {
  'use strict';

  const PI = Math.PI;
  const TAU = PI * 2;
  const unit = a => {
    const length = Math.hypot(...a) || 1;
    return a.map(value => value / length);
  };
  const sub = (a, b) => a.map((value, i) => value - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function rgb(value) {
    if (Array.isArray(value)) return value.some(x => x > 1) ? value.map(x => x / 255) : value;
    if (typeof value === 'string') {
      let hex = value.replace('#', '');
      if (hex.length === 3) hex = [...hex].map(c => c + c).join('');
      value = parseInt(hex, 16);
    }
    return [(value >> 16 & 255) / 255, (value >> 8 & 255) / 255, (value & 255) / 255];
  }
  const sun = unit([-.83,.39,.39]);
  const material = {plain:0, stone:1, paving:2, wood:3, metal:4, glass:5, glow:6, water:7, grass:8, roof:9, fabric:10, marble:11, plaster:12, lampglass:13, window:14, paper:15, quayslab:16, foliage:17, bark:18, setts:19};
  // Periodic height derivatives from wind-driven capillary waves. Three scales
  // of this original field are advected separately by both rendering paths.
  let riverSurface;
  window.DanubeRiverSurface=function(){
    if(riverSurface)return riverSurface;
    const size=128, mask=size-1, heights=new Float32Array(size*size);
    const pixels=new Uint8Array(size*size*4);
    for(let z=0;z<size;z++)for(let x=0;x<size;x++){
      const u=2*PI*x/size,v=2*PI*z/size;
      const bend=1.29*Math.sin(v+.57*Math.sin(u))+.82*Math.sin(u-2*v);
      const swell=Math.sin(5*u+v+bend);
      const chop=Math.sin(9*u-2*v+1.54*Math.sin(u+v)+.73*Math.sin(2*u+3*v));
      const crossing=Math.sin(4*u+5*v+.88*Math.sin(2*v-u));
      const strength=.83+.17*Math.sin(2*u-v);
      heights[z*size+x]=strength*(.61*swell+.26*chop+.13*crossing);
    }
    for(let z=0;z<size;z++)for(let x=0;x<size;x++){
      const i=z*size+x,k=i*4;
      const dx=heights[z*size+((x+1)&mask)]-heights[z*size+((x-1)&mask)];
      const dz=heights[((z+1)&mask)*size+x]-heights[((z-1)&mask)*size+x];
      pixels[k]=Math.round(Math.max(0,Math.min(255,128+153*dx)));
      pixels[k+1]=Math.round(Math.max(0,Math.min(255,128+203*dz)));
      pixels[k+2]=Math.round(128+119*heights[i]);pixels[k+3]=255;
    }
    return riverSurface={size,pixels};
  };
  function basis(cam) {
    const yaw = cam.yaw || 0, pitch = cam.pitch || 0;
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    return {f:[sy*cp,sp,-cy*cp], r:[cy,0,sy], u:[-sy*sp,cp,cy*sp]};
  }
  function projection(cam, aspect, mirrorY = null) {
    const {f,r,u} = basis(cam);
    const p = [cam.x,cam.y,cam.z], t = 1 / Math.tan((cam.fov || 58)*PI/360);
    const near = .15, far = 320, sz = (far + near)/(far - near);
    const m = new Float32Array(16);
    for (let i = 0; i < 3; i++) {
      m[i*4] = r[i]*t/aspect;
      m[i*4+1] = u[i]*t;
      m[i*4+2] = f[i]*sz;
      m[i*4+3] = f[i];
    }
    m[12] = -dot(r,p)*t/aspect;
    m[13] = -dot(u,p)*t;
    m[14] = -dot(f,p)*sz - 2*near*far/(far-near);
    m[15] = -dot(f,p);
    if (mirrorY !== null) {
      for (let i=0; i<4; i++) {
        m[12+i] += 2*mirrorY*m[4+i];
        m[4+i] *= -1;
      }
    }
    return m;
  }
  function lightMatrix() {
    const right = unit(cross([0,1,0],sun)), up = unit(cross(sun,right));
    const focus = [0,4,-8], scale=1/70, depth=1/125;
    const m = new Float32Array(16);
    for (let i=0;i<3;i++) {
      m[4*i] = right[i]*scale; m[4*i+1] = up[i]*scale; m[4*i+2] = -sun[i]*depth;
    }
    m[12] = -dot(focus,right)*scale; m[13] = -dot(focus,up)*scale;
    m[14] = dot(focus,sun)*depth; m[15] = 1;
    return m;
  }
  function rotate(p, opt) {
    if (!opt.rx && !opt.ry && !opt.rz) return p;
    let [x,y,z] = p;
    if (opt.rx) { const c=Math.cos(opt.rx),s=Math.sin(opt.rx); [y,z]=[c*y-s*z,s*y+c*z]; }
    if (opt.ry) { const c=Math.cos(opt.ry),s=Math.sin(opt.ry); [x,z]=[c*x+s*z,-s*x+c*z]; }
    if (opt.rz) { const c=Math.cos(opt.rz),s=Math.sin(opt.rz); [x,y]=[c*x-s*y,s*x+c*y]; }
    return [x,y,z];
  }

  function makeBuilder(tileSize = 0) {
    const batches = new Map(), lamps = [], uplights=[], contacts=[];
    const uv = [[0,0],[1,0],[1,1],[0,1]];
    function batchFor(o, tileX=0, tileZ=0) {
      const group=o.group || '', water=o.material === 'water', picture=o.picture || '';
      const key=JSON.stringify([group,water,picture,tileX,tileZ]);
      if (!batches.has(key)) batches.set(key,{group,water,picture,vertices:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
      return batches.get(key);
    }
    function mesh(center, col, o) {
      const fixed=(!tileSize||o.group)?batchFor(o):null, color=rgb(col), mat=material[o.material] || 0;
      const colors=o.cornerColors?.map(rgb);
      const pos = p => {
        const q=rotate(p,o); return [center[0]+q[0],center[1]+q[1],center[2]+q[2]];
      };
      function emit(points, normals = null, coords = o.uv || uv) {
        const ps=points.map(pos);
        // The outside and nave span several rooms. Opaque spatial bins can
        // be culled independently, even when grouped into one authored zone.
        const batch=fixed||batchFor(o,
          Math.floor(ps.reduce((sum,p)=>sum+p[0],0)/(ps.length*tileSize)),
          Math.floor(ps.reduce((sum,p)=>sum+p[2],0)/(ps.length*tileSize)));
        const face=unit(cross(sub(ps[1],ps[0]),sub(ps[2],ps[0])));
        const ns=normals ? normals.map(n => unit(rotate(n,o))) : ps.map(()=>face);
        const indices=ps.length === 3 ? [0,1,2] : [0,1,2,0,2,3];
        for (const k of indices) {
          const p=ps[k], n=ns[k], t=coords[k];
          batch.vertices.push(...p,...n,...(colors?.[k]||color),mat,t[0],t[1]);
          for(let i=0;i<3;i++) { batch.min[i]=Math.min(batch.min[i],p[i]); batch.max[i]=Math.max(batch.max[i],p[i]); }
        }
      }
      return emit;
    }
    function box(x,y,z,w,h,d,col,o={}) {
      const e=mesh([x,y,z],col,o);
      const a=w/2,b=h/2,c=d/2;
      e([[-a,-b,c],[a,-b,c],[a,b,c],[-a,b,c]]);
      e([[a,-b,-c],[-a,-b,-c],[-a,b,-c],[a,b,-c]]);
      e([[-a,-b,-c],[-a,-b,c],[-a,b,c],[-a,b,-c]]);
      e([[a,-b,c],[a,-b,-c],[a,b,-c],[a,b,c]]);
      e([[-a,b,c],[a,b,c],[a,b,-c],[-a,b,-c]]);
      e([[-a,-b,-c],[a,-b,-c],[a,-b,c],[-a,-b,c]]);
    }
    function cylinder(x,y,z,r0,r1,h,segments,col,o={}) {
      const e=mesh([x,y,z],col,o), n=Math.max(3,Math.min(96,segments|0));
      const b=h/2, slope=(r0-r1)/(h || 1), top=[0,b,0], bottom=[0,-b,0];
      for(let j=0;j<n;j++) {
        const a=j*TAU/n, b2=(j+1)*TAU/n, c=Math.cos(a), s=Math.sin(a), c2=Math.cos(b2),s2=Math.sin(b2);
        const p0=[r0*c,-b,r0*s],p1=[r0*c2,-b,r0*s2],p2=[r1*c2,b,r1*s2],p3=[r1*c,b,r1*s];
        const n0=[c,slope,s],n1=[c2,slope,s2];
        e([p1,p0,p3,p2],[n1,n0,n0,n1]);
        if (r0) e([bottom,p0,p1]);
        if (r1) e([top,p2,p3]);
      }
    }
    function sphere(x,y,z,rx,ry,rz,col,o={}) {
      const e=mesh([x,y,z],col,o), slices=o.segments || 12, bands=Math.max(4,Math.ceil(slices/2));
      function pt(i,j) {
        const a=i*TAU/slices,b=(j/bands-.5)*PI, cb=Math.cos(b), dx=Math.cos(a)*cb,dy=Math.sin(b),dz=Math.sin(a)*cb;
        return [[rx*dx,ry*dy,rz*dz],[dx/(rx||1),dy/(ry||1),dz/(rz||1)]];
      }
      for(let j=0;j<bands;j++) for(let i=0;i<slices;i++) {
        const v=[pt(i+1,j),pt(i,j),pt(i,j+1),pt(i+1,j+1)];
        e(v.map(k=>k[0]),v.map(k=>k[1]));
      }
    }
    function beam(a,b,r,col,o={}) {
      const axis=unit(sub(b,a)), left=unit(cross(Math.abs(axis[1]) < .9 ? [0,1,0]:[1,0,0],axis)), out=cross(axis,left);
      const e=mesh([0,0,0],col,o), sides=o.segments||6;
      const off=(p,k)=>p.map((v,i)=>v+r*(left[i]*Math.cos(k*TAU/sides)+out[i]*Math.sin(k*TAU/sides)));
      for(let i=0;i<sides;i++) {
        const ap=off(a,i),aq=off(a,i+1),bp=off(b,i),bq=off(b,i+1);
        e([ap,aq,bq,bp]);
        e([a,aq,ap]); e([b,bp,bq]);
      }
    }
    return {
      batches,lamps,uplights,contacts, box,cylinder,sphere,beam,
      contact(x,y,z,rx,rz,strength){
        if(rx>0&&rz>0&&strength>0)contacts.push({p:[x,y,z],rx,rz,strength:Math.min(1,strength)});
      },
      uplight(p,aim,color,radius,angle,strength){
        uplights.push({p:p.slice(),direction:unit(sub(aim,p)),c:rgb(color),radius,
          cosine:Math.cos(angle*PI/180),strength});
      },
      tri(a,b,c,col,o={}){ mesh([0,0,0],col,o)([a,b,c],o.normals||null); },
      quad(a,b,c,d,col,o={}){ mesh([0,0,0],col,o)([a,b,c,d],o.normals||null); },
      lamp(p,color,radius=6,strength=1){ lamps.push({p:p.slice(),c:rgb(color),radius,strength}); }
    };
  }

  const vertex = `
    attribute vec3 aPos, aNormal, aColor;
    attribute float aMaterial;
    attribute vec2 aUV;
    uniform mat4 uVP, uLight;
    uniform vec3 uPivot;
    uniform vec2 uTurn;
    varying vec3 vP,vN,vColor,vShadow;
    varying vec2 vUV;
    varying float vMat;
    void main(){
      mat2 door=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x);
      vP=aPos; vP.xz=uPivot.xz+door*(aPos.xz-uPivot.xz);
      vN=aNormal; vN.xz=door*aNormal.xz;
      vMat=aMaterial; vColor=aColor; vUV=aUV;
      vShadow=(uLight*vec4(vP,1.)).xyz*.5+.5;
      gl_Position=uVP*vec4(vP,1.);
    }`;
  const atmospheric = `
    const vec3 sunDir=vec3(-.833,.390,.391);
    float rand2(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      return fract((q.x+q.y)*q.z);
    }
    float noise2(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(rand2(i),rand2(i+vec2(1,0)),f.x),
                 mix(rand2(i+vec2(0,1)),rand2(i+vec2(1)),f.x),f.y);
    }
    vec2 swirl(vec2 p){return mat2(.83,.56,-.56,.83)*p;}
    float cloudField(vec2 p) {
      float n=noise2(p)*.54;
      p=swirl(p)*2.04+4.2; n+=noise2(p)*.26;
      p=swirl(p)*2.05+2.9; n+=noise2(p)*.13;
      return n+.07*noise2(swirl(p)*2.09+5.9);
    }
    vec3 skyGradient(vec3 d){
      float h=max(0.,d.y),west=max(0.,dot(d,normalize(vec3(-.91,.055,.36))));
      vec3 horizon=mix(vec3(.37,.23,.60),vec3(.78,.44,.67),pow(west,2.8));
      vec3 upper=mix(vec3(.045,.022,.17),vec3(.19,.073,.34),west*.50);
      return mix(upper,horizon,exp(-6.40*h));
    }
    vec3 atmosphere(vec3 d){
      float y=clamp(d.y,0.,1.);
      vec3 s=normalize(vec3(-.91,.055,.36));
      float towards=max(0.,dot(d,s));
      vec3 c=skyGradient(d);
      // Advected cloud streets follow their horizontal wind axis around the
      // shore. Compress the deck at the horizon without a pinwheel singularity.
      float across=dot(d.xz,vec2(.42,.908)),along=dot(d.xz,vec2(-.908,.42));
      vec2 deckUV=vec2(across*(2.56+.71/(y+.61))+.91*along,
        9.1*(1.-exp(-2.22*y))+.61*along+.32*across);
      vec2 p=deckUV+vec2(3.23,8.72);
      float warp=noise2(p*.49+5.7);
      float deck=cloudField(p+vec2(.77*warp,noise2(p*.31+7.13)*.52));
      float cloud=smoothstep(.475,.714,deck)*smoothstep(.012,.17,y);
      float underside=smoothstep(.52,.73,deck);
      float western=pow(towards,2.4);
      vec3 shade=mix(vec3(.28,.14,.48),vec3(.68,.35,.63),western);
      shade*=1.-.16*underside;
      c=mix(c,shade,cloud*.49);
      float rim=smoothstep(.441,.526,deck)*(1.-smoothstep(.526,.632,deck));
      c+=rim*western*.038*vec3(1.,.72,.48);
      // Thin higher ice streaks sit above broken, lower cloud in the west.
      vec2 cirrus=deckUV*vec2(.71,1.92)+vec2(14.8,3.5);
      float curl=noise2(cirrus*.37);
      float wisps=smoothstep(.54,.79,.70*noise2(cirrus+curl*1.6)+.30*noise2(cirrus*2.3));
      c=mix(c,mix(vec3(.47,.32,.71),vec3(.83,.53,.78),western),wisps*(1.-cloud)*.13*smoothstep(.035,.27,y));
      c+=vec3(.158,.106,.052)*pow(towards,52.)+vec3(.65,.50,.35)*smoothstep(.999960,.999990,towards);
      // Star lattice and a tilted, luminous celestial band. No mathematical theorem is encoded by this ornament.
      vec3 n=normalize(d);vec2 st=vec2(atan(n.z,n.x),asin(clamp(n.y,-1.,1.)))*420.;
      vec2 id=floor(st),uv=fract(st)-.5;float hsh=rand2(id);float star=step(.985,hsh)*exp(-dot(uv,uv)*68.);
      float ribbon=exp(-pow(dot(n,normalize(vec3(.26,.91,.33)))-.34,2.)*110.);
      float fine=cloudField(st*.024+vec2(9.,3.));
      c+=vec3(.32,.12,.52)*ribbon*(.28+.72*fine)*smoothstep(.01,.14,y);
      c+=vec3(.81,.69,1.)*star*smoothstep(.015,.12,y)*.85;
      return clamp(c,0.,1.);
    }
  `;
  const fragment = `
    precision highp float;
    varying vec3 vP,vN,vColor,vShadow;
    varying vec2 vUV;
    varying float vMat;
    uniform vec3 uEye;
    uniform float uTime,uUseShadow,uIsReflection,uWaterY,uRealWater,uHasPicture;
    uniform vec2 uSize;
    uniform vec4 uLampPos[8],uLampColor[8],uUpPos[3],uUpCone[3],uUpColor[3];
    uniform float uFinish,uPolish,uContact,uHall;
    uniform mat4 uFloorVP,uWaterVP;
    uniform vec3 uLook,uSide,uTop;
    uniform vec2 uLens;
    uniform sampler2D uContactDepth,uFloorReflection,uWeatherReflection,uFootprints;
    uniform vec4 uFootRect;
    uniform sampler2D uDepth,uMirror,uPicture,uRiverSurface;
    `+atmospheric+`
    float depthTest(vec2 pos,float testDepth){
      vec2 enc=texture2D(uDepth,pos).rg; return step(testDepth,enc.r+enc.g/255.);
    }
    float visibility(vec3 n){
      if(uUseShadow<.5 || vShadow.x<.002 || vShadow.y<.002 || vShadow.x>.998 || vShadow.y>.998 || vShadow.z<0. || vShadow.z>1.) return 1.;
      float depth=vShadow.z-(.00085+.00145*min(3.,1./max(.17,abs(dot(n,sunDir)))));
      // Smooth the discrete samples themselves. Averaging translated binary
      // tests leaves world-sized squares on paving beneath sparse crowns.
      if(uFinish>.5&&uHall<.5&&n.y>.55){
        const float resolution=1536.;
        vec2 q=vShadow.xy*resolution, f=fract(q), centre=(floor(q)+.5)/resolution;
        vec2 left=.5*(1.-f)*(1.-f),mid=.5+f-f*f,right=.5*f*f;
        vec2 dx=vec2(1./resolution,0.),dy=dx.yx;
        return dot(vec3(depthTest(centre-dx-dy,depth),depthTest(centre-dy,depth),depthTest(centre+dx-dy,depth)),vec3(left.x,mid.x,right.x))*left.y+
          dot(vec3(depthTest(centre-dx,depth),depthTest(centre,depth),depthTest(centre+dx,depth)),vec3(left.x,mid.x,right.x))*mid.y+
          dot(vec3(depthTest(centre-dx+dy,depth),depthTest(centre+dy,depth),depthTest(centre+dx+dy,depth)),vec3(left.x,mid.x,right.x))*right.y;
      }
      vec2 t=vec2(.00075);
      return .25*(depthTest(vShadow.xy+t,depth)+depthTest(vShadow.xy-t,depth)+
          depthTest(vShadow.xy+vec2(t.x,-t.y),depth)+depthTest(vShadow.xy+vec2(-t.x,t.y),depth));
    }
    float edge(float a){
      float d=min(fract(a),1.-fract(a));
      #ifdef MUSEUM_DERIVATIVES
      float width=clamp(fwidth(a)*.65,.004,.22);
      return (1.-smoothstep(.015-width,.015+width,d))*min(1.,.032/width);
      #else
      return 1.-smoothstep(.004,.05,d);
      #endif
    }
    vec3 displayRGB(vec3 rgb){
      // A soft filmic shoulder in linear light preserves colour in the lit canopy.
      rgb=max(rgb,vec3(0.));
      return pow(clamp(rgb*(2.51*rgb+.03)/(rgb*(2.43*rgb+.59)+.14),0.,1.),vec3(.45455));
    }
    vec3 lambertF0(vec3 base, bool metallic) {
      return metallic ? mix(vec3(.12),base,.83) : vec3(.039);
    }
    float glossLobe(vec3 n, vec3 light, vec3 view, float rough){
      vec3 h=normalize(light+view);
      float nh=max(0.,dot(n,h)),nv=max(.045,dot(n,view)),nl=max(.001,dot(n,light));
      float a=max(.045,rough*rough),a2=a*a;
      float den=nh*nh*(a2-1.)+1.,k=(rough+1.)*(rough+1.)*.125;
      return min(15.,a2/(3.14159*den*den*(nv*(1.-k)+k)*(nl*(1.-k)+k)*4.));
    }
    float viewOcclusion(vec3 n){
      if(uContact<.5)return 1.;
      float z=max(.2,dot(vP-uEye,uLook)), reach=.85;
      vec2 uv=gl_FragCoord.xy/uSize, unitOffset=vec2(1./uLens.x,1./uLens.y)*.5;
      vec2 off=unitOffset*min(.33,reach/z);
      float occ=0.;
      for(int s=0;s<6;s++){
        float a=float(s)*1.04719755+.37;
        vec2 at=uv+off*vec2(cos(a),sin(a))*(.68+.30*mod(float(s),2.));
        vec2 val=texture2D(uContactDepth,clamp(at,.001,.999)).rg;
        float depth=(val.r+val.g/255.)*230.;
        vec3 p=uEye+depth*(uLook+(at.x*2.-1.)*uLens.x*uSide+(at.y*2.-1.)*uLens.y*uTop);
        vec3 delta=p-vP;
        float lengthD=max(.002,length(delta));
        occ+=max(0.,dot(n,delta)/lengthD-.095)*(1.-smoothstep(.10,reach*1.42,lengthD));
      }
      return max(.57,1.-occ*.22);
    }
    vec3 finishedMaterial(vec3 normal,vec3 eye,vec3 albedo,float m,float detail){
      float hall=uHall*smoothstep(-20.5,-18.8,vP.z);
      bool stone=m>.5&&m<1.5, paving=m>1.5&&m<2.5, wood=m>2.5&&m<3.5;
      bool metal=m>3.5&&m<4.5,glass=m>4.5&&m<5.5, glow=m>5.5&&m<6.5;
      bool roof=m>8.5&&m<9.5,marble=m>10.5&&m<11.5,plaster=m>11.5&&m<12.5;
      bool fixture=m>12.5&&m<13.5,window=m>13.5&&m<14.5;
      bool flag=m>15.5&&m<16.5,blade=m>16.5&&m<17.5,bark=m>17.5&&m<18.5;
      bool stoneSurface=stone||paving||marble||plaster||flag;
      vec3 n=normal;
      if(dot(n,eye)<0.)n=-n;
      vec2 p=abs(n.y)>.69?vP.xz : abs(n.x)>abs(n.z)?vP.zy:vP.xy;
      float grain=noise2(p*3.27+.37);
      float rough=metal?.29:glass?.115:wood?.43:marble?.205:paving?.39:.65;
      if(stoneSurface) {
        vec2 blocks=p/(paving?vec2(1.68,.82):vec2(2.45,.68));
        blocks.x+=mod(floor(blocks.y),2.)*.50;
        float joint=max(edge(blocks.x),edge(blocks.y)),cut=(stone||paving)?1.:0.;
        float layer=noise2(p*vec2(.8,2.3)+1.41);
        float fleck=noise2(p*18.7)*.034+noise2(p*7.4)*.045;
        float bedding=sin(4.1*p.y+1.2*p.x+layer*4.0)*.028;
        float vein=1.-smoothstep(.012,.095,abs(layer+noise2(p*4.3)*.14-.54));
        float variation=(rand2(floor(blocks))-.5)*cut*(paving?.105:.069);
        albedo*=1.+variation+detail*(fleck-.038+bedding-joint*cut*.16-vein*(marble?.115:.027));
        rough+=.11*(grain-.5);
        #ifdef MUSEUM_DERIVATIVES
        float height=(grain*.0018+fleck*.008+layer*.003-joint*.0017*cut)*detail;
        vec3 dx=dFdx(vP),dy=dFdy(vP),rz=cross(dy,n),ry=cross(n,dx);
        float det=dot(dx,rz);
        n=normalize(n-(dFdx(height)*rz+dFdy(height)*ry)*(sign(det)/max(abs(det),1.e-6)));
        #endif
      }
      bool setts=m>18.5&&m<19.5;
      if(setts){
        float course=floor(vP.z/.124);
        float shift=mod(course,2.)*.5+(rand2(vec2(course,18.8))-.5)*.20;
        vec2 cell=vec2(vP.x/.198+shift,vP.z/.124);
        vec2 f=fract(cell), rim=min(f,1.-f)*vec2(.198,.124);
        float seam=min(rim.x,rim.y);
        float aa=.0016;
        #ifdef MUSEUM_DERIVATIVES
        aa=clamp(.55*max(fwidth(vP.x),fwidth(vP.z)),.0016,.025);
        #endif
        float visible=1.-smoothstep(.008,.035,aa);
        float joint=(1.-smoothstep(.001,.0048+aa,seam))*visible;
        float block=(rand2(floor(cell)+4.3)-.5)*visible;
        albedo*=1.+block*.145-joint*.235+.052*(grain-.5);
        rough=.73+.12*block-.12*noise2(vP.xz*.39);
        n=normalize(n+vec3(.015*block,0.,.012*(grain-.5)));
      }
      float wet=0.;
      if(flag){
        // Rain darkens the micropores close to a joint. The centre stays
        // honed; large irregular patches survive at grazing viewing angles.
        vec2 slabUV=vec2(fract(vUV.x),vUV.y);
        float seed=floor(vUV.x*.5);
        float border=min(min(slabUV.x,1.-slabUV.x),min(slabUV.y,1.-slabUV.y));
        float wick=1.-smoothstep(.002,.059+.028*grain,border);
        vec2 strata=vec2(vP.x*.72+vP.z*.29,vP.z*1.51-vP.x*.17);
        float deformation=noise2(strata*.73+20.8);
        float sediment=noise2(vec2(strata.x*.28,strata.y*2.1)+deformation*.6);
        float seam=1.-smoothstep(.010,.061,abs(sediment-.53));
        float drainage=noise2(vP.xz*vec2(.27,.34)+.59*deformation);
        float drying=smoothstep(.32,.81,drainage+.11*grain);
        wet=min(1.,.08+.63*drying+.30*wick);
        albedo*=1.-.115*wet-.044*wick;
        albedo=mix(albedo,albedo*vec3(.94,.95,.98),seam*.63*detail);
        albedo*=1.+.063*(sediment-.5);
        // Sparsely distributed stylolites follow the individual quarried cut.
        // They terminate at the joint, unlike the contiguous moisture field.
        float strataKey=rand2(vec2(seed,12.56));
        if(strataKey>.47){
          vec2 cutUV=mod(seed,2.)>.5?slabUV.yx:slabUV;
          float oval=.20+.54*strataKey+.074*sin(4.8*cutUV.x+seed)+.061*noise2(vec2(11.4*cutUV.x,seed));
          float ridge=abs(cutUV.y-oval);
          float width=.0032;
          #ifdef MUSEUM_DERIVATIVES
          width=max(width,fwidth(ridge)*.88);
          #endif
          float trace=(1.-smoothstep(.001,width+.007,ridge))*min(1.,.009/width);
          float broken=smoothstep(.36,.68,noise2(vec2(5.7*cutUV.x,seed+7.6)));
          albedo*=1.-trace*broken*.18*detail;
        }
        rough=mix(.59,.27,wet);
      }
      if(bark){
        vec2 barkUV=abs(n.x)>abs(n.z)?vP.zy:vP.xy;
        float fissure=noise2(barkUV*vec2(39.,3.8)+noise2(barkUV*vec2(7.7,2.1))*.79);
        float ridge=smoothstep(.39,.68,fissure);
        albedo*=mix(vec3(.78,.79,.77),vec3(1.06,1.04,1.01),ridge);
        rough=.93;
      }
      if(wood){
        float curve=p.y*19.+noise2(vec2(p.x*.65,p.y*1.5))*3.5;
        albedo*=1.+detail*(sin(curve)*.078+sin(curve*3.57)*.026);
      }
      if(roof){
        vec2 roofGrid=p*vec2(2.4,3.);
        roofGrid.x+=.5*mod(floor(roofGrid.y),2.);
        albedo*=1.+(rand2(floor(roofGrid))-.5)*.085-detail*max(edge(roofGrid.x),edge(roofGrid.y))*.10;
      }
      bool foliage=(m>7.5&&m<8.5)||blade;
      if(foliage) {
        float cluster=noise2(vP.xz*3.6+vP.y*2.27);
        float leaf=noise2(p*12.3+1.7*cluster);
        albedo*=.87+.17*cluster+.09*leaf;
        if(vP.y>.45&&!blade) albedo*=vec3(.87,1.,.93)*mix(.89,1.06,n.y*.5+.5);
        if(!blade&&n.y>.80){
          float cover=noise2(vP.xz*vec2(.42,.76)+noise2(vP.xz*.13));
          float dry=smoothstep(.49,.82,cover);
          albedo=mix(albedo,albedo*vec3(1.19,1.045,.88),dry*.70);
          albedo*=.94+.12*cover;
        }
        rough=.96;
      }
      if(blade){
        // Thin leaves transmit dusky green through both faces. Local folding
        // supplied by the botanic meshes carries each real midrib highlight.
        float through=.5+.5*abs(n.y);
        float luminance=dot(albedo,vec3(.26,.57,.17));
        albedo=mix(albedo,vec3(luminance),.16)*mix(vec3(.99,.96,.95),vec3(1.035,.985,1.01),through);
        rough=.66;
      }
      if(metal)albedo*=1.+detail*(grain-.5)*.073;
      float nv=max(.01,dot(n,eye)), nl=max(0.,dot(n,sunDir)),sky=n.y*.5+.5;
      float vis=visibility(n);
      float contact=viewOcclusion(n),baseContact=0.;
      if(uHall<.5&&vP.y<3.20&&uFootRect.z>0.){
        vec2 at=(vP.xz-uFootRect.xy)*uFootRect.zw;
        if(all(greaterThan(at,vec2(0.)))&&all(lessThan(at,vec2(1.)))){
          vec3 ao=texture2D(uFootprints,at).rgb;
          float higher=ao.g*(1.-smoothstep(.02,.27,abs(vP.y-ao.b*6.)));
          baseContact=max(higher,ao.r*(1.-smoothstep(.015,.42,vP.y)));
          contact*=1.-.78*baseContact;
        }
      }
      float footing=mix(.78,1.,smoothstep(-.02,.74,vP.y));
      float shadowTint=mix(.90,1.,vis);
      vec3 base=pow(max(albedo,vec3(.004)),vec3(2.20));
      vec3 F0=blade?vec3(.025,.024,.019):foliage?vec3(.008):lambertF0(base,metal);
      vec3 ambient=mix(vec3(.040,.020,.078),vec3(.165,.085,.36),sky);
      ambient=mix(ambient,vec3(.29,.255,.230)*(.54+.46*sky),hall);
      vec3 sunIrradiance=mix(vec3(.255,.185,.147),vec3(.86,.69,.51),hall);
      float riverLight=(1.-smoothstep(-18.8,-6.5,vP.z))*hall;
      ambient=mix(ambient,vec3(.23,.15,.36)*(.58+.42*sky),riverLight);
      sunIrradiance=mix(sunIrradiance,vec3(.29,.30,.35),riverLight*.73);
      // The sealed nave vault receives bounced light from its lamps.
      // Sunlight reaching an outside roof cannot directly strike its soffit.
      if(hall>.5&&vP.y>5.05&&n.y<-.10) vis*=.06;
      vec3 irradiance=ambient*contact*footing*shadowTint+sunIrradiance*nl*(.06+.94*vis);
      if(blade){
        float transmitted=max(0.,dot(-n,sunDir));
        irradiance+=mix(vec3(.031,.036,.043),vec3(.081,.076,.042),transmitted);
        irradiance+=vec3(.027,.028,.021)*(1.-nv)*(1.-nv);
      } else if(foliage)irradiance+=vec3(.012,.035,.018)*(1.-nv)*(1.-nv);
      vec3 specular=F0*sunIrradiance*glossLobe(n,sunDir,eye,rough)*nl*vis;
      float radianceHalo=0.;
      if(uHall<.5){
        for(int s=0;s<3;s++){
          vec3 towards=uUpPos[s].xyz-vP;
          float rr=uUpPos[s].w,dist2=dot(towards,towards);
          if(dist2<rr*rr){
            vec3 l=towards*inversesqrt(max(.002,dist2));
            float axis=dot(-l,uUpCone[s].xyz);
            float cone=smoothstep(uUpCone[s].w,mix(uUpCone[s].w,1.,.70),axis);
            float cutoff=1.-dist2/(rr*rr);
            vec3 e=uUpColor[s].rgb*(cone*cutoff*cutoff/(1.+dist2*.115));
            float nlspot=max(0.,dot(n,l));
            irradiance+=e*(.075+.925*nlspot);
            specular+=e*F0*glossLobe(n,l,eye,rough)*nlspot;
          }
        }
      }
      // The covered threshold is also a broad luminous surface. Diffuse
      // reflected light from its ceiling gently bridges the individual sconces.
      if(hall<.5){
        vec3 can=vec3(0.,4.05,12.65)-vP;
        float spread=dot(can.xz/vec2(4.2,6.15),can.xz/vec2(4.2,6.15));
        float vertical=smoothstep(-.65,.3,can.y);
        float spill=exp2(-1.75*spread)*vertical;
        irradiance+=vec3(1.44,.70,.34)*spill*(.13+.87*max(dot(n,normalize(can)),0.))*mix(.54,1.,max(0.,n.y));
      }
      for(int i=0;i<8;i++){
        vec3 toLight=uLampPos[i].xyz-vP;
        float ds2=max(.012,dot(toLight,toLight)),d=sqrt(ds2), radius=max(.01,uLampPos[i].w);
        vec3 l=toLight/d;
        float windowMask=max(0.,1.-pow(min(d/radius,1.),4.));
        float atten=mix(2.87,3.65,hall)*windowMask*windowMask/(1.+ds2*.53);
        // Interior sources only spill through the entrance, not solid masonry.
        if(hall<.5&&uLampColor[i].a<0.) atten*=.10+.75*(1.-smoothstep(.95,2.20,abs(vP.x)))*(1.-smoothstep(10.20,12.15,vP.z));
        vec3 emission=uLampColor[i].rgb*atten*mix(vec3(1.15,.81,.58),vec3(1.),hall);
        float inFront=dot(toLight,eye);
        float offset=length(toLight-eye*inFront);
        float nearRay=exp2(-8.0*offset*offset)+.16*exp2(-1.9*offset*offset);
        radianceHalo+=nearRay*smoothstep(-.20,.20,inFront)*step(.15,radius)*smoothstep(.20,1.1,dot(uLampPos[i].xyz-uEye,-eye));
        float cosL=max(0.,dot(n,l));
        if(blade)irradiance+=emission*vec3(.245,.255,.16)*(.20+.80*max(0.,dot(-n,l)));
        irradiance+=emission*(cosL+.055);
        specular+=emission*F0*glossLobe(n,l,eye,rough)*cosL;
      }
      vec3 linearRGB=base*irradiance*(metal?.52:1.)*(1.-.17*baseContact)+specular;
      vec3 r=reflect(-eye,n);
      float fresnel=pow(1.-nv,5.);
      if(metal||glass) {
        vec3 env=mix(vec3(.23,.22,.20),skyGradient(r),smoothstep(-.05,.38,r.y));
        env=mix(env,vec3(.70,.57,.41),hall*.28);
        vec3 reflection=pow(env,vec3(2.20));
        if(metal)linearRGB+=reflection*mix(F0,vec3(.92),fresnel)*(.48+.28*contact);
        else {
          linearRGB=mix(base*irradiance*.64,reflection,.25+.66*fresnel);
          // Oblique panes pick up the blue sky through the bronze canopy,
          // while the central glass reflects softer light from the entrance.
          if(hall<.5&&n.y<-.53&&vP.y>3.7&&vP.y<5.2&&vP.z>10.2&&vP.z<15.8&&abs(vP.x)<4.1){
            vec3 outsideSky=pow(skyGradient(normalize(vec3(r.x,.42,r.z))),vec3(2.2));
            linearRGB=mix(linearRGB*.66,base*outsideSky+.40*reflection,.30+.27*fresnel);
          }
        }
      }
      vec3 c=displayRGB(linearRGB);
      if((paving||marble||flag)&&n.y>.93&&vP.y>-.10&&vP.y<.34&&uPolish>.5){
        vec4 projected=uFloorVP*vec4(vP,1.);
        vec2 uv=projected.xy/projected.w*.5+.5;
        vec2 spread=(marble?.0031:flag?mix(.008,.0031,wet):.0061)*(1.+(grain-.5)*.50)*vec2(.7,1.);
        vec3 reflectRGB;
        if(flag) reflectRGB=texture2D(uWeatherReflection,clamp(uv+n.xz*.008,.001,.999)).rgb;
        else {
          reflectRGB=texture2D(uFloorReflection,clamp(uv,.001,.999)).rgb*.36;
          reflectRGB+=texture2D(uFloorReflection,clamp(uv+spread,.001,.999)).rgb*.19;
          reflectRGB+=texture2D(uFloorReflection,clamp(uv-spread,.001,.999)).rgb*.19;
          reflectRGB+=texture2D(uFloorReflection,clamp(uv+vec2(-spread.x,spread.y),.001,.999)).rgb*.13;
          reflectRGB+=texture2D(uFloorReflection,clamp(uv+vec2(spread.x,-spread.y),.001,.999)).rgb*.13;
        }
        float amount=(marble?.09:.018)+(marble?.47:.16)*pow(1.-nv,2.8);
        if(flag){
          float portal=(1.-smoothstep(2.65,8.1,abs(vP.x)))*(1.-smoothstep(17.9,26.1,vP.z));
          amount=.005+.018*wet+mix(.038,.125,portal)*(.58+wet)*pow(1.-nv,3.1);
        }
        amount*=1.-.44*baseContact;
        float inside=smoothstep(0.,.035,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        c=mix(c,reflectRGB*mix(vec3(1.),albedo,.13),amount*inside);
      }
      if(glow||window||fixture){
        vec3 rgb=pow(albedo,vec3(2.2));
        float changes=window?.83+.20*noise2(p*.77):1.;
        float strength=fixture?2.6:window?1.00:1.28;
        if(window&&hall<.5){
          float blind=mix(.62,1.00,noise2(vec2(floor(vP.x*.28),6.15)));
          strength*=blind;
          rgb*=mix(vec3(1.01,.83,.64),vec3(1.),smoothstep(0.,5.,abs(vP.x))*.42);
        }
        c=displayRGB(rgb*strength*changes)*vec3(1.03,.985,.905);
        if(window&&uHall<.5&&abs(n.y)<.4&&vP.y<6.3&&abs(vP.x)>4.2){
          vec3 rPane=reflect(-eye,n);
          float flank=smoothstep(.06,.67,abs(rPane.x));
          c=mix(c,skyGradient(normalize(vec3(rPane.x,.25+rPane.y*.24,rPane.z))),
            .031+.085*flank+.18*pow(1.-nv,3.));
        }
        if(fixture)c+=vec3(.065,.055,.045)*pow(nv,2.);
      }
      c+=vec3(.145,.087,.038)*min(1.15,radianceHalo)*mix(1.,.46,hall);
      if(uHasPicture>.5)c=texture2D(uPicture,vUV).rgb*(.85+.14*sky);
      return c;
    }
    void main(){
      if(uIsReflection>.5 && vP.y < uWaterY+.075) discard;
      vec3 n=normalize(vN), eye=normalize(uEye-vP), base=vColor;
      float dist=length(uEye-vP), detail=1.-smoothstep(12.,53.,dist), m=vMat;
      float hash=noise2(vP.xz*7.+vP.y*4.);
      if(m>6.5 && m<7.5) {
        vec2 p=vP.xz;
        vec2 uv1=fract((p+uTime*vec2(-.13,.26))*vec2(.047,.032));
        vec2 uv2=fract((mat2(.954,.30,-.30,.954)*p+vec2(1.7,-2.6)+uTime*vec2(-.22,.15))*vec2(.112,.068));
        vec3 broad=texture2D(uRiverSurface,uv1).rgb-.5;
        vec3 fine=texture2D(uRiverSurface,uv2).rgb-.5;
        float nearWaves=1.-smoothstep(28.,142.,dist);
        vec2 uv3=fract(vec2(.278*p.x+.083*p.y,.219*p.y-.047*p.x)+uTime*vec2(-.041,.033));
        vec3 wavelet=texture2D(uRiverSurface,uv3).rgb-.5;
        float shortFetch=1.-smoothstep(18.,68.,dist);
        vec2 slope=vec2(.19,.21)*broad.rg+vec2(.112,.14)*fine.rg*(.15+.85*nearWaves)+wavelet.rg*.092*shortFetch;
        vec3 wn=normalize(vec3(slope.x,1.,slope.y));
        vec3 refl=reflect(-eye,wn);
        vec3 env=skyGradient(refl);
        if(uRealWater>.5){
          vec4 at=uWaterVP*vec4(vP,1.);
          vec2 uv=at.xy/at.w*.5+.5;
          vec2 deflect=vec2(dot(slope,uSide.xz)*.125,dot(slope,uLook.xz)*.215);
          uv+=deflect*(.49+.51*nearWaves);
          vec2 blur=vec2(.0016,.007+.004*(1.-nearWaves));
          vec3 bank=texture2D(uMirror,clamp(uv,.001,.999)).rgb*.38;
          bank+=(texture2D(uMirror,clamp(uv+blur,.001,.999)).rgb+texture2D(uMirror,clamp(uv-blur,.001,.999)).rgb)*.23;
          bank+=(texture2D(uMirror,clamp(uv+2.1*blur,.001,.999)).rgb+texture2D(uMirror,clamp(uv-2.1*blur,.001,.999)).rgb)*.08;
          float inside=smoothstep(0.,.032,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
          env=mix(env,bank,inside);
        }
        float grazing=1.-abs(dot(eye,wn));
        float fres=.27+.47*pow(grazing,3.1);
        vec3 body=base*vec3(.48,.55,.58);
        float tilt=dot(slope,vec2(-.91,.36));
        float current=broad.b*.025+fine.b*.025*nearWaves+(.041*wavelet.b+.285*tilt)*shortFetch;
        vec3 c=mix(body,env,fres)+vec3(.76,.92,1.)*current;
        // A facet can scatter a warm highlight only where its reflected view
        // actually contains light. A shaded bank cannot emit a solar stripe.
        float source=dot(env,vec3(.23,.62,.15));
        float towards=pow(max(0.,dot(refl,normalize(vec3(-.91,.055,.36)))),158.);
        float glint=towards*smoothstep(.43,.79,source)*(.18+.82*smoothstep(-.17,.44,fine.b));
        c+=vec3(.102,.078,.043)*glint;
        gl_FragColor=vec4(c,1.);return;
      }
      if(uFinish>.5) {
        vec3 c=finishedMaterial(n,eye,base,m,detail);
        vec3 haze=skyGradient(normalize(vP-uEye));
        c=mix(c,haze,smoothstep(42.,238.,dist)*.69);
        gl_FragColor=vec4(clamp(c,0.,1.),1.);return;
      }
      vec2 plane=abs(n.y)>.65?vP.xz: (abs(n.x)>abs(n.z)?vec2(vP.z,vP.y):vP.xy);
      if(m>.5 && m<2.5){
        bool paving=m>1.5;
        vec2 tile=plane/(paving?vec2(1.60,.88):vec2(2.15,.61));
        tile.x+=mod(floor(tile.y),2.)*.5;
        float joint=max(edge(tile.x),edge(tile.y));
        float grain=noise2(plane*1.6)*.042+hash*.012;
        base*=1.+detail*(grain-.025-joint*(paving?.19:.105));
      }
      if(m>2.5 && m<3.5){
        float grain=sin(plane.y*35.+2.7*sin(plane.x*1.6)+noise2(plane*2.)*1.7);
        base*=1.+detail*(grain*.055+hash*.036);
      }
      if(m>7.5 && m<8.5) base*=.91+.20*noise2(vP.xz*2.);
      if(m>8.5 && m<9.5) base*=1.-detail*.1*edge(plane.x*2.4);
      float vis=visibility(n);
      float ndl=max(dot(n,sunDir),0.);
      float upward=n.y*.5+.5;
      vec3 ambient=mix(vec3(.50,.44,.40),vec3(.73,.77,.82),upward);
      vec3 lit=ambient+vec3(.47,.32,.16)*ndl*(.25+.75*vis);
      vec3 shine=vec3(0.);
      bool metal=m>3.5 && m<4.5, glass=m>4.5 && m<5.5;
      vec3 halfway=normalize(eye+sunDir);
      float spec=pow(max(0.,dot(n,halfway)),metal?34.:glass?62.:17.);
      shine+=vec3(1.,.83,.56)*spec*vis*(metal?.46:glass?.52:.032);
      for(int i=0;i<4;i++){
        vec3 dv=uLampPos[i].xyz-vP; float distanceToLight=max(.002,length(dv));
        float att=max(0.,1.-distanceToLight/max(.01,uLampPos[i].w)); att*=att;
        float cosLight=max(dot(n,dv/distanceToLight),0.);
        lit+=uLampColor[i].rgb*(att*(.19+.81*cosLight));
        if(metal||glass) shine+=uLampColor[i].rgb*att*.36*pow(max(0.,dot(n,normalize(eye+dv/distanceToLight))),31.);
      }
      vec3 c=base*lit+shine;
      if(metal || glass){
        vec3 reflected=reflect(-eye,n);
        vec3 env=mix(vec3(.28,.25,.19),vec3(.75,.76,.68),smoothstep(-.3,.7,reflected.y));
        float fresnel=pow(1.-abs(dot(n,eye)),2.);
        if(glass) c=mix(c,env,.15+.27*fresnel);
        else c+=env*(.07+.12*fresnel);
      }
      if(m>5.5 && m<6.5) c=base*1.12+vec3(.10,.065,.015);
      if(m>12.5&&m<14.5) c=displayRGB(pow(base,vec3(2.2))*(m<13.5?2.4:1.05));
      if(uHasPicture>.5) c=texture2D(uPicture,vUV).rgb*(.83+.17*upward);
      vec3 haze=mix(vec3(.35,.24,.53),vec3(.65,.40,.58),max(0.,dot(-eye,normalize(vec3(-1.,0.,.3)))));
      c=mix(c,haze,smoothstep(39.,253.,dist)*.77);
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`;
  const skyVertex=`
    attribute vec2 aSky; varying vec2 vScreen;
    void main(){vScreen=aSky;gl_Position=vec4(aSky,.99999,1.);}
  `;
  const blurVertex=`
    attribute vec2 aSky;varying vec2 sampleUV;
    void main(){sampleUV=aSky*.5+.5;gl_Position=vec4(aSky,0.,1.);}`;
  const blurFragment=`
    precision mediump float;varying vec2 sampleUV;
    uniform sampler2D uSource;uniform vec2 uStep;
    void main(){
      vec3 c=texture2D(uSource,sampleUV).rgb*.227027;
      c+=(texture2D(uSource,sampleUV+1.384615*uStep).rgb+texture2D(uSource,sampleUV-1.384615*uStep).rgb)*.316216;
      c+=(texture2D(uSource,sampleUV+3.230769*uStep).rgb+texture2D(uSource,sampleUV-3.230769*uStep).rgb)*.070270;
      gl_FragColor=vec4(c,1.);
    }`;
  const skyFragment=`
    precision highp float; varying vec2 vScreen;
    uniform vec3 uRight,uUp,uForward;
    uniform vec2 uTan; uniform float uFlip;
    `+atmospheric+`
    void main(){
      vec3 d=normalize(uForward+uRight*uTan.x*vScreen.x+uUp*uTan.y*vScreen.y);
      d.y*=uFlip; gl_FragColor=vec4(atmosphere(d),1.);
    }`;
  const depthVertex=`
    attribute vec3 aPos;
    uniform mat4 uVP;
    uniform vec3 uPivot;
    uniform vec2 uTurn;
    varying float vDepth;
    void main(){
      vec3 p=aPos;
      p.xz=uPivot.xz+mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x)*(p.xz-uPivot.xz);
      gl_Position=uVP*vec4(p,1.);vDepth=gl_Position.w;
    }`;
  const depthFragment=`
    precision highp float;
    varying float vDepth;
    void main(){
      float z=clamp(vDepth/230.,0.,1.);
      gl_FragColor=vec4(floor(z*255.)/255.,fract(z*255.),0.,1.);
    }`;
  const shadowVertex=`
    attribute vec3 aPos; uniform mat4 uLight;
    void main(){gl_Position=uLight*vec4(aPos,1.);}
  `;
  const shadowFragment=`
    precision highp float;
    void main(){float d=gl_FragCoord.z;
      gl_FragColor=vec4(floor(d*255.)/255.,fract(d*255.),0.,1.);}
  `;

  window.DanubeGeometry = function (build,tileSize=0) {
    const builder=makeBuilder(tileSize);
    build(builder);
    return {batches:builder.batches,lamps:builder.lamps,uplights:builder.uplights,contacts:builder.contacts};
  };

  window.DanubeRenderer = function (canvas) {
    const gl=canvas.getContext('webgl',{
      alpha:false,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance'
    });
    if (!gl) throw new Error('WebGL is unavailable');
    const vertexStride=48, assets=[], programs=[], buffers=[], textures=[], framebuffers=[], renderbuffers=[];
    function program(vs,fs,attributes,uniforms){
      const result=gl.createProgram(), shaders=[];
      for(const [type,text] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
        const shader=gl.createShader(type);
        gl.shaderSource(shader,text); gl.compileShader(shader);
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
          const log=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw new Error('Museum shader: '+log);
        }
        gl.attachShader(result,shader);shaders.push(shader);
      }
      gl.linkProgram(result);shaders.forEach(shader=>gl.deleteShader(shader));
      if(!gl.getProgramParameter(result,gl.LINK_STATUS)) throw new Error('Museum program: '+gl.getProgramInfoLog(result));
      const entry={id:result};programs.push(result);
      attributes.forEach(k=>entry[k]=gl.getAttribLocation(result,k));
      uniforms.forEach(k=>entry[k]=gl.getUniformLocation(result,k));
      return entry;
    }
    const materialShader = gl.getExtension('OES_standard_derivatives')
      ? '#extension GL_OES_standard_derivatives : enable\n#define MUSEUM_DERIVATIVES\n' + fragment : fragment;
    const scene=program(vertex,materialShader,['aPos','aNormal','aColor','aMaterial','aUV'],
      ['uVP','uLight','uPivot','uTurn','uEye','uWaterVP','uRiverSurface','uTime','uDepth','uMirror','uPicture','uUseShadow',
       'uFinish','uHall','uFootprints','uFootRect','uPolish','uWeatherReflection','uFloorReflection','uContact','uFloorVP','uContactDepth','uLook','uSide','uTop','uLens','uIsReflection','uWaterY','uRealWater','uHasPicture','uSize','uLampPos[0]','uLampColor[0]','uUpPos[0]','uUpCone[0]','uUpColor[0]']);
    const blur=program(blurVertex,blurFragment,['aSky'],['uSource','uStep']);
    const sky=program(skyVertex,skyFragment,['aSky'],['uRight','uUp','uForward','uTan','uFlip']);
    const contact=program(depthVertex,depthFragment,['aPos'],['uVP','uTurn','uPivot']);
    const shadow=program(shadowVertex,shadowFragment,['aPos'],['uLight']);
    const maxAttrib=gl.getParameter(gl.MAX_VERTEX_ATTRIBS);
    function resetAttributes(){ for(let i=0;i<maxAttrib;i++) gl.disableVertexAttribArray(i); }
    function attribute(index,size,stride,offset){
      gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,size,gl.FLOAT,false,stride,offset);
    }
    function buffer(data) {
      const id=gl.createBuffer();buffers.push(id);gl.bindBuffer(gl.ARRAY_BUFFER,id);
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return id;
    }
    const skyBuffer=buffer(new Float32Array([-1,-1,3,-1,-1,3]));
    function texture(filter) {
      const id=gl.createTexture();textures.push(id);gl.bindTexture(gl.TEXTURE_2D,id);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
      return id;
    }
    const riverNormals=texture(gl.LINEAR), waves=window.DanubeRiverSurface();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,waves.size,waves.size,0,gl.RGBA,gl.UNSIGNED_BYTE,waves.pixels);
    const white=texture(gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    const arts=new Map();
    function setArtwork(name,image) {
      if (!image || !image.width || ('complete' in image && !image.complete)) return false;
      const id=arts.get(name) || texture(gl.LINEAR);
      gl.bindTexture(gl.TEXTURE_2D,id);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      try {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        arts.set(name,id);floorTime=-Infinity;lastReflection=-Infinity;
      } finally { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); }
      return true;
    }
    function resizeTarget(target,w,h) {
      if(target.w===w && target.h===h) return;
      gl.bindTexture(gl.TEXTURE_2D,target.tex);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.bindRenderbuffer(gl.RENDERBUFFER,target.z);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,target.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target.tex,0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,target.z);
      target.ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      target.w=w;target.h=h;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    function newTarget(w,h,filter) {
      const target={tex:texture(filter),z:gl.createRenderbuffer(),fb:gl.createFramebuffer()};
      renderbuffers.push(target.z);framebuffers.push(target.fb);
      resizeTarget(target,w,h);return target;
    }
    const shadowMap=newTarget(1536,1536,gl.NEAREST), mirror=newTarget(16,16,gl.LINEAR);
    const floorReflection=newTarget(16,16,gl.LINEAR),contactDepth=newTarget(16,16,gl.NEAREST);
    const blurRow=newTarget(16,16,gl.LINEAR), weatherReflection=newTarget(16,16,gl.LINEAR);
    let weatherReady=false;
    let floorVP=new Float32Array(16), waterVP=new Float32Array(16), floorTime=-Infinity;
    let floorPose='',waterPose='';
    const light=lightMatrix(), zoneNames=new Set(), lamps=[];
    const upPos=new Float32Array(12),upCone=new Float32Array(12),upColor=new Float32Array(12);
    let upCount=0;
    const footprints=texture(gl.LINEAR), footRect=new Float32Array([0,0,0,0]), feet=[];
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    // Bake metric contact ellipses into an atlas once when an authored zone
    // is installed. Static accents need one texture sample, even on low mode.
    function updateFootprints(next) {
      if(!next.length)return;
      feet.push(...next);
      const minX=Math.min(...feet.map(f=>f.p[0]-f.rx))-.12,maxX=Math.max(...feet.map(f=>f.p[0]+f.rx))+.12;
      const minZ=Math.min(...feet.map(f=>f.p[2]-f.rz))-.12,maxZ=Math.max(...feet.map(f=>f.p[2]+f.rz))+.12;
      const w=Math.min(1536,Math.max(16,Math.ceil((maxX-minX)*19)));
      const h=Math.min(1024,Math.max(16,Math.ceil((maxZ-minZ)*19)));
      const sx=w/(maxX-minX),sz=h/(maxZ-minZ), pixels=new Uint8Array(w*h*4);
      for(const {p,rx,rz,strength} of feet){
        const cx=(p[0]-minX)*sx,cz=(p[2]-minZ)*sz,rw=rx*sx,rh=rz*sz;
        const rise=p[1]>.42,channel=rise?1:0;
        for(let z=Math.max(0,Math.floor(cz-rh));z<Math.min(h,cz+rh);z++){
          for(let x=Math.max(0,Math.floor(cx-rw));x<Math.min(w,cx+rw);x++){
            const d=((x+.5-cx)/rw)**2+((z+.5-cz)/rh)**2;
            if(d>=1)continue;
            const edge=Math.max(0,(Math.sqrt(d)-.22)/.78);
            const k=4*(z*w+x),gain=Math.round(255*strength*(1-edge*edge*(3-2*edge)));
            if(gain<=pixels[k+channel])continue;
            pixels[k+channel]=gain;
            if(rise)pixels[k+2]=Math.round(255*Math.min(1,p[1]/6));
          }
        }
      }
      footRect.set([minX,minZ,1/(maxX-minX),1/(maxZ-minZ)]);
      gl.bindTexture(gl.TEXTURE_2D,footprints);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    }
    const stats={zones:0,triangles:0,drawCalls:0,visibleTriangles:0,pixels:0,backend:'WebGL',quality:'high'};
    let shadowsDirty=true,waterY=null, lastReflection=-Infinity;
    const waterBounds=[];
    function addZone(key,build) {
      if(zoneNames.has(key)) return;
      const layout=window.DanubeGeometry(build,(key==='outside'||key==='exterior'||key==='foyer')?18:0);
      for(const item of layout.batches.values()) {
        if(!item.vertices.length) continue;
        const count=item.vertices.length/12;
        const gpu=buffer(new Float32Array(item.vertices));
        const center=item.min.map((v,i)=>(v+item.max[i])/2),radius=Math.hypot(...sub(item.max,center));
        const half=item.max.map((v,i)=>(v-item.min[i])/2);
        assets.push({gpu,count,group:item.group,picture:item.picture,water:item.water,key,center,half,radius});
        if(item.water){
          waterBounds.push(assets[assets.length-1]);
          if(waterY===null)waterY=item.max[1];
        }
        stats.triangles+=count/3;
      }
      updateFootprints(layout.contacts);
      lamps.push(...layout.lamps.map(lamp=>({...lamp,outside:key==='outside'||key==='exterior'})));
      for(const spot of layout.uplights){
        if(upCount===3)break;
        const k=4*upCount++;
        upPos.set([...spot.p,spot.radius],k);
        upCone.set([...spot.direction,spot.cosine],k);
        upColor.set(spot.c.map(v=>Math.pow(v,2.2)*spot.strength),k);
      }
      zoneNames.add(key);stats.zones=zoneNames.size;shadowsDirty=true;
      floorTime=-Infinity;lastReflection=-Infinity;
    }
    function setSculpture(key,build,channel="kinetic") {
      for(let i=assets.length-1;i>=0;i--)if(assets[i].kinetic===channel){const a=assets.splice(i,1)[0];stats.triangles-=a.count/3;gl.deleteBuffer(a.gpu);const j=buffers.indexOf(a.gpu);if(j>=0)buffers.splice(j,1);}
      if(!build)return;
      const layout=window.DanubeGeometry(build,0);
      for(const item of layout.batches.values())if(item.vertices.length){const count=item.vertices.length/12,gpu=buffer(new Float32Array(item.vertices)),center=item.min.map((v,i)=>(v+item.max[i])/2),half=item.max.map((v,i)=>(v-item.min[i])/2);assets.push({gpu,count,group:'',picture:'',water:false,key,center,half,radius:Math.hypot(...half),kinetic:channel});stats.triangles+=count/3;}
    }
    function bakeShadows() {
      if(!shadowMap.ok) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER,shadowMap.fb);gl.viewport(0,0,shadowMap.w,shadowMap.h);
      gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadow.id);resetAttributes();gl.uniformMatrix4fv(shadow.uLight,false,light);
      gl.enable(gl.DEPTH_TEST);
      for(const a of assets){
        // Animated door leaves must not leave a fixed silhouette behind them.
        if(a.kinetic || a.group || a.water || a.picture) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER,a.gpu);attribute(shadow.aPos,3,vertexStride,0);
        gl.drawArrays(gl.TRIANGLES,0,a.count);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);shadowsDirty=false;
    }
    function skyPass(camera,aspect,isMirror) {
      const b=basis(camera), t=Math.tan((camera.fov||58)*PI/360);
      gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.useProgram(sky.id);resetAttributes();
      gl.uniform3fv(sky.uForward,b.f);gl.uniform3fv(sky.uUp,b.u);gl.uniform3fv(sky.uRight,b.r);
      gl.uniform2f(sky.uTan,t*aspect,t);gl.uniform1f(sky.uFlip,isMirror?-1:1);
      gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);attribute(sky.aSky,2,0,0);gl.drawArrays(gl.TRIANGLES,0,3);
      gl.depthMask(true);
    }
    function roughReflection(){
      // A low-resolution separable convolution broadens reflected forms on
      // damp, honed limestone. Indoor marble keeps its existing reflection.
      const w=Math.max(36,Math.round(floorReflection.w*.63)),h=Math.max(26,Math.round(floorReflection.h*.63));
      resizeTarget(blurRow,w,h);resizeTarget(weatherReflection,w,h);
      weatherReady=blurRow.ok&&weatherReflection.ok;
      if(!weatherReady)return;
      gl.useProgram(blur.id);resetAttributes();gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
      gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);attribute(blur.aSky,2,0,0);
      gl.uniform1i(blur.uSource,0);
      for(const [target,source,dx,dy] of [[blurRow,floorReflection,2.6/w,0],[weatherReflection,blurRow,0,1.8/h]]){
        gl.bindFramebuffer(gl.FRAMEBUFFER,target.fb);gl.viewport(0,0,w,h);
        bindTexture(0,source.tex);gl.uniform2f(blur.uStep,dx,dy);gl.drawArrays(gl.TRIANGLES,0,3);
      }
      gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
    }
    function bindTexture(channel,id){
      gl.activeTexture(gl.TEXTURE0+channel);gl.bindTexture(gl.TEXTURE_2D,id);
    }
    const lampPos=new Float32Array(32),lampColors=new Float32Array(32);
    function selectLamps(eye) {
      lampPos.fill(0);lampColors.fill(0);
      const best=lamps.map(lamp=>({lamp,d:Math.hypot(...sub(lamp.p,eye))-lamp.radius*.35})).sort((a,b)=>a.d-b.d).slice(0,8);
      best.forEach(({lamp},i)=>{
        lampPos.set([...lamp.p,lamp.radius],i*4);
        lampColors.set([...lamp.c.map(v=>v*lamp.strength),lamp.outside?1:-1],i*4);
      });
    }
    function frustum(camera, aspect, reflected) {
      const b=basis(camera), tanY=Math.tan((camera.fov||58)*PI/360);
      const tanX=tanY*aspect;
      const planes=[b.f,
        b.f.map((v,i)=>v*tanX+b.r[i]), b.f.map((v,i)=>v*tanX-b.r[i]),
        b.f.map((v,i)=>v*tanY+b.u[i]), b.f.map((v,i)=>v*tanY-b.u[i])];
      if(reflected) planes.forEach(n=>n[1]*=-1);
      return planes;
    }
    function intersectsView(batch,eye,planes) {
      const d=sub(batch.center,eye);
      // A moving leaf can swing beyond its rest-pose bounding box.
      if(batch.group) return planes.every(n=>dot(d,n)>-batch.radius*Math.hypot(...n)-4.);
      return planes.every(n=>dot(d,n)+dot(batch.half,n.map(Math.abs))>=-.15);
    }
    function doorUniforms(program,batch,world) {
      const door=world?.doors?.[batch.group];
      const angle=door?.angle || 0, pivot=door?.pivot || [0,0,0];
      gl.uniform2f(program.uTurn,Math.cos(angle),Math.sin(angle));gl.uniform3fv(program.uPivot,pivot);
    }
    function depthPass(camera,world,w,h){
      resizeTarget(contactDepth,Math.max(32,Math.ceil(w*.48)),Math.max(32,Math.ceil(h*.48)));
      if(!contactDepth.ok)return;
      gl.bindFramebuffer(gl.FRAMEBUFFER,contactDepth.fb);gl.viewport(0,0,contactDepth.w,contactDepth.h);
      gl.clearColor(1,1,1,1);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      gl.useProgram(contact.id);gl.enable(gl.DEPTH_TEST);resetAttributes();
      gl.uniformMatrix4fv(contact.uVP,false,projection(camera,w/h));
      const eye=[camera.x,camera.y,camera.z],planes=frustum(camera,w/h,false);
      for(const a of assets){
        if(a.water||!intersectsView(a,eye,planes))continue;
        doorUniforms(contact,a,world);
        gl.bindBuffer(gl.ARRAY_BUFFER,a.gpu);attribute(contact.aPos,3,vertexStride,0);
        gl.drawArrays(gl.TRIANGLES,0,a.count);
      }
    }
    function draw(camera,world,high,time,reflectionHeight,w,h) {
      const isMirror=reflectionHeight!==null;
      gl.viewport(0,0,w,h);gl.clear(gl.DEPTH_BUFFER_BIT);
      const eye=[camera.x,camera.y,camera.z], planes=frustum(camera,w/h,isMirror);
      if(isMirror) eye[1]=2*reflectionHeight-eye[1];
      gl.useProgram(scene.id);resetAttributes();
      gl.uniformMatrix4fv(scene.uVP,false,projection(camera,w/h,reflectionHeight));
      gl.uniformMatrix4fv(scene.uLight,false,light);gl.uniform3fv(scene.uEye,eye);
      gl.uniform1f(scene.uTime,time % 4000); gl.uniform2f(scene.uSize,w,h);
      gl.uniform1f(scene.uUseShadow,high && shadowMap.ok ? 1:0);
      gl.uniform1f(scene.uRealWater,high&&mirror.ok&&lastReflection!==-Infinity&&!isMirror?1:0);
      gl.uniformMatrix4fv(scene.uWaterVP,false,waterVP);
      gl.uniform1f(scene.uIsReflection,isMirror?1:0);gl.uniform1f(scene.uWaterY,reflectionHeight||0);
      const observer=basis(camera), t=Math.tan((camera.fov||58)*PI/360);
      gl.uniform3fv(scene.uLook,observer.f);gl.uniform3fv(scene.uTop,observer.u);gl.uniform3fv(scene.uSide,observer.r);
      gl.uniform2f(scene.uLens,w/h*t,t);
      const inFinishZone=world?.location==='exterior'||world?.location==='foyer';
      const allowPolish=inFinishZone&&high&&!isMirror&&floorReflection.ok&&floorTime!==-Infinity;
      const allowContact=inFinishZone&&high&&!isMirror&&contactDepth.ok;
      gl.uniform1f(scene.uPolish,allowPolish?1:0);
      gl.uniform1f(scene.uContact,allowContact?1:0);
      gl.uniformMatrix4fv(scene.uFloorVP,false,floorVP);
      bindTexture(7,riverNormals);gl.uniform1i(scene.uRiverSurface,7);
      bindTexture(5,footprints);gl.uniform1i(scene.uFootprints,5);gl.uniform4fv(scene.uFootRect,footRect);
      const glassyCourt=world?.location==='exterior'&&weatherReady?weatherReflection.tex:floorReflection.tex;
      bindTexture(6,allowPolish?glassyCourt:white);gl.uniform1i(scene.uWeatherReflection,6);
      bindTexture(3,allowPolish?floorReflection.tex:white);gl.uniform1i(scene.uFloorReflection,3);
      bindTexture(4,allowContact?contactDepth.tex:white);gl.uniform1i(scene.uContactDepth,4);
      gl.uniform4fv(scene['uLampPos[0]'],lampPos);gl.uniform4fv(scene['uLampColor[0]'],lampColors);
      gl.uniform4fv(scene['uUpPos[0]'],upPos);gl.uniform4fv(scene['uUpCone[0]'],upCone);
      gl.uniform4fv(scene['uUpColor[0]'],upColor);
      bindTexture(0,shadowMap.ok?shadowMap.tex:white);gl.uniform1i(scene.uDepth,0);
      bindTexture(1,isMirror || !mirror.ok ? white:mirror.tex);gl.uniform1i(scene.uMirror,1);
      gl.uniform1i(scene.uPicture,2);
      for (const a of assets){
        if((isMirror && a.water) || !intersectsView(a,eye,planes)) continue;
        doorUniforms(scene,a,world);
        gl.uniform1f(scene.uFinish,a.key==='outside'||a.key==='exterior'||a.key==='foyer'?1:0);
        gl.uniform1f(scene.uHall,a.key==='foyer'?1:0);
        const pic=arts.get(a.picture);
        gl.uniform1f(scene.uHasPicture,pic?1:0);
        bindTexture(2,pic||white);
        gl.bindBuffer(gl.ARRAY_BUFFER,a.gpu);
        attribute(scene.aPos,3,vertexStride,0);attribute(scene.aNormal,3,vertexStride,12);
        attribute(scene.aColor,3,vertexStride,24);attribute(scene.aMaterial,1,vertexStride,36);
        attribute(scene.aUV,2,vertexStride,40);
        gl.drawArrays(gl.TRIANGLES,0,a.count);
        stats.drawCalls++;if(!isMirror) stats.visibleTriangles+=a.count/3;
      }
      // Sky only shades background pixels after the opaque depth test.
      skyPass(camera,w/h,isMirror);
    }
    function render(camera,world,quality,time=0){
      const high=quality !== 'low', cw=canvas.clientWidth || 800,ch=canvas.clientHeight || 500;
      const pixelRatio=Math.min(window.devicePixelRatio || 1,high?1.4:.82,Math.sqrt((high?1550000:435000)/(cw*ch)));
      const w=Math.max(2,Math.round(cw*pixelRatio)),h=Math.max(2,Math.round(ch*pixelRatio));
      if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;lastReflection=-Infinity;floorTime=-Infinity;}
      stats.width=w;stats.height=h;stats.pixels=w*h;stats.quality=high?'high':'low';stats.drawCalls=0;stats.visibleTriangles=0;
      gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);
      if(high && shadowsDirty) bakeShadows();
      selectLamps([camera.x,camera.y,camera.z]);
      // Reduced motion freezes only animated water, not the spatial mirrors.
      const pose=time===0?[camera.x,camera.y,camera.z,camera.yaw,camera.pitch,camera.fov,
        ...Object.values(world?.doors||{}).map(door=>door.angle)].join(','):'';
      // Only the quay, river-facing foyer and observatory need a river render.
      const waterfront=world?.location==='exterior'||world?.location==='foyer'||world?.location==='observatory';
      const refreshWater=high&&waterfront&&waterY!==null&&(time-lastReflection>.16||time<lastReflection||pose!==waterPose);
      const waterPlanes=refreshWater&&frustum(camera,w/h,false);
      if(waterPlanes&&waterBounds.some(a=>intersectsView(a,[camera.x,camera.y,camera.z],waterPlanes))){
        resizeTarget(mirror,Math.max(64,Math.round(w*.42)),Math.max(48,Math.round(h*.42)));
        if(mirror.ok){
          gl.bindFramebuffer(gl.FRAMEBUFFER,mirror.fb);
          draw(camera,world,high,time,waterY,mirror.w,mirror.h);
          waterVP=projection(camera,w/h);
        }
        lastReflection=time;waterPose=pose;
      }
      const finishedFloor=world?.location==='exterior'||world?.location==='foyer';
      if(high&&finishedFloor&&(time-floorTime>.18||time<floorTime||pose!==floorPose)){
        resizeTarget(floorReflection,Math.max(80,Math.round(w*.42)),Math.max(60,Math.round(h*.42)));
        if(floorReflection.ok){
          gl.bindFramebuffer(gl.FRAMEBUFFER,floorReflection.fb);
          draw(camera,world,high,time,.025,floorReflection.w,floorReflection.h);
          floorVP=projection(camera,w/h);
          if(world?.location==='exterior')roughReflection();
        }
        floorTime=time;floorPose=pose;
      }
      if(high&&finishedFloor)depthPass(camera,world,w,h);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);draw(camera,world,high,time,null,w,h);
    }
    function project(p,camera) {
      const w=canvas.clientWidth || 1,h=canvas.clientHeight || 1;
      const d=sub(p,[camera.x,camera.y,camera.z]), b=basis(camera),depth=dot(d,b.f),t=Math.tan((camera.fov||58)*PI/360);
      return {x:w/2+dot(d,b.r)*h/(2*t*depth),y:h/2-dot(d,b.u)*h/(2*t*depth),depth};
    }
    function rayFromScreen(x,y,camera){
      const w=canvas.clientWidth || 1,h=canvas.clientHeight || 1,t=Math.tan((camera.fov||58)*PI/360),b=basis(camera);
      const sx=(2*x-w)*t/h, sy=(h-2*y)*t/h;
      return {origin:[camera.x,camera.y,camera.z],direction:unit(b.f.map((v,i)=>v+b.r[i]*sx+b.u[i]*sy))};
    }
    function dispose() {
      programs.forEach(id=>gl.deleteProgram(id));buffers.forEach(id=>gl.deleteBuffer(id));
      textures.forEach(id=>gl.deleteTexture(id));framebuffers.forEach(id=>gl.deleteFramebuffer(id));
      renderbuffers.forEach(id=>gl.deleteRenderbuffer(id));assets.length=0;lamps.length=0;arts.clear();
    }
    return {addZone,setSculpture,render,project,rayFromScreen,setArtwork,stats,dispose};
  };
})();
