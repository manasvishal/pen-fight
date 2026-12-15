import * as T from 'three';
import {createGame} from './game.js';
import {setupAR} from './ar.js';
import {profiles, closedProfiles} from './pens.js';
import {makePen} from './models.js';
import {schoolDesk} from './desk.js';
import {setupSound} from './sound.js';
import {classroom} from './classroom.js';
import {bindGestures} from './gestures.js';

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
let yaw=0, tilt=.59, zoom=1;
function resetView(){
  yaw=0;
  zoom=1;
  tilt=wooden.visible ? .59 : .12;
  resize();
}
$('home').onclick=()=>{cancel();resetView();};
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
let mode='tabletop';
const strike=$('strike');
let locked=false;
function setStrike(mm, lock) {
  strike.value=String(mm);
  locked=lock;
  const value=strike.valueAsNumber;
  const label=value===0 ? 'Centre' : `${Math.abs(value)} mm ${value<0?'rear':'tip'} side`;
  strike.setAttribute('aria-valuetext',label);
  $('power').textContent=game.phase==='ready' && !$('aim').hidden ? label : '';
}
strike.addEventListener('input',()=>setStrike(strike.valueAsNumber,true));
function showAim(open){
  $('aim').hidden=!open;
  $('fine').setAttribute('aria-expanded',String(open));
  setStrike(strike.valueAsNumber,locked);
}
$('fine').onclick=()=>showAim($('aim').hidden);
const ray=new T.Raycaster(), uv=new T.Vector2(), plane=new T.Plane(new T.Vector3(0,1,0),0), localPlane=new T.Plane(), point=new T.Vector3();
function viewCamera(){
  return renderer.xr.isPresenting ? renderer.xr.getCamera().cameras[0] : camera;
}
const rear=new T.Vector3(), tip=new T.Vector3();
function contactAt(pen,x,y,cam){
  if(pen.out)return null;
  const dx=.07*Math.cos(pen.angle), dz=.07*Math.sin(pen.angle);
  const height=pen.profile.width/2000;
  rear.set(pen.x-dx,height,pen.z-dz).applyMatrix4(board.matrixWorld).project(cam);
  tip.set(pen.x+dx,height,pen.z+dz).applyMatrix4(board.matrixWorld).project(cam);
  if(rear.z>1 || tip.z>1)return null;
  const w=canvas.clientWidth/2,h=canvas.clientHeight/2;
  const ax=x-(1+rear.x)*w, ay=y-(1-rear.y)*h;
  const vx=(tip.x-rear.x)*w, vy=(rear.y-tip.y)*h;
  const fraction=T.MathUtils.clamp((ax*vx+ay*vy)/Math.max(1,vx*vx+vy*vy),0,1);
  // A 56px-wide touch target stays usable even at a steep angle or low zoom.
  if(Math.hypot(ax-fraction*vx,ay-fraction*vy)>28)return null;
  return Math.round(140*fraction-70);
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
  camera.position.setFromSphericalCoords(distance/zoom,tilt,yaw);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
}
function rotate(view, dx, dy, scale){
  yaw=view.yaw-dx*.009;
  tilt=T.MathUtils.clamp(view.tilt+dy*.005,.06,1.14);
  zoom=T.MathUtils.clamp(view.zoom*scale,.65,1.8);
  positionCamera();
}
function sync(){
  const profile=game.pens[game.turn].profile;
  $('turn').textContent=game.phase==='ready' ? `P${game.turn+1} · ${profile.name}` : game.message;
  $('blue').textContent=`P1 · ${game.scores[0]}`;
  $('red').textContent=`P2 · ${game.scores[1]}`;
  $('round').textContent=`R${game.round}`;
  $('reset').hidden=game.champion===null;
  $('replay').hidden=!game.canReplay;
  $('replay').textContent=game.phase==='replay'?'Stop':'½× Replay';
  band.material.color.setHex(profile.color);
  $('fine').hidden=game.phase!=='ready'||mode==='scanning';
  showAim(false);
  setStrike(0,false);
}
const pull=new T.Vector2();
function aim(dx,dy){
  const cam=viewCamera();
  const pen=game.pens[game.turn];
  guide.visible=false;
  pull.set(0,0);
  if(!cam)return;
  // Apply the screen displacement at the pen, not at the finger. The same
  // pull works anywhere, even with perspective or a moving AR camera.
  point.set(pen.x,0,pen.z).applyMatrix4(board.matrixWorld).project(cam);
  uv.set(point.x+2*dx/canvas.clientWidth,point.y-2*dy/canvas.clientHeight);
  ray.setFromCamera(uv,cam);
  localPlane.copy(plane).applyMatrix4(board.matrixWorld);
  if(!ray.ray.intersectPlane(localPlane,point))return;
  board.worldToLocal(point);
  pull.set(pen.x-point.x,pen.z-point.z);
  const length=pull.length();
  if(length<game.minimumPull()){$('power').textContent='Pull farther';return;}
  guide.visible=true;
  guide.setDirection(point.set(pull.x/length,0,pull.y/length));
  guide.setLength(Math.min(length,.12),Math.min(.012,length*.5),.008);
  const torque=(strike.valueAsNumber-pen.profile.com)*(Math.cos(pen.angle)*pull.y-Math.sin(pen.angle)*pull.x)/length;
  const spin=Math.abs(torque)<1?'Straight':torque>0?'Clockwise':'Counterclockwise';
  $('power').textContent=`${spin} · ${Math.min(100,Math.round(length/.0012))}%`;
}
const cancel=bindGestures(canvas,{
  enabled(){
    if(!$('mixer').hidden){showSound(false);return false;}
    return $('case').hidden && mode!=='scanning';
  },
  tabletop:()=>mode==='tabletop',
  view:()=>({yaw,tilt,zoom}),
  rotate,
  reset:resetView,
  pick(x,y){
    const cam=viewCamera();
    if(!cam)return null;
    const mm=contactAt(game.pens[game.turn],x,y,cam);
    if(mm!==null && game.phase==='ready')return mm;
    return mm!==null || contactAt(game.pens[1-game.turn],x,y,cam)!==null ? 'inactive' : null;
  },
  select(mm){
    if(mm!=='inactive' && game.phase==='ready')setStrike(mm,true);
  },
  begin(mm){
    if(game.phase!=='ready')return false;
    if(!locked){
      if(typeof mm!=='number')return false;
      setStrike(mm,false);
    }
    return true;
  },
  aim,
  fire(){
    if(guide.visible)game.shoot(pull.x,pull.y,strike.valueAsNumber/1000);
  },
  clear(){
    guide.visible=false;
    setStrike(strike.valueAsNumber,locked);
  }
});
window.addEventListener('blur',cancel);
$('reset').onclick=()=>{cancel();game.reset();sync();};
$('replay').onclick=()=>{cancel();game.toggleReplay();sync();};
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
  const [[,rear],[,front]]=profile.contacts;
  const grip = front > rear*1.25 ? 'more grip at tip' : rear > front*1.25 ? 'more grip at rear' : 'even grip';
  $(select.id+'-details').textContent=`${profile.mass} g · ${balance} · ${grip}. ${note}`;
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
  $('finish').value=game.finish;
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
  game.reset(...selectors.map(selection),$('finish').value);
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
  for(let i=0;i<2;i++){
    const pose=game.display[i].fall ?? game.display[i], mesh=pieces[i];
    mesh.visible=!pose.hidden;
    mesh.position.set(pose.x,game.pens[i].profile.width/2000+(pose.height ?? 0),pose.z);
    mesh.rotation.set(0,-pose.angle,pose.pitch ?? 0,'YXZ');
  }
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
