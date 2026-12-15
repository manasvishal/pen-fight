import assert from 'node:assert/strict';
import test from 'node:test';
import Matter from 'matter-js';
import {resolveContact} from './contact.js';
import {profiles,closedProfiles} from './pens.js';

// Isolate the material effect from mass, desk drag and shape differences.
// Strike the same part of a stationary barrel with a small metal probe.
function rebound(profile,x) {
  const {Engine,Bodies,Body,Composite,Events}=Matter;
  const world=Engine.create({gravity:{scale:0}});
  const probe=Bodies.circle(x,-14,4,{frictionAir:0,plugin:{pen:profiles[2]}});
  const target=Bodies.rectangle(0,0,140,10,{isStatic:true,plugin:{pen:profile}});
  Body.setCentre(target,{x:profile.com,y:0},true);
  Composite.add(world.world,[probe,target]);
  let sound;
  Events.on(world,'collisionStart',({pairs})=>{
    resolveContact(pairs[0],240,(_,tone)=>{sound=tone;});
  });
  Body.setVelocity(probe,{x:0,y:12});
  for(let n=0;n<6;n++)Engine.update(world,1000/240);
  return {sound,speed:-probe.velocity.y};
}

test('metal bounces harder than plastic and rubber, and closing shields the tip',()=>{
  const rubber=rebound(profiles[1],35);
  const metal=rebound(profiles[1],63);
  const cap=rebound(closedProfiles[1],63);
  assert.deepEqual([metal.sound,cap.sound,rubber.sound],['metal','plastic','rubber']);
  assert.ok(metal.speed>cap.speed && cap.speed>rubber.speed && rubber.speed>0);
});
