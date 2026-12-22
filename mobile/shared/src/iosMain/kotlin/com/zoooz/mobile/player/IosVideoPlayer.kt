@file:OptIn(ExperimentalForeignApi::class)

package com.zoooz.mobile.player

import kotlinx.cinterop.CValue
import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.readValue
import platform.AVFAudio.AVAudioSession
import platform.AVFAudio.AVAudioSessionCategoryPlayback
import platform.AVFAudio.setActive
import platform.AVFoundation.*
import platform.AVKit.AVPictureInPictureController
import platform.AVKit.AVPictureInPictureControllerDelegateProtocol
import platform.CoreGraphics.CGRectZero
import platform.CoreMedia.CMTime
import platform.CoreMedia.CMTimeGetSeconds
import platform.CoreMedia.CMTimeMakeWithSeconds
import platform.Foundation.NSNumber
import platform.Foundation.NSURL
import platform.Foundation.numberWithDouble
import platform.QuartzCore.CATransaction
import platform.UIKit.UIColor
import platform.UIKit.UIView
import platform.UIKit.UIViewAutoresizingFlexibleHeight
import platform.UIKit.UIViewAutoresizingFlexibleWidth
import platform.darwin.NSObject

/** A view that shows the video and keeps it the same size as itself. */
class VideoView(player: AVPlayer) : UIView(frame = CGRectZero.readValue()) {
    val videoLayer: AVPlayerLayer = AVPlayerLayer.playerLayerWithPlayer(player)

    init {
        backgroundColor = UIColor.blackColor
        layer.addSublayer(videoLayer)
    }

    override fun layoutSubviews() {
        super.layoutSubviews()
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        videoLayer.frame = bounds
        CATransaction.commit()
    }
}

private fun time(seconds: Double): CValue<CMTime> = CMTimeMakeWithSeconds(seconds, 600)

private fun CValue<CMTime>.seconds(): Double = CMTimeGetSeconds(this).let { if (it.isFinite() && it > 0) it else 0.0 }

/**
 * Apple's player can't open MKV or raw TS files. Those go to VLC instead, and so does anything
 * Apple's player turns out not to open. Both can shrink into the picture-in-picture window.
 */
class IosVideoPlayer : VideoPlayer() {
    private val player = AVPlayer()
    private val avView = VideoView(player)

    /** Holds the video of whichever player is in use. */
    val view: UIView = UIView(frame = CGRectZero.readValue()).apply {
        backgroundColor = UIColor.blackColor
        avView.autoresizingMask = UIViewAutoresizingFlexibleWidth or UIViewAutoresizingFlexibleHeight
        addSubview(avView)
    }
    private var vlc: NativePlayer? = null
    private var vlcActive = false
    private var currentUrl = ""
    private var triedVlcFor: String? = null
    private var inPictureInPicture = false
    private var wantsToPlay = true
    private var speed = 1f
    private var subtitleScale = 1f

    private val pipEvents = object : NSObject(), AVPictureInPictureControllerDelegateProtocol {
        override fun pictureInPictureControllerDidStartPictureInPicture(pictureInPictureController: AVPictureInPictureController) {
            inPictureInPicture = true
            refresh()
        }

        override fun pictureInPictureControllerDidStopPictureInPicture(pictureInPictureController: AVPictureInPictureController) {
            inPictureInPicture = false
            refresh()
        }
    }

    private val pip: AVPictureInPictureController? =
        if (AVPictureInPictureController.isPictureInPictureSupported()) {
            AVPictureInPictureController(playerLayer = avView.videoLayer).apply {
                delegate = pipEvents
                // Swiping home while watching shrinks the video by itself.
                canStartPictureInPictureAutomaticallyFromInline = true
            }
        } else null

    override val canPictureInPicture: Boolean get() = if (vlcActive) vlc?.canPictureInPicture == true else pip != null

    init {
        // Plays with the ringer switched off, and keeps playing in the little window.
        val session = AVAudioSession.sharedInstance()
        session.setCategory(AVAudioSessionCategoryPlayback, error = null)
        session.setActive(true, error = null)
    }

    /** Shows VLC's video and starts [url] in it. False when VLC isn't there. */
    private fun startVlc(url: String, startAt: Double): Boolean {
        val engine = vlc ?: NativePlayers.factory?.create()?.also {
            vlc = it
            it.view.autoresizingMask = UIViewAutoresizingFlexibleWidth or UIViewAutoresizingFlexibleHeight
            it.view.setFrame(view.bounds)
            view.addSubview(it.view)
        } ?: return false
        player.pause()
        player.replaceCurrentItemWithPlayerItem(null)
        avView.hidden = true
        engine.view.hidden = false
        vlcActive = true
        engine.start(url, startAt)
        state = PlayerState(position = startAt)
        return true
    }

    private fun stopVlc() {
        if (vlcActive) {
            vlc?.halt()
            vlc?.view?.hidden = true
            vlcActive = false
        }
        avView.hidden = false
    }

    private fun vlcState(engine: NativePlayer): PlayerState {
        val audioSelected = engine.audioSelected()
        val subtitleSelected = engine.subtitleSelected()
        wantsToPlay = !engine.paused
        return PlayerState(
            position = if (engine.ready) engine.position else state.position,
            duration = engine.duration,
            ready = engine.ready,
            playing = wantsToPlay && !engine.ended,
            buffering = engine.buffering || !engine.ready,
            failed = engine.failed,
            ended = engine.ended,
            audio = engine.audioNames().mapIndexed { i, name -> Track(i.toString(), name, i == audioSelected) },
            subtitles = engine.subtitleNames().mapIndexed { i, name -> Track(i.toString(), name, i == subtitleSelected) },
            inPictureInPicture = engine.inPictureInPicture,
        )
    }

    override fun load(url: String, startAt: Double) {
        currentUrl = url
        triedVlcFor = null
        wantsToPlay = true
        speed = 1f
        if (needsVlc(url) && startVlc(url, startAt)) return
        stopVlc()
        val address = NSURL.URLWithString(url)
        if (address == null) {
            state = PlayerState(failed = true, buffering = false)
            return
        }
        val item = AVPlayerItem(uRL = address)
        if (startAt > 0) item.seekToTime(time(startAt), completionHandler = null)
        player.replaceCurrentItemWithPlayerItem(item)
        applySubtitleScale()
        state = PlayerState(position = startAt, inPictureInPicture = inPictureInPicture)
        player.play()
    }

    override fun refresh() {
        val engine = vlc
        if (vlcActive && engine != null) {
            state = vlcState(engine)
            return
        }
        val item = player.currentItem ?: return
        val ready = item.status == AVPlayerItemStatusReadyToPlay
        val position = player.currentTime().seconds()
        val duration = item.duration.seconds()
        // The viewer can pause from the little window, so ask the player rather than remember.
        val waiting = player.timeControlStatus == AVPlayerTimeControlStatusWaitingToPlayAtSpecifiedRate
        val paused = player.timeControlStatus == AVPlayerTimeControlStatusPaused
        val ended = ready && duration > 0 && position >= duration - 0.4 && paused
        if (ready) wantsToPlay = !paused
        state = PlayerState(
            position = if (ready) position else state.position,
            duration = duration,
            ready = ready,
            playing = wantsToPlay && !ended,
            buffering = !ready || waiting,
            failed = item.status == AVPlayerItemStatusFailed,
            ended = ended,
            audio = if (ready) tracks(AVMediaCharacteristicAudible) else emptyList(),
            subtitles = if (ready) tracks(AVMediaCharacteristicLegible) else emptyList(),
            inPictureInPicture = inPictureInPicture,
        )
        // Apple's player couldn't open it: VLC tries next.
        if (state.failed && triedVlcFor != currentUrl) {
            triedVlcFor = currentUrl
            startVlc(currentUrl, state.position)
        }
    }

    private fun group(characteristic: String?): AVMediaSelectionGroup? =
        player.currentItem?.asset?.mediaSelectionGroupForMediaCharacteristic(characteristic)

    private fun tracks(characteristic: String?): List<Track> {
        val item = player.currentItem ?: return emptyList()
        val group = group(characteristic) ?: return emptyList()
        val selected = item.currentMediaSelection.selectedMediaOptionInMediaSelectionGroup(group)
        return group.options.filterIsInstance<AVMediaSelectionOption>().mapIndexed { i, option ->
            Track(i.toString(), option.displayName, option == selected)
        }
    }

    private fun choose(characteristic: String?, id: String?) {
        val item = player.currentItem ?: return
        val group = group(characteristic) ?: return
        val option = id?.toIntOrNull()?.let { group.options.getOrNull(it) as? AVMediaSelectionOption }
        item.selectMediaOption(option, inMediaSelectionGroup = group)
    }

    override fun selectAudio(id: String) {
        if (vlcActive) vlc?.chooseAudio(id.toIntOrNull() ?: return) else choose(AVMediaCharacteristicAudible, id)
    }

    override fun selectSubtitle(id: String?) {
        if (vlcActive) vlc?.chooseSubtitle(id?.toIntOrNull() ?: -1) else choose(AVMediaCharacteristicLegible, id)
    }

    fun setSubtitleScale(scale: Float) {
        if (scale == subtitleScale) return
        subtitleScale = scale
        applySubtitleScale()
    }

    private fun applySubtitleScale() {
        val size = NSNumber.numberWithDouble(100.0 * subtitleScale)
        val rule = AVTextStyleRule(textMarkupAttributes = mapOf<Any?, Any?>("RelativeFontSize" to size))
        player.currentItem?.textStyleRules = listOf(rule)
    }

    override fun play() {
        wantsToPlay = true
        if (vlcActive) {
            vlc?.resume()
            vlc?.speed(speed)
            refresh()
            return
        }
        if (state.ended) player.seekToTime(time(0.0))
        player.rate = speed
        refresh()
    }

    override fun pause() {
        wantsToPlay = false
        if (vlcActive) vlc?.halt()
        player.pause()
        refresh()
    }

    override fun seekTo(seconds: Double) {
        if (vlcActive) {
            vlc?.seek(seconds)
            state = state.copy(position = seconds)
            return
        }
        player.seekToTime(time(seconds), toleranceBefore = time(0.0), toleranceAfter = time(0.0))
        state = state.copy(position = seconds)
    }

    override fun setSpeed(speed: Float) {
        this.speed = speed
        if (vlcActive) {
            vlc?.speed(speed)
            return
        }
        if (wantsToPlay) player.rate = speed
    }

    override fun enterPictureInPicture() {
        if (vlcActive) vlc?.enterPictureInPicture() else pip?.startPictureInPicture()
    }

    override fun release() {
        vlc?.close()
        vlcActive = false
        pip?.stopPictureInPicture()
        player.pause()
        player.replaceCurrentItemWithPlayerItem(null)
    }
}
