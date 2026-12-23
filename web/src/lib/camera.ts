import { bridge, on } from "./bridge";
import { memoire } from "./store";

/** État de la caméra de Portal OS (voir CameraPortal.kt, qui décide de tout). */
export interface EtatCamera {
  autorisee: boolean;
  usage: "gemini" | "surveillance" | null;
  /** La première image est arrivée. */
  enDirect: boolean;
  surveillance: { activee: boolean; codeChoisi: boolean; bloquee: boolean; minutes: number; enCours: boolean };
}

export interface EtatCameraComplet extends EtatCamera {
  historique: { usage: string; qui: string; debut: number; fin: number }[];
  presence: { active: boolean; permise: boolean; dernier: number };
}

export const CAMERA_ABSENTE: EtatCamera = {
  autorisee: false,
  usage: null,
  enDirect: false,
  surveillance: { activee: false, codeChoisi: false, bloquee: false, minutes: 15, enCours: false },
};

export const camera = memoire<EtatCamera>(bridge.cameraEtat() ?? CAMERA_ABSENTE);
/** Ce que Gemini voit, en ce moment (adresse d'image), et la dernière erreur. */
export const imageCamera = memoire<string | null>(null);
export const erreurCamera = memoire<string | null>(null);

on("camera", (e) => {
  const c = e as EtatCamera;
  camera.set(c);
  if (c.usage !== "gemini") imageCamera.set(null);
});
on("camera-image", (b64) => {
  if (camera.get().usage === "gemini") imageCamera.set("data:image/jpeg;base64," + String(b64));
});
let finErreur = 0;
on("camera-erreur", (m) => {
  erreurCamera.set(String(m));
  clearTimeout(finErreur);
  finErreur = window.setTimeout(() => erreurCamera.set(null), 6000);
});

/** Allume ou coupe la vidéo de Gemini. Attend la première image, ou l'erreur. */
export function videoGemini(actif: boolean): Promise<{ ok: boolean; message?: string }> {
  if (!actif) {
    bridge.cameraGemini(false);
    return Promise.resolve({ ok: true });
  }
  if (camera.get().usage === "gemini" && camera.get().enDirect) return Promise.resolve({ ok: true });
  erreurCamera.set(null);
  return new Promise((fin) => {
    const finir = (r: { ok: boolean; message?: string }) => {
      clearTimeout(delai);
      off1();
      off2();
      fin(r);
    };
    const delai = window.setTimeout(() => finir({ ok: false, message: "La caméra ne répond pas" }), 10_000);
    const off1 = on("camera-image", () => finir({ ok: true }));
    const off2 = on("camera-erreur", (m) => finir({ ok: false, message: String(m) }));
    bridge.cameraGemini(true);
  });
}
