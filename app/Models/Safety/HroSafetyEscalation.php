<?php

namespace App\Models\Safety;

use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HroSafetyEscalation extends Model
{
    protected $table = 'prod.hro_safety_escalations';

    protected $primaryKey = 'hro_safety_escalation_id';

    protected $fillable = [
        'escalation_uuid',
        'hro_safety_huddle_id',
        'source_tier',
        'target_tier',
        'unit_id',
        'category',
        'severity',
        'title',
        'description',
        'owner_name',
        'status',
        'resolution_note',
        'frontline_feedback_sent_at',
        'resolved_at',
        'created_by_user_id',
        'is_deleted',
    ];

    protected $casts = [
        'source_tier' => 'integer',
        'target_tier' => 'integer',
        'frontline_feedback_sent_at' => 'datetime',
        'resolved_at' => 'datetime',
        'is_deleted' => 'boolean',
    ];

    public function huddle(): BelongsTo
    {
        return $this->belongsTo(HroSafetyHuddle::class, 'hro_safety_huddle_id', 'hro_safety_huddle_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id', 'unit_id');
    }

    public function scopeActive($query)
    {
        return $query->where('is_deleted', false);
    }
}
