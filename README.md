# JPtv

An IPTV player for TVs. It plays your own M3U link or Xtream login and ships with no content.

| TV | Needs | Build it with |
|---|---|---|
| LG | webOS 6 or newer (2021 TVs) | `npm run package` |
| Android TV, Google TV | Android 6 or newer | `npm run build:android` |
| Samsung | Tizen 5.5 or newer (2020 TVs) | `npm run build:tizen` |

## Using it

| To do this | On the remote |
|---|---|
| Add or remove a favorite | Hold **OK** on a channel, movie or series |
| Pin a category to the top | Hold **OK** on the category, or press **Pin category** |
| Skip back or forward | **◀ ▶** while watching. In movies and series this moves the dot on the progress bar: press as often as you like, then **OK** to go there, or **Back** to stay |
| Remove something from Latest or Recently opened | Hold **OK** on it. In Latest you can also click its ✕ with the pointer |
| Change the time shift (5, 10, 15, 30 sec, 1, 2, 5 min) | Settings, then **Time shift**. On live TV also from the player |
| Change channel | **▲ ▼** while watching |
| Choose audio language or subtitles | **OK** while watching, then the subtitles or speaker button. They appear only when the stream has them |
| Next or previous episode | The buttons beside play. A series also moves on by itself, and offers **Next episode** near the end |
| Pick any episode while watching | The first button in the player opens the list of seasons and episodes |
| Search one section | Press the search button while in Live TV, Movies or Series. From Home it searches everything |
| Switch to Arabic or English | Settings, then **Language**. The search keyboard also has its own switch |
| Switch between dark and light | Settings, then **General**, then **Appearance** |
| Change the look: Classic, Press, Cinema, Royal or Aurora | Settings, **General**, **Theme** |
| Change the color of any theme: gold, red, blue or green | Settings, **General**, **Color**. Picking a theme first sets the color it was designed in |
| Reach the tabs in Aurora, which has them down the side | Press **Left** (**Right** in Arabic) |
| Change the keyboard letter size or playback time size | Settings, then **General** |
| Change subtitle size, color, position or alignment | Settings, then **Subtitles** |
| Come back from YouTube | Press **Back** three times quickly, hold it, or click the JPtv button at the top right |
| Hide the Favorites or YouTube tab | Settings, **General**, **Additional tabs** |
| Change the size of tabs, items or titles, make items tall or wide, or put titles under the pictures | Settings, then **Tabs, items, titles** |
| Show Live TV as a grid instead of the list with a preview | Settings, then **Tabs, items, titles**, then **Live TV channels**. The program guide in the list needs an Xtream login whose provider has one |
| Open the episode menu from the left instead | Settings, then **Player** |
| Blur behind the episode menu instead of a shadow | Settings, then **Player** |
| Delete saved pictures | Settings, then **General**, then **Clear image cache**. Otherwise pictures are downloaded once and kept |

The category list in Live TV, Movies and Series starts with **All**, **Favorites**, **Latest** (the last 20 you opened), then your pinned categories. Each playlist keeps its own.

Movies and Series have an **Order** button beside the title: A-Z, Z-A, Date ascending or Date descending (when the provider added them). Each section remembers its order. Choosing the same one again goes back to the provider's order. M3U playlists have no dates, so there it only offers A-Z and Z-A.

Live TV can only be rewound as far as the stream and the TV have kept it. Some channels don't allow it at all.

## Phones

The phone app for Android and iPhone is a separate app in [`mobile/`](mobile/README.md).

## Phone as a remote

The phone app can control the app on an **LG** or **Android TV** (not Samsung yet). Both need to be on the same Wi-Fi.

1. On the TV, open Settings, then **Phone remote**, and turn it on.
2. Point the phone's camera at the code on the TV and open the link. Or open the phone app's **TV remote** and type the address and 4-digit code the TV shows.

The phone then has the remote buttons or a mouse pointer, volume and channels, audio and subtitle choices, a search that plays on the TV, and a page for adding playlists to the TV. The TV only listens while the phone remote is turned on.

## Try it on your computer

```bash
npm install
npm run dev
```

Open http://localhost:5173. Arrows move, Enter is OK, Backspace is Back.
To try it without a subscription, add an Xtream login with server `localhost:5173/mock`, username `demo`, password `demo`.

To see every theme and color with demo data, keep that running and open the preview page, [design/themes.html](design/themes.html), at:

```
http://[::1]:5173/design/themes.html
```

The buttons at the top switch the theme, color, dark or light, language, page, item shape and title position. It uses the real app, so it always shows the current look. Open it at this address rather than `localhost`: the browser keeps the two apart, so the demo playlist doesn't replace your own.

## Install on an LG TV

On a Mac, do step 1 and then double-click **Install on LG TV.command**. It does the rest, and installs updates too. By hand:

1. On the TV, install **Developer Mode** from the LG Content Store, sign in with a free [LG developer account](https://webostv.developer.lge.com), and turn on **Dev Mode** and **Key Server**.
2. Register the TV once (name it `tv`; port `9922`, user `prisoner`, the IP shown on the TV):
   ```bash
   npx ares-setup-device
   ```
3. Get the key, typing the passphrase shown on the TV:
   ```bash
   npx ares-novacom --device tv --getkey
   ```
4. Build, install and start:
   ```bash
   npm run package
   npm run tv:install -- --device tv
   npm run tv:launch -- --device tv
   ```

`npm run tv:inspect -- --device tv` opens developer tools for the app running on the TV.

## Install on an Android TV or Google TV

1. Build the app. This needs [Android Studio](https://developer.android.com/studio) on your computer:
   ```bash
   npm run build:android
   ```
   The app is saved as `out/jptv-androidtv.apk`.
2. On the TV, open **Settings**, **System**, **About**, and press **Android TV OS build** 7 times. Then in **Developer options** turn on **USB debugging** (some TVs call it Network debugging).
3. Connect to the TV, using its IP address in place of `TV_IP`, and accept the question on the TV:
   ```bash
   ~/Library/Android/sdk/platform-tools/adb connect TV_IP:5555
   ```
4. Install:
   ```bash
   ~/Library/Android/sdk/platform-tools/adb install -r out/jptv-androidtv.apk
   ```

You can also copy the APK to a USB stick and open it with a file manager app on the TV.

This is a test build. Publishing on Google Play needs a signed release build.

## Install on a Samsung TV

On a Mac, do steps 1 to 3 and then double-click **Install on Samsung TV.command**. It does the rest, and installs updates too. By hand:

1. Install [Tizen Studio](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html) with the **TV Extensions** and **Samsung Certificate Extension**.
2. On the TV, open **Apps**, type `12345` on the remote, turn **Developer mode** on, enter your computer's IP address, and restart the TV.
3. In Tizen Studio, connect to the TV with **Device Manager**, then create a Samsung certificate in **Certificate Manager** (needs a free Samsung account).
4. Build the app:
   ```bash
   npm run build:tizen
   ```
5. Sign it, using your certificate's name in place of `PROFILE`:
   ```bash
   ~/tizen-studio/tools/ide/bin/tizen package -t wgt -s PROFILE -- dist-tizen
   ```
6. Install it, using the TV's name from Device Manager in place of `TV_NAME`:
   ```bash
   ~/tizen-studio/tools/ide/bin/tizen install -n JPtv.wgt -t TV_NAME -- dist-tizen
   ```

That certificate only works on your own TVs. Giving the app to other people means publishing it in Samsung's store.

## What differs between TVs

- Subtitles stored inside a movie or episode file are only available on LG. Subtitles that come with an HLS stream work on all three.
- The YouTube tab shows YouTube's TV site inside JPtv on LG and Android TV, with its ads taken out by `mobile/shared/src/commonMain/composeResources/files/youtube.js`. Samsung doesn't let an app change another site's page, so there the tab opens the TV's own YouTube app, which can show ads.
- Some video and audio formats play on one TV and not on another.

## For development

`npm test` runs the unit tests.

| Folder | What's in it |
|---|---|
| `src/sources` | Reading M3U playlists and talking to Xtream servers |
| `src/ui/theme.ts`, `src/themes.css` | The themes: their colors, and their shapes and layout |
| `src/store` | Favorites, latest, pins, resume positions, settings |
| `src/nav` | Remote-control focus |
| `src/player` | Choosing how to play a stream, skipping |
| `src/remote` | What a phone can ask the TV to do |
| `src/screens` | One file per screen |
| `src/platform` | What differs between TVs: remote buttons, closing the app |
| `webos` | LG app manifest and icons |
| `webos-service` | The small LG service that listens for the phone |
| `tizen` | Samsung app manifest and icon |
| `android` | The Android TV app, which shows the same screens |
| `dev` | Local test server, not included in the TV app |
