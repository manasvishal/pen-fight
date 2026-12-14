import * as T from 'three';
import {createGame} from './game.js';
import {setupAR} from './ar.js';

const $ = id => document.getElementById(id);
const canvas = $('view'), overlay = $('table');
const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setClearColor(0xdde5da, 1);
const camera = new T.PerspectiveCamera(41, 1, .01, 20);
const scene = new T.Scene(), board = new T.Group();
scene.add(board, new T.HemisphereLight(0xffffee, 0xb5a087, 2));
const light = new T.DirectionalLight(0xfff1da, 2); light.position.set(-1,2,1); scene.add(light);
function mesh(parent, geometry, color, x, y, z) {
  const part = new T.Mesh(geometry, new T.MeshStandardMaterial({color}));
  part.position.set(x,y,z); parent.add(part); return part;
}
mesh(board,new T.BoxGeometry(.4,.009,.54),0xc7a06b,0,-.0045,0);
for(const z of [-.205,0,.205]) mesh(board,new T.BoxGeometry(.374,.0003,.001),0x896748,0,.0002,z);
function pen(color) {
  const group = new T.Group(); board.add(group);
  const tube = (a,b,l,x,c) => { const m=mesh(group,new T.CylinderGeometry(a,b,l,12),c,x,0,0); m.rotation.z=-Math.PI/2; };
  tube(.0048,.0048,.115,-.004,color); tube(.0004,.0048,.012,.0595,0x333b3b); tube(.0055,.0055,.024,-.058,color);
  mesh(group,new T.BoxGeometry(.024,.0015,.002),0xdadbd4,-.052,.005,0);return group;
}
const game=createGame(), pieces=[pen(0x1051ac),pen(0xb43724)];
const indicator=mesh(board,new T.RingGeometry(.008,.010,28),0x163d3b,0,.0007,0); indicator.rotation.x=-Math.PI/2;
const guide=new T.ArrowHelper(new T.Vector3(0,0,-1),new T.Vector3(),.05,0x193831,.012,.008); board.add(guide); guide.visible=false;
let mode='tabletop', drag=null;
const ray=new T.Raycaster(), uv=new T.Vector2(), plane=new T.Plane(new T.Vector3(0,1,0),0), localPlane=new T.Plane(), point=new T.Vector3();
function hit(e) {
  const rect=canvas.getBoundingClientRect(); uv.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);
  const cam=renderer.xr.isPresenting ? renderer.xr.getCamera().cameras[0] : camera;
  if(!cam) return null;
  ray.setFromCamera(uv,cam); localPlane.copy(plane).applyMatrix4(board.matrixWorld);
  return ray.ray.intersectPlane(localPlane,point) ? board.worldToLocal(point) : null;
}
function resize(){if(renderer.xr.isPresenting)return;const w=canvas.clientWidth,h=canvas.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;const distance=Math.max(.99,.64/camera.aspect);camera.position.set(0,distance,.12*distance);camera.lookAt(0,0,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();}
function cancel(){drag=null;guide.visible=false;$('power').textContent='';}
function sync(){ $('turn').textContent=game.message; }
canvas.addEventListener('pointerdown',e=>{
  if(drag || mode==='scanning' || game.phase!=='ready')return;
  const p=hit(e); if(!p)return; const body=game.pens[game.turn],dx=p.x-body.x,dz=p.z-body.z;
  const c=Math.cos(body.angle),s=Math.sin(body.angle),offset=dx*c+dz*s;
  if(Math.abs(offset)>.085 || Math.abs(dz*c-dx*s)>.024)return;
  drag={id:e.pointerId,x:p.x,z:p.z,offset};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const p=hit(e);if(!p)return;const dx=drag.x-p.x,dz=drag.z-p.z,l=Math.hypot(dx,dz);guide.visible=l>.002;if(guide.visible){guide.position.set(drag.x,.009,drag.z);guide.setDirection(point.set(dx/l,0,dz/l));guide.setLength(Math.min(l,.14),.012,.008);} $('power').textContent=`Pull ${Math.round(l*100)} cm`;});
canvas.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const p=hit(e);if(p)game.shoot(drag.x-p.x,drag.z-p.z,drag.offset);cancel();sync();});
canvas.addEventListener('lostpointercapture',cancel);canvas.addEventListener('pointercancel',cancel);
$('reset').onclick=()=>{cancel();game.reset();sync();};
const {update:updateAR}=setupAR({renderer,scene,board,camera,overlay,button:$('ar'),onStatus:text=>{$('xrStatus').textContent=text;},onMode:value=>{cancel();mode=value;overlay.toggleAttribute('data-immersive',value!=='tabletop');if(value==='tabletop')resize();}});
let previous, message;
resize();window.addEventListener('resize',resize);sync();
renderer.setAnimationLoop((now,frame)=>{updateAR(frame);game.step(previous===undefined?0:Math.min((now-previous)/1000,.08));previous=now;
  for(let i=0;i<2;i++){const p=game.pens[i],m=pieces[i];m.visible=!p.out;m.position.set(p.x,.0055,p.z);m.rotation.y=-p.angle;}
  const active=game.pens[game.turn];indicator.visible=game.phase==='ready';indicator.position.set(active.x,.0007,active.z+.016);
  if(message!==game.message){message=game.message;sync();}renderer.render(scene,camera);
});
