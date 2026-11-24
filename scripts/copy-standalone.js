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

// Limpiar DATABASE_URL de .next/standalone/.env para que no sobreescriba process.env en runtime
const standaloneEnv = path.join(root, '.next', 'standalone', '.env');
if (fs.existsSync(standaloneEnv)) {
  let envContent = fs.readFileSync(standaloneEnv, 'utf-8');
  envContent = envContent.replace(/^DATABASE_URL=.*$/gm, '# DATABASE_URL gestionado dinámicamente por Electron');
  fs.writeFileSync(standaloneEnv, envContent);
  console.log('[standalone] ✓ DATABASE_URL sanitizado en .next/standalone/.env');
}

console.log('[standalone] Preparación completada.');
