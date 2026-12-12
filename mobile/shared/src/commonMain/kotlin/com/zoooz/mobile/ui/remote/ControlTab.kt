/** The Remote tab: buttons like a TV remote, or the phone as a touchpad. */
package com.zoooz.mobile.ui.remote

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.TvError
import com.zoooz.mobile.data.TvPlaying
import com.zoooz.mobile.data.TvTrack
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.ui.Icons
import com.zoooz.mobile.ui.LocalPalette
import com.zoooz.mobile.ui.t
import kotlinx.coroutines.delay
import kotlin.math.abs

/** How far the TV pointer travels for each step of the finger. */
private const val POINTER_SPEED = 3.5f

@Composable
fun ControlTab(tv: Tv, playing: TvPlaying?) {
    var mouse by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Segments(
            listOf(Segment(t(Word.CONTROL), Icons.dpad), Segment(t(Word.MOUSE), Icons.pointer)),
            if (mouse) 1 else 0,
            { mouse = it == 1 },
            Modifier.padding(bottom = 12.dp),
            strong = true,
        )
        // A remote has the same layout in every language.
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            if (mouse) MousePad(tv, playing) else Buttons(tv, playing)
        }
    }
}

@Composable
private fun Buttons(tv: Tv, playing: TvPlaying?) {
    val colors = LocalPalette.current
    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 8.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        NowPlaying(tv, playing)
        Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
            listOf("live" to Word.LIVE_TV, "movies" to Word.MOVIES, "series" to Word.SERIES, "favorites" to Word.FAVORITES)
                .forEach { (section, word) -> Key(t(word), { tv.send { section(section) } }) }
        }
        Box(
            Modifier.align(Alignment.CenterHorizontally).size(200.dp).clip(CircleShape).background(colors.panel)
                .border(1.dp, colors.line, CircleShape),
        ) {
            Arrow(tv, "up", Icons.up, Modifier.align(Alignment.TopCenter))
            Arrow(tv, "down", Icons.down, Modifier.align(Alignment.BottomCenter))
            Arrow(tv, "left", Icons.back, Modifier.align(Alignment.CenterStart))
            Arrow(tv, "right", Icons.right, Modifier.align(Alignment.CenterEnd))
            val haptic = LocalHapticFeedback.current
            Box(
                Modifier.align(Alignment.Center).size(92.dp).clip(CircleShape).background(colors.highlight).clickable {
                    haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    tv.send { key("ok") }
                },
                Alignment.Center,
            ) {
                Text("OK", color = colors.ink, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Key(t(Word.BACK), { tv.send { key("back") } }, Icons.undo)
            Key(t(if (playing?.paused == true) Word.PLAY else Word.PAUSE), { tv.send { key("playpause") } }, if (playing?.paused == true) Icons.play else Icons.pause)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Rocker(t(Word.VOLUME), "+", "−", { tv.send { volume("up") } }, { tv.send { volume("down") } })
            Column(
                Modifier.weight(1f).height(72.dp).clip(RoundedCornerShape(18.dp)).background(colors.panel).clickable { tv.send { volume("mute") } },
                Arrangement.Center,
                Alignment.CenterHorizontally,
            ) {
                Icon(Icons.mute, null, Modifier.size(22.dp))
                Text(t(Word.MUTE), Modifier.padding(top = 4.dp), fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            Rocker(t(Word.CHANNEL), "▲", "▼", { tv.send { key("channelUp") } }, { tv.send { key("channelDown") } })
        }
    }
}

@Composable
private fun NowPlaying(tv: Tv, playing: TvPlaying?) {
    val colors = LocalPalette.current
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.panel).padding(12.dp)) {
        if (playing == null) {
            Text(t(Word.NOTHING_PLAYING), color = colors.muted, fontSize = 14.sp)
            return@Column
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (playing.live) {
                Text(
                    t(Word.LIVE_TAG),
                    Modifier.padding(end = 8.dp).clip(RoundedCornerShape(6.dp)).background(Color(0xFFD6293C)).padding(horizontal = 7.dp, vertical = 2.dp),
                    color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold,
                )
            }
            Text(playing.title, fontWeight = FontWeight.Bold, fontSize = 16.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
        if (playing.subtitle.isNotEmpty()) Text(playing.subtitle, color = colors.muted, fontSize = 13.sp)
        Row(Modifier.padding(top = 9.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            TrackPicker(t(Word.AUDIO), playing.audio, off = false) { id -> tv.send { track("audio", id) } }
            TrackPicker(t(Word.SUBTITLES), playing.subtitles, off = true) { id -> tv.send { track("subtitles", id) } }
        }
    }
}

@Composable
private fun RowScope.TrackPicker(label: String, tracks: List<TvTrack>, off: Boolean, onPick: (Int?) -> Unit) {
    val colors = LocalPalette.current
    var open by remember { mutableStateOf(false) }
    val chosen = tracks.firstOrNull { it.selected }
    val usable = if (off) tracks.isNotEmpty() else tracks.size > 1
    Box(Modifier.weight(1f)) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(11.dp)).background(colors.bg)
                .clickable(enabled = usable) { open = true }.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(Modifier.weight(1f)) {
                Text(label, color = colors.muted, fontSize = 11.sp)
                Text(chosen?.label ?: if (off) t(Word.OFF) else "—", fontSize = 14.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            if (usable) Icon(Icons.down, null, Modifier.size(16.dp))
        }
        DropdownMenu(open, { open = false }) {
            if (off) DropdownMenuItem({ Text(t(Word.OFF)) }, { open = false; onPick(null) })
            tracks.forEach { track ->
                DropdownMenuItem(
                    { Text(track.label, fontWeight = if (track.selected) FontWeight.Bold else FontWeight.Normal) },
                    { open = false; onPick(track.id) },
                )
            }
        }
    }
}

@Composable
private fun RowScope.Key(label: String, onClick: () -> Unit, icon: ImageVector? = null) {
    val colors = LocalPalette.current
    val haptic = LocalHapticFeedback.current
    Row(
        Modifier.weight(1f).height(48.dp).clip(RoundedCornerShape(14.dp)).background(colors.panel)
            .clickable {
                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                onClick()
            },
        Arrangement.Center,
        Alignment.CenterVertically,
    ) {
        if (icon != null) Icon(icon, null, Modifier.padding(end = 7.dp).size(19.dp))
        Text(label, fontSize = 13.5.sp, fontWeight = FontWeight.Bold, maxLines = 1)
    }
}

@Composable
private fun Arrow(tv: Tv, key: String, icon: ImageVector, modifier: Modifier) {
    val haptic = LocalHapticFeedback.current
    Box(
        modifier.size(60.dp).clip(CircleShape).clickable(onClickLabel = key) {
            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
            tv.send { key(key) }
        },
        Alignment.Center,
    ) {
        Icon(icon, key, Modifier.size(32.dp), tint = LocalPalette.current.accent)
    }
}

/** Two buttons stacked with a name between them. */
@Composable
private fun RowScope.Rocker(name: String, up: String, down: String, onUp: () -> Unit, onDown: () -> Unit) {
    val colors = LocalPalette.current
    Column(
        Modifier.weight(1f).clip(RoundedCornerShape(18.dp)).border(1.dp, colors.line, RoundedCornerShape(18.dp)),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        @Composable
        fun Half(symbol: String, onClick: () -> Unit) {
            Box(Modifier.fillMaxWidth().height(40.dp).clickable(onClickLabel = "$name $symbol", onClick = onClick), Alignment.Center) {
                Text(symbol, fontSize = if (symbol == "+" || symbol == "−") 24.sp else 15.sp)
            }
        }
        Half(up, onUp)
        Text(name, Modifier.fillMaxWidth().background(colors.panel).padding(vertical = 3.dp), color = colors.muted, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, textAlign = TextAlign.Center)
        Half(down, onDown)
    }
}

/** What the finger has done since the TV was last told. */
private class Movement {
    var x = 0f
    var y = 0f
    var scroll = 0f
}

@Composable
private fun MousePad(tv: Tv, playing: TvPlaying?) {
    val colors = LocalPalette.current
    val haptic = LocalHapticFeedback.current
    val movement = remember { Movement() }
    val current by rememberUpdatedState(tv)

    // Sends movement one message at a time: whatever piles up while one travels goes in the next.
    LaunchedEffect(tv.client) {
        while (true) {
            val x = movement.x
            val y = movement.y
            val scroll = movement.scroll
            try {
                if (x != 0f || y != 0f) {
                    movement.x = 0f
                    movement.y = 0f
                    tv.client.pointer("move", x, y)
                } else if (abs(scroll) >= 40f) {
                    movement.scroll = 0f
                    tv.client.pointer("scroll", dy = scroll)
                } else {
                    delay(15)
                }
            } catch (e: TvError) {
                current.report(e)
                delay(1000)
            }
        }
    }

    Column(Modifier.fillMaxSize().padding(bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
        Row(Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(colors.panel)) {
            Box(
                Modifier.weight(1f).fillMaxHeight()
                    .pointerInput(Unit) {
                        detectTapGestures(
                            onTap = { current.send { pointer("click") } },
                            onLongPress = {
                                haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                                current.send { pointer("hold") }
                            },
                        )
                    }
                    .pointerInput(Unit) {
                        detectDragGestures { change, drag ->
                            change.consume()
                            movement.x += drag.x / density * POINTER_SPEED
                            movement.y += drag.y / density * POINTER_SPEED
                        }
                    },
                Alignment.Center,
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(16.dp)) {
                    Icon(Icons.pointer, null, Modifier.size(44.dp), tint = colors.accent)
                    Text(t(Word.TOUCHPAD), Modifier.padding(top = 12.dp), fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                    Text(t(Word.TOUCHPAD_HINT), Modifier.padding(top = 5.dp), color = colors.muted, fontSize = 13.sp, textAlign = TextAlign.Center)
                }
            }
            ScrollStrip(movement)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Key(t(Word.BACK), { tv.send { key("back") } }, Icons.undo)
            Key(t(Word.HOME), { tv.send { section("home") } }, Icons.home)
            Key(t(if (playing?.paused == true) Word.PLAY else Word.PAUSE), { tv.send { key("playpause") } }, if (playing?.paused == true) Icons.play else Icons.pause)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Key(t(Word.VOLUME_DOWN), { tv.send { volume("down") } })
            Key(t(Word.MUTE), { tv.send { volume("mute") } }, Icons.mute)
            Key(t(Word.VOLUME_UP), { tv.send { volume("up") } })
        }
    }
}

/** Slide up or down here to scroll the TV, like on a laptop. */
@Composable
private fun ScrollStrip(movement: Movement) {
    val colors = LocalPalette.current
    Column(
        Modifier.padding(10.dp).width(48.dp).fillMaxHeight().clip(RoundedCornerShape(16.dp)).background(colors.bg)
            .pointerInput(Unit) {
                detectDragGestures { change, drag ->
                    change.consume()
                    movement.scroll -= drag.y / density * 2f
                }
            }
            .padding(vertical = 14.dp),
        Arrangement.SpaceBetween,
        Alignment.CenterHorizontally,
    ) {
        Icon(Icons.up, null, Modifier.size(22.dp), tint = colors.accent)
        // A track between the arrows shows this is for sliding.
        Box(Modifier.weight(1f).padding(vertical = 14.dp).width(4.dp).clip(CircleShape).background(colors.line))
        Icon(Icons.down, null, Modifier.size(22.dp), tint = colors.accent)
    }
}
