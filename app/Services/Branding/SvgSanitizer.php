<?php

namespace App\Services\Branding;

use DOMDocument;
use DOMElement;
use RuntimeException;

/**
 * Reduces an uploaded SVG logo to static drawing markup.
 *
 * Allow-list only: anything not named here is removed, so scripts, event
 * handlers, external references, embedded documents and animation never
 * reach storage. Logos are also only ever shown through <img>, where a
 * browser does not run SVG script; this is the second layer, not the first.
 */
final class SvgSanitizer
{
    public const MAX_BYTES = 262_144;

    private const ELEMENTS = [
        'svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
        'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask',
        'title', 'desc', 'use', 'symbol', 'text', 'tspan', 'style',
    ];

    private const ATTRIBUTES = [
        'id', 'class', 'viewbox', 'width', 'height', 'x', 'y', 'x1', 'y1', 'x2', 'y2',
        'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'transform', 'fill', 'fill-rule',
        'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
        'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
        'opacity', 'clip-path', 'clip-rule', 'mask', 'offset', 'stop-color', 'stop-opacity',
        'gradientunits', 'gradienttransform', 'spreadmethod', 'fx', 'fy', 'preserveaspectratio',
        'font-family', 'font-size', 'font-weight', 'text-anchor', 'letter-spacing', 'dx', 'dy',
        'style', 'href', 'xmlns', 'version', 'role', 'aria-label', 'aria-hidden', 'focusable',
        'clippathunits', 'maskunits', 'maskcontentunits',
    ];

    /** Anything that can pull in or execute outside content inside CSS or a paint value. */
    private const UNSAFE_VALUE = '/url\s*\(\s*(?!["\']?#)|image-set|@import|expression\s*\(|javascript:|data:|\\\\|<|&#/i';

    public function sanitize(string $svg): string
    {
        if (strlen($svg) > self::MAX_BYTES) {
            throw new RuntimeException('The SVG file is too large.');
        }

        if (preg_match('/<!(DOCTYPE|ENTITY)/i', $svg) === 1) {
            throw new RuntimeException('The SVG file declares a document type or entities, which is not allowed.');
        }

        // UTF-8 only. Another declared encoding (UTF-7, UTF-16) would let the
        // bytes say one thing to the check above and another to the parser.
        if (! mb_check_encoding($svg, 'UTF-8')
            || (preg_match('/<\?xml[^>]*encoding\s*=\s*["\']([^"\']+)["\']/i', $svg, $declared) === 1
                && strtolower($declared[1]) !== 'utf-8')) {
            throw new RuntimeException('The SVG file must be UTF-8 text.');
        }

        $document = new DOMDocument;
        $previous = libxml_use_internal_errors(true);
        $loaded = $document->loadXML($svg, LIBXML_NONET | LIBXML_NOBLANKS);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        if ($loaded && $document->doctype !== null) {
            throw new RuntimeException('The SVG file declares a document type or entities, which is not allowed.');
        }

        $root = $document->documentElement;
        if (! $loaded || ! $root instanceof DOMElement || strtolower($root->localName ?? '') !== 'svg') {
            throw new RuntimeException('The file is not a valid SVG image.');
        }

        $this->clean($root);

        if (! $root->hasAttribute('viewBox') && ! ($root->hasAttribute('width') && $root->hasAttribute('height'))) {
            throw new RuntimeException('The SVG needs a viewBox, or a width and height.');
        }

        $clean = $document->saveXML($root);
        if ($clean === false || $clean === '') {
            throw new RuntimeException('The SVG could not be processed.');
        }

        return $clean;
    }

    private function clean(DOMElement $element): void
    {
        foreach (iterator_to_array($element->attributes ?? []) as $attribute) {
            $name = strtolower($attribute->localName ?? $attribute->nodeName);
            $value = trim((string) $attribute->nodeValue);

            $keep = in_array($name, self::ATTRIBUTES, true)
                && preg_match(self::UNSAFE_VALUE, $value) !== 1
                // Links may only point inside the same file.
                && ($name !== 'href' || str_starts_with($value, '#'));

            if (! $keep) {
                $element->removeAttributeNode($attribute);
            }
        }

        foreach (iterator_to_array($element->childNodes) as $child) {
            if ($child->nodeType === XML_TEXT_NODE || $child->nodeType === XML_CDATA_SECTION_NODE) {
                continue;
            }

            if (! $child instanceof DOMElement || ! in_array(strtolower($child->localName ?? ''), self::ELEMENTS, true)) {
                $element->removeChild($child);

                continue;
            }

            if (strtolower($child->localName ?? '') === 'style') {
                // A style sheet is text only. Nested markup could hide a banned
                // rule that reappears once the markup is stripped.
                if ($child->getElementsByTagName('*')->length > 0
                    || preg_match(self::UNSAFE_VALUE, $child->textContent) === 1) {
                    $element->removeChild($child);
                }

                continue;
            }

            $this->clean($child);
        }
    }
}
