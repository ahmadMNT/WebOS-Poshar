package com.zoooz.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.view.KeyEvent;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.HashSet;

/**
 * YouTube's TV site, with youtube.js running in it to take the ads out. A separate page from the
 * app's own, so a website never gets the access the app has.
 */
class YoutubePage {
    final WebView view;

    @SuppressLint("SetJavaScriptEnabled")
    YoutubePage(Activity activity, String url, Runnable onClose) {
        String script = script(activity);
        view = new WebView(activity);
        view.setBackgroundColor(Color.BLACK);

        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setAllowFileAccess(false);
        // YouTube shows its TV site only to browsers that say they are on a TV.
        settings.setUserAgentString(
                settings.getUserAgentString().replaceFirst("\\([^)]*\\)", "(Linux; Android 12; SMART-TV)").replace("Version/4.0 ", ""));
        CookieManager.getInstance().setAcceptThirdPartyCookies(view, true);

        view.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void close() {
                activity.runOnUiThread(onClose);
            }
        }, "JptvShell");

        boolean early = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT);
        if (early) {
            WebViewCompat.addDocumentStartJavaScript(view, script,
                    new HashSet<>(Arrays.asList("https://youtube.com", "https://*.youtube.com")));
        }
        view.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView page, WebResourceRequest request) {
                return !"https".equals(request.getUrl().getScheme());
            }

            @Override
            public void onPageStarted(WebView page, String address, Bitmap icon) {
                // For TVs too old for the line above. The script itself runs only once a page.
                if (!early) page.evaluateJavascript(script, null);
            }
        });
        view.setWebChromeClient(new WebChromeClient() {
            @Override
            public Bitmap getDefaultVideoPoster() {
                return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888);
            }
        });
        view.loadUrl(url);
    }

    void close() {
        CookieManager.getInstance().flush();
        view.destroy();
    }

    /** The site knows a keyboard's Escape and Enter, not a remote's Back and OK. */
    static KeyEvent translate(KeyEvent event) {
        int code;
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_BACK: code = KeyEvent.KEYCODE_ESCAPE; break;
            case KeyEvent.KEYCODE_DPAD_CENTER: code = KeyEvent.KEYCODE_ENTER; break;
            default: return event;
        }
        return new KeyEvent(event.getDownTime(), event.getEventTime(), event.getAction(), code, event.getRepeatCount());
    }

    /** Presses a button, given by the code the web app uses for it. */
    void press(int webKeyCode) {
        int code;
        switch (webKeyCode) {
            case 37: code = KeyEvent.KEYCODE_DPAD_LEFT; break;
            case 38: code = KeyEvent.KEYCODE_DPAD_UP; break;
            case 39: code = KeyEvent.KEYCODE_DPAD_RIGHT; break;
            case 40: code = KeyEvent.KEYCODE_DPAD_DOWN; break;
            case 13: code = KeyEvent.KEYCODE_ENTER; break;
            case 461: code = KeyEvent.KEYCODE_ESCAPE; break;
            case 179: code = KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE; break;
            default: return;
        }
        view.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, code));
        view.dispatchKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, code));
    }

    private static String script(Activity activity) {
        try (InputStream in = activity.getAssets().open("www/youtube.js")) {
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            byte[] part = new byte[8192];
            for (int n = in.read(part); n > 0; n = in.read(part)) text.write(part, 0, n);
            return text.toString("UTF-8");
        } catch (IOException missing) {
            throw new IllegalStateException("youtube.js is missing from the app", missing);
        }
    }
}
