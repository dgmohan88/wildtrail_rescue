import {cp, mkdir, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {adConfig, adSettingsScript, validateAdSettings} from './ad-settings.mjs';

validateAdSettings('iOS', adConfig.ios);

const read = path => readFile(path, 'utf8');
const [page, css, levels, sound, game] = await Promise.all(
  ['src/page.html', 'src/theme.css', 'src/levels.js', 'src/sound.js', 'src/game.js'].map(read)
);
const {makeLevel, mazeWalls, directions} = new Function(
  levels + '\nreturn {makeLevel, mazeWalls, directions};'
)();
const initial = makeLevel(1);
const size = initial.size;
const [dx, dy] = directions[initial.gateDirection];
const exitX = initial.exit % size + .5 + dx * .49;
const exitY = Math.floor(initial.exit / size) + .5 + dy * .49;
const sx = initial.start % size + .5, sy = Math.floor(initial.start / size) + .5;
const sprites = (await readdir('src/assets')).filter(file => file.endsWith('.webp') && file !== 'forest.webp');
const embeddedSources = new Map(await Promise.all(
  [...sprites, 'forest.webp'].map(async name => [
    name, 'data:image/webp;base64,'+(await readFile('src/assets/'+name)).toString('base64')
  ])
));
const localAsset = file => './assets/'+file;
const embeddedAsset = file => embeddedSources.get(file);
const mapAnimals = asset => Object.fromEntries(sprites.map(file => [file.slice(0,-5).replaceAll('-', ' '), asset(file)]));
const previewAds = 'const ads={native:false,start(){},preloadInterstitial(){},async reward(){return false},async breakAd(){return false}};';
const previewCode = asset => [
  previewAds, 'const animalArt='+JSON.stringify(mapAnimals(asset))+';', levels, sound, game
].join('\n');

function startingBoard(fox) {
  const walls = mazeWalls(initial);
  return `<path d="${walls}" class="maze-walls wall-shadow"/>
<path d="${walls}" class="maze-walls wall-face"/>
<path d="${walls}" class="maze-walls wall-top"/>
<circle cx="${exitX}" cy="${exitY}" r=".245" class="exit-ring"/>
<text x="${exitX}" y="${exitY+.15}" class="exit-arrow">${['↑','→','↓','←'][initial.gateDirection]}</text>
<circle cx="${sx}" cy="${sy}" r=".41" class="animal-spot"/>
<image x="${sx-.44}" y="${sy-.46}" width=".88" height=".88" href="${fox}" class="maze-animal"/>`;
}

function render(script, asset, debug = false) {
  const fox = asset('fox.webp');
  const testLevelControl = debug
    ? '<label class="test-levels"><input type="checkbox" id="allow-locked"> Try locked levels</label>'
    : '';
  return page
    .replace('<!-- STYLES -->', () => '<style>'+css.replace('__FOREST_ART__',asset('forest.webp'))+'</style>')
    .replaceAll('__FOX_ART__', fox)
    .replace('id="board"', `id="board" viewBox="-.35 -.35 ${size+.7} ${size+.7}"`)
    .replace('<!-- BOARD -->', () => startingBoard(fox))
    .replace('<!-- TEST LEVEL CONTROL -->', () => testLevelControl)
    .replace('<!-- GAME -->', () => script);
}

async function compile(contents, debug = false) {
  const result = await build({
    stdin: {contents, resolveDir: process.cwd()},
    write: false, bundle: true, format: 'iife', target: ['safari14','chrome89'],
    define: {__WILDTRAIL_LEVEL_TESTS__: String(debug)}, minifySyntax: true
  });
  return result.outputFiles[0].text;
}

const nativeSource = "import { ads } from './src/ads.js';\n"
  + 'const animalArt='+JSON.stringify(mapAnimals(localAsset))+';\n'+levels+'\n'+sound+'\n'+game;
const [native, debug, browser, standalone] = await Promise.all([
  compile(nativeSource), compile(nativeSource, true),
  compile(previewCode(localAsset)), compile(previewCode(embeddedAsset))
]);
const nativeScript = code => '<script src="./ad-settings.js"></script><script>'+code+'</script>';
const debugAssets = 'android/app/src/debug/assets/public';
await Promise.all(['web', 'preview', debugAssets].map(path => mkdir(path, {recursive: true})));
await Promise.all([
  cp('src/assets','web/assets',{recursive:true}),
  cp('src/assets','preview/assets',{recursive:true}),
  writeFile('web/ad-settings.js', adSettingsScript('ios', adConfig.ios)),
  rm('web/test-build.js', {force:true}),
  rm(debugAssets+'/test-build.js', {force:true}),
  writeFile('web/index.html', render(nativeScript(native), localAsset)),
  writeFile(debugAssets+'/index.html', render(nativeScript(debug), localAsset, true)),
  writeFile('preview/index.html', render('<script defer src="./game.js"></script>', localAsset)),
  writeFile('preview/game.js', browser),
  writeFile('Wildtrail-Rescue-Preview.html', render('<script>'+standalone+'</script>', embeddedAsset))
]);
