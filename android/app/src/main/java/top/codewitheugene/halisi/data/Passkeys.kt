// Passkey sign-up and sign-in with Android Credential Manager, against /api/auth/* (UI/states.md §2.2 codes).
package top.codewitheugene.halisi.data

import android.app.Activity
import androidx.credentials.CreatePublicKeyCredentialRequest
import androidx.credentials.CreatePublicKeyCredentialResponse
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import androidx.credentials.exceptions.CreateCredentialCancellationException
import androidx.credentials.exceptions.CreateCredentialException
import androidx.credentials.exceptions.CreateCredentialProviderConfigurationException
import androidx.credentials.exceptions.CreateCredentialUnsupportedException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.GetCredentialProviderConfigurationException
import androidx.credentials.exceptions.GetCredentialUnsupportedException
import androidx.credentials.exceptions.NoCredentialException
import androidx.credentials.exceptions.domerrors.AbortError
import androidx.credentials.exceptions.domerrors.DomError
import androidx.credentials.exceptions.domerrors.InvalidStateError
import androidx.credentials.exceptions.domerrors.NotAllowedError
import androidx.credentials.exceptions.domerrors.SecurityError
import androidx.credentials.exceptions.domerrors.TimeoutError
import androidx.credentials.exceptions.publickeycredential.CreatePublicKeyCredentialDomException
import androidx.credentials.exceptions.publickeycredential.GetPublicKeyCredentialDomException
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

class Passkeys(private val api: AuthApi) {
    /** The passkey used last, so live stamps ask for this one and not any other Halisi passkey on the phone. */
    var lastCredentialId: String? = null
        private set

    suspend fun register(activity: Activity, displayName: String?): Me {
        val body = buildJsonObject { if (!displayName.isNullOrBlank()) put("displayName", displayName.trim()) }
        val options = api { api.registerOptions(body) }
        val created = try {
            CredentialManager.create(activity).createCredential(activity, CreatePublicKeyCredentialRequest(options.toString()))
        } catch (e: CreateCredentialException) { throw createError(e) }
        val response = json.parseToJsonElement((created as CreatePublicKeyCredentialResponse).registrationResponseJson).jsonObject
        lastCredentialId = response["id"]?.jsonPrimitive?.content
        api { api.registerVerify(JsonObject(buildMap { put("response", response); displayName?.takeIf { it.isNotBlank() }?.let { put("displayName", JsonPrimitive(it.trim())) } })) }
        return api { api.me() }
    }

    suspend fun signIn(activity: Activity): Me {
        val options = api { api.loginOptions(JsonObject(emptyMap())) }
        val got = try {
            CredentialManager.create(activity).getCredential(activity, GetCredentialRequest(listOf(GetPublicKeyCredentialOption(options.toString()))))
        } catch (e: GetCredentialException) { throw getError(e) }
        val cred = got.credential as? PublicKeyCredential ?: throw ApiException("unsupported", UNSUPPORTED)
        val response = json.parseToJsonElement(cred.authenticationResponseJson)
        api { api.loginVerify(buildJsonObject { put("response", response) }) }
        lastCredentialId = response.jsonObject["id"]?.jsonPrimitive?.content
        return api { api.me() }
    }

    companion object {
        const val UNSUPPORTED = "This phone can't use passkeys. Set a screen lock and update Google Play services, then try again."
        private const val CANCELLED = "Sign-in was cancelled. Try again when you're ready."
        private const val TIMEOUT = "That took too long. Try again."
        private const val NOT_LINKED = "This copy of the app isn't linked to halisi.codewitheugene.top yet, so passkeys can't be used. Try demo mode."

        fun createError(e: CreateCredentialException): ApiException = when {
            e is CreateCredentialCancellationException -> ApiException("cancelled", CANCELLED)
            e is CreateCredentialUnsupportedException || e is CreateCredentialProviderConfigurationException -> ApiException("unsupported", UNSUPPORTED)
            e is CreatePublicKeyCredentialDomException -> domError(e.domError, e.errorMessage?.toString())
            else -> ApiException("unsupported", UNSUPPORTED)
        }

        fun getError(e: GetCredentialException): ApiException = when (e) {
            is GetCredentialCancellationException -> ApiException("cancelled", CANCELLED)
            is NoCredentialException -> ApiException("unknown_credential", "We don't recognise that passkey. Create a wallet first.")
            is GetCredentialUnsupportedException, is GetCredentialProviderConfigurationException -> ApiException("unsupported", UNSUPPORTED)
            is GetPublicKeyCredentialDomException -> domError(e.domError, e.errorMessage?.toString())
            else -> ApiException("unsupported", UNSUPPORTED)
        }

        /** Maps WebAuthn DOMExceptions to the shared error codes. */
        fun domError(e: DomError, detail: String?): ApiException = when (e) {
            is NotAllowedError, is AbortError -> ApiException("cancelled", CANCELLED)
            is InvalidStateError -> ApiException("exists", "This device already has a Halisi passkey. Sign in instead.")
            is TimeoutError -> ApiException("timeout", TIMEOUT)
            is SecurityError -> ApiException("app_not_linked", NOT_LINKED)
            else -> ApiException("unsupported", detail ?: UNSUPPORTED)
        }
    }
}
