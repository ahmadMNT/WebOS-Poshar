package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.LayoutDirection
import com.zoooz.mobile.StatusBarIcons
import com.zoooz.mobile.data.Appearance
import com.zoooz.mobile.res.Res
import com.zoooz.mobile.res.outfit
import com.zoooz.mobile.text.Language
import com.zoooz.mobile.text.Word
import org.jetbrains.compose.resources.Font

/** A theme colors the whole app: the highlight and also the backgrounds, panels and text. */
class Palette(
    val id: String,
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
) {
    val highlight: Brush get() = Brush.linearGradient(listOf(light, main))

    /** The highlight color for words and icons on the page: bright on dark, deep on white. */
    val accent: Color get() = if (isLight) dark else light
    private val tint: Color get() = if (isLight) Color(0xFF19192A) else light
    val line: Color get() = tint.copy(alpha = .14f)
    val soft: Color get() = tint.copy(alpha = if (isLight) .05f else .08f)
}

val PALETTES = listOf(
    Palette(
        "gold", Color(0xFFF7DE92), Color(0xFFCFA64A), Color(0xFF8D6626), Color(0xFF0B0906),
        Color(0xFF1A150C), Color(0xFF2A2212), Color(0xFFFBF6EA), Color(0xFFB5AB97), Color(0xFF1B1204),
    ),
    Palette(
        "ruby", Color(0xFFFFB3AD), Color(0xFFE0524F), Color(0xFF8A1F2A), Color(0xFF130508),
        Color(0xFF2A0C12), Color(0xFF45131C), Color(0xFFFDF0EF), Color(0xFFC79A99), Color(0xFF2A0507),
    ),
    Palette(
        "emerald", Color(0xFFA8F0CF), Color(0xFF34B37E), Color(0xFF0F6A4A), Color(0xFF03100C),
        Color(0xFF082319), Color(0xFF0E3A29), Color(0xFFEEFAF4), Color(0xFF8FB8A6), Color(0xFF04170F),
    ),
    Palette(
        "sapphire", Color(0xFFB8D4FF), Color(0xFF4F8AE6), Color(0xFF1F428F), Color(0xFF050917),
        Color(0xFF0C1736), Color(0xFF14275A), Color(0xFFEFF4FD), Color(0xFF97A9CC), Color(0xFF050D22),
    ),
)

/** In light, every color has the same white pages; only the highlight differs. */
private fun white(id: String, light: Color, main: Color, dark: Color, ink: Color) = Palette(
    id, light, main, dark,
    bg = Color.White,
    panel = Color(0xFFF4F4F6),
    panelHigh = Color(0xFFE7E7EC),
    text = Color(0xFF15151B),
    muted = Color(0xFF6B6B76),
    ink = ink,
    isLight = true,
)

private val LIGHT_PALETTES = listOf(
    white("gold", Color(0xFFF4CF63), Color(0xFFD19F22), Color(0xFF8A6508), Color(0xFF1B1204)),
    white("ruby", Color(0xFFEE5A62), Color(0xFFCF2B39), Color(0xFF9D1422), Color.White),
    white("emerald", Color(0xFF2DB07F), Color(0xFF148A5E), Color(0xFF0B5E40), Color.White),
    white("sapphire", Color(0xFF5F90F2), Color(0xFF2F64D6), Color(0xFF1D46A8), Color.White),
)

fun paletteFor(themeId: String, appearance: Appearance): Palette {
    val list = if (appearance == Appearance.LIGHT) LIGHT_PALETTES else PALETTES
    return list.firstOrNull { it.id == themeId } ?: list[0]
}

val LocalPalette = staticCompositionLocalOf { PALETTES[0] }
val LocalLanguage = staticCompositionLocalOf { Language.EN }

/** The word in the viewer's language. */
@Composable
fun t(word: Word, vararg values: Pair<String, Any>): String = word.text(LocalLanguage.current, *values)

@Composable
fun headingFont(): FontFamily = FontFamily(Font(Res.font.outfit))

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
fun AppTheme(themeId: String, appearance: Appearance, language: Language, content: @Composable () -> Unit) {
    val palette = paletteFor(themeId, appearance)
    StatusBarIcons(lightPage = palette.isLight)
    CompositionLocalProvider(
        LocalPalette provides palette,
        LocalLanguage provides language,
        LocalLayoutDirection provides if (language == Language.AR) LayoutDirection.Rtl else LayoutDirection.Ltr,
    ) {
        MaterialTheme(colorScheme = colorScheme(palette)) {
            Surface(Modifier.fillMaxSize(), color = palette.bg, contentColor = palette.text, content = content)
        }
    }
}

/** For the player: nothing bright should surround the video, whatever the rest of the app is. */
@Composable
fun AlwaysDark(themeId: String, content: @Composable () -> Unit) {
    val palette = paletteFor(themeId, Appearance.DARK)
    CompositionLocalProvider(LocalPalette provides palette, LocalContentColor provides palette.text) {
        MaterialTheme(colorScheme = colorScheme(palette), content = content)
    }
}
