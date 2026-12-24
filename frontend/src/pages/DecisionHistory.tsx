import React, { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import { SimulationState } from '../types/simulation';

interface DecisionHistoryProps {
  state: SimulationState;
}

export default function DecisionHistory({ state }: DecisionHistoryProps) {
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'info' | 'warning' | 'critical'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.decisions.filter((d) => {
      if (severityFilter !== 'all' && d.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        d.type.toLowerCase().includes(q) ||
        d.entity.toLowerCase().includes(q) ||
        d.reason.toLowerCase().includes(q) ||
        d.action.toLowerCase().includes(q)
      );
    });
  }, [state.decisions, query, severityFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-[#14191E] border-2 border-[#293038] p-5 rounded-[3px] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase inline-flex items-center gap-2">
            <History className="w-5 h-5 text-[#38BDF8]" />
            <span>Decision History Log</span>
          </h1>
          <p className="text-xs text-[#9CA3AF] mt-1">
            Chronological auditable record of coordinated routing, water optimization, and anomaly decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute left-2.5 top-2.5" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search decisions..."
              className="pl-8 pr-3 py-1.5 bg-[#0B0E11] border border-[#293038] text-xs font-mono"
            />
          </div>
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as typeof severityFilter)}
            className="px-3 py-1.5 bg-[#0B0E11] border border-[#293038] text-xs font-mono"
          >
            <option value="all">All Severities</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="critical">Critical</option>
          </select>
        </div>
      </div>

      <div className="space-y-2.5">
        {filtered.map((ev) => (
          <article
            key={ev.id}
            className="bg-[#14191E] border border-[#293038] p-4 rounded-[3px] space-y-1.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 text-[10px] uppercase font-bold ${
                    ev.severity === 'critical'
                      ? 'bg-[#EF4444]/20 text-[#EF4444]'
                      : ev.severity === 'warning'
                      ? 'bg-[#F59E0B]/20 text-[#F59E0B]'
                      : 'bg-[#38BDF8]/20 text-[#38BDF8]'
                  }`}
                >
                  {ev.severity}
                </span>
                <strong className="text-[#E5E7EB]">{ev.type}</strong>
                <span className="text-[#D9A441]">{ev.entity}</span>
              </div>
              <span className="text-[#9CA3AF]">
                {ev.id} | T+{ev.tick} ({ev.timestamp})
              </span>
            </div>
            <p className="text-sm font-medium text-[#E5E7EB]">{ev.reason}</p>
            <p className="text-xs font-mono text-[#D9A441]">Action: {ev.action}</p>
            <p className="text-xs text-[#9CA3AF]">{ev.reasoning}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
