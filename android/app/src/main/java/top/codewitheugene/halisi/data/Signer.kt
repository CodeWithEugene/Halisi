// Trade approval with the person's passkey. Demo: one assertion over the server's preview challenge.
// Live: one Turnkey WebAuthn stamp per True Markets payload, built exactly like @turnkey/webauthn-stamper 0.6.0.
package top.codewitheugene.halisi.data

import android.app.Activity
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import androidx.credentials.exceptions.GetCredentialException
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.addJsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import java.security.MessageDigest
import java.util.Base64

object Stamp {
    private fun b64url(b: ByteArray) = Base64.getUrlEncoder().withoutPadding().encodeToString(b)
    private fun unpad(s: String) = s.trimEnd('=').replace('+', '-').replace('/', '_')

    /** The WebAuthn challenge: the UTF-8 bytes of the payload's SHA-256 hex digest (not the raw digest), base64url. */
    fun challenge(payload: String): String {
        val hex = MessageDigest.getInstance("SHA-256").digest(payload.toByteArray()).joinToString("") { "%02x".format(it) }
        return b64url(hex.toByteArray())
    }

    /** Request options for one payload. With no known credential the person picks their Halisi passkey. */
    fun options(payload: String, rpId: String, credentialId: String?): String = buildJsonObject {
        put("challenge", challenge(payload))
        put("rpId", rpId)
        putJsonArray("allowCredentials") { credentialId?.let { id -> addJsonObject { put("type", "public-key"); put("id", id) } } }
        put("timeout", 300_000)
        put("userVerification", "required")
    }.toString()

    /** The signature True Markets wants: the stamp JSON itself (not base64), keys in this order, values base64url. */
    fun header(assertionJson: String): String {
        val a = json.parseToJsonElement(assertionJson).jsonObject
        val r = a.getValue("response").jsonObject
        fun f(o: JsonObject, k: String) = unpad(o.getValue(k).jsonPrimitive.content)
        return buildJsonObject {
            put("authenticatorData", f(r, "authenticatorData"))
            put("clientDataJson", f(r, "clientDataJSON"))
            put("credentialId", f(a, "id"))
            put("signature", f(r, "signature"))
        }.toString()
    }
}

class Signer(private val rpId: String, private val credentialId: () -> String?) {
    private suspend fun get(activity: Activity, options: String): String = try {
        val got = CredentialManager.create(activity).getCredential(activity, GetCredentialRequest(listOf(GetPublicKeyCredentialOption(options))))
        (got.credential as? PublicKeyCredential ?: throw ApiException("unsupported", Passkeys.UNSUPPORTED)).authenticationResponseJson
    } catch (e: GetCredentialException) { throw Passkeys.getError(e) }

    /** Demo approval: the assertion JSON for the server's own options. */
    suspend fun assert(activity: Activity, options: JsonObject): JsonElement = json.parseToJsonElement(get(activity, options.toString()))

    /** Live approval: one prompt per payload. Payloads are never logged. */
    suspend fun stamp(activity: Activity, payload: String): String = Stamp.header(get(activity, Stamp.options(payload, rpId, credentialId())))
}
