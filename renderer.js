const { desktopCapturer, ipcRenderer } = require('electron');

// State management
let state = {
  isRecording: false,
  selectedSource: null,
  stream: null,
  mediaRecorder: null,
  recordingChunks: [],
  timerInterval: null,
  recordingDuration: 0,
  captureSystemAudio: true,
  captureMicrophone: false
};

// DOM Elements
const sourceGrid = document.getElementById('source-grid');
const startButton = document.getElementById('start-btn');
const stopButton = document.getElementById('stop-btn');
const statusText = document.getElementById('status-text');
const timerDisplay = document.getElementById('timer');
const previewContainer = document.getElementById('preview-container');
const systemAudioCheckbox = document.getElementById('system-audio');
const microphoneCheckbox = document.getElementById('microphone');
const errorMessage = document.getElementById('error-message');

// Format timer display
function formatTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Show error message
function showError(message, duration = 5000) {
  errorMessage.textContent = message;
  errorMessage.style.display = 'block';
  if (duration > 0) {
    setTimeout(() => {
      errorMessage.style.display = 'none';
    }, duration);
  }
}

// Clear error message
function clearError() {
  errorMessage.style.display = 'none';
  errorMessage.textContent = '';
}

// Load available sources
async function loadSources() {
  try {
    clearError();
    sourceGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #999;">Loading sources...</p>';

    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window']
    });

    sourceGrid.innerHTML = '';

    if (sources.length === 0) {
      sourceGrid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #999;">No sources available</p>';
      return;
    }

    sources.forEach((source, index) => {
      const sourceCard = document.createElement('div');
      sourceCard.className = 'source-card';
      sourceCard.id = `source-${source.id}`;

      const thumbnail = source.thumbnail.toDataURL();
      const isSelected = state.selectedSource && state.selectedSource.id === source.id;

      sourceCard.innerHTML = `
        <img src="${thumbnail}" alt="${source.name}" class="source-thumbnail">
        <div class="source-info">
          <p class="source-name">${source.name}</p>
          <p class="source-type">${source.id.includes('screen') ? 'Display' : 'Window'}</p>
        </div>
        <div class="source-overlay ${isSelected ? 'selected' : ''}">
          ${isSelected ? '<div class="check-mark">✓</div>' : ''}
        </div>
      `;

      sourceCard.addEventListener('click', () => selectSource(source));
      sourceGrid.appendChild(sourceCard);
    });
  } catch (error) {
    console.error('Error loading sources:', error);
    showError('Failed to load capture sources. Please try again.');
  }
}

// Select a source
function selectSource(source) {
  if (state.isRecording) {
    showError('Cannot change source while recording');
    return;
  }

  state.selectedSource = source;
  clearError();

  // Update UI
  document.querySelectorAll('.source-card').forEach(card => {
    card.classList.remove('selected');
    const overlay = card.querySelector('.source-overlay');
    overlay.innerHTML = '';
  });

  const selectedCard = document.getElementById(`source-${source.id}`);
  if (selectedCard) {
    selectedCard.classList.add('selected');
    const overlay = selectedCard.querySelector('.source-overlay');
    overlay.innerHTML = '<div class="check-mark">✓</div>';
  }

  // Update preview
  updatePreview(source);
  updateUIState();
}

// Update preview
function updatePreview(source) {
  const previewImg = document.createElement('img');
  previewImg.src = source.thumbnail.toDataURL();
  previewImg.style.width = '100%';
  previewImg.style.height = '100%';
  previewImg.style.objectFit = 'contain';

  previewContainer.innerHTML = '';
  previewContainer.appendChild(previewImg);
}

// Update UI state based on recording status
function updateUIState() {
  const canStart = state.selectedSource && !state.isRecording;
  const canStop = state.isRecording;

  startButton.disabled = !canStart;
  stopButton.disabled = !canStop;
  systemAudioCheckbox.disabled = state.isRecording;
  microphoneCheckbox.disabled = state.isRecording;
  sourceGrid.style.pointerEvents = state.isRecording ? 'none' : 'auto';
  sourceGrid.style.opacity = state.isRecording ? '0.5' : '1';
}

// Start recording
async function startRecording() {
  if (!state.selectedSource || state.isRecording) {
    showError('Invalid state for starting recording');
    return;
  }

  try {
    clearError();
    state.recordingChunks = [];
    state.recordingDuration = 0;

    // Get video stream from selected source
    const videoStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: state.selectedSource.id,
          minWidth: 320,
          maxWidth: 1920,
          minHeight: 240,
          maxHeight: 1080
        }
      }
    });

    // Combine streams
    const mediaStream = new MediaStream();
    const videoTracks = videoStream.getVideoTracks();
    
    if (videoTracks.length > 0) {
      mediaStream.addTrack(videoTracks[0]);
    }

    // Add audio tracks if enabled
    if (state.captureSystemAudio) {
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            mandatory: {
              chromeMediaSource: 'system',
              chromeMediaSourceId: 'system_audio'
            }
          }
        });

        const audioTracks = audioStream.getAudioTracks();
        if (audioTracks.length > 0) {
          mediaStream.addTrack(audioTracks[0]);
        }
      } catch (error) {
        console.warn('System audio capture not available:', error);
      }
    }

    if (state.captureMicrophone) {
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const micTracks = micStream.getAudioTracks();
        if (micTracks.length > 0) {
          mediaStream.addTrack(micTracks[0]);
        }
      } catch (error) {
        console.warn('Microphone capture failed:', error);
      }
    }

    state.stream = mediaStream;

    // Initialize MediaRecorder
    const options = {
      mimeType: 'video/webm;codecs=vp9,opus',
      audioBitsPerSecond: 128000,
      videoBitsPerSecond: 2500000
    };

    // Fallback to VP8 if VP9 is not supported
    if (!MediaRecorder.isTypeSupported(options.mimeType)) {
      options.mimeType = 'video/webm;codecs=vp8,opus';
      
      if (!MediaRecorder.isTypeSupported(options.mimeType)) {
        options.mimeType = 'video/webm';
      }
    }

    state.mediaRecorder = new MediaRecorder(mediaStream, options);

    // Handle data available
    state.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        state.recordingChunks.push(event.data);
      }
    };

    // Handle stop
    state.mediaRecorder.onstop = () => {
      handleRecordingStop();
    };

    // Handle error
    state.mediaRecorder.onerror = (event) => {
      console.error('MediaRecorder error:', event.error);
      showError(`Recording error: ${event.error}`);
    };

    // Request data every 1 second
    state.mediaRecorder.start(1000);

    state.isRecording = true;
    updateUIState();
    updateStatus('Recording...');
    startTimer();

  } catch (error) {
    console.error('Start recording error:', error);
    showError(`Failed to start recording: ${error.message}`);
    state.isRecording = false;
    updateUIState();
  }
}

// Stop recording
function stopRecording() {
  if (!state.isRecording || !state.mediaRecorder) {
    showError('Recording is not active');
    return;
  }

  state.mediaRecorder.stop();
  stopTimer();
}

// Handle recording stop and save dialog
async function handleRecordingStop() {
  try {
    // Stop all tracks
    if (state.stream) {
      state.stream.getTracks().forEach(track => track.stop());
      state.stream = null;
    }

    state.isRecording = false;
    updateUIState();
    updateStatus('Recording stopped');

    // Generate filename with timestamp
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5);
    const defaultFilename = `screen-recording-${timestamp}.webm`;

    // Show save dialog
    const result = await ipcRenderer.invoke('show-save-dialog', defaultFilename);

    if (result.success && result.filePath) {
      // Create blob from chunks
      const blob = new Blob(state.recordingChunks, { type: 'video/webm' });
      const arrayBuffer = await blob.arrayBuffer();

      // Write to file
      const writeResult = await ipcRenderer.invoke('write-file', result.filePath, arrayBuffer);

      if (writeResult.success) {
        showError(`✓ Recording saved successfully to:\n${result.filePath}`, 6000);
        updateStatus('Ready');
      } else {
        showError(`Failed to save recording: ${writeResult.error}`);
      }
    } else if (!result.success && result.filePath === null) {
      updateStatus('Save canceled');
    } else {
      showError(`Save dialog error: ${result.error}`);
    }

    state.recordingChunks = [];

  } catch (error) {
    console.error('Recording stop error:', error);
    showError(`Error stopping recording: ${error.message}`);
  }
}

// Timer functions
function startTimer() {
  timerDisplay.style.display = 'block';
  state.timerInterval = setInterval(() => {
    state.recordingDuration++;
    timerDisplay.textContent = formatTime(state.recordingDuration);
  }, 1000);
}

function stopTimer() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
  timerDisplay.style.display = 'none';
  state.recordingDuration = 0;
}

// Update status text
function updateStatus(text) {
  statusText.textContent = text;
}

// Event listeners
startButton.addEventListener('click', startRecording);
stopButton.addEventListener('click', stopRecording);

systemAudioCheckbox.addEventListener('change', (e) => {
  state.captureSystemAudio = e.target.checked;
});

microphoneCheckbox.addEventListener('change', (e) => {
  state.captureMicrophone = e.target.checked;
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey) {
    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      if (!state.isRecording && state.selectedSource) {
        startRecording();
      }
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      if (state.isRecording) {
        stopRecording();
      }
    }
  }
});

// Initialize
updateStatus('Ready');
updateUIState();
loadSources();

// Reload sources periodically (every 5 seconds)
setInterval(() => {
  if (!state.isRecording) {
    loadSources();
  }
}, 5000);
