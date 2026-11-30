# Tamam Android Alert Listener (`apps/android`)

Lightweight Kotlin companion app that forwards incoming Egyptian bank & mobile wallet notifications (`ANDROID_NOTIF` / `SMS_FORWARD`) from the store's Android phone to Tamam (`POST /webhooks/evidence/:sellerId`) and reports 15-minute heartbeats (`POST /devices/:sellerId/heartbeat`).

## Pairing Payload (from `/onboarding` QR Code)

```json
{
  "v": 1,
  "apiUrl": "https://api.yourdomain.com",
  "sellerId": "<seller-cuid>",
  "deviceId": "<device-cuid>",
  "token": "<one-time-hex-token>",
  "deviceLabel": "Shop Phone"
}
```

## Build

Open `apps/android` in **Android Studio (Ladybug / Koala+)** with JDK 17 and Android SDK 35, then build or install the APK onto the store's Android phone.

## OEM Battery-Optimization Checklist (`[VERIFY]` Q3)

To maintain `>=95%` notification delivery within 5 minutes during Cairo business hours (`09:00–23:59`):

- **Xiaomi (MIUI / HyperOS):** App Info → Enable *Autostart* → Battery saver → *No restrictions* → Lock app in Recents.
- **Samsung (One UI):** Battery → *Unrestricted* → Settings → Device Care → Battery → Background usage limits → Add *Tamam Listener* to *Never auto sleeping apps*.
- **Oppo / Realme (ColorOS):** App Management → Battery usage → Enable *Allow foreground activity*, *Allow background activity*, and *Allow auto-launch*.

