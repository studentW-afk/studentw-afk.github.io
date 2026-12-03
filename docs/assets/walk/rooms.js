/* The five rooms share metre-scale geometry, with +Y up and the entrance to the south. */
(() => {
  'use strict';

  const C = {
    chalk:'#ecdfbf', limestone:'#cfbea1', carved:'#e1cda6', shadow:'#a18d70',
    stone:'#b3a48d', moss:'#344f41', patina:'#56746c', iron:'#404c43',
    gold:'#ba8a49', brass:'#94703d', bronze:'#675437', lamp:'#ffe7a3',
    oak:'#865c37', walnut:'#60412f', ebony:'#392f28', leather:'#833f32',
    plum:'#77534b', paper:'#f3dfae', river:'#75938e', soil:'#614d34'
  };
  const S = {material:'stone'}, W = {material:'wood'}, M = {material:'metal'};
  const G = {material:'glow'}, F = {material:'fabric'}, P = {material:'paving'};
  const TAU = Math.PI*2;

  // The west wing is a reflection of the east wing in object space. Reverse
  // winding for its polygon faces; pictures are positioned independently.
  function wing(b, side) {
    function point(p) { return [side*p[0],p[1],p[2]]; }
    function options(o) {
      if (side===1 || !o || !(o.ry || o.rz)) return o;
      return {...o, ry:-(o.ry||0), rz:-(o.rz||0)};
    }
    return {
      box:(x,y,z,w,h,d,c,o)=>b.box(side*x,y,z,w,h,d,c,options(o)),
      cylinder:(x,y,z,r,R,h,n,c,o)=>b.cylinder(side*x,y,z,r,R,h,n,c,options(o)),
      sphere:(x,y,z,w,h,d,c,o)=>b.sphere(side*x,y,z,w,h,d,c,options(o)),
      beam:(p,q,r,c,o)=>b.beam(point(p),point(q),r,c,o),
      tri:(a,d,e,c,o)=>side===1?b.tri(point(a),point(d),point(e),c,o):b.tri(point(e),point(d),point(a),c,o),
      quad:(a,d,e,f,c,o)=>side===1?b.quad(point(a),point(d),point(e),point(f),c,o):b.quad(point(f),point(e),point(d),point(a),c,o),
      lamp:(p,c,r,k)=>b.lamp && b.lamp(point(p),c,r,k)
    };
  }
  function rodPath(b, points, radius, color, mat) {
    for (let i=1;i<points.length;i++) b.beam(points[i-1],points[i],radius,color,mat);
  }
  function arcPoints(span, spring, rise, make, n=12) {
    const points=[];
    // Two swept branches meet in a pointed lancet, with a steep springing line.
    for(let i=0;i<=n;i++) {
      const t=i/(n/2)-1, y=spring+rise*Math.sqrt(Math.max(0,1-Math.abs(t)**1.45));
      points.push(make(t*span,y));
    }
    return points;
  }
  function ring(b, at, ru, rv, project, r, c, n=24, mat=M) {
    const path=[];
    for(let i=0;i<=n;i++){
      const t=TAU*i/n, v=project(ru*Math.cos(t),rv*Math.sin(t));
      path.push([at[0]+v[0],at[1]+v[1],at[2]+v[2]]);
    }
    rodPath(b,path,r,c,mat);
  }
  function lamp(b,x,y,z,scale=1) {
    const h=.46*scale;
    b.cylinder(x,y,z,.16*scale,.19*scale,h,8,C.lamp,G);
    b.cylinder(x,y+h*.59,z,.27*scale,.11*scale,h*.24,8,C.bronze,M);
    b.cylinder(x,y-h*.61,z,.095*scale,.21*scale,h*.30,8,C.brass,M);
    b.sphere(x,y-h*.88,z,.065*scale,.105*scale,.065*scale,C.gold,M);
    for(let k=0;k<4;k++) {
      const t=(k+.5)*TAU/4;
      b.beam([x+.17*scale*Math.cos(t),y-h*.49,z+.17*scale*Math.sin(t)],
             [x+.198*scale*Math.cos(t),y+h*.49,z+.198*scale*Math.sin(t)],.015*scale,C.brass,M);
    }
    if(b.lamp)b.lamp([x,y,z],'#ffd08a',5.5*scale,.9);
  }
  function post(b,x,z,baseY,shaft,base,stone=C.carved) {
    b.box(x,baseY+.08,z,base*2.22,.16,base*2.22,stone,S);
    b.cylinder(x,baseY+.23,z,base*1.14,base*1.06,.16,8,C.shadow,S);
    b.cylinder(x,baseY+.40,z,base*1.07,base*.85,.19,8,stone,S);
    b.cylinder(x,baseY+.47+shaft/2,z,base*.75,base*.64,shaft,12,stone,S);
    for(const dx of [-1,1]) for(const dz of [-1,1]){
      const xo=x+dx*base*.40, zo=z+dz*base*.40;
      b.cylinder(xo,baseY+.47+shaft/2,zo,base*.16,base*.145,shaft,8,C.limestone,S);
    }
    const end=baseY+.47+shaft;
    b.cylinder(x,end+.08,z,base*.78,base*1.09,.16,8,C.chalk,S);
    b.box(x,end+.23,z,base*2.18,.15,base*2.18,stone,S);
  }
  function pendant(b,x,z,top,drop,r) {
    const y=top-drop;
    b.beam([x,top,z],[x,y+.48,z],.025,C.bronze,M);
    ring(b,[x,y,z],r,r,(a,d)=>[a,0,d],.042,C.brass,16);
    for(let i=0;i<6;i++) {
      const t=i*TAU/6, lx=x+Math.cos(t)*r, lz=z+Math.sin(t)*r;
      b.beam([x,y+.48,z],[lx,y,lz],.024,C.gold,M);
      b.cylinder(lx,y+.11,lz,.10,.16,.19,8,C.brass,M);
      b.sphere(lx,y+.27,lz,.095,.16,.095,C.lamp,G);
    }
    if(b.lamp)b.lamp([x,y,z],'#ffd190',8,1.4);
  }

  function framedPicture(b,key,x,y,z,width,height,faceX) {
    // View from within the room; horizontal reversal keeps the same print
    // orientation in the left and right galleries.
    const d=faceX>0?1:-1, front=x+.06*d;
    b.box(x,y,z,.10,height+.19,width+.20,C.walnut,W);
    b.box(x+.035*d,y,z,.08,height+.11,width+.12,C.gold,M);
    b.box(x+.07*d,y,z,.035,height+.055,width+.055,C.ebony,W);
    const xa=front+.045*d, left=z+width*d/2, right=z-width*d/2;
    b.quad([xa,y-height/2,left],[xa,y-height/2,right],
           [xa,y+height/2,right],[xa,y+height/2,left],'#e1d6b9',{picture:key});
    b.box(x+.03*d,y-height/2-.19,z,.09,.075,.50,C.brass,M);
  }

  function floorBorder(b,x,y,z,w,d,outer,inner) {
    for(const s of [-1,1]) {
      b.box(x+s*w/2,y,z,.105,.015,d,outer,P);
      b.box(x+s*(w/2-.20),y,z,.026,.016,d-.4,inner,M);
      b.box(x,y,z+s*d/2,w,.015,.105,outer,P);
      b.box(x,y,z+s*(d/2-.20),w-.4,.016,.026,inner,M);
    }
  }
  const MARBLE={material:'marble'}, PLASTER={material:'plaster'};
  const verdeMarble='#3e554e';

  function alabasterBowl(b,x,y,z,r) {
    const profile=[[0,-.31],[.20,-.27],[.43,-.22],[.68,-.145],[.88,-.07],[1,0]];
    const lightGlass={material:'lampglass'};
    for(let j=0;j<profile.length-1;j++)for(let k=0;k<24;k++){
      const a=k*TAU/24,d=(k+1)*TAU/24;
      const point=(q,t)=>[x+Math.cos(t)*r*q[0],y+r*q[1],z+Math.sin(t)*r*q[0]];
      const lower=profile[j],upper=profile[j+1];
      b.quad(point(lower,a),point(lower,d),point(upper,d),point(upper,a),'#f7d99c',lightGlass);
    }
    b.cylinder(x,y,z,r*1.035,r*1.035,.054,24,'#8c7247',M);
    b.cylinder(x,y+.033,z,r*1.015,r*1.015,.015,24,'#d5b674',M);
    b.sphere(x,y-r*.35,z,r*.10,r*.13,r*.10,'#8c744b',M);
  }
  function hallChandelier(b,z,stem,r){
    const y=4.64;
    b.cylinder(0,8.56,z,.23,.28,.12,12,'#9f8054',M);
    b.beam([0,8.54,z],[0,y+1.16,z],.031,'#775f3f',M);
    for(const dy of [.48,.68,1.04]){
      b.cylinder(0,y+dy,z,dy===.48?.16:.11,dy===.48?.15:.087,.075,10,'#c0a06a',M);
    }
    b.cylinder(0,y+.21,z,.21,.085,.67,12,'#ab8e56',M);
    alabasterBowl(b,0,y,z,r*.56);
    for(let k=0;k<6;k++){
      const a=(k+.35)*TAU/6, dir=[Math.cos(a),Math.sin(a)], axis=(q,h)=>[q*r*dir[0],y+h,z+q*r*dir[1]];
      // Curved bronze brackets continue up to each opal tulip.
      rodPath(b,[axis(.11,.19),axis(.27,.17),axis(.54,.025),axis(.79,.035),
        axis(.94,.12),axis(.99,.25)],.035,'#997a4b',{material:'metal',segments:7});
      const lx=dir[0]*r, lz=z+dir[1]*r;
      b.cylinder(lx,y+.26,lz,.070,.125,.11,10,'#927249',M);
      b.cylinder(lx,y+.39,lz,.108,.17,.20,14,'#f4dba9',{material:'lampglass'});
      b.cylinder(lx,y+.50,lz,.17,.15,.035,14,'#d7bc82',M);
      if(k%2===1){
        const rods=[axis(.79,.09),axis(.66,.32),axis(.42,.61),axis(.14,.88)];
        rodPath(b,rods,.021,'#b19666',{material:'metal',segments:6});
      }
    }
    if(b.lamp)b.lamp([0,y+.20,z],'#ffd79d',8.2,stem);
  }
  function foyerLantern(b,side,cz){
    const x=7.73*side, sx=x-.49*side,y=2.64;
    // Elliptical brass backplate and a stock carved from bent solid bar.
    b.sphere(x,y-.15,cz,.059,.31,.17,'#826342',M);
    rodPath(b,[[x,y-.24,cz],[x-.16*side,y-.27,cz],[x-.30*side,y-.23,cz],
      [sx,y-.13,cz],[sx,y+.015,cz]],.042,'#a78652',M);
    b.cylinder(sx,y+.055,cz,.09,.16,.115,12,'#a18858',M);
    b.cylinder(sx,y+.22,cz,.116,.162,.265,16,'#f0d5ab',{material:'lampglass'});
    b.cylinder(sx,y+.37,cz,.167,.134,.038,16,'#b69a69',M);
    if(b.lamp)b.lamp([sx-side*.13,y+.25,cz],'#ffd198',5.5,.86);
  }
  function vaultPier(b,x,z) {
    const r=.43;
    b.box(x,.071,z,1.14,.14,1.14,'#8b8974',MARBLE);
    b.box(x,.177,z,1.02,.08,1.02,'#c5b597',MARBLE);
    b.cylinder(x,.270,z,r*1.17,r*1.02,.117,12,'#aca18c',MARBLE);
    b.cylinder(x,.385,z,r*.99,r*.99,.12,12,'#c8b698',MARBLE);
    b.cylinder(x,2.59,z,.360,.315,4.30,20,'#c4b694',MARBLE);
    for(let i=0;i<6;i++){
      const a=(i+.5)*TAU/6, xx=x+Math.cos(a)*.256, zz=z+Math.sin(a)*.256;
      b.cylinder(xx,2.6,zz,.090,.076,4.28,10,'#d1c4a6',MARBLE);
    }
    b.cylinder(x,4.75,z,.37,.42,.12,12,'#b59f7e',MARBLE);
    b.cylinder(x,4.85,z,.43,.49,.10,12,'#d6c1a1',PLASTER);
    b.cylinder(x,4.98,z,.44,.56,.17,12,'#c2a985',PLASTER);
    for(let i=0;i<8;i++){
      const a=i*TAU/8, dx=Math.cos(a),dz=Math.sin(a);
      const root=[x+.41*dx,4.83,z+.41*dz],pleat=[x+.51*dx,5.00,z+.51*dz];
      b.beam(root,pleat,.044,'#d3bd99',{material:'plaster',segments:6});
    }
    b.box(x,5.105,z,1.07,.10,1.07,'#c5ac8c',PLASTER);
    b.box(x,5.174,z,1.13,.05,1.13,'#dcc6a3',PLASTER);
  }
  function upholsteredBench(b,x,z) {
    const side=Math.sign(x);
    for(const end of [-1,1]){
      const zz=z+end*.95;
      for(const dx of [-.235,.235]) {
        b.beam([x+dx*1.2,.05,zz+end*.09],[x+dx,.43,zz],.052,'#6d5137',W);
        b.cylinder(x+dx*1.2,.07,zz+end*.09,.063,.053,.075,8,'#9d865b',M);
      }
      b.beam([x+.04*side,.54,zz],[x+.04*side,.73,zz],.043,'#97784d',M);
      b.box(x+.04*side,.75,zz,.51,.055,.10,'#71523b',W);
    }
    b.box(x,.41,z,.73,.12,2.01,'#735239',W);
    b.box(x,.485,z,.68,.033,1.98,'#b49764',M);
    b.box(x,.543,z,.67,.091,2.0,'#506256',F);
    for(const zz of [-.67,0,.67]) {
      b.box(x+.29*side,.79,z+zz,.085,.42,.64,'#4a6157',{material:'fabric',rz:side*.1});
      b.box(x+.345*side,.768,z+zz,.075,.51,.060,'#6c533a',W);
    }
  }
  function foyerPaneling(b,side,z0,z1){
    // Walnut dado, chair rail, and lime-plaster wall panels lie behind the
    // slim bronze framing. Dimensions are measured from the occupied aisle.
    const z=(z0+z1)/2,d=z1-z0,x=7.75*side;
    b.box(x,2.68,z,.10,5.10,d,'#d1bea0',PLASTER);
    b.box(x-side*.065,.50,z,.12,.96,d,'#654d3a',W);
    b.box(x-side*.105,.12,z,.14,.21,d,'#514837',W);
    b.box(x-side*.12,.98,z,.155,.10,d,'#9b7852',W);
    b.box(x-side*.130,1.055,z,.16,.056,d,'#bba16d',M);
    const n=Math.max(1,Math.round(d/1.54)), stride=d/n;
    for(let i=0;i<n;i++) {
      const cz=z0+(i+.5)*stride;
      b.box(x-side*.14,.55,cz,.024,.62,stride-.21,'#816347',W);
      b.box(x-side*.155,.55,cz,.024,.54,stride-.32,'#73553e',W);
    }
    b.box(x-side*.085,4.70,z,.14,.048,d,'#a68f73',PLASTER);
    b.box(x-side*.115,4.80,z,.15,.119,d,'#d6c3a5',PLASTER);
    b.box(x-side*.145,4.89,z,.178,.078,d,'#c3aa87',PLASTER);
  }
  function indoorPot(b,x,z,tall=1) {
    b.box(x,.063,z,.66,.12,.66,'#7b7764',MARBLE);
    b.cylinder(x,.20,z,.26,.24,.18,10,'#8d7650',M);
    b.cylinder(x,.40,z,.28,.40,.33,12,'#9e8260',M);
    b.cylinder(x,.59,z,.405,.414,.06,12,'#baa17a',M);
    b.cylinder(x,.626,z,.382,.382,.026,12,'#534b38',W);
    for(let j=0;j<15;j++){
      const a=(.37+j*2.407)*TAU/3.2, h=(.53+.49*((j*7)%11)/11)*tall;
      const r=.35+.12*(j%4),dx=Math.cos(a),dz=Math.sin(a);
      const pts=[[x,.63,z],[x+dx*r*.25,.64+h*.72,z+dz*r*.25],
        [x+dx*r*.74,.64+h*.88,z+dz*r*.74],[x+dx*r,.64+h*.73,z+dz*r]];
      rodPath(b,pts,.009,'#597149',{material:'wood',segments:4});
      for(let k=1;k<3;k++){
        const p=pts[k], q=pts[k+1], w=k===1?.093:.056;
        b.quad(p,[p[0]-dz*w,p[1]-.042,p[2]+dx*w],q,
               [p[0]+dz*w,p[1]+.043,p[2]-dx*w],j%3?'#536e53':'#788969',F);
      }
    }
  }
  function thresholdFitout(b) {
    // A short coffered vestibule leads out into the full height of the hall.
    // Both existing entrance leaves and the navigable aperture remain clear.
    const z=9.14;
    for(const side of [-1,1]){
      b.box(side*2.14,2.14,z,.63,4.27,1.29,'#a58d72',PLASTER);
      b.box(side*1.797,1.72,z,.105,3.44,1.36,'#5c4c39',W);
      b.box(side*1.733,1.72,z,.035,3.45,1.38,'#a1855c',M);
      b.box(side*2.16,.27,z,.85,.54,1.36,'#817966',MARBLE);
      b.box(side*2.16,.57,z,.88,.10,1.38,'#bcab8c',MARBLE);
      b.box(side*2.13,3.38,z,.80,.13,1.35,'#c4af8e',PLASTER);
      b.box(side*2.15,4.08,z,.90,.16,1.41,'#cdb897',PLASTER);
      b.box(side*4.15,4.42,8.70,3.39,.29,2.40,'#a58c6a',PLASTER);
      b.box(side*4.12,4.23,8.70,3.36,.11,2.40,'#b79c79',PLASTER);
      // A velvet entrance runner is inset into the bronze grate at the sill.
      b.box(side*1.30,.019,9.30,.032,.012,1.21,'#b99e67',M);
    }
    b.box(0,3.97,9.03,3.58,.12,1.36,'#a68b65',W);
    b.box(0,4.09,9.05,4.29,.12,1.38,'#b7a078',M);
    for(const x of [-1.13,0,1.13]){
      b.box(x,3.895,9.10,.99,.025,.86,'#bcac8a',PLASTER);
      b.box(x,3.876,9.10,.90,.012,.75,'#dbc79d',PLASTER);
    }
    b.box(0,.015,9.30,2.52,.015,1.06,'#8e7960',M);
    b.box(0,.027,9.30,2.44,.009,.98,'#695c48',F);
    for(let i=0;i<11;i++) b.box(0,.035,8.87+i*.085,2.42,.008,.014,'#a08d6d',M);
    for(const side of [-1,1]) indoorPot(b,side*6.83,8.78,.86);
    if(b.lamp)b.lamp([0,3.52,8.65],'#ffce92',5.1,.65);
  }
  function naveVault(b) {
    const stations=[9.92,8.40,2.25,-3.90,-10.70,-17.50,-19.0];
    const half=5.60, spring=5.18;
    function arch(t){ return Math.sqrt(Math.max(0,1-Math.abs(t)**1.55)); }
    function underside(u,v) {
      // In each severey the transverse arch is higher than the side arch.
      // Their diagonal fold descends to the carved spring blocks below.
      const a=arch(u), d=arch(v);
      return spring+3.50*a+1.28*d*(1-a);
    }
    for(let bay=0;bay<stations.length-1;bay++){
      const a=stations[bay],c=stations[bay+1],zHalf=(a-c)/2,zMid=(a+c)/2;
      const at=(u,v,off=0)=>[half*u,underside(u,v)+off,zMid+zHalf*v];
      const n=16,m=16;
      for(let j=0;j<m;j++)for(let i=0;i<n;i++){
        const x0=-1+2*i/n,x1=-1+2*(i+1)/n,z0=-1+2*j/m,z1=-1+2*(j+1)/m;
        // Real intersecting mortar-free plaster shells; their normals vary in
        // both directions under the chandelier and the grazing window light.
        const tone=(i===0||i===n-1)?'#ccba99':'#deccb0';
        b.quad(at(x0,z0),at(x1,z0),at(x1,z1),at(x0,z1),tone,PLASTER);
      }
      for(const side of [-1,1]){
        for(let j=0;j<m;j++) {
          const v0=-1+2*j/m,v1=-1+2*(j+1)/m;
          const inner0=at(side,v0),inner1=at(side,v1);
          const outer0=[7.98*side,inner0[1]-.39,inner0[2]],outer1=[7.98*side,inner1[1]-.39,inner1[2]];
          b.quad(inner0,inner1,outer1,outer0,'#d0ba91',PLASTER);
          // Close the exterior above the door heads and the side-aisle ceiling.
          b.quad([outer0[0],4.76,outer0[2]],outer0,outer1,[outer1[0],4.76,outer1[2]],
            '#d2bc99',PLASTER);
          // Carved points above a row of low, long ogee side vaults.
          b.beam(inner0.map((p,k)=>p-(k===1?.10:0)),inner1.map((p,k)=>p-(k===1?.10:0)),
            .09,'#baa381',{material:'plaster',segments:7});
        }
      }
      if(bay===0 || bay===stations.length-2)continue;
      for(const side of [-1,1]) {
        const rib=[], bead=[];
        for(let j=0;j<=16;j++){
          const t=-1+2*j/16;
          rib.push(at(t,side*t,-.082));
          bead.push(at(t,side*t,-.157));
        }
        rodPath(b,rib,.127,'#bda786',{material:'plaster',segments:7});
        rodPath(b,bead,.050,'#deccb1',{material:'plaster',segments:6});
      }
      const y=underside(0,0);
      b.cylinder(0,y-.16,zMid,.23,.27,.12,12,'#ad936a',M);
      b.cylinder(0,y-.23,zMid,.16,.21,.08,12,'#c9ad74',M);
      b.sphere(0,y-.29,zMid,.12,.08,.12,'#cfb87d',M);
    }
    for(const z of stations.slice(1,-1)) {
      const curve=[];
      for(let i=0;i<=16;i++){
        const u=-1+2*i/16;
        curve.push([half*u,underside(u,1)-.09,z]);
      }
      for(const offset of [-.115,.115]){
        rodPath(b,curve.map(p=>[p[0],p[1],p[2]+offset]),.065,'#c1a986',{material:'plaster',segments:7});
      }
      rodPath(b,curve.map(p=>[p[0],p[1]+.09,p[2]]),.176,'#a99375',{material:'plaster',segments:7});
    }
    for(const side of [-1,1]){
      b.box(half*side,4.97,-4.52,.38,.26,28.9,'#b29a77',PLASTER);
      b.box(half*side,5.12,-4.52,.46,.09,28.9,'#d3bd96',PLASTER);
      b.box(half*side,5.20,-4.52,.40,.07,28.9,'#9d876c',PLASTER);
    }
  }
  function paveHall(b) {
    b.box(0,-.12,-4.55,16,.229,29.1,'#9d9380',MARBLE);
    // Pattern is laid as individual cut slabs. Slight tonal variation follows
    // a fixed plan; shared surfaces use one elevation for a flush floor.
    const pal=['#d4c7ad','#daccb5','#d7c9b0','#dbcfb8','#d0c4ad','#dfd2b9'];
    const x0=-7.97,z0=-19.0,tw=1.995,td=1.930;
    for(let j=0;j<15;j++)for(let i=0;i<8;i++){
      const x=x0+(i+.5)*tw,z=z0+(j+.5)*td;
      const f=Math.abs(x)>5.4?.955:1;
      const col=f===1?pal[(i*5+j*7+Math.floor(j/2))%6]:['#bdb39c','#c8b99f','#c5b7a0'][(i+j)%3];
      b.quad([x-tw/2+.006,.001,z-td/2+.006],[x-tw/2+.006,.001,z+td/2-.006],
        [x+tw/2-.006,.001,z+td/2-.006],[x+tw/2-.006,.001,z-td/2+.006],col,MARBLE);
    }
    function strip(x,z,w,d,color,y=.005) {
      b.quad([x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],color,MARBLE);
    }
    for(const s of [-1,1]){
      strip(s*4.88,-4.52,.255,28.80,verdeMarble);
      strip(s*4.68,-4.52,.052,28.80,'#9b8061');
      strip(s*5.08,-4.52,.052,28.80,'#93846b');
      strip(s*3.49,-4.52,.046,28.80,'#a89778');
      // The lateral doorways carry the border quietly into each room.
      for(const z of [-11,3]){
        strip(s*6.61,z-1.49,2.53,.109,verdeMarble);
        strip(s*6.61,z+1.49,2.53,.109,verdeMarble);
      }
    }
    for(const z of [-18.9,9.64]){
      strip(0,z,10.21,.11,verdeMarble);
      strip(0,z+(z>0?-.18:.18),9.8,.04,'#a8956c');
    }
    // A fixed eight-point compass set in the central crossing.
    const cz=-4.12, cy=.011;
    function disk(r,color,y){b.cylinder(0,y,cz,r,r,.003,56,color,MARBLE);}
    disk(1.80,verdeMarble,cy);disk(1.72,'#b6996c',cy+.003);
    disk(1.66,'#59675d',cy+.006);disk(1.55,'#e2d3b1',cy+.009);
    for(let k=0;k<16;k++){
      const a=k*TAU/16,d=(k+1)*TAU/16,r=k%2?.43:1.43,r2=k%2?1.43:.43;
      b.tri([0,cy+.014,cz],[r2*Math.cos(d),cy+.014,cz+r2*Math.sin(d)],
        [r*Math.cos(a),cy+.014,cz+r*Math.sin(a)],
        k%2?'#7c7258':'#af8d5d',MARBLE);
    }
    for(const z of [-13.81,5.55]){
      for(const x of [-2.76,0,2.76]){
        b.box(x,.008,z,.35,.003,.35,'#6d7263',{material:'marble',ry:Math.PI/4});
        b.box(x,.012,z,.23,.003,.23,'#c8b38b',{material:'marble',ry:Math.PI/4});
      }
    }
  }
  function arcadeWall(b,side) {
    const x=8*side, doors=[{z:3,key:side<0?'gardenDoor':'probabilityDoor'},
      {z:-11,key:side<0?'loomDoor':'observatoryDoor'}];
    // Lay the wall in pieces around an actual floor-to-lintel opening.
    for(const [a,d] of [[-19,-12.7],[-9.3,1.3],[4.7,10]]) {
      const z=(a+d)/2;
      b.box(x,2.70,z,.45,5.4,d-a,C.limestone,S);
      foyerPaneling(b,side,a,d);
      b.box(x-side*.25,.38,z,.085,.72,d-a,'#b39470',S);
      b.box(x-side*.27,.83,z,.13,.10,d-a,C.carved,S);
      b.box(x-side*.25,4.98,z,.13,.18,d-a,C.carved,S);
    }
    for(const item of doors) {
      const cz=item.z, opt={material:'wood',group:item.key}, metal={material:'metal',group:item.key};
      b.box(x,5.30,cz,.45,.45,3.4,C.limestone,S);
      const spine=x-side*.09;
      b.box(x,1.51,cz,.14,3.02,3.18,'#705743',opt);
      // Panel frames have a narrow bevel catching the grazing sconce light.
      for(const [dy,h] of [[.52,.65],[1.56,1.01],[2.64,.49]])for(const dz of [-.755,.755]){
        b.box(spine,dy,cz+dz,.065,h,1.23,'#493c31',opt);
        b.box(spine-side*.034,dy,cz+dz,.047,h-.045,1.18,'#98744f',opt);
        b.box(spine-side*.061,dy,cz+dz,.031,h-.111,1.11,'#614834',opt);
        b.box(spine-side*.080,dy,cz+dz,.020,h-.166,1.057,'#78553c',opt);
      }
      b.box(x-side*.09,.104,cz,.045,.082,3.07,'#806c4d',metal);
      // Escutcheon, bridge pull, and hinge knuckles turn with the leaf.
      for(const face of [-1,1]){
        const project=q=>x+face*q;
        b.box(project(.12),1.12,cz+1.36,.041,.38,.111,'#7a633f',metal);
        const reach=[1.025,1.215];
        for(const h of reach)b.beam([project(.13),h,cz+1.36],[project(.207),h,cz+1.36],.031,'#ae9262',metal);
        b.beam([project(.207),reach[0],cz+1.36],[project(.207),reach[1],cz+1.36],.028,'#9a8053',metal);
      }
      for(const h of [.41,1.48,2.70]){
        b.cylinder(x-side*.08,h,cz-1.57,.042,.042,.17,9,'#806949',metal);
        b.sphere(x-side*.08,h+.095,cz-1.57,.036,.025,.036,'#b19867',metal);
      }
      const emblemX=x-side*.25, emblemY=1.71;
      b.sphere(emblemX,emblemY,cz,.034,.27,.27,C.bronze,metal);
      const design=(u,v)=>[emblemX-side*.04,emblemY+v,cz+u];
      if(item.key==='loomDoor'){
        for(const v of [-.09,0,.09]){
          b.beam(design(-.14,v-.03),design(.14,v+.03),.011,C.gold,metal);
          b.beam(design(v-.03,-.14),design(v+.03,.14),.011,C.gold,metal);
        }
      }else if(item.key==='probabilityDoor'){
        for(const u of [-.09,.09]) ring(b,design(u,0),.101,.101,(a,d)=>[0,d,a],.014,C.gold,12,metal);
      }else {
        const points=item.key==='gardenDoor'?8:4;
        for(let j=0;j<points;j++){
          const a=TAU*j/points;
          b.beam(design(Math.cos(a)*.05,Math.sin(a)*.05),design(Math.cos(a)*.18,Math.sin(a)*.18),.015,C.gold,metal);
        }
        ring(b,design(0,0),.065,.065,(a,d)=>[0,d,a],.016,C.gold,10,metal);
      }
      for(const v of [-1,1]) {
        post(b,x-side*.24,cz+v*1.87,0,2.70,.19,C.chalk);
        b.box(x,3.08,cz+v*1.57,.39,.11,.27,C.carved,S);
      }
      const arch=arcPoints(1.71,3.05,1.67,(p,y)=>[x-side*.20,y,cz+p],16);
      // Hammered opal fanlight remains in its timber frame when the leaf
      // swings. The adjacent room loads only after crossing the threshold.
      for(let k=1;k<arch.length;k++){
        const [l,r]=[arch[k-1],arch[k]];
        const xx=x-side*.046,h=3.05;
        b.quad([xx,h,l[2]],[xx,h,r[2]],[xx,r[1],r[2]],[xx,l[1],l[2]],
          ['#a7aca0','#9ba69a','#abb09f','#a6ad9a'][Math.floor((k-1)/2)%4],{material:'glass'});
        b.quad(l,r,[r[0],5.093,r[2]],[l[0],5.093,l[2]],'#c4b296',PLASTER);
      }
      rodPath(b,arch,.135,'#bcaa8a',PLASTER);
      rodPath(b,arch.map(p=>[p[0]-side*.060,p[1]+.082,p[2]]),.047,'#ddc8a5',PLASTER);
      b.beam([x-side*.093,3.06,cz-1.67],[x-side*.093,3.06,cz+1.67],.09,C.brass,M);
      b.beam([x-side*.093,3.08,cz],[x-side*.093,4.62,cz],.035,C.gold,M);
      for(const dz of [-.79,.79]){
        b.beam([x-side*.093,3.08,cz+dz],[x-side*.093,4.26,cz+dz],.031,C.gold,M);
        b.beam([x-side*.093,3.18,cz+dz],[x-side*.093,4.18,cz],.027,C.gold,M);
      }
      for(const dz of [-2.55,2.55]){
        foyerLantern(b,side,cz+dz);
      }
    }
  }
  function backArcade(b) {
    const z=-18.91, spring=4.28;
    const warmStone='#c5b398', lightStone='#d7c6a8', shadowStone='#ad9c83';
    b.box(0,.47,z,16,.94,.40,warmStone,PLASTER);
    b.box(0,.16,z+.21,15.97,.30,.18,'#847d6a',MARBLE);
    b.box(0,.96,z+.03,16,.107,.54,shadowStone,PLASTER);
    b.box(0,1.043,z+.055,16,.079,.63,lightStone,MARBLE);
    b.box(0,7.91,z,16,2.50,.45,warmStone,PLASTER);
    for(const x of [-6.68,6.68]){
      b.box(x,3.85,z,2.45,5.74,.42,'#bead93',PLASTER);
      b.box(x,3.26,z+.22,1.46,3.42,.055,'#ae9a7c',PLASTER);
      b.box(x,3.26,z+.255,1.34,3.29,.034,'#cbb698',PLASTER);
      b.box(x,.55,z+.239,1.88,.53,.07,'#a99b82',MARBLE);
      // A shallow opal wall light warms each outer reveal of the river loggia.
      b.sphere(x,2.77,z+.30,.19,.28,.065,'#8d754f',M);
      rodPath(b,[[x,2.65,z+.32],[x,2.62,z+.47],[x,2.69,z+.64],
        [x,2.82,z+.68]],.039,'#a88b5d',M);
      b.cylinder(x,2.84,z+.68,.09,.15,.10,12,'#a08856',M);
      b.cylinder(x,3.03,z+.68,.116,.167,.27,16,'#f3d8aa',{material:'lampglass'});
      b.cylinder(x,3.181,z+.68,.17,.15,.031,14,'#b09b67',M);
      if(b.lamp)b.lamp([x,3.00,z+.82],'#ffce91',5.5,.91);
    }
    for(const x of [-7.92,-5.52,-1.84,1.84,5.52,7.92]) {
      b.box(x,3.88,z,.355,5.76,.52,warmStone,PLASTER);
      b.box(x,2.70,z+.239,.26,3.26,.11,shadowStone,PLASTER);
      for(const side of [-1,1]) {
        b.cylinder(x+side*.122,2.685,z+.33,.071,.064,3.24,10,lightStone,PLASTER);
      }
      b.box(x,1.16,z+.23,.44,.14,.34,lightStone,PLASTER);
      b.box(x,4.25,z+.24,.44,.14,.31,'#cbbaa0',PLASTER);
      b.box(x,4.347,z+.235,.50,.064,.34,lightStone,PLASTER);
    }
    for(const x of [-3.68,0,3.68]) {
      const arch=arcPoints(1.67,spring,2.12,(u,y)=>[x+u,y,z+.21],20);
      for(let i=1;i<arch.length;i++){
        const [l,r]=[arch[i-1],arch[i]];
        b.quad(l,r,[r[0],6.69,r[2]],[l[0],6.69,l[2]],warmStone,PLASTER);
      }
      // Recessed leaded lights retain a clear view out to the north quay.
      const inside=arcPoints(1.57,spring,2.01,(u,y)=>[x+u,y,z+.16],20);
      rodPath(b,inside,.067,'#616a59',{material:'metal',segments:8});
      rodPath(b,arch.map(p=>[p[0],p[1]+.015,p[2]+.034]),.135,shadowStone,PLASTER);
      rodPath(b,arch.map(p=>[p[0],p[1]+.11,p[2]+.094]),.061,lightStone,PLASTER);
      rodPath(b,arch.map(p=>[p[0],p[1]-.095,p[2]+.082]),.038,'#ccba9b',PLASTER);
      for(const j of [-1,0,1]){
        const xx=x+j*1.045, header=4.47-Math.abs(j)*.27;
        const top=arcPoints(.522,header,.94,(u,y)=>[xx+u,y,z+.072],12);
        rodPath(b,top,.037,'#7b806b',{material:'metal',segments:7});
      }
      for(const off of [-.524,.524]){
        b.beam([x+off,1.08,z+.072],[x+off,4.74,z+.072],.044,'#67705d',M);
      }
      b.beam([x-1.61,2.93,z+.056],[x+1.61,2.93,z+.056],.041,'#7c8270',M);
      for(const dx of [-1.065,0,1.065]){
        b.beam([x+dx,1.075,z+.022],[x+dx,4.10,z+.022],.013,'#849080',M);
      }
      ring(b,[x,5.79,z+.088],.303,.303,(a,d)=>[a,d,0],.041,'#8a8c74',16);
      ring(b,[x,5.79,z+.11],.180,.180,(a,d)=>[a,d,0],.026,'#ac9976',14);
    }
    b.box(0,6.79,z+.222,15.93,.120,.13,'#ae9d82',PLASTER);
    b.box(0,6.88,z+.25,15.93,.067,.18,'#d1bea0',PLASTER);
  }
  // Suspended armillary, independent of the existing architecture.
  // Gold rods reproduce the two exact links; blue broken rods are conceptual routes.
  function foyer(b) {
    paveHall(b);
    for(const side of [-1,1]){
      for(const z of [-7.2,-4.2,-1.2,6.55]){
        // Boiserie inset between the stone piers.
        b.box(side*7.733,2.40,z,.064,2.99,2.48,'#b29b7f',PLASTER);
        b.box(side*7.691,2.40,z,.06,2.90,2.38,'#d5bfa0',PLASTER);
        b.box(side*7.651,2.40,z,.04,2.73,2.20,'#c5b395',PLASTER);
      }
    }
    naveVault(b);
    arcadeWall(b,-1); arcadeWall(b,1); backArcade(b);
    for(const s of [-1,1]) {
      for(const z of [8.4,-3.9,-17.5]) vaultPier(b,s*5.6,z);
      for(const z of [-.35,-15.3]) upholsteredBench(b,s*7.27,z);
    }
    framedPicture(b,'foyer',-7.57,2.74,-4.8,3.25,1.47,1);
    thresholdFitout(b);
    hallChandelier(b,-1.72,1.30,1.06);
    hallChandelier(b,-13.05,1.10,.92);

  }

  function floorRoom(b,z1,z2,col,edge) {
    const mid=(z1+z2)/2, depth=z2-z1;
    b.box(16.54,-.118,mid,17.12,.232,depth+.10,col,P);
    floorBorder(b,16.53,.012,mid,15.99,depth-.84,edge,C.gold);
  }
  function wingEnds(b,z1,z2,wall,lower,openNorth=false) {
    for(const z of (openNorth?[z2]:[z1,z2])) {
      b.box(16.60,2.80,z,16.82,5.60,.22,wall,S);
      b.box(16.60,.57,z+(z===z1?.14:-.14),16.82,1.14,.06,lower,W);
      b.box(16.60,1.18,z+(z===z1?.16:-.16),16.82,.10,.13,C.brass,M);
      b.box(16.60,4.82,z,16.82,.17,.45,C.carved,S);
    }
  }
  function sideWindows(b,z1,z2,wall,trim,studs=4) {
    const mid=(z1+z2)/2, depth=z2-z1, span=(depth-.55)/studs;
    b.box(24.98,.57,mid,.40,1.14,depth,wall,S);
    b.box(24.94,1.20,mid,.56,.12,depth,trim,S);
    b.box(24.99,5.45,mid,.40,.5,depth,wall,S);
    for(let i=0;i<=studs;i++){
      const z=z1+.275+i*span;
      b.box(24.98,3.15,z,.44,4.30,.28,wall,S);
      b.box(24.72,3.15,z,.12,4.30,.12,trim,M);
    }
    for(let i=0;i<studs;i++){
      const z=z1+.275+(i+.5)*span;
      const arc=arcPoints(span/2-.15,3.72,1.60,(p,y)=>[24.83,y,z+p],10);
      rodPath(b,arc,.079,trim,M);
      b.beam([24.87,1.22,z],[24.87,5.13,z],.043,trim,M);
      b.beam([24.87,3.32,z-span/2+.16],[24.87,3.32,z+span/2-.16],.043,trim,M);
      for(const v of [-1,1]) b.beam([24.87,3.36,z+v*(span/2-.15)],[24.87,4.39,z],.029,trim,M);
    }
  }
  function lid(b,z1,z2,color) {
    const depth=z2-z1;
    b.box(16.53,5.83,(z1+z2)/2,17.10,.25,depth+.10,color,S);
    for(const x of [9.0,13.1,17.2,21.3,24.63])
      b.box(x,5.61,(z1+z2)/2,.14,.26,depth,C.oak,W);
    for(let z=z1+.35;z<z2;z+=3.8) b.box(16.55,5.57,z,16.88,.23,.16,C.walnut,W);
  }

  function stool(b,x,z) {
    b.cylinder(x,.65,z,.28,.32,.12,12,C.leather,F);
    for(let k=0;k<3;k++) {
      const a=TAU*k/3;
      b.beam([x+.28*Math.cos(a),.07,z+.28*Math.sin(a)],
             [x+.20*Math.cos(a),.62,z+.20*Math.sin(a)],.041,C.walnut,W);
    }
  }
  function desk(b,x,z,w,d,color=C.oak) {
    b.box(x,1.0,z,w,.13,d,color,W);
    b.box(x,.88,z,w-.08,.12,d-.09,C.walnut,W);
    for(const dx of [-1,1]) for(const dz of [-1,1]){
      const xx=x+dx*(w/2-.15),zz=z+dz*(d/2-.15);
      b.cylinder(xx,.44,zz,.085,.11,.86,8,C.walnut,W);
      b.cylinder(xx,.12,zz,.12,.125,.13,8,C.brass,M);
    }
  }
  function lectern(b,z,key) {
    const x=19, zb=z-3.8;
    b.cylinder(x,.10,zb,.53,.47,.18,8,C.walnut,W);
    b.cylinder(x,.23,zb,.30,.21,.19,8,C.oak,W);
    b.cylinder(x,.65,zb,.14,.17,.78,8,C.walnut,W);
    const y=u=>1.04+(u+.49)*.33;
    const woodA=[x-.54,y(-.54),zb-.70], woodB=[x-.54,y(-.54),zb+.70],
          woodC=[x+.54,y(.54),zb+.70], woodD=[x+.54,y(.54),zb-.70];
    b.quad(woodA,woodB,woodC,woodD,C.oak,W);
    if(key==='observatory' && window.DanubeUniverse)return;
    // Sewn double-page manuscript, curved slightly at the central gutter.
    for(const s of [-1,1]) {
      const l=zb+s*.015,r=zb+s*.52;
      const near=[x-.40,y(-.40)+.025,l], far=[x+.40,y(.40)+.025,l];
      const nearOut=[x-.40,y(-.40)+.080,r],farOut=[x+.40,y(.40)+.080,r];
      if(s>0) b.quad(near,nearOut,farOut,far,C.paper,S);
      else b.quad(far,farOut,nearOut,near,C.paper,S);
      for(let j=0;j<5;j++){
        const a=-.22+.092*j;
        b.beam([x+a,y(a)+.044,zb+s*.12],[x+a,y(a)+.071,zb+s*(j===3?.36:.44)],.009,'#786a54',W);
      }
    }
    b.beam([x-.47,y(-.47)+.05,zb-.65],[x-.47,y(-.47)+.05,zb+.65],.035,C.brass,M);
    b.box(19.47,1.44,zb+.67,.11,.17,.20,C.brass,M);
  }

  function shelf(b,x,z,width=2.9) {
    b.box(x+.24,1.83,z,.19,3.54,width+.20,C.walnut,W);
    for(const sign of [-1,1]) b.box(x,1.85,z+sign*(width/2+.06),.56,3.64,.12,C.oak,W);
    const colors=['#795044','#5d6651','#9c7953','#725a45','#776451','#526966','#815c46','#594c44'];
    for(let j=0;j<4;j++){
      const y=.29+j*.81;
      b.box(x,y,z,.64,.12,width+.18,C.oak,W);
      const count=12, step=(width-.14)/count;
      for(let k=0;k<count;k++){
        if((j+k*2)%11===0) continue;
        const h=.40+.054*((k*3+j*2)%6), zz=z-width/2+.08+(k+.5)*step;
        b.box(x-.02,y+.055+h/2,zz,.31,h,step*.78,colors[(k+j*2)%colors.length],W);
        if((j+k)%3===0) b.box(x-.183,y+.15,zz,.016,.028,step*.72,C.gold,M);
      }
    }
    b.box(x,3.61,z,.64,.18,width+.22,C.oak,W);
  }
  function standingLamp(b,x,z,h=2.5){
    b.cylinder(x,.09,z,.32,.27,.17,10,C.bronze,M);
    b.cylinder(x,h/2,z,.06,.045,h,8,C.brass,M);
    lamp(b,x,h,z,1.12);
  }
  function pot(b,x,z,height,col) {
    b.cylinder(x,height/2,z,.36,.55,height,12,col,S);
    b.cylinder(x,height-.025,z,.58,.59,.10,12,col,S);
    b.cylinder(x,height+.025,z,.52,.52,.024,12,C.soil,S);
  }
  function sunflower(b,x,z,base,height,scale) {
    const top=[x-.11*scale,base+height,z+.03*scale], rad=.245*scale;
    b.beam([x+.12*scale,base,z-.04*scale],top,.034*scale,'#556439',W);
    for(const sign of [-1,1]){
      const cy=base+height*(sign>0?.42:.64);
      const start=[x,cy,z],tip=[x-.05*scale,cy+.22*scale,z+sign*.46*scale];
      b.tri(start,[x-.10*scale,cy+.24*scale,z+sign*.21*scale],tip,'#5a713e',F);
      b.tri(tip,[x+.05*scale,cy+.13*scale,z+sign*.24*scale],start,'#485f38',F);
    }
    for(let i=0;i<13;i++) {
      const t=TAU*i/13, co=Math.cos(t),sn=Math.sin(t);
      const center=[top[0]-.035,top[1]+co*rad*.65,top[2]+sn*rad*.65];
      const end=[top[0]+.008,top[1]+co*rad*1.60,top[2]+sn*rad*1.60];
      const p=[top[0]-.07,top[1]+co*rad-sn*.063*scale,top[2]+sn*rad+co*.063*scale];
      const q=[top[0]-.07,top[1]+co*rad+sn*.063*scale,top[2]+sn*rad-co*.063*scale];
      b.tri(center,p,end,'#e1aa45',F); b.tri(center,end,q,'#eabd59',F);
    }
    b.sphere(top[0]-.07,top[1],top[2],.105*scale,.17*scale,.17*scale,'#664931',W);
  }
  function conservatoryRoof(b,low,high) {
    const make=z=>arcPoints(8.38,5.45,2.58,(p,y)=>[16.53+p,y,z],14);
    for(let k=0;k<=4;k++) rodPath(b,make(low+(high-low)*k/4),.092,C.patina,M);
    const points=make(low);
    for(let k=0;k<points.length;k+=2) b.beam(points[k],[points[k][0],points[k][1],high],.040,C.patina,M);
    // Alternate panes and open bays. Daylight is visible through the roof.
    for(let j=0;j<14;j+=3) {
      const p=points[j],q=points[j+1];
      b.quad(p,q,[q[0],q[1],high],[p[0],p[1],high],'#b4c4ac',{material:'glass'});
    }
  }
  function garden(b) {
    const w=wing(b,-1),lo=-3,hi=9.24;
    floorRoom(w,lo,hi,'#b6ac87','#697564'); wingEnds(w,lo,hi,'#c7c3a1','#88815b');
    sideWindows(w,lo,hi,C.carved,C.patina,5); conservatoryRoof(w,lo,hi);
    desk(w,19,3,2.1,2.7,'#a48456');
    for(const [i,zz] of [2.22,3,3.78].entries()){
      w.cylinder(19,1.24,zz,.15,.23,.36,12,'#a76d4b',S);
      w.cylinder(19,1.42,zz,.227,.227,.035,12,C.soil,S);
      sunflower(w,19,zz,1.43,.60+i*.08,.77);
    }
    for(const [i,z] of [-1.5,1.3,4.7,7.4].entries()){
      pot(w,23.65,z,.52,'#a87852');
      sunflower(w,23.55,z,.58,1.3+(i%2)*.45,1.08);
      sunflower(w,23.77,z+.2,.58,.94, .75);
    }
    framedPicture(b,'garden',-8.31,2.25,6.9,2.6,1.18,-1);
    lectern(w,3,'garden'); standingLamp(w,22.9,-1.52,2.45);
  }

  function loomFrame(w) {
    const x=19,z=-11;
    for(const sign of [-1,1]){
      const zz=z+sign*1.25;
      w.box(x,.12,zz,2.15,.22,.22,C.walnut,W);
      w.beam([x-.56,.19,zz],[x-.13,2.67,zz],.118,C.oak,W);
      w.beam([x+.61,.19,zz],[x-.10,2.22,zz],.095,C.walnut,W);
      w.cylinder(x+.65,.17,zz,.13,.09,.20,8,C.gold,M);
    }
    for(const [xx,yy] of [[-.53,.66],[-.28,1.90],[-.12,2.62],[.12,1.14]]) {
      w.beam([x+xx,yy,z-1.42],[x+xx,yy,z+1.42],.102,C.oak,W);
    }
    for(let k=0;k<19;k++){
      const zz=z-1.10+k*.122;
      w.beam([x-.54,.70,zz],[x-.13,2.57,zz],.016,k%3===0?'#cab679':'#dbb57e',F);
    }
    for(let k=0;k<13;k++){
      const yy=.78+k*.093, xx=x-.60+(yy-.7)*.224;
      w.beam([xx,yy,z-1.10],[xx,yy,z+1.10],.021,k%3===0?'#ac5949':'#755750',F);
    }
    const shuttle={material:'wood',group:'loomShuttle'}, inlay={material:'metal',group:'loomShuttle'};
    w.sphere(18.10,1.25,-11,.105,.08,.52,C.oak,shuttle);
    w.beam([18.04,1.31,-11.28],[18.04,1.31,-10.72],.019,C.gold,inlay);
  }
  function loom(b) {
    const w=wing(b,-1),lo=-18.92,hi=-3.1;
    floorRoom(w,lo,hi,'#aba994','#70665a'); wingEnds(w,lo,hi,'#b7b4a5','#6c6658');
    sideWindows(w,lo,hi,C.carved,C.bronze,4); lid(w,lo,hi,'#c9bca3');
    for(let i=0;i<4;i++){
      const z=lo+.45+(hi-lo-.9)*i/3;
      const vault=arcPoints(8.32,3.85,1.66,(v,y)=>[16.56+v,y,z],12);
      rodPath(w,vault,.14,'#cbbb9f',S);
      w.box(24.62,2.0,z,.36,4.0,.38,C.carved,S);
    }
    for(const zz of [-17.1,-6.1]) shelf(w,23.80,zz,2.1);
    for(const zz of [-17.3,-4.4]) standingLamp(w,22.6,zz,2.05);
    framedPicture(b,'loom',-8.31,2.38,-15.7,3.0,1.36,-1);
    loomFrame(w); lectern(w,-11,'loom');
    pendant(w,18.0,-11,5.7,1.36,.63);
  }

  // Kinetic instruments: furniture is architectural, geometry is animated separately.
  function probability(b) {
    const w=wing(b,1),lo=-3.0,hi=9.24;
    floorRoom(w,lo,hi,'#aa8c72','#80694e'); wingEnds(w,lo,hi,'#ba9b8a','#835c40');
    sideWindows(w,lo,hi,'#a38c73',C.brass,4); lid(w,lo,hi,'#dcc3a0');
    w.box(18.52,.021,3,5.5,.015,4.6,'#83534b',F);
    floorBorder(w,18.52,.038,3,5.31,4.4,'#b09a68',C.gold);
    w.cylinder(19,.14,3,.71,.57,.23,12,C.walnut,W);
    w.cylinder(19,.54,3,.31,.47,.64,12,C.oak,W);
    w.cylinder(19,.96,3,1.34,1.4,.18,32,C.oak,W);
    w.cylinder(19,1.058,3,1.34,1.34,.025,32,'#496353',F);
    // Green glass reading lamp, a tacked paper score and a narrow ribbon.
    w.cylinder(19.60,1.10,2.60,.135,.12,.08,12,C.brass,M);
    w.cylinder(19.60,1.30,2.60,.031,.024,.40,8,C.gold,M);
    w.beam([19.60,1.50,2.60],[19.48,1.60,2.60],.025,C.gold,M);
    w.sphere(19.45,1.62,2.60,.11,.095,.245,'#477b66',{material:'glass'});
    w.sphere(19.44,1.583,2.60,.085,.037,.21,'#ffe3aa',G);
    w.box(18.68,1.076,3.79,.43,.009,.30,C.paper,{material:'fabric',ry:-.22});
    w.box(18.68,1.084,3.79,.24,.007,.035,C.walnut,{material:'fabric',ry:-.22});
    // Deep walnut casework and gathered damask soften the tall windows.
    for(const wallZ of [lo+.13,hi-.13]){
      const offset=wallZ<0?1:-1;
      for(let i=0;i<6;i++){
        const x=9.7+i*2.77;
        w.box(x,2.83,wallZ,2.57,2.88,.09,'#936f51',W);
        w.box(x,2.83,wallZ+offset*.06,2.36,2.69,.075,'#b39475',W);
        w.box(x,2.83,wallZ+offset*.095,2.20,2.52,.042,'#a3866a',F);
      }
      w.box(16.55,4.38,wallZ,16.86,.09,.21,C.oak,W);
    }
    for(const sign of [-1,1]){
      const ez=3+sign*2.34;
      for(let k=0;k<6;k++){
        const top=ez+sign*k*.13, tie=ez+sign*(.62+k*.032), foot=ez+sign*(.50+k*.092);
        const drape=k%2?'#824d43':'#9a6152';
        w.quad([24.57,5.16,top],[24.52,5.16,top+sign*.155],[24.49,2.63,tie+sign*.063],[24.53,2.63,tie],drape,F);
        w.quad([24.54,2.63,tie],[24.47,2.63,tie+sign*.07],[24.43,1.32,foot+sign*.105],[24.47,1.32,foot],drape,F);
      }
      w.beam([24.44,2.62,ez+sign*.57],[24.43,2.65,ez+sign*.86],.034,C.gold,M);
    }
    w.beam([24.58,5.20,-1.0],[24.58,5.20,7],.043,C.brass,M);
    for(const zz of [-1.30,7.75]) shelf(w,23.93,zz,2.16);
    stool(w,21.0,3.95); standingLamp(w,22.87,5.1,2.23);
    framedPicture(b,'probability',8.31,2.30,6.88,2.75,1.25,1);
    lectern(w,3,'probability'); pendant(w,18.8,3,5.72,1.41,.70);
  }

  function armillary(w,x,z) {
    w.cylinder(x,.16,z,.45,.32,.30,12,C.walnut,W);
    w.cylinder(x,.75,z,.09,.11,1.05,10,C.brass,M);
    const c=[x,1.66,z];
    ring(w,c,.72,.72,(a,d)=>[0,a,d],.029,C.brass,28);
    ring(w,c,.64,.64,(a,d)=>[d*.82,a,d*.57],.028,C.gold,24);
    ring(w,c,.69,.69,(a,d)=>[a*.38,d*.75+a*.56,d*.66-a*.55],.028,C.gold,24);
    ring(w,c,.63,.63,(a,d)=>[a,d*.37,d*.92],.033,C.brass,24);
    w.sphere(x,1.66,z,.14,.14,.14,'#758a75',M);
    w.beam([x,1.04,z-.30],[x,2.29,z+.30],.029,C.patina,M);
  }
  function observatory(b) {
    const w=wing(b,1),lo=-18.92,hi=-3.09;
    floorRoom(w,lo,hi,'#afa99a','#6e7772');
    // The open river loggia has a raised instrument plinth at its edge.
    wingEnds(w,lo,hi,'#bbb7a1','#7b7d6d',true);
    w.box(16.53,.53,lo,16.96,1.06,.29,'#c2b9a3',S);
    w.box(16.53,1.11,lo,16.96,.12,.40,C.carved,S);
    for(const x of [8.17,12.28,16.51,20.75,24.81]) post(w,x,lo+.04,1.16,3.38,.18,C.carved);
    for(const x of [10.28,14.41,18.64,22.77]) {
      rodPath(w,arcPoints(1.99,4.65,1.5,(v,y)=>[x+v,y,lo+.04],12),.12,C.carved,S);
      w.beam([x,1.15,lo],[x,5.95,lo],.051,C.patina,M);
      w.beam([x-1.97,3.9,lo],[x+1.97,3.9,lo],.054,C.patina,M);
    }
    sideWindows(w,lo,hi,'#c9c0a8',C.patina,4);
    for(let i=0;i<3;i++){
      w.box(24.10+i*.24,.09+i*.085,-11,2.05-i*.47,.18+i*.17,9.15-i*.30,'#b3ad99',S);
    }
    for(const z of [-17.85,-10.92,-4.15]){
      const a=arcPoints(8.35,5.38,2.44,(p,y)=>[16.53+p,y,z],14);
      rodPath(w,a,.14,C.patina,M);
    }
    // A high, ribbed observatory vault; open bays at the loggia side.
    for(let k=0;k<12;k++){
      const angle=k*Math.PI/12, next=(k+1)*Math.PI/12;
      const a=[16.55+8.42*Math.cos(angle),5.49+2.44*Math.sin(angle)];
      const c=[16.55+8.42*Math.cos(next),5.49+2.44*Math.sin(next)];
      w.quad([a[0],a[1],lo],[c[0],c[1],lo],[c[0],c[1],hi],[a[0],a[1],hi],
             k%2?'#829393':'#839794',{material:'roof'});
    }
    armillary(w,23.5,-6.34); standingLamp(w,22.87,-16.5,2.4);
    framedPicture(b,'observatory',8.31,2.38,-15.79,3.00,1.36,1);
    lectern(w,-11,'observatory');
  }
  window.DanubeRooms={foyer,garden,loom,probability,observatory};
})();
