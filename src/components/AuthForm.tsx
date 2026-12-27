'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CheckCircle2, Lock, Mail, Phone, User } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export function AuthForm({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'register' | 'reset'>('signin');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    const supabase = createClient();

    if (mode === 'signin') {
      const { data, error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (err) {
        setLoading(false);
        setError(err.message);
        return;
      }

      let dest = '/portal';
      if (nextPath && nextPath !== '/' && nextPath !== '/login') {
        dest = nextPath;
      } else if (data.user?.id) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .maybeSingle();
        if (prof?.role === 'admin') dest = '/admin';
        else if (prof?.role === 'staff') dest = '/staff';
      }

      setLoading(false);
      router.push(dest);
      router.refresh();
      return;
    }

    if (mode === 'register') {
      if (password !== confirmPassword) {
        setLoading(false);
        setError('Passwords do not match.');
        return;
      }
      if (!agreed) {
        setLoading(false);
        setError('Please acknowledge the privacy notice and resort terms of use.');
        return;
      }

      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            phone: phone.trim(),
          },
        },
      });
      setLoading(false);
      if (err) {
        setError(err.message);
        return;
      }

      if (data.session) {
        const dest = nextPath && nextPath !== '/' && nextPath !== '/login' ? nextPath : '/portal';
        router.push(dest);
        router.refresh();
      } else {
        setMessage(
          'Account created! Please check your email inbox to verify your address, then sign in.'
        );
        setMode('signin');
      }
      return;
    }

    if (mode === 'reset') {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/login`,
      });
      setLoading(false);
      if (err) {
        setError(err.message);
        return;
      }
      setMessage('Password reset instructions have been sent to your email address.');
    }
  }

  return (
    <div className="rounded-2xl border border-stone-line bg-white p-8 sm:p-10 shadow-xs">
      {/* Mode Switch Tabs */}
      <div className="mb-6 flex rounded-full border border-stone-line bg-canvas p-1">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setPassword('');
            setConfirmPassword('');
            setError(null);
          }}
          className={`flex-1 rounded-full py-2 text-[13.5px] font-semibold transition cursor-pointer ${
            mode === 'signin'
              ? 'bg-teal-deep text-white shadow-xs'
              : 'text-teal-deep/65 hover:text-teal-deep'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setPassword('');
            setConfirmPassword('');
            setError(null);
          }}
          className={`flex-1 rounded-full py-2 text-[13.5px] font-semibold transition cursor-pointer ${
            mode === 'register'
              ? 'bg-teal-deep text-white shadow-xs'
              : 'text-teal-deep/65 hover:text-teal-deep'
          }`}
        >
          Create Account
        </button>
      </div>

      {message && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#B8DDD5] bg-[#E6F3F0] p-4 text-[13.5px] text-[#14594C]">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-[#E8BEBE] bg-[#FBEAEA] p-4 text-[13.5px] text-[#8B2C2C]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'register' && (
          <>
            <div>
              <label
                htmlFor="auth-full-name"
                className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1"
              >
                <User className="h-3.5 w-3.5 text-teal-booking" />
                Full Name *
              </label>
              <input
                id="auth-full-name"
                name="fullName"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-editorial"
                placeholder="Maria Santos"
              />
            </div>

            <div>
              <label
                htmlFor="auth-phone"
                className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1"
              >
                <Phone className="h-3.5 w-3.5 text-teal-booking" />
                Mobile Number *
              </label>
              <input
                id="auth-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-editorial"
                placeholder="+63 917 000 0000"
              />
            </div>
          </>
        )}

        <div>
          <label
            htmlFor="auth-email"
            className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1"
          >
            <Mail className="h-3.5 w-3.5 text-teal-booking" />
            Email Address *
          </label>
          <input
            id="auth-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-editorial"
            placeholder="guest@example.com"
          />
        </div>

        {mode !== 'reset' && (
          <div>
            <label
              htmlFor="auth-password"
              className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1"
            >
              <Lock className="h-3.5 w-3.5 text-teal-booking" />
              Password *
            </label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-editorial"
              placeholder="Minimum 6 characters"
            />
          </div>
        )}

        {mode === 'register' && (
          <>
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="flex items-center gap-1.5 text-[12px] font-semibold text-teal-deep/75 mb-1"
              >
                <Lock className="h-3.5 w-3.5 text-teal-booking" />
                Confirm Password *
              </label>
              <input
                id="auth-confirm-password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-editorial"
              />
            </div>

            <label className="flex items-start gap-2.5 pt-1 text-[13px] text-teal-deep/80 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-1 accent-teal-deep"
              />
              <span>
                I agree to the Tampisaw Natural Spring Resort privacy notice and terms of use. Only
                essential contact details are collected for reservation and admission management.
              </span>
            </label>
          </>
        )}

        <button type="submit" disabled={loading} className="btn-sand w-full mt-2">
          {loading
            ? 'Please wait...'
            : mode === 'signin'
              ? 'Sign In to Portal'
              : mode === 'register'
                ? 'Create Guest Account'
                : 'Send Reset Link'}
        </button>

        {mode === 'signin' && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setMode('reset')}
              className="text-[12.5px] text-teal-deep/65 hover:text-teal-deep underline cursor-pointer"
            >
              Forgot your password?
            </button>
          </div>
        )}

        {mode === 'reset' && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className="text-[12.5px] text-teal-deep/65 hover:text-teal-deep underline cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        )}
      </form>

      <div className="mt-7 border-t border-stone-line pt-5 text-center text-[13px] text-teal-deep/75">
        Visiting as a walk-in today without an account?{' '}
        <Link href="/walk-in" className="font-medium text-sand-dark hover:underline">
          Pre-register as a Guest →
        </Link>
      </div>
    </div>
  );
}
