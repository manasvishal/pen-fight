// Layer a hand-rung school bell and rising koel calls over distant recess.
// Bake the cues once into the decoded loop rather than running timers during XR.
function decorateYard(buffer) {
  const rate = buffer.sampleRate;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    const fade = Math.floor(rate * .25);
    for (let i = 0; i < fade; i++) {
      data[i] *= i/fade;
      data[data.length-1-i] *= i/fade;
    }
    for (const time of [1.2, 1.69, 2.18]) {
      const start = Math.floor(time*rate);
      for (let i = 0; i < 2*rate; i++) {
        const t = i/rate, phase = 2*Math.PI*t;
        data[start+i] += .037*Math.exp(-2.8*t)*(Math.sin(790*phase) +
          .45*Math.sin(1213*phase) + .24*Math.sin(2091*phase));
      }
    }
    for (const time of [13, 14, 15.1, 32, 33.2]) {
      const start = Math.floor(time*rate);
      for (let i = 0; i < .54*rate; i++) {
        const t = i/rate;
        data[start+i] += .017*Math.sin(Math.PI*t/.54)**2 * Math.sin(2*Math.PI*(470*t + 235*t*t));
      }
    }
  }
}

export function setupSound(ambience, hits, balance, notice) {
  let ctx, room, impacts, yard, pending, lastHit = -1;
  const taps = new Map();
  function mix() {
    const amount = balance.valueAsNumber / 100;
    balance.setAttribute('aria-valuetext', `${100-balance.valueAsNumber}% school, ${balance.value}% pen hits`);
    if (!ctx) return;
    room.gain.setTargetAtTime(ambience.checked ? Math.sqrt(1-amount) : 0, ctx.currentTime, .015);
    impacts.gain.setTargetAtTime(hits.checked ? Math.sqrt(amount) : 0, ctx.currentTime, .015);
  }
  async function startYard() {
    const response = await fetch(`${import.meta.env.BASE_URL}recess.mp3`);
    if (!response.ok) throw new Error('Recess recording unavailable');
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    decorateYard(buffer);
    yard = ctx.createBufferSource();
    yard.buffer = buffer;
    yard.loop = true;
    const wall = ctx.createBiquadFilter();
    wall.frequency.value = 3200;
    yard.connect(wall).connect(room);
    yard.start();
    const fan = ctx.createOscillator(), hum = ctx.createGain();
    fan.frequency.value = 100;
    hum.gain.value = .009;
    fan.connect(hum).connect(room);
    fan.start();
  }
  async function update() {
    if (!ambience.checked && !hits.checked || document.hidden) {
      if (ctx) await ctx.suspend();
      return;
    }
    if (!ctx) {
      ctx = new AudioContext();
      room = ctx.createGain();
      impacts = ctx.createGain();
      room.gain.value = impacts.gain.value = 0;
      room.connect(ctx.destination);
      impacts.connect(ctx.destination);
    }
    mix();
    await ctx.resume();
    if (ambience.checked && !yard && !pending) {
      notice.textContent = 'Loading school sounds…';
      pending = startYard();
      try {
        await pending;
        notice.textContent = '';
      } catch {
        ambience.checked = false;
        notice.textContent = 'School audio unavailable. Turn it on to retry.';
      } finally {
        pending = null;
      }
    }
  }
  ambience.onchange = hits.onchange = update;
  balance.oninput = mix;
  document.addEventListener('visibilitychange', update);
  mix();

  function makeTap(material) {
    const metal=material==='metal', soft=material==='rubber';
    const sound = ctx.createBuffer(1, Math.floor(ctx.sampleRate*(metal?.24:.095)), ctx.sampleRate);
    const samples = sound.getChannelData(0);
    for (let i=0; i<samples.length; i++) {
      const t=i/ctx.sampleRate;
      const click=(Math.random()-.5)*Math.exp(-510*t)*(soft?.16:1);
      const pitch=metal?3100:soft?620:1740;
      const shell=.31*Math.sin(2*Math.PI*pitch*t)*Math.exp(-(metal?27:soft?200:150)*t);
      const wood=.23*Math.sin(2*Math.PI*430*t)*Math.exp(-68*t);
      samples[i]=click+shell+wood;
    }
    return sound;
  }

  return (speed,material) => {
    if (!hits.checked || !ctx || ctx.state !== 'running' || ctx.currentTime-lastHit < .045) return;
    lastHit = ctx.currentTime;
    if(!taps.has(material))taps.set(material,makeTap(material));
    const source=ctx.createBufferSource(), volume=ctx.createGain();
    volume.gain.value=Math.sqrt(Math.min(1,speed/1.2));
    source.buffer=taps.get(material);
    source.connect(volume).connect(impacts);
    source.start();
  };
}
