import Matter from 'matter-js';
import { profiles } from './pens.js';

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

// Project both contact-point velocities onto the collision normal. Matter
// stores last-step displacement here, before it resolves the new collision.
function impactSpeed({bodyA, bodyB, normal, supports, supportCount}) {
  function velocity(body, point) {
    const spin = body.angle - body.anglePrev;
    return normal.x*(body.position.x-body.positionPrev.x-spin*(point.y-body.position.y))
      + normal.y*(body.position.y-body.positionPrev.y+spin*(point.x-body.position.x));
  }
  let speed = 0;
  for (let i=0; i<supportCount; i++) {
    speed = Math.max(speed, Math.abs(velocity(bodyA,supports[i])-velocity(bodyB,supports[i])));
  }
  return speed*HZ/MM;
}

export function createGame(onHit) {
  const pens = [0, 1].map(() => ({ x: 0, z: 0, angle: 0, out: false, profile: profiles[0] }));
  let engine, bodies, turn, phase, message, ticks;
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

  function reset(first = pens[0].profile, second = pens[1].profile) {
    scores.fill(0);
    champion = null;
    round = 1;
    startRound(first, second);
  }

  function nextRound() {
    if (phase !== 'over' || champion !== null) return;
    round++;
    startRound(pens[0].profile, pens[1].profile);
  }

  function startRound(first, second) {
    engine = Engine.create({ gravity: { x: 0, y: 0, scale: 0 } });
    bodies = [first, second].map((profile, i) => {
      const body = Bodies.rectangle(0, i ? -105 : 105, LENGTH, profile.width, {
        frictionAir: 0, friction: 0.18, restitution: 0.55, chamfer: { radius: 3 },
      });
      Body.setCentre(body, {x: profile.com, y: 0}, true);
      Body.setMass(body, profile.mass);
      Body.setInertia(body, profile.mass * profile.gyration ** 2);
      pens[i].profile = profile;
      pens[i].out = false;
      return body;
    });
    Composite.add(engine.world, bodies);
    if (onHit) Matter.Events.on(engine, 'collisionStart', ({pairs}) => {
      for (const pair of pairs) {
        const speed = impactSpeed(pair.collision);
        if (speed > .025) onHit(speed);
      }
    });
    for (let i = 0; i < pens.length; i++) sync(i);
    ticks = 0;
    ready((round-1)%2);
  }

  // dx/dz point from release back to the drag anchor (intended travel).
  // offset measures from the centre towards the local +X tip in metres.
  function shoot(dx, dz, offset = 0) {
    if (phase !== 'ready' || !Number.isFinite(offset)) return false;
    const pull = Math.hypot(dx, dz);
    if (!Number.isFinite(pull) || pull < 0.002) return false;
    const body = bodies[turn];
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

  // Drag at each support opposes its own sliding velocity, including rotation.
  // Split normal load by lever length; overhanging pads no longer rub the desk.
  function applyDrag(body, profile) {
    const { x, y } = body.velocity;
    const omega = body.angularVelocity;
    if (!x && !y && !omega) return;
    const c = Math.cos(body.angle), s = Math.sin(body.angle);
    const [[rear, rearDrag], [front, frontDrag]] = profile.contacts;
    const a = rear - profile.com, b = front - profile.com;
    const onDesk = arm => Math.abs(body.position.x + arm*c) <= HALF_WIDTH &&
      Math.abs(body.position.y + arm*s) <= HALF_DEPTH;
    const rearOn = onDesk(a), frontOn = onDesk(b);
    const k1 = rearOn ? rearDrag * (frontOn ? b/(b-a) : 1) * BASE_HZ/HZ : 0;
    const k2 = frontOn ? frontDrag * (rearOn ? -a/(b-a) : 1) * BASE_HZ/HZ : 0;
    // At a desk corner both supports can overhang while the middle still rests.
    if (!rearOn && !frontOn) {
      const retain = 1 - (rearDrag + frontDrag) * .5 * BASE_HZ/HZ;
      Body.setVelocity(body, {x:x*retain, y:y*retain});
      Body.setAngularVelocity(body, omega*retain);
      return;
    }
    const drag = k1 + k2, moment = k1*a + k2*b;
    Body.setVelocity(body, {
      x: x*(1-drag) + s*omega*moment,
      y: y*(1-drag) - c*omega*moment,
    });
    Body.setAngularVelocity(body, omega -
      (moment*(c*y-s*x) + omega*(k1*a*a + k2*b*b)) / profile.gyration**2);
  }

  function tick() {
    for (let i = 0; i < pens.length; i++) {
      if (!pens[i].out) applyDrag(bodies[i], pens[i].profile);
    }
    Engine.update(engine, 1000 / HZ);
    let moving = false;
    for (let i = 0; i < pens.length; i++) {
      if (pens[i].out) continue;
      const body = bodies[i];
      sync(i);
      if (Math.abs(body.position.x) > HALF_WIDTH || Math.abs(body.position.y) > HALF_DEPTH) {
        pens[i].out = true;
        Composite.remove(engine.world, body);
      } else if (body.speed > REST_LINEAR || body.angularSpeed > REST_ANGULAR) {
        moving = true;
      }
    }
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
    if (phase !== 'moving' || !(seconds > 0) || !Number.isFinite(seconds)) return;
    ticks += seconds * HZ;
    while (ticks >= 1 - 1e-10 && phase === 'moving') {
      ticks -= 1;
      tick();
    }
  }

  reset();
  return { pens, get turn() { return turn; }, get phase() { return phase; },
    get message() { return message; }, get round() { return round; },
    get champion() { return champion; }, scores, shoot, step, reset, nextRound };
}
