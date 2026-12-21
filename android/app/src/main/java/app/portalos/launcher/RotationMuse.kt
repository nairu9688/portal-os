package app.portalos.launcher

import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log

/**
 * Pendant l'ouverture de Muse, on fige la rotation sur l'orientation actuelle : son overlay suit le réglage
 * « rotation automatique » de l'utilisateur et fait basculer l'écran en portrait un instant.
 * On rend la rotation automatique dès que Portal OS revient au premier plan.
 */
object RotationMuse {
    private var bloquee = false
    private var autoAvant = 1
    private val principal = Handler(Looper.getMainLooper())

    fun bloquer(activity: Activity) {
        if (bloquee || !Settings.System.canWrite(activity)) return
        val cr = activity.contentResolver
        runCatching {
            autoAvant = Settings.System.getInt(cr, Settings.System.ACCELEROMETER_ROTATION, 1)
            @Suppress("DEPRECATION")
            val rotation = activity.windowManager.defaultDisplay.rotation
            Settings.System.putInt(cr, Settings.System.USER_ROTATION, rotation)
            Settings.System.putInt(cr, Settings.System.ACCELEROMETER_ROTATION, 0)
            bloquee = true
        }.onFailure { Log.w(MainActivity.TAG, "Rotation : impossible de la figer", it) }
    }

    fun liberer(activity: Activity) {
        if (!bloquee) return
        val cr = activity.contentResolver
        principal.postDelayed({
            if (!bloquee) return@postDelayed
            runCatching { Settings.System.putInt(cr, Settings.System.ACCELEROMETER_ROTATION, autoAvant) }
            bloquee = false
        }, 800)
    }
}
