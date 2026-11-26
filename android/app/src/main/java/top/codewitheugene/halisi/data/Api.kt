// The real server API (server/src/routes/auth.ts). Android talks to it like the browser does: the challenge and
// session cookies ride in a persistent cookie jar, and the Origin header is the app's passkey origin, which the
// server must list in RP_ORIGINS (see android/README.md). So the server needs no Android-only code path.
package top.codewitheugene.halisi.data

import android.content.Context
import android.content.SharedPreferences
import android.content.pm.PackageManager
import android.util.Base64
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import retrofit2.HttpException
import retrofit2.Retrofit
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import java.io.IOException
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

@Serializable data class Wallet(val address: String, @SerialName("chain_family") val chainFamily: String)
@Serializable data class Geo(val country: String? = null, val allowed: Boolean? = null)
@Serializable data class Me(val id: String, val displayName: String? = null, val wallets: List<Wallet> = emptyList())

interface AuthApi {
    @POST("auth/register/options") suspend fun registerOptions(@Body body: JsonObject): JsonObject
    @POST("auth/register/verify") suspend fun registerVerify(@Body body: JsonObject): JsonObject
    @POST("auth/login/options") suspend fun loginOptions(@Body body: JsonObject): JsonObject
    @POST("auth/login/verify") suspend fun loginVerify(@Body body: JsonObject): JsonObject
    @POST("auth/logout") suspend fun logout(@Body body: JsonObject): JsonObject
    @GET("me") suspend fun me(): Me
    @GET("geo") suspend fun geo(): Geo
}

val json = Json { ignoreUnknownKeys = true; explicitNulls = false }

/** `android:apk-key-hash:<base64url sha256 of the signing cert>`: the origin Credential Manager puts in clientDataJSON. */
fun apkKeyOrigin(context: Context): String {
    val info = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_SIGNING_CERTIFICATES)
    val cert = info.signingInfo!!.apkContentsSigners.first().toByteArray()
    val hash = MessageDigest.getInstance("SHA-256").digest(cert)
    return "android:apk-key-hash:" + Base64.encodeToString(hash, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
}

// shortcut: cookies live in app-private SharedPreferences (allowBackup=false); move to EncryptedFile/Keystore before a public release.
class PrefsCookieJar(private val prefs: SharedPreferences) : CookieJar {
    override fun saveFromResponse(url: HttpUrl, cookies: List<Cookie>) {
        val e = prefs.edit()
        cookies.forEach { c -> if (c.expiresAt < System.currentTimeMillis()) e.remove(c.name) else e.putString(c.name, c.toString()) }
        e.apply()
    }
    override fun loadForRequest(url: HttpUrl): List<Cookie> =
        prefs.all.values.mapNotNull { Cookie.parse(url, it as String) }.filter { it.matches(url) && it.expiresAt > System.currentTimeMillis() }
    fun clear() = prefs.edit().clear().apply()
}

/** One client for every route: the shared cookie jar plus the Origin header the server checks on state-changing requests. */
fun retrofit(baseUrl: String, origin: String, jar: CookieJar): Retrofit {
    val http = OkHttpClient.Builder()
        .cookieJar(jar)
        // A cold /markets call reads every listing's candles and can take 30 s before the first byte.
        .readTimeout(60, TimeUnit.SECONDS)
        .callTimeout(60, TimeUnit.SECONDS)
        .addInterceptor { chain -> chain.proceed(chain.request().newBuilder().header("Origin", origin).build()) }
        .build()
    return Retrofit.Builder().baseUrl(baseUrl).client(http)
        .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
        .build()
}

/** Runs a server call and turns every failure into an [ApiException] with the server's code and requestId. */
suspend fun <T> api(block: suspend () -> T): T = try {
    block()
} catch (e: HttpException) {
    throw parseError(e.code(), e.response()?.errorBody()?.string(), e.response()?.headers()?.get("x-request-id"))
} catch (e: IOException) {
    throw ApiException("offline", "Halisi can't reach its server. Check your connection and try again.")
}

fun parseError(status: Int, body: String?, headerRequestId: String?): ApiException {
    val err = runCatching { json.parseToJsonElement(body!!).jsonObject["error"]!!.jsonObject }.getOrNull()
    // No error JSON means the reply didn't come from the Halisi API (not deployed, proxy page, gateway): treat as server down.
    val code = err?.get("code")?.jsonPrimitive?.content ?: "server"
    val msg = err?.get("message")?.jsonPrimitive?.content ?: "Halisi can't reach its server. Try again in a minute."
    return ApiException(code, msg, err?.get("requestId")?.jsonPrimitive?.content ?: headerRequestId, status)
}
