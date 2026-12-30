package pl.example.nawigacja3d

import android.content.Intent
import androidx.core.content.ContextCompat
import com.getcapacitor.*
import com.getcapacitor.annotation.CapacitorPlugin

/** Most dla platform.js. W MainActivity.onCreate, przed super: registerPlugin(DriveServicePlugin::class.java) */
@CapacitorPlugin(name = "DriveService")
class DriveServicePlugin : Plugin() {
    @PluginMethod fun start(call: PluginCall) {
        try {
            ContextCompat.startForegroundService(context, Intent(context, DriveService::class.java).putExtra("title", call.getString("title")))
            call.resolve()
        } catch (e: Exception) { call.reject(e.message) }
    }
    @PluginMethod fun stop(call: PluginCall) { context.stopService(Intent(context, DriveService::class.java)); call.resolve() }
}
