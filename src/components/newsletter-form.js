import { escapeHtml, getElement } from "../utils/html.js";

function renderPhotoField() {
  return `
    <div>
      <label for="file">Photo</label>
      <div class="photo-editor">
        <canvas
          id="crop"
          width="760"
          height="950"
          tabindex="0"
          role="img"
          aria-label="Photo crop. Drag or use the arrow keys to move the photo."
        ></canvas>
        <div class="photo-controls">
          <button type="button" id="pick">Choose photo</button>
          <input id="file" type="file" accept="image/*" hidden>
          <div id="zoomrow" class="photo-zoom" hidden>
            <label for="zoom">Zoom</label>
            <input
              id="zoom"
              type="range"
              min="1"
              max="4"
              step="0.01"
              value="1"
            >
            <p class="hint">Drag the photo to position it.</p>
            <button type="button" id="unpick">Remove photo</button>
          </div>
        </div>
      </div>
      <label class="check">
        <input id="photoOn" type="checkbox">
        Show the photo and name in the banner
      </label>
    </div>
  `;
}

function renderField(field) {
  if (field.type === "photo") {
    return renderPhotoField();
  }

  const key = escapeHtml(field.key);
  const label = escapeHtml(field.label);
  const hint = field.hint
    ? `<p class="hint">${escapeHtml(field.hint)}</p>`
    : "";
  const labelMarkup = `<label for="${key}">${label}</label>`;

  if (field.type === "text") {
    return `
      <div>
        ${labelMarkup}
        <input id="${key}" type="text" maxlength="200">
        ${hint}
      </div>
    `;
  }

  const hasBoldButton = field.type === "bold-textarea";
  const textareaLabel = hasBoldButton
    ? `
      <div class="row">
        ${labelMarkup}
        <button
          type="button"
          data-bold="${key}"
          title="Bold the selected words"
        >Bold</button>
      </div>
    `
    : labelMarkup;

  return `
    <div>
      ${textareaLabel}
      <textarea id="${key}" rows="2" maxlength="2500"></textarea>
      ${hint}
    </div>
  `;
}

function renderSection(section) {
  const fields = section.fields.map(renderField).join("");
  const open = section.open ? " open" : "";

  return `
    <details${open}>
      <summary>${escapeHtml(section.title)}</summary>
      <div>${fields}</div>
    </details>
  `;
}

function resizeTextarea(element) {
  if (element.tagName !== "TEXTAREA" || !element.offsetParent) {
    return;
  }

  element.style.height = "auto";
  element.style.height = `${element.scrollHeight + 2}px`;
}

function toggleBold(textarea) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;

  if (start === end) {
    return false;
  }

  const value = textarea.value;
  const selectedText = value.slice(start, end);
  const alreadyBold =
    value.slice(start - 2, start) === "**" &&
    value.slice(end, end + 2) === "**";

  if (alreadyBold) {
    textarea.setRangeText(selectedText, start - 2, end + 2, "select");
  } else {
    textarea.setRangeText(
      `**${selectedText.replace(/\*\*/g, "")}**`,
      start,
      end,
      "select",
    );
  }

  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

export function mountNewsletterForm({ sections, state, textFields, onChange, onToast }) {
  const form = getElement("form");

  form.innerHTML = sections.map(renderSection).join("");
  form.addEventListener("submit", (event) => event.preventDefault());
  form.addEventListener("input", (event) => {
    const { id } = event.target;

    if (textFields.includes(id)) {
      state[id] = event.target.value;
      resizeTextarea(event.target);
      onChange();
    } else if (id === "photoOn") {
      state.photoOn = event.target.checked;
      onChange();
    }
  });
  form.addEventListener("toggle", resizeAll, true);
  form.addEventListener("click", (event) => {
    const button = event.target.closest("[data-bold]");

    if (!button) {
      return;
    }

    if (!toggleBold(getElement(button.dataset.bold))) {
      onToast("Select the words you want in bold first");
    }
  });
  form.addEventListener("keydown", (event) => {
    const canBold =
      event.target.id === "ach" || event.target.id === "why";

    if (
      canBold &&
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === "b"
    ) {
      event.preventDefault();
      toggleBold(event.target);
    }
  });

  function resizeAll() {
    form.querySelectorAll("textarea").forEach(resizeTextarea);
  }

  function fill() {
    for (const key of textFields) {
      getElement(key).value = state[key];
    }

    getElement("photoOn").checked = state.photoOn;
    resizeAll();
  }

  return { fill, resizeAll };
}
