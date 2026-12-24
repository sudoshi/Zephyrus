<?php

namespace App\Models\Safety;

use App\Models\Encounter;
use App\Models\PdsaCycle;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HroSafetyEvent extends Model
{
    protected $table = 'prod.hro_safety_events';

    protected $primaryKey = 'hro_safety_event_id';

    protected $guarded = [];

    protected $casts = [
        'contributing_factors' => 'array',
        'anonymous' => 'boolean',
        'candor_activated' => 'boolean',
        'feedback_sent_at' => 'datetime',
        'reported_at' => 'datetime',
        'closed_at' => 'datetime',
    ];

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id', 'unit_id');
    }

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class, 'encounter_id', 'encounter_id');
    }

    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_by', 'id');
    }

    public function pdsaCycle(): BelongsTo
    {
        return $this->belongsTo(PdsaCycle::class, 'linked_pdsa_cycle_id', 'pdsa_cycle_id');
    }
}
