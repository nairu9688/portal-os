import { bridge, on } from "./bridge";
import { memoire } from "./store";

/**
 * VPN espagnol (OpenVPN for Android piloté par Portal OS) pour les programmes réservés à l'Espagne.
 * États d'OpenVPN : CONNECTED, NOPROCESS, WAIT, AUTH, GET_CONFIG, ASSIGN_IP, ADD_ROUTES,
 * CONNECTRETRY, RECONNECTING, EXITING… plus les nôtres : PREPARATION, ERREUR, REFUSE.
 */
export interface EtatVpn {
  app: boolean;
  profil: boolean;
  etat: string;
  message: string;
  serveur: string;
}

const AUCUN: EtatVpn = { app: false, profil: false, etat: "NOPROCESS", message: "", serveur: "" };

export const vpn = memoire<EtatVpn>(bridge.vpnEtat<EtatVpn>(AUCUN));
on("vpn", (charge) => {
  try {
    vpn.set(typeof charge === "string" ? (JSON.parse(charge) as EtatVpn) : (charge as EtatVpn));
  } catch {
    /* évènement illisible : on garde l'état connu */
  }
});

export type PhaseVpn = "indisponible" | "coupe" | "connexion" | "connecte" | "erreur";

export function phase(e: EtatVpn): PhaseVpn {
  if (!e.app || !e.profil) return "indisponible";
  if (e.etat === "CONNECTED") return "connecte";
  if (e.etat === "ERREUR" || e.etat === "REFUSE" || e.etat === "AUTH_FAILED") return "erreur";
  if (e.etat === "NOPROCESS" || e.etat === "EXITING" || e.etat === "DISCONNECTED") return "coupe";
  return "connexion";
}

/** Libellé affiché dans le bandeau du lecteur. */
export function libelleVpn(e: EtatVpn): string {
  const serveur = e.serveur ? ` · ${e.serveur}` : "";
  switch (phase(e)) {
    case "indisponible":
      return !e.app ? "VPN indisponible : OpenVPN for Android n'est pas installé" : "VPN indisponible : profil Espagne absent";
    case "connecte":
      return `VPN activé · Espagne${serveur}`;
    case "connexion":
      return `Activation du VPN Espagne…${serveur}`;
    case "erreur":
      return `VPN en échec : ${e.message || e.etat}`;
    default:
      return "VPN désactivé";
  }
}

export const activerVpn = () => bridge.vpnDemarrer();
export const couperVpn = () => bridge.vpnArreter();
