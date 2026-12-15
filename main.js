import * as T from 'three';
import {createGame} from './game.js';
import {setupAR} from './ar.js';
import {profiles, closedProfiles} from './pens.js';
import {makePen} from './models.js';
import {schoolDesk} from './desk.js';
import {setupSound} from './sound.js';
import {classroom} from './classroom.js';

const $ = id => document.getElementById(id);
const canvas = $('view'), overlay = $('table');
const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0xdde5da, 1);
const camera = new T.PerspectiveCamera(41, 1, .01, 20);
const scene = new T.Scene(), board = new T.Group();
const background=classroom();
scene.add(board, background, new T.HemisphereLight(0xffffee, 0xb5a087, 2));
const light = new T.DirectionalLight(0xfff1da, 2); light.position.set(-1,2,1); scene.add(light);
function mesh(parent, geometry, color, x, y, z) {
  const part = new T.Mesh(geometry, new T.MeshStandardMaterial({color}));
  part.position.set(x,y,z); parent.add(part); return part;
}
const flat=new T.Group();
board.add(flat);
mesh(flat,new T.BoxGeometry(.4,.009,.54),0xc7a06b,0,-.0045,0);
for(const z of [-.205,0,.205]) mesh(flat,new T.BoxGeometry(.374,.0003,.001),0x896748,0,.0002,z);
const wooden=schoolDesk();
board.add(wooden);
flat.visible=false;
let yaw=0, tilt=.59, orbit=null;
function resetView(){
  yaw=0;
  tilt=wooden.visible ? .59 : .12;
  resize();
}
$('home').onclick=resetView;
$('desk').onclick=()=>{
  flat.visible=!flat.visible;
  wooden.visible=!flat.visible;
  $('desk').setAttribute('aria-pressed',String(wooden.visible));
  $('desk').textContent=wooden.visible?'Flat board':'Wooden desk';
  cancel();
  resetView();
};
$('theme').onclick=()=>{
  const dark=overlay.classList.toggle('dark');
  $('theme').setAttribute('aria-pressed',String(dark));
  background.material.uniforms.night.value=dark?1:0;
  light.intensity=dark?1.15:2;
};
function showSound(open){
  $('mixer').hidden=!open;
  $('sound').setAttribute('aria-expanded',String(open));
}
$('sound').onclick=()=>showSound($('mixer').hidden);
const game=createGame(setupSound($('ambience'),$('hits'),$('balance'),$('audio-status')));
const pieces=[new T.Group(),new T.Group()];
const models=pieces.map(()=>new Map());
board.add(...pieces);
function equip() {
  game.pens.forEach(({profile},i)=>{
    if(!models[i].has(profile))models[i].set(profile,makePen(profile,i));
    pieces[i].clear().add(models[i].get(profile));
  });
}
game.reset(closedProfiles[0],closedProfiles[1]);
equip();
const indicator=new T.Group();
board.add(indicator);
indicator.rotation.x=-Math.PI/2;
function ring(inner,outer,color){
  const part=new T.Mesh(new T.RingGeometry(inner,outer,40),new T.MeshBasicMaterial({color}));
  indicator.add(part);
  return part;
}
ring(.006,.008,0x10201f);
const band=ring(.008,.014,0xffffff);
ring(.014,.016,0x10201f);
ring(.016,.017,0xffffff);
const guide=new T.ArrowHelper(new T.Vector3(0,0,-1),new T.Vector3(),.05,0x193831,.012,.008); board.add(guide); guide.visible=false;
let mode='tabletop', drag=null;
const strike=$('strike');
let locked=false;
function setStrike(mm, lock) {
  strike.value=String(mm);
  locked=lock;
  const value=strike.valueAsNumber;
  const label=value===0 ? 'Centre' : `${Math.abs(value)} mm ${value<0?'rear':'tip'} side`;
  strike.setAttribute('aria-valuetext',label);
  $('power').textContent=game.phase==='ready' ? label : '';
}
strike.addEventListener('input',()=>setStrike(strike.valueAsNumber,true));
const ray=new T.Raycaster(), uv=new T.Vector2(), plane=new T.Plane(new T.Vector3(0,1,0),0), localPlane=new T.Plane(), point=new T.Vector3();
function hit(e) {
  const rect=canvas.getBoundingClientRect(); uv.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
  const cam=renderer.xr.isPresenting ? renderer.xr.getCamera().cameras[0] : camera;
  if(!cam) return null;
  ray.setFromCamera(uv,cam); localPlane.copy(plane).applyMatrix4(board.matrixWorld);
  return ray.ray.intersectPlane(localPlane,point) ? board.worldToLocal(point) : null;
}
function resize(){
  if(renderer.xr.isPresenting)return;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setSize(w,h,false);
  camera.aspect=w/h;
  background.material.uniforms.aspect.value=w/h;
  camera.setViewOffset(w,h,0,h<500?0:Math.min(55,h*.06),w,h);
  positionCamera();
}
function positionCamera(){
  // Leave room for all four corners as the desk rotates in portrait mode.
  const halfWidth=.2*Math.abs(Math.cos(yaw))+.27*Math.abs(Math.sin(yaw));
  const distance=Math.max(1.24,halfWidth*3.14/camera.aspect+.32*Math.sin(tilt));
  camera.position.setFromSphericalCoords(distance,tilt,yaw);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
}
function cancel(){
  orbit=null;
  drag=null;
  guide.visible=false;
  setStrike(strike.valueAsNumber,locked);
}
function sync(){
  const profile=game.pens[game.turn].profile;
  $('turn').textContent=game.phase==='ready' ? `P${game.turn+1} · ${profile.name}` : game.message;
  $('blue').textContent=`P1 · ${game.scores[0]}`;
  $('red').textContent=`${game.scores[1]} · P2`;
  $('round').textContent=`Round ${game.round} · First to 3`;
  $('reset').hidden=game.champion===null;
  band.material.color.setHex(profile.color);
  $('aim').hidden=game.phase!=='ready'||mode==='scanning';
  setStrike(0,false);
}
canvas.addEventListener('pointerdown',e=>{
  if(!$('mixer').hidden){showSound(false);return;}
  if(drag || orbit || !$('case').hidden || mode==='scanning')return;
  const p=hit(e);
  const body=game.pens[game.turn],dx=p ? p.x-body.x : 0,dz=p ? p.z-body.z : 0;
  const c=Math.cos(body.angle),s=Math.sin(body.angle),offset=dx*c+dz*s;
  if(!p || game.phase!=='ready' || Math.abs(offset)>.085 || Math.abs(dz*c-dx*s)>.024){
    if(mode==='tabletop'){
      orbit={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt};
      canvas.setPointerCapture(e.pointerId);
    }
    return;
  }
  const mm=Math.round(offset*1000);
  if(!locked)setStrike(mm,false);
  drag={id:e.pointerId,x:p.x,z:p.z,sx:e.clientX,sy:e.clientY,mm};
  canvas.setPointerCapture(e.pointerId);
});
function isTap(e){return Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5;}
canvas.addEventListener('pointermove',e=>{
  if(orbit?.id===e.pointerId){
    yaw=orbit.yaw-(e.clientX-orbit.x)*.009;
    tilt=T.MathUtils.clamp(orbit.tilt+(e.clientY-orbit.y)*.005,.06,1.14);
    positionCamera();
    return;
  }
  if(!drag||drag.id!==e.pointerId)return;
  const p=hit(e);if(!p)return;
  const dx=drag.x-p.x,dz=drag.z-p.z,l=Math.hypot(dx,dz);
  guide.visible=!isTap(e)&&l>.002;
  if(!guide.visible){setStrike(strike.valueAsNumber,locked);return;}
  guide.setDirection(point.set(dx/l,0,dz/l));
  guide.setLength(Math.min(l,.12),Math.min(.012,l*.5),.008);
  const angle=game.pens[game.turn].angle;
  const torque=(strike.valueAsNumber-game.pens[game.turn].profile.com)*(Math.cos(angle)*dz-Math.sin(angle)*dx)/l;
  const spin=Math.abs(torque)<1?'Straight':torque>0?'Clockwise':'Counterclockwise';
  $('power').textContent=`${spin} · ${Math.min(100,Math.round(l/.0012))}%`;
});
canvas.addEventListener('pointerup',e=>{
  if(orbit?.id===e.pointerId){orbit=null;return;}
  if(!drag||drag.id!==e.pointerId)return;
  const p=hit(e);
  if(isTap(e))setStrike(drag.mm,true);
  else if(p)game.shoot(drag.x-p.x,drag.z-p.z,strike.valueAsNumber/1000);
  cancel();
});
function interrupt(e){if(drag?.id===e.pointerId||orbit?.id===e.pointerId)cancel();}
canvas.addEventListener('lostpointercapture',interrupt);canvas.addEventListener('pointercancel',interrupt);
$('reset').onclick=()=>{cancel();game.reset();sync();};
const selectors=[$('one'),$('two')];
function selection(select){
  const choices=$(select.id+'-state').value==='Closed'?closedProfiles:profiles;
  return choices[select.selectedIndex];
}
function describe(select){
  const profile=selection(select);
  const balance=profile.com===0?'centred':`${Math.abs(profile.com)} mm toward ${profile.com<0?'rear':'tip'}`;
  const note=profile.open && profile.open!==profiles[2]
    ? 'Cap on the tip. Strike the rear for more leverage.' : profile.description;
  $(select.id+'-details').textContent=`${profile.mass} g · ${balance}. ${note}`;
}
for(const select of selectors){
  for(const profile of profiles)select.add(new Option(profile.name));
  select.onchange=$(select.id+'-state').onchange=()=>describe(select);
}
$('choose').onclick=()=>{
  cancel();
  showSound(false);
  $('tools').inert=true;
  selectors.forEach((select,i)=>{
    const {profile}=game.pens[i];
    select.selectedIndex=profiles.indexOf(profile.open ?? profile);
    $(select.id+'-state').value=profile.open?'Closed':'Open';
    describe(select);
  });
  $('case').hidden=false;
  $('case').previousElementSibling.inert=true;
  selectors[0].focus();
};
function closeCase(){
  $('tools').inert=false;
  $('case').hidden=true;
  $('case').previousElementSibling.inert=false;
  $('choose').focus();
}
$('close').onclick=closeCase;
$('apply').onclick=()=>{
  game.reset(...selectors.map(selection));
  equip();
  sync();
  closeCase();
};
const {update:updateAR}=setupAR({
  renderer,scene,board,camera,overlay,button:$('ar'),
  onStatus:text=>{$('xrStatus').textContent=text;},
  onMode:value=>{
    cancel();
    mode=value;
    sync();
    background.visible=value==='tabletop';
    overlay.toggleAttribute('data-immersive',!background.visible);
    if(background.visible)resize();
  }
});
let previous, message, resultTime=0;
resize();window.addEventListener('resize',resize);sync();
renderer.setAnimationLoop((now,frame)=>{
  updateAR(frame);
  const dt=previous===undefined?0:Math.min((now-previous)/1000,.08);
  previous=now;
  game.step(dt);
  if(game.phase==='over' && game.champion===null) {
    resultTime+=dt;
    if(resultTime>=2)game.nextRound();
  } else resultTime=0;
  for(let i=0;i<2;i++){const p=game.pens[i],m=pieces[i];m.visible=!p.out;m.position.set(p.x,p.profile.width/2000,p.z);m.rotation.y=-p.angle;}
  if(message!==game.message){message=game.message;sync();}
  const active=game.pens[game.turn];
  indicator.visible=game.phase==='ready';
  if(indicator.visible){
    const arm=strike.valueAsNumber/1000;
    indicator.position.set(active.x+arm*Math.cos(active.angle),.014,active.z+arm*Math.sin(active.angle));
    guide.position.copy(indicator.position);
  }
  renderer.render(scene,camera);
});
