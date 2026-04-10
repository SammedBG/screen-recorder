const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs').promises;

let mainWindow;

// Create the browser window
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    minWidth: 600,
    minHeight: 400,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    icon: path.join(__dirname, 'app-icon.png')
  });

  mainWindow.loadFile('index.html');

  // Open DevTools in development
  // mainWindow.webContents.openDevTools();

  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

// App event listeners
app.on('ready', createWindow);

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', function () {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers for save dialog
ipcMain.handle('show-save-dialog', async (event, defaultFilename) => {
  try {
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: path.join(app.getPath('videos'), defaultFilename),
      filters: [
        { name: 'WebM Videos', extensions: ['webm'] },
        { name: 'MP4 Videos', extensions: ['mp4'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (!result.canceled) {
      return { success: true, filePath: result.filePath };
    }
    return { success: false, filePath: null };
  } catch (error) {
    console.error('Save dialog error:', error);
    return { success: false, error: error.message };
  }
});

// IPC Handler for writing file
ipcMain.handle('write-file', async (event, filePath, data) => {
  try {
    // data should be a Uint8Array converted from ArrayBuffer
    const buffer = Buffer.from(data);
    await fs.writeFile(filePath, buffer);
    return { success: true };
  } catch (error) {
    console.error('File write error:', error);
    return { success: false, error: error.message };
  }
});

// IPC Handler for reading file metadata
ipcMain.handle('get-file-metadata', async (event, filePath) => {
  try {
    const stats = await fs.stat(filePath);
    return {
      success: true,
      size: stats.size,
      created: stats.birthtime,
      modified: stats.mtime
    };
  } catch (error) {
    console.error('Metadata read error:', error);
    return { success: false, error: error.message };
  }
});
