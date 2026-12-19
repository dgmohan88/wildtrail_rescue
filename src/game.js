const $ = id => document.getElementById(id);
const themes = [
  ['Fernwood', 'fox', '#a5e7ad'],
  ['Moon Grove', 'owl', '#c6bcff'],
  ['Bamboo Hollow', 'panda', '#ace2bf'],
  ['Riverside', 'otter', '#a9e8ef'],
  ['Amber Woods', 'deer', '#f5cc85'],
  ['Snow Ridge', 'hare', '#c6e5ff'],
  ['Canopy Run', 'monkey', '#ffc99f'],
  ['Sunlit Plains', 'elephant', '#edcbb5'],
  ['Reed Marsh', 'duck', '#e8ed9b'],
  ['Cloud Peak', 'bear', '#efbcce'],
  ['Frost Valley', 'arctic fox', '#bcf5ff'],
  ['Crimson Ridge', 'red panda', '#ffce98']
];
const formatCount = new Intl.NumberFormat('en');
const chapterCount = Math.ceil(LEVEL_COUNT / LEVELS_PER_CHAPTER);
const storageKey = 'wildtrail-rescue-trace-v1';
let saved;
try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
const recordedWins = new Set(Array.isArray(saved?.wins) ? saved.wins : []);
const wins = [];
while (wins.length < LEVEL_COUNT && recordedWins.has(wins.length + 1)) {
  wins.push(wins.length + 1);
}
const unlockedLevel = () => Math.min(LEVEL_COUNT, wins.length + 1);
const state = {
  free: Number.isInteger(saved?.free) && saved.free >= 0 && saved.free <= 5 ? saved.free : 5,
  current: Number.isInteger(saved?.current) && saved.current >= 1 && saved.current <= unlockedLevel()
    ? saved.current : unlockedLevel(),
  wins,
  soundEnabled: saved?.soundEnabled !== false
};
const persist = () => { try { localStorage.setItem(storageKey,JSON.stringify(state)); } catch {} };
let board, trace, theme, highlighted, pointer=null, previous, busy=false, won=false;
let activeLevel;
let sessionClears=0, previousAd=Date.now();
const svgNS='http://www.w3.org/2000/svg';
function svg(tag, attrs, parent) {
  const node = document.createElementNS(svgNS,tag);
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  parent.append(node);
  return node;
}
function say(message) { $('status').textContent=message; }
let startedAt, clockTick;
function updateClock() {
  const seconds=Math.floor((performance.now()-startedAt)/1000);
  const text=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  $('timer').textContent=text;
  return text;
}
function startClock() {
  clearInterval(clockTick);
  startedAt=performance.now();
  updateClock();
  clockTick=setInterval(updateClock,250);
}
function canOpenLevel(number) {
  if (!Number.isInteger(number) || number < 1 || number > LEVEL_COUNT) return false;
  return number <= unlockedLevel() || (__WILDTRAIL_LEVEL_TESTS__ && $('allow-locked').checked);
}
const practiceMode = () => __WILDTRAIL_LEVEL_TESTS__ && activeLevel > unlockedLevel();
const usesLimitedHints = () => ads.native && !practiceMode();
function update() {
  $('remaining').textContent = board.size+' × '+board.size+' maze';
  $('hint-label').textContent = !usesLimitedHints() ? 'Hint' : state.free ? 'Hint · '+state.free+' free left' : 'Hint · Watch ad';
  $('hint').disabled=busy || won || pointer!==null;
  $('restart').disabled=busy;
  $('map').disabled=busy;
}
function point(id) {
  return [id%board.size+.5, Math.floor(id/board.size)+.5];
}
function draw() {
  const points=trace.map(point);
  if(won) {
    const [dx,dy]=directions[board.gateDirection], [x,y]=point(board.exit);
    points.push([x+dx*.8,y+dy*.8]);
  }
  const [x,y]=points[points.length-1];
  $('tip').setAttribute('cx',x);
  $('tip').setAttribute('cy',y);
  $('tip').setAttribute('visibility',trace.length>1 && !won ? 'visible' : 'hidden');
  const line = points.map(pair => pair.join(',')).join(' ');
  $('trace').setAttribute('points', line);
  $('trace-shadow').setAttribute('points', line);
}
function load(number) {
  if (busy || !canOpenLevel(number)) return false;
  won=false; pointer=null; highlighted=null;
  activeLevel=number;
  if (!practiceMode()) {
    state.current=number;
    persist();
  }
  board=makeLevel(number);
  trace=[board.start];
  theme = themeForLevel(number);
  const [habitat, animal, accent] = theme;
  $('habitat').textContent = habitat;
  $('mission').textContent = 'Guide the '+animal+' to the exit.';
  const levelLabel = __WILDTRAIL_LEVEL_TESTS__ && practiceMode() ? 'Test level ' : 'Level ';
  $('progress').textContent = levelLabel+formatCount.format(number)+' of '+formatCount.format(LEVEL_COUNT);
  $('animal-portrait').src = animalArt[animal];
  document.documentElement.style.setProperty('--accent', accent);
  renderBoard(animal);
  say('Start on the animal. Lift anytime and resume at the gold dot.');
  draw(); update();
  startClock();
  return true;
}
function themeForLevel(number) {
  const firstTen = themes.length - 2;
  const phase = Math.floor((number - 1) / 5);
  if (number <= LEGACY_LEVEL_COUNT) return themes[phase % firstTen];
  return themes[(phase - LEGACY_LEVEL_COUNT / 5 + firstTen) % themes.length];
}

function renderBoard(animal) {
  const surface = $('board');
  const {size, start, exit, gateDirection} = board;
  surface.setAttribute('viewBox', `-.35 -.35 ${size+.7} ${size+.7}`);
  surface.replaceChildren();
  const pattern = svg('pattern', {
    id: 'maze-dots', width: 1, height: 1, patternUnits: 'userSpaceOnUse'
  }, surface);
  svg('circle', {cx: .5, cy: .5, r: .045, fill: '#b5dfba'}, pattern);
  svg('rect', {width: size, height: size, fill: 'url(#maze-dots)', class: 'maze-texture'}, surface);

  const walls = mazeWalls(board);
  for (const style of ['wall-shadow', 'wall-face', 'wall-top']) {
    svg('path', {d: walls, class: 'maze-walls '+style}, surface);
  }
  const [exitX, exitY] = point(exit);
  const [dx, dy] = directions[gateDirection];
  const cx = exitX + dx * .49, cy = exitY + dy * .49;
  svg('circle', {cx, cy, r: .34, class: 'exit-halo'}, surface);
  svg('circle', {cx, cy, r: .245, class: 'exit-ring'}, surface);
  svg('text', {x: cx, y: cy+.15, class: 'exit-arrow'}, surface)
    .textContent = ['↑', '→', '↓', '←'][gateDirection];

  svg('polyline', {id: 'trace-shadow', class: 'trace-shadow'}, surface);
  svg('polyline', {id: 'trace', class: 'trace-line'}, surface);
  const [sx, sy] = point(start);
  svg('circle', {cx: sx, cy: sy, r: .41, class: 'animal-spot'}, surface);
  svg('image', {x: sx-.44, y: sy-.46, width: .88, height: .88, href: animalArt[animal], class: 'maze-animal'}, surface);
  svg('polyline', {id: 'hint-path', class: 'hint-line'}, surface);
  svg('circle', {id: 'tip', r: .17}, surface);
}

function pointerPosition(event) {
  const surface=$('board'), pos=surface.createSVGPoint();
  pos.x=event.clientX; pos.y=event.clientY;
  return pos.matrixTransform(surface.getScreenCTM().inverse());
}
function cellAt(x,y) {
  if(x<0||y<0||x>=board.size||y>=board.size) return -1;
  return Math.floor(y)*board.size+Math.floor(x);
}
function step(x,y) {
  const last=trace[trace.length-1], next=cellAt(x,y);
  if(next===last) return true;
  if(next===-1 && last===board.exit) {
    const [ex,ey]=point(last), [dx,dy]=directions[board.gateDirection];
    if((x-ex)*dx+(y-ey)*dy>=.5 && Math.abs((x-ex)*dy+(y-ey)*dx)<.5) {
      won=true; pointer=null; draw(); update(); win(); return false;
    }
  }
  if(!board.links[last].includes(next)) {
    pointer=null; update();
    say('That way is blocked. Resume at the end of your line.');
    return false;
  }
  if(trace[trace.length-2]===next) trace.pop();
  else trace.push(next);
  if(highlighted && (!highlighted.includes(next) || next===highlighted[highlighted.length-1])) {
    highlighted=null;
    $('hint-path').removeAttribute('points');
  }
  draw();
  return true;
}
$('board').onpointerdown=event=>{
  if(won || busy || pointer!==null || event.button!==0) return;
  const pos=pointerPosition(event);
  if(cellAt(pos.x,pos.y)!==trace[trace.length-1]) return;
  previous=pos; pointer=event.pointerId;
  $('board').setPointerCapture(pointer); draw(); update();
};
function drag(event) {
  if(pointer!==event.pointerId) return;
  const pos=pointerPosition(event), dx=pos.x-previous.x, dy=pos.y-previous.y;
  const samples=Math.max(1,Math.ceil(Math.hypot(dx,dy)*12));
  for(let i=1;i<=samples;i++) if(!step(previous.x+dx*i/samples,previous.y+dy*i/samples)) return;
  previous=pos;
}
$('board').onpointermove=drag;
function lift(event) {
  if(pointer!==event.pointerId) return;
  pointer=null; update();
  say('Resume at the end of your line, or tap Hint for help.');
}
$('board').onpointerup=event=>{ drag(event); lift(event); };
$('board').onpointercancel=lift;
$('board').onlostpointercapture=lift;
async function win() {
  clearInterval(clockTick);
  $('finish-time').textContent='Time taken · '+updateClock();
  const testRun = practiceMode();
  const newlyCleared = !testRun && !state.wins.includes(activeLevel);
  if (newlyCleared) {
    state.wins.push(activeLevel);
    sessionClears++;
    persist();
  }
  $('rescued').src=animalArt[theme[1]];
  $('win-title').textContent=!testRun && state.wins.length===LEVEL_COUNT ? 'Sanctuary complete!' : 'Animal rescued!';
  $('wins').textContent=__WILDTRAIL_LEVEL_TESTS__ && testRun ? 'Test run complete' : formatCount.format(state.wins.length)+' of '+formatCount.format(LEVEL_COUNT)+' animals rescued';
  $('next').hidden=activeLevel===LEVEL_COUNT;
  const eligible = ads.native && newlyCleared && (sessionClears>=2 || activeLevel===LEVEL_COUNT)
    && Date.now()-previousAd>=60000;
  if(eligible) {
    busy=true;
    update();
    try {
      if(await ads.breakAd()) { sessionClears=0; previousAd=Date.now(); }
    } finally { busy=false; update(); }
  } else {
    ads.preloadInterstitial();
  }
  $('win-dialog').showModal();
  playVictorySound(activeLevel === LEVEL_COUNT);
}
function renderChapter(index) {
  if (!Number.isInteger(index) || index < 0 || index >= chapterCount) return;
  const chapterSelect = $('chapter');
  chapterSelect.value = String(index);
  $('chapter-prev').disabled = index === 0;
  $('chapter-next').disabled = index + 1 === chapterCount;
  $('map-total').textContent = formatCount.format(state.wins.length)
    +' of '+formatCount.format(LEVEL_COUNT)+' rescued';
  const first = index * LEVELS_PER_CHAPTER + 1;
  const last = Math.min(LEVEL_COUNT, first + LEVELS_PER_CHAPTER - 1);
  const container = $('levels');
  container.replaceChildren();
  for (let number = first; number <= last; number++) {
    const button = document.createElement('button');
    const cleared = state.wins.includes(number);
    button.textContent = formatCount.format(number);
    const locked = number > unlockedLevel();
    button.disabled = !canOpenLevel(number);
    let status = cleared ? ', cleared' : locked ? ', locked' : '';
    if (__WILDTRAIL_LEVEL_TESTS__ && locked && !button.disabled) status=', test level';
    button.setAttribute('aria-label','Level '+number+status);
    if (cleared) button.dataset.cleared = '';
    if (number === activeLevel) button.setAttribute('aria-current','step');
    button.onclick = () => { if (load(number)) $('level-dialog').close(); };
    container.append(button);
  }
}

function openMap() {
  renderChapter(Math.floor((activeLevel - 1) / LEVELS_PER_CHAPTER));
  $('level-dialog').showModal();
}

const chapterSelect = $('chapter');
if (__WILDTRAIL_LEVEL_TESTS__) {
  $('allow-locked').onchange = () => {
    if (!$('allow-locked').checked && practiceMode()) load(state.current);
    renderChapter(chapterSelect.selectedIndex);
  };
}
for (let chapter = 0; chapter < chapterCount; chapter++) {
  const first = chapter * LEVELS_PER_CHAPTER + 1;
  const last = Math.min(LEVEL_COUNT, first + LEVELS_PER_CHAPTER - 1);
  const option = document.createElement('option');
  option.value = String(chapter);
  option.textContent = 'Levels '+formatCount.format(first)+'–'+formatCount.format(last);
  chapterSelect.append(option);
}
chapterSelect.onchange = () => renderChapter(chapterSelect.selectedIndex);
$('chapter-prev').onclick = () => renderChapter(chapterSelect.selectedIndex - 1);
$('chapter-next').onclick = () => renderChapter(chapterSelect.selectedIndex + 1);

function highlight(cells) {
  highlighted=cells;
  const points=cells.map(point).map(pair=>pair.join(',')).join(' ');
  $('hint-path').setAttribute('points',points);
  say('Follow the dashed path from the end of your line.');
}
function nextHint() {
  const route=[trace[trace.length-1]];
  while(!board.solution.includes(route[route.length-1])) {
    route.push(trace[trace.length-1-route.length]);
  }
  const junction=route[route.length-1];
  return route.concat(board.solution.slice(board.solution.indexOf(junction)+1)).slice(0,4);
}
$('hint').onclick=()=>{
  const trail=nextHint();
  if(trail.length===1) { say('Follow the exit arrow out of the maze.'); return; }
  if(highlighted?.[0]===trail[0]) { say('Follow the dashed path from the end of your line.'); return; }
  if(usesLimitedHints() && !state.free) {
    $('reward-dialog').showModal();
    return;
  }
  if(usesLimitedHints()) { state.free--; persist(); }
  highlight(trail);
  update();
};
$('watch').onclick=async ()=>{
  $('reward-dialog').close();
  busy=true;
  say('Loading rewarded ad…');
  update();
  try {
    const earned=await ads.reward();
    const trail=nextHint();
    if(earned && trail) highlight(trail);
    else say('No hint unlocked. You can continue solving or try again.');
  } catch { say('Ad unavailable. You can continue solving or try again.'); }
  finally { busy=false; update(); }
};
$('next').onclick=()=>{
  if (load(activeLevel+1)) $('win-dialog').close();
};
$('restart').onclick=()=>load(activeLevel);
$('map').onclick=openMap;
$('win-map').onclick=()=>{ $('win-dialog').close(); openMap(); };
for(const button of document.querySelectorAll('[data-close]')) button.onclick=()=>button.closest('dialog').close();
$('win-dialog').addEventListener('cancel',event=>event.preventDefault());
const soundButton = $('sound-toggle');
function updateSoundButton() {
  soundButton.setAttribute('aria-pressed', String(state.soundEnabled));
  soundButton.title = state.soundEnabled ? 'Mute game sounds' : 'Enable game sounds';
}
soundButton.onclick = () => {
  state.soundEnabled = !state.soundEnabled;
  persist();
  updateSoundButton();
  unlockSound();
  setSoundEnabled(state.soundEnabled);
};
for (const event of ['pointerdown', 'pointerup', 'keydown']) {
  window.addEventListener(event, unlockSound, {capture: true, passive: true});
}
updateSoundButton();
load(state.current);
$('file-fallback').hidden=true;
ads.start();
