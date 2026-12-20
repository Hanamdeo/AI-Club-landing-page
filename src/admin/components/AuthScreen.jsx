'use client';

import { ChevronRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';

export default function AuthScreen({
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  busy,
  notice,
  onSubmit,
}) {
  return (
    <main className="admin-auth-shell">
      <div className="admin-auth-card">
        <div className="admin-auth-brand">
          <div className="admin-robo-mark">
            <RobotFace variant="friendly" size={40} />
          </div>
          <div>
            <strong>AI CLUB</strong>
            <small>CONTENT STUDIO</small>
          </div>
        </div>
        <div className="admin-auth-kicker">
          SUPABASE AUTH <span>·</span> ADMIN ACCESS
        </div>
        <h1>WELCOME BACK</h1>
        <p>Sign in with your authorized AI Club admin account to manage live site content.</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <label className="admin-auth-label" htmlFor="admin-email">
            ADMIN EMAIL
          </label>
          <div className="admin-password-field" style={{ marginBottom: '14px' }}>
            <input
              id="admin-email"
              autoComplete="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="aiclub@admin.com"
              required
              autoFocus
            />
          </div>

          <label className="admin-auth-label" htmlFor="admin-password">
            PASSWORD
          </label>
          <div className="admin-password-field">
            <input
              id="admin-password"
              autoComplete="current-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          <button
            className="admin-auth-submit"
            type="submit"
            disabled={busy || !email || !password}
          >
            {busy ? <span className="admin-button-spinner" /> : <ShieldCheck size={15} />}
            {busy ? 'Signing in...' : 'Sign in'}
            <ChevronRight size={15} />
          </button>
        </form>
        {notice && <div className={`admin-auth-notice ${notice.kind}`}>{notice.text}</div>}
        <div className="admin-auth-foot">
          <span className="admin-live-dot" /> PRIVATE ROUTE <i /> SUPABASE SECURED
        </div>
      </div>
      <div className="admin-auth-caption">
        AI CLUB <span>·</span> CONTENT CONTROL <span>·</span> SUPABASE BACKEND
      </div>
    </main>
  );
}
