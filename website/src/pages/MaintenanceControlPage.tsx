import { useEffect, useState } from 'react';
import { getMaintenancePopup, updateMaintenancePopup, type MaintenancePopupState } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Card } from '../components/Layout';

function formatAmount(raw: string): string {
  const n = Number(String(raw).replace(/,/g, ''));
  if (!Number.isFinite(n)) return `₹${raw}`;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(n);
}

export default function MaintenanceControlPage() {
  const { username } = useAuth();
  const [state, setState] = useState<MaintenancePopupState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    void getMaintenancePopup()
      .then((data) => {
        if (!cancelled) setState(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load maintenance status');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function setActive(active: boolean) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await updateMaintenancePopup({ active });
      setState(updated);
      setMessage(
        active
          ? 'Maintenance popup is now ACTIVE — Admin will see it on every login.'
          : 'Maintenance popup is now INACTIVE — Admin will not see it.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto pb-12">
      <h1 className="text-2xl font-semibold text-[var(--foreground)] mb-1">Monthly maintenance</h1>
      <p className="text-sm text-[var(--muted)] mb-6">
        Signed in as <span className="font-medium text-[var(--foreground)]">{username}</span>. Turn the Admin
        login popup on or off.
      </p>

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Status</p>
            <p className={`text-lg font-bold mt-1 ${state?.active ? 'text-amber-800' : 'text-[var(--primary)]'}`}>
              {state ? (state.active ? 'Active' : 'Inactive') : 'Loading…'}
            </p>
          </div>
          <span
            className={`inline-flex h-3 w-3 rounded-full ${state?.active ? 'bg-amber-500' : 'bg-emerald-500'}`}
            aria-hidden
          />
        </div>

        {state && (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background-alt)] p-3">
              <dt className="text-xs text-[var(--muted)] uppercase tracking-wide font-semibold">Payee</dt>
              <dd className="font-semibold mt-1">{state.payeeName}</dd>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background-alt)] p-3">
              <dt className="text-xs text-[var(--muted)] uppercase tracking-wide font-semibold">Amount</dt>
              <dd className="font-semibold mt-1 tabular-nums">{formatAmount(state.amount)}</dd>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--background-alt)] p-3 sm:col-span-2">
              <dt className="text-xs text-[var(--muted)] uppercase tracking-wide font-semibold">UPI ID</dt>
              <dd className="font-semibold mt-1 break-all">{state.upiId}</dd>
            </div>
          </dl>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="button"
            disabled={busy || !state || state.active}
            onClick={() => void setActive(true)}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl bg-amber-700 text-white hover:bg-amber-800 disabled:opacity-50"
          >
            Make active
          </button>
          <button
            type="button"
            disabled={busy || !state || !state.active}
            onClick={() => void setActive(false)}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-xl border border-[var(--border)] hover:bg-[var(--sidebar-hover)] disabled:opacity-50"
          >
            Make inactive
          </button>
        </div>

        {message && <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">{message}</p>}
        {error && <p className="text-sm text-red-700">{error}</p>}
      </Card>
    </div>
  );
}
