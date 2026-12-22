package com.zoooz.mobile.player

import platform.UIKit.UIView

/**
 * A player written in Swift on top of VLC, for files Apple's player can't open (MKV and others).
 * The Swift side registers a [NativePlayerFactory] when the app starts.
 */
interface NativePlayer {
    val view: UIView
    fun start(url: String, startAt: Double)
    fun resume()
    fun halt()
    fun seek(seconds: Double)
    fun speed(rate: Float)
    fun close()

    val position: Double
    val duration: Double
    /** The first picture is up. */
    val ready: Boolean
    val buffering: Boolean
    val failed: Boolean
    val ended: Boolean
    /** The viewer paused it, here or in the little window. */
    val paused: Boolean

    val canPictureInPicture: Boolean
    val inPictureInPicture: Boolean
    fun enterPictureInPicture()

    fun audioNames(): List<String>
    /** Position in [audioNames] of the sound in use, or -1. */
    fun audioSelected(): Int
    fun subtitleNames(): List<String>
    /** Position in [subtitleNames] of the subtitles shown, or -1 when they are off. */
    fun subtitleSelected(): Int
    fun chooseAudio(index: Int)
    /** -1 turns subtitles off. */
    fun chooseSubtitle(index: Int)
}

interface NativePlayerFactory {
    fun create(): NativePlayer
}

object NativePlayers {
    var factory: NativePlayerFactory? = null
}

private val vlcTypes = setOf("mkv", "avi", "wmv", "flv", "webm", "ts", "m2ts", "mpg", "mpeg", "divx", "rmvb", "asf", "ogv")

/** Files Apple's player can't open; VLC plays these. */
fun needsVlc(url: String): Boolean =
    url.substringBefore('?').substringBefore('#').substringAfterLast('.', "").lowercase() in vlcTypes
