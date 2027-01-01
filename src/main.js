import { startApp } from "./app.js";

async function loadJson(path) {
  const response = await fetch(new URL(path, import.meta.url));

  if (!response.ok) {
    throw new Error(`Could not load ${path}.`);
  }

  return response.json();
}

try {
  const [defaults, scenarios, formSections] = await Promise.all([
    loadJson("./data/defaults.json"),
    loadJson("./data/scenarios.json"),
    loadJson("./data/form-sections.json"),
  ]);

  await startApp({ defaults, scenarios, formSections });
} catch (error) {
  const message = document.getElementById("fit");

  if (message) {
    message.textContent =
      "The newsletter app couldn’t start. Reload the page to try again.";
  }

  console.error(error);
}
