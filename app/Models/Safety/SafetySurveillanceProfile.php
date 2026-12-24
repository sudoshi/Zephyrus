<?php

namespace App\Models\Safety;

use App\Models\Bed;
use App\Models\Encounter;
use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SafetySurveillanceProfile extends Model
{
    protected $table = 'prod.safety_surveillance_profiles';

    protected $primaryKey = 'safety_profile_id';

    protected $fillable = [
        'profile_uuid',
        'encounter_id',
        'unit_id',
        'bed_id',
        'patient_ref',
        'foley_catheter_present',
        'foley_inserted_at',
        'foley_indication_reviewed_at',
        'foley_removal_eligible',
        'central_line_present',
        'central_line_inserted_at',
        'central_line_dressing_due_at',
        'chg_bath_completed_at',
        'fall_risk_score',
        'fall_risk_level',
        'sedating_med_flag',
        'bed_alarm_active',
        'sitter_assigned',
        'braden_score',
        'last_repositioned_at',
        'reposition_interval_minutes',
        'skin_assessment_at',
        'suicide_risk_level',
        'ligature_safe_verified',
        'continuous_observation',
        'high_alert_med_classes',
        'high_alert_double_check_due',
        'anticoag_lab_overdue',
        'bcma_compliance_pct',
        'admission_med_rec_completed',
        'discharge_med_rec_completed',
        'updated_by_user_id',
        'metadata',
        'is_deleted',
    ];

    protected $casts = [
        'foley_catheter_present' => 'boolean',
        'foley_inserted_at' => 'datetime',
        'foley_indication_reviewed_at' => 'datetime',
        'foley_removal_eligible' => 'boolean',
        'central_line_present' => 'boolean',
        'central_line_inserted_at' => 'datetime',
        'central_line_dressing_due_at' => 'datetime',
        'chg_bath_completed_at' => 'datetime',
        'fall_risk_score' => 'integer',
        'sedating_med_flag' => 'boolean',
        'bed_alarm_active' => 'boolean',
        'sitter_assigned' => 'boolean',
        'braden_score' => 'integer',
        'last_repositioned_at' => 'datetime',
        'reposition_interval_minutes' => 'integer',
        'skin_assessment_at' => 'datetime',
        'ligature_safe_verified' => 'boolean',
        'continuous_observation' => 'boolean',
        'high_alert_med_classes' => 'array',
        'high_alert_double_check_due' => 'boolean',
        'anticoag_lab_overdue' => 'boolean',
        'bcma_compliance_pct' => 'float',
        'admission_med_rec_completed' => 'boolean',
        'discharge_med_rec_completed' => 'boolean',
        'metadata' => 'array',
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

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class, 'encounter_id', 'encounter_id');
    }

    public function scopeActive($query)
    {
        return $query->where('is_deleted', false);
    }
}
