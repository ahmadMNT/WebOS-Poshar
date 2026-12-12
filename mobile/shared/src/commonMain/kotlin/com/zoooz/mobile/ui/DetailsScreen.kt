/** A movie's or series' own page. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.Episode
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.SourceData
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.data.resumePosition
import com.zoooz.mobile.data.seriesResume
import com.zoooz.mobile.data.toggleFavorite
import com.zoooz.mobile.player.formatTime
import com.zoooz.mobile.text.Word

@Composable
fun DetailsScreen(app: AppState, item: Item) {
    val colors = LocalPalette.current
    val loader = rememberLoad(item.key, app.generation) { app.library().details(item) }
    val details = (loader.state as? Load.Done)?.value
    val episodes = details?.episodes.orEmpty()
    val saved = app.saved
    val series = item.kind == Kind.SERIES
    val resume = if (series) saved.seriesResume(item.id, episodes) else null
    var chosenSeason by rememberSaveable { mutableStateOf(-1) }
    val seasons = episodes.map { it.season }.distinct()
    val season = chosenSeason.takeIf { it in seasons } ?: resume?.episode?.season ?: seasons.firstOrNull()

    val wide = LocalWide.current
    val infoBlock: @Composable () -> Unit = {
        Column(Modifier.padding(horizontal = 18.dp)) {
            Heading(item.name)
            Text(metaLine(item, details), Modifier.padding(top = 4.dp, bottom = 14.dp), color = colors.muted, fontSize = 13.sp)
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (series) {
                    val target = resume?.episode ?: episodes.firstOrNull()
                    GoldButton(
                        if (target == null) t(Word.LOADING)
                        else t(
                            if (resume != null) Word.RESUME_EPISODE else Word.PLAY_EPISODE,
                            "season" to target.season, "episode" to target.number,
                        ),
                        onClick = { if (target != null) app.play(item, target, episodes) },
                        modifier = Modifier.weight(1f),
                        icon = Icons.play,
                        enabled = target != null,
                    )
                } else {
                    val at = saved.resumePosition(item.id)
                    GoldButton(
                        if (at > 0) "${t(Word.RESUME)} · ${formatTime(at)}" else t(Word.WATCH_NOW),
                        onClick = { app.play(item) },
                        modifier = Modifier.weight(1f),
                        icon = Icons.play,
                    )
                }
                Spacer(Modifier.width(10.dp))
                val favorite = saved.isFavorite(item)
                RoundButton(
                    if (favorite) Icons.heartFull else Icons.heart,
                    t(if (favorite) Word.REMOVE_FAVORITE else Word.ADD_FAVORITE),
                    { app.store.updateSaved { toggleFavorite(item) } },
                    size = 48.dp,
                    tint = if (favorite) colors.accent else null,
                )
            }
            val plot = details?.plot ?: item.plot
            if (plot != null) Text(plot, Modifier.padding(top = 14.dp), color = colors.muted, fontSize = 14.sp, lineHeight = 20.sp)
        }
    
    }
    val rest: LazyListScope.() -> Unit = {
        when {
            loader.state is Load.Busy && series -> item {
                Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
            }
            loader.state is Load.Failed && series -> item {
                Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(errorText((loader.state as Load.Failed).error), Modifier.padding(bottom = 12.dp), color = colors.muted)
                    GoldButton(t(Word.TRY_AGAIN), loader.retry)
                }
            }
            series && episodes.isEmpty() -> item { Message(t(Word.NO_EPISODES)) }
            series -> {
                item {
                    LazyRow(
                        Modifier.padding(top = 18.dp, bottom = 12.dp),
                        contentPadding = PaddingValues(horizontal = 18.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        items(seasons) { n -> Chip(t(Word.SEASON, "n" to n), n == season, { chosenSeason = n }) }
                    }
                }
                items(episodes.filter { it.season == season }, key = { it.id }) { episode ->
                    EpisodeRow(episode, saved, current = false) { app.play(item, episode, episodes) }
                }
            }
        }
    }
    if (wide) {
        // Poster beside the details, and the episodes down the right.
        Row(Modifier.fillMaxSize()) {
            Box(Modifier.width(330.dp).fillMaxHeight().padding(start = 24.dp, top = 24.dp, end = 8.dp)) {
                Picture(details?.image ?: item.image, item.name, Modifier.fillMaxWidth().aspectRatio(2f / 3f).clip(RoundedCornerShape(22.dp)))
                BackButton({ app.pop() }, Modifier.padding(10.dp))
            }
            LazyColumn(Modifier.weight(1f).fillMaxHeight(), contentPadding = PaddingValues(top = 24.dp, bottom = 24.dp)) {
                item { infoBlock() }
                rest()
            }
        }
    } else {
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
        item {
            Box(Modifier.fillMaxWidth().height(280.dp)) {
                Picture(details?.backdrop ?: item.backdrop ?: details?.image ?: item.image, item.name, Modifier.fillMaxSize(), initials = false)
                Box(Modifier.fillMaxSize().background(Brush.verticalGradient(.5f to Color.Transparent, 1f to colors.bg)))
                BackButton({ app.pop() }, Modifier.padding(14.dp))
            }
        }
            item { infoBlock() }
            rest()
        }
    }
}

@Composable
fun EpisodeRow(episode: Episode, saved: SourceData, current: Boolean, onClick: () -> Unit) {
    val colors = LocalPalette.current
    Row(
        Modifier.fillMaxWidth().clickable(onClick = onClick).padding(horizontal = 18.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(112.dp, 66.dp).clip(RoundedCornerShape(10.dp))) {
            Picture(episode.image, episode.number.toString(), Modifier.fillMaxSize())
            WatchedBar(saved, episode.id)
        }
        Text(
            "${episode.number} · ${episode.title}",
            Modifier.weight(1f).padding(start = 12.dp),
            color = if (current) colors.accent else colors.text,
            fontSize = 14.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
