import { prisma } from "@/lib/prisma";
import { TopsClient } from "./TopsClient";

export const revalidate = 0;

export default async function TopsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
    // En Next.js 15+ searchParams es una promesa.
    const { tab } = await searchParams;

    const [movies, series, games, books, tracks, albums] = await Promise.all([
        prisma.movieRating.findMany({ orderBy: { totalScore: 'desc' }, include: { movie: true } }),
        prisma.seriesRating.findMany({ orderBy: { totalScore: 'desc' }, include: { series: true } }),
        prisma.gameRating.findMany({ orderBy: { totalScore: 'desc' }, include: { game: true } }),
        prisma.bookRating.findMany({ orderBy: { totalScore: 'desc' }, include: { book: true } }),
        prisma.musicRating.findMany({ where: { music: { type: 'track' } }, orderBy: { totalScore: 'desc' }, include: { music: true } }),
        prisma.musicRating.findMany({ where: { music: { type: 'album' } }, orderBy: { totalScore: 'desc' }, include: { music: true } }),
    ]);

    return (
      <div className="animate-in fade-in duration-700 max-w-6xl mx-auto mt-4">
        <TopsClient 
            initialTab={tab || 'movies'} 
            movies={movies} 
            series={series} 
            games={games} 
            books={books} 
            music={tracks} 
            albums={albums}
        />
      </div>
    );
}
