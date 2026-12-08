const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const srcStatic = path.join(root, '.next', 'static');
const destStatic = path.join(root, '.next', 'standalone', '.next', 'static');
const srcPublic = path.join(root, 'public');
const destPublic = path.join(root, '.next', 'standalone', 'public');

console.log('[standalone] Copiando assets estáticos a .next/standalone...');

if (fs.existsSync(srcStatic)) {
  fs.mkdirSync(destStatic, { recursive: true });
  fs.cpSync(srcStatic, destStatic, { recursive: true });
  console.log('[standalone] ✓ .next/static copiado exitosamente');
}

if (fs.existsSync(srcPublic)) {
  fs.mkdirSync(destPublic, { recursive: true });
  fs.cpSync(srcPublic, destPublic, { recursive: true });
  console.log('[standalone] ✓ public copiado exitosamente');
}

// Sanitizar .next/standalone/.env:
// - Nunca empaquetar DATABASE_URL (Electron lo inyecta dinámicamente en userData)
// - Eliminar cualquier secreto/variable obsoleta (Spotify, NextAuth, etc.)
// - Conservar únicamente TMDB_API_KEY si está configurada
const standaloneEnv = path.join(root, '.next', 'standalone', '.env');
if (fs.existsSync(standaloneEnv)) {
  const raw = fs.readFileSync(standaloneEnv, 'utf-8');
  const tmdbMatch = raw.match(/^TMDB_API_KEY=(.+)$/m);
  const sanitizedLines = [
    '# Archivo .env sanitizado para el paquete de escritorio Critiq',
    '# DATABASE_URL es gestionado dinámicamente por Electron en la carpeta de usuario.',
  ];
  if (tmdbMatch && tmdbMatch[1] && !tmdbMatch[1].includes('tu_api_key')) {
    sanitizedLines.push(`TMDB_API_KEY=${tmdbMatch[1].trim()}`);
  }
  fs.writeFileSync(standaloneEnv, sanitizedLines.join('\n') + '\n');
  console.log('[standalone] ✓ .next/standalone/.env sanitizado (solo TMDB_API_KEY conservada)');
}

console.log('[standalone] Preparación completada.');
