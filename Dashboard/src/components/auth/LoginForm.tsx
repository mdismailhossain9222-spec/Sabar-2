"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, ArrowRight, Shield } from "lucide-react";
import { signInWithPassword } from "@/lib/auth/supabase-auth";

interface LoginFormProps {
  onLoginSuccess: () => void;
}

export function LoginForm({ onLoginSuccess }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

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

    onLoginSuccess();
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#1A0A0C] text-[#FAF5EF] px-4 py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", damping: 26, stiffness: 200 }}
        className="w-full max-w-md relative rounded-3xl bg-[#1A0A0C]/95 backdrop-blur-2xl border border-[#FAF5EF]/15 shadow-[0_30px_90px_rgba(0,0,0,0.9)] p-8 sm:p-10"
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

        <form onSubmit={handleSubmit} className="space-y-5">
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
                  setError(null);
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
                  setError(null);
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
              <span>{error}</span>
            </motion.div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full group py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#4A0E17] to-[#2B070D] text-sm font-medium text-[#FAF5EF] tracking-wide border border-[#E87272]/60 shadow-[0_0_22px_rgba(232,114,114,0.28)] hover:shadow-[0_0_30px_rgba(232,114,114,0.45)] transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <span className="animate-spin inline-block w-5 h-5 border-2 border-[#E87272]/30 border-t-[#E87272] rounded-full" />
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
  );
}
