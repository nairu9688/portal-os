import { reglages } from "./etat";
import { useRessource } from "./ressource";

export interface Meteo {
  temperature: number;
  code: number;
  max: number;
  min: number;
  pluie: number;
  /** Conditions actuelles détaillées (écran de veille). */
  ressenti: number;
  humidite: number;
  vent: number;
  jours: { date: string; code: number; max: number; min: number }[];
  heures: { heure: number; temperature: number; code: number }[];
  /** Lever et coucher du soleil aujourd'hui. */
  lever?: string;
  coucher?: string;
}

/** Codes météo WMO utilisés par Open-Meteo → libellé français. */
export function libelleMeteo(code: number): string {
  if (code === 0) return "Ciel clair";
  if (code === 1) return "Plutôt clair";
  if (code === 2) return "Éclaircies";
  if (code === 3) return "Couvert";
  if (code === 45 || code === 48) return "Brouillard";
  if (code >= 51 && code <= 57) return "Bruine";
  if (code >= 61 && code <= 67) return "Pluie";
  if (code >= 71 && code <= 77) return "Neige";
  if (code >= 80 && code <= 82) return "Averses";
  if (code >= 85 && code <= 86) return "Averses de neige";
  if (code >= 95) return "Orage";
  return "Variable";
}

export type FamilleMeteo = "soleil" | "nuages" | "eclaircies" | "pluie" | "neige" | "orage" | "brouillard";

export function familleMeteo(code: number): FamilleMeteo {
  if (code === 0 || code === 1) return "soleil";
  if (code === 2) return "eclaircies";
  if (code === 3) return "nuages";
  if (code === 45 || code === 48) return "brouillard";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "neige";
  if (code >= 95) return "orage";
  return "pluie";
}

export async function chargerMeteo(lat: number, lon: number): Promise<Meteo> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    "&current=temperature_2m,weather_code,apparent_temperature,relative_humidity_2m,wind_speed_10m" +
    "&hourly=temperature_2m,weather_code&forecast_hours=12" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset" +
    "&timezone=Europe%2FParis&forecast_days=5";
  const r = await fetch(url);
  if (!r.ok) throw new Error("Météo indisponible");
  const j = await r.json();
  return {
    temperature: Math.round(j.current.temperature_2m),
    code: j.current.weather_code,
    max: Math.round(j.daily.temperature_2m_max[0]),
    min: Math.round(j.daily.temperature_2m_min[0]),
    lever: j.daily.sunrise?.[0],
    coucher: j.daily.sunset?.[0],
    pluie: j.daily.precipitation_probability_max?.[0] ?? 0,
    ressenti: Math.round(j.current.apparent_temperature ?? j.current.temperature_2m),
    humidite: Math.round(j.current.relative_humidity_2m ?? 0),
    vent: Math.round(j.current.wind_speed_10m ?? 0),
    jours: j.daily.time.map((date: string, i: number) => ({
      date,
      code: j.daily.weather_code[i],
      max: Math.round(j.daily.temperature_2m_max[i]),
      min: Math.round(j.daily.temperature_2m_min[i]),
    })),
    heures: j.hourly.time.map((t: string, i: number) => ({
      heure: new Date(t).getHours(),
      temperature: Math.round(j.hourly.temperature_2m[i]),
      code: j.hourly.weather_code[i],
    })),
  };
}

export function useMeteo() {
  const { ville } = reglages.use();
  return useRessource(`meteo:${ville.lat},${ville.lon}`, () => chargerMeteo(ville.lat, ville.lon), 20 * 60000);
}
