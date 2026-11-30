package com.tamam.listener

import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

class MainActivity : AppCompatActivity() {
    private val uiScope = CoroutineScope(Dispatchers.Main)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 64, 48, 64)
        }

        val statusText = TextView(this).apply {
            textSize = 15f
        }
        val jsonInput = EditText(this).apply {
            hint = "Paste QR pairing JSON from Tamam /onboarding"
            minLines = 4
        }
        val saveBtn = Button(this).apply { text = "Save Pairing & Start 15m Heartbeat" }
        val notifBtn = Button(this).apply { text = "1. Enable Notification Access" }
        val batteryBtn = Button(this).apply { text = "2. Disable Battery Optimization" }
        val pingBtn = Button(this).apply { text = "3. Send Test Heartbeat Now" }

        fun refreshStatus(message: String? = null) {
            val cfg = PairingConfig.load(this)
            val notifOk = isNotificationAccessEnabled()
            val batteryOk = isIgnoringBatteryOptimizations()
            statusText.text = buildString {
                appendLine("Tamam Store Listener")
                appendLine("Paired: ${cfg?.deviceLabel ?: "Not paired"}")
                appendLine("Notification Access: ${if (notifOk) "ENABLED" else "MISSING"}")
                appendLine("Battery Exemption: ${if (batteryOk) "OK" else "ACTION REQUIRED"}")
                if (message != null) appendLine("\n$message")
            }
        }

        saveBtn.setOnClickListener {
            runCatching {
                val parsed = PairingConfig.fromQrJson(jsonInput.text.toString())
                PairingConfig.save(this, parsed)
                HeartbeatWorker.schedule(this)
                refreshStatus("Saved pairing for ${parsed.deviceLabel}. Heartbeat scheduled every 15m.")
            }.onFailure { err ->
                refreshStatus("Invalid pairing JSON: ${err.message}")
            }
        }

        notifBtn.setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }

        batteryBtn.setOnClickListener {
            val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
                data = Uri.parse("package:$packageName")
            }
            startActivity(intent)
        }

        pingBtn.setOnClickListener {
            val cfg = PairingConfig.load(this)
            if (cfg == null) {
                refreshStatus("Pair device first before testing heartbeat.")
                return@setOnClickListener
            }
            uiScope.launch {
                val ok = withContext(Dispatchers.IO) {
                    runCatching { TamamApiClient.sendHeartbeat(cfg) }.getOrDefault(false)
                }
                refreshStatus(if (ok) "Heartbeat delivered (201 OK)." else "Heartbeat failed — check API URL & network.")
            }
        }

        root.addView(statusText)
        root.addView(jsonInput)
        root.addView(saveBtn)
        root.addView(notifBtn)
        root.addView(batteryBtn)
        root.addView(pingBtn)

        setContentView(ScrollView(this).apply { addView(root) })
        refreshStatus()
    }

    private fun isNotificationAccessEnabled(): Boolean {
        val enabled = Settings.Secure.getString(contentResolver, "enabled_notification_listeners") ?: return false
        val expected = ComponentName(this, TamamNotificationListenerService::class.java).flattenToString()
        return enabled.contains(expected)
    }

    private fun isIgnoringBatteryOptimizations(): Boolean {
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        return pm.isIgnoringBatteryOptimizations(packageName)
    }
}

