import { useState, useEffect, useRef } from 'react'

// Helper function to convert number to superscript
const numberToSuperscript = (num) => {
  const superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹'
  return String(num)
    .split('')
    .map(digit => superscripts[parseInt(digit)])
    .join('')
}

// Helper function to extract citation numbers from text
const extractCitationNumber = (superscriptChar) => {
  const superscripts = '⁰¹²³⁴⁵⁶⁷⁸⁹'
  let numStr = ''
  for (let char of superscriptChar) {
    const idx = superscripts.indexOf(char)
    if (idx !== -1) {
      numStr += idx
    }
  }
  return numStr ? parseInt(numStr) : null
}

function App() {
  const [query, setQuery] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [papers, setPapers] = useState([])
  const [answer, setAnswer] = useState('')
  const [currentQuery, setCurrentQuery] = useState('')
  const [error, setError] = useState('')
  const eventSourceRef = useRef(null)
  const citedPapers = useRef(new Set())

  const searchEvidence = async () => {
    if (!query.trim()) return

    setIsLoading(true)
    setError('')
    setPapers([])
    setAnswer('')
    setCurrentQuery(query)
    citedPapers.current = new Set()

    if (eventSourceRef.current) {
      eventSourceRef.current.close()
    }

    try {
      const apiUrl = window.location.hostname === 'localhost' 
        ? 'http://localhost:8000'
        : `https://${window.location.hostname.split(':')[0]}:8000`;

      const response = await fetch(`${apiUrl}/api/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: query.trim() }),
      })

      if (!response.ok) {
        throw new Error('Failed to start search')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6)
            try {
              const parsed = JSON.parse(data)
              
              if (parsed.type === 'papers') {
                setPapers(parsed.papers)
              } else if (parsed.type === 'content') {
                setAnswer(prev => prev + parsed.content)
                
                // Track citations - match any superscript numbers
                const citations = parsed.content.match(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g)
                if (citations) {
                  citations.forEach(c => {
                    const num = extractCitationNumber(c)
                    if (num) citedPapers.current.add(num)
                  })
                }
              } else if (parsed.type === 'error') {
                setError(parsed.message)
              } else if (parsed.type === 'done') {
                setIsLoading(false)
              }
            } catch (e) {
              console.error('Error parsing SSE data:', e)
            }
          }
        }
      }

      setIsLoading(false)
    } catch (err) {
      console.error('Error:', err)
      setError(err.message || 'An error occurred while searching')
      setIsLoading(false)
    }
  }

  const handleRegenerate = () => {
    if (currentQuery) {
      const tempQuery = currentQuery
      setQuery(tempQuery)
      setTimeout(() => searchEvidence(), 100)
    }
  }

  const exportToMarkdown = () => {
    if (!answer) return

    let markdown = `# ${currentQuery}\n\n${answer}`
    
    const blob = new Blob([markdown], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `evidence-${Date.now()}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const scrollToReference = (refId) => {
    const element = document.getElementById(`ref-${refId}`)
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      element.classList.add('bg-primary-100')
      setTimeout(() => element.classList.remove('bg-primary-100'), 1500)
    }
  }

  const renderAnswerWithLinks = (text) => {
    // Match superscript numbers (can be multi-digit like ¹⁰ for 10)
    const parts = text.split(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g)
    return parts.map((part, idx) => {
      if (/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(part)) {
        const refNum = extractCitationNumber(part)
        if (refNum) {
          return (
            <sup
              key={idx}
              onClick={() => scrollToReference(refNum)}
              className="cursor-pointer text-primary-600 hover:text-primary-800 font-semibold mx-0.5"
            >
              {part}
            </sup>
          )
        }
      }
      return <span key={idx}>{part}</span>
    })
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold text-primary-700">EvidenceChat</h1>
          <p className="text-sm text-gray-600 mt-1">AI-powered scientific research assistant</p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-white rounded-lg shadow-md p-4">
          <div className="flex gap-3">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !isLoading && searchEvidence()}
              placeholder="Ask a scientific or medical question (e.g., Does mindfulness reduce burnout?)"
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              disabled={isLoading}
            />
            <button
              onClick={searchEvidence}
              disabled={isLoading || !query.trim()}
              className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-medium transition-colors"
            >
              {isLoading ? 'Searching...' : 'Search Evidence'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
            {error}
          </div>
        )}

        {/* Results Section */}
        {(answer || papers.length > 0) && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Answer Section */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-lg shadow-md p-6">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-semibold text-gray-800">Key Findings</h2>
                  <div className="flex gap-2">
                    <button
                      onClick={handleRegenerate}
                      disabled={isLoading}
                      className="px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 transition-colors"
                    >
                      Regenerate
                    </button>
                    <button
                      onClick={exportToMarkdown}
                      disabled={!answer}
                      className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 transition-colors"
                    >
                      Export MD
                    </button>
                  </div>
                </div>
                <div className="prose prose-blue max-w-none">
                  <div className="text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {renderAnswerWithLinks(answer)}
                    {isLoading && <span className="inline-block w-2 h-4 bg-primary-600 animate-pulse ml-1"></span>}
                  </div>
                </div>
              </div>
            </div>

            {/* References Section */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-lg shadow-md p-6 sticky top-6">
                <h2 className="text-xl font-semibold text-gray-800 mb-4">
                  References ({papers.length} papers)
                </h2>
                <div className="space-y-4 max-h-[600px] overflow-y-auto">
                  {papers.map((paper) => {
                    const superscript = numberToSuperscript(paper.id)
                    const isCited = citedPapers.current.has(paper.id)
                    
                    return (
                      <div
                        key={paper.id}
                        id={`ref-${paper.id}`}
                        className={`p-3 rounded-lg border transition-all ${
                          isCited 
                            ? 'border-primary-300 bg-primary-50' 
                            : 'border-gray-200 bg-gray-50 opacity-60'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span className="text-primary-600 font-bold text-sm">{superscript}</span>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-sm font-semibold text-gray-900 leading-tight mb-1">
                              {paper.title}
                            </h3>
                            <p className="text-xs text-gray-600 mb-1">
                              {paper.authors} · {paper.year}
                            </p>
                            <p className="text-xs text-gray-500 mb-2 line-clamp-2">
                              {paper.abstract}
                            </p>
                            <a
                              href={paper.link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs text-primary-600 hover:text-primary-800 font-medium"
                            >
                              View Paper →
                            </a>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
