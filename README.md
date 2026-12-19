# Wildtrail Rescue

Wildtrail Rescue is an animal-rescue puzzle for Android and iOS. Start on the animal and draw to the single marked exit. Lift and resume from the gold dot. If you touch a wall, resume from the end of the line or backtrack.

The campaign contains 1,200 unique mazes. Levels 1–200 retain their original maze layouts. The 1,000 new levels grow from 14×14 to 18×18. The trail map organizes them into 48 chapters and unlocks each level after the previous rescue. The app stores the selected level, completed rescues, and unused free hints on the device. Unlocked levels follow the consecutive completed rescues through the campaign. Retry restarts the current maze and timer. A short chime plays on the rescue results screen, with a longer cue for the final maze. The music-note button mutes or enables game sounds.

## Play the browser preview

Run `npm ci` and `npm run build` from the project root, then open **Wildtrail-Rescue-Preview.html** in Chrome or Safari. The preview includes the full campaign and unlimited browser hints. Mobile builds use five free hints and offer a rewarded ad for additional hints.

## Android debug APK

Wildtrail Rescue requires Android 7.0 or later. This minimum SDK meets the requirement shown for Play Automatic Protection.

The **Wildtrail Rescue Sound Test** build uses the package ID `com.gurud.wildtrailrescue.soundtest`. It installs alongside the earlier app and starts with its own save data. In the trail map, turn on **Try locked levels** to test any of the 1,200 mazes. Testing a locked level does not record a rescue, unlock further campaign levels, or spend free hints. The setting starts off each time the test app opens. Release builds use sequential level unlocks. The release package ID is `com.gurud.wildtrailrescue`.

1. Install Node.js 22 or newer and Android Studio. In Android Studio's SDK Manager, install Android SDK Platform 36.
2. Open Terminal in the project root and run:

   ```sh
   npm ci
   npm run setup:mobile -- android
   npx cap open android
   ```

3. Let Android Studio finish Gradle sync. Choose **Build → Generate App Bundles or APKs → Generate APKs**. The debug APK is at `android/app/build/outputs/apk/debug/app-debug.apk`. You can also run `./gradlew assembleDebug` from the `android` directory with JDK 21 and the Android SDK configured.
4. For Google Play, use **Build → Generate Signed App Bundle or APK** and choose **Android App Bundle**. Check the current Play target SDK requirement before submission.

## GitHub Actions and Google Play

**Android build and Google Play release** runs the maze checks and builds a debug APK and an unsigned release AAB on pushes and pull requests to `main`. Both files are available under **Artifacts** in the workflow run.

To set up publishing, enable the Google Play Android Developer API in your Google Cloud project and grant its service account access to **Wildtrail Rescue** under **Users and permissions** in Play Console. Grant release permission for the tracks you plan to use. If this is the app’s first bundle, upload it once in Play Console to register the package before using the API. [Google Play Developer API setup](https://developers.google.com/android-publisher/getting_started) · [Google Play permissions](https://support.google.com/googleplay/android-developer/answer/9844686)

Add these values under **Settings → Secrets and variables → Actions → Repository secrets**. Use the upload keystore already registered for this app.

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Base64 of the upload keystore file |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_ALIAS` | Upload key alias |
| `ANDROID_KEY_PASSWORD` | Upload key password |
| `PLAY_SERVICE_ACCOUNT_JSON` | Raw JSON credentials for the Play service account |

With GitHub CLI authenticated, you can set the two file-based secrets from Terminal.

```bash
base64 < /path/to/upload-key.jks | tr -d '\n' | gh secret set ANDROID_KEYSTORE_BASE64 --repo dgmohan88/wildtrail_rescue
gh secret set PLAY_SERVICE_ACCOUNT_JSON --repo dgmohan88/wildtrail_rescue < /path/to/play-service-account.json
```

Use an unused, higher `versionCode` in `android/app/build.gradle` for each new bundle, and update the release notes in `play-store/whats-new/whatsnew-en-US`.

Open **Actions → Android build and Google Play release → Run workflow**. Choose a track and release status. The default is a **production draft** for review and submission in Play Console. Choose `completed` to request a full rollout subject to Google Play review and your publishing settings.

## iPhone and iPad

1. On a Mac, install Xcode and CocoaPods. From the extracted project directory, run:

   ```sh
   npm ci
   npm run setup:mobile -- ios
   npx cap open ios
   ```

2. In Xcode, select the **App** target, choose your team under **Signing & Capabilities**, and run on a simulator or connected iPhone. Minimum supported OS is iOS 16. Use **Product → Archive** for App Store Connect.
3. The default identifier is `com.gurud.wildtrailrescue`. If it isn't available in your developer account, set your own bundle identifier in Xcode and register the matching app in AdMob. Set the Android `applicationId` and Capacitor `appId` to your own identifier if needed.

## AdMob placements and release configuration

| Placement | When it appears |
| --- | --- |
| Adaptive banner | In its own reserved strip at the bottom |
| Full-screen interstitial | Immediately after a qualifying rescue, before the results screen. Requires two newly cleared levels since launch or the previous interstitial (the final level can qualify by itself), a one-minute gap since launch or the previous interstitial, and a preloaded ad. If no ad is ready, results open immediately. |
| Rewarded video | At the player's request after the five one-time free hints are used. The SDK reward unlocks the next three cells of the escape route. Closing early or failing to load leaves the puzzle playable. |

Android release builds use the production IDs in `ad-config.json` under `android.release`. Android debug builds use Google's demo IDs under `android.debug`. The mobile setup command generates the app ID resource and JavaScript ad units for each Android build type. iOS uses the separate `ios` settings, which contain Google's demo IDs.

Run `npm run setup:mobile -- android` after editing the Android IDs. For Google Play, generate a signed Android App Bundle for the **release** build in Android Studio with the app's upload key. To compile an unsigned bundle, run `./gradlew :app:bundleRelease` in the `android` folder.

The app checks Google's User Messaging Platform before requesting production ads. Verify ad formats on a test device using Android debug mode during development.

- [Google's Android test ad guide](https://developers.google.com/admob/android/test-ads)
- [Google's iOS test ad guide](https://developers.google.com/admob/ios/test-ads)
- [AdMob Capacitor plugin](https://github.com/capacitor-community/admob)

## Verify or rebuild

Run `npm test` to check all 1,200 puzzles for unique layouts, connected corridors, a single starting passage, and a unique route to the exit. Run `npm run build` to regenerate the single-file browser preview and the native web bundle from `src/`.
