// Once Around — local draft storage

const DRAFT_FORMAT_VERSION = 1;
const DRAFT_DATABASE = "once-around-drafts";
const DRAFT_STORE = "drafts";
const DRAFT_KEY = "current";

const draftDefaults = { ...settings };
const draftPhotoBlobs = new WeakMap();

const draftSection = document.getElementById("savedRecapSection");
const draftSummary = document.getElementById("savedRecapSummary");
const draftHomeStatus = document.getElementById("draftHomeStatus");
const draftSaveStatus = document.getElementById("draftSaveStatus");
const draftContinue = document.getElementById("continueRecapBtn");
const draftDelete = document.getElementById("deleteRecapBtn");

let draftDb = null;
let savedDraft = null;
let draftReady = false;
let draftBusy = false;
let activeDraft = false;

let draftRevision = 0;
let committedRevision = 0;

let draftTimer = null;
let pendingDraftSave = null;


// Status messages

function setDraftStatus(element, message, error = false) {
    element.textContent = message;
    element.dataset.error = String(error);
    element.hidden = !message;
}

function setDraftHomeBusy(busy) {
    [
        "yearBtn",
        "customBtn",
        "continueRecapBtn",
        "deleteRecapBtn"
    ].forEach(id => {
        document.getElementById(id).disabled = busy;
    });
}


// Open local database

function openDraftDatabase() {
    return new Promise((resolve, reject) => {

        const request = indexedDB.open(DRAFT_DATABASE, 1);

        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(DRAFT_STORE)) {
                request.result.createObjectStore(DRAFT_STORE);
            }
        };

        request.onsuccess = () => {
            const db = request.result;

            db.onversionchange = () => {
                db.close();
                draftDb = null;

                setDraftStatus(
                    draftSaveStatus,
                    "Storage changed. Reload to resume autosaving.",
                    true
                );
            };

            resolve(db);
        };

        request.onerror = () => reject(request.error);

        request.onblocked = () => {
            reject(new Error("Local storage is blocked."));
        };
    });
}


// Read saved recap

function readStoredDraft() {
    return new Promise((resolve, reject) => {

        const transaction = draftDb.transaction(
            DRAFT_STORE,
            "readonly"
        );

        const request = transaction
            .objectStore(DRAFT_STORE)
            .get(DRAFT_KEY);

        request.onsuccess = () => {
            resolve(request.result ?? null);
        };

        request.onerror = () => reject(request.error);

        transaction.onabort = () => reject(transaction.error);
    });
}


// Save or delete recap

function writeStoredDraft(record) {
    return new Promise((resolve, reject) => {

        const transaction = draftDb.transaction(
            DRAFT_STORE,
            "readwrite"
        );

        const store = transaction.objectStore(DRAFT_STORE);

        let failure;

        const read = store.get(DRAFT_KEY);

        read.onsuccess = () => {

            const current = read.result ?? null;

            // Prevent an older browser tab overwriting newer work

            if (
                Boolean(current) !== Boolean(savedDraft) ||
                (current && current.token !== savedDraft.token)
            ) {
                failure = new Error(
                    "This draft was changed in another tab. Reload to continue."
                );

                transaction.abort();
                return;
            }

            if (record) {
                store.put(record, DRAFT_KEY);
            } else {
                store.delete(DRAFT_KEY);
            }
        };

        transaction.oncomplete = () => resolve();

        transaction.onabort = () => {
            reject(
                failure ||
                transaction.error ||
                new Error("Save interrupted.")
            );
        };
    });
}


// Compatibility with future website versions

function migrateDraft(record) {

    if (!record || record.version !== 1) {
        throw new Error(
            "This saved recap needs a compatible version of Once Around."
        );
    }

    if (
        !Array.isArray(record.collections) ||
        record.collections.length < 1 ||
        record.collections.length > 12 ||
        !record.collections.every(collection =>
            typeof collection.name === "string" &&
            Array.isArray(collection.photos) &&
            collection.photos.every(photo =>
                photo.blob instanceof Blob &&
                photo.blob.size > 0
            )
        )
    ) {
        throw new Error("Unable to read this saved recap.");
    }

    return record;
}


// Display saved recap card

function showSavedDraft() {

    draftSection.hidden = !savedDraft;

    if (!savedDraft) return;

    const count = savedDraft.collections.reduce(
        (total, collection) => total + collection.photos.length,
        0
    );

    const title =
        savedDraft.settings?.mainText?.trim() ||
        "Untitled recap";

    draftSummary.textContent =
        `${title} · ${count} ${count === 1 ? "photo" : "photos"}`;
}


// Convert photographs into locally storable files

function getDraftPhotoBlob(photo) {

    if (!draftPhotoBlobs.has(photo)) {

        const promise = new Promise((resolve, reject) => {

            photo.toBlob(blob => {

                if (blob) {
                    resolve(blob);
                } else {
                    reject(new Error("A photo could not be saved."));
                }

            }, "image/png");
        });

        draftPhotoBlobs.set(photo, promise);

        promise.catch(() => {
            draftPhotoBlobs.delete(photo);
        });
    }

    return draftPhotoBlobs.get(photo);
}


// Collect current project data

async function makeDraftSnapshot() {

    const snapshot = {
        version: DRAFT_FORMAT_VERSION,

        token: Date.now().toString(36) +
            "-" + Math.random().toString(36).slice(2),

        updatedAt: Date.now(),

        settings: { ...settings },

        collections: collections.map(collection => ({
            name: collection.name,

            photos: collection.photos.map(photo => ({
                cropMode: photo.cropMode ?? "original",
                cropX: photo.cropX ?? 50,
                cropY: photo.cropY ?? 50,
                blob: getDraftPhotoBlob(photo)
            }))
        }))
    };

    for (const collection of snapshot.collections) {

        await Promise.all(
            collection.photos.map(async photo => {
                photo.blob = await photo.blob;
            })
        );
    }

    return snapshot;
}


// Schedule autosave

function queueDraftSave() {

    if (!activeDraft) return;

    draftRevision++;

    clearTimeout(draftTimer);

    if (!draftDb) {
        setDraftStatus(
            draftSaveStatus,
            "Autosave unavailable. Keep this page open to retain your work.",
            true
        );

        return;
    }

    setDraftStatus(
        draftSaveStatus,
        "Saving on this device…"
    );

    draftTimer = setTimeout(flushDraftSave, 180);
}


// Process pending saves

async function runDraftSaveLoop() {

    try {

        while (
            activeDraft &&
            committedRevision < draftRevision
        ) {
            const revision = draftRevision;
            const record = await makeDraftSnapshot();

            await writeStoredDraft(record);

            savedDraft = record;
            committedRevision = revision;
        }

        setDraftStatus(
            draftSaveStatus,
            "✓ Saved on this device"
        );

        return true;

    } catch (error) {

        console.error("Local draft save failed", error);

        setDraftStatus(
            draftSaveStatus,

            error.name === "QuotaExceededError"
                ? "Device storage is full. Your latest changes are not saved."
                : "Changes not saved. " +
                (error.message || "Local storage is unavailable."),

            true
        );

        return false;
    }
}

function flushDraftSave() {

    clearTimeout(draftTimer);

    if (!activeDraft) return Promise.resolve(true);

    if (!draftDb) return Promise.resolve(false);

    if (pendingDraftSave) return pendingDraftSave;

    if (committedRevision === draftRevision) {
        return Promise.resolve(true);
    }

    pendingDraftSave = runDraftSaveLoop().finally(() => {
        pendingDraftSave = null;
    });

    return pendingDraftSave;
}


// Clear previous video download

function resetDraftExport() {

    document.getElementById("downloadLink").hidden = true;
    document.getElementById("exportProgress").hidden = true;

    if (typeof exportURL !== "undefined" && exportURL) {
        URL.revokeObjectURL(exportURL);
        exportURL = null;
    }
}


// Start new recap

function startNewDraft(names) {

    if (!draftReady || draftBusy) return;

    if (
        savedDraft &&
        !confirm(
            "Start a new recap? This will replace the saved recap on this device."
        )
    ) {
        return;
    }

    Object.assign(settings, draftDefaults);

    document.getElementById("photoSpeed").value =
        String(settings.secondsPerPhoto);

    selectedCollection = 0;

    resetDraftExport();

    activeDraft = true;
    draftRevision = 0;
    committedRevision = 0;

    startRecap(names);

    queueDraftSave();
}


// Restore settings with defaults for future features

function restoreDraftSettings(stored = {}) {

    Object.assign(settings, draftDefaults);

    for (const key of Object.keys(draftDefaults)) {

        const value = stored[key];

        if (
            typeof value === typeof draftDefaults[key] &&
            (
                typeof value !== "number" ||
                Number.isFinite(value)
            )
        ) {
            settings[key] = value;
        }
    }

    if (!themes.some(theme => theme.id === settings.theme)) {
        settings.theme = draftDefaults.theme;
    }

    if (!photoStyles.some(style => style.id === settings.photoStyle)) {
        settings.photoStyle = draftDefaults.photoStyle;
    }

    if (!fonts.some(font => font.family === settings.mainFont)) {
        settings.mainFont = draftDefaults.mainFont;
    }

    if (!fonts.some(font => font.family === settings.subFont)) {
        settings.subFont = draftDefaults.subFont;
    }

    if (settings.secondsPerPhoto <= 0) {
        settings.secondsPerPhoto = draftDefaults.secondsPerPhoto;
    }
}


// Continue saved recap

async function continueSavedDraft() {

    if (!savedDraft || draftBusy) return;

    draftBusy = true;

    setDraftHomeBusy(true);

    setDraftStatus(
        draftHomeStatus,
        "Opening your recap…"
    );

    try {

        const record = migrateDraft(savedDraft);

        const restored = [];

        for (const collection of record.collections) {

            const photos = [];

            for (const item of collection.photos) {

                const photo = await loadPhoto(item.blob);

                photo.cropMode = item.cropMode ?? "original";
                photo.cropX = item.cropX ?? 50;
                photo.cropY = item.cropY ?? 50;

                draftPhotoBlobs.set(
                    photo,
                    Promise.resolve(item.blob)
                );

                photos.push(photo);
            }

            restored.push({
                name: collection.name,
                photos
            });
        }

        restoreDraftSettings(record.settings);

        collections = restored;

        selectedCollection = 0;
        activeDraft = true;

        draftRevision = 0;
        committedRevision = 0;

        resetDraftExport();

        document.getElementById("photoSpeed").value =
            String(settings.secondsPerPhoto);

        document.getElementById("startScreen").hidden = true;
        document.getElementById("editorScreen").hidden = false;

        createCollectionControls();
        updateStats();
        render();

        setDraftStatus(
            draftSaveStatus,
            draftDb
                ? "✓ Saved on this device"
                : "Autosave unavailable.",
            !draftDb
        );

        setDraftStatus(draftHomeStatus, "");

        Promise.allSettled([
            document.fonts.load(
                `${settings.mainSize}px "${settings.mainFont}"`
            ),

            document.fonts.load(
                `${settings.subSize}px "${settings.subFont}"`
            )

        ]).then(() => {
            if (activeDraft && !isPlaying) render();
        });

    } catch (error) {

        activeDraft = false;
        collections = [];

        document.getElementById("startScreen").hidden = false;
        document.getElementById("editorScreen").hidden = true;

        setDraftStatus(
            draftHomeStatus,
            "Couldn't open your saved recap. Your stored data has not been changed.",
            true
        );

        console.error(error);

    } finally {

        draftBusy = false;

        setDraftHomeBusy(false);
    }
}


// Return home without deleting progress

async function returnToDraftHome() {

    if (draftBusy || isPlaying || photoInput.disabled) return;

    draftBusy = true;

    const editor = document.getElementById("editorScreen");

    editor.inert = true;

    try {

        const saved = await flushDraftSave();

        if (
            !saved &&
            !confirm(
                "Your latest changes could not be saved. Return home and lose unsaved changes?"
            )
        ) {
            return;
        }

        activeDraft = false;

        clearTimeout(draftTimer);

        collections = [];

        editor.hidden = true;

        document.getElementById("startScreen").hidden = false;

        showSavedDraft();

        setDraftStatus(
            draftHomeStatus,
            draftDb ? "" : "Autosave is unavailable in this browser.",
            !draftDb
        );

    } finally {

        editor.inert = false;
        draftBusy = false;
    }
}


// Delete saved recap

async function deleteSavedDraft() {

    if (
        !savedDraft ||
        draftBusy ||
        !confirm(
            "Delete this saved recap and its locally stored photos?"
        )
    ) {
        return;
    }

    draftBusy = true;

    setDraftHomeBusy(true);

    try {

        await writeStoredDraft(null);

        savedDraft = null;

        showSavedDraft();

        setDraftStatus(
            draftHomeStatus,
            "Saved recap deleted."
        );

    } catch (error) {

        setDraftStatus(
            draftHomeStatus,
            "Couldn't delete the saved recap. " + error.message,
            true
        );

    } finally {

        draftBusy = false;

        setDraftHomeBusy(false);
    }
}


// Initialise local storage

async function initialiseDrafts() {

    setDraftHomeBusy(true);

    try {

        draftDb = await openDraftDatabase();

        const record = await readStoredDraft();

        if (record) {
            savedDraft = migrateDraft(record);
        }

        showSavedDraft();

    } catch (error) {

        if (draftDb) draftDb.close();

        draftDb = null;

        setDraftStatus(
            draftHomeStatus,
            "Local saving is unavailable. You can still create a recap, but keep this page open.",
            true
        );

        console.error(error);

    } finally {

        draftReady = true;

        setDraftHomeBusy(false);
    }
}


// Event listeners

draftContinue.addEventListener(
    "click",
    continueSavedDraft
);

draftDelete.addEventListener(
    "click",
    deleteSavedDraft
);

document.addEventListener("visibilitychange", () => {

    if (document.hidden && activeDraft) {
        flushDraftSave();
    }
});

window.addEventListener("pagehide", () => {

    if (activeDraft) {
        flushDraftSave();
    }
});

initialiseDrafts();