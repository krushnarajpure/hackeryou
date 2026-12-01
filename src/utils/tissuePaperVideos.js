export const TISSUE_PAPER_ARTICLE_SLUG = 'tissue-paper-napkin-manufacturing-business-marathi'

export function parseYouTubeVideoId(value) {
  if (typeof value !== 'string' || !value.trim()) return null

  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || (url.port && url.port !== '443')) return null

    const host = url.hostname.toLowerCase()
    let videoId = ''

    if (host === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] || ''
    } else if (
      host === 'youtube.com'
      || host.endsWith('.youtube.com')
      || host === 'youtube-nocookie.com'
      || host.endsWith('.youtube-nocookie.com')
    ) {
      if (url.pathname === '/watch') {
        videoId = url.searchParams.get('v') || ''
      } else {
        videoId = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/i)?.[1] || ''
      }
    }

    return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null
  } catch {
    return null
  }
}

export function readTissuePaperVideos(content) {
  const documentContent = new DOMParser().parseFromString(String(content || ''), 'text/html')
  const seen = new Set()

  return [...documentContent.querySelectorAll('a[href]')].flatMap((anchor) => {
    const url = anchor.getAttribute('href') || ''
    if (!parseYouTubeVideoId(url) || seen.has(url)) return []
    seen.add(url)
    return [{
      url,
      title: anchor.getAttribute('data-tissue-video-title') || anchor.textContent.trim(),
      description: anchor.getAttribute('data-tissue-video-description') || ''
    }]
  })
}

export function serializeTissuePaperVideos(content, videos = [], { strict = true } = {}) {
  const documentContent = new DOMParser().parseFromString(String(content || ''), 'text/html')
  const entries = []
  videos.forEach((video) => {
    const entry = {
      url: String(video.url || '').trim(),
      title: String(video.title || '').trim(),
      description: String(video.description || '').trim()
    }
    if (!entry.url) {
      if (strict && (entry.title || entry.description)) throw new Error('Add a YouTube URL before its title or description.')
      return
    }
    if (!parseYouTubeVideoId(entry.url)) {
      if (strict) throw new Error(`Video ${entries.length + 1}: enter a valid HTTPS YouTube or youtu.be URL.`)
      return
    }
    entries.push(entry)
  })

  const existingVideos = [...documentContent.querySelectorAll('a[href]')]
    .filter((anchor) => parseYouTubeVideoId(anchor.getAttribute('href') || ''))
  if (!entries.length && !existingVideos.length) return String(content || '')

  existingVideos.forEach((anchor) => {
    const sourceBlock = anchor.closest('p.tissue-paper-video-source')
    if (sourceBlock) {
      sourceBlock.remove()
      return
    }
    const paragraph = anchor.closest('p')
    anchor.replaceWith(documentContent.createTextNode(anchor.textContent || ''))
    if (paragraph && !paragraph.textContent.trim() && !paragraph.children.length) paragraph.remove()
  })

  entries.forEach((video, index) => {
    const paragraph = documentContent.createElement('p')
    paragraph.className = 'tissue-paper-video-source'
    const anchor = documentContent.createElement('a')
    anchor.href = video.url
    anchor.textContent = video.title || `YouTube video ${index + 1}`
    anchor.setAttribute('data-tissue-video-title', video.title)
    anchor.setAttribute('data-tissue-video-description', video.description)
    paragraph.appendChild(anchor)
    documentContent.body.appendChild(paragraph)
  })

  return documentContent.body.innerHTML
}
