
(() => {
"use strict";

const $ = (id) => document.getElementById(id);

const canvas = $("output");
if (!canvas) {
  console.error("Canvas #output nahi mila.");
  return;
}

const ctx = canvas.getContext("2d");

canvas.width = 1080;
canvas.height = 1920;

const W = 1080;
const H = 1920;
const FACE_H = 1030;
const EDITOR_Y = 1030;

let image = new Image();
let cells = [];
let formationOrder = [];
let animationFrame = null;
let recording = false;
let hasImage = false;

const settings = {
  contrast: 1.45,
  brightness: 1,
  sharpness: 0.65,
  density: 112,
  chars: "@#%X$*+=-:."
};

const charSets = {
  dense: "@#%X$*+=-:.",
  classic: " .:-=+*#%@",
  binary: "01010110",
  blocks: "█▓▒░ ",
  matrix: "アイウエオ0123"
};

const codeLines = [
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
  "    chars = '@#%X$*+=-:.'",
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

function setStatus(message) {
  const status = $("status");
  if (status) status.textContent = message;
}

function updateOutputs() {
  const density = $("density");
  const contrast = $("contrast");
  const sharp = $("sharp");
  const brightness = $("brightness");

  if (density) {
    settings.density = Number(density.value);
    $("densityOut").textContent = density.value;
  }

  if (contrast) {
    settings.contrast = Number(contrast.value);
    $("contrastOut").textContent = Number(contrast.value).toFixed(2);
  }

  if (sharp) {
    settings.sharpness = Number(sharp.value);
    $("sharpOut").textContent = Number(sharp.value).toFixed(2);
  }

  if (brightness) {
    settings.brightness = Number(brightness.value);
    $("brightOut").textContent = Number(brightness.value).toFixed(2);
  }

  const chars = $("chars");
  if (chars) {
    settings.chars = charSets[chars.value] || charSets.dense;
  }
}

function prepareFace() {
  if (!image.complete || !image.naturalWidth) return;

  const scale = Math.min(
    (W - 60) / image.width,
    (FACE_H - 60) / image.height
  );

  const iw = Math.max(1, Math.floor(image.width * scale));
  const ih = Math.max(1, Math.floor(image.height * scale));

  const temp = document.createElement("canvas");
  temp.width = iw;
  temp.height = ih;

  const tctx = temp.getContext("2d", {
    willReadFrequently: true
  });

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

  const palette = settings.chars;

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
        (gray / 255) * (palette.length - 1)
      );

      cells.push({
        x: offsetX + x * charW,
        y: offsetY + y * charH,
        char: palette[index],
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

  hasImage = true;

  const empty = $("empty");
  if (empty) empty.style.display = "none";

  const png = $("savePng");
  const video = $("saveVideo");

  if (png) png.disabled = false;
  if (video) video.disabled = false;

  setStatus("● IMAGE READY");

  renderComposite(1, 22);
}

function drawFace(progress = 1) {
  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, W, FACE_H);

  if (!hasImage) return;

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
  ctx.fillText("ascii_eyes.py", 240, y + 42);

  ctx.fillStyle = "#858585";
  ctx.fillRect(0, y + 65, 75, H - y - 65);

  const visible = Math.min(
    codeLines.length,
    Math.floor(seconds * 1.1) + 1
  );

  let lineY = y + 115;

  ctx.font = "24px monospace";

  for (let i = 0; i < visible; i++) {
    ctx.fillStyle = "#858585";
    ctx.fillText(String(i + 1).padStart(2, "0"), 18, lineY);

    const line = codeLines[i];

    if (
      line.includes("def ") ||
      line.includes("for ") ||
      line.includes("return")
    ) {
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

  if (!hasImage) return;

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
  if (!file || !file.type.startsWith("image/")) {
    setStatus("● PLEASE SELECT AN IMAGE");
    return;
  }

  const url = URL.createObjectURL(file);

  image.onload = () => {
    updateOutputs();
    prepareFace();

    const animation = $("animation");

    if (animation && animation.checked) {
      animateFormation();
    } else {
      renderComposite(1, 22);
    }

    URL.revokeObjectURL(url);
  };

  image.onerror = () => {
    URL.revokeObjectURL(url);
    setStatus("● PHOTO COULD NOT LOAD");
    alert("Photo load nahi hui. Dusri image try karo.");
  };

  image.src = url;
}

function downloadPNG() {
  if (!hasImage) return;

  renderComposite(1, 22);

  const link = document.createElement("a");
  link.download = "ascii-face.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}

async function downloadVideo() {
  if (!hasImage || recording) return;

  if (!canvas.captureStream || !window.MediaRecorder) {
    alert("Is browser mein video recording supported nahi hai.");
    return;
  }

  const stream = canvas.captureStream(30);

  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
    ? "video/webm;codecs=vp9"
    : "video/webm";

  let recorder;

  try {
    recorder = new MediaRecorder(stream, { mimeType: mime });
  } catch (error) {
    stream.getTracks().forEach(track => track.stop());
    alert("Video recorder start nahi ho paya.");
    return;
  }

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

    stream.getTracks().forEach(track => track.stop());
    recording = false;

    const button = $("saveVideo");
    if (button) {
      button.disabled = false;
      button.textContent = "● CREATE VIDEO";
    }

    setStatus("● VIDEO READY");
  };

  recording = true;

  const button = $("saveVideo");
  if (button) {
    button.disabled = true;
    button.textContent = "RECORDING...";
  }

  setStatus("● RECORDING VIDEO");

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
    }
  }

  requestAnimationFrame(recordFrame);
}

// Upload input: HTML ID is "file"
const photoInput = $("file");

function openPhotoPicker() {
  if (photoInput) photoInput.click();
}

const chooseButton = $("choose");

if (chooseButton) {
  chooseButton.addEventListener("click", openPhotoPicker);
}

if (photoInput) {
  photoInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadPhoto(file);
  });
}

// Drag and drop
const stage = $("stage");

if (stage) {
  stage.addEventListener("dragover", (e) => {
    e.preventDefault();
  });

  stage.addEventListener("drop", (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) loadPhoto(file);
  });
}

// Render button
const renderButton = $("render");

if (renderButton) {
  renderButton.addEventListener("click", () => {
    if (!hasImage) {
      openPhotoPicker();
      return;
    }

    updateOutputs();
    prepareFace();

    const animation = $("animation");

    if (animation && animation.checked) {
      animateFormation();
    } else {
      renderComposite(1, 22);
    }
  });
}

// Reset button
const resetButton = $("reset");

if (resetButton) {
  resetButton.addEventListener("click", () => {
    if ($("density")) $("density").value = 112;
    if ($("contrast")) $("contrast").value = 1.45;
    if ($("sharp")) $("sharp").value = 0.65;
    if ($("brightness")) $("brightness").value = 1;
    if ($("chars")) $("chars").value = "dense";
    if ($("animation")) $("animation").checked = true;

    updateOutputs();

    if (hasImage) {
      prepareFace();
      animateFormation();
    }
  });
}

// Sliders and character controls
["density", "contrast", "sharp", "brightness", "chars"].forEach(id => {
  const element = $(id);

  if (element) {
    element.addEventListener("input", () => {
      updateOutputs();
    });

    element.addEventListener("change", () => {
      if (hasImage) {
        prepareFace();
        renderComposite(1, 22);
      }
    });
  }
});

// PNG export
const pngButton = $("savePng");

if (pngButton) {
  pngButton.addEventListener("click", downloadPNG);
}

// Video export
const videoButton = $("saveVideo");

if (videoButton) {
  videoButton.addEventListener("click", downloadVideo);
}

// Editor typing display
function updateEditor() {
  const editor = $("editorCode");
  const gutter = $("editorGutter");

  if (!editor || !gutter) return;

  editor.textContent = codeLines.join("\n");

  gutter.innerHTML = codeLines
    .map((_, i) => String(i + 1).padStart(2, "0"))
    .join("<br>");
}

updateOutputs();
updateEditor();
renderComposite(0, 0);

})();
