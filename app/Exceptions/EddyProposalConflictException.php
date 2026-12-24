<?php

namespace App\Exceptions;

use RuntimeException;

class EddyProposalConflictException extends RuntimeException
{
    public function __construct(
        public readonly string $errorCode,
        string $message,
        public readonly ?int $currentVersion = null,
        public readonly ?string $currentStatus = null,
    ) {
        parent::__construct($message, 409);
    }
}
