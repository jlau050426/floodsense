// The sensor simulator. Each scenario is a set of readings a real sensor network would send,
// plus the plain-language message residents see.
// `river` holds 19 hourly levels in metres: 12 hours ago up to now (13 readings), then 6 forecast hours.

const ORDER = ['calm', 'rain', 'warning', 'flood'];

const SCENARIOS = {
  calm: {
    level: 'Safe',
    label: 'All clear',
    title: 'No flooding expected',
    message: 'The river is at a normal level.',
    steps: [
      'Nothing to do right now.',
      'It is a good time to pack an emergency bag.'
    ],
    expected: { depthM: 0, text: 'No flood water expected.' },
    zoneRadiusM: 0,
    rainfall: 2,
    soil: 41,
    river: [2.0, 2.0, 2.1, 2.1, 2.0, 2.0, 2.1, 2.1, 2.1, 2.0, 2.1, 2.1, 2.1, 2.1, 2.2, 2.2, 2.2, 2.1, 2.1],
    alerts: [
      { minutesAgo: 320, message: 'Low flood risk today', level: 'Safe' }
    ]
  },
  rain: {
    level: 'Watch',
    label: 'Be prepared',
    title: 'Heavy rain. Flooding is possible.',
    message: 'Heavy rain upstream is making the river rise. Get ready, just in case.',
    steps: [
      'Charge your phone and power bank.',
      'Pack your emergency bag.',
      'Check this page again in an hour.'
    ],
    expected: { depthM: 0.15, text: 'Maybe up to your ankles (about 15 cm).' },
    zoneRadiusM: 250,
    rainfall: 28,
    soil: 68,
    river: [2.0, 2.1, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 3.0, 3.1, 3.2, 3.3, 3.4, 3.4, 3.5, 3.5],
    alerts: [
      { minutesAgo: 30, message: 'Heavy rain upstream', level: 'Watch' },
      { minutesAgo: 110, message: 'The river is rising slowly', level: 'Watch' },
      { minutesAgo: 320, message: 'Low flood risk today', level: 'Safe' }
    ]
  },
  warning: {
    level: 'Warning',
    label: 'Flood warning',
    title: 'Flooding is likely in the next 6 hours',
    message: 'The river is close to overflowing. Get ready to leave.',
    steps: [
      'Move important things upstairs.',
      'Pack your emergency bag.',
      'Charge your phone.',
      'Find your nearest shelter.'
    ],
    expected: { depthM: 0.5, text: 'Up to your knees (about 50 cm).' },
    zoneRadiusM: 600,
    rainfall: 46,
    soil: 87,
    river: [2.2, 2.3, 2.4, 2.5, 2.7, 2.8, 3.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 4.0, 4.1, 4.2],
    alerts: [
      { minutesAgo: 5, message: 'Flood warning for Taman Sri Muda', level: 'Warning' },
      { minutesAgo: 40, message: 'The river upstream is rising fast', level: 'Watch' },
      { minutesAgo: 85, message: 'Neighbours report overflowing drains on 3 streets', level: 'Watch' },
      { minutesAgo: 170, message: 'Very heavy rain upstream', level: 'Watch' }
    ]
  },
  flood: {
    level: 'Danger',
    label: 'Flooding now',
    title: 'Your street is flooding',
    message: 'Leave now if you can. If you cannot, go to the highest floor.',
    steps: [
      'Go to a shelter or the highest floor.',
      'Switch off the main power if it is safe.',
      'If you are trapped, send an SOS or call 999.'
    ],
    expected: { depthM: 1.2, text: 'About waist high (1.2 m) and rising.' },
    zoneRadiusM: 900,
    rainfall: 61,
    soil: 98,
    river: [2.6, 2.8, 3.0, 3.2, 3.4, 3.6, 3.7, 3.8, 3.9, 4.0, 4.1, 4.2, 4.3, 4.4, 4.5, 4.5, 4.4, 4.3, 4.2],
    alerts: [
      { minutesAgo: 2, message: 'Your street is flooding', level: 'Danger' },
      { minutesAgo: 5, message: 'Flood warning for Taman Sri Muda', level: 'Warning' },
      { minutesAgo: 40, message: 'The river upstream is rising fast', level: 'Watch' },
      { minutesAgo: 170, message: 'Very heavy rain upstream', level: 'Watch' }
    ]
  }
};

module.exports = { ORDER, SCENARIOS };
