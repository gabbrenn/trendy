export interface EmailTemplate {
  subject: string;
  htmlContent: string;
  textContent: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapBrandedEmail(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:24px;background-color:#fdf7f9;font-family:Inter,Arial,sans-serif;color:#3b1024;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #ebd6df;border-radius:16px;overflow:hidden;">
    <div style="background:#49152d;padding:20px 28px;">
      <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:0.18em;">TRENDY</span>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 12px;font-size:20px;color:#3b1024;">${escapeHtml(title)}</h1>
      ${bodyHtml}
    </div>
    <div style="padding:16px 28px;background:#faf0f4;border-top:1px solid #ebd6df;font-size:12px;color:#8c6275;">
      Sent confidentially by TRENDY. If you did not request this email, you can safely ignore it.
    </div>
  </div>
</body>
</html>`;
}

export function buildVerificationEmailTemplate(params: {
  recipientName?: string | null;
  verifyUrl: string;
  expiresHours: number;
}): EmailTemplate {
  const greeting = params.recipientName
    ? `Hi ${escapeHtml(params.recipientName)},`
    : 'Hello,';
  const safeUrl = escapeHtml(params.verifyUrl);

  return {
    subject: 'Verify your TRENDY email address',
    htmlContent: wrapBrandedEmail(
      'Verify your email address',
      `<p style="font-size:14px;line-height:1.6;color:#66344b;">${greeting}</p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         Please confirm your email address by clicking the button below. This link expires in ${params.expiresHours} hours.
       </p>
       <p style="margin:24px 0;">
         <a href="${safeUrl}" style="display:inline-block;background:#b52e65;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;">
           Verify Email Address
         </a>
       </p>
       <p style="font-size:12px;color:#8c6275;word-break:break-all;">Or copy this link: ${safeUrl}</p>`,
    ),
    textContent: `Verify your TRENDY email address (expires in ${params.expiresHours} hours): ${params.verifyUrl}`,
  };
}

export function buildPasswordResetEmailTemplate(params: {
  recipientName?: string | null;
  resetUrl: string;
  expiresMinutes: number;
}): EmailTemplate {
  const greeting = params.recipientName
    ? `Hi ${escapeHtml(params.recipientName)},`
    : 'Hello,';
  const safeUrl = escapeHtml(params.resetUrl);

  return {
    subject: 'Reset your TRENDY password',
    htmlContent: wrapBrandedEmail(
      'Password reset request',
      `<p style="font-size:14px;line-height:1.6;color:#66344b;">${greeting}</p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         We received a request to reset your password. Use the button below within ${params.expiresMinutes} minutes.
       </p>
       <p style="margin:24px 0;">
         <a href="${safeUrl}" style="display:inline-block;background:#49152d;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;">
           Reset Password
         </a>
       </p>
       <p style="font-size:12px;color:#8c6275;word-break:break-all;">Or copy this link: ${safeUrl}</p>`,
    ),
    textContent: `Reset your TRENDY password (valid for ${params.expiresMinutes} minutes): ${params.resetUrl}`,
  };
}

export function buildSellerApplicationSubmittedTemplate(params: {
  applicantName: string;
  storeName: string;
  statusUrl: string;
}): EmailTemplate {
  const safeName = escapeHtml(params.applicantName);
  const safeStore = escapeHtml(params.storeName);
  const safeUrl = escapeHtml(params.statusUrl);

  return {
    subject: `TRENDY Seller Application Received — ${params.storeName}`,
    htmlContent: wrapBrandedEmail(
      'Seller application received',
      `<p style="font-size:14px;line-height:1.6;color:#66344b;">Hi ${safeName},</p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         Thank you for applying to become an Independent Seller on TRENDY with your proposed store <strong>${safeStore}</strong>.
       </p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         Our team will review your application and notify you once a decision has been made.
       </p>
       <p style="margin:24px 0;">
         <a href="${safeUrl}" style="display:inline-block;background:#49152d;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;">
           View Application Status
         </a>
       </p>`,
    ),
    textContent: `Hi ${params.applicantName}, we received your TRENDY Independent Seller application for "${params.storeName}". Check your status at ${params.statusUrl}`,
  };
}

export function buildSellerApplicationApprovedTemplate(params: {
  applicantName: string;
  storeName: string;
  dashboardUrl: string;
}): EmailTemplate {
  const safeName = escapeHtml(params.applicantName);
  const safeStore = escapeHtml(params.storeName);
  const safeUrl = escapeHtml(params.dashboardUrl);

  return {
    subject: `Congratulations! Your TRENDY Store "${params.storeName}" is Approved`,
    htmlContent: wrapBrandedEmail(
      'Your seller application is approved',
      `<p style="font-size:14px;line-height:1.6;color:#66344b;">Hi ${safeName},</p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         Great news! Your application to sell on TRENDY with <strong>${safeStore}</strong> has been approved.
       </p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         You can now access your Independent Seller Dashboard while continuing to shop with your same TRENDY account.
       </p>
       <p style="margin:24px 0;">
         <a href="${safeUrl}" style="display:inline-block;background:#b52e65;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;">
           Open Seller Dashboard
         </a>
       </p>`,
    ),
    textContent: `Congratulations ${params.applicantName}! Your TRENDY store "${params.storeName}" has been approved. Open your Seller Dashboard at ${params.dashboardUrl}`,
  };
}

export function buildSellerApplicationRejectedTemplate(params: {
  applicantName: string;
  storeName: string;
  rejectionReason: string;
  reapplyUrl: string;
}): EmailTemplate {
  const safeName = escapeHtml(params.applicantName);
  const safeStore = escapeHtml(params.storeName);
  const safeReason = escapeHtml(params.rejectionReason);
  const safeUrl = escapeHtml(params.reapplyUrl);

  return {
    subject: `Update on your TRENDY Seller Application — ${params.storeName}`,
    htmlContent: wrapBrandedEmail(
      'Seller application update',
      `<p style="font-size:14px;line-height:1.6;color:#66344b;">Hi ${safeName},</p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         Thank you for your interest in selling on TRENDY with <strong>${safeStore}</strong>. Unfortunately, your application was not approved at this time.
       </p>
       <div style="margin:16px 0;padding:14px 16px;background:#faf0f4;border-left:4px solid #b52e65;border-radius:8px;">
         <p style="margin:0 0 4px;font-size:12px;font-weight:700;color:#3b1024;">Reason:</p>
         <p style="margin:0;font-size:13px;line-height:1.5;color:#66344b;">${safeReason}</p>
       </div>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         You may update your details and resubmit your application when ready.
       </p>
       <p style="margin:24px 0;">
         <a href="${safeUrl}" style="display:inline-block;background:#49152d;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;">
           Review &amp; Resubmit
         </a>
       </p>`,
    ),
    textContent: `Hi ${params.applicantName}, your TRENDY seller application for "${params.storeName}" was not approved. Reason: ${params.rejectionReason}. You can update and resubmit at ${params.reapplyUrl}`,
  };
}

export function buildNewMessageEmailTemplate(params: {
  recipientName?: string | null;
  contextLabel: string;
  actionUrl: string;
}): EmailTemplate {
  const greeting = params.recipientName
    ? `Hi ${escapeHtml(params.recipientName)},`
    : 'Hello,';
  const safeContext = escapeHtml(params.contextLabel);
  const safeUrl = escapeHtml(params.actionUrl);

  return {
    subject: `New message on TRENDY — ${params.contextLabel}`,
    htmlContent: wrapBrandedEmail(
      'You have a new message',
      `<p style="font-size:14px;line-height:1.6;color:#66344b;">${greeting}</p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         You received a new message regarding <strong>${safeContext}</strong>. For your privacy, message content is only visible inside your TRENDY inbox.
       </p>
       <p style="margin:24px 0;">
         <a href="${safeUrl}" style="display:inline-block;background:#b52e65;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;">
           Open Conversation
         </a>
       </p>`,
    ),
    textContent: `You have a new message on TRENDY regarding ${params.contextLabel}. View it securely at: ${params.actionUrl}`,
  };
}

export function buildGuestRecoveryEmailTemplate(params: {
  guestName?: string | null;
  recoveryUrl: string;
  expiresHours: number;
}): EmailTemplate {
  const greeting = params.guestName
    ? `Hi ${escapeHtml(params.guestName)},`
    : 'Hello,';
  const safeUrl = escapeHtml(params.recoveryUrl);

  return {
    subject: 'Access your TRENDY guest conversations',
    htmlContent: wrapBrandedEmail(
      'Recover your guest conversation access',
      `<p style="font-size:14px;line-height:1.6;color:#66344b;">${greeting}</p>
       <p style="font-size:14px;line-height:1.6;color:#66344b;">
         Use the secure link below to continue your TRENDY inquiry. This link expires in ${params.expiresHours} hours.
       </p>
       <p style="margin:24px 0;">
         <a href="${safeUrl}" style="display:inline-block;background:#b52e65;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:9999px;font-size:14px;font-weight:600;">
           Continue Conversation
         </a>
       </p>
       <p style="font-size:12px;color:#8c6275;word-break:break-all;">Or copy this link: ${safeUrl}</p>`,
    ),
    textContent: `Recover access to your TRENDY guest conversation (expires in ${params.expiresHours} hours): ${params.recoveryUrl}`,
  };
}
