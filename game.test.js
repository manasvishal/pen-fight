import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame } from './game.js';

function settle(game) {
  for (let frame = 0; frame < 360 && game.phase === 'moving'; frame++) game.step(1 / 60);
  assert.notEqual(game.phase, 'moving', 'desk friction must end a shot');
}

const poses = game => game.pens.map(pen => ({ ...pen }));

test('a flick takes one turn, locks the other player out, and stops under friction', () => {
  const g = createGame();
  const before = poses(g);
  assert.equal(g.shoot(0, 0), false);
  assert.equal(g.shoot(0.013, 0), true);
  assert.equal(g.shoot(-0.1, 0), false);
  g.step(1 / 60);
  assert.equal(g.phase, 'moving');
  assert.equal(g.turn, 0);
  settle(g);
  assert.equal(g.phase, 'ready');
  assert.equal(g.turn, 1);
  assert.ok(g.pens[0].x > before[0].x);
  assert.deepEqual(g.pens[1], before[1]);
  const stopped = poses(g);
  g.step(0.5);
  assert.deepEqual(g.pens, stopped);
  assert.equal(g.shoot(-0.013, 0), true);
  settle(g);
  assert.ok(g.pens[1].x < before[1].x);
  assert.equal(g.turn, 0);
});

test('signed contact offset produces opposite spin without reversing translation', () => {
  function flick(offset) {
    const g = createGame();
    g.shoot(0, 0.014, offset);
    g.step(1 / 30);
    assert.ok(g.pens[0].z > 0.105);
    return g.pens[0].angle;
  }
  assert.ok(flick(0.05) > 0);
  assert.ok(flick(-0.05) < 0);
  assert.equal(flick(0), 0);
});

test('a broadside hit transfers momentum identically at two render rates', () => {
  function play(hz) {
    const g = createGame();
    const initial = g.pens[1].z;
    g.shoot(0, -0.10);
    for (let i = 0; i < hz / 3; i++) g.step(1 / hz);
    assert.ok(g.pens[1].z < initial - 0.01, 'the stationary opponent was pushed');
    return g;
  }
  assert.deepEqual(poses(play(30)), poses(play(120)));
});

test('overhang is safe until the centre crosses; a self-knockout awards the opponent', () => {
  const g = createGame();
  g.shoot(0.1, 0);
  for (let i = 0; i < 120 && g.pens[0].x <= 0.14; i++) g.step(1 / 120);
  assert.ok(g.pens[0].x > 0.14 && g.pens[0].x < 0.2);
  assert.equal(g.pens[0].out, false);
  settle(g);
  assert.ok(g.pens[0].x > 0.2);
  assert.equal(g.pens[0].out, true);
  assert.equal(g.phase, 'over');
  assert.match(g.message, /player 2 wins/i);
  assert.equal(g.shoot(0, 0.1), false);
});

test('both pens leaving on the same shot is a draw, even on different ticks', () => {
  const g = createGame();
  // Player 1 advances; Player 2 retreats close to the far edge. On the
  // next broadside hit the defender falls first, followed by the attacker.
  assert.equal(g.shoot(0, -0.025), true);
  settle(g);
  assert.equal(g.shoot(0, -0.034), true);
  settle(g);
  assert.equal(g.shoot(0, -0.12), true);
  let oneOutWhileMoving = false;
  for (let i = 0; i < 1440 && g.phase === 'moving'; i++) {
    g.step(1 / 240);
    if (g.pens[0].out !== g.pens[1].out && g.phase === 'moving') oneOutWhileMoving = true;
  }
  assert.ok(oneOutWhileMoving);
  assert.ok(g.pens.every(pen => pen.out));
  assert.equal(g.phase, 'over');
  assert.match(g.message, /draw/i);
});

test('reset cancels an in-flight shot and restores the same renderer-facing records', () => {
  const g = createGame();
  const records = [...g.pens];
  const initial = poses(g);
  g.shoot(0, -0.10);
  g.step(0.25);
  g.reset();
  assert.equal(g.turn, 0);
  assert.equal(g.phase, 'ready');
  assert.equal(g.pens[0], records[0]);
  assert.equal(g.pens[1], records[1]);
  g.step(0.25);
  assert.deepEqual(g.pens, initial);
  assert.equal(g.shoot(0, -0.10), true);
});
