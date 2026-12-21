package app.portalos.launcher

import android.app.Activity
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.View
import android.view.WindowManager

/**
 * L'overlay de Muse demande le portrait à son ouverture, ce qui fait basculer l'écran un instant.
 * Sur Android 10, une fenêtre posée au-dessus des apps qui déclare une orientation l'emporte sur celle des apps :
 * on ajoute donc une fenêtre invisible de 1 px qui impose l'orientation actuelle, et on la retire au retour dans Portal OS.
 */
object RotationMuse {
    private var verrou: View? = null
    private val principal = Handler(Looper.getMainLooper())

    fun bloquer(activity: Activity) {
        if (verrou != null || !Settings.canDrawOverlays(activity)) return
        val paysage = activity.resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE
        val params = WindowManager.LayoutParams(
            1, 1,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
            PixelFormat.TRANSLUCENT,
        ).apply {
            screenOrientation = if (paysage) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
        }
        val vue = View(activity.applicationContext)
        runCatching {
            (activity.applicationContext.getSystemService(Activity.WINDOW_SERVICE) as WindowManager).addView(vue, params)
            verrou = vue
        }.onFailure { Log.w(MainActivity.TAG, "Rotation : impossible de la figer", it) }
    }

    fun liberer(activity: Activity) {
        val vue = verrou ?: return
        principal.postDelayed({
            if (verrou !== vue) return@postDelayed
            runCatching { (activity.applicationContext.getSystemService(Activity.WINDOW_SERVICE) as WindowManager).removeView(vue) }
            verrou = null
        }, 800)
    }
}
