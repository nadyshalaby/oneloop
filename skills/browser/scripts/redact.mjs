// Masks secret-shaped text before the browser skill prints it, so a key shown on a page never
// reaches the chat: the token shapes of the law scout's secret rows (9.5), a password or a secret
// parameter in a URL, a card number, and any long random-looking string.

const TOKEN_SHAPES = Object.freeze([
  /AKIA[0-9A-Z]{16}/g,
  /-----BEGIN[ A-Z]*PRIVATE KEY(?: BLOCK)?-----[\s\S]*?(?:-----END[ A-Z]*PRIVATE KEY(?: BLOCK)?-----|$)/g,
  /gh[opsur]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{40,}|glpat-[A-Za-z0-9_-]{20,}/g,
  /xox[baprs]-[A-Za-z0-9-]{10,}|xapp-[A-Za-z0-9-]{10,}|hooks\.slack\.com\/services\/T[A-Za-z0-9]+\/B[A-Za-z0-9]+\/[A-Za-z0-9]+/g,
  /AIza[0-9A-Za-z_-]{35}|ya29\.[0-9A-Za-z_-]{20,}/g,
  /sk-[A-Za-z0-9_-]{20,}|[sr]k_(?:live|test)_[A-Za-z0-9]{16,}|whsec_[A-Za-z0-9]{20,}/g,
  /npm_[A-Za-z0-9]{36}|SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}|hf_[A-Za-z0-9]{30,}/g,
  /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /Bearer\s+[A-Za-z0-9_.~+/=-]{20,}/g,
]);
const URL_PASSWORD = /(\b[a-z][a-z0-9+.-]*:\/\/[^/:@\s"']+:)([^@/\s"']+)(@)/gi;
const SECRET_PARAM = /([?&#;](?:access_token|id_token|refresh_token|token|code|key|api_?key|secret|client_secret|password|passwd|pwd|auth|sig|signature|session|session_?id|sid|otp)=)([^&#\s"']{6,})/gi;
const CARD_CANDIDATE = /\b[2-6](?:[ -]?\d){12,18}\b/g;
const LONG_RUN = /[A-Za-z0-9_+/=-]{24,}/g;
const WORD_PART = /[-_/]/;
const KEY_LENGTH = 20; // a run with no part this long between - _ / reads as words or a path, not a key

const hidden = (secret) => `[hidden secret, ${secret.length} chars]`;

// The Luhn check every card number passes, so a long order number rarely gets masked.
function passesCardCheck(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    const digit = Number(digits[digits.length - 1 - i]);
    const doubled = i % 2 ? digit * 2 : digit;
    sum += doubled > 9 ? doubled - 9 : doubled;
  }
  return sum % 10 === 0;
}

function maskCard(candidate) {
  const digits = candidate.replace(/\D/g, '');
  return digits.length >= 13 && passesCardCheck(digits) ? `[hidden card number ending ${digits.slice(-4)}]` : candidate;
}

function looksRandom(run) {
  const isMixed = /\d/.test(run) && /[A-Za-z]/.test(run);
  return isMixed && run.split(WORD_PART).some((part) => part.length >= KEY_LENGTH);
}

export function redact(text) {
  const tokensMasked = TOKEN_SHAPES.reduce((masked, shape) => masked.replace(shape, hidden), String(text));
  return tokensMasked
    .replace(URL_PASSWORD, (_match, before, password, at) => `${before}${hidden(password)}${at}`)
    .replace(SECRET_PARAM, (_match, name, value) => `${name}${hidden(value)}`)
    .replace(CARD_CANDIDATE, maskCard)
    .replace(LONG_RUN, (run) => (looksRandom(run) ? hidden(run) : run));
}
