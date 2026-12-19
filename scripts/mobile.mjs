import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {adConfig, adSettingsScript, validateAdSettings} from './ad-settings.mjs';

const platform = process.argv[2];
if (platform && !['android', 'ios'].includes(platform)) {
  throw new Error('Use android or ios as the mobile sync platform.');
}

if (!platform || platform === 'android') {
  for (const variant of ['debug', 'release']) {
    validateAdSettings('Android '+variant, adConfig.android[variant]);
  }
  if (adConfig.android.debug.mode !== 'test') {
    throw new Error('Android debug builds must use test ads.');
  }
  for (const variant of ['debug', 'release']) {
    const settings = adConfig.android[variant];
    const sourceSet = 'android/app/src/'+variant;
    mkdirSync(sourceSet+'/res/values', {recursive: true});
    mkdirSync(sourceSet+'/assets/public', {recursive: true});
    writeFileSync(sourceSet+'/res/values/admob.xml',
      '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'+
      '    <string name="admob_app_id" translatable="false">'+settings.appId+'</string>\n'+
      '</resources>\n');
    writeFileSync(sourceSet+'/assets/public/ad-settings.js', adSettingsScript('android', settings));
  }
}

if (!platform || platform === 'ios') {
  validateAdSettings('iOS', adConfig.ios);
  const path = 'ios/App/App/Info.plist';
  const pattern = /(<key>GADApplicationIdentifier<\/key>\s*<string>)[^<]*(<\/string>)/;
  const source = readFileSync(path, 'utf8');
  if (!pattern.test(source)) throw new Error('Missing AdMob application ID in '+path);
  writeFileSync(path, source.replace(pattern, (_, prefix, suffix) => prefix+adConfig.ios.appId+suffix));
}

function run(file, args) {
  const result = spawnSync(process.execPath, [file, ...args], {stdio: 'inherit'});
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run('scripts/build.mjs', []);
run('node_modules/@capacitor/cli/bin/capacitor', ['sync', ...process.argv.slice(2)]);
