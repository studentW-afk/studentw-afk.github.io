/* Mathematical universe. Pure incidence data and shared scene geometry. */
(function(root){'use strict';
 const GOLD='#f4c777', LAV='#ae8fff', VIOLET='#7855ba', PINK='#f2a1e9', DARK='#37234d', BRONZE='#aa8258', BRASS='#d8ae67', GLASS='#e9e0ff', AMBER='#ffd29a', PLINTH='#4a365d';
 const metal={material:'metal',segments:10}, glow={material:'glow',segments:12}, glass={material:'glass',segments:12};
 const lines=Array.from({length:7},(_,i)=>[i,(i+1)%7,(i+3)%7].sort((a,b)=>a-b));
 const state={point:0,angleF:0,angleS:0,exception:false,customSets:null,book:false,bookAngle:null,revision:0};
 const centers={fano:[2.8,3.15,20.7],sunflower:[10.5,2.9,20.8]};
 const sets=(exception=false)=>[[0,1,2,...(exception?[6]:[])],[0,3,4,...(exception?[6]:[])],[0,5,7]];
 const intersects=(a,b)=>a.filter(x=>b.includes(x));
 function rot(v,a){const t=a*Math.PI/180,c=Math.cos(t),s=Math.sin(t);return [c*v[0]+s*v[2],v[1],-s*v[0]+c*v[2]];}
 const position=(v,c,a)=>rot(v,a).map((x,i)=>x+c[i]);
 function bead(b,p,r,c,opts=glow){b.sphere(...p,r,r,r,c,opts);}
 function rod(b,a,d,r,c,opts=metal){if(Math.hypot(...a.map((x,i)=>x-d[i]))>1e-6)b.beam(a,d,r,c,opts);}
 function ring(b,c,r,axis,col,thickness=.022,opts=metal){for(let j=0;j<64;j++){const p=k=>{const t=k*Math.PI/32;return axis===0?[c[0],c[1]+r*Math.sin(t),c[2]+r*Math.cos(t)]:axis===1?[c[0]+r*Math.sin(t),c[1],c[2]+r*Math.cos(t)]:[c[0]+r*Math.sin(t),c[1]+r*Math.cos(t),c[2]];};rod(b,p(j),p(j+1),thickness,col,opts);}}
 function plaque(b,p,w,h,d,c,rotY=0,opts=glass){b.box(p[0],p[1],p[2],w,h,d,c,{...opts,ry:rotY});}
 function tripod(b,c,height=1.72,radius=.28){const top=[c[0],height,c[2]],base=[c[0],.58,c[2]];rod(b,base,top,.055,BRONZE,metal);ring(b,[c[0],height+.02,c[2]],.28,1,BRASS,.022,metal);for(let j=0;j<3;j++){const t=2*Math.PI*j/3+.18;const foot=[c[0]+radius*Math.sin(t),.61,c[2]+radius*Math.cos(t)],brace=[c[0]+.48*Math.sin(t),height+.18,c[2]+.48*Math.cos(t)];rod(b,foot,brace,.024,BRONZE,metal);}};
 function uplightPair(b,c,aimY){if(typeof b.uplight==='function'){b.uplight([c[0]-.44,.59,c[2]+.16],[c[0],aimY,c[2]],'#ffcc91',5.2,24,1.08);b.uplight([c[0]+.44,.59,c[2]-.16],[c[0],aimY,c[2]],'#d8b1ff',5.1,25,.88);}if(typeof b.contact==='function')b.contact(c[0],.58,c[2],1.18,1.18,.48);}
 function plinths(b){for(const c of Object.values(centers)){b.cylinder(c[0],.11,c[2],1.18,1.08,.22,36,DARK,{material:'stone'});b.cylinder(c[0],.255,c[2],1.01,.89,.07,36,BRONZE,metal);b.cylinder(c[0],.40,c[2],.78,.62,.22,36,PLINTH,{material:'stone'});b.cylinder(c[0],.53,c[2],.60,.52,.06,36,BRONZE,metal);ring(b,[c[0],.58,c[2]],.50,1,GOLD,.026,metal);ring(b,[c[0],.32,c[2]],.94,1,LAV,.018,metal);uplightPair(b,c,c[1]-0.1);}}
 function fano(b){const c=centers.fano,a=state.angleF;tripod(b,c,1.82,.24);const hub=position([0,-.76,0],c,a);rod(b,[c[0],1.82,c[2]],hub,.034,BRONZE,metal);ring(b,[c[0],2.02,c[2]],.44,1,BRASS,.018,metal);
  const p=Array.from({length:7},(_,i)=>{let t=2*Math.PI*i/7;return position([1.15*Math.sin(t),1.05*Math.cos(t),.30],c,a);});
  const q=Array.from({length:7},(_,i)=>{let t=2*Math.PI*(i+.5)/7;return position([.88*Math.sin(t),.74*Math.cos(t),-.44],c,a);});
  for(let i=0;i<7;i++){const on=i===state.point;bead(b,p[i],on?.165:.125,on?GOLD:GLASS,on?glow:glass);const qOn=lines[i].includes(state.point);plaque(b,q[i],.22,.06,.22,qOn?AMBER:'#cab0ff',a*Math.PI/180,qOn?glow:glass);} 
  for(let j=0;j<7;j++)for(const i of lines[j]){const on=i===state.point;rod(b,p[i],q[j],on?.037:.018,on?GOLD:VIOLET,on?glow:metal);} 
  rod(b,hub,position([0,-1.44,0],c,a),.036,BRONZE,metal); 
  ring(b,c,1.48,2,BRONZE,.017,metal);ring(b,[c[0],c[1]+.02,c[2]],1.55,0,'#8f6add',.012,metal);
 }
 function sunflower(b){
  const c=centers.sunflower,a=state.angleS,p=v=>position(v,c,a),s=state.customSets||sets(state.exception);
  tripod(b,c,1.70,.26);
  const all=[...new Set(s.flat())].sort((a,b)=>a-b), core=all.filter(x=>s.every(v=>v.includes(x))), colors=['#c9a1ff','#e0a2d1','#aaa5e9'];
  const groups=s.map((_,i)=>{const q=2*Math.PI*i/3+.23;return p([.88*Math.sin(q),.88*Math.cos(q),-.10]);});
  const coords={}; const shared=all.filter(x=>!core.includes(x)&&s.filter(v=>v.includes(x)).length>1);
  core.forEach((x,i)=>{coords[x]=p([(i-(core.length-1)/2)*.29,0,.42]);});
  shared.forEach((x,i)=>{coords[x]=p([.64*Math.cos(i*2*Math.PI/Math.max(1,shared.length)),.60*Math.sin(i*2*Math.PI/Math.max(1,shared.length)),-.55]);});
  s.forEach((v,i)=>{const priv=v.filter(x=>s.filter(w=>w.includes(x)).length===1);const q=2*Math.PI*i/3+.23;priv.forEach((x,j)=>{const th=q+(j-(priv.length-1)/2)*.25;coords[x]=p([1.49*Math.sin(th),1.49*Math.cos(th),.22*Math.sin(j*2.2)]);});});
  const anchor=p([0,-.64,-.32]);rod(b,[c[0],1.70,c[2]],anchor,.046,BRONZE,metal);
  for(let i=0;i<3;i++){
   // Glass bosses are set nodes; spheres represent element identities only.
   const g=groups[i]; b.box(...g,.26,.26,.19,colors[i],glass);
   for(const x of s[i])rod(b,g,coords[x],core.includes(x)?.038:shared.includes(x)?.034:.024,core.includes(x)?GOLD:shared.includes(x)?PINK:colors[i],core.includes(x)||shared.includes(x)?glow:metal);
  }
  for(const x of all)bead(b,coords[x],core.includes(x)?.17:.13,core.includes(x)?GOLD:shared.includes(x)?PINK:GLASS,core.includes(x)||shared.includes(x)?glow:glass);
  ring(b,c,1.82,2,BRONZE,.023,metal);
 }
 function buildOutside(b){fano(b);sunflower(b);}
 function buildBook(b){const x=19,z=-14.8,y=u=>1.04+(u+.49)*.33+.045;const pt=(u,v,dy=0)=>[x+u,y(u)+dy,z+v];const paper='#e6d6b6',cover='#45305d';
  const panel=(u0,u1,v0,v1,dy,c)=>b.quad(pt(u0,v0,dy),pt(u0,v1,dy),pt(u1,v1,dy),pt(u1,v0,dy),c,{material:'paper'});
  panel(-.43,.43,-.57,.57,0,cover);
  if(state.bookAngle!==null && !state.book){panel(-.41,.41,-.54,.54,.045,paper);const a=state.bookAngle,hinge=(u,v)=>pt(u,-.55+(v+.55)*Math.cos(a),.094+(v+.55)*Math.sin(a));b.quad(hinge(-.43,-.57),hinge(-.43,.57),hinge(.43,.57),hinge(.43,-.57),cover,{material:'paper'});for(const u of [-.33,.33])rod(b,hinge(u,-.45),hinge(u,.45),.012,GOLD);return;}
  if(state.book){for(const s of [-1,1]){const l=s<0?-.54:.02,r=s<0?-.02:.54;panel(-.40,.40,l,r,.045,paper);for(let j=0;j<4;j++){const u=-.22+.12*j;rod(b,pt(u,l+.09,.052),pt(u,r-.09,.052),.009,'#776d85');}}rod(b,pt(-.42,0,.055),pt(.42,0,.055),.025,GOLD);} else {panel(-.41,.41,-.54,.54,.045,paper);panel(-.43,.43,-.57,.57,.094,cover);for(const v of [-.45,.45])rod(b,pt(-.33,v,.10),pt(.33,v,.10),.012,GOLD);for(const u of [-.33,.33])rod(b,pt(u,-.45,.10),pt(u,.45,.10),.012,GOLD);const q=pt(0,0,.11);bead(b,q,.055,GOLD);} }
 function change(p){Object.assign(state,p);if('exception' in p && !('customSets' in p))state.customSets=null;state.revision++;if(typeof document!=='undefined')document.dispatchEvent(new CustomEvent('danube-universe-change',{detail:p}));}
 const snapshot=()=>({...state,lines:lines.map(l=>l.slice()),sets:(state.customSets||sets(state.exception)).map(a=>a.slice()),pairs:[[0,1],[0,2],[1,2]].map(([i,j])=>intersects((state.customSets||sets(state.exception))[i],(state.customSets||sets(state.exception))[j]))});
 root.DanubeUniverse={state,lines,sets,intersects,centers,plinths,buildOutside,buildBook,change,snapshot};
})(typeof window==='undefined'?globalThis:window);
