export type ReferralStats = {
  total: number;
  pending: number;
  rewarded: number;
  creditMonths: number;
};

export type StylistReferralSummary = {
  referralCode: string;
  shareUrl: string;
  stats: ReferralStats;
};

export const DEFAULT_REFERRAL_STATS: ReferralStats = {
  total: 0,
  pending: 0,
  rewarded: 0,
  creditMonths: 0,
};
