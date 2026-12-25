import { NextRequest, NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

const DIRECT_RECIPIENTS = ['adewangi02@gmail.com', 'tanmay.d.kashyap@gmail.com']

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

    const safeFilename = `payment-${String(fullName || 'guest')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}.jpg`

    let base64Data: string | null = null
    if (typeof paymentScreenshot === 'string' && paymentScreenshot.startsWith('data:image/')) {
      base64Data = paymentScreenshot.split(',')[1] || null
    }

    const subject = `[Hear Me Out M08] New ${role}: ${fullName}`

    // 1. Primary: Gmail SMTP (delivers directly to both inboxes with zero domain verification)
    const gmailUser = process.env.GMAIL_USER
    const gmailPass = process.env.GMAIL_APP_PASSWORD

    if (gmailUser && gmailPass) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: gmailUser,
          pass: gmailPass.replace(/\s+/g, ''),
        },
      })

      await transporter.sendMail({
        from: `Hear Me Out <${gmailUser}>`,
        to: DIRECT_RECIPIENTS.join(', '),
        subject,
        html: htmlBody,
        attachments: base64Data
          ? [
              {
                filename: safeFilename,
                content: Buffer.from(base64Data, 'base64'),
                contentType: 'image/jpeg',
              },
            ]
          : [],
      })

      return NextResponse.json({ sent: true, provider: 'gmail', recipients: DIRECT_RECIPIENTS })
    }

    // 2. Fallback: Resend API if Gmail SMTP env vars are not set yet
    const resendKey = process.env.RESEND_API_KEY
    if (resendKey) {
      const fromAddress = process.env.RESEND_FROM_EMAIL || 'Hear Me Out <onboarding@resend.dev>'
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: ['myselflord3@gmail.com'],
          subject,
          html: htmlBody,
          attachments: base64Data ? [{ filename: safeFilename, content: base64Data }] : [],
        }),
      })
      const ok = res.ok
      return NextResponse.json({ sent: ok, provider: 'resend', status: res.status })
    }

    return NextResponse.json({ sent: false, reason: 'No email provider configured' })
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
