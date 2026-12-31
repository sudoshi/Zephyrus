@include('errors.page', [
    'code' => 429,
    'title' => 'Too many requests',
    'detail' => 'Wait a moment, then try again.',
])
