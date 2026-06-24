// import nodemailer from 'nodemailer';

/**
 * Email Service
 * Previously used Nodemailer/SMTP — switched to Brevo HTTP API
 * because Render (and Railway) block outbound SMTP ports.
 * Old SMTP code is commented out below for reference.
 */

// ─── BREVO HTTP API SENDER ────────────────────────────────────────────────────
/**
 * Sends an email via Brevo's HTTP API (port 443 — never blocked by hosting).
 * @param {object} mailOptions - Same shape as nodemailer mailOptions
 * @returns {{ messageId: string }}
 */
const sendBrevoEmail = async (mailOptions) => {
    const apiKey = process.env.BREVO_API_KEY;

    if (!apiKey) {
        // Fallback: simulate email in console when API key is missing (local dev)
        console.warn('\n==================================================');
        console.warn('⚠️  [Brevo] BREVO_API_KEY missing.');
        console.warn('⚠️  Email sending will be SIMULATED (logged to console).');
        console.warn('==================================================\n');
        console.log('📧 [SIMULATED EMAIL DELIVERY]');
        console.log(`From:    ${mailOptions.from}`);
        console.log(`To:      ${mailOptions.to}`);
        console.log(`Subject: ${mailOptions.subject}`);
        console.log(mailOptions.html || mailOptions.text);
        return { messageId: `simulated-${Date.now()}` };
    }

    // Parse "Name <email>" format from nodemailer-style `from` field
    const fromMatch = mailOptions.from.match(/^"?([^"<]+)"?\s*<([^>]+)>$/);
    const senderName  = fromMatch ? fromMatch[1].trim() : 'MediQ';
    const senderEmail = fromMatch ? fromMatch[2].trim() : process.env.SMTP_USER;

    const body = {
        sender:      { name: senderName, email: senderEmail },
        to:          [{ email: mailOptions.to }],
        subject:     mailOptions.subject,
        htmlContent: mailOptions.html || `<p>${mailOptions.text}</p>`
    };

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
        method:  'POST',
        headers: {
            'api-key':      apiKey,
            'Content-Type': 'application/json',
            'Accept':       'application/json'
        },
        body: JSON.stringify(body)
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Brevo API error ${response.status}: ${errText}`);
    }

    const data = await response.json();
    return { messageId: data.messageId || `brevo-${Date.now()}` };
};
// ─────────────────────────────────────────────────────────────────────────────

// ─── OLD NODEMAILER / SMTP CODE (commented out — kept for reference) ──────────
// let transporter = null;
// const getTransporter = () => {
//     if (transporter) return transporter;
//     const smtpUser = process.env.SMTP_USER?.trim();
//     const smtpPass = process.env.SMTP_PASS?.trim();
//     if (!smtpUser || !smtpPass) {
//         transporter = { sendMail: async (opts) => { console.log('[SIMULATED]', opts.subject); return { messageId: 'sim' }; } };
//         return transporter;
//     }
//     transporter = nodemailer.createTransport({
//         host: process.env.SMTP_HOST || 'smtp.gmail.com',
//         port: parseInt(process.env.SMTP_PORT) || 587,
//         secure: process.env.SMTP_SECURE === 'true',
//         auth: { user: smtpUser, pass: smtpPass }
//     });
//     return transporter;
// };
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Send verification email to new clinic owner
 */
export const sendVerificationEmail = async (email, token, ownerName) => {
    console.log('=== EMAIL DEBUG ===');
    console.log('Sending to:', email);
    console.log('Owner name:', ownerName);

    const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/verify/${token}`;
    console.log('Verification URL:', verificationUrl);

    const mailOptions = {
        from: `"MediQ" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to: email,
        subject: 'Verify Your MediQ Account',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0d9488, #0891b2); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">MediQ</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">Healthcare Queue Management</p>
                </div>
                
                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Welcome, ${ownerName}!</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        Thank you for registering your clinic with MediQ. 
                        Please verify your email address to activate your account.
                    </p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${verificationUrl}" 
                           style="background: #0d9488; color: white; padding: 14px 30px; 
                                  text-decoration: none; border-radius: 8px; font-weight: bold;
                                  display: inline-block;">
                            Verify Email Address
                        </a>
                    </div>
                    
                    <p style="color: #6b7280; font-size: 14px;">
                        Or copy this link: <br>
                        <a href="${verificationUrl}" style="color: #0d9488;">${verificationUrl}</a>
                    </p>
                    
                    <p style="color: #9ca3af; font-size: 12px; margin-top: 30px;">
                        This link expires in 24 hours. If you didn't create this account, 
                        please ignore this email.
                    </p>
                </div>
                
                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQ. All rights reserved.
                    </p>
                </div>
            </div>
        `
    };

    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log('✅ Verification email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Email sending error:', error.message);
        return { success: false, error: error.message };
    }
};

/**
 * Send welcome email after verification
 */
export const sendWelcomeEmail = async (email, ownerName, clinicName) => {
    const loginUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/login`;

    const mailOptions = {
        from: `"MediQ" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to: email,
        subject: `Welcome to MediQ, ${clinicName}!`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0d9488, #0891b2); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">🎉 Welcome to MediQ!</h1>
                </div>
                
                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Hi ${ownerName},</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        Your clinic <strong>${clinicName}</strong> is now verified and ready to use!
                    </p>
                    
                    <h3 style="color: #1f2937;">Next Steps:</h3>
                    <ol style="color: #4b5563;">
                        <li>Choose a subscription plan</li>
                        <li>Add doctors to your clinic</li>
                        <li>Create receptionists</li>
                        <li>Start managing patient queues!</li>
                    </ol>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${loginUrl}" 
                           style="background: #0d9488; color: white; padding: 14px 30px; 
                                  text-decoration: none; border-radius: 8px; font-weight: bold;">
                            Login to Dashboard
                        </a>
                    </div>
                </div>
            </div>
        `
    };

    try {
        // const emailTransporter = getTransporter();
        // await emailTransporter.sendMail(mailOptions);
        await sendBrevoEmail(mailOptions);
        return { success: true };
    } catch (error) {
        console.error('Welcome email error:', error);
        return { success: false, error: error.message };
    }
};

/**
 * Send invitation email to new team member (doctor/receptionist)
 */
export const sendInvitationEmail = async ({ to, name, role, clinicName, tempPassword, loginUrl }) => {
    const mailOptions = {
        from: `"MediQ" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to,
        subject: `You're Invited to Join ${clinicName} on MediQ`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0d9488, #0891b2); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">MediQ</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">Healthcare Queue Management</p>
                </div>

                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Welcome, ${name}!</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        You have been invited to join <strong>${clinicName}</strong> as a <strong>${role}</strong>.
                    </p>
                    <div style="background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; margin: 20px 0;">
                        <h3 style="color: #1f2937; margin-top: 0;">Your Login Credentials</h3>
                        <p style="color: #4b5563; margin: 5px 0;"><strong>Email:</strong> ${to}</p>
                        <p style="color: #4b5563; margin: 5px 0;"><strong>Temporary Password:</strong> <code style="background: #f3f4f6; padding: 2px 8px; border-radius: 4px;">${tempPassword}</code></p>
                    </div>
                    
                    <p style="color: #dc2626; font-size: 14px;">
                        ⚠️ You will be asked to change your password on first login.
                    </p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${loginUrl}/login" 
                           style="background: #0d9488; color: white; padding: 14px 30px; 
                                  text-decoration: none; border-radius: 8px; font-weight: bold;
                                  display: inline-block;">
                            Login to MediQ
                        </a>
                    </div>
                </div>
                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQ. All rights reserved.
                    </p>
                </div>
            </div>  `
    };
    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log('✅Invitation email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌Invitation email error:', error.message);
        return { success: false, error: error.message };
    }
};

/**
 * Send tracking link email to patient after token creation
 */
export const sendTrackingLinkEmail = async ({ to, patientName, tokenNumber, trackingLink, clinicName, doctorName }) => {
    const mailOptions = {
        from: `"MediQ" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to,
        subject: `Your Queue Token #${tokenNumber} - Track Your Position`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0d9488, #0891b2); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">MediQ</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">Your Queue Token</p>
                </div>

                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Hi ${patientName}!</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        Your token has been created at <strong>${clinicName}</strong>.
                    </p>
                    
                    <div style="background: white; border: 2px solid #0d9488; border-radius: 12px; padding: 25px; margin: 20px 0; text-align: center;">
                        <p style="color: #6b7280; margin: 0; font-size: 14px;">Your Token Number</p>
                        <h1 style="color: #0d9488; margin: 10px 0; font-size: 48px;">#${tokenNumber}</h1>
                        <p style="color: #4b5563; margin: 0;">Doctor: <strong>${doctorName}</strong></p>
                    </div>
                    
                    <p style="color: #4b5563; font-size: 16px;">
                        Track your queue position in real-time:
                    </p>
                    
                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${trackingLink}" 
                           style="background: #0d9488; color: white; padding: 14px 30px; 
                                  text-decoration: none; border-radius: 8px; font-weight: bold;
                                  display: inline-block;">
                            Track My Position
                        </a>
                    </div>
                    
                    <p style="color: #6b7280; font-size: 14px;">
                        Or copy this link: <br>
                        <a href="${trackingLink}" style="color: #0d9488;">${trackingLink}</a>
                    </p>
                </div>
                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQ. All rights reserved.
                    </p>
                </div>
            </div>
        `
    };
    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log('✅ Tracking link email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Tracking link email error:', error.message);
        return { success: false, error: error.message };
    }
};

/**
 * Send email verification to a new patient account
 * Points to PATIENT_PORTAL_URL (port 5174) not the clinic frontend (5173)
 */
export const sendPatientVerificationEmail = async (email, token, patientName) => {
    const verificationUrl = `${process.env.PATIENT_PORTAL_URL || 'http://localhost:5174'}/verify/${token}`;

    console.log('=== PATIENT EMAIL DEBUG ===');
    console.log('Sending to:', email);
    console.log('Patient name:', patientName);
    console.log('Verification URL:', verificationUrl);

    const mailOptions = {
        from: `"MediQueue" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to: email,
        subject: 'Verify Your MediQueue Patient Account',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0d9488, #059669); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">MediQueue</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">Patient Portal</p>
                </div>

                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Welcome, ${patientName}!</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        Thanks for signing up on MediQueue. Please verify your email
                        to activate your account and start booking appointments.
                    </p>

                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${verificationUrl}"
                           style="background: #0d9488; color: white; padding: 14px 30px;
                                  text-decoration: none; border-radius: 8px; font-weight: bold;
                                  display: inline-block;">
                            Verify Email Address
                        </a>
                    </div>

                    <p style="color: #6b7280; font-size: 14px;">
                        Or copy this link:<br>
                        <a href="${verificationUrl}" style="color: #0d9488;">${verificationUrl}</a>
                    </p>

                    <p style="color: #9ca3af; font-size: 12px; margin-top: 30px;">
                        This link expires in 24 hours. If you didn't create this account,
                        please ignore this email.
                    </p>
                </div>

                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQueue. All rights reserved.
                    </p>
                </div>
            </div>
        `
    };

    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log('✅ Patient verification email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Patient verification email error:', error.message);
        return { success: false, error: error.message };
    }
};

/**
 * Send password reset OTP email to clinic owner or staff member
 */
export const sendResetPasswordEmail = async (email, otp, name) => {
    const mailOptions = {
        from: `"MediQ" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to: email,
        subject: 'Your MediQ Password Reset OTP',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0d9488, #0891b2); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">MediQ</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">One-Time Password (OTP)</p>
                </div>
                
                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Hello, ${name}!</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        We received a request to reset your password. Use the verification code below to proceed with changing your password.
                    </p>
                    
                    <div style="text-align: center; margin: 40px 0;">
                        <span style="font-size: 36px; font-weight: bold; letter-spacing: 6px; padding: 15px 30px; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 8px; color: #0d9488; display: inline-block;">
                            ${otp}
                        </span>
                    </div>
                    
                    <p style="color: #9ca3af; font-size: 12px; margin-top: 30px; text-align: center;">
                        This code is valid for 10 minutes. If you did not request a password reset, 
                        please ignore this email.
                    </p>
                </div>
                
                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQ. All rights reserved.
                    </p>
                </div>
            </div>
        `
    };

    console.log('=== CLINIC OWNER OTP DEBUG ===');
    console.log('Sending to:', email);
    console.log('Owner name:', name);
    console.log('OTP Code:', otp);

    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log('✅ Reset password OTP email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Reset password OTP email error:', error.message);
        return { success: false, error: error.message };
    }
};

/**
 * Send password reset OTP email to a patient
 */
export const sendPatientResetPasswordEmail = async (email, otp, name) => {
    const mailOptions = {
        from: `"MediQueue" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to: email,
        subject: 'Your MediQueue Patient Password Reset OTP',
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0d9488, #059669); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">MediQueue</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">Patient Portal OTP</p>
                </div>

                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Hello, ${name}!</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        We received a request to reset your patient portal password. Use the verification code below to proceed with changing your password.
                    </p>

                    <div style="text-align: center; margin: 40px 0;">
                        <span style="font-size: 36px; font-weight: bold; letter-spacing: 6px; padding: 15px 30px; background: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 8px; color: #0d9488; display: inline-block;">
                            ${otp}
                        </span>
                    </div>

                    <p style="color: #9ca3af; font-size: 12px; margin-top: 30px; text-align: center;">
                        This code is valid for 10 minutes. If you did not request a password reset,
                        please ignore this email.
                    </p>
                </div>

                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQueue. All rights reserved.
                    </p>
                </div>
            </div>
        `
    };

    console.log('=== PATIENT OTP DEBUG ===');
    console.log('Sending to:', email);
    console.log('Patient name:', name);
    console.log('OTP Code:', otp);

    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log('✅ Patient reset password OTP email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Patient reset password OTP email error:', error.message);
        return { success: false, error: error.message };
    }
};

/**
 * Send email when subscription has expired
 */
export const sendSubscriptionExpiredEmail = async (email, ownerName, clinicName) => {
    const pricingUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/pricing`;

    const mailOptions = {
        from: `"MediQ" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to: email,
        subject: `⚠️ Your MediQ Subscription for ${clinicName} has Expired`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #ef4444, #b91c1c); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Subscription Expired</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">Action Required for ${clinicName}</p>
                </div>
                
                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Hello, ${ownerName},</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        This is to inform you that your subscription for <strong>${clinicName}</strong> has expired. 
                    </p>
                    <p style="color: #4b5563; font-size: 16px;">
                        Due to the expiration, your clinic's capacity to generate queue tokens, manage patient discovery online bookings, or add/manage team members has been restricted.
                    </p>
                    
                    <div style="background: #fee2e2; border: 1px solid #fca5a5; border-radius: 8px; padding: 15px; margin: 20px 0; color: #991b1b; font-size: 14px;">
                        <strong>Note:</strong> All existing data, including your logs, staff members, and settings are safe. However, you must renew your plan to resume normal queue operations.
                    </div>

                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${pricingUrl}" 
                           style="background: #dc2626; color: white; padding: 14px 30px; 
                                  text-decoration: none; border-radius: 8px; font-weight: bold;
                                  display: inline-block;">
                            Renew Subscription Now
                        </a>
                    </div>
                    
                    <p style="color: #6b7280; font-size: 14px;">
                        Or copy this link to your browser: <br>
                        <a href="${pricingUrl}" style="color: #ef4444;">${pricingUrl}</a>
                    </p>
                </div>
                
                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQ. All rights reserved.
                    </p>
                </div>
            </div>
        `
    };

    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log('✅ Subscription expired email sent:', info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error('❌ Subscription expired email error:', error.message);
        return { success: false, error: error.message };
    }
};

/**
 * Send email when subscription is expiring soon (e.g. 3 days or 1 day warning)
 */
export const sendSubscriptionExpiringSoonEmail = async (email, ownerName, clinicName, daysRemaining, expiryDate) => {
    const pricingUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/pricing`;
    const formattedExpiryDate = new Date(expiryDate).toLocaleDateString(undefined, {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    const mailOptions = {
        from: `"MediQ" <${process.env.SMTP_USER || 'noreply@mediqueue.com'}>`,
        to: email,
        subject: `⚠️ Notice: Your MediQ Subscription expires in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #f97316, #ea580c); padding: 30px; text-align: center;">
                    <h1 style="color: white; margin: 0;">Subscription Expiring Soon</h1>
                    <p style="color: rgba(255,255,255,0.9); margin-top: 5px;">Renewal Notice for ${clinicName}</p>
                </div>
                
                <div style="padding: 30px; background: #f9fafb;">
                    <h2 style="color: #1f2937;">Hello, ${ownerName},</h2>
                    <p style="color: #4b5563; font-size: 16px;">
                        This is a friendly reminder that your subscription for <strong>${clinicName}</strong> is expiring in <strong>${daysRemaining} day${daysRemaining === 1 ? '' : 's'}</strong> on <strong>${formattedExpiryDate}</strong>.
                    </p>
                    <p style="color: #4b5563; font-size: 16px;">
                        To prevent any disruption in patient token operations or staff dashboard access, please renew your subscription before the expiry date.
                    </p>

                    <div style="text-align: center; margin: 30px 0;">
                        <a href="${pricingUrl}" 
                           style="background: #ea580c; color: white; padding: 14px 30px; 
                                  text-decoration: none; border-radius: 8px; font-weight: bold;
                                  display: inline-block;">
                            Renew Subscription
                        </a>
                    </div>
                    
                    <p style="color: #6b7280; font-size: 14px;">
                        Or copy this link to your browser: <br>
                        <a href="${pricingUrl}" style="color: #ea580c;">${pricingUrl}</a>
                    </p>
                </div>
                
                <div style="background: #1f2937; padding: 20px; text-align: center;">
                    <p style="color: #9ca3af; margin: 0; font-size: 12px;">
                        © 2026 MediQ. All rights reserved.
                    </p>
                </div>
            </div>
        `
    };

    try {
        // const emailTransporter = getTransporter();
        // const info = await emailTransporter.sendMail(mailOptions);
        const info = await sendBrevoEmail(mailOptions);
        console.log(`✅ Subscription expiring soon (${daysRemaining} days) email sent:`, info.messageId);
        return { success: true, messageId: info.messageId };
    } catch (error) {
        console.error(`❌ Subscription expiring soon (${daysRemaining} days) email error:`, error.message);
        return { success: false, error: error.message };
    }
};