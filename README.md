# Handwritten Calculator

A Flask web application that recognizes handwritten digits and math operators using SVM classifiers. Draw numbers and operators on HTML5 canvases and get real-time predictions with a live calculation history.

<img width="1920" height="975" alt="image" src="https://github.com/user-attachments/assets/6d0dbb4f-9bb9-4be1-9548-ae207d30efa8" />


## Demo

1. Draw **Number 1** on the first canvas
2. Draw an **Operator** (+, -, x, /) on the second canvas
3. Draw **Number 2** on the third canvas
4. The result is computed and displayed automatically

## Features

- Real-time handwriting recognition using SVM (Support Vector Machine) models
- Digit recognition (0-9) with 98.4% accuracy
- Operator recognition (+, -, x, /) with 94.9% accuracy
- Live preprocessing preview modal showing each transformation step
- Dark-themed glassmorphism UI
- Responsive design with full-screen canvas support
- Calculation history tracking

## Project Structure

```
.
├── app.py                  # Flask backend with prediction endpoints
├── requirements.txt        # Python dependencies
├── svc_digit_model.pkl     # Trained digit SVM model (gitignored)
├── svc_op_model.pkl        # Trained operator SVM model (gitignored)
├── op_label_map.pkl        # Operator label mapping (gitignored)
├── templates/
│   └── index.html          # Main UI template
├── static/
│   ├── script.js           # Client-side drawing and prediction logic
│   └── style.css           # Dark theme glassmorphism styles
├── Data/
│   ├── traindata/          # Training images for operators
│   └── eval/               # Validation images for operators
├── trainDigit.ipynb        # Notebook to train the digit model
└── trainOp.ipynb           # Notebook to train the operator model
```

## Setup

### 1. Install dependencies

```bash
pip install -r requirements.txt
```

### 2. Generate model files

The `.pkl` model files are not included in the repository. Run the Jupyter notebooks to train and generate them:

```bash
jupyter notebook trainDigit.ipynb
jupyter notebook trainOp.ipynb
```

This will produce:
- `svc_digit_model.pkl`
- `svc_op_model.pkl`
- `op_label_map.pkl`

### 3. Run the application

```bash
python app.py
```

Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your browser.

## Tech Stack

- **Backend:** Flask, joblib
- **ML:** SVM classifiers trained with scikit-learn
- **Image Processing:** OpenCV
- **Frontend:** HTML5 Canvas, JavaScript, CSS3

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Main page |
| POST | `/predict_digit` | Predict a drawn digit |
| POST | `/predict_op` | Predict a drawn operator |
| POST | `/preprocess_steps` | Get preprocessing step images |
