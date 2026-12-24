package com.zoooz.mobile.ui

import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.foundation.layout.offset
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.zoooz.mobile.data.CardShape
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.TitlePlace
import com.zoooz.mobile.data.LoadError
import com.zoooz.mobile.data.SourceData
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.text.Word
import kotlinx.coroutines.CancellationException

@Composable
fun RoundButton(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = 42.dp,
    enabled: Boolean = true,
    highlighted: Boolean = false,
    tint: Color? = null,
) {
    val colors = LocalPalette.current
    Box(
        modifier
            .size(size)
            .alpha(if (enabled) 1f else .35f)
            .clip(CircleShape)
            .then(if (highlighted) Modifier.background(colors.highlight) else Modifier.background(colors.panel.copy(alpha = .78f)))
            .border(1.dp, colors.line, CircleShape)
            .clickable(enabled = enabled, onClickLabel = label, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, label, Modifier.size(size * .5f), tint = tint ?: if (highlighted) colors.ink else colors.text)
    }
}

/** The back arrow points the other way in Arabic. */
@Composable
fun BackButton(onClick: () -> Unit, modifier: Modifier = Modifier) {
    val mirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    RoundButton(Icons.back, t(Word.BACK), onClick, modifier.graphicsLayer { scaleX = if (mirrored) -1f else 1f })
}

@Composable
fun GoldButton(text: String, onClick: () -> Unit, modifier: Modifier = Modifier, icon: ImageVector? = null, enabled: Boolean = true) {
    val colors = LocalPalette.current
    Row(
        modifier
            .height(48.dp)
            .alpha(if (enabled) 1f else .5f)
            .clip(CircleShape)
            .background(colors.highlight)
            .clickable(enabled = enabled, onClick = onClick)
            .padding(horizontal = 22.dp),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(18.dp), tint = colors.ink)
            Spacer(Modifier.width(8.dp))
        }
        Text(text, color = colors.ink, fontWeight = FontWeight.Bold, fontSize = 15.sp, maxLines = 1)
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun Chip(text: String, selected: Boolean, onClick: () -> Unit, icon: ImageVector? = null, onLongClick: (() -> Unit)? = null, modifier: Modifier = Modifier) {
    val colors = LocalPalette.current
    val color = if (selected) colors.ink else colors.text
    Row(
        modifier
            .height(38.dp)
            .clip(CircleShape)
            .then(if (selected) Modifier.background(colors.highlight) else Modifier.background(colors.soft).border(1.dp, colors.line, CircleShape))
            .combinedClickable(onClick = onClick, onLongClick = onLongClick)
            .padding(horizontal = 15.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(icon, null, Modifier.size(15.dp), tint = color)
            Spacer(Modifier.width(6.dp))
        }
        Text(text, color = color, fontSize = 14.sp, fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal, maxLines = 1)
    }
}

/** A picture from the provider, over a colored panel with the first letters in case it never arrives. */
@Composable
fun Picture(url: String?, name: String, modifier: Modifier = Modifier, contain: Boolean = false, initials: Boolean = true) {
    val colors = LocalPalette.current
    var loaded by remember(url) { mutableStateOf(false) }
    Box(modifier.background(Brush.verticalGradient(listOf(colors.panelHigh, colors.panel))), contentAlignment = Alignment.Center) {
        if (initials && !loaded) {
            val letters = name.split(' ').filter { it.isNotEmpty() }.take(2).joinToString("") { it.take(1) }.uppercase()
            Text(letters, color = colors.accent, fontWeight = FontWeight.Bold, fontSize = 18.sp)
        }
        if (url != null) {
            AsyncImage(
                model = url,
                contentDescription = null,
                modifier = Modifier.fillMaxSize().padding(if (contain) 6.dp else 0.dp),
                contentScale = if (contain) ContentScale.Fit else ContentScale.Crop,
                onSuccess = { loaded = true },
            )
        }
    }
}

/** How far into a movie or episode the viewer got, along the bottom edge. */
@Composable
fun BoxScope.WatchedBar(saved: SourceData, id: String) {
    val at = saved.progress[id] ?: return
    if (at.duration <= 0) return
    Box(Modifier.align(Alignment.BottomStart).fillMaxWidth().height(4.dp).background(Color.White.copy(alpha = .22f))) {
        Box(Modifier.fillMaxWidth((at.position / at.duration).toFloat().coerceIn(0f, 1f)).height(4.dp).background(LocalPalette.current.main))
    }
}

/** A title card: picture, name, a heart when it's a favorite. The [modifier] gives its width; its shape comes from Settings. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun Card(item: Item, saved: SourceData, onClick: () -> Unit, onLongClick: () -> Unit, modifier: Modifier, onRemove: (() -> Unit)? = null, isNew: Boolean = false) {
    val tall = LocalCardShape.current == CardShape.TALL
    val under = LocalTitlePlace.current == TitlePlace.UNDER
    Column(modifier.clip(RoundedCornerShape(14.dp)).combinedClickable(onClick = onClick, onLongClick = onLongClick)) {
        Box(Modifier.fillMaxWidth().aspectRatio(if (tall) 2f / 3f else 1.53f).clip(RoundedCornerShape(14.dp))) {
            Picture(
                url = if (tall) item.image ?: item.backdrop else item.backdrop ?: item.image,
                name = item.name,
                modifier = Modifier.fillMaxSize(),
                contain = item.kind == Kind.LIVE,
            )
            if (!under) {
                Box(Modifier.fillMaxSize().background(Brush.verticalGradient(.45f to Color.Transparent, 1f to Color.Black.copy(alpha = .88f))))
                CardTitle(item.name, Color.White, Modifier.align(Alignment.BottomStart).padding(horizontal = 9.dp, vertical = 8.dp))
            }
            if (saved.isFavorite(item)) {
                Icon(Icons.heartFull, null, Modifier.align(Alignment.TopEnd).padding(7.dp).size(17.dp), tint = LocalPalette.current.light)
            }
            WatchedBar(saved, item.id)
            if (isNew) {
                // A red band across the top-left corner.
                Box(
                    Modifier.align(Alignment.TopStart).offset(x = (-26).dp, y = 19.dp).width(112.dp).rotate(-45f)
                        .background(Color(0xFFE5424F)).padding(vertical = 2.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(t(Word.NEW_LABEL), color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = 1.sp)
                }
            }
            if (onRemove != null) {
                Box(
                    Modifier.align(Alignment.TopStart).padding(6.dp).size(26.dp).clip(CircleShape).background(Color.Black.copy(alpha = .6f))
                        .clickable(onClickLabel = t(Word.REMOVE_LATEST), onClick = onRemove),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.close, t(Word.REMOVE_LATEST), Modifier.size(14.dp), tint = Color.White) }
            }
        }
        // Always two lines tall, so the cards line up.
        if (under) CardTitle(item.name, LocalPalette.current.text, Modifier.padding(start = 4.dp, end = 4.dp, top = 6.dp, bottom = 2.dp), minLines = 2)
    }
}

@Composable
private fun CardTitle(name: String, color: Color, modifier: Modifier, minLines: Int = 1) {
    val scale = LocalTitleScale.current
    Text(
        name, modifier, color = color, fontSize = 12.5.sp * scale, lineHeight = 15.sp * scale, fontWeight = FontWeight.Bold,
        minLines = minLines, maxLines = 2, overflow = TextOverflow.Ellipsis,
    )
}

@Composable
fun Loading(text: String) {
    Column(Modifier.fillMaxSize(), Arrangement.Center, Alignment.CenterHorizontally) {
        CircularProgressIndicator(color = LocalPalette.current.main)
        Text(text, Modifier.padding(top = 16.dp), color = LocalPalette.current.muted)
    }
}

@Composable
fun Message(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 48.dp),
        color = LocalPalette.current.muted,
        textAlign = TextAlign.Center,
    )
}

@Composable
fun Problem(message: String, onRetry: () -> Unit, onSettings: (() -> Unit)? = null) {
    Column(Modifier.fillMaxSize().padding(32.dp), Arrangement.Center, Alignment.CenterHorizontally) {
        Text(t(Word.SOMETHING_WRONG), fontSize = 24.sp, fontFamily = headingFont())
        Text(message, Modifier.padding(top = 10.dp, bottom = 24.dp), color = LocalPalette.current.muted, textAlign = TextAlign.Center)
        GoldButton(t(Word.TRY_AGAIN), onRetry)
        if (onSettings != null) {
            Spacer(Modifier.height(12.dp))
            Chip(t(Word.SETTINGS), false, onSettings, Icons.settings)
        }
    }
}

sealed interface Load<out T> {
    data object Busy : Load<Nothing>
    class Done<T>(val value: T) : Load<T>
    class Failed(val error: Throwable) : Load<Nothing>
}

class Loader<T>(val state: Load<T>, val retry: () -> Unit)

/** Runs [load] again when a key changes or the viewer asks to retry. */
@Composable
fun <T> rememberLoad(vararg keys: Any?, load: suspend () -> T): Loader<T> {
    var attempt by remember(*keys) { mutableStateOf(0) }
    var state by remember(*keys) { mutableStateOf<Load<T>>(Load.Busy) }
    LaunchedEffect(*keys, attempt) {
        state = Load.Busy
        state = try {
            Load.Done(load())
        } catch (e: CancellationException) {
            throw e
        } catch (e: Throwable) {
            Load.Failed(e)
        }
    }
    return Loader(state) { attempt++ }
}

@Composable
fun errorText(error: Throwable): String =
    if (error is LoadError) t(error.word, *error.values) else error.message ?: t(Word.SOMETHING_WRONG)
