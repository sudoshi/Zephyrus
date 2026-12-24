<?php

namespace App\Models\Safety;

use App\Models\Encounter;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FamilySafetyEscalation extends Model
{
    protected $table = 'prod.family_safety_escalations';

    protected $primaryKey = 'family_safety_escalation_id';

    protected $guarded = [];

    protected $casts = [
        'teach_back_gap' => 'boolean',
        'acknowledged_at' => 'datetime',
        'resolved_at' => 'datetime',
    ];

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class, 'encounter_id', 'encounter_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id', 'unit_id');
    }

    public function hroEscalation(): BelongsTo
    {
        return $this->belongsTo(HroSafetyEscalation::class, 'escalated_hro_escalation_id', 'hro_safety_escalation_id');
    }

    public function safetyEvent(): BelongsTo
    {
        return $this->belongsTo(HroSafetyEvent::class, 'linked_safety_event_id', 'hro_safety_event_id');
    }

    public function acknowledger(): BelongsTo
    {
        return $this->belongsTo(User::class, 'acknowledged_by', 'id');
    }

    public function resolver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by', 'id');
    }
}
