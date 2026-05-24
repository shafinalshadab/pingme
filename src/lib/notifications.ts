import nodemailer from "nodemailer";
import axios from "axios";

// ============================================================
// REAL EMAIL SERVICE (Nodemailer)
// ============================================================
export async function sendEmail(
  to: string,
  subject: string,
  body: string
): Promise<boolean> {
  try {
    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = process.env.SMTP_PORT;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpFrom = process.env.SMTP_FROM || "PingMe <noreply@pingme.com>";

    // If SMTP is not configured, fall back to mock
    if (!smtpHost || !smtpUser || !smtpPass) {
      console.log(`[MOCK EMAIL] To: ${to}`);
      console.log(`[MOCK EMAIL] Subject: ${subject}`);
      console.log(`[MOCK EMAIL] Body: ${body}`);
      return true;
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: parseInt(smtpPort || "587"),
      secure: parseInt(smtpPort || "587") === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: smtpFrom,
      to,
      subject,
      html: body,
    });

    console.log(`[EMAIL] Successfully sent to ${to}`);
    return true;
  } catch (error) {
    console.error("[EMAIL ERROR]", error);
    return false;
  }
}

// ============================================================
// REAL TELEGRAM SERVICE (Bot API)
// ============================================================
export async function sendTelegram(
  chatId: string,
  message: string
): Promise<boolean> {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;

    // If bot token is not configured, fall back to mock
    if (!botToken) {
      console.log(`[MOCK TELEGRAM] Chat ID: ${chatId}`);
      console.log(`[MOCK TELEGRAM] Message: ${message}`);
      return true;
    }

    const response = await axios.post(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
      }
    );

    console.log(`[TELEGRAM] Successfully sent to chat ${chatId}`);
    return response.data.ok === true;
  } catch (error) {
    console.error("[TELEGRAM ERROR]", error);
    return false;
  }
}

// ============================================================
// REAL WHATSAPP SERVICE (Twilio API)
// ============================================================
export async function sendWhatsApp(
  phoneNumber: string,
  message: string
): Promise<boolean> {
  try {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioWhatsAppNumber = process.env.TWILIO_WHATSAPP_NUMBER;

    // If Twilio is not configured, fall back to mock
    if (!accountSid || !authToken || !twilioWhatsAppNumber) {
      console.log(`[MOCK WHATSAPP] Phone: ${phoneNumber}`);
      console.log(`[MOCK WHATSAPP] Message: ${message}`);
      return true;
    }

    // Format phone number (ensure it has whatsapp: prefix)
    const to = phoneNumber.startsWith("whatsapp:")
      ? phoneNumber
      : `whatsapp:${phoneNumber}`;
    const from = twilioWhatsAppNumber.startsWith("whatsapp:")
      ? twilioWhatsAppNumber
      : `whatsapp:${twilioWhatsAppNumber}`;

    // Twilio API uses Basic Auth
    const response = await axios.post(
      `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`,
      new URLSearchParams({
        To: to,
        From: from,
        Body: message,
      }),
      {
        auth: {
          username: accountSid,
          password: authToken,
        },
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    console.log(`[WHATSAPP] Successfully sent to ${phoneNumber}`);
    return response.status === 201;
  } catch (error) {
    console.error("[WHATSAPP ERROR]", error);
    return false;
  }
}

// ============================================================
// MAIN NOTIFICATION DISPATCHER
// ============================================================
export async function sendNotification(
  channel: string,
  recipient: string,
  title: string,
  message: string
): Promise<boolean> {
  const fullMessage = `🔔 PingMe Reminder\n\n📌 <b>${title}</b>\n\n${message}`;

  switch (channel) {
    case "EMAIL":
      return sendEmail(recipient, `PingMe: ${title}`, fullMessage);
    case "TELEGRAM":
      return sendTelegram(recipient, fullMessage);
    case "WHATSAPP":
      return sendWhatsApp(recipient, fullMessage);
    default:
      console.error(`Unknown channel: ${channel}`);
      return false;
  }
}
