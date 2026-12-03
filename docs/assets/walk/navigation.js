/* Eye-height, door and exhibit coordinates are in metres. +Y is up and north is -Z. */
(() => {
  'use strict';
  const EYE = 1.72;
  const HALF_PI = Math.PI / 2;
  const VIEWS = {
    outside: {name:'River promenade', x:10, z:31, yaw:-.42, pitch:.17},
    foyer: {name:'Grand Foyer', x:0, z:4.9, yaw:0, pitch:.11},
    garden: {name:'Sunflower Conservatory', side:-1, z:3, object:'worktable'},
    loom: {name:'Intersection Hall', side:-1, z:-11, object:'crossing board'},
    probability: {name:'Probability Salon', side:1, z:3, object:'Baskets'},
    observatory: {name:'River Observatory', side:1, z:-11, object:'sighting instrument'}
  };
  const WINGS = Object.keys(VIEWS).filter(key => VIEWS[key].side);
  const p = (x,z) => ({x,z});
  const bounds = {
    outside:[-30.5,30.5,10.37,37.5], foyer:[-7.61,7.61,-18.55,9.63],
    garden:[-24.5,-8.39,-2.56,8.55], loom:[-24.5,-8.39,-18.55,-3.44],
    probability:[8.39,24.5,-2.56,8.55], observatory:[8.39,24.5,-18.55,-3.44]
  };
  const dist = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);
  const inside = (x,z,b) => x>=b[0] && x<=b[1] && z>=b[2] && z<=b[3];
  const clamp = (value,min,max) => Math.max(min, Math.min(max,value));
  const angleDelta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const box = (x,z,hw,hd) => [x-hw,x+hw,z-hd,z+hd];
  const obstacles = Object.fromEntries(Object.keys(VIEWS).map(zone => [zone,[]]));
  for (const side of [-1,1]) {
    obstacles.outside.push(box(side*3.48,14.42,.55,.55),box(side*19.5,15.35,.64,.64));
    for(const x of [4.48,12.45,21.4]) obstacles.outside.push(box(side*x,11.85,.94,.94));
  }
  for(const x of [-11.4,12.8]) obstacles.outside.push(box(x,16.33,1.4,.61));
  for(const z of [17.4,34.8]) obstacles.outside.push(box(-30.92,z,.64,.64));
  for (const x of [-5.6,5.6]) {
    for (const z of [8.4,-3.9,-17.5]) obstacles.foyer.push(box(x,z,.76,.76));
  }
  for (const key of WINGS) {
    const {side,z} = VIEWS[key];
    obstacles[key].push(box(side*19,z,1.85,1.9),box(side*19,z-3.8,1.08,1.08));
    // The far wall contains fixed shelving, instrument cabinets and the viewing platform.
    obstacles[key].push(box(side*24,z,1.58,10));
  }
  // Conservative footprints for the new mounted sculptures.
  obstacles.outside.push(box(2.8,20.7,1.24,1.24),box(10.5,20.8,1.24,1.24));
  const gates = {entry:{sideA:'outside',sideB:'foyer',a:p(0,13.25),b:p(0,7.55)}};
  for (const key of WINGS) {
    const {side,z}=VIEWS[key];
    gates[key]={sideA:'foyer',sideB:key,a:p(side*6.05,z),b:p(side*10.3,z)};
  }
  function zoneAt(x,z) {
    if(z>=10) return 'outside';
    if(x<=-8) return z>=-3 ? 'garden' : 'loom';
    if(x>=8) return z>=-3 ? 'probability' : 'observatory';
    return 'foyer';
  }
  function inGateway(x,z,key) {
    if(key==='entry') return Math.abs(x)<1.32 && Math.abs(z-10)<.71;
    const room=VIEWS[key];
    return Math.abs(z-room.z)<1.22 && Math.abs(x-room.side*8)<.73;
  }
  function canStand(x,z,opened) {
    const zone=zoneAt(x,z);
    if(obstacles[zone].some(b=>inside(x,z,b))) return false;
    return inside(x,z,bounds[zone]) || Object.keys(gates).some(key=>opened[key]>.75 && inGateway(x,z,key));
  }
  function intersectsSegment(a,b,rect) {
    let lo=0, hi=1;
    for(const [d,v,min,max] of [[b.x-a.x,a.x,rect[0],rect[1]],[b.z-a.z,a.z,rect[2],rect[3]]]) {
      if(Math.abs(d)<1e-9) { if(v<min || v>max) return false; }
      else {
        const s=(min-v)/d, t=(max-v)/d;
        lo=Math.max(lo,Math.min(s,t)); hi=Math.min(hi,Math.max(s,t));
        if(lo>hi) return false;
      }
    }
    return true;
  }
  // Shortest visibility path around the expanded footprints. No global navmesh download.
  function pathWithin(zone,from,to) {
    const rects=obstacles[zone];
    const clear=(a,b)=>!rects.some(r=>intersectsSegment(a,b,r));
    if(rects.some(r=>inside(to.x,to.z,r)) || !inside(to.x,to.z,bounds[zone])) return null;
    if(clear(from,to)) return [to];
    const nodes=[from,to];
    for(const r of rects) {
      for(const x of [r[0]-.08,r[1]+.08]) for(const z of [r[2]-.08,r[3]+.08]) {
        if(inside(x,z,bounds[zone])&&!rects.some(q=>inside(x,z,q))) nodes.push(p(x,z));
      }
    }
    const costs=nodes.map(()=>Infinity), prev=nodes.map(()=>-1), seen=new Set();
    costs[0]=0;
    for(let step=0;step<nodes.length;step++) {
      let idx=-1;
      for(let i=0;i<nodes.length;i++) if(!seen.has(i)&&(idx<0||costs[i]<costs[idx])) idx=i;
      if(idx<0||!Number.isFinite(costs[idx])) return null;
      if(idx===1) break;
      seen.add(idx);
      for(let j=0;j<nodes.length;j++) {
        if(seen.has(j)||!clear(nodes[idx],nodes[j])) continue;
        const cost=costs[idx]+dist(nodes[idx],nodes[j]);
        if(cost<costs[j]) { costs[j]=cost;prev[j]=idx; }
      }
    }
    if(prev[1]<0) return null;
    const points=[];
    for(let i=1;i!==0;i=prev[i]) points.unshift(nodes[i]);
    return points;
  }
  function exhibit(room,kind) {
    const r=VIEWS[room], shelf=kind==='shelf';
    return {room, kind, label:shelf?'Read the collection shelf':'Inspect the '+r.object,
      x:r.side*19, y:shelf?1.45:1.25, z:r.z-(shelf?3.8:0), width:shelf?.95:1.57, height:shelf?2.15:2.42, depth:shelf?.9:1.63};
  }
  function gateTarget(key,room) {
    const g=gates[key], r=VIEWS[key], dest=g.sideA===room?g.sideB:g.sideA;
    return {kind:'door',key, destination:dest, room,
      label:key==='entry'?(dest==='foyer'?'Enter the Grand Foyer':'Return to the promenade'):(dest==='foyer'?'Return to the Grand Foyer':'Enter '+VIEWS[dest].name),
      x:key==='entry'?0:r.side*8,y:1.55,z:key==='entry'?10:r.z,
      width:key==='entry'?1.72:.4,height:3.35,depth:key==='entry'?.4:1.65};
  }
  function rayBox(origin,direction,t) {
    let near=0,far=Infinity;
    const half=[t.width,t.height/2,t.depth], center=[t.x,t.height/2,t.z];
    for(let i=0;i<3;i++) {
      const low=center[i]-half[i], high=center[i]+half[i], o=origin[i], d=direction[i];
      if(Math.abs(d)<1e-8) { if(o<low || o>high) return Infinity; }
      else {
        const a=(low-o)/d,b=(high-o)/d;
        near=Math.max(near,Math.min(a,b)); far=Math.min(far,Math.max(a,b));
        if(near>far) return Infinity;
      }
    }
    return near;
  }
  window.DanubeWalk=function(canvas,renderer,callbacks={}) {
    const camera={x:10,y:2.3,z:31,yaw:-.42,pitch:.17,fov:58};
    const doors={entryLeft:{pivot:[-1.7,0,10],angle:0},entryRight:{pivot:[1.7,0,10],angle:0}};
    for(const key of WINGS) doors[key+'Door']={pivot:[VIEWS[key].side*8,0,VIEWS[key].z-1.6],angle:0};
    const progress={},wantsOpen={};
    for(const key of Object.keys(gates)) {progress[key]=0;wantsOpen[key]=false;}
    const listeners=[];
    const add=(el,event,handler,opts)=>{if(el){el.addEventListener(event,handler,opts); listeners.push(()=>el.removeEventListener(event,handler,opts));}};
    const keys=new Set();
    const stick=document.getElementById('walk-stick'), action=document.getElementById('walk-interact');
    let route=null,paused=false,reduced=false,drag=null,thumb=null,stickX=0,stickY=0;
    let current='',currentFocus=null,eyeTarget=2.3,hoverKey='';
    const notify=message=>callbacks.onMessage?.(message);
    const room=()=>zoneAt(camera.x,camera.z);
    const forward=()=>[Math.sin(camera.yaw)*Math.cos(camera.pitch),Math.sin(camera.pitch),-Math.cos(camera.yaw)*Math.cos(camera.pitch)];
    const pointCamera = (yaw,pitch,amount) => {
      camera.yaw+=angleDelta(camera.yaw,yaw)*amount;
      camera.pitch+=((pitch??0)-camera.pitch)*amount;
    };
    function targets() {
      const key=room(),list=[];
      for(const [slug,g] of Object.entries(gates)) {
        if((g.sideA===key||g.sideB===key)&&!(slug==='observatory'&&key==='foyer')) list.push(gateTarget(slug,key));
      }
      if(['garden','loom','probability'].includes(key)) list.push(exhibit(key,'exhibit'),exhibit(key,'shelf'));
      if(key==='outside') for(const [name,c] of Object.entries(window.DanubeUniverse?.centers||{})) list.push({kind:'universe',key:name,label:name==='fano'?'Fano plane':'Sunflower',x:c[0],y:c[1],z:c[2],width:1.6,height:4.9,depth:1.1});
      return list;
    }
    function pick(origin,direction) {
      let best=null,closest=60;
      for(const target of targets()) {
        const t=rayBox(origin,direction,target);
        if(t<closest) {best=target;closest=t;}
      }
      return best;
    }
    function focusTarget() {
      const key=room(), items=targets(), hit=pick([camera.x,camera.y,camera.z],forward());
      if(hit) return hit;
      if(key==='outside') return items[0];
      if(WINGS.includes(key)) {
        const gate=items.find(v=>v.kind==='door');
        const approachX=VIEWS[key].side*(camera.x-gate.x);
        const dx=Math.sin(camera.yaw), facingGate=dx*VIEWS[key].side<-.30;
        if(approachX<2.75&&facingGate) return gate;
        const entries=items.filter(v=>v.kind!=='door');
        return entries.sort((a,b)=>dist(camera,a)-dist(camera,b))[0];
      }
      const inward=items.filter(t=>t.destination!=='outside');
      const score=t=>{
        const dx=t.x-camera.x,dz=t.z-camera.z,l=Math.hypot(dx,dz);
        return l-6*(dx*Math.sin(camera.yaw)-dz*Math.cos(camera.yaw))/Math.max(l,.1);
      };
      if(camera.z>7.2&&Math.cos(camera.yaw)<-.25) return items.find(t=>t.key==='entry');
      return inward.sort((a,b)=>score(a)-score(b))[0];
    }
    function emit() {
      const key=room();
      currentFocus=focusTarget();
      const label=route?'Stop walking':currentFocus?.label||'Explore';
      const signature=[key,label,route?.dest||'',Boolean(route)].join('|');
      if(signature!==current) {
        current=signature;
        if(action) action.setAttribute('aria-label',label);
        callbacks.onChange?.({room:key,focus:label,focusKind:route?'stop':currentFocus?.kind||null,
          object:currentFocus?.kind||null,walking:Boolean(route),destination:route?.dest||null});
      }
    }
    function openGate(key) {
      wantsOpen[key]=true;
      if(reduced) {progress[key]=1;applyDoors();}
    }
    function applyDoors() {
      const eased=key=>{const t=progress[key];return t*t*(3-2*t)*1.53;};
      doors.entryLeft.angle=eased('entry'); doors.entryRight.angle=-eased('entry');
      for(const key of WINGS) doors[key+'Door'].angle=VIEWS[key].side*eased(key);
    }
    function cancel() {route=null;emit();}
    function move(dx,dz) {
      const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
      for(let i=0;i<n;i++) {
        const nx=camera.x+dx/n, nz=camera.z+dz/n;
        if(canStand(nx,nz,progress)) {camera.x=nx;camera.z=nz;}
        else {
          if(canStand(nx,camera.z,progress)) camera.x=nx;
          if(canStand(camera.x,nz,progress)) camera.z=nz;
        }
      }
    }
    function stopAtRoom(key) {
      const r=VIEWS[key];
      return WINGS.includes(key)?{x:r.side*14.9,z:r.z,yaw:r.side*HALF_PI,pitch:-.09}
        :{x:r.x,z:r.z,yaw:r.yaw,pitch:r.pitch};
    }
    function makeRoute(dest,end,done) {
      if(paused||!VIEWS[dest]) return false;
      let zone=room(),from=p(camera.x,camera.z);
      const steps=[];
      const leg=to=>{
        const next=pathWithin(zone,from,to); if(!next) return false;
        for(const v of next) if(dist(from,v)>.03) {steps.push({point:v});from=v;}
        return true;
      };
      const cross=key=>{
        const g=gates[key],normal=zone===g.sideA;
        const approach=normal?g.a:g.b,arrival=normal?g.b:g.a;
        if(!leg(approach)) return false;
        steps.push({gate:key,point:arrival});from=arrival;zone=normal?g.sideB:g.sideA;
        return true;
      };
      if(zone!==dest && zone!=='foyer'&&!cross(zone==='outside'?'entry':zone)) return false;
      if(zone!==dest && !cross(dest==='outside'?'entry':dest)) return false;
      if(!leg(end)) {notify('Choose a clear part of the floor.');return false;}
      route={steps,dest,end,done}; eyeTarget=EYE; callbacks.onRoute?.(dest);
      if(reduced) {
        for(const step of steps) if(step.gate) openGate(step.gate);
        camera.x=end.x; camera.z=end.z;camera.y=EYE;
        if(end.yaw!=null) pointCamera(end.yaw,end.pitch,1);
        route=null;emit();done?.();
      } else emit();
      return true;
    }
    const go=key=>VIEWS[key]?makeRoute(key,stopAtRoom(key)):false;
    const universeViews={fano:{x:2.8,z:25.1,yaw:0,pitch:.28},sunflower:{x:10.5,z:25.4,yaw:0,pitch:.24},book:{x:15.35,z:-14.8,yaw:HALF_PI,pitch:-.10}};
    function sculptureView(key){const v=universeViews[key];if(!v)return null;return key!=='book'&&canvas.clientWidth/canvas.clientHeight<.78?{...v,z:key==='fano'?29.3:29.7,pitch:-.025}:v;}
    function destination(key,kind='room') {
      if(kind==='room'&&VIEWS[key]&&key!=='observatory')return {room:key,...stopAtRoom(key),y:key==='outside'?2.3:EYE};
      if(kind==='universe'&&universeViews[key]&&key!=='book')return {room:key==='book'?'observatory':'outside',...sculptureView(key),y:EYE};
      if((kind==='exhibit'||kind==='shelf')&&WINGS.includes(key)&&key!=='observatory'){const t=exhibit(key,kind);return {room:key,x:VIEWS[key].side*15.35,z:t.z,yaw:VIEWS[key].side*HALF_PI,pitch:-.10,y:EYE};}
      return null;
    }
    function restorePose(pose){route=null;clearInput();Object.assign(camera,pose);eyeTarget=camera.y;emit();}
    function teleport(key,kind='room'){
      const pose=destination(key,kind);if(!pose||zoneAt(pose.x,pose.z)!==pose.room||!canStand(pose.x,pose.z,progress))return false;
      const {room:roomKey,...position}=pose;restorePose({...position,fov:camera.fov});return true;
    }
    function sculpture(){return false;}
    function universe(key){const view=sculptureView(key);return view?makeRoute(key==='book'?'observatory':'outside',view,()=>callbacks.onUniverse?.(key)):false;}
    function inspect(kind='exhibit') {
      if(paused||!['garden','loom','probability'].includes(room())||!['exhibit','shelf'].includes(kind)) return false;
      const key=room(),t=exhibit(key,kind);
      const done=()=>callbacks.onInspect?.(key,kind);
      if(dist(camera,t)<4.65) {route=null;emit();done();return true;}
      return makeRoute(key,{x:VIEWS[key].side*15.35,z:t.z,yaw:VIEWS[key].side*HALF_PI,pitch:-.10},done);
    }
    function activate(t) {
      if(t?.kind==='door') return go(t.destination);
      if(t?.kind==='universe') return universe(t.key);
      if(t?.kind==='exhibit'||t?.kind==='shelf') return inspect(t.kind);
      return false;
    }
    function interact() {
      if(paused) return false;
      if(route) {cancel();return true;}
      return activate(focusTarget());
    }
    function tickRoute(dt) {
      const walk=route,step=walk.steps[0];
      if(!step) {
        if(walk.end.yaw!=null) {
          pointCamera(walk.end.yaw,walk.end.pitch,1-Math.exp(-dt*6.8));
          if(Math.abs(angleDelta(camera.yaw,walk.end.yaw))>.023 || Math.abs(camera.pitch-walk.end.pitch)>.018) return;
        }
        route=null;emit();walk.done?.();return;
      }
      if(step.gate) openGate(step.gate);
      const to=step.point,dx=to.x-camera.x,dz=to.z-camera.z,d=Math.hypot(dx,dz);
      if(d<.05) {camera.x=to.x;camera.z=to.z;walk.steps.shift();return;}
      const yaw=Math.atan2(dx,-dz);
      pointCamera(yaw,room()==='outside'?.035:.012,1-Math.exp(-dt*5.4));
      if(step.gate && progress[step.gate]<.80) return;
      const speed=room()==='outside'?5.25:3.8, distance=Math.min(d,speed*dt);
      const bx=camera.x,bz=camera.z;
      move(dx/d*distance,dz/d*distance);
      if(dist(camera,p(bx,bz))<distance*.12 && distance>.015) {cancel(); notify('The path is blocked. Choose another floor point or passage.');}
    }
    function step(seconds) {
      if(paused) return;
      const duration=clamp(Number(seconds)||0,0,.32);
      const count=Math.max(1,Math.ceil(duration/.035)), dt=duration/count;
      for(let i=0;i<count;i++) {
        let changing=false;
        for(const key of Object.keys(gates)) if(wantsOpen[key]&&progress[key]<1) {
          progress[key]=Math.min(1,progress[key]+dt*1.45);changing=true;
        }
        if(changing) applyDoors();
        const turn=Number(keys.has('arrowright'))-Number(keys.has('arrowleft'));
        const fw=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown'))-stickY;
        const side=Number(keys.has('d'))-Number(keys.has('a'))+stickX;
        const tilt=Number(keys.has('pageup'))-Number(keys.has('pagedown'));
        if(turn||fw||side||tilt) {
          if(route) cancel();
          eyeTarget=EYE;
          camera.yaw+=turn*dt*1.72;
          camera.pitch=clamp(camera.pitch+tilt*dt*1.12,-1.16,1.12);
          const speed=(keys.has('shift')?4.6:3.05)*dt/Math.max(1,Math.hypot(fw,side));
          move((Math.sin(camera.yaw)*fw+Math.cos(camera.yaw)*side)*speed,
               (-Math.cos(camera.yaw)*fw+Math.sin(camera.yaw)*side)*speed);
        } else if(route) tickRoute(dt);
        camera.y+=(eyeTarget-camera.y)*(1-Math.exp(-dt*2.6));
        if(paused) break;
      }
      emit();
    }
    function rayAt(event) {
      const rect=canvas.getBoundingClientRect();
      return renderer.rayFromScreen(event.clientX-rect.left,event.clientY-rect.top,camera);
    }
    function clickScene(event) {
      if(paused) return;
      const ray=rayAt(event);if(!ray) return;
      const hit=pick(ray.origin,ray.direction);
      if(hit) {activate(hit);return;}
      if(ray.direction[1]>=-.015) return;
      const scale=-ray.origin[1]/ray.direction[1];
      const end=p(ray.origin[0]+scale*ray.direction[0], ray.origin[2]+scale*ray.direction[2]);
      if(zoneAt(end.x,end.z)!==room()||!inside(end.x,end.z,bounds[room()])) return;
      makeRoute(room(),end);
    }
    const kb=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','shift','pageup','pagedown','e']);
    function isEditing(event) {
      return event.target?.closest?.('input,select,textarea,[contenteditable="true"],dialog[open],[role="dialog"]');
    }
    add(window,'keydown',event=>{
      const key=event.key.toLowerCase();
      if(paused||event.defaultPrevented||event.altKey||event.metaKey||event.ctrlKey||isEditing(event)||!kb.has(key)) return;
      if(key==='shift') {keys.add(key);return;}
      event.preventDefault();
      if(key==='e') {if(!event.repeat) interact();}
      else keys.add(key);
    });
    add(window,'keyup',event=>keys.delete(event.key.toLowerCase()));
    function resetStick() {
      thumb=null;stickX=stickY=0;
      if(stick) {stick.style.setProperty('--stick-x','0px');stick.style.setProperty('--stick-y','0px');}
    }
    function clearInput() {keys.clear();drag=null;resetStick();canvas.classList.remove('is-looking');}
    add(window,'blur',clearInput);
    add(document,'visibilitychange',()=>{if(document.hidden) clearInput();});
    add(canvas,'pointerdown',event=>{
      if(paused||drag||event.button!==0) return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,held:false};
      canvas.focus({preventScroll:true});canvas.setPointerCapture?.(event.pointerId);
    });
    add(canvas,'pointermove',event=>{
      if(paused) return;
      if(!drag && event.pointerType==='mouse') {
        const ray=rayAt(event);
        const hovered=ray&&pick(ray.origin,ray.direction);
        const key=hovered?.label||'';
        if(key!==hoverKey) {canvas.style.cursor=hovered?'pointer':'grab';hoverKey=key;}
        return;
      }
      if(!drag||drag.id!==event.pointerId) return;
      if(!drag.held&&Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY)>(event.pointerType==='touch'?7:4)) {
        drag.held=true; if(route) cancel(); canvas.classList.add('is-looking');
      }
      if(drag.held) {
        const sens=event.pointerType==='touch'?.0055:.0038;
        camera.yaw+=(event.clientX-drag.x)*sens;
        camera.pitch=clamp(camera.pitch-(event.clientY-drag.y)*sens,-1.16,1.12);
      }
      drag.x=event.clientX;drag.y=event.clientY;
    });
    add(canvas,'pointerup',event=>{
      if(drag?.id!==event.pointerId) return;
      const click=!drag.held;
      drag=null;canvas.classList.remove('is-looking');
      if(canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      if(click) clickScene(event);
    });
    const endDrag=event=>{if(drag?.id===event.pointerId){drag=null;canvas.classList.remove('is-looking');}};
    add(canvas,'pointercancel',endDrag);add(canvas,'lostpointercapture',endDrag);
    function positionStick(event) {
      const rect=stick.getBoundingClientRect();
      const radius=Math.max(10,Math.min(rect.width,rect.height)*.35);
      const x=(event.clientX-rect.left-rect.width/2)/radius,y=(event.clientY-rect.top-rect.height/2)/radius;
      const factor=Math.max(1,Math.hypot(x,y));
      stickX=x/factor;stickY=y/factor;
      stick.style.setProperty('--stick-x',(stickX*radius)+'px');stick.style.setProperty('--stick-y',(stickY*radius)+'px');
    }
    add(stick,'pointerdown',event=>{
      if(paused||thumb!==null) return;
      event.preventDefault();thumb=event.pointerId;stick.setPointerCapture?.(thumb);positionStick(event);
    });
    add(stick,'pointermove',event=>{if(thumb===event.pointerId) positionStick(event);});
    for(const name of ['pointerup','pointercancel','lostpointercapture']) add(stick,name,event=>{if(thumb===event.pointerId) resetStick();});
    add(action,'click',interact);
    function getState() {
      return {room:room(),camera:{...camera},doors:Object.fromEntries(Object.entries(doors).map(([k,v])=>[k,v.angle])),
        focus:currentFocus?.label??'',walking:Boolean(route),destination:route?.dest??null,paused,reduced};
    }
    emit();
    return {camera,doors,step,go,sculpture,universe,inspect,interact,getState,teleport,destination,restorePose,
      setPaused(value) {paused=Boolean(value);if(paused) clearInput();emit();},
      setReduced(value) {reduced=Boolean(value);},
      dispose() {clearInput();for(const off of listeners) off();}
    };
  };
})();
