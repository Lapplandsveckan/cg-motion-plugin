import fs from 'fs';
import path from 'path';
import { noTryAsync } from 'no-try';
import { CasparPlugin, UI_INJECTION_ZONE } from '@lappis/cg-manager';
import { MotionEffect, type MotionEffectOptions } from './effects/misc/motion';
import MotionManager from './motion';
import { DATA_DIR, type MotionConfig } from './config';
import { GROUPS, getGroup } from './channels';

export default class MotionPlugin extends CasparPlugin {
    public motion: MotionManager;
    private reconnectHandler: () => void;
    private mediaPrefix: string;
    private mediaDirId: string;

    public getLogger() {
        return this.logger;
    }

    public static get pluginName() {
        return 'motion';
    }

    public static get minChannels() {
        return 2;
    }

    protected onEnable() {
        this.motion = new MotionManager(this);

        this.registerEffectGroups();
        this.registerEffects();
        this.registerRoutes();
        this.registerMedia().catch(err =>
            this.logger.error(`Failed to register plugin media: ${err}`),
        );

        const PANEL = UI_INJECTION_ZONE.RUNDOWN_BOTTOM_PANEL;
        this.api.registerUI(
            UI_INJECTION_ZONE.PLUGIN_PAGE,
            path.join(__dirname, 'ui', 'motion-page'),
        );
        this.api.registerUI(
            `${PANEL}.cg-motion-plugin:panel.motionTab` as UI_INJECTION_ZONE,
            path.join(__dirname, 'ui', 'motion-tab'),
        );

        this.reconnectHandler = () => {
            this.logger.info(
                'Server reconnected — restoring motion effect group',
            );
            this.registerEffectGroups();
        };
        this.api.onReconnect(this.reconnectHandler);
    }

    protected onDisable() {
        if (this.reconnectHandler) {
            this.api.offReconnect(this.reconnectHandler);
            this.reconnectHandler = null;
        }

        this.motion?.setMotion(undefined);
        this.motion?.teardown();
        this.motion = null;
        this.mediaPrefix = null;
        this.mediaDirId = null;
    }

    private async registerMedia() {
        const mediaPath = path.join(DATA_DIR, 'media');
        await fs.promises.mkdir(mediaPath, { recursive: true });
        const [err, dir] = await noTryAsync(() =>
            this.api.registerFile('media', mediaPath),
        );
        if (err) {
            this.logger.error(`Failed to register media directory: ${err}`);
            return;
        }
        this.mediaDirId = dir.id;
        this.mediaPrefix = dir.identifier.endsWith('/')
            ? dir.identifier
            : `${dir.identifier}/`;
    }

    public registerEffectGroups() {
        const ch = this.motion?.getConfig()?.casparChannel ?? 2;
        this.api.getEffectGroup(getGroup(ch, GROUPS.MOTION));
    }

    private registerEffects() {
        this.api.registerEffect(
            'motion',
            (group, options) =>
                new MotionEffect(group, options as MotionEffectOptions),
        );
    }

    private registerRoutes() {
        this.api.registerRoute(
            'config',
            () => ({
                ...(this.motion?.getConfig()),
                mediaPrefix: this.mediaPrefix ?? null,
            }),
            'GET',
        );

        this.api.registerRoute(
            'config',
            async req => {
                if (!req.data) return null;
                const data = req.data as Partial<MotionConfig>;
                const current = this.motion?.getConfig();
                const next: MotionConfig = {
                    casparChannel: Math.max(
                        1,
                        Math.floor(data.casparChannel ?? current.casparChannel),
                    ),
                    artnet: {
                        universe: Math.max(
                            0,
                            Math.floor(
                                data.artnet?.universe ?? current.artnet.universe,
                            ),
                        ),
                        channel: Math.min(
                            510,
                            Math.max(
                                1,
                                Math.floor(
                                    data.artnet?.channel ??
                                        current.artnet.channel,
                                ),
                            ),
                        ),
                        net: Math.min(
                            127,
                            Math.max(
                                0,
                                Math.floor(
                                    data.artnet?.net ?? current.artnet.net,
                                ),
                            ),
                        ),
                        subnet: Math.min(
                            15,
                            Math.max(
                                0,
                                Math.floor(
                                    data.artnet?.subnet ?? current.artnet.subnet,
                                ),
                            ),
                        ),
                    },
                };
                await this.motion.reconfigure(next);
                this.registerEffectGroups();
                return { ...next, mediaPrefix: this.mediaPrefix ?? null };
            },
            'UPDATE',
        );

        this.api.registerRoute(
            'clip',
            async req => {
                if (!req.data) return null;
                const { clip } = req.data as { clip: string };
                this.motion.setMotion(clip);
            },
            'ACTION',
        );

        this.api.registerRoute(
            'color',
            async req => {
                if (!req.data) return null;
                const { color } = req.data as { color: string };
                this.motion.setColor(color);
            },
            'ACTION',
        );
    }
}
