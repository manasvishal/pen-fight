import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Matrix4, PerspectiveCamera, Scene } from 'three';
import { setupAR } from './ar.js';

// No headset, WebGL context or global navigator needed; math and scene objects are real Three objects.
function control() {
  return {
    childNodes: ['Enter AR'], disabled: false,
    addEventListener(type, handler) { if (type === 'click') this.click = () => !this.disabled && handler(); },
    replaceChildren(...nodes) { this.childNodes = nodes; this.textContent = nodes.join(''); },
    remove() { this.parentElement.children = this.parentElement.children.filter(child => child !== this); },
  };
}

function fixture(options = {}) {
  const scene = new Scene();
  scene.background = new Color(0x334456);
  const board = new Group();
  board.position.set(0.7, -0.2, 0.1);
  board.rotation.y = 0.4;
  board.scale.setScalar(2);
  scene.add(board);
  const camera = new PerspectiveCamera(46, 1.5, 0.02, 8);
  camera.position.set(1, 2, 3);
  camera.lookAt(0, 0, 0);
  camera.zoom = 1.2;
  camera.updateProjectionMatrix();
  const source = {};
  const viewer = {};
  const session = Object.assign(new EventTarget(), {
    async requestReferenceSpace(type) { assert.equal(type, 'viewer'); return viewer; },
    async requestHitTestSource(init) {
      assert.deepEqual(init, { space: viewer, entityTypes: ['plane'] });
      if (options.failSource) throw new Error('Hit-test feature unavailable');
      return source;
    },
    async end() { this.ended = true; this.dispatchEvent(new Event('end')); },
  });
  const button = control();
  button.parentElement = { children: [button], append(child) { child.parentElement = this; this.children.push(child); } };
  const overlay = { ownerDocument: { createElement: control, defaultView: { navigator: { xr: {
    async requestSession(mode, init) {
      assert.equal(mode, 'immersive-ar');
      assert.equal(init.domOverlay.root, overlay);
      assert.deepEqual(init.requiredFeatures, ['hit-test', 'dom-overlay']);
      return session;
    },
  } } } } };
  const renderer = {
    xr: {
      enabled: false, setReferenceSpaceType() {}, getReferenceSpace: () => ({}),
      async setSession() {
        // Three normally updates the non-XR camera from its XR camera during rendering.
        camera.position.set(4, 5, 6);
        camera.rotation.set(0.2, 0.3, 0.1);
        camera.fov = 65;
        camera.zoom = 1;
        camera.updateProjectionMatrix();
      },
    },
    color: new Color(0x28323c), alpha: 0.75,
    getClearColor(target) { return target.copy(this.color); }, getClearAlpha() { return this.alpha; },
    setClearColor(color, alpha) { this.color.set(color); this.alpha = alpha; },
  };
  function desktop() {
    return {
      board: [board.position.toArray(), board.quaternion.toArray(), board.scale.toArray(), board.visible],
      camera: [camera.position.toArray(), camera.quaternion.toArray(), camera.scale.toArray(), camera.fov, camera.zoom,
        camera.projectionMatrix.toArray(), camera.projectionMatrixInverse.toArray()],
      background: scene.background?.getHex(), clear: [renderer.color.getHex(), renderer.alpha], xr: renderer.xr.enabled,
    };
  }
  const initial = desktop();
  const modes = [], messages = [];
  const { update } = setupAR({ renderer, scene, board, camera, overlay, button,
    onMode: mode => modes.push(mode), onStatus: status => messages.push(status) });
  function aim(...matrices) {
    update({ session, getViewerPose: () => ({ transform: { position: { x: 0, y: 1.5, z: 0 } } }),
      getHitTestResults(hitSource) {
        assert.equal(hitSource, source);
        return matrices.map(matrix => ({ getPose: () => ({ transform: { matrix: matrix.elements } }) }));
      },
    });
  }
  return { scene, board, renderer, session, button, modes, messages, aim, update, desktop, initial };
}

test('only a current horizontal hit can place the board; re-placement moves it and system exit restores desktop', async () => {
  const app = fixture();
  await app.button.click();
  const place = app.button.parentElement.children[1];
  assert.equal(app.board.visible, false);
  assert.equal(app.scene.background, null);
  assert.equal(app.renderer.alpha, 0);
  const wall = new Matrix4().makeRotationZ(Math.PI / 2);
  const desk = new Matrix4().makeTranslation(0, -0.6, -0.4);
  app.aim(wall);
  assert.equal(place.disabled, true);
  app.aim(desk);
  assert.equal(place.disabled, false);
  app.aim();
  assert.equal(place.disabled, true);
  app.aim(wall, desk);
  await place.click();
  assert.equal(app.board.visible, true);
  assert.deepEqual(app.board.position.toArray(), [0, -0.6, -0.4]);
  assert.deepEqual(app.board.scale.toArray(), [1, 1, 1]);
  const otherDesk = new Matrix4().makeTranslation(0.8, 0.2, -0.3);
  app.aim(otherDesk);
  assert.deepEqual(app.board.position.toArray(), [0, -0.6, -0.4]);
  await place.click();
  assert.equal(app.board.visible, false);
  assert.equal(place.disabled, true);
  app.aim(otherDesk);
  await place.click();
  assert.deepEqual(app.board.position.toArray(), [0.8, 0.2, -0.3]);
  await app.session.end();
  assert.deepEqual(app.modes, ['scanning', 'placed', 'scanning', 'placed', 'tabletop']);
  assert.deepEqual(app.desktop(), app.initial);
  assert.deepEqual(app.button.parentElement.children, [app.button]);
});

test('a failed hit-test source request ends the session and restores play on the tabletop', async () => {
  const app = fixture({ failSource: true });
  await app.button.click();
  assert.equal(app.session.ended, true);
  assert.deepEqual(app.desktop(), app.initial);
  assert.equal(app.button.disabled, false);
  assert.match(app.messages.at(-1), /surface detection/i);
  assert.deepEqual(app.modes, ['scanning', 'tabletop']);
});

test('hit-test frame errors restore the desktop just like the Exit AR button', async () => {
  for (const action of ['tracking-error', 'exit-button']) {
    const app = fixture();
    await app.button.click();
    if (action === 'exit-button') await app.button.click();
    else {
      app.update({ session: app.session, getViewerPose: () => ({ transform: {} }),
        getHitTestResults() { throw new Error('Tracking failed'); } });
      assert.match(app.messages.at(-1), /tracking failed/i);
    }
    assert.equal(app.session.ended, true);
    assert.deepEqual(app.desktop(), app.initial);
    assert.deepEqual(app.modes, ['scanning', 'tabletop']);
  }
});
