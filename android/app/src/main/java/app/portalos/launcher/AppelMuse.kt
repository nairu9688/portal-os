package app.portalos.launcher

import android.accessibilityservice.AccessibilityService
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Service d'accessibilité limité à Muse (com.facebook.aura) :
 *  - quand Portal OS vient d'ouvrir l'overlay de Muse, il touche « Démarrer un appel vocal » (réponses lues, sous-titres) ;
 *  - pendant cet appel, si les sous-titres ne bougent plus pendant 7 s (10 s au premier tour), il touche « Terminer l'appel »,
 *    comme Gemini qui se ferme tout seul quand on ne lui parle plus.
 * Il ne touche à rien d'autre, et seulement pour un appel lancé depuis Portal OS.
 *
 * Activation (une fois, par adb), en gardant les services déjà actifs :
 *   settings put secure enabled_accessibility_services <existants>:app.portalos.launcher/.AppelMuse
 */
class AppelMuse : AccessibilityService() {

    private val principal = Handler(Looper.getMainLooper())
    private var appelActif = false
    private var debutAppel = 0L
    private var derniereActivite = 0L
    private var echanges = 0
    private var signature = ""

    private val surveillance = object : Runnable {
        override fun run() {
            if (!appelActif) return
            val maintenant = SystemClock.elapsedRealtime()
            val fin = chercher(LIBELLES_FIN)
            if (fin == null && maintenant - debutAppel > 4_000) {
                // Plus de bouton « Terminer » : l'appel a été raccroché à la main.
                appelActif = false
                return
            }
            val delai = if (echanges <= 1) DELAI_PREMIER_TOUR else DELAI_SILENCE
            if (fin != null && maintenant - derniereActivite > delai) {
                cliquer(fin)
                appelActif = false
                // Puis on referme l'overlay de Muse, comme Gemini qui disparaît : retour dans Portal OS.
                principal.postDelayed({ performGlobalAction(GLOBAL_ACTION_BACK) }, 900)
                Log.i(MainActivity.TAG, "Muse : appel terminé après ${delai / 1000} s sans échange")
                return
            }
            principal.postDelayed(this, 1_000)
        }
    }

    /** Cherche le bouton d'appel toutes les 300 ms tant que la demande est valable (sans attendre les évènements). */
    private val recherche = object : Runnable {
        override fun run() {
            if (SystemClock.elapsedRealtime() > appelJusqua) {
                if (appelJusqua != 0L) Log.i(MainActivity.TAG, "Muse : bouton d'appel introuvable (fenêtres : ${descriptionFenetres()})")
                appelJusqua = 0
                return
            }
            if (!essayerAppel()) principal.postDelayed(this, 300)
        }
    }

    override fun onServiceConnected() {
        super.onServiceConnected()
        instance = this
        Log.i(MainActivity.TAG, "Muse : service d'appel automatique prêt")
    }

    override fun onDestroy() {
        if (instance === this) instance = null
        super.onDestroy()
    }

    private fun descriptionFenetres(): String =
        runCatching { windows.joinToString { "${it.type}/${it.root?.packageName}" } }.getOrDefault("?")

    private fun essayerAppel(): Boolean {
        val maintenant = SystemClock.elapsedRealtime()
        val bouton = chercher(LIBELLES_APPEL) ?: return false
        if (!cliquer(bouton)) return false
        appelJusqua = 0
        appelActif = true
        debutAppel = maintenant
        derniereActivite = maintenant
        echanges = 0
        signature = ""
        principal.removeCallbacks(surveillance)
        principal.postDelayed(surveillance, 1_000)
        Log.i(MainActivity.TAG, "Muse : appel vocal démarré automatiquement")
        return true
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        if (event?.packageName?.toString() != PAQUET) return
        val maintenant = SystemClock.elapsedRealtime()

        if (maintenant < appelJusqua) {
            essayerAppel()
            return
        }
        if (appelActif) {
            // Les sous-titres changent quand Muse parle (et quand on lui parle) : c'est notre signe de vie.
            val texte = textesVisibles()
            if (texte != signature) {
                if (texte.isNotBlank() && signature.isBlank()) echanges++
                signature = texte
                derniereActivite = maintenant
            }
        }
    }

    private fun racines(): List<AccessibilityNodeInfo> = buildList {
        rootInActiveWindow?.let { add(it) }
        runCatching { windows }.getOrNull()?.forEach { w -> w.root?.let { add(it) } }
    }.filter { it.packageName?.toString() == PAQUET }

    /** Parcourt tout l'arbre de Muse (les vues Compose ne répondent pas toujours à la recherche par texte d'Android). */
    private fun chercher(libelles: List<String>): AccessibilityNodeInfo? {
        fun correspond(n: AccessibilityNodeInfo): Boolean {
            val d = n.contentDescription?.toString()?.trim()
            val t = n.text?.toString()?.trim()
            return libelles.any { it.equals(d, ignoreCase = true) || it.equals(t, ignoreCase = true) }
        }
        fun parcourir(n: AccessibilityNodeInfo?, profondeur: Int): AccessibilityNodeInfo? {
            if (n == null || profondeur > 40) return null
            if (correspond(n)) return n
            for (i in 0 until n.childCount) parcourir(n.getChild(i), profondeur + 1)?.let { return it }
            return null
        }
        for (racine in racines()) parcourir(racine, 0)?.let { return it }
        return null
    }

    private fun cliquer(noeud: AccessibilityNodeInfo): Boolean {
        val cible = generateSequence(noeud) { it.parent }.firstOrNull { it.isClickable } ?: noeud
        return cible.performAction(AccessibilityNodeInfo.ACTION_CLICK)
    }

    /** Tous les textes affichés par Muse (les sous-titres), mis bout à bout. */
    private fun textesVisibles(): String {
        val morceaux = mutableListOf<String>()
        fun parcourir(n: AccessibilityNodeInfo?, profondeur: Int) {
            if (n == null || profondeur > 30) return
            n.text?.toString()?.takeIf { it.isNotBlank() }?.let { morceaux += it }
            for (i in 0 until n.childCount) parcourir(n.getChild(i), profondeur + 1)
        }
        racines().forEach { parcourir(it, 0) }
        return morceaux.joinToString("\n")
    }

    override fun onInterrupt() {}

    companion object {
        const val PAQUET = "com.facebook.aura"
        private const val DELAI_SILENCE = 7_000L
        private const val DELAI_PREMIER_TOUR = 10_000L
        private val LIBELLES_APPEL = listOf("Démarrer un appel vocal", "Start voice call", "Iniciar llamada de voz")
        private val LIBELLES_FIN = listOf("Terminer l’appel", "Terminer l'appel", "End call", "Finalizar llamada")

        /** Heure limite (elapsedRealtime) jusqu'à laquelle on doit lancer l'appel ; 0 = rien à faire. */
        @Volatile var appelJusqua: Long = 0

        @Volatile var instance: AppelMuse? = null

        fun demander() {
            appelJusqua = SystemClock.elapsedRealtime() + 8_000
            val service = instance
            if (service == null) Log.i(MainActivity.TAG, "Muse : service d'appel automatique inactif")
            service?.principal?.let { it.removeCallbacks(service.recherche); it.postDelayed(service.recherche, 400) }
        }
    }
}
