/* Coordinates the WebGL walk, the scene's placards and the reading desk. */
(() => {
  'use strict';
  const id = value => document.getElementById(value);
  let canvas = id('walk-canvas');
  const stage = id('walk-stage');
  const fallback = id('walk-fallback');
  const dialog = id('walk-dialog');
  const resources = id('walk-assets');
  const routeMenu = id('walk-route');
  const controlsMenu = id('walk-controls');
  const markers = id('walk-markers');
  const gaussian = id('walk-gaussian') || document.querySelector('a.gaussian');
  function openGaussian() {
    if (!gaussian) return;
    // The single-file edition routes native link activations in its parent.
    if (gaussian.hasAttribute('data-sw-route')) gaussian.click();
    else location.replace(gaussian.href);
  }
  if (!canvas || !stage || !resources || typeof window.requestAnimationFrame !== 'function') {
    openGaussian();
    return;
  }
  const media = query => window.matchMedia?.(query) || {matches:false};
  const motion = media('(prefers-reduced-motion: reduce)');
  const reduced = id('walk-reduced');
  reduced.checked = motion.matches;
  const roomInfo = {
    outside: ['River terrace', 'Danube riverfront', 'Follow your curiosity.'],
    foyer: ['Grand Foyer', 'River level', 'Choose a door.'],
    garden: ['Sunflower Conservatory', 'West court', 'What can you make?' ],
    loom: ['Intersection Hall', 'West wing', 'Can two clubs avoid each other?'],
    probability: ['Probability Salon', 'East wing', 'How much can two baskets share?'],
    observatory: ['', '', '']
  };
  const doors = {garden:[-8,2.15,3], loom:[-8,2.15,-11], probability:[8,2.15,3], observatory:[8,2.15,-11]};
  const objectNames = {garden:'Mathematical worktable',loom:'Two clubs' ,probability:'Baskets',observatory:''};
  const loaded = new Set(), images = new Map(), scripts = new Map();
  let backend = '', renderer, walk, state, paused = false, frame = 0, previous = 0;
  let lastDraw = -1000, frameCount = 0, low = false, automatic = false, slowTime = 0;
  let pinList = [], roomReady = false, roomLoad, panelReturn = null, lastCam = '';
  let epoch=0, loadingTimer=0, waitForRooms=0, roomFailedAt=0, pendingDestination=null;
  let pointer=null, failed=false, noticeTimer=0;
  let stablePose='', stableSince=0, stillDrawn=false;
  let cosmic=false, jumping=false, returnPose=null, bookToken=0;
  const objectPoses=new Map();
  const arrivalPose={x:10,y:2.3,z:31,yaw:-.42,pitch:.17,fov:58};
  const figures = {coinNeedle:{pivot:[18.6,1.10,3],angle:0},loomShuttle:{pivot:[-18.1,1.25,-11],angle:0}};
  function message(value,notice=false) {
    const status=id('walk-status');
    clearTimeout(noticeTimer);
    if(status.textContent!==value) status.textContent=value;
    if(notice) {
      status.dataset.notice='true';
      noticeTimer=setTimeout(()=>delete status.dataset.notice,5000);
    } else delete status.dataset.notice;
  }
  function requestScript(ref) {
    if (!ref) return Promise.reject(new Error('Missing local scene script'));
    if (!scripts.has(ref)) {
      scripts.set(ref, new Promise((resolve,reject) => {
        const script = document.createElement('script');
        const timer=setTimeout(fail,15000);
        function fail() {
          clearTimeout(timer);
          script.onload=script.onerror=null;
          script.remove();scripts.delete(ref);
          reject(new Error('Local scene script could not load'));
        }
        script.onload = () => {clearTimeout(timer);resolve();};
        script.onerror = fail;
        script.src = ref;
        document.head.append(script);
      }));
    }
    return scripts.get(ref);
  }
  function printFor(key) {
    if (images.has(key)) return;
    const src = resources.querySelector('[data-print="' + key + '"]')?.dataset.localSrc;
    if (!src) return;
    const image = new Image();
    const active = renderer;
    images.set(key,image);
    image.onload = () => {
      if (renderer !== active || !renderer) return;
      try { renderer.setArtwork(key,image); lastCam=''; }
      catch { /* Local file restrictions can leave the print untextured. */ }
    };
    image.src = src;
  }
  function add(key) {
    if (!renderer || loaded.has(key) || !window.DanubeRooms) return;
    renderer.addZone(key,window.DanubeRooms[key]);
    loaded.add(key);
    printFor(key);
    lastCam = '';
  }
  function loadRooms(force=false) {
    if (roomLoad) return roomLoad;
    if (!renderer || (!force && Date.now()-roomFailedAt<10000)) return Promise.resolve(false);
    const active=renderer;
    roomLoad = (window.DanubeRooms ? Promise.resolve() : requestScript(resources.dataset.roomsScript)).then(() => {
      if (renderer!==active) return false;
      if (!window.DanubeRooms?.foyer) throw new Error('Missing room geometry');
      add('foyer');
      roomReady = true;
      if (state && doors[state.room]) add(state.room);
      return true;
    }).catch(() => {
      if(renderer===active) {
        roomLoad = null;roomFailedAt=Date.now();
        message('A room could not load. Choose it in the room guide to try again, or open Gaussian mode.',true);
      }
      return false;
    });
    return roomLoad;
  }
  function prepareGallery(key) {
    const active=renderer;
    return loadRooms(true).then(ok => {
      if (!ok || active!==renderer) return false;
      try {if (doors[key]) add(key);return true;}
      catch {recover(backend);return false;}
    });
  }
  async function jump(key,kind='room',after=null){
    if(jumping||cosmic||dialog.open||key==='observatory'||key==='book')return false;
    closeMenus();if(!walk){if(kind==='room')pendingDestination=key;return false;}
    const controller=walk,target=walk.destination(key,kind);if(!target)return false;
    jumping=true;objectPoses.clear();universePanel.open=false;universePanel.hidden=true;walk.setPaused(true);
    const veil=id('world-veil'), animate=!reduced.checked;
    try{
      if(animate){veil.classList.add('active');await new Promise(r=>setTimeout(r,150));}
      if(target.room!=='outside'&&!await prepareGallery(target.room))return false;
      if(walk!==controller||!walk.teleport(key,kind))return false;
      previous=0;lastCam='';lastDraw=-1000;resumeMovingDetail();
      draw(0);updatePins();canvas.focus({preventScroll:true});
      veil.classList.remove('active');if(animate)await new Promise(r=>setTimeout(r,160));
      after?.();return true;
    }finally{jumping=false;veil.classList.remove('active');if(walk)walk.setPaused(paused||dialog.open||routeMenu.open||controlsMenu.open);}
  }
  async function guide(key){return jump(key);}
  const universePanel=id('universe-controls');
  let universeFocus='fano';
  function refreshUniverse(){const U=window.DanubeUniverse,s=U.snapshot();if(!universePanel)return;
    id('u-fano').hidden=universeFocus!=='fano';id('u-sunflower').hidden=universeFocus!=='sunflower';
    id('u-title').textContent=universeFocus==='fano'?'Fano plane':'Sunflower';
    id('u-point').value=s.point;id('u-angle-f').value=s.angleF;id('u-angle-s').value=s.angleS;id('u-exception').checked=s.exception;
    const incident=s.lines.map((l,i)=>l.includes(s.point)?'L'+i+' = {'+l.join(', ')+'}':null).filter(Boolean);
    id('u-incidence').textContent='Point '+s.point+' lies on '+incident.join('; ')+'. Exactly three lines.';
    id('u-sets').textContent=s.sets.map((v,i)=>'ABC'[i]+' = {'+v.join(', ')+'}').join(' · ');
    const equal=s.pairs.every(p=>JSON.stringify([...p].sort())===JSON.stringify([...s.pairs[0]].sort()));const distinct=new Set(s.sets.map(a=>JSON.stringify([...a].sort()))).size===3;id('u-pairs').textContent=['A ∩ B','A ∩ C','B ∩ C'].map((v,i)=>v+' = {'+s.pairs[i].join(', ')+'}').join(' · ')+(equal&&distinct?' — A sunflower with core {'+s.pairs[0].join(', ')+'}.':' — Not a sunflower.');
  }
  function openUniverse(key){if(key==='book')return;
    objectPoses.set(universePanel,{...walk.camera});universeFocus=key;refreshUniverse();universePanel.hidden=false;universePanel.open=true;id(key==='fano'?'u-point':'u-exception').focus({preventScroll:true});}
  async function guideUniverse(key){return jump(key,'universe',()=>openUniverse(key));}
  for(const b of document.querySelectorAll('[data-world-go]'))b.addEventListener('click',()=>{
    const room=b.dataset.worldRoom,kind=b.dataset.worldGo;
    jump(room,kind==='shelf'?'shelf':'exhibit',()=>inspect(room,kind));
  });
  for(const b of document.querySelectorAll('[data-universe-go]'))b.addEventListener('click',()=>guideUniverse(b.dataset.universeGo));
  id('u-point').addEventListener('change',e=>window.DanubeUniverse.change({point:+e.target.value}));
  for(const [id0,key] of [['u-angle-f','angleF'],['u-angle-s','angleS']])id(id0).addEventListener('change',e=>window.DanubeUniverse.change({[key]:+e.target.value}));
  id('u-exception').addEventListener('change',e=>window.DanubeUniverse.change({exception:e.target.checked}));
  let universeDirty=false;
  document.addEventListener('danube-universe-change',e=>{refreshUniverse();if(!renderer)return;const keys=Object.keys(e.detail||{});if(keys.some(k=>!['book','bookAngle'].includes(k))){universeDirty=true;if(state?.room==='outside'&&!dialog.open){renderer.setSculpture('outside',window.DanubeUniverse.buildOutside,'universe');universeDirty=false;lastCam='';if(walk)draw(0);}}if(keys.some(k=>['book','bookAngle'].includes(k))&&loaded.has('observatory'))renderer.setSculpture('observatory',window.DanubeUniverse.buildBook,'book');});
  refreshUniverse();
  function closeMenus() {routeMenu.open = false; controlsMenu.open = false;}
  function usePin(point,label,key,action) {
    const button = document.createElement('button');
    button.type = 'button';button.className = 'walk-pin';button.dataset.pinKey = key;
    button.hidden=true;
    const dot = document.createElement('span');dot.className = 'dot';dot.ariaHidden = 'true';dot.textContent = '+';
    const text = document.createElement('span');text.className = 'pin-label';text.textContent = label;
    button.append(dot,text);
    button.addEventListener('click',action);
    id('walk-pins').append(button);
    pinList.push({point,button});
  }
  function pinsFor(key) {
    id('walk-pins').replaceChildren();
    pinList = [];
    if (key === 'outside') {
      usePin([0,2.65,10.3],'Entrance','entry',() => walk?.go('foyer'));
      usePin([2.8,3.15,20.7],'Fano plane','fano',()=>guideUniverse('fano'));
      usePin([10.5,2.9,20.8],'Sunflower','sunflower',()=>guideUniverse('sunflower'));
    } else if (key === 'foyer') {
      Object.entries(doors).filter(([room])=>room!=='observatory').forEach(([room,point]) => usePin(point,roomInfo[room][0],room,() => walk?.go(room)));
      usePin([0,2.65,9.7],'River terrace','exit',() => walk?.go('outside'));
    } else {
      const [dx,,z] = doors[key], side = Math.sign(dx);
      if(['garden','loom','probability'].includes(key))usePin([side*18.1,1.60,z],objectNames[key],'exhibit',() => walk.inspect('exhibit'));
      if(key!=='observatory')usePin([side*19,1.4,z-3.8],'Reading desk','shelf',() => walk.inspect('shelf'));
      usePin(doors[key],'Grand Foyer','return',() => walk?.go('foyer'));
    }
  }
  function updatePins() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    let nearby = false;
    for (const {point,button} of pinList) {
      const p = renderer.project(point,walk.camera);
      const close = Math.hypot(point[0]-walk.camera.x,point[2]-walk.camera.z)<5.2;
      nearby ||= close;
      const hovered = pointer && Math.hypot(p.x-pointer.x,p.y-pointer.y)<34;
      const hidden = p.depth < .7 || p.x < 18 || p.x > w-22 || p.y < 20 || p.y > h-46 || state.walking ||
        !(close || ['fano','sunflower','exhibit','shelf'].includes(button.dataset.pinKey) || markers?.checked || hovered || document.activeElement===button);
      button.hidden = hidden;
      if (hidden) continue;
      const x = Math.max(2, Math.min(w - button.offsetWidth - 4, p.x-14));
      button.style.transform = 'translate('+Math.round(x)+'px,'+Math.round(p.y-21)+'px)';
    }
    id('walk-interact').hidden=!(state.walking || state.focusKind && (nearby || markers?.checked));
  }
  function change(next) {
    const different = !state || next.room !== state.room;
    state = next;
    const key = next.room;
    if (different) {
      if(key!=='outside')universePanel.hidden=true;
      renderer?.setSculpture(key,null);
      const [name,location,deck] = roomInfo[key];
      id('walk-title').textContent=name;id('walk-address').textContent=location;id('walk-deck').textContent=deck;
      id('walk-go-label').textContent=key === 'outside' ? 'Enter the Grand Foyer' : key === 'foyer' ? 'Visit the Conservatory' : 'Walk to the foyer';
      id('walk-visit-exhibit').hidden = true;id('walk-visit-shelf').hidden = true;
      for (const button of routeMenu.querySelectorAll('[data-go]')) {
        if (button.dataset.go === key) button.setAttribute('aria-current','location');
        else button.removeAttribute('aria-current');
      }
      pinsFor(key);
      if (doors[key]) prepareGallery(key);
      message('');
    }
    const action = id('walk-interact');
    action.querySelector('span').textContent = next.focus;
    updatePinsIfReady();
  }
  function updatePinsIfReady() {if(walk && renderer) updatePins();}
  function resumeMovingDetail() {
    if(backend!=='compatibility') return;
    stablePose='';stableSince=0;
    if(stillDrawn) {stillDrawn=false;lastCam='';lastDraw=-1000;}
  }
  stage.addEventListener('pointerdown',resumeMovingDetail);
  window.addEventListener('keydown',event=>{
    if(/^(?:[wasde]|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|PageUp|PageDown)$/i.test(event.key))
      resumeMovingDetail();
  });
  markers?.addEventListener('change',()=>{
    stage.classList.toggle('show-markers',markers.checked);
    updatePinsIfReady();
  });
  stage.addEventListener('pointermove',event=>{
    if (event.pointerType!=='mouse' || event.buttons || !walk || event.target.closest('.walk-pin')) return;
    const rect=canvas.getBoundingClientRect();
    pointer={x:event.clientX-rect.left,y:event.clientY-rect.top};
    updatePinsIfReady();
  });
  stage.addEventListener('pointerleave',()=>{pointer=null;updatePinsIfReady();});
  function inspect(key, kind) {
    if (!walk || !window.DanubeExhibits || !doors[key]) return;
    if(key==='observatory')return;
    if(key==='probability')kind=kind==='exhibit'?'play-baskets':kind==='shelf'?'record-bounded-vc-intersections':kind;
    const title = window.DanubeExhibits.show(key,kind);
    if (!title) return;
    closeMenus();
    panelReturn = document.activeElement;
    returnPose={...walk.camera};walk.restorePose(returnPose);
    paused = true;
    walk.setPaused(true);
    id('walk-dialog-title').textContent=kind === 'shelf'||kind.startsWith('record-') ? 'Reading desk' : 'Exhibit table';
    id('walk-dialog-place').textContent=roomInfo[key][0];
    dialog.showModal();
    id('walk-return').focus({preventScroll:true});
  }
  function leaveDesk() {
    if (!walk || !returnPose) return;
    if(returnPose){walk.restorePose(returnPose);returnPose=null;}
    if(window.DanubeUniverse.snapshot().book)window.DanubeUniverse.change({book:false,bookAngle:null});
    paused = false;
    walk.setPaused(false);
    previous = 0;lastCam = '';lastDraw = -1000;
    const target = panelReturn?.isConnected && !panelReturn.hidden && panelReturn !== document.body ? panelReturn : canvas;
    target.focus({preventScroll:true});
    message('');
  }
  function closeDesk(){dialog.close();leaveDesk();}
  id('walk-return').addEventListener('click',closeDesk);
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeDesk();});
  function closeObject(panel){const saved=objectPoses.get(panel);objectPoses.delete(panel);panel.open=false;panel.hidden=true;if(saved&&walk){walk.restorePose(saved);previous=0;lastCam='';lastDraw=-1000;draw(0);updatePins();}canvas.focus({preventScroll:true});}
  for(const panel of [universePanel])panel.addEventListener('toggle',()=>{if(panel.open&&!panel.hidden&&walk&&!objectPoses.has(panel))objectPoses.set(panel,{...walk.camera});});
  for(const [button,panel] of [['world-close-universe',universePanel]])id(button).addEventListener('click',()=>closeObject(panel));
  document.addEventListener('keydown',e=>{if(e.key!=='Escape'||dialog.open)return;const panel=[universePanel].find(p=>p.open&&!p.hidden);if(panel){e.preventDefault();closeObject(panel);}});

  dialog.addEventListener('close',leaveDesk);
  document.addEventListener('danube-exhibit-change',event => {
    const value = event.detail;
    if (value.room === 'probability') figures.coinNeedle.angle = (Number(value.bias)-50)/50*1.1;
    if (value.room === 'loom') figures.loomShuttle.angle = ({'23':0,'14':.64,'24':-.6,'34':.32})[value.card] || 0;
    lastCam = '';
  });
  function setQuality(value, reason) {
    low=value;automatic=reason==='auto';
    id('walk-quality').setAttribute('aria-pressed',String(low));
    id('walk-quality').textContent=low ? 'Performance mode · on' : 'Performance mode';
    lastCam='';slowTime=0;
    message(low ? (automatic ? 'Performance mode enabled to keep movement responsive.' : 'Performance mode enabled.') : 'Full detail enabled.');
  }
  let manualQuality=false;
  id('walk-quality').addEventListener('click',() => {manualQuality=true;setQuality(!low,'manual');});
  id('walk-go-next').addEventListener('click',() => guide(state.room==='outside'?'foyer':state.room==='foyer'?'garden':'foyer'));
  for(const kind of ['exhibit','shelf']) id('walk-visit-'+kind).addEventListener('click',()=>{
    closeMenus();walk?.setPaused(paused);if(state.room==='observatory')return;walk?.inspect(kind);
    if(!dialog.open) canvas.focus({preventScroll:true});
  });
  for (const button of routeMenu.querySelectorAll('[data-go]')) button.addEventListener('click',() => guide(button.dataset.go));
  reduced.addEventListener('change',() => walk?.setReduced(reduced.checked));
  motion.addEventListener?.('change',event => { reduced.checked=event.matches;walk?.setReduced(event.matches);});
  for(const menu of [routeMenu,controlsMenu]) {
    menu.addEventListener('toggle',() => {
      if(menu.open) (menu===routeMenu?controlsMenu:routeMenu).open=false;
      walk?.setPaused(paused||jumping||routeMenu.open||controlsMenu.open);
    });
  }
  document.addEventListener('keydown',event => {
    if (event.key==='Escape' && !dialog.open && (routeMenu.open||controlsMenu.open)) {
      const open=routeMenu.open?routeMenu:controlsMenu;closeMenus();open.querySelector('summary').focus();
    }
  });
  document.addEventListener('pointerdown',event => {
    if (!event.target.closest('.travel')) closeMenus();
  });
  function resetScene() {
    epoch++;
    if(frame) cancelAnimationFrame(frame);
    clearTimeout(waitForRooms);clearTimeout(loadingTimer);
    frame=0;previous=0;lastDraw=-1000;
    try {walk?.dispose();} catch { /* A lost canvas may no longer accept input. */ }
    try {renderer?.dispose();} catch { /* An interrupted context may already be gone. */ }
    delete canvas.walkState;walk=null;renderer=null;state=null;
    loaded.clear();images.clear();roomReady=false;roomLoad=null;roomFailedAt=0;lastCam='';pointer=null;
    stablePose='';stableSince=0;stillDrawn=false;
    id('walk-pins').replaceChildren();pinList=[];
    id('walk-go-next').disabled=true;id('walk-quality').disabled=true;
    id('walk-stick').hidden=true;id('walk-interact').hidden=true;
    id('walk-visit-exhibit').hidden=true;id('walk-visit-shelf').hidden=true;
    stage.classList.remove('playing');
  }
  function waiting(phase,text) {
    stage.dataset.phase=phase;
    id('fallback-message').textContent=text;
    fallback.hidden=true;
    loadingTimer=setTimeout(()=>{if(stage.dataset.phase===phase) fallback.hidden=false;},650);
  }
  async function recover(which) {
    if(cosmic){cosmic=false;if(walk){Object.assign(walk.camera,arrivalPose);walk.setPaused(false);}window.dispatchEvent(new Event("studentw:arrival-failed"));}
    if(failed || which!==backend) return;
    const saved=walk?.getState(),hadFocus=document.activeElement===canvas;
    resetScene();
    if(which==='compatibility') {
      failed=true;stage.dataset.phase='unavailable';
      fallback.hidden=false;
      id('fallback-title').textContent='Visit the museum';
      id('fallback-message').textContent='Explore the Mobile version or read the papers directly.';
      id('walk-software').hidden=true;
      return;
    }
    backend='compatibility';
    waiting('recovering','Preparing the riverfront.');
    try {
      if (!window.DanubeSoftware) await requestScript(resources.dataset.softwareScript);
      if(saved && saved.room!=='outside' && !window.DanubeRooms) await requestScript(resources.dataset.roomsScript);
      start('compatibility',saved);
      if(hadFocus&&!dialog.open) canvas.focus({preventScroll:true});
    } catch {recover('compatibility');}
  }
  function tick(time) {
    if(!renderer||!walk) return;
    // Drawing can fail after initialization, including after resuming a tab.
    try {drawFrame(time);} catch {recover(backend);return;}
    frame=requestAnimationFrame(tick);
  }
  function drawFrame(time) {
    if (cosmic || paused || jumping || document.hidden) {previous=0;return;}
    const dt=previous?Math.min((time-previous)/1000,.14):0;previous=time;
    walk.step(dt);
    const c=walk.camera;
    // If a visitor walks up without using the guide, load the next room
    // as they near its doorway, before they cross the threshold.
    if (state.room==='outside' && c.z<20 && !roomReady) loadRooms();
    if (roomReady && state.room==='foyer') {
      for (const [key,p] of Object.entries(doors)) if (Math.hypot(c.x-p[0],c.z-p[2])<6) add(key);
    }
    const stamp=[c.x,c.y,c.z,c.yaw,c.pitch,...Object.values(walk.doors).map(d=>d.angle),
      canvas.clientWidth,canvas.clientHeight,figures.coinNeedle.angle,figures.loomShuttle.angle].map(n=>n.toFixed(4)).join(',');
    const still=stamp===lastCam;
    // The software river uses a clock when viewed from its western bank.
    const movingWater=state.room==='outside' && c.x< -14 && Math.sin(c.yaw)<-.2 && !reduced.checked;
    if(backend==='compatibility' && !low && !movingWater) {
      if(stablePose!==stamp || !lastCam) {stablePose=stamp;stableSince=time;stillDrawn=false;}
      // The software renderer can resolve a stationary view at display size.
      // Keep that single frame until movement, resizing or new artwork.
      if(still && !state.walking && time-stableSince>=520) {
        if(!stillDrawn) {
          draw(reduced.checked?0:time/1000,'still');
          stillDrawn=true;lastDraw=time;
        }
        return;
      }
    } else if(stillDrawn) {stillDrawn=false;stablePose='';}
    const interval=backend==='compatibility'? (low?78:58) : low?31:13;
    if ((time-lastDraw < interval) || (still && time-lastDraw < (backend==='compatibility'||state.room!=='outside'?900:140))) return;
    const since=time-lastDraw;lastDraw=time;lastCam=stamp;
    const start=performance.now();
    draw(reduced.checked?0:time/1000);
    updatePins();
    if (!low && !manualQuality && !still) {
      slowTime=(since>85||performance.now()-start>48) ? slowTime+Math.min(since,150) : Math.max(0,slowTime-100);
      if(slowTime>1400) setQuality(true,'auto');
    }
  }
  function touchControls() {
    const visible = Boolean(walk) && (media('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 || media('(max-width: 720px)').matches);
    id('walk-stick').hidden = !visible;
    id('walk-stage').classList.toggle('touch-layout', visible);
  }
  window.addEventListener('resize',touchControls);
  function draw(time,quality=low?'low':'high') {
    const room=state.room;
    if(room==='outside'&&universeDirty){renderer.setSculpture('outside',window.DanubeUniverse.buildOutside,'universe');universeDirty=false;}
    renderer.render(walk.camera,{location:room==='outside'?'exterior':room,doors:{...walk.doors,...figures}},quality,time);
    frameCount++;
  }
  function start(which,saved) {
    backend=which;
    if(typeof canvas.getContext!=='function' || canvas.clientWidth<2 || canvas.clientHeight<2)
      throw new Error('The canvas has no drawable area');
    // Browsers bind a canvas to its first successful rendering context.
    if(which==='compatibility') {
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);canvas=replacement;
    }
    renderer=which==='WebGL'?window.DanubeRenderer(canvas):window.DanubeSoftware(canvas);
    renderer.addZone('outside',window.DanubeExterior);
    renderer.setSculpture('outside',window.DanubeUniverse.buildOutside,'universe');
    if(!manualQuality && media('(max-width: 600px) and (pointer: coarse)').matches) setQuality(true,'auto');
    loaded.add('outside');
    if(saved && saved.room!=='outside') {add('foyer');if(doors[saved.room]) add(saved.room);roomReady=true;}
    walk=window.DanubeWalk(canvas,renderer,{onChange:change,onInspect:inspect,onUniverse:openUniverse,onMessage:value=>message(value,true),
      onRoute: key=>{if(key!=='outside')prepareGallery(key);}});
    if(saved) {
      // Reopen traversed thresholds, then return to the visitor's precise pose.
      walk.setReduced(true);
      if(saved.doors.entryLeft>.1) walk.go('foyer');
      for(const key of Object.keys(doors)) if(Math.abs(saved.doors[key+'Door'])>.1) walk.go(key);
      if(saved.room!=='outside') walk.go(saved.room);
      walk.restorePose(saved.camera);
      walk.step(0);
    }
    walk.setReduced(reduced.checked);
    walk.setPaused(paused||routeMenu.open||controlsMenu.open);
    draw(0);
    if (!renderer.stats.pixels || !renderer.stats.visibleTriangles || canvas.width<2 || canvas.height<2)
      throw new Error('The renderer could not draw the building');
    clearTimeout(loadingTimer);stage.dataset.phase='ready';stage.classList.add('playing');
    fallback.hidden=true;
    id('walk-go-next').disabled=false;id('walk-quality').disabled=false;
    touchControls();
    canvas.walkState=()=>({...walk.getState(),quality:low?'low':'high',automatic,backend,
      universe:window.DanubeUniverse.snapshot(),stats:{...renderer.stats,frames:frameCount},loaded:[...loaded],figures:{needle:figures.coinNeedle.angle,shuttle:figures.loomShuttle.angle}});
    updatePins();previous=0;lastDraw=-1000;
    frame=requestAnimationFrame(tick);
    // Give the terrace its first paint. A guided move can load a room sooner.
    const generation=epoch;
    waitForRooms=setTimeout(()=>{
      const prepare=()=>{if(epoch===generation && !roomReady) loadRooms();};
      if(window.requestIdleCallback) window.requestIdleCallback(prepare,{timeout:1600});
      else prepare();
    },800);
    if(which==='WebGL') canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      recover('WebGL');
    },{once:true});
    message(which==='WebGL'?'Drag to look. Select the entrance or tap the pavement to walk.':'Drag to look or choose a room from the guide.');
    const destination=pendingDestination || (saved?.walking && saved.destination);
    pendingDestination=null;
    const query=new URLSearchParams(window.STUDENT_W_SEARCH||location.search);const direct=query.get('room');
    if(direct&&roomInfo[direct]&&direct!=='observatory')guide(direct);else if(destination&&!paused)guide(destination);
  }
  // Arrival camera is a render-only flight above the walkable terrain. The final pose is the native terrace pose.
  window.DanubeArrival={
    available:()=>Boolean(walk&&renderer&&state?.room==='outside'&&!state.walking&&!cosmic&&!paused&&!routeMenu.open&&!controlsMenu.open&&!dialog.open&&stage.dataset.phase==='ready'),
    begin(){if(!this.available())return false;cosmic=true;walk.setPaused(true);return true;},
    pose(u){if(!cosmic||!renderer||!walk)throw new Error('Arrival renderer unavailable');u=Math.max(0,Math.min(1,u));const q=u*u*(3-2*u);const from={x:23,y:22,z:64,yaw:-.40,pitch:-.24,fov:58};for(const k of Object.keys(arrivalPose))walk.camera[k]=from[k]+q*(arrivalPose[k]-from[k]);draw(0,'high');},
    finish(){if(!cosmic)return;cosmic=false;if(walk&&renderer){Object.assign(walk.camera,arrivalPose);walk.setPaused(false);try{draw(0,'high');updatePins();}catch{recover(backend);}previous=0;lastDraw=-1000;lastCam='';}},
  };
  waiting('preparing','Preparing the riverfront.');
  // A native Gaussian link is operable before either rendering path begins.
  requestAnimationFrame(()=>{
    setTimeout(()=>{try{start('WebGL');}catch{recover('WebGL');}},0);
  });
})();
