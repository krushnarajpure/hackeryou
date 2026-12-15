const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v23.0';
const API_TIMEOUT_MS = 8000;

function manualInstagramEmbeds(value = '') {
  return value.split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      try {
        const url = new URL(item);
        const match = url.pathname.match(/^\/(p|reel|tv)\/([^/]+)\/?$/);
        if (!['instagram.com', 'www.instagram.com'].includes(url.hostname) || !match) return null;
        return { url: `https://www.instagram.com/${match[1]}/${match[2]}/`, type: match[1] };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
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
    const manualEmbeds = manualInstagramEmbeds(env.INSTAGRAM_MANUAL_POST_URLS);
    const configured = Boolean(env.INSTAGRAM_USER_ID && env.INSTAGRAM_ACCESS_TOKEN);
    const feed = unavailableFeed({
      configured,
      fallbackAvailable: manualEmbeds.length > 0,
      message: configured
        ? ''
        : 'Instagram feed API access is not configured. Add official public post URLs or open the profile.',
    });
    feed.manualEmbeds = manualEmbeds;
    if (!configured) return feed;

    try {
      const params = new URLSearchParams({
        fields: 'id,caption,media_type,media_url,permalink,thumbnail_url,timestamp',
        limit: '12',
        access_token: env.INSTAGRAM_ACCESS_TOKEN,
      });
      const data = await fetchJson(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(env.INSTAGRAM_USER_ID)}/media?${params}`,
        fetchImpl
      );
      feed.posts = (Array.isArray(data.data) ? data.data : []).map((post) => ({
        id: post.id,
        caption: post.caption || '',
        type: post.media_type || 'IMAGE',
        url: post.permalink || '',
        mediaUrl: post.media_type === 'VIDEO' ? post.thumbnail_url || '' : post.media_url || '',
        publishedAt: post.timestamp || '',
      }));
      feed.message = '';
    } catch {
      feed.message = 'Instagram posts could not be loaded. Check the Graph API access and token permissions.';
    }
    return feed;
  }

  async function getFacebookFeed() {
    const configured = Boolean(env.FACEBOOK_PAGE_ID && env.FACEBOOK_PAGE_ACCESS_TOKEN);
    const feed = unavailableFeed({
      configured,
      fallbackAvailable: true,
      message: configured
        ? ''
        : 'Facebook feed API access is not configured. The official Page Plugin is available as a fallback.',
    });
    if (!configured) return feed;

    try {
      const params = new URLSearchParams({
        fields: 'id,message,created_time,full_picture,permalink_url,type,attachments{media_type,media_url,url,subattachments}',
        limit: '12',
        access_token: env.FACEBOOK_PAGE_ACCESS_TOKEN,
      });
      const data = await fetchJson(
        `https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(env.FACEBOOK_PAGE_ID)}/posts?${params}`,
        fetchImpl
      );
      feed.posts = (Array.isArray(data.data) ? data.data : []).map((post) => {
        const attachment = post.attachments?.data?.[0];
        const media = attachment?.subattachments?.data?.[0]?.media;
        return {
          id: post.id,
          caption: post.message || '',
          type: attachment?.media_type || post.type || 'status',
          mediaUrl: media?.image?.src || attachment?.media_url || post.full_picture || '',
          url: post.permalink_url || '',
          publishedAt: post.created_time || '',
        };
      });
      feed.message = '';
    } catch {
      feed.message = 'Facebook posts could not be loaded. Check the Page token and permissions.';
    }
    return feed;
  }

  async function getYouTubeFeed() {
    const configured = Boolean(env.YOUTUBE_API_KEY && env.YOUTUBE_CHANNEL_ID);
    const playlistId = env.YOUTUBE_UPLOADS_PLAYLIST_ID
      || (env.YOUTUBE_CHANNEL_ID?.startsWith('UC') ? `UU${env.YOUTUBE_CHANNEL_ID.slice(2)}` : '');
    const feed = unavailableFeed({
      configured,
      fallbackAvailable: Boolean(playlistId),
      message: configured
        ? ''
        : 'YouTube Data API is not configured. Set an API key and channel ID, or use the uploads playlist embed.',
    });
    feed.playlistId = playlistId;
    if (!configured) return feed;

    try {
      const channelParams = new URLSearchParams({
        part: 'contentDetails',
        id: env.YOUTUBE_CHANNEL_ID,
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
        maxResults: '12',
        key: env.YOUTUBE_API_KEY,
      });
      const playlistData = await fetchJson(
        `https://www.googleapis.com/youtube/v3/playlistItems?${playlistParams}`,
        fetchImpl
      );
      feed.videos = (Array.isArray(playlistData.items) ? playlistData.items : [])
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
      feed.message = '';
    } catch {
      feed.message = 'YouTube videos could not be loaded. Check the API key, channel ID and quota.';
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

module.exports = { createSocialFeedService, manualInstagramEmbeds };
