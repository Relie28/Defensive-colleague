import { getElement } from "../utils/html.js";

export function createConfirmationDialog() {
  const dialog = getElement("d-check");
  const message = getElement("checkmsg");
  const actions = getElement("checkacts");

  return function ask(messageText, choices) {
    message.textContent = messageText;
    actions.textContent = "";

    for (const [label, isPrimary, callback] of choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;

      if (isPrimary) {
        button.className = "go";
      }

      button.addEventListener("click", () => {
        dialog.close();
        callback?.();
      });
      actions.append(button);
    }

    dialog.showModal();
  };
}
