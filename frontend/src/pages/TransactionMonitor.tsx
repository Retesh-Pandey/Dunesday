import React, { useState } from 'react';
import { Check, ShieldAlert, X } from 'lucide-react';
import { SimulationState, TransactionRecord } from '../types/simulation';

interface TransactionMonitorProps {
  state: SimulationState;
  onReviewTx: (id: string, decision: 'approved' | 'rejected' | 'reviewed') => Promise<void>;
}

export default function TransactionMonitor({ state, onReviewTx }: TransactionMonitorProps) {
  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAction = async (id: string, decision: 'approved' | 'rejected' | 'reviewed') => {
    setBusyId(id);
    try {
      await onReviewTx(id, decision);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase inline-flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#F59E0B]" />
            <span>Transaction Anomaly Monitor</span>
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Isolation Forest + deterministic ledger rules flag statistical anomalies. Anomaly flags require human review to confirm or reject sabotage.
          </p>
        </div>
        <div className="font-mono text-xs bg-[#0B0E11] border border-[#293038] px-3 py-2">
          Pending Review:{' '}
          <strong className="text-[#EF4444]">
            {state.transactions.filter((t) => t.review_status === 'pending_review').length}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-[#14191E] border-2 border-[#293038] rounded-[3px] overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#0B0E11] font-mono uppercase text-[#9CA3AF] border-b border-[#293038]">
              <tr>
                <th className="px-3 py-3">TX ID</th>
                <th className="px-3 py-3">Resource</th>
                <th className="px-3 py-3">Qty</th>
                <th className="px-3 py-3">Route</th>
                <th className="px-3 py-3">Anomaly</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#293038]">
              {state.transactions.map((tx) => (
                <tr
                  key={tx.id}
                  onClick={() => setSelectedTx(tx)}
                  className={`cursor-pointer hover:bg-[#0B0E11]/70 ${
                    tx.flagged ? 'bg-[#EF4444]/5' : ''
                  }`}
                >
                  <td className="px-3 py-3 font-mono font-bold">{tx.id}</td>
                  <td className="px-3 py-3 font-mono uppercase">{tx.resource_type}</td>
                  <td className="px-3 py-3 font-mono">{tx.quantity}</td>
                  <td className="px-3 py-3 font-mono text-[#9CA3AF]">
                    {tx.source_sector} -&gt; {tx.destination_sector}
                  </td>
                  <td className="px-3 py-3 font-mono">
                    <span className={tx.flagged ? 'text-[#EF4444] font-bold' : 'text-[#22C55E]'}>
                      {tx.anomaly_score.toFixed(2)} {tx.flagged ? '(FLAGGED)' : '(OK)'}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-mono uppercase text-[11px]">{tx.review_status}</td>
                  <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                    {tx.review_status === 'pending_review' ? (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === tx.id}
                          onClick={() => handleAction(tx.id, 'approved')}
                          className="cmd-btn px-2 py-1 text-[10px] bg-[#22C55E]/20 text-[#22C55E] border-[#22C55E] inline-flex items-center gap-1"
                        >
                          <Check className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === tx.id}
                          onClick={() => handleAction(tx.id, 'rejected')}
                          className="cmd-btn px-2 py-1 text-[10px] bg-[#EF4444]/20 text-[#EF4444] border-[#EF4444] inline-flex items-center gap-1"
                        >
                          <X className="w-3 h-3" />
                          <span>Reject</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[10px] font-mono text-[#9CA3AF]">Logged</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Inspection Drawer */}
        <div className="xl:col-span-4 bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px] space-y-3">
          <h2 className="font-display text-sm uppercase tracking-wider font-bold border-b border-[#293038] pb-2">
            Transaction Inspector
          </h2>
          {selectedTx ? (
            <div className="space-y-3 text-xs font-mono">
              <div>ID: <strong className="text-[#D9A441]">{selectedTx.id}</strong> (T+{selectedTx.tick})</div>
              <div>Authorized Signature: <strong>{String(selectedTx.authorized)}</strong></div>
              <div>Recent Burst Frequency: <strong>{selectedTx.frequency_recent}</strong></div>
              <div>Anomaly Score: <strong>{selectedTx.anomaly_score}</strong></div>
              <div className="pt-2 border-t border-[#293038]">
                <div className="text-[#9CA3AF] mb-1">Flagging Reasons:</div>
                {selectedTx.reasons.length === 0 ? (
                  <p className="text-[#22C55E]">Matches normal baseline distribution.</p>
                ) : (
                  <ul className="list-disc list-inside space-y-1 text-[#F59E0B]">
                    {selectedTx.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#9CA3AF]">
              Select any transaction row to inspect its Isolation Forest anomaly score and rule diagnostics.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
