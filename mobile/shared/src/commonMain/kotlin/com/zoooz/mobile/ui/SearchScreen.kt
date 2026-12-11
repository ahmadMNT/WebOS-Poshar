/** Search one section, or everything from Home. Uses the phone's own keyboard. */
package com.zoooz.mobile.ui

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import com.zoooz.mobile.data.Item
import com.zoooz.mobile.data.Kind
import com.zoooz.mobile.data.addSearched
import com.zoooz.mobile.data.searchItems
import com.zoooz.mobile.text.Word
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

@Composable
fun SearchScreen(app: AppState, kind: Kind?) {
    var query by rememberSaveable { mutableStateOf("") }
    val loader = rememberLoad(app.data.active?.id, app.generation, kind) {
        val library = app.library()
        if (kind != null) library.catalog(kind).items
        else Kind.entries.flatMap {
            try {
                library.catalog(it).items
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                emptyList()
            }
        }
    }
    val all = (loader.state as? Load.Done)?.value
    var results by remember { mutableStateOf(emptyList<Item>()) }
    var searchedFor by remember { mutableStateOf("") }
    LaunchedEffect(query, all) {
        if (all == null) return@LaunchedEffect
        delay(150)
        results = withContext(Dispatchers.Default) { searchItems(all, query) }
        searchedFor = query
    }

    val focus = remember { FocusRequester() }
    val focusManager = LocalFocusManager.current
    LaunchedEffect(Unit) { if (query.isEmpty()) focus.requestFocus() }
    val menu = itemMenu(app)

    fun open(item: Item) {
        focusManager.clearFocus()
        app.store.updateSaved { addSearched(item) }
        app.open(item, results)
    }

    Column(Modifier.fillMaxSize().imePadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            BackButton({ app.pop() })
            OutlinedTextField(
                query,
                { query = it },
                Modifier.weight(1f).padding(start = 10.dp).focusRequester(focus),
                placeholder = {
                    Text(
                        t(
                            when (kind) {
                                Kind.LIVE -> Word.SEARCH_LIVE
                                Kind.MOVIE -> Word.SEARCH_MOVIE
                                Kind.SERIES -> Word.SEARCH_SERIES
                                null -> Word.SEARCH_ALL
                            },
                        ),
                    )
                },
                leadingIcon = { Icon(Icons.search, null, Modifier.size(20.dp)) },
                singleLine = true,
                shape = CircleShape,
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { focusManager.clearFocus() }),
            )
        }
        val history = app.saved.searched.filter { kind == null || it.kind == kind }
        when {
            loader.state is Load.Failed -> Problem(errorText((loader.state as Load.Failed).error), loader.retry)
            query.isBlank() && history.isEmpty() -> Message(t(Word.NO_SEARCH_HISTORY))
            query.isBlank() -> Posters(app, history, menu, header = t(Word.SEARCH_HISTORY), onOpen = ::open)
            all == null -> Loading(t(Word.LOADING))
            results.isEmpty() && searchedFor == query -> Message(t(Word.NOTHING_FOUND, "query" to query))
            else -> Posters(app, results, menu, onOpen = ::open)
        }
    }
}
