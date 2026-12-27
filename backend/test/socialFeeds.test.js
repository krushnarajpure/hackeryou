const assert = require('node:assert/strict');
const express = require('express');
const test = require('node:test');
const {
  createSocialFeedService,
  manualFacebookPosts,
  manualInstagramEmbeds,
} = require('../services/socialFeedService');
const { createSocialFeedRouter } = require('../routes/socialRoutes');

test('social feeds return explicit fallback states when API credentials are absent', async () => {
  const getSocialFeeds = createSocialFeedService({ env: {}, fetchImpl: async () => {
    throw new Error('Unexpected API request');
  } });
  const feeds = await getSocialFeeds();

  assert.equal(feeds.instagram.configured, false);
  assert.equal(feeds.facebook.fallbackAvailable, true);
  assert.equal(feeds.youtube.fallbackAvailable, false);
  assert.match(feeds.youtube.message, /channel ID|public video IDs/);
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

test('configured platform APIs return only their three newest items', async () => {
  const calls = [];
  const getSocialFeeds = createSocialFeedService({
    env: {
      INSTAGRAM_USER_ID: 'ig-user',
      INSTAGRAM_ACCESS_TOKEN: 'instagram-token',
      FACEBOOK_PAGE_ID: 'page-id',
      FACEBOOK_PAGE_ACCESS_TOKEN: 'facebook-token',
      YOUTUBE_CHANNEL_ID: 'UC1234567890123456789012',
      YOUTUBE_API_KEY: 'youtube-key',
    },
    fetchImpl: async (url) => {
      const requestUrl = new URL(String(url));
      calls.push(requestUrl);
      if (requestUrl.pathname.endsWith('/media')) {
        return Response.json({ data: Array.from({ length: 4 }, (_, index) => ({
          id: `ig-${index + 1}`,
          permalink: `https://www.instagram.com/p/ig-${index + 1}/`,
          media_type: 'IMAGE',
          media_url: `https://cdn.example/ig-${index + 1}.jpg`,
        })) });
      }
      if (requestUrl.pathname.endsWith('/posts')) {
        return Response.json({ data: Array.from({ length: 4 }, (_, index) => ({
          id: `fb-${index + 1}`,
          full_picture: `https://cdn.example/fb-${index + 1}.jpg`,
          permalink_url: `https://www.facebook.com/expressudyojak/posts/fb-${index + 1}`,
        })) });
      }
      if (requestUrl.pathname.endsWith('/channels')) {
        return Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'uploads-id' } } }] });
      }
      return Response.json({ items: Array.from({ length: 4 }, (_, index) => ({
        contentDetails: { videoId: `video_0000${index + 1}` },
        snippet: { title: `Video ${index + 1}` },
      })) });
    },
  });

  const feeds = await getSocialFeeds();

  assert.equal(feeds.instagram.posts.length, 3);
  assert.equal(feeds.instagram.posts[0].id, 'ig-1');
  assert.equal(feeds.facebook.posts.length, 3);
  assert.equal(feeds.facebook.posts[0].id, 'fb-1');
  assert.equal(feeds.youtube.videos.length, 3);
  assert.equal(feeds.youtube.videos[0].id, 'video_00001');
  assert.ok(calls.some((url) => url.pathname.endsWith('/media') && url.searchParams.get('limit') === '3'));
  assert.ok(calls.some((url) => url.pathname.endsWith('/posts') && url.searchParams.get('limit') === '3'));
  assert.ok(calls.some((url) => url.pathname.endsWith('/playlistItems') && url.searchParams.get('maxResults') === '3'));
});

test('manual Instagram embeds only accept official post, reel and video URLs', () => {
  assert.deepEqual(manualInstagramEmbeds([
    'https://www.instagram.com/p/abc/',
    'https://instagram.com/reel/xyz',
    'https://example.com/p/not-instagram',
    'https://instagram.com/accounts/login/',
  ].join(',')), [
    { id: 'p-abc', url: 'https://www.instagram.com/p/abc/', type: 'p' },
    { id: 'reel-xyz', url: 'https://www.instagram.com/reel/xyz/', type: 'reel' },
  ]);
});

test('manual social URLs are validated, limited to three and use official embeds', async () => {
  const instagramUrls = [
    'https://www.instagram.com/reel/first/',
    'https://www.instagram.com/reel/second/',
    'https://www.instagram.com/p/third/',
    'https://www.instagram.com/reel/fourth/',
  ];
  const facebookUrls = [
    'https://www.facebook.com/expressudyojak/reel/first',
    'https://www.facebook.com/expressudyojak/posts/second',
    'https://fb.watch/third/',
    'https://www.facebook.com/expressudyojak/posts/fourth',
    'https://example.com/expressudyojak/posts/invalid',
    'https://www.facebook.com/people/udyojakexpress/61596853830702',
  ];
  const getSocialFeeds = createSocialFeedService({
    env: {
      INSTAGRAM_MANUAL_POST_URLS: instagramUrls.join(','),
      FACEBOOK_MANUAL_POST_URLS: facebookUrls.join(','),
    },
    fetchImpl: async () => { throw new Error('Unexpected API request'); },
  });

  const feeds = await getSocialFeeds();

  assert.equal(feeds.instagram.manualEmbeds.length, 3);
  assert.equal(feeds.facebook.posts.length, 3);
  assert.equal(feeds.facebook.posts[0].type, 'video');
  assert.equal(feeds.facebook.posts[1].type, 'post');
  assert.match(feeds.facebook.posts[0].embedUrl, /^https:\/\/www\.facebook\.com\/plugins\/video\.php\?/);
  assert.match(feeds.facebook.posts[1].embedUrl, /^https:\/\/www\.facebook\.com\/plugins\/post\.php\?/);
  assert.equal(manualFacebookPosts('https://example.com/posts/not-facebook').length, 0);
});

test('YouTube public Atom feed provides the latest three videos without an API key', async () => {
  const entries = ['video_00001', 'video_00002', 'video_00003', 'video_00004']
    .map((id, index) => `<entry><yt:videoId>${id}</yt:videoId><title>Video &amp; ${index + 1}</title><published>2026-01-0${index + 1}T00:00:00Z</published><media:group><media:thumbnail url="https://i.ytimg.com/vi/${id}/hqdefault.jpg" /></media:group></entry>`)
    .join('');
  const calls = [];
  const getSocialFeeds = createSocialFeedService({
    env: { YOUTUBE_CHANNEL_ID: 'UC1234567890123456789012' },
    fetchImpl: async (url) => {
      calls.push(String(url));
      return { ok: true, text: async () => `<feed>${entries}</feed>` };
    },
  });

  const feeds = await getSocialFeeds();

  assert.equal(calls.length, 1);
  assert.match(calls[0], /feeds\/videos\.xml\?channel_id=/);
  assert.equal(feeds.youtube.videos.length, 3);
  assert.equal(feeds.youtube.videos[0].title, 'Video & 1');
  assert.equal(feeds.youtube.videos[2].id, 'video_00003');
  assert.equal(feeds.youtube.videos[0].thumbnail, 'https://i.ytimg.com/vi/video_00001/hqdefault.jpg');
});

test('configured YouTube video IDs use oEmbed for real titles and thumbnails', async () => {
  const calls = [];
  const getSocialFeeds = createSocialFeedService({
    env: { YOUTUBE_VIDEO_IDS: 'video_00001,video_00002,video_00003,video_00004' },
    fetchImpl: async (url) => {
      calls.push(String(url));
      return Response.json({
        title: `Title ${calls.length}`,
        thumbnail_url: `https://i.ytimg.com/vi/video_0000${calls.length}/hqdefault.jpg`,
      });
    },
  });

  const feeds = await getSocialFeeds();

  assert.equal(calls.length, 3);
  assert.equal(feeds.youtube.videos.length, 3);
  assert.equal(feeds.youtube.videos[0].title, 'Title 1');
  assert.equal(feeds.youtube.videos[0].id, 'video_00001');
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
