package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.zoooz.mobile.StatusBarIcons
import com.zoooz.mobile.data.AppData
import com.zoooz.mobile.data.Appearance
import com.zoooz.mobile.res.Res
import com.zoooz.mobile.res.alexandria_400
import com.zoooz.mobile.res.alexandria_700
import com.zoooz.mobile.res.almarai_400
import com.zoooz.mobile.res.almarai_700
import com.zoooz.mobile.res.archivo_400
import com.zoooz.mobile.res.archivo_700
import com.zoooz.mobile.res.ibm_plex_sans_arabic_400
import com.zoooz.mobile.res.ibm_plex_sans_arabic_700
import com.zoooz.mobile.res.inter_400
import com.zoooz.mobile.res.inter_700
import com.zoooz.mobile.res.noto_kufi_arabic_400
import com.zoooz.mobile.res.noto_kufi_arabic_700
import com.zoooz.mobile.res.outfit
import com.zoooz.mobile.res.poppins_400
import com.zoooz.mobile.res.poppins_700
import com.zoooz.mobile.res.urbanist_400
import com.zoooz.mobile.res.urbanist_700
import com.zoooz.mobile.text.Language
import com.zoooz.mobile.text.Word
import org.jetbrains.compose.resources.Font
import org.jetbrains.compose.resources.FontResource

/** The app's shapes, letters and tab bar. The colors come from [paletteFor]. The TV app has the same five, in src/ui/theme.ts. */
enum class Theme(
    val id: String,
    val word: Word,
    /** The color it was designed in. Picking the theme picks this too. */
    val color: ThemeColor,
    /** No rounded corners anywhere. */
    val square: Boolean = false,
    val button: Shape = CircleShape,
    val chip: Shape = CircleShape,
    val round: Shape = CircleShape,
    val tabs: TabStyle = TabStyle.PLAIN,
) {
    CLASSIC("classic", Word.CLASSIC, ThemeColor.GOLD),
    PRESS("press", Word.PRESS, ThemeColor.RED, true, RectangleShape, RectangleShape, RectangleShape, TabStyle.LINE),
    CINEMA("cinema", Word.CINEMA, ThemeColor.RED, button = RoundedCornerShape(12.dp), tabs = TabStyle.PILL),
    ROYAL("royal", Word.ROYAL, ThemeColor.GOLD, tabs = TabStyle.PILL),
    AURORA("aurora", Word.AURORA, ThemeColor.GREEN, true, RoundedCornerShape(3.dp), RoundedCornerShape(3.dp), RoundedCornerShape(3.dp), TabStyle.BLOCK),
}

/** How the open tab stands out: only by color, by a line, by a rounded shape, or by a block on a bar that is always black. */
enum class TabStyle { PLAIN, LINE, PILL, BLOCK }

enum class ThemeColor(val id: String, val word: Word, val swatch: Color) {
    GOLD("gold", Word.GOLD, Color(0xFFCFA64A)),
    RED("red", Word.RED, Color(0xFFD63A40)),
    BLUE("blue", Word.BLUE, Color(0xFF3F7DE0)),
    GREEN("green", Word.GREEN, Color(0xFF2FA56C)),
}

/** What was picked in Settings. Older versions had only colors, saved as the theme, and called three of them something else. */
val AppData.look: Theme get() = Theme.entries.firstOrNull { it.id == theme } ?: Theme.CLASSIC
val AppData.lookColor: ThemeColor
    get() = ThemeColor.entries.firstOrNull { it.id == color } ?: when (theme) {
        "gold" -> ThemeColor.GOLD
        "ruby" -> ThemeColor.RED
        "sapphire" -> ThemeColor.BLUE
        "emerald" -> ThemeColor.GREEN
        else -> look.color
    }

/** All the colors of the app for one theme, in one color, dark or light. */
class Palette(
    val light: Color,
    val main: Color,
    val dark: Color,
    val bg: Color,
    val panel: Color,
    val panelHigh: Color,
    val text: Color,
    val muted: Color,
    /** Text on top of the highlight. */
    val ink: Color,
    /** White pages rather than dark ones. */
    val isLight: Boolean = false,
    /** The main button. */
    val highlight: Brush = Brush.linearGradient(listOf(light, main)),
    /** For words and icons on the page: bright on dark, deep on white. */
    val accent: Color = if (isLight) dark else light,
    /** A chosen chip, and its text. */
    val chosen: Brush = highlight,
    val onChosen: Color = ink,
    private val tint: Color = if (isLight) Color(0xFF19192A) else light,
    /** A soft light in the bottom corner of the page. */
    val corner: Color? = null,
) {
    val line: Color get() = tint.copy(alpha = .14f)
    val soft: Color get() = tint.copy(alpha = if (isLight) .05f else .08f)
}

/* ---------- Classic: the whole page takes on the color ---------- */

private fun classicDark(color: ThemeColor) = when (color) {
    ThemeColor.GOLD -> Palette(
        Color(0xFFF7DE92), Color(0xFFCFA64A), Color(0xFF8D6626), Color(0xFF0B0906),
        Color(0xFF1A150C), Color(0xFF2A2212), Color(0xFFFBF6EA), Color(0xFFB5AB97), Color(0xFF1B1204),
    )
    ThemeColor.RED -> Palette(
        Color(0xFFFFB3AD), Color(0xFFE0524F), Color(0xFF8A1F2A), Color(0xFF130508),
        Color(0xFF2A0C12), Color(0xFF45131C), Color(0xFFFDF0EF), Color(0xFFC79A99), Color(0xFF2A0507),
    )
    ThemeColor.GREEN -> Palette(
        Color(0xFFA8F0CF), Color(0xFF34B37E), Color(0xFF0F6A4A), Color(0xFF03100C),
        Color(0xFF082319), Color(0xFF0E3A29), Color(0xFFEEFAF4), Color(0xFF8FB8A6), Color(0xFF04170F),
    )
    ThemeColor.BLUE -> Palette(
        Color(0xFFB8D4FF), Color(0xFF4F8AE6), Color(0xFF1F428F), Color(0xFF050917),
        Color(0xFF0C1736), Color(0xFF14275A), Color(0xFFEFF4FD), Color(0xFF97A9CC), Color(0xFF050D22),
    )
}

/** In light, every color has the same white pages; only the highlight differs. */
private fun white(light: Color, main: Color, dark: Color, ink: Color) = Palette(
    light, main, dark,
    bg = Color.White,
    panel = Color(0xFFF4F4F6),
    panelHigh = Color(0xFFE7E7EC),
    text = Color(0xFF15151B),
    muted = Color(0xFF6B6B76),
    ink = ink,
    isLight = true,
)

private fun classicLight(color: ThemeColor) = when (color) {
    ThemeColor.GOLD -> white(Color(0xFFF4CF63), Color(0xFFD19F22), Color(0xFF8A6508), Color(0xFF1B1204))
    ThemeColor.RED -> white(Color(0xFFEE5A62), Color(0xFFCF2B39), Color(0xFF9D1422), Color.White)
    ThemeColor.GREEN -> white(Color(0xFF2DB07F), Color(0xFF148A5E), Color(0xFF0B5E40), Color.White)
    ThemeColor.BLUE -> white(Color(0xFF5F90F2), Color(0xFF2F64D6), Color(0xFF1D46A8), Color.White)
}

/* ---------- The other themes. Each has [bright] for dark pages and [deep] for light ones ---------- */

private class Hue(val bright: Long, val deep: Long, val fill: List<Long> = emptyList(), val onFill: Long = 0, val panel: Long = 0, val panelHigh: Long = 0, val corner: Long = 0, val lightCorner: Long = 0)

/** Black, white and one color. */
private fun press(color: ThemeColor, isLight: Boolean): Palette {
    val hue = when (color) {
        ThemeColor.GOLD -> Hue(0xFFF2B632, 0xFF8A6200)
        ThemeColor.RED -> Hue(0xFFFF4A36, 0xFFD92614)
        ThemeColor.BLUE -> Hue(0xFF5AA3FF, 0xFF1459C9)
        ThemeColor.GREEN -> Hue(0xFF3FD07C, 0xFF0C7A41)
    }
    val accent = Color(if (isLight) hue.deep else hue.bright)
    val ink = Color(if (isLight) 0xFFFFFFFF else 0xFF0D0D0E)
    val text = Color(if (isLight) 0xFF0D0D0E else 0xFFFFFFFF)
    return Palette(
        light = Color(hue.bright), main = accent, dark = Color(hue.deep), bg = ink,
        panel = Color(if (isLight) 0xFFF1F1F2 else 0xFF1C1C1E), panelHigh = Color(if (isLight) 0xFFE4E4E6 else 0xFF29292C),
        text = text, muted = Color(if (isLight) 0xFF63636A else 0xFFA0A0A6), ink = ink, isLight = isLight,
        highlight = SolidColor(text), accent = accent, tint = text,
    )
}

/** Near black with a colored light. */
private fun cinema(color: ThemeColor, isLight: Boolean): Palette {
    val hue = when (color) {
        ThemeColor.GOLD -> Hue(0xFFF0C35A, 0xFF80600F, listOf(0xFFEFC665, 0xFFB98426), 0xFF1B1204, 0xFF1B160E, 0xFF332B1D, 0xFF543A0C, 0xFFFAECCA)
        ThemeColor.RED -> Hue(0xFFFF5965, 0xFFC90515, listOf(0xFFEE2A3C, 0xFFC90515), 0xFFFFFFFF, 0xFF1C1018, 0xFF33222B, 0xFF571018, 0xFFFFDFE2)
        ThemeColor.BLUE -> Hue(0xFF6EA8FF, 0xFF1459C9, listOf(0xFF3478EA, 0xFF184FBE), 0xFFFFFFFF, 0xFF0F1422, 0xFF202A40, 0xFF102A5E, 0xFFDAE7FF)
        ThemeColor.GREEN -> Hue(0xFF4FD98D, 0xFF0D7A41, listOf(0xFF1C9457, 0xFF0B6538), 0xFFFFFFFF, 0xFF0D1913, 0xFF1D3127, 0xFF0A462A, 0xFFD4F2E0)
    }
    val text = Color(if (isLight) 0xFF18121A else 0xFFFBF9FA)
    val bg = Color(if (isLight) 0xFFFBF9FA else 0xFF09090D)
    return Palette(
        light = Color(hue.bright), main = Color(if (isLight) hue.deep else hue.bright), dark = Color(hue.deep), bg = bg,
        panel = if (isLight) Color.White else Color(hue.panel), panelHigh = if (isLight) Color(0xFFECE7EA) else Color(hue.panelHigh),
        text = text, muted = Color(if (isLight) 0xFF6F646D else 0xFFB3ACB5), ink = Color(hue.onFill), isLight = isLight,
        highlight = Brush.verticalGradient(hue.fill.map { Color(it) }), accent = Color(if (isLight) hue.deep else hue.bright),
        chosen = SolidColor(text), onChosen = bg, tint = text, corner = Color(if (isLight) hue.lightCorner else hue.corner),
    )
}

/** Black and cream with a warm light in the corner. */
private fun royal(color: ThemeColor, isLight: Boolean): Palette {
    val hue = when (color) {
        ThemeColor.GOLD -> Hue(0xFFE2BF66, 0xFF80600F, listOf(0xFFF0D483, 0xFFB88F38), 0xFF17130B, corner = 0xFF61491A, lightCorner = 0xFFEFDBAA)
        ThemeColor.RED -> Hue(0xFFFF8478, 0xFF9C2720, listOf(0xFFF27468, 0xFFC8443B), 0xFF1C0504, corner = 0xFF5B1E1A, lightCorner = 0xFFF6CFC7)
        ThemeColor.BLUE -> Hue(0xFF8FBAFF, 0xFF1F55B0, listOf(0xFFA9CAFF, 0xFF5A8FE0), 0xFF081226, corner = 0xFF1A325E, lightCorner = 0xFFCFDDEE)
        ThemeColor.GREEN -> Hue(0xFF7FDCAC, 0xFF14683F, listOf(0xFF98E6BD, 0xFF3F9F70), 0xFF06170E, corner = 0xFF14442D, lightCorner = 0xFFCAE7CE)
    }
    val text = Color(if (isLight) 0xFF17130B else 0xFFFFF8E7)
    val accent = Color(if (isLight) hue.deep else hue.bright)
    return Palette(
        light = Color(hue.bright), main = accent, dark = Color(hue.deep), bg = Color(if (isLight) 0xFFFDF7E8 else 0xFF0A0907),
        panel = Color(if (isLight) 0xFFFFFDF6 else 0xFF1A1813), panelHigh = Color(if (isLight) 0xFFF1E6C9 else 0xFF2B2820),
        text = text, muted = Color(if (isLight) 0xFF746647 else 0xFFABA189), ink = Color(hue.onFill), isLight = isLight,
        highlight = Brush.linearGradient(hue.fill.map { Color(it) }), accent = accent,
        chosen = Brush.verticalGradient(listOf(text.copy(alpha = .26f), text.copy(alpha = .12f))), onChosen = accent,
        tint = text, corner = Color(if (isLight) hue.lightCorner else hue.corner),
    )
}

/** Warm black, white blocks and a little color. */
private fun aurora(color: ThemeColor, isLight: Boolean): Palette {
    val hue = when (color) {
        ThemeColor.GOLD -> Hue(0xFFF0C35A, 0xFF80600F, corner = 0xFF3B2D10, lightCorner = 0xFFFAE8BC)
        ThemeColor.RED -> Hue(0xFFFF7D74, 0xFFB3261E, corner = 0xFF3F1414, lightCorner = 0xFFFFD8D4)
        ThemeColor.BLUE -> Hue(0xFF78B2FF, 0xFF1459C9, corner = 0xFF122442, lightCorner = 0xFFD2E3FF)
        ThemeColor.GREEN -> Hue(0xFF62E59A, 0xFF14713F, corner = 0xFF163821, lightCorner = 0xFFD0F2DD)
    }
    val text = Color(if (isLight) 0xFF0B0A08 else 0xFFFFFFFF)
    val accent = Color(if (isLight) hue.deep else hue.bright)
    return Palette(
        light = Color(hue.bright), main = accent, dark = Color(hue.deep), bg = Color(if (isLight) 0xFFF4F6F4 else 0xFF080705),
        panel = Color(if (isLight) 0xFFFFFFFF else 0xFF1A1918), panelHigh = Color(if (isLight) 0xFFE1E6E1 else 0xFF2C2B2A),
        text = text, muted = Color(if (isLight) 0xFF5D625D else 0xFFA9A8A4), ink = Color(if (isLight) 0xFFFFFFFF else 0xFF0B0A08), isLight = isLight,
        highlight = SolidColor(text), accent = accent, tint = text, corner = Color(if (isLight) hue.lightCorner else hue.corner),
    )
}

fun paletteFor(theme: Theme, color: ThemeColor, appearance: Appearance): Palette {
    val isLight = appearance == Appearance.LIGHT
    return when (theme) {
        Theme.CLASSIC -> if (isLight) classicLight(color) else classicDark(color)
        Theme.PRESS -> press(color, isLight)
        Theme.CINEMA -> cinema(color, isLight)
        Theme.ROYAL -> royal(color, isLight)
        Theme.AURORA -> aurora(color, isLight)
    }
}

val LocalTheme = staticCompositionLocalOf { Theme.CLASSIC }

/** Rounded corners, unless the theme has none. */
@Composable
fun corners(size: Dp): Shape = if (LocalTheme.current.square) RectangleShape else RoundedCornerShape(size)

val LocalPalette = staticCompositionLocalOf { paletteFor(Theme.CLASSIC, ThemeColor.GOLD, Appearance.DARK) }
val LocalLanguage = staticCompositionLocalOf { Language.EN }

/** The word in the viewer's language. */
@Composable
fun t(word: Word, vararg values: Pair<String, Any>): String = word.text(LocalLanguage.current, *values)

@Composable
fun headingFont(): FontFamily = if (LocalTheme.current == Theme.CLASSIC) FontFamily(Font(Res.font.outfit)) else bodyFont()

@Composable
private fun family(regular: FontResource, bold: FontResource) =
    FontFamily(Font(regular, FontWeight.Normal), Font(bold, FontWeight.Bold))

/** Each theme's letters. The Arabic ones also have Latin letters, for titles in English. Classic uses the phone's own. */
@Composable
private fun bodyFont(): FontFamily {
    val arabic = LocalLanguage.current == Language.AR
    return when (LocalTheme.current) {
        Theme.CLASSIC -> FontFamily.Default
        Theme.PRESS -> if (arabic) family(Res.font.noto_kufi_arabic_400, Res.font.noto_kufi_arabic_700) else family(Res.font.archivo_400, Res.font.archivo_700)
        Theme.CINEMA -> if (arabic) family(Res.font.ibm_plex_sans_arabic_400, Res.font.ibm_plex_sans_arabic_700) else family(Res.font.inter_400, Res.font.inter_700)
        Theme.ROYAL -> if (arabic) family(Res.font.alexandria_400, Res.font.alexandria_700) else family(Res.font.urbanist_400, Res.font.urbanist_700)
        Theme.AURORA -> if (arabic) family(Res.font.almarai_400, Res.font.almarai_700) else family(Res.font.poppins_400, Res.font.poppins_700)
    }
}

@Composable
private fun typography(): Typography {
    val font = bodyFont()
    val base = Typography()
    return base.copy(
        bodyLarge = base.bodyLarge.copy(fontFamily = font),
        bodyMedium = base.bodyMedium.copy(fontFamily = font),
        bodySmall = base.bodySmall.copy(fontFamily = font),
        titleLarge = base.titleLarge.copy(fontFamily = font),
        titleMedium = base.titleMedium.copy(fontFamily = font),
        titleSmall = base.titleSmall.copy(fontFamily = font),
        labelLarge = base.labelLarge.copy(fontFamily = font),
        labelMedium = base.labelMedium.copy(fontFamily = font),
        labelSmall = base.labelSmall.copy(fontFamily = font),
        headlineSmall = base.headlineSmall.copy(fontFamily = font),
    )
}

private fun colorScheme(palette: Palette) =
    (if (palette.isLight) lightColorScheme() else darkColorScheme()).copy(
        primary = if (palette.isLight) palette.dark else palette.main,
        onPrimary = if (palette.isLight) Color.White else palette.ink,
        background = palette.bg,
        onBackground = palette.text,
        surface = palette.panel,
        onSurface = palette.text,
        onSurfaceVariant = palette.muted,
        surfaceContainerHigh = palette.panel,
        outline = palette.line,
    )

@Composable
fun AppTheme(theme: Theme, color: ThemeColor, appearance: Appearance, language: Language, content: @Composable () -> Unit) {
    val palette = paletteFor(theme, color, appearance)
    StatusBarIcons(lightPage = palette.isLight)
    CompositionLocalProvider(
        LocalTheme provides theme,
        LocalPalette provides palette,
        LocalLanguage provides language,
        LocalLayoutDirection provides if (language == Language.AR) LayoutDirection.Rtl else LayoutDirection.Ltr,
    ) {
        MaterialTheme(colorScheme = colorScheme(palette), typography = typography()) {
            Surface(Modifier.fillMaxSize(), color = palette.bg, contentColor = palette.text) {
                Box(Modifier.fillMaxSize().cornerLight(palette)) { content() }
            }
        }
    }
}

private fun Modifier.cornerLight(palette: Palette): Modifier {
    val corner = palette.corner ?: return this
    return drawBehind {
        val radius = size.maxDimension * .6f
        val center = Offset(size.width, size.height)
        drawCircle(Brush.radialGradient(listOf(corner, corner.copy(alpha = 0f)), center, radius), radius, center)
    }
}

/** For the player: nothing bright should surround the video, whatever the rest of the app is. */
@Composable
fun AlwaysDark(theme: Theme, color: ThemeColor, content: @Composable () -> Unit) {
    val palette = paletteFor(theme, color, Appearance.DARK)
    CompositionLocalProvider(LocalPalette provides palette, LocalContentColor provides palette.text) {
        MaterialTheme(colorScheme = colorScheme(palette), typography = typography(), content = content)
    }
}
