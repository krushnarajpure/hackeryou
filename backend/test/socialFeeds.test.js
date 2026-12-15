const assert = require('node:assert/strict');
const express = require('express');
const test = require('node:test');
const { createSocialFeedService, manualInstagramEmbeds } = require('../services/socialFeedService');
const { createSocialFeedRouter } = require('../routes/socialRoutes');

test('social feeds return explicit fallback states when API credentials are absent', async () => {
  const getSocialFeeds = createSocialFeedService({ env: {}, fetchImpl: async () => {
    throw new Error('Unexpected API request');
  } });
  const feeds = await getSocialFeeds();

  assert.equal(feeds.instagram.configured, false);
  assert.equal(feeds.facebook.fallbackAvailable, true);
  assert.equal(feeds.youtube.fallbackAvailable, false);
  assert.match(feeds.youtube.message, /not configured/);
});

test('configured feeds map public media without returning API credentials', async () => {
  const calls = [];
  const getSocialFeeds = createSocialFeedService({
    env: {
      INSTAGRAM_USER_ID: 'ig-user',
      INSTAGRAM_ACCESS_TOKEN: 'private-instagram-token',
      FACEBOOK_PAGE_ID: 'page-id',
      FACEBOOK_PAGE_ACCESS_TOKEN: 'private-facebook-token',
      YOUTUBE_CHANNEL_ID: 'UC1234567890123456789012',
      YOUTUBE_API_KEY: 'private-youtube-key',
    },
    fetchImpl: async (url) => {
      calls.push(String(url));
      if (String(url).includes('/media?')) {
        return Response.json({ data: [{ id: 'ig-1', caption: 'Instagram post', media_type: 'IMAGE', media_url: 'https://cdn.example/ig.jpg', permalink: 'https://instagram.com/p/abc/', timestamp: '2026-01-01T00:00:00Z' }] });
      }
      if (String(url).includes('/channels?')) {
        return Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'uploads-123' } } }] });
      }
      if (String(url).includes('/playlistItems?')) {
        return Response.json({ items: [{ contentDetails: { videoId: 'video-123', videoPublishedAt: '2026-01-02T00:00:00Z' }, snippet: { title: 'Latest video', thumbnails: { high: { url: 'https://cdn.example/video.jpg' } } } }] });
      }
      return Response.json({ data: [{ id: 'fb-1', message: 'Facebook post', created_time: '2026-01-03T00:00:00Z', full_picture: 'https://cdn.example/fb.jpg', permalink_url: 'https://facebook.com/post/1' }] });
    },
  });
  const feeds = await getSocialFeeds();
  const responseJson = JSON.stringify(feeds);

  assert.equal(feeds.instagram.posts[0].caption, 'Instagram post');
  assert.equal(feeds.facebook.posts[0].mediaUrl, 'https://cdn.example/fb.jpg');
  assert.equal(feeds.youtube.videos[0].id, 'video-123');
  assert.equal(feeds.youtube.playlistId, 'uploads-123');
  assert.equal(calls.length, 4);
  assert.doesNotMatch(responseJson, /private-(instagram-token|facebook-token|youtube-key)/);
});

test('manual Instagram embeds only accept official post, reel and video URLs', () => {
  assert.deepEqual(manualInstagramEmbeds([
    'https://www.instagram.com/p/abc/',
    'https://instagram.com/reel/xyz',
    'https://example.com/p/not-instagram',
    'https://instagram.com/accounts/login/',
  ].join(',')), [
    { url: 'https://www.instagram.com/p/abc/', type: 'p' },
    { url: 'https://www.instagram.com/reel/xyz/', type: 'reel' },
  ]);
});

test('social feeds endpoint returns cached JSON feed data', async (t) => {
  const app = express();
  app.use('/api/social', createSocialFeedRouter(async () => ({
    instagram: { posts: [], configured: false },
    facebook: { posts: [], configured: false },
    youtube: { videos: [], configured: false },
  })));
  const server = await new Promise((resolve) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/social/feeds`);
  const feeds = await response.json();

  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /s-maxage=300/);
  assert.equal(feeds.instagram.configured, false);
  assert.equal(feeds.facebook.configured, false);
  assert.equal(feeds.youtube.configured, false);
});
