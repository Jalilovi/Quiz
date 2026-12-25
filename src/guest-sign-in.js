// Rate limits during anonymous Auth must not be reported as email delivery failures.
export function isGuestSignInRateLimited(error) {
  return Number(error?.status) === 429 ||
    ['over_request_rate_limit', 'over_anon_sign_in_rate_limit', 'over_anonymous_sign_in_rate_limit'].includes(error?.code);
}
