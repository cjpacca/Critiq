"use server";

import { prisma } from "@/lib/prisma";

export async function searchBooks(query: string) {
  if (!query) return [];
  
  try {
    const res = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=12`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to search Books");
    const data = await res.json();
    
    if (!data.docs) return [];

    return data.docs.map((item: any) => ({
      id: item.key.replace('/works/', ''),
      title: item.title,
      author: item.author_name?.[0] || "Desconocido",
      poster: item.cover_i ? `https://covers.openlibrary.org/b/id/${item.cover_i}-L.jpg` : null,
      year: item.first_publish_year ? item.first_publish_year.toString() : "Unknown",
    }));
  } catch (e: any) {
    console.error("Books search error:", e);
    throw new Error(e.message || "Error al buscar libros");
  }
}

export async function getBookDetails(id: string) {
  if (id.startsWith("manual_")) {
    const local = await prisma.book.findUnique({ where: { externalId: id } });
    if (local) {
      let parsed: any = {};
      try { parsed = local.raw_metadata ? JSON.parse(local.raw_metadata) : {}; } catch {}
      return {
        id: local.externalId,
        title: local.title,
        author: local.author,
        description: parsed.description || "",
        posterUrl: local.posterUrl || "",
        raw_metadata: local.raw_metadata,
      };
    }
  }
  try {
    const res = await fetch(`https://openlibrary.org/works/${id}.json`, {
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) throw new Error("Failed to fetch Book details");
    const data = await res.json();
    
    let author = "Autor desconocido";
    if (data.authors && data.authors.length > 0) {
      try {
        const authorRes = await fetch(`https://openlibrary.org${data.authors[0].author.key}.json`, {
          signal: AbortSignal.timeout(5000)
        });
        if (authorRes.ok) {
          const authorData = await authorRes.json();
          author = authorData.name;
        }
      } catch (e) {
        console.error("No se pudo obtener el autor", e);
      }
    }

    let description = "";
    if (data.description) {
      description = typeof data.description === 'string' ? data.description : data.description.value || "";
    }

    return {
      id,
      title: data.title,
      author,
      description,
      posterUrl: data.covers && data.covers.length > 0 ? `https://covers.openlibrary.org/b/id/${data.covers[0]}-L.jpg` : "",
      raw_metadata: data ? JSON.stringify(data) : null
    };
  } catch (e: any) {
    console.error("Book details error:", e);
    throw new Error(e.message || "Error al obtener detalles del libro");
  }
}
