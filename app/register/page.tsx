'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  ChevronLeft,
  CheckCircle2,
  Copy,
  Check,
  Upload,
  X,
  AlertCircle,
  RefreshCw,
  ArrowUpRight,
  Mic,
  Users,
} from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client'

const UPI_ID = 'dewangi02-1@okaxis'
const UPI_NUMBER = '9313645763'
const FEE_AMOUNT = 400

const STAND_OPTIONS = [
  'Resolutions are a tool for self-improvement.',
  'Resolutions are just socially accepted fantasies.',
]

/**
 * Compresses an image file in the browser via Canvas so 5-10MB phone screenshots
 * upload reliably in under a second as a compact JPEG data URL.
 */
async function compressScreenshot(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read image file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image format.'))
      img.onload = () => {
        const maxWidth = 1100
        const scale = img.width > maxWidth ? maxWidth / img.width : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result))
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.78))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export default function Motion08RegisterPage() {
  const [fullName, setFullName] = useState('')
  const [whatsappNumber, setWhatsappNumber] = useState('')
  const [stand, setStand] = useState('')
  const [role, setRole] = useState<'Speaker' | 'Audience' | ''>('')
  const [openingStatement, setOpeningStatement] = useState('')
  const [suggestedTopic, setSuggestedTopic] = useState('')

  const [screenshotFile, setScreenshotFile] = useState<File | null>(null)
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null)
  const [copiedUpi, setCopiedUpi] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [submittedRecord, setSubmittedRecord] = useState<{
    fullName: string
    whatsappNumber: string
    role: string
    stand: string
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const roleParam = params.get('role')
      if (roleParam === 'Speaker' || roleParam === 'Audience') {
        setRole(roleParam)
      }
    }
  }, [])

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID)
      setCopiedUpi(true)
      setTimeout(() => setCopiedUpi(false), 2200)
    } catch {
      // Fallback ignored if clipboard blocked
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please upload an image screenshot (JPG, PNG, or WEBP).')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('Screenshot must be under 10 MB.')
      return
    }

    try {
      setErrorMessage(null)
      const compressed = await compressScreenshot(file)
      setScreenshotFile(file)
      setScreenshotPreview(compressed)
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not process screenshot.')
    }
  }

  const clearScreenshot = () => {
    setScreenshotFile(null)
    setScreenshotPreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!fullName.trim()) {
      setErrorMessage('Please enter your name.')
      return
    }

    const digits = whatsappNumber.replace(/\D/g, '')
    if (digits.length < 10) {
      setErrorMessage('Please enter a valid 10-digit WhatsApp number.')
      return
    }

    if (!role) {
      setErrorMessage('Please select whether you are joining as a Speaker or Audience.')
      return
    }

    if (!screenshotPreview) {
      setErrorMessage('Please upload your ₹400/- UPI payment screenshot to complete registration.')
      return
    }

    if (!isSupabaseConfigured()) {
      setErrorMessage('Registration database is not configured. Please try again shortly.')
      return
    }

    setIsSubmitting(true)

    try {
      const supabase = createClient()
      const { error } = await supabase.from('registrations').insert({
        motion_id: 'm8',
        full_name: fullName.trim(),
        whatsapp_number: whatsappNumber.trim(),
        stand: stand || null,
        role,
        opening_statement: role === 'Speaker' ? openingStatement.trim() : openingStatement.trim() || null,
        payment_screenshot: screenshotPreview,
        suggested_topic: suggestedTopic.trim() || null,
        amount_inr: FEE_AMOUNT,
        status: 'pending_verification',
      })

      if (error) {
        setErrorMessage(error.message || 'Could not submit registration. Please try again.')
        setIsSubmitting(false)
        return
      }

      // Trigger email notification to organizers (non-blocking)
      fetch('/api/register/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          whatsappNumber: whatsappNumber.trim(),
          stand: stand || null,
          role,
          openingStatement: openingStatement.trim() || null,
          suggestedTopic: suggestedTopic.trim() || null,
          paymentScreenshot: screenshotPreview,
          amountInr: FEE_AMOUNT,
        }),
      }).catch((notifyErr) => console.warn('Email notify skipped:', notifyErr))

      setSubmittedRecord({
        fullName: fullName.trim(),
        whatsappNumber: whatsappNumber.trim(),
        role,
        stand,
      })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setErrorMessage('Network error while submitting registration. Please retry.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="live-event-shell m8-theme">
      <div className="grain" aria-hidden="true" />

      {/* Top Navigation Bar */}
      <header className="event-top-bar">
        <div className="event-top-left">
          <Link href="/" className="back-home-link" aria-label="Return to Hear Me Out home">
            <ChevronLeft size={16} />
            <span>HEAR. ME. OUT.</span>
          </Link>
        </div>

        <div className="event-top-center">
          <span className="reg-nav-tag">M08 REGISTRATION</span>
        </div>

        <div className="event-user-slot">
          <Link href="/m8" className="reg-ballot-link">
            Live Ballot <ArrowUpRight size={13} />
          </Link>
        </div>
      </header>

      <div className="event-stage-container reg-container">
        {submittedRecord ? (
          /* ======================================================================= */
          /* CONFIRMATION PASS                                                       */
          /* ======================================================================= */
          <section className="reg-success-card">
            <div className="reg-success-icon">
              <CheckCircle2 size={36} />
            </div>
            <span className="reg-success-eyebrow">REGISTRATION RECEIVED • MOTION 08</span>
            <h1>YOU&apos;RE IN, {submittedRecord.fullName.toUpperCase()}.</h1>
            <p className="reg-success-sub">
              We have received your <strong>{submittedRecord.role}</strong> registration and payment screenshot.
              We&apos;ll confirm your seat on WhatsApp (<strong>{submittedRecord.whatsappNumber}</strong>) shortly.
            </p>

            <div className="reg-pass-summary">
              <div>
                <span>EVENT</span>
                <strong>Hear Me Out: Resolutions are Illusions</strong>
              </div>
              <div>
                <span>WHEN</span>
                <strong>Sunday, 27 Dec 2026 • 4:00 PM - 6:00 PM</strong>
              </div>
              <div>
                <span>WHERE</span>
                <strong>Monkey Cafe, Drive-in Road, Ahmedabad</strong>
              </div>
              <div>
                <span>ROLE</span>
                <strong>{submittedRecord.role} (₹400/- entry, partially redeemable on F&amp;B)</strong>
              </div>
            </div>

            <div className="reg-success-actions">
              <Link href="/m8" className="button button-red">
                CAST YOUR VOTE ON M08 BALLOT <ArrowUpRight size={16} />
              </Link>
              <Link href="/" className="button button-outline-black">
                BACK TO HOME
              </Link>
            </div>
          </section>
        ) : (
          /* ======================================================================= */
          /* REGISTRATION & PAYMENT FORM                                             */
          /* ======================================================================= */
          <>
            <section className="reg-hero">
              <div className="reg-hero-art" aria-hidden="true">
                <svg viewBox="0 0 120 120" className="reg-starburst">
                  <path
                    d="M60 4 L71 38 L106 24 L84 52 L116 66 L82 76 L96 108 L64 88 L50 116 L46 82 L12 92 L36 64 L8 46 L42 42 Z"
                    fill="currentColor"
                  />
                </svg>
              </div>
              <div className="reg-hero-top">
                <span className="reg-kicker">M08 • SUN, 27 DEC • 4-6 PM • MONKEY CAFE</span>
                <span className="reg-sticker-tag">FINAL DEBATE OF 2026</span>
              </div>
              <h1 className="reg-title">
                ONE LAST ARGUMENT<br />
                <span className="reg-title-accent">
                  BEFORE JANUARY 1.
                  <svg viewBox="0 0 320 18" className="reg-brush-underline" preserveAspectRatio="none" aria-hidden="true">
                    <path
                      d="M4 12 C 75 3, 210 16, 316 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>
              <p className="reg-intro">
                New year, new promises, same old habits? Skip the small talk this Sunday and step into a room where everyone actually has something real to say.
              </p>

              {/* Editorial Flyer Breakdown */}
              <div className="reg-flyer-list">
                <div className="reg-flyer-row">
                  <span>ENTRY</span>
                  <strong>₹400/- (partly redeemable on cafe F&amp;B)</strong>
                </div>
                <div className="reg-flyer-row">
                  <span>THE ROOM</span>
                  <strong>2 teams, sharp rebuttals &amp; floor rounds</strong>
                </div>
                <div className="reg-flyer-row">
                  <span>SPEAKERS</span>
                  <strong>10 spots only (first-come, first-served)</strong>
                </div>
              </div>
            </section>

            <div className="reg-ticket-divider" aria-hidden="true">
              <span className="reg-notch reg-notch-left" />
              <span className="reg-tear-line" />
              <span className="reg-tear-label">ADMIT ONE • MONKEY CAFE</span>
              <span className="reg-tear-line" />
              <span className="reg-notch reg-notch-right" />
            </div>

            <form onSubmit={handleSubmit} className="reg-sheet" noValidate>
              {/* Section 1: Basic Details */}
              <div className="reg-section">
                <h2 className="reg-section-title">Your details</h2>

                <div className="reg-field-group">
                  <label htmlFor="fullName" className="reg-label">
                    Name <span className="reg-req">*</span>
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="reg-input"
                  />
                </div>

                <div className="reg-field-group">
                  <label htmlFor="whatsappNumber" className="reg-label">
                    WhatsApp Number <span className="reg-req">*</span>
                  </label>
                  <input
                    id="whatsappNumber"
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="10-digit WhatsApp number"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="reg-input"
                  />
                  <small className="reg-hint">Used only for seat confirmation and event updates.</small>
                </div>
              </div>

              {/* Section 2: Your Stand & Role */}
              <div className="reg-section">
                <h2 className="reg-section-title">Where do you stand?</h2>

                <div className="reg-field-group">
                  <span className="reg-label">What is your stand?</span>
                  <div className="reg-radio-stack">
                    {STAND_OPTIONS.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setStand(option)}
                        className={`reg-choice-pill ${stand === option ? 'is-selected' : ''}`}
                      >
                        <span className="reg-radio-dot" />
                        <span>{option}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="reg-field-group">
                  <span className="reg-label">
                    You plan to join us as? <span className="reg-req">*</span>
                  </span>
                  <div className="reg-role-grid">
                    <button
                      type="button"
                      onClick={() => setRole('Speaker')}
                      className={`reg-role-card ${role === 'Speaker' ? 'is-selected' : ''}`}
                    >
                      <div className="reg-role-top">
                        <Mic size={17} />
                        <strong>Speaker</strong>
                      </div>
                      <small>Get on stage &amp; debate (10 seats max)</small>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRole('Audience')}
                      className={`reg-role-card ${role === 'Audience' ? 'is-selected' : ''}`}
                    >
                      <div className="reg-role-top">
                        <Users size={17} />
                        <strong>Audience</strong>
                      </div>
                      <small>Watch, react, vote &amp; join floor rounds</small>
                    </button>
                  </div>
                </div>

                <div className="reg-field-group">
                  <label htmlFor="openingStatement" className="reg-label">
                    Opening statement in 2-3 lines (if joining as Speaker)
                  </label>
                  <textarea
                    id="openingStatement"
                    rows={3}
                    placeholder="Drop your 2-3 line opening take on resolutions..."
                    value={openingStatement}
                    onChange={(e) => setOpeningStatement(e.target.value)}
                    className="reg-textarea"
                  />
                </div>
              </div>

              {/* Section 3: Pay ₹400/- & Upload Screenshot */}
              <div className="reg-section">
                <h2 className="reg-section-title">Pay ₹{FEE_AMOUNT}/- &amp; upload screenshot</h2>

                <div className="reg-upi-box">
                  <div className="reg-upi-fallback" style={{ borderTop: 'none', paddingTop: 0 }}>
                    <span className="reg-upi-label">PAY ₹{FEE_AMOUNT}/- VIA GPAY / PHONEPE / PAYTM</span>
                    <div className="reg-upi-number-row">
                      <strong className="reg-upi-number">{UPI_ID}</strong>
                      <button
                        type="button"
                        onClick={handleCopyUpi}
                        className="reg-copy-btn"
                      >
                        {copiedUpi ? (
                          <>
                            <Check size={14} /> Copied
                          </>
                        ) : (
                          <>
                            <Copy size={14} /> Copy UPI ID
                          </>
                        )}
                      </button>
                    </div>
                    <small className="reg-hint">
                      Or pay to UPI Number: <strong>{UPI_NUMBER}</strong> (₹{FEE_AMOUNT}/- • partly redeemable on F&amp;B)
                    </small>
                  </div>
                </div>

                <div className="reg-field-group">
                  <span className="reg-label">
                    Payment Screenshot <span className="reg-req">*</span>
                  </span>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="sr-only"
                    id="paymentScreenshotInput"
                  />

                  {!screenshotPreview ? (
                    <label htmlFor="paymentScreenshotInput" className="reg-upload-zone">
                      <Upload size={20} />
                      <strong>Tap to upload payment screenshot</strong>
                      <span>JPG, PNG, or WEBP</span>
                    </label>
                  ) : (
                    <div className="reg-preview-box">
                      <img src={screenshotPreview} alt="Payment screenshot preview" className="reg-preview-img" />
                      <div className="reg-preview-meta">
                        <span>{screenshotFile?.name || 'Screenshot attached'}</span>
                        <button type="button" onClick={clearScreenshot} className="reg-remove-btn">
                          <X size={14} /> Remove
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Section 4: Topic Suggestion */}
              <div className="reg-section">
                <h2 className="reg-section-title">One last thing (optional)</h2>

                <div className="reg-field-group">
                  <label htmlFor="suggestedTopic" className="reg-label">
                    Tell us a topic, question, or opinion you&apos;d love to hear people discuss and argue about.
                  </label>
                  <textarea
                    id="suggestedTopic"
                    rows={2}
                    placeholder="Drop a future debate idea..."
                    value={suggestedTopic}
                    onChange={(e) => setSuggestedTopic(e.target.value)}
                    className="reg-textarea"
                  />
                </div>
              </div>

              {errorMessage && (
                <div className="error-banner" role="alert">
                  <AlertCircle size={16} />
                  <span>{errorMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="button button-red reg-submit-btn"
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw size={17} className="animate-spin" />
                    <span>SUBMITTING REGISTRATION...</span>
                  </>
                ) : (
                  <>
                    <span>COMPLETE REGISTRATION (₹{FEE_AMOUNT}/-)</span>
                    <ArrowUpRight size={17} />
                  </>
                )}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  )
}
