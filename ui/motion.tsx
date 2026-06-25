import {
    Box,
    Button,
    CircularProgress,
    Collapse,
    Divider,
    IconButton,
    Stack,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import React, { useEffect, useState } from 'react';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SettingsIcon from '@mui/icons-material/Settings';

import { MediaDropZone, MediaView, useSocket } from '@web-lib';
import { useTranslation } from './i18n';
import type { MotionConfig } from '../src/config';

type PluginConfig = MotionConfig & { mediaPrefix: string | null };

const DEFAULT_PREFIX = 'MOTIONS/';

export const MotionControl = () => {
    const { t } = useTranslation('cg-motion-plugin');
    const conn = useSocket();
    const [color, setColor] = useState<string>();
    const [colorOpen, setColorOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);

    const [pluginConfig, setPluginConfig] = useState<PluginConfig | null>(null);
    const [draft, setDraft] = useState<MotionConfig | null>(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        conn?.rawRequest('/api/plugin/motion/config', 'GET', undefined).then(
            (cfg: PluginConfig) => {
                setPluginConfig(cfg);
                setDraft({
                    casparChannel: cfg.casparChannel,
                    artnet: { ...cfg.artnet },
                });
            },
        );
    }, [conn]);

    const mediaPrefix = pluginConfig?.mediaPrefix ?? DEFAULT_PREFIX;

    const saveSettings = async () => {
        if (!draft) return;
        setSaving(true);
        const result: PluginConfig = await conn.rawRequest(
            '/api/plugin/motion/config',
            'UPDATE',
            draft,
        );
        setPluginConfig(result);
        setDraft({
            casparChannel: result.casparChannel,
            artnet: { ...result.artnet },
        });
        setSaving(false);
    };

    const setArtnet = (field: keyof MotionConfig['artnet'], value: number) => {
        setDraft(d => d && { ...d, artnet: { ...d.artnet, [field]: value } });
    };

    return (
        <Stack direction="row" sx={{ height: '100%', minHeight: 0 }}>
            <Box
                sx={{
                    flexGrow: 1,
                    minWidth: 0,
                    overflowY: 'auto',
                    padding: 1.5,
                }}
            >
                <MediaDropZone destination={mediaPrefix} multiple>
                    <MediaView
                        prefix={mediaPrefix}
                        onClipSelect={clip =>
                            conn.rawRequest(
                                '/api/plugin/motion/clip',
                                'ACTION',
                                { clip: clip.id },
                            )
                        }
                    />
                </MediaDropZone>
            </Box>

            <Stack
                direction="row"
                sx={{
                    borderLeft: '1px solid rgba(255,255,255,0.08)',
                    flexShrink: 0,
                }}
            >
                {/* Settings panel */}
                <Collapse
                    in={settingsOpen}
                    orientation="horizontal"
                    unmountOnExit
                >
                    <Stack
                        spacing={1.5}
                        sx={{
                            width: 200,
                            padding: 1.5,
                            height: '100%',
                            boxSizing: 'border-box',
                            overflowY: 'auto',
                        }}
                    >
                        <Typography
                            variant="caption"
                            color="text.secondary"
                            fontWeight={600}
                            sx={{
                                textTransform: 'uppercase',
                                letterSpacing: '0.08em',
                            }}
                        >
                            {t('motion.settings')}
                        </Typography>

                        <TextField
                            label={t('motion.casparChannel')}
                            type="number"
                            size="small"
                            value={draft?.casparChannel ?? ''}
                            onChange={e =>
                                setDraft(
                                    d =>
                                        d && {
                                            ...d,
                                            casparChannel: Number(
                                                e.target.value,
                                            ),
                                        },
                                )
                            }
                            inputProps={{ min: 1 }}
                        />

                        <Divider />

                        <Typography variant="caption" color="text.secondary">
                            {t('motion.artnetSection')}
                        </Typography>

                        <TextField
                            label={t('motion.universe')}
                            type="number"
                            size="small"
                            value={draft?.artnet.universe ?? ''}
                            onChange={e =>
                                setArtnet('universe', Number(e.target.value))
                            }
                            inputProps={{ min: 0 }}
                        />
                        <TextField
                            label={t('motion.dmxChannel')}
                            type="number"
                            size="small"
                            value={draft?.artnet.channel ?? ''}
                            onChange={e =>
                                setArtnet('channel', Number(e.target.value))
                            }
                            inputProps={{ min: 1, max: 510 }}
                        />
                        <TextField
                            label={t('motion.net')}
                            type="number"
                            size="small"
                            value={draft?.artnet.net ?? ''}
                            onChange={e =>
                                setArtnet('net', Number(e.target.value))
                            }
                            inputProps={{ min: 0, max: 127 }}
                        />
                        <TextField
                            label={t('motion.subnet')}
                            type="number"
                            size="small"
                            value={draft?.artnet.subnet ?? ''}
                            onChange={e =>
                                setArtnet('subnet', Number(e.target.value))
                            }
                            inputProps={{ min: 0, max: 15 }}
                        />

                        <Button
                            variant="contained"
                            size="small"
                            disabled={saving || !draft}
                            onClick={saveSettings}
                            startIcon={
                                saving ? (
                                    <CircularProgress size={14} />
                                ) : undefined
                            }
                        >
                            {t('motion.save')}
                        </Button>
                    </Stack>
                </Collapse>

                {/* Color panel */}
                <Collapse
                    in={colorOpen}
                    orientation="horizontal"
                    unmountOnExit
                >
                    <Stack
                        spacing={1.5}
                        sx={{
                            width: 180,
                            padding: 1.5,
                            height: '100%',
                            boxSizing: 'border-box',
                        }}
                    >
                        <Typography
                            variant="caption"
                            color="text.secondary"
                            fontWeight={600}
                            sx={{
                                textTransform: 'uppercase',
                                letterSpacing: '0.08em',
                            }}
                        >
                            {t('motion.backgroundColor')}
                        </Typography>
                        <Box
                            component="label"
                            sx={{
                                position: 'relative',
                                width: '100%',
                                height: 36,
                                borderRadius: 1,
                                border: '1px solid rgba(255,255,255,0.2)',
                                backgroundColor: color ?? '#1a1c22',
                                cursor: 'pointer',
                                overflow: 'hidden',
                            }}
                        >
                            <input
                                type="color"
                                style={{
                                    opacity: 0,
                                    position: 'absolute',
                                    inset: 0,
                                    width: '100%',
                                    height: '100%',
                                    cursor: 'pointer',
                                }}
                                onChange={async event => {
                                    const next = event.target[
                                        'value'
                                    ] as string;
                                    setColor(next);
                                    await conn.rawRequest(
                                        '/api/plugin/motion/color',
                                        'ACTION',
                                        { color: next },
                                    );
                                }}
                                value={color ?? '#000000'}
                            />
                        </Box>
                        <Typography variant="caption" color="text.secondary">
                            {color ? color.toUpperCase() : t('motion.noColor')}
                        </Typography>
                        <Button
                            variant="outlined"
                            size="small"
                            disabled={!color}
                            onClick={async () => {
                                setColor(undefined);
                                await conn.rawRequest(
                                    '/api/plugin/motion/color',
                                    'ACTION',
                                    {},
                                );
                            }}
                        >
                            {t('motion.clear')}
                        </Button>
                    </Stack>
                </Collapse>

                {/* Toggle buttons */}
                <Stack
                    sx={{
                        borderLeft: '1px solid rgba(255,255,255,0.08)',
                    }}
                >
                    <Tooltip
                        title={
                            colorOpen
                                ? t('motion.hideColor')
                                : t('motion.backgroundColor')
                        }
                        placement="left"
                        children={
                            <IconButton
                                size="small"
                                onClick={() => setColorOpen(v => !v)}
                                sx={{
                                    borderRadius: 0,
                                    flex: 1,
                                    width: 28,
                                    color: color ? color : 'text.secondary',
                                }}
                            >
                                {colorOpen ? (
                                    <ChevronRightIcon fontSize="small" />
                                ) : (
                                    <ChevronLeftIcon fontSize="small" />
                                )}
                            </IconButton>
                        }
                    />
                    <Tooltip
                        title={t('motion.settings')}
                        placement="left"
                        children={
                            <IconButton
                                size="small"
                                onClick={() => setSettingsOpen(v => !v)}
                                sx={{
                                    borderRadius: 0,
                                    flex: 1,
                                    width: 28,
                                    color: settingsOpen
                                        ? 'primary.main'
                                        : 'text.secondary',
                                }}
                            >
                                <SettingsIcon fontSize="small" />
                            </IconButton>
                        }
                    />
                </Stack>
            </Stack>
        </Stack>
    );
};
