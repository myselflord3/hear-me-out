import { NextRequest, NextResponse } from 'next/server'

const NOTIFY_RECIPIENTS = [
  'myselflord3@gmail.com',
  'adewangi02@gmail.com',
  'tanmay.d.kashyap@gmail.com',
]

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      fullName,
      whatsappNumber,
      stand,
      role,
      openingStatement,
      suggestedTopic,
      paymentScreenshot,
      amountInr = 400,
    } = body

    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.warn('RESEND_API_KEY is not configured; skipping email notification.')
      return NextResponse.json({ sent: false, reason: 'RESEND_API_KEY not configured' })
    }

    const fromAddress = process.env.RESEND_FROM_EMAIL || 'Hear Me Out <onboarding@resend.dev>'

    const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; color: #14171f;">
        <h2 style="margin-bottom: 6px;">New M08 Registration: ${escapeHtml(fullName)}</h2>
        <p style="color: #525866; margin-top: 0;">Motion 08: Resolutions are Illusions (27 Dec 2026)</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-weight: 700; width: 150px;">Name</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;">${escapeHtml(fullName)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-weight: 700;">WhatsApp</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;">${escapeHtml(whatsappNumber)}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-weight: 700;">Role</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;"><strong>${escapeHtml(role)}</strong></td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-weight: 700;">Stand</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;">${escapeHtml(stand || 'Not specified')}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-weight: 700;">Fee</td>
            <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;">₹${amountInr}/- (UPI screenshot attached)</td>
          </tr>
          ${
            openingStatement
              ? `<tr>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-weight: 700; vertical-align: top;">Opening Statement</td>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;">${escapeHtml(openingStatement)}</td>
                </tr>`
              : ''
          }
          ${
            suggestedTopic
              ? `<tr>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7; font-weight: 700; vertical-align: top;">Suggested Topic</td>
                  <td style="padding: 8px 0; border-bottom: 1px solid #e4e4e7;">${escapeHtml(suggestedTopic)}</td>
                </tr>`
              : ''
          }
        </table>
      </div>
    `

    const attachments: Array<{ filename: string; content: string }> = []
    if (typeof paymentScreenshot === 'string' && paymentScreenshot.startsWith('data:image/')) {
      const base64Data = paymentScreenshot.split(',')[1]
      if (base64Data) {
        attachments.push({
          filename: `payment-${fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`,
          content: base64Data,
        })
      }
    }

    // Send per-recipient so an unverified address on Resend's free tier
    // does not block delivery to the verified Resend account email.
    const results = await Promise.all(
      NOTIFY_RECIPIENTS.map(async (recipient) => {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [recipient],
            subject: `[Hear Me Out M08] New ${role}: ${fullName}`,
            html: htmlBody,
            attachments,
          }),
        })
        return { recipient, ok: res.ok, status: res.status, body: res.ok ? null : await res.text() }
      })
    )

    const anySent = results.some((r) => r.ok)
    if (!anySent) {
      console.error('Resend email errors:', results)
      return NextResponse.json({ sent: false, results }, { status: 500 })
    }

    return NextResponse.json({ sent: true, results })
  } catch (err: any) {
    console.error('Notify route error:', err)
    return NextResponse.json({ sent: false, error: err?.message }, { status: 500 })
  }
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
