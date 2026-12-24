<?php

namespace App\Models\Safety;

use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class HroSafetyHuddle extends Model
{
    protected $table = 'prod.hro_safety_huddles';

    protected $primaryKey = 'hro_safety_huddle_id';

    protected $fillable = [
        'huddle_uuid',
        'tier',
        'unit_id',
        'service_line',
        'shift',
        'huddle_date',
        'status',
        'facilitator_name',
        'lookback_24h_summary',
        'lookahead_24h_risks',
        'staffing_safety_status',
        'equipment_status',
        'safety_events_count',
        'good_catches_count',
        'completed_at',
        'created_by_user_id',
        'is_deleted',
    ];

    protected $casts = [
        'tier' => 'integer',
        'huddle_date' => 'date',
        'safety_events_count' => 'integer',
        'good_catches_count' => 'integer',
        'completed_at' => 'datetime',
        'is_deleted' => 'boolean',
    ];

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id', 'unit_id');
    }

    public function escalations(): HasMany
    {
        return $this->hasMany(HroSafetyEscalation::class, 'hro_safety_huddle_id', 'hro_safety_huddle_id')
            ->where('is_deleted', false);
    }

    public function scopeActive($query)
    {
        return $query->where('is_deleted', false);
    }
}
