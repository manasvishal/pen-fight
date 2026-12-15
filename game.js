import Matter from 'matter-js';
import { profiles } from './pens.js';
import { resolveContact } from './contact.js';
import { createReplay } from './replay.js';

const { Bodies, Body, Composite, Engine } = Matter;

// Matter runs in millimetres: its default collision tolerances are pixel-sized.
// Its XY plane is the renderer's XZ plane, with no sign change in the simulation.
const MM = 1000;
const HALF_WIDTH = 200, HALF_DEPTH = 270;
const LENGTH = 140;
const HZ = 240;
const BASE_HZ = 60; // Matter velocities are displacement per 1/60 second.
const REST_LINEAR = 4 / BASE_HZ; // 4 mm/s
const REST_ANGULAR = 0.05 / BASE_HZ; // radians/s
const ZERO = { x: 0, y: 0 };
const finishes = { polished: .72, wood: 1, rough: 1.45 };
const PLASTIC = .05;
// Sliding resistance combines dry friction (mu * g) with speed-dependent loss.
// Convert m/s² to Matter velocity per physics tick.
const DRY_LOSS = .014 * 9.81 * MM / (BASE_HZ * HZ);
const SPEED_LOSS = 2.1 / HZ;

function contactDrag(arm, load, roughness, along, across, omega, radius2) {
  const slip = Math.hypot(along, across + omega * arm);
  if (!slip || !load) return 0;
  // Limit the impulse by the effective mass at this point. A long lever
  // changes local velocity faster than a push through the mass centre.
  return load * Math.min(roughness * (SPEED_LOSS + DRY_LOSS / slip),
    radius2 / (radius2 + arm * arm));
}

// Once the centre crosses an edge, the pen leaves the planar solver. Preserve
// its drift and spin and pitch the outward end down as support disappears.
function startFall(pen, body) {
  const side=Math.abs(body.position.x)>HALF_WIDTH;
  const outward=side ? Math.cos(pen.angle)*Math.sign(body.position.x)
    : Math.sin(pen.angle)*Math.sign(body.position.y);
  pen.fall={
    x:pen.x, z:pen.z, angle:pen.angle, height:0, pitch:0, age:0,
    vx:body.velocity.x*BASE_HZ/MM, vz:body.velocity.y*BASE_HZ/MM,
    spin:body.angularVelocity*BASE_HZ, outward,
  };
}

function stepFall(fall) {
  fall.age+=1/HZ;
  fall.x+=fall.vx/HZ;
  fall.z+=fall.vz/HZ;
  fall.angle+=fall.spin/HZ;
  const tipTime=Math.min(1,fall.age/.14);
  fall.pitch=-fall.outward*1.35*tipTime*tipTime;
  fall.height=-4.905*fall.age**2;
  fall.hidden=fall.height<-.64;
}

export function createGame(onHit) {
  const replay=createReplay();
  let sampleTick=0;
  const pens = [0, 1].map(() => ({ x: 0, z: 0, angle: 0, out: false, profile: profiles[0] }));
  let engine, bodies, turn, phase, message, ticks;
  let finish = 'wood';
  const scores = [0, 0];
  let round = 1, champion = null;

  function sync(i) {
    const body = bodies[i], pen = pens[i];
    // Matter tracks the mass centre; drawing and finger input use barrel centre.
    pen.x = (body.position.x - pen.profile.com * Math.cos(body.angle)) / MM;
    pen.z = (body.position.y - pen.profile.com * Math.sin(body.angle)) / MM;
    pen.angle = body.angle;
  }

  function ready(player) {
    turn = player;
    phase = 'ready';
    message = `Player ${turn + 1} to flick.`;
  }

  function reset(first = pens[0].profile, second = pens[1].profile, surface = finish) {
    finish = surface;
    replay.clear();
    scores.fill(0);
    champion = null;
    round = 1;
    startRound(first, second);
  }

  function nextRound() {
    if (replay.playing || phase !== 'over' || champion !== null) return;
    round++;
    startRound(pens[0].profile, pens[1].profile);
  }

  function startRound(first, second) {
    engine = Engine.create({ gravity: { x: 0, y: 0, scale: 0 } });
    bodies = [first, second].map((profile, i) => {
      const body = Bodies.rectangle(0, i ? -105 : 105, LENGTH, profile.width, {
        frictionAir: 0, chamfer: { radius: 3 }, plugin: {pen:profile},
      });
      Body.setCentre(body, {x: profile.com, y: 0}, true);
      Body.setMass(body, profile.mass);
      Body.setInertia(body, profile.mass * profile.gyration ** 2);
      pens[i].profile = profile;
      pens[i].out = false;
      pens[i].fall = null;
      return body;
    });
    Composite.add(engine.world, bodies);
    Matter.Events.on(engine, 'collisionStart', ({pairs}) => {
      for (const pair of pairs) resolveContact(pair,HZ,onHit);
    });
    for (let i = 0; i < pens.length; i++) sync(i);
    ticks = 0;
    ready((round-1)%2);
  }

  // dx/dz point from release back to the drag anchor (intended travel).
  // offset measures from the centre towards the local +X tip in metres.
  function shoot(dx, dz, offset = 0) {
    if (replay.playing || phase !== 'ready' || !Number.isFinite(offset)) return false;
    const pull = Math.hypot(dx, dz);
    const body = bodies[turn];
    if (!Number.isFinite(pull) || pull < minimumPull()) return false;
    replay.clear();
    replay.record(pens);
    sampleTick=0;
    const speed = Math.min(0.12, pull) * 14 * MM / BASE_HZ * profiles[0].mass / body.mass;
    const vx = dx / pull * speed, vz = dz / pull * speed;
    const arm = Math.max(-LENGTH / 2, Math.min(LENGTH / 2, offset * MM)) - pens[turn].profile.com;
    // Applying the impulse away from the centre also gives Δω = r × J / I.
    Body.setVelocity(body, { x: vx, y: vz });
    Body.setAngularVelocity(body, arm * (Math.cos(body.angle) * vz - Math.sin(body.angle) * vx)
      * body.mass / body.inertia);
    phase = 'moving';
    message = `Player ${turn + 1} flicked.`;
    return true;
  }

  // Split the weight by lever length. A pad off the desk carries no load.
  // At a corner both pads can overhang, leaving just the barrel supported.
  function rearLoad(body, c, s, a, b) {
    const rearOn = Math.abs(body.position.x + a*c) <= HALF_WIDTH &&
      Math.abs(body.position.y + a*s) <= HALF_DEPTH;
    const frontOn = Math.abs(body.position.x + b*c) <= HALF_WIDTH &&
      Math.abs(body.position.y + b*s) <= HALF_DEPTH;
    if (!rearOn && !frontOn) return null;
    if (!rearOn) return 0;
    return frontOn ? b/(b-a) : 1;
  }

  function minimumPull() {
    const body = bodies[turn], {com, contacts} = pens[turn].profile;
    const [[rear, r], [front, f]] = contacts;
    const load = rearLoad(body, Math.cos(body.angle), Math.sin(body.angle), rear-com, front-com);
    const grip = load === null ? PLASTIC : load*r + (1-load)*f;
    return .002 * (body.mass/profiles[0].mass) * finishes[finish] * grip/PLASTIC;
  }

  function applyDrag(body, profile) {
    const { x, y } = body.velocity, omega = body.angularVelocity;
    if (!x && !y && !omega) return;
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    const [[rear, r], [front, f]] = profile.contacts;
    const a = rear - profile.com, b = front - profile.com;
    const load = rearLoad(body, c, s, a, b);
    const surface = finishes[finish];
    if (load === null) {
      const retain = Math.max(0, 1 - surface * (SPEED_LOSS +
        DRY_LOSS / Math.hypot(x, y, omega * profile.gyration)));
      Body.setVelocity(body, {x:x*retain, y:y*retain});
      Body.setAngularVelocity(body, omega*retain);
      return;
    }
    const along = c*x + s*y, across = c*y - s*x;
    const radius2 = body.inertia / body.mass;
    const k1 = contactDrag(a, load, surface*r/PLASTIC, along, across, omega, radius2);
    const k2 = contactDrag(b, 1-load, surface*f/PLASTIC, along, across, omega, radius2);
    const drag = k1 + k2, moment = k1*a + k2*b;
    Body.setVelocity(body, {
      x: x*(1-drag) + s*omega*moment,
      y: y*(1-drag) - c*omega*moment,
    });
    const torque = moment*across + omega*(k1*a*a + k2*b*b);
    // A single finite contact patch resists twisting even when its centre
    // is stationary. Without this, an overhanging pen can pivot forever.
    const twist = load === 0 || load === 1 ? SPEED_LOSS*surface : 0;
    Body.setAngularVelocity(body, (omega - torque/radius2)*(1-twist));
  }

  function tick() {
    for (let i = 0; i < pens.length; i++) {
      if (!pens[i].out) applyDrag(bodies[i], pens[i].profile);
    }
    Engine.update(engine, 1000 / HZ);
    let moving = false;
    for (let i = 0; i < pens.length; i++) {
      if (pens[i].out) {
        const fall=pens[i].fall;
        if (!fall.hidden) stepFall(fall);
        if (!fall.hidden) moving=true;
        continue;
      }
      const body = bodies[i];
      sync(i);
      if (Math.abs(body.position.x) > HALF_WIDTH || Math.abs(body.position.y) > HALF_DEPTH) {
        pens[i].out = true;
        startFall(pens[i],body);
        moving=true;
        Composite.remove(engine.world, body);
      } else if (body.speed > REST_LINEAR || body.angularSpeed > REST_ANGULAR) {
        moving = true;
      }
    }
    if (++sampleTick%2===0 || !moving) replay.record(pens);
    if (moving) return;

    if (pens[0].out || pens[1].out) {
      phase = 'over';
      if (pens[0].out && pens[1].out) {
        message = 'Draw — both pens fell off.';
      } else {
        const winner = pens[0].out ? 1 : 0;
        if (++scores[winner] === 3) champion = winner;
        message = `Player ${winner+1} wins${champion === null ? ' the round' : ' the match'}!`;
      }
    } else {
      for (const body of bodies) {
        Body.setVelocity(body, ZERO);
        Body.setAngularVelocity(body, 0);
      }
      ready(1 - turn);
    }
    ticks = 0;
  }

  function step(seconds) {
    if (!(seconds > 0) || !Number.isFinite(seconds)) return;
    if (replay.playing) return replay.step(seconds);
    if (phase !== 'moving') return;
    ticks += seconds * HZ;
    while (ticks >= 1 - 1e-10 && phase === 'moving') {
      ticks -= 1;
      tick();
    }
  }

  function toggleReplay() {
    if (replay.playing) replay.stop();
    else if (phase!=='moving' && replay.available) replay.play();
  }

  reset();
  return { pens, get turn() { return turn; }, get phase() { return replay.playing?'replay':phase; },
    get message() { return replay.playing?'Replay · Half speed':message; }, get round() { return round; },
    get canReplay() { return phase!=='moving' && replay.available; },
    get finish() { return finish; }, minimumPull,
    get display() { return replay.playing ? replay.poses : pens; }, toggleReplay,
    get champion() { return champion; }, scores, shoot, step, reset, nextRound };
}
