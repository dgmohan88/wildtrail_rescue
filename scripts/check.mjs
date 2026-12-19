import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source = readFileSync(new URL('../src/levels.js', import.meta.url), 'utf8');
const {LEVEL_COUNT, makeLevel} = new Function(source+'\nreturn {LEVEL_COUNT, makeLevel};')();
assert.equal(LEVEL_COUNT, 1200);
const unique = new Set();
for (let n = 1; n <= LEVEL_COUNT; n++) {
  const {size, start, exit, gateDirection, links, solution} = makeLevel(n);
  const signature = JSON.stringify(links.map(edges => [...edges].sort((a,b) => a-b)));
  assert(!unique.has(signature), 'Duplicate layout at level '+n);
  unique.add(signature);
  assert.equal(links[start].length, 1);
  assert.equal(links.reduce((sum, edges) => sum+edges.length, 0), 2*(size*size-1));
  const reached = new Set([start]), queue = [start];
  for (const cell of queue) for (const next of links[cell]) {
    assert(links[next].includes(cell));
    assert.equal(Math.abs(cell%size-next%size)+Math.abs(Math.floor(cell/size)-Math.floor(next/size)), 1);
    if (!reached.has(next)) { reached.add(next); queue.push(next); }
  }
  assert.equal(reached.size, size*size);
  assert.equal(solution[0], start);
  assert.equal(solution[solution.length-1], exit);
  assert(solution.every((cell, i) => i===0 || links[solution[i-1]].includes(cell)));
  const [x, y] = [exit%size, Math.floor(exit/size)];
  assert([y===0, x===size-1, y===size-1, x===0][gateDirection]);
}
console.log('Verified '+LEVEL_COUNT+' distinct connected mazes, each with one start passage and one solution.');
