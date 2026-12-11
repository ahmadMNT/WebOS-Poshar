# ZOoOZ for phones

The phone version of ZOoOZ, for Android (7 and newer) and iPhone (iOS 16 and newer), written with Compose Multiplatform. Both share the same screens and logic.

## In the player

| To do this | Do this |
|---|---|
| Show or hide the controls | Tap |
| Skip forward or back | Double-tap the right or left side |
| Play at 2× speed | Press and hold; let go to return to normal |
| Change brightness | Slide up or down |
| Keep watching in a small window | Go to your phone's home screen, or press the picture-in-picture button |

Elsewhere, press and hold a title to favorite it, and press and hold a category to pin it.

## Run it on Android

Needs [Android Studio](https://developer.android.com/studio). Open the `mobile` folder in it and press Run, or build the file from a terminal:

```bash
cd mobile && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew :androidApp:assembleDebug
```

The app is saved as `mobile/androidApp/build/outputs/apk/debug/androidApp-debug.apk`. Copy it to a phone and open it to install.

## Run it on iPhone

Needs Xcode and Android Studio (for Java).

1. Open `mobile/iosApp/iosApp.xcodeproj` in Xcode.
2. Pick a simulator and press Run. For a real iPhone, first choose your team under **Signing & Capabilities**.

## Video formats

Android plays HLS, MPEG-TS, MP4 and MKV. iPhone uses Apple's player, which plays HLS and MP4 but **not MKV or raw TS** files.

## Tests

```bash
cd mobile && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew :shared:testAndroidHostTest :shared:iosSimulatorArm64Test
```

To try the app without a subscription, run `npm run dev` in the project folder and add an Xtream login with server `localhost:5173/mock`, username `demo`, password `demo`. On an Android emulator or phone connected by USB, first run `adb reverse tcp:5173 tcp:5173`.

## Folders

| Folder | What's in it |
|---|---|
| `shared/src/commonMain` | All screens, the player controls, playlists and saved data |
| `shared/src/androidMain` | Android's video player, brightness and picture in picture |
| `shared/src/iosMain` | The same for iPhone |
| `androidApp`, `iosApp` | The two thin apps that show the shared screens |
