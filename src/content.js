// Every word, price and project on the site lives here. Values marked DEMO are placeholders.

export const about = {
  lines: ['Most sites', 'get scrolled.', 'Mine get', 'played with.'],
  body: "I'm dwdimk. I design and build for the browser: layout, motion, 3D and the code underneath. You talk directly to the person who makes the thing.",
};

export const services = {
  web: {
    title: ['Website', 'Development'],
    body: 'Clean, fast sites built from scratch, where every block has a reason to be on the page.',
    hint: 'Point at the page to take it apart',
    hintTouch: 'Tap the page to take it apart',
  },
  interactive: {
    title: ['Interactive', 'Websites'],
    body: 'Pages that answer back. The cursor stops being an arrow and starts being a hand.',
    hint: 'Press the surface',
  },
  spatial: {
    title: ['3D', 'Experiences'],
    body: 'Products and places people can pick up, turn around and open, right in the browser.',
    hint: 'Drag to turn it, click to open it',
  },
  custom: {
    title: ['Custom Digital', 'Experiences'],
    body: 'Some ideas have no category yet. Bring one, and the work takes its shape.',
    hint: 'Click the coffee to change its shape',
  },
};

// DEMO prices. `at` is the height of the mark on the glass, from 0 to 1.
export const pricing = [
  { at: 0.2, mark: 'Shot', price: 60, name: 'A single shot', body: 'One page with one strong idea.', time: 'About a week', includes: ['Landing page', 'Responsive layout', 'Light motion'] },
  { at: 0.44, mark: 'Mug', price: 180, name: 'A full mug', body: 'A complete site with its own character.', time: 'Three to four weeks', includes: ['Up to six pages', 'Custom visual design', 'Scroll animation'] },
  { at: 0.68, mark: 'Pot', price: 420, name: 'The whole pot', body: 'An interactive site built around a 3D scene.', time: 'Five to eight weeks', includes: ['Modelled 3D scene', 'Interactive elements', 'Performance tuning'] },
  { at: 0.92, mark: 'Roastery', price: 900, name: 'The roastery', body: 'Something nobody has built before.', time: 'Planned together', includes: ['Concept from zero', 'Custom shaders and physics', 'Support after launch'] },
];

// DEMO projects. The artwork of each one is a shader in scene/Zoetrope.jsx (same order).
export const projects = [
  { name: 'Low Tide', kind: 'Audio archive', body: 'A listening room for field recordings. The sea level on the page follows the volume of the track.' },
  { name: 'Kiln 9', kind: 'Ceramics shop', body: 'A small studio store where every glaze is a live material you can turn under the light.' },
  { name: 'Night Bus', kind: 'Interactive story', body: 'A short story told through a bus window. Scroll drives the bus, the city writes the chapters.' },
  { name: 'Halftone', kind: 'Print festival', body: 'A festival identity made of dots that swell toward the cursor and settle into a schedule.' },
  { name: 'Contour', kind: 'Trail planner', body: 'Hiking routes drawn on breathing topographic maps, light enough to open on a ridge.' },
  { name: 'Orbital', kind: 'Watch launch', body: 'A product page that works like a movement: one gear turns and the whole page follows.' },
];

// Where each sugar cube leads.
export const contacts = [
  { id: 'mail', label: 'Email', mark: '@', href: 'mailto:tutmyrobloks@gmail.com' },
  { id: 'telegram', label: 'Telegram', mark: 'tg', href: 'https://t.me/dwdimk' },
  { id: 'github', label: 'GitHub', mark: 'gh', href: 'https://github.com/tutmyrobloks-coder/coffee-website' },
];
