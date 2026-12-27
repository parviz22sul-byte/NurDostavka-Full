package com.rork.app.data

import io.ktor.client.HttpClient
import io.ktor.client.engine.android.Android
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.serialization.kotlinx.json.json
import io.ktor.client.call.body
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * Server-side courier authentication ("Нур Курьер").
 *
 * Passwords are verified ONLY on the server (PBKDF2 hash on the user record,
 * lockout after 5 failed attempts). The recovery chat lets a courier ask the
 * admin for a new password BEFORE logging in — admin replies in the web panel,
 * the password arrives here once and is hidden server-side after login.
 */
object AuthService {

    private val client by lazy {
        HttpClient(Android) {
            install(ContentNegotiation) {
                json(Json {
                    ignoreUnknownKeys = true
                    encodeDefaults = true
                })
            }
        }
    }

    /** Public (anon-key) edge function entry — the same guard as the sync client. */
    private suspend inline fun <reified T> post(action: String, body: Map<String, String>): T {
        return client.post(SupabaseConfig.AUTH_ENDPOINT) {
            header("apikey", SupabaseConfig.ANON_KEY)
            contentType(ContentType.Application.Json)
            setBody(body + mapOf("action" to action))
        }.body()
    }

    /** Login by phone + password. Errors are stable keys: account_not_found,
     *  wrong_password, locked (+minutes), no_password, network_error. */
    suspend fun login(phone: String, password: String): LoginResponse {
        return try {
            post("login", mapOf("phone" to phone, "password" to password))
        } catch (e: Exception) {
            LoginResponse(ok = false, error = "network_error")
        }
    }

    /** Messages of the password-recovery chat for this phone. */
    suspend fun recoveryGet(phone: String): RecoveryGetResponse {
        return try {
            post("recovery_get", mapOf("phone" to phone))
        } catch (e: Exception) {
            RecoveryGetResponse(ok = false, error = "network_error")
        }
    }

    /** Courier → admin message in the recovery chat. */
    suspend fun recoverySend(phone: String, text: String): SimpleOkResponse {
        return try {
            post("recovery_send", mapOf("phone" to phone, "text" to text))
        } catch (e: Exception) {
            SimpleOkResponse(ok = false, error = "network_error")
        }
    }

    /** Masks one-time password messages in the recovery chat — called right after login. */
    suspend fun consumeSecrets(phone: String): SimpleOkResponse {
        return try {
            post("consume_secret", mapOf("phone" to phone))
        } catch (e: Exception) {
            SimpleOkResponse(ok = false, error = "network_error")
        }
    }
}

@Serializable
data class LoginResponse(
    val ok: Boolean = false,
    val error: String? = null,
    /** Server-verified user record (no password fields — stripped server-side). */
    val user: kotlinx.serialization.json.JsonObject? = null,
    val recordId: String? = null,
    val minutes: Int? = null,
)

@Serializable
data class RecoveryMessage(
    val id: String = "",
    val fromAdmin: Boolean = false,
    val text: String = "",
    val timestamp: Long = 0,
    val secret: Boolean = false,
    val consumed: Boolean = false,
)

@Serializable
data class RecoveryGetResponse(
    val ok: Boolean = false,
    val error: String? = null,
    val messages: List<RecoveryMessage> = emptyList(),
    val status: String = "NEW",
)

@Serializable
data class SimpleOkResponse(
    val ok: Boolean = false,
    val error: String? = null,
)
