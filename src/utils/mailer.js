import nodemailer from "nodemailer";
import env from "../config/env.js";

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: false, // true only if port 465
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

export const sendEmailOTP = async (to, otp) => {
  console.log("SMTP_USER:", env.SMTP_USER);
console.log("FROM_EMAIL:", env.FROM_EMAIL);
  try {

    await transporter.sendMail({
      from: env.FROM_EMAIL,
      to,
      subject: "Your OTP Code",
      html: `<h3>Your OTP is: ${otp}</h3>`,
    });

    console.log("✅ OTP email sent successfully");
  } catch (error) {
    console.error("❌ Email OTP sending failed:", error);
    throw new Error("Failed to send OTP email");
  }
};