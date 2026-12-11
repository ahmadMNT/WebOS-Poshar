package com.zoooz.mobile

import androidx.compose.runtime.Composable
import com.zoooz.mobile.player.VideoPlayer

/** What each phone system has to provide. */
interface Platform {
    fun readSaved(): String?
    fun writeSaved(text: String)
    fun createPlayer(): VideoPlayer
}

/** Android's Back button or gesture. iPhones have none, so screens also show a back button. */
@Composable
expect fun SystemBack(enabled: Boolean, onBack: () -> Unit)
