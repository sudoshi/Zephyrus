@include('errors.page', [
    'code' => 419,
    'title' => 'Your session expired',
    'detail' => 'Sign in again to continue.',
    'href' => '/login',
    'action' => 'Sign in',
])
