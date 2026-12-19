const LEVEL_COUNT = 1200;
const LEGACY_LEVEL_COUNT = 200;
const LEVELS_PER_CHAPTER = 25;
const directions = [[0,-1],[1,0],[0,1],[-1,0]];
function makeLevel(number) {
  if (number > LEGACY_LEVEL_COUNT) return makeExpansionLevel(number);
  const size = number <= 20
    ? 5 + Math.floor((number-1)/3)
    : Math.min(14, 11 + Math.floor((number-20)/10));
  const seed = Math.imul(number, 2654435761) >>> 0;
  let best = generateMaze(size, seed);
  if(number < 4 || number > 20) return best;
  let bestScore = mazeDifficulty(best);
  const candidates = 1 + Math.floor((number-1)/3);
  for(let variation=1; variation<candidates; variation++){
    const maze=generateMaze(size,(seed ^ Math.imul(variation,1597334677)) >>> 0 || 1);
    const score=mazeDifficulty(maze);
    if(score>bestScore) { best=maze; bestScore=score; }
  }
  return best;
}
function makeExpansionLevel(number) {
  const index = number - LEGACY_LEVEL_COUNT - 1;
  const size = 14 + Math.floor(index / 200);
  const seed = Math.imul(number, 2654435761) >>> 0;
  let best = generateMaze(size, seed);
  let bestScore = mazeDifficulty(best);

  for (let variation = 1; variation <= 3; variation++) {
    const candidateSeed = (seed ^ Math.imul(variation, 1597334677)) >>> 0;
    const candidate = generateMaze(size, candidateSeed || 1);
    const score = mazeDifficulty(candidate);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

function mazeDifficulty({solution,links}) {
  const route=new Set(solution);
  const choices=solution.reduce((sum,cell)=>sum+links[cell].filter(next=>!route.has(next)).length,0);
  return solution.length + 3*choices;
}
function generateMaze(size, seed) {
  const start = Math.floor(size/2)*(size+1);
  function random(limit) {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) % limit;
  }
  const links = Array.from({length:size*size},()=>[]);
  const seen = new Set([start]);
  const parent = new Map();
  const stack = [start];
  while (stack.length) {
    const cell = stack[stack.length-1];
    const x=cell%size, y=Math.floor(cell/size);
    const choices=directions.map(([dx,dy])=>[x+dx,y+dy])
      .filter(([a,b])=>a>=0 && a<size && b>=0 && b<size)
      .map(([a,b])=>b*size+a).filter(id=>!seen.has(id));
    if (!choices.length) { stack.pop(); continue; }
    const next=choices[random(choices.length)];
    links[cell].push(next);
    links[next].push(cell);
    parent.set(next,cell);
    seen.add(next);
    stack.push(next);
  }
  let exit, solution=[];
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    if(x!==0 && y!==0 && x!==size-1 && y!==size-1) continue;
    const cell=y*size+x, route=[];
    for(let step=cell;step!==undefined;step=parent.get(step)) route.push(step);
    if(route.length>solution.length) { exit=cell; solution=route.reverse(); }
  }
  const x=exit%size, y=Math.floor(exit/size);
  const gateDirection=x===0?3:x===size-1?1:y===0?0:2;
  return {size,start,exit,gateDirection,links,solution};
}

function mazeWalls(board) {
  const {size}=board;
  let walls='';
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const id=y*size+x, edges=[
      [x,y,x+1,y],[x+1,y,x+1,y+1],[x,y+1,x+1,y+1],[x,y,x,y+1]
    ];
    for(let side=0;side<4;side++){
      const [dx,dy]=directions[side], a=x+dx,b=y+dy;
      const outside=a<0||a>=size||b<0||b>=size;
      if(outside ? id===board.exit && side===board.gateDirection :
          side===0 || side===3 || board.links[id].includes(b*size+a)) continue;
      const [u,v,w,z]=edges[side];
      walls+=`M${u} ${v}L${w} ${z}`;
    }
  }
  return walls;
}
