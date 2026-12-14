# Pathwise for Android phones and Wear OS watches

Two apps in one Gradle project. Both use the package name `me.aaravgupta.pathwise`, so they publish under one Google Play listing.

- **phone/** shows the Pathwise website (`https://pathwise.aaravgupta.me/app/`) full screen. Sign-in, grades and notes work exactly like the site.
- **wear/** is a native watch app with a GPA ring, the class you're in or the next one, this period's grades (tap a class to see every assignment by category), newest grades and today's classes.
  - **Tiles** (long-press the watch face's tile strip, or Galaxy Wearable → Tiles): *GPA*, *Class grades*, *Newest grades*, and *Pathwise*, which shows all three and moves to the next on each tap.
  - "Newest" means the watch first saw that score (or saw it change) in a sync, so a grade just entered for an old test still shows first.
  - **Pairing:** the watch shows a 6-digit code. On the phone, open Pathwise → Settings → Connect a watch and type the code. Nobody types a password on the watch.
  - **Staying signed in:** each sync renews the watch's sign-in for 30 days, and a background job syncs every 4 hours. The watch only signs out if Genesis stops accepting the login, for example after a password change.

Both apps are plain Java. The phone app uses no libraries; the watch app uses only the AndroidX Tiles libraries.

## Build

Requires the Android SDK (platform 36.1) and JDK 17+. `local.properties` points at the SDK.

```
./gradlew assembleDebug     # phone/build/outputs/apk/debug, wear/build/outputs/apk/debug
./gradlew bundleRelease     # phone/build/outputs/bundle/release, wear/build/outputs/bundle/release
```

## Publish on Google Play

1. **Create an upload key once, and keep it safe.** Losing it means asking Google to reset it.
   `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. **Create `android/keystore.properties`.** It is ignored by git and must never be committed.
   ```
   storeFile=C:/path/to/upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```
3. **Build the bundles:** `./gradlew bundleRelease`. They're signed with the upload key.
4. **Create the app in Play Console** (developer account, one-time $25).
   - Privacy policy URL: `https://pathwise.aaravgupta.me/privacy`
   - Data safety, matching that page:
     - Collected: app activity (user content: notes and plans), plus your account sign-in (Genesis username and password, encrypted).
     - Not shared, no ads, deletion available in Settings.
5. **Upload the phone bundle:** `phone-release.aab` goes to a testing track first, then Production.
6. **Upload the watch bundle:** under Setup → Advanced settings → Form factors, add **Wear OS**. Then upload `wear-release.aab` to the Wear OS release track. It needs a few watch screenshots.
7. **Optional: open site links in the app.** Play Console → App integrity lists the **app signing key SHA-256**. Put it in `public/.well-known/assetlinks.json`:
   ```json
   [{"relation":["delegate_permission/common.handle_all_urls"],
     "target":{"namespace":"android_app","package_name":"me.aaravgupta.pathwise",
     "sha256_cert_fingerprints":["AA:BB:..."]}}]
   ```

For each update, raise `versionCode` in `phone/build.gradle` and `wear/build.gradle`. The watch's must stay different from the phone's.

## Not yet done

- The watch app hasn't been run on a watch or an emulator. This PC has no Wear OS system image.
- The phone app hasn't been run on a device.
