# EvidenceChat

An AI-powered scientific research assistant similar to EvidenceHunt.com

## Overview
EvidenceChat helps users get evidence-based answers to scientific and medical questions by:
1. Searching PubMed/Semantic Scholar for relevant papers via SERP API
2. Using Groq's llama-3.1-8b-instant model to generate summaries with inline citations
3. Streaming responses in real-time with a clean, professional interface

## Tech Stack
- **Frontend**: React + TailwindCSS
- **Backend**: FastAPI (Python)
- **APIs**: SERP API (paper search), Groq API (LLM)
- **Streaming**: Server-Sent Events (SSE)

## Project Structure
```
/backend          # FastAPI server
/frontend         # React application
```

## Features
- Scientific question input with clean white/blue UI
- Real-time streaming of AI-generated summaries
- Split-view: answer on left, references on right
- Inline citations (¹, ², ³) with clickable links
- Regenerate and Export to Markdown functionality

## Environment Variables
- `GROQ_API_KEY`: Groq API key for LLM
- `SERP_API_KEY`: SERP API key for paper search

## Recent Changes
- 2025-10-14: Initial project setup
