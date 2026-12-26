
(() => {
  'use strict';

  const $ = id => document.getElementById(id);

  const canvas = $('output');
  const saveVideo = $('saveVideo');

  if (!canvas || !saveVideo) return;

  const ctx = canvas.getContext('2d');

  const state = {
    style: 'original',
    duration: 23,
    resolution: 720,
    glow: false,
    matrix: false,
    frame: 'none',
    cursor: true,
    musicFile: null,
    compare: false
  };

  let originalRender = window.renderComposite;
  let originalPhoto = null;
  let compareCanvas = null;
  let compareContext = null;
  let audioContext = null;
  let audioElement = null;
  let activeRecorder = null;

  // FEATURE PANEL
  const panel = document.createElement('section');
  panel.className = 'pro-panel';

  panel.innerHTML = `
    <h3>✦ PRO FEATURES</h3>

    <div class="pro-grid">

      <label class="pro-field">
        ASCII STYLE
        <select id="proStyle">
          <option value="original">Original</option>
          <option value="neon">Neon</option>
          <option value="matrix">Matrix</option>
          <option value="cyberpunk">Cyberpunk</option>
          <option value="white">Pure White</option>
        </select>
      </label>

      <label class="pro-field">
        VIDEO DURATION
        <select id="proDuration">
          <option value="10">10 Seconds</option>
          <option value="15">15 Seconds</option>
          <option value="23" selected>23 Seconds</option>
          <option value="30">30 Seconds</option>
          <option value="60">60 Seconds</option>
        </select>
      </label>

      <label class="pro-field">
        VIDEO RESOLUTION
        <select id="proResolution">
          <option value="480">480p</option>
          <option value="720" selected>720p</option>
          <option value="1080">1080p</option>
        </select>
      </label>

      <label class="pro-field">
        VIDEO MUSIC
        <input id="proMusic" type="file" accept="audio/*">
      </label>

      <label class="pro-field">
        FRAME STYLE
        <select id="proFrame">
          <option value="none">No Frame</option>
          <option value="cyan">Cyan Frame</option>
          <option value="white">White Frame</option>
          <option value="neon">Neon Frame</option>
        </select>
      </label>

      <label class="pro-field">
        PRESET
        <select id="proPreset">
          <option value="">Select Preset</option>
          <option value="classic">Classic</option>
          <option value="neon">Neon Look</option>
          <option value="matrix">Matrix Look</option>
          <option value="cyber">Cyberpunk Look</option>
        </select>
      </label>

    </div>

    <div class="pro-actions">
      <label class="pro-check">
        <input type="checkbox" id="proGlow">
        Glow Effect
      </label>

      <label class="pro-check">
        <input type="checkbox" id="proMatrix">
        Matrix Background
      </label>

      <label class="pro-check">
        <input type="checkbox" id="proCursor" checked>
        Typing Cursor
      </label>

      <label class="pro-check">
        <input type="checkbox" id="proCompare">
        Before / After
      </label>
    </div>

    <div class="pro-actions">
      <button type="button" id="proSavePreset">
        SAVE PRESET
      </button>

      <button type="button" id="proReset">
        RESET PRO FEATURES
      </button>
    </div>

    <p class="pro-note">
      PRO options are additional. Original face rendering,
      density, contrast, sharpness and brightness controls
      remain unchanged. Music is optional.
    </p>
  `;

  const status = $('status');

  if (status && status.parentNode) {
    status.parentNode.insertBefore(panel, status.nextSibling);
  } else {
    canvas.parentNode.insertBefore(panel, canvas.nextSibling);
  }

  // ORIGINAL PHOTO FOR COMPARISON
  function loadOriginalPhoto(file) {
    if (!file || !file.type.startsWith('image/')) return;

    const url = URL.createObjectURL(file);
    const photo = new Image();

    photo.onload = () => {
      originalPhoto = photo;
      URL.revokeObjectURL(url);
      updateCompare();
    };

    photo.onerror = () => URL.revokeObjectURL(url);
    photo.src = url;
  }

  const originalFileInput = $('file');

  if (originalFileInput) {
    originalFileInput.addEventListener('change', event => {
      loadOriginalPhoto(event.target.files[0]);
    });
  }

  // BEFORE / AFTER OVERLAY
  function createCompareCanvas() {
    if (compareCanvas) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'pro-compare-wrap';

    const parent = canvas.parentNode;

    parent.insertBefore(wrapper, canvas);
    wrapper.appendChild(canvas);

    compareCanvas = document.createElement('canvas');
    compareCanvas.className = 'pro-compare-canvas';
    compareCanvas.width = canvas.width;
    compareCanvas.height = canvas.height;

    compareContext = compareCanvas.getContext('2d');

    wrapper.appendChild(compareCanvas);

    canvas.style.position = 'relative';
    canvas.style.zIndex = '1';

    compareCanvas.style.zIndex = '2';
    compareCanvas.style.display = 'none';
  }

  function updateCompare() {
    createCompareCanvas();

    if (!originalPhoto || !state.compare) {
      compareCanvas.style.display = 'none';
      return;
    }

    compareContext.clearRect(
      0, 0, compareCanvas.width, compareCanvas.height
    );

    const scale = Math.min(
      compareCanvas.width / originalPhoto.width,
      1030 / originalPhoto.height
    );

    const w = originalPhoto.width * scale;
    const h = originalPhoto.height * scale;

    const x = (compareCanvas.width - w) / 2;
    const y = (1030 - h) / 2;

    compareContext.drawImage(originalPhoto, x, y, w, h);

    compareCanvas.style.display = 'block';
  }

  // OPTIONAL VISUAL EFFECTS
  function drawProEffects() {
    const W = canvas.width;
    const H = canvas.height;

    if (state.style !== 'original') {
      ctx.save();

      if (state.style === 'neon') {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(0,220,255,0.10)';
      } else if (state.style === 'matrix') {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(0,255,70,0.12)';
      } else if (state.style === 'cyberpunk') {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(190,40,255,0.10)';
      } else {
        ctx.globalCompositeOperation = 'screen';
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
      }

      ctx.fillRect(0, 0, W, 1030);
      ctx.restore();
    }

    if (state.matrix) {
      ctx.save();

      ctx.beginPath();
      ctx.rect(0, 0, W, 1030);
      ctx.clip();

      ctx.font = '16px monospace';
      ctx.fillStyle = 'rgba(0,255,70,0.20)';

      for (let x = 15; x < W; x += 35) {
        const y = (x * 17 + Date.now() / 30) % 1030;
        ctx.fillText('01 10 01', x, y);
      }

      ctx.restore();
    }

    if (state.glow) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.strokeStyle = 'rgba(0,220,255,0.45)';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#00eaff';
      ctx.shadowBlur = 15;
      ctx.strokeRect(5, 5, W - 10, 1020);
      ctx.restore();
    }

    if (state.frame !== 'none') {
      const colors = {
        cyan: '#72faff',
        white: '#ffffff',
        neon: '#e34cff'
      };

      ctx.save();
      ctx.strokeStyle = colors[state.frame];
      ctx.lineWidth = 8;
      ctx.strokeRect(12, 12, W - 24, H - 24);
      ctx.restore();
    }

    if (state.cursor) {
      ctx.save();
      ctx.fillStyle = '#a5eeea';

      if (Math.floor(Date.now() / 500) % 2 === 0) {
        ctx.fillRect(98, H - 68, 11, 22);
      }

      ctx.restore();
    }
  }

  // WRAP ORIGINAL RENDERER
  if (typeof originalRender === 'function') {
    window.renderComposite = function(progress = 1) {
      originalRender(progress);
      drawProEffects();
    };
  }

  // CONTROLS
  $('proStyle').addEventListener('change', event => {
    state.style = event.target.value;
    if (typeof window.renderPreview === 'function') {
      window.renderPreview();
    }
  });

  $('proDuration').addEventListener('change', event => {
    state.duration = Number(event.target.value);
  });

  $('proResolution').addEventListener('change', event => {
    state.resolution = Number(event.target.value);
  });

  $('proFrame').addEventListener('change', event => {
    state.frame = event.target.value;
    if (typeof window.renderPreview === 'function') {
      window.renderPreview();
    }
  });

  $('proGlow').addEventListener('change', event => {
    state.glow = event.target.checked;
    if (typeof window.renderPreview === 'function') {
      window.renderPreview();
    }
  });

  $('proMatrix').addEventListener('change', event => {
    state.matrix = event.target.checked;
    if (typeof window.renderPreview === 'function') {
      window.renderPreview();
    }
  });

  $('proCursor').addEventListener('change', event => {
    state.cursor = event.target.checked;
    if (typeof window.renderPreview === 'function') {
      window.renderPreview();
    }
  });

  $('proCompare').addEventListener('change', event => {
    state.compare = event.target.checked;
    updateCompare();
  });

  $('proMusic').addEventListener('change', event => {
    state.musicFile = event.target.files[0] || null;
  });

  // PRESETS
  function applyPreset(name) {
    const presets = {
      classic: {
        style: 'original',
        glow: false,
        matrix: false,
        frame: 'none'
      },
      neon: {
        style: 'neon',
        glow: true,
        matrix: false,
        frame: 'neon'
      },
      matrix: {
        style: 'matrix',
        glow: false,
        matrix: true,
        frame: 'none'
      },
      cyber: {
        style: 'cyberpunk',
        glow: true,
        matrix: false,
        frame: 'neon'
      }
    };

    const preset = presets[name];
    if (!preset) return;

    Object.assign(state, preset);

    $('proStyle').value = state.style;
    $('proGlow').checked = state.glow;
    $('proMatrix').checked = state.matrix;
    $('proFrame').value = state.frame;

    if (typeof window.renderPreview === 'function') {
      window.renderPreview();
    }
  }

  $('proPreset').addEventListener('change', event => {
    applyPreset(event.target.value);
  });

  $('proSavePreset').onclick = () => {
    try {
      localStorage.setItem(
        'asciiFaceProPreset',
        JSON.stringify(state)
      );

      alert('PRO preset saved.');
    } catch (error) {
      alert('Could not save preset.');
    }
  };

  $('proReset').onclick = () => {
    state.style = 'original';
    state.duration = 23;
    state.resolution = 720;
    state.glow = false;
    state.matrix = false;
    state.frame = 'none';
    state.cursor = true;
    state.compare = false;

    $('proStyle').value = 'original';
    $('proDuration').value = '23';
    $('proResolution').value = '720';
    $('proFrame').value = 'none';
    $('proGlow').checked = false;
    $('proMatrix').checked = false;
    $('proCursor').checked = true;
    $('proCompare').checked = false;
    $('proPreset').value = '';

    updateCompare();

    if (typeof window.renderPreview === 'function') {
      window.renderPreview();
    }
  };

  // CUSTOM VIDEO EXPORT
  // Uses the existing FFmpeg loader and original canvas renderer.
  saveVideo.onclick = async () => {
    if (activeRecorder && activeRecorder.state === 'recording') return;

    if (!$('file').files[0]) {
      alert('Upload your face photo first.');
      return;
    }

    if (!canvas.captureStream || !window.MediaRecorder) {
      alert('Video recording is not supported in this browser.');
      return;
    }

    let stream;
    let audioElementLocal = null;
    let audioContextLocal = null;
    let animationFrame = null;
    let musicURL = null;

    const chunks = [];

    try {
      saveVideo.disabled = true;
      saveVideo.textContent = '● RECORDING...';

      const fps = 24;
      stream = canvas.captureStream(fps);

      if (state.musicFile) {
        musicURL = URL.createObjectURL(state.musicFile);

        audioElementLocal = new Audio(musicURL);
        audioElementLocal.loop = true;

        audioContextLocal = new AudioContext();

        const source = audioContextLocal.createMediaElementSource(
          audioElementLocal
        );

        const destination =
          audioContextLocal.createMediaStreamDestination();

        source.connect(destination);
        source.connect(audioContextLocal.destination);

        await audioContextLocal.resume();
        await audioElementLocal.play();

        destination.stream.getAudioTracks().forEach(track => {
          stream.addTrack(track);
        });
      }

      const mimeTypes = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm'
      ];

      const mime = mimeTypes.find(type =>
        MediaRecorder.isTypeSupported(type)
      );

      if (!mime) throw new Error('WebM recording is unsupported.');

      const recorder = new MediaRecorder(stream, {
        mimeType: mime,
        videoBitsPerSecond: 4000000
      });

      activeRecorder = recorder;

      recorder.ondataavailable = event => {
        if (event.data && event.data.size) {
          chunks.push(event.data);
        }
      };

      const durationMs = state.duration * 1000;
      let startTime = null;

      const recordingFinished = new Promise((resolve, reject) => {
        recorder.onerror = () => reject(
          new Error('Video recording failed.')
        );

        recorder.onstop = resolve;

        recorder.start(500);

        function frame(now) {
          if (!startTime) startTime = now;

          const progress = Math.min(
            1,
            (now - startTime) / durationMs
          );

          window.renderComposite(
            1 - Math.pow(1 - progress, 2)
          );

          if (progress < 1 && recorder.state === 'recording') {
            animationFrame = requestAnimationFrame(frame);
          } else if (recorder.state === 'recording') {
            recorder.stop();
          }
        }

        animationFrame = requestAnimationFrame(frame);
      });

      await recordingFinished;

      if (animationFrame) cancelAnimationFrame(animationFrame);

      if (!chunks.length) {
        throw new Error('No video data was recorded.');
      }

      saveVideo.textContent = '● CONVERTING MP4...';

      if (typeof window.getFFmpeg !== 'function') {
        throw new Error('Existing FFmpeg loader was not found.');
      }

      const ffmpeg = await window.getFFmpeg();

      await ffmpeg.writeFile(
        'pro-input.webm',
        new Uint8Array(
          await new Blob(chunks, { type: mime }).arrayBuffer()
        )
      );

      const height = state.resolution;
      const width = Math.round(height * 9 / 16);

      const result = await ffmpeg.exec([
        '-i', 'pro-input.webm',
        '-vf', `scale=${width}:${height}:flags=fast_bilinear`,
        '-r', '24',
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', '27',
        '-threads', '1',
        '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart',
        ...(state.musicFile ? [] : ['-an']),
        'pro-output.mp4'
      ]);

      if (result !== 0) {
        throw new Error('FFmpeg MP4 conversion failed.');
      }

      const data = await ffmpeg.readFile('pro-output.mp4');

      if (!data || !data.length) {
        throw new Error('MP4 output is empty.');
      }

      const mp4Blob = new Blob([data], {
        type: 'video/mp4'
      });

      try {
        await ffmpeg.deleteFile('pro-input.webm');
        await ffmpeg.deleteFile('pro-output.mp4');
      } catch (error) {}

      const url = URL.createObjectURL(mp4Blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = 'ascii-face-pro-' +
        state.resolution + 'p.mp4';

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => URL.revokeObjectURL(url), 60000);

      if (typeof window.addMP4ShareButton === 'function') {
        // Existing share button is designed around the old
        // completedMP4 variable, so this custom export uses download.
      }

      if (status) status.textContent = '● PRO MP4 VIDEO READY';

    } catch (error) {
      if (status) {
        status.textContent = '● PRO VIDEO EXPORT FAILED';
      }

      alert('Video export failed: ' + error.message);

    } finally {
      if (animationFrame) cancelAnimationFrame(animationFrame);

      if (activeRecorder && activeRecorder.state === 'recording') {
        activeRecorder.stop();
      }

      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }

      if (audioElementLocal) {
        audioElementLocal.pause();
        audioElementLocal.src = '';
      }

      if (audioContextLocal) {
        await audioContextLocal.close().catch(() => {});
      }

      if (musicURL) URL.revokeObjectURL(musicURL);

      activeRecorder = null;
      saveVideo.disabled = false;
      saveVideo.textContent = '● CREATE VIDEO';
    }
  };

  // Keep the compare image updated when the original preview changes.
  const oldRenderPreview = window.renderPreview;

  if (typeof oldRenderPreview === 'function') {
    window.renderPreview = function() {
      oldRenderPreview();
      updateCompare();
    };
  }

  console.log('ASCII FACE STUDIO PRO FEATURES LOADED');
})();
/* TOP PRO FREE BANNER */
(() => {
  function addTopProBanner() {
    if (document.querySelector('.pro-top-banner')) return;

    const layout = document.querySelector('.layout');
    if (!layout) return;

    const banner = document.createElement('section');
    banner.className = 'pro-top-banner';

    banner.innerHTML = `
      <h2>WANT MORE FEATURES?</h2>
      <p>Unlock all 8 premium creative tools — completely free.</p>
      <button type="button">PRO FOR FREE — CLICK HERE</button>
    `;

    layout.parentNode.insertBefore(banner, layout);

    banner.querySelector('button').addEventListener('click', () => {
      const panel = document.querySelector('.pro-panel');
      if (panel) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addTopProBanner);
  } else {
    addTopProBanner();
  }
})();
