package com.tamam.listener

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.security.MessageDigest
import java.time.Instant
import java.util.concurrent.TimeUnit

object TamamApiClient {
    private val jsonType = "application/json; charset=utf-8".toMediaType()
    private val http = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.SECONDS)
        .build()

    fun sendEvidence(
        config: PairingConfig,
        source: String,
        senderApp: String,
        rawText: String,
        receivedAtIso: String = Instant.now().toString(),
    ): Boolean {
        val idempotencyKey = sha256Hex("${config.deviceId}|$senderApp|$receivedAtIso|$rawText").take(64)
        val payload = JSONObject()
            .put("source", source)
            .put("senderApp", senderApp)
            .put("rawText", rawText)
            .put("receivedAt", receivedAtIso)
            .put("deviceId", config.deviceId)
            .put("clientEventId", idempotencyKey)

        val req = Request.Builder()
            .url("${config.apiUrl}/webhooks/evidence/${config.sellerId}")
            .header("Authorization", "Bearer ${config.token}")
            .header("x-device-id", config.deviceId)
            .header("Idempotency-Key", idempotencyKey)
            .post(payload.toString().toRequestBody(jsonType))
            .build()

        http.newCall(req).execute().use { res ->
            return res.isSuccessful
        }
    }

    fun sendHeartbeat(config: PairingConfig, appVersion: String = "1.0.0"): Boolean {
        val payload = JSONObject()
            .put("deviceId", config.deviceId)
            .put("deviceLabel", config.deviceLabel)
            .put("appVersion", appVersion)

        val req = Request.Builder()
            .url("${config.apiUrl}/devices/${config.sellerId}/heartbeat")
            .header("Authorization", "Bearer ${config.token}")
            .post(payload.toString().toRequestBody(jsonType))
            .build()

        http.newCall(req).execute().use { res ->
            return res.isSuccessful
        }
    }

    private fun sha256Hex(value: String): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(value.toByteArray(Charsets.UTF_8))
        return digest.joinToString("") { "%02x".format(it) }
    }
}

