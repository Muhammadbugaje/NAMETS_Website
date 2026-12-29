import { TimetableEntry } from '../lib/api'

/**
 * Accessible, responsive schedule table used by the public Tutorials and
 * Islamiyya pages. It collapses into stacked labelled rows on phones.
 */
export default function Timetable({ entries }: { entries: TimetableEntry[] }) {
  return (
    <div className="timetable-card glass-card card-reveal">
      <div className="timetable-scroll">
        <table className="timetable-table">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Time</th>
              <th scope="col">Course</th>
              <th scope="col">Venue</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id}>
                <td data-label="Day"><span className="timetable-day">{entry.day_display}</span></td>
                <td data-label="Time">
                  <span className="timetable-time">{entry.time_start} – {entry.time_end}</span>
                </td>
                <td data-label="Course"><span className="timetable-course">{entry.course_name}</span></td>
                <td data-label="Venue">
                  <span className="timetable-venue">{entry.venue || 'TBA'}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
