const { app, BrowserWindow, shell } = require('electron')
const path = require('node:path')

const STATION_TITLE = 'Fire Control'
const DEV_URL = 'http://127.0.0.1:1212/'

function iconPath() {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'firecontrol.ico')
  }
  return path.join(__dirname, '..', 'public', 'firecontrol.ico')
}

function stationIndex() {
  return path.join(__dirname, '..', 'dist', 'index.html')
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 720,
    backgroundColor: '#070c13',
    title: STATION_TITLE,
    icon: iconPath(),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  win.setMenuBarVisibility(false)
  win.once('ready-to-show', () => {
    win.show()
  })

  const useDevServer = !app.isPackaged && process.env.FIRE_CONTROL_DEV === '1'
  if (useDevServer) {
    void win.loadURL(DEV_URL)
  } else {
    void win.loadFile(stationIndex())
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url)
    return { action: 'deny' }
  })
}

app.setName(STATION_TITLE)

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
