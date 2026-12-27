import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownRight, ArrowLeft, ArrowRight, Camera, ExternalLink, Mail, Phone, Play, Video } from 'lucide-react'
import { useWebsiteSettings } from '../context/websiteSettings'
import expressLogoUrl from '../image/express-udyojak-logo.png'
import './FollowPage.css'

const EMPTY_FEED = {
  instagram: { posts: [], manualEmbeds: [], configured: false, fallbackAvailable: false, message: '' },
  facebook: { posts: [], configured: false, fallbackAvailable: true, message: '' },
  youtube: { videos: [], playlistId: '', configured: false, fallbackAvailable: false, message: '' },
}

function InstagramMark({ size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.6" cy="6.6" r=".8" fill="currentColor" /></svg>
}

function FacebookMark({ size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.6 1.6-1.6h1.7V3.8c-.3 0-1.3-.1-2.5-.1-2.4 0-4.1 1.5-4.1 4.2V10H7.5v3h2.7v8z" /></svg>
}

function YoutubeMark({ size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4" /><path d="m10 9 5 3-5 3z" fill="#fff" /></svg>
}

function safeSocialUrl(value) {
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/^www\./i, '').toLowerCase()
    const allowedHosts = ['instagram.com', 'facebook.com', 'youtube.com', 'youtu.be', 'wa.me', 'whatsapp.com']
    return url.protocol === 'https:' && allowedHosts.some((domain) => host === domain || host.endsWith(`.${domain}`))
      ? url.href
      : ''
  } catch {
    return ''
  }
}

function SocialLink({ href, children, className = '', ...props }) {
  const safeHref = safeSocialUrl(href)
  return (
    <a className={className} href={safeHref || undefined} target={safeHref ? '_blank' : undefined} rel={safeHref ? 'noopener noreferrer' : undefined} aria-disabled={!safeHref || undefined} tabIndex={safeHref ? undefined : -1} {...props}>
      {children}
    </a>
  )
}

function dateLabel(value) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('mr-IN', { dateStyle: 'medium' }).format(date)
}

function FeedCarousel({ items, renderItem, label }) {
  const trackRef = useRef(null)
  const scroll = (direction) => {
    trackRef.current?.scrollBy({ left: direction * Math.max(trackRef.current.clientWidth * 0.78, 260), behavior: 'smooth' })
  }
  if (!items.length) return null
  return (
    <div className="follow-carousel-wrap">
      <div className="follow-carousel-controls">
        <button type="button" onClick={() => scroll(-1)} aria-label={`${label} मागे स्क्रोल करा`}><ArrowLeft size={18} /></button>
        <button type="button" onClick={() => scroll(1)} aria-label={`${label} पुढे स्क्रोल करा`}><ArrowRight size={18} /></button>
      </div>
      <div className="follow-carousel" ref={trackRef} aria-label={label} tabIndex="0">
        {items.map((item, index) => <div className="follow-carousel-item" key={item.id || item.url || index}>{renderItem(item)}</div>)}
      </div>
    </div>
  )
}

function FeedSkeleton() {
  return (
    <div className="follow-carousel follow-skeleton-row" aria-label="पोस्ट लोड होत आहेत">
      {[0, 1, 2].map((item) => <div className="follow-skeleton-card" key={item}><span /><i /><i /></div>)}
    </div>
  )
}

function SectionHeading({ icon: Icon, label, title, href, action }) {
  return (
    <div className="follow-section-heading">
      <div className="follow-section-title">
        <span className={`follow-platform-icon follow-platform-${label.toLowerCase()}`}><Icon size={20} /></span>
        <div><small>{label}</small><h2>{title}</h2></div>
      </div>
      <SocialLink className="follow-section-action" href={href}>{action}<ExternalLink size={15} /></SocialLink>
    </div>
  )
}

function MessageState({ children, error = false }) {
  return <p className={`follow-message${error ? ' is-error' : ''}`} role={error ? 'alert' : 'status'}>{children}</p>
}

function InstagramSection({ feed, href, loading }) {
  const embedCards = feed.manualEmbeds || []
  const posts = feed.posts || []
  const items = (posts.length ? posts : embedCards).slice(0, 3)
  const renderItem = (item) => {
    if (item.url && !item.mediaUrl) {
      return <iframe className="follow-post-embed" src={`${item.url}embed/`} title="Instagram Reel or post" loading="lazy" allowFullScreen />
    }
    const isVideo = /video|reel|tv/i.test(String(item.type || ''))
    return (
      <SocialLink className="follow-post-card" href={item.url || href}>
        {item.mediaUrl
          ? <img src={item.mediaUrl} alt={item.caption || 'Instagram पोस्ट'} loading="lazy" />
          : <div className="follow-post-placeholder"><InstagramMark size={34} /><span>Instagram वर पोस्ट पाहा</span></div>}
        <span className="follow-post-overlay">{isVideo ? <Play size={20} fill="currentColor" /> : <ArrowDownRight size={20} />}</span>
        <div className="follow-post-copy">
          <strong>{isVideo ? 'Reel / Video' : 'Instagram पोस्ट'}</strong>
          {item.caption && <p>{item.caption}</p>}
          {dateLabel(item.publishedAt) && <small>{dateLabel(item.publishedAt)}</small>}
        </div>
      </SocialLink>
    )
  }
  return (
    <section className="follow-section" id="instagram">
      <SectionHeading icon={InstagramMark} label="Instagram" title="नवीन पोस्ट्स आणि Reels" href={href} action="Instagram वर पाहा" />
      {loading ? <FeedSkeleton /> : items.length
        ? <FeedCarousel items={items} renderItem={renderItem} label="Instagram पोस्ट्स" />
        : <div className="follow-empty">
          <div className="follow-empty-icon"><InstagramMark size={24} /></div>
          <div><strong>Instagram पोस्ट्स इथे दिसतील</strong><p>{feed.message || 'आमच्या अधिकृत प्रोफाइलवर नवीन पोस्ट्स आणि Reels पाहा.'}</p></div>
          <SocialLink className="follow-outline-button" href={href}>प्रोफाइल उघडा <ExternalLink size={15} /></SocialLink>
        </div>}
      <SocialLink className="follow-primary-button instagram-button" href={href}><InstagramMark size={18} /> Instagram वर Follow करा</SocialLink>
    </section>
  )
}

function FacebookSection({ feed, href, loading }) {
  const posts = (feed.posts || []).slice(0, 3)
  return (
    <section className="follow-section" id="facebook">
      <SectionHeading icon={FacebookMark} label="Facebook" title="ताज्या अपडेट्स" href={href} action="Facebook Page पाहा" />
      {loading ? <FeedSkeleton /> : posts.length
        ? <FeedCarousel items={posts} label="Facebook पोस्ट्स" renderItem={(item) => (
          item.embedUrl && (!item.mediaUrl || /video|reel/i.test(String(item.type || '')))
            ? <iframe className="follow-post-embed follow-facebook-embed" src={item.embedUrl} title="Facebook public post or Reel" loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" allowFullScreen />
            : (
          <SocialLink className="follow-post-card" href={item.url || href}>
            {item.mediaUrl ? <img src={item.mediaUrl} alt={item.caption || 'Facebook पोस्ट'} loading="lazy" /> : <div className="follow-post-placeholder"><FacebookMark size={34} /><span>Facebook अपडेट</span></div>}
            <span className="follow-post-overlay">{/video|reel/i.test(String(item.type || '')) ? <Play size={20} fill="currentColor" /> : <ArrowDownRight size={20} />}</span>
            <div className="follow-post-copy"><strong>{/video|reel/i.test(String(item.type || '')) ? 'Video / Reel' : 'Facebook अपडेट'}</strong>{item.caption && <p>{item.caption}</p>}{dateLabel(item.publishedAt) && <small>{dateLabel(item.publishedAt)}</small>}</div>
          </SocialLink>
          )
        )} />
        : <div className="follow-facebook-fallback">
          <p>{feed.message || 'Facebook Page वरील ताज्या सार्वजनिक पोस्ट्स.'}</p>
          <iframe
            title="EXPRESS उद्योजक Facebook Page updates"
            src={`https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(href)}&tabs=timeline&width=500&height=460&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false`}
            width="500"
            height="460"
            style={{ border: 0, overflow: 'hidden' }}
            scrolling="no"
            frameBorder="0"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
            loading="lazy"
          />
        </div>}
      <SocialLink className="follow-primary-button facebook-button" href={href}><FacebookMark size={18} /> Facebook Page Follow करा</SocialLink>
    </section>
  )
}

function YouTubeSection({ feed, href, loading }) {
  const videos = (feed.videos || []).slice(0, 3)
  const [playingVideo, setPlayingVideo] = useState('')
  return (
    <section className="follow-section" id="youtube">
      <SectionHeading icon={YoutubeMark} label="YouTube" title="नवीन व्हिडिओ" href={href} action="YouTube Channel पाहा" />
      {loading ? <FeedSkeleton /> : videos.length
        ? <FeedCarousel items={videos} label="YouTube व्हिडिओ" renderItem={(item) => (
          <article className="follow-video-card">
            {playingVideo === item.id
              ? <iframe className="follow-video-player-embed" src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.id)}?autoplay=1`} title={item.title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
              : <button className="follow-video-player" type="button" onClick={() => setPlayingVideo(item.id)} aria-label={`${item.title} इथे प्ले करा`}>
                <img src={item.thumbnail} alt="" loading="lazy" />
                <span><Play size={22} fill="currentColor" /></span>
              </button>}
            <div className="follow-video-copy"><h3>{item.title}</h3>{dateLabel(item.publishedAt) && <small>{dateLabel(item.publishedAt)}</small>}<a href={item.url} target="_blank" rel="noopener noreferrer">YouTube वर पहा <ExternalLink size={14} /></a></div>
          </article>
        )} />
        : feed.playlistId
          ? <div className="follow-playlist-fallback">
            <p>{feed.message || 'आमचे नवीन व्हिडिओ येथे पाहा.'}</p>
            <iframe title="EXPRESS उद्योजक YouTube uploads" src={`https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(feed.playlistId)}`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
          </div>
          : <div className="follow-empty">
            <div className="follow-empty-icon"><YoutubeMark size={24} /></div>
            <div><strong>YouTube व्हिडिओ लवकरच इथे दिसतील</strong><p>{feed.message || 'नवीन व्हिडिओंसाठी आमचा अधिकृत Channel पहा.'}</p></div>
            <SocialLink className="follow-outline-button" href={href}>Channel उघडा <ExternalLink size={15} /></SocialLink>
          </div>}
      <SocialLink className="follow-primary-button youtube-button" href={href}><YoutubeMark size={18} /> YouTube वर Subscribe करा</SocialLink>
    </section>
  )
}

export default function FollowPage() {
  const settings = useWebsiteSettings()
  const social = settings.social || {}
  const instagramUrl = social.instagram
  const facebookUrl = social.facebook
  const youtubeUrl = social.youtube
  const whatsappUrl = settings.whatsappUrl
  const [feedState, setFeedState] = useState({ status: 'loading', feeds: EMPTY_FEED, error: '' })
  const links = useMemo(() => [
    { label: 'Instagram', href: instagramUrl, icon: InstagramMark, className: 'instagram' },
    { label: 'Facebook', href: facebookUrl, icon: FacebookMark, className: 'facebook' },
    { label: 'YouTube', href: youtubeUrl, icon: YoutubeMark, className: 'youtube' },
  ], [instagramUrl, facebookUrl, youtubeUrl])

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/social/feeds', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Social feeds unavailable')))
      .then((feeds) => setFeedState({ status: 'success', feeds: { ...EMPTY_FEED, ...feeds }, error: '' }))
      .catch((error) => {
        if (error.name !== 'AbortError') setFeedState({
          status: 'error',
          feeds: EMPTY_FEED,
          error: 'Social feed API शी संपर्क होऊ शकला नाही. अधिकृत social links खाली उपलब्ध आहेत.',
        })
      })
    return () => controller.abort()
  }, [])

  return (
    <div className="follow-page">
      <section className="follow-hero">
        <div className="follow-hero-glow" aria-hidden="true" />
        <div className="follow-container follow-hero-content">
          <div className="follow-brand">
            <img src={expressLogoUrl} alt="EXPRESS उद्योजक लोगो" />
            <span>EXPRESS <strong>उद्योजक</strong></span>
          </div>
          <span className="follow-eyebrow">आमचा डिजिटल समुदाय</span>
          <h1>आमच्याशी सोशल मीडियावर <em>जोडा!</em></h1>
          <p>व्यवसाय कल्पना, उद्योग मार्गदर्शन आणि नवीन संधींसाठी EXPRESS उद्योजकच्या अधिकृत सोशल चॅनेल्सशी जोडा.</p>
          <div className="follow-hero-links">
            {links.map(({ label, href, icon: Icon, className }) => (
              <SocialLink href={href} className={`follow-hero-link ${className}`} key={label}>
                <Icon size={18} /><span>{label}</span><ExternalLink size={14} />
              </SocialLink>
            ))}
            <SocialLink href={whatsappUrl} className="follow-hero-link whatsapp"><span className="follow-whatsapp-mark">WA</span><span>WhatsApp</span><ExternalLink size={14} /></SocialLink>
          </div>
          <a className="follow-scroll-link" href="#instagram">Feeds पहा <ArrowDownRight size={16} /></a>
        </div>
        <div className="follow-hero-orbit follow-orbit-one" aria-hidden="true"><Camera /></div>
        <div className="follow-hero-orbit follow-orbit-two" aria-hidden="true"><Video /></div>
      </section>

      <main className="follow-container follow-main">
        {feedState.error && <MessageState error>{feedState.error}</MessageState>}
        <InstagramSection feed={feedState.feeds.instagram} href={instagramUrl} loading={feedState.status === 'loading'} />
        <FacebookSection feed={feedState.feeds.facebook} href={facebookUrl} loading={feedState.status === 'loading'} />
        <YouTubeSection feed={feedState.feeds.youtube} href={youtubeUrl} loading={feedState.status === 'loading'} />
        <section className="follow-contact" aria-label="EXPRESS उद्योजक संपर्क">
          <div className="follow-contact-brand">
            <img src={expressLogoUrl} alt="" loading="lazy" />
            <div><strong>EXPRESS उद्योजक</strong><p>मराठी उद्योजकांसाठी व्यवसाय कल्पना, मार्गदर्शन आणि संधी.</p></div>
          </div>
          <div className="follow-contact-links">
            <a href={`mailto:${settings.defaultEmail}`}><Mail size={17} />{settings.defaultEmail}</a>
            <a href={`tel:+91${String(settings.defaultPhone || '').replace(/\D/g, '').replace(/^91/, '')}`}><Phone size={17} />+91 {settings.defaultPhone}</a>
            <a href="/contact-us">संपर्क पृष्ठ <ExternalLink size={15} /></a>
          </div>
        </section>
      </main>
    </div>
  )
}
