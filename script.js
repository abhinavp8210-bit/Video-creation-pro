
const $ = (id) => document.getElementById(id);

const canvas = $("canvas");
const ctx = canvas.getContext("2d");

canvas.width = 1080;
canvas.height = 1920;

let image = new Image();
let cells = [];
let formationOrder = [];
let animationFrame = null;
let recording = false;

const W = canvas.width;
const H = canvas.height;
const FACE_H = 1030;
const EDITOR_Y = 1030;

const settings = {
  contrast: 1.45,
  brightness: 1,
  sharpness: 0.65,
  fontSize: 10,
  density: 180,
  color: "#ffffff"
};

const chars = "@%#*+=-:. ";

function prepareFace() {
  if (!image.complete || !image.naturalWidth) return;

  const scale = Math.min(
    (W - 60) / image.width,
    (FACE_H - 60) / image.height
  );

  const iw = Math.floor(image.width * scale);
  const ih = Math.floor(image.height * scale);

  const temp = document.createElement("canvas");
  temp.width = iw;
  temp.height = ih;

  const tctx = temp.getContext("2d");
  tctx.drawImage(image, 0, 0, iw, ih);

  const pixels = tctx.getImageData(0, 0, iw, ih).data;

  cells = [];

  const step = Math.max(3, Math.floor(iw / settings.density));
  const charW = step;
  const charH = step * 1.45;

  const cols = Math.floor(iw / step);
  const rows = Math.floor(ih / step);

  const offsetX = (W - cols * charW) / 2;
  const offsetY = (FACE_H - rows * charH) / 2;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = Math.min(iw - 1, x * step);
      const py = Math.min(ih - 1, y * step);

      const i = (py * iw + px) * 4;

      let gray =
        pixels[i] * 0.299 +
        pixels[i + 1] * 0.587 +
        pixels[i + 2] * 0.114;

      gray = (gray - 128) * settings.contrast + 128;
      gray *= settings.brightness;
      gray = Math.max(0, Math.min(255, gray));

      const index = Math.floor(
        (gray / 255) * (chars.length - 1)
      );

      cells.push({
        x: offsetX + x * charW,
        y: offsetY + y * charH,
        char: chars[index],
        brightness: gray
      });
    }
  }

  formationOrder = [...cells].sort((a, b) => {
    const ax = a.x - W / 2;
    const ay = a.y - FACE_H / 2;
    const bx = b.x - W / 2;
    const by = b.y - FACE_H / 2;

    return Math.hypot(ax, ay) - Math.hypot(bx, by);
  });

  renderComposite(formationOrder.length);
}

function drawFace(progress = 1) {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, W, FACE_H);

  ctx.font = `${Math.max(8, Math.floor(W / settings.density * 1.2))}px monospace`;
  ctx.textBaseline = "top";

  const count = Math.floor(formationOrder.length * progress);

  for (let i = 0; i < count; i++) {
    const c = formationOrder[i];

    const alpha = 0.45 + c.brightness / 510;
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillText(c.char, c.x, c.y);
  }
}

function drawCode(seconds = 0) {
  const y = EDITOR_Y;

  ctx.fillStyle = "#1e1e1e";
  ctx.fillRect(0, y, W, H - y);

  ctx.fillStyle = "#252526";
  ctx.fillRect(0, y, W, 65);

  ctx.fillStyle = "#cccccc";
  ctx.font = "26px Arial";
  ctx.fillText("●  ●  ●", 30, y + 42);

  ctx.fillStyle = "#ffffff";
  ctx.font = "27px Arial";
  ctx.fillText("main.py", 240, y + 42);

  ctx.fillStyle = "#858585";
  ctx.fillRect(0, y + 65, 75, H - y - 65);

  const lines = [
    "import cv2",
    "import numpy as np",
    "",
    "def create_ascii_face(image):",
    "    gray = cv2.cvtColor(",
    "        image, cv2.COLOR_BGR2GRAY",
    "    )",
    "",
    "    gray = cv2.equalizeHist(gray)",
    "    height, width = gray.shape",
    "",
    "    chars = '@%#*+=-:. '",
    "    output = []",
    "",
    "    for y in range(0, height, 6):",
    "        line = ''",
    "        for x in range(0, width, 4):",
    "            pixel = gray[y, x]",
    "            index = pixel * len(chars) // 256",
    "            line += chars[index]",
    "        output.append(line)",
    "",
    "    return '\\n'.join(output)",
    "",
    "print('ASCII Face Created!')"
  ];

  const visible = Math.min(
    lines.length,
    Math.floor(seconds * 1.1) + 1
  );

  let lineY = y + 115;

  ctx.font = "24px monospace";

  for (let i = 0; i < visible; i++) {
    ctx.fillStyle = "#858585";
    ctx.fillText(String(i + 1), 25, lineY);

    const line = lines[i];

    if (line.includes("def ") || line.includes("for ") || line.includes("return")) {
      ctx.fillStyle = "#c586c0";
    } else if (line.includes("import ")) {
      ctx.fillStyle = "#569cd6";
    } else if (line.includes("print")) {
      ctx.fillStyle = "#dcdcaa";
    } else if (line.includes("'")) {
      ctx.fillStyle = "#ce9178";
    } else {
      ctx.fillStyle = "#d4d4d4";
    }

    ctx.fillText(line, 100, lineY);
    lineY += 43;
  }

  ctx.fillStyle = "#007acc";
  ctx.fillRect(0, H - 48, W, 48);

  ctx.fillStyle = "#ffffff";
  ctx.font = "20px Arial";
  ctx.fillText("Python  |  UTF-8  |  Ln 24, Col 1", 25, H - 17);
}

function renderComposite(progress = 1, seconds = 22) {
  drawFace(progress);
  drawCode(seconds);
}

function animateFormation(duration = 5000) {
  cancelAnimationFrame(animationFrame);

  const start = performance.now();

  function frame(now) {
    const progress = Math.min(1, (now - start) / duration);

    renderComposite(progress, 22);

    if (progress < 1) {
      animationFrame = requestAnimationFrame(frame);
    }
  }

  animationFrame = requestAnimationFrame(frame);
}

function loadPhoto(file) {
  if (!file) return;

  const url = URL.createObjectURL(file);

  image.onload = () => {
    prepareFace();
    animateFormation();
    URL.revokeObjectURL(url);
  };

  image.src = url;
}

function downloadPNG() {
  const link = document.createElement("a");
  link.download = "ascii-face.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

async function downloadVideo() {
  if (recording) return;

  const stream = canvas.captureStream(30);

  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";

  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const chunks = [];

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = () => {
    const blob = new Blob(chunks, { type: "video/webm" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "ascii-face-video.webm";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 10000);
    recording = false;
  };

  recording = true;
  recorder.start();

  const start = performance.now();
  const duration = 23100;

  function recordFrame(now) {
    const elapsed = now - start;
    const progress = Math.min(1, elapsed / 5000);

    renderComposite(progress, elapsed / 1000);

    if (elapsed < duration) {
      requestAnimationFrame(recordFrame);
    } else {
      recorder.stop();
      stream.getTracks().forEach(track => track.stop());
    }
  }

  requestAnimationFrame(recordFrame);
}

// Connect website controls
const photoInput = $("photoInput");
if (photoInput) {
  photoInput.addEventListener("change", e => {
    loadPhoto(e.target.files[0]);
  });
}

const pngButton = $("downloadPNG");
if (pngButton) pngButton.addEventListener("click", downloadPNG);

const videoButton = $("downloadVideo");
if (videoButton) videoButton.addEventListener("click", downloadVideo);

const animateButton = $("animate");
if (animateButton) {
  animateButton.addEventListener("click", () => animateFormation());
}

renderComposite(0, 0);
