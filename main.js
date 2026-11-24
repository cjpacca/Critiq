const { app, BrowserWindow, dialog } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');
const waitOn = require('wait-on');

let mainWindow;
let nextProcess;
let appUrl = 'http://127.0.0.1:3000';

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    const logFile = path.join(app.getPath('userData'), 'critiq.log');
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    fs.appendFileSync(logFile, line + '\n');
  } catch {
    // Si no se puede escribir el log, queda en consola.
  }
}

function getAvailablePort(preferredPort = 3000) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => {
      const altServer = net.createServer();
      altServer.listen(0, '127.0.0.1', () => {
        const port = altServer.address().port;
        altServer.close(() => resolve(port));
      });
    });
    server.once('listening', () => {
      server.close(() => resolve(preferredPort));
    });
    server.listen(preferredPort, '127.0.0.1');
  });
}

function ensureDatabase() {
  const userData = app.getPath('userData');
  const userDbPath = path.join(userData, 'critiq.db');
  fs.mkdirSync(userData, { recursive: true });

  if (!fs.existsSync(userDbPath)) {
    log(`Inicializando base de datos en: ${userDbPath}`);
    const candidateTemplates = [
      path.join(process.resourcesPath || '', 'template.db'),
      path.join(process.resourcesPath || '', 'prisma', 'critiq.db'),
      path.join(__dirname, 'prisma', 'critiq.db'),
    ];

    let copied = false;
    for (const cand of candidateTemplates) {
      if (fs.existsSync(cand)) {
        try {
          fs.copyFileSync(cand, userDbPath);
          log(`Base de datos inicializada desde: ${cand}`);
          copied = true;
          break;
        } catch (e) {
          log(`No se pudo copiar desde ${cand}: ${e.message}`);
        }
      }
    }

    if (!copied) {
      log('No se encontró plantilla de base de datos. Se creará automáticamente al guardar.');
    }
  } else {
    log(`Base de datos existente encontrada en: ${userDbPath}`);
  }

  return userDbPath;
}

function stopNext() {
  if (!nextProcess) return;
  log('Deteniendo servidor...');
  if (/^win/.test(process.platform)) {
    spawn('taskkill', ['/pid', String(nextProcess.pid), '/f', '/t']);
  } else {
    try {
      if (nextProcess.pid) {
        process.kill(-nextProcess.pid, 'SIGINT');
      }
    } catch {
      try {
        nextProcess.kill('SIGINT');
      } catch {}
    }
  }
  nextProcess = null;
}

async function startServer() {
  const isProd = app.isPackaged;
  const preferredPort = isProd ? 34567 : 3000;
  const port = await getAvailablePort(preferredPort);
  appUrl = `http://127.0.0.1:${port}`;

  if (isProd) {
    const dbPath = ensureDatabase();
    log(`Iniciando servidor de producción en ${appUrl}...`);

    const serverCandidates = [
      path.join(app.getAppPath(), '.next', 'standalone', 'server.js'),
      path.join(__dirname, '.next', 'standalone', 'server.js'),
    ];

    const serverPath = serverCandidates.find((p) => fs.existsSync(p));
    if (!serverPath) {
      throw new Error(`No se encontró server.js en ninguna ruta: ${serverCandidates.join(', ')}`);
    }

    const env = {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      NODE_ENV: 'production',
      DATABASE_URL: `file:${dbPath}`,
    };

    nextProcess = spawn(process.execPath, [serverPath], {
      cwd: path.dirname(serverPath),
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    nextProcess.stdout.on('data', (data) => log(`[server] ${data.toString().trimEnd()}`));
    nextProcess.stderr.on('data', (data) => log(`[server:err] ${data.toString().trimEnd()}`));
    nextProcess.on('exit', (code, signal) => {
      log(`El servidor terminó (code=${code}, signal=${signal}).`);
      nextProcess = null;
    });
  } else {
    log(`Iniciando servidor de desarrollo en ${appUrl}...`);
    const npmCommand = /^win/.test(process.platform) ? 'npm.cmd' : 'npm';
    const env = {
      ...process.env,
      PORT: String(port),
    };

    nextProcess = spawn(npmCommand, ['run', 'dev'], {
      cwd: __dirname,
      shell: true,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: !/^win/.test(process.platform),
    });

    nextProcess.stdout.on('data', (data) => log(`[next] ${data.toString().trimEnd()}`));
    nextProcess.stderr.on('data', (data) => log(`[next:err] ${data.toString().trimEnd()}`));
    nextProcess.on('exit', (code, signal) => {
      log(`El servidor Next.js terminó (code=${code}, signal=${signal}).`);
      nextProcess = null;
    });
  }

  return appUrl;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    autoHideMenuBar: true,
    title: 'Critiq',
    backgroundColor: '#000000',
    icon: path.join(__dirname, 'public', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow.loadURL(appUrl);
}

async function bootstrap() {
  app.name = 'Critiq';

  try {
    const url = await startServer();
    log(`Esperando a que el servidor responda en ${url}...`);
    await waitOn({ resources: [url], timeout: 45000, window: 500 });
    log('Servidor listo, abriendo ventana.');
    await createWindow();
  } catch (error) {
    const logFile = path.join(app.getPath('userData'), 'critiq.log');
    const message = [
      'No se pudo iniciar el servidor de Critiq.',
      '',
      `Detalle: ${error.message}`,
      '',
      `Revisa el log para más información: ${logFile}`,
    ].join('\n');

    log(`Fallo al arrancar: ${error.message}`);
    dialog.showErrorBox('Critiq no pudo iniciar', message);
    stopNext();
    app.quit();
  }
}

app.on('ready', bootstrap);

app.on('window-all-closed', () => {
  stopNext();
  app.quit();
});

app.on('will-quit', stopNext);
