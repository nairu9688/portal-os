package app.portalos.launcher

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/**
 * Le témoin de caméra : dessiné par le natif, par-dessus toutes les apps, tant que Portal OS utilise la caméra.
 * L'interface web ne peut ni le cacher ni le modifier.
 */
object TemoinCamera {
    private val principal = Handler(Looper.getMainLooper())
    private var pastille: View? = null
    private var pulsation: ObjectAnimator? = null
    private var gestion: WindowManager? = null

    /** Affiche le témoin et attend qu'il soit posé. Faux s'il ne peut pas l'être. */
    fun montrer(c: Context): Boolean {
        if (!Settings.canDrawOverlays(c)) return false
        if (Looper.myLooper() == Looper.getMainLooper()) return poser(c)
        var ok = false
        val fini = CountDownLatch(1)
        principal.post { ok = poser(c); fini.countDown() }
        return fini.await(3, TimeUnit.SECONDS) && ok
    }

    private fun poser(c: Context): Boolean {
        retirer()
        val wm = c.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        gestion = wm
        val d = c.resources.displayMetrics.density
        val point = View(c).apply { background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0xFFFF453A.toInt()) } }
        val texte = TextView(c).apply {
            text = "Caméra · Gemini te voit"
            setTextColor(0xFFFFFFFF.toInt()); textSize = 18f; typeface = Typeface.DEFAULT_BOLD
        }
        val couper = TextView(c).apply {
            text = "Couper"; setTextColor(0xFF1B2230.toInt()); textSize = 18f; typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
            background = GradientDrawable().apply { cornerRadius = 28 * d; setColor(0xFFFFFFFF.toInt()) }
            setPadding((20 * d).toInt(), 0, (20 * d).toInt(), 0)
            contentDescription = "Couper la caméra"
            setOnClickListener { CameraPortal.fermer(CameraPortal.Usage.GEMINI) }
        }
        val ligne = LinearLayout(c).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = GradientDrawable().apply { cornerRadius = 34 * d; setColor(0xE61B2230.toInt()); setStroke((1 * d).toInt(), 0x55FFFFFF) }
            setPadding((18 * d).toInt(), (6 * d).toInt(), (6 * d).toInt(), (6 * d).toInt())
            addView(point, LinearLayout.LayoutParams((14 * d).toInt(), (14 * d).toInt()))
            addView(texte, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginStart = (12 * d).toInt(); marginEnd = (16 * d).toInt() })
            addView(couper, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, (56 * d).toInt()))
        }
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = (12 * d).toInt()
        }
        return try {
            wm.addView(ligne, params)
            pastille = ligne
            pulsation = ObjectAnimator.ofFloat(point, View.ALPHA, 1f, 0.25f).apply { duration = 900; repeatCount = ValueAnimator.INFINITE; repeatMode = ValueAnimator.REVERSE; start() }
            true
        } catch (e: Exception) {
            Log.w("PortalOS-Camera", "Témoin impossible", e)
            retirer()
            false
        }
    }

    fun cacher() {
        if (Looper.myLooper() == Looper.getMainLooper()) retirer() else principal.post { if (CameraPortal.usage == null) retirer() }
    }

    private fun retirer() {
        pulsation?.cancel()
        pulsation = null
        pastille?.let { runCatching { gestion?.removeView(it) } }
        pastille = null
    }
}
