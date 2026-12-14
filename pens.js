// Game tuning, not product specifications. Distances in mm from the geometric
// middle (+ towards tip), mass in grams, drag per 1/60 s at each support.
export const profiles = [
  {
    name: 'Reynolds 045', color: 0xfaf6e5, width: 10, mass: 6, com: 0, gyration: 40,
    contacts: [[-40, .05], [40, .05]],
    description: 'Light, balanced ballpoint. Both plastic ends slide evenly. Quick to spin, easy to knock off.'
  },
  {
    name: 'Cello Gripper', color: 0x177871, width: 12, mass: 7, com: 6, gyration: 39,
    contacts: [[-54, .035], [38, .10]],
    description: 'The rubber near the tip brakes first. The cap swings wide, but long shots lose speed.'
  },
  {
    name: 'Parker Jotter', color: 0xb8c8d2, width: 10, mass: 11, com: -12, gyration: 43,
    contacts: [[-48, .045], [32, .028]],
    description: 'Heavy steel back. Hard to push, slow to launch. Hit near the tip for a longer lever.'
  },
  {
    name: 'Pilot V5', color: 0x24355a, width: 11, mass: 8, com: -5, gyration: 41,
    contacts: [[-49, .052], [24, .034]],
    description: 'Slightly back-heavy. The cap drags more than the nose, so a sideways flick can veer.'
  },
  {
    name: 'Reynolds Trimax', color: 0x414750, width: 12, mass: 9.5, com: 3, gyration: 45,
    contacts: [[-51, .041], [32, .063]],
    description: 'Wide rollerball with weight spread toward both ends. The forward grip brakes a slide. Stable on contact, harder to spin.'
  },
  {
    name: 'Linc Ocean Gel', color: 0x43afcc, width: 10, mass: 6.5, com: -3, gyration: 36,
    contacts: [[-48, .031], [42, .036]],
    description: 'Light gel pen with a slick barrel. Spins fast and glides far. Easy to overshoot on a full pull.'
  }
];
