import assert from 'node:assert/strict'
import test from 'node:test'
import handler from './api/seo-render.js'

function createResponseCapture(path) {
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
    request: { method: 'GET', query: { path } },
    response,
  }
}

async function runHandler(path) {
  const { request, response } = createResponseCapture(path)
  await handler(request, response)
  return response
}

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
