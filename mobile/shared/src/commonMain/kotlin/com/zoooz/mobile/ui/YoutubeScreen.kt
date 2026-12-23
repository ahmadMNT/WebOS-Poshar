package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.ui.Modifier
import com.zoooz.mobile.res.Res

const val YOUTUBE_HOME = "https://m.youtube.com/"

/** Schemes a page may open here. Others, such as YouTube's "open in app" links, are ignored. */
fun opensInPage(url: String) = url.startsWith("https://") || url.startsWith("http://") || url.startsWith("about:") || url.startsWith("blob:")

/**
 * YouTube's own website. [script] runs in it before the page does and takes the ads out.
 * Leaving the screen stops whatever was playing. [onLeave] is for Back when there is no earlier page.
 */
@Composable
expect fun YoutubePage(script: String, modifier: Modifier, onLeave: () -> Unit)

@Composable
fun YoutubeScreen(app: AppState) {
    val script by produceState<String?>(null) { value = Res.readBytes("files/youtube.js").decodeToString() }
    // Never without the script: the first page would come with its ads.
    script?.let { YoutubePage(it, Modifier.fillMaxSize()) { app.tab = Tab.HOME } }
}
