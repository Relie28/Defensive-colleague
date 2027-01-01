import { getElement } from "../utils/html.js";

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The selected photo could not be opened."));
    image.src = url;
  });
}

export function mountPhotoEditor({ state, onChange, onToast }) {
  const canvas = getElement("crop");
  const context = canvas.getContext("2d");
  const fileInput = getElement("file");
  const zoomInput = getElement("zoom");
  let sourceImage = null;
  let zoom = 1;
  let offsetX = 0.5;
  let offsetY = 0.5;
  let dragPosition = null;
  let animationFrame = 0;

  function drawCrop() {
    context.fillStyle = "#f3f3f3";
    context.fillRect(0, 0, 760, 950);
    getElement("zoomrow").hidden = !sourceImage;
    canvas.classList.toggle("on", Boolean(sourceImage));
    getElement("pick").textContent = sourceImage
      ? "Change photo"
      : "Choose photo";

    if (!sourceImage) {
      context.fillStyle = "#8a8a8a";
      context.beginPath();
      context.arc(380, 360, 120, 0, 7);
      context.fill();
      context.beginPath();
      context.ellipse(380, 740, 220, 210, 0, Math.PI, 0);
      context.fill();
      return;
    }

    const scale = Math.max(
      760 / sourceImage.naturalWidth,
      950 / sourceImage.naturalHeight,
    ) * zoom;
    const width = sourceImage.naturalWidth * scale;
    const height = sourceImage.naturalHeight * scale;

    context.imageSmoothingQuality = "high";
    context.drawImage(
      sourceImage,
      -(width - 760) * offsetX,
      -(height - 950) * offsetY,
      width,
      height,
    );
  }

  function updateCrop() {
    cancelAnimationFrame(animationFrame);
    animationFrame = requestAnimationFrame(() => {
      drawCrop();
      state.photo = sourceImage ? canvas.toDataURL("image/jpeg", 0.88) : "";
      state.photoId = "";
      onChange();
    });
  }

  function pan(deltaX, deltaY) {
    if (!sourceImage) {
      return;
    }

    const scale = Math.max(
      760 / sourceImage.naturalWidth,
      950 / sourceImage.naturalHeight,
    ) * zoom;
    const overflowX = sourceImage.naturalWidth * scale - 760;
    const overflowY = sourceImage.naturalHeight * scale - 950;
    const clamp = (value) => Math.min(1, Math.max(0, value));

    if (overflowX > 1) {
      offsetX = clamp(offsetX - deltaX / overflowX);
    }

    if (overflowY > 1) {
      offsetY = clamp(offsetY - deltaY / overflowY);
    }

    updateCrop();
  }

  getElement("pick").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    fileInput.value = "";

    if (!file) {
      return;
    }

    const url = URL.createObjectURL(file);

    try {
      sourceImage = await loadImage(url);
      zoom = 1;
      offsetX = 0.5;
      offsetY = 0.35;
      zoomInput.value = "1";
      state.photoOn = getElement("photoOn").checked = true;
      updateCrop();
    } catch (error) {
      onToast("That file couldn’t be opened. Try a JPG or PNG photo.");
      console.error(error);
    } finally {
      URL.revokeObjectURL(url);
    }
  });

  getElement("unpick").addEventListener("click", () => {
    sourceImage = null;
    updateCrop();
    getElement("pick").focus();
  });
  zoomInput.addEventListener("input", (event) => {
    event.stopPropagation();
    zoom = Number(event.target.value);
    updateCrop();
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (!sourceImage) {
      return;
    }

    dragPosition = [event.clientX, event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!dragPosition) {
      return;
    }

    const ratio = 760 / canvas.clientWidth;
    pan(
      (event.clientX - dragPosition[0]) * ratio,
      (event.clientY - dragPosition[1]) * ratio,
    );
    dragPosition = [event.clientX, event.clientY];
  });
  canvas.addEventListener("pointerup", () => {
    dragPosition = null;
  });
  canvas.addEventListener("pointercancel", () => {
    dragPosition = null;
  });
  canvas.addEventListener("keydown", (event) => {
    const movements = {
      ArrowLeft: [-20, 0],
      ArrowRight: [20, 0],
      ArrowUp: [0, -20],
      ArrowDown: [0, 20],
    };
    const movement = movements[event.key];

    if (movement && sourceImage) {
      event.preventDefault();
      pan(...movement);
    }
  });

  async function setPhoto(dataUrl) {
    sourceImage = null;
    zoom = 1;
    offsetX = offsetY = 0.5;
    zoomInput.value = "1";

    if (dataUrl) {
      sourceImage = await loadImage(dataUrl);
    }

    drawCrop();
  }

  drawCrop();

  return { drawCrop, setPhoto };
}
