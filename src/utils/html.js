export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

export function getElement(id) {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`Required page element #${id} was not found.`);
  }

  return element;
}
