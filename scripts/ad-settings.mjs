import {readFileSync} from 'node:fs';

export const adConfig = JSON.parse(readFileSync(new URL('../ad-config.json', import.meta.url), 'utf8'));
const demoPublisher = 'ca-app-pub-3940256099942544';

export function validateAdSettings(label, settings) {
  if (!settings || !['test', 'live'].includes(settings.mode)) {
    throw new Error(label+' must have an AdMob mode of test or live.');
  }

  const {appId, banner, interstitial, rewarded, mode} = settings;
  if (!/^ca-app-pub-\d{16}~\d{10}$/.test(appId)) {
    throw new Error('Invalid '+label+' AdMob app ID.');
  }

  const publisher = appId.split('~')[0];
  const units = [banner, interstitial, rewarded];
  if (units.some(id => !/^ca-app-pub-\d{16}\/\d{10}$/.test(id) || !id.startsWith(publisher+'/'))) {
    throw new Error(label+' must have banner, interstitial, and rewarded ad units from the same publisher as its app ID.');
  }
  if (new Set(units).size !== units.length) {
    throw new Error(label+' must use a separate ad unit ID for each ad format.');
  }
  if ((mode === 'test') !== (publisher === demoPublisher)) {
    throw new Error(label+' test mode must use Google demo IDs, and live mode must use production IDs.');
  }
}

export function adSettingsScript(platform, settings) {
  const {mode, banner, interstitial, rewarded} = settings;
  return 'window.wildtrailAdSettings = '+JSON.stringify({platform, mode, banner, interstitial, rewarded})+';\n';
}
