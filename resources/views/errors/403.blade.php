@include('errors.page', [
    'code' => 403,
    'title' => 'You don\'t have access to this page',
    'detail' => 'Your role does not include this page. If you need it, ask your administrator.',
])
