# 🌍 WanderAI – AI-Powered Travel Planner

> **Plan smarter. Travel better.**

WanderAI is an AI-powered travel planning platform that helps users create personalized trips based on their destination, duration, number of travelers, travel style, budget, and preferred currency.

Instead of using multiple applications for itinerary planning, maps, weather, budgeting, and currency conversion, WanderAI brings these features together into one platform.

## 🚀 Live Demo

🌐 **Live Website:**  
https://ai-travel-planner-sepia-chi.vercel.app/

## ✨ Features

- 🤖 AI-powered personalized itinerary generation
- 📅 Day-by-day travel planning
- 📍 Destination-aware location recommendations
- 🗺️ Interactive maps
- 🌤️ Weather information
- 💰 Destination-aware budget estimation
- 💱 Multi-currency support
- 👥 Support for multiple travelers
- 🎒 Multiple travel styles
- 🔐 Google authentication
- 📧 Email authentication
- 🌙 Light and dark mode
- 📱 Responsive desktop and mobile UI
- 📤 Trip sharing
- 📄 Trip export

## 🛠️ Technologies Used

### Frontend

- React
- TypeScript
- Tailwind CSS
- Vite

### Backend

- Node.js
- Express.js
- TypeScript

### AI

- Google Gemini API

### Authentication & Database

- Supabase
- Google OAuth

### Maps & Location

- OpenStreetMap
- Nominatim

### Weather

- Open-Meteo

### Deployment

- Vercel – Frontend
- Render – Backend
- GitHub – Version Control

## 🏗️ System Architecture

```text
                         USER
                           │
                           ▼
                ┌─────────────────────┐
                │ React + TypeScript  │
                │      Frontend       │
                └──────────┬──────────┘
                           │
                           ▼
                ┌─────────────────────┐
                │ Node.js + Express   │
                │      Backend        │
                └──────────┬──────────┘
                           │
                           ▼
                  ┌────────────────┐
                  │   Gemini AI    │
                  │    Service     │
                  └───────┬────────┘
                          │
                          ▼
                 Personalized Trip
                          │
             ┌────────────┼────────────┐
             ▼            ▼            ▼
           Maps         Weather      Budget
             │            │            │
       OpenStreetMap  Open-Meteo   Currency
        + Nominatim                System
