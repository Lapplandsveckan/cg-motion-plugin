export const CHANNELS = {
    WALL: 2,
};

export const GROUPS = {
    MOTION: 'motion',
};

export const getGroup = (channel: number, group: string) =>
    `${channel}:${group}`;
