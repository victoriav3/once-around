const exportBtn = document.getElementById("exportBtn");

const exportProgress =
    document.getElementById("exportProgress");

const progressBar =
    document.getElementById("progressBar");

const exportStatus =
    document.getElementById("exportStatus");

const downloadLink =
    document.getElementById("downloadLink");

let exportURL = null;
let isExporting = false;

// Choose a supported video format

function getSupportedFormat() {
    const formats = [
        "video/mp4;codecs=avc1.420028",
        "video/mp4",
        "video/webm;codecs=vp8",
        "video/webm"
    ];

    return formats.find(format =>
        MediaRecorder.isTypeSupported(format)
    );
}

// Disable editing while exporting

function lockEditor(locked) {
    const controls = [
        "previewBtn",
        "editTextBtn",
        "backgroundBtn",
        "themeBtn",
        "photoSpeed",
        "backBtn",
        "exportBtn"
    ];

    controls.forEach(id => {
        document.getElementById(id).disabled = locked;
    });

    document.getElementById("collectionControls").hidden =
        locked;

    document.getElementById("textControl").hidden =
        locked;
}

// Record the canvas

function recordVideo(stream, format, duration) {
    return new Promise((resolve, reject) => {

        const options = {
            videoBitsPerSecond: 8000000
        };

        if (format) {
            options.mimeType = format;
        }

        const recorder = new MediaRecorder(
            stream,
            options
        );

        const chunks = [];

        let frameId = null;
        let recordingStart = 0;
        let failed = false;

        function cleanup() {
            cancelAnimationFrame(frameId);

            document.removeEventListener(
                "visibilitychange",
                checkVisibility
            );
        }

        function checkVisibility() {
            if (document.hidden) {
                failed = true;
                cleanup();

                if (recorder.state !== "inactive") {
                    recorder.stop();
                }

                reject(new Error(
                    "Keep the page open while exporting."
                ));
            }
        }

        recorder.ondataavailable = event => {
            if (event.data.size > 0) {
                chunks.push(event.data);
            }
        };

        recorder.onerror = event => {
            failed = true;
            cleanup();

            reject(
                event.error ||
                new Error("Recording failed.")
            );
        };

        recorder.onstop = () => {
            cleanup();

            if (failed) return;

            const blob = new Blob(chunks, {
                type: recorder.mimeType
                    || chunks[0]?.type
                    || "video/webm"
            });

            if (blob.size === 0) {
                reject(new Error("The video is empty."));
                return;
            }

            resolve(blob);
        };

        function recordFrame(now) {
            if (failed) return;

            const elapsed =
                (now - recordingStart) / 1000;

            render(Math.min(elapsed, duration));

            const percentage = Math.min(
                100,
                elapsed / duration * 100
            );

            progressBar.value = percentage;

            exportStatus.textContent =
                `Generating... ${Math.round(percentage)}%`;

            if (elapsed >= duration) {
                recorder.stop();
                return;
            }

            frameId = requestAnimationFrame(recordFrame);
        }

        document.addEventListener(
            "visibilitychange",
            checkVisibility
        );

        render(0);

        try {
            recorder.start();

            recordingStart = performance.now();

            frameId = requestAnimationFrame(recordFrame);

        } catch (error) {
            cleanup();
            reject(error);
        }
    });
}

// Generate and prepare the downloadable video

async function exportVideo() {
    if (isExporting || isPlaying) return;

    if (
        typeof MediaRecorder === "undefined"
        || typeof canvas.captureStream !== "function"
    ) {
        alert(
            "Video export is not supported by this browser."
        );

        return;
    }

    isExporting = true;
    isPlaying = true;

    let stream = null;

    lockEditor(true);

    exportProgress.hidden = false;
    downloadLink.hidden = true;

    progressBar.value = 0;
    exportStatus.textContent = "Preparing video...";

    try {
        // Wait for fonts before recording

        await document.fonts.ready;

        if (document.hidden) {
            throw new Error("Please keep this page open.");
        }

        const duration = getReelDuration();
        const format = getSupportedFormat();

        render(0);

        // Capture the canvas at 30 FPS

        stream = canvas.captureStream(30);

        const blob = await recordVideo(
            stream,
            format,
            duration
        );

        // Release the previous export

        if (exportURL) {
            URL.revokeObjectURL(exportURL);
        }

        exportURL = URL.createObjectURL(blob);

        const extension = blob.type.includes("mp4")
            ? "mp4"
            : "webm";

        downloadLink.href = exportURL;

        downloadLink.download =
            `once-around.${extension}`;

        downloadLink.textContent =
            `Download video (${extension.toUpperCase()})`;

        downloadLink.hidden = false;

        progressBar.value = 100;

        exportStatus.textContent =
            "Your video is ready!";

    } catch (error) {
        console.error(error);

        exportStatus.textContent =
            `Export failed: ${error.message}`;

    } finally {
        if (stream) {
            stream.getTracks().forEach(
                track => track.stop()
            );
        }

        isExporting = false;
        isPlaying = false;

        lockEditor(false);

        render();
    }
}

exportBtn.addEventListener("click", exportVideo);