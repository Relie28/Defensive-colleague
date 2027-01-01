import { escapeHtml, getElement } from "../utils/html.js";

export function mountNewIssueDialog(scenarios, onStartIssue) {
  const dialog = getElement("d-new");
  const scenarioOptions = getElement("kinds");

  scenarioOptions.innerHTML = scenarios
    .map(
      (scenario, index) => `
        <label class="kind">
          <input
            type="radio"
            name="kind"
            id="k-${escapeHtml(scenario.id)}"
            value="${escapeHtml(scenario.id)}"${index === 0 ? " checked" : ""}
          >
          ${escapeHtml(scenario.label)}
        </label>
      `,
    )
    .join("");

  getElement("new").addEventListener("click", () => {
    getElement("n-name").value = "";
    const date = new Date();
    getElement("n-month").value = date.toLocaleString("en-US", {
      month: "long",
      year: "numeric",
    });
    dialog.showModal();
    getElement("n-name").focus();
  });

  getElement("f-new").addEventListener("submit", (event) => {
    event.preventDefault();
    const selectedId = document.querySelector(
      'input[name="kind"]:checked',
    )?.value;
    const scenario = scenarios.find(({ id }) => id === selectedId);

    if (!scenario) {
      throw new Error("Choose a recognition story before starting the issue.");
    }

    onStartIssue({
      name: getElement("n-name").value.trim(),
      month: getElement("n-month").value.trim(),
      content: scenario.content,
    });
    dialog.close();
  });
}
