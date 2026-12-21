package app.portalos.launcher

import android.accessibilityservice.AccessibilityService
import android.os.SystemClock
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Service d'accessibilité limité à Muse (com.facebook.aura) : quand Portal OS vient d'ouvrir l'overlay de Muse,
 * il touche « Démarrer un appel vocal » pour passer directement en appel (réponses lues à voix haute, sous-titres).
 * Il ne fait rien d'autre et seulement dans les secondes qui suivent la demande.
 *
 * Activation (une fois, par adb) :
 *   settings put secure enabled_accessibility_services app.portalos.launcher/.AppelMuse
 *   settings put secure accessibility_enabled 1
 */
class AppelMuse : AccessibilityService() {

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (SystemClock.elapsedRealtime() > appelJusqua) return
        if (event?.packageName?.toString() != PAQUET) return
        val bouton = chercherBouton() ?: return
        val cible = generateSequence(bouton) { it.parent }.firstOrNull { it.isClickable } ?: bouton
        if (cible.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
            appelJusqua = 0
            Log.i(MainActivity.TAG, "Muse : appel vocal démarré automatiquement")
        }
    }

    private fun chercherBouton(): AccessibilityNodeInfo? {
        val racines = buildList {
            rootInActiveWindow?.let { add(it) }
            runCatching { windows }.getOrNull()?.forEach { w -> w.root?.let { add(it) } }
        }
        for (racine in racines) {
            if (racine.packageName?.toString() != PAQUET) continue
            for (libelle in LIBELLES) {
                racine.findAccessibilityNodeInfosByText(libelle)
                    ?.firstOrNull { it.contentDescription?.toString()?.equals(libelle, ignoreCase = true) == true || it.text?.toString()?.equals(libelle, ignoreCase = true) == true }
                    ?.let { return it }
            }
            racine.findAccessibilityNodeInfosByViewId("hatch-voice-call-button")?.firstOrNull()?.let { return it }
        }
        return null
    }

    override fun onInterrupt() {}

    companion object {
        const val PAQUET = "com.facebook.aura"
        private val LIBELLES = listOf("Démarrer un appel vocal", "Start voice call", "Iniciar llamada de voz")

        /** Heure limite (elapsedRealtime) jusqu'à laquelle on doit lancer l'appel ; 0 = rien à faire. */
        @Volatile var appelJusqua: Long = 0

        fun demander() {
            appelJusqua = SystemClock.elapsedRealtime() + 8_000
        }
    }
}
