import Matter from 'matter-js';

const { Bodies, Body, Composite, Engine } = Matter;

// Matter runs in millimetres: its default collision tolerances are pixel-sized.
// Its XY plane is the renderer's XZ plane, with no sign change in the simulation.
const MM = 1000;
const HALF_WIDTH = 200, HALF_DEPTH = 270;
const LENGTH = 140, WIDTH = 10;
const HZ = 240;
const BASE_HZ = 60; // Matter velocities are displacement per 1/60 second.
const REST_LINEAR = 4 / BASE_HZ; // 4 mm/s
const REST_ANGULAR = 0.05 / BASE_HZ; // radians/s
const ZERO = { x: 0, y: 0 };

export function createGame() {
  const pens = [0, 1].map(() => ({ x: 0, z: 0, angle: 0, out: false }));
  let engine, bodies, turn, phase, message, ticks;

  function sync(i) {
    const body = bodies[i], pen = pens[i];
    pen.x = body.position.x / MM;
    pen.z = body.position.y / MM;
    pen.angle = body.angle;
  }

  function ready(player) {
    turn = player;
    phase = 'ready';
    message = `Player ${turn + 1} to flick.`;
  }

  function reset() {
    engine = Engine.create({ gravity: { x: 0, y: 0, scale: 0 } });
    bodies = pens.map((_, i) => Bodies.rectangle(0, i ? -105 : 105, LENGTH, WIDTH, {
      frictionAir: 0.05,
      friction: 0.18,
      restitution: 0.55,
      chamfer: { radius: 3 },
    }));
    Composite.add(engine.world, bodies);
    for (let i = 0; i < pens.length; i++) {
      pens[i].out = false;
      sync(i);
    }
    ticks = 0;
    ready(0);
  }

  // dx/dz point from release back to the drag anchor (intended travel).
  // offset measures from the centre towards the local +X tip in metres.
  function shoot(dx, dz, offset = 0) {
    if (phase !== 'ready' || !Number.isFinite(offset)) return false;
    const pull = Math.hypot(dx, dz);
    if (!Number.isFinite(pull) || pull < 0.002) return false;
    const body = bodies[turn];
    const speed = Math.min(0.12, pull) * 14 * MM / BASE_HZ;
    const vx = dx / pull * speed, vz = dz / pull * speed;
    const arm = Math.max(-LENGTH / 2, Math.min(LENGTH / 2, offset * MM));
    // Applying the impulse away from the centre also gives Δω = r × J / I.
    Body.setVelocity(body, { x: vx, y: vz });
    Body.setAngularVelocity(body, arm * (Math.cos(body.angle) * vz - Math.sin(body.angle) * vx)
      * body.mass / body.inertia);
    phase = 'moving';
    message = `Player ${turn + 1} flicked.`;
    return true;
  }

  function tick() {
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
      message = pens[0].out && pens[1].out ? 'Draw — both pens fell off.'
        : `Player ${pens[0].out ? 2 : 1} wins!`;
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
    get message() { return message; }, shoot, step, reset };
}
