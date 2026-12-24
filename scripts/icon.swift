// Draws the app icon for every platform: swift scripts/icon.swift
// The TV in the icon fills the whole tile: its gold frame runs along the edges, with nothing around it.
// Its corners are round. iPhones and new Androids cut the corners themselves, so those files stay square.
import AppKit

let space = CGColorSpace(name: CGColorSpace.sRGB)!
func color(_ hex: Int, _ alpha: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: space, components: [CGFloat(hex >> 16 & 255) / 255, CGFloat(hex >> 8 & 255) / 255, CGFloat(hex & 255) / 255, alpha])!
}
func gradient(_ stops: [(CGFloat, CGColor)]) -> CGGradient {
    CGGradient(colorsSpace: space, colors: stops.map(\.1) as CFArray, locations: stops.map(\.0))!
}

enum Part { case whole, background, letters }

/// The dark, glowing screen.
func screen(_ c: CGContext, _ box: CGRect) {
    c.drawLinearGradient(gradient([(0, color(0x3a2b14)), (1, color(0x140c06))]), start: CGPoint(x: box.midX, y: box.maxY), end: CGPoint(x: box.midX, y: box.minY), options: [])
    c.saveGState()
    c.translateBy(x: box.midX, y: box.midY)
    c.scaleBy(x: 1, y: box.height / box.width * 0.95)
    c.drawRadialGradient(gradient([(0, color(0xa5813c, 0.95)), (0.55, color(0x7a5c28, 0.5)), (1, color(0x7a5c28, 0))]), startCenter: .zero, startRadius: 0, endCenter: .zero, endRadius: box.width * 0.56, options: [])
    c.restoreGState()
}

/// The app's own heading font, at its boldest.
let outfit: CTFontDescriptor = {
    let file = URL(fileURLWithPath: "mobile/shared/src/commonMain/composeResources/font/outfit.ttf") as CFURL
    let found = (CTFontManagerCreateFontDescriptorsFromURL(file) as! [CTFontDescriptor])[0]
    let weight = 0x77676874 // "wght"
    return CTFontDescriptorCreateCopyWithAttributes(found, [kCTFontVariationAttribute: [weight: 900]] as CFDictionary)
}()

/// "JP" with the small "tv" under the curve of the P, `width` wide, in the middle of `box`.
func letters(_ c: CGContext, _ box: CGRect, width: CGFloat) {
    func outline(_ text: String, _ size: CGFloat, _ kern: CGFloat) -> CGPath {
        let font = CTFontCreateWithFontDescriptor(outfit, size, nil)
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [.font: font, .kern: kern]))
        let path = CGMutablePath()
        for run in CTLineGetGlyphRuns(line) as! [CTRun] {
            for i in 0..<CTRunGetGlyphCount(run) {
                var glyph = CGGlyph(), at = CGPoint.zero
                CTRunGetGlyphs(run, CFRange(location: i, length: 1), &glyph)
                CTRunGetPositions(run, CFRange(location: i, length: 1), &at)
                if let shape = CTFontCreatePathForGlyph(font, glyph, nil) { path.addPath(shape, transform: CGAffineTransform(translationX: at.x, y: at.y)) }
            }
        }
        return path
    }
    let jp = outline("JP", 1000, -45), tv = outline("tv", 400, -10)
    let b = tv.boundingBoxOfPath
    let all = CGMutablePath()
    all.addPath(jp)
    // Right of the P's stem and level with its foot.
    let foot = jp.boundingBoxOfPath, small = foot.width * 0.245 / b.width
    let stem = stemEnd(jp, at: foot.minY + foot.height * 0.1)
    all.addPath(tv, transform: CGAffineTransform(translationX: stem + foot.width * 0.03 - b.minX * small, y: -b.minY * small).scaledBy(x: small, y: small))
    let bounds = all.boundingBoxOfPath, scale = width / bounds.width
    var place = CGAffineTransform(translationX: box.midX - bounds.midX * scale, y: box.midY - bounds.midY * scale).scaledBy(x: scale, y: scale)
    let shape = all.copy(using: &place)!
    let area = shape.boundingBoxOfPath
    c.saveGState()
    c.setShadow(offset: CGSize(width: 0, height: -width * 0.012), blur: width * 0.05, color: color(0x000000, 0.55))
    c.beginTransparencyLayer(auxiliaryInfo: nil)
    c.addPath(shape); c.clip()
    c.drawLinearGradient(gradient([(0, color(0xfde59a)), (0.45, color(0xe6bb58)), (1, color(0xb0802c))]), start: CGPoint(x: 0, y: area.maxY), end: CGPoint(x: 0, y: area.minY), options: [])
    c.endTransparencyLayer()
    c.restoreGState()
}

/// Where the last filled stretch ends along a line this high.
func stemEnd(_ path: CGPath, at y: CGFloat) -> CGFloat {
    var x = path.boundingBoxOfPath.maxX
    while !path.contains(CGPoint(x: x, y: y)) { x -= 1 }
    return x
}

/// `corner` rounds the outside, leaving the corners see-through; the screen inside follows it.
func draw(_ file: String, _ w: Int, _ h: Int, part: Part = .whole, corner: CGFloat = 0.22, square: Bool = false) {
    let clear = part == .letters || (part == .whole && !square)
    let radius = corner - 0.062
    let c = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0, space: space,
                      bitmapInfo: (clear ? CGImageAlphaInfo.premultipliedLast : .noneSkipLast).rawValue)!
    let box = CGRect(x: 0, y: 0, width: w, height: h), side = CGFloat(min(w, h))
    switch part {
    case .background: screen(c, box)
    // Android cuts its icons to any shape; only the middle 61% is sure to be seen.
    case .letters: letters(c, box, width: side * 0.5)
    case .whole:
        if !square {
            c.addPath(CGPath(roundedRect: box, cornerWidth: side * corner, cornerHeight: side * corner, transform: nil)); c.clip()
        }
        c.drawLinearGradient(gradient([(0, color(0xfff0bf)), (0.35, color(0xf4cf74)), (0.65, color(0xc89a3f)), (1, color(0x7d5518))]),
                             start: CGPoint(x: 0, y: box.maxY), end: CGPoint(x: box.maxX, y: 0), options: [])
        let edge = side * 0.062
        let inner = box.insetBy(dx: edge, dy: edge)
        let glass = CGPath(roundedRect: inner, cornerWidth: side * radius, cornerHeight: side * radius, transform: nil)
        c.saveGState()
        c.addPath(glass); c.clip()
        screen(c, inner)
        // A soft reflection across the top left.
        c.addEllipse(in: CGRect(x: -box.width * 0.75, y: box.height * 0.6, width: box.width * 1.7, height: box.height * 1.1)); c.clip()
        c.setFillColor(color(0xffffff, 0.085)); c.fill(box)
        c.restoreGState()
        c.addPath(glass); c.setStrokeColor(color(0xfff0c8, 0.55)); c.setLineWidth(max(1, side * 0.003)); c.strokePath()
        letters(c, box, width: side * 0.66)
    }
    let out = CGImageDestinationCreateWithURL(URL(fileURLWithPath: file) as CFURL, "public.png" as CFString, 1, nil)!
    CGImageDestinationAddImage(out, c.makeImage()!, nil)
    CGImageDestinationFinalize(out)
}

draw("design/jptv-icon-1024.png", 1024, 1024)
draw("mobile/iosApp/iosApp/Assets.xcassets/AppIcon.appiconset/icon.png", 1024, 1024, corner: 0.237, square: true)
draw("webos/icon.png", 80, 80)
draw("webos/largeIcon.png", 130, 130)
draw("tizen/icon.png", 512, 423)
draw("store-listing/icon-400.png", 400, 400)
draw("android/app/src/main/res/drawable-xhdpi/banner.png", 320, 180, corner: 0.17)
for app in ["android/app", "mobile/androidApp"] {
    let res = "\(app)/src/main/res"
    draw("\(res)/mipmap-xxxhdpi/ic_launcher.png", 192, 192)
    draw("\(res)/mipmap-xxxhdpi/ic_launcher_background.png", 432, 432, part: .background)
    draw("\(res)/mipmap-xxxhdpi/ic_launcher_letters.png", 432, 432, part: .letters)
}
