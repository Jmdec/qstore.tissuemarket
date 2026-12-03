import { getMailer, MAIL_FROM } from "@/lib/mailer";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export async function sendRegisterOtpEmail(
  to: string,
  otp: string,
  minutes: number,
) {
  const mailer = getMailer();

  await mailer.sendMail({
    from: MAIL_FROM,
    to,
    subject: "Your Quanta Paper verification code",
    text: `Your verification code is ${otp}. It expires in ${minutes} minutes. If you didn't request it, ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="margin:0 0 12px">Verify your email</h2>
        <p style="margin:0 0 16px">Use this code to finish creating your account:</p>
        <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:0 0 16px">${escapeHtml(otp)}</p>
        <p style="margin:0;color:#666;font-size:14px">
          This code expires in ${minutes} minutes. If you didn't request it, you can ignore this email.
        </p>
      </div>`,
  });
}
