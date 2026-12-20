import type { Edition, LangueBrief } from "../lib/dailyBrief";

/**
 * Édition d'exemple, au format de l'API du Daily Brief (/api/portal/edition).
 * Elle ne s'affiche que si le site est injoignable, avec la mention « Exemple ».
 */
const jour = (() => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
})();
const genere = new Date(new Date().setHours(6, 0, 0, 0)).toISOString();

const FR: Edition = {
  date: jour,
  lang: "fr",
  langs: ["fr", "en", "es"],
  headline: "Budget 2027 : ce que change le texte voté",
  generatedAt: genere,
  morningBrief: [
    { lead: "Budget 2027 adopté.", text: "Les deux textes sont votés ; le déficit doit revenir à 5 % du PIB.", rubric: "Politique & société", storyId: "ex-fr-1" },
    { lead: "Dette record.", text: "La dette publique dépasse 119 % du PIB à la fin du trimestre.", rubric: "Économie", storyId: "ex-fr-2" },
    { lead: "IA en Europe.", text: "Bruxelles précise les obligations des grands modèles.", rubric: "Tech & IA", storyId: "ex-fr-3" },
  ],
  sections: [
    {
      key: "pol",
      title: "Politique & société",
      stories: [
        {
          id: "ex-fr-1",
          kicker: "Parlement",
          title: "Budget 2027 : ce que change le texte voté",
          summary:
            "Exemple d'article : le contenu réel arrive du site Daily Brief. Ce texte sert à régler la mise en page de lecture : taille des caractères, longueur des lignes, défilement au doigt.",
          prepa: { subject: "Éco-droit", text: "Procédure budgétaire et motion de censure : un cas concret de loi de finances." },
          sources: [{ outlet: "Exemple" }],
        },
      ],
      briefs: [{ outlet: "Exemple", title: "Une brève en attente de la vraie source" }],
    },
    {
      key: "eco",
      title: "Économie",
      stories: [
        {
          id: "ex-fr-2",
          kicker: "Finances publiques",
          title: "La dette publique atteint un nouveau record",
          summary: "Exemple d'article en attente de la vraie source.",
          stats: [
            { value: "119,6 %", label: "dette publique en part du PIB" },
            { value: "+37 Md€", label: "hausse en un trimestre" },
          ],
          quote: { text: "Une citation d'exemple, pour voir la mise en page.", speaker: "Exemple" },
        },
      ],
    },
    {
      key: "tec",
      title: "Tech & IA",
      stories: [{ id: "ex-fr-3", kicker: "Europe", title: "IA : l'Europe précise les règles des grands modèles", summary: "Exemple d'article en attente de la vraie source." }],
    },
  ],
  vocab: null,
};

const EN: Edition = {
  ...FR,
  lang: "en",
  headline: "Central banks weigh their next move",
  morningBrief: [{ lead: "Central banks.", text: "Sample brief until the real source is reachable.", storyId: "ex-en-1" }],
  sections: [
    {
      key: "eco",
      title: "Economy",
      stories: [{ id: "ex-en-1", kicker: "Markets", title: "Central banks weigh their next move", summary: "Sample article until the real source is reachable." }],
    },
  ],
};

const ES: Edition = {
  ...FR,
  lang: "es",
  headline: "México acelera la inversión solar",
  morningBrief: [{ lead: "Energía solar.", text: "Artículo de ejemplo hasta conectar la fuente real.", storyId: "ex-es-1" }],
  sections: [
    {
      key: "eco",
      title: "Economía",
      stories: [
        { id: "ex-es-1", kicker: "Energía", title: "México acelera la inversión solar", summary: "Artículo de ejemplo hasta conectar la fuente real." },
        { id: "ex-es-2", kicker: "Coyuntura", title: "La economía española crece más de lo previsto", summary: "Artículo de ejemplo hasta conectar la fuente real." },
      ],
    },
  ],
  vocab: {
    title: "Economía",
    words: [{ term: "el presupuesto", pos: "sustantivo", translation: "le budget", example: "El Gobierno presentó el presupuesto de 2027." }],
  },
};

export const EDITION_EXEMPLE: Record<LangueBrief, Edition> = { fr: FR, en: EN, es: ES };
