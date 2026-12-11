import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, KeyRound, UserCheck } from 'lucide-react';
import { useAuth, type StartTarget } from '../../context/AuthContext';
import { authClient, type LoginProfile } from '../../services/authClient';
import { PasswordInput } from '../common/PasswordInput';
import { LoginCompanyPanel, type LoginCompanyOption } from './LoginCompanyPanel';
import { LoginRecoveryForm } from './LoginRecoveryForm';
import { BrandLogo } from '../common/BrandLogo';

/**
 * Starting Gateway & Sign-in screen: lets you choose both WHICH Company to open
 * and WHICH User account to sign into before opening any books.
 */
export const LoginScreen: React.FC = () => {
  const { login, recover, error, notice, busy } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'recover'>('login');
  const [localError, setLocalError] = useState<string | null>(null);

  const [companies, setCompanies] = useState<LoginCompanyOption[]>([]);
  const [target, setTarget] = useState<StartTarget | null>(null);
  const [profiles, setProfiles] = useState<LoginProfile[]>([]);

  const usernameInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const loadChoices = async () => {
      const [profsRes] = await Promise.allSettled([authClient.listLoginProfiles()]);
      if (active && profsRes.status === 'fulfilled' && profsRes.value.length > 0) {
        setProfiles(profsRes.value);
        setUsername((prev) => prev || profsRes.value[0].username);
        setTimeout(() => passwordInputRef.current?.focus(), 40);
      } else if (active) {
        setTimeout(() => usernameInputRef.current?.focus(), 40);
      }

      const db = typeof window !== 'undefined' ? (window as any).lekhaDb : null;
      if (!db) return;
      try {
        const [recentRes, dirRes, defRes] = await Promise.all([
          db.listRecentCompanies?.() || { companies: [] },
          db.listCompanies?.() || { companies: [] },
          db.getDefaultCompanyPath?.() || { filePath: null }
        ]);
        const defaultPath: string | null = defRes?.filePath || null;
        const seen = new Map<string, LoginCompanyOption>();

        for (const c of recentRes?.companies || []) {
          if (c.exists === false || c.readable === false) continue;
          seen.set(c.filePath, {
            filePath: c.filePath,
            name: c.name,
            fileName: c.fileName,
            financialYearStart: c.financialYearStart,
            financialYearEnd: c.financialYearEnd,
            isDefault: defaultPath === c.filePath
          });
        }
        for (const c of dirRes?.companies || []) {
          if (seen.has(c.filePath)) continue;
          seen.set(c.filePath, {
            filePath: c.filePath,
            name: c.name,
            fileName: c.fileName,
            financialYearStart: c.financialYearStart,
            financialYearEnd: c.financialYearEnd,
            isDefault: defaultPath === c.filePath
          });
        }

        const list = Array.from(seen.values());
        if (!active) return;
        setCompanies(list);
        const preferred = (defaultPath && list.find((c) => c.filePath === defaultPath)) || list[0];
        if (preferred) {
          setTarget({ mode: 'company', filePath: preferred.filePath, name: preferred.name });
        }
      } catch {
        // Non-fatal: still allows normal sign-in
      }
    };
    void loadChoices();
    return () => {
      active = false;
    };
  }, []);

  const handleBrowseCompany = async () => {
    setLocalError(null);
    const db = typeof window !== 'undefined' ? (window as any).lekhaDb : null;
    if (!db?.browseCompanyFile) {
      setLocalError('Browse file is only available in the desktop app.');
      return;
    }
    const res = await db.browseCompanyFile();
    if (res?.success && res.filePath) {
      const fileName = res.filePath.split(/[/\\]/).pop() || res.filePath;
      const existing = companies.find((c) => c.filePath === res.filePath);
      const label = existing?.name || fileName.replace(/\.lekha$/i, '');
      if (!existing) {
        setCompanies((prev) => [{ filePath: res.filePath, name: label, fileName }, ...prev]);
      }
      setTarget({ mode: 'company', filePath: res.filePath, name: label });
    } else if (res?.error) {
      setLocalError(res.error);
    }
  };

  const handlePickUser = (uName: string) => {
    setUsername(uName);
    setLocalError(null);
    setTimeout(() => passwordInputRef.current?.focus(), 20);
  };

  const submitLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!username.trim()) {
      setLocalError('Type or pick a username.');
      return;
    }
    if (!password) {
      setLocalError('Type your password.');
      return;
    }
    void login(username.trim(), password, target);
  };

  const shownError = localError || error;
  const targetLabel =
    target?.mode === 'company'
      ? `Opening: ${target.name || 'Selected Company'}`
      : target?.mode === 'create'
        ? 'Will open Create Company Wizard after sign-in'
        : target?.mode === 'welcome'
          ? 'Will open Start Screen after sign-in'
          : 'Will open your company workspace';

  return (
    <div className="min-h-screen w-screen bg-app text-fg flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-surface border border-line rounded-xl shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-b border-line bg-surface">
          <div className="flex items-center space-x-3">
            <BrandLogo size="md" />
            <div>
              <h1 className="text-base font-bold">LekhaPro Gateway</h1>
              <p className="text-xs text-fg-muted">
                {mode === 'login' ? 'Choose a company and sign in with any authorized user' : 'Reset a forgotten Owner password'}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono px-2.5 py-1 rounded bg-app border border-line text-accent font-semibold">
            {targetLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12">
          <div className="md:col-span-5">
            <LoginCompanyPanel
              companies={companies}
              target={target}
              onSelectTarget={(t) => {
                setTarget(t);
                setLocalError(null);
                if (t.mode === 'company') {
                  setTimeout(() => passwordInputRef.current?.focus(), 20);
                }
              }}
              onBrowseFile={() => void handleBrowseCompany()}
            />
          </div>

          <div className="md:col-span-7 p-6">
            {mode === 'login' ? (
              <form onSubmit={submitLogin} className="space-y-4">
                {profiles.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-mono uppercase tracking-wider text-fg-muted flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-accent" />
                      <span>2. Quick Select User</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {profiles.map((p) => {
                        const active = p.username.toLowerCase() === username.trim().toLowerCase();
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => handlePickUser(p.username)}
                            className={`px-2.5 py-1 rounded-lg border text-xs transition flex items-center gap-1.5 ${
                              active
                                ? 'bg-accent text-accent-fg border-accent font-bold'
                                : 'bg-app border-line text-fg hover:border-accent'
                            }`}
                          >
                            <span>{p.displayName}</span>
                            <span className={`text-[10px] font-mono ${active ? 'opacity-90' : 'text-fg-muted'}`}>
                              ({p.role})
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => { setUsername(''); setTimeout(() => usernameInputRef.current?.focus(), 20); }}
                        className="px-2.5 py-1 rounded-lg border border-line bg-app text-xs text-fg-muted hover:text-fg hover:border-accent"
                      >
                        Other user…
                      </button>
                    </div>
                  </div>
                )}

                <label className="block text-xs text-fg-secondary">
                  Username
                  <input
                    ref={usernameInputRef}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-1 w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
                    placeholder="Type username"
                  />
                </label>

                <label className="block text-xs text-fg-secondary">
                  Password
                  <PasswordInput
                    ref={passwordInputRef}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    wrapperClassName="mt-1"
                    className="w-full bg-app border border-line rounded px-3 py-2 text-sm text-fg"
                    placeholder="Enter password"
                  />
                </label>

                {notice && (
                  <p role="status" className="text-xs text-success border border-success rounded px-3 py-2">{notice}</p>
                )}
                {shownError && (
                  <p role="alert" className="text-xs text-danger border border-danger rounded px-3 py-2 flex items-start space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{shownError}</span>
                  </p>
                )}

                <button type="submit" disabled={busy} className="w-full h-9 rounded bg-accent text-accent-fg font-bold text-sm disabled:opacity-60">
                  {busy ? 'Signing in…' : target?.mode === 'company' ? `Sign in & Open ${target.name || 'Company'}` : 'Sign in'}
                </button>

                <button
                  type="button"
                  onClick={() => { setMode('recover'); setLocalError(null); }}
                  className="w-full text-xs text-fg-muted hover:text-accent flex items-center justify-center space-x-1"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Forgot your password? Use the recovery key</span>
                </button>
              </form>
            ) : (
              <LoginRecoveryForm
                username={username}
                onChangeUsername={setUsername}
                busy={busy}
                notice={notice}
                serverError={error}
                onRecover={recover}
                onBack={() => { setMode('login'); setLocalError(null); }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
