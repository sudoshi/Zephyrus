<?php

namespace App\Http\Controllers;

use App\Services\CarePathways\CatalogGovernanceReadService;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class CarePathwayCatalogPageController extends Controller
{
    public function __construct(
        private readonly CatalogGovernanceReadService $catalog,
    ) {}

    public function index(): Response
    {
        // The menu links here as soon as the feature is on, so an empty catalog
        // is a page state and not a missing page.
        $summary = $this->catalog->summary();

        return Inertia::render('CarePathways/Catalog/Index', [
            'initialSummary' => $summary,
            'initialPathways' => $summary === null ? null : $this->catalog->pathways(['page' => 1, 'per_page' => 25]),
        ]);
    }

    public function show(string $versionUuid): Response
    {
        $version = $this->catalog->version($versionUuid);
        if ($version === null) {
            throw new NotFoundHttpException;
        }

        return Inertia::render('CarePathways/Catalog/Show', [
            'initialVersion' => $version,
        ]);
    }
}
