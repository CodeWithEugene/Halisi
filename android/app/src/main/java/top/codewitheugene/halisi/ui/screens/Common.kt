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
import top.codewitheugene.halisi.data.Account
import top.codewitheugene.halisi.data.ApiException
import top.codewitheugene.halisi.data.Stock
import top.codewitheugene.halisi.lib.Format
import top.codewitheugene.halisi.lib.MarketHours
import top.codewitheugene.halisi.ui.theme.tokens
import java.math.BigDecimal
import java.math.RoundingMode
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
    var now by remember { mutableStateOf(Instant.now()) }
    LaunchedEffect(Unit) { while (true) { delay(30_000); now = Instant.now() } }
    val s = MarketHours.status(now)
    val text = stringResource(if (s.open) R.string.market_open_line else R.string.market_closed_line, Format.hoursMinutes(s.until), Format.clockEat(s.next))
    Text(text, style = MaterialTheme.typography.bodyMedium, color = tokens.textMuted, modifier = modifier.padding(vertical = 8.dp))
}

/** Current value of the account's holdings in [mode] at today's real prices. */
fun holdingsValue(a: Account, stocks: List<Stock>?): BigDecimal = a.holdings.filter { it.mode == a.mode }.fold(BigDecimal.ZERO) { sum, h ->
    sum + (stocks?.firstOrNull { it.ticker == h.ticker }?.let { h.shares.multiply(it.price).setScale(2, RoundingMode.HALF_EVEN) } ?: h.value)
}

/** Today's change in dollars across holdings. */
fun todayChange(a: Account, stocks: List<Stock>?): BigDecimal = a.holdings.filter { it.mode == a.mode }.fold(BigDecimal.ZERO) { sum, h ->
    val pct = stocks?.firstOrNull { it.ticker == h.ticker }?.changePct ?: 0.0
    sum + h.value.multiply(BigDecimal(pct / (100 + pct))).setScale(2, RoundingMode.HALF_EVEN)
}
