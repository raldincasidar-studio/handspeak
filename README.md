# 🖐️ Handspeak - AI Sign Language Recognition

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Status](https://img.shields.io/badge/status-MVP%20Ready-success)
![Tech](https://img.shields.io/badge/stack-HTML%20%7C%20CSS%20%7C%20JS%20%7C%20Express-orange)
![AI](https://img.shields.io/badge/AI-Roboflow-purple)

**Handspeak** is a web-based artificial intelligence application designed to bridge the communication gap between the Deaf and Hard-of-Hearing (DHH) community and the hearing world. Using computer vision and machine learning, Handspeak translates American Sign Language (ASL) alphabets into text in real-time directly within your browser.

---

## 📸 Screenshots

### Landing Page
![Landing Page](Docu/handspeak-landing-page.png)

### Real-Time Translation Dashboard
![Dashboard](Docu/handspeak-typing.png)

### Gamified Training Mode
*Master ASL by mimicking signs with real-time AI feedback.*
![Training Mode](Docu/handspeak-training.png)

---

## ✨ Features

*   **Real-Time Detection:** Instantly recognizes ASL alphabets (A-Z) using your webcam.
*   **Live Transcription:** Converts detected hand signs into a readable text stream.
*   **Training & Mastery Mode:** An educational module that challenges users to perform specific signs and tracks their mastery progress.
*   **User Authentication:** Secure Login and Signup system using MongoDB.
*   **Responsive Design:** Beautiful, colorful UI built with Vanilla CSS and interactive elements.
*   **Cloud AI Integration:** Powered by a custom-trained Roboflow model with 95% accuracy.

---

## 🛠️ Tech Stack

**Frontend:**
*   Vanilla HTML5
*   CSS3 (Custom Gradient UI)
*   Vanilla JavaScript (ES6+)

**Backend:**
*   Node.js
*   Express.js (API Layer)
*   Mongoose (ODM)

**Database:**
*   MongoDB Atlas

**Artificial Intelligence:**
*   **Platform:** Roboflow
*   **Model:** Object Detection (YOLO-based)
*   **Training:** 1,500+ Augmented Images

**Deployment:**
*   **Vercel** (Serverless Architecture)

---

## 🧠 Model Performance

The AI model was trained on a custom dataset of 663 source images expanded to over 1,500 via augmentation.

*   **mAP@50:** ~95.0%
*   **Precision:** 89.8%
*   **Recall:** 83.2%

![Model Graphs](Docu/roboflow-training-metrics.png)

---

## 🚀 Installation & Setup

Follow these steps to run Handspeak locally on your machine.

### Prerequisites
*   Node.js installed
*   Git installed

### 1. Clone the Repository
```bash
git clone https://github.com/your-username/handspeak.git
cd handspeak