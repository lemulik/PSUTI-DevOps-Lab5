const encoder = new TextEncoder()

function text(value) {
  return String(value)
    .replaceAll('\\', '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
}

function date(value) {
  return new Date(value).toISOString().replace(/[-:]|\.\d{3}/g, '')
}

function fold(line) {
  let result = ''
  let bytes = 0
  for (const character of line) {
    const length = encoder.encode(character).length
    if (bytes + length > 75) {
      result += '\r\n '
      bytes = 1
    }
    result += character
    bytes += length
  }
  return result
}

export function makeCalendar(events, now = new Date()) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kazan Events//Schedule//RU', 'CALSCALE:GREGORIAN']
  for (const event of events) {
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + text(event.id) + '@kazan-events',
      'DTSTAMP:' + date(now),
      'DTSTART:' + date(event.starts_at),
      'DTEND:' + date(event.ends_at),
      'SUMMARY:' + text(event.title),
      'LOCATION:' + text(event.venue.formatted_address),
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
