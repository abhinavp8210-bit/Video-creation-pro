const $ = id => document.getElementById(id);
const file = $('file');
const canvas = $('output');
const ctx = canvas.getContext('2d', {alpha:false});
const stage = $('stage');

let img = null;
let filename = 'portrait';
let anim = null;
let recorder = null;
let chunks = [];
let editorTimer = null;

const charsets = {
  dense: '@#%X$*+=-: .',
  classic: ' .:-=+*#%@',
  binary: '01010110',
  blocks: '█▓▒░ ',
  matrix: 'アイウエオ0123'
};

const params = ['density','contrast','sharp','brightness'];

function values() {
  $('densityOut').textContent = $('density').value;
  $('contrastOut').textContent = Number($('contrast').value).toFixed(2);
  $('sharpOut').textContent = Number($('sharp').value).toFixed(2);
  $('brightOut').textContent = Number($('brightness').value).toFixed(2);
}

params.forEach(id => $(id).addEventListener('input', () => {
  values();
  if (img) render(false);
}));

$('chars').addEventListener('change', () => {
  if (img) render(false);
});

$('choose').onclick = () => file.click();

file.onchange = e => {
  if (e.target.files[0]) load(e.target.files[0]);
};

function load(f) {
  if (!f.type.startsWith('image/')) return;

  filename = f.name.replace(/\.[^.]+$/, '');
  const u = URL.createObjectURL(f);
  const im = new Image();

  im.onload = () => {
    img = im;
    $('empty').style.display = 'none';
    canvas.style.display = 'block';
    $('savePng').disabled = false;
    $('saveVideo').disabled = false;
    render(true);
    URL.revokeObjectURL(u);
  };

  im.onerror = () => alert('Could not read this image. Try JPG or PNG.');
  im.src = u;
}

['dragover','dragenter'].forEach(ev =>
  stage.addEventListener(ev, e => {
    e.preventDefault();
    stage.style.outline = '1px solid #a5eeea';
  })
);

['dragleave','drop'].forEach(ev =>
  stage.addEventListener(ev, e => {
    e.preventDefault();
    stage.style.outline = 'none';
  })
);

stage.addEventListener('drop', e => {
  if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0]);
});

function renderFrame(progress = 1) {
  if (!img) return;

  const W = 1080, H = 1920;
  const cols = Number($('density').value);
  const rows = Math.round(cols * H / W);
  const cw = W / cols, ch = H / rows;

  const tmp = document.createElement('canvas');
  tmp.width = cols;
  tmp.height = rows;

  const t = tmp.getContext('2d', {willReadFrequently:true});

  t.fillStyle = '#080a10';
  t.fillRect(0, 0, cols, rows);

  const s = Math.min(cols / img.width, rows / img.height);
  const dw = img.width * s;
  const dh = img.height * s;

  t.drawImage(img, (cols-dw)/2, (rows-dh)/2, dw, dh);

  const data = t.getImageData(0,0,cols,rows).data;
  const chars = charsets[$('chars').value];
  const contrast = +$('contrast').value;
  const bright = +$('brightness').value;
  const sharp = +$('sharp').value;

  ctx.fillStyle = '#03040a';
  ctx.fillRect(0,0,W,H);

  const font = Math.max(7, Math.floor(ch*1.55));
  ctx.font = `${font}px "DM Mono",monospace`;
  ctx.textBaseline = 'top';

  const lumAt = (x,y) => {
    x = Math.max(0,Math.min(cols-1,x));
    y = Math.max(0,Math.min(rows-1,y));
    let i = (y*cols+x)*4;
    return (.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])/255;
  };

  for (let y=0; y<rows; y++) {
    if (y/rows > progress) continue;

    for (let x=0; x<cols; x++) {
      let l = lumAt(x,y);

      let edge =
        Math.abs(lumAt(x+1,y)-lumAt(x-1,y)) +
        Math.abs(lumAt(x,y+1)-lumAt(x,y-1));

      l = Math.max(0,Math.min(1,
        ((l-.5)*contrast+.5)*bright + edge*sharp*.28
      ));

      let idx = Math.min(
        chars.length-1,
        Math.floor((1-l)*(chars.length-1))
      );

      let chv = chars[idx];
      if (chv === ' ') continue;

      const alpha = .48+l*.52;
      ctx.globalAlpha = alpha;

      const tone = Math.round(135+l*120);
      ctx.fillStyle = `rgb(${tone},${Math.min(255,tone+3)},${Math.min(255,tone+12)})`;

      ctx.fillText(chv,x*cw,y*ch);
    }
  }

  ctx.globalAlpha = 1;
}

function render(animated = true) {
  if (!img) return;
  if (anim) cancelAnimationFrame(anim);

  $('status').textContent = '● RENDERING';
  stage.classList.toggle('scanning',animated);

  if (!animated) {
    renderFrame(1);
    stage.classList.remove('scanning');
    $('status').textContent = '● RENDER COMPLETE';
    return;
  }

  const start = performance.now();
  const duration = 2600;

  function step(now) {
    let p = Math.min(1,(now-start)/duration);
    renderFrame(1-Math.pow(1-p,2.1));

    if (p<1) {
      anim = requestAnimationFrame(step);
    } else {
      stage.classList.remove('scanning');
      $('status').textContent = '● RENDER COMPLETE';
    }
  }

  anim = requestAnimationFrame(step);
}

$('render').onclick = () => render(true);

$('reset').onclick = () => {
  $('density').value = 112;
  $('contrast').value = 1.45;
  $('sharp').value = .65;
  $('brightness').value = 1;
  $('chars').value = 'dense';
  $('animation').checked = true;
  values();
  if (img) render(false);
};

$('savePng').onclick = () => {
  if (!img) return;
  renderFrame(1);

  const a = document.createElement('a');
  a.download = filename+'-ascii-portrait-1080x1920.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
};

const editorLines = [
 ' import cv2',
 ' import numpy as np',
 '',
 ' # -------- SETTINGS --------',
 ' VIDEO = "your_video.mp4"',
 ' COLS = 180',
 ' FONT_SIZE = 10',
 ' ROWS = 24',
 ' RAMP = "@#%X*+=-:."',
 ' HIDE_BLACKOUTS = True',
 '',
 ' def find_bright(path):',
 '     cap = cv2.VideoCapture(path)',
 '     raw, bright = [], []',
 '     while True:',
 '         ok, f = cap.read()',
 '         if not ok: break',
 '         g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)',
 '         bright.append(g.mean())',
 '         small = cv2.resize(g, (COLS, ROWS))',
 '         raw.append(small.astype(np.float32))',
 '',
 ' # one fixed contrast range for the whole video',
 ' dark = np.array(bright) < np.median(bright) * 0.4',
 ' good = np.stack([r for r,d in zip(raw,dark) if not d])',
 ' lo, hi = np.percentile(good, 2), np.percentile(good, 98)',
 '',
 ' frames, last = [], None',
 ' for g, is_dark in zip(raw, dark):',
 '     if HIDE_BLACKOUTS and is_dark:',
 '         frames.append(" " * COLS)',
 '         continue',
 '     frame = normalize(g, lo, hi)',
 '     frames.append(to_ascii(frame, RAMP))',
 '',
 ' # preserve eye and face details across every frame',
 ' export_video(frames, fps=30, quality="high")'
];

const editorCode = document.getElementById('editorCode');
const editorGutter = document.getElementById('editorGutter');

function paintEditor(count) {
  const visible = editorLines.slice(0,count);

  const esc = s => s.replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;');

  editorCode.innerHTML = visible.map(line => {
    let safe = esc(line);

    safe = safe.replace(/(#.*)$/g,'<span class="cm">$1</span>')
      .replace(/\b(import|from|while|True|if|not|def|for|in|continue)\b/g,'<span class="kw">$1</span>')
      .replace(/\b(cv2\.[A-Za-z_]+|np\.[A-Za-z_]+|normalize|to_ascii|export_video)\b/g,'<span class="fn">$1</span>')
      .replace(/("[^"]*")/g,'<span class="str">$1</span>')
      .replace(/\b(180|24|10|30|2|98|0\.4)\b/g,'<span class="num">$1</span>');

    return safe;
  }).join('\n')+'<span class="editor-cursor">▍</span>';

  editorGutter.innerHTML = visible.map((_,i) =>
    String(i+1).padStart(2,'0')
  ).join('<br>');
}

function startEditorTyping(totalDuration = 12000) {
  if (editorTimer) clearInterval(editorTimer);

  let n = 0;
  paintEditor(0);

  const interval = Math.max(80,totalDuration/editorLines.length);

  editorTimer = setInterval(() => {
    n = Math.min(editorLines.length,n+1);
    paintEditor(n);

    if (n>=editorLines.length) clearInterval(editorTimer);
  },interval);
}

$('saveVideo').onclick = () => {
  if (!img) return;

  if (!canvas.captureStream || !window.MediaRecorder) {
    alert('Video export is not supported in this browser. Please try Chrome.');
    return;
  }

  if (recorder?.state === 'recording') {
    recorder.stop();
    return;
  }

  const stream = canvas.captureStream(24);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';

  chunks = [];

  recorder = new MediaRecorder(stream,{
    mimeType:mime,
    videoBitsPerSecond:12000000
  });

  recorder.ondataavailable = e => {
    if (e.data.size) chunks.push(e.data);
  };

  recorder.onstop = () => {
    if (editorTimer) clearInterval(editorTimer);

    const blob = new Blob(chunks,{type:'video/webm'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = filename+'-ascii-formation.webm';
    a.click();

    setTimeout(() => URL.revokeObjectURL(url),1500);

    $('saveVideo').textContent = '● CREATE VIDEO';
    $('status').textContent = '● VIDEO EXPORTED';
  };

  recorder.start();
  $('saveVideo').textContent = '■ STOP VIDEO';
  $('status').textContent = '● RECORDING';

  const start = performance.now();
  const duration = 23100;

  startEditorTyping(duration);

  function frame(now) {
    if (recorder.state !== 'recording') return;

    let p = Math.min(1,(now-start)/duration);
    renderFrame(1-Math.pow(1-p,2.1));

    if (p<1) {
      requestAnimationFrame(frame);
    } else if (recorder.state === 'recording') {
      recorder.stop();
    }
  }

  requestAnimationFrame(frame);
};

values();
startEditorTyping();
