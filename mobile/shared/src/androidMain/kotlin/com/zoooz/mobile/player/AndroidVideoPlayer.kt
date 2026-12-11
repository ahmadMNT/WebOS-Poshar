package com.zoooz.mobile.player

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import java.util.Locale

@OptIn(UnstableApi::class)
class AndroidVideoPlayer(context: Context) : VideoPlayer() {
    // IPTV servers often redirect from http to https, which is refused unless allowed.
    private val network = DefaultHttpDataSource.Factory().setAllowCrossProtocolRedirects(true)

    val exo: ExoPlayer = ExoPlayer.Builder(context)
        .setMediaSourceFactory(DefaultMediaSourceFactory(DefaultDataSource.Factory(context, network)))
        .setAudioAttributes(
            AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),
            true,
        )
        .setHandleAudioBecomingNoisy(true)
        .build()

    var inPictureInPicture = false

    /** Set by the screen, which knows the window to shrink. */
    var onEnterPictureInPicture: () -> Unit = {}

    override val canPictureInPicture =
        Build.VERSION.SDK_INT >= 26 && context.packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)

    init {
        exo.addListener(object : Player.Listener {
            override fun onEvents(player: Player, events: Player.Events) = refresh()
        })
    }

    override fun load(url: String, startAt: Double) {
        exo.stop()
        exo.trackSelectionParameters = exo.trackSelectionParameters.buildUpon().clearOverrides().build()
        exo.setMediaItem(MediaItem.fromUri(url), (startAt * 1000).toLong())
        exo.setPlaybackSpeed(1f)
        exo.playWhenReady = true
        state = PlayerState(position = startAt, inPictureInPicture = inPictureInPicture)
        exo.prepare()
    }

    override fun refresh() {
        val status = exo.playbackState
        val length = exo.duration
        state = PlayerState(
            position = exo.currentPosition.coerceAtLeast(0) / 1000.0,
            duration = if (length == C.TIME_UNSET || exo.isCurrentMediaItemLive) 0.0 else length / 1000.0,
            ready = status == Player.STATE_READY || status == Player.STATE_ENDED,
            playing = exo.playWhenReady && status != Player.STATE_ENDED,
            buffering = status == Player.STATE_BUFFERING,
            failed = exo.playerError != null,
            ended = status == Player.STATE_ENDED,
            audio = tracks(C.TRACK_TYPE_AUDIO),
            subtitles = tracks(C.TRACK_TYPE_TEXT),
            inPictureInPicture = inPictureInPicture,
        )
    }

    private fun groups(type: Int) = exo.currentTracks.groups.filter { it.type == type }

    private fun tracks(type: Int): List<Track> = groups(type).mapIndexed { i, group ->
        val format = group.getTrackFormat(0)
        val language = format.language?.takeIf { it != "und" }?.let { Locale.forLanguageTag(it).displayLanguage }
        Track(i.toString(), format.label ?: language.orEmpty(), group.isSelected)
    }

    override fun play() {
        if (exo.playbackState == Player.STATE_ENDED) exo.seekTo(0)
        exo.play()
    }

    override fun pause() = exo.pause()

    override fun seekTo(seconds: Double) = exo.seekTo((seconds * 1000).toLong())

    override fun setSpeed(speed: Float) = exo.setPlaybackSpeed(speed)

    private fun choose(type: Int, id: String) {
        val group = groups(type).getOrNull(id.toIntOrNull() ?: return) ?: return
        exo.trackSelectionParameters = exo.trackSelectionParameters.buildUpon()
            .setTrackTypeDisabled(type, false)
            .setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, 0))
            .build()
    }

    override fun selectAudio(id: String) = choose(C.TRACK_TYPE_AUDIO, id)

    override fun selectSubtitle(id: String?) {
        if (id != null) choose(C.TRACK_TYPE_TEXT, id)
        else exo.trackSelectionParameters = exo.trackSelectionParameters.buildUpon()
            .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true).build()
    }

    override fun enterPictureInPicture() = onEnterPictureInPicture()

    override fun release() = exo.release()
}
