<?php

namespace App\Http\Requests\Admin;

use App\Models\Org\Facility;
use App\Models\Org\Organization;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateBrandProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // route-gated by can:manageDeploymentConfig
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $hex = ['nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'];
        // Content is checked again in BrandAssetStore; this only bounds size.
        $file = ['nullable', 'file', 'max:1024'];

        return [
            'organization_id' => ['required', 'integer', Rule::exists(Organization::class, 'organization_id')],
            'facility_id' => [
                'nullable', 'integer',
                Rule::exists(Facility::class, 'facility_id')
                    ->where('organization_id', $this->integer('organization_id')),
            ],
            'display_name' => ['nullable', 'string', 'max:120'],
            'brand_color' => $hex,
            'secondary_color' => $hex,
            'logo_light' => $file,
            'logo_dark' => $file,
            'mark' => $file,
            'remove_logo_light' => ['sometimes', 'boolean'],
            'remove_logo_dark' => ['sometimes', 'boolean'],
            'remove_mark' => ['sometimes', 'boolean'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'brand_color.regex' => 'Enter the colour as six hex digits, for example #1f3a93.',
            'secondary_color.regex' => 'Enter the colour as six hex digits, for example #1f3a93.',
            'facility_id.exists' => 'That facility does not belong to the selected organization.',
        ];
    }
}
