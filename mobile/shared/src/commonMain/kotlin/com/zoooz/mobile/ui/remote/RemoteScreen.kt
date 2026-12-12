/** The phone as a remote for a TV on the same Wi-Fi: connect once, then Remote, Search and Setup. */
package com.zoooz.mobile.ui.remote

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.TvClient
import com.zoooz.mobile.data.TvError
import com.zoooz.mobile.data.TvLink
import com.zoooz.mobile.data.TvState
import com.zoooz.mobile.data.pairWithCode
import com.zoooz.mobile.data.parseAddress
import com.zoooz.mobile.data.parsePairLink
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.ui.AppState
import com.zoooz.mobile.ui.BackButton
import com.zoooz.mobile.ui.GoldButton
import com.zoooz.mobile.ui.Heading
import com.zoooz.mobile.ui.Icons
import com.zoooz.mobile.ui.LocalLanguage
import com.zoooz.mobile.ui.LocalPalette
import com.zoooz.mobile.ui.Menu
import com.zoooz.mobile.ui.MenuChoice
import com.zoooz.mobile.ui.PairLinks
import com.zoooz.mobile.rememberQrScanner
import com.zoooz.mobile.ui.t
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private enum class RemoteTab(val word: Word) { REMOTE(Word.REMOTE), SEARCH(Word.SEARCH), SETUP(Word.SETUP) }

/** What every tab needs to talk to the TV. Problems show in one place at the top. */
class Tv(val client: TvClient, val send: (suspend TvClient.() -> Unit) -> Unit, val report: (TvError?) -> Unit)

@Composable
fun RemoteScreen(app: AppState) {
    val link = app.data.tv
    if (link == null) ConnectScreen(app) else key(link) { Connected(app, link) }
}

@Composable
fun reasonText(reason: String): String = when (reason) {
    "offline" -> t(Word.TV_OFFLINE)
    "unauthorized" -> t(Word.PAIR_AGAIN)
    "code" -> t(Word.WRONG_CODE)
    "wait" -> t(Word.WAIT_CODE)
    else -> reason
}

@Composable
private fun ConnectScreen(app: AppState) {
    val colors = LocalPalette.current
    var address by rememberSaveable { mutableStateOf("") }
    var code by rememberSaveable { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var problem by remember { mutableStateOf<Word?>(null) }
    var reason by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    // The same question as when the camera app opens the TV's link: "use your phone as a remote for the TV at ...?"
    val scan = rememberQrScanner(t(Word.SCAN_HINT), t(Word.CAMERA_DENIED)) { text ->
        if (parsePairLink(text) == null) problem = Word.NOT_TV_CODE else PairLinks.pending = text
    }

    fun connect() {
        if (busy) return
        reason = null
        val found = parseAddress(address)
        problem = when {
            address.isBlank() || code.isBlank() -> Word.FILL_ALL
            found == null -> Word.BAD_ADDRESS
            else -> null
        }
        if (problem != null || found == null) return
        busy = true
        scope.launch {
            try {
                val link = pairWithCode(found.first, found.second, code)
                app.store.update { it.copy(tv = link) }
            } catch (e: TvError) {
                reason = e.reason
            } finally {
                busy = false
            }
        }
    }

    Column(
        Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Box(Modifier.fillMaxWidth()) { BackButton({ app.pop() }) }
        Box(Modifier.padding(top = 18.dp).size(88.dp).clip(CircleShape).background(colors.panel), Alignment.Center) {
            Icon(Icons.liveTv, null, Modifier.size(42.dp), tint = colors.accent)
        }
        Heading(t(Word.CONNECT_TV))
        Text(t(Word.CONNECT_HELP), color = colors.muted, textAlign = TextAlign.Center, fontSize = 14.sp)
        GoldButton(
            t(Word.SCAN_QR), { problem = null; reason = null; scan() }, Modifier.fillMaxWidth().padding(top = 4.dp), icon = Icons.qr,
        )
        Text(t(Word.OR_TYPE), Modifier.padding(top = 12.dp), color = colors.muted, fontSize = 13.sp)
        OutlinedTextField(
            address, { address = it }, Modifier.fillMaxWidth(),
            label = { Text(t(Word.TV_ADDRESS)) }, singleLine = true, shape = RoundedCornerShape(16.dp),
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.None, keyboardType = KeyboardType.Uri, autoCorrectEnabled = false),
        )
        OutlinedTextField(
            code, { code = it }, Modifier.fillMaxWidth(),
            label = { Text(t(Word.TV_CODE)) }, singleLine = true, shape = RoundedCornerShape(16.dp),
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        )
        problem?.let { Text(t(it), color = colors.accent) }
        reason?.let { Text(reasonText(it), color = colors.accent, textAlign = TextAlign.Center) }
        GoldButton(t(if (busy) Word.CONNECTING else Word.CONNECT), { connect() }, Modifier.fillMaxWidth(), enabled = !busy)
    }
}

@Composable
private fun Connected(app: AppState, link: TvLink) {
    val colors = LocalPalette.current
    val language = LocalLanguage.current
    val client = remember { TvClient(link) }
    val scope = rememberCoroutineScope()
    var tab by rememberSaveable { mutableStateOf(RemoteTab.REMOTE) }
    var state by remember { mutableStateOf<TvState?>(null) }
    var problem by remember { mutableStateOf<String?>(null) }

    // Keeps "what's playing" and the connection light up to date.
    LaunchedEffect(client) {
        while (true) {
            try {
                state = client.state()
                if (problem == "offline" || problem == "unauthorized") problem = null
            } catch (e: TvError) {
                problem = e.reason
            }
            delay(1500)
        }
    }
    // A message about something that went wrong goes away by itself.
    LaunchedEffect(problem) {
        if (problem != null && problem != "offline" && problem != "unauthorized") {
            delay(5000)
            problem = null
        }
    }

    val tv = remember {
        Tv(
            client = client,
            send = { action ->
                scope.launch {
                    try {
                        client.action()
                        state = client.state()
                    } catch (e: TvError) {
                        problem = e.reason
                    }
                }
            },
            report = { problem = it?.reason },
        )
    }
    val online = state != null && problem != "offline" && problem != "unauthorized"

    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            BackButton({ app.pop() })
            Spacer(Modifier.weight(1f))
            Row(
                Modifier.clip(CircleShape).border(1.dp, colors.line, CircleShape)
                    .clickable {
                        app.menu = Menu(
                            "${link.name} · ${link.host}",
                            listOf(MenuChoice(Word.DISCONNECT.text(language), Icons.close) { app.store.update { it.copy(tv = null) } }),
                        )
                    }
                    .padding(horizontal = 13.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(8.dp).clip(CircleShape).background(if (online) Color(0xFF22B573) else Color(0xFFE0524F)))
                Text(state?.name ?: link.name, Modifier.padding(start = 8.dp), fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
        }
        Segments(
            RemoteTab.entries.map { Segment(t(it.word)) },
            tab.ordinal,
            { tab = RemoteTab.entries[it] },
            Modifier.padding(horizontal = 16.dp),
        )
        problem?.let {
            Text(reasonText(it), Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 6.dp), color = colors.accent, fontSize = 13.sp, textAlign = TextAlign.Center)
        }
        Box(Modifier.weight(1f).fillMaxWidth().padding(top = 10.dp)) {
            when (tab) {
                RemoteTab.REMOTE -> ControlTab(tv, state?.playing)
                RemoteTab.SEARCH -> TvSearchTab(tv)
                RemoteTab.SETUP -> TvSetupTab(tv)
            }
        }
    }
}

data class Segment(val label: String, val icon: ImageVector? = null)

/** A row of choices in one rounded bar. [strong] colors the chosen one with the highlight. */
@Composable
fun Segments(segments: List<Segment>, selected: Int, onSelect: (Int) -> Unit, modifier: Modifier = Modifier, strong: Boolean = false) {
    val colors = LocalPalette.current
    Row(modifier.fillMaxWidth().clip(RoundedCornerShape(15.dp)).background(colors.panel).padding(4.dp)) {
        segments.forEachIndexed { i, segment ->
            val chosen = i == selected
            val color = when {
                chosen && strong -> colors.ink
                chosen -> colors.text
                else -> colors.muted
            }
            Row(
                Modifier.weight(1f).height(38.dp).clip(RoundedCornerShape(12.dp))
                    .then(
                        when {
                            chosen && strong -> Modifier.background(colors.highlight)
                            chosen -> Modifier.background(colors.bg)
                            else -> Modifier
                        },
                    )
                    .clickable { onSelect(i) },
                horizontalArrangement = Arrangement.Center,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (segment.icon != null) Icon(segment.icon, null, Modifier.padding(end = 6.dp).size(17.dp), tint = color)
                Text(segment.label, color = color, fontSize = 14.sp, fontWeight = FontWeight.Bold, maxLines = 1)
            }
        }
    }
}
