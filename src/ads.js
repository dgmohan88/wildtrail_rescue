import { Capacitor } from '@capacitor/core';
import { AdMob, AdmobConsentStatus, BannerAdPluginEvents, BannerAdPosition, BannerAdSize,
  InterstitialAdPluginEvents, MaxAdContentRating,
  RewardAdPluginEvents } from '@capacitor-community/admob';

const native = Capacitor.isNativePlatform();
const platform = Capacitor.getPlatform();
const settings = window.wildtrailAdSettings;
const ids = settings?.platform === platform ? settings : undefined;
const testAds = ids?.mode === 'test';
let allowed=false, banner=false, sdkInitialization;
let interstitialLoad, interstitialLoadedAt=0, showingInterstitial=false;
const privacy = () => document.getElementById('privacy');
const reserve = height => document.documentElement.style.setProperty('--banner-height',height+'px');
const options = adId => ({adId, npa:true});

async function refreshBanner() {
  if(allowed && !banner) {
    await AdMob.showBanner({...options(ids.banner),adSize:BannerAdSize.ADAPTIVE_BANNER,position:BannerAdPosition.BOTTOM_CENTER});
    banner=true;
  } else if(!allowed && banner) {
    await AdMob.removeBanner();
    banner=false;
    reserve(0);
  }
}
function initializeSdk() {
  if(!sdkInitialization) {
    sdkInitialization=AdMob.initialize({maxAdContentRating:MaxAdContentRating.General})
      .catch(error=>{ sdkInitialization=undefined; throw error; });
  }
  return sdkInitialization;
}

async function refreshAds(canRequestAds) {
  if(canRequestAds) await initializeSdk();
  allowed=canRequestAds;
  interstitialLoadedAt=0;
  preloadInterstitial();
  await refreshBanner();
}

async function openPrivacy() {
  try {
    await AdMob.showPrivacyOptionsForm();
    const info=await AdMob.requestConsentInfo();
    await refreshAds(info.canRequestAds);
  } catch {
    allowed=false;
    try { await refreshBanner(); } catch {}
  }
}

async function start() {
  if(!native || !ids) return;
  let canRequestAds=testAds;
  try {
    // The iOS integration initializes first. On Android, UMP can run before the ads SDK.
    if(platform==='ios') await initializeSdk();
    let info=await AdMob.requestConsentInfo();
    if(info.status===AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) info=await AdMob.showConsentForm();
    privacy().hidden=info.privacyOptionsRequirementStatus!=='REQUIRED';
    privacy().onclick=openPrivacy;
    canRequestAds=testAds || info.canRequestAds;
  } catch {
    // Only Google's demo units may be requested when consent status is unavailable.
  }

  try {
    await AdMob.addListener(BannerAdPluginEvents.SizeChanged, event=>reserve(event.height ? event.height+12 : 0));
    await AdMob.addListener(BannerAdPluginEvents.FailedToLoad, ()=>{banner=false; reserve(0);});
    await refreshAds(canRequestAds);
  } catch {
    allowed=false;
    reserve(0);
  }
}

async function fullScreen(events, show, reward=false) {
  const handles=[];
  let timer, finish, earned=false;
  const result=new Promise(resolve=>{finish=resolve;});
  try {
    handles.push(await AdMob.addListener(events.FailedToShow,()=>finish(false)));
    handles.push(await AdMob.addListener(events.Dismissed,()=>finish(reward ? earned : true)));
    if(reward) handles.push(await AdMob.addListener(events.Rewarded,()=>{earned=true;}));
    timer=setTimeout(()=>finish(false),180000);
    show().then(value=>{ if(reward && value) earned=true; }).catch(()=>finish(false));
    return await result;
  } finally {
    clearTimeout(timer);
    await Promise.allSettled(handles.map(handle=>handle.remove()));
  }
}
function deadline(promise) {
  let timer;
  const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Ad load timed out')),12000);});
  return Promise.race([promise,timeout]).finally(()=>clearTimeout(timer));
}
async function reward() {
  if(!allowed) return false;
  await deadline(AdMob.prepareRewardVideoAd(options(ids.rewarded)));
  return fullScreen(RewardAdPluginEvents,()=>AdMob.showRewardVideoAd(),true);
}
function preloadInterstitial() {
  if(!allowed || interstitialLoad || showingInterstitial || interstitialLoadedAt) return;
  interstitialLoad=AdMob.prepareInterstitial(options(ids.interstitial))
    .then(()=>{ if(allowed) interstitialLoadedAt=Date.now(); })
    .catch(()=>{})
    .finally(()=>{ interstitialLoad=null; });
}
async function breakAd() {
  if(!allowed || showingInterstitial) return false;
  if(!interstitialLoadedAt || Date.now()-interstitialLoadedAt>=55*60*1000) {
    interstitialLoadedAt=0;
    preloadInterstitial();
    return false;
  }
  interstitialLoadedAt=0;
  showingInterstitial=true;
  try {
    return await fullScreen(InterstitialAdPluginEvents,()=>AdMob.showInterstitial());
  } catch { return false; }
  finally {
    showingInterstitial=false;
    preloadInterstitial();
  }
}
export const ads={native,start,reward,breakAd,preloadInterstitial};
