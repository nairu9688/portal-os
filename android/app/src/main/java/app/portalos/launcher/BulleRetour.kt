package app.portalos.launcher

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.WindowManager
import android.widget.ImageView
import kotlin.math.abs

/**
 * Bulle flottante affichée par-dessus l'interface Portal d'origine :
 * un toucher ramène à Portal OS. On peut la faire glisser le long de l'écran.
 *
 * Nécessite l'autorisation « afficher par-dessus les autres apps » :
 * adb shell appops set app.portalos.launcher SYSTEM_ALERT_WINDOW allow
 */
class BulleRetour : Service() {

    private var vue: ImageView? = null
    private val wm by lazy { getSystemService(WINDOW_SERVICE) as WindowManager }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        demarrerAuPremierPlan()
        if (vue == null) afficher()
        return START_NOT_STICKY
    }

    private fun demarrerAuPremierPlan() {
        val nm = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(NotificationChannel(CANAL, "Retour à Portal OS", NotificationManager.IMPORTANCE_MIN))
        }
        val notif = (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) Notification.Builder(this, CANAL) else @Suppress("DEPRECATION") Notification.Builder(this))
            .setSmallIcon(R.drawable.ic_retour)
            .setContentTitle("Portal OS")
            .setContentText("Touche la bulle pour revenir à Portal OS")
            .build()
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(1, notif)
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun afficher() {
        val taille = (72 * resources.displayMetrics.density).toInt()
        val params = WindowManager.LayoutParams(
            taille, taille,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (16 * resources.displayMetrics.density).toInt()
            y = resources.displayMetrics.heightPixels / 2 - taille / 2
        }
        val v = ImageView(this).apply {
            setImageResource(R.drawable.ic_retour)
            setBackgroundResource(R.drawable.bulle_fond)
            val marge = taille / 4
            setPadding(marge, marge, marge, marge)
            contentDescription = "Revenir à Portal OS"
            alpha = 0.92f
        }
        var departX = 0; var departY = 0; var doigtX = 0f; var doigtY = 0f; var glisse = false
        v.setOnTouchListener { _, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> {
                    departX = params.x; departY = params.y; doigtX = e.rawX; doigtY = e.rawY; glisse = false
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - doigtX; val dy = e.rawY - doigtY
                    if (abs(dx) > 12 || abs(dy) > 12) glisse = true
                    if (glisse) {
                        params.x = departX + dx.toInt(); params.y = departY + dy.toInt()
                        runCatching { wm.updateViewLayout(v, params) }
                    }
                }
                MotionEvent.ACTION_UP -> if (!glisse) revenir()
            }
            true
        }
        runCatching { wm.addView(v, params); vue = v }.onFailure {
            Log.w(MainActivity.TAG, "Bulle de retour impossible", it)
            stopSelf()
        }
    }

    private fun revenir() {
        startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        stopSelf()
    }

    override fun onDestroy() {
        vue?.let { runCatching { wm.removeView(it) } }
        vue = null
        super.onDestroy()
    }

    companion object {
        private const val CANAL = "bulle"

        fun autorisee(ctx: Context): Boolean =
            Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(ctx)

        fun montrer(ctx: Context) {
            if (!autorisee(ctx)) return
            val i = Intent(ctx, BulleRetour::class.java)
            // startService d'abord : avec startForegroundService, revenir très vite dans Portal OS (la bulle est
            // retirée avant d'être créée) fait planter l'app. Portal OS vient de quitter l'écran, Android l'accepte.
            runCatching { ctx.startService(i) }.onFailure {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) runCatching { ctx.startForegroundService(i) }
            }
        }

        fun cacher(ctx: Context) {
            ctx.stopService(Intent(ctx, BulleRetour::class.java))
        }
    }
}
