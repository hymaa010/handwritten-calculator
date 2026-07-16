from flask import Flask, render_template, request, jsonify
import joblib
import numpy as np
import cv2
import os
import base64

app = Flask(__name__)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

digit_model = joblib.load(os.path.join(BASE_DIR, "svc_digit_model.pkl"))
op_model = joblib.load(os.path.join(BASE_DIR, "svc_op_model.pkl"))
op_label_map = joblib.load(os.path.join(BASE_DIR, "op_label_map.pkl"))

OUTPUT_DIR = os.path.join(BASE_DIR, "output")
os.makedirs(OUTPUT_DIR, exist_ok=True)


def img_to_base64(img):
    _, buffer = cv2.imencode(".png", img)
    return base64.b64encode(buffer).decode("utf-8")


def preprocess_digit_full(file_bytes, save_name=None):
    steps = []
    labels = []

    img = np.frombuffer(file_bytes, np.uint8)
    raw = cv2.imdecode(img, cv2.IMREAD_GRAYSCALE)
    if raw is None:
        return None, None, None
    steps.append(raw.copy())
    labels.append("Raw Input")

    inverted = cv2.bitwise_not(raw)
    steps.append(inverted.copy())
    labels.append("Inverted")

    _, thresh = cv2.threshold(inverted, 30, 255, cv2.THRESH_BINARY)
    coords = cv2.findNonZero(thresh)
    if coords is None:
        return None, None, None

    x, y, w, h = cv2.boundingRect(coords)
    digit = thresh[y:y+h, x:x+w]
    digit_blur = cv2.GaussianBlur(digit, (15, 15), 0)

    size = max(w, h)
    square = np.zeros((size, size), dtype=np.uint8)
    x_off = (size - w) // 2
    y_off = (size - h) // 2
    square[y_off:y_off+h, x_off:x_off+w] = digit_blur
    steps.append(square.copy())
    labels.append("Threshold + Crop + Blur + Pad")

    resized = cv2.resize(square, (20, 20))
    steps.append(resized.copy())
    labels.append("Resized 20x20")

    final = np.zeros((28, 28), dtype=np.uint8)
    final[4:24, 4:24] = resized
    steps.append(final.copy())
    labels.append("Final 28x28")

    if save_name:
        cv2.imwrite(os.path.join(OUTPUT_DIR, save_name), final)

    final_norm = final.astype(np.float32) / 255.0
    return final_norm.reshape(1, -1), final, (steps, labels)


def preprocess_op_full(file_bytes, save_name=None):
    steps = []
    labels = []

    img = np.frombuffer(file_bytes, np.uint8)
    raw = cv2.imdecode(img, cv2.IMREAD_GRAYSCALE)
    if raw is None:
        return None, None, None
    steps.append(raw.copy())
    labels.append("Raw Input")

    inverted = cv2.bitwise_not(raw)
    steps.append(inverted.copy())
    labels.append("Inverted")

    _, thresh = cv2.threshold(inverted, 30, 255, cv2.THRESH_BINARY)
    coords = cv2.findNonZero(thresh)
    if coords is None:
        return None, None, None

    x, y, w, h = cv2.boundingRect(coords)
    op = thresh[y:y+h, x:x+w]

    size = max(w, h)
    square = np.zeros((size, size), dtype=np.uint8)
    x_off = (size - w) // 2
    y_off = (size - h) // 2
    square[y_off:y_off+h, x_off:x_off+w] = op
    steps.append(square.copy())
    labels.append("Threshold + Crop + Pad")

    resized = cv2.resize(square, (20, 20))
    steps.append(resized.copy())
    labels.append("Resized 20x20")

    final = np.zeros((28, 28), dtype=np.uint8)
    final[4:24, 4:24] = resized
    steps.append(final.copy())
    labels.append("Final 28x28")

    if save_name:
        cv2.imwrite(os.path.join(OUTPUT_DIR, save_name), final)

    final_norm = final.astype(np.float32) / 255.0
    return final_norm.reshape(1, -1), final, (steps, labels)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/predict_digit", methods=["POST"])
def predict_digit():
    file = request.files["image"]
    canvas_id = request.form.get("canvas_id", "digit")
    save_name = f"{canvas_id}_preprocessed.png"
    features, processed, steps_data = preprocess_digit_full(file.read(), save_name=save_name)

    if features is None:
        return jsonify({"prediction": "?", "confidence": 0, "preprocessed": None})

    prediction = digit_model.predict(features)[0]
    prob = digit_model.predict_proba(features)[0]
    confidence = np.max(prob) * 100

    preprocessed_b64 = img_to_base64(processed) if processed is not None else None

    return jsonify({
        "prediction": int(prediction),
        "confidence": round(confidence, 2),
        "preprocessed": preprocessed_b64
    })


@app.route("/predict_op", methods=["POST"])
def predict_op():
    file = request.files["image"]
    canvas_id = request.form.get("canvas_id", "op")
    save_name = f"{canvas_id}_preprocessed.png"
    features, processed, steps_data = preprocess_op_full(file.read(), save_name=save_name)

    if features is None:
        return jsonify({"prediction": "?", "confidence": 0, "preprocessed": None})

    prediction = op_model.predict(features)[0]
    prob = op_model.predict_proba(features)[0]
    confidence = np.max(prob) * 100

    preprocessed_b64 = img_to_base64(processed) if processed is not None else None

    return jsonify({
        "prediction": op_label_map[prediction],
        "confidence": round(confidence, 2),
        "preprocessed": preprocessed_b64
    })


@app.route("/preprocess_steps", methods=["POST"])
def preprocess_steps():
    file = request.files["image"]
    canvas_id = request.form.get("canvas_id", "digit")
    is_digit = canvas_id in ("canvas1", "canvas3")

    if is_digit:
        _, _, steps_data = preprocess_digit_full(file.read())
    else:
        _, _, steps_data = preprocess_op_full(file.read())

    if steps_data is None:
        return jsonify({"steps": [], "labels": []})

    steps_imgs, labels = steps_data
    steps_b64 = [img_to_base64(s) for s in steps_imgs]

    return jsonify({"steps": steps_b64, "labels": labels})


if __name__ == "__main__":
    app.run(debug=True)
