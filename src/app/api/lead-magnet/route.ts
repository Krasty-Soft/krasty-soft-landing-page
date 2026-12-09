export const runtime = 'nodejs'

const MIN_FILL_MS = 3000
const RATE_LIMIT_MAX = 10
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const recentSubmissions = new Map<string, number[]>()

function isRateLimited(ip: string): boolean {
    const now = Date.now()
    const hits = (recentSubmissions.get(ip) || []).filter(
        (t) => now - t < RATE_LIMIT_WINDOW_MS
    )
    hits.push(now)
    recentSubmissions.set(ip, hits)

    if (recentSubmissions.size > 5000) {
        for (const [key, times] of recentSubmissions) {
            if (!times.some((t) => now - t < RATE_LIMIT_WINDOW_MS)) {
                recentSubmissions.delete(key)
            }
        }
    }
    return hits.length > RATE_LIMIT_MAX
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

function json(body: object, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    })
}

const accepted = () => json({ success: true })

async function sendLeadEmail(
    email: string,
    label: string,
    page: string,
    returning: boolean
) {
    const resendApiKey = process.env.RESEND_API_KEY
    const toEmail = process.env.CONTACT_EMAIL_TO || 'contact@krastysoft.com'
    const fromEmail = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev'

    if (resendApiKey) {
        try {
            const response = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${resendApiKey}`,
                },
                body: JSON.stringify({
                    from: fromEmail,
                    to: [toEmail],
                    subject: `${returning ? 'Lead magnet reused' : 'New lead'}: ${label}`,
                    html: `
                        <h2>${returning ? 'Lead magnet reused' : 'New lead'}</h2>
                        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
                        <p><strong>Lead magnet:</strong> ${escapeHtml(label)}</p>
                        <p><strong>Page:</strong> ${escapeHtml(page)}</p>
                    `,
                    reply_to: email,
                }),
            })

            if (response.ok) return

            console.error('Resend API error:', await response.text())
        } catch (emailError) {
            console.error('Email sending error:', emailError)
        }
    }

    console.log(
        `📬 Lead magnet${returning ? ' (returning)' : ''}: ${email} | ${label} | ${page}`
    )
}

export async function POST(req: Request) {
    try {
        const formData = await req.formData()
        const field = (name: string) => String(formData.get(name) || '').trim()

        if (field('company_website')) {
            console.warn('[lead-magnet] blocked: honeypot filled')
            return accepted()
        }

        const ip =
            req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
            req.headers.get('x-real-ip') ||
            'unknown'
        if (ip !== 'unknown' && isRateLimited(ip)) {
            console.warn('[lead-magnet] blocked: rate limit')
            return json(
                { error: 'Too many requests. Please try again later.' },
                429
            )
        }

        const email = field('email')
        if (!EMAIL_REGEX.test(email)) {
            return json({ error: 'Invalid email address' }, 400)
        }

        const label = field('label').replace(/\s+/g, ' ').slice(0, 200)
        const page = field('page').slice(0, 300)
        if (!label || !page.startsWith('/')) {
            return json({ error: 'Invalid request' }, 400)
        }

        const returning = field('returning') === '1'
        if (!returning) {
            const loadedAt = Number(field('form_loaded_at') || 0)
            if (loadedAt > 0 && Date.now() - loadedAt < MIN_FILL_MS) {
                console.warn('[lead-magnet] blocked: submitted too fast')
                return accepted()
            }
            if (field('consent') !== 'on') {
                return json({ error: 'Consent is required' }, 400)
            }
        }

        await sendLeadEmail(email, label, page, returning)
        return accepted()
    } catch (error) {
        console.error('Lead magnet error:', error)
        return json(
            { error: 'Something went wrong. Please try again.' },
            500
        )
    }
}
