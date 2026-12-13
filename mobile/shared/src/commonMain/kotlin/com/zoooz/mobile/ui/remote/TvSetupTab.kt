/** Add or remove the TV's playlists, typing on the phone. */
package com.zoooz.mobile.ui.remote

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.zoooz.mobile.data.SourceType
import com.zoooz.mobile.data.TvError
import com.zoooz.mobile.data.TvPlaylist
import com.zoooz.mobile.data.exactly
import com.zoooz.mobile.data.parseLogin
import com.zoooz.mobile.rememberQrScanner
import com.zoooz.mobile.ui.Field
import com.zoooz.mobile.ui.Icons
import com.zoooz.mobile.text.Word
import com.zoooz.mobile.ui.GoldButton
import com.zoooz.mobile.ui.Heading
import com.zoooz.mobile.ui.LocalPalette
import com.zoooz.mobile.ui.t
import kotlinx.coroutines.launch

@Composable
fun TvSetupTab(tv: Tv) {
    val colors = LocalPalette.current
    val scope = rememberCoroutineScope()
    var playlists by remember { mutableStateOf(emptyList<TvPlaylist>()) }
    var changes by remember { mutableStateOf(0) }
    var removing by remember { mutableStateOf<String?>(null) }
    // The playlist whose details are in the form, when it changes one instead of adding.
    var editing by remember { mutableStateOf<TvPlaylist?>(null) }
    val page = rememberScrollState()
    var type by rememberSaveable { mutableStateOf(SourceType.XTREAM) }
    var name by rememberSaveable { mutableStateOf("") }
    var address by rememberSaveable { mutableStateOf("") }
    var username by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    var problem by remember { mutableStateOf<String?>(null) }
    var missing by remember { mutableStateOf(false) }
    var scanProblem by remember { mutableStateOf(false) }
    val m3u = type == SourceType.M3U
    // A QR code fills the form, so a login is never typed.
    val scan = rememberQrScanner(t(Word.SCAN_LOGIN_HINT), t(Word.CAMERA_DENIED)) { text ->
        val login = if (m3u) null else parseLogin(text)
        when {
            m3u && text.trim().startsWith("http", true) -> address = exactly(text)
            login != null -> {
                address = login.server
                username = login.username
                password = login.password
            }
            else -> scanProblem = true
        }
    }

    LaunchedEffect(tv.client, changes) {
        try {
            playlists = tv.client.playlists()
        } catch (e: TvError) {
            tv.report(e)
        }
    }

    fun clear() {
        editing = null
        name = ""
        address = ""
        username = ""
        password = ""
        missing = false
        problem = null
    }

    fun send() {
        // A saved login keeps its password when none is typed.
        missing = address.isBlank() || (!m3u && (username.isBlank() || (password.isBlank() && editing == null)))
        if (missing || sending) return
        sending = true
        problem = null
        scope.launch {
            try {
                val user = if (m3u) "" else exactly(username)
                val secret = if (m3u) "" else exactly(password)
                val changing = editing
                if (changing != null) tv.client.updatePlaylist(changing.id, type, name, exactly(address), user, secret)
                else tv.client.addPlaylist(type, name, exactly(address), user, secret)
                clear()
                changes++
            } catch (e: TvError) {
                problem = e.reason
            } finally {
                sending = false
            }
        }
    }

    Column(
        Modifier.fillMaxSize().imePadding().verticalScroll(page).padding(horizontal = 18.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Heading(t(Word.SETUP_TITLE), Modifier.fillMaxWidth().align(Alignment.CenterHorizontally))
        Text(t(Word.SETUP_HELP), color = colors.muted, fontSize = 13.5.sp)
        if (playlists.isNotEmpty()) Text(t(Word.ON_TV_NOW), Modifier.padding(top = 6.dp), color = colors.muted, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
        playlists.forEach { playlist ->
            Row(
                Modifier.fillMaxWidth().border(1.dp, colors.line, RoundedCornerShape(13.dp)).padding(start = 14.dp, top = 4.dp, bottom = 4.dp, end = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text(playlist.name, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Text(
                        t(if (playlist.type == "m3u") Word.M3U_LINK else Word.XTREAM_LOGIN) + if (playlist.active) " · ${t(Word.IN_USE)}" else "",
                        color = colors.muted, fontSize = 12.sp,
                    )
                }
                TextButton({
                    editing = playlist
                    type = if (playlist.type == "m3u") SourceType.M3U else SourceType.XTREAM
                    name = playlist.name
                    address = playlist.address
                    username = playlist.username
                    password = ""
                    missing = false
                    problem = null
                    scope.launch { page.animateScrollTo(page.maxValue) }
                }) { Text(t(Word.EDIT)) }
                TextButton({
                    if (removing != playlist.id) {
                        removing = playlist.id
                    } else {
                        removing = null
                        tv.send {
                            removePlaylist(playlist.id)
                            changes++
                        }
                    }
                }) {
                    Text(t(if (removing == playlist.id) Word.CONFIRM_REMOVE else Word.REMOVE))
                }
            }
        }
        Text(t(if (editing != null) Word.EDIT_PLAYLIST else Word.ADD_PLAYLIST), Modifier.padding(top = 8.dp), color = colors.muted, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
        // A saved playlist keeps its kind.
        if (editing == null) {
            Segments(
                listOf(Segment(t(Word.M3U_LINK)), Segment(t(Word.XTREAM_LOGIN))),
                if (m3u) 0 else 1,
                { type = if (it == 0) SourceType.M3U else SourceType.XTREAM },
                strong = true,
            )
        }
        GoldButton(t(Word.SCAN_QR), { scanProblem = false; scan() }, Modifier.fillMaxWidth(), icon = Icons.qr)
        if (scanProblem) Text(t(Word.NOT_LOGIN_CODE), color = colors.accent)
        Input(name, { name = it }, t(Word.NAME_OPTIONAL), exact = false)
        Input(address, { address = it }, t(if (m3u) Word.PLAYLIST_ADDRESS else Word.SERVER), KeyboardType.Uri)
        if (!m3u) {
            Input(username, { username = it }, t(Word.USERNAME), KeyboardType.Ascii)
            Input(password, { password = it }, t(if (editing != null) Word.KEEP_PASSWORD else Word.PASSWORD), KeyboardType.Password, secret = true)
        }
        if (missing) Text(t(Word.FILL_ALL), color = colors.accent)
        problem?.let { Text(reasonText(it), color = colors.accent, textAlign = TextAlign.Center) }
        GoldButton(
            t(if (sending) Word.SENDING else if (editing != null) Word.SAVE else Word.SEND_TO_TV),
            { send() },
            Modifier.fillMaxWidth().padding(bottom = if (editing != null) 0.dp else 20.dp),
            enabled = !sending,
        )
        if (editing != null) {
            TextButton({ clear() }, Modifier.fillMaxWidth().padding(bottom = 20.dp)) { Text(t(Word.CANCEL)) }
        }
    }
}

/** The same field as the add-playlist form: nothing capitalized for you, and an eye to check a password. */
@Composable
private fun Input(value: String, onChange: (String) -> Unit, label: String, type: KeyboardType = KeyboardType.Text, secret: Boolean = false, exact: Boolean = true) {
    Field(value, onChange, label, type, secret, exact)
}
