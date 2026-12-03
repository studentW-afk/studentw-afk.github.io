/* A local triangle rasterizer for visitors whose browser cannot create a GPU context. */
(() => {
  'use strict';
  const NEAR = 0.075;
  const FAR = 320;
  const clampByte = x => x < 0 ? 0 : x > 255 ? 255 : x | 0;
  const pack = (r,g,b) => (0xff000000 | (clampByte(b)<<16) | (clampByte(g)<<8) | clampByte(r)) >>> 0;
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));

  const wave=new Float32Array(2048), noise=new Float32Array(128*128);
  let seed=8173;
  for(let i=0;i<noise.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise[i]=seed/4294967296;
    if(i<wave.length)wave[i]=Math.sin(i*Math.PI/1024);
  }
  const sin=x=>wave[(x*325.9493|0)&2047];
  function field(x,y){
    const ix=Math.floor(x),iy=Math.floor(y),a=(iy&127)*128,b=((iy+1)&127)*128,j=ix&127,k=(ix+1)&127;
    let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
    return (noise[a+j]+fx*(noise[a+k]-noise[a+j]))*(1-fy)+(noise[b+j]+fx*(noise[b+k]-noise[b+j]))*fy;
  }

  // Three authored exterior finishes have distinct lighting requirements.
  const SLAB=16, LEAF=17, BARK=18, SETTS=19;
  function crownDensity(batches){
    const cells=new Map(),scale=2.3;
    const cell=(x,y,z)=>((x&2047)<<20)|((z&2047)<<9)|(y&511);
    for(const batch of batches.values()){
      const v=batch.vertices;
      for(let i=0;i<v.length;i+=36){
        if(v[i+9]!==LEAF)continue;
        const x=(v[i]+v[i+12]+v[i+24])/3,y=(v[i+1]+v[i+13]+v[i+25])/3,z=(v[i+2]+v[i+14]+v[i+26])/3;
        const ax=v[i+12]-v[i],ay=v[i+13]-v[i+1],az=v[i+14]-v[i+2];
        const bx=v[i+24]-v[i],by=v[i+25]-v[i+1],bz=v[i+26]-v[i+2];
        const leafArea=.5*Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx);
        const key=cell(Math.floor(x*scale),Math.floor(y*scale),Math.floor(z*scale));
        cells.set(key,(cells.get(key)||0)+leafArea);
      }
    }
    return (x,y,z)=>{
      const ix=Math.floor(x*scale),iy=Math.floor(y*scale),iz=Math.floor(z*scale);
      // Leaf area above the point estimates shelter while retaining crown gaps.
      return Math.min(1,(cells.get(cell(ix,iy,iz))||0)*.72+(cells.get(cell(ix,iy+1,iz))||0)*1.65+
        (cells.get(cell(ix-1,iy+1,iz))||0)*.68+(cells.get(cell(ix,iy+2,iz))||0)*.54);
    };
  }
  function groundContacts(contacts){
    // Bake short-range contact shadows once. Geometric sun shadows still
    // contribute independently, including shadows from the same planter.
    const scale=6,x0=-36,z0=-40,width=744,height=786,texture=new Uint8Array(width*height);
    for(const c of contacts||[]){
      const [cx,cy,cz]=c.p;
      if(cy>.5||c.rx<=0||c.rz<=0)continue;
      const ix=Math.max(0,Math.floor((cx-c.rx-x0)*scale)),iz=Math.max(0,Math.floor((cz-c.rz-z0)*scale));
      const endX=Math.min(width-1,Math.ceil((cx+c.rx-x0)*scale)),endZ=Math.min(height-1,Math.ceil((cz+c.rz-z0)*scale));
      for(let j=iz;j<=endZ;j++)for(let i=ix;i<=endX;i++){
        const d=((x0+(i+.5)/scale-cx)/c.rx)**2+((z0+(j+.5)/scale-cz)/c.rz)**2;
        if(d>=1)continue;
        const value=clamp(c.strength,0,1)*(1-d)**2*114,index=j*width+i;
        texture[index]=Math.max(texture[index],value);
      }
    }
    return (x,z)=>{
      const u=(x-x0)*scale-.5,v=(z-z0)*scale-.5;
      if(u<0 || v<0 || u>=width-1 || v>=height-1)return 1;
      const ix=u|0,iy=v|0,fx=u-ix,fy=v-iy,k=iy*width+ix;
      return 1-((texture[k]*(1-fx)+texture[k+1]*fx)*(1-fy)+(texture[k+width]*(1-fx)+texture[k+width+1]*fx)*fy)/255;
    };
  }

  function lens(camera) {
    const sy=Math.sin(camera.yaw), cy=Math.cos(camera.yaw), sp=Math.sin(camera.pitch), cp=Math.cos(camera.pitch);
    return {right:[cy,0,sy], up:[-sy*sp,cp,cy*sp], forward:[sy*cp,sp,-cy*cp], tan:Math.tan((camera.fov || 58)*Math.PI/360)};
  }

  const tone=new Uint8Array(1024), falloff=new Float32Array(1024), directed=new Float32Array(1024);
  for(let i=0;i<1024;i++){
    const excess=Math.max(0,i-214), radius=Math.sqrt(i/1023);
    tone[i]=i<214?i:214+excess/(1+excess/41);
    falloff[i]=(1-radius)**2;
    directed[i]=falloff[i]/Math.max(.015,radius);
  }
  const expose=(r,g,b)=>pack(tone[clamp(r|0,0,1023)],tone[clamp(g|0,0,1023)],tone[clamp(b|0,0,1023)]);
  function faceColor(src, i, nx,ny,nz,x,y,z, lamps,indoor,shelter) {
    const sun=Math.max(0,-.833*nx+.39*ny+.391*nz), sky=ny*.5+.5;
    const direct=indoor?.30:1;
    let lr=.38+.25*sky+.38*sun*direct, lg=.31+.23*sky+.255*sun*direct, lb=.52+.34*sky+.15*sun*direct;
    if(indoor){lr*=.92;lg*=.87;lb*=.79;}
    const mat=src[i+9];
    if(mat===LEAF){
      const back=Math.max(0,.833*nx-.39*ny-.391*nz);
      const open=1-.29*shelter;
      lr=(lr+.20*back)*open;lg=(lg+.30*back+.06)*open;lb=(lb+.09*back)*open;
    }
    for (const light of lamps) {
      const dx=light.p[0]-x,dy=light.p[1]-y,dz=light.p[2]-z, ds=dx*dx+dy*dy+dz*dz;
      if(ds>=light.radius*light.radius) continue;
      const d=Math.sqrt(ds), att=(1-d/light.radius)**2 * light.strength;
      const factor=att*(.15+.75*Math.max(0,(dx*nx+dy*ny+dz*nz)/Math.max(d,.001)));
      lr+=light.c[0]*factor; lg+=light.c[1]*factor; lb+=light.c[2]*factor;
    }
    let r=src[i+6]*lr, g=src[i+7]*lg, b=src[i+8]*lb;
    if(mat===13) return pack(240+src[i+6]*15,175+src[i+7]*67,110+src[i+8]*97);
    if(mat===14) return pack(35+src[i+6]*218,16+src[i+7]*223,8+src[i+8]*215);
    if(mat===6) return pack(255*(src[i+6]*1.07+.06),255*(src[i+7]*1.07+.045),255*(src[i+8]*1.08+.01));
    if(mat===4) {r+=.063;g+=.060;b+=.049;}
    if(mat===5) {r=r*.83+.12;g=g*.85+.13;b=b*.88+.135;}
    if(mat===7) {r=src[i+6]*.62;g=src[i+7]*.68;b=src[i+8]*.73;}
    // Saturated amber bulbs retain a warm distinction from the stone they light.
    return lamps.length?expose(r*255,g*255,b*255):pack(r*255,g*255,b*255);
  }

  // A lamp's depth normal to a flat surface is constant. The remaining two
  // coordinates can therefore recover smooth pools of light between vertices,
  // including on the two very large triangles of a sandstone floor.
  function lightPatch(s,i,n,axis,lamps){
    const mat=s[i+9];
    if(!lamps.length || mat===6 || mat===7 || mat===13 || mat===14) return null;
    const bounds=[s.slice(i,i+3),s.slice(i,i+3)];
    for(let j=1;j<3;j++) for(let k=0;k<3;k++){
      bounds[0][k]=Math.min(bounds[0][k],s[i+j*12+k]);bounds[1][k]=Math.max(bounds[1][k],s[i+j*12+k]);
    }
    if(Math.max(...bounds[1].map((v,k)=>v-bounds[0][k]))<1.35) return null;
    const u=axis===0?2:0, v=axis===1?2:1, projected=[];
    for(const light of lamps){
      let dist2=0;
      for(let k=0;k<3;k++){const off=light.p[k]-clamp(light.p[k],bounds[0][k],bounds[1][k]);dist2+=off*off;}
      if(dist2>=light.radius**2)continue;
      const offset=(light.p[0]-s[i])*n[0]+(light.p[1]-s[i+1])*n[1]+(light.p[2]-s[i+2])*n[2];
      if(Math.abs(offset)>=light.radius)continue;
      projected.push({u:light.p[u]-offset*n[u],v:light.p[v]-offset*n[v],offset2:offset*offset,
        scale:1023/(light.radius**2), incidence:Math.max(0,offset)/light.radius,
        r:light.c[0]*light.strength*s[i+6]*255,g:light.c[1]*light.strength*s[i+7]*255,b:light.c[2]*light.strength*s[i+8]*255});
    }
    return projected.length?{u:n[u]/n[axis],v:n[v]/n[axis],lamps:projected}:null;
  }

  // Each chunk has its own compact position index and one frustum test. UVs stay
  // per corner so gables and adjoining framed illustrations can share vertices.
  function compile(batch, lamps, indoor,density) {
    const chunks=new Map(), s=batch.vertices;
    for(let i=0;i<s.length;i+=36){
      const cx=(s[i]+s[i+12]+s[i+24])/3, cy=(s[i+1]+s[i+13]+s[i+25])/3, cz=(s[i+2]+s[i+14]+s[i+26])/3;
      const key=Math.floor(cx/7)+','+Math.floor(cy/8)+','+Math.floor(cz/7)+(s[i+9]===LEAF?'l':'');
      let chunk=chunks.get(key);
      if(!chunk){
        chunk={pos:[],indices:[],color:[],mat:[],level:[],wall:[],patch:[],uv:[],map:new Map(),min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
        chunks.set(key,chunk);
      }
      const mat=s[i+9], ax=Math.abs(s[i+3]), ay=Math.abs(s[i+4]), az=Math.abs(s[i+5]);
      for(let k=0;k<3;k++){
        const b=i+k*12,x=s[b],y=s[b+1],z=s[b+2];
        const point=Math.round(x*100000)+','+Math.round(y*100000)+','+Math.round(z*100000);
        let index=chunk.map.get(point);
        if(index===undefined) {
          index=chunk.pos.length/3;chunk.map.set(point,index);chunk.pos.push(x,y,z);
          for(let a=0;a<3;a++){chunk.min[a]=Math.min(chunk.min[a],s[b+a]);chunk.max[a]=Math.max(chunk.max[a],s[b+a]);}
        }
        chunk.indices.push(index);
        if(batch.picture) chunk.uv.push(s[b+10],s[b+11]);
        else if(ay>ax && ay>az) chunk.uv.push(x,z);
        else chunk.uv.push(ax>az?z:x,y);
      }
      const n=[s[i+3],s[i+4],s[i+5]], axis=ay>ax && ay>az?1:ax>az?0:2;
      // Avoid constructing bounds for the many sub-metre carved mouldings.
      const large=Math.abs(s[i]-s[i+12])+Math.abs(s[i+1]-s[i+13])+Math.abs(s[i+2]-s[i+14])>1.30 ||
        Math.abs(s[i]-s[i+24])+Math.abs(s[i+1]-s[i+25])+Math.abs(s[i+2]-s[i+26])>1.30;
      const patch=large && !batch.picture?lightPatch(s,i,n,axis,lamps):null;
      chunk.patch.push(patch);chunk.color.push(faceColor(s,i,...n,cx,cy,cz,patch?[]:lamps,indoor,mat===LEAF?density(cx,cy,cz):0));chunk.mat.push(mat);
      const flat=Math.abs(s[i+1]-s[i+13])+Math.abs(s[i+1]-s[i+25])<.015;
      const wall= !indoor && !batch.picture && (mat===1 || mat===12) && (ax>.995 || az>.995);
      chunk.wall.push(wall?(axis===0?1:2):0);
      chunk.level.push(wall?(axis===0?cx:cz):flat && !batch.picture && (mat===1||mat===2||mat===3||mat===8||mat===9||mat===SLAB||mat===SETTS) ? cy : NaN);
    }
    return Array.from(chunks.values(),chunk=>{
      const pos=new Float32Array(chunk.pos);
      const center=chunk.min.map((v,i)=>(v+chunk.max[i])*.5);
      return {pos, half:center.map((v,i)=>v-chunk.min[i]),cam:new Float32Array(pos.length),index:new Uint32Array(chunk.indices),
        water:batch.water,solid:!!batch.solid,leaves:chunk.mat[0]===LEAF,patch:chunk.patch,color:new Uint32Array(chunk.color),mat:new Uint8Array(chunk.mat),wall:new Uint8Array(chunk.wall),level:new Float32Array(chunk.level),uv:new Float32Array(chunk.uv),
        group:batch.group,picture:batch.picture,center,radius:Math.hypot(...center.map((v,i)=>v-chunk.min[i]))};
    });
  }

  // Project triangles along the sun onto a fixed patch of quay. The topmost
  // elevation in each cell casts a shadow onto lower horizontal surfaces.
  function sunMap() {
    const cols=672, rows=660, cell=.23, left=-47, near=-47;
    const heights=new Float32Array(cols*rows);
    heights.fill(-Infinity);
    const sx=x=> (x-left)/cell, sz=z=> (z-near)/cell;
    function bake(batch) {
      if(batch.group || batch.water || batch.picture) return;
      const v=batch.vertices;
      for(let i=0;i<v.length;i+=36) {
        const y0=v[i+1],y1=v[i+13],y2=v[i+25];
        const ax=sx(v[i]+1.75*y0),az=sz(v[i+2]-.78*y0);
        const bx=sx(v[i+12]+1.75*y1),bz=sz(v[i+14]-.78*y1);
        const cx=sx(v[i+24]+1.75*y2),cz=sz(v[i+26]-.78*y2);
        const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(cols-1,Math.floor(Math.max(ax,bx,cx)-.5));
        const z0=Math.max(0,Math.ceil(Math.min(az,bz,cz)-.5)),z1=Math.min(rows-1,Math.floor(Math.max(az,bz,cz)-.5));
        if(x0>x1||z0>z1)continue;
        const area=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
        if(Math.abs(area)<.03)continue;
        const gx=(bz-cz)/area,gz=(cx-bx)/area,hx=(cz-az)/area,hz=(ax-cx)/area;
        let l=gx*(x0+.5-cx)+gz*(z0+.5-cz), m=hx*(x0+.5-cx)+hz*(z0+.5-cz);
        for(let z=z0;z<=z1;z++,l+=gz,m+=hz) {
          let a=l,b=m,index=z*cols+x0;
          for(let x=x0;x<=x1;x++,index++,a+=gx,b+=hx) {
            if(a<0||b<0||a+b>1)continue;
            const height=y2+a*(y0-y2)+b*(y1-y2);
            if(height>heights[index])heights[index]=height;
          }
        }
      }
    }
    function shade(x,y,z) {
      const px=sx(x+1.75*y)-.5,pz=sz(z-.78*y)-.5;
      if(px<=1 || pz<=1 || px>=cols-2 || pz>=rows-2)return 1;
      const ix=px|0,iz=pz|0,n=iz*cols+ix,limit=y+.17;
      const dx=px-ix,dz=pz-iz;
      const row0=(heights[n]>limit?1-dx:0)+(heights[n+1]>limit?dx:0);
      const row1=(heights[n+cols]>limit?1-dx:0)+(heights[n+cols+1]>limit?dx:0);
      return 1-.244*(row0+(row1-row0)*dz);
    }
    return {bake,shade};
  }

  window.DanubeSoftware = function(canvas) {
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:false});
    if(!ctx) throw new Error('The browser has no drawing context.');
    const chunks=[], fixtures=[], textures=new Map(), zoneNames=new Set(), shadows=sunMap();
    const stats={zones:0,triangles:0,drawCalls:0,visibleTriangles:0,pixels:0,backend:'Software 3D',quality:'high'};
    let groundShade=null,hasSlabs=false,depth, rgba, pixels, w=0,h=0, focal=0, frameKey='',revision=0;
    function addZone(key,build) {
      if(zoneNames.has(key)) return;
      // Hairline metal rods and small botanical lobes do not need the same
      // radial subdivisions as a dome. Keep their locations and silhouettes.
      // Small, closed solids are safe to back-face cull when well beyond
      // their entire diameter. Explicit single-sided leaf and arch geometry
      // remains two-sided. Preserve the original moving group for every door.
      const solidOpts=(options,small)=>key==='outside' && small && !options.group?
        {...options,group:'__cpu_convex__'}:options;
      const layout=window.DanubeGeometry(b=>build({...b,software:true,
        box(x,y,z,w,h,d,col,o={}){
          b.box(x,y,z,w,h,d,col,solidOpts(o,Math.max(w,h,d)<=3));
        },
        beam(a,d,r,col,o={}){
          const opts=r<.055?{...o,segments:Math.min(4,o.segments||6)}:o;
          b.beam(a,d,r,col,solidOpts(opts,Math.hypot(a[0]-d[0],a[1]-d[1],a[2]-d[2])+2*r<=3));
        },
        sphere(x,y,z,rx,ry,rz,col,o={}){
          const size=Math.max(rx,ry,rz),limit=size<.20?5:size<.85?7:18;
          b.sphere(x,y,z,rx,ry,rz,col,solidOpts({...o,segments:Math.min(limit,o.segments||12)},2*size<=3));
        },
        cylinder(x,y,z,r,R,h,n,col,o={}){
          const size=Math.max(r,R);
          b.cylinder(x,y,z,r,R,h,Math.min(n,size<.10?6:size<.24?8:48),col,solidOpts(o,Math.max(2*size,h)<=3));
        }
      }));
      const density=crownDensity(layout.batches);
      if(key==='outside' && layout.contacts?.length)groundShade=groundContacts(layout.contacts);
      for(const b of layout.batches.values()) {
        if(b.group==='__cpu_convex__'){b.group='';b.solid=true;}
        shadows.bake(b);
        const bulbs=new Map(),verts=b.vertices;
        for(let i=0;i<verts.length;i+=36){
          if(verts[i+9]!==13)continue;
          const center=[0,1,2].map(k=>(verts[i+k]+verts[i+k+12]+verts[i+k+24])/3);
          const id=center.map(v=>Math.floor(v+.5)).join(','),bulb=bulbs.get(id) || {p:[0,0,0],n:0,zone:key};
          for(let k=0;k<3;k++)bulb.p[k]+=center[k];
          bulb.n++;bulbs.set(id,bulb);
        }
        for(const bulb of bulbs.values()){
          bulb.p=bulb.p.map(v=>v/bulb.n);fixtures.push(bulb);
        }
        const blocks=compile(b,layout.lamps,key!=='outside',density);
        for(const block of blocks) {block.zone=key;chunks.push(block);if(!hasSlabs && block.mat.includes(SLAB))hasSlabs=true;}
        stats.triangles+=b.vertices.length/36;
      }
      zoneNames.add(key);stats.zones=zoneNames.size;revision++;
    }

    function setSculpture(key,build,channel="kinetic") {
      for(let i=chunks.length-1;i>=0;i--)if(chunks[i].kinetic===channel){stats.triangles-=chunks[i].index.length/3;chunks.splice(i,1);}
      if(build){const layout=window.DanubeGeometry(build,0),density=crownDensity(layout.batches);for(const batch of layout.batches.values()){const blocks=compile(batch,layout.lamps,true,density);for(const block of blocks){block.zone=key;block.kinetic=channel;chunks.push(block);stats.triangles+=block.index.length/3;}}}
      revision++;
    }

    // Cache the fixed grain, shelter and moisture of the entrance court. The
    // high-frequency joints and edges still come entirely from actual mesh.
    const stoneScale=12,stoneX=-33,stoneZ=9,stoneWidth=792,stoneHeight=372;
    let stoneFinish;
    function prepareStone(){
      if(stoneFinish || !hasSlabs)return;
      stoneFinish=new Uint32Array(stoneWidth*stoneHeight);
      for(let j=0;j<stoneHeight;j++)for(let i=0;i<stoneWidth;i++){
        const x=stoneX+(i+.5)/stoneScale,z=stoneZ+(j+.5)/stoneScale;
        const fleck=field(x*3.8,z*6.2)-.5,moist=clamp((field(x*.47+3.1,z*.59)-.33)*1.76,0,1)**2;
        const contact=groundShade?groundShade(x,z):1,shadow=shadows.shade(x,0,z);
        const finish=((1+.052*fleck+.018*sin(x*1.87+z*.74+fleck*1.7))*contact-moist*.077)*shadow;
        stoneFinish[j*stoneWidth+i]=(finish*192|0)|(((1-shadow)*255|0)<<8)|((8+64*moist|0)<<16);
      }
    }

    function setArtwork(name,image) {
      if(!image || !(image.naturalWidth || image.width)) return false;
      const tmp=document.createElement('canvas'), iw=image.naturalWidth || image.width, ih=image.naturalHeight || image.height;
      tmp.width=Math.min(512,iw);tmp.height=Math.max(1,Math.round(tmp.width*ih/iw));
      try {
        const c=tmp.getContext('2d',{willReadFrequently:true});
        c.drawImage(image,0,0,tmp.width,tmp.height);
        const bytes=c.getImageData(0,0,tmp.width,tmp.height).data;
        textures.set(name,{w:tmp.width,h:tmp.height,pixels:new Uint32Array(bytes.buffer)});revision++;return true;
      } catch {return false;}
    }

    function project(p,camera) {
      const b=lens(camera), d=[p[0]-camera.x,p[1]-camera.y,p[2]-camera.z], z=dot(d,b.forward);
      const ww=canvas.clientWidth || 1, hh=canvas.clientHeight || 1, f=hh/(2*b.tan);
      return {x:ww/2+dot(d,b.right)*f/z,y:hh/2-dot(d,b.up)*f/z,depth:z};
    }
    function rayFromScreen(x,y,camera) {
      const b=lens(camera), ww=canvas.clientWidth || 1,hh=canvas.clientHeight || 1;
      const u=(2*x-ww)*b.tan/hh,v=(hh-2*y)*b.tan/hh;
      const r=b.forward.map((k,i)=>k+b.right[i]*u+b.up[i]*v), length=Math.hypot(...r);
      return {origin:[camera.x,camera.y,camera.z],direction:r.map(k=>k/length)};
    }

    // Five small procedural sky faces are built once. Projecting their colours
    // rather than evaluating cloud noise on every frame also helps touch devices.
    const faceSize=128, skies=[];
    function skyPixel(x,y,z){
      const len=1/Math.hypot(x,y,z);x*=len;y*=len;z*=len;
      const h=Math.max(y,0),west=Math.max(0,-.929*x+.056*y+.367*z),warm=west**2.65;
      const grad=Math.exp(-5.60*h),across=.42*x+.908*z,along=-.908*x+.42*z;
      const px=across*(2.56+.71/(h+.61))+.91*along,pz=9.1*(1-Math.exp(-2.22*h))+.61*along+.32*across;
      const u=px+3.23,v=pz+8.72,warp=field(u*.49+5.7,v*.49+5.7);
      const a=field(u+.77*warp,v+.52*field(u*.31+7.13,v*.31+7.13));
      const c=field(u*1.92+v*.55+4.2,v*1.92-u*.55+4.2),d=field(u*3.6-v*1.51,v*3.6+u*1.51);
      const deck=.55*a+.29*c+.16*d, cover=clamp((deck-.475)/.239,0,1);
      const cloud=cover*cover*(3-2*cover)*clamp((h-.012)*7.4,0,1);
      const under=1-.15*clamp((deck-.52)/.21,0,1), halo=west**52;
      let r=(20+west*26)*(1-grad)+(94+94*warm)*grad;
      let g=(11+west*12)*(1-grad)+(56+45*warm)*grad;
      let b=(61+west*30)*(1-grad)+(153+37*warm)*grad;
      r+=((70+106*warm)*under-r)*cloud*.47+28*halo;
      g+=((42+62*warm)*under-g)*cloud*.47+18*halo;
      b+=((150+13*warm)*under-b)*cloud*.47+8*halo;
      const cu=px*.71+14.8,cv=pz*1.92+3.5,sw=field(cu*.37,cv*.37);
      const streak=clamp((.70*field(cu+1.6*sw,cv+1.6*sw)+.30*field(cu*2.3,cv*2.3)-.54)*4,0,1);
      const cirrus=streak*(1-cloud)*.14*clamp((h-.035)*4.3,0,1);
      r+=(144+80*warm-r)*cirrus;g+=(158+41*warm-g)*cirrus;b+=(178-12*warm-b)*cirrus;
      const below=clamp(-y*3,0,1);
      return pack(r+(127-r)*below,g+(132-g)*below,b+(143-b)*below);
    }
    for(let face=0;face<6;face++){
      const data=new Uint32Array(faceSize**2);
      for(let i=0;i<data.length;i++){
        const a=((i%faceSize)+.5)*2/faceSize-1,b=(Math.floor(i/faceSize)+.5)*2/faceSize-1;
        data[i]=face<2?skyPixel(face?1:-1,b,a):face<4?skyPixel(a,face===3?1:-1,b):skyPixel(a,b,face===5?1:-1);
      }
      skies.push(data);
    }
    function skySample(x,y,z){
      const ax=Math.abs(x),ay=Math.abs(y),az=Math.abs(z);
      let face,u,v,den;
      if(ax>ay && ax>az){face=x>0?1:0;u=z;v=y;den=ax;}
      else if(ay>az){face=y>0?3:2;u=x;v=z;den=ay;}
      else {face=z>0?5:4;u=x;v=y;den=az;}
      const tx=clamp(faceSize*.5*(1+u/den)-.5,0,faceSize-1.001),ty=clamp(faceSize*.5*(1+v/den)-.5,0,faceSize-1.001);
      const ix=tx|0,iy=ty|0,fx=tx-ix,fy=ty-iy,im=skies[face],i=iy*faceSize+ix;
      const a=im[i],b=im[i+1],c=im[i+faceSize],d=im[i+faceSize+1];
      const w0=(1-fx)*(1-fy),w1=fx*(1-fy),w2=(1-fx)*fy,w3=fx*fy;
      return pack((a&255)*w0+(b&255)*w1+(c&255)*w2+(d&255)*w3,((a>>>8)&255)*w0+((b>>>8)&255)*w1+((c>>>8)&255)*w2+((d>>>8)&255)*w3,
        ((a>>>16)&255)*w0+((b>>>16)&255)*w1+((c>>>16)&255)*w2+((d>>>16)&255)*w3);
    }
    let skyImage,skyKey='',riverLine,skylineDepth,waterPhase=0;
    function sky(b,camera) {
      const key=[w,h,camera.pitch,camera.yaw,camera.fov].join(',');
      if(skyKey!==key){
        skyKey=key;
        if(!skyImage || skyImage.length!==w*h)skyImage=new Uint32Array(w*h);
        const rx=b.right[0]/focal,rz=b.right[2]/focal, start=-w*.5/focal;
        for(let y=0;y<h;y++) {
          const v=(h*.5-y)/focal, yy=b.forward[1]+v*b.up[1];
          let xx=b.forward[0]+v*b.up[0]+start*b.right[0],zz=b.forward[2]+v*b.up[2]+start*b.right[2], i=y*w;
          let left=skySample(xx,yy,zz);
          // The sky texture is soft. Interpolate along each row while keeping
          // the hard solar disc in its separate, full-resolution pass below.
          for(let x=0;x<w;){
            const span=Math.min(10,w-x);xx+=rx*span;zz+=rz*span;
            const right=skySample(xx,yy,zz);
            let r=left&255,g=(left>>>8)&255,bl=(left>>>16)&255;
            const dr=((right&255)-r)/span,dg=(((right>>>8)&255)-g)/span,db=(((right>>>16)&255)-bl)/span;
            for(let step=0;step<span;step++,r+=dr,g+=dg,bl+=db)skyImage[i++]=pack(r,g,bl);
            x+=span;left=right;
          }
        }
        const sun=[-.929,.056,.367], dz=dot(sun,b.forward);
        if(dz>.1){
          const sx=w/2+focal*dot(sun,b.right)/dz,sy=h/2-focal*dot(sun,b.up)/dz,rad=Math.max(.80,focal*.0062/dz);
          const xmax=Math.min(w-1,Math.ceil(sx+rad*4)),ymax=Math.min(h-1,Math.ceil(sy+rad*4));
          for(let yy=Math.max(0,Math.floor(sy-rad*4));yy<=ymax;yy++)for(let xx=Math.max(0,Math.floor(sx-rad*4));xx<=xmax;xx++){
            const rs=((xx-sx)**2+(yy-sy)**2)/(rad*rad);
            if(rs>16)continue;
            const i=yy*w+xx,bg=skyImage[i],mix=rs<1?.94:.16*Math.exp(-rs*.35),R=bg&255,G=(bg>>>8)&255,B=(bg>>>16)&255;
            skyImage[i]=pack(R+(255-R)*mix,G+(247-G)*mix,B+(212-B)*mix);
          }
        }
      }
      pixels.set(skyImage);
      const horizon=h*.5+focal*b.forward[1]/b.up[1];
      if(!riverLine || riverLine.length!==w){riverLine=new Float32Array(w);skylineDepth=new Float32Array(w);}
      for(let x=0;x<w;x++){
        const ray=b.forward[0]+(x-w*.5)/focal*b.right[0]-b.forward[1]/b.up[1]*b.up[0];
        const rz=b.forward[2]+(x-w*.5)/focal*b.right[2]-b.forward[1]/b.up[1]*b.up[2];
        const inverse=clamp(Math.max(ray/(-108.4-camera.x),camera.z<0?rz/(-79-camera.z):0),0,.035);
        riverLine[x]=horizon+focal*(camera.y+1.48)*inverse/b.up[1];skylineDepth[x]=inverse;
      }
    }

    // A reduced reflection of the distant bank is interrupted by real,
    // reprojected hulls and piers. The main depth image supplies their height.
    let bankImage,bankSource,bankProjected,bankInv,bankWidth=0,bankHeight=0;
    let bankCamera,bankBasis,bankReady=false;
    let waterRightX=1,waterRightZ=0,waterForwardX=0,waterForwardZ=-1,waterEyeHeight=3.2;
    const waterMap=new Uint32Array(window.DanubeRiverSurface().pixels.buffer);
    const blendPacked=(a,b,t)=>{
      const u=256-t;
      const rb=((((a&0xff00ff)*u+(b&0xff00ff)*t)>>>8)&0xff00ff);
      const g=((((a&0xff00)*u+(b&0xff00)*t)>>>8)&0xff00);
      return (0xff000000|rb|g)>>>0;
    };
    function prepareBankImage(camera,basis){
      bankWidth=Math.ceil(w/3);bankHeight=Math.ceil(h/3);
      const n=bankWidth*bankHeight;
      if(!bankImage||bankImage.length!==n){
        bankImage=new Uint32Array(n);bankSource=new Uint32Array(n);
        bankProjected=new Uint32Array(n);bankInv=new Float32Array(n);
      }
      bankInv.fill(0);
      const fw=basis.forward,rt=basis.right,up=basis.up;
      waterRightX=rt[0];waterRightZ=rt[2];waterForwardX=fw[0];waterForwardZ=fw[2];
      waterEyeHeight=camera.y+1.48;
      for(let y=0;y<bankHeight;y++)for(let x=0;x<bankWidth;x++){
        const px=Math.min(w-1,x*3+1),py=Math.min(h-1,y*3+1),k=py*w+px,inv=depth[k];
        const distant=inv<=skylineDepth[px]*1.88;
        bankSource[y*bankWidth+x]=distant?pixels[k]:skyImage[k];
        if(distant||inv<=0)continue;
        const vx=(px-w*.5)/focal,vy=(h*.5-py)/focal,az=1/inv;
        const wx=camera.x+(fw[0]+vx*rt[0]+vy*up[0])*az;
        const wz=camera.z+(fw[2]+vx*rt[2]+vy*up[2])*az;
        if(!(wx< -32.24&&wx> -108.4)&&!(wz< -19.5&&wz> -78.5))continue;
        const above=waterEyeHeight+(fw[1]+vy*up[1])*az;
        if(above<.014||above>12)continue;
        const dv=2*above*inv,den=1-dv*fw[1];
        if(den<.16)continue;
        const mx=Math.round((w*.5+vx*focal/den-1)/3),my=Math.round((h*.5-(vy-dv*up[1])*focal/den-1)/3);
        if(mx<0||mx>=bankWidth||my<0||my+1>=bankHeight)continue;
        const i=my*bankWidth+mx,mirZ=inv/den;
        if(mirZ>bankInv[i]){bankInv[i]=mirZ;bankProjected[i]=pixels[k];}
        if(mirZ>bankInv[i+bankWidth]){bankInv[i+bankWidth]=mirZ;bankProjected[i+bankWidth]=pixels[k];}
      }
      for(let y=0,i=0;y<bankHeight;y++)for(let x=0;x<bankWidth;x++,i++){
        if(bankInv[i]>0)continue;
        const py=clamp(Math.round((riverLine[Math.min(w-1,x*3+1)]*2-2)/3-y),0,bankHeight-1);
        bankProjected[i]=bankSource[py*bankWidth+x];
      }
      for(let y=0,i=0;y<bankHeight;y++)for(let x=0;x<bankWidth;x++,i++){
        const top=bankProjected[Math.max(0,y-2)*bankWidth+x];
        const bottom=bankProjected[Math.min(bankHeight-1,y+2)*bankWidth+x];
        const side=bankProjected[y*bankWidth+Math.min(bankWidth-1,x+1)];
        bankImage[i]=blendPacked(blendPacked(bankProjected[i],side,42),blendPacked(top,bottom,128),88);
      }
    }
    function lampHalos(camera,b,world){
      for(const fixture of fixtures){
        if(!canSeeZone(fixture.zone,world?.location,world?.doors || {}))continue;
        const delta=fixture.p.map((v,i)=>v-[camera.x,camera.y,camera.z][i]),dist=dot(delta,b.forward);
        if(dist<.22 || dist>95)continue;
        const sx=Math.round(w*.5+dot(delta,b.right)*focal/dist),sy=Math.round(h*.5-dot(delta,b.up)*focal/dist);
        if(sx<1 || sx>=w-1 || sy<1 || sy>=h-1)continue;
        const center=sy*w+sx, radius=clamp(.28*focal/dist,2,29);
        if(Math.min(depth[center],depth[center-1],depth[center+1])>1/Math.max(.08,dist-.33))continue;
        for(let y=Math.max(0,(sy-radius)|0);y<=Math.min(h-1,sy+radius);y++)for(let x=Math.max(0,(sx-radius)|0);x<=Math.min(w-1,sx+radius);x++){
          const q=((y-sy)**2+(x-sx)**2)/(radius*radius);
          if(q>=1)continue;
          const i=y*w+x,a=.30*(1-q)**3,col=pixels[i],R=col&255,G=(col>>>8)&255,B=(col>>>16)&255;
          pixels[i]=pack(R+a*(255-R),G+a*(255-G)*.71,B+a*(255-B)*.40);
        }
      }
    }
    // Minimum inverse depth across a complete tile is a conservative opacity
    // test. Only fully covered tiles can hide geometry behind the near facade.
    let tileDepth, tileCols=0, tileRows=0;
    function updateOcclusion(){
      tileCols=Math.ceil(w/16);tileRows=Math.ceil(h/16);
      if(!tileDepth || tileDepth.length!==tileRows*tileCols)tileDepth=new Float32Array(tileRows*tileCols);
      for(let j=0;j<tileRows;j++)for(let i=0;i<tileCols;i++){
        let minimum=Infinity;
        for(let y=j*16;y<Math.min(h,j*16+16) && minimum>0;y++){
          const row=y*w;
          for(let x=i*16;x<Math.min(w,i*16+16);x++)minimum=Math.min(minimum,depth[row+x]);
        }
        tileDepth[j*tileCols+i]=minimum;
      }
    }
    function hiddenChunk(chunk, b, camera){
      if(!tileCols || chunk.group)return false;
      const cen=chunk.center,half=chunk.half,dx=cen[0]-camera.x,dy=cen[1]-camera.y,dz=cen[2]-camera.z;
      const right=b.right,up=b.up,fw=b.forward,zc=dx*fw[0]+dy*fw[1]+dz*fw[2];
      const extent=plane=>Math.abs(plane[0])*half[0]+Math.abs(plane[1])*half[1]+Math.abs(plane[2])*half[2];
      const ze=extent(fw),nearest=zc-ze,far=zc+ze;
      if(nearest<NEAR)return false;
      const minZ=1/nearest,xe=extent(right),ye=extent(up),xc=dx*right[0]+dz*right[2],yc=dx*up[0]+dy*up[1]+dz*up[2];
      const low=(c,e)=> (c-e)/((c-e)<0?nearest:far);
      const high=(c,e)=> (c+e)/((c+e)>0?nearest:far);
      const x0=clamp((w*.5+low(xc,xe)*focal)>>4,0,tileCols-1),x1=clamp((w*.5+high(xc,xe)*focal)>>4,0,tileCols-1);
      const y0=clamp((h*.5-high(yc,ye)*focal)>>4,0,tileRows-1),y1=clamp((h*.5-low(yc,ye)*focal)>>4,0,tileRows-1);
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(tileDepth[y*tileCols+x]<=minZ)return false;
      return true;
    }
    // The distant wall supplies a reflection plane for damp flags seen on the
    // approach. Sample the completed view at the reflected ray's intersection.
    // A depth disagreement or the image boundary fades the approximation.
    let damp=null,slabMask=null;
    function polishFlags(camera,b){
      if(!damp || camera.z<11)return;
      const height=camera.y,wall=camera.z-10.06;
      for(let y=0;y<h;y++){
        const row=y*w,vy=(h*.5-y-.5)/focal,rz=b.forward[2]+vy*b.up[2];
        for(let x=0;x<w;x++){
          const i=row+x,wet=damp[i];
          if(!wet)continue;
          const inv=depth[i],vx=(x+.5-w*.5)/focal;
          const toWall=-(rz+vx*b.right[2])/(inv*wall);
          if(toWall<=.015 || toWall>=1)continue;
          const delta=2*(1-toWall)*height*inv, divisor=1+delta*b.forward[1];
          if(divisor<.2)continue;
          const tx=w*.5+vx*focal/divisor,ty=h*.5-(vy+delta*b.up[1])*focal/divisor;
          if(tx<3 || tx>w-4 || ty<3 || ty>h-4)continue;
          const mx=tx|0,my=ty|0,k=my*w+mx;
          const d=depth[k],expected=inv*toWall/divisor;
          if(damp[k] || d>expected*2.8)continue;
          const edge=Math.min(1,tx/14,(w-tx)/14,ty/14,(h-ty)/14);
          const spread=1+(wet<24?1:0),a=pixels[k],l=pixels[k-spread],r=pixels[k+w+spread];
          const m=wet/255*edge,base=pixels[i];
          const cr=(a&255)*.5+((l&255)+(r&255))*.25;
          const cg=((a>>>8)&255)*.5+(((l>>>8)&255)+((r>>>8)&255))*.25;
          const cb=((a>>>16)&255)*.5+(((l>>>16)&255)+((r>>>16)&255))*.25;
          const br=base&255,bg=(base>>>8)&255,bb=(base>>>16)&255;
          pixels[i]=pack(br+(cr-br)*m,bg+(cg-bg)*m,bb+(cb-bb)*m);
        }
      }
    }

    // Two independent subpixel colour and depth samples resolve slender leaves
    // against the finished opaque scene. The extra buffer is touched only by
    // foliage, so rooms and the open river do not pay for full-frame MSAA.
    let leafSeen,leafSecondZ,leafSecondColor,leafPixels,leafCount=0;
    function prepareLeaves(){
      if(!leafSeen || leafSeen.length!==w*h){
        leafSeen=new Uint8Array(w*h);leafSecondZ=new Float32Array(w*h);
        leafSecondColor=new Uint32Array(w*h);leafPixels=new Uint32Array(w*h);
      }
    }
    function finishLeaves(){
      for(let k=0;k<leafCount;k++){
        const i=leafPixels[k],a=pixels[i],b=leafSecondColor[i];
        pixels[i]=(0xff000000+((a&0xfefefe)>>>1)+((b&0xfefefe)>>>1)+(a&b&0x010101))>>>0;
        depth[i]=Math.max(depth[i],leafSecondZ[i]);leafSeen[i]=0;
        if(damp)damp[i]=0;
      }
      leafCount=0;
    }
    function drawLeaf(xMin,xMax,yMin,yMax,row0,row1,x0,x1,y0,y1,iz2,zd0,zd1,col){
      const o0=x0*.28-y0*.19,o1=x1*.28-y1*.19;
      for(let y=yMin;y<=yMax;y++,row0+=y0,row1+=y1){
        let a=row0,b=row1,i=y*w+xMin;
        for(let x=xMin;x<=xMax;x++,a+=x0,b+=x1,i++){
          const a0=a+o0,b0=b+o1,a1=a-o0,b1=b-o1;
          const on0=a0>=0 && b0>=0 && a0+b0<=1,on1=a1>=0 && b1>=0 && a1+b1<=1;
          if(!on0 && !on1)continue;
          const z0=iz2+zd0*a0+zd1*b0,z1=iz2+zd0*a1+zd1*b1;
          const hit0=on0 && z0>depth[i],hit1=on1 && z1>(leafSeen[i]?leafSecondZ[i]:depth[i]);
          if(!hit0 && !hit1)continue;
          if(!leafSeen[i]){
            leafSeen[i]=1;leafPixels[leafCount++]=i;leafSecondZ[i]=depth[i];leafSecondColor[i]=pixels[i];
          }
          if(hit0){depth[i]=z0;pixels[i]=col;}
          if(hit1){leafSecondZ[i]=z1;leafSecondColor[i]=col;}
        }
      }
    }

    // Screen-space edge functions and inverse depth give a true Z-buffer.
    // Perspective-correct texture coordinates prevent slippage while walking.
    function triangle(ax,ay,az,au,av,bx,by,bz,bu,bv,cx,cy,cz,cu,cv,col,mat,texture,level,patch,wall) {
      const iz0=1/az,iz1=1/bz,iz2=1/cz;
      ax=w*.5+ax*iz0*focal;ay=h*.5-ay*iz0*focal;
      bx=w*.5+bx*iz1*focal;by=h*.5-by*iz1*focal;
      cx=w*.5+cx*iz2*focal;cy=h*.5-cy*iz2*focal;
      const leaf=mat===LEAF,rx=leaf?.28:0,ry=leaf?.19:0;
      const xMin=Math.max(cropX0,Math.ceil(Math.min(ax,bx,cx)-.5-rx)), xMax=Math.min(cropX1,Math.floor(Math.max(ax,bx,cx)-.5+rx));
      const yMin=Math.max(cropY0,Math.ceil(Math.min(ay,by,cy)-.5-ry)), yMax=Math.min(cropY1,Math.floor(Math.max(ay,by,cy)-.5+ry));
      if(xMax<xMin || yMax<yMin)return;
      const denom=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(denom)<(leaf?.038:stats.quality==='low'?.26:.11)) return;
      if(tileCols && (xMax>>4)===(xMin>>4) && (yMax>>4)===(yMin>>4) &&
         tileDepth[(yMin>>4)*tileCols+(xMin>>4)]>Math.max(iz0,iz1,iz2))return;
      const inv=1/denom, x0=(by-cy)*inv, y0=(cx-bx)*inv, x1=(cy-ay)*inv, y1=(ax-cx)*inv;
      const dx=xMin+.5-cx,dy=yMin+.5-cy;
      let row0=x0*dx+y0*dy,row1=x1*dx+y1*dy;
      const zd0=iz0-iz2,zd1=iz1-iz2, R=col&255,G=(col>>>8)&255,B=(col>>>16)&255;
      if(leaf){
        stats.visibleTriangles++;
        drawLeaf(xMin,xMax,yMin,yMax,row0,row1,x0,x1,y0,y1,iz2,zd0,zd1,col);
        return;
      }
      // Fine joints expire at distance; the original mesh stays intact.
      const detailed=texture || patch || mat===7 || ((mat===1 || mat===2 || mat===3 || mat===11 || mat===12 || mat===14 || mat===SLAB || mat===BARK || mat===SETTS || (mat===8&&Number.isFinite(level))) && Math.min(az,bz,cz)<45 && Math.abs(denom)>14);
      // While moving, adjacent samples on a broad, untextured face usually
      // share its illumination. Keep the original full-rate depth and edge
      // coverage; only reuse interior surface shading. Still frames, artwork,
      // fine geometry, the river and the two-sample foliage stay full rate.
      const pairShading=stats.quality!=='still'&&detailed&&!texture&&mat!==7&&Math.abs(denom)>100;
      const ud0=au*iz0-cu*iz2,ud1=bu*iz1-cu*iz2,vd0=av*iz0-cv*iz2,vd1=bv*iz1-cv*iz2;
      const uc=cu*iz2,vc=cv*iz2;
      stats.visibleTriangles++;
      for(let y=yMin;y<=yMax;y++,row0+=y0,row1+=y1) {
        // Skip the empty part of a triangle's bounding box. Foyer ribs, long
        // mouldings and triangles crossing the near plane particularly benefit.
        let first=0,last=xMax-xMin;
        if(last>9){
          const eps=.000001, row2=1-row0-row1,x2=-x0-x1;
          if(x0>0)first=Math.max(first,Math.ceil((-eps-row0)/x0));else if(x0<0)last=Math.min(last,Math.floor((-eps-row0)/x0));
          if(x1>0)first=Math.max(first,Math.ceil((-eps-row1)/x1));else if(x1<0)last=Math.min(last,Math.floor((-eps-row1)/x1));
          if(x2>0)first=Math.max(first,Math.ceil((-eps-row2)/x2));else if(x2<0)last=Math.min(last,Math.floor((-eps-row2)/x2));
        }
        let l0=row0+first*x0,l1=row1+first*x1,index=y*w+xMin+first;
        for(let x=xMin+first;x<=xMin+last;x++,l0+=x0,l1+=x1,index++) {
          if(l0<-.000001 || l1<-.000001 || l0+l1>1.000001)continue;
          const z=iz2+zd0*l0+zd1*l1;
          if(z<=depth[index])continue;
          depth[index]=z;
          if(damp)damp[index]=0;
          if(!detailed){pixels[index]=col;continue;}
          const u=(uc+ud0*l0+ud1*l1)/z, v=(vc+vd0*l0+vd1*l1)/z;
          if(texture){
            const tx=clamp((u*texture.w)|0,0,texture.w-1),ty=clamp(((1-v)*texture.h)|0,0,texture.h-1);
            pixels[index]=texture.pixels[ty*texture.w+tx];continue;
          }
          if(mat===7){
            // A culled or completely covered river triangle needs no mirror.
            if(!bankReady){prepareBankImage(bankCamera,bankBasis);bankReady=true;}
            const a=waterMap[((Math.floor((v+waterPhase*.26)*4.096)&127)<<7)|(Math.floor((u-waterPhase*.13)*6.016)&127)];
            const b=waterMap[((Math.floor((.30*u+.954*v-2.6+waterPhase*.15)*8.704)&127)<<7)|
              (Math.floor((.954*u-.30*v+1.7-waterPhase*.22)*14.336)&127)];
            const nearWaves=clamp(z*26,0,1), scale=.15+.85*nearWaves;
            const micro=waterMap[((Math.floor((.219*v-.047*u+waterPhase*.033)*128)&127)<<7)|
              (Math.floor((.278*u+.083*v-waterPhase*.041)*128)&127)];
            const shortFetch=clamp(z*25-.35,0,1);
            const sx=((a&255)-128)*.000745+((b&255)-128)*.000439*scale+((micro&255)-128)*.000361*shortFetch;
            const sz=(((a>>>8)&255)-128)*.000824+(((b>>>8)&255)-128)*.000549*scale+(((micro>>>8)&255)-128)*.000361*shortFetch;
            const angle=.49+.51*nearWaves;
            const uBank=clamp((x+w*.125*angle*(sx*waterRightX+sz*waterRightZ))/3,0,bankWidth-1.001);
            const vBank=clamp((y-h*.215*angle*(sx*waterForwardX+sz*waterForwardZ))/3,0,bankHeight-1.001);
            const ix=uBank|0,iy=vBank|0,k=iy*bankWidth+ix,fx=((uBank-ix)*256)|0,fy=((vBank-iy)*256)|0;
            const reflected=blendPacked(blendPacked(bankImage[k],bankImage[k+1],fx),
                blendPacked(bankImage[k+bankWidth],bankImage[k+bankWidth+1],fx),fy);
            const g=clamp(1-waterEyeHeight*z,0,1), fres=.27+.47*g*g*g;
            const ripple=(((a>>>16)&255)-128)*.025+(((b>>>16)&255)-128)*.025*nearWaves+
              ((((micro>>>16)&255)-128)*.041+(-.91*sx+.36*sz)*72.7)*shortFetch;
            pixels[index]=pack(R*.78*(1-fres)+(reflected&255)*fres+.76*ripple,
              G*.81*(1-fres)+((reflected>>>8)&255)*fres+.92*ripple,
              B*.80*(1-fres)+((reflected>>>16)&255)*fres+ripple);
            continue;
          }
          let light=1, red=R, green=G, blue=B;
          if(patch){
            for(let j=0;j<patch.lamps.length;j++){
              const lamp=patch.lamps[j], a=u-lamp.u,b=v-lamp.v,tilt=patch.u*a+patch.v*b;
              const sq=(a*a+b*b+tilt*tilt+lamp.offset2)*lamp.scale;
              if(sq>=1023)continue;
              const idx=sq|0, amount=.15*falloff[idx]+.75*lamp.incidence*directed[idx];
              red+=lamp.r*amount;green+=lamp.g*amount;blue+=lamp.b*amount;
            }
          }
          if(mat===1 || mat===2){
            const row=v/(mat===1?.68:.91), course=Math.floor(row),column=u/(mat===1?2.24:1.68)+(course&1)*.5;
            const brick=Math.floor(column),fr=column-brick,ft=row-course,edge=Math.min(fr,1-fr,ft,1-ft);
            const detail=Math.min(1,z*19),grain=noise[((course&127)<<7)+(brick&127)]-.5;
            light+=(mat===2?.052:.034)*grain-detail*Math.max(0,1-edge*26)*(mat===2?.115:.076);
          } else if(mat===SETTS){
            const row=v/.124,course=Math.floor(row),shift=(course&1)*.5+(noise[course&127]-.5)*.2;
            const col=u/.198+shift,block=Math.floor(col),fr=col-block,ft=row-course;
            const seam=Math.min(.198*Math.min(fr,1-fr),.124*Math.min(ft,1-ft));
            const close=clamp(z*19-.28,0,1),tone=noise[((course&127)<<7)|(block&127)]-.5;
            light+=close*(tone*.126-.20*Math.max(0,1-seam/.0065));
            if(groundShade)light*=groundShade(u,v);
          } else if(mat===8){
            const cover=field(u*.43,v*.67);
            light*=.938+.12*cover;
            if(cover>.49){red*=1+.16*(cover-.49);blue*=1-.11*(cover-.49);}
            if(groundShade)light*=groundShade(u,v);
          } else if(mat===SLAB){
            // The gaps and bevels are geometry. Keep the quarried grain
            // independent of the slab boundaries and continuous in world space.
            if(level<.3 && stoneFinish){
              const ix=((u-stoneX)*stoneScale)|0,iz=((v-stoneZ)*stoneScale)|0;
              if(ix>=0 && iz>=0 && ix<stoneWidth && iz<stoneHeight){
                const s=stoneFinish[iz*stoneWidth+ix];
                light=(s&255)/192;blue+=B*((s>>>8)&255)*.001098;
                if(damp)damp[index]=(s>>>16)*clamp(1-z*.95,0,1);
              }
            }
          } else if(mat===BARK){
            light+=.048*sin(u*21+.7*sin(v*1.1))+ .026*sin(u*47+v*.4);
          } else if(mat===3) light+=.047*sin(v*22+sin(u*1.5)*2);
          else if(mat===11 || mat===12){
            const vein=sin(u*1.2+v*2.6+1.7*sin(v*.96-u*.41));
            light+=(mat===11?.023:.013)*vein;
          } else if(mat===14)light+=.023*sin(v*2.1+sin(u*.86));
          if(mat!==SLAB && Number.isFinite(level)){
            const shadow=wall===1?shadows.shade(level,v,u):wall===2?shadows.shade(u,v,level):shadows.shade(u,level,v);
            // A stone surface in open shade receives proportionally bluer sky.
            light*=shadow;blue+=B*(1-shadow)*.28;
          }
          pixels[index]=patch?expose(red*light,green*light,blue*light):pack(red*light,green*light,blue*light);
          if(pairShading&&x<xMin+last){
            const next0=l0+x0,next1=l1+x1,n=index+1,iz=iz2+zd0*next0+zd1*next1;
            if(next0>=-.000001&&next1>=-.000001&&next0+next1<=1.000001&&iz>depth[n]){
              pixels[n]=pixels[index];depth[n]=iz;if(damp)damp[n]=damp[index];
            }
            x++;index++;l0=next0;l1=next1;
          }
        }
      }
    }

    // Rooms stand behind opaque walls. Only open portals can reveal a
    // neighbouring collection. The exterior remains visible through its windows.
    let throughEntrance=false, cropX0=0,cropX1=0,cropY0=0,cropY1=0;
    function canSeeZone(key, room, doors) {
      if(key==='outside' || key===room || !room) return true;
      const outside=room==='outside' || room==='exterior';
      if(key==='foyer') return outside ? throughEntrance || !!doors.entryLeft?.angle : true;
      if(outside) return false;
      return !!doors[key+'Door']?.angle && (room==='foyer' || !!doors[room+'Door']?.angle);
    }

    const clippedA = Array.from({length:4},()=>new Float64Array(5));
    const clippedB = Array.from({length:4},()=>new Float64Array(5));
    function nearClip(ax,ay,az,au,av,bx,by,bz,bu,bv,cx,cy,cz,cu,cv,col,mat,texture,level,patch,wall) {
      const a=clippedA,b=clippedB;
      a[0].set([ax,ay,az,au,av]);a[1].set([bx,by,bz,bu,bv]);a[2].set([cx,cy,cz,cu,cv]);
      let count=0;
      for(let i=0;i<3;i++){
        const cur=a[i],prev=a[(i+2)%3],front=cur[2]>=NEAR,prevFront=prev[2]>=NEAR;
        if(front!==prevFront){
          const t=(NEAR-prev[2])/(cur[2]-prev[2]);
          for(let j=0;j<5;j++) b[count][j]=prev[j]+(cur[j]-prev[j])*t;
          b[count++][2]=NEAR;
        }
        if(front) b[count++].set(cur);
      }
      for(let i=1;i<count-1;i++)triangle(...b[0],...b[i],...b[i+1],col,mat,texture,level,patch,wall);
    }

    function render(camera,world,quality='high',time=0){
      const ww=canvas.clientWidth || 800,hh=canvas.clientHeight || 500, low=quality==='low';
      // A settled camera can resolve the actual CSS viewport once, while
      // walking and explicit Performance mode retain their interactive budgets.
      const pixelBudget=quality==='still'?1300000:low?115000:275000;
      const scale=Math.min(1,Math.sqrt(pixelBudget/(ww*hh)));
      const nw=Math.max(2,Math.round(ww*scale)),nh=Math.max(2,Math.round(hh*scale));
      if(nw!==w || nh!==h){
        w=canvas.width=nw;h=canvas.height=nh;rgba=ctx.createImageData(w,h);pixels=new Uint32Array(rgba.data.buffer);
        depth=new Float32Array(w*h);revision++;
      }
      const doors=world?.doors || {};
      const outside=world?.location==='outside' || world?.location==='exterior';
      throughEntrance=outside && Math.hypot(camera.x,camera.z-10)<19;
      let portal=null;
      if(outside && camera.z>10.35){
        const corners=[[-1.95,.02,10],[1.95,.02,10],[-1.95,5.55,10],[1.95,5.55,10]].map(p=>project(p,camera));
        if(corners.every(p=>p.depth>NEAR))portal=[Math.floor(Math.min(...corners.map(p=>p.x))*w/ww)-1,
          Math.ceil(Math.max(...corners.map(p=>p.x))*w/ww)+1,Math.floor(Math.min(...corners.map(p=>p.y))*h/hh)-1,
          Math.ceil(Math.max(...corners.map(p=>p.y))*h/hh)+1];
      }
      const onRiver=(outside && Math.sin(camera.yaw)<(camera.x< -13?.07:-.47)) || (world?.location==='observatory'&&Math.cos(camera.yaw)>.36);
      waterPhase=onRiver?time:0;
      const key=[revision,onRiver?Math.floor(time*3):0,camera.x,camera.y,camera.z,camera.pitch,camera.yaw,camera.fov,quality,...Object.values(doors).map(d=>d.angle)].join(',');
      if(key===frameKey)return;
      frameKey=key;
      const b=lens(camera),rx=b.right,up=b.up,fw=b.forward, xt=b.tan*w/h,yt=b.tan;
      const planes=[[...fw],fw.map((v,i)=>v*xt+rx[i]),fw.map((v,i)=>v*xt-rx[i]),
        fw.map((v,i)=>v*yt+up[i]),fw.map((v,i)=>v*yt-up[i])];
      tileCols=0;
      focal=h/(2*b.tan);sky(b,camera);depth.fill(0);
      damp=null;
      if(hasSlabs && outside && camera.z>11){
        prepareStone();
        if(!slabMask || slabMask.length!==w*h)slabMask=new Uint8Array(w*h);
        damp=slabMask;damp.fill(0);
      }
      // A view through the exterior glass spans a very small sub-frustum.
      // Reject whole foyer chunks before transforming their mouldings.
      const clipPlanes=portal?[
        rx.map((r,i)=>r-fw[i]*(portal[0]-w*.5-1)/focal),
        rx.map((r,i)=>fw[i]*(portal[1]-w*.5+1)/focal-r),
        up.map((v,i)=>v-fw[i]*(h*.5-portal[3]-1)/focal),
        up.map((v,i)=>fw[i]*(h*.5-portal[2]+1)/focal-v)]:null;
      stats.width=w;stats.height=h;stats.pixels=w*h;stats.quality=quality==='still'?'still':low?'low':'high';stats.visibleTriangles=0;stats.drawCalls=0;
      const westHaze=Math.max(0,-.929*fw[0]+.367*fw[2])**2.2;
      const hazeR=91+69*westHaze,hazeG=56+24*westHaze,hazeB=148+10*westHaze;
      const visible=[];
      for(const chunk of chunks){
        if(!canSeeZone(chunk.zone,world?.location,doors))continue;
        const door=doors[chunk.group];
        const dx=chunk.center[0]-camera.x,dy=chunk.center[1]-camera.y,dz=chunk.center[2]-camera.z;
        const zc=dx*fw[0]+dy*fw[1]+dz*fw[2], half=chunk.half;
        const extent=Math.abs(fw[0])*half[0]+Math.abs(fw[1])*half[1]+Math.abs(fw[2])*half[2];
        let seen=true;
        if(!door){
          if(zc+extent<NEAR || zc-extent>FAR)continue;
          const checkPortal=clipPlanes && chunk.zone==='foyer';
          for(let k=1;k<(checkPortal?9:5);k++){
            const p=k<5?planes[k]:clipPlanes[k-5];
            if(dx*p[0]+dy*p[1]+dz*p[2]+Math.abs(p[0])*half[0]+Math.abs(p[1])*half[1]+Math.abs(p[2])*half[2]<0){seen=false;break;}
          }
        }
        if(seen){chunk.sortDepth=zc-extent;visible.push(chunk);}
      }
      visible.sort((a,b)=>Number(a.water)-Number(b.water) || Number(a.leaves)-Number(b.leaves) || a.sortDepth-b.sortDepth);
      stats.occludedChunks=0;
      const firstRefresh=(visible.length*.19)|0,secondRefresh=(visible.length*.49)|0;
      bankReady=false;bankCamera=camera;bankBasis=b;
      let leavesResolved=false;
      for(let pass=0;pass<visible.length;pass++) {
        const chunk=visible[pass];
        const crop=chunk.zone==='foyer' && portal;
        cropX0=crop?Math.max(0,crop[0]):0;cropX1=crop?Math.min(w-1,crop[1]):w-1;
        cropY0=crop?Math.max(0,crop[2]):0;cropY1=crop?Math.min(h-1,crop[3]):h-1;
        if(cropX0>cropX1 || cropY0>cropY1)continue;
        const left=crop?(cropX0-w*.5-1)/focal:-xt,right=crop?(cropX1-w*.5+1)/focal:xt;
        const bottom=crop?(h*.5-cropY1-1)/focal:-yt,top=crop?(h*.5-cropY0+1)/focal:yt;
        if(pass===firstRefresh || pass===secondRefresh)updateOcclusion();
        if(hiddenChunk(chunk,b,camera)){stats.occludedChunks++;continue;}
        if(chunk.leaves)prepareLeaves();
        if(chunk.water && !leavesResolved){finishLeaves();leavesResolved=true;}
        const door=doors[chunk.group], turn=door?.angle || 0, pivot=door?.pivot || [0,0,0], cs=Math.cos(turn),sn=Math.sin(turn);
        stats.drawCalls++;
        const pos=chunk.pos,t=chunk.cam;
        for(let j=0;j<pos.length;j+=3){
          let x=pos[j],z=pos[j+2];
          if(turn){const ox=x-pivot[0],oz=z-pivot[2];x=pivot[0]+cs*ox+sn*oz;z=pivot[2]-sn*ox+cs*oz;}
          x-=camera.x;z-=camera.z;const y=pos[j+1]-camera.y;
          t[j]=x*rx[0]+z*rx[2];t[j+1]=x*up[0]+y*up[1]+z*up[2];t[j+2]=x*fw[0]+y*fw[1]+z*fw[2];
        }
        const ii=chunk.index, tex=textures.get(chunk.picture), uv=chunk.uv;
        const farSolid=chunk.solid && chunk.sortDepth>3.1;
        for(let j=0;j<ii.length;j+=3){
          const a=ii[j]*3,b1=ii[j+1]*3,c=ii[j+2]*3;
          const az=t[a+2],bz=t[b1+2],cz=t[c+2];
          if((az<NEAR && bz<NEAR && cz<NEAR) || (az>FAR && bz>FAR && cz>FAR))continue;
          const ax=t[a],bx=t[b1],cx=t[c],ay=t[a+1],by=t[b1+1],cy=t[c+1];
          if((ax>az*right && bx>bz*right && cx>cz*right) || (ax<az*left && bx<bz*left && cx<cz*left) ||
             (ay>az*top && by>bz*top && cy>cz*top) || (ay<az*bottom && by<bz*bottom && cy<cz*bottom))continue;
          if(farSolid && ax*(by*cz-bz*cy)+ay*(bz*cx-bx*cz)+az*(bx*cy-by*cx)<=0)continue;
          const k=j/3, u=j*2;
          let col=chunk.color[k];
          const fog=chunk.water?0:clamp(((az+bz+cz)/3-51)/228,0,.65);
          if(fog>0){const cr=col&255,cg=(col>>>8)&255,cb=(col>>>16)&255;col=pack(cr+(hazeR-cr)*fog,cg+(hazeG-cg)*fog,cb+(hazeB-cb)*fog);}
          if(az<NEAR||bz<NEAR||cz<NEAR)nearClip(ax,ay,az,uv[u],uv[u+1],bx,by,bz,uv[u+2],uv[u+3],cx,cy,cz,uv[u+4],uv[u+5],col,chunk.mat[k],tex,chunk.level[k],chunk.patch[k],chunk.wall[k]);
          else triangle(ax,ay,az,uv[u],uv[u+1],bx,by,bz,uv[u+2],uv[u+3],cx,cy,cz,uv[u+4],uv[u+5],col,chunk.mat[k],tex,chunk.level[k],chunk.patch[k],chunk.wall[k]);
        }
      }
      finishLeaves();
      polishFlags(camera,b);
      lampHalos(camera,b,world);
      ctx.putImageData(rgba,0,0);
    }
    function dispose(){chunks.length=0;fixtures.length=0;textures.clear();zoneNames.clear();depth=null;pixels=null;rgba=null;frameKey='';}
    return {addZone,setSculpture,render,setArtwork,project,rayFromScreen,stats,dispose};
  };
})();
