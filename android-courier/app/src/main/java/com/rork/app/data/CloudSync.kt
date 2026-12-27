package com.rork.app.data

import io.ktor.client.HttpClient
import io.ktor.client.engine.android.Android
import io.ktor.client.plugins.HttpTimeout
import io.ktor.client.plugins.contentnegotiation.ContentNegotiation
import io.ktor.client.call.body
import io.ktor.client.request.header
import io.ktor.client.request.post
import io.ktor.client.request.setBody
import io.ktor.http.ContentType
import io.ktor.http.contentType
import io.ktor.serialization.kotlinx.json.json
import android.util.Log
import kotlinx.coroutines.delay
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject

/** A record changed on this device, sent to the server. */
@Serializable
data class SyncPushDto(
    val collection: String,
    val recordId: String,
    val clientUpdatedAt: Long,
    val data: JsonObject,
)

@Serializable
data class SyncRequestDto(
    val lastVersion: Long,
    val pushes: List<SyncPushDto>,
)

/** A record changed on the server, sent back to the device. */
@Serializable
data class SyncPulledDto(
    val collection: String,
    val recordId: String,
    val clientUpdatedAt: Long,
    val data: JsonObject,
)

@Serializable
data class SyncResponseDto(
    val version: Long,
    /** Server's absolute max record version — 0 when the server is empty. */
    val serverVersion: Long = 0,
    val records: List<SyncPulledDto> = emptyList(),
)

@Serializable
data class DeleteAccountRequest(val phone: String)

@Serializable
data class DeleteAccountResponse(
    val ok: Boolean = false,
    val error: String? = null,
)

@Serializable
data class PhotoUploadRequest(val dataBase64: String)

@Serializable
data class PhotoUploadResponse(
    val ok: Boolean = false,
    val url: String? = null,
    val error: String? = null,
)

/**
 * Client for the Supabase `sync` edge function. One call pushes all records
 * changed on this device (last-write-wins by client timestamp) and returns
 * everything that changed on the server since the last synced version.
 */
object CloudSync {

    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    private val client by lazy {
        HttpClient(Android) {
            engine {
                connectTimeout = 15_000
                socketTimeout = 120_000
            }
            install(ContentNegotiation) {
                json(json)
            }
            // Photo uploads are ~1 MB JSON bodies on slow mobile upstream —
            // the default 50 s request timeout is not enough.
            install(HttpTimeout) {
                requestTimeoutMillis = 180_000
            }
        }
    }

    /**
     * Pushes [pushes] and pulls everything changed since [lastVersion].
     * Tries Supabase directly first; if that route is unreachable on the
     * device's network (DNS/IPv6/carrier filtering), retries the identical
     * call through our Worker proxy — the same channel verification codes
     * use, which works on every network.
     */
    suspend fun sync(lastVersion: Long, pushes: List<SyncPushDto>): Result<SyncResponseDto> {
        val direct = postSync(SupabaseConfig.SYNC_ENDPOINT, lastVersion, pushes)
        if (direct.isSuccess) return direct
        return postSync(SupabaseConfig.SYNC_PROXY_ENDPOINT, lastVersion, pushes)
    }

    private suspend fun postSync(
        endpoint: String,
        lastVersion: Long,
        pushes: List<SyncPushDto>,
    ): Result<SyncResponseDto> = runCatching {
        client.post(endpoint) {
            contentType(ContentType.Application.Json)
            header("apikey", SupabaseConfig.ANON_KEY)
            setBody(SyncRequestDto(lastVersion, pushes))
        }.body()
    }

    /**
     * Permanently deletes the account (and all related personal data) for
     * [phone] on the server. Idempotent: returns success even when the account
     * no longer exists. Throws when the server could not complete the deletion.
     * Same fallback as [sync]: direct route first, then through the Worker.
     */
    suspend fun deleteAccount(phone: String): Result<Unit> {
        val direct = postDeleteAccount(SupabaseConfig.DELETE_ACCOUNT_ENDPOINT, phone)
        if (direct.isSuccess) return direct
        return postDeleteAccount(SupabaseConfig.DELETE_ACCOUNT_PROXY_ENDPOINT, phone)
    }

    private suspend fun postDeleteAccount(endpoint: String, phone: String): Result<Unit> = runCatching {
        val resp: DeleteAccountResponse = client.post(endpoint) {
            contentType(ContentType.Application.Json)
            header("apikey", SupabaseConfig.ANON_KEY)
            setBody(DeleteAccountRequest(phone))
        }.body()
        if (!resp.ok) error(resp.error ?: "delete_failed")
    }

    /**
     * Uploads a base64-encoded (already downscaled) photo to the cloud and
     * returns its permanent public URL. Direct route first, then the Worker
     * proxy — same fallback chain as [sync].
     */
    suspend fun uploadPhoto(dataBase64: String): Result<String> {
        var last: Result<String> = Result.failure(IllegalStateException("upload_not_started"))
        val routes = listOf(SupabaseConfig.PHOTO_ENDPOINT, SupabaseConfig.PHOTO_PROXY_ENDPOINT)
        // Two rounds over both routes: mobile networks often fail the first
        // attempt (weak signal, carrier handover) and succeed on retry.
        for (round in 0..1) {
            for (route in routes) {
                val attempt = postPhoto(route, dataBase64)
                if (attempt.isSuccess) return attempt
                Log.w("PhotoUpload", "round $round $route failed: ${attempt.exceptionOrNull()?.javaClass?.simpleName}: ${attempt.exceptionOrNull()?.message}")
                last = attempt
            }
            if (round == 0) delay(2_000)
        }
        return last
    }

    private suspend fun postPhoto(endpoint: String, dataBase64: String): Result<String> = runCatching {
        val resp: PhotoUploadResponse = client.post(endpoint) {
            contentType(ContentType.Application.Json)
            header("apikey", SupabaseConfig.ANON_KEY)
            setBody(PhotoUploadRequest(dataBase64))
        }.body()
        if (!resp.ok || resp.url.isNullOrBlank()) error(resp.error ?: "photo_upload_failed")
        resp.url
    }
}
