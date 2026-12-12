/** Search the TV's playlist from the phone. Play starts it on the TV. */
package com.zoooz.mobile.ui.remote

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.TvChannels
import com.zoooz.mobile.data.TvError
import com.zoooz.mobile.data.TvTitle
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.ui.Icons
import com.zoooz.mobile.ui.LocalPalette
import com.zoooz.mobile.ui.Message
import com.zoooz.mobile.ui.t
import kotlinx.coroutines.delay

@Composable
fun TvSearchTab(tv: Tv) {
    val colors = LocalPalette.current
    val focus = LocalFocusManager.current
    var query by rememberSaveable { mutableStateOf("") }
    var channels by remember { mutableStateOf<TvChannels?>(null) }
    var results by remember { mutableStateOf<List<TvTitle>?>(null) }
    var searching by remember { mutableStateOf(false) }
    var started by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(tv.client, started) {
        try {
            channels = tv.client.channels()
        } catch (e: TvError) {
            tv.report(e)
        }
    }
    // Waits for a pause in typing before asking the TV.
    LaunchedEffect(query) {
        results = null
        if (query.isBlank()) return@LaunchedEffect
        searching = true
        delay(500)
        try {
            results = tv.client.search(query.trim())
        } catch (e: TvError) {
            tv.report(e)
        } finally {
            searching = false
        }
    }
    LaunchedEffect(started) {
        if (started != null) {
            delay(3000)
            started = null
        }
    }

    // Not named `play`: inside `send` that would hide the TV's own `play` and call itself forever.
    fun startOnTv(title: TvTitle) {
        focus.clearFocus()
        tv.send {
            play(title)
            started = title.name
        }
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        LazyColumn(Modifier.weight(1f).fillMaxWidth(), contentPadding = PaddingValues(horizontal = 18.dp)) {
            val found = results
            if (query.isBlank()) {
                val saved = channels ?: return@LazyColumn
                if (saved.recent.isEmpty() && saved.favorites.isEmpty()) item { Message(t(Word.NO_CHANNELS_YET)) }
                if (saved.recent.isNotEmpty()) item { Header(t(Word.RECENT_CHANNELS)) }
                items(saved.recent, key = { "recent ${it.id}" }) { TitleRow(it, ::startOnTv) }
                if (saved.favorites.isNotEmpty()) item { Header(t(Word.FAVORITE_CHANNELS)) }
                items(saved.favorites, key = { "favorite ${it.id}" }) { TitleRow(it, ::startOnTv) }
            } else if (found != null) {
                if (found.isEmpty()) item { Message(t(Word.NOTHING_FOUND, "query" to query)) }
                items(found, key = { "${it.kind} ${it.id}" }) { TitleRow(it, ::startOnTv) }
            } else if (searching) {
                item { Box(Modifier.fillMaxWidth().padding(32.dp), Alignment.Center) { CircularProgressIndicator() } }
            }
        }
        started?.let {
            Text(t(Word.PLAYING_ON_TV, "name" to it), Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 6.dp), color = colors.accent, fontSize = 13.sp, maxLines = 1)
        }
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                query,
                { query = it },
                Modifier.weight(1f),
                placeholder = { Text(t(Word.TYPE_TITLE)) },
                leadingIcon = { Icon(Icons.search, null, Modifier.size(20.dp)) },
                singleLine = true,
                shape = CircleShape,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { focus.clearFocus() }),
            )
        }
    }
}

@Composable
private fun Header(text: String) {
    Text(text, Modifier.padding(top = 10.dp, bottom = 4.dp), color = LocalPalette.current.muted, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
}

@Composable
private fun TitleRow(title: TvTitle, onPlay: (TvTitle) -> Unit) {
    val colors = LocalPalette.current
    Row(Modifier.fillMaxWidth().clickable { onPlay(title) }.padding(vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.size(48.dp, 36.dp).clip(RoundedCornerShape(9.dp)).background(colors.panel), Alignment.Center) {
            val letters = title.name.split(' ').filter { it.isNotEmpty() }.take(2).joinToString("") { it.take(1) }.uppercase()
            Text(letters, color = colors.accent, fontSize = 13.sp, fontWeight = FontWeight.ExtraBold)
        }
        Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
            Text(title.name, fontSize = 15.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            val kind = t(
                when (title.kind) {
                    "live" -> Word.LIVE_TV
                    "movie" -> Word.MOVIES
                    else -> Word.SERIES
                },
            )
            Text(listOf(title.group, kind).filter { it.isNotEmpty() }.joinToString(" · "), color = colors.muted, fontSize = 12.sp, maxLines = 1)
        }
        Box(Modifier.clip(RoundedCornerShape(11.dp)).background(colors.panel).padding(horizontal = 17.dp, vertical = 9.dp), Alignment.Center) {
            Text(t(Word.PLAY), color = colors.accent, fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
        }
    }
}
