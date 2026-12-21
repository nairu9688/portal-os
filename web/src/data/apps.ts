import type { AppInfo } from "../lib/bridge";

/** App connue : plusieurs paquets possibles, plus un motif sur le nom affiché. */
export interface AppConnue {
  id: string;
  nom: string;
  paquets: string[];
  motif: RegExp;
  /** Adresse de secours si l'app n'est pas installée. */
  url?: string;
  couleur: string;
  texte?: string;
}

export const WATCH: AppConnue[] = [
  { id: "netflix", nom: "Netflix", paquets: ["com.netflix.mediaclient", "com.netflix.ninja"], motif: /^netflix$/i, url: "https://www.netflix.com", couleur: "#B20710" },
  { id: "youtube", nom: "YouTube", paquets: ["com.google.android.youtube", "com.google.android.youtube.tv", "app.revanced.android.youtube", "org.smarttube.stable", "org.smarttube.beta", "com.teamsmart.videomanager.tv", "org.schabi.newpipe"], motif: /youtube|newpipe|smarttube/i, url: "https://m.youtube.com", couleur: "#E62117" },
  { id: "appletv", nom: "Apple TV", paquets: ["com.apple.atve.androidtv.appletv", "com.apple.atve.amazon.appletv", "com.apple.atve.sony.appletv"], motif: /apple ?tv/i, url: "https://tv.apple.com", couleur: "#1C1C1E" },
  { id: "rtve", nom: "RTVE", paquets: ["rtve.tablet.android", "com.rtve.rtveplay", "es.rtve.rtveplay", "com.rtve.mastrtve"], motif: /rtve/i, url: "https://www.rtve.es/play/", couleur: "#E8541A" },
  { id: "freetv", nom: "Free TV", paquets: ["net.oqee.androidmobile"], motif: /oqee|free ?tv/i, url: "https://oqee.tv", couleur: "#CD1E25" },
  { id: "tiktok", nom: "TikTok", paquets: ["com.zhiliaoapp.musically", "com.ss.android.ugc.trill"], motif: /tiktok/i, url: "https://www.tiktok.com", couleur: "#000000" },
  { id: "podcasts", nom: "Podcasts", paquets: ["com.alireza.podcasts", "com.apple.android.podcasts"], motif: /podcast/i, url: "https://podcasts.apple.com", couleur: "#8E3BD9" },
  { id: "arte", nom: "Arte", paquets: ["tv.arte.plus7"], motif: /^arte/i, url: "https://www.arte.tv/fr/", couleur: "#F45E2B" },
  { id: "france24", nom: "France 24", paquets: ["com.france24.androidapp", "com.fmm.f24"], motif: /france ?24/i, url: "https://www.france24.com/fr/direct", couleur: "#1A3F8F" },
];

export const APPLE_MUSIC: AppConnue = {
  id: "applemusic",
  nom: "Apple Music",
  paquets: ["com.apple.android.music"],
  motif: /apple music/i,
  couleur: "#FA2D48",
};

export const AIRPLAY: AppConnue = {
  id: "airplay",
  nom: "AirPlay",
  paquets: ["io.github.jqssun.airplay"],
  motif: /airplay/i,
  couleur: "#3478F6",
};

export const ANKIDROID: AppConnue = {
  id: "anki",
  nom: "AnkiDroid",
  paquets: ["com.ichi2.anki"],
  motif: /anki/i,
  couleur: "#5B4FC9",
};

/** Trouve le paquet installé correspondant à une app connue. */
export function resoudre(app: AppConnue, installees: AppInfo[]): string | null {
  const set = new Set(installees.map((a) => a.package));
  const p = app.paquets.find((x) => set.has(x));
  if (p) return p;
  return installees.find((a) => app.motif.test(a.label))?.package ?? null;
}
