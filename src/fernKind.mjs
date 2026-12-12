/** Fern and lycophyte recognition. Same orders, clades, and families as ingest `constants.is_fern`. */

export const FERN_ORDERS = new Set([
  'Equisetales', 'Psilotales', 'Ophioglossales', 'Marattiales', 'Osmundales',
  'Hymenophyllales', 'Gleicheniales', 'Schizaeales', 'Salviniales',
  'Cyatheales', 'Polypodiales',
  'Lycopodiales', 'Selaginellales', 'Isoetales',
]);

export const FERN_CLADES = new Set([
  'Polypodiophyta', 'Polypodiopsida',
  'Lycopodiophyta', 'Lycopodiopsida',
]);

export const FERN_FAMILIES = new Set([
  'Equisetaceae', 'Psilotaceae', 'Ophioglossaceae', 'Marattiaceae', 'Osmundaceae',
  'Hymenophyllaceae', 'Gleicheniaceae', 'Dipteridaceae', 'Matoniaceae',
  'Schizaeaceae', 'Anemiaceae', 'Lygodiaceae', 'Marsileaceae', 'Salviniaceae',
  'Azollaceae', 'Thyrsopteridaceae', 'Loxsomataceae', 'Culcitaceae',
  'Plagiogyriaceae', 'Cibotiaceae', 'Metaxyaceae', 'Dicksoniaceae', 'Cyatheaceae',
  'Saccolomataceae', 'Cystodiaceae', 'Lonchitidaceae', 'Lindsaeaceae', 'Pteridaceae',
  'Dennstaedtiaceae', 'Cystopteridaceae', 'Rhachidosoraceae', 'Diplaziopsidaceae',
  'Desmophlebiaceae', 'Hemidictyaceae', 'Aspleniaceae', 'Thelypteridaceae',
  'Woodsiaceae', 'Onocleaceae', 'Blechnaceae', 'Athyriaceae', 'Didymochlaenaceae',
  'Hypodematiaceae', 'Dryopteridaceae', 'Nephrolepidaceae', 'Lomariopsidaceae',
  'Tectariaceae', 'Oleandraceae', 'Davalliaceae', 'Polypodiaceae',
  'Lycopodiaceae', 'Huperziaceae', 'Selaginellaceae', 'Isoetaceae',
]);

/** True when a stored APG path names a fern or lycophyte order, clade, or family. */
export function isFernApg(apg) {
  if (!apg || typeof apg !== 'object') return false;
  return Object.values(apg).some((value) =>
    FERN_ORDERS.has(value) || FERN_CLADES.has(value) || FERN_FAMILIES.has(value)
  );
}
