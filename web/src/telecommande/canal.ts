import { gcm } from "@noble/ciphers/aes.js";

/**
 * Canal chiffré de la caméra (pendant de Surveillance.Canal, côté Portal) : AES-256-GCM, avec un défi propre à la
 * connexion et un numéro croissant. La page est servie en http : crypto.subtle n'y existe pas, d'où cette bibliothèque.
 * Format : nonce (12 octets), puis chiffré et étiquette. Le contenu clair commence par le numéro, sur 8 octets.
 */
export class Canal {
  private envoye = 0;
  private recu = 0;
  constructor(
    private cle: Uint8Array,
    readonly defi: string,
  ) {}

  private aad(sens: string) {
    return new TextEncoder().encode(`portal-camera-v1|${sens}|${this.defi}`);
  }

  chiffrer(sens: string, contenu: Uint8Array): Uint8Array {
    const nonce = crypto.getRandomValues(new Uint8Array(12));
    const clair = new Uint8Array(8 + contenu.length);
    const n = ++this.envoye;
    const vue = new DataView(clair.buffer);
    vue.setUint32(0, Math.floor(n / 2 ** 32));
    vue.setUint32(4, n >>> 0);
    clair.set(contenu, 8);
    const chiffre = gcm(this.cle, nonce, this.aad(sens)).encrypt(clair);
    const tout = new Uint8Array(12 + chiffre.length);
    tout.set(nonce);
    tout.set(chiffre, 12);
    return tout;
  }

  /** Contenu clair ; null si le message est faux, abîmé, ou plus ancien qu'un message déjà reçu. */
  dechiffrer(sens: string, o: Uint8Array): Uint8Array | null {
    try {
      const clair = gcm(this.cle, o.subarray(0, 12), this.aad(sens)).decrypt(o.subarray(12));
      const vue = new DataView(clair.buffer, clair.byteOffset, clair.byteLength);
      const n = vue.getUint32(0) * 2 ** 32 + vue.getUint32(4);
      if (n <= this.recu) return null;
      this.recu = n;
      return clair.subarray(8);
    } catch {
      return null;
    }
  }
}

export const versB64 = (o: Uint8Array) => btoa(String.fromCharCode(...o));
export const depuisB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Clé du QR code : 32 octets en base64 (43 caractères), ou null. */
export function lireCle(s: string | null): Uint8Array | null {
  if (!s || !/^[A-Za-z0-9_-]{43}$/.test(s)) return null;
  const o = depuisB64(s);
  return o.length === 32 ? o : null;
}
