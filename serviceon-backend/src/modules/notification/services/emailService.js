const nodemailer = require("nodemailer");

/**
 * emailService.js — Nodemailer Transport Setup
 *
 * In production: Uses SMTP credentials from .env (e.g., Resend, Brevo, SendGrid).
 * In development: If no SMTP credentials, logs the message to console.
 */

const getTransporter = () => {
  if (process.env.NODEMAILER_HOST && process.env.NODEMAILER_USER) {
    return nodemailer.createTransport({
      host: process.env.NODEMAILER_HOST,
      port: process.env.NODEMAILER_PORT || 587,
      secure: false,
      auth: {
        user: process.env.NODEMAILER_USER,
        pass: process.env.NODEMAILER_PASS,
      },
    });
  }

  // Fallback to console logger in dev mode if SMTP isn't configured yet
  return {
    sendMail: async (options) => {
      console.log("📧 [MOCK EMAIL SENT]");
      console.log(`   To: ${options.to}`);
      console.log(`   Subject: ${options.subject}`);
      console.log(`   Body:\n${options.text || options.html}`);
      return { messageId: "mock-email-id" };
    },
  };
};

const sendBookingEmail = async (to, subject, htmlContent) => {
  const transporter = getTransporter();
  return transporter.sendMail({
    from: '"ServiceON" <noreply@serviceon.com>',
    to,
    subject,
    html: htmlContent,
  });
};

module.exports = { sendBookingEmail };
