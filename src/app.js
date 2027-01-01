import { createConfirmationDialog } from "./components/confirmation-dialog.js";
import { mountNewIssueDialog } from "./components/new-issue-dialog.js";
import { mountNewsletterForm } from "./components/newsletter-form.js";
import { mountNewsletterPreview } from "./components/newsletter-preview.js";
import { mountPhotoEditor } from "./components/photo-editor.js";
import { mountSavedIssuesDialog } from "./components/saved-issues-dialog.js";
import { createToast } from "./components/toast.js";
import { mountViewTabs } from "./components/view-tabs.js";
import { createNewsletterLayout } from "./features/newsletter-layout.js";
import { createPdf } from "./features/pdf-export.js";
import { getBrowserService, loadPhoto } from "./services/browser-storage.js";
import { loadNewsletterFonts } from "./services/fonts.js";
import { loadDraft, migrateDraft, saveDraft } from "./services/drafts.js";
import {
  createNewsletterState,
  fillNamePlaceholder,
  getNewsletterKey,
  getTextFields,
} from "./utils/newsletter-state.js";
import { getElement } from "./utils/html.js";

const STORAGE_WAIT_MS = 8_000;

function waitFor(promise, milliseconds) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(() => resolve(null), milliseconds)),
  ]);
}

function toPhotoBlob(dataUrl) {
  const binary = atob(dataUrl.split(",")[1]);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return new Blob([bytes], { type: "image/jpeg" });
}

export async function startApp({ defaults, scenarios, formSections }) {
  const state = createNewsletterState(defaults);
  const textFields = getTextFields(defaults);
  const showToast = createToast();
  const ask = createConfirmationDialog();
  const layout = createNewsletterLayout(state);
  let savedKey = "";
  let saveTimer = 0;
  let renderFrame = 0;
  let isReady = false;
  let savedIssues = null;
  let database = null;
  let photoStorage = null;
  let isSaving = false;
  let freshIssueKey = false;

  const form = mountNewsletterForm({
    sections: formSections,
    state,
    textFields,
    onChange: handleChange,
    onToast: showToast,
  });
  const photoEditor = mountPhotoEditor({
    state,
    onChange: handleChange,
    onToast: showToast,
  });
  const preview = mountNewsletterPreview({
    state,
    fittedLayout: layout.fitted,
    onEdit: focusField,
  });
  const viewTabs = mountViewTabs(form.resizeAll);
  const savedIssuesDialog = mountSavedIssuesDialog({
    onOpenIssue: openIssue,
    onDeleteIssue: deleteIssue,
  });

  const databasePromise = getBrowserService("db");
  const photoStoragePromise = getBrowserService("assets");
  const downloadServicePromise = getBrowserService("downloads");

  function currentKey() {
    return getNewsletterKey(state, textFields);
  }

  function hasUnsavedChanges() {
    return currentKey() !== savedKey;
  }

  function updateStatus(message) {
    getElement("state").textContent =
      message ||
      (!hasUnsavedChanges()
        ? "Saved"
        : state.id
          ? "Unsaved changes"
          : "Not saved yet");
  }

  function storeLocalDraft() {
    saveDraft(state, savedKey);
  }

  function handleChange() {
    if (isReady) {
      cancelAnimationFrame(renderFrame);
      renderFrame = requestAnimationFrame(preview.draw);
    }

    updateStatus();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(storeLocalDraft, 400);
  }

  function getPlainState() {
    const { over, ...plainState } = state;
    return plainState;
  }

  function takeSavedState(data) {
    const cleanState = {
      ...defaults,
      id: null,
      photo: "",
      photoId: "",
    };

    for (const key of textFields) {
      if (typeof data[key] === "string") {
        cleanState[key] = data[key].slice(0, 2_500);
      }
    }

    if (typeof data.photoOn === "boolean") {
      cleanState.photoOn = data.photoOn;
    }
    if (typeof data.id === "string" && /^[\w-]{1,100}$/.test(data.id)) {
      cleanState.id = data.id;
    }
    if (
      typeof data.photo === "string" &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data.photo)
    ) {
      cleanState.photo = data.photo;
    }
    if (
      typeof data.photoId === "string" &&
      /^[\w-]{8,64}$/.test(data.photoId)
    ) {
      cleanState.photoId = data.photoId;
    }

    return cleanState;
  }

  async function showIssue(data, issueKey) {
    Object.assign(state, takeSavedState(data));
    savedKey = issueKey === undefined ? currentKey() : issueKey;
    form.fill();

    try {
      await photoEditor.setPhoto(state.photo);
    } catch (error) {
      state.photo = "";
      state.photoId = "";
      photoEditor.drawCrop();
      showToast("The saved photo could not be opened.");
      console.error(error);
    }

    handleChange();
  }

  function goToField(key) {
    viewTabs.setView("form");
    const element = getElement(key);
    element.closest("details").open = true;
    form.resizeAll();
    element.focus();

    const placeholder = /\[[^\]]*\]/.exec(element.value || "");

    if (placeholder) {
      element.setSelectionRange(
        placeholder.index,
        placeholder.index + placeholder[0].length,
      );
    }

    element.scrollIntoView({ block: "center" });
  }

  function focusField(key) {
    viewTabs.setView("form");
    const element = getElement(key);
    element.closest("details").open = true;
    form.resizeAll();

    if (key === "pick") {
      element.scrollIntoView({ block: "center" });
      element.focus();
      element.click();
      return;
    }

    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "center" });
  }

  function openNewIssue({ name, month, content }) {
    const previousState = getPlainState();
    const previousSavedKey = savedKey;
    const nextState = {
      ...getPlainState(),
      ...content,
      id: null,
      photo: "",
      photoId: "",
      photoOn: true,
      name,
      month,
    };

    showIssue(nextState, "").then(() => {
      viewTabs.setView("form");
      getElement("form").scrollTop = 0;
      showToast("New issue started", "Undo", () =>
        showIssue(previousState, previousSavedKey),
      );
    });
  }

  mountNewIssueDialog(scenarios, openNewIssue);

  document.querySelectorAll("[data-close]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });

  function removeUnusedPhoto(photoId, issueId) {
    if (
      photoId &&
      photoStorage &&
      savedIssues &&
      !savedIssues.some(
        (issue) => issue.id !== issueId && issue.d.photoId === photoId,
      )
    ) {
      photoStorage.delete(photoId).catch((error) => console.error(error));
    }
  }

  function setSavedIssueRows(rows) {
    savedIssues = rows;
    savedIssuesDialog.setIssues(rows);
  }

  async function saveCurrentIssue() {
    const saveButton = getElement("save");

    if (isSaving) {
      return;
    }

    isSaving = true;
    saveButton.disabled = true;
    updateStatus("Saving");

    try {
      database = database || (await waitFor(databasePromise, STORAGE_WAIT_MS));

      if (!database) {
        throw { code: "none" };
      }

      let photoWarning = "";
      const currentState = state;

      if (currentState.photo && !currentState.photoId) {
        photoStorage =
          photoStorage ||
          (await waitFor(photoStoragePromise, STORAGE_WAIT_MS));

        if (!photoStorage) {
          photoWarning = " without the photo.";
        } else {
          const uploaded = await photoStorage.upload(
            toPhotoBlob(currentState.photo),
          );
          currentState.photoId = uploaded.id;
        }
      }

      const issueReference = currentState.id
        ? database.collection("issues").doc(currentState.id)
        : database.collection("issues").doc();
      const previousIssue = savedIssues?.find(
        (issue) => issue.id === issueReference.id,
      );
      const previousPhotoId = previousIssue?.d.photoId;
      const savedData = {
        photoOn: currentState.photoOn,
        photoId: currentState.photoId,
        updated: Date.now(),
      };

      for (const key of textFields) {
        savedData[key] = currentState[key];
      }

      await issueReference.set(savedData);
      currentState.id = issueReference.id;

      if (previousPhotoId && previousPhotoId !== currentState.photoId) {
        removeUnusedPhoto(previousPhotoId, issueReference.id);
      }

      const currentValues = textFields.map((key) => savedData[key]);
      savedKey = JSON.stringify([
        currentValues,
        savedData.photoOn,
        savedData.photoId ||
          currentState.photo.length + currentState.photo.slice(-60),
      ]);
      storeLocalDraft();
      showToast(photoWarning ? `Saved${photoWarning}` : "Issue saved");
    } catch (error) {
      const code = error?.code;
      const messages = {
        none: "This browser is blocking storage, so issues can’t be saved. Try a regular (not private) window.",
        invalid_argument: "You can view this page but not save to it.",
        quota_exceeded: "Storage is full. Delete an old issue and try again.",
        quota_or_state: "Storage is full. Delete an old issue and try again.",
      };

      showToast(messages[code] || "That didn’t save. Your work is still here, so try again.");

      if (!messages[code]) {
        console.error(error);
      }
    } finally {
      isSaving = false;
      saveButton.disabled = false;
      updateStatus();
    }
  }

  async function deleteIssue(issue) {
    try {
      await database.collection("issues").doc(issue.id).delete();
      removeUnusedPhoto(issue.d.photoId, issue.id);

      if (state.id === issue.id) {
        state.id = null;
        state.photoId = "";
        savedKey = "";
        storeLocalDraft();
        updateStatus();
      }
    } catch (error) {
      showToast("That didn’t delete. Try again.");
      throw error;
    }
  }

  async function openIssue(issue, quietly = false) {
    const previousState = getPlainState();
    const previousSavedKey = savedKey;
    const wasUnsaved = hasUnsavedChanges();
    const issueData = { ...issue.d, id: issue.id, photo: "" };
    let photoMissing = false;

    if (issueData.photoId) {
      try {
        issueData.photo = await loadPhoto(issueData.photoId);
      } catch {
        photoMissing = true;
      }
    }

    await showIssue(issueData);

    if (savedIssuesDialog.isOpen()) {
      savedIssuesDialog.close();
    }

    if (photoMissing) {
      showToast("The issue opened, but its photo couldn’t be loaded.");
    } else if (!quietly && wasUnsaved) {
      showToast("Issue opened", "Undo", () =>
        showIssue(previousState, previousSavedKey),
      );
    }
  }

  async function downloadPdf() {
    const buttons = [getElement("pdf"), getElement("pdf2")];
    const originalLabels = buttons.map((button) => button.textContent);

    buttons.forEach((button) => {
      button.disabled = true;
      button.textContent = "Making PDF";
    });

    try {
      const { data, filename } = await createPdf({
        state,
        fittedLayout: layout.fitted,
        measureText: layout.measureText,
      });
      const downloadService = await waitFor(
        downloadServicePromise,
        STORAGE_WAIT_MS,
      );

      if (!downloadService) {
        throw { code: "unavailable" };
      }

      await downloadService.save({ filename, data });
      showToast(`PDF ready: ${filename}`);
    } catch (error) {
      const code = error?.code;
      const messages = {
        lib: "The PDF tool couldn’t load. Check your connection and try again.",
        rate_limited: "A download is already waiting for your answer.",
        host_unavailable: "This app can’t save files. Open this page in a web browser to get the PDF.",
        unavailable: "This browser couldn’t save the file. Try another browser.",
        not_granted: "This browser couldn’t save the file. Try another browser.",
        capability_disabled: "This browser couldn’t save the file. Try another browser.",
      };

      if (code !== "declined") {
        showToast(messages[code] || "The PDF couldn’t be made. Try again.");

        if (!messages[code]) {
          console.error(error);
        }
      }
    } finally {
      buttons.forEach((button, index) => {
        button.disabled = false;
        button.textContent = originalLabels[index];
      });
    }
  }

  function startPdfFlow(step = 0) {
    if (!isReady) {
      showToast("One moment, the page is still loading.");
      return;
    }

    if (step < 1 && state.over) {
      ask("The text is too long for one page, so the bottom would be cut off. Shorten the story first.", [
        ["Edit the story", true, () => goToField("ach")],
      ]);
      return;
    }

    if (step < 2) {
      const field = textFields.find((key) =>
        /\[[^\]]+\]/.test(fillNamePlaceholder(state[key], state)),
      );

      if (field) {
        const placeholder = /\[[^\]]+\]/.exec(
          fillNamePlaceholder(state[field], state),
        )[0];
        ask(`There’s still a blank to fill in: ${placeholder}`, [
          ["Use it anyway", false, () => startPdfFlow(2)],
          [
            "Fill it in",
            true,
            () => goToField(placeholder === "[name]" ? "name" : field),
          ],
        ]);
        return;
      }
    }

    if (step < 3 && state.photoOn && !state.photo) {
      ask(
        "There’s no photo yet. You can keep the empty box and attach a printed photo, or leave the photo out.",
        [
          [
            "Add a photo",
            false,
            () => {
              viewTabs.setView("form");
              getElement("pick").scrollIntoView({ block: "center" });
              getElement("pick").focus();
            },
          ],
          [
            "Leave it out",
            false,
            () => {
              state.photoOn = getElement("photoOn").checked = false;
              handleChange();
              downloadPdf();
            },
          ],
          ["Keep the empty box", true, downloadPdf],
        ],
      );
      return;
    }

    downloadPdf();
  }

  getElement("save").addEventListener("click", saveCurrentIssue);
  getElement("pdf").addEventListener("click", () => startPdfFlow());
  getElement("pdf2").addEventListener("click", () => startPdfFlow());

  const draft = migrateDraft(loadDraft(), defaults);

  if (draft?.s) {
    await showIssue(draft.s, typeof draft.saved === "string" ? draft.saved : "");
  } else {
    form.fill();
    photoEditor.drawCrop();
    savedKey = "";
    freshIssueKey = currentKey();
    updateStatus();
  }

  try {
    await loadNewsletterFonts();
    isReady = true;
    preview.draw();
    form.resizeAll();
  } catch (error) {
    getElement("fit").textContent =
      "The preview couldn’t load. Reload the page to try again.";
    console.error(error);
  }

  const resizeObserver = new ResizeObserver(form.resizeAll);
  resizeObserver.observe(getElement("form"));

  photoStoragePromise.then((service) => {
    photoStorage = service;
  });

  databasePromise.then((service) => {
    database = service;

    if (!service) {
      if (savedIssuesDialog.isOpen()) {
        savedIssuesDialog.setLoadingMessage(
          "This browser is blocking storage, so there are no saved issues. Try a regular (not private) window.",
        );
      }
      return;
    }

    const loadingTimer = setTimeout(() => {
      if (!savedIssues) {
        savedIssuesDialog.setLoadingMessage(
          "Saved issues are taking a while to load.",
        );
      }
    }, 10_000);

    service
      .collection("issues")
      .orderBy("updated", "desc")
      .limit(500)
      .onSnapshot(
        (snapshot) => {
          if (snapshot.metadata.fromCache && !snapshot.docs.length) {
            return;
          }

          clearTimeout(loadingTimer);
          const isFirstSnapshot = !savedIssues;
          const issues = snapshot.docs.map((document) => ({
            id: document.id,
            d: document.data(),
          }));

          setSavedIssueRows(issues);

          if (
            isFirstSnapshot &&
            freshIssueKey &&
            issues.length &&
            currentKey() === freshIssueKey
          ) {
            openIssue(issues[0], true);
          }
        },
        (error) => {
          clearTimeout(loadingTimer);

          if (!savedIssues) {
            savedIssuesDialog.setLoadingMessage(
              "Saved issues couldn’t be loaded. Reload the page to try again.",
            );
          }

          console.error(error);
        },
      );
  });

  getElement("open").addEventListener("click", async () => {
    if (savedIssues) {
      return;
    }

    const service = await waitFor(databasePromise, 10_000);

    if (!service && savedIssuesDialog.isOpen()) {
      savedIssuesDialog.setLoadingMessage(
        "This browser is blocking storage, so there are no saved issues. Try a regular (not private) window.",
      );
    }
  });
}
