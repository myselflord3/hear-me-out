'use client'

import { ArrowDown, ArrowUpRight, CircleDot, Menu, Play, Volume2, VolumeX, X } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

interface ReelItem {
  number: string
  title: string
  tone: string
  videoSrc: string
  url: string
}

const reels: ReelItem[] = [
  {
    number: '01',
    title: 'Can we disagree better?',
    tone: 'bg-ink',
    videoSrc: '/reels/reel-1.mp4',
    url: 'https://www.instagram.com/reel/DdOXIpaskCr/',
  },
  {
    number: '02',
    title: 'The city is a classroom.',
    tone: 'bg-red',
    videoSrc: '/reels/reel-2.mp4',
    url: 'https://www.instagram.com/reel/DbGj8wQhBLQ/',
  },
  {
    number: '03',
    title: 'Hot takes, cold drinks.',
    tone: 'bg-yellow',
    videoSrc: '/reels/reel-3.mp4',
    url: 'https://www.instagram.com/reel/Dc05BMcsmk_/',
  },
]

const M8_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSeEKuIYpuhLFj4PFbN-Ff9stTfwTPJOW_XEem3wOJ_o2dA61g/viewform'

const archive = [
  { number: 'M07', title: 'Labels don\'t define relationships, they limit them', date: '29th November', href: '/m7' },
  { number: 'M06', title: 'Hear Me Out: We Are All Evil', date: '31st October', href: '/m6' },
  { number: 'M05', title: 'Hear Me Out: Movie or Experience?', date: '10th October', href: '/m5' },
  { number: 'M04', title: 'Does celebrity worship have gone too far?', date: '19th September', href: '/m4' },
  { number: 'M03', title: 'Are Teachers Necessary In The Age Of AI?', date: '5th September' },
  { number: 'M02', title: 'Social Media Made Us Perform Our lives Instead Of Live Them?', date: '22nd August' },
  { number: 'M01', title: 'Expensive Things Are Genuinely Better?', date: '8th August' },
]


function BrandMark() {
  return (
    <a href="#top" className="brand-mark" aria-label="HEAR. ME. OUT. home">
      <span>HEAR.</span>
      <span>ME.</span>
      <span>OUT.</span>
    </a>
  )
}

function ReelVideoCard({
  reel,
  isAudioActive,
  onToggleAudio,
}: {
  reel: ReelItem
  isAudioActive: boolean
  onToggleAudio: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [progress, setProgress] = useState(0)

  // Scroll-triggered autoplay: plays when scrolled into view, pauses when scrolled out
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const playPromise = video.play()
            if (playPromise !== undefined) {
              playPromise.then(() => setIsPlaying(true)).catch(() => {})
            }
          } else {
            video.pause()
            setIsPlaying(false)
          }
        })
      },
      { threshold: 0.25 }
    )

    observer.observe(video)
    return () => observer.disconnect()
  }, [])

  // Sync mute attribute with isAudioActive
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = !isAudioActive
      if (isAudioActive && videoRef.current.paused) {
        videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {})
      }
    }
  }, [isAudioActive])

  const handleSoundClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    onToggleAudio()
  }

  const togglePlay = () => {
    if (!videoRef.current) return
    if (videoRef.current.paused) {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {})
    } else {
      videoRef.current.pause()
      setIsPlaying(false)
    }
  }

  const handleTimeUpdate = () => {
    if (videoRef.current && videoRef.current.duration) {
      setProgress((videoRef.current.currentTime / videoRef.current.duration) * 100)
    }
  }

  return (
    <div
      className={`reel-video-card ${reel.tone}`}
      onClick={togglePlay}
      role="region"
      aria-label={reel.title}
    >
      <video
        ref={videoRef}
        src={reel.videoSrc}
        playsInline
        muted={!isAudioActive}
        loop
        preload="metadata"
        onTimeUpdate={handleTimeUpdate}
        className="reel-native-video"
      />

      <div className="reel-gradient-overlay" aria-hidden="true" />

      {/* Top overlay with audio toggle only (reel badges removed) */}
      <div className="reel-overlay-top">
        <button
          type="button"
          onClick={handleSoundClick}
          className={`reel-sound-toggle ${isAudioActive ? 'is-active' : ''}`}
          aria-label={isAudioActive ? 'Mute video audio' : 'Turn on video audio'}
        >
          {isAudioActive ? (
            <>
              <Volume2 size={13} />
              <span>Audio On</span>
            </>
          ) : (
            <>
              <VolumeX size={13} />
              <span>Tap for Audio</span>
            </>
          )}
        </button>
      </div>

      {/* Pause indicator */}
      {!isPlaying && (
        <div className="reel-center-play-indicator" aria-hidden="true">
          <Play size={28} fill="currentColor" />
        </div>
      )}

      {/* Bottom overlay with title and progress bar (Instagram redirect removed) */}
      <div className="reel-overlay-bottom">
        <div className="reel-progress-track">
          <div className="reel-progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="reel-bottom-content">
          <strong className="reel-video-title">{reel.title}</strong>
        </div>
      </div>
    </div>
  )
}

export default function Page() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeAudioReel, setActiveAudioReel] = useState<string | null>(null)

  // Catch OAuth callback redirect if Supabase falls back to root with ?code= or #access_token
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    const returnTo = localStorage.getItem('hmo_auth_return_to') || '/m8'
    
    if (code) {
      localStorage.removeItem('hmo_auth_return_to')
      window.location.replace(`/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(returnTo)}`)
      return
    }

    if (window.location.hash && window.location.hash.includes('access_token')) {
      localStorage.removeItem('hmo_auth_return_to')
      window.location.replace(`${returnTo}${window.location.hash}`)
    }
  }, [])

  return (
    <main id="top" className="site-shell">
      <div className="grain" aria-hidden="true" />
      <header className="site-header">
        <BrandMark />
        <nav className={menuOpen ? 'nav-links is-open' : 'nav-links'} aria-label="Main navigation">
          <a href="#m08" onClick={() => setMenuOpen(false)}>M08</a>
          <Link href="/m8" onClick={() => setMenuOpen(false)}>Live Vote</Link>
          <a href="#why" onClick={() => setMenuOpen(false)}>Why we meet</a>
          <a href="#archive" onClick={() => setMenuOpen(false)}>Archive</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
        </nav>
        <div className="header-actions">
          <a href={M8_FORM_URL} target="_blank" rel="noopener noreferrer" className="button button-small button-black">Register <ArrowUpRight size={15} /></a>
          <button className="menu-button" onClick={() => setMenuOpen((value) => !value)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}>
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      <section className="hero section-pad">
        <div className="hero-copy">
          <p className="eyebrow"><CircleDot size={12} fill="currentColor" /> An Ahmedabad community for curious people • Vol. 08</p>
          <h1>Say it<br /><span>out</span><i>.</i></h1>
          <p className="hero-intro">A room for ideas, opinions, and the conversations we usually keep in our heads. Our final debate of the year before we pretend everything changes on January 1.</p>
          <a href="#m08" className="button button-red">See what&apos;s next <ArrowDown size={18} /></a>
        </div>
        <div className="hero-poster" aria-label="A typographic poster for the Hear Me Out community">
          <div className="poster-sticker">NEW<br />YEAR<br />MYTH?</div>
          <div className="poster-word">HEAR<br /><span>ME</span><br />OUT</div>
          <div className="poster-doodle">✳</div>
          <p className="poster-caption">come curious.<br />leave questioning yourself.</p>
        </div>
        <div className="hero-note">Vol. 08 <span>•</span> 27 Dec 2026 <span>•</span> Ahmedabad, India</div>
      </section>

      <section className="marquee" aria-label="Community statement">
        <div className="marquee-track">HEAR ME OUT: RESOLUTIONS ARE ILLUSIONS <span>✳</span> NEW YEAR, NEW PROMISES, SAME OLD HABITS? <span>•</span> FINAL DEBATE OF THE YEAR <span>✳</span> 10 SPEAKERS + LIVE AUDIENCE <span>•</span> 27 DEC, MONKEY CAFE <span>✳</span></div>
      </section>

      <section id="m08" className="event-section section-pad">
        <div className="section-label"><span>01</span><span>The Next Motion • M08</span></div>
        <div className="event-grid">
          <div>
            <p className="eyebrow red-text">M08 / 27 DECEMBER 2026 / SUNDAY • 4:00 PM - 6:00 PM</p>
            <h2>Resolutions<br />are <em>Illusions.</em></h2>

            <div style={{ margin: '1.5rem 0 1.25rem', maxWidth: '460px' }}>
              <p style={{ fontSize: '1.05rem', lineHeight: 1.4, fontWeight: 800, margin: '0 0 0.65rem' }}>
                New year, new promises, same old habits?
              </p>
              <p style={{ fontSize: '0.88rem', lineHeight: 1.5, opacity: 0.85, margin: 0 }}>
                Join us for our final debate of the year as we question whether New Year resolutions are genuine attempts at self-improvement or just socially accepted delusions.
              </p>
            </div>

            {/* Participation Modes */}
            <div className="acts-grid-wrapper">
              <div className="act-card-item">
                <div className="act-card-top">
                  <span className="act-number-tag">01 / AS A SPEAKER</span>
                  <span className="act-badge-pill">10 Speakers Only</span>
                </div>
                <strong className="act-speaker-badge">Get on stage &amp; challenge the opposing team.</strong>
                <p className="act-desc-text">
                  Defend your perspective through rebuttals and unexpected scenarios. Accepting only 10 speakers, first-come, first-served. No prior debating experience needed.
                </p>
                <a href={M8_FORM_URL} target="_blank" rel="noopener noreferrer" className="act-action-link">
                  Register as Speaker or Audience →
                </a>
              </div>

              <div className="act-card-item">
                <div className="act-card-top">
                  <span className="act-number-tag">02 / AS AUDIENCE</span>
                  <span className="act-badge-pill">Debate + Live Vote</span>
                </div>
                <strong className="act-speaker-badge">Watch the debate, join interactive rounds &amp; have your say.</strong>
                <p className="act-desc-text">
                  Two opposing teams, heated arguments, fun conversations, and fresh perspectives. Bring your opinions and an open mind.
                </p>
                <Link href="/m8" className="act-action-link">
                  Cast Your Vote on Motion 08 →
                </Link>
              </div>
            </div>
          </div>

          <div className="event-details">
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.35rem, 2.3vw, 2.1rem)', lineHeight: 0.98, textTransform: 'uppercase', margin: '0 0 1rem', letterSpacing: '-0.03em' }}>
              Let&apos;s end the year with one last argument before we pretend everything changes on January 1.
            </h3>
            <p style={{ fontWeight: 800, fontSize: '0.8rem', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '1.5rem', color: 'var(--red)' }}>
              LIMITED SEATS. UNCOMFORTABLE QUESTIONS. COME CURIOUS. LEAVE QUESTIONING YOURSELF.
            </p>
            <div className="detail-list">
              <div><span>WHEN</span><strong>27 December, 2026 (Sunday)</strong></div>
              <div><span>TIME</span><strong>4:00 PM - 6:00 PM</strong></div>
              <div>
                <span>WHERE</span>
                <strong>
                  <a href="https://maps.app.goo.gl/FfU7cUoVTsCa2y3f7" target="_blank" rel="noopener noreferrer" className="location-link">
                    Monkey Cafe, Drive-in Road, Ahmedabad <ArrowUpRight size={13} />
                  </a>
                </strong>
              </div>
              <div><span>ENTRY</span><strong>₹400/- (Partially redeemable on F&amp;B at cafe)</strong></div>
              <div><span>FORMAT</span><strong>2 Opposing Teams + Rebuttals + Interactive Audience Rounds</strong></div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <a href={M8_FORM_URL} target="_blank" rel="noopener noreferrer" className="button button-red" style={{ width: '100%' }}>
                REGISTER NOW <ArrowUpRight size={17} />
              </a>
              <Link href="/m8" className="button button-black" style={{ width: '100%' }}>
                ENTER LIVE M08 BALLOT <ArrowUpRight size={17} />
              </Link>
            </div>
            <p className="microcopy">Only 10 speaker spots available (first-come, first-served). Open to everyone.</p>
          </div>
        </div>
      </section>

      <section id="why" className="why-section section-pad">
        <div className="section-label light-label"><span>02</span><span>Why we meet</span></div>
        <div className="why-grid">
          <h2>Because<br /><span>thinking</span><br />is better<br />out loud.</h2>
          <div className="why-copy">
            <p>HEAR. ME. OUT. is a recurring live conversation series for people who are not afraid of a strong opinion - or a better one.</p>
            <p>No panels. No experts on a stage. Just a prompt, a room, and the permission to be unfinished.</p>
            <div className="manifesto"><span>01</span><strong>Arrive curious.</strong><span>02</span><strong>Say the thing.</strong><span>03</span><strong>Listen for the plot twist.</strong></div>
          </div>
        </div>
      </section>

      <section className="reels-section section-pad">
        <div className="section-label">
          <span>03</span>
          <span>From the room</span>
          <a href="https://www.instagram.com/hearmeout.amd" target="_blank" rel="noopener noreferrer">
            See Instagram <ArrowUpRight size={14} />
          </a>
        </div>

        <div className="reels-grid">
          {reels.map((reel) => (
            <ReelVideoCard
              key={reel.number}
              reel={reel}
              isAudioActive={activeAudioReel === reel.number}
              onToggleAudio={() =>
                setActiveAudioReel((prev) => (prev === reel.number ? null : reel.number))
              }
            />
          ))}
        </div>
      </section>

      <section id="archive" className="archive-section section-pad">
        <div className="section-label"><span>04</span><span>The archive</span></div>
        <div className="archive-heading"><h2>Previously<br /><em>out loud.</em></h2><p>Every motion leaves a mark.<br />Here are a few we&apos;re still thinking about.</p></div>
        <div className="archive-list">
          {archive.map((item) => (
            <div className="archive-row" key={item.number}>
              <span>{item.number}</span>
              <strong>
                {item.href ? (
                  <Link href={item.href} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                    {item.title}
                    <ArrowUpRight size={13} style={{ opacity: 0.7 }} />
                  </Link>
                ) : (
                  item.title
                )}
              </strong>
              <small>{item.date}</small>
            </div>
          ))}
        </div>
      </section>

      <section className="photo-section section-pad" aria-label="Community photo collage">
        <div className="photo-card photo-card-one"><span>LOUD<br />THOUGHTS</span></div>
        <div className="photo-card photo-card-two"><span>GOOD<br />QUESTIONS</span></div>
        <div className="photo-note">A little less scrolling.<br />A little more showing up.</div>
      </section>

      <footer id="contact" className="site-footer section-pad">
        <div className="footer-top"><BrandMark /><p>Make room<br />for the thought.</p></div>
        <div className="footer-bottom">
          <a href="mailto:tanmay.d.kashyap@gmail.com">tanmay.d.kashyap@gmail.com</a>
          <a href="https://www.instagram.com/hearmeout.amd" target="_blank" rel="noopener noreferrer">Instagram <ArrowUpRight size={13} /></a>
          <span>© {new Date().getFullYear()} HEAR. ME. OUT.</span>
        </div>
      </footer>
    </main>
  )
}
