import Constants from 'expo-constants';

/** The app's display name. Set it once in app.json (`expo.name`); every
 * screen and message reads it from here. */
export const APP_NAME = Constants.expoConfig?.name ?? 'Untitled';

/** Money and number formatting for the whole app. */
export const CURRENCY = 'AUD';
export const LOCALE = 'en-AU';
