/**
 * Full-screen video.
 *
 * Touch: tap shows or hides the controls, double-tap a side skips, press and hold plays at 2×,
 * slide up or down changes the brightness.
 *
 * Movies and series have a progress bar and these buttons: episodes, restart, previous, play/pause,
 * next, subtitles, audio. A series moves on to the next episode by itself.
 * Live TV has previous and next channel.
 */
package com.zoooz.mobile.player

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.SystemBack
import com.zoooz.mobile.data.Episode
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.addLatest
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.data.resumePosition
import com.zoooz.mobile.data.saveProgress
import com.zoooz.mobile.data.toggleFavorite
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.text.episodeTitle
import com.zoooz.mobile.ui.LocalLanguage
import com.zoooz.mobile.ui.AppState
import com.zoooz.mobile.ui.BackButton
import com.zoooz.mobile.ui.Chip
import com.zoooz.mobile.ui.EpisodeRow
import com.zoooz.mobile.ui.GoldButton
import com.zoooz.mobile.ui.Icons
import com.zoooz.mobile.ui.LocalPalette
import com.zoooz.mobile.ui.RoundButton
import com.zoooz.mobile.ui.Screen
import com.zoooz.mobile.ui.t
import kotlin.math.roundToInt
import kotlinx.coroutines.delay

private const val HIDE_AFTER = 4000L
private const val GIVE_UP_AFTER = 20_000

private enum class Choosing { AUDIO, SUBTITLES }

private data class Skipped(val forward: Boolean, val seconds: Int)

@Composable
fun PlayerScreen(app: AppState, start: Screen.Playing) {
    var item by remember(start) { mutableStateOf(start.item) }
    var episode by remember(start) { mutableStateOf(start.episode) }
    val player = remember(start) { app.platform.createPlayer() }
    val brightness = rememberBrightness()
    PlayerWindow()

    var attempt by remember { mutableStateOf(0) }
    var retries by remember { mutableStateOf(0) }
    var failed by remember { mutableStateOf(false) }

    fun save() {
        val now = player.state
        if (item.kind != Kind.LIVE && now.ready && now.position > 0 && now.duration > 0) {
            app.store.updateSaved { saveProgress(episode?.id ?: item.id, now.position, now.duration) }
        }
    }
    DisposableEffect(player) {
        onDispose {
            save()
            player.release()
        }
    }

    val episodes = start.episodes
    val index = episodes.indexOfFirst { it.id == episode?.id }
    val previousEpisode = if (index > 0) episodes[index - 1] else null
    val nextEpisode = if (index >= 0) episodes.getOrNull(index + 1) else null
    val channel = start.queue.indexOfFirst { it.id == item.id }
    val previousChannel = if (channel > 0) start.queue[channel - 1] else null
    val nextChannel = if (channel >= 0) start.queue.getOrNull(channel + 1) else null

    fun playEpisode(next: Episode) {
        save()
        attempt = 0
        episode = next
    }

    fun playChannel(next: Item) {
        attempt = 0
        item = next
        app.store.updateSaved { addLatest(next) }
    }

    // Opens the stream, then keeps an eye on it. A second address is tried before giving up.
    LaunchedEffect(item.id, episode?.id, attempt, retries) {
        failed = false
        val addresses = listOfNotNull(episode?.url ?: item.url, item.altUrl)
        val address = addresses.getOrNull(attempt)
        if (address == null) {
            failed = true
            return@LaunchedEffect
        }
        episode?.let { current -> app.store.updateSaved { copy(lastEpisode = lastEpisode + (item.id to current.id)) } }
        player.load(address, if (item.kind == Kind.LIVE) 0.0 else app.saved.resumePosition(episode?.id ?: item.id))
        var waited = 0
        var opened = false
        var ticks = 0
        while (true) {
            delay(500)
            player.refresh()
            val now = player.state
            if (now.ready) opened = true else if (!opened) waited += 500
            if (now.failed || waited >= GIVE_UP_AFTER) {
                if (attempt + 1 < addresses.size) attempt++ else failed = true
                break
            }
            if (++ticks % 10 == 0) save()
        }
    }

    val state = player.state
    LaunchedEffect(state.ended) {
        if (state.ended) {
            save()
            if (nextEpisode != null) playEpisode(nextEpisode)
        }
    }

    var controls by remember { mutableStateOf(true) }
    var choosing by remember { mutableStateOf<Choosing?>(null) }
    var browsing by remember { mutableStateOf(false) }
    var playAfterBrowsing by remember { mutableStateOf(false) }
    var touched by remember { mutableStateOf(0) }
    var speeding by remember { mutableStateOf(false) }
    var skipped by remember { mutableStateOf<Skipped?>(null) }
    var shownLevel by remember { mutableStateOf<Float?>(null) }
    /** Where the finger is on the progress bar while dragging it. */
    var scrub by remember { mutableStateOf<Double?>(null) }

    LaunchedEffect(controls, state.playing, choosing, browsing, touched, scrub != null) {
        if (controls && state.playing && choosing == null && !browsing && scrub == null) {
            delay(HIDE_AFTER)
            controls = false
        }
    }
    LaunchedEffect(skipped) {
        if (skipped != null) {
            delay(800)
            skipped = null
        }
    }
    LaunchedEffect(shownLevel) {
        if (shownLevel != null) {
            delay(900)
            shownLevel = null
        }
    }

    fun closeBrowsing() {
        browsing = false
        if (playAfterBrowsing) player.play()
    }
    SystemBack(enabled = browsing || choosing != null) {
        if (browsing) closeBrowsing() else choosing = null
    }

    fun skip(forward: Boolean) {
        val now = player.state
        if (now.duration <= 0) return
        val step = app.data.skipSeconds
        player.seekTo(seekTarget(now.position, if (forward) step.toDouble() else -step.toDouble(), now.duration))
        player.refresh()
        val before = skipped
        skipped = Skipped(forward, if (before != null && before.forward == forward) before.seconds + step else step)
    }

    val gestures = rememberUpdatedState(
        PlayerGestures(
            onTap = {
                if (choosing != null) choosing = null else controls = !controls
            },
            onDoubleTap = { right -> skip(right) },
            onHold = { held ->
                if (held && player.state.playing && !failed) {
                    speeding = true
                    controls = false
                    player.setSpeed(2f)
                } else if (!held && speeding) {
                    speeding = false
                    player.setSpeed(1f)
                }
            },
            onSlide = { dragY, height ->
                brightness.level = slideBrightness(brightness.level, dragY, height)
                shownLevel = brightness.level
            },
        ),
    )

    // A video's timeline runs left to right in every language.
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Box(Modifier.fillMaxSize().background(Color.Black)) {
            VideoSurface(player, app.data.subtitleSize.scale, Modifier.fillMaxSize())
            // The little picture-in-picture window shows only the video.
            if (state.inPictureInPicture) return@Box
            Box(Modifier.fillMaxSize().playerGestures { gestures.value })

            if (state.buffering && !failed) {
                CircularProgressIndicator(Modifier.align(Alignment.Center), color = LocalPalette.current.light)
            }
            if (speeding) {
                Pill(t(Word.DOUBLE_SPEED), Icons.forward, Modifier.align(Alignment.TopCenter).padding(top = 22.dp))
            }
            shownLevel?.let { level -> BrightnessLevel(level) }
            skipped?.let { SkipFlash(it) }

            if (controls && !browsing && !failed) {
                Box(
                    Modifier.fillMaxSize().background(
                        Brush.verticalGradient(
                            0f to Color.Black.copy(alpha = .65f),
                            .3f to Color.Transparent,
                            .5f to Color.Transparent,
                            1f to Color.Black.copy(alpha = .88f),
                        ),
                    ),
                )
                Column(Modifier.fillMaxSize().safeDrawingPadding().padding(horizontal = 24.dp, vertical = 10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        BackButton({ app.pop() })
                        Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
                            Text(item.name, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            episode?.let {
                                Text(
                                    "${t(Word.EPISODE_LINE, "season" to it.season, "episode" to it.number)} · ${episodeTitle(it.title, LocalLanguage.current)}",
                                    color = Color.White.copy(alpha = .7f), fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                        if (item.kind == Kind.LIVE) {
                            val favorite = app.saved.isFavorite(item)
                            RoundButton(
                                if (favorite) Icons.heartFull else Icons.heart,
                                t(if (favorite) Word.REMOVE_FAVORITE else Word.ADD_FAVORITE),
                                { app.store.updateSaved { toggleFavorite(item) } },
                            )
                            Spacer(Modifier.width(10.dp))
                        }
                        if (player.canPictureInPicture) {
                            RoundButton(Icons.pictureInPicture, t(Word.PICTURE_IN_PICTURE), { player.enterPictureInPicture() })
                        }
                    }
                    Spacer(Modifier.weight(1f))
                    if (state.duration > 0) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(formatTime(scrub ?: state.position), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            SeekBar(
                                position = scrub ?: state.position,
                                duration = state.duration,
                                onScrub = { scrub = it },
                                onSeek = {
                                    player.seekTo(it)
                                    player.refresh()
                                    scrub = null
                                    touched++
                                },
                                modifier = Modifier.weight(1f).padding(horizontal = 16.dp),
                            )
                            Text(formatTime(state.duration), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                        }
                    } else if (item.kind == Kind.LIVE) {
                        Text("● ${t(Word.LIVE_TAG)}", color = LocalPalette.current.light, fontWeight = FontWeight.Bold)
                    }
                    Row(
                        Modifier.fillMaxWidth().padding(top = 6.dp),
                        horizontalArrangement = Arrangement.spacedBy(20.dp, Alignment.CenterHorizontally),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val live = item.kind == Kind.LIVE
                        if (!live) {
                            RoundButton(Icons.episodes, t(Word.EPISODES), {
                                playAfterBrowsing = player.state.playing
                                player.pause()
                                browsing = true
                                choosing = null
                            }, enabled = episodes.isNotEmpty())
                            RoundButton(Icons.restart, t(Word.RESTART), {
                                player.seekTo(0.0)
                                player.play()
                                touched++
                            })
                        }
                        RoundButton(Icons.previous, t(Word.PREVIOUS), {
                            if (live) previousChannel?.let(::playChannel) else previousEpisode?.let(::playEpisode)
                            touched++
                        }, enabled = if (live) previousChannel != null else previousEpisode != null)
                        RoundButton(
                            if (state.playing) Icons.pause else Icons.play,
                            t(if (state.playing) Word.PAUSE else Word.PLAY),
                            {
                                if (player.state.playing) player.pause() else player.play()
                                player.refresh()
                                touched++
                            },
                            size = 58.dp,
                            highlighted = true,
                        )
                        RoundButton(Icons.next, t(Word.NEXT), {
                            if (live) nextChannel?.let(::playChannel) else nextEpisode?.let(::playEpisode)
                            touched++
                        }, enabled = if (live) nextChannel != null else nextEpisode != null)
                        RoundButton(Icons.subtitles, t(Word.SUBTITLES), {
                            choosing = if (choosing == Choosing.SUBTITLES) null else Choosing.SUBTITLES
                        }, enabled = state.subtitles.isNotEmpty())
                        RoundButton(Icons.audio, t(Word.AUDIO), {
                            choosing = if (choosing == Choosing.AUDIO) null else Choosing.AUDIO
                        }, enabled = state.audio.size > 1)
                    }
                }
            }

            choosing?.let { menu ->
                TrackList(
                    title = t(if (menu == Choosing.AUDIO) Word.AUDIO else Word.SUBTITLES),
                    tracks = if (menu == Choosing.AUDIO) state.audio else state.subtitles,
                    offChoice = menu == Choosing.SUBTITLES,
                    modifier = Modifier.align(Alignment.BottomEnd).safeDrawingPadding().padding(end = 24.dp, bottom = 80.dp),
                ) { id ->
                    if (menu == Choosing.AUDIO) id?.let(player::selectAudio) else player.selectSubtitle(id)
                    player.refresh()
                    choosing = null
                }
            }

            if (nextEpisode != null && !browsing && !failed && nearEnd(state.position, state.duration)) {
                GoldButton(
                    t(Word.NEXT_EPISODE),
                    { playEpisode(nextEpisode) },
                    Modifier.align(Alignment.BottomEnd).safeDrawingPadding().padding(end = 24.dp, bottom = if (controls) 130.dp else 24.dp),
                    icon = Icons.next,
                )
            }

            if (browsing) {
                EpisodePanel(app, episodes, episode, onClose = ::closeBrowsing) {
                    browsing = false
                    if (it.id == episode?.id) player.play() else playEpisode(it)
                }
            }

            if (failed) {
                Column(
                    Modifier.fillMaxSize().background(Color.Black.copy(alpha = .85f)).safeDrawingPadding().padding(24.dp),
                    Arrangement.Center,
                    Alignment.CenterHorizontally,
                ) {
                    Text(t(Word.STREAM_FAILED), color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text(t(Word.MAYBE_OFFLINE, "name" to item.name), Modifier.padding(top = 8.dp, bottom = 20.dp), color = Color.White.copy(alpha = .7f), textAlign = TextAlign.Center)
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        GoldButton(t(Word.TRY_AGAIN), { attempt = 0; retries++ })
                        if (nextChannel != null) Chip(t(Word.NEXT), false, { playChannel(nextChannel) })
                        Chip(t(Word.BACK), false, { app.pop() })
                    }
                }
            }
        }
    }
}

@Composable
private fun SeekBar(position: Double, duration: Double, onScrub: (Double) -> Unit, onSeek: (Double) -> Unit, modifier: Modifier) {
    val colors = LocalPalette.current
    val length by rememberUpdatedState(duration)
    val scrub by rememberUpdatedState(onScrub)
    val seek by rememberUpdatedState(onSeek)
    var finger by remember { mutableStateOf(0.0) }
    Canvas(
        modifier.height(36.dp)
            .pointerInput(Unit) { detectTapGestures { seek((it.x / size.width).coerceIn(0f, 1f) * length) } }
            .pointerInput(Unit) {
                fun at(x: Float) = (x / size.width).coerceIn(0f, 1f) * length
                detectHorizontalDragGestures(
                    onDragStart = { finger = at(it.x); scrub(finger) },
                    onDragEnd = { seek(finger) },
                    onDragCancel = { seek(finger) },
                ) { change, _ ->
                    change.consume()
                    finger = at(change.position.x)
                    scrub(finger)
                }
            },
    ) {
        val y = size.height / 2
        val x = size.width * (position / duration).toFloat().coerceIn(0f, 1f)
        drawLine(Color.White.copy(alpha = .25f), Offset(0f, y), Offset(size.width, y), 5.dp.toPx(), StrokeCap.Round)
        drawLine(colors.main, Offset(0f, y), Offset(x, y), 5.dp.toPx(), StrokeCap.Round)
        drawCircle(colors.light, 8.dp.toPx(), Offset(x, y))
    }
}

@Composable
private fun Pill(text: String, icon: ImageVector?, modifier: Modifier) {
    Row(
        modifier.clip(CircleShape).background(Color.Black.copy(alpha = .7f)).padding(horizontal = 20.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) Icon(icon, null, Modifier.padding(end = 8.dp).size(18.dp), tint = LocalPalette.current.light)
        Text(text, color = Color.White, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun BoxScope.BrightnessLevel(level: Float) {
    val colors = LocalPalette.current
    Column(
        Modifier.align(Alignment.CenterStart).safeDrawingPadding().padding(start = 40.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(Icons.sun, null, Modifier.size(30.dp), tint = colors.light)
        Box(Modifier.padding(top = 10.dp).size(9.dp, 170.dp).clip(CircleShape).background(Color.White.copy(alpha = .25f))) {
            Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().fillMaxHeight(level).background(colors.light))
        }
    }
    Pill(t(Word.BRIGHTNESS, "n" to (level * 100).roundToInt()), null, Modifier.align(Alignment.TopCenter).padding(top = 22.dp))
}

@Composable
private fun BoxScope.SkipFlash(skipped: Skipped) {
    Column(
        Modifier.align(if (skipped.forward) Alignment.CenterEnd else Alignment.CenterStart)
            .padding(horizontal = 70.dp).clip(CircleShape).background(Color.Black.copy(alpha = .55f)).size(112.dp),
        Arrangement.Center,
        Alignment.CenterHorizontally,
    ) {
        Icon(if (skipped.forward) Icons.forward else Icons.rewind, null, Modifier.size(30.dp), tint = Color.White)
        val amount = if (skipped.seconds < 60) t(Word.SECONDS, "n" to skipped.seconds)
        else t(Word.MINUTES, "n" to skipped.seconds / 60)
        Text((if (skipped.forward) "+" else "−") + amount, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 15.sp)
    }
}

@Composable
private fun TrackList(title: String, tracks: List<Track>, offChoice: Boolean, modifier: Modifier, onChoose: (String?) -> Unit) {
    val colors = LocalPalette.current
    Column(
        modifier.width(240.dp).heightIn(max = 240.dp).clip(RoundedCornerShape(16.dp)).background(colors.panel)
            .verticalScroll(rememberScrollState()).padding(vertical = 8.dp),
    ) {
        Text(title, Modifier.padding(horizontal = 18.dp, vertical = 6.dp), color = colors.muted, fontSize = 13.sp)
        @Composable
        fun Choice(label: String, selected: Boolean, id: String?) {
            Text(
                label,
                Modifier.fillMaxWidth().clickable { onChoose(id) }.padding(horizontal = 18.dp, vertical = 11.dp),
                color = if (selected) colors.light else colors.text,
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal,
            )
        }
        if (offChoice) Choice(t(Word.OFF), tracks.none { it.selected }, null)
        tracks.forEachIndexed { i, track ->
            Choice(track.label.ifEmpty { t(Word.TRACK, "n" to i + 1) }, track.selected, track.id)
        }
    }
}

/** The list of seasons and episodes, over the right side of the video. */
@Composable
private fun BoxScope.EpisodePanel(app: AppState, episodes: List<Episode>, current: Episode?, onClose: () -> Unit, onChoose: (Episode) -> Unit) {
    var season by remember { mutableStateOf(current?.season ?: episodes.firstOrNull()?.season) }
    Box(
        Modifier.fillMaxSize()
            .background(Brush.horizontalGradient(.2f to Color.Black.copy(alpha = .4f), 1f to Color.Black.copy(alpha = .95f)))
            .clickable(remember { MutableInteractionSource() }, indication = null, onClick = onClose),
    )
    Column(Modifier.align(Alignment.CenterEnd).width(360.dp).fillMaxHeight().safeDrawingPadding()) {
        LazyRow(
            contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(episodes.map { it.season }.distinct()) { n -> Chip(t(Word.SEASON, "n" to n), n == season, { season = n }) }
        }
        LazyColumn(contentPadding = PaddingValues(bottom = 12.dp)) {
            items(episodes.filter { it.season == season }, key = { it.id }) { episode ->
                EpisodeRow(episode.copy(title = episodeTitle(episode.title, LocalLanguage.current)), app.saved, current = episode.id == current?.id) { onChoose(episode) }
            }
        }
    }
}
