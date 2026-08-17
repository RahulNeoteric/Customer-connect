import { useState } from 'react';
import { KeyRound, LogIn, ShieldAlert, Info } from 'lucide-react';
import { useApp } from '../context/AppContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { Field, Text, Button } from '../components/Form.jsx';
import {
  verifyPassword, hashPassword, passwordProblems,
  FIRST_RUN_EMAIL, FIRST_RUN_PASSWORD,
} from '../lib/auth.js';

/* The sign-in gate. Two states: sign in, and the forced password
   change that follows the first-run account. */
export default function SignIn() {
  const { users, signIn, saveUser, booted, settings } = useApp();
  const { getThemeColor } = useTheme();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null);
  const [np, setNp] = useState('');
  const [np2, setNp2] = useState('');

  const firstRun = users.length === 1 && users[0].email === FIRST_RUN_EMAIL && users[0].mustChangePassword;

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const u = users.find((x) => x.email === email.trim().toLowerCase());
      /* The same message whichever half is wrong — telling somebody
         which emails exist is a free list of your staff. */
      const bad = 'That email and password combination is not recognised.';
      if (!u) { setErr(bad); return; }
      if (!u.active) { setErr('That account has been deactivated. Ask an administrator to re-enable it.'); return; }
      if (!(await verifyPassword(pw, u))) { setErr(bad); return; }
      if (u.mustChangePassword) { setPending(u); return; }
      signIn(u);
    } finally {
      setBusy(false);
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    setErr('');
    const problems = passwordProblems(np);
    if (problems.length) { setErr('The password needs ' + problems.join(', ') + '.'); return; }
    if (np !== np2) { setErr('The two passwords do not match.'); return; }
    if (np === FIRST_RUN_PASSWORD) { setErr('Choose something other than the temporary password.'); return; }
    setBusy(true);
    try {
      const { salt, hash, algo } = await hashPassword(np);
      const updated = { ...pending, salt, hash, algo, mustChangePassword: false };
      saveUser(updated);
      signIn(updated);
    } finally {
      setBusy(false);
    }
  };

  const shell = (children) => (
    <div className="min-h-screen flex items-center justify-center p-6 bg-gray-100 dark:bg-gray-900">
      <div className="w-full max-w-md">
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-7 sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );

  if (!booted) {
    return shell(<p className="text-sm text-gray-500 dark:text-gray-400 text-center py-6">Starting up…</p>);
  }

  if (pending) {
    return shell(
      <form onSubmit={changePw}>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0"
               style={{ backgroundColor: getThemeColor() }}>
            <KeyRound className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">Set your password</h1>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{pending.name} · {pending.email}</p>
          </div>
        </div>

        <div className="mt-5 mb-5 flex gap-3 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/40 rounded-xl p-3.5">
          <div className="w-8 h-8 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
            <ShieldAlert className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-[13px] leading-relaxed text-amber-900 dark:text-amber-200">
            This account is still on its temporary password. Choose a new one before going any further.
          </p>
        </div>

        <Field label="New password" req>
          <Text type="password" value={np} onChange={setNp} autoComplete="new-password" />
        </Field>
        <Field label="New password again" req error={err}>
          <Text type="password" value={np2} onChange={setNp2} autoComplete="new-password" error={!!err} />
        </Field>
        <Button variant="primary" className="w-full mt-1" disabled={busy} icon={LogIn}>
          {busy ? 'Saving…' : 'Save and sign in'}
        </Button>
      </form>,
    );
  }

  return shell(
    <form onSubmit={submit}>
      <div className="flex items-center gap-3 mb-6">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center shadow-sm flex-shrink-0"
          style={{ background: `linear-gradient(135deg, ${getThemeColor()}, ${getThemeColor()}99)` }}
        >
          <span className="text-white text-sm font-bold">NC</span>
        </div>
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
            {settings.orgName || 'Neoteric Connect'}
          </h1>
          <p className="text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-widest">Owner Portfolio System</p>
        </div>
      </div>

      {firstRun && (
        <div className="mb-5 flex gap-3 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800/40 rounded-xl p-3.5">
          <div className="w-8 h-8 bg-amber-100 dark:bg-amber-900/30 rounded-lg flex items-center justify-center flex-shrink-0">
            <Info className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-[13px] leading-relaxed text-amber-900 dark:text-amber-200">
            <b>First run.</b> Sign in with{' '}
            <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-[12px]">{FIRST_RUN_EMAIL}</code>
            {' '}and the password{' '}
            <code className="px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-[12px]">{FIRST_RUN_PASSWORD}</code>.
            You will be asked to change it immediately, then you can create the real accounts in the User Master.
          </p>
        </div>
      )}

      <Field label="Email" req>
        <Text type="email" value={email} onChange={setEmail} autoComplete="username" placeholder="you@company.in" />
      </Field>
      <Field label="Password" req error={err}>
        <Text type="password" value={pw} onChange={setPw} autoComplete="current-password" error={!!err} />
      </Field>
      <Button variant="primary" className="w-full mt-1" disabled={busy} icon={LogIn}>
        {busy ? 'Checking…' : 'Sign in'}
      </Button>

      <p className="text-[11px] text-gray-400 dark:text-gray-500 leading-relaxed mt-6">
        Records are held in this browser's storage on this machine. Passwords are salted and stretched, and
        roles are enforced on every screen — but anyone with access to this computer and its developer tools
        can read the underlying data. Treat it like a filing cabinet in the office: locked, in a building you
        control.
      </p>
    </form>,
  );
}
