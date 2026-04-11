# SafeVision AI
## Smart Screen Distance Detection & Eye Health Analytics System

**Name:** Akash Kumar  
**Roll No:** BCA2302001  
**Course:** BCA Semester VI  
**University:** Sri Balaji University, Pune  

---

# Introduction

- Rapid increase in smartphone usage  
- Users hold devices too close to eyes  
- Causes eye strain, fatigue, and long-term vision issues  
- Need for intelligent monitoring system  

---

# Problem Statement

- No awareness of safe screen distance  
- No real-time alert systems  
- No tracking of eye health behavior  

---

# Objectives

- Detect face-to-screen distance  
- Provide real-time alerts  
- Track user behavior  
- Analyze eye health patterns  
- Predict eye strain risk  

---

# System Overview

SafeVision AI is a sophisticated health-tech application designed to protect your eyes by monitoring how you interact with your screen.

---

# AI-Powered Vision Monitor (The "Eyes")

- Uses Computer Vision for real-time tracking  
- MediaPipe Face Detection detects face using front camera  
- Calculates bounding box of face  
- Estimates distance in centimeters  
- If distance < 25 cm → triggers warning  
- UI shows "TOO CLOSE!" alert  

---

# Session Tracking & Data Collection

- Starts when user clicks "Start Session"  
- Continuously logs user behavior  
- Tracks unsafe distance events  

**Metrics collected:**
- Average distance  
- Session duration  
- Warning count  

- Data stored in Firebase Firestore  

---

# Intelligent Health Analytics (The "Brain")

- Uses Google Gemini AI  
- Analyzes session data  

**Predicts:**
- Safe  
- Moderate  
- High Risk  

- Generates Eye Health Score (0–100)  
- Evaluates long-term usage patterns  

---

# User Dashboard & Insights

- Displays analytics using charts  
- Shows:
  - Total screen time  
  - Average distance  
  - Risk level  

- Provides recommendations (20-20-20 rule)  

---

# Personalization (Settings)

- Adjustable safe distance threshold  
- User profile management  
- Data linked with Google account  

---

# System Architecture

Camera → Face Detection → Distance Calculation  
→ Alert System → Data Storage → AI Analysis → Dashboard  

---

# Technologies Used

## Frontend
- React 19  
- Tailwind CSS  

## Computer Vision
- MediaPipe Face Detection  

## Artificial Intelligence
- Google Gemini API  

## Backend
- Firebase (Firestore + Authentication)  

## Visualization
- Recharts  

---

# Key Features

- Real-time face detection  
- Distance monitoring  
- Smart notifications  
- AI-based risk prediction  
- Data analytics dashboard  

---

# Data Analytics

- Distance trends  
- Unsafe usage percentage  
- Peak usage hours  
- Eye health score  

---

# Results & Output

**Example Insights:**
- 65% unsafe usage  
- Average distance: 18 cm  
- High risk detected  

---

# Advantages

- Improves eye health awareness  
- Real-time monitoring  
- AI-powered insights  
- User-friendly interface  

---

# Limitations

- Background camera restriction  
- Approximate distance calculation  
- Lighting dependency  

---

# Future Scope

- Posture detection  
- Wearable integration  
- Advanced AI models  
- Multi-device support  

---

# Conclusion

SafeVision AI provides a smart solution for monitoring screen usage and improving eye health using AI and real-time detection.

---

# Thank You

Questions?
