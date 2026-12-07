import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { buildIcs, icsFileName, type IcsEvent } from '@/lib/ics';

/** Hands the event to the phone's calendar: on web it downloads an .ics
 * file; on phones it opens the share sheet, where Calendar is offered. */
export async function addToCalendar(event: IcsEvent, dialogTitle: string) {
  const ics = buildIcs(event);
  const name = icsFileName(event.title);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(ics);
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing isn’t available on this device.');
  await Sharing.shareAsync(file.uri, { mimeType: 'text/calendar', UTI: 'com.apple.ical.ics', dialogTitle });
}
