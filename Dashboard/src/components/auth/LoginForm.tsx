"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  Lock,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  ArrowRight,
  Shield,
} from "lucide-react";
import { signInWithPassword, verifyMfa, enrollMfa, verifyMfaEnrollment } from "@/lib/auth/supabase-auth";

type LoginStep = "credentials" | "mfa-setup" | "mfa-verify" | "mfa-challenge";

interface LoginFormProps {
  onLoginSuccess: () => void;
}

export function LoginForm({ onLoginSuccess }: LoginFormProps) {
  const [step, setStep] = useState<LoginStep>("credentials");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [mfaSecret, setMfaSecret] = useState<string>("");
  const [mfaQrCode, setMfaQrCode] = useState<string>("");
  const [mfaChallengeId, setMfaChallengeId] = useState<string>("");
  const [mfaFactorId, setMfaFactorId] = useState<string>("");
  const [isMfaEnrolled, setIsMfaEnrolled] = useState(false);

  const clearMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    if (!email.trim() || !password) {
      setError("Please enter your email and password");
      return;
    }

    setIsLoading(true);

    const result = await signInWithPassword(email.trim(), password);

    if (!result.success) {
      setIsLoading(false);
      setError(result.error || "Login failed");
      return;
    }

    if (result.requiresMfa && result.mfaChallengeId) {
      // MFA is already enrolled, need to verify
      setMfaChallengeId(result.mfaChallengeId);
      setMfaFactorId(result.mfaFactorId || "");
      setStep("mfa-challenge");
      setIsLoading(false);
      return;
    }

    if (result.user) {
      // Check if MFA needs to be enrolled
      // For now, if no MFA is enrolled, go to setup
      setIsMfaEnrolled(false);
      setStep("mfa-setup");
      setIsLoading(false);
    }
  };

  const handleMfaSetup = async () => {
    clearMessages();
    setIsLoading(true);

    const result = await enrollMfa();

    if (!result.success) {
      setIsLoading(false);
      setError(result.error || "Failed to set up 2FA");
      return;
    }

    setMfaSecret(result.secret || "");
    setMfaQrCode(result.qrCode || "");
    setIsLoading(false);
    setSuccess("Scan the QR code with your authenticator app, then enter the 6-digit code");
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    if (!mfaCode || mfaCode.length !== 6) {
      setError("Please enter the 6-digit code from your authenticator app");
      return;
    }

    setIsLoading(true);

    // First, we need to verify the enrollment
    // The enrollMfa returns a factorId that we need to challenge and verify
    // Let's get the factor ID from the current factors
    const supabase = (await import("@/lib/auth/supabase-auth")).getBrowserSupabaseClient();
    if (supabase) {
      const { data: factorsData } = await supabase.auth.mfa.listFactors();
      const factors = (factorsData?.totp || []) as Array<{ id: string; status: string }>;
      const unverifiedFactor = factors.find((f) => f.status === "unverified");

      if (unverifiedFactor) {
        const verifyResult = await verifyMfaEnrollment(unverifiedFactor.id, mfaCode);
        if (!verifyResult.success) {
          setIsLoading(false);
          setError(verifyResult.error || "Invalid code. Please try again.");
          return;
        }
      }
    }

    setIsLoading(false);
    onLoginSuccess();
  };

  const handleMfaChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    clearMessages();

    if (!mfaCode || mfaCode.length !== 6) {
      setError("Please enter the 6-digit code from your authenticator app");
      return;
    }

    setIsLoading(true);

    const result = await verifyMfa(mfaFactorId, mfaChallengeId, mfaCode);

    if (!result.success) {
      setIsLoading(false);
      setError(result.error || "Invalid code. Please try again.");
      return;
    }

    setIsLoading(false);
    onLoginSuccess();
  };

  const getStepContent = () => {
    switch (step) {
      case "credentials":
        return (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#E87272]/20 to-[#4A0E17]/40 border border-[#E87272]/40 mb-6">
                <Shield className="w-8 h-8 text-[#E87272]" strokeWidth={1.5} />
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#FAF5EF] tracking-[-0.02em]">
                Dashboard Access
              </h1>
              <p className="mt-3 text-sm text-[#C4B5A6]/75 max-w-xs mx-auto">
                Sign in to access the Sabr By Simran Maison Admin Suite
              </p>
            </div>

            <form onSubmit={handleCredentialsSubmit} className="space-y-5">
              <div>
                <label htmlFor="email" className="block text-[11px] uppercase tracking-wider text-[#C4B5A6]/80 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#C4B5A6]/60" strokeWidth={1.5} />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearMessages();
                    }}
                    placeholder="you@sabarbysimran.ae"
                    disabled={isLoading}
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-black/45 border border-[#FAF5EF]/15 text-sm text-[#FAF5EF] placeholder-[#C4B5A6]/45 focus:border-[#E87272] focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-[11px] uppercase tracking-wider text-[#C4B5A6]/80 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#C4B5A6]/60" strokeWidth={1.5} />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearMessages();
                    }}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full pl-12 pr-14 py-3.5 rounded-xl bg-black/45 border border-[#FAF5EF]/15 text-sm text-[#FAF5EF] placeholder-[#C4B5A6]/45 focus:border-[#E87272] focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#C4B5A6]/60 hover:text-[#FAF5EF] transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" strokeWidth={1.5} /> : <Eye className="w-5 h-5" strokeWidth={1.5} />}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-2 p-3 rounded-xl bg-[#E87272]/15 border border-[#E87272]/30 text-sm text-[#E87272]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{error}</span>
                </motion.div>
              )}

              {success && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-2 p-3 rounded-xl bg-[#6EE7B7]/15 border border-[#6EE7B7]/30 text-sm text-[#6EE7B7]"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{success}</span>
                </motion.div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full group py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#4A0E17] to-[#2B070D] text-sm font-medium text-[#FAF5EF] tracking-wide border border-[#E87272]/60 shadow-[0_0_22px_rgba(232,114,114,0.28)] hover:shadow-[0_0_30px_rgba(232,114,114,0.45)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-[#E87272]" strokeWidth={2} />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Enter</span>
                    <ArrowRight className="w-4 h-4 text-[#E87272] group-hover:translate-x-1 transition-transform" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-[11px] text-[#C4B5A6]/50">
              Only authorized maison personnel may access this portal.
            </p>
          </motion.div>
        );

      case "mfa-setup":
        return (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#6EE7B7]/20 to-[#4A0E17]/40 border border-[#6EE7B7]/40 mb-6">
                <Smartphone className="w-8 h-8 text-[#6EE7B7]" strokeWidth={1.5} />
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#FAF5EF] tracking-[-0.02em]">
                Two-Factor Authentication
              </h1>
              <p className="mt-3 text-sm text-[#C4B5A6]/75 max-w-xs mx-auto">
                Secure your account with 2FA. Scan the QR code below with your authenticator app.
              </p>
            </div>

            <div className="space-y-6">
              {/* QR Code Display */}
              <div className="flex flex-col items-center gap-4 p-6 rounded-2xl bg-black/40 border border-[#FAF5EF]/10">
                <p className="text-center text-[11px] uppercase tracking-wider text-[#C4B5A6]/80">
                  Scan with Authenticator App
                </p>
                {mfaQrCode ? (
                  <div className="relative">
                    <img
                      src={mfaQrCode}
                      alt="MFA QR Code"
                      className="w-48 h-48 rounded-xl bg-white p-4"
                    />
                  </div>
                ) : (
                  <div className="w-48 h-48 rounded-xl bg-white/5 flex items-center justify-center border border-[#FAF5EF]/10">
                    <Loader2 className="w-8 h-8 animate-spin text-[#E87272]" strokeWidth={2} />
                  </div>
                )}
                <p className="text-center text-xs text-[#C4B5A6]/60 max-w-sm">
                  Use Google Authenticator, Authy, 1Password, or any TOTP-compatible app
                </p>
              </div>

              {/* Secret Key (fallback) */}
              {mfaSecret && (
                <div className="p-4 rounded-xl bg-black/40 border border-[#FAF5EF]/10">
                  <p className="text-[10px] uppercase tracking-wider text-[#C4B5A6]/60 mb-2">
                    Manual Entry Key
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 font-mono text-xs text-[#FAF5EF] bg-black/30 px-3 py-2 rounded-lg break-all">
                      {mfaSecret}
                    </code>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(mfaSecret)}
                      className="px-3 py-2 rounded-lg bg-white/[0.05] text-xs text-[#C4B5A6] hover:text-[#FAF5EF] hover:bg-white/[0.1] transition-colors"
                    >
                      Copy
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleMfaVerify} className="space-y-5">
                <div>
                  <label htmlFor="mfa-code-setup" className="block text-[11px] uppercase tracking-wider text-[#C4B5A6]/80 mb-1.5">
                    6-Digit Code
                  </label>
                  <div className="relative">
                    <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#C4B5A6]/60" strokeWidth={1.5} />
                    <input
                      id="mfa-code-setup"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={mfaCode}
                      onChange={(e) => {
                        setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                        clearMessages();
                      }}
                      placeholder="000000"
                      maxLength={6}
                      disabled={isLoading}
                      className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-black/45 border border-[#FAF5EF]/15 text-sm text-[#FAF5EF] placeholder-[#C4B5A6]/45 focus:border-[#E87272] focus:outline-none disabled:opacity-50 tracking-widest text-center"
                    />
                  </div>
                </div>

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-3 rounded-xl bg-[#E87272]/15 border border-[#E87272]/30 text-sm text-[#E87272]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                    <span>{error}</span>
                  </motion.div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || !mfaCode || mfaCode.length !== 6}
                  className="w-full group py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#4A0E17] to-[#2B070D] text-sm font-medium text-[#FAF5EF] tracking-wide border border-[#E87272]/60 shadow-[0_0_22px_rgba(232,114,114,0.28)] hover:shadow-[0_0_30px_rgba(232,114,114,0.45)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin text-[#E87272]" strokeWidth={2} />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <span>Verify & Access Dashboard</span>
                      <ArrowRight className="w-4 h-4 text-[#E87272] group-hover:translate-x-1 transition-transform" strokeWidth={1.75} />
                    </>
                  )}
                </button>
              </form>

              <p className="text-center text-[11px] text-[#C4B5A6]/50">
                This setup is required only once. Next time, just enter the code from your app.
              </p>
            </div>
          </motion.div>
        );

      case "mfa-challenge":
        return (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#E87272]/20 to-[#4A0E17]/40 border border-[#E87272]/40 mb-6">
                <Shield className="w-8 h-8 text-[#E87272]" strokeWidth={1.5} />
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#FAF5EF] tracking-[-0.02em]">
                Two-Factor Authentication
              </h1>
              <p className="mt-3 text-sm text-[#C4B5A6]/75 max-w-xs mx-auto">
                Enter the 6-digit code from your authenticator app to access the atelier dashboard.
              </p>
            </div>

            <form onSubmit={handleMfaChallenge} className="space-y-5">
              <div>
                <label htmlFor="mfa-code-challenge" className="block text-[11px] uppercase tracking-wider text-[#C4B5A6]/80 mb-1.5">
                  6-Digit Code
                </label>
                <div className="relative">
                  <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#C4B5A6]/60" strokeWidth={1.5} />
                  <input
                    id="mfa-code-challenge"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={mfaCode}
                    onChange={(e) => {
                      setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                      clearMessages();
                    }}
                    placeholder="000000"
                    maxLength={6}
                    disabled={isLoading}
                    autoFocus
                    className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-black/45 border border-[#FAF5EF]/15 text-sm text-[#FAF5EF] placeholder-[#C4B5A6]/45 focus:border-[#E87272] focus:outline-none disabled:opacity-50 tracking-widest text-center"
                  />
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-2 p-3 rounded-xl bg-[#E87272]/15 border border-[#E87272]/30 text-sm text-[#E87272]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.5} />
                  <span>{error}</span>
                </motion.div>
              )}

              <button
                type="submit"
                disabled={isLoading || !mfaCode || mfaCode.length !== 6}
                className="w-full group py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#4A0E17] to-[#2B070D] text-sm font-medium text-[#FAF5EF] tracking-wide border border-[#E87272]/60 shadow-[0_0_22px_rgba(232,114,114,0.28)] hover:shadow-[0_0_30px_rgba(232,114,114,0.45)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin text-[#E87272]" strokeWidth={2} />
                    <span>Verifying...</span>
                  </>
                ) : (
                  <>
                    <span>Access Dashboard</span>
                    <ArrowRight className="w-4 h-4 text-[#E87272] group-hover:translate-x-1 transition-transform" strokeWidth={1.75} />
                  </>
                )}
              </button>
            </form>

            <p className="mt-6 text-center text-[11px] text-[#C4B5A6]/50">
              Codes refresh every 30 seconds in your authenticator app.
            </p>
          </motion.div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#1A0A0C] text-[#FAF5EF] px-4 py-12">
      <div className="w-full max-w-md">
        {/* Background glow */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#E87272]/5 via-transparent to-[#4A0E17]/5 pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: "spring", damping: 26, stiffness: 200 }}
          className="relative rounded-3xl bg-[#1A0A0C]/95 backdrop-blur-2xl border border-[#FAF5EF]/15 shadow-[0_30px_90px_rgba(0,0,0,0.9)] p-8 sm:p-10"
        >
          <AnimatePresence mode="wait">
            {getStepContent()}
          </AnimatePresence>

          {/* Footer */}
          <div className="mt-8 pt-6 border-t border-[#FAF5EF]/10 text-center">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#C4B5A6]/50">
              Sabr By Simran • Atelier Archive
            </p>
            <p className="mt-1 text-[11px] text-[#C4B5A6]/40">
              Jumeirah 1 Private Atelier, Dubai
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}