package app.portalos.launcher

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.util.Log
import org.json.JSONArray
import java.util.Calendar

/**
 * Routines programmées : l'interface web envoie la liste complète (JSON),
 * on garde une seule alarme, celle de la prochaine routine, et on la replanifie
 * à chaque déclenchement et au démarrage de l'appareil.
 */
object Planificateur {
    private const val PREFS = "routines"
    private const val CLE = "liste"
    const val EXTRA_ROUTINE = "routine"

    fun enregistrer(contexte: Context, json: String) {
        contexte.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(CLE, json).apply()
        planifier(contexte)
    }

    /** Prochaine routine active : (id, heure de déclenchement en ms) */
    fun prochaine(json: String, depuis: Calendar = Calendar.getInstance()): Pair<String, Long>? {
        val liste = runCatching { JSONArray(json) }.getOrNull() ?: return null
        var meilleure: Pair<String, Long>? = null
        for (i in 0 until liste.length()) {
            val r = liste.optJSONObject(i) ?: continue
            if (!r.optBoolean("active")) continue
            // Une routine mal enregistrée est ignorée : elle ne doit pas empêcher les autres (ni faire planter le démarrage).
            val heure = r.optString("heure").split(":").mapNotNull { it.toIntOrNull() }
            val jours = r.optJSONArray("jours")?.let { a -> (0 until a.length()).map { a.optInt(it) }.toSet() } ?: continue
            if (heure.size != 2) continue
            val (h, m) = heure
            for (decalage in 0..8) {
                val c = (depuis.clone() as Calendar).apply {
                    add(Calendar.DAY_OF_YEAR, decalage)
                    set(Calendar.HOUR_OF_DAY, h)
                    set(Calendar.MINUTE, m)
                    set(Calendar.SECOND, 0)
                    set(Calendar.MILLISECOND, 0)
                }
                // Calendar : dimanche = 1 … samedi = 7 → ISO : lundi = 1 … dimanche = 7
                val iso = if (c.get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY) 7 else c.get(Calendar.DAY_OF_WEEK) - 1
                if (iso !in jours || c.timeInMillis <= depuis.timeInMillis) continue
                // Réveil soleil : on se déclenche `avance` minutes plus tôt, pour le lever de soleil, puis une
                // seconde fois à l'heure dite. L'interface ignore la seconde si tout va bien ; sinon, elle sonne.
                val aube = c.timeInMillis - r.optInt("avance", 0) * 60_000L
                val quand = if (aube > depuis.timeInMillis) aube else c.timeInMillis
                if (meilleure == null || quand < meilleure.second) meilleure = r.getString("id") to quand
                break
            }
        }
        return meilleure
    }

    fun planifier(contexte: Context) {
        val json = contexte.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(CLE, null) ?: return
        val alarmes = contexte.getSystemService(AlarmManager::class.java)
        val intent = Intent(contexte, RecepteurRoutine::class.java)
        val existante = PendingIntent.getBroadcast(contexte, 0, intent, PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE)
        existante?.let { alarmes.cancel(it) }
        val (id, quand) = prochaine(json) ?: return
        val pi = PendingIntent.getBroadcast(
            contexte, 0, intent.putExtra(EXTRA_ROUTINE, id),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val exacte = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmes.canScheduleExactAlarms()
        if (exacte) alarmes.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quand, pi)
        else alarmes.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quand, pi)
        Log.i(MainActivity.TAG, "Routine $id programmée pour ${java.util.Date(quand)}")
    }
}

/** L'alarme sonne : on ramène Portal OS au premier plan avec l'identifiant de la routine. */
class RecepteurRoutine : BroadcastReceiver() {
    override fun onReceive(contexte: Context, intent: Intent) {
        val id = intent.getStringExtra(Planificateur.EXTRA_ROUTINE) ?: return
        Log.i(MainActivity.TAG, "Routine déclenchée : $id")
        // Écran éteint ou en veille Meta : un réveil doit quand même s'afficher.
        @Suppress("DEPRECATION")
        runCatching {
            (contexte.getSystemService(Context.POWER_SERVICE) as android.os.PowerManager)
                .newWakeLock(android.os.PowerManager.SCREEN_BRIGHT_WAKE_LOCK or android.os.PowerManager.ACQUIRE_CAUSES_WAKEUP, "portalos:routine").acquire(60_000)
        }
        contexte.startActivity(
            Intent(contexte, MainActivity::class.java)
                .putExtra(Planificateur.EXTRA_ROUTINE, id)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP),
        )
        Planificateur.planifier(contexte)
    }
}

/** Après un redémarrage ou un changement d'heure, on reprogramme. */
class RecepteurDemarrage : BroadcastReceiver() {
    private val actions = setOf(Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED)

    override fun onReceive(contexte: Context, intent: Intent) {
        if (intent.action !in actions) return
        Planificateur.planifier(contexte)
    }
}
