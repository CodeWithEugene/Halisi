// App-wide state: settings, session, connectivity and the data source. One instance, provided via LocalApp.
package top.codewitheugene.halisi

import android.app.Application
import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import top.codewitheugene.halisi.data.FakeHalisiData
import top.codewitheugene.halisi.data.HalisiData
import top.codewitheugene.halisi.data.Me
import top.codewitheugene.halisi.data.Passkeys
import top.codewitheugene.halisi.data.PrefsCookieJar
import top.codewitheugene.halisi.data.Quote
import top.codewitheugene.halisi.data.api
import top.codewitheugene.halisi.data.apkKeyOrigin
import top.codewitheugene.halisi.data.authApi
import top.codewitheugene.halisi.data.json
import top.codewitheugene.halisi.ui.theme.ThemeChoice
import kotlin.coroutines.resume

/** A signed-in user. [demo] = the demo without a wallet (no passkey, no server account). */
@Serializable
data class Session(val me: Me, val demo: Boolean)

enum class Approval { APPROVED, CANCELLED, NO_LOCK }

class AppState(app: Application) {
    private val prefs = app.getSharedPreferences("halisi", Context.MODE_PRIVATE)
    private val jar = PrefsCookieJar(app.getSharedPreferences("halisi_cookies", Context.MODE_PRIVATE))
    private val auth = authApi(BuildConfig.API_BASE, apkKeyOrigin(app), jar)
    val passkeys = Passkeys(auth)
    val data: HalisiData = FakeHalisiData().also { it.swahili = { (language.value ?: java.util.Locale.getDefault().language) == "sw" } }

    val theme = MutableStateFlow(runCatching { ThemeChoice.valueOf(prefs.getString("theme", "")!!) }.getOrDefault(ThemeChoice.SYSTEM))
    /** null = follow the phone's language. */
    val language = MutableStateFlow(prefs.getString("lang", null))
    val session = MutableStateFlow(prefs.getString("session", null)?.let { runCatching { json.decodeFromString<Session>(it) }.getOrNull() })
    var welcomed: Boolean
        get() = prefs.getBoolean("welcomed", false)
        set(v) = prefs.edit().putBoolean("welcomed", v).apply()

    var countryOverride: String? = null
    private val appCtx: Context = app

    /** Where the person is: SIM country, then mobile network, then the server's view of their IP, then the phone's region. */
    suspend fun detectCountry(): String {
        countryOverride?.let { return it }
        val tm = appCtx.getSystemService(android.telephony.TelephonyManager::class.java)
        listOf(tm?.simCountryIso, tm?.networkCountryIso).firstOrNull { !it.isNullOrBlank() }?.let { return it.uppercase() }
        runCatching { api { auth.geo() }.country }.getOrNull()?.let { return it.uppercase() }
        return java.util.Locale.getDefault().country.uppercase()
    }

    /** The trade being previewed (S12 → S15). */
    val quote = MutableStateFlow<Quote?>(null)
    /** The last trade failure, for S16's order and request ids. */
    val lastError = MutableStateFlow<top.codewitheugene.halisi.data.ApiException?>(null)

    fun setTheme(t: ThemeChoice) { theme.value = t; prefs.edit().putString("theme", t.name).apply() }
    fun setLanguage(l: String?) { language.value = l; prefs.edit().putString("lang", l).apply() }

    fun signedIn(me: Me, demo: Boolean) {
        val s = Session(me, demo)
        session.value = s
        prefs.edit().putString("session", json.encodeToString(s)).apply()
    }

    /** Re-reads /me for a real session. Returns false when the server says the session ended. */
    suspend fun refreshSession(): Boolean {
        val s = session.value ?: return false
        if (s.demo) return true
        return try { signedIn(api { authApiMe() }, false); true } catch (e: top.codewitheugene.halisi.data.ApiException) {
            if (e.status == 401) { signOutLocal(); false } else true // offline or server down: keep the cached session
        }
    }
    private suspend fun authApiMe() = auth.me()

    suspend fun signOut() {
        if (session.value?.demo == false) runCatching { api { auth.logout(kotlinx.serialization.json.JsonObject(emptyMap())) } }
        signOutLocal()
    }
    private fun signOutLocal() { jar.clear(); session.value = null; prefs.edit().remove("session").apply() }

    // Connectivity drives the offline banner (S33).
    private val _online = MutableStateFlow(true)
    val online: StateFlow<Boolean> = _online

    init {
        val cm = app.getSystemService(ConnectivityManager::class.java)
        _online.value = cm.getNetworkCapabilities(cm.activeNetwork)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
        cm.registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) { _online.value = true }
            override fun onLost(network: Network) { _online.value = false }
        })
    }

    /** S13: the OS biometric prompt (fingerprint, face or screen lock). */
    suspend fun approve(activity: FragmentActivity, title: String, subtitle: String): Approval {
        val allowed = BIOMETRIC_WEAK or DEVICE_CREDENTIAL
        if (BiometricManager.from(activity).canAuthenticate(allowed) != BiometricManager.BIOMETRIC_SUCCESS) return Approval.NO_LOCK
        return suspendCancellableCoroutine { cont ->
            val prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(activity), object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) { if (cont.isActive) cont.resume(Approval.APPROVED) }
                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) { if (cont.isActive) cont.resume(Approval.CANCELLED) }
            })
            prompt.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(title).setSubtitle(subtitle).setAllowedAuthenticators(allowed).build())
        }
    }
}

val LocalApp = staticCompositionLocalOf<AppState> { error("AppState not provided") }
