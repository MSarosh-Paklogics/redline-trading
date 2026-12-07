export interface User { id: string; email: string; accountKind: "CUSTOMER"; status: "ACTIVE"; emailVerifiedAt: string }
export interface SessionInfo {
  id: string; deviceLabel: string | null; createdAt: string;
  lastRefreshedAt: string; idleExpiresAt: string; expiresAt: string;
}
export interface Grant { state: "AUTHENTICATED"; accessToken: string; expiresIn: number; user: User }
export interface MfaChallenge { state: "MFA_REQUIRED"; challengeToken: string; expiresIn: number }
export interface Me { user: User; session: SessionInfo }
