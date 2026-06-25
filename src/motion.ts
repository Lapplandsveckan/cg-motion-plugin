import * as dmxlib from 'dmxnet';
import TransportStream from 'winston-transport';
import { type Logger } from '@lappis/cg-manager';
import {
    type ArtNetConfig,
    type MotionConfig,
    loadConfig,
    saveConfig,
    loadState,
    saveState,
} from './config';
import { type MotionEffect } from './effects/misc/motion';
import type MotionPlugin from './index';
import { GROUPS, getGroup } from './channels';

class PluginLoggerTransport extends TransportStream {
    private pluginLogger: Logger;

    public constructor(pluginLogger: Logger) {
        super({ level: 'warn' });
        this.pluginLogger = pluginLogger;
    }

    public log(info: any, callback: () => void) {
        setImmediate(() => this.emit('logged', info));

        const message = String(info.message ?? '');
        switch (info.level) {
            case 'error':
                this.pluginLogger.error(message);
                break;
            case 'warn':
                this.pluginLogger.warn(message);
                break;
            default:
                this.pluginLogger.debug(message);
                break;
        }

        callback();
    }
}

export default class MotionManager {
    private motion: MotionEffect;
    private color: string;
    private plugin: MotionPlugin;
    private config: MotionConfig;

    private dmxnet: dmxlib.dmxnet;
    private receiver: dmxlib.receiver;
    private bufferInterval: ReturnType<typeof setInterval>;
    private artnetColor: string;
    private acceptIncoming = true;

    public constructor(plugin: MotionPlugin) {
        this.plugin = plugin;
        this.config = loadConfig();
        this.setupDMX(this.config.artnet);
    }

    public getConfig(): MotionConfig {
        return this.config;
    }

    public async reconfigure(next: MotionConfig) {
        const channelChanged =
            next.casparChannel !== this.config.casparChannel;
        this.config = next;
        await saveConfig(next);

        this.teardownDMX();
        this.setupDMX(next.artnet);

        if (channelChanged && this.motion) {
            this.motion.deactivate();
            this.motion = null;
        }
    }

    public setMotion(clip?: string) {
        this.motion?.deactivate();
        if (!clip) return;

        this.motion = this.plugin['api'].createEffect(
            'motion',
            getGroup(this.config.casparChannel, GROUPS.MOTION),
            {
                clip,
                disposeOnStop: true,
                color: this.color,
            },
        ) as MotionEffect;

        this.motion.activate();
        saveState({ clip }).catch(err =>
            this.plugin.getLogger().warn(`Failed to save motion state: ${err}`),
        );
    }

    public restore() {
        const { clip } = loadState();
        if (clip) this.setMotion(clip);
    }

    public setColor(color?: string) {
        this.motion?.setColor(color);
        this.color = color;
    }

    public enableDMX() {
        this.acceptIncoming = true;
    }

    public disableDMX() {
        this.acceptIncoming = false;
    }

    public teardown() {
        this.teardownDMX();
    }

    private setupDMX(cfg: ArtNetConfig) {
        const { universe, net, subnet, channel } = cfg;

        this.dmxnet = new dmxlib.dmxnet({
            log: {
                level: 'warn',
                transports: [
                    new PluginLoggerTransport(
                        this.plugin.getLogger().scope('dmxnet'),
                    ),
                ],
            },
        });

        this.receiver = this.dmxnet.newReceiver({ universe, net, subnet });

        this.receiver.on('data', (data: number[]) => {
            const idx = channel - 1;
            const channels = data.slice(idx, idx + 3);
            this.artnetColor = this.channelsToColorString(channels);
        });

        // Buffer color changes from DMX to avoid flickering
        this.bufferInterval = setInterval(() => {
            if (!this.acceptIncoming || !this.artnetColor) return;
            this.setColor(this.artnetColor);
            this.artnetColor = null;
        }, 50);
    }

    private teardownDMX() {
        if (this.bufferInterval) {
            clearInterval(this.bufferInterval);
            this.bufferInterval = null;
        }
        if (this.receiver) {
            this.receiver.removeAllListeners();
            this.receiver = null;
        }
        if (this.dmxnet) {
            try {
                this.dmxnet.listener4?.close();
                this.dmxnet.socket?.close();
            } catch {
                // sockets may already be closed
            }
            this.dmxnet = null;
        }
        this.artnetColor = null;
    }

    private channelsToColorString(channels: number[]) {
        let colorString = '#';
        for (const channel of channels)
            colorString += channel.toString(16).padStart(2, '0');
        return colorString;
    }
}

export type { ArtNetConfig, MotionConfig };
