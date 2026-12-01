const { app, BrowserWindow, dialog } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const net = require('net');
const http = require('http');

// Evitar instancias duplicadas que compitan por el mismo puerto o servidor
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

let mainWindow = null;
let serverProcess = null;
let appUrl = 'http://127.0.0.1:3000';

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('child-process-gone', (_event, details) => {
  log(`[app] child-process-gone: type=${details.type}, reason=${details.reason}, exitCode=${details.exitCode}, name=${details.name || ''}`);
});

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    const userData = app.getPath('userData');
    fs.mkdirSync(userData, { recursive: true });
    const logFile = path.join(userData, 'critiq.log');
    fs.appendFileSync(logFile, line + '\n');
  } catch {
    // Si no se puede escribir a disco, queda en consola.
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

function getPrismaDatabaseUrl(dbPath) {
  const normalized = dbPath.replace(/\\/g, '/');
  return `file:${normalized}`;
}

function waitForServer(url, timeoutMs = 45000) {
  const startTime = Date.now();
  const healthUrl = `${url}/api/health`;
  return new Promise((resolve, reject) => {
    function ping() {
      const req = http.get(healthUrl, (res) => {
        log(`Ping health check status: ${res.statusCode}`);
        res.resume();
        res.on('end', () => {
          if (res.statusCode && res.statusCode < 500) {
            resolve();
          } else {
            setTimeout(ping, 350);
          }
        });
      });
      req.on('error', (err) => {
        if (Date.now() - startTime > timeoutMs) {
          reject(new Error(`Tiempo de espera agotado conectando con ${healthUrl}: ${err.message}`));
        } else {
          setTimeout(ping, 350);
        }
      });
      req.setTimeout(3000, () => {
        req.destroy();
      });
    }
    ping();
  });
}

function ensureDatabase() {
  const userData = app.getPath('userData');
  const userDbPath = path.resolve(userData, 'critiq.db');
  fs.mkdirSync(userData, { recursive: true });

  if (!fs.existsSync(userDbPath)) {
    log(`Inicializando base de datos en: ${userDbPath}`);
    const candidateTemplates = [
      path.join(process.resourcesPath || '', 'template.db'),
      path.join(process.resourcesPath || '', 'app', 'prisma', 'critiq.db'),
      path.join(app.getAppPath(), 'prisma', 'critiq.db'),
      path.join(__dirname, 'prisma', 'critiq.db'),
    ];

    let copied = false;
    for (const cand of candidateTemplates) {
      if (fs.existsSync(cand)) {
        try {
          fs.copyFileSync(cand, userDbPath);
          log(`Base de datos copiada exitosamente desde: ${cand}`);
          copied = true;
          break;
        } catch (e) {
          log(`No se pudo copiar desde ${cand}: ${e.message}`);
        }
      }
    }

    if (!copied) {
      log('No se encontró plantilla de base de datos. Se creará al guardar la primera valoración.');
    }
  } else {
    log(`Base de datos existente encontrada en: ${userDbPath}`);
  }

  return userDbPath;
}

function stopServer() {
  if (!serverProcess) return;
  log('Deteniendo servidor...');
  if (/^win/.test(process.platform)) {
    spawn('taskkill', ['/pid', String(serverProcess.pid), '/f', '/t']);
  } else {
    try {
      if (serverProcess.pid) {
        process.kill(-serverProcess.pid, 'SIGINT');
      }
    } catch {
      try {
        serverProcess.kill('SIGINT');
      } catch {}
    }
  }
  serverProcess = null;
}

async function startServer() {
  const isProd = app.isPackaged;
  const preferredPort = isProd ? 34567 : 3000;
  const port = await getAvailablePort(preferredPort);
  appUrl = `http://127.0.0.1:${port}`;

  if (isProd) {
    const dbPath = ensureDatabase();
    const databaseUrl = getPrismaDatabaseUrl(dbPath);
    log(`Modo Producción. Base de datos: ${databaseUrl}`);
    log(`Modo Producción. Inicializando en ${appUrl}...`);

    const serverCandidates = [
      path.join(app.getAppPath(), '.next', 'standalone', 'server.js'),
      path.join(process.resourcesPath || '', 'app', '.next', 'standalone', 'server.js'),
      path.join(__dirname, '.next', 'standalone', 'server.js'),
    ];

    const serverPath = serverCandidates.find((p) => fs.existsSync(p));
    if (!serverPath) {
      const err = `No se encontró server.js en ninguna ruta: ${serverCandidates.join(', ')}`;
      log(err);
      throw new Error(err);
    }

    log(`Ruta del servidor: ${serverPath}`);

    const env = {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      PORT: String(port),
      HOSTNAME: '127.0.0.1',
      NODE_ENV: 'production',
      DATABASE_URL: databaseUrl,
      CRITIQ_USER_DATA: app.getPath('userData'),
    };

    serverProcess = spawn(process.execPath, [serverPath], {
      cwd: path.dirname(serverPath),
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProcess.stdout.on('data', (data) => log(`[server] ${data.toString().trimEnd()}`));
    serverProcess.stderr.on('data', (data) => log(`[server:err] ${data.toString().trimEnd()}`));
    serverProcess.on('exit', (code, signal) => {
      log(`El servidor terminó (code=${code}, signal=${signal}).`);
      serverProcess = null;
    });
  } else {
    log(`Modo Desarrollo. Iniciando en ${appUrl}...`);
    const npmCommand = /^win/.test(process.platform) ? 'npm.cmd' : 'npm';
    const env = {
      ...process.env,
      PORT: String(port),
    };

    serverProcess = spawn(npmCommand, ['run', 'dev'], {
      cwd: __dirname,
      shell: true,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: !/^win/.test(process.platform),
    });

    serverProcess.stdout.on('data', (data) => log(`[next] ${data.toString().trimEnd()}`));
    serverProcess.stderr.on('data', (data) => log(`[next:err] ${data.toString().trimEnd()}`));
    serverProcess.on('exit', (code, signal) => {
      log(`El servidor Next.js terminó (code=${code}, signal=${signal}).`);
      serverProcess = null;
    });
  }

  return appUrl;
}

async function loadAppWithRetry(window, url, maxRetries = 10, delayMs = 600) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      log(`Cargando interfaz en ventana (intento ${attempt}/${maxRetries}): ${url}`);
      await window.loadURL(url);
      log(`Interfaz cargada exitosamente en intento ${attempt}`);
      return;
    } catch (err) {
      log(`Fallo al cargar URL (intento ${attempt}/${maxRetries}): ${err.message}`);
      if (attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    autoHideMenuBar: true,
    title: 'Critiq',
    backgroundColor: '#0a0a0f',
    icon: path.join(__dirname, 'public', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    log(`[webContents] did-fail-load: code=${errorCode}, desc=${errorDescription}, url=${validatedURL}, isMainFrame=${isMainFrame}`);
  });

  mainWindow.webContents.on('did-fail-provisional-load', (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    log(`[webContents] did-fail-provisional-load: code=${errorCode}, desc=${errorDescription}, url=${validatedURL}, isMainFrame=${isMainFrame}`);
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    log(`[webContents] render-process-gone: reason=${details.reason}, exitCode=${details.exitCode}`);
  });

  mainWindow.webContents.on('did-finish-load', () => {
    log(`[webContents] did-finish-load: ${mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents.getURL() : ''}`);
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  await loadAppWithRetry(mainWindow, appUrl);
}

async function bootstrap() {
  app.name = 'Critiq';

  try {
    const url = await startServer();
    log(`Esperando a que el servidor responda en ${url}...`);
    await waitForServer(url, 45000);
    log('Servidor en línea, abriendo ventana.');
    await createWindow();
  } catch (error) {
    const userData = app.getPath('userData');
    const logFile = path.join(userData, 'critiq.log');
    const message = [
      'No se pudo iniciar el servidor de Critiq.',
      '',
      `Detalle: ${error.message}`,
      '',
      `Archivo de log: ${logFile}`,
    ].join('\n');

    log(`Fallo al arrancar: ${error.message}`);
    dialog.showErrorBox('Critiq no pudo iniciar', message);
    stopServer();
    app.quit();
  }
}

if (gotTheLock) {
  app.on('ready', bootstrap);
}

app.on('window-all-closed', () => {
  stopServer();
  app.quit();
});

app.on('will-quit', stopServer);
