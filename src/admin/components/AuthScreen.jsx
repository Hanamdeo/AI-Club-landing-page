'use client';

import { ChevronRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import RobotFace from '@/components/ui/RobotFace';

export default function AuthScreen({
  mode,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  busy,
  notice,
  onSubmit,
}) {
  const setup = mode === 'setup';

  return (
    <main className="admin-auth-shell">
      <div className="admin-auth-card">
        <div className="admin-auth-brand">
          <div className="admin-robo-mark">
            <RobotFace variant={setup ? 'curious' : 'friendly'} size={40} />
          </div>
          <div>
            <strong>AI CLUB</strong>
            <small>LOCAL CONTENT STUDIO</small>
          </div>
        </div>
        <div className="admin-auth-kicker">
          PRIVATE GATEWAY <span>·</span> LOCAL ACCESS
        </div>
        <h1>{setup ? 'CREATE PASSWORD' : 'WELCOME BACK'}</h1>
        <p>
          {setup
            ? 'Choose a password to protect this private studio. Stored on this machine only.'
            : 'Sign in to manage content across the AI Club website.'}
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
        >
          <label className="admin-auth-label" htmlFor="admin-password">
            {setup ? 'CREATE PASSWORD' : 'ADMIN PASSWORD'}
          </label>
          <div className="admin-password-field">
            <input
              id="admin-password"
              autoComplete={setup ? 'new-password' : 'current-password'}
              type={showPassword ? 'text' : 'password'}
              minLength={setup ? 12 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={setup ? 'At least 12 characters' : 'Enter your password'}
              required
              autoFocus
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {setup && (
            <span className="admin-password-tip">
              Use at least 12 characters. You will need it each time you return.
            </span>
          )}
          <button
            className="admin-auth-submit"
            type="submit"
            disabled={busy || (setup && password.length < 12)}
          >
            {busy ? <span className="admin-button-spinner" /> : <ShieldCheck size={15} />}
            {busy ? 'Please wait...' : setup ? 'Create password & continue' : 'Sign in'}
            <ChevronRight size={15} />
          </button>
        </form>
        {notice && <div className={`admin-auth-notice ${notice.kind}`}>{notice.text}</div>}
        <div className="admin-auth-foot">
          <span className="admin-live-dot" /> PRIVATE ROUTE <i /> NO PUBLIC NAVIGATION
        </div>
      </div>
      <div className="admin-auth-caption">
        AI CLUB <span>·</span> CONTENT CONTROL <span>·</span> LOCAL DEVELOPMENT
      </div>
    </main>
  );
}
