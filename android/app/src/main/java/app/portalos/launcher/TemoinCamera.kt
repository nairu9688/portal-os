package app.portalos.launcher

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.content.Context
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioManager
import android.media.ToneGenerator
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
 * L'interface web ne peut ni le cacher ni le modifier. Surveillance : cadre rouge tout autour de l'écran et un son.
 */
object TemoinCamera {
    private val principal = Handler(Looper.getMainLooper())
    private var pastille: View? = null
    private var cadre: View? = null
    private var pulsation: ObjectAnimator? = null
    private var gestion: WindowManager? = null

    /** Affiche le témoin et attend qu'il soit posé. Faux s'il ne peut pas l'être. */
    fun montrer(c: Context, usage: CameraPortal.Usage, qui: String): Boolean {
        if (!Settings.canDrawOverlays(c)) return false
        if (Looper.myLooper() == Looper.getMainLooper()) return poser(c, usage, qui)
        var ok = false
        val fini = CountDownLatch(1)
        principal.post { ok = poser(c, usage, qui); fini.countDown() }
        return fini.await(3, TimeUnit.SECONDS) && ok
    }

    private fun poser(c: Context, usage: CameraPortal.Usage, qui: String): Boolean {
        retirer()
        val wm = c.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        gestion = wm
        val d = c.resources.displayMetrics.density
        val surveille = usage == CameraPortal.Usage.SURVEILLANCE
        val point = View(c).apply { background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(if (surveille) 0xFFFFFFFF.toInt() else 0xFFFF453A.toInt()) } }
        val texte = TextView(c).apply {
            text = if (surveille) "Surveillance en cours · $qui" else "Caméra · Gemini te voit"
            setTextColor(0xFFFFFFFF.toInt()); textSize = 18f; typeface = Typeface.DEFAULT_BOLD
        }
        val couper = TextView(c).apply {
            text = "Couper"; setTextColor(0xFF1B2230.toInt()); textSize = 18f; typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
            background = GradientDrawable().apply { cornerRadius = 28 * d; setColor(0xFFFFFFFF.toInt()) }
            setPadding((20 * d).toInt(), 0, (20 * d).toInt(), 0)
            contentDescription = "Couper la caméra"
            setOnClickListener { if (surveille) Surveillance.fermer("coupée sur le Portal") else CameraPortal.fermer(CameraPortal.Usage.GEMINI) }
        }
        val ligne = LinearLayout(c).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            background = GradientDrawable().apply { cornerRadius = 34 * d; setColor(if (surveille) 0xF2C4242B.toInt() else 0xE61B2230.toInt()); setStroke((1 * d).toInt(), 0x55FFFFFF) }
            setPadding((18 * d).toInt(), (6 * d).toInt(), (6 * d).toInt(), (6 * d).toInt())
            addView(point, LinearLayout.LayoutParams((14 * d).toInt(), (14 * d).toInt()))
            addView(texte, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { marginStart = (12 * d).toInt(); marginEnd = (16 * d).toInt() })
            addView(couper, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, (56 * d).toInt()))
        }
        fun fenetre(l: Int, h: Int, touchable: Boolean) = WindowManager.LayoutParams(
            l, h, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
                (if (touchable) 0 else WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS) or
                // La surveillance garde l'écran allumé : le témoin doit rester visible.
                (if (surveille) WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON else 0),
            PixelFormat.TRANSLUCENT,
        )
        return try {
            wm.addView(ligne, fenetre(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, true).apply {
                gravity = Gravity.TOP or (if (surveille) Gravity.START else Gravity.CENTER_HORIZONTAL)
                x = if (surveille) (24 * d).toInt() else 0
                y = (12 * d).toInt()
                // Même en mode nuit ou sur l'écran noir, le témoin reste lisible.
                if (surveille) screenBrightness = 0.5f
            })
            pastille = ligne
            if (surveille) {
                val bord = View(c).apply { background = GradientDrawable().apply { setColor(0); setStroke((6 * d).toInt(), 0xFFE5484D.toInt()) } }
                wm.addView(bord, fenetre(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, false))
                cadre = bord
                signal()
            }
            pulsation = ObjectAnimator.ofFloat(point, View.ALPHA, 1f, 0.25f).apply { duration = 900; repeatCount = ValueAnimator.INFINITE; repeatMode = ValueAnimator.REVERSE; start() }
            true
        } catch (e: Exception) {
            Log.w("PortalOS-Camera", "Témoin impossible", e)
            retirer()
            false
        }
    }

    /** Deux notes, sur le canal des alarmes : quelqu'un dans la pièce l'entend même musique coupée. */
    private fun signal() {
        runCatching {
            val g = ToneGenerator(AudioManager.STREAM_ALARM, 70)
            g.startTone(ToneGenerator.TONE_PROP_BEEP2, 400)
            principal.postDelayed({ g.release() }, 900)
        }
    }

    fun cacher() {
        if (Looper.myLooper() == Looper.getMainLooper()) retirer() else principal.post { if (CameraPortal.usage == null) retirer() }
    }

    private fun retirer() {
        pulsation?.cancel()
        pulsation = null
        listOf(pastille, cadre).forEach { v -> v?.let { runCatching { gestion?.removeView(it) } } }
        pastille = null
        cadre = null
    }
}
