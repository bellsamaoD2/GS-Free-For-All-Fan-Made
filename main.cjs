const { app, BrowserWindow } = require('electron');
const path = require('path');

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 460,
    height: 860,
    title: 'GS-FFA v1.0.0',
    icon: path.join(__dirname, 'build/icon.png'),
    autoHideMenuBar: true
  });
  win.loadFile(path.join(__dirname, 'dist/index.html'));
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
