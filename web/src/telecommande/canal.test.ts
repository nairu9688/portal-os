// @ts-nocheck : ce test compare avec la cryptographie de Node, dont les types ne sont pas chargés dans le projet web.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Canal, depuisB64, lireCle, versB64 } from "./canal";

const cle = new Uint8Array(randomBytes(32));
const texte = (s: string) => new TextEncoder().encode(s);
const lire = (o: Uint8Array | null) => o && new TextDecoder().decode(o);

describe("canal chiffré", () => {
  it("aller-retour, dans le bon sens et la bonne connexion seulement", () => {
    const m = new Canal(cle, "defi").chiffrer("ordre", texte("ouvrir"));
    expect(lire(new Canal(cle, "defi").dechiffrer("ordre", m))).toBe("ouvrir");
    expect(new Canal(cle, "autre").dechiffrer("ordre", m)).toBeNull();
    expect(new Canal(cle, "defi").dechiffrer("reponse", m)).toBeNull();
    expect(new Canal(new Uint8Array(32), "defi").dechiffrer("ordre", m)).toBeNull();
  });
  it("refuse un message rejoué ou modifié", () => {
    const a = new Canal(cle, "d");
    const b = new Canal(cle, "d");
    const [m1, m2] = [a.chiffrer("ordre", texte("1")), a.chiffrer("ordre", texte("2"))];
    expect(lire(b.dechiffrer("ordre", m1))).toBe("1");
    expect(b.dechiffrer("ordre", m1)).toBeNull();
    const faux = m2.slice();
    faux[20] ^= 1;
    expect(b.dechiffrer("ordre", faux)).toBeNull();
    expect(lire(b.dechiffrer("ordre", m2))).toBe("2");
  });
  it("est de l'AES-256-GCM standard, comme sur Android", () => {
    const nonce = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", cle, nonce).setAAD(Buffer.from("portal-camera-v1|image|d"));
    const clair = Buffer.concat([Buffer.from([0, 0, 0, 0, 0, 0, 0, 7]), Buffer.from("jpeg")]);
    const m = Buffer.concat([nonce, c.update(clair), c.final(), c.getAuthTag()]);
    expect(lire(new Canal(cle, "d").dechiffrer("image", new Uint8Array(m)))).toBe("jpeg");
    const o = new Canal(cle, "d").chiffrer("ordre", texte("vie"));
    const d = createDecipheriv("aes-256-gcm", cle, o.subarray(0, 12)).setAAD(Buffer.from("portal-camera-v1|ordre|d"));
    d.setAuthTag(o.subarray(o.length - 16));
    expect(Buffer.concat([d.update(o.subarray(12, o.length - 16)), d.final()]).subarray(8).toString()).toBe("vie");
  });
  it("lit la clé du QR code", () => {
    expect(lireCle(Buffer.from(cle).toString("base64url"))).toEqual(cle);
    expect(lireCle("trop-court")).toBeNull();
    expect(depuisB64(versB64(cle))).toEqual(cle);
  });
});
