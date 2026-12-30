import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';
import flowbite from 'flowbite/plugin';
const { heroui } = require("@heroui/react");

/** @type {import('tailwindcss').Config} */
export default {
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.{js,jsx,ts,tsx}',
        './node_modules/@heroui/theme/dist/**/*.{js,ts,jsx,tsx}',
        './node_modules/flowbite-react/**/*.{js,jsx,ts,tsx}',
        './node_modules/flowbite/**/*.js'
    ],

    theme: {
        extend: {
            fontFamily: {
                // Bundled with the app (see resources/js/app.tsx). Mono is for
                // identifiers and codes; figures use tabular-nums.
                sans: ['Inter', ...defaultTheme.fontFamily.sans],
                mono: ['"Fira Code"', ...defaultTheme.fontFamily.mono],
            },
            colors: {
                // Aetheris palette. Each key is a light value (DEFAULT) with a
                // `dark` pair, used as `x dark:x-dark`. The values mirror
                // resources/css/tokens-light.css and tokens-dark.css; change
                // them together. Status and text colours are inks that clear
                // WCAG 2.2 AA on every surface in their theme.
                healthcare: {
                    background: {
                        DEFAULT: '#e8edf3', // canvas
                        dark: '#0b1017',
                        soft: '#e3e9f1',
                    },
                    surface: {
                        DEFAULT: '#f2f5f9', // raised surface
                        dark: '#111822',
                        secondary: { DEFAULT: '#e3e9f1', dark: '#0a0f16' }, // same as well
                        tertiary: { DEFAULT: '#f8fafd', dark: '#161f2c' },  // same as elevated
                        elevated: { DEFAULT: '#f8fafd', dark: '#161f2c' },
                        hover: { DEFAULT: '#ffffff', dark: '#1a2535' },
                    },
                    // Inset: inputs, tracks and data wells.
                    well: {
                        DEFAULT: '#e3e9f1',
                        dark: '#0a0f16',
                        deep: { DEFAULT: '#dae2ec', dark: '#070b11' },
                    },
                    panel: {
                        DEFAULT: '#f2f5f9',
                        secondary: '#e3e9f1',
                        dark: '#111822',
                    },
                    hover: {
                        DEFAULT: '#ffffff',
                        dark: '#1a2535',
                    },
                    text: {
                        primary: { DEFAULT: '#101d2e', dark: '#eaf2fb' },
                        secondary: { DEFAULT: '#354c66', dark: '#b3c6db' },
                        muted: { DEFAULT: '#435972', dark: '#9ab0c7' },
                    },
                    border: {
                        DEFAULT: '#ccd3db', // hairline on non-interactive surfaces
                        dark: '#2b3746',
                        // 3:1 edge, required on anything interactive
                        control: { DEFAULT: '#687e97', dark: '#637f9e' },
                    },
                    primary: {
                        DEFAULT: '#006397',
                        dark: '#38bdf8',
                        hover: { DEFAULT: '#004c79', dark: '#7dd3fc' },
                    },
                    // Text on a solid primary or status fill. Dark-theme fills
                    // are light, so the text on them is dark. Never text-white.
                    'on-fill': {
                        DEFAULT: '#ffffff',
                        dark: '#091018',
                    },
                    focus: {
                        DEFAULT: '#005896',
                        dark: '#7dd3fc',
                    },
                    success: { DEFAULT: '#00583f', dark: '#2ee6a6' },
                    warning: { DEFAULT: '#774100', dark: '#f5b041' },
                    critical: { DEFAULT: '#a50f39', dark: '#ff8295' },
                    info: { DEFAULT: '#005683', dark: '#54c9ff' },
                    accent: { DEFAULT: '#005683', dark: '#54c9ff' },
                    // Categorical series, never severity.
                    purple: { DEFAULT: '#6236ab', dark: '#c4afff' },
                    teal: { DEFAULT: '#0e6679', dark: '#66c9db' },
                    orange: { DEFAULT: '#883704', dark: '#ffa369' },
                },
            },
            fontSize: {
                // 12px is the floor. Body text is 15px; dense tables use sm.
                xs: ['0.75rem', '1rem'],          // 12px / 16
                sm: ['0.8125rem', '1.125rem'],    // 13px / 18
                base: ['0.9375rem', '1.375rem'],  // 15px / 22
                lg: ['1rem', '1.5rem'],           // 16px / 24
                xl: ['1.125rem', '1.625rem'],     // 18px / 26
                '2xl': ['1.375rem', '1.75rem'],   // 22px / 28
                '3xl': ['1.75rem', '2.125rem'],   // 28px / 34
                '4xl': ['2.25rem', '2.5rem'],     // 36px / 40
                '5xl': ['3rem', '1'],             // 48px
                '6xl': ['3.75rem', '1'],          // 60px
            },
            borderRadius: {
                // Aetheris radii: 6 / 10 / 13 / 16
                md: '6px',
                lg: '10px',
                xl: '13px',
                '2xl': '16px',
            },
            spacing: {
                // Existing spacing
                touch: '44px',
                // Additional spacing scales
                18: '4.5rem', // 72px
                22: '5.5rem', // 88px
                26: '6.5rem', // 104px
                30: '7.5rem', // 120px
                192: '48rem', // 768px - for double height charts
            },
            boxShadow: {
                // Depth is theme-aware through CSS variables (tokens-*.css).
                // raised = act on it or a group; inset = input, track, data well;
                // float = modals, menus, tooltips. Pair every one with a border.
                raised: 'var(--neo-raised)',
                'raised-sm': 'var(--neo-raised-sm)',
                'raised-hover': 'var(--neo-raised-hover)',
                inset: 'var(--neo-inset)',
                'inset-deep': 'var(--neo-inset-deep)',
                float: 'var(--shadow-float)',
                // The stock names resolve to the same system so existing
                // shadow-sm panels and shadow-lg overlays match without edits.
                xs: 'var(--neo-raised-sm)',
                sm: 'var(--neo-raised-sm)',
                DEFAULT: 'var(--neo-raised-sm)',
                md: 'var(--neo-raised)',
                lg: 'var(--shadow-float)',
                xl: 'var(--shadow-float)',
                '2xl': 'var(--shadow-float)',
                inner: 'var(--neo-inset)',
            },
            zIndex: {
                '55': '55',
            },
        },
    },

    darkMode: "class",
    plugins: [
    forms({
        strategy: 'class',
    }),
    // HeroUI components (88 files) take their colours from this theme, so
    // they must hold the same values as the healthcare-* palette above.
    heroui({
      layout: { radius: { small: '6px', medium: '10px', large: '13px' } },
      themes: {
        light: {
          colors: {
            background: '#e8edf3',
            foreground: '#101d2e',
            divider: '#ccd3db',
            focus: '#005896',
            content1: '#f2f5f9',
            content2: '#f8fafd',
            content3: '#e3e9f1',
            content4: '#ccd3db',
            default: { 50: '#f8fafd', 100: '#e3e9f1', 200: '#ccd3db', 300: '#aab7c6', 400: '#687e97', 500: '#435972', 600: '#354c66', 700: '#22364d', 800: '#182739', 900: '#101d2e', DEFAULT: '#e3e9f1', foreground: '#101d2e' },
            primary: { DEFAULT: '#006397', foreground: '#ffffff' },
            secondary: { DEFAULT: '#6236ab', foreground: '#ffffff' },
            success: { DEFAULT: '#00583f', foreground: '#ffffff' },
            warning: { DEFAULT: '#774100', foreground: '#ffffff' },
            danger: { DEFAULT: '#a50f39', foreground: '#ffffff' },
          },
        },
        dark: {
          colors: {
            background: '#0b1017',
            foreground: '#eaf2fb',
            divider: '#2b3746',
            focus: '#7dd3fc',
            content1: '#111822',
            content2: '#161f2c',
            content3: '#1a2535',
            content4: '#2b3746',
            default: { 50: '#0a0f16', 100: '#161f2c', 200: '#2b3746', 300: '#3d4f66', 400: '#637f9e', 500: '#9ab0c7', 600: '#b3c6db', 700: '#cfdcea', 800: '#dfe9f4', 900: '#eaf2fb', DEFAULT: '#161f2c', foreground: '#eaf2fb' },
            primary: { DEFAULT: '#38bdf8', foreground: '#091018' },
            secondary: { DEFAULT: '#c4afff', foreground: '#091018' },
            success: { DEFAULT: '#2ee6a6', foreground: '#091018' },
            warning: { DEFAULT: '#f5b041', foreground: '#091018' },
            danger: { DEFAULT: '#ff8295', foreground: '#091018' },
          },
        },
      },
    }),
    require('flowbite/plugin'),
],
};
