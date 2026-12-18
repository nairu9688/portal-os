/** Mot du jour de la page Español : un mot par jour, dans l'ordre. */
export interface Palabra {
  mot: string;
  sens: string;
  exemple: string;
}

export const PALABRAS: Palabra[] = [
  { mot: "madrugar", sens: "se lever tôt", exemple: "Mañana tengo que madrugar para el examen." },
  { mot: "aprovechar", sens: "profiter de, tirer parti de", exemple: "Hay que aprovechar el fin de semana para repasar." },
  { mot: "el paro", sens: "le chômage", exemple: "El paro bajó un punto este trimestre." },
  { mot: "la huelga", sens: "la grève", exemple: "Los sindicatos convocan una huelga general." },
  { mot: "el presupuesto", sens: "le budget", exemple: "El Gobierno presentó el presupuesto de 2027." },
  { mot: "la vivienda", sens: "le logement", exemple: "El precio de la vivienda sigue subiendo." },
  { mot: "el crecimiento", sens: "la croissance", exemple: "El crecimiento económico supera las previsiones." },
  { mot: "la empresa", sens: "l'entreprise", exemple: "La empresa abrirá una nueva fábrica en Valencia." },
  { mot: "el sueldo", sens: "le salaire", exemple: "Subir el sueldo mínimo divide a los economistas." },
  { mot: "la deuda", sens: "la dette", exemple: "La deuda pública alcanza el 105 % del PIB." },
  { mot: "el impuesto", sens: "l'impôt", exemple: "El nuevo impuesto afecta a las grandes fortunas." },
  { mot: "la subida", sens: "la hausse", exemple: "La subida de los tipos de interés frena el consumo." },
  { mot: "la bajada", sens: "la baisse", exemple: "Se espera una bajada de la inflación." },
  { mot: "el desafío", sens: "le défi", exemple: "La transición energética es un gran desafío." },
  { mot: "lograr", sens: "réussir à, obtenir", exemple: "Lograron un acuerdo tras diez horas de negociación." },
  { mot: "el acuerdo", sens: "l'accord", exemple: "Firmaron un acuerdo comercial con Mercosur." },
  { mot: "la encuesta", sens: "le sondage", exemple: "Según la última encuesta, el partido pierde apoyo." },
  { mot: "las elecciones", sens: "les élections", exemple: "Las elecciones se celebrarán en primavera." },
  { mot: "el ayuntamiento", sens: "la mairie", exemple: "El ayuntamiento de Madrid amplía el carril bici." },
  { mot: "la sequía", sens: "la sécheresse", exemple: "La sequía obliga a restringir el riego." },
  { mot: "el incendio", sens: "l'incendie", exemple: "Un incendio forestal arrasa mil hectáreas." },
  { mot: "el comercio", sens: "le commerce", exemple: "El comercio exterior marca un récord." },
  { mot: "el sindicato", sens: "le syndicat", exemple: "El sindicato rechaza la reforma laboral." },
  { mot: "la jubilación", sens: "la retraite", exemple: "La edad de jubilación se retrasa a 67 años." },
  { mot: "el alquiler", sens: "le loyer, la location", exemple: "El alquiler se lleva la mitad del sueldo." },
  { mot: "la beca", sens: "la bourse d'études", exemple: "Pidió una beca Erasmus para Sevilla." },
  { mot: "el reto", sens: "le défi", exemple: "Aprobar el concurso es mi mayor reto." },
  { mot: "a pesar de", sens: "malgré", exemple: "A pesar de la crisis, el turismo resiste." },
  { mot: "sin embargo", sens: "cependant", exemple: "Sin embargo, los datos invitan a la prudencia." },
  { mot: "por lo tanto", sens: "par conséquent", exemple: "Por lo tanto, la medida no es suficiente." },
  { mot: "en cambio", sens: "en revanche", exemple: "En cambio, el sector industrial retrocede." },
  { mot: "cabe destacar", sens: "il convient de souligner", exemple: "Cabe destacar el papel de las pymes." },
  { mot: "la pyme", sens: "la PME", exemple: "Las pymes generan el 65 % del empleo." },
  { mot: "el emprendedor", sens: "l'entrepreneur", exemple: "Cada vez más jóvenes se hacen emprendedores." },
  { mot: "la brecha", sens: "l'écart, la fracture", exemple: "La brecha salarial entre hombres y mujeres persiste." },
  { mot: "el despido", sens: "le licenciement", exemple: "La empresa anunció trescientos despidos." },
  { mot: "la plantilla", sens: "l'effectif (d'une entreprise)", exemple: "La plantilla creció un 10 % en un año." },
  { mot: "el ahorro", sens: "l'épargne", exemple: "El ahorro de los hogares alcanza máximos." },
  { mot: "la factura", sens: "la facture", exemple: "La factura de la luz baja en diciembre." },
  { mot: "el portavoz", sens: "le porte-parole", exemple: "El portavoz del Gobierno respondió a la prensa." },
];

export function palabraDelDia(d = new Date()): Palabra {
  const jour = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  return PALABRAS[jour % PALABRAS.length];
}
