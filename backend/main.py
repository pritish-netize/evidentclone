from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import os
import requests
import json
from dotenv import load_dotenv
from sse_starlette.sse import EventSourceResponse

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SearchRequest(BaseModel):
    query: str

def search_papers(query: str):
    """Search for papers using SERP API (PubMed/Semantic Scholar)"""
    serp_api_key = os.getenv("SERP_API_KEY")
    
    if not serp_api_key:
        raise HTTPException(status_code=500, detail="SERP_API_KEY not configured")
    
    try:
        # Using SERP API for Google Scholar search (can be adjusted for PubMed)
        url = "https://serpapi.com/search"
        params = {
            "engine": "google_scholar",
            "q": query,
            "api_key": serp_api_key,
            "num": 15
        }
        
        response = requests.get(url, params=params, timeout=30)
        response.raise_for_status()
        data = response.json()
        
        papers = []
        for idx, result in enumerate(data.get("organic_results", [])[:15], 1):
            paper = {
                "id": idx,
                "title": result.get("title", ""),
                "authors": result.get("publication_info", {}).get("authors", [{}])[0].get("name", "Unknown"),
                "year": result.get("publication_info", {}).get("summary", "").split(",")[-1].strip() if result.get("publication_info", {}).get("summary") else "N/A",
                "journal": result.get("publication_info", {}).get("summary", "N/A"),
                "abstract": result.get("snippet", "No abstract available."),
                "link": result.get("link", "#")
            }
            papers.append(paper)
        
        return papers
    except Exception as e:
        print(f"Error searching papers: {e}")
        raise HTTPException(status_code=500, detail=f"Error searching papers: {str(e)}")

def stream_groq_response(query: str, papers: list):
    """Stream response from Groq API"""
    groq_api_key = os.getenv("GROQ_API_KEY")
    
    if not groq_api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured")
    
    # Build context from papers
    papers_context = "\n\n".join([
        f"[Paper {p['id']}]\nTitle: {p['title']}\nAuthors: {p['authors']}\nYear: {p['year']}\nJournal: {p['journal']}\nAbstract: {p['abstract']}\nLink: {p['link']}"
        for p in papers
    ])
    
    system_prompt = """You are a scientific evidence summarizer. Use the provided abstracts to write an answer in Markdown format.
- Summarize the evidence concisely (max 300 words)
- Include numbered inline references like ¹, ², ³, ⁴, ⁵, etc. at relevant sentences
- Use as many citations as needed based on the evidence - you have access to up to 15 papers
- For multi-digit citations, use superscript format (e.g., ¹⁰ for paper 10, ¹² for paper 12)
- At the end, create a "References" section listing the corresponding papers with:
  [number]. Title — Authors, Journal, Year — [Link]
- Use only the provided abstracts for your answer.
- Keep it factual, objective, and citation-linked.
- Cite multiple sources when evidence converges, and cite diverse sources when there are different perspectives."""
    
    user_message = f"Question: {query}\n\nAvailable Papers:\n{papers_context}\n\nPlease provide an evidence-based answer with inline citations."
    
    headers = {
        "Authorization": f"Bearer {groq_api_key}",
        "Content-Type": "application/json"
    }
    
    payload = {
        "model": "llama-3.1-8b-instant",
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_message}
        ],
        "stream": True,
        "temperature": 0.7,
        "max_tokens": 1000
    }
    
    try:
        response = requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers=headers,
            json=payload,
            stream=True,
            timeout=60
        )
        response.raise_for_status()
        
        for line in response.iter_lines():
            if line:
                line_text = line.decode('utf-8')
                if line_text.startswith("data: "):
                    data_str = line_text[6:]
                    if data_str.strip() == "[DONE]":
                        break
                    try:
                        data = json.loads(data_str)
                        if "choices" in data and len(data["choices"]) > 0:
                            delta = data["choices"][0].get("delta", {})
                            content = delta.get("content", "")
                            if content:
                                yield {"data": json.dumps({"type": "content", "content": content})}
                    except json.JSONDecodeError:
                        continue
    except Exception as e:
        print(f"Error streaming from Groq: {e}")
        yield {"data": json.dumps({"type": "error", "message": str(e)})}

@app.post("/api/search")
async def search_evidence(request: SearchRequest):
    """Main endpoint that searches papers and streams AI response"""
    try:
        # First, search for papers
        papers = search_papers(request.query)
        
        # Send papers first
        async def generate():
            yield {"data": json.dumps({"type": "papers", "papers": papers})}
            
            # Then stream the AI response
            for chunk in stream_groq_response(request.query, papers):
                yield chunk
            
            yield {"data": json.dumps({"type": "done"})}
        
        return EventSourceResponse(generate())
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/health")
async def health_check():
    return {"status": "healthy"}
