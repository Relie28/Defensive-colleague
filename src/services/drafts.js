export const DRAFT_KEY = "newsletter-draft";

export function loadDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY));
  } catch {
    return null;
  }
}

export function saveDraft(state, savedKey) {
  try {
    const { over, ...draftState } = state;
    localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ s: draftState, saved: savedKey }),
    );
  } catch {
    // IndexedDB remains the saved-issue store if local draft storage is unavailable.
  }
}

export function migrateDraft(draft, defaults) {
  if (!draft?.s) {
    return draft;
  }

  const state = { ...draft.s };
  let migrated = false;
  const oldLine =
    "This month we recognize {name}, whose quick call to Asset Protection led to a merchandise recovery of over $3,000.";
  const oldAchievementStart = "{name} stayed observant of ";
  const oldAchievementDetail =
    " spotted concerning behaviors, and alerted Asset Protection right away by dialing 7911.";
  const oldAchievementEnding =
    "quick thinking, all while maintaining great customer service, allowed for a **store merchandise recovery of over $3,000.**";

  if (
    state.line === oldLine &&
    typeof state.ach === "string" &&
    state.ach.startsWith(oldAchievementStart) &&
    state.ach.includes(oldAchievementDetail) &&
    state.ach.includes(oldAchievementEnding)
  ) {
    Object.assign(state, {
      name: "",
      line: defaults.line,
      ach: defaults.ach,
    });
    migrated = true;
  }

  const oldDefaults = {
    callH: "See something, say something.",
    call: "Dial 7911, or say “Security” on your Theatro device.",
    n3h: "Organize a stockroom",
  };

  for (const [key, oldValue] of Object.entries(oldDefaults)) {
    if (state[key] === oldValue && defaults[key] !== oldValue) {
      state[key] = defaults[key];
      migrated = true;
    }
  }

  return migrated ? { ...draft, s: state } : draft;
}
