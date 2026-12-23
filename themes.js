const themes = [
    {
        id: "orbit",
        name: "Orbit",
        colors: ["Oat", "Sky", "Midnight"]
    },
    {
        id: "clock",
        name: "Clock",
        colors: ["Ivory", "Stone", "Charcoal"]
    },
    {
        id: "galaxy",
        name: "Galaxy",
        colors: ["Lilac", "Midnight", "Blush"]
    },
    {
        id: "bloom",
        name: "Bloom",
        colors: ["Sage", "Butter", "Ivory"]
    },
    {
        id: "strings",
        name: "Photo Strings",
        colors: ["Oat", "Peach", "Blush"]
    },
    {
        id: "minimal",
        name: "Minimal",
        colors: ["Ivory", "Stone", "Charcoal"]
    }
];

// Determine the current animation stage

function getThemeState(time) {
    const count = collections.length;

    if (count === 0) {
        return { index: 0, progress: 0 };
    }

    if (time === null) {
        return {
            index: count - 1,
            progress: 1
        };
    }

    const elapsed = Math.max(
        0,
        time - settings.introHold
    );

    const photoPosition =
        elapsed / settings.secondsPerPhoto;

    let offset = 0;

    for (let i = 0; i < count; i++) {
        const length = collections[i].photos.length;

        if (photoPosition < offset + length) {
            const fraction =
                (photoPosition - offset) / length;

            return {
                index: i,
                progress: (i + fraction) / count
            };
        }

        offset += length;
    }

    return {
        index: count - 1,
        progress: 1
    };
}

// Draw an ellipse

function drawEllipse(rx, ry, rotation = 0) {
    ctx.beginPath();

    ctx.ellipse(
        layout.centerX,
        layout.centerY,
        rx,
        ry,
        rotation,
        0,
        Math.PI * 2
    );

    ctx.stroke();
}

// ORBIT

function drawOrbit(state) {
    ctx.strokeStyle = getTextColor();
    ctx.lineWidth = 2;

    ctx.globalAlpha = 0.3;

    drawEllipse(185, 480, -0.4);
    drawEllipse(210, 460, 0.4);
    drawEllipse(layout.radiusX, layout.radiusY);

    const angle =
        -Math.PI / 2 + state.progress * Math.PI * 2;

    const x = layout.centerX + 185 * Math.cos(angle);
    const y = layout.centerY + 480 * Math.sin(angle);

    ctx.globalAlpha = 0.65;
    ctx.fillStyle = getTextColor();

    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
}

// CLOCK

function drawClock(state) {
    const positions = getOvalPositions(collections.length);
    const position = positions[state.index];

    if (!position) return;

    ctx.strokeStyle = getTextColor();
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.12;

    drawEllipse(layout.radiusX, layout.radiusY);

    const x = layout.centerX
        + (position.x - layout.centerX) * 0.78;

    const y = layout.centerY
        + (position.y - layout.centerY) * 0.78;

    // Subtle arm behind the centre text

    ctx.globalAlpha = 0.15;
    ctx.lineWidth = 10;
    ctx.lineCap = "round";

    ctx.beginPath();
    ctx.moveTo(layout.centerX, layout.centerY);
    ctx.lineTo(x, y);
    ctx.stroke();
}

// GALAXY

function drawGalaxy(time) {
    ctx.fillStyle = getTextColor();

    for (let i = 0; i < 65; i++) {
        const x = 70 + (i * 137 + 51) % (W - 140);
        const y = 180 + (i * 239 + 43) % (H - 360);

        const twinkle = time === null
            ? 1
            : 0.7 + 0.3 * Math.sin(time * 2 + i);

        ctx.globalAlpha =
            (0.15 + (i % 5) * 0.09) * twinkle;

        if (i % 9 === 0) {
            // Delicate four-point star

            const size = 7 + i % 5;

            ctx.beginPath();

            ctx.moveTo(x, y - size);
            ctx.lineTo(x + size * 0.25, y - size * 0.25);
            ctx.lineTo(x + size, y);
            ctx.lineTo(x + size * 0.25, y + size * 0.25);
            ctx.lineTo(x, y + size);
            ctx.lineTo(x - size * 0.25, y + size * 0.25);
            ctx.lineTo(x - size, y);
            ctx.lineTo(x - size * 0.25, y - size * 0.25);

            ctx.closePath();
            ctx.fill();

        } else {
            ctx.beginPath();
            ctx.arc(x, y, 1.5 + i % 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// BLOOM

function drawBloom(state) {
    const startAngle = -Math.PI / 2;

    const endAngle = startAngle
        + state.progress * Math.PI * 2;

    ctx.strokeStyle = "#849675";
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.8;

    // Growing vine

    ctx.beginPath();

    ctx.ellipse(
        layout.centerX,
        layout.centerY,
        layout.radiusX,
        layout.radiusY,
        0,
        startAngle,
        endAngle
    );

    ctx.stroke();

    // Leaves grow along the vine

    const leafCount = 48;

    for (let i = 0; i < leafCount; i++) {
        const progress = i / leafCount;

        if (progress > state.progress) break;

        const angle = startAngle
            + progress * Math.PI * 2;

        const x = layout.centerX
            + layout.radiusX * Math.cos(angle);

        const y = layout.centerY
            + layout.radiusY * Math.sin(angle);

        ctx.save();

        ctx.translate(x, y);

        ctx.rotate(
            angle + (i % 2 === 0 ? 0.5 : -0.5)
        );

        ctx.fillStyle = i % 2 === 0
            ? "#9cac90"
            : "#788f6e";

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(5, -25, 27, -33);
        ctx.quadraticCurveTo(30, -8, 0, 0);
        ctx.fill();

        ctx.restore();
    }
}

// PHOTO STRINGS

function drawStrings() {
    const positions = getOvalPositions(collections.length);

    if (positions.length < 2) return;

    ctx.strokeStyle = getTextColor();
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;

    ctx.beginPath();

    positions.forEach((position, i) => {
        const next =
            positions[(i + 1) % positions.length];

        const y = position.y - layout.photoHeight / 2;

        const nextY = next.y - layout.photoHeight / 2;

        if (i === 0) {
            ctx.moveTo(position.x, y);
        }

        ctx.quadraticCurveTo(
            (position.x + next.x) / 2,
            (y + nextY) / 2 + 35,
            next.x,
            nextY
        );
    });

    ctx.stroke();
}

// Draw the selected theme

function drawTheme(time = null) {
    if (collections.length === 0) return;

    const state = getThemeState(time);

    ctx.save();

    switch (settings.theme) {
        case "orbit":
            drawOrbit(state);
            break;

        case "clock":
            drawClock(state);
            break;

        case "galaxy":
            drawGalaxy(time);
            break;

        case "bloom":
            drawBloom(state);
            break;

        case "strings":
            drawStrings();
            break;
    }

    ctx.restore();
}

// Draw photos with theme-specific styling

// Calculate the visible region of a photograph

function getCropRegion(photo, ratio = null) {
    let sw = photo.width;
    let sh = photo.height;

    if (ratio) {
        if (sw / sh > ratio) {
            sw = sh * ratio;
        } else {
            sh = sw / ratio;
        }
    }

    const sx = (photo.width - sw)
        * (photo.cropX ?? 50) / 100;

    const sy = (photo.height - sh)
        * (photo.cropY ?? 50) / 100;

    return { sx, sy, sw, sh };
}

// Fit the cropped photo into its maximum frame

function getPhotoFrame(photo) {
    const ratios = {
        original: null,
        portrait: 3 / 4,
        landscape: 4 / 3,
        square: 1
    };

    const ratio = ratios[photo.cropMode] ?? null;

    const crop = getCropRegion(photo, ratio);

    const padding =
        settings.photoStyle !== "single"
            || settings.theme === "strings"
            ? 32
            : 0;

    const maxWidth = layout.photoWidth - padding;
    const maxHeight = layout.photoHeight - padding;

    const scale = Math.min(
        maxWidth / crop.sw,
        maxHeight / crop.sh
    );

    return {
        ...crop,
        width: crop.sw * scale,
        height: crop.sh * scale
    };
}

// Draw a photograph

function drawThemedPhoto(photo, x, y, index, muted) {
    const frame = getPhotoFrame(photo);

    const width = frame.width;
    const height = frame.height;

    ctx.save();
    ctx.translate(x, y);

    if (settings.theme === "strings") {
        const angles = [-4, 3, -2, 5];

        ctx.rotate(
            angles[index % angles.length]
            * Math.PI / 180
        );
    }

    if (muted) {
        ctx.filter = "grayscale(45%)";
        ctx.globalAlpha = 0.8;
    }

    // Previous photographs behind the current one

    if (settings.photoStyle === "stacked") {
        const photos = collections[index].photos;
        const currentIndex = photos.indexOf(photo);

        for (
            let layer = Math.min(2, currentIndex);
            layer >= 1;
            layer--
        ) {
            const previous = photos[currentIndex - layer];

            const crop = getCropRegion(
                previous,
                width / height
            );

            ctx.save();

            ctx.translate(
                layer === 1 ? -6 : 6,
                -layer * 5
            );

            ctx.rotate(
                (layer === 1 ? -5 : 5)
                * Math.PI / 180
            );

            ctx.fillStyle = "#fffaf2";

            ctx.fillRect(
                -width / 2 - 5,
                -height / 2 - 5,
                width + 10,
                height + 10
            );

            ctx.drawImage(
                previous,
                crop.sx,
                crop.sy,
                crop.sw,
                crop.sh,
                -width / 2,
                -height / 2,
                width,
                height
            );

            ctx.restore();
        }
    }

    // Photo borders

    if (
        settings.photoStyle === "polaroid"
        || settings.theme === "strings"
        || settings.photoStyle === "stacked"
    ) {
        const bottomBorder =
            settings.photoStyle === "polaroid"
                ? 23
                : 7;

        ctx.fillStyle = "#fffaf0";

        ctx.fillRect(
            -width / 2 - 7,
            -height / 2 - 7,
            width + 14,
            height + 7 + bottomBorder
        );
    }

    // Main photograph

    ctx.drawImage(
        photo,
        frame.sx,
        frame.sy,
        frame.sw,
        frame.sh,
        -width / 2,
        -height / 2,
        width,
        height
    );

    // Wooden peg for Photo Strings

    if (settings.theme === "strings") {
        ctx.fillStyle = "#ad9276";

        ctx.fillRect(
            -7,
            -height / 2 - 17,
            14,
            32
        );
    }

    ctx.restore();
}