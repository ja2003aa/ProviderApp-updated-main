type ProviderAuthFlow = 'otp_login' | 'session_restore' | 'email_login' | 'logout';

type SafeTraceValue = string | number | boolean | null | undefined;
type TraceDetails = Record<string, SafeTraceValue>;

type ActiveAttempt = {
  id: string;
  flow: ProviderAuthFlow;
  startedAt: number;
  lastEventAt: number;
  sequence: number;
};

let activeAttempt: ActiveAttempt | null = null;

function createAttemptId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function maskAuthPhone(raw: string | null | undefined): string | null {
  const phone = String(raw || '');
  if (!phone) return null;
  if (phone.length <= 7) return '*'.repeat(phone.length);
  return `${phone.slice(0, 5)}${'*'.repeat(Math.max(3, phone.length - 8))}${phone.slice(-3)}`;
}

function sanitizeDetails(details: TraceDetails): Record<string, SafeTraceValue> {
  const safe: Record<string, SafeTraceValue> = {};

  for (const [key, value] of Object.entries(details)) {
    if (/otp|token|secret|password|authorization|credential/i.test(key)) {
      continue;
    }
    if (/phone/i.test(key)) {
      safe[key] = value == null ? value : maskAuthPhone(String(value));
      continue;
    }
    safe[key] = value;
  }

  return safe;
}

export function safeAuthError(error: unknown): TraceDetails {
  const candidate = error as { code?: unknown; name?: unknown } | null;
  return {
    errorCode: typeof candidate?.code === 'string' ? candidate.code : 'unknown',
    errorType: typeof candidate?.name === 'string' ? candidate.name : 'Error',
  };
}

export function startProviderAuthAttempt(
  flow: ProviderAuthFlow,
  requestedId?: string
): string {
  const now = Date.now();
  const id =
    requestedId && /^[a-zA-Z0-9_-]{8,80}$/.test(requestedId)
      ? requestedId
      : createAttemptId();
  activeAttempt = { id, flow, startedAt: now, lastEventAt: now, sequence: 0 };
  traceProviderAuthEvent('ATTEMPT_STARTED', { flow }, id);
  return id;
}

export function getActiveProviderAuthAttemptId(): string | null {
  return activeAttempt?.id || null;
}

export function ensureProviderAuthAttempt(flow: ProviderAuthFlow): string {
  return activeAttempt?.id || startProviderAuthAttempt(flow);
}

export function traceProviderAuthEvent(
  event: string,
  details: TraceDetails = {},
  attemptId?: string | null
): void {
  const now = Date.now();
  const attempt =
    activeAttempt && (!attemptId || activeAttempt.id === attemptId)
      ? activeAttempt
      : null;
  const id = attemptId || attempt?.id || 'unscoped';
  const sequence = attempt ? ++attempt.sequence : 0;
  const elapsedMs = attempt ? now - attempt.startedAt : undefined;
  const sincePreviousMs = attempt ? now - attempt.lastEventAt : undefined;

  if (attempt) {
    attempt.lastEventAt = now;
  }

  const payload = {
    event,
    attemptId: id,
    flow: attempt?.flow,
    sequence,
    elapsedMs,
    sincePreviousMs,
    ...sanitizeDetails(details),
  };
  const line = `[ProviderAuth] ${JSON.stringify(payload)}`;

  if (/FAILED|REJECTED|TIMEOUT|MISSING|DENIED/.test(event)) {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function finishProviderAuthAttempt(
  event: 'AUTH_LOGIN_COMPLETED' | 'AUTH_LOGOUT_COMPLETED' | 'AUTH_ATTEMPT_ABANDONED',
  details: TraceDetails = {}
): void {
  if (!activeAttempt) return;
  traceProviderAuthEvent(event, details, activeAttempt.id);
  activeAttempt = null;
}
