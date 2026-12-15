import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame } from './game.js';
import { profiles, closedProfiles } from './pens.js';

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
  assert.ok(flick(0.07) > flick(0.035) && flick(0.035) > 0);
  assert.ok(flick(-0.07) < flick(-0.035) && flick(-0.035) < 0);
  assert.equal(flick(0), 0);
});

test('the same impulse launches a light pen faster and a weighted pen pivots about its balance point', () => {
  const g = createGame();
  const [light,,heavy] = profiles;
  function launch(profile, offset) {
    g.reset(profile);
    g.shoot(0, -.025, offset);
    g.step(1/240);
    return {...g.pens[0]};
  }
  assert.ok(launch(light, 0).z < launch(heavy, 0).z);
  assert.ok(launch(heavy, 0).angle < 0);
  assert.ok(launch(heavy, -.025).angle > 0);
});

test('a sideways push through the balance point turns about the grippy end', () => {
  const g = createGame();
  function slide(profile) {
    g.reset(profile);
    g.shoot(0, -.02, profile.com/1000);
    g.step(.15);
    return g.pens[0].angle;
  }
  assert.equal(slide(profiles[0]), 0);
  assert.ok(slide(profiles[1]) > .01);
  assert.ok(slide(profiles[3]) < -.01);
});

test('mass resists launch and moving the same weight outward resists spin', () => {
  function launch(profile, offset=.06) {
    const g=createGame();
    g.reset(profile);
    g.shoot(0,-.02,offset);
    g.step(1/240);
    return g.pens[0];
  }
  const light=launch(profiles[0]);
  const heavy=launch({...profiles[0],mass:12});
  const spread=launch({...profiles[0],gyration:50});
  assert.ok(heavy.z>light.z && Math.abs(heavy.angle)<Math.abs(light.angle));
  assert.ok(Math.abs(spread.angle)<Math.abs(light.angle));
  // A centre flick isolates translation: an end flick can reverse slip at
  // the rear pad and change net friction as well as the rate of rotation.
  assert.equal(launch(spread.profile,0).z,launch(light.profile,0).z);
});

test('a rougher finish raises breakaway and shortens both slides and spins', () => {
  function play(surface) {
    const g=createGame();
    g.reset(profiles[0],profiles[0],surface);
    const threshold=g.minimumPull();
    assert.equal(g.shoot(threshold*.99,0),false);
    g.shoot(.018,0);
    settle(g);
    const distance=g.pens[0].x;
    g.reset();
    g.shoot(0,-.016,.065);
    settle(g);
    return {threshold,distance,spin:Math.abs(g.pens[0].angle)};
  }
  const slick=play('polished'), normal=play('wood'), rough=play('rough');
  assert.ok(slick.threshold<normal.threshold && normal.threshold<rough.threshold);
  assert.ok(slick.distance>normal.distance && normal.distance>rough.distance);
  assert.ok(slick.spin>normal.spin && normal.spin>rough.spin);
});

test('a rubber front pad stops contributing once it hangs over the edge', () => {
  const game=createGame();
  game.reset(profiles[1]);
  const balanced=game.minimumPull();
  game.shoot(.060,0);
  settle(game);
  assert.ok(game.pens[0].x+.038>.2 && !game.pens[0].out);
  game.shoot(.01,0);
  settle(game);
  assert.ok(game.minimumPull()<balanced*.6);
});

test('Ocean Gel glides farther and spins faster than Trimax for equal flicks', () => {
  const g=createGame();
  function play(profile) {
    g.reset(profile);
    g.shoot(0,-.015,.065);
    settle(g);
    return {...g.pens[0]};
  }
  const trimax=play(profiles[4]), ocean=play(profiles[5]);
  assert.ok(ocean.z < trimax.z);
  assert.ok(Math.abs(ocean.angle) > Math.abs(trimax.angle));
});

test('either edge can spin every model and reset retains the matchup', () => {
  const g = createGame();
  for (const profile of profiles) {
    g.reset(profile, profiles[2]);
    for (const sign of [1,-1]) {
      g.shoot(0, .015, sign*.07);
      settle(g);
      assert.ok(sign*g.pens[0].angle > .1, profile.name);
      g.reset();
      assert.equal(g.pens[0].profile, profile);
      assert.equal(g.pens[1].profile, profiles[2]);
    }
  }
});

test('hits follow contact, not flicks, and harder impacts sound stronger after a reset', () => {
  const impacts=[];
  const game=createGame(speed=>impacts.push(speed));
  game.shoot(.01,0);
  settle(game);
  assert.deepEqual(impacts,[]);
  for(const pull of [.075,.12]){
    game.reset();
    game.shoot(0,-pull);
    game.step(.05);
    assert.equal(game.phase,'moving');
    settle(game);
  }
  assert.equal(impacts.length,2);
  assert.ok(impacts[1]>impacts[0] && impacts[0]>0);
});

test('below breakaway a rubber grip holds while a slick gel pen slides', () => {
  const g=createGame();
  g.reset(profiles[1]);
  assert.equal(g.shoot(.0026,0),false);
  assert.equal(g.canReplay,false);
  g.reset(profiles[5]);
  assert.equal(g.shoot(.0026,0),true);
  settle(g);
  assert.ok(g.pens[0].x>0);
});

test('an end flick transfers rotation to the other pen on contact', () => {
  function spin(arm) {
    const g=createGame();
    g.shoot(0,-.11,arm);
    g.step(.28);
    return g.pens[1].angle;
  }
  const left=spin(-.065), right=spin(.065);
  assert.ok(Math.abs(left)>.01 && left*right<0);
});

test('a tipping knockout replays at half speed without scoring twice or changing turns', () => {
  const g=createGame();
  g.shoot(.12,0);
  g.step(.2);
  const fall=g.pens[0].fall;
  assert.ok(fall.height<0 && fall.pitch<0 && !fall.hidden);
  const halfway={...fall};
  settle(g);
  assert.ok(fall.hidden);
  assert.deepEqual(g.scores,[0,1]);
  g.toggleReplay();
  g.step(.4);
  assert.equal(g.phase,'replay');
  assert.equal(g.display[0].pitch,halfway.pitch);
  assert.equal(g.display[0].height,halfway.height);
  g.nextRound();
  assert.equal(g.round,1);
  g.step(5);
  assert.equal(g.phase,'over');
  assert.deepEqual(g.scores,[0,1]);
  g.nextRound();
  g.toggleReplay();
  assert.equal(g.shoot(.12,0),false);
  g.toggleReplay();
  assert.equal(g.turn,1);
  assert.equal(g.display[0].out,false);
  assert.equal(g.phase,'ready');
  g.reset();
  assert.equal(g.canReplay,false);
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

test('a closed pen can settle over the edge but falls sooner on the cap side', () => {
  const g=createGame();
  g.reset(closedProfiles[0],profiles[1]);
  g.shoot(.034,0);
  settle(g);
  assert.ok(g.pens[0].x+.07>.2 && !g.pens[0].out);
  g.reset();
  g.shoot(.10,0);
  settle(g);
  assert.ok(g.pens[0].out && g.pens[0].x<.2);
  g.nextRound();
  assert.equal(g.pens[0].profile,closedProfiles[0]);
  assert.equal(g.pens[1].profile,profiles[1]);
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
  assert.deepEqual(g.scores, [0,0]);
  assert.equal(g.phase, 'over');
  assert.match(g.message, /draw/i);
});

test('a knockout counts once; openers alternate and first to three stays won until rematch', () => {
  const g=createGame();
  for(let i=0;i<5;i++){
    assert.equal(g.turn,i%2);
    assert.equal(g.round,i+1);
    g.shoot(.12,0);
    g.nextRound();
    settle(g);
    g.step(5);
    assert.deepEqual(g.scores,[Math.floor((i+1)/2),Math.ceil((i+1)/2)]);
    g.nextRound();
  }
  assert.equal(g.champion,1);
  assert.equal(g.phase,'over');
  g.reset();
  assert.deepEqual(g.scores,[0,0]);
  assert.equal(g.round,1);
  assert.equal(g.champion,null);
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
