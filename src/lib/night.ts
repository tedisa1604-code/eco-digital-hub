/** Midnight to 6 am in Ethiopia (UTC+3 all year), when the site may go to sleep. */
export const nightInEthiopia = (now = new Date()) => (now.getUTCHours() + 3) % 24 < 6;
