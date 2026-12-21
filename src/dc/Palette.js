import { DCLogic, mount } from './runtime.js';
import { setPaper } from '../paper.js';

// The command menu: Cmd/Ctrl+K or "/" from anywhere, or the button in the header.
const EMAIL = 'joshua.duarte151@gmail.com';
const RESUME = '/media/documents/Duarte-Joshua.pdf';

const COMMANDS = [
  { g: 'Go to', code: '→', label: 'Where to start: three routes', hint: 'New here?', href: '/start/', key: 'start route hiring engineer friend' },
  { g: 'Go to', code: '01', label: 'About', hint: 'Sheet 01', href: '/#about', key: 'about' },
  { g: 'Go to', code: '02', label: 'How I work: take the board apart', hint: 'Sheet 02', href: '/#asm', key: 'board' },
  { g: 'Go to', code: 'A', label: 'Hardware', hint: 'Detail A', href: '/#hardware', key: 'hardware' },
  { g: 'Go to', code: 'T', label: 'Will it fit? Tolerance stack-up', hint: 'Try it', href: '/lab/#stack', key: 'stack' },
  { g: 'Go to', code: 'P', label: 'Part or process? Run chart', hint: 'Try it', href: '/lab/#process', key: 'process' },
  { g: 'Go to', code: 'S', label: 'How the board sees', hint: 'Try it', href: '/work/gambit/sensing/', key: 'sensors' },
  { g: 'Go to', code: 'A1', label: 'Treadmill project page', hint: 'Case study', href: '/work/treadmill/', key: 'treadmill' },
  { g: 'Go to', code: 'A3', label: 'Vision Pro packaging', hint: 'Case study', href: '/work/vision-pro/', key: 'packaging' },
  { g: 'Go to', code: 'A7', label: 'Scissor lift', hint: 'Case study', href: '/work/scissor-lift/', key: 'lift' },
  { g: 'Go to', code: 'A', label: 'Gimbal: drive the camera', hint: 'Case study', href: '/work/gimbal/', key: 'gimbal camera slider' },
  { g: 'Go to', code: 'T', label: 'The Right Left: would you go?', hint: 'Try it', href: '/work/right-left/', key: 'left turn game hackathon' },
  { g: 'Go to', code: 'B', label: 'Aucosto', hint: 'Case study', href: '/work/aucosto/', key: 'aucosto planner' },
  { g: 'Go to', code: 'F', label: 'Reports on file', hint: '8 documents', href: '/reports/', key: 'reports' },
  { g: 'Go to', code: 'G', label: 'Play Gambit', hint: 'You are white', href: '/play/', key: 'gambit' },
  { g: 'Go to', code: 'B', label: 'Software', hint: 'Detail B', href: '/#software', key: 'software' },
  { g: 'Go to', code: 'C', label: 'Workshop', hint: 'Detail C', href: '/#workshop', key: 'workshop' },
  { g: 'Go to', code: '△', label: 'Experience', hint: 'Revisions', href: '/#experience', key: 'experience' },
  { g: 'Go to', code: '03', label: 'All work', hint: '23 items', href: '/work/', key: 'work' },
  { g: 'Go to', code: 'G', label: 'Gambit project page', hint: 'Case study', href: '/work/gambit/', key: 'gambit chess case' },
  { g: 'Go to', code: '60', label: 'Logbook: 60 days', hint: 'Summer 2022', href: '/log/', key: 'blog log' },
  { g: 'Go to', code: 'BL', label: 'Original blog index', hint: 'As written', href: '/blog/blog.html', key: 'blog old' },
  { g: 'Go to', code: 'M', label: 'Made by hand', hint: '7 pieces', href: '/work/workshop/', key: 'workshop wood leather sewing chair' },
  { g: 'Go to', code: 'UP', label: 'On the bench', hint: 'Up next', href: '/bench/', key: 'bench next planned building github' },
  { g: 'Go to', code: 'P', label: 'People', hint: 'Community', href: '/people/', key: 'people community shpe hola' },
  { g: 'Go to', code: 'R', label: 'Site revisions', hint: 'Since 2020', href: '/revisions/', key: 'revisions history' },
  { g: 'Go to', code: 'JD', label: 'Maker toolbox', hint: 'Calculators', href: '/tools/', key: 'tools' },
  { g: 'Go to', code: '←', label: 'Previous site', hint: 'Archive', href: '/archive/', key: 'archive' },
  { g: 'Do', code: '↓', label: 'Download résumé', hint: 'PDF', href: RESUME, key: 'resume' },
  { g: 'Do', code: '@', label: 'Copy email address', hint: 'Clipboard', copy: EMAIL },
  { g: 'Do', code: '✉', label: 'Write me an email', hint: 'Mail', href: 'mailto:' + EMAIL },
  { g: 'Do', code: 'in', label: 'Open LinkedIn', hint: 'New page', href: 'https://www.linkedin.com/in/joshua-duarte/' },
  { g: 'Do', code: '⌀', label: 'Inspect this page', hint: 'It measures itself', inspect: true, key: 'inspect measure contrast' },
  { g: 'Do', code: '□', label: 'Paper: vellum', hint: 'Light', paper: 'vellum', key: 'vellum light theme' },
  { g: 'Do', code: '▦', label: 'Paper: blueprint', hint: 'Blue', paper: 'blueprint', key: 'blueprint blue theme' },
  { g: 'Do', code: '■', label: 'Paper: black line', hint: 'As drawn', paper: '', key: 'dark black theme' },
  { g: 'Do', code: '✎', label: 'Watch the home page draw itself', hint: '2 seconds', href: '/?draw', key: 'draw intro opening' },
  { g: 'Do', code: '</>', label: 'Open GitHub', hint: 'New page', href: 'https://github.com/joshuaaduarte' },
  { g: 'Hidden', code: '>_', label: 'Terminal mode', hint: 'For the curious', term: true },
];

class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = { open: false, mode: 'pal', q: '', active: 0, toast: '', cmd: '', lines: this.banner() };
    this.returnTo = null;
  }
  componentDidMount() {
    document.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        this.state.open ? this.close() : this.show();
      } else if (e.key === '/' && !typing && !this.state.open) {
        e.preventDefault();
        this.show();
      } else if (e.key === 'Escape' && this.state.open) {
        this.close();
      }
    });
    if (new URLSearchParams(location.search).has('inspect')) import('../inspect.js').then((m) => m.start());
    document.querySelectorAll('[data-open-palette]').forEach((b) => b.addEventListener('click', () => this.show()));
  }
  banner() {
    return [
      { text: 'JD-TTY · joshuaduarte.com · Rev A', color: '#A49F96' },
      { text: 'You found the terminal. Type help to see what it does.', color: '#A49F96' },
      { text: ' ', color: '#A49F96' },
    ];
  }
  focus(id) {
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) el.focus();
    }, 0);
  }
  show() {
    this.returnTo = document.activeElement;
    this.setState({ open: true, mode: 'pal', q: '', active: 0, toast: '' });
    this.focus('pq');
  }
  close() {
    this.setState({ open: false });
    if (this.returnTo && this.returnTo.focus) this.returnTo.focus();
  }
  go(href) {
    this.close();
    if (/^https?:/.test(href)) window.open(href, '_blank', 'noopener');
    else window.location.href = href;
  }
  run(c) {
    if (c.paper !== undefined) {
      setPaper(c.paper);
      this.close();
    } else if (c.term) {
      this.setState({ mode: 'term', q: '', active: 0, toast: '', cmd: '', lines: this.banner() });
      this.focus('tq');
    } else if (c.inspect) {
      this.close();
      import('../inspect.js').then((m) => m.start());
    } else if (c.copy) {
      const done = () => this.setState({ toast: 'Copied ' + c.copy });
      if (navigator.clipboard) navigator.clipboard.writeText(c.copy).then(done, () => this.setState({ toast: c.copy }));
      else this.setState({ toast: c.copy });
    } else {
      this.go(c.href);
    }
  }
  reply(raw) {
    const cmd = raw.trim(), lc = cmd.toLowerCase();
    const out = (t) => ({ text: t, color: '#D8D3CA' });
    const hi = (t) => ({ text: t, color: '#F0894A' });
    if (!lc) return [];
    if (lc === 'help') return [out('whoami        who drew this'), out('ls            what is on this site'), out('cat resume    the short version'), out('open <name>   jump to a section, e.g. open hardware'), out('play          a game against Gambit'), out('hola          ¿hablas español?'), out('clear         wipe the screen'), out('exit          back to the drawing')];
    if (lc === 'whoami') return [out('Joshua Duarte. Senior Mechanical Engineer, Drive Unit team at Lucid Motors.'), out('Fixes processes, not just parts.')];
    if (lc === 'ls') return [out(COMMANDS.filter((c) => c.key).map((c) => c.key.split(' ')[0] + (c.key === 'resume' ? '.pdf' : '/')).join('  '))];
    if (lc === 'cat resume' || lc === 'cat resume.pdf') return [out('Rev H  Apr 2026  Senior Mechanical Engineer, Drive Unit · Lucid Motors'), out('Rev E  May 2023  M.Eng., Mechanical Engineering · UC Berkeley'), out('Rev D  May 2022  B.S., Mechanical Engineering · Texas A&M'), out('Full drawing: open resume')];
    if (lc === 'play' || lc.indexOf('open ') === 0) {
      const name = lc === 'play' ? 'gambit' : lc.slice(5).replace(/[/.].*$/, '').trim();
      const hit = COMMANDS.find((c) => c.key && c.key.split(' ').includes(name));
      if (!hit) return [out('Nothing called ' + name + '. Type ls to see what is here.')];
      setTimeout(() => this.run(hit), 500);
      return [hi('Opening ' + name + '…')];
    }
    if (lc === 'hola') return [hi('¡Hola! Se habla español.')];
    if (lc.indexOf('sudo') === 0) return [hi('Denied. This drawing is released. Changes need an ECO.')];
    if (lc.indexOf('rm ') === 0) return [hi('Refused. Break all sharp edges, not the site.')];
    if (lc === 'exit') return [hi('Back to the drawing.')];
    return [out('command not found: ' + cmd + '. Type help.')];
  }
  renderVals() {
    const st = this.state;
    const q = st.q.trim().toLowerCase();
    const hits = COMMANDS.filter((c) => !q || c.label.toLowerCase().indexOf(q) >= 0 || (c.key || '').split(' ').some((k) => k.indexOf(q) === 0) || (q.length > 2 && 'terminal'.indexOf(q) === 0 && c.g === 'Hidden'));
    const visible = q ? hits : hits.filter((c) => c.g !== 'Hidden');
    const active = Math.min(st.active, Math.max(visible.length - 1, 0));
    const rows = [];
    let lastG = '';
    visible.forEach((c, i) => {
      if (c.g !== lastG) { rows.push({ isHead: true, isCmd: false, title: c.g }); lastG = c.g; }
      rows.push(Object.assign({}, c, { isHead: false, isCmd: true, cls: 'pal-cmd' + (i === active ? ' on' : ''), on: i === active ? 'true' : 'false', run: () => this.run(c) }));
    });
    const moveTo = (n) => {
      this.setState({ active: n });
      setTimeout(() => { const el = document.querySelector('.pal-cmd.on'); if (el) el.scrollIntoView({ block: 'nearest' }); }, 0);
    };
    return {
      open: st.open,
      isPal: st.mode === 'pal', isTerm: st.mode === 'term',
      backdrop: (e) => { if (e.target.classList.contains('pal-ov')) this.close(); },
      q: st.q, rows, noHits: visible.length === 0, toast: st.toast,
      setQ: (e) => this.setState({ q: e.target.value, active: 0, toast: '' }),
      palKey: (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); moveTo(Math.min(active + 1, visible.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); moveTo(Math.max(active - 1, 0)); }
        else if (e.key === 'Enter' && visible[active]) { e.preventDefault(); this.run(visible[active]); }
      },
      lines: st.lines, cmd: st.cmd,
      setCmd: (e) => this.setState({ cmd: e.target.value }),
      termKey: (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const c = this.state.cmd;
        if (c.trim().toLowerCase() === 'clear') { this.setState({ lines: [], cmd: '' }); this.focus('tq'); return; }
        const echo = { text: 'jd@sheet-01 ~ $ ' + c, color: '#8F8A81' };
        this.setState({ lines: this.state.lines.concat([echo], this.reply(c)).slice(-40), cmd: '' });
        // The prompt row is rebuilt when lines are added, so put the cursor back in it.
        setTimeout(() => { const box = document.getElementById('pal-lines'); if (box) box.scrollTop = box.scrollHeight; }, 0);
        this.focus('tq');
        if (c.trim().toLowerCase() === 'exit') setTimeout(() => { this.setState({ mode: 'pal', q: '' }); this.focus('pq'); }, 700);
      },
    };
  }
}

mount('Palette', Component, {});
