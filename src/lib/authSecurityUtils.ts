export interface EmailValidationResult {
  isValid: boolean;
  message: string;
  normalizedEmail: string;
}

export interface PasswordStrengthResult {
  score: number; // 0 to 4
  label: 'Very Weak' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  color: string;
  bgBarColor: string;
  isSecured: boolean;
  checks: {
    minLength: boolean;
    hasUppercase: boolean;
    hasLowercase: boolean;
    hasNumber: boolean;
    hasSpecial: boolean;
  };
}

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export function validateEmailFormat(rawEmail: string): EmailValidationResult {
  const normalizedEmail = rawEmail.trim().toLowerCase();

  if (!normalizedEmail) {
    return {
      isValid: false,
      message: 'Email address is required.',
      normalizedEmail: '',
    };
  }

  if (normalizedEmail.length > 254) {
    return {
      isValid: false,
      message: 'Email address cannot exceed 254 characters.',
      normalizedEmail,
    };
  }

  if (!normalizedEmail.includes('@')) {
    return {
      isValid: false,
      message: 'Missing "@" symbol (format: user@domain.com).',
      normalizedEmail,
    };
  }

  const parts = normalizedEmail.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return {
      isValid: false,
      message: 'Invalid email structure (e.g. pharmacist@veridianrx.com).',
      normalizedEmail,
    };
  }

  const domain = parts[1];
  if (!domain.includes('.')) {
    return {
      isValid: false,
      message: 'Email domain must include a top-level extension (e.g. .com, .ph).',
      normalizedEmail,
    };
  }

  const domainExt = domain.split('.').pop() || '';
  if (domainExt.length < 2) {
    return {
      isValid: false,
      message: 'Domain extension is too short.',
      normalizedEmail,
    };
  }

  const isValid = EMAIL_REGEX.test(normalizedEmail);
  return {
    isValid,
    message: isValid
      ? 'Valid email format'
      : 'Please enter a valid email format (e.g. name@pharmacy.com).',
    normalizedEmail,
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?`~]/.test(password);

  const passedCount = [minLength, hasUppercase, hasLowercase, hasNumber, hasSpecial].filter(
    Boolean
  ).length;

  let score = 0;
  let label: PasswordStrengthResult['label'] = 'Very Weak';
  let color = 'text-red-600';
  let bgBarColor = 'bg-red-500';

  if (!password || password.length === 0) {
    score = 0;
    label = 'Very Weak';
    color = 'text-slate-400';
    bgBarColor = 'bg-slate-200';
  } else if (password.length < 6) {
    score = 0;
    label = 'Very Weak';
    color = 'text-red-600';
    bgBarColor = 'bg-red-500';
  } else if (passedCount <= 2) {
    score = 1;
    label = 'Weak';
    color = 'text-red-600';
    bgBarColor = 'bg-red-500';
  } else if (passedCount === 3) {
    score = 2;
    label = 'Fair';
    color = 'text-amber-600';
    bgBarColor = 'bg-amber-500';
  } else if (passedCount === 4) {
    score = 3;
    label = 'Good';
    color = 'text-blue-600';
    bgBarColor = 'bg-blue-500';
  } else {
    score = 4;
    label = 'Strong';
    color = 'text-emerald-700';
    bgBarColor = 'bg-emerald-600';
  }

  const isSecured = minLength && passedCount >= 3;

  return {
    score,
    label,
    color,
    bgBarColor,
    isSecured,
    checks: {
      minLength,
      hasUppercase,
      hasLowercase,
      hasNumber,
      hasSpecial,
    },
  };
}

export interface ClientDeviceInfo {
  browser: string;
  os: string;
  platform: string;
  screenResolution: string;
  timeZone: string;
  ipPlaceholder: string;
}

export function getClientDeviceInfo(): ClientDeviceInfo {
  if (typeof window === 'undefined') {
    return {
      browser: 'Web Client',
      os: 'Unknown OS',
      platform: 'Desktop',
      screenResolution: 'N/A',
      timeZone: 'Asia/Manila',
      ipPlaceholder: 'Active Session',
    };
  }

  const ua = navigator.userAgent;
  let browser = 'Chrome / Chromium';
  if (ua.includes('Firefox')) browser = 'Mozilla Firefox';
  else if (ua.includes('Edg/')) browser = 'Microsoft Edge';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Apple Safari';

  let os = 'Windows';
  if (ua.includes('Mac OS')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';

  return {
    browser,
    os,
    platform: window.innerWidth < 768 ? 'Mobile POS' : 'Desktop Terminal',
    screenResolution: `${window.screen.width} × ${window.screen.height}`,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Manila',
    ipPlaceholder: 'Secured TLS/HTTPS Connection',
  };
}

export const AUTO_LOCK_STORAGE_KEY = 'veridian_rx_auto_lock_minutes';

export function getStoredAutoLockMinutes(): number {
  if (typeof window === 'undefined') return 30;
  const stored = localStorage.getItem(AUTO_LOCK_STORAGE_KEY);
  if (!stored) return 30;
  const parsed = parseInt(stored, 10);
  return Number.isFinite(parsed) ? parsed : 30;
}

export function setStoredAutoLockMinutes(minutes: number): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTO_LOCK_STORAGE_KEY, String(minutes));
}
