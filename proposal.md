# Project Proposal

## 1. Introduction
With the surge of intelligent AI tools, music fans and artists lack accessible systems to computationally explore the emotional footprint of their music catalogs. We propose the **Lyric Mood Detector**, an end-to-end full-stack platform providing immediate emotional classification.

## 2. Motivation
Listening to music is an inherently emotional experience. Allowing users to paste lyrics and identify structural moods helps curate playlists intuitively, aides in therapeutic contexts, and supports lyricists who wish to analyze their upcoming releases. 

## 3. Proposed Solution
An accessible web portal utilizing a high-efficiency LLM (e.g., Google's Gemini) via an API gateway (Next.js backend) to analyze input strings of arbitrary length, mapping complex semantic interpretations to discrete emotion categories like Joy, Sorrow, Anger, Reflection, and Energy.

## 4. Scope & Limitations
- **In-Scope**: Web text-entry UI, prompt-engineered backend LLM endpoint, dynamic frontend styling response, result visualization, song recommendations, AI lyric generation, YouTube video recommendations based on mood, and a multilingual interactive chatbot that provides clickable YouTube video links directly in the chat for songs in any language (Telugu, Hindi, Tamil, Kannada, Malayalam, English, etc.).
- **Out-of-Scope**: AI Audio Generation.

## 5. Timeline Estimation
1. Specification & Architecture: Day 1
2. Application Scaffold & Backend Integration: Day 1
3. Frontend UI Implementation & Animation: Day 2
4. Bug Fixing & Delivery: Day 2
