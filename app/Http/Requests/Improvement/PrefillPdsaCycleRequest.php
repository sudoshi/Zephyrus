<?php

namespace App\Http\Requests\Improvement;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Reads a draft from the query string. Anyone can write such a link, so only known text
 * fields pass, at the lengths StorePdsaCycleRequest accepts. A bad value is dropped or
 * cut rather than refused: the person can still correct the form before submitting.
 */
final class PrefillPdsaCycleRequest extends FormRequest
{
    private const LIMITS = ['title' => 255, 'objective' => 2000, 'rationale' => 2000];

    private const SOURCES = ['sample_root_cause', 'barrier', 'opportunity'];

    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [];
    }

    /** @return array{title: string, objective: string, rationale: string, source: ?string}|null */
    public function prefill(): ?array
    {
        $fields = [];
        foreach (self::LIMITS as $field => $limit) {
            $fields[$field] = $this->text($this->query($field), $limit, multiline: $field !== 'title');
        }

        if (implode('', $fields) === '') {
            return null;
        }

        $source = $this->query('source');

        return $fields + ['source' => in_array($source, self::SOURCES, true) ? $source : null];
    }

    private function text(mixed $value, int $limit, bool $multiline): string
    {
        if (! is_string($value)) {
            return '';
        }

        // Control and direction-override characters can make text read differently from what is saved.
        $text = (string) preg_replace('/[^\P{C}\n\t]/u', '', mb_scrub(str_replace("\r\n", "\n", $value)));
        if (! $multiline) {
            $text = (string) preg_replace('/\s+/u', ' ', $text);
        }

        return trim(mb_substr(trim($text), 0, $limit));
    }
}
