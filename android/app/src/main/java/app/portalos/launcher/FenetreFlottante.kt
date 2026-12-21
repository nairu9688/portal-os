package app.portalos.launcher

import android.app.ActivityOptions
import android.content.Context
import android.content.Intent
import android.graphics.Rect
import android.provider.Settings
import android.util.Log

/**
 * Ouvre une app dans une petite fenêtre flottante (mode « freeform » d'Android, activé par adb :
 * settings put global enable_freeform_support 1 et force_resizable_activities 1, puis redémarrage).
 * La fenêtre a sa propre barre avec « agrandir » et une croix pour fermer.
 */
object FenetreFlottante {
    private const val MODE_FREEFORM = 5

    fun disponible(ctx: Context): Boolean =
        runCatching { Settings.Global.getInt(ctx.contentResolver, "enable_freeform_support", 0) == 1 }.getOrDefault(false)

    /** Coin haut droit de l'écran, sous la barre du haut (en pixels de l'écran actuel). */
    private fun cadre(ctx: Context): Rect {
        val m = ctx.resources.displayMetrics
        val largeur = (m.widthPixels * 0.40).toInt().coerceAtLeast(480)
        val hauteur = (m.heightPixels * 0.48).toInt().coerceAtLeast(360)
        val marge = (16 * m.density).toInt()
        val haut = (90 * m.density).toInt()
        return Rect(m.widthPixels - largeur - marge, haut, m.widthPixels - marge, haut + hauteur)
    }

    fun ouvrir(ctx: Context, paquet: String): Boolean {
        val intent = ctx.packageManager.getLaunchIntentForPackage(paquet) ?: return false
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (!disponible(ctx)) return runCatching { ctx.startActivity(intent); true }.getOrDefault(false)
        val options = ActivityOptions.makeBasic().setLaunchBounds(cadre(ctx))
        // setLaunchWindowingMode est masqué dans le SDK public : on y accède par réflexion.
        runCatching {
            ActivityOptions::class.java.getMethod("setLaunchWindowingMode", Int::class.javaPrimitiveType).invoke(options, MODE_FREEFORM)
        }.onFailure { Log.w(MainActivity.TAG, "Fenêtre flottante : mode freeform indisponible", it) }
        return runCatching { ctx.startActivity(intent, options.toBundle()); true }.getOrElse {
            Log.w(MainActivity.TAG, "Fenêtre flottante impossible pour $paquet", it)
            false
        }
    }
}
