# ZOoOZ

An IPTV player for LG TVs (webOS 6 and newer). It plays your own M3U link or Xtream login and ships with no content.

## Using it

| To do this | On the remote |
|---|---|
| Add or remove a favorite | Hold **OK** on a channel, movie or series |
| Pin a category to the top | Hold **OK** on the category, or press **Pin category** |
| Skip back or forward | **◀ ▶** while watching. In movies and series you can also select the progress bar |
| Remove something from Latest | Open **Latest** and hold **OK** on it |
| Change the time shift (5, 10, 15, 30 sec, 1, 2, 5 min) | Settings, then **Time shift**. On live TV also from the player |
| Change channel | **▲ ▼** while watching |
| Choose audio language or subtitles | **OK** while watching, then the subtitles or speaker button. They appear only when the stream has them |
| Next or previous episode | The buttons beside play. A series also moves on by itself, and offers **Next episode** near the end |
| Pick any episode while watching | The first button in the player opens the list of seasons and episodes |
| Search one section | Press the search button while in Live TV, Movies or Series. From Home it searches everything |
| Switch to Arabic or English | Settings, then **Language**. The search keyboard also has its own switch |
| Change the app color, keyboard letter size or playback time size | Settings, then **General** |
| Change subtitle size, color, position or alignment | Settings, then **Subtitles** |
| Open the episode menu from the left instead | Settings, then **Player** |
| Blur behind the episode menu instead of a shadow | Settings, then **Player** |
| Delete saved pictures | Settings, then **General**, then **Clear image cache**. Otherwise pictures are downloaded once and kept |

The category list in Live TV, Movies and Series starts with **All**, **Favorites**, **Latest** (the last 20 you opened), then your pinned categories. Each playlist keeps its own.

Live TV can only be rewound as far as the stream and the TV have kept it. Some channels don't allow it at all.

## Try it on your computer

```bash
npm install
npm run dev
```

Open http://localhost:5173. Arrows move, Enter is OK, Backspace is Back.
To try it without a subscription, add an Xtream login with server `localhost:5173/mock`, username `demo`, password `demo`.

## Install on your TV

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

## For development

`npm test` runs the unit tests.

| Folder | What's in it |
|---|---|
| `src/sources` | Reading M3U playlists and talking to Xtream servers |
| `src/store` | Favorites, latest, pins, resume positions, settings |
| `src/nav` | Remote-control focus |
| `src/player` | Choosing how to play a stream, skipping |
| `src/screens` | One file per screen |
| `webos` | TV app manifest and icons |
| `dev` | Local test server, not included in the TV app |
