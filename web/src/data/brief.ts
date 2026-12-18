/**
 * Format attendu à l'adresse du Daily Brief (Réglages → Comptes et sources).
 * Tant que la source n'est pas réglée, l'exemple ci-dessous s'affiche.
 */
export interface Article {
  titre: string;
  resume: string;
  corps?: string;
  source?: string;
  image?: string;
  /** Pour la page Español : notions à retenir */
  notions?: string[];
}

export interface Brief {
  /** ISO, heure de l'édition */
  edition: string;
  fr: Article[];
  en: Article[];
  es: Article[];
}

export const BRIEF_EXEMPLE: Brief = {
  edition: new Date(new Date().setHours(6, 0, 0, 0)).toISOString(),
  fr: [
    {
      titre: "Budget 2027 : ce que change le texte voté au Sénat",
      resume: "Les points utiles pour ta copie d'éco, en quatre minutes, puis trois notions à retenir.",
      corps:
        "Exemple d'article : le contenu réel arrivera de ta source Daily Brief. Ce texte sert à régler la mise en page de lecture : taille des caractères, longueur des lignes, défilement au doigt.",
      notions: ["Déficit public", "Loi de finances", "Navette parlementaire"],
    },
    { titre: "IA : l'Europe précise les règles des grands modèles", resume: "Exemple d'article en attente de la vraie source." },
    { titre: "Banques centrales : la prudence avant tout", resume: "Exemple d'article en attente de la vraie source." },
  ],
  en: [{ titre: "Central banks weigh their next move", resume: "Sample article until the real source is connected." }],
  es: [
    { titre: "México acelera la inversión solar", resume: "Artículo de ejemplo hasta conectar la fuente real." },
    { titre: "La economía española crece más de lo previsto", resume: "Artículo de ejemplo hasta conectar la fuente real." },
  ],
};
