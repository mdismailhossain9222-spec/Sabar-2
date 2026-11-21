/**
 * Supabase Authentication Client with MFA (2FA) Support
 *
 * This module handles:
 * - Email/password authentication
 * - MFA (TOTP) enrollment and verification
 * - Session management
 * - Authorization checks
 */

import { createClient, type SupabaseClient, type User, type Session } from "@supabase/supabase-js";
import { isEmailAllowed as checkEmailAllowed } from "./config";

// Browser client singleton
let browserClient: SupabaseClient | null = null;

export function getBrowserSupabaseClient(): SupabaseClient | null {
  if (typeof window === "undefined") {
    // Server-side - return null or create server client
    return null;
  }

  if (!browserClient) {
    const url = "https://ikakqivnebvhqcxpwoc.supabase.co";
    const anonKey = "sb_publishable_f9mI6FgCyJD6z-5r7_2p6w_S84TtSaN";

    if (!url || !anonKey || url.includes("placeholder")) {
      // Return a mock client for development
      console.warn("[Auth] Supabase not configured - using mock client");
      return null;
    }

    browserClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return browserClient;
}

// Server client for API routes
export function getServerSupabaseClient(): SupabaseClient | null {
  const url = "https://ikakqivnebvhqcxpwoc.supabase.co";
  const anonKey = "sb_publishable_f9mI6FgCyJD6z-5r7_2p6w_S84TtSaN";

  if (!url || !anonKey || url.includes("placeholder")) {
    return null;
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Authentication result types
 */
export type AuthResult = {
  success: boolean;
  user?: User;
  session?: Session;
  error?: string;
  requiresMfa?: boolean;
  mfaChallengeId?: string;
  mfaFactorId?: string;
};

export type MfaEnrollmentResult = {
  success: boolean;
  qrCode?: string;
  secret?: string;
  error?: string;
};

export type MfaVerificationResult = {
  success: boolean;
  session?: Session;
  error?: string;
};


/**
 * Sign in with email and password
 * If MFA is enabled, returns requiresMfa: true and challenge ID
 */
export async function signInWithPassword(
  email: string,
  password: string
): Promise<AuthResult> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { success: false, error: "Authentication not configured" };
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    // Check if user is in allowed emails list
    if (data.user && !(await checkEmailAllowed(data.user.email || ""))) {
      await supabase.auth.signOut();
      return {
        success: false,
        error: "Access denied. Your email is not authorized to access this dashboard.",
      };
    }

    // Check if MFA is enrolled for this user
    const { data: factorsData } = await supabase.auth.mfa.listFactors();
    const factors = factorsData?.totp || [];
    const verifiedFactor = factors.find((f) => f.status === "verified");

    if (verifiedFactor && data.session) {
      // MFA is enabled, we need to challenge it
      const { data: challengeData, error: challengeError } =
        await supabase.auth.mfa.challenge({
          factorId: verifiedFactor.id,
        });

      if (challengeError || !challengeData) {
        return { success: false, error: "MFA challenge failed" };
      }

      // The challenge_id property might be on the data object
      const challengeId = (challengeData as any).challenge_id || (challengeData as any).id;

      return {
        success: true,
        user: data.user,
        session: data.session,
        requiresMfa: true,
        mfaChallengeId: challengeId,
        mfaFactorId: verifiedFactor.id,
      };
    }

    return {
      success: true,
      user: data.user,
      session: data.session,
    };
  } catch (err) {
    console.error("[Auth] Sign in error:", err);
    return { success: false, error: "Authentication failed" };
  }
}

/**
 * Verify MFA (TOTP) code
 */
export async function verifyMfa(
  factorId: string,
  challengeId: string,
  code: string
): Promise<MfaVerificationResult> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { success: false, error: "Authentication not configured" };
  }

  try {
    const { data, error } = await supabase.auth.mfa.verify({
      factorId,
      challengeId,
      code,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    // Get the session after verification
    const { data: sessionData } = await supabase.auth.getSession();

    return {
      success: true,
      session: sessionData.session ?? undefined,
    };
  } catch (err) {
    console.error("[Auth] MFA verify error:", err);
    return { success: false, error: "MFA verification failed" };
  }
}

/**
 * Enroll MFA (TOTP) - returns QR code and secret for user to scan
 */
export async function enrollMfa(): Promise<MfaEnrollmentResult> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { success: false, error: "Authentication not configured" };
  }

  try {
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: "Sabr By Simran",
      friendlyName: "Atelier Dashboard",
    });

    if (error) {
      return { success: false, error: error.message };
    }

    // The response structure varies - handle both possible formats
    const qrCode = (data as any).qr_code || (data as any).totp?.qr_code;
    const secret = (data as any).totp?.secret;

    return {
      success: true,
      qrCode,
      secret,
    };
  } catch (err) {
    console.error("[Auth] MFA enroll error:", err);
    return { success: false, error: "MFA enrollment failed" };
  }
}

/**
 * Verify MFA enrollment with a code
 */
export async function verifyMfaEnrollment(factorId: string, code: string): Promise<MfaEnrollmentResult> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) {
    return { success: false, error: "Authentication not configured" };
  }

  try {
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    console.error("[Auth] MFA enrollment verify error:", err);
    return { success: false, error: "MFA enrollment verification failed" };
  }
}

/**
 * Get current user session
 */
export async function getSession(): Promise<Session | null> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase.auth.getSession();
  return data.session;
}

/**
 * Get current user
 */
export async function getUser(): Promise<User | null> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase.auth.getUser();
  return data.user;
}

/**
 * Sign out
 */
export async function signOut(): Promise<void> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return;

  await supabase.auth.signOut();
}

/**
 * Check if user is authenticated and authorized
 */
export async function requireAuth(): Promise<{ user: User; session: Session } | null> {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return null;

  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) return null;

  const allowed = await checkEmailAllowed(session.user.email || "");
  if (!allowed) {
    await supabase.auth.signOut();
    return null;
  }

  return { user: session.user, session };
}

/**
 * Listen to auth state changes
 */
export function onAuthStateChange(
  callback: (event: string, session: Session | null) => void
) {
  const supabase = getBrowserSupabaseClient();
  if (!supabase) return { data: { subscription: { unsubscribe: () => {} } } };

  return supabase.auth.onAuthStateChange(callback);
}