package com.zoooz.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.AudioManager;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/**
 * The Android TV app is the same web app as on LG and Samsung, shown full screen.
 * This class passes on the remote buttons a web page doesn't receive by itself, and listens
 * for the phone remote.
 */
public class MainActivity extends Activity {
    private FrameLayout screen;
    private WebView web;
    /** Lies over the app while it is open. */
    private volatile YoutubePage youtube;
    private volatile RemoteServer remote;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(11, 9, 6));

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        // The app is loaded from inside the package and has to reach whatever server the
        // viewer's playlist is on. Only our own page is ever shown (see the client below).
        settings.setAllowFileAccess(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Never open another page inside the app: it would get the same access.
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public Bitmap getDefaultVideoPoster() {
                // Without this, Android draws a large grey play symbol while a video loads.
                return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
            }
        });
        web.addJavascriptInterface(new Bridge(), "AndroidTv");

        screen = new FrameLayout(this);
        screen.addView(web);
        setContentView(screen);
        web.loadUrl("file:///android_asset/www/index.html");
        web.requestFocus();
    }

    /** What the web app can ask of Android. */
    private class Bridge {
        @JavascriptInterface
        public void exit() {
            runOnUiThread(MainActivity.this::finishAndRemoveTask);
        }

        /** Starts listening for phones. Answers with where they can reach this TV. */
        @JavascriptInterface
        public String startRemote() {
            try {
                synchronized (MainActivity.this) {
                    if (remote == null) remote = new RemoteServer(MainActivity.this::fromPhone);
                }
                return new JSONObject().put("address", RemoteServer.address()).put("port", remote.port()).toString();
            } catch (IOException | JSONException failed) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void stopRemote() {
            MainActivity.this.stopRemote();
        }

        @JavascriptInterface
        public void remoteReply(int id, String body) {
            RemoteServer server = remote;
            if (server != null) server.reply(id, body);
        }

        @JavascriptInterface
        public void openYoutube(String url) {
            runOnUiThread(() -> MainActivity.this.openYoutube(url));
        }

        @JavascriptInterface
        public boolean youtubeIsOpen() {
            return youtube != null;
        }

        @JavascriptInterface
        public void closeYoutube() {
            runOnUiThread(MainActivity.this::closeYoutube);
        }

        /** A button of the phone remote, for YouTube. */
        @JavascriptInterface
        public void youtubeKey(int webKeyCode) {
            runOnUiThread(() -> {
                if (youtube != null) youtube.press(webKeyCode);
            });
        }

        @JavascriptInterface
        public void volume(String change) {
            AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
            int direction = change.equals("up") ? AudioManager.ADJUST_RAISE
                    : change.equals("down") ? AudioManager.ADJUST_LOWER : AudioManager.ADJUST_TOGGLE_MUTE;
            audio.adjustStreamVolume(AudioManager.STREAM_MUSIC, direction, AudioManager.FLAG_SHOW_UI);
        }
    }

    private void openYoutube(String url) {
        if (youtube != null) return;
        youtube = new YoutubePage(this, url, this::closeYoutube);
        screen.addView(youtube.view);
        youtube.view.requestFocus();
        // Stops the channel preview, if one is playing underneath.
        web.onPause();
    }

    private void closeYoutube() {
        if (youtube == null) return;
        screen.removeView(youtube.view);
        youtube.close();
        youtube = null;
        web.onResume();
        web.requestFocus();
    }

    private void fromPhone(int id, String body) {
        runOnUiThread(() -> web.evaluateJavascript(
                "window.zooozRemote && window.zooozRemote(" + id + "," + JSONObject.quote(body) + ")", null));
    }

    private synchronized void stopRemote() {
        if (remote != null) remote.close();
        remote = null;
    }

    /** The key code the web app expects, or 0 for buttons the page receives by itself. */
    private static int webKeyCode(int androidKeyCode) {
        switch (androidKeyCode) {
            case KeyEvent.KEYCODE_BACK: return 461;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return 179;
            case KeyEvent.KEYCODE_MEDIA_PLAY: return 415;
            case KeyEvent.KEYCODE_MEDIA_PAUSE: return 19;
            case KeyEvent.KEYCODE_MEDIA_STOP: return 413;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return 417;
            case KeyEvent.KEYCODE_MEDIA_REWIND: return 412;
            case KeyEvent.KEYCODE_CHANNEL_UP: return 427;
            case KeyEvent.KEYCODE_CHANNEL_DOWN: return 428;
            default: return 0;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (youtube != null) return super.dispatchKeyEvent(YoutubePage.translate(event));
        int code = webKeyCode(event.getKeyCode());
        if (code == 0) return super.dispatchKeyEvent(event);
        String type = event.getAction() == KeyEvent.ACTION_DOWN ? "keydown" : "keyup";
        web.evaluateJavascript(
                "window.dispatchEvent(new KeyboardEvent('" + type + "',{keyCode:" + code
                        + ",repeat:" + (event.getRepeatCount() > 0) + "}))",
                null);
        return true;
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    @Override
    protected void onPause() {
        // Stops the video when the viewer goes to the TV's home screen.
        web.onPause();
        if (youtube != null) youtube.view.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (youtube != null) youtube.view.onResume();
        else web.onResume();
    }

    @Override
    protected void onDestroy() {
        stopRemote();
        closeYoutube();
        web.destroy();
        super.onDestroy();
    }
}
