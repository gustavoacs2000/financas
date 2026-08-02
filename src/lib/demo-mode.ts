/**
 * Public demo instance flag. When on, the app shows a "do not enter real data"
 * banner and exposes a cron-protected endpoint that reloads the demo dataset.
 */
export const demoMode = process.env.DEMO_MODE === '1';
