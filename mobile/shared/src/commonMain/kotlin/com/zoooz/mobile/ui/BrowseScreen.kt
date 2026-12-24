/** Movies, Series and Live TV: categories across the top, their titles below. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.ALL
import com.zoooz.mobile.data.CategoryEntry
import com.zoooz.mobile.data.FAVORITES
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.LATEST
import com.zoooz.mobile.data.Order
import com.zoooz.mobile.data.categoryList
import com.zoooz.mobile.data.hasDates
import com.zoooz.mobile.data.inOrder
import com.zoooz.mobile.data.isFavorite
import com.zoooz.mobile.data.itemsInCategory
import com.zoooz.mobile.data.pinnedOf
import com.zoooz.mobile.data.toggleFavorite
import com.zoooz.mobile.data.removeLatest
import com.zoooz.mobile.data.togglePin
import com.zoooz.mobile.text.Word
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.style.TextAlign
import com.zoooz.mobile.data.CardShape
import com.zoooz.mobile.data.ChannelLayout
import com.zoooz.mobile.data.Program
import com.zoooz.mobile.data.onAir
import kotlin.time.Clock
import kotlin.time.ExperimentalTime
import kotlinx.coroutines.delay

private fun wordFor(kind: Kind) = when (kind) {
    Kind.LIVE -> Word.LIVE_TV
    Kind.MOVIE -> Word.MOVIES
    Kind.SERIES -> Word.SERIES
}

private fun wordFor(order: Order) = when (order) {
    Order.AZ -> Word.ORDER_AZ
    Order.ZA -> Word.ORDER_ZA
    Order.OLDEST -> Word.ORDER_OLDEST
    Order.NEWEST -> Word.ORDER_NEWEST
}

@Composable
fun BrowseScreen(app: AppState, kind: Kind) {
    val loader = rememberLoad(app.data.active?.id, app.generation, kind) { app.library().catalog(kind) }
    var selected by rememberSaveable { mutableStateOf(ALL) }
    Column(Modifier.fillMaxSize()) {
        TopBar(app, kind) { Heading(t(wordFor(kind))) }
        when (val state = loader.state) {
            Load.Busy -> Loading(t(Word.LOADING))
            is Load.Failed -> Problem(errorText(state.error), loader.retry) { app.push(Screen.Settings) }
            is Load.Done -> {
                val catalog = state.value
                val saved = app.saved
                val categories = remember(catalog, saved.pinned) { categoryList(catalog.categories, saved.pinnedOf(kind)) }
                // Channels keep their numbers' order, and Latest is about what you opened last.
                val canOrder = kind != Kind.LIVE && selected != LATEST
                val dated = remember(catalog) { hasDates(catalog.items) }
                val orders = if (dated) Order.entries else listOf(Order.AZ, Order.ZA)
                val order = app.data.order[kind]?.takeIf { canOrder && it in orders }
                val items = remember(catalog, selected, order, saved.favorites, saved.latest) {
                    saved.itemsInCategory(kind, catalog.items, selected).inOrder(order)
                }
                val orderButton: @Composable (Modifier) -> Unit = { modifier ->
                    if (canOrder) OrderButton(app, kind, orders, order, modifier)
                }
                val menu = itemMenu(app, inLatest = selected == LATEST)
                val wide = LocalWide.current
                // In Latest, each item has a cross that takes it out of the list. Pressing and holding does the same.
                val removeFromLatest: (Item) -> (() -> Unit)? = { item ->
                    if (selected == LATEST) ({ app.store.updateSaved { removeLatest(item) } }) else null
                }
                val body: @Composable () -> Unit = {
                    when {
                        items.isEmpty() -> Message(
                            t(
                                when (selected) {
                                    FAVORITES -> Word.NO_FAVORITES
                                    LATEST -> Word.NO_LATEST
                                    else -> Word.EMPTY_CATEGORY
                                },
                            ),
                        )
                        kind == Kind.LIVE -> {
                            val names = remember(catalog) { catalog.categories.associate { it.id to it.name } }
                            if (app.data.channelLayout == ChannelLayout.GRID) {
                                LazyVerticalGrid(
                                    // Channel logos are the same in both shapes.
                                    posterColumns(CardShape.TALL),
                                    contentPadding = PaddingValues(start = 14.dp, end = 14.dp, bottom = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp),
                                ) {
                                    items(items, key = { it.key }) { item ->
                                        ChannelTile(app, item, { app.open(item, items) }, { menu(item) }, onRemove = removeFromLatest(item))
                                    }
                                }
                            } else {
                                val now = rememberNow()
                                // One under another on a phone, in as many columns as fit on a bigger screen.
                                LazyVerticalGrid(
                                    if (wide) GridCells.Adaptive(340.dp) else GridCells.Fixed(1),
                                    contentPadding = PaddingValues(start = 14.dp, end = 14.dp, bottom = 12.dp),
                                    horizontalArrangement = Arrangement.spacedBy(18.dp),
                                ) {
                                    items(items, key = { it.key }) { item ->
                                        Channel(app, item, names[item.categoryId].orEmpty(), now, { app.open(item, items) }, { menu(item) }, onRemove = removeFromLatest(item))
                                    }
                                }
                            }
                        }
                        // A new order starts from the top.
                        else -> key(order) {
                            Posters(app, items, menu, onRemove = if (selected == LATEST) ({ item -> app.store.updateSaved { removeLatest(item) } }) else null) { app.open(it) }
                        }
                    }
                }
                if (LocalRail.current) {
                    // A tablet held sideways: the categories are a list on the left.
                    Row(Modifier.fillMaxSize()) {
                        CategoryList(app, kind, categories, selected) { selected = it }
                        Column(Modifier.weight(1f).fillMaxHeight()) {
                            orderButton(Modifier.align(Alignment.End).padding(end = 18.dp, bottom = 10.dp))
                            Box(Modifier.weight(1f).fillMaxWidth()) { body() }
                        }
                    }
                } else {
                    Categories(app, kind, categories, selected, orderButton) { selected = it }
                    body()
                }
            }
        }
    }
}

@Composable
private fun Categories(
    app: AppState, kind: Kind, categories: List<CategoryEntry>, selected: String,
    orderButton: @Composable (Modifier) -> Unit, onSelect: (String) -> Unit,
) {
    val chosen = categories.firstOrNull { it.id == selected && !it.builtIn }
    Row(Modifier.padding(top = 2.dp, bottom = 12.dp), verticalAlignment = Alignment.CenterVertically) {
        LazyRow(
            Modifier.weight(1f),
            contentPadding = PaddingValues(start = 18.dp, end = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            items(categories, key = { it.id }) { category -> CategoryChip(app, kind, category, selected, onSelect) }
        }
        // Pinning is one tap on the category you are looking at, no long press needed.
        if (chosen != null) {
            PinButton(app, kind, chosen, Modifier.padding(end = if (kind == Kind.LIVE) 18.dp else 8.dp))
        }
        orderButton(Modifier.padding(end = 18.dp))
    }
}

/** Opens the list of orders. Picking the one in use again goes back to the provider's own. */
@Composable
private fun OrderButton(app: AppState, kind: Kind, orders: List<Order>, current: Order?, modifier: Modifier = Modifier) {
    val language = LocalLanguage.current
    RoundButton(
        Icons.order,
        t(Word.ORDER),
        {
            app.menu = Menu(
                Word.ORDER.text(language),
                orders.map { order ->
                    MenuChoice(wordFor(order).text(language), Icons.check.takeIf { order == current }) {
                        app.store.update { it.copy(order = if (order == current) it.order - kind else it.order + (kind to order)) }
                    }
                },
            )
        },
        modifier,
        size = 38.dp,
        highlighted = current != null,
    )
}

/** Pins a category to the top of the list, or takes it off again. */
@Composable
private fun PinButton(app: AppState, kind: Kind, category: CategoryEntry, modifier: Modifier = Modifier, size: Dp = 38.dp) {
    RoundButton(
        Icons.pin,
        t(if (category.pinned) Word.UNPIN else Word.PIN),
        { app.store.updateSaved { togglePin(kind, category.id) } },
        modifier,
        size = size,
        highlighted = category.pinned,
    )
}

/** The same categories, one under another, for a wide screen. */
@Composable
private fun CategoryList(app: AppState, kind: Kind, categories: List<CategoryEntry>, selected: String, onSelect: (String) -> Unit) {
    LazyColumn(
        Modifier.width(250.dp).fillMaxHeight(),
        contentPadding = PaddingValues(start = 18.dp, end = 8.dp, top = 2.dp, bottom = 12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items(categories, key = { it.id }) { category ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                CategoryChip(app, kind, category, selected, onSelect, Modifier.weight(1f))
                if (!category.builtIn) {
                    PinButton(app, kind, category, Modifier.padding(start = 6.dp), size = 34.dp)
                }
            }
        }
    }
}

@Composable
private fun CategoryChip(app: AppState, kind: Kind, category: CategoryEntry, selected: String, onSelect: (String) -> Unit, modifier: Modifier = Modifier) {
    val language = LocalLanguage.current
    val name = when (category.id) {
        ALL -> t(Word.ALL)
        FAVORITES -> t(Word.FAVORITES)
        LATEST -> t(Word.LATEST)
        else -> category.name
    }
    Chip(
        name,
        selected = category.id == selected,
        onClick = { onSelect(category.id) },
        icon = when {
            category.id == FAVORITES -> Icons.heart
            category.pinned -> Icons.pin
            else -> null
        },
        onLongClick = if (category.builtIn) null else {
            {
                app.menu = Menu(
                    category.name,
                    listOf(
                        MenuChoice((if (category.pinned) Word.UNPIN else Word.PIN).text(language), Icons.pin) {
                            app.store.updateSaved { togglePin(kind, category.id) }
                        },
                    ),
                )
            }
        },
        modifier = modifier,
    )
}

/** Three across on a phone, or two when the cards are wide; more on a bigger screen or with smaller items. */
@Composable
private fun posterColumns(shape: CardShape = LocalCardShape.current) =
    GridCells.Adaptive((if (shape == CardShape.TALL) (if (LocalWide.current) 150.dp else 104.dp) else (if (LocalWide.current) 210.dp else 150.dp)) * LocalItemScale.current)

/** Titles as posters. */
@Composable
fun Posters(app: AppState, items: List<Item>, onHold: (Item) -> Unit, header: String? = null, onRemove: ((Item) -> Unit)? = null, onOpen: (Item) -> Unit) {
    LazyVerticalGrid(
        posterColumns(),
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (header != null) {
            item(span = { GridItemSpan(maxLineSpan) }) { Text(header, fontWeight = FontWeight.Bold, fontSize = 16.sp) }
        }
        items(items, key = { it.key }) { item ->
            Card(item, app.saved, { onOpen(item) }, { onHold(item) }, Modifier.fillMaxWidth(), onRemove = onRemove?.let { remove -> { remove(item) } })
        }
    }
}

/** Unix seconds, moving on every half minute. */
@OptIn(ExperimentalTime::class)
@Composable
private fun rememberNow(): Long {
    var now by remember { mutableStateOf(Clock.System.now().epochSeconds) }
    LaunchedEffect(Unit) {
        while (true) {
            delay(30_000)
            now = Clock.System.now().epochSeconds
        }
    }
    return now
}

/** A channel in the grid: its logo with the name below. */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun ChannelTile(app: AppState, item: Item, onClick: () -> Unit, onHold: () -> Unit, onRemove: (() -> Unit)?) {
    val colors = LocalPalette.current
    val scale = LocalTitleScale.current
    Box(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(colors.panel)
            .border(1.dp, colors.line, RoundedCornerShape(16.dp))
            .combinedClickable(onClick = onClick, onLongClick = onHold),
    ) {
        Column(Modifier.fillMaxWidth().padding(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Picture(item.image, item.name, Modifier.fillMaxWidth(.8f).aspectRatio(1.4f).clip(RoundedCornerShape(12.dp)), contain = true)
            Text(
                item.name, Modifier.padding(top = 7.dp),
                fontWeight = FontWeight.SemiBold, fontSize = 12.5.sp * scale, lineHeight = 15.sp * scale,
                // Always two lines tall, so the tiles line up.
                minLines = 2, maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center,
            )
        }
        if (app.saved.isFavorite(item)) {
            Icon(Icons.heartFull, null, Modifier.align(Alignment.TopEnd).padding(7.dp).size(16.dp), tint = colors.accent)
        }
        if (onRemove != null) {
            Box(
                Modifier.align(Alignment.TopStart).padding(5.dp).size(26.dp).clip(CircleShape).background(Color.Black.copy(alpha = .6f))
                    .clickable(onClickLabel = t(Word.REMOVE_LATEST), onClick = onRemove),
                contentAlignment = Alignment.Center,
            ) { Icon(Icons.close, t(Word.REMOVE_LATEST), Modifier.size(14.dp), tint = Color.White) }
        }
    }
}

/** A channel in the list: round logo, name, and what is on now (or its category when there is no guide). */
@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun Channel(app: AppState, item: Item, category: String, now: Long, onClick: () -> Unit, onHold: () -> Unit, onRemove: (() -> Unit)? = null) {
    val colors = LocalPalette.current
    val favorite = app.saved.isFavorite(item)
    var programs by remember(item.key) { mutableStateOf(emptyList<Program>()) }
    val program = programs.onAir(now)
    LaunchedEffect(item.key, program == null, now / 900) {
        // Rows that only fly past while scrolling don't ask the provider for anything.
        delay(400)
        programs = app.library().guide(item, now)
    }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).combinedClickable(onClick = onClick, onLongClick = onHold)) {
        Row(Modifier.padding(start = 6.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            Picture(item.image, item.name, Modifier.size(46.dp * LocalItemScale.current).clip(CircleShape), contain = true)
            Column(Modifier.weight(1f).padding(horizontal = 13.dp)) {
                Text(item.name, fontWeight = FontWeight.SemiBold, fontSize = 15.sp * LocalTitleScale.current, lineHeight = 19.sp * LocalTitleScale.current, maxLines = 2, overflow = TextOverflow.Ellipsis)
                val below = program?.title ?: category
                if (below.isNotEmpty()) {
                    Text(
                        below, color = colors.muted, fontSize = 12.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        fontStyle = if (program != null) FontStyle.Italic else FontStyle.Normal,
                    )
                }
            }
            if (onRemove != null) {
                IconButton(onRemove) { Icon(Icons.close, t(Word.REMOVE_LATEST), Modifier.size(20.dp), tint = colors.muted) }
            }
            IconButton({ app.store.updateSaved { toggleFavorite(item) } }) {
                Icon(
                    if (favorite) Icons.heartFull else Icons.heart,
                    t(if (favorite) Word.REMOVE_FAVORITE else Word.ADD_FAVORITE),
                    Modifier.size(22.dp),
                    tint = if (favorite) colors.accent else colors.muted,
                )
            }
        }
        if (program != null) {
            Box(Modifier.fillMaxWidth().height(2.dp).background(colors.line)) {
                val share = (now - program.start).toFloat() / (program.end - program.start)
                Box(Modifier.fillMaxWidth(share.coerceIn(0f, 1f)).height(2.dp).background(colors.main))
            }
        } else {
            Box(Modifier.fillMaxWidth().height(1.dp).background(colors.line))
        }
    }
}

@Composable
fun FavoritesScreen(app: AppState) {
    val favorites = app.saved.favorites
    val menu = itemMenu(app)
    Column(Modifier.fillMaxSize()) {
        TopBar(app, null) { Heading(t(Word.FAVORITES)) }
        if (favorites.isEmpty()) {
            Message(t(Word.NO_FAVORITES))
            return@Column
        }
        LazyVerticalGrid(
            posterColumns(),
            Modifier.fillMaxSize(),
            contentPadding = PaddingValues(start = 18.dp, end = 18.dp, bottom = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            listOf(Kind.MOVIE, Kind.SERIES, Kind.LIVE).forEach { kind ->
                val items = favorites.filter { it.kind == kind }
                if (items.isEmpty()) return@forEach
                item(key = "header $kind", span = { GridItemSpan(maxLineSpan) }) {
                    Text(t(wordFor(kind)), Modifier.padding(top = 6.dp), fontWeight = FontWeight.Bold, fontSize = 16.sp)
                }
                items(items, key = { it.key }) { item ->
                    Card(
                        item, app.saved, { app.open(item, items) }, { menu(item) },
                        Modifier.fillMaxWidth(),
                    )
                }
            }
        }
    }
}
