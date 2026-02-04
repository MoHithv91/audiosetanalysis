# 🎵 PANNs Audio Analysis - Professional Suite

A professional-grade audio analysis suite leveraging **Large-Scale Pretrained Audio Neural Networks (PANNs)**.

---

## 📂 Project Structure

The project is organized into two primary modules:

### 🖥️ `frontend/`
A modern, responsive web application for interactive audio analysis.
- **Technologies**: Vanilla HTML5, CSS3 (Glassmorphism), JavaScript (ES6+)
- **Features**: Drag-and-drop uploads, real-time visualization, mobile-responsive design.

### ⚙️ `backend/`
A robust Python-based API server that handles all neural network computations.
- **Technologies**: Flask, PyTorch, Librosa, NumPy
- **Models**: Pre-trained Cnn14 (Tagging) and Cnn14_DecisionLevelMax (SED)
- **Features**: Pre-loaded model weights, RESTful API, high-performance inference.

---

## 🚀 Getting Started

### 1. Start the Backend Server
Navigate to the backend directory and run the Flask server:

```bash
cd backend
pip install -r requirements.txt
python server.py
```
*The server will start at `http://localhost:5001`.*

### 2. Launch the Frontend
Simply open the `index.html` file in your preferred browser:

```bash
open frontend/index.html
```

---

## 🎓 Model Capabilities

This suite can detect **527 unique sound classes** with state-of-the-art accuracy:
- **Speech**: Male, Female, Child, Conversation
- **Music**: Rock, Pop, Classical, Instruments (Guitar, Piano, etc.)
- **Events**: Glass breaking, Chainsaws, Sirens, Nature sounds

---

**Built with ❤️ for Professional Audio Research.**