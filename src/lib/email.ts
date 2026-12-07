interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
}: SendEmailInput): Promise<{ sent: boolean; provider: "resend" | "log" }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Expense++ <onboarding@resend.dev>";

  if (apiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ from, to, subject, html, text }),
      });

      if (res.ok) {
        return { sent: true, provider: "resend" };
      }
      const errText = await res.text();
      console.error("[Email] Resend delivery failed:", res.status, errText);
    } catch (error) {
      console.error("[Email] Resend request error:", error);
    }
  }

  console.info(
    `[Email Sandbox Log] To: ${to} | Subject: ${subject}\n${text}`
  );
  return { sent: false, provider: "log" };
}
