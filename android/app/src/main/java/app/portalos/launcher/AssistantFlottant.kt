package app.portalos.launcher

import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.content.Context
import android.content.Intent
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.Log
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Pastille de l'assistant par-dessus les autres apps : quand Gemini travaille pendant qu'une autre app
 * est au premier plan (Apple Music, Netflix…), on voit qu'il écoute ou répond, et sa dernière phrase.
 * Un toucher ramène à Portal OS ; la croix arrête l'assistant.
 */
object AssistantFlottant {
    private val principal = Handler(Looper.getMainLooper())
    private var vue: LinearLayout? = null
    private var etat: TextView? = null
    private var texte: TextView? = null
    private var etoile: ImageView? = null
    private var animation: ObjectAnimator? = null
    private var ctx: Context? = null
    /** Vrai quand Portal OS est à l'écran : la pastille est alors inutile. */
    var portalOsVisible = true
        set(v) {
            field = v
            actualiser()
        }

    private var phase = "repos"
    private var derniere = ""

    fun attacher(c: Context) {
        ctx = c.applicationContext
    }

    fun phase(p: String) {
        phase = p
        actualiser()
    }

    fun parole(t: String, nouveauTour: Boolean) {
        derniere = if (nouveauTour) t else (derniere + t).takeLast(220)
        principal.post { texte?.text = derniere.trim() }
    }

    private fun actualiser() = principal.post {
        val montrer = !portalOsVisible && AssistantVocal.actif() && BulleRetour.autorisee(ctx ?: return@post)
        if (montrer && vue == null) creer()
        if (!montrer && vue != null) retirer()
        etat?.text = when (phase) {
            "connexion" -> "Connexion…"
            "parle" -> "Gemini répond"
            else -> "Gemini t'écoute"
        }
        animation?.let { if (phase == "parle") it.start() else it.cancel() }
        etoile?.apply { if (phase != "parle") { scaleX = 1f; scaleY = 1f } }
    }

    private fun creer() {
        val c = ctx ?: return
        val wm = c.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val d = c.resources.displayMetrics.density
        val ligne = LinearLayout(c).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundResource(R.drawable.pastille_fond)
            setPadding((16 * d).toInt(), (12 * d).toInt(), (12 * d).toInt(), (12 * d).toInt())
            elevation = 12 * d
        }
        val star = ImageView(c).apply { setImageResource(R.drawable.ic_gemini) }
        ligne.addView(star, LinearLayout.LayoutParams((40 * d).toInt(), (40 * d).toInt()))
        val colonne = LinearLayout(c).apply { orientation = LinearLayout.VERTICAL; setPadding((14 * d).toInt(), 0, (14 * d).toInt(), 0) }
        val e = TextView(c).apply { setTextColor(0xFFFFFFFF.toInt()); textSize = 18f; typeface = Typeface.DEFAULT_BOLD }
        val t = TextView(c).apply {
            setTextColor(0xCCFFFFFF.toInt()); textSize = 17f; maxLines = 2; ellipsize = TextUtils.TruncateAt.START
            text = derniere.trim()
        }
        colonne.addView(e)
        colonne.addView(t)
        ligne.addView(colonne, LinearLayout.LayoutParams((520 * d).toInt(), LinearLayout.LayoutParams.WRAP_CONTENT))
        val fermer = TextView(c).apply {
            text = "✕"; setTextColor(0xFFFFFFFF.toInt()); textSize = 24f; gravity = Gravity.CENTER
            contentDescription = "Arrêter l'assistant"
            setOnClickListener { AssistantVocal.arreter() }
        }
        ligne.addView(fermer, LinearLayout.LayoutParams((56 * d).toInt(), (56 * d).toInt()))
        ligne.setOnClickListener {
            c.startActivity(Intent(c, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT))
        }
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = (28 * d).toInt()
        }
        runCatching { wm.addView(ligne, params) }.onFailure { Log.w(MainActivity.TAG, "Pastille de l'assistant impossible", it); return }
        vue = ligne; etat = e; texte = t; etoile = star
        animation = ObjectAnimator.ofFloat(star, View.ROTATION, 0f, 360f).apply {
            duration = 2400; repeatCount = ValueAnimator.INFINITE
        }
    }

    private fun retirer() {
        val c = ctx ?: return
        val wm = c.getSystemService(Context.WINDOW_SERVICE) as WindowManager
        animation?.cancel()
        vue?.let { runCatching { wm.removeView(it) } }
        vue = null; etat = null; texte = null; etoile = null; animation = null
    }
}
