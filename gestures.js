// Resolve a touch sequence once. A second finger can claim the camera only
// before a pull starts. Never turn the last finger of a pinch into a new shot.
export function bindGestures(canvas, actions) {
  const fingers = new Map();
  let gesture = null, lastTap = null;

  function pair() {
    const [a, b] = fingers.values();
    return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, span: Math.max(1, Math.hypot(a.x-b.x,a.y-b.y)) };
  }

  function cancel() {
    fingers.clear();
    gesture = lastTap = null;
    actions.clear();
  }

  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 0 && e.button !== 2) return;
    const x = e.clientX, y = e.clientY;
    if (!fingers.size && !actions.enabled()) return;
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, {x,y});
    if (fingers.size > 1) {
      lastTap = null;
      if (fingers.size === 2 && gesture?.kind === 'pending') {
        actions.clear();
        gesture = actions.tabletop() ? {kind:'camera', start:pair(), view:actions.view()} : null;
      }
      return;
    }
    if (e.button === 2) {
      lastTap = null;
      gesture = actions.tabletop() ? {kind:'mouse', x,y,view:actions.view()} : null;
      return;
    }
    const target = actions.pick(x,y);
    gesture = {kind:'pending', id:e.pointerId, x,y, target, time:e.timeStamp};
  });

  function move(e) {
    const finger = fingers.get(e.pointerId);
    if (!finger || !gesture) return;
    finger.x = e.clientX;
    finger.y = e.clientY;
    const g = gesture;
    if (g.kind === 'camera') {
      const now = pair();
      actions.rotate(g.view, now.x-g.start.x, now.y-g.start.y, now.span/g.start.span);
      return;
    }
    const dx = finger.x-g.x, dy = finger.y-g.y;
    if (g.kind === 'mouse') {
      actions.rotate(g.view,dx,dy,1);
      return;
    }
    if (g.id !== e.pointerId) return;
    if (g.kind === 'pending') {
      if (Math.hypot(dx,dy) < 7) return;
      lastTap = null;
      if (!actions.begin(g.target)) { gesture = null; return; }
      g.kind = 'shot';
    }
    actions.aim(dx,dy);
  }
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', e => {
    if (!fingers.has(e.pointerId)) return;
    const g = gesture;
    if (g?.id === e.pointerId) {
      move(e);
      if (gesture?.kind === 'shot') actions.fire();
      else if (gesture?.kind === 'pending') {
        if (g.target !== null) {
          lastTap = null;
          actions.select(g.target);
        } else if (actions.tabletop() && e.timeStamp-g.time < 300) {
          if (lastTap && e.timeStamp-lastTap.time < 350 && Math.hypot(g.x-lastTap.x,g.y-lastTap.y) < 32) {
            lastTap = null;
            actions.reset();
          } else lastTap = {x:g.x, y:g.y, time:e.timeStamp};
        }
      }
      actions.clear();
      gesture = null;
    } else if (g?.kind === 'camera' || g?.kind === 'mouse') gesture = null;
    fingers.delete(e.pointerId);
  });
  function interrupt(e) { if (fingers.has(e.pointerId)) cancel(); }
  canvas.addEventListener('lostpointercapture', interrupt);
  canvas.addEventListener('pointercancel', interrupt);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    if (fingers.size || !actions.tabletop() || !actions.enabled()) return;
    e.preventDefault();
    actions.rotate(actions.view(),0,0,Math.exp(-e.deltaY*.001));
  }, {passive:false});
  return cancel;
}
