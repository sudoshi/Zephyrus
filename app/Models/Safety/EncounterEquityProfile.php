<?php

namespace App\Models\Safety;

use App\Models\Encounter;
use App\Models\Unit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EncounterEquityProfile extends Model
{
    protected $table = 'prod.encounter_equity_profiles';

    protected $primaryKey = 'encounter_equity_profile_id';

    protected $guarded = [];

    protected $casts = [
        'interpreter_needed' => 'boolean',
        'interpreter_provided' => 'boolean',
        'sdoh_barriers' => 'array',
        'boarding_hours' => 'float',
        'sep1_compliant' => 'boolean',
        'discharge_delay_hours' => 'float',
        'readmitted_30d' => 'boolean',
    ];

    public function encounter(): BelongsTo
    {
        return $this->belongsTo(Encounter::class, 'encounter_id', 'encounter_id');
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'unit_id', 'unit_id');
    }
}
