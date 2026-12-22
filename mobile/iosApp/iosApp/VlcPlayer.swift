import MobileVLCKit
import Shared
import UIKit

/// Plays the files Apple's player can't open, such as MKV, with VLC.
final class VlcPlayer: NSObject, NativePlayer, VLCMediaPlayerDelegate {
    private let engine = VLCMediaPlayer()
    let view: UIView
    private let screen: VlcScreen?
    private var window: VlcWindow?
    private(set) var paused = false
    private var knownDuration = 0.0
    private var startAt = 0.0
    private var sawPlaying = false
    private var errored = false
    private var finished = false
    // When the picture last moved. VLC reports "buffering" all through normal playback, so a stall is judged by this.
    private var lastPosition = -1.0
    private var lastMoved = Date()

    override init() {
        let screen = VlcScreen()
        if screen.connect(to: engine) {
            self.screen = screen
            view = screen
        } else {
            // VLC draws by itself, without picture in picture.
            self.screen = nil
            view = UIView()
            view.backgroundColor = .black
            engine.drawable = view
        }
        super.init()
        engine.delegate = self
        window = self.screen.flatMap {
            VlcWindow(screen: $0, controls: .init(
                isPaused: { [weak self] in self.map { $0.paused || $0.finished || $0.errored || $0.engine.media == nil } ?? true },
                position: { [weak self] in self?.position ?? 0 },
                duration: { [weak self] in self?.duration ?? 0 },
                setPlaying: { [weak self] playing in
                    if playing { self?.resume() } else { self?.halt() }
                },
                seek: { [weak self] seconds in self?.seek(seconds: seconds) }
            ))
        }
    }

    var canPictureInPicture: Bool { window != nil }

    var inPictureInPicture: Bool { window?.isOpen ?? false }

    func enterPictureInPicture() { window?.open() }

    func start(url: String, startAt: Double) {
        sawPlaying = false
        errored = false
        finished = false
        paused = false
        knownDuration = 0
        screen?.clear()
        screen?.setPixelShape(width: 1, height: 1)
        screen?.setVideoSize(.zero)
        self.startAt = startAt
        guard let address = URL(string: url) else {
            errored = true
            return
        }
        let media = VLCMedia(url: address)
        // A little more buffering, since these are streams from the internet.
        media.addOptions(["network-caching": 3000])
        engine.media = media
        engine.play()
        window?.update(changed: true)
    }

    func resume() {
        lastMoved = Date()
        paused = false
        // From the little window, play at the end means play again.
        if finished { seek(seconds: 0) } else { engine.play() }
        window?.update(changed: true)
    }

    func halt() {
        paused = true
        engine.pause()
        window?.update(changed: true)
    }

    func seek(seconds: Double) {
        if finished {
            // VLC can't seek after the end: start again from there.
            finished = false
            startAt = seconds
            engine.stop()
            engine.play()
            return
        }
        lastMoved = Date()
        engine.time = VLCTime(int: Int32(max(0, seconds) * 1000))
    }

    func speed(rate: Float) { engine.rate = rate }

    func close() {
        paused = true
        window?.close()
        engine.stop()
        engine.media = nil
    }

    var position: Double {
        let now = Double(engine.time.intValue) / 1000
        if now != lastPosition {
            lastPosition = now
            lastMoved = Date()
        }
        return now
    }

    var duration: Double {
        guard let media = engine.media else { return 0 }
        let milliseconds = media.length.intValue
        return milliseconds > 0 ? Double(milliseconds) / 1000 : 0
    }

    var ready: Bool {
        // The "playing" notice can be missed; a moving clock shows it is playing.
        if !sawPlaying && engine.isPlaying && engine.time.intValue > 0 { becamePlaying() }
        return sawPlaying
    }

    /// The spinner shows before the first picture, and while playing but not moving. Not during normal playback.
    var buffering: Bool {
        if errored || finished { return false }
        if !sawPlaying { return true }
        if engine.state == .paused { return false }
        return Date().timeIntervalSince(lastMoved) > 1.2
    }

    var failed: Bool { errored }

    var ended: Bool { finished }

    func mediaPlayerStateChanged(_ aNotification: Notification) {
        switch engine.state {
        case .playing:
            becamePlaying()
        case .error:
            errored = true
        case .ended:
            finished = true
        case .stopped:
            if sawPlaying && !errored { finished = true }
        default:
            break
        }
        window?.update(changed: true)
    }

    func mediaPlayerTimeChanged(_ aNotification: Notification) {
        // The length can turn up after the first picture.
        let length = duration
        window?.update(changed: length != knownDuration)
        knownDuration = length
    }

    private func becamePlaying() {
        if sawPlaying { return }
        sawPlaying = true
        lastMoved = Date()
        readShape()
        if startAt > 0 {
            engine.time = VLCTime(int: Int32(startAt * 1000))
            startAt = 0
        }
    }

    private func readShape() {
        screen?.setVideoSize(engine.videoSize)
        let tracks = engine.media?.tracksInformation as? [[String: Any]] ?? []
        guard let video = tracks.first(where: { $0[VLCMediaTracksInformationType] as? String == VLCMediaTracksInformationTypeVideo }),
              let width = video[VLCMediaTracksInformationSourceAspectRatio] as? NSNumber,
              let height = video[VLCMediaTracksInformationSourceAspectRatioDenominator] as? NSNumber
        else { return }
        screen?.setPixelShape(width: width.intValue, height: height.intValue)
    }

    // Tracks: the "disabled" entry VLC lists first is left out, and positions in these lists are what the app sees.
    private func tracks(_ names: [Any]?, _ indexes: [Any]?) -> [(name: String, index: Int32)] {
        guard let names = names as? [String], let indexes = indexes as? [NSNumber] else { return [] }
        return zip(names, indexes).map { ($0, $1.int32Value) }.filter { $0.1 >= 0 }
    }

    private var audio: [(name: String, index: Int32)] { tracks(engine.audioTrackNames, engine.audioTrackIndexes) }
    private var subtitles: [(name: String, index: Int32)] { tracks(engine.videoSubTitlesNames, engine.videoSubTitlesIndexes) }

    func audioNames() -> [String] { audio.map { $0.name } }

    func audioSelected() -> Int32 {
        Int32(audio.firstIndex { $0.index == engine.currentAudioTrackIndex } ?? -1)
    }

    func subtitleNames() -> [String] { subtitles.map { $0.name } }

    func subtitleSelected() -> Int32 {
        Int32(subtitles.firstIndex { $0.index == engine.currentVideoSubTitleIndex } ?? -1)
    }

    func chooseAudio(index: Int32) {
        let list = audio
        if index >= 0 && Int(index) < list.count { engine.currentAudioTrackIndex = list[Int(index)].index }
    }

    func chooseSubtitle(index: Int32) {
        let list = subtitles
        if index >= 0 && Int(index) < list.count { engine.currentVideoSubTitleIndex = list[Int(index)].index }
        else { engine.currentVideoSubTitleIndex = -1 }
    }
}

final class VlcFactory: NSObject, NativePlayerFactory {
    func create() -> NativePlayer { VlcPlayer() }
}
