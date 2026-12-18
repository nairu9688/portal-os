export interface LigneParoles {
  tempsMs: number;
  texte: string;
}

/** Lit des paroles au format LRC (« [01:23.45] texte »). Ignore les balises d'en-tête. */
export function lireLrc(lrc: string): LigneParoles[] {
  const lignes: LigneParoles[] = [];
  const re = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
  for (const brut of lrc.split(/\r?\n/)) {
    const temps: number[] = [];
    let m: RegExpExecArray | null;
    let fin = 0;
    re.lastIndex = 0;
    while ((m = re.exec(brut))) {
      const frac = m[3] ? Number(m[3].padEnd(3, "0").slice(0, 3)) : 0;
      temps.push(Number(m[1]) * 60000 + Number(m[2]) * 1000 + frac);
      fin = re.lastIndex;
    }
    if (!temps.length) continue;
    const texte = brut.slice(fin).trim();
    for (const t of temps) lignes.push({ tempsMs: t, texte });
  }
  return lignes.sort((a, b) => a.tempsMs - b.tempsMs);
}

/** Index de la ligne en cours (–1 avant la première). `decalageMs` > 0 avance les paroles. */
export function ligneCourante(lignes: LigneParoles[], positionMs: number, decalageMs = 0): number {
  const t = positionMs + decalageMs;
  let bas = 0;
  let haut = lignes.length - 1;
  let res = -1;
  while (bas <= haut) {
    const mil = (bas + haut) >> 1;
    if (lignes[mil].tempsMs <= t) {
      res = mil;
      bas = mil + 1;
    } else haut = mil - 1;
  }
  return res;
}
