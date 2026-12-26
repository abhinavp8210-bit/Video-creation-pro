
const $ = id => document.getElementById(id);

const file = $('file');
const canvas = $('output');
const ctx = canvas.getContext('2d');

let img = null;
let filename = 'ascii-face';
let recorder = null;
let recording = false;
let animationId = null;
let completedMP4 = null;

const W = 1080;
const H = 1920;
const FACE_H = 1030;
const CODE_TOP = 1033;

canvas.width = W;
canvas.height = H;

const chars = '@#%X$*+=-:. ';

const editorLines = [
'import cv2',
'import numpy as np',
'',
'# ASCII FACE VIDEO GENERATOR',
'VIDEO = "portrait.mp4"',
'COLS = 190',
'ROWS = 180',
'RAMP = "@#%X$*+=-:."',
'',
'def process_face(frame):',
'    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)',
'    gray = cv2.equalizeHist(gray)',
'    small = cv2.resize(gray, (COLS, ROWS))',
'    return small',
'',
'def convert_to_ascii(image):',
'    output = ""',
'    for row in image:',
'        for pixel in row:',
'            index = int(pixel / 255 * (len(RAMP)-1))',
'            output += RAMP[index]',
'        output += "\\n"',
'    return output',
'',
'# preserve facial details and eyes',
'cap = cv2.VideoCapture(VIDEO)',
'frames = []',
'while True:',
'    ok, frame = cap.read()',
'    if not ok:',
'        break',
'    gray = process_face(frame)',
'    frames.append(convert_to_ascii(gray))',
'',
'# render face and code together',
'export_video(frames, fps=30)',
'print("VIDEO COMPLETE")'
];

function setStatus(message) {
  const el = $('status');
  if (el) el.textContent = message;
}

function loadImage(f) {
  if (!f || !f.type.startsWith('image/')) {
    alert('Please select a JPG or PNG photo.');
    return;
  }

  filename = f.name.replace(/\.[^.]+$/, '');
  completedMP4 = null;

  const url = URL.createObjectURL(f);
  const image = new Image();

  image.onload = () => {
    img = image;
    $('empty').style.display = 'none';
    canvas.style.display = 'block';
    $('savePng').disabled = false;
    $('saveVideo').disabled = false;

    const oldShare = $('shareVideo');
    if (oldShare) oldShare.remove();

    renderPreview();
    URL.revokeObjectURL(url);
  };

  image.onerror = () => {
    alert('Photo could not be opened. Try another photo.');
    URL.revokeObjectURL(url);
  };

  image.src = url;
}

$('choose').onclick = () => file.click();

file.onchange = e => {
  loadImage(e.target.files[0]);
};

// FACE FIX: COMPLETE PHOTO FITS INSIDE FRAME.
// No center crop. No forehead, eyes, chin cropping.
function drawFaceASCII(target, progress = 1) {
  if (!img) return;

  const cols = Math.max(140, Number($('density').value) || 180);
  const rows = Math.round(cols * FACE_H / W);

  const temp = document.createElement('canvas');
  temp.width = cols;
  temp.height = rows;

  const tc = temp.getContext('2d', {
    willReadFrequently: true
  });

  // Original dark background
  tc.fillStyle = '#03040a';
  tc.fillRect(0, 0, cols, rows);

  // Fit the complete uploaded image without cropping.
  const scale = Math.min(
    cols / img.width,
    rows / img.height
  );

  const drawW = img.width * scale;
  const drawH = img.height * scale;

  const dx = (cols - drawW) / 2;
  const dy = (rows - drawH) / 2;

  tc.drawImage(img, dx, dy, drawW, drawH);

  const pixels = tc.getImageData(0, 0, cols, rows).data;

  const contrast = Number($('contrast').value || 1.45);
  const brightness = Number($('brightness').value || 1);
  const sharp = Number($('sharp').value || 0.65);

  target.fillStyle = '#03040a';
  target.fillRect(0, 0, W, FACE_H);

  const cellW = W / cols;
  const cellH = FACE_H / rows;
  const fontSize = Math.max(8, Math.floor(cellH * 1.25));

  target.font = `${fontSize}px monospace`;
  target.textBaseline = 'top';

  function light(x, y) {
    x = Math.max(0, Math.min(cols - 1, x));
    y = Math.max(0, Math.min(rows - 1, y));

    const i = (y * cols + x) * 4;

    return (
      pixels[i] * 0.2126 +
      pixels[i + 1] * 0.7152 +
      pixels[i + 2] * 0.0722
    ) / 255;
  }

  for (let y = 0; y < rows; y++) {
    if (y / rows > progress) continue;

    for (let x = 0; x < cols; x++) {
      let l = light(x, y);

      const edge =
        Math.abs(light(x + 1, y) - light(x - 1, y)) +
        Math.abs(light(x, y + 1) - light(x, y - 1));

      l = Math.max(0, Math.min(1,
        ((l - 0.5) * contrast + 0.5) * brightness +
        edge * sharp * 0.16
      ));

      const index = Math.min(
        chars.length - 1,
        Math.floor((1 - l) * (chars.length - 1))
      );

      const ch = chars[index];

      if (ch === ' ') continue;

      const tone = Math.round(145 + l * 110);

      target.globalAlpha = 0.7 + l * 0.3;
      target.fillStyle =
        `rgb(${tone},${tone},${Math.min(255, tone + 8)})`;

      target.fillText(ch, x * cellW, y * cellH);
    }
  }

  target.globalAlpha = 1;
}

function drawCode(target, progress = 1) {
  target.fillStyle = '#1e1e1e';
  target.fillRect(0, CODE_TOP, W, H - CODE_TOP);

  // VS Code title bar
  target.fillStyle = '#252526';
  target.fillRect(0, CODE_TOP, W, 55);

  const dots = [
    ['#ff6058', 30],
    ['#ffbd2e', 65],
    ['#28c840', 100]
  ];

  dots.forEach(([color, x]) => {
    target.fillStyle = color;
    target.beginPath();
    target.arc(x, CODE_TOP + 27, 10, 0, Math.PI * 2);
    target.fill();
  });

  target.fillStyle = '#d4d4d4';
  target.font = '22px Arial';
  target.fillText(
    'ascii_eyes.py — Visual Studio Code',
    340,
    CODE_TOP + 35
  );

  // File tab
  target.fillStyle = '#1e1e1e';
  target.fillRect(0, CODE_TOP + 55, W, 48);

  target.fillStyle = '#d4d4d4';
  target.font = '19px monospace';
  target.fillText('▣  ascii_eyes.py   ●', 30, CODE_TOP + 86);

  // Code typing
  const count = Math.floor(editorLines.length * progress);
  const lineHeight = 27;
  const startY = CODE_TOP + 130;
  const maxLines = Math.floor((H - startY - 45) / lineHeight);

  target.font = '18px monospace';
  target.textBaseline = 'top';

  editorLines.slice(0, Math.min(count, maxLines)).forEach((line, i) => {
    const y = startY + i * lineHeight;

    target.fillStyle = '#858585';
    target.fillText(String(i + 1), 35, y);

    target.fillStyle = line.trim().startsWith('#')
      ? '#6a9955'
      : line.includes('def ')
      ? '#dcdcaa'
      : line.includes('import')
      ? '#c586c0'
      : '#9cdcfe';

    target.fillText(line, 95, y);
  });

  target.fillStyle = '#007acc';
  target.fillRect(0, H - 35, W, 35);

  target.fillStyle = '#ffffff';
  target.font = '16px monospace';
  target.fillText(
    'Python  |  UTF-8  |  ASCII FACE STUDIO',
    25,
    H - 27
  );
}

function renderComposite(progress = 1) {
  ctx.fillStyle = '#050609';
  ctx.fillRect(0, 0, W, H);

  drawFaceASCII(ctx, progress);

  ctx.fillStyle = '#343943';
  ctx.fillRect(0, FACE_H, W, 3);

  drawCode(ctx, progress);
}

function renderPreview() {
  if (!img) return;

  renderComposite(1);
  setStatus('● RENDER COMPLETE');
}

$('render').onclick = () => {
  if (!img) return;

  let start = null;
  const duration = 2600;

  if (animationId) cancelAnimationFrame(animationId);

  function step(now) {
    if (!start) start = now;

    const p = Math.min(1, (now - start) / duration);

    renderComposite(1 - Math.pow(1 - p, 2));

    if (p < 1) {
      animationId = requestAnimationFrame(step);
    } else {
      setStatus('● RENDER COMPLETE');
    }
  }

  animationId = requestAnimationFrame(step);
};

// PNG export
$('savePng').onclick = () => {
  if (!img) return;

  renderPreview();

  const a = document.createElement('a');
  a.download = filename + '-ascii-face.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
};

// =====================================
// MP4 CONVERSION ENGINE
// =====================================

let ffmpegInstance = null;
let ffmpegLoading = null;

async function getFFmpeg() {
  if (ffmpegInstance) return ffmpegInstance;
  if (ffmpegLoading) return ffmpegLoading;

  ffmpegLoading = (async () => {
    setStatus('● LOADING MP4 ENGINE...');

    const { FFmpeg } = await import(
      'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.10/dist/esm/index.js'
    );

    const { toBlobURL } = await import(
      'https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js'
    );

    const baseURL =
      'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';

    const ffmpeg = new FFmpeg();

    const workerURL = new URL(
      'ffmpeg/worker.js',
      document.baseURI
    ).href;

    await ffmpeg.load({
      classWorkerURL: workerURL,

      coreURL: await toBlobURL(
        `${baseURL}/ffmpeg-core.js`,
        'text/javascript'
      ),

      wasmURL: await toBlobURL(
        `${baseURL}/ffmpeg-core.wasm`,
        'application/wasm'
      )
    });

    ffmpeg.on('progress', ({ progress }) => {
      const percent = Math.max(
        0,
        Math.min(100, Math.round(progress * 100))
      );

      setStatus('● MP4 CONVERTING ' + percent + '%');
    });

    ffmpegInstance = ffmpeg;
    return ffmpeg;
  })();

  try {
    return await ffmpegLoading;
  } catch (error) {
    ffmpegLoading = null;
    throw error;
  }
}

async function convertToMP4(webmBlob) {
  const ffmpeg = await getFFmpeg();

  setStatus('● PREPARING VIDEO...');

  await ffmpeg.writeFile(
    'input.webm',
    new Uint8Array(await webmBlob.arrayBuffer())
  );

  setStatus('● CONVERTING TO MP4...');

  const result = await ffmpeg.exec([
    '-i', 'input.webm',
    '-vf', 'scale=720:1280:flags=fast_bilinear',
    '-r', '24',
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '27',
    '-threads', '1',
    '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart',
    '-an',
    'output.mp4'
  ]);

  if (result !== 0) {
    throw new Error('MP4 conversion failed. FFmpeg exit code: ' + result);
  }

  const data = await ffmpeg.readFile('output.mp4');

  if (!data || data.length === 0) {
    throw new Error('MP4 file is empty.');
  }

  const mp4Blob = new Blob([data], {
    type: 'video/mp4'
  });

  try {
    await ffmpeg.deleteFile('input.webm');
    await ffmpeg.deleteFile('output.mp4');
  } catch (e) {}

  return mp4Blob;
}

// =====================================
// MP4 SHARE BUTTON
// =====================================

function addMP4ShareButton() {
  let btn = $('shareVideo');

  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'shareVideo';
    btn.textContent = '↗ SHARE MP4';

    $('saveVideo').parentNode.appendChild(btn);
  }

  btn.disabled = false;

  btn.onclick = async () => {
    if (!completedMP4) {
      alert('Create your MP4 video first.');
      return;
    }

    const shareFile = new File(
      [completedMP4],
      filename + '-FULL-VIDEO.mp4',
      { type: 'video/mp4' }
    );

    try {
      if (
        navigator.share &&
        navigator.canShare &&
        navigator.canShare({ files: [shareFile] })
      ) {
        await navigator.share({
          files: [shareFile],
          title: 'ASCII FACE VIDEO'
        });
      } else {
        alert(
          'Direct sharing is not supported. ' +
          'Please use the downloaded MP4 from Gallery.'
        );
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        alert('Sharing failed: ' + error.message);
      }
    }
  };
}

// =====================================
// VIDEO EXPORT + MP4 CONVERSION
// =====================================

$('saveVideo').onclick = async () => {
  if (!img) {
    alert('Upload your face photo first.');
    return;
  }

  if (recording) return;

  if (!canvas.captureStream || !window.MediaRecorder) {
    alert('Video recording is not supported. Open Google Chrome.');
    return;
  }

  const stream = canvas.captureStream(24);

  const mimeTypes = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];

  const mime = mimeTypes.find(type =>
    MediaRecorder.isTypeSupported(type)
  );

  if (!mime) {
    alert('This browser does not support video recording.');
    stream.getTracks().forEach(track => track.stop());
    return;
  }

  const chunks = [];

  try {
    recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: 4000000
    });

    recorder.ondataavailable = event => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    recorder.onstop = async () => {
      recording = false;

      stream.getTracks().forEach(track => track.stop());

      if (!chunks.length) {
        setStatus('● VIDEO FAILED');
        $('saveVideo').disabled = false;
        $('saveVideo').textContent = '● CREATE VIDEO';
        alert('Video recording failed.');
        return;
      }

      try {
        setStatus('● CONVERTING TO MP4...');
        $('saveVideo').textContent = '● CONVERTING...';

        const webmBlob = new Blob(chunks, { type: mime });

        completedMP4 = await convertToMP4(webmBlob);

        const url = URL.createObjectURL(completedMP4);

        const a = document.createElement('a');
        a.href = url;
        a.download = filename + '-FULL-VIDEO.mp4';

        document.body.appendChild(a);
        a.click();
        a.remove();

        setTimeout(() => URL.revokeObjectURL(url), 60000);

        addMP4ShareButton();

        setStatus('● MP4 VIDEO READY');

      } catch (error) {
        completedMP4 = null;
        setStatus('● MP4 CONVERSION FAILED');

        alert(
          'MP4 conversion failed: ' + error.message +
          '\nPlease check your internet connection and try again.'
        );
      }

      $('saveVideo').disabled = false;
      $('saveVideo').textContent = '● CREATE VIDEO';
    };

    recorder.onerror = () => {
      recording = false;
      stream.getTracks().forEach(track => track.stop());

      $('saveVideo').disabled = false;
      $('saveVideo').textContent = '● CREATE VIDEO';

      setStatus('● RECORDING ERROR');
      alert('Recording failed. Please try Chrome.');
    };

    recording = true;
    completedMP4 = null;

    $('saveVideo').disabled = true;
    $('saveVideo').textContent = '● RECORDING...';

    setStatus('● RECORDING FACE + CODE');

    recorder.start(500);

    const duration = 23100;
    let start = null;

    function recordFrame(now) {
      if (!recording) return;

      if (start === null) start = now;

      const progress = Math.min(1, (now - start) / duration);

      renderComposite(1 - Math.pow(1 - progress, 2));

      if (progress < 1 && recording) {
        requestAnimationFrame(recordFrame);
      } else if (recording) {
        setStatus('● FINISHING VIDEO...');
        recorder.stop();
      }
    }

    requestAnimationFrame(recordFrame);

  } catch (error) {
    recording = false;
    stream.getTracks().forEach(track => track.stop());

    $('saveVideo').disabled = false;
    $('saveVideo').textContent = '● CREATE VIDEO';

    alert('Video recording error: ' + error.message);
  }
};

// =====================================
// ORIGINAL CONTROLS — UNCHANGED
// =====================================

['density', 'contrast', 'sharp', 'brightness'].forEach(id => {
  const control = $(id);
  if (!control) return;

  control.addEventListener('input', () => {
    const output = $(id + 'Out');
    if (output) output.textContent = control.value;

    if (img && !recording) renderPreview();
  });
});

$('reset').onclick = () => {
  $('density').value = 180;
  $('contrast').value = 1.45;
  $('sharp').value = 0.65;
  $('brightness').value = 1;

  ['density', 'contrast', 'sharp', 'brightness'].forEach(id => {
    const output = $(id + 'Out');
    if (output) output.textContent = $(id).value;
  });

  if (img) renderPreview();
};

if ($('chars')) {
  $('chars').addEventListener('change', () => {
    if (img) renderPreview();
  });
}

if ($('densityOut')) $('densityOut').textContent = $('density').value;
if ($('contrastOut')) $('contrastOut').textContent = $('contrast').value;
if ($('sharpOut')) $('sharpOut').textContent = $('sharp').value;
if ($('brightOut')) $('brightOut').textContent = $('brightness').value;
