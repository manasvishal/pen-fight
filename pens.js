// Game tuning, not product specifications. Distances in mm from the geometric
// middle (+ towards tip), mass in grams. Contacts are [position, roughness];
// .05 is the reference plastic barrel, .10 the exposed rubber grip.
export const profiles = [
  {
    name: 'Reynolds 045', color: 0xfaf6e5, width: 10, mass: 6, com: 0, gyration: 40,
    capLength: 32, metalFrom: 66,
    contacts: [[-40, .05], [40, .05]],
    description: 'Light, balanced ballpoint. Both plastic ends slide evenly. Quick to spin, easy to knock off.'
  },
  {
    name: 'Cello Gripper', color: 0x177871, width: 12, mass: 7, com: 6, gyration: 39,
    capLength: 27, grip: [20,56], metalFrom: 56,
    contacts: [[-54, .035], [38, .10]],
    description: 'The rubber near the tip brakes first. The cap swings wide, but long shots lose speed.'
  },
  {
    name: 'Parker Jotter', color: 0xb8c8d2, width: 10, mass: 11, com: -12, gyration: 43,
    metalTo: 8, metalFrom: 55,
    contacts: [[-48, .045], [32, .028]],
    description: 'Heavy steel back. Hard to push, slow to launch. Hit near the tip for a longer lever.'
  },
  {
    name: 'Pilot V5', color: 0x24355a, width: 11, mass: 8, com: -5, gyration: 41,
    capLength: 42, metalFrom: 58,
    contacts: [[-49, .052], [24, .034]],
    description: 'Slightly back-heavy. The cap drags more than the nose, so a sideways flick can veer.'
  },
  {
    name: 'Reynolds Trimax', color: 0x414750, width: 12, mass: 9.5, com: 3, gyration: 45,
    capLength: 36, grip: [17,49], metalFrom: 53,
    contacts: [[-51, .041], [32, .063]],
    description: 'Wide rollerball with weight spread toward both ends. The forward grip brakes a slide. Stable on contact, harder to spin.'
  },
  {
    name: 'Linc Ocean Gel', color: 0x43afcc, width: 10, mass: 6.5, com: -3, gyration: 36,
    capLength: 29, metalFrom: 56,
    contacts: [[-48, .031], [42, .036]],
    description: 'Light gel pen with a slick barrel. Spins fast and glides far. Easy to overshoot on a full pull.'
  }
];

// Open pens post the cap at the rear. Closing moves it to the writing end,
// replacing the front contact with hard plastic. Jotter retracts instead.
export const closedProfiles = profiles.map((open,index) => {
  const [com, frontDrag] = [[10,.043],[15,.043],[-13,.028],[8,.045],[14,.046],[9,.035]][index];
  const contacts = index === 2 ? open.contacts : [[-44,open.contacts[0][1]],[54,frontDrag]];
  return {...open, open, com, contacts,
    gyration: Math.sqrt(open.gyration**2 + open.com**2 - com**2)};
});
