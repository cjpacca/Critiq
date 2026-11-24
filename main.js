const { app, BrowserWindow, dialog } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const waitOn = require('wait-on');

let mainWindow;
let nextProcess;

const APP_URL = 'http://localhost:3000';

function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    const logFile = path.join(app.getPath('userData'), 'critiq.log');
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    fs.appendFileSync(logFile, line + '\n');
  } catch {
    // Si no se puede escribir el log, al menos queda en consola.
  }
}

function stopNext() {
  if (!nextProcess) return;
  if (/^win/.test(process.platform)) {
    spawn('taskkill', ['/pid', String(nextProcess.pid), '/f', '/t']);
  } else {
    try {
      // El servidor se lanza como líder de grupo (detached). Usar el PID
      // negativo termina también npm y next dev, no solo el shell intermedio.
      process.kill(-nextProcess.pid, 'SIGINT');
    } catch {
      nextProcess.kill('SIGINT');
    }
  }
  nextProcess = null;
}

function startNext() {
  log('Iniciando servidor Next.js...');
  const npmCommand = /^win/.test(process.platform) ? 'npm.cmd' : 'npm';

  nextProcess = spawn(npmCommand, ['run', 'dev'], {
    cwd: __dirname,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    // En POSIX permite matar el grupo completo (npm + next dev) al cerrar.
    detached: !/^win/.test(process.platform),
  });

  nextProcess.stdout.on('data', (data) => log(`[next] ${data.toString().trimEnd()}`));
  nextProcess.stderr.on('data', (data) => log(`[next:err] ${data.toString().trimEnd()}`));
  nextProcess.on('error', (error) => log(`No se pudo iniciar Next.js: ${error.message}`));
  nextProcess.on('exit', (code, signal) => {
    log(`El servidor Next.js terminó (code=${code}, signal=${signal}).`);
    nextProcess = null;
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    autoHideMenuBar: true,
    title: 'Critiq',
    backgroundColor: '#000000',
    icon: path.join(__dirname, 'public', 'taskbar_icon.jpeg'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow.loadURL(APP_URL);
}

async function bootstrap() {
  app.name = 'Critiq';

  startNext();

  try {
    await waitOn({ resources: [APP_URL], timeout: 45000, window: 500 });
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
      '',
      'Si el problema persiste, ejecuta "npx prisma db push" en la carpeta webapp',
      'y vuelve a abrir la aplicación.',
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
