// Keep only the last flick, independent of the renderer's frame rate. Playback
// never advances the physics world, triggers collisions, or changes the score.
export function createReplay() {
  const frames=[];
  const poses=[{},{}];
  let cursor=-1;

  function record(pens) {
    for (const pen of pens) {
      const pose=pen.fall ?? pen;
      frames.push(pose.x,pose.z,pose.angle,pose.height ?? 0,pose.pitch ?? 0,!!pose.hidden);
    }
  }
  function clear() {
    cursor=-1;
    frames.length=0;
  }
  function step(seconds) {
    cursor+=seconds*60; // 120 samples/s played at half speed
    let index=Math.floor(cursor)*12;
    if (index>=frames.length) {cursor=-1;return;}
    for (const pose of poses) {
      pose.x=frames[index++];
      pose.z=frames[index++];
      pose.angle=frames[index++];
      pose.height=frames[index++];
      pose.pitch=frames[index++];
      pose.hidden=frames[index++];
    }
  }
  return {
    record, clear, step, poses,
    get playing(){return cursor>=0;},
    get available(){return frames.length>12;},
    play(){cursor=0;step(0);},
    stop(){cursor=-1;},
  };
}
