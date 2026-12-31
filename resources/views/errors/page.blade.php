{{--
    Shared error page. Self-contained on purpose: it must render when the
    asset build, the session or the database is the thing that failed.
    Colours are the canvas/surface/text/border token values for each theme.
--}}
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>{{ $title }} · Zephyrus</title>
    <style>
        :root { --canvas: #0b1017; --surface: #111822; --border: #2b3746; --text: #eaf2fb; --muted: #b3c6db; --link: #38bdf8; --focus: #C9A227; }
        :root.light { --canvas: #e8edf3; --surface: #f2f5f9; --border: #ccd3db; --text: #101d2e; --muted: #354c66; --link: #006397; }
        * { box-sizing: border-box; }
        body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: var(--canvas); color: var(--text); font-family: Figtree, ui-sans-serif, system-ui, sans-serif; font-size: 16px; line-height: 24px; }
        main { width: 100%; max-width: 520px; padding: 32px; background: var(--surface); border: 1px solid var(--border); border-radius: 8px; }
        .code { margin: 0; font-size: 14px; line-height: 20px; font-weight: 600; color: var(--muted); font-variant-numeric: tabular-nums; }
        h1 { margin: 8px 0 0; font-size: 24px; line-height: 32px; font-weight: 600; }
        p.detail { margin: 12px 0 0; color: var(--muted); }
        a { display: inline-block; margin-top: 24px; padding: 8px 16px; border: 1px solid var(--border); border-radius: 6px; color: var(--link); font-weight: 600; text-decoration: none; }
        a:hover { text-decoration: underline; }
        a:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
    </style>
    <script nonce="{{ $cspNonce ?? '' }}">
        try { if (localStorage.getItem('darkMode') === 'false') document.documentElement.classList.add('light'); } catch (e) {}
    </script>
</head>
<body>
    <main>
        <p class="code">Error {{ $code }}</p>
        <h1>{{ $title }}</h1>
        <p class="detail">{{ $detail }}</p>
        <a href="{{ $href ?? '/dashboard' }}">{{ $action ?? 'Go to the Command Center' }}</a>
    </main>
</body>
</html>
