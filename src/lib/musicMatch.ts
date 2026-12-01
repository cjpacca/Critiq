/**
 * Normaliza texto musical (título o artista) para empatar canciones/álbumes
 * entre distintos proveedores (Deezer, iTunes, etc.) sin falsos negativos ni duplicados.
 */
export function normalizeMusicText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    // Remover anotaciones comunes entre paréntesis o corchetes: (feat. ...), (Remastered), [Official...]
    .replace(/\s*[\(\[].*?(feat\.?|ft\.?|remaster|version|edit|radio|explicit|clean|deluxe|bonus|live|from\s).*?[\)\]]/gi, "")
    .replace(/\b(feat\.?|ft\.?)\s+.+$/i, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function primaryArtistKey(artist: string | null | undefined): string {
  if (!artist) return "";
  // Tomar el artista principal antes de &, ,, feat, x
  const first = artist.split(/\s*(?:,|&|\/|\bfeat\.?\b|\bft\.?\b|\band\b|\by\b)\s*/i)[0] || artist;
  return normalizeMusicText(first);
}

export function buildMusicMatchKey(title: string | null | undefined, artist: string | null | undefined): string {
  const normTitle = normalizeMusicText(title);
  const normArtist = primaryArtistKey(artist);
  if (!normTitle) return "";
  return `${normTitle}::${normArtist}`;
}
