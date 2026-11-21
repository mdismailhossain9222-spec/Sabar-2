/**
 * Authentication Module — Server-Side Auth Proxy
 *
 * All authentication flows through /api/auth/* endpoints.
 * This bypasses direct browser→Supabase connections (DNS unavailable).
 */

export type AuthResult = {
  success: boolean;
  user?: { email: string; name: string };
  error?: string;
};

const AUTH_API = "/api/auth";

export async function signInWithPassword(
  email: string,
  password: string
): Promise<AuthResult> {
  try {
    const res = await fetch(`${AUTH_API}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "include",
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      return { success: false, error: data.error || `HTTP ${res.status}` };
    }

    const data = await res.json();
    if (data.success && data.token) {
      return { success: true, user: data.user };
    }

    return { success: false, error: "Login failed" };
  } catch (err) {
    console.error("[Auth] Sign in error:", err);
    return { success: false, error: "Network error - please check your connection" };
  }
}

export async function signOut(): Promise<void> {
  try {
    await fetch(`${AUTH_API}/logout`, { method: "POST", credentials: "include" });
  } catch {}
}

export async function getSession() {
  try {
    const res = await fetch(`${AUTH_API}/login`, {
      credentials: "include",
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data.authenticated && data.user) {
      const token = document.cookie
        .split("; ")
        .find(row => row.startsWith("session-token="))
        ?.split("=")[1];
      if (token) return { user: data.user, token };
    }
    return null;
  } catch {
    return null;
  }
}

// MFA stubs
export async function enrollMfa() {
  return { success: false, error: "2FA disabled" };
}

export async function verifyMfa(_factorId: string, _challengeId: string, _code: string) {
  return { success: false, error: "2FA disabled" };
}

export async function verifyMfaEnrollment(_factorId: string, _code: string) {
  return { success: false, error: "2FA disabled" };
}

export function getBrowserSupabaseClient() {
  return null;
}

export function getServerSupabaseClient() {
  return null;
}
