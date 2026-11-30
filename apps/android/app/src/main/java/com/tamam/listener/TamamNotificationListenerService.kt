package com.tamam.listener

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant

class TamamNotificationListenerService : NotificationListenerService() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    companion object {
        private const val TAG = "TamamListener"

        private val FINANCIAL_PACKAGES = setOf(
            "com.egyptianbanks.instapay",
            "com.emeint.android.myservices",
            "com.orange.egypt.orangecash",
            "com.orange.myorange",
            "com.etisalat.etisalatcash",
            "com.etisalat.myetisalat",
            "com.te.wepay",
            "com.cib.mobile",
            "com.nbe.mobile",
            "com.banquemisr.bmonline",
            "com.qnb.alahli",
        )

        private val SMS_PACKAGES = setOf(
            "com.google.android.apps.messaging",
            "com.samsung.android.messaging",
            "com.android.mms",
        )

        private val PERSONAL_EGYPT_PHONE_RE = Regex("^\\+?20?1[0125]\\d{8}$|^01[0125]\\d{8}$")
        private val OTP_NOISE_RE = Regex(
            "(?:\\botp\\b|verification\\s+code|one-time|رمز\\s*التحقق|كود\\s*التفعيل|كلمة\\s*المرور\\s*المؤقتة)",
            RegexOption.IGNORE_CASE,
        )
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName?.lowercase() ?: return
        val isFinancialApp = pkg in FINANCIAL_PACKAGES
        val isSmsApp = pkg in SMS_PACKAGES
        if (!isFinancialApp && !isSmsApp) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim()
        val text = bigText ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        if (text.length < 8) return

        // Never forward personal MSISDN SMS threads or OTP codes
        if (isSmsApp && PERSONAL_EGYPT_PHONE_RE.matches(title.replace(" ", ""))) return
        if (OTP_NOISE_RE.containsMatchIn(text)) return

        val config = PairingConfig.load(applicationContext) ?: return
        val source = if (isSmsApp) "SMS_FORWARD" else "ANDROID_NOTIF"
        val senderApp = if (isSmsApp && title.isNotBlank()) title else pkg
        val receivedAtIso = Instant.ofEpochMilli(sbn.postTime).toString()

        scope.launch {
            runCatching {
                val ok = TamamApiClient.sendEvidence(
                    config = config,
                    source = source,
                    senderApp = senderApp,
                    rawText = text,
                    receivedAtIso = receivedAtIso,
                )
                if (!ok) {
                    Log.w(TAG, "Evidence webhook rejected notification from $senderApp")
                }
            }.onFailure { err ->
                Log.w(TAG, "Failed to forward notification from $senderApp", err)
            }
        }
    }

    override fun onDestroy() {
        scope.cancel()
        super.onDestroy()
    }
}

