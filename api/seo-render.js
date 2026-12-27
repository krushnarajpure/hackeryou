import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const SITE_URL = 'https://expressudyojak.vercel.app'
const SITE_NAME = 'Express Udyojak'
const BACKEND_URL = (process.env.SEO_BACKEND_URL || 'https://hackeryou.onrender.com').replace(/\/+$/, '')
const SHELL_PATH = resolve(process.cwd(), 'dist', 'index.html')
const CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=3600'
const CANONICAL_ALIASES = new Map([
  ['/about', '/about-us'],
  ['/contact', '/contact-us'],
  ['/all-posts', '/articles'],
  ['/category/business-loans', '/business-loans'],
])

let cachedShell

const routeDefinitions = [
  { pattern: /^\/articles\/([^/]+)\/?$/, collection: 'article', endpoint: (slug) => `/api/articles/slug/${encodeURIComponent(slug)}` },
  { pattern: /^\/business-ideas\/([^/]+)\/?$/, collection: 'idea', endpoint: (slug) => `/api/business-ideas/${encodeURIComponent(slug)}` },
  { pattern: /^\/schemes\/([^/]+)\/?$/, collection: 'scheme', endpoint: (slug) => `/api/schemes/${encodeURIComponent(slug)}` },
  { pattern: /^\/page\/([^/]+)\/?$/, collection: 'page', endpoint: (slug) => `/api/pages/${encodeURIComponent(slug)}` },
  { pattern: /^\/stories\/([^/]+)\/?$/, collection: 'story', endpoint: (slug) => `/api/stories/${encodeURIComponent(slug)}` },
  { pattern: /^\/directory\/([^/]+)\/?$/, collection: 'business', endpoint: (slug) => /^[a-f\d]{24}$/i.test(slug) ? `/api/businesses/${encodeURIComponent(slug)}` : `/api/businesses/slug/${encodeURIComponent(slug)}` },
  { pattern: /^\/books\/([^/]+)\/?$/, collection: 'book', endpoint: (slug) => `/api/store/books/${encodeURIComponent(slug)}` },
  { pattern: /^\/privacy-policy-2\/?$/, collection: 'page', slug: 'privacy-policy-2', endpoint: (slug) => `/api/pages/${encodeURIComponent(slug)}` },
  { pattern: /^\/marathi-udyojak-whatsapp-group-telegram-group-facebook-group-udyojak-online\/?$/, collection: 'page', slug: 'marathi-udyojak-whatsapp-group-telegram-group-facebook-group-udyojak-online', endpoint: (slug) => `/api/pages/${encodeURIComponent(slug)}` },
]

const staticRouteMetadata = [
  { pattern: /^\/business\/20-litre-water-camper-manufacturing\/?$/, title: '२० लिटर वॉटर कॅम्पर व्यवसाय | मशीनरी, खर्च आणि नफा', description: '२० लिटर प्लास्टिक वॉटर कॅम्पर उत्पादन व्यवसायाची संपूर्ण माहिती. मशीनरी, कच्चा माल, मोल्ड, गुंतवणूक, उत्पादन खर्च, सप्लायर, सरकारी योजना आणि नफा समजून घ्या.', article: true, image: `${SITE_URL}/water-camper-manufacturing-cover.png`, imageAlt: '२० लिटर प्लास्टिक वॉटर कॅम्पर उत्पादन व्यवसाय' },
  { pattern: /^\/$/, title: 'EXPRESS उद्योजक | महाराष्ट्रातील व्यवसाय संधी.', description: 'महाराष्ट्रातील उद्योजकांसाठी मराठीत व्यवसाय कल्पना, उद्योग उभारणीचे मार्गदर्शन, मशीनरी व गुंतवणुकीची माहिती, सरकारी योजना आणि यशोगाथा वाचा.' },
  { pattern: /^\/follow\/?$/, title: 'Follow EXPRESS उद्योजक | अधिकृत सोशल मीडिया', description: 'EXPRESS उद्योजकच्या अधिकृत Instagram, Facebook, YouTube आणि WhatsApp चॅनेल्सवरील नवीन पोस्ट्स, व्हिडिओ आणि व्यवसाय अपडेट्स पाहा.' },
  { pattern: /^\/promotions\/?$/, title: 'व्यवसाय जाहिरात आणि प्रमोशन संधी | EXPRESS उद्योजक', description: 'तुमचा व्यवसाय, उत्पादन, मशीनरी किंवा प्रायोजित लेख महाराष्ट्रातील उद्योजक आणि व्यवसायविषयक वाचकांपर्यंत पोहोचवा.' },
  { pattern: /^\/business-ideas\/?$/, title: 'नवीन व्यवसाय कल्पना आणि कमी गुंतवणुकीचे उद्योग | Express Udyojak', description: 'Maharashtra मधील नवीन Small Business Ideas, कमी गुंतवणुकीचे Business Ideas आणि उद्योग सुरू करण्याची माहिती मराठीत मिळवा.' },
  { pattern: /^\/guidance\/?$/, title: 'व्यवसाय मार्गदर्शन | Express Udyojak', description: 'महाराष्ट्रातील उद्योजकांसाठी व्यवसाय सुरू करण्याचे मार्गदर्शन, नियोजन आणि उपयुक्त माहिती मराठीत वाचा.' },
  { pattern: /^\/schemes\/?$/, title: 'सरकारी योजना महाराष्ट्र उद्योजकांसाठी | Express Udyojak', description: 'Entrepreneurs आणि small businesses साठी सरकारी योजना, पात्रता आणि अर्ज प्रक्रिया याबद्दल मराठी माहिती वाचा.' },
  { pattern: /^\/business-loans\/?$/, title: 'व्यवसाय कर्ज आणि व्यवसायासाठी आर्थिक मदत | Express Udyojak', description: 'व्यवसाय कर्ज, लघउद्योजक वित्तपुरवठा आणि उपलब्ध योजना याबद्दल मराठी मार्गदर्शन वाचा.' },
  { pattern: /^\/articles\/?$/, title: 'सर्व नवीन पोस्ट आणि उद्योजकता लेख | Express Udyojak', description: 'नवीन व्यवसाय कल्पना, उद्योग व्यवसाय माहिती, सरकारी योजना आणि Maharashtra business opportunities याबद्दल सर्व लेख वाचा.' },
  { pattern: /^\/all-posts\/?$/, title: 'सर्व मराठी उद्योजक लेख | Express Udyojak', description: 'व्यवसाय कल्पना, सरकारी योजना, मशीनरी, तंत्रज्ञान आणि उद्योजकता याबद्दल सर्व मराठी लेख एका ठिकाणी.' },
  { pattern: /^\/directory\/?$/, title: 'महाराष्ट्र व्यवसाय डिरेक्टरी | Express Udyojak', description: 'महाराष्ट्रातील व्यवसाय आणि उद्योजक माहिती एकाच ठिकाणी शोधा.' },
  { pattern: /^\/stories\/?$/, title: 'Marathi उद्योजक यशोगाथा | Express Udyojak', description: 'Marathi entrepreneurs आणि small business success stories प्रेरणादायी मराठी स्वरूपात वाचा.' },
  { pattern: /^\/books\/?$/, title: 'व्यवसाय पुस्तके आणि मार्गदर्शिका | Express Udyojak', description: 'व्यवसाय, उद्योजकता आणि Maharashtra entrepreneurship विषयक पुस्तके व मार्गदर्शिका.' },
  { pattern: /^\/about-us\/?$|^\/about\/?$/, title: 'आमच्याबद्दल | Express Udyojak', description: 'Express Udyojak चे उद्दिष्ट, मराठी उद्योजकांसाठी आमची माहितीसेवा आणि मूल्यमापन जाणून घ्या.' },
  { pattern: /^\/contact-us\/?$|^\/contact\/?$/, title: 'संपर्क करा | Express Udyojak', description: 'Express Udyojak टीमाशी व्यवसाय मार्गदर्शन किंवा website संबंधी प्रश्नांसाठी संपर्क साधा.' },
  { pattern: /^\/faq\/?$/, title: 'वारंवार विचारले जाणारे प्रश्न | Express Udyojak', description: 'Express Udyojak वेबसाइट, व्यवसाय लेख आणि माहिती सेवेबद्दल FAQ वाचा.' },
  { pattern: /^\/privacy-policy-2\/?$/, title: 'मराठी उद्योजक साइटची अतिरिक्त गोपनीयता माहिती | Express Udyojak', description: 'वापरकर्ता माहिती, data handling आणि अतिरिक्त गोपनीयता तपशील याबद्दल येथे स्वतंत्रपणे वाचा.' },
  { pattern: /^\/privacy-policy\/?$/, title: 'Privacy Policy | Express Udyojak', description: 'Express Udyojak वेबसाइटच्या privacy policy आणि data handling बाबतची माहिती.' },
  { pattern: /^\/terms-and-conditions\/?$/, title: 'Terms आणि Conditions | Express Udyojak', description: 'Express Udyojak वेबसाइट वापरण्याच्या अटी व शर्ती वाचा.' },
  { pattern: /^\/dmca-notice\/?$/, title: 'कॉपीराइट सूचना (DMCA) | Express Udyojak', description: 'एक्सप्रेस उद्योजकवरील कॉपीराइटविषयक सूचना आणि सामग्रीबाबत तक्रार पाठवण्याची प्रक्रिया वाचा.' },
  { pattern: /^\/affiliate-disclosure-marathi-udyojak\/?$/, title: 'Affiliate Disclosure | Express Udyojak', description: 'Affiliate links, संभाव्य मोबदला आणि एक्सप्रेस उद्योजकचे पारदर्शकता धोरण जाणून घ्या.' },
  { pattern: /^\/marathi-udyojak-whatsapp-group-telegram-group-facebook-group-udyojak-online\/?$/, title: 'समुदाय माहिती | Express Udyojak', description: 'एक्सप्रेस उद्योजकच्या समुदाय आणि संपर्कविषयक माहिती वाचा.' },
  { pattern: /^\/category\/[^/]+\/?$|^\/business-loans\/?$|^\/business-licenses\/?$|^\/business-setup\/?$|^\/government-schemes\/?$|^\/machinery-equipment\/?$|^\/franchise-opportunities\/?$/, title: 'व्यवसाय आणि उद्योग लेख | Express Udyojak', description: 'महाराष्ट्रातील उद्योजकांसाठी संबंधित व्यवसाय कल्पना, सरकारी योजना, तंत्रज्ञान आणि उद्योगविषयक लेख वाचा.' },
]

const privateRoutePatterns = [
  /^\/admin(?:\/|$)/,
  /^\/auth(?:\/|$)/,
  /^\/cart(?:\/|$)/,
  /^\/checkout(?:\/|$)/,
  /^\/add-idea(?:\/|$)/,
  /^\/add-story(?:\/|$)/,
  /^\/add-business(?:\/|$)/,
  /^\/search(?:\/|$)/,
  /^\/article-preview(?:\/|$)/,
]

async function getShell() {
  if (!cachedShell) cachedShell = await readFile(SHELL_PATH, 'utf8')
  return cachedShell
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function escapeJsonForHtml(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

function plainText(value) {
  return String(value ?? '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

function descriptionFrom(values, maxLength = 160) {
  const text = values.map(plainText).find(Boolean) || ''
  const characters = Array.from(text)
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength - 1).join('')}…`
    : text
}

function normalizeTitle(value, fallback) {
  const source = plainText(value || fallback)
    .replace(/marathiudyojak\.com/gi, SITE_NAME)
    .replace(/marathi\s+udyojak/gi, SITE_NAME)
  const withoutBrand = source.replace(/\s*[|–-]\s*Express Udyojak\s*$/i, '').trim()
  return !withoutBrand || withoutBrand === SITE_NAME
    ? SITE_NAME
    : `${withoutBrand} | ${SITE_NAME}`
}

function canonicalPathFromRecord(value, fallbackPath) {
  if (typeof value !== 'string' || !value.trim()) return fallbackPath
  try {
    const canonical = new URL(value.trim(), SITE_URL)
    return canonical.origin === SITE_URL ? canonical.pathname || fallbackPath : fallbackPath
  } catch {
    return fallbackPath
  }
}

function absoluteImageUrl(image) {
  if (!image) return ''
  try {
    const url = new URL(image, SITE_URL)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}

function timestamp(value) {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : undefined
}

function metadataFor(collection, record, pathname) {
  const image = absoluteImageUrl(
    collection === 'article' ? record.ogImage || record.featuredImage || record.image
      : collection === 'idea' ? record.images?.[0]
        : collection === 'page' ? record.featuredImage
          : collection === 'book' ? record.coverImage
            : record.image
  )
  const titleValue = collection === 'idea' ? record.seo?.title
    : collection === 'article' || collection === 'page' || collection === 'book' ? record.seoTitle
      : record.seoTitle
  const fallbackTitle = collection === 'scheme' ? record.name || record.title
    : collection === 'business' ? record.businessName || record.name
      : record.title || record.name
  const defaultSeoTitle = collection === 'article' && record.category && record.category !== 'General'
    ? `${fallbackTitle} | ${record.category}`
    : fallbackTitle
  const title = normalizeTitle(titleValue || defaultSeoTitle, fallbackTitle)
  const ogTitle = plainText(
    collection === 'article' ? record.ogTitle
      : collection === 'idea' ? record.seo?.title
        : record.ogTitle
  ) || title
  let descriptionParts

  if (collection === 'article') {
    descriptionParts = [record.seoDescription, record.excerpt, record.subtitle, record.content]
  } else if (collection === 'idea') {
    descriptionParts = [record.seo?.description, record.description]
  } else if (collection === 'page') {
    descriptionParts = [record.seoDescription, record.excerpt, record.subtitle, record.content]
  } else if (collection === 'story') {
    descriptionParts = [record.seoDescription, record.summary, record.story]
  } else if (collection === 'business') {
    descriptionParts = [record.seoDescription, record.description, `${record.businessName || record.name} — ${record.category?.name || record.category || ''}, ${record.city || ''}.`]
  } else if (collection === 'book') {
    descriptionParts = [record.seoDescription, record.description]
  } else {
    descriptionParts = [record.seoDescription, record.description]
  }

  const description = descriptionFrom(descriptionParts)
  const ogDescription = plainText(
    collection === 'article' ? record.ogDescription
      : collection === 'idea' ? record.seo?.description
        : record.ogDescription
  ) || description
  const imageAlt = plainText(collection === 'article' ? record.imageAlt : collection === 'idea' ? record.title : record.title || record.name || record.businessName) || fallbackTitle
  const canonicalPath = canonicalPathFromRecord(
    collection === 'article' || collection === 'page' ? record.canonicalUrl : '',
    pathname
  )
  const canonicalUrl = `${SITE_URL}${canonicalPath}`
  const isArticle = collection === 'article'
  const parentPaths = {
    article: ['/articles', 'लेख'],
    idea: ['/business-ideas', 'व्यवसाय कल्पना'],
    scheme: ['/schemes', 'सरकारी योजना'],
    story: ['/stories', 'यशोगाथा'],
    business: ['/directory', 'व्यवसाय डिरेक्टरी'],
    book: ['/books', 'पुस्तके'],
  }
  const parent = parentPaths[collection]
  const breadcrumbItems = [
    { '@type': 'ListItem', position: 1, name: 'मुख्यपृष्ठ', item: `${SITE_URL}/` },
    ...(parent ? [{ '@type': 'ListItem', position: 2, name: parent[1], item: `${SITE_URL}${parent[0]}` }] : []),
    { '@type': 'ListItem', position: parent ? 3 : 2, name: fallbackTitle, item: canonicalUrl },
  ]
  const schema = isArticle
    ? {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: fallbackTitle,
      description,
      ...(image ? { image: [image] } : {}),
      ...(timestamp(record.publicationDate) ? { datePublished: timestamp(record.publicationDate) } : {}),
      ...(timestamp(record.updatedAt || record.publicationDate) ? { dateModified: timestamp(record.updatedAt || record.publicationDate) } : {}),
      author: { '@type': 'Person', name: record.authorName || 'मराठी उद्योजक' },
      publisher: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/` },
      inLanguage: 'mr',
      mainEntityOfPage: canonicalUrl,
    }
    : {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: fallbackTitle,
      description,
      url: canonicalUrl,
      inLanguage: 'mr',
      about: { '@type': 'Thing', name: fallbackTitle },
      ...(image ? { primaryImageOfPage: { '@type': 'ImageObject', url: image } } : {}),
    }

  const robotsIndex = collection === 'article' ? record.robotsIndex !== false : true
  const robotsFollow = collection === 'article' ? record.robotsFollow !== false : true
  return {
    title,
    ogTitle,
    ogDescription,
    description,
    canonicalUrl,
    image,
    imageAlt,
    type: isArticle ? 'article' : 'website',
    schema,
    breadcrumbItems,
    robots: `${robotsIndex ? 'index' : 'noindex'},${robotsFollow ? 'follow' : 'nofollow'},max-image-preview:large,max-snippet:-1,max-video-preview:-1`,
  }
}

function replaceHeadMetadata(html, metadata, robots = 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1') {
  let result = html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\b(?=[^>]*\bname=["'](?:description|robots|twitter:card|twitter:title|twitter:description|twitter:image)["'])[^>]*\/?>/gi, '')
    .replace(/<meta\b(?=[^>]*\bproperty=["'](?:og:locale|og:type|og:site_name|og:title|og:description|og:url|og:image)["'])[^>]*\/?>/gi, '')
    .replace(/<link\b(?=[^>]*\brel=["']canonical["'])[^>]*\/?>/gi, '')
    .replace(/<script\b(?=[^>]*\bdata-server-seo=["'])[^>]*>[\s\S]*?<\/script>/gi, '')

  const tags = [
    `<title>${escapeHtml(metadata.title)}</title>`,
    `<meta name="description" content="${escapeHtml(metadata.description)}">`,
    `<meta name="robots" content="${robots}">`,
    `<link rel="canonical" href="${escapeHtml(metadata.canonicalUrl)}">`,
    '<meta property="og:locale" content="mr_IN">',
    `<meta property="og:type" content="${metadata.type}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:title" content="${escapeHtml(metadata.ogTitle || metadata.title)}">`,
    `<meta property="og:description" content="${escapeHtml(metadata.ogDescription || metadata.description)}">`,
    `<meta property="og:url" content="${escapeHtml(metadata.canonicalUrl)}">`,
    `<meta name="twitter:card" content="${metadata.image ? 'summary_large_image' : 'summary'}">`,
    `<meta name="twitter:title" content="${escapeHtml(metadata.ogTitle || metadata.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(metadata.ogDescription || metadata.description)}">`,
  ]
  if (metadata.image) {
    tags.push(`<meta property="og:image" content="${escapeHtml(metadata.image)}">`)
    tags.push(`<meta property="og:image:alt" content="${escapeHtml(metadata.imageAlt || metadata.title)}">`)
    tags.push(`<meta name="twitter:image" content="${escapeHtml(metadata.image)}">`)
    tags.push(`<meta name="twitter:image:alt" content="${escapeHtml(metadata.imageAlt || metadata.title)}">`)
  }
  tags.push(
    `<script type="application/ld+json" data-server-seo="entity">${escapeJsonForHtml(metadata.schema)}</script>`,
    `<script type="application/ld+json" data-server-seo="breadcrumb">${escapeJsonForHtml({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: metadata.breadcrumbItems,
    })}</script>`
  )

  return result.replace(/<\/head>/i, `${tags.join('')}\n</head>`)
}

function sendHtml(res, statusCode, html, headers = {}, method = 'GET') {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  Object.entries(headers).forEach(([name, value]) => res.setHeader(name, value))
  res.end(method === 'HEAD' ? undefined : html)
}

export default async function handler(req, res) {
  let shell
  try {
    shell = await getShell()
  } catch (error) {
    console.error('SEO HTML shell could not be loaded:', error)
    sendHtml(res, 500, 'Unable to load the website.')
    return
  }

  const rawPath = Array.isArray(req.query?.path) ? req.query.path[0] : req.query?.path
  const pathname = typeof rawPath === 'string' && rawPath.startsWith('/') ? rawPath : `/${rawPath || ''}`
  const route = routeDefinitions.find((definition) => definition.pattern.test(pathname))
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
    sendHtml(res, 404, replaceHeadMetadata(shell, {
      title: `${SITE_NAME} | Page not found`,
      description: 'हा पृष्ठ उपलब्ध नाही.',
      canonicalUrl: `${SITE_URL}${pathname}`,
      type: 'website',
      image: '',
      schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Page not found', inLanguage: 'mr' },
      breadcrumbItems: [],
    }, 'noindex,nofollow'), { 'Cache-Control': 'no-store' }, req.method)
    return
  }
  if (!route) {
    const staticRoute = staticRouteMetadata.find((definition) => definition.pattern.test(pathname))
    const isPrivate = privateRoutePatterns.some((pattern) => pattern.test(pathname))
    if (staticRoute) {
      const normalizedPath = pathname.replace(/\/+$/, '') || '/'
      const canonicalPath = CANONICAL_ALIASES.get(normalizedPath) || normalizedPath
      const metadata = {
        title: staticRoute.title,
        description: staticRoute.description,
        canonicalUrl: `${SITE_URL}${canonicalPath}`,
        type: staticRoute.article ? 'article' : 'website',
        image: staticRoute.image || `${SITE_URL}/favicon.png`,
        imageAlt: staticRoute.imageAlt || 'Express Udyojak',
        schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: staticRoute.title, description: staticRoute.description, url: `${SITE_URL}${canonicalPath}`, inLanguage: 'mr' },
        breadcrumbItems: canonicalPath === '/'
          ? []
          : [
            { '@type': 'ListItem', position: 1, name: 'मुख्यपृष्ठ', item: `${SITE_URL}/` },
            { '@type': 'ListItem', position: 2, name: staticRoute.title.replace(` | ${SITE_NAME}`, ''), item: `${SITE_URL}${canonicalPath}` },
          ],
      }
      sendHtml(res, 200, replaceHeadMetadata(shell, metadata), { 'Cache-Control': CACHE_CONTROL }, req.method)
      return
    }
    if (isPrivate) {
      const canonicalPath = pathname.replace(/\/+$/, '') || '/'
      const metadata = {
        title: `${SITE_NAME} | Private page`,
        description: 'This private page is not intended for search indexing.',
        canonicalUrl: `${SITE_URL}${canonicalPath}`,
        type: 'website',
        image: '',
        schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Private page', inLanguage: 'mr' },
        breadcrumbItems: [],
      }
      sendHtml(res, 200, replaceHeadMetadata(shell, metadata, 'noindex,nofollow'), { 'Cache-Control': 'no-store' }, req.method)
      return
    }
    sendHtml(res, 404, replaceHeadMetadata(shell, {
      title: `${SITE_NAME} | Page not found`,
      description: 'हा पृष्ठ उपलब्ध नाही.',
      canonicalUrl: SITE_URL,
      type: 'website',
      image: '',
      schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Page not found', inLanguage: 'mr' },
      breadcrumbItems: [],
    }, 'noindex,nofollow'), { 'Cache-Control': 'no-store' }, req.method)
    return
  }

  const match = pathname.match(route.pattern)
  const rawSlug = route.slug ? '' : match?.[1] || ''
  let slug = route.slug || ''
  try {
    if (!slug && match) slug = decodeURIComponent(match[1])
  } catch {
    sendHtml(res, 400, shell, { 'Cache-Control': 'no-store' }, req.method)
    return
  }
  let fallbackPath = pathname.replace(/\/+$/, '') || '/'
  const slugCandidates = route.slug || !rawSlug || rawSlug === slug ? [slug] : [slug, rawSlug]

  let record
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 7000)
    let response
    let resolvedSlug = slugCandidates[0]
    try {
      for (const candidate of slugCandidates) {
        resolvedSlug = candidate
        response = await fetch(`${BACKEND_URL}${route.endpoint(candidate)}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        })
        if (response.status !== 404) break
      }
    } finally {
      clearTimeout(timeout)
    }
    if (response.status === 404) {
      sendHtml(res, 404, replaceHeadMetadata(shell, {
        title: `${SITE_NAME} | Page not found`,
        description: 'हा पृष्ठ उपलब्ध नाही.',
        canonicalUrl: `${SITE_URL}${fallbackPath}`,
        type: 'website',
        image: '',
        schema: { '@context': 'https://schema.org', '@type': 'WebPage', name: 'Page not found', inLanguage: 'mr' },
        breadcrumbItems: [],
      }, 'noindex,nofollow'), { 'Cache-Control': 'no-store' }, req.method)
      return
    }
    if (resolvedSlug === rawSlug && rawSlug !== slug && match) {
      fallbackPath = pathname.replace(match[1], encodeURIComponent(rawSlug))
    }
    if (!response.ok) throw new Error(`Metadata API returned ${response.status}`)
    const payload = await response.json()
    record = payload?.[route.collection]
    if (!record || typeof record !== 'object') throw new Error(`Metadata API response is missing ${route.collection}`)
  } catch (error) {
    console.error(`SEO metadata lookup failed for ${fallbackPath}:`, error)
    sendHtml(res, 503, shell, { 'Cache-Control': 'no-store', 'Retry-After': '30' }, req.method)
    return
  }

  const metadata = metadataFor(route.collection, record, fallbackPath)
  sendHtml(res, 200, replaceHeadMetadata(shell, metadata, metadata.robots), { 'Cache-Control': CACHE_CONTROL }, req.method)
}
