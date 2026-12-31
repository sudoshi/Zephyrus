<?php

namespace Database\Seeders;

use Illuminate\Support\Carbon;

/**
 * Synthetic procedure lists for the Summit replay. Times are illustrative
 * scheduled minutes for this fixture, not clinical duration benchmarks.
 */
final class SummitOperatingDay
{
    /** Room => [manifest service, procedure list in operating order]. */
    public const BLOCKS = [
        'GEN-OR-1' => ['trauma_surgery', ['Colectomy' => 135, 'Appendectomy' => 60, 'Inguinal Hernia Repair' => 65]],
        'GEN-OR-2' => ['trauma_surgery', ['Laparoscopic Cholecystectomy' => 75, 'Inguinal Hernia Repair' => 60, 'Thyroidectomy' => 110]],
        'GEN-OR-3' => ['trauma_surgery', ['Abdominal Wall Reconstruction' => 145, 'Appendectomy' => 60, 'Hernia Repair' => 70]],
        'GEN-OR-4' => ['trauma_surgery', ['Appendectomy' => 55, 'Laparoscopic Cholecystectomy' => 75, 'Colectomy' => 145]],
        'GEN-OR-5' => ['oncology', ['Mastectomy' => 115, 'Lumpectomy' => 60, 'Thyroidectomy' => 105]],
        'GEN-OR-6' => ['oncology', ['Lumpectomy' => 50, 'Mastectomy' => 115, 'Partial Hepatectomy' => 165]],
        'CV-OR-1' => ['cardiovascular', ['Coronary Artery Bypass Graft' => 245, 'Aortic Valve Replacement' => 180]],
        'CV-OR-2' => ['cardiovascular', ['Mitral Valve Repair' => 210, 'Coronary Artery Bypass Graft' => 230]],
        'NEURO-OR-1' => ['neurosciences', ['Craniotomy' => 220, 'Lumbar Discectomy' => 100]],
        'NEURO-OR-2' => ['neurosciences', ['Lumbar Decompression' => 135, 'Cervical Fusion' => 150]],
        'ORTHO-OR-1' => ['orthopedics_spine', ['Hip Arthroplasty' => 110, 'Total Knee Replacement' => 100, 'Knee Arthroscopy' => 55]],
        'ORTHO-OR-2' => ['orthopedics_spine', ['Carpal Tunnel Release' => 25, 'Knee Arthroscopy' => 55, 'Shoulder Arthroscopy' => 85, 'Ankle Fixation' => 75]],
        'ORTHO-OR-3' => ['orthopedics_spine', ['Shoulder Arthroplasty' => 145, 'Hip Arthroplasty' => 110, 'Wrist Fixation' => 70]],
        'TRAUMA-OR-1' => ['trauma_surgery', ['Exploratory Laparotomy' => 90, 'Abdominal Washout' => 60, 'Splenectomy' => 105]],
        'TRAUMA-OR-2' => ['trauma_surgery', ['Wound Debridement' => 45, 'Exploratory Laparotomy' => 115, 'Abdominal Closure' => 60]],
        'HYBRID-OR-1' => ['cardiovascular', ['Endovascular Aneurysm Repair' => 145, 'Femoral Endarterectomy' => 120]],
        'HYBRID-OR-2' => ['cardiovascular', ['Transcatheter Aortic Valve Replacement' => 105, 'Iliac Artery Stenting' => 75, 'Carotid Endarterectomy' => 110]],
        'ROBOTIC-OR-1' => ['oncology', ['Robotic Prostatectomy' => 200, 'Robotic Partial Nephrectomy' => 180]],
        'ROBOTIC-OR-2' => ['womens_health', ['Robotic Hysterectomy' => 145, 'Robotic Myomectomy' => 140]],
        'OB-OR-1' => ['womens_health', ['Cesarean Delivery' => 50, 'Repeat Cesarean Delivery' => 75, 'Scheduled Cesarean Delivery' => 50]],
    ];

    /**
     * Preserve the planned schedule when a procedure runs long. Actual entries
     * follow the previous exit plus the time the team needs to turn the room.
     *
     * @return list<array{procedure:string, duration:int, scheduled:Carbon, entry:Carbon, start:Carbon, end:Carbon, exit:Carbon, turnover:?int}>
     */
    public static function cases(Carbon $day, string $room, int $roomIndex): array
    {
        $scheduled = $day->copy()->setTime(7, 30);
        $seed = (int) $day->format('Ymd') + $roomIndex;
        $exit = null;
        $cases = [];
        foreach (self::BLOCKS[$room][1] as $procedure => $duration) {
            $first = $exit === null;
            $turnover = $first ? null : 26 + $seed % 7;
            if ($first) {
                // Four of twenty first starts miss the 15-minute grace window.
                $offset = $seed % 5 === 0 ? 20 : 3 + $seed % 6;
                $start = $scheduled->copy()->addMinutes($offset);
                $entry = $start->copy()->subMinutes(15);
            } else {
                $entry = $exit->copy()->addMinutes($turnover);
                $start = $entry->copy()->addMinutes(15);
            }

            // Two ongoing first cases cross the delay threshold at the 10:30 replay.
            $extra = $first && in_array($room, ['GEN-OR-1', 'NEURO-OR-2'], true)
                ? 55 + $seed % 16
                : $seed % 7 - 3;
            $end = $start->copy()->addMinutes($duration + $extra);
            $exit = $end->copy()->addMinutes(10);
            $cases[] = compact('procedure', 'duration', 'scheduled', 'entry', 'start', 'end', 'exit', 'turnover');
            $scheduled = $scheduled->copy()->addMinutes($duration + 10 + 30 + 15);
            $seed += 11;
        }

        return $cases;
    }
}
