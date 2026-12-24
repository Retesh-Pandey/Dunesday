import React, { useState } from 'react';
import { ChevronDown, Cpu } from 'lucide-react';
import { DecisionEvent } from '../types/simulation';

interface DecisionFeedProps {
  decisions: DecisionEvent[];
}

export default function DecisionFeed({ decisions }: DecisionFeedProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <aside className="bg-[#14191E] border-2 border-[#293038] rounded-[3px] p-4 flex flex-col h-full max-h-[640px]">
      <div className="flex items-center justify-between pb-2.5 border-b border-[#293038] mb-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="font-display text-sm uppercase tracking-wider font-bold">
            AI Decision Feed
          </h2>
        </div>
        <span className="text-[10px] font-mono text-[#9CA3AF]">{decisions.length} events</span>
      </div>

      {decisions.length === 0 ? (
        <div className="text-xs font-mono text-[#9CA3AF] py-8 text-center">
          No decision events recorded yet. Start simulation or inject a scenario.
        </div>
      ) : (
        <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
          {decisions.slice(0, 18).map((ev) => {
            const isExpanded = expandedId === ev.id;
            const sevBorder =
              ev.severity === 'critical'
                ? 'border-l-[#EF4444]'
                : ev.severity === 'warning'
                ? 'border-l-[#F59E0B]'
                : 'border-l-[#38BDF8]';

            return (
              <div
                key={ev.id}
                className={`bg-[#0B0E11] border border-[#293038] border-l-4 ${sevBorder} p-3 text-xs space-y-1.5`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#9CA3AF]">
                  <span>
                    <strong className="text-[#E5E7EB]">{ev.type}</strong> | {ev.entity}
                  </span>
                  <span>T+{ev.tick} ({ev.timestamp})</span>
                </div>

                <p className="text-[#E5E7EB] font-medium leading-snug">{ev.reason}</p>
                <p className="text-[11px] font-mono text-[#D9A441]">Action: {ev.action}</p>

                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : ev.id)}
                  aria-expanded={isExpanded}
                  className="inline-flex items-center gap-1 text-[10px] font-mono text-[#38BDF8] hover:underline pt-0.5"
                >
                  <span>{isExpanded ? 'Hide reasoning' : 'Inspect reasoning'}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                </button>

                {isExpanded && (
                  <div className="pt-2 mt-1 border-t border-[#293038] text-[11px] text-[#9CA3AF] space-y-1">
                    <p>{ev.reasoning}</p>
                    <div className="font-mono text-[10px] text-[#E5E7EB]">
                      Impact: {Object.entries(ev.expectedImpact).map(([k, v]) => `${k}=${v}`).join(' | ')}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
