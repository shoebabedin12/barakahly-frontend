/** Same rule as the API: a Bangladeshi mobile number, typed as 01..., 8801... or +8801..., with or without spaces. */
export function isBdMobile(raw: string): boolean {
  return /^(?:880|0)?1[3-9]\d{8}$/.test(raw.replace(/\D/g, ""));
}

/** The 01XXXXXXXXX form accounts are stored under; anything else is returned as typed. */
export function localPhone(raw: string): string {
  return isBdMobile(raw) ? `0${raw.replace(/\D/g, "").slice(-10)}` : raw.trim();
}
