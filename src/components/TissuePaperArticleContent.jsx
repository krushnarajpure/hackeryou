import { useEffect, useMemo, useRef } from 'react'
import DOMPurify from 'dompurify'
import { parseYouTubeVideoId, serializeTissuePaperVideos } from '../utils/tissuePaperVideos'

function createVideoCard(documentContent, anchor, videoId) {
  const title = anchor.getAttribute('data-tissue-video-title') || anchor.textContent.trim() || 'YouTube video'
  const description = anchor.getAttribute('data-tissue-video-description') || ''
  const card = documentContent.createElement('section')
  card.className = 'tissue-paper-video-card'

  const preview = documentContent.createElement('div')
  preview.className = 'tissue-paper-video-preview'
  const thumbnail = documentContent.createElement('img')
  thumbnail.src = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  thumbnail.alt = `${title} video thumbnail`
  thumbnail.loading = 'lazy'
  const playButton = documentContent.createElement('button')
  playButton.type = 'button'
  playButton.className = 'tissue-paper-video-play'
  playButton.dataset.videoId = videoId
  playButton.dataset.videoTitle = title
  playButton.setAttribute('aria-label', `Play ${title}`)
  playButton.textContent = 'Play'
  preview.append(thumbnail, playButton)
  card.appendChild(preview)

  const heading = documentContent.createElement('h3')
  heading.className = 'tissue-paper-video-title'
  heading.textContent = title
  card.appendChild(heading)

  if (description) {
    const caption = documentContent.createElement('p')
    caption.className = 'tissue-paper-video-description'
    caption.textContent = description
    card.appendChild(caption)
  }

  return card
}

function prepareArticleContent(html) {
  const documentContent = new DOMParser().parseFromString(DOMPurify.sanitize(html || ''), 'text/html')
  const highlightPatterns = [
    /एकूण अंदाजे गुंतवणूक/,
    /हा प्राथमिक अंदाज/,
    /सबसिडी ही थेट हातात/,
    /मुद्रा कर्ज हे अनुदान नाही/,
    /महत्त्वाची सूचना/,
    /मार्गदर्शन शुल्क/
  ]

  documentContent.querySelectorAll('p').forEach((paragraph) => {
    if (highlightPatterns.some((pattern) => pattern.test(paragraph.textContent || ''))) {
      paragraph.classList.add('tissue-paper-highlight')
    }
  })

  documentContent.querySelectorAll('table').forEach((table) => {
    if (table.parentElement?.classList.contains('tissue-paper-table-wrap')) return
    const wrapper = documentContent.createElement('div')
    wrapper.className = 'tissue-paper-table-wrap'
    table.replaceWith(wrapper)
    wrapper.appendChild(table)
  })

  documentContent.querySelectorAll('a[href]').forEach((anchor) => {
    const videoId = parseYouTubeVideoId(anchor.getAttribute('href') || '')
    if (!videoId) {
      if (/^https?:/i.test(anchor.getAttribute('href') || '')) {
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
      }
      return
    }

    const card = createVideoCard(documentContent, anchor, videoId)
    const paragraph = anchor.closest('p')
    if (paragraph) {
      const wrapper = documentContent.createElement('div')
      wrapper.className = 'tissue-paper-video-content-block'
      while (paragraph.firstChild) wrapper.appendChild(paragraph.firstChild)
      paragraph.replaceWith(wrapper)
      anchor.replaceWith(card)
    } else {
      anchor.replaceWith(card)
    }
  })

  const sanitizedContent = DOMPurify.sanitize(documentContent.body.innerHTML)
  const safeDocument = new DOMParser().parseFromString(sanitizedContent, 'text/html')
  safeDocument.querySelectorAll('a[href]').forEach((anchor) => {
    if (/^https?:/i.test(anchor.getAttribute('href') || '')) {
      anchor.setAttribute('target', '_blank')
      anchor.setAttribute('rel', 'noopener noreferrer')
    }
  })
  return safeDocument.body.innerHTML
}

export default function TissuePaperArticleContent({ html, videos }) {
  const contentRef = useRef(null)
  const renderedHtml = useMemo(() => {
    const source = videos
      ? serializeTissuePaperVideos(html, videos.filter((video) => parseYouTubeVideoId(video.url)))
      : html
    return prepareArticleContent(source)
  }, [html, videos])

  useEffect(() => {
    const root = contentRef.current
    if (!root) return undefined

    const playVideo = (event) => {
      const target = event.target instanceof Element ? event.target : event.target?.parentElement
      const button = target?.closest('.tissue-paper-video-play')
      if (!button || !root.contains(button)) return
      const videoId = parseYouTubeVideoId(`https://youtu.be/${button.dataset.videoId || ''}`)
      const preview = button.closest('.tissue-paper-video-preview')
      if (!videoId || !preview) return

      const iframe = document.createElement('iframe')
      iframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`
      iframe.title = button.dataset.videoTitle || 'YouTube video'
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
      iframe.referrerPolicy = 'strict-origin-when-cross-origin'
      iframe.loading = 'lazy'
      iframe.allowFullscreen = true
      const player = document.createElement('div')
      player.className = 'tissue-paper-video-frame'
      player.appendChild(iframe)
      preview.replaceWith(player)
    }

    root.addEventListener('click', playVideo)
    return () => root.removeEventListener('click', playVideo)
  }, [renderedHtml])

  return (
    <div
      ref={contentRef}
      className="reference-rich-content tissue-paper-article-content"
      dangerouslySetInnerHTML={{ __html: renderedHtml }}
    />
  )
}
