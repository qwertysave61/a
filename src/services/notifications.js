// Simple notifications adapter (stubs for FCM/SMS/Email)
// Replace implementations with real providers as needed

async function sendPushNotification(toUserIds, title, body, data = {}) {
  // TODO: integrate FCM/APNs. For now, log once.
  console.log(`[PUSH] to:${JSON.stringify(toUserIds)} title:${title} body:${body} data:${JSON.stringify(data)}`);
}

async function sendSMS(phoneNumbers, message) {
  // TODO: integrate SMS provider (e.g., Twilio)
  console.log(`[SMS] to:${JSON.stringify(phoneNumbers)} message:${message}`);
}

async function sendEmail(emails, subject, html) {
  // TODO: integrate Email provider (e.g., SES, SendGrid)
  console.log(`[EMAIL] to:${JSON.stringify(emails)} subject:${subject}`);
}

module.exports = {
  sendPushNotification,
  sendSMS,
  sendEmail
};


