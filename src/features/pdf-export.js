import { getFontBuffer, FONT_WEIGHTS } from "../services/fonts.js";
import { fillNamePlaceholder } from "../utils/newsletter-state.js";

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize),
    );
  }

  return btoa(binary);
}

function createFileName(state) {
  const parts = ["Defensive Colleague", state.name, state.month]
    .map((value) =>
      value
        .normalize("NFC")
        .replace(/[^\p{L}\p{N} _-]+/gu, "")
        .trim(),
    )
    .filter(Boolean);

  return `${parts.join(" ").replace(/\s+/g, "_")}.pdf`;
}

export async function createPdf({ state, fittedLayout, measureText }) {
  const JsPdf = window.jspdf?.jsPDF;

  if (!JsPdf) {
    throw Object.assign(new Error("jsPDF is not available."), { code: "lib" });
  }

  const pdf = new JsPdf({
    unit: "pt",
    format: "letter",
    compress: true,
  });
  const { operations } = fittedLayout();

  for (const weight of FONT_WEIGHTS) {
    const fontBuffer = await getFontBuffer(weight);
    pdf.addFileToVFS(`I${weight}.ttf`, toBase64(fontBuffer));
    pdf.addFont(`I${weight}.ttf`, `I${weight}`, "normal");
  }

  pdf.setProperties({
    title: `${fillNamePlaceholder(state.title, state)}${
      state.name.trim() ? ` - ${state.name.trim()}` : ""
    }`,
    author: fillNamePlaceholder(state.footR, state),
    subject: fillNamePlaceholder(state.head, state),
  });

  for (const operation of operations) {
    if (operation.type === "rectangle") {
      pdf.setFillColor(operation.color);
      pdf.rect(
        operation.x,
        operation.y,
        operation.width,
        operation.height,
        "F",
      );
      continue;
    }

    if (operation.type === "text") {
      if (!operation.text.trim()) {
        continue;
      }

      pdf.setFont(`I${operation.weight}`, "normal");
      pdf.setFontSize(operation.size);
      pdf.setTextColor(operation.color);
      pdf.text(operation.text, operation.x, operation.y, {
        charSpace: operation.letterSpacing || 0,
      });
      continue;
    }

    if (operation.type !== "image") {
      continue;
    }

    if (state.photo) {
      pdf.addImage(
        state.photo,
        "JPEG",
        operation.x,
        operation.y,
        operation.width,
        operation.height,
      );
      continue;
    }

    const scale = operation.width / 180;
    const x = operation.x;
    const y = operation.y;
    pdf.setFillColor("#ffffff");
    pdf.rect(x, y, operation.width, operation.height, "F");
    pdf.setDrawColor("#111111");
    pdf.setLineWidth(1.6 * scale);
    pdf.setLineDashPattern([6 * scale, 5 * scale], 0);
    pdf.rect(x + 7 * scale, y + 7 * scale, 166 * scale, 211 * scale, "S");
    pdf.setLineDashPattern([], 0);
    pdf.setFillColor("#111111");
    pdf.circle(x + 90 * scale, y + 78 * scale, 25 * scale, "F");
    pdf.lines(
      [
        [0, -32 * scale, 20 * scale, -44 * scale, 48 * scale, -44 * scale],
        [28 * scale, 0, 48 * scale, 12 * scale, 48 * scale, 44 * scale],
      ],
      x + 42 * scale,
      y + 158 * scale,
      [1, 1],
      "F",
      true,
    );
    pdf.setFont("I700", "normal");
    pdf.setFontSize(17 * scale);
    pdf.setTextColor("#111111");

    const placeholder = "Add photo here";
    const placeholderWidth = measureText(placeholder, 17 * scale, 700);
    pdf.text(
      placeholder,
      x + 90 * scale - placeholderWidth / 2,
      y + 192 * scale,
      { charSpace: 0 },
    );
  }

  return {
    data: pdf.output("arraybuffer"),
    filename: createFileName(state),
  };
}
