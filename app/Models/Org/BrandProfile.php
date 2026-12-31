<?php

namespace App\Models\Org;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * Presentation-only branding for an organization, or an override for one of
 * its facilities (facility_id set).
 */
class BrandProfile extends Model
{
    use SoftDeletes;

    public const SLOTS = ['logo_light', 'logo_dark', 'mark'];

    protected $table = 'hosp_org.brand_profiles';

    protected $primaryKey = 'brand_profile_id';

    protected $fillable = [
        'organization_id',
        'facility_id',
        'display_name',
        'brand_color',
        'secondary_color',
        'logo_light_path',
        'logo_light_mime',
        'logo_dark_path',
        'logo_dark_mime',
        'mark_path',
        'mark_mime',
        'asset_version',
        'updated_by_user_id',
    ];

    protected $casts = [
        'organization_id' => 'integer',
        'facility_id' => 'integer',
        'asset_version' => 'integer',
        'updated_by_user_id' => 'integer',
    ];

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'organization_id', 'organization_id');
    }

    public function facility(): BelongsTo
    {
        return $this->belongsTo(Facility::class, 'facility_id', 'facility_id');
    }

    public function hasAsset(string $slot): bool
    {
        return in_array($slot, self::SLOTS, true) && $this->getAttribute("{$slot}_path") !== null;
    }
}
