# React + Vite

## Google Analytics 4

Set `NEXT_PUBLIC_GA_MEASUREMENT_ID` in `.env.local` for local development and in
the deployment environment for production. The application sends one page view
per React Router navigation. In GA4 Admin, keep Enhanced Measurement enabled for
scrolls and outbound clicks, but disable **Page changes based on browser history
events** to prevent duplicate page views.

## Social media hub

The `/follow` page links the official Instagram, Facebook, YouTube and WhatsApp
accounts and requests public feed data from `GET /api/social/feeds`. Feed API
credentials belong only in the backend deployment environment; do not add them
to Vite variables or frontend code.

Configure these variables on the backend host (or in `backend/.env` locally):

- `INSTAGRAM_USER_ID` and `INSTAGRAM_ACCESS_TOKEN` for the Instagram Graph API.
  The Instagram account must meet Meta's professional-account requirements and
  the token must have permission to read its media.
- `INSTAGRAM_MANUAL_POST_URLS` as a comma-separated list of public Instagram
  post, Reel or video URLs, newest first, when API access is unavailable. Up to
  three official embeds are shown; the page does not scrape the profile.
- `FACEBOOK_PAGE_ID` and `FACEBOOK_PAGE_ACCESS_TOKEN` for Page posts through
  Meta Graph API. Without these, the page uses Meta's Page Plugin, if the Page
  is public and the plugin is available in the visitor's region/browser.
- `FACEBOOK_MANUAL_POST_URLS` as a comma-separated list of public Facebook
  post, video or Reel URLs, newest first. The backend validates these URLs and
  the page uses Facebook's official post/video embed.
- `YOUTUBE_CHANNEL_ID` or `YOUTUBE_UPLOADS_PLAYLIST_ID` for YouTube's public
  Atom uploads feed; this does not need an API key. `YOUTUBE_VIDEO_IDS` can
  instead contain up to three public video IDs, newest first; the backend gets
  their actual titles and thumbnails through YouTube's oEmbed endpoint.
- `YOUTUBE_API_KEY` together with `YOUTUBE_CHANNEL_ID` for the YouTube Data API
  v3. Restrict the key to YouTube Data API v3 and keep it on the backend. The
  public feed is used as a fallback if the API is unavailable.
- `META_GRAPH_API_VERSION` to select a supported Graph API version (defaults to
  `v23.0`).

When feed credentials are not configured, the page shows official profile links
and available embeds/fallbacks rather than fabricated posts. Each section shows
up to the latest three items. Feed responses are cached briefly, so newly
published content can take a few minutes to appear.

## Comments and website analytics

- `POST /api/articles/:slug/comments` validates and rate-limits replies; new replies remain pending until an administrator approves them.
- `GET /api/admin/comments` lists comments and status counts. `PATCH /api/admin/comments/:articleId/:commentId` approves or rejects a comment; `DELETE` on the same path removes it. These endpoints require an authenticated admin with the corresponding permission.
- The frontend posts anonymous page views to `POST /api/analytics/pageview`. The backend stores an HMAC of a first-party browser ID and daily aggregates, not raw visitor IDs, IP addresses, or URL query strings.
- Authenticated administrators with `analytics:read` can view the aggregate visitor and page-view report at `GET /api/analytics/overview`. Counts begin when this tracking is deployed; earlier page-wide history is not available.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
