package com.tamam.listener

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import org.json.JSONObject

data class PairingConfig(
    val apiUrl: String,
    val sellerId: String,
    val deviceId: String,
    val token: String,
    val deviceLabel: String,
) {
    companion object {
        private const val PREFS_NAME = "tamam_listener_secure_prefs"

        fun fromQrJson(raw: String): PairingConfig {
            val json = JSONObject(raw.trim())
            val apiUrl = json.getString("apiUrl").trim().removeSuffix("/")
            val sellerId = json.getString("sellerId").trim()
            val deviceId = json.getString("deviceId").trim()
            val token = json.getString("token").trim()
            val deviceLabel = json.optString("deviceLabel", "Android Store Phone").trim()

            require(apiUrl.startsWith("https://") || apiUrl.startsWith("http://10.0.2.2") || apiUrl.startsWith("http://127.0.0.1")) {
                "apiUrl must use HTTPS in production"
            }
            require(sellerId.isNotEmpty() && deviceId.isNotEmpty() && token.length >= 16) {
                "Invalid pairing payload fields"
            }
            return PairingConfig(apiUrl, sellerId, deviceId, token, deviceLabel)
        }

        private fun prefs(context: Context) = EncryptedSharedPreferences.create(
            context,
            PREFS_NAME,
            MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )

        fun save(context: Context, config: PairingConfig) {
            prefs(context).edit()
                .putString("apiUrl", config.apiUrl)
                .putString("sellerId", config.sellerId)
                .putString("deviceId", config.deviceId)
                .putString("token", config.token)
                .putString("deviceLabel", config.deviceLabel)
                .apply()
        }

        fun load(context: Context): PairingConfig? {
            val p = prefs(context)
            val apiUrl = p.getString("apiUrl", null) ?: return null
            val sellerId = p.getString("sellerId", null) ?: return null
            val deviceId = p.getString("deviceId", null) ?: return null
            val token = p.getString("token", null) ?: return null
            val deviceLabel = p.getString("deviceLabel", "Android Store Phone") ?: "Android Store Phone"
            return PairingConfig(apiUrl, sellerId, deviceId, token, deviceLabel)
        }

        fun clear(context: Context) {
            prefs(context).edit().clear().apply()
        }
    }
}

