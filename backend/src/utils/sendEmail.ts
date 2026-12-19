import { Resend } from "resend";
import { ApiError } from "./ApiError";

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
}

export const sendEmail = async ({ to, subject, html }: SendEmailOptions) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new ApiError(500, "RESEND_API_KEY is not configured in environment variables");
  }

  const resend = new Resend(apiKey);

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.SENDER_EMAIL || "onboarding@resend.dev",
      to,
      subject,
      html,
    });

    if (error) {
      console.error("Resend Email Error:", error);
      throw new ApiError(500, `Email delivery failed: ${error.message}`);
    }

    return data;
  } catch (error: any) {
    console.error("Error sending email:", error);
    throw new ApiError(500, error?.message || "Failed to send email");
  }
};