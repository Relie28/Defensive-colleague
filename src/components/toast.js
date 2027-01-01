import { getElement } from "../utils/html.js";

export function createToast() {
  const toast = getElement("toast");
  const message = toast.querySelector("span");
  const button = toast.querySelector("button");
  let timeout = 0;

  return function showToast(text, action, callback) {
    message.textContent = text;
    button.textContent = action || "OK";
    button.onclick = () => {
      toast.hidden = true;
      callback?.();
    };
    toast.hidden = false;
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      toast.hidden = true;
    }, action ? 10_000 : 6_000);
  };
}
