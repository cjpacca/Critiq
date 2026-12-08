export interface CuratorialWorkDTO {
  uid: string; // `${mediaType}::${externalId}`
  mediaType: string; // "movie" | "tv" | "game" | "track" | "book" | "custom:<slug>"
  externalId: string;
  title: string;
  subtitle?: string | null;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  score: number | null;
  maxScore: number;
  /** Puntaje normalizado en escala 0-1000 para comparar cross-media (ej. Juegos /1500 vs Películas /1000) */
  normalizedScore: number | null;
  releaseYear: number | null;
  ratedAt?: string | null;
  sourceKind: "rated" | "watchlist" | "active";
}

export interface CollectionItemDTO {
  id: string;
  collectionId: string;
  mediaType: string;
  externalId: string;
  title: string;
  subtitle: string | null;
  posterUrl: string | null;
  mediaLabel: string;
  colorHex: string;
  rateUrl: string;
  releaseYear: number | null;
  sortOrder: number;
  note: string | null;
  addedAt: string;
  // Hidratado en vivo desde la BD de valoraciones:
  score: number | null;
  maxScore: number;
  normalizedScore: number | null;
  isRated: boolean;
}

export interface CollectionDTO {
  id: string;
  name: string;
  description: string | null;
  icon: string;
  colorHex: string;
  sortMode: "manual" | "chronological" | "score";
  createdAt: string;
  items: CollectionItemDTO[];
  ratedCount: number;
  totalCount: number;
  avgNormalizedScore: number | null;
}

/**
 * Carga una imagen de forma segura para Canvas 2D (evitando Tainted Canvas CORS)
 * enrutando URLs remotas por /api/image-proxy.
 */
export function loadSafeCanvasImage(url: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const resolvedSrc =
      url.startsWith("data:") || url.startsWith("/")
        ? url
        : `/api/image-proxy?url=${encodeURIComponent(url)}`;

    const timer = setTimeout(() => resolve(null), 9000);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = resolvedSrc;
  });
}

export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 8
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgRatio > boxRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = y - (drawH - h) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

export function triggerPngDownload(canvas: HTMLCanvasElement, filename: string) {
  const dataUrl = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
