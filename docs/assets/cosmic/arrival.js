/* Five-second arrival. Sound is preferred by default; silent autoplay only bridges browser policy. */
(()=>{'use strict';
const $=id=>document.getElementById(id),overlay=$('cosmic-overlay'),v=$('cosmic-video'),skip=$('cosmic-skip'),sound=$('cosmic-sound'),pause=$('cosmic-pause'),progress=$('cosmic-progress'),replay=$('cosmic-replay'),mute=$('cosmic-mute');if(!overlay)return;
const motion=matchMedia('(prefers-reduced-motion: reduce)'),key='studentw-arrival-playground-v1',soundKey='studentw-arrival-sound-v1',bar=document.querySelector('.wbar'),main=$('main');
let active=false,begun=false,watch=0,poll=0,previousFocus=null,run=0,gestureArmed=false;
function labelDesks(){document.querySelectorAll('#walk-route [data-world-go="shelf"]').forEach(b=>{if(b.textContent.trim()!=='Reading desk')b.textContent='Reading desk';b.setAttribute('aria-label','Reading desk');});}
labelDesks();$('walk-route')?.addEventListener('toggle',labelDesks);
function seen(){try{return sessionStorage.getItem(key)==='1'}catch{try{return Boolean(parent.__studentwArrivalSeen)}catch{return false}}}
function mark(){try{sessionStorage.setItem(key,'1')}catch{try{parent.__studentwArrivalSeen=true}catch{}}}
function wantsSound(){try{return sessionStorage.getItem(soundKey)!=='0'}catch{return true}}
function setWantSound(on){try{sessionStorage.setItem(soundKey,on?'1':'0')}catch{}}
function syncSound(){const enabled=active?!v.muted:wantsSound();if(sound){sound.textContent=active&&v.muted?'Enable sound':'Mute sound';sound.setAttribute('aria-pressed',String(enabled));}if(mute){mute.textContent=enabled?'Mute':'Unmute';mute.setAttribute('aria-pressed',String(enabled));mute.title=enabled?'Mute the arrival soundtrack':'Enable sound for the arrival soundtrack';}}
function arm(){clearTimeout(watch);watch=setTimeout(()=>{if(active)end('media timeout')},15000)}
function disarmGesture(){if(!gestureArmed)return;gestureArmed=false;for(const type of ['pointerdown','keydown','touchstart'])document.removeEventListener(type,enableOnGesture,true)}
function enableOnGesture(){if(!active||!wantsSound()){disarmGesture();syncSound();return;}if(v.muted){v.muted=false;v.volume=1;syncSound();pause.textContent='Pause';playCurrent(true);}disarmGesture();}
function primeGesture(){if(gestureArmed||!active||!wantsSound())return;gestureArmed=true;for(const type of ['pointerdown','keydown','touchstart'])document.addEventListener(type,enableOnGesture,{capture:true,once:true});}
function end(reason='completed'){if(!active)return;active=false;++run;clearTimeout(watch);clearInterval(poll);disarmGesture();v.pause();v.removeAttribute('src');v.load();if(begun)window.DanubeArrival?.finish();begun=false;overlay.hidden=true;document.body.classList.remove('cosmic-active');main.inert=false;bar.inert=false;syncSound();try{(previousFocus===replay?replay:$('walk-canvas')||previousFocus)?.focus({preventScroll:true})}catch{}window.dispatchEvent(new CustomEvent('studentw:arrival-end',{detail:reason}));overlay.dataset.outcome=reason;}
function playCurrent(allowFallback=false){const r=run;arm();let promise;try{promise=v.play()}catch{if(active&&r===run)end('media unavailable');return;}promise?.catch(()=>{if(!active||r!==run)return;if(allowFallback&&!v.muted){v.muted=true;syncSound();try{const retry=v.play();retry?.catch(()=>{if(active&&r===run)end('media unavailable')});primeGesture();}catch{if(active&&r===run)end('media unavailable')}}else if(active&&r===run){end('media unavailable')}});}
function start(manual=false){if(active||(!manual&&(motion.matches||seen())))return;mark();++run;previousFocus=document.activeElement;active=true;begun=false;overlay.dataset.outcome='playing';overlay.hidden=false;document.body.classList.add('cosmic-active');main.inert=true;bar.inert=true;progress.value=0;pause.textContent='Pause';const preferred=manual?true:wantsSound();v.muted=!preferred;v.volume=1;syncSound();skip.focus({preventScroll:true});const reserve=()=>{if(active&&!begun)begun=Boolean(window.DanubeArrival?.begin())};reserve();poll=setInterval(reserve,120);v.src=overlay.dataset.film;playCurrent(preferred && !manual?true:false);if(!preferred)disarmGesture();}
replay?.addEventListener('click',()=>{setWantSound(true);start(true)});
skip.addEventListener('click',()=>end('skipped'));
function toggleSoundPreference(force){const desired=force??(active?v.muted:!wantsSound());setWantSound(desired);if(active){v.muted=!desired;if(desired){v.volume=1;pause.textContent='Pause';playCurrent(true);}else{disarmGesture();}}syncSound();if(active&&desired&&v.muted)primeGesture();}
sound.addEventListener('click',()=>{if(!active)return;if(v.muted){toggleSoundPreference(true)}else{toggleSoundPreference(false)}});
mute?.addEventListener('click',()=>toggleSoundPreference());
pause.addEventListener('click',()=>{if(!active)return;if(v.paused){pause.textContent='Pause';playCurrent(true)}else{v.pause();pause.textContent='Resume';clearTimeout(watch)}});
v.addEventListener('timeupdate',()=>{progress.value=v.currentTime});v.addEventListener('ended',()=>end());v.addEventListener('error',()=>{if(active&&v.error)end('media unavailable')});motion.addEventListener?.('change',()=>{if(motion.matches){mark();end('reduced motion')}});
document.addEventListener('keydown',e=>{if(!active)return;if(e.key==='Escape'){e.preventDefault();end('skipped')}else if(e.key==='Tab'){const a=[...overlay.querySelectorAll('button:not(:disabled),a[href]')],i=a.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();a.at(-1).focus()}else if(!e.shiftKey&&i===a.length-1){e.preventDefault();a[0].focus()}}},true);
window.addEventListener('pagehide',()=>end('navigation'));window.addEventListener('studentw:arrival-failed',()=>{begun=false});
syncSound();
if(overlay.dataset.directWalk){overlay.dataset.outcome='direct walk'}else if(motion.matches||seen()){overlay.dataset.outcome=motion.matches?'reduced motion':'already seen';if(motion.matches)mark()}else start();
})();
