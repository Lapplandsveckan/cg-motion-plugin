import fs from 'fs';
import path from 'path';
import { noTry, noTryAsync } from 'no-try';

export interface ArtNetConfig {
    universe: number;
    channel: number; // DMX start channel [1-512]. Uses 3 consecutive channels for RGB.
    net: number; // [0-127]
    subnet: number; // [0-15]
}

export interface MotionConfig {
    artnet: ArtNetConfig;
    casparChannel: number; // CasparCG output channel number
}

export const defaultConfig: MotionConfig = {
    artnet: {
        universe: 1,
        channel: 230,
        net: 0,
        subnet: 0,
    },
    casparChannel: 2,
};

export const DATA_DIR = path.join(process.cwd(), 'plugin-data', 'motion');
const CONFIG_FILE = path.join(DATA_DIR, 'motion-config.json');

export function loadConfig(): MotionConfig {
    const [, data] = noTry(() => {
        const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
        return JSON.parse(raw) as Partial<MotionConfig>;
    });
    return {
        ...defaultConfig,
        ...(data ?? {}),
        artnet: { ...defaultConfig.artnet, ...(data?.artnet ?? {}) },
    };
}

export async function saveConfig(cfg: MotionConfig): Promise<void> {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    await noTryAsync(() =>
        fs.promises.writeFile(CONFIG_FILE, JSON.stringify(cfg, null, 2), 'utf8'),
    );
}
