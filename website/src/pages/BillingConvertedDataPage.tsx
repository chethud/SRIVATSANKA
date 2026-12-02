import { useMemo, useState } from 'react';
import { PageHeader, EmptyState, Card } from '../components/Layout';
import { useAppData } from '../context/AppDataContext';
import { formatCurrency } from '../api/client';
import { orderAmountDue, orderAmountPaid, orderBillingTotal } from '../utils/orderBilling';
import { buildSerialNumberMap } from '../utils/serialNumbers';

export default function BillingConvertedDataPage() {
  const { enquiries, loading } = useAppData();
  const [q, setQ] = useState('');

  const converted = useMemo(
    () => enquiries.filter((e) => e.status === 'CONVERTED'),
    [enquiries],
  );

  const serialNumbers = useMemo(() => buildSerialNumberMap(converted), [converted]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return converted;
    return converted.filter((e) => {
      const hay = [
        e.customerName,
        e.phoneNumber,
        e.eventType,
        e.eventLocation,
        e.venueName,
        e.venueArea,
        e.mealPreference,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [converted, q]);

  return (
    <div className="max-w-6xl mx-auto pb-12">
      <PageHeader
        title="Converted data"
        description={`${converted.length} converted order${converted.length === 1 ? '' : 's'} — customer details from confirmed bookings`}
      />

      <div className="mb-4">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, phone, event, venue…"
          className="w-full max-w-md px-3 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-sm"
        />
      </div>

      {loading && converted.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">Loading converted orders…</p>
      ) : filtered.length === 0 ? (
        <EmptyState message="No converted orders yet. Confirmed bookings will appear here." />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[var(--table-header-bg)] text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  <th className="p-3 font-semibold">#</th>
                  <th className="p-3 font-semibold">Customer</th>
                  <th className="p-3 font-semibold">Phone</th>
                  <th className="p-3 font-semibold">Location</th>
                  <th className="p-3 font-semibold text-right">Booked</th>
                  <th className="p-3 font-semibold text-right">Received</th>
                  <th className="p-3 font-semibold text-right">Due</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => {
                  const billing = orderBillingTotal(o);
                  const paid = orderAmountPaid(o);
                  const due = orderAmountDue(o);
                  const location =
                    [o.venueName, o.venueArea, o.eventLocation].filter(Boolean).join(' · ') || '—';
                  return (
                    <tr key={o.id} className="border-t border-[var(--border)] align-top">
                      <td className="p-3 tabular-nums text-[var(--muted)]">
                        {serialNumbers.get(o.id) ?? '—'}
                      </td>
                      <td className="p-3 font-semibold text-[var(--foreground)]">{o.customerName}</td>
                      <td className="p-3 tabular-nums whitespace-nowrap">{o.phoneNumber || '—'}</td>
                      <td className="p-3 max-w-[14rem] break-words text-[var(--muted)]">{location}</td>
                      <td className="p-3 text-right tabular-nums font-medium">{formatCurrency(billing)}</td>
                      <td className="p-3 text-right tabular-nums text-[var(--primary)]">
                        {formatCurrency(paid)}
                      </td>
                      <td className={`p-3 text-right tabular-nums font-semibold ${due > 0 ? 'text-amber-800' : ''}`}>
                        {formatCurrency(due)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
