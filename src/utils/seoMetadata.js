import expressLogoUrl from '../image/express-udyojak-logo.png'

export const SITE_URL = 'https://expressudyojak.vercel.app'
export const SITE_NAME = 'Express Udyojak'
export const DEFAULT_SEO_IMAGE = /^https?:\/\//i.test(expressLogoUrl)
  ? expressLogoUrl
  : `${SITE_URL}${expressLogoUrl.startsWith('/') ? '' : '/'}${expressLogoUrl}`

function ensureMeta(attribute, key, content) {
  if (!content) return
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.setAttribute('content', content)
}

function absoluteImageUrl(image) {
  if (typeof image !== 'string' || !image.trim()) return DEFAULT_SEO_IMAGE
  const imageUrl = image.trim()
  if (/^https?:\/\//i.test(imageUrl)) return imageUrl
  if (imageUrl.startsWith('//')) return `https:${imageUrl}`
  return `${SITE_URL}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`
}

export function applySeoMetadata({
  title,
  description,
  canonicalPath,
  image,
  imageAlt,
  type = 'website',
  noindex = false,
  robotsIndex = true,
  robotsFollow,
  ogTitle,
  ogDescription,
  keywords,
  breadcrumbName,
}) {
  const canonicalUrl = `${SITE_URL}${canonicalPath?.startsWith('/') ? canonicalPath : `/${canonicalPath || ''}`}`
  const socialImage = absoluteImageUrl(image)
  const plainDescription = typeof description === 'string'
    ? description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    : ''
  const socialTitle = ogTitle || title
  const socialDescription = ogDescription
    ? ogDescription.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    : plainDescription
  const shouldFollow = robotsFollow ?? !noindex

  if (title) document.title = title
  ensureMeta('name', 'description', plainDescription)
  ensureMeta('name', 'robots', noindex || !robotsIndex
    ? `noindex,${shouldFollow ? 'follow' : 'nofollow'}`
    : `${shouldFollow ? 'index,follow' : 'index,nofollow'},max-image-preview:large,max-snippet:-1,max-video-preview:large`)
  ensureMeta('property', 'og:locale', 'mr_IN')
  ensureMeta('property', 'og:type', type)
  ensureMeta('property', 'og:site_name', SITE_NAME)
  ensureMeta('property', 'og:title', socialTitle)
  ensureMeta('property', 'og:description', socialDescription)
  ensureMeta('property', 'og:url', canonicalUrl)
  ensureMeta('property', 'og:image', socialImage)
  ensureMeta('property', 'og:image:alt', imageAlt || title)
  ensureMeta('name', 'twitter:card', 'summary_large_image')
  ensureMeta('name', 'twitter:title', socialTitle)
  ensureMeta('name', 'twitter:description', socialDescription)
  ensureMeta('name', 'twitter:image', socialImage)
  ensureMeta('name', 'twitter:image:alt', imageAlt || title)
  ensureMeta('name', 'twitter:site', '@MUdyojak')

  if (keywords?.length) ensureMeta('name', 'keywords', keywords.join(', '))
  else document.head.querySelector('meta[name="keywords"]')?.remove()

  let canonical = document.head.querySelector('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.setAttribute('rel', 'canonical')
    document.head.appendChild(canonical)
  }
  canonical.setAttribute('href', canonicalUrl)

  if (breadcrumbName) {
    let breadcrumb = document.head.querySelector('script[data-seo-schema="breadcrumb"]')
    if (!breadcrumb) {
      breadcrumb = document.createElement('script')
      breadcrumb.type = 'application/ld+json'
      breadcrumb.setAttribute('data-seo-schema', 'breadcrumb')
      document.head.appendChild(breadcrumb)
    }
    breadcrumb.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'मुख्यपृष्ठ', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: breadcrumbName, item: canonicalUrl },
      ],
    })
  }

  return canonicalUrl
}

export function normalizeSeoTitle(value) {
  const title = String(value || '')
    .replace(/marathiudyojak\.com/gi, SITE_NAME)
    .replace(/marathi\s+udyojak/gi, SITE_NAME)
    .trim()

  const withoutBrandSuffix = title.replace(/\s*[|–-]\s*Express Udyojak\s*$/i, '').trim()
  return withoutBrandSuffix && withoutBrandSuffix !== SITE_NAME
    ? `${withoutBrandSuffix} | ${SITE_NAME}`
    : SITE_NAME
}
