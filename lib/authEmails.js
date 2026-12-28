const COPY = {
  signup: {
    subject: 'Confirm your Clavis account',
    intro: 'Thanks for signing up for Clavis. Confirm your email to start using your account.',
    button: 'Confirm email',
    ignore: "If you didn't sign up for Clavis, you can ignore this email.",
  },
  recovery: {
    subject: 'Reset your Clavis password',
    intro: 'We received a request to reset your Clavis password.',
    button: 'Reset password',
    ignore: "If you didn't ask for this, you can ignore this email. Your password won't change.",
  },
}

export function buildAuthEmail(type, link) {
  const { subject, intro, button, ignore } = COPY[type]
  return {
    subject,
    text: `${intro}\n\n${button}: ${link}\n\n${ignore}`,
    html: `
      <div style="max-width:520px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:2rem 1rem">
        <div style="font-size:22px;font-weight:700;margin-bottom:2rem">Cla<span style="color:#c8a84b">vis</span></div>
        <p style="font-size:15px;line-height:1.6;color:#1a1a1a;margin:0 0 24px">${intro}</p>
        <a href="${link}" style="display:inline-block;background:#1a1a1a;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px">${button}</a>
        <p style="font-size:12px;line-height:1.6;color:#888;margin:24px 0 0">Or paste this link into your browser:<br><span style="word-break:break-all">${link}</span></p>
        <p style="font-size:12px;line-height:1.6;color:#888;margin:2rem 0 0;border-top:1px solid #f0f0ec;padding-top:1rem">${ignore}</p>
      </div>
    `,
  }
}
