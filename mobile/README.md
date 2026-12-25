# JPtv for phones

The phone version of JPtv, for Android (7 and newer) and iPhone and iPad (iOS 16 and newer), written with Compose Multiplatform. Both share the same screens and logic.

## In the player

| To do this | Do this |
|---|---|
| Show or hide the controls | Tap |
| Skip forward or back | Double-tap the right or left side |
| Play at 2× speed | Press and hold; let go to return to normal |
| Change brightness | Slide up or down |
| Keep watching in a small window | Go to your phone's home screen, or press the picture-in-picture button |

Elsewhere, press and hold a title to favorite it, and press and hold a category to pin it. In **Recently opened** and **Latest**, press and hold takes the title out of the list.

In Movies and Series, the button at the end of the categories sets the order: A-Z, Z-A, Date ascending or Date descending. Choosing the same one again goes back to the provider's order.

The theme (Classic, Press, Cinema, Royal or Aurora) and its color (gold, red, blue or green) are in Settings, the same as on the TV. They live in `shared/src/commonMain/kotlin/com/zoooz/mobile/ui/Theme.kt`.

Tab size, item size and shape (tall or wide), title size and position (on or under the picture), and whether Live TV is a list or a grid are in Settings.

The **YouTube** tab is YouTube's own website with its ads taken out. The script that does it (`shared/src/commonMain/composeResources/files/youtube.js`) is shared with the TV app and will need updating when YouTube changes its pages. Hide the tab in Settings, **Additional tabs**, where Favorites can be hidden too.

## TV remote

The remote button at the top of Home turns the phone into a remote for JPtv on an LG or Android TV on the same Wi-Fi. On the TV, open Settings, then **Phone remote**, and scan the code with the phone's camera.

| Tab | What it does |
|---|---|
| Remote | **Control**: arrows, OK, Back, volume, channels, audio and subtitles. **Mouse**: slide to move a pointer on the TV, tap to click, press and hold to favorite |
| Search | Recent and favorite channels, and search. **Play** starts it on the TV |
| Setup | Add or remove the TV's playlists, typing on the phone |

## Adding a login without typing

On the Xtream login form, the M3U form and the remote's **Setup** tab, **Scan the QR code** fills the form from a code. The code can hold the provider's link (a `player_api.php` or `get.php` link with the username and password in it), or lines such as `host: ...`, `username: ...`, `password: ...`. Any QR code maker works.

## Run it on Android

Needs [Android Studio](https://developer.android.com/studio). Open the `mobile` folder in it and press Run, or build the file from a terminal:

```bash
cd mobile && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ./gradlew :androidApp:assembleDebug
```

The app is saved as `mobile/androidApp/build/outputs/apk/debug/androidApp-debug.apk`. Copy it to a phone and open it to install.

## Run it on iPhone and iPad

Needs Xcode and Android Studio (for Java).

1. Run `pod install` once in `mobile/iosApp`, then open `mobile/iosApp/iosApp.xcworkspace` (not the `.xcodeproj`) in Xcode. The pods bring in VLC.
2. Pick a simulator and press Run. For a real iPhone, first choose your team under **Signing & Capabilities**.

## Video formats

Android plays HLS, MPEG-TS, MP4 and MKV. iPhone and iPad use Apple's player for HLS and MP4, and VLC for MKV, AVI and raw TS. Both can shrink into the picture-in-picture window.

## Tablets

On a screen 600 dp wide or more the layout adapts: bigger home banner and cards, more posters per row. When held sideways (900 dp or more) the tabs move to a side bar, Movies and Series get a category list on the left, and the detail page puts the poster beside the info. Forms and settings stay a readable width. Tablets rotate freely; phones stay upright, and the player is always sideways.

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
