import { Color, Mesh, MeshBasicMaterial, RingGeometry } from 'three';

const MIN_UP = Math.cos(12 * Math.PI / 180);
const SCAN_HINT = 'Aim at the middle of a flat, well-lit desk. Move your phone slowly.';

export function setupAR({ renderer, scene, board, camera, overlay, button, onStatus, onMode }) {
  const doc = overlay.ownerDocument;
  const enterLabel = [...button.childNodes];
  const place = doc.createElement('button');
  place.type = 'button';
  place.id = 'place-board';
  place.className = button.className;

  const reticle = new Mesh(
    new RingGeometry(0.023, 0.028, 40).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0x62ffd2, toneMapped: false }),
  );
  reticle.visible = false;
  scene.add(reticle);
  let active = null;
  const {navigator, isSecureContext} = doc.defaultView;
  const xr = navigator.xr;

  function unavailable(message) {
    button.disabled = true;
    button.textContent = 'AR unavailable';
    onStatus(`${message} Tabletop play still works.`);
  }

  async function checkSupport() {
    button.disabled = true;
    if (!isSecureContext) return unavailable('Open the HTTPS link for AR.');
    try {
      if (xr && await xr.isSessionSupported('immersive-ar')) {
        button.disabled = false;
        return;
      }
    } catch {
      // A failed probe is inconclusive. Keep the user-initiated request available.
      button.disabled = false;
      onStatus('Could not check AR support. Tap Play in AR to try.');
      return;
    }
    if (/Android/i.test(navigator.userAgent)) {
      unavailable('Open in Chrome, update Google Play Services for AR, then reload.');
    } else if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      unavailable('This browser does not offer the WebXR mode the game needs.');
    } else {
      unavailable('For AR, use Chrome on an ARCore-compatible Android phone.');
    }
  }
  checkSupport();

  function snapshot() {
    return {
      board: { position: board.position.clone(), rotation: board.quaternion.clone(), scale: board.scale.clone(), visible: board.visible },
      camera: { position: camera.position.clone(), rotation: camera.quaternion.clone(), scale: camera.scale.clone(),
        fov: camera.fov, zoom: camera.zoom, projection: camera.projectionMatrix.clone(), inverse: camera.projectionMatrixInverse.clone() },
      clearColor: renderer.getClearColor(new Color()), alpha: renderer.getClearAlpha(),
      background: scene.background, xrEnabled: renderer.xr.enabled,
    };
  }

  function restore(run) {
    if (active !== run) return;
    active = null;
    run.session.removeEventListener('end', run.onEnd);
    // Ending a session releases its native hit-test sources, including on system-initiated exit.
    const saved = run.desktop;
    board.position.copy(saved.board.position);
    board.quaternion.copy(saved.board.rotation);
    board.scale.copy(saved.board.scale);
    board.updateMatrix();
    board.updateMatrixWorld(true);
    board.visible = saved.board.visible;
    camera.position.copy(saved.camera.position);
    camera.quaternion.copy(saved.camera.rotation);
    camera.scale.copy(saved.camera.scale);
    if (camera.isPerspectiveCamera) camera.fov = saved.camera.fov;
    camera.zoom = saved.camera.zoom;
    camera.projectionMatrix.copy(saved.camera.projection);
    camera.projectionMatrixInverse.copy(saved.camera.inverse);
    camera.updateMatrix();
    camera.updateMatrixWorld(true);
    scene.background = saved.background;
    renderer.setClearColor(saved.clearColor, saved.alpha);
    renderer.xr.enabled = saved.xrEnabled;
    reticle.visible = false;
    place.remove();
    button.replaceChildren(...enterLabel);
    button.disabled = false;
    onMode('tabletop');
    onStatus(run.message || 'Back on the tabletop.');
  }

  async function leave(run, message) {
    if (active !== run || run.ending) return;
    run.ending = true;
    run.message = message;
    button.disabled = place.disabled = true;
    try {
      await run.session.end();
    } catch (error) {
      // An already-ended session can reject end() before its end event arrives.
      if (!run.message) run.message = `AR session ended: ${error.message}`;
    } finally {
      restore(run);
    }
  }

  function scan(run) {
    run.scanning = true;
    board.visible = reticle.visible = false;
    place.textContent = 'Place board';
    place.disabled = true;
    onMode('scanning');
    onStatus(SCAN_HINT);
  }

  place.addEventListener('click', () => {
    const run = active;
    if (!run || run.ending) return;
    if (!run.scanning) return scan(run);
    if (!reticle.visible) return;
    board.position.copy(reticle.position);
    board.quaternion.copy(reticle.quaternion);
    board.scale.setScalar(1); // Geometry and physics are in metres in AR.
    board.updateMatrix();
    board.updateMatrixWorld(true);
    board.visible = true;
    reticle.visible = run.scanning = false;
    place.textContent = 'Re-place board';
    onMode('placed');
    onStatus('Board placed. Pull back on your pen, then release.');
  });

  button.addEventListener('click', async () => {
    if (active) return leave(active);
    button.disabled = true;
    let run;
    let failure = 'Could not open AR. Check device support and camera permissions.';
    try {
      // Request directly from the button gesture. Without the DOM overlay there is no way to aim or place.
      const session = await xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test', 'dom-overlay'], domOverlay: { root: overlay },
      });
      run = active = { session, desktop: snapshot(), source: null, scanning: true, ending: false };
      run.onEnd = () => restore(run);
      session.addEventListener('end', run.onEnd);
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
      renderer.xr.enabled = true;
      renderer.xr.setReferenceSpaceType('local');
      button.textContent = 'Exit AR';
      button.parentElement.append(place);
      scan(run);
      failure = 'AR could not start rendering. Returned to the tabletop.';
      await renderer.xr.setSession(session);
      if (active !== run || run.ending) return;
      button.disabled = false;
      failure = 'AR surface detection is unavailable. Returned to the tabletop.';
      const viewer = await session.requestReferenceSpace('viewer');
      if (active !== run || run.ending) return;
      run.source = await session.requestHitTestSource({ space: viewer, entityTypes: ['plane'] });
    } catch (error) {
      if (run) await leave(run, failure);
      else if (error.name === 'NotSupportedError') {
        unavailable('This browser cannot start AR with surface placement and touch controls.');
      } else {
        button.disabled = false;
        const denied = error.name === 'NotAllowedError' || error.name === 'SecurityError';
        onStatus(denied ? 'AR access blocked. Check camera and AR permissions, then try again.' : failure);
      }
    }
  });

  function update(frame) {
    const run = active;
    if (!run?.source || run.ending || !run.scanning || frame?.session !== run.session) return;
    try {
      const space = renderer.xr.getReferenceSpace();
      const viewer = frame.getViewerPose(space);
      let found = false;
      if (viewer) {
        for (const hit of frame.getHitTestResults(run.source)) {
          const m = hit.getPose(space)?.transform.matrix;
          if (!m || m[5] < MIN_UP) continue; // Local +Y is the plane normal. Reject walls and undersides.
          reticle.position.set(m[12], m[13], m[14]);
          const eye = viewer.transform.position;
          reticle.rotation.y = Math.atan2(eye.x - m[12], eye.z - m[14]);
          found = true;
          break;
        }
      }
      if (found !== reticle.visible) {
        reticle.visible = found;
        place.disabled = !found;
        onStatus(found ? 'Flat surface found. Tap Place board here.' : SCAN_HINT);
      }
    } catch {
      void leave(run, 'AR surface tracking failed. Returned to the tabletop.');
    }
  }

  return { update };
}
