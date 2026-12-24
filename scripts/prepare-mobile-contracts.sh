#!/usr/bin/env bash
# Materialize compatibility inputs only for source-level contract checks.
# Never build clients here. The release archive contains neither these links
# nor the native sources.
set -euo pipefail
cd "$(dirname "$0")/.."
baseline=a94c6c2024629dd8aeb5fe63a00ffe37f5e7d46b
mode=${1:---baseline}
case "$mode" in
    --baseline) marker="$baseline" ;;
    --siblings) marker=siblings ;;
    *) echo "Usage: $0 [--baseline|--siblings]" >&2; exit 2 ;;
esac

if [[ -f hummingbird/.contract-source && "$(cat hummingbird/.contract-source)" == "$marker" ]]; then
    exit 0
fi
if [[ -e hummingbird || -L hummingbird ]]; then
    echo 'Existing hummingbird directory found. Move it aside before preparing contract inputs.' >&2
    exit 1
fi

work=$(mktemp -d .mobile-inputs.XXXXXXXX)
trap 'rm -rf -- "$work"' EXIT
if [[ "$mode" == --siblings ]]; then
    for platform in ios android; do
        for product in Hummingbird Nightingale; do
            suffix=''
            if [[ "$product" == Nightingale ]]; then suffix=Patient; fi
            source_dir="$(cd "../$product/${platform}App" && pwd)"
            ln -s "$source_dir" "$work/${platform}${suffix}App"
        done
    done
else
    # A shallow CI checkout may not contain the last bundled client revision.
    if ! git cat-file -e "$baseline^{commit}" 2>/dev/null; then
        git fetch --no-tags --depth=1 origin "$baseline"
    fi
    git archive "$baseline:hummingbird" iosApp iosPatientApp androidApp/app/src androidPatientApp/app/src \
        androidApp/app/build.gradle.kts androidPatientApp/app/build.gradle.kts | tar -xf - -C "$work"
fi
printf '%s\n' "$marker" > "$work/.contract-source"
mv "$work" hummingbird
