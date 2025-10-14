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

## Implementation Details

### Backend (FastAPI)
- **Paper Search**: Uses SERP API with Google Scholar engine to fetch up to 15 relevant papers
- **AI Streaming**: Integrates Groq API (llama-3.1-8b-instant) with Server-Sent Events (SSE)
- **Endpoints**: 
  - `POST /api/search` - Main endpoint that searches papers and streams AI response
  - `GET /health` - Health check endpoint
- **Error Handling**: Validates API keys and handles errors gracefully

### Frontend (React + TailwindCSS)
- **Split-view Layout**: Answer on left (2/3 width), references on right (1/3 width)
- **Real-time Streaming**: Displays AI response with typewriter effect as it streams
- **Dynamic Citation System**: 
  - Supports unlimited citations with superscript numbers (¹, ², ³, ... ¹⁰, ¹¹, etc.)
  - Multi-digit citations use superscript format (e.g., ¹⁰ for paper 10)
  - Citations are clickable and scroll to corresponding reference
  - References dynamically highlight when cited in the text
  - Shows total paper count in reference panel header
- **Features**:
  - Regenerate button to re-run the same query
  - Export to Markdown (.md file download)
  - Responsive design with gradient background

### Workflows
- **Backend**: Runs on port 8000 with uvicorn
- **Frontend**: Runs on port 5000 with Vite dev server

## How to Use
1. Enter a scientific or medical question in the search box
2. Click "Search Evidence" or press Enter
3. Watch as the AI searches papers and generates an evidence-based answer in real-time
4. Click on citation numbers to view the corresponding reference
5. Use "Regenerate" to re-run the same query
6. Use "Export MD" to download the answer as a Markdown file

## Recent Changes
- 2025-10-14: Initial project setup
- 2025-10-14: Complete implementation with streaming, citations, and export functionality
- 2025-10-14: Updated to support dynamic references - now fetches up to 15 papers and AI uses as many citations as needed based on content (supports multi-digit superscript citations)
