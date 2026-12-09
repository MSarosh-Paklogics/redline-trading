export interface User { id: string; email: string; accountKind: "CUSTOMER"; status: "ACTIVE"; emailVerifiedAt: string }
export interface SessionInfo {
  id: string; deviceLabel: string | null; createdAt: string;
  lastRefreshedAt: string; idleExpiresAt: string; expiresAt: string;
}
export interface Grant { state: "AUTHENTICATED"; accessToken: string; expiresIn: number; user: User }
export interface MfaChallenge { state: "MFA_REQUIRED"; challengeToken: string; expiresIn: number; gen: string }
export interface Me { user: User; session: SessionInfo }
export interface ListedSession extends SessionInfo { isCurrent: boolean }
export interface Profile { displayName: string | null }
export interface Preferences { theme: "system" | "light" | "dark"; timeZone: string | null }
export interface SelfData { user: User; profile: Profile; preferences: Preferences }
