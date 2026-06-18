export function truncateTimestamp(timestamp: number, unit: string): number {
    const msPerSecond = 1000;
    const msPerMinute = 60 * msPerSecond;
    const msPerHour = 60 * msPerMinute;
    const msPerDay = 24 * msPerHour;

    switch (unit) {
        case 's':
            return Math.floor(timestamp / msPerSecond) * msPerSecond;
        case 'm':
            return Math.floor(timestamp / msPerMinute) * msPerMinute;
        case 'h':
            return Math.floor(timestamp / msPerHour) * msPerHour;
        case 'd':
            return Math.floor(timestamp / msPerDay) * msPerDay;
        default:
            return timestamp;
    }
}
