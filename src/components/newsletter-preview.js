import { escapeHtml, getElement } from "../utils/html.js";

function formatNumber(value) {
  return Number(value).toFixed(2);
}

function renderPhotoPlaceholder(operation) {
  const scale = operation.width / 180;
  const x = operation.x;
  const y = operation.y;

  return `
    <g transform="translate(${formatNumber(x)} ${formatNumber(y)}) scale(${scale.toFixed(4)})">
      <path d="M0 0h180v225H0z" fill="#fff"></path>
      <path
        d="M7 7h166v211H7z"
        fill="none"
        stroke="#111"
        stroke-width="1.6"
        stroke-dasharray="6 5"
      ></path>
      <circle cx="90" cy="78" r="25" fill="#111"></circle>
      <path d="M42 158C42 126 62 114 90 114S138 126 138 158Z" fill="#111"></path>
      <text
        x="90"
        y="192"
        text-anchor="middle"
        font-family="InterNews700"
        font-size="17"
        fill="#111"
      >Add photo here</text>
    </g>
  `;
}

function renderOperation(operation, state, hitAreas) {
  const { x, y, width, height } = operation;

  if (operation.type === "hit-area") {
    hitAreas.push(`
      <rect
        class="hit"
        x="${formatNumber(x)}"
        y="${formatNumber(y)}"
        width="${formatNumber(width)}"
        height="${formatNumber(height)}"
        data-field="${escapeHtml(operation.field)}"
      ></rect>
    `);
    return "";
  }

  if (operation.type === "rectangle") {
    return `
      <rect
        x="${formatNumber(x)}"
        y="${formatNumber(y)}"
        width="${formatNumber(width)}"
        height="${formatNumber(height)}"
        fill="${escapeHtml(operation.color)}"
      ></rect>
    `;
  }

  if (operation.type === "text") {
    const spacing = operation.letterSpacing
      ? ` letter-spacing="${operation.letterSpacing.toFixed(3)}"`
      : "";

    return `
      <text
        x="${formatNumber(x)}"
        y="${formatNumber(y)}"
        font-family="InterNews${operation.weight}"
        font-size="${formatNumber(operation.size)}"
        fill="${escapeHtml(operation.color)}"${spacing}
        style="white-space: pre"
      >${escapeHtml(operation.text)}</text>
    `;
  }

  if (state.photo) {
    return `
      <image
        x="${formatNumber(x)}"
        y="${formatNumber(y)}"
        width="${formatNumber(width)}"
        height="${formatNumber(height)}"
        href="${state.photo}"
        preserveAspectRatio="none"
      ></image>
    `;
  }

  return renderPhotoPlaceholder(operation);
}

export function mountNewsletterPreview({ state, fittedLayout, onEdit }) {
  const page = getElement("page");
  const fitMessage = getElement("fit");

  page.addEventListener("click", (event) => {
    const field = event.target.dataset?.field;

    if (field) {
      onEdit(field);
    }
  });

  function draw() {
    const { operations, overflow } = fittedLayout();
    const hitAreas = [];
    const pageShapes = operations
      .map((operation) => renderOperation(operation, state, hitAreas))
      .join("");

    page.innerHTML = `
      <svg viewBox="0 0 612 792" role="img" aria-label="Newsletter preview">
        ${pageShapes}
        ${hitAreas.join("")}
      </svg>
    `;

    state.over = overflow > 0;
    fitMessage.className = overflow > 0 ? "bad" : "";
    fitMessage.textContent =
      overflow > 0
        ? `The text is about ${Math.ceil(overflow / 14)} line${
            overflow > 14 ? "s" : ""
          } too long for one page. Shorten the story to fix it.`
        : `${matchMedia("(pointer: coarse)").matches ? "Tap" : "Click"} any part of the page to edit it`;
  }

  return { draw };
}
