// Builds an .ics calendar file for one event, so people can add it to the
// calendar app on their phone or computer.

export type IcsEvent = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  location?: string | null;
  details?: string | null;
  orgName?: string;
};

/** 20261214T100000Z */
export function icsTime(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Escapes text per RFC 5545: backslash, semicolon, comma and newlines. */
export function icsText(value: string) {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds lines longer than 75 octets, as the format requires. */
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ' ' + rest.slice(74);
  }
  out.push(rest);
  return out.join('\r\n');
}

export function buildIcs(e: IcsEvent, now = new Date()) {
  // Events with no end time are shown as an hour long.
  const end = e.endsAt ?? new Date(Date.parse(e.startsAt) + 3600000).toISOString();
  const description = [e.details, e.orgName ? `From ${e.orgName}` : null].filter(Boolean).join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Satsang//Events//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${e.id}@satsang.app`,
    `DTSTAMP:${icsTime(now.toISOString())}`,
    `DTSTART:${icsTime(e.startsAt)}`,
    `DTEND:${icsTime(end)}`,
    `SUMMARY:${icsText(e.title)}`,
    e.location ? `LOCATION:${icsText(e.location)}` : null,
    description ? `DESCRIPTION:${icsText(description)}` : null,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter((l): l is string => l !== null);
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** A safe file name for the event. */
export function icsFileName(title: string) {
  const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';
  return `${base}.ics`;
}
