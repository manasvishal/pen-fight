import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bindGestures} from './gestures.js';

function controls(tabletop=true) {
  const canvas=new EventTarget();
  canvas.setPointerCapture=()=>{};
  const shots=[], views=[];
  let pull, time=0;
  bindGestures(canvas,{
    enabled:()=>true, tabletop:()=>tabletop, pick:()=>null,
    begin:()=>true, aim:(dx,dy)=>{pull=[dx,dy];}, fire:()=>shots.push(pull),
    clear:()=>{pull=null;}, view:()=>({}), rotate:(_,x,y,zoom)=>views.push([x,y,zoom]),
    reset:()=>views.push('reset'),
  });
  function touch(type,id,x,y=0) {
    const e=new Event('pointer'+type);
    Object.defineProperty(e,'timeStamp',{value:time+=20});
    canvas.dispatchEvent(Object.assign(e,{pointerId:id,clientX:x,clientY:y,button:0}));
  }
  return {touch,shots,views};
}

test('second finger before pull pans and pinches without firing on either release',()=>{
  const {touch,shots,views}=controls();
  touch('down',1,10); touch('down',2,110);
  touch('move',1,30,10); touch('move',2,180,10);
  assert.deepEqual(views.at(-1),[45,10,1.5]);
  touch('up',2,180,10); touch('move',1,90); touch('up',1,90);
  assert.deepEqual(shots,[]);
  assert.equal(views.length,2);
});

test('a committed pull owns its release even if another finger lands',()=>{
  const {touch,shots,views}=controls();
  touch('down',1,10); touch('move',1,30);
  touch('down',2,90); touch('move',2,190);
  touch('up',1,40,15); touch('up',2,190);
  assert.deepEqual(shots,[[30,15]]);
  assert.deepEqual(views,[]);
});

test('cancelling a pull never fires and the next shot starts clean',()=>{
  const {touch,shots}=controls();
  touch('down',1,0); touch('move',1,40); touch('cancel',1,40); touch('up',1,40);
  touch('down',2,0); touch('up',2,15);
  assert.deepEqual(shots,[[15,0]]);
});

test('only tabletop accepts a double-tap reset; AR ignores pinch and keeps single shots',()=>{
  for(const tabletop of [true,false]) {
    const {touch,shots,views}=controls(tabletop);
    for(let i=1;i<=2;i++){touch('down',i,11);touch('up',i,11);}
    if(!tabletop){
      touch('down',3,10);touch('down',4,60);touch('move',4,150);
      touch('up',3,10);touch('up',4,150);
    }
    touch('down',5,40);touch('up',5,10);
    assert.deepEqual(views,tabletop?['reset']:[]);
    assert.deepEqual(shots,[[-30,0]]);
  }
});
