<?php

namespace App\Models\Safety;

use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClinicalHandoff extends Model
{
    protected $table = 'prod.clinical_handoffs';

    protected $primaryKey = 'clinical_handoff_id';

    protected $fillable = [
        'handoff_uuid',
        'encounter_id',
        'from_unit_id',
        'to_unit_id',
        'patient_ref',
        'handoff_type',
        'illness_severity',
        'patient_summary',
        'action_list',
        'situational_awareness',
        'synthesis_by_receiver',
        'status',
        'sender_user_id',
        'sender_name',
        'receiver_user_id',
        'receiver_name',
        'sent_at',
        'acknowledged_at',
        'is_deleted',
    ];

    protected $casts = [
        'action_list' => 'array',
        'sent_at' => 'datetime',
        'acknowledged_at' => 'datetime',
        'is_deleted' => 'boolean',
    ];

    public function fromUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'from_unit_id', 'unit_id');
    }

    public function toUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'to_unit_id', 'unit_id');
    }

    public function scopeActive($query)
    {
        return $query->where('is_deleted', false);
    }
}
