const DATABASE_NAME = "colleague-newsletter";
const DATABASE_VERSION = 1;

const database = new Promise((resolve, reject) => {
  const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

  request.onupgradeneeded = () => {
    request.result.createObjectStore("issues");
    request.result.createObjectStore("photos");
  };
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

database.catch(() => {});

function runTransaction(storeName, mode, action) {
  return database.then(
    (db) =>
      new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, mode);
        const request = action(transaction.objectStore(storeName));

        transaction.oncomplete = () => resolve(request?.result);
        transaction.onerror = transaction.onabort = () => {
          if (transaction.error?.name === "QuotaExceededError") {
            reject({ code: "quota_exceeded" });
            return;
          }

          reject(transaction.error);
        };
      }),
  );
}

function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
}

async function readAllIssues() {
  const db = await database;

  return new Promise((resolve, reject) => {
    const issues = [];
    const request = db.transaction("issues").objectStore("issues").openCursor();

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;

      if (!cursor) {
        issues.sort(
          (left, right) =>
            (right.data().updated || 0) - (left.data().updated || 0),
        );
        resolve(issues);
        return;
      }

      const value = cursor.value;
      issues.push({ id: cursor.key, data: () => value });
      cursor.continue();
    };
  });
}

let snapshotListener = null;

async function notifyIssuesChanged() {
  if (snapshotListener) {
    snapshotListener({
      metadata: { fromCache: false },
      docs: await readAllIssues(),
    });
  }
}

const issueCollection = {
  doc(id = createId()) {
    return {
      id,
      async set(value) {
        await runTransaction("issues", "readwrite", (store) =>
          store.put(value, id),
        );
        await notifyIssuesChanged();
      },
      async delete() {
        await runTransaction("issues", "readwrite", (store) =>
          store.delete(id),
        );
        await notifyIssuesChanged();
      },
    };
  },
  orderBy() {
    return this;
  },
  limit() {
    return this;
  },
  onSnapshot(onChange, onError) {
    snapshotListener = onChange;
    notifyIssuesChanged().catch(onError);
  },
};

const services = {
  db: {
    collection() {
      return issueCollection;
    },
  },
  assets: {
    async upload(blob) {
      const id = createId();
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });

      await runTransaction("photos", "readwrite", (store) =>
        store.put(dataUrl, id),
      );
      return { id };
    },
    delete(id) {
      return runTransaction("photos", "readwrite", (store) =>
        store.delete(id),
      );
    },
  },
  downloads: {
    async save({ filename, data }) {
      const url = URL.createObjectURL(
        new Blob([data], { type: "application/pdf" }),
      );
      const link = document.createElement("a");

      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
  },
};

export async function getBrowserService(name) {
  if (!Object.hasOwn(services, name)) {
    throw new Error(`Unknown browser service: ${name}`);
  }

  if (name !== "downloads") {
    try {
      await database;
    } catch {
      return null;
    }
  }

  return services[name];
}

export async function loadPhoto(id) {
  const dataUrl = await runTransaction("photos", "readonly", (store) =>
    store.get(id),
  );

  if (!dataUrl) {
    throw new Error("The saved photo could not be found.");
  }

  return dataUrl;
}
