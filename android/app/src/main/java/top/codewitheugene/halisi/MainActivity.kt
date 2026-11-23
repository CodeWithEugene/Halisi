package top.codewitheugene.halisi

import android.content.res.Configuration
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.fragment.app.FragmentActivity
import top.codewitheugene.halisi.ui.HalisiNav
import top.codewitheugene.halisi.ui.theme.HalisiTheme
import java.util.Locale

class MainActivity : FragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val app = (application as HalisiApp).state
        // Debug builds only: emulators report a U.S. network, so `am start --es country KE` lets the demo run as a Kenyan user.
        if (BuildConfig.DEBUG) intent.getStringExtra("country")?.let { app.countryOverride = it.uppercase() }
        setContent {
            val theme by app.theme.collectAsState()
            val lang by app.language.collectAsState()
            // In-app language (S28): a configuration context so stringResource picks values-sw without restarting.
            val ctx = remember(lang) {
                if (lang == null) this else createConfigurationContext(Configuration(resources.configuration).apply { setLocale(Locale.forLanguageTag(lang!!)) })
            }
            CompositionLocalProvider(LocalApp provides app, LocalContext provides ctx, LocalConfiguration provides ctx.resources.configuration) {
                HalisiTheme(theme) { HalisiNav() }
            }
        }
    }
}

class HalisiApp : android.app.Application() {
    val state by lazy { AppState(this) }
}
