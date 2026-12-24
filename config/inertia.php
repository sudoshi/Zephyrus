<?php

// Merged over the package defaults; only what Zephyrus changes is listed.
return [
    'history' => [
        // Page props can hold patient data. Encrypted entries become unreadable
        // when the account changes, so Back cannot show the last user's pages.
        'encrypt' => (bool) env('INERTIA_ENCRYPT_HISTORY', true),
    ],
];
