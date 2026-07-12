import React, { useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

// Eye icons as inline SVG — no extra dependency needed
function EyeIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.477 0-8.268-2.943-9.542-7a9.97 9.97 0 012.163-3.592M6.53 6.533A9.956 9.956 0 0112 5c4.477 0 8.268 2.943 9.542 7a9.966 9.966 0 01-4.073 5.192M15 12a3 3 0 00-3-3m0 0a3 3 0 00-2.83 2M3 3l18 18" />
    </svg>
  );
}

function PasswordInput({ value, onChange, disabled, placeholder, id }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder || '••••••••'}
        className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 pr-10 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setVisible((v) => !v)}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-200 transition"
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

function AuthPage({ onAuthSuccess }) {
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Both email and password are required.');
      return;
    }
    if (isRegisterMode && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setLoading(true);

    const endpoint = isRegisterMode ? '/api/auth/register' : '/api/auth/login';
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      onAuthSuccess(data.token);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsRegisterMode((prev) => !prev);
    setError('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-[400px]">
        {/* Title block */}
        <h1 className="text-2xl font-semibold text-slate-100 text-center">QueueForge</h1>
        <p className="text-sm text-slate-400 text-center mt-1 mb-6">Distributed Job Scheduler</p>

        {/* Card */}
        <div className="w-full max-w-[400px] bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl">

          {/* Tab toggle */}
          <div className="flex gap-1 bg-slate-800 rounded-lg p-1 mb-6">
            <button
              type="button"
              onClick={() => { if (isRegisterMode) toggleMode(); }}
              className={
                !isRegisterMode
                  ? 'flex-1 py-2 text-sm rounded-md transition bg-slate-700 text-slate-100'
                  : 'flex-1 py-2 text-sm rounded-md transition text-slate-400 hover:text-slate-200'
              }
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => { if (!isRegisterMode) toggleMode(); }}
              className={
                isRegisterMode
                  ? 'flex-1 py-2 text-sm rounded-md transition bg-slate-700 text-slate-100'
                  : 'flex-1 py-2 text-sm rounded-md transition text-slate-400 hover:text-slate-200'
              }
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {/* Inline error */}
            {error && (
              <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2 mb-4">
                {error}
              </div>
            )}

            {/* Email */}
            <div className="mb-4">
              <label htmlFor="auth-email" className="block text-sm text-slate-300 mb-1.5">Email</label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                placeholder="you@example.com"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
            </div>

            {/* Password with show/hide */}
            <div className="mb-4">
              <label htmlFor="auth-password" className="block text-sm text-slate-300 mb-1.5">Password</label>
              <PasswordInput
                id="auth-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                placeholder="••••••••"
              />
            </div>

            {/* Confirm Password — Register only */}
            {isRegisterMode && (
              <div className="mb-4">
                <label htmlFor="auth-confirm" className="block text-sm text-slate-300 mb-1.5">Confirm Password</label>
                <PasswordInput
                  id="auth-confirm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={loading}
                  placeholder="••••••••"
                />
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg py-2.5 transition"
            >
              {loading
                ? (isRegisterMode ? 'Creating account...' : 'Logging in...')
                : (isRegisterMode ? 'Create Account' : 'Log In')
              }
            </button>
          </form>

          {/* Footer switch link */}
          <p className="text-sm text-slate-400 text-center mt-4">
            {isRegisterMode ? 'Already have an account? ' : "Don't have an account? "}
            <button
              type="button"
              onClick={toggleMode}
              className="text-indigo-400 hover:text-indigo-300 font-medium"
            >
              {isRegisterMode ? 'Log in' : 'Register'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;
