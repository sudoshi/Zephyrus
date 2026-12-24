<?php

namespace App\Models\Safety;

use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SepsisBundle extends Model
{
    protected $table = 'prod.sepsis_bundles';

    protected $primaryKey = 'sepsis_bundle_id';

    protected $fillable = [
        'bundle_uuid',
        'encounter_id',
        'unit_id',
        'patient_ref',
        'time_zero_at',
        'trigger_source',
        'status',
        'lactate_drawn_at',
        'lactate_value',
        'repeat_lactate_at',
        'blood_cultures_at',
        'broad_spectrum_abx_at',
        'fluids_initiated_at',
        'fluids_completed_at',
        'vasopressor_started_at',
        'hypotension_or_lactate_ge4',
        'owner_name',
        'notes',
        'completed_at',
        'is_deleted',
    ];

    protected $casts = [
        'time_zero_at' => 'datetime',
        'lactate_drawn_at' => 'datetime',
        'lactate_value' => 'float',
        'repeat_lactate_at' => 'datetime',
        'blood_cultures_at' => 'datetime',
        'broad_spectrum_abx_at' => 'datetime',
        'fluids_initiated_at' => 'datetime',
        'fluids_completed_at' => 'datetime',
        'vasopressor_started_at' => 'datetime',
        'hypotension_or_lactate_ge4' => 'boolean',
        'completed_at' => 'datetime',
        'is_deleted' => 'boolean',
    ];

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id', 'unit_id');
    }

    public function scopeActive($query)
    {
        return $query->where('is_deleted', false);
    }
}
