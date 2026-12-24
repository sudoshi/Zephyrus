<?php

namespace App\Models\Safety;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PssmDomainAttestation extends Model
{
    protected $table = 'prod.pssm_domain_attestations';

    protected $primaryKey = 'pssm_domain_attestation_id';

    protected $guarded = [];

    protected $casts = [
        'statement_checks' => 'array',
        'attested_at' => 'datetime',
    ];

    public function attester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'attested_by', 'id');
    }
}
