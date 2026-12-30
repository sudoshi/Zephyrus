import { useCallback, useEffect, useState } from 'react';
import { Trash2, Volume2 } from 'lucide-react';
import { fetchEddyLearning, resetEddyLearning } from '@/features/eddy/api';
import { EDDY_CALM_VOICES, speakEddyText } from '@/features/eddy/eddyVoice';
import type { EddyLearningSummary, EddyStatus } from '@/features/eddy/schemas';
import { useEddyStore } from '@/stores/eddyStore';

export function EddyMemoryTab({ status }: { status: EddyStatus | null }) {
  const standingRules = useEddyStore((s) => s.standingRules);
  const addStandingRule = useEddyStore((s) => s.addStandingRule);
  const deleteStandingRule = useEddyStore((s) => s.deleteStandingRule);
  const voiceId = useEddyStore((s) => s.voiceId);
  const setVoiceId = useEddyStore((s) => s.setVoiceId);
  const volume = useEddyStore((s) => s.volume);
  const setVolume = useEddyStore((s) => s.setVolume);
  const autoSpeak = useEddyStore((s) => s.autoSpeak);
  const setAutoSpeak = useEddyStore((s) => s.setAutoSpeak);
  const [ruleText, setRuleText] = useState('');
  const [learning, setLearning] = useState<EddyLearningSummary | null>(null);
  const [resetting, setResetting] = useState(false);

  const loadLearning = useCallback(async () => {
    try {
      const data = await fetchEddyLearning();
      setLearning(data);
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    void loadLearning();
  }, [loadLearning]);

  const handleResetLearning = async () => {
    setResetting(true);
    try {
      await resetEddyLearning();
      await loadLearning();
    } finally {
      setResetting(false);
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleText.trim()) return;
    addStandingRule(ruleText);
    setRuleText('');
  };

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Standing Operational Rules (Non-PHI)
        </h3>
        <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Advisory preferences sent with your chat turns. Standing rules never override human approval or PHI guards.
        </p>
        <form onSubmit={handleAdd} className="flex gap-1.5">
          <input
            type="text"
            value={ruleText}
            onChange={(e) => setRuleText(e.target.value)}
            placeholder="e.g. Highlight EVS turnover before bed transfers…"
            aria-label="New standing operational rule"
            className="flex-1 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs text-healthcare-text-primary placeholder:text-healthcare-text-secondary dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark dark:text-healthcare-text-primary-dark"
          />
          <button
            type="submit"
            className="rounded-md bg-healthcare-primary px-3 py-1.5 text-xs font-medium text-healthcare-on-fill dark:text-healthcare-on-fill-dark hover:bg-healthcare-primary-hover dark:bg-healthcare-primary-dark"
          >
            Save
          </button>
        </form>

        <div className="space-y-1.5">
          {standingRules.length === 0 ? (
            <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              No standing rules saved yet.
            </p>
          ) : (
            standingRules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
              >
                <span className="text-xs text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  {r.rule}
                </span>
                <button
                  type="button"
                  onClick={() => deleteStandingRule(r.id)}
                  aria-label={`Remove rule ${r.rule}`}
                  className="text-healthcare-text-secondary hover:text-healthcare-critical dark:text-healthcare-text-secondary-dark"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="space-y-2 border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
            Learned Action Weights
          </h3>
          {learning && learning.weights.length > 0 && (
            <button
              type="button"
              disabled={resetting}
              onClick={() => void handleResetLearning()}
              className="rounded border border-healthcare-border px-2 py-0.5 text-xs text-healthcare-text-secondary hover:text-healthcare-critical disabled:opacity-50 dark:border-healthcare-border-dark dark:text-healthcare-text-secondary-dark"
            >
              {resetting ? 'Resetting…' : 'Reset weights'}
            </button>
          )}
        </div>
        <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
          Derived from your proposal approvals and dismissals. Adjusts runner-up ordering only; never bypasses approval gates.
        </p>
        {!learning || learning.weights.length === 0 ? (
          <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            No action decisions recorded yet.
          </p>
        ) : (
          <div className="space-y-1">
            {learning.weights.map((w) => (
              <div
                key={w.action_type}
                className="flex items-center justify-between gap-2 rounded-md border border-healthcare-border bg-healthcare-surface px-2.5 py-1.5 text-xs tabular-nums dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark"
              >
                <span className="font-mono text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
                  {w.action_type}
                </span>
                <span className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
                  ✓ {w.approved} · ○ {w.rejected} ({w.net >= 0 ? `+${w.net}` : w.net})
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2 border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Voice &amp; Audio Cadence
        </h3>
        <div className="space-y-2 rounded-lg border border-healthcare-border bg-healthcare-surface p-3 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="eddy-voice-select" className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Calm neural voice
            </label>
            <select
              id="eddy-voice-select"
              value={voiceId}
              onChange={(e) => setVoiceId(e.target.value)}
              className="rounded border border-healthcare-border bg-healthcare-background px-2 py-1 text-xs text-healthcare-text-primary dark:border-healthcare-border-dark dark:bg-healthcare-background-dark dark:text-healthcare-text-primary-dark"
            >
              {(status?.voice?.voices.length ? status.voice.voices : EDDY_CALM_VOICES).map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="eddy-voice-volume" className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
              Volume ({Math.round(volume * 100)}%)
            </label>
            <input
              id="eddy-voice-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-32"
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-1.5 text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
              />
              <span>Auto-read replies aloud</span>
            </label>
            <button
              type="button"
              onClick={() =>
                void speakEddyText(
                  'House capacity is steady. Two discharge barriers on 3 West are ready for your review.',
                  { voice: voiceId, volume },
                )
              }
              className="inline-flex items-center gap-1 rounded border border-healthcare-border px-2 py-1 text-xs text-healthcare-text-primary hover:bg-healthcare-surface-hover dark:border-healthcare-border-dark dark:text-healthcare-text-primary-dark"
            >
              <Volume2 className="h-3 w-3" />
              <span>Preview voice</span>
            </button>
          </div>
        </div>
      </section>

      <section className="space-y-2 border-t border-healthcare-border pt-4 dark:border-healthcare-border-dark">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
          Active Engine &amp; PHI Governance
        </h3>
        {status ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 rounded-lg border border-healthcare-border bg-healthcare-surface p-3 text-xs dark:border-healthcare-border-dark dark:bg-healthcare-surface-dark">
            <dt className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Provider</dt>
            <dd className="font-mono text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{status.provider} ({status.model})</dd>
            <dt className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Surface Mode</dt>
            <dd className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">{status.mode}</dd>
            <dt className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">PHI Posture</dt>
            <dd className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              {status.phi_mode === 'full' ? 'Full (local / BAA-signed)' : 'De-identified aggregates only (no cloud BAA)'}
            </dd>
            <dt className="text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">Cloud Egress</dt>
            <dd className="text-healthcare-text-primary dark:text-healthcare-text-primary-dark">
              {status.allow_cloud ? 'Policy-governed' : 'Disabled (local-only)'}
            </dd>
          </dl>
        ) : (
          <p className="text-xs text-healthcare-text-secondary dark:text-healthcare-text-secondary-dark">
            Status telemetry unavailable.
          </p>
        )}
      </section>
    </div>
  );
}
