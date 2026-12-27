const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v23.0';
const API_TIMEOUT_MS = 8000;
const MAX_FEED_ITEMS = 3;

function manualInstagramEmbeds(value = '') {
  return value.split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      try {
        const url = new URL(item);
        const match = url.pathname.match(/^\/(p|reel|tv)\/([^/]+)\/?$/);
        if (!['instagram.com', 'www.instagram.com'].includes(url.hostname) || !match) return null;
        return {
          id: `${match[1]}-${match[2]}`,
          url: `https://www.instagram.com/${match[1]}/${match[2]}/`,
          type: match[1],
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function facebookPluginUrl(value, type) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^(?:www|m)\./i, '').toLowerCase();
    if (url.protocol !== 'https:' || !['facebook.com', 'fb.watch'].includes(host)) return '';
    const plugin = type === 'video' ? 'video' : 'post';
    const params = new URLSearchParams({
      href: url.href,
      show_text: 'true',
      width: '500',
    });
    return `https://www.facebook.com/plugins/${plugin}.php?${params}`;
  } catch {
    return '';
  }
}

function manualFacebookPosts(value = '') {
  return value.split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      try {
        const url = new URL(item);
        const host = url.hostname.replace(/^www\./i, '').toLowerCase();
        if (url.protocol !== 'https:' || !['facebook.com', 'm.facebook.com', 'fb.watch'].includes(host)) return null;

        const path = url.pathname.toLowerCase();
        const isVideo = host === 'fb.watch'
          || /\/(?:videos?|reels?|reel|watch|live)(?:\/|$)/.test(path)
          || /\/share\/[rv](?:\/|$)/.test(path);
        const isPost = /\/(?:posts?|permalink\.php|photo|story\.php)(?:\/|$)/.test(path)
          || /\/share\/p(?:\/|$)/.test(path);
        if (!isVideo && !isPost) return null;

        const normalizedUrl = url.href;
        return {
          id: normalizedUrl,
          caption: '',
          type: isVideo ? 'video' : 'post',
          mediaUrl: '',
          url: normalizedUrl,
          embedUrl: facebookPluginUrl(normalizedUrl, isVideo ? 'video' : 'post'),
          publishedAt: '',
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .slice(0, MAX_FEED_ITEMS);
}

async function fetchJson(url, fetchImpl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Social API returned ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchText(url, fetchImpl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, {
      headers: { Accept: 'application/atom+xml, application/xml, text/xml' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Social feed returned ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

function decodeXml(value) {
  return String(value || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'");
}

function readXmlTag(xml, name) {
  const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = xml.match(new RegExp(`<${escapedName}\\b[^>]*>([\\s\\S]*?)<\\/${escapedName}>`, 'i'));
  return match ? decodeXml(match[1].trim()) : '';
}

function parseYouTubeFeed(xml) {
  return [...String(xml).matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)]
    .map(([, entry]) => {
      const id = readXmlTag(entry, 'yt:videoId');
      if (!/^[\w-]{11}$/.test(id)) return null;
      const thumbnail = entry.match(/<media:thumbnail\b[^>]*\burl=["']([^"']+)["']/i)?.[1];
      return {
        id,
        title: readXmlTag(entry, 'title'),
        description: '',
        thumbnail: decodeXml(thumbnail) || `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`,
        publishedAt: readXmlTag(entry, 'published'),
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`,
      };
    })
    .filter((item) => item?.title)
    .slice(0, MAX_FEED_ITEMS);
}

function parseYouTubeVideoIds(value = '') {
  return [...new Set(value.split(',').map((item) => item.trim()).filter((item) => /^[\w-]{11}$/.test(item)))]
    .slice(0, MAX_FEED_ITEMS);
}

function unavailableFeed({ configured, fallbackAvailable, message }) {
  return {
    posts: [],
    videos: [],
    configured,
    fallbackAvailable,
    message,
  };
}

function createSocialFeedService({ env = process.env, fetchImpl = fetch } = {}) {
  async function getInstagramFeed() {
    const manualEmbeds = manualInstagramEmbeds(env.INSTAGRAM_MANUAL_POST_URLS).slice(0, MAX_FEED_ITEMS);
    const configured = Boolean(env.INSTAGRAM_USER_ID && env.INSTAGRAM_ACCESS_TOKEN);
    const feed = unavailableFeed({
      configured,
      fallbackAvailable: manualEmbeds.length > 0,
      message: configured
        ? ''
        : manualEmbeds.length
          ? ''
          : 'Instagramसाठी public Reel URLs backend config मध्ये द्या; तोपर्यंत अधिकृत प्रोफाइलवर Reels पाहा.',
    });
    feed.manualEmbeds = manualEmbeds;
    if (!configured) return feed;

    try {
      const params = new URLSearchParams({
        fields: 'id,caption,media_type,media_url,permalink,thumbnail_url,timestamp',
        limit: String(MAX_FEED_ITEMS),
        access_token: env.INSTAGRAM_ACCESS_TOKEN,
      });
      const data = await fetchJson(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(env.INSTAGRAM_USER_ID)}/media?${params}`,
        fetchImpl
      );
      feed.posts = (Array.isArray(data.data) ? data.data : []).slice(0, MAX_FEED_ITEMS).map((post) => ({
        id: post.id,
        caption: post.caption || '',
        type: post.media_type || 'IMAGE',
        url: post.permalink || '',
        mediaUrl: post.media_type === 'VIDEO' ? post.thumbnail_url || '' : post.media_url || '',
        publishedAt: post.timestamp || '',
      }));
      feed.message = '';
    } catch {
      feed.message = manualEmbeds.length
        ? 'Graph API उपलब्ध नसल्यामुळे configured public Reels embeds दाखवत आहोत.'
        : 'Instagram posts load झाले नाहीत. Public Reel URLs जोडा किंवा अधिकृत प्रोफाइलवर पाहा.';
    }
    return feed;
  }

  async function getFacebookFeed() {
    const configured = Boolean(env.FACEBOOK_PAGE_ID && env.FACEBOOK_PAGE_ACCESS_TOKEN);
    const manualPosts = manualFacebookPosts(env.FACEBOOK_MANUAL_POST_URLS);
    const feed = unavailableFeed({
      configured,
      fallbackAvailable: true,
      message: configured
        ? ''
        : manualPosts.length
          ? ''
          : 'Facebook Page Plugin येथे उपलब्ध आहे; निवडक public posts/Reels साठी URLs backend config मध्ये द्या.',
    });
    feed.posts = manualPosts;
    if (!configured) return feed;

    try {
      const params = new URLSearchParams({
        fields: 'id,message,created_time,full_picture,permalink_url,type,attachments{media_type,media_url,url,subattachments}',
        limit: String(MAX_FEED_ITEMS),
        access_token: env.FACEBOOK_PAGE_ACCESS_TOKEN,
      });
      const data = await fetchJson(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(env.FACEBOOK_PAGE_ID)}/posts?${params}`,
        fetchImpl
      );
      const apiPosts = (Array.isArray(data.data) ? data.data : []).slice(0, MAX_FEED_ITEMS).map((post) => {
        const attachment = post.attachments?.data?.[0];
        const media = attachment?.subattachments?.data?.[0]?.media;
        const type = attachment?.media_type || post.type || 'status';
        const permalink = post.permalink_url || '';
        const isVideo = /video|reel/i.test(type) || /\/(?:videos?|reels?|reel|watch)(?:\/|$)/i.test(permalink);
        return {
          id: post.id,
          caption: post.message || '',
          type,
          mediaUrl: media?.image?.src || attachment?.media_url || post.full_picture || '',
          url: permalink,
          embedUrl: permalink ? facebookPluginUrl(permalink, isVideo ? 'video' : 'post') : '',
          publishedAt: post.created_time || '',
        };
      });
      feed.posts = apiPosts.length ? apiPosts : manualPosts;
      feed.message = '';
    } catch {
      feed.message = manualPosts.length
        ? 'Graph API उपलब्ध नसल्यामुळे configured public posts/Reels embeds दाखवत आहोत.'
        : 'Facebook posts load झाले नाहीत. Public post/Reel URLs जोडा किंवा Page Plugin वापरा.';
    }
    return feed;
  }

  async function getYouTubeFeed() {
    const channelId = env.YOUTUBE_CHANNEL_ID || '';
    const apiConfigured = Boolean(env.YOUTUBE_API_KEY && channelId);
    const playlistId = env.YOUTUBE_UPLOADS_PLAYLIST_ID
      || (channelId.startsWith('UC') ? `UU${channelId.slice(2)}` : '');
    const manualVideoIds = parseYouTubeVideoIds(env.YOUTUBE_VIDEO_IDS);
    const publicFeedConfigured = Boolean(channelId || playlistId);
    const configured = apiConfigured || publicFeedConfigured || manualVideoIds.length > 0;
    const feed = unavailableFeed({
      configured,
      fallbackAvailable: publicFeedConfigured || manualVideoIds.length > 0,
      message: configured
        ? ''
        : 'YouTubeसाठी channel ID, uploads playlist ID किंवा public video IDs backend config मध्ये द्या; तोपर्यंत अधिकृत Channel पहा.',
    });
    feed.playlistId = playlistId;

    if (apiConfigured) {
      try {
        const channelParams = new URLSearchParams({
          part: 'contentDetails',
          id: channelId,
          key: env.YOUTUBE_API_KEY,
        });
        const channelData = await fetchJson(
          `https://www.googleapis.com/youtube/v3/channels?${channelParams}`,
          fetchImpl
        );
        const uploadsPlaylistId = channelData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads || playlistId;
        if (!uploadsPlaylistId) throw new Error('YouTube uploads playlist is unavailable');
        feed.playlistId = uploadsPlaylistId;

        const playlistParams = new URLSearchParams({
          part: 'snippet,contentDetails',
          playlistId: uploadsPlaylistId,
          maxResults: String(MAX_FEED_ITEMS),
          key: env.YOUTUBE_API_KEY,
        });
        const playlistData = await fetchJson(
          `https://www.googleapis.com/youtube/v3/playlistItems?${playlistParams}`,
          fetchImpl
        );
        feed.videos = (Array.isArray(playlistData.items) ? playlistData.items : [])
          .slice(0, MAX_FEED_ITEMS)
          .map((item) => {
            const videoId = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
            if (!videoId) return null;
            return {
              id: videoId,
              title: item.snippet?.title || '',
              description: item.snippet?.description || '',
              thumbnail: item.snippet?.thumbnails?.high?.url
                || item.snippet?.thumbnails?.medium?.url
                || item.snippet?.thumbnails?.default?.url
                || `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
              publishedAt: item.contentDetails?.videoPublishedAt || item.snippet?.publishedAt || '',
              url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
            };
          })
          .filter(Boolean);
      } catch {
        feed.message = 'YouTube Data API load झाले नाही; public feed किंवा configured video IDs तपासत आहोत.';
      }
    }

    if (!feed.videos.length && publicFeedConfigured) {
      try {
        const feedParams = new URLSearchParams(
          channelId ? { channel_id: channelId } : { playlist_id: playlistId }
        );
        const xml = await fetchText(
          `https://www.youtube.com/feeds/videos.xml?${feedParams}`,
          fetchImpl
        );
        feed.videos = parseYouTubeFeed(xml);
        if (feed.videos.length) feed.message = '';
      } catch {
        feed.message = 'YouTube public feed load झाले नाही; configured video IDs किंवा Channel link वापरा.';
      }
    }

    if (!feed.videos.length && manualVideoIds.length) {
      const manualVideos = await Promise.all(manualVideoIds.map(async (id) => {
        const url = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
        try {
          const details = await fetchJson(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
            fetchImpl
          );
          if (!details.title || !details.thumbnail_url) return null;
          return {
            id,
            title: details.title,
            description: '',
            thumbnail: details.thumbnail_url,
            publishedAt: '',
            url,
          };
        } catch {
          return null;
        }
      }));
      feed.videos = manualVideos.filter(Boolean).slice(0, MAX_FEED_ITEMS);
      if (feed.videos.length) feed.message = '';
    }

    if (!feed.videos.length && !feed.message) {
      feed.message = 'अद्याप public YouTube videos उपलब्ध नाहीत; नवीन व्हिडिओंसाठी अधिकृत Channel पहा.';
    }
    return feed;
  }

  return async function getSocialFeeds() {
    const [instagram, facebook, youtube] = await Promise.all([
      getInstagramFeed(),
      getFacebookFeed(),
      getYouTubeFeed(),
    ]);
    return { instagram, facebook, youtube };
  };
}

module.exports = {
  createSocialFeedService,
  manualFacebookPosts,
  manualInstagramEmbeds,
  parseYouTubeFeed,
  parseYouTubeVideoIds,
};
