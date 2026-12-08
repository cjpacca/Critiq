const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const templateDbPath = path.join(root, 'prisma', 'template.db');
const schemaPath = path.join(root, 'prisma', 'schema.prisma');

console.log('[template-db] Generando base de datos plantilla 100% vacía...');

for (const ext of ['', '-journal', '-wal', '-shm']) {
  const file = `${templateDbPath}${ext}`;
  if (fs.existsSync(file)) {
    fs.unlinkSync(file);
  }
}

const prismaBin = path.join(
  root,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'prisma.cmd' : 'prisma'
);

const templateUrl = `file:${templateDbPath.replace(/\\/g, '/')}`;

execFileSync(prismaBin, ['db', 'push', '--schema', schemaPath, '--skip-generate'], {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    DATABASE_URL: templateUrl,
  },
});

if (!fs.existsSync(templateDbPath)) {
  throw new Error(`No se pudo crear ${templateDbPath}`);
}

console.log(`[template-db] ✓ Plantilla vacía lista en ${templateDbPath}`);
