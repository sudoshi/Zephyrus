#!/bin/bash
# check-ui-canon.sh — Zephyrus UI consistency guardrail.
#
# Fails (exit 1) on unambiguous token-canon violations in resources/js and
# resources/css (the Design swatch gallery and the sign-in files are exempt
# where noted). Runs in CI (frontend job "UI canon check"); also suitable as a
# pre-commit hook. The interactive impeccable design hook remains the
# broad-judgment layer; this script is the floor that survives worktree and CI
# commits where the interactive hook does not run.
#
# Canon: the 2026-12-30 Aetheris migration (DESIGN.md, CLAUDE.md "Token Canon").
set -u
cd "$(dirname "$0")/.." || exit 2

fail=0

# 1) Weights: the canon is 400/500/600. Emphasis comes from size and placement.
bold=$(grep -rnE "font-bold|font-extrabold" resources/js --include=*.jsx --include=*.tsx 2>/dev/null | grep -v "/Design/")
if [ -n "$bold" ]; then
  echo "❌ font-bold/font-extrabold found (use font-semibold):"
  echo "$bold"
  fail=1
fi

# 2) Arbitrary font sizes: use the Tailwind scale (text-xs 12px … text-4xl).
#    12px is the floor everywhere; there is no wall-mode exception.
sizes=$(grep -rnE "text-\[[0-9.]+(px|rem)\]" resources/js --include=*.jsx --include=*.tsx 2>/dev/null \
  | grep -v "/Design/")
if [ -n "$sizes" ]; then
  echo "❌ arbitrary text-[Npx]/[Nrem] found (snap to the scale: text-xs/sm/base/lg/xl/2xl):"
  echo "$sizes"
  fail=1
fi

# 2b) Chart and inline-style text obeys the same 12px floor as the type scale.
#     Chart libraries take a numeric fontSize, which rule 2 cannot see.
small=$(grep -rnE "fontSize:? ?=?\{? ?['\"]?(8|9|10|11)(px)?['\"]?([^0-9.]|$)" resources/js --include=*.jsx --include=*.tsx --include=*.ts --include=*.js 2>/dev/null | grep -v "/Design/\|Components/cockpit/\|PatientFlowNavigator")
if [ -n "$small" ]; then
  echo "❌ fontSize below 12px found (charts and inline styles share the text-xs floor):"
  echo "$small"
  fail=1
fi

# 3) Arbitrary line-heights (WARNING): snap to the leading-* scale, not
#    leading-[Npx] or the text-size/[Npx] shorthand. Reported but NOT fatal yet —
#    there is a known backlog (concentrated in Transport/Ops/Staffing/Navigation)
#    to clear before this is promoted to a hard failure like rules 1 & 2.
lh=$(grep -rnE "leading-\[[0-9.]+(px|rem)\]|text-(xs|sm|base|lg|[0-9]?xl)/\[[0-9.]+(px|rem)\]" resources/js --include=*.jsx --include=*.tsx 2>/dev/null | grep -v "/Design/")
if [ -n "$lh" ]; then
  count=$(echo "$lh" | wc -l | tr -d ' ')
  echo "⚠️  arbitrary line-heights found — ${count} occurrence(s) [warning, not fatal]."
  echo "    Use leading-none/tight/snug/normal/relaxed; first 10:"
  echo "$lh" | head -10
fi

# 4) OKLCH: tokens are hex and CSS variables; no oklch() literals.
oklch=$(grep -rn "oklch(" resources/js --include=*.jsx --include=*.tsx --include=*.ts --include=*.css 2>/dev/null | grep -v "/Design/")
if [ -n "$oklch" ]; then
  echo "❌ oklch() found (use healthcare-* tokens or the CSS variables):"
  echo "$oklch"
  fail=1
fi

# 5) Opaque surfaces only: no backdrop blur in components or stylesheets.
#    The sign-in files keep their approved look.
blur=$(grep -rlE "backdrop-blur|backdrop-filter" resources/js resources/css \
  --include=*.jsx --include=*.tsx --include=*.ts --include=*.css 2>/dev/null \
  | grep -v "/Design/" \
  | grep -v "Components/Auth/" \
  | grep -v "Pages/Auth/" \
  | grep -v "Components/ChangePasswordModal.jsx" \
  | grep -v "resources/css/auth.css")
if [ -n "$blur" ]; then
  echo "❌ backdrop blur found (surfaces are opaque; use .modal-backdrop / .modal-surface):"
  echo "$blur"
  fail=1
fi

# 5b) Retired systems must not return: the Liquid Glass stylesheet and class
#     names, the NeumorUI package, and the Figtree family.
retired=$(grep -rnE "command-glass|\bz-glass(-nav)?\b|from 'neumorui'|--neu-|Figtree" \
  resources/js resources/css resources/views tailwind.config.js package.json 2>/dev/null \
  | grep -v "/Design/")
if [ -n "$retired" ]; then
  echo "❌ retired design-system reference found (Liquid Glass, NeumorUI or Figtree):"
  echo "$retired"
  fail=1
fi

# 5c) Text on a themed fill: dark-theme fills are light, so white text on them
#     fails contrast. Use text-healthcare-on-fill dark:text-healthcare-on-fill-dark.
onfill=$(grep -rnE "dark:bg-healthcare-(primary|critical|warning|success|info|purple|teal|orange|accent)-dark([^/a-z-]|$)" \
  resources/js --include=*.jsx --include=*.tsx 2>/dev/null \
  | grep -v "/Design/" | grep -v "/Auth/" \
  | grep -E "(^|[^:a-z-])text-white\b")
if [ -n "$onfill" ]; then
  echo "❌ text-white on a themed fill (use text-healthcare-on-fill dark:text-healthcare-on-fill-dark):"
  echo "$onfill"
  fail=1
fi

# 5d) Undefined healthcare-* colour names RATCHET. Tailwind drops an undefined
#     class silently. The baseline is the backlog left for the domain passes
#     (Operations CaseTracker, RTDC SystemCapacityOverview, Arena focus rings);
#     it may only go down.
UNDEFINED_TOKEN_BASELINE=38
if [ -d node_modules/tailwindcss ]; then
  undefined_tokens=$(node scripts/check-healthcare-tokens.cjs)
  undefined_count=$(echo "$undefined_tokens" | awk 'NF { n += $2 } END { print n + 0 }')
  if [ "$undefined_count" -gt "$UNDEFINED_TOKEN_BASELINE" ]; then
    echo "❌ undefined healthcare-* colour uses ROSE: ${undefined_count} > baseline ${UNDEFINED_TOKEN_BASELINE}."
    echo "$undefined_tokens"
    fail=1
  elif [ "$undefined_count" -lt "$UNDEFINED_TOKEN_BASELINE" ]; then
    echo "ℹ️  undefined healthcare-* uses ${undefined_count} < baseline ${UNDEFINED_TOKEN_BASELINE} — ratchet the baseline down in scripts/check-ui-canon.sh."
  fi
else
  echo "⚠️  node_modules missing — skipped the undefined healthcare-* token check."
fi

# 6) Raw Tailwind palette RATCHET: bg/text/border-(gray|red|blue|green|amber|
#    indigo|slate)-N outside Design/Auth. 2026-07-24: the Care Pathways demo
#    was rebuilt onto healthcare-* tokens, lowering the verified inventory from
#    180 to 76; the count may only go DOWN from that checked-in baseline. Lower
#    the baseline as violations are fixed; a rising count fails the gate.
RAW_PALETTE_BASELINE=60
raw_count=$(grep -rnE '\b(bg|text|border)-(gray|red|blue|green|amber|indigo|slate)-[0-9]' resources/js --include=*.jsx --include=*.tsx 2>/dev/null \
  | grep -v "/Design/" \
  | grep -v "/Auth/" \
  | wc -l | tr -d ' ')
if [ "$raw_count" -gt "$RAW_PALETTE_BASELINE" ]; then
  echo "❌ raw Tailwind palette count ROSE: ${raw_count} > baseline ${RAW_PALETTE_BASELINE}."
  echo "   New raw bg/text/border-{gray,red,blue,green,amber,indigo,slate}-N introduced;"
  echo "   use healthcare-* tokens with a dark: pair. (Ratchet: fix yours, or lower"
  echo "   the baseline if you cleaned others.)"
  fail=1
elif [ "$raw_count" -lt "$RAW_PALETTE_BASELINE" ]; then
  echo "ℹ️  raw-palette count ${raw_count} < baseline ${RAW_PALETTE_BASELINE} — nice; ratchet the baseline down in scripts/check-ui-canon.sh."
fi

if [ "$fail" -eq 0 ]; then
  echo "✅ UI canon check passed (weights, type scale, opaque surfaces, no retired systems, on-fill text, undefined tokens ≤ ${UNDEFINED_TOKEN_BASELINE}, raw palette ≤ ${RAW_PALETTE_BASELINE})."
fi
exit "$fail"
