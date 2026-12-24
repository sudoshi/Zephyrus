import React from 'react';
import { directory, type Space, type Visit } from './hospitalDirectory';

export default function HospitalGuide({
  spaces,
  visit,
  change,
}: {
  spaces: Space[];
  visit: Visit;
  change: (visit: Visit | null) => void;
}) {
  const { level, department, room, bedside } = visit;
  const { levels, departments, rooms } = directory(spaces, visit);
  const index = room ? rooms.indexOf(room) : -1;
  const back = () => change(room ? { level, department } : department ? { level } : level ? {} : null);
  return (
    <div className="hospital-guide">
      <header>
        <button onClick={back}>
          ← {room ? 'Department' : department ? 'Floor' : level ? 'Exterior' : 'Patient Flow 4D'}
        </button>
        <strong aria-live="polite">
          {room?.name || department || level?.name || 'Summit Regional Medical Center'}
        </strong>
        {level && <button onClick={() => change(null)}>Patient Flow 4D</button>}
      </header>
      <nav aria-label="Virtual hospital">
        <label>
          Floor
          <select
            value={level?.code ?? ''}
            onChange={(e) =>
              change({
                level: levels.find((l) => l.code === e.target.value),
              })
            }
          >
            <option value="">Hospital exterior</option>
            {levels.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        {level && departments.length > 0 && (
          <label>
            Department
            <select
              value={department ?? ''}
              onChange={(e) =>
                change({
                  level,
                  department: e.target.value || undefined,
                })
              }
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        )}
        {department && (
          <label>
            Room or space
            <select
              value={room?.code ?? ''}
              onChange={(e) =>
                change({
                  level,
                  department,
                  room: rooms.find((s) => s.code === e.target.value),
                })
              }
            >
              <option value="">All spaces</option>
              {rooms.map((s) => (
                <option value={s.code} key={s.code}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {room && (
          <div>
            <button
              aria-label="Previous space"
              disabled={index <= 0}
              onClick={() => change({ ...visit, room: rooms[index - 1] })}
            >
              ←
            </button>
            <button onClick={() => change({ ...visit, bedside: !bedside })}>
              {bedside ? 'Cutaway' : 'Eye level'}
            </button>
            <button
              aria-label="Next space"
              disabled={index >= rooms.length - 1}
              onClick={() => change({ ...visit, room: rooms[index + 1] })}
            >
              →
            </button>
          </div>
        )}
      </nav>
      <footer>
        Drag to orbit · Pinch or scroll to zoom{' '}
        {room
          ? ''
          : department
            ? '· Select a room'
            : level
              ? departments.length
                ? '· Select a department'
                : ''
              : '· Select a floor'}
        <br />
        Illustrative reconstruction {room?.bed_code && ' · ' + room.bed_code}
      </footer>
    </div>
  );
}
