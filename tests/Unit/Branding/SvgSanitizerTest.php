<?php

namespace Tests\Unit\Branding;

use App\Services\Branding\SvgSanitizer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class SvgSanitizerTest extends TestCase
{
    public function test_a_plain_logo_survives(): void
    {
        $svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 32"><defs><linearGradient id="g"><stop offset="0" stop-color="#1f3a93"/></linearGradient></defs><path d="M0 0h120v32H0z" fill="url(#g)"/><text x="4" y="20" font-size="12">Fictional Health</text></svg>';

        $clean = (new SvgSanitizer)->sanitize($svg);

        $this->assertStringContainsString('<path', $clean);
        $this->assertStringContainsString('url(#g)', $clean);
        $this->assertStringContainsString('Fictional Health', $clean);
        $this->assertStringContainsString('viewBox="0 0 120 32"', $clean);
    }

    public static function hostileMarkup(): array
    {
        return [
            'script element' => ['<script>alert(1)</script>', 'script'],
            'event handler' => ['<rect width="1" height="1" onload="alert(1)"/>', 'onload'],
            'foreign object' => ['<foreignObject><iframe xmlns="http://www.w3.org/1999/xhtml" src="https://example.invalid"/></foreignObject>', 'foreignObject'],
            'external image' => ['<image href="https://example.invalid/x.png" width="1" height="1"/>', 'example.invalid'],
            'javascript link' => ['<a href="javascript:alert(1)"><rect width="1" height="1"/></a>', 'javascript'],
            'external use' => ['<use href="https://example.invalid/x.svg#a"/>', 'example.invalid'],
            'external paint' => ['<rect width="1" height="1" fill="url(https://example.invalid/x)"/>', 'example.invalid'],
            'style import' => ['<style>@import url(https://example.invalid/x.css);</style>', 'example.invalid'],
            'style attribute url' => ['<rect width="1" height="1" style="background:url(https://example.invalid/x)"/>', 'example.invalid'],
            'animation' => ['<animate attributeName="href" to="javascript:alert(1)"/>', 'animate'],
            'import split by markup' => ['<style>@im<x>_</x>port "https://example.invalid/a.css";</style>', 'example.invalid'],
            'url split by markup' => ['<style>.a{fill:u<x>_</x>rl(https://example.invalid/a)}</style>', 'example.invalid'],
            'image set' => ['<style>.a{background:image-set("https://example.invalid/a.png" 1x)}</style>', 'example.invalid'],
            'data uri' => ['<use href="data:image/svg+xml;base64,AAAA"/>', 'data:'],
        ];
    }

    #[DataProvider('hostileMarkup')]
    public function test_hostile_markup_is_removed(string $payload, string $mustNotContain): void
    {
        $clean = (new SvgSanitizer)->sanitize(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#123456"/>'.$payload.'</svg>'
        );

        $this->assertStringNotContainsStringIgnoringCase($mustNotContain, $clean);
        $this->assertStringContainsString('#123456', $clean);
    }

    public function test_document_types_and_entities_are_refused(): void
    {
        $this->expectException(RuntimeException::class);
        (new SvgSanitizer)->sanitize('<?xml version="1.0"?><!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/hostname">]><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><text>&x;</text></svg>');
    }

    public function test_a_document_type_hidden_by_another_encoding_is_refused(): void
    {
        $doctype = '<!DOCTYPE svg [<!ENTITY x "y">]>';
        $encoded = '+'.rtrim(base64_encode(mb_convert_encoding($doctype, 'UTF-16BE', 'UTF-8')), '=').'-';

        $this->expectException(RuntimeException::class);
        (new SvgSanitizer)->sanitize('<?xml version="1.0" encoding="UTF-7"?>'.$encoded.'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>');
    }

    public function test_text_that_is_not_utf8_is_refused(): void
    {
        $this->expectException(RuntimeException::class);
        (new SvgSanitizer)->sanitize("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1 1\"><title>\xff\xfe</title></svg>");
    }

    public function test_a_plain_style_sheet_is_kept(): void
    {
        $clean = (new SvgSanitizer)->sanitize('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><style>.a{fill:#123456}</style><rect class="a" width="1" height="1"/></svg>');

        $this->assertStringContainsString('.a{fill:#123456}', $clean);
    }

    public function test_non_svg_xml_is_refused(): void
    {
        $this->expectException(RuntimeException::class);
        (new SvgSanitizer)->sanitize('<html><body>hello</body></html>');
    }

    public function test_an_svg_with_no_size_is_refused(): void
    {
        $this->expectException(RuntimeException::class);
        (new SvgSanitizer)->sanitize('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>');
    }

    public function test_oversized_files_are_refused(): void
    {
        $this->expectException(RuntimeException::class);
        (new SvgSanitizer)->sanitize('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><desc>'.str_repeat('a', SvgSanitizer::MAX_BYTES).'</desc></svg>');
    }
}
