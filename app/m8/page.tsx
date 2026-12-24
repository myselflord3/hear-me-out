'use client'

import React, { useEffect, useState, useRef, useCallback } from 'react'
import Link from 'next/link'
import {
  Radio,
  Lock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  ChevronLeft,
  ArrowUpRight,
  Info,
  Sparkles,
  Calendar,
  Clock,
  MapPin,
  Ticket,
} from 'lucide-react'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client'
import {
  VoteRecord,
  VoteTally,
  formatDisplayName,
  calculateTally,
} from '@/lib/voting/utils'
import { PresenceBadge } from '@/components/voting/presence-badge'
import { LiveResults } from '@/components/voting/live-results'
import { VoterActivity } from '@/components/voting/voter-activity'
import { ConnectionStatus } from '@/components/voting/connection-status'

const OPTION_1_KEY = 'ILLUSION'
const OPTION_2_KEY = 'GENUINE'

const OPTION_1_LABEL = 'ILLUSIONS - Socially accepted delusions. Same old habits, new calendar.'
const OPTION_2_LABEL = 'GENUINE - Real attempts at self-improvement, even if we stumble along the way.'

const CHOICE_DISPLAY_LABELS: Record<string, string> = {
  [OPTION_1_KEY]: 'ILLUSIONS',
  [OPTION_2_KEY]: 'GENUINE',
  YES: 'ILLUSIONS',
  NO: 'GENUINE',
}

const M8_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSeEKuIYpuhLFj4PFbN-Ff9stTfwTPJOW_XEem3wOJ_o2dA61g/viewform'

export default function Motion08LiveVotingPage() {
  // Database & App States
  const [motionStatus, setMotionStatus] = useState<'upcoming' | 'open' | 'closed'>('open')
  const [motionTitle, setMotionTitle] = useState('RESOLUTIONS ARE ILLUSIONS.')
  const [option1Text, setOption1Text] = useState(OPTION_1_LABEL)
  const [option2Text, setOption2Text] = useState(OPTION_2_LABEL)

  // Auth States
  const [user, setUser] = useState<{ id: string; name: string; email?: string } | null>(null)
  const [isAuthLoading, setIsAuthLoading] = useState(true)
  const [isSigningIn, setIsSigningIn] = useState(false)

  // Voting States
  const [userVote, setUserVote] = useState<string | null>(null)
  const [isVoting, setIsVoting] = useState(false)
  const [voteMessage, setVoteMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Realtime Data
  const [allVotes, setAllVotes] = useState<VoteRecord[]>([])
  const [viewerCount, setViewerCount] = useState<number>(1)
  const [connectionState, setConnectionState] = useState<'connected' | 'connecting' | 'disconnected'>('connected')
  const [dbUnreachable, setDbUnreachable] = useState(false)

  // Debounce & channel refs
  const lastVoteTimestamp = useRef<number>(0)
  const presenceChannelRef = useRef<any>(null)

  // Catch OAuth code or error params on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')
      if (code) {
        window.location.replace(`/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent('/m8')}`)
        return
      }
      const authError = params.get('auth_error')
      if (authError) {
        setErrorMessage(`Sign-in notice: ${authError}`)
      }
    }
  }, [])

  // -------------------------------------------------------------
  // 1. Initial Session & Data Fetching for Motion 08
  // -------------------------------------------------------------
  const fetchMotionAndVotes = useCallback(async (userId?: string) => {
    if (!isSupabaseConfigured()) {
      setIsAuthLoading(false)
      return
    }

    try {
      const supabase = createClient()

      const { data: motionData } = await supabase
        .from('motions')
        .select('*')
        .eq('id', 'm8')
        .single()

      if (motionData) {
        if (motionData.title) setMotionTitle(motionData.title)
        if (motionData.option_yes) setOption1Text(motionData.option_yes)
        if (motionData.option_no) setOption2Text(motionData.option_no)
        if (motionData.status) setMotionStatus(motionData.status)
      }

      const { data: votesData, error: votesError } = await supabase
        .from('votes')
        .select('id, motion_id, user_id, display_name, choice, updated_at')
        .eq('motion_id', 'm8')
        .order('updated_at', { ascending: false })

      if (votesError) {
        console.warn('Notice fetching M8 votes:', votesError.message || 'Database unreachable')
        setDbUnreachable(true)
        setConnectionState('disconnected')
      } else if (votesData) {
        setAllVotes(votesData as VoteRecord[])
        setDbUnreachable(false)

        if (userId) {
          const existing = (votesData as VoteRecord[]).find((v) => v.user_id === userId)
          if (existing) {
            setUserVote(existing.choice)
          }
        }
      }
    } catch (err) {
      console.warn('Notice initializing M8 ballot:', err)
      setDbUnreachable(true)
    } finally {
      setIsAuthLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsAuthLoading(false)
      setConnectionState('disconnected')
      return
    }

    const supabase = createClient()

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (session?.user) {
          const fullName =
            session.user.user_metadata?.full_name ||
            session.user.user_metadata?.name ||
            session.user.email
          const formatted = formatDisplayName(fullName, session.user.email)
          setUser({
            id: session.user.id,
            name: formatted,
            email: session.user.email,
          })
          fetchMotionAndVotes(session.user.id)
        } else {
          fetchMotionAndVotes()
        }
      })
      .catch(() => {
        setDbUnreachable(true)
        setIsAuthLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const fullName =
          session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name ||
          session.user.email
        const formatted = formatDisplayName(fullName, session.user.email)
        setUser({
          id: session.user.id,
          name: formatted,
          email: session.user.email,
        })
        fetchMotionAndVotes(session.user.id)
      } else {
        setUser(null)
        setUserVote(null)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [fetchMotionAndVotes])

  // -------------------------------------------------------------
  // 2. Supabase Realtime Subscriptions (Votes + Presence)
  // -------------------------------------------------------------
  useEffect(() => {
    if (!isSupabaseConfigured()) return

    const supabase = createClient()
    setConnectionState('connecting')

    const votesChannel = supabase
      .channel('m8-live-votes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'votes',
          filter: 'motion_id=eq.m8',
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const newVote = payload.new as VoteRecord
            setAllVotes((prev) => {
              const filtered = prev.filter((v) => v.user_id !== newVote.user_id)
              return [newVote, ...filtered]
            })
            if (user && newVote.user_id === user.id) {
              setUserVote(newVote.choice)
            }
          } else if (payload.eventType === 'DELETE') {
            const oldVote = payload.old as { id: string }
            setAllVotes((prev) => prev.filter((v) => v.id !== oldVote.id))
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'motions',
          filter: 'id=eq.m8',
        },
        (payload) => {
          const updated = payload.new as any
          if (updated.status) setMotionStatus(updated.status)
          if (updated.title) setMotionTitle(updated.title)
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('connected')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionState('disconnected')
        }
      })

    const viewerId = user?.id || `anon-${Math.random().toString(36).slice(2, 10)}`
    const roomChannel = supabase.channel('m8-room-presence', {
      config: {
        presence: {
          key: viewerId,
        },
      },
    })

    presenceChannelRef.current = roomChannel

    roomChannel
      .on('presence', { event: 'sync' }, () => {
        const state = roomChannel.presenceState()
        const count = Object.keys(state).length
        setViewerCount(Math.max(1, count))
      })
      .on('broadcast', { event: 'vote_cast' }, ({ payload }) => {
        if (payload && payload.user_id) {
          const incomingVote = payload as VoteRecord
          setAllVotes((prev) => {
            const filtered = prev.filter((v) => v.user_id !== incomingVote.user_id)
            return [incomingVote, ...filtered]
          })
          if (user && incomingVote.user_id === user.id) {
            setUserVote(incomingVote.choice)
          }
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await roomChannel.track({
            online_at: new Date().toISOString(),
            authenticated: Boolean(user),
          })
        }
      })

    return () => {
      supabase.removeChannel(votesChannel)
      supabase.removeChannel(roomChannel)
    }
  }, [user?.id])

  // -------------------------------------------------------------
  // 3. Auth Actions
  // -------------------------------------------------------------
  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true)
      setErrorMessage(null)
      const supabase = createClient()
      const origin = typeof window !== 'undefined' ? window.location.origin : ''

      if (typeof window !== 'undefined') {
        localStorage.setItem('hmo_auth_return_to', '/m8')
        document.cookie = `hmo_auth_return_to=${encodeURIComponent('/m8')}; path=/; max-age=600; SameSite=Lax`
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${origin}/auth/callback`,
          queryParams: {
            prompt: 'select_account',
            access_type: 'offline',
          },
        },
      })

      if (error) {
        setErrorMessage(error.message || 'Google sign-in could not be initiated.')
        setIsSigningIn(false)
        return
      }

      if (data?.url) {
        window.location.assign(data.url)
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to initiate Google sign-in.')
      setIsSigningIn(false)
    }
  }

  const handleSignOut = async () => {
    try {
      const supabase = createClient()
      await supabase.auth.signOut()
      setUser(null)
      setUserVote(null)
      setVoteMessage(null)
    } catch (err) {
      console.error('Sign-out error:', err)
    }
  }

  // -------------------------------------------------------------
  // 4. Cast or Update Vote
  // -------------------------------------------------------------
  const handleCastVote = async (choice: typeof OPTION_1_KEY | typeof OPTION_2_KEY) => {
    if (!user || isVoting) return
    if (motionStatus !== 'open') {
      setErrorMessage('Voting is currently closed for Motion 08.')
      return
    }

    const now = Date.now()
    if (now - lastVoteTimestamp.current < 350) return
    lastVoteTimestamp.current = now

    if (userVote === choice) {
      setVoteMessage(`Your vote (${CHOICE_DISPLAY_LABELS[choice]}) is already locked in.`)
      return
    }

    setIsVoting(true)
    setErrorMessage(null)
    setVoteMessage(null)

    const previousVote = userVote
    const isChangingVote = Boolean(previousVote)

    setUserVote(choice)
    const optimisticVote: VoteRecord = {
      id: `temp-${user.id}`,
      motion_id: 'm8',
      user_id: user.id,
      display_name: user.name,
      choice,
      updated_at: new Date().toISOString(),
    }

    setAllVotes((prev) => {
      const filtered = prev.filter((v) => v.user_id !== user.id)
      return [optimisticVote, ...filtered]
    })

    if (presenceChannelRef.current) {
      presenceChannelRef.current.send({
        type: 'broadcast',
        event: 'vote_cast',
        payload: optimisticVote,
      })
    }

    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from('votes')
        .upsert(
          {
            motion_id: 'm8',
            user_id: user.id,
            display_name: user.name,
            choice,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'motion_id,user_id' }
        )
        .select()
        .single()

      if (error) {
        setUserVote(previousVote)
        setErrorMessage(error.message || 'Could not save your vote. Please try again.')
        fetchMotionAndVotes(user.id)
      } else if (data) {
        setAllVotes((prev) => {
          const filtered = prev.filter((v) => v.user_id !== user.id)
          return [data as VoteRecord, ...filtered]
        })
        setVoteMessage(
          isChangingVote
            ? `Vote updated to ${CHOICE_DISPLAY_LABELS[choice]}.`
            : `Vote recorded: ${CHOICE_DISPLAY_LABELS[choice]}.`
        )
      }
    } catch {
      setUserVote(previousVote)
      setErrorMessage('Network error while recording your vote. Please retry.')
    } finally {
      setIsVoting(false)
    }
  }

  const tally: VoteTally = calculateTally(allVotes, OPTION_1_KEY, OPTION_2_KEY)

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
          <ConnectionStatus status={connectionState} />
        </div>

        <div className="event-user-slot">
          {user ? (
            <div className="user-pill">
              <span className="user-name">{user.name}</span>
              <button
                onClick={handleSignOut}
                className="signout-button"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={13} />
              </button>
            </div>
          ) : (
            <span className="anonymous-tag">GUEST</span>
          )}
        </div>
      </header>

      {/* Main Live Stage */}
      <div className="event-stage-container">
        {/* Compact Event Header Strip */}
        <div className="m8-info-strip">
          <div className="m8-info-strip-text">
            <strong>SUNDAY, 27 DEC • 4-6 PM • MONKEY CAFE</strong>
            <span>Final Debate of the Year • ₹400/- (partially redeemable on F&amp;B)</span>
          </div>
          <a
            href={M8_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="button button-small button-red"
          >
            REGISTER NOW <ArrowUpRight size={13} />
          </a>
        </div>

        {/* Database Unreachable Notice */}
        {dbUnreachable && (
          <div className="m8-db-notice">
            <Info size={18} style={{ flexShrink: 0 }} />
            <span>
              <strong>DATABASE NOTICE:</strong> Supabase is currently unreachable. If your project paused due to inactivity, click <strong>Restore Project</strong> in your Supabase Dashboard.
            </span>
          </div>
        )}

        {/* Hero Section: Live Viewer Count + Motion 08 */}
        <section className="motion-headline-section m8-hero">
          <div className="motion-meta-row">
            <PresenceBadge viewerCount={viewerCount} isConnected={connectionState === 'connected'} />
            <div className="event-badge-m08">
              <Sparkles size={13} />
              <span>MOTION 08 • FINAL DEBATE OF 2026</span>
            </div>
          </div>

          <h1 className="live-motion-title m8-motion-title">
            RESOLUTIONS<br />
            <span className="highlight-text">ARE</span>{' '}
            ILLUSIONS.
          </h1>

          <p className="motion-subtitle m8-subtitle">
            New year, new promises, same old habits? Are New Year resolutions genuine attempts at self-improvement, or just socially accepted delusions?
          </p>
        </section>

        {/* Interactive Voting Station */}
        <section className="voting-action-section">
          {motionStatus === 'closed' && (
            <div className="status-announcement-banner closed">
              <Lock size={16} />
              <span>VOTING IS NOW CLOSED - FINAL RESULTS ARE LOCKED</span>
            </div>
          )}

          {motionStatus === 'upcoming' && (
            <div className="status-announcement-banner upcoming">
              <Radio size={16} />
              <span>VOTING OPENS WHEN THE LIVE DISCUSSION BEGINS</span>
            </div>
          )}

          <div className="action-instruction-row">
            <div className="instruction-heading">
              <span className="instruction-lead">WHERE DO YOU STAND ON THIS?</span>
            </div>

            <div className="microcopy-badge">
              {voteMessage ? (
                <span className="microcopy-text dynamic-message">
                  <CheckCircle2 size={13} className="text-emerald-600" />
                  {voteMessage}
                </span>
              ) : userVote ? (
                <span className="microcopy-text">Your vote is on record. You can switch anytime.</span>
              ) : user ? (
                <span className="microcopy-text">Pick a side before January 1 arrives.</span>
              ) : (
                <span className="microcopy-text">One verified vote per person.</span>
              )}
            </div>
          </div>

          {errorMessage && (
            <div className="error-banner" role="alert">
              <AlertCircle size={15} />
              <span>{errorMessage}</span>
            </div>
          )}

          {isAuthLoading ? (
            <div className="voting-loading-box">
              <RefreshCw size={24} className="animate-spin text-zinc-400" />
              <span>Connecting to live ballot...</span>
            </div>
          ) : !user ? (
            <div className="auth-required-card">
              <div className="auth-card-body">
                <div className="auth-card-icon">
                  <Lock size={26} />
                </div>
                <h3>SIGN IN TO CAST YOUR VOTE</h3>
                <p>
                  One account, one honest vote. Sign in with Google to participate in the live room poll. Your email is never shown publicly.
                </p>

                <button
                  onClick={handleGoogleSignIn}
                  disabled={isSigningIn}
                  className="google-signin-button"
                  id="google-signin-btn"
                >
                  {isSigningIn ? (
                    <>
                      <RefreshCw size={18} className="animate-spin" />
                      <span>CONNECTING TO GOOGLE...</span>
                    </>
                  ) : (
                    <>
                      <svg className="google-icon" viewBox="0 0 24 24" width="18" height="18">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                        />
                      </svg>
                      <span>SIGN IN WITH GOOGLE</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="voting-buttons-grid">
              {/* Option 1: ILLUSIONS */}
              <button
                type="button"
                onClick={() => handleCastVote(OPTION_1_KEY)}
                disabled={isVoting || motionStatus !== 'open'}
                className={`vote-choice-card choice-yes ${userVote === OPTION_1_KEY ? 'is-active-vote' : ''}`}
                id="vote-btn-option1"
              >
                <div className="choice-card-content">
                  <div className="choice-top-meta">
                    <span className="choice-badge badge-yes">AGREE • ILLUSIONS</span>
                    {userVote === OPTION_1_KEY && (
                      <span className="selected-indicator">
                        <CheckCircle2 size={16} />
                        RECORDED
                      </span>
                    )}
                  </div>
                  <div className="choice-main-text">{option1Text}</div>
                </div>
                <div className="choice-bottom-action">
                  {userVote === OPTION_1_KEY ? (
                    <span className="active-text">YOUR CURRENT VOTE</span>
                  ) : userVote === OPTION_2_KEY ? (
                    <span className="switch-text">SWITCH TO ILLUSIONS</span>
                  ) : (
                    <span className="cast-text">TAP TO VOTE</span>
                  )}
                </div>
              </button>

              {/* Option 2: GENUINE */}
              <button
                type="button"
                onClick={() => handleCastVote(OPTION_2_KEY)}
                disabled={isVoting || motionStatus !== 'open'}
                className={`vote-choice-card choice-no ${userVote === OPTION_2_KEY ? 'is-active-vote' : ''}`}
                id="vote-btn-option2"
              >
                <div className="choice-card-content">
                  <div className="choice-top-meta">
                    <span className="choice-badge badge-no">DISAGREE • GENUINE</span>
                    {userVote === OPTION_2_KEY && (
                      <span className="selected-indicator">
                        <CheckCircle2 size={16} />
                        RECORDED
                      </span>
                    )}
                  </div>
                  <div className="choice-main-text">{option2Text}</div>
                </div>
                <div className="choice-bottom-action">
                  {userVote === OPTION_2_KEY ? (
                    <span className="active-text">YOUR CURRENT VOTE</span>
                  ) : userVote === OPTION_1_KEY ? (
                    <span className="switch-text">SWITCH TO GENUINE</span>
                  ) : (
                    <span className="cast-text">TAP TO VOTE</span>
                  )}
                </div>
              </button>
            </div>
          )}
        </section>

        {/* Live Visual Results Display */}
        <section className="live-results-section" aria-label="Real-time voting tally">
          <LiveResults
            tally={tally}
            userVote={userVote}
            votingStatus={motionStatus}
            option1Key={OPTION_1_KEY}
            option2Key={OPTION_2_KEY}
            option1Title="RESOLUTIONS ARE ILLUSIONS (Agree)"
            option2Title="GENUINE ATTEMPTS AT CHANGE (Disagree)"
            motionLabel="Motion 08"
          />
        </section>

        {/* Live Public Voter Activity Feed */}
        <section className="voter-feed-section" aria-label="Recent voter activity">
          <VoterActivity
            recentVotes={allVotes}
            choiceLabels={CHOICE_DISPLAY_LABELS}
            heading="ROOM VOTES"
          />
        </section>

        {/* Session Details Strip */}
        <section className="m8-logistics-strip" aria-label="Event details">
          <span className="m8-card-eyebrow">SESSION DETAILS</span>
          <ul className="m8-logistics-list">
            <li>
              <Calendar size={15} />
              <span><strong>27 December, 2026</strong> (Sunday)</span>
            </li>
            <li>
              <Clock size={15} />
              <span><strong>4:00 PM - 6:00 PM</strong></span>
            </li>
            <li>
              <MapPin size={15} />
              <a href="https://maps.app.goo.gl/FfU7cUoVTsCa2y3f7" target="_blank" rel="noopener noreferrer" className="location-link">
                <strong>Monkey Cafe</strong>, Drive-in Road, Ahmedabad <ArrowUpRight size={12} />
              </a>
            </li>
            <li>
              <Ticket size={15} />
              <span><strong>₹400/-</strong> (partially redeemable on F&amp;B at cafe)</span>
            </li>
          </ul>
          <p className="m8-card-footnote">
            Let&apos;s end the year with one last argument before we pretend everything changes on January 1.
          </p>
        </section>

        {/* Footer */}
        <footer className="event-stage-footer">
          <div className="footer-notes">
            <p>
              <strong>HEAR. ME. OUT. M08 LIVE BALLOT</strong> - Verified room participation.
              One authenticated vote per attendee.
            </p>
          </div>
        </footer>
      </div>
    </main>
  )
}
