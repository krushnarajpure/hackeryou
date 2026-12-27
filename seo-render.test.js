import assert from 'node:assert/strict'
import test from 'node:test'
import handler from './api/seo-render.js'

function createResponseCapture(path, method = 'GET') {
  const response = {
    headers: {},
    statusCode: 200,
    setHeader(name, value) {
      this.headers[name.toLowerCase()] = value
    },
    end(body) {
      this.body = body
    },
  }
  return {
    request: { method, query: { path } },
    response,
  }
}

async function runHandler(path, method) {
  const { request, response } = createResponseCapture(path, method)
  await handler(request, response)
  return response
}

test('homepage metadata identifies the homepage as the preferred URL', async () => {
  const response = await runHandler('/')

  assert.equal(response.statusCode, 200)
  assert.match(response.body, /<title>EXPRESS उद्योजक \| महाराष्ट्रातील व्यवसाय संधी\.<\/title>/)
  assert.match(response.body, /name="description" content="महाराष्ट्रातील उद्योजकांसाठी मराठीत व्यवसाय कल्पना, उद्योग उभारणीचे मार्गदर्शन, मशीनरी व गुंतवणुकीची माहिती, सरकारी योजना आणि यशोगाथा वाचा\."/)
  assert.match(response.body, /name="robots" content="index,follow/)
  assert.match(response.body, /<link rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/">/)
  assert.match(response.body, /"@type":"Organization"/)
  assert.match(response.body, /"@type":"WebSite"/)
  assert.match(response.body, /href="\/favicon\.png"/)
  assert.match(response.body, /"logo":"https:\/\/expressudyojak\.vercel\.app\/favicon\.png"/)
  assert.equal(response.headers['x-robots-tag'], undefined)
  assert.equal((response.body.match(/rel="canonical"/g) || []).length, 1)
})

test('private routes remain noindex', async () => {
  for (const path of ['/admin', '/auth', '/search']) {
    const response = await runHandler(path)

    assert.equal(response.statusCode, 200)
    assert.match(response.body, /name="robots" content="noindex,nofollow"/)
  }
})

test('unsupported methods return a noindex not-found response', async () => {
  const response = await runHandler('/', 'POST')

  assert.equal(response.statusCode, 404)
  assert.match(response.body, /name="robots" content="noindex,nofollow"/)
})

test('public promotion page remains indexable', async () => {
  const response = await runHandler('/promotions')

  assert.equal(response.statusCode, 200)
  assert.match(response.body, /<title>व्यवसाय जाहिरात आणि प्रमोशन संधी \| EXPRESS उद्योजक<\/title>/)
  assert.match(response.body, /name="robots" content="index,follow/)
  assert.match(response.body, /<link rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/promotions">/)
})

test('follow page is server-rendered with indexable social hub metadata', async () => {
  const response = await runHandler('/follow')

  assert.equal(response.statusCode, 200)
  assert.match(response.body, /<title>Follow EXPRESS उद्योजक \| अधिकृत सोशल मीडिया<\/title>/)
  assert.match(response.body, /rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/follow"/)
  assert.match(response.body, /name="robots" content="index,follow/)
})

test('percent-encoded article slugs resolve and retain their canonical URL', async () => {
  const originalFetch = globalThis.fetch
  const requests = []
  globalThis.fetch = async (url) => {
    requests.push(String(url))
    if (requests.length === 1) return new Response(JSON.stringify({ message: 'Article not found' }), { status: 404 })
    return new Response(JSON.stringify({
      article: {
        title: 'कृषी योजना',
        slug: '%e0%a4%95',
        category: 'शेती',
        content: 'शेतीविषयक माहिती.',
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  try {
    const response = await runHandler('/articles/%e0%a4%95')

    assert.equal(response.statusCode, 200)
    assert.equal(requests.length, 2)
    assert.match(requests[0], /\/api\/articles\/slug\/%E0%A4%95$/i)
    assert.match(requests[1], /\/api\/articles\/slug\/%25e0%25a4%2595$/i)
    assert.match(response.body, /<link rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/articles\/%25e0%25a4%2595">/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('privacy policy keeps its own indexable canonical URL', async () => {
  const response = await runHandler('/privacy-policy')

  assert.equal(response.statusCode, 200)
  assert.match(response.body, /<title>Privacy Policy \| Express Udyojak<\/title>/)
  assert.match(response.body, /<link rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/privacy-policy">/)
  assert.doesNotMatch(response.body, /<link rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/">/)
})

test('business idea metadata is present once in the initial HTML', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({
    idea: {
      title: 'मशरूम शेती व्यवसाय',
      description: 'व्यवसाय सुरू करण्याबाबतचे मार्गदर्शन.',
      seo: {
        title: 'मशरूम शेती व्यवसाय मार्गदर्शक',
        description: 'मशरूम शेतीविषयी व्यवसाय मार्गदर्शन.',
        keywords: ['मशरूम व्यवसाय'],
      },
      images: [],
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })

  try {
    const response = await runHandler('/business-ideas/mushroom')
    assert.equal(response.statusCode, 200)
    assert.match(response.body, /<title>मशरूम शेती व्यवसाय मार्गदर्शक \| Express Udyojak<\/title>/)
    assert.match(response.body, /<meta name="description" content="मशरूम शेतीविषयी व्यवसाय मार्गदर्शन\.">/)
    assert.match(response.body, /<link rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/business-ideas\/mushroom">/)
    assert.match(response.body, /"@type":"WebPage"/)
    assert.equal((response.body.match(/name="description"/g) || []).length, 1)
    assert.equal((response.body.match(/rel="canonical"/g) || []).length, 1)
    assert.equal(response.headers['cache-control'], 'public, s-maxage=300, stale-while-revalidate=3600')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('article canonical URLs are restricted to the website origin', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({
    article: {
      title: 'Article title',
      category: 'Entrepreneurship',
      content: '<p>Article body</p>',
      canonicalUrl: 'https://other.example/duplicate',
      isPublished: true,
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } })

  try {
    const response = await runHandler('/articles/article-title')
    assert.match(response.body, /<title>Article title \| Entrepreneurship \| Express Udyojak<\/title>/)
    assert.match(response.body, /<link rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/articles\/article-title">/)
    assert.doesNotMatch(response.body, /other\.example/)
    assert.match(response.body, /"@type":"Article"/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('scheme and CMS page metadata use their published records', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (url) => {
    if (url.endsWith('/api/schemes/maharashtra-scheme')) {
      return new Response(JSON.stringify({
        scheme: { name: 'महाराष्ट्र योजना', description: 'योजनेचा अधिकृत तपशील.' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }
    return new Response(JSON.stringify({
      page: {
        title: 'वारंवार विचारले जाणारे प्रश्न',
        excerpt: 'व्यवसायाविषयी सामान्य प्रश्न.',
        content: '<p>पृष्ठाचा मजकूर.</p>',
        canonicalUrl: 'https://expressudyojak.vercel.app/help/faq',
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  try {
    const scheme = await runHandler('/schemes/maharashtra-scheme')
    assert.match(scheme.body, /<title>महाराष्ट्र योजना \| Express Udyojak<\/title>/)
    assert.match(scheme.body, /"@type":"WebPage"/)

    const page = await runHandler('/page/faq')
    assert.match(page.body, /<title>वारंवार विचारले जाणारे प्रश्न \| Express Udyojak<\/title>/)
    assert.match(page.body, /content="व्यवसायाविषयी सामान्य प्रश्न\."/)
    assert.match(page.body, /href="https:\/\/expressudyojak\.vercel\.app\/help\/faq"/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('missing published content returns a noindex 404 shell', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(JSON.stringify({ message: 'Page not found' }), { status: 404 })

  try {
    const response = await runHandler('/page/missing-page')
    assert.equal(response.statusCode, 404)
    assert.match(response.body, /name="robots" content="noindex,nofollow"/)
    assert.match(response.body, /rel="canonical" href="https:\/\/expressudyojak\.vercel\.app\/page\/missing-page"/)
  } finally {
    globalThis.fetch = originalFetch
  }
})
