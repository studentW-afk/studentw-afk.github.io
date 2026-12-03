/* The river facade is a model in metres. The entrance is open in the static
   masonry: the only moving surfaces across that opening are the two leaves. */
window.DanubeExterior = function buildRiverfront(b) {
  'use strict';
  const C = {
    stone: '#e6cdae', light: '#f7e5c9', trim: '#f4ddbd', shade: '#b6a087',
    deep: '#736855', roof: '#45645f', ridge: '#749084', copper: '#927149',
    brass: '#ae8550', paleBrass: '#deb779', bronze: '#594c3d', wood: '#6b4127',
    lead: '#303f42', pane: '#80918d', amber: '#eeb46b', lamp: '#ffdc94',
    path: '#af9b87', leaf: '#445e49',
  };
  const options = (material, extra) => Object.assign({material}, extra || {});
  function box(x,y,z,w,h,d,color,mat='stone',extra) {
    b.box(x,y,z,w,h,d,color,options(mat,extra));
  }
  function cyl(x,y,z,lo,hi,h,color,mat='stone',n=10,extra) {
    b.cylinder(x,y,z,lo,hi,h,n,color,options(mat,extra));
  }
  function beam(a,c,r,color,mat='metal',extra) {
    const settings=options(mat,extra);
    if(r<=.078) settings.segments=4;
    b.beam(a,c,r,color,settings);
  }
  function quad(a,c,d,e,color,mat) {
    b.quad(a,c,d,e,color,options(mat || 'stone'));
  }
  function polyline(points,r,color,mat,extra) {
    for (let i=1;i<points.length;i++) beam(points[i-1],points[i],r,color,mat,extra);
  }
  function noise(i) {
    const n=Math.sin(i*127.1+71.7)*43758.5453;
    return n-Math.floor(n);
  }
  function ellipse(x,y,z,rx,ry,rz,color,mat) {
    b.sphere(x,y,z,rx,ry,rz,color,options(mat,{segments:rx<=.35?8:10}));
  }

  // A shallow two-centred crown gives the lancets a pointed apex without a
  // triangular outline. The same profile sets glass, reveal and stone trim.
  function crown(t, lift) {
    const shift=.26;
    const radius=1+shift;
    return lift*Math.sqrt(Math.max(0,radius*radius-(Math.abs(t)+shift)**2))
      /Math.sqrt(radius*radius-shift*shift);
  }
  function archLine(x,z,half,spring,lift) {
    const pts=[];
    for(let i=0;i<=16;i++) {
      const t=i/8-1;
      pts.push([x+t*half,spring+crown(t,lift),z]);
    }
    return pts;
  }
  function ribbon(a,c,color,z) {
    for(let i=1;i<a.length;i++) {
      const p=a[i-1],q=a[i],r=c[i],s=c[i-1];
      quad([p[0],p[1],z],[q[0],q[1],z],[r[0],r[1],z],[s[0],s[1],z],color);
    }
  }
  function ringXY(x,y,z,r,stroke,color,mat,extra) {
    const pts=[];
    for(let i=0;i<=16;i++) {
      const theta=i*Math.PI/8;
      pts.push([x+r*Math.cos(theta),y+r*Math.sin(theta),z]);
    }
    polyline(pts,stroke,color,mat,extra);
  }
  function recessedWingWindow(x,z,half,base,spring,lift,light) {
    // Beyond the foyer the occupied Salon ends at z=9.35. These built-in
    // reading alcoves fit between that masonry and the front sash.
    const depth=Math.abs(x)<8?1.07:.638,back=z-depth,fr=z-.035;
    const index=Math.round((Math.abs(x)-6.29)/4.38), kind=(index+(x<0?1:0))%3;
    const warm=light || kind===0;
    const roomPaint=warm?['#bc9978','#bba58b','#a9a384'][kind]:['#879483','#788984','#8e8a72'][kind];
    // Recess, ceiling and timber jambs form a real bay behind the tracery.
    // Each back wall is wider than the opening and remains visible obliquely.
    box(x,(base+spring+lift)/2,back,half*2+.08,spring+lift-base,.07,roomPaint,'plaster');
    for(const side of [-1,1]){
      box(x+side*half,(base+spring)/2,z-depth/2,.08,spring-base,depth,'#876e52','wood');
      box(x+side*(half-.057),(base+spring)/2,z-.15,.059,spring-base,.21,C.bronze,'metal');
    }
    box(x,base+.025,z-depth/2,half*2+.10,.09,depth,'#9d8366','wood');
    const north=archLine(x,z-.015,half,spring,lift);
    for(let i=1;i<north.length;i++){
      const p=north[i-1],d=north[i];
      quad(p,d,[d[0],d[1],back],[p[0],p[1],back],'#9a8b74','wood');
    }
    const glaze=light?'#b79169':'#82969a';
    // The upper lights retain smoked glass, with subtle variation between
    // adjacent panes and no single sheet of bright yellow at street height.
    for(let i=1;i<north.length;i++){
      const p=north[i-1],d=north[i],bot=spring-.06;
      quad([p[0],bot,fr],[d[0],bot,fr],[d[0],d[1],fr],[p[0],p[1],fr],
           i%5===0?'#a7a997':glaze,'glass');
    }
    const desk=base+.96, mahogany='#724f38',zDesk=back+.45*depth;
    // Joinery around the room has relief, with a raised dado and inset panels.
    box(x,base+.42,back+.053,2*half,.79,.065,'#745540','wood');
    box(x,base+.82,back+.09,2*half,.065,.12,'#9e7757','wood');
    for(let i=-1;i<=1;i++) box(x+i*.68,base+.40,back+.10,.043,.70,.065,'#bc966d','wood');
    box(x, desk,zDesk,half*1.77,.067,.53,mahogany,'wood');
    box(x,desk-.093,zDesk+.21,half*1.64,.13,.07,'#8b6b50','wood');
    for(const d of [-.68,.68]) {
      box(x+d,base+.48,zDesk+.15,.070,.94,.083,mahogany,'wood');
      cyl(x+d,desk-.17,zDesk+.15,.074,.061,.115,'#a88666','wood',7);
      box(x+d*.55,desk-.102,zDesk+.257,.074,.024,.021,C.brass,'metal');
    }
    const lampSide=x<0?-1:1;
    const lx=x+(kind===1?-.47:.45)*lampSide, lz=zDesk+.08;
    // The four studies nearest the doorway have independently lit desks.
    // Their light brushes plaster and walnut within the shallow window bay.
    if(index<2&&b.lamp) b.lamp([lx,desk+.49,lz+.065],'#f8d9a7',2.55,.48);
    cyl(lx,desk+.055,lz,.112,.076,.086,'#ab8657','metal',10);
    cyl(lx,desk+.27,lz,.028,.025,.39,'#bda170','metal',7);
    if(kind===1) {
      // Green glass reading lamp, open and pale under its bent shade.
      polyline([[lx,desk+.44,lz],[lx,desk+.55,lz-.03],[lx,desk+.61,lz+.07]],.026,C.brass);
      box(lx,desk+.59,lz+.085,.46,.051,.19,'#ecd5ac','window',{rx:-.14});
      box(lx,desk+.655,lz+.055,.49,.098,.204,'#577965','glass',{rx:-.14});
      for(const d of [-1,1]) box(lx+d*.246,desk+.61,lz+.06,.022,.095,.206,'#9c8055','metal');
    } else {
      cyl(lx,desk+.56,lz,.238,.115,.24,kind===2?'#e7cb99':'#e1bc87','window',12);
      cyl(lx,desk+.438,lz,.244,.238,.023,'#a58149','metal',12);
      cyl(lx,desk+.686,lz,.118,.112,.027,'#947748','metal',10);
    }
    const bx=x-(lx-x)*.72;
    box(bx,desk+.055,zDesk+.026,.35,.042,.245,'#6a4234','wood',{ry:.14});
    for(const side of [-1,1]) {
      const p0=[bx,desk+.086,zDesk+.18],p1=[bx,desk+.086,zDesk-.109];
      const dx=.217*side,h=desk+.128;
      quad(p0,p1,[bx+dx*.75,h,zDesk-.109],[bx+dx*.75,h,zDesk+.18],'#e5d6b6','paper');
      quad([bx+dx*.75,h,zDesk+.18],[bx+dx*.75,h,zDesk-.109],[bx+dx,desk+.104,zDesk-.115],
           [bx+dx,desk+.104,zDesk+.17],'#d9c9a7','paper');
    }
    if(kind===1) {
      // Shelved, clothbound journals, some leaning against their neighbours.
      for(let row=0;row<2;row++) {
        const yt=base+1.54+row*.58;
        box(x,yt,back+.19,1.38,.066,.22,'#8e6f50','wood');
        let cursor=-.60;
        for(let k=0;k<9;k++) {
          const rand=noise(index*91+row*68+k*3+(x<0?37:14));
          const w=.065+.053*rand, h=.23+.18*noise(k+row*20+rand*31);
          const c=['#8d6048','#706c50','#7c6051','#536d68','#ad8563'][(k+row)%5];
          const lean=k===7?.12:0;
          box(x+cursor+w/2,yt+.038+h/2,back+.18,w,h,.16,c,'wood',{rz:lean});
          if(k%2===1) box(x+cursor+w/2,yt+.12,back+.266,w*.66,.019,.014,'#b7a07b','window');
          cursor+=w+.026;
        }
      }
    } else {
      // A framed geometric study / chart, drawn in bronze against linen.
      const frameX=x+(kind===0?-.14:.10), cy=base+1.99, bz=back+.105;
      box(frameX,cy,bz,1.03,.84,.085,'#8e6a48','wood');
      box(frameX,cy,bz+.047,.91,.72,.025,'#d1c2a0','paper');
      box(frameX,cy,bz+.063,.79,.61,.012,kind===0?'#bac6a6':'#c5bd9c','paper');
      function inkLine(p,q) {
        const dx=q[0]-p[0],dy=q[1]-p[1],scale=.0058/(Math.hypot(dx,dy)||1);
        const w=[dy*scale,-dx*scale];
        const v=(a,t)=>[frameX+a[0]+t*w[0],cy+a[1]+t*w[1],bz+.081];
        quad(v(p,-1),v(q,-1),v(q,1),v(p,1),'#705e45','wood');
      }
      if(kind===0){
        for(let j=0;j<3;j++) {
          const at=a=>{
            const px=Math.cos(a)*.29,py=Math.sin(a)*(.09+j*.038),rot=j*Math.PI/3;
            return [Math.cos(rot)*px-Math.sin(rot)*py,Math.sin(rot)*px+Math.cos(rot)*py];
          };
          for(let k=0;k<20;k++) inkLine(at(k*Math.PI/10),at((k+1)*Math.PI/10));
        }
      }else{
        // Two inscribed polygons make a second, non-numerical study.
        let polygon=[[-.27,-.185],[.256,-.125],[.238,.17],[-.203,.203]];
        for(let n=0;n<3;n++) {
          const inner=[];
          for(let j=0;j<4;j++){
            const A=polygon[j],D=polygon[(j+1)%4];
            inkLine(A,D); inner.push([(A[0]+D[0])*.5,(A[1]+D[1])*.5]);
          }
          polygon=inner;
        }
      }
    }
    // Closed and half-tied curtains hang on a common rod. Unequal pleats
    // are modelled for the whole drop; the far edges fold back into the bay.
    const textile=kind===0?'#987758':kind===1?'#6b7967':'#945e4d';
    const trim=kind===0?'#ad8964':kind===1?'#86917b':'#b58a72';
    const bz=back+.64*depth;
    beam([x-half,spring-.035,bz],[x+half,spring-.035,bz],.023,C.brass);
    for(const d of [-1,1]){
      const face=(t,v)=>{
        const widths=[.41,.34,.17,.29], levels=[spring-.04,spring-.63,base+1.03,base+.12];
        const width=widths[v]+((d<0)===(kind===0)?.09:0), fold=Math.sin(t*5*Math.PI+.40*v);
        return [x+d*(half*.988-t*width),levels[v]-(v===3?.035*fold:0),bz+.057*fold-.09*(1-t)];
      };
      for(let u=0;u<10;u++) for(let v=0;v<3;v++) {
        const A=face(u/10,v),D=face((u+1)/10,v), E=face((u+1)/10,v+1),F=face(u/10,v+1);
        quad(A,D,E,F,u%4===0?trim:textile,'fabric');
      }
      const tie=face(.82,2);
      cyl(tie[0],tie[1]-.08,tie[2]+.025,.027,.014,.13,'#b69b6f','metal',6);
      box(x+d*(half-.067),(spring+base)/2,fr,.091,spring-base,.023,'#8d9a92','glass');
    }
  }
  function piercedBayWall(x,w,base,spring,lift) {
    const half=1.04,edge=w/2,front=9.99,back=9.42;
    box(x,(base+.015)/2,(front+back)/2,w,base+.015,front-back,C.stone);
    for(const s of [-1,1]){
      const width=edge-half;
      box(x+s*(half+width/2),(8.08+base)/2,(front+back)/2,width,8.08-base,front-back,C.stone);
    }
    const arch=archLine(x,front,half,spring,lift);
    for(let i=1;i<arch.length;i++){
      const a=arch[i-1],d=arch[i],t=8.08;
      quad(a,d,[d[0],t,front],[a[0],t,front],C.stone);
      quad(a,[a[0],a[1],back],[d[0],d[1],back],d,'#a9957c');
      quad([d[0],d[1],back],[a[0],a[1],back],[a[0],t,back],[d[0],t,back],C.shade);
    }
  }

  function pointedWindow(x,z,half,base,spring,lift,tone,light=false) {
    const glass=light?'window':'glass',face=z+.035;
    const arch=archLine(x,z,half,spring,lift);
    const deepGallery=half>.95 && base<2;
    if(deepGallery) recessedWingWindow(x,z,half,base,spring,lift,light);
    else for(let i=1;i<arch.length;i++) {
      const p=arch[i-1],q=arch[i];
      quad([p[0],base,z],[q[0],base,z],q,p,tone,glass);
    }
    // A glimpse of drawn damask and a reading lamp breaks the uniform wash of
    // the illuminated lower panes. Their silhouettes sit behind the leadwork.
    if(light && !deepGallery) {
      const curtainZ=z+.016, top=spring-.06, middle=base+(spring-base)*.48;
      for(const side of [-1,1]) {
        const edge=x+side*half, inner=x+side*half*.64, gathered=x+side*half*.90;
        quad([edge,top,curtainZ],[inner,top,curtainZ],[gathered,middle,curtainZ],[edge,middle,curtainZ],
             '#b28763','fabric');
        quad([edge,middle,curtainZ],[gathered,middle,curtainZ],[x+side*half*.77,base,curtainZ],[edge,base,curtainZ],
             '#a37854','fabric');
      }
      const lampX=x+half*.32, lower=base+.29;
      box(lampX,lower+.15,curtainZ+.003,.034,.29,.015,'#725634','metal');
      quad([lampX-.17,lower+.26,curtainZ],[lampX+.17,lower+.26,curtainZ],
           [lampX+.09,lower+.48,curtainZ],[lampX-.09,lower+.48,curtainZ],'#b78e58','fabric');
    }
    // Bronze mullions stand proud of the glass. Three lancets contain a simple
    // trefoil tracery; horizontal transoms read as a single tall window.
    for(const t of [-.5,0,.5]) {
      const x1=x+t*half, top=spring+crown(t,lift)-.04;
      box(x1,(base+top)/2,face,.052,top-base,.06,C.bronze,'metal');
    }
    for(let k=1;k<=3;k++) box(x,base+k*(spring-base)/3,face,2*half,.045,.06,C.bronze,'metal');
    for(const t of [-.5,.5]) {
      const pts=archLine(x+t*half,face+.012,half*.49,spring-.21,lift*.58);
      polyline(pts,.031,C.bronze,'metal');
    }
    ringXY(x,spring+lift*.64,face+.02,half*.17,.027,C.paleBrass,'metal');
    box(x,base-.02,z+.07,half*2+.24,.17,.31,C.trim);
    const outer=archLine(x,z,half+.14,spring,lift+.18);
    ribbon(arch,outer,C.trim,z+.065);
    for(const dx of [-1,1]) {
      box(x+dx*(half+.07),(spring+base)/2,z+.06,.15,spring-base,.15,C.trim);
    }
    polyline(outer,.038,C.shade);
  }

  function cornice(x,y,z,w,depth) {
    box(x,y-.13,z,w,.16,depth,C.shade);
    box(x,y+.01,z+.055,w+.1,.1,depth+.11,C.light);
    box(x,y+.13,z+.01,w,.13,depth+.09,C.trim);
  }
  function spire(x,z,y,h,r) {
    cyl(x,y+.13,z,r*1.3,r*1.3,.26,C.stone);
    cyl(x,y+.41,z,r*.98,r*.86,.42,C.trim);
    cyl(x,y+.68,z,r*1.12,r*.85,.14,C.light);
    cyl(x,y+.66+h/2,z,r*.98,.034,h,C.roof,'roof',8);
    cyl(x,y+h+.76,z,.055,.019,.23,C.brass,'metal',7);
  }
  function roof(x,z,y,w,d,rise) {
    const a=[x-w/2,y,z+d/2], c=[x+w/2,y,z+d/2],
      e=[x+w/2,y,z-d/2], f=[x-w/2,y,z-d/2];
    const cap=Math.max(0,(w-d*.75)/2), r1=[x-cap,y+rise,z],r2=[x+cap,y+rise,z];
    quad(a,c,r2,r1,C.roof,'roof');quad(e,f,r1,r2,C.roof,'roof');
    b.tri(f,a,r1,C.ridge,options('roof'));b.tri(c,e,r2,C.roof,options('roof'));
    beam(r1,r2,.075,C.ridge);
    [a,f].forEach(p=>beam(p,r1,.065,C.ridge));[c,e].forEach(p=>beam(p,r2,.065,C.ridge));
  }

  // The archivolts are cut from separate stone voussoirs. A cross-section
  // defines the bevel, shadow hollow and drip lip; oblique views see their
  // intrados and the depth between the limestone surround and glazing.
  function archMoulding(x, z, half, spring, lift, base, section, jointed=false) {
    const rings=section.map(([offset,projection])=>{
      const rim=archLine(x,z+projection,half+offset,spring,lift+offset);
      return [[x-half-offset,base,z+projection],...rim,[x+half+offset,base,z+projection]];
    });
    for(let k=0;k<rings.length-1;k++){
      const inner=rings[k],outer=rings[k+1],color=section[k][2];
      for(let j=0;j<inner.length-1;j++) {
        const shade=jointed && j>0 && j<inner.length-2 && j%4===0 && k===2 ? '#d1bca3' : color;
        quad(inner[j],outer[j],outer[j+1],inner[j+1],shade);
      }
    }
    if(jointed){
      const a=rings[2],c=rings[Math.min(4,rings.length-1)];
      for(let j=2;j<a.length-2;j+=2) beam(a[j],c[j],.009,'#9e8c74','stone');
    }
  }
  function tabernacle(x,z,base,scale) {
    // A carved stone finial on a square-to-octagonal plinth. Ribbed sides
    // crown each buttress and cast changing shadows over adjacent bays.
    const s=scale;
    box(x,base+.06*s,z,.76*s,.12*s,.74*s,C.trim);
    cyl(x,base+.37*s,z,.35*s,.29*s,.60*s,'#d6c1a6','stone',8);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+Math.PI/4;
      cyl(x+.31*s*Math.sin(a),base+.40*s,z+.31*s*Math.cos(a),.068*s,.05*s,.58*s,C.light,'stone',6);
    }
    cyl(x,base+.75*s,z,.38*s,.25*s,.16*s,C.light,'stone',8);
    cyl(x,base+1.37*s,z,.33*s,.036*s,1.12*s,C.trim,'stone',8);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      for(const y of [.98,1.3,1.6]){
        const r=(1.91-y)*.25*s;
        const X=x+r*Math.sin(a), Z=z+r*Math.cos(a);
        const tip=[X+.13*s*Math.sin(a),base+(y+.14)*s,Z+.13*s*Math.cos(a)];
        b.tri([X-.06*s,base+(y-.06)*s,Z],[X+.06*s,base+(y-.06)*s,Z],tip,C.light,options('stone'));
      }
    }
    cyl(x,base+2.01*s,z,.075*s,.015*s,.25*s,C.light,'stone',7);
  }
  function gable(x,z,base,half,height,depth,kind) {
    const a=[x-half,base,z],p=[x,base+height,z],c=[x+half,base,z];
    b.tri(a,c,p,C.stone,options('stone'));
    quad(a,p,[x,base+height,z-depth],[x-half,base,z-depth],C.roof,'roof');
    quad(p,c,[x+half,base,z-depth],[x,base+height,z-depth],C.roof,'roof');
    for(const side of [-1,1]){
      const start=[x+side*half,base,z+.1], end=[x,base+height,z+.1];
      beam(start,end,.13,C.trim,'stone');
      beam([start[0],base-.18,z+.08],[x,base+height-.18,z+.08],.048,C.shade,'stone');
      for(const t of [.24,.49,.72]){
        const xx=x+side*half*(1-t),y=base+t*height;
        const tip=[xx+side*.15,y+.33,z+.08];
        b.tri([xx-side*.09,y-.05,z+.16],[xx+side*.11,y+.03,z+.16],tip,C.light,options('stone'));
        b.tri([xx+side*.11,y+.03,z], [xx+side*.11,y+.03,z+.16],tip,C.shade,options('stone'));
      }
    }
    if(kind==='pavilion'){
      // Deep blind arcading flanks an inset upper lancet. The three motifs
      // are individually proportioned to the sloping stone pediment.
      for(const side of [-1,0,1]){
        const xx=x+side*(half*.45),wid=side ? .28 : .50;
        const bottom=base-.2, spr=base+(side?.35:.83), rise=side?.52:.91;
        pointedWindow(xx,z+.025,wid,bottom,spr,rise,side?'#827b6f':'#a18e74');
        archMoulding(xx,z+.07,wid+.04,spr,rise,bottom,[[0,0,C.deep],[.065,.13,C.trim],[.12,.07,C.shade]]);
      }
      cyl(x,base+height+.28,z,.09,.02,.55,C.brass,'metal',8);
    }
  }
  function bayButtress(x,z,capitalHeight,withFinial) {
    // Four reductions in section make a projecting, structurally continuous
    // buttress rather than a rectangular pilaster applied to the wall.
    box(x,.42,z+.31,1.16,.84,1.13,'#ad9880');
    cornice(x,.86,z+.41,1.14,.98);
    box(x,1.65,z+.22,.92,1.48,.91,'#d1baa0');
    box(x,2.55,z+.23,1.02,.22,.99,C.trim);
    box(x,capitalHeight/2+1.28,z+.14,.73,capitalHeight-2.56,.79,C.stone);
    for(const side of [-1,1]) {
      const xx=x+side*.326;
      cyl(xx,(capitalHeight+1.02)/2,z+.53,.104,.09,capitalHeight-1.04,C.trim,'stone',8);
      cyl(xx,capitalHeight-.1,z+.53,.12,.17,.18,C.light,'stone',8);
    }
    for(const y of [2.82,5.18,capitalHeight]){
      box(x,y,z+.34,.85,.095,.81,C.shade);
      box(x,y+.11,z+.35,.90,.12,.84,C.trim);
    }
    if(withFinial) tabernacle(x,z+.38,capitalHeight+.21,.92);
  }
  function tower(x,z,base,low,rad) {
    // Elliptical oriels at the extremities of the facade. Five exposed facets
    // span the corner, with an actual ambulatory and lantern above the parapet.
    const sides=10, seg=Math.PI*2/sides;
    cyl(x,base+low*.5,z,rad,rad,low,'#d8c2a6','stone',sides);
    for(const [y,ratio,h] of [[.38,1.06,.76],[1,1.08,.19],[4.78,1.06,.18],[7.44,1.07,.22],[low-.23,1.10,.29]]){
      cyl(x,base+y,z,rad*ratio,rad*ratio,h,C.trim,'stone',sides);
    }
    for(let i=0;i<sides;i++){
      const a=(i+.5)*seg;
      const out=[Math.cos(a), Math.sin(a)], tangent=[-out[1],out[0]];
      const R=rad*Math.cos(seg*.5)+.035;
      const xyz=(u,y,r=R)=>[x+out[0]*r+tangent[0]*u,base+y,z+out[1]*r+tangent[1]*u];
      const wid=rad*.213;
      for(const [bottom,spr,rise] of [[1.27,3.52,.88],[5.13,6.49,.63],[7.76,low-1.15,.55]]){
        const core=archLine(0,0,wid,spr,rise);
        const rim=core.map(p=>xyz(p[0],p[1],R+.045));
        const outer=archLine(0,0,wid+.12,spr,rise+.12).map(p=>xyz(p[0],p[1],R+.19));
        for(let k=1;k<rim.length;k+=2){
          const l=k-1,h=k+1;
          quad(xyz(core[l][0],bottom),xyz(core[h][0],bottom),rim[h],rim[l],i%4===1?'#c7a77f':'#879287','glass');
          quad(rim[l],rim[h],outer[h],outer[l],C.trim);
        }
        for(const s of [-1,1]) beam(xyz(s*(wid+.08),bottom,R+.15),xyz(s*(wid+.08),spr,R+.15),.06,C.trim,'stone');
        beam(xyz(0,bottom,R+.09),xyz(0,spr+rise,R+.09),.045,C.trim,'stone');
      }
      const edge=[x+rad*Math.cos(i*seg),z+rad*Math.sin(i*seg)];
      if(i%2===0) {
        cyl(edge[0],base+(low+1.15)/2,edge[1],.119,.092,low-1.15,C.trim,'stone',8);
        tabernacle(edge[0],edge[1],base+low-.18,.75);
      }
    }
    const yTop=base+low;
    cyl(x,yTop+.53,z,rad*.92,rad*.79,1.06,'#9a927d','stone',sides);
    cyl(x,yTop+1.2,z,rad*.9,rad*.90,.24,C.light,'stone',sides);
    for(const [lift,rb,rt,h,col] of [[1.61,.98,.78,.62,C.roof],[2.28,.78,.71,.72,'#587067'],[3.17,.71,.51,1.06,C.roof],[4.38,.51,.15,1.36,C.roof],[5.26,.15,.033,.42,C.ridge]]){
      cyl(x,yTop+lift,z,rb*rad,rt*rad,h,col,'roof',sides);
    }
    cyl(x,yTop+5.68,z,.07,.012,.48,C.brass,'metal',8);
  }
  function geometricFigure(x,z,y,side) {
    // Two anonymous figures of study. A folded book and drafting compass
    // identify their occupations. These are newly modelled stone objects.
    const cloak='#cbbb9e',light='#e6d8b9',shadow='#a79b81';
    box(x,y-.05,z,.67,.14,.50,C.shade);
    box(x,y+.08,z,.72,.13,.56,C.light);
    cyl(x,y+.52,z,.26,.185,.78,cloak,'stone',9);
    cyl(x,y+1.02,z,.19,.245,.35,cloak,'stone',9);
    cyl(x,y+1.21,z,.105,.10,.15,light,'stone',8);
    ellipse(x,y+1.39,z+.015,.145,.183,.137,light,'stone');
    ellipse(x,y+1.49,z-.027,.15,.116,.143,shadow,'stone');
    for(const d of [-1,1]){
      const elbow=[x+d*.28,y+.92,z+.11],wrist=[x+d*.12,y+.96,z+.255];
      beam([x+d*.19,y+1.16,z-.01],elbow,.077,cloak,'stone');
      beam(elbow,wrist,.058,light,'stone');
      for(const off of [1,2]) beam([x+d*.081*off,y+.90,z+.105],[x+d*.108*off,y+.17,z+.136],.018,shadow,'stone');
    }
    if(side<0){
      box(x-.075,y+.99,z+.254,.15,.19,.047,light,'stone',{ry:-.36,rx:-.18});
      box(x+.075,y+.99,z+.254,.15,.19,.047,light,'stone',{ry:.36,rx:-.18});
    }else{
      const hub=[x,y+1.07,z+.265];
      for(const d of [-1,1]) beam(hub,[x+d*.12,y+.82,z+.285],.017,'#9a8158','metal');
    }
  }

  // Wing pavilions with tiered sills and warm vertical windows. The flat stone
  // is recessed behind the outer columns to give the side light real relief.
  const wings=[[-26,-4.1],[4.1,26]];
  for(const [start,end] of wings) {
    const mid=(start+end)/2,w=end-start,z=9.7;
    // The front envelope below is assembled around the actual window openings.
    box(mid,.39,9.99,w,.78,.3,C.shade);
    cornice(mid,.82,10,w,.37);
    cornice(mid,6.39,10,w,.33);cornice(mid,8.1,9.92,w+.2,.65);
    roof(mid,3.8,8.2,w+.46,12.4,3.4);
    for(let j=0;j<5;j++) {
      const x=start+(j+.5)*w/5;
      piercedBayWall(x,w/5,1.27,4.24,1.35);
      // Rusticated courses with staggered joints survive even on small screens.
      for(let course=0;course<8;course++) {
        const y=1.02+course*.65;
        for(const s of [-1,1]) box(x+s*1.64,y,10.008,1.05,.022,.027,'#c7af92');
        const dx=(course%2 ? -.29 : .31)*(w/5);
        if(Math.abs(dx)>1.1) box(x+dx,y+.31,10.008,.019,.6,.026,'#c7af92');
      }
      pointedWindow(x,10.045,1.03,1.27,4.24,1.35,j%3===0?'#a2947d':(j%2?'#d6a770':'#e1b77f'),j%3!==0);
      box(x,1.09,10.16,2.45,.2,.44,C.trim);
      // Paired narrow attic lights beneath the projecting roof.
      for (const d of [-.41,.41]) {
        box(x+d,7.28,10.014,.59,.99,.085,C.shade);
        box(x+d,7.28,10.072,.42,.77,.06,j%2?C.pane:'#bb996f','glass');
        box(x+d,7.28,10.113,.035,.76,.034,C.bronze,'metal');
      }
      if(j%2===0) {
        const pz=8.13, bot=8.28;
        box(x,bot+.57,pz,1.57,1.15,.76,C.trim);
        const lhs=[x-.93,bot+1.07,pz+.47],rhs=[x+.93,bot+1.07,pz+.47],peak=[x,bot+2.02,pz+.47];
        b.tri(lhs,rhs,peak,C.stone,options('stone'));
        polyline([lhs,peak,rhs],.09,C.ridge);
        pointedWindow(x,pz+.48,.43,bot+.22,bot+1.01,.36,'#b5b0a0');
      }
      const xp=start+j*w/5;
      if(j>0) {
        box(xp,3.66,10.1,.54,5.62,.38,C.trim);
        for (const h of [1.07,5.86,6.06]) box(xp,h,10.17,.66,.15,.39,C.light);
        box(xp,7.28,10.04,.35,1.22,.38,C.trim);
      }
    }
    for (const x of [start+.04,end-.04]) {
      box(x,4.2,10.03,.7,7.82,.51,C.trim);
      for(let n=0;n<9;n++) box(x,1.22+n*.7,10.31,.77,.15,.11,C.light);
      spire(x,10,8.19,2,.48);
    }
  }

  // Two taller street-facing cross gables and a facet-sided pavilion break
  // each wing into a sequence of galleries, towers and deep window bays.
  for(const side of [-1,1]) {
    for(const [i,offset] of [6.29,10.67,15.05,19.43].entries()) {
      const x=side*offset, spring=4.24,base=1.27,rise=1.35,w=1.03;
      archMoulding(x,10.095,w,spring,rise,base,[
        [0,0,C.deep],[.09,.23,'#af997d'],[.16,.40,C.trim],[.23,.46,C.light],
        [.30,.38,C.shade],[.39,.54,C.trim],[.46,.57,C.light],[.50,.38,C.stone]
      ],true);
      // A pierced apron projects over the battered gallery plinth.
      box(x,.92,10.36,2.98,.24,.75,C.trim);
      for(let j=0;j<5;j++){
        const xx=x+(j-2)*.49;
        box(xx,1.11,10.56,.07,.27,.13,C.shade);
        box(xx,1.28,10.49,.19,.09,.18,C.light);
      }
      const major=i%2===1, shoulder=major?9.15:7.45;
      for(const s of [-1,1]) bayButtress(x+s*1.86,10.02,shoulder,major);
      if(major) {
        box(x,7.63,10.13,3.66,1.77,.63,'#cfb79a');
        for(const dx of [-.92,0,.92]) pointedWindow(x+dx,10.47,.30,7.15,7.70,.61,'#91a397');
        cornice(x,8.54,10.28,3.89,.69);
        gable(x,10.64,8.63,1.98,i===1?3.86:3.40,4.1,'pavilion');
      } else {
        // A shallow open balustrade and a high crest are visible against the
        // roof, with visual air between the stone uprights.
        box(x,8.39,10.23,3.69,.12,.40,C.trim);
        box(x,8.97,10.23,3.69,.14,.40,C.trim);
        for(let j=-3;j<=3;j++) {
          cyl(x+j*.48,8.68,10.23,.077,.10,.48,C.trim,'stone',8);
          cyl(x+j*.48,8.86,10.23,.11,.104,.12,C.light,'stone',8);
        }
      }
    }
    tower(side*23.82,9.50,.0,10.59,1.89);
    // The outer, recessed tower rises over the ridge in profile and links the
    // central dome to both ends of the promenade.
    const tx=side*18.50,tz=2.9;
    cyl(tx,10.18,tz,1.46,1.44,2.45,C.stone,'stone',8);
    cyl(tx,11.50,tz,1.62,1.58,.22,C.trim,'stone',8);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      cyl(tx+1.31*Math.cos(a),12.14,tz+1.31*Math.sin(a),.095,.08,1.14,C.trim,'stone',8);
    }
    cyl(tx,12.18,tz,1.11,1.11,1.14,'#6a746d','glass',8);
    cyl(tx,12.87,tz,1.61,1.44,.26,C.trim,'stone',8);
    cyl(tx,14.31,tz,1.43,.24,2.63,C.roof,'roof',8);
    cyl(tx,15.90,tz,.35,.034,.70,C.brass,'metal',8);
  }

  // The higher central pavilion surrounds an actual opening through the wall.
  for(const sign of [-1,1]) {
    const x=sign*3;
    box(x,5.78,9.67,2.58,11.56,.63,C.stone);
    box(sign*3.91,6.03,10.07,.68,12.06,.66,C.trim);
    box(sign*3.91,.67,10.19,1.03,1.34,.91,C.shade);
    for(const y of [1.42,5.68,8.25,10.82,12.12]) cornice(sign*3.91,y,10.1,.81,.79);
    for(const dx of [-.19,.19]) cyl(sign*3.91+dx,9.39,10.42,.11,.1,5.18,C.light,'stone',8);
    spire(sign*3.91,10,12.2,2.75,.62);
    pointedWindow(sign*2.82,10.015,.58,7.03,8.91,1.38,'#9bae9f');
  }
  box(0,7.56,9.67,3.43,4.1,.63,C.stone);
  const portalZ=10.10, crownIn=archLine(0,portalZ,1.7,3.04,2.48);
  const crownOut=archLine(0,portalZ,2.13,3.04,2.86);
  for(let i=1;i<crownIn.length;i++) {
    const p=crownIn[i-1],q=crownIn[i];
    quad(p,q,[q[0],5.68,portalZ],[p[0],5.68,portalZ],C.stone);
  }
  ribbon(crownIn,crownOut,C.trim,10.19);
  polyline(crownOut,.07,C.shade);polyline(crownIn,.06,C.paleBrass);
  for(const side of [-1,1]) {
    box(side*1.92,1.55,10.14,.42,3.1,.37,C.trim);
    box(side*2.15,.24,10.17,.76,.48,.57,C.shade);
    cyl(side*2.12,1.76,10.26,.105,.105,2.53,C.light);
    for(const y of [.52,2.98]) cyl(side*2.12,y,10.26,.19,.18,.15,C.trim);
  }
  // The fixed transom sits above head height. Its irregular fan of bronze
  // ribs is clearly visible through the skylit canopy as the camera nears it.
  const arch=archLine(0,10.035,1.63,3.05,2.39);
  for(let i=1;i<arch.length;i++) {
    b.tri([0,3.05,10.035],arch[i],arch[i-1],i%4===0?'#e7c086':'#d5ae76',options('window'));
    if(i%2===0) beam([0,3.05,10.07],arch[i],.036,C.bronze);
  }
  box(0,3.07,10.11,3.52,.15,.21,C.bronze,'metal');
  for(const side of [-1,1]) {
    const group=side<0?'entryLeft':'entryRight',cx=side*.85,extra={group};
    // A brass edged walnut leaf: panels, glass, rails, lockplate and pulls
    // all share the same actual world-space hinge.
    box(cx,.594,9.995,1.68,1.188,.125,C.wood,'wood',extra);
    box(cx,2.914,9.995,1.68,.252,.125,C.wood,'wood',extra);
    for(const d of [-1,1]) box(cx+d*.759,1.91,9.995,.159,1.97,.125,C.wood,'wood',extra);
    // Clear central lights open sightlines onto the physical lobby; tinted
    // side-lights and bevelled borders catch the reflection of the quay.
    for(const d of [-1,1]){
      box(cx+d*.562,1.98,10.052,.19,1.50,.021,'#c2ac91','glass',extra);
      box(cx+d*.459,1.98,10.09,.026,1.58,.04,C.paleBrass,'metal',extra);
    }
    // An amber lower pane beneath a cooler high reflection makes the pair of
    // glazed doors read warmly even when the sky fills the upper glass.
    box(cx,1.54,10.085,1.23,.25,.014,'#bd8b50','window',extra);
    box(cx,1.91,10.103,1.35,.044,.041,C.brass,'metal',extra);
    for(const dx of [-.31,.31]) {
      const arch=archLine(cx+dx,10.112,.285,2.34,.32);
      polyline(arch,.018,C.brass,'metal',extra);
    }
    for(const d of [-1,1]) {
      const X=cx+d*.30;
      box(X,.64,10.074,.50,.70,.035,'#765039','wood',extra);
      for (const j of [-1,1]){
        box(X+j*.225,.64,10.108,.036,.68,.034,C.brass,'metal',extra);
        box(X,.64+j*.304,10.108,.45,.036,.034,C.brass,'metal',extra);
      }
    }
    for(const dx of [-.73,.73]) box(cx+dx,1.5,10.09,.13,2.97,.07,C.bronze,'metal',extra);
    for(const h of [.13,1.07,2.89]) box(cx,h,10.10,1.64,.11,.08,C.brass,'metal',extra);
    box(cx,1.96,10.11,.035,1.77,.05,C.brass,'metal',extra);
    const handle=cx-side*.47;
    box(handle,1.27,10.12,.105,.39,.045,C.brass,'metal',extra);
    beam([handle,1.15,10.24],[handle,1.43,10.24],.038,C.paleBrass,'metal',extra);
    for(const h of [1.15,1.43]) beam([handle,h,10.10],[handle,h,10.24],.031,C.paleBrass,'metal',extra);
  }

  // A recessed rose in the street gable catches the evening light.
  box(0,10.6,9.67,7.62,2.15,.63,C.stone);
  b.tri([-3.77,11.56,10.01],[3.77,11.56,10.01],[0,14.17,10.01],C.stone,options('stone'));
  polyline([[-3.81,11.52,10.08],[0,14.23,10.08],[3.81,11.52,10.08]],.14,C.trim);
  box(0,8.12,10.07,6.85,.16,.29,C.trim);
  // A deep inner tympanum behind the cathedral window. The broad front gable
  // recedes towards smoke-coloured glass, framed by several angled reveals.
  const tymZ=10.048,tymBase=7.86,tymSpring=10.42,tymRise=3.05,tymR=2.44;
  const tym=archLine(0,tymZ,tymR,tymSpring,tymRise);
  for(let i=1;i<tym.length;i++){
    const a=tym[i-1],d=tym[i];
    quad([a[0],tymBase,tymZ],[d[0],tymBase,tymZ],d,a,i%3?'#988775':'#a2947d','stone');
  }
  archMoulding(0,10.065,tymR,tymSpring,tymRise,tymBase,[
    [0,0,'#766c5d'],[.13,.15,'#ad9782'],[.21,.34,C.trim],[.31,.27,'#9b876e'],
    [.46,.47,'#e1c9aa'],[.54,.51,C.light],[.62,.31,C.shade]
  ],true);
  // A real interrupted balcony below the wheel and a bank of five narrow
  // lancets support it. Each window has its own glazing and jambs.
  for(let i=-2;i<=2;i++){
    const x=i*.77, bot=7.96,spr=8.57+.10*Math.abs(i);
    pointedWindow(x,10.102,.27,bot,spr,.55,i%2?'#928b80':'#beac8b');
    archMoulding(x,10.125,.275,spr,.55,bot,[[0,0,C.deep],[.075,.16,C.trim],[.12,.10,C.shade]]);
  }
  const rx=0,ry=10.84,rz=10.12,rr=1.50;
  for(let n=0;n<64;n++){
    const a=n*Math.PI/32,d=(n+1)*Math.PI/32;
    const palette=['#897158','#768f89','#ad956d','#829a8c','#8c796b','#a49e83','#768b88','#c4a476'];
    const tint=palette[Math.floor(n/4)%palette.length];
    b.tri([rx,ry,rz],[rr*Math.cos(a),ry+rr*Math.sin(a),rz],[rr*Math.cos(d),ry+rr*Math.sin(d),rz],tint,options('glass'));
  }
  const ring=(r,z)=>Array.from({length:49},(_,i)=>[r*Math.cos(i*Math.PI/24),ry+r*Math.sin(i*Math.PI/24),z]);
  const rings=[[rr,rz+.015],[1.58,rz+.19],[1.68,rz+.24],[1.74,rz+.12],[1.83,rz+.29],[1.89,rz+.30]].map(([radius,z])=>ring(radius,z));
  for(let j=1;j<rings.length;j++) for(let i=1;i<rings[j].length;i++)
    quad(rings[j-1][i-1],rings[j-1][i],rings[j][i],rings[j][i-1],['',C.deep,C.trim,C.shade,C.light,C.trim][j]);
  ringXY(0,ry,rz+.22,.29,.065,C.trim,'stone');
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, radial=(r,t,z)=>[r*Math.cos(a)-t*Math.sin(a),ry+r*Math.sin(a)+t*Math.cos(a),z];
    const loop=[radial(.31,0,rz+.12),radial(.57,-.11,rz+.13),radial(.89,-.22,rz+.14),
                radial(1.12,-.20,rz+.14),radial(1.36,-.11,rz+.14),radial(1.46,0,rz+.14),
                radial(1.36,.11,rz+.14),radial(1.12,.20,rz+.14),radial(.89,.22,rz+.14),
                radial(.57,.11,rz+.13),radial(.31,0,rz+.12)];
    polyline(loop,.051,C.trim,'stone');
    ringXY(1.08*Math.cos(a),ry+1.08*Math.sin(a),rz+.205,.13,.025,C.paleBrass,'metal');
    beam(radial(1.53,0,rz+.18),radial(1.85,0,rz+.31),.017,C.shade,'stone');
  }
  // Stepped gable moulding and three-dimensional crockets introduce a broken
  // silhouette at the centre without raising the wings to dome height.
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=s*(3.43-i*.62), y=11.83+i*.423;
      box(x,y,10.15,.49,.20,.48,'#ceba9f');
      cyl(x,y+.20,10.21,.116,.07,.27,C.trim,'stone',6);
    }
  }
  tabernacle(0,10.09,14.13,.53);

  // The main portal reads at three scales: a deep bevel of stone around
  // the door, separate sculpture niches and an open fretwork gallery below
  // the rose. Feet, door leaves and the clear approach keep human proportions.
  archMoulding(0,10.20,1.72,3.04,2.48,.23,[
    [0,0,C.deep],[.07,.14,C.trim],[.15,.18,C.shade],[.24,.31,C.light],
    [.33,.28,'#b09b7c'],[.45,.43,C.trim],[.51,.46,C.light]
  ],true);
  for(const side of [-1,1]){
    const x=side*3.18,z=10.47;
    box(x,3.17,z,.88,.19,.60,C.shade);
    box(x,3.34,z,.99,.14,.74,C.trim);
    cyl(x,3.51,z+.06,.34,.28,.20,C.light,'stone',8);
    geometricFigure(x,z+.085,3.59,side);
    gable(x,z+.35,5.30,.55,.72,.57,'niche');
    for(const s of [-1,1]){
      cyl(x+s*.40,4.36,z+.16,.065,.057,1.78,C.trim,'stone',7);
      cyl(x+s*.40,5.24,z+.16,.09,.11,.11,C.light,'stone',7);
    }
    tabernacle(x,z+.06,6.05,.41);
    for(const h of [6.65,7.09,7.53,7.97]){
      box(side*3.92,h,10.24,.84,.13,.69,C.trim);
    }
  }
  // The gallery balustrade under the rose is scalloped and projects a full
  // half metre, carried on carved brackets.
  cornice(0,6.83,10.23,6.11,.72);
  for(let i=-4;i<=4;i++){
    const x=i*.61;
    box(x,6.62,10.39,.21,.27,.49,C.shade);
    const a=[x-.105,6.76,10.72],c=[x+.105,6.76,10.72],d=[x,6.32,10.25];
    b.tri(a,c,d,C.trim,options('stone'));
    const wx=x+.005;
    archMoulding(wx,10.47,.235,7.36,.25,7.00,[[0,0,C.deep],[.065,.16,C.light],[.11,.10,C.shade]]);
  }
  box(0,7.77,10.42,6.12,.16,.67,C.trim);
  for(const side of [-1,1]) {
    const xx=side*2.16;
    archMoulding(xx,10.09,.31,10.76,.67,9.64,[[0,.02,C.shade],[.09,.18,C.trim],[.15,.13,C.stone]]);
    tabernacle(side*3.89,10.24,12.29,.65);
  }

  // Eight-sided river lantern and tapered dome rise behind the street gable.
  const dz=1.05;
  cyl(0,11.23,dz,4.81,4.81,5.07,C.stone,'stone',16);
  cyl(0,13.62,dz,5.01,5.12,.30,C.trim,'stone',16);
  for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/8,rad=4.81*Math.cos(Math.PI/16)+.032;
    const place=(u,y,offset=0)=>[
      Math.sin(a)*(rad+offset)+Math.cos(a)*u,y,
      dz+Math.cos(a)*(rad+offset)-Math.sin(a)*u];
    const wid=.45,spr=12.56,rise=.62, bot=10.88;
    const arcs=archLine(0,0,wid,spr,rise);
    for(let j=1;j<arcs.length;j++){
      const A=arcs[j-1],D=arcs[j];
      const tint=i%3===0?'#7f938b':(j%5===0?'#9a9582':'#a18968');
      quad(place(A[0],bot,.04),place(D[0],bot,.04),place(D[0],D[1],.04),
           place(A[0],A[1],.04),tint,i%3===0?'glass':'window');
    }
    const profile=arcs.map(A=>place(A[0],A[1],.11));
    polyline(profile,.077,C.trim,'stone');
    for(const s of [-1,1]){
      beam(place(s*wid,bot,.12),place(s*wid,spr,.12),.072,C.trim,'stone');
      const P=place(s*.64,12.08,.12);
      cyl(P[0],P[1],P[2],.134,.113,2.71,'#d2bea2','stone',8);
      const inset=archLine(0,0,.20,spr-.27,.42).map(v=>place(s*.209+v[0],v[1],.12));
      polyline(inset,.031,C.bronze);
    }
    beam(place(0,bot,.13),place(0,spr+rise,.13),.050,C.trim,'stone');
    for(const y of [11.53,12.17]) beam(place(-wid,y,.13),place(wid,y,.13),.031,C.bronze);
  }

  const profile=[[13.77,5.00],[14.1,4.96],[15.35,4.75],[16.43,4.23],[17.58,3.54],[18.87,2.59],[19.89,1.69],[20.61,.96],[20.95,.73]];
  for(let i=1;i<profile.length;i++){
    const [y,r]=profile[i-1],[y1,r1]=profile[i];
    cyl(0,(y+y1)/2,dz,r,r1,y1-y,i%2?C.roof:'#526f65','roof',24);
    for(let j=0;j<12;j++){
      const th=j*Math.PI/6;
      beam([Math.sin(th)*r,y,dz+Math.cos(th)*r],[Math.sin(th)*r1,y1,dz+Math.cos(th)*r1],.06,C.ridge);
    }
  }
  // Convex brass seams and copper bands respond to side lighting. Slender
  // flutes stand proud of the copper cladding all the way to the lantern.
  for(let i=1;i<profile.length;i++){
    const [ya,ra]=profile[i-1], [yb,rb]=profile[i];
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12,delta=.018;
      const p=(y,r,aa)=>[Math.sin(aa)*r,y,dz+Math.cos(aa)*r];
      quad(p(ya,ra,a-delta),p(yb,rb,a-delta),p(yb,rb+.075,a),p(ya,ra+.075,a),j%2?'#455f56':'#849481','metal');
      quad(p(ya,ra+.075,a),p(yb,rb+.075,a),p(yb,rb,a+delta),p(ya,ra,a+delta),'#415750','metal');
    }
    if([1,3,5].includes(i)){
      const ring=[];
      for(let q=0;q<=32;q++){
        const a=q*Math.PI/16;ring.push([Math.cos(a)*(rb+.04),yb,dz+Math.sin(a)*(rb+.04)]);
      }
      polyline(ring,.033,'#728274','metal');
    }
  }
  cyl(0,21.08,dz,.88,.94,.27,C.trim,'stone',12);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4, x=.70*Math.cos(a), z=dz+.70*Math.sin(a);
    cyl(x,21.77,z,.081,.069,1.22,'#d7b98d','stone',8);
    cyl(x,22.35,z,.10,.13,.12,C.trim,'stone',8);
  }
  cyl(0,21.77,dz,.45,.43,1.22,'#ad956c','window',8);
  cyl(0,22.48,dz,.88,.97,.21,C.paleBrass,'metal',12);
  cyl(0,22.72,dz,.98,.78,.29,C.roof,'roof',12);
  cyl(0,23.04,dz,.78,.42,.43,C.roof,'roof',12);
  cyl(0,23.34,dz,.42,.14,.24,C.ridge,'metal',12);
  cyl(0,24.00,dz,.062,.022,1.22,C.brass,'metal',8);
  const ax=(a,t)=>[.26*Math.cos(a),23.75+.26*Math.sin(a)*Math.cos(t),dz+.26*Math.sin(a)*Math.sin(t)];
  for(const tilt of [.6,1.83]){
    const pts=[];for(let i=0;i<=16;i++)pts.push(ax(i*Math.PI/8,tilt));
    polyline(pts,.028,C.paleBrass,'metal');
  }

  // The marquise bows both out over the quay and up towards its crown. Its
  // glass roof, underside coffering, cornice, brackets and individual warm
  // downlights are modelled at their own depths, including behind the valance.
  const halfSpan=3.86, count=18;
  const canopyY=x=>4.17+.61*(1-(Math.abs(x)/halfSpan)**1.7);
  const edgeZ=x=>14.59+1.04*Math.cos(x*Math.PI/(2*halfSpan));
  const canopyPoint=(x,t,drop=0)=>[x,canopyY(x)-.115*t-drop,10.34+t*(edgeZ(x)-10.34)];
  const roofTones=['#a19b86','#b8ad8b','#c3b89d','#abac96'];
  for(let i=0;i<count;i++){
    const x0=-halfSpan+i*2*halfSpan/count,x1=-halfSpan+(i+1)*2*halfSpan/count;
    for(let j=0;j<4;j++){
      const a=j/4,c=(j+1)/4;
      quad(canopyPoint(x0,a),canopyPoint(x1,a),canopyPoint(x1,c),canopyPoint(x0,c),
           roofTones[(i+j)%4],'glass');
      if(i%2===0) beam(canopyPoint(x0,a,.041),canopyPoint(x0,c,.041),.039,C.bronze);
      beam(canopyPoint(x0,a,.072),canopyPoint(x1,a,.072),j%2?.042:.065,C.bronze);
    }
    const A=canopyPoint(x0,1),B=canopyPoint(x1,1);
    const belt=(p,dy,dz)=>[p[0],p[1]+dy,p[2]+dz];
    // Cool verdigris upper fascia above a warm strip of concealed glass. The
    // folded lower brass edge picks up the foyer light at grazing incidence.
    quad(belt(A,.025,0),belt(B,.025,0),belt(B,-.12,.045),belt(A,-.12,.045),'#755d43','metal');
    quad(belt(A,-.12,.045),belt(B,-.12,.045),belt(B,-.225,.035),belt(A,-.225,.035),'#9f8661','metal');
    quad(belt(A,-.225,.035),belt(B,-.225,.035),belt(B,-.26,.035),belt(A,-.26,.035),'#e5c187','lampglass');
    beam(belt(A,.04,.035),belt(B,.04,.035),.046,C.brass);
    beam(belt(A,-.30,.015),belt(B,-.30,.015),.055,C.paleBrass);
    // A restrained forged scallop at the edge; open space between adjacent
    // arcs is visible when looking up from the pavement.
    const center=(x0+x1)/2;
    const low=canopyPoint(center,1,.34),tip=canopyPoint(center,1,.41);
    polyline([belt(A,-.28,0),low,belt(B,-.28,0)],.025,C.bronze);
    if(i%3===1) beam(low,tip,.02,C.brass);
  }
  for(const side of [-1,1]){
    const x=side*3.48,z=14.42;
    cyl(x,.16,z,.27,.24,.32,C.shade,'stone',8);
    cyl(x,.52,z,.171,.146,.44,C.bronze,'metal',10);
    cyl(x,2.09,z,.112,.091,2.77,C.bronze,'metal',10);
    for(const off of [-1,1]){
      cyl(x+off*.069,2.05,z+.063,.027,.025,2.67,C.brass,'metal',6);
    }
    cyl(x,3.62,z,.13,.24,.30,C.brass,'metal',10);
    for(const a of [.41,.69,3.39,3.72]) cyl(x,a,z,.16,.16,.069,C.brass,'metal',10);
    const interior=[[x,3.05,z],[x-side*.09,3.22,z],[x-side*.20,3.45,z],
      [x-side*.45,3.69,z],[x-side*.83,3.87,z],[x-side*1.18,3.99,z],[x-side*1.43,4.03,z]];
    polyline(interior,.06,C.bronze);
    polyline([[x,3.18,z],[x,3.38,z-.29],[x,3.66,z-.54],[x,3.82,z-.87],[x,3.91,z-1.08]],.06,C.bronze);
    for(const t of [.30,.56,.86]){
      const xx=x-side*t,cy=3.63+t*.28,rr=.14+t*.034;
      ringXY(xx,cy,z+.015,rr,.023,C.brass,'metal');
    }
    const xside=side*halfSpan;
    beam(canopyPoint(xside,0,.27),canopyPoint(xside,1,.27),.058,C.brass);
    for(let i=0;i<9;i++){
      const t=i/9,tt=(i+1)/9;
      quad(canopyPoint(xside,t,.06),canopyPoint(xside,tt,.06),canopyPoint(xside,tt,.255),
           canopyPoint(xside,t,.255),'#887254','metal');
    }
    // Wall mounted fan bracket, with a genuinely curved open crescent.
    const wall=10.43,y=3.09,rx=side*3.32;
    box(rx,y+.19,wall,.15,.97,.21,C.bronze,'metal');
    const pts=[];
    for(let i=0;i<=8;i++){
      const a=i/8*Math.PI/2;
      pts.push([rx,y+1.02*Math.sin(a),wall+.12+1.40*(1-Math.cos(a))]);
    }
    polyline(pts,.057,C.brass);
    for(const t of [.3,.6]) beam([rx,y+.06,wall+.12],[rx,y+.94,wall+.20+t*1.21],.026,C.bronze);
  }
  // Recessed opal fittings are deliberately smaller and warmer than the side
  // lanterns. They read as a pool of light at walking height, not suspended suns.
  for(const x of [-2.36,2.36]) for(const t of [.28,.72]){
    const P=canopyPoint(x,t,.13);
    cyl(P[0],P[1]-.015,P[2],.178,.20,.085,C.bronze,'metal',12);
    cyl(P[0],P[1]-.062,P[2],.14,.15,.027,'#f4d9a0','lampglass',12);
  }

  // Practical lights and local warm pools keep the threshold legible at its
  // real human scale, independently of the distant sun and sky treatment.
  function lantern(x,y,z,scale=1){
    const s=scale;
    cyl(x,y-.401*s,z,.050*s,.108*s,.10*s,'#937650','metal',8);
    cyl(x,y-.322*s,z,.10*s,.19*s,.098*s,C.bronze,'metal',8);
    cyl(x,y-.262*s,z,.174*s,.185*s,.036*s,'#ac8d5e','metal',6);
    // A small opal chimney glows behind the seams of six hand-framed panes.
    cyl(x,y-.006*s,z,.101*s,.089*s,.48*s,'#ffdd9f','lampglass',9);
    const face=(radius,angle,height)=>[x+s*radius*Math.sin(angle),y+s*height,z+s*radius*Math.cos(angle)];
    const rings=[[-.257,.172],[-.185,.182],[.048,.211],[.188,.229],[.225,.234]];
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,d=a+Math.PI/3;
      for(let j=1;j<rings.length;j++){
        const [h0,r0]=rings[j-1],[h1,r1]=rings[j];
        const tint=j===1?'#e5bd85':j===2?'#f8d9a3':j===3?'#f7deb5':'#d3bb94';
        quad(face(r0,a+.052,h0),face(r0,d-.052,h0),face(r1,d-.052,h1),face(r1,a+.052,h1),tint,'lampglass');
      }
      beam(face(.173,a,-.27),face(.238,a,.229),.012*s,C.bronze);
      const ridge=face(.213,a,.18);
      beam(ridge,face(.213,d,.18),.006*s,'#a89375');
    }
    cyl(x,y+.234*s,z,.247*s,.266*s,.042*s,C.bronze,'metal',6);
    cyl(x,y+.275*s,z,.274*s,.250*s,.051*s,'#a68a63','metal',6);
    cyl(x,y+.35*s,z,.257*s,.155*s,.116*s,C.bronze,'metal',6);
    cyl(x,y+.429*s,z,.159*s,.072*s,.063*s,'#88765b','metal',6);
    cyl(x,y+.480*s,z,.065*s,.028*s,.047*s,C.brass,'metal',8);
  }
  for(const x of [-2.73,2.73]){
    box(x,2.43,10.18,.21,.48,.09,C.bronze,'metal');
    beam([x,2.38,10.19],[x,2.23,10.72],.044,C.brass);
    lantern(x,2.65,10.69,1.22);
    if(b.lamp) b.lamp([x,2.72,10.88],'#ffb965',5.9,1.25);
  }
  for(const z of [11.47,13.58]){
    cyl(0,4.34,z,.033,.033,.45,C.bronze,'metal',8);
    lantern(0,3.95,z,.66);
  }
  if(b.lamp) b.lamp([0,3.53,13.41],'#ffd58a',7,1.10);

  // Shielded uplights pick out two pilasters and the copper drum. Their
  // bronze hoods expose only a narrow warm oval to visitors on the pavement.
  function wallGrazer(position,aim,range,angle,strength) {
    const [x,y,z]=position;
    cyl(x,y-.25,z,.14,.13,.11,'#514f45','metal',8);
    for(const d of [-1,1]) box(x+d*.125,y-.13,z,.032,.18,.11,C.bronze,'metal');
    const lean=Math.atan2(aim[2]-z,aim[1]-y);
    cyl(x,y-.04,z,.118,.158,.18,'#60594a','metal',10,{rx:lean});
    cyl(x,y+.049,z-.014,.139,.146,.047,C.bronze,'metal',10,{rx:lean});
    cyl(x,y+.077,z-.022,.111,.113,.018,'#ead5ae','lampglass',10,{rx:lean});
    if(b.uplight) b.uplight(position,aim,'#ffcf98',range,angle,strength);
  }
  wallGrazer([-12.96,.36,11.29],[-12.62,5.18,10.08],12,37,2.7);
  wallGrazer([8.75,.38,11.63],[8.81,5.10,10.15],12,37,2.7);
  box(3.10,8.74,5.50,.36,.18,1.50,'#a2937d','stone');
  wallGrazer([3.10,9.10,6.18],[2.85,14.74,4.68],13,42,2.4);

  // Honed paving on a granite quay. Banded inlays lead through the covered
  // threshold. Long joints run in perspective instead of being screen marks.
  // The two lateral aprons and central walk are laid one course at a time.
  // Measurements include a 9–15 mm aggregate joint and a 4–9 mm worn arris.
  // A few older flags have a clipped corner; the profile is genuine geometry
  // and shows parallax on approach. The base beneath the joints is continuous.
  function layFlags(x0,x1,z0,z1,axisWalk) {
    const palette=axisWalk?['#c4b19b','#bcaa96','#cbb8a2','#c4af97','#c0ad97']:
      ['#ad9d89','#ac9a87','#b3a28e','#a99a87','#b6a58f','#af9e8a'];
    let seed=Math.floor((x0+101)*95+z0*41);
    function sample(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    function flag(ax,bx,az,bz) {
      const cx=(ax+bx)/2, cz=(az+bz)/2, width=bx-ax, depth=bz-az;
      const wear=.004+.005*sample(),j=.0045+.003*sample(), chipped=sample()<.14;
      const nick=chipped?.020+.048*sample():0, h=(axisWalk?.003:-.015)+.0026*(sample()-.5);
      const riseX=.0024*(sample()-.5),riseZ=.0024*(sample()-.5), col=palette[Math.floor(palette.length*sample())];
      function ring(inset,lower) {
        const l=ax+inset,r=bx-inset,f=az+inset,t=bz-inset;
        const corners=chipped?[[l,f],[l,t],[r,t],[r,f+nick],[r-nick,f]]:[[l,f],[l,t],[r,t],[r,f]];
        return corners.map(([x,z])=>[x,h+riseX*(x-cx)/width+riseZ*(z-cz)/depth-lower,z]);
      }
      const specimen=2*((Math.floor((ax+80)*23)^Math.floor(az*71))&127);
      function face(points) {
        const o={material:'quayslab',uv:points.map(p=>[specimen+(p[0]-ax)/width,(p[2]-az)/depth])};
        if(points.length===4)b.quad(...points,col,o);else b.tri(...points,col,o);
      }
      const top=ring(j+wear,0),shoulder=ring(j,.005+wear*.33);
      if(top.length===4) face(top);
      else for(let i=1;i<top.length-1;i++) face([top[0],top[i],top[i+1]]);
      for(let i=0;i<top.length;i++){
        const n=(i+1)%top.length;
        face([shoulder[i],shoulder[n],top[n],top[i]]);
      }
    }
    for(let z=z0,row=0;z<z1-.001;row++) {
      let nextZ=Math.min(z1,z+(axisWalk?2.27/3:.67+.25*sample()));
      if(z1-nextZ<.30)nextZ=z1;
      for(let x=x0,i=0;x<x1-.001;i++){
        let length=axisWalk?1.30+.35*sample():1.05+.70*sample();
        if(!i&&row%2===1)length*=.57;
        let nextX=Math.min(x1,x+length);
        if(x1-nextX<.43)nextX=x1;
        flag(x,nextX,z,nextZ);x=nextX;
      }
      z=nextZ;
    }
  }
  box(.10,-.37,11.8,64.2,.65,60,C.path,'paving');
  box(0,-.044,20.33,6.22,.08,20.68,'#9c8a77','plain');
  layFlags(-31.70,-3.06,10.39,38.47,false);
  layFlags(3.06,32.2,10.39,38.47,false);
  layFlags(-3.06,3.06,14.90,38.47,true);
  for(const x of [-3,3]) {
    box(x,.004,20.36,.14,.014,20.55,'#776248','metal');
    box(x+Math.sign(x)*.18,.004,20.36,.08,.014,20.55,'#e1c7a8');
  }
  for(let z=14.9;z<39;z+=2.27) box(0,.008,z,5.84,.01,.025,'#9b8671','paving');
  // Two side flights rise 14 cm onto the landing. The central approach has a
  // flush, gently sloped strip all the way to the door, leaving the same clear
  // route and hinge swing. All measurements here are in metres.
  for(const s of [-1,1]) {
    const x=s*2.67;
    for(const [edge,y] of [[15.12,.055],[14.79,.10],[14.46,.15]]){
      box(x,y/2,(10.39+edge)/2,2.15,y,edge-10.39,'#b39e85','stone');
      box(x,y-.012,edge+.016,2.19,.039,.09,'#d8c3a4','stone');
    }
  }
  quad([-1.60,.012,15.15],[1.60,.012,15.15],[1.60,.15,14.42],[-1.60,.15,14.42],'#c1ac93','paving');
  box(0,.077,12.45,3.21,.146,3.95,'#bda88f','paving');
  quad([-1.60,.15,10.48],[1.60,.15,10.48],[1.60,.012,9.95],[-1.60,.012,9.95],'#b9a78f','paving');
  for(const s of [-1,1]) {
    box(s*1.57,.154,12.46,.061,.01,3.91,C.brass,'metal');
    box(s*1.46,.154,12.46,.028,.01,3.91,'#e6cfaa','stone');
  }
  // A brass and limestone rosette in the honed threshold refers to the field
  // notes' seal. Its radial inlays are actual thin wedges in the pavement.
  const diskZ=12.32,diskY=.157;
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,d=(i+1)*Math.PI/8;
    const P=(r,t,y=diskY)=>[Math.sin(t)*r,y,diskZ+Math.cos(t)*r];
    quad(P(.74,a),P(.80,a),P(.80,d),P(.74,d),C.brass,'metal');
    if(i%2===0){
      b.tri(P(.09,a+.14),P(.69,a+.19),P(.29,a+.47),i%4?'#9a8d76':'#dcc8a8',options('stone'));
    }
  }

  // Leaf blades have separate curved margins and a gently raised midrib.
  // The dark interior is created by layered actual leaves and their shadows.
  function evergreenLeaf(p,angle,length,width,rise,sag,roll,color) {
    const ca=Math.cos(angle),sa=Math.sin(angle),tilt=Math.sin(roll),across=Math.cos(roll);
    const at=(u,w,ridge)=>[p[0]+length*u*ca-w*sa*across,
      p[1]+length*(rise*u-sag*u*u)+w*tilt+ridge,
      p[2]+length*u*sa+w*ca*across];
    const tip=at(1,0,0), a=at(.29,0,.007), d=at(.67,0,.006);
    for(const s of [-1,1]) {
      const e=at(.26,s*width*.87,-.002),f=at(.61,s*width,0);
      b.tri(p,e,a,color,options('foliage')); quad(e,f,d,a,color,'foliage');
      b.tri(f,tip,d,color,options('foliage'));
    }
  }
  function ivyLeaf(p,a,r,color) {
    const c=Math.cos(a),s=Math.sin(a);
    const blade=(u,w,h)=>[p[0]+r*(c*u-s*w),p[1]-r*u*.42+r*h,p[2]+r*(s*u+c*w)];
    const outline=[[0,0,0],[-.08,-.26,-.10],[.26,-.32,-.06],[.27,-.60,-.09],[.55,-.36,-.14],
      [.54,-.26,-.08],[1.00,-.06,-.19],[.62,.18,-.14],[.71,.48,-.19],[.34,.33,-.10],
      [.09,.37,-.14],[.12,.15,-.02],[0,0,0]];
    const center=blade(.40,0,.032);
    for(let i=1;i<outline.length;i++) b.tri(blade(...outline[i-1]),blade(...outline[i]),center,color,options('foliage'));
  }
  function twig(a,d,r,tint) {
    const dx=d[0]-a[0],dz=d[2]-a[2], span=Math.hypot(dx,dz)||1;
    const side=[-r*dz/span,0,r*dx/span], up=[0,r*.7,0];
    const add=(p,v,scale)=>p.map((val,i)=>val+v[i]*scale);
    const left=add(a,side,-1),right=add(a,side,1),crest=add(a,up,1);
    b.tri(left,d,crest,tint,options('bark')); b.tri(crest,d,right,tint,options('bark'));
  }
  function plantedBranches(x,y,z,tall,seed) {
    let sequence=seed;
    const random=()=>noise(++sequence);
    const point=(p,a,r,h)=>[p[0]+Math.cos(a)*r,p[1]+h,p[2]+Math.sin(a)*r];
    const lerp=(a,d,t)=>a.map((v,i)=>v+(d[i]-v)*t);
    const palette=tall?['#536c50','#698155','#758b5e','#789466','#879c69','#587851']:
      ['#546e52','#708559','#70875d','#8b9c70','#789770','#5c7959'];
    // Four old stems, each with an irregular fork. Foliage grows outward
    // on curved new wood in alternate ranks. The lower crown is broader.
    const n=tall?5:4;
    for(let j=0;j<n;j++) {
      const az=(j+.21*random())*Math.PI*2/n+seed*.13;
      const base=point([x,y,z],az,.035+.056*random(),-.016);
      const upright=tall?(1.02+.36*random()):(.53+.28*random());
      const span=(tall?.23:.31)+.18*random();
      const knuckle=point(base,az+.35*(random()-.5),span*.36,upright*.22);
      const fork=point(knuckle,az,span*.46,upright*.32);
      const tip=point(fork,az+.53*(random()-.5),span*.29,upright*.36);
      beam(base,knuckle,tall?.032:.026,'#877453','bark');
      beam(knuckle,fork,tall?.025:.021,'#968166','bark');
      beam(fork,tip,.016,'#8b7655','bark');
      for(let h=0;h<4;h++){
        const divert=h%2===0?-1:1, start=h<2?lerp(knuckle,fork,.46+.31*h):lerp(fork,tip,.19+.45*(h-2));
        const a=az+divert*(.59+.51*random());
        const reach=(tall?.30:.26)+.12*random()+.06*(3-h);
        const mid=point(start,a+.15*divert,reach*.47,(tall?.23:.15)+.10*random());
        const end=point(mid,a,reach*.52,.02+.17*random());
        beam(start,mid,.014,'#97805b','bark'); twig(mid,end,.009,'#9b8b60');
        for(let k=0;k<4;k++){
          const stem=k<2?lerp(start,mid,.54+k*.38):lerp(mid,end,.39+(k-2)*.51);
          const phi=a+((k%2===0)?-1:1)*(.53+.44*random());
          const reach2=.135+.11*random(), up=.12+.09*random()-.06*(h===0);
          const kink=point(stem,phi,reach2*.48,up*.68),bud=point(kink,phi+.23*(random()-.5),reach2*.52,up*.32);
          twig(stem,kink,.0068,'#929960'); twig(kink,bud,.0045,'#a2a86c');
          for(let l=0;l<6;l++){
            const t=.10+l*.165, pin=t<.5?lerp(stem,kink,t*2):lerp(kink,bud,(t-.5)*2);
            const side=l%2===0?-1:1;
            const dir=phi+side*(.60+.72*random());
            const len=(tall?.139:.11)+.064*random()-.021*t;
            const width=len*(tall?.242:.294)*(.91+.16*random());
            const shade=palette[Math.floor(random()*palette.length)];
            evergreenLeaf(pin,dir,len,width,.26+.64*random(),.26+.37*random(),(random()-.5)*1.41,shade);
          }
        }
      }
    }
    // Basal shoots fill the lower silhouette in broken overlapping clumps.
    // They spread close to the rim, leaving portions of the older stems visible.
    for(let j=0;j<(tall?7:6);j++) {
      const a=j*2.394+seed+.32*random(), start=point([x,y,z],a,.065,.055);
      const knuckle=point(start,a+.24,.19+.06*random(),.21+.09*random());
      const tip=point(knuckle,a,.24+.12*random(),.12+.11*random());
      beam(start,knuckle,.015,'#857455','bark'); twig(knuckle,tip,.012,'#91835b');
      for(let k=0;k<4;k++) {
        const source=lerp(knuckle,tip,.16+.22*k), aa=a+(k%2===0?-1:1)*(.40+.53*random());
        const end=point(source,aa,.15+.12*random(),.06+.14*random());
        twig(source,end,.005,'#99a071');
        for(let f=0;f<5;f++) {
          const pin=lerp(source,end,.11+.20*f), b=aa+(f%2===0?-1:1)*(.62+.63*random());
          const len=.14+.075*random();
          evergreenLeaf(pin,b,len,len*(.26+.068*random()),.15+.53*random(),.24+.36*random(),
                        (random()-.5)*1.14,palette[(j+k+f)%palette.length]);
        }
      }
    }
    // Creeping ivy roots at the edge of the shorter tubs, drapes over the
    // rim, then forks. Its lobed leaves stay distinct from the upper shrub.
    if(!tall) for(let i=0;i<5;i++) {
      const a=i*1.24+seed+.25*random(), len=.24+.24*random();
      const root=point([x,y,z],a,.36,.015),elbow=point(root,a,.17,-.015);
      const end=point(elbow,a+.29,.035,-len);
      twig(root,elbow,.009,'#748258');twig(elbow,end,.008,'#75845d');
      for(let j=0;j<7;j++) {
        const q=lerp(elbow,end,j/6),b=a+(j%2===0?-1:1)*.81;
        const pin=point(q,b,.034,.003);
        twig(q,pin,.003,'#87965e');
        ivyLeaf(pin,b,.113+.067*random(),palette[(j+i)%palette.length]);
      }
    }
  }
  function urn(x,z,size,seed) {
    const s=size,tall=Math.abs(x)<8;
    const profile=[[.004,.30,'#6b6454'],[.055,.40,'#998774'],[.09,.409,'#8d8069'],[.128,.39,'#88775f'],
      [.151,.315,'#736a58'],[.178,.287,'#81725c'],[.247,.21,'#9a896c'],[.279,.205,'#817564'],
      [.316,.178,'#746955'],[.36,.175,'#796e59'],[.39,.203,'#9c8c72'],[.415,.22,'#948168'],
      [.508,.323,'#8c806c'],[.636,.450,'#917f66'],[.753,.492,'#a09176'],[.843,.493,'#91846a'],
      [.892,.480,'#8c7f68'],[.914,.50,'#a18e6f'],[.940,.508,'#776f5d'],[.962,.503,'#897b64'],
      [.984,.545,'#a39378'],[1.012,.551,'#a9997a'],[1.036,.533,'#ac9b7f'],[1.037,.492,'#96866d'],
      [1.012,.467,'#756959'],[.940,.445,'#6b6556']];
    const rot=seed*.117,segments=30;
    const vert=(a,r,h)=>[x+s*r*Math.cos(a),s*h,z+s*r*Math.sin(a)];
    for(let j=1;j<profile.length;j++){
      const [ya,ra]=profile[j-1],[yb,rb,tint]=profile[j];
      for(let i=0;i<segments;i++){
        const a=rot+i*2*Math.PI/segments,d=a+2*Math.PI/segments;
        const normal=t=>[(yb-ya)*Math.cos(t),ra-rb,(yb-ya)*Math.sin(t)];
        b.quad(vert(a,ra,ya),vert(d,ra,ya),vert(d,rb,yb),vert(a,rb,yb),tint,
               options('metal',{normals:[normal(a),normal(d),normal(d),normal(a)]}));
      }
    }
    const soilY=.950*s;
    const soil=['#50443a','#5b4a3a','#574739','#605140','#51483d'];
    for(let i=0;i<segments;i++){
      const a=rot+i*2*Math.PI/segments,d=a+2*Math.PI/segments;
      b.tri([x,soilY+.018,z],vert(a,.449,.9495),vert(d,.449,.9495),soil[Math.floor(noise(i+seed)*5)],options('bark'));
    }
    for(let i=0;i<28;i++){
      const a=noise(seed+3*i)*Math.PI*2,r=.416*Math.sqrt(noise(seed+3*i+1));
      const p=vert(a,r,.967),size=.012+.027*noise(i+seed);
      b.tri([p[0]-size,p[1],p[2]],[p[0],p[1]+.008,p[2]+size*.62],
            [p[0]+size*.86,p[1]+.003,p[2]-.01],i%3===0?'#8d7e65':'#746351',options('bark'));
    }
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const P=(r,y,t=0)=>vert(a+t,r,y);
      // A curved repoussé flute rises from the narrow foot into the bowl.
      for(const d of [-1,1]) {
        const A=P(.233,.420),D=P(.406,.57,d*.077),E=P(.490,.74,d*.070),F=P(.489,.80);
        const mid=P(.485,.68), lower=P(.37,.54);
        quad(A,D,mid,lower,'#9c8a6a','metal');
        b.tri(D,E,mid,'#a28f6c',options('metal')); b.tri(E,F,mid,'#af9871',options('metal'));
      }
    }
    for(const d of [-1,1]){
      const at=(r,y)=>[x+d*r*s,y*s,z];
      polyline([at(.38,.65),at(.51,.67),at(.60,.78),at(.64,.87),at(.62,.93),at(.57,.93),at(.55,.87),at(.49,.86)],.028*s,'#a5916c');
    }
    // A close-set pavement footing, distinct from the cast foot and soil.
    cyl(x,-.011,z,.434*s,.431*s,.066,'#948675','stone',18);
    if(b.contact) b.contact(x,0,z,.62*s,.61*s,.60);
    plantedBranches(x,soilY,z,tall,seed);
  }
  for(const [i,x] of [-4.48,4.48,-12.45,12.45].entries()) urn(x,11.85,i<2?1.02:.89,38+i*57);

  function bench(x,z){
    // Slat heights follow a gently dished seat and rake back towards the
    // river. Bent cast ends, scroll arms and side braces carry the timber.
    function slat(y,depth,wide,thick,angle,shade){
      const section=[[-.50,-.21],[-.44,-.50],[.44,-.50],[.50,-.21],
                     [.50,.20],[.42,.43],[.20,.52],[-.34,.52],[-.46,.40],[-.50,.19]];
      const p=(side,i)=>{
        const [v,h]=section[i],cs=Math.cos(angle),sn=Math.sin(angle);
        return [x+side*1.107,y+h*thick*cs-v*wide*sn,z+depth+v*wide*cs+h*thick*sn];
      };
      for(let i=0;i<section.length;i++){
        const j=(i+1)%section.length;
        quad(p(-1,i),p(1,i),p(1,j),p(-1,j),shade,'wood');
      }
      for(const side of [-1,1]) for(let k=1;k<section.length-1;k++) b.tri(p(side,0),p(side,k),p(side,k+1),'#906c51',options('wood'));
    }
    // The front edges pick up hand polish and the rear slats weather to
    // grey. In the park the same municipal casting carries older oak boards.
    const seating=z>30?['#928069','#a08b70','#9a8369','#97826a']:
      ['#977356','#a88463','#926c50','#99765a'];
    for(let k=0;k<7;k++) {
      const y=.555+.028*((k-3)/3)**2;
      slat(y,k*.073,.065,.047,0,seating[k%4]);
    }
    for(let k=0;k<4;k++){
      const y=.76+k*.117,d=.42+(y-.72)*.15;
      slat(y,d,.106,.047,1.42,['#947455','#a27b5b','#896a50','#9e7959'][k]);
    }
    if(b.contact) b.contact(x,0,z+.22,1.27,.51,.23);
    for(const side of [-1,1]){
      const X=x+side*.89;
      const path=(pts,r,col)=>polyline(pts.map(([depth,y])=>[X,y,z+depth]),r,col);
      path([[-.01,.025],[.033,.10],[.06,.28],[.12,.48],[.18,.52],[.32,.50],[.39,.30],[.44,.11],[.49,.025]],.052,'#4a5047');
      path([[.04,.53],[.05,.72],[.08,.78],[.16,.79],[.32,.76],[.42,.74]],.038,'#816b4e');
      path([[.00,.05],[.10,.06],[.20,.033]],.038,'#514f41');
      path([[.18,.50],[.30,.61],[.37,.72],[.43,.87],[.47,1.10]],.047,'#52594c');
      path([[.09,.28],[.17,.31],[.24,.40],[.32,.46]],.026,'#7b755c');
      // The cast runners bolt through shaped footplates directly into
      // the terrace. Small brass countersunk screws secure the oak slats.
      for(const depth of [-.008,.472]) {
        box(X,.007,z+depth,.145,.076,.164,'#58594e','metal');
        for(const d of [-1,1]) cyl(X+d*.049,.052,z+depth,.022,.019,.014,'#978c74','metal',6);
        if(b.contact) b.contact(X,0,z+depth,.22,.21,.49);
      }
      for(let k=0;k<4;k++) {
        const y=.76+k*.117,d=.42+(y-.72)*.15;
        cyl(X,y,z+d-.041,.022,.019,.018,'#b29366','metal',8,{rx:Math.PI/2});
      }
      for(const d of [.096,.255,.41]) cyl(X,.593,z+d,.018,.018,.014,'#ba9d75','metal',7);
      // A rounded arm cap and open scroll have their own side profile.
      path([[.038,.72],[.002,.72],[-.028,.74],[-.036,.774],[-.003,.805],[.075,.805],[.15,.787]],.021,'#9c8464');
    }
    beam([x-.91,.33,z+.25],[x+.91,.33,z+.25],.036,'#5c5b49');
    for(const side of [-1,1]){
      // A lateral iron brace picks up the wooden rake; the end-face pin
      // carries a polished washer with an inset dark bolt.
      const X=x+side*.891;
      polyline([[X,.18,z+.095],[X,.257,z+.215],[X,.325,z+.256],[X,.391,z+.348]],.023,'#5c6256');
      cyl(X+side*.023,.326,z+.253,.048,.048,.024,'#9e947a','metal',12,{rz:Math.PI/2});
      cyl(X+side*.039,.326,z+.253,.032,.030,.021,'#66695b','metal',6,{rz:Math.PI/2});
      const arm=(y,v)=>[X,y,z+v];
      polyline([arm(.771,.081),arm(.796,.155),arm(.787,.254),arm(.767,.316)],.023,'#a1906e');
    }

  }
  bench(-11.4,16.10);bench(12.8,16.10);

  function streetLamp(x,z,side=1){
    cyl(x,.008,z,.312,.319,.071,'#a49479','stone',12);
    cyl(x,.096,z,.305,.270,.13,'#9d8e74','stone',12);
    cyl(x,.192,z,.226,.212,.067,'#726955','metal',10);
    cyl(x,.33,z,.207,.165,.23,'#776e56','metal',10);
    cyl(x,.51,z,.17,.129,.14,'#8d7c5e','metal',10);
    cyl(x,2.00,z,.100,.063,3.16,'#696857','metal',10);
    for(const h of [.515,.55,.667,.719,3.27,3.33]) cyl(x,h,z,.123,.119,.040,'#998265','metal',10);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      beam([x+.11*Math.sin(a),.63,z+.11*Math.cos(a)],
           [x+.068*Math.sin(a),3.1,z+.068*Math.cos(a)],.009,'#847a65');
    }
    const at=(u,h)=>[x+side*u,h,z];
    polyline([at(0,3.1),at(.094,3.24),at(.19,3.43),at(.35,3.60),at(.49,3.68),at(.62,3.7)],.043,C.bronze);
    polyline([at(.010,3.01),at(.12,3.064),at(.245,3.145),at(.305,3.26),at(.295,3.34),at(.237,3.36),at(.198,3.31)],.028,'#8c7a5e');
    cyl(x,3.48,z,.096,.057,.18,C.bronze,'metal',8);
    if(b.contact) b.contact(x,0,z,.44,.44,.52);
    lantern(x+side*.57,3.45,z,.87);
  }
  for(const x of [-19.5,19.5]) streetLamp(x,15.35,x<0?1:-1);

  // The court opens into a small planted square. Below the pavers the quay
  // terrace, kerb beds and street have a continuous section (metres).
  function squareSurface(x0,z0,x1,z1,y,colour,material) {
    quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],colour,material);
  }
  function graniteWalk(x0,z0,x1,z1,turn=false) {
    // Grouped half-staggered courses have broad slabs, sawn joints and an
    // occasional shorter replacement. A common bed is visible in each joint.
    const palette=['#aea391','#b6aa98','#aea290','#b2a695','#b3aa9a','#a99f90'];
    const bottom=-.041, top=.014;
    squareSurface(x0,z0,x1,z1,bottom,'#817b6e','plain');
    const long=turn?z1-z0:x1-x0, short=turn?x1-x0:z1-z0;
    const width=short/Math.max(1,Math.round(short/.81));
    for(let v=0,row=0;v<short-.001;v+=width,row++){
      for(let u=0,i=0;u<long-.001;i++) {
        const variation=noise(i*1.41+row*21.7+z0*.23);
        let end=Math.min(long,u+(1.05+.67*variation)*(!i&&row%2?.54:1));
        if(long-end<.36) end=long;
        const first=u+.009,last=end-.009, near=v+.010,far=v+width-.010;
        const col=palette[Math.min(palette.length-1,Math.floor(variation*palette.length))];
        const ax=x0+(turn?near:first), bx=x0+(turn?far:last);
        const az=z0+(turn?first:near), bz=z0+(turn?last:far);
        // One UV island per stone. A world-aligned masonry grid here would
        // falsely engrave extra joints across the staggered individual flags.
        const seed=2*((Math.floor(ax*17)^Math.floor(az*29))&127);
        const uv=[[seed,1],[seed+1,1],[seed+1,0],[seed,0]];
        b.quad([ax,top,bz],[bx,top,bz],[bx,top,az],[ax,top,az],col,{material:'quayslab',uv});
        u=end;
      }
    }
  }
  function gutter(x,z,length,turn,level=-.053) {
    // The grille lies in a gutter pan below the adjoining kerb. Its heavy
    // heel-safe bars run across the flow, set inside a stone surround.
    const p=(u,v,y)=>turn?[x+v,y,z+u]:[x+u,y,z+v];
    const slab=(half,depth,y,tint)=>quad(p(-half,depth,y),p(half,depth,y),
      p(half,-depth,y),p(-half,-depth,y),tint,'metal');
    slab(length/2+.035,.175,level+.009,'#9a9385');
    slab(length/2,.145,level+.014,'#424944');
    for(let u=-length/2+.055;u<length/2;u+=.082){
      const root=p(u,0,level+.023);
      box(...root,turn?.258:.028,.017,turn?.028:.258,'#74776b','metal');
    }
  }
  function kerb(x,z,length,turn,side) {
    // Top stones end in a small eased nose. Dark mortar appears only in the
    // joint, rather than a graphic line painted over an adjoining surface.
    const pt=(u,v,y)=>turn?[x+v*side,y,z+u]:[x+u,y,z+v*side];
    const span=length/Math.ceil(length/1.24);
    for(let i=0;i<Math.ceil(length/1.24);i++){
      const a=i*span+.005,c=(i+1)*span-.005;
      const tint=['#afa793','#b7af9e','#b0a89a','#aaa395'][i%4];
      quad(pt(a,-.14,.018),pt(c,-.14,.018),pt(c,.108,.018),pt(a,.108,.018),tint,'stone');
      quad(pt(a,.108,.018),pt(c,.108,.018),pt(c,.14,-.014),pt(a,.14,-.014),tint,'stone');
      quad(pt(a,.14,-.014),pt(c,.14,-.014),pt(c,.14,-.116),pt(a,.14,-.116),'#978f80','stone');
    }
  }
  // Convex stone beds with rounded corners, separate joints in the coping
  // and recessed soil. The middle path preserves the long entrance axis.
  function plantedCourt(x0,z0,x1,z1,radius) {
    const edge=[];
    for(const [x,z,start] of [[x1-radius,z1-radius,0],[x0+radius,z1-radius,90],
      [x0+radius,z0+radius,180],[x1-radius,z0+radius,270]]) {
      for(let i=0;i<=6;i++){
        const a=(start+90*i/6)*Math.PI/180;
        const normal=[Math.cos(a),Math.sin(a)];
        edge.push({x:x+normal[0]*radius,z:z+normal[1]*radius,normal});
      }
    }
    const point=(a,d,h)=>[a.x+a.normal[0]*d,h,a.z+a.normal[1]*d];
    const mix=(a,c,t)=>({x:a.x+(c.x-a.x)*t,z:a.z+(c.z-a.z)*t,
      normal:[a.normal[0]+(c.normal[0]-a.normal[0])*t,a.normal[1]+(c.normal[1]-a.normal[1])*t]});
    const center=[(x0+x1)/2,.144,(z0+z1)/2];
    for(let i=0;i<edge.length;i++) {
      const a=edge[i],c=edge[(i+1)%edge.length];
      const length=Math.hypot(c.x-a.x,c.z-a.z),n=Math.ceil(length/1.14);
      // An outer shadow recess and two slightly different stone courses.
      quad(point(a,.012,.107),point(c,.012,.107),point(c,0,-.030),point(a,0,-.030),'#978f7f','stone');
      quad(point(a,-.05,.19),point(c,-.05,.19),point(c,-.05,.10),point(a,-.05,.10),'#777468','plain');
      for(let j=0;j<n;j++) {
        const first=mix(a,c,j/n+.004/length),last=mix(a,c,(j+1)/n-.004/length);
        const col=['#c3baa5','#b9af9c','#beb5a1','#c2b8a3'][(i+j)%4];
        quad(point(first,.033,.212),point(last,.033,.212),point(last,-.155,.212),point(first,-.155,.212),col,'stone');
        quad(point(first,.043,.195),point(last,.043,.195),point(last,.033,.212),point(first,.033,.212),col,'stone');
        quad(point(first,.043,.121),point(last,.043,.121),point(last,.043,.195),point(first,.043,.195),'#a99d89','stone');
        quad(point(first,-.155,.212),point(last,-.155,.212),point(last,-.155,.142),point(first,-.155,.142),'#a79d88','stone');
      }
      b.tri(center,point(c,-.145,.143),point(a,-.145,.143),'#797f62',options('grass'));
    }
  }
  function castPost(x,z) {
    const iron='#4c5751',cap='#798071';
    cyl(x,.053,z,.151,.145,.079,'#aaa18e','stone',12);
    cyl(x,.152,z,.105,.095,.134,iron,'metal',12);
    cyl(x,.442,z,.073,.059,.489,iron,'metal',12);
    cyl(x,.686,z,.070,.070,.058,cap,'metal',12);
    cyl(x,.752,z,.08,.048,.078,iron,'metal',12);
    cyl(x,.803,z,.050,.014,.030,cap,'metal',12);
    if(b.contact) b.contact(x,.015,z,.23,.19,.39);
  }
  function parkFountain(x,z) {
    // Shallow bronze drinking basin on a fluted iron column. The rolled lip
    // surrounds real concave geometry and a small grate catches the overflow.
    const bronze='#897a5c', patina='#526560';
    cyl(x,.065,z,.56,.53,.105,'#b4ab98','stone',24);
    cyl(x,.165,z,.29,.245,.12,patina,'metal',20);
    cyl(x,.42,z,.194,.135,.42,patina,'metal',20);
    for(let i=0;i<10;i++){
      const angle=2*Math.PI*i/10, ca=Math.cos(angle),sa=Math.sin(angle);
      beam([x+.178*ca,.24,z+.178*sa],[x+.141*ca,.61,z+.141*sa],.014,bronze);
    }
    const profile=[[.125,.60],[.185,.66],[.210,.69],[.275,.73],[.34,.83],
      [.36,.85],[.36,.885],[.33,.89],[.30,.855],[.249,.80],[.15,.772],[.050,.757]];
    const pt=(a,r,h)=>[x+r*Math.sin(a),h,z+r*Math.cos(a)];
    for(let i=1;i<profile.length;i++) for(let j=0;j<24;j++){
      const a=j*Math.PI/12,c=(j+1)*Math.PI/12,[r0,h0]=profile[i-1],[r1,h1]=profile[i];
      quad(pt(a,r0,h0),pt(c,r0,h0),pt(c,r1,h1),pt(a,r1,h1),
        i===6||i===7?'#a99a75':i>7?'#708078':patina,'metal');
    }
    cyl(x,.759,z,.056,.056,.009,'#424e46','metal',12);
    polyline([[x,.865,z+.264],[x,.965,z+.265],[x,.99,z+.23],[x,.973,z+.18]],.024,bronze);
    gutter(x,z-.66,.56,false,.012);
    if(b.contact)b.contact(x,.012,z,.71,.62,.43);
  }
  function chessTable(x,z) {
    const oak='#896d52',patina='#52615a';
    cyl(x,.049,z,.372,.355,.066,'#aba38e','stone',16);
    cyl(x,.371,z,.189,.111,.61,patina,'metal',12);
    box(x,.737,z,.964,.091,.965,'#968977','stone');
    box(x,.796,z,.94,.031,.94,'#c3b59f','stone');
    for(let i=0;i<8;i++)for(let j=0;j<8;j++) {
      const a=x-.328+i*.082,c=z-.328+j*.082;
      squareSurface(a,c,a+.082,c+.082,.8123,(i+j)%2?'#958675':'#d5cab6','plain');
    }
    // A handful of carved pieces interrupt the silhouette at walking scale.
    for(const [i,j,h,dark] of [[4,2,.077,0],[3,4,.050,0],[6,3,.058,0],[2,6,.078,1],[1,5,.05,1],[7,4,.052,1]]){
      const px=x+(i-3.5)*.082,pz=z+(j-3.5)*.082,colour=dark?'#514e43':'#d2c29f';
      cyl(px,.820,pz,.026,.024,.014,colour,'wood',9);
      cyl(px,.814+h/2,pz,.022,.013,h,colour,'wood',9);
      b.sphere(px,.819+h,pz,.019,.019,.019,colour,options('wood',{segments:7}));
    }
    for(const sign of [-1,1]){
      const sx=x+sign*.89;
      cyl(sx,.069,z,.192,.17,.093,'#aaa18b','stone',12);
      cyl(sx,.268,z,.092,.069,.37,patina,'metal',10);
      for(let j=0;j<4;j++) box(sx,.485,z+(j-1.5)*.097,.405,.058,.088,oak,'wood');
      if(b.contact)b.contact(sx,.014,z,.32,.28,.45);
    }
    if(b.contact)b.contact(x,.014,z,.46,.42,.41);
  }

  // The eastern block and the planted square meet on an actual corner. Keep
  // the lower roadway, raised walks and building plinths on their own levels.
  box(14,-.34,54.85,91.4,.45,33.12,'#8c8778','stone');
  box(46.35,-.37,1.8,28.55,.49,79.65,'#858878','stone');
  squareSurface(-31.66,53.35,65,58.82,-.093,'#827e75','setts');
  squareSurface(51.5,-37.8,56.04,53.35,-.09,'#827e75','setts');
  graniteWalk(-31.66,38.47,51.51,53.35);
  graniteWalk(-31.66,58.83,65,64.3);
  graniteWalk(49.63,-36.9,51.52,38.47,true);
  graniteWalk(56.05,-36.9,61.13,53.35,true);
  graniteWalk(32.20,10.39,37.17,38.47,true);
  graniteWalk(37.17,20.10,47.73,23.70);
  graniteWalk(37.17,32.12,47.73,35.72);
  squareSurface(32.14,-17.95,49.63,38.47,-.070,'#788368','grass');
  squareSurface(47.72,-17.95,49.64,38.47,-.021,'#b1a38a','stone');
  // Wide flush openings lead from the old terrace to the garden. A pair of
  // curbed passages separates the chess terrace from the peripheral street.
  plantedCourt(-26.3,43.72,-3.47,50.64,2.18);
  plantedCourt(3.49,43.72,30.81,50.64,2.42);
  for(const [x0,x1] of [[-31.65,-3.4],[3.4,51.4]])kerb(x0,53.32,x1-x0,false,1);
  for(const [x0,x1] of [[-31.65,-3.4],[3.4,61.08]])kerb(x0,58.85,x1-x0,false,-1);
  kerb(51.52,-37.5,90.71,true,1);
  kerb(56.04,-37.5,90.71,true,-1);
  // The crossing has dropped kerbs, a flush ramp and inset stone setts.
  for(const z of [53.34,58.82]){
    const toward=z<56?1:-1;
    quad([-3.39,.017,z],[3.39,.017,z],[3.39,-.087,z+.72*toward],[-3.39,-.087,z+.72*toward],'#a59d8b','paving');
  }
  // Runoff from the two wings reaches square side-entry grates beside the
  // lower steps. Each grate occupies its own bedding stone in the old flags.
  for(const side of [-1,1]){
    const x=side*4.34, z=15.85;
    box(x,-.001,z,.88,.044,.47,'#a89882','stone');
    gutter(x,z,.72,false,.016);
  }
  for(const x of [-22.7,16.2,38.7]) gutter(x,53.63,1.03,false,-.091);
  for(const z of [-3.4,19.2,39.58]) gutter(51.84,z,.91,true,-.088);
  for(const x of [-28.7,-15.8,-3.7,3.82,18.5,34.15,47.2]) castPost(x,52.82);
  for(const z of [-8.2,2.2,12.2,24.75,37.4]) castPost(50.86,z);
  bench(-15.8,42.56);bench(12.85,42.56);
  for(const [x,z,side] of [[-23.36,42.48,1],[23.34,42.48,-1],[47.84,28.44,-1]]){
    streetLamp(x,z,side);
    // Low-intensity spill reaches the nearby kerb and timber slats. These
    // lights are deliberately shorter-range than the museum's wall washers.
    if(b.lamp)b.lamp([x+.57*side,3.43,z],'#efce99',5.35,.58);
  }
  parkFountain(-3.99,42.58);
  chessTable(36.0,21.5);chessTable(35.35,34.0);

  // A small folded-metal bookstall faces the quay-side path. Its lower walls
  // carry the load, while the raised shutter forms the canopy over the counter.
  function bookstall(x,z) {
    const green='#526359',edge='#819184', oak='#9e7653',trim='#b59e74';
    const pt=(u,y,v)=>[x+u,y,z+v];
    const B=(u,y,v,w,h,d,col,mat)=>box(x+u,y,z+v,w,h,d,col,mat);
    const Q=(a,c,d,e,col,mat)=>quad(pt(...a),pt(...c),pt(...d),pt(...e),col,mat);
    B(0,.067,0,2.64,.10,1.72,'#afa18b','stone');
    B(0,.525,.02,2.53,.81,1.58,green,'wood');
    B(0,.217,.015,2.57,.128,1.61,'#6d7969','metal');
    // Recessed panels and projecting rails continue around each return.
    for(const side of [-1,1]){
      B(side*1.252,1.49,.07,.063,1.15,1.38,'#5e6c5d','wood');
      B(side*1.283,1.52,.02,.026,.76,.80,'#889184','metal');
      for(const v of [-.665,.719]){
        B(side*1.246,1.52,v,.091,1.24,.081,green,'metal');
        B(side*1.266,1.52,v,.029,1.13,.037,trim,'metal');
      }
    }
    B(0,1.48,.79,2.49,1.17,.062,'#938879','wood');
    B(0,.89,-.855,2.70,.072,.32,oak,'wood');
    B(0,.936,-.86,2.75,.020,.345,'#c1a981','wood');
    for(const u of [-.97,-.33,.33,.97]){
      B(u,.552,-.785,.55,.40,.051,'#788171','wood');
      B(u,.548,-.818,.46,.30,.011,'#68786a','wood');
    }
    for(const h of [1.10,1.57]){
      B(0,h,.35,2.32,.04,.44,oak,'wood');
      B(0,h+.22,.53,2.32,.41,.066,'#8a8476','wood');
      // Upright spines and a few pale folded folios in the two shelves.
      const inks=['#9e8470','#7c8375','#956c53','#b4a488','#777267','#c0b196'];
      for(let i=0;i<21;i++){
        const u=-1.075+i*.106, ht=.16+.15*noise(i*3+h);
        B(u,h+.024+ht/2,.372,.066+.024*noise(i+31),ht,.17,inks[(i+(h>1.3?2:0))%6],'paper');
      }
    }
    for(let i=0;i<5;i++){
      const u=-.91+.39*i,v=-.86+.016*(i%2);
      B(u,.969,v,.262,.043,.21,'#e2ccb0','paper');
      B(u,.996,v,.253,.008,.206,['#a99679','#878b75','#b8a17e'][i%3],'paper');
    }
    B(0,2.154,.025,2.71,.197,1.75,green,'metal');
    B(0,2.198,-.881,2.64,.046,.027,trim,'metal');
    B(0,2.04,-.70,2.20,.041,.065,'#f4d5a4','lampglass');
    // Four jointed copper roof faces form a low hipped crown. The open
    // serving hatch has a timber soffit and two brass stays at its corners.
    Q([-1.42,2.25,-.925],[1.42,2.25,-.925],[.68,2.55,.03],[-.68,2.55,.03],edge,'roof');
    Q([1.42,2.25,.95],[-1.42,2.25,.95],[-.68,2.55,.03],[.68,2.55,.03],green,'roof');
    for(const side of [-1,1]){
      b.tri(pt(side*1.42,2.25,-.925),pt(side*1.42,2.25,.95),pt(side*.68,2.55,.03),edge,options('roof'));
      beam(pt(side*1.27,1.53,-.70),pt(side*1.29,2.04,-1.40),.022,trim);
      beam(pt(side*1.42,2.25,-.925),pt(side*.68,2.55,.03),.021,trim);
    }
    for(let i=-3;i<=3;i++){
      beam(pt(i*.34,2.261,-.92),pt(i*.157,2.563,.029),.009,'#879180','metal');
    }
    Q([-1.34,2.18,-.79],[1.34,2.18,-.79],[1.34,2.057,-1.46],[-1.34,2.057,-1.46],'#849183','metal');
    Q([-1.34,2.038,-1.46],[1.34,2.038,-1.46],[1.34,2.156,-.79],[-1.34,2.156,-.79],'#a08b6f','wood');
    B(0,2.054,-1.461,2.72,.051,.04,trim,'metal');
    if(b.contact)b.contact(x,.012,z,1.57,1.10,.56);
  }
  bookstall(-27.80,42.43);

  // Waterfront along the west side. The edge guard is grounded in the granite
  // face, with sloping bridges in the silhouette and no upright billboard sky.
  
  for(const [z0,z1] of [[-90,-47],[-19.45,90]])box(-31.96,.036,(z0+z1)/2,.68,.135,z1-z0,'#a99b81');
  if(typeof window.DanubeQuayside!=='function')quad([-112,-1.48,-180],[-112,-1.48,180],[-32.38,-1.48,180],[-32.38,-1.48,-180],
       '#668b91','water');
  // Laid coping blocks have a recessed joint, weathered top arris and a
  // shallow chamfer on the promenade edge. The original curb stays in place.
  for(let i=-43;i<43;i++){
    const near=2.075*i+.010,far=2.075*(i+1)-.010;
    if(near< -19.45 && far> -47)continue;
    const shade=['#b5a88e','#bcad93','#b2a58d','#ad9f89'][Math.abs(i)%4];
    quad([-32.279,.116,near],[-31.66,.116,near],[-31.66,.116,far],[-32.279,.116,far],shade,'quayslab');
    quad([-31.66,.116,near],[-31.625,.080,near],[-31.625,.080,far],[-31.66,.116,far],shade,'stone');
  }
  for(let j=-12;j<=12;j++){
    const z=j*5.8,near=j>=-3&&j<=7;
    if(z> -47 && z< -19.45)continue;
    box(-32.06,.46,z,.302,.77,.31,'#a3947c');
    box(-32.06,.192,z,.362,.14,.37,'#b8a68a');
    box(-32.06,.777,z,.344,.110,.345,'#baa88b');
    cyl(-32.06,.881,z,.248,.206,.132,C.trim,'stone',8);
    cyl(-32.06,.981,z,.174,.100,.087,'#958975','stone',8);
    if(j<12){
      const gate=j===4,end=z< -47?Math.min(-47,z+5.8):z+5.8,spans=gate?[[z,23.88],[25.76,end]]:[[z,end]];
      for(const [lo,hi] of spans)for(const h of [.39,.855])beam([-32.06,h,lo],[-32.06,h,hi],h>.5?.047:.028,'#736c56');
      if(gate)for(const dz of [23.88,25.76]){
        box(-32.06,.48,dz,.095,.97,.10,C.bronze,'metal');
        cyl(-32.06,.988,dz,.076,.045,.065,C.brass,'metal',8);
      }
      const span=near?14:8;
      for(let i=1;i<span;i++){
        const bz=z+i*5.8/span;
        if(bz>end || (gate && bz>23.85 && bz<25.79))continue;
        box(-32.06,.607,bz,.030,.432,.03,'#6d6c5b','metal',{ry:Math.PI/4});
        if(i%2===1&&near){
          const w=.108;
          const at=(dy,dz)=>[-32.055,.63+dy,bz+dz];
          for(const ss of [-1,1]) polyline([at(-.114,0),at(0,ss*w),at(.113,0)],.012,'#97886a');
        }
      }
    }
    if(j%3===0) streetLamp(-30.92,z,1);
  }
  // To the east and beyond the arrival the paved promenade meets a planted
  // residential embankment. These independent depths remain visible on turning.
  box(62,-.49,28,60,.75,160,'#687955','grass');
  box(64,-.62,62,190,.88,49,'#78846d','grass');
  if(typeof window.DanubeQuayside==='function') window.DanubeQuayside(b);
  window.DanubeUniverse?.plinths(b);
};
