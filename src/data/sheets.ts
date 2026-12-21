// The drawing set: what the menu shows as layers, top to bottom.
// `under` lists the addresses that belong to a layer, so the menu can tell
// which one the visitor is already on.
export interface Sheet { id: string; name: string; note: string; href: string; under: string[] }
export const sheets: Sheet[] = [
  { id: 'home', name: 'Home', note: 'Who I am, on one sheet', href: '/', under: [] },
  { id: 'work', name: 'Work', note: 'Projects and case files', href: '/work/', under: ['/work/'] },
  { id: 'play', name: 'Play', note: 'Chess against Gambit', href: '/play/', under: ['/play/'] },
  { id: 'tools', name: 'Toolbox', note: 'Calculators for makers', href: '/tools/', under: ['/tools/'] },
  { id: 'log', name: 'Logbook', note: '60 days, summer 2022', href: '/log/', under: ['/log/'] },
];
export const loose = [
  { name: 'Where to start', href: '/start/' },
  { name: 'On the bench', href: '/bench/' },
  { name: 'Lab', href: '/lab/' },
  { name: 'Workshop', href: '/work/workshop/' },
  { name: 'People', href: '/people/' },
  { name: 'Résumé', href: '/media/documents/Duarte-Joshua.pdf' },
  { name: 'Contact', href: '#contact' },
];
