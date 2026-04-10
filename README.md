# Screen Recorder - Electron Desktop App

A modern, feature-rich screen recording application built with Electron.

## Features

- 🎥 **Multiple Source Selection** - Record from any screen or window
- 🎵 **Audio Support** - Capture system audio and microphone
- 👁️ **Live Preview** - See what you're recording in real-time
- ⏱️ **Recording Timer** - Track your recording duration
- 💾 **Easy Save** - Save recordings in WebM format
- ⌨️ **Keyboard Shortcuts** - Quick controls for efficiency
- 🎨 **Modern UI** - Clean, intuitive interface

## Installation

### Prerequisites
- Node.js (v16 or higher)
- npm or yarn

### Setup Steps

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Run the application:**
   ```bash
   npm start
   ```

## Usage

### Basic Recording

1. **Select Source**: Click on any screen or window thumbnail to select it
2. **Choose Audio Options** (optional):
   - Enable "Include System Audio" to capture computer sounds
   - Enable "Include Microphone" to record your voice
3. **Start Recording**: Click the "Start Recording" button or press `Ctrl+R`
4. **Stop Recording**: Click "Stop Recording" or press `Ctrl+S`
5. **Save**: Choose where to save your recording

### Keyboard Shortcuts

- `Ctrl+R` - Start recording
- `Ctrl+S` - Stop recording

## Building for Production

To create a distributable installer:

```bash
npm run build
```

The installer will be created in the `dist` folder.

### Platform-Specific Builds

- **Windows**: Creates an NSIS installer (.exe)
- **macOS**: Creates a DMG file
- **Linux**: Creates AppImage and deb packages

## Technical Details

### Technologies Used
- **Electron** - Desktop application framework
- **desktopCapturer API** - Screen capture functionality
- **MediaRecorder API** - Video encoding and recording
- **WebM** - Video format (VP9/VP8 codec)

### File Structure
```
screen-recorder/
├── main.js           # Electron main process
├── renderer.js       # Recording logic
├── index.html        # UI markup
├── styles.css        # Styling
├── package.json      # Dependencies and scripts
└── README.md         # This file
```

### Video Quality Settings

Default settings:
- **Resolution**: Up to 1920x1080 (Full HD)
- **Codec**: VP9 (falls back to VP8)
- **Bitrate**: 2.5 Mbps
- **Format**: WebM

You can adjust these in `renderer.js` in the `startRecording()` function.

## Customization

### Change Video Quality

Edit `renderer.js`, find the `options` object:

```javascript
const options = {
    mimeType: 'video/webm;codecs=vp9',
    videoBitsPerSecond: 2500000  // Change this value
};
```

### Change Default Resolution

Edit the `videoConstraints` in `renderer.js`:

```javascript
const videoConstraints = {
    mandatory: {
        chromeMediaSource: 'desktop',
        chromeMediaSourceId: selectedSource.id,
        minWidth: 1280,    // Adjust these
        maxWidth: 1920,    // Adjust these
        minHeight: 720,    // Adjust these
        maxHeight: 1080    // Adjust these
    }
};
```

## Troubleshooting

### No sources appearing
- Restart the application
- Check if you have granted screen recording permissions (macOS)

### Audio not recording
- Make sure the appropriate audio checkbox is enabled
- Check system audio permissions
- Some applications may block audio capture

### Recording file is too large
- Reduce the `videoBitsPerSecond` value
- Record at a lower resolution
- Use a shorter recording duration

### Black screen in preview
- The application may not have permission to capture the screen
- Try selecting a different source
- Grant screen recording permissions in system settings

## Known Limitations

- System audio capture may not work on all applications (DRM-protected content)
- Recording quality depends on system performance
- Large recordings may consume significant disk space

## Future Enhancements

Potential features for future versions:
- [ ] Multiple video format support (MP4, AVI)
- [ ] Built-in video editor
- [ ] Custom recording area selection
- [ ] Screenshot capture
- [ ] Cloud upload integration
- [ ] Webcam overlay
- [ ] Drawing/annotation tools during recording

## License

MIT License - feel free to use and modify as needed.

## Support

For issues and feature requests, please create an issue in the repository.

---

**Happy Recording! 🎬**
