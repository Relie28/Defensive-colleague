import { fillNamePlaceholder } from "../utils/newsletter-state.js";

const PAGE_HEIGHT = 792;
const LEFT = 36;
const RIGHT = 576;
const POINTS_PER_INCH = 72;
const RED = "#e11a2b";
const INK = "#111111";
const TEXT = "#222222";
const WHITE = "#ffffff";
const ASCENDER_RATIO = 0.96875;
const DESCENDER_RATIO = 0.2412;
const RECOGNITION_HEADING_BOTTOM_MARGIN = 10;

export function createNewsletterLayout(state) {
  const measureContext = document.createElement("canvas").getContext("2d");
  const widthCache = new Map();

  function measureText(text, size, weight, letterSpacing = 0) {
    const cacheKey = `${weight}${text}`;
    let normalizedWidth = widthCache.get(cacheKey);

    if (normalizedWidth === undefined) {
      measureContext.font = `100px InterNews${weight}`;
      normalizedWidth = measureContext.measureText(text).width / 100;

      if (widthCache.size > 6_000) {
        widthCache.clear();
      }

      widthCache.set(cacheKey, normalizedWidth);
    }

    return (
      normalizedWidth * size +
      letterSpacing * size * [...text].length
    );
  }

  function makeLines(value, size, maxWidth, weight, boldWeight, letterSpacing) {
    const paragraphs = [];

    for (const paragraph of value.split(/\n+/)) {
      if (!paragraph.trim()) {
        continue;
      }

      const words = [];
      let isBold = false;
      let wordRuns = [];

      for (const part of paragraph.trim().split(/(\*\*|\s+)/)) {
        if (part === "**") {
          isBold = !isBold;
        } else if (/^\s+$/.test(part)) {
          if (wordRuns.length) {
            words.push(wordRuns);
            wordRuns = [];
          }
        } else if (part) {
          wordRuns.push([part, isBold ? boldWeight : weight]);
        }
      }

      if (wordRuns.length) {
        words.push(wordRuns);
      }

      const wordWidth = (runs) =>
        runs.reduce(
          (width, [text, runWeight]) =>
            width + measureText(text, size, runWeight, letterSpacing),
          0,
        );
      const spaceWidth = measureText(" ", size, weight, letterSpacing);
      const lines = [];
      let line = [];
      let lineWidth = 0;

      function pushWord(runs) {
        const width = wordWidth(runs);

        if (line.length && lineWidth + spaceWidth + width > maxWidth) {
          lines.push(line);
          line = [];
          lineWidth = 0;
        }

        lineWidth += (line.length ? spaceWidth : 0) + width;
        line.push(runs);
      }

      for (const runs of words) {
        if (wordWidth(runs) <= maxWidth) {
          pushWord(runs);
          continue;
        }

        const runWeight = runs[0][1];
        let segment = "";

        for (const character of runs.map(([text]) => text).join("")) {
          if (
            segment &&
            measureText(segment + character, size, runWeight, letterSpacing) >
              maxWidth
          ) {
            pushWord([[segment, runWeight]]);
            segment = "";
          }

          segment += character;
        }

        if (segment) {
          pushWord([[segment, runWeight]]);
        }
      }

      if (line.length) {
        lines.push(line);
      }

      paragraphs.push(
        lines.map((lineRuns) => {
          const outputRuns = [];

          lineRuns.forEach((runs, index) => {
            if (index) {
              const nextWeight = runs[0][1];
              const previousRun = outputRuns[outputRuns.length - 1];

              if (previousRun[1] === nextWeight) {
                previousRun[0] += " ";
              } else if (nextWeight === weight) {
                outputRuns.push([" ", weight]);
              } else {
                previousRun[0] += " ";
              }
            }

            for (const [text, runWeight] of runs) {
              const previousRun = outputRuns[outputRuns.length - 1];

              if (previousRun && previousRun[1] === runWeight) {
                previousRun[0] += text;
              } else {
                outputRuns.push([text, runWeight]);
              }
            }
          });

          return outputRuns;
        }),
      );
    }

    return paragraphs;
  }

  function addTextBlock(operations, value, options) {
    const {
      x,
      size,
      lineHeight,
      width,
      weight = 400,
      boldWeight = 700,
      letterSpacing = 0,
    } = options;
    const paragraphGap = options.paragraphGap || 0;
    const step = size * lineHeight;
    let y = options.y;
    const initialY = y;

    makeLines(
      fillNamePlaceholder(value, state),
      size,
      width,
      weight,
      boldWeight,
      letterSpacing,
    ).forEach((paragraph, paragraphIndex) => {
      if (paragraphIndex) {
        y += paragraphGap;
      }

      for (const runs of paragraph) {
        const textWidth = runs.reduce(
          (total, [text, runWeight]) =>
            total + measureText(text, size, runWeight, letterSpacing),
          0,
        );
        let cursorX =
          options.align === "center"
            ? x + (width - textWidth) / 2
            : options.align === "right"
              ? x + width - textWidth
              : x;
        const baseline =
          y +
          (step - (ASCENDER_RATIO + DESCENDER_RATIO) * size) / 2 +
          ASCENDER_RATIO * size;

        if (operations) {
          for (const [text, runWeight] of runs) {
            operations.push({
              type: "text",
              x: cursorX,
              y: baseline,
              text,
              size,
              weight: runWeight,
              color: runWeight === weight ? options.color : options.boldColor || options.color,
              letterSpacing: letterSpacing * size,
            });
            cursorX += measureText(text, size, runWeight, letterSpacing);
          }
        }

        y += step;
      }
    });

    if (operations && options.field) {
      operations.push({
        type: "hit-area",
        x: x - 3,
        y: initialY - 2,
        width: width + 6,
        height: Math.max(y - initialY, step) + 4,
        field: options.field,
      });
    }

    return y;
  }

  function measuredHeight(value, options) {
    return addTextBlock(null, value, { ...options, x: 0, y: 0 });
  }

  function addSingleLine(operations, value, options) {
    const normalized = fillNamePlaceholder(value, state)
      .replace(/\s+/g, " ")
      .trim();
    const normalizedWidth = measureText(
      normalized,
      1,
      options.weight,
      options.letterSpacing || 0,
    );
    const size = Math.min(
      options.size,
      normalizedWidth ? (options.width / normalizedWidth) * 0.999 : options.size,
    );

    return addTextBlock(operations, normalized, {
      ...options,
      size,
      lineHeight: (options.lineHeight * options.size) / size,
    });
  }

  function addRectangle(operations, x, y, width, height, color) {
    operations.push({ type: "rectangle", x, y, width, height, color });
  }

  function layout(tightness) {
    const operations = [];
    const bodySize = 11.1 - 1.1 * tightness;
    const gapScale = 1 - 0.45 * tightness;
    let y = 32.4;
    const bodyText = {
      size: bodySize,
      lineHeight: 1.41 - 0.05 * tightness,
      color: TEXT,
      boldColor: INK,
      paragraphGap: 5 * gapScale,
    };

    const monthWidth = measureText(state.month, 11, 600);
    addSingleLine(operations, state.month, {
      x: RIGHT - Math.min(monthWidth, 200),
      y,
      width: Math.min(monthWidth, 200) + 0.5,
      size: 11,
      lineHeight: 1.41,
      weight: 600,
      color: INK,
      field: "month",
    });
    addSingleLine(operations, state.head, {
      x: LEFT,
      y,
      width: 540 - Math.min(monthWidth, 200) - 20,
      size: 11,
      lineHeight: 1.41,
      weight: 600,
      color: INK,
      field: "head",
    });

    y += 15.5 + 5.76;
    addRectangle(operations, LEFT, y, 540, 2.5, RED);
    y += 2.5 + 9.36 * gapScale;
    y =
      addSingleLine(operations, state.title, {
        x: LEFT,
        y,
        width: 540,
        size: 34.2,
        lineHeight: 1.08,
        weight: 750,
        letterSpacing: -0.03,
        color: INK,
        field: "title",
      }) +
      10.8 * gapScale;

    const showPhoto = state.photoOn;
    const textWidth = showPhoto ? 356 : 480;
    const headlineStyle = {
      width: Math.min(textWidth, showPhoto ? 353 : 480),
      size: 25,
      lineHeight: 1.16,
      weight: 700,
      letterSpacing: -0.02,
      color: WHITE,
    };
    const bannerStyle = {
      width: textWidth,
      size: 12.2,
      lineHeight: 1.45,
      weight: 400,
      boldWeight: 700,
      color: WHITE,
    };
    const captionStyle = {
      width: 128,
      size: 12,
      lineHeight: 1.2,
      weight: 600,
      color: WHITE,
    };
    const photoWidth = 1.52 * POINTS_PER_INCH;
    const photoHeight = 1.9 * POINTS_PER_INCH;
    const captionHeight =
      showPhoto && state.name.trim()
        ? measuredHeight(state.name, captionStyle) + 5
        : 0;
    const headlineHeight =
      measuredHeight(state.lead, headlineStyle) +
      7.2 +
      measuredHeight(state.line, bannerStyle);
    const innerHeight = Math.max(
      headlineHeight,
      showPhoto ? photoHeight + captionHeight : 0,
    );
    const topPadding = showPhoto ? 12.24 : 20;
    const bottomPadding = showPhoto ? 8.64 : 20;

    addRectangle(
      operations,
      LEFT,
      y,
      540,
      topPadding + innerHeight + bottomPadding,
      RED,
    );

    let headlineY = y + topPadding + (innerHeight - headlineHeight) / 2;
    headlineY =
      addTextBlock(operations, state.lead, {
        ...headlineStyle,
        x: LEFT + 28.8,
        y: headlineY,
        field: "lead",
      }) + 7.2;
    addTextBlock(operations, state.line, {
      ...bannerStyle,
      x: LEFT + 28.8,
      y: headlineY,
      field: "line",
    });

    if (showPhoto) {
      const imageX = RIGHT - 21.6 - photoWidth;
      const imageY = y + topPadding + (innerHeight - photoHeight - captionHeight) / 2;
      operations.push({
        type: "image",
        x: imageX,
        y: imageY,
        width: photoWidth,
        height: photoHeight,
      });
      operations.push({
        type: "hit-area",
        x: imageX,
        y: imageY,
        width: photoWidth,
        height: photoHeight,
        field: "pick",
      });

      if (captionHeight) {
        addTextBlock(operations, state.name, {
          ...captionStyle,
          x: imageX + photoWidth / 2 - 64,
          y: imageY + photoHeight + 5,
          align: "center",
          field: "name",
        });
      }
    }

    y += topPadding + innerHeight + bottomPadding + 18 * gapScale;

    const headingStyle = {
      size: 15.5,
      lineHeight: 1.08,
      weight: 700,
      color: INK,
    };
    const leftColumnStart = y;
    const rightColumnX = RIGHT - 216;
    let leftColumnEnd = y;

    if (state.achH.trim()) {
      leftColumnEnd =
        addTextBlock(operations, state.achH, {
          ...headingStyle,
          x: LEFT,
          y: leftColumnEnd,
          width: 301,
          field: "achH",
        }) + 3.6;
    }

    leftColumnEnd = addTextBlock(operations, state.ach, {
      ...bodyText,
      x: LEFT,
      y: leftColumnEnd,
      width: 301,
      field: "ach",
    });

    if (state.whyH.trim()) {
      leftColumnEnd =
        addTextBlock(operations, state.whyH, {
          ...headingStyle,
          x: LEFT,
          y: leftColumnEnd + 11.5 * gapScale,
          width: 301,
          field: "whyH",
        }) + 3.6;
    } else {
      leftColumnEnd += 5 * gapScale;
    }

    leftColumnEnd = addTextBlock(operations, state.why, {
      ...bodyText,
      x: LEFT,
      y: leftColumnEnd,
      width: 301,
      field: "why",
    });

    const sideOperations = [];
    let sideColumnEnd = leftColumnStart + 14.4 * gapScale;
    sideColumnEnd =
      addTextBlock(sideOperations, state.helpH, {
        ...headingStyle,
        x: rightColumnX + 15.8,
        y: sideColumnEnd,
        width: 184,
        field: "helpH",
      }) +
      7.2 * gapScale;

    [1, 2, 3].forEach((number, index) => {
      const heading = state[`s${number}h`].trim();
      const detail = state[`s${number}`].trim();

      if (!heading && !detail) {
        return;
      }

      if (index) {
        sideColumnEnd += 7.2 * gapScale;
      }

      addTextBlock(sideOperations, String(number), {
        x: rightColumnX + 15.8,
        y: sideColumnEnd,
        width: 20,
        size: 15,
        lineHeight: 1.1,
        weight: 750,
        color: RED,
      });
      sideColumnEnd = addTextBlock(
        sideOperations,
        `${heading ? `**${heading.replace(/\*\*/g, "")}** ` : ""}${detail.replace(/\n+/g, " ")}`,
        {
          ...bodyText,
          lineHeight: 1.35,
          x: rightColumnX + 37.4,
          y: sideColumnEnd,
          width: 163,
          field: `s${number}`,
        },
      );
    });

    sideColumnEnd += 14.4 * gapScale;
    const columnsEnd = Math.max(leftColumnEnd, sideColumnEnd);
    addRectangle(
      operations,
      rightColumnX,
      leftColumnStart,
      216,
      columnsEnd - leftColumnStart,
      "#f3f3f3",
    );
    operations.push(...sideOperations);
    y = columnsEnd + 17.3 * gapScale;

    const numberWidth = state.num.trim()
      ? Math.min(measureText(state.num.trim(), 44, 750, -0.03), 190)
      : 0;
    const calloutX = LEFT + 28.8 + (numberWidth ? numberWidth + 23 : 0);
    const calloutWidth = RIGHT - 28.8 - calloutX;
    const calloutHeadingStyle = {
      size: 17.5,
      lineHeight: 1.08,
      weight: 700,
      color: WHITE,
      width: calloutWidth,
    };
    const calloutBodyStyle = {
      size: 12.5,
      lineHeight: 1.35,
      weight: 400,
      color: WHITE,
      width: calloutWidth,
    };
    const calloutHeadingHeight = measuredHeight(
      state.callH,
      calloutHeadingStyle,
    );
    const calloutBodyHeight = measuredHeight(state.call, calloutBodyStyle);
    const calloutTextHeight =
      calloutHeadingHeight +
      (calloutHeadingHeight && calloutBodyHeight ? 3.6 : 0) +
      calloutBodyHeight;
    const calloutInnerHeight = Math.max(
      calloutTextHeight,
      numberWidth ? 44 : 0,
    );

    if (calloutInnerHeight) {
      addRectangle(
        operations,
        LEFT,
        y,
        540,
        calloutInnerHeight + 21.6 * gapScale,
        INK,
      );
      const contentY = y + 10.8 * gapScale;

      if (numberWidth) {
        addSingleLine(operations, state.num, {
          x: LEFT + 28.8,
          y: contentY + (calloutInnerHeight - 44) / 2,
          width: numberWidth + 0.5,
          size: 44,
          lineHeight: 1,
          weight: 750,
          letterSpacing: -0.03,
          color: WHITE,
          field: "num",
        });
      }

      const textY = contentY + (calloutInnerHeight - calloutTextHeight) / 2;
      addTextBlock(operations, state.callH, {
        ...calloutHeadingStyle,
        x: calloutX,
        y: textY,
        field: "callH",
      });
      addTextBlock(operations, state.call, {
        ...calloutBodyStyle,
        x: calloutX,
        y:
          textY +
          calloutHeadingHeight +
          (calloutHeadingHeight && calloutBodyHeight ? 3.6 : 0),
        field: "call",
      });
      y += calloutInnerHeight + 21.6 * gapScale + 17.3 * gapScale;
    }

    y =
      addTextBlock(operations, state.nextH, {
        ...headingStyle,
        x: LEFT,
        y,
        width: 540,
        field: "nextH",
      }) + RECOGNITION_HEADING_BOTTOM_MARGIN;

    const recognitionColumnWidth = (540 - 40.3) / 3;
    let recognitionBottom = y;

    [1, 2, 3].forEach((number, index) => {
      const x = LEFT + index * (recognitionColumnWidth + 20.15);
      let columnBottom =
        addTextBlock(operations, state[`n${number}h`], {
          x,
          y,
          width: recognitionColumnWidth,
          size: 12,
          lineHeight: 1.08,
          weight: 700,
          color: INK,
          field: `n${number}h`,
        }) + 2.2;

      columnBottom = addTextBlock(operations, state[`n${number}`], {
        ...bodyText,
        lineHeight: 1.36,
        x,
        y: columnBottom,
        width: recognitionColumnWidth,
        field: `n${number}`,
      });
      recognitionBottom = Math.max(recognitionBottom, columnBottom);
    });

    const rightFooterWidth = Math.min(
      measureText(fillNamePlaceholder(state.footR, state), 12, 600),
      230,
    );
    const footerStyle = {
      size: 12,
      lineHeight: 1.41,
      weight: 600,
      color: INK,
    };
    const leftFooterWidth = 540 - rightFooterWidth - (rightFooterWidth ? 18 : 0);
    const footerY = PAGE_HEIGHT - 28.8 - 16.9;

    addRectangle(operations, LEFT, footerY - 9, 540, 2.5, RED);
    addSingleLine(operations, state.footL, {
      ...footerStyle,
      x: LEFT,
      y: footerY,
      width: leftFooterWidth,
      field: "footL",
    });
    addSingleLine(operations, state.footR, {
      ...footerStyle,
      x: RIGHT - rightFooterWidth,
      y: footerY,
      width: rightFooterWidth + 0.5,
      field: "footR",
    });

    const overflow = recognitionBottom - (footerY - 9 - 9);
    return { operations, overflow };
  }

  function fitted() {
    let result;

    for (let tightness = 0; tightness <= 1.001; tightness += 0.1) {
      result = layout(tightness);

      if (result.overflow <= 0) {
        break;
      }
    }

    return result;
  }

  return { fitted, measureText };
}
