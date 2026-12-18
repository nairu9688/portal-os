import verre from "../../../design/wallpapers/verre-graphite.jpg";
import aube from "../../../design/wallpapers/aube-lac.jpg";
import type { Reglages } from "../lib/etat";
import type { Theme } from "../lib/types";

export function fondPour(fond: Reglages["fond"], theme: Theme): string {
  if (fond === "verre-graphite") return verre;
  if (fond === "aube-lac") return aube;
  return theme === "aube" ? aube : verre;
}

export function Fond({ fond, theme }: { fond: Reglages["fond"]; theme: Theme }) {
  return <div className="absolute inset-0 bg-cover bg-center transition-[background-image] duration-500" style={{ backgroundImage: `url(${fondPour(fond, theme)})` }} />;
}
