function parseCookies(cookieHeader = '') {
  const cookies = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export function isPinEnabled(config) {
  return Boolean(config.pin && config.pin !== 'none');
}

export function extractPinFromReq(req) {
  const headerPin = req.headers['x-anti-pin'];
  if (typeof headerPin === 'string' && headerPin) return headerPin;

  if (req.query?.pin) return String(req.query.pin);

  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const urlPin = urlObj.searchParams.get('pin');
    if (urlPin) return urlPin;
  } catch {}

  const cookies = parseCookies(req.headers.cookie || '');
  if (cookies.anti_pin) return cookies.anti_pin;

  return '';
}

export function createAuthCheck(getConfig) {
  return (req) => {
    const cfg = getConfig();
    if (!isPinEnabled(cfg)) return true;
    return extractPinFromReq(req) === String(cfg.pin);
  };
}

export function requireAuthMiddleware(authCheck) {
  return (req, res, next) => {
    if (authCheck(req)) return next();
    return res.status(401).json({ error: 'PIN required or invalid' });
  };
}
