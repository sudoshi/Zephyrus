<?php

namespace App\Models\Safety;

use App\Models\Bed;
use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InpatientDeteriorationEvent extends Model
{
    protected $table = 'prod.inpatient_deterioration_events';

    protected $primaryKey = 'deterioration_event_id';

    protected $fillable = [
        'deterioration_uuid',
        'encounter_id',
        'unit_id',
        'bed_id',
        'patient_ref',
        'respiratory_rate',
        'spo2',
        'spo2_scale',
        'supplemental_o2',
        'systolic_bp',
        'heart_rate',
        'temperature_c',
        'acvpu',
        'news2_score',
        'single_param_red',
        'risk_band',
        'completeness',
        'missing_vitals',
        'rrt_status',
        'rrt_triggered_at',
        'rrt_arrived_at',
        'rrt_resolved_at',
        'rrt_outcome',
        'observed_at',
        'recorded_by_user_id',
        'is_deleted',
    ];

    protected $casts = [
        'respiratory_rate' => 'float',
        'spo2' => 'float',
        'supplemental_o2' => 'boolean',
        'systolic_bp' => 'float',
        'heart_rate' => 'float',
        'temperature_c' => 'float',
        'news2_score' => 'integer',
        'single_param_red' => 'boolean',
        'missing_vitals' => 'array',
        'rrt_triggered_at' => 'datetime',
        'rrt_arrived_at' => 'datetime',
        'rrt_resolved_at' => 'datetime',
        'observed_at' => 'datetime',
        'is_deleted' => 'boolean',
    ];

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id', 'unit_id');
    }

    public function bed(): BelongsTo
    {
        return $this->belongsTo(Bed::class, 'bed_id', 'bed_id');
    }

    public function scopeActive($query)
    {
        return $query->where('is_deleted', false);
    }
}
