// Game-tuned contact properties. A softer surface absorbs more of the rebound.
const plastic = {bounce:.55, slide:.18, grip:.5};
const rubber = {bounce:.13, slide:.63, grip:.94};
const metal = {bounce:.82, slide:.13, grip:.36};

function surface(body, point) {
  const profile = body.plugin.pen;
  const x = (point.x-body.position.x)*Math.cos(body.angle)
    + (point.y-body.position.y)*Math.sin(body.angle) + profile.com;
  if (profile.open && profile.capLength && x >= 70-profile.capLength) return plastic;
  if (x >= profile.metalFrom || (profile.metalTo !== undefined && x <= profile.metalTo)) return metal;
  if (profile.grip && x >= profile.grip[0] && x <= profile.grip[1]) return rubber;
  return plastic;
}

// Before Matter resolves contact, velocities here are displacement per tick.
function normalSpeed(body, point, normal) {
  const spin = body.angle - body.anglePrev;
  return normal.x*(body.position.x-body.positionPrev.x-spin*(point.y-body.position.y))
    + normal.y*(body.position.y-body.positionPrev.y+spin*(point.x-body.position.x));
}

export function resolveContact(pair, hz, onHit) {
  const {bodyA,bodyB,normal,supports,supportCount} = pair.collision;
  let weight=0, restitution=0, friction=0, grip=0, fastest=0, sound;
  // The solver accepts one set of coefficients per pair. Weight broadside
  // contacts by closing speed so a spinning tip dominates a grazing shaft.
  for (let i=0; i<supportCount; i++) {
    const point=supports[i];
    const a=surface(bodyA,point), b=surface(bodyB,point);
    const speed=Math.max(0,normalSpeed(bodyB,point,normal)-normalSpeed(bodyA,point,normal));
    weight+=speed;
    restitution+=speed*Math.sqrt(a.bounce*b.bounce);
    friction+=speed*Math.max(a.slide,b.slide);
    grip+=speed*Math.max(a.grip,b.grip);
    if (speed>fastest) {
      fastest=speed;
      sound=a===rubber || b===rubber ? 'rubber' : a===metal && b===metal ? 'metal' : 'plastic';
    }
  }
  if (!weight) return;
  pair.restitution=restitution/weight;
  pair.friction=friction/weight;
  pair.frictionStatic=grip/weight;
  const speed=fastest*hz/1000;
  if (speed>.025) onHit?.(speed,sound);
}
