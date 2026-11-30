// Sends e-mails to customers through EmailJS (https://www.emailjs.com).
// Put these three lines in the .env file of the project, then restart "npm run dev":
//   VITE_EMAILJS_SERVICE_ID=service_xxxxxxx
//   VITE_EMAILJS_TEMPLATE_ID=template_xxxxxxx
//   VITE_EMAILJS_PUBLIC_KEY=xxxxxxxxxxxxxxxx
// Without them nothing is sent and the system works as before.

const SERVICE = import.meta.env.VITE_EMAILJS_SERVICE_ID;
const TEMPLATE = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
const KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

export const SHOP_NAME = 'Mrs. G Gown Rental';
export const mailReady = () => !!(SERVICE && TEMPLATE && KEY);

const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The EmailJS template only needs these fields: {{to_email}} {{to_name}} {{subject}} {{message}} {{shop_name}}
export async function sendMail({ to, name, subject, message }) {
  if (!mailReady()) { console.warn('[mail] Not sent: the EMAILJS keys were not found. Check the .env file and restart "npm run dev".'); return { ok: false, skipped: true, reason: 'no-keys' }; }
  if (!validEmail(to)) { console.warn('[mail] Not sent: the customer has no valid e-mail address:', to); return { ok: false, skipped: true, reason: 'bad-address' }; }
  try {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: SERVICE, template_id: TEMPLATE, user_id: KEY,
        template_params: { to_email: String(to).trim(), to_name: name || 'Customer', subject, message, shop_name: SHOP_NAME },
      }),
    });
    if (!res.ok) { const why = await res.text(); console.error('[mail] EmailJS refused it:', res.status, why); return { ok: false, reason: why }; }
    console.info('[mail] Sent to', to, '-', subject);
    return { ok: true };
  } catch (err) {
    console.error('E-mail error:', err);
    return { ok: false };
  }
}

// Sends many e-mails one after another (the free plan allows about 1 per second)
export function sendMailQueue(list) {
  (async () => {
    for (const m of list) { await sendMail(m); await sleep(1100); }
  })();
}

/* ---------- dates ---------- */
export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const nice = (k) => {
  if (!k) return 'to be announced';
  const d = new Date(`${k}T00:00:00`);
  return isNaN(d) ? k : d.toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
};
const peso = (n) => `₱${Number(n || 0).toLocaleString()}`;
const sign = `\n\nThank you,\n${SHOP_NAME}`;

/* ---------- messages (b = { name, gmail, gownName, reservationDate, returnDate, ... }) ---------- */
export const mailConfirmed = (b) => ({
  to: b.gmail, name: b.name, subject: `Your reservation is confirmed - ${b.gownName}`,
  message:
    `Hi ${b.name},\n\nYour reservation is confirmed.\n\n` +
    `Gown / suit: ${b.gownName}\n` +
    `Pick-up date: ${nice(b.reservationDate)}\n` +
    `Return date: ${nice(b.returnDate)}\n` +
    (b.total != null ? `Total: ${peso(b.total)}\nDownpayment paid: ${peso(b.down)}\nBalance: ${peso(b.balance)}\n` : '') +
    `\nPlease bring your balance on the day of pick-up and return the gown on or before the return date.` + sign,
});

export const mailCancelled = (b) => ({
  to: b.gmail, name: b.name, subject: `Your reservation was cancelled - ${b.gownName}`,
  message:
    `Hi ${b.name},\n\nWe are sorry. The gown you reserved (${b.gownName}) has just been rented by another customer who paid the downpayment first, so your reservation was cancelled.\n\n` +
    `You are welcome to choose another gown on our website or visit the shop, and we will gladly help you find a similar one.` + sign,
});

export const mailPickup = (b) => ({
  to: b.gmail, name: b.name, subject: `Reminder: pick up your gown - ${b.gownName}`,
  message:
    `Hi ${b.name},\n\nThis is a friendly reminder that your pick-up date is ${nice(b.reservationDate)}.\n\n` +
    `Gown / suit: ${b.gownName}\n` + (b.returnDate ? `Return date: ${nice(b.returnDate)}\n` : '') + `\nSee you at the shop!` + sign,
});

export const mailReturn = (b) => ({
  to: b.gmail, name: b.name, subject: `Reminder: return your gown - ${b.gownName}`,
  message:
    `Hi ${b.name},\n\nPlease return ${b.gownName} on ${nice(b.returnDate)}.\n\n` +
    (b.rate > 0 ? `Returning it late has a penalty of ${peso(b.rate)} per day.\n\n` : '') + `Thank you for renting with us!` + sign,
});

export const mailOverdue = (b) => ({
  to: b.gmail, name: b.name, subject: `Your gown is overdue - ${b.gownName}`,
  message:
    `Hi ${b.name},\n\nOur records show that ${b.gownName} was due on ${nice(b.returnDate)} and has not been returned yet.\n\n` +
    (b.rate > 0 ? `A late penalty of ${peso(b.rate)} per day applies until it is returned.\n\n` : '') +
    `Please return it as soon as possible, or contact the shop if you need help.` + sign,
});

// For testing: open the browser console (F12) and type   mrsgTestMail('your@gmail.com')
if (typeof window !== 'undefined') {
  window.mrsgTestMail = async (to) => {
    console.info('[mail] keys found:', mailReady());
    const r = await sendMail({ to, name: 'Test', subject: 'Test e-mail from the gown rental system', message: 'If you can read this, the e-mail setup works.' });
    console.info('[mail] result:', r);
    return r;
  };
}