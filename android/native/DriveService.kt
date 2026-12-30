package pl.example.nawigacja3d

import android.app.*
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/** Usługa pierwszoplanowa typu „location”: żyje wyłącznie w czasie prowadzenia, uruchamia ją kierowca przyciskiem JEDŹ. */
class DriveService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null || intent.action == STOP) { stopForegroundAndSelf(); return START_NOT_STICKY }
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(NotificationChannel(CHANNEL, "Prowadzenie", NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, packageManager.getLaunchIntentForPackage(packageName), PendingIntent.FLAG_IMMUTABLE)
        val stop = PendingIntent.getService(this, 1, Intent(this, DriveService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        val note = NotificationCompat.Builder(this, CHANNEL).setSmallIcon(android.R.drawable.ic_menu_directions)
            .setContentTitle(intent.getStringExtra("title") ?: "Prowadzenie").setContentText("Nawigacja używa lokalizacji do końca trasy")
            .setCategory(NotificationCompat.CATEGORY_NAVIGATION).setOngoing(true).setContentIntent(open).addAction(0, "Zakończ", stop).build()
        try {
            ServiceCompat.startForeground(this, 1, note, if (Build.VERSION.SDK_INT >= 29) ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else 0)
        } catch (e: Exception) { stopSelf() } // brak zgody na lokalizację: prowadzenie działa dalej, dopóki aplikacja jest na ekranie
        return START_NOT_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) = stopForegroundAndSelf()
    private fun stopForegroundAndSelf() { ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE); stopSelf() }

    companion object { const val CHANNEL = "drive"; const val STOP = "stop" }
}
