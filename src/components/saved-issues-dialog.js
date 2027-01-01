import { getElement } from "../utils/html.js";

export function mountSavedIssuesDialog({ onOpenIssue, onDeleteIssue }) {
  const dialog = getElement("d-open");
  const list = getElement("list");
  const listMessage = getElement("listmsg");
  let savedIssues = null;

  function renderIssues() {
    list.textContent = "";

    if (!savedIssues) {
      return;
    }

    listMessage.textContent = savedIssues.length
      ? ""
      : "Nothing saved yet. Press Save to keep an issue in this browser. Clearing your browser data erases saved issues.";

    for (const issue of savedIssues) {
      const item = document.createElement("li");
      const summary = document.createElement("span");
      const month = document.createElement("small");
      const openButton = document.createElement("button");
      const deleteButton = document.createElement("button");

      summary.textContent =
        (typeof issue.d.name === "string" && issue.d.name.trim()) || "No name";
      month.textContent =
        typeof issue.d.month === "string" ? issue.d.month : "";
      summary.append(month);

      openButton.type = "button";
      openButton.textContent = "Open";
      openButton.setAttribute("aria-label", `Open ${summary.firstChild.data}`);
      openButton.addEventListener("click", () => onOpenIssue(issue));

      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", async () => {
        if (!deleteButton.dataset.confirm) {
          deleteButton.dataset.confirm = "true";
          deleteButton.textContent = "Delete for good?";
          deleteButton.className = "go";
          setTimeout(() => {
            if (deleteButton.isConnected) {
              delete deleteButton.dataset.confirm;
              deleteButton.textContent = "Delete";
              deleteButton.className = "";
            }
          }, 5_000);
          return;
        }

        deleteButton.disabled = true;

        try {
          await onDeleteIssue(issue);
        } catch {
          deleteButton.disabled = false;
          deleteButton.textContent = "Delete";
          deleteButton.className = "";
          delete deleteButton.dataset.confirm;
        }
      });

      item.append(summary, openButton, deleteButton);
      list.append(item);
    }
  }

  getElement("open").addEventListener("click", () => {
    dialog.showModal();

    if (savedIssues) {
      renderIssues();
      return;
    }

    listMessage.textContent = "Loading";
  });

  return {
    setIssues(issues) {
      savedIssues = issues;
      renderIssues();
    },
    setLoadingMessage(message) {
      listMessage.textContent = message;
    },
    isOpen() {
      return dialog.open;
    },
    close() {
      dialog.close();
    },
  };
}
