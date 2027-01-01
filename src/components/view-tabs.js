import { getElement } from "../utils/html.js";

export function mountViewTabs(onResize) {
  function setView(view) {
    document.body.dataset.view = view;
    getElement("t-form").setAttribute("aria-pressed", String(view === "form"));
    getElement("t-page").setAttribute("aria-pressed", String(view === "page"));

    if (view === "form") {
      onResize();
    }
  }

  getElement("t-form").addEventListener("click", () => setView("form"));
  getElement("t-page").addEventListener("click", () => setView("page"));
  setView("page");

  return { setView };
}
