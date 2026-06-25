import path from 'path';
import { CasparPlugin, UI_INJECTION_ZONE } from '@lappis/cg-manager';
import { MotionEffect, type MotionEffectOptions } from './effects/misc/motion';
import MotionManager from './motion';
import { CHANNELS, getGroup, GROUPS } from './channels';

export default class MotionPlugin extends CasparPlugin {
    public motion: MotionManager;
    private reconnectHandler: () => void;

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
        this.motion = null;
    }

    private registerEffectGroups() {
        this.api.getEffectGroup(getGroup(CHANNELS.WALL, GROUPS.MOTION));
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
