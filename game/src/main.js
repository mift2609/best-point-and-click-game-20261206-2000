// Mina and the Clockwork Tide — an original point-and-click adventure in one canvas.
// The great lamp has gone out, the mail ship is coming through the reef, and Captain
// Biscuit the cat has stolen the only brass key. A complete little story in three
// painted rooms: the cliff, the keeper's workshop, and the lamp room. Classic verb
// bar (Walk / Look / Talk / Take / Use), an inventory strip, dialogue with a
// typewriter, a walking heroine in a yellow raincoat, and a puzzle chain with no
// dead ends and no timer pressure — the ship waits for you, as ships in stories do.
import { ensureAudio, toggleMute, isMuted, sfx, ambientTick } from './audio.js';

const W = 1280, H = 720, SCENE_H = 606;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // start | play | end — staged frames for screenshots

// ---------------------------------------------------------------- state
const VERBS = ['Walk', 'Look', 'Talk', 'Take', 'Use'];
const ITEMS = {
  watch:   { name: 'pocket watch', look: 'Ten to midnight. The mail ship is due through the reef at twelve sharp.' },
  lantern: { name: 'storm lantern', look: 'My little storm lantern. Trusty, if a bit dramatic about wind.' },
  fish:    { name: 'silver fish', look: 'A silver fish, still flipping. Somebody furry would love this.' },
  key:     { name: 'brass key', look: 'The brass key to the lighthouse door. Slightly chewed. Thanks, Captain.' },
  oil:     { name: 'oil can', look: 'Lamp oil, the good golden kind. Enough for one great lamp.' },
  matches: { name: 'matchbox', look: 'Dry matches, rattling like tiny maracas.' },
  crank:   { name: 'crank handle', look: 'The crank that turns the lens. Heavy as a secret.' },
};
let S;
function freshState() {
  return {
    scene: 0, verb: 'Walk', selected: null, hover: null, hoverItem: null, hoverVerb: null,
    inv: ['watch', 'lantern'],
    flags: {}, dialogue: [], dlgT: 0, objective: 'The great lamp is out. Get inside the lighthouse!',
    mina: { x: 430, y: 540, tx: 430, ty: 540, face: 1, walking: false, phase: 0, pending: null },
    mouse: { x: 640, y: 320 }, clicks: 0, hints: 0, started: performance.now(),
    title: true, ended: false, endT: 0, tabIdx: -1, shake: 0, sparkle: [],
  };
}
S = freshState();

function say(who, text) { S.dialogue.push({ who, text }); if (statusEl) statusEl.textContent = `${who}: ${text}`; }
function has(item) { return S.inv.includes(item); }
function give(item) { if (!has(item)) { S.inv.push(item); sfx.pickup(); burst(S.mina.x, S.mina.y - 130, '#ffd76a'); } }
function take(item) { S.inv = S.inv.filter(i => i !== item); if (S.selected === item) S.selected = null; }
function burst(x, y, color) {
  for (let i = 0; i < 22; i++) S.sparkle.push({ x, y, vx: (Math.random() - .5) * 220, vy: -Math.random() * 190 - 30, life: 1, color });
}

// ---------------------------------------------------------------- hotspots
// Each hotspot: a box in scene coordinates, where Mina stands to use it, the verb a
// plain click chooses, and what happens. `when` hides spent hotspots (a taken fish).
function hotspots() {
  const f = S.flags;
  if (S.scene === 0) return [
    { id: 'cat', name: 'Captain Biscuit the cat', x: 838, y: 372, w: 150, h: 118, sx: 800, sy: 545, verb: 'Talk' },
    { id: 'pool', name: 'tide pool', x: 120, y: 478, w: 250, h: 92, sx: 330, sy: 560, verb: f.fishTaken ? 'Look' : 'Take' },
    { id: 'door', name: 'lighthouse door', x: 560, y: 372, w: 104, h: 196, sx: 612, sy: 575, verb: 'Use' },
    { id: 'sign', name: 'weathered sign', x: 1010, y: 430, w: 130, h: 130, sx: 1000, sy: 570, verb: 'Look' },
    { id: 'ship', name: 'mail ship', x: 60, y: 268, w: 230, h: 96, sx: 300, sy: 545, verb: 'Look' },
    { id: 'lamp', name: 'dark lamp room', x: 540, y: 58, w: 150, h: 130, sx: 612, sy: 575, verb: 'Look' },
    ...(f.keyDropped && !has('key') && !f.doorOpen ? [{ id: 'key', name: 'brass key', x: 905, y: 528, w: 84, h: 44, sx: 880, sy: 572, verb: 'Take' }] : []),
  ];
  if (S.scene === 1) return [
    { id: 'oil', name: 'oil can', x: 288, y: 292, w: 138, h: 128, sx: 360, sy: 560, verb: has('oil') || f.oiled ? 'Look' : 'Take' },
    { id: 'matches', name: 'matchbox', x: 470, y: 392, w: 120, h: 66, sx: 520, sy: 565, verb: has('matches') || f.lit ? 'Look' : 'Take' },
    { id: 'crank', name: 'crank handle', x: 1010, y: 250, w: 130, h: 130, sx: 990, sy: 560, verb: has('crank') || f.turning ? 'Look' : 'Take' },
    { id: 'logbook', name: 'keeper’s logbook', x: 640, y: 386, w: 150, h: 76, sx: 700, sy: 565, verb: 'Look' },
    { id: 'stove', name: 'little stove', x: 830, y: 380, w: 130, h: 160, sx: 830, sy: 570, verb: 'Look' },
    { id: 'stairs', name: 'stairs to the lamp', x: 1120, y: 300, w: 140, h: 270, sx: 1130, sy: 575, verb: 'Walk' },
    { id: 'outdoor', name: 'door to the cliff', x: 20, y: 330, w: 96, h: 240, sx: 140, sy: 575, verb: 'Walk' },
    { id: 'cat2', name: 'Captain Biscuit', x: 330, y: 478, w: 140, h: 84, sx: 360, sy: 575, verb: 'Talk' },
  ];
  return [
    { id: 'greatlamp', name: 'great lamp', x: 520, y: 170, w: 240, h: 250, sx: 640, sy: 575, verb: 'Use' },
    { id: 'winch', name: 'lens winch', x: 930, y: 380, w: 190, h: 170, sx: 940, sy: 575, verb: 'Use' },
    { id: 'sea', name: 'the reef and the ship', x: 40, y: 300, w: 300, h: 170, sx: 330, sy: 575, verb: 'Look' },
    { id: 'lens', name: 'Fresnel lens', x: 430, y: 120, w: 420, h: 340, sx: 640, sy: 575, verb: 'Look' },
    { id: 'downstairs', name: 'stairs down', x: 60, y: 440, w: 130, h: 140, sx: 190, sy: 580, verb: 'Walk' },
    { id: 'cat3', name: 'Captain Biscuit', x: 1080, y: 490, w: 140, h: 80, sx: 1060, sy: 580, verb: 'Talk' },
  ];
}
function hotspotAt(x, y) {
  // Smallest box wins, so the lamp beats the lens around it.
  const hits = hotspots().filter(h => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
  hits.sort((a, b) => a.w * a.h - b.w * b.h);
  return hits[0] || null;
}

// ---------------------------------------------------------------- story logic
function objectiveFor() {
  const f = S.flags;
  if (f.turning) return 'The beam is turning. The ship is safe!';
  if (f.lit) return 'It burns! Now fit the crank and turn the lens.';
  if (f.oiled) return 'Oil in. Light the great lamp with a match.';
  if (S.scene === 2) return 'Fill the great lamp with oil.';
  if (f.doorOpen) return 'Gather what the lamp needs: oil, matches, and the crank.';
  if (has('key')) return 'Unlock the lighthouse door with the brass key.';
  if (f.keyDropped) return 'Captain Biscuit dropped the brass key. Take it!';
  if (has('fish')) return 'Trade the silver fish to Captain Biscuit for the key.';
  return 'The great lamp is out. Get inside the lighthouse!';
}
function refreshObjective() { S.objective = objectiveFor(); }

function act(h, verb) {
  const f = S.flags, item = S.selected;
  S.mina.face = h.sx >= S.mina.x ? 1 : -1;
  // Using a chosen inventory item on a hotspot is the heart of the genre.
  if (item) { useItemOn(item, h); return; }
  const v = verb === 'Walk' ? h.verb : verb;
  if (v === 'Look') return lookAt(h);
  if (v === 'Talk') return talkTo(h);
  if (v === 'Take') return takeFrom(h);
  if (v === 'Use' || v === 'Walk') return useHotspot(h);
  lookAt(h);
}
function lookAt(h) {
  const f = S.flags;
  const lines = {
    cat: 'Captain Biscuit. Retired pirate, current key thief. He’s sitting on the barrel like it owes him money.',
    pool: f.fishTaken ? 'The tide pool, calm again. A tiny crab salutes me.' : 'A tide pool full of moonlight — and one very silver fish.',
    door: f.doorOpen ? 'The lighthouse door, open at last.' : 'Locked tight. The brass key is… currently in cat custody.',
    sign: '“GULLROCK LIGHT — est. 1897. Mind the cat.” Sound advice.',
    ship: 'The mail ship, feeling her way toward the reef. She needs our light, Mina. She needs it now.',
    lamp: f.turning ? 'It turns! It shines! I could dance.' : 'Dark as a pocket. That lamp should be sweeping the whole bay.',
    oil: has('oil') ? 'The shelf where the oil can lived.' : 'Golden lamp oil, ready for the great lamp upstairs.',
    matches: has('matches') ? 'Crumbs and a pencil stub. The matches are with me.' : 'A matchbox, dry as a library.',
    crank: has('crank') ? 'An empty hook shaped exactly like a crank.' : 'The lens crank. Without it, the beam can’t turn.',
    logbook: '“Wind rising. Lamp trimmed. Cat has taken the key again. — Keeper Ana.” Grandma knew.',
    stove: 'The little stove ticks as it cools. It smells of cinnamon and coal.',
    stairs: 'Ninety-nine steps. I’ve counted. Twice. For science.',
    outdoor: 'Back out to the cliff and the cold sea air.',
    cat2: 'He followed me in, of course. Supervising.',
    greatlamp: f.lit ? 'It burns steady and gold, like a small captured sunrise.' : f.oiled ? 'Full of oil, waiting for a spark.' : 'Bone dry. No wonder it went out.',
    winch: f.turning ? 'Round and round she goes, smooth as a music box.' : 'The winch that turns the lens. It wants its crank handle.',
    lens: 'A Fresnel lens — a thousand glass prisms, each one a tiny lighthouse.',
    sea: 'White water on the reef, and the mail ship holding her breath.',
    downstairs: 'Down to the workshop.',
    cat3: 'He climbed ninety-nine steps to watch. Or to be warm. Both, probably.',
    key: 'The brass key, glinting in the grass.',
  };
  say('Mina', lines[h.id] || 'Hmm.');
}
function talkTo(h) {
  if (h.id.startsWith('cat')) {
    if (has('fish')) return useItemOn('fish', h);
    sfx.meow();
    const f = S.flags;
    if (f.catFed) { say('Biscuit', 'Mrrp. (Translation: the fish was acceptable. The key is yours.)'); sfx.purr(); }
    else if (!f.talkedCat) { f.talkedCat = true; say('Mina', 'Captain. Hand over the key. The ship—'); say('Biscuit', 'Mrow.'); say('Mina', '…A trade, then. One silver fish, still flipping. Deal?'); }
    else say('Biscuit', 'Mrow. (Translation: fish first, heroics second.)');
    return;
  }
  say('Mina', 'Hello? …Just me and the cat, then.');
}
function takeFrom(h) {
  const f = S.flags;
  if (h.id === 'pool' && !f.fishTaken) {
    f.fishTaken = true; sfx.splash(); give('fish');
    say('Mina', 'Got you! One silver fish, fresh from the moonlight.');
  } else if (h.id === 'key') { give('key'); say('Mina', 'The brass key! Slightly chewed, entirely mine.'); }
  else if (h.id === 'oil' && !has('oil') && !f.oiled) { give('oil'); say('Mina', 'Oil can, acquired. Upstairs we go, eventually.'); }
  else if (h.id === 'matches' && !has('matches') && !f.lit) { give('matches'); say('Mina', 'Matches. Dry ones. Grandma would be proud.'); }
  else if (h.id === 'crank' && !has('crank') && !f.turning) { give('crank'); say('Mina', 'Oof. The crank handle. Heavier than it looks, like most important things.'); }
  else if (h.id.startsWith('cat')) { sfx.meow(); say('Mina', 'I can’t take the cat. He outranks me.'); }
  else say('Mina', 'I can’t take that. It’s part of the scenery — and the charm.');
  refreshObjective();
}
function useHotspot(h) {
  const f = S.flags;
  if (h.id === 'door') {
    if (f.doorOpen) return goScene(1, 190);
    if (has('key')) return useItemOn('key', h);
    sfx.denied(); S.shake = 6;
    say('Mina', 'Locked. And the key is in the paws of a tiny furry pirate.');
  }
  else if (h.id === 'stairs') goScene(2, 250);
  else if (h.id === 'outdoor') goScene(0, 612);
  else if (h.id === 'downstairs') goScene(1, 1080);
  else if (h.id === 'greatlamp') {
    if (f.lit) say('Mina', 'Steady, bright, beautiful. Now the lens must turn.');
    else if (f.oiled && has('matches')) useItemOn('matches', h);
    else if (!f.oiled && has('oil')) useItemOn('oil', h);
    else { sfx.denied(); say('Mina', f.oiled ? 'It needs a match. The workshop table, maybe?' : 'It needs lamp oil first. The workshop shelf.'); }
  }
  else if (h.id === 'winch') {
    if (f.turning) say('Mina', 'Round and round, keeping the ships honest.');
    else if (has('crank')) useItemOn('crank', h);
    else { sfx.denied(); say('Mina', 'No crank, no turning. It hangs in the workshop.'); }
  }
  else if (h.id === 'pool') takeFrom(h);
  else if (h.id.startsWith('cat')) talkTo(h);
  else lookAt(h);
  refreshObjective();
}
function useItemOn(item, h) {
  const f = S.flags;
  const done = () => { S.selected = null; refreshObjective(); };
  if (item === 'fish' && h.id.startsWith('cat')) {
    take('fish'); f.catFed = true; f.keyDropped = true; sfx.purr(); burst(910, 470, '#9fe8ff');
    say('Mina', 'One silver fish, Captain. As agreed.');
    say('Biscuit', 'Mrrp-mrrp-mrrp…');
    say('Mina', 'And there’s the key, dropped in the grass. A pleasure doing business.');
    return done();
  }
  if (item === 'key' && h.id === 'door') {
    f.doorOpen = true; sfx.unlock(); burst(612, 470, '#ffd76a');
    say('Mina', 'Click. Turn. Open. Now — oil, matches, crank. Then we light the sky.');
    done(); return goScene(1, 190);
  }
  if (item === 'oil' && h.id === 'greatlamp') {
    if (f.oiled) { say('Mina', 'It’s full already. Any more and it’ll dream of being soup.'); return done(); }
    f.oiled = true; take('oil'); sfx.oil();
    say('Mina', 'Glug… glug… There. A full belly for the great lamp.');
    return done();
  }
  if (item === 'matches' && h.id === 'greatlamp') {
    if (!f.oiled) { sfx.denied(); say('Mina', 'Light a dry lamp? Grandma would rise from her armchair. Oil first.'); return done(); }
    f.lit = true; take('matches'); sfx.match(); burst(640, 300, '#ffb347');
    say('Mina', 'Strike… catch… YES. It burns! Now turn the lens, Mina, turn it!');
    return done();
  }
  if (item === 'crank' && h.id === 'winch') {
    if (!f.lit) { sfx.denied(); say('Mina', 'Turn a dark lens? The ship needs light, not choreography. Light it first.'); return done(); }
    f.turning = true; take('crank'); sfx.crank(); setTimeout(() => { sfx.bell(); sfx.fanfare(); }, 700);
    say('Mina', 'Crank on. Shoulders down. And… TURN!');
    say('Biscuit', 'Mrow! (Translation: we did it. Mostly me.)');
    S.ended = true; S.endT = performance.now();
    return done();
  }
  if (item === 'watch') say('Mina', ITEMS.watch.look);
  else if (item === 'lantern') say('Mina', 'I raise the storm lantern. Everything looks braver in its light.');
  else { sfx.denied(); say('Mina', `The ${ITEMS[item].name} and the ${h.name}? Even Biscuit thinks that’s a stretch.`); }
  done();
}
function goScene(n, x) {
  S.scene = n; S.mina.x = x; S.mina.tx = x; S.mina.y = 565; S.mina.ty = 565;
  S.mina.walking = false; S.mina.pending = null; S.tabIdx = -1;
  sfx.click(); refreshObjective();
  if (n === 1 && !S.flags.sawWorkshop) { S.flags.sawWorkshop = true; say('Mina', 'Home sweet workshop. Oil, matches, crank — a keeper’s shopping list.'); }
  if (n === 2 && !S.flags.sawLamp) { S.flags.sawLamp = true; say('Mina', 'The lamp room. Ninety-nine steps and worth every one.'); }
}
function hint() {
  S.hints++; const f = S.flags;
  const text = f.turning ? 'You did it. Bask a little.'
    : f.lit ? 'Fit the crank handle onto the winch, right of the lamp.'
    : f.oiled ? 'Use the matchbox on the great lamp.'
    : S.scene === 2 ? 'Use the oil can on the great lamp. No oil? It’s on the workshop shelf.'
    : f.doorOpen ? 'Take the oil can (shelf), matchbox (table) and crank (wall hook), then climb the stairs.'
    : has('key') ? 'Use the brass key on the lighthouse door.'
    : f.keyDropped ? 'Take the brass key from the grass by the barrel.'
    : has('fish') ? 'Give the silver fish to Captain Biscuit on the barrel.'
    : 'Take a silver fish from the tide pool, then trade it to the cat for the key.';
  say('Hint', text);
}

// ---------------------------------------------------------------- painting
// Everything is painted with canvas paths at draw time: gradients, layered
// silhouettes, grain and glow. No image files, so the game plays fully offline.
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function grad(x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
function ellipse(x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
function poly(points, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]); for (const p of points.slice(1)) ctx.lineTo(p[0], p[1]); ctx.closePath(); ctx.fill(); }
let seed = 7;
function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
function grain(n, alpha) {
  seed = 42;
  ctx.fillStyle = `rgba(255,244,214,${alpha})`;
  for (let i = 0; i < n; i++) ctx.fillRect(rnd() * W, rnd() * SCENE_H, 1.6, 1.6);
}
function stars(t) {
  seed = 99;
  for (let i = 0; i < 150; i++) {
    const x = rnd() * W, y = rnd() * 330, r = rnd() * 1.7 + .4;
    ctx.globalAlpha = .35 + .6 * Math.abs(Math.sin(t / 900 + i));
    ellipse(x, y, r, r, '#fff6d8');
  }
  ctx.globalAlpha = 1;
}
function moon(x, y) {
  const g = ctx.createRadialGradient(x, y, 10, x, y, 130);
  g.addColorStop(0, 'rgba(255,240,190,.55)'); g.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = g; ctx.fillRect(x - 130, y - 130, 260, 260);
  ellipse(x, y, 42, 42, '#f7e8b8'); ellipse(x - 14, y - 8, 8, 8, '#e8d49a');
  ellipse(x + 12, y + 14, 6, 6, '#e8d49a'); ellipse(x + 20, y - 16, 5, 5, '#e8d49a');
}
function sea(t, horizon = 330) {
  ctx.fillStyle = grad(0, horizon, 0, SCENE_H, [[0, '#1d3a5f'], [.5, '#16304f'], [1, '#0e2238']]);
  ctx.fillRect(0, horizon, W, SCENE_H - horizon);
  seed = 5;
  for (let i = 0; i < 90; i++) {
    const y = horizon + 8 + rnd() * 190, x = (rnd() * W + Math.sin(t / 1400 + i) * 14 + W) % W;
    ctx.strokeStyle = `rgba(190,225,255,${.1 + rnd() * .3})`; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 16, y - 3, x + 34, y); ctx.stroke();
  }
  // moonpath
  ctx.fillStyle = 'rgba(247,232,184,.13)';
  ctx.beginPath(); ctx.moveTo(1050, horizon); ctx.lineTo(1140, horizon); ctx.lineTo(1210, SCENE_H); ctx.lineTo(970, SCENE_H); ctx.closePath(); ctx.fill();
}
function ship(t, x = 150, y = 322, scale = 1) {
  const bob = Math.sin(t / 900) * 3;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(scale, scale);
  poly([[-95, 0], [95, 0], [70, 26], [-70, 26]], '#101a2c');
  ctx.fillStyle = '#16233a'; ctx.fillRect(-60, -26, 105, 26); ctx.fillRect(-38, -48, 60, 22);
  ctx.fillStyle = '#0d1524'; ctx.fillRect(28, -62, 14, 40);
  ctx.strokeStyle = '#0d1524'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-78, 0); ctx.lineTo(-78, -78); ctx.moveTo(62, 0); ctx.lineTo(62, -70); ctx.stroke();
  for (let i = 0; i < 7; i++) { const on = Math.sin(t / 300 + i * 2) > -.6; ellipse(-48 + i * 15, -13, 3.4, 3.4, on ? '#ffd76a' : '#8a6d2f'); }
  ellipse(-78, -82, 4, 4, '#ff8a7a'); ellipse(62, -74, 4, 4, '#9fe8ff');
  ctx.restore();
}
function lighthouse(t) {
  const f = S.flags;
  // tower with red bands, slightly tapered, painterly shading
  const tower = [[552, 570], [566, 205], [658, 205], [672, 570]];
  poly(tower, '#e8e0cc');
  ctx.save(); ctx.beginPath(); ctx.moveTo(552, 570); ctx.lineTo(566, 205); ctx.lineTo(658, 205); ctx.lineTo(672, 570); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#c94f42';
  for (const y of [250, 350, 450]) ctx.fillRect(540, y, 150, 52);
  ctx.fillStyle = grad(545, 0, 680, 0, [[0, 'rgba(20,20,50,.38)'], [.45, 'rgba(0,0,0,0)'], [1, 'rgba(255,220,160,.18)']]);
  ctx.fillRect(540, 200, 150, 375);
  ctx.restore();
  // gallery + lamp room
  ctx.fillStyle = '#26304a'; ctx.fillRect(548, 188, 128, 18);
  ctx.strokeStyle = '#26304a'; ctx.lineWidth = 3;
  for (let x = 552; x <= 672; x += 12) { ctx.beginPath(); ctx.moveTo(x, 188); ctx.lineTo(x, 166); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(548, 166); ctx.lineTo(676, 166); ctx.stroke();
  ctx.fillStyle = f.lit ? '#ffd76a' : '#33415e'; ctx.fillRect(570, 104, 84, 66);
  ctx.strokeStyle = '#1b2438'; ctx.lineWidth = 5; ctx.strokeRect(570, 104, 84, 66);
  ctx.beginPath(); ctx.moveTo(598, 104); ctx.lineTo(598, 170); ctx.moveTo(626, 104); ctx.lineTo(626, 170); ctx.stroke();
  if (f.lit) {
    const g = ctx.createRadialGradient(612, 137, 6, 612, 137, 150);
    g.addColorStop(0, 'rgba(255,220,130,.85)'); g.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = g; ctx.fillRect(462, -13, 300, 300);
    ellipse(612, 137, 17, 22, '#fff3c4');
  }
  poly([[558, 104], [612, 58], [666, 104]], '#26304a');
  ellipse(612, 54, 6, 6, '#c94f42');
  // windows + door
  for (const y of [300, 410]) { ctx.fillStyle = '#ffd76a'; rr(596, y, 30, 42, 14); ctx.fill(); ctx.strokeStyle = '#26304a'; ctx.lineWidth = 3; ctx.stroke(); }
  ctx.fillStyle = f.doorOpen ? '#3a2a1c' : '#6b4630'; rr(572, 452, 80, 118, 34); ctx.fill();
  ctx.strokeStyle = '#2c1e12'; ctx.lineWidth = 4; ctx.stroke();
  if (!f.doorOpen) { ellipse(636, 514, 6, 6, '#d9a441'); ctx.fillStyle = '#d9a441'; ctx.fillRect(633, 514, 6, 12); }
  else { ctx.fillStyle = 'rgba(255,196,96,.85)'; rr(584, 464, 56, 106, 26); ctx.fill(); }
  // rotating beam once lit and turning
  if (f.turning) {
    const a = t / 2600;
    for (const dir of [0, Math.PI]) {
      const ang = a + dir;
      const ex = 612 + Math.cos(ang) * 900, ey = 137 + Math.sin(ang) * 300;
      const g = ctx.createLinearGradient(612, 137, ex, ey);
      g.addColorStop(0, 'rgba(255,226,140,.5)'); g.addColorStop(1, 'rgba(255,226,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(612, 137);
      ctx.lineTo(ex, ey - 90); ctx.lineTo(ex, ey + 90); ctx.closePath(); ctx.fill();
    }
  }
}
function drawCat(x, y, s, t, sleeping = false) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const tail = Math.sin(t / 420) * .35;
  ctx.strokeStyle = '#2e2a33'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(38, 6); ctx.quadraticCurveTo(78, -6, 84 + tail * 26, -46); ctx.stroke();
  ellipse(0, 0, 46, 30, '#3a3542');           // body
  ellipse(-6, 8, 34, 20, '#463f52');          // belly shade
  ellipse(-38, -26, 27, 24, '#3a3542');       // head
  poly([[-60, -40], [-56, -66], [-40, -48]], '#3a3542');
  poly([[-24, -48], [-12, -68], [-8, -42]], '#3a3542');
  poly([[-56, -46], [-54, -60], [-45, -48]], '#e8a0a8');
  poly([[-20, -50], [-13, -62], [-11, -46]], '#e8a0a8');
  // ginger patch + captain's scarf
  ellipse(18, -16, 16, 11, '#c97b3f');
  ctx.fillStyle = '#c94f42'; rr(-58, -8, 40, 13, 6); ctx.fill();
  poly([[-24, 2], [-8, 2], [-16, 30]], '#c94f42');
  if (sleeping) {
    ctx.strokeStyle = '#17141d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-48, -26, 6, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(-28, -26, 6, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(220,235,255,.8)'; ctx.font = 'bold 20px Georgia';
    ctx.fillText('z', -70, -58 - Math.sin(t / 600) * 4);
    ctx.font = 'bold 14px Georgia'; ctx.fillText('z', -84, -76 - Math.sin(t / 600 + 1) * 4);
  } else {
    ellipse(-48, -28, 5, 7, '#ffd76a'); ellipse(-28, -28, 5, 7, '#ffd76a');
    ellipse(-48, -28, 2, 5, '#17141d'); ellipse(-28, -28, 2, 5, '#17141d');
  }
  ellipse(-38, -16, 4, 3, '#e8a0a8');
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.6;
  for (const dy of [-4, 0, 4]) {
    ctx.beginPath(); ctx.moveTo(-52, -16 + dy); ctx.lineTo(-78, -18 + dy * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-24, -16 + dy); ctx.lineTo(2, -18 + dy * 2); ctx.stroke();
  }
  ellipse(-30, 26, 15, 8, '#2e2a33'); ellipse(22, 26, 15, 8, '#2e2a33');
  ctx.restore();
}
function drawMina(t) {
  const m = S.mina;
  const scale = .72 + (m.y - 430) / 420; // nearer = bigger, classic adventure depth
  const bob = m.walking ? Math.abs(Math.sin(m.phase)) * 7 : Math.sin(t / 700) * 1.6;
  ctx.save(); ctx.translate(m.x, m.y); ctx.scale(scale * m.face, scale);
  ellipse(0, 4, 34, 9, 'rgba(5,8,18,.45)');
  const legSwing = m.walking ? Math.sin(m.phase) * 20 : 0;
  ctx.strokeStyle = '#31456b'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -62 + bob * .2); ctx.lineTo(-6 + legSwing, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -62 + bob * .2); ctx.lineTo(10 - legSwing, -6); ctx.stroke();
  ctx.fillStyle = '#c94f42'; // boots
  rr(-18 + legSwing, -14, 26, 13, 6); ctx.fill(); rr(-2 - legSwing, -14, 26, 13, 6); ctx.fill();
  // yellow raincoat, flared
  poly([[-26, -58 - bob], [-19, -128 - bob], [21, -128 - bob], [30, -58 - bob]], '#f2b93c');
  poly([[2, -128 - bob], [21, -128 - bob], [30, -58 - bob], [6, -58 - bob]], '#e0a52e');
  ctx.fillStyle = '#c94f42'; ctx.fillRect(-21, -86 - bob, 46, 9); // belt
  ellipse(2, -81 - bob, 6, 6, '#d9a441');
  // arm swinging, other holding the storm lantern
  const armSwing = m.walking ? Math.sin(m.phase) * 16 : Math.sin(t / 700) * 3;
  ctx.strokeStyle = '#e0a52e'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(16, -118 - bob); ctx.lineTo(30 + armSwing * .5, -72 - bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-16, -118 - bob); ctx.lineTo(-34, -80 - bob); ctx.stroke();
  ellipse(31 + armSwing * .5, -70 - bob, 7, 7, '#f2c49b');
  // lantern glow in her left hand
  const lg = ctx.createRadialGradient(-38, -58 - bob, 4, -38, -58 - bob, 86);
  lg.addColorStop(0, 'rgba(255,205,110,.5)'); lg.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = lg; ctx.fillRect(-124, -144 - bob, 172, 172);
  ctx.fillStyle = '#26304a'; rr(-48, -76 - bob, 20, 30, 5); ctx.fill();
  ellipse(-38, -61 - bob, 6, 9, '#ffd76a');
  // head, hair, sou'wester hat
  ellipse(0, -146 - bob, 21, 23, '#f2c49b');
  ctx.fillStyle = '#5a3a26';
  ctx.beginPath(); ctx.arc(-4, -150 - bob, 22, Math.PI * .55, Math.PI * 1.45); ctx.fill();
  rr(-24, -150 - bob, 13, 44, 6); ctx.fill(); // braid side
  ellipse(9, -148 - bob, 3, 4.4, '#26304a');
  ctx.strokeStyle = '#b06a4a'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(8, -136 - bob, 6, .1 * Math.PI, .8 * Math.PI); ctx.stroke();
  ellipse(15, -139 - bob, 5, 3.4, 'rgba(240,140,120,.65)');
  ctx.fillStyle = '#f2b93c';
  ctx.beginPath(); ctx.ellipse(0, -166 - bob, 34, 9, -.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -166 - bob, 21, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#c94f42'; ctx.fillRect(-21, -170 - bob, 42, 7);
  ctx.restore();
}

function sceneCliff(t) {
  const f = S.flags;
  ctx.fillStyle = grad(0, 0, 0, 360, [[0, '#141c3d'], [.55, '#2b3560'], [.85, '#7a5a78'], [1, '#c98a6b']]);
  ctx.fillRect(0, 0, W, SCENE_H);
  stars(t); moon(1095, 92);
  // clouds drifting
  ctx.fillStyle = 'rgba(38,44,78,.75)';
  for (let i = 0; i < 5; i++) {
    const x = ((i * 330 + t / 90) % 1500) - 120, y = 52 + i * 34;
    ellipse(x, y, 95, 20, 'rgba(38,44,78,.75)'); ellipse(x + 55, y + 8, 70, 16, 'rgba(38,44,78,.75)');
  }
  sea(t, 338);
  ship(t, f.turning ? 235 : 165, 330, 1);
  // reef rocks + foam
  poly([[30, 420], [150, 386], [250, 420], [210, 452], [70, 452]], '#232c44');
  poly([[980, 448], [1100, 414], [1210, 448], [1150, 478], [1030, 478]], '#232c44');
  ctx.strokeStyle = 'rgba(220,240,255,.5)'; ctx.lineWidth = 3;
  for (const [x, y] of [[140, 448], [1090, 472]]) {
    ctx.beginPath(); ctx.ellipse(x, y, 95 + Math.sin(t / 700) * 8, 13, 0, 0, 7); ctx.stroke();
  }
  // the cliff the lighthouse stands on
  poly([[190, SCENE_H], [300, 470], [470, 438], [820, 438], [1030, 486], [1140, SCENE_H]], '#2e4638');
  poly([[300, 470], [470, 438], [820, 438], [1030, 486], [980, 520], [420, 512], [300, 520]], '#3c5c46');
  poly([[470, 512], [820, 500], [900, SCENE_H], [420, SCENE_H]], '#35543f');
  seed = 31; // grass tufts
  ctx.strokeStyle = '#5d8a5f'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 130; i++) {
    const x = 250 + rnd() * 830, y = 462 + rnd() * 132;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 3, y - 12, x + 8 + Math.sin(t / 500 + i) * 2, y - 16); ctx.stroke();
  }
  // path of pale stones to the door
  seed = 77;
  for (let i = 0; i < 9; i++) ellipse(430 + i * 22 + rnd() * 8, 578 - i * 3, 17, 6, 'rgba(216,204,178,.8)');
  lighthouse(t);
  // tide pool with the silver fish
  ellipse(245, 528, 128, 40, '#173a56'); ellipse(245, 522, 112, 33, '#21506f');
  ctx.strokeStyle = 'rgba(190,225,255,.65)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(245, 522, 70 + Math.sin(t / 600) * 7, 19, 0, 0, 7); ctx.stroke();
  if (!f.fishTaken) {
    const fx = 245 + Math.sin(t / 800) * 34, fy = 520 + Math.cos(t / 650) * 7;
    ctx.save(); ctx.translate(fx, fy); ctx.scale(Math.cos(t / 800) >= 0 ? 1 : -1, 1);
    ellipse(0, 0, 26, 10, '#cfe6f2'); poly([[22, 0], [40, -11], [40, 11]], '#9fc6da');
    ellipse(-14, -2, 3.4, 3.4, '#173a56'); ctx.restore();
    if (Math.sin(t / 500) > .82) burst(fx, fy - 12, '#bfe9ff');
  }
  ellipse(150, 500, 34, 16, '#3c4a63'); ellipse(352, 540, 42, 18, '#3c4a63');
  // barrel with Captain Biscuit
  ctx.fillStyle = '#7a5233'; rr(862, 462, 104, 104, 16); ctx.fill();
  ctx.fillStyle = '#8d623d'; rr(862, 462, 104, 20, 10); ctx.fill();
  ctx.strokeStyle = '#4c3220'; ctx.lineWidth = 5;
  for (const y of [492, 528]) { ctx.beginPath(); ctx.moveTo(862, y); ctx.lineTo(966, y); ctx.stroke(); }
  ctx.lineWidth = 3;
  for (const x of [890, 914, 938]) { ctx.beginPath(); ctx.moveTo(x, 466); ctx.lineTo(x, 562); ctx.stroke(); }
  drawCat(914, 440, 1.05, t, f.catFed);
  if (f.keyDropped && !has('key') && !f.doorOpen) drawItemIcon('key', 947, 550, 1.15, t);
  // sign
  ctx.fillStyle = '#5a3f28'; ctx.fillRect(1066, 500, 12, 74);
  ctx.save(); ctx.translate(1072, 472); ctx.rotate(-.045);
  ctx.fillStyle = '#7a5a38'; rr(-78, -30, 156, 58, 8); ctx.fill();
  ctx.strokeStyle = '#4c3220'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#f4e6c4'; ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('GULLROCK LIGHT', 0, -4);
  ctx.font = 'italic 15px Georgia'; ctx.fillText('mind the cat', 0, 18);
  ctx.restore(); ctx.textAlign = 'left';
  // gulls
  ctx.strokeStyle = 'rgba(240,246,255,.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const x = ((t / 46 + i * 420) % 1450) - 80, y = 130 + i * 46 + Math.sin(t / 600 + i) * 9;
    const flap = Math.sin(t / 180 + i * 2) * 8;
    ctx.beginPath(); ctx.moveTo(x - 16, y + flap); ctx.quadraticCurveTo(x, y - 7, x + 2, y);
    ctx.quadraticCurveTo(x + 8, y - 7, x + 20, y + flap); ctx.stroke();
  }
  grain(500, .05);
}
function sceneWorkshop(t) {
  const f = S.flags;
  ctx.fillStyle = grad(0, 0, 0, SCENE_H, [[0, '#4a3423'], [1, '#33241a']]);
  ctx.fillRect(0, 0, W, SCENE_H);
  // plank wall
  ctx.strokeStyle = 'rgba(20,12,6,.5)'; ctx.lineWidth = 3;
  for (let x = 0; x <= W; x += 92) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 470); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,190,110,.07)'; ctx.fillRect(0, 0, W, 470);
  // floorboards + rug
  ctx.fillStyle = '#5d4128'; ctx.fillRect(0, 470, W, SCENE_H - 470);
  ctx.strokeStyle = 'rgba(30,18,8,.55)';
  for (let y = 492; y < SCENE_H; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ellipse(620, 562, 330, 40, '#7a3b3b'); ellipse(620, 562, 290, 32, '#8d4a42'); ellipse(620, 562, 240, 24, '#a35a4a');
  // round window with the sea and ship
  ctx.save(); ctx.beginPath(); ctx.arc(640, 168, 104, 0, 7); ctx.clip();
  ctx.fillStyle = grad(0, 60, 0, 280, [[0, '#2b3560'], [1, '#c98a6b']]); ctx.fillRect(530, 60, 220, 220);
  stars(t); sea(t, 196); ship(t, 612, 196, .55);
  ctx.restore();
  ctx.strokeStyle = '#2c1e12'; ctx.lineWidth = 14;
  ctx.beginPath(); ctx.arc(640, 168, 104, 0, 7); ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(640, 64); ctx.lineTo(640, 272); ctx.moveTo(536, 168); ctx.lineTo(744, 168); ctx.stroke();
  // shelf with jars, books and the oil can
  ctx.fillStyle = '#3c2a1a'; ctx.fillRect(110, 420, 300, 16);
  const jarCols = ['#7fa8a0', '#c98a6b', '#8d9fc4', '#b5c48d'];
  jarCols.forEach((c, i) => { ctx.fillStyle = c; rr(122 + i * 46, 372 - (i % 2) * 16, 34, 48 + (i % 2) * 16, 8); ctx.fill(); ctx.fillStyle = '#2c1e12'; ctx.fillRect(128 + i * 46, 364 - (i % 2) * 16, 22, 9); });
  if (!has('oil') && !f.oiled) drawItemIcon('oil', 356, 382, 1.5, t);
  else { ctx.fillStyle = 'rgba(244,230,196,.75)'; ctx.font = 'italic 15px Georgia'; ctx.fillText('oil →', 330, 404); }
  // books on a high shelf
  ctx.fillStyle = '#3c2a1a'; ctx.fillRect(820, 150, 250, 13);
  ['#a34a42', '#4a6b8a', '#5d8a5f', '#c9a441', '#7a5a8a', '#a35a4a'].forEach((c, i) => {
    ctx.fillStyle = c; const hgt = 52 + (i % 3) * 9;
    ctx.save(); ctx.translate(838 + i * 34, 150); if (i === 5) ctx.rotate(.16);
    ctx.fillRect(0, -hgt, 27, hgt); ctx.restore();
  });
  // table with matchbox + logbook + teapot
  ctx.fillStyle = '#6b4a2e'; rr(440, 452, 360, 20, 6); ctx.fill();
  ctx.fillRect(466, 472, 18, 92); ctx.fillRect(756, 472, 18, 92);
  if (!has('matches') && !f.lit) drawItemIcon('matches', 530, 432, 1.35, t);
  ctx.fillStyle = '#7a3b3b'; rr(652, 416, 108, 38, 5); ctx.fill();
  ctx.fillStyle = '#f4e6c4'; rr(660, 422, 92, 26, 3); ctx.fill();
  ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(668, 430 + i * 7); ctx.lineTo(742, 430 + i * 7); ctx.stroke(); }
  ellipse(612, 434, 24, 18, '#4a6b8a'); poly([[632, 428], [652, 420], [634, 440]], '#4a6b8a');
  ctx.strokeStyle = '#4a6b8a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(592, 432, 13, Math.PI * .6, Math.PI * 1.5); ctx.stroke();
  if (Math.sin(t / 700) > .4) { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(648, 416); ctx.quadraticCurveTo(640 + Math.sin(t / 300) * 6, 392, 650, 372); ctx.stroke(); }
  // stove with fire glow
  ctx.fillStyle = '#26304a'; rr(848, 400, 104, 128, 14); ctx.fill();
  ctx.fillRect(888, 300, 26, 104);
  const fire = .75 + Math.sin(t / 130) * .25;
  ctx.fillStyle = `rgba(255,${140 + fire * 60},60,.95)`; rr(872, 440, 56, 52, 10); ctx.fill();
  ellipse(900, 472, 17 * fire, 20 * fire, '#ffd76a');
  ctx.strokeStyle = '#141c2e'; ctx.lineWidth = 4; rr(872, 440, 56, 52, 10); ctx.stroke();
  const sg = ctx.createRadialGradient(900, 466, 10, 900, 466, 190);
  sg.addColorStop(0, 'rgba(255,170,80,.34)'); sg.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = sg; ctx.fillRect(710, 276, 380, 330);
  // crank on its wall hook
  if (!has('crank') && !f.turning) drawItemIcon('crank', 1072, 312, 1.7, t);
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(1072, 262, 10, 0, 7); ctx.stroke();
  // stairs up, door out
  for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#5d4128' : '#6b4a2e'; ctx.fillRect(1136 + i * 4, 540 - i * 42, 140 - i * 4, 20); }
  ctx.strokeStyle = '#3c2a1a'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(1132, 520); ctx.lineTo(1266, 300); ctx.stroke();
  ctx.fillStyle = '#4a3423'; rr(24, 330, 92, 240, 40); ctx.fill();
  ctx.strokeStyle = '#2c1e12'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = 'rgba(150,190,235,.8)'; rr(38, 352, 64, 90, 28); ctx.fill();
  ellipse(98, 462, 6, 6, '#d9a441');
  // hanging lantern
  ctx.strokeStyle = '#2c1e12'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(300, 0); ctx.lineTo(300, 84); ctx.stroke();
  const hg = ctx.createRadialGradient(300, 116, 6, 300, 116, 170);
  hg.addColorStop(0, 'rgba(255,205,110,.5)'); hg.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = hg; ctx.fillRect(130, -54, 340, 340);
  ctx.fillStyle = '#26304a'; rr(282, 84, 36, 58, 8); ctx.fill();
  ellipse(300, 114, 11, 17, '#ffd76a');
  drawCat(400, 528, .95, t, true);
  grain(420, .04);
}
function sceneLamp(t) {
  const f = S.flags;
  ctx.fillStyle = grad(0, 0, 0, SCENE_H, [[0, '#101736'], [.6, '#23305a'], [1, '#31456b']]);
  ctx.fillRect(0, 0, W, SCENE_H);
  stars(t); moon(150, 84);
  sea(t, 430);
  ship(t, f.turning ? 300 : 215, 428, .9);
  // glass panes of the lamp room
  ctx.strokeStyle = 'rgba(160,195,235,.4)'; ctx.lineWidth = 7;
  for (let x = 40; x <= W; x += 155) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - 30, 470); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, 118); ctx.lineTo(W, 118); ctx.stroke();
  // floor + railing
  ctx.fillStyle = '#26304a'; ctx.fillRect(0, 470, W, SCENE_H - 470);
  ctx.strokeStyle = 'rgba(10,14,28,.6)'; ctx.lineWidth = 3;
  for (let x = 0; x < W; x += 84) { ctx.beginPath(); ctx.moveTo(x, 470); ctx.lineTo(x - 26, SCENE_H); ctx.stroke(); }
  ctx.fillStyle = '#1b2438'; ctx.fillRect(0, 462, W, 12);
  // the great Fresnel lens: stacked prism rings around the lamp
  const cx = 640, cy = 300;
  if (f.lit) {
    const g = ctx.createRadialGradient(cx, cy, 20, cx, cy, 430);
    g.addColorStop(0, 'rgba(255,222,140,.75)'); g.addColorStop(.45, 'rgba(255,190,90,.28)'); g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 430, cy - 430, 860, 860);
  }
  for (let i = 0; i < 7; i++) {
    const y = 168 + i * 38, wdt = 150 + Math.sin(i / 6 * Math.PI) * 78;
    ctx.fillStyle = f.lit ? `rgba(255,${205 - i * 6},110,.82)` : 'rgba(150,185,220,.5)';
    rr(cx - wdt, y, wdt * 2, 32, 15); ctx.fill();
    ctx.strokeStyle = f.lit ? 'rgba(160,100,30,.65)' : 'rgba(70,100,140,.8)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
    for (let x = cx - wdt + 26; x < cx + wdt - 10; x += 34) { ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x - 7, y + 28); ctx.stroke(); }
  }
  // brass lamp heart
  ctx.fillStyle = '#8a6428'; rr(cx - 44, cy + 62, 88, 58, 12); ctx.fill();
  ctx.fillStyle = '#a87c34'; rr(cx - 30, cy - 66, 60, 128, 24); ctx.fill();
  if (f.lit) {
    const fl = 1 + Math.sin(t / 110) * .09;
    ellipse(cx, cy, 25 * fl, 42 * fl, '#fff3c4');
    ellipse(cx, cy + 8, 13 * fl, 24 * fl, '#ffb347');
  } else {
    ellipse(cx, cy + 26, 7, 12, '#3a3a44');
    if (f.oiled) { ctx.fillStyle = 'rgba(255,215,106,.9)'; ctx.font = 'italic 17px Georgia'; ctx.textAlign = 'center'; ctx.fillText('full of oil — strike a match!', cx, cy + 148); ctx.textAlign = 'left'; }
  }
  ctx.fillStyle = '#26304a'; ctx.fillRect(cx - 120, 446, 240, 26);
  // winch with gear; crank spins once turning
  const wx = 1024, wy = 452;
  ctx.fillStyle = '#33415e'; rr(wx - 66, wy - 20, 132, 96, 14); ctx.fill();
  ctx.save(); ctx.translate(wx, wy - 44); ctx.rotate(f.turning ? t / 700 : .4);
  ctx.fillStyle = '#d9a441';
  for (let i = 0; i < 9; i++) { ctx.save(); ctx.rotate(i / 9 * Math.PI * 2); ctx.fillRect(-8, -58, 16, 24); ctx.restore(); }
  ctx.beginPath(); ctx.arc(0, 0, 42, 0, 7); ctx.fill();
  ctx.fillStyle = '#8a6428'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill();
  ctx.restore();
  if (f.turning) drawItemIcon('crank', wx + Math.cos(t / 700) * 0, wy - 44, 1.15, t, t / 700);
  else { ctx.strokeStyle = 'rgba(217,164,65,.8)'; ctx.lineWidth = 4; ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.arc(wx, wy - 44, 62, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
  // stairs down hatch
  ctx.fillStyle = '#1b2438'; rr(66, 452, 118, 118, 12); ctx.fill();
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 4; ctx.stroke();
  for (let i = 0; i < 3; i++) { ctx.fillStyle = '#33415e'; ctx.fillRect(80, 486 + i * 26, 90, 12); }
  drawCat(1150, 540, .9, t, !f.turning);
  // sweeping beam over the sea
  if (f.turning) {
    const a = Math.sin(t / 2600) * .5;
    const ex = cx + Math.cos(Math.PI + a) * 950, ey = cy + Math.sin(Math.PI + a) * 260 + 130;
    const g = ctx.createLinearGradient(cx, cy, ex, ey);
    g.addColorStop(0, 'rgba(255,230,150,.55)'); g.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey - 110); ctx.lineTo(ex, ey + 110); ctx.closePath(); ctx.fill();
    const ex2 = cx + Math.cos(a) * 950, ey2 = cy + Math.sin(a) * 260 + 130;
    const g2 = ctx.createLinearGradient(cx, cy, ex2, ey2);
    g2.addColorStop(0, 'rgba(255,230,150,.4)'); g2.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex2, ey2 - 110); ctx.lineTo(ex2, ey2 + 110); ctx.closePath(); ctx.fill();
  }
  grain(420, .045);
}
function drawItemIcon(item, x, y, s, t, rot = 0) {
  ctx.save(); ctx.translate(x, y + Math.sin(t / 600 + x) * 2.5); ctx.scale(s, s); ctx.rotate(rot);
  if (item === 'fish') {
    ellipse(0, 0, 26, 11, '#cfe6f2'); poly([[22, 0], [40, -12], [40, 12]], '#9fc6da');
    ellipse(-14, -2, 3.6, 3.6, '#173a56'); ctx.strokeStyle = '#7fa8c4'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(-4, 0, 9, -.9, .9); ctx.stroke();
  } else if (item === 'key') {
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-16, 0, 13, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(30, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(20, 13); ctx.moveTo(30, 0); ctx.lineTo(30, 16); ctx.stroke();
  } else if (item === 'oil') {
    ctx.fillStyle = '#b5533c'; rr(-20, -24, 40, 50, 8); ctx.fill();
    ctx.fillStyle = '#8d3f2c'; rr(-20, -24, 40, 13, 6); ctx.fill();
    poly([[14, -24], [34, -44], [40, -38], [20, -14]], '#d9a441');
    ctx.strokeStyle = '#6e2f20'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(-22, 0, 13, Math.PI * .5, Math.PI * 1.5); ctx.stroke();
    ellipse(0, 6, 9, 13, '#ffd76a');
  } else if (item === 'matches') {
    ctx.fillStyle = '#c94f42'; rr(-30, -17, 60, 34, 5); ctx.fill();
    ctx.fillStyle = '#f4e6c4'; rr(-22, -10, 44, 20, 3); ctx.fill();
    ctx.strokeStyle = '#8a6428'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-13, 6); ctx.lineTo(11, -6); ctx.stroke();
    ellipse(14, -8, 5, 5, '#7a3b3b');
  } else if (item === 'crank') {
    ctx.strokeStyle = '#8a6428'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, 18); ctx.lineTo(2, -8); ctx.lineTo(26, -8); ctx.stroke();
    ctx.fillStyle = '#6b4a2e'; rr(18, -20, 15, 26, 7); ctx.fill();
    ellipse(-24, 18, 9, 9, '#d9a441');
  } else if (item === 'watch') {
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 4, 21, 0, 7); ctx.stroke();
    ellipse(0, 4, 18, 18, '#f7ecd2');
    ctx.beginPath(); ctx.arc(0, -24, 7, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#26304a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -9); ctx.moveTo(0, 4); ctx.lineTo(10, 9); ctx.stroke();
  } else if (item === 'lantern') {
    const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 44);
    g.addColorStop(0, 'rgba(255,205,110,.65)'); g.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = g; ctx.fillRect(-44, -44, 88, 88);
    ctx.fillStyle = '#26304a'; rr(-15, -24, 30, 48, 7); ctx.fill();
    ellipse(0, 0, 9, 15, '#ffd76a');
    ctx.strokeStyle = '#26304a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -30, 9, Math.PI, 0); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- interface
function sentence() {
  if (S.hoverItem) return `${S.selected === S.hoverItem ? 'Look at' : 'Use'} ${ITEMS[S.hoverItem].name}`;
  if (S.hover) {
    if (S.selected) return `Use ${ITEMS[S.selected].name} with ${S.hover.name}`;
    const v = S.verb === 'Walk' ? S.hover.verb : S.verb;
    return `${v === 'Walk' ? 'Walk to' : v} ${S.hover.name}`;
  }
  if (S.selected) return `Use ${ITEMS[S.selected].name} with…`;
  return S.objective;
}
function drawUI(t) {
  // objective ribbon
  ctx.fillStyle = 'rgba(13,18,38,.78)'; rr(18, 16, 700, 42, 21); ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 21px Georgia'; ctx.fillText('✦', 38, 45);
  ctx.fillStyle = '#f4e6c4'; ctx.font = '19px Georgia';
  ctx.fillText(S.objective, 68, 45);
  // hint + sound buttons
  for (const [x, label] of [[1128, '? Hint'], [1210, isMuted() ? '♪ off' : '♪ on']]) {
    ctx.fillStyle = 'rgba(13,18,38,.78)'; rr(x, 16, 72, 42, 21); ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,106,.5)'; ctx.stroke();
    ctx.fillStyle = '#f4e6c4'; ctx.font = '17px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(label, x + 36, 44); ctx.textAlign = 'left';
  }
  // hotspot highlight + label (three labels stay up in screenshot frames)
  const labelled = SHOT ? hotspots().slice(0, 3) : (S.hover ? [S.hover] : []);
  for (const h of labelled) {
    const pulse = .55 + Math.sin(t / 260) * .3;
    ctx.strokeStyle = `rgba(255,215,106,${pulse})`; ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
    rr(h.x, h.y, h.w, h.h, 16); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(13,18,38,.88)';
    ctx.font = 'bold 17px Georgia';
    const label = `${h.verb === 'Walk' ? 'Walk to' : h.verb} ${h.name}`;
    const tw = ctx.measureText(label).width + 26;
    const lx = Math.min(Math.max(h.x + h.w / 2 - tw / 2, 8), W - tw - 8);
    const ly = Math.max(h.y - 44, 66);
    rr(lx, ly, tw, 34, 17); ctx.fill();
    ctx.strokeStyle = 'rgba(255,215,106,.65)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe9b0'; ctx.textAlign = 'center'; ctx.fillText(label, lx + tw / 2, ly + 23);
    ctx.textAlign = 'left';
  }
  // dialogue: a speech card with the speaker's name and a typewriter line
  const line = S.dialogue[0];
  if (line) {
    const shown = line.text.slice(0, Math.floor(S.dlgT / 16));
    ctx.font = '22px Georgia';
    const words = shown.split(' '); const rows = [''];
    for (const w of words) {
      if (ctx.measureText(rows[rows.length - 1] + ' ' + w).width > 780) rows.push(w);
      else rows[rows.length - 1] += (rows[rows.length - 1] ? ' ' : '') + w;
    }
    const bh = 52 + rows.length * 30;
    const bx = 190, by = SCENE_H - bh - 14;
    ctx.fillStyle = 'rgba(16,20,42,.92)'; rr(bx, by, 900, bh, 20); ctx.fill();
    ctx.strokeStyle = line.who === 'Biscuit' ? '#e8a0a8' : line.who === 'Hint' ? '#9fe8ff' : '#ffd76a';
    ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle; ctx.font = 'bold 18px Georgia';
    ctx.fillText(line.who.toUpperCase(), bx + 26, by + 32);
    ctx.fillStyle = '#fdf6e0'; ctx.font = '22px Georgia';
    rows.forEach((r, i) => ctx.fillText(r, bx + 26, by + 66 + i * 30));
    if (shown.length >= line.text.length) {
      ctx.fillStyle = '#ffd76a'; ctx.font = '17px Georgia'; ctx.textAlign = 'right';
      ctx.fillText('click ▸', bx + 874, by + bh - 14); ctx.textAlign = 'left';
    }
  }
  // bottom bar: sentence line, verb buttons, inventory strip
  ctx.fillStyle = grad(0, SCENE_H, 0, H, [[0, '#1b2438'], [1, '#111830']]);
  ctx.fillRect(0, SCENE_H, W, H - SCENE_H);
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(0, SCENE_H, W, 3);
  ctx.fillStyle = '#ffe9b0'; ctx.font = 'italic 21px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(sentence(), W / 2, SCENE_H + 32); ctx.textAlign = 'left';
  VERBS.forEach((v, i) => {
    const x = 26 + i * 108, y = SCENE_H + 46;
    const active = S.verb === v;
    ctx.fillStyle = active ? '#c94f42' : (S.hoverVerb === v ? '#33415e' : '#26304a');
    rr(x, y, 98, 52, 13); ctx.fill();
    ctx.strokeStyle = active ? '#ffd76a' : 'rgba(255,215,106,.35)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#fdf6e0'; ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center';
    ctx.fillText(v, x + 49, y + 34); ctx.textAlign = 'left';
  });
  S.inv.forEach((item, i) => {
    const x = 592 + i * 92, y = SCENE_H + 46;
    const sel = S.selected === item;
    ctx.fillStyle = sel ? '#5a4630' : '#26304a'; rr(x, y, 82, 52, 13); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd76a' : 'rgba(255,215,106,.35)'; ctx.lineWidth = sel ? 3.4 : 2.2; ctx.stroke();
    drawItemIcon(item, x + 41, y + 27, .82, t);
  });
  // sparkles
  for (const p of S.sparkle) {
    ctx.globalAlpha = Math.max(p.life, 0);
    ellipse(p.x, p.y, 3.4, 3.4, p.color);
  }
  ctx.globalAlpha = 1;
  drawCursor(t);
}
function drawCursor(t) {
  const { x, y } = S.mouse;
  if (SHOT) return;
  ctx.save(); ctx.translate(x, y);
  const hot = S.hover || S.hoverItem || S.hoverVerb;
  ctx.fillStyle = hot ? '#ffd76a' : '#fdf6e0';
  ctx.strokeStyle = '#26304a'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, 26); ctx.lineTo(7, 20); ctx.lineTo(11, 30); ctx.lineTo(16, 28); ctx.lineTo(12, 18); ctx.lineTo(20, 18);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  if (S.selected) drawItemIcon(S.selected, 30, 30, .62, t);
  ctx.restore();
}
function drawTitle(t) {
  sceneCliff(t); drawMina(t);
  ctx.fillStyle = 'rgba(10,14,32,.45)'; ctx.fillRect(0, 0, W, SCENE_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'italic 24px Georgia';
  ctx.fillText('a point-and-click adventure', W / 2, 150);
  ctx.fillStyle = '#fdf6e0'; ctx.font = 'bold 74px Georgia';
  ctx.fillText('Mina and the', W / 2, 228);
  ctx.fillText('Clockwork Tide', W / 2, 308);
  ctx.font = '22px Georgia'; ctx.fillStyle = '#e8dcbc';
  ctx.fillText('The great lamp is out. The mail ship is coming through the reef.', W / 2, 362);
  ctx.fillText('And Captain Biscuit the cat has stolen the only brass key.', W / 2, 394);
  const pulse = .75 + Math.sin(t / 420) * .25;
  ctx.fillStyle = `rgba(201,79,66,${pulse})`; rr(W / 2 - 170, 440, 340, 66, 33); ctx.fill();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fdf6e0'; ctx.font = 'bold 27px Georgia';
  ctx.fillText('▶  Begin the night', W / 2, 483);
  ctx.font = '17px Georgia'; ctx.fillStyle = 'rgba(244,230,196,.85)';
  ctx.fillText('Click hotspots · verbs & inventory below · Tab + Enter work too · H for a hint', W / 2, 548);
  ctx.textAlign = 'left';
}
function drawEnding(t) {
  // The beam sweeps, the ship answers with her horn, and the night is saved.
  ctx.fillStyle = 'rgba(10,14,32,.38)'; ctx.fillRect(0, 0, W, SCENE_H);
  const mins = Math.floor((S.endT - S.started) / 60000), secs = Math.floor(((S.endT - S.started) % 60000) / 1000);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'italic 24px Georgia';
  ctx.fillText('✦  the light turns again  ✦', W / 2, 120);
  ctx.fillStyle = '#fdf6e0'; ctx.font = 'bold 64px Georgia';
  ctx.fillText('The ship is safe.', W / 2, 196);
  ctx.font = '23px Georgia'; ctx.fillStyle = '#e8dcbc';
  ctx.fillText('Through the reef she slides, horn singing, lamps answering ours.', W / 2, 248);
  ctx.fillText('Captain Biscuit accepts full credit, and one silver fish.', W / 2, 284);
  const starsWon = S.hints === 0 ? 3 : S.hints <= 2 ? 2 : 1;
  ctx.font = '52px Georgia';
  ctx.fillText('★★★'.slice(0, starsWon) + '☆☆☆'.slice(0, 3 - starsWon), W / 2, 362);
  ctx.font = '20px Georgia'; ctx.fillStyle = '#f4e6c4';
  ctx.fillText(`Keeper’s log: ${mins}:${String(secs).padStart(2, '0')} · ${S.clicks} clicks · ${S.hints} hint${S.hints === 1 ? '' : 's'}`, W / 2, 408);
  ctx.fillStyle = '#c94f42'; rr(W / 2 - 150, 448, 300, 60, 30); ctx.fill();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fdf6e0'; ctx.font = 'bold 24px Georgia';
  ctx.fillText('↻  Play again', W / 2, 487);
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- input
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
function verbAt(x, y) {
  if (y < SCENE_H + 46 || y > SCENE_H + 98) return null;
  const i = Math.floor((x - 26) / 108);
  return i >= 0 && i < VERBS.length && x - 26 - i * 108 <= 98 ? VERBS[i] : null;
}
function itemAt(x, y) {
  if (y < SCENE_H + 46 || y > SCENE_H + 98) return null;
  const i = Math.floor((x - 592) / 92);
  return i >= 0 && i < S.inv.length && x - 592 - i * 92 <= 82 ? S.inv[i] : null;
}
function walkTo(x, y, pending = null) {
  const m = S.mina;
  m.tx = Math.min(Math.max(x, 70), 1210);
  m.ty = Math.min(Math.max(y, 452), 592);
  m.walking = true; m.pending = pending;
  m.face = m.tx >= m.x ? 1 : -1;
}
canvas.addEventListener('pointermove', e => {
  const p = toGame(e); S.mouse = p;
  S.hover = p.y < SCENE_H ? hotspotAt(p.x, p.y) : null;
  S.hoverVerb = verbAt(p.x, p.y);
  S.hoverItem = itemAt(p.x, p.y);
});
canvas.addEventListener('pointerdown', e => {
  ensureAudio();
  const p = toGame(e); S.mouse = p; S.clicks++;
  if (S.title) { S.title = false; S.started = performance.now(); sfx.bell();
    say('Mina', 'Midnight soon, the lamp dark, the ship coming… and where is that cat with my key?');
    return; }
  if (S.ended && p.y > 448 && p.y < 508 && Math.abs(p.x - W / 2) < 150) { S = freshState(); S.title = false; refreshObjective(); return; }
  // advance dialogue first (unless clicking the interface)
  if (S.dialogue.length && p.y < SCENE_H) {
    const line = S.dialogue[0];
    if (S.dlgT / 16 < line.text.length) S.dlgT = line.text.length * 16;
    else { S.dialogue.shift(); S.dlgT = 0; }
    sfx.click(); return;
  }
  if (p.y < 58 && p.x > 1128 && p.x < 1200) { hint(); return; }
  if (p.y < 58 && p.x >= 1210) { toggleMute(); return; }
  const v = verbAt(p.x, p.y);
  if (v) { S.verb = v; S.selected = null; sfx.click(); return; }
  const item = itemAt(p.x, p.y);
  if (item) {
    if (S.selected === item) { say('Mina', ITEMS[item].look); S.selected = null; }
    else { S.selected = item; sfx.click(); }
    return;
  }
  if (p.y >= SCENE_H) return;
  const h = hotspotAt(p.x, p.y);
  if (h) {
    const verb = e.button === 2 ? 'Look' : S.verb;
    walkTo(h.sx, h.sy, () => act(h, verb));
  } else {
    S.selected = null;
    walkTo(p.x, Math.max(p.y, 470));
  }
});
canvas.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  ensureAudio();
  if (S.title && (e.key === 'Enter' || e.key === ' ')) { S.title = false; S.started = performance.now(); return; }
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 5) { S.verb = VERBS[n - 1]; S.selected = null; }
  else if (e.key === 'Tab') {
    e.preventDefault();
    const hs = hotspots();
    S.tabIdx = (S.tabIdx + (e.shiftKey ? hs.length - 1 : 1)) % hs.length;
    S.hover = hs[S.tabIdx];
    S.mouse = { x: S.hover.x + S.hover.w / 2, y: S.hover.y + S.hover.h / 2 };
  } else if (e.key === 'Enter') {
    if (S.dialogue.length) { S.dialogue.shift(); S.dlgT = 0; }
    else if (S.hover) { const h = S.hover; walkTo(h.sx, h.sy, () => act(h, S.verb)); }
  } else if (e.key.toLowerCase() === 'h') hint();
  else if (e.key.toLowerCase() === 'm') toggleMute();
  else if (e.key.startsWith('Arrow') || 'wasd'.includes(e.key.toLowerCase())) {
    const step = 46, k = e.key.toLowerCase();
    const dx = (k === 'arrowleft' || k === 'a') ? -step : (k === 'arrowright' || k === 'd') ? step : 0;
    const dy = (k === 'arrowup' || k === 'w') ? -step * .5 : (k === 'arrowdown' || k === 's') ? step * .5 : 0;
    walkTo(S.mina.x + dx, S.mina.y + dy);
  }
});

// ---------------------------------------------------------------- loop + shots
function stageShot(name) {
  S = freshState(); S.title = false;
  if (name === 'play') {
    S.scene = 1; S.flags.doorOpen = true; S.flags.catFed = true; S.flags.keyDropped = true;
    S.inv = ['watch', 'lantern', 'key'];
    S.mina.x = 430; S.mina.y = 568; S.mina.face = 1;
    say('Mina', 'Oil, matches, crank — a keeper’s shopping list, then ninety-nine steps.');
  } else if (name === 'end') {
    S.scene = 2; Object.assign(S.flags, { doorOpen: true, catFed: true, oiled: true, lit: true, turning: true });
    S.inv = ['watch', 'lantern', 'key'];
    S.mina.x = 380; S.mina.y = 575; S.mina.face = 1;
    say('Mina', 'Turn, light, turn — the mail ship is safe, and Biscuit takes the credit.');
  } else {
    S.inv = ['watch', 'lantern', 'fish'];
    S.flags.fishTaken = true;
    S.mina.x = 660; S.mina.y = 565; S.mina.face = 1;
    say('Mina', 'One silver fish for one brass key, Captain. That’s the deal.');
  }
  S.dlgT = 100000; // full line visible in the frame
  refreshObjective();
}
if (SHOT) stageShot(SHOT);

let last = performance.now(), stepSfx = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, .05); last = now;
  const m = S.mina;
  if (m.walking && !S.title) {
    const dx = m.tx - m.x, dy = m.ty - m.y, dist = Math.hypot(dx, dy);
    const speed = 265;
    if (dist < 6) {
      m.walking = false;
      const pending = m.pending; m.pending = null;
      if (pending) pending();
    } else {
      m.x += dx / dist * speed * dt; m.y += dy / dist * speed * dt;
      m.phase += dt * 11; m.face = dx >= 0 ? 1 : -1;
      if (now > stepSfx) { stepSfx = now + 300; sfx.step(); }
    }
  }
  if (S.dialogue.length) S.dlgT += dt * 1000;
  for (const p of S.sparkle) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt * 1.1; }
  S.sparkle = S.sparkle.filter(p => p.life > 0);
  if (Math.random() < .012 && S.scene === 0) burst(120 + Math.random() * 1040, 120 + Math.random() * 300, '#ffe9b0');
  ambientTick(now);

  canvas.width = W; canvas.height = H;
  ctx.save();
  if (S.shake > 0) { ctx.translate((Math.random() - .5) * S.shake, (Math.random() - .5) * S.shake); S.shake *= .82; if (S.shake < .4) S.shake = 0; }
  if (S.title && !SHOT) drawTitle(now);
  else {
    if (S.scene === 0) sceneCliff(now);
    else if (S.scene === 1) sceneWorkshop(now);
    else sceneLamp(now);
    drawMina(now);
    if (S.ended && !SHOT) drawEnding(now);
  }
  ctx.restore();
  drawUI(now);
  requestAnimationFrame(frame);
}
refreshObjective();
requestAnimationFrame(frame);
