package com.zoooz.mobile.ui

import android.annotation.SuppressLint
import android.content.Context
import android.content.ContextWrapper
import android.content.pm.ActivityInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature

private fun Context.activity(): ComponentActivity = when (this) {
    is ComponentActivity -> this
    is ContextWrapper -> baseContext.activity()
    else -> error("No activity")
}

/** Shows a video over the whole screen, sideways, when the page asks for it. */
private class FullScreen(private val activity: ComponentActivity) : WebChromeClient() {
    private var video: View? = null
    private var closed: CustomViewCallback? = null
    private var orientation = 0

    val isOpen get() = video != null

    override fun onShowCustomView(view: View, callback: CustomViewCallback) {
        if (isOpen) return callback.onCustomViewHidden()
        video = view
        closed = callback
        orientation = activity.requestedOrientation
        view.setBackgroundColor(Color.BLACK)
        (activity.window.decorView as FrameLayout).addView(view, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        activity.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        bars { hide(WindowInsetsCompat.Type.systemBars()) }
    }

    override fun onHideCustomView() {
        val view = video ?: return
        video = null
        (activity.window.decorView as FrameLayout).removeView(view)
        activity.requestedOrientation = orientation
        bars { show(WindowInsetsCompat.Type.systemBars()) }
        closed?.onCustomViewHidden()
        closed = null
    }

    private fun bars(change: WindowInsetsControllerCompat.() -> Unit) {
        val controller = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.change()
    }

    // Without this Android draws a large grey play symbol while a video loads.
    override fun getDefaultVideoPoster(): Bitmap = Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888)
}

@SuppressLint("SetJavaScriptEnabled")
private fun youtubeView(activity: ComponentActivity, script: String, fullScreen: FullScreen) = WebView(activity).apply {
    layoutParams = FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT)
    setBackgroundColor(Color.BLACK)
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = true
    // The same name as Chrome. As a WebView, Google refuses signing in.
    settings.userAgentString = settings.userAgentString.replace("; wv", "").replace("Version/4.0 ", "")
    CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)

    val early = WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)
    if (early) WebViewCompat.addDocumentStartJavaScript(this, script, setOf("https://youtube.com", "https://*.youtube.com"))
    webChromeClient = fullScreen
    webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = !opensInPage(request.url.toString())

        // For phones whose WebView is too old for the line above. The script itself runs only once a page.
        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            if (!early) view.evaluateJavascript(script, null)
        }
    }
    loadUrl(YOUTUBE_HOME)
}

@Composable
actual fun YoutubePage(script: String, modifier: Modifier, onLeave: () -> Unit) {
    val activity = LocalContext.current.activity()
    val fullScreen = remember { FullScreen(activity) }
    val web = remember { youtubeView(activity, script, fullScreen) }
    AndroidView(factory = { web }, modifier = modifier)
    BackHandler {
        when {
            fullScreen.isOpen -> fullScreen.onHideCustomView()
            web.canGoBack() -> web.goBack()
            else -> onLeave()
        }
    }
    DisposableEffect(web) {
        // Nothing keeps playing behind another app.
        val watcher = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_STOP) web.onPause() else if (event == Lifecycle.Event.ON_START) web.onResume()
        }
        activity.lifecycle.addObserver(watcher)
        onDispose {
            activity.lifecycle.removeObserver(watcher)
            fullScreen.onHideCustomView()
            CookieManager.getInstance().flush()
            web.destroy()
        }
    }
}
