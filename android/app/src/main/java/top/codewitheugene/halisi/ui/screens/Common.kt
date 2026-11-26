// Shared screen helpers: async loading with error state, market status line, holding values.
package top.codewitheugene.halisi.ui.screens

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import top.codewitheugene.halisi.R
import top.codewitheugene.halisi.LocalApp
import top.codewitheugene.halisi.data.Holding
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.MarketHours
import top.codewitheugene.halisi.ui.theme.tokens
import java.time.Instant

sealed interface Load<out T> {
    data object Loading : Load<Nothing>
    data class Ok<T>(val value: T) : Load<T>
    data class Err(val error: ApiException) : Load<Nothing>
}

/** Runs [block] when [key] changes; returns the state and a retry function. */
@Composable
fun <T> rememberLoad(key: Any?, block: suspend () -> T): Pair<Load<T>, () -> Unit> {
    var attempt by remember { mutableIntStateOf(0) }
    var state by remember(key) { mutableStateOf<Load<T>>(Load.Loading) }
    LaunchedEffect(key, attempt) {
        state = Load.Loading
        state = try { Load.Ok(block()) } catch (e: ApiException) { Load.Err(e) }
    }
    return state to { attempt++ }
}

@Composable
fun MarketStatusLine(modifier: Modifier = Modifier) {
    val app = LocalApp.current
    var now by remember { mutableStateOf(Instant.now()) }
    LaunchedEffect(Unit) { while (true) { delay(30_000); now = Instant.now() } }
    // The server knows NYSE holidays and half days; the local rule is the offline fallback.
    val (server, _) = rememberLoad(Unit) { app.data.marketHours() }
    val s = (server as? Load.Ok)?.value?.let { (open, next) -> MarketHours.Status(open, next, java.time.Duration.between(now, next).coerceAtLeast(java.time.Duration.ZERO)) }
        ?: MarketHours.status(now)
    val text = stringResource(if (s.open) R.string.market_open_line else R.string.market_closed_line, Format.hoursMinutes(s.until), Format.clockEat(s.next))
    Text(text, style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted, modifier = modifier.padding(vertical = 8.dp))
}

/** "0.1234 shares · +$1.20", or just the shares when there's no cost basis (live holdings). */
@Composable
fun sharesLine(h: Holding) = h.pnl?.let { stringResource(R.string.shares_pnl, Format.shares(h.shares), Format.signedUsd(it)) }
    ?: stringResource(R.string.shares_only, Format.shares(h.shares))
