/* The museum's surroundings are built on the same metre grid as the walk.
   The approach, the view across the river and the salon window each reveal a
   different part of this invented district. All geometry is deterministic. */
window.DanubeQuayside = function buildQuayside(b) {
  'use strict';
  const TAU = 2*Math.PI;
  const mat = material => ({material});
  const bronze='#544d43', brass='#a78555', granite='#a59a85', limestone='#dbcbac';
  const slate='#626b6c', clay='#9a7460', pitch='#505b5c';
  const renders = {stone:mat('stone'),wood:mat('wood'),roof:mat('roof'),metal:mat('metal'),
    glass:mat('glass'),leaf:mat('grass'),fabric:mat('fabric'),glow:mat('glow'),plain:mat('plain'),
    paving:mat('paving'),paper:mat('paper'),plaster:mat('plaster'),window:mat('window')};
  const beam=(a,c,r,col,material='metal')=>b.beam(a,c,r,col,{material,segments:r<.1?4:6});
  const face=(a,c,d,e,col,type='stone')=>b.quad(a,c,d,e,col,renders[type]);
  const tri=(a,c,d,col,type='stone')=>b.tri(a,c,d,col,renders[type]);
  const block=(x,y,z,w,h,d,col,type='stone')=>b.box(x,y,z,w,h,d,col,renders[type]);
  function rng(seed) {
    let s=seed>>>0;
    return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
  }
  function tinted(hex,amount) {
    const n=parseInt(hex.slice(1),16);
    const value=i=>Math.max(0,Math.min(255,Math.round((n>>i&255)+amount)));
    return '#'+((value(16)<<16 | value(8)<<8 | value(0))+0x1000000).toString(16).slice(1);
  }

  // Local facade coordinates are frontage, elevation, and outward projection.
  // Roofs and deep oriels can therefore turn the corner onto another street.
  function frontage(x,z,angle) {
    const c=Math.cos(angle), s=Math.sin(angle);
    const pt=(u,y,v)=>[x+c*u+s*v, y, z-s*u+c*v];
    return {
      pt,
      band(u,y,v,w,h,d,col,type='stone') {
        const a=pt(u,y,v);
        b.box(...a,w,h,d,col,{material:type,ry:angle});
      },
      panel(u,y,v,w,h,col,type='stone') {
        face(pt(u-w/2,y-h/2,v),pt(u+w/2,y-h/2,v),pt(u+w/2,y+h/2,v),pt(u-w/2,y+h/2,v),col,type);
      },
      quad(coords,col,type) {face(...coords.map(p=>pt(...p)),col,type);},
      tri(coords,col,type) {tri(...coords.map(p=>pt(...p)),col,type);},
      line(start,end,r,col,type) {beam(pt(...start),pt(...end),r,col,type);}
    };
  }
  function slopeRoof(f,w,d,y,h,col,hip=true) {
    const ridge=hip?Math.max(w*.12,(w-d*.70)/2):w/2;
    const a=[-w/2,y,.23],c=[w/2,y,.23],e=[w/2,y,-d],g=[-w/2,y,-d];
    const topA=[-ridge,y+h,-d*.52],topB=[ridge,y+h,-d*.52];
    f.quad([a,c,topB,topA],col,'roof'); f.quad([e,g,topA,topB],tinted(col,-4),'roof');
    f.tri([g,a,topA],tinted(col,-8),'roof'); f.tri([c,e,topB],tinted(col,4),'roof');
    f.line(topA,topB,.078,tinted(col,13),'roof');
  }
  function mansard(f,w,d,y,h,col) {
    // A steeper lower skirt and a shallow upper pitch give the roof a broken section.
    const outer=[[-w/2,y,.21],[w/2,y,.21],[w/2,y,-d],[-w/2,y,-d]];
    const inner=[[-w/2+.68,y+h*.76,-.75],[w/2-.68,y+h*.76,-.75],
      [w/2-.68,y+h*.76,-d+.76],[-w/2+.68,y+h*.76,-d+.76]];
    for(let i=0;i<4;i++) f.quad([outer[i],outer[(i+1)%4],inner[(i+1)%4],inner[i]],col,'roof');
    const ridge=w*.23,topA=[-ridge,y+h,-d*.52],topB=[ridge,y+h,-d*.52];
    f.quad([inner[0],inner[1],topB,topA],tinted(col,10),'roof');f.quad([inner[2],inner[3],topA,topB],col,'roof');
    f.tri([inner[3],inner[0],topA],col,'roof');f.tri([inner[1],inner[2],topB],col,'roof');
    f.line(inner[0],inner[1],.064,tinted(col,15),'metal');
  }
  // A street wall has a continuous stone plinth, a work or retail floor,
  // family apartments and occupied roofs. Side returns are real elevations.
  function molding(f,u,y,v,w,profile,col,type='stone') {
    for(let i=1;i<profile.length;i++) {
      const [h0,p0]=profile[i-1],[h1,p1]=profile[i];
      f.quad([[u-w/2,y+h0,v+p0],[u+w/2,y+h0,v+p0],[u+w/2,y+h1,v+p1],[u-w/2,y+h1,v+p1]],col,type);
    }
    for(const d of [-1,1]) for(let i=2;i<profile.length;i++) {
      f.tri([profile[0],profile[i-1],profile[i]].map(([h,p])=>[u+d*w/2,y+h,v+p]),col,type);
    }
  }
  function offshoot(f,A,D) {
    const a=f.pt(A[0],0,A[1]),d=f.pt(D[0],0,D[1]);
    return frontage((a[0]+d[0])/2,(a[2]+d[2])/2,Math.atan2(a[2]-d[2],d[0]-a[0]));
  }
  function ribbonStroke(f,a,c,v,r,col,type='metal') {
    const dx=c[0]-a[0],dy=c[1]-a[1],k=r/(Math.hypot(dx,dy)||1);
    const point=(p,s)=>[p[0]+s*dy*k,p[1]-s*dx*k,v];
    f.quad([point(a,1),point(c,1),point(c,-1),point(a,-1)],col,type);
  }
  function linteledWindow(f,u,y,w,h,random,trim,detail='full',design=0) {
    const lit=random()<.235, dim=random()<.38, half=w/2, base=y-h/2, head=y+h/2;
    const frame=['#544d44','#56605a','#6b6154'][design%3];
    const pattern=Math.floor(random()*6);
    const tints=['#ae9c83','#91816c','#bda990','#aa9b8a','#c0a57c','#a5947e'];
    const pane=lit?tints[pattern]:(dim?'#585f62':'#88908a');
    const d=detail==='simple'?.13:.21;
    // Recessed timber sash with four actual returns out to the stone margin.
    f.panel(u,y,.028,w+.06,h+.06,frame,'wood');
    f.panel(u,y,.034,w-.09,h-.09,pane,lit?'window':'glass');
    for(const s of [-1,1]) {
      const a=u+s*half;
      f.quad([[a,base,.039],[a,head,.039],[a+s*.09,head+.10,d],[a+s*.09,base-.045,d]],s<0?trim:tinted(trim,-16),'plaster');
    }
    f.quad([[u-half,head,.039],[u+half,head,.039],[u+half+.09,head+.10,d],[u-half-.09,head+.10,d]],tinted(trim,-19),'plaster');
    f.quad([[u-half-.09,base-.03,d],[u+half+.09,base-.03,d],[u+half,base+.018,.039],[u-half,base+.018,.039]],tinted(trim,6),'stone');
    if(lit) {
      if(pattern===0||pattern===3) {
        const height=h*(pattern===0?.28:.52);
        f.panel(u,head-height*.5-.07,.045,w-.10,height,'#908d78','fabric');
        f.panel(u,head-height-.07,.053,w-.10,.036,'#847a68','wood');
      }else if(pattern===2||pattern===4){
        const a=u+(pattern===2?-.21:.17)*w;
        f.panel(a,y-.09,.048,w*.29,h*.44,'#867968','window');
        f.panel(a,y-.09,.052,w*.22,h*.32,'#a69980','paper');
      }else{
        f.panel(u,base+.19,.045,w-.10,.29,'#8d7d69','wood');
      }
    }
    if(detail!=='remote') {
      f.panel(u,y,.062,.047,h-.065,frame,'wood');
      f.panel(u,y+h*.15,.065,w-.065,.063,frame,'wood');
      if(lit||random()<.30) {
        const s=random()<.5?-1:1, edge=u+s*(half-.065),width=(.19+random()*.16)*w;
        f.quad([[edge,head-.071,.050],[edge-s*width,head-.071,.050],[edge-s*width*.68,base+.16,.050],[edge,base+.12,.050]],lit?'#b49e82':'#939589','fabric');
      }
      if(detail==='full') {
        molding(f,u,base-.077,.03,w+.32,[[-.07,.10],[-.03,.21],[.055,.27],[.09,.16]],trim);
        if(design===1 || design===4) {
          for(const s of [-1,1]) f.panel(u+s*(half+.115),y,d+.01,.12,h+.14,trim,'plaster');
          molding(f,u,head+.13,d,w+.45,[[-.05,0],[.04,.05],[.08,.15],[.13,.16],[.16,-.07]],trim);
        } else if(design===2) {
          f.quad([[u-half-.16,head+.09,d],[u+half+.16,head+.09,d],[u,head+.40,d],[u-.10,head+.40,d]],trim);
          ribbonStroke(f,[u-half-.20,head+.11],[u,head+.43],d+.02,.047,tinted(trim,9),'stone');
          ribbonStroke(f,[u,head+.43],[u+half+.20,head+.11],d+.02,.047,tinted(trim,9),'stone');
        }
      }
    }
  }
  function juliet(f,u,y,w,deep=false) {
    const v=deep?1.04:.46;
    f.band(u,y,.33,w+.22,.13,deep?1.52:.64,'#b2a18a');
    f.band(u,y+.78,v,w,.064,.062,'#746a56','metal');
    f.panel(u,y+.17,v,w,.039,'#756b5b','metal');
    for(let i=0;i<=6;i++) {
      const x=u+w*(i/6-.5);
      f.panel(x,y+.46,v,.028,.59,'#665e50','metal');
      if(i<6) {
        ribbonStroke(f,[x,y+.39],[x+w/12,y+.58],v+.006,.017,'#90846d');
        ribbonStroke(f,[x+w/12,y+.58],[x+w/6,y+.39],v+.006,.017,'#90846d');
      }
    }
    for(const s of [-1,1]){
      f.quad([[u+s*w/2,y+.76,.03],[u+s*w/2,y+.76,v],[u+s*w/2,y+.81,v],[u+s*w/2,y+.81,.03]],'#766f5e','metal');
      f.tri([[u+s*w*.32,y,-.04],[u+s*w*.32,y-.41,-.04],[u+s*w*.32,y,v*.75]],'#ad9f88');
    }
  }
  function marketOpening(f,u,y,w,height,seed,form,trim,near,depth=8) {
    const half=w/2,h=y+height,rand=rng(seed*2039), trimwood=['#675342','#4b6159','#796147','#545d61'][seed%4];
    const local=(dx,hh,v)=>f.pt(u+dx,y+hh,v);
    const panel=(dx,hh,v,ww,ht,col,type)=>f.panel(u+dx,y+hh,v,ww,ht,col,type);
    const box=(dx,hh,v,ww,ht,dd,col,type)=>f.band(u+dx,y+hh,v,ww,ht,dd,col,type);
    const turned=(dx,hh,v,r0,r1,hhgt,col,type,n=8)=>b.cylinder(...local(dx,hh,v),r0,r1,hhgt,n,col,renders[type]);
    const line=(A,D,r,col,type)=>f.line([u+A[0],y+A[1],A[2]],[u+D[0],y+D[1],D[2]],r,col,type);
    const surf=(coords,col,type)=>f.quad(coords.map(([dx,hh,v])=>[u+dx,y+hh,v]),col,type);
    const passage=form==='passage', back=passage?-depth-.16:-1.42;
    // Rooms are set into real cuts through the street wall. Timber floors,
    // rear walls, jute curtains and window-stage objects sit at separate depths.
    for(const d of [-1,1]) surf([[d*half,.01,.18],[d*half,.01,back],[d*half,height,back],[d*half,height,.18]],
      d===1?'#a8977f':'#8b8170','plaster');
    surf([[-half,.027,.15],[half,.027,.15],[half,.027,back],[-half,.027,back]],'#928069','wood');
    surf([[-half,height,back],[half,height,back],[half,height,.15],[-half,height,.15]],'#aaa087','plaster');
    if(passage){
      for(const v of [-.25,-2.57,-4.91,-7.18]) {
        if(v<back)break;
        for(const s of [-1,1]) {
          box(s*(half-.039),height*.48,v,.076,height*.94,.19,'#9d8b75');
          panel(s*(half-.079),height*.84,v+.1,.15,.11,trim,'stone');
        }
        box(0,height-.06,v,w,.13,.21,'#95836b');
      }
      // A real gate ends above the paving; distant courtyard facades are
      // visible between the wooden leaves and through the arched passage.
      for(const d of [-1,1]) {
        box(d*(half-.16),height*.40,back+.36,.32,height*.79,.14,'#746451','wood');
        for(let j=0;j<3;j++) line([d*(half-.29+j*.095),height*.73,back+.375],[d*(half-.29+j*.095),height*.95,back+.375],.017,bronze,'metal');
      }
      return;
    }
    if(form==='door') {
      const v=-.49;
      box(0,height*.50,v,w-.205,height-.10,.16,'#79644e','wood');
      for(const s of [-1,1]) {
        const xx=s*w*.209;
        panel(xx,.53,v+.088,w*.33,.71,'#625341','wood');
        panel(xx,1.65,v+.088,w*.30,1.19,'#7e8a83','glass');
        panel(xx,2.06,v+.10,w*.30,.04,trimwood,'wood');
        box(s*.13,1.07,v+.141,.033,.19,.063,'#b19770','metal');
      }
      panel(0,height-.18,-.45,w*.83,.24,'#a28e6e','window');
    } else {
      const wall={books:'#91836e',cafe:'#8d826b',atelier:'#839087',ceramics:'#9c8370',blind:'#66695f'}[form];
      // The reflected practical falls off toward the edges of the plaster.
      // Values at adjoining vertices agree. The software version also has
      // the representative colour of each face for its lower-detail mode.
      const wallShade=(p,t)=>{
        const cx=seed%2===1?.25:.73, cy=form==='atelier'?.64:.44;
        const glow=Math.exp(-(((p-cx)*2.15)**2+((t-cy)*1.78)**2));
        const bounce=Math.exp(-(((p-.50)*1.42)**2+((t-.40)*1.25)**2));
        const v=form==='blind'?0:(form==='atelier'?23:32);
        return tinted(wall,-40+glow*v+bounce*14);
      };
      const nx=near?4:2,ny=near?4:3;
      for(let i=0;i<nx;i++)for(let j=0;j<ny;j++) {
        const l=i/nx,r=(i+1)/nx,low=j/ny,up=(j+1)/ny;
        const uv=[[l,low],[r,low],[r,up],[l,up]];
        b.quad(...uv.map(([p,t])=>local((p-.5)*w,t*height,back+.018)),wallShade((l+r)/2,(low+up)/2),
          {material:form==='blind'?'plaster':'window',cornerColors:uv.map(([p,t])=>wallShade(p,t))});
      }
      panel(0,.39,back+.027,w,.78,tinted(wall,-23),'wood');
      // Plaster and joinery interrupt the old uniform pane of amber even
      // in unstaffed shops. Doorways and blinds differ among neighbours.
      if(form==='books'||form==='atelier') {
        const rearDoor=(seed%2?-1:1)*w*.34;
        panel(rearDoor,1.0,back+.044,w*.192,1.96,'#635f52','wood');
        panel(rearDoor,1.23,back+.052,w*.14,.67,'#847e69','glass');
      } else if(form==='cafe') {
        const xw=w*.22;
        box(xw,1.77,back+.061,w*.42,.68,.074,'#8b7554','wood');
        panel(xw,1.77,back+.107,w*.36,.56,'#a29b7f','glass');
      }
      if(form==='books'){
        const sw=w*.56,sx=-w*.12,spine=['#955b47','#9d8663','#637669','#a0835a','#756357'];
        for(let j=0;j<(near?3:2);j++){
          const lev=.71+j*.58;
          box(sx,lev,back+.24,sw,.095,.38,'#8a6d50','wood');
          let pos=-sw*.43;
          for(let k=0;k<(near?7:5);k++){
            const ww=.065+.07*rand(), bh=.20+.22*rand();
            box(sx+pos+ww*.5,lev+.05+bh*.5,back+.25,ww,bh,.22,spine[(k+j+seed)%5],'wood');
            pos+=ww+.033;
          }
        }
        if(near){
          box(w*.13,.65,-.41,w*.47,.12,.43,'#836b4f','wood');
          for(const sign of [-1,1]) box(w*.13+sign*w*.18,.35,-.42,.059,.62,.22,'#6f5843','wood');
          for(const d of [-1,1]) surf([[.13*w,.74,-.22],[.13*w,.74,-.57],[.13*w+d*.21,.81,-.57],[.13*w+d*.21,.81,-.22]],'#d4c5a3','paper');
        }
      }else if(form==='cafe'){
        const xx=w*.19, zz=-.61;
        turned(xx,.786,zz,.37,.39,.067,'#ba9973','wood',10);turned(xx,.411,zz,.043,.033,.73,'#746449','metal');
        turned(xx,.071,zz,.20,.12,.06,'#7d7156','metal');
        for(const s of [-1,1]){
          const cx=xx+s*.38,dz=zz-(s>0?.23:.16);
          turned(cx,.456,dz,.175,.18,.06,'#997953','wood');
          if(near){
            for(const d of [-1,1])line([cx+d*.10,.06,dz+.06],[cx+d*.075,.46,dz+.06],.018,'#7d674e','wood');
            const curve=[];
            for(let j=0;j<7;j++){const a=Math.PI*j/6;curve.push([cx+.153*Math.cos(a),.48+.372*Math.sin(a),dz-.14]);}
            for(let j=1;j<curve.length;j++)line(curve[j-1],curve[j],.019,'#946f52','wood');
          }
        }
        const xx2=-(w*.25), zz2=back+.27;
        box(xx2,1.47,zz2,.044,.62,.083,'#9f8561','metal');
        turned(xx2,1.82,zz2,.22,.107,.19,'#cab38e','window');
        if(near) {turned(xx,.857,zz,.054,.070,.091,'#d5c8b2','paper'); turned(xx-.098,.833,zz+.07,.068,.075,.021,'#cab68e','paper');}
      }else if(form==='atelier'){
        // A canvas on a three-legged easel stands away from the rear frame.
        const ex=-.16*w;
        for(const s of [-1,1])line([ex+s*.31,.046,-.56],[ex+s*.09,2.07,-.69],.030,'#9a7954','wood');
        line([ex,.03,-1.15],[ex,1.84,-.68],.032,'#8f7455','wood');
        box(ex,1.42,-.61,.62,.80,.072,'#9d8059','wood');
        panel(ex,1.42,-.568,.543,.72,'#c2af8e','paper');
        surf([[ex-.18,1.27,-.565],[ex-.04,1.56,-.565],[ex+.05,1.49,-.565],[ex+.17,1.28,-.565]],'#8e9582','fabric');
        const qx=.20*w;box(qx,1.75,back+.075,.50,.64,.07,'#8e7356','wood');
        panel(qx,1.75,back+.119,.411,.55,'#a1ae98','paper');
        box(qx,.85,-.96,.45,.082,.38,'#987b58','wood');
      }else if(form==='ceramics'){
        box(0,.43,-.57,w*.76,.73,.43,'#9c8165','wood');
        for(const [j,dx] of [-.25,0,.23].entries()){
          const xx=w*dx, r=[.143,.116,.186][(j+seed)%3],up=[.36,.47,.23][j];
          const clay=['#ae7959','#919782','#ac916e'][(j+seed)%3];
          turned(xx,.86,-.51,r*.49,r*.91,.115,clay,'plaster');
          turned(xx,.917+up*.39,-.51,r*.91,r*.47,up*.78,clay,'plaster');
          turned(xx,.921+up*.82,-.51,r*.47,r*.56,up*.12,clay,'plaster');
        }
      }else{
        const drop=height*(.28+.40*rand());
        panel(0,height-drop*.5-.08,-.16,w-.15,drop,'#8d8e78','fabric');
        for(let j=1;j<Math.floor(drop/.19);j++) panel(0,height-.08-.19*j,-.135,w-.15,.021,'#727c6b','wood');
        box(0,.74,back+.41,w*.65,.09,.37,'#806c51','wood');
      }
      if(seed%4===1 && near){
        const a=height+.02,z=.78;
        surf([[-half-.07,a-.31,z],[half+.07,a-.31,z],[half+.07,a,.10],[-half-.07,a,.10]],seed%3?'#697d6c':'#9e8070','fabric');
        panel(0,a-.345,z,w+.14,.089,seed%3?'#607364':'#977769','fabric');
        for(const ss of [-1,1]) line([ss*half,height-.48,.09],[ss*half,a-.31,z],.018,'#7a735e','metal');
      }
    }
    // Thin joinery leaves a generous real sightline across the room depth.
    for(const s of [-1,1]) box(s*half,height/2,.085,.081,height,.16,trimwood,'wood');
    if(form!=='door' && (form==='books'||form==='blind'||seed%3===1))box(w*(seed%2?.183:-.228),height/2,.079,.047,height,.084,trimwood,'wood');
    panel(0,height-.29,.091,w,.067,trimwood,'wood');box(0,height,.074,w+.14,.13,.21,trimwood,'wood');
    panel(0,height-.14,-.028,w*.94,.190,form==='blind'?'#7c847d':'#a59880','glass');
  }
  function arcade(f,u,y,w,top,trim,v,segments=10) {
    const r=w*.5, spring=top-.82, rise=.72;
    for(let i=0;i<segments;i++){
      const a=Math.PI-i*Math.PI/segments,d=a-Math.PI/segments;
      const P=(angle,rad,zz)=>[u+Math.cos(angle)*(r+rad),spring+Math.sin(angle)*(rise+rad),zz];
      const I=P(a,0,v),J=P(d,0,v),O=P(a,.22,v+.045),Q=P(d,.22,v+.045);
      f.quad([I,J,Q,O],i%3===0?tinted(trim,4):trim);
      f.quad([I,P(a,0,.06),P(d,0,.06),J],tinted(trim,-24),'plaster');
      f.quad([O,Q,[Q[0],top+.3,v],[O[0],top+.3,v]],tinted(trim,-7),'plaster');
    }
    for(const s of [-1,1]) {
      f.band(u+s*(r+.13),(spring+y)/2,v*.5,.25,spring-y,v,trim);
      f.band(u+s*(r+.13),spring,v*.51,.36,.118,v+.11,tinted(trim,8));
      f.band(u+s*(r+.13),y+.20,v*.49,.32,.4,v+.035,tinted(trim,-11));
    }
  }
  function dormer(f,u,y,w,col,curved=false) {
    const h=curved?1.22:.91;
    f.band(u,y+h/2,-.56,w,h,1.19,col,'plaster');
    f.panel(u,y+h*.47,.045,w*.64,h*.72,'#76796f','glass');
    f.panel(u,y+h*.47,.061,.057,h*.72,'#5a615a','wood');
    if(curved) {
      const E=[];
      for(let i=0;i<=6;i++) E.push([u-w*.60+i*w*.20,y+h+.36*Math.sin(i*Math.PI/6),.03]);
      for(let i=1;i<E.length;i++){
        const a=E[i-1],d=E[i];
        f.quad([a,d,[d[0],d[1],-1.31],[a[0],a[1],-1.31]],'#84948a','roof');
        f.quad([a,d,[d[0],y+h,.03],[a[0],y+h,.03]],col,'plaster');
      }
    } else {
      const l=[u-w*.63,y+h,.12],r=[u+w*.63,y+h,.12],q=[u,y+h+.62,.12];
      f.tri([l,r,q],col,'plaster');
      for(const A of [l,r]) f.quad([A,q,[q[0],q[1],-1.39],[A[0],A[1],-1.39]],'#667778','roof');
    }
  }
  function deepBay(f,u,y,top,w,trim,random,stories) {
    // A real polygonal oriel; its two oblique windows reflect different sky.
    const h=w/2,plan=[[u-h,.0],[u-.62*h,.84],[u+.62*h,.84],[u+h,0]];
    for(let j=0;j<3;j++) {
      const A=plan[j],D=plan[j+1],sf=offshoot(f,A,D),wid=Math.hypot(A[0]-D[0],A[1]-D[1]);
      sf.panel(0,(y+top)/2,0,wid,top-y,tinted(trim,-11),'plaster');
      for(let k=0;k<stories;k++){
        const lev=y+(top-y)*(k+.5)/stories;
        linteledWindow(sf,0,lev,wid*.70,1.61,random,trim,'simple');
        if(k>0) sf.panel(0,y+k*(top-y)/stories, .025,wid,.160,trim);
      }
      molding(sf,0,y,.01,wid+.05,[[-.26,-.10],[-.12,.04],[-.04,.11],[.04,.11]],trim);
      molding(sf,0,top,.01,wid+.10,[[-.10,.02],[.08,.12],[.14,.14],[.22,-.015]],trim);
      f.tri([[A[0],y,A[1]],[D[0],y,D[1]],[u,y-.82,-.02]],tinted(trim,-11),'plaster');
      f.tri([[A[0],top+.21,A[1]],[D[0],top+.21,D[1]],[u,top+.98,-.34]],'#72827b','roof');
    }
  }
  const roofTones=['#667476','#b0765a','#768b7b','#885f51','#897261','#776c68'];
  function chimney(f,u,y,v,wide,seed) {
    f.band(u,y+.67,v,wide,1.48,.60,'#a1816a','plaster');
    f.band(u,y+1.31,v,wide+.15,.14,.75,'#b49b81');
    for(const d of [-1,1]) {
      const P=f.pt(u+d*wide*.255,y+1.57,v);
      b.cylinder(...P,.112,.099,.38,6,seed%2?'#ac7f61':'#9c775f',renders.stone);
    }
  }
  function sideWall(f,w,depth,y,top,rich,left,random,style) {
    const s=left?-1:1, A=[s*w/2,left?-depth:0],D=[s*w/2,left?0:-depth];
    const g=offshoot(f,A,D), h=top-y;
    g.panel(0,y+h*.49,.01,depth*.99,h*.98,tinted(style,-10),'plaster');
    for(let j=0;j<3;j++) {
      const level=y+2.52+j*Math.max(2.54,(h-3.27)/3);
      g.panel(0,level-.67,.044,depth,.104,tinted(style,-14));
      for(const u of [-depth*.24,depth*.24]) linteledWindow(g,u,level+.37,.78,1.28,random,tinted(style,4),rich?'simple':'remote');
    }
    if(rich) {
      const e=depth*.41;
      g.band(e,y+h*.48,.081,.092,h*.92,.128,'#847e6c','metal');
      for(const lev of [1.36,3.80,6.38,9.09]) g.panel(e,lev+y,.153,.15,.10,'#9e8c72','metal');
    }
  }
  function streetCorner(f,u,v,r,level,top,style,seed) {
    const random=rng(seed+159),origin=f.pt(u,0,v), [x,,z]=origin,trim=tinted(style,24);
    const skirt=top+.34,apron=3.30,sides=8, width=2*r*Math.sin(Math.PI/sides), wallRadius=r*Math.cos(Math.PI/sides);
    const drum=(lo,hi,r0,r1,col,type)=>b.cylinder(x,(lo+hi)/2,z,r0,r1,hi-lo,sides,col,renders[type]);
    drum(.10,apron,r*.82,r*.82,tinted(style,-15),'plaster');
    drum(apron-.14,apron+.18,r*.83,r*1.01,trim,'stone');
    drum(apron+.18,skirt,r,r,style,'plaster');
    for(let j=0;j<sides;j++){
      const a=(j+.5)*TAU/sides, sf=frontage(x+Math.sin(a)*wallRadius,z+Math.cos(a)*wallRadius,a);
      for(let k=0;k<level;k++){
        const h=(skirt-apron-.25)/level,y=apron+.18+h*(k+.5);
        linteledWindow(sf,0,y,width*.60,Math.min(1.75,h*.60),random,trim,'simple',1);
        if(k>0) molding(sf,0,y-h*.5,0,width,[[-.08,.0],[-.04,.085],[.06,.105],[.095,.01]],tinted(style,11));
      }
      sf.band(width*.46,(apron+skirt)/2,.05,.12,skirt-apron,.13,trim,'plaster');
    }
    drum(skirt-.14,skirt+.12,r*1.025,r*1.09,trim,'stone');
    const roof=[[skirt+.12,r*1.12],[skirt+.33,r*1.13],[skirt+.48,r*1.03],
      [skirt+1.19,r*.92],[skirt+2.01,r*.71],[skirt+2.88,r*.44],
      [skirt+3.40,r*.21],[skirt+3.58,r*.16]];
    for(let k=1;k<roof.length;k++){
      const [a,wa]=roof[k-1],[d,wd]=roof[k];
      drum(a,d,wa,wd,k<3?'#839285':seed%2?'#667977':'#747779','roof');
      for(let j=0;j<sides;j++){
        const th=j*TAU/sides;
        beam([x+Math.sin(th)*wa,a,z+Math.cos(th)*wa],[x+Math.sin(th)*wd,d,z+Math.cos(th)*wd],.032,'#9c9b81');
      }
    }
    drum(skirt+3.58,skirt+3.86,.18,.133,'#a59671','metal');
    beam([x,skirt+3.81,z],[x,skirt+4.45,z],.030,'#93886a');
  }
  function cityHouse(x,z,angle,seed,w,h,style,kind,opts={}) {
    const random=rng(seed), f=frontage(x,z,angle), far=opts.far||false;
    const y=opts.base===undefined?(x < -90?.86:.045):opts.base, top=y+h;
    const depth=opts.depth||((far?7:8.8)+random()*2.9), cols=opts.bays||Math.max(3,Math.min(8,Math.round(w/(far?2.96:3.13))));
    const foyer=kind==='exchange'?3.85:kind==='workshop'?2.95:3.13;
    const floorN=opts.floors||Math.max(2,Math.round((h-foyer)/2.93)), level=(h-foyer-.57)/floorN;
    const roof=roofTones[seed%roofTones.length],trim=tinted(style,21), baseStone=tinted(style,-25);
    const tunnel=kind==='exchange'||kind==='gable'&&seed%2===0;
    f.band(0,y+foyer+(h-foyer)*.5,-depth*.5-.030,w,h-foyer+.05,depth,style,'plaster');
    const groundY=(y+foyer-.71)*.5, groundH=y+foyer+.71;
    if(!tunnel) f.band(0,groundY,-(depth+1.49)*.5,w,groundH,depth-1.49,style,'plaster');
    else {
      const bay=w/cols, center=(Math.floor(cols/2)+.5)*bay-w/2, clear=bay*.59;
      for(const [lo,hi] of [[-w/2,center-clear*.50],[center+clear*.50,w/2]])
        f.band((lo+hi)/2,groundY,-(depth+1.49)*.50,hi-lo,groundH,depth-1.49,style,'plaster');
    }
    f.band(0,y+.24,.13,w+.08,.49,.32,baseStone);
    f.band(0,y-.065,.57,w+.18,.23,1.28,'#a59c89','stone');
    f.band(0,top-.27,.04,w+.10,.16,.25,tinted(style,-17));
    molding(f,0,top,.00,w+.34,[[-.21,0],[-.14,.15],[-.09,.19],[-.035,.12],[.036,.37],[.16,.48],[.22,-.1]],trim);
    for(let k=0;k<cols;k++) {
      const a=-w/2+(k+.5)*w/cols, slot=w/cols;
      const central=k===Math.floor(cols/2), projecting=kind==='oriel' && (central||cols>=6&&k===1);
      const solid=kind==='warehouse' && k%3===0;
      const prop=central?slot*.59:kind==='exchange'?slot*.76:slot*.72;
      const occupations=['books','cafe','atelier','blind','ceramics'];
      const shop=central?(tunnel?'passage':'door'):occupations[(Math.floor(k/2)+k+seed)%occupations.length];
      const pier=(slot-prop)/2;
      for(const s of [-1,1]) f.band(a+s*(slot-pier)*.50,groundY,-.71,pier,groundH,1.48,
        kind==='exchange'?tinted(style,-6):baseStone,kind==='exchange'?'stone':'plaster');
      if(!solid) marketOpening(f,a,y,prop,foyer-.43,seed+k*2,shop,trim,!far,depth);
      else f.band(a,groundY,-.69,prop,groundH,1.42,baseStone,'plaster');
      if(kind==='exchange'||kind==='oriel'&&central) arcade(f,a,y,slot*.78,foyer-.14+y,trim,kind==='exchange'?1.09:.53,far?6:10);
      else {
        for(const s of [-1,1]) f.band(a+s*slot*.47,y+foyer*.5,.095,.14,foyer-.18,.20,baseStone);
        if(solid) linteledWindow(f,a,y+1.72,.87,1.72,random,trim,'simple');
      }
      if(projecting) { deepBay(f,a,y+foyer+.08,top-.23,slot*1.025,trim,random,floorN);continue; }
      for(let j=0;j<floorN;j++) {
        const yy=y+foyer+(j+.50)*level, py=level*(j===0?.59:.54);
        const paired=kind==='atelier' && (central||k%3===0);
        if(paired) for(const s of [-1,1]) linteledWindow(f,a+s*slot*.16,yy,slot*.237,py,random,trim,far?'simple':'full',1);
        else linteledWindow(f,a,yy,slot*(j===0?.455:.397),py,random,trim,far?'simple':'full',j===0?(kind==='gable'?2:1):(kind==='exchange'?1:0));
        if(j===0&&((kind==='mansard'&&k%3===1)||(kind==='oriel'&&k===cols-1))) juliet(f,a,yy-py*.56,slot*.70,!far);
      }
      if(kind==='exchange') {
        f.band(a-slot*.46,y+foyer+(h-foyer)*.50,.12,.24,h-foyer,.36,trim,'plaster');
        f.band(a-slot*.46,top-.33,.18,.43,.20,.43,trim);
      }
      if((kind==='mansard'||kind==='exchange')&&k%2===0) dormer(f,a,top+.39,Math.min(1.72,slot*.62),style,kind==='exchange');
    }
    molding(f,0,y+foyer+.05,0,w+.10,[[-.16,.02],[-.095,.14],[-.04,.25],[.068,.32],[.11,.02]],trim);
    if(kind==='mansard'||kind==='oriel'||kind==='exchange') mansard(f,w+.30,depth,top+.16,3.21,roof);
    else slopeRoof(f,w+.48,depth+.14,top+.15,kind==='atelier'?3.56:2.57,roof,kind!=='gable');
    if(kind==='exchange'||kind==='gable') {
      const width=kind==='exchange'?w*.51:w*.38, rise=kind==='exchange'?2.01:2.58,eave=top+.25;
      f.tri([[-width/2,eave,.29],[width/2,eave,.29],[0,eave+rise,.29]],tinted(style,7),'plaster');
      for(const d of [-1,1]) {
        const A=[d*(width*.5+.10),eave,.39],B=[0,eave+rise+.12,.39];
        f.quad([A,B,[B[0],B[1],-1.59],[A[0],A[1],-1.59]],roof,'roof');
        ribbonStroke(f,[A[0],A[1]],[B[0],B[1]],.413,.112,trim,'stone');
      }
      const r=kind==='exchange'?.548:.38,cy=eave+.72;
      for(let j=0;j<18;j++){
        const a=j*TAU/18,d=(j+1)*TAU/18;
        const at=(a,r,z)=>[r*Math.sin(a),cy+r*Math.cos(a),z];
        f.tri([[0,cy,.328],at(a,r,.328),at(d,r,.328)],'#97947c','plain');
        f.quad([at(a,r,.36),at(d,r,.36),at(d,r+.082,.36),at(a,r+.082,.36)],trim);
        if(kind==='exchange'&&j%3===0) ribbonStroke(f,[Math.sin(a)*r*.78,cy+Math.cos(a)*r*.78],[Math.sin(a)*r*.98,cy+Math.cos(a)*r*.98],.350,.016,bronze);
      }
      if(kind==='exchange') {ribbonStroke(f,[0,cy],[-.164,cy+.25],.354,.024,bronze);ribbonStroke(f,[0,cy],[.321,cy+.063],.358,.021,bronze);}
    }
    if(kind==='atelier') {
      const ww=w*.51, yb=top+.53;
      f.quad([[-ww/2,yb,-.31],[ww/2,yb,-.31],[ww/2,yb+1.67,-.83],[-ww/2,yb+1.67,-.83]],'#78908c','glass');
      for(let i=0;i<=6;i++) f.line([-ww/2+ww*i/6,yb,-.28],[-ww/2+ww*i/6,yb+1.69,-.81],.033,'#626d67');
    }
    for(const [u,v] of [[-.32*w,-.41*depth],[.29*w,-.55*depth]]) chimney(f,u,top+2.15,v,.65+.30*random(),seed);
    if(opts.corner) streetCorner(f,opts.corner*(w*.5-1.53),-.81,1.97+Math.min(w*.016,.38),floorN,top+1.03,style,seed);
    if(opts.left) sideWall(f,w,depth,y,top,!far,true,random,style);
    if(opts.right) sideWall(f,w,depth,y,top,!far,false,random,style);
  }
  // Secondary courtyard ranges and hillside streets contribute roof depth
  // through the lanes. Their distant dormers use a deliberately simple mesh.
  function upperStreet(x,z,angle,w,h,d,seed,style,base=.42) {
    const f=frontage(x,z,angle), r=rng(seed),top=base+h,roof=roofTones[seed%6];
    f.band(0,(top-.56)/2,-d/2,w,top+.56,d,style,'plaster');
    f.band(0,top,.02,w+.24,.21,.43,tinted(style,16));
    if(seed%3===0) mansard(f,w+.20,d,top+.12,2.69,roof);
    else slopeRoof(f,w+.22,d,top+.12,2.05+1.1*r(),roof,seed%4!==0);
    const cols=Math.max(3,Math.floor(w/2.95));
    for(let i=0;i<cols;i++) {
      const u=w*((i+.5)/cols-.5);
      for(let j=0;j<3;j++) {
        const y=top-1.60-j*2.65;
        if(y<base+.40)continue;
        const lit=r()<.16;
        f.panel(u,y,.036,.92,1.31,lit?'#b5a181':'#697778',lit?'window':'glass');
        if(j===0) f.panel(u,y-.73,.052,1.12,.10,tinted(style,8));
      }
    }
    chimney(f,-w*.29,top+1.91,-d*.45,.61,seed);
  }
  function cupola(x,z,h) {
    // The silhouette has a broad drum, an ogee roof, a ventilated lantern and a finial.
    const y=1.0;
    for(const [level,base,top,height,col] of [[h,3.04,3.04,.46,limestone],
      [h+1.38,2.68,2.62,2.31,'#bbb09c'],[h+2.67,2.80,2.89,.28,limestone],
      [h+3.11,2.87,2.39,.61,'#64847f'],[h+3.68,2.39,2.20,.53,'#71938c'],
      [h+4.35,2.20,1.55,.82,'#76928b'],[h+5.11,1.55,.57,.70,'#77958b'],
      [h+5.51,.63,.67,.17,'#ae9c7e'],[h+5.97,.43,.43,.82,'#959383'],
      [h+6.54,.59,.31,.29,'#627e77'],[h+6.77,.31,.07,.27,'#849388']]) {
      b.cylinder(x,y+level,z,base,top,height,12,col,renders[col===limestone?'stone':'roof']);
    }
    for(let i=0;i<10;i++){
      const t=TAU*i/10,r=2.66;
      b.box(x+r*Math.sin(t),y+h+1.40,z+r*Math.cos(t),.70,1.27,.12,'#70817b',{material:'glass',ry:t});
    }
    beam([x,y+h+6.87,z],[x,y+h+7.58,z],.05,brass);
  }

  // Each crown is a hierarchy of tapered wood, shoots and individual leaves.
  // The three trees grow with different branch angles and leaf proportions.
  // No opaque volume fills the gaps between boughs.
  const species = {
    linden:{spread:1.06,lift:.88,leaf:.165,breadth:.38,drop:.28,
      colors:['#71794f','#7e8960','#929b67','#65734f','#858950'],wood:'#746a57'},
    hornbeam:{spread:.77,lift:1.23,leaf:.157,breadth:.33,drop:.18,
      colors:['#60714f','#7a885c','#909b65','#6a795c','#939874'],wood:'#7d786a'},
    willow:{spread:1.16,lift:.78,leaf:.214,breadth:.18,drop:.57,
      colors:['#73866a','#819878','#a0aa7a','#708564','#95a180'],wood:'#7c7059'}
  };
  const mixPoint=(a,c,t)=>a.map((v,i)=>v+(c[i]-v)*t);
  const extend=(p,angle,span,rise)=>[p[0]+Math.cos(angle)*span,p[1]+rise,p[2]+Math.sin(angle)*span];
  const norm=v=>{const length=Math.hypot(...v)||1;return v.map(n=>n/length);};
  const subtract=(a,c)=>a.map((v,i)=>v-c[i]);
  const cross=(a,c)=>[a[1]*c[2]-a[2]*c[1],a[2]*c[0]-a[0]*c[2],a[0]*c[1]-a[1]*c[0]];
  const barkMaterial=mat('bark'), leafMaterial=mat('foliage');
  function tapered(stations,radii,col,sides) {
    // One continuous skin with changing diameters avoids knuckles at the forks.
    const axis=norm(subtract(stations[stations.length-1],stations[0]));
    const across=norm(cross(axis,Math.abs(axis[1])>.86?[1,0,0]:[0,1,0]));
    if(b.software&&radii[0]<.026) {
      // Two intersecting tapered strips preserve fine twig width at ground
      // level without pushing six almost coincident faces through the CPU.
      for(const dir of [across,cross(axis,across)]){
        const edge=(j,sign)=>stations[j].map((v,k)=>v+sign*dir[k]*radii[j]);
        for(let j=1;j<stations.length;j++) b.quad(edge(j-1,-1),edge(j-1,1),edge(j,1),edge(j,-1),col,barkMaterial);
      }
      return;
    }
    let previous;
    for(let j=0;j<stations.length;j++) {
      const p=stations[j],dir=norm(subtract(stations[Math.min(j+1,stations.length-1)],stations[Math.max(0,j-1)]));
      const up=norm(cross(dir,across)),right=cross(up,dir);
      const ring=Array.from({length:sides},(_,i)=>{
        const angle=i*TAU/sides;
        const a=radii[j]*Math.cos(angle),c=radii[j]*Math.sin(angle);
        return p.map((n,k)=>n+right[k]*a+up[k]*c);
      });
      if(previous) for(let i=0;i<sides;i++){
        const k=(i+1)%sides;
        b.quad(previous[i],previous[k],ring[k],ring[i],col,barkMaterial);
      }
      previous=ring;
    }
  }
  function lamina(origin,angle,length,width,fall,roll,col,fold,rounded=false) {
    // A tilted midrib and unequal shoulders catch light on separate planes.
    const c=Math.cos(angle),s=Math.sin(angle);
    const at=(f,w,y)=>[origin[0]+length*c*f-s*w,origin[1]+fall*f+y+roll*w,origin[2]+length*s*f+c*w];
    const end=at(1,-width*.095,-length*.16),a=at(.37,width,-length*.045),d=at(.45,-width*.94,-length*.063);
    if(fold&&b.software) {fold=false;rounded=true;}
    if(!fold&&!rounded) {b.quad(origin,a,end,d,col,leafMaterial);return;}
    const left=at(.095,width*.68,-length*.034),right=at(.14,-width*.69,-length*.035);
    if(!fold) {
      b.tri(origin,left,right,col,leafMaterial);
      b.quad(left,a,d,right,col,leafMaterial);
      b.tri(a,end,d,col,leafMaterial);
      return;
    }
    const mid=at(.46,0,length*.025),lance=at(.69,width*.60,-length*.075),
      edge=at(.72,-width*.49,-length*.089),shade=tinted(col,-3);
    b.quad(origin,left,a,mid,col,leafMaterial);
    b.quad(mid,a,lance,end,col,leafMaterial);
    b.quad(origin,mid,d,right,shade,leafMaterial);
    b.quad(mid,end,edge,d,shade,leafMaterial);
  }
  function spray(origin,angle,length,rise,droop,profile,rand,sunlit,rich,distant,nearby=false) {
    const drift=(rand()-.5)*.57, tip=extend(origin,angle+drift,length,rise-droop);
    const mid=extend(origin,angle,length*.51,rise*.55);
    // Very fine branchlets retain their taper in the software rasterizer.
    const edge=[origin[0]-Math.sin(angle)*.009,origin[1],origin[2]+Math.cos(angle)*.009];
    if(!distant) {
      b.tri(edge,origin,mid,'#77764c',barkMaterial);
      const notch=[mid[0],mid[1]-.008,mid[2]+.003];
      b.tri(mid,notch,tip,'#778053',barkMaterial);
    }
    const n=rich?7:5;
    const tint=profile.colors[Math.floor(rand()*profile.colors.length)];
    for(let j=0;j<n;j++) {
      const t=.11+.84*(j+rand()*.33)/n;
      const p=t<.50?mixPoint(origin,mid,2*t):mixPoint(mid,tip,2*t-1);
      const bank=j%2===0?-1:1,dir=angle+drift*t+bank*(.69+rand()*.64);
      const extent=profile.leaf*(distant?1.75:rich?1.03:1.23)*(.72+.71*rand())*(1-.17*t);
      const roll=(rand()-.54)*2.75;
      const inclination=extent*(.30-rand()*.77-profile.drop*t);
      const color=tinted(tint,sunlit+(rand()-.47)*11);
      const fold=rich&&(j===2||nearby&&j===5);
      lamina(p,dir,extent,extent*profile.breadth*(.75+.37*rand()),inclination,roll,color,fold,nearby||rich&&j%2===1);
    }
    lamina(tip,angle+drift+rand()*.43,profile.leaf*.74,profile.leaf*profile.breadth*.55,
      -.17*profile.leaf,(rand()-.5)*1.8,tinted(tint,sunlit+4),false);
  }

  // When individual leaflets fall below a pixel, keep the *spray's* shape.
  // Two curled, notched margins overlap the inner leaves along its midrib.
  // The outer silhouette remains open between branches from either side.
  function leafFlight(base,angle,span,width,lift,sag,profile,rand,light,distant) {
    const intervals=distant?6:8,arc=(rand()-.5)*.63,cant=(rand()-.52)*1.32;
    const tone=profile.colors[Math.floor(rand()*profile.colors.length)];
    const shadow=tinted(tone,light-7),faceColor=tinted(tone,light+1),tipColor=tinted(tone,light+7);
    let previous=[base,base];
    for(let i=1;i<=intervals;i++){
      const t=i/intervals,a=angle+arc*t;
      const middle=extend(base,a,span*t,lift*t-sag*t*t+.11*span*Math.sin(Math.PI*t));
      const radius=width*Math.pow(Math.sin(Math.PI*t),.59);
      const flank=sign=>{
        // The notch reaches nearly to the twig on alternate sides. Projected
        // at street distance the outer tips read as several leaf pairs.
        const outer=(i+(sign<0?1:0))%2===0;
        const lobe=outer?.72+.38*rand():.065+.13*rand();
        const reach=radius*lobe;
        const point=extend(middle,a,outer?.083*span:-.023*span,0);
        return [point[0]-Math.sin(a)*sign*reach,
          point[1]+sign*reach*cant-reach*(.26+.21*rand()),point[2]+Math.cos(a)*sign*reach];
      };
      const next=i===intervals?[middle,middle]:[flank(-1),flank(1)];
      const c=i===intervals?tipColor:i%3===1?shadow:faceColor;
      if(i===1) {
        b.tri(base,next[1],next[0],shadow,leafMaterial);
      } else if(i===intervals) {
        b.tri(previous[0],previous[1],middle,c,leafMaterial);
      } else {
        b.quad(previous[0],previous[1],next[1],next[0],c,leafMaterial);
      }
      previous=next;
    }
  }

  // Inside the square it is possible to stand underneath a crown. Keep gaps
  // between individual leaves, with paired flushes on both sides of a fork.
  function leafFlush(base,angle,span,lift,sag,profile,rand,light,n,extent) {
    const drift=(rand()-.5)*.76,roll=(rand()-.5)*1.6;
    const col=profile.colors[Math.floor(rand()*profile.colors.length)];
    const close=Math.hypot(Math.max(0,Math.abs(base[0])-30.5),Math.max(0,10-base[2],base[2]-37.5))<6.0;
    for(let j=0;j<n;j++){
      const t=(j+.24+.35*rand())/n,dir=angle+drift*t;
      const bank=j%2===0?1:-1,tilt=dir+bank*(.54+.85*rand());
      const p=extend(base,dir,span*t,lift*t-sag*t*t);
      const l=extent*(.72+.57*rand())*(1-.25*t);
      const c=tinted(col,light+9*t-4.5+4*rand());
      lamina(p,tilt,l,l*profile.breadth*(.78+.35*rand()),-l*(.67*rand()-.17),
        roll+(rand()-.5)*1.36,c,close&&j===2,close&&(!b.software||j%3===0)||j%5===1&&!b.software);
    }
  }
  // Merge overlapping interior leaves at viewing distance. The templates
  // are contour meshes of tilted ovate leaves, with real gaps cut entirely
  // through the mesh. A bowed orientation places each group in its bough.
  const leafMosaics=[];
  function mosaic(index) {
    if(leafMosaics[index]) return leafMosaics[index];
    const rand=rng(7201+index*151),leaves=[],mesh=[];
    for(let j=0;j<20;j++){
      const a=TAU*rand(),r=Math.sqrt(rand()),tilt=rand()*TAU;
      leaves.push([.80*r*Math.cos(a),.72*r*Math.sin(a),Math.cos(tilt),Math.sin(tilt),.19+.10*rand(),.105+.115*rand()]);
    }
    const score=(x,y)=>{
      let field=-4;
      for(const [u,v,c,s,w,h] of leaves){
        const a=x-u,d=y-v,p=(a*c+d*s)/w,q=(-a*s+d*c)/h;
        field=Math.max(field,1-p*p-q*q);
      }
      return field;
    };
    const w=b.software?6:8,h=b.software?5:6,grid=Array.from({length:h+1},(_,j)=>Array.from({length:w+1},(_,i)=>{
      const x=i*2/w-1,y=j*2/h-1;return [x,y,score(x,y)];
    }));
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const a=grid[j][i],d=grid[j+1][i+1];
      for(const points of [[a,grid[j][i+1],d],[a,d,grid[j+1][i]]]){
        const poly=[];
        for(let k=0;k<3;k++){
          const p=points[k],q=points[(k+1)%3];
          if(p[2]>=0) poly.push([p[0],p[1]]);
          if((p[2]>=0)!==(q[2]>=0)){
            const t=p[2]/(p[2]-q[2]);
            poly.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
          }
        }
        if(poly.length>=3) mesh.push(poly);
      }
    }
    leafMosaics[index]=mesh;
    return mesh;
  }
  function innerLeaves(p,angle,radius,height,profile,tone,index) {
    const c=Math.cos(angle),s=Math.sin(angle),sheet=mosaic(index);
    const tint=profile.colors[index%profile.colors.length];
    const local=(uv)=>{
      const [u,v]=uv,depth=radius*(.29*(1-u*u)-.21*v*v+.16*v);
      return [p[0]+radius*c*u-s*depth,p[1]+height*(v-.19*u+.07*Math.sin(2.7*u+v)),p[2]+radius*s*u+c*depth];
    };
    for(const facet of sheet) {
      const points=facet.map(local),[u,v]=facet[0],col=tinted(tint,tone+v*5.4+3*Math.sin(u*6+v*3));
      if(points.length===3)b.tri(...points,col,leafMaterial);
      else b.quad(...points,col,leafMaterial);
    }
  }
  function tree(x,z,s,seed,detail=false,y=0,kind='linden') {
    const rand=rng(seed),profile=species[kind],p=[x,y,z];
    const phase=TAU*rand(),h=s*(3.68+.64*rand()),sweep=phase+.32;
    // The walkable terrace approaches the rear beds to within a few metres;
    // distance to that perimeter matters more than distance to the origin.
    const closest=Math.hypot(Math.max(0,Math.abs(x)-30.5),Math.max(0,10-z,z-37.5));
    const distant=!detail&&closest>43;
    const nearby=detail&&Math.abs(x)<25;
    const main=[p,extend(p,phase,s*.13,h*.28),extend(p,phase+.74,s*.25,h*.52),
      extend(p,phase+.46,s*.44,h*.75),extend(p,phase-.24,s*.55,h*.93)];
    tapered(main,[.144,.107,.079,.045,.011].map(n=>n*s),profile.wood,detail?8:5);
    const coAngle=phase+2.20,shoulder=mixPoint(main[1],main[2],.32);
    const leader=[shoulder,extend(shoulder,coAngle,s*.31,h*.13),
      extend(shoulder,coAngle-.24,s*.63,h*.32),extend(shoulder,coAngle-.12,s*.76,h*.45)];
    tapered(leader,[.080,.063,.038,.010].map(n=>n*s),profile.wood,detail?6:4);
    if(detail) for(let i=0;i<4;i++) {
      const a=phase+i*1.571+.16*Math.sin(i*2.3),start=extend(p,a,.075*s,.14*s);
      const heel=extend(p,a,.14*s,.046*s),foot=extend(p,a,.29*s,.002*s);
      tapered([start,heel,foot],[.060*s,.043*s,.006*s],tinted(profile.wood,-4),4);
    }
    function along(t,alternate) {
      if(alternate) {
        const u=Math.min(2.98,Math.max(.04,(t-.27)*4.2)),j=Math.floor(u);
        return mixPoint(leader[j],leader[j+1],u-j);
      }
      const level=[0,.28,.52,.75,.93];
      const j=level.findIndex(v=>v>=t);
      return mixPoint(main[j-1],main[j],(t-level[j-1])/(level[j]-level[j-1]));
    }
    const planted=detail&&Math.abs(x)<25;
    const primaries=planted?10:distant?7:8;
    for(let i=0;i<primaries;i++) {
      const top=i/(primaries-1),t=.31+.59*top;
      const alternate=i%3===1;
      const origin=along(t,alternate),a=alternate?coAngle+.75*Math.sin(i)+.20*rand():
        phase+i*2.39996+(rand()-.5)*.69;
      const exposure=.94+.15*Math.cos(a-sweep);
      const shoulderWidth=planted?1:(.76+.35*Math.sin(Math.PI*(.17+.83*top)));
      const span=s*profile.spread*(1.46-.62*top)*(.79+rand()*.42)*exposure*shoulderWidth;
      const climb=s*profile.lift*(.89-.59*top)*(.65+.62*rand());
      const inner=extend(origin,a-.14,span*.32,climb*.62);
      const elbow=extend(inner,a+.15*(rand()-.50),span*.52,climb*.48);
      const end=extend(elbow,a-.17,span*.27,climb*.05);
      const radius=s*(.064-.042*top);
      tapered([origin,inner,elbow,end],[radius,radius*.74,radius*.36,.009*s],profile.wood,detail?5:4);
      const secondaries=planted?6:distant?3:4;
      for(let j=0;j<secondaries;j++) {
        const t2=.19+.80*j/(secondaries-1),lower=t2<.5;
        const attach=lower?mixPoint(inner,elbow,t2*2):mixPoint(elbow,end,2*t2-1);
        const handed=j%2?1:-1,dir=a+handed*(.41+1.08*rand());
        const reach=s*(.40+.40*rand())*(1.09-.22*top)*profile.spread;
        const lift=s*((.25+.44*rand())*profile.lift-.12*t2);
        const bend=extend(attach,dir,reach*.63,lift*.71+s*.035);
        const tip=extend(bend,dir+handed*.29,reach*.41,lift*.32-reach*.16);
        tapered([attach,bend,tip],[s*.023,s*.014,s*.0045],tinted(profile.wood,3),3);
        if(!distant && (!planted||j%3===2) && (!b.software||j%2===0)) {
          const hanging=kind==='willow',canopy=planted?.71:1;
          const node=mixPoint(attach,bend,.71),mid=extend(node,dir,.07*s,.055*s);
          innerLeaves(mid,dir+handed*1.08,s*canopy*(hanging?.15:.231)*(1-.11*top),
            s*canopy*(hanging?.26:.175),profile,-5+4*Math.cos(dir-2.7),(seed+3*i+j)%8);
        }
        const tertiary=planted?5:2;
        for(let k=0;k<tertiary;k++){
          const u=.11+(k+rand()*.38)*.80/tertiary;
          const start=u<.58?mixPoint(attach,bend,u/.58):mixPoint(bend,tip,(u-.58)/.42);
          const a3=dir+(k%2?1:-1)*(.32+rand()*.79);
          const twig=s*(.33+.41*rand())*(.97+.12*t2);
          const lift3=s*((.30-rand()*.27)*profile.lift),sag=s*(profile.drop*(.24+.74*rand()));
          const light=7.0*Math.cos(a3-2.68)+5.4*top+(u-.55)*8;
          const shadowed=light-12*(1-t2)*(1-top);
          if(distant) {
            const thin=kind==='willow',width=(thin?.146:.28)*s*(.80+.37*rand());
            const length=twig*(thin?1.35:1.19);
            leafFlight(start,a3,length,width,lift3+length*(thin?.07:.32),
              sag+length*(thin?.46:.15),profile,rand,shadowed,true);
            // A second orientation folds under the bough. Light passes
            // between neighbouring flights; the crown has no solid core.
            const lower=extend(start,a3,length*.11,-width*.24);
            if(k===0) leafFlight(lower,a3+(k%2?-.80:.81),length*.92,width*.83,lift3*.69,
              sag+length*(thin?.40:.15),profile,rand,shadowed-9,true);
          } else if(!planted || j%3===0&&k===1) {
            const thin=kind==='willow',unit=profile.leaf*(planted?.89:thin?1.23:1.38);
            const l=twig*(thin?1.12:.94),down=sag+l*(thin?.32:.065);
            leafFlush(start,a3,l,lift3,down,profile,rand,shadowed,6,unit);
            const fork=extend(start,a3,l*.19,-.022*s);
            leafFlush(fork,a3+(k%2?-.72:.82),l*.70,lift3*.70,down*.91,
              profile,rand,shadowed-6,5,unit*.95);
          }
          if(planted) spray(start,a3,twig,lift3,sag,profile,rand,light,
            planted,distant,nearby);
        }
        if(planted || detail || j%2===0) spray(tip,dir+handed*.22,reach*.46,lift*.17,
          reach*profile.drop,profile,rand,4+4*top,planted,distant,nearby);
      }
      if(detail&&i%3===0) {
        // Short inner spurs survive under the two leaders and soften the
        // bright interior openings left by longer, outward-growing branches.
        const node=mixPoint(inner,elbow,.19),dir=a-.98;
        const shoot=extend(node,dir,s*.37,s*.25);
        tapered([node,shoot],[s*.015,s*.004],profile.wood,3);
        for(let k=0;k<4;k++) spray(mixPoint(node,shoot,.26+k*.22),dir+(k%2?.84:-.69),
          s*(.26+.17*rand()),s*.14,s*.085,profile,rand,-4,true,false,nearby);
      }
      if(!planted&&!distant&&i%2===0) {
        const sprout=mixPoint(inner,elbow,.21),a2=a+(i%4===0?.72:-.87);
        const elbow2=extend(sprout,a2,s*.56,s*.33),tip2=extend(elbow2,a2+.34,s*.38,s*.18);
        tapered([sprout,elbow2,tip2],[s*.023,s*.014,s*.003],profile.wood,3);
        for(let j=0;j<4;j++) {
          const q=mixPoint(elbow2,tip2,j*.22);
          leafFlush(q,a2+(j%2?.95:-.75),s*.49,s*.16,s*.11,profile,rand,-9,7,profile.leaf*1.22);
        }
      }
    }
    if(typeof b.contact==='function'&&Math.abs(x)<54) b.contact(x,y,z,.65*s,.57*s,.31);
  }

  function meadow(x,z,rx,rz,seed,count,level=0) {
    const rand=rng(seed),grass=['#758768','#8a9268','#78885c','#99a082','#617759'];
    // Different rhizomes radiate from a shared foot. Kinked blades and seed
    // heads bow over the edge in small groups, leaving the soil visible.
    for(let t=0;t<count;t++) {
      const angle=rand()*TAU,dist=Math.sqrt(rand());
      const foot=[x+rx*Math.cos(angle)*dist,level,z+rz*Math.sin(angle)*dist];
      const h=.13+.24*rand(),fan=5+Math.floor(rand()*5),bend=rand()*TAU;
      for(let j=0;j<fan;j++) {
        const a=bend+(rand()-.5)*3.6, side=[-Math.sin(a),0,Math.cos(a)];
        const start=extend(foot,a,rand()*.07,.004),spread=h*(.30+.69*rand()),up=h*(.53+rand()*.79);
        const knee=extend(start,a,spread*.37,up*.73),tip=extend(knee,a+.27,spread*.77,up*.30-spread*.35);
        const w=.009+.018*rand();
        const left=start.map((v,i)=>v-side[i]*w),right=start.map((v,i)=>v+side[i]*w);
        const hem=knee.map((v,i)=>v-side[i]*w*.54),edge=knee.map((v,i)=>v+side[i]*w*.54);
        const col=grass[Math.floor(rand()*grass.length)];
        b.quad(left,right,edge,hem,col,leafMaterial);b.tri(hem,edge,tip,col,leafMaterial);
      }
      if(t%5===0) {
        const end=extend(foot,bend,.052,h*1.38);
        tapered([foot,end],[.006,.003],'#a19b6e',3);
        for(let i=0;i<4;i++){
          const p=mixPoint(foot,end,.7+.09*i);
          const top=extend(p,bend+(i%2?1.37:-1.37),.04,.073),mid=mixPoint(p,top,.56);
          b.quad(p,[mid[0]+.014,mid[1],mid[2]-.012],top,[mid[0]-.010,mid[1],mid[2]+.007],
            '#b4a57a',leafMaterial);
        }
      }
      if(t%4===0) {
        // Broad low leaves beneath a grass give the underplanting a second
        // scale; their red petioles can be seen over the pale coping.
        const rosette=extend(foot,bend+.81,.075,.008);
        for(let j=0;j<7;j++){
          const a=bend+j*2.399+.23*rand(),r=.095+.111*rand();
          const stem=extend(rosette,a,r*.47,r*(.55+.32*rand()));
          tapered([rosette,stem],[.005,.003],'#806754',3);
          lamina(stem,a,r,r*(.31+.10*rand()),-.032,.42-rand()*.84,
            ['#61785d','#839061','#6b8869','#879675'][j%4],j%3===0);
        }
      }
    }
  }

  // A planted border has a woody middle storey and low, broken edges.
  // Each stool forks near the soil and its outside shoots bend under leaves.
  function coppice(x,z,radius,height,seed,level,palette) {
    const rand=rng(seed),n=6+seed%3,start=TAU*rand(),base=[x,level+.012,z];
    const shrub={colors:palette,breadth:.37};
    for(let i=0;i<n;i++){
      const a=start+i*2.39996+(rand()-.5)*.56,reach=radius*(.48+.43*rand());
      const h=height*(.45+.51*rand())*(.82+.17*Math.cos(a-start));
      const knee=extend(base,a,reach*.40,h*.64),tip=extend(knee,a+.19,reach*.56,h*.36);
      tapered([base,knee,tip],[.030*radius,.019*radius,.006*radius],'#7a7059',3);
      for(let k=0;k<3;k++) {
        const t=.27+k*.20,node=mixPoint(knee,tip,t),dir=a+(k%2?1:-1)*(.58+rand()*.63);
        const stem=reach*(.38+.18*rand()),w=radius*(.12+.045*rand());
        leafFlush(node,dir,stem,h*.20,h*.24,shrub,rand,(t-.70)*9,7,Math.min(.18,w*1.24));
        if(k===1) {
          const low=extend(node,dir,stem*.11,-.08*h);
          leafFlush(low,dir+.67,stem*.69,h*.16,h*.29,shrub,rand,-4,6,Math.min(.16,w));
        }
      }
    }
    if(typeof b.contact==='function') b.contact(x,level,z,.74*radius,.57*radius,.28);
  }
  const borderLeaves=[
    ['#586953','#697953','#718159','#6c7951','#849060'],
    ['#77836f','#87917a','#8b997a','#6a7e6c','#909477'],
    ['#70755a','#777555','#847a58','#786e59','#929064']
  ];
  function border(x,z,span,seed,y) {
    const rand=rng(seed),dir=rand()*TAU;
    // Offset stems drift obliquely rather than making a trim hedge row.
    for(let i=0;i<3;i++) {
      const j=i-1,r=span*(.54+.16*rand());
      const p=extend([x,y,z],dir,j*span*.55,0);
      coppice(p[0],p[2],r,r*(.62+.34*rand()),seed+i*17,y,borderLeaves[(seed+i)%3]);
    }
    meadow(x+.31*span,z-.24*span,span*.67,.47*span,seed+51,13,y+.007);
  }
  function shadeBed(x,z,rx,rz,y,seed) {
    // Leaf mould gives way to turf at an uneven margin below a street tree.
    const rand=rng(seed),n=22,colors=['#79755d','#716e57','#677054','#758060'];
    const rim=Array.from({length:n},(_,i)=>{
      const a=TAU*i/n,g=.87+.18*rand()+.055*Math.sin(3*a+seed);
      return [Math.cos(a)*rx*g,Math.sin(a)*rz*g];
    });
    const q=(i,r,h)=>[x+r*rim[i][0],h+y,z+r*rim[i][1]];
    for(let i=0;i<n;i++) {
      const k=(i+1)%n;
      b.tri([x,y+.028,z],q(k,.43,.022),q(i,.43,.022),tinted(colors[0],2*rand()),renders.plain);
      b.quad(q(i,.43,.022),q(k,.43,.022),q(k,.73,.017),q(i,.73,.017),colors[1],renders.leaf);
      b.quad(q(i,.73,.017),q(k,.73,.017),q(k,1,.007),q(i,1,.007),tinted(colors[2],5*rand()),renders.leaf);
      if(i%2===0) {
        const p=q(i,.77+.20*rand(),.019),a=rand()*TAU,len=.075+.065*rand();
        lamina(p,a,len,len*.30,.012,(rand()-.5)*.70,['#969064','#8c805d','#9b906c'][i%3],false);
      }
    }
  }
  function borderPerennial(x,z,scale,y,seed,flowers) {
    const rand=rng(seed),base=[x,y+.011,z],phase=TAU*rand(),tones=['#81917a','#829071','#6e856c','#929d7e'];
    for(let i=0;i<(b.software?7:9);i++) {
      const a=phase+i*2.39996,amount=.49+.48*rand(),reach=scale*(.37+.52*amount);
      const height=scale*(.40+.48*rand());
      const left=(-Math.sin(a)),forward=Math.cos(a),wide=scale*(.10+.07*rand());
      const rib=t=>extend(base,a,reach*t,height*Math.sin(t*2.17));
      let prev=[base,base,base];
      const rows=b.software?[.21,.62,1]:[.21,.52,.77,1];
      for(const t of rows){
        const w=t===1?0:wide*Math.pow(Math.sin(t*Math.PI),.76),mid=rib(t);
        const edge=s=>[mid[0]+left*w*s,mid[1]-.31*w,mid[2]+forward*w*s];
        const p=[edge(-1),mid,edge(1)],col=tones[i%4];
        if(t===.21||t===1) b.tri(t===1?prev[0]:p[0],t===1?mid:base,t===1?prev[2]:p[2],col,leafMaterial);
        else {
          b.quad(prev[0],prev[1],p[1],p[0],col,leafMaterial);
          b.quad(prev[1],prev[2],p[2],p[1],tinted(col,-5),leafMaterial);
        }
        prev=p;
      }
    }
    if(!flowers) return;
    const petal=['#c4bc9b','#c3b79c','#c4b0a1'],c=petal[seed%3];
    // Bracted panicles catch the fading light above the lower blue-green leaves.
    for(let i=0;i<3;i++) {
      const a=phase+i*2.21,top=extend(base,a,scale*.41,scale*(1.27+.45*rand()));
      tapered([base,top],[.009,.003],'#8a8767',3);
      for(let j=0;j<9;j++) {
        const t=(j+.48)/10,node=mixPoint(base,top,.65+.32*t),d=a+j*2.4;
        const far=extend(node,d,scale*.27*(1-.76*t),scale*.075);
        const petalTip=extend(far,d,.021,.042),l=extend(far,d+.92,.024,.012),r=extend(far,d-.92,.021,.008);
        b.tri(node,l,petalTip,c,renders.paper);b.tri(node,petalTip,r,tinted(c,-5),renders.paper);
      }
    }
  }

  // Distant copses follow their landform. Overlapping tree crowns determine
  // the top and sides of an open-sided mesh; gaps beneath reveal the slope.
  // One grove has a few hundred faces in place of thousands of leaflets.
  function woodland(x,z,span,depth,bearing,seed,level,height) {
    const rand=rng(seed),woods=[],step=1.07,across=[-.94,-.48,.06,.58,.96];
    const n=Math.ceil(span/step),c=Math.cos(bearing),s=Math.sin(bearing);
    const point=(u,v)=>[x+u*c-v*s,z+u*s+v*c];
    for(let u=-span*.46;u<span*.5;) {
      const w=2.8+3.7*rand();
      woods.push({u,v:(rand()-.5)*depth*.43,w,h:height*(.66+.47*rand()),phase:rand()*TAU});
      u+=w*(.63+.29*rand());
    }
    const tint=['#637769','#6e806a','#77866b','#647766','#6b7b65'],sections=[];
    for(let i=0;i<=n;i++) {
      const u=(i/n-.5)*span;
      sections.push(across.map((v,j)=>{
        const dz=v*depth*.5;
        let top=0;
        for(const cluster of woods) {
          const du=(u-cluster.u)/cluster.w,dv=(dz-cluster.v)/(depth*.70);
          const edge=Math.max(0,1-du*du-dv*dv);
          const shoulder=cluster.h*(.22+.78*Math.sqrt(edge));
          if(edge>0) top=Math.max(top,shoulder+edge*(.29*Math.sin(u*3.17+cluster.phase)+.15*Math.cos(u*5.7+v*4)));
        }
        const [xx,zz]=point(u,.26*Math.sin(u*.54+j)+dz);
        const longitudinal=Math.min(1,i/4,(n-i)/4);
        const margin=Math.min(1,(1-Math.abs(v))*3.4)*longitudinal;
        const offset=(.45+top)*margin-1.25*(1-margin);
        return [xx,level(xx,zz)+offset,zz];
      }));
    }
    for(let i=1;i<=n;i++)for(let j=1;j<across.length;j++) {
      const a=sections[i-1][j-1],p=sections[i][j-1],q=sections[i][j],r=sections[i-1][j];
      const col=tinted(tint[(seed+j)%tint.length],4*Math.sin(i*.48+j*.27)+j*.7);
      b.quad(a,r,q,p,col,leafMaterial);
    }
  }

  // The upper walks stand on a continuous battered quay. Both banks turn
  // together beyond the district; the water disappears behind the low shore.
  const riverLevel=-1.48;
  function riverBend(z){
    const distance=z>92?z-92:z< -112?-112-z:0;
    const t=Math.min(1,distance/(z>0?155:136));
    return (z>0?78:45)*t*t*(3-2*t);
  }
  function lowerBank(z){return -108.12+riverBend(z);}
  function nearBank(z){return -32.43+riverBend(z);}
  function bankSection(edge,direction,begin,end){
    const upper=edge===nearBank?.028:.91;
    function section(z) {
      const x=edge(z);
      return [[x+direction*(edge===nearBank?66:115),upper-.59,z],
        [x+direction*.55,upper,z],[x+direction*.23,upper-.25,z],[x,upper-.46,z],
        [x-direction*.48,-1.30,z],[x-direction*.68,-2.32,z]];
    }
    const a=section(begin),c=section(end);
    for(let i=1;i<a.length;i++){
      if(i===1){
        if(edge===nearBank){
          const at=z=>[edge(z)+.94,-.52,z];
          face(a[1],c[1],at(end),at(begin),'#9a8e79');
        }
        continue;
      }
      const tint=['','','#afa28e','#a29480','#948778','#6e7065'][i];
      face(a[i-1],c[i-1],c[i],a[i],tint,i===1?'plain':'stone');
    }
  }
  const mouths=[-76,-47,-19.45];
  const riverStations=[...new Set([...Array.from({length:61},(_,i)=>-270+i*9),...mouths])].sort((a,c)=>a-c);
  for(let k=1;k<riverStations.length;k++){
    const z=riverStations[k-1],next=riverStations[k],mouth=z>=-47 && next<=-19.45;
    bankSection(lowerBank,-1,z,next);
    if(!mouth)bankSection(nearBank,1,z,next);
    const edge=mouth?0:1;
    b.quad([lowerBank(z)-1,riverLevel,z],[lowerBank(next)-1,riverLevel,next],
      [nearBank(next)+edge,riverLevel,next],[nearBank(z)+edge,riverLevel,z],'#668b91',mat('water'));
    const a=lowerBank(z),c=lowerBank(next);
    face([a-.44,.905,z],[c-.44,.905,next],[c-90,.905,next],[a-90,.905,z],
      Math.abs(z)>113?'#818573':'#aca18e',Math.abs(z)>113?'plain':'paving');
    if(next<=-76||z>=-19.45)face([nearBank(z)+.50,-.51,z],[nearBank(next)+.50,-.51,next],
      [nearBank(next)+66,-.51,next],[nearBank(z)+66,-.51,z],'#918775','stone');
  }
  // Turn the west channel around the museum's northern end. Basin, loggia
  // and city share this shore even before the interior meshes are requested.
  const northLine=x=>{
    const u=Math.min(1,Math.max(0,(x+32.43)/37));
    return -47-29*u*u*(3-2*u);
  };
  const sections=[-32.43,-30,-27,-24,-21,-18,-15,-12,-9,-6,-3,0,4.57,14,25,35,45];
  for(let k=1;k<sections.length;k++){
    const a=sections[k-1],c=sections[k],az=northLine(a),cz=northLine(c);
    b.quad([a,riverLevel,-19.45],[c,riverLevel,-19.45],[c,riverLevel,cz],[a,riverLevel,az],
      '#668b91',mat('water'));
    face([a,-.04,-19.44],[c,-.04,-19.44],[c,-1.72,-19.62],[a,-1.72,-19.62],'#988c79');
    face([a,.02,-19.35],[c,.02,-19.35],[c,.02,-19.63],[a,.02,-19.63],'#bcad92');
    face([a,.90,az],[c,.90,cz],[c,-1.74,cz+.58],[a,-1.74,az+.58],'#9b927d');
    face([a,.94,az+.08],[c,.94,cz+.08],[c,.94,cz-.43],[a,.94,az-.43],'#c1b299');
    face([a,.89,az-.40],[c,.89,cz-.40],[c,.89,-87],[a,.89,-87],'#a69c88','paving');
    if(k%2===1)block(a,.99,az-.68,.36,.38,.36,'#b2a48f');
  }
  block(45.25,-.49,-47.72,.64,2.72,57.22,'#a2967e');
  for(let j=0;j<19;j++){
    const z=-20.24-j*3;
    block(45.13,.91,z,.85,.16,2.97,tinted('#b6a990',4*(j%3)));
  }
  // Beds below the basalt coping contain actual joints and narrow damp joints
  // at their toes. The outer faces follow the batter and overlap the water.
  const courses=[[.85,.58,.36],[.56,.12,.22],[.10,-.34,.02],[-.36,-.79,-.17],[-.81,-1.26,-.33],[-1.28,-1.62,-.47]];
  for(let row=0;row<courses.length;row++){
    const [hi,lo,advance]=courses[row];
    let z=-108;
    const rand=rng(241+row*491);
    for(let i=0;z<117;i++){
      const a=z+.016,c=Math.min(117,z+2.25+rand()*1.35);z=c;
      const end=c-.012,xa=lowerBank(a)-advance+.07,xc=lowerBank(end)-advance+.07;
      const col=tinted(row<2?'#b5a58e':row<5?'#9a917d':'#7e8173',(rand()-.50)*13);
      face([xa,hi,a],[xc,hi,end],[xc+.13,lo,end],[xa+.13,lo,a],col,'plain');
      if(row===0)face([xa,hi,a],[xa-.37,.914,a],[xc-.37,.914,end],[xc,hi,end],tinted(col,8),'stone');
    }
  }
  // Broad lateral stone stairs meet the tide line at selected landings.
  function riverStair(x,z,y,direction,towards,steps,width,run,rise){
    const start=z-towards*steps*run*.5;
    for(let k=0;k<steps;k++){
      const high=y-k*rise,depth=run+.008,middle=start+towards*(k+.5)*run;
      block(x+direction*width/2,(high-1.83)/2,middle,width,high+1.83,depth,tinted('#baac96',k%3*2),'plain');
      block(x+direction*width/2,high-.028,start+towards*(k*run+.035),width+.035,.065,.08,'#c7bba4');
    }
    block(x+direction*width/2,y-.085,start-towards*.78,width,.17,1.57,'#b3a48d');
    const inner=x+direction*(width-.11);
    for(const k of [0,steps>>1,steps-1]){
      const zz=start+towards*(k+.32)*run,high=y-k*rise;
      beam([inner,high,zz],[inner,high+.82,zz],.045,bronze);
    }
    beam([inner,y+.82,start],[inner,y-(steps-1)*rise+.82,start+towards*(steps-.65)*run],.047,bronze);
  }
  for(const [z,d] of [[-76,1],[-23,-1],[35,1],[77,-1]]){
    riverStair(lowerBank(z)-.30,z,.88,1,d,13,2.72,.42,.172);
    block(lowerBank(z)+1.82,-1.30,z+d*3.23,3.66,.31,1.98,'#8c8a78');
    for(const side of [-1,1])block(lowerBank(z)-.54,.97,z+side*3.72,.7,.26,.62,'#b8aa94');
  }
  // A closer flight and two lower service walks sit just outside the visitor's
  // continuous guarded terrace. The pier has its own separate shore hinge.
  for(const z of [-6,51]){
    riverStair(nearBank(z)+.15,z,.015,-1,z<0?-1:1,9,1.56,.37,.163);
    block(nearBank(z)-.95,-1.28,z+(z<0?-2.5:2.5),2.16,.24,2.75,'#918a76');
  }
  for(const z of [-56,2.5,12,34,53]){
    const x=nearBank(z)-.18;
    for(let j=0;j<3;j++){
      const y=-.35-j*.23;
      beam([x-.11,y,z-.19],[x-.11,y,z+.19],.026,'#686954');
      for(const side of [-1,1])beam([x+.08,y+.04,z+side*.19],[x-.11,y,z+side*.19],.03,'#6c6955');
    }
  }

  // Apartments on the river quay frame a genuine eight-metre cross street
  // at the bridge approach. Complete blocks continue into the river bend.
  const waterfront=[
    [-102.0,22.5,11.1,'#c2b19e','atelier'],[-80.9,18.8,14.4,'#c8b6a0','oriel'],[-66.2,9.68,10.0,'#ae9686','gable'],
    [-43.3,18.5,12.7,'#bea994','mansard'],[-23.52,20.4,15.6,'#bca291','exchange'],[-5.38,15.6,14.4,'#c0b398','oriel'],
    [14.95,19.3,11.6,'#bbaa95','atelier'],[31.83,14.2,13.9,'#bfa89a','gable'],[48.76,18.3,11.8,'#a69a8f','warehouse'],
    [69.90,22.8,15.1,'#bcb0a1','mansard'],[88.85,14.67,10.0,'#baaa95','workshop']
  ];
  waterfront.forEach(([z,w,h,col,kind],i)=>cityHouse(-115.79-(i%3)*.55,z,Math.PI/2,23+i,w,h,col,kind,
    {far:true,left:i%3===0,right:i%4===0,corner:i===1?-1:i===9?1:0}));
  cupola(-124.4,-25.6,17.42);
  for(const [i,[z,w,h]] of [[-194,24,11.7],[-168,22.6,11.9],[-142,27.9,13.3],[-119.3,17.8,11.2],
    [107,18.3,13.9],[129,24.5,11.6],[151.3,20.2,14.4],[171,17.2,10.3],[193,24.2,12.6]].entries())
    upperStreet(-117.8-i%3,z,Math.PI/2,w,h,9.15,57+i,['#aa9f90','#b4a797','#c3b49c'][i%3],.87);
  for(const [i,[z,w,h,raise]] of [[-146,24,12.8,4.1],[-116,27.8,11.2,5.3],[-88,21,13,5.0],
    [-71.3,12.5,11.9,3.5],[-39.5,17.6,14.4,5.2],[-18.2,23.4,12.8,5.1],[5.3,17.4,15.3,5.9],
    [27.8,23.3,12.8,4.7],[54,18.1,10.2,4.3],[73.9,17.7,13.0,4.8],[96.3,18.2,12.3,4.86],[130,35,11.8,6.3],
    [162,22,10.9,5.1]].entries()) upperStreet(-136.0-(i%3)*2.6,z,Math.PI/2,w,h,8.6+(i%3),93+i,
       ['#aaa999','#b6a595','#b4a392','#ac9b8e'][i%4],raise);
  // A short north-facing return reveals the volume beside the bridge lane.
  upperStreet(-131.9,-64.0,0,11.9,9.3,6.25,93,'#af9f90',1.2);
  for(const [i,z] of [-110,-74,-35,-3,40,91,120].entries())
    upperStreet(-153-(i%3)*2.7,z,Math.PI/2,14+i%4*2.3,10.0+i%3*1.1,8.4,177+i,'#a79f91',9.1+i%3*.80);
  for(const [i,[z,scale]] of [[-83,1.79],[-67,1.86],[-60,1.38],[-44,1.73],[-32,1.56],
    [-24,1.98],[-4,1.82],[13,1.66],[19.1,1.38],[39.4,1.60],[60,1.90],[75,1.46],[84,1.72],[96,1.58]].entries()) {
    tree(-111.85-(i%3)*.40,z,scale,400+i,false,1.12,['linden','willow','linden','hornbeam'][i%4]);
  }
  for(const [i,[x,z,len,depth,h]] of [[-179,-84,29,8,4.2],[-185,-52,42,10,5.0],
    [-181,-5,32,8,4.7],[-186,33,46,11,5.4],[-181,96,33,8,4.5]].entries())
    woodland(x,z,len,depth,Math.PI*.5,940+i*3,districtHillY,h);
  // The eastern street recedes into a shaded group beyond the last houses.
  woodland(101,89,43,11,.37,748,()=>.35,7.6);
  woodland(111,103,36,13,.43,752,()=>1.2,9.2);
  // Surveyed in model coordinates: the first slope starts behind the last
  // river block. House cellars, street terraces and woodland share this rise.
  function districtHillY(x,z) {
    const clamp=t=>Math.max(0,Math.min(1,t));
    const incline=clamp((-x-143)/45);
    const shoulder=clamp((-x-184)/24);
    const hill=21.5+9.8*Math.exp(-(((z-35)/51)**2))+5.5*Math.exp(-(((z+91)/34)**2))
      +3.0*Math.sin(.036*z+.45)+1.25*Math.sin(.097*z-.37);
    return .89+incline*(.70+.30*incline)*hill + shoulder*(3.2+2.0*Math.cos(z*.027));
  }
  const strips=[-142.8,-148,-154,-161,-168,-175,-182,-190,-201,-212];
  for(let j=0;j<strips.length-1;j++) {
    const points=(xx,i)=>{
      const z=-231+i*7;
      return [xx,districtHillY(xx,z),z];
    };
    for(let i=0;i<66;i++){
      const A=points(strips[j],i),D=points(strips[j],i+1),E=points(strips[j+1],i+1),F=points(strips[j+1],i);
      const col=tinted(j<4?'#7f8878':'#869182',2.5*Math.sin(i*.96+j*.53)+2.4*Math.cos(i*.37-j));
      tri(A,D,E,col,'leaf');tri(A,E,F,tinted(col,1.15),'leaf');
    }
  }
  // Villas and a small copper-roofed observatory step upward behind the
  // long apartment streets. The green ridge still shows between clusters.
  for(const [i,[x,z,w,h]] of [[-157,-91,13.8,8.1],[-163,-68,15.4,9.7],[-160,-42,12.3,8.3],
    [-169,-32,11.1,7.3],[-163,-18,16.0,9.3],[-169,2.5,12.8,6.8],[-164,17.6,11.5,7.9],
    [-171,34.1,14.1,8.1],[-165,50,13.9,7.4],[-160,69.3,14.0,7.6],[-169,78.5,10.4,7.7],[-165,107,16.5,8.6]].entries()) {
    upperStreet(x,z,Math.PI/2+(i%3-1)*.12,w,h,7.6,831+i,['#b0a697','#ac9d90','#a79786'][i%3],districtHillY(x,z)+.25);
  }

  // Far upstream the river bends behind a sloping headland. The more distant
  // ridge extends across the water and is visible through the bridge arches.
  // At promenade level these overlapping profiles occupy only a few degrees.
  for(let layer=0;layer<3;layer++){
    const z=-145-layer*19;
    const col=['#858d7f','#8e9591','#999d98'][layer];
    const silhouette=[];
    for(let i=0;i<=36;i++){
      const x=-187+i*8;
      const base=layer===0?1.65:4.2+layer*1.1;
      const relief=(layer===0?2.3:4.1)*Math.cos(x*.044+1.9*layer)+
        (layer===0?1.5:2.8)*Math.sin(x*.076-.77*layer)+.67*Math.cos(x*.159);
      const headland=layer===0?2.8*Math.max(0,Math.cos((x+83)*.033)):0;
      silhouette.push([x,Math.max(.4,base+relief+headland),z+2.2*Math.sin(x*.052+layer)]);
    }
    for(let i=1;i<silhouette.length;i++){
      const a=silhouette[i-1],c=silhouette[i];
      face([a[0],-1.61,a[2]+2.6],a,c,[c[0],-1.61,c[2]+2.6],col,'plain');
    }
  }

  // Four vaulted spans and two sloping approaches form a complete crossing.
  // Cutwaters, intrados and far faces are visible through the open arches.
  function stoneCrossing(){
    const z=-57.0, half=3.37, axes=[-108.7,-90.2,-70.1,-50.0,-32.25], approachL=-155,approachR=13;
    const level=x=> {
      if(x<axes[0])return 1.10+3.58*Math.max(0,(x-approachL)/(axes[0]-approachL));
      if(x>axes[4])return .90+3.78*Math.max(0,(approachR-x)/(approachR-axes[4]));
      const u=(x-axes[0])/(axes[4]-axes[0]);
      return 4.68+.68*Math.sin(u*Math.PI);
    };
    // Station the east approach along a quarter circle, then enter the street
    // between two city blocks. The deck retains its full width round the bend.
    const point=(station,y,d)=>{
      if(station<=axes[4])return [station,y,z+d];
      const travel=station-axes[4], radius=18.2, bend=radius*Math.PI/2;
      const angle=Math.min(travel/radius,Math.PI/2);
      return [axes[4]+(radius+d)*Math.sin(angle),y,
        z-radius+(radius+d)*Math.cos(angle)-Math.max(0,travel-bend)];
    };
    function splitNose(x){
      const ring=(radius,length,y)=>[point(x-radius,y,-length+.66),point(x,y,-length-.88),
        point(x+radius,y,-length+.66),point(x+radius,y,length-.66),point(x,y,length+.88),point(x-radius,y,length-.66)];
      const sections=[[-2.02,1.42,3.95,'#697267'],[-1.22,1.38,3.88,'#888979'],[-.62,1.34,3.85,'#9a9681'],
        [.08,1.30,3.81,'#ac9d87'],[.21,1.40,3.89,'#baa88d'],[.39,1.29,3.71,'#ad9e87'],[2.02,1.10,3.17,'#a69982']];
      let prev;
      for(const [y,r,l,col] of sections){
        const cur=ring(r,l,y);
        if(prev)for(let k=0;k<6;k++)face(prev[k],prev[(k+1)%6],cur[(k+1)%6],cur[k],col);
        prev=cur;
      }
      for(let k=1;k<5;k++)tri(prev[0],prev[k],prev[k+1],'#ac9f88');
    }
    for(const x of axes)splitNose(x);
    for(let j=1;j<axes.length;j++){
      const a=axes[j-1],c=axes[j],center=(a+c)/2,r=(c-a)/2-1.04,rise=level(center)-1.72;
      const spring=-.54,n=18;
      const arc=(t,outer,bank)=>point(center+(r+(outer?.45:0))*Math.cos(t),
        spring+(rise+(outer?.46:0))*Math.sin(t),bank);
      for(let k=0;k<n;k++){
        const t=Math.PI*k/n,next=Math.PI*(k+1)/n;
        const col=['#ab9a83','#b9aa91','#ae9e89','#c0ae92'][(k+2*j)%4];
        // The segmented inner vault closes the whole width of the stone barrel.
        face(arc(t,false,-half),arc(next,false,-half),arc(next,false,half),arc(t,false,half),
          k%3?'#968773':'#9e917a','plain');
        for(const side of [-1,1]){
          const outer=side*(half+.13),body=side*half;
          face(arc(t+.002,false,outer),arc(next-.002,false,outer),arc(next-.002,true,outer),arc(t+.002,true,outer),col,'plain');
          const p=arc(t,true,body),q=arc(next,true,body);
          face(p,q,point(q[0],level(q[0])-.19,body),point(p[0],level(p[0])-.19,body),'#aa9d86');
          face(arc(t,false,outer),arc(next,false,outer),arc(next,false,body),arc(t,false,body),tinted(col,-15),'plain');
        }
      }
    }
    // A relieving opening in each internal spandrel passes straight through
    // the bridge. The secondary arch and its sill sit on top of the cutwater.
    for(const [j,x] of axes.entries()){
      const y=level(x)-.19,w=1.04,r=.62,base=1.86,spring=3.18;
      if(j===0||j===axes.length-1){block(x,(y-.4)/2,z,w*2,y+.4,half*2,'#aa9b83');continue;}
      block(x,(base-.4)/2,z,2*w,base+.4,half*2,'#a79982');
      for(const side of [-1,1]){
        block(x+side*(w+r)/2,(base+y)/2,z,w-r,y-base,half*2,'#b7a68c');
        const d=side*(half+.18);
        block(x,base-.07,z+d,2.38,.18,.33,'#c7b59b');
        for(const dx of [-.82,.82])block(x+dx,(base+spring)/2,z+d,.27,spring-base,.25,'#bfac90');
      }
      for(let i=0;i<9;i++){
        const a=Math.PI*i/9,c=Math.PI*(i+1)/9;
        const P=(ang,radius,d)=>point(x+radius*Math.cos(ang),spring+radius*1.16*Math.sin(ang),d);
        face(P(a,r,-half),P(c,r,-half),P(c,r,half),P(a,r,half),'#8b806c','plain');
        for(const s of [-1,1]){
          const outer=s*(half+.25),p=P(a,r,s*half),q=P(c,r,s*half);
          face(p,q,point(q[0],y,s*half),point(p[0],y,s*half),'#ad9e87');
          face(P(a+.004,r,outer),P(c-.004,r,outer),P(c-.004,r+.19,outer),P(a+.004,r+.19,outer),
            i%3?'#c8b698':'#b5a58d','plain');
        }
      }
    }
    const deck=[approachL,-132,-119,axes[0],-100,-90.2,-80,-70.1,-60,-50,-40,axes[4],-29,-26,-23,-20,-17,-14,-11,-8,-5,-2,3,approachR];
    for(let i=1;i<deck.length;i++){
      const a=deck[i-1],c=deck[i],ay=level(a),cy=level(c);
      face(point(a,ay,-half),point(c,cy,-half),point(c,cy,half),point(a,ay,half),'#8c877a','paving');
      for(const side of [-1,1]){
        const d=side*(half+.18);
        if(a<axes[0]||c>axes[4]){
          face(point(a,-.72,side*half),point(c,-.72,side*half),point(c,cy,side*half),point(a,ay,side*half),'#ac9f88');
        }
        for(const [h,low,col] of [[.01,-.17,'#c8b99d'],[-.17,-.32,'#a19179']]){
          face(point(a,ay+h,d),point(c,cy+h,d),point(c,cy+low,d),point(a,ay+low,d),col,'plain');
        }
      }
    }
    // Iron parapet panels, carriage lamps and stone piers register the length
    // of the crossing even when its soffits fall into shadow at twilight.
    for(const side of [-1,1]){
      const d=side*(half-.12);
      for(let i=0;i<27;i++){
        const x=-117+i*3.64,y=level(x);
        const [px,,pz]=point(x,y,d);
        block(px,y+.37,pz,.24,.75,.29,'#a99d86');
        block(px,y+.81,pz,.34,.13,.38,'#c5b396');
        if(i===26)break;
        const nx=x+3.64,ny=level(nx);
        for(const h of [.29,.80])beam(point(x,y+h,d),point(nx,ny+h,d),h>.5?.060:.038,bronze);
        for(let k=1;k<6;k++){
          const u=k/6,xx=x+u*3.64,base=y+(ny-y)*u;
          beam(point(xx,base+.25,d),point(xx,base+.79,d),.024,'#6a685d');
        }
      }
      for(const x of [-108.7,-70.1,-32.25]){
        const y=level(x),zz=z+side*(half+.04);
        block(x,y+.54,zz,.64,1.08,.70,'#ad9f87');block(x,y+1.1,zz,.77,.14,.80,'#ceba98');
        b.cylinder(x,y+2.04,zz,.10,.065,1.83,8,bronze,renders.metal);
        b.cylinder(x,y+3.06,zz,.18,.23,.46,6,'#ecc38a',mat('lampglass'));
        b.cylinder(x,y+3.34,zz,.31,.065,.15,8,bronze,renders.metal);
      }
    }
  }
  stoneCrossing();
  // A lighter steel crossing on the next bend establishes where the channel
  // continues beyond the moored launch. Its rib, tie and hangers have depth.
  function archAtBend(){
    const z=138,cx=(nearBank(z)+lowerBank(z))/2,r=25.8,deck=3.0;
    const patina='#71877f',iron='#656e67';
    const arch=(t,side,offset=0)=>[cx-r+2*r*t,deck+.24+5.50*4*t*(1-t)+offset,z+side*2.02];
    const left=lowerBank(z)-4.38,right=nearBank(z)+4.45;
    const spans=[[left,.91],[cx-r-9.0,2.15],[cx-r,deck],[cx+r,deck],[cx+r+8.60,2.12],[right,.10]];
    for(let j=1;j<spans.length;j++){
      const [a,ay]=spans[j-1],[c,cy]=spans[j];
      face([a,ay,z-2.16],[c,cy,z-2.16],[c,cy,z+2.16],[a,ay,z+2.16],'#928e7c','paving');
      for(const side of [-1,1]){
        const d=z+side*2.23;
        face([a,ay+.09,d],[c,cy+.09,d],[c,cy-.37,d],[a,ay-.37,d],patina,'metal');
        beam([a,ay+.85,d],[c,cy+.85,d],.063,iron);
      }
    }
    for(const x of [cx-r,cx+r]){
      block(x,.23,z,2.18,3.82,5.43,'#a19883');
      block(x,2.43,z,2.41,.75,5.73,'#b4a38b');
      for(const side of [-1,1]){
        const d=z+side*2.22;
        block(x,deck+.56,d,.87,1.2,.78,patina,'metal');
        block(x,deck+1.25,d,1.08,.19,.96,'#a69e85');
      }
    }
    for(const side of [-1,1]){
      for(let j=0;j<18;j++){
        const t=j/18,u=(j+1)/18;
        face(arch(t,side,.18),arch(u,side,.18),arch(u,side,-.18),arch(t,side,-.18),patina,'metal');
        beam(arch(t,side,.21),arch(u,side,.21),.083,iron);
        if(j>0){
          const xx=cx-r+2*r*t;
          beam([xx,deck+.15,z+side*2.02],arch(t,side,-.15),.043,'#79847c');
          if(j%3===0)beam(arch(t,-1),arch(t,1),.058,iron);
        }
      }
    }
  }
  archAtBend();


  function launch(x,z,scale,hull,open=false) {
    const s=scale;
    const q=(xx,yy,zz)=>[x+xx*s,-1.48+yy*s,z+zz*s];
    const pl=(a,c,r,col,m)=>beam(q(...a),q(...c),r*s,col,m);
    const sheet=(a,c,d,e,col,m)=>face(q(...a),q(...c),q(...d),q(...e),col,m);
    const cabin=(xx,yy,zz,w,h,d,col,m)=>{const v=q(xx,yy,zz);block(...v,w*s,h*s,d*s,col,m);};
    const stations=[[-5.52,.055,.93],[-5.04,.69,.91],[-4.3,1.00,.82],[-2.85,1.26,.72],
      [-.27,1.31,.67],[2.79,1.20,.64],[4.25,.91,.71],[4.88,.63,.79]];
    for(let j=1;j<stations.length;j++) {
      const [za,wa,ha]=stations[j-1],[zb,wb,hb]=stations[j];
      for(const side of [-1,1]) {
        sheet([side*wa*.73,-.13,za],[side*wb*.73,-.13,zb],[side*wb,hb,zb],[side*wa,ha,za],hull,'wood');
        sheet([side*wa,ha-.11,za],[side*wb,hb-.11,zb],[side*wb,hb-.05,zb],[side*wa,ha-.05,za],'#d7bb8b','plain');
        pl([side*wa,ha+.035,za],[side*wb,hb+.035,zb],.046,'#8f6143','wood');
      }
      sheet([-wa,ha,za],[wa,ha,za],[wb,hb,zb],[-wb,hb,zb],'#927053','wood');
    }
    const [zz,ww,hh]=stations[stations.length-1];sheet([-ww,hh,zz],[ww,hh,zz],[.75*ww,-.09,zz],[-.75*ww,-.09,zz],hull,'wood');
    if(open) {
      for(const zz of [-2.55,-.83,.94,2.65]) cabin(0,.85,zz,2.2,.11,.42,'#bf9774','wood');
      pl([-.93,1.02,-2.15],[1.65,1.56,3.15],.052,'#af835e','wood');
      return;
    }
    for(const side of [-1,1]) {
      cabin(side*.94,1.08,-.52,.11,.65,4.79,'#bda17d','wood');
      if(side<0)cabin(side*.962,1.47,-.52,.08,.68,4.63,'#a3a99d','glass');
      cabin(side*.998,1.17,-.52,.07,.13,4.90,'#a37f58','wood');
      for(const zz of [-2.81,-1.51,-.19,1.21,1.83]) cabin(side,1.57,zz,.065,.83,.08,'#604e3d','wood');
      pl([side*.99,1.98,-2.97],[side*.99,1.98,1.96],.067,'#dcc7a4','wood');
      for(const zz of [-4.14,-3.46,2.29,3.45,4.31]) {
        const edge=zz<-4?.92:zz>3.4?.99:1.16;
        pl([side*edge,.77,zz],[side*edge,1.16,zz],.023,brass);
      }
      pl([side*.92,1.16,-4.13],[side*1.15,1.16,-3.43],.025,brass);
      pl([side*1.15,1.16,2.31],[side*.99,1.16,4.30],.025,brass);
    }
    // Several opening lights on the landward side reveal a timber-lined
    // saloon. The opposite wall, seats and shaded lamps sit at their own depth.
    cabin(-.82,1.49,-.47,.035,.48,4.15,'#b89a75','wood');
    cabin(0,.98,-.51,1.96,.07,4.10,'#9d7856','wood');
    for(const zz of [-2.05,-.75,.55]) {
      cabin(-.53,1.16,zz,.62,.14,.78,'#806649','fabric');
      cabin(-.69,1.30,zz+.34,.53,.34,.09,'#a68b65','wood');
      cabin(-.36,1.76,zz,.16,.16,.18,'#e1bd88','glow');
    }
    cabin(0,1.30,-2.85,1.95,.99,.11,'#a28b70','wood');
    cabin(0,1.61,-2.915,1.59,.53,.035,'#92a29d','glass');
    cabin(0,1.42,1.85,1.91,1.17,.12,'#ad906b','wood');
    cabin(0,1.60,1.93,.92,.58,.04,'#8ea19b','glass');
    const tops=[[-3.36,.89],[-3.13,1.09],[-2.82,1.15],[1.70,1.15],[2.15,1.05],[2.33,.85]];
    const roofPoint=([z,w],u,y=0)=>[u*w,2.01+.14*(1-u*u)+y,z];
    for(let j=1;j<tops.length;j++){
      const a=tops[j-1],c=tops[j];
      for(let i=0;i<6;i++){
        const u=-1+i/3,v=u+1/3;
        sheet(roofPoint(a,u),roofPoint(a,v),roofPoint(c,v),roofPoint(c,u),'#ddd0b2','fabric');
      }
      for(const d of [-1,1]){
        sheet(roofPoint(a,d),roofPoint(c,d),roofPoint(c,d,-.10),roofPoint(a,d,-.10),'#ab9978','wood');
        pl(roofPoint(a,d,-.11),roofPoint(c,d,-.11),.024,'#bda682');
      }
    }
    for(const row of [tops[0],tops[tops.length-1]]){
      for(let i=0;i<6;i++){
        const u=-1+i/3,v=u+1/3;
        sheet(roofPoint(row,u,-.10),roofPoint(row,v,-.10),roofPoint(row,v),roofPoint(row,u),'#b5a183','wood');
      }
    }
    cabin(0,1.97,-.49,1.93,.045,5.02,'#c8b089','wood');
    for(const zz of [-1.77,.88]){
      const pt=q(.39,1.83,zz);
      b.cylinder(...pt,.113*s,.073*s,.15*s,8,'#eed2a2',mat('lampglass'));
      cabin(.39,1.92,zz,.22,.035,.22,brass,'metal');
    }
    if(s>.9&&b.lamp)b.lamp(q(.42,1.77,-.73),'#ffce8a',3.4,1.10);
    // The cabin has opening quarter-lights, a gently cambered roof and a teak
    // aft bench. The cork lifebuoy hangs outside the starboard frame.
    for(const side of [-1,1]) {
      for(const zz of [-2.30,-.98,.46,1.49]) {
        cabin(side*1.012,1.82,zz,.050,.035,.78,bronze,'metal');
        cabin(side*1.014,1.50,zz-.24,.048,.61,.026,'#a28866','wood');
      }
      for(let j=0;j<6;j++) pl([side*1.15,1.925,-3.17+j*1.02],[side*1.15,1.925,-2.21+j*1.02],.026,brass);
    }
    for(let j=0;j<3;j++) cabin(0,.93,3.02+j*.105,1.92,.067,.095,'#ba9973','wood');
    for(const u of [-.72,.72]) cabin(u,.796,3.10,.12,.21,.39,bronze,'metal');
    const ring=[];for(let i=0;i<=16;i++) {const a=i*TAU/16;ring.push([1.048,1.13+.246*Math.cos(a),-.92+.246*Math.sin(a)]);}
    for(let i=1;i<ring.length;i++) pl(ring[i-1],ring[i],.058,i%4===0?'#a17759':'#dfcab1','fabric');
    cabin(0,2.18,-.58,.46,.06,1.62,'#997f5f','wood');
    for(let j=0;j<4;j++)cabin(0,2.222,-1.18+j*.38,.35,.038,.30,'#a7b6ae','glass');
    pl([0,2.16,-2.01],[0,2.87,-2.14],.035,brass);
    cabin(0,2.91,-2.15,.18,.13,.18,'#eacf9d','glow');

  }
  launch(-41.15,21.9,1.0,'#35564e');
  launch(-81.0,-23.4,.65,'#876957',true);
  launch(-99.8,47.8,.69,'#586e70');

  // A floating steel landing carries a timber deck, independent of a hinged
  // gangway. The fender strakes and twin hulls actually enter the water.
  const pierX=-37.89,pierZ=21.98,deckY=-.665;
  const toPier=(x,y,z)=>[pierX+x,y,pierZ+z];
  const hullRim=(hx,hz,chamfer,y)=>[[-hx+chamfer,-hz],[hx-chamfer,-hz],[hx,-hz+chamfer],
    [hx,hz-chamfer],[hx-chamfer,hz],[-hx+chamfer,hz],[-hx,hz-chamfer],[-hx,-hz+chamfer]].map(([x,z])=>toPier(x,y,z));
  const hullProfiles=[[1.22,7.21,.30,-1.84,'#465252'],[1.45,7.43,.32,-1.40,'#65716a'],
    [1.48,7.44,.32,-.99,'#595f57'],[1.49,7.45,.32,-.86,'#716650'],[1.49,7.45,.32,-.77,'#8e7a59']];
  let previousHull;
  for(const [rx,rz,clip,h,col] of hullProfiles){
    const ring=hullRim(rx,rz,clip,h);
    if(previousHull)for(let k=0;k<8;k++)face(previousHull[k],previousHull[(k+1)%8],ring[(k+1)%8],ring[k],col,'plain');
    previousHull=ring;
  }
  function bollard(x,y,z,size,iron){
    b.cylinder(x,y+.026*size,z,.155*size,.142*size,.052*size,8,'#827964',renders.metal);
    b.cylinder(x,y+.116*size,z,.097*size,.112*size,.175*size,8,iron,renders.metal);
    b.cylinder(x,y+.235*size,z,.15*size,.145*size,.078*size,8,iron,renders.metal);
  }
  const plankTones=['#aa8965','#a28c6e','#b0916e','#a38a65','#ad9472','#997f60'];
  for(let i=0;i<63;i++){
    const z=-7.315+(i+.5)*.2322,half=1.45-Math.max(0,Math.abs(z)-7.07)*.89;
    block(pierX,deckY-.046,pierZ+z,2*half,.090,.224,plankTones[(i*7+Math.floor(i/5))%6],'wood');
  }
  for(const d of [-1,1]){
    block(pierX+d*1.50,-.86,pierZ,.13,.21,14.23,'#755d48','wood');
    for(const z of [-5.85,-2.48,1.74,5.63]){
      block(pierX+d*1.55,-1.15,pierZ+z,.13,.63,.34,'#484c47','plain');
      block(pierX+d*1.61,-.972,pierZ+z,.06,.055,.21,'#867e68','metal');
    }
    for(const z of [-6.82,0,6.84])bollard(pierX+d*1.21,deckY,pierZ+z,1.05,'#615e51');
  }
  for(const end of [-1,1]){
    const zz=pierZ+end*6.94;
    for(const x of [-1.18,-.08,1.18])beam([pierX+x,deckY,zz],[pierX+x,deckY+.82,zz],.036,'#6b675a');
    for(const h of [.42,.84])beam([pierX-1.18,deckY+h,zz],[pierX+1.18,deckY+h,zz],.034,'#a89571');
  }
  const lampBase=toPier(.99,deckY,-6.26),lx=lampBase[0],lz=lampBase[2];
  b.cylinder(lx,deckY+.052,lz,.158,.126,.10,8,'#7b7968',renders.metal);
  beam([lx,deckY,lz],[lx,1.45,lz],.055,bronze);
  const neck=[[lx,1.39,lz],[lx-.04,1.55,lz],[lx-.14,1.65,lz],[lx-.30,1.65,lz],[lx-.39,1.56,lz]];
  for(let k=1;k<neck.length;k++)beam(neck[k-1],neck[k],.032,bronze);
  b.cylinder(lx-.39,1.49,lz,.214,.056,.129,10,'#708478',renders.metal);
  b.cylinder(lx-.39,1.386,lz,.103,.128,.107,8,'#f2d39d',mat('lampglass'));
  if(b.lamp)b.lamp([lx-.39,1.32,lz],'#ffd092',5.6,1.5);
  // Low timber piles guide the pontoon at changing stage. A steel collar
  // around each pile belongs to the pontoon, with a deliberate running gap.
  for(const dz of [-5.12,5.63]){
    const x=pierX+1.81,z=pierZ+dz;
    b.cylinder(x,-1.08,z,.155,.14,2.76,8,'#6d6858',renders.wood);
    b.cylinder(x,.315,z,.158,.151,.12,8,'#918a75',renders.metal);
    for(const dx of [-.23,.23])block(x+dx,-.90,z,.065,.13,.56,'#706f61','metal');
    for(const side of [-1,1])block(x,-.90,z+side*.25,.50,.13,.06,'#706f61','metal');
    block(x-.31,-.90,z,.22,.15,.42,'#777364','metal');
  }
  function hawser(a,d,sag,col){
    let prev=a;
    for(let k=1;k<=7;k++){
      const t=k/7,p=a.map((v,i)=>v+(d[i]-v)*t);
      p[1]-=sag*4*t*(1-t);
      beam(prev,p,.029,col,'fabric');prev=p;
    }
  }
  hawser([-40.59,-.65,17.68],toPier(-1.21,deckY+.14,-6.82),.17,'#b6a180');
  hawser([-40.41,-.72,25.86],toPier(-1.21,deckY+.14,6.84),.16,'#a89778');
  // Gangway and boarding plate meet the levels of the shore, pontoon and
  // launch in succession. Its open lattice shows the water between members.
  const rampZ=24.82,xShore=-31.99,xPier=-36.87,shoreY=.146;
  const rampPoint=(t,d,h=0)=>[xShore+(xPier-xShore)*t,shoreY+(deckY-shoreY)*t+h,rampZ+d];
  const planks=22;
  for(let i=0;i<planks;i++){
    const a=(i+.035)/planks,c=(i+.965)/planks;
    face(rampPoint(a,-.70),rampPoint(a,.70),rampPoint(c,.70),rampPoint(c,-.70),plankTones[(i*5+3)%6],'wood');
  }
  for(const side of [-1,1]){
    const edge=side*.73;
    for(const h of [-.15,.04,.49,.96])beam(rampPoint(0,edge,h),rampPoint(1,edge,h),h>.9?.044:.029,h>.9?'#ad9873':'#65695f');
    for(let k=0;k<=6;k++){
      const t=k/6;
      beam(rampPoint(t,edge,-.13),rampPoint(t,edge,.97),.036,'#737569');
      if(k<6)beam(rampPoint(t,edge,k%2?.45:.05),rampPoint((k+1)/6,edge,k%2?.05:.45),.024,'#91917d');
    }
    block(xShore-.01,.109,rampZ+edge,.48,.20,.17,'#787665','metal');
    const pt=rampPoint(.012,edge,.023);
    b.box(...pt,.115,.135,.255,'#9d927b',renders.metal);
  }
  face([-31.62,.031,rampZ-.76],[-31.62,.031,rampZ+.76],rampPoint(0,.76),rampPoint(0,-.76),'#9b8c74','metal');
  for(const z of [17.42,25.48]){
    // Rope-wrapped fenders stay between the launch hull and boarding edge.
    beam([-40.02,-1.20,z],[-40.05,-.81,z+.13],.11,'#9e9179','fabric');
  }
  face([-39.22,deckY+.012,24.62],[-39.22,deckY+.012,25.24],[-40.07,-.777,25.24],[-40.07,-.777,24.62],'#c1ad8b','wood');
  const ladderX=pierX-1.59,ladderZ=pierZ-5.68;
  for(const dz of [-.21,.21])beam([ladderX,-1.69,ladderZ+dz],[ladderX,deckY+.28,ladderZ+dz],.032,'#9a9c8c');
  for(const y of [-1.47,-1.22,-.97,-.72])beam([ladderX,y,ladderZ-.21],[ladderX,y,ladderZ+.21],.025,'#848b7d');
  // A quieter parcel landing on the other shore breaks the long horizontal
  // masonry silhouette, with an enclosed waiting room on the high walk.
  const farPier=lowerBank(-24)+3.42;
  block(farPier,-1.18,-22.7,2.60,.85,15.30,'#777567','metal');
  block(farPier,-.72,-22.7,2.83,.15,15.55,'#af9879','wood');
  for(const end of [-1,1])bollard(farPier+.97,-.63,-22.7+end*6.80,1.5,bronze);
  const west=lowerBank(-24)-.64;
  face([west,.94,-26.33],[west,.94,-25.30],[farPier,-.64,-25.30],[farPier,-.64,-26.33],'#b0997d','wood');
  for(const z of [-26.36,-25.27])beam([west,1.72,z],[farPier,.18,z],.04,bronze);
  block(west-1.33,1.85,-28.24,2.08,1.92,3.65,'#bba98d');
  block(west-1.33,2.93,-28.24,2.51,.20,4.02,'#69817a','roof');
  for(const dz of [-.79,.71])block(west-.271,2.03,-28.24+dz,.054,.94,.87,'#cfb17b','glass');

  // A slender planted verge follows the quay behind the iron rail. Keeping
  // the beds off the walking surface leaves the route to the ferry clear.
  const riversideBeds=[
    [5.40,3.15,1.58,'willow'],[14.2,2.2,0,''],[28.9,2.72,0,''],
    [42.0,3.24,1.32,'linden'],[55.7,2.35,1.19,'hornbeam']
  ];
  riversideBeds.forEach(([z,run,scale,type],i)=>{
    const x=-31.28;
    const rim=frontage(x,z,Math.PI/2);
    const shape=[[-run+.38,-.42],[run-.39,-.42],[run,-.20],[run,.18],
      [run-.34,.40],[-run+.40,.40],[-run,.14],[-run,-.16]];
    const top=.095;
    for(let j=0;j<shape.length;j++) {
      const [a,v]=shape[j],[c,w]=shape[(j+1)%shape.length];
      rim.tri([[a,top,v],[0,top,0],[c,top,w]],'#726b54','plain');
      rim.quad([[a,0,v],[c,0,w],[c,top,w],[a,top,v]],'#a69c85','stone');
      rim.line([a,top+.008,v],[c,top+.008,w],.022,'#b3a78e','stone');
    }
    meadow(x,z,.35,run-.15,8102+i,Math.ceil(run*7),top+.01);
    for(const d of [-.55,.31]) coppice(x+.06,z+run*d,.34+.09*(i%2),.28+(i%3)*.047,663+i*17+d*100,top+.004,borderLeaves[i%3]);
    const flowers=rng(841+i*19),count=Math.ceil(run/.30);
    for(let k=0;k<count;k++){
      const lane=(k+.48)/count,across=(flowers()-.5)*.31;
      const centre=z+(lane-.50)*(run*1.79);
      borderPerennial(x+across,centre,.32+.14*flowers(),top+.011,906+i*71+k,k%3!==0);
      if(k%3===1) borderPerennial(x-across,centre-.19,.25+.05*flowers(),top+.011,956+i*71+k,false);
    }
    if(scale) tree(x,z,scale,671+i,i===0,top,type);
  });

  // East of the salon, a reading garden looks into a short row of apartments.
  // Views from the oriel look between the boughs; the trees do not mask the room.
  block(39.3,-.1,2.2,20.4,.10,28.1,'#70805e','leaf');
  block(38.5,-.033,3.0,18.9,.05,1.65,'#b09e83','paving');
  block(45.2,-.041,3.0,1.13,.07,22.2,'#baac91','paving');
  for(const [i,[x,z,s,kind]] of [[35.4,8.9,1.44,'hornbeam'],[38.7,-4.9,1.67,'linden'],[44,11.5,1.26,'willow'],
    [40.1,-15.3,1.78,'linden'],[46.0,17.5,1.48,'hornbeam'],[39.3,26.1,2.05,'linden'],
    [44.0,30.1,1.28,'hornbeam'],[39.6,36.95,1.90,'linden']].entries()) {
    const y=(z>-12&&z<16)?-.043:-.067;
    shadeBed(x,z,.83*s,.63*s,y,1005+i);
    tree(x,z,s,557+i,i<2,y,kind);
    if(i<3) meadow(x,z,1.37,1.07,907+i,20,y+.006);
  }
  for(const [i,[x,z,w]] of [[39.0,10.85,1.67],[42.7,-5.3,1.45],[45.8,16.0,1.58],[39.9,25.8,1.75],
    [42.2,26.25,1.43],[39.9,29.6,1.68],[43.9,37.04,1.17]].entries()) border(x,z,w,805+i*13,(z<16?-.041:-.062));
  // Rear park beds flank the central pedestrian axis. The large lime shares
  // its western planting with a younger, more upright tree set well behind it.
  for(const [i,[x,z,s,kind]] of [[-22.1,46.75,2.50,'linden'],[-16.25,49.0,1.51,'hornbeam'],
    [-8.7,47.75,1.76,'hornbeam'],[18.3,47.65,2.00,'linden'],[26.5,49.02,1.48,'hornbeam']].entries()) {
    shadeBed(x,z,.80*s,.61*s,.146,501+i*13);
    tree(x,z,s,864+i,false,.145,kind);
  }
  for(const [i,[x,z,w]] of [[-23.45,48.8,1.36],[-19.45,46.75,1.65],[-13.5,47.5,1.20],
    [-8.4,45.8,1.42],[7.4,46.1,1.48],[13.7,48.3,1.64],[17.7,46.6,1.35],[26.5,47.1,1.58]].entries())
    border(x,z,w,611+i*19,.15);
  // East of the salon, a bookshop and a print atelier adjoin a long corner
  // house. Their frontage follows the park road, with courts visible between.
  const east=[[-53.1,17.7,13.1,'#b9ad9e','gable'],[-34.5,18.9,15.0,'#c6b59b','mansard'],
    [-17.64,14.7,11.6,'#b7a394','workshop'],[.34,19.3,15.5,'#bdaf91','oriel'],
    [18.58,16.85,12.65,'#d0b09a','atelier'],[34.9,15.55,14.4,'#b4a993','gable'],[49.8,13.9,12.5,'#beaa95','mansard']];
  east.forEach(([z,w,h,c,kind],i)=>cityHouse(59.25+(i%3)*.37,z,-Math.PI/2,149+i,w,h,c,kind,{left:i%3===0,right:i%2===0,corner:i===3?1:0}));
  for(const [i,[z,w,h]] of [[-65.2,21.2,13.7],[-40.5,19.7,15.3],[-16.5,21.1,14.8],
    [8.1,23.8,15.6],[37.4,22.5,16.6],[63.8,20.5,12.4]].entries())
    upperStreet(77.6+i%2*2.8,z,-Math.PI/2,w,h,9.6,412+i,['#b4ad9b','#c6b6a2','#a69a8d'][i%3],1.16);

  // The street south of the gravel garden has longer ground-floor openings,
  // contiguous domestic party walls, and two lanes leading to a second block.
  const parkStreet=[[-23.5,61.4,14.85,12.9,'#b6ac99','oriel'],[-7.72,61.9,16.05,14.4,'#c1a38f','atelier'],
    [11.7,59.95,18.85,14.1,'#d0bea3','exchange'],[27.53,60.31,12.7,16.0,'#b2ad9b','mansard'],
    [43.28,62.3,14.25,12.10,'#b6aba2','gable'],[56.82,62.23,12.7,13.7,'#c3ae98','oriel']];
  parkStreet.forEach(([x,z,w,h,c,kind],i)=>cityHouse(x,z,Math.PI,327+i,w,h,c,kind,{left:i%2===0,right:i%2===1,corner:i===0?1:i===3?-1:0}));
  for(const [i,[x,z,w,h]] of [[-23,77.8,15.7,15.3],[-9.3,80.0,10.9,14.6],[4.9,81.3,16.2,17.4],
    [25.5,77.9,17.1,14.9],[42.2,82.1,13.6,17.3],[63.8,80.9,25.1,15.1]].entries())
    upperStreet(x,z,Math.PI,w,h,9.63,512+i,['#b0a38e','#b79d8e','#b8ad9d'][i%3]);
  for(const [i,[x,z,w,h]] of [[-21.4,101,17.0,12.5],[-1.3,101,19.1,15.0],[23.3,99,23.6,17.1],
    [44.8,105,17.5,13.8],[67.1,99,22.0,15.4]].entries())
    upperStreet(x,z,Math.PI,w,h,12.7,551+i,'#b2a596',1.1);
  // From the western rail, the inhabited embankment continues downstream.
  for(const [i,[z,w,h]] of [[99.8,14.3,13.9],[117.6,21.1,15.7],[138.4,19.0,12.7],
    [159.2,20.4,13.4],[184.2,27.3,15.4]].entries()) upperStreet(-25.25-i%2*.60,z,-Math.PI/2,w,h,9.0,591+i,'#b7a998',.95);
  // Across the shorter northern branch, the glazed loggia frames a single
  // neighbourhood in both loading states of the large museum interior.
  for(const [i,[x,z,w,h,style,kind]] of [[-25.5,-82.2,12.65,10.9,'#b4a494','gable'],
    [-1.1,-81.9,15.42,12.2,'#b6aa97','atelier'],[16.2,-82.2,18.6,13.7,'#c4b399','mansard'],
    [33.5,-82.6,15.8,11.4,'#b5a28f','oriel'],[49.7,-82.5,16.0,12.0,'#b6aa9b','workshop']].entries())
    cityHouse(x,z,0,641+i,w,h,style,kind,{far:true,base:.78,left:i===0,right:i===4});
  for(const [i,[x,w,h]] of [[-19.1,20,15.4],[4.3,23.7,13.6],[28,17.8,15.9],[47.3,18.6,12.2]].entries())
    upperStreet(x,-102.3-i%2*2.2,0,w,h,8.4,711+i,'#b7aa99',1.65);

  // Small standards occupy only the two outer urns. These fluted stone
  // vessels and slim crowns leave the windows and the central approach clear.
  for(const [i,x] of [-21.4,21.4].entries()) {
    const z=11.85;
    block(x,.082,z,.95,.164,.95,'#b3a68d');
    const bands=[[.156,.45,0],[.195,.485,0],[.232,.475,0],[.25,.425,0],
      [.31,.381,.01],[.41,.30,.006],[.46,.32,.010],[.49,.365,.012],[.55,.429,.026],
      [.66,.535,.034],[.78,.593,.032],[.855,.615,.013],[.877,.61,0],[.896,.637,0],
      [.918,.662,0],[.955,.663,0],[.978,.639,0],[.984,.575,0],[.948,.551,0]];
    let prev;
    for(let j=0;j<bands.length;j++) {
      const [y,r,flute]=bands[j],n=56;
      const ring=Array.from({length:n},(_,i)=>{
        const a=TAU*i/n, radius=r-flute*(.5+.5*Math.cos(14*a));
        return [x+Math.cos(a)*radius,y,z+Math.sin(a)*radius];
      });
      if(prev) for(let k=0;k<n;k++){
        const next=(k+1)%n;
        b.quad(prev[k],ring[k],ring[next],prev[next],
          j>13?'#c8b99c':j<4?'#b5a98f':'#bbac91',renders.stone);
      }
      prev=ring;
    }
    const y=.957,soil='#5d5140';
    for(let j=0;j<28;j++){
      const a=TAU*j/28,c=TAU*(j+1)/28;
      b.tri([x,y+.012,z],[x+.558*Math.cos(c),y-.004,z+.558*Math.sin(c)],
        [x+.558*Math.cos(a),y-.004,z+.558*Math.sin(a)],tinted(soil,3*Math.sin(j*7.2)),renders.plain);
    }
    tree(x,z,.95+i*.055,829+i,true,y,i===0?'linden':'hornbeam');
    meadow(x,z,.44,.44,205+i,14,y+.006);
  }
  // A die-cast river guide sits low on the railing. Cream inlay picks out
  // the two banks, the stops along the route and the north-point.
  const map=frontage(-31.76,19.94,Math.PI/2);
  map.band(0,.94,.02,.94,.40,.061,'#c5a66c','metal');
  map.panel(0,.94,.055,.87,.33,'#5d726c','plain');
  const path=[[-.39,.88],[-.255,.888],[-.145,.961],[.005,1.008],[.12,1.003],[.26,.95],[.39,.954]];
  const riverLine=(a,c,dy,width,col)=>{
    map.quad([[a[0],a[1]+dy-width,.063],[c[0],c[1]+dy-width,.063],
      [c[0],c[1]+dy+width,.063],[a[0],a[1]+dy+width,.063]],col,'paper');
  };
  for(let j=1;j<path.length;j++) {
    riverLine(path[j-1],path[j],-.030,.012,'#c2a978');
    riverLine(path[j-1],path[j],.015,.014,'#f1dfb6');
  }
  for(const j of [1,3,5]) {
    const [x,y]=path[j];
    map.quad([[x-.021,y+.030,.069],[x,y+.054,.069],[x+.021,y+.030,.069],[x,y+.009,.069]],'#f2dbae','paper');
  }
  map.tri([[-.37,1.032,.069],[-.342,1.090,.069],[-.315,1.033,.069]],'#f0d6a2','paper');
  for(const u of [-.32,.32]) map.line([u,.66,-.10],[u,.84,.02],.028,bronze,'metal');
};
