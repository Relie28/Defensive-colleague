export function createNewsletterState(defaults) {
  return {
    ...defaults,
    id: null,
    photo: "",
    photoId: "",
    over: false,
  };
}

export function getTextFields(defaults) {
  return Object.keys(defaults).filter((key) => key !== "photoOn");
}

export function getNewsletterKey(state, textFields) {
  return JSON.stringify([
    textFields.map((key) => state[key]),
    state.photoOn,
    state.photoId || state.photo.length + state.photo.slice(-60),
  ]);
}

export function fillNamePlaceholder(value, state) {
  return String(value)
    .normalize("NFC")
    .replace(/\t/g, " ")
    .replace(/\{name\}/gi, () => state.name.trim() || "[name]");
}
