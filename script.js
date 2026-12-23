const canvas = document.getElementById("reelCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

const monthNames = [
    "JAN", "FEB", "MAR", "APR",
    "MAY", "JUN", "JUL", "AUG",
    "SEP", "OCT", "NOV", "DEC"
];

// Project data

let collections = [];
let selectedCollection = 0;

const settings = {
    mainText: "2026",
    subText: "once around.",

    mainFont: "Bodoni Moda",
    subFont: "Cormorant Garamond",

    mainSize: 96,
    subSize: 42,

    background: "#eee8db",

    autoTextColor: true,
    textColor: "#393630",

    secondsPerPhoto: 0.25,
    introHold: 0.4,
    endHold: 2.6,

    theme: "orbit",
    photoStyle: "single"
};

const layout = {
    centerX: W / 2,
    centerY: H / 2,
    radiusX: 325,
    radiusY: 700,
    photoWidth: 300,
    photoHeight: 260
};

// Starting page

const countSelect = document.getElementById("collectionCount");

for (let i = 1; i <= 12; i++) {
    const option = document.createElement("option");

    option.value = i;
    option.textContent = i;

    countSelect.appendChild(option);
}

countSelect.value = 6;

document.getElementById("yearBtn").onclick = () => {
    startRecap(monthNames);
};

document.getElementById("customBtn").onclick = () => {
    const count = Number(countSelect.value);

    const names = Array.from(
        { length: count },
        (_, i) => `Frame ${i + 1}`
    );

    startRecap(names);
};

function startRecap(names) {
    collections = names.map(name => ({
        name: name,
        photos: []
    }));

    document.getElementById("startScreen").hidden = true;
    document.getElementById("editorScreen").hidden = false;

    createCollectionControls();
    updateStats();
    render();
}

document.getElementById("backBtn").onclick = () => {
    const hasPhotos = collections.some(
        collection => collection.photos.length > 0
    );

    if (
        hasPhotos &&
        !confirm("Start over and remove your current photos?")
    ) {
        return;
    }

    collections = [];

    document.getElementById("editorScreen").hidden = true;
    document.getElementById("startScreen").hidden = false;
};

// Oval layout

function getOvalPositions(count) {
    const samples = [];
    const resolution = 3600;

    let totalLength = 0;
    let previous = null;

    for (let i = 0; i <= resolution; i++) {
        const angle =
            -Math.PI / 2 + i / resolution * Math.PI * 2;

        const x = layout.centerX
            + layout.radiusX * Math.cos(angle);

        const y = layout.centerY
            + layout.radiusY * Math.sin(angle);

        if (previous) {
            totalLength += Math.hypot(
                x - previous.x,
                y - previous.y
            );
        }

        samples.push({
            x,
            y,
            distance: totalLength
        });

        previous = { x, y };
    }

    return Array.from({ length: count }, (_, i) => {
        const target = totalLength * i / count;

        return samples.find(
            point => point.distance >= target
        );
    });
}

// Draw onto canvas

function drawBackground() {
    ctx.fillStyle = settings.background;
    ctx.fillRect(0, 0, W, H);
}

function getTextColor() {
    if (!settings.autoTextColor) {
        return settings.textColor;
    }

    const hex = settings.background.slice(1);

    const rgb = [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16)
    ];

    const luminance =
        rgb[0] * 0.299
        + rgb[1] * 0.587
        + rgb[2] * 0.114;

    return luminance > 145
        ? "#393630"
        : "#faf8f4";
}

function drawCenterText() {
    ctx.fillStyle = getTextColor();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const lines = [
        {
            text: settings.mainText,
            font: settings.mainFont,
            size: settings.mainSize
        },
        {
            text: settings.subText,
            font: settings.subFont,
            size: settings.subSize
        }
    ].filter(line => line.text.trim() !== "");

    const gap = 20;

    const totalHeight = lines.reduce(
        (sum, line) => sum + line.size,
        0
    ) + gap * Math.max(0, lines.length - 1);

    let y = H / 2 - totalHeight / 2;

    lines.forEach(line => {
        ctx.font = `${line.size}px "${line.font}"`;

        ctx.fillText(
            line.text,
            W / 2,
            y + line.size / 2,
            330
        );

        y += line.size + gap;
    });
}

function drawCollections(time = null) {
    const positions = getOvalPositions(collections.length);

    const totalPhotos = collections.reduce(
        (sum, collection) => sum + collection.photos.length,
        0
    );

    const elapsed = time === null
        ? 0
        : time - settings.introHold;

    const photoIndex = Math.floor(
        elapsed / settings.secondsPerPhoto
    );

    const finished = time === null
        || photoIndex >= totalPhotos;

    let offset = 0;

    collections.forEach((collection, index) => {
        const { x, y } = positions[index];

        const photos = collection.photos;
        const count = photos.length;

        let photo = null;
        let muted = false;

        if (count > 0) {

            if (finished) {
                // Finished composition or editing mode
                photo = photos[count - 1];

            } else if (photoIndex >= offset + count) {
                // Collection has already finished
                photo = photos[count - 1];
                muted = true;

            } else if (photoIndex >= offset) {
                // Currently active collection
                photo = photos[photoIndex - offset];

            }
        }

        if (photo) {
            drawThemedPhoto(photo, x, y, index, muted);
        } else {
            ctx.fillStyle = getTextColor();
            ctx.font = "32px Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            ctx.fillText(collection.name, x, y, 190);
        }

        offset += count;
    });
}

function render(time = null) {
    drawBackground();
    drawTheme(time);
    drawCenterText();
    drawCollections(time);
}

// Create interactive overlay buttons

function createCollectionControls() {
    const container =
        document.getElementById("collectionControls");

    container.innerHTML = "";

    const positions = getOvalPositions(collections.length);

    collections.forEach((collection, index) => {
        const { x, y } = positions[index];

        const button = document.createElement("button");

        button.className = "collection-hit";

        if (collection.photos.length > 0) {
            button.classList.add("has-photos");
        }

        button.setAttribute(
            "aria-label",
            `Edit ${collection.name || `collection ${index + 1}`}`
        );

        button.style.left = `${x / W * 100}%`;
        button.style.top = `${y / H * 100}%`;

        button.style.width =
            `${layout.photoWidth / W * 100}%`;

        button.style.height =
            `${layout.photoHeight / H * 100}%`;

        button.innerHTML = '<span class="plus-button">+</span>';

        button.onclick = () => openCollection(index);

        container.appendChild(button);
    });
}

// Collection panel

const collectionDialog =
    document.getElementById("collectionDialog");

const collectionName =
    document.getElementById("collectionName");

const photoInput =
    document.getElementById("photoInput");

function openCollection(index) {
    selectedCollection = index;

    collectionName.value = collections[index].name;

    renderPhotoList();

    collectionDialog.showModal();
}

document.getElementById("closeCollection").onclick = () => {
    collectionDialog.close();
};

collectionName.addEventListener("input", () => {
    collections[selectedCollection].name =
        collectionName.value;

    render();
});

// Load photographs locally

function loadPhoto(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);

        img.onload = () => {
            const photo = document.createElement("canvas");

            // Resize without cropping
            const maxSize = 1000;

            const scale = Math.min(
                1,
                maxSize / Math.max(img.width, img.height)
            );

            photo.width = Math.round(img.width * scale);
            photo.height = Math.round(img.height * scale);

            const photoCtx = photo.getContext("2d");

            photoCtx.drawImage(
                img,
                0,
                0,
                photo.width,
                photo.height
            );

            // Default crop settings
            photo.cropMode = "original";
            photo.cropX = 50;
            photo.cropY = 50;

            URL.revokeObjectURL(url);

            resolve(photo);
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error("Unable to open image"));
        };

        img.src = url;
    });
}

photoInput.addEventListener("change", async () => {
    const collection = collections[selectedCollection];
    const files = Array.from(photoInput.files);

    photoInput.disabled = true;

    for (const file of files) {
        try {
            const photo = await loadPhoto(file);

            collection.photos.push(photo);
        } catch (error) {
            alert(`Could not open ${file.name}`);
        }
    }

    photoInput.value = "";
    photoInput.disabled = false;

    refreshEditor();
});

// Photo management

function renderPhotoList() {
    const photos = collections[selectedCollection].photos;
    const list = document.getElementById("photoList");

    list.innerHTML = "";

    document.getElementById("collectionInfo").textContent =
        `${photos.length} photos · Tap a photo to crop`;

    photos.forEach((photo, index) => {
        const item = document.createElement("div");

        item.className = "photo-item";

        const img = document.createElement("img");

        img.src = photo.toDataURL();
        img.alt = `Photo ${index + 1}`;
        img.style.cursor = "pointer";

        img.onclick = () => {
            openCropEditor(photo);
        };

        item.appendChild(img);

        const actions = document.createElement("div");

        actions.className = "photo-actions";

        const earlier = document.createElement("button");
        earlier.textContent = "←";
        earlier.disabled = index === 0;
        earlier.onclick = () => movePhoto(index, -1);

        const later = document.createElement("button");
        later.textContent = "→";
        later.disabled = index === photos.length - 1;
        later.onclick = () => movePhoto(index, 1);

        const remove = document.createElement("button");
        remove.textContent = "×";
        remove.onclick = () => {
            photos.splice(index, 1);
            refreshEditor();
        };

        actions.append(earlier, later, remove);
        item.appendChild(actions);
        list.appendChild(item);
    });
}

function movePhoto(index, direction) {
    const photos = collections[selectedCollection].photos;
    const target = index + direction;

    if (target < 0 || target >= photos.length) {
        return;
    }

    [photos[index], photos[target]] =
        [photos[target], photos[index]];

    refreshEditor();
}

function refreshEditor() {
    renderPhotoList();
    createCollectionControls();
    updateStats();
    render();
}

// Duration calculation

function updateStats() {
    const total = collections.reduce(
        (sum, collection) => sum + collection.photos.length,
        0
    );

    const duration = total > 0
        ? total * settings.secondsPerPhoto
        + settings.introHold
        + settings.endHold
        : 0;

    document.getElementById("previewBtn").disabled = total === 0;

    document.getElementById("photoCount").textContent =
        `${total} photos`;

    document.getElementById("reelDuration").textContent =
        `${duration.toFixed(1)}s estimated`;

    const minimum = Math.ceil(
        17 / settings.secondsPerPhoto / collections.length
    );

    const maximum = Math.floor(
        22 / settings.secondsPerPhoto / collections.length
    );

    document.getElementById("recommendation").textContent =
        `Around ${minimum}–${maximum} photos per collection ` +
        `for a 20–25 second Reel.`;

    document.getElementById("exportBtn").disabled = total === 0;
}

document.getElementById("photoSpeed")
    .addEventListener("change", event => {
        settings.secondsPerPhoto = Number(event.target.value);
        updateStats();
    });

// Centre text editor

// Centre text editor

const fonts = [
    { label: "Editorial", family: "Bodoni Moda" },
    { label: "Soft", family: "Cormorant Garamond" },
    { label: "Clean", family: "DM Sans" },
    { label: "Bold", family: "Space Grotesk" },
    { label: "Analog", family: "IBM Plex Mono" },
    { label: "Handwritten", family: "Caveat" },
    { label: "Vintage", family: "Playfair Display" },
    { label: "Dreamy", family: "Italiana" }
];

const textDialog = document.getElementById("textDialog");

const mainText = document.getElementById("mainText");
const subText = document.getElementById("subText");

const mainFont = document.getElementById("mainFont");
const subFont = document.getElementById("subFont");

const mainSize = document.getElementById("mainSize");
const subSize = document.getElementById("subSize");

const autoTextColor =
    document.getElementById("autoTextColor");

const textColor = document.getElementById("textColor");

[mainFont, subFont].forEach(select => {
    fonts.forEach(font => {
        const option = document.createElement("option");

        option.value = font.family;
        option.textContent = font.label;

        select.appendChild(option);
    });
});

function openTextEditor() {
    mainText.value = settings.mainText;
    subText.value = settings.subText;

    mainFont.value = settings.mainFont;
    subFont.value = settings.subFont;

    mainSize.value = settings.mainSize;
    subSize.value = settings.subSize;

    autoTextColor.checked = settings.autoTextColor;
    textColor.value = settings.textColor;
    textColor.disabled = settings.autoTextColor;

    textDialog.showModal();
}

document.getElementById("textControl").onclick =
    openTextEditor;

document.getElementById("editTextBtn").onclick =
    openTextEditor;

document.getElementById("closeText").onclick = () => {
    textDialog.close();
};

function updateTextSettings() {
    settings.mainText = mainText.value;
    settings.subText = subText.value;

    settings.mainFont = mainFont.value;
    settings.subFont = subFont.value;

    settings.mainSize = Number(mainSize.value);
    settings.subSize = Number(subSize.value);

    settings.autoTextColor = autoTextColor.checked;
    settings.textColor = textColor.value;

    textColor.disabled = settings.autoTextColor;

    render();

    // Redraw once the selected fonts finish loading
    Promise.allSettled([
        document.fonts.load(
            `96px "${settings.mainFont}"`
        ),
        document.fonts.load(
            `96px "${settings.subFont}"`
        )
    ]).then(() => {
        if (!isPlaying) {
            render();
        }
    });
}

[
    mainText,
    subText,
    mainFont,
    subFont,
    mainSize,
    subSize,
    autoTextColor,
    textColor
].forEach(control => {
    control.addEventListener("input", updateTextSettings);
});

// Animation controls

const previewBtn = document.getElementById("previewBtn");

let isPlaying = false;
let animationId = null;
let startTime = 0;

function getReelDuration() {
    const total = collections.reduce(
        (sum, collection) => sum + collection.photos.length,
        0
    );

    return total * settings.secondsPerPhoto
        + settings.introHold
        + settings.endHold;
}

function startPreview() {
    if (isPlaying) return;

    isPlaying = true;

    previewBtn.textContent = "■ Stop preview";

    // Hide editing controls
    document.getElementById("collectionControls").hidden = true;
    document.getElementById("textControl").hidden = true;

    document.getElementById("photoSpeed").disabled = true;
    document.getElementById("backBtn").disabled = true;

    startTime = performance.now();

    render(0);

    animationId = requestAnimationFrame(animate);

    document.getElementById("editTextBtn").disabled = true;
    document.getElementById("backgroundBtn").disabled = true;

    document.getElementById("themeBtn").disabled = true;
    document.getElementById("exportBtn").disabled = true;
    document.getElementById("photoStyleBtn").disabled = true;
}

function animate(now) {
    if (!isPlaying) return;

    const elapsed = (now - startTime) / 1000;
    const duration = getReelDuration();

    render(Math.min(elapsed, duration));

    if (elapsed >= duration) {
        stopPreview();
        return;
    }

    animationId = requestAnimationFrame(animate);
}

function stopPreview() {
    isPlaying = false;

    cancelAnimationFrame(animationId);

    previewBtn.textContent = "▶ Play preview";

    // Restore editing controls
    document.getElementById("collectionControls").hidden = false;
    document.getElementById("textControl").hidden = false;

    document.getElementById("photoSpeed").disabled = false;
    document.getElementById("backBtn").disabled = false;

    document.getElementById("editTextBtn").disabled = false;
    document.getElementById("backgroundBtn").disabled = false;

    document.getElementById("themeBtn").disabled = false;
    document.getElementById("exportBtn").disabled = false;
    document.getElementById("photoStyleBtn").disabled = false;

    render();
}

previewBtn.addEventListener("click", () => {
    if (isPlaying) {
        stopPreview();
    } else {
        startPreview();
    }
});

// Background editor

const backgroundColors = [
    { name: "Oat", color: "#eee8db" },
    { name: "Ivory", color: "#faf6ef" },
    { name: "Butter", color: "#f4e9bd" },
    { name: "Blush", color: "#efdbdb" },
    { name: "Sage", color: "#dce5d7" },
    { name: "Sky", color: "#dce8f1" },
    { name: "Lilac", color: "#e8e0ef" },
    { name: "Peach", color: "#f2dfd0" },
    { name: "Stone", color: "#dedcd7" },
    { name: "Charcoal", color: "#282826" },
    { name: "Midnight", color: "#202b44" },
    { name: "Wine", color: "#542c3a" }
];

const backgroundDialog =
    document.getElementById("backgroundDialog");

const customBackground =
    document.getElementById("customBackground");

function renderBackgroundSwatches() {
    const container =
        document.getElementById("backgroundSwatches");

    container.innerHTML = "";

    backgroundColors.forEach(item => {
        const button = document.createElement("button");

        button.className = "swatch";

        if (item.color === settings.background) {
            button.classList.add("selected");
        }

        const swatch = document.createElement("span");

        swatch.className = "swatch-color";
        swatch.style.background = item.color;

        button.appendChild(swatch);

        button.appendChild(
            document.createTextNode(item.name)
        );

        button.onclick = () => {
            settings.background = item.color;
            customBackground.value = item.color;

            renderBackgroundSwatches();
            render();
        };

        container.appendChild(button);
    });
}

document.getElementById("backgroundBtn").onclick = () => {
    customBackground.value = settings.background;

    renderBackgroundSwatches();

    backgroundDialog.showModal();
};

document.getElementById("closeBackground").onclick = () => {
    backgroundDialog.close();
};

customBackground.addEventListener("input", () => {
    settings.background = customBackground.value;

    renderBackgroundSwatches();
    render();
});

// Load the default fonts

Promise.allSettled([
    document.fonts.load('96px "Bodoni Moda"'),
    document.fonts.load('42px "Cormorant Garamond"')
]).then(() => {
    if (!isPlaying) {
        render();
    }
});

// Theme editor

const themeDialog =
    document.getElementById("themeDialog");

function renderThemeOptions() {
    const container =
        document.getElementById("themeOptions");

    container.innerHTML = "";

    themes.forEach(theme => {
        const button = document.createElement("button");

        button.className = "theme-option visual-option";

        if (settings.theme === theme.id) {
            button.classList.add("selected");
        }

        const thumbnail = createStyleIllustration(theme.id);

        const label = document.createElement("span");

        label.textContent = theme.name;

        button.append(thumbnail, label);

        button.onclick = () => {
            settings.theme = theme.id;

            renderThemeOptions();
            renderThemeColors();
            render();
        };

        container.appendChild(button);
    });
}

function renderThemeColors() {
    const container =
        document.getElementById("themeColors");

    container.innerHTML = "";

    const theme = themes.find(
        item => item.id === settings.theme
    );

    theme.colors.forEach(name => {
        const item = backgroundColors.find(
            color => color.name === name
        );

        const button = document.createElement("button");

        button.className = "swatch";

        if (settings.background === item.color) {
            button.classList.add("selected");
        }

        const swatch = document.createElement("span");

        swatch.className = "swatch-color";
        swatch.style.background = item.color;

        button.appendChild(swatch);

        button.appendChild(
            document.createTextNode(item.name)
        );

        button.onclick = () => {
            settings.background = item.color;

            customBackground.value = item.color;

            renderThemeColors();
            renderThemeOptions();
            render();
        };

        container.appendChild(button);
    });
}

document.getElementById("themeBtn").onclick = () => {
    renderThemeOptions();
    renderThemeColors();

    themeDialog.showModal();
};

document.getElementById("closeTheme").onclick = () => {
    themeDialog.close();
};

// Photo style editor

const photoStyles = [
    { id: "single", name: "Single" },
    { id: "stacked", name: "Stacked" },
    { id: "polaroid", name: "Polaroid" }
];

const photoStyleDialog =
    document.getElementById("photoStyleDialog");

function renderPhotoStyleOptions() {
    const container =
        document.getElementById("photoStyleOptions");

    container.innerHTML = "";

    photoStyles.forEach(style => {
        const button = document.createElement("button");

        button.className = "theme-option visual-option";

        if (settings.photoStyle === style.id) {
            button.classList.add("selected");
        }

        const thumbnail = createStyleIllustration(style.id);

        const label = document.createElement("span");

        label.textContent = style.name;

        button.append(thumbnail, label);

        button.onclick = () => {
            settings.photoStyle = style.id;

            renderPhotoStyleOptions();
            render();
        };

        container.appendChild(button);
    });
}

document.getElementById("photoStyleBtn").onclick = () => {
    renderPhotoStyleOptions();

    photoStyleDialog.showModal();
};

document.getElementById("closePhotoStyle").onclick = () => {
    photoStyleDialog.close();
};

// Individual photo crop editor

const cropDialog =
    document.getElementById("cropDialog");

const cropPreview =
    document.getElementById("cropPreview");

const cropCtx = cropPreview.getContext("2d");

const cropMode = document.getElementById("cropMode");
const cropX = document.getElementById("cropX");
const cropY = document.getElementById("cropY");

let editingPhoto = null;

function openCropEditor(photo) {
    editingPhoto = photo;

    cropMode.value = photo.cropMode;
    cropX.value = photo.cropX;
    cropY.value = photo.cropY;

    updateCropPreview();

    cropDialog.showModal();
}

function updateCropPreview() {
    if (!editingPhoto) return;

    editingPhoto.cropMode = cropMode.value;
    editingPhoto.cropX = Number(cropX.value);
    editingPhoto.cropY = Number(cropY.value);

    const frame = getPhotoFrame(editingPhoto);

    cropCtx.clearRect(
        0,
        0,
        cropPreview.width,
        cropPreview.height
    );

    const scale = Math.min(
        cropPreview.width / frame.sw,
        cropPreview.height / frame.sh
    );

    const width = frame.sw * scale;
    const height = frame.sh * scale;

    cropCtx.drawImage(
        editingPhoto,
        frame.sx,
        frame.sy,
        frame.sw,
        frame.sh,
        (cropPreview.width - width) / 2,
        (cropPreview.height - height) / 2,
        width,
        height
    );

    cropX.disabled =
        Math.abs(frame.sw - editingPhoto.width) < 0.01;

    cropY.disabled =
        Math.abs(frame.sh - editingPhoto.height) < 0.01;

    render();
}

[cropMode, cropX, cropY].forEach(control => {
    control.addEventListener("input", updateCropPreview);
});

document.getElementById("closeCrop").onclick = () => {
    cropDialog.close();
};

cropDialog.addEventListener("close", () => {
    editingPhoto = null;
    refreshEditor();
});

// Compact illustrations for the style selectors

function createStyleIllustration(type) {
    const illustration = document.createElement("canvas");

    illustration.width = 240;
    illustration.height = 180;

    illustration.className = "visual-thumbnail";

    const c = illustration.getContext("2d");

    const ink = "#7e8a70";

    c.fillStyle = "#eee8db";
    c.fillRect(0, 0, 240, 180);

    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineWidth = 2;
    c.lineCap = "round";

    // Small reusable photo illustration

    function photo(x, y, w, h, rotation = 0, border = false) {
        c.save();

        c.translate(x, y);
        c.rotate(rotation * Math.PI / 180);

        if (border) {
            c.fillStyle = "#fffdfa";

            c.fillRect(
                -w / 2 - 5,
                -h / 2 - 5,
                w + 10,
                h + 10
            );
        }

        c.fillStyle = "#a8b59e";

        c.fillRect(-w / 2, -h / 2, w, h);

        // Sun
        c.fillStyle = "#e2d3aa";

        c.beginPath();
        c.arc(w * 0.25, -h * 0.23, h * 0.12, 0, Math.PI * 2);
        c.fill();

        // Mountains
        c.fillStyle = "#71836b";

        c.beginPath();
        c.moveTo(-w / 2, h / 2);
        c.lineTo(-w * 0.2, -h * 0.2);
        c.lineTo(w * 0.05, h * 0.12);
        c.lineTo(w * 0.3, -h * 0.1);
        c.lineTo(w / 2, h / 2);
        c.closePath();
        c.fill();

        c.restore();
    }

    // Four-point sparkle

    function sparkle(x, y, size) {
        c.beginPath();

        c.moveTo(x, y - size);
        c.lineTo(x + size * 0.2, y - size * 0.2);
        c.lineTo(x + size, y);
        c.lineTo(x + size * 0.2, y + size * 0.2);
        c.lineTo(x, y + size);
        c.lineTo(x - size * 0.2, y + size * 0.2);
        c.lineTo(x - size, y);
        c.lineTo(x - size * 0.2, y - size * 0.2);

        c.closePath();
        c.fill();
    }

    switch (type) {

        case "orbit":

            [-0.5, 0.5].forEach(rotation => {
                c.beginPath();

                c.ellipse(
                    120, 90, 88, 38,
                    rotation, 0, Math.PI * 2
                );

                c.stroke();
            });

            c.beginPath();
            c.ellipse(120, 90, 42, 72, 0, 0, Math.PI * 2);
            c.stroke();

            c.beginPath();
            c.arc(120, 90, 15, 0, Math.PI * 2);
            c.fill();

            c.beginPath();
            c.arc(185, 44, 7, 0, Math.PI * 2);
            c.fill();

            break;

        case "clock":

            c.beginPath();
            c.arc(120, 90, 65, 0, Math.PI * 2);
            c.stroke();

            for (let i = 0; i < 12; i++) {
                const a = i * Math.PI / 6;

                c.beginPath();

                c.moveTo(
                    120 + 54 * Math.sin(a),
                    90 - 54 * Math.cos(a)
                );

                c.lineTo(
                    120 + 61 * Math.sin(a),
                    90 - 61 * Math.cos(a)
                );

                c.stroke();
            }

            c.lineWidth = 5;

            c.beginPath();
            c.moveTo(120, 90);
            c.lineTo(154, 46);
            c.stroke();

            c.beginPath();
            c.arc(120, 90, 4, 0, Math.PI * 2);
            c.fill();

            break;

        case "galaxy":

            c.fillStyle = "#8d8b9f";

            [
                [45, 45, 14],
                [120, 90, 24],
                [185, 42, 11],
                [180, 135, 16],
                [65, 135, 9],
                [125, 24, 6]
            ].forEach(([x, y, size]) => {
                sparkle(x, y, size);
            });

            break;

        case "bloom":

            c.save();

            c.translate(120, 90);
            c.rotate(-0.4);

            c.beginPath();
            c.moveTo(0, 72);
            c.bezierCurveTo(60, 30, -45, -20, 0, -72);
            c.stroke();

            for (let i = 0; i < 7; i++) {
                const y = 60 - i * 20;
                const x = 15 * Math.sin(i * 0.85);

                c.save();

                c.translate(x, y);
                c.rotate(i % 2 === 0 ? 0.8 : -0.8);

                c.fillStyle = "#94a489";

                c.beginPath();
                c.moveTo(0, 0);
                c.quadraticCurveTo(-25, -8, -22, -30);
                c.quadraticCurveTo(0, -24, 0, 0);
                c.fill();

                c.restore();
            }

            c.restore();

            break;

        case "strings":

            c.strokeStyle = "#9c8a72";

            c.beginPath();
            c.moveTo(10, 25);
            c.quadraticCurveTo(120, 80, 230, 25);
            c.stroke();

            [45, 120, 195].forEach((x, i) => {
                const y = i === 1 ? 107 : 93;

                photo(x, y, 48, 65, (i - 1) * 7, true);

                c.fillStyle = "#ad9276";

                c.fillRect(x - 4, y - 42, 8, 18);
            });

            break;

        case "minimal":

            c.strokeRect(48, 42, 60, 44);
            c.strokeRect(132, 42, 60, 44);

            c.fillStyle = "#393b33";
            c.font = "28px Georgia";
            c.textAlign = "center";
            c.fillText("2026", 120, 125);

            break;

        case "single":

            photo(120, 90, 145, 105);

            break;

        case "stacked":

            photo(112, 85, 145, 105, -9, true);
            photo(128, 85, 145, 105, 7, true);
            photo(120, 90, 145, 105, 0, true);

            break;

        case "polaroid":

            c.fillStyle = "#fffdfa";
            c.fillRect(40, 13, 160, 154);

            photo(120, 73, 140, 100);

            break;
    }

    return illustration;
}