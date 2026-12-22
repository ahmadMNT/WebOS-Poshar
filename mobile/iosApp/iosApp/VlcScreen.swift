import AVKit
import MobileVLCKit
import UIKit

/// Shows VLC's video in a layer iOS can shrink into its picture-in-picture window.
/// VLC's own view can't do that, so VLC hands over each finished picture and this puts it on the layer.
final class VlcScreen: UIView {
    override class var layerClass: AnyClass { AVSampleBufferDisplayLayer.self }

    private let pictures: VlcPictures

    override init(frame: CGRect) {
        // `layer` can't be asked for before super.init, so the pictures get it right after.
        pictures = VlcPictures()
        super.init(frame: frame)
        backgroundColor = .black
        videoLayer.videoGravity = .resizeAspect
        pictures.layer = videoLayer
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("Not used") }

    var videoLayer: AVSampleBufferDisplayLayer { layer as! AVSampleBufferDisplayLayer }

    /// Width of one pixel against its height; SD channels often have pixels that aren't square.
    func setPixelShape(width: Int, height: Int) { pictures.setPixelShape(width: width, height: height) }

    /// The part of each picture that is video. VLC can add a few empty lines below it, such as 1088 for 1080.
    func setVideoSize(_ size: CGSize) { pictures.setVideoSize(size) }

    func clear() { videoLayer.flushAndRemoveImage() }

    /// False when this VLC can't hand over its pictures.
    func connect(to engine: VLCMediaPlayer) -> Bool { pictures.connect(to: engine) }
}

/// The receiving end of VLC's pictures. VLC calls this from its own thread.
private final class VlcPictures {
    var layer: AVSampleBufferDisplayLayer?

    private var pool: CVPixelBufferPool?
    private var filling: CVPixelBuffer?
    private var colors: [CFString: CFString] = [:]
    private let lock = NSLock()
    private var pixelShape: [CFString: Int]?
    private var videoSize = CGSize.zero

    func setVideoSize(_ size: CGSize) {
        lock.lock()
        videoSize = size
        lock.unlock()
    }

    func setPixelShape(width: Int, height: Int) {
        lock.lock()
        pixelShape = width > 0 && height > 0 && width != height
            ? [kCVImageBufferPixelAspectRatioHorizontalSpacingKey: width, kCVImageBufferPixelAspectRatioVerticalSpacingKey: height]
            : nil
        lock.unlock()
    }

    // VLC's C functions for this. VLCKit has them inside but doesn't offer them to Swift.
    private typealias Player = @convention(c) (AnyObject, Selector) -> OpaquePointer?
    private typealias Lock = @convention(c) (UnsafeMutableRawPointer?, UnsafeMutablePointer<UnsafeMutableRawPointer?>?) -> UnsafeMutableRawPointer?
    private typealias Unlock = @convention(c) (UnsafeMutableRawPointer?, UnsafeMutableRawPointer?, UnsafePointer<UnsafeMutableRawPointer?>?) -> Void
    private typealias Display = @convention(c) (UnsafeMutableRawPointer?, UnsafeMutableRawPointer?) -> Void
    private typealias Setup = @convention(c) (
        UnsafeMutablePointer<UnsafeMutableRawPointer?>?, UnsafeMutablePointer<CChar>?,
        UnsafeMutablePointer<UInt32>?, UnsafeMutablePointer<UInt32>?,
        UnsafeMutablePointer<UInt32>?, UnsafeMutablePointer<UInt32>?
    ) -> UInt32
    private typealias Cleanup = @convention(c) (UnsafeMutableRawPointer?) -> Void
    private typealias SetCallbacks = @convention(c) (OpaquePointer, Lock?, Unlock?, Display?, UnsafeMutableRawPointer?) -> Void
    private typealias SetFormatCallbacks = @convention(c) (OpaquePointer, Setup?, Cleanup?) -> Void

    private static func function<T>(_ name: String, _ type: T.Type) -> T? {
        // -2 looks through everything the app has loaded.
        dlsym(UnsafeMutableRawPointer(bitPattern: -2), name).map { unsafeBitCast($0, to: type) }
    }

    func connect(to engine: VLCMediaPlayer) -> Bool {
        let selector = NSSelectorFromString("libVLCMediaPlayer")
        guard let method = class_getInstanceMethod(type(of: engine), selector),
              let player = unsafeBitCast(method_getImplementation(method), to: Player.self)(engine, selector),
              let setCallbacks = Self.function("libvlc_video_set_callbacks", SetCallbacks.self),
              let setFormatCallbacks = Self.function("libvlc_video_set_format_callbacks", SetFormatCallbacks.self)
        else { return false }

        setCallbacks(
            player,
            { me, planes in VlcPictures.from(me)?.begin(planes) },
            { me, _, _ in VlcPictures.from(me)?.finish() },
            { me, _ in VlcPictures.from(me)?.show() },
            Unmanaged.passUnretained(self).toOpaque()
        )
        setFormatCallbacks(
            player,
            { me, chroma, width, height, pitches, lines in
                guard let pointer = me?.pointee, let chroma, let width, let height, let pitches, let lines else { return 0 }
                let pictures = Unmanaged<VlcPictures>.fromOpaque(pointer)
                guard pictures.takeUnretainedValue().prepare(chroma, Int(width.pointee), Int(height.pointee), pitches, lines) else { return 0 }
                // Kept until VLC says it has finished with this video (below).
                _ = pictures.retain()
                return 1
            },
            { me in if let me { Unmanaged<VlcPictures>.fromOpaque(me).release() } }
        )
        return true
    }

    private static func from(_ pointer: UnsafeMutableRawPointer?) -> VlcPictures? {
        pointer.map { Unmanaged<VlcPictures>.fromOpaque($0).takeUnretainedValue() }
    }

    /// Agrees with VLC on what the pictures look like: 8 bits a color, or 10 for videos that have them.
    private func prepare(
        _ chroma: UnsafeMutablePointer<CChar>, _ width: Int, _ height: Int,
        _ pitches: UnsafeMutablePointer<UInt32>, _ lines: UnsafeMutablePointer<UInt32>
    ) -> Bool {
        let name = String(bytes: (0..<4).map { UInt8(bitPattern: chroma[$0]) }, encoding: .isoLatin1) ?? ""
        // I0AL is what VLC calls 10-bit from its software decoder; the other two come from the iPhone's decoder.
        let deep = ["CVPP", "P010", "I0AL"].contains(name)
        for (i, byte) in (deep ? "P010" : "NV12").utf8.enumerated() { chroma[i] = CChar(bitPattern: byte) }

        let format = deep ? kCVPixelFormatType_420YpCbCr10BiPlanarVideoRange : kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
        let wanted: [CFString: Any] = [
            kCVPixelBufferPixelFormatTypeKey: format,
            kCVPixelBufferWidthKey: width,
            kCVPixelBufferHeightKey: height,
            kCVPixelBufferBytesPerRowAlignmentKey: 64,
            kCVPixelBufferIOSurfacePropertiesKey: [:] as CFDictionary,
        ]
        pool = nil
        CVPixelBufferPoolCreate(nil, nil, wanted as CFDictionary, &pool)
        guard let pool else { return false }
        var sample: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &sample)
        guard let sample else { return false }
        for plane in 0..<2 {
            pitches[plane] = UInt32(CVPixelBufferGetBytesPerRowOfPlane(sample, plane))
            lines[plane] = UInt32(CVPixelBufferGetHeightOfPlane(sample, plane))
        }
        colors = Self.colors(deep: deep, width: width, height: height)
        return true
    }

    /// VLC doesn't say which colors a video uses, so this goes by what its size and depth nearly always mean.
    private static func colors(deep: Bool, width: Int, height: Int) -> [CFString: CFString] {
        if deep && width >= 2560 {
            return [
                kCVImageBufferYCbCrMatrixKey: kCVImageBufferYCbCrMatrix_ITU_R_2020,
                kCVImageBufferColorPrimariesKey: kCVImageBufferColorPrimaries_ITU_R_2020,
                kCVImageBufferTransferFunctionKey: kCVImageBufferTransferFunction_SMPTE_ST_2084_PQ,
            ]
        }
        let hd = width >= 1280 || height > 576
        return [
            kCVImageBufferYCbCrMatrixKey: hd ? kCVImageBufferYCbCrMatrix_ITU_R_709_2 : kCVImageBufferYCbCrMatrix_ITU_R_601_4,
            kCVImageBufferColorPrimariesKey: kCVImageBufferColorPrimaries_ITU_R_709_2,
            kCVImageBufferTransferFunctionKey: kCVImageBufferTransferFunction_ITU_R_709_2,
        ]
    }

    /// Gives VLC somewhere to put the next picture.
    private func begin(_ planes: UnsafeMutablePointer<UnsafeMutableRawPointer?>?) -> UnsafeMutableRawPointer? {
        guard let pool, let planes else { return nil }
        var next: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &next)
        // Out of memory: draw over the last one rather than crash.
        guard let picture = next ?? filling else { return nil }
        filling = picture
        CVPixelBufferLockBaseAddress(picture, [])
        planes[0] = CVPixelBufferGetBaseAddressOfPlane(picture, 0)
        planes[1] = CVPixelBufferGetBaseAddressOfPlane(picture, 1)
        return nil
    }

    private func finish() {
        if let filling { CVPixelBufferUnlockBaseAddress(filling, []) }
    }

    private func show() {
        guard let picture = filling, let layer else { return }
        for (key, value) in colors { CVBufferSetAttachment(picture, key, value, .shouldPropagate) }
        lock.lock()
        let shape = pixelShape, size = videoSize
        lock.unlock()
        let extraWidth = CVPixelBufferGetWidth(picture) - Int(size.width), extraHeight = CVPixelBufferGetHeight(picture) - Int(size.height)
        if size.width > 0, size.height > 0, (0...32).contains(extraWidth), (0...32).contains(extraHeight), extraWidth + extraHeight > 0 {
            // The offsets are from the middle, so half of what is left out at the right and bottom.
            let crop: [CFString: Double] = [
                kCVImageBufferCleanApertureWidthKey: size.width,
                kCVImageBufferCleanApertureHeightKey: size.height,
                kCVImageBufferCleanApertureHorizontalOffsetKey: -Double(extraWidth) / 2,
                kCVImageBufferCleanApertureVerticalOffsetKey: -Double(extraHeight) / 2,
            ]
            CVBufferSetAttachment(picture, kCVImageBufferCleanApertureKey, crop as CFDictionary, .shouldPropagate)
        } else {
            CVBufferRemoveAttachment(picture, kCVImageBufferCleanApertureKey)
        }
        if let shape { CVBufferSetAttachment(picture, kCVImageBufferPixelAspectRatioKey, shape as CFDictionary, .shouldPropagate) }
        else { CVBufferRemoveAttachment(picture, kCVImageBufferPixelAspectRatioKey) }

        var format: CMVideoFormatDescription?
        CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: picture, formatDescriptionOut: &format)
        guard let format else { return }
        var timing = CMSampleTimingInfo(duration: .invalid, presentationTimeStamp: CMClockGetTime(CMClockGetHostTimeClock()), decodeTimeStamp: .invalid)
        var sample: CMSampleBuffer?
        CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: picture, formatDescription: format, sampleTiming: &timing, sampleBufferOut: &sample)
        guard let sample else { return }
        // VLC has already waited for the right moment.
        if let notes = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: true) as? [NSMutableDictionary] {
            notes.first?[kCMSampleAttachmentKey_DisplayImmediately] = true
        }
        // The layer can stop while the app is away; this starts it again.
        if layer.status == .failed || layer.requiresFlushToResumeDecoding { layer.flush() }
        layer.enqueue(sample)
    }
}

/// iOS's little window for VLC's video, and its play, pause and skip buttons.
final class VlcWindow: NSObject, AVPictureInPictureControllerDelegate, AVPictureInPictureSampleBufferPlaybackDelegate {
    struct Controls {
        var isPaused: () -> Bool
        var position: () -> Double
        /// 0 for live TV.
        var duration: () -> Double
        var setPlaying: (Bool) -> Void
        var seek: (Double) -> Void
    }

    private let controls: Controls
    private var controller: AVPictureInPictureController?
    private let clock: CMTimebase?
    private var returning = false
    private(set) var isOpen = false

    init?(screen: VlcScreen, controls: Controls) {
        guard AVPictureInPictureController.isPictureInPictureSupported() else { return nil }
        self.controls = controls
        var clock: CMTimebase?
        CMTimebaseCreateWithSourceClock(allocator: nil, sourceClock: CMClockGetHostTimeClock(), timebaseOut: &clock)
        self.clock = clock
        super.init()
        // The window reads the video's position from this clock.
        screen.videoLayer.controlTimebase = clock
        let controller = AVPictureInPictureController(contentSource: .init(sampleBufferDisplayLayer: screen.videoLayer, playbackDelegate: self))
        controller.delegate = self
        // Swiping home while watching shrinks the video by itself.
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        self.controller = controller
    }

    func open() { controller?.startPictureInPicture() }

    func close() { controller?.stopPictureInPicture() }

    /// Tells the window about a new position, and about play, pause or a new video when [changed].
    func update(changed: Bool) {
        if let clock {
            let position = controls.position(), running = controls.isPaused() ? 0.0 : 1.0
            if abs(CMTimeGetSeconds(CMTimebaseGetTime(clock)) - position) > 0.7 {
                CMTimebaseSetTime(clock, time: CMTime(seconds: position, preferredTimescale: 600))
            }
            if CMTimebaseGetRate(clock) != running { CMTimebaseSetRate(clock, rate: running) }
        }
        if changed { controller?.invalidatePlaybackState() }
    }

    func pictureInPictureControllerDidStartPictureInPicture(_ controller: AVPictureInPictureController) { isOpen = true }

    func pictureInPictureController(_ controller: AVPictureInPictureController, restoreUserInterfaceForPictureInPictureStopWithCompletionHandler done: @escaping (Bool) -> Void) {
        returning = true
        done(true)
    }

    func pictureInPictureControllerDidStopPictureInPicture(_ controller: AVPictureInPictureController) {
        isOpen = false
        // Closed with its ✕ rather than opened again: the sound mustn't carry on by itself.
        if !returning && UIApplication.shared.applicationState == .background { controls.setPlaying(false) }
        returning = false
    }

    func pictureInPictureController(_ controller: AVPictureInPictureController, setPlaying playing: Bool) { controls.setPlaying(playing) }

    func pictureInPictureControllerIsPlaybackPaused(_ controller: AVPictureInPictureController) -> Bool { controls.isPaused() }

    func pictureInPictureControllerTimeRangeForPlayback(_ controller: AVPictureInPictureController) -> CMTimeRange {
        let duration = controls.duration()
        if duration <= 0 { return CMTimeRange(start: .negativeInfinity, duration: .positiveInfinity) }
        return CMTimeRange(start: .zero, duration: CMTime(seconds: duration, preferredTimescale: 600))
    }

    func pictureInPictureController(_ controller: AVPictureInPictureController, didTransitionToRenderSize newRenderSize: CMVideoDimensions) {}

    func pictureInPictureController(_ controller: AVPictureInPictureController, skipByInterval interval: CMTime, completion done: @escaping () -> Void) {
        let duration = controls.duration()
        if duration > 0 { controls.seek(min(max(0, controls.position() + CMTimeGetSeconds(interval)), duration - 1)) }
        update(changed: false)
        done()
    }
}
