export const FONT_WEIGHTS = [400, 600, 700, 750];

const fontBuffers = new Map();

async function loadFontBuffer(weight) {
  if (fontBuffers.has(weight)) {
    return fontBuffers.get(weight);
  }

  const url = new URL(`../../assets/fonts/inter-${weight}.ttf`, import.meta.url);
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Could not load the Inter ${weight} font.`);
  }

  const buffer = await response.arrayBuffer();
  fontBuffers.set(weight, buffer);

  return buffer;
}

export async function loadNewsletterFonts() {
  const loadedFonts = await Promise.all(
    FONT_WEIGHTS.map(async (weight) => {
      const buffer = await loadFontBuffer(weight);
      const newsletterFont = new FontFace(`InterNews${weight}`, buffer);
      await newsletterFont.load();
      document.fonts.add(newsletterFont);

      if (weight < 750) {
        const interfaceFont = new FontFace("Inter", buffer, {
          weight: String(weight),
        });
        await interfaceFont.load();
        document.fonts.add(interfaceFont);
      }

      return weight;
    }),
  );

  return loadedFonts;
}

export async function getFontBuffer(weight) {
  return loadFontBuffer(weight);
}
