/** null = not entered yet, which must stay distinct from an entered 0. */
export interface DischargeTiers { definite: number | null; probable: number | null; possible: number | null }
interface DischargeTierEntryProps extends DischargeTiers { onChange: (tiers: DischargeTiers) => void; disabled?: boolean }

export function DischargeTierEntry({ definite, probable, possible, onChange, disabled = false }: DischargeTierEntryProps) {
  const field = (key: keyof DischargeTiers, value: number | null) =>
    onChange({ definite, probable, possible, [key]: value });

  return (
    <div className="grid grid-cols-3 gap-3">
      {(['definite', 'probable', 'possible'] as const).map((tier) => (
        <label key={tier} className="flex flex-col gap-1">
          <span className="text-label capitalize">{tier}</span>
          <input
            type="number"
            min={0}
            aria-label={tier}
            disabled={disabled}
            value={{ definite, probable, possible }[tier] ?? ''}
            onChange={(e) => field(tier, e.target.value === '' ? null : Number(e.target.value))}
            className="rounded-md bg-healthcare-background dark:bg-healthcare-background-dark p-2 text-healthcare-text-primary dark:text-healthcare-text-primary-dark"
          />
        </label>
      ))}
    </div>
  );
}
