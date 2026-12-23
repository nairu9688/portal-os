package app.portalos.launcher

import android.accessibilityservice.AccessibilityService
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo

/**
 * Service d'accessibilité de Portal OS. Il sert à deux choses :
 *
 *  1. Muse (com.facebook.aura) : quand Portal OS vient d'ouvrir son overlay, il touche « Démarrer un appel vocal »
 *     (réponses lues, sous-titres) ; pendant cet appel, si les sous-titres ne bougent plus pendant 7 s (10 s au premier
 *     tour), il touche « Terminer l'appel », comme Gemini qui se ferme tout seul quand on ne lui parle plus.
 *  2. La télécommande : pointeur à l'écran, toucher, défilement, retour et saisie de texte, dans toutes les apps,
 *     uniquement sur ordre d'un téléphone associé (voir Telecommande.kt).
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
        principal.post { cacherPointeur() }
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

    /* ---------------- Télécommande : pointeur, gestes, texte ---------------- */

    private var pointeur: android.view.View? = null
    private var px = -1f
    private var py = -1f
    private var gesteEnCours = false
    private var resteX = 0f
    private var resteY = 0f
    private val masquer = Runnable { cacherPointeur() }
    private val fenetres by lazy { getSystemService(WINDOW_SERVICE) as android.view.WindowManager }

    private fun ecran(): android.graphics.Point = android.graphics.Point().also {
        @Suppress("DEPRECATION") fenetres.defaultDisplay.getRealSize(it)
    }

    private fun taillePointeur() = (44 * resources.displayMetrics.density).toInt()

    private fun position() = android.view.WindowManager.LayoutParams(
        taillePointeur(), taillePointeur(),
        android.view.WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
        android.view.WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
            android.view.WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or android.view.WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
        android.graphics.PixelFormat.TRANSLUCENT,
    ).apply {
        gravity = android.view.Gravity.TOP or android.view.Gravity.START
        x = (px - taillePointeur() / 2f).toInt()
        y = (py - taillePointeur() / 2f).toInt()
    }

    fun deplacerPointeur(dx: Float, dy: Float) {
        principal.post {
            if (!dx.isFinite() || !dy.isFinite()) return@post
            val e = ecran()
            if (px < 0) { px = e.x / 2f; py = e.y / 2f }
            px = (px + dx).coerceIn(0f, e.x - 1f)
            py = (py + dy).coerceIn(0f, e.y - 1f)
            montrerPointeur()
        }
    }

    private fun montrerPointeur() {
        val vue = pointeur
        if (vue == null) {
            val v = android.view.View(this).apply { setBackgroundResource(R.drawable.pointeur) }
            runCatching { fenetres.addView(v, position()); pointeur = v }.onFailure { Log.w(MainActivity.TAG, "Pointeur impossible", it) }
        } else runCatching { fenetres.updateViewLayout(vue, position()) }
        principal.removeCallbacks(masquer)
        principal.postDelayed(masquer, 6_000)
    }

    private fun cacherPointeur() {
        pointeur?.let { runCatching { fenetres.removeView(it) } }
        pointeur = null
    }

    fun toucherPointeur(long: Boolean) {
        principal.post {
            val e = ecran()
            if (px < 0) { px = e.x / 2f; py = e.y / 2f }
            px = px.coerceIn(0f, e.x - 1f)
            py = py.coerceIn(0f, e.y - 1f)
            montrerPointeur()
            pointeur?.animate()?.scaleX(0.7f)?.scaleY(0.7f)?.setDuration(80)?.withEndAction {
                pointeur?.animate()?.scaleX(1f)?.scaleY(1f)?.setDuration(120)
            }
            val chemin = android.graphics.Path().apply { moveTo(px, py) }
            geste(chemin, if (long) 700L else 60L)
        }
    }

    /** Défilement au niveau du pointeur ; les petits déplacements s'additionnent tant qu'un geste est en cours. */
    fun defiler(dx: Float, dy: Float) {
        principal.post {
            if (!dx.isFinite() || !dy.isFinite()) return@post
            resteX += dx
            resteY += dy
            if (!gesteEnCours) glisser()
        }
    }

    private fun glisser() {
        val e = ecran()
        val vertical = Math.abs(resteY) >= Math.abs(resteX)
        val d = (if (vertical) resteY else resteX).coerceIn(-500f, 500f)
        resteX = 0f
        resteY = 0f
        if (Math.abs(d) < 24f) return
        val cx = if (px < 0) e.x / 2f else px
        val cy = if (px < 0) e.y / 2f else py
        // On part du pointeur, en gardant tout le geste à l'intérieur de l'écran (loin des bords, réservés au système).
        fun depart(centre: Float, taille: Int) = if (d > 0) centre.coerceIn(60f, maxOf(60f, taille - 60f - d)) else centre.coerceIn(minOf(taille - 60f, 60f - d), taille - 60f)
        val chemin = android.graphics.Path()
        if (vertical) { val y = depart(cy, e.y); chemin.moveTo(cx.coerceIn(20f, e.x - 20f), y); chemin.lineTo(cx.coerceIn(20f, e.x - 20f), y + d) }
        else { val x = depart(cx, e.x); chemin.moveTo(x, cy.coerceIn(20f, e.y - 20f)); chemin.lineTo(x + d, cy.coerceIn(20f, e.y - 20f)) }
        geste(chemin, 160L)
    }

    private fun geste(chemin: android.graphics.Path, duree: Long) {
        val g = android.accessibilityservice.GestureDescription.Builder()
            .addStroke(android.accessibilityservice.GestureDescription.StrokeDescription(chemin, 0, duree)).build()
        gesteEnCours = dispatchGesture(g, object : GestureResultCallback() {
            override fun onCompleted(d: android.accessibilityservice.GestureDescription?) = fin()
            override fun onCancelled(d: android.accessibilityservice.GestureDescription?) = fin()
            private fun fin() {
                gesteEnCours = false
                if (Math.abs(resteX) + Math.abs(resteY) >= 24f) glisser()
            }
        }, principal)
    }

    fun retour() {
        principal.post { performGlobalAction(GLOBAL_ACTION_BACK) }
    }

    /** Remplace le contenu du champ de texte actif sur le Portal. Faux s'il n'y en a pas. */
    fun ecrire(texte: String): Boolean {
        val champ = findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.takeIf { it.isEditable } ?: return false
        val args = android.os.Bundle().apply { putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, texte) }
        return champ.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args)
    }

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
