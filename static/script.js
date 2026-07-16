const canvasIds = ["canvas1", "canvas2", "canvas3"];
const predIds = ["pred1", "pred2", "pred3"];
const confIds = ["conf1", "conf2", "conf3"];
const barIds = ["bar1", "bar2", "bar3"];
const loadingIds = ["loading1", "loading2", "loading3"];
const endpoints = { canvas1: "/predict_digit", canvas2: "/predict_op", canvas3: "/predict_digit" };
const lineWidths = { canvas1: 40, canvas2: 10, canvas3: 40 };

const recognized = { canvas1: null, canvas2: null, canvas3: null };
const history = [];

function setConfidenceBar(canvasId, confidence) {
    const predIndex = canvasIds.indexOf(canvasId);
    const bar = document.getElementById(barIds[predIndex]);
    bar.style.width = confidence + "%";
    bar.classList.remove("low", "mid");
    if (confidence < 60) bar.classList.add("low");
    else if (confidence < 85) bar.classList.add("mid");
}

function clearConfidenceBar(canvasId) {
    const predIndex = canvasIds.indexOf(canvasId);
    const bar = document.getElementById(barIds[predIndex]);
    bar.style.width = "0%";
    bar.classList.remove("low", "mid");
}

function updateEquation() {
    document.getElementById("eq1").textContent = recognized.canvas1 ?? "?";
    document.getElementById("eqOp").textContent = recognized.canvas2 ?? "?";
    document.getElementById("eq2").textContent = recognized.canvas3 ?? "?";

    const num1 = recognized.canvas1;
    const op = recognized.canvas2;
    const num2 = recognized.canvas3;
    const resultEl = document.getElementById("result");

    if (num1 === null || op === null || num2 === null) {
        resultEl.textContent = "?";
        return;
    }

    const a = parseFloat(num1);
    const b = parseFloat(num2);
    if (isNaN(a) || isNaN(b)) {
        resultEl.textContent = "?";
        return;
    }

    let res;
    switch (op) {
        case "+": res = a + b; break;
        case "-": res = a - b; break;
        case "x": res = a * b; break;
        case "/": res = b !== 0 ? (a / b) : "Error"; break;
        default: res = "?";
    }
    resultEl.textContent = res;
    checkAndAddHistory();
}

async function predict(canvasId) {
    const canvas = document.getElementById(canvasId);
    const predIndex = canvasIds.indexOf(canvasId);
    const predLabel = document.getElementById(predIds[predIndex]);
    const confLabel = document.getElementById(confIds[predIndex]);
    const loadingEl = document.getElementById(loadingIds[predIndex]);

    loadingEl.classList.add("active");

    return new Promise((resolve) => {
        canvas.toBlob(async (blob) => {
            const formData = new FormData();
            formData.append("image", blob, "input.png");
            formData.append("canvas_id", canvasId);

            try {
                const response = await fetch(endpoints[canvasId], {
                    method: "POST",
                    body: formData
                });
                const data = await response.json();
                predLabel.textContent = data.prediction;
                predLabel.classList.add("predicted");
                confLabel.textContent = data.confidence > 0 ? `${data.confidence.toFixed(1)}%` : "";
                setConfidenceBar(canvasId, data.confidence);
                recognized[canvasId] = data.prediction;
                updateEquation();
            } catch (err) {
                predLabel.textContent = "?";
                predLabel.classList.remove("predicted");
                confLabel.textContent = "";
                clearConfidenceBar(canvasId);
                recognized[canvasId] = null;
                updateEquation();
                console.error(err);
            } finally {
                loadingEl.classList.remove("active");
                resolve();
            }
        });
    });
}

function clearCanvas(canvasId) {
    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    recognized[canvasId] = null;

    const predIndex = canvasIds.indexOf(canvasId);
    const predLabel = document.getElementById(predIds[predIndex]);
    const confLabel = document.getElementById(confIds[predIndex]);
    predLabel.textContent = "?";
    predLabel.classList.remove("predicted");
    confLabel.textContent = "";
    clearConfidenceBar(canvasId);
    updateEquation();
}

function calculateResult() {
    const num1 = recognized.canvas1;
    const op = recognized.canvas2;
    const num2 = recognized.canvas3;
    if (num1 === null || op === null || num2 === null) return null;
    const a = parseFloat(num1);
    const b = parseFloat(num2);
    if (isNaN(a) || isNaN(b)) return null;
    switch (op) {
        case "+": return a + b;
        case "-": return a - b;
        case "x": return a * b;
        case "/": return b !== 0 ? a / b : "Error";
        default: return null;
    }
}

function addHistory(num1, op, num2, result) {
    history.unshift({ num1, op, num2, result, time: Date.now() });
    if (history.length > 10) history.pop();
    renderHistory();
}

function timeAgo(ts) {
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 5) return "just now";
    if (diff < 60) return diff + "s ago";
    const min = Math.floor(diff / 60);
    if (min < 60) return min + "m ago";
    return Math.floor(min / 60) + "h ago";
}

function renderHistory() {
    const list = document.getElementById("historyList");
    if (history.length === 0) {
        list.innerHTML = '<div class="history-empty">No calculations yet</div>';
        return;
    }
    list.innerHTML = "";
    history.forEach((h) => {
        const item = document.createElement("div");
        item.className = "history-item";
        item.innerHTML = `<span class="history-eq">${h.num1} <span class="h-op">${h.op}</span> ${h.num2} = <span class="h-result">${h.result}</span></span><span class="history-time">${timeAgo(h.time)}</span>`;
        list.appendChild(item);
    });
}

let lastCalc = null;
function checkAndAddHistory() {
    const res = calculateResult();
    if (res === null) { lastCalc = null; return; }
    const key = `${recognized.canvas1}|${recognized.canvas2}|${recognized.canvas3}|${res}`;
    if (key !== lastCalc) {
        lastCalc = key;
        addHistory(recognized.canvas1, recognized.canvas2, recognized.canvas3, res);
    }
}

canvasIds.forEach((id) => {
    const canvas = document.getElementById(id);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "black";
    ctx.lineWidth = lineWidths[id];
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    let drawing = false;

    canvas.addEventListener("mousedown", (e) => {
        drawing = true;
        ctx.beginPath();
        ctx.moveTo(e.offsetX, e.offsetY);
    });

    canvas.addEventListener("mousemove", (e) => {
        if (!drawing) return;
        ctx.lineTo(e.offsetX, e.offsetY);
        ctx.stroke();
    });

    canvas.addEventListener("mouseup", () => {
        drawing = false;
        predict(id);
    });

    canvas.addEventListener("mouseleave", () => {
        if (drawing) {
            drawing = false;
            predict(id);
        }
    });
});

document.querySelectorAll(".btn-clear").forEach((btn) => {
    btn.addEventListener("click", () => clearCanvas(btn.dataset.canvas));
});

document.getElementById("clearBtn").addEventListener("click", () => {
    canvasIds.forEach((id) => clearCanvas(id));
});

const modal = document.getElementById("previewModal");
const stepsGrid = document.getElementById("stepsGrid");

document.querySelectorAll(".btn-preview").forEach((btn) => {
    btn.addEventListener("click", async () => {
        const canvasId = btn.dataset.canvas;
        const canvas = document.getElementById(canvasId);

        stepsGrid.innerHTML = '<div style="color:var(--text-muted);font-size:0.85rem;">Loading steps...</div>';
        modal.classList.add("active");

        return new Promise((resolve) => {
            canvas.toBlob(async (blob) => {
                const formData = new FormData();
                formData.append("image", blob, "input.png");
                formData.append("canvas_id", canvasId);

                try {
                    const response = await fetch("/preprocess_steps", {
                        method: "POST",
                        body: formData
                    });
                    const data = await response.json();
                    renderSteps(data.steps, data.labels);
                } catch (err) {
                    stepsGrid.innerHTML = '<div style="color:var(--danger);">Failed to load steps</div>';
                    console.error(err);
                }
                resolve();
            });
        });
    });
});

function renderSteps(steps, labels) {
    stepsGrid.innerHTML = "";
    steps.forEach((b64, i) => {
        if (i > 0) {
            const arrow = document.createElement("div");
            arrow.className = "step-arrow";
            arrow.innerHTML = "&#8594;";
            stepsGrid.appendChild(arrow);
        }

        const item = document.createElement("div");
        item.className = "step-item";

        const num = document.createElement("div");
        num.className = "step-num";
        num.textContent = i + 1;

        const img = document.createElement("img");
        img.className = "step-img";
        img.src = "data:image/png;base64," + b64;
        img.alt = labels[i];

        const label = document.createElement("div");
        label.className = "step-label";
        label.textContent = labels[i];

        item.appendChild(num);
        item.appendChild(img);
        item.appendChild(label);
        stepsGrid.appendChild(item);
    });
}

document.getElementById("modalClose").addEventListener("click", () => {
    modal.classList.remove("active");
});

modal.addEventListener("click", (e) => {
    if (e.target === modal) {
        modal.classList.remove("active");
    }
});

document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
        modal.classList.remove("active");
    }
});
